/* ===== Intelligence artificielle des adversaires =====
   L'ordinateur suit les règles du joueur : il ne connaît que ce que son équipe a exploré et ne voit que ce qu'elle voit. */
/* Zones explorées par le camp o s'il est tenu par un ordinateur, sinon null */
function aiExplored(o) { return G.ai.some(a => a.p === o) ? teamView(G.pl[o].team).ex : null; }
function aiSees(pl, u) { return teamView(pl.team).vis[idx(clamp((u.x / T) | 0, 0, G.W - 1), clamp((u.y / T) | 0, 0, G.H - 1))] === 1; }
function aiKnows(pl, b) { return teamView(pl.team).ex[idx(b.tx + (b.size >> 1), b.ty + (b.size >> 1))] === 1; }
function aiCreate(pl) {
  const D = DIFF[pl.diff];
  return { p: pl.i, t: 1 + Math.random(), nextAttack: D.first * (0.9 + Math.random() * 0.2), wave: [], waveStart: 0, waveN: 0, hx: 0, hy: 0, reserve: null, defending: false, rebT: 60,
    army: {}, scout: 0, scoutT: 0, goal: -1, noGo: [], wall: null };
}
function aiUpdate(ai, dt) {
  const pl = G.pl[ai.p]; if (pl.defeated || G.over) return;
  ai.t -= dt; if (ai.t > 0) return;
  const D = DIFF[pl.diff]; ai.t = D.think * (0.85 + Math.random() * 0.3);
  aiInfo(ai, pl);
  aiScout(ai, pl);
  aiEconomy(ai, pl, D);
  aiBuild(ai, pl, D);
  aiWalls(ai, pl);
  aiMilitary(ai, pl, D);
  aiPowers(ai, pl, D);
}
function aiInfo(ai, pl) {
  const I = { vill: [], idleVill: [], mil: [], blds: {}, unbuilt: [], wallUn: [], counts: {}, gath: { food: 0, wood: 0, gold: 0 }, qVill: 0, threats: [], builders: new Map() };
  for (const u of G.units) {
    if (u.dead || u.o !== pl.i) continue;
    I.counts[u.t] = (I.counts[u.t] || 0) + 1;
    if (u.id === ai.scout) continue; // l'éclaireur ne récolte pas et ne part pas avec l'armée
    if (u.t === 'villager') {
      I.vill.push(u);
      if (u.st === 'idle') I.idleVill.push(u);
      else if (u.st === 'gather' && u.lastType) I.gath[u.lastType]++;
      else if (u.st === 'build') I.builders.set(u.tgt, (I.builders.get(u.tgt) || 0) + 1);
    } else if (!U[u.t].summon) I.mil.push(u);
  }
  const own = [];
  for (const b of G.blds) {
    if (b.dead || b.o !== pl.i) continue;
    if (B[b.t].wall) { if (!b.built) I.wallUn.push(b); continue; }
    own.push(b);
    (I.blds[b.t] || (I.blds[b.t] = [])).push(b);
    if (!b.built) I.unbuilt.push(b);
    for (const it of b.q) if (it.k === 'u' && it.id === 'villager') I.qVill++;
  }
  const cities = I.blds.city || [];
  const city = cities.find(b => b.built) || cities[0] || own[0];
  if (city) { ai.hx = city.x; ai.hy = city.y; }
  else if (I.vill.length) { ai.hx = I.vill[0].x; ai.hy = I.vill[0].y; }
  const R2 = (13 * T) ** 2, seen = {};
  for (const u of G.units) {
    if (u.dead || !isEnemy(pl.i, u.o) || G.pl[u.o].defeated || !aiSees(pl, u)) continue;
    seen[U[u.t].cls] = (seen[U[u.t].cls] || 0) + 1;
    for (const b of own) if ((u.x - b.x) ** 2 + (u.y - b.y) ** 2 < R2) { I.threats.push(u); break; }
  }
  // armée adverse : ce qu'il voit, ou le souvenir (qui s'efface) de ce qu'il a vu
  const army = {}; for (const c of ['inf', 'arch', 'skir', 'cav', 'myth']) army[c] = Math.max(seen[c] || 0, ((ai.army || {})[c] || 0) * 0.99);
  ai.army = army;
  ai.I = I;
}

/* ----- Exploration ----- */
/* La carte est découpée en blocs de 4 × 4 cases, désignés par leur case centrale ; un bloc est inconnu tant que la moitié n'a pas été vue. */
function aiUnknown(ex, bx, by) {
  let n = 0;
  for (let y = by - 2; y < by + 2; y++) for (let x = bx - 2; x < bx + 2; x++) if (inb(x, y) && !ex[idx(x, y)]) n++;
  return n >= 8;
}
/* Bloc inconnu le plus commode depuis (x, y). Éclaireur : accessible à pied, d'abord autour de la base, loin des défenses connues. */
function aiUnexplored(ai, pl, x, y, scout) {
  const ex = teamView(pl.team).ex, comp = ensureComp(pl.team), c = scout ? compAt(x, y, pl.team) : 0;
  const danger = scout ? G.blds.filter(b => !b.dead && B[b.t].shoot && isEnemy(pl.i, b.o) && aiKnows(pl, b)) : [];
  let best = null, bs = 1e18;
  for (let by = 2; by < G.H; by += 4) for (let bx = 2; bx < G.W; bx += 4) {
    const i = idx(bx, by), px = bx * T + T / 2, py = by * T + T / 2;
    if (!aiUnknown(ex, bx, by) || (scout && ((c && comp[i] !== c) || ai.noGo.includes(i)))) continue;
    if (danger.some(b => Math.hypot(b.x - px, b.y - py) < 11 * T)) continue;
    const s = Math.hypot(px - x, py - y) + (scout ? 0.6 * Math.hypot(px - ai.hx, py - ai.hy) : 0);
    if (s < bs) { bs = s; best = { x: px, y: py, i }; }
  }
  return best;
}
function aiScout(ai, pl) {
  const I = ai.I; ai.noGo = ai.noGo || [];
  let u = ai.scout ? G.byId.get(ai.scout) : null;
  if (!u) {
    if (ai.scout) { ai.scout = 0; ai.scoutT = G.time + 45; } // tué : on attend un peu avant d'en renvoyer un
    if (G.time < (ai.scoutT || 0)) return;
    // le plus rapide des soldats en bonne santé ; à défaut, un citoyen si le peuple est assez nombreux
    const ok = I.mil.filter(v => U[v.t].cls !== 'siege' && v.hp > v.mhp * 0.6 && !ai.wave.includes(v.id));
    u = ok.sort((a, b) => U[b.t].speed - U[a.t].speed)[0] || (I.vill.length >= 10 && G.time > 120 ? I.idleVill[0] || I.vill.find(v => v.st === 'gather' && v.carry.amt < 3) : null);
    if (!u) return;
    if (!aiUnexplored(ai, pl, u.x, u.y, true)) { ai.scoutT = G.time + 60; return; } // tout ce qui est accessible est connu
    ai.scout = u.id; ai.goal = -1;
    for (const k of ['mil', 'vill', 'idleVill']) I[k] = I[k].filter(v => v !== u);
  }
  const known = ai.goal < 0 || !aiUnknown(teamView(pl.team).ex, ai.goal % G.W, (ai.goal / G.W) | 0);
  if (u.st === 'move' && !known) return;
  if (u.st === 'idle' && !known) ai.noGo.push(ai.goal); // arrivé au plus près sans rien découvrir : inutile d'y retourner
  const t = u.hp > u.mhp * 0.5 ? aiUnexplored(ai, pl, u.x, u.y, true) : null;
  if (t) { ai.goal = t.i; cmdMove([u], t.x, t.y, false); }
  else { cmdMove([u], ai.hx, ai.hy + 3 * T, false); ai.scout = 0; ai.scoutT = G.time + 60; } // blessé ou carte connue : il rentre
  u.cmd = false;
}
/* Où mener l'armée : bâtiment ennemi connu, sinon ennemi en vue, sinon ce qui reste à découvrir, sinon un tour au hasard */
function aiMarch(ai, pl, x, y) {
  return aiPickTarget(ai, pl, x, y) || aiUnexplored(ai, pl, x, y, false) || { x: (2 + Math.random() * (G.W - 4)) * T, y: (2 + Math.random() * (G.H - 4)) * T };
}

/* ----- Enceinte ----- */
/* t : heure de début ; n : citoyens affectés au chantier */
const AI_WALL = { easy: { t: 780, n: 1 }, normal: { t: 500, n: 2 }, hard: { t: 400, n: 3 } };
function near4(i) { const x = i % G.W, y = (i / G.W) | 0, a = []; for (let k = 0; k < 4; k++) if (inb(x + DIRS[k][0], y + DIRS[k][1])) a.push(idx(x + DIRS[k][0], y + DIRS[k][1])); return a; }
/* Tracé : un disque autour de la cité, élargi pour contenir les bâtiments qui le chevauchent. Les murs vont sur les cases extérieures
   qui touchent ce disque, ce qui le ferme ; arbres, eau et mines servent de murs tant qu'ils sont là. */
function aiPlanWall(ai, pl, city) {
  const W = G.W, N = W * G.H, R = W <= 48 ? 10 : 12, cx = city.tx + city.size / 2 - 0.5, cy = city.ty + city.size / 2 - 0.5;
  const IN = new Uint8Array(N), blk = blkOf(pl.team);
  for (let i = 0; i < N; i++) if (Math.hypot(i % W - cx, ((i / W) | 0) - cy) <= R) IN[i] = 1;
  for (let pass = 0; pass < 3; pass++) for (const b of G.blds) {
    if (b.dead || b.o !== pl.i || B[b.t].wall) continue;
    const ts = []; let n = 0;
    for (let y = b.ty - 1; y <= b.ty + b.size; y++) for (let x = b.tx - 1; x <= b.tx + b.size; x++) if (inb(x, y)) { ts.push(idx(x, y)); n += IN[idx(x, y)]; }
    if (n) for (const i of ts) IN[i] = 1;
  }
  const ring = []; for (let i = 0; i < N; i++) if (!IN[i] && near4(i).some(j => IN[j])) ring.push(i);
  const ang = i => Math.atan2(((i / W) | 0) - cy, i % W - cx);
  ring.sort((a, b) => ang(a) - ang(b));
  // portes : une tous les 14 murs environ, plus deux battants côte à côte vers le centre de la carte pour l'armée ; chacune doit donner sur une case libre des deux côtés
  const RING = new Set(ring), gates = new Set();
  const spots = ring.filter(i => !blk[i] && near4(i).some(j => IN[j] && !blk[j]) && near4(i).some(j => !IN[j] && !RING.has(j) && !blk[j]));
  for (let k = 0, n = Math.round(ring.length / 14); k < n && spots.length; k++) gates.add(spots[Math.floor((k + 0.5) * spots.length / n)]);
  const toC = Math.atan2(G.H / 2 - cy, W / 2 - cx), off = i => Math.abs(Math.atan2(Math.sin(ang(i) - toC), Math.cos(ang(i) - toC)));
  spots.sort((a, b) => off(a) - off(b)).slice(0, 2).forEach(i => gates.add(i));
  return { city: city.id, ring, gates: [...gates] };
}
/* Avant de fermer : tout ce qui est accessible depuis la cité doit le rester. Une poche coupée (clairière ouverte par les bûcherons, par exemple)
   reçoit une porte sur le chemin qui y mène. */
function aiKeepAccess(ai, pl, city) {
  const w = ai.wall, blk = blkOf(pl.team), RING = new Set(w.ring), s = nearestFree(city.tx + 1, city.ty + city.size, 6); if (!s) return;
  const flood = shut => {
    const from = new Int32Array(G.W * G.H).fill(-1), q = [idx(s[0], s[1])]; from[q[0]] = q[0];
    for (let h = 0; h < q.length; h++) for (const j of near4(q[h])) if (from[j] < 0 && !blk[j] && !(shut && RING.has(j) && !w.gates.includes(j))) { from[j] = q[h]; q.push(j); }
    return from;
  };
  const now = flood(false);
  for (let k = 0; k < 12; k++) {
    const shut = flood(true); let i = now.findIndex((f, j) => f >= 0 && shut[j] < 0 && !RING.has(j)); if (i < 0) return;
    for (; now[i] !== i; i = now[i]) if (RING.has(i) && !w.gates.includes(i)) w.gates.push(i);
  }
}
function aiOnRing(ai, tx, ty, s) { return !!ai.wall && ai.wall.ring.some(i => { const x = i % G.W, y = (i / G.W) | 0; return x >= tx && x < tx + s && y >= ty && y < ty + s; }); }
/* Bâtit l'enceinte (portes d'abord, pour n'enfermer personne), puis rebouche les brèches et les arbres abattus, hors des combats. */
function aiWalls(ai, pl) {
  const I = ai.I, A = AI_WALL[pl.diff], city = (I.blds.city || []).find(b => b.built);
  if (!city || !unlocked(pl, B.wall) || G.time < A.t || I.vill.length < 12 || (!ai.wall && I.mil.length < 5)) return; // l'armée passe avant les murs
  if (!ai.wall || !G.byId.get(ai.wall.city)) ai.wall = aiPlanWall(ai, pl, city);
  const onWall = v => { const b = v.st === 'build' ? G.byId.get(v.tgt) : null; return !!b && !!B[b.t].wall; };
  const crew = I.vill.filter(onWall);
  if (I.threats.length) { cmdStop(crew); return; }
  cmdStop(crew.splice(A.n));
  const c = compAt(ai.hx, ai.hy + 2.5 * T, pl.team), reach = (x, y) => rectReachable(x, y, 1, 1, c, pl.team); // un trou entouré d'arbres est déjà fermé
  const at = i => [i % G.W, (i / G.W) | 0], open = (t, i) => canPlace(t, pl.i, ...at(i), false) && reach(...at(i));
  const keep = mergeReserve(ai.reserve, { wood: 100 });
  I.wallUn = I.wallUn.filter(b => reach(b.tx, b.ty));
  // citoyen resté coincé dans un recoin : le mur voisin devient une porte
  for (const v of I.vill) {
    const cv = compAt(v.x, v.y, pl.team); if (!c || !cv || cv === c) continue;
    const i = ai.wall.ring.find(k => !ai.wall.gates.includes(k) && Math.hypot(k % G.W * T + T / 2 - v.x, ((k / G.W) | 0) * T + T / 2 - v.y) < 3 * T && wallUnder('gate', pl.i, k));
    if (i != null) { ai.wall.gates.push(i); break; }
  }
  if (ai.wall.ring.some(i => open('wall', i))) aiKeepAccess(ai, pl, city);
  let t = 'gate', todo = ai.wall.gates.filter(i => open('gate', i));
  if (!todo.length && !I.wallUn.some(b => b.t === 'gate')) { t = 'wall'; const g = new Set(ai.wall.gates); todo = ai.wall.ring.filter(i => !g.has(i) && open('wall', i)); }
  for (const i of todo) {
    if (I.wallUn.length >= 8 || !afford(pl, B[t].cost, keep)) break;
    const b = placeBuilding(pl, t, ...at(i)); if (b) I.wallUn.push(b);
  }
  const job = I.wallUn[0] || G.blds.find(b => !b.dead && b.o === pl.i && B[b.t].wall && b.hp < b.mhp * 0.6 && reach(b.tx, b.ty));
  if (!job) return;
  const free = I.vill.filter(v => (v.st === 'idle' || (v.st === 'gather' && v.carry.amt < 5)) && !crew.includes(v)).sort((a, b) => Math.hypot(a.x - job.x, a.y - job.y) - Math.hypot(b.x - job.x, b.y - job.y));
  for (const v of free.slice(0, A.n - crew.length)) { cmdBuild([v], job); v.cmd = false; }
}
function aiEconomy(ai, pl, D) {
  const I = ai.I;
  const nV = I.vill.length + I.qVill;
  if (nV < D.vill && pl.popUsed < pl.popCap) {
    for (const c of (I.blds.city || [])) if (c.built && c.q.length < 2 && afford(pl, U.villager.cost, ai.ageRes)) { enqueue(c, 'u', 'villager'); break; }
  }
  const hb = I.unbuilt.filter(b => b.t === 'house').length;
  const margin = 3 + Math.floor(pl.popUsed / 18);
  if (pl.popCap < POP_MAX && pl.popCap - pl.popUsed <= margin && hb < (pl.popUsed > 40 ? 2 : 1) && afford(pl, B.house.cost)) aiPlace(ai, pl, 'house');
  // Fermes : quand les baies proches s'épuisent, la nourriture vient des fermes (un citoyen par ferme, le bâtisseur s'y met)
  const ex = teamView(pl.team).ex;
  let berries = 0; for (const r of G.ress) if (!r.dead && r.t === 'berry' && ex[idx(r.tx, r.ty)] && Math.hypot(r.x - ai.hx, r.y - ai.hy) < 16 * T) berries += r.amt;
  const wantFarms = berries > 500 ? 0 : Math.min(12, Math.ceil(I.vill.length * 0.4));
  if ((I.blds.farm || []).length < wantFarms && I.unbuilt.filter(b => b.t === 'farm').length < 2 && afford(pl, B.farm.cost)) aiPlace(ai, pl, 'farm');
  for (const v of I.idleVill) aiAssign(ai, pl, v);
  // rééquilibrage selon les stocks
  if (G.time > ai.rebT) {
    ai.rebT = G.time + 15;
    if ((I.blds.market || []).some(b => b.built)) { // marché : l'excédent contre ce qui manque, y compris pour l'achat mis de côté (âge suivant…)
      const want = ai.reserve || {}, need = k => Math.max(k === 'gold' ? 250 : 80, want[k] || 0), short = k => pl.res[k] < need(k);
      for (let n = 0; n < 2; n++) for (const k of TRADE.res) {
        if (pl.res[k] > need(k) + 400 && (short('gold') || TRADE.res.some(short))) trade(pl, k, false);
        else if (short(k) && pl.res.gold > need('gold') + (want.gold ? 130 : 250)) trade(pl, k, true);
      }
    }
    const r = pl.res, types = ['food', 'wood', 'gold'].sort((a, b) => r[a] - r[b]);
    const hi = types[2];
    if (r[hi] > 450) for (const lo of [types[0], types[1]]) {
      if (r[lo] >= 150) break;
      let n = 0;
      for (const v of I.vill) {
        if (n >= 3) break;
        if (v.st === 'gather' && v.lastType === hi && v.carry.amt < 4) {
          const f = aiFindRes(ai, pl, lo, v);
          if (f && f.spec && startGather(v, f.spec)) { v.cmd = false; n++; }
          else if (f && f.build) { cmdBuild([v], f.build); v.cmd = false; n++; }
          else if (!f) break;
        }
      }
      if (n) break;
    }
  }
}
function aiAssign(ai, pl, v) {
  const I = ai.I;
  const cv = compAt(v.x, v.y, pl.team);
  for (const b of I.unbuilt) {
    if (!rectReachable(b.tx, b.ty, b.size, b.size, cv, pl.team)) continue;
    const need = (b.t === 'house' || b.t === 'farm' || b.t === 'store') ? 1 : 2;
    if ((I.builders.get(b.id) || 0) < need) { cmdBuild([v], b); v.cmd = false; I.builders.set(b.id, (I.builders.get(b.id) || 0) + 1); return; }
  }
  const t = G.time;
  const want = t < 200 ? { food: 0.5, wood: 0.35, gold: 0.15 } : t < 540 ? { food: 0.4, wood: 0.3, gold: 0.3 } : { food: 0.38, wood: 0.24, gold: 0.38 };
  const tot = I.vill.length;
  const adj = k => (pl.res[k] < 100 ? 2 : 0) - (pl.res[k] > 600 ? 3 : 0);
  const order = ['food', 'wood', 'gold'].sort((a, b) => (want[b] * tot - I.gath[b] + adj(b)) - (want[a] * tot - I.gath[a] + adj(a)));
  for (const type of order) {
    const r = aiFindRes(ai, pl, type, v);
    if (!r) continue;
    if (r.spec) { if (startGather(v, r.spec)) { v.cmd = false; I.gath[type]++; return; } }
    else if (r.build) { cmdBuild([v], r.build); v.cmd = false; I.builders.set(r.build.id, 1); return; }
  }
}
function aiFindRes(ai, pl, type, v) {
  const hx = ai.hx, hy = ai.hy;
  if (type === 'food') {
    const s = findResource(pl.i, 'food', v.x, v.y, 16, null, v);
    if (s) { const e = G.byId.get(s.id); if (e && (e.k === 'b' || Math.hypot(e.x - hx, e.y - hy) < 16 * T)) return { spec: s }; }
    const fu = ai.I.unbuilt.filter(b => b.t === 'farm').length;
    if (fu < 2 && afford(pl, B.farm.cost)) { const b = aiPlace(ai, pl, 'farm', null, null, true); if (b) return { build: b }; }
    return s ? { spec: s } : null;
  }
  if (type === 'wood') {
    const drop = nearestDrop(pl.i, v.x, v.y) || { x: hx, y: hy };
    const s = findResource(pl.i, 'wood', drop.x, drop.y, 24, null, v);
    if (s) { aiMaybeStore(ai, pl, s.tx * T + 16, s.ty * T + 16); return { spec: s }; }
    return null;
  }
  let best = null, bd = 1e12;
  const team = pl.team, vc = compAt(v.x, v.y, team), ex = teamView(team).ex;
  for (const e of G.ress) { if (e.dead || e.t !== 'gold' || !ex[idx(e.tx, e.ty)]) continue; const d = Math.hypot(e.x - hx, e.y - hy); if (d < bd && rectReachable(e.tx, e.ty, e.size, e.size, vc, team)) { bd = d; best = e; } }
  if (best && bd < 32 * T) { aiMaybeStore(ai, pl, best.x, best.y); return { spec: { kind: 'ent', id: best.id } }; }
  return null;
}
function aiMaybeStore(ai, pl, x, y) {
  const d = nearestDrop(pl.i, x, y); const dd = d ? distToRect(x, y, d.tx, d.ty, d.size) : 1e9;
  if (dd < 7 * T) return;
  if (ai.I.unbuilt.some(b => b.t === 'store' || b.t === 'city')) return;
  if (!afford(pl, B.store.cost, ai.reserve)) return;
  aiPlace(ai, pl, 'store', x, y);
}
function aiPlace(ai, pl, type, nx, ny, noAssign) {
  const s = B[type].size;
  const near = nx != null;
  const cx = Math.floor((near ? nx : ai.hx) / T), cy = Math.floor((near ? ny : ai.hy) / T);
  const c = compAt(ai.hx, ai.hy + 2.5 * T, pl.team); // devant la cité : pas de chantier là où personne ne peut aller
  let minR = near ? 2 : (type === 'tower' ? 6 : 4), maxR = near ? 6 : (type === 'tower' ? 11 : 15);
  if (type === 'farm' && !near) { minR = 3; maxR = 10; }
  let aim = null;
  if (type === 'tower') {
    let bd = 1e18; aim = { x: G.W * T / 2, y: G.H * T / 2 }; // face à la cité ennemie si elle est connue, sinon vers le centre
    for (const b of G.blds) if (!b.dead && isEnemy(pl.i, b.o) && b.t === 'city' && aiKnows(pl, b)) { const d = Math.hypot(b.x - ai.hx, b.y - ai.hy); if (d < bd) { bd = d; aim = b; } }
  }
  for (let r = minR; r <= maxR; r++) {
    const cand = []; forRing(cx, cy, r, (x, y) => cand.push([x, y]));
    if (aim) { const ax = ai.hx + (aim.x - ai.hx) / Math.hypot(aim.x - ai.hx, aim.y - ai.hy) * 8 * T, ay = ai.hy + (aim.y - ai.hy) / Math.hypot(aim.x - ai.hx, aim.y - ai.hy) * 8 * T; cand.sort((a, b) => Math.hypot(a[0] * T - ax, a[1] * T - ay) - Math.hypot(b[0] * T - ax, b[1] * T - ay)); }
    else shuffle(cand);
    for (const [x, y] of cand) {
      const tx = x - (s >> 1), ty = y - (s >> 1);
      if (!canPlace(type, pl.i, tx, ty, true) || !rectReachable(tx, ty, s, s, c, pl.team) || aiOnRing(ai, tx, ty, s)) continue;
      const b = placeBuilding(pl, type, tx, ty);
      if (b) { ai.I.unbuilt.push(b); if (!noAssign) aiAssignBuilders(ai, pl, b); }
      return b;
    }
  }
  return null;
}
function aiAssignBuilders(ai, pl, b) {
  const n = b.t === 'city' ? 3 : (b.t === 'house' || b.t === 'farm' || b.t === 'store') ? 1 : 2;
  const cands = ai.I.vill.filter(v => v.st !== 'build' && v.carry.amt < 7).sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
  for (let i = 0; i < Math.min(n, cands.length); i++) { cmdBuild([cands[i]], b); cands[i].cmd = false; ai.I.builders.set(b.id, (ai.I.builders.get(b.id) || 0) + 1); }
}
function aiBuild(ai, pl, D) {
  const I = ai.I, n = t => (I.blds[t] || []).length, t = G.time, slow = pl.diff === 'easy' ? 1.4 : 1;
  ai.reserve = null;
  aiAge(ai, pl);
  const plan = [];
  if (n('city') < 1 && I.vill.length > 0) plan.push('city');
  if (n('barracks') < 1 && t > 75 * slow) plan.push('barracks');
  if (n('temple') < 1 && t > 160 * slow) plan.push('temple');
  if (n('barracks') < D.barracks && t > 420) plan.push('barracks');
  if (n('tower') < D.towers && t > 330) plan.push('tower');
  if (pl.diff !== 'easy' && n('market') < 1 && t > 560) plan.push('market');
  if (pl.diff !== 'easy' && n('temple') < 2 && t > 620) plan.push('temple');
  if (pl.diff === 'hard' && n('city') < 2 && t > 900 && I.vill.length > 24) plan.push('city');
  for (const k of plan) {
    if (!unlocked(pl, B[k]) || I.unbuilt.some(b => b.t === k)) continue;
    const keep = k === 'city' && n('city') < 1 ? null : ai.reserve; // une première cité passe avant tout
    if (afford(pl, B[k].cost, keep)) aiPlace(ai, pl, k);
    else if (!ai.reserve) ai.reserve = B[k].cost;
    break;
  }
  aiResearch(ai, pl);
}
/* Passage d'âge : dès qu'il y a assez de citoyens et que l'heure est venue ; sinon les ressources sont mises de côté. */
const AI_AGE = { easy: [[300, 12], [960, 20], [1560, 18]], normal: [[210, 12], [600, 20], [1000, 24]], hard: [[160, 12], [460, 20], [780, 28]] };
function aiAge(ai, pl) {
  ai.ageRes = null;
  const a = ageOf(pl); if (a >= AGES.length - 1) return;
  const id = 'age' + (a + 1), [tm, nv] = AI_AGE[pl.diff][a];
  if (G.time < tm || ai.I.vill.length < nv) return;
  const cities = (ai.I.blds.city || []).filter(b => b.built);
  if (!cities.length || cities.some(b => b.q.some(it => it.k === 'r' && it.id === id))) return;
  const c = cities.reduce((x, y) => (y.q.length < x.q.length ? y : x));
  if (afford(pl, R[id].cost) && enqueue(c, 'r', id) === 'ok') return;
  ai.reserve = ai.ageRes = R[id].cost; // on économise : ni citoyens, ni soldats, ni bâtiments en attendant
}
const AI_RESEARCH = [['tools', 'city', 200], ['rites', 'temple', 320], ['iron', 'barracks', 480], ['shields', 'barracks', 560], ['blood', 'temple', 720], ['tools2', 'city', 760], ['dogma', 'temple', 780], ['forge', 'barracks', 800], ['walls', 'city', 840], ['legend', 'barracks', 1120], ['tools3', 'city', 1160], ['stone', 'city', 1240]];
function aiResearch(ai, pl) {
  const slow = pl.diff === 'easy' ? 1.6 : pl.diff === 'hard' ? 0.8 : 1;
  for (const [key, at, tm] of AI_RESEARCH) {
    const id = key === 'dogma' ? P[pl.patron].dogma : key;
    if (pl.tech[id] || !unlocked(pl, R[id]) || (R[id].req && !pl.tech[R[id].req]) || G.time < tm * slow) continue;
    const bs = ai.I.blds[at] || [];
    if (bs.some(b => b.q.some(it => it.k === 'r' && it.id === id))) continue;
    const b = bs.find(x => x.built && x.q.length === 0);
    if (!b) continue;
    if (afford(pl, R[id].cost, ai.reserve)) { enqueue(b, 'r', id); return; }
    if (!ai.reserve && G.time > tm * slow + 60) { ai.reserve = R[id].cost; return; }
  }
}
function mergeReserve(a, b) { if (!a) return b; if (!b) return a; const r = Object.assign({}, a); for (const k in b) r[k] = (r[k] || 0) + b[k]; return r; }
function centroid(arr) { let x = 0, y = 0; for (const u of arr) { x += u.x; y += u.y; } return { x: x / arr.length, y: y / arr.length }; }
/* Contre quoi l'élite de chaque dieu est la meilleure */
const AI_ELITE = { kera: ['inf', 'skir'], ulf: ['arch', 'skir'], mirror: ['inf', 'myth'], heist: ['arch', 'skir'] };
function aiPickUnit(ai, pl, D) {
  const I = ai.I, el = P[pl.patron].elite;
  const siege = Math.random() < 0.5 ? 'ram' : 'catapult';
  if (unlocked(pl, U[siege]) && (I.counts.ram || 0) + (I.counts.catapult || 0) < (G.time > 900 ? 3 : 2) && I.mil.length >= 8 && G.time > 480 && Math.random() < 0.3 && afford(pl, U[siege].cost)) return siege;
  let w;
  if (!D.counters) w = { hoplite: 1, archer: 1, peltast: 0.5, cavalier: 0.7, [el]: 1 };
  else {
    const { inf, arch, skir, cav, myth } = ai.army;
    const tot = inf + arch + skir + cav + myth + 2;
    w = { hoplite: 1 + 3 * cav / tot + myth / tot, archer: 1 + 3 * inf / tot, peltast: 0.4 + 2.5 * arch / tot, cavalier: 0.7 + 3 * (arch + skir) / tot, [el]: 1.2 + 2 * AI_ELITE[el].reduce((n, c) => n + ai.army[c], 0) / tot };
  }
  const keys = Object.keys(w).filter(k => unlocked(pl, U[k]) && afford(pl, U[k].cost)); if (!keys.length) return null;
  let s = 0; for (const k of keys) s += w[k];
  let r = Math.random() * s;
  for (const k of keys) { r -= w[k]; if (r <= 0) return k; }
  return keys[0];
}
function aiPickTarget(ai, pl, x, y) {
  let best = null, bd = 1e18;
  for (const b of G.blds) {
    if (b.dead || B[b.t].wall || !isEnemy(pl.i, b.o) || G.pl[b.o].defeated || !aiKnows(pl, b)) continue;
    let d = Math.hypot(b.x - x, b.y - y);
    if (!G.pl[b.o].ai) d *= 0.8;
    if (b.t === 'tower') d *= 1.25;
    if (d < bd) { bd = d; best = b; }
  }
  if (best) return { x: best.x, y: best.y };
  for (const u of G.units) {
    if (u.dead || !isEnemy(pl.i, u.o) || G.pl[u.o].defeated || !aiSees(pl, u)) continue;
    const d = Math.hypot(u.x - x, u.y - y); if (d < bd) { bd = d; best = u; }
  }
  return best ? { x: best.x, y: best.y } : null;
}
function aiMilitary(ai, pl, D) {
  const I = ai.I;
  const vRes = (I.vill.length + I.qVill < D.vill) ? { food: 50 } : null;
  // avatar : dès que la Foi est presque là, l'or est mis de côté
  const av = P[pl.patron].avatar, wantAv = (I.blds.temple || []).some(b => b.built) && unlocked(pl, U[av]) && !avatarBusy(pl.i);
  ai.foiKeep = wantAv ? U[av].cost.foi : 0;
  const reserve = mergeReserve(mergeReserve(ai.reserve, vRes), wantAv && pl.res.foi > ai.foiKeep * 0.6 ? { gold: U[av].cost.gold } : null);
  const cap = D.armyBase + D.armyGrow * ai.waveN;
  if (G.time > D.milStart && I.mil.length < cap) for (const b of (I.blds.barracks || [])) {
    if (!b.built || b.q.length >= 2) continue;
    const type = aiPickUnit(ai, pl, D);
    if (type && afford(pl, U[type].cost, reserve)) enqueue(b, 'u', type);
  }
  const myths = mythsOf(pl);
  for (const b of (I.blds.temple || [])) {
    if (!b.built || b.q.length >= 1) continue;
    if (wantAv && afford(pl, U[av].cost) && enqueue(b, 'u', av) === 'ok') break;
    const nM = myths.reduce((n, t) => n + (I.counts[t] || 0), 0), mt = myths[nM % myths.length];
    if (nM < Math.min(4, 1 + Math.floor(I.mil.length / 6)) && pl.res.foi >= U[mt].cost.foi + 25 + ai.foiKeep && afford(pl, U[mt].cost, reserve)) enqueue(b, 'u', mt);
    else if ((I.counts.priest || 0) < Math.min(4, Math.floor(I.mil.length / 8)) && afford(pl, U.priest.cost, reserve)) enqueue(b, 'u', 'priest');
  }
  ai.wave = ai.wave.filter(id => { const u = G.byId.get(id); return u && !u.dead; });
  // défense
  if (I.threats.length) {
    const c = centroid(I.threats);
    const waveSet = new Set(ai.wave);
    const strong = I.threats.length > ai.wave.length * 0.5 + 3;
    for (const u of I.mil) {
      if (waveSet.has(u.id) && !(strong && Math.hypot(u.x - ai.hx, u.y - ai.hy) < 25 * T)) continue;
      if (u.st === 'idle' || (u.st === 'move' && !u.amove)) { cmdMove([u], c.x, c.y, true); u.cmd = false; }
    }
    ai.defending = true;
  } else ai.defending = false;
  // vagues d'attaque
  if (ai.wave.length) {
    const units = ai.wave.map(id => G.byId.get(id));
    if (units.length < ai.waveStart * 0.3) {
      cmdMove(units, ai.hx, ai.hy + 3 * T, false); for (const u of units) u.cmd = false;
      ai.wave = []; ai.nextAttack = G.time + D.interval * 0.6;
    } else if (units.every(u => u.st === 'idle')) {
      const c = centroid(units), tgt = aiMarch(ai, pl, c.x, c.y);
      cmdMove(units, tgt.x, tgt.y, true); for (const u of units) u.cmd = false;
    }
  } else if (G.time >= ai.nextAttack && !ai.defending) {
    const avail = I.mil.filter(u => u.st === 'idle' || (u.st === 'move' && !u.amove));
    const need = Math.min(40, D.wave + ai.waveN * D.waveGrow);
    if (avail.length >= need || (pl.popUsed >= pl.popCap - 2 && pl.popCap >= POP_MAX - 4 && avail.length >= 6)) {
      const tgt = aiMarch(ai, pl, ai.hx, ai.hy);
      cmdMove(avail, tgt.x, tgt.y, true); for (const u of avail) u.cmd = false;
      ai.wave = avail.map(u => u.id); ai.waveStart = avail.length; ai.waveN++; ai.nextAttack = G.time + D.interval;
    }
  }
}
function bestCluster(o, enemies, r, filter) {
  const cand = [];
  for (const u of G.units) {
    if (u.dead) continue;
    if (enemies ? (!isEnemy(o, u.o) || G.pl[u.o].defeated) : u.o !== o) continue;
    if (filter && !filter(u)) continue;
    cand.push(u);
  }
  if (!cand.length) return null;
  let best = null, bn = 0; const r2 = r * r;
  const step = Math.max(1, Math.floor(cand.length / 40));
  for (let i = 0; i < cand.length; i += step) {
    const c = cand[i]; let n = 0, sx = 0, sy = 0;
    for (const v of cand) { const dx = v.x - c.x, dy = v.y - c.y; if (dx * dx + dy * dy <= r2) { n++; sx += v.x; sy += v.y; } }
    if (n > bn) { bn = n; best = { x: sx / n, y: sy / n, n }; }
  }
  return best;
}
function nearOwn(o, x, y, d) {
  const d2 = d * d;
  for (const u of G.units) if (!u.dead && u.o === o && (u.x - x) ** 2 + (u.y - y) ** 2 < d2) return true;
  for (const b of G.blds) if (!b.dead && b.o === o && (b.x - x) ** 2 + (b.y - y) ** 2 < d2) return true;
  return false;
}
/* Bifröst : ramène l'armée si la cité est attaquée, sinon la dépose devant l'ennemi */
function aiWarp(ai, pl, pid) {
  const w = ai.wave.map(id => G.byId.get(id)).filter(u => u && !u.dead); if (w.length < 8) return false;
  const c = centroid(w); let to = null;
  if (ai.I.threats.length >= 5) { const h = centroid(ai.I.threats); if (Math.hypot(h.x - c.x, h.y - c.y) > 16 * T) to = { x: h.x, y: h.y, px: h.x, py: h.y }; }
  else if (!w.some(u => u.st === 'attack')) {
    const t = aiPickTarget(ai, pl, c.x, c.y), d = t ? Math.hypot(t.x - c.x, t.y - c.y) : 0;
    if (d > 18 * T) to = { x: t.x, y: t.y, px: t.x + (c.x - t.x) / d * 7 * T, py: t.y + (c.y - t.y) / d * 7 * T };
  }
  if (!to || !castPower(pl.i, pid, to.px, to.py, w.map(u => u.id))) return false;
  cmdMove(w, to.x, to.y, true); for (const u of w) u.cmd = false;
  return true;
}
function aiPowers(ai, pl, D) {
  if (!hasTemple(pl)) return;
  if (pl.diff === 'easy' && Math.random() < 0.6) return;
  for (const pid of P[pl.patron].powers.slice().reverse()) { // le plus fort d'abord
    if (!canCast(pl, pid)) continue;
    const gp = GP[pid], r = gp.r * T;
    if (ai.foiKeep && pl.res.foi - gp.cost < ai.foiKeep && ai.I.threats.length < 4) continue; // la Foi va d'abord à l'avatar
    if (gp.kind === 'warp') { if (aiWarp(ai, pl, pid)) return; continue; }
    if (gp.kind === 'global') { // pendant un assaut : sous le feu d'une tour ou d'une cité, ou en pleine mêlée
      const f = ai.wave.map(id => G.byId.get(id)).filter(u => u && u.st === 'attack'); if (f.length < 6) continue;
      const c = centroid(f), fire = G.blds.some(b => !b.dead && b.built && B[b.t].shoot && isEnemy(pl.i, b.o) && aiKnows(pl, b) && Math.hypot(b.x - c.x, b.y - c.y) < 10 * T);
      if (fire || (f.length >= 10 && !pl.zen)) { castPower(pl.i, pid, c.x, c.y); return; }
      continue;
    }
    if (gp.kind === 'hostile') {
      const c = bestCluster(pl.i, true, r, u => aiSees(pl, u));
      if (c && c.n >= D.powerMin && nearOwn(pl.i, c.x, c.y, 12 * T)) { castPower(pl.i, pid, c.x, c.y); return; }
    } else if (gp.kind === 'friendly') {
      const c = bestCluster(pl.i, false, r, u => u.st === 'attack' && U[u.t].cls !== 'vill');
      if (c && c.n >= Math.max(3, D.powerMin)) { castPower(pl.i, pid, c.x, c.y); return; }
    } else if (gp.kind === 'summon') {
      if (ai.I.threats.length >= 3) { const c = centroid(ai.I.threats); castPower(pl.i, pid, c.x, c.y); return; }
      const fighters = ai.wave.map(id => G.byId.get(id)).filter(u => u && u.st === 'attack');
      if (fighters.length >= 3) { const c = centroid(fighters); castPower(pl.i, pid, c.x, c.y); return; }
    }
  }
}
