/* ===== Dessins du peuple moderne (Nitro, Néopolis) : bâtiments, unités communes, char et hélicoptère =====
   Appelés par 07-sprites.js quand le style est « modern ». Mêmes repères : (fx, fy) = coin haut gauche de l'emprise ; unité tournée vers la droite, pieds en (0, 0). */
const NEON = { pink: '#ff4fb0', cyan: '#3fe0ff', lit: '#ffd98a', glass: '#2b3a5a', dark: '#161b2e', steel: '#8d96a8' };
/* Tube de néon : halo large puis trait vif */
function neonL(c, pts, col, lw) {
  for (const [w, a] of [[(lw || 1.4) * 4, 0.22], [(lw || 1.4) * 2.2, 0.4], [lw || 1.4, 1]]) {
    c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.strokeStyle = a < 1 ? rgba(col, a) : col; c.lineWidth = w; c.stroke();
  }
}
function glow(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 0.5, x, y, r); g.addColorStop(0, rgba(col, 0.75)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); C_(c, x, y, r * 0.22, '#ffffff'); }
function lights(c, x, y, w, h, nx, ny, seed) {
  const r = mulberry32(seed), dx = w / nx, dy = h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = r(); R_(c, x + i * dx + dx * 0.18, y + j * dy + dy * 0.2, dx * 0.64, dy * 0.6, v < 0.45 ? NEON.lit : v < 0.62 ? '#9be8ff' : NEON.glass); }
}
function palm(c, x, y, h) {
  L_(c, x, y, x + 1.5, y - h, '#7a5a3a', 2.2);
  for (let k = 0; k < 6; k++) { const a = -Math.PI * (0.02 + k * 0.19); c.beginPath(); c.moveTo(x + 1.5, y - h); c.quadraticCurveTo(x + 1.5 + Math.cos(a) * 7, y - h + Math.sin(a) * 8 - 2, x + 1.5 + Math.cos(a) * 11, y - h + Math.sin(a) * 5 + 4); c.strokeStyle = k % 2 ? '#2f8f5a' : '#3fb06d'; c.lineWidth = 2; c.stroke(); }
}
function shutter(c, x, y, w, h, e) { R_(c, x, y, w, h, '#59627b', e); for (let k = 3; k < h; k += 3) L_(c, x + 1, y + k, x + w - 1, y + k, 'rgba(15,18,34,0.35)', 0.8); }
function tyres(c, x, y, n) { for (let k = 0; k < n; k++) { E_(c, x, y - k * 3.4, 5, 2.6, '#1b1e2a'); E_(c, x, y - k * 3.4 - 0.6, 2, 0.9, '#4d5468'); } }

function drawModernBuilding(c, t, col, fx, fy) {
  const S = STY.modern, e = S.edge;
  if (t === 'house') {
    shadowBox(c, fx + 8, fy + 14, 48, 44, 34);
    const yF = flatBox(c, fx + 8, fy + 22, 48, 36, 34, S.wall, S.stoneTop, e);
    lights(c, fx + 10, yF + 5, 44, 19, 5, 2, 11);
    R_(c, fx + 27, yF + 25, 10, 9, S.dark, e, 0.7); R_(c, fx + 8, yF, 48, 3.2, col);
    P_(c, [fx + 23, yF + 25, fx + 41, yF + 25, fx + 39, yF + 21.5, fx + 25, yF + 21.5], col, e, 0.6);
    R_(c, fx + 13, yF - 24, 11, 8, '#b7bdca', e, 0.8); C_(c, fx + 18.5, yF - 20, 2.6, '#6b7386'); // climatiseur
    R_(c, fx + 41, yF - 29, 9, 11, '#8a6a4a', e, 0.8); P_(c, [fx + 40, yF - 29, fx + 45.5, yF - 34, fx + 51, yF - 29], '#5f4932', e, 0.7); // réservoir
  } else if (t === 'city') {
    shadowBox(c, fx + 12, fy + 26, 104, 92, 60);
    flatBox(c, fx + 4, fy + 40, 120, 84, 4, S.stone, S.stoneTop, e);
    for (let k = 1; k < 6; k++) L_(c, fx + 4 + k * 20, fy + 108, fx + 4 + k * 20, fy + 120, 'rgba(255,255,255,0.3)', 1);
    let yF = flatBox(c, fx + 12, fy + 50, 36, 54, 52, '#9aa3b8', '#c3c9d6', e); lights(c, fx + 14, yF + 5, 32, 44, 4, 6, 5);
    yF = flatBox(c, fx + 82, fy + 54, 34, 50, 40, '#8b95ad', '#b5bccb', e); lights(c, fx + 84, yF + 5, 30, 32, 4, 4, 8);
    R_(c, fx + 90, yF - 38, 12, 9, '#aab2c2', e, 0.8);
    yF = flatBox(c, fx + 42, fy + 42, 44, 68, 100, '#34486f', '#6d80a8', e); lights(c, fx + 46, yF + 9, 36, 72, 5, 10, 21);
    R_(c, fx + 42, yF, 44, 5, col, e, 0.7);
    neonL(c, [fx + 43, yF + 98, fx + 43, yF + 6], NEON.pink, 1.3); neonL(c, [fx + 85, yF + 98, fx + 85, yF + 6], NEON.cyan, 1.3);
    R_(c, fx + 52, yF + 84, 24, 16, '#bfeeff', e, 0.8); L_(c, fx + 64, yF + 84, fx + 64, yF + 100, S.dark, 1); P_(c, [fx + 47, yF + 84, fx + 81, yF + 84, fx + 78, yF + 79, fx + 50, yF + 79], col, e, 0.8);
    L_(c, fx + 64, yF - 40, fx + 64, yF - 76, '#5b647a', 1.8); L_(c, fx + 59, yF - 56, fx + 69, yF - 56, '#5b647a', 1.2); glow(c, fx + 64, yF - 77, 6, '#ff4a4a');
    palm(c, fx + 18, fy + 121, 22); palm(c, fx + 108, fy + 121, 22);
    banner(c, fx + 34, fy + 121, 30, col); banner(c, fx + 92, fy + 121, 30, col);
  } else if (t === 'store') {
    shadowBox(c, fx + 6, fy + 18, 52, 40, 24);
    const yF = flatBox(c, fx + 6, fy + 18, 52, 38, 24, NEON.steel, '#b8bfcd', e);
    for (let k = 1; k < 5; k++) L_(c, fx + 6 + k * 10.4, yF - 37, fx + 6 + k * 10.4, yF - 1, 'rgba(20,24,44,0.18)', 1);
    R_(c, fx + 6, yF, 52, 4, col); shutter(c, fx + 12, yF + 8, 18, 16, e); R_(c, fx + 36, yF + 9, 6, 15, S.dark, e, 0.7);
    for (const [x, y, k] of [[fx + 34, fy + 61, '#d8573c'], [fx + 41, fy + 52, '#2f8f9d']]) { R_(c, x, y - 8, 20, 9, k, e, 0.9); for (let j = 3; j < 20; j += 3.4) L_(c, x + j, y - 7, x + j, y, 'rgba(0,0,0,0.25)', 0.9); }
  } else if (t === 'barracks') {
    shadowBox(c, fx + 6, fy + 24, 84, 62, 36);
    const yF = flatBox(c, fx + 6, fy + 28, 84, 56, 34, '#434c69', '#69728f', e);
    R_(c, fx + 6, yF, 84, 4, col); shutter(c, fx + 13, yF + 11, 26, 23, e); shutter(c, fx + 45, yF + 11, 26, 23, e); R_(c, fx + 77, yF + 16, 8, 18, S.dark, e, 0.7);
    for (const x of [fx + 13, fx + 45]) for (let k = 0; k < 4; k++) P_(c, [x + k * 6.5, yF + 11, x + k * 6.5 + 3.2, yF + 11, x + k * 6.5 + 1.2, yF + 8, x + k * 6.5 - 2, yF + 8], '#f2c12e');
    // enseigne : engrenage et flamme au néon
    L_(c, fx + 32, yF - 6, fx + 32, yF - 14, '#5b647a', 2); L_(c, fx + 64, yF - 6, fx + 64, yF - 14, '#5b647a', 2); R_(c, fx + 24, yF - 34, 48, 21, NEON.dark, e);
    neonL(c, [fx + 26, yF - 32, fx + 70, yF - 32, fx + 70, yF - 15, fx + 26, yF - 15, fx + 26, yF - 32], NEON.pink, 1.1);
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8; L_(c, fx + 39 + Math.cos(a) * 3.4, yF - 23.5 + Math.sin(a) * 3.4, fx + 39 + Math.cos(a) * 6.2, yF - 23.5 + Math.sin(a) * 6.2, NEON.cyan, 2); } C_(c, fx + 39, yF - 23.5, 3.6, null, NEON.cyan, 1.6);
    neonL(c, [fx + 50, yF - 20, fx + 55, yF - 28, fx + 56, yF - 23, fx + 61, yF - 28, fx + 64, yF - 20], NEON.lit, 1.3);
    tyres(c, fx + 14, fy + 91, 3); tyres(c, fx + 25, fy + 92, 2); R_(c, fx + 80, fy + 82, 8, 10, '#c0392b', e, 0.8); L_(c, fx + 80, fy + 86, fx + 88, fy + 86, 'rgba(255,255,255,0.5)', 1);
  } else if (t === 'temple') { // héliport consacré à Nitro
    shadowBox(c, fx + 8, fy + 22, 80, 68, 46);
    const yF = flatBox(c, fx + 8, fy + 26, 80, 64, 44, '#4a5474', '#737c98', e), cx = fx + 48, cy = yF - 32;
    c.beginPath(); c.ellipse(cx, cy, 31, 25, 0, 0, TAU); c.fillStyle = '#2a3150'; c.fill(); c.strokeStyle = '#f2c12e'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.ellipse(cx, cy, 25, 20, 0, 0, TAU); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1; c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]);
    for (const k of [-1, 1]) L_(c, cx + k * 8, cy - 11, cx + k * 8, cy + 11, '#ffffff', 4); L_(c, cx - 8, cy, cx + 8, cy, '#ffffff', 4);
    for (const [x, y, k] of [[fx + 13, yF - 59, NEON.cyan], [fx + 83, yF - 59, NEON.pink], [fx + 13, yF - 5, NEON.pink], [fx + 83, yF - 5, NEON.cyan]]) glow(c, x, y, 7, k);
    lights(c, fx + 12, yF + 8, 18, 30, 2, 4, 31); lights(c, fx + 66, yF + 8, 18, 30, 2, 4, 33);
    R_(c, fx + 36, yF + 4, 24, 40, NEON.dark, e); R_(c, fx + 41, yF + 27, 14, 17, '#bfeeff', e, 0.7); L_(c, fx + 48, yF + 27, fx + 48, yF + 44, S.dark, 1);
    c.save(); c.beginPath(); c.arc(cx, yF + 17, 8.5, 0, TAU); c.clip(); const g = c.createLinearGradient(0, yF + 8, 0, yF + 26); g.addColorStop(0, '#ffd34f'); g.addColorStop(1, NEON.pink); c.fillStyle = g; c.fillRect(cx - 9, yF + 8, 18, 18); for (let k = 0; k < 4; k++) R_(c, cx - 9, yF + 16 + k * 3, 18, 0.7 + k * 0.4, NEON.dark); c.restore();
    R_(c, fx + 8, yF, 80, 3.4, col); banner(c, fx + 33, fy + 92, 30, col); banner(c, fx + 63, fy + 92, 30, col);
  } else if (t === 'tower') {
    shadowBox(c, fx + 14, fy + 26, 36, 32, 66);
    for (const [a, b] of [[fx + 20, fx + 24], [fx + 44, fx + 40]]) L_(c, a, fy + 40, b, fy, '#59627b', 2.2);
    for (const [a, b] of [[fx + 14, fx + 19], [fx + 50, fx + 45]]) L_(c, a, fy + 58, b, fy + 8, '#7c86a0', 3);
    for (let k = 0; k < 3; k++) { const y = fy + 56 - k * 16, i = k * 1.6; L_(c, fx + 15 + i, y, fx + 48 - i, y - 14, '#6b7590', 1.6); L_(c, fx + 49 - i, y, fx + 16 + i, y - 14, '#6b7590', 1.6); L_(c, fx + 15 + i, y, fx + 49 - i, y, '#7c86a0', 1.6); }
    const yF = flatBox(c, fx + 11, fy - 8, 42, 28, 20, '#4a5474', '#79829e', e);
    R_(c, fx + 14, yF + 5, 36, 8, '#8fe6ff', e, 0.7); for (let k = 1; k < 4; k++) L_(c, fx + 14 + k * 9, yF + 5, fx + 14 + k * 9, yF + 13, S.dark, 1); R_(c, fx + 11, yF + 15, 42, 5, col, e, 0.6);
    glow(c, fx + 20, yF - 16, 9, '#fff2b0'); banner(c, fx + 44, yF - 8, 26, col);
    for (const [x, y] of [[fx + 16, fy + 61], [fx + 25, fy + 62], [fx + 34, fy + 62], [fx + 43, fy + 61], [fx + 21, fy + 57], [fx + 30, fy + 58], [fx + 39, fy + 57]]) { E_(c, x, y, 5, 2.8, '#a8946c'); E_(c, x - 1, y - 0.8, 3, 1.2, '#c4b086'); } // sacs de sable
  } else if (t === 'market') {
    shadowBox(c, fx + 6, fy + 24, 82, 58, 28);
    R_(c, fx + 4, fy + 72, 88, 20, '#5b6275', e, 0.8); for (let k = 0; k < 6; k++) L_(c, fx + 12 + k * 14, fy + 78, fx + 9 + k * 14, fy + 91, 'rgba(255,255,255,0.65)', 1.2);
    const yF = flatBox(c, fx + 8, fy + 24, 80, 52, 28, '#dfe3eb', '#f3f5f9', e);
    R_(c, fx + 13, yF + 12, 46, 14, '#9fe9ff', e, 0.8); for (let k = 1; k < 4; k++) L_(c, fx + 13 + k * 11.5, yF + 12, fx + 13 + k * 11.5, yF + 26, '#5b647a', 1);
    ['#c0392b', '#e0a93a', '#7fa63a', '#d98a3a'].forEach((k, i) => { for (let j = 0; j < 3; j++) C_(c, fx + 16 + i * 11.5 + j * 3, yF + 23, 1.7, k); });
    R_(c, fx + 65, yF + 10, 14, 18, S.dark, e, 0.8); R_(c, fx + 66.5, yF + 11.5, 5, 16, '#bfeeff'); R_(c, fx + 72.5, yF + 11.5, 5, 16, '#bfeeff');
    for (let k = 0; k < 10; k++) { const x = fx + 7 + k * 8.2, f = k % 2 ? '#f6f7fa' : col; P_(c, [x + 1, yF, x + 9, yF, x + 8.2, yF + 8, x, yF + 8], f, 'rgba(20,24,44,0.3)', 0.5); c.beginPath(); c.arc(x + 4.1, yF + 8, 4.1, 0, Math.PI); c.fillStyle = f; c.fill(); }
    R_(c, fx + 32, yF - 34, 32, 20, NEON.dark, e); neonL(c, [fx + 38, yF - 29, fx + 42, yF - 29, fx + 45, yF - 21, fx + 55, yF - 21, fx + 58, yF - 27, fx + 43, yF - 27], NEON.cyan, 1.2); for (const x of [46, 54]) C_(c, fx + x, yF - 18, 1.5, NEON.pink); // chariot
    banner(c, fx + 82, yF - 4, 24, col);
  }
}
/* Ferme : rangs verts sous arroseurs */
function modernFarm(c, col, fx, fy, s) {
  RR_(c, fx + 3, fy + 3, s - 6, s - 6, 4, '#6a5138', 'rgba(30,22,15,0.6)', 1);
  for (let i = 0; i < 7; i++) { const y = fy + 12 + i * 12; L_(c, fx + 7, y, fx + s - 7, y, '#4f3c29', 3); for (let k = 0; k < 11; k++) { const x = fx + 9 + k * 7.6; E_(c, x, y - 2, 3.2, 2.5, k % 3 ? '#5fae45' : '#7fc95a'); C_(c, x - 0.8, y - 3, 0.9, '#c2f09a'); } }
  for (const [x, y] of [[fx + 27, fy + 30], [fx + 66, fy + 66]]) {
    L_(c, x, y, x, y - 11, '#8d96a8', 1.8); C_(c, x, y - 12, 1.8, NEON.cyan);
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x, y - 12); c.quadraticCurveTo(x + k * 9, y - 20, x + k * 15, y - 5); c.strokeStyle = 'rgba(210,240,255,0.75)'; c.lineWidth = 1; c.setLineDash([2.5, 2]); c.stroke(); c.setLineDash([]); }
  }
  banner(c, fx + s - 12, fy + 24, 20, col);
}

/* ----- Unités ----- */
function flash(c, x, y, a, s) { if (a > 0.25) { P_(c, [x, y - 3 * s, x + 2 * s, y - 1 * s, x + 7 * s, y, x + 2 * s, y + 1 * s, x, y + 3 * s, x + 0.6 * s, y], '#ffe27a'); C_(c, x + 1.4 * s, y, 1.4 * s, '#ffffff'); } }
function wheel(c, x, y, r, a) { C_(c, x, y, r, '#1b1e2a'); C_(c, x, y, r * 0.55, '#8d96a8'); L_(c, x - Math.cos(a) * r * 0.5, y - Math.sin(a) * r * 0.5, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, '#3a4157', 1); }
function tracks(c, x0, x1, y, h, roll, n) {
  RR_(c, x0, y - h, x1 - x0, h, h / 2, '#23262f', 'rgba(0,0,0,0.6)', 0.8);
  for (let k = 0; k < n; k++) C_(c, x0 + h / 2 + k * (x1 - x0 - h) / (n - 1), y - h / 2, h * 0.3, '#6b7386');
  for (let x = x0 + 2 + ((roll % 4) + 4) % 4; x < x1 - 2; x += 4) { L_(c, x, y - h + 0.3, x, y - h + 1.8, '#5a6072', 1.1); L_(c, x, y - 1.8, x, y - 0.3, '#5a6072', 1.1); }
}
/* Dessine l'unité si elle a une version moderne ; sinon renvoie false */
function drawModernUnit(c, u, col, walk, atk, skin) {
  const t = u.t, e = 'rgba(14,16,30,0.6)', roll = u.moving ? u.anim * 40 : 0;
  if (t === 'villager') { // ouvrier : casque de chantier, gilet jaune
    legs(c, 1, walk, '#3d5078');
    if (u.carry && u.carry.amt > 0) { const cc = { wood: '#8b5a2b', gold: '#f2c94c', food: '#7fc95a' }[u.carry.type] || '#999'; RR_(c, -8.5, -16, 5.5, 8, 1, cc, 'rgba(0,0,0,0.4)', 0.6); }
    torso(c, 1, shade(col, 0.2), e); R_(c, -3.2, -13.6, 2, 7.6, '#e9f55a'); R_(c, 1.2, -13.6, 2, 7.6, '#e9f55a'); L_(c, -3.8, -8.6, 3.8, -8.6, '#e8ecf2', 1.3);
    headC(c, 1, skin); c.beginPath(); c.arc(0.4, -18, 3.9, Math.PI, 0); c.fillStyle = '#ffc52e'; c.fill(); L_(c, -3.4, -18, 5.6, -18, '#e0a21a', 1.3);
    if ((u.st === 'gather' && u.sub === 'work') || (u.st === 'build' && !u.moving && !u.path)) {
      const s = Math.sin(u.work * 30) * 0.7, kind = u.st === 'build' ? 'hammer' : u.lastType;
      if (kind === 'wood') { R_(c, 3, -12, 5, 4, '#e0532e', e, 0.6); P_(c, [8, -11.5 + s, 17, -11 + s, 17, -9.5 + s, 8, -8.8 + s], '#c3cad3', e, 0.5); } // tronçonneuse
      else if (kind === 'gold') { L_(c, 5, -14 + s, 9, -14 + s, '#3a4157', 1.8); R_(c, 5.4, -13 + s, 3.2, 7, '#e0a21a', e, 0.5); L_(c, 7, -6 + s, 7, -0.5 + s, '#c3cad3', 1.5); } // marteau-piqueur
      else if (kind === 'food') { R_(c, 2.5, -9 + Math.sin(u.work * 6), 7, 4, '#a9793f', e, 0.6); for (let k = 0; k < 3; k++) C_(c, 4 + k * 2, -9.4 + Math.sin(u.work * 6), 1.2, '#7fc95a'); }
      else { c.save(); c.translate(3, -11); c.rotate(Math.sin(u.work * 9) * 0.9 - 0.3); L_(c, 0, 0, 9, -2, '#c0392b', 1.8); R_(c, 7, -5, 4, 5, '#8d96a8', e, 0.5); c.restore(); }
    }
  } else if (t === 'hoplite') { // vigile : casque à visière, bouclier transparent, matraque
    legs(c, 1, walk, '#1f2436');
    c.save(); c.translate(-3, -12); c.rotate(-0.9 + atk * 1.9); L_(c, 0, 0, 0, -12, '#11131c', 2.2); c.restore();
    torso(c, 1, '#2d3550', e); R_(c, -4, -12.4, 8, 3.2, col); L_(c, -4, -7.4, 4, -7.4, '#0f1220', 1.6);
    headC(c, 1, skin); c.beginPath(); c.arc(0.4, -17.4, 4.1, Math.PI * 0.95, Math.PI * 2.05); c.fillStyle = '#1f2436'; c.fill(); L_(c, -3.4, -19.4, 3.6, -19.8, col, 1.6); P_(c, [1, -18.4, 4.8, -18, 4.6, -14.8, 1.4, -15], 'rgba(140,225,255,0.6)', 'rgba(20,24,44,0.5)', 0.5);
    const x = 3.4 + atk * 2; RR_(c, x, -18.5, 5.4, 16, 2, 'rgba(195,232,255,0.5)', '#dff4ff', 0.9); R_(c, x, -12.6, 5.4, 3.4, col); L_(c, x + 1.3, -17, x + 1.3, -13.6, 'rgba(255,255,255,0.8)', 1);
  } else if (t === 'archer') { // tireur : casquette, lunettes noires, fusil
    legs(c, 1, walk, '#3b4256'); torso(c, 1, shade(col, 0.05), e); R_(c, -4, -9.4, 8, 1.8, '#23262f'); L_(c, -3, -13.6, 2.6, -8, '#23262f', 1.2);
    headC(c, 1, skin); c.beginPath(); c.arc(0.4, -18, 3.7, Math.PI, 0); c.fillStyle = shade(col, -0.25); c.fill(); L_(c, 1, -18, 6.6, -17.6, shade(col, -0.35), 1.6); L_(c, 1.2, -16.9, 4, -16.8, '#0f1220', 1.8);
    const k = -atk * 1.6; L_(c, -3 + k, -10.6, 2 + k, -12.2, '#5a3d28', 2.6); L_(c, 1 + k, -12, 14 + k, -13.4, '#23262f', 1.9); R_(c, 3.6 + k, -12.2, 1.9, 4, '#23262f'); R_(c, 3 + k, -15, 5, 1.4, '#4d5468'); flash(c, 14.5 + k, -13.4, atk, 0.9);
  } else if (t === 'peltast') { // grenadier : bandana, lance-grenades
    legs(c, 1, walk, '#4c5236'); torso(c, 1, '#77804c', e); for (const x of [-3, -0.4, 2.2]) R_(c, x - 0.8, -9.6, 2, 2.8, '#3f4630'); R_(c, -4.6, -13.6, 2.4, 4, col);
    headC(c, 1, skin); R_(c, -3.2, -20, 7.4, 2.6, col); P_(c, [-3, -19.6, -7, -17.4 + walk, -3, -17.6], col); c.beginPath(); c.arc(0.4, -19.8, 3, Math.PI, 0); c.fillStyle = HAIR.modern; c.fill();
    const k = -atk * 2.4; R_(c, 0 + k, -13.4, 12, 3.6, '#3f4630', e, 0.7); C_(c, 5 + k, -9.6, 2.9, '#2b301f', e, 0.7); R_(c, 11 + k, -14, 2.4, 4.8, '#23262f'); L_(c, 0.5 + k, -10, -2 + k, -7, '#5a3d28', 2.2); flash(c, 13.6 + k, -11.6, atk, 1);
  } else if (t === 'priest') { // secouriste : veste blanche, croix verte
    legs(c, 1, walk, '#2f6fa0'); torso(c, 1, '#f5f7fa', e); R_(c, -4, -8.2, 8, 2.2, col); R_(c, -0.9, -13, 1.8, 4.6, '#22a35a'); R_(c, -2.3, -11.6, 4.6, 1.8, '#22a35a');
    headC(c, 1, skin); c.beginPath(); c.arc(0.4, -18, 3.7, Math.PI, 0); c.fillStyle = '#f5f7fa'; c.fill(); L_(c, -3.3, -18, 5.4, -18, col, 1.5);
    RR_(c, 4.4, -8.6 - atk * 4, 7, 5.4, 1, '#22a35a', e, 0.7); R_(c, 7.3, -7.8 - atk * 4, 1.2, 3.8, '#ffffff'); R_(c, 6, -6.5 - atk * 4, 3.8, 1.2, '#ffffff'); L_(c, 6.4, -9 - atk * 4, 9.4, -9 - atk * 4, '#23262f', 1);
  } else if (t === 'champion') { // colosse : armure lourde, masse de chantier
    const s = 1.22; legs(c, s * 1.1, walk, '#2a3044'); for (const k of [-1, 1]) R_(c, k * 2.1 * s - 1.8, -4.6 * s, 3.6, 4, '#5d6782', e, 0.5);
    torso(c, s * 1.1, '#46506e', e); RR_(c, -3.4 * s, -14.6 * s, 7 * s, 5 * s, 1.5, '#6b7694', e, 0.7); R_(c, -4.4 * s, -8.2 * s, 8.8 * s, 2.4 * s, col); C_(c, 0.2 * s, -12 * s, 1.5, NEON.pink);
    for (const k of [-1, 1]) E_(c, k * 5 * s, -13.6 * s, 3.4, 3, col);
    RR_(c, -3.4 * s, -21.6 * s, 7.6 * s, 7.4 * s, 2.6, '#333b54', e, 0.8); L_(c, 0, -18 * s, 4 * s, -18 * s, NEON.pink, 2.2);
    c.save(); c.translate(5 * s, -11 * s); c.rotate(-0.55 + atk * 1.9); L_(c, 0, 5, 0, -15, '#8a6a3a', 2.4); R_(c, -4.6, -20, 9.4, 6.4, '#8d96a8', e, 0.9); R_(c, -4.6, -18, 9.4, 1.8, '#f2c12e'); c.restore();
  } else if (t === 'cavalier') { // motard
    if (u.moving) for (let k = 0; k < 2; k++) C_(c, -16 - k * 4 - (u.anim * 30 % 3), -5 + k, 1.8 - k * 0.5, 'rgba(210,214,224,0.5)');
    wheel(c, -9, -4.6, 4.8, roll); wheel(c, 10, -4.6, 4.8, roll);
    L_(c, 10, -4.6, 6, -15, '#c3cad3', 1.8); L_(c, -9, -4.6, -1, -7, '#5d6782', 2.6); L_(c, -13, -5.6, -3, -5, '#c3cad3', 2);
    P_(c, [-10, -11, -2, -10, 3, -14, 7.4, -13, 5.4, -7.4, -3, -5], col, e, 0.8); RR_(c, -10, -12.6, 9, 2.8, 1.4, '#1f2436'); C_(c, -0.4, -7, 2.3, '#8d96a8', e, 0.6); C_(c, 8.6, -13, 1.7, '#fff2b0');
    L_(c, -4, -12, 1, -7, '#23262f', 2.8); P_(c, [-7, -13, -1.6, -13, 1.6, -21, -3.6, -22.4], '#2b2f3d', e, 0.7); L_(c, 0, -19.6, 6, -15.6, '#2b2f3d', 2.4); L_(c, -4.6, -17.4, 0, -16.4, col, 1.6);
    C_(c, 0.6, -25, 4, col, e, 0.8); P_(c, [1, -26.4, 4.7, -25.8, 4.2, -23, 1.6, -23.4], '#0f1220'); L_(c, 2, -25.6, 3.8, -25.4, '#9be8ff', 0.8);
    c.save(); c.translate(-1, -19); c.rotate(0.5 + atk * 1.5); L_(c, 0, 0, 0, -12, '#b98a4e', 2.2); L_(c, 0, -8, 0, -13, '#d3a764', 2.8); c.restore(); // batte
  } else if (t === 'ram') { // bulldozer
    const k = atk * 5; tracks(c, -13, 9, 0, 7, roll, 4);
    P_(c, [-12, -7, 9, -7, 9, -13, 3, -14, -12, -14], '#f2b01e', e, 0.9); P_(c, [-11, -14, -10, -25, 0, -25, 2, -14], '#f2b01e', e, 0.9); P_(c, [-8.6, -15, -8, -23, -1.6, -23, -0.2, -15], '#9fe0f5', e, 0.6); R_(c, -12, -27, 14, 2.6, col, e, 0.6);
    L_(c, 5, -15, 5, -21, '#3a4157', 2); L_(c, 4, -6, 13 + k, -5, '#c98c10', 2.4); P_(c, [12 + k, -14, 15 + k, -13, 16.5 + k, -6, 18 + k, -0.5, 13 + k, -0.5, 13 + k, -7], '#b8bfcd', e, 0.9);
  } else if (t === 'catapult') { // obusier
    const k = -atk * 5; L_(c, -4, -6, -16, -1, '#5a6340', 3); L_(c, -16, -1, -18, -3, '#3f4630', 2.4);
    c.save(); c.translate(-1, -11); c.rotate(-0.42); R_(c, -8 + k, -2.4, 9, 5, '#4c5536', e, 0.8); R_(c, 0 + k, -1.7, 19, 3.4, '#6b7550', e, 0.8); R_(c, 17 + k, -2.6, 4, 5.2, '#3f4630', e, 0.7); flash(c, 21.5 + k, 0, atk, 1.9); c.restore();
    P_(c, [3, -3, 1, -17, 6, -18.4, 8, -3.4], '#7c875c', e, 0.9); P_(c, [2.2, -9, 1.6, -13, 6.6, -14, 7.2, -9.6], col); wheel(c, 0, -5, 5.2, roll);
  } else if (t === 'tank') {
    const k = -atk * 4;
    E_(c, 0, -1, 20, 5, rgba(NEON.pink, 0.28)); tracks(c, -19, 19, 0, 9, roll, 6);
    P_(c, [-19, -8, -16, -14.5, 14, -14.5, 20, -8], '#5b6678', e, 1); L_(c, -15, -11, 15, -11, NEON.pink, 1.3); R_(c, -18, -13.4, 4, 3, '#3a4157');
    R_(c, 8 + k, -21.4, 17, 3.2, '#4a5468', e, 0.8); R_(c, 23 + k, -22.4, 4, 5.2, '#343c4e', e, 0.7); flash(c, 28 + k, -19.8, atk, 2.3);
    P_(c, [-10, -14.5, -8, -23, 6, -24, 11, -18, 9, -14.5], col, e, 1); P_(c, [-7, -22, 5, -23, 7, -21, -6.4, -20], shade(col, 0.3)); E_(c, -2, -24, 4, 1.7, shade(col, -0.3));
    L_(c, -7, -22, -10, -35, '#2b2f3d', 1); C_(c, -10, -35, 1.1, NEON.cyan);
  } else if (t === 'heli') {
    const rt = (G ? G.time : 0) * 34 + (u.id || 0), tilt = u.moving ? 0.12 : 0; c.save(); c.rotate(tilt);
    P_(c, [-6, -15, -24, -18, -24, -15.6, -6, -9], shade(col, -0.2), e, 0.8); P_(c, [-22, -17, -27, -25, -23.6, -25, -19, -17], col, e, 0.8);
    c.beginPath(); c.arc(-25, -19, 4.4, 0, TAU); c.fillStyle = 'rgba(210,220,235,0.3)'; c.fill(); L_(c, -25 - Math.cos(rt * 1.7) * 4.2, -19 - Math.sin(rt * 1.7) * 4.2, -25 + Math.cos(rt * 1.7) * 4.2, -19 + Math.sin(rt * 1.7) * 4.2, '#e8ecf2', 1);
    L_(c, -7, -1, 9, -1, '#2b2f3d', 1.6); L_(c, -4, -6, -5, -1, '#2b2f3d', 1.3); L_(c, 5, -6, 6, -1, '#2b2f3d', 1.3);
    c.beginPath(); c.moveTo(-9, -12); c.quadraticCurveTo(-7, -20, 3, -20); c.quadraticCurveTo(13, -19, 15, -11); c.quadraticCurveTo(13, -5.6, 2, -5.4); c.quadraticCurveTo(-8, -6, -9, -12); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = e; c.lineWidth = 1; c.stroke();
    c.beginPath(); c.moveTo(4, -18.6); c.quadraticCurveTo(12, -17.6, 13.8, -11.4); c.lineTo(5, -11.4); c.closePath(); c.fillStyle = '#a9ecff'; c.fill(); c.strokeStyle = e; c.stroke(); R_(c, -4.6, -16.6, 6, 6.2, '#22293d', e, 0.7); L_(c, -8.4, -9, 13.6, -9, NEON.pink, 1.2);
    L_(c, 6, -5, 14, -4, '#23262f', 2); flash(c, 14.5, -4, atk, 1); L_(c, 1, -20, 1, -24, '#2b2f3d', 2);
    c.beginPath(); c.ellipse(1, -24.6, 21, 3.4, 0, 0, TAU); c.fillStyle = 'rgba(215,225,240,0.28)'; c.fill(); L_(c, 1 - Math.cos(rt) * 21, -24.6 - Math.sin(rt) * 3, 1 + Math.cos(rt) * 21, -24.6 + Math.sin(rt) * 3, 'rgba(30,34,48,0.8)', 1.6); C_(c, 1, -24.6, 1.6, '#2b2f3d');
    c.restore();
  } else return false;
  return true;
}
