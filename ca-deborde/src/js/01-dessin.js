/* ===== Dessins : tout est tracé par le code, en unités de case (1 = une case), contour sombre et aplats ===== */
const ENCRE = '#0e2730';
const EMAIL = [ // les quatre cocottes : couleur, ombre, reflet, bouton de couvercle
  { n: 'Safran', c: '#f4b02a', o: '#c67f12', r: '#ffd97a', b: 'boule' },
  { n: 'Garance', c: '#dd4433', o: '#a52a22', r: '#ff8b73', b: 'anneau' },
  { n: 'Faïence', c: '#3a82d6', o: '#2459a0', r: '#8fc0f7', b: 'bouchon' },
  { n: 'Mousse', c: '#3f9d62', o: '#276d44', r: '#8bd6a2', b: 'feuille' },
];
function trait(g, w, c) { g.lineWidth = w || 0.05; g.strokeStyle = c || ENCRE; g.lineJoin = g.lineCap = 'round'; g.stroke(); }
function plein(g, c, w) { g.fillStyle = c; g.fill(); if (w !== 0) trait(g, w); }
function rond(g, x, y, r, r2) { g.beginPath(); g.ellipse(x, y, r, r2 == null ? r : r2, 0, 0, 7); }
function pave(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r == null ? 0.08 : r); }
function poly(g, p) { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }

const DESS = {
  mache: [g => { // rosette de feuilles
    for (let k = 0; k < 7; k++) { g.save(); g.rotate(k * 0.9); g.beginPath(); g.moveTo(0, 0.02); g.bezierCurveTo(-0.17, -0.12, -0.15, -0.4, 0, -0.42); g.bezierCurveTo(0.15, -0.4, 0.17, -0.12, 0, 0.02); plein(g, k % 2 ? '#7cbf4b' : '#5fa63a', 0.035); g.beginPath(); g.moveTo(0, -0.05); g.lineTo(0, -0.3); trait(g, 0.025, '#c5e88f'); g.restore(); }
    rond(g, 0, 0, 0.08); plein(g, '#d6f0a0', 0.03);
  }, g => {
    [[-.2, .1, .3], [.18, .12, -.4], [0, .16, 1.2], [-.1, -.06, -.7], [.14, -.08, .8], [.02, .02, 2]].forEach(([x, y, a], k) => { g.save(); g.translate(x, y); g.rotate(a); rond(g, 0, 0, 0.2, 0.09); plein(g, k % 2 ? '#8fd05a' : '#66ad3f', 0.035); g.restore(); });
  }],
  radis: [g => {
    g.save(); g.translate(0, -0.12); for (const a of [-0.6, 0, 0.6]) { g.save(); g.rotate(a); rond(g, 0, -0.2, 0.08, 0.18); plein(g, '#5fa63a', 0.035); g.restore(); } g.restore();
    g.beginPath(); g.moveTo(0, 0.45); g.quadraticCurveTo(0.03, 0.34, 0.12, 0.28); g.bezierCurveTo(0.34, 0.14, 0.24, -0.16, 0, -0.14); g.bezierCurveTo(-0.24, -0.16, -0.34, 0.14, -0.12, 0.28); g.quadraticCurveTo(-0.03, 0.34, 0, 0.45); plein(g, '#e2407a');
    g.beginPath(); g.moveTo(-0.12, 0.27); g.quadraticCurveTo(0, 0.33, 0.12, 0.27); g.quadraticCurveTo(0.03, 0.34, 0, 0.45); g.quadraticCurveTo(-0.03, 0.34, -0.12, 0.27); g.fillStyle = '#fff'; g.fill();
    rond(g, -0.1, 0.02, 0.045, 0.07); g.fillStyle = '#ffb3cc'; g.fill();
  }, g => { [[-.17, .1], [.17, .12], [0, -.12]].forEach(([x, y]) => { rond(g, x, y, 0.17, 0.15); plein(g, '#fff'); rond(g, x, y, 0.145, 0.125); trait(g, 0.045, '#e2407a'); }); }],
  pomme: [g => {
    g.beginPath(); g.moveTo(0, -0.18); g.bezierCurveTo(0.42, -0.36, 0.46, 0.3, 0.12, 0.38); g.quadraticCurveTo(0, 0.33, -0.12, 0.38); g.bezierCurveTo(-0.46, 0.3, -0.42, -0.36, 0, -0.18); plein(g, '#f0c93a');
    g.beginPath(); g.ellipse(0.17, 0.05, 0.12, 0.2, 0.2, 0, 7); g.fillStyle = 'rgba(224,84,44,.55)'; g.fill();
    g.beginPath(); g.moveTo(0, -0.17); g.lineTo(0.05, -0.36); trait(g, 0.055, '#6b4327'); g.save(); g.translate(0.15, -0.33); g.rotate(-0.4); rond(g, 0, 0, 0.12, 0.055); plein(g, '#5fa63a', 0.03); g.restore();
  }, g => { [[-.2, .08, -.5], [.02, -.06, 0], [.2, .12, .5]].forEach(([x, y, a]) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.arc(0, -0.1, 0.24, 0.25, 2.9); g.closePath(); plein(g, '#fff3c4', 0.035); g.beginPath(); g.arc(0, -0.1, 0.24, 0.25, 2.9); trait(g, 0.06, '#e8b52e'); g.restore(); }); }],
  herbes: [g => { // bouquet de persil noué
    for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(0, 0.4); g.quadraticCurveTo(a * 0.1, 0.1, a * 0.55, -0.1); trait(g, 0.09); } for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(0, 0.4); g.quadraticCurveTo(a * 0.1, 0.1, a * 0.55, -0.1); trait(g, 0.045, '#6fb75a'); }
    for (const [x, y, r] of [[-.27, -.06, .12], [.27, -.06, .12], [-.17, -.25, .13], [.17, -.25, .13], [0, -.12, .14], [0, -.34, .11]]) { g.beginPath(); for (let k = 0; k <= 14; k++) { const u = k / 14 * 6.283, q = r * (k % 2 ? 1.12 : 0.8); g.lineTo(x + Math.cos(u) * q, y + Math.sin(u) * q); } g.closePath(); plein(g, y < -0.2 ? '#4fb067' : '#3b9a55', 0.035); g.beginPath(); g.moveTo(x, y + r * 0.6); g.lineTo(x, y - r * 0.4); trait(g, 0.022, '#a9e09a'); }
    pave(g, -0.1, 0.17, 0.2, 0.09, 0.03); plein(g, '#e9dfc4', 0.03);
  }, g => { for (let k = 0; k < 16; k++) { const a = k * 2.4, r = 0.075 * Math.sqrt(k); g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r * 0.75 + 0.02); g.rotate(a * 3); g.fillStyle = k % 3 ? '#3fa35a' : '#8bd67a'; g.strokeStyle = ENCRE; g.lineWidth = 0.02; g.beginPath(); g.rect(-0.07, -0.035, 0.14, 0.07); g.fill(); g.stroke(); g.restore(); } }],
  moules: [g => moule(g, 0), null, g => moule(g, 1)],
  sarrasin: [g => { // pichet de pâte
    g.beginPath(); g.arc(0.24, 0.04, 0.14, -1.4, 1.4); trait(g, 0.12); g.beginPath(); g.arc(0.24, 0.04, 0.14, -1.4, 1.4); trait(g, 0.055, '#e9dfc4');
    g.beginPath(); g.moveTo(-0.24, -0.26); g.lineTo(-0.34, -0.33); g.lineTo(0.22, -0.3); g.lineTo(0.27, 0.32); g.quadraticCurveTo(0, 0.42, -0.27, 0.32); g.closePath(); plein(g, '#f6efdb');
    rond(g, -0.02, -0.28, 0.23, 0.07); plein(g, '#a58f86', 0.035); g.beginPath(); g.moveTo(-0.25, 0.08); g.lineTo(0.25, 0.08); trait(g, 0.05, '#3a6fb5');
  }, null, g => { // galette pliée en carré
    g.save(); g.rotate(0.12); pave(g, -0.36, -0.3, 0.72, 0.6, 0.1); plein(g, '#a8703f'); g.fillStyle = '#7d4d29'; [[-.2, -.14], [.05, -.2], [.22, -.05], [-.08, .04], [.14, .15], [-.25, .14], [.26, .2], [-.02, .2]].forEach(([x, y]) => { rond(g, x, y, 0.035); g.fill(); });
    g.beginPath(); g.moveTo(-0.36, -0.12); g.lineTo(-0.16, -0.3); g.moveTo(0.36, 0.12); g.lineTo(0.17, 0.3); trait(g, 0.03, '#5c3519'); g.restore();
  }],
  oeuf: [g => { g.beginPath(); g.moveTo(0, -0.36); g.bezierCurveTo(0.25, -0.34, 0.34, 0.32, 0, 0.32); g.bezierCurveTo(-0.34, 0.32, -0.25, -0.34, 0, -0.36); plein(g, '#f3d9b8'); rond(g, -0.09, -0.08, 0.045, 0.09); g.fillStyle = '#fff6e6'; g.fill(); },
    null, g => { g.beginPath(); g.moveTo(-0.36, 0); g.bezierCurveTo(-0.4, -0.3, -0.08, -0.38, 0.08, -0.27); g.bezierCurveTo(0.36, -0.34, 0.48, 0, 0.32, 0.14); g.bezierCurveTo(0.28, 0.4, -0.04, 0.27, -0.12, 0.31); g.bezierCurveTo(-0.32, 0.34, -0.4, 0.18, -0.36, 0); plein(g, '#fff'); rond(g, 0, -0.01, 0.15, 0.14); plein(g, '#ffb21f', 0.03); rond(g, -0.05, -0.06, 0.04, 0.03); g.fillStyle = '#ffe9a8'; g.fill(); }],
  champi: [g => { pave(g, -0.1, -0.05, 0.2, 0.38, 0.08); plein(g, '#fbf3e2'); g.beginPath(); g.moveTo(-0.36, 0.04); g.bezierCurveTo(-0.36, -0.46, 0.36, -0.46, 0.36, 0.04); g.quadraticCurveTo(0, 0.14, -0.36, 0.04); plein(g, '#d9b48a'); rond(g, -0.12, -0.17, 0.07, 0.045); g.fillStyle = '#f3dcbd'; g.fill(); },
    g => tranches(g, '#fbf3e2', '#d9b48a'), g => tranches(g, '#d69a55', '#8a5426')],
  sandre: [g => {
    g.beginPath(); g.moveTo(0.24, 0); g.lineTo(0.44, -0.2); g.lineTo(0.4, 0); g.lineTo(0.44, 0.2); g.closePath(); plein(g, '#7f8f5a');
    g.beginPath(); g.moveTo(-0.14, -0.14); g.lineTo(-0.02, -0.33); g.lineTo(0.14, -0.13); g.closePath(); plein(g, '#7f8f5a', 0.035);
    g.beginPath(); g.moveTo(-0.45, 0.03); g.quadraticCurveTo(-0.08, -0.36, 0.3, 0); g.quadraticCurveTo(-0.08, 0.34, -0.45, 0.03); plein(g, '#a9b87a');
    g.beginPath(); g.moveTo(-0.38, 0.08); g.quadraticCurveTo(-0.06, 0.26, 0.22, 0.03); g.quadraticCurveTo(-0.06, 0.14, -0.38, 0.08); g.fillStyle = '#eef0d2'; g.fill();
    for (const x of [-0.08, 0.03, 0.14]) { g.beginPath(); g.moveTo(x, -0.13 + Math.abs(x) * 0.25); g.lineTo(x + 0.015, 0.03); trait(g, 0.035, '#66743f'); } rond(g, -0.27, -0.01, 0.04); g.fillStyle = ENCRE; g.fill();
  }, g => filet(g, '#f7d9cb', '#e2a893'), g => filet(g, '#eab25c', '#8a5426')],
};
function moule(g, ouverte) {
  for (const [x, y, a] of [[-.16, .1, -.5], [.17, .1, .5], [0, -.14, 0]]) {
    g.save(); g.translate(x, y); g.rotate(a);
    if (ouverte) { g.beginPath(); g.moveTo(0, -0.24); g.bezierCurveTo(0.34, -0.16, 0.28, 0.24, 0, 0.24); g.bezierCurveTo(-0.28, 0.24, -0.34, -0.16, 0, -0.24); plein(g, '#27325e', 0.035); rond(g, 0, 0.03, 0.15, 0.16); g.fillStyle = '#cfd8ef'; g.fill(); rond(g, 0, 0.05, 0.09, 0.11); plein(g, '#ff9d3c', 0.025); }
    else { g.beginPath(); g.moveTo(0, -0.26); g.bezierCurveTo(0.24, -0.14, 0.2, 0.24, 0, 0.24); g.bezierCurveTo(-0.2, 0.24, -0.24, -0.14, 0, -0.26); plein(g, '#27325e', 0.035); g.beginPath(); g.moveTo(-0.05, -0.1); g.quadraticCurveTo(-0.1, 0.04, -0.04, 0.14); trait(g, 0.03, '#7d8fd0'); }
    g.restore();
  }
}
function tranches(g, chair, bord) { [[-.18, .08, -.3], [.17, .1, .3], [0, -.1, 0]].forEach(([x, y, a]) => { g.save(); g.translate(x, y); g.rotate(a); pave(g, -0.045, -0.02, 0.09, 0.2, 0.03); plein(g, chair, 0.035); g.beginPath(); g.moveTo(-0.17, 0.02); g.bezierCurveTo(-0.17, -0.22, 0.17, -0.22, 0.17, 0.02); g.closePath(); plein(g, chair, 0.035); g.beginPath(); g.moveTo(-0.13, 0); g.bezierCurveTo(-0.12, -0.16, 0.12, -0.16, 0.13, 0); trait(g, 0.045, bord); g.restore(); }); }
function filet(g, chair, raie) { g.save(); g.rotate(-0.25); g.beginPath(); g.moveTo(-0.4, 0.04); g.bezierCurveTo(-0.3, -0.24, 0.24, -0.26, 0.4, -0.08); g.bezierCurveTo(0.42, 0.1, 0.1, 0.24, -0.12, 0.2); g.bezierCurveTo(-0.3, 0.2, -0.42, 0.14, -0.4, 0.04); plein(g, chair); for (const x of [-0.2, 0, 0.2]) { g.beginPath(); g.moveTo(x - 0.05, 0.12); g.lineTo(x + 0.05, -0.12); trait(g, 0.045, raie); } g.restore(); }

function dessIng(g, k, s) { const d = DESS[k]; (d[s] || d[0])(g); }
/* Bol à oreilles : le contenu est posé dessus */
function dessBol(g, l) {
  g.save(); g.translate(0, 0.08);
  for (const s of [-1, 1]) { rond(g, s * 0.42, 0.02, 0.085, 0.06); plein(g, '#fff', 0.045); }
  rond(g, 0, 0, 0.4, 0.17); plein(g, '#d9e4ee');
  const n = l.length; l.forEach((k, i) => { g.save(); g.translate(n === 1 ? 0 : n === 2 ? (i ? 0.16 : -0.16) : [-0.21, 0.21, 0][i], n === 3 && i === 2 ? -0.17 : -0.07); const z = n === 1 ? 0.72 : 0.56; g.scale(z, z); dessIng(g, k, INGR[k].f ? 2 : INGR[k].c ? 1 : 0); g.restore(); });
  g.beginPath(); g.moveTo(-0.4, 0.02); g.bezierCurveTo(-0.38, 0.36, -0.2, 0.38, 0, 0.38); g.bezierCurveTo(0.2, 0.38, 0.38, 0.36, 0.4, 0.02); g.bezierCurveTo(0.3, 0.2, -0.3, 0.2, -0.4, 0.02); plein(g, '#fff');
  g.beginPath(); g.moveTo(-0.37, 0.14); g.bezierCurveTo(-0.24, 0.29, 0.24, 0.29, 0.37, 0.14); trait(g, 0.05, '#3a6fb5'); g.restore();
}
function dessObjet(g, o) { if (estBol(o)) dessBol(g, contenu(o)); else { const x = lire(o); dessIng(g, x.k, x.s); } }

/* Images gardées en mémoire par taille, pour ne pas retracer à chaque image */
const CACHE = new Map(); let DPR = 1;
function image(cle, s, f, marge) {
  const px = Math.max(4, Math.round(s * DPR)), id = cle + '@' + px; let c = CACHE.get(id);
  if (!c) { const M = marge || 1.25; c = document.createElement('canvas'); c.width = c.height = Math.ceil(px * M); const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(px, px); f(g); c.l = c.width / DPR; if (CACHE.size > 500) CACHE.clear(); CACHE.set(id, c); }
  return c;
}
function coller(g, c, x, y) { g.drawImage(c, x - c.l / 2, y - c.l / 2, c.l, c.l); }
const objet = (g, o, x, y, s) => coller(g, image(o, s, z => dessObjet(z, o)), x, y);
const plat = (g, r, x, y, s) => objet(g, 'b:' + PLATS[r].i.join(), x, y, s);

/* Pictogrammes des gestes : couteau, marmite, billig, plancha */
const GESTE = {
  c: g => { g.save(); g.rotate(-0.7); g.beginPath(); g.moveTo(-0.42, 0.02); g.lineTo(0.08, -0.13); g.lineTo(0.1, 0.1); g.quadraticCurveTo(-0.2, 0.14, -0.42, 0.02); plein(g, '#e8f0f2', 0.06); pave(g, 0.08, -0.09, 0.36, 0.17, 0.07); plein(g, '#8a5426', 0.06); g.restore(); },
  M: g => { for (const s of [-1, 1]) { rond(g, s * 0.4, -0.03, 0.09, 0.07); trait(g, 0.08); } g.beginPath(); g.moveTo(-0.36, -0.14); g.lineTo(-0.3, 0.3); g.quadraticCurveTo(0, 0.42, 0.3, 0.3); g.lineTo(0.36, -0.14); g.closePath(); plein(g, '#55656d', 0.06); rond(g, 0, -0.14, 0.36, 0.12); plein(g, '#8fd3ea', 0.06); },
  B: g => { rond(g, 0, 0.06, 0.44, 0.27); plein(g, '#3a464c', 0.06); rond(g, 0, 0, 0.34, 0.2); plein(g, '#b98a5c', 0.05); },
  P: g => { pave(g, -0.42, -0.2, 0.84, 0.44, 0.1); plein(g, '#8d9ca3', 0.06); for (const x of [-0.2, 0, 0.2]) { g.beginPath(); g.moveTo(x, -0.1); g.lineTo(x, 0.14); trait(g, 0.055, '#55656d'); } },
};
const geste = (g, k, x, y, s) => coller(g, image('g' + k, s, GESTE[k]), x, y);

/* Cocotte : corps en fonte émaillée, deux oreilles, couvercle ; f direction du regard, pas phase de marche, w agite le couvercle */
function dessCocotte(g, e, fx, fy, pas, bouge, w, flotte) {
  const E = EMAIL[e], b = bouge ? Math.abs(Math.sin(pas)) * 0.05 : 0, inc = bouge ? Math.sin(pas) * 0.05 : 0;
  if (!flotte) { rond(g, 0, 0.3, 0.34, 0.12); g.fillStyle = 'rgba(8,24,30,.35)'; g.fill(); for (const s of [-1, 1]) { rond(g, s * 0.14, 0.27 - (bouge ? Math.max(0, Math.sin(pas) * s) * 0.07 : 0), 0.09, 0.065); plein(g, '#24363d', 0.03); } }
  g.save(); g.translate(0, -b); g.rotate(inc);
  for (const s of [-1, 1]) { pave(g, s * 0.36 - 0.07, -0.1, 0.14, 0.11, 0.05); plein(g, E.o, 0.045); }
  g.beginPath(); g.moveTo(-0.34, -0.14); g.bezierCurveTo(-0.36, 0.16, -0.26, 0.26, 0, 0.26); g.bezierCurveTo(0.26, 0.26, 0.36, 0.16, 0.34, -0.14); g.closePath(); plein(g, E.c);
  g.beginPath(); g.moveTo(-0.28, 0.08); g.bezierCurveTo(-0.2, 0.24, 0.2, 0.24, 0.28, 0.08); g.bezierCurveTo(0.24, 0.24, 0.1, 0.24, 0, 0.24); g.bezierCurveTo(-0.1, 0.24, -0.24, 0.24, -0.28, 0.08); g.fillStyle = E.o; g.fill();
  rond(g, -0.24, 0, 0.035, 0.09); g.fillStyle = E.r; g.fill();
  if (fy > -0.6) { // visage, sauf de dos
    const dx = fx * 0.13, dy = fy * 0.03; for (const s of [-1, 1]) { const q = 1 - Math.max(0, s * fx) * 0.3; rond(g, dx + s * 0.105, 0.0 + dy, 0.062 * q, 0.075); plein(g, '#fff', 0.025); rond(g, dx + s * 0.105 + fx * 0.02, 0.01 + dy * 1.6, 0.032 * q, 0.042); g.fillStyle = ENCRE; g.fill(); }
    g.beginPath(); if (w) { rond(g, dx, 0.125 + dy, 0.035, 0.028); g.fillStyle = ENCRE; g.fill(); } else { g.arc(dx, 0.095 + dy, 0.05, 0.3, 2.84); trait(g, 0.03); }
  }
  g.save(); g.translate(0, -0.15 - (w ? Math.abs(w) * 0.06 : 0)); g.rotate(w ? w * 0.13 : 0);
  g.beginPath(); g.moveTo(-0.38, 0.03); g.bezierCurveTo(-0.34, -0.2, 0.34, -0.2, 0.38, 0.03); g.quadraticCurveTo(0, 0.1, -0.38, 0.03); plein(g, E.c); g.beginPath(); g.moveTo(-0.22, -0.07); g.quadraticCurveTo(-0.08, -0.13, 0.04, -0.12); trait(g, 0.035, E.r);
  g.translate(0, -0.17);
  if (E.b === 'boule') { rond(g, 0, 0, 0.07); plein(g, '#fff3cf', 0.04); }
  else if (E.b === 'anneau') { rond(g, 0, -0.01, 0.075); trait(g, 0.1); rond(g, 0, -0.01, 0.075); trait(g, 0.04, '#e8eef0'); }
  else if (E.b === 'bouchon') { pave(g, -0.065, -0.08, 0.13, 0.13, 0.03); plein(g, '#c99257', 0.04); }
  else { g.rotate(0.4); rond(g, 0.02, -0.05, 0.05, 0.11); plein(g, '#c9ea8f', 0.035); }
  g.restore(); g.restore();
}

/* Clients : canard, mouette, héron ; h humeur 1 content, 0 neutre, -1 fâché */
function dessOiseau(g, k, h) {
  const corps = ['#8a6a4a', '#f4f6f5', '#8fa3b0'][k], tete = ['#2f7d5b', '#ffffff', '#e8eef0'][k], bec = ['#f0b72f', '#f39b2a', '#e8a13a'][k], c = k === 2 ? -0.62 : -0.34;
  g.beginPath(); g.ellipse(0, 0.12, 0.27, 0.22, 0, 0, 7); plein(g, corps);
  if (k === 0) { pave(g, -0.13, -0.14, 0.26, 0.08, 0.03); plein(g, '#fff', 0.03); }
  if (k === 1) { rond(g, 0.12, 0.14, 0.15, 0.1); plein(g, '#a9b8c0', 0.035); }
  if (k === 2) { pave(g, -0.07, -0.55, 0.14, 0.56, 0.07); plein(g, '#e8eef0', 0.045); g.beginPath(); g.moveTo(0.1, c - 0.08); g.quadraticCurveTo(0.3, c - 0.06, 0.34, c + 0.1); trait(g, 0.05); }
  rond(g, 0, c + 0.06, 0.18, 0.17); plein(g, tete);
  g.beginPath(); if (k === 0) g.ellipse(-0.17, c + 0.11, 0.13, 0.055, -0.1, 0, 7); else { g.moveTo(-0.13, c + 0.02); g.lineTo(k === 2 ? -0.46 : -0.34, c + 0.12); g.lineTo(-0.12, c + 0.15); g.closePath(); } plein(g, bec, 0.035);
  rond(g, -0.05, c + 0.02, 0.03); g.fillStyle = k === 0 ? '#fff' : ENCRE; g.fill();
  if (h < 0) { g.beginPath(); g.moveTo(-0.13, c - 0.07); g.lineTo(0.02, c - 0.02); trait(g, 0.045); }
  if (k === 1) { pave(g, -0.15, c - 0.16, 0.3, 0.09, 0.03); plein(g, '#3a6fb5', 0.035); }
}
/* Barque à fond plat, vue de trois quarts ; amarrée proue à gauche */
function dessBarque(g) {
  g.beginPath(); g.moveTo(-0.98, -0.12); g.lineTo(0.9, -0.12); g.lineTo(0.78, 0.26); g.quadraticCurveTo(0, 0.34, -0.72, 0.26); g.closePath(); plein(g, '#8b5a34');
  g.beginPath(); g.moveTo(-0.88, 0.03); g.lineTo(0.85, 0.03); g.moveTo(-0.8, 0.15); g.lineTo(0.81, 0.15); trait(g, 0.03, '#5f3a1e');
  g.beginPath(); g.moveTo(-0.98, -0.12); g.lineTo(0.9, -0.12); trait(g, 0.13); g.beginPath(); g.moveTo(-0.96, -0.12); g.lineTo(0.88, -0.12); trait(g, 0.07, '#c98f56');
}
