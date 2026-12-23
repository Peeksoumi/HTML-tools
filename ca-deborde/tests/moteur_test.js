'use strict';
/* Règles du moteur, sans navigateur. Usage : node tests/moteur_test.js */
const assert = require('assert'), R = require('./robot.js'), M = R.charger();
const ok = t => console.log('ok', t);
const case_ = (m, c, k = 0) => m.plan.map((x, i) => x === c ? i : -1).filter(i => i >= 0)[k];
/* place la cocotte q sur une case libre voisine de la case i, tournée vers elle */
function devant(m, q, i) { const x = i % 11, y = (i / 11) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!M.bloque(m, x + a, y + b)) { Object.assign(m.joueurs[q], { x: x + a + 0.5, y: y + b + 0.5, fx: -a, fy: -b }); return i; } throw new Error('case enfermée ' + i); }
const prendre = (m, i, q = 0) => { devant(m, q, i); assert.strictEqual(M.cible(m, m.joueurs[q]), i, 'cible'); M.prendre(m, q, i); return m.joueurs[q].main; };
const pas = (m, s) => { for (let k = 0; k < s * 30; k++) M.etape(m, 1 / 30); };

M.NIVEAUX.forEach((lv, l) => { // plans : dimensions, départs, et tout ce que demandent les plats est accessible
  assert(lv.plan.length === 8 && lv.plan.every(r => r.length === 11), lv.n); const m = M.creerMonde(l, 1, 1); M.etape(m, 0.01); const c = new Set(m.plan);
  for (const p of lv.plats) for (const k of M.PLATS[p].i) { const g = M.INGR[k]; assert([...c].some(x => M.CAISSES[x] === k), lv.n + ' sans ' + k); if (g.c) assert(c.has('D')); if (g.f) assert(c.has(g.f), lv.n + ' sans ' + g.f); }
  assert(c.has('A') && c.has('C')); m.plan.forEach((x, i) => { if (!'=.~w_<>u'.includes(x)) devant(m, 0, i); });
}); ok('plans des cuisines');

{ // salade complète, à la main
  const m = M.creerMonde(0, 1, 5); m.prochaine = 1e9; const D = case_(m, 'D'), A = case_(m, 'A'), T = 11 * 3 + 4, Q = m.barques[0];
  assert.strictEqual(prendre(m, A), 'b:'); assert.strictEqual(prendre(m, T), null); assert.strictEqual(m.obj[T], 'b:');
  assert.strictEqual(prendre(m, case_(m, 'a')), 'i:mache:0'); assert.strictEqual(prendre(m, T), 'i:mache:0', 'un ingrédient cru est refusé dans le bol');
  for (const k of ['a', 'r']) {
    if (!m.joueurs[0].main) prendre(m, case_(m, k)); assert.strictEqual(prendre(m, D), null); m.joueurs[0].ent.b = 1; pas(m, 0.8); assert(m.prog[D] > 0.3 && m.prog[D] < 0.7); pas(m, 1.1); m.joueurs[0].ent.b = 0;
    assert(M.pret(prendre(m, D))); assert.strictEqual(prendre(m, T), null);
  }
  assert.strictEqual(prendre(m, T), 'b:mache,radis'); Q.p = { r: 'verger', t: 40, T: 40, o: 0, e: 0, a: m.t, id: 1 };
  assert(prendre(m, Q.i), 'mauvaise commande refusée'); assert.strictEqual(m.ecus, 0); Q.p.r = 'salade'; assert.strictEqual(prendre(m, Q.i), null); assert(m.ecus >= 18 && m.servis === 1); ok('salade : couper, dresser, servir');
}
{ // cuisson puis débordement, arrêt, éponge
  const m = M.creerMonde(2, 1, 5); m.prochaine = 1e9; const B = case_(m, 'B'); prendre(m, case_(m, 's')); assert.strictEqual(prendre(m, B), null); pas(m, 5); assert.strictEqual(m.feux[B].e, 0); pas(m, 1.5); assert.strictEqual(m.feux[B].e, 1);
  pas(m, 10); assert.strictEqual(m.feux[B].e, 2); assert(Object.keys(m.mousse).length >= 2); pas(m, 40); assert(Object.keys(m.mousse).length <= 10, 'mousse bornée');
  devant(m, 0, B); m.joueurs[0].ent.b = 1; pas(m, 1.1); assert.strictEqual(m.feux[B].e, 0); const n = Object.keys(m.mousse).length; pas(m, 1); assert(Object.keys(m.mousse).length < n); ok('cuisson, débordement, éponge');
}
{ // marée : ralentit, pousse, emporte ce qui est sur les comptoirs bas, lave la mousse
  const m = M.creerMonde(4, 1, 5); m.prochaine = 1e9; const u = case_(m, 'u'), z = case_(m, '~'); m.obj[u] = 'i:mache:1'; m.mousse[z] = 1; pas(m, 14.5); assert(m.obj[u] && m.mousse[z] && !M.maree(m).haute); pas(m, 1); assert(M.maree(m).haute && !m.obj[u] && !m.mousse[z]);
  const j = m.joueurs[0]; Object.assign(j, { x: 5.5, y: 1.5 }); const y = j.y; pas(m, 0.5); assert(j.y > y + 0.5, 'courant'); ok('marée');
}
{ // bac : charge à gauche, décharge à droite ; passerelle si une rive est vide
  const m = M.creerMonde(3, 2, 5); m.prochaine = 1e9; const g = case_(m, '<'), d = case_(m, '>'); m.joueurs[0].main = 'i:herbes:1'; assert.strictEqual(prendre(m, g), null); assert(!m.pont); pas(m, 6); assert.strictEqual(prendre(m, d, 1), null, 'bac en route'); pas(m, 2); assert.strictEqual(prendre(m, d, 1), 'i:herbes:1');
  Object.assign(m.joueurs[0], { x: 1.5, y: 1.5 }); pas(m, 0.1); assert(!m.pont); m.joueurs[1].on = false; pas(m, 0.1); assert(m.pont); ok('bac et passerelle');
}
{ // un client oublié repart et coûte des écus ; commandes hors de portée refusées
  const m = M.creerMonde(0, 1, 9); m.ecus = 20; pas(m, 100); assert(m.partis >= 1 && m.ecus < 20 && m.serie === 0); Object.assign(m.joueurs[0], { x: 1.5, y: 1.5 }); M.prendre(m, 0, case_(m, 'a')); M.prendre(m, 0, 9999); assert.strictEqual(m.joueurs[0].main, null); ok('client parti, portée vérifiée');
}
{ // l'état transmis redonne le même monde
  const m = M.creerMonde(4, 3, 77), c = M.creerMonde(4, 3, 1), pris = new Set(), rob = m.joueurs.map((_, q) => R.robot(M, m, q, pris)); let max = 0;
  while (!m.fini) { rob.forEach(f => f()); M.etape(m, 1 / 30); for (const j of m.joueurs) assert(!M.bloque(m, Math.floor(j.x), Math.floor(j.y)), 'cocotte dans un meuble'); m.ev.length = 0; const s = JSON.stringify(M.photo(m)); max = Math.max(max, s.length); M.appliquer(c, JSON.parse(s)); assert.strictEqual(JSON.stringify(c.obj), JSON.stringify(m.obj)); assert.strictEqual(JSON.stringify(c.bac), JSON.stringify(m.bac)); }
  assert(max < 3000, 'état trop lourd : ' + max); ok('état réseau (' + max + ' octets au plus)');
}
for (let l = 0; l < 5; l++) for (const n of l === 3 ? [1] : [1, 2, 4]) { const s = [1, 2, 3, 4].map(g => R.partie(M, l, n, g * 77).ecus), b = M.buts(l, n); console.log('  ', M.NIVEAUX[l].n, n, 'joueur(s) : robots', s.join(' '), '| lanternes à', b.join(' ')); if (l < 4) assert(Math.max(...s) >= b[0], 'première lanterne hors de portée'); }
ok('parties jouées par des robots');
