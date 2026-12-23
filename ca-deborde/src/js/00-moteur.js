/* ===== Moteur du jeu (sans DOM) : utilisé par la page en solo et par server/server.js en ligne ===== */
const VERSION_JEU = 1;
const COLS = 11, LIGNES = 8, RAYON = 0.32, VITESSE = 3.9;

/* Ingrédients : c = se coupe, f = poste de cuisson (M marmite, B billig, P plancha), d = durée de cuisson en secondes */
const INGR = {
  mache:    { n: 'mâche', c: 1 },
  radis:    { n: 'radis', c: 1 },
  pomme:    { n: 'pomme', c: 1 },
  herbes:   { n: 'herbes', c: 1 },
  moules:   { n: 'moules', f: 'M', d: 8 },
  sarrasin: { n: 'pâte de sarrasin', f: 'B', d: 6 },
  oeuf:     { n: 'œuf', f: 'P', d: 5 },
  champi:   { n: 'champignon', c: 1, f: 'P', d: 6 },
  sandre:   { n: 'sandre', c: 1, f: 'P', d: 7 },
};
const CAISSES = { a: 'mache', r: 'radis', p: 'pomme', h: 'herbes', m: 'moules', s: 'sarrasin', o: 'oeuf', c: 'champi', f: 'sandre' };
const PLATS = {
  salade:  { n: 'Salade du maraîcher', i: ['mache', 'radis'] },
  verger:  { n: 'Salade du verger', i: ['mache', 'radis', 'pomme'] },
  moules:  { n: 'Moules aux herbes', i: ['moules', 'herbes'] },
  sandre:  { n: 'Sandre du passeur', i: ['sandre', 'herbes'] },
  galette: { n: 'Galette à l’œuf', i: ['sarrasin', 'oeuf'] },
  foret:   { n: 'Galette forestière', i: ['sarrasin', 'oeuf', 'champi'] },
  pommes:  { n: 'Galette aux pommes', i: ['sarrasin', 'pomme'] },
};

/* Plan : . sol, = comptoir, ~ cale inondée à marée haute, u comptoir bas (la marée emporte ce qui y reste), D planche,
   M B P cuissons, A bols, C compost, Q amarrage, w eau, _ passerelle (ouverte si une rive est vide), < > quais du bac,
   1-4 départs, minuscules = caisses (CAISSES). maree : { p période, h durée haute }. but : écus pour 1, 2, 3 lanternes (2 joueurs). */
const NIVEAUX = [
  { n: 'Le ponton', txt: 'Des salades pour se faire la main.', duree: 150, plats: ['salade', 'salade', 'verger'], but: [80, 160, 240], plan: [
    '=Q===Q===Q=',
    '=.........=',
    '=.1.....2.=',
    'D...===...A',
    'D...===...A',
    '=.3.....4.=',
    '=.........=',
    '=a=r=C=p=D='] },
  { n: 'La cale', txt: 'La marée monte et coupe la cuisine en deux.', duree: 180, plats: ['salade', 'moules', 'moules'], maree: { p: 34, h: 13 }, but: [70, 140, 220], plan: [
    '=Q===Q===Q=',
    'A...~~~...M',
    '=.1.~~~.2.M',
    '=...~~~...=',
    'D...~~~...M',
    'D.3.~~~.4.=',
    '=...~~~...A',
    '=h=a=r=C=m='] },
  { n: 'La crêperie', txt: 'Billig et plancha : gare aux débordements.', duree: 180, plats: ['galette', 'foret', 'pommes'], but: [120, 240, 370], plan: [
    '=Q===Q===Q=',
    'A.........A',
    '=.1.....2.=',
    'B..=DCD=..P',
    'B..=====..P',
    '=.3.....4.=',
    '=.........=',
    '=s=p=s=o=c='] },
  { n: 'Le bac', txt: 'Deux rives, un bac : passez-vous les plats.', duree: 180, plats: ['salade', 'moules', 'sandre'], but: [70, 140, 220], plan: [
    '=Q==www=Q==',
    'a.1.www.2.M',
    'h...www...M',
    'D...<w>...=',
    'D...<w>...P',
    'r.3.www.4.P',
    'f...___...A',
    '=m=C=====A='] },
  { n: 'Grande marée', txt: 'Toute la carte, les pieds dans l’eau.', duree: 210, plats: ['salade', 'moules', 'sandre', 'galette', 'foret'], maree: { p: 28, h: 13 }, but: [80, 160, 250], plan: [
    '=Q===Q===Q=',
    'A...~~~...B',
    '=.1.~~~.2.B',
    'D...~u~...A',
    'D...~u~...P',
    '=.3.~~~.4.P',
    'M...~~~...M',
    '=arhfmCsoc='] },
];

/* Objets en main ou posés : chaînes « i:mache:0 » (0 cru, 1 coupé, 2 cuit) ou « b:mache,radis » (bol et contenu) */
const ing = (k, s) => 'i:' + k + ':' + s;
const estBol = o => !!o && o[0] === 'b';
const contenu = o => o.length > 2 ? o.slice(2).split(',') : [];
function lire(o) { const x = o.split(':'); return { k: x[1], s: +x[2] }; }
function pret(o) { if (!o || estBol(o)) return false; const x = lire(o), d = INGR[x.k]; return x.s === (d.f ? 2 : d.c ? 1 : 0); }
const aCouper = o => { if (!o || estBol(o)) return false; const x = lire(o); return !!INGR[x.k].c && x.s === 0; };
function vaSur(o, poste) { if (!o || estBol(o)) return false; const x = lire(o), d = INGR[x.k]; return d.f === poste && x.s === (d.c ? 1 : 0); }
const memes = (a, b) => a.length === b.length && a.slice().sort().join() === b.slice().sort().join();
function possible(m, liste) { // le bol peut-il encore devenir un plat du niveau ?
  return m.lv.plats.some(p => { const r = PLATS[p].i.slice(); return liste.every(k => { const j = r.indexOf(k); if (j < 0) return false; r.splice(j, 1); return true; }); });
}

const sigle = (m, x, y) => x < 0 || y < 0 || x >= COLS || y >= LIGNES ? 'w' : m.plan[y * COLS + x];
function hasard(m) { m.rs = (m.rs + 0x6D2B79F5) | 0; let t = Math.imul(m.rs ^ (m.rs >>> 15), 1 | m.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

/* Marée : hauteur 0 à 1 et secondes avant le prochain changement, déduites de l'horloge */
function maree(m, t) {
  const d = m.lv.maree; if (!d) return { h: 0, haute: false, avant: 0, alerte: false };
  if (t == null) t = m.t;
  const c = t % d.p, monte = d.p - d.h; // basse, puis haute en fin de période
  let h = 0;
  if (c >= monte - 1.5 && c < monte + 1.5) h = (c - monte + 1.5) / 3;
  else if (c >= monte + 1.5 && c < d.p - 1.5) h = 1;
  else if (c >= d.p - 1.5) h = 0.5 + (d.p - c) / 3;
  else if (c < 1.5 && t >= d.p) h = 0.5 - c / 3;
  const haute = c >= monte;
  return { h, haute, avant: haute ? d.p - c : monte - c, alerte: !haute && monte - c < 4 };
}
/* Bac : 5 s à quai de chaque côté, 2,5 s de traversée. rive 0 gauche, 1 droite, -1 en route ; x position 0 à 1 */
function bac(t) {
  const c = t % 15;
  if (c < 5) return { rive: 0, x: 0 };
  if (c < 7.5) return { rive: -1, x: lisse((c - 5) / 2.5) };
  if (c < 12.5) return { rive: 1, x: 1 };
  return { rive: -1, x: 1 - lisse((c - 12.5) / 2.5) };
}
const lisse = x => x * x * (3 - 2 * x);

function creerMonde(niveau, n, graine) {
  const lv = NIVEAUX[niveau], plan = [], dep = [];
  lv.plan.forEach((l, y) => [...l].forEach((c, x) => { if (c >= '1' && c <= '4') { dep[+c - 1] = [x + 0.5, y + 0.5]; c = '.'; } plan.push(c); }));
  const m = {
    niveau, lv, plan, n, t: 0, duree: lv.duree, ecus: 0, serie: 0, servis: 0, partis: 0, rs: graine | 0, fini: false, pont: false,
    obj: new Array(COLS * LIGNES).fill(null), prog: {}, feux: {}, mousse: {}, bac: [null, null], ev: [], barques: [], prochaine: 1.2, nb: 0,
    joueurs: [], marHaute: false,
  };
  plan.forEach((c, i) => { if ('MBP'.includes(c)) m.feux[i] = { k: null, t: 0, e: 0, g: 0, r: 0 }; if (c === 'Q') m.barques.push({ i, p: null }); });
  for (let j = 0; j < n; j++) m.joueurs.push({ x: dep[j][0], y: dep[j][1], fx: 0, fy: 1, main: null, on: true, agit: -1, va: 0, ent: { x: 0, y: 0, b: 0 } });
  return m;
}

/* ---------- Déplacement (même calcul dans la page, pour l'anticipation, et sur le serveur) ---------- */
function bloque(m, x, y) { const c = sigle(m, x, y); return !(c === '.' || c === '~' || (c === '_' && m.pont)); }
function avancer(m, j, dx, dy, dt) {
  const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  if (l > 0.15) { const q = Math.hypot(dx, dy); j.fx = dx / q; j.fy = dy / q; } else { dx = dy = 0; }
  j.va = Math.min(1, Math.hypot(dx, dy));
  const cx = Math.floor(j.x), cy = Math.floor(j.y);
  let v = VITESSE, py = 0;
  if (sigle(m, cx, cy) === '~' && maree(m).haute) { v *= 0.5; py = 1.5; }      // la cocotte flotte : elle rame et le courant l'emporte
  if (m.mousse[cy * COLS + cx]) v *= 0.45;                                      // mousse : on s'englue
  j.x += dx * v * dt; j.y += (dy * v + py) * dt;
  for (let k = 0; k < 2; k++) for (let y = Math.floor(j.y - 0.5); y <= Math.floor(j.y + 0.5); y++) for (let x = Math.floor(j.x - 0.5); x <= Math.floor(j.x + 0.5); x++) {
    if (!bloque(m, x, y)) continue;
    const qx = Math.max(x, Math.min(x + 1, j.x)), qy = Math.max(y, Math.min(y + 1, j.y));
    const ex = j.x - qx, ey = j.y - qy, d = Math.hypot(ex, ey);
    if (d > 0 && d < RAYON) { j.x = qx + ex / d * RAYON; j.y = qy + ey / d * RAYON; }
  }
}

/* ---------- Cible : la case utile la mieux placée devant la cocotte ---------- */
const INERTES = '.~w#_';
function distCase(j, i) {
  const x = i % COLS, y = (i / COLS) | 0;
  return Math.hypot(j.x - Math.max(x, Math.min(x + 1, j.x)), j.y - Math.max(y, Math.min(y + 1, j.y)));
}
function cible(m, j) {
  let best = -1, bs = 0.3; const cx = Math.floor(j.x), cy = Math.floor(j.y);
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (INERTES.includes(sigle(m, x, y))) continue;
    const i = y * COLS + x, d = distCase(j, i); if (d > 0.7) continue;
    const ex = x + 0.5 - j.x, ey = y + 0.5 - j.y, q = Math.hypot(ex, ey) || 1;
    const s = (ex * j.fx + ey * j.fy) / q - d * 0.6;
    if (s > bs) { bs = s; best = i; }
  }
  return best;
}
function cibleMousse(m, j) {
  const a = Math.floor(j.y) * COLS + Math.floor(j.x); if (m.mousse[a]) return a;
  const b = Math.floor(j.y + j.fy * 0.8) * COLS + Math.floor(j.x + j.fx * 0.8); return m.mousse[b] ? b : -1;
}

/* ---------- Objets posés ---------- */
function poseBac(m, i) { // emplacement du bac pour une case de quai, -1 s'il n'est pas là
  const c = m.plan[i], r = bac(m.t); if (r.rive !== (c === '<' ? 0 : 1)) return -1;
  return sigle(m, i % COLS, ((i / COLS) | 0) - 1) === c ? 1 : 0;
}
const estQuai = c => c === '<' || c === '>';
const porteObjet = c => c === '=' || c === 'D' || c === 'u' || estQuai(c);
function objetEn(m, i) { if (estQuai(m.plan[i])) { const s = poseBac(m, i); return s < 0 ? null : m.bac[s]; } return m.obj[i]; }
function poser(m, i, o) { if (estQuai(m.plan[i])) m.bac[poseBac(m, i)] = o; else m.obj[i] = o; delete m.prog[i]; }
function ajouter(m, bol, o) { const l = contenu(bol).concat(lire(o).k); return pret(o) && possible(m, l) ? 'b:' + l.join() : null; }
function dire(m, type, i, qui, x) { m.ev.push([type, i, qui, x == null ? 0 : x]); }

/* Bouton « Prendre / Poser » */
function prendre(m, q, g) {
  const j = m.joueurs[q]; if (g < 0 || g >= m.plan.length || distCase(j, g) > 1.1) return;
  const c = m.plan[g], h = j.main, non = w => dire(m, 'non', g, q, w || 0);
  const ok = (main, type) => { j.main = main; dire(m, type || (main ? 'pris' : 'pose'), g, q); };
  if (CAISSES[c]) { if (!h) return ok(ing(CAISSES[c], 0)); if (h === ing(CAISSES[c], 0)) return ok(null); return non(); }
  if (c === 'A') { if (!h) return ok('b:'); if (h === 'b:') return ok(null); if (pret(h)) { const b = ajouter(m, 'b:', h); if (b) return ok(b); } return non(); }
  if (c === 'C') { if (!h) return; return ok(estBol(h) && h !== 'b:' ? 'b:' : null, 'jete'); }
  if (m.feux[g]) {
    const f = m.feux[g];
    if (f.e === 1) {
      const o = ing(f.k, 2);
      if (!h) { f.k = null; f.e = 0; return ok(o); }
      if (estBol(h)) { const b = ajouter(m, h, o); if (b) { f.k = null; f.e = 0; return ok(b); } return non('bol'); }
      return non();
    }
    if (!f.k && f.e === 0 && vaSur(h, c)) { f.k = lire(h).k; f.t = 0; return ok(null, 'cuit'); }
    return non(f.e === 2 ? 'eponge' : aCouper(h) && INGR[lire(h).k].f === c ? 'couper' : 0);
  }
  if (c === 'Q') {
    const b = m.barques.find(x => x.i === g).p; if (!estBol(h) || !b || b.e !== 0) return non();
    if (!memes(contenu(h), PLATS[b.r].i)) return non(h === 'b:' ? 'vide' : 'commande');
    const cuits = PLATS[b.r].i.filter(k => INGR[k].f).length, f = b.t / b.T;
    const gain = 8 + 5 * PLATS[b.r].i.length + 4 * cuits + Math.round(8 * f) + Math.min(6, m.serie);
    m.ecus += gain; m.serie++; m.servis++; b.e = 1; b.t = 0; m.prochaine = Math.min(m.prochaine, 4);
    j.main = null; return dire(m, 'servi', g, q, gain);
  }
  if (porteObjet(c)) {
    if (estQuai(c) && poseBac(m, g) < 0) return non('bac');
    const o = objetEn(m, g);
    if (!h) { if (!o) return; poser(m, g, null); return ok(o); }
    if (!o) { poser(m, g, h); return ok(null); }
    if (estBol(o) && !estBol(h)) { const b = ajouter(m, o, h); if (b) { poser(m, g, b); return ok(null, 'dresse'); } return non(pret(h) ? 'bol' : 'cru'); }
    if (estBol(h) && !estBol(o)) { const b = ajouter(m, h, o); if (b) { poser(m, g, null); return ok(b, 'dresse'); } return non(pret(o) ? 'bol' : 'cru'); }
    return non();
  }
}
/* Bouton « Agir », maintenu : couper, arrêter un débordement, éponger */
function agir(m, q, g, dt) {
  const j = m.joueurs[q]; j.agit = -1;
  if (g >= 0 && g < m.plan.length && distCase(j, g) <= 1.1) {
    const f = m.feux[g];
    if (f && f.e === 2) { j.agit = g; f.r += dt / 0.9; if (f.r >= 1) { f.e = 0; f.k = null; f.r = 0; dire(m, 'eteint', g, q); } return; }
    if (m.plan[g] === 'D' && aCouper(m.obj[g])) {
      j.agit = g; m.prog[g] = (m.prog[g] || 0) + dt / 1.7;
      if (m.prog[g] >= 1) { delete m.prog[g]; m.obj[g] = ing(lire(m.obj[g]).k, 1); dire(m, 'coupe', g, q); }
      return;
    }
  }
  const e = cibleMousse(m, j);
  if (e >= 0) { j.agit = e; m.mousse[e] -= dt / 0.7; if (m.mousse[e] <= 0) { delete m.mousse[e]; dire(m, 'eponge', e, q); } }
}

/* Mousse : gagne la case de sol libre la plus proche du poste */
function mousser(m, i) {
  const file = [i], vu = new Set(file);
  while (file.length) {
    const k = file.shift(), x = k % COLS, y = (k / COLS) | 0;
    if (k !== i && !m.mousse[k]) { m.mousse[k] = 1; dire(m, 'mousse', k, -1); return; }
    const v = [[1, 0], [-1, 0], [0, 1], [0, -1]]; if (hasard(m) < 0.5) v.reverse();
    for (const [a, b] of v) { const z = (y + b) * COLS + x + a; if (!bloque(m, x + a, y + b) && !vu.has(z)) { vu.add(z); file.push(z); } }
  }
}
const GRACE = 10; // secondes entre « cuit » et « ça déborde »

/* Une étape de simulation. Chaque joueur porte ent = { x, y, b } (direction, bouton Agir) et file = [cases visées par « Prendre »] */
function etape(m, dt) {
  if (m.fini) return;
  m.t += dt;
  const ma = maree(m);
  if (ma.haute !== m.marHaute) {
    m.marHaute = ma.haute; dire(m, ma.haute ? 'haute' : 'basse', -1, -1);
    if (ma.haute) m.plan.forEach((c, i) => { if (c === '~') delete m.mousse[i]; if (c === 'u' && m.obj[i]) { m.obj[i] = null; dire(m, 'emporte', i, -1); } });
  }
  if (!m.pont && m.plan.includes('_')) { const r = m.joueurs.filter(j => j.on).map(j => j.x < COLS / 2); if (r.length && r.every(z => z === r[0])) m.pont = true; }
  m.joueurs.forEach((j, q) => {
    const e = j.ent; avancer(m, j, j.on ? e.x : 0, j.on ? e.y : 0, dt);
    if (j.on && e.b) agir(m, q, e.g == null ? cible(m, j) : e.g, dt); else j.agit = -1;
  });
  for (let a = 0; a < m.joueurs.length; a++) for (let b = a + 1; b < m.joueurs.length; b++) { // deux cocottes se repoussent doucement
    const p = m.joueurs[a], q = m.joueurs[b], ex = q.x - p.x, ey = q.y - p.y, d = Math.hypot(ex, ey);
    if (d >= 0.6) continue;
    const f = (0.6 - d) * 0.25, ux = d ? ex / d : 1, uy = d ? ey / d : 0, g = p.va + q.va > 0 ? 0.7 : 0; // g : chacune glisse sur sa droite, pour se croiser sans se bloquer
    for (const [j, s] of [[p, -1], [q, 1]]) { j.x += (ux - uy * g) * f * s; j.y += (uy + ux * g) * f * s; const v = j.va; avancer(m, j, 0, 0, 0); j.va = v; }
  }
  for (const i in m.feux) {
    const f = m.feux[i];
    if (f.k && f.e === 0) { f.t += dt; if (f.t >= INGR[f.k].d) { f.e = 1; f.t = 0; dire(m, 'cuitfini', +i, -1); } }
    else if (f.e === 1) { f.t += dt; if (f.t >= GRACE) { f.e = 2; f.k = null; f.t = 0; f.g = 0; f.r = 0; dire(m, 'deborde', +i, -1); mousser(m, +i); mousser(m, +i); } }
    else if (f.e === 2) { f.t += dt; if (f.t > 2.6 && f.g < 8) { f.t = 0; f.g++; mousser(m, +i); } }
  }
  /* Barques : e 0 à quai, 1 repart servie, 2 repart fâchée */
  for (const q of m.barques) {
    const b = q.p; if (!b) continue;
    if (b.e === 0) { b.t -= dt; if (b.t <= 0) { b.e = 2; b.t = 0; m.serie = 0; m.partis++; const p = Math.min(m.ecus, 8); m.ecus -= p; dire(m, 'parti', q.i, -1, p); } }
    else { b.t += dt; if (b.t > 1.6) q.p = null; }
  }
  m.prochaine -= dt;
  const attente = m.barques.filter(q => q.p && q.p.e === 0).length;
  if (!attente && m.prochaine > 2) m.prochaine = 2;
  if (m.prochaine <= 0 && m.duree - m.t > 14) {
    const libres = m.barques.filter(q => !q.p);
    if (libres.length) {
      const q = libres[Math.floor(hasard(m) * libres.length)], r = m.lv.plats[Math.floor(hasard(m) * m.lv.plats.length)], l = PLATS[r].i;
      const T = (34 + 9 * l.length + 6 * l.filter(k => INGR[k].f).length) * [1.5, 1.2, 1.08, 1][m.n - 1];
      q.p = { r, t: T, T, o: Math.floor(hasard(m) * 3), e: 0, a: m.t, id: ++m.nb };
      dire(m, 'accoste', q.i, -1);
      m.prochaine = [19, 12.5, 9.5, 8][m.n - 1];
    } else m.prochaine = 1;
  }
  if (m.t >= m.duree) { m.t = m.duree; m.fini = true; dire(m, 'fin', -1, -1); }
}

/* Objectifs selon le nombre de joueurs */
function buts(niveau, n) { const k = [0.62, 1, 1.3, 1.5][n - 1]; return NIVEAUX[niveau].but.map(b => Math.round(b * k / 5) * 5); }
function lanternes(niveau, n, ecus) { return buts(niveau, n).filter(b => ecus >= b).length; }

/* ---------- État envoyé aux navigateurs, et sa lecture ---------- */
const r2 = v => Math.round(v * 100) / 100;
function photo(m) {
  return {
    t: 's', h: r2(m.t), e: [m.ecus, m.serie, m.servis, m.partis], p: m.pont ? 1 : 0,
    j: m.joueurs.map(j => [r2(j.x), r2(j.y), r2(j.fx), r2(j.fy), j.main, j.agit, r2(j.va), j.on ? 1 : 0, j.seq || 0]),
    o: m.obj.map((o, i) => o ? [i, o] : 0).filter(Boolean), c: Object.keys(m.prog).map(i => [+i, r2(m.prog[i])]),
    f: Object.keys(m.feux).filter(i => m.feux[i].k || m.feux[i].e).map(i => { const f = m.feux[i]; return [+i, f.k, r2(f.t), f.e, r2(f.r)]; }),
    m: Object.keys(m.mousse).map(i => [+i, r2(m.mousse[i])]), b: m.barques.map(q => q.p ? [q.p.r, r2(q.p.t), r2(q.p.T), q.p.o, q.p.e, r2(q.p.a), q.p.id] : 0),
    k: m.bac, z: m.fini ? 1 : 0,
  };
}
function appliquer(m, s) {
  m.t = s.h; [m.ecus, m.serie, m.servis, m.partis] = s.e; m.pont = !!s.p; m.bac = s.k; m.fini = !!s.z;
  s.j.forEach((a, q) => { const j = m.joueurs[q]; [j.sx, j.sy, j.sfx, j.sfy, j.main, j.agit, j.sva] = a; j.on = !!a[7]; j.seq = a[8]; });
  m.obj.fill(null); for (const [i, o] of s.o) m.obj[i] = o;
  m.prog = {}; for (const [i, v] of s.c) m.prog[i] = v;
  for (const i in m.feux) Object.assign(m.feux[i], { k: null, t: 0, e: 0, r: 0 });
  for (const [i, k, t, e, r] of s.f) Object.assign(m.feux[i], { k, t, e, r });
  m.mousse = {}; for (const [i, v] of s.m) m.mousse[i] = v;
  s.b.forEach((b, q) => { m.barques[q].p = b ? { r: b[0], t: b[1], T: b[2], o: b[3], e: b[4], a: b[5], id: b[6] } : null; });
}
