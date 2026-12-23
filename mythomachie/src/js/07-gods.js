/* ===== Dessins propres à chaque dieu : troupes d'élite, avatars, éclairs, rayons et pouvoirs ultimes =====
   Mêmes repères que 07-sprites.js : unité tournée vers la droite, pieds en (0, 0). */
const GOD_COL = { zeus: '#bfe0ff', odin: '#c79bff', ra: '#ffd35a', nitro: '#ff4fb0' };
const RAINBOW = ['#ff5a5a', '#ff9d3c', '#ffe14f', '#62d66a', '#4fb7ff', '#a06bff'];
/* Trait en zigzag de (x0, y0) à (x1, y1) : foudre tenue en main ou arc électrique */
function zig(c, x0, y0, x1, y1, amp, n, rnd) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
  c.beginPath(); c.moveTo(x0, y0);
  for (let k = 1; k < n; k++) { const f = k / n, a = rnd ? (rnd() - 0.5) * 2 * amp : (k % 2 ? amp : -amp); c.lineTo(x0 + (x1 - x0) * f + nx * a, y0 + (y1 - y0) * f + ny * a); }
  c.lineTo(x1, y1);
}
function boltStick(c, x0, y0, x1, y1, w) {
  zig(c, x0, y0, x1, y1, w * 1.5, 5); c.strokeStyle = 'rgba(120,180,255,0.45)'; c.lineWidth = w * 2.6; c.stroke();
  zig(c, x0, y0, x1, y1, w * 1.5, 5); c.strokeStyle = '#f4fbff'; c.lineWidth = w; c.stroke();
}
function raven(c, x, y, fl) { P_(c, [x - 1, y, x - 7, y - 3 - fl * 4, x - 4, y + 1], '#1b1e2a'); P_(c, [x + 1, y, x + 7, y - 3 - fl * 4, x + 4, y + 1], '#1b1e2a'); E_(c, x, y, 3.4, 1.7, '#23273a'); P_(c, [x + 3, y - 0.8, x + 5.6, y, x + 3, y + 0.6], '#8d96a8'); }

/* Dessine l'unité si elle appartient en propre à un dieu ; sinon renvoie false */
function drawGodUnit(c, u, col, walk, atk, skin) {
  const t = u.t, e = 'rgba(30,24,30,0.6)';
  if (t === 'kera') { // Porte-foudre : bronze, cape d'orage, foudre à trois pointes
    const s = 1.18; P_(c, [-3 * s, -14 * s, 1 * s, -14 * s, -3.5 * s - walk, -1.5, -8.5 * s - walk, -2.5], '#2b3f7a', e, 0.7); L_(c, -7 * s - walk, -3, -3 * s - walk, -2, '#bfe0ff', 1.1);
    legs(c, s, walk, '#6d5640'); for (const k of [-1, 1]) R_(c, k * 1.9 * s - 1.4, -4.4 * s, 2.8, 3.6, '#c99a3f');
    torso(c, s, '#c99a3f', e); L_(c, 0, -13.4 * s, 0, -8.4 * s, 'rgba(60,40,15,0.45)', 0.9); R_(c, -4 * s, -8.4 * s, 8 * s, 3 * s, col);
    headC(c, s, skin); helmet(c, s, 'greek', '#dff1ff', 'hoplite');
    c.save(); c.translate(4.6 * s, -11 * s); c.rotate(0.3 + atk * 1.3); boltStick(c, 0, 9, 0, -14, 2); for (const k of [-1, 1]) boltStick(c, 0, -8, k * 5, -17, 1.3); c.restore();
    shieldDisc(c, -2.6 * s, -8.6 * s, 5.2, col, '#c99a3f'); P_(c, [-3.6 * s, -12.4 * s, -1.6 * s, -9 * s, -3 * s, -9 * s, -2 * s, -5.6 * s, -4.4 * s, -8.8 * s, -3 * s, -8.8 * s], '#f4fbff');
  } else if (t === 'ulf') { // Ulfhednar : torse nu, peau de loup, deux haches ; ses yeux rougeoient quand il est blessé
    const s = 1.15, rage = u.mhp ? clamp(1.2 - u.hp / u.mhp, 0, 1) : 0.2, f = '#7d838c', f2 = '#5a6069';
    P_(c, [-4.4 * s, -15 * s, 2 * s, -15 * s, -1 * s - walk, -3, -9 * s - walk, -2.5], f2, e, 0.7); // peau dans le dos
    legs(c, s, walk, '#5b4330'); torso(c, s, skin, e); L_(c, -3.4 * s, -13 * s, 3.4 * s, -7 * s, '#4a3524', 1.8); R_(c, -4 * s, -8.2 * s, 8 * s, 2.8 * s, col); L_(c, 1 * s, -12.6 * s, 3 * s, -10.6 * s, '#3f6f9e', 1.1);
    for (const k of [-1, 1]) E_(c, k * 4.4 * s, -13.6 * s, 3, 2.6, f);
    headC(c, s, skin); P_(c, [-2.2 * s, -14.4 * s, 3.6 * s, -14.6 * s, 2 * s, -11.4 * s], '#c98a4a'); // barbe
    P_(c, [-4 * s, -16 * s, -3.6 * s, -21 * s, -2.6 * s, -25 * s, -0.8 * s, -21.6 * s, 1.4 * s, -21.8 * s, 2.6 * s, -25 * s, 3.8 * s, -20.6 * s, 8.4 * s, -18.8 * s, 8 * s, -17.2 * s, 3.6 * s, -17.4 * s], f, e, 0.8);
    C_(c, 7.8 * s, -18.2 * s, 1.1, '#1b1e2a'); C_(c, 4 * s, -19.4 * s, 1.1 + rage * 0.6, rage > 0.45 ? '#ff4a36' : '#f2c94c');
    for (const k of [0, 1]) { c.save(); c.translate((k ? 5 : -2) * s, -10.5 * s); c.rotate((k ? 0.35 : -1.05) + atk * (k ? 1.4 : 1.5)); L_(c, 0, 4, 0, -11, '#6b4a2b', 2); P_(c, [0, -12, 6, -13.5, 7.4, -8.6, 5.4, -5, 0, -7], '#c3cad3', 'rgba(40,40,50,0.6)', 0.7); c.restore(); }
  } else if (t === 'mirror') { // Miroitier : lin blanc, grand miroir de bronze poli tourné vers l'ennemi
    legs(c, 1.05, walk, '#a5744a'); P_(c, [-4.4, -9, 4.4, -9, 5, -3.4, -5, -3.4], '#fbf6e8', e, 0.7); R_(c, -1.4, -9, 2.8, 6, col);
    torso(c, 1.05, skin, e); c.beginPath(); c.arc(0, -14, 5, 0.1, Math.PI - 0.1); c.strokeStyle = '#e0b23e'; c.lineWidth = 2.2; c.stroke();
    headC(c, 1.05, skin); c.beginPath(); c.arc(0.4, -18.4, 3.8, Math.PI * 1.02, Math.PI * 1.98); c.fillStyle = '#1d1712'; c.fill(); L_(c, -3.2, -19, 4, -19, '#e0b23e', 1.3); C_(c, 4.2, -20.4, 1.2, '#ffd35a');
    const lit = atk > 0.05 || (G && u.o != null && G.pl[u.o] && G.pl[u.o].zen), mx = 8.6, my = -14;
    L_(c, 6, -1, 7.6, -8, '#8a6a3a', 1.8); if (lit) { const g = c.createRadialGradient(mx, my, 1, mx, my, 16); g.addColorStop(0, 'rgba(255,240,170,0.85)'); g.addColorStop(1, 'rgba(255,190,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(mx, my, 16, 0, TAU); c.fill(); }
    c.beginPath(); c.ellipse(mx, my, 4.4, 7.6, 0.12, 0, TAU); c.fillStyle = '#b8822e'; c.fill(); c.strokeStyle = e; c.lineWidth = 0.8; c.stroke(); c.beginPath(); c.ellipse(mx + 0.4, my, 3.2, 6.2, 0.12, 0, TAU); c.fillStyle = lit ? '#fff6cf' : '#f0c96a'; c.fill(); L_(c, mx - 1, my + 3.4, mx + 1.8, my - 4, 'rgba(255,255,255,0.8)', 1.1);
    L_(c, 2, -12, 6.6, -12.5, skin, 2.2);
  } else if (t === 'heist') { // Braqueur : cagoule, sac plein de billets, pistolet-mitrailleur
    legs(c, 1.05, walk, '#23283a'); c.save(); c.translate(-6.4, -8 + Math.abs(walk) * 0.8); RR_(c, -5, -4.6, 9, 9, 3, '#4a4f3a', e, 0.8); L_(c, -4, -1, 3.4, -1, '#2d3124', 1.1); for (const [x, r] of [[-3, -0.4], [-0.4, 0.1], [2, 0.5]]) { c.save(); c.translate(x, -4.6); c.rotate(r); R_(c, -1.7, -4, 3.4, 4.6, '#6fbf73', e, 0.5); C_(c, 0, -2, 0.9, '#dff2d8'); c.restore(); } c.restore();
    torso(c, 1.05, '#343b54', e); L_(c, -4, -13, 3.6, -7, '#4a4f3a', 1.6); R_(c, -4.2, -8.4, 8.4, 2.2, col);
    C_(c, 0.4, -17.8, 3.8, shade(col, -0.35), e, 0.7); RR_(c, 0.6, -19.4, 3.8, 2.4, 1, skin); C_(c, 3, -18.2, 0.7, '#0f1220');
    const k = -atk * 1.4; L_(c, 1, -12, 5 + k, -11.4, '#343b54', 2.4); R_(c, 4 + k, -13.6, 7, 2.8, '#23262f', e, 0.5); R_(c, 6 + k, -11, 1.8, 4.4, '#23262f'); L_(c, 11 + k, -12.4, 13.6 + k, -12.4, '#4d5468', 1.6); flash(c, 14 + k, -12.4, atk, 0.9);
  } else if (t === 'azeus') { // Zeus incarné : géant drapé sur un nuage, foudre au poing
    const s = 2.5, bob = Math.sin((u.anim || 0) * 2.4) * 1.2, w = '#f5f1e6', cl = '#dfe6f2';
    glowDisc(c, 0, -30, 40, '#bfe0ff', 0.32);
    for (const [x, y, r] of [[-15, -2, 7], [-6, 0, 9], [6, 0, 9], [15, -2, 7], [0, -5, 9]]) C_(c, x, y, r, cl); for (const [x, y, r] of [[-12, -5, 5], [2, -8, 6], [12, -5, 5]]) C_(c, x, y, r, '#ffffff');
    c.translate(0, -4 + bob); P_(c, [-10, -32, 9, -32, 13, -3, -13, -3], w, e, 1); for (const x of [-6, -1, 5]) L_(c, x, -26, x * 1.4, -5, 'rgba(120,110,90,0.35)', 1.2);
    P_(c, [-10, -34, -3, -35, 10, -12, 11, -5, 4, -8], col, e, 0.8); R_(c, -10, -17, 20, 2.6, '#e0b23e');
    P_(c, [-9, -35, 9, -35, 8, -25, -8, -26], skin, e, 0.8); L_(c, -9, -33, -13, -21, skin, 5.4); // torse et bras gauche
    C_(c, 1, -43, 7, skin, e, 0.8); P_(c, [-5, -42, 8, -43, 7, -35, 2, -29, -4, -34], '#eef1f6', e, 0.6); c.beginPath(); c.arc(0.6, -45, 7.4, Math.PI * 0.95, Math.PI * 1.98); c.fillStyle = '#eef1f6'; c.fill();
    for (let k = 0; k < 6; k++) E_(c, -5 + k * 2.4, -49 - Math.sin(k * 0.6) * 1.6, 2, 1.2, '#e8c45a'); C_(c, 4.4, -44, 1.1, atk > 0.05 ? '#8fd0ff' : '#2b3f7a'); L_(c, 2, -46.4, 7, -46.8, '#cfd4de', 1.6);
    c.save(); c.translate(9, -33); c.rotate(-0.9 + atk * 1.7); L_(c, 0, 0, 3, -13, skin, 5); boltStick(c, -7, -7, 13, -25, 2.6); c.restore();
  } else if (t === 'aodin') { // Odin sur Sleipnir : huit pattes, chapeau, lance, deux corbeaux
    const hc = '#aab3c2', g = walk * 4; c.save(); c.scale(1.45, 1.45);
    for (const [x, ph] of [[-10, 1], [-8, -0.6], [-6, -1], [-4, 0.5], [4, 0.7], [6, -1], [8, -0.5], [10, 1]]) L_(c, x, -11, x + g * ph, -0.4, shade(hc, ph > 0 ? -0.12 : -0.35), 2.2);
    c.beginPath(); c.moveTo(-12, -15); c.quadraticCurveTo(-19, -12, -17, -4); c.strokeStyle = '#eef1f6'; c.lineWidth = 3; c.stroke();
    E_(c, 0, -14.5, 12.8, 5.8, hc); P_(c, [6, -17, 9.5, -27, 14.5, -28, 13, -22, 10, -13], hc); E_(c, 14.6, -26.8, 4.8, 2.7, hc); L_(c, 7, -18.6, 10, -27.4, '#eef1f6', 2.4); C_(c, 14.4, -27.6, 0.8, '#7de8ff');
    P_(c, [-8, -20, 5, -20, 6, -13, -9, -13], '#3b4a6b', e, 0.7); P_(c, [-2, -31, 3, -31, 0, -14, -12 - g * 0.4, -10, -8, -22], shade(col, -0.12), e, 0.8); RR_(c, -3.4, -31, 7.4, 11, 2.2, '#5d6782', e, 0.7); L_(c, -3, -24, 3.6, -24, '#c9a46a', 1.4);
    C_(c, 0.8, -34.6, 3.6, skin, e, 0.6); P_(c, [-2, -34, 4.4, -34, 3, -27.6, -0.6, -28.4], '#dfe3ea'); E_(c, 0.6, -37, 7.4, 1.7, '#39445f'); P_(c, [-3, -37.4, 0, -43, 3.8, -37.4], '#39445f'); L_(c, 0.6, -35.4, 4.2, -35, '#1b1e2a', 1.5); C_(c, 3, -33.8, 0.7, '#7de8ff');
    const th = atk * 6; L_(c, -11 + th, -22, 20 + th, -34, '#8a6a3a', 1.8); P_(c, [26 + th, -36.3, 18.6 + th, -36, 20.4 + th, -31.4], '#e6eef7', '#7de8ff', 0.9); C_(c, 2, -26.6, 2, skin); c.restore();
    const a = (u.anim || 0) * 1.7, fl = Math.sin((u.anim || 0) * 11); raven(c, Math.cos(a) * 24, -58 + Math.sin(a) * 7, fl); raven(c, -Math.cos(a) * 24, -54 - Math.sin(a) * 7, -fl);
  } else if (t === 'ara') { // Barque solaire : Râ à tête de faucon à la barre, disque en feu
    const sw = Math.sin((u.anim || 0) * 3), gold = '#e8b93c'; glowDisc(c, 2, -34, 44, '#ffc94a', 0.42);
    for (let k = -2; k <= 2; k++) L_(c, k * 7, -9, k * 9 + sw * 3, 3, 'rgba(255,214,110,0.55)', 2); // rames de lumière
    c.beginPath(); c.moveTo(-31, -26); c.quadraticCurveTo(-25, -6, -8, -6); c.lineTo(10, -6); c.quadraticCurveTo(26, -6, 32, -30); c.quadraticCurveTo(24, -15, 10, -15); c.lineTo(-8, -15); c.quadraticCurveTo(-24, -15, -31, -26); c.closePath(); c.fillStyle = gold; c.fill(); c.strokeStyle = 'rgba(80,50,10,0.7)'; c.lineWidth = 1.1; c.stroke();
    c.beginPath(); c.moveTo(-26, -15); c.quadraticCurveTo(-18, -9.6, -7, -9.6); c.lineTo(9, -9.6); c.quadraticCurveTo(21, -9.6, 27, -17); c.strokeStyle = col; c.lineWidth = 2.8; c.stroke();
    E_(c, -31.6, -28.4, 3.2, 3.8, '#2f63b0'); E_(c, 32.6, -32.4, 3.2, 3.8, '#2f63b0'); for (const x of [-10, 12]) L_(c, x, -15, x, -31, '#8a5a24', 1.6); P_(c, [-13, -31, 15, -31, 13, -35, -11, -35], col, e, 0.7); // dais
    P_(c, [-3, -16, 6, -16, 4.6, -28, -1.6, -28], '#fbf6e8', e, 0.7); R_(c, -2, -22, 6.8, 2, gold); C_(c, 2, -38.6, 4.4, '#7a4a24', e, 0.6); P_(c, [5.4, -40.4, 10.6, -37.6, 5.6, -36.4], '#e8b93c', e, 0.5); C_(c, 3.6, -39.4, 1, '#0f0c08'); P_(c, [-2.4, -40, -4, -31, 0, -31, 1, -35.6], '#2f63b0');
    const g = c.createRadialGradient(2, -51, 1, 2, -51, 11); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.55, '#ffcf4a'); g.addColorStop(1, '#ff8a2a'); C_(c, 2, -51, 8.6 + atk * 1.6, g); for (let k = 0; k < 10; k++) { const a = k * TAU / 10 + (u.anim || 0) * 0.5; L_(c, 2 + Math.cos(a) * 11, -51 + Math.sin(a) * 11, 2 + Math.cos(a) * (14 + atk * 4), -51 + Math.sin(a) * (14 + atk * 4), '#ffd35a', 1.8); }
  } else if (t === 'anitro') { // Nitro au volant : camion géant, flammes peintes, échappements en feu
    const roll = u.moving ? u.anim * 26 : 0, hop = u.moving ? Math.sin(u.anim * 16) * 1.1 : 0, k = atk * 5;
    E_(c, 0, -1, 30, 7, rgba(NEON.pink, 0.3)); c.save(); c.translate(k, hop); L_(c, -16, -12, -14, -23, '#8d96a8', 3); L_(c, 17, -12, 15, -23, '#8d96a8', 3); L_(c, -16, -16, 17, -16, '#5d6782', 3.4);
    P_(c, [-29, -20, -29, -29, -13, -30, -8, -42, 8, -42, 14, -31, 28, -29, 31, -20], col, e, 1.1); P_(c, [-10, -31, -6, -39.6, 0, -39.6, 0, -31], '#a9ecff', e, 0.8); P_(c, [2, -31, 2, -39.6, 6.6, -39.6, 11, -31], '#a9ecff', e, 0.8);
    C_(c, 5.4, -34.4, 2.9, SKINS[1]); L_(c, 5, -35, 8.6, -34.8, '#0f1220', 1.7); c.beginPath(); c.arc(5.2, -35.8, 3, Math.PI, 0); c.fillStyle = NEON.pink; c.fill(); // Nitro : lunettes noires et crête rose
    P_(c, [31, -21, 14, -22, 20, -25, 6, -23.4, 12, -28, -4, -24, 2, -29, -13, -23, -13, -20.4, 31, -20.4], '#ffb02e'); P_(c, [31, -20.6, 18, -21, 22, -23, 8, -21.6, 11, -20.4], '#ffe27a');
    R_(c, 27, -27, 4.4, 3.4, '#fff2b0', e, 0.6); RR_(c, 26, -21.4, 8, 4, 1.4, '#d5dbe4', e, 0.8); for (const x of [-22, -18]) { L_(c, x, -29, x - 2, -44, '#c3cad3', 2.8); if (G) P_(c, [x - 4, -44, x - 3 - Math.random() * 3, -51 - Math.random() * 5, x - 0.6, -44], Math.random() < 0.5 ? '#ff8a2a' : '#ffd35a'); }
    c.restore(); for (const x of [-17, 18]) { C_(c, x, -11, 12, '#1b1e2a', 'rgba(0,0,0,0.6)', 1); for (let q = 0; q < 10; q++) { const a = q * TAU / 10 + roll; L_(c, x + Math.cos(a) * 9.4, -11 + Math.sin(a) * 9.4, x + Math.cos(a) * 12, -11 + Math.sin(a) * 12, '#4d5468', 2.2); } C_(c, x, -11, 6, '#c3cad3'); for (let q = 0; q < 5; q++) { const a = q * TAU / 5 + roll; L_(c, x, -11, x + Math.cos(a) * 5.6, -11 + Math.sin(a) * 5.6, '#59627b', 1.6); } C_(c, x, -11, 2, NEON.pink); }
  } else return false;
  return true;
}
function glowDisc(c, x, y, r, col, a) { const g = c.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }

/* ----- Effets ----- */
/* Âge connu d'un joueur (en ligne, seul le serveur connaît les recherches des autres) */
function ageSeen(p) { return Math.max(ageOf(p), p.netAge || 0); }
/* Hauteur du faîte de la Cité selon le style, depuis le haut de son emprise */
const CITY_TOP = { greek: -4, norse: -42, egypt: 24, modern: -72 };
/* Âge IV : colonne de lumière et couronne au-dessus de la Cité, à la couleur du dieu */
function drawCityHalo(c, b) {
  const god = G.pl[b.o].patron, col = GOD_COL[god], x = b.x, y = b.ty * T + CITY_TOP[P[god].style], a = 0.75 + Math.sin(G.time * 2) * 0.2;
  const g = c.createLinearGradient(0, y - 120, 0, y + 16); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, 0.34 * a)); P_(c, [x - 26, y - 120, x + 26, y - 120, x + 13, y + 16, x - 13, y + 16], g);
  c.beginPath(); c.ellipse(x, y - 12, 25, 8, 0, 0, TAU); c.strokeStyle = rgba(col, 0.85 * a); c.lineWidth = 2.4; c.stroke();
  for (let k = 0; k < 6; k++) { const q = k * TAU / 6 + G.time * 0.8; C_(c, x + Math.cos(q) * 25, y - 12 + Math.sin(q) * 8, 2.1, '#ffffff'); }
}
function drawArc(c, f, p) {
  const r = mulberry32((f.x * 13 + f.y2 * 7 + Math.floor(p * 4) * 101) | 0), l = Math.hypot(f.x2 - f.x, f.y2 - f.y), n = Math.max(3, Math.round(l / 15)), amp = Math.min(7, 1.5 + l * 0.08), s = r();
  for (const [w, k] of [[5, 'rgba(130,180,255,' + 0.5 * (1 - p) + ')'], [1.7, 'rgba(255,255,255,' + (1 - p) + ')']]) { zig(c, f.x, f.y, f.x2, f.y2, amp, n, mulberry32((s * 1e6) | 0)); c.strokeStyle = k; c.lineWidth = w; c.stroke(); }
}
function drawRay(c, f, p) {
  const a = p < 0.8 ? 1 : (1 - p) * 5, fl = 0.8 + Math.random() * 0.2;
  L_(c, f.x, f.y, f.x2, f.y2, 'rgba(255,190,60,' + 0.3 * a * fl + ')', 9); L_(c, f.x, f.y, f.x2, f.y2, 'rgba(255,224,120,' + 0.6 * a * fl + ')', 4); L_(c, f.x, f.y, f.x2, f.y2, 'rgba(255,255,240,' + 0.9 * a + ')', 1.5);
  glowDisc(c, f.x2, f.y2, 13, '#ffd35a', 0.75 * a * fl); if (Math.random() < 0.25) addParts(f.x2, f.y2, 1, '#ffb347', 8, 30, 0.4, 2.2, -6);
}
function drawSpark(c, f, p) {
  const a = 1 - p; jagged(c, f.x, f.y, f.seed, 170); c.strokeStyle = 'rgba(140,185,255,' + 0.45 * a + ')'; c.lineWidth = 6; c.stroke(); jagged(c, f.x, f.y, f.seed, 170); c.strokeStyle = 'rgba(255,255,255,' + a + ')'; c.lineWidth = 1.8; c.stroke(); glowDisc(c, f.x, f.y, 24, '#cfe6ff', 0.9 * a);
}
function drawAvatarFx(c, f, p) {
  const col = f.on ? GOD_COL[G.pl[f.o] ? G.pl[f.o].patron : 'zeus'] : '#9aa0b4', a = f.on ? Math.min(1, p * 5) * (1 - p) : (1 - p) * 0.5, w = f.on ? 34 : 26;
  const g = c.createLinearGradient(f.x - w, 0, f.x + w, 0); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, 0.9 * a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(f.x - w, f.y - 520, w * 2, 520);
  for (let k = 0; k < 3; k++) { const q = clamp(p * 1.6 - k * 0.22, 0, 1); if (q <= 0 || q >= 1) continue; c.beginPath(); c.ellipse(f.x, f.y, 20 + q * 110, (20 + q * 110) * 0.5, 0, 0, TAU); c.strokeStyle = rgba(col, 0.9 * (1 - q)); c.lineWidth = 4; c.stroke(); }
}
function drawBifrost(c, f, p) {
  const a = p < 0.15 ? p / 0.15 : p > 0.65 ? (1 - p) / 0.35 : 1, w = f.r * 0.62, n = RAINBOW.length;
  for (let k = 0; k < n; k++) { const x = f.x - w + k * 2 * w / n, g = c.createLinearGradient(0, f.y - 460, 0, f.y); g.addColorStop(0, rgba(RAINBOW[k], 0)); g.addColorStop(1, rgba(RAINBOW[k], 0.62 * a)); P_(c, [x + 60, f.y - 460, x + 60 + 2 * w / n, f.y - 460, x + 2 * w / n, f.y, x, f.y], g); }
  c.beginPath(); c.ellipse(f.x, f.y, f.r * (0.5 + p * 0.5), f.r * 0.8 * (0.5 + p * 0.5), 0, 0, TAU); c.strokeStyle = 'rgba(255,255,255,' + 0.85 * a + ')'; c.lineWidth = 2.6; c.stroke();
}
function drawCargo(c, f, age) {
  const x = f.x + (age - 1.1) * 470, y = f.y - 190; if (Math.abs(x - f.x) > 1100) return;
  const body = (b, trim) => { P_(c, [4, -5, -14, -46, -26, -46, -18, -5], shade(b, -0.16)); P_(c, [4, 5, -14, 44, -26, 44, -18, 5], shade(b, 0.1)); RR_(c, -52, -9, 100, 18, 9, b, 'rgba(10,12,22,0.5)', 1); P_(c, [-40, -6, -58, -24, -64, -24, -54, -4], shade(b, -0.1)); P_(c, [-40, 6, -58, 22, -64, 22, -54, 4], b); P_(c, [38, -6, 46, -3, 46, 1, 36, 0], '#a9ecff'); L_(c, -44, 5, 40, 5, trim, 2); for (const k of [-30, 28]) { E_(c, -4, k, 8, 3, '#3a4157'); E_(c, 5, k, 1.6, 9, 'rgba(230,236,246,0.55)'); } };
  c.save(); c.globalAlpha = 0.22; c.translate(x, f.y + 12); c.scale(1, 0.5); body('#000000', '#000000'); c.restore(); c.save(); c.translate(x, y); body('#6b7550', '#7de0a0'); c.restore();
}
function drawChute(c, f, p) {
  const h = 175 * (1 - p), y = f.y - h, sw = Math.sin(f.t0 * 9 + p * 7) * 5 * (1 - p), col = G.pl[f.o] ? G.pl[f.o].color : '#fff', w = f.t === 'tank' ? 30 : 19;
  E_(c, f.x, f.y, w * (0.35 + p * 0.3), w * 0.2, 'rgba(0,0,0,' + (0.1 + p * 0.18) + ')');
  for (const k of [-1, -0.35, 0.35, 1]) L_(c, f.x + sw + k * w * 0.9, y - w * 1.7, f.x, y - 16, 'rgba(240,240,250,0.75)', 0.9);
  c.beginPath(); c.arc(f.x + sw, y - w * 1.7, w, Math.PI, 0); c.closePath(); c.fillStyle = col; c.fill(); for (const k of [-0.5, 0.5]) { c.beginPath(); c.ellipse(f.x + sw, y - w * 1.7, w * Math.abs(k), w, 0, Math.PI, 0); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.4; c.stroke(); }
  c.save(); c.translate(f.x, y); drawUnitBody(c, { t: f.t, id: 1, anim: 0, moving: false, atkAnim: 0, carry: { amt: 0 }, skin: SKINS[1], st: 'idle', face: 1 }, col, 'modern', false); c.restore();
}
function drawLoot(c, f, p) {
  if (f.o !== G.me) return; const y = f.y - 26 - p * 24, a = Math.min(1, (1 - p) * 2);
  c.globalAlpha = a; c.font = '700 13px system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,20,10,0.75)'; c.strokeText('+' + f.n, f.x + 5, y); c.fillStyle = '#8df0a0'; c.fillText('+' + f.n, f.x + 5, y); C_(c, f.x - 12, y - 4, 4.4, '#f4cf4a', '#8a6414', 1); c.globalAlpha = 1; c.textAlign = 'start';
}
/* Nuée d'orage : nuage sombre au-dessus de son ombre, pluie et lueurs */
function drawStorm(c, z) {
  const x = z.x, y = z.y - 118, r = z.r, t = G.time, fade = Math.min(1, (z.until - t) / 1.2), rnd = mulberry32(77);
  c.save(); c.globalAlpha = Math.max(0, fade) * 0.86;
  for (let k = 0; k < 16; k++) { const px = x + (rnd() - 0.5) * r * 1.7, ph = (rnd() + t * 1.7) % 1; L_(c, px - ph * 6, y + 22 + ph * 88, px - ph * 6 - 2, y + 32 + ph * 88, 'rgba(170,200,255,0.4)', 1.1); }
  const lit = Math.sin(t * 23) * Math.sin(t * 7.3) > 0.55;
  for (let k = 0; k < 13; k++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.82, px = x + Math.cos(a) * d + Math.sin(t * 1.3 + k) * 4, py = y + Math.sin(a) * d * 0.34, s = 15 + rnd() * 11; C_(c, px, py + 4, s, '#20243a'); C_(c, px - 3, py - 3, s * 0.78, lit && k % 3 === 0 ? '#aab9e8' : k % 2 ? '#454d70' : '#383f60'); }
  c.restore();
}
/* Éclipse : la carte s'assombrit, un anneau de feu en rappel au centre du ciel */
function drawEclipse(c, vx0, vy0, vx1, vy1) {
  const E = G.ecl; if (!E || G.time >= E.until || G.time < E.t0) return;
  const a = Math.min(1, (G.time - E.t0) / 1.5, (E.until - G.time) / 1.5), z = G.cam.z, top = vy0 + (UI.topH || 0) / z, x = (vx0 + vx1) / 2, r = 26 / z, y = top + 52 / z;
  c.fillStyle = 'rgba(14,8,44,' + 0.5 * a + ')'; c.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  glowDisc(c, x, y, r * 2.5, '#ffb84a', 0.85 * a); C_(c, x, y, r * 1.06, 'rgba(255,226,150,' + a + ')'); C_(c, x, y, r, 'rgba(10,6,26,' + a + ')');
}

/* ----- Glyphes des pouvoirs ultimes, des dogmes et de l'âge IV ----- */
function godGlyph(c, kind, color) {
  switch (kind) {
    case 'storm': for (const [x, y, r] of [[20, 26, 11], [32, 20, 13], [45, 26, 11], [32, 28, 11]]) C_(c, x, y, r, color); for (const x of [20, 34, 48]) P_(c, [x, 38, x - 7, 50, x - 1, 50, x - 5, 61, x + 6, 47, x, 47, x + 4, 38], '#ffe27a'); break;
    case 'bifrost': RAINBOW.forEach((k, i) => { c.beginPath(); c.arc(32, 50, 27 - i * 3.6, Math.PI, 0); c.strokeStyle = k; c.lineWidth = 3.8; c.stroke(); }); R_(c, 3, 49, 58, 4.4, color); break;
    case 'eclipse': for (let k = 0; k < 14; k++) { const a = k * TAU / 14; P_(c, [32 + Math.cos(a - 0.13) * 19, 32 + Math.sin(a - 0.13) * 19, 32 + Math.cos(a) * (k % 2 ? 25 : 30), 32 + Math.sin(a) * (k % 2 ? 25 : 30), 32 + Math.cos(a + 0.13) * 19, 32 + Math.sin(a + 0.13) * 19], color); } C_(c, 32, 32, 18.5, '#ffe9a0'); C_(c, 32, 32, 16, '#140c2c'); break;
    case 'airdrop': c.beginPath(); c.arc(32, 30, 23, Math.PI, 0); c.closePath(); c.fillStyle = color; c.fill(); for (const k of [8, 15]) { c.beginPath(); c.ellipse(32, 30, k, 23, 0, Math.PI, 0); c.strokeStyle = 'rgba(10,30,20,0.4)'; c.lineWidth = 2; c.stroke(); } for (const k of [-22, -8, 8, 22]) L_(c, 32 + k, 30, 32, 45, '#e8ecf2', 1.6); R_(c, 23, 44, 18, 14, '#c98c4a', 'rgba(0,0,0,0.4)', 1.4); L_(c, 23, 51, 41, 51, 'rgba(0,0,0,0.4)', 1.4); break;
    case 'age3': // deux dieux s'affrontent : foudre et soleil dans une couronne
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = Math.PI / 2 - s * (0.25 + k * 0.47); c.save(); c.translate(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); c.rotate(a - s * (Math.PI / 2 - 0.5)); E_(c, 0, 0, 6, 2.7, color); c.restore(); } P_(c, [36, 11, 21, 34, 30, 34, 26, 52, 44, 27, 34, 27, 40, 11], '#ffffff', 'rgba(0,0,0,0.35)', 1.2); break;
    case 'legend': c.save(); c.translate(32, 32); c.rotate(0.78); P_(c, [-4, -28, 4, -28, 4, 10, 0, 17, -4, 10], color); R_(c, -12, 9, 24, 5, '#e8b93c'); R_(c, -2.5, 14, 5, 13, '#6b4a2b'); c.restore(); for (const [x, y, r] of [[14, 16, 5], [50, 44, 4], [18, 46, 3]]) P_(c, [x, y - r, x + r * 0.3, y - r * 0.3, x + r, y, x + r * 0.3, y + r * 0.3, x, y + r, x - r * 0.3, y + r * 0.3, x - r, y, x - r * 0.3, y - r * 0.3], '#fff4c2'); break;
    case 'stone': for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) R_(c, 8 + k * 16 + (r % 2) * 6 - 2, 24 + r * 11, 15, 10, color, 'rgba(0,0,0,0.3)'); c.beginPath(); c.moveTo(20, 30); c.quadraticCurveTo(32, 20, 30, 6); c.strokeStyle = '#6fbf4a'; c.lineWidth = 3; c.stroke(); E_(c, 38, 12, 8, 4, '#7fd05a'); E_(c, 21, 16, 7, 3.6, '#5fae45'); break;
    case 'clouds': C_(c, 22, 24, 10, color); C_(c, 34, 19, 12, color); C_(c, 45, 25, 9, color); for (const [x, y] of [[12, 56], [32, 58], [52, 56]]) { zig(c, 32, 32, x, y, 3, 4); c.strokeStyle = '#ffe27a'; c.lineWidth = 3; c.stroke(); C_(c, x, y, 3, '#ffffff'); } break;
    case 'gates': for (const k of [-1, 1]) R_(c, 32 + k * 19 - 4, 14, 8, 44, color); c.beginPath(); c.arc(32, 22, 19, Math.PI, 0); c.strokeStyle = color; c.lineWidth = 7; c.stroke(); { const g = c.createLinearGradient(0, 16, 0, 58); g.addColorStop(0, '#8ff0e0'); g.addColorStop(1, 'rgba(143,240,224,0.15)'); R_(c, 17, 22, 30, 36, g); } P_(c, [27, 58, 27, 38, 32, 30, 37, 38, 37, 58], '#ffffff'); break;
    case 'obelisk': P_(c, [24, 56, 40, 56, 37, 20, 32, 10, 27, 20], color, 'rgba(0,0,0,0.35)', 1.2); R_(c, 18, 55, 28, 4, '#a9793f'); for (const y of [28, 35, 42]) R_(c, 29.5, y, 5, 2.6, '#8a5a24'); for (let k = 0; k < 7; k++) { const a = Math.PI + k * Math.PI / 6; L_(c, 32 + Math.cos(a) * 14, 12 + Math.sin(a) * 6, 32 + Math.cos(a) * 24, 12 + Math.sin(a) * 9, '#ffd35a', 2.6); } break;
    case 'laundry': RR_(c, 11, 8, 42, 48, 5, '#c3cad3', 'rgba(0,0,0,0.4)', 1.4); R_(c, 11, 17, 42, 2, '#8d96a8'); C_(c, 18, 12.6, 2.2, '#ff4fb0'); C_(c, 25, 12.6, 2.2, '#3fe0ff'); C_(c, 32, 37, 15, '#59627b'); C_(c, 32, 37, 12, '#9be8ff'); for (const [x, y, a] of [[27, 34, 0.5], [36, 40, -0.4], [33, 31, 1.3]]) { c.save(); c.translate(x, y); c.rotate(a); R_(c, -5, -3, 10, 6, color, 'rgba(10,50,20,0.6)', 0.9); C_(c, 0, 0, 1.6, '#eaffea'); c.restore(); } break;
    default: return false;
  }
  return true;
}
