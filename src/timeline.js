// ============================================================================
//  Historical timeline, 1066–1453
//
//  While a country is run by the computer, it tries to follow its real path:
//  historical rulers die when they really did, wars of conquest are launched
//  in the right years (and retried until the goal is met or the window passes),
//  new states rise, titles are created, the Pope calls crusades.
//  Nothing here is guaranteed: wars can be lost, and once the player has
//  conquered or protected a target, or the country no longer exists, history
//  diverges and the entry quietly lapses.
//
//  Entry fields: y (year), m (month 1-12), type, id, plus per type:
//   war       att (realm key), targets (place names), name, boost (men), until, onWin/onLose (hook), msg
//   found     key, places, ruler {n,b,dyn,cul,faith,f,tr,st}, tier, rank, name, short, col, liege, onlyFrom,
//             onlyFaith, gov, rep, army (lasting extra levies), kids, rename
//   replace   target {key|place}, key, ruler, tier, rank, name, short, col, army
//   title     key, tier, rank, name, short, needs (places)
//   indep     key            vassalize key, liege          annex key, into
//   convert   key, faith     crusade name, targets, boost, until, founds
//   plague    until          favor rep (key), holder (title key), bonus, until
// ============================================================================
'use strict';

const KHAGAN = K('Khagan', 'Khatun'), TSAR = K('Tsar', 'Tsaritsa'), GRAND_DUKE = K('Grand Duke', 'Grand Duchess'), BEY = K('Bey', 'Hatun'),
  MASTER = K('Grand Master', 'Grand Master'), POSADNIK = K('Posadnik', 'Posadnitsa'), VOIVODE = K('Voivode', 'Voivodess'), RAYA = K('Raya', 'Rani');

// Real deaths of the characters alive in 1066 (who, year, cause). 'r' is the realm's ruler; other names are kin.
const HIST_FATES = [
  ['MER', 'r', 1071, 'betrayed while fleeing to Scotland'], ['NHB', 'r', 1087, 'old age in captivity'], ['SCO', 'r', 1093, 'killed in an ambush at Alnwick'],
  ['ORK', 'r', 1098, 'in exile in Norway'], ['LEI', 'r', 1072, 'fighting at the battle of Odba'], ['MUN', 'r', 1086, 'illness'], ['GWY', 'r', 1075, 'murdered by the men of Ystrad Tywi'],
  ['DEH', 'r', 1072, 'fighting on the Rhymney'], ['DEN', 'r', 1076, 'old age'], ['SWE', 'r', 1066, 'illness'], ['FRA', 'r', 1108, 'old age'],
  ['NRM', 'r', 1087, 'after a fall from his horse at Mantes'], ['FLA', 'r', 1067, 'old age'], ['BRG', 'r', 1076, 'old age'], ['BLO', 'r', 1089, 'old age'],
  ['BRI', 'r', 1066, 'poison'], ['AQU', 'r', 1086, 'illness'], ['TOU', 'r', 1094, 'old age'], ['HRE', 'r', 1106, 'illness at Liège'],
  ['SAX', 'r', 1072, 'old age'], ['BAV', 'r', 1083, 'old age'], ['SWA', 'r', 1080, 'wounds from the battle of the Elster'], ['CAR', 'r', 1078, 'madness'],
  ['AUS', 'r', 1075, 'fighting at Langensalza'], ['LLO', 'r', 1069, 'old age'], ['ULO', 'r', 1070, 'poison'], ['HOL', 'r', 1091, 'illness'],
  ['BOH', 'r', 1092, 'a hunting accident'], ['TUS', 'r', 1076, 'old age'], ['SAV', 'r', 1091, 'old age'], ['PAP', 'r', 1073, 'old age'],
  ['VEN', 'r', 1071, 'old age'], ['APU', 'r', 1085, 'fever on Cephalonia'], ['CAL', 'r', 1101, 'old age'], ['CAP', 'r', 1078, 'old age'],
  ['CAS', 'r', 1072, 'murdered before the walls of Zamora'], ['LEO', 'r', 1109, 'old age'], ['GAL', 'r', 1090, 'old age in captivity'],
  ['NAV', 'r', 1076, 'in a fall from the cliffs of Peñalén'], ['ARA', 'r', 1094, 'struck by an arrow at the siege of Huesca'], ['BAR', 'r', 1076, 'old age'],
  ['ZAR', 'r', 1081, 'old age'], ['TOL', 'r', 1075, 'poison'], ['BAD', 'r', 1068, 'old age'], ['SEV', 'r', 1069, 'illness'], ['GRA', 'r', 1073, 'old age'],
  ['POL', 'r', 1082, 'in exile in Hungary'], ['HUN', 'r', 1087, 'in exile among the Pechenegs'], ['NYI', 'r', 1077, 'illness'], ['CRO', 'r', 1075, 'in captivity'],
  ['DUK', 'r', 1081, 'old age'], ['KIE', 'r', 1078, 'fighting at Nezhatina Niva'], ['CHE', 'r', 1076, 'after a botched operation'], ['PER', 'r', 1093, 'old age'],
  ['POT', 'r', 1101, 'old age'], ['TMU', 'r', 1067, 'poisoned by a Byzantine envoy'], ['BYZ', 'r', 1067, 'illness'], ['GEO', 'r', 1072, 'old age'],
  ['SEL', 'r', 1072, 'stabbed by a captive'], ['KRM', 'r', 1073, 'executed'], ['ABB', 'r', 1075, 'old age'], ['FAT', 'r', 1094, 'old age'],
  ['SUL', 'r', 1081, 'murdered on pilgrimage'], ['MEC', 'r', 1094, 'old age'], ['ZIR', 'r', 1108, 'old age'], ['HAM', 'r', 1088, 'old age'],
  ['ALV', 'r', 1087, 'struck by a poisoned arrow'], ['MRK', 'r', 1106, 'old age'], ['GHZ', 'r', 1099, 'old age'], ['KSH', 'r', 1089, 'illness'],
  ['WCH', 'r', 1068, 'drowned in the Tungabhadra'], ['CHO', 'r', 1070, 'illness'], ['RUH', 'r', 1110, 'old age'], ['KAR', 'r', 1068, 'old age'],
  ['NOR', 'Magnus', 1069, 'ringworm'], ['NOR', 'Olaf', 1093, 'illness'], ['DEN', 'Harald', 1080, 'illness'], ['DEN', 'Canute', 1086, 'murdered in Odense'],
  ['APU', 'Bohemond', 1111, 'illness'], ['SEL', 'Malik-Shah', 1092, 'poison'], ['BYZ', 'Michael', 1090, 'old age'], ['NRM', 'Robert', 1134, 'old age in captivity'],
  ['NRM', 'Guillaume', 1100, 'struck by an arrow in the New Forest'], ['NRM', 'Richard', 1069, 'a hunting accident'], ['TUS', 'Matilde', 1115, 'old age'],
  ['PER', 'Vladimir', 1125, 'old age'], ['GEO', 'Giorgi', 1112, 'old age'], ['FAT', 'Nizar', 1095, 'executed'], ['CAS', 'Urraca', 1101, 'old age'],
  ['PAP', 'Hildebrand of Sovana', 1085, 'in exile in Salerno'], ['PAP', 'Peter Damian', 1072, 'fever'], ['PAP', 'Desiderius of Montecassino', 1087, 'illness'],
  ['PAP', 'Odo of Châtillon', 1099, 'old age'], ['VEN', 'Selvo', 1087, 'old age'], ['VEN', 'Falier', 1096, 'old age'],
];

const TIMELINE = [
  // ---------------------------------------------------------- 1066–1100
  { y: 1066, m: 8, type: 'war', id: 'hardrada', att: 'NOR', def: 'ENG', cb: 'throne', name: "Harald Hardrada's Invasion", boost: 1500, weak: true, until: 1067, onLose: 'killAttacker:struck down at Stamford Bridge', msg: 'Harald Hardrada sails for England with three hundred longships.' },
  { y: 1066, m: 9, type: 'war', id: 'norman', att: 'NRM', def: 'ENG', cb: 'throne', name: 'Norman Conquest of England', boost: 9000, until: 1072, onWin: 'killDefender:killed at the battle of Hastings', msg: 'William of Normandy lands at Pevensey.' },
  { y: 1068, m: 3, type: 'war', id: 'sicily1', att: 'CAL', targets: ['Messina', 'Catania', 'Castrogiovanni', 'Palermo', 'Syracuse', 'Agrigento', 'Trapani', 'Malta'], name: 'Norman Conquest of Sicily', boost: 3000, until: 1091 },
  { y: 1068, m: 8, type: 'war', id: 'bari', att: 'APU', targets: ['Bari', 'Otranto', 'Taranto'], name: 'Siege of Bari', boost: 2500, until: 1080, msg: 'Robert Guiscard lays siege to Bari, the last Byzantine city in Italy.' },
  { y: 1069, m: 5, type: 'war', id: 'fez', att: 'MRK', targets: ['Fez', 'Tlemcen', 'Tangier', 'Ceuta', 'Salé'], name: 'Almoravid Conquest of the Maghreb', boost: 4000, until: 1084 },
  { y: 1071, m: 1, type: 'war', id: 'galicia', att: ['LEO', 'CAS'], targets: ['Santiago', 'Braga', 'Coimbra', 'Lugo', 'Porto'], name: 'Partition of Galicia', boost: 1500, until: 1073 },
  { y: 1071, m: 7, type: 'war', id: 'manzikert', att: 'SEL', targets: ['Manzikert', 'Theodosiopolis', 'Melitene'], name: 'Manzikert Campaign', boost: 7000, until: 1073, msg: 'Alp Arslan marches against the Byzantines in Armenia.' },
  { y: 1072, m: 1, type: 'war', id: 'golpejera', att: 'CAS', targets: ['León', 'Oviedo', 'Zamora'], name: 'War of the Three Sanchos', boost: 2000, until: 1072 },
  { y: 1072, m: 6, type: 'indep', id: 'yusuf', key: 'MRK', msg: 'Abu Bakr returns to the Sahara, leaving Yusuf ibn Tashfin master of the Maghreb.' },
  { y: 1073, m: 6, type: 'war', id: 'jerusalem1073', att: 'SEL', targets: ['Jerusalem', 'Damascus', 'Ascalon', 'Acre'], name: 'Turkish Conquest of Palestine', boost: 4000, until: 1080 },
  { y: 1074, m: 3, type: 'war', id: 'anatolia', att: 'SEL', targets: ['Caesarea', 'Iconium', 'Ankyra', 'Amorion', 'Sebasteia', 'Nicaea', 'Charsianon', 'Anatolikon'], name: 'Turkish Conquest of Anatolia', boost: 7000, until: 1086 },
  { y: 1076, m: 1, type: 'title', id: 'poland1076', key: 'POL', tier: 2, rank: KING, name: 'Kingdom of Poland', msg: 'Bolesław the Bold is crowned King of Poland at Gniezno.' },
  { y: 1076, m: 4, type: 'war', id: 'ghana', att: 'ALV', targets: ['Koumbi Saleh', 'Awdaghust', 'Takrur'], name: 'Almoravid War on Ghana', boost: 4000, until: 1082 },
  { y: 1077, m: 1, type: 'found', id: 'rum', key: 'RUM', places: ['Nicaea', 'Iconium', 'Ankyra', 'Amorion', 'Caesarea', 'Sebasteia', 'Prousa', 'Smyrna', 'Anatolikon', 'Charsianon', 'Kastamon'], onlyFrom: 'SEL',
    ruler: { n: 'Suleiman ibn Qutalmish', b: 1045, dyn: 'Seljuk', cul: 'turkic', faith: 'star', tr: ['ambitious', 'brave'] }, tier: 2, rank: SULTAN, name: 'Sultanate of Rum', short: 'Rum', col: '#5a9a7a', msg: 'Suleiman ibn Qutalmish founds the Sultanate of Rum in Anatolia.' },
  { y: 1077, m: 6, type: 'found', id: 'khwarazm', key: 'KHW', places: ['Khwarazm'], liege: 'SEL', ruler: { n: 'Anush Tigin', b: 1040, dyn: 'Anushteginid', cul: 'turkic', faith: 'star' }, tier: 1, rank: K('Khwarazmshah', 'Khwarazmshah'), name: 'Khwarazmian State', short: 'Khwarazm', col: '#6a8a9a' },
  { y: 1080, m: 1, type: 'found', id: 'cilicia', key: 'CIL', places: ['Tarsus', 'Seleucia', 'Sis'], onlyFaith: 'christian', ruler: { n: 'Ruben', b: 1025, dyn: 'Rubenid', cul: 'caucasian', faith: 'eastern' }, tier: 1, rank: PRINCE, name: 'Armenian Principality of Cilicia', short: 'Cilicia', col: '#b07a5a' },
  { y: 1085, m: 3, type: 'war', id: 'toledo', att: ['LEO', 'CAS'], targets: ['Toledo', 'Majrit', 'Guadalajara', 'Calatrava'], name: 'Conquest of Toledo', boost: 5000, until: 1090, msg: 'Alfonso VI besieges Toledo, the old capital of the Visigoths.' },
  { y: 1086, m: 8, type: 'war', id: 'almoravid_spain', att: 'MRK', targets: ['Granada', 'Málaga', 'Seville', 'Córdoba', 'Badajoz', 'Lisbon', 'Almería', 'Murcia', 'Valencia', 'Dénia', 'Mallorca'], name: 'Almoravid Conquest of al-Andalus', boost: 9000, until: 1115, msg: 'Yusuf ibn Tashfin crosses into al-Andalus at the call of its emirs.' },
  { y: 1090, m: 9, type: 'found', id: 'alamut', key: 'NIZ', places: ['Alamut'], ruler: { n: 'Hassan-i Sabbah', b: 1050, dyn: null, cul: 'persian', faith: 'shia', tr: ['zealous', 'deceitful', 'diligent'], st: { int: 18, lrn: 14 } }, tier: 0, rank: K('Lord of Alamut', 'Lady of Alamut'), name: 'Nizari Ismaili State', short: 'Nizaris', col: '#5a3a5a', msg: 'Hassan-i Sabbah seizes the fortress of Alamut. The Order of Assassins is born.' },
  { y: 1091, m: 4, type: 'war', id: 'croatia', att: 'HUN', targets: ['Zagreb', 'Slavonia', 'Knin', 'Biograd', 'Split', 'Zadar'], name: 'Hungarian Conquest of Croatia', boost: 3500, until: 1105 },
  { y: 1095, m: 11, type: 'crusade', id: 'crusade1', name: 'First Crusade', targets: ['Antioch', 'Edessa', 'Jerusalem', 'Tripoli', 'Acre', 'Ascalon', 'Tyre'], boost: 20000, until: 1102, founds: 'first' },
  // ---------------------------------------------------------- 1100–1200
  { y: 1118, m: 5, type: 'war', id: 'zaragoza', att: 'ARA', targets: ['Zaragoza', 'Calatayud', 'Huesca', 'Medinaceli'], name: 'Conquest of Zaragoza', boost: 4000, until: 1125 },
  { y: 1121, m: 8, type: 'war', id: 'didgori', att: 'GEO', targets: ['Tbilisi', 'Ani', 'Ganja', 'Dvin', 'Kars'], name: 'Georgian Reconquest', boost: 4000, until: 1130, msg: 'David the Builder routs the Seljuks at Didgori.' },
  { y: 1125, m: 1, type: 'favor', rep: 'HRE', holder: 'SAX', bonus: 40, until: 1130 },
  { y: 1127, m: 6, type: 'found', id: 'zengids', key: 'ZEN', places: ['Mosul', 'Jazira', 'Raqqa'], onlyFaith: 'islam', ruler: { n: 'Imad ad-Din Zengi', b: 1085, dyn: 'Zengid', cul: 'turkic', faith: 'star', tr: ['ambitious', 'brave', 'cruel'], st: { mar: 15 } }, tier: 1, rank: K('Atabeg', 'Atabeg'), name: 'Zengid Atabegate', short: 'Zengids', col: '#5a8a3a', army: 3000 },
  { y: 1128, m: 6, type: 'war', id: 'aleppo', att: 'ZEN', targets: ['Aleppo', 'Hama', 'Homs'], name: 'Zengi takes Aleppo', boost: 3000, until: 1137 },
  { y: 1130, m: 12, type: 'title', id: 'sicily', key: 'APU', needs: ['Palermo'], tier: 2, rank: KING, name: 'Kingdom of Sicily', short: 'Sicily', msg: 'Roger II is crowned King of Sicily in Palermo cathedral.' },
  { y: 1136, m: 5, type: 'found', id: 'novgorod', key: 'NOV', places: ['Novgorod', 'Ladoga', 'Torzhok', 'Beloozero', 'Pskov', 'Vologda'], gov: 'republic',
    ruler: { n: 'Miroslav', b: 1090, dyn: 'Gyuryatinichi', cul: 'eslavic', faith: 'eastern' }, tier: 1, rank: POSADNIK, name: 'Novgorod Republic', short: 'Novgorod', col: '#7a9a8a',
    rep: { kind: 'patrician', term: 24, fams: [['Miroshkinichi', 'Dmitr', 1095], ['Ontsiforovichi', 'Ontsifor', 1100], ['Mikhalkovichi', 'Mikhalko', 1098], ['Mishinichi', 'Yakun', 1094]] }, msg: 'Novgorod expels its prince and becomes a republic of boyars.' },
  { y: 1137, m: 8, type: 'vassalize', id: 'crown_aragon', key: 'BAR', liege: 'ARA', msg: 'Ramon Berenguer IV of Barcelona is betrothed to Petronilla of Aragon: the Crown of Aragon is born.' },
  { y: 1138, m: 1, type: 'favor', rep: 'HRE', holder: 'SWA', bonus: 40, until: 1155 },
  { y: 1139, m: 7, type: 'found', id: 'portugal', key: 'POR', places: ['Coimbra', 'Porto', 'Braga', 'Santarém', 'Lisbon'], onlyFrom: 'LEO', ruler: { n: 'Afonso Henriques', b: 1109, dyn: 'Burgundy', cul: 'iberian', faith: 'dawn', tr: ['ambitious', 'brave', 'zealous'] }, tier: 2, rank: KING, name: 'Kingdom of Portugal', short: 'Portugal', col: '#3a7a4a', army: 1500, msg: 'Afonso Henriques is acclaimed King of Portugal after Ourique.' },
  { y: 1144, m: 11, type: 'war', id: 'edessa', att: 'ZEN', targets: ['Edessa'], name: 'Fall of Edessa', boost: 5000, until: 1150 },
  { y: 1147, m: 6, type: 'war', id: 'lisbon', att: ['POR', 'LEO', 'CAS'], targets: ['Lisbon', 'Santarém', 'Évora'], name: 'Siege of Lisbon', boost: 4000, until: 1165 },
  { y: 1147, m: 3, type: 'replace', id: 'almohads', target: { place: 'Marrakesh' }, onlyFaith: 'islam', key: 'ALH', ruler: { n: "Abd al-Mu'min", b: 1094, dyn: "Mu'minid", cul: 'berber', faith: 'star', tr: ['zealous', 'ambitious', 'brave'] }, tier: 3, rank: CALIPH, name: 'Almohad Caliphate', short: 'Almohads', col: '#9a6a3a', army: 8000, msg: 'The Almohads take Marrakesh and proclaim a caliphate.' },
  { y: 1148, m: 1, type: 'found', id: 'ghurids', key: 'GHU', places: ['Ghur', 'Herat'], onlyFaith: 'islam', ruler: { n: 'Ala al-Din Husayn', b: 1100, dyn: 'Ghurid', cul: 'persian', faith: 'star', tr: ['wrathful', 'ambitious'] }, tier: 2, rank: SULTAN, name: 'Ghurid Sultanate', short: 'Ghurids', col: '#6a7a3a', army: 4000 },
  { y: 1150, m: 4, type: 'war', id: 'ghazni', att: 'GHU', targets: ['Ghazni', 'Kabul', 'Bust', 'Kandahar'], name: 'Sack of Ghazni', boost: 6000, until: 1175 },
  { y: 1154, m: 4, type: 'war', id: 'damascus', att: ['ZEN', 'AYY'], targets: ['Damascus'], name: 'Nur ad-Din takes Damascus', boost: 4000, until: 1160 },
  { y: 1155, m: 5, type: 'war', id: 'finland', att: 'SWE', targets: ['Turku', 'Tavastia', 'Ostrobothnia', 'Karelia'], name: 'Swedish Crusades in Finland', boost: 3000, until: 1295 },
  { y: 1158, m: 3, type: 'war', id: 'almohad_spain', att: 'ALH', targets: ['Seville', 'Córdoba', 'Granada', 'Málaga', 'Badajoz', 'Almería', 'Murcia', 'Valencia', 'Mallorca'], name: 'Almohad Conquest of al-Andalus', boost: 9000, until: 1175 },
  { y: 1166, m: 1, type: 'found', id: 'serbia', key: 'SRB', places: ['Ras', 'Niš', 'Duklja', 'Hum'], ruler: { n: 'Stefan Nemanja', b: 1113, dyn: 'Nemanjić', cul: 'sslavic', faith: 'eastern', tr: ['ambitious', 'zealous', 'brave'] }, kids: [['Stefan', 1165], ['Rastko', 1174]], tier: 1, rank: GRAND_PRINCE, name: 'Grand Principality of Serbia', short: 'Serbia', col: '#a04a4a' },
  { y: 1169, m: 5, type: 'war', id: 'ireland', att: ['ENG', 'NRM'], targets: ['Dublin', 'Waterford', 'Ferns', 'Meath'], name: 'Norman Invasion of Ireland', boost: 3000, until: 1185 },
  { y: 1171, m: 9, type: 'replace', id: 'saladin', target: { place: 'Cairo' }, onlyFaith: 'islam', key: 'AYY', ruler: { n: 'Salah ad-Din', b: 1137, dyn: 'Ayyubid', cul: 'persian', faith: 'star', tr: ['just', 'brave', 'generous', 'zealous'], st: { mar: 17, dip: 15 } }, tier: 3, rank: SULTAN, name: 'Ayyubid Sultanate', short: 'Ayyubids', col: '#c0a040', army: 6000, fate: 1193, msg: 'Saladin ends the Fatimid Caliphate and rules Egypt.' },
  { y: 1174, m: 10, type: 'war', id: 'saladin_syria', att: 'AYY', targets: ['Damascus', 'Homs', 'Hama', 'Aleppo'], name: 'Unification of Syria', boost: 6000, until: 1186 },
  { y: 1185, m: 10, type: 'found', id: 'bulgaria', key: 'BUL', places: ['Tarnovo', 'Preslav', 'Dorostolon', 'Varna', 'Vidin', 'Sardica'], ruler: { n: 'Peter', b: 1150, dyn: 'Asen', cul: 'sslavic', faith: 'eastern', tr: ['ambitious'] }, tier: 2, rank: TSAR, name: 'Second Bulgarian Empire', short: 'Bulgaria', col: '#5a9a5a', army: 3000, msg: 'The brothers Peter and Asen raise Bulgaria in revolt against Constantinople.' },
  { y: 1186, m: 1, type: 'war', id: 'lahore', att: 'GHU', targets: ['Lahore', 'Multan', 'Peshawar'], name: 'Ghurid Conquest of the Punjab', boost: 7000, until: 1192 },
  { y: 1187, m: 7, type: 'war', id: 'hattin', att: 'AYY', targets: ['Jerusalem', 'Acre', 'Ascalon', 'Tyre', 'Oultrejordain'], name: 'Hattin Campaign', boost: 12000, until: 1192, msg: 'Saladin destroys the army of Jerusalem at the Horns of Hattin.' },
  { y: 1189, m: 6, type: 'crusade', id: 'crusade3', name: 'Third Crusade', targets: ['Acre', 'Tyre', 'Ascalon', 'Jerusalem'], boost: 18000, until: 1193, founds: 'restore' },
  { y: 1192, m: 2, type: 'war', id: 'tarain', att: 'GHU', targets: ['Dhillika', 'Ajmer', 'Kannauj'], name: 'Second Battle of Tarain', boost: 9000, until: 1200 },
  { y: 1194, m: 3, type: 'war', id: 'khwarazm_iran', att: 'KHW', targets: ['Rayy', 'Hamadan', 'Isfahan', 'Nishapur', 'Merv'], name: 'Khwarazmian Conquest of Iran', boost: 7000, until: 1212 },
  { y: 1141, m: 1, type: 'indep', id: 'khwarazm_ind', key: 'KHW' },
  { y: 1198, m: 1, type: 'title', id: 'bohemia', key: 'BOH', tier: 2, rank: KING, name: 'Kingdom of Bohemia', short: 'Bohemia', msg: 'Ottokar I is crowned hereditary King of Bohemia.' },
  { y: 1198, m: 1, type: 'title', id: 'cilicia_k', key: 'CIL', tier: 2, rank: KING, name: 'Kingdom of Armenian Cilicia', short: 'Cilicia' },
  // ---------------------------------------------------------- 1200–1300
  { y: 1202, m: 1, type: 'found', id: 'livonian', key: 'LVO', places: ['Riga', 'Semigallia'], gov: 'theocracy', ruler: { n: 'Wenno', b: 1170, dyn: null, cul: 'german', faith: 'dawn', tr: ['zealous', 'brave'] }, tier: 1, rank: K('Master', 'Master'), name: 'Livonian Brothers of the Sword', short: 'Livonian Order', col: '#d8d4c0', rep: { kind: 'order' }, army: 2000 },
  { y: 1204, m: 4, type: 'war', id: 'crusade4', att: 'VEN', targets: ['Constantinople', 'Adrianople', 'Nicomedia', 'Thessalonica', 'Athens', 'Corinth', 'Chandax'], name: 'Fourth Crusade', boost: 22000, until: 1206, onWin: 'latin', msg: 'The crusaders turn on Constantinople.' },
  { y: 1206, m: 1, type: 'found', id: 'delhi', key: 'DEL', places: ['Lahore', 'Dhillika', 'Multan', 'Kannauj', 'Ajmer'], onlyFrom: 'GHU', ruler: { n: 'Qutb ud-Din Aibak', b: 1150, dyn: 'Mamluk', cul: 'turkic', faith: 'star', tr: ['brave', 'generous'] }, tier: 3, rank: SULTAN, name: 'Delhi Sultanate', short: 'Delhi', col: '#3a6a4a', army: 6000 },
  { y: 1212, m: 6, type: 'war', id: 'navas', att: ['CAS', 'LEO'], targets: ['Calatrava', 'Jaén', 'Córdoba'], name: 'Las Navas de Tolosa', boost: 9000, until: 1240 },
  { y: 1217, m: 1, type: 'title', id: 'serbia_k', key: 'SRB', tier: 2, rank: KING, name: 'Kingdom of Serbia', short: 'Serbia' },
  { y: 1219, m: 6, type: 'war', id: 'estonia_dk', att: 'DEN', targets: ['Reval', 'Saaremaa', 'Tartu'], name: 'Danish Crusade in Estonia', boost: 5000, until: 1227 },
  { y: 1219, m: 1, type: 'found', id: 'mongols', key: 'MON', places: ['Kashgar', 'Balasagun', 'Khotan', 'Uzgend', 'Taraz'], ruler: { n: 'Genghis Khan', b: 1162, dyn: 'Borjigin', cul: 'turkic', faith: 'oldgods', tr: ['ambitious', 'brave', 'wrathful', 'diligent', 'cruel'], st: { mar: 22, dip: 12, stw: 13 } },
    kids: [['Jochi', 1182], ['Chagatai', 1183], ['Ögedei', 1186], ['Tolui', 1191]], tier: 3, rank: KHAGAN, name: 'Mongol Empire', short: 'Mongols', col: '#3a4a5a', army: 60000, fate: 1227, msg: 'The Mongols of Genghis Khan pour out of the steppe.' },
  { y: 1219, m: 9, type: 'war', id: 'khwarazm_inv', att: 'MON', targets: ['Samarkand', 'Bukhara', 'Khwarazm', 'Merv', 'Nishapur', 'Herat', 'Balkh', 'Ghazni'], name: 'Mongol Invasion of Khwarazm', boost: 30000, until: 1225 },
  { y: 1229, m: 9, type: 'war', id: 'mallorca', att: 'ARA', targets: ['Mallorca', 'Valencia', 'Dénia'], name: 'Conquest of Mallorca and Valencia', boost: 5000, until: 1250 },
  { y: 1230, m: 3, type: 'found', id: 'teutonic', key: 'TEU', places: ['Chełmno'], gov: 'theocracy', ruler: { n: 'Hermann von Salza', b: 1165, dyn: null, cul: 'german', faith: 'dawn', tr: ['zealous', 'diligent', 'calm'], st: { dip: 14 } }, tier: 1, rank: MASTER, name: 'Teutonic Order', short: 'Teutonic Order', col: '#e8e4d0', rep: { kind: 'order' }, army: 4000 },
  { y: 1231, m: 6, type: 'war', id: 'prussia', att: 'TEU', targets: ['Truso', 'Sambia', 'Galindia', 'Yatvingia'], name: 'Prussian Crusade', boost: 6000, until: 1283 },
  { y: 1236, m: 1, type: 'replace', id: 'mindaugas', target: { key: 'LTU' }, key: 'LTU', ruler: { n: 'Mindaugas', b: 1203, dyn: 'Mindaugas', cul: 'baltic', faith: 'oldgods', tr: ['ambitious', 'deceitful', 'brave'] }, tier: 2, rank: GRAND_DUKE, name: 'Grand Duchy of Lithuania', short: 'Lithuania', army: 3000 },
  { y: 1236, m: 2, type: 'found', id: 'golden', key: 'GOL', places: ['Sarkel', 'Saqsin', 'Sharukan', 'Oleshye'], ruler: { n: 'Batu Khan', b: 1205, dyn: 'Borjigin', cul: 'turkic', faith: 'oldgods', tr: ['ambitious', 'brave', 'calm'], st: { mar: 18 } }, tier: 3, rank: KHAN, name: 'Golden Horde', short: 'Golden Horde', col: '#c8a050', army: 50000, msg: 'Batu Khan leads the Mongol armies west.' },
  { y: 1236, m: 6, type: 'war', id: 'bolghar', att: 'GOL', targets: ['Bolghar', 'Bilyar'], name: 'Sack of Bolghar', boost: 20000, until: 1240 },
  { y: 1236, m: 7, type: 'war', id: 'cordoba', att: ['CAS', 'LEO'], targets: ['Córdoba', 'Jaén', 'Seville', 'Murcia', 'Cádiz'], name: 'Reconquest of Andalusia', boost: 7000, until: 1265 },
  { y: 1237, m: 12, type: 'war', id: 'rus_inv', att: ['GOL', 'MON'], targets: ['Ryazan', 'Vladimir', 'Suzdal', 'Rostov', 'Murom', 'Yaroslavl'], name: 'Mongol Invasion of Rus', boost: 30000, until: 1242 },
  { y: 1238, m: 4, type: 'found', id: 'nasrid', key: 'NAS', places: ['Granada', 'Málaga', 'Almería'], onlyFaith: 'islam', ruler: { n: 'Muhammad ibn Nasr', b: 1195, dyn: 'Nasrid', cul: 'arabic', faith: 'star', tr: ['diligent', 'calm'] }, tier: 2, rank: SULTAN, name: 'Emirate of Granada', short: 'Granada', col: '#7a3a4a', army: 2000 },
  { y: 1240, m: 9, type: 'war', id: 'kiev_fall', att: ['GOL', 'MON'], targets: ['Kiev', 'Chernigov', 'Pereyaslavl', 'Halych', 'Volodymyr'], name: 'Sack of Kiev', boost: 30000, until: 1245 },
  { y: 1249, m: 2, type: 'war', id: 'algarve', att: 'POR', targets: ['Silves', 'Évora'], name: 'Conquest of the Algarve', boost: 3000, until: 1260 },
  { y: 1250, m: 5, type: 'replace', id: 'mamluks', target: { place: 'Cairo' }, onlyFaith: 'islam', key: 'MAM', ruler: { n: 'Aybak', b: 1200, dyn: 'Bahri', cul: 'turkic', faith: 'star', tr: ['ambitious', 'cruel'] }, tier: 3, rank: SULTAN, name: 'Mamluk Sultanate', short: 'Mamluks', col: '#b09040', army: 6000, msg: 'The Mamluk slave-soldiers seize power in Egypt.' },
  { y: 1256, m: 1, type: 'found', id: 'ilkhanate', key: 'ILK', places: ['Merv', 'Nishapur', 'Herat', 'Tus'], ruler: { n: 'Hulagu Khan', b: 1217, dyn: 'Borjigin', cul: 'turkic', faith: 'oldgods', tr: ['cruel', 'ambitious', 'brave'], st: { mar: 18 } }, tier: 3, rank: KHAN, name: 'Ilkhanate', short: 'Ilkhanate', col: '#4a5a7a', army: 50000, fate: 1265 },
  { y: 1257, m: 11, type: 'war', id: 'baghdad', att: ['ILK', 'MON'], targets: ['Baghdad', 'Kufa', 'Wasit', 'Basra', 'Samarra', 'Hamadan', 'Rayy', 'Isfahan', 'Tabriz'], name: 'Siege of Baghdad', boost: 40000, until: 1262, onWin: 'killCaliph' },
  { y: 1260, m: 1, type: 'war', id: 'syria_mongol', att: 'ILK', targets: ['Aleppo', 'Damascus'], name: 'Mongol Invasion of Syria', boost: 20000, until: 1261 },
  { y: 1261, m: 7, type: 'war', id: 'nicaea_retake', att: 'BYZ', targets: ['Constantinople', 'Adrianople'], name: 'Recovery of Constantinople', boost: 6000, until: 1265, onWin: 'restoreByz' },
  { y: 1262, m: 1, type: 'vassalize', id: 'old_covenant', key: 'ICE', liege: 'NOR', msg: 'Iceland swears the Old Covenant to the King of Norway.' },
  { y: 1263, m: 1, type: 'found', id: 'moscow', key: 'MOS', places: ['Vyatichi'], rename: { Vyatichi: 'Moscow' }, liege: 'GOL', ruler: { n: 'Daniil', b: 1261, dyn: 'Rurikid', cul: 'eslavic', faith: 'eastern' }, tier: 0, rank: PRINCE, name: 'Principality of Moscow', short: 'Moscow', col: '#8a4a4a' },
  { y: 1271, m: 8, type: 'annex', id: 'toulouse', key: 'TOU', into: 'FRA', msg: 'The County of Toulouse passes to the French crown.' },
  { y: 1273, m: 1, type: 'favor', rep: 'HRE', holder: 'AUS', bonus: 35, until: 1275 },
  { y: 1282, m: 3, type: 'war', id: 'wales', att: ['ENG', 'NRM'], targets: ['Aberffraw', 'Powys', 'Dinefwr', 'Dyfed', 'Morgannwg'], name: 'Conquest of Wales', boost: 5000, until: 1290 },
  { y: 1291, m: 4, type: 'war', id: 'acre', att: ['MAM', 'AYY'], targets: ['Acre', 'Tyre', 'Tripoli', 'Antioch', 'Jerusalem'], name: 'Fall of Acre', boost: 10000, until: 1302 },
  { y: 1299, m: 1, type: 'found', id: 'ottoman', key: 'OTT', places: ['Söğüt'], ruler: { n: 'Osman', b: 1258, dyn: 'Osmanoğlu', cul: 'turkic', faith: 'star', tr: ['ambitious', 'brave', 'just'] }, kids: [['Orhan', 1281]], tier: 0, rank: BEY, name: 'Ottoman Beylik', short: 'Ottomans', col: '#9a3a3a', army: 3000, msg: 'Osman, a Turkish bey in Bithynia, declares himself independent.' },
  // ---------------------------------------------------------- 1300–1453
  { y: 1302, m: 7, type: 'war', id: 'bithynia', att: 'OTT', targets: ['Prousa', 'Nicaea', 'Nicomedia'], name: 'Ottoman Conquest of Bithynia', boost: 5000, until: 1340 },
  { y: 1310, m: 1, type: 'found', id: 'wallachia', key: 'WAL', places: ['Argeș'], ruler: { n: 'Basarab', b: 1270, dyn: 'Basarab', cul: 'sslavic', faith: 'eastern' }, tier: 1, rank: VOIVODE, name: 'Principality of Wallachia', short: 'Wallachia', col: '#8a6a4a' },
  { y: 1320, m: 1, type: 'title', id: 'poland1320', key: 'POL', tier: 2, rank: KING, name: 'Kingdom of Poland', short: 'Poland' },
  { y: 1328, m: 1, type: 'title', id: 'muscovy', key: 'MOS', tier: 2, rank: GRAND_PRINCE, name: 'Grand Principality of Moscow', short: 'Muscovy' },
  { y: 1336, m: 4, type: 'found', id: 'vijayanagara', key: 'VIJ', places: ['Hampi', 'Banavasi', 'Talakad'], ruler: { n: 'Harihara', b: 1300, dyn: 'Sangama', cul: 'indic', faith: 'wheel', tr: ['brave', 'zealous'] }, tier: 2, rank: RAYA, name: 'Vijayanagara Empire', short: 'Vijayanagara', col: '#c05a3a', army: 8000 },
  { y: 1337, m: 5, type: 'war', id: 'hyw', att: ['ENG', 'NRM'], targets: ['Boulogne', 'Rouen', 'Caen', 'Bordeaux', 'Poitiers'], name: "Hundred Years' War", boost: 8000, until: 1420 },
  { y: 1347, m: 10, type: 'plague', id: 'black_death', until: 1352 },
  { y: 1347, m: 8, type: 'found', id: 'bahmani', key: 'BAH', places: ['Gulbarga', 'Kalyani', 'Devagiri'], ruler: { n: 'Alauddin Bahman Shah', b: 1290, dyn: 'Bahmani', cul: 'persian', faith: 'star' }, tier: 2, rank: SULTAN, name: 'Bahmani Sultanate', short: 'Bahmanis', col: '#4a8a6a', army: 8000 },
  { y: 1354, m: 3, type: 'war', id: 'gallipoli', att: 'OTT', targets: ['Gallipoli', 'Adrianople', 'Philippopolis'], name: 'Ottoman Crossing into Europe', boost: 9000, until: 1370 },
  { y: 1362, m: 5, type: 'war', id: 'lith_rus', att: 'LTU', targets: ['Kiev', 'Chernigov', 'Polotsk', 'Minsk', 'Turov', 'Pinsk', 'Volodymyr'], name: 'Lithuanian Expansion into Rus', boost: 8000, until: 1400 },
  { y: 1370, m: 4, type: 'found', id: 'timur', key: 'TIM', places: ['Samarkand', 'Bukhara', 'Termez', 'Khujand'], ruler: { n: 'Timur', b: 1336, dyn: 'Timurid', cul: 'turkic', faith: 'star', tr: ['ambitious', 'brave', 'cruel', 'diligent'], st: { mar: 22, int: 14 } }, tier: 3, rank: K('Emir', 'Emira'), name: 'Timurid Empire', short: 'Timurids', col: '#3a6a8a', army: 60000, fate: 1405, msg: 'Timur the Lame makes himself master of Transoxiana.' },
  { y: 1371, m: 9, type: 'war', id: 'macedonia', att: 'OTT', targets: ['Thessalonica', 'Sardica', 'Skopje'], name: 'Ottoman Conquest of Macedonia', boost: 9000, until: 1395 },
  { y: 1381, m: 1, type: 'war', id: 'timur_iran', att: 'TIM', targets: ['Herat', 'Nishapur', 'Merv', 'Rayy', 'Isfahan', 'Tabriz', 'Shiraz', 'Baghdad'], name: 'Timurid Conquest of Persia', boost: 40000, until: 1395 },
  { y: 1383, m: 1, type: 'title', id: 'ottoman_sultanate', key: 'OTT', tier: 3, rank: SULTAN, name: 'Ottoman Sultanate', short: 'Ottomans' },
  { y: 1387, m: 2, type: 'convert', id: 'lith_baptism', key: 'LTU', faith: 'dawn', msg: 'Grand Duke Jogaila is baptised and Lithuania turns Catholic.' },
  { y: 1389, m: 6, type: 'war', id: 'kosovo', att: 'OTT', targets: ['Ras', 'Niš'], name: 'Battle of Kosovo', boost: 12000, until: 1400 },
  { y: 1393, m: 7, type: 'war', id: 'tarnovo', att: 'OTT', targets: ['Tarnovo', 'Vidin', 'Preslav', 'Varna', 'Dorostolon'], name: 'Ottoman Conquest of Bulgaria', boost: 12000, until: 1400 },
  { y: 1395, m: 4, type: 'war', id: 'timur_horde', att: 'TIM', targets: ['Saqsin', 'Sarkel'], name: 'Timur against the Golden Horde', boost: 40000, until: 1396 },
  { y: 1398, m: 9, type: 'war', id: 'timur_delhi', att: 'TIM', targets: ['Dhillika', 'Lahore', 'Multan'], name: 'Sack of Delhi', boost: 40000, until: 1399 },
  { y: 1402, m: 3, type: 'war', id: 'ankara', att: 'TIM', targets: ['Ankyra', 'Prousa', 'Smyrna'], name: 'Battle of Ankara', boost: 40000, until: 1403 },
  { y: 1415, m: 8, type: 'war', id: 'ceuta', att: 'POR', targets: ['Ceuta'], name: 'Conquest of Ceuta', boost: 4000, until: 1420 },
  { y: 1415, m: 8, type: 'war', id: 'agincourt', att: ['ENG', 'NRM'], targets: ['Rouen', 'Caen', 'Paris', 'Boulogne'], name: 'Agincourt Campaign', boost: 9000, until: 1430 },
  { y: 1429, m: 5, type: 'war', id: 'reconquest_france', att: 'FRA', targets: ['Paris', 'Rouen', 'Caen', 'Boulogne', 'Bordeaux', 'Poitiers'], name: 'French Reconquest', boost: 9000, until: 1453 },
  { y: 1430, m: 3, type: 'war', id: 'greece', att: 'OTT', targets: ['Thessalonica', 'Athens', 'Corinth', 'Lakedaimon'], name: 'Ottoman Conquest of Greece', boost: 12000, until: 1452 },
  { y: 1453, m: 4, type: 'war', id: 'constantinople', att: 'OTT', targets: ['Constantinople'], name: 'Fall of Constantinople', boost: 40000, until: 1453, msg: 'Mehmed II lays siege to Constantinople.' },
].sort((a, b) => (a.y * 12 + a.m) - (b.y * 12 + b.m));

// Historical election winners get a nudge (only a nudge: tampering can overturn it).
const HIST_ELECT = { Selvo: 1071, Falier: 1084, Michiel: 1096, 'Hildebrand of Sovana': 1073, 'Desiderius of Montecassino': 1086, 'Odo of Châtillon': 1088 };
