/* Min kælder — siderne. Hver side returnerer HTML ud fra det aktuelle filterudsnit (A.view). */
'use strict';

const P = window.P = {};
const e = K.esc;
const ui = function (k, d) { return A.ui[k] === undefined ? d : A.ui[k]; };
const panel = function (title, body, opts) {
  opts = opts || {};
  return '<section class="panel' + (opts.cls ? ' ' + opts.cls : '') + '"' + (opts.id ? ' id="' + opts.id + '"' : '') + '><div class="ph"><h3>' + title + '</h3>' + (opts.tools || '') + (opts.def ? '<div class="def">' + opts.def + '</div>' : '') + '</div>' + body + '</section>';
};
const head = function (title, sub, tools, crumb) {
  return '<header class="page-head"><div>' + (crumb ? '<div class="crumb">' + crumb + '</div>' : '') + '<h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (tools ? '<div class="toolbar" style="margin:0">' + tools + '</div>' : '') + '</header>';
};
const filterNote = function () {
  const n = K.activeFilterCount();
  return n ? 'Viser ' + K.n0(K.sum(A.view)) + ' af ' + K.n0(K.sum(A.all)) + ' flasker efter ' + n + ' aktive filtre.' : 'Hele samlingen.';
};
const noData = function () {
  return '<div class="empty"><h2>Ingen flasker i udsnittet</h2><p>' + (A.all.length ? 'De aktive filtre udelukker alle flasker. <button class="link" data-unf="#all">Nulstil filtrene</button>.' : 'Der er endnu ikke indlæst data. Gå til <a href="#data" data-nav="data">Data & synk</a> for at hente din CellarTracker-eksport.') + '</p></div>';
};
const notice = function () {
  let h = '';
  if (A.notice) h += '<div class="note warn" style="margin-bottom:16px">' + e(A.notice) + '</div>';
  if (A.src.mode === 'demo' && A.route.page === 'overblik') h += '<div class="note" style="margin-bottom:16px">Forhåndsvisning med din eksport fra CellarTracker (' + K.date(A.src.imported) + '). Automatisk opdatering sættes op under <a href="#data" data-nav="data">Data & synk</a>.</div>';
  return h;
};
const pctOf = function (a, b) { return b ? a / b : 0; };

/* ================================================================ OVERBLIK */

P.overblik = function () {
  const it = A.view;
  if (!it.length) return head('Overblik') + notice() + noData();
  const s = K.stats(it), all = K.stats(A.all);
  const m = ui('ov_m', 'bottles');
  let h = head('Overblik', filterNote(), '<button class="btn" data-nav="vinkort">Vinkort</button>') + notice();
  h += U.kpis([
    { v: K.n0(s.bottles), l: 'Flasker', reg: U.reg(it, 'Alle flasker', 'producer') },
    { v: K.n0(s.wines), l: 'Unikke vine', s: K.n0(s.cuvees) + ' cuvéer på tværs af årgange', reg: U.reg(it, 'Alle vine', 'producer'), tip: 'En vin er én vin i én årgang. Cuvéer samler samme vin på tværs af årgange.' }
  ].concat(P.yearTiles()));
  h += '<div class="section" style="margin-top:14px">' + panel('Vintype', U.stack(it, 'cls'), { def: 'Mousserende og hedvin tælles kun her, ikke også som hvid eller rosé. Klik for at åbne en profil.' }) + '</div>';
  h += '<div class="grid g3 section" style="margin-top:18px">' +
    panel('Regioner', U.bars(it, 'region', { measure: m, top: 10 }), { tools: U.measureSeg('ov_m', m) }) +
    panel('Druer', U.bars(it, 'grape', { measure: m, top: 10 }), { def: 'Blends tælles som deres blendkategori.' }) +
    panel('Producenter', U.bars(it, 'producer', { measure: m, top: 10 })) + '</div>';
  h += '<div class="section">' + panel('Årgange', U.vintages(it), { def: 'Antal flasker pr. årgang. NV står for sig. Årgang er ikke købsår og siger intet om modenhed.' }) + '</div>';
  h += '<div class="section"><h2>Observationer</h2>' + P.facts(it) + '</div>';
  if (A.db.hasConsumed) {
    const dl = P.drunkList().slice(0, 10);
    if (dl.length) h += '<div class="section">' + panel('Senest drukket', '<div class="tw"><table class="dv sl"><tbody>' + dl.map(function (c) { const w = c.w;
      return '<tr class="click" data-wine="' + e(w.id) + '"><td><b>' + e(w.producerRaw) + '</b> ' + e(w.label) + ' ' + (w.nv ? 'NV' : w.vintage) +
        '<div class="faint" style="font-size:.8rem">' + e([w.regionDa, w.master !== K.UNKNOWN ? w.master : '', w.cls].filter(Boolean).join(' · ')) + '</div></td>' +
        '<td class="r num faint" style="white-space:nowrap;vertical-align:top">' + (c.date.getFullYear() === new Date().getFullYear() ? K.date(c.date).replace(/ \d{4}$/, '') : K.date(c.date)) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div style="margin-top:10px"><button class="link" data-act="go-drukket">Se alle drukne vine ›</button></div>') + '</div>';
  }
  return h;
};

/* »I år«: købt og drukket indtil nu, sammenlignet med samme tid sidste år */
P.yearTiles = function () {
  const db = A.db; if (!db.hasPurchases) return [];
  const ef = K.eventFilter(K.filters), now = new Date(), y = now.getFullYear();
  const until = function (d, yy) { const c = new Date(d); c.setFullYear(y); return d.getFullYear() === yy && c <= now; };
  const q = function (l) { return l.reduce(function (a, x) { return a + x.qty; }, 0); };
  const pur = db.purchases.filter(ef).filter(function (p) { return !isRest(p); });
  const pY = pur.filter(function (p) { return until(p.date, y); }), pL = pur.filter(function (p) { return until(p.date, y - 1); });
  const cmp = function (a, b) { return b ? (a >= b ? '+' : '') + K.n0(a - b) + ' mod samme tid sidste år' : ''; };
  const out = [{ v: K.n0(q(pY)), l: 'Købt i år', s: cmp(q(pY), q(pL)), reg: U.reg(pY.map(evItem), 'Købt i ' + y, 'producer') }];
  if (db.hasConsumed) {
    const con = db.consumed.filter(ef).filter(function (c) { return c.drunk; });
    const cY = con.filter(function (c) { return until(c.date, y); }), cL = con.filter(function (c) { return until(c.date, y - 1); });
    out.push({ v: K.n0(q(cY)), l: 'Drukket i år', s: cmp(q(cY), q(cL)), reg: U.reg(cY.map(evItem), 'Drukket i ' + y, 'producer') });
  }
  return out;
};
P.facts = function (it) {
  const s = K.stats(it); const out = [];
  const c = K.rank(it, 'country')[0]; if (c) out.push({ b: K.pct(c.v / s.bottles), t: 'af flaskerne er fra ' + c.name + ' (' + K.n0(c.v) + ' fl.)', act: U.act('country', c.key, c.items) });
  const r = K.rank(it, 'region');
  if (r.length > 1) { const two = r[0].items.concat(r[1].items); out.push({ b: K.pct((r[0].v + r[1].v) / s.bottles), t: r[0].name + ' og ' + r[1].name + ' tilsammen (' + K.n0(r[0].v + r[1].v) + ' fl.)', reg: U.reg(two, r[0].name + ' + ' + r[1].name) }); }
  const g = K.rank(it, 'grape')[0]; if (g) out.push({ b: K.pct(g.v / s.bottles), t: g.name + ' – største drue (' + K.n0(g.v) + ' fl.)', act: U.act('grape', g.key, g.items) });
  const per = Array.from(K.group(it, function (i) { return i.w.id; }).values());
  const single = per.filter(function (x) { return K.sum(x) === 1; });
  out.push({ b: K.n0(single.length) + ' af ' + K.n0(per.length), t: 'vinposter har kun én flaske (' + K.pct(single.length / (per.length || 1)) + ')', reg: U.reg([].concat.apply([], single), 'Vine med kun én flaske') });
  const p = K.rank(it, 'producer')[0]; if (p) out.push({ b: p.name, t: 'yndlingsproducent: ' + K.n0(p.v) + ' fl. (' + K.pct(p.v / s.bottles) + ') og ' + K.money(K.value(p.items)), act: U.act('producer', p.key, p.items) });
  const d = K.diversity(it, 'region'); const rn = d.rank.slice(0, d.c50).map(function (x) { return x.name; }); out.push({ b: d.c50 + ' af ' + d.n + ' regioner', t: (rn.length > 1 ? rn.slice(0, -1).join(', ') + ' og ' + rn[rn.length - 1] : rn[0]) + ' rummer tilsammen halvdelen af flaskerne', reg: U.reg([].concat.apply([], d.rank.slice(0, d.c50).map(function (x) { return x.items; })), 'Regioner der dækker 50 %') });
  const pv = K.rank(it, 'producer', 'value')[0]; if (pv && pv.key !== (p && p.key)) out.push({ b: K.money(pv.v), t: 'bundet hos ' + pv.name + ', den producent med højest registreret værdi', act: U.act('producer', pv.key, pv.items) });
  const top = it.filter(function (i) { return i.price > 0; }).sort(function (a, b) { return b.price - a.price; })[0];
  if (top) out.push({ b: K.money(top.price), t: 'dyreste flaske: ' + top.w.producerRaw + ' ' + top.w.label + ' ' + (top.w.nv ? 'NV' : top.w.vintage), wine: top.w.id });
  return '<div class="facts">' + out.map(function (f) {
    return '<button type="button" class="fact"' + (f.act || '') + (f.reg !== undefined ? ' data-reg="' + f.reg + '"' : '') + (f.wine ? ' data-wine="' + e(f.wine) + '"' : '') + '><b>' + e(f.b) + '</b><span>' + e(f.t) + '</span></button>';
  }).join('') + '</div>';
};

P.miniHistory = function () {
  const hist = A.history || [];
  if (hist.length < 2) {
    return panel('Udvikling over tid', '<div class="note">' + ('Der er endnu ingen historik. Dashboardet gemmer en dateret observation af beholdningen ved hver import' + (hist.length ? ' (første: ' + K.date(hist[0].d) + ')' : '') + ', så udviklingen bygges op fra nu. Med køb og forbrug fra CellarTracker kan historikken gå længere tilbage.') + '</div>');
  }
  const xs = hist.map(function (s) { return K.date(s.d); });
  const ys = hist.map(function (s) { return s.r.reduce(function (a, r) { return a + r[2]; }, 0); });
  return panel('Observeret beholdning', U.lines(xs, [{ name: 'Flasker', color: 'var(--accent)', ys: ys }], { h: 180 }), { def: 'Antal flasker ved hver import, hvor beholdningen havde ændret sig. Forskelle er nettoændringer, ikke køb eller forbrug.' });
};

/* ================================================================ MIN SAMLING */

/* lokationsvælger: alle, weekend eller én/flere lokationer (styrer det globale lokationsfilter) */
P.locChips = function (title) {
  if (!A.db.hasLoc) return '';
  const cur = K.filters.dims.location && K.filters.dims.location.mode === 'in' ? K.filters.dims.location.vals : new Set();
  const wkl = (K.settings().weekendLocations || []).filter(function (l) { return A.db.locations.indexOf(l) >= 0; });
  const wkOn = wkl.length && cur.size === wkl.length && wkl.every(function (l) { return cur.has(l); });
  const cnt = {}; A.all.forEach(function (i) { if (i.loc) cnt[i.loc] = (cnt[i.loc] || 0) + i.qty; });
  const wkN = wkl.reduce(function (a, l) { return a + (cnt[l] || 0); }, 0);
  const b = function (on, loc, label, n) { return '<button type="button" class="fbtn' + (on ? ' loc' : '') + '" data-act="mad-loc" data-loc="' + e(loc) + '" aria-pressed="' + !!on + '">' + e(label) + (n !== undefined ? ' <span class="faint" style="font-weight:400">' + n + '</span>' : '') + '</button>'; };
  const locs = A.db.locations.filter(Boolean).sort(function (x, y) { return (cnt[y] || 0) - (cnt[x] || 0); });
  return (title ? '<div class="eyebrow" style="margin-bottom:6px">' + title + '</div>' : '') + '<div class="chiprow">' +
    b(!cur.size, '*', 'Alle', K.sum(A.all)) + (wkl.length ? b(wkOn, '#wk', 'Lejligheden', wkN) : '') +
    locs.map(function (l) { return b(cur.has(l), l, l, cnt[l] || 0); }).join('') + '</div>' +
    '<div class="faint" style="font-size:.8rem;margin:-2px 0 10px">' + (cur.size > 1 ? K.n0(K.sum(A.view)) + ' fl. på ' + cur.size + ' lokationer valgt. ' : '') + 'Tryk på flere lokationer for at lægge dem sammen.</div>';
};
P.samling = function () {
  const mvN = P.mvCount();
  const opts = [['kaelder', 'Kælderen']].concat(A.db.bottleLevel ? [['glemte', 'Støvsamlere']] : [], A.db.hasConsumed ? [['drukket', 'Drukket'], ['oftest', 'Favoritter']] : [], P.mvOk() ? [['flyt', 'Flyt' + (mvN ? ' ' + mvN : '')]] : []);
  let sm = ui('sm', 'kaelder'); if (!opts.some(function (o) { return o[0] === sm; })) sm = 'kaelder';
  const nav = opts.length > 1 ? subnav('sm', opts, 'kaelder') : '';
  return nav + (sm === 'flyt' ? P.flyt() : sm === 'drukket' ? P.drukket() : sm === 'oftest' ? P.oftest() : sm === 'glemte' ? P.glemte() : P.samlingNu());
};
P.samlingNu = function () {
  let h = head('Min samling', filterNote(),
    '<button class="btn" data-act="wl-view">Vinkort</button>');
  h += P.locChips('');
  h += '<div class="toolbar"><span class="sbox"><input type="search" id="samling-q" placeholder="Søg i ' + K.n0(U.wineRows(A.view).length) + ' vine …" value="' + e(ui('q', '')) + '"><button type="button" class="sclear" id="samling-clear" aria-label="Ryd søgning"' + (ui('q', '') ? '' : ' hidden') + '>×</button></span>' +
    '<label class="inl">Sortér ' + U.select('srt2', [['producer', 'Producent'], ['cls', 'Type'], ['loc', 'Lokation'], ['country', 'Land'], ['value', 'Værdi'], ['qty', 'Antal'], ['vintage', 'Årgang']].filter(function (o) { return o[0] !== 'loc' || A.db.hasLoc; }), ui('srt2', 'producer')) + '</label>' +
    '<button class="btn sm" data-seg="srt_rev" data-val="' + (ui('srt_rev', '') ? '' : '1') + '" title="Vend rækkefølgen" aria-label="Vend rækkefølgen">' + (ui('srt_rev', '') ? '↑ Omvendt' : '↓ Normal') + '</button></div>';
  h += '<div id="samling-tbl">' + P.samlingTable() + '</div>';
  return h;
};
P.samlingTable = function () {
  const q = K.fold(ui('q', '')).trim();
  const words = q ? q.split(/\s+/) : [];
  const it = words.length ? A.view.filter(function (i) { return words.every(function (w) { return i.w.search.indexOf(w) >= 0; }); }) : A.view;
  if (!it.length) return A.view.length ? '<div class="empty">Ingen vine matcher »' + e(ui('q', '')) + '«.</div>' : noData();
  return P.samlingFlat(it, ui('srt2', 'producer'), !!ui('srt_rev', ''));
};
/* én række pr. vin (vin + årgang), alfabetisk efter producent som standard */
P.samlingFlat = function (it, sort, rev) {
  const rows = U.wineRows(it);
  const byW = new Map();
  rows.forEach(function (r) { const k = r.w.id; if (!byW.has(k)) byW.set(k, { w: r.w, qty: 0, val: 0, locs: {}, sizes: [] }); const o = byW.get(k); o.qty += r.qty; o.val += r.qty * (r.price || 0); Object.keys(r.locs).forEach(function (l) { o.locs[l] = (o.locs[l] || 0) + r.locs[l]; }); if (r.ml !== 750) o.sizes.push(K.sizeLabel(r.ml)); });
  const list = Array.from(byW.values());
  const mainLoc = function (o) { const ks = Object.keys(o.locs).sort(function (a, b) { return o.locs[b] - o.locs[a]; }); return ks[0] || 'Ukendt lokation'; };
  const pName = function (o) { return K.fold(o.w.producerRaw + ' ' + o.w.label); };
  const vint = function (o) { return o.w.nv ? 0 : o.w.vintage; };
  const clsIx = function (o) { const i = K.CLASS_ORDER.indexOf(o.w.cls); return i < 0 ? 99 : i; };
  const cmps = {
    producer: function (a, b) { return pName(a) < pName(b) ? -1 : pName(a) > pName(b) ? 1 : vint(a) - vint(b); },
    cls: function (a, b) { return clsIx(a) - clsIx(b) || cmps.producer(a, b); },
    loc: function (a, b) { return mainLoc(a).localeCompare(mainLoc(b), 'da') || cmps.producer(a, b); },
    country: function (a, b) { return a.w.countryDa.localeCompare(b.w.countryDa, 'da') || cmps.producer(a, b); },
    value: function (a, b) { return b.val - a.val || cmps.producer(a, b); },
    qty: function (a, b) { return b.qty - a.qty || cmps.producer(a, b); },
    vintage: function (a, b) { return vint(b) - vint(a) || cmps.producer(a, b); }
  };
  const cmp = cmps[sort] || cmps.producer;
  list.sort(cmp); if (rev) list.reverse();
  const grp = { cls: function (o) { return o.w.cls; }, loc: mainLoc, country: function (o) { return o.w.countryDa; } }[sort];
  const tq = list.reduce(function (a, o) { return a + o.qty; }, 0);
  let last = null, out = '';
  list.slice(0, 600).forEach(function (o) {
    const w = o.w;
    if (grp) { const g = grp(o); if (g !== last) { const gq = list.filter(function (x) { return grp(x) === g; }).reduce(function (a, x) { return a + x.qty; }, 0);
      out += '<tr class="gh2"><td colspan="7"><b>' + e(g) + '</b> <span class="faint">' + K.n0(gq) + ' fl.</span></td></tr>'; last = g; } }
    const locTxt = Object.keys(o.locs).sort(function (a, b) { return o.locs[b] - o.locs[a]; }).map(function (l) { return l + (Object.keys(o.locs).length > 1 ? ' ' + o.locs[l] : ''); }).join(', ');
    out += '<tr class="click" data-wine="' + e(w.id) + '"><td><b>' + e(w.producerRaw) + '</b> ' + e(w.label) + (o.sizes.length ? ' <span class="tag">' + e(o.sizes.join(', ')) + '</span>' : '') +
      '<div class="faint" style="font-size:.8rem">' + e([w.regionDa, w.master !== K.UNKNOWN ? w.master : ''].filter(Boolean).join(' · ')) + '<span class="sm"> · ' + e(w.cls) + (locTxt ? ' · ' + e(locTxt) : '') + '</span></div></td>' +
      '<td class="r num">' + (w.nv ? 'NV' : w.vintage) + '</td><td class="xm">' + e(w.cls) + '</td>' + (A.db.hasLoc ? '<td class="xm">' + e(locTxt) + '</td>' : '<td class="xm"></td>') +
      '<td class="r num"><b>' + o.qty + '</b></td><td class="r num" style="white-space:nowrap">' + (o.val ? K.money(o.val / o.qty) : '–') + '</td><td class="r num xm">' + (o.val ? K.money(o.val) : '–') + '</td></tr>';
  });
  return '<div class="faint" style="margin:0 0 8px">' + K.n0(list.length) + ' vine · ' + K.n0(tq) + ' flasker' + (ui('q', '') ? ' · <button type="button" class="link" onclick="var c=document.getElementById(\'samling-clear\');c&&c.click()">Vis alle vine</button>' : '') + '</div>' +
    '<div class="tw"><table class="dv sl"><thead><tr><th>Vin</th><th class="r">Årgang</th><th class="xm">Type</th><th class="xm">Lokation</th><th class="r">Antal</th><th class="r">Pr. fl.</th><th class="r xm">Værdi i alt</th></tr></thead><tbody>' + out + '</tbody></table></div>' +
    (list.length > 600 ? '<div class="faint" style="margin-top:6px">Viser 600 af ' + list.length + ' vine. Søg eller filtrér for at se resten.</div>' : '');
};

/* ================================================================ PROFIL (dynamisk for enhver dimension) */

P.profil = function () {
  const dim = A.route.dim, key = A.route.key; const D = K.DIMS[dim];
  if (!D) return P.overblik();
  const get = D.get;
  const it = A.view.filter(function (i) { return get(i) === key; });
  const whole = A.all.filter(function (i) { return get(i) === key; });
  const name = K.dimName(dim, key);
  const back = A.back.length ? '<button class="link" data-act="back">← Tilbage</button> · ' : '';
  let path = D.label;
  if (it[0] && ['region', 'subregion', 'appellation', 'vineyard'].indexOf(dim) >= 0) {
    const w = it[0].w;
    path = [w.countryDa, dim !== 'region' ? w.regionDa : '', dim === 'appellation' || dim === 'vineyard' ? w.subregion : ''].filter(Boolean).join(' › ');
  }
  let h = head(e(name), it.length < whole.length ? 'Viser ' + K.n0(K.sum(it)) + ' af ' + K.n0(K.sum(whole)) + ' flasker pga. aktive filtre.' : '',
    '<button class="btn" data-act="prof-filter">Filtrér hele dashboardet på ' + e(name) + '</button><button class="btn" data-act="prof-wl">Vinkort</button>', back + e(path));
  if (!it.length) return h + noData();
  const s = K.stats(it), tot = K.sum(A.view), totAll = K.sum(A.all);
  h += U.kpis([
    { v: K.n0(s.bottles), l: 'Flasker', s: K.pct(s.bottles / tot) + ' af udsnittet' + (tot !== totAll ? ' · ' + K.pct(s.bottles / totAll) + ' af alt' : ''), reg: U.reg(it, name, 'producer') },
    { v: K.n0(s.wines), l: 'Unikke vine', s: K.n0(s.cuvees) + ' cuvéer', reg: U.reg(it, name + ': vine', 'producer') },
    s.producers > 1 ? { v: K.n0(s.producers), l: 'Producenter', reg: U.reg(it, name + ': producenter', 'producer') } : null,
    { v: K.money(s.value), l: 'Registreret værdi', s: K.pct(K.value(it) / (K.value(A.view) || 1)) + ' af udsnittets værdi', reg: U.reg(it, name + ': efter værdi', 'value') },
    { v: s.avg ? K.money(s.avg) : '–', l: 'Gns. pris pr. flaske', s: 'median ' + (s.median ? K.money(s.median) : '–') + ' · pris kendt for ' + s.priced + ' fl.', reg: U.reg(it.filter(function (i) { return i.price > 0; }), name + ': efter værdi', 'value') },
    { v: s.vintages ? K.n0(s.vintages) : '–', l: 'Årgange', s: P.vintRange(it), reg: U.reg(it, name + ': efter årgang', 'vintage') }
  ]);
  const m = ui('pf_m', 'bottles');
  const geoDim = { country: 'region', region: it.some(function (i) { return i.w.subregion; }) ? 'subregion' : 'appellation', subregion: 'appellation', appellation: 'producer', vineyard: 'producer' }[dim];
  h += '<div class="grid g2 section" style="margin-top:22px">';
  if (dim !== 'color') h += panel('Farve', U.stack(it, 'color'));
  if (dim !== 'cls') h += panel('Vintype', U.stack(it, 'cls'));
  h += '</div><div class="grid g3 section" style="margin-top:18px">';
  if (geoDim) h += panel(({ region: 'Regioner', subregion: 'Underområder', appellation: 'Appellationer', producer: 'Producenter' }[geoDim] || K.DIMS[geoDim].label) + ' i ' + e(name), U.bars(it, geoDim, { measure: m, top: 12 }), { tools: U.measureSeg('pf_m', m) });
  if (['region', 'country', 'subregion', 'appellation', 'vineyard'].indexOf(dim) < 0) h += panel('Regioner', U.bars(it, 'region', { measure: m, top: 12 }), { tools: geoDim ? '' : U.measureSeg('pf_m', m) });
  if (dim !== 'producer' && dim !== 'producerRaw' && geoDim !== 'producer') h += panel('Producenter', U.bars(it, 'producer', { measure: m, top: 12 }));
  if (dim !== 'grape') h += panel('Druer', U.bars(it, 'grape', { measure: m, top: 12 }));
  if (dim === 'producer' && new Set(it.map(function (i) { return i.w.producerRaw; })).size > 1) h += panel('Oprindelige producentnavne', U.bars(it, 'producerRaw', { measure: m }), { def: 'Producentgruppen samler flere navne fra CellarTracker. Vinkortet bruger altid det oprindelige navn.' });
  if (A.db.hasLoc) h += panel('Lokationer', U.bars(it, 'location', { measure: m }));
  if (A.db.hasStore) h += panel('Forhandlere', U.bars(it, 'store', { measure: m }));
  h += '</div>';
  // drue × underområde
  const cross = dim === 'grape' ? ['region', 'color'] : ['country', 'region', 'subregion'].indexOf(dim) >= 0 ? [dim === 'country' ? 'region' : 'appellation', 'grape'] : dim === 'producer' ? ['appellation', 'grape'] : null;
  if (cross && K.group(it, cross[0]).size > 1 && K.group(it, cross[1]).size > 1) {
    const hm = ui('pf_hm', 'abs');
    h += '<div class="section">' + panel(K.DIMS[cross[1]].label + ' × ' + K.DIMS[cross[0]].label.toLowerCase(), U.heat(it, cross[0], cross[1], { mode: hm, topR: 14, topC: 9 }), { tools: U.seg('pf_hm', [['abs', 'Antal'], ['row', 'Række-%'], ['col', 'Kolonne-%']], hm) }) + '</div>';
  }
  h += '<div class="grid g2 section">' + panel('Årgange', U.vintages(it)) + panel('Priser', P.priceBlock(it)) + '</div>';
  if (dim === 'producer' || dim === 'producerRaw') h += '<div class="section">' + panel('Cuvéer og årgange', P.verticalMatrix(it, true), { def: 'Én række pr. vin (samme navn på tværs af årgange), én kolonne pr. årgang. Tomme felter betyder kun, at årgangen ikke er i din kælder.' }) + '</div>';
  h += P.historyFor(it, dim, key);
  h += '<div class="section"><h2>Vinene</h2>' + U.wineTable(it) + '</div>';
  return h;
};
P.vintRange = function (it) {
  const ys = it.filter(function (i) { return !i.w.nv; }).map(function (i) { return i.w.vintage; });
  const nv = K.sum(it.filter(function (i) { return i.w.nv; }));
  return (ys.length ? Math.min.apply(null, ys) + '–' + Math.max.apply(null, ys) : '') + (nv ? (ys.length ? ' · ' : '') + nv + ' NV' : '');
};
P.priceBlock = function (it) {
  const s = K.stats(it);
  const priced = it.filter(function (i) { return i.price > 0; });
  const max = priced.slice().sort(function (a, b) { return b.price - a.price; })[0];
  const bands = K.rank(it, 'priceBand', 'bottles', { natural: true });
  return '<dl class="kv" style="margin-bottom:14px"><dt>Gennemsnit (vægtet)</dt><dd class="num">' + (s.avg ? K.money(s.avg, 2) : '–') + '</dd><dt>Median</dt><dd class="num">' + (s.median ? K.money(s.median, 2) : '–') + '</dd>' +
    (max ? '<dt>Højeste pris</dt><dd><button class="link" data-wine="' + e(max.w.id) + '">' + e(max.w.producerRaw + ' ' + max.w.label + ' ' + (max.w.nv ? 'NV' : max.w.vintage)) + '</button> · <span class="num">' + K.money(max.price, 2) + '</span></dd>' : '') +
    '<dt>Prisdækning</dt><dd>' + s.priced + ' fl. med pris · ' + s.zero + ' fl. uden (tæller ikke i gennemsnit)</dd></dl>' +
    U.columns(bands.map(function (b) { return { label: b.name.replace(' €', ''), v: b.v, act: U.act('priceBand', b.key, b.items, 'Pris: ' + b.name), tip: b.name + ': ' + b.v + ' fl.', color: b.key === 'Ingen pris' ? 'var(--ink-3)' : 'var(--accent)' }; }), { h: 160, label: 'Prisfordeling' });
};

/* vertikaler: cuvée × årgang */
P.verticalMatrix = function (it, all) {
  const g = K.group(it, 'cuvee');
  let rows = Array.from(g).map(function (x) {
    const ys = new Map(); x[1].forEach(function (i) { const k = i.w.nv ? 'NV' : i.w.vintage; ys.set(k, (ys.get(k) || []).concat([i])); });
    const num = Array.from(ys.keys()).filter(function (k) { return k !== 'NV'; });
    return { key: x[0], items: x[1], ys: ys, n: num.length, b: K.sum(x[1]), w: x[1][0].w };
  });
  if (!all) rows = rows.filter(function (r) { return r.n >= 2; });
  if (!rows.length) return '<div class="empty">Ingen vine findes i mindst to forskellige årgange i udsnittet.</div>';
  rows.sort(function (a, b) { return b.n - a.n || b.b - a.b || a.w.name.localeCompare(b.w.name, 'da'); });
  const yrs = Array.from(new Set([].concat.apply([], rows.map(function (r) { return Array.from(r.ys.keys()); })))).sort(function (a, b) { return a === 'NV' ? -1 : b === 'NV' ? 1 : a - b; });
  if (U.narrow()) {
    return '<div class="hml">' + rows.slice(0, 80).map(function (r) {
      const ys = Array.from(r.ys.keys()).sort(function (a, b) { return a === 'NV' ? -1 : b === 'NV' ? 1 : a - b; });
      return '<div class="hml-r"><div class="hml-h"><span>' + (all ? '' : '<span class="muted">' + e(r.w.producerRaw) + '</span> ') + e(r.w.label) + '</span><span class="faint num">' + r.n + ' årg. · ' + r.b + ' fl.</span></div><div class="hml-c">' +
        ys.map(function (y) { const c = r.ys.get(y); const q = K.sum(c); return '<button type="button" class="hml-chip" data-reg="' + U.reg(c, r.w.name + ' ' + y) + '" style="background:color-mix(in srgb, var(--accent) ' + Math.min(70, 12 + q * 12) + '%, transparent);' + (q > 4 ? 'color:var(--paper)' : '') + '">' + y + ' <b>' + q + ' fl.</b></button>'; }).join('') + '</div></div>';
    }).join('') + '</div>';
  }
  let h = '<div class="tw hm"><table><thead><tr><th class="rowh">Vin</th>' + yrs.map(function (y) { return '<th class="r">' + (y === 'NV' ? 'NV' : "'" + String(y).slice(2)) + '</th>'; }).join('') + '<th class="r">Årg.</th><th class="r">Fl.</th></tr></thead><tbody>';
  rows.slice(0, 80).forEach(function (r) {
    h += '<tr><td class="rowh">' + (all ? '' : '<span class="muted">' + e(r.w.producerRaw) + '</span> ') + e(r.w.label) + '</td>' + yrs.map(function (y) {
      const c = r.ys.get(y); if (!c) return '<td class="c z">·</td>';
      const q = K.sum(c);
      return '<td class="c" data-reg="' + U.reg(c, r.w.name + ' ' + y) + '" style="background:color-mix(in srgb, var(--accent) ' + Math.min(70, 18 + q * 12) + '%, transparent);' + (q > 3 ? 'color:var(--paper)' : '') + '"' + U.tipAttr(r.w.name + ' ' + y + ': ' + q + ' fl.') + '>' + q + '</td>';
    }).join('') + '<td class="c r">' + r.n + '</td><td class="c r">' + r.b + '</td></tr>';
  });
  return h + '</tbody></table></div>' + (rows.length > 80 ? '<div class="faint">Viser 80 af ' + rows.length + '.</div>' : '');
};

/* ================================================================ GEOGRAFI */

P.geografi = function () {
  const it = A.view;
  let h = head('Geografi', filterNote() + ' Klik et land eller en region for en fuld profil.');
  if (!it.length) return h + noData();
  const m = ui('geo_m', 'bottles');
  h += '<div class="grid g2">' + panel('Lande', U.bars(it, 'country', { measure: m, top: 12 }), { tools: U.measureSeg('geo_m', m) }) +
    panel('Regioner', U.bars(it, 'region', { measure: m, top: 14 })) + '</div>';
  // underområder samler fx Chablis, Chablis 1er Cru, Chablis Grand Cru og Petit Chablis under »Chablis«
  const sub = it.filter(function (i) { return i.w.subregion; });
  if (sub.length) h += '<div class="section" style="margin-top:14px">' + panel('Underområder', U.bars(sub, 'subregion', { measure: m, top: 14 }), { def: 'Underområder samler appellationerne i et område, fx Chablis med Petit Chablis, Chablis, 1er Cru og Grand Cru, eller Côte de Nuits med alle dens landsbyer.' }) + '</div>';
  h += '<div class="section" style="margin-top:14px">' + panel('Appellationer', U.bars(it.filter(function (i) { return i.w.appellation; }), 'appellation', { measure: m, top: 14 }), { def: K.n0(K.sum(it.filter(function (i) { return !i.w.appellation; }))) + ' fl. har ingen kendt appellation og er udeladt her.' }) + '</div>';
  return h;
};
P.geoTree = function (it) {
  const tot = K.sum(it);
  const line = function (name, items, depth, act) {
    const st = K.stats(items);
    return '<div style="display:grid;grid-template-columns:minmax(0,1fr) 70px 60px 90px;gap:10px;padding:4px 0 4px ' + (depth * 18) + 'px;border-bottom:1px solid var(--line);align-items:baseline">' +
      '<span>' + (act ? '<button class="link"' + act + '>' + e(name) + '</button>' : '<span class="muted">' + e(name) + '</span>') + '</span><span class="num r" style="text-align:right">' + K.n0(st.bottles) + ' fl.</span><span class="num faint" style="text-align:right">' + K.pct(st.bottles / tot).replace(' ', '') + '</span><span class="num faint" style="text-align:right">' + K.money(st.value) + '</span></div>';
  };
  return K.rank(it, 'country').map(function (c) {
    const regs = K.rank(c.items, 'region');
    return '<details' + (c.v / tot > 0.3 ? ' open' : '') + '><summary style="cursor:pointer;list-style:none">' + line(c.name, c.items, 0, U.act('country', c.key, c.items)) + '</summary>' +
      regs.map(function (r) {
        const apps = K.rank(r.items.filter(function (i) { return i.w.appellation; }), 'appellation');
        const unk = r.items.filter(function (i) { return !i.w.appellation; });
        return line(r.name, r.items, 1, U.act('region', r.key, r.items)) + apps.map(function (a) { return line(a.name, a.items, 2, U.act('appellation', a.key, a.items)); }).join('') + (unk.length && apps.length ? line('appellation ikke angivet', unk, 2) : '');
      }).join('') + '</details>';
  }).join('');
};

/* Sammenligning af 2–4 enheder side om side */
P.compare = function (ns, dims) {
  const it = A.view;
  const dim = ui(ns + '_cd', dims[0]);
  const r = K.rank(it, dim);
  let sel = (A.ui[ns + '_cs'] || '').split('\u0001').filter(function (k) { return r.some(function (x) { return x.key === k; }); });
  if (!sel.length) sel = r.slice(0, 2).map(function (x) { return x.key; });
  const opts = r.slice(0, 40).map(function (x) {
    return '<label class="inl" style="margin-right:10px"><input type="checkbox" data-act="cmp" data-ns="' + ns + '" value="' + e(x.key) + '"' + (sel.indexOf(x.key) >= 0 ? ' checked' : '') + '> ' + e(x.name) + '</label>';
  }).join('');
  const cols = sel.slice(0, 4).map(function (k) { return r.find(function (x) { return x.key === k; }); }).filter(Boolean);
  const cm = ui(ns + '_cm', 'share');
  let body = '<div class="toolbar"><label class="inl">Sammenlign ' + U.select(ns + '_cd', dims.map(function (d) { return [d, K.DIMS[d].label.toLowerCase()]; }), dim) + '</label>' + U.seg(ns + '_cm', [['share', 'Andel af enheden'], ['bottles', 'Flasker'], ['value', 'Værdi']], cm) + '</div>' +
    '<details style="margin-bottom:14px"><summary class="link" style="cursor:pointer">Vælg op til 4 (' + cols.length + ' valgt)</summary><div style="margin-top:8px;line-height:2">' + opts + '</div></details>';
  if (!cols.length) return panel('Sammenlign', body + '<div class="empty">Vælg mindst én.</div>');
  const block = function (title, fn) { return '<tr><th colspan="' + (cols.length + 1) + '" style="padding-top:16px">' + title + '</th></tr>' + fn(); };
  const crossRows = function (sub) {
    const keys = K.rank([].concat.apply([], cols.map(function (c) { return c.items; })), sub).slice(0, 8);
    return keys.map(function (k) {
      return '<tr><td>' + e(k.name) + '</td>' + cols.map(function (c) {
        const its = c.items.filter(function (i) { return K.DIMS[sub].get(i) === k.key; });
        const v = cm === 'share' ? K.pct(K.sum(its) / (K.sum(c.items) || 1)) : cm === 'value' ? K.money(K.value(its)) : K.n0(K.sum(its));
        return '<td class="r num"' + (its.length ? ' data-reg="' + U.reg(its, c.name + ' · ' + k.name) + '" style="cursor:pointer"' : '') + '>' + (its.length ? v : '<span class="faint">–</span>') + '</td>';
      }).join('') + '</tr>';
    }).join('');
  };
  let t = '<div class="tw"><table><thead><tr><th></th>' + cols.map(function (c) { return '<th class="r"><button class="link"' + U.act(dim, c.key, c.items) + '>' + e(c.name) + '</button></th>'; }).join('') + '</tr></thead><tbody>';
  const stats = cols.map(function (c) { return K.stats(c.items); });
  [['Flasker', function (s) { return K.n0(s.bottles); }], ['Andel af udsnittet', function (s) { return K.pct(s.bottles / (K.sum(it) || 1)); }], ['Unikke vine', function (s) { return K.n0(s.wines); }], ['Producenter', function (s) { return K.n0(s.producers); }], ['Registreret værdi', function (s) { return K.money(s.value); }], ['Gns. pris', function (s) { return s.avg ? K.money(s.avg) : '–'; }], ['Median pris', function (s) { return s.median ? K.money(s.median) : '–'; }]]
    .forEach(function (row) { t += '<tr><td>' + row[0] + '</td>' + stats.map(function (s) { return '<td class="r num">' + row[1](s) + '</td>'; }).join('') + '</tr>'; });
  t += '<tr><td>Medianårgang</td>' + cols.map(function (c) { return '<td class="r num">' + (P.medVintage(c.items) || '–') + '</td>'; }).join('') + '</tr>';
  t += block('Farve', function () { return crossRows('color'); });
  t += block('Druer', function () { return crossRows('grape'); });
  if (dim !== 'appellation') t += block('Producenter', function () { return crossRows('producer'); });
  t += '</tbody></table></div><div class="faint" style="font-size:.78rem;margin-top:6px">' + (cm === 'share' ? 'Procenter er andel af hver kolonnes egne flasker.' : '') + ' Samme filterkontekst for alle kolonner.</div>';
  return panel('Sammenlign side om side', body + t);
};
P.medVintage = function (items) {
  const ys = []; items.forEach(function (i) { if (!i.w.nv) for (let k = 0; k < i.qty; k++) ys.push(i.w.vintage); });
  ys.sort(); return ys.length ? ys[Math.floor((ys.length - 1) / 2)] : null;
};

/* ================================================================ DRUER */

/* beholdning ved årets udgang pr. kategori (køb minus afgang), til hjul med årsslider */
P.holdByYear = function (dim) {
  const db = A.db; if (!db.hasPurchases || !db.hasConsumed) return null;
  const ef = K.eventFilter(K.filters, true), g = K.DIMS[dim].get;
  const d = new Map(); const add = function (y, k, q) { if (!d.has(y)) d.set(y, new Map()); const m = d.get(y); m.set(k, (m.get(k) || 0) + q); };
  db.purchases.filter(ef).forEach(function (p) { add(p.date.getFullYear(), g(evItem(p)), p.qty); });
  db.consumed.filter(ef).forEach(function (c) { add(c.date.getFullYear(), g(evItem(c)), -c.qty); });
  if (!d.size) return null;
  const y0 = Math.min.apply(null, Array.from(d.keys())), y1 = new Date().getFullYear() - 1;
  const run = new Map(), out = [];
  for (let y = y0; y <= y1; y++) { (d.get(y) || new Map()).forEach(function (q, k) { run.set(k, (run.get(k) || 0) + q); }); const m = new Map(); run.forEach(function (q, k) { if (q > 0) m.set(k, q); }); out.push({ y: y, m: m }); }
  return out;
};
P.grapeWheel = function (it) {
  const tn = +ui('dr_pn', 10);
  const rk = K.rank(it, 'grape'); const keys = rk.slice(0, tn).map(function (r) { return r.key; });
  const col = {}; keys.forEach(function (k, i) { col[k] = U.color('grape', k, i); });
  const mk = function (m, part) {
    const parts = keys.map(function (k) { return { name: K.dimName('grape', k), v: m.get(k) || 0, color: col[k] }; });
    let rest = 0, nr = 0; m.forEach(function (q, k) { if (keys.indexOf(k) < 0) { rest += q; nr++; } });
    if (rest) parts.push({ name: 'Øvrige (' + nr + ' druer)', v: rest, color: 'var(--line-2)' });
    return U.pie(parts, { label: 'Druer', part: part });
  };
  const nowM = new Map(); rk.forEach(function (r) { nowM.set(r.key, r.v); });
  const hist = P.holdByYear('grape');
  const tools = '<span style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap"><span class="faint">Top</span>' + U.seg('dr_pn', [['6', '6'], ['8', '8'], ['10', '10'], ['12', '12']], String(tn)) + '</span>';
  if (!hist) return panel('Druer i kælderen nu', mk(nowM), { tools: tools, def: K.n0(K.sum(it)) + ' flasker.' });
  const labels = hist.map(function (x) { return String(x.y); }).concat(['Nu']);
  const cur = ui('dr_y', 'Nu');
  const sel = labels.indexOf(String(cur)) >= 0 ? String(cur) : 'Nu';
  const fr = hist.map(function (x) { let t = 0; x.m.forEach(function (q) { t += q; }); return { k: String(x.y), cap: 'Ved udgangen af ' + x.y + ': ' + K.n0(t) + ' flasker.', m: x.m }; })
    .concat([{ k: 'Nu', cap: 'I dag: ' + K.n0(K.sum(it)) + ' flasker.', m: nowM }]);
  const grp = function (fn) { return '<div data-frames-of="dr_y">' + fr.map(function (f) { return '<div data-frame="' + f.k + '"' + (f.k === sel ? '' : ' hidden') + '>' + fn(f) + '</div>'; }).join('') + '</div>'; };
  // slideren sidder under hjulet, så fingeren ikke dækker det, man kigger på
  return panel('Druer i kælderen', grp(function (f) { return '<div class="faint" style="margin:-4px 0 10px">' + f.cap + '</div>' + mk(f.m, 'chart'); }) +
    U.yearSlider('dr_y', labels, sel, { frames: true }) + grp(function (f) { return mk(f.m, 'legend'); }),
    { tools: tools, def: 'Træk i slideren, eller tryk ▶ for at se, hvordan druerne i kælderen har ændret sig. Farverne følger de største druer i dag.' });
};
P.druer = function () {
  const it = A.view;
  let h = head('Druer & vintyper', filterNote());
  if (!it.length) return h + noData();
  const m = ui('dr_m', 'bottles');
  h += '<div class="grid g2">' + panel('Druer', U.bars(it, 'grape', { measure: m, top: 15 }), { tools: U.measureSeg('dr_m', m), def: 'Blends tælles som deres registrerede blendkategori. De enkelte druers andele i en blend er ikke registreret og opfindes ikke.' }) +
    '<div class="grid" style="gap:14px">' + panel('Farve', U.stack(it, 'color')) + panel('Vintype', U.stack(it, 'cls')) + panel('Flaskestørrelse', U.bars(it, 'size', { measure: 'bottles' }), { def: 'Volumen i alt ' + K.n1(K.MEASURES.liters.fn(it)) + ' liter = ' + K.n1(K.MEASURES.liters.fn(it) / 0.75) + ' standardflasker; fysisk ' + K.n0(K.sum(it)) + ' flasker.' }) + '</div></div>';
  h += '<div class="section">' + P.grapeWheel(it) + '</div>';
  h += '<div class="section">' + P.grapeGeo(it) + '</div>';
  h += '<div class="section">' + panel('Vintype × land', U.heat(it, 'country', 'cls', { mode: ui('dr_hm2', 'abs'), topR: 10, topC: 9 }), { tools: U.seg('dr_hm2', [['abs', 'Antal'], ['row', 'Række-%'], ['col', 'Kolonne-%']], ui('dr_hm2', 'abs')) }) + '</div>';
  return h;
};
/* Drue og geografi som søjler i stedet for en bred krydstabel: vælg en drue og se regionerne, eller omvendt. */
P.grapeGeo = function (it) {
  const mode = ui('gg_m', 'g2r');
  const from = mode === 'g2r' ? 'grape' : 'region', to = mode === 'g2r' ? 'region' : 'grape';
  const opts = K.rank(it, from);
  let sel = ui('gg_' + from, '');
  if (!opts.some(function (o) { return o.key === sel; })) sel = opts.length ? opts[0].key : '';
  const sub = it.filter(function (i) { return K.DIMS[from].get(i) === sel; });
  const meas = ui('gg_v', 'bottles');
  const tot = K.sum(sub);
  const body = '<div class="toolbar">' + U.seg('gg_m', [['g2r', 'Drue → regioner'], ['r2g', 'Region → druer']], mode) +
    U.select('gg_' + from, opts.map(function (o) { return [o.key, o.name + ' (' + o.v + ')']; }), sel) + U.seg('gg_v', [['bottles', 'Flasker'], ['share', '%']], meas) + '</div>' +
    '<p class="muted" style="margin:0 0 10px;font-size:15px">' + (mode === 'g2r' ? 'Hvor kommer dine ' + K.n0(tot) + ' flasker ' + e(K.dimName(from, sel)) + ' fra?' : 'Hvilke druer udgør dine ' + K.n0(tot) + ' flasker fra ' + e(K.dimName(from, sel)) + '?') + '</p>' +
    U.bars(sub, to, { measure: meas, top: 12 });
  return panel('Drue og geografi', body, { def: meas === 'share' ? 'Procent af den valgte ' + (mode === 'g2r' ? 'drues' : 'regions') + ' flasker.' : '' });
};

/* ================================================================ PRODUCENTER */

P.producenter = function () {
  const it = A.view;
  let h = head('Producenter', filterNote() + ' Hvem du har flest flasker fra, og hvem du har brugt flest penge på.');
  if (!it.length) return h + noData();
  const g = K.group(it, 'producer');
  const tot = K.sum(it);
  let rows = Array.from(g).map(function (x) {
    const s = K.stats(x[1]);
    return { key: x[0], items: x[1], s: s, regs: Array.from(new Set(x[1].map(function (i) { return i.w.regionDa; }))) };
  });
  const sort = ui('pr_s', 'bottles');
  const val = { bottles: function (r) { return r.s.bottles; }, wines: function (r) { return r.s.wines; }, vintages: function (r) { return r.s.vintages; }, value: function (r) { return r.s.value; }, avg: function (r) { return r.s.avg; } };
  rows.sort(sort === 'name' ? function (a, b) { return a.key.localeCompare(b.key, 'da'); } : function (a, b) { return val[sort](b) - val[sort](a) || b.s.bottles - a.s.bottles; });
  const q = K.fold(ui('pr_q', ''));
  if (q) rows = rows.filter(function (r) { return K.fold(r.key).indexOf(q) >= 0; });
  const n = +ui('pr_n', 25);
  const th = function (k, l, cls) { return '<th class="s' + (cls ? ' ' + cls : '') + (sort === k ? ' on' : '') + '" data-seg="pr_s" data-val="' + k + '">' + l + (sort === k ? ' ↓' : '') + '</th>'; };
  let t = '<div class="tw"><table class="pt"><thead><tr><th class="xm">#</th>' + th('name', 'Producent') + th('bottles', 'Fl.', 'r') + '<th class="r xm">Andel</th>' + th('wines', 'Vine', 'r xm') + th('vintages', 'Årgange', 'r xm') + th('value', 'Brugt', 'r') + th('avg', 'Gns. pris', 'r xm') + '<th class="xm">Regioner</th></tr></thead><tbody>';
  rows.slice(0, n || rows.length).forEach(function (r, i) {
    t += '<tr class="click"' + U.act('producer', r.key, r.items) + '><td class="faint num xm">' + (i + 1) + '</td><td><b>' + e(r.key) + '</b><div class="sm">' + e(r.regs.join(', ')) + '</div></td><td class="r num">' + r.s.bottles + '</td><td class="r num faint xm">' + K.pct(r.s.bottles / tot) + '</td><td class="r num xm">' + r.s.wines + '</td><td class="r num xm">' + r.s.vintages + '</td><td class="r num">' + K.money(r.s.value) + '</td><td class="r num xm">' + (r.s.avg ? K.money(r.s.avg) : '–') + '</td><td class="muted xm">' + e(r.regs.join(', ')) + '</td></tr>';
  });
  t += '</tbody></table></div>';
  h += '<div class="toolbar"><input type="search" id="pr-q" placeholder="Søg producent …" value="' + e(ui('pr_q', '')) + '" style="min-width:180px">' +
    '<label class="inl">Vis ' + U.seg('pr_n', [['15', 'Top 15'], ['25', '25'], ['50', '50'], ['0', 'Alle']], String(n)) + '</label></div>' + t;
  h += '<div class="section">' + panel('Flest flasker', U.bars(it, 'producer', { measure: 'bottles', top: 12 })) + '</div>';
  return h;
};

/* ================================================================ TRENDS */

P.trends = function () {
  const db = A.db;
  let h = head('Trends & historik', 'Tre forskellige perspektiver: faktiske køb (købsdato), faktisk forbrug (drikkedato) og observeret beholdning (importtidspunkt). Årgang er noget fjerde og bruges ikke her.');
  if (!A.all.length && !(A.history || []).length) return h + noData();
  const ef = K.eventFilter(K.filters);
  if (db.hasPurchases) h += P.purchaseTrends(db.purchases.filter(ef), ef);
  else h += '<div class="section">' + panel('Købstrends', '<div class="note">Der er ingen købshistorik i de indlæste data. Grafen over regionale købspræferencer kræver CellarTrackers <b>Purchase</b>-tabel med købsdatoer. ' + (A.src.mode === 'sync' ? 'Synkroniseringen forsøger at hente den hver nat; se status under <a href="#data" data-nav="data">Data & synk</a>.' : 'Upload den under <a href="#data" data-nav="data">Data & synk</a>, eller sæt den automatiske synkronisering op.') + '</div>') + '</div>';
  if (db.hasConsumed) h += P.consumption(db.consumed.filter(ef), db.hasPurchases ? db.purchases.filter(ef) : null);
  h += P.observed();
  return h;
};
const yearOf = function (d) { return d.getFullYear(); };
P.years = function (events) {
  const ys = events.map(function (p) { return yearOf(p.date); });
  if (!ys.length) return [];
  const out = []; for (let y = Math.min.apply(null, ys); y <= Math.max.apply(null, ys); y++) out.push(y);
  return out;
};
P.purchaseTrends = function (pur) {
  if (!pur.length) return '<div class="section">' + panel('Købstrends', '<div class="empty">Ingen køb matcher filtrene.</div>') + '</div>';
  const dim = ui('tr_d', 'region'), m = ui('tr_m', 'share');
  const years = P.years(pur);
  const nowY = new Date().getFullYear();
  const byY = new Map(years.map(function (y) { return [y, []]; }));
  pur.forEach(function (p) { byY.get(yearOf(p.date)).push(p); });
  const get = K.DIMS[dim].get;
  const ev = function (p) { return { w: p.w, qty: p.qty, price: p.price || p.w.price || 0, ml: 750, loc: p.loc || '', store: p.store }; };
  const tot = new Map(); pur.forEach(function (p) { const k = get(ev(p)); tot.set(k, (tot.get(k) || 0) + p.qty); });
  const keys = Array.from(tot).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0]; });
  const n = +ui('tr_n', 5);
  const shown = keys.slice(0, n);
  const yv = function (list, k) {
    const sel = list.filter(function (p) { return get(ev(p)) === k; });
    const b = sel.reduce(function (a, p) { return a + p.qty; }, 0), all = list.reduce(function (a, p) { return a + p.qty; }, 0);
    const v = sel.reduce(function (a, p) { return a + p.qty * (p.price || 0); }, 0);
    return { b: b, all: all, v: v, sel: sel };
  };
  const series = shown.map(function (k, i) {
    return { name: K.dimName(dim, k), color: U.series(i), ys: years.map(function (y) {
      const r = yv(byY.get(y), k); if (!r.all) return null;
      return m === 'share' ? r.b / r.all : m === 'value' ? r.v : r.b;
    }), tips: years.map(function (y) { const r = yv(byY.get(y), k); return r.all ? K.n0(r.b) + ' af ' + K.n0(r.all) + ' købte fl. (' + K.pct(r.b / r.all) + ') · ' + K.money(r.v) : ''; }) };
  });
  const xs = years.map(function (y) { return y === nowY ? y + '*' : String(y); });
  let h = '<div class="section">' + panel('Købspræferencer: ' + K.DIMS[dim].label.toLowerCase(),
    U.lines(xs, series, { pct: m === 'share', fmt: m === 'value' ? function (v) { return K.n0(v); } : null }) +
    '<div class="faint" style="font-size:.78rem;margin-top:6px">' + (m === 'share' ? 'Andel = købte flasker i kategorien / alle købte flasker samme år i den valgte filterkontekst. Skjulte kategorier ændrer ikke nævneren.' : m === 'value' ? 'Købsværdi i EUR.' : 'Købte flasker.') + ' År uden køb vises som hul. * = år til dato.</div>',
    { tools: U.select('tr_d', [['region', 'Region'], ['country', 'Land'], ['grape', 'Drue'], ['color', 'Farve'], ['cls', 'Vintype'], ['producer', 'Producent'], ['appellation', 'Appellation']].concat(A.db.hasStore ? [['store', 'Forhandler']] : []), dim) + U.select('tr_n', [['3', 'top 3'], ['5', 'top 5'], ['8', 'top 8']], String(n)) + U.seg('tr_m', [['share', 'Andel'], ['bottles', 'Flasker'], ['value', 'Værdi']], m) }) + '</div>';
  // 100% stak
  const groups = years.map(function (y) {
    const list = byY.get(y);
    const parts = shown.map(function (k) { const r = yv(list, k); return { key: k, name: K.dimName(dim, k), v: r.b }; });
    const rest = list.filter(function (p) { return shown.indexOf(get(ev(p))) < 0; }).reduce(function (a, p) { return a + p.qty; }, 0);
    if (rest) parts.push({ key: '…', name: 'Øvrige', v: rest });
    return { x: String(y), parts: parts };
  });
  h += '<div class="grid g2 section">' + panel('Fordeling af køb pr. år', U.stackCols(groups, shown.concat(['…']), { color: function (k, i) { return k === '…' ? 'var(--line-2)' : U.series(i); } }), { def: 'Stablet 100 %: hvert år summerer til alle købte flasker.' });
  // forskydninger
  const yA = +ui('tr_ya', years.length > 1 ? years[years.length - 2] : years[0]), yB = +ui('tr_yb', years[years.length - 1]);
  const la = byY.get(yA) || [], lb = byY.get(yB) || [];
  const shifts = keys.map(function (k) { const a = yv(la, k), b = yv(lb, k); return { k: k, a: a.all ? a.b / a.all : 0, b: b.all ? b.b / b.all : 0, ab: a.b, bb: b.b }; })
    .map(function (s) { s.d = s.b - s.a; return s; }).filter(function (s) { return s.ab || s.bb; }).sort(function (x, y) { return y.d - x.d; });
  const mx = Math.max.apply(null, shifts.map(function (s) { return Math.abs(s.d); }).concat([0.01]));
  const sh = shifts.slice(0, 6).concat(shifts.length > 12 ? shifts.slice(-6) : shifts.slice(6)).map(function (s) {
    const w = 50 * Math.abs(s.d) / mx;
    return '<div style="display:grid;grid-template-columns:minmax(90px,34%) 1fr 70px;gap:10px;align-items:center;font-size:.86rem;padding:2px 0"' + U.tipAttr(K.dimName(dim, s.k) + ': ' + K.pct(s.a) + ' (' + s.ab + ' fl.) → ' + K.pct(s.b) + ' (' + s.bb + ' fl.)') + '><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + e(K.dimName(dim, s.k)) + '</span>' +
      '<span style="position:relative;height:12px;background:linear-gradient(90deg,transparent calc(50% - .5px),var(--line-2) calc(50% - .5px),var(--line-2) calc(50% + .5px),transparent calc(50% + .5px))"><span style="position:absolute;top:0;bottom:0;' + (s.d >= 0 ? 'left:50%' : 'right:50%') + ';width:' + w + '%;background:' + (s.d >= 0 ? 'var(--accent)' : 'var(--ink-3)') + ';border-radius:2px"></span></span>' +
      '<span class="num" style="text-align:right">' + (s.d >= 0 ? '+' : '−') + K.n1(Math.abs(s.d) * 100) + ' pp</span></div>';
  }).join('');
  h += panel('Største forskydninger', '<div class="toolbar">' + U.select('tr_ya', years.map(function (y) { return [String(y), String(y)]; }), String(yA)) + ' → ' + U.select('tr_yb', years.map(function (y) { return [String(y), String(y)]; }), String(yB)) + '</div>' + sh, { def: 'Ændring i andel af årets køb, målt i procentpoint (fx 10 % → 15 % = +5 pp).' + (yB === nowY ? ' ' + yB + ' er ikke afsluttet.' : '') }) + '</div>';
  // pris og forhandlere
  const pr = years.map(function (y) { const l = byY.get(y).filter(function (p) { return p.price > 0; }); const b = l.reduce(function (a, p) { return a + p.qty; }, 0); return b ? l.reduce(function (a, p) { return a + p.qty * p.price; }, 0) / b : null; });
  const vals = years.map(function (y) { return byY.get(y).reduce(function (a, p) { return a + p.qty * (p.price || 0); }, 0); });
  const cnt = years.map(function (y) { return byY.get(y).reduce(function (a, p) { return a + p.qty; }, 0); });
  h += '<div class="grid g2 section">' + panel('Købte flasker og værdi pr. år', U.columns(years.map(function (y, i) { return { label: "'" + String(y).slice(2), v: cnt[i], tip: y + ': ' + cnt[i] + ' fl. · ' + K.money(vals[i]) }; }), { h: 180 })) +
    panel('Gennemsnitspris pr. købt flaske', U.lines(xs, [{ name: 'Gns. pris', color: 'var(--accent)', ys: pr }], { h: 180, fmt: function (v) { return K.n0(v) + ' €'; } }), { def: 'Vægtet med antal; kun køb med registreret pris.' }) + '</div>';
  if (A.db.hasStore) {
    const st = new Map(); pur.forEach(function (p) { const k = p.store || 'Ukendt forhandler'; const o = st.get(k) || { b: 0, v: 0, first: p.date, ws: new Set() }; o.b += p.qty; o.v += p.qty * (p.price || 0); o.ws.add(p.w.id); if (p.date < o.first) o.first = p.date; st.set(k, o); });
    const tb = Array.from(st).sort(function (a, b) { return b[1].b - a[1].b; }).map(function (x) { return '<tr><td>' + e(x[0]) + '</td><td class="r num">' + x[1].b + '</td><td class="r num">' + x[1].ws.size + '</td><td class="r num">' + K.money(x[1].v) + '</td><td class="r num">' + (x[1].b ? K.money(x[1].v / x[1].b) : '–') + '</td><td class="num">' + K.date(x[1].first) + '</td></tr>'; }).join('');
    h += '<div class="section">' + panel('Forhandlere (alle historiske køb)', '<div class="tw"><table><thead><tr><th>Forhandler</th><th class="r">Købte fl.</th><th class="r">Vine</th><th class="r">Købsværdi</th><th class="r">Gns. pris</th><th>Første køb</th></tr></thead><tbody>' + tb + '</tbody></table></div>') + '</div>';
  }
  return h;
};
P.consumption = function (con, pur) {
  const dim = ui('co_d', 'region');
  const years = P.years(con.concat(pur || []));
  const nowY = new Date().getFullYear();
  const drunk = con.filter(function (c) { return c.drunk; });
  const reasons = new Map(); con.forEach(function (c) { reasons.set(c.reason, (reasons.get(c.reason) || 0) + c.qty); });
  let h = '<div class="section"><h2>Forbrug</h2></div><div class="grid g2">' + panel('Drukket pr. år', U.columns(years.map(function (y) {
    const d = drunk.filter(function (c) { return yearOf(c.date) === y; }).reduce(function (a, c) { return a + c.qty; }, 0);
    return { label: "'" + String(y).slice(2) + (y === nowY ? '*' : ''), v: d, tip: y + ': ' + d + ' fl. drukket' };
  }), { h: 180 }), { def: 'Kun afgang registreret som drukket. Anden afgang: ' + Array.from(reasons).filter(function (r) { return !/drank|drunk|drukket|consumed|ukendt/i.test(r[0]); }).map(function (r) { return r[0] + ' ' + r[1]; }).join(', ') });
  if (pur) {
    const yr = ui('co_y', 'all');
    const inY = function (x) { return yr === 'all' || yearOf(x.date) === +yr; };
    const g = new Map(); const get = K.DIMS[dim].get;
    const ev = function (p) { return { w: p.w, qty: p.qty, price: 0, ml: 750, loc: p.loc || '', store: p.store || '' }; };
    pur.filter(inY).forEach(function (p) { const k = get(ev(p)); const o = g.get(k) || { b: 0, d: 0 }; o.b += p.qty; g.set(k, o); });
    drunk.filter(inY).forEach(function (c) { const k = get(ev(c)); const o = g.get(k) || { b: 0, d: 0 }; o.d += c.qty; g.set(k, o); });
    const rows = Array.from(g).sort(function (a, b) { return (b[1].b + b[1].d) - (a[1].b + a[1].d); }).slice(0, 20);
    h += panel('Køb kontra drukket', '<div class="toolbar">' + U.select('co_d', [['region', 'Region'], ['country', 'Land'], ['grape', 'Drue'], ['producer', 'Producent'], ['color', 'Farve']], dim) + U.select('co_y', [['all', 'Alle år']].concat(years.map(function (y) { return [String(y), String(y)]; })), yr) + '</div>' +
      '<div class="tw"><table><thead><tr><th>' + K.DIMS[dim].label + '</th><th class="r">Købt</th><th class="r">Drukket</th><th class="r">Køb − drukket</th></tr></thead><tbody>' +
      rows.map(function (r) { const d = r[1].b - r[1].d; return '<tr><td>' + e(K.dimName(dim, r[0])) + '</td><td class="r num">' + r[1].b + '</td><td class="r num">' + r[1].d + '</td><td class="r num" style="color:' + (d > 0 ? 'var(--good)' : d < 0 ? 'var(--bad)' : 'inherit') + '">' + (d > 0 ? '+' : '') + d + '</td></tr>'; }).join('') +
      '</tbody></table></div>', { def: 'Beskrivende tal. En positiv forskel kan skyldes langtidslagring, en negativ tidligere køb – ingen af dem er et mål for smag.' });
  }
  return h + '</div>';
};
P.observed = function () {
  const hist = A.history || [];
  let h = '<div class="section"><h2>Observeret beholdning</h2><p class="muted" style="margin:6px 0 14px;max-width:70ch">Ved hver import gemmes en dateret observation. Forskellen mellem to observationer er en <b>nettoændring</b>: køber du tre og drikker to mellem to importer, ses kun +1.</p></div>';
  if (hist.length < 2) return h + '<div class="note">' + (hist.length ? 'Første observation er gemt ' + K.date(hist[0].d, true) + '. Udviklingen vises, når beholdningen har ændret sig ved en senere import.' : 'Ingen observationer endnu. De starter ved første godkendte import eller synkronisering.') + '</div>';
  const dim = ui('ob_d', 'color'), m = ui('ob_m', 'bottles');
  const snaps = hist.map(function (s) { return { d: s.d, items: K.snapshotItems(s, A.db, A.catalog) }; });
  const ofl = K.cloneFilters(K.filters); const obLoc = !!ofl.dims.location; delete ofl.dims.location; delete ofl.dims.store;
  const fn = K.filterFn(ofl);
  if (obLoc) h += '<div class="note" style="margin:0 0 14px">Observationerne gemmer ikke lokation, så lokationsfilteret gælder ikke her.</div>';
  snaps.forEach(function (s) { s.items = s.items.filter(fn); });
  const xs = snaps.map(function (s) { return K.date(s.d); });
  const all = [].concat.apply([], snaps.map(function (s) { return s.items; }));
  const keys = K.rank(all, dim).slice(0, 6).map(function (r) { return r.key; });
  const M = function (it) { return m === 'value' ? K.value(it) : K.sum(it); };
  const series = [{ name: 'I alt', color: 'var(--ink)', ys: snaps.map(function (s) { return M(s.items); }) }].concat(keys.map(function (k, i) {
    return { name: K.dimName(dim, k), color: U.series(i), ys: snaps.map(function (s) { return M(s.items.filter(function (it) { return K.DIMS[dim].get(it) === k; })); }) };
  }));
  h += '<div class="grid g2">' + panel('Udvikling', U.lines(xs, series, { fmt: m === 'value' ? function (v) { return K.n0(v); } : null }), { tools: U.select('ob_d', [['color', 'Farve'], ['region', 'Region'], ['country', 'Land'], ['grape', 'Drue'], ['producer', 'Producent'], ['cls', 'Vintype']], dim) + U.seg('ob_m', [['bottles', 'Flasker'], ['value', 'Værdi']], m),
    def: hist.length + ' observationer fra ' + K.date(hist[0].d) + ' til ' + K.date(hist[hist.length - 1].seen || hist[hist.length - 1].d) + '. Værdi er registreret indkøbspris på datoen, ikke markedsværdi.' });
  // seneste nettoændring
  const a = snaps[snaps.length - 2].items, b = snaps[snaps.length - 1].items;
  const qa = new Map(), qb = new Map();
  a.forEach(function (i) { qa.set(i.w.id, (qa.get(i.w.id) || 0) + i.qty); }); b.forEach(function (i) { qb.set(i.w.id, (qb.get(i.w.id) || 0) + i.qty); });
  const ch = [];
  new Set(Array.from(qa.keys()).concat(Array.from(qb.keys()))).forEach(function (id) { const d = (qb.get(id) || 0) - (qa.get(id) || 0); if (d) ch.push({ w: A.db.wines.get(id), d: d }); });
  ch.sort(function (x, y) { return y.d - x.d; });
  h += panel('Nettoændring mellem de to seneste observationer', ch.length ? '<div class="tw"><table><tbody>' + ch.slice(0, 40).map(function (c) { return '<tr class="click" data-wine="' + e(c.w.id) + '"><td>' + e(c.w.producerRaw + ' ' + c.w.label) + ' <span class="faint">' + (c.w.nv ? 'NV' : c.w.vintage) + '</span></td><td class="r num" style="color:' + (c.d > 0 ? 'var(--good)' : 'var(--bad)') + '">' + (c.d > 0 ? '+' : '') + c.d + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">Ingen ændringer i udsnittet.</div>',
    { def: K.date(snaps[snaps.length - 2].d, true) + ' → ' + K.date(snaps[snaps.length - 1].d, true) + '. Ikke det samme som køb og forbrug.' }) + '</div>';
  return h;
};
P.historyFor = function (it, dim, key) {
  if (!A.db.hasPurchases) return '';
  const get = K.DIMS[dim].get; const ef = K.eventFilter(K.filters);
  const all = A.db.purchases.filter(ef);
  const mine = all.filter(function (p) { return get({ w: p.w, qty: p.qty, price: 0, ml: 750, loc: p.loc || '', store: p.store || '' }) === key; });
  if (!mine.length) return '';
  const years = P.years(all);
  const share = years.map(function (y) { const t = all.filter(function (p) { return yearOf(p.date) === y; }).reduce(function (a, p) { return a + p.qty; }, 0); const m = mine.filter(function (p) { return yearOf(p.date) === y; }).reduce(function (a, p) { return a + p.qty; }, 0); return t ? m / t : null; });
  return '<div class="section">' + panel('Andel af årets køb', U.lines(years.map(String), [{ name: K.dimName(dim, key), color: 'var(--accent)', ys: share }], { pct: true, h: 200 }), { def: mine.reduce(function (a, p) { return a + p.qty; }, 0) + ' købte flasker i alt (inkl. dem, der er drukket).' }) + '</div>';
};

/* ================================================================ VÆRDI */

P.vaerdi = function () {
  const it = A.view;
  const cur = K.settings().currency === 'DKK' ? 'DKK' : 'EUR';
  let h = head('Værdi & priser', 'Registreret indkøbspris fra CellarTracker. ' + filterNote() + (cur === 'DKK' ? ' Omregnet med fast kurs ' + K.n2(K.settings().dkkRate) + ' kr. pr. €.' : ''),
    U.seg('cur', [['EUR', 'Euro'], ['DKK', 'Kroner']], cur));
  if (!it.length) return h + noData();
  const s = K.stats(it);
  h += U.kpis([
    { v: K.money(s.value), l: 'Indkøbsværdi i alt', s: 'antal × registreret pris', reg: U.reg(it, 'Vine efter værdi', 'value') },
    { v: K.n0(s.priced) + ' / ' + K.n0(s.zero), l: 'Flasker med / uden pris', s: s.zero ? 'uden pris tæller ikke med' : '', reg: U.reg(it.filter(function (i) { return !(i.price > 0); }), 'Flasker uden pris', 'producer') },
    { v: s.avg ? K.money(s.avg) : '–', l: 'Gns. pris pr. flaske', s: 'kun flasker med pris', reg: U.reg(it.filter(function (i) { return i.price > 0; }), 'Vine efter værdi', 'value') }
  ]);
  const dim = ui('va_d', 'producer'), m = ui('va_m', 'value');
  h += '<div class="grid g2 section">' + panel('Hvad pengene er brugt på', U.bars(it, dim, { measure: m, top: 15 }), { tools: U.select('va_d', [['producer', 'Producent'], ['region', 'Region'], ['country', 'Land'], ['grape', 'Drue'], ['cls', 'Vintype'], ['vintage', 'Årgang']].concat(A.db.hasLoc ? [['location', 'Lokation']] : []), dim) + U.measureSeg('va_m', m, ['value', 'bottles', 'avgPrice']) }) +
    panel('Prisfordeling', P.priceChart(it), { def: 'Flasker pr. prisinterval (pr. flaske, i euro).' }) + '</div>';
  const rows = U.wineRows(it).filter(function (r) { return r.price > 0; }).sort(function (a, b) { return b.price - a.price; });
  h += '<div class="section">' + panel('Dyreste vine', '<div class="tw"><table class="dv"><thead><tr><th>Vin</th><th class="r">Årgang</th><th class="r xm">Antal</th><th class="r">Pris</th></tr></thead><tbody>' +
    rows.slice(0, 15).map(function (r) { return '<tr class="click" data-wine="' + e(r.w.id) + '"><td><b>' + e(r.w.producerRaw) + '</b> ' + e(r.w.label) + (r.ml !== 750 ? ' <span class="tag">' + K.sizeLabel(r.ml) + '</span>' : '') + '</td><td class="r num">' + (r.w.nv ? 'NV' : r.w.vintage) + '</td><td class="r num xm">' + r.qty + '</td><td class="r num">' + K.money(r.price) + '</td></tr>'; }).join('') +
    '</tbody></table></div>', { def: 'Pris pr. flaske.' }) + '</div>';
  // prisniveau som lodret liste, så intet skal scrolles sidelæns
  const pd = ui('va_pd', 'region');
  const reg = K.rank(it, pd).filter(function (r) { return r.items.some(function (i) { return i.price > 0; }); });
  const q = function (items, p) { const ps = []; items.forEach(function (i) { if (i.price > 0) for (let k = 0; k < i.qty; k++) ps.push(i.price); }); ps.sort(function (a, b) { return a - b; }); return ps.length ? ps[Math.min(ps.length - 1, Math.floor(p * (ps.length - 1) + 0.5))] : 0; };
  const gmax = Math.max.apply(null, reg.map(function (r) { return q(r.items, 1); }).concat([1]));
  const X = function (v) { return (100 * v / gmax).toFixed(1) + '%'; };
  h += '<div class="section">' + panel('Prisniveau pr. ' + K.DIMS[pd].label.toLowerCase(), '<div class="pl">' + reg.slice(0, 20).map(function (r) {
    const mn = q(r.items, 0), q1 = q(r.items, 0.25), md = q(r.items, 0.5), q3 = q(r.items, 0.75), mx = q(r.items, 1);
    return '<button type="button" class="pl-row"' + U.act(pd, r.key, r.items) + U.tipAttr(r.name + ': billigste ' + K.money(mn) + ' · median ' + K.money(md) + ' · dyreste ' + K.money(mx)) + '>' +
      '<span class="pl-n">' + e(r.name) + ' <span class="faint">' + K.priceCoverage(r.items).priced + ' fl.</span></span><span class="pl-v num">median <b>' + K.money(md) + '</b></span>' +
      '<span class="pl-b"><i style="left:' + X(mn) + ';width:calc(' + X(mx) + ' - ' + X(mn) + ')"></i><em style="left:' + X(q1) + ';width:calc(' + X(q3) + ' - ' + X(q1) + ')"></em><s style="left:' + X(md) + '"></s></span></button>';
  }).join('') + '</div>', { tools: U.select('va_pd', [['region', 'Region'], ['country', 'Land'], ['grape', 'Drue'], ['cls', 'Vintype'], ['producer', 'Producent']], pd), def: 'Stregen går fra billigste til dyreste flaske, kassen viser de midterste 50 %, og den mørke streg er medianen.' }) + '</div>';
  const hist = A.history || [];
  if (hist.length >= 2) {
    const xs = hist.map(function (s) { return K.date(s.d); });
    const rate = cur === 'DKK' ? K.settings().dkkRate : 1;
    h += '<div class="section">' + panel('Indkøbsværdi over tid', U.lines(xs, [{ name: 'Værdi', color: 'var(--accent)', ys: hist.map(function (s) { return rate * s.r.reduce(function (a, r) { return a + r[2] * (r[3] || 0); }, 0); }) }], { fmt: function (v) { return K.n0(v); } }), { def: 'Beholdning × registreret pris ved hver import (hele samlingen).' }) + '</div>';
  }
  return h;
};
P.priceChart = function (it) {
  const bands = K.rank(it, 'priceBand', 'bottles', { natural: true });
  return U.columns(bands.map(function (b) {
    const short = { 'Ingen pris': 'Ingen', 'Under 20 €': '<20', 'Over 150 €': '150+' };
    return { label: short[b.name] || b.name.replace(' €', ''), v: b.v, act: U.act('priceBand', b.key, b.items, 'Pris: ' + b.name), tip: b.name + ': ' + b.v + ' fl.', color: b.key === 'Ingen pris' ? 'var(--ink-3)' : 'var(--accent)' }; }), { h: 180, label: 'Prisfordeling' });
};


/* ================================================================ UDVIKLING */

/* graf, der følger »Vis top«-slideren live: én version pr. antal, slideren skifter mellem dem */
P.liveTop = function (keys, n, fn) {
  const mx = Math.min(15, keys.length);
  if (mx <= 1) return fn(n);
  let h = '<div data-frames-of="ud_n">';
  for (let nn = 1; nn <= mx; nn++) h += '<div data-frame="' + nn + '"' + (nn === Math.min(n, mx) ? '' : ' hidden') + '>' + fn(nn) + '</div>';
  return h + '</div>';
};
P.udvMain = function () {
  const db = A.db;
  let h = head('Udvikling', 'Hvordan samlingen har ændret sig år for år. Vælg hvad der skal fordeles på, og om du vil se beholdningen eller årets køb.');
  let dim = ui('ud_d', 'color');
  const inclR = false; // vine drukket på restaurant (forhandler »Restaurant«) tælles aldrig som køb
  const isR = function (p) { return /^restaurant$/i.test(p.store || ''); };
  const ef = K.eventFilter(K.filters);
  // »Restaurant«-køb er typisk vine drukket ude; de påvirker kun visningen af årets køb, ikke beholdningen.
  const purAll = db.purchases.filter(ef);
  let pur = purAll;
  let con = db.consumed.filter(ef);
  const persp = [];
  if (db.hasPurchases && db.hasConsumed) persp.push(['hold', 'Beholdning ved årets udgang']);
  if (db.hasPurchases) persp.push(['buy', 'Købt pr. år']);
  if (db.hasPurchases || db.bottleLevel) persp.push(['have', 'Nuværende flasker efter købsår']);
  if (db.hasConsumed) persp.push(['drunk', 'Drukket pr. år']);
  if (!persp.length) return h + '<div class="note">Udviklingen kræver CellarTrackers købshistorik (Purchase) og helst også forbrug (Consumed). ' + (A.src.mode === 'sync' ? 'Synkroniseringen henter dem, når de er tilgængelige; se <a href="#data" data-nav="data">Data & synk</a>.' : 'Upload dem under <a href="#data" data-nav="data">Data & synk</a>, eller sæt den automatiske synkronisering op.') + '</div>';
  let pv = ui('ud_p', persp[0][0]);
  if (!persp.some(function (x) { return x[0] === pv; })) pv = persp[0][0];
  if (pv === 'buy' && !inclR) pur = purAll.filter(function (p) { return !isR(p); });
  // beholdning tilbage i tid kan ikke opgøres pr. lokation (flasker flyttes), så her ses der bort fra lokationen
  const hasLocF = !!(K.filters.dims.location && K.filters.dims.location.vals.size);
  if (pv === 'hold' && hasLocF) { const ef2 = K.eventFilter(K.filters, true); pur = db.purchases.filter(ef2); con = db.consumed.filter(ef2); }
  const locNote = !hasLocF ? '' : pv === 'hold' ? 'Lokationsfilteret gælder ikke beholdningen tilbage i tid, fordi flasker flyttes mellem lokationer. Vælg »Nuværende flasker efter købsår« for at se det, der står på lokationen nu.' : pv === 'drunk' ? 'Lokationsfilteret gælder ikke drukne flasker.' : pv === 'buy' ? 'Med lokation valgt tælles kun købte flasker, der står på lokationen nu.' : '';
  const ev = function (e) { return { w: e.w, qty: e.qty, price: e.price || 0, ml: 750, loc: e.loc || '', store: e.store || '' }; };
  // Giver det valgte kun én kategori (fx filtreret på Hvid og fordelt på Farve), brydes der ned i den logiske underkategori.
  const distinct = function (d) { const g = K.DIMS[d].get, st = new Set(); pur.forEach(function (p) { st.add(g(ev(p))); }); A.view.forEach(function (i) { st.add(g(i)); }); return st.size; };
  const SUBDIM = { color: ['grape', 'region', 'producer'], cls: ['grape', 'region', 'producer'], country: ['region', 'appellation', 'producer'], region: ['subregion', 'appellation', 'producer', 'grape'], grape: ['region', 'producer'], producer: ['region', 'grape'], store: ['producer', 'region'] };
  let autoNote = '';
  if (dim !== 'total' && SUBDIM[dim] && distinct(dim) <= 1) {
    const alt = SUBDIM[dim].find(function (d) { return distinct(d) > 1; });
    if (alt) { autoNote = 'Dine filtre giver kun én ' + K.DIMS[dim].label.toLowerCase() + ', så udviklingen vises fordelt på ' + K.DIMS[alt].label.toLowerCase() + '.'; dim = alt; }
  }
  const get = dim === 'total' ? function () { return 'I alt'; } : K.DIMS[dim].get;
  const nowY = new Date().getFullYear();
  // tællinger pr. år og kategori
  const build = function (get) {
    const byY = new Map();
    const add = function (y, k, q) { if (!byY.has(y)) byY.set(y, new Map()); const m = byY.get(y); m.set(k, (m.get(k) || 0) + q); };
    let years = [];
    if (pv === 'drunk') {
      con.forEach(function (c) { if (c.drunk) add(c.date.getFullYear(), get(ev(c)), c.qty); });
      years = Array.from(byY.keys()).sort();
    } else if (pv === 'buy') {
      pur.forEach(function (p) { add(p.date.getFullYear(), get(ev(p)), p.qty); });
      years = Array.from(byY.keys()).sort();
    } else if (pv === 'have') {
      if (db.bottleLevel) A.view.forEach(function (i) { if (i.pdate) add(i.pdate.getFullYear(), get(i), i.qty); });
      else pur.forEach(function (p) { if (p.rem) add(p.date.getFullYear(), get(ev(p)), p.rem); });
      years = Array.from(byY.keys()).sort();
    } else {
      const delta = new Map();
      const dd = function (y, k, q) { if (!delta.has(y)) delta.set(y, new Map()); const m = delta.get(y); m.set(k, (m.get(k) || 0) + q); };
      pur.forEach(function (p) { dd(p.date.getFullYear(), get(ev(p)), p.qty); });
      con.forEach(function (c) { dd(c.date.getFullYear(), get(ev(c)), -c.qty); });
      const ys = Array.from(delta.keys()); const y0 = Math.min.apply(null, ys);
      const run = new Map();
      for (let y = y0; y <= nowY; y++) {
        (delta.get(y) || new Map()).forEach(function (q, k) { run.set(k, (run.get(k) || 0) + q); });
        run.forEach(function (q, k) { if (q > 0) add(y, k, q); });
        years.push(y);
      }
    }
    return { byY: byY, years: years };
  };
  const B0 = build(get); const byY = B0.byY; let years = B0.years;
  if (!years.length) return h + '<div class="empty">Ingen data matcher filtrene.</div>';
  if (pv !== 'hold') { const lo = years[0], hi = years[years.length - 1]; years = []; for (let y = lo; y <= hi; y++) years.push(y); }
  // de største kategorier, resten som Øvrige
  const tot = new Map();
  (pv === 'hold' ? [years[years.length - 1]] : years).forEach(function (y) { (byY.get(y) || new Map()).forEach(function (q, k) { tot.set(k, (tot.get(k) || 0) + q); }); });
  years.forEach(function (y) { (byY.get(y) || new Map()).forEach(function (q, k) { if (!tot.has(k)) tot.set(k, 0); }); });
  const D = dim === 'total' ? { label: 'I alt' } : K.DIMS[dim];
  let keys = Array.from(tot.keys()).sort(function (a, b) { return D.order ? D.order.indexOf(a) - D.order.indexOf(b) : tot.get(b) - tot.get(a); });
  const n = +ui('ud_n', 6);
  if (!D.order) keys = Array.from(tot.keys()).sort(function (a, b) { return tot.get(b) - tot.get(a); });
  const shown = keys.slice(0, n), hasOther = keys.length > n;
  const val = function (y, k) {
    const m = byY.get(y) || new Map();
    if (k === '…') { let s = 0; m.forEach(function (q, kk) { if (shown.indexOf(kk) < 0) s += q; }); return s; }
    return m.get(k) || 0;
  };
  const allKeys = shown.concat(hasOther ? ['…'] : []);
  const color = function (k, i) { return k === '…' ? 'var(--line-2)' : U.color(dim, k, i); };
  const nm = function (k) { return k === '…' ? 'Øvrige' : K.dimName(dim, k); };
  const ytot = function (y) { let s = 0; (byY.get(y) || new Map()).forEach(function (q) { s += q; }); return s; };
  const xs = years.map(function (y) { return (pv === 'buy' || pv === 'drunk') && y === nowY ? y + '*' : String(y); });
  const label = { hold: 'flasker i beholdningen ved årets udgang', buy: 'købte flasker i året', have: 'nuværende flasker købt i året', drunk: 'flasker drukket i året' }[pv];
  // værktøjslinje
  h += '<div class="toolbar">' + U.seg('ud_p', persp, pv) + '</div><div class="toolbar">' +
    '</div><div class="eyebrow" style="margin:4px 0 6px">Fordel på</div>' + U.chips('ud_d', [['total', 'I alt'], ['color', 'Farve'], ['cls', 'Vintype'], ['grape', 'Drue'], ['country', 'Land'], ['region', 'Region'], ['producer', 'Producent']].concat(db.hasStore ? [['store', 'Forhandler']] : []), dim) + '<div class="toolbar">' +
    (dim === 'total' ? '' : U.numSlider('ud_n', 1, 15, n, 'Vis top')) +
 '</div>';
  if (autoNote) h += '<div class="note" style="margin:0 0 14px">' + e(autoNote) + '</div>';
  if (locNote) h += '<div class="note" style="margin:0 0 14px">' + e(locNote) + '</div>';
  // 1: antal – én samlet graf, eller én lille graf pr. kategori med hver sin skala
  const series = shown.map(function (k, i) { return { name: nm(k), color: color(k, i), ys: years.map(function (y) { return val(y, k); }) }; });
  const vw = series.length > 1 ? ui('ud_v', 'samlet') : 'samlet';
  const vTools = series.length > 1 ? U.seg('ud_v', [['samlet', 'Én graf'], ['hver', 'Hver for sig']], vw) : '';
  const antDef = 'Antal ' + label + '.' + ((pv === 'buy' || pv === 'drunk') && years.indexOf(nowY) >= 0 ? ' * = år til dato.' : '') + (vw === 'hver' ? ' Hver graf har sin egen skala.' : '');
  const antal = vw === 'hver'
    ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:18px">' + series.map(function (se) {
        const tot = se.ys.reduce(function (a, v) { return a + v; }, 0);
        return '<div><div style="display:flex;justify-content:space-between;gap:8px;font-weight:700;font-size:14px;margin-bottom:2px"><span><span class="sw" style="background:' + se.color + ';display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px"></span>' + esc(se.name) + '</span><span class="faint num" style="font-weight:400">' + K.n0(se.ys[se.ys.length - 1]) + ' fl. i ' + years[years.length - 1] + '</span></div>' + U.lines(xs, [se], { h: 170, label: se.name + ' pr. år' }) + '</div>';
      }).join('') + '</div>'
    : P.liveTop(keys, n, function (nn) {
        const se = keys.slice(0, nn).map(function (k, i) { return { name: nm(k), color: color(k, i), ys: years.map(function (y) { return val(y, k); }) }; });
        return U.lines(xs, se, { label: 'Antal pr. år', h: se.length > 6 ? 380 : se.length > 4 ? 320 : 260 });
      });
  // 2: andel – som standard pr. vintype, uanset »Fordel på«
  const adm = dim === 'cls' || distinct('cls') <= 1 ? 'valgt' : ui('ud_ad', 'cls');
  let aKeys = allKeys, aVal = val, aCol = color, aNm = nm;
  if (adm === 'cls') {
    const BC = build(K.DIMS.cls.get);
    const present = new Set(); years.forEach(function (y) { (BC.byY.get(y) || new Map()).forEach(function (q, k) { if (q > 0) present.add(k); }); });
    aKeys = K.CLASS_ORDER.filter(function (k) { return present.has(k); }).concat(Array.from(present).filter(function (k) { return K.CLASS_ORDER.indexOf(k) < 0; }));
    aVal = function (y, k) { return (BC.byY.get(y) || new Map()).get(k) || 0; };
    aCol = function (k, i) { return U.color('cls', k, i); };
    aNm = function (k) { return K.dimName('cls', k); };
  }
  const groups = years.map(function (y) { return { x: String(y), parts: aKeys.map(function (k) { return { key: k, name: aNm(k), v: aVal(y, k) }; }) }; });
  const andel = U.stackCols(groups, aKeys, { color: aCol }) + '<div class="legend">' + aKeys.map(function (k, i) { return '<span><span class="sw" style="background:' + aCol(k, i) + '"></span>' + esc(aNm(k)) + '</span>'; }).join('') + '</div>';
  const aTools = dim === 'cls' || dim === 'total' ? '' : U.seg('ud_ad', [['cls', 'Vintype'], ['valgt', K.DIMS[dim] ? K.DIMS[dim].label : 'Valgt']], adm);
  if (vw === 'hver') h += '<div class="section" style="margin-top:0">' + panel('Antal', antal, { tools: vTools, def: antDef }) + '</div><div class="section">' + panel('Andel', andel, { tools: aTools, def: 'Hver søjle er 100 % af ' + label + '.' }) + '</div>';
  else h += '<div class="grid g2">' + panel('Antal', antal, { tools: vTools, def: antDef }) + panel('Andel', andel, { tools: aTools, def: 'Hver søjle er 100 % af ' + label + '.' }) + '</div>';
  // 3: lagkage for et valgt år
  const py = +ui('ud_y', years[years.length - 1]);
  const yy = years.indexOf(py) >= 0 ? py : years[years.length - 1];
  // i indeværende år viser beholdningsperspektivet de faktiske flasker i kælderen nu
  // én lagkage pr. år; slideren skifter mellem dem uden at tegne siden om
  const liveV = function (k) { return A.view.filter(function (i) { const kk = get(i); return k === '…' ? shown.indexOf(kk) < 0 : kk === k; }).reduce(function (a, i) { return a + i.qty; }, 0); };
  const fA = [], fB = [];
  years.forEach(function (y) {
    const live = pv === 'hold' && y === nowY;
    const parts = allKeys.map(function (k, i) { return { name: nm(k), v: live ? liveV(k) : val(y, k), color: color(k, i) }; });
    const hid = y === yy ? '' : ' hidden';
    fA.push('<div data-frame="' + y + '"' + hid + '><div class="faint" style="margin:-4px 0 10px">' + (live ? 'Nu: ' + K.n0(K.sum(A.view)) + ' flasker i kælderen i dag.' : y + ': ' + K.n0(ytot(y)) + ' ' + label + '.') + '</div>' + U.pie(parts, { label: 'Fordeling ' + y, part: 'chart' }) + '</div>');
    fB.push('<div data-frame="' + y + '"' + hid + '>' + U.pie(parts, { part: 'legend' }) + '</div>');
  });
  // slideren sidder under hjulet, så fingeren ikke dækker det, man kigger på
  h += '<div class="section">' + panel('Fordeling', '<div style="max-width:640px;margin:0 auto"><div data-frames-of="ud_y">' + fA.join('') + '</div>' + U.yearSlider('ud_y', years, yy, { frames: true }) + '<div data-frames-of="ud_y">' + fB.join('') + '</div></div>', { def: 'Træk i slideren, eller tryk ▶ for at se fordelingen ændre sig år for år.' });
  h += '</div>';
  // følg én drue, evt. i én region, år for år
  {
    const gG = K.DIMS.grape.get, gR = K.DIMS.region.get;
    const pool = pur.map(ev).concat(A.view);
    const gq = new Map(); pool.forEach(function (i) { const k = gG(i); if (k && k !== K.UNKNOWN) gq.set(k, (gq.get(k) || 0) + i.qty); });
    const grapes = Array.from(gq.keys()).sort(function (a, b) { return gq.get(b) - gq.get(a); });
    if (grapes.length) {
      let fg = ui('fo_g', grapes[0]); if (!gq.has(fg)) fg = grapes[0];
      const rq = new Map(); pool.forEach(function (i) { if (gG(i) === fg) { const k = gR(i); if (k && k !== K.UNKNOWN) rq.set(k, (rq.get(k) || 0) + i.qty); } });
      const regs = Array.from(rq.keys()).sort(function (a, b) { return rq.get(b) - rq.get(a); });
      let fr = ui('fo_r', '*'); if (fr !== '*' && !rq.has(fr)) fr = '*';
      const yearly = function (pred) {
        const m = new Map(); const a = function (y, q) { m.set(y, (m.get(y) || 0) + q); };
        if (pv === 'drunk') con.forEach(function (c) { if (c.drunk && pred(ev(c))) a(c.date.getFullYear(), c.qty); });
        else if (pv === 'buy') pur.forEach(function (p) { if (pred(ev(p))) a(p.date.getFullYear(), p.qty); });
        else if (pv === 'have') {
          if (db.bottleLevel) A.view.forEach(function (i) { if (i.pdate && pred(i)) a(i.pdate.getFullYear(), i.qty); });
          else pur.forEach(function (p) { if (p.rem && pred(ev(p))) a(p.date.getFullYear(), p.rem); });
        } else {
          const d = new Map(); const dd = function (y, q) { d.set(y, (d.get(y) || 0) + q); };
          pur.forEach(function (p) { if (pred(ev(p))) dd(p.date.getFullYear(), p.qty); });
          con.forEach(function (c) { if (pred(ev(c))) dd(c.date.getFullYear(), -c.qty); });
          let run = 0; for (let y = Math.min.apply(null, years.concat(Array.from(d.keys()))); y <= nowY; y++) { run += d.get(y) || 0; a(y, Math.max(0, run)); }
        }
        return years.map(function (y) { return m.get(y) || 0; });
      };
      const gName = K.dimName('grape', fg), rName = fr === '*' ? '' : K.dimName('region', fr);
      const lines = [{ name: gName + (fr === '*' ? '' : ' (alle)'), color: 'var(--accent)', ys: yearly(function (i) { return gG(i) === fg; }) }];
      if (fr !== '*') lines.push({ name: rName + ' · ' + gName, color: '#7B2433', ys: yearly(function (i) { return gG(i) === fg && gR(i) === fr; }) });
      const pct = lines.map(function (l) { return { name: l.name, color: l.color, ys: l.ys.map(function (v, i) { const t = ytot(years[i]); return t ? v / t : null; }), tips: l.ys.map(function (v, i) { const t = ytot(years[i]); return t ? K.n0(100 * v / t) + ' % (' + v + ' af ' + t + ' fl.)' : ''; }) }; });
      const last = lines[lines.length - 1].ys, lt = ytot(years[years.length - 1]);
      const title = (fr === '*' ? '' : rName + ' · ') + gName;
      const tools = '<label class="inl">Drue ' + U.select('fo_g', grapes.slice(0, 60).map(function (k) { return [k, K.dimName('grape', k)]; }), fg) + '</label>' +
        '<label class="inl">Region ' + U.select('fo_r', [['*', 'Alle regioner']].concat(regs.map(function (k) { return [k, K.dimName('region', k)]; })), fr) + '</label>';
      h += '<div class="section">' + panel('Følg en drue', '<div class="toolbar">' + tools + '</div>' +
        '<div class="faint" style="margin:-4px 0 10px">' + e(title) + ': <b style="color:var(--ink)">' + K.n0(last[last.length - 1]) + ' fl.</b> i ' + years[years.length - 1] + (lt ? ' · ' + K.n0(100 * last[last.length - 1] / lt) + ' % af ' + label : '') + '</div>' +
        '<div class="grid g2"><div><div class="eyebrow" style="margin-bottom:6px">Antal flasker</div>' + U.lines(xs, lines, { label: 'Antal ' + title }) + '</div>' +
        '<div><div class="eyebrow" style="margin-bottom:6px">Andel</div>' + U.lines(xs, pct, { pct: true, label: 'Andel ' + title }) + '</div></div>',
        { def: 'Følger valget foroven (' + { hold: 'beholdning ved årets udgang', buy: 'købt pr. år', have: 'nuværende flasker efter købsår', drunk: 'drukket pr. år' }[pv] + ') og de globale filtre. Vælger du en region, vises både druen i alt og druen i regionen.' }) + '</div>';
    }
  }
  // gennemsnitspris pr. købt flaske, år for år
  const gc = K.DIMS.cls.get;
  const canHold = db.hasPurchases && db.hasConsumed;
  const prm = canHold ? ui('pr_mode', 'buy') : 'buy';
  let pe;
  if (prm === 'hold') {
    // beholdningen ved hvert års udgang: hver drukket flaske fjernes fra det ældste køb af samme vin (FIFO), resten bærer sin købspris
    const evs = [];
    purAll.forEach(function (p) { evs.push({ d: p.date, t: 0, p: p }); });
    con.forEach(function (c) { evs.push({ d: c.date, t: 1, c: c }); });
    evs.sort(function (a, b) { return a.d - b.d || a.t - b.t; });
    const q = new Map(); pe = [];
    const snap = function (y) { const agg = new Map(); q.forEach(function (l) { l.forEach(function (u) { if (u.pr > 0) { const key = u.k + '|' + u.pr; agg.set(key, (agg.get(key) || 0) + 1); } }); }); agg.forEach(function (n, key) { const i = key.lastIndexOf('|'); pe.push({ y: y, k: key.slice(0, i), q: n, pr: +key.slice(i + 1) }); }); };
    let cy = evs.length ? evs[0].d.getFullYear() : nowY;
    evs.forEach(function (x) {
      const y = x.d.getFullYear(); while (y > cy) { snap(cy); cy++; }
      if (x.t === 0) { const id = x.p.w.id; if (!q.has(id)) q.set(id, []); for (let i = 0; i < x.p.qty; i++) q.get(id).push({ pr: x.p.price || 0, k: gc(ev(x.p)) }); }
      else { const l = q.get(x.c.w.id); for (let i = 0; i < x.c.qty && l && l.length; i++) l.shift(); }
    });
    while (cy <= nowY) { snap(cy); cy++; }
  } else pe = db.hasPurchases ? purAll.filter(function (p) { return !isR(p) && p.price > 0; }).map(function (p) { return { y: p.date.getFullYear(), k: gc(ev(p)), q: p.qty, pr: p.price }; })
    : A.view.filter(function (i) { return i.pdate && i.price > 0; }).map(function (i) { return { y: i.pdate.getFullYear(), k: gc(i), q: i.qty, pr: i.price }; });
  if (pe.length) {
    const rate = K.settings().currency === 'DKK' ? K.settings().dkkRate : 1;
    const yv = pe.map(function (x) { return x.y; }); const pys = [];
    for (let y = Math.min.apply(null, yv); y <= Math.max.apply(null, yv); y++) pys.push(y);
    const avg = function (fn) { return pys.map(function (y) { let s = 0, n = 0; pe.forEach(function (x) { if (x.y === y && fn(x)) { s += x.q * x.pr; n += x.q; } }); return n ? s / n * rate : null; }); };
    const cnt = function (fn) { return pys.map(function (y) { let n = 0; pe.forEach(function (x) { if (x.y === y && fn(x)) n += x.q; }); return n; }); };
    const unit = rate === 1 ? ' €' : ' kr.';
    const mk = function (name, col, fn) { const a = avg(fn), c = cnt(fn); return { name: name, color: col, ys: a, tips: a.map(function (v, i) { return v === null ? '' : K.n0(v) + unit + ' i snit (' + c[i] + ' fl.)'; }) }; };
    // altid Alle + vintyper, uafhængigt af »Fordel på«; valget huskes
    const ck = K.CLASS_ORDER.filter(function (k) { return pe.some(function (x) { return x.k === k; }); }).concat(Array.from(new Set(pe.map(function (x) { return x.k; }))).filter(function (k) { return K.CLASS_ORDER.indexOf(k) < 0; }));
    const cc = function (k, i) { return U.color('cls', k, i); };
    if (!A.ui.pr_sel_cls) A.ui.pr_sel_cls = ['*'];
    const sel = A.ui.pr_sel_cls;
    const ser = (sel.indexOf('*') >= 0 ? [mk('Alle', 'var(--ink)', function () { return true; })] : [])
      .concat(ck.map(function (k, i) { return sel.indexOf(k) >= 0 ? mk(K.dimName('cls', k), cc(k, i), function (x) { return x.k === k; }) : null; }).filter(Boolean));
    const tog = '<div class="toolbar" style="gap:6px">' + [['*', 'Alle', 'var(--ink)']].concat(ck.map(function (k, i) { return [k, K.dimName('cls', k), cc(k, i)]; })).map(function (o) {
      const on = sel.indexOf(o[0]) >= 0;
      return '<button type="button" class="fbtn' + (on ? ' loc' : '') + '" data-act="pr-tog" data-dim="cls" data-k="' + e(o[0]) + '" aria-pressed="' + on + '"><span class="sw" style="background:' + o[2] + '"></span>' + e(o[1]) + '</button>';
    }).join('') + '</div>';
    const mtog = canHold ? '<div class="toolbar">' + U.seg('pr_mode', [['buy', 'Købt i året'], ['hold', 'Beholdningen ved årets udgang']], prm) + '</div>' : '';
    h += '<div class="section">' + panel(prm === 'hold' ? 'Gennemsnitspris pr. flaske i beholdningen' : 'Gennemsnitspris pr. købt flaske', mtog + tog + (ser.length ? U.lines(pys.map(String), ser, { fmt: function (v) { return K.n0(v) + unit; }, label: 'Gennemsnitspris pr. år', minW: 1100, fit: true }) : '<div class="empty">Vælg mindst én linje.</div>'),
      { def: (prm === 'hold' ? 'Snit af alle flasker i kælderen ved årets udgang, efter deres købspris; kun flasker med registreret pris. Hver drukket flaske er fjernet fra det ældste køb af samme vin.' : 'Vægtet med antal flasker; kun køb med registreret pris' + (db.hasPurchases ? ', uden »Restaurant«' : ' (kun nuværende flasker)') + '.') + ' Tryk på knapperne for at vise eller skjule linjer: »Alle« er alle flasker samlet, de øvrige er vintyper.' }) + '</div>';
  }
  if (pv === 'hold') {
    const recon = ytot(nowY), actual = hasLocF ? (function () { const f = K.cloneFilters(K.filters); delete f.dims.location; return K.sum(A.all.filter(K.filterFn(f))); })() : K.sum(A.view);
    h += '<div class="note" style="margin-top:14px">Beholdningen er regnet ud som køb minus afgang år for år. ' + (Math.abs(recon - actual) > 2 ? 'Udregningen giver ' + K.n0(recon) + ' fl. i dag, mens kælderen faktisk har ' + K.n0(actual) + ' fl. Forskellen skyldes typisk flasker uden registreret køb eller afgang.' : 'Den stemmer med den faktiske beholdning i dag (' + K.n0(actual) + ' fl.).') + '</div>';
  } else if (pv === 'have') {
    h += '<div class="note" style="margin-top:14px">Viser kun de flasker, du har nu, fordelt på det år de blev købt. Drukket indgår ikke. Med CellarTrackers forbrugsdata (Consumed) kan dashboardet vise den faktiske beholdning år for år.</div>';
  }
  return h;
};


/* ================================================================ SAMLEDE FANER */

const subnav = function (key, opts, dflt) { return '<div class="subnav noprint">' + U.seg(key, opts, ui(key, dflt)) + '</div>'; };
P.udforsk = function () {
  const v = ui('uf', 'geografi');
  const opts = [['geografi', 'Geografi'], ['druer', 'Druer & vintyper'], ['producenter', 'Producenter']].concat(A.db.hasPurchases ? [['forhandlere', 'Forhandlere']] : []);
  return subnav('uf', opts, 'geografi') + (P[v] || P.geografi)();
};

/* ---------------------------------------------------------------- forhandlere: alle køb gennem tiden */
P.forhandlere = function () {
  let h = head('Forhandlere', 'Hvor du har købt dine vine, ud fra CellarTracker. ' + filterNote());
  if (!A.db.hasPurchases) return h + '<div class="note">Kræver købshistorikken (Purchase) fra CellarTracker.</div>';
  const scope = ui('fh_s', 'all'); // all = alle køb gennem tiden, now = flaskerne i kælderen nu
  const ef = K.eventFilter(K.filters);
  const isRest = function (st) { return /^restaurant$/i.test(st || ''); };
  const m = new Map();
  const add = function (st, w, q, price, d) {
    if (!st || isRest(st)) return;
    if (!m.has(st)) m.set(st, { k: st, q: 0, val: 0, pq: 0, dates: new Set(), y0: 9999, y1: 0, prod: new Set() });
    const o = m.get(st); o.q += q; o.prod.add(w.producer);
    if (d) { const y = d.getFullYear(); o.dates.add(K.date(d)); o.y0 = Math.min(o.y0, y); o.y1 = Math.max(o.y1, y); }
    if (price > 0) { o.val += q * price; o.pq += q; }
  };
  if (scope === 'now') A.view.forEach(function (i) { add(i.store, i.w, i.qty, i.price, i.pdate); });
  else A.db.purchases.filter(ef).forEach(function (p) { add(p.store, p.w, p.qty, p.price, p.date); });
  const known = Array.from(m.values()).sort(function (a, b) { return b.q - a.q; });
  if (!known.length) return h + '<div class="toolbar">' + U.seg('fh_s', [['all', 'Alle køb gennem tiden'], ['now', 'Flasker jeg har nu']], scope) + '</div>' + noData();
  h += '<div class="toolbar">' + U.seg('fh_s', [['all', 'Alle køb gennem tiden'], ['now', 'Flasker jeg har nu']], scope) + '</div>';
  h += U.kpis([
    { v: K.n0(known.length), l: 'Forhandlere' },
    { v: e(known[0].k), l: 'Mest brugte', s: K.n0(known[0].q) + ' fl.' + (known[0].y0 < 9999 ? ' siden ' + known[0].y0 : '') }
  ]);
  const meas = ui('fh_m', 'q');
  const key = { q: function (r) { return r.q; }, val: function (r) { return r.val; }, avg: function (r) { return r.pq ? r.val / r.pq : 0; } }[meas] || function (r) { return r.q; };
  const fmt = meas === 'q' ? function (v) { return K.n0(v) + ' fl.'; } : function (v) { return K.money(v); };
  const top = known.slice().filter(function (r) { return meas !== 'avg' || r.pq >= 3; }).sort(function (a, b) { return key(b) - key(a); }).slice(0, 15);
  const mx = Math.max.apply(null, top.map(key).concat([1]));
  const bars = '<div class="bars">' + top.map(function (r) {
    return '<button type="button" data-store="' + e(r.k) + '" class="bar-row" style="all:unset;box-sizing:border-box;width:100%;cursor:pointer;display:grid;grid-template-columns:minmax(90px,38%) 1fr auto;gap:10px;align-items:center;padding:4px 0">' +
      '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + e(r.k) + '</span>' +
      '<span style="background:var(--line);border-radius:3px;height:12px;position:relative;overflow:hidden"><i style="position:absolute;inset:0 auto 0 0;width:' + (100 * key(r) / mx).toFixed(1) + '%;background:var(--accent);border-radius:3px"></i></span>' +
      '<span class="num" style="min-width:56px;text-align:right">' + fmt(key(r)) + '</span></button>';
  }).join('') + '</div>';
  h += '<div class="section">' + panel('Største forhandlere', bars, { tools: U.seg('fh_m', [['q', 'Flasker'], ['val', 'Spenderet'], ['avg', 'Gns. pris']], meas), def: (meas === 'avg' ? 'Kun forhandlere med mindst 3 flasker med pris. ' : '') + 'Tryk på en forhandler for at se, hvad du har købt der.' }) + '</div>';
  const all = ui('fh_all', '');
  const tb = '<div class="tw"><table class="dv" style="table-layout:fixed;width:100%"><colgroup><col style="width:auto"><col style="width:64px"><col class="xm" style="width:52px"><col style="width:84px"><col class="xm" style="width:80px"><col style="width:72px"></colgroup><thead><tr><th>Forhandler</th><th class="r">Flasker</th><th class="r xm">Køb</th><th class="r">Spenderet</th><th class="r xm">Gns. pris</th><th class="r">Periode</th></tr></thead><tbody>' +
    (all ? known : known.slice(0, 20)).map(function (r) {
      return '<tr class="click" data-store="' + e(r.k) + '"><td style="overflow-wrap:anywhere;min-width:0"><b>' + e(r.k) + '</b><div class="faint" style="font-size:.8rem">' + r.prod.size + ' producent' + (r.prod.size === 1 ? '' : 'er') + '</div></td>' +
        '<td class="r num">' + K.n0(r.q) + '</td><td class="r num xm">' + (r.dates.size || '–') + '</td><td class="r num">' + (r.val ? K.money(r.val) : '–') + '</td><td class="r num xm">' + (r.pq ? K.money(r.val / r.pq) : '–') + '</td>' +
        '<td class="r num">' + (r.y0 < 9999 ? r.y0 + (r.y1 !== r.y0 ? '–' + String(r.y1).slice(2) : '') : '–') + '</td></tr>';
    }).join('') + '</tbody></table></div>' + (known.length > 20 ? '<div style="margin-top:10px"><button class="link" data-seg="fh_all" data-val="' + (all ? '' : '1') + '">' + (all ? 'Vis kun top 20' : 'Vis alle ' + known.length + ' forhandlere') + '</button></div>' : '');
  h += '<div class="section">' + panel('Alle forhandlere', tb, { def: (scope === 'now' ? 'Flasker, der står i kælderen nu, efter hvor de er købt.' : 'Alle køb gennem tiden.') + ' Flasker = antal flasker. Køb = antal forskellige dage, du har købt der. Spenderet = antal × pris pr. flaske. Periode = årene for første og seneste køb. Tryk på en forhandler for at se købene.' }) + '</div>';
  return h;
};
P.showStore = function (st) {
  const ef = K.eventFilter(K.filters);
  const buys = K.mergeBuys(A.db.purchases.filter(ef).filter(function (p) { return p.store === st; })).sort(function (a, b) { return b.date - a.date; });
  const now = A.view.filter(function (i) { return i.store === st; });
  const tq = buys.reduce(function (a, p) { return a + p.qty; }, 0), tv = buys.reduce(function (a, p) { return a + p.qty * (p.price || 0); }, 0);
  let h = '<div class="eyebrow">Forhandler</div><h2 style="margin:4px 0 4px">' + e(st) + '</h2><p class="muted" style="margin:0 0 16px">' + K.n0(tq) + ' fl. købt · ' + K.money(tv) + ' spenderet · ' + K.n0(K.sum(now)) + ' fl. i kælderen nu</p>';
  h += '<div class="tw"><table class="dv"><thead><tr><th>Vin</th><th class="r">Antal</th><th class="r">Pris pr. fl.</th></tr></thead><tbody>';
  let lastY = null;
  buys.forEach(function (p) {
    const y = p.date.getFullYear();
    if (y !== lastY) { h += '<tr><td colspan="3" style="background:var(--bg);font-weight:700;padding-top:12px">' + y + '</td></tr>'; lastY = y; }
    h += '<tr class="click" data-wine="' + e(p.w.id) + '"><td><b>' + e(p.w.producerRaw) + '</b> ' + e(p.w.label) + ' ' + (p.w.nv ? 'NV' : p.w.vintage) + '<div class="faint" style="font-size:.8rem">' + K.date(p.date) + '</div></td><td class="r num">' + p.qty + '</td><td class="r num">' + (p.price ? K.money(p.price) : '–') + '</td></tr>';
  });
  h += '</tbody></table></div>';
  if (!buys.length) h += '<div class="empty">Ingen køb registreret hos denne forhandler i det aktuelle udsnit.</div>';
  A.drawer(h);
};
P.udvikling = function () {
  const v = ui('udv', 'udvikling');
  return subnav('udv', [['udvikling', 'Udvikling'], ['vaerdi', 'Værdi & priser'], ['analyse', 'Analyse'], ['aar', 'Dit vinår']], 'udvikling') + (v === 'vaerdi' ? P.vaerdi() : v === 'analyse' ? P.analyse() : v === 'aar' ? P.vinaar() : P.udvMain());
};

/* ================================================================ CELLAR LAB */

P.lab = function () {
  const it = A.view;
  let h = head('Cellar Lab', 'Alt beregnes på de valgte filtre og er klikbart ned på enkeltvine.' + (K.activeFilterCount() ? ' ' + filterNote() : ''));
  if (!it.length) return h + noData();
  h += '<nav class="toolbar" style="margin-bottom:18px">' + [['lab-depth', 'Bredde og dybde'], ['lab-vert', 'Vertikaler'], ['lab-hor', 'Horisontaler'], ['lab-vint', 'Årgangsunivers'], ['lab-builder', 'Analysebygger']].map(function (x) { return '<a class="btn sm" href="#lab" data-act="jump" data-to="' + x[0] + '">' + x[1] + '</a>'; }).join('') + '</nav>';
  h += P.depth(it);
  h += '<div class="section" id="lab-vert">' + panel('Vertikaler', P.verticalMatrix(it, false), { def: 'Samme vin (producent + navn) i mindst to forskellige årgange. Specialcuvéer har eget navn og slås ikke sammen med standardcuvéen. NV tæller ikke som årgang.' }) + '</div>';
  h += P.horizontals(it);
  h += P.vintUniverse(it);
  h += '<div class="section">' + P.builder(it) + '</div>';
  return h;
};
P.builder = function (it) {
  const dims = U.dimOptions(A.db);
  const r = ui('b_r', 'region'), c = ui('b_c', 'grape'), m = ui('b_m', 'bottles'), v = ui('b_v', 'heat'), mode = ui('b_p', 'abs'), n = +ui('b_n', 15);
  const recipes = [
    ['Hvilke druer har jeg fra hver region?', 'region', 'grape', 'bottles', 'heat', 'abs'],
    ['Hvor har jeg brugt flest penge?', 'region', '', 'value', 'heat', 'abs'],
    ['Hvor er vinene dyrest?', 'country', 'cls', 'avgPrice', 'heat', 'abs'],
    ['Hvad står hvor i kælderen?', 'location', 'cls', 'bottles', 'stack', 'abs'],
    ['Hvilke årgange har jeg fra mine producenter?', 'producer', 'vintage', 'bottles', 'heat', 'abs'],
    ['Hvilke lande dominerer hver vintype?', 'cls', 'country', 'bottles', 'heat', 'row']
  ].filter(function (x) { return (x[1] !== 'location' || A.db.hasLoc); });
  const lbl = function (k) { const d = dims.find(function (x) { return x[0] === k; }); return d ? d[1].toLowerCase() : k; };
  const mName = { bottles: 'antal flasker', wines: 'antal vine', value: 'indkøbsværdi', avgPrice: 'gennemsnitspris pr. flaske', producers: 'antal producenter', liters: 'liter' }[m];
  const q = (c && c !== r) ? 'Du ser ' + mName + ' for hver ' + lbl(r) + ', delt op på ' + lbl(c) + '.' : 'Du ser ' + mName + ' for hver ' + lbl(r) + '.';
  let body = '<p style="margin:0 0 10px">Stil dit eget spørgsmål til kælderen ved at krydse to ting, fx <i>region</i> og <i>drue</i>. Start med et af eksemplerne, og skru så selv på valgene.</p>' +
    '<div class="hzopt" style="margin-bottom:12px">' + recipes.map(function (x) { const on = r === x[1] && (c || '') === x[2] && m === x[3]; return '<button type="button" class="fbtn' + (on ? ' loc' : '') + '" data-act="lab-recipe" data-r="' + x[1] + '" data-c="' + x[2] + '" data-m="' + x[3] + '" data-v="' + x[4] + '" data-p="' + x[5] + '">' + e(x[0]) + '</button>'; }).join('') + '</div>' +
    '<div class="note" style="margin:0 0 12px">' + e(q) + ' Tryk på et felt for at se vinene bag tallet.</div>' +
    '<div class="eyebrow" style="margin:0 0 4px">Byg selv</div>' +
    '<div class="toolbar"><label class="inl">Rækker ' + U.select('b_r', dims, r) + '</label><label class="inl">Kolonner ' + U.select('b_c', [['', '(ingen)']].concat(dims.filter(function (d) { return d[0] !== r; })), c === r ? '' : c) + '</label>' +
    '<label class="inl">Måling ' + U.select('b_m', [['bottles', 'Flasker'], ['wines', 'Unikke vine'], ['value', 'Indkøbsværdi'], ['avgPrice', 'Gns. pris'], ['producers', 'Producenter'], ['liters', 'Liter']], m) + '</label>' +
    U.numSlider('b_n', 3, 40, n, 'Vis top') +
    (c && c !== r ? U.seg('b_v', [['heat', 'Heatmap'], ['stack', 'Stablet 100 %']], v) + (v === 'heat' ? U.seg('b_p', [['abs', 'Antal'], ['row', 'Række-%'], ['col', 'Kolonne-%'], ['total', 'Af alt']], mode) : '') : '') + '</div>';
  if (!c || c === r) {
    body += U.bars(it, r, { measure: m, top: n });
  } else if (v === 'stack') {
    const rows = K.rank(it, r).slice(0, n); const cols = K.rank(it, c).slice(0, 8).map(function (x) { return x.key; });
    body += '<div class="bars">' + rows.map(function (row) {
      const tot = K.sum(row.items);
      const parts = cols.map(function (k, i) { const s = row.items.filter(function (x) { return K.DIMS[c].get(x) === k; }); return s.length ? '<button type="button" style="flex:' + K.sum(s) + ';background:' + U.color(c, k, i) + '" data-reg="' + U.reg(s, row.name + ' × ' + K.dimName(c, k)) + '"' + U.tipAttr(row.name + ' · ' + K.dimName(c, k) + ': ' + K.sum(s) + ' fl. (' + K.pct(K.sum(s) / tot) + ')') + '></button>' : ''; }).join('');
      const rest = row.items.filter(function (x) { return cols.indexOf(K.DIMS[c].get(x)) < 0; });
      return '<div style="display:grid;grid-template-columns:minmax(90px,30%) 1fr 50px;gap:10px;align-items:center;font-size:.86rem"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + e(row.name) + '</span><div class="stack" style="height:16px">' + parts + (rest.length ? '<button type="button" style="flex:' + K.sum(rest) + ';background:var(--line-2)" data-reg="' + U.reg(rest, row.name + ' · øvrige') + '"></button>' : '') + '</div><span class="num faint" style="text-align:right">' + tot + '</span></div>';
    }).join('') + '</div><div class="legend">' + cols.map(function (k, i) { return '<span><span class="sw" style="background:' + U.color(c, k, i) + '"></span> ' + e(K.dimName(c, k)) + '</span>'; }).join('') + '<span><span class="sw" style="background:var(--line-2)"></span> Øvrige</span></div><div class="faint" style="font-size:.78rem;margin-top:6px">Hver række summerer til 100 % af rækkens flasker.</div>';
  } else {
    body += U.heat(it, r, c, { measure: m, mode: m === 'avgPrice' ? 'abs' : mode, topR: n, topC: Math.min(9, n) });
  }
  return '<div id="lab-builder">' + panel('Analysebygger', body) + '</div>';
};
P.depth = function (it) {
  const per = Array.from(K.group(it, function (i) { return i.w.id; }).values());
  const buckets = [1, 2, 3, 4, 5, 6].map(function (b) { const g = per.filter(function (x) { const q = K.sum(x); return b === 6 ? q >= 6 : q === b; }); return { b: b, n: g.length, q: g.reduce(function (a, x) { return a + K.sum(x); }, 0), items: [].concat.apply([], g) }; });
  const tot = K.sum(it), wines = per.length;
  let body = '';
  // bredde vs dybde pr. producent
  const pr = Array.from(K.group(it, 'producer')).map(function (x) { const s = K.stats(x[1]); return { k: x[0], items: x[1], s: s, depth: s.bottles / (s.cuvees || 1) }; }).filter(function (x) { return x.s.bottles >= 3; });
  const br = pr.slice().sort(function (a, b) { return b.s.cuvees - a.s.cuvees || b.s.vintages - a.s.vintages; }).slice(0, 8);
  const dp = pr.slice().sort(function (a, b) { return b.depth - a.depth || b.s.bottles - a.s.bottles; }).slice(0, 8);
  const tbl = function (list, col) { return '<div class="tw"><table><thead><tr><th>Producent</th><th class="r">Fl.</th><th class="r">Cuvéer</th><th class="r">Årg.</th></tr></thead><tbody>' + list.map(function (x) { return '<tr class="click"' + U.act('producer', x.k, x.items) + '><td>' + e(x.k) + '</td><td class="r num">' + x.s.bottles + '</td><td class="r num"' + (col === 'b' ? ' style="font-weight:600"' : '') + '>' + x.s.cuvees + '</td><td class="r num">' + x.s.vintages + '</td></tr>'; }).join('') + '</tbody></table></div>'; };
  body += '<div class="grid g2"><div><h3 style="font-size:.95rem;margin-bottom:6px">Bredde: flest forskellige cuvéer</h3>' + tbl(br, 'b') + '</div><div><h3 style="font-size:.95rem;margin-bottom:6px">Dybde: flest flasker pr. cuvée</h3>' + tbl(dp, 'd') + '</div></div><div class="faint" style="font-size:.78rem;margin-top:6px">Producenter med mindst 3 flasker.</div>';
  return '<div class="section" id="lab-depth">' + panel('Bredde og dybde', body) + '</div>';
};
P.horizontals = function (it) {
  const crit = ui('h_c', 'appellation');
  const ys = Array.from(new Set(it.filter(function (i) { return !i.w.nv; }).map(function (i) { return i.w.vintage; }))).sort(function (a, b) { return b - a; });
  const y = ui('h_y', 'all');
  const lab = { appellation: 'Samme appellation og årgang, forskellige producenter', grape: 'Samme drue og årgang, forskellige regioner', producer: 'Samme producent og årgang, forskellige marker/cuvéer', region: 'Samme region og årgang, forskellige producenter' };
  const keyOf = { appellation: function (w) { return w.appellation; }, grape: function (w) { return w.master; }, producer: function (w) { return w.producer; }, region: function (w) { return w.regionKey; } }[crit];
  const varOf = { appellation: function (w) { return w.producer; }, grape: function (w) { return w.regionKey; }, producer: function (w) { return w.cuvee; }, region: function (w) { return w.producer; } }[crit];
  const g = new Map();
  it.forEach(function (i) { if (i.w.nv || (y !== 'all' && i.w.vintage !== +y)) return; const k = keyOf(i.w); if (!k || k === K.UNKNOWN) return; const kk = i.w.vintage + '\u0001' + k; (g.get(kk) || g.set(kk, []).get(kk)).push(i); });
  const groups = Array.from(g).map(function (x) { return { y: x[0].split('\u0001')[0], k: x[0].split('\u0001')[1], items: x[1], n: new Set(x[1].map(function (i) { return varOf(i.w); })).size }; }).filter(function (x) { return x.n >= 2; })
    .sort(function (a, b) { return b.n - a.n || K.sum(b.items) - K.sum(a.items); });
  const nm = function (k) { return crit === 'region' ? K.dimName('region', k) : k; };
  let body = '<div class="hzopt">' + Object.keys(lab).map(function (k) { return '<button type="button" class="fbtn' + (k === crit ? ' loc' : '') + '" data-seg="h_c" data-val="' + k + '">' + e(lab[k]) + '</button>'; }).join('') + '</div><div class="toolbar">' + U.select('h_y', [['all', 'Alle årgange']].concat(ys.map(function (v) { return [String(v), String(v)]; })), String(y)) + '</div>';
  body += groups.length ? '<div class="grid g2">' + groups.slice(0, 12).map(function (gr) {
    const wl = U.wineRows(gr.items).sort(function (a, b) { return a.w.producer.localeCompare(b.w.producer, 'da'); });
    return '<div style="border:1px solid var(--line);border-radius:var(--r);padding:12px 14px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><b>' + e(nm(gr.k)) + ' ' + gr.y + '</b><span class="faint num">' + gr.n + ' ' + (crit === 'grape' ? 'regioner' : crit === 'producer' ? 'cuvéer' : 'producenter') + '</span></div>' +
      wl.map(function (r) { return '<div class="click" data-wine="' + e(r.w.id) + '" style="cursor:pointer;font-size:.86rem;display:flex;justify-content:space-between;gap:8px;padding:2px 0"><span>' + e(r.w.producerRaw) + ' <span class="muted">' + e(r.w.label) + '</span>' + (crit === 'grape' ? ' <span class="faint">· ' + e(r.w.regionDa) + '</span>' : '') + '</span><span class="num faint">' + r.qty + ' fl.' + (r.price ? ' · ' + K.n0(r.price) + ' €' : '') + '</span></div>'; }).join('') + '</div>';
  }).join('') + '</div>' + (groups.length > 12 ? '<div class="faint" style="margin-top:6px">' + groups.length + ' kandidater i alt; viser de 12 bredeste.</div>' : '') : '<div class="empty">Ingen kandidater med de valgte kriterier.</div>';
  return '<div class="section" id="lab-hor">' + panel('Horisontaler og tematiske smagninger', body, { def: 'Sammenlignelige vine fra samme årgang, fundet med faste regler ud fra registrerede data. Ingen kvalitetsvurdering.' }) + '</div>';
};
P.vintUniverse = function (it) {
  const num = []; it.forEach(function (i) { if (!i.w.nv) for (let k = 0; k < i.qty; k++) num.push(i.w.vintage); });
  num.sort(function (a, b) { return a - b; });
  const nv = K.sum(it.filter(function (i) { return i.w.nv; }));
  const cnt = new Map(); num.forEach(function (v) { cnt.set(v, (cnt.get(v) || 0) + 1); });
  const mode = Array.from(cnt).sort(function (a, b) { return b[1] - a[1]; })[0];
  const mean = num.reduce(function (a, b) { return a + b; }, 0) / (num.length || 1);
  const sd = Math.sqrt(num.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / (num.length || 1));
  const cut = +ui('vu_cut', 2020);
  const after = num.filter(function (v) { return v >= cut; }).length;
  const hd = ui('vu_d', 'region');
  let body = U.vintages(it) + (mode ? '<div style="margin-top:8px"><span class="faint">Mest repræsenteret:</span> <b>' + mode[0] + '</b> (' + mode[1] + ' fl.)</div>' : '');
  body += '<div style="margin-top:16px">' + U.select('vu_d', [['region', 'Årgang × region'], ['grape', 'Årgang × drue'], ['producer', 'Årgang × producent'], ['color', 'Årgang × farve']], hd) + '</div><div style="margin-top:8px">' + U.heat(it, hd, 'vintage', { topR: 14, topC: 22 }) + '</div>';
  return '<div class="section" id="lab-vint">' + panel('Årgangsunivers', body) + '</div>';
};
P.diversityPanel = function (it) {
  const rows = ['producer', 'region', 'country', 'grape', 'appellation', 'vineyard'].map(function (d) {
    const base = d === 'appellation' || d === 'vineyard' ? it.filter(function (i) { return d === 'appellation' ? i.w.appellation : i.w.vineyard; }) : it;
    return { d: d, x: K.diversity(base, d), base: K.sum(base) };
  });
  const body = '<div class="tw"><table class="dv"><thead><tr><th>Dimension</th><th class="r">Kategorier</th><th class="r xm">25 %</th><th class="r">50 %</th><th class="r xm">75 %</th><th class="r xm">90 %</th><th class="r">Top 1</th><th class="r xm">Top 3</th><th class="r xm">Top 10</th><th class="r xm">Shannon H</th><th class="r xm">Effektivt antal</th><th class="r xm">HHI</th></tr></thead><tbody>' +
    rows.map(function (r) { const x = r.x; return '<tr><td>' + K.DIMS[r.d].label + (r.base !== K.sum(it) ? ' <span class="faint xm">(' + r.base + ' fl. med kendt værdi)</span>' : '') + '</td><td class="r num">' + x.n + '</td><td class="r num xm">' + x.c25 + '</td><td class="r num">' + x.c50 + '</td><td class="r num xm">' + x.c75 + '</td><td class="r num xm">' + x.c90 + '</td><td class="r num">' + K.pct(x.t1) + '</td><td class="r num xm">' + K.pct(x.t3) + '</td><td class="r num xm">' + K.pct(x.t10) + '</td><td class="r num xm">' + K.n2(x.H) + '</td><td class="r num xm">' + K.n1(x.eff) + '</td><td class="r num xm">' + K.n2(x.HHI * 100) + '</td></tr>'; }).join('') +
    '</tbody></table></div><div class="faint" style="font-size:.78rem;margin-top:6px">25–90 %: hvor mange af de største kategorier der tilsammen dækker andelen af flaskerne. H = −Σ pᵢ ln pᵢ over flaskefordelingen; effektivt antal = e^H; HHI = Σ pᵢ² (×100). Ukendt appellation/mark er udeladt. Beskrivende, ikke en karakter.</div>';
  const pd = ui('dv_d', 'region');
  const d = K.diversity(it, pd); let c = 0; const tot = K.sum(it) || 1;
  const pts = d.rank.map(function (r) { c += r.v; return c / tot; });
  const par = U.lines(d.rank.map(function (r, i) { return String(i + 1); }), [{ name: 'Kumuleret', color: 'var(--accent)', ys: pts, tips: d.rank.map(function (r, i) { return '#' + (i + 1) + ' ' + r.name + ': ' + K.pct(pts[i]); }) }], { pct: true, max: 1, h: 200 });
  return '<div class="section" id="lab-div">' + panel('Diversitet og koncentration', body + '<div style="margin-top:18px" class="toolbar"><b>Pareto-kurve</b>' + U.select('dv_d', [['region', 'Regioner'], ['producer', 'Producenter'], ['grape', 'Druer'], ['country', 'Lande']], pd) + '</div>' + par) + '</div>';
};
P.rare = function (it) {
  const a = ui('rr_a', 'country'), b = ui('rr_b', 'grape');
  const g = new Map();
  it.forEach(function (i) { const k = K.DIMS[a].get(i) + '\u0001' + K.DIMS[b].get(i); (g.get(k) || g.set(k, []).get(k)).push(i); });
  const list = Array.from(g).map(function (x) { return { k: x[0].split('\u0001'), items: x[1], n: K.sum(x[1]) }; }).filter(function (x) { return x.n <= 2 && x.k[1] !== K.UNKNOWN; }).sort(function (x, y) { return x.n - y.n || K.dimName(a, x.k[0]).localeCompare(K.dimName(a, y.k[0]), 'da'); });
  const body = '<div class="toolbar">' + U.select('rr_a', [['country', 'Land'], ['region', 'Region']], a) + ' × ' + U.select('rr_b', [['grape', 'Drue'], ['cls', 'Vintype'], ['color', 'Farve']], b) + '<span class="faint">' + list.length + ' kombinationer med 1–2 flasker</span></div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:6px">' + list.slice(0, 60).map(function (x) { return '<button class="chip" style="cursor:pointer;padding-right:11px" data-reg="' + U.reg(x.items, K.dimName(a, x.k[0]) + ' × ' + K.dimName(b, x.k[1])) + '">' + e(K.dimName(a, x.k[0])) + ' × <b>' + e(K.dimName(b, x.k[1])) + '</b> <span class="num faint">' + x.n + '</span></button>'; }).join('') + '</div>';
  return '<div class="section" id="lab-rare">' + panel('Sjældne kombinationer i din samling', body, { def: 'Kombinationer du kun har én eller to flasker af. Sjælden i din kælder – ikke nødvendigvis i verden.' }) + '</div>';
};
P.overlap = function (it) {
  const pr = Array.from(K.group(it, 'producer')).map(function (x) { return { k: x[0], items: x[1], regs: K.rank(x[1], 'region'), apps: new Set(x[1].filter(function (i) { return i.w.appellation; }).map(function (i) { return i.w.appellation; })).size, vys: new Set(x[1].filter(function (i) { return i.w.vineyard; }).map(function (i) { return i.w.vineyard; })).size }; });
  const multi = pr.filter(function (p) { return p.regs.length > 1; });
  const deep = pr.filter(function (p) { return p.apps + p.vys > 2; }).sort(function (a, b) { return (b.apps + b.vys) - (a.apps + a.vys); }).slice(0, 10);
  const body = '<div class="grid g2"><div><h3 style="font-size:.95rem;margin-bottom:6px">Producenter registreret i flere regioner</h3>' + (multi.length ? multi.map(function (p) { return '<div style="padding:3px 0;font-size:.88rem"><button class="link"' + U.act('producer', p.k, p.items) + '>' + e(p.k) + '</button> <span class="muted">' + p.regs.map(function (r) { return e(r.name) + ' (' + r.v + ')'; }).join(', ') + '</span></div>'; }).join('') : '<div class="faint">Ingen.</div>') + '<div class="faint" style="font-size:.78rem;margin-top:6px">»Region ikke angivet« er en manglende registrering, ikke en ekstra region.</div></div>' +
    '<div><h3 style="font-size:.95rem;margin-bottom:6px">Mark- og appellationsdybde</h3><div class="tw"><table><thead><tr><th>Producent</th><th class="r">Appellationer</th><th class="r">Marker</th><th class="r">Fl.</th></tr></thead><tbody>' + deep.map(function (p) { return '<tr class="click"' + U.act('producer', p.k, p.items) + '><td>' + e(p.k) + '</td><td class="r num">' + p.apps + '</td><td class="r num">' + p.vys + '</td><td class="r num">' + K.sum(p.items) + '</td></tr>'; }).join('') + '</tbody></table></div></div></div>';
  return '<div class="section" id="lab-overlap">' + panel('Producentoverlap og markdybde', body) + '</div>';
};

/* ================================================================ VINKORT */

P.vinkort = function () {
  const custom = A.route.items;
  const items = custom || A.view;
  const priv = ui('wl_priv', 'guest');
  const filtered = !custom && K.activeFilterCount() > 0;
  const scopeText = custom ? (A.route.title || 'Udvalgt udsnit') : filtered ? P.filterDesc() : 'Hele samlingen';
  let h = '<div class="noprint">' + head('Vinkort', 'Vintype › land og region › producent › årgang, billigste først inden for samme årgang. Udskriv eller gem som PDF fra browseren.',
    '<button class="btn pri" data-act="print">Udskriv / gem som PDF</button>') + (A.src.mode === 'demo' ? '<div class="note" style="margin-bottom:12px">I forhåndsvisningen kan browseren ikke udskrive. Det virker i den installerede version.</div>' : '') +
    (custom ? '<div class="note" style="margin-bottom:12px">Vinkort over <b>' + e(scopeText) + '</b>. <button class="link" data-act="wl-clear">Vis hele samlingen</button></div>' :
      filtered ? '<div class="note" style="margin-bottom:12px">Vinkortet viser kun det, der passer til dine filtre: <b>' + e(scopeText) + '</b>. <button class="link" data-unf="#all">Nulstil filtrene</button> for hele samlingen.</div>' : '') +
    '<div class="toolbar">' + U.seg('wl_priv', [['guest', 'Til gæster'], ['private', 'Med pris og lokation']], priv) + '</div>' +
    (A.src.mode === 'sync' && !A.src.live ? '<div class="note warn">Synkroniseringen er ikke opdateret. Kortet er dannet fra sidste gyldige beholdning (' + K.date(A.src.status && A.src.status.lastSuccess, true) + ').</div>' : '') + '</div>';
  if (!items.length) return h + '<div class="empty">Der er ingen vine i det valgte udsnit, så der er intet vinkort at vise.</div>';
  h += P.wineList(items, { priv: priv === 'private', scope: scopeText });
  return h;
};
P.filterDesc = function () {
  const f = K.filters; const parts = [];
  Object.keys(f.dims).forEach(function (d) { const v = f.dims[d]; if (!v.vals.size) return; parts.push((v.mode === 'out' ? 'uden ' : '') + Array.from(v.vals).map(function (k) { return K.dimName(d, k); }).join(', ')); });
  if (f.vintage) parts.push('årgang ' + f.vintage.join('–'));
  if (f.price) parts.push('pris ' + K.n0(f.price[0]) + '–' + (f.price[1] > 1e8 ? '' : K.n0(f.price[1])) + ' €');
  return parts.join(' · ') || 'Hele samlingen';
};
P.wineList = function (items, opts) {
  const lines = new Map();
  items.forEach(function (i) {
    const k = i.w.id + '|' + i.ml;
    if (!lines.has(k)) lines.set(k, { w: i.w, ml: i.ml, qty: 0, price: 0, pq: 0, pv: 0, locs: {} });
    const l = lines.get(k); l.qty += i.qty; if (i.loc) l.locs[i.loc] = (l.locs[i.loc] || 0) + i.qty;
    if (i.price > 0) { l.pq += i.qty; l.pv += i.qty * i.price; l.price = l.pv / l.pq; }
  });
  const sec = new Map();
  lines.forEach(function (l) {
    const s = l.w.cls, c = l.w.countryDa, r = l.w.regionDa;
    if (!sec.has(s)) sec.set(s, new Map()); const cm = sec.get(s);
    if (!cm.has(c)) cm.set(c, new Map()); const rm = cm.get(c);
    if (!rm.has(r)) rm.set(r, []); rm.get(r).push(l);
  });
  const order = K.CLASS_ORDER.filter(function (s) { return sec.has(s); });
  const cmp = function (a, b) { return a.localeCompare(b, 'da'); };
  const total = items.reduce(function (a, i) { return a + i.qty; }, 0);
  const now = new Date();
  let h = '<article class="wl"><header class="wl-head"><h1>Vinkort</h1><div class="sub">' + e(opts.scope) + ' · ' + K.n0(total) + ' flasker · ' + now.toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' }) + '</div></header>';
  h += '<nav class="wl-toc noprint">' + order.map(function (s) { return '<a href="#vinkort" data-act="wl-jump" data-to="wl-' + K.fold(s).replace(/[^a-z]/g, '') + '">' + e(K.CLASS_TITLE[s]) + '</a>'; }).join('') + '</nav>';
  order.forEach(function (s) {
    h += '<section class="wl-sec" id="wl-' + K.fold(s).replace(/[^a-z]/g, '') + '"><h2>' + e(K.CLASS_TITLE[s]) + '</h2><div class="orn">❦</div>';
    Array.from(sec.get(s).keys()).sort(cmp).forEach(function (c) {
      const rm = sec.get(s).get(c);
      Array.from(rm.keys()).sort(function (a, b) { return a === 'Ikke nærmere angivet' ? 1 : b === 'Ikke nærmere angivet' ? -1 : cmp(a, b); }).forEach(function (r) {
        h += '<div class="wl-reg"><h3>' + e(c) + (r === 'Ikke nærmere angivet' ? '' : ' <span>—</span> ' + e(r)) + '</h3>';
        const pm = new Map();
        rm.get(r).forEach(function (l) { if (!pm.has(l.w.producerRaw)) pm.set(l.w.producerRaw, []); pm.get(l.w.producerRaw).push(l); });
        Array.from(pm.keys()).sort(cmp).forEach(function (pn) {
          const ls = pm.get(pn).sort(function (a, b) { return (a.w.nv === b.w.nv ? (a.w.nv ? 0 : a.w.vintage - b.w.vintage) : a.w.nv ? -1 : 1) || ((a.price > 0 ? a.price : 1e9) - (b.price > 0 ? b.price : 1e9)) || cmp(a.w.label, b.w.label) || a.ml - b.ml; });
          h += '<div class="wl-prod"><h4>' + e(pn) + '</h4>' + ls.map(function (l) {
            const grape = l.w.varietal && l.w.varietal !== K.UNKNOWN ? l.w.varietal : l.w.master;
            return '<div class="wl-line' + (opts.priv ? ' priv' : '') + '" data-wine="' + e(l.w.id) + '"><span class="yr">' + (l.w.nv ? 'NV' : l.w.vintage) + '</span>' +
              '<span class="d">' + e(l.w.label) + (l.ml !== 750 ? '<span class="sz">' + K.sizeLabel(l.ml) + '</span>' : '') +
              (opts.priv && Object.keys(l.locs).length ? '<span class="lc">' + e(Object.keys(l.locs).map(function (k) { return k + ' ' + l.locs[k]; }).join(', ')) + '</span>' : '') + '</span>' +
              '<span class="g">' + e(grape === K.UNKNOWN ? '' : grape) + '</span>' +
              (opts.priv ? '<span class="pr">' + (l.price > 0 ? K.money(l.price) : '–') + '</span>' : '') +
              '<span class="q">' + l.qty + ' fl.</span></div>';
          }).join('') + '</div>';
        });
        h += '</div>';
      });
    });
    h += '</section>';
  });
  h += '<footer class="wl-foot">Beholdning pr. ' + (A.src.mode === 'sync' ? K.date(A.src.status && A.src.status.lastSuccess, true) : K.date(A.src.imported, true)) + ' · ' + lines.size + ' vine · ' + K.n0(total) + ' flasker</footer></article>';
  return h;
};

/* ================================================================ MAD OG VIN */


/* ================================================================ DATA & SYNK */

/* valg af Gemini-model med test, så man kan prøve en skarpere model uden at røre Apps Scriptet */
P.data = function () {
  const s = K.settings(); const db = A.db;
  let h = head('Data & synkronisering', 'Du registrerer alt i CellarTracker. Dashboardet læser kun dine data og gemmer en dateret observation, hver gang beholdningen ændrer sig.');
  if (A.notice) h += '<div class="note warn" style="margin-bottom:16px">' + e(A.notice) + '</div>';
  // status
  const st = A.src.status || {};
  const lastLog = (A.log || [])[0];
  h += '<div class="grid g2">' + panel('Status', '<dl class="kv"><dt>Kilde</dt><dd>' + e({ sync: 'Automatisk synkronisering fra CellarTracker', local: 'Importeret fil i denne browser', demo: 'Forhåndsvisning (indlejret eksport)', none: 'Ingen data' }[A.src.mode]) + '</dd>' +
    (A.src.mode === 'sync' ? '<dt>Seneste vellykkede</dt><dd>' + K.date(st.lastSuccess, true) + (A.src.live ? '' : ' <span class="tag">ikke opdateret</span>') + '</dd><dt>Seneste forsøg</dt><dd>' + K.date(st.lastAttempt, true) + (lastLog && !lastLog.ok ? ' <span class="tag" style="color:var(--bad)">fejlede</span>' : '') + '</dd><dt>Næste</dt><dd>' + e(A.src.next || '') + '</dd>' : '') +
    (A.src.mode === 'local' ? '<dt>Importeret</dt><dd>' + K.date(A.src.imported, true) + '</dd>' : '') +
    '<dt>Beholdning</dt><dd>' + K.n0(K.sum(A.all)) + ' fl. · ' + db.wines.size + ' vine</dd><dt>Observationer</dt><dd>' + (A.history || []).length + (A.history && A.history.length ? ' (første ' + K.date(A.history[0].d) + ')' : '') + '</dd></dl>' +
    (A.src.mode === 'sync' ? '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-act="sync-now"' + (A.syncing ? ' disabled' : '') + '>' + (A.syncing ? 'Henter …' : 'Opdater nu') + '</button></div>' : '') +
    (A.syncMsg ? '<div class="note" style="margin-top:10px">' + e(A.syncMsg) + '</div>' : '') +
    (A.src.pendingList ? '<div class="note warn" style="margin-top:10px">En ny eksport med ' + (A.src.pendingList.info && A.src.pendingList.info.bottles) + ' fl. (mod ' + (A.src.pendingList.info && A.src.pendingList.info.previous) + ' fl.) venter på godkendelse, fordi faldet er usædvanligt stort. <button class="link" data-act="approve-pending">Godkend den</button></div>' : '')) +
    panel('Datakilder', P.sourceMatrix()) + '</div>';
  // staged import
  if (A.staged) h += '<div class="section">' + P.stagedView() + '</div>';
  // sync setup + upload
  h += '<div class="grid g2 section">' + panel('Automatisk synkronisering', '<p class="muted" style="margin-top:0">Et lille Google Apps Script i din egen Google-konto henter dine data fra CellarTracker hver nat og ved »Opdater nu«. Vejledningen står i <span class="mono">kaelder/README.md</span>; scriptet ligger i <span class="mono">kaelder/apps-script/Kaelder.gs</span>.</p>' +
    '<div style="display:grid;gap:8px"><label>Webapp-URL<br><input type="url" id="cfg-url" value="' + e(s.syncUrl) + '" placeholder="https://script.google.com/macros/s/…/exec" style="width:100%"></label>' +
    '<label>Nøgle<br><input type="password" id="cfg-key" value="' + e(s.syncKey) + '" placeholder="fra loggen efter setup" style="width:100%" autocomplete="off"></label>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-act="cfg-save">Gem og hent</button>' + (s.syncUrl ? '<button class="btn" data-act="cfg-clear">Afbryd synkronisering</button>' : '') + '</div>' +
    '<div class="faint" style="font-size:.78rem">URL og nøgle gemmes kun i denne browser. Brug samme værdier på mobilen.</div></div>') +
    panel('Importér filer manuelt', '<p class="muted" style="margin-top:0">Eksportér fra CellarTracker (My Cellar › Wines › Export › CSV) og vælg filen her. Du kan også vælge flere filer på én gang: Individual Bottles (lokation), Purchased (køb) og Consumed (forbrug). Filtypen genkendes automatisk.</p>' +
      (A.src.mode === 'sync' ? '<div class="note">Synkroniseringen er slået til, så filer herfra bruges ikke. Afbryd synkroniseringen for at bruge filer.</div>' :
        '<label class="btn"><input type="file" id="file-in" accept=".csv,text/csv" multiple hidden> Vælg CSV-filer …</label><div id="drop" style="margin-top:10px;border:1px dashed var(--line-2);border-radius:var(--r);padding:18px;text-align:center;color:var(--ink-3)">… eller slip filerne her</div>')) + '</div>';
  // settings
  h += '<div class="grid g2 section">' + panel('Indstillinger', '<div style="display:grid;gap:12px">' +
    '<label>Dit navn<br><input type="text" data-act="cfg-owner" value="' + e(s.owner || '') + '" placeholder="fx Pelle" maxlength="30" autocomplete="given-name" style="width:100%;max-width:260px"><br><span class="faint" style="font-size:13px">Bruges i titlen: »' + e(K.appTitle()) + '«. Tomt felt giver »Mine vine«.</span></label>' +
    '<div>Lokationer i lejligheden<br>' + (db.hasLoc ? '<div style="display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:4px">' + db.locations.filter(Boolean).map(function (l) { return '<label class="inl"><input type="checkbox" data-act="cfg-wk" value="' + e(l) + '"' + ((s.weekendLocations || []).indexOf(l) >= 0 ? ' checked' : '') + '> ' + e(l) + '</label>'; }).join('') + '</div><span class="faint" style="font-size:13px">Knappen »Lejligheden« i filterlinjen viser alle vine på de valgte lokationer.</span>' : '<span class="faint">Kræver lokationsdata fra CellarTracker (Individual Bottles).</span>') + '</div>' +
    '<label>Visningsvaluta<br>' + U.select('cfg-cur', [['EUR', 'EUR (kildens valuta)'], ['DKK', 'DKK']], s.currency, ' data-act="cfg-cur"') + (s.currency === 'DKK' ? ' kurs <input type="number" step="0.01" value="' + s.dkkRate + '" data-act="cfg-rate" style="width:90px"> kr. pr. € <span class="faint">(fast kurs du selv angiver)</span>' : '') + '</label>' +
    '</div>') +
    panel('Producentgrupper', P.aliasEditor(), { def: 'Rå navne fra CellarTracker samlet under ét gruppenavn i ranglister og analyser. Vinkortet bruger altid det oprindelige navn. Ingen automatiske sammenlægninger.' }) + '</div>';
  // log
  h += '<div class="section">' + panel('Importlog', (A.log || []).length ? '<div class="tw"><table><thead><tr><th>Tidspunkt</th><th>Resultat</th><th>Detaljer</th></tr></thead><tbody>' + A.log.slice(0, 20).map(function (l) {
    const t = l.tables ? Object.keys(l.tables).map(function (k) { const x = l.tables[k]; return k + ': ' + (x.error ? 'fejl' : x.rows + ' rækker'); }).join(' · ') : (l.files || []).map(function (f) { return f.table + ' (' + f.rows + ')'; }).join(' · ');
    return '<tr><td class="num">' + K.date(l.time, true) + '</td><td>' + (l.ok ? '<span style="color:var(--good)">OK</span>' : '<span style="color:var(--bad)">Fejl</span>') + (l.observation ? ' · ' + e(l.observation) : '') + '</td><td>' + e(t) + (l.error ? '<br><span style="color:var(--bad)">' + e(l.error) + '</span>' : '') + (l.warnings && l.warnings.length ? '<br><span class="muted">' + e(l.warnings.join(' ')) + '</span>' : '') + '</td></tr>';
  }).join('') + '</tbody></table></div>' : '<div class="faint">Ingen importer endnu.</div>') + '</div>';
  // backup + control
  h += '<div class="grid g2 section">' + panel('Sikkerhedskopi', '<p class="muted" style="margin-top:0">Gem alt, hvad denne browser har (filer, historik, grupper, indstillinger undtagen nøglen), og gendan det på en anden enhed.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="backup">Hent sikkerhedskopi</button><label class="btn"><input type="file" id="restore-in" accept=".json" hidden> Gendan …</label></div>') +
    panel('Kontroltal', P.controls()) + '</div>';
  return h;
};
P.sourceMatrix = function () {
  const db = A.db;
  const row = function (name, ok, txt, fn) { return '<tr><td>' + name + '</td><td>' + (ok ? '<span style="color:var(--good)">●</span> ' : '<span class="faint">○</span> ') + e(txt) + '</td><td class="muted">' + fn + '</td></tr>'; };
  return '<div class="tw"><table><thead><tr><th>CT-tabel</th><th>Status</th><th>Gør muligt</th></tr></thead><tbody>' +
    row('List (beholdning)', !!db.tables.List, db.tables.List ? db.tables.List + ' rækker' : 'mangler', 'Alt grundlæggende') +
    row('Inventory (flasker)', db.bottleLevel, db.bottleLevel ? db.tables.Inventory + ' flasker' : db.tables.Inventory ? 'indlæst, men stemmer ikke' : 'ikke indlæst', 'Lokation, bin, lejligheden') +
    row('Purchase (køb)', db.hasPurchases, db.hasPurchases ? (db.tables.Purchase || db.purchases.length) + ' køb' : 'ikke indlæst', 'Købshistorik og forhandlere') +
    row('Consumed (afgang)', db.hasConsumed, db.hasConsumed ? db.consumed.length + ' hændelser' : 'ikke indlæst', 'Forbrug, køb mod drukket') +
    row('Notes (smagninger)', db.notes.length > 0, db.notes.length ? db.notes.length + ' scores' : 'ingen scores', 'Egne scores (senere)') +
    '</tbody></table></div>' + (db.warnings.length ? '<div class="note warn" style="margin-top:10px">' + e(db.warnings.join(' ')) + '</div>' : '') +
    (db.hasLoc ? '' : '<div class="faint" style="font-size:.78rem;margin-top:8px">Lokationsfilteret er skjult, indtil lokationer findes i data. Der gættes ikke på placeringer.</div>');
};
P.stagedView = function () {
  const s = A.staged;
  let b = '';
  if (s.files.length) b += '<p>Genkendte filer: ' + s.files.map(function (f) { return '<b>' + e(f.name) + '</b> (' + f.table + ', ' + f.rows + ' rækker, ' + f.cols + ' kolonner)'; }).join(', ') + '</p>';
  if (s.errors.length) b += '<div class="note bad">' + s.errors.map(e).join('<br>') + '</div>';
  if (s.summary) {
    b += '<dl class="kv" style="margin:12px 0"><dt>Flasker</dt><dd class="num">' + K.n0(s.summary.bottles) + (s.prev ? ' (før: ' + K.n0(s.prev.bottles) + ')' : '') + '</dd><dt>Unikke vine</dt><dd class="num">' + s.summary.wines + '</dd><dt>Indkøbsværdi</dt><dd class="num">' + K.money(s.summary.value, 2) + '</dd><dt>Uden pris</dt><dd class="num">' + s.summary.zero + ' fl.</dd>' +
      (s.prev ? '<dt>Observeret ændring</dt><dd>+' + s.diff.up + ' / −' + s.diff.down + ' fl. · ' + s.diff.added + ' nye vine · ' + s.diff.gone + ' udgået <span class="faint">(nettoændring, ikke køb/forbrug)</span></dd>' : '') + '</dl>';
    if (s.warnings.length) b += '<div class="note warn">' + s.warnings.map(e).join('<br>') + '</div>';
    b += '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn pri" data-act="import-ok">Godkend import</button><button class="btn" data-act="import-cancel">Annullér</button></div>';
  } else b += '<button class="btn" data-act="import-cancel">Luk</button>';
  return panel('Kontrollér importen før den erstatter beholdningen', b);
};
P.aliasEditor = function () {
  const al = K.aliases();
  const raws = Array.from(new Set(A.all.map(function (i) { return i.w.producerRaw; }))).sort(function (a, b) { return a.localeCompare(b, 'da'); });
  return '<div class="tw" style="margin-bottom:10px"><table><thead><tr><th>Rå navn</th><th>Gruppe</th><th></th></tr></thead><tbody>' + Object.keys(al).map(function (k) { return '<tr><td>' + e(k) + '</td><td><b>' + e(al[k]) + '</b></td><td class="r"><button class="link" data-act="alias-del" data-k="' + e(k) + '">fjern</button></td></tr>'; }).join('') + '</tbody></table></div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap"><select id="al-raw" style="max-width:220px">' + raws.map(function (r) { return '<option>' + e(r) + '</option>'; }).join('') + '</select><input type="text" id="al-grp" placeholder="Gruppenavn" style="width:150px"><button class="btn sm" data-act="alias-add">Tilføj</button></div>';
};
P.controls = function () {
  const it = A.all; const s = K.stats(it);
  const halves = K.sum(it.filter(function (i) { return i.ml !== 750; }));
  const per = Array.from(K.group(it, function (i) { return i.w.id; }).values());
  return '<dl class="kv"><dt>Flasker (Quantity)</dt><dd class="num">' + s.bottles + '</dd><dt>Unikke iWine</dt><dd class="num">' + s.wines + '</dd><dt>Rå producentnavne / grupper</dt><dd class="num">' + K.group(it, 'producerRaw').size + ' / ' + s.producers + '</dd>' +
    '<dt>Lande / regioner</dt><dd class="num">' + s.countries + ' / ' + s.regions + '</dd><dt>Indkøbsværdi</dt><dd class="num">' + K.n2(s.value) + ' EUR</dd><dt>Med pris / nulpris</dt><dd class="num">' + s.priced + ' / ' + s.zero + '</dd>' +
    '<dt>Gns. pris (kendte)</dt><dd class="num">' + K.n2(s.avg) + ' EUR</dd><dt>Andre formater end 75 cl</dt><dd class="num">' + halves + '</dd><dt>Volumen</dt><dd class="num">' + K.n2(K.MEASURES.liters.fn(it)) + ' l</dd>' +
    '<dt>Vinposter med 1 / ≥2 fl.</dt><dd class="num">' + per.filter(function (x) { return K.sum(x) === 1; }).length + ' / ' + per.filter(function (x) { return K.sum(x) > 1; }).length + '</dd></dl>';
};

/* ================================================================ handlinger */

P.act = function (act, t, ev) {
  const s = K.settings();
  switch (act) {
    case 'back': A.goBack(); break;
    case 'tg': t.closest('tbody').classList.toggle('open'); break;
    case 'tg-all': { const tw = t.closest('.toolbar').nextElementSibling; tw.querySelectorAll('tbody.grp').forEach(function (b) { b.classList.toggle('open', t.dataset.open === '1'); }); } break;
    case 'jump': ev.preventDefault(); { const el = document.getElementById(t.dataset.to); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } break;
    case 'wl-jump': ev.preventDefault(); { const el = document.getElementById(t.dataset.to); if (el) el.scrollIntoView({ behavior: 'smooth' }); } break;
    case 'prof-filter': A.addFilter(A.route.dim, A.route.key); A.go(A.profileSection() || 'overblik'); break;
    case 'prof-wl': { const g = K.DIMS[A.route.dim].get; A.go('vinkort', { items: A.view.filter(function (i) { return g(i) === A.route.key; }), title: K.dimName(A.route.dim, A.route.key) }); } break;
    case 'csv-view': A.downloadCSV(A.view); break;
    case 'wl-view': A.go('vinkort'); break;
    case 'wl-clear': A.route = { page: 'vinkort' }; A.render(); break;
    case 'print': window.print(); break;
    case 'mv-box': { const pl = P.mvPlan(); const k = t.dataset.key, i = +t.dataset.k; const en = pl.sel[k]; const cur = en ? en.n : 0; const n = cur >= i ? i - 1 : i;
      if (n <= 0) delete pl.sel[k]; else if (en) en.n = n; else { const x = P.mvKeyParts(k); pl.sel[k] = { n: n, toBase: P.mvQty(x.to, x.id, x.ml) }; }
      // planen over listen kan få en ny linje: hold den trykkede boks samme sted på skærmen
      const y0 = t.getBoundingClientRect().top;
      P.mvSave(pl); A.render();
      const nb = document.querySelector('.mvb[data-key="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"][data-k="' + i + '"]');
      if (nb) window.scrollBy(0, nb.getBoundingClientRect().top - y0); } break;
    case 'mv-del': { const pl = P.mvPlan(); delete pl.sel[t.dataset.key]; P.mvSave(pl); A.render(); } break;
    case 'mv-swap': { const pl = P.mvPlan(); const a = pl.a; pl.a = pl.b; pl.b = a; P.mvSave(pl); A.render(); } break;
    case 'mv-side': if (t.tagName === 'SELECT') { const pl = P.mvPlan(); pl[t.dataset.side] = t.value; if (pl.a === pl.b) pl[t.dataset.side === 'a' ? 'b' : 'a'] = P.mvSides().map(function (o) { return o[0]; }).find(function (v) { return v !== t.value; }); P.mvSave(pl); A.render(); } break;
    case 'mv-clear': { if (!confirm(t.dataset.done ? 'Fjern de flytninger, der er gennemført?' : 'Ryd hele flytteplanen?')) break; const pl = P.mvPlan(); Object.keys(pl.sel).forEach(function (k) { if (!t.dataset.done || P.mvDone(k, pl.sel[k])) delete pl.sel[k]; }); P.mvSave(pl); A.render(); } break;
    case 'mv-copy': { const txt = P.mvText(); const ok = function () { t.textContent = 'Kopieret ✓'; setTimeout(function () { t.textContent = 'Kopiér listen'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, function () { P.mvCopyFallback(txt); ok(); }); else { P.mvCopyFallback(txt); ok(); } } break;
    case 'cmp': {
      const ns = t.dataset.ns; const boxes = document.querySelectorAll('[data-act="cmp"][data-ns="' + ns + '"]');
      const vals = []; boxes.forEach(function (b) { if (b.checked) vals.push(b.value); });
      A.ui[ns + '_cs'] = vals.slice(0, 4).join('\u0001'); A.render(); break;
    }
    case 'vu-cut': A.ui.vu_cut = t.value; A.render(); break;
    case 'sync-now': A.syncNow(); break;
    case 'approve-pending': fetch(s.syncUrl + '?action=approve&key=' + encodeURIComponent(s.syncKey)).then(function (r) { return r.json(); }).then(function (p) { if (p.ok) { K.store.set('lastPayload', p); A.usePayload(p, true); A.syncMsg = 'Eksporten er godkendt.'; } A.render(); }); break;
    case 'cfg-save': {
      const url = document.getElementById('cfg-url').value.trim(), key = document.getElementById('cfg-key').value.trim();
      if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { A.syncMsg = 'URL\'en skal være din Apps Script-webapp (https://script.google.com/macros/s/…/exec).'; A.render(); break; }
      K.saveSettings({ syncUrl: url, syncKey: key }); A.syncMsg = '';
      A.load().then(function () { A.refresh(); }); break;
    }
    case 'cfg-clear': K.saveSettings({ syncUrl: '', syncKey: '' }); K.store.del('lastPayload'); A.load().then(function () { A.refresh(); }); break;
    case 'cfg-wk': { const v = []; document.querySelectorAll('[data-act="cfg-wk"]').forEach(function (b) { if (b.checked) v.push(b.value); }); K.saveSettings({ weekendLocations: v }); A.pushSettings(); A.renderFilters(); } break;
    case 'mad-loc': { const l = t.dataset.loc; const cur = K.filters.dims.location; const vals = cur && cur.mode === 'in' ? new Set(cur.vals) : new Set(); if (l === '*') vals.clear(); else if (l === '#wk') { vals.clear(); (K.settings().weekendLocations || []).forEach(function (x) { if (A.db.locations.indexOf(x) >= 0) vals.add(x); }); } else { const wk = (K.settings().weekendLocations || []).filter(function (x) { return A.db.locations.indexOf(x) >= 0; }); if (vals.has(l)) vals.delete(l); else vals.add(l); } A.setFilter('location', vals, 'in'); } break;
    case 'cfg-owner': K.saveSettings({ owner: t.value.trim().slice(0, 30) }); A.setTitle(); A.pushSettings(); A.render(); break;
    case 'cfg-cur': K.saveSettings({ currency: t.value }); A.refresh(); break;
    case 'cfg-rate': K.saveSettings({ dkkRate: +t.value || 7.46 }); A.refresh(); break;
    case 'alias-add': case 'alias-del': {
      const al = K.aliases();
      if (act === 'alias-add') { const r = document.getElementById('al-raw').value, g = document.getElementById('al-grp').value.trim(); if (!g) return; al[r] = g; }
      else delete al[t.dataset.k];
      K.store.set('aliases', al);
      if (s.syncUrl) A.post({ action: 'aliases', aliases: al }).catch(function () { });
      A.load().then(function () { A.refresh(); }); break;
    }
    case 'import-ok': A.approveImport(); break;
    case 'import-cancel': A.staged = null; A.render(); break;
    case 'backup': {
      const o = { app: 'min-kaelder', time: new Date().toISOString(), tables: K.store.get('tables', null), history: K.store.get('history', []), catalog: K.store.get('catalog', {}), aliases: K.store.get('aliases', null), log: K.store.get('log', []), settings: Object.assign({}, K.settings(), { syncKey: '' }) };
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' })); a.download = 'min-kaelder-backup-' + o.time.slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); break;
    }
    case 'of-tog': { const key = 'of_sel_' + ui('of_d', 'cuvee'); const cur = (A.ui[key] || []).slice(); const k = t.dataset.k; const i = cur.indexOf(k); if (i >= 0) cur.splice(i, 1); else cur.push(k); A.ui[key] = cur; A.render(); } break;
    case 'go-drukket': A.ui.sm = 'drukket'; A.go('samling'); break;
    case 'yr-drunk': A.ui.sm = 'drukket'; A.ui.dk_y = String(t.dataset.y); A.ui.dq = ''; A.go('samling'); break;
    case 'yr-buys': P.showBuys(+t.dataset.y); break;
    case 'lab-recipe': A.ui.b_r = t.dataset.r; A.ui.b_c = t.dataset.c; A.ui.b_m = t.dataset.m; A.ui.b_v = t.dataset.v; A.ui.b_p = t.dataset.p; A.render(); { const el = document.getElementById('lab-builder'); if (el) el.scrollIntoView({ block: 'start' }); } break;
    case 'pr-tog': { const key = 'pr_sel_' + t.dataset.dim; const cur = (A.ui[key] || []).slice(); const k = t.dataset.k; const i = cur.indexOf(k); if (i >= 0) cur.splice(i, 1); else cur.push(k); A.ui[key] = cur; A.render(); } break;
  }
};


/* ---------------------------------------------------------------- støvsamlere: længst tid i kælderen */
P.glemte = function () {
  const minY = +ui('gl_y', 3);
  let h = head('Støvsamlere', 'Flaskerne, der har ligget længst i kælderen, med de ældste beboere øverst. ' + filterNote());
  h += '<div class="chiprow">' + [[2, 'Over 2 år'], [3, 'Over 3 år'], [5, 'Over 5 år'], [8, 'Over 8 år']].map(function (o) { return '<button type="button" class="fbtn' + (minY === o[0] ? ' loc' : '') + '" data-seg="gl_y" data-val="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  const now = new Date();
  const yrs = function (d) { return (now - d) / (365.25 * 864e5); };
  // vinens alder i forhold til typen: hvornår den typisk bør drikkes
  const ripe = { 'Mousserende': 8, 'Hvid': 8, 'Hvid, off-dry': 15, 'Orange': 8, 'Rosé': 3, 'Rød': 12, 'Sød': 25, 'Hedvin': 40, 'Øvrige': 10 };
  // én række pr. vin, også når flaskerne står flere steder; tiden regnes fra det ældste køb
  const byW = new Map();
  A.view.forEach(function (i) { if (!i.pdate || yrs(i.pdate) < minY) return; const o = byW.get(i.w.id) || { w: i.w, qty: 0, pdate: i.pdate, locs: {} }; o.qty += i.qty; if (i.pdate < o.pdate) o.pdate = i.pdate; if (i.loc) o.locs[i.loc] = (o.locs[i.loc] || 0) + i.qty; byW.set(i.w.id, o); });
  const list = Array.from(byW.values()).map(function (o) { o.loc = Object.keys(o.locs).sort(function (a, b) { return o.locs[b] - o.locs[a]; }).map(function (l) { return Object.keys(o.locs).length > 1 ? l + ' ' + o.locs[l] : l; }).join(', '); return o; }).sort(function (a, b) { return a.pdate - b.pdate; });
  if (!list.length) return h + '<div class="empty">Ingen flasker har ligget så længe' + (K.activeFilterCount() ? ' i udsnittet' : '') + '.</div>';
  const tq = list.reduce(function (a, i) { return a + i.qty; }, 0);
  const nOld = list.filter(function (o) { return !o.w.nv && new Date().getFullYear() - o.w.vintage >= (ripe[o.w.cls] || 10); }).length;
  h += '<div class="faint" style="margin:0 0 8px">' + K.n0(tq) + ' flasker (' + list.length + ' vine) af ' + K.n0(K.sum(A.view)) + ' har ligget over ' + minY + ' år.' + (nOld ? ' ' + nOld + ' af vinene har mærkatet <span class="tag old">gammel</span>, fordi de er ældre end typen normalt holder.' : '') + '</div>';
  h += '<div class="tw"><table class="dv sl"><thead><tr><th>Vin</th><th class="r">I kælderen</th></tr></thead><tbody>' + list.slice(0, 300).map(function (i) {
    const w = i.w, age = w.nv ? null : now.getFullYear() - w.vintage, lim = ripe[w.cls] || 10;
    const tag = age !== null && age >= lim ? ' <span class="tag old">' + age + ' år gammel</span>' : '';
    return '<tr class="click" data-wine="' + e(w.id) + '"><td><b>' + e(w.producerRaw) + '</b> ' + e(w.label) + ' ' + (w.nv ? 'NV' : w.vintage) + tag +
      '<div class="faint" style="font-size:.8rem">' + e([w.regionDa, w.cls, i.loc, 'købt ' + K.date(i.pdate)].filter(Boolean).join(' · ')) + (i.qty > 1 ? ' · ' + i.qty + ' fl.' : '') + '</div></td>' +
      '<td class="r num" style="white-space:nowrap;vertical-align:top"><b>' + K.n1(yrs(i.pdate)) + ' år</b></td></tr>';
  }).join('') + '</tbody></table></div>';
  return h + '<div class="faint" style="font-size:.8rem;margin-top:8px">Mærkatet viser vinens alder, når den er ældre end typen normalt holder (fx 8 år for hvidvin og 12 år for rødvin). Det er en tommelfingerregel, ikke en vurdering af netop din flaske.</div>';
};
/* ---------------------------------------------------------------- oftest drukket: vine, producenter, områder, druer … */
P.oftest = function () {
  let h = head('Favoritter', 'Det, du har drukket flest flasker af. ' + filterNote());
  const dim = ui('of_d', 'cuvee'), per = ui('of_p', 'all');
  const dims = [['cuvee', 'Vine'], ['producer', 'Producenter'], ['region', 'Regioner'], ['subregion', 'Underområder'], ['appellation', 'Appellationer'], ['country', 'Lande'], ['grape', 'Druer'], ['cls', 'Vintyper']];
  h += '<div class="chiprow">' + dims.map(function (o) { return '<button type="button" class="fbtn' + (dim === o[0] ? ' loc' : '') + '" data-seg="of_d" data-val="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  const y = new Date().getFullYear();
  h += U.seg('of_p', [['all', 'Total'], ['3y', 'Seneste 3 år'], ['y', String(y)]], per);
  const from = per === 'y' ? new Date(y, 0, 1) : per === '3y' ? new Date(Date.now() - 3 * 365.25 * 864e5) : null;
  const all = P.drunkList().filter(function (c) { return c.drunk && (!from || c.date >= from); });
  if (!all.length) return h + '<div class="empty" style="margin-top:12px">Intet drukket i perioden.</div>';
  const g = K.DIMS[dim].get, m = new Map();
  all.forEach(function (c) { const it = evItem(c); const k = g(it); if (!k) return; if (!m.has(k)) m.set(k, { k: k, q: 0, first: c.date, last: c.date, items: [] }); const o = m.get(k); o.q += c.qty; if (c.date < o.first) o.first = c.date; if (c.date > o.last) o.last = c.date; o.items.push(it); });
  const rows = Array.from(m.values()).sort(function (a, b) { return (K.isRest(K.dimName(dim, a.k)) - K.isRest(K.dimName(dim, b.k))) || b.q - a.q || b.last - a.last; });
  const n = +ui('of_n', 15), mx = rows[0].q;
  const cuv = function (k) { const p = k.split('›'); let rest = p[1] || ''; if (rest.indexOf(p[0]) === 0) rest = rest.slice(p[0].length).trim(); return [p[0], rest]; };
  const nm = function (k) { if (dim !== 'cuvee') return K.dimName(dim, k); const p = cuv(k); return '<b>' + e(p[0]) + '</b> ' + e(p[1]); };
  const inStock = function (k) { return K.sum(A.all.filter(function (i) { return g(i) === k; })); };
  // år for år: de valgte (standard de 3 øverste); tryk på knapperne for at vælge til og fra
  {
    const allD = P.drunkList().filter(function (c) { return c.drunk; });
    const ys = Array.from(new Set(allD.map(function (c) { return c.date.getFullYear(); }))).sort();
    const years = []; for (let yy = ys[0]; yy <= ys[ys.length - 1]; yy++) years.push(yy);
    const key = 'of_sel_' + dim;
    const cand = rows.slice(0, 8).map(function (r) { return r.k; });
    let sel = (A.ui[key] || cand.slice(0, 3)).filter(function (k) { return cand.indexOf(k) >= 0 || m.has(k); });
    // valgte uden for top 8 vises også som knapper; resten kan tilføjes fra en liste
    sel.forEach(function (k) { if (cand.indexOf(k) < 0) cand.push(k); });
    A.ui[key] = sel;
    const lbl = function (k) { return dim === 'cuvee' ? cuv(k).join(' ') : K.dimName(dim, k); };
    const col = function (i, k) { const j = cand.indexOf(k); return U.series(j >= 0 ? j : i); };
    const ser = sel.map(function (k, i) { const yv = years.map(function (yy) { return allD.filter(function (c) { return c.date.getFullYear() === yy && g(evItem(c)) === k; }).reduce(function (a, c) { return a + c.qty; }, 0); });
      return { name: lbl(k).length > 26 ? lbl(k).slice(0, 25) + '…' : lbl(k), color: dim === 'cls' ? U.color('cls', k, i) : col(i, k), ys: yv }; });
    const others = rows.filter(function (r) { return cand.indexOf(r.k) < 0; });
    const tog = '<div class="toolbar" style="gap:6px;margin-bottom:6px">' + cand.map(function (k) { const on = sel.indexOf(k) >= 0, i = sel.indexOf(k);
      return '<button type="button" class="fbtn' + (on ? ' loc' : '') + '" data-act="of-tog" data-k="' + e(k) + '">' + (on ? '<span class="sw" style="background:' + (dim === 'cls' ? U.color('cls', k, i) : col(i, k)) + ';display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px"></span>' : '') + e(lbl(k).length > 30 ? lbl(k).slice(0, 29) + '…' : lbl(k)) + '</button>'; }).join('') +
      (others.length ? '<select data-act-sel="of-add" aria-label="Tilføj flere" style="max-width:220px"><option value="">+ Tilføj …</option>' + others.map(function (r) { return '<option value="' + e(r.k) + '">' + e(lbl(r.k)) + ' (' + r.q + ')</option>'; }).join('') + '</select>' : '') + '</div>';
    h += '<div class="section" style="margin-top:14px">' + panel('År for år', tog + (ser.length ? U.lines(years.map(function (yy) { return String(yy) + (yy === y ? '*' : ''); }), ser, { h: 240, label: 'Drukket pr. år', int: true }) : '<div class="empty">Vælg en eller flere ovenfor.</div>'),
      { def: 'Flasker drukket pr. år. Tryk på knapperne for at vise eller skjule. * = år til dato.' }) + '</div>';
  }
  h += '<div class="bars" style="margin-top:12px">' + rows.slice(0, n).map(function (r, i) {
    const st = inStock(r.k);
    return '<button type="button" class="ofrow" data-reg="' + U.reg(r.items, (dim === 'cuvee' ? cuv(r.k).join(' ') : K.dimName(dim, r.k)) + ': drukket', 'producer') + '">' +
      '<span class="faint num">' + (i + 1) + '.</span><span class="ofn">' + (dim === 'cuvee' ? nm(r.k) : '<b>' + e(nm(r.k)) + '</b>') +
      '<span class="faint" style="display:block;font-size:.8rem">' + (r.first.getFullYear() === r.last.getFullYear() ? r.last.getFullYear() : r.first.getFullYear() + '–' + r.last.getFullYear()) + ' · ' + (st ? st + ' fl. i kælderen' : 'ingen i kælderen') + '</span></span>' +
      '<span class="oft"><i style="width:' + (100 * r.q / mx).toFixed(0) + '%"></i></span><span class="num" style="text-align:right"><b>' + r.q + '</b> fl.</span></button>';
  }).join('') + '</div>';
  if (rows.length > n) h += '<div style="margin-top:10px"><button class="link" data-seg="of_n" data-val="' + (n + 15) + '">Vis flere (' + (rows.length - n) + ' mere)</button></div>';
  // sidste flaske af en favorit: drukket mindst to gange, kun én tilbage
  const fav = [];
  const byC = new Map(); P.drunkList().filter(function (c) { return c.drunk; }).forEach(function (c) { byC.set(c.w.cuvee, (byC.get(c.w.cuvee) || 0) + c.qty); });
  const stock = new Map(); A.view.forEach(function (i) { const o = stock.get(i.w.cuvee) || { q: 0, w: i.w }; o.q += i.qty; stock.set(i.w.cuvee, o); });
  stock.forEach(function (o, k) { if (o.q === 1 && (byC.get(k) || 0) >= 2) fav.push({ w: o.w, d: byC.get(k) }); });
  fav.sort(function (a, b) { return b.d - a.d; });
  if (fav.length) h += '<div class="section">' + panel('Sidste flaske af en favorit', '<div class="tw"><table class="dv sl"><tbody>' + fav.map(function (f) { const w = f.w;
    return '<tr class="click" data-wine="' + e(w.id) + '"><td><b>' + e(w.producerRaw) + '</b> ' + e(w.label) + ' ' + (w.nv ? 'NV' : w.vintage) + '<div class="faint" style="font-size:.8rem">' + e([w.regionDa, w.cls].filter(Boolean).join(' · ')) + '</div></td><td class="r num faint" style="white-space:nowrap;vertical-align:top">drukket ' + f.d + ' gange</td></tr>'; }).join('') + '</tbody></table></div>',
    { def: 'Vine, du har drukket mindst to gange, hvor der kun er én flaske tilbage. Måske tid til at genbestille.' }) + '</div>';
  return h;
};
/* ---------------------------------------------------------------- drukne vine: nyeste først, år for år, med søgning */
P.drunkList = function () {
  const ef = K.eventFilter(K.filters); const lf = K.filters.dims.location;
  return A.db.consumed.filter(ef)
    .slice().sort(function (a, b) { return b.date - a.date; });
};
P.drukket = function () {
  let h = head('Drukket', 'Alle flasker, du har drukket eller givet væk, nyeste først. ' + filterNote());
  const all = P.drunkList();
  if (!all.length) return h + '<div class="empty">Ingen registrerede drukne flasker i udsnittet.</div>';
  const years = Array.from(new Set(all.map(function (c) { return c.date.getFullYear(); }))).sort(function (a, b) { return b - a; });
  const yr = ui('dk_y', '');
  h += '<div class="chiprow">' + [['', 'Alle år']].concat(years.map(function (y) { return [String(y), String(y)]; })).map(function (o) {
    const n = o[0] ? all.filter(function (c) { return String(c.date.getFullYear()) === o[0]; }).reduce(function (a, c) { return a + c.qty; }, 0) : all.reduce(function (a, c) { return a + c.qty; }, 0);
    return '<button type="button" class="fbtn' + (yr === o[0] ? ' loc' : '') + '" data-seg="dk_y" data-val="' + o[0] + '">' + o[1] + ' <span class="faint" style="font-weight:400">' + n + '</span></button>';
  }).join('') + '</div>';
  h += '<div class="toolbar"><span class="sbox"><input type="search" id="drukket-q" placeholder="Søg i drukne vine …" value="' + e(ui('dq', '')) + '"><button type="button" class="sclear" id="drukket-clear" aria-label="Ryd søgning"' + (ui('dq', '') ? '' : ' hidden') + '>×</button></span></div>';
  h += '<div id="drukket-tbl">' + P.drukketTable() + '</div>';
  return h;
};
P.drukketTable = function () {
  const words = K.fold(ui('dq', '')).trim().split(/\s+/).filter(Boolean);
  const yr = ui('dk_y', '');
  const list = P.drunkList().filter(function (c) { return (!yr || String(c.date.getFullYear()) === yr) && words.every(function (w) { return c.w.search.indexOf(w) >= 0; }); });
  if (!list.length) return '<div class="empty">Ingen drukne vine matcher' + (words.length ? ' »' + e(ui('dq', '')) + '«' : '') + '.</div>';
  const RS = { Drank: '', Restaurant: 'Restaurant', Gifted: 'Givet væk', Sold: 'Solgt', Spoiled: 'Dårlig', Tasted: 'Smagt', Missing: 'Forsvundet' };
  const tq = list.reduce(function (a, c) { return a + c.qty; }, 0);
  let last = null, out = '';
  list.slice(0, 400).forEach(function (c) {
    const y = c.date.getFullYear(), w = c.w;
    if (y !== last) { const n = list.filter(function (x) { return x.date.getFullYear() === y; }).reduce(function (a, x) { return a + x.qty; }, 0); out += '<tr class="gh2"><td colspan="3"><b>' + y + '</b> <span class="faint">' + n + ' fl.</span></td></tr>'; last = y; }
    const why = RS[c.reason] !== undefined ? RS[c.reason] : c.reason;
    out += '<tr class="click" data-wine="' + e(w.id) + '"><td><b>' + e(w.producerRaw) + '</b> ' + e(w.label) + ' ' + (w.nv ? 'NV' : w.vintage) + (why ? ' <span class="tag">' + e(why) + '</span>' : '') +
      '<div class="faint" style="font-size:.8rem">' + e([w.regionDa, w.master !== K.UNKNOWN ? w.master : '', w.cls, c.loc].filter(Boolean).join(' · ')) + '</div></td>' +
      '<td class="r num" style="white-space:nowrap">' + K.date(c.date).replace(/ \d{4}$/, '') + '</td><td class="r num">' + (c.qty > 1 ? c.qty + ' fl.' : '') + '</td></tr>';
  });
  return '<div class="faint" style="margin:0 0 8px">' + K.n0(tq) + ' flasker' + (words.length ? ' · <button type="button" class="link" onclick="var c=document.getElementById(\'drukket-clear\');c&&c.click()">Vis alle</button>' : '') + '</div>' +
    '<div class="tw"><table class="dv sl"><thead><tr><th>Vin</th><th class="r">Dato</th><th class="r"></th></tr></thead><tbody>' + out + '</tbody></table></div>' +
    (list.length > 400 ? '<div class="faint" style="margin-top:6px">Viser 400 af ' + list.length + '. Søg eller vælg et år for at se resten.</div>' : '');
};
/* efter hver visning: input-felter, der ikke skal gen-tegne hele siden */
P.after = function () {
  const q = document.getElementById('samling-q');
  if (q) {
    const clr = document.getElementById('samling-clear');
    const upd = function () { A.ui.q = q.value; if (clr) clr.hidden = !q.value; U.resetReg(); document.getElementById('samling-tbl').innerHTML = P.samlingTable(); };
    q.addEventListener('input', upd);
    if (clr) clr.addEventListener('click', function () { q.value = ''; upd(); q.focus(); });
  }
  const oa = document.querySelector('[data-act-sel="of-add"]');
  if (oa) oa.addEventListener('change', function () { if (!oa.value) return; const key = 'of_sel_' + ui('of_d', 'cuvee'); const cur = (A.ui[key] || []).slice(); if (cur.indexOf(oa.value) < 0) cur.push(oa.value); A.ui[key] = cur; A.render(); });
  const mq = document.getElementById('mv-q');
  if (mq) {
    const mclr = document.getElementById('mv-clear');
    const mupd = function () { A.ui.mvq = mq.value; if (mclr) mclr.hidden = !mq.value; document.getElementById('mv-cols').innerHTML = P.mvCols(); };
    mq.addEventListener('input', mupd);
    if (mclr) mclr.addEventListener('click', function () { mq.value = ''; mupd(); mq.focus(); });
  }
  const dq = document.getElementById('drukket-q');
  if (dq) {
    const dclr = document.getElementById('drukket-clear');
    const dupd = function () { A.ui.dq = dq.value; if (dclr) dclr.hidden = !dq.value; document.getElementById('drukket-tbl').innerHTML = P.drukketTable(); };
    dq.addEventListener('input', dupd);
    if (dclr) dclr.addEventListener('click', function () { dq.value = ''; dupd(); dq.focus(); });
  }
  const pq = document.getElementById('pr-q');
  if (pq) { pq.addEventListener('change', function () { A.ui.pr_q = pq.value; A.render(); }); }
  const fi = document.getElementById('file-in');
  if (fi) fi.addEventListener('change', function () { if (fi.files.length) A.stageFiles(Array.from(fi.files)); });
  const drop = document.getElementById('drop');
  if (drop) {
    drop.addEventListener('dragover', function (ev) { ev.preventDefault(); drop.style.borderColor = 'var(--accent)'; });
    drop.addEventListener('dragleave', function () { drop.style.borderColor = ''; });
    drop.addEventListener('drop', function (ev) { ev.preventDefault(); if (ev.dataTransfer.files.length) A.stageFiles(Array.from(ev.dataTransfer.files)); });
  }
  const ri = document.getElementById('restore-in');
  if (ri) ri.addEventListener('change', async function () {
    try {
      const o = JSON.parse(await ri.files[0].text()); if (o.app !== 'min-kaelder') throw new Error('ikke en sikkerhedskopi fra Min kælder');
      if (o.tables) K.store.set('tables', o.tables); K.store.set('history', o.history || []); K.store.set('catalog', o.catalog || {}); if (o.aliases) K.store.set('aliases', o.aliases); K.store.set('log', o.log || []);
      if (o.settings) { const keep = K.settings().syncKey; K.saveSettings(Object.assign(o.settings, { syncKey: keep })); }
      await A.load(); A.refresh();
    } catch (err) { A.notice = 'Gendannelsen fejlede: ' + err.message; A.render(); }
  });
};

/* ================================================================ AI: Spørg kælderen, Analyse, Dit vinår */

const isRest = function (p) { return /^restaurant$/i.test(p.store || ''); };
const evItem = function (e) { return { w: e.w, qty: e.qty, price: e.price || 0, ml: 750, loc: e.loc || '', store: e.store || '' }; };
const r1 = function (v) { return Math.round(v * 10) / 10; };


/* ---------- Spørg kælderen ---------- */

/* ---------- Analyse ---------- */
/* beregnede tendenser til Analyse; respekterer de globale filtre */
P.anaCompute = function () {
  const db = A.db; const ef = K.eventFilter(K.filters);
  const pur = db.purchases.filter(ef).filter(function (p) { return !isRest(p); });
  const con = db.consumed.filter(ef).filter(function (c) { return c.drunk; });
  const nowY = new Date().getFullYear();
  const ys = Array.from(new Set(pur.map(function (p) { return p.date.getFullYear(); }).concat(con.map(function (c) { return c.date.getFullYear(); })))).sort();
  const years = []; if (ys.length) for (let y = ys[0]; y <= ys[ys.length - 1]; y++) years.push(y);
  const q = function (l) { return l.reduce(function (a, x) { return a + x.qty; }, 0); };
  const inY = function (l, y) { return l.filter(function (x) { return x.date.getFullYear() === y; }); };
  const avgW = function (l, f) { let s = 0, n = 0; l.forEach(function (x) { const v = f(x); if (v !== null && v !== undefined && !isNaN(v)) { s += v * x.qty; n += x.qty; } }); return n ? s / n : null; };
  const age = function (x) { return x.w.nv ? null : x.date.getFullYear() - x.w.vintage; };
  const price = function (x) { const p = x.price || x.w.price; return p > 0 ? p : null; };
  // FIFO: hver drukket flaske kobles til det ældste køb af samme vin → tid i kælderen
  const held = [];
  const byW = new Map();
  pur.slice().sort(function (a, b) { return a.date - b.date; }).forEach(function (p) { if (!byW.has(p.w.id)) byW.set(p.w.id, []); for (let i = 0; i < p.qty; i++) byW.get(p.w.id).push(p.date); });
  con.slice().sort(function (a, b) { return a.date - b.date; }).forEach(function (c) { const l = byW.get(c.w.id) || []; for (let i = 0; i < c.qty; i++) { const d = l.length && l[0] <= c.date ? l.shift() : null; if (d) held.push({ y: c.date.getFullYear(), days: (c.date - d) / 864e5, w: c.w }); } });
  const per = years.map(function (y) {
    const P_ = inY(pur, y), C_ = inY(con, y);
    const hy = held.filter(function (h) { return h.y === y; }).map(function (h) { return h.days; }).sort(function (a, b) { return a - b; });
    const prodBefore = new Set(pur.filter(function (p) { return p.date.getFullYear() < y; }).map(function (p) { return p.w.producer; }));
    const pq = q(P_);
    return { y: y, part: y === nowY, bought: pq, drunk: q(C_), priceB: avgW(P_, price), priceD: avgW(C_, price), ageB: avgW(P_, age), ageD: avgW(C_, age),
      whiteB: pq ? 100 * q(P_.filter(function (p) { return p.w.color === 'Hvid'; })) / pq : null, whiteD: q(C_) ? 100 * q(C_.filter(function (c) { return c.w.color === 'Hvid'; })) / q(C_) : null,
      repeat: pq ? 100 * q(P_.filter(function (p) { return prodBefore.has(p.w.producer); })) / pq : null,
      heldMed: hy.length ? hy[Math.floor(hy.length / 2)] / 365 : null, heldN: hy.length };
  });
  const wd = new Array(7).fill(0); con.forEach(function (c) { wd[(c.date.getDay() + 6) % 7] += c.qty; });
  const mB = new Array(12).fill(0), mD = new Array(12).fill(0); pur.forEach(function (p) { mB[p.date.getMonth()] += p.qty; }); con.forEach(function (c) { mD[c.date.getMonth()] += c.qty; });
  const full = per.filter(function (r) { return !r.part; }).slice(-3);
  // forbrugstempo til »Kælderen rækker«: alt drukket (lokationen på drukne flasker siger ikke noget)
  const lf = K.filters.dims.location;
  const conL = con;
  const fy = full.map(function (r) { return r.y; });
  const rate = fy.length ? conL.filter(function (c) { return fy.indexOf(c.date.getFullYear()) >= 0; }).reduce(function (a, c) { return a + c.qty; }, 0) / fy.length : 0;
  const rateYears = fy.length ? fy[0] + (fy.length > 1 ? '–' + fy[fy.length - 1] : '') : '';
  const stock = K.sum(A.view);
  return { per: per, wd: wd, mB: mB, mD: mD, rate: rate, rateYears: rateYears, locOnly: false, stock: stock, held: held, hasCon: con.length > 0, pur: pur, con: con };
};
/* Sæsonen: en drejeknap til månederne (året er cyklisk), og hvad du køber og drikker i den valgte måned */
P.seasonDial = function (R) {
  const MN = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
  const q = function (l) { return l.reduce(function (a, x) { return a + x.qty; }, 0); };
  const conAll = R.con, purAll = R.pur;
  const allShare = {}; const ct = q(conAll) || 1; conAll.forEach(function (c) { allShare[c.w.cls] = (allShare[c.w.cls] || 0) + c.qty / ct; });
  const years = Math.max(1, new Set(conAll.map(function (c) { return c.date.getFullYear(); })).size);
  const cur = +ui('sd_m', new Date().getMonth());
  const frames = MN.map(function (name, m) {
    const c = conAll.filter(function (x) { return x.date.getMonth() === m; }), p = purAll.filter(function (x) { return x.date.getMonth() === m; });
    const cq = q(c) || 0;
    const share = {}; c.forEach(function (x) { share[x.w.cls] = (share[x.w.cls] || 0) + x.qty / (cq || 1); });
    const over = Object.keys(share).filter(function (k) { return cq >= 8 && share[k] > 0.06; }).map(function (k) { return { k: k, d: share[k] - (allShare[k] || 0), s: share[k] }; }).sort(function (a, b) { return b.d - a.d; })[0];
    const ci = c.map(evItem);
    const top = Array.from(K.group(ci, function (i) { return i.w.id; }).values()).sort(function (a, b) { return K.sum(b) - K.sum(a); }).slice(0, 3);
    return '<div data-frame="' + m + '"' + (m === cur ? '' : ' hidden') + '>' +
      '<h3 style="margin:0 0 6px;font-size:22px;text-transform:none;letter-spacing:0">' + name[0].toUpperCase() + name.slice(1) + '</h3>' +
      '<p style="margin:0 0 12px">I snit drikker du <b>' + K.n1(cq / years) + '</b> og køber <b>' + K.n1(q(p) / Math.max(1, new Set(purAll.map(function (x) { return x.date.getFullYear(); })).size)) + '</b> flasker i ' + name + '.' +
      (over && over.d > 0.04 ? ' Det er måneden for <b>' + e(over.k.toLowerCase()) + '</b>: ' + K.n0(100 * over.s) + ' % af det, du drikker, mod ' + K.n0(100 * (allShare[over.k] || 0)) + ' % over hele året.' : '') + '</p>' +
      (ci.length ? '<div class="eyebrow" style="margin:0 0 4px">Det drikker du i ' + name + '</div>' + U.stack(ci, 'cls') : '<div class="empty">Intet drukket i ' + name + ' endnu.</div>') +
      (top.length ? '<div class="eyebrow" style="margin:12px 0 4px">Mest drukket</div><div style="display:grid;gap:4px">' + top.map(function (l) { const w = l[0].w; return '<button type="button" class="link" style="text-align:left" data-wine="' + e(w.id) + '"><b>' + e(w.producerRaw) + '</b> ' + e(w.label) + ' <span class="faint">· ' + K.sum(l) + ' fl.</span></button>'; }).join('') + '</div>' : '') +
      '</div>';
  }).join('');
  return panel('Sæsonen', '<div class="season"><div class="dial" data-dial="sd_m" data-n="12" data-v="' + cur + '" role="slider" tabindex="0" aria-label="Vælg måned" aria-valuemin="0" aria-valuemax="11" aria-valuenow="' + cur + '">' + U.dialSvg(12, cur, ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']) + '</div>' +
    '<div data-frames-of="sd_m" style="min-width:0">' + frames + '</div></div>', { def: 'Drej knappen rundt for at vælge måned. Året er en cirkel, så du kan dreje direkte fra december til januar.' });
};
/* Din smag: hvad drikker du mere og mindre af nu end før (de seneste 24 måneder mod de 36 før) */
P.tasteShift = function (R) {
  const now = new Date(), t1 = new Date(now); t1.setMonth(t1.getMonth() - 24); const t0 = new Date(t1); t0.setMonth(t0.getMonth() - 36);
  const rec = R.con.filter(function (c) { return c.date >= t1; }), pri = R.con.filter(function (c) { return c.date >= t0 && c.date < t1; });
  const q = function (l) { return l.reduce(function (a, c) { return a + c.qty; }, 0); };
  const qr = q(rec), qp = q(pri);
  if (qr < 20 || qp < 20) return '';
  const shift = function (dim) {
    const g = K.DIMS[dim].get, m = {};
    const addL = function (l, idx, tot) { l.forEach(function (c) { const k = g(evItem(c)); if (!k || K.isRest(K.dimName(dim, k))) return; m[k] = m[k] || [0, 0]; m[k][idx] += c.qty / tot; }); };
    addL(rec, 0, qr); addL(pri, 1, qp);
    return Object.keys(m).map(function (k) { return { k: k, n: K.dimName(dim, k), r: m[k][0] * 100, p: m[k][1] * 100, d: (m[k][0] - m[k][1]) * 100 }; })
      .filter(function (x) { return Math.max(x.r, x.p) >= 3; });
  };
  const all = shift('grape').map(function (x) { x.t = 'drue'; return x; }).concat(shift('region').map(function (x) { x.t = 'region'; return x; }), shift('cls').map(function (x) { x.t = 'vintype'; return x; }));
  const up = all.filter(function (x) { return x.d >= 2; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 6);
  const dn = all.filter(function (x) { return x.d <= -2; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 6);
  const mx = Math.max.apply(null, up.concat(dn).map(function (x) { return Math.abs(x.d); }).concat([1]));
  const row = function (x, col) {
    return '<div style="display:grid;grid-template-columns:minmax(0,1fr) 90px auto;gap:10px;align-items:center;padding:5px 0;font-size:14px">' +
      '<span><b>' + e(x.n) + '</b> <span class="faint" style="font-size:12px">' + x.t + '</span></span>' +
      '<span style="background:var(--line);height:8px;border-radius:4px;position:relative;overflow:hidden"><i style="position:absolute;inset:0 auto 0 0;width:' + (100 * Math.abs(x.d) / mx).toFixed(0) + '%;background:' + col + ';border-radius:4px"></i></span>' +
      '<span class="num faint" style="white-space:nowrap">' + K.n0(x.p) + ' % → <b style="color:var(--ink)">' + K.n0(x.r) + ' %</b></span></div>';
  };
  // eventyrlyst: andel af flaskerne fra producenter, du ikke havde drukket før
  const seen = new Set(); let newR = 0, newP = 0;
  R.con.slice().sort(function (a, b) { return a.date - b.date; }).forEach(function (c) {
    const isNew = !seen.has(c.w.producer); seen.add(c.w.producer);
    if (isNew && c.date >= t1) newR += c.qty; else if (isNew && c.date >= t0) newP += c.qty;
  });
  const prodR = new Set(rec.map(function (c) { return c.w.producer; })).size, prodP = new Set(pri.map(function (c) { return c.w.producer; })).size;
  const body = '<div class="grid g2" style="gap:18px"><div><div class="eyebrow" style="margin-bottom:4px">Mere af</div>' + (up.length ? up.map(function (x) { return row(x, '#2E6B47'); }).join('') : '<div class="faint">Ingen tydelige stigninger.</div>') + '</div>' +
    '<div><div class="eyebrow" style="margin-bottom:4px">Mindre af</div>' + (dn.length ? dn.map(function (x) { return row(x, '#9A3B2E'); }).join('') : '<div class="faint">Ingen tydelige fald.</div>') + '</div></div>' +
    '<div class="note" style="margin-top:14px">Eventyrlyst: ' + K.n0(100 * newR / qr) + ' % af det, du har drukket de seneste 24 måneder, var fra producenter, du ikke havde drukket før (' + K.n0(100 * newP / qp) + ' % i perioden før). Du har drukket fra ' + prodR + ' forskellige producenter mod ' + prodP + ' i de 36 måneder før.</div>';
  return panel('Din smag: hvad drikker du mere og mindre af?', body, { def: 'Andel af de flasker, du har drukket de seneste 24 måneder (' + K.n0(qr) + ' fl.), sammenlignet med de 36 måneder før (' + K.n0(qp) + ' fl.). Kun kategorier med mindst 3 % i en af perioderne.' });
};
P.analyse = function () {
  let h = head('Analyse', 'Tendenser i hvordan du køber og drikker, beregnet på dine data. ' + filterNote());
  if (!A.db.hasPurchases) return h + '<div class="note">Analysen kræver købshistorikken fra CellarTracker (Purchase), og gerne forbrug (Consumed).</div>';
  const R = P.anaCompute(); const per = R.per;
  if (!per.length) return h + noData();
  const xs = per.map(function (r) { return String(r.y) + (r.part ? '*' : ''); });
  const r1 = function (v) { return v === null ? null : Math.round(v * 10) / 10; };
  const last = function (f) { for (let i = per.length - 1; i >= 0; i--) if (!per[i].part && f(per[i]) !== null) return per[i]; return null; };
  const first = function (f) { for (let i = 2; i < per.length; i++) if (f(per[i]) !== null && per[i].bought >= 20) return per[i]; return null; };
  // nøgletal
  const yrs = R.rate ? R.stock / R.rate : null;
  const held = R.held.map(function (x) { return x.days; }).sort(function (a, b) { return a - b; });
  const net = per.filter(function (r) { return !r.part; }).slice(-3);
  const netAvg = net.length ? net.reduce(function (a, r) { return a + r.bought - r.drunk; }, 0) / net.length : 0;
  h += U.kpis([
    { v: yrs ? K.n1(yrs) + ' år' : '–', l: 'Kælderen rækker', s: R.rate ? K.n0(R.stock) + ' flasker i kælderen ÷ ' + K.n0(R.rate) + ' drukket om året' + (R.locOnly ? ' fra de valgte lokationer' : '') + ' (snit ' + R.rateYears + ')' : 'kræver forbrugsdata' },
    { v: (netAvg >= 0 ? '+' : '') + K.n0(netAvg), l: 'Vækst pr. år', s: 'købt minus drukket, snit af de 3 seneste hele år' },
    { v: held.length ? K.n1(held[Math.floor(held.length / 2)] / 365) + ' år' : '–', l: 'Typisk tid i kælderen', s: held.length ? 'median fra køb til drukket (' + K.n0(held.length) + ' fl.)' : 'kræver forbrugsdata' }
  ]);
  const card = function (title, txt, chart, def) { return panel(title, (txt ? '<p style="margin:0 0 10px;font-size:15px">' + txt + '</p>' : '') + chart, { def: def }); };
  const L = function (series, opts) { return U.lines(xs, series, Object.assign({ h: 220 }, opts || {})); };
  const cards = [];
  if (R.hasCon) {
    const a = last(function (r) { return r.bought; });
    cards.push(card('Købt og drukket', a ? 'I ' + a.y + ' købte du ' + K.n0(a.bought) + ' og drak ' + K.n0(a.drunk) + ' flasker.' : '',
      L([{ name: 'Købt', color: 'var(--accent)', ys: per.map(function (r) { return r.bought; }) }, { name: 'Drukket', color: '#7B2433', ys: per.map(function (r) { return r.drunk; }) }], { label: 'Købt og drukket' }), 'Flasker pr. år. * = år til dato.'));
    const pa = last(function (r) { return r.priceB && r.priceD ? 1 : null; });
    cards.push(card('Køber du dyrere, end du drikker?', pa ? 'I ' + pa.y + ' kostede en købt flaske i snit ' + K.money(pa.priceB) + ', en drukket ' + K.money(pa.priceD) + '. ' + (pa.priceB > pa.priceD * 1.1 ? 'Du gemmer altså de dyre.' : pa.priceD > pa.priceB * 1.1 ? 'Du drikker dyrere, end du køber – kælderens bedste flasker bliver brugt.' : 'Niveauet er nogenlunde ens.') : '',
      L([{ name: 'Købt', color: 'var(--accent)', ys: per.map(function (r) { return r1(r.priceB); }) }, { name: 'Drukket', color: '#7B2433', ys: per.map(function (r) { return r1(r.priceD); }) }], { fmt: function (v) { return K.money(v); }, label: 'Gns. pris' }), 'Gennemsnitspris pr. flaske (registreret indkøbspris).'));
    const ag = last(function (r) { return r.ageB !== null && r.ageD !== null ? 1 : null; });
    cards.push(card('Hvor gamle er vinene?', ag ? 'I ' + ag.y + ' var en købt vin i snit ' + K.n1(ag.ageB) + ' år gammel, en drukket ' + K.n1(ag.ageD) + ' år.' : '',
      L([{ name: 'Ved køb', color: 'var(--accent)', ys: per.map(function (r) { return r1(r.ageB); }) }, { name: 'Ved drik', color: '#7B2433', ys: per.map(function (r) { return r1(r.ageD); }) }], { fmt: function (v) { return K.n1(v) + ' år'; }, label: 'Alder' }), 'Alder = år minus årgang. NV tæller ikke med.'));
    cards.push(card('Tid i kælderen', 'Hvor længe en flaske typisk lå, før du drak den (median pr. år).',
      L([{ name: 'Median', color: 'var(--accent)', ys: per.map(function (r) { return r.heldN >= 5 ? r1(r.heldMed) : null; }) }], { fmt: function (v) { return K.n1(v) + ' år'; }, label: 'Tid i kælderen' }), 'Hver drukket flaske er koblet til det ældste køb af samme vin. Kun år med mindst 5 koblede flasker.'));
    cards.push(card('Hvid eller rød?', '', L([{ name: 'Hvid i køb', color: '#C9B25C', ys: per.map(function (r) { return r.bought >= 5 ? r1(r.whiteB) : null; }) }, { name: 'Hvid i drukket', color: '#7B2433', ys: per.map(function (r) { return r.drunk >= 5 ? r1(r.whiteD) : null; }) }], { fmt: function (v) { return K.n0(v) + ' %'; }, label: 'Andel hvid' }), 'Andel hvidvin af årets købte flasker og af årets flasker drukket.'));
    const days = ['man', 'tir', 'ons', 'tor', 'fre', 'lør', 'søn'];
    const mx = R.wd.indexOf(Math.max.apply(null, R.wd));
    cards.push(card('Hvornår drikker du?', 'Flest flasker åbnes om ' + ['mandagen', 'tirsdagen', 'onsdagen', 'torsdagen', 'fredagen', 'lørdagen', 'søndagen'][mx] + '.',
      U.columns(R.wd.map(function (v, i) { return { label: days[i], v: v, tip: days[i] + ': ' + v + ' fl.' }; }), { h: 200, label: 'Ugedage', minW: 600 }), 'Flasker drukket pr. ugedag, alle år.'));
  } else h += '<div class="note" style="margin-top:12px">Med forbrugsdata (Consumed) fra CellarTracker får du også analyser af det, du drikker.</div>';
  const mn = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const bm = R.mB.indexOf(Math.max.apply(null, R.mB));
  const dm = R.mD.indexOf(Math.max.apply(null, R.mD));
  const MN = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
  cards.push(card('Hvornår køber og drikker du?', 'Du køber mest i ' + MN[bm] + (R.hasCon ? ' og drikker mest i ' + MN[dm] : '') + '.',
    U.lines(mn, [{ name: 'Købt', color: 'var(--accent)', ys: R.mB }].concat(R.hasCon ? [{ name: 'Drukket', color: '#7B2433', ys: R.mD }] : []), { h: 220, label: 'Måneder' }), 'Flasker pr. måned, alle år lagt sammen.'));
  const rp = last(function (r) { return r.repeat; }), rp0 = first(function (r) { return r.repeat; });
  cards.push(card('Nye eller kendte producenter?', rp ? 'I ' + rp.y + ' gik ' + K.n0(rp.repeat) + ' % af købene til producenter, du har købt før' + (rp0 && rp0.y !== rp.y ? ' (' + K.n0(rp0.repeat) + ' % i ' + rp0.y + ')' : '') + '.' : '',
    L([{ name: 'Genkøb', color: 'var(--accent)', ys: per.map(function (r) { return r.bought >= 5 ? r1(r.repeat) : null; }) }], { fmt: function (v) { return K.n0(v) + ' %'; }, label: 'Genkøb' }), 'Andel af årets købte flasker fra producenter, du havde købt før det år.'));
  h += '<div class="grid g2 section" style="margin-top:14px">' + cards.join('') + '</div>';
  if (R.hasCon) h += '<div class="section">' + P.tasteShift(R) + '</div>';
  if (R.hasCon) h += '<div class="section">' + P.seasonDial(R) + '</div>';
  return h;
};

/* ---------- Dit vinår ---------- */
P.yearStats = function (y) {
  const db = A.db; const ef = K.eventFilter(K.filters);
  const pur = db.purchases.filter(ef).filter(function (p) { return !isRest(p); });
  const con = db.consumed.filter(ef).filter(function (c) { return c.drunk; });
  const py = pur.filter(function (p) { return p.date.getFullYear() === y; }), prev = pur.filter(function (p) { return p.date.getFullYear() === y - 1; });
  const cy = con.filter(function (c) { return c.date.getFullYear() === y; });
  const qty = function (l) { return l.reduce(function (a, p) { return a + p.qty; }, 0); };
  const val = function (l) { return Math.round(l.reduce(function (a, p) { return a + p.qty * (p.price || 0); }, 0)); };
  const avgP = function (l) { const pr = l.filter(function (p) { return p.price > 0; }); const q = qty(pr); return q ? r1(pr.reduce(function (a, p) { return a + p.qty * p.price; }, 0) / q) : null; };
  const top = function (l, dim, n) { return K.rank(l.map(evItem), dim).slice(0, n).map(function (r) { return { navn: r.name, flasker: r.v }; }); };
  const first = function (dim) { const m = {}; pur.slice().sort(function (a, b) { return a.date - b.date; }).forEach(function (p) { const k = K.DIMS[dim].get(evItem(p)); if (m[k] === undefined) m[k] = p.date.getFullYear(); }); return Object.keys(m).filter(function (k) { return m[k] === y; }).map(function (k) { return K.dimName(dim, k); }); };
  const sh = function (l) { const t = qty(l) || 1; const o = {}; K.rank(l.map(evItem), 'region').forEach(function (r) { o[r.name] = 100 * r.v / t; }); return o; };
  const a = sh(py), b = sh(prev);
  const shifts = Object.keys(Object.assign({}, a, b)).map(function (k) { return { region: k, aendring_pp: r1((a[k] || 0) - (b[k] || 0)) }; }).filter(function (x) { return Math.abs(x.aendring_pp) >= 3; }).sort(function (x, y2) { return y2.aendring_pp - x.aendring_pp; });
  const dyr = py.filter(function (p) { return p.price > 0; }).sort(function (x, y2) { return y2.price - x.price; })[0];
  const ages = []; py.forEach(function (p) { if (!p.w.nv) for (let i = 0; i < p.qty; i++) ages.push(y - p.w.vintage); });
  const months = new Array(12).fill(0); py.forEach(function (p) { months[p.date.getMonth()] += p.qty; });
  const mi = months.indexOf(Math.max.apply(null, months));
  const cAges = cy.filter(function (c) { return !c.w.nv; });
  const oldest = cAges.slice().sort(function (x, y2) { return x.w.vintage - y2.w.vintage; })[0];
  const np = first('producer');
  return {
    aar: y, ufuldstaendigt: y === new Date().getFullYear(),
    koebt: { flasker: qty(py), vaerdi_eur: val(py), gns_pris_eur: avgP(py), koebslinjer: py.length, top_regioner: top(py, 'region', 5), top_druer: top(py, 'grape', 5), top_producenter: top(py, 'producer', 5), farver: top(py, 'color', 4), forhandlere: top(py, 'store', 3),
      nye_producenter_antal: np.length, nye_producenter: np.slice(0, 12), nye_regioner: first('region'), nye_druer: first('grape'),
      dyreste: dyr ? { vin: dyr.w.name + ' ' + (dyr.w.nv ? 'NV' : dyr.w.vintage), pris_eur: Math.round(dyr.price) } : null,
      gns_alder_ved_koeb_aar: ages.length ? r1(ages.reduce(function (s, v) { return s + v; }, 0) / ages.length) : null,
      travleste_maaned: months[mi] ? ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'][mi] : null },
    sidste_aar: { flasker: qty(prev), vaerdi_eur: val(prev), gns_pris_eur: avgP(prev) },
    regionsforskydninger_mod_sidste_aar: shifts.slice(0, 6),
    drukket: A.db.hasConsumed ? { flasker: qty(cy), top_regioner: top(cy, 'region', 4), top_druer: top(cy, 'grape', 4), aeldste: oldest ? oldest.w.name + ' ' + oldest.w.vintage : null,
      gns_alder_aar: cAges.length ? r1(cAges.reduce(function (s, c) { return s + (y - c.w.vintage) * c.qty; }, 0) / qty(cAges)) : null } : 'ikke registreret'
  };
};
P.vinaar = function () {
  let h = head('Dit vinår', 'Året der gik i kælderen: hvad du købte, opdagede og drak.');
  if (!A.db.hasPurchases) return h + '<div class="note">Dit vinår kræver købshistorikken fra CellarTracker (Purchase), og gerne forbrug (Consumed).</div>';
  const years = Array.from(new Set(A.db.purchases.map(function (p) { return p.date.getFullYear(); }))).sort(function (a, b) { return b - a; });
  const y = +ui('yr_y', years[0]);
  // ét færdigt billede pr. år, så tal og grafer skifter løbende, mens man trækker i slideren
  const block = function (yy) {
    const s = P.yearStats(yy);
    return (s.ufuldstaendigt ? '<div style="margin:0 0 10px"><span class="tag">' + yy + ' er ikke slut endnu</span></div>' : '') + U.kpis([
      { v: K.n0(s.koebt.flasker), l: 'Købte flasker', act: 'yr-buys', y: yy, s: s.sidste_aar.flasker ? (s.koebt.flasker >= s.sidste_aar.flasker ? '+' : '') + K.n0(s.koebt.flasker - s.sidste_aar.flasker) + ' mod ' + (yy - 1) : '' },
      { v: K.money(s.koebt.vaerdi_eur), l: 'Spenderet', act: 'yr-buys', y: yy, s: s.koebt.gns_pris_eur ? 'gns. ' + K.money(s.koebt.gns_pris_eur) + ' pr. flaske' : '' },
      { v: K.n0(s.koebt.nye_producenter_antal), l: 'Nye producenter' },
      { v: typeof s.drukket === 'object' ? K.n0(s.drukket.flasker) : '–', l: 'Drukket', act: typeof s.drukket === 'object' && s.drukket.flasker ? 'yr-drunk' : '', y: yy }
    ]) + P.yearCharts(yy);
  };
  h += '<div class="toolbar" style="flex-wrap:nowrap">' + U.yearSlider('yr_y', years.slice().reverse(), y, { play: false, frames: true, rerender: true }) + '</div>';
  h += '<div data-frames-of="yr_y">' + years.map(function (yy) { return '<div data-frame="' + yy + '"' + (yy === y ? '' : ' hidden') + '>' + block(yy) + '</div>'; }).join('') + '</div>';
  return h;
};
/* skuffe med alle køb i et år, nyeste først */
P.showBuys = function (y) {
  const ef = K.eventFilter(K.filters);
  const list = K.mergeBuys(A.db.purchases.filter(ef).filter(function (p) { return !isRest(p) && p.date.getFullYear() === y; })).sort(function (a, b) { return b.date - a.date; });
  const tq = list.reduce(function (a, p) { return a + p.qty; }, 0), tv = list.reduce(function (a, p) { return a + p.qty * (p.price || 0); }, 0);
  const now = new Date().getFullYear();
  let rows = '';
  list.forEach(function (p) {
    const w = p.w;
    rows += '<tr class="click" data-wine="' + e(w.id) + '"><td><b>' + e(w.producerRaw) + '</b> ' + e(w.label) + ' ' + (w.nv ? 'NV' : w.vintage) +
      '<div class="faint" style="font-size:.8rem">' + e([w.regionDa, w.cls, p.store].filter(Boolean).join(' · ')) + '</div></td>' +
      '<td class="r num" style="white-space:nowrap">' + K.date(p.date).replace(/ \d{4}$/, '') + '</td><td class="r num">' + p.qty + '</td><td class="r num" style="white-space:nowrap">' + (p.price > 0 ? K.money(p.price) : '–') + '</td></tr>';
  });
  A.drawer('<div class="eyebrow">Dit vinår</div><h2 style="margin:4px 0 10px">Købt i ' + y + '</h2>' +
    '<p class="muted" style="margin:0 0 14px">' + K.n0(tq) + ' fl. · ' + K.n0(list.length) + ' køb · ' + K.money(tv) + (y === now ? ' · året er ikke slut' : '') + '</p>' +
    (list.length ? '<div class="tw"><table class="dv sl"><thead><tr><th>Vin</th><th class="r">Dato</th><th class="r">Fl.</th><th class="r">Pr. fl.</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">Ingen køb i ' + y + ' i udsnittet.</div>'));
};
P.yearCharts = function (y) {
  const ef = K.eventFilter(K.filters);
  const pur = A.db.purchases.filter(ef).filter(function (p) { return !isRest(p) && p.date.getFullYear() === y; });
  const con = A.db.consumed.filter(ef).filter(function (c) { return c.drunk && c.date.getFullYear() === y; });
  if (!pur.length && !con.length) return '';
  const pi = pur.map(evItem), ci = con.map(function (c) { const i = evItem(c); i.price = c.price || c.w.price || 0; return i; });
  const mn = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const mB = new Array(12).fill(0), mD = new Array(12).fill(0);
  pur.forEach(function (p) { mB[p.date.getMonth()] += p.qty; }); con.forEach(function (c) { mD[c.date.getMonth()] += c.qty; });
  const nowM = y === new Date().getFullYear() ? new Date().getMonth() : 11;
  const cut = function (a) { return a.map(function (v, i) { return i <= nowM ? v : null; }); };
  const ser = [{ name: 'Købt', color: 'var(--accent)', ys: cut(mB) }].concat(con.length ? [{ name: 'Drukket', color: '#7B2433', ys: cut(mD) }] : []);
  const out = [];
  out.push(panel('Måned for måned', U.lines(mn, ser, { h: 240, label: 'Måned for måned', minW: 760 }), { def: 'Flasker købt' + (con.length ? ' og drukket' : '') + ' pr. måned i ' + y + '.' }));
  out.push(panel('Vintyper', '<div class="eyebrow" style="margin:0 0 4px">Købt</div>' + U.stack(pi, 'cls') + (con.length ? '<div class="eyebrow" style="margin:14px 0 4px">Drukket</div>' + U.stack(ci, 'cls') : ''), { def: 'Fordeling af årets flasker på vintype.' }));
  out.push(panel('Regioner, købt', U.bars(pi, 'region', { measure: 'bottles', top: 8 })));
  if (con.length) out.push(panel('Regioner, drukket', U.bars(ci, 'region', { measure: 'bottles', top: 8 })));
  out.push(panel('Priser på årets køb', P.priceChart(pi), { def: 'Købte flasker pr. prisinterval (pr. flaske, i euro).' }));
  if (con.length) {
    const bins = [['0–2', 0, 2], ['3–4', 3, 4], ['5–6', 5, 6], ['7–9', 7, 9], ['10–14', 10, 14], ['15+', 15, 999]];
    const cnt = bins.map(function (b) { return con.filter(function (c) { if (c.w.nv) return false; const a = y - c.w.vintage; return a >= b[1] && a <= b[2]; }).reduce(function (s, c) { return s + c.qty; }, 0); });
    out.push(panel('Alder på det, du drak', U.columns(bins.map(function (b, i) { return { label: b[0], v: cnt[i], tip: b[0] + ' år: ' + cnt[i] + ' fl.' }; }), { h: 180, label: 'Alder', minW: 520 }), { def: 'Flasker drukket i ' + y + ' efter vinens alder (år minus årgang). NV tæller ikke med.' }));
    const topW = Array.from(K.group(ci, function (i) { return i.w.id; }).values()).sort(function (a, b) { return K.sum(b) - K.sum(a); }).slice(0, 5);
    out.push(panel('Det drak du mest af', '<div style="display:grid;gap:6px">' + topW.map(function (l) { const w = l[0].w; return '<button type="button" class="link" style="text-align:left" data-wine="' + e(w.id) + '"><b>' + e(w.producerRaw) + '</b> ' + e(w.label) + ' ' + (w.nv ? 'NV' : w.vintage) + ' <span class="faint">· ' + K.sum(l) + ' fl.</span></button>'; }).join('') + '</div>'));
  }
  return '<div class="grid g2 section" style="margin-top:16px">' + out.join('') + '</div>';
};


/* ================================================================ FLYTTEPLAN: hvad skal flyttes mellem to lokationer (fx Weekend og Bunkeren) */
P.mvWk = function () { return (K.settings().weekendLocations || []).filter(function (l) { return A.db.locations.indexOf(l) >= 0; }); };
P.mvSides = function () { const wk = P.mvWk(); return (wk.length ? [['#wk', 'Lejligheden']] : []).concat(A.db.locations.filter(Boolean).map(function (l) { return [l, l]; })); };
P.mvOk = function () { return A.db.hasLoc && A.db.bottleLevel && A.db.locations.filter(Boolean).length >= 2; };
P.mvName = function (side) { return side === '#wk' ? 'Lejligheden' : side; };
P.mvLocs = function (side) { return side === '#wk' ? P.mvWk() : [side]; };
P.mvPlan = function () {
  const pl = K.store.get('moveplan', null) || {};
  const sides = P.mvSides().map(function (o) { return o[0]; });
  if (sides.indexOf(pl.a) < 0) pl.a = sides[0];
  if (sides.indexOf(pl.b) < 0 || pl.b === pl.a) pl.b = sides.indexOf('Bunkeren') >= 0 && pl.a !== 'Bunkeren' ? 'Bunkeren' : sides.find(function (v) { return v !== pl.a && (pl.a !== '#wk' || P.mvWk().indexOf(v) < 0); }) || sides[1];
  pl.sel = pl.sel || {};
  return pl;
};
P.mvSave = function (pl) { pl.ts = Date.now(); K.store.set('moveplan', pl); A.pushSoon(); };
P.mvKey = function (from, to, id, ml) { return from + '>' + to + '|' + id + '|' + ml; };
P.mvKeyParts = function (k) { const i = k.indexOf('|'), ft = k.slice(0, i).split('>'), r = k.slice(i + 1), j = r.lastIndexOf('|'); return { from: ft[0], to: ft[1], id: r.slice(0, j), ml: +r.slice(j + 1) }; };
P.mvQty = function (side, id, ml) { const ls = P.mvLocs(side); return A.all.filter(function (i) { return i.w.id === id && i.ml === ml && ls.indexOf(i.loc) >= 0; }).reduce(function (a, i) { return a + i.qty; }, 0); };
/* gennemført, når modtagersiden har fået mindst det antal flasker, der var planlagt */
P.mvDone = function (k, en) { const x = P.mvKeyParts(k); return P.mvQty(x.to, x.id, x.ml) >= (en.toBase || 0) + en.n; };
P.mvCount = function () { if (!P.mvOk()) return 0; const pl = K.store.get('moveplan', null); if (!pl || !pl.sel) return 0; return Object.keys(pl.sel).reduce(function (a, k) { return a + (P.mvDone(k, pl.sel[k]) ? 0 : pl.sel[k].n); }, 0); };
P.mvWineName = function (id) { const w = A.db.wines.get(id); return w ? w.producerRaw + ' ' + w.label + ' ' + (w.nv ? 'NV' : w.vintage) : 'Ukendt vin'; };
P.mvGroups = function (pl) {
  const g = new Map();
  Object.keys(pl.sel).forEach(function (k) { const x = P.mvKeyParts(k), gk = x.from + '>' + x.to; if (!g.has(gk)) g.set(gk, { from: x.from, to: x.to, rows: [] }); g.get(gk).rows.push({ k: k, x: x, en: pl.sel[k], done: P.mvDone(k, pl.sel[k]) }); });
  g.forEach(function (v) { v.rows.sort(function (a, b) { return P.mvWineName(a.x.id).localeCompare(P.mvWineName(b.x.id), 'da'); }); });
  return Array.from(g.values());
};
P.mvText = function () {
  const pl = P.mvPlan(); const out = [];
  P.mvGroups(pl).forEach(function (gr) {
    const rows = gr.rows.filter(function (r) { return !r.done; }); if (!rows.length) return;
    const n = rows.reduce(function (a, r) { return a + r.en.n; }, 0);
    out.push('Fra ' + P.mvName(gr.from) + ' til ' + P.mvName(gr.to) + ' (' + n + ' fl.)');
    rows.forEach(function (r) { const fl = P.mvLocs(gr.from).length > 1 ? P.mvWhere(gr.from, r.x.id, r.x.ml) : ''; out.push('- ' + P.mvWineName(r.x.id) + (r.x.ml !== 750 ? ' ' + K.sizeLabel(r.x.ml) : '') + ' (' + r.en.n + ' fl.)' + (fl ? ' · ' + fl : '')); });
    out.push('');
  });
  return out.join('\n').trim();
};
P.mvWhere = function (side, id, ml) { const ls = P.mvLocs(side), m = {}; A.all.forEach(function (i) { if (i.w.id === id && i.ml === ml && ls.indexOf(i.loc) >= 0) m[i.loc] = (m[i.loc] || 0) + i.qty; }); const ks = Object.keys(m); return ks.length ? 'fra ' + (ks.length === 1 ? ks[0] : ks.map(function (l) { return l + ' ' + m[l]; }).join(', ')) : ''; };
P.mvCopyFallback = function (txt) { const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) { /* */ } ta.remove(); };
P.mvCol = function (pl, from, to, words) {
  const ls = P.mvLocs(from);
  const f = K.cloneFilters(K.filters); delete f.dims.location; const fn = K.filterFn(f);
  const lines = new Map();
  A.all.forEach(function (i) {
    if (ls.indexOf(i.loc) < 0 || !fn(i)) return;
    if (words.length && !words.every(function (w) { return i.w.search.indexOf(w) >= 0; })) return;
    const k = i.w.id + '|' + i.ml;
    if (!lines.has(k)) lines.set(k, { w: i.w, ml: i.ml, qty: 0, pq: 0, pv: 0, locs: {} });
    const l = lines.get(k); l.qty += i.qty; l.locs[i.loc] = (l.locs[i.loc] || 0) + i.qty; if (i.price > 0) { l.pq += i.qty; l.pv += i.qty * i.price; }
  });
  const arr = Array.from(lines.values()).sort(function (a, b) { return a.w.producerRaw.localeCompare(b.w.producerRaw, 'da') || (a.w.nv === b.w.nv ? (a.w.nv ? 0 : a.w.vintage - b.w.vintage) : a.w.nv ? -1 : 1) || ((a.pq ? a.pv / a.pq : 1e9) - (b.pq ? b.pv / b.pq : 1e9)) || a.w.label.localeCompare(b.w.label, 'da'); });
  const tq = arr.reduce(function (a, l) { return a + l.qty; }, 0);
  let sumSel = 0;
  const rows = arr.map(function (l) {
    const key = P.mvKey(from, to, l.w.id, l.ml); const en = pl.sel[key]; const n = en ? Math.min(en.n, l.qty) : 0; sumSel += n;
    let boxes = '';
    for (let k = 1; k <= l.qty; k++) boxes += '<button type="button" class="mvb' + (k <= n ? ' on' : '') + '" data-act="mv-box" data-key="' + e(key) + '" data-k="' + k + '" aria-label="Flyt ' + k + ' fl." aria-pressed="' + (k <= n) + '"></button>';
    const sub = [l.w.regionDa, l.w.cls, l.pq ? K.money(l.pv / l.pq) : '', ls.length > 1 ? Object.keys(l.locs).map(function (x) { return x + ' ' + l.locs[x]; }).join(', ') : ''].filter(Boolean).join(' · ');
    return '<div class="mvrow' + (n ? ' sel' : '') + '"><div class="mvt"><b>' + e(l.w.producerRaw) + '</b> ' + e(l.w.label) + ' ' + (l.w.nv ? 'NV' : l.w.vintage) + (l.ml !== 750 ? ' <span class="faint">' + K.sizeLabel(l.ml) + '</span>' : '') +
      '<div class="faint" style="font-size:.8rem">' + e(sub) + '</div></div><div class="mvbs">' + boxes + '</div></div>';
  }).join('');
  return '<div class="mvhead"><b>' + e(P.mvName(from)) + '</b> <span class="faint">' + K.n0(tq) + ' fl.' + (sumSel ? ' · ' + sumSel + ' valgt til ' + e(P.mvName(to)) : '') + '</span></div>' +
    (rows || '<div class="empty">Ingen flasker' + (words.length ? ' matcher søgningen' : '') + '.</div>');
};
P.flyt = function () {
  const pl = P.mvPlan();
  let h = head('Flytteplan', 'Sæt flueben ved de flasker, du vil flytte. Én boks pr. flaske. Planen gemmes, og når flytningen er registreret i CellarTracker, krydses den af her ved næste synkronisering. ' + filterNote());
  const sides = P.mvSides();
  const mvSel = function (side, cur) { return '<select data-act="mv-side" data-side="' + side + '" aria-label="Side ' + side.toUpperCase() + '">' + sides.map(function (o) { return '<option value="' + e(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + e(o[1]) + '</option>'; }).join('') + '</select>'; };
  h += '<div class="toolbar mvsides">' + mvSel('a', pl.a) + '<button type="button" class="btn sm" data-act="mv-swap" aria-label="Byt om">⇄</button>' + mvSel('b', pl.b) + '</div>';
  // planen
  const gs = P.mvGroups(pl);
  const open = gs.reduce(function (a, g) { return a + g.rows.filter(function (r) { return !r.done; }).reduce(function (b, r) { return b + r.en.n; }, 0); }, 0);
  const anyDone = gs.some(function (g) { return g.rows.some(function (r) { return r.done; }); });
  // de to retninger for de valgte sider står altid øverst; andre retninger (fra tidligere valg) efter dem
  const want = [pl.a + '>' + pl.b, pl.b + '>' + pl.a];
  want.forEach(function (gk) { if (!gs.some(function (g) { return g.from + '>' + g.to === gk; })) { const x = gk.split('>'); gs.push({ from: x[0], to: x[1], rows: [] }); } });
  gs.sort(function (a, b) { const ia = want.indexOf(a.from + '>' + a.to), ib = want.indexOf(b.from + '>' + b.to); return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib); });
  let ph = '';
  gs.forEach(function (g, gi) {
    const n = g.rows.reduce(function (a, r) { return a + (r.done ? 0 : r.en.n); }, 0);
    ph += '<div class="ph" style="margin:' + (gi ? '18px' : '0') + ' 0 6px"><h3>Fra ' + e(P.mvName(g.from)) + ' til ' + e(P.mvName(g.to)) + ' · ' + n + ' fl.</h3></div>' + (g.rows.length ? '' : '<div class="faint" style="font-size:.9rem">Ingen flasker valgt.</div>') + P.mvSplit(g) + g.rows.map(function (r) {
      return '<div class="mvpl' + (r.done ? ' done' : '') + '"><span>' + (r.done ? '✓ ' : P.mvDots(g.from, r)) + e(P.mvWineName(r.x.id)) + (r.x.ml !== 750 ? ' ' + K.sizeLabel(r.x.ml) : '') + ' <span class="faint">' + r.en.n + ' fl.' + (r.done ? ' · flyttet' : '') + '</span></span><button type="button" class="mvx" data-act="mv-del" data-key="' + e(r.k) + '" aria-label="Fjern">×</button></div>';
    }).join('');
  });
  const anyRows = gs.some(function (g) { return g.rows.length; });
  h += '<div class="section">' + '<section class="panel">' + ph + (anyRows ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' + (open ? '<button type="button" class="btn pri sm" data-act="mv-copy">Kopiér listen</button>' : '') + (anyDone ? '<button type="button" class="btn sm" data-act="mv-clear" data-done="1">Fjern gennemførte</button>' : '') + '<button type="button" class="btn sm" data-act="mv-clear">Ryd planen</button></div>' : '') + '</section></div>';
  // søgning og de to sider
  h += '<div class="toolbar"><span class="sbox"><input type="search" id="mv-q" placeholder="Søg i begge sider …" value="' + e(ui('mvq', '')) + '"><button type="button" class="sclear" id="mv-clear" aria-label="Ryd søgning"' + (ui('mvq', '') ? '' : ' hidden') + '>×</button></span></div>';
  const tab = ui('mv_t', 'a');
  h += '<div class="mvtabs">' + U.seg('mv_t', [['a', P.mvName(pl.a)], ['b', P.mvName(pl.b)]], tab) + '</div>';
  h += '<div id="mv-cols">' + P.mvCols(pl) + '</div>';
  return h;
};
P.mvCols = function (pl) {
  pl = pl || P.mvPlan(); const tab = ui('mv_t', 'a');
  const words = K.fold(ui('mvq', '')).trim().split(/\s+/).filter(Boolean);
  return '<div class="mvgrid"><div class="mvcol' + (tab === 'a' ? '' : ' off') + '">' + P.mvCol(pl, pl.a, pl.b, words) + '</div><div class="mvcol' + (tab === 'b' ? '' : ' off') + '">' + P.mvCol(pl, pl.b, pl.a, words) + '</div></div>';
};

/* hvor kommer de valgte flasker fra, når siden består af flere lokationer (fx Lejligheden) */
P.mvSplit = function (g) {
  const ls = P.mvLocs(g.from); if (ls.length < 2) return '';
  const cnt = {}; let unsure = 0, tot = 0;
  g.rows.forEach(function (r) {
    if (r.done) return;
    const o = P.mvRowLocs(g.from, r); tot += o.n;
    o.parts.forEach(function (x) { cnt[x.loc] = (cnt[x.loc] || 0) + x.n; }); unsure += o.unsure;
  });
  if (!tot) return '';
  const parts = ls.map(function (l, i) { return { name: l, n: cnt[l] || 0, color: U.series(i) }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; });
  if (unsure) parts.push({ name: 'Ligger flere steder', n: unsure, color: 'var(--line-2)' });
  return '<div class="mvsplit"><div class="mvbar">' + parts.map(function (x) { return '<span style="flex:' + x.n + ';background:' + x.color + '" title="' + e(x.name) + ': ' + x.n + ' fl."></span>'; }).join('') + '</div>' +
    '<div class="mvleg">' + parts.map(function (x) { return '<span><i style="background:' + x.color + '"></i>' + e(x.name) + ' <b>' + x.n + '</b></span>'; }).join('') + '</div></div>';
};

/* hvilke lokationer en valgt vin kommer fra: sikre dele og et usikkert rest (vinen ligger flere steder, og kun nogle flyttes) */
P.mvRowLocs = function (side, r) {
  const ls = P.mvLocs(side), m = {}; let all = 0;
  A.all.forEach(function (i) { if (i.w.id === r.x.id && i.ml === r.x.ml && ls.indexOf(i.loc) >= 0) { m[i.loc] = (m[i.loc] || 0) + i.qty; all += i.qty; } });
  const ks = Object.keys(m), n = Math.min(r.en.n, all);
  if (ks.length === 1) return { n: n, parts: [{ loc: ks[0], n: n }], unsure: 0 };
  if (n === all) return { n: n, parts: ks.map(function (k) { return { loc: k, n: m[k] }; }), unsure: 0 };
  return { n: n, parts: [], unsure: n, maybe: ks };
};
P.mvDots = function (side, r) {
  const ls = P.mvLocs(side); if (ls.length < 2) return '';
  const o = P.mvRowLocs(side, r);
  const dot = function (c, t) { return '<i class="mvdot" style="background:' + c + '" title="' + e(t) + '"></i>'; };
  if (o.unsure) return dot('var(--line-2)', 'Ligger flere steder: ' + o.maybe.join(', '));
  return o.parts.map(function (x) { return dot(U.series(ls.indexOf(x.loc)), x.loc); }).join('');
};
