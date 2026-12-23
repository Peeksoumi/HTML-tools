/* ===== Jeu en ligne : connexion au serveur du site, salon, anticipation de sa propre cocotte ===== */
const RES = { ws: null, veut: false, essais: 0, jeton: lsLire('ca-deborde.jeton'), salon: null, hote: false, code: null, seq: 0, hist: [], envoi: 0, dern: '' };
const surSite = location.protocol === 'https:' || location.protocol === 'http:';
function resAdresse() { return lsLire('ca-deborde.serveur') || new URL('ws', location.href).href.replace(/^http/, 'ws').split('#')[0].split('?')[0]; }
function monNom() { return $('nom').value.trim().slice(0, 14) || 'Cocotte'; }
function resEtat(t, ok) { $('res-etat').textContent = t; $('creer').disabled = $('rejoindre').disabled = !ok; }
function resMsg(t) { const e = $('res-msg'); e.textContent = t || ''; e.hidden = !t; }
function resOuvrir() {
  RES.veut = true; if (RES.ws && RES.ws.readyState <= 1) return;
  if (!surSite) { resEtat('Jeu en ligne indisponible dans la page téléchargée : ouvrez le jeu sur le site.', false); return; }
  resEtat('Connexion au serveur de jeu…', false); let ws; try { ws = new WebSocket(resAdresse()); } catch (_) { return; } RES.ws = ws;
  ws.onopen = () => { RES.essais = 0; resEtat('Connecté au serveur de jeu.', true); resEnvoyer({ t: 'hi', nom: monNom(), jeton: RES.jeton, v: VERSION_JEU }); };
  ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch (_) { return; } resRecu(d); };
  ws.onclose = () => {
    if (RES.ws === ws) RES.ws = null; if (!RES.veut) return; RES.essais++;
    if (JEU.mode === 'ligne') messageJeu('Connexion perdue, nouvel essai…');
    resEtat(RES.essais > 2 ? 'Pas de serveur de jeu joignable sur ce site : le jeu en ligne y est indisponible pour l’instant.' : 'Connexion interrompue, nouvel essai…', false);
    setTimeout(() => { if (RES.veut) resOuvrir(); }, Math.min(8000, 600 * 2 ** RES.essais));
  };
}
function resFermer() { RES.veut = false; if (RES.ws) RES.ws.close(); RES.ws = null; RES.salon = null; }
function resEnvoyer(o) { if (RES.ws && RES.ws.readyState === 1) RES.ws.send(JSON.stringify(o)); }
function resRecu(d) {
  if (d.t === 's') return resPhoto(d);
  if (d.t === 'bonjour') { RES.jeton = d.jeton; lsEcrire('ca-deborde.jeton', d.jeton); if (RES.code) { resEnvoyer({ t: 'rejoindre', code: RES.code }); RES.code = null; } }
  else if (d.t === 'salon') { const neuf = !RES.salon; RES.salon = d; RES.hote = d.hote; if (neuf) resMsg(''); if (JEU.mode !== 'ligne') { montrer('salon'); dessinerSalon(); } else if (!$('fin').hidden) dessinerSalon(); }
  else if (d.t === 'dehors') { const etait = !!RES.salon || JEU.mode === 'ligne'; RES.salon = null; if (JEU.mode === 'ligne') quitterPartie(); if (etait) { montrer('ligne'); if (d.msg) resMsg(d.msg); } }
  else if (d.t === 'err') { if (JEU.mode === 'ligne') messageJeu(d.msg); else { resMsg(d.msg); $('salon-msg').textContent = d.msg; } }
  else if (d.t === 'info') { if (JEU.mode === 'ligne') messageJeu(d.msg); else $('salon-msg').textContent = d.msg; }
  else if (d.t === 'debut') { const m = creerMonde(d.niveau, d.n, 1); RES.hist = []; RES.seq = 0; m.joueurs.forEach(j => { j.buf = []; }); commencer(m, d.moi, 'ligne', d.noms); if (d.s) resPhoto(d.s); }
}
/* État reçu 15 fois par seconde. Ma cocotte avance sans attendre le serveur ; l'écart constaté est rattrapé en douceur */
function resPhoto(s) {
  const m = JEU.m; if (JEU.mode !== 'ligne' || !m || JEU.fini) return; appliquer(m, s); if (s.ev) m.ev.push(...s.ev);
  const ho = performance.now();
  m.joueurs.forEach((j, q) => {
    if (q !== JEU.moi) { j.buf.push([ho, j.sx, j.sy, j.sfx, j.sfy, j.sva]); if (j.buf.length > 12) j.buf.shift(); return; }
    const i = RES.hist.findIndex(h => h[0] === j.seq); let ex = j.sx - j.x, ey = j.sy - j.y;
    if (i >= 0) { ex = j.sx - RES.hist[i][1]; ey = j.sy - RES.hist[i][2]; RES.hist.splice(0, i); }
    const f = Math.hypot(ex, ey) > 1.2 ? 1 : 0.2; if (i < 0 && f < 1 && j.va > 0) return;
    j.x += ex * f; j.y += ey * f; for (const h of RES.hist) { h[1] += ex * f; h[2] += ey * f; }
  });
}
function resAnticiper(m, x, y, dt) {
  const j = m.joueurs[JEU.moi], ho = performance.now(); m.t = Math.min(m.duree, m.t + dt); avancer(m, j, x, y, dt);
  const b = CMD.b ? 1 : 0, g = b ? cible(m, j) : -1, cle = [x.toFixed(2), y.toFixed(2), b, g].join();
  if (ho - RES.envoi > (cle === RES.dern ? 66 : 30)) { RES.envoi = ho; RES.dern = cle; RES.seq++; RES.hist.push([RES.seq, j.x, j.y]); if (RES.hist.length > 60) RES.hist.shift(); resEnvoyer({ t: 'i', n: RES.seq, x: +x.toFixed(2), y: +y.toFixed(2), b, g }); }
  m.joueurs.forEach((o, q) => { // les autres : affichés avec 110 ms de retard, entre deux états reçus
    if (q === JEU.moi || !o.buf.length) return; const t = ho - 110, B = o.buf; let k = B.length - 1; while (k > 0 && B[k][0] > t) k--;
    const a = B[k], c = B[Math.min(k + 1, B.length - 1)], u = c === a ? 1 : Math.max(0, Math.min(1, (t - a[0]) / (c[0] - a[0]))); o.x = a[1] + (c[1] - a[1]) * u; o.y = a[2] + (c[2] - a[2]) * u; o.fx = c[3]; o.fy = c[4]; o.va = c[5];
  });
}
