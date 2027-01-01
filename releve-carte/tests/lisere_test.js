// trait à liseré (Google Maps) : le tracé doit passer une seule fois, au milieu
const { Core } = require('../src/core.js');
const w = 600, h = 200, px = new Uint8ClampedArray(w * h * 4).fill(235);
for (let y = 91; y <= 109; y++) for (let x = 50; x <= 550; x++)
  px.set(Math.abs(y - 100) > 4 ? [34, 0, 139] : [74, 16, 245], (y * w + x) * 4);
const r = Core.extractRoute(px, w, h, { rgb: [34, 0, 139], tol: 55 });
const len = Core.plen(r.route);
if (!(len > 450 && len < 550)) throw new Error('longueur ' + len.toFixed(0) + ' au lieu d\'environ 500');
console.log('OK longueur', len.toFixed(0));
