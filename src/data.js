// ============================================================================
//  Crowns and Swords — static game data
// ============================================================================
'use strict';

const GAME = {
  START_YEAR: 1066,
  MONTHS: ['January','February','March','April','May','June','July','August','September','October','November','December'],
};

// ---------------------------------------------------------------- RNG + noise
let _seed = 1234567;
function srand(s) { _seed = s >>> 0 || 1; }
function rand() { // mulberry32
  _seed |= 0; _seed = (_seed + 0x6D2B79F5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rint = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = arr => arr[Math.floor(rand() * arr.length)];
const chance = p => rand() < p;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function weighted(items, wf) { let tot = 0; const ws = items.map(i => { const w = Math.max(0, wf(i)); tot += w; return w; }); let r = rand() * tot; for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; }

// deterministic hash noise (value noise, 2D) used for terrain & map texture
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, oct = 4) { let s = 0, amp = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f); f *= 2; amp *= 0.5; } return s / (1 - Math.pow(0.5, oct)); }

// ---------------------------------------------------------------- cultures
const CULTURES = {
  norse:    { name: 'Norse',      faith: 'dawn', color: '#6f8fa8' },
  finnic:   { name: 'Finnic',     faith: 'oldgods', color: '#8aa39a' },
  baltic:   { name: 'Baltic',     faith: 'oldgods', color: '#9b9a6a' },
  anglo:    { name: 'English',     faith: 'dawn',    color: '#b05a4a' },
  gaelic:   { name: 'Gaelic',     faith: 'dawn',    color: '#5f8a58' },
  frankish: { name: 'French',   faith: 'dawn',    color: '#4f6fa8' },
  german:   { name: 'German',   faith: 'dawn',    color: '#8a8a8a' },
  wslavic:  { name: 'West Slavic',   faith: 'dawn',    color: '#c48a8a' },
  eslavic:  { name: 'Russian',  faith: 'eastern', color: '#6aa06f' },
  sslavic:  { name: 'South Slavic',    faith: 'eastern', color: '#a0789a' },
  magyar:   { name: 'Magyar',     faith: 'dawn',    color: '#a8a050' },
  italian:  { name: 'Italian',      faith: 'dawn',    color: '#5aa0a0' },
  iberian:  { name: 'Iberian',     faith: 'dawn',    color: '#c9a54a' },
  greek:    { name: 'Greek',   faith: 'eastern', color: '#7a5aa8' },
  caucasian:{ name: 'Caucasian',   faith: 'eastern', color: '#b58a5a' },
  turkic:   { name: 'Turkic',     faith: 'oldgods', color: '#a8806a' },
  arabic:   { name: 'Arab',    faith: 'star',    color: '#6a9a5a' },
  berber:   { name: 'Berber',    faith: 'star',    color: '#c07a40' },
  persian:  { name: 'Persian',      faith: 'star',    color: '#4a8a8a' },
  nubian:   { name: 'Nubian',     faith: 'eastern', color: '#8a6a4a' },
  habesha:  { name: 'Habesha',    faith: 'eastern', color: '#9a7040' },
  sahel:    { name: 'Sahelian',   faith: 'star',    color: '#b0904a' },
  indic:    { name: 'Indian',     faith: 'wheel',   color: '#c07070' },
};

const FAITHS = {
  dawn:    { name: 'Catholic',            family: 'christian', color: '#d8c36a' },
  eastern: { name: 'Orthodox',            family: 'christian', color: '#9a7ac0' },
  star:    { name: 'Sunni',               family: 'islam',     color: '#6aa07a' },
  shia:    { name: 'Shia',                family: 'islam',     color: '#3a8a6a' },
  oldgods: { name: 'Pagan',               family: 'pagan',     color: '#a06a5a' },
  wheel:   { name: 'Hindu',               family: 'dharmic',   color: '#d08a4a' },
};

function cultureAt(lat, lon) {
  if (lon < -12 && lat > 62) return 'norse';                      // Iceland
  if (lat > 66 && lon < 30) return lon > 22 ? 'finnic' : 'norse';
  if (lat > 54.8 && lon > 4 && lon < 21.5 && !(lat < 57 && lon > 15)) return 'norse';
  if (lat > 58 && lon >= 21.5) return 'finnic';
  if (lon < -5.6 && lat > 51.3 && lat < 55.5) return 'gaelic';
  if (lon > -8 && lon < 2 && lat > 56 && lat < 61) return 'gaelic';
  if (lon > -6 && lon < 2 && lat > 49.8 && lat <= 56) return 'anglo';
  if (lon >= -10 && lon < 3.4 && lat > 35.8 && lat < 43.9) return 'iberian';
  if (lon >= -5 && lon < 6.5 && lat >= 42.3 && lat < 51.3) return 'frankish';
  if (lon >= 6.5 && lon < 19 && lat >= 36 && lat < 46.2 && !(lon > 13.6 && lat > 44.5)) return 'italian';
  if (lon >= 3.4 && lon < 15 && lat >= 46 && lat < 55) return 'german';
  if (lon >= 15 && lon < 17 && lat >= 46.5 && lat < 49) return 'german';
  if (lon >= 14 && lon < 24 && lat >= 48.5 && lat < 55) return 'wslavic';
  if (lon >= 20.5 && lon < 28.5 && lat >= 54 && lat < 58) return 'baltic';
  if (lon >= 16 && lon < 26 && lat >= 45 && lat < 48.5) return 'magyar';
  if (lon >= 13 && lon < 23 && lat >= 40.5 && lat < 46.5) return 'sslavic';
  if (lon >= 22 && lon < 29.8 && lat >= 41.3 && lat < 45) return 'sslavic';
  if (lon >= 19 && lon < 30 && lat >= 34.5 && lat < 41.3) return 'greek';
  if (lon >= 26 && lon < 41 && lat >= 36 && lat < 42.5) return 'greek';
  if (lon >= 32 && lon < 35.5 && lat >= 34.5 && lat < 36) return 'greek';    // Cyprus
  if (lon >= 39 && lon < 50.5 && lat >= 38 && lat < 44.5) return 'caucasian';
  if (lon >= 24 && lon < 50 && lat >= 48.5 && lat < 62) return lat > 51.5 || lon < 33 ? 'eslavic' : 'turkic';
  if (lat >= 58) return 'finnic';
  if (lon >= 28.5 && lat >= 44.5 && lat < 52) return 'turkic';
  if (lon >= 50 && lat >= 38 && lat < 60) return lon < 66 && lat < 41 ? 'persian' : 'turkic';
  if (lon >= 65 && lat >= 33 && lat < 45) return lon > 74 ? 'turkic' : 'persian';
  if (lon >= 66 && lat < 33) return 'indic';
  if (lon >= 74 && lat >= 33) return lat > 36 ? 'turkic' : 'indic';
  if (lon >= 44 && lat >= 25 && lat < 40) return lon < 48 && lat < 31 ? 'arabic' : 'persian';
  if (lon >= 56 && lat < 33 && lat >= 22) return 'persian';
  if (lon >= 33 && lon < 50 && lat < 15.5 && lat > 2) return lat < 12.5 || lon < 43 ? 'habesha' : 'arabic';
  if (lon >= 22 && lon < 38 && lat >= 8 && lat < 22) return 'nubian';
  if (lon >= 10 && lat >= 15 && lat < 38) return 'arabic';
  if (lat >= 20 && lon < 12) return 'berber';
  if (lat < 20 && lon < 22) return 'sahel';
  return 'arabic';
}

// ---------------------------------------------------------------- names
const NAMES = {
  norse:   { m: ['Eirik','Olaf','Harald','Sigurd','Bjorn','Halfdan','Knut','Sven','Thorvald','Ulf','Leif','Gunnar','Arne','Hakon','Ivar','Ketil','Orm','Toke','Vidar','Asgeir'], f: ['Astrid','Ingrid','Sigrid','Gudrun','Ragnhild','Thora','Helga','Asa','Gyda','Ylva','Solveig','Freydis','Torunn','Ragna'],
             p1: ['Ska','Hal','Vi','Tro','Ber','Sun','Nor','Ul','Hja','Fjo','Ru','Gri','Sva','Ok','Lo','Ty','Ran','Hel'], p2: ['heim','vik','stad','fjord','by','holm','sund','dal','nes','lund','vang','ey'] },
  finnic:  { m: ['Kalev','Ahti','Ilmari','Toivo','Unto','Väinö','Lempi','Kauko','Aarni','Tapio','Urho','Joukahainen'], f: ['Aino','Kyllikki','Marjatta','Lempi','Tellervo','Ilma','Vellamo','Sini','Hilja'],
             p1: ['Ka','Ta','Ro','Ve','Lou','Kuu','Hä','Ii','Sa','Pie','Lah','Joen','Tor'], p2: ['la','maa','koski','järvi','niemi','salo','vaara','lahti','harju'] },
  baltic:  { m: ['Mindaugas','Traidenis','Gediminas','Butigeidis','Skirmantas','Vytenis','Daumantas','Kęstas','Algis'], f: ['Rimgaile','Aldona','Danute','Gintare','Jurate','Ausra','Laima'],
             p1: ['Kur','Zem','Sel','Nal','Jot','Var','Del','Skal','Gar','Ras'], p2: ['ava','iai','ene','upe','gala','kalnis','ava','sa'] },
  anglo:   { m: ['Edmund','Aldric','Godric','Wulfstan','Osric','Leofric','Cuthbert','Eadwin','Aelfric','Wilfrid','Oswin','Harold','Alfred','Edgar'], f: ['Aelfgifu','Edith','Godgifu','Hilda','Eadgyth','Wulfrun','Aethelflaed','Mildred','Cyneburh'],
             p1: ['Wes','Ash','Brad','Cam','Dun','Elm','Glou','Ham','Lin','Mer','North','Rad','Sut','Wor','Ely','Thorn'], p2: ['ford','bury','ton','wick','ham','ley','mere','field','by','chester','stow'] },
  gaelic:  { m: ['Aed','Brian','Conall','Domnall','Fergus','Niall','Ruaidri','Toirdelbach','Cormac','Diarmait','Mael','Eochaid'], f: ['Gormlaith','Derbforgaill','Mor','Eithne','Sadb','Orlaith','Aoife','Gruoch'],
             p1: ['Kil','Dun','Bally','Ard','Glen','Inver','Carrig','Lis','Tir','Ros','Clon','Mag'], p2: ['more','dare','kerry','lough','beg','connel','meath','gall','ross'] },
  frankish:{ m: ['Hugues','Raoul','Eudes','Thibaut','Geoffroi','Baudouin','Guillaume','Robert','Foulques','Gautier','Aymeric','Renaud','Herbert','Lothaire'], f: ['Adèle','Mathilde','Ermengarde','Berthe','Hildegarde','Aliénor','Constance','Emma','Gisèle','Isabeau'],
             p1: ['Val','Beau','Mont','Ro','Cha','Mar','Bel','Ver','Châ','Ar','Lu','Sau','Brie','Tou','Vienne'], p2: ['mont','lieu','court','ville','fort','mar','tours','lac','roche','sac','mur'] },
  german:  { m: ['Konrad','Heinrich','Otto','Lothar','Bruno','Ekkehard','Gerhard','Dietrich','Siegfried','Ludolf','Rudolf','Welf','Hermann','Adalbert'], f: ['Gisela','Kunigunde','Adelheid','Richenza','Hedwig','Irmgard','Gertrud','Sophia','Agnes','Mechthild'],
             p1: ['Rot','Hohen','Wolf','Falken','Eisen','Stein','Linden','Schwarz','Ehren','Mar','Braun','Mühl','Adler','Tann'], p2: ['berg','burg','stein','hausen','au','feld','bach','dorf','eck','heim','furt'] },
  wslavic: { m: ['Bolesław','Mieszko','Władysław','Kazimierz','Bretislav','Vratislav','Spytihněv','Sobiesław','Zbigniew','Bořivoj','Jaromir','Ziemomysł'], f: ['Dobrawa','Świętosława','Judyta','Adelajda','Ludmila','Drahomíra','Rycheza','Mlada'],
             p1: ['Pozn','Krak','Wrocl','Prag','Brn','Gniez','Ołom','Płoc','Sand','Lub','Czer','Olom','Opol'], p2: ['ań','ów','aw','in','ice','no','sk','ec','iec','omir'] },
  eslavic: { m: ['Yaroslav','Vsevolod','Svyatoslav','Iziaslav','Vladimir','Mstislav','Rostislav','Oleg','Gleb','Boris','Igor','Rurik','Davyd','Vseslav'], f: ['Olga','Anastasia','Yelena','Predslava','Malusha','Rogneda','Ingigerd','Zbyslava','Euphrosyne','Sbyslava'],
             p1: ['Kiev','Cher','Smol','Pol','Tur','Rost','Murom','Nov','Pskov','Suzd','Galich','Vlad','Ryaz','Per','Tver'], p2: ['gorod','nigov','ensk','otsk','ov','al','ich','imir','an','eslavl','ets'] },
  sslavic: { m: ['Petar','Konstantin','Mihailo','Bodin','Zvonimir','Krešimir','Časlav','Stefan','Radoslav','Dragomir','Ivan','Samuil'], f: ['Jelena','Milica','Desislava','Kosara','Neda','Ljubica','Vesna','Teodora'],
             p1: ['Ras','Zet','Hum','Bos','Zag','Ochr','Sred','Nis','Bran','Tern','Duk','Kli'], p2: ['ka','a','ina','ovo','ac','ec','ište','grad','ica','ovac'] },
  magyar:  { m: ['Géza','Béla','Andor','Kálmán','Levente','Salamon','Álmos','Koppány','Ottó','Zoltán','Taksony','Gyula'], f: ['Sarolt','Adelhaid','Ilona','Ágota','Emese','Réka','Piroska','Judit'],
             p1: ['Esz','Fej','Szeg','Pécs','Győr','Bihar','Csan','Vesz','Nyit','Bács','Sopr'], p2: ['tergom','ér','ed','vár','ad','prém','a','ony','halom'] },
  italian: { m: ['Guido','Lamberto','Ugo','Bonifacio','Arduino','Ottone','Pandolfo','Landolfo','Ruggero','Sergio','Gisulfo','Matteo','Alberto','Ranieri'], f: ['Matilda','Beatrice','Sichelgaita','Adelasia','Ermengarda','Gaitelgrima','Costanza','Imilia','Berta'],
             p1: ['Fio','Sie','Ve','Luc','Pa','Mo','Ra','Ca','Sa','Te','Spo','Mi','Ber','Tor','Cre'], p2: ['renza','na','rona','ca','via','dena','venna','pua','lerno','rni','leto','lano','gamo','ino','mona'] },
  iberian: { m: ['Sancho','Alfonso','Fernando','García','Ramiro','Bermudo','Ordoño','Gonzalo','Rodrigo','Pedro','Nuño','Íñigo'], f: ['Urraca','Elvira','Sancha','Jimena','Teresa','Mayor','Estefanía','Toda','Berenguela'],
             p1: ['Ast','Gal','Leó','Bur','Nav','Ara','Cal','Sal','Zam','Vall','Sor','Ávi','Tol','Cór'], p2: ['orga','icia','n','gos','arra','gón','ahorra','amanca','ora','adolid','ia','la','edo','doba'] },
  greek:   { m: ['Konstantinos','Ioannes','Michael','Romanos','Nikephoros','Alexios','Isaakios','Basileios','Leon','Andronikos','Theodoros','Manuel','Georgios'], f: ['Theodora','Zoe','Eudokia','Anna','Maria','Irene','Helena','Sophia','Euphrosyne','Theophano'],
             p1: ['Nik','Thes','Atta','Chal','Smyr','Ank','Tra','Ika','Phil','Kor','Lar','Mel','Dyr','Chri','Sin'], p2: ['aia','salonike','leia','kedon','na','yra','pezous','ion','ippopolis','inthos','issa','itene','rachion','ope'] },
  caucasian:{m: ['Bagrat','Giorgi','Davit','Ashot','Gagik','Smbat','Vakhtang','Demetre','Levon','Kyurike'], f: ['Tamar','Rusudan','Mariam','Khosrovanuysh','Katranide','Borena','Gurandukht'],
             p1: ['Kart','Kakh','Tao','Ani','Van','Ere','Shir','Tbil','Kut','Ar','Siun','Lor'], p2: ['li','eti','klarjeti','i','van','isi','aisi','tsakh','iq','ri'] },
  turkic:  { m: ['Kutlug','Bilge','Tugril','Arslan','Kilij','Boncuk','Kara','Tolun','Sengir','Bori','Ilteris','Tonyuk','Altun','Kunchek'], f: ['Ay','Altun','Kutlu','Tolay','Ayşe','Börte','Saltuk','Gülay','Erke','Tamar'],
             p1: ['Sar','Kip','Tar','Ak','Kara','Ot','Bal','Sig','Kum','Ulu','Ertis','Sir','Tal','Bulg'], p2: ['kel','chak','tash','sai','kum','rar','yk','dag','ar','tobe','kent','tau'] },
  arabic:  { m: ['Yusuf','Hasan','Ali','Umar','Khalid','Salim','Tamim','Jafar','Ibrahim','Mahmud','Abbas','Faris','Nasir','Rashid','Zayd'], f: ['Fatima','Aisha','Zaynab','Maryam','Khadija','Ruqayya','Layla','Sitt','Asma','Salma','Hind'],
             p1: ['Dim','Hal','Hims','Ra','Mos','Bas','Kuf','Wa','Ja','Taʾ','Ma','Jid','Ya','Fus','Qus','Asw'], p2: ['ashq','ab','s','qa','ul','ra','a','sit','zira','if','rib','da','mama','tat','an'] },
  berber:  { m: ['Yusuf','Tashfin','Ziri','Buluggin','Hammad','Tamim','Badis','Muʿizz','Ali','Yahya','Masinissa','Idir'], f: ['Zaynab','Tin','Fadila','Lalla','Tagrawt','Dihya','Tiziri','Kenza'],
             p1: ['Tah','Sij','Tle','Fes','Mek','Bej','Kai','Gab','Agh','Tin','Wad','Ouar'], p2: ['ert','ilmasa','mcen','nes','aia','rouan','es','mat','bouktou','gla','dan'] },
  persian: { m: ['Rostam','Bahram','Khosrow','Ardashir','Mardavij','Shapur','Firuz','Daylam','Kaykavus','Qabus','Farrukh','Hormuzd','Ziyar'], f: ['Shirin','Azarmidukht','Banu','Parisa','Roxana','Gordiya','Mahin','Pari','Sitara'],
             p1: ['Ray','Is','Ham','Shi','Ker','Ni','Mer','Bal','Tab','Gor','Yaz','Bukh','Samar','Herat','Ghaz'], p2: ['fahan','adan','raz','man','shapur','v','kh','aristan','gan','d','ara','kand','na'] },
  nubian:  { m: ['Georgios','Moses','Zacharias','Kyriakos','Merkurios','Salomon','Basil','Raphael'], f: ['Martha','Mariam','Kyra','Tessa','Ourpa','Eiko'],
             p1: ['Dong','Soba','Mak','Faras','Kur','Alw','Nob','Ib','Qas'], p2: ['ola','uria','is','ra','a','im','u','ar'] },
  habesha: { m: ['Yekuno','Lalibela','Tatadim','Delna','Mara','Yemrehana','Harbay','Gebre','Anbessa'], f: ['Masqal','Gudit','Tsion','Eleni','Mentewab','Seble'],
             p1: ['Aks','Lal','Ad','Gon','Ham','Tig','Shoa','Gojj','Wol','Bal'], p2: ['um','ibela','ulis','dar','asen','ray','a','am','lo','e'] },
  sahel:   { m: ['Tunka','Kaya','Sundjata','Musa','Dunama','Hume','Bitu','Sumanguru','Kanku'], f: ['Sogolon','Nana','Kadiatou','Fanta','Hawa','Bintu','Kassi'],
             p1: ['Kum','Aw','Gao','Kan','Tak','Sil','Wal','Tek','Dje','Bor','Bor'], p2: ['bi','dagust','em','ata','ur','la','enne','nu'] },
  indic:   { m: ['Rajendra','Bhoja','Jayasimha','Vikrama','Someshvara','Prithvi','Mahipala','Ramapala','Lakshmana','Gangeya','Kirti','Vijaya','Govinda'], f: ['Lilavati','Kundavai','Rambha','Chandralekha','Devala','Padmini','Kumaradevi','Umadevi'],
             p1: ['Ujja','Kan','Dha','Vara','Kali','Gau','Pata','Ma','Tanj','Kanchi','Mal','Ajmer','Gaha','Chan','Vidi'], p2: ['yini','nauj','ra','nasi','nga','da','liputra','thura','avur','puram','wa','pur','dvala','deri','sha'] },
};
const DYN_PREFIX = { frankish: 'de ', iberian: 'de ', italian: 'da ', german: 'von ', norse: '', anglo: '', greek: '', eslavic: '', wslavic: '' };

// ---------------------------------------------------------------- traits
// stats: dip mar stw int lrn ; opp: opposite trait (opinion clash)
const TRAITS = {
  brave:       { name: 'Brave',        icon: '⚔', mar: 2, int: 0, opp: 'craven', desc: '+2 Martial. Fights in the front line.' },
  craven:      { name: 'Craven',       icon: '🐇', mar: -2, int: 2, opp: 'brave', desc: '−2 Martial, +2 Intrigue.' },
  ambitious:   { name: 'Ambitious',    icon: '⬆', dip: 1, mar: 1, stw: 1, int: 1, lrn: 1, opp: 'content', desc: '+1 all skills. Hungry for land; vassals grow suspicious.' },
  content:     { name: 'Content',      icon: '☺', int: -1, lrn: 1, opp: 'ambitious', desc: 'Rarely starts wars. Loyal as a vassal.' },
  just:        { name: 'Just',         icon: '⚖', stw: 2, lrn: 1, int: -2, opp: 'arbitrary', desc: '+2 Stewardship. Vassals approve (+10).' },
  arbitrary:   { name: 'Arbitrary',    icon: '✗', int: 2, stw: -1, opp: 'just', desc: '+2 Intrigue. Vassals disapprove (−10).' },
  generous:    { name: 'Generous',     icon: '❁', dip: 3, opp: 'greedy', desc: '+3 Diplomacy, −10% income.' },
  greedy:      { name: 'Greedy',       icon: '¤', dip: -2, opp: 'generous', desc: '+15% income, −2 Diplomacy.' },
  wrathful:    { name: 'Wrathful',     icon: '☄', mar: 3, dip: -1, int: -1, opp: 'calm', desc: '+3 Martial. Quick to anger.' },
  calm:        { name: 'Calm',         icon: '≈', dip: 1, int: 1, opp: 'wrathful', desc: '+1 Diplomacy, +1 Intrigue.' },
  deceitful:   { name: 'Deceitful',    icon: '◐', int: 4, dip: -2, opp: 'honest', desc: '+4 Intrigue. Schemes come easily.' },
  honest:      { name: 'Honest',       icon: '◯', dip: 2, int: -4, opp: 'deceitful', desc: '+2 Diplomacy, −4 Intrigue.' },
  zealous:     { name: 'Zealous',      icon: '✝', mar: 2, opp: 'cynical', desc: '+2 Martial. Gains extra Piety. Eager for holy wars.' },
  cynical:     { name: 'Cynical',      icon: '?', int: 2, lrn: 2, opp: 'zealous', desc: '+2 Intrigue, +2 Learning, −Piety.' },
  gregarious:  { name: 'Gregarious',   icon: '♫', dip: 2, opp: 'shy', desc: '+2 Diplomacy.' },
  shy:         { name: 'Shy',          icon: '…', dip: -2, int: 1, opp: 'gregarious', desc: '−2 Diplomacy.' },
  diligent:    { name: 'Diligent',     icon: '✎', dip: 2, mar: 2, stw: 2, int: 2, lrn: 2, opp: 'lazy', desc: '+2 all skills.' },
  lazy:        { name: 'Lazy',         icon: 'z', dip: -1, mar: -1, stw: -1, int: -1, lrn: -1, opp: 'diligent', desc: '−1 all skills.' },
  cruel:       { name: 'Cruel',        icon: '☠', int: 2, dip: -2, opp: 'compassionate', desc: '+2 Intrigue. Feared, not loved.' },
  compassionate:{name: 'Compassionate',icon: '♥', dip: 2, int: -2, opp: 'cruel', desc: '+2 Diplomacy.' },
};
const PERSONALITY = Object.keys(TRAITS);
const CONGENITAL = {
  genius:   { name: 'Genius',   icon: '✦', all: 5, desc: '+5 all skills. Inheritable.' },
  quick:    { name: 'Quick',    icon: '✧', all: 2, desc: '+2 all skills. Inheritable.' },
  dull:     { name: 'Dull',     icon: '◌', all: -3, desc: '−3 all skills. Inheritable.' },
  strong:   { name: 'Strong',   icon: '♜', mar: 4, health: 1, desc: '+4 Martial, hardier. Inheritable.' },
  frail:    { name: 'Frail',    icon: '⌇', mar: -2, health: -1, desc: '−2 Martial, sickly. Inheritable.' },
  comely:   { name: 'Comely',   icon: '❀', dip: 3, desc: '+3 Diplomacy. Inheritable.' },
};
const EDUCATIONS = {
  dip: ['Naive Appeaser', 'Adequate Bargainer', 'Charismatic Negotiator', 'Grey Eminence'],
  mar: ['Misguided Warrior', 'Tough Soldier', 'Skilled Tactician', 'Brilliant Strategist'],
  stw: ['Indulgent Wastrel', 'Thrifty Clerk', 'Fortune Builder', 'Midas Touched'],
  int: ['Amateurish Plotter', 'Flamboyant Trickster', 'Intricate Webweaver', 'Elusive Shadow'],
  lrn: ['Conscientious Scribe', 'Insightful Thinker', 'Dedicated Scholar', 'Mastermind Philosopher'],
};
const STAT_NAMES = { dip: 'Diplomacy', mar: 'Martial', stw: 'Stewardship', int: 'Intrigue', lrn: 'Learning' };
const STAT_ICONS = { dip: '☙', mar: '⚔', stw: '⚖', int: '◐', lrn: '✎' };

// ---------------------------------------------------------------- terrain
const TERRAIN = {
  farmland:  { name: 'Farmlands',  dev: 1.35, def: 1.0, glyph: 'field' },
  floodplain:{ name: 'Floodplains',dev: 1.6,  def: 0.9, glyph: 'field' },
  plains:    { name: 'Plains',     dev: 1.0,  def: 1.0, glyph: 'grass' },
  forest:    { name: 'Forest',     dev: 0.8,  def: 1.25,glyph: 'tree' },
  taiga:     { name: 'Taiga',      dev: 0.5,  def: 1.25,glyph: 'pine' },
  hills:     { name: 'Hills',      dev: 0.85, def: 1.35,glyph: 'hill' },
  mountains: { name: 'Mountains',  dev: 0.55, def: 1.8, glyph: 'mount' },
  steppe:    { name: 'Turkic',     dev: 0.6,  def: 0.9, glyph: 'tuft' },
  desert:    { name: 'Desert',     dev: 0.3,  def: 1.1, glyph: 'dune' },
  tundra:    { name: 'Tundra',     dev: 0.25, def: 1.1, glyph: 'tuft' },
  jungle:    { name: 'Jungle',     dev: 0.7,  def: 1.4, glyph: 'palm' },
};
const MOUNTAINS = [ // lat, lon, radius(deg)
  [46.4,8.5,1.7],[46.9,12.5,1.6],[47.3,14.6,1.1],[42.7,0.6,1.2],[47.6,24.5,1.4],[49.2,20.5,1.2],[45.6,24.8,1.0],
  [42.8,44,1.8],[43.3,41.8,1.2],[31.5,-6.5,2.0],[34.0,1.5,1.4],[35.2,6.5,1.0],[33,48,2.4],[30,52,2.0],[37.4,33.5,1.6],[38.2,37.8,1.4],
  [39.5,42.5,2.0],[42.3,21,1.5],[43.6,18.2,1.3],[42.6,13.4,1.0],[63,12.5,2.6],[61.2,8.2,2.0],[68,17,2.4],[35.6,69.5,2.6],
  [29.5,82.5,3.3],[32.4,78,2.6],[28.2,87.5,2.6],[39,73,2.8],[42.3,79.5,2.8],[58,59.5,1.4],[62,59.2,1.6],[65.5,60,1.5],
  [10.5,38.5,2.6],[13.3,38.8,1.4],[36.2,52,1.2],[40.7,38.5,1.4],[40.4,-4.2,1.0],[57.0,-4.8,1.0],[22.5,40.6,2.0],[15,44,1.6],
  [49,87,2.6],[33.8,36,0.7],[44.2,16.8,1.2],[37.2,-3.2,0.9],[42.9,-5.5,1.0],[50.3,13,0.7],[48.0,7.9,0.5],[45.0,6.6,0.9],[38.5,-1.5,0.7],
  [35.5,24,0.4],[39.9,22.3,0.8],[41.4,24.5,0.9],[27,65,2],[28.5,58,1.6],[30.5,67.5,1.6],[34.5,66,2],[23.5,57.6,0.9],[44.8,24.8,0.4],
];
function inBox(lat, lon, la0, la1, lo0, lo1) { return lat >= la0 && lat <= la1 && lon >= lo0 && lon <= lo1; }
function terrainAt(lat, lon) {
  const n = fbm(lon * 0.35, lat * 0.35, 3), n2 = fbm(lon * 1.1 + 40, lat * 1.1 - 20, 2);
  for (const [la, lo, r] of MOUNTAINS) {
    const dla = lat - la, dlo = (lon - lo) * Math.cos(lat * Math.PI / 180);
    const d = Math.sqrt(dla * dla + dlo * dlo) / r;
    if (d < 0.65 + 0.35 * n2) return 'mountains';
    if (d < 1.15 + 0.3 * n2) return 'hills';
  }
  // rivers' floodplains
  if (inBox(lat, lon, 22, 31.6, 30.2, 32.9) && (Math.abs(lon - (31.2 + (lat - 26) * 0.05)) < 1.1 || lat > 30)) return 'floodplain';
  if (inBox(lat, lon, 30, 37.5, 39.5, 48.5) && Math.abs((lon - 39.5) - (37.5 - lat) * 1.2) < 2.2) return 'floodplain';
  if (inBox(lat, lon, 23, 30, 78, 90) && lat > 23 + (lon - 78) * 0.05) return 'farmland';
  if (lat > 67.5) return 'tundra';
  if (lat > 60 && lon > 23) return 'taiga';
  if (lat > 58 && lon > 50) return 'taiga';
  if (lat > 59 && lon > 4 && lon < 23) return n > 0.48 ? 'taiga' : 'forest';
  // deserts
  if (inBox(lat, lon, 13.5, 31.3, -17, 33) && !(lat > 29.5 && lon < 11 && lon > -10)) {
    if (lat < 16.5 + n * 2) return 'steppe';
    if (lat > 30.2 && lon > 9 && lon < 11.5) return 'plains';
    return 'desert';
  }
  if (inBox(lat, lon, 30, 33.3, -10, 9) && n < 0.45) return 'desert';
  if (inBox(lat, lon, 12, 31.5, 34.5, 59)) { if (lat < 15.5 && lon > 42.5 && lon < 46) return 'hills'; if (lon < 36 && lat > 29) return 'plains'; return 'desert'; }
  if (inBox(lat, lon, 29, 35.6, 36.5, 43.5) && lon - 36.5 > (lat - 29) * 0.25 + 1) return 'desert';
  if (inBox(lat, lon, 29, 36, 52, 61.5)) return 'desert';
  if (inBox(lat, lon, 24, 29.5, 68.5, 74)) return 'desert';
  if (inBox(lat, lon, 36.5, 45.5, 53, 66.5)) return n < 0.55 ? 'desert' : 'steppe';
  if (inBox(lat, lon, 36.5, 41.5, 77, 92)) return 'desert';
  if (inBox(lat, lon, 25, 31, 60, 66)) return 'desert';
  // steppe
  if (inBox(lat, lon, 44.2, 52.5, 31, 92) && !(lat > 50.5 && lon < 40)) return n < 0.68 ? 'steppe' : 'plains';
  if (inBox(lat, lon, 40, 45, 45, 53)) return 'steppe';
  if (inBox(lat, lon, 46, 47.8, 19.2, 21.5)) return 'steppe';
  if (inBox(lat, lon, 33, 44, 66, 80)) return n < 0.5 ? 'steppe' : 'hills';
  // sahel / tropics
  if (lat < 13.5 && lon < 32) return n < 0.6 ? 'steppe' : 'plains';
  if (lat < 22 && lon > 72) return n < 0.35 ? 'jungle' : (n < 0.62 ? 'farmland' : 'hills');
  if (lat < 22 && lon > 33 && lon < 52) return n < 0.5 ? 'steppe' : 'hills';
  // temperate
  if (lat > 47 && lat < 60 && lon > -5 && lon < 58) {
    if (n > 0.52) return 'forest';
    if (lat < 51.5 && lon < 12 && n < 0.32) return 'farmland';
    return 'plains';
  }
  if (lat > 42 && lat <= 47 && lon > -5 && lon < 45) {
    if (n > 0.6) return 'forest';
    if (n < 0.35) return 'farmland';
    return 'plains';
  }
  if (lat > 30 && lat <= 42 && lon < 45 && lon > -10) return n > 0.55 ? 'hills' : (n < 0.3 ? 'farmland' : 'plains');
  if (lat > 50 && lon < -5) return n > 0.55 ? 'hills' : 'plains';
  return n > 0.6 ? 'hills' : 'plains';
}

// ---------------------------------------------------------------- map overlays
const RIVERS = [
  [[8.2,48],[10,48.4],[12.1,49],[13.5,48.5],[16.4,48.2],[17.1,48.1],[18.9,47.8],[19.0,47.5],[18.9,46],[19.2,45.3],[20.4,44.8],[22.6,44.6],[24.5,43.7],[26,43.9],[27.9,44.2],[28.2,45.4],[29.7,45.2]],
  [[9.5,47.5],[7.6,47.6],[8.2,49.0],[8.3,50],[7.6,50.4],[7.0,50.9],[6.6,51.6],[5.9,51.9],[4.2,51.9]],
  [[15.5,50.4],[14.3,50.6],[13.7,51.0],[12.2,51.9],[11.6,52.9],[10.0,53.5],[8.9,53.9]],
  [[19.0,49.7],[19.9,50.0],[21.0,50.6],[21.0,52.2],[19.0,52.8],[18.7,53.6],[18.9,54.35]],
  [[17.9,49.8],[17.0,51.1],[15.6,51.9],[14.6,52.6],[14.3,53.5]],
  [[33.0,55.8],[30.3,54.8],[30.4,53],[30.5,51.3],[30.5,50.4],[32.0,49.3],[35.1,48.4],[35.0,47.6],[33.8,46.8],[32.6,46.5]],
  [[38.3,54],[39.2,52],[40.5,50.5],[42.7,49.7],[43.4,48.6],[41.2,47.6],[39.3,47.1]],
  [[33.5,57.2],[36.2,57.0],[38.0,57.6],[40.0,57.6],[44.0,56.3],[48.5,55.8],[49.2,55.0],[48.5,53.2],[50.0,53.2],[47.7,51.5],[46.0,49.5],[45.5,48.5],[47.3,46.7],[48.0,46.2],[47.9,45.7]],
  [[4.0,45.2],[3.9,46.9],[2.4,47.2],[1.9,47.9],[0.7,47.4],[-0.6,47.4],[-2.2,47.3]],
  [[4.7,47.6],[3.9,48.4],[2.4,48.8],[1.2,49.3],[0.2,49.45]],
  [[6.2,46.2],[4.8,45.75],[4.8,44.2],[4.6,43.4]],
  [[7.6,45.0],[9.5,45.1],[11.0,45.0],[12.4,44.95]],
  [[-4.0,43.0],[-1.6,42.2],[0.6,41.2],[0.9,40.7]],
  [[-2.0,40.4],[-4.0,39.9],[-6.4,39.7],[-8.5,39.4],[-9.2,38.7]],
  [[32.6,12.5],[32.5,15.6],[33.9,17.0],[32.5,18.2],[30.5,19.0],[31.4,20.1],[33.0,21.7],[32.9,24.1],[32.6,25.7],[31.8,26.6],[30.9,28.5],[31.25,30.05],[30.9,31.5]],
  [[32.5,15.6],[33.6,13.5],[35.2,11.6],[37.3,11.6]],
  [[38.8,39.3],[38.3,37.5],[38.0,36.5],[40.2,35.4],[41.3,34.4],[43.3,33.0],[44.4,32.0],[46.0,31.0],[47.5,30.9],[48.5,30.0]],
  [[40.2,38.4],[42.0,37.2],[43.1,36.3],[43.5,34.6],[44.4,33.3],[45.9,32.4],[47.0,31.0],[47.5,30.9]],
  [[77.5,35],[74.5,35.7],[72.3,34.0],[71.5,32.0],[70.8,29.5],[68.6,26.7],[67.9,24.8]],
  [[78.2,30.0],[78.1,28.0],[80.3,26.6],[82.9,25.3],[85.1,25.6],[87.9,24.8],[88.8,22.4]],
  [[73.5,37.2],[69.9,37.1],[67.0,37.3],[64.4,39.0],[61.5,41.4],[60.0,43.5]],
  [[71.5,41],[69.0,41.0],[66.5,43.7],[63.5,45.0],[61.3,46.2]],
  [[32.8,56.8],[30.3,55.9],[27.1,55.6],[25.8,56.4],[24.1,57.0]],
  [[46.5,60.8],[44.0,62.3],[42.0,63.6],[40.6,64.6]],
  [[59.4,54.3],[58.6,51.8],[55.0,51.7],[51.4,51.2],[51.9,47.1]],
  [[23.0,49.4],[25.5,48.7],[28.6,47.5],[29.6,46.6],[30.2,46.3]],
  [[-1.9,51.7],[-1,51.5],[0.0,51.5],[0.7,51.5]],
  [[53.5,58.0],[56.2,58.0],[55.0,56.1],[51.6,55.6],[49.2,55.0]],
  [[0.5,44.5],[-0.6,44.85],[-1.1,45.3]],
  [[-4.0,37.9],[-5.0,37.6],[-6.0,37.4],[-6.3,36.8]],
  [[36.5,37.3],[37.3,36.3],[35.9,36.0]],
  [[72.8,22.4],[75,22.8],[78,23]],
];
const SEA_LABELS = [ // text, lat, lon, size(deg), rotation(deg)
  ['OCEANUS ATLANTICUS', 41, -27, 1.5, -78],
  ['MARE INTERNUM', 34.4, 18.5, 0.95, 0],
  ['MARE BALTICUM', 57.4, 19.2, 0.6, -55],
  ['PONTUS EUXINUS', 43.0, 34.5, 0.7, 0],
  ['MARE CASPIUM', 42, 50.8, 0.55, -70],
  ['MARE RUBRUM', 20.2, 38.6, 0.6, -58],
  ['SINUS PERSICUS', 27.2, 51.1, 0.5, -35],
  ['MARE ARABICUM', 15.0, 63, 1.2, 0],
  ['OCEANUS INDICUS', 3, 72, 1.5, 0],
  ['MARE GERMANICUM', 56.3, 3.1, 0.6, -80],
  ['OCEANUS SEPTENTRIONALIS', 73.5, 22, 1.2, 0],
  ['SINUS GANGETICUS', 15, 88, 0.8, 0],
  ['MARE ALBUM', 66, 39.5, 0.4, 0],
];

// ---------------------------------------------------------------- realm colours (muted inks)
const REALM_COLORS = ['#c9574a','#d9b44a','#8a9a5b','#a0614f','#c77d8e','#5e8fa1','#8c6fa6','#d58a4c','#6f9a73','#b5a04e','#9d5b6e','#4f7f8f',
  '#c3684f','#7a8a4a','#b07aa0','#d4a05f','#6a7fae','#a3794a','#8fae6a','#c05a6a','#5a9a8a','#b8864a','#7e6a9e','#c4925a','#9a5a4a','#6a9aa8',
  '#a6a65a','#cf6f5f','#8a5a8a','#5f8f5f','#d1b070','#7a5040','#4a7aa8','#b0607a','#8aa04a','#a07050'];

// ---------------------------------------------------------------- tiers
const TIERS = [
  { key: 'county',  name: 'County',  ruler: ['Count', 'Countess'],   min: 1,  prestige: 0.5 },
  { key: 'duchy',   name: 'Duchy',   ruler: ['Duke', 'Duchess'],     min: 4,  prestige: 1.0, cost: { gold: 150, prestige: 200 } },
  { key: 'kingdom', name: 'Kingdom', ruler: ['King', 'Queen'],       min: 12, prestige: 2.0, cost: { gold: 400, prestige: 600 } },
  { key: 'empire',  name: 'Empire',  ruler: ['Emperor', 'Empress'],  min: 45, prestige: 3.5, cost: { gold: 900, prestige: 1500 } },
];
