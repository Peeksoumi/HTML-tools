/* ===== Rendu de la partie : rivière, cuisine, barques, mousse, cocottes, tickets de commande ===== */
const C = { eau: '#12424f', eau2: '#1b5866', reflet: '#3d8b96', ardoise: '#4d6472', ardoise2: '#435866', joint: '#364954', tuffeau: '#e6dabb', tuffeau2: '#c9b98f', zinc: '#b7c6cc', zinc2: '#dbe6ea', bois: '#9a683c', bois2: '#6f4726', lampe: '#ffc94a', cale: '#6d6a5b', cale2: '#5d5b4e' };
const VUE = { w: 0, h: 0, s: 32, ox: 0, oy: 0, portrait: true, tk: null };
const FX = []; // effets passagers : { t, d, x, y, type, v }
let fondCv = null, rangCv = [], fondCle = '';

/* Place la cuisine (11 × 8 cases + 2 rangs de rivière) et les tickets selon l'écran */
function cadrer(w, h, tactile, haut) {
  VUE.w = w; VUE.h = h; VUE.portrait = h > w;
  if (VUE.portrait) {
    let tk = Math.min(92, h * 0.13); const bas = tactile ? Math.max(170, h * 0.24) : 20;
    VUE.s = Math.floor(Math.min((w - 6) / COLS, (h - haut - tk - bas) / (LIGNES + 2.1)));
    tk = Math.min(118, h - haut - bas - VUE.s * (LIGNES + 2.1)); // place restante : tickets plus grands
    VUE.ox = (w - VUE.s * COLS) / 2; VUE.oy = haut + tk + VUE.s * 2.05;
    const tw = Math.min(150, (w - 20) / 3); VUE.tk = { x: (w - tw * 3 - 8) / 2, y: haut + 4, w: tw, h: tk - 8, dx: tw + 4, dy: 0 };
  } else {
    const cote = tactile ? 150 : 225;
    VUE.s = Math.floor(Math.min((w - cote * 2) / COLS, (h - 14) / (LIGNES + 2.1)));
    VUE.ox = (w - VUE.s * COLS) / 2; VUE.oy = Math.max(4, (h - VUE.s * (LIGNES + 2.1)) / 2) + VUE.s * 2.05;
    const tw = Math.min(190, VUE.ox - 16), th = Math.max(48, Math.min(96, (h - haut) * (tactile ? 0.17 : 0.2))); VUE.tk = { x: 8, y: haut + 6, w: tw, h: th, dx: 0, dy: th + 6 };
  }
}
const X = x => VUE.ox + x * VUE.s, Y = y => VUE.oy + y * VUE.s;
const HAUT = 0.26; // hauteur des meubles, en cases

function toile(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w * DPR); c.height = Math.ceil(h * DPR); return c; }
/* Parties fixes, dessinées une fois par niveau et par taille : sol, puis un calque de meubles par rangée */
function preparer(m) {
  const cle = [m.niveau, VUE.s, DPR].join(); if (cle === fondCle) return; fondCle = cle;
  const s = VUE.s, neuf = (h) => { const c = toile((COLS + 2) * s, h * s), g = c.getContext('2d'); g.scale(DPR * s, DPR * s); g.translate(1, 1); return [c, g]; };
  let g; [fondCv, g] = neuf(LIGNES + 2.4);
  const eau = (x, y) => 'w_<>'.includes(sigle(m, x, y));
  for (let y = 0; y < LIGNES; y++) for (let x = 0; x < COLS; x++) if (!eau(x, y) && (y === LIGNES - 1 || eau(x, y + 1))) { // mur de quai en tuffeau, dans l'eau
    g.fillStyle = C.tuffeau2; g.fillRect(x, y + 1 - 0.01, 1, 0.42); g.strokeStyle = 'rgba(14,39,48,.35)'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(x, y + 1.2); g.lineTo(x + 1, y + 1.2); g.moveTo(x + 0.5, y + 1); g.lineTo(x + 0.5, y + 1.2); g.moveTo(x, y + 1.2); g.lineTo(x, y + 1.41); g.stroke();
    g.fillStyle = 'rgba(18,66,79,.55)'; g.fillRect(x, y + 1.27, 1, 0.16);
  }
  for (let y = 0; y < LIGNES; y++) for (let x = 0; x < COLS; x++) {
    if (eau(x, y)) continue;
    const cale = '~u'.includes(sigle(m, x, y));
    g.fillStyle = cale ? ((x + y) % 2 ? C.cale : C.cale2) : (x + y) % 2 ? C.ardoise : C.ardoise2; g.fillRect(x, y, 1.01, 1.01);
    g.strokeStyle = cale ? 'rgba(30,34,28,.4)' : C.joint; g.lineWidth = 0.025; g.strokeRect(x, y, 1, 1);
    g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.ellipse(x + 0.3 + (x * 7 + y * 3) % 5 * 0.08, y + 0.35, 0.16, 0.05, -0.4, 0, 7); g.fill();
    if (cale) { g.fillStyle = 'rgba(94,140,84,.35)'; g.beginPath(); g.ellipse(x + 0.2 + (x * 5 + y * 11) % 7 * 0.09, y + 0.72, 0.13, 0.06, 0.3, 0, 7); g.fill(); }
  }
  rangCv = [];
  for (let y = 0; y < LIGNES; y++) {
    let c; [c, g] = neuf(3); // case (x, 0) de ce calque = case (x, y) du plan
    for (let x = 0; x < COLS; x++) { const k = sigle(m, x, y); if ('.~w_<>'.includes(k)) continue; g.save(); g.translate(x, 0); meuble(g, m, k, x, y); g.restore(); }
    rangCv.push(c);
  }
}
function meuble(g, m, k, x, y) {
  const H = k === 'u' ? 0.1 : HAUT, dessous = sigle(m, x, y + 1), face = '.~w_<>'.includes(dessous) || y === LIGNES - 1;
  const caisse = CAISSES[k];
  g.fillStyle = caisse ? C.bois : k === 'u' ? '#8d8874' : C.tuffeau; g.fillRect(0, -H, 1, 1 + (face ? H : 0));
  if (face) { g.fillStyle = caisse ? C.bois2 : k === 'u' ? '#6f6b59' : C.tuffeau2; g.fillRect(0, 1 - H, 1, H); g.strokeStyle = 'rgba(14,39,48,.4)'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(0, 1 - H); g.lineTo(1, 1 - H); if (caisse) { g.moveTo(0, 1 - H / 2); g.lineTo(1, 1 - H / 2); } g.stroke(); }
  if (caisse) { // cagette : montants, puis l'ingrédient en grand
    pave(g, 0.06, 0.06 - H, 0.88, 0.88, 0.06); g.fillStyle = '#5a3a20'; g.fill(); g.strokeStyle = '#c08a55'; g.lineWidth = 0.08; pave(g, 0.07, 0.07 - H, 0.86, 0.86, 0.06); g.stroke();
    for (const [a, b, z] of [[0.33, 0.42, 0.5], [0.67, 0.42, 0.5], [0.5, 0.62, 0.72]]) { g.save(); g.translate(a, b - H); g.scale(z, z); dessIng(g, caisse, 0); g.restore(); }
  } else {
    g.fillStyle = k === 'u' ? '#a39e88' : C.zinc; pave(g, 0.03, 0.03 - H, 0.94, 0.94, 0.05); g.fill(); if (k !== 'u') { g.fillStyle = C.zinc2; pave(g, 0.08, 0.07 - H, 0.84, 0.1, 0.05); g.fill(); }
    g.save(); g.translate(0.5, 0.5 - H);
    if (k === 'D') { pave(g, -0.4, -0.3, 0.8, 0.62, 0.08); plein(g, '#d9a566', 0.04); g.beginPath(); g.moveTo(-0.3, -0.1); g.lineTo(0.3, -0.1); g.moveTo(-0.3, 0.12); g.lineTo(0.3, 0.12); trait(g, 0.02, '#b67f43'); g.save(); g.translate(0.31, -0.24); g.scale(0.5, 0.5); GESTE.c(g); g.restore(); }
    if (k === 'A') for (let i = 0; i < 4; i++) { g.save(); g.translate(0, 0.17 - i * 0.1); rond(g, 0, 0.06, 0.34, 0.14); plein(g, i % 2 ? '#fff' : '#e4ecf2', 0.035); if (i === 3) { rond(g, 0, 0.02, 0.27, 0.09); plein(g, '#c9d6e2', 0.03); } g.restore(); }
    if (k === 'C') { pave(g, -0.33, -0.3, 0.66, 0.66, 0.12); plein(g, '#4d7a45'); rond(g, 0, -0.2, 0.31, 0.14); plein(g, '#2b3d28', 0.04); g.save(); g.translate(0, 0.12); g.rotate(0.5); rond(g, 0, 0, 0.13, 0.065); plein(g, '#b6de86', 0.03); g.restore(); }
    if (k === 'M') { rond(g, 0, 0.12, 0.42, 0.28); g.fillStyle = 'rgba(14,39,48,.3)'; g.fill(); for (const q of [-1, 1]) { rond(g, q * 0.4, -0.02, 0.08, 0.06); trait(g, 0.07); } g.beginPath(); g.moveTo(-0.38, -0.12); g.bezierCurveTo(-0.38, 0.4, 0.38, 0.4, 0.38, -0.12); g.closePath(); plein(g, '#34424a'); rond(g, 0, -0.12, 0.38, 0.19); plein(g, '#4a5b64'); rond(g, 0, -0.1, 0.31, 0.14); plein(g, '#6fb7cc', 0.03); }
    if (k === 'B') { rond(g, 0, 0.09, 0.44, 0.33); plein(g, '#8b979c'); rond(g, 0, 0, 0.44, 0.33); plein(g, '#2c363b'); rond(g, 0, 0, 0.36, 0.26); trait(g, 0.02, '#4f5d64'); }
    if (k === 'P') { pave(g, -0.43, -0.32, 0.86, 0.7, 0.07); plein(g, '#59666c'); pave(g, -0.37, -0.28, 0.74, 0.5, 0.05); plein(g, '#8d9ca3', 0.03); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-0.28 + i * 0.14, -0.22); g.lineTo(-0.28 + i * 0.14, 0.16); trait(g, 0.03, '#6b7a81'); } }
    if (k === 'Q') { pave(g, -0.1, -0.06, 0.2, 0.32, 0.06); plein(g, '#24363d', 0.03); rond(g, 0, -0.08, 0.17, 0.1); plein(g, '#3c525b', 0.035); g.beginPath(); g.ellipse(0, 0.12, 0.17, 0.07, 0, 0, 7); trait(g, 0.055, '#d9b67a'); }
    g.restore();
  }
}

const FANION = ['#ffc94a', '#ff7a59', '#7fd0e8'];
function dessinerScene(g, m, moi, dt, noms) {
  const s = VUE.s, t = m.t, ho = performance.now() / 1000, ma = maree(m);
  preparer(m);
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = C.eau; g.fillRect(0, 0, VUE.w, VUE.h);
  vagues(g, ho, s);
  /* reflet doré de la guirlande sur la rivière */
  const hg = g.createLinearGradient(0, Y(-2.2), 0, Y(0)); hg.addColorStop(0, 'rgba(255,201,74,0)'); hg.addColorStop(1, 'rgba(255,201,74,.16)'); g.fillStyle = hg; g.fillRect(X(0), Y(-2.2), s * COLS, s * 2.2);
  const bw = fondCv.width / DPR; g.drawImage(fondCv, X(-1), Y(-1), bw, fondCv.height / DPR);
  if (m.pont) for (let i = 0; i < m.plan.length; i++) if (m.plan[i] === '_') { const x = i % COLS, y = (i / COLS) | 0; for (let k = 0; k < 3; k++) { g.fillStyle = k % 2 ? '#b07d4a' : C.bois; g.fillRect(X(x + k / 3), Y(y + 0.06), s / 3 - 1, s * 0.88); } }
  /* cale : l'eau monte par-dessus le sol */
  if (m.lv.maree) for (let i = 0; i < m.plan.length; i++) if (m.plan[i] === '~') {
    const x = i % COLS, y = (i / COLS) | 0;
    if (ma.h > 0) { g.fillStyle = `rgba(27,98,115,${0.78 * ma.h})`; g.fillRect(X(x), Y(y), s + 0.5, s + 0.5); g.globalAlpha = ma.h; g.strokeStyle = '#8fd8e0'; g.lineWidth = Math.max(1, s * 0.045); const d = (ho * 0.9 + x * 0.37) % 1; g.beginPath(); g.moveTo(X(x + 0.2), Y(y + d)); g.quadraticCurveTo(X(x + 0.35), Y(y + d) - s * 0.09, X(x + 0.5), Y(y + d)); g.quadraticCurveTo(X(x + 0.65), Y(y + d) + s * 0.09, X(x + 0.8), Y(y + d)); g.stroke(); g.globalAlpha = 1; }
    if (ma.alerte && Math.sin(ho * 9) > 0) { g.fillStyle = 'rgba(143,216,224,.28)'; g.fillRect(X(x), Y(y), s + 0.5, s + 0.5); }
  }
  for (const i in m.mousse) dessMousse(g, X(i % COLS + 0.5), Y(((i / COLS) | 0) + 0.5), s, m.mousse[i], +i, ho);
  guirlande(g, ho, s);
  m.barques.forEach((q, n) => barque(g, m, q, n, ho));
  if (m.plan.includes('<')) radeau(g, m, ho);
  /* rangée par rangée, du fond vers l'avant : meubles, objets, cocottes */
  const vise = moi >= 0 ? m.joueurs[moi].vise : -1;
  for (let y = 0; y < LIGNES; y++) {
    const c = rangCv[y]; g.drawImage(c, X(-1), Y(y - 1), c.width / DPR, c.height / DPR);
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x, k = m.plan[i], cx = X(x + 0.5), cy = Y(y + 0.5 - (k === 'u' ? 0.1 : HAUT));
      if (k === 'u' && ma.h > 0) { g.fillStyle = `rgba(27,98,115,${0.7 * ma.h})`; g.fillRect(X(x), Y(y - 0.1), s, s * 1.1); }
      if (k === 'Q') { const n = m.barques.findIndex(q => q.i === i); fanion(g, cx + s * 0.3, cy - s * 0.05, s, n); }
      if (m.obj[i]) objet(g, m.obj[i], cx, cy - s * 0.04, s * 0.78);
      if (m.prog[i]) jauge(g, cx, cy + s * 0.38, s, m.prog[i], C.lampe);
      if (m.feux[i]) feu(g, m.feux[i], k, cx, cy, s, ho);
      if (i === vise && !(k === '<' || k === '>')) { g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, s * 0.07); g.beginPath(); g.roundRect(X(x) + 1, Y(y - (k === 'u' ? 0.1 : HAUT)) + 1, s - 2, s - 2, s * 0.12); g.stroke(); }
    }
    m.joueurs.forEach((j, q) => { if (j.on && Math.floor(j.y) === y) cocotte(g, m, j, q, q === moi, ma, ho, dt, noms); });
  }
  effets(g, dt, s);
  tickets(g, m, ho);
}
function vagues(g, ho, s) {
  g.lineWidth = Math.max(1.5, s * 0.05); g.lineCap = 'round';
  const px = 74, py = 34, nx = Math.ceil(VUE.w / px) + 2, ny = Math.ceil(VUE.h / py) + 1;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const k = (x * 73 + y * 151) % 11; if (k > 5) continue;
    const a = 0.5 + 0.5 * Math.sin(ho * 0.8 + k * 1.7 + y); g.strokeStyle = k === 1 ? `rgba(255,201,74,${0.10 * a})` : `rgba(61,139,150,${0.12 + 0.3 * a})`;
    const vx = ((x * px + (y % 2) * 37 + ho * 7) % (nx * px)) - px, vy = y * py + k * 3, l = 9 + k * 3; g.beginPath(); g.moveTo(vx, vy); g.quadraticCurveTo(vx + l / 2, vy - 4, vx + l, vy); g.stroke();
  }
}
function dessMousse(g, x, y, s, v, i, ho) {
  for (let k = 0; k < 7; k++) { const a = k * 0.9 + i, r = k ? 0.27 : 0, q = (0.17 + ((i * 7 + k * 5) % 4) * 0.025) * (0.55 + 0.45 * v) * (1 + 0.06 * Math.sin(ho * 3 + k + i)); g.beginPath(); g.arc(x + Math.cos(a) * r * s * v, y + Math.sin(a) * r * s * 0.85 * v + s * 0.03, q * s, 0, 7); g.fillStyle = '#b8d3d6'; g.fill(); }
  for (let k = 0; k < 7; k++) { const a = k * 0.9 + i, r = k ? 0.27 : 0, q = (0.155 + ((i * 7 + k * 5) % 4) * 0.025) * (0.55 + 0.45 * v) * (1 + 0.06 * Math.sin(ho * 3 + k + i)); g.beginPath(); g.arc(x + Math.cos(a) * r * s * v, y + Math.sin(a) * r * s * 0.85 * v, q * s, 0, 7); g.fillStyle = '#f7fbfa'; g.fill(); }
}
function jauge(g, x, y, s, v, c) { const w = s * 0.74, h = Math.max(5, s * 0.15); g.fillStyle = ENCRE; g.beginPath(); g.roundRect(x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3, h); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, Math.max(h, w * Math.min(1, v)), h, h); g.fill(); }
function feu(g, f, poste, x, y, s, ho) {
  if (f.e === 2) { const q = 1 + 0.1 * Math.sin(ho * 14); dessMousse(g, x, y - s * 0.1, s * q, 1, 3, ho * 2); if (f.r) jauge(g, x, y + s * 0.38, s, f.r, '#7fd0e8'); bulle(g, x, y - s * 0.12, s, '!', '#dd4433'); return; }
  if (!f.k) return;
  const cuit = f.e === 1, d = INGR[f.k].d, alerte = cuit && f.t > GRACE - 5, tr = alerte ? Math.sin(ho * 30) * s * 0.03 : 0;
  objet(g, ing(f.k, cuit ? 2 : f.k === 'sarrasin' ? 2 : INGR[f.k].c ? 1 : 0), x + tr, y - s * (poste === 'M' ? 0.12 : 0.02), s * (poste === 'M' ? 0.6 : 0.7) * (f.k === 'sarrasin' && !cuit ? 0.6 + 0.4 * f.t / d : 1));
  for (let k = 0; k < 3; k++) { const a = (ho * 0.7 + k / 3) % 1; g.fillStyle = `rgba(255,255,255,${0.34 * (1 - a)})`; g.beginPath(); g.arc(x + Math.sin(ho * 2 + k * 2) * s * 0.12, y - s * (0.2 + a * 0.55), s * (0.06 + a * 0.08), 0, 7); g.fill(); }
  if (!cuit) jauge(g, x, y + s * 0.38, s, f.t / d, '#8bd67a');
  else if (alerte) { if (Math.sin(ho * 16) > -0.3) bulle(g, x + s * 0.27, y - s * 0.27, s * 1.15, '!', '#dd4433'); }
  else bulle(g, x + s * 0.27, y - s * (0.27 + 0.03 * Math.sin(ho * 5)), s, '✓', '#2f8f55');
}
function bulle(g, x, y, s, txt, c) { g.beginPath(); g.arc(x, y, s * 0.2, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = Math.max(1.5, s * 0.05); g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${s * 0.27}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + s * 0.015); }
function fanion(g, x, y, s, n) { g.strokeStyle = ENCRE; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.moveTo(x, y + s * 0.25); g.lineTo(x, y - s * 0.35); g.stroke(); g.beginPath(); g.moveTo(x, y - s * 0.36); g.lineTo(x - s * 0.34, y - s * 0.22); g.lineTo(x, y - s * 0.08); g.closePath(); g.fillStyle = FANION[n]; g.fill(); g.stroke(); }

function barque(g, m, q, n, ho) {
  const b = q.p; if (!b) return; const s = VUE.s;
  let dx = 0, h = 0; const age = m.t - b.a;
  if (b.e === 0 && age < 1.3) dx = (1 - lisse(Math.max(0, age) / 1.3)) * (VUE.w / s); else if (b.e) { dx = -lisse(Math.min(1, b.t / 1.6)) * (VUE.w / s); h = b.e === 1 ? 1 : -1; }
  const f = b.t / b.T; if (b.e === 0 && f < 0.3) h = -1;
  const x = X(q.i % COLS + 0.5 + dx), y = Y(-0.62) + Math.sin(ho * 1.8 + n) * s * 0.04;
  g.fillStyle = 'rgba(8,30,38,.4)'; g.beginPath(); g.ellipse(x, y + s * 0.33, s * 1.02, s * 0.16, 0, 0, 7); g.fill();
  coller(g, image('oiseau' + b.o + h, s * 1.05, z => { z.translate(0, 0.2); dessOiseau(z, b.o, h); }, 1.7), x - s * 0.5, y - s * 0.38);
  coller(g, image('barque', s, dessBarque, 2.2), x, y);
  if (b.e === 0) { // bulle : le plat voulu
    const r = s * 0.5, bx = x + s * 0.42, by = y - s * 0.72; g.fillStyle = '#fffdf5'; g.strokeStyle = f < 0.3 ? '#dd4433' : ENCRE; g.lineWidth = Math.max(1.5, s * 0.055);
    g.beginPath(); g.roundRect(bx - r, by - r * 0.92, r * 2, r * 1.75, s * 0.2); g.fill(); g.stroke(); plat(g, b.r, bx, by - s * 0.02, s * 0.8);
  }
}
function radeau(g, m, ho) {
  const s = VUE.s, r = bac(m.t), ys = []; m.plan.forEach((c, i) => { if (c === '<') ys.push((i / COLS) | 0); });
  const xg = m.plan.indexOf('<') % COLS, xd = m.plan.indexOf('>') % COLS, x = X(xg + (xd - xg) * r.x), y0 = Y(ys[0]) + Math.sin(ho * 2) * s * 0.03, h = ys.length * s;
  g.strokeStyle = 'rgba(217,182,122,.7)'; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.moveTo(X(xg), y0 + h / 2); g.lineTo(X(xd + 1), y0 + h / 2); g.stroke();
  g.fillStyle = 'rgba(8,30,38,.45)'; g.fillRect(x + 2, y0 + s * 0.16, s, h); g.fillStyle = C.bois2; g.beginPath(); g.roundRect(x, y0 - s * 0.05, s, h + s * 0.12, s * 0.1); g.fill();
  for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#c08a55' : '#ae7947'; g.fillRect(x + s * (0.05 + k * 0.225), y0, s * 0.215, h); }
  ys.forEach((_, k) => { g.strokeStyle = 'rgba(255,255,255,.65)'; g.setLineDash([s * 0.12, s * 0.09]); g.beginPath(); g.roundRect(x + s * 0.12, y0 + (k + 0.12) * s, s * 0.76, s * 0.76, s * 0.12); g.stroke(); g.setLineDash([]); if (m.bac[k]) objet(g, m.bac[k], x + s / 2, y0 + (k + 0.48) * s, s * 0.8); });
  const j = m.joueurs[JEU.moi]; if (j && j.vise >= 0 && '<>'.includes(m.plan[j.vise]) && r.rive === (m.plan[j.vise] === '<' ? 0 : 1)) { const k = ((j.vise / COLS) | 0) - ys[0]; g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, s * 0.07); g.beginPath(); g.roundRect(x + 1, y0 + k * s + 1, s - 2, s - 2, s * 0.12); g.stroke(); }
}
function cocotte(g, m, j, q, moi, ma, ho, dt, noms) {
  const s = VUE.s, x = X(j.x), i = Math.floor(j.y) * COLS + Math.floor(j.x), flotte = m.plan[i] === '~' && ma.haute, y = Y(j.y) - s * 0.16 + (flotte ? Math.sin(ho * 4 + q) * s * 0.04 : 0);
  j.pas = (j.pas || 0) + dt * 13 * (j.va || 0);
  if (moi) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.ellipse(x, y + s * 0.34, s * 0.42, s * 0.19, 0, 0, 7); g.stroke(); }
  g.save(); g.translate(x, y); g.scale(s, s); dessCocotte(g, q, j.fx, j.fy, j.pas, j.va > 0.1 && !flotte, j.agit >= 0 ? Math.sin(ho * 26) : 0, flotte); g.restore();
  if (flotte) { g.strokeStyle = 'rgba(200,240,244,.85)'; g.lineWidth = Math.max(1.5, s * 0.06); g.beginPath(); g.ellipse(x, y + s * 0.22, s * 0.4, s * 0.12, 0, 0, Math.PI); g.stroke(); }
  if (j.main) objet(g, j.main, x, y - s * 0.6 - Math.abs(Math.sin(j.pas)) * s * 0.05, s * 0.72);
  if (j.agit >= 0 && m.mousse[j.agit]) jauge(g, x, y - s * (j.main ? 1.05 : 0.6), s, 1 - m.mousse[j.agit], '#7fd0e8');
  if (noms && noms[q] && !moi) { g.font = `700 ${Math.max(10, s * 0.27)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(14,39,48,.8)'; g.strokeText(noms[q], x, y + s * 0.56); g.fillStyle = '#fff'; g.fillText(noms[q], x, y + s * 0.56); }
}
function guirlande(g, ho, s) {
  const n = 12, y0 = Y(-1.98), pts = []; g.strokeStyle = 'rgba(14,39,48,.8)'; g.lineWidth = Math.max(1, s * 0.035); g.beginPath();
  for (let k = 0; k <= n; k++) { const u = k / n, x = X(u * COLS), y = y0 + Math.sin(((u * 3) % 1) * Math.PI) * s * 0.3 + Math.sin(ho + k) * s * 0.015; pts.push([x, y]); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  pts.forEach(([x, y], k) => { g.fillStyle = 'rgba(255,201,74,.18)'; g.beginPath(); g.arc(x, y + s * 0.12, s * 0.34, 0, 7); g.fill(); g.fillStyle = k % 3 === 1 ? '#ff9d6b' : '#ffdf8c'; g.beginPath(); g.ellipse(x, y + s * 0.12, s * 0.09, s * 0.12, 0, 0, 7); g.fill(); });
}

/* Tickets : un par barque, avec la recette et les gestes de chaque ingrédient */
function tickets(g, m, ho) {
  const T = VUE.tk;
  m.barques.forEach((q, n) => {
    const x = T.x + T.dx * n, y = T.y + T.dy * n, b = q.p, f = b && b.e === 0 ? b.t / b.T : 0;
    if (!b || b.e) { g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1.5; g.setLineDash([5, 5]); g.beginPath(); g.roundRect(x + 1, y + 1, T.w - 2, T.h - 2, 8); g.stroke(); g.setLineDash([]); return; }
    const urg = f < 0.3, dx = urg ? Math.sin(ho * 22) * 1.5 : 0;
    g.fillStyle = '#fffdf5'; g.beginPath(); g.roundRect(x + dx, y, T.w, T.h, 7); g.fill();
    g.fillStyle = FANION[n]; g.beginPath(); g.roundRect(x + dx, y, 9, T.h, [7, 0, 0, 7]); g.fill();
    const l = PLATS[b.r].i, iw = (T.w - 14) / Math.max(2, l.length), z = Math.min(iw * 0.96, T.h * 0.56);
    l.forEach((k, i) => {
      const cx = x + dx + 11 + iw * (i + 0.5), cy = y + z * 0.54 + 1; objet(g, ing(k, 0), cx, cy, z);
      const ge = [INGR[k].c ? 'c' : 0, INGR[k].f || 0].filter(Boolean), gz = Math.min(iw * 0.48, T.h * 0.3); ge.forEach((a, u) => geste(g, a, cx + (u - (ge.length - 1) / 2) * gz * 1.05, y + T.h * 0.7, gz));
    });
    const bw = T.w - 18; g.fillStyle = '#d5dbd6'; g.beginPath(); g.roundRect(x + dx + 13, y + T.h - 9, bw, 5, 3); g.fill(); g.fillStyle = urg ? '#dd4433' : f < 0.55 ? '#f0a020' : '#2f8f55'; g.beginPath(); g.roundRect(x + dx + 13, y + T.h - 9, Math.max(5, bw * f), 5, 3); g.fill();
  });
}

/* Effets passagers : gains, éclaboussures, éclats */
function ajouterFx(type, i, v, d) { FX.push({ type, x: i % COLS + 0.5, y: ((i / COLS) | 0) + 0.3, v, t: 0, d: d || 0.9 }); if (FX.length > 60) FX.shift(); }
function effets(g, dt, s) {
  for (let k = FX.length - 1; k >= 0; k--) {
    const e = FX[k]; e.t += dt; const u = e.t / e.d; if (u >= 1) { FX.splice(k, 1); continue; }
    const x = X(e.x), y = Y(e.y); g.globalAlpha = Math.min(1, 2 * (1 - u));
    if (e.type === 'texte') { g.font = `800 ${Math.max(15, s * (e.v[2] || 0.52))}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = ENCRE; const tx = Math.max(60, Math.min(VUE.w - 60, x)); g.strokeText(e.v[0], tx, y - u * s * 0.9); g.fillStyle = e.v[1]; g.fillText(e.v[0], tx, y - u * s * 0.9); }
    else for (let i = 0; i < 9; i++) { const a = i * 0.7 + e.x, r = s * (0.15 + u * 0.75); g.fillStyle = e.v; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 + u * u * s * 0.4, s * 0.075 * (1.2 - u), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
}
