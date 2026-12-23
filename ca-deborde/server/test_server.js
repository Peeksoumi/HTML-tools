'use strict';
/* Serveur local + clients WebSocket : salon, partie à trois, coupure et reprise, refus. Usage : node server/test_server.js */
const { spawn } = require('child_process'), path = require('path'), assert = require('assert');
const PORT = 18094, U = `ws://127.0.0.1:${PORT}/ca-deborde/ws`, dodo = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, PORT }, stdio: ['ignore', 'inherit', 'inherit'] });
function client(nom, jeton, v = 1) {
  const c = { msgs: [], etats: 0, ws: new WebSocket(U) }; c.dit = o => c.ws.send(JSON.stringify(o)); c.ws.onopen = () => c.dit({ t: 'hi', nom, jeton, v });
  c.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 's') { c.etats++; c.s = m; } else c.msgs.push(m); c[m.t] = m; };
  c.attend = async (t, f) => { for (let i = 0; i < 100; i++) { const m = c.msgs.find(x => x.t === t && (!f || f(x))); if (m) return m; await dodo(30); } throw new Error(nom + ' : pas de ' + t + ' ' + JSON.stringify(c.msgs.slice(-3))); }; return c;
}
(async () => {
  await dodo(500); const a = client('Ana<b>'), b = client('Bo'), d = client('Cy'); await a.attend('bonjour'); a.dit({ t: 'creer' });
  const code = (await a.attend('salon')).code; assert(/^[A-Z]{4}$/.test(code)); assert.strictEqual(a.salon.joueurs[0].nom, 'Anab'); await b.attend('bonjour'); await d.attend('bonjour');
  b.dit({ t: 'rejoindre', code: 'ZZZZ' }); await b.attend('err'); b.dit({ t: 'rejoindre', code: code.toLowerCase() }); d.dit({ t: 'rejoindre', code }); await a.attend('salon', m => m.joueurs.length === 3); assert(!b.salon.hote);
  b.dit({ t: 'niveau', niveau: 2 }); b.dit({ t: 'go' }); a.dit({ t: 'niveau', niveau: 99 }); a.dit({ t: 'niveau', niveau: 3 }); await b.attend('salon', m => m.niveau === 3); await dodo(80); assert(!b.debut, 'seul l’hôte lance');
  a.dit({ t: 'go' }); const deb = await b.attend('debut'); assert.deepStrictEqual([deb.n, deb.moi, deb.niveau, deb.noms.length], [3, 1, 3, 3]); console.log('ok salon et lancement');
  const x0 = b.debut.s.j[1][0]; for (let i = 1; i <= 10; i++) { b.dit({ t: 'i', n: i, x: 1, y: 0, b: 0, g: -1 }); await dodo(40); } b.dit({ t: 'i', n: 11, x: 0, y: 0, b: 0, g: -1 }); await dodo(150); assert(b.s.j[1][0] > x0 + 0.5 && b.s.j[1][8] === 11, 'déplacement'); assert(a.etats > 5);
  b.dit({ t: 'p', g: 0 }); b.dit({ t: 'p', g: 'x' }); b.dit({ t: 'i', n: 12, x: 'NaN', y: 1e9, b: 1, g: 1e9 }); b.ws.send('{'); b.dit({ t: 'i', n: 13, x: 0, y: 0 }); await dodo(150); assert(b.s.j[1].every(v => v !== undefined)); console.log('ok déplacement et entrées invalides');
  const tardif = client('Di'); await tardif.attend('bonjour'); tardif.dit({ t: 'rejoindre', code }); assert((await tardif.attend('salon')).cours); const e = client('Ed'); await e.attend('bonjour'); e.dit({ t: 'rejoindre', code }); await e.attend('err', m => /complet/.test(m.msg)); console.log('ok arrivée en cours de service, salon complet');
  b.ws.close(); await a.attend('info', m => /déconnecté/.test(m.msg)); await dodo(100); assert.strictEqual(a.s.j[1][7], 0); const b2 = client('Bo', b.bonjour.jeton); const r = await b2.attend('debut'); assert(r.moi === 1 && r.s.h > 0.5); await dodo(150); assert.strictEqual(a.s.j[1][7], 1); console.log('ok coupure et reprise');
  a.dit({ t: 'quitter' }); await b2.attend('salon', m => m.joueurs.length === 3 && m.joueurs.some(j => j.hote)); const vieux = client('Vi', null, 0); await vieux.attend('bonjour'); vieux.dit({ t: 'creer' }); await vieux.attend('err', m => /rechargez/.test(m.msg));
  const st = await (await fetch(`http://127.0.0.1:${PORT}/ca-deborde/api/status`)).json(); assert(st.ok && st.services === 1); console.log('ok hôte remplacé, vieille page refusée, état', JSON.stringify(st)); srv.kill(); process.exit(0);
})().catch(e => { console.error('ÉCHEC', e); srv.kill(); process.exit(1); });
