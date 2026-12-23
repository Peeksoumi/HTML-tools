/* ===== Données du jeu (Mythomachie) ===== */
const T = 32;            // taille d'une case en pixels du monde
const POP_MAX = 150;
const FOI_MAX = 300;
const CARRY = 10;
const TEAM = ['#3f7fe8', '#e0443a', '#a35ee0', '#f2901e'];
const SKINS = ['#f0c9a4', '#d9a77c', '#b98257', '#8d5b3b'];
const RES_KEYS = ['food', 'wood', 'gold', 'foi'];
const RES_SHORT = { food: 'nourriture', wood: 'bois', gold: 'or', foi: 'Foi' };
const RES_NAME = { food: 'Nourriture', wood: 'Bois', gold: 'Or', foi: 'Foi' };
/* Âges : on passe au suivant par une recherche à la Cité (age1, age2, age3) ; un champ age sur une unité, un bâtiment,
   une recherche ou un pouvoir donne l'âge minimal pour y accéder. */
const AGES = [
  { name: 'Âge des Fondations', short: 'I' },
  { name: 'Âge des Cités', short: 'II' },
  { name: 'Âge des Prodiges', short: 'III' },
  { name: 'Âge de la Mythomachie', short: 'IV' },
];

/* Unités. range et speed en cases, r et h en pixels */
const U = {
  villager: { name: 'Citoyen', plural: 'Citoyens', cls: 'vill', hp: 45, atk: 3, rate: 1.5, range: 0.2, speed: 1.75, sight: 6, armor: 0, pop: 1, cost: { food: 50 }, time: 10, r: 7, h: 22,
    desc: 'Récolte, construit et répare.' },
  hoplite: { name: 'Hoplite', plural: 'Hoplites', cls: 'inf', hp: 110, atk: 8, rate: 1.3, range: 0.25, speed: 1.65, sight: 6, armor: 2, pop: 1, cost: { food: 55, gold: 15 }, time: 12, r: 8, h: 24,
    desc: 'Fantassin à la lance. Redoutable contre la cavalerie.' },
  archer: { name: 'Archer', plural: 'Archers', cls: 'arch', hp: 60, atk: 6, rate: 1.6, range: 5.5, speed: 1.8, sight: 8, armor: 0, pop: 1, cost: { wood: 45, gold: 20 }, time: 12, r: 7, h: 22, proj: 'arrow',
    desc: 'Tire à distance. Efficace contre les fantassins.' },
  cavalier: { name: 'Cavalier', plural: 'Cavaliers', cls: 'cav', age: 1, hp: 150, atk: 9, rate: 1.5, range: 0.25, speed: 2.9, sight: 7, armor: 1, pop: 2, cost: { food: 80, gold: 40 }, time: 15, r: 10, h: 30,
    desc: 'Rapide. Efficace contre les archers et les citoyens.' },
  ram: { name: 'Bélier', plural: 'Béliers', cls: 'siege', age: 2, hp: 260, atk: 45, rate: 3, range: 0.25, speed: 1.05, sight: 4, armor: 3, pop: 2, cost: { wood: 150, gold: 40 }, time: 20, r: 11, h: 24, onlyB: true,
    desc: 'Engin de siège : n’attaque que les bâtiments, résiste aux flèches.' },
  cyclops: { name: 'Cyclope', plural: 'Cyclopes', cls: 'myth', hp: 400, atk: 23, rate: 2.2, range: 0.35, speed: 1.45, sight: 7, armor: 3, pop: 4, cost: { gold: 75, foi: 50 }, time: 25, r: 13, h: 44, splash: 1, bBonus: 2,
    desc: 'Géant forgeron de Zeus : frappe en zone et démolit les murs.' },
  valkyrie: { name: 'Valkyrie', plural: 'Valkyries', cls: 'myth', hp: 280, atk: 15, rate: 1.2, range: 0.25, speed: 3.1, sight: 8, armor: 2, pop: 3, cost: { gold: 60, foi: 40 }, time: 20, r: 10, h: 34, heal: { r: 3.5, hps: 4 },
    desc: 'Guerrière ailée d’Odin, très rapide : soigne les alliés proches.' },
  phoenix: { name: 'Phénix', plural: 'Phénix', cls: 'myth', hp: 290, atk: 21, rate: 1.8, range: 5, speed: 2.4, sight: 9, armor: 1, pop: 3, cost: { gold: 65, foi: 45 }, time: 22, r: 11, h: 44, fly: true, proj: 'fire', splash: 1.3,
    desc: 'Oiseau de feu de Râ : vole au-dessus de tout et crache des flammes.' },
  einherjar: { name: 'Einherjar', plural: 'Einherjar', cls: 'inf', hp: 105, atk: 10, rate: 1.3, range: 0.25, speed: 2, sight: 6, armor: 2, pop: 0, cost: {}, time: 1, r: 8, h: 24, summon: true,
    desc: 'Guerrier spectral du Valhalla, invoqué pour un temps.' },
  // Le jeu en ligne désigne unités et bâtiments par leur rang : ajouter les nouveaux à la fin.
  peltast: { name: 'Peltaste', plural: 'Peltastes', cls: 'skir', age: 1, hp: 70, atk: 5, rate: 1.4, range: 4.5, speed: 1.95, sight: 7, armor: 0, pop: 1, cost: { food: 40, wood: 35 }, time: 11, r: 7, h: 22, proj: 'jav',
    desc: 'Lanceur de javelots léger. Redoutable contre les archers, fragile face à la cavalerie.' },
  priest: { name: 'Prêtre', plural: 'Prêtres', cls: 'arch', age: 1, hp: 65, atk: 4, rate: 1.8, range: 5, speed: 1.7, sight: 7, armor: 0, pop: 1, cost: { food: 40, gold: 70 }, time: 18, r: 7, h: 24, proj: 'holy', heal: { r: 5, hps: 8, one: true },
    desc: 'Soigne l’allié le plus blessé autour de lui (8 PV par seconde). Se bat peu.' },
  catapult: { name: 'Catapulte', plural: 'Catapultes', cls: 'siege', age: 2, hp: 150, atk: 50, rate: 4, range: 8.5, speed: 0.95, sight: 9, armor: 1, pop: 3, cost: { wood: 180, gold: 100 }, time: 28, r: 12, h: 26, onlyB: true, proj: 'stone',
    desc: 'Engin de siège à longue portée : n’attaque que les bâtiments, de plus loin que les tours.' },
  // boom : explose en mourant et laisse une épave
  tank: { name: 'Char', plural: 'Chars', cls: 'myth', hp: 450, atk: 29, rate: 2.6, range: 5, speed: 1.4, sight: 8, armor: 5, pop: 4, cost: { gold: 80, foi: 50 }, time: 25, r: 14, h: 28, proj: 'shell', splash: 1, boom: true,
    desc: 'Char d’assaut de Nitro : ses obus touchent toute une zone, à distance.' },
  heli: { name: 'Hélico', plural: 'Hélicos', cls: 'myth', hp: 290, atk: 20, rate: 0.9, range: 5.5, speed: 2.7, sight: 10, armor: 2, pop: 3, cost: { gold: 60, foi: 40 }, time: 21, r: 12, h: 40, fly: true, proj: 'bullet', boom: true,
    desc: 'Engin volant de Nitro : survole murs, forêts et eau, et mitraille sans relâche.' },
  // Troupes d'élite, une par dieu. ray : frappe instantanée à distance ; chain : voisins touchés par rebond ; rage : frappe d'autant plus vite qu'il est blessé ;
  // focus : dégâts qui montent jusqu'à (1 + focus) fois sur la même cible ; steal : or volé à chaque tir sur un bâtiment
  kera: { name: 'Porte-foudre', plural: 'Porte-foudre', cls: 'inf', age: 2, hp: 170, atk: 10, rate: 1.4, range: 0.35, speed: 1.65, sight: 6, armor: 4, pop: 2, cost: { food: 90, gold: 65 }, time: 20, r: 9, h: 28, chain: 2,
    desc: 'Élite de Zeus : chaque coup lance un arc électrique sur deux ennemis voisins.' },
  ulf: { name: 'Ulfhednar', plural: 'Ulfhednar', cls: 'inf', age: 2, hp: 215, atk: 13, rate: 1.25, range: 0.25, speed: 2.1, sight: 7, armor: 1, pop: 2, cost: { food: 110, gold: 45 }, time: 19, r: 9, h: 27, rage: 1,
    desc: 'Élite d’Odin, guerrier-loup : plus il est blessé, plus il frappe vite (jusqu’à deux fois).' },
  mirror: { name: 'Miroitier', plural: 'Miroitiers', cls: 'arch', age: 2, hp: 95, atk: 5, rate: 0.4, range: 6.5, speed: 1.6, sight: 8, armor: 1, pop: 2, cost: { wood: 70, gold: 95 }, time: 20, r: 8, h: 25, ray: 'ray', focus: 2,
    desc: 'Élite de Râ : son miroir concentre le soleil. Le rayon triple de force s’il reste 4 s sur la même cible.' },
  heist: { name: 'Braqueur', plural: 'Braqueurs', cls: 'skir', age: 2, hp: 180, atk: 12, rate: 0.55, range: 3.8, speed: 2.3, sight: 7, armor: 1, pop: 2, cost: { food: 85, gold: 60 }, time: 18, r: 8, h: 24, proj: 'bullet', steal: 0.5,
    desc: 'Élite de Nitro : rapide, tire en rafale et vole de l’or à l’ennemi en visant ses bâtiments.' },
  // Avatars : le dieu lui-même, un seul à la fois (âge IV)
  azeus: { name: 'Zeus incarné', plural: 'Zeus incarnés', cls: 'myth', avatar: true, age: 3, hp: 1600, atk: 45, rate: 1.7, range: 5.5, speed: 1.5, sight: 10, armor: 5, pop: 10, cost: { gold: 400, foi: 150 }, time: 55, r: 16, h: 58, ray: 'arc', chain: 4,
    desc: 'Le dieu en personne : il lance la foudre à distance, et elle rebondit sur quatre ennemis.' },
  aodin: { name: 'Odin sur Sleipnir', plural: 'Odin sur Sleipnir', cls: 'myth', avatar: true, age: 3, hp: 1300, atk: 36, rate: 1.1, range: 0.6, speed: 3, sight: 14, armor: 4, pop: 10, cost: { gold: 400, foi: 150 }, time: 55, r: 16, h: 54, splash: 1, raise: 18,
    desc: 'Le dieu en personne, sur son cheval à huit pattes : tout ennemi qu’il abat se relève en Einherjar à ses ordres. Ses corbeaux voient très loin.' },
  ara: { name: 'Barque solaire', plural: 'Barques solaires', cls: 'myth', avatar: true, age: 3, hp: 1200, atk: 17, rate: 0.5, range: 6, speed: 1.9, sight: 12, armor: 3, pop: 10, cost: { gold: 400, foi: 150 }, time: 55, r: 17, h: 60, fly: true, ray: 'ray', splash: 1.4, heal: { r: 5, hps: 6 },
    desc: 'Râ en personne, à la barre de la barque du soleil : elle vole, brûle toute une zone et soigne ceux qu’elle éclaire.' },
  anitro: { name: 'Nitro au volant', plural: 'Nitro au volant', cls: 'myth', avatar: true, age: 3, hp: 1600, atk: 40, rate: 1.3, range: 0.4, speed: 2.7, sight: 9, armor: 5, pop: 10, cost: { gold: 400, foi: 150 }, time: 55, r: 18, h: 44, splash: 1.2, bBonus: 1.6, crush: 26, boom: true,
    desc: 'Le dieu en personne, au volant de son camion géant : il écrase tout ce qu’il traverse et explose avec panache.' },
};

/* Multiplicateurs de dégâts : attaquant -> cible */
const MULT = {
  vill:  { vill: 1, inf: 0.5, arch: 1, skir: 1, cav: 0.5, siege: 1, myth: 0.5, bld: 0.4 },
  inf:   { vill: 1.2, inf: 1, arch: 1.2, skir: 1.2, cav: 2.5, siege: 1.5, myth: 1, bld: 0.6 },
  arch:  { vill: 1.2, inf: 1.6, arch: 1, skir: 0.7, cav: 0.7, siege: 0.3, myth: 0.8, bld: 0.15 },
  skir:  { vill: 1, inf: 0.8, arch: 2.2, skir: 1, cav: 0.6, siege: 0.3, myth: 0.8, bld: 0.15 },
  cav:   { vill: 1.6, inf: 0.8, arch: 2, skir: 2, cav: 1, siege: 1.5, myth: 0.8, bld: 0.5 },
  siege: { vill: 0, inf: 0, arch: 0, skir: 0, cav: 0, siege: 0, myth: 0, bld: 1 },
  myth:  { vill: 1.2, inf: 1.1, arch: 1.1, skir: 1.1, cav: 1, siege: 1.5, myth: 1, bld: 1.2 },
  tower: { vill: 1, inf: 0.8, arch: 1, skir: 1, cav: 0.8, siege: 0.3, myth: 0.7, bld: 0 },
  god:   { vill: 1, inf: 1, arch: 1, skir: 1, cav: 1, siege: 1, myth: 1, bld: 0.5 },
};

/* Bâtiments. size en cases */
const B = {
  city: { name: 'Cité', f: true, size: 4, hp: 2200, cost: { wood: 300, gold: 150 }, time: 90, pop: 10, drop: true, trains: ['villager'], research: ['age1', 'age2', 'age3', 'tools', 'tools2', 'tools3', 'walls', 'stone'], sight: 9,
    shoot: { atk: 5, rate: 2, range: 6.5 }, desc: 'Cœur du peuple : forme les citoyens et reçoit toutes les ressources.' },
  house: { name: 'Maison', f: true, size: 2, hp: 350, cost: { wood: 40 }, time: 18, pop: 6, sight: 4, desc: '+6 de population.' },
  farm: { name: 'Ferme', f: true, size: 3, hp: 200, cost: { wood: 60 }, time: 15, walk: true, sight: 3, desc: 'Nourriture inépuisable, pour un citoyen à la fois.' },
  store: { name: 'Entrepôt', f: false, size: 2, hp: 450, cost: { wood: 80 }, time: 22, drop: true, sight: 5, desc: 'Dépôt de ressources à bâtir près des forêts et des mines.' },
  barracks: { name: 'Caserne', f: true, size: 3, hp: 900, cost: { wood: 150 }, time: 40, trains: ['hoplite', 'archer', 'peltast', 'cavalier', '$elite', 'ram', 'catapult'], research: ['iron', 'shields', 'forge', 'legend'], sight: 6,
    desc: 'Forme les soldats et les engins de siège.' },
  temple: { name: 'Temple', f: false, age: 1, size: 3, hp: 1000, cost: { wood: 120, gold: 100 }, time: 45, trains: ['$myth', 'priest', '$avatar'], research: ['rites', 'blood', '$dogma'], foi: 0.45, sight: 6, max: 3,
    desc: 'Produit la Foi des pouvoirs divins, invoque la créature de votre dieu, forme les prêtres et, à l’âge IV, fait descendre le dieu lui-même.' },
  tower: { name: 'Tour', f: true, age: 1, size: 2, hp: 750, cost: { wood: 100, gold: 50 }, time: 35, shoot: { atk: 8, rate: 1.6, range: 7 }, sight: 9,
    desc: 'Tire des flèches sur les ennemis à portée.' },
  market: { name: 'Marché', f: false, age: 1, size: 3, hp: 800, cost: { wood: 140 }, time: 35, sight: 6, market: true,
    desc: 'Vend nourriture et bois contre de l’or, ou en achète. Chaque échange fait bouger le cours, qui revient peu à peu. Envoie aussi des ressources à vos alliés.' },
  // wall : muraille ou porte (jamais prise pour cible d'elle-même, seulement si elle barre la route) ; gate : ouverte aux unités de l'équipe, fermée aux autres
  wall: { name: 'Muraille', f: true, age: 1, size: 1, hp: 600, cost: { wood: 8 }, time: 5, sight: 2, wall: true,
    desc: 'Barre le passage. Se trace d’un seul geste, case par case ; prévoyez une porte.' },
  gate: { name: 'Porte', f: true, age: 1, size: 1, hp: 900, cost: { wood: 40 }, time: 12, sight: 3, wall: true, gate: true,
    desc: 'S’ouvre pour votre camp et ses alliés, reste fermée aux ennemis. Se pose seule ou sur une muraille.' },
};
const BUILD_LIST = ['house', 'farm', 'store', 'barracks', 'temple', 'tower', 'market', 'wall', 'gate', 'city'];
const LINE_MAX = 60; // longueur maximale d'un tracé de muraille, en cases
/* Marché : échanges par lots contre de l'or ; le cours (1 = normal) bouge à chaque échange puis revient d'un cran toutes les 12 s. */
const TRADE = { lot: 100, sell: 0.75, buy: 1.25, step: 0.05, min: 0.4, max: 2, back: 12, res: ['food', 'wood'], gift: ['food', 'wood', 'gold'] }; // gift : ce qu'on peut envoyer à un allié, par lots, sans perte
/* Hauteur visuelle des bâtiments (pour les clics et les barres de vie) */
const BLD_H = { city: 74, house: 40, farm: 6, store: 34, barracks: 56, temple: 64, tower: 84, market: 28, wall: 24, gate: 38 };

const R = {
  age1: { name: 'Âge des Cités', desc: 'Passer à l’âge II : Temple (Foi, créature, prêtre, pouvoirs divins), Tour, Marché, Muraille et Porte, Cavalier, Peltaste et quatre recherches.', cost: { food: 400, gold: 150 }, time: 45, icon: 'age1', ageUp: 1 },
  age2: { name: 'Âge des Prodiges', desc: 'Passer à l’âge III : troupe d’élite et dogme de votre dieu, second pouvoir divin, Bélier, Catapulte, Outils de fer, Forge divine et Sang divin.', cost: { food: 750, gold: 550 }, time: 60, icon: 'age2', ageUp: 2, age: 1 },
  age3: { name: 'Âge de la Mythomachie', desc: 'Passer à l’âge IV : votre dieu descend en personne sur le champ de bataille (Temple), pouvoir ultime, Armes légendaires, Outils divins et Pierre vivante.', cost: { food: 1200, gold: 900 }, time: 75, icon: 'age3', ageUp: 3, age: 2 },
  tools: { name: 'Outils de bronze', desc: '+20 % de vitesse de récolte.', cost: { food: 150, wood: 100 }, time: 30, icon: 'tools' },
  tools2: { name: 'Outils de fer', desc: '+15 % de vitesse de récolte, en plus des outils de bronze.', cost: { food: 250, wood: 250 }, time: 40, icon: 'tools2', age: 2 },
  tools3: { name: 'Outils divins', desc: '+15 % de vitesse de récolte, en plus des précédents.', cost: { food: 350, wood: 350 }, time: 45, icon: 'tools3', age: 3, req: 'tools2' },
  walls: { name: 'Remparts', desc: '+40 % de PV pour les bâtiments, +3 dégâts pour tours et cités.', cost: { wood: 150, gold: 150 }, time: 40, icon: 'walls', age: 1 },
  iron: { name: 'Armes de fer', desc: '+2 d’attaque pour les soldats et les créatures.', cost: { food: 150, gold: 150 }, time: 40, icon: 'iron', age: 1 },
  shields: { name: 'Boucliers de bronze', desc: '+2 d’armure pour les soldats.', cost: { wood: 150, gold: 150 }, time: 40, icon: 'shields', age: 1 },
  forge: { name: 'Forge divine', desc: 'Soldats et créatures : +2 d’attaque et +1 d’armure.', cost: { food: 250, gold: 350 }, time: 50, icon: 'forge', age: 2 },
  rites: { name: 'Rites sacrés', desc: '+60 % de Foi produite par les temples.', cost: { food: 100, gold: 150 }, time: 35, icon: 'rites', age: 1 },
  blood: { name: 'Sang divin', desc: 'Créatures : +30 % de PV et +20 % d’attaque.', cost: { gold: 150, foi: 30 }, time: 40, icon: 'blood', age: 2 },
  stone: { name: 'Pierre vivante', desc: 'Vos bâtiments se réparent d’eux-mêmes (0,5 % de leurs PV par seconde).', cost: { wood: 300, gold: 200 }, time: 45, icon: 'stone', age: 3, req: 'walls' },
  legend: { name: 'Armes légendaires', desc: 'Soldats, créatures et avatar : +3 d’attaque et +1 d’armure.', cost: { food: 400, gold: 450 }, time: 55, icon: 'legend', age: 3, req: 'forge' }, // req : proposée une fois l'autre acquise
  // Dogmes : un par dieu, il renforce son Don
  clouds: { name: 'Nuées électriques', desc: 'Tonnerre : chaque éclair rebondit sur trois ennemis voisins.', cost: { gold: 300, foi: 40 }, time: 40, icon: 'clouds', age: 2 },
  gates: { name: 'Portes du Valhalla', desc: 'Valhalla : un soldat tombé sur trois se relève, au lieu d’un sur quatre.', cost: { gold: 300, foi: 40 }, time: 40, icon: 'gates', age: 2 },
  obelisk: { name: 'Grand obélisque', desc: 'Zénith : dure 30 s au lieu de 20.', cost: { gold: 300, foi: 40 }, time: 40, icon: 'obelisk', age: 2 },
  laundry: { name: 'Blanchisserie', desc: 'Butin : +60 % d’or, blanchi avec soin.', cost: { gold: 300, foi: 40 }, time: 40, icon: 'laundry', age: 2 },
};

/* Un dieu apporte quelque chose à lui à chaque âge : I le Don (don) et la Faveur (bonus) ; II la créature (myth, myth2) et powers[0] ;
   III l'élite (elite), le dogme (dogma) et powers[1] ; IV l'avatar (avatar) et powers[2].
   look : nom, description et pluriel (facultatif) des unités communes chez ce peuple ; proj : leurs projectiles. Leurs caractéristiques ne changent pas. */
const P = {
  zeus: { name: 'Zeus', realm: 'Olympe', people: 'Hellènes', style: 'greek', way: 'Frapper sans relâche', myth: 'cyclops', elite: 'kera', avatar: 'azeus', dogma: 'clouds', powers: ['bolt', 'aegis', 'storm'],
    don: { name: 'Tonnerre', desc: 'Tous les 20 coups portés par votre armée, la foudre frappe d’elle-même l’ennemi visé.' }, bonus: 'Hospitalité : chaque maison loge 7 habitants au lieu de 6.' },
  odin: { name: 'Odin', realm: 'Asgard', people: 'Nordiques', style: 'norse', way: 'Ne jamais mourir pour rien', myth: 'valkyrie', elite: 'ulf', avatar: 'aodin', dogma: 'gates', powers: ['frost', 'einherjar', 'bifrost'],
    don: { name: 'Valhalla', desc: 'Un soldat tombé sur quatre se relève aussitôt en guerrier spectral, pour 25 s.' }, bonus: 'Citoyens : +8 % de récolte et attaque doublée.',
    look: {
      villager: ['Karl', 'Homme libre : récolte, construit et répare.'],
      hoplite: ['Hirdman', 'Lancier de la garde du roi. Redoutable contre la cavalerie.', 'Hirdmen'],
      peltast: ['Lance-haches', 'Lance ses haches de près. Redoutable contre les archers, fragile face à la cavalerie.', 'Lance-haches'],
      priest: ['Völva', 'Devineresse : soigne l’allié le plus blessé autour d’elle (8 PV par seconde). Se bat peu.'],
    },
    proj: { jav: 'axe', holy: 'rune' } },
  ra: { name: 'Râ', realm: 'Héliopolis', people: 'Égyptiens', style: 'egypt', way: 'Frapper à l’heure juste', myth: 'phoenix', elite: 'mirror', avatar: 'ara', dogma: 'obelisk', powers: ['sun', 'blessing', 'eclipse'],
    don: { name: 'Zénith', desc: 'Toutes les 80 s, le soleil est au zénith pendant 20 s : vos unités gagnent 20 % d’attaque et se soignent.' }, bonus: 'Temples : +25 % de Foi.',
    look: {
      villager: ['Paysan', 'Récolte, construit et répare.'],
      hoplite: ['Lancier', 'Fantassin au grand bouclier de peau. Redoutable contre la cavalerie.'],
      peltast: ['Frondeur', 'Lance des pierres de près. Redoutable contre les archers, fragile face à la cavalerie.'],
    },
    proj: { jav: 'pebble' } },
  nitro: { name: 'Nitro', realm: 'Néopolis', people: 'Urbains', style: 'modern', way: 'Foncer, piller, exploser', myth: 'tank', myth2: 'heli', elite: 'heist', avatar: 'anitro', dogma: 'laundry', powers: ['strike', 'turbo', 'airdrop'],
    don: { name: 'Butin', desc: 'Chaque ennemi abattu et chaque bâtiment rasé vous rapportent de l’or.' }, bonus: 'Unités : +10 % de vitesse.',
    look: {
      villager: ['Ouvrier', 'Récolte, construit et répare.'],
      hoplite: ['Vigile', 'Agent au bouclier antiémeute. Redoutable contre les motards et la cavalerie.'],
      archer: ['Tireur', 'Tire au fusil à distance. Efficace contre les fantassins.'],
      cavalier: ['Motard', 'Rapide. Efficace contre les tireurs et les citoyens.'],
      ram: ['Bulldozer', 'Engin de siège : n’attaque que les bâtiments, résiste aux tirs.'],
      peltast: ['Grenadier', 'Lance des grenades de près. Redoutable contre les archers, fragile face à la cavalerie.'],
      priest: ['Secouriste', 'Soigne l’allié le plus blessé autour de lui (8 PV par seconde). Se bat peu.'],
      catapult: ['Obusier', 'Canon à longue portée : n’attaque que les bâtiments, de plus loin que les tours.'],
    },
    proj: { arrow: 'bullet', jav: 'grenade', stone: 'shell', holy: 'bullet' } },
};
const PATRONS = ['zeus', 'odin', 'ra', 'nitro'];
/* Nom, pluriel et description d'une unité chez un peuple donné */
function unitLook(t, patron) { const l = P[patron].look && P[patron].look[t]; return l ? { name: l[0], plural: l[2] || l[0] + 's', desc: l[1] } : U[t]; }
/* Dons. hits : coups avant l'éclair, bolt : ses dégâts ; fallen (gates avec le dogme) : soldats tombés pour un revenant, ghost : sa durée ;
   zen… : période, durée (longue avec le dogme), attaque et soin par seconde du zénith ; loot : or par place de population abattue, lootB : par case de côté d'un bâtiment rasé. */
const DON = { hits: 20, bolt: 50, arc: 0.45, fallen: 4, gates: 3, ghost: 25, zenP: 80, zenD: 20, zenL: 30, zenAtk: 1.2, zenHeal: 2, loot: 4, lootB: 8, laundry: 1.6 };
/* Habitants logés par un bâtiment : les maisons de Zeus en accueillent un de plus */
function popOf(pl, t) { return (B[t].pop || 0) + (t === 'house' && pl.patron === 'zeus' ? 1 : 0); }

const GP = {
  bolt: { name: 'Foudre', desc: 'Six éclairs frappent les ennemis de la zone (95 dégâts chacun).', cost: 50, cd: 40, r: 3, kind: 'hostile', color: '#bfe0ff' },
  aegis: { name: 'Égide', age: 2, desc: 'Vos unités de la zone subissent 50 % de dégâts en moins pendant 15 s.', cost: 40, cd: 45, r: 4, kind: 'friendly', color: '#ffd76a' },
  frost: { name: 'Fimbulvetr', desc: 'Gèle les ennemis de la zone pendant 6 s et leur inflige 40 dégâts.', cost: 50, cd: 50, r: 4, kind: 'hostile', color: '#9fe3ff' },
  einherjar: { name: 'Einherjar', age: 2, desc: 'Quatre guerriers spectraux combattent pour vous pendant 25 s.', cost: 50, cd: 55, r: 1.5, kind: 'summon', color: '#8ff0e0' },
  sun: { name: 'Soleil ardent', desc: 'La zone brûle pendant 8 s : 14 dégâts par seconde aux ennemis, bâtiments compris.', cost: 50, cd: 40, r: 3.5, kind: 'hostile', color: '#ffae42' },
  blessing: { name: 'Bénédiction', age: 2, desc: 'Guérit vos unités de la zone, puis leur rend 8 PV par seconde et augmente leur attaque de 30 % pendant 12 s.', cost: 35, cd: 45, r: 5, kind: 'friendly', color: '#c8ff7a' },
  strike: { name: 'Frappe aérienne', desc: 'Un avion largue huit bombes sur la zone (55 dégâts chacune autour de l’impact, bâtiments compris).', cost: 50, cd: 42, r: 3.2, kind: 'hostile', color: '#ff7a4a' },
  turbo: { name: 'Plein gaz', age: 2, desc: 'Vos unités de la zone vont et frappent 50 % plus vite pendant 15 s.', cost: 35, cd: 45, r: 5, kind: 'friendly', color: '#ff4fb0' },
  // Pouvoirs ultimes (âge IV). kind warp : déplace les unités choisies ; global : agit sur toute la carte
  storm: { name: 'Nuée d’orage', age: 3, desc: 'Un orage poursuit les ennemis pendant 15 s et les foudroie sans relâche (30 dégâts par éclair).', cost: 90, cd: 90, r: 3, kind: 'hostile', color: '#9fb8ff' },
  bifrost: { name: 'Bifröst', age: 3, desc: 'Le pont arc-en-ciel transporte vos soldats sélectionnés (ou toute l’armée), 30 au plus, vers un lieu déjà exploré. À l’arrivée, ils sont protégés 6 s et les ennemis proches restent figés 4 s.', cost: 80, cd: 90, r: 3.5, kind: 'warp', color: '#c79bff' },
  eclipse: { name: 'Éclipse', age: 3, desc: 'Le ciel s’éteint pendant 18 s : tours et cités ennemies ne tirent plus, leurs temples ne donnent plus de Foi, leurs troupes frappent 25 % moins fort et les vôtres restent au zénith.', cost: 90, cd: 100, r: 0, kind: 'global', color: '#ffb84a' },
  airdrop: { name: 'Parachutage', age: 3, desc: 'Un avion-cargo largue un char et trois grenadiers, qui restent à vos ordres.', cost: 90, cd: 90, r: 2, kind: 'summon', color: '#7de0a0' },
};

const DIFF = {
  easy: { name: 'Facile', gather: 0.85, think: 1.2, vill: 18, first: 480, interval: 240, wave: 5, waveGrow: 2, towers: 0, powerMin: 6, barracks: 1, counters: false, armyBase: 6, armyGrow: 4, milStart: 240 },
  normal: { name: 'Normal', gather: 1, think: 0.8, vill: 28, first: 330, interval: 180, wave: 8, waveGrow: 3, towers: 1, powerMin: 4, barracks: 2, counters: true, armyBase: 12, armyGrow: 6, milStart: 120 },
  hard: { name: 'Difficile', gather: 1.2, think: 0.6, vill: 36, first: 240, interval: 140, wave: 10, waveGrow: 4, towers: 2, powerMin: 3, barracks: 2, counters: true, armyBase: 99, armyGrow: 0, milStart: 90 },
};
const MAPS = { small: { name: 'Petite', size: 48 }, medium: { name: 'Moyenne', size: 64 }, large: { name: 'Grande', size: 80 } };
const STATE_TXT = { idle: 'Inactif', move: 'En marche', attack: 'Au combat', gather: 'Récolte', build: 'Construit' };
const RES_ENT_NAME = { gold: 'Mine d’or', berry: 'Buisson de baies' };
