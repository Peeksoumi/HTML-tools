{
const $ = (id) => document.getElementById(id);
const urlIntegree = (id) => URL.createObjectURL(new Blob([$(id).textContent], { type: 'text/javascript' }));
const pdfjsPret = (async () => {
  const lib = await import(urlIntegree('pdfjs-code'));
  lib.GlobalWorkerOptions.workerPort = new Worker(urlIntegree('pdfjs-worker'));
  return lib;
})();
// Décodeurs JPEG 2000 et JBIG2 (fréquents dans les documents scannés)
class DecodeursIntegres {
  async fetch({ filename }) {
    const e = $('wasm-' + filename);
    if (!e) throw new Error('Fichier non intégré : ' + filename);
    return Uint8Array.from(atob(e.textContent), (c) => c.charCodeAt(0));
  }
}
const lirePdf = async (octets) => (await pdfjsPret).getDocument({ data: octets.slice(), BinaryDataFactory: DecodeursIntegres, useWorkerFetch: false, wasmUrl: 'integre/' });

// ---- État ----
// page : {id, doc, num, w, h (page affichée, sans rotation ajoutée), rot, objs}. objet : {id, t, x, y, w, h, …}
const docs = [], images = {}, vues = new Map();
let pages = [], passe = [], futur = [], outil = 'main', choisi = null, zoom = 1, serie = 0, nomSource = 'document', exemple = false;
const nid = () => ++serie;
const instantane = () => JSON.stringify(pages);
function memoriser(avant) { passe.push(avant); if (passe.length > 100) passe.shift(); futur = []; }
function modifier(fn) { const avant = instantane(); fn(); if (instantane() !== avant) memoriser(avant); afficher(); }
function voyager(de, vers) { if (!de.length) return; vers.push(instantane()); pages = JSON.parse(de.pop()); choisi = null; afficher(); }
const trouver = (id) => { for (const p of pages) { const o = p.objs.find((o) => o.id === id); if (o) return { p, o }; } return {}; };

// ---- Géométrie : repère de base de la page vers la page tournée ----
const dims = (p) => p.rot % 180 ? [p.h, p.w] : [p.w, p.h];
const matrice = (p) => ({ 0: [1, 0, 0, 1, 0, 0], 90: [0, 1, -1, 0, p.h, 0], 180: [-1, 0, 0, -1, p.w, p.h], 270: [0, -1, 1, 0, 0, p.w] })[p.rot];
const versBase = (p, X, Y) => ({ 0: [X, Y], 90: [Y, p.h - X], 180: [p.w - X, p.h - Y], 270: [p.w - Y, X] })[p.rot];

// ---- Dessin des objets (le même à l'écran et à l'export) ----
const mesureur = document.createElement('canvas').getContext('2d');
const mesure = (police, s) => { mesureur.font = '100px ' + (police || 'sans-serif'); return mesureur.measureText(s).width; };
const policeDe = (o) => `${o.taille}px ${o.police || 'Helvetica, Arial, sans-serif'}`;
function ajusterTexte(o) {
  mesureur.font = policeDe(o);
  const l = o.texte.split('\n');
  o.w = Math.max(o.cw || 12, ...l.map((s) => mesureur.measureText(s).width)); o.h = Math.max(o.ch || 0, l.length * o.taille * 1.25);
}
function dessiner(c, o, ecran) {
  if (o.t === 'occ') { c.fillStyle = '#000'; c.globalAlpha = ecran ? 0.82 : 1; c.fillRect(o.x, o.y, o.w, o.h); c.globalAlpha = 1; }
  else if (o.t === 'surl') { c.globalCompositeOperation = 'multiply'; c.fillStyle = o.couleur; c.globalAlpha = 0.45; c.fillRect(o.x, o.y, o.w, o.h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  else if (o.t === 'texte' || o.t === 'corr') {
    if (o.t === 'corr') { c.fillStyle = o.fond; c.fillRect(o.x, o.y, o.cw, o.ch); }
    c.fillStyle = o.couleur; c.font = policeDe(o); c.textBaseline = 'alphabetic';
    o.texte.split('\n').forEach((s, i) => c.fillText(s, o.x + (o.dx || 0), o.y + o.taille * (0.98 + i * 1.25)));
  } else if (o.t === 'stylo') {
    c.strokeStyle = o.couleur; c.lineWidth = 1.8; c.lineCap = c.lineJoin = 'round'; c.beginPath();
    o.pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](o.x + x * o.w, o.y + y * o.h)); c.stroke();
  } else if (o.t === 'image' && images[o.img]) c.drawImage(images[o.img], o.x, o.y, o.w, o.h);
}

// ---- Affichage ----
const visibles = new Set();
const oeil = new IntersectionObserver((es) => { for (const e of es) { const id = +e.target.dataset.id; if (e.isIntersecting) { visibles.add(id); rendre(id); } else { visibles.delete(id); const v = vues.get(id); if (v) { v.annule?.(); v.fond.width = v.calque.width = 1; v.cle = ''; } } } }, { rootMargin: '600px' });

function creerVue(p) {
  const el = document.createElement('div'); el.className = 'page'; el.dataset.id = p.id;
  el.innerHTML = '<div class="tete"><b></b><button data-a="haut" aria-label="Monter la page">↑</button><button data-a="bas" aria-label="Descendre la page">↓</button><button data-a="tourner" aria-label="Tourner la page">⟳</button><button data-a="suppr" aria-label="Supprimer la page">✕</button></div><div class="feuille"><canvas></canvas><canvas class="calque"></canvas></div>';
  const [fond, calque] = el.querySelectorAll('canvas');
  const v = { el, fond, calque, titre: el.querySelector('b'), feuille: el.querySelector('.feuille'), cle: '' };
  el.querySelector('.tete').onclick = (e) => {
    const a = e.target.dataset.a; if (!a) return;
    modifier(() => {
      const i = pages.findIndex((q) => q.id === p.id);
      if (a === 'suppr') pages.splice(i, 1);
      if (a === 'tourner') pages[i].rot = (pages[i].rot + 90) % 360;
      if (a === 'haut' && i > 0) pages.splice(i - 1, 0, pages.splice(i, 1)[0]);
      if (a === 'bas' && i < pages.length - 1) pages.splice(i + 1, 0, pages.splice(i, 1)[0]);
    });
  };
  brancher(p.id, calque);
  oeil.observe(el);
  return v;
}
function afficher() {
  const vus = new Set(pages.map((p) => p.id));
  for (const [id, v] of vues) if (!vus.has(id)) { oeil.unobserve(v.el); v.annule?.(); v.el.remove(); vues.delete(id); visibles.delete(id); }
  let avant = $('exemple') || null;
  pages.forEach((p, i) => {
    let v = vues.get(p.id); if (!v) vues.set(p.id, v = creerVue(p));
    const [w, h] = dims(p);
    v.feuille.style.aspectRatio = `${w} / ${h}`; v.titre.textContent = `Page ${i + 1} / ${pages.length}`;
    const suivant = avant ? avant.nextSibling : $('pages').firstChild;
    if (suivant !== v.el) $('pages').insertBefore(v.el, suivant);
    avant = v.el;
    if (visibles.has(p.id)) rendre(p.id);
  });
  $('vide').hidden = pages.length > 0;
  $('annuler').disabled = !passe.length; $('retablir').disabled = !futur.length;
  $('exporter').disabled = $('occulter').disabled = !pages.length;
  listerZones(); montrerProprietes();
}
async function rendre(id) {
  const p = pages.find((p) => p.id === id), v = vues.get(id); if (!p || !v) return;
  const l = v.feuille.clientWidth; if (!l) return;
  const [w, h] = dims(p), e = Math.min(l * Math.min(devicePixelRatio || 1, 2) / w, Math.sqrt(12e6 / (w * h)));
  const W = Math.round(w * e), H = Math.round(h * e), cle = `${W}x${H}r${p.rot}`;
  if (v.calque.width !== W || v.calque.height !== H) { v.calque.width = W; v.calque.height = H; }
  redessiner(p);
  if (v.cle === cle) return;
  v.cle = cle; v.annule?.();
  const page = await docs[p.doc].pdf.getPage(p.num);
  if (v.cle !== cle) return;
  // Rendu à part : évite un écran blanc et deux rendus dans le même canvas
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const t = page.render({ canvasContext: c.getContext('2d'), viewport: page.getViewport({ scale: e, rotation: (page.rotate + p.rot) % 360 }) });
  v.annule = () => t.cancel();
  try { await t.promise; if (v.cle === cle) { v.fond.width = W; v.fond.height = H; v.fond.getContext('2d').drawImage(c, 0, 0); } }
  catch (err) { if (err.name !== 'RenderingCancelledException') console.error(err); }
}
function redessiner(p) {
  const v = vues.get(p.id); if (!v) return;
  const c = v.calque.getContext('2d'), e = v.calque.width / dims(p)[0];
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, v.calque.width, v.calque.height);
  c.setTransform(e, 0, 0, e, 0, 0); c.transform(...matrice(p));
  for (const o of p.objs) dessiner(c, o, true);
  const o = p.objs.find((o) => o.id === choisi);
  if (o) {
    const u = dims(p)[0] / v.feuille.clientWidth;
    c.strokeStyle = '#2f6fed'; c.lineWidth = 2 * u; c.strokeRect(o.x - u, o.y - u, o.w + 2 * u, o.h + 2 * u);
    if (etirable(o)) { c.fillStyle = '#2f6fed'; c.beginPath(); c.arc(o.x + o.w, o.y + o.h, 8 * u, 0, 7); c.fill(); }
  }
}
const etirable = (o) => o.t !== 'texte' && o.t !== 'corr';

// ---- Souris et doigt ----
function brancher(id, calque) {
  const page = () => pages.find((p) => p.id === id);
  const lire = (e, p) => { const r = calque.getBoundingClientRect(), u = dims(p)[0] / r.width; return [...versBase(p, (e.clientX - r.left) * u, (e.clientY - r.top) * u), u]; };
  const touche = (p, x, y, u) => {
    const s = p.objs.find((o) => o.id === choisi);
    if (s && etirable(s) && Math.hypot(x - s.x - s.w, y - s.y - s.h) < 20 * u) return { o: s, coin: true };
    const m = 6 * u, o = p.objs.findLast((o) => x > o.x - m && x < o.x + o.w + m && y > o.y - m && y < o.y + o.h + m);
    return o && { o };
  };
  // En mode Choisir, le doigt fait défiler la page sauf s'il part d'un objet
  calque.addEventListener('touchstart', (e) => { const p = page(); if (outil === 'main' && e.touches.length === 1 && touche(p, ...lire(e.touches[0], p))) e.preventDefault(); }, { passive: false });
  let g = null;
  calque.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary) return;
    const p = page(), [x, y, u] = lire(e, p), avant = instantane();
    if (outil === 'main') {
      const t = touche(p, x, y, u); choisi = t ? t.o.id : null;
      if (t) g = { avant, o: t.o, coin: t.coin, x, y, ox: t.o.x, oy: t.o.y, ow: t.o.w, oh: t.o.h };
      rafraichir();
    } else if (outil === 'texte') {
      const o = { id: nid(), t: 'texte', x, y: y - 9, texte: 'Texte', taille: 13, couleur: '#000000' };
      ajusterTexte(o); p.objs.push(o); finir(avant, o); setTimeout(() => $('p-texte').select(), 50); return;
    } else if (outil === 'corr') { corriger(p, x, y); return; }
    else if (outil === 'stylo') g = { avant, brut: [[x, y]] };
    else { const o = { id: nid(), t: outil, x, y, w: 0, h: 0, couleur: '#ffd400' }; p.objs.push(o); g = { avant, o, nouveau: true, x, y }; }
    if (g) calque.setPointerCapture(e.pointerId);
  });
  calque.addEventListener('pointermove', (e) => {
    if (!g) return;
    const p = page(), [bx, by] = lire(e, p), x = Math.max(0, Math.min(p.w, bx)), y = Math.max(0, Math.min(p.h, by));
    if (g.brut) {
      g.brut.push([x, y]); redessiner(p);
      const xs = g.brut.map((q) => q[0]), ys = g.brut.map((q) => q[1]), X = Math.min(...xs), Y = Math.min(...ys), w = Math.max(1, Math.max(...xs) - X), h = Math.max(1, Math.max(...ys) - Y);
      g.trait = { id: g.trait?.id || nid(), t: 'stylo', x: X, y: Y, w, h, couleur: '#1b2a8a', pts: g.brut.map((q) => [(q[0] - X) / w, (q[1] - Y) / h]) };
      dessiner(calque.getContext('2d'), g.trait, true); return;
    }
    const o = g.o;
    if (g.nouveau) { o.x = Math.min(x, g.x); o.y = Math.min(y, g.y); o.w = Math.abs(x - g.x); o.h = Math.abs(y - g.y); }
    else if (g.coin) { o.w = Math.max(6, g.ow + x - g.x); o.h = o.t === 'image' ? o.w * g.oh / g.ow : Math.max(6, g.oh + y - g.y); }
    else { o.x = g.ox + x - g.x; o.y = g.oy + y - g.y; }
    redessiner(p);
  });
  const lever = () => {
    if (!g) return;
    const p = page(), { avant, o, nouveau, trait } = g; g = null;
    if (trait) p.objs.push(trait);
    if (nouveau && (o.w < 3 || o.h < 3)) p.objs.pop();
    if (instantane() !== avant) memoriser(avant);
    afficher();
  };
  calque.addEventListener('pointerup', lever); calque.addEventListener('pointercancel', lever);
}
function finir(avant, o) { memoriser(avant); prendre('main'); choisi = o.id; afficher(); }
const rafraichir = () => { for (const id of visibles) { const p = pages.find((p) => p.id === id); if (p) redessiner(p); } montrerProprietes(); };

function prendre(o) {
  outil = o; choisi = null;
  for (const b of $('outils').children) b.setAttribute('aria-pressed', b.dataset.o === o);
  $('pages').classList.toggle('main', o === 'main'); rafraichir();
}
$('outils').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.o === 'image') { if (pages.length) $('fichierImage').click(); } else prendre(b.dataset.o); };

// ---- Texte d'une page ----
async function texteDe(p) {
  const d = docs[p.doc]; d.textes ||= {};
  return d.textes[p.num] ||= (async () => {
    const lib = await pdfjsPret, page = await d.pdf.getPage(p.num), vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent();
    const frags = tc.items.filter((i) => i.str).map((i) => {
      const m = lib.Util.transform(vp.transform, i.transform), n = Math.hypot(m[0], m[1]) || 1;
      return { s: i.str, x: m[4], y: m[5], ux: m[0] / n, uy: m[1] / n, h: Math.hypot(m[2], m[3]), w: i.width, police: tc.styles[i.fontName]?.fontFamily };
    });
    return Detection.blocs(frags);
  })();
}
async function corriger(p, x, y) {
  const blocs = await texteDe(p);
  for (const b of blocs) for (const l of b.lignes) {
    const f = l.f[0]; if (Math.abs(f.uy) > 0.01 || f.ux < 0) continue; // texte horizontal seulement
    if (x < l.a0 - 4 || x > l.a1 + 4 || y < l.b - l.h * 1.1 || y > l.b + l.h * 0.4) continue;
    const avant = instantane(), o = { id: nid(), t: 'corr', x: l.a0 - 1.5, y: l.b - 0.98 * l.h, cw: l.a1 - l.a0 + 3, ch: 1.3 * l.h, dx: 1.5, texte: l.texte, taille: l.h, couleur: '#000000', police: f.police, fond: '#ffffff' };
    const v = vues.get(p.id), e = v.fond.width / dims(p)[0], [a, bb, c, d, tx, ty] = matrice(p), X = o.x - 2, Y = o.y + o.ch / 2;
    const px = v.fond.getContext('2d').getImageData(Math.max(0, (a * X + c * Y + tx) * e), Math.max(0, (bb * X + d * Y + ty) * e), 1, 1).data;
    if (px[3]) o.fond = '#' + [...px.slice(0, 3)].map((n) => n.toString(16).padStart(2, '0')).join('');
    ajusterTexte(o); p.objs.push(o); finir(avant, o); $('p-texte').focus(); return;
  }
  $('bilan').textContent = 'Aucun texte modifiable à cet endroit. Utilise « Texte » pour en ajouter.';
}

// ---- Occultation automatique ----
async function occulter() {
  const types = ['postale', 'email', 'tel'].filter((t) => $('t-' + t).checked), termes = $('termes').value.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  if (!types.length && !termes.length) { $('bilan').textContent = 'Coche un type ou saisis un mot.'; return; }
  $('occulter').disabled = true;
  try {
    let n = 0, scans = []; const ajouts = [];
    for (let i = 0; i < pages.length; i++) {
      $('bilan').textContent = `Analyse de la page ${i + 1} / ${pages.length}…`;
      const p = pages[i], blocs = await texteDe(p);
      if (!blocs.length) { scans.push(i + 1); continue; }
      for (const t of Detection.chercher(blocs, { types, termes, mesure })) {
        const neufs = t.zones.filter((z) => !p.objs.some((o) => o.t === 'occ' && o.x <= z.x + 1 && o.y <= z.y + 1 && o.x + o.w >= z.x + z.w - 1 && o.y + o.h >= z.y + z.h - 1));
        if (!neufs.length) continue;
        n++; const lot = nid();
        for (const z of neufs) ajouts.push([p.id, { id: nid(), t: 'occ', lot, texte: t.texte, ...z }]);
      }
    }
    modifier(() => { for (const [id, o] of ajouts) pages.find((p) => p.id === id)?.objs.push(o); });
    const s = scans.length ? ` Page${scans.length > 1 ? 's' : ''} sans texte (scan ?) : ${scans.join(', ')}. Trace les zones avec « Occulter ».` : '';
    $('bilan').textContent = (n ? `${n} élément${n > 1 ? 's' : ''} occulté${n > 1 ? 's' : ''}. Relis chaque page avant d'exporter.` : 'Rien de nouveau trouvé.') + s;
  } catch (e) { console.error(e); $('bilan').textContent = 'Analyse impossible sur ce PDF.'; }
  $('occulter').disabled = !pages.length;
}
$('occulter').onclick = occulter;
$('termes').onkeydown = (e) => { if (e.key === 'Enter' && pages.length) occulter(); };
function listerZones() {
  const lots = new Map();
  pages.forEach((p, i) => p.objs.forEach((o) => { if (o.t === 'occ') { const k = o.lot || 'm' + o.id; if (!lots.has(k)) lots.set(k, { i, p, o, ids: [] }); lots.get(k).ids.push(o.id); } }));
  $('liste').replaceChildren(...[...lots.values()].map(({ i, p, o, ids }) => {
    const li = document.createElement('li'), a = document.createElement('button'), s = document.createElement('small'), x = document.createElement('button');
    a.className = 'voir'; a.textContent = o.texte || 'Zone tracée à la main'; s.textContent = 'Page ' + (i + 1); a.append(s);
    a.onclick = () => { prendre('main'); choisi = o.id; const r = vues.get(p.id).feuille.getBoundingClientRect(), [, b, , d, , ty] = matrice(p); scrollTo({ top: scrollY + r.top + (b * o.x + d * o.y + ty) * r.width / dims(p)[0] - innerHeight / 2, behavior: 'smooth' }); rafraichir(); };
    x.className = 'oter'; x.textContent = 'Retirer'; x.onclick = () => modifier(() => { const q = pages.find((q) => q.id === p.id); q.objs = q.objs.filter((o) => !ids.includes(o.id)); });
    li.append(a, x); return li;
  }));
}

// ---- Propriétés de l'objet choisi ----
let avantSaisie = null;
function montrerProprietes() {
  const { o } = trouver(choisi); $('proprietes').hidden = !o; if (!o) return;
  const t = o.t === 'texte' || o.t === 'corr';
  $('p-texte').hidden = $('p-petit').hidden = $('p-grand').hidden = !t; $('p-couleur').hidden = !o.couleur;
  if (t && $('p-texte').value !== o.texte) $('p-texte').value = o.texte;
  if (o.couleur) $('p-couleur').value = o.couleur;
}
const regler = (fn) => { const { p, o } = trouver(choisi); if (!o) return; fn(o); if (o.taille) ajusterTexte(o); redessiner(p); };
for (const c of ['p-texte', 'p-couleur']) {
  $(c).addEventListener('focus', () => { avantSaisie = instantane(); });
  $(c).addEventListener('input', () => { avantSaisie ??= instantane(); regler((o) => { if (c === 'p-texte') o.texte = $(c).value; else o.couleur = $(c).value; }); });
  $(c).addEventListener('change', () => { if (avantSaisie && avantSaisie !== instantane()) memoriser(avantSaisie); avantSaisie = instantane(); $('annuler').disabled = !passe.length; $('retablir').disabled = !futur.length; });
}
$('p-petit').onclick = () => modifier(() => regler((o) => { o.taille = Math.max(5, o.taille - 1); }));
$('p-grand').onclick = () => modifier(() => regler((o) => { o.taille = Math.min(120, o.taille + 1); }));
const supprimer = () => modifier(() => { const { p, o } = trouver(choisi); if (o) p.objs = p.objs.filter((q) => q !== o); choisi = null; });
$('p-suppr').onclick = supprimer;
$('p-ok').onclick = () => { choisi = null; rafraichir(); };
$('annuler').onclick = () => voyager(passe, futur); $('retablir').onclick = () => voyager(futur, passe);
addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? voyager(futur, passe) : voyager(passe, futur); }
  else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); voyager(futur, passe); }
  else if ((k === 'delete' || k === 'backspace') && choisi) { e.preventDefault(); supprimer(); }
  else if (k === 'escape') prendre('main');
});
const zoomer = (f) => { zoom = Math.max(0.5, Math.min(3, zoom * f)); $('pages').style.setProperty('--l', zoom); $('pages').style.alignItems = zoom > 1 ? 'flex-start' : 'center'; visibles.forEach(rendre); };
$('plus').onclick = () => zoomer(1.25); $('moins').onclick = () => zoomer(0.8);
let minuterie; addEventListener('resize', () => { clearTimeout(minuterie); minuterie = setTimeout(() => visibles.forEach(rendre), 200); });

// ---- Ouverture ----
function demanderMdp(rate) {
  return new Promise((ok) => { $('mdpTexte').textContent = rate ? 'Mot de passe incorrect, réessaie' : "Mot de passe d'ouverture"; $('mdp').value = ''; $('dlgMdp').returnValue = ''; $('dlgMdp').showModal(); $('dlgMdp').onclose = () => { ok($('dlgMdp').returnValue === 'oui' ? $('mdp').value : null); $('mdp').value = ''; }; });
}
async function charger(octets) {
  const tache = await lirePdf(octets);
  tache.onPassword = async (rendreMdp, raison) => { const m = await demanderMdp(raison === 2); m === null ? tache.destroy() : rendreMdp(m); };
  const pdf = await tache.promise, neuves = [];
  for (let n = 1; n <= pdf.numPages; n++) { const v = (await pdf.getPage(n)).getViewport({ scale: 1 }); neuves.push({ id: nid(), doc: docs.length, num: n, w: v.width, h: v.height, rot: 0, objs: [] }); }
  docs.push({ octets, pdf }); return neuves;
}
async function ouvrir(fichiers) {
  const pdfs = [...fichiers].filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)), rates = [];
  if (!pdfs.length) { $('bilan').textContent = 'Choisis un fichier PDF.'; return; }
  $('bilan').textContent = 'Ouverture…';
  for (const f of pdfs) {
    try {
      const neuves = await charger(new Uint8Array(await f.arrayBuffer()));
      if (exemple) { $('exemple')?.remove(); pages = []; passe = []; futur = []; exemple = false; }
      if (!pages.length) nomSource = f.name.replace(/\.pdf$/i, '');
      modifier(() => { pages.push(...neuves); });
    } catch (e) { console.error(e); rates.push(f.name); }
  }
  $('bilan').textContent = rates.length ? `Impossible d'ouvrir : ${rates.join(', ')}` : '';
}
$('ouvrir').onclick = $('ouvrir2').onclick = () => $('fichier').click();
$('fichier').onchange = async (e) => { const f = [...e.target.files]; e.target.value = ''; await ouvrir(f); };
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) ouvrir(e.dataTransfer.files); });
$('fichierImage').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const im = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = nid(); images[k] = im;
    // Page la plus visible à l'écran
    const vu = (p) => { const r = vues.get(p.id).el.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); };
    const p = pages.reduce((a, b) => vu(b) > vu(a) ? b : a), avant = instantane(), w = p.w * 0.35;
    const o = { id: nid(), t: 'image', img: k, x: (p.w - w) / 2, y: p.h * 0.4, w, h: w * im.height / im.width };
    p.objs.push(o); finir(avant, o);
  } catch { $('bilan').textContent = "Image illisible par ce navigateur."; }
};
addEventListener('beforeunload', (e) => { if (passe.length > 1 && !exemple) e.preventDefault(); });

// ---- Export ----
const L = PDFLib, N = (s) => L.PDFName.of(s);
const cache = (p) => p.objs.some((o) => o.t === 'occ' || o.t === 'corr');
const imageDe = (c, type) => new Promise((ok, non) => c.toBlob((b) => b ? b.arrayBuffer().then(ok) : non(new Error('Image trop grande')), type, 0.92));
const decoder = (flux) => L.decodePDFRawStream(flux).decode();
// Noms des images et formes réellement dessinées par la page
function nomsDessines(noeud) {
  const c = noeud.Contents(); if (!c) return new Set();
  const flux = c instanceof L.PDFArray ? c.asArray().map((r) => noeud.doc.context.lookup(r)) : [c];
  const texte = flux.map((f) => Array.from(decoder(f), (o) => String.fromCharCode(o)).join('')).join('\n');
  return new Set([...texte.matchAll(/\/([^\s/<>[\]()%]+)\s+Do(?![\w])/g)].map((m) => '/' + m[1]));
}
// Une page recopiée ne doit rien emporter des pages occultées ou supprimées (liens internes, ressources partagées)
function assainir(source, gardees) {
  const imagesSeules = new Set(), liste = source.getPages();
  liste.forEach((pg, i) => {
    const n = pg.node;
    if (!gardees.has(i)) return;
    for (const k of ['Thumb', 'PieceInfo', 'Metadata', 'B', 'AA']) n.delete(N(k));
    try {
      const annots = n.Annots();
      if (annots) for (let j = 0; j < annots.size(); j++) if (annots.lookup(j, L.PDFDict).lookup(N('Subtype')) === N('Widget')) throw 0; // champ : lié aux champs des autres pages
      const r = n.Resources(); const xo = r?.lookup(N('XObject'));
      if (!xo) return;
      const noms = nomsDessines(n), res = r.clone(), tri = source.context.obj({});
      for (const [k, v] of xo.entries()) if (noms.has(k.toString())) tri.set(k, v);
      res.set(N('XObject'), tri); n.set(N('Resources'), res);
    } catch { imagesSeules.add(i); }
  });
  liste.forEach((pg, i) => { if (!gardees.has(i) || imagesSeules.has(i)) for (const [k] of pg.node.entries()) if (!['/Type', '/Parent', '/MediaBox'].includes(k.toString())) pg.node.delete(k); });
  return imagesSeules;
}
async function exporter(avance) {
  const sortie = await L.PDFDocument.create(), copies = new Map(), enImage = new Set(pages.filter(cache).map((p) => p.id));
  for (const d of new Set(pages.map((p) => p.doc))) {
    const mes = pages.filter((p) => p.doc === d);
    try {
      const source = await L.PDFDocument.load(docs[d].octets, { updateMetadata: false });
      const seules = assainir(source, new Set(mes.filter((p) => !enImage.has(p.id)).map((p) => p.num - 1)));
      for (const p of mes) if (seules.has(p.num - 1)) enImage.add(p.id);
      const vives = mes.filter((p) => !enImage.has(p.id));
      (await sortie.copyPages(source, vives.map((p) => p.num - 1))).forEach((c, i) => copies.set(vives[i].id, c));
    } catch (e) { console.warn('Recopie impossible, pages en image', e); for (const p of mes) { enImage.add(p.id); copies.delete(p.id); } } // PDF chiffré ou abîmé
  }
  const c = document.createElement('canvas'), g = c.getContext('2d');
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i], [w, h] = dims(p), page = await docs[p.doc].pdf.getPage(p.num);
    avance(i / pages.length);
    if (enImage.has(p.id)) {
      const e = Math.min(200 / 72, Math.sqrt(16e6 / (w * h)));
      c.width = Math.round(w * e); c.height = Math.round(h * e);
      await page.render({ canvasContext: g, viewport: page.getViewport({ scale: e, rotation: (page.rotate + p.rot) % 360 }) }).promise;
      g.setTransform(c.width / w, 0, 0, c.height / h, 0, 0); g.transform(...matrice(p));
      for (const o of p.objs) if (o.t !== 'occ') dessiner(g, o);
      for (const o of p.objs) if (o.t === 'occ') dessiner(g, o); // le noir toujours au-dessus
      g.setTransform(1, 0, 0, 1, 0, 0);
      sortie.addPage([w, h]).drawImage(await sortie.embedJpg(await imageDe(c, 'image/jpeg')), { x: 0, y: 0, width: w, height: h });
    } else {
      const copie = copies.get(p.id); sortie.addPage(copie);
      if (p.objs.length) {
        const e = Math.min(200 / 72, Math.sqrt(16e6 / (p.w * p.h)));
        c.width = Math.round(p.w * e); c.height = Math.round(p.h * e);
        g.setTransform(e, 0, 0, e, 0, 0);
        for (const o of p.objs) dessiner(g, o);
        g.setTransform(1, 0, 0, 1, 0, 0);
        const [x, y] = page.getViewport({ scale: 1 }).convertToPdfPoint(0, p.h);
        const surlignage = p.objs.every((o) => o.t === 'surl');
        copie.drawImage(await sortie.embedPng(await imageDe(c, 'image/png')), { x, y, width: p.w / (page.userUnit || 1), height: p.h / (page.userUnit || 1), rotate: L.degrees(page.rotate), ...(surlignage && { blendMode: L.BlendMode.Multiply }) });
      }
      copie.setRotation(L.degrees((page.rotate + p.rot) % 360));
    }
    await new Promise((r) => setTimeout(r));
  }
  sortie.setProducer(''); sortie.setCreator('');
  return { octets: await sortie.save(), enImage };
}
// Relit le PDF produit : pages occultées sans texte, et textes occultés encore présents ailleurs
async function controler(octets, enImage) {
  const pdf = await (await lirePdf(octets)).promise, restes = [];
  const lisse = (s) => Detection.plier(s).replace(/\s+/g, '');
  const mots = [...new Map(pages.flatMap((p) => p.objs).filter((o) => o.t === 'occ' && o.texte).map((o) => [lisse(o.texte), o.texte]))].filter(([k]) => k.length > 3);
  for (let i = 0; i < pages.length; i++) {
    const t = lisse((await (await pdf.getPage(i + 1)).getTextContent()).items.map((x) => x.str).join(' '));
    if (enImage.has(pages[i].id)) { if (t) throw new Error('Texte restant page ' + (i + 1)); continue; }
    for (const [k, s] of mots) if (t.includes(k)) restes.push(`« ${s} » page ${i + 1}`);
  }
  pdf.loadingTask.destroy(); return restes;
}
$('exporter').onclick = () => {
  choisi = null; rafraichir();
  const n = pages.filter(cache).length;
  $('nom').value = nomSource + (n ? '-occulte' : '-modifie');
  $('etat').textContent = n ? `${n} page${n > 1 ? 's' : ''} sur ${pages.length} ser${n > 1 ? 'ont' : 'a'} convertie${n > 1 ? 's' : ''} en image pour supprimer réellement le texte caché.` : 'Aucune zone occultée : le texte reste sélectionnable.';
  $('dlgExport').showModal();
};
$('fermer').onclick = () => $('dlgExport').close();
$('lancer').onclick = async () => {
  $('lancer').disabled = $('fermer').disabled = true; $('avance').hidden = false; $('etat').textContent = 'Export en cours…';
  try {
    const { octets, enImage } = await exporter((v) => { $('avance').value = v; });
    $('etat').textContent = 'Contrôle du fichier…'; $('avance').value = 1;
    const restes = await controler(octets, enImage), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([octets], { type: 'application/pdf' }));
    a.download = ($('nom').value.trim().replace(/[\\/:*?"<>|]/g, '-') || 'document').replace(/\.pdf$/i, '') + '.pdf'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    const caches = pages.filter(cache).length;
    $('etat').textContent = restes.length ? `Fichier enregistré, mais un texte occulté apparaît encore ailleurs :\n${restes.join('\n')}\nRelance l'occultation pour couvrir ces pages.` : 'Fichier enregistré.' + (caches ? ' Contrôle réussi : aucun texte ne subsiste sous les zones cachées.' : '');
  } catch (e) { console.error(e); $('etat').textContent = "L'export a échoué, aucun fichier n'a été enregistré.\n" + e.message; }
  $('avance').hidden = true; $('lancer').disabled = $('fermer').disabled = false;
};

// ---- Exemple fictif affiché au départ ----
(async () => {
  try {
    const d = await L.PDFDocument.create(), f = await d.embedFont('Helvetica'), b = await d.embedFont('Helvetica-Bold'), p = d.addPage([595, 842]);
    const t = (s, x, y, taille = 11, police = f) => p.drawText(s, { x, y, size: taille, font: police });
    t('Atelier Martin', 56, 770, 18, b); t('8 impasse du Moulin', 56, 750); t('44190 Clisson', 56, 735); t('contact@atelier-martin.example', 56, 720);
    t('Mme Claire Exemple', 340, 680); t('Résidence les Pins', 340, 665); t('27 bis rue des Tisserands', 340, 650); t('44000 Nantes', 340, 635);
    t('Devis n° 2026-118', 56, 570, 16, b);
    ['Madame,', '', 'Suite à notre visite, voici notre proposition pour la réfection de la terrasse', 'située au 14 chemin de la Garenne, 44190 Gétigné.', '', 'Dépose de l\'ancien revêtement : 640 euros', 'Pose de lames en châtaignier, 32 m² : 3 150 euros', '', 'Les travaux peuvent commencer début mars.'].forEach((s, i) => t(s, 56, 535 - i * 18));
    const neuves = await charger(await d.save());
    if (pages.length) return;
    exemple = true; nomSource = 'exemple'; pages = neuves;
    const e = document.createElement('div'); e.id = 'exemple'; e.textContent = 'Exemple fictif. Ouvre ton PDF pour le remplacer.'; $('pages').prepend(e);
    afficher(); await occulter();
  } catch (e) { console.error(e); if (!pages.length) $('bilan').textContent = 'Navigateur trop ancien pour lire les PDF.'; }
})();
}
