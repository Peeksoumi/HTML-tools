'use strict';
/* Joueur automatique pour les tests : prépare une commande après l'autre, en respectant les mêmes commandes qu'un joueur. */
const fs = require('fs'), path = require('path'), vm = require('vm');
function charger() {
  const x = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'js', '00-moteur.js'), 'utf8') +
    '\n;globalThis.M = { INGR, CAISSES, PLATS, NIVEAUX, COLS, LIGNES, creerMonde, etape, prendre, cible, objetEn, pret, estBol, contenu, lire, bloque, photo, appliquer, avancer, maree, bac, buts, lanternes, distCase, ing };', x);
  return x.M;
}
function robot(M, m, q, pris) {
  const { COLS } = M, j = () => m.joueurs[q];
  const cases = f => m.plan.map((c, i) => f(c, i) ? i : -1).filter(i => i >= 0);
  function chemin(but) {
    const dep = Math.floor(j().y) * COLS + Math.floor(j().x), prec = { [dep]: -1 }, file = [dep];
    while (file.length) {
      const k = file.shift(), x = k % COLS, y = (k / COLS) | 0;
      if (Math.abs(x - but % COLS) + Math.abs(y - ((but / COLS) | 0)) === 1) { const c = []; for (let z = k; z !== -1; z = prec[z]) c.unshift(z); return c; }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const z = (y + b) * COLS + x + a; if (!M.bloque(m, x + a, y + b) && !(z in prec)) { prec[z] = k; file.push(z); } }
    }
    return null;
  }
  const proche = l => { let b = -1, d = 1e9; for (const i of l) { const c = chemin(i); if (c && c.length < d) { d = c.length; b = i; } } return b; };
  let etat = null, attente = 0;
  function aller(i) { // vrai quand la cocotte est devant la case i
    const c = chemin(i), e = j().ent; if (!c) { e.x = e.y = 0; return false; }
    const c0 = c[0], x0 = c0 % COLS + 0.5, y0 = ((c0 / COLS) | 0) + 0.5;
    let tx, ty;
    if (c.length > 1) { tx = c[1] % COLS + 0.5; ty = ((c[1] / COLS) | 0) + 0.5; const dx = tx - x0; if (dx) { if (Math.abs(j().y - y0) > 0.15) { tx = x0; ty = y0; } } else if (Math.abs(j().x - x0) > 0.15) { tx = x0; ty = y0; } }
    else { if (Math.hypot(j().x - x0, j().y - y0) > 0.22) { tx = x0; ty = y0; } else { e.x = (i % COLS + 0.5 - j().x) * 0.01; e.y = 0; e.x = 0; j().fx = i % COLS + 0.5 - x0; j().fy = ((i / COLS) | 0) + 0.5 - y0; return true; } }
    const l = Math.hypot(tx - j().x, ty - j().y) || 1; e.x = (tx - j().x) / l; e.y = (ty - j().y) / l; return false;
  }
  const faire = i => { if (aller(i)) { M.prendre(m, q, i); return true; } return false; };
  const libre = c => cases((k, i) => k === c && !m.obj[i] && !pris.has(i));
  return function penser() {
    const e = j().ent; e.b = 0; e.g = undefined; e.x = e.y = 0;
    const deb = cases((c, i) => m.feux[i] && m.feux[i].e === 2);
    if (deb.length && !j().main) { const i = proche(deb); if (i >= 0) { if (aller(i)) { e.b = 1; e.g = i; } return; } }
    if (!etat) {
      const b = m.barques.filter(z => z.p && z.p.e === 0 && !pris.has('b' + z.p.id)).sort((a, c) => a.p.t - c.p.t)[0];
      if (!b) return;
      pris.add('b' + b.p.id);
      const l = M.PLATS[b.p.r].i;
      etat = { b, id: b.p.id, r: b.p.r, crus: l.filter(k => M.INGR[k].f).concat(l.filter(k => !M.INGR[k].f)), feux: [], bol: -1, pas: 'cru' };
    }
    const s = etat;
    if (s.pas === 'cru') {
      const k = s.crus[0];
      if (!k) { s.pas = 'feu'; return; }
      const d = M.INGR[k];
      if (!d.f && s.bol < 0) { // d'abord un bol sur un comptoir
        if (j().main === 'b:') { if (s.vise == null) s.vise = proche(libre('=')); if (faire(s.vise)) { if (!j().main) { s.bol = s.vise; pris.add(s.bol); } s.vise = null; } }
        else if (!j().main) faire(proche(cases(c => c === 'A')));
        return;
      }
      if (!j().main && s.coupe == null) { faire(proche(cases(c => M.CAISSES[c] === k))); return; }
      if (d.c && (s.coupe != null || M.lire(j().main).s === 0)) {
        if (s.coupe == null) { const i = proche(libre('D')); if (i < 0) return; if (faire(i) && !j().main) { s.coupe = i; pris.add(i); } return; }
        const o = m.obj[s.coupe];
        if (o && M.lire(o).s === 0) { if (aller(s.coupe)) { e.b = 1; e.g = s.coupe; } return; }
        if (faire(s.coupe) && j().main) { pris.delete(s.coupe); s.coupe = null; }
        return;
      }
      if (d.f) { const i = proche(cases((c, z) => c === d.f && !m.feux[z].k && m.feux[z].e === 0)); if (i < 0) return; if (faire(i) && !j().main) { s.feux.push(i); s.crus.shift(); } return; }
      if (faire(s.bol) && !j().main) s.crus.shift();
      return;
    }
    if (s.pas === 'feu') {
      if (!j().main) { faire(s.bol >= 0 ? s.bol : proche(cases(c => c === 'A'))); if (j().main) { pris.delete(s.bol); s.bol = -1; } return; }
      if (!s.feux.length) { s.pas = 'sert'; return; }
      const f = m.feux[s.feux[0]];
      if (!f.k) { s.feux.shift(); s.rate = true; return; }
      if (aller(s.feux[0]) && f.e === 1) { const n = M.contenu(j().main).length; M.prendre(m, q, s.feux[0]); if (M.contenu(j().main).length > n) s.feux.shift(); }
      return;
    }
    const cibleB = s.b.p && s.b.p.id === s.id && s.b.p.e === 0 ? s.b : m.barques.find(z => z.p && z.p.e === 0 && z.p.r === s.r);
    if (cibleB && !s.rate) { if (faire(cibleB.i) && !j().main) etat = null; return; }
    if (!j().main) { etat = null; return; }
    faire(proche(cases(c => j().main === 'b:' ? c === 'A' : c === 'C')));
  };
}
function partie(M, niveau, n, graine, dt, chaque) {
  const m = M.creerMonde(niveau, n, graine), pris = new Set(), rob = m.joueurs.map((_, q) => robot(M, m, q, pris));
  while (!m.fini) { rob.forEach(f => f()); M.etape(m, dt || 1 / 30); if (chaque) chaque(m); m.ev.length = 0; }
  return m;
}
module.exports = { charger, robot, partie };
