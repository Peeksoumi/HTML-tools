#!/usr/bin/env node
'use strict';
/* Ça déborde ! — serveur de jeu en ligne (Node.js 16 ou plus, aucune dépendance), bâti sur celui de Mythomachie.
   - WebSocket sur /ca-deborde/ws ; état JSON sur /ca-deborde/api/status.
   - Salons à code de 4 lettres, 4 joueurs au plus ; l'hôte choisit la cuisine et lance le service, puis tout le monde revient au salon.
   - Partie autoritaire : le serveur fait tourner src/js/00-moteur.js à 30 pas par seconde et envoie l'état 15 fois par seconde.
   - Coupure : la place est gardée et rendue avec le même jeton.
   - Se relance de lui-même (via systemd) quand son code change, dès qu'aucune partie n'est en cours.
   Lancement : PORT=8094 node server.js */
const http = require('http'), crypto = require('crypto'), zlib = require('zlib'), fs = require('fs'), path = require('path'), vm = require('vm');
const PORT = +(process.env.PORT || 8094), HOST = process.env.HOST || '127.0.0.1';
const MOTEUR = path.join(__dirname, '..', 'src', 'js', '00-moteur.js');
const boite = vm.createContext({ console });
vm.runInContext(fs.readFileSync(MOTEUR, 'utf8') + '\n;globalThis.M = { creerMonde, etape, prendre, photo, NIVEAUX, VERSION_JEU };', boite, { filename: 'moteur.js' });
const M = boite.M, MAX_SALONS = 40, MAX_CLIENTS = 160, MAX_JOUEURS = 4, PAS = 1 / 30;
const GARDE_SALON = 20 * 60000, HOTE_ABSENT = 60000, PARTIE_VIDE = 60000;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

/* ---------- WebSocket minimal ---------- */
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const TAIL = Buffer.from([0, 0, 0xff, 0xff]);
class Conn {
  constructor(sock, deflate, head) {
    this.sock = sock; this.deflate = deflate; this.buf = Buffer.alloc(0); this.frag = null; this.open = true;
    this.id = crypto.randomBytes(4).toString('hex'); this.lastPong = Date.now(); this.bucket = 90; this.bucketT = Date.now();
    sock.setNoDelay(true);
    sock.on('data', d => this._data(d));
    sock.on('close', () => this._closed());
    sock.on('error', () => this._closed());
    if (head && head.length) this._data(head);
  }
  _data(d) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    if (this.buf.length > 1 << 20) { this.close(1009); return; }
    while (this.open && this._frame());
  }
  _frame() {
    const b = this.buf; if (b.length < 2) return false;
    const fin = b[0] & 0x80, rsv1 = b[0] & 0x40, op = b[0] & 0x0f, masked = b[1] & 0x80;
    let len = b[1] & 0x7f, off = 2;
    if (len === 126) { if (b.length < 4) return false; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) return false; if (b.readUInt32BE(2)) { this.close(1009); return false; } len = b.readUInt32BE(6); off = 10; }
    if (!masked) { this.close(1002); return false; }
    if (len > 256 * 1024) { this.close(1009); return false; }
    if (b.length < off + 4 + len) return false;
    const mask = b.subarray(off, off + 4); off += 4;
    const p = Buffer.from(b.subarray(off, off + len));
    for (let i = 0; i < len; i++) p[i] ^= mask[i & 3];
    this.buf = b.subarray(off + len);
    if (op === 8) { this.close(1000); return false; }
    if (op === 9) { this._send(0x8a, p); return true; }
    if (op === 10) { this.lastPong = Date.now(); return true; }
    if (op === 1 || op === 2) this.frag = { op, rsv1, parts: [p] };
    else if (op === 0 && this.frag) this.frag.parts.push(p);
    else return true;
    if (!fin) return true;
    const f = this.frag; this.frag = null;
    let data = Buffer.concat(f.parts);
    if (f.rsv1) {
      if (!this.deflate) { this.close(1002); return false; }
      try { data = zlib.inflateRawSync(Buffer.concat([data, TAIL]), { finishFlush: zlib.constants.Z_SYNC_FLUSH }); } catch (_) { this.close(1007); return false; }
    }
    if (f.op === 1 && this.onmessage) { try { this.onmessage(data.toString('utf8')); } catch (e) { log('erreur message', e && e.stack || e); } }
    return true;
  }
  _send(b0, payload) {
    if (!this.open) return;
    const n = payload.length; let h;
    if (n < 126) h = Buffer.from([b0, n]);
    else if (n < 65536) { h = Buffer.alloc(4); h[0] = b0; h[1] = 126; h.writeUInt16BE(n, 2); }
    else { h = Buffer.alloc(10); h[0] = b0; h[1] = 127; h.writeUInt32BE(0, 2); h.writeUInt32BE(n, 6); }
    this.sock.write(Buffer.concat([h, payload]));
  }
  send(obj) {
    if (!this.open) return;
    let data = Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj), 'utf8'), b0 = 0x81;
    if (this.deflate && data.length > 200) {
      const z = zlib.deflateRawSync(data, { finishFlush: zlib.constants.Z_SYNC_FLUSH });
      data = z.subarray(0, z.length - 4); b0 |= 0x40;
    }
    this._send(b0, data);
  }
  get busy() { return this.sock.writableLength > 384 * 1024; }
  ping() { this._send(0x89, Buffer.alloc(0)); }
  close(code) {
    if (!this.open) return;
    const p = Buffer.alloc(2); p.writeUInt16BE(code || 1000, 0);
    try { this._send(0x88, p); } catch (_) { }
    this.open = false; try { this.sock.end(); } catch (_) { }
    setTimeout(() => { try { this.sock.destroy(); } catch (_) { } }, 1000);
    this._closed();
  }
  _closed() { if (this.gone) return; this.gone = true; this.open = false; if (this.onclose) this.onclose(); }
}

/* ---------- Salons ---------- */
const salons = new Map(), clients = new Set();
function code4() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let c; do { c = ''; for (let i = 0; i < 4; i++) c += A[crypto.randomInt(A.length)]; } while (salons.has(c)); return c; }
const propre = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);
const membre = c => c.salon ? c.salon.membres.find(m => m.jeton === c.jeton) : null;
const tous = (s, o) => { for (const m of s.membres) if (m.client) m.client.send(o); };
const info = (s, msg) => tous(s, { t: 'info', msg });
function envoyerSalon(s) {
  const joueurs = s.membres.map(m => ({ nom: m.nom, on: !!m.client, hote: m.jeton === s.hote }));
  s.membres.forEach((m, i) => { if (m.client) m.client.send({ t: 'salon', code: s.code, niveau: s.niveau, joueurs, vous: i, hote: m.jeton === s.hote, cours: !!s.monde }); });
}
function entrer(s, c) {
  const m = { jeton: c.jeton, nom: c.nom, client: c, place: null, parti: 0 };
  s.membres.push(m); c.salon = s; envoyerSalon(s);
}
function sortir(c, expres) {
  const s = c.salon, m = membre(c); c.salon = null; if (!s || !m) return;
  if (s.monde && m.place != null) { const j = s.monde.joueurs[m.place]; j.on = false; j.ent.x = j.ent.y = j.ent.b = 0; info(s, m.nom + (expres ? ' a quitté la cuisine.' : ' s’est déconnecté.')); }
  if (expres) { s.membres.splice(s.membres.indexOf(m), 1); if (s.hote === m.jeton && s.membres.length) s.hote = (s.membres.find(x => x.client) || s.membres[0]).jeton; }
  else { m.client = null; m.parti = Date.now(); }
  if (!s.membres.length) salons.delete(s.code); else envoyerSalon(s);
}
function reprendre(c) {
  for (const s of salons.values()) {
    const m = s.membres.find(x => x.jeton === c.jeton); if (!m) continue;
    if (m.client && m.client !== c) { const v = m.client; v.salon = null; v.send({ t: 'dehors', msg: 'Partie reprise dans une autre fenêtre.' }); }
    m.client = c; m.nom = c.nom; c.salon = s; envoyerSalon(s);
    if (s.monde && m.place != null) { s.monde.joueurs[m.place].on = true; debut(s, m); info(s, m.nom + ' est de retour.'); }
    return true;
  }
  return false;
}
function debut(s, m) { m.client.send({ t: 'debut', niveau: s.monde.niveau, n: s.monde.n, moi: m.place, noms: s.noms, s: M.photo(s.monde) }); }
function lancer(s) {
  const la = s.membres.filter(m => m.client); s.membres = la; // les absents libèrent leur place
  s.monde = M.creerMonde(s.niveau, la.length, crypto.randomInt(2 ** 31)); s.noms = la.map(m => m.nom); s.ev = []; s.tic = 0; s.vide = 0;
  la.forEach((m, i) => { m.place = i; }); envoyerSalon(s); la.forEach(m => debut(s, m));
  log('service', s.code, M.NIVEAUX[s.niveau].n, la.length, 'joueur(s)');
}
function finir(s) {
  const m = s.monde; log('service', s.code, 'terminé :', m.ecus, 'écus,', m.servis, 'servis'); s.monde = null; for (const x of s.membres) x.place = null; envoyerSalon(s);
}
const nombre = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
function recu(c, brut) {
  const ho = Date.now(); c.bucket = Math.min(90, c.bucket + (ho - c.bucketT) * 0.07); c.bucketT = ho; if (--c.bucket < 0) return;
  let d; try { d = JSON.parse(brut); } catch (_) { return; } if (!d || typeof d.t !== 'string' || (d.t !== 'hi' && !c.jeton)) return;
  const s = c.salon, m = membre(c), err = msg => c.send({ t: 'err', msg });
  if ((d.t === 'creer' || d.t === 'rejoindre') && c.v !== M.VERSION_JEU) return err('Le jeu a été mis à jour : rechargez la page.');
  switch (d.t) {
    case 'hi':
      if (c.jeton) break;
      c.nom = propre(d.nom, 14) || 'Cocotte'; c.v = d.v | 0; c.jeton = typeof d.jeton === 'string' && /^[a-f0-9]{24}$/.test(d.jeton) ? d.jeton : crypto.randomBytes(12).toString('hex');
      c.send({ t: 'bonjour', jeton: c.jeton }); if (!reprendre(c)) c.send({ t: 'dehors' }); break;
    case 'nom': c.nom = propre(d.nom, 14) || c.nom; if (m) { m.nom = c.nom; envoyerSalon(s); } break;
    case 'creer': {
      if (s) sortir(c, true); if (salons.size >= MAX_SALONS) return err('Serveur plein : réessayez dans quelques minutes.');
      const n = { code: code4(), niveau: 0, hote: c.jeton, membres: [], monde: null, noms: [], ev: [], tic: 0, vide: 0 }; salons.set(n.code, n); entrer(n, c); log('salon', n.code, 'créé'); break;
    }
    case 'rejoindre': {
      const code = propre(d.code, 4).toUpperCase(), n = salons.get(code); if (!n) return err('Aucun salon avec le code ' + (code || '?') + '.');
      if (n === s) break; if (n.membres.length >= MAX_JOUEURS) return err('Ce salon est complet.');
      if (s) sortir(c, true); entrer(n, c); info(n, c.nom + ' entre dans le salon.'); break;
    }
    case 'quitter': sortir(c, true); break;
    case 'niveau': if (m && s.hote === c.jeton && !s.monde && Number.isInteger(d.niveau) && M.NIVEAUX[d.niveau]) { s.niveau = d.niveau; envoyerSalon(s); } break;
    case 'go': if (m && s.hote === c.jeton && !s.monde) lancer(s); break;
    case 'i': if (m && s.monde && m.place != null) { const j = s.monde.joueurs[m.place]; j.ent.x = nombre(d.x); j.ent.y = nombre(d.y); j.ent.b = d.b ? 1 : 0; j.ent.g = Number.isInteger(d.g) ? d.g : -1; j.seq = d.n | 0; } break;
    case 'p': if (m && s.monde && m.place != null && Number.isInteger(d.g)) M.prendre(s.monde, m.place, d.g); break;
  }
}

/* ---------- Boucle de jeu ---------- */
let avant = process.hrtime.bigint(), acc = 0, battements = 0;
setInterval(() => {
  const ho = process.hrtime.bigint(); acc = Math.min(0.5, acc + Number(ho - avant) / 1e9); avant = ho;
  while (acc >= PAS) {
    acc -= PAS; if (++battements % 150 === 0) menage();
    for (const s of salons.values()) {
      const m = s.monde; if (!m) continue;
      try { M.etape(m, PAS); } catch (e) { log('erreur moteur', s.code, e && e.stack || e); info(s, 'Erreur du serveur : le service est arrêté.'); finir(s); continue; }
      if (++s.tic % 2 && !m.fini) continue;
      const p = M.photo(m); p.ev = m.ev.splice(0); const txt = JSON.stringify(p);
      for (const x of s.membres) if (x.client && x.place != null && !x.client.busy) x.client.send(txt);
      if (m.fini) finir(s);
    }
  }
}, 12);
function menage() {
  const ho = Date.now();
  for (const s of [...salons.values()]) {
    const la = s.membres.some(m => m.client);
    if (s.monde) { if (la) s.vide = 0; else if (!s.vide) s.vide = ho; else if (ho - s.vide > PARTIE_VIDE) finir(s); continue; }
    const n = s.membres.length; s.membres = s.membres.filter(m => m.client || ho - m.parti < GARDE_SALON); if (!s.membres.length) { salons.delete(s.code); continue; }
    const h = s.membres.find(m => m.jeton === s.hote), autre = s.membres.find(m => m.client);
    if (autre && (!h || (!h.client && ho - h.parti > HOTE_ABSENT))) { s.hote = autre.jeton; envoyerSalon(s); info(s, autre.nom + ' devient l’hôte.'); } else if (n !== s.membres.length) envoyerSalon(s);
  }
  for (const c of clients) { if (ho - c.lastPong > 40000) c.close(1001); else c.ping(); }
  relance();
}
let sig = null, attente = 0;
const signature = () => [MOTEUR, __filename].map(f => { try { return fs.statSync(f).mtimeMs; } catch (_) { return 0; } }).join();
function relance() {
  const s = signature(); if (sig === null || s === sig) { sig = s; return; }
  if (!attente) { attente = Date.now(); log('code modifié : relance dès que possible'); }
  if (![...salons.values()].some(x => x.monde) || Date.now() - attente > 10 * 60000) { log('relance pour charger le nouveau code'); process.exit(0); }
}

/* ---------- HTTP ---------- */
const serveur = http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/ca-deborde/api/status') {
    const l = [...salons.values()]; res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, v: M.VERSION_JEU, salons: l.length, services: l.filter(s => s.monde).length, joueurs: clients.size, depuis: Math.round(process.uptime()) })); return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Ça déborde ! : connectez-vous en WebSocket sur /ca-deborde/ws');
});
serveur.on('upgrade', (req, sock, head) => {
  const cle = req.headers['sec-websocket-key']; sock.on('error', () => { });
  if (req.url.split('?')[0] !== '/ca-deborde/ws' || !cle || clients.size >= MAX_CLIENTS) { sock.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
  const deflate = /permessage-deflate/.test(String(req.headers['sec-websocket-extensions'] || ''));
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(cle + WS_GUID).digest('base64') + '\r\n' +
    (deflate ? 'Sec-WebSocket-Extensions: permessage-deflate; server_no_context_takeover; client_no_context_takeover\r\n' : '') + '\r\n');
  const c = new Conn(sock, deflate, head); clients.add(c); c.onmessage = b => recu(c, b); c.onclose = () => { clients.delete(c); sortir(c, false); };
});
serveur.listen(PORT, HOST, () => { sig = signature(); log('Ça déborde ! : serveur de jeu sur', HOST + ':' + PORT); });
