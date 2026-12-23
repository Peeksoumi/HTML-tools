/* ===== Boucle de jeu, commandes, affichage de la partie ===== */
const $ = id => document.getElementById(id);
const JEU = { m: null, moi: 0, mode: null, pause: false, niveau: 0, noms: null, tactile: matchMedia('(pointer: coarse)').matches, acc: 0, fini: false, tac: 0, dernierTop: 0 };
const CMD = { x: 0, y: 0, b: false, touches: {}, doigt: null };
let scene = null, dernier = 0;

function commencer(m, moi, mode, noms) {
  Object.assign(JEU, { m, moi, mode, noms: noms || null, pause: false, fini: false, acc: 0, niveau: m.niveau, dernierTop: 0 });
  CMD.b = false; CMD.x = CMD.y = 0; CMD.doigt = null; FX.length = 0; document.body.classList.add('enjeu'); montrer(null); taille(); sonPret();
  $('hud').hidden = false; $('touches').hidden = !JEU.tactile; $('maree').hidden = !m.lv.maree; $('astuce').hidden = true; messageJeu('');
  annonce(m.lv.n); jalons();
}
function jouerSolo(niveau) { commencer(creerMonde(niveau, 1, (Math.random() * 2 ** 31) | 0), 0, 'solo'); }
function quitterPartie() { JEU.m = null; JEU.mode = null; document.body.classList.remove('enjeu'); $('hud').hidden = true; $('touches').hidden = true; $('astuce').hidden = true; }

/* ---------- Commandes ---------- */
const CLAVES = { ArrowUp: 'h', KeyW: 'h', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'g', KeyA: 'g', ArrowRight: 'd', KeyD: 'd' }; // positions de touches : ZQSD sur un clavier français
addEventListener('keydown', e => {
  if (!JEU.m || JEU.fini) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { basculePause(); return; }
  if (JEU.pause) return;
  if (CLAVES[e.code]) { CMD.touches[CLAVES[e.code]] = 1; e.preventDefault(); }
  else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) appuiPrendre(); }
  else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Enter') { e.preventDefault(); CMD.b = true; }
});
addEventListener('keyup', e => { if (CLAVES[e.code]) delete CMD.touches[CLAVES[e.code]]; if (['KeyE', 'ShiftLeft', 'ShiftRight', 'Enter'].includes(e.code)) CMD.b = false; });
addEventListener('blur', () => { CMD.touches = {}; CMD.b = false; });
function lireCommandes() { const k = CMD.touches; let x = (k.d ? 1 : 0) - (k.g ? 1 : 0), y = (k.b ? 1 : 0) - (k.h ? 1 : 0); if (!x && !y) { x = CMD.x; y = CMD.y; } const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; }
function appuiPrendre() {
  const m = JEU.m; if (!m || JEU.pause || m.fini) return; const g = cible(m, m.joueurs[JEU.moi]);
  if (JEU.mode === 'solo') prendre(m, JEU.moi, g); else resEnvoyer({ t: 'p', g });
}
function brancherTactile() {
  const c = $('scene'), R = 52;
  c.addEventListener('pointerdown', e => {
    if (!JEU.m || JEU.pause) return; if (e.pointerType === 'touch' && !JEU.tactile) { JEU.tactile = true; $('touches').hidden = false; taille(); }
    if (e.pointerType === 'mouse' || CMD.doigt) return; CMD.doigt = { id: e.pointerId, x: e.clientX, y: e.clientY }; const m = $('manette'); m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px'; m.classList.add('actif'); c.setPointerCapture(e.pointerId);
  });
  c.addEventListener('pointermove', e => { const d = CMD.doigt; if (!d || d.id !== e.pointerId) return; let x = e.clientX - d.x, y = e.clientY - d.y; const l = Math.hypot(x, y); if (l > R) { d.x += x * (1 - R / l); d.y += y * (1 - R / l); x *= R / l; y *= R / l; const m = $('manette'); m.style.left = d.x + 'px'; m.style.top = d.y + 'px'; } $('manche').style.transform = `translate(${x}px,${y}px)`; const v = Math.min(1, l / 30); CMD.x = l < 8 ? 0 : x / Math.max(1, Math.hypot(x, y)) * v; CMD.y = l < 8 ? 0 : y / Math.max(1, Math.hypot(x, y)) * v; });
  const fin = e => { if (!CMD.doigt || CMD.doigt.id !== e.pointerId) return; CMD.doigt = null; CMD.x = CMD.y = 0; const m = $('manette'); m.classList.remove('actif'); m.style.left = m.style.top = ''; $('manche').style.transform = ''; };
  c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin);
  const p = $('t-prendre'), a = $('t-agir'); p.addEventListener('pointerdown', e => { e.preventDefault(); appuiPrendre(); });
  a.addEventListener('pointerdown', e => { e.preventDefault(); a.setPointerCapture(e.pointerId); CMD.b = true; }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) a.addEventListener(t, () => { CMD.b = false; });
  for (const b of [p, a, c]) b.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------- Boucle ---------- */
function boucle(ms) {
  requestAnimationFrame(boucle);
  const dt = Math.min(0.1, (ms - dernier) / 1000 || 0); dernier = ms; const m = JEU.m;
  if (!m) { if (!$('menu').hidden) dessinerAffiche(ms / 1000); return; }
  if (!JEU.pause && !JEU.fini) {
    const [x, y] = lireCommandes(), j = m.joueurs[JEU.moi];
    if (JEU.mode === 'solo') { j.ent.x = x; j.ent.y = y; j.ent.b = CMD.b ? 1 : 0; JEU.acc += dt; while (JEU.acc >= 1 / 60) { JEU.acc -= 1 / 60; etape(m, 1 / 60); } }
    else resAnticiper(m, x, y, dt);
    j.vise = cible(m, j); evenements(m); sonsContinus(m, dt); musique(m.duree - m.t < 30); tableau(m, j);
    if (m.fini) terminer();
  }
  dessinerScene(scene, m, JEU.moi, JEU.pause ? 0 : dt, JEU.noms);
}
const REFUS = { bol: 'Cet ingrédient ne complète aucun plat du menu.', cru: 'À préparer d’abord : couper ou cuire.', couper: 'À couper avant la cuisson.', commande: 'Ce n’est pas sa commande.', vide: 'Le bol est vide.', bac: 'Attendez que le bac accoste.', eponge: 'Maintenez « Agir » pour arrêter le débordement.' };
function evenements(m) {
  for (const [type, i, qui, x] of m.ev) {
    const moi = qui === JEU.moi;
    if (type === 'non') { if (moi) { bruit('non'); if (REFUS[x]) messageJeu(REFUS[x]); } continue; }
    bruit(type); if (moi && JEU.tactile && ['pris', 'pose', 'dresse', 'servi'].includes(type)) try { navigator.vibrate && navigator.vibrate(type === 'servi' ? 40 : 12); } catch (_) { }
    if (type === 'servi') { ajouterFx('texte', i, ['+' + x, '#ffc94a'], 1.3); ajouterFx('eclats', i, '#ffc94a'); if (m.serie > 1) ajouterFx('texte', i + COLS, ['Série de ' + m.serie, '#ffffff', 0.4], 1.5); }
    else if (type === 'parti') { ajouterFx('texte', i, [x ? '−' + x : 'Parti !', '#ff8b73'], 1.4); messageJeu('Un client est reparti sans manger.'); }
    else if (type === 'coupe') ajouterFx('eclats', i, '#c5e88f', 0.5);
    else if (type === 'deborde') { ajouterFx('texte', i, ['Ça déborde !', '#ffffff', 0.5], 1.6); ajouterFx('eclats', i, '#f7fbfa'); }
    else if (type === 'mousse' || type === 'eponge') ajouterFx('eclats', i, '#d8ecee', 0.5);
    else if (type === 'haute') annonce('Marée haute'); else if (type === 'basse') annonce('Marée basse');
    else if (type === 'emporte') { ajouterFx('texte', i, ['Emporté !', '#8fd8e0', 0.42], 1.3); }
  }
  m.ev.length = 0;
}
function sonsContinus(m, dt) { JEU.tac -= dt; if (JEU.tac > 0) return; for (const j of m.joueurs) if (j.agit >= 0) { bruit(m.plan[j.agit] === 'D' ? 'tac' : 'eponge'); JEU.tac = 0.17; return; } }

/* ---------- Tableau de bord ---------- */
const ecrire = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function tableau(m, j) {
  const reste = Math.max(0, Math.ceil(m.duree - m.t)); ecrire($('temps'), ((reste / 60) | 0) + ':' + String(reste % 60).padStart(2, '0')); $('temps').classList.toggle('vite', reste <= 30);
  if (reste <= 10 && reste !== JEU.dernierTop && reste > 0) { JEU.dernierTop = reste; bruit('top'); }
  ecrire($('ecus'), String(m.ecus));
  const b = JEU.buts, n = b.filter(v => m.ecus >= v).length; [...$('jalons').children].forEach((e, i) => e.classList.toggle('allume', i < n)); ecrire($('prochain'), n < 3 ? '/ ' + b[n] : '');
  if (m.lv.maree) { const a = maree(m); $('niveau-eau').style.height = (12 + 88 * a.h) + '%'; ecrire($('maree-txt'), (a.haute ? 'Haute ' : 'Basse ') + Math.ceil(a.avant) + ' s'); $('maree').classList.toggle('alerte', a.alerte); }
  const g = j.vise, c = g >= 0 ? m.plan[g] : '', o = g >= 0 ? objetEn(m, g) : null, f = m.feux[g];
  ecrire($('l-prendre'), j.main ? (c === 'Q' ? 'Servir' : c === 'C' ? 'Jeter' : f && vaSur(j.main, c) ? 'Cuire' : 'Poser') : 'Prendre');
  const acte = f && f.e === 2 ? 'Arrêter' : c === 'D' && aCouper(o) ? 'Couper' : cibleMousse(m, j) >= 0 ? 'Éponger' : ''; ecrire($('l-agir'), acte || 'Agir'); $('t-agir').classList.toggle('utile', !!acte); $('t-prendre').classList.toggle('utile', g >= 0 && !!(j.main || o || CAISSES[c] || c === 'A' || (f && f.e === 1)));
  const as = JEU.mode === 'solo' && m.niveau === 0 && m.servis < 2 ? astuce(m, j, o, c) : ''; $('astuce').hidden = !as; if (as) ecrire($('astuce'), as);
}
function jalons() { JEU.buts = buts(JEU.niveau, JEU.m.n); }
/* Première cuisine : une phrase dit quoi faire selon ce que tient la cocotte */
function astuce(m, j, o, c) {
  const h = j.main, attend = m.barques.filter(q => q.p && q.p.e === 0), B = JEU.tactile ? 'le bouton bleu' : 'E';
  if (h && estBol(h)) { const l = contenu(h), a = attend.find(q => memes(PLATS[q.p.r].i, l)); if (a) return 'Bol complet : portez-le devant la barque qui l’attend, au bord de la rivière.'; const v = attend.find(q => l.every(k => PLATS[q.p.r].i.includes(k))); if (v) return 'Il manque : ' + PLATS[v.p.r].i.filter(k => !l.includes(k)).map(k => INGR[k].n).join(', ') + '. Posez le bol sur un comptoir en attendant.'; return 'Gardez ce bol sur un comptoir pour une prochaine barque.'; }
  if (h) return aCouper(h) ? 'Posez-le sur une planche à découper.' : 'Mettez-le dans un bol, sur la pile ou déjà posé.';
  if (c === 'D' && aCouper(o)) return 'Devant la planche, maintenez ' + B + ' pour couper.';
  if (m.obj.some((v, i) => m.plan[i] === 'D' && v && pret(v))) return 'C’est coupé : reprenez l’ingrédient.';
  if (m.obj.some((v, i) => m.plan[i] === 'D' && aCouper(v))) return 'Placez-vous devant la planche pour couper.';
  return attend.length ? 'Le ticket montre les ingrédients : prenez-en un dans une cagette, en bas.' : 'Une barque arrive…';
}
let tMsg = 0, tAnn = 0;
function messageJeu(t) { const e = $('message'); e.textContent = t; e.hidden = !t; clearTimeout(tMsg); if (t) tMsg = setTimeout(() => { e.hidden = true; }, 2600); }
function annonce(t) { const e = $('annonce'); e.textContent = t; e.hidden = false; e.classList.remove('va'); void e.offsetWidth; e.classList.add('va'); clearTimeout(tAnn); tAnn = setTimeout(() => { e.hidden = true; }, 1700); }

/* ---------- Pause et fin ---------- */
function basculePause() { if (!JEU.m || JEU.fini) return; const ligne = JEU.mode === 'ligne', v = $('pause').hidden; if (!ligne) JEU.pause = v; $('p-titre').textContent = ligne ? 'La partie continue' : 'Pause'; $('p-refaire').hidden = ligne; $('p-quitter').textContent = ligne ? 'Quitter le salon' : 'Quitter la cuisine'; montrer(v ? 'pause' : null); CMD.b = false; CMD.touches = {}; }
document.addEventListener('visibilitychange', () => { if (document.hidden && JEU.m && JEU.mode === 'solo' && !JEU.pause && !JEU.fini) basculePause(); });
function records() { try { return JSON.parse(lsLire('ca-deborde.records')) || {}; } catch (_) { return {}; } }
function terminer() {
  JEU.fini = true; const m = JEU.m, n = lanternes(m.niveau, m.n, m.ecus), b = buts(m.niveau, m.n), r = records(), av = r[m.niveau] || { e: 0, l: 0 };
  const record = m.ecus > av.e; r[m.niveau] = { e: Math.max(av.e, m.ecus), l: Math.max(av.l, n) }; lsEcrire('ca-deborde.records', JSON.stringify(r));
  $('f-titre').textContent = ['La cuisine a coulé', 'Service assuré', 'Beau service', 'Service éclatant'][n]; $('f-ecus').textContent = m.ecus + ' écus';
  $('f-lanternes').replaceChildren(...lampes(n)); $('f-lanternes').setAttribute('aria-label', n + ' lanterne' + (n > 1 ? 's' : '') + ' sur 3');
  $('f-detail').textContent = `${m.servis} client${m.servis > 1 ? 's' : ''} servi${m.servis > 1 ? 's' : ''}, ${m.partis} reparti${m.partis > 1 ? 's' : ''} le ventre vide.` + (n < 3 ? ` Prochaine lanterne à ${b[n]} écus.` : '') + (record && av.e ? ' Nouveau record !' : '');
  const ligne = JEU.mode === 'ligne'; $('f-suivant').hidden = ligne || m.niveau >= NIVEAUX.length - 1; $('f-refaire').hidden = ligne; $('f-cuisines').textContent = ligne ? 'Retour au salon' : 'Choisir une cuisine';
  setTimeout(() => { if (JEU.fini) { montrer('fin'); $('touches').hidden = true; } }, 900);
}
function lampes(n) { return [0, 1, 2].map(i => { const e = document.createElement('i'); e.className = 'lanterne' + (i < n ? ' allume' : ''); return e; }); }

function taille() {
  DPR = Math.min(2.5, devicePixelRatio || 1); const c = $('scene'), w = innerWidth, h = innerHeight; c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); scene = c.getContext('2d');
  cadrer(w, h, JEU.tactile, $('barre').offsetHeight || 50); fondCle = ''; document.body.classList.toggle('paysage', w >= h);
  const bas = VUE.oy + VUE.s * (LIGNES + 0.45); document.documentElement.style.setProperty('--bas', (VUE.portrait ? Math.min(bas, h - 170) : h * 0.45) + 'px');
}
addEventListener('resize', taille);
