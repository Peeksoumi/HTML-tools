/* ===== Écrans : accueil, choix de la cuisine, en ligne, salon ===== */
const ECRANS = ['menu', 'cuisines', 'ligne', 'salon', 'aide', 'pause', 'fin'];
let retourAide = 'menu';
function montrer(id) { for (const e of ECRANS) $(e).hidden = e !== id; if (id) { const f = $(id).querySelector('h2'); if (f) f.focus({ preventScroll: true }); $(id).scrollTop = 0; } if (id === 'cuisines') listeCuisines($('liste'), -1, jouerSolo, 1); }

/* Vignette : le plan de la cuisine en petit */
function vignette(n) {
  const c = document.createElement('canvas'), z = 9 * 2; c.width = COLS * z; c.height = (LIGNES + 1) * z; const g = c.getContext('2d'); g.fillStyle = '#1b5866'; g.fillRect(0, 0, c.width, c.height);
  NIVEAUX[n].plan.forEach((l, y) => [...l].forEach((k, x) => { const col = k === '~' || k === 'u' ? '#5fb4c2' : 'w<>'.includes(k) ? null : k === '_' ? '#7d5a38' : /[.1-4]/.test(k) ? '#4d6472' : CAISSES[k] ? '#c08a55' : k === 'Q' ? '#ffc94a' : k === 'M' || k === 'B' || k === 'P' ? '#dd4433' : '#dbe6ea'; if (col) { g.fillStyle = col; g.fillRect(x * z, (y + 1) * z, z - 1, z - 1); } }));
  return c;
}
function listeCuisines(el, choisi, clic, n) {
  const r = records();
  el.replaceChildren(...NIVEAUX.map((lv, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cuisine' + (i === choisi ? ' choisie' : ''); if (choisi >= 0) b.setAttribute('aria-pressed', i === choisi);
    const t = document.createElement('span'); t.className = 'c-txt'; const h = document.createElement('b'); h.textContent = lv.n; const p = document.createElement('span'); p.textContent = lv.txt; t.append(h, p);
    if (choisi < 0) { const s = document.createElement('span'); s.className = 'c-score'; const la = document.createElement('span'); la.className = 'lampes'; la.append(...lampes(r[i] ? r[i].l : 0)); s.append(la); if (r[i]) s.append(' Record : ' + r[i].e + ' écus'); else s.append(' Première lanterne à ' + buts(i, n)[0] + ' écus'); t.append(s); }
    b.append(vignette(i), t); b.disabled = !clic; if (clic) b.onclick = () => { sonPret(); bruit('pris'); clic(i); }; return b;
  }));
}
function dessinerSalon() {
  const s = RES.salon; if (!s) return; $('s-code').textContent = s.code;
  $('s-joueurs').replaceChildren(...[0, 1, 2, 3].map(i => { const li = document.createElement('li'), c = document.createElement('canvas'), z = 58; c.width = c.height = z * 2; const g = c.getContext('2d'), j = s.joueurs[i]; g.translate(z, z * 1.12); g.scale(z * 1.75, z * 1.75); if (!j || !j.on) g.globalAlpha = 0.25; dessCocotte(g, i, 0, 1, 0, false, 0, false); const n = document.createElement('span'); n.textContent = j ? j.nom + (j.hote ? ' (hôte)' : '') + (j.on ? '' : ', absent') : 'Place libre'; if (j && i === s.vous) n.className = 'moi'; li.append(c, n); return li; }));
  listeCuisines($('s-cuisines'), s.niveau, s.hote ? i => resEnvoyer({ t: 'niveau', niveau: i }) : null, Math.max(1, s.joueurs.length));
  $('s-lancer').hidden = !s.hote; $('s-lancer').disabled = s.cours; $('s-attente').hidden = s.hote && !s.cours; $('s-attente').textContent = s.cours ? 'Un service est en cours : vous entrerez au prochain.' : 'L’hôte choisit la cuisine et lance le service.';
}
const lienSalon = () => location.origin + location.pathname + '#' + RES.salon.code;
async function partager() { const url = lienSalon(); try { if (navigator.share && JEU.tactile) { await navigator.share({ title: 'Ça déborde !', text: 'Rejoins ma cuisine (code ' + RES.salon.code + ')', url }); return; } await navigator.clipboard.writeText(url); $('salon-msg').textContent = 'Lien copié : envoyez-le à vos amis.'; } catch (e) { if (!e || e.name !== 'AbortError') $('salon-msg').textContent = url; } }

/* Affiche de l'accueil : la plaque émaillée qui déborde, les quatre cocottes et une barque */
let afficheT = -1; const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
function dessinerAffiche(t) {
  if (calme) { if (afficheT === innerWidth) return; afficheT = innerWidth; t = 2; }
  const c = $('affiche'), w = c.clientWidth, h = c.clientHeight, d = Math.min(2.5, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  const u = Math.min(w / 6.4, 92), q = h - u * 0.62; // u : une case
  for (let y = 0; y < 5; y++) { g.strokeStyle = `rgba(61,139,150,${0.5 - y * 0.05})`; g.lineWidth = 2; for (let x = -1; x < w / 60 + 1; x++) { const vx = x * 60 + (y % 2) * 30 + Math.sin(t * 0.7 + y) * 6, vy = q + u * 0.18 + y * 11; g.beginPath(); g.moveTo(vx, vy); g.quadraticCurveTo(vx + 10, vy - 5, vx + 20, vy); g.stroke(); } }
  /* plaque */
  const pw = Math.min(w - 36, u * 5.4), ph = pw * 0.25, px = (w - pw) / 2, py = h * 0.17; g.save(); g.translate(w / 2, py + ph / 2); g.rotate(-0.025);
  g.fillStyle = 'rgba(8,24,30,.45)'; g.beginPath(); g.roundRect(-pw / 2 + 4, -ph / 2 + 7, pw, ph, 10); g.fill();
  g.fillStyle = '#1f4e9e'; g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, 10); g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(-pw / 2 + 6, -ph / 2 + 6, pw - 12, ph - 12, 6); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.ellipse(-pw * 0.22, -ph * 0.2, pw * 0.3, ph * 0.13, -0.06, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${ph * 0.6}px "Avenir Next Condensed","sans-serif-condensed","Roboto Condensed","Arial Narrow",system-ui,sans-serif`; g.fillText('Ça déborde !', 0, ph * 0.045, pw - 34);
  for (const x of [-1, 1]) for (const y of [-1, 1]) { g.beginPath(); g.arc(x * (pw / 2 - 14), y * (ph / 2 - 14), 2.6, 0, 7); g.fillStyle = '#c9b98f'; g.fill(); }
  for (const [cx, n] of [[-0.44, 7], [0.36, 9]]) for (const co of ['#b8d3d6', '#f7fbfa']) for (let k = 0; k < n; k++) { const r = ph * (0.1 + ((k * 5) % 4) * 0.022) * (1 + 0.05 * Math.sin(t * 1.6 + k * 2)), x = pw * cx + (k - n / 2) * ph * 0.125, y = -ph / 2 + Math.sin(k * 2.1) * ph * 0.05 + (k % 3 === 1 ? ph * 0.13 : 0); g.beginPath(); g.arc(x, y + (co === '#b8d3d6' ? 3 : 0), r, 0, 7); g.fillStyle = co; g.fill(); }
  g.restore();
  /* ponton et cocottes */
  const n = 4, lw = u * 3.7, x0 = Math.max(10, w / 2 - u * 2.95); g.fillStyle = C.bois2; g.fillRect(x0, q, lw, u * 0.16); g.fillStyle = '#b07d4a'; g.fillRect(x0, q - 4, lw, u * 0.1); for (const x of [0.2, 1.8, 3.4]) { g.fillStyle = C.bois2; g.fillRect(x0 + u * x, q, u * 0.12, u * 0.45); }
  for (let k = 0; k < n; k++) { g.save(); g.translate(x0 + u * (0.5 + k * 0.9), q - u * 0.36); g.scale(u, u); dessCocotte(g, k, Math.sin(t * 0.5 + k) * 0.6, 0.6, t * 3 + k, false, k === ((t / 3) | 0) % 4 ? Math.sin(t * 22) : 0, false); g.restore(); }
  g.save(); g.translate(x0 + lw + u * 1.12, q + u * 0.02 + Math.sin(t * 1.5) * 3); g.scale(u, u); g.save(); g.translate(-0.1, -0.22); dessOiseau(g, 2, 1); g.restore(); dessBarque(g); g.restore();
}

function demarrer() {
  brancherTactile(); taille(); $('nom').value = lsLire('ca-deborde.nom') || '';
  const clic = (id, f) => { $(id).addEventListener('click', () => { sonPret(); f(); }); };
  clic('b-solo', () => montrer('cuisines')); clic('b-ligne', () => { montrer('ligne'); resOuvrir(); }); clic('b-aide', () => { retourAide = 'menu'; montrer('aide'); });
  for (const b of document.querySelectorAll('[data-retour]')) b.addEventListener('click', () => { const o = b.dataset.retour; if (o === 'aide') { if (retourAide === 'pause') { montrer('pause'); return; } montrer('menu'); } else { if (o === 'ligne') resFermer(); montrer('menu'); } });
  clic('creer', () => { resMsg(''); resEnvoyer({ t: 'creer' }); }); clic('rejoindre', () => { const c = $('code').value.trim().toUpperCase(); if (c.length !== 4) { resMsg('Le code a quatre lettres.'); return; } resMsg(''); resEnvoyer({ t: 'rejoindre', code: c }); });
  $('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('rejoindre').click(); }); $('nom').addEventListener('change', () => { lsEcrire('ca-deborde.nom', $('nom').value.trim()); resEnvoyer({ t: 'nom', nom: monNom() }); });
  clic('s-lancer', () => resEnvoyer({ t: 'go' })); clic('s-inviter', partager); const quitterSalon = () => { resEnvoyer({ t: 'quitter' }); RES.salon = null; quitterPartie(); montrer('ligne'); }; clic('s-quitter', quitterSalon);
  clic('b-pause', basculePause); clic('p-reprendre', basculePause); clic('p-aide', () => { retourAide = 'pause'; montrer('aide'); }); clic('p-refaire', () => jouerSolo(JEU.niveau)); clic('p-quitter', () => { if (JEU.mode === 'ligne') quitterSalon(); else { quitterPartie(); montrer('cuisines'); } });
  clic('f-refaire', () => jouerSolo(JEU.niveau)); clic('f-suivant', () => jouerSolo(JEU.niveau + 1)); clic('f-cuisines', () => { const l = JEU.mode === 'ligne'; quitterPartie(); if (l && RES.salon) { montrer('salon'); $('salon-msg').textContent = ''; dessinerSalon(); } else montrer(l ? 'ligne' : 'cuisines'); });
  const son = () => { for (const b of document.querySelectorAll('.b-son')) { b.textContent = SON.coupe ? 'Son coupé' : 'Son activé'; b.setAttribute('aria-pressed', !SON.coupe); } }; for (const b of document.querySelectorAll('.b-son')) b.addEventListener('click', () => { muet(!SON.coupe); sonPret(); son(); }); son();
  const recettes = $('a-plats'); recettes.replaceChildren(...Object.keys(PLATS).map(r => { const li = document.createElement('li'), c = document.createElement('canvas'); c.width = c.height = 120; const g = c.getContext('2d'); g.translate(60, 56); g.scale(104, 104); dessBol(g, PLATS[r].i); const s = document.createElement('span'), b = document.createElement('b'); b.textContent = PLATS[r].n; s.append(b, PLATS[r].i.map(k => INGR[k].n + ' (' + [INGR[k].c ? 'couper' : '', INGR[k].f ? { M: 'marmite', B: 'billig', P: 'plancha' }[INGR[k].f] : ''].filter(Boolean).join(', ') + ')').join(' + ')); li.append(c, s); return li; }));
  const code = (location.hash || '').slice(1).toUpperCase(); if (/^[A-Z]{4}$/.test(code)) { history.replaceState(null, '', location.pathname + location.search); $('code').value = code; RES.code = code; montrer('ligne'); resOuvrir(); } else montrer('menu');
  requestAnimationFrame(boucle);
}
demarrer();
