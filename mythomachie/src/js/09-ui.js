/* ===== Interface : HUD, panneaux, gestes, menus ===== */
const $ = id => document.getElementById(id);
const UI = {
  mode: null, placeType: null, powerId: null, ghost: null, lineA: null, // lineA : départ d'un tracé de muraille
  ptarget: null, box: null, boxMode: false,
  topH: 0, botH: 0, mini: null, pings: [], selKey: '', cmdKey: '', hudT: 0, miniT: 0,
  lastTap: { t: 0, id: 0 }, keys: new Set(), touch: false, demolishArm: 0, idleIdx: 0, mouse: null, mouseW: null, armyT: 0,
};
const MENU = { patron: 'zeus', ais: 1, diff: 'normal', map: 'medium' };
const PERF = { acc: 0, n: 0, low: false };
const ZMIN = 0.42, ZMAX = 2.2;
const RES_ORDER = ['food', 'wood', 'gold', 'foi'];

function esc(s) { return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }
function costHTML(cost) {
  let h = '';
  for (const k of RES_ORDER) if (cost[k]) h += '<span class="ci"><img src="' + glyphIcon(k) + '" alt="">' + cost[k] + '</span>';
  return h || '<span class="ci">—</span>';
}
function missingText(cost) {
  const pl = G.pl[G.me], parts = [];
  for (const k of RES_ORDER) if (cost[k] && pl.res[k] < cost[k]) parts.push(Math.ceil(cost[k] - pl.res[k]) + ' ' + RES_SHORT[k]);
  return parts.length ? 'Il manque ' + parts.join(' et ') + '.' : '';
}
function myStyle() { return P[G.pl[G.me].patron].style; }

/* ----- Messages ----- */
function toast(msg, kind, at) {
  const box = $('toasts'); if (!box) return;
  for (const el of box.children) if (el.dataset.msg === msg && !el.classList.contains('out')) return;
  const el = document.createElement(at ? 'button' : 'div');
  el.className = 'toast ' + (kind || ''); el.textContent = msg; el.dataset.msg = msg;
  if (at) { el.type = 'button'; el.title = 'Voir l’endroit'; el.addEventListener('click', () => { centerOn(at.x, at.y); el.remove(); }); }
  box.prepend(el);
  while (box.children.length > 4) box.lastChild.remove();
  setTimeout(() => el.classList.add('out'), 3400); setTimeout(() => el.remove(), 3900);
  if (at && at.alert) { ping(at.x, at.y, '#ff5a4a'); sfx('horn'); }
}
function ping(x, y, col) { UI.pings.push({ x, y, col: col || '#ff5a4a', t0: performance.now() }); }
function mark(x, y, col) { MARKS.push({ x, y, t0: performance.now(), col: col || 'rgba(166,245,160,A)' }); }

/* ----- Sélection ----- */
function selUnits() { const out = []; for (const id of G.sel) { const e = G.byId.get(id); if (e && e.k === 'u' && e.o === G.me) out.push(e); } return out; }
function selOne() { return G.sel.length === 1 ? G.byId.get(G.sel[0]) : null; }
function selBld() { const e = selOne(); return e && e.k === 'b' && e.o === G.me ? e : null; }
function setSel(ids) {
  G.sel = ids.slice(0, 150); UI.demolishArm = 0;
  if (UI.mode === 'amove' || UI.mode === 'rally') cancelMode();
  if (UI.mode === 'place' && !selUnits().some(u => u.t === 'villager')) cancelMode();
  refreshPanels(true);
}
function selectSameType(u) {
  const ids = []; for (const v of G.units) if (!v.dead && v.o === G.me && v.t === u.t && onScreen(v.x, v.y, 0)) ids.push(v.id);
  setSel(ids); sfx('click');
}
function boxSelect(b, add) {
  if (!b) return;
  const a = s2w(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1)), c = s2w(Math.max(b.x0, b.x1), Math.max(b.y0, b.y1));
  const ids = [];
  for (const u of G.units) if (!u.dead && u.o === G.me && u.x >= a.x - 4 && u.x <= c.x + 4 && u.y - 8 >= a.y - 12 && u.y - 8 <= c.y + 12) ids.push(u.id);
  if (ids.length) { const cur = add ? selUnits().map(u => u.id) : []; setSel([...new Set(cur.concat(ids))]); sfx('click'); }
  else if (!add && !UI.touch) setSel([]);
}
function pick(wx, wy) {
  const extra = UI.touch ? 7 : 2;
  let best = null, bd = 1e9, onBody = false;
  for (const u of G.units) {
    if (u.dead) continue;
    if (u.o !== G.me && !G.revealAll && !visibleAt(u.x, u.y)) continue;
    const d = U[u.t]; const cy = u.y - d.h * 0.45 - (d.fly ? 22 : 0);
    const dd = Math.hypot(wx - u.x, wy - cy), rr = Math.max(d.r + 6, d.h * 0.55) + extra;
    if (dd < rr && dd < bd) { bd = dd; best = u; onBody = dd <= Math.max(d.r + 3, d.h * 0.35); }
  }
  // Bâtiment : tout son dessin (toit compris) ; s'ils se chevauchent, celui de devant.
  let bb = null, bFoot = -1;
  for (const b of G.blds) {
    if (b.dead) continue;
    if (b.o !== G.me && !G.revealAll && !G.ex[idx(b.tx + (b.size >> 1), b.ty + (b.size >> 1))]) continue;
    const top = b.t === 'farm' ? 0 : b.built ? BLD_H[b.t] : BLD_H[b.t] * 0.5;
    const x0 = b.tx * T - extra, x1 = (b.tx + b.size) * T + extra, y0 = b.ty * T - top - extra, y1 = (b.ty + b.size) * T + extra;
    if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1 && y1 > bFoot) { bb = b; bFoot = y1; }
  }
  // Une unité l'emporte si on la touche en plein corps et qu'elle n'est pas cachée derrière le bâtiment.
  if (best && (!bb || (onBody && (bb.t === 'farm' || best.y >= bFoot - extra - 6)))) return best;
  if (bb) return bb;
  if (best) return best;
  for (const r of G.ress) {
    if (r.dead || (!G.revealAll && !G.ex[idx(r.tx, r.ty)])) continue;
    if (distToRect(wx, wy, r.tx, r.ty - (r.t === 'gold' ? 0.35 : 0.2), r.size) < 5 + extra) return r;
  }
  return null;
}
function treeAt(wx, wy) {
  const tx = Math.floor(wx / T);
  for (const dy of [0, 1]) { const ty = Math.floor(wy / T) + dy; if (inb(tx, ty) && G.tree[idx(tx, ty)] > 0 && G.ex[idx(tx, ty)]) return [tx, ty]; }
  return null;
}
function contextAt(wx, wy, touch, hit) {
  if (hit === undefined) hit = pick(wx, wy);
  const units = selUnits();
  if (!units.length) {
    if (hit) { setSel([hit.id]); sfx('click'); } else if (G.sel.length) setSel([]);
    return;
  }
  if (hit && hit.k === 'u' && hit.o === G.me) { if (touch) { setSel([hit.id]); sfx('click'); return; } ACT.move(units, wx, wy); mark(wx, wy); return; }
  if (hit && (hit.k === 'u' || hit.k === 'b') && hit.o !== G.me) { ACT.attack(units, hit); mark(hit.x, hit.y, 'rgba(255,110,90,A)'); sfx('order'); return; }
  const vills = units.filter(u => u.t === 'villager'), mil = units.filter(u => u.t !== 'villager');
  if (hit && hit.k === 'r') { ACT.gather(units, { kind: 'ent', id: hit.id }); mark(hit.x, hit.y, 'rgba(255,224,138,A)'); sfx('order'); return; }
  if (hit && hit.k === 'b' && hit.o === G.me) {
    if (vills.length) {
      if (!hit.built || hit.hp < hit.mhp) { ACT.build(vills, hit); if (mil.length) ACT.move(mil, hit.x, (hit.ty + hit.size) * T + 20); mark(hit.x, hit.y); sfx('order'); return; }
      if (hit.t === 'farm') { ACT.gather(vills, { kind: 'ent', id: hit.id }); sfx('order'); return; }
      if (B[hit.t].drop && vills.some(v => v.carry.amt > 0)) { ACT.deposit(vills, hit); sfx('order'); return; }
    }
    if (touch && !B[hit.t].wall) { setSel([hit.id]); sfx('click'); return; } // muraille ou porte : on y va, on franchit
    ACT.move(units, wx, wy); mark(wx, wy); return;
  }
  const tree = treeAt(wx, wy);
  if (tree && vills.length) { ACT.gather(units, { kind: 'tree', tx: tree[0], ty: tree[1] }); mark(tree[0] * T + 16, tree[1] * T + 20, 'rgba(255,224,138,A)'); sfx('order'); return; }
  ACT.move(units, wx, wy, false); mark(wx, wy); sfx('order');
}
function modeClick(w) {
  if (UI.mode === 'amove') {
    const units = selUnits(); const hit = pick(w.x, w.y);
    if (hit && hit.o !== G.me && hit.k !== 'r') ACT.attack(units, hit); else ACT.move(units, w.x, w.y, true);
    mark(w.x, w.y, 'rgba(255,110,90,A)'); sfx('order');
  } else if (UI.mode === 'rally') {
    const b = selBld();
    if (b) {
      const hit = pick(w.x, w.y), tree = treeAt(w.x, w.y);
      let spec = null;
      if (hit && hit.k === 'r') spec = { kind: 'ent', id: hit.id };
      else if (hit && hit.k === 'b' && hit.t === 'farm' && hit.o === G.me) spec = { kind: 'ent', id: hit.id };
      else if (tree) spec = { kind: 'tree', tx: tree[0], ty: tree[1] };
      ACT.rally(b, w.x, w.y, spec);
      mark(w.x, w.y); sfx('order');
    }
  }
  cancelMode();
}

/* ----- Modes (placement, pouvoir, attaque, ralliement) ----- */
function cancelMode() {
  UI.mode = null; UI.ghost = null; UI.lineA = null; UI.ptarget = null; UI.placeType = null; UI.powerId = null;
  $('confirm').hidden = true; refreshPanels(true);
}
function showConfirm(msg, okLabel) {
  $('confirm-msg').textContent = msg; const ok = $('confirm-ok');
  ok.hidden = !okLabel; if (okLabel) ok.textContent = okLabel;
  $('confirm').hidden = false; updateConfirm();
}
function updateConfirm() {
  if ($('confirm').hidden) return;
  const ok = $('confirm-ok');
  if (UI.mode === 'place' && UI.placeType === 'wall') {
    const n = Math.min(lineAfford(), lineTiles().filter(([x, y]) => canPlace('wall', G.me, x, y, false)).length);
    ok.disabled = !n;
    $('confirm-msg').textContent = UI.lineA && n ? 'Muraille : ' + n + (n > 1 ? ' cases' : ' case') + ', ' + n * B.wall.cost.wood + ' bois' : UI.touch ? 'Muraille : glissez le doigt, ou touchez les deux bouts' : 'Muraille : glissez pour tracer (Maj pour continuer)';
  } else if (UI.mode === 'place' && UI.ghost) ok.disabled = !canPlace(UI.placeType, G.me, UI.ghost.tx, UI.ghost.ty, false) || !afford(G.pl[G.me], B[UI.placeType].cost);
  else if (UI.mode === 'power') ok.disabled = !UI.ptarget || !canCast(G.pl[G.me], UI.powerId);
  else ok.disabled = false;
}
function viewCenterW() { return s2w(VW / 2, (VH - UI.botH + UI.topH) / 2); }
/* ----- Tracé de muraille ----- */
/* Cases de UI.lineA à UI.ghost (ligne droite ou en escalier, étanche même en diagonale) */
function lineTiles() {
  const b = UI.ghost, a = UI.lineA || b; if (!b) return [];
  const n = Math.min(LINE_MAX - 1, Math.max(Math.abs(b.tx - a.tx), Math.abs(b.ty - a.ty))), m = Math.max(1, Math.abs(b.tx - a.tx), Math.abs(b.ty - a.ty)), out = [];
  for (let k = 0; k <= n; k++) { const x = Math.round(a.tx + (b.tx - a.tx) * k / m), y = Math.round(a.ty + (b.ty - a.ty) * k / m); if (inb(x, y)) out.push([x, y]); }
  return out;
}
function lineAfford() { return Math.floor(G.pl[G.me].res.wood / B.wall.cost.wood); }
/* Au doigt : premier toucher = départ, deuxième = arrivée, troisième = nouveau tracé */
function lineTap(wx, wy) {
  const fresh = !UI.lineA || (UI.ghost.tx !== UI.lineA.tx || UI.ghost.ty !== UI.lineA.ty);
  setGhost(wx, wy); if (fresh) UI.lineA = UI.ghost;
  updateConfirm();
}
function startPlace(t) {
  const pl = G.pl[G.me];
  if (!unlocked(pl, B[t])) { ageToast(B[t]); return; }
  if (t === 'temple' && countB(G.me, 'temple') >= B.temple.max) { toast('Trois temples au maximum.', 'warn'); sfx('err'); return; }
  if (!afford(pl, B[t].cost)) { toast(missingText(B[t].cost), 'warn'); sfx('err'); return; }
  UI.mode = 'place'; UI.placeType = t;
  const p = (!UI.touch && UI.mouseW) ? UI.mouseW : viewCenterW();
  if (t === 'wall') { if (!UI.touch) setGhost(p.x, p.y); showConfirm('', UI.touch ? 'Construire' : null); refreshPanels(true); return; }
  setGhost(p.x, p.y);
  if (UI.touch && !canPlace(t, G.me, UI.ghost.tx, UI.ghost.ty, false)) {
    // premier emplacement libre autour du centre de l'écran
    const g0 = UI.ghost; let best = null;
    for (let r = 1; r <= 10 && !best; r++) forRing(g0.tx, g0.ty, r, (x, y) => { if (!best && canPlace(t, G.me, x, y, true)) best = { tx: x, ty: y }; });
    if (best) { UI.ghost = best; updateConfirm(); }
  }
  showConfirm(UI.touch ? B[t].name + ' : touchez ou glissez l’emplacement' : B[t].name + ' : clic gauche pour bâtir (Maj pour plusieurs)', UI.touch ? 'Construire' : null);
  refreshPanels(true);
}
function setGhost(wx, wy) { const s = B[UI.placeType].size; UI.ghost = { tx: Math.round(wx / T - s / 2), ty: Math.round(wy / T - s / 2) }; updateConfirm(); }
function setTarget(wx, wy) { if (UI.mode === 'place') setGhost(wx, wy); else if (UI.mode === 'power') { UI.ptarget = { x: wx, y: wy }; updateConfirm(); } }
function confirmPlace(keep) {
  const t = UI.placeType, g = UI.ghost; if (!t || !g) return;
  const pl = G.pl[G.me];
  if (t === 'wall') {
    const tiles = lineTiles().filter(([x, y]) => canPlace('wall', G.me, x, y, false)).slice(0, lineAfford());
    if (tiles.length) { ACT.wall(tiles, selUnits().filter(u => u.t === 'villager')); sfx('place'); }
    else { toast(lineAfford() ? 'Emplacement impossible : terrain occupé, eau ou zone inexplorée.' : missingText(B.wall.cost), 'warn'); sfx('err'); }
    UI.lineA = null; if (keep) updateConfirm(); else cancelMode();
    return;
  }
  if (!canPlace(t, G.me, g.tx, g.ty, false)) { toast('Emplacement impossible : terrain occupé, eau ou zone inexplorée.', 'warn'); sfx('err'); return; }
  if (!afford(pl, B[t].cost)) { toast(missingText(B[t].cost), 'warn'); sfx('err'); return; }
  const b = ACT.place(t, g.tx, g.ty, selUnits().filter(u => u.t === 'villager'));
  sfx('place'); if (b) mark(b.x, b.y);
  if (!keep || !afford(pl, B[t].cost)) cancelMode();
}
function startPower(pid) {
  const pl = G.pl[G.me], gp = GP[pid];
  if (!unlocked(pl, gp)) { toast(gp.name + ' : pouvoir de l’' + AGES[gp.age].name + '.', 'warn'); sfx('err'); return; }
  if (!hasTemple(pl)) { toast('Construisez un temple pour invoquer votre dieu.', 'warn'); sfx('err'); return; }
  const cd = (pl.cd[pid] || 0) - G.time;
  if (cd > 0) { toast(gp.name + ' : encore ' + Math.ceil(cd) + ' s.', 'warn'); sfx('err'); return; }
  if (pl.res.foi < gp.cost) { toast(gp.name + ' demande ' + gp.cost + ' de Foi.', 'warn'); sfx('err'); return; }
  UI.mode = 'power'; UI.powerId = pid;
  const p = (!UI.touch && UI.mouseW) ? UI.mouseW : viewCenterW();
  UI.ptarget = { x: p.x, y: p.y };
  const n = gp.kind === 'warp' ? selUnits().filter(u => u.t !== 'villager').length : 0;
  showConfirm(gp.name + ' : ' + (gp.kind === 'global' ? (UI.touch ? 'agit sur toute la carte' : 'cliquez pour l’invoquer sur toute la carte')
    : (gp.kind === 'warp' ? (n ? Math.min(30, n) + (n > 1 ? ' soldats choisis' : ' soldat choisi') : 'toute l’armée (30 au plus)') + ', ' : '') + (UI.touch ? 'touchez' : 'cliquez sur') + (gp.kind === 'warp' ? ' l’arrivée' : ' la zone visée')), UI.touch ? 'Invoquer' : null);
  refreshPanels(true);
}
function confirmPower() {
  if (!UI.ptarget) return;
  if (ACT.power(UI.powerId, UI.ptarget.x, UI.ptarget.y, selUnits())) { sfx('cast'); cancelMode(); }
  else { toast(GP[UI.powerId].kind === 'warp' && !exploredAt(UI.ptarget.x, UI.ptarget.y) ? 'Bifröst ne mène qu’aux lieux déjà explorés.' : GP[UI.powerId].kind === 'warp' ? 'Aucun soldat à transporter, ou aucune place à l’arrivée.' : 'Pouvoir indisponible pour le moment.', 'warn'); sfx('err'); }
}
function setBoxMode(on) { UI.boxMode = on; $('q-box').setAttribute('aria-pressed', on ? 'true' : 'false'); }

/* ----- Actions des boutons ----- */
function doAction(a) {
  const i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
  const pl = G.pl[G.me];
  switch (k) {
    case 'build': startPlace(v); break;
    case 'train': case 'res': {
      const b = selBld(); if (!b) return;
      const cost = k === 'train' ? U[v].cost : R[v].cost;
      const r = ACT.queue(b, k === 'train' ? 'u' : 'r', v);
      if (r === 'age') ageToast(k === 'train' ? U[v] : R[v]);
      else if (r === 'one') { toast('Votre dieu est déjà descendu : un seul avatar à la fois.', 'warn'); sfx('err'); }
      else if (r === 'cost') { toast(missingText(cost), 'warn'); sfx('err'); }
      else if (r === 'full') { toast('File de production pleine.', 'warn'); sfx('err'); }
      else if (r === 'ok') sfx('click');
      refreshPanels(true); break;
    }
    case 'trade': {
      const [way, res] = v.split(':'), buy = way === 'buy', r = ACT.trade(res, buy);
      if (r === 'cost') { toast(missingText(buy ? { gold: tradePrice(pl, res, true) } : { [res]: TRADE.lot }), 'warn'); sfx('err'); }
      else if (r === 'ok') sfx('coin');
      refreshPanels(true); break;
    }
    case 'give': {
      const [to, res] = v.split(':'), r = ACT.give(+to, res);
      if (r === 'cost') { toast(missingText({ [res]: TRADE.lot }), 'warn'); sfx('err'); }
      else if (r === 'ok') { toast('Envoi à ' + G.pl[to].name + ' : ' + TRADE.lot + ' ' + RES_SHORT[res] + '.', 'good'); sfx('coin'); }
      refreshPanels(true); break;
    }
    case 'unq': { const b = selBld(); if (b) { ACT.unq(b, +v); sfx('click'); refreshPanels(true); } break; }
    case 'stop': ACT.stop(selUnits()); sfx('click'); break;
    case 'amove': UI.mode = 'amove'; showConfirm(UI.touch ? 'Attaque : touchez la destination ou l’ennemi' : 'Attaque : cliquez sur la destination', null); break;
    case 'rally': UI.mode = 'rally'; showConfirm(UI.touch ? 'Ralliement : touchez le point (ou une ressource)' : 'Ralliement : cliquez sur le point (ou une ressource)', null); break;
    case 'del': {
      const b = selBld(); if (!b) return;
      if (UI.demolishArm !== b.id) { UI.demolishArm = b.id; toast('Touchez encore « Démolir » pour confirmer.', 'warn'); refreshPanels(true); return; }
      ACT.demolish(b); UI.demolishArm = 0; setSel([]); break;
    }
    case 'only': setSel(selUnits().filter(u => u.t === v).map(u => u.id)); break;
    case 'desel': if (UI.mode === 'amove' || UI.mode === 'rally') cancelMode(); setSel([]); sfx('click'); break;
    case 'power': startPower(v); break;
  }
}

/* ----- Panneaux ----- */
function trainable(b) { return trainList(b); }
function selKind() {
  const units = selUnits(); const one = selOne();
  if (units.length) return 'u' + (units.some(u => u.t === 'villager') ? 'V' : '') + (units.some(u => u.t !== 'villager') ? 'M' : '');
  if (!one) return 'none';
  if (one.k === 'b') return one.o === G.me ? 'B' : 'xB';
  return one.k === 'r' ? 'R' : 'xU';
}
function selKeyNow() {
  const one = selOne(); let k = selKind() + ':' + G.sel.join(',');
  if (one && one.k === 'b') k += '|' + one.built + '|' + one.q.map(i => i.id + (i.blocked ? '!' : '')).join('.') + '|' + (one.rally ? 1 : 0);
  return k;
}
function cmdKeyNow() {
  const kind = selKind(), b = selBld(), pl = G.pl[G.me];
  return kind + '|' + (b ? b.t + b.built + b.q.length + b.id + (B[b.t].market ? TRADE.res.map(k => pl.mkt && pl.mkt[k]).join() + '/' + alliesOf(pl).map(p => p.i).join() : '') : '') + '|' + Object.keys(pl.tech).join() + '|' + countB(G.me, 'temple') + '|' + UI.demolishArm + '|' + (UI.mode || '') + '|' + (b ? b.q.filter(i => i.k === 'r').map(i => i.id).join() : '');
}
function refreshPanels(force) {
  if (!G) return;
  const sk = selKeyNow(); if (force || sk !== UI.selKey) { UI.selKey = sk; buildSelPanel(); }
  updateSelPanel();
  const ck = cmdKeyNow(); if (force || ck !== UI.cmdKey) { UI.cmdKey = ck; buildCmdPanel(); }
  updateCmdPanel();
}
function portrait(e) {
  if (e.k === 'u') { const pl = G.pl[e.o]; return unitIcon(e.t, pl.color, P[pl.patron].style); }
  if (e.k === 'b') { const pl = G.pl[e.o]; return bldIcon(e.t, P[pl.patron].style, pl.color); }
  return iconURL('res' + e.t, c => { const s = e.t === 'gold' ? goldSprite() : berrySprite(3); const k = Math.min(60 / s.w, 60 / s.h); c.drawImage(s.cv, 32 - s.w * k / 2, 32 - s.h * k / 2, s.w * k, s.h * k); });
}
function buildSelPanel() {
  const el = $('selp'); const units = selUnits(); const one = selOne();
  el.classList.toggle('has-sel', G.sel.length > 0);
  const desel = '<button class="desel" type="button" data-a="desel" title="Désélectionner (Échap)" aria-label="Désélectionner">✕</button>';
  if (!G.sel.length) { el.innerHTML = '<p class="hint">' + (UI.touch ? 'Touchez une unité ou un bâtiment. Glissez pour vous déplacer.' : 'Cliquez sur une unité ou un bâtiment. Clic droit pour donner un ordre.') + '</p>'; return; }
  if (units.length > 1) {
    const counts = {}; for (const u of units) counts[u.t] = (counts[u.t] || 0) + 1;
    let h = '<div class="multi">';
    for (const t in counts) h += '<button class="chip" data-a="only:' + t + '" title="Ne garder que : ' + esc(unitLook(t, G.pl[G.me].patron).plural) + '"><img src="' + unitIcon(t, G.pl[G.me].color, myStyle()) + '" alt=""><b>' + counts[t] + '</b></button>';
    h += '</div><p class="sub">' + units.length + ' unités sélectionnées</p>';
    el.innerHTML = desel + h; return;
  }
  const e = one || units[0]; if (!e) { el.innerHTML = ''; return; }
  const owner = e.o >= 0 ? G.pl[e.o] : null;
  let name = e.k === 'u' ? unitLook(e.t, owner.patron).name : e.k === 'b' ? B[e.t].name : RES_ENT_NAME[e.t];
  let h = '<div class="one"><img class="por" src="' + portrait(e) + '" alt=""><div class="info">';
  h += '<div class="nm">' + esc(name) + (owner && e.o !== G.me ? ' <span class="own" style="color:' + owner.color + '">· ' + esc(owner.name) + '</span>' : '') + '</div>';
  if (e.k !== 'r') h += '<div class="hp"><i id="sp-hpf"></i><span id="sp-hpt"></span></div>';
  h += '<div class="st" id="sp-st"></div>';
  if (e.k === 'b' && e.o === G.me && e.q.length) {
    h += '<div class="queue">';
    e.q.forEach((it, i) => {
      const src = it.k === 'u' ? unitIcon(it.id, G.pl[G.me].color, myStyle()) : glyphIcon(R[it.id].icon);
      h += '<button class="qi" data-a="unq:' + i + '" title="Annuler"><img src="' + src + '" alt="">' + (i === 0 ? '<i class="qp" id="sp-qp"></i>' : '') + '</button>';
    });
    h += '</div>';
  }
  h += '</div></div>';
  el.innerHTML = desel + h;
}
function updateSelPanel() {
  const units = selUnits(), one = selOne();
  const e = one || (units.length === 1 ? units[0] : null); if (!e || e.dead) return;
  const f = $('sp-hpf'), t = $('sp-hpt'), st = $('sp-st');
  if (f) { const frac = e.k === 'b' && !e.built ? e.prog : e.hp / e.mhp; f.style.width = (clamp(frac, 0, 1) * 100).toFixed(1) + '%'; f.className = frac > 0.6 ? '' : frac > 0.3 ? 'mid' : 'low'; }
  if (t) t.textContent = Math.ceil(Math.max(0, e.hp)) + ' / ' + e.mhp;
  if (st) {
    let s = '';
    if (e.k === 'u') {
      const d = U[e.t];
      if (e.t === 'villager') {
        s = e.st === 'gather' ? ('Récolte : ' + RES_SHORT[e.lastType || 'food'] + (e.carry.amt > 0 ? ' (' + Math.floor(e.carry.amt) + '/' + CARRY + ')' : '')) : STATE_TXT[e.st];
      } else {
        s = 'Attaque ' + Math.round(atkOf(e) * 10) / 10 + ' · Armure ' + armorOf(e) + (isFar(d) ? ' · Portée ' + d.range : '') + ' · ' + STATE_TXT[e.st];
        if (d.summon) s += ' · disparaît dans ' + Math.max(0, Math.ceil(e.expire - G.time)) + ' s';
      }
      if (e.frozen > G.time) s += ' · gelé';
    } else if (e.k === 'b') {
      const d = B[e.t];
      if (!e.built) s = 'En construction : ' + Math.floor(e.prog * 100) + ' %';
      else {
        const parts = [];
        if (d.pop) parts.push('+' + popOf(G.pl[e.o], e.t) + ' population');
        if (d.foi && e.o >= 0) parts.push('+' + (d.foi * foiMult(G.pl[e.o]) * 60).toFixed(0) + ' Foi par minute');
        if (d.shoot) parts.push('Tir ' + (d.shoot.atk + (G.pl[e.o].tech.walls ? 3 : 0)) + ', portée ' + d.shoot.range);
        if (d.market && e.o === G.me) parts.push('Cours : ' + TRADE.res.map(k => RES_SHORT[k] + ' ' + tradePrice(G.pl[G.me], k, false) + '/' + tradePrice(G.pl[G.me], k, true) + ' or').join(', '));
        if (d.gate) parts.push('Ouverte à votre camp, fermée aux ennemis');
        if (e.t === 'farm') parts.push(e.farmer && (G.mp || G.byId.get(e.farmer)) ? 'Cultivée' : 'Libre');
        const it = e.q[0];
        if (it && e.o === G.me) parts.unshift((it.blocked ? 'Population maximale : bâtissez des maisons' : (it.k === 'u' ? unitLook(it.id, G.pl[G.me].patron).name : R[it.id].name) + ' ' + Math.floor(it.p * 100) + ' %'));
        s = parts.join(' · ');
      }
    } else s = Math.ceil(e.amt) + ' ' + (e.t === 'gold' ? 'or' : 'nourriture') + ' restants';
    if (st.textContent !== s) st.textContent = s;
  }
  const qp = $('sp-qp'); if (qp && e.k === 'b' && e.q[0]) qp.style.setProperty('--p', e.q[0].p.toFixed(3));
}
function cmdBtn(a, img, label, cost, tip, extraCls, badge, cc) {
  return '<button class="cmd ' + (extraCls || '') + '" data-a="' + a + '" data-tip="' + esc(tip || '') + '"' + (cost ? ' data-cost="' + esc(JSON.stringify(cost)) + '"' : '') + '><img src="' + img + '" alt=""><span class="cn">' + esc(label) + '</span>' + (cost ? '<span class="cc">' + (cc || costHTML(cost)) + '</span>' : '') + (badge || '') + '</button>';
}
/* Âges : contenu verrouillé grisé, avec le numéro de l'âge requis */
const lockTip = d => ' Nécessite l’' + AGES[d.age].name + '.';
const ageBadge = d => '<span class="ab" aria-hidden="true">' + AGES[d.age].short + '</span>';
function ageToast(d) { toast('Nécessite l’' + AGES[d.age].name + ' : passez à l’âge suivant depuis la Cité.', 'warn'); sfx('err'); }
function buildCmdPanel() {
  const el = $('cmdp'); const units = selUnits(); const pl = G.pl[G.me]; const sty = myStyle(); let h = '';
  if (units.length) {
    if (units.some(u => u.t === 'villager')) {
      for (const t of BUILD_LIST) { const lk = !unlocked(pl, B[t]); h += cmdBtn('build:' + t, bldIcon(t, sty, pl.color), B[t].name, B[t].cost, B[t].name + ' — ' + (t === 'house' ? '+' + popOf(pl, t) + ' de population.' : B[t].desc) + (lk ? lockTip(B[t]) : ''), (lk ? 'lock ' : '') + (UI.mode === 'place' && UI.placeType === t ? 'on' : ''), lk ? ageBadge(B[t]) : ''); }
    }
    if (units.some(u => u.t !== 'villager')) h += cmdBtn('amove', glyphIcon('amove'), 'Attaquer', null, 'Attaque-déplacement : vos unités combattent tout ennemi rencontré en chemin.', UI.mode === 'amove' ? 'on' : '');
    h += cmdBtn('stop', glyphIcon('stop'), 'Stop', null, 'Arrêter l’action en cours.');
  } else {
    const b = selBld();
    if (b) {
      if (b.built) {
        for (const t of trainable(b)) { const lk = !unlocked(pl, U[t]), lo = unitLook(t, pl.patron); h += cmdBtn('train:' + t, unitIcon(t, pl.color, sty), U[t].avatar ? 'Avatar' : lo.name, U[t].cost, lo.name + ' — ' + lo.desc + ' (' + U[t].time + ' s, population ' + U[t].pop + ')' + (lk ? lockTip(U[t]) : ''), (lk ? 'lock' : '') + (U[t].avatar ? ' ageup' : ''), lk ? ageBadge(U[t]) : ''); }
        for (const r of researchList(b)) {
          if (pl.tech[r]) continue;
          const queued = G.blds.some(x => !x.dead && x.o === G.me && x.q.some(it => it.k === 'r' && it.id === r));
          if (queued) continue;
          if (R[r].ageUp && R[r].ageUp !== ageOf(pl) + 1) continue; // seul le prochain âge est proposé
          if (R[r].req && !pl.tech[R[r].req]) continue;
          const lk = !unlocked(pl, R[r]);
          h += cmdBtn('res:' + r, glyphIcon(R[r].icon), R[r].ageUp ? 'Âge ' + AGES[R[r].ageUp].short : R[r].name, R[r].cost, R[r].name + ' — ' + R[r].desc + ' (' + R[r].time + ' s)' + (lk ? lockTip(R[r]) : ''), (lk ? 'lock' : '') + (R[r].ageUp ? ' ageup' : ''), lk ? ageBadge(R[r]) : '');
        }
        if (B[b.t].market) for (const buy of [false, true]) for (const k of TRADE.res) {
          const gold = tradePrice(pl, k, buy), lot = TRADE.lot + ' ' + RES_SHORT[k];
          h += cmdBtn('trade:' + (buy ? 'buy:' : 'sell:') + k, glyphIcon(k), buy ? 'Acheter' : 'Vendre', buy ? { gold } : { [k]: TRADE.lot }, buy ? 'Acheter ' + lot + ' pour ' + gold + ' or.' : 'Vendre ' + lot + ' contre ' + gold + ' or.', '', '', (buy ? '−' : '+') + costHTML({ gold }));
        }
        if (B[b.t].market) for (const p of alliesOf(pl)) for (const k of TRADE.gift) // un bouton par allié et par ressource, à la couleur de l'allié
          h += cmdBtn('give:' + p.i + ':' + k, glyphIcon(k), '→ ' + p.name, { [k]: TRADE.lot }, 'Envoyer ' + TRADE.lot + ' ' + RES_SHORT[k] + ' à ' + p.name + '.', '', '<i class="ally" style="background:' + p.color + '"></i>');
        if (B[b.t].trains) h += cmdBtn('rally', glyphIcon('rally'), 'Ralliement', null, 'Point où se rendent les unités formées. Touchez une ressource pour y envoyer les citoyens.', UI.mode === 'rally' ? 'on' : '');
      }
      h += cmdBtn('del', glyphIcon('del'), UI.demolishArm === b.id ? 'Confirmer' : (b.built ? 'Démolir' : 'Annuler'), null, b.built ? 'Détruire ce bâtiment.' : 'Annuler le chantier (remboursé en partie).', UI.demolishArm === b.id ? 'danger' : '');
    }
  }
  el.innerHTML = h;
}
function updateCmdPanel() {
  const pl = G.pl[G.me];
  for (const btn of $('cmdp').children) {
    const c = btn.dataset.cost; if (!c) continue;
    let ok = afford(pl, JSON.parse(c));
    const a = btn.dataset.a;
    if (a === 'build:temple' && countB(G.me, 'temple') >= B.temple.max) ok = false;
    if (a.startsWith('train:') && U[a.slice(6)].avatar && avatarBusy(G.me)) ok = false;
    btn.classList.toggle('na', !ok);
    if (a.startsWith('train:')) {
      const b = selBld(); const n = b ? b.q.filter(it => it.k === 'u' && it.id === a.slice(6)).length : 0;
      let badge = btn.querySelector('.qn');
      if (n && !badge) { badge = document.createElement('span'); badge.className = 'qn'; btn.appendChild(badge); }
      if (badge) { if (n) badge.textContent = n; else badge.remove(); }
    }
  }
}
function buildPowers() {
  const el = $('powers'); const pl = G.pl[G.me]; let h = '';
  for (const pid of P[pl.patron].powers) {
    const gp = GP[pid];
    h += '<button class="pw" data-p="' + pid + '" data-tip="' + esc(gp.name + ' — ' + gp.desc + ' Coût : ' + gp.cost + ' Foi, recharge ' + gp.cd + ' s.' + (gp.age ? lockTip(gp) : '')) + '" aria-label="' + esc(gp.name) + '"><img src="' + glyphIcon(pid) + '" alt=""><span class="pc">' + gp.cost + '</span>' + (gp.age ? ageBadge(gp) : '') + '</button>';
  }
  el.innerHTML = h;
}
function updatePowers() {
  const pl = G.pl[G.me]; const temple = hasTemple(pl);
  for (const btn of $('powers').children) {
    const pid = btn.dataset.p, gp = GP[pid], cd = Math.max(0, (pl.cd[pid] || 0) - G.time), lk = !unlocked(pl, gp);
    btn.style.setProperty('--cd', (cd / gp.cd).toFixed(3));
    btn.classList.toggle('locked', lk);
    btn.classList.toggle('off', lk || !temple || pl.res.foi < gp.cost);
    btn.classList.toggle('ready', !lk && temple && cd <= 0 && pl.res.foi >= gp.cost);
    btn.classList.toggle('on', UI.mode === 'power' && UI.powerId === pid);
  }
}
/* Pastille du Don : où en est la mécanique propre au dieu */
function donState(pl) {
  const n = Math.floor(pl.don || 0);
  if (pl.patron === 'zeus') return { t: n + '/' + DON.hits, f: n / DON.hits };
  if (pl.patron === 'odin') { const m = pl.tech.gates ? DON.gates : DON.fallen; return { t: n + '/' + m, f: n / m }; }
  if (pl.patron === 'ra') { const z = zenithOf(pl); return { t: z.on ? 'Zénith' : Math.ceil(z.left) + ' s', f: z.on ? 1 : 1 - z.left / DON.zenP, on: z.on }; }
  return { t: '+' + n, f: 0 };
}
const DON_ICON = { zeus: 'bolt', odin: 'einherjar', ra: 'sun', nitro: 'gold' };
function buildDon() {
  const d = P[G.pl[G.me].patron].don, el = $('don');
  el.title = d.name + ' — ' + d.desc; el.setAttribute('aria-label', d.name); el.innerHTML = '<img src="' + glyphIcon(DON_ICON[G.pl[G.me].patron]) + '" alt=""><span id="don-t"></span>'; UI.donKey = '';
}
function updateDon() {
  const s = donState(G.pl[G.me]), k = s.t + '|' + (s.on ? 1 : 0); if (k === UI.donKey) return; UI.donKey = k;
  $('don-t').textContent = s.t; const el = $('don'); el.style.setProperty('--p', (clamp(s.f, 0, 1) * 100).toFixed(0) + '%'); el.classList.toggle('on', !!s.on);
}
function syncBars() {
  const t = $('top').offsetHeight, b = $('bottom').offsetHeight;
  if (t !== UI.topH || b !== UI.botH) { UI.topH = t; UI.botH = b; document.documentElement.style.setProperty('--topH', t + 'px'); document.documentElement.style.setProperty('--botH', b + 'px'); }
}
function hudUpdate() {
  const pl = G.pl[G.me];
  syncBars();
  for (const k of RES_ORDER) { const v = String(Math.floor(pl.res[k])); const el = $('r-' + k); if (el.textContent !== v) el.textContent = v; }
  const pop = pl.popUsed + '/' + pl.popCap; const pe = $('r-pop'); if (pe.textContent !== pop) pe.textContent = pop;
  pe.parentElement.classList.toggle('full', pl.popUsed >= pl.popCap);
  const g = { food: 0, wood: 0, gold: 0 }; let idle = 0;
  for (const u of G.units) { if (u.dead || u.o !== G.me || u.t !== 'villager') continue; if (u.st === 'gather' && u.lastType) g[u.lastType]++; else if (u.st === 'idle') idle++; }
  for (const k of ['food', 'wood', 'gold']) { const el = $('g-' + k); const v = g[k] ? String(g[k]) : ''; if (el.textContent !== v) el.textContent = v; }
  const ie = $('idle-n'); ie.textContent = idle; ie.hidden = idle === 0; $('q-idle').classList.toggle('alert', idle > 0);
  $('clock').textContent = fmtTime(G.time);
  const ag = ageOf(pl); let up = -1;
  for (const b of G.blds) if (!b.dead && b.o === G.me && b.t === 'city' && b.q[0] && b.q[0].k === 'r' && R[b.q[0].id] && R[b.q[0].id].ageUp) up = Math.max(up, b.q[0].p);
  const ak = ag + ':' + (up >= 0 ? Math.floor(up * 50) : -1);
  if (UI.ageKey !== ak) {
    UI.ageKey = ak; const el = $('age-badge');
    el.querySelector('b').textContent = AGES[ag].short; el.classList.toggle('up', up >= 0); el.style.setProperty('--p', (up >= 0 ? up * 100 : 0).toFixed(0) + '%');
    el.title = AGES[ag].name + (up >= 0 ? ' — passage à l’' + AGES[ag + 1].name + ' : ' + Math.floor(up * 100) + ' %' : ag < AGES.length - 1 ? ' — passez à l’âge suivant depuis la Cité' : '');
  }
  updatePowers(); updateDon();
  if (UI.mode) updateConfirm();
  // conseils de départ
  if (!G.over && UI.hintsOn) {
    const H0 = [[2, UI.touch ? 'Touchez un citoyen, puis un buisson, un arbre ou la mine d’or pour récolter.' : 'Clic gauche pour choisir une unité, clic droit pour lui donner un ordre.'],
      [22, 'Formez des citoyens à la Cité et bâtissez des maisons pour loger votre peuple.'],
      [80, 'La Caserne forme l’armée. À la Cité, passez à l’Âge des Cités pour débloquer le Temple et les pouvoirs divins.'],
      [160, (([a, b, c]) => a + ' bat ' + b + ', ' + b + ' bat ' + c + ', ' + c + ' bat ' + a + '.')(['hoplite', 'cavalier', 'archer'].map(t => unitLook(t, pl.patron).name))],
      [230, P[pl.patron].don.name + ' : ' + P[pl.patron].don.desc]];
    while (G.hints < H0.length && G.time >= H0[G.hints][0]) { toast(H0[G.hints][1], 'info'); G.hints++; }
  }
}
function idleNext() {
  const idle = G.units.filter(u => !u.dead && u.o === G.me && u.t === 'villager' && u.st === 'idle');
  if (!idle.length) { toast('Aucun citoyen inactif.', 'info'); return; }
  UI.idleIdx = (UI.idleIdx + 1) % idle.length; const u = idle[UI.idleIdx];
  setSel([u.id]); centerOn(u.x, u.y); sfx('click');
}
function selectArmy() {
  const mil = G.units.filter(u => !u.dead && u.o === G.me && u.t !== 'villager');
  if (!mil.length) { toast('Vous n’avez pas encore de soldats.', 'info'); return; }
  const now = performance.now();
  setSel(mil.map(u => u.id)); sfx('click');
  if (now - UI.armyT < 600) { const c = centroid(mil); centerOn(c.x, c.y); }
  UI.armyT = now;
}

/* ----- Info-bulle ----- */
let tipT = 0;
function showTip(btn) {
  const tip = $('tip'), txt = btn.dataset.tip; if (!txt) return;
  tip.textContent = txt; tip.hidden = false;
  const r = btn.getBoundingClientRect(), tw = Math.min(280, innerWidth - 16);
  tip.style.maxWidth = tw + 'px';
  const x = clamp(r.left + r.width / 2 - tw / 2, 8, innerWidth - tw - 8);
  tip.style.left = x + 'px'; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
}
function hideTip() { clearTimeout(tipT); $('tip').hidden = true; }

/* ----- Saisie sur le canevas ----- */
const PTR = new Map(); let GEST = null; let longT = 0;
function canvasXY(e) { const r = CV.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function startPinch() {
  const pts = [...PTR.values()]; const a = pts[0], b = pts[1];
  GEST = { k: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: G.cam.z };
  GEST.w = s2w((a.x + b.x) / 2, (a.y + b.y) / 2); UI.box = null;
}
function updatePinch() {
  const pts = [...PTR.values()]; if (pts.length < 2) return; const a = pts[0], b = pts[1];
  const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  G.cam.z = clamp(GEST.z0 * d / GEST.d0, ZMIN, ZMAX);
  G.cam.x = GEST.w.x - mx / G.cam.z; G.cam.y = GEST.w.y - my / G.cam.z; clampCam();
}
function targetScreen() {
  if (UI.mode === 'place' && UI.ghost) { const s = B[UI.placeType].size; return w2s((UI.ghost.tx + s / 2) * T, (UI.ghost.ty + s / 2) * T); }
  if (UI.mode === 'power' && UI.ptarget) return w2s(UI.ptarget.x, UI.ptarget.y);
  return null;
}
function onPtrDown(e) {
  if (!G || G.paused) return;
  audioUnlock(); hideTip();
  try { CV.setPointerCapture(e.pointerId); } catch (_) { }
  const [x, y] = canvasXY(e);
  PTR.set(e.pointerId, { x, y, sx: x, sy: y, t0: performance.now(), type: e.pointerType });
  if (e.pointerType === 'mouse') { onMouseDown(e, x, y); return; }
  UI.touch = true;
  if (PTR.size >= 2) { clearTimeout(longT); startPinch(); return; }
  // tracé de muraille : il suit un doigt ; deux doigts déplacent toujours la vue
  if (UI.mode === 'place' && UI.placeType === 'wall') { GEST = { k: 'line', id: e.pointerId, moved: false }; return; }
  if (UI.mode === 'place' || UI.mode === 'power') {
    const ts = targetScreen();
    if (ts && Math.hypot(ts.x - x, ts.y - y) < 70 * Math.max(1, G.cam.z)) { GEST = { k: 'ghost', id: e.pointerId, moved: false }; return; }
  }
  GEST = { k: 'tap', id: e.pointerId };
  const id = e.pointerId;
  longT = setTimeout(() => {
    if (GEST && GEST.k === 'tap' && GEST.id === id && !UI.mode) {
      const p = PTR.get(id); if (!p) return;
      GEST = { k: 'box', id }; UI.box = { x0: p.sx, y0: p.sy, x1: p.x, y1: p.y };
      try { navigator.vibrate && navigator.vibrate(12); } catch (_) { }
    }
  }, 400);
}
function onPtrMove(e) {
  if (!G) return;
  const [x, y] = canvasXY(e);
  if (e.pointerType === 'mouse') { onMouseMove(e, x, y); return; }
  const p = PTR.get(e.pointerId); if (!p) return;
  const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y;
  if (!GEST) return;
  if (GEST.k === 'pinch') { updatePinch(); return; }
  if (GEST.id !== e.pointerId) return;
  const moved = Math.hypot(x - p.sx, y - p.sy) > 10;
  if (GEST.k === 'tap' && moved) {
    clearTimeout(longT);
    if (UI.boxMode && !UI.mode) { GEST = { k: 'box', id: e.pointerId }; UI.box = { x0: p.sx, y0: p.sy, x1: x, y1: y }; }
    else GEST = { k: 'pan', id: e.pointerId };
  }
  if (GEST.k === 'line' && (moved || GEST.moved)) {
    if (!GEST.moved) { GEST.moved = true; const a = s2w(p.sx, p.sy); setGhost(a.x, a.y); UI.lineA = UI.ghost; }
    const w = s2w(x, y); setGhost(w.x, w.y);
  }
  if (GEST.k === 'pan') { G.cam.x -= dx / G.cam.z; G.cam.y -= dy / G.cam.z; clampCam(); }
  else if (GEST.k === 'box') { UI.box.x1 = x; UI.box.y1 = y; }
  else if (GEST.k === 'ghost') { if (moved) GEST.moved = true; if (GEST.moved) { const w = s2w(x, y - (UI.mode === 'place' ? 30 : 0)); setTarget(w.x, w.y); } }
}
function onPtrUp(e, cancel) {
  if (!G) return;
  const p = PTR.get(e.pointerId); PTR.delete(e.pointerId);
  if (e.pointerType === 'mouse') { if (!cancel) onMouseUp(e); else { GEST = null; UI.box = null; } return; }
  clearTimeout(longT);
  if (!GEST || !p) { if (!PTR.size) GEST = null; return; }
  if (GEST.k === 'pinch') {
    if (PTR.size === 1) { const [id, q] = [...PTR.entries()][0]; q.sx = q.x; q.sy = q.y; GEST = { k: 'pan', id }; }
    else if (PTR.size === 0) GEST = null;
    return;
  }
  if (GEST.id !== e.pointerId) return;
  const g = GEST; GEST = null;
  if (cancel) { UI.box = null; return; }
  if (g.k === 'line') { if (!g.moved) { const w = s2w(p.x, p.y); lineTap(w.x, w.y); } }
  else if (g.k === 'tap') onTap(p.x, p.y);
  else if (g.k === 'box') { const b = UI.box; UI.box = null; if (b && Math.hypot(b.x1 - b.x0, b.y1 - b.y0) > 14) { boxSelect(b, false); if (UI.boxMode) setBoxMode(false); } else onTap(p.x, p.y); }
  else if (g.k === 'ghost' && !g.moved) { const w = s2w(p.x, p.y); setTarget(w.x, w.y); }
}
function onTap(sx, sy) {
  const w = s2w(sx, sy);
  if (UI.mode === 'place' || UI.mode === 'power') { setTarget(w.x, w.y); return; }
  if (UI.mode === 'amove' || UI.mode === 'rally') { modeClick(w); return; }
  const hit = pick(w.x, w.y), now = performance.now();
  if (hit && hit.k === 'u' && hit.o === G.me && now - UI.lastTap.t < 340 && UI.lastTap.id === hit.id) { selectSameType(hit); UI.lastTap.t = 0; return; }
  UI.lastTap = { t: now, id: hit ? hit.id : 0 };
  contextAt(w.x, w.y, true, hit);
}
function onMouseDown(e, x, y) {
  UI.touch = false;
  const w = s2w(x, y);
  if (e.button === 2) { if (UI.mode) { cancelMode(); return; } contextAt(w.x, w.y, false); return; }
  if (e.button === 1) { GEST = { k: 'mpan', lx: x, ly: y }; e.preventDefault(); return; }
  if (e.button !== 0) return;
  if (UI.mode === 'place') {
    setGhost(w.x, w.y);
    if (UI.placeType === 'wall') { UI.lineA = UI.ghost; GEST = { k: 'mline', shift: e.shiftKey }; updateConfirm(); } else confirmPlace(e.shiftKey);
    return;
  }
  if (UI.mode === 'power') { UI.ptarget = w; confirmPower(); return; }
  if (UI.mode === 'amove' || UI.mode === 'rally') { modeClick(w); return; }
  GEST = { k: 'mdown', sx: x, sy: y, shift: e.shiftKey };
}
function onMouseMove(e, x, y) {
  UI.mouse = { x, y }; UI.mouseW = s2w(x, y);
  if (UI.mode === 'place') setGhost(UI.mouseW.x, UI.mouseW.y);
  if (UI.mode === 'power') UI.ptarget = UI.mouseW;
  if (!GEST) return;
  if (GEST.k === 'mpan') { G.cam.x -= (x - GEST.lx) / G.cam.z; G.cam.y -= (y - GEST.ly) / G.cam.z; GEST.lx = x; GEST.ly = y; clampCam(); }
  else if (GEST.k === 'mdown' && Math.hypot(x - GEST.sx, y - GEST.sy) > 6) { GEST.k = 'mbox'; UI.box = { x0: GEST.sx, y0: GEST.sy, x1: x, y1: y }; }
  else if (GEST.k === 'mbox') { UI.box.x1 = x; UI.box.y1 = y; }
}
function onMouseUp() {
  const g = GEST; GEST = null; if (!g) return;
  if (g.k === 'mline') { if (UI.mode === 'place' && UI.lineA) confirmPlace(g.shift); return; }
  if (g.k === 'mbox') { const b = UI.box; UI.box = null; boxSelect(b, g.shift); return; }
  if (g.k === 'mdown') {
    const w = s2w(g.sx, g.sy), hit = pick(w.x, w.y), now = performance.now();
    if (hit && hit.k === 'u' && hit.o === G.me && now - UI.lastTap.t < 340 && UI.lastTap.id === hit.id) { selectSameType(hit); UI.lastTap.t = 0; return; }
    UI.lastTap = { t: now, id: hit ? hit.id : 0 };
    if (hit && hit.k === 'u' && hit.o === G.me && g.shift) {
      const cur = selUnits().map(u => u.id); const i = cur.indexOf(hit.id);
      if (i >= 0) cur.splice(i, 1); else cur.push(hit.id); setSel(cur);
    } else if (hit) setSel([hit.id]);
    else if (!g.shift) setSel([]);
    if (hit) sfx('click');
  }
}
function miniEvent(e) {
  const m = UI.mini; if (!m || !G || !m.k) return;
  const r = $('mini').getBoundingClientRect();
  const x = (e.clientX - r.left - m.ox) / m.k * T, y = (e.clientY - r.top - m.oy) / m.k * T;
  if (e.button === 2 && selUnits().length) { ACT.move(selUnits(), x, y, false); mark(x, y); return; }
  centerOn(x, y);
}

/* ----- Disposition ----- */
function layout() {
  DPR = PERF.low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  VW = window.innerWidth; VH = window.innerHeight;
  if (CV) { const cw = Math.round(VW * DPR), ch = Math.round(VH * DPR); if (CV.width !== cw || CV.height !== ch) { CV.width = cw; CV.height = ch; } }
  if (!$('menu').hidden) applySky();
  const top = $('top'), bot = $('bottom');
  UI.topH = top && !$('hud').hidden ? top.offsetHeight : 0;
  UI.botH = bot && !$('hud').hidden ? bot.offsetHeight : 0;
  document.documentElement.style.setProperty('--topH', UI.topH + 'px');
  document.documentElement.style.setProperty('--botH', UI.botH + 'px');
  const mc = $('mini');
  if (mc) {
    const w = mc.clientWidth || 120, h = mc.clientHeight || 120, d = Math.min(window.devicePixelRatio || 1, 2);
    mc.width = Math.round(w * d); mc.height = Math.round(h * d);
    UI.mini = { ctx: mc.getContext('2d'), w, h, dpr: d, k: UI.mini && UI.mini.k, ox: 0, oy: 0 };
  }
  if (G) clampCam();
}

/* ----- Écrans ----- */
function showScreen(id) { for (const s of ['menu', 'pause', 'end', 'help']) { const el = $(s); if (el) el.hidden = s !== id && !(id === 'help' && s === UI.helpFrom); } }
function enterGame() {
  $('menu').hidden = true; $('end').hidden = true; $('pause').hidden = true; $('help').hidden = true; $('hud').hidden = false;
  UI.mode = null; UI.box = null; UI.pings = []; MARKS.length = 0; $('confirm').hidden = true; setBoxMode(false);
  layout(); buildPowers(); buildDon(); refreshPanels(true);
  G.paused = false;
  $('b-speed').hidden = !!G.mp; $('b-chat').hidden = !G.mp; $('chatbar').hidden = true;
  try { UI.hintsOn = !localStorage.getItem('mythomachie.hints'); localStorage.setItem('mythomachie.hints', '1'); } catch (_) { UI.hintsOn = true; }
  if (G.time > 5 || G.mp) UI.hintsOn = false;
  $('b-speed').textContent = '×' + String(G.speed).replace('.', ',');
}
function startNewGame(extra) {
  const o = Object.assign({}, MENU, extra || {});
  if (o.seed == null) o.seed = (Math.random() * 1e9) | 0;
  try { localStorage.setItem('mythomachie.menu', JSON.stringify(MENU)); } catch (_) { }
  setupGame(o); prepareRender();
  G.cam.z = VW < 700 ? 1.05 : 1.3;
  enterGame();
  const city = G.blds.find(b => b.o === G.me && b.t === 'city');
  if (city) centerOn(city.x, city.y + 40);
  sfx('start');
}
function pauseGame() {
  if (!G || (G.over && !G.mp)) return;
  G.paused = !G.mp; cancelMode(); hideTip();
  $('pause').hidden = false;
  $('h-pause').textContent = G.mp ? 'Menu (la partie continue)' : 'Pause';
  $('b-save').hidden = !!G.mp; $('pause-speed').hidden = !!G.mp;
  $('b-quit').textContent = G.mp && !G.over ? 'Abandonner et quitter' : 'Quitter vers le menu';
  $('mp-players').hidden = !G.mp; if (G.mp) $('mp-players').innerHTML = mpPlayersHTML();
  const sp = $('pause').querySelectorAll('[data-speed]'); for (const b of sp) b.setAttribute('aria-pressed', String(+b.dataset.speed === G.speed));
  $('b-sound').textContent = AU.on ? 'Sons : activés' : 'Sons : coupés';
  $('save-msg').textContent = '';
}
function resumeGame() { $('pause').hidden = true; if (G) G.paused = false; }
function quitToMenu() {
  if (G && G.mp) { netSend({ t: 'leave' }); NET.want = false; lsSet('mythomachie.enligne', ''); if (NET.ws) try { NET.ws.close(); } catch (_) { } }
  else if (G && !G.over) saveGame(true);
  $('pause').hidden = true; $('end').hidden = true; $('hud').hidden = true; $('menu').hidden = false;
  freeRender(G); G = null; refreshContinue(); layout();
}
function showEnd(win, spectate) {
  if (!G) return;
  $('end-title').textContent = win ? 'Victoire' : 'Défaite';
  $('b-watch').hidden = !spectate; $('b-again').textContent = G.mp ? 'Rejouer en ligne' : 'Nouvelle partie';
  const st = G.mp && NET.endMsg ? NET.endMsg.players : null;
  $('end-title').className = win ? 'win' : 'lose';
  $('end-sub').textContent = win ? 'Les panthéons rivaux sont tombés. Votre dieu règne seul.' : 'Votre peuple est dispersé. Les dieux rivaux se partagent vos terres.';
  let h = '<table><thead><tr><th>Camp</th><th title="Ressources récoltées">Récolte</th><th title="Unités formées">Formées</th><th title="Unités perdues">Perdues</th><th title="Ennemis abattus">Abattus</th><th title="Bâtiments ennemis rasés">Rasés</th></tr></thead><tbody>';
  for (const p of G.pl) { const s = st ? st[p.i].stats : p.stats; h += '<tr><td><i class="dot" style="background:' + p.color + '"></i>' + esc(p.name) + ' <small>(' + P[p.patron].name + ')</small></td><td>' + Math.floor(s.gathered) + '</td><td>' + s.trained + '</td><td>' + s.lost + '</td><td>' + s.kills + '</td><td>' + s.bKilled + '</td></tr>'; }
  h += '</tbody></table><p class="sub">Durée : ' + fmtTime(G.time) + '</p>';
  if (G.mp && !st) h = h.replace(/<tbody>.*<\/tbody>/, '<tbody></tbody>') + '<p class="sub">Les scores s’afficheront à la fin de la partie.</p>';
  $('end-stats').innerHTML = h;
  $('end').hidden = false;
  if (!G.mp) clearSave();
  sfx(win ? 'win' : 'lose');
}
function refreshContinue() {
  const s = loadSaveMeta(); const b = $('b-continue');
  if (s) { b.hidden = false; b.textContent = 'Reprendre la partie (' + P[s.patron].name + ', ' + fmtTime(s.time) + ')'; } else b.hidden = true;
}
function renderGods() {
  const el = $('gods'); let h = '';
  for (const pid of PATRONS) {
    const p = P[pid];
    h += '<button class="god" data-god="' + pid + '" aria-pressed="' + (MENU.patron === pid) + '"><canvas width="144" height="144" aria-hidden="true"></canvas><span class="gn">' + p.name + '</span><span class="gr">' + p.realm + ' · ' + p.people + '</span>' +
      '<span class="gw">« ' + p.way + ' »</span><span class="gl gd"><b>Don</b> <em>' + p.don.name + '</em> : ' + p.don.desc + ' ' + p.bonus + '</span>' +
      [[1, mythsOf({ patron: pid }).map(t => U[t].name)], [2, [U[p.elite].name, R[p.dogma].name]], [3, [U[p.avatar].name]]].map(([a, l]) => '<span class="gl"><b>Âge ' + AGES[a].short + '</b> ' + l.concat(GP[p.powers[a - 1]].name).join(' · ') + '</span>').join('') + '</button>';
  }
  el.innerHTML = h.replace(/(\d) (%|s\b|PV)/g, '$1\u00a0$2');
  for (const b of el.querySelectorAll('.god')) { const c = b.querySelector('canvas').getContext('2d'); c.scale(2, 2); drawEmblem(c, b.dataset.god, 72); }
}
function syncMenu() {
  for (const b of document.querySelectorAll('.god')) b.setAttribute('aria-pressed', String(b.dataset.god === MENU.patron));
  for (const seg of document.querySelectorAll('.seg[data-opt]')) for (const b of seg.children) b.setAttribute('aria-pressed', String(String(MENU[seg.dataset.opt]) === b.dataset.v));
}

/* ----- Ciel du menu ----- */
const SKY = { stars: [], links: [], w: 0, h: 0 };
function initSky() {
  const r = mulberry32(20261121);
  SKY.stars = []; for (let i = 0; i < 160; i++) SKY.stars.push({ x: r(), y: r() * 0.9, s: r() * 1.4 + 0.3, p: r() * TAU });
  SKY.links = [];
  const groups = [[0.12, 0.18], [0.8, 0.14], [0.68, 0.62], [0.2, 0.66]];
  for (const [gx, gy] of groups) { const pts = []; for (let k = 0; k < 6; k++) pts.push({ x: gx + (r() - 0.5) * 0.16, y: gy + (r() - 0.5) * 0.18 }); SKY.links.push(pts); }
  applySky();
}
/* Ciel du menu : une image fixe (SVG en fond de #menu), refaite seulement quand la taille de l'écran change.
   Pas de canevas redessiné en continu : certains Chrome Android affichaient alors le menu en clignotant. */
function applySky() {
  const m = $('menu'), w = Math.round(innerWidth), h = Math.round(innerHeight);
  if (!m || !SKY.stars.length || (SKY.w === w && SKY.h === h)) return;
  SKY.w = w; SKY.h = h;
  const f = n => n.toFixed(1);
  let v = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a1c"/><stop offset=".55" stop-color="#121a4a"/><stop offset="1" stop-color="#2a2250"/></linearGradient></defs>' +
    '<rect width="' + w + '" height="' + h + '" fill="url(#g)"/><g fill="#f3e9c8">';
  for (const st of SKY.stars) v += '<circle cx="' + f(st.x * w) + '" cy="' + f(st.y * h) + '" r="' + f(st.s) + '" fill-opacity="' + (0.45 + 0.4 * Math.sin(st.p)).toFixed(2) + '"/>';
  v += '</g><g fill="none" stroke="#d9b552" stroke-opacity="0.22">';
  for (const pts of SKY.links) v += '<polyline points="' + pts.map(p => f(p.x * w) + ',' + f(p.y * h)).join(' ') + '"/>';
  v += '</g><g fill="#f3dd92" fill-opacity="0.9">';
  for (const pts of SKY.links) for (const p of pts) v += '<circle cx="' + f(p.x * w) + '" cy="' + f(p.y * h) + '" r="1.8"/>';
  const hz = h * 0.82; let d = 'M0 ' + h + 'L0 ' + f(hz);
  for (let x = 0; x <= w; x += 24) d += 'L' + x + ' ' + f(hz - Math.abs(Math.sin(x * 0.006)) * 38 - Math.sin(x * 0.021) * 10);
  v += '</g><path d="' + d + 'L' + w + ' ' + h + 'Z" fill="#050712" fill-opacity="0.85"/></svg>';
  m.style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(v) + '")';
}

/* ----- Initialisation ----- */
function initUI() {
  CV = $('cv'); CTX = CV.getContext('2d');
  UI.touch = matchMedia('(pointer: coarse)').matches;
  for (const img of document.querySelectorAll('img[data-g]')) img.src = glyphIcon(img.dataset.g);
  try { const m = JSON.parse(localStorage.getItem('mythomachie.menu') || 'null'); if (m) for (const k in MENU) if (m[k] != null) MENU[k] = m[k]; } catch (_) { }
  if (!P[MENU.patron]) MENU.patron = 'zeus';
  renderGods(); syncMenu(); initSky(); refreshContinue();
  $('help-gods').innerHTML = PATRONS.map(g => { const p = P[g]; return '<li><b>' + p.name + ' — ' + p.way.toLowerCase() + '</b><br>' + ['<b>' + p.don.name + '.</b> ' + p.don.desc + ' ' + p.bonus].concat([p.elite, p.avatar].map(t => '<b>' + U[t].name + '.</b> ' + U[t].desc)).join('<br>') + '</li>'; }).join('').replace(/(\d) (%|s\b|PV)/g, '$1\u00a0$2');
  $('gods').addEventListener('click', e => { const b = e.target.closest('.god'); if (!b) return; MENU.patron = b.dataset.god; syncMenu(); audioUnlock(); sfx('click'); });
  for (const seg of document.querySelectorAll('.seg[data-opt]')) seg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const k = seg.dataset.opt;
    MENU[k] = k === 'ais' ? +b.dataset.v : b.dataset.v; syncMenu(); audioUnlock(); sfx('click');
  });
  $('b-play').addEventListener('click', () => { audioUnlock(); startNewGame(); });
  $('b-continue').addEventListener('click', () => { audioUnlock(); if (!loadGame()) { toast('Sauvegarde illisible.', 'bad'); refreshContinue(); } });
  $('b-help').addEventListener('click', () => { UI.helpFrom = 'menu'; $('help').hidden = false; });
  $('help-close').addEventListener('click', () => { $('help').hidden = true; });
  // Sur le site, le lien télécharge index.html ; dans la visionneuse Claude ou une copie locale, on enregistre la page en mémoire.
  $('b-download').addEventListener('click', e => { if ((window.claude && typeof window.claude.use === 'function') || location.protocol === 'file:') { e.preventDefault(); downloadGame(); } });
  $('b-menu').addEventListener('click', pauseGame);
  $('b-speed').addEventListener('click', () => { const s = [1, 1.5, 2]; G.speed = s[(s.indexOf(G.speed) + 1) % s.length]; $('b-speed').textContent = '×' + String(G.speed).replace('.', ','); sfx('click'); });
  $('b-resume').addEventListener('click', resumeGame);
  $('b-save').addEventListener('click', () => { $('save-msg').textContent = saveGame() ? 'Partie sauvegardée dans ce navigateur.' : 'Sauvegarde impossible ici (stockage indisponible).'; });
  $('b-sound').addEventListener('click', () => { AU.on = !AU.on; $('b-sound').textContent = AU.on ? 'Sons : activés' : 'Sons : coupés'; try { localStorage.setItem('mythomachie.sound', AU.on ? '1' : '0'); } catch (_) { } });
  $('b-help2').addEventListener('click', () => { UI.helpFrom = 'pause'; $('help').hidden = false; });
  $('b-quit').addEventListener('click', quitToMenu);
  for (const b of $('pause').querySelectorAll('[data-speed]')) b.addEventListener('click', () => { G.speed = +b.dataset.speed; $('b-speed').textContent = '×' + String(G.speed).replace('.', ','); for (const x of $('pause').querySelectorAll('[data-speed]')) x.setAttribute('aria-pressed', String(x === b)); });
  $('b-again').addEventListener('click', () => { $('end').hidden = true; if (G && G.mp) { quitToMenu(); openOnline(); } else startNewGame(); });
  $('b-watch').addEventListener('click', () => { $('end').hidden = true; });
  $('b-tomenu').addEventListener('click', quitToMenu);
  $('confirm-ok').addEventListener('click', () => { if (UI.mode === 'place') confirmPlace(false); else if (UI.mode === 'power') confirmPower(); });
  $('confirm-no').addEventListener('click', cancelMode);
  $('q-idle').addEventListener('click', idleNext);
  $('don').addEventListener('click', () => { const p = P[G.pl[G.me].patron]; toast(p.don.name + ' : ' + p.don.desc, 'info'); sfx('click'); });
  $('q-army').addEventListener('click', selectArmy);
  $('q-box').addEventListener('click', () => { setBoxMode(!UI.boxMode); if (UI.boxMode) toast('Glissez le doigt pour entourer vos unités.', 'info'); });
  const panelClick = e => { const b = e.target.closest('[data-a]'); if (!b) return; hideTip(); audioUnlock(); doAction(b.dataset.a); };
  $('cmdp').addEventListener('click', panelClick); $('selp').addEventListener('click', panelClick);
  $('powers').addEventListener('click', e => { const b = e.target.closest('.pw'); if (!b) return; hideTip(); audioUnlock(); if (UI.mode === 'power' && UI.powerId === b.dataset.p) cancelMode(); else startPower(b.dataset.p); });
  for (const box of [$('cmdp'), $('powers')]) {
    box.addEventListener('pointerover', e => { const b = e.target.closest('[data-tip]'); if (b && e.pointerType === 'mouse') { clearTimeout(tipT); tipT = setTimeout(() => showTip(b), 250); } });
    box.addEventListener('pointerout', e => { if (e.pointerType === 'mouse') hideTip(); });
    box.addEventListener('pointerdown', e => { const b = e.target.closest('[data-tip]'); if (b && e.pointerType !== 'mouse') { clearTimeout(tipT); tipT = setTimeout(() => showTip(b), 450); } });
    box.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') setTimeout(hideTip, 1600); });
  }
  CV.addEventListener('pointerdown', onPtrDown);
  CV.addEventListener('pointermove', onPtrMove);
  CV.addEventListener('pointerup', e => onPtrUp(e, false));
  CV.addEventListener('pointercancel', e => onPtrUp(e, true));
  CV.addEventListener('contextmenu', e => e.preventDefault());
  CV.addEventListener('wheel', e => {
    if (!G) return; e.preventDefault();
    const [x, y] = canvasXY(e), w = s2w(x, y), f = Math.exp(-e.deltaY * 0.0015);
    G.cam.z = clamp(G.cam.z * f, ZMIN, ZMAX); G.cam.x = w.x - x / G.cam.z; G.cam.y = w.y - y / G.cam.z; clampCam();
  }, { passive: false });
  const mini = $('mini'); let miniDown = false;
  mini.addEventListener('pointerdown', e => { miniDown = true; try { mini.setPointerCapture(e.pointerId); } catch (_) { } miniEvent(e); });
  mini.addEventListener('pointermove', e => { if (miniDown && e.buttons !== 2) miniEvent(e); });
  mini.addEventListener('pointerup', () => { miniDown = false; });
  mini.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (!G || $('hud').hidden) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    UI.keys.add(e.code);
    if (e.code === 'Escape') { if (!$('help').hidden) $('help').hidden = true; else if (!$('pause').hidden) resumeGame(); else if (UI.mode) cancelMode(); else if (G.sel.length) setSel([]); else pauseGame(); }
    else if (G.paused) return;
    else if (e.code === 'Enter' && G.mp) { openChat(); e.preventDefault(); }
    else if (e.code === 'Space') { const us = selUnits(); const one = selOne(); if (us.length) { const c = centroid(us); centerOn(c.x, c.y); } else if (one) centerOn(one.x, one.y); e.preventDefault(); }
    else if (e.code === 'KeyH') { const c = G.blds.find(b => b.o === G.me && b.t === 'city'); if (c) { setSel([c.id]); centerOn(c.x, c.y); } }
    else if (e.code === 'Period' || e.code === 'Comma') idleNext();
    else if (e.code === 'KeyP') pauseGame();
    else if (/^Digit[1-5]$/.test(e.code)) {
      const n = e.code.slice(5);
      if (e.ctrlKey || e.metaKey) { G.groups[n] = selUnits().map(u => u.id); toast('Groupe ' + n + ' : ' + G.groups[n].length + ' unités', 'info'); e.preventDefault(); }
      else { const ids = (G.groups[n] || []).filter(id => G.byId.has(id)); if (ids.length) { const same = ids.join() === G.sel.join(); setSel(ids); if (same) { const c = centroid(selUnits()); centerOn(c.x, c.y); } } }
    }
  });
  addEventListener('keyup', e => UI.keys.delete(e.code));
  addEventListener('blur', () => UI.keys.clear());
  addEventListener('resize', layout);
  if (window.visualViewport) visualViewport.addEventListener('resize', layout);
  document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.over) { saveGame(true); } });
  addEventListener('pagehide', () => { if (G && !G.over) saveGame(true); });
  H.toast = toast; H.ping = ping; H.sfx = sfx; H.sfxAt = sfxAt;
  H.onSelChange = () => refreshPanels(true);
  H.onEnd = win => { if (G && G.mp) return; cancelMode(); setTimeout(() => { if (G && G.over) showEnd(win); }, 1800); };
  try { AU.on = localStorage.getItem('mythomachie.sound') !== '0'; } catch (_) { }
  layout();
}
function uiFrame(dt) {
  if (!G) return;
  if (!G.paused) {
    const k = UI.keys, sp = 760 / G.cam.z * dt;
    let mx = 0, my = 0;
    if (k.has('ArrowLeft') || k.has('KeyA')) mx -= sp; if (k.has('ArrowRight') || k.has('KeyD')) mx += sp;
    if (k.has('ArrowUp') || k.has('KeyW')) my -= sp; if (k.has('ArrowDown') || k.has('KeyS')) my += sp;
    if (mx || my) { G.cam.x += mx; G.cam.y += my; clampCam(); if (UI.mouse && UI.mode === 'place') setGhost(s2w(UI.mouse.x, UI.mouse.y).x, s2w(UI.mouse.x, UI.mouse.y).y); }
  }
  UI.hudT -= dt;
  if (UI.hudT <= 0) { UI.hudT = 0.15; hudUpdate(); refreshPanels(false); }
  UI.miniT -= dt;
  if (UI.miniT <= 0) { UI.miniT = 0.25; drawMini(); }
  G.autoT -= dt;
  if (G.autoT <= 0 && !G.over && !G.mp) { G.autoT = 45; saveGame(true); }
}
