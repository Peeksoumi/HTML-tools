/* ===== Sons et musique : synthèse Web Audio, aucun fichier. La valse est improvisée par le code sur une grille d'accords ===== */
const SON = { ctx: null, sfx: null, mus: null, coupe: lsLire('ca-deborde.muet') === '1', pas: 0, quand: 0, tempo: 0, rs: 7, deg: 4 };
function lsLire(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
function lsEcrire(k, v) { try { localStorage.setItem(k, v); } catch (_) { } }
function sonPret() {
  if (SON.ctx) { if (SON.ctx.state === 'suspended') SON.ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  const c = SON.ctx = new A(); SON.sortie = c.createGain(); SON.sortie.gain.value = SON.coupe ? 0 : 1; SON.sortie.connect(c.destination);
  SON.sfx = c.createGain(); SON.sfx.gain.value = 0.5; SON.sfx.connect(SON.sortie); SON.mus = c.createGain(); SON.mus.gain.value = 0.16; SON.mus.connect(SON.sortie);
}
function muet(v) { SON.coupe = v; lsEcrire('ca-deborde.muet', v ? '1' : '0'); if (SON.ctx) SON.sortie.gain.value = v ? 0 : 1; }
function note(f, t, d, type, vol, bus, f2) { const c = SON.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + 0.02); }
function souffle(t, d, f, vol) { const c = SON.ctx, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * d, c.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; n.buffer = b; const q = c.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); n.connect(q); q.connect(g); g.connect(SON.sfx); n.start(t); }
function bruit(k) {
  if (!SON.ctx || SON.coupe) return; const t = SON.ctx.currentTime, S = SON.sfx, N = (f, a, d, y, v, z) => note(f, t + a, d, y, v, S, z);
  switch (k) {
    case 'pris': N(420, 0, 0.09, 'triangle', 0.5, 640); break;
    case 'pose': N(300, 0, 0.09, 'triangle', 0.5, 190); break;
    case 'tac': souffle(t, 0.05, 2400, 0.5); N(190, 0, 0.05, 'square', 0.12); break;
    case 'coupe': N(660, 0, 0.09, 'triangle', 0.4); N(880, 0.07, 0.12, 'triangle', 0.4); break;
    case 'cuit': souffle(t, 0.4, 3200, 0.3); break;
    case 'cuitfini': N(1175, 0, 0.3, 'sine', 0.5); N(1568, 0.09, 0.4, 'sine', 0.4); break;
    case 'dresse': N(740, 0, 0.1, 'sine', 0.5); N(988, 0.06, 0.14, 'sine', 0.4); break;
    case 'servi': [523, 659, 784, 1047].forEach((f, i) => N(f, i * 0.07, 0.25, 'triangle', 0.45)); break;
    case 'parti': N(330, 0, 0.22, 'sawtooth', 0.2, 240); N(247, 0.2, 0.35, 'sawtooth', 0.2, 150); break;
    case 'accoste': N(196, 0, 0.16, 'square', 0.12, 220); N(262, 0.17, 0.25, 'square', 0.12); break;
    case 'deborde': souffle(t, 0.7, 700, 0.8); N(140, 0, 0.6, 'sine', 0.5, 420); break;
    case 'eponge': souffle(t, 0.12, 1500, 0.35); break;
    case 'haute': case 'basse': souffle(t, 1.3, k === 'haute' ? 500 : 900, 0.6); break;
    case 'non': N(170, 0, 0.1, 'square', 0.16); N(140, 0.1, 0.13, 'square', 0.16); break;
    case 'jete': N(260, 0, 0.18, 'triangle', 0.4, 90); break;
    case 'top': N(880, 0, 0.12, 'square', 0.15); break;
    case 'fin': [784, 659, 523, 392].forEach((f, i) => N(f, i * 0.13, 0.4, 'triangle', 0.45)); break;
  }
}
/* Valse à trois temps : basse, deux accords, et une mélodie tirée au sort parmi les notes de l'accord et leurs voisines */
const GRILLE = [[0, 3, 7], [0, 3, 7], [5, 8, 12], [0, 3, 7], [8, 12, 15], [3, 7, 10], [2, 5, 11], [7, 11, 14]], GAMME = [0, 2, 3, 5, 7, 8, 11, 12, 14, 15, 17, 19];
const hz = n => 146.83 * Math.pow(2, n / 12);
function musique(vite) {
  const c = SON.ctx; if (!c || SON.coupe) return; if (SON.quand < c.currentTime) SON.quand = c.currentTime + 0.05;
  while (SON.quand < c.currentTime + 0.25) {
    const T = vite ? 0.27 : 0.36, k = SON.pas % 3, a = GRILLE[((SON.pas / 3) | 0) % GRILLE.length], t = SON.quand;
    if (k === 0) note(hz(a[0] - 12), t, T * 1.6, 'triangle', 0.9, SON.mus); else for (const n of a) note(hz(n), t, T * 0.45, 'square', 0.13, SON.mus);
    SON.rs = (SON.rs * 16807) % 2147483647; const h = SON.rs / 2147483647;
    if (k === 0 || h < 0.62) { SON.deg = Math.max(2, Math.min(GAMME.length - 1, SON.deg + [-2, -1, -1, 1, 1, 2][(h * 997 | 0) % 6])); let n = GAMME[SON.deg]; if (k === 0) n = a.map(z => z + 12 * Math.round((n - z) / 12)).sort((p, q) => Math.abs(p - n) - Math.abs(q - n))[0]; note(hz(n + 12), t, T * (h < 0.3 ? 1.8 : 0.9), 'sawtooth', 0.2, SON.mus); }
    SON.quand += T; SON.pas++;
  }
}
