// Détection d'adresses dans le texte d'une page PDF. Aucune dépendance : testé par tests/test_core.js.
const Detection = (() => {
  // Rend un motif insensible à la casse sans toucher au reste de l'expression (les villes exigent une majuscule)
  const ci = (s) => s.replace(/\\.|\p{L}/gu, (c) => c[0] === '\\' ? c : `[${c.toLowerCase()}${c.toUpperCase()}]`);
  const VOIES = ci('rue|avenue|ave?\\.?|boulevard|boul\\.?|blvd|bd\\.?|impasse|imp\\.?|allées?|allees?|all\\.|chemin|che?m?\\.|route|rte|place|pl\\.?|quai|cours|square|sq\\.?|passage|sentier|sente|ruelle|venelle|esplanade|promenade|rond-point|faubourg|fbg?|lotissement|lot|résidence|residence|hameau|cité|clos|cour|parvis|mail|montée|côte|traverse|voie|chaussée|villa|domaine|parc|zone|zac|za|zi|lieu-?dit');
  const VOIES_SANS_NUM = ci('rue|avenue|boulevard|impasse|allée|chemin|route|quai');
  const FIN = `(?=$|\\n|[,;:()|]|\\.(?: |\\n|$)| (?:${ci('est|sont|était|a|ont|pour|qui|où|dont|afin|ainsi|depuis|pendant|avec|sera|se|représentée?|immatriculée?|née?|tél|tel|e-?mail')})(?![\\p{L}\\p{N}]))`;
  const NUM = '(?<![\\d.,/-])\\d{1,4}(?: ?(?:bis|ter|quater|BIS|TER|QUATER|[A-Da-d])(?![\\p{L}]))?(?: ?[-/à] ?\\d{1,4})? ?,? ?';
  const RUE = `(?:${NUM}(?:${VOIES})(?:(?<=\\.)| )[^\\n,;:()|]{2,60}?${FIN}|(?<!\\p{L})(?:${VOIES_SANS_NUM}) (?:(?:de|du|des|la|le|les|DE|DU|DES|LA|LE|LES) |[dlDL]['’])*[A-ZÀ-Þ][^\\n,;:()|]{1,50}?${FIN})`;
  const CP = '(?<!\\d)(?<!(?<!\\d)\\d{3} )(?:FR?[- ]?)?(?:0[1-9]|[1-8]\\d|9[0-8])\\d{3}(?!\\d)';
  const PAS = `(?!(?:${ci('eur|euros?|ht|ttc|kg|km|kwh|wh|tél|tel|e-?mail|mail|fax|siret|siren|rcs|du|pour|et')})(?!\\p{L}))`;
  const MOT = `${PAS}[A-ZÀ-Þ][\\p{L}'’.-]*`;
  const VILLE = `${MOT}(?: (?:(?:sur|sous|en|les|lès|lez|le|la|de|du|des|et|aux) |[dl]['’])*${MOT}){0,5}(?:(?<=${ci('cedex')}) \\d{1,2}(?!\\d))?`;
  const VILLE_MIN = `(?:${VILLE}|${PAS}\\p{L}[\\p{L}'’-]+)`;
  const MOTIFS = {
    postale: [
      new RegExp(`${RUE}[\\s\\S]{0,90}?${CP}[ \\n]${VILLE_MIN}`, 'gu'),
      new RegExp(RUE, 'gu'),
      new RegExp(`${CP} ${VILLE}`, 'gu'),
      new RegExp(`(?<!\\p{L})(?:BP|CS|B\\.P\\.|TSA) ?\\d{2,6}(?!\\d)`, 'gu'),
      new RegExp(`(?<!\\p{L})${ci('lieu')}[- ]?${ci('dit')} [^\\n,;]{2,40}`, 'gu'),
      new RegExp(`(?<=(?<!\\p{L})(?:${ci('adresse(?: postale| du domicile| de facturation| de livraison)?|domicile')}) ?: ?)[^\\n:@]{4,90}(?=\\n|$)`, 'gu'),
    ],
    email: [/[\p{L}\d._%+-]+ ?@ ?[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu],
    tel: [/(?<!\d)(?:(?:\+|00)33[ .-]?(?:\(0\)[ .-]?)?|0)[1-9](?:[ .-]?\d{2}){4}(?!\d)/g],
  };
  const COMPLEMENT = new RegExp(`^(?:${ci('résidence|residence|bât|bat|appt?|apt|appartement|étage|\\d+ ?(?:er|e|ème) étage|chez|c/o|esc|escalier|entrée|immeuble|imm|porte|bp|cs|lieu|hameau')})(?!\\p{L})`, 'u');
  // Une lettre pour une lettre : les positions restent justes
  const plier = (s) => Array.from(s, (c) => { const p = c.normalize('NFD')[0].toLowerCase(); return p.length === c.length ? p : c; }).join('').replace(/’/g, "'");

  // fragments : {s, x, y (ligne de base), ux, uy (sens du texte), h, w, police}, repère de la page affichée
  function blocs(fragments) {
    const parAngle = new Map();
    for (const f of fragments) {
      if (!f.s.trim() || !(f.h > 0)) continue;
      const cle = Math.round(Math.atan2(f.uy, f.ux) * 57.3);
      if (!parAngle.has(cle)) parAngle.set(cle, []);
      parAngle.get(cle).push({ ...f, s: f.s.replace(/[\s\u00a0\u202f]/g, ' '), a: f.x * f.ux + f.y * f.uy, b: f.y * f.ux - f.x * f.uy });
    }
    const resultat = [];
    for (const liste of parAngle.values()) {
      liste.sort((p, q) => p.b - q.b || p.a - q.a);
      const rangees = [];
      for (const f of liste) {
        const r = rangees.findLast((r) => Math.abs(r.b - f.b) < 0.4 * Math.min(r.h, f.h));
        if (r) r.f.push(f); else rangees.push({ b: f.b, h: f.h, f: [f] });
      }
      const lignes = [];
      for (const r of rangees) {
        r.f.sort((p, q) => p.a - q.a);
        let l = null;
        for (const f of r.f) {
          const ecart = l ? f.a - l.a1 : 0;
          if (l && l.f.some((g) => g.s === f.s && Math.abs(g.a - f.a) < 0.15 * f.h)) continue; // faux gras : texte dessiné deux fois
          if (!l || ecart > 1.6 * f.h) lignes.push(l = { a0: f.a, a1: f.a, b: r.b, h: 0, f: [], texte: '', pos: [] });
          else if (ecart > 0.18 * f.h && !l.texte.endsWith(' ') && !f.s.startsWith(' ')) { l.texte += ' '; l.pos.push(null); }
          for (let i = 0; i < f.s.length; i++) l.pos.push([f, i]);
          l.texte += f.s; l.f.push(f); l.a1 = Math.max(l.a1, f.a + f.w); l.h = Math.max(l.h, f.h);
        }
      }
      const groupes = [];
      for (const l of lignes) {
        const g = groupes.findLast((g) => {
          const d = g.at(-1), dy = l.b - d.b, commun = Math.min(l.a1, d.a1) - Math.max(l.a0, d.a0);
          return dy > 0 && dy < 2.1 * Math.max(l.h, d.h) && commun > 0.4 * Math.min(l.a1 - l.a0, d.a1 - d.a0) && Math.max(l.h, d.h) < 1.6 * Math.min(l.h, d.h);
        });
        if (g) g.push(l); else groupes.push([l]);
      }
      for (const g of groupes) {
        const b = { texte: '', pos: [], lignes: g };
        g.forEach((l, i) => { if (i) { b.texte += '\n'; b.pos.push(null); } l.debut = b.texte.length; b.texte += l.texte; l.fin = b.texte.length; b.pos.push(...l.pos); });
        resultat.push(b);
      }
    }
    return resultat;
  }

  function complements(b, couvert) {
    const marque = (l) => couvert.slice(l.debut, l.fin).some(Boolean);
    b.lignes.forEach((l, n) => {
      const m = new RegExp(`${CP} ${VILLE}`, 'u').exec(l.texte);
      if (!m) return;
      const avant = l.texte.slice(0, m.index);
      // « La Haie, 44190 Clisson » : lieu-dit sans type de voie, sur la même ligne
      if (avant.length <= 45 && /[,–-] ?$/.test(avant) && !marque({ debut: l.debut, fin: l.debut + avant.length })) couvert.fill(true, l.debut + avant.lastIndexOf(':') + 1, l.debut + m.index);
      if (avant.trim() && !marque({ debut: l.debut, fin: l.debut + avant.length })) return;
      for (let k = n - 1; k >= 0; k--) {
        const h = b.lignes[k];
        if (marque(h)) continue;
        const t = h.texte.trim();
        // La ligne juste au-dessus du code postal fait presque toujours partie de l'adresse
        const seule = k === n - 1 && !avant.trim() && t.length <= 45 && !/[:€@]|\.$/.test(t);
        if (!seule && !(COMPLEMENT.test(t) && t.length <= 60)) break;
        couvert.fill(true, h.debut, h.fin);
      }
    });
  }

  // mesure(police, texte) : largeur relative du texte, pour couper un fragment au bon endroit
  function zones(b, debut, fin, mesure) {
    const parLigne = [];
    for (const l of b.lignes) {
      const i0 = Math.max(debut, l.debut), i1 = Math.min(fin, l.fin);
      let z = null;
      for (let i = i0; i < i1; i++) {
        const p = b.pos[i];
        if (!p) continue;
        const [f, n] = p, total = mesure(f.police, f.s) || 1;
        const entier = f.w / total;
        const g = f.a + mesure(f.police, f.s.slice(0, n)) * entier, d = f.a + mesure(f.police, f.s.slice(0, n + 1)) * entier;
        // Marge : la police mesurée peut différer un peu de celle du PDF
        const mg = n > 0 ? 0.12 * f.h : 0.08 * f.h, md = n < f.s.length - 1 ? 0.12 * f.h : 0.08 * f.h;
        if (!z) z = { a0: g - mg, a1: d + md, b0: f.b - 0.98 * f.h, b1: f.b + 0.32 * f.h, f };
        else { z.a0 = Math.min(z.a0, g - mg); z.a1 = Math.max(z.a1, d + md); z.b0 = Math.min(z.b0, f.b - 0.98 * f.h); z.b1 = Math.max(z.b1, f.b + 0.32 * f.h); }
      }
      if (!z) continue;
      const { ux, uy } = z.f, xs = [], ys = [];
      for (const a of [z.a0, z.a1]) for (const c of [z.b0, z.b1]) { xs.push(a * ux - c * uy); ys.push(a * uy + c * ux); }
      const x = Math.min(...xs), y = Math.min(...ys);
      parLigne.push({ x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y });
    }
    return parLigne;
  }

  function chercher(listeBlocs, { types = [], termes = [], mesure = (_, s) => s.length } = {}) {
    const trouves = [];
    for (const b of listeBlocs) {
      const passes = types.map((type) => [type, MOTIFS[type], b.texte]);
      for (const t of termes) {
        const m = plier(t.trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
        if (m) passes.push(['mot', [new RegExp(m, 'gu')], plier(b.texte)]);
      }
      for (const [type, motifs, texte] of passes) {
        const couvert = new Array(b.texte.length).fill(false);
        for (const r of motifs) for (const m of texte.matchAll(r)) couvert.fill(true, m.index, m.index + m[0].length);
        if (type === 'postale') {
          complements(b, couvert);
          // Relie deux morceaux séparés par de la ponctuation ou un retour à la ligne
          for (const m of b.texte.matchAll(/[\s,.–-]+/g)) if (couvert[m.index - 1] && couvert[m.index + m[0].length]) couvert.fill(true, m.index, m.index + m[0].length);
        }
        for (let i = 0; i < couvert.length; i++) {
          if (!couvert[i]) continue;
          let j = i; while (j < couvert.length && couvert[j]) j++;
          const brut = b.texte.slice(i, j);
          if (brut.trim()) trouves.push({ type, texte: brut.replace(/\s+/g, ' ').trim(), zones: zones(b, i, j, mesure) });
          i = j;
        }
      }
    }
    return trouves;
  }
  return { blocs, chercher, plier };
})();
if (typeof module !== 'undefined') module.exports = Detection;
