/* ===== État, entités, géométrie, commandes ===== */
let G = null;
const idx = (x, y) => y * G.W + x;
const inb = (x, y) => x >= 0 && y >= 0 && x < G.W && y < G.H;

function newState(opts) {
  return {
    opts, time: 0, nextId: 1, list: [], units: [], blds: [], ress: [], byId: new Map(),
    pl: [], ai: [], proj: [], fx: [], parts: [], zones: [], timers: [], pathQ: [],
    sel: [], speed: 1, paused: false, over: false, fogT: 0, vicT: 1, dirty: false, autoT: 45,
    hints: 0, groups: {}, cam: { x: 0, y: 0, z: 1 }, revealAll: false, fogDirty: true,
    gifts: [], giftN: 0, // envois entre alliés (serveur) ou reçus et pas encore annoncés (navigateur)
    tv: {}, // vision et zones explorées par équipe (teamView)
    blkT: [], compT: [], compVer: 1, // grilles et composantes par équipe (blkOf, ensureComp)
    me: 0, mp: false, // me : joueur local (-1 sur le serveur) ; mp : partie en ligne
  };
}
function makePlayer(i, patron, ai, diff, name, team) {
  return {
    i, patron, ai, diff, name, team: team == null ? i : team, color: TEAM[i], res: { food: 300, wood: 250, gold: 150, foi: 0 }, tech: {}, cd: {}, mkt: { food: 1, wood: 1 }, mktT: 0,
    defeated: false, popUsed: 0, popCap: 0, alertT: -99,
    don: 0, zen: false, zenX: 0, dark: 0, // don : compteur du Don ; zen : au zénith (Râ) ; zenX : zénith forcé jusque-là ; dark : aveuglé par une éclipse jusque-là
    stats: { gathered: 0, trained: 0, lost: 0, kills: 0, bBuilt: 0, bLost: 0, bKilled: 0 },
  };
}
function addEnt(e) {
  e.id = G.nextId++; e.dead = false;
  G.list.push(e); G.byId.set(e.id, e);
  (e.k === 'u' ? G.units : e.k === 'b' ? G.blds : G.ress).push(e);
  return e;
}
function unitMhp(pl, t) {
  const d = U[t]; let h = d.hp;
  if (d.cls === 'myth' && pl.tech.blood) h *= 1.3;
  return Math.round(h);
}
function makeUnit(t, o, x, y) {
  const pl = G.pl[o]; const mhp = unitMhp(pl, t);
  return addEnt({
    k: 'u', t, o, x, y, hp: mhp, mhp, st: 'idle', tgt: 0, cmd: false, amove: false, dest: null, goal: null, path: null, pi: 0, needPath: false,
    cd: 0, face: Math.random() < 0.5 ? -1 : 1, anim: Math.random() * 10, carry: { type: null, amt: 0 }, gt: null, sub: null, lastType: null, dropId: 0,
    frozen: 0, shield: 0, buff: 0, turbo: 0, expire: 0, scanT: Math.random() * 0.5, stuckT: 0, lastX: x, lastY: y, stuck: 0, repT: 0,
    atkAnim: 0, work: 0, hitT: -9, moving: false, helpT: 0, resume: null, skin: SKINS[(G.nextId * 7 + o) % SKINS.length],
  });
}
function bldMhp(pl, t) { return Math.round(B[t].hp * (pl.tech.walls ? 1.4 : 1)); }
function makeBuilding(t, o, tx, ty, built) {
  const d = B[t], pl = G.pl[o], s = d.size, mhp = bldMhp(pl, t);
  const b = addEnt({
    k: 'b', t, o, tx, ty, size: s, x: (tx + s / 2) * T, y: (ty + s / 2) * T, hp: built ? mhp : Math.max(1, mhp * 0.05), mhp,
    built: !!built, prog: built ? 1 : 0, q: [], rally: null, cd: 0, farmer: 0, hitT: -9,
  });
  setFootprint(b, true);
  return b;
}
function makeRes(t, tx, ty, amt) {
  const s = t === 'gold' ? 2 : 1;
  const r = addEnt({ k: 'r', t, o: -1, tx, ty, size: s, x: (tx + s / 2) * T, y: (ty + s / 2) * T, amt, max: amt });
  setFootprint(r, true);
  return r;
}
function setFootprint(e, on) {
  for (let dy = 0; dy < e.size; dy++) for (let dx = 0; dx < e.size; dx++) {
    const x = e.tx + dx, y = e.ty + dy; if (!inb(x, y)) continue;
    const i = idx(x, y);
    if (on) G.occ[i] = e.id; else if (G.occ[i] === e.id) G.occ[i] = 0;
    updBlk(i);
  }
}
function teamOf(e) { return G.pl[e.o].team; }
/* G.blk : grille neutre, portes fermées. blkOf(équipe) : la même, où les portes de l'équipe sont ouvertes (dès le chantier, pour n'enfermer personne). */
function updBlk(i) {
  let b = G.ter[i] === 1 || G.tree[i] > 0, open = -1;
  if (!b && G.occ[i]) {
    const e = G.byId.get(G.occ[i]);
    if (e && !(e.k === 'b' && B[e.t].walk)) { b = true; if (e.k === 'b' && B[e.t].gate) open = teamOf(e); }
  }
  const nb = b ? 1 : 0;
  if (G.blk[i] !== nb) { G.blk[i] = nb; G.compVer++; }
  for (let t = 0; t < G.blkT.length; t++) { const a = G.blkT[t], v = t === open ? 0 : nb; if (a && a[i] !== v) { a[i] = v; G.compVer++; } }
}
function blkOf(team) {
  let a = G.blkT[team];
  if (!a) {
    a = G.blkT[team] = G.blk.slice();
    for (const b of G.blds) if (!b.dead && B[b.t].gate && teamOf(b) === team) a[idx(b.tx, b.ty)] = 0;
  }
  return a;
}
/* Composantes connexes des cases praticables par une équipe (évite les recherches impossibles) */
function ensureComp(team) {
  const W = G.W, H = G.H, N = W * H;
  const S = G.compT[team] || (G.compT[team] = { a: new Int32Array(N), ver: 0, t: -99 });
  if (S.ver === G.compVer || G.time - S.t < 1) return S.a;
  const blk = blkOf(team), comp = S.a, q = G.compQ || (G.compQ = new Int32Array(N)); comp.fill(0); let label = 0;
  for (let s = 0; s < N; s++) {
    if (blk[s] || comp[s]) continue;
    label++; let qh = 0, qt = 0; q[qt++] = s; comp[s] = label;
    while (qh < qt) {
      const c = q[qh++], x = c % W, y = (c / W) | 0;
      for (let k = 0; k < 8; k++) {
        const D = DIRS[k], nx = x + D[0], ny = y + D[1];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx; if (blk[ni] || comp[ni]) continue;
        if (k >= 4 && (blk[y * W + nx] || blk[ny * W + x])) continue;
        comp[ni] = label; q[qt++] = ni;
      }
    }
  }
  S.ver = G.compVer; S.t = G.time;
  return comp;
}
function compAt(x, y, team) { const tx = clamp(Math.floor(x / T), 0, G.W - 1), ty = clamp(Math.floor(y / T), 0, G.H - 1); return ensureComp(team)[idx(tx, ty)]; }
function rectReachable(tx, ty, w, h, c, team) {
  if (!c) return true;
  const comp = ensureComp(team);
  for (let y = ty - 1; y <= ty + h; y++) for (let x = tx - 1; x <= tx + w; x++) {
    if (x >= tx && x < tx + w && y >= ty && y < ty + h) continue;
    if (inb(x, y) && comp[idx(x, y)] === c) return true;
  }
  return false;
}

/* ----- Géométrie ----- */
function distToRect(x, y, tx, ty, s) {
  const x0 = tx * T, y0 = ty * T, x1 = x0 + s * T, y1 = y0 + s * T;
  const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
  const dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
  return Math.sqrt(dx * dx + dy * dy);
}
function edgeDist(u, t) {
  if (t.k === 'u') return Math.hypot(u.x - t.x, u.y - t.y) - U[u.t].r - U[t.t].r;
  return distToRect(u.x, u.y, t.tx, t.ty, t.size) - U[u.t].r;
}
function forRing(cx, cy, r, fn) {
  if (r === 0) { fn(cx, cy); return; }
  for (let x = cx - r; x <= cx + r; x++) { fn(x, cy - r); fn(x, cy + r); }
  for (let y = cy - r + 1; y <= cy + r - 1; y++) { fn(cx - r, y); fn(cx + r, y); }
}
function nearestFree(tx, ty, maxR) {
  for (let r = 0; r <= maxR; r++) {
    let res = null, bd = 1e9;
    forRing(tx, ty, r, (x, y) => { if (inb(x, y) && !G.blk[idx(x, y)]) { const d = (x - tx) * (x - tx) + (y - ty) * (y - ty); if (d < bd) { bd = d; res = [x, y]; } } });
    if (res) return res;
  }
  return null;
}

/* ----- Ressources des joueurs ----- */
function afford(pl, cost, reserve) {
  for (const k in cost) if (pl.res[k] - ((reserve && reserve[k]) || 0) < cost[k]) return false;
  return true;
}
function pay(pl, cost) { for (const k in cost) pl.res[k] -= cost[k]; }
function refund(pl, cost, f) { for (const k in cost) pl.res[k] += cost[k] * (f == null ? 1 : f); }
function mythsOf(pl) { const p = P[pl.patron]; return p.myth2 ? [p.myth, p.myth2] : [p.myth]; }
/* Âge atteint (0 à 3), déduit des recherches age1 à age3 ; unlocked : l'âge suffit-il pour cette unité, ce bâtiment, cette recherche ou ce pouvoir ? */
function ageOf(pl) { return pl.tech.age3 ? 3 : pl.tech.age2 ? 2 : pl.tech.age1 ? 1 : 0; }
function unlocked(pl, d) { return !d || (d.age || 0) <= ageOf(pl); }
/* Dans les listes d'un bâtiment, « $… » désigne ce qui dépend du dieu */
function trainList(b) { const pl = G.pl[b.o], p = P[pl.patron]; return (B[b.t].trains || []).flatMap(t => t === '$myth' ? mythsOf(pl) : [t === '$elite' ? p.elite : t === '$avatar' ? p.avatar : t]); }
function researchList(b) { return (B[b.t].research || []).map(r => r === '$dogma' ? P[G.pl[b.o].patron].dogma : r); }
/* L'avatar du joueur est-il déjà sur le terrain ou en route ? */
function avatarBusy(o) { return G.units.some(u => !u.dead && u.o === o && U[u.t].avatar) || G.blds.some(b => !b.dead && b.o === o && b.q.some(it => it.k === 'u' && U[it.id].avatar)); }

/* ----- Modificateurs ----- */
function atkOf(u) {
  const d = U[u.t], pl = G.pl[u.o]; let a = d.atk;
  if (d.cls !== 'vill') { if (pl.tech.iron) a += 2; if (pl.tech.forge) a += 2; if (pl.tech.legend) a += 3; }
  else if (pl.patron === 'odin') a *= 2;
  if (d.cls === 'myth' && pl.tech.blood) a *= 1.2;
  if (u.buff > G.time) a *= 1.3;
  if (pl.zen) a *= DON.zenAtk;
  if (pl.dark > G.time) a *= 0.75;
  return a;
}
function armorOf(u) {
  const d = U[u.t], pl = G.pl[u.o]; let ar = d.armor;
  if (pl.tech.shields && d.cls !== 'vill' && d.cls !== 'myth') ar += 2;
  if (pl.tech.forge && d.cls !== 'vill') ar += 1;
  if (pl.tech.legend && d.cls !== 'vill') ar += 1;
  return ar;
}
function gatherRate(u, rtype, farm) {
  const pl = G.pl[u.o];
  let r = farm ? 0.55 : rtype === 'food' ? 0.75 : rtype === 'wood' ? 0.6 : 0.55;
  if (pl.tech.tools) r *= 1.2;
  if (pl.tech.tools2) r *= 1.15;
  if (pl.tech.tools3) r *= 1.15;
  if (pl.patron === 'odin') r *= 1.08;
  if (pl.ai) r *= DIFF[pl.diff].gather;
  return r;
}
function foiMult(pl) { let m = 1; if (pl.tech.rites) m *= 1.6; if (pl.patron === 'ra') m *= 1.25; return m; }
function spd(u) { return U[u.t].speed * T * (G.pl[u.o].patron === 'nitro' ? 1.1 : 1) * (u.turbo > G.time ? 1.5 : 1); }

/* ----- Grille spatiale des unités ----- */
const CELL = 64;
function rebuildSpatial() {
  const cw = Math.ceil(G.W * T / CELL), ch = Math.ceil(G.H * T / CELL);
  if (!G.cells || G.cells.length !== cw * ch) { G.cells = []; for (let i = 0; i < cw * ch; i++) G.cells.push([]); G.cw = cw; G.ch = ch; }
  for (const c of G.cells) c.length = 0;
  for (const u of G.units) {
    if (u.dead) continue;
    const cx = clamp((u.x / CELL) | 0, 0, cw - 1), cy = clamp((u.y / CELL) | 0, 0, ch - 1);
    G.cells[cy * cw + cx].push(u);
  }
}
function unitsNear(x, y, r, fn) {
  const cw = G.cw, ch = G.ch;
  const x0 = clamp(((x - r) / CELL) | 0, 0, cw - 1), x1 = clamp(((x + r) / CELL) | 0, 0, cw - 1);
  const y0 = clamp(((y - r) / CELL) | 0, 0, ch - 1), y1 = clamp(((y + r) / CELL) | 0, 0, ch - 1);
  const r2 = r * r;
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const c = G.cells[cy * cw + cx];
    for (let k = 0; k < c.length; k++) {
      const u = c[k]; if (u.dead) continue;
      const dx = u.x - x, dy = u.y - y;
      if (dx * dx + dy * dy <= r2) fn(u);
    }
  }
}
function isEnemy(a, b) { return a !== b && a >= 0 && b >= 0 && G.pl[a].team !== G.pl[b].team; }

/* ----- Production ----- */
function enqueue(b, k, id) {
  const pl = G.pl[b.o]; const cost = k === 'u' ? U[id].cost : R[id].cost;
  if (b.q.length >= 6) return 'full';
  if (!unlocked(pl, k === 'u' ? U[id] : R[id])) return 'age';
  if (k === 'u' && U[id].avatar && avatarBusy(b.o)) return 'one';
  if (k === 'r' && (pl.tech[id] || G.blds.some(x => !x.dead && x.o === b.o && x.q.some(it => it.k === 'r' && it.id === id)))) return 'done';
  if (k === 'r' && R[id].req && !pl.tech[R[id].req]) return 'done';
  if (!afford(pl, cost)) return 'cost';
  pay(pl, cost); b.q.push({ k, id, p: 0, started: false });
  return 'ok';
}
function dequeue(b, i) {
  const it = b.q[i]; if (!it) return;
  refund(G.pl[b.o], it.k === 'u' ? U[it.id].cost : R[it.id].cost);
  b.q.splice(i, 1);
}
function hasTemple(pl) { for (const b of G.blds) if (!b.dead && b.o === pl.i && b.t === 'temple' && b.built) return true; return false; }
function countB(o, t) { let n = 0; for (const b of G.blds) if (!b.dead && b.o === o && b.t === t) n++; return n; }

/* ----- Marché ----- */
function tradePrice(pl, k, buy) { return Math.round(TRADE.lot * ((pl.mkt && pl.mkt[k]) || 1) * (buy ? TRADE.buy : TRADE.sell)); }
function hasMarket(pl) { return G.blds.some(b => !b.dead && b.built && b.o === pl.i && B[b.t].market); }
function trade(pl, k, buy) {
  if (!TRADE.res.includes(k) || !hasMarket(pl)) return 'market';
  const gold = tradePrice(pl, k, buy);
  if (!afford(pl, buy ? { gold } : { [k]: TRADE.lot })) return 'cost';
  pl.res.gold += buy ? -gold : gold; pl.res[k] += buy ? TRADE.lot : -TRADE.lot;
  if (!pl.mkt) pl.mkt = { food: 1, wood: 1 }; // partie sauvegardée avant l'arrivée du marché
  pl.mkt[k] = clamp(Math.round((pl.mkt[k] + (buy ? TRADE.step : -TRADE.step)) * 100) / 100, TRADE.min, TRADE.max);
  if (!(pl.mktT > G.time)) pl.mktT = G.time + TRADE.back;
  return 'ok';
}
/* Envoi d'un lot à un allié : seul l'expéditeur a besoin d'un marché. */
function alliesOf(pl) { return G.pl.filter(p => p !== pl && p.team === pl.team && !p.defeated); }
function sendRes(pl, to, k) {
  const ally = alliesOf(pl).find(p => p.i === to);
  if (!ally || !TRADE.gift.includes(k) || !hasMarket(pl)) return 'market';
  if (!afford(pl, { [k]: TRADE.lot })) return 'cost';
  pl.res[k] -= TRADE.lot; ally.res[k] += TRADE.lot;
  G.gifts.push({ i: ++G.giftN, from: pl.i, to, k, n: TRADE.lot }); if (G.gifts.length > 200) G.gifts.shift();
  return 'ok';
}
function updateMarkets() {
  for (const pl of G.pl) {
    if (!pl.mkt || G.time < pl.mktT) continue;
    pl.mktT = G.time + TRADE.back;
    for (const k of TRADE.res) pl.mkt[k] = Math.round((pl.mkt[k] + Math.sign(1 - pl.mkt[k]) * TRADE.step) * 100) / 100;
  }
}

/* ----- Placement ----- */
/* Une porte peut remplacer une muraille du même camp. */
function wallUnder(t, o, i) { const e = B[t].gate && G.occ[i] ? G.byId.get(G.occ[i]) : null; return e && e.k === 'b' && e.t === 'wall' && e.o === o ? e : null; }
function canPlace(t, o, tx, ty, strict) {
  const s = B[t].size, m = B[t].wall ? 0 : 1, ex = aiExplored(o); // une muraille peut aller jusqu'au bord de la carte
  if (tx < m || ty < m || tx + s > G.W - m || ty + s > G.H - m) return false;
  for (let y = ty; y < ty + s; y++) for (let x = tx; x < tx + s; x++) {
    const i = idx(x, y);
    if (G.ter[i] === 1 || G.tree[i] > 0 || (G.occ[i] && !wallUnder(t, o, i))) return false;
    if ((o === G.me && !G.ex[i]) || (ex && !ex[i])) return false;
  }
  if (strict) { // l'IA laisse un couloir libre autour de ses bâtiments
    for (let y = ty - 1; y <= ty + s; y++) for (let x = tx - 1; x <= tx + s; x++) {
      if (x >= tx && x < tx + s && y >= ty && y < ty + s) continue;
      if (!inb(x, y)) return false;
      const i = idx(x, y); const e = G.occ[i] ? G.byId.get(G.occ[i]) : null;
      if (e && e.k === 'b') return false;
      if (G.ter[i] === 1) return false;
    }
  }
  return true;
}
function placeBuilding(pl, t, tx, ty) {
  if (!unlocked(pl, B[t]) || !afford(pl, B[t].cost)) return null;
  pay(pl, B[t].cost);
  const w = wallUnder(t, pl.i, idx(tx, ty));
  if (w) { w.dead = true; G.dirty = true; G.byId.delete(w.id); setFootprint(w, false); }
  return makeBuilding(t, pl.i, tx, ty, false);
}
/* Tracé de muraille : pose les cases libres tant que le bois suffit et répartit les citoyens le long du chantier. */
function placeLine(pl, t, tiles, units) {
  const out = [];
  for (const [tx, ty] of tiles) {
    if (!canPlace(t, pl.i, tx, ty, false)) continue;
    const b = placeBuilding(pl, t, tx, ty); if (!b) break;
    out.push(b);
  }
  const vills = units.filter(u => u.t === 'villager');
  if (out.length) vills.forEach((u, k) => cmdBuild([u], out[Math.floor(k * out.length / vills.length)]));
  return out;
}

/* ----- Commandes ----- */
function clearTask(u) {
  if (u.gt && u.gt.kind === 'ent') { const f = G.byId.get(u.gt.id); if (f && f.farmer === u.id) f.farmer = 0; }
  u.gt = null; u.sub = null; u.tgt = 0; u.path = null; u.stuck = 0; u.stuckT = 0; u.lastX = u.x; u.lastY = u.y;
  u.amove = false; u.dest = null; u.cmd = false; u.resume = null; u.breach = 0; u.brk = false; u.then = 0;
}
/* Cases libres autour d'un point, sans traverser d'obstacle (portes comprises) */
function floodTiles(x, y, n) {
  const s = nearestFree(clamp((x / T) | 0, 0, G.W - 1), clamp((y / T) | 0, 0, G.H - 1), 10); if (!s) return [];
  const q = [s], seen = new Set([idx(s[0], s[1])]);
  for (let h = 0; h < q.length && q.length < n; h++) for (let k = 0; k < 4; k++) {
    const nx = q[h][0] + DIRS[k][0], ny = q[h][1] + DIRS[k][1]; if (!inb(nx, ny)) continue;
    const i = idx(nx, ny); if (G.blk[i] || seen.has(i)) continue;
    seen.add(i); q.push([nx, ny]);
  }
  return q;
}
function formation(units, x, y) {
  const n = units.length; if (n === 1) return [[x, y]];
  let maxR = 7; for (const u of units) maxR = Math.max(maxR, U[u.t].r);
  const sp = Math.max(18, maxR * 2.3); const cols = Math.ceil(Math.sqrt(n)); const rows = Math.ceil(n / cols);
  const slots = [];
  // près d'une muraille, le groupe reste du côté visé au lieu de déborder de l'autre
  const walled = G.blds.some(b => !b.dead && B[b.t].wall); let fill = null, fi = 0;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    let sx = x + (c - (cols - 1) / 2) * sp, sy = y + (r - (rows - 1) / 2) * sp;
    const tx = clamp((sx / T) | 0, 0, G.W - 1), ty = clamp((sy / T) | 0, 0, G.H - 1);
    if (walled && (G.blk[idx(tx, ty)] || !los(G.blk, x, y, sx, sy, 2))) {
      fill = fill || floodTiles(x, y, n);
      if (fill.length) { const f = fill[fi++ % fill.length]; sx = f[0] * T + T / 2; sy = f[1] * T + T / 2; }
    } else if (G.blk[idx(tx, ty)]) { const f = nearestFree(tx, ty, 4); if (f) { sx = f[0] * T + T / 2; sy = f[1] * T + T / 2; } }
    slots.push([sx, sy]);
  }
  // attribution gloutonne : chaque unité prend la case libre la plus proche
  const order = units.map((u, k) => k).sort((a, b) => Math.hypot(units[a].x - x, units[a].y - y) - Math.hypot(units[b].x - x, units[b].y - y));
  const used = new Array(n).fill(false); const out = new Array(n);
  for (const k of order) {
    const u = units[k]; let bi = -1, bd = 1e18;
    for (let s = 0; s < n; s++) if (!used[s]) { const d = (slots[s][0] - u.x) ** 2 + (slots[s][1] - u.y) ** 2; if (d < bd) { bd = d; bi = s; } }
    used[bi] = true; out[k] = slots[bi];
  }
  return out;
}
function cmdMove(units, x, y, amove) {
  units = units.filter(u => u && !u.dead);
  if (!units.length) return;
  const slots = formation(units, x, y);
  units.forEach((u, k) => {
    const [px, py] = slots[k];
    clearTask(u);
    u.st = 'move'; u.amove = !!amove; u.dest = { x: px, y: py }; u.cmd = true;
    requestPath(u, { k: 'pt', x: px, y: py });
  });
}
function canTarget(u, t) {
  if (!t || t.dead || t.k === 'r' || !isEnemy(u.o, t.o)) return false;
  if (U[u.t].onlyB && t.k !== 'b') return false;
  return true;
}
function setAttack(u, t, cmd) {
  u.breach = 0; u.brk = false; u.then = 0;
  u.st = 'attack'; u.tgt = t.id; u.cmd = !!cmd; u.path = null; u.repT = 0; u.stuck = 0; u.stuckT = 0; u.lastX = u.x; u.lastY = u.y;
}
function cmdAttack(units, t) {
  for (const u of units) {
    if (!u || u.dead) continue;
    clearTask(u);
    if (!canTarget(u, t)) { u.st = 'move'; u.dest = { x: t.x, y: t.y }; u.cmd = true; requestPath(u, { k: 'pt', x: t.x, y: t.y }); continue; }
    setAttack(u, t, true);
  }
}
function specType(spec) {
  if (!spec) return null;
  if (spec.kind === 'tree') return 'wood';
  const e = G.byId.get(spec.id); if (!e) return null;
  if (e.k === 'r') return e.t === 'gold' ? 'gold' : 'food';
  if (e.k === 'b' && e.t === 'farm') return 'food';
  return null;
}
function gatherGoal(spec) {
  if (spec.kind === 'tree') return { k: 'rect', tx: spec.tx, ty: spec.ty, w: 1, h: 1 };
  const e = G.byId.get(spec.id); if (!e) return null;
  if (e.k === 'b') return { k: 'in', tx: e.tx, ty: e.ty, w: e.size, h: e.size, fx: (Math.random() - 0.5) * 30, fy: (Math.random() - 0.5) * 30 };
  return { k: 'rect', tx: e.tx, ty: e.ty, w: e.size, h: e.size };
}
function startGather(u, spec) {
  const rtype = specType(spec); if (!rtype) return false;
  if (spec.kind === 'ent') {
    const e = G.byId.get(spec.id);
    if (e && e.k === 'b') { if (!e.built || e.o !== u.o) return false; if (e.farmer && e.farmer !== u.id && G.byId.get(e.farmer)) return false; }
  }
  const resume = u.resume; clearTask(u); u.resume = resume;
  if (u.carry.amt > 0 && u.carry.type !== rtype) { u.carry.amt = 0; u.carry.type = null; }
  if (spec.kind === 'ent') { const e = G.byId.get(spec.id); if (e && e.k === 'b') e.farmer = u.id; }
  u.st = 'gather'; u.gt = spec; u.sub = 'go'; u.lastType = rtype; u.cmd = true;
  requestPath(u, gatherGoal(spec));
  return true;
}
function treeReachable(tx, ty) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue; const x = tx + dx, y = ty + dy;
    if (inb(x, y) && !G.blk[idx(x, y)]) return true;
  }
  return false;
}
function cmdGather(units, spec) {
  const vills = units.filter(u => u && !u.dead && u.t === 'villager');
  const others = units.filter(u => u && !u.dead && u.t !== 'villager');
  let k = 0;
  for (const u of vills) {
    let sp = spec;
    if (spec.kind === 'tree') {
      if (k > 0 || !treeReachable(spec.tx, spec.ty)) sp = nthTree(spec.tx, spec.ty, k) || spec;
    } else {
      const e = G.byId.get(spec.id);
      if (e && e.k === 'b' && e.t === 'farm' && e.farmer && e.farmer !== u.id && G.byId.get(e.farmer)) sp = findResource(u.o, 'food', e.x, e.y, 10) || null;
    }
    if (sp) startGather(u, sp);
    k++;
  }
  if (others.length) {
    let px, py; if (spec.kind === 'tree') { px = spec.tx * T + 16; py = spec.ty * T + 48; } else { const e = G.byId.get(spec.id); px = e ? e.x : 0; py = e ? e.y + e.size * T / 2 + 18 : 0; }
    cmdMove(others, px, py);
  }
}
function nthTree(tx, ty, n) {
  const found = [];
  for (let r = 0; r <= 6 && found.length <= n; r++) {
    forRing(tx, ty, r, (x, y) => { if (inb(x, y) && G.tree[idx(x, y)] > 0 && treeReachable(x, y)) found.push([x, y]); });
  }
  if (!found.length) return null;
  const f = found[Math.min(n, found.length - 1)];
  return { kind: 'tree', tx: f[0], ty: f[1] };
}
function cmdBuild(units, b) {
  for (const u of units) {
    if (!u || u.dead || u.t !== 'villager') continue;
    const resume = (u.st === 'gather' && u.gt) ? u.gt : (u.resume || null);
    clearTask(u);
    u.resume = resume;
    u.st = 'build'; u.tgt = b.id; u.cmd = true;
    requestPath(u, { k: 'rect', tx: b.tx, ty: b.ty, w: b.size, h: b.size });
  }
}
function cmdDeposit(units, b) {
  for (const u of units) {
    if (!u || u.dead || u.t !== 'villager' || u.carry.amt <= 0) continue;
    clearTask(u); u.st = 'gather'; u.sub = 'drop'; u.dropId = b.id; u.cmd = true;
    requestPath(u, { k: 'rect', tx: b.tx, ty: b.ty, w: b.size, h: b.size });
  }
}
function cmdStop(units) { for (const u of units) { if (!u || u.dead) continue; clearTask(u); u.st = 'idle'; u.scanT = 0.6; } }

/* Recherche de ressources */
function findResource(o, type, x, y, maxR, avoid, from) {
  const cx = clamp((x / T) | 0, 0, G.W - 1), cy = clamp((y / T) | 0, 0, G.H - 1);
  const ex = aiExplored(o), team = G.pl[o].team, c = from ? compAt(from.x, from.y, team) : compAt(x, y, team);
  if (type === 'wood') {
    let best = null, bd = 1e9;
    for (let r = 0; r <= maxR; r++) {
      forRing(cx, cy, r, (tx, ty) => {
        if (!inb(tx, ty)) return; const i = idx(tx, ty);
        if (G.tree[i] <= 0 || (ex && !ex[i]) || !treeReachable(tx, ty) || !rectReachable(tx, ty, 1, 1, c, team)) return;
        if (avoid && avoid.kind === 'tree' && avoid.tx === tx && avoid.ty === ty) return;
        const d = Math.hypot(tx * T + 16 - x, ty * T + 16 - y);
        if (d < bd) { bd = d; best = { kind: 'tree', tx, ty }; }
      });
      if (best && r * T > bd + T) break;
    }
    return best;
  }
  let best = null, bd = maxR * T;
  for (const e of G.ress) {
    if (e.dead) continue;
    if (type === 'gold' ? e.t !== 'gold' : e.t !== 'berry') continue;
    if (ex && !ex[idx(e.tx, e.ty)]) continue;
    if (avoid && avoid.kind === 'ent' && avoid.id === e.id) continue;
    const d = distToRect(x, y, e.tx, e.ty, e.size);
    if (d < bd && rectReachable(e.tx, e.ty, e.size, e.size, c, team)) { bd = d; best = { kind: 'ent', id: e.id }; }
  }
  if (type === 'food') for (const b of G.blds) {
    if (b.dead || b.o !== o || b.t !== 'farm' || !b.built) continue;
    if (b.farmer && G.byId.get(b.farmer)) continue;
    if (avoid && avoid.kind === 'ent' && avoid.id === b.id) continue;
    const d = distToRect(x, y, b.tx, b.ty, b.size) + 2 * T;
    if (d < bd) { bd = d; best = { kind: 'ent', id: b.id }; }
  }
  return best;
}
/* from : citoyen qui rapporte ; les dépôts qu'il ne peut pas atteindre (derrière un mur) passent en dernier */
function nearestDrop(o, x, y, from) {
  const team = G.pl[o].team, c = from ? compAt(from.x, from.y, team) : 0;
  let best = null, bd = 1e12;
  for (const b of G.blds) {
    if (b.dead || b.o !== o || !b.built || !B[b.t].drop) continue;
    const d = distToRect(x, y, b.tx, b.ty, b.size) + (rectReachable(b.tx, b.ty, b.size, b.size, c, team) ? 0 : 1e6);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}
