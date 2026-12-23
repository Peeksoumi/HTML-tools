// Équilibre des dieux : tournoi entre ordinateurs (difficulté normale, carte moyenne), chaque duel joué autant de fois de chaque côté.
// Usage : node tests/equilibre.js [parties par duel, 4 par défaut] [première graine]
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'src', 'js');
const code = new vm.Script(fs.readdirSync(dir).filter(f => /^0[0-6]-.*\.js$/.test(f)).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'));
const N = +process.argv[2] || 4, S0 = +process.argv[3] || 1, win = {}, played = {}, duels = {};
function play(a, b, seed) {
  const ctx = vm.createContext({ console, Date, btoa, atob, performance }); code.runInContext(ctx);
  return vm.runInContext(`(() => {
    Math.random = mulberry32(${seed} * 131 + 7);
    setupGame({ map: 'medium', ais: 1, diff: 'normal', seed: ${seed} * 17, patron: '${a}', players: ['${a}', '${b}'].map((p, i) => ({ name: p, patron: p, ai: true, team: i })) });
    G.headless = true; G.ai = G.pl.map(p => aiCreate(p));
    // vainqueur : celui qui rase l'autre, ou qui reste trois fois plus fort pendant une minute
    let lead = 0, since = 0;
    while (!G.over && G.time < 2700) {
      for (let i = 0; i < 200 && !G.over; i++) tick(0.1);
      const v = [0, 0]; for (const u of G.units) if (!u.dead && !U[u.t].summon) v[u.o] += U[u.t].pop; for (const b of G.blds) if (!b.dead && !B[b.t].wall) v[b.o] += b.t === 'city' ? 12 : 2;
      const w = G.time < 700 ? 0 : v[0] > 3 * v[1] ? 1 : v[1] > 3 * v[0] ? 2 : 0; since = w && w === lead ? since + 1 : 0; lead = w; if (since >= 3) return w - 1;
    }
    const d = G.pl.map(p => p.defeated); if (d[0] !== d[1]) return d[0] ? 1 : 0;
    const k = G.pl.map(p => p.stats.kills); return k[0] > k[1] * 1.15 ? 0 : k[1] > k[0] * 1.15 ? 1 : -1;
  })()`, ctx);
}
const gods = vm.runInContext('PATRONS', (() => { const c = vm.createContext({ console, Date, btoa, atob, performance }); code.runInContext(c); return c; })());
for (let i = 0; i < gods.length; i++) for (let j = i + 1; j < gods.length; j++) {
  const r = [0, 0, 0];
  for (let k = 0; k < N; k++) { const flip = k % 2, w = play(flip ? gods[j] : gods[i], flip ? gods[i] : gods[j], (S0 + k) * 10 + i * 4 + j); r[w < 0 ? 2 : flip ? 1 - w : w]++; }
  for (const [g, w] of [[gods[i], r[0]], [gods[j], r[1]]]) { win[g] = (win[g] || 0) + w + r[2] / 2; played[g] = (played[g] || 0) + N; }
  console.log(gods[i] + ' – ' + gods[j] + ' : ' + r[0] + ' – ' + r[1] + (r[2] ? ' (' + r[2] + ' nulles)' : ''));
}
for (const g of gods) console.log(g.padEnd(6), Math.round(100 * win[g] / played[g]) + ' % sur ' + played[g] + ' parties');
