// Règles du moteur sans navigateur : population, murailles et portes, brèches, marché, nouvelles troupes, ordres en ligne.
// Usage : node tests/regles_test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'src', 'js');
const files = fs.readdirSync(dir).filter(f => /^0[0-6]-.*\.js$/.test(f)).sort();
const ctx = { console, Date, btoa, atob, performance };
vm.createContext(ctx);
vm.runInContext(files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'), ctx);
let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
const run = s => vm.runInContext(s, ctx);
// Terrain d'essai : carte vide et plate, deux camps sans IA, une cité chacun ; ring() ferme un carré de murailles.
run(`
function arena(net) {
  const o = { map: 'small', ais: 1, diff: 'normal', patron: 'zeus', seed: 7 };
  if (net) netSetup(Object.assign(o, { players: [{ name: 'A', patron: 'zeus', team: 0 }, { name: 'B', patron: 'odin', team: 1 }] })); else setupGame(o);
  G.headless = true; G.ai = []; G.revealAll = true; G.ex.fill(1);
  for (const e of G.list) { if (e.k !== 'u') { e.dead = true; G.byId.delete(e.id); setFootprint(e, false); } else { e.dead = true; G.byId.delete(e.id); } }
  G.dirty = true; cleanup(); G.ter.fill(0); G.tree.fill(0); for (let i = 0; i < G.W * G.H; i++) updBlk(i);
  makeBuilding('city', 0, 4, 22, true); makeBuilding('city', 1, 34, 22, true);
  for (const p of G.pl) { p.res = { food: 9000, wood: 9000, gold: 9000, foi: 300 }; p.tech = { age1: true, age2: true }; }
  recountPop(); rebuildSpatial();
}
function ring(o, x0, y0, x1, y1, gx, gy) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) makeBuilding(x === gx && y === gy ? 'gate' : 'wall', o, x, y, true);
}
function squad(t, o, n, tx, ty) { const a = []; for (let i = 0; i < n; i++) a.push(makeUnit(t, o, tx * T + 16 + (i % 6) * 18, ty * T + 16 + ((i / 6) | 0) * 18)); return a; }
function inside(u, x0, y0, x1, y1) { return u.x > x0 * T && u.x < (x1 + 1) * T && u.y > y0 * T && u.y < (y1 + 1) * T; }
function go(sec, f) { for (let i = 0; i < sec * 20; i++) { tick(0.05); if (f && f()) return G.time; } return -1; }
function wallsDown() { return 80 - G.blds.filter(b => !b.dead && B[b.t].wall).length; }
`);

// Population
run('arena(); for (let i = 0; i < 40; i++) makeBuilding("house", 0, 1 + (i % 20) * 2, 1 + ((i / 20) | 0) * 2, true); recountPop();');
ok(run('G.pl[0].popCap') === 150, 'population plafonnée à 150');

// Porte : le camp passe, l'ennemi non ; la foule ne traverse pas les murs
run('arena(); ring(0, 14, 14, 34, 34, 14, 24); var a = squad("hoplite", 0, 40, 18, 20); G.blds.filter(b => b.o === 1).forEach(b => { b.hp = b.mhp = 1e9; });');
ok(run('wallsDown()') === 0, 'enceinte de 80 cases posée');
run('cmdMove(a, 8 * T, 12 * T); var t1 = go(90, () => a.every(u => !inside(u, 14, 14, 34, 34)));');
ok(run('t1 > 0'), '40 hoplites sortent par une seule porte (' + run('t1.toFixed(0)') + ' s)');
run('arena(); ring(0, 14, 14, 34, 34, 14, 24); var v = squad("villager", 1, 30, 6, 12); var leak = false; cmdMove(v, 24 * T, 24 * T); go(40, () => { leak = leak || v.some(u => inside(u, 14, 14, 34, 34)); });');
ok(run('!leak && wallsDown() === 0'), '30 citoyens ennemis massés contre l’enceinte n’y entrent pas');
// Diagonale : une ligne en escalier est étanche
run('arena(); for (let k = 1; k < 47; k++) makeBuilding("wall", 0, k, k, true); makeBuilding("wall", 0, 0, 0, true); makeBuilding("wall", 0, 47, 47, true); var d = squad("villager", 1, 6, 30, 8); cmdMove(d, 10 * T, 40 * T); go(40);');
ok(run('d.every(u => u.x > u.y)'), 'une muraille en diagonale ne laisse passer personne');
// Groupe envoyé contre le mur, côté intérieur : personne ne ressort
run('arena(); ring(0, 14, 14, 34, 34, 14, 24); var a = squad("archer", 0, 30, 20, 20), out = false; cmdMove(a, 15.5 * T, 18.5 * T); go(30, () => { out = out || a.some(u => !inside(u, 14, 14, 34, 34)); });');
ok(run('!out'), 'un groupe placé au pied du mur reste du côté visé');

// Brèche : une armée en attaque-déplacement perce, entre et rase la cité enfermée sans raser toute l'enceinte
const siege = (units, label, max) => {
  run('arena(); ring(1, 28, 16, 46, 32, -1, -1); G.blds.forEach(b => { if (b.t === "city" && b.o === 1) b.hp = b.mhp = 900; }); makeUnit("villager", 1, 46 * T, 44 * T); var n0 = G.blds.filter(b => B[b.t].wall).length; var c1 = G.blds.find(b => b.t === "city" && b.o === 1); ' + units);
  const t = run('go(240, () => c1.dead)'), n = run('n0 - G.blds.filter(b => !b.dead && B[b.t].wall).length');
  ok(t > 0 && n >= 1 && n <= max, label + ' : cité rasée en ' + t.toFixed(0) + ' s, ' + n + ' murs abattus');
};
siege('var a = squad("hoplite", 0, 24, 14, 22); cmdMove(a, c1.x, c1.y, true);', 'attaque-déplacement à travers une enceinte fermée', 8);
siege('var a = squad("kera", 0, 16, 14, 22); cmdAttack(a, c1);', 'ordre d’attaque direct sur la cité enfermée', 8);
siege('var a = squad("ram", 0, 6, 14, 22); cmdMove(a, c1.x, c1.y, true);', 'béliers', 8);
run('arena(); ring(1, 28, 16, 46, 32, -1, -1); var a = squad("hoplite", 0, 24, 14, 22), e = squad("archer", 1, 6, 31, 22); cmdMove(a, 38 * T, 24 * T, true); go(90, () => e.every(u => u.dead));');
ok(run('e.every(u => u.dead) && a.some(u => !u.dead)'), 'archers derrière le mur : les hoplites percent au lieu de tourner en rond');
run('arena(); for (let y = 10; y < 38; y++) if (y !== 12) makeBuilding("wall", 1, 26, y, true); G.blds.forEach(b => { if (b.t === "city") b.hp = b.mhp = 1e9; }); var a = squad("hoplite", 0, 12, 14, 22), n0 = 27; cmdMove(a, 36 * T, 20 * T, true); go(60);');
ok(run('G.blds.filter(b => B[b.t].wall).length === 27 && a.some(u => u.x > 27 * T)'), 'passage ouvert à côté : l’armée contourne sans attaquer le mur');

// Construction : tracé, porte posée sur une muraille, coût, chantier mené par les citoyens
run('arena(); G.pl[0].res.wood = 100; var v = squad("villager", 0, 3, 12, 20); var line = placeLine(G.pl[0], "wall", Array.from({ length: 20 }, (_, k) => [14 + k, 18]), v);');
ok(run('line.length === 12 && G.pl[0].res.wood === 4'), 'tracé limité au bois disponible (12 cases pour 100 bois)');
run('go(90)');
ok(run('line.every(b => b.built)'), 'les citoyens enchaînent tout le tracé');
run('G.pl[0].res.wood = 100; var g = canPlace("gate", 0, 18, 18) && placeBuilding(G.pl[0], "gate", 18, 18); cmdBuild(v, g); cleanup(); go(40);');
ok(run('g.built && !G.blds.some(b => b.t === "wall" && b.tx === 18) && blkOf(0)[idx(18, 18)] === 0 && blkOf(1)[idx(18, 18)] === 1'), 'porte posée à la place d’une muraille : ouverte au camp, fermée à l’ennemi');
ok(run('!canPlace("gate", 1, 19, 18) && !canPlace("wall", 0, 19, 18) && !canPlace("house", 0, 19, 18)'), 'rien d’autre ne se pose sur une muraille');

// Marché
run('arena(); G.pl[0].res = { food: 1000, wood: 1000, gold: 0, foi: 0 };');
ok(run('trade(G.pl[0], "food", false)') === 'market', 'pas d’échange sans marché');
run('makeBuilding("market", 0, 12, 12, true);');
ok(run('trade(G.pl[0], "food", false)') === 'ok' && run('G.pl[0].res.food === 900 && G.pl[0].res.gold === 75'), 'vente : 100 nourriture contre 75 or');
ok(run('trade(G.pl[0], "food", false)') === 'ok' && run('G.pl[0].res.gold') === 146, 'le cours baisse à chaque vente (71 or)');
ok(run('trade(G.pl[0], "wood", true)') === 'ok' && run('G.pl[0].res.gold === 21 && G.pl[0].res.wood === 1100') && run('trade(G.pl[0], "wood", true)') === 'cost', 'achat : 125 or pour 100 bois, refusé sans or');
ok(run('trade(G.pl[0], "gold", true)') === 'market' && run('trade(G.pl[0], "foi", true)') === 'market', 'ni or ni Foi au marché');
run('go(30);');
ok(run('G.pl[0].mkt.food === 1 && G.pl[0].mkt.wood === 1'), 'le cours revient à la normale');

// Troupes
run('arena(); var p = squad("priest", 0, 1, 12, 12)[0], h = squad("hoplite", 0, 2, 13, 12); h[0].hp = 20; h[1].hp = 100; go(5);');
ok(run('h[0].hp > 55 && h[0].hp < 65 && h[1].hp === 100'), 'le prêtre soigne le plus blessé, un à la fois');
const duel = (a, na, b, nb) => run(`arena(); var x = squad("${a}", 0, ${na}, 20, 24), y = squad("${b}", 1, ${nb}, 26, 24); cmdMove(x, 26 * T, 24 * T, true); cmdMove(y, 20 * T, 24 * T, true); go(90, () => x.every(u => u.dead) || y.every(u => u.dead)); x.some(u => !u.dead) && y.every(u => u.dead)`);
ok(duel('peltast', 8, 'archer', 8), 'à nombre égal, les peltastes battent les archers');
ok(duel('cavalier', 8, 'peltast', 8), 'à nombre égal, les cavaliers battent les peltastes');
ok(['kera', 'ulf', 'mirror', 'heist'].every(t => duel(t, 8, 'hoplite', 8)), 'à nombre égal, chaque troupe d’élite bat les hoplites');
run('arena(); var tw = makeBuilding("tower", 1, 24, 24, true), c = squad("catapult", 0, 2, 10, 24); cmdAttack(c, tw); go(90, () => tw.dead);');
ok(run('tw.dead && c.every(u => u.hp === u.mhp)'), 'deux catapultes abattent une tour sans être touchées');

// Ordres en ligne
run('arena(true); for (const p of G.pl) p.res.wood = 80; var v = squad("villager", 0, 2, 12, 20); tick(0.05); teamView(0).ex.fill(0); teamView(0).ex.fill(1, 0, idx(0, 24));');
ok(run('applyCmd(0, ["wall", [[14, 18], [15, 18], ["x"], null, [999, 2], [14, 30]], v.map(u => u.id)]) && G.blds.filter(b => b.t === "wall").length') === 2, 'tracé en ligne : cases invalides ou inexplorées refusées');
ok(run('applyCmd(0, ["wall", "abc", 3])') === false && run('applyCmd(0, ["trade", "gold", 1])') === false && run('applyCmd(0, ["trade", "__proto__", 1])') === false, 'ordres mal formés refusés');
run('makeBuilding("market", 0, 12, 12, true); G.pl[0].res.food = 500; var r = applyCmd(0, ["trade", "food", 0]); var s = netSnapshot(0, netView());');
ok(run('r && s.mk[0] === 0.95 && s.mk[1] === 1'), 'échange en ligne et cours transmis');

// Aller-retour serveur → navigateur : un second moteur reconstruit l'état reçu
const cli = vm.createContext({ console, Date, btoa, atob, performance });
vm.runInContext(files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'), cli);
run('ring(0, 14, 14, 20, 20, 14, 17); squad("priest", 0, 1, 16, 16); squad("catapult", 0, 1, 17, 16); spawnProj(500, 500, G.blds[0], 0, "siege", 1, "stone", 0, 0); teamView(0).ex.fill(1); var view = netView();');
cli.init = JSON.parse(run('JSON.stringify(netInit(0))')); cli.snap = JSON.parse(run('JSON.stringify(netSnapshot(0, view))'));
vm.runInContext('netClientStart(init); netClientSnap(snap); netClientFrame(0.05);', cli);
ok(vm.runInContext('G.blds.filter(b => b.t === "wall").length', cli) === run('G.blds.filter(b => b.t === "wall").length') && vm.runInContext('G.blds.some(b => b.t === "gate" && b.built) && G.units.some(u => u.t === "priest") && G.units.some(u => u.t === "catapult") && G.proj[0].kind === "stone" && G.pl[0].mkt.food === 0.95', cli), 'le navigateur reconstruit murailles, porte, troupes, projectile et cours');

// Ordinateur : il découvre la carte, puis entoure sa cité. Le joueur est passif, sa cité indestructible ; tirages fixés.
run("H.onTreeGone = () => {}; Math.random = mulberry32(5); setupGame({ map: 'medium', ais: 1, diff: 'normal', patron: 'zeus', seed: 21 }); G.headless = true; var foe = G.blds.find(b => b.o === 0 && b.t === 'city'), ai = G.ai[0], p1 = G.pl[1]; foe.hp = foe.mhp = 1e9; tick(0.05);");
const share = () => run('teamView(1).ex.reduce((n, v) => n + v, 0) / (G.W * G.H)');
ok(share() < 0.2 && run('!aiKnows(p1, foe) && aiPickTarget(ai, p1, 0, 0) === null'), 'au départ, l’ordinateur ne connaît que ses abords (' + Math.round(share() * 100) + ' %) et ignore où est le joueur');
ok(run('(() => { const r = findResource(1, "wood", G.W * 8, G.H * 8, 60), ex = teamView(1).ex; const g = G.ress.filter(e => !ex[idx(e.tx, e.ty)]).length; return (!r || ex[idx(r.tx, r.ty)] === 1) && g > 0 && !canPlace("house", 1, foe.tx + 6, foe.ty + 6, false); })()'), 'il n’utilise ni ressource ni terrain qu’il n’a pas vus');
run('var found = go(400, () => aiKnows(p1, foe));');
ok(run('found > 20'), 'son éclaireur trouve le joueur après ' + Math.round(run('found')) + ' s');
run('var apart = () => { ensureComp(0); ensureComp(1); return ai.wall && compAt(foe.x, (foe.ty + 4.5) * T, 0) !== compAt(ai.hx, ai.hy + 2.5 * T, 0); }; var shut = go(900, () => G.time > 500 && apart());');
ok(run('shut > 0'), 'son enceinte est close après ' + Math.round(run('shut')) + ' s : ' + run('G.blds.filter(b => b.t === "wall").length') + ' murs, ' + run('G.blds.filter(b => b.t === "gate").length') + ' portes');
run('var cut = 0; go(120, () => { const h = compAt(ai.hx, ai.hy + 2.5 * T, 1); for (const u of G.units) if (!u.dead && u.o === 1 && u.t === "villager") { const c = compAt(u.x, u.y, 1); if (c && h && c !== h) cut++; } });');
ok(run('compAt(foe.x, (foe.ty + 4.5) * T, 1) === compAt(ai.hx, ai.hy + 2.5 * T, 1)') && run('cut') < 400, 'ses propres unités entrent et sortent par les portes');

// Envoi entre alliés : deux joueurs contre un ordinateur, puis ce que reçoit le navigateur du destinataire
run(`H.onTreeGone = () => {}; netSetup({ map: 'small', ais: 1, diff: 'normal', patron: 'zeus', seed: 7, players: [{ name: 'Alice', patron: 'zeus', team: 0 }, { name: 'Bob', patron: 'odin', team: 0 }, { name: 'IA', patron: 'ra', ai: true, team: 1 }] });
  for (const p of G.pl) p.res = { food: 250, wood: 250, gold: 250, foi: 200 }; tick(0.05);`);
ok(run('applyCmd(0, ["give", 1, "wood"])') === false, 'pas d’envoi sans marché');
run('(() => { const c = G.blds.find(b => b.o === 0 && b.t === "city"); makeBuilding("market", 0, c.tx + 5, c.ty, true); })(); var vb = netView(), va = netView(), first = netSnapshot(1, vb); netSnapshot(0, va);');
ok(run('applyCmd(0, ["give", 1, "wood"]) && applyCmd(0, ["give", 1, "wood"]) && applyCmd(0, ["give", 1, "gold"]) && G.pl[0].res.wood === 50 && G.pl[1].res.wood === 450 && G.pl[0].res.gold === 150 && G.pl[1].res.gold === 350'), 'envoi à un allié : tout arrive, sans perte');
ok(run('![["give", 1, "wood"], ["give", 2, "food"], ["give", 0, "food"], ["give", 1, "foi"], ["give", 9, "food"], ["give", "1", "food"], ["give", 1, "__proto__"], ["give"]].some(c => applyCmd(0, c)) && G.pl[2].res.food === 250'), 'refusé : lot trop cher, ennemi, soi-même, Foi, ordre mal formé');
const gift = run('JSON.stringify([netSnapshot(1, vb).gf, netSnapshot(0, va).gf, netSnapshot(1, vb).gf, netSnapshot(1, netView()).gf])');
ok(gift === '[[[0,"wood",100],[0,"wood",100],[0,"gold",100]],null,null,null]', 'le destinataire est prévenu une seule fois, l’expéditeur et une page rechargée ne le sont pas');
cli.init = JSON.parse(run('JSON.stringify(netInit(1))')); cli.a = JSON.parse(run('JSON.stringify(first)')); cli.b = Object.assign({}, cli.a, { time: cli.a.time + 0.1, u: [], b: [], r: [], rm: [], tg: [], fx: [], pj: [], gf: JSON.parse(gift)[0] });
ok(vm.runInContext('var says = []; H.toast = m => says.push(m); netClientStart(init); netClientSnap(a); netClientSnap(b); G.netRecv = nowMs(); for (let i = 0; i < 30; i++) { G.netTime += 0.05; netClientFrame(0.05); } JSON.stringify(says)', cli) === '["Alice vous envoie 200 bois.","Alice vous envoie 100 or."]', 'le message cumule les envois rapprochés');

// Nitro, dieu moderne : deux engins, vitesse, projectiles, pouvoirs
run(`H.onTreeGone = () => {}; arena(); G.pl[0].patron = 'nitro'; var tp = makeBuilding('temple', 0, 12, 12, true);`);
ok(run('trainList(tp).join()') === 'tank,heli,priest,anitro' && run('G.pl[0].res.foi = 300; enqueue(tp, "u", "tank") === "ok" && enqueue(tp, "u", "heli") === "ok"'), 'Nitro : le temple forme char, hélico et secouriste');
run('go(60);');
ok(run('G.units.some(u => u.t === "tank") && G.units.some(u => u.t === "heli")'), 'char et hélico sortent du temple');
ok(run('Math.abs(spd(G.units.find(u => u.t === "tank")) - U.tank.speed * T * 1.1) < 1e-9'), 'unités de Nitro : +10 % de vitesse');
ok(run('PATRONS.every(p => P[p].style && P[p].powers.every(x => GP[x])) && Object.keys(P.nitro.look).every(t => U[t]) && Object.values(P.nitro.proj).every(k => PROJ[k] && NET_PK.includes(k)) && Object.keys(U).every(t => !U[t].proj || (PROJ[U[t].proj] && NET_PK.includes(U[t].proj)))'), 'données des quatre dieux cohérentes');
run('arena(); G.pl[0].patron = "nitro"; ring(1, 28, 16, 46, 32, -1, -1); var h = squad("heli", 0, 3, 14, 22), e = squad("archer", 1, 2, 36, 28); cmdMove(h, 37 * T, 28 * T); go(60, () => e.every(u => u.dead));');
ok(run('e.every(u => u.dead) && G.blds.filter(b => B[b.t].wall).length === 68'), 'les hélicos survolent une enceinte fermée sans y toucher');
run('arena(); G.pl[0].patron = "nitro"; makeBuilding("temple", 0, 12, 12, true); G.pl[0].res.foi = 300; var e = squad("hoplite", 1, 12, 24, 23), mine = squad("hoplite", 0, 4, 24, 24), hp = () => e.reduce((n, u) => n + Math.max(0, u.hp), 0), h0 = hp(), m0 = mine.reduce((n, u) => n + u.hp, 0); for (const u of e.concat(mine)) u.frozen = 1e9; castPower(0, "strike", 25.5 * T, 24 * T); go(0.7); var early = hp(); go(1.5);');
ok(run('early === h0 && hp() < h0 - 300 && mine.reduce((n, u) => n + u.hp, 0) === m0'), 'frappe aérienne : les bombes tombent après le passage de l’avion et épargnent son camp');
run('arena(); G.pl[0].patron = "nitro"; makeBuilding("temple", 0, 12, 12, true); G.pl[0].res.foi = 300; var a = squad("cavalier", 0, 1, 20, 24)[0], s0 = spd(a); go(0.1); castPower(0, "turbo", a.x, a.y); var s1 = spd(a); go(15.2);');
ok(run('Math.abs(s1 / s0 - 1.5) < 1e-9 && spd(a) === s0'), 'plein gaz : +50 % de vitesse pendant 15 s');
// En ligne : un pouvoir lancé au même instant qu'un état est transmis, une seule fois
run('arena(true); G.pl[0].patron = "nitro"; makeBuilding("temple", 0, 12, 12, true); G.pl[0].res.foi = 300; tick(0.05); var vw = netView(), vf = netView(); netSnapshot(1, vw); netSnapshot(0, vf); applyCmd(0, ["power", "strike", 300, 300]);');
ok(run('(() => { const names = v => netSnapshot(1, v).fx.map(f => NET_FX[f[0]]).join(); tick(0.05); const one = names(vw), two = names(vw); return one === "cast,jet" && two === ""; })()'), 'pouvoir lancé juste après un état : effet transmis, une seule fois');

// Quatre dieux : à chaque âge, quelque chose qui n'appartient qu'à eux
run(`H.onTreeGone = () => {}; function god(p, q) { arena(); G.pl[0].patron = p; G.pl[1].patron = q || 'zeus'; for (const x of G.pl) { x.tech.age3 = true; x.res.foi = 300; } G.time = 1; return makeBuilding('temple', 0, 12, 12, true); }
  function dummy(n, t) { const a = squad(t || 'hoplite', 1, n, 24, 23); for (const u of a) { u.hp = u.mhp = 1e6; u.frozen = 1e9; } return a; }`);
ok(run(`PATRONS.every(p => { const b = god(p), k = makeBuilding('barracks', 0, 16, 6, true), d = P[p]; return trainList(b).includes(d.avatar) && trainList(k).includes(d.elite) && researchList(b).includes(d.dogma) && d.powers.length === 3 && d.powers.every((x, i) => (GP[x].age || 1) === i + 1) && U[d.elite].age === 2 && U[d.avatar].age === 3 && R[d.dogma].age === 2; })
  && new Set(PATRONS.map(p => P[p].elite)).size === 4 && new Set(PATRONS.flatMap(p => P[p].powers)).size === 12`), 'chaque dieu a son élite et son dogme (âge III), son avatar (âge IV) et trois pouvoirs, un par âge');
run('var b = god("zeus"), c = G.blds.find(x => x.t === "city" && x.o === 0); delete G.pl[0].tech.age3; delete G.pl[0].tech.age2;');
ok(run('enqueue(c, "r", "age3")') === 'age' && run('G.pl[0].tech.age2 = true; enqueue(b, "u", "azeus")') === 'age' && run('enqueue(c, "r", "age3")') === 'ok' && run('go(80); ageOf(G.pl[0])') === 3, 'l’âge IV se recherche à la Cité, après l’âge III');
run('for (let i = 0; i < 4; i++) makeBuilding("house", 0, 14 + i * 3, 2, true); G.pl[0].res = { food: 5000, wood: 5000, gold: 5000, foi: 300 }; var r1 = enqueue(b, "u", "azeus"), r2 = enqueue(b, "u", "azeus"); go(60); var r3 = enqueue(b, "u", "azeus");');
ok(run('r1 === "ok" && r2 === "one" && r3 === "one" && G.units.filter(u => u.t === "azeus").length === 1'), 'un seul avatar à la fois');
ok(run('kill(G.units.find(u => u.t === "azeus"), 1); G.pl[0].res.foi = 300; enqueue(b, "u", "azeus")') === 'ok', 'l’avatar tombé peut être rappelé');
// Dons
run('god("zeus"); var e = dummy(1)[0], a = squad("archer", 0, 5, 20, 23); go(3); G.pl[0].don = 0; var bolts = 0, seen = new Set(); cmdAttack(a, e); go(16, () => { for (const f of G.fx) if (f.k === "spark" && !seen.has(f)) { seen.add(f); bolts++; } });');
ok(run('bolts >= 2 && bolts <= 3'), 'Tonnerre : la foudre tombe d’elle-même tous les 20 coups (' + run('bolts') + ' en 16 s à 5 archers)');
run('god("odin"); var m = squad("hoplite", 0, 8, 20, 23); m.slice(0, 7).forEach(u => kill(u, 1)); var ghosts = G.units.filter(u => u.t === "einherjar" && !u.dead).length, v = squad("villager", 0, 5, 20, 20); v.forEach(u => kill(u, 1));');
ok(run('ghosts === 1 && G.pl[0].don === 3 && G.units.filter(u => u.t === "einherjar" && !u.dead).length === 1'), 'Valhalla : un soldat tombé sur quatre se relève, pas les citoyens');
run('G.pl[0].tech.gates = true; kill(m[7], 1); go(26);');
ok(run('G.units.every(u => u.t !== "einherjar")'), 'les revenants repartent après 25 s');
run('god("ra"); var u = squad("hoplite", 0, 1, 20, 23)[0]; u.hp = 50; G.time = 10; tick(0.05); var a0 = atkOf(u), h0 = u.hp; G.time = 61; go(5); var a1 = atkOf(u), h1 = u.hp; G.time = 81; tick(0.05); var a2 = atkOf(u); G.pl[0].tech.obelisk = true; G.time = 131; tick(0.05); var a3 = atkOf(u);');
ok(run('Math.abs(a1 / a0 - 1.2) < 1e-9 && a2 === a0 && a3 === a1 && h0 === 50 && h1 > 59 && h1 < 61'), 'Zénith : de la 60e à la 80e seconde, +20 % d’attaque et 2 PV par seconde ; 10 s de plus avec l’obélisque');
run('god("nitro"); G.pl[0].res.gold = 0; var x = squad("cavalier", 1, 1, 24, 23)[0], h = makeBuilding("house", 1, 26, 26, true); kill(x, 0); var g1 = G.pl[0].res.gold; kill(h, 0); var g2 = G.pl[0].res.gold; G.pl[0].tech.laundry = true; kill(squad("cavalier", 1, 1, 24, 23)[0], 0); var g3 = G.pl[0].res.gold;');
ok(run('g1 === 8 && g2 === 24 && g3 === 37'), 'Butin : 4 or par place de population abattue, 8 par case de côté rasée, +60 % avec la Blanchisserie');
run('god("zeus"); G.pl[1].patron = "odin"; for (const p of [0, 1]) makeBuilding("house", p, 14, 4 + p * 4, true); recountPop(); var v = [0, 1].map(p => squad("villager", p, 1, 9, 9 + p)[0]), cap = G.pl.map(p => p.popCap); var f = gatherRate(v[1], "wood") / gatherRate(v[0], "wood");');
ok(run('cap.join() === "17,16" && atkOf(v[1]) === 6 && atkOf(v[0]) === 3 && Math.abs(f - 1.08) < 1e-9 && foiMult({ tech: {}, patron: "ra" }) === 1.25'), 'faveurs : maisons de Zeus, citoyens d’Odin, temples de Râ');
// Élites et avatars
run('god("ra"); var e = dummy(1)[0], u = squad("mirror", 0, 1, 20, 23)[0]; cmdAttack([u], e); go(3); var h0 = e.hp; go(1); var slow = h0 - e.hp; go(5); h0 = e.hp; go(1); var fast = h0 - e.hp;');
ok(run('fast > slow * 1.2 && e.hp < e.mhp'), 'Miroitier : le rayon gagne en force sur la même cible');
run('god("odin"); var e = dummy(1)[0], rate = hp => { const u = squad("ulf", 0, 1, 23, 23)[0]; cmdAttack([u], e); go(2); let n = 0, l = 0; go(10, () => { u.hp = u.mhp * hp; if (u.cd > l + 0.2) n++; l = u.cd; }); kill(u, null, true); return n; }; var full = rate(1), hurt = rate(0.1);');
ok(run('hurt >= full * 1.6'), 'Ulfhednar : blessé, il frappe bien plus vite (' + run('full') + ' coups contre ' + run('hurt') + ' en 10 s)');
run('god("zeus"); var e = dummy(4), u = squad("kera", 0, 1, 23, 23)[0]; cmdAttack([u], e[0]); go(4);');
ok(run('e.filter(v => v.hp < v.mhp).length') >= 3, 'Porte-foudre : l’arc électrique touche les voisins');
run('god("nitro"); G.pl[0].res.gold = 0; G.pl[1].res.gold = 100; var h = makeBuilding("house", 1, 24, 22, true); h.hp = h.mhp = 1e6; cmdAttack(squad("heist", 0, 3, 20, 23), h); go(12);');
ok(run('G.pl[0].res.gold > 10 && Math.abs(G.pl[0].res.gold + G.pl[1].res.gold - 100) < 1e-6'), 'Braqueur : l’or volé passe d’un camp à l’autre');
run('god("nitro"); var e = dummy(6, "archer"), u = squad("anitro", 0, 1, 18, 23)[0]; cmdMove([u], 32 * T, 23.6 * T); go(6);');
ok(run('e.some(v => v.hp < v.mhp - 20)'), 'Nitro au volant écrase ce qu’il traverse');
run('god("odin"); var e = squad("archer", 1, 3, 23, 23), u = squad("aodin", 0, 1, 21, 23)[0]; cmdMove([u], 26 * T, 23 * T, true); go(8, () => e.every(v => v.dead));');
ok(run('G.units.some(v => !v.dead && v.o === 0 && v.t === "einherjar")'), 'Odin sur Sleipnir relève l’ennemi abattu');
// Pouvoirs ultimes
run('god("zeus"); var e = dummy(6), z0 = castPower(0, "storm", 17 * T, 23 * T), x0 = G.zones[0].x; go(6);');
ok(run('z0 && G.zones[0].x > x0 + 3 * T && e.reduce((n, u) => n + u.mhp - u.hp, 0) > 100') && run('go(10); G.zones.length') === 0, 'Nuée d’orage : elle poursuit l’ennemi, le foudroie, puis se dissipe');
run('god("odin"); var m = squad("hoplite", 0, 34, 8, 30), v = squad("villager", 0, 2, 8, 28), e = squad("hoplite", 1, 3, 30, 11); tick(0.05); G.ex.fill(0); var no = castPower(0, "bifrost", 30 * T, 10 * T); G.ex.fill(1); var foi = G.pl[0].res.foi, yes = castPower(0, "bifrost", 30 * T, 10 * T, m.slice(0, 5).concat(v).map(u => u.id));');
ok(run('!no && foi === 300 && yes && m.filter(u => Math.hypot(u.x - 30 * T, u.y - 10 * T) < 5 * T).length === 5 && v.every(u => u.x < 12 * T) && e.every(u => u.frozen > G.time)'), 'Bifröst : transporte les soldats choisis, pas les citoyens, et seulement vers un lieu exploré');
run('G.pl[0].cd = {}; G.pl[0].res.foi = 300; castPower(0, "bifrost", 30 * T, 36 * T);');
ok(run('m.filter(u => Math.hypot(u.x - 30 * T, u.y - 36 * T) < 7 * T).length') === 30, 'Bifröst sans sélection : toute l’armée, 30 soldats au plus');
run('god("ra"); var tw = makeBuilding("tower", 1, 24, 24, true), t1 = makeBuilding("temple", 1, 40, 6, true), u = squad("hoplite", 0, 2, 20, 23); u.forEach(x => { x.hp = x.mhp = 1e6; x.frozen = 1e9; }); go(4); var hit0 = u[0].mhp * 2 - u[0].hp - u[1].hp; castPower(0, "eclipse", 0, 0); go(2); var h = u[0].hp + u[1].hp, f = G.pl[1].res.foi = 10; go(10); var held = u[0].hp + u[1].hp >= h && G.pl[1].res.foi === f && G.pl[0].zen; go(10);');
ok(run('hit0 > 0 && held && G.pl[1].res.foi > 10'), 'Éclipse : tours et temples ennemis à l’arrêt pendant 18 s, zénith pour les siens');
run('god("nitro"); castPower(0, "airdrop", 24 * T, 24 * T); go(1); var n0 = G.units.length; go(4);');
ok(run('n0 === 0 && G.units.filter(u => u.t === "tank").length === 1 && G.units.filter(u => u.t === "peltast").length === 3'), 'Parachutage : un char et trois grenadiers se posent');
// En ligne : ce que chacun reçoit
run('arena(true); G.pl[0].patron = "nitro"; G.pl[1].patron = "ra"; for (const p of G.pl) { p.tech.age3 = true; p.res.foi = 300; } makeBuilding("temple", 1, 40, 6, true); tick(0.05); var v0 = netView(), v1 = netView(); netSnapshot(0, v0); netSnapshot(1, v1); kill(squad("cavalier", 1, 1, 8, 24)[0], 0); avatarFx("ara", 1, 40 * T, 8 * T, true); applyCmd(1, ["power", "eclipse", 1, 1, "x"]); tick(0.05); var s0 = JSON.parse(JSON.stringify(netSnapshot(0, v0))), s1 = JSON.parse(JSON.stringify(netSnapshot(1, v1))), nm = s => s.fx.map(f => NET_FX[f[0]]).join();');
ok(run('nm(s0) === "corpse,loot,avatar" && !nm(s1).includes("loot") && nm(s1).includes("avatar") && s0.dn[0] === 8 && s0.ec && s1.ec && s1.zn.join() === "0,1"'), 'en ligne : avatar et éclipse annoncés à tous, butin à son seul propriétaire, zénith et don transmis');

// Charge : 4 camps au plafond de 150
run(`setupGame({ map: 'large', ais: 3, diff: 'hard', patron: 'nitro', seed: 3 }); G.headless = true; G.ai.unshift(aiCreate(G.pl[0]));
  G.starts.forEach(([x, y], o) => { for (let i = 0; i < 140; i++) { const f = nearestFree(clamp(x + (i % 12) - 6, 1, G.W - 2), clamp(y + ((i / 12) | 0) - 6, 1, G.H - 2), 12); const u = makeUnit(['hoplite', 'archer', 'peltast', 'cavalier', 'kera', 'priest', 'catapult'][i % 7], o, f[0] * T + 16, f[1] * T + 16); cmdMove([u], 40 * T, 40 * T, true); } });`);
const t0 = Date.now(); run('var n = G.units.length; go(30)'); const ms = (Date.now() - t0) / 600;
ok(ms < 25, run('n') + ' unités en mêlée : ' + ms.toFixed(1) + ' ms par pas de 50 ms');
console.log(bad ? 'ÉCHEC (' + bad + ')' : 'OK');
process.exit(bad ? 1 : 0);
