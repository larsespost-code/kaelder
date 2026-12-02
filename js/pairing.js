/* Lars' vine — mad og vin uden AI.
   Hver vin får en skønnet smagsprofil ud fra vintype, drue, region og navn (1–5 på hver akse).
   En ret beskrives på madens akser, og vinene scores efter klassiske parringsprincipper.
   Profilerne er skøn over stilen, ikke beskrivelser af den enkelte flaske. */
'use strict';

const PAIR = window.PAIR = {};

/* ---------------------------------------------------------------- vinens profil */
/* B fylde · Ac syre · T tannin · S sødme · I aromatisk intensitet · O fad/oxidation · bub bobler */
const BASE = {
  'Mousserende': { B: 2, Ac: 4.5, T: 1, S: 1.2, I: 2.5, O: 1.5, bub: 1 },
  'Hvid': { B: 2.6, Ac: 3.5, T: 1, S: 1, I: 3, O: 1.5 },
  'Hvid, off-dry': { B: 2.6, Ac: 4, T: 1, S: 3, I: 4, O: 1 },
  'Orange': { B: 3.4, Ac: 3.2, T: 2.8, S: 1, I: 4, O: 2.5 },
  'Rosé': { B: 2.2, Ac: 3.5, T: 1.4, S: 1.4, I: 2.6, O: 1 },
  'Rød': { B: 3.4, Ac: 3.2, T: 3.3, S: 1, I: 3.4, O: 2 },
  'Sød': { B: 4, Ac: 4, T: 1, S: 5, I: 5, O: 2 },
  'Hedvin': { B: 4.5, Ac: 2.6, T: 1.5, S: 4, I: 5, O: 4 },
  'Øvrige': { B: 3, Ac: 3, T: 2, S: 1.5, I: 3, O: 2 }
};
/* justeringer pr. drue (MasterVarietal) */
const GRAPE = {
  'Chardonnay': { B: 0.6, O: 0.8 }, 'Riesling': { Ac: 1.3, B: -0.5, I: 1 }, 'Savagnin': { Ac: 1, O: 1.8, I: 1, B: 0.4 },
  'Chenin Blanc': { Ac: 1, B: 0.4, I: 0.5 }, 'Sauvignon Blanc': { Ac: 1, I: 1, B: -0.4 }, 'Pinot Blanc': { Ac: -0.2, B: 0.2 },
  'Aligoté': { Ac: 1.2, B: -0.6 }, 'Pinot Gris': { B: 1, Ac: -0.5, S: 0.4, I: 0.5 }, 'Gewürztraminer': { I: 2, Ac: -1, B: 1, S: 0.6 },
  'Grüner Veltliner': { Ac: 0.6, I: 0.4 }, 'Albariño': { Ac: 1, I: 0.5 }, 'Macabeo': { Ac: 0.2 }, 'Xarello': { Ac: 0.4 },
  'White Rhone Blend': { B: 1, Ac: -0.6, I: 0.5 }, 'Sémillon-Sauvignon Blanc Blend': { B: 0.6, O: 0.6 },
  'Pinot Noir': { T: -1.4, B: -0.8, Ac: 0.9, I: 0.3 }, 'Trousseau': { T: -1.2, B: -1, Ac: 0.6 }, 'Poulsard': { T: -2, B: -1.6, Ac: 0.6 },
  'Gamay': { T: -1.4, B: -1, Ac: 0.6 }, 'Pinot Meunier': {}, 'Cinsault': { T: -1, B: -1 },
  'Nebbiolo': { T: 1.6, Ac: 1.4, I: 1, B: 0.3 }, 'Sangiovese': { Ac: 1, T: 0.5 }, 'Nerello Mascalese': { Ac: 0.8, T: 0.4, B: -0.4 },
  'Syrah': { B: 0.9, T: 0.5, I: 1 }, 'Grenache': { B: 0.6, T: -0.5, Ac: -0.5, I: 0.4 }, 'Carignan': { B: 0.5, Ac: 0.3 },
  'Red Rhone Blend': { B: 0.9, T: 0.2, I: 0.6 }, 'Red Bordeaux Blend': { B: 1, T: 1, O: 1 }, 'Cabernet Sauvignon': { B: 1.1, T: 1.2, O: 1 },
  'Cabernet Franc': { T: 0.3, Ac: 0.5, B: -0.2 }, 'Merlot': { B: 0.6, T: -0.2 }, 'Tempranillo': { O: 1, T: 0.3 }, 'Malbec': { B: 1, T: 0.6 },
  'Zinfandel': { B: 1.2, T: 0.2, S: 0.4 }, 'Red Blend': { B: 0.5 }
};
const clamp = function (v) { return Math.max(1, Math.min(5, v)); };
const has = function (s, re) { return re.test(s); };

PAIR.profile = function (w) {
  if (w._pp) return w._pp;
  const p = Object.assign({ bub: 0 }, BASE[w.cls] || BASE['Øvrige']);
  const g = GRAPE[w.master] || {};
  Object.keys(g).forEach(function (k) { p[k] += g[k]; });
  const name = K.fold([w.name, w.designation, w.appellation, w.subregion, w.regionDa, w.region].join(' '));
  const tags = [];
  // stil ud fra navn og område
  if (has(name, /vin jaune|chateau.chalon/)) { p.O = 5; p.Ac = 4.8; p.B = 4; p.I = 5; tags.push('Vin Jaune'); }
  else if (w.master === 'Savagnin' && has(name, /ouill|topped|floral|fleur de savagnin|naturé|nature\b/)) { p.O = 1.5; tags.push('ouillé'); }
  else if (has(name, /sous voile|tradition/) && /jura/.test(K.fold(w.region || ''))) { p.O = Math.max(p.O, 4.2); tags.push('oxidativ'); }
  if (has(name, /chablis/)) { p.Ac += 0.8; p.O -= 0.8; p.B -= 0.4; }
  if (has(name, /mosel|saar|ruwer|nahe/)) p.B -= 0.3;
  if (has(name, /trocken|grosses gewachs|\bgg\b|feinherb/)) p.S = has(name, /feinherb/) ? 2.2 : 1;
  else if (has(name, /auslese|beerenauslese|eiswein/)) p.S = 4.5;
  else if (has(name, /spatlese/)) p.S = Math.max(p.S, 3.2);
  else if (has(name, /kabinett/)) p.S = Math.max(p.S, 2.6);
  if (has(name, /demi.sec|moelleux|doux/)) p.S = Math.max(p.S, 3.5);
  if (has(name, /amarone/)) { p.B = 5; p.T = 4; p.I = 5; p.S = 1.6; }
  if (has(name, /barolo|barbaresco/)) { p.T = Math.max(p.T, 4.6); p.Ac = Math.max(p.Ac, 4.4); }
  if (has(name, /fino|manzanilla/)) { p.B = 2; p.S = 1; p.Ac = 3.2; p.O = 4.5; tags.push('salt'); }
  if (has(name, /\bport\b|porto/)) { p.S = 5; p.T = 3; p.B = 5; }
  if (has(name, /grand cru|1er cru|premier cru|riserva|reserva/) && w.cls === 'Rød') { p.B += 0.3; p.I += 0.3; }
  if (p.bub && has(name, /brut nature|zero|non dose|extra brut/)) p.S = 1;
  // modenhed: ældre rødvin har blødere tannin og mere aroma
  const age = w.nv ? 0 : new Date().getFullYear() - w.vintage;
  if (w.cls === 'Rød' && age >= 10) { p.T -= 1; p.I += 0.4; tags.push('moden'); } else if (w.cls === 'Rød' && age >= 6) p.T -= 0.4;
  ['B', 'Ac', 'T', 'S', 'I', 'O'].forEach(function (k) { p[k] = clamp(p[k]); });
  p.tags = tags;
  w._pp = p; return p;
};

/* ---------------------------------------------------------------- retten */
/* W tyngde · F fedme · Ac syre · S sødme · H chili · U umami · Sa salt · E jordet/svampe · Sm røg · P protein */
PAIR.MAINS = [
  ['fisk', 'Hvid fisk', { W: 1.6, F: 1.4, P: 2, fish: 1 }],
  ['fedfisk', 'Laks / tun', { W: 2.6, F: 3, P: 3, fish: 1 }],
  ['skaldyr', 'Skaldyr', { W: 1.6, F: 1.6, Sa: 2, P: 2, fish: 1 }],
  ['fjerkrae', 'Fjerkræ', { W: 2.6, F: 2, P: 3 }],
  ['svin', 'Svin', { W: 3, F: 3, P: 3 }],
  ['okse', 'Okse', { W: 4.4, F: 3.8, P: 5 }],
  ['lam', 'Lam', { W: 4, F: 4, P: 4.5 }],
  ['vildt', 'Vildt', { W: 4.4, F: 2.4, P: 5, E: 2.5 }],
  ['svampe', 'Svampe', { W: 2.8, F: 1.5, U: 3.5, E: 4.5 }],
  ['groent', 'Grønt / vegetar', { W: 1.8, F: 1.2, E: 1 }],
  ['pasta', 'Pasta / risotto', { W: 2.8, F: 2.5, P: 1 }],
  ['ost', 'Ost', { W: 3.5, F: 4, Sa: 3.5, U: 3, P: 3 }],
  ['dessert', 'Dessert', { W: 3, F: 2.5, S: 4.5 }]
];
PAIR.PREP = [
  ['raa', 'Rå', { W: -0.8, raw: 1 }], ['damp', 'Dampet / pocheret', { W: -0.4 }], ['stegt', 'Stegt', { W: 0.4, F: 0.4 }],
  ['grill', 'Grillet', { W: 0.8, Sm: 1.5 }], ['braiseret', 'Braiseret / langtid', { W: 0.9, U: 1 }], ['roeget', 'Røget', { W: 0.6, Sm: 3.5, Sa: 1 }],
  ['fritteret', 'Friteret', { F: 2, Sa: 1, fried: 1 }], ['ovn', 'Ovnbagt', { W: 0.4 }]
];
PAIR.FLAVORS = [
  ['smoer', 'Smør / fløde', { F: 1.6, W: 0.5 }], ['citrus', 'Citrus / syrligt', { Ac: 2.5 }], ['tomat', 'Tomat', { Ac: 1.6, U: 1 }],
  ['chili', 'Chili / stærkt', { H: 3 }], ['krydret', 'Krydret (karry, spidskommen)', { H: 1, I: 1.5 }], ['soedt', 'Sødt / frugt', { S: 2 }],
  ['umami', 'Soja / umami', { U: 2.5, Sa: 1.5 }], ['urter', 'Krydderurter / grønt', { herb: 2 }], ['salt', 'Salt (bacon, oliven)', { Sa: 2.5 }],
  ['jord', 'Trøffel / svampe', { E: 3, U: 1 }], ['roedvinssauce', 'Rødvinssauce / jus', { W: 1, U: 1, red: 1 }], ['nodder', 'Nødder / brunet smør', { E: 1.5, nut: 2 }]
];
/* hurtigvalg sætter alle valg på én gang */
PAIR.PRESETS = [
  ['Ceviche', 'fisk', 'raa', ['citrus', 'urter']], ['Sushi', 'fisk', 'raa', ['umami']], ['Stegt kylling med svampe', 'fjerkrae', 'stegt', ['jord', 'smoer']],
  ['Pizza', 'pasta', 'ovn', ['tomat', 'salt']], ['Indisk karry', 'fjerkrae', 'braiseret', ['krydret', 'chili', 'smoer']], ['Thai', 'fjerkrae', 'stegt', ['chili', 'citrus', 'urter', 'soedt']],
  ['Oksesteg', 'okse', 'ovn', ['roedvinssauce']], ['Grillet bøf', 'okse', 'grill', []], ['Lammekølle', 'lam', 'ovn', ['urter']],
  ['Moules frites', 'skaldyr', 'damp', ['smoer', 'salt']], ['Laks', 'fedfisk', 'stegt', ['citrus']], ['Ostebord', 'ost', '', ['salt', 'nodder']],
  ['Svampe-risotto', 'svampe', 'stegt', ['jord', 'smoer']], ['Vildt med jus', 'vildt', 'stegt', ['roedvinssauce', 'jord']], ['Chokoladedessert', 'dessert', '', ['soedt']]
];

PAIR.dish = function (main, prep, flavors) {
  const d = { W: 2.5, F: 2, Ac: 1, S: 1, H: 0, U: 0, Sa: 1, E: 0, Sm: 0, P: 2, I: 0, fish: 0, raw: 0, herb: 0, red: 0, nut: 0, fried: 0 };
  const m = (PAIR.MAINS.find(function (x) { return x[0] === main; }) || [])[2];
  if (m) Object.keys(m).forEach(function (k) { d[k] = m[k]; });
  const pr = (PAIR.PREP.find(function (x) { return x[0] === prep; }) || [])[2];
  if (pr) Object.keys(pr).forEach(function (k) { d[k] = (d[k] || 0) + pr[k]; });
  (flavors || []).forEach(function (f) { const o = (PAIR.FLAVORS.find(function (x) { return x[0] === f; }) || [])[2]; if (o) Object.keys(o).forEach(function (k) { d[k] = (d[k] || 0) + o[k]; }); });
  ['W', 'F', 'Ac', 'S', 'H', 'U', 'Sa', 'E', 'Sm', 'P'].forEach(function (k) { d[k] = Math.max(0, Math.min(5, d[k])); });
  d.W = Math.max(1, d.W);
  d.main = main;
  return d;
};

/* ---------------------------------------------------------------- hvad vi leder efter (tekst) */
PAIR.target = function (d) {
  const out = [];
  out.push(d.W <= 2 ? 'let fylde' : d.W <= 3.2 ? 'middel fylde' : 'fyldig');
  if (d.Ac >= 2.5 || d.F >= 3.5 || d.Sa >= 3) out.push('høj syre');
  if (d.H >= 2 || d.fish || d.U >= 3) out.push('lav tannin');
  else if (d.P >= 4 && d.F >= 3) out.push('gerne tannin');
  if (d.H >= 3) out.push('gerne lidt restsødme');
  if (d.S >= 3) out.push('sødere end retten');
  if (d.Sa >= 3 || (d.F >= 3.5 && d.W <= 3)) out.push('bobler er et godt bud');
  if (d.E >= 3) out.push('gerne jordet, moden eller nøddeagtig stil');
  return out;
};

/* ---------------------------------------------------------------- score og begrundelser */
PAIR.score = function (w, d) {
  const p = PAIR.profile(w);
  let s = 62; const why = [], warn = [];
  const main = d.main || '';
  const plus = function (v, txt) { s += v; if (txt && v >= 4) why.push([v, txt]); };
  const minus = function (v, txt) { s -= v; if (txt && v >= 6) warn.push([v, txt]); };
  // fylde mod tyngde
  const dw = p.B - d.W, wf = d.H >= 2.5 ? 0.5 : 1; // ved stærk mad betyder fylde mindre end sødme og tannin
  if (Math.abs(dw) <= 0.6) plus(6, d.W <= 2 ? 'Let vin til en let ret' : d.W >= 3.8 ? 'Fyldig nok til en kraftig ret' : 'Fylden passer til retten');
  else { const pen = Math.abs(dw) * 9 * wf; s -= pen; if (Math.abs(dw) > 1.1 && pen >= 6) warn.push([pen, dw > 0 ? 'For kraftig til retten' : 'For let til retten']); }
  // syre
  if (d.Ac >= 2) { if (p.Ac >= d.Ac + 1.5) plus(6 + (p.Ac - 3) * 2, 'Høj syre matcher det syrlige'); else if (p.Ac < d.Ac + 1) minus((d.Ac + 1 - p.Ac) * 9, 'For lidt syre til det syrlige'); }
  if (d.F >= 3 && p.Ac >= 4) plus(4 + d.F, 'Syren skærer gennem fedmen');
  // tannin
  if (p.T >= 2.5) {
    const t = p.T - 2;
    if (d.H >= 1.5) minus(t * d.H * 2.6, 'Tannin og chili forstærker hinanden');
    if (d.fish) minus(t * (d.raw ? 9 : 6), 'Tannin bliver metallisk mod fisk');
    if (d.U >= 3) minus(t * 3, 'Tannin bliver bitter mod umami');
    if (d.P >= 4 && d.F >= 3) plus(t * 4.5, 'Tanninen bindes af fedt og protein');
    if (p.T >= 4 && d.P < 4) minus((p.T - 3) * 8, 'Tanninen er for kraftig til retten');
  } else if (d.H >= 2) plus(5, 'Ingen tannin, godt til chili');
  // sødme
  if (d.S >= 2.5) { if (p.S >= d.S) plus(8 + (p.S - d.S) * 2, 'Sødere end retten, så den ikke virker sur'); else minus((d.S - p.S) * 11, 'Mindre sød end retten og virker sur'); }
  // let restsødme (off-dry) er bedst mod chili; dessertsød vin er for meget til en salt ret
  if (d.H >= 2.5 && p.S >= 1.8 && p.S <= 3.6) plus(Math.min(12, (p.S - 1) * d.H * 1.3), 'Let restsødme dæmper chilien');
  if (d.S < 2.5 && p.S >= 4) { if (main === 'ost' && d.Sa >= 3) minus(4); else minus(22 + (p.S - 4) * 6, 'For sød til en salt ret'); }
  if (d.S < 2.5 && p.S >= 3.2 && p.S < 4 && d.H < 2.5) minus(8, 'Restsødmen passer bedre til krydret mad');
  if (d.H >= 2.5 && p.B >= 4) minus(6, 'Høj fylde og alkohol forstærker chili');
  // salt og fedme mod bobler
  if (p.bub) { if (d.Sa >= 2.5) plus(6 + d.Sa, 'Bobler og syre elsker salt'); if (d.F >= 3) plus(5, 'Boblerne renser ganen for fedme'); if (d.fried) plus(4); }
  if (d.Sa >= 3 && p.S >= 4) plus(8, 'Sødt og salt er en klassiker');
  // jordet, røg, umami
  if (d.E >= 2.5 && (p.O >= 3.5 || p.tags.indexOf('moden') >= 0)) plus(6 + d.E, p.O >= 3.5 ? 'Oxidativ, nøddeagtig stil passer til svampe og ost' : 'Moden vin med jordede toner');
  if (d.E >= 2.5 && (w.master === 'Pinot Noir' || w.master === 'Nebbiolo' || w.master === 'Trousseau')) plus(6, w.master + ' og svampe er en klassiker');
  if (d.nut && p.O >= 3.5) plus(6, 'Nødder og oxidativ stil går op i en højere enhed');
  if (d.raw && p.O >= 3.5) minus(8, 'Fad eller oxidation dominerer rå råvarer');
  if (d.Sm >= 2.5 && p.I >= 3.5 && p.T <= 3.5) plus(4, 'Aromatisk nok til røgen');
  if (d.herb && (w.master === 'Sauvignon Blanc' || w.master === 'Grüner Veltliner' || w.master === 'Riesling')) plus(5, 'Grønne, friske toner møder krydderurterne');
  if (d.red && w.cls === 'Rød') plus(5, 'Rødvin til rødvinssauce');
  // dessert
  if (d.S >= 4 && p.S < 3) minus(15, 'Tør vin til dessert virker sur');
  // ost
  if (d.Sa >= 3 && d.F >= 3.5 && w.master === 'Savagnin') plus(8, 'Savagnin og ost (fx Comté) er en Jura-klassiker');
  // klassiske kombinationer
  const CL = { fisk: ['Chardonnay', 'Chenin Blanc', 'Riesling', 'Aligoté', 'Sauvignon Blanc', 'Champagne Blend'], skaldyr: ['Chardonnay', 'Chenin Blanc', 'Champagne Blend', 'Aligoté', 'Riesling'], fedfisk: ['Chardonnay', 'Pinot Noir', 'Riesling', 'Champagne Blend'],
    fjerkrae: ['Chardonnay', 'Pinot Noir', 'Savagnin', 'Trousseau', 'Chenin Blanc', 'Gamay'], svin: ['Riesling', 'Pinot Noir', 'Gamay', 'Chenin Blanc', 'Trousseau'], okse: ['Red Bordeaux Blend', 'Cabernet Sauvignon', 'Nebbiolo', 'Syrah', 'Red Rhone Blend', 'Tempranillo'],
    lam: ['Syrah', 'Red Rhone Blend', 'Red Bordeaux Blend', 'Nebbiolo', 'Tempranillo', 'Grenache'], vildt: ['Pinot Noir', 'Nebbiolo', 'Syrah', 'Red Rhone Blend'], svampe: ['Pinot Noir', 'Nebbiolo', 'Savagnin', 'Trousseau', 'Chardonnay'],
    pasta: ['Sangiovese', 'Nebbiolo', 'Chardonnay', 'Nerello Mascalese'], ost: ['Savagnin', 'Champagne Blend', 'Chardonnay', 'Chenin Blanc'], groent: ['Sauvignon Blanc', 'Grüner Veltliner', 'Chenin Blanc', 'Riesling', 'Pinot Blanc'] };
  const MN = { fisk: 'fisk', skaldyr: 'skaldyr', fedfisk: 'laks og tun', fjerkrae: 'fjerkræ', svin: 'svin', okse: 'okse', lam: 'lam', vildt: 'vildt', svampe: 'svampe', pasta: 'pasta', ost: 'ost', groent: 'grønt' };
  if (d.H >= 2.5 && ['Riesling', 'Gewürztraminer', 'Chenin Blanc', 'Pinot Gris', 'Grüner Veltliner'].indexOf(w.master) >= 0 && p.T < 2) plus(6, w.master + ' er et klassisk valg til krydret mad');
  if (CL[main] && CL[main].indexOf(w.master) >= 0) plus(7, (w.master === 'Champagne Blend' ? 'Champagne' : w.master) + ' er et klassisk valg til ' + MN[main]);
  s = Math.max(0, Math.min(100, s));
  why.sort(function (a, b) { return b[0] - a[0]; }); warn.sort(function (a, b) { return b[0] - a[0]; });
  return { s: Math.round(s), why: why.slice(0, 3).map(function (x) { return x[1]; }), warn: warn.slice(0, 2).map(function (x) { return x[1]; }), p: p };
};
PAIR.label = function (s) { return s >= 86 ? 'Klassiker' : s >= 74 ? 'Godt match' : s >= 60 ? 'Kan fungere' : 'Svagt'; };
