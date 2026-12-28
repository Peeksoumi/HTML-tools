// Usage : node tests/test_core.js
const assert = require('assert'), D = require('../src/core.js');
const page = (texte) => D.blocs(texte.split('\n').map((s, i) => ({ s, x: 50, y: 50 + 14 * i, ux: 1, uy: 0, h: 11, w: s.length * 5.5, police: 'x' })));
const lire = (texte, o = { types: ['postale'] }) => D.chercher(page(texte), o).map((t) => t.texte);
const cas = [
  ['M. Jean Dupont\n12 rue des Lilas\n44190 Clisson', ['12 rue des Lilas 44190 Clisson']],
  ['12 bis, avenue du Général de Gaulle - 75014 PARIS CEDEX 14', ['12 bis, avenue du Général de Gaulle - 75014 PARIS CEDEX 14']],
  ['Mme Durand\nLa Haie Fouassière du Bas\n44190 CLISSON', ['La Haie Fouassière du Bas 44190 CLISSON']],
  ['Monsieur X\nRésidence les Pins\n3 bd Victor Hugo\nBP 10234\n44000 Nantes\nTél : 02 40 00 00 00', ['Résidence les Pins 3 bd Victor Hugo BP 10234 44000 Nantes']],
  ['demeurant au 12 rue des\nLilas, 44190 Clisson, est convoqué', ['12 rue des Lilas, 44190 Clisson']],
  ['Le logement situé 8 impasse du Moulin est loué.', ['8 impasse du Moulin']],
  ['Siège : La Grande Lande, 85600 Montaigu-Vendée', ['La Grande Lande, 85600 Montaigu-Vendée']],
  ['située au 14 chemin de la Garenne, 44190 Gétigné.', ['14 chemin de la Garenne, 44190 Gétigné.']],
  ['Adresse : Le Bourg\nVille : Gétigné', ['Le Bourg']],
  ['Total 12500 EUR le 12 mars 2026', []],
  ['SIREN 812 345 678 RCS Nantes', []],
  ['Consommation 15230 kWh, facture n° 44190', []],
  ['Capital de 10000 Euros', []],
  ['59 RUE NATIONALE\n59000 LILLE', ['59 RUE NATIONALE 59000 LILLE']],
];
for (const [t, attendu] of cas) assert.deepStrictEqual(lire(t), attendu, t);
assert.deepStrictEqual(lire('jean.dupont@exemple.fr / 06 12 34 56 78', { types: ['email', 'tel'] }), ['jean.dupont@exemple.fr', '06 12 34 56 78']);
assert.deepStrictEqual(lire('Société Hélène SARL', { termes: ['helene'] }), ['Hélène']);
console.log('OK', cas.length + 2, 'cas');
