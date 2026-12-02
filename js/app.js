/* Min kælder — app: datakilder, navigation, globale filtre, skuffer og import. */
'use strict';

const A = window.A = { db: null, all: [], view: [], route: { page: 'overblik' }, back: [], ui: {}, src: { mode: 'none' }, history: [], catalog: {}, log: [] };
const $ = function (id) { return document.getElementById(id); };

const PAGES = [
  ['overblik', 'Overblik'], ['samling', 'Samling'], ['udforsk', 'Udforsk'], ['udvikling', 'Udvikling & værdi'], ['ai', 'Sommelier'], '-', ['lab', 'Cellar Lab']
];
/* Undersider samlet under én fane: side → [fane, ui-nøgle] */
const SUB = { geografi: ['udforsk', 'uf'], druer: ['udforsk', 'uf'], producenter: ['udforsk', 'uf'], forhandlere: ['udforsk', 'uf'], vaerdi: ['udvikling', 'udv'], mad: ['ai', 'ai_v'], spoerg: ['ai', 'ai_v'], analyse: ['ai', 'ai_v'], aar: ['ai', 'ai_v'] };

/* ---------------------------------------------------------------- datakilder */

A.load = async function () {
  const s = K.settings();
  A.notice = '';
  if (s.syncUrl && s.syncKey) {
    // Vis straks de senest hentede data, og hent nye i baggrunden; siden tegnes kun om, hvis noget har ændret sig.
    const cached = K.store.get('lastPayload', null);
    if (cached && cached.tables) {
      A.usePayload(cached, true, true);
      A.revalidate(cached);
      return;
    }
    try {
      $('src-line').textContent = 'Henter fra CellarTracker-synk …';
      const res = await fetch(s.syncUrl + (s.syncUrl.indexOf('?') >= 0 ? '&' : '?') + 'key=' + encodeURIComponent(s.syncKey), { redirect: 'follow' });
      const p = await res.json();
      if (!p.ok) throw new Error(p.error || 'Ukendt fejl');
      K.store.set('lastPayload', p);
      A.usePayload(p, true);
      return;
    } catch (e) {
      const p = K.store.get('lastPayload', null);
      A.notice = 'Kunne ikke hente fra synkroniseringen (' + (e.message || e) + '). ' + (p ? 'Viser de senest hentede data.' : '');
      if (p) { A.usePayload(p, false); return; }
    }
  }
  const t = K.store.get('tables', null);
  if (t && t.List) {
    A.src = { mode: 'local', live: false, imported: K.store.get('importedAt', null) };
    A.history = K.store.get('history', []);
    A.catalog = K.store.get('catalog', {});
    A.log = K.store.get('log', []);
    A.setDb(K.build(t));
    return;
  }
  if (window.EMBEDDED && window.EMBEDDED.List) {
    A.src = { mode: 'demo', live: false, imported: window.EMBEDDED.date };
    A.history = [];
    A.setDb(K.build(window.EMBEDDED));
    return;
  }
  A.src = { mode: 'none' };
  A.setDb(K.build({ List: '' }));
};

A.payloadUrl = function () { const s = K.settings(); return s.syncUrl + (s.syncUrl.indexOf('?') >= 0 ? '&' : '?') + 'key=' + encodeURIComponent(s.syncKey); };
/* Hent nye data i baggrunden. Telefonen kan have mistet nettet et øjeblik (fx lige efter den vågner),
   så der prøves igen et par gange, før der vises en besked, og igen når appen kommer i forgrunden. */
A.revalidate = async function (cached, attempt) {
  attempt = attempt || 0;
  try {
    const res = await fetch(A.payloadUrl(), { redirect: 'follow', cache: 'no-store' });
    const p = await res.json();
    if (!p.ok) throw new Error(p.error || 'Ukendt fejl');
    const sig = function (x) { return JSON.stringify([x.status, (x.history || []).length, x.pendingList, x.ai, Object.keys(x.tables || {}).map(function (k) { return (x.tables[k] || '').length; })]); };
    const changed = sig(p) !== sig(cached);
    K.store.set('lastPayload', p);
    A.lastFetch = Date.now();
    const hadNotice = !!A.notice; A.notice = '';
    if (changed) { A.usePayload(p, true); return; }
    A.src.refreshing = false; A.src.live = true; A.src.ai = !!p.ai;
    if (hadNotice) A.refresh(); else $('src-line').textContent = A.sourceText();
  } catch (e) {
    if (attempt < 2) { setTimeout(function () { A.revalidate(cached, attempt + 1); }, attempt ? 6000 : 2000); return; }
    A.src.refreshing = false; A.src.live = false;
    const net = /load failed|failed to fetch|network/i.test(String(e.message || e));
    A.notice = net ? 'Ingen forbindelse til din synkronisering lige nu. Viser de senest hentede data; der prøves igen, når appen åbnes.' : 'Kunne ikke hente nye data fra synkroniseringen (' + (e.message || e) + '). Viser de senest hentede.';
    A.refresh();
  }
};
document.addEventListener('visibilitychange', function () {
  const s = K.settings();
  if (document.visibilityState === 'visible' && s.syncUrl && s.syncKey && A.src && A.src.mode === 'sync' && (!A.lastFetch || Date.now() - A.lastFetch > 10 * 60000)) {
    A.revalidate(K.store.get('lastPayload', {}) || {});
  }
});
window.addEventListener('online', function () { if (A.notice && A.src && A.src.mode === 'sync') A.revalidate(K.store.get('lastPayload', {}) || {}); });
A.usePayload = function (p, live, refreshing) {
  A.src = { mode: 'sync', live: live, refreshing: !!refreshing, status: p.status || {}, ai: !!p.ai, aiProvider: typeof p.ai === 'string' ? p.ai : '', next: p.nextSync, pendingList: p.pendingList };
  A.history = p.history || [];
  A.catalog = p.catalog || {};
  A.log = p.log || [];
  if (p.aliases) K.store.set('aliases', p.aliases);
  if (p.settings && Array.isArray(p.settings.weekendLocations)) K.saveSettings({ weekendLocations: p.settings.weekendLocations });
  A.setDb(K.build(p.tables || {}));
};

A.setDb = function (db) {
  A.db = db; A.all = db.items;
  A.refresh();
};

A.sourceText = function () {
  const s = A.src;
  if (s.mode === 'sync') return (s.refreshing ? 'Opdaterer …' : s.live ? 'Synk fra CellarTracker' : 'Synk – ikke opdateret') + ' · ' + K.date(s.status && s.status.lastSuccess, true);
  if (s.mode === 'local') return 'Importeret fil · ' + K.date(s.imported, true);
  if (s.mode === 'demo') return 'Forhåndsvisning · eksport ' + K.date(s.imported);
  return 'Ingen data endnu';
};

/* ---------------------------------------------------------------- navigation */

A.go = function (page, extra, noPush) {
  if (SUB[page]) { A.ui[SUB[page][1]] = page; page = SUB[page][0]; }
  if (!noPush) A.back.push(A.route);
  if (A.back.length > 40) A.back.shift();
  A.route = Object.assign({ page: page }, extra || {});
  try { if (location.hash.slice(1) !== page) history.replaceState(null, '', '#' + page); } catch (e) { /* */ }
  const from = A.tabIndex(A.back.length ? A.back[A.back.length - 1].page : ''), to = A.tabIndex(page);
  A.render(); window.scrollTo(0, 0);
  if (!A._swiped && from >= 0 && to >= 0 && from !== to && A.slideIn) A.slideIn(to > from ? 1 : -1);
  A._swiped = false;
};
A.tabs = function () { return PAGES.filter(function (p) { return p !== '-'; }).map(function (p) { return p[0]; }); };
A.tabIndex = function (page) { if (SUB[page]) page = SUB[page][0]; return A.tabs().indexOf(page); };
A.goBack = function () {
  const r = A.back.pop();
  if (r) { A.route = r; try { history.replaceState(null, '', '#' + r.page); } catch (e) { /* */ } A.render(); }
  else A.go('overblik', null, true);
};
A.profile = function (dim, key) { A.go('profil', { dim: dim, key: key }); };

A.refresh = function () {
  A.view = K.apply(A.all, K.filters);
  A.renderNav(); A.renderFilters(); A.render();
};

A.renderNav = function () {
  const cb = document.getElementById('curbtn'); if (cb) cb.textContent = K.settings().currency === 'DKK' ? 'kr.' : '€';
  $('nav').innerHTML = PAGES.map(function (p) {
    if (p === '-') return '<div class="sep"></div>';
    const ps = A.route.page === 'profil' ? A.profileSection() : '';
    const on = A.route.page === p[0] || (ps && (ps === p[0] || (SUB[ps] && SUB[ps][0] === p[0])));
    return '<a href="#' + p[0] + '" data-nav="' + p[0] + '" class="' + (on ? 'on' : '') + '">' + p[1] + '</a>';
  }).join('');
  // den aktive fane rulles ind i topmenuen (vigtigt på telefon, hvor menuen kan rulle sidelæns)
  const act = $('nav').querySelector('a.on'); const nv = $('nav');
  if (act && nv.scrollWidth > nv.clientWidth) { const l = act.offsetLeft - (nv.clientWidth - act.offsetWidth) / 2; nv.scrollTo({ left: Math.max(0, l), behavior: A._navSmooth ? 'smooth' : 'auto' }); }
  A._navSmooth = true;
  document.querySelector('.gear') && document.querySelector('.gear').classList.toggle('on', A.route.page === 'data');
  $('src-line').textContent = A.sourceText();
  const st = A.db ? K.stats(A.all) : null;
  $('foot').innerHTML = st && st.bottles ? K.n0(st.bottles) + ' flasker i alt<br>' + K.n0(st.wines) + ' vine · ' + K.money(st.value) + (A.src.mode === 'sync' ? '<br>Næste synk: ' + K.esc(A.src.next || 'dagligt') : '') : '';
};
A.profileSection = function () {
  const d = A.route.dim;
  return ['country', 'region', 'subregion', 'appellation', 'vineyard'].indexOf(d) >= 0 ? 'geografi' : ['producer', 'producerRaw'].indexOf(d) >= 0 ? 'producenter' : ['grape', 'varietal', 'color', 'cls'].indexOf(d) >= 0 ? 'druer' : '';
};

A.render = function () {
  U.resetReg();
  const v = $('view');
  const fn = P[A.route.page] || P.overblik;
  // bevar tekst, man er i gang med at skrive (fx en ret i Mad og vin), når siden tegnes om
  v.querySelectorAll('textarea[id],input[type=search][id]').forEach(function (el) { A.drafts[el.id] = el.value; });
  // knaprækker, der kan rulles sidelæns, beholder deres position, når siden tegnes om
  const samePage = A._lastPage === A.route.page;
  const rowPos = samePage ? Array.prototype.map.call(v.querySelectorAll('.chiprow'), function (el) { return el.scrollLeft; }) : [];
  const winY = samePage ? window.scrollY : null;
  try { v.innerHTML = fn(); } catch (e) { console.error(e); v.innerHTML = '<div class="note bad">Siden kunne ikke vises: ' + K.esc(e.message) + '</div>'; }
  v.querySelectorAll('textarea[id]').forEach(function (el) { if (!el.value && A.drafts[el.id]) el.value = A.drafts[el.id]; });
  v.querySelectorAll('.chiprow').forEach(function (el, i) { if (rowPos[i]) el.scrollLeft = rowPos[i]; });
  if (winY !== null && Math.abs(window.scrollY - winY) > 2) window.scrollTo(0, winY);
  A._lastPage = A.route.page;
  if (A.paintDials) A.paintDials();
  A.renderNav();
  if (P.after) P.after();
};
A.drafts = {};

/* ---------------------------------------------------------------- filterlinje */

const FILTER_MAIN = ['location', 'country', 'region', 'producer', 'grape', 'color', 'cls', '#vintage', '#price', 'size', 'store'];
const FILTER_MORE = ['subregion', 'appellation', 'vineyard', 'varietal', 'producerRaw', 'type', 'priceBand'];

A.renderFilters = function () {
  const db = A.db; const f = K.filters;
  if (!db || !A.all.length) { $('fbar').innerHTML = ''; $('fbar').hidden = true; return; }
  $('fbar').hidden = false;
  const avail = K.dimsAvailable(db);
  const btn = function (d) {
    if (d === '#vintage') return '<button class="fbtn" data-fpop="#vintage">Årgang' + (f.vintage || !f.nv ? ' <span class="n">1</span>' : '') + '</button>';
    if (d === '#price') return '<button class="fbtn" data-fpop="#price">Pris' + (f.price || !f.zeroPrice ? ' <span class="n">1</span>' : '') + '</button>';
    if (avail.indexOf(d) < 0) return '';
    const n = f.dims[d] ? f.dims[d].vals.size : 0;
    return '<button class="fbtn' + (d === 'location' ? ' loc' : '') + '" data-fpop="' + d + '">' + K.DIMS[d].label + (n ? ' <span class="n">' + n + '</span>' : '') + '</button>';
  };
  const st = K.stats(A.view), tot = K.sum(A.all);
  const wk = (K.settings().weekendLocations || []).filter(function (l) { return db.locations.indexOf(l) >= 0; });
  let h = '<div class="fbar-row">' + FILTER_MAIN.map(btn).join('') +
    '<button class="fbtn" data-fpop="#more">Flere filtre</button>' +
    (db.hasLoc && wk.length ? '<button class="fbtn" data-weekend="1" title="Røde vine på ' + K.esc(wk.join(', ')) + '">Weekendvine</button>' : '') +
    '<span class="fsum num">' + (st.bottles === tot ? K.n0(tot) + ' fl.' : K.n0(st.bottles) + ' af ' + K.n0(tot) + ' fl.') + ' · ' + K.n0(st.wines) + ' vine · ' + K.money(st.value) + '</span></div>';
  // chips
  let chips = '';
  Object.keys(f.dims).forEach(function (d) {
    const fd = f.dims[d]; if (!fd.vals.size) return;
    const names = Array.from(fd.vals).map(function (k) { return K.dimName(d, k); });
    chips += '<span class="chip' + (fd.mode === 'out' ? ' out' : '') + '">' + K.DIMS[d].label + (fd.mode === 'out' ? ' undtagen' : '') + ': <b>' + K.esc(names.slice(0, 3).join(', ') + (names.length > 3 ? ' +' + (names.length - 3) : '')) + '</b><button data-unf="' + d + '" aria-label="Fjern filter">×</button></span>';
  });
  if (f.vintage) chips += '<span class="chip">Årgang: <b>' + f.vintage[0] + '–' + f.vintage[1] + '</b><button data-unf="#vintage" aria-label="Fjern">×</button></span>';
  if (!f.nv) chips += '<span class="chip">Uden NV<button data-unf="#nv" aria-label="Fjern">×</button></span>';
  if (f.price) chips += '<span class="chip">Pris: <b>' + K.n0(f.price[0]) + '–' + K.n0(f.price[1]) + ' €</b><button data-unf="#price" aria-label="Fjern">×</button></span>';
  if (!f.zeroPrice) chips += '<span class="chip">Uden ukendt pris<button data-unf="#zero" aria-label="Fjern">×</button></span>';
  if (chips) chips += '<button class="link" data-unf="#all" style="font-size:.85rem">Nulstil alle</button>';
  h += '<div class="chips">' + chips + '</div>';
  $('fbar').innerHTML = h;
};

A.setFilter = function (dim, vals, mode) {
  if (!vals || !vals.size) delete K.filters.dims[dim];
  else K.filters.dims[dim] = { mode: mode || 'in', vals: vals };
  A.refresh();
};
A.addFilter = function (dim, key) {
  const cur = K.filters.dims[dim];
  const vals = cur && cur.mode === 'in' ? new Set(cur.vals) : new Set();
  vals.add(key); A.setFilter(dim, vals, 'in');
};

/* popover med valg */
const pop = function () { return $('pop'); };
A.closePop = function () { pop().classList.remove('open'); pop().innerHTML = ''; A.popDim = null; };
A.openPop = function (anchor, dim) {
  A.popDim = dim;
  const p = pop(); const f = K.filters;
  let h = '';
  if (dim === '#vintage') {
    const ys = A.all.filter(function (i) { return !i.w.nv; }).map(function (i) { return i.w.vintage; });
    const lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
    h = '<div class="ph2"><b>Årgang</b>' + A.range2('v', lo, hi, 1, f.vintage ? f.vintage[0] : lo, f.vintage ? f.vintage[1] : hi) +
      '<label class="inl"><input type="checkbox" id="fv-nv"' + (f.nv ? ' checked' : '') + '> Medtag vine uden årgang (NV)</label></div>' +
      '<div class="pf"><button class="link" data-popclear="#vintage">Ryd</button><button class="btn sm pri" data-popapply="#vintage">Anvend</button></div>';
  } else if (dim === '#price') {
    const cap = A.priceCap();
    h = '<div class="ph2"><b>Pris pr. flaske</b>' + A.range2('p', 0, cap, 5, f.price ? Math.min(f.price[0], cap) : 0, f.price ? Math.min(f.price[1], cap) : cap) +
      '<label class="inl"><input type="checkbox" id="fp-z"' + (f.zeroPrice ? ' checked' : '') + '> Medtag flasker uden registreret pris</label><span class="faint" style="font-size:.78rem">Registreret indkøbspris. Står højre håndtag helt ude, er der intet loft.</span></div>' +
      '<div class="pf"><button class="link" data-popclear="#price">Ryd</button><button class="btn sm pri" data-popapply="#price">Anvend</button></div>';
  } else if (dim === '#more') {
    h = '<div class="ph2"><b>Flere filtre</b></div><div class="opts">' + FILTER_MORE.filter(function (d) { return K.dimsAvailable(A.db).indexOf(d) >= 0; }).map(function (d) {
      const n = f.dims[d] ? f.dims[d].vals.size : 0;
      return '<div class="opt" data-fpop="' + d + '">' + K.DIMS[d].label + (n ? '<span class="c">' + n + ' valgt</span>' : '') + '</div>';
    }).join('') + '</div>';
  } else {
    // tællinger ud fra alle andre filtre end denne dimension
    const g = K.cloneFilters(f); delete g.dims[dim];
    const base = K.apply(A.all, g);
    const r = K.rank(base, dim, 'bottles', { natural: !!K.DIMS[dim].order || K.DIMS[dim].numeric });
    const cur = f.dims[dim] || { mode: 'in', vals: new Set() };
    A.popSel = new Set(cur.vals); A.popMode = cur.mode;
    cur.vals.forEach(function (k) { if (!r.some(function (x) { return x.key === k; })) r.push({ key: k, name: K.dimName(dim, k), v: 0 }); });
    h = '<div class="ph2"><b>' + K.DIMS[dim].label + '</b><input type="search" id="pop-q" placeholder="Søg …" autocomplete="off">' +
      '<div>' + U.seg('popmode', [['in', 'Vis kun valgte'], ['out', 'Udelad valgte']], cur.mode) + '</div></div><div class="opts" id="pop-opts">' +
      r.map(function (x) { return '<label class="opt" data-q="' + K.esc(K.fold(x.name)) + '"><input type="checkbox" data-popv="' + K.esc(x.key) + '"' + (cur.vals.has(x.key) ? ' checked' : '') + '> ' + K.esc(x.name) + '<span class="c">' + K.n0(x.v) + '</span></label>'; }).join('') +
      '</div><div class="pf"><button class="link" data-popclear="' + dim + '">Ryd</button><button class="btn sm pri" data-popapply="' + dim + '">Anvend</button></div>';
  }
  p.innerHTML = h; p.classList.add('open'); p.querySelectorAll('.r2').forEach(A.range2Update);
  const rc = anchor.getBoundingClientRect();
  const w = p.offsetWidth;
  p.style.left = Math.max(12, Math.min(rc.left, window.innerWidth - w - 12)) + 'px';
  p.style.top = Math.min(rc.bottom + 6, window.innerHeight - p.offsetHeight - 12) + 'px';
  const q = $('pop-q'); if (q) { q.focus(); q.addEventListener('input', function () { const s = K.fold(q.value); p.querySelectorAll('[data-q]').forEach(function (o) { o.hidden = s && o.getAttribute('data-q').indexOf(s) < 0; }); }); }
};
A.applyPop = function (dim) {
  const f = K.filters;
  if (dim === '#vintage') {
    const a = +$('fv-a').value, b = +$('fv-b').value;
    const ys = A.all.filter(function (i) { return !i.w.nv; }).map(function (i) { return i.w.vintage; });
    f.vintage = a && b && (a > Math.min.apply(null, ys) || b < Math.max.apply(null, ys)) ? [Math.min(a, b), Math.max(a, b)] : null;
    f.nv = $('fv-nv').checked;
  } else if (dim === '#price') {
    const a = +$('fp-a').value, b = +$('fp-b').value, cap = A.priceCap();
    f.price = a > 0 || b < cap ? [Math.min(a, b), Math.max(a, b) >= cap ? 1e9 : Math.max(a, b)] : null;
    f.zeroPrice = $('fp-z').checked;
  } else {
    const vals = new Set(); pop().querySelectorAll('[data-popv]').forEach(function (c) { if (c.checked) vals.add(c.getAttribute('data-popv')); });
    if (vals.size) f.dims[dim] = { mode: A.popMode || 'in', vals: vals }; else delete f.dims[dim];
  }
  A.closePop(); A.refresh();
};
A.clearFilter = function (dim) {
  const f = K.filters;
  if (dim === '#all') { K.filters = K.blankFilters(); }
  else if (dim === '#vintage') { f.vintage = null; f.nv = true; }
  else if (dim === '#nv') f.nv = true;
  else if (dim === '#price') { f.price = null; f.zeroPrice = true; }
  else if (dim === '#zero') f.zeroPrice = true;
  else delete f.dims[dim];
  A.closePop(); A.refresh();
};

/* ---------------------------------------------------------------- skuffe */

A.drawer = function (html) {
  $('drawer-body').innerHTML = html;
  $('drawer').classList.add('open'); $('scrim').classList.add('open');
  $('drawer').scrollTop = 0;
};
A.closeDrawer = function () { $('drawer').classList.remove('open'); $('scrim').classList.remove('open'); };
A.showItems = function (reg) {
  const r = U._reg[reg]; if (!r) return;
  const st = K.stats(r.items);
  A.drawer('<div class="eyebrow">Udsnit</div><h2 style="margin:4px 0 10px">' + K.esc(r.title || 'Vine') + '</h2>' +
    '<p class="muted" style="margin:0 0 14px">' + K.n0(st.bottles) + ' fl. · ' + K.n0(st.wines) + ' vine · ' + K.money(st.value) + (st.zero ? ' · ' + st.zero + ' fl. uden pris' : '') + '</p>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px"><button class="btn sm" data-wlreg="' + reg + '">Lav vinkort af udsnittet</button><button class="btn sm" data-csvreg="' + reg + '">Hent som CSV</button></div>' +
    (P.samlingFlat ? P.samlingFlat(r.items, r.sort || 'producer', false) : U.wineTable(r.items)));
};
A.showWine = function (id) {
  const w = A.db.wines.get(id); if (!w) return;
  const its = A.all.filter(function (i) { return i.w.id === id; });
  const q = K.sum(its);
  const byLoc = K.rank(its, 'location');
  const buys = A.db.purchases.filter(function (p) { return p.w.id === id; });
  const drunk = A.db.consumed.filter(function (c) { return c.w.id === id; });
  const row = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
  const pl = function (dim, key, label) { return '<button class="link" data-dim="' + dim + '" data-key="' + K.esc(key) + '" data-prof="1">' + K.esc(label) + '</button>'; };
  A.drawer('<div class="eyebrow">' + K.esc(w.cls) + ' · ' + (w.nv ? 'NV' : w.vintage) + '</div><h2 style="margin:4px 0 4px">' + K.esc(w.name) + '</h2>' +
    '<p class="muted" style="margin:0 0 16px">' + K.n0(q) + ' fl. i beholdningen' + (w.pending ? ' · ' + w.pending + ' på bestilling' : '') + '</p>' +
    '<dl class="kv">' + row('Producent', pl('producer', w.producer, w.producerRaw) + (w.producer !== w.producerRaw ? ' <span class="tag">gruppe: ' + K.esc(w.producer) + '</span>' : '')) +
    row('Cuvée / designation', K.esc(w.designation)) + row('Mark', K.esc(w.vineyard)) +
    row('Land', pl('country', w.country, w.countryDa)) + row('Region', pl('region', w.regionKey, w.regionDa)) + row('Underområde', w.subregion ? pl('subregion', w.subregion, w.subregion) : '') + row('Appellation', w.appellation ? pl('appellation', w.appellation, w.appellation) : '') +
    row('Farve', K.esc(w.color)) +
    row('Drue', pl('grape', w.master, w.master) + (w.varietal !== w.master ? ' <span class="muted">(' + K.esc(w.varietal) + ')</span>' : '')) +
    row('Pris pr. flaske', w.price > 0 ? K.money(w.price, 2) : '<span class="faint">ikke registreret</span>') +
    row('Størrelser', K.esc(Array.from(new Set(its.map(function (i) { return K.sizeLabel(i.ml); }))).join(', '))) +
    (A.db.hasLoc ? row('Lokation', byLoc.map(function (l) { return K.esc(l.name) + ': ' + l.v + ' fl.'; }).join('<br>')) : '') +
    row('Købt hos', K.rank(its.filter(function (i) { return i.store; }), 'store').map(function (s) { return K.esc(s.name) + ': ' + s.v + ' fl.'; }).join('<br>')) + '</dl>' +
    (buys.length ? '<h3 style="margin:18px 0 6px">Købshistorik</h3>' + buys.map(function (b) { return '<div class="muted">' + K.date(b.date) + ' · ' + b.qty + ' fl.' + (b.price ? ' · ' + K.money(b.price, 2) : '') + (b.store ? ' · ' + K.esc(b.store) : '') + '</div>'; }).join('') : '') +
    (drunk.length ? '<h3 style="margin:18px 0 6px">Afgang</h3>' + drunk.map(function (b) { return '<div class="muted">' + K.date(b.date) + ' · ' + b.qty + ' fl. · ' + K.esc(b.reason) + '</div>'; }).join('') : '') +
    '<p style="margin-top:20px"><a href="https://www.cellartracker.com/wine.asp?iWine=' + encodeURIComponent(w.id) + '" target="_blank" rel="noopener">Åbn vinen i CellarTracker ↗</a></p>');
};

A.downloadCSV = function (items, name) {
  const rows = [['iWine', 'Producent', 'Producentgruppe', 'Vin', 'Årgang', 'Antal', 'Størrelse', 'Farve', 'Vintype', 'Drue', 'Land', 'Region', 'Appellation', 'Lokation', 'Pris pr. flaske (EUR)']];
  items.forEach(function (i) { rows.push([i.w.id, i.w.producerRaw, i.w.producer, i.w.name, i.w.nv ? 'NV' : i.w.vintage, i.qty, i.size, i.w.color, i.w.cls, i.w.master, i.w.countryDa, i.w.regionDa, i.w.appellation, i.loc, i.price ? String(i.price).replace('.', ',') : '']); });
  const blob = new Blob(['﻿' + K.toCSV(rows)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name || 'min-kaelder-udsnit.csv';
  document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};

/* ---------------------------------------------------------------- import af filer */

A.stageFiles = async function (files) {
  const staged = { tables: {}, files: [], errors: [] };
  for (const f of files) {
    const buf = await f.arrayBuffer();
    const txt = K.decode(buf);
    const head = txt.slice(0, 300).toLowerCase();
    if (head.indexOf('<html') >= 0 || head.indexOf('<!doctype') >= 0) { staged.errors.push(f.name + ': filen er en webside, ikke en CSV-eksport (er du logget ind?).'); continue; }
    const o = K.csvObjects(txt);
    const t = K.detectTable(o.header);
    if (!t) { staged.errors.push(f.name + ': kunne ikke genkende filen som en CellarTracker-eksport (kolonnerne iWine/Wine mangler).'); continue; }
    staged.tables[t] = txt; staged.files.push({ name: f.name, table: t, rows: o.rows.length, cols: o.header.length });
  }
  const current = K.store.get('tables', null) || (A.src.mode === 'demo' ? window.EMBEDDED : null) || {};
  const merged = Object.assign({}, current, staged.tables);
  if (!merged.List) staged.errors.push('Beholdningen (My Cellar / List-eksporten) mangler. Den er grundlaget for dashboardet.');
  staged.merged = merged;
  if (merged.List) {
    const nd = K.build(merged);
    const ns = K.stats(nd.items), os = A.all.length ? K.stats(A.all) : null;
    staged.summary = ns; staged.prev = os; staged.warnings = nd.warnings.slice();
    const oldQ = new Map(), newQ = new Map();
    A.all.forEach(function (i) { oldQ.set(i.w.id, (oldQ.get(i.w.id) || 0) + i.qty); });
    nd.items.forEach(function (i) { newQ.set(i.w.id, (newQ.get(i.w.id) || 0) + i.qty); });
    let up = 0, down = 0, added = 0, gone = 0;
    newQ.forEach(function (v, k) { const o = oldQ.get(k) || 0; if (!o) added++; if (v > o) up += v - o; else down += o - v; });
    oldQ.forEach(function (v, k) { if (!newQ.has(k)) { gone++; down += v; } });
    staged.diff = { up: up, down: down, added: added, gone: gone };
    staged.hash = K.hash(JSON.stringify(K.snapshotRows(nd)));
    if (os && ns.bottles < os.bottles * 0.5) staged.warnings.push('Den nye fil har under halvdelen af flaskerne fra sidste import. Kontrollér at eksporten er komplet, før du godkender.');
    if (!ns.bottles) staged.warnings.push('Filen indeholder ingen flasker. Godkend kun, hvis kælderen faktisk er tom.');
    staged.db = nd;
  }
  A.staged = staged;
  A.go('data', null, true);
};
A.approveImport = function () {
  const s = A.staged; if (!s || !s.merged.List) return;
  const now = new Date().toISOString();
  if (!K.store.set('tables', s.merged)) { alert('Browseren kunne ikke gemme filen lokalt.'); return; }
  K.store.set('importedAt', now);
  const hist = K.store.get('history', []);
  const rows = K.snapshotRows(s.db);
  const last = hist[hist.length - 1];
  if (last && last.h === s.hash) last.seen = now; else hist.push({ d: now, seen: now, h: s.hash, r: rows });
  K.store.set('history', hist.slice(-400));
  const cat = Object.assign(K.store.get('catalog', {}), K.catalogFrom(s.db)); K.store.set('catalog', cat);
  const log = K.store.get('log', []);
  log.unshift({ time: now, ok: true, files: s.files, bottles: s.summary.bottles, diff: s.diff, observation: last && last.h === s.hash ? 'uændret' : 'ny observation', warnings: s.warnings });
  K.store.set('log', log.slice(0, 60));
  A.staged = null;
  A.load().then(function () { A.go('data', null, true); });
};

A.syncNow = async function () {
  const s = K.settings(); if (!s.syncUrl) return;
  A.syncing = true; A.render();
  try {
    const res = await fetch(s.syncUrl + '?action=sync&key=' + encodeURIComponent(s.syncKey));
    const p = await res.json();
    if (!p.ok) throw new Error(p.error);
    K.store.set('lastPayload', p); A.usePayload(p, true);
    A.syncMsg = p.sync && p.sync.ok ? (p.sync.skipped ? p.sync.message : 'Opdateret fra CellarTracker.') : 'Synkroniseringen fejlede: ' + (p.sync && p.sync.error || 'ukendt fejl') + ' Seneste gode data er bevaret.';
  } catch (e) { A.syncMsg = 'Kunne ikke kontakte synkroniseringen: ' + (e.message || e); }
  A.syncing = false; A.render();
};
A.post = async function (body, timeoutMs) {
  const s = K.settings();
  // Et AI-kald kan tage op til et par minutter (to modeller efter hinanden); derefter gives op med en tydelig besked.
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(function () { ctl.abort(); }, timeoutMs || 170000) : 0;
  try {
    const res = await fetch(s.syncUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ key: s.syncKey }, body)), signal: ctl ? ctl.signal : undefined });
    const txt = await res.text();
    try { return JSON.parse(txt); } catch (e) { return { ok: false, error: 'Apps Scriptet svarede ikke med data (HTTP ' + res.status + '). Tjek under Udførelser i Apps Script, om der er en fejl, og at web-appen er implementeret med adgang for »Alle«.' }; }
  } catch (err) {
    if (err && err.name === 'AbortError') return { ok: false, error: 'Intet svar efter ' + Math.round((timeoutMs || 170000) / 1000) + ' sekunder. Se under Udførelser i dit Apps Script, hvad der skete, og prøv igen.' };
    return { ok: false, error: 'Kunne ikke kontakte dit Apps Script: ' + (err && err.message || err) };
  } finally { if (timer) clearTimeout(timer); }
};

/* AI: instruktioner og svarformater ligger i js/ai.js; Apps Scriptet tilføjer kun nøglen og sender videre. */
A.llm = async function (task, messages) {
  const t = AIT[task];
  // opgaven kan selv bestemme modellen (fx den hurtige til at forstå spørgsmål); ellers bruges den valgte
  const chosen = t.model || K.settings().aiModel || '';
  const call = function (model, ms) { return A.post({ action: 'llm', system: t.system, schema: t.schema, shape: t.shape, messages: messages, model: model }, ms); };
  let r = await call(chosen, chosen ? 75000 : 170000);
  // svarer en valgt, tungere model ikke i tide, prøves standardmodellen (Flash-Lite), så man ikke står uden svar
  if (chosen && r && !r.ok && /Intet svar efter/.test(r.error || '')) {
    const r2 = await call('', 120000);
    if (r2 && r2.ok) { r2.usage = Object.assign({}, r2.usage, { slow: chosen }); return r2; }
    r = r2 || r;
  }
  if (r && !r.ok && /Ukendt handling/i.test(r.error || '')) r.error = 'Dit Apps Script kører stadig den gamle version. Indsæt den nye kode, og vælg Implementer › Administrer implementeringer › blyanten › Version: Ny version › Implementer.';
  return r;
};
A.aiTask = function (task, question, payload) {
  return A.llm(task, [{ role: 'user', content: (question ? 'Spørgsmål: ' + String(question).slice(0, 1000) + '\n\n' : '') + 'Data (JSON):\n' + JSON.stringify(payload || {}) }]);
};

/* ---------------------------------------------------------------- hændelser */

document.addEventListener('click', function (e) {
  const t = e.target.closest('[data-store],[data-curtog],[data-nav],[data-fpop],[data-popapply],[data-popclear],[data-unf],[data-seg],[data-wine],[data-reg],[data-dim],[data-act],[data-wlreg],[data-csvreg],[data-weekend]');
  if (!t) { if (!e.target.closest('#pop')) A.closePop(); return; }
  const d = t.dataset;
  if (d.nav) { e.preventDefault(); A.closeDrawer(); A.go(d.nav); return; }
  if (d.fpop) { e.stopPropagation(); if (A.popDim === d.fpop && !t.closest('#pop')) { A.closePop(); return; } A.openPop(t.closest('#pop') ? document.querySelector('[data-fpop="#more"]') : t, d.fpop); return; }
  if (d.popapply) { A.applyPop(d.popapply); return; }
  if (d.popclear) { A.clearFilter(d.popclear); return; }
  if (d.unf) { A.clearFilter(d.unf); return; }
  if (d.store) { P.showStore(d.store); return; }
  if (t.closest && t.closest('[data-curtog]')) { K.saveSettings({ currency: K.settings().currency === 'DKK' ? 'EUR' : 'DKK' }); A.refresh(); return; }
  if (d.seg) { if (d.seg === 'popmode') { A.popMode = d.val; t.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); return; } if (d.seg === 'cur') { K.saveSettings({ currency: d.val }); A.refresh(); return; } A.ui[d.seg] = d.val; A.render(); return; }
  if (d.weekend) { const wk = K.settings().weekendLocations || []; K.filters.dims.location = { mode: 'in', vals: new Set(wk) }; K.filters.dims.color = { mode: 'in', vals: new Set(['Rød']) }; A.refresh(); return; }
  if (d.wlreg) { A.closeDrawer(); A.go('vinkort', { items: U._reg[+d.wlreg].items, title: U._reg[+d.wlreg].title }); return; }
  if (d.csvreg) { A.downloadCSV(U._reg[+d.csvreg].items); return; }
  if (d.wine) { A.showWine(d.wine); return; }
  if (d.act) { if (t.tagName === 'SELECT' || t.tagName === 'INPUT') return; if (P.act) P.act(d.act, t, e); return; }
  if (d.dim && d.prof) { A.closeDrawer(); A.profile(d.dim, d.key); return; }
  if (d.reg) { A.showItems(+d.reg); return; }
});
document.addEventListener('change', function (e) {
  const t = e.target;
  if (t.dataset.sel) { A.ui[t.dataset.sel] = t.value; A.render(); return; }
  if (t.dataset.act && P.act) P.act(t.dataset.act, t, e);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { A.closePop(); A.closeDrawer(); } });
$('scrim').addEventListener('click', A.closeDrawer);
$('drawer-x').addEventListener('click', A.closeDrawer);
(function () { let n = U.narrow(), t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { if (U.narrow() !== n) { n = U.narrow(); A.render(); } }, 200); }); })();
window.addEventListener('hashchange', function () { const p = location.hash.slice(1); if (p && p !== A.route.page && P[p]) A.go(p); });

(function start() {
  const p = location.hash.slice(1);
  if (p && P[p] && p !== 'profil') { if (SUB[p]) { A.ui[SUB[p][1]] = p; A.route = { page: SUB[p][0] }; } else A.route = { page: p }; }
  A.load().then(function () { if (A.src.mode === 'none') A.route = { page: 'data' }; A.refresh(); });
})();


/* ---------------------------------------------------------------- dobbelt-slider (årgang og pris) med fordeling og live-antal */
A.priceCap = function () {
  const ps = A.all.filter(function (i) { return i.price > 0; }).map(function (i) { return i.price; }).sort(function (a, b) { return a - b; });
  return ps.length ? Math.max(30, Math.ceil(ps[Math.floor(ps.length * 0.97)] / 10) * 10) : 200;
};
A.range2 = function (k, min, max, step, a, b) {
  const nb = k === 'v' ? max - min + 1 : Math.ceil((max - min) / step);
  const hist = new Array(nb).fill(0);
  A.all.forEach(function (i) {
    let x;
    if (k === 'v') { if (i.w.nv) return; x = i.w.vintage - min; } else { if (!(i.price > 0)) return; x = Math.min(nb - 1, Math.floor((i.price - min) / step)); }
    if (x >= 0 && x < nb) hist[x] += i.qty;
  });
  const mx = Math.max.apply(null, hist.concat([1]));
  const bars = hist.map(function (v, i) { return '<i data-b="' + i + '" style="height:' + Math.max(v ? 8 : 0, Math.round(100 * v / mx)) + '%"></i>'; }).join('');
  return '<div class="r2" data-k="' + k + '" data-min="' + min + '" data-max="' + max + '" data-step="' + step + '">' +
    '<div class="r2-labels"><output data-r2="a"></output><span class="faint">–</span><output data-r2="b"></output><span class="r2-count faint"></span></div>' +
    '<div class="r2-hist">' + bars + '</div>' +
    '<div class="r2-track"><span class="r2-fill"></span>' +
    '<input type="range" id="f' + k + '-a" min="' + min + '" max="' + max + '" step="' + step + '" value="' + a + '" aria-label="Fra">' +
    '<input type="range" id="f' + k + '-b" min="' + min + '" max="' + max + '" step="' + step + '" value="' + b + '" aria-label="Til"></div></div>';
};
A.range2Update = function (box) {
  const k = box.dataset.k, min = +box.dataset.min, max = +box.dataset.max, step = +box.dataset.step;
  const ia = box.querySelector('#f' + k + '-a'), ib = box.querySelector('#f' + k + '-b');
  let a = +ia.value, b = +ib.value; if (a > b) { const t = a; a = b; b = t; }
  const pct = function (v) { return 100 * (v - min) / (max - min || 1); };
  const fill = box.querySelector('.r2-fill'); fill.style.left = pct(a) + '%'; fill.style.width = (pct(b) - pct(a)) + '%';
  const f = k === 'v' ? function (v) { return String(v); } : function (v, top) { return K.money(v) + (top && v >= max ? '+' : ''); };
  box.querySelector('[data-r2=a]').textContent = f(a); box.querySelector('[data-r2=b]').textContent = f(b, true);
  box.querySelectorAll('.r2-hist i').forEach(function (el) { const i = +el.dataset.b; const v = k === 'v' ? min + i : min + i * step; el.classList.toggle('on', k === 'v' ? v >= a && v <= b : v + step > a && v < (b >= max ? 1e9 : b)); });
  // live: hvor mange flasker giver det sammen med de øvrige filtre?
  const g = K.cloneFilters(K.filters);
  if (k === 'v') { g.vintage = [a, b]; const nv = document.getElementById('fv-nv'); g.nv = nv ? nv.checked : g.nv; }
  else { g.price = [a, b >= max ? 1e9 : b]; const z = document.getElementById('fp-z'); g.zeroPrice = z ? z.checked : g.zeroPrice; }
  box.querySelector('.r2-count').textContent = '→ ' + K.n0(K.sum(K.apply(A.all, g))) + ' fl.';
};
document.addEventListener('input', function (e) { const box = e.target.closest && e.target.closest('.r2'); if (box) A.range2Update(box); });
document.addEventListener('change', function (e) { if (e.target.id === 'fv-nv' || e.target.id === 'fp-z') { const box = document.querySelector('#pop .r2'); if (box) A.range2Update(box); } });

/* talslider: tallet følger fingeren, siden tegnes om, når man slipper */
document.addEventListener('input', function (e) {
  const t = e.target; if (!(t.dataset && t.dataset.nsl)) return;
  const o = t.parentNode.querySelector('output'); if (o) o.textContent = t.value;
  // findes der færdigtegnede versioner af grafen, skiftes der live mens man trækker
  document.querySelectorAll('[data-frames-of="' + t.dataset.nsl + '"]').forEach(function (fr) {
    const kids = fr.querySelectorAll(':scope > [data-frame]'); let best = null;
    kids.forEach(function (f) { if (+f.dataset.frame <= +t.value && (!best || +f.dataset.frame > +best.dataset.frame)) best = f; });
    kids.forEach(function (f) { f.hidden = f !== best; });
  });
});
document.addEventListener('change', function (e) { const t = e.target; if (t.dataset && t.dataset.nsl) { A.ui[t.dataset.nsl] = +t.value; A.render(); } });

/* ---------------------------------------------------------------- drejeknap */
(function () {
  const S = 220, c = S / 2, R = 78;
  const paint = function (el) {
    const n = +el.dataset.n, v = +el.dataset.v, svg = el.querySelector('svg');
    const a = (v + 0.5) / n * 2 * Math.PI, x = c + R * Math.sin(a), y = c - R * Math.cos(a);
    const k = svg.querySelector('.dknob'); k.setAttribute('cx', x.toFixed(1)); k.setAttribute('cy', y.toFixed(1));
    const a0 = 0.02, sx = c + R * Math.sin(a0), sy = c - R * Math.cos(a0);
    svg.querySelector('.darc').setAttribute('d', 'M' + sx.toFixed(1) + ',' + sy.toFixed(1) + ' A' + R + ',' + R + ' 0 ' + (a > Math.PI ? 1 : 0) + ' 1 ' + x.toFixed(1) + ',' + y.toFixed(1));
    svg.querySelectorAll('.dl').forEach(function (t) { t.style.fontWeight = +t.dataset.i === v ? '800' : '400'; t.style.fill = +t.dataset.i === v ? 'var(--ink)' : 'var(--ink-3)'; });
    svg.querySelector('.dval').textContent = svg.querySelectorAll('.dl')[v].textContent;
    el.setAttribute('aria-valuenow', v);
    const key = el.dataset.dial; A.ui[key] = v;
    document.querySelectorAll('[data-frames-of="' + key + '"]').forEach(function (fr) { fr.querySelectorAll(':scope > [data-frame]').forEach(function (f) { f.hidden = +f.dataset.frame !== v; }); });
  };
  const fromPoint = function (el, px, py) {
    const b = el.querySelector('svg').getBoundingClientRect(), k = S / b.width;
    const x = (px - b.left) * k - c, y = (py - b.top) * k - c;
    let a = Math.atan2(x, -y); if (a < 0) a += 2 * Math.PI;
    return Math.floor(a / (2 * Math.PI) * +el.dataset.n) % +el.dataset.n;
  };
  let drag = null;
  document.addEventListener('pointerdown', function (e) {
    const el = e.target.closest && e.target.closest('[data-dial]'); if (!el) return;
    drag = el; el.setPointerCapture && el.setPointerCapture(e.pointerId);
    const v = fromPoint(el, e.clientX, e.clientY); if (v !== +el.dataset.v) { el.dataset.v = v; paint(el); }
    e.preventDefault();
  });
  document.addEventListener('pointermove', function (e) {
    if (!drag) return; const v = fromPoint(drag, e.clientX, e.clientY);
    if (v !== +drag.dataset.v) { drag.dataset.v = v; paint(drag); if (navigator.vibrate) navigator.vibrate(4); }
  });
  document.addEventListener('pointerup', function () { drag = null; });
  document.addEventListener('pointercancel', function () { drag = null; });
  document.addEventListener('keydown', function (e) {
    const el = e.target.closest && e.target.closest('[data-dial]'); if (!el) return;
    const n = +el.dataset.n, d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!d) return; e.preventDefault(); el.dataset.v = (+el.dataset.v + d + n) % n; paint(el);
  });
  A.paintDials = function () { document.querySelectorAll('[data-dial]').forEach(paint); };
})();

/* ---------------------------------------------------------------- årsslider */
(function () {
  const show = function (inp) {
    const ys = inp.dataset.years.split(','), y = ys[+inp.value], key = inp.dataset.ysl;
    const out = inp.parentNode.querySelector('output'); if (out) out.textContent = y;
    if (inp.dataset.frames) {
      A.ui[key] = isNaN(+y) ? y : +y;
      document.querySelectorAll('[data-frames-of="' + key + '"]').forEach(function (fr) { fr.querySelectorAll(':scope > [data-frame]').forEach(function (f) { f.hidden = f.dataset.frame !== y; }); });
    }
    return y;
  };
  document.addEventListener('input', function (e) { const t = e.target; if (t.dataset && t.dataset.ysl) show(t); });
  document.addEventListener('change', function (e) { const t = e.target; if (t.dataset && t.dataset.ysl && (!t.dataset.frames || t.dataset.rerender)) { A.ui[t.dataset.ysl] = +show(t); A.render(); } });
  let timer = null;
  document.addEventListener('click', function (e) {
    const b = e.target.closest && e.target.closest('[data-yplay]'); if (!b) return;
    const inp = document.querySelector('[data-ysl="' + b.dataset.yplay + '"]'); if (!inp) return;
    if (timer) { clearInterval(timer); timer = null; b.textContent = '▶'; return; }
    if (+inp.value >= +inp.max) inp.value = 0;
    b.textContent = '❚❚'; show(inp);
    timer = setInterval(function () {
      if (!document.body.contains(inp) || +inp.value >= +inp.max) { clearInterval(timer); timer = null; b.textContent = '▶'; return; }
      inp.value = +inp.value + 1; show(inp);
    }, 700);
  });
})();

/* ---------------------------------------------------------------- swipe mellem fanerne (som i Blindervenner-dashboardet) */
(function () {
  const NO = '.chart,.hml,input,select,textarea,.seg,.toolbar,.chips,.drawer,#pop,.ysl,.dial,.chiprow,.nsl';
  // tabeller og lister blokerer kun swipe, hvis de faktisk kan rulle sidelæns
  P.swipeBlocked = function (t) {
    if (t.closest(NO)) return true;
    const sc = t.closest('.tw,.pl'); return !!(sc && sc.scrollWidth > sc.clientWidth + 2);
  };
  const EASE = 'cubic-bezier(.22,.8,.25,1)';
  const reduce = function () { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  const T = function (ms) { return Math.round(ms * (reduce() ? 0.6 : 1)); };
  const W = function () { return window.innerWidth || 400; };
  let x0 = null, y0 = 0, mode = null, dx = 0, lastX = 0, lastT = 0, vx = 0, busy = false, peek = null, peekDir = 0;
  const root = function () { return document.getElementById('view'); };
  const idx = function () { return A.tabIndex(A.route.page); };
  function hidePeek() { if (peek) { peek.remove(); peek = null; peekDir = 0; } }
  function showPeek(dir) {
    if (peek && peekDir === dir) return;
    hidePeek();
    const tabs = A.tabs(), j = idx() + dir; if (j < 0 || j >= tabs.length) return;
    const v = root(), r = v.getBoundingClientRect(), top = Math.max(0, r.top);
    let html = '';
    const keep = A.route; A.route = { page: tabs[j] };
    try { html = P[tabs[j]](); } catch (e) { html = ''; }
    A.route = keep;
    peek = document.createElement('div'); peek.id = 'peek'; peekDir = dir;
    peek.style.cssText = 'position:fixed;top:' + top + 'px;left:' + (r.left + dir * W()) + 'px;width:' + r.width + 'px;height:' + (window.innerHeight - top) + 'px';
    peek.innerHTML = html;
    document.body.appendChild(peek);
  }
  function set(x, ms) {
    const v = root(); const tr = ms ? 'transform ' + ms + 'ms ' + EASE + ', opacity ' + ms + 'ms ' + EASE : 'none';
    v.style.transition = tr; v.style.transform = x ? 'translate3d(' + x + 'px,0,0)' : '';
    v.style.opacity = (x && !peek) ? String(1 - Math.min(0.35, Math.abs(x) / W() * 0.5)) : '';
    if (peek) { peek.style.transition = ms ? 'transform ' + ms + 'ms ' + EASE : 'none'; peek.style.transform = x ? 'translate3d(' + x + 'px,0,0)' : ''; }
  }
  A.slideIn = function (dir, fromSwipe) {
    const v = root(); set(dir * (fromSwipe ? W() * 0.9 : W() * 0.35), 0); void v.offsetWidth;
    requestAnimationFrame(function () { set(0, T(fromSwipe ? 300 : 260)); setTimeout(function () { v.style.transition = ''; v.classList.remove('dragging'); }, T(320)); });
  };
  function abort() { x0 = null; mode = null; dx = 0; const v = root(); v.style.transition = ''; v.style.transform = ''; v.style.opacity = ''; v.classList.remove('dragging'); hidePeek(); }
  document.addEventListener('touchstart', function (e) {
    if (x0 !== null && e.touches.length > 1) { abort(); return; }
    if (busy || e.touches.length !== 1 || idx() < 0 || document.body.classList.contains('drawer-open') || document.querySelector('.drawer.open') || !e.target.closest('#view') || P.swipeBlocked(e.target)) { x0 = null; return; }
    x0 = lastX = e.touches[0].clientX; y0 = e.touches[0].clientY; lastT = Date.now(); mode = null; dx = 0; vx = 0;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (x0 === null) return;
    const t = e.touches[0], mx = t.clientX - x0, my = t.clientY - y0;
    if (!mode) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; mode = Math.abs(mx) > Math.abs(my) * 1.2 ? 'x' : 'y'; if (mode === 'x') root().classList.add('dragging'); }
    if (mode !== 'x') return;
    e.preventDefault();
    const now = Date.now(); vx = (t.clientX - lastX) / Math.max(1, now - lastT); lastX = t.clientX; lastT = now;
    const i = idx(), n = A.tabs().length, edge = (mx > 0 && i === 0) || (mx < 0 && i === n - 1);
    dx = edge ? mx * 0.25 : mx;
    if (edge) hidePeek(); else showPeek(mx < 0 ? 1 : -1);
    set(dx, 0);
  }, { passive: false });
  const end = function () {
    if (x0 === null) return; x0 = null;
    if (mode !== 'x') { mode = null; return; }
    mode = null;
    const tabs = A.tabs(), i = idx(), dir = dx < 0 ? 1 : -1, j = i + dir;
    const go = j >= 0 && j < tabs.length && (Math.abs(dx) > W() * 0.22 || (Math.abs(vx) > 0.45 && Math.abs(dx) > 30));
    const v = root();
    if (!go) { set(0, T(220)); setTimeout(function () { v.style.transition = ''; v.classList.remove('dragging'); hidePeek(); }, T(240)); return; }
    busy = true;
    const withPeek = !!peek && peekDir === dir;
    set(-dir * W(), T(withPeek ? 240 : 170));
    setTimeout(function () {
      busy = false;
      v.style.transition = 'none'; v.style.transform = ''; v.style.opacity = '';
      A._swiped = true; A.go(tabs[j]); hidePeek(); v.classList.remove('dragging');
      if (!withPeek) A.slideIn(dir, true);
    }, T(withPeek ? 240 : 170));
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', end, { passive: true });
})();

/* ---------------------------------------------------------------- træk en finger hen over et diagram for at se tallene */
(function () {
  let sv = null, x0 = 0, y0 = 0, mode = null, hot = null, hideT = 0;
  const tip = function () { return document.getElementById('tip'); };
  function pick(x, y) {
    let best = null, bd = 1e9;
    sv.querySelectorAll('[data-tip]').forEach(function (el) {
      const b = el.getBoundingClientRect(); if (!b.width && !b.height) return;
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const inX = x >= b.left && x <= b.right;
      const d = (inX ? 0 : Math.abs(x - cx) * 3) + (el.tagName === 'circle' ? Math.abs(y - cy) : 0);
      if (d < bd) { bd = d; best = el; }
    });
    return best;
  }
  function show(x, y) {
    const el = pick(x, y), t = tip(); if (!el || !t) return;
    if (hot !== el) { if (hot) hot.classList.remove('hot'); hot = el; el.classList.add('hot'); }
    t.textContent = el.getAttribute('data-tip'); t.style.display = 'block';
    const lx = Math.max(8, Math.min(x - t.offsetWidth / 2, window.innerWidth - t.offsetWidth - 8));
    t.style.left = lx + 'px'; t.style.top = Math.max(8, y - t.offsetHeight - 36) + 'px';
  }
  function clear() { if (hot) hot.classList.remove('hot'); hot = null; const t = tip(); if (t) t.style.display = 'none'; }
  document.addEventListener('touchstart', function (e) {
    const s = e.target.closest && e.target.closest('.chart svg');
    clearTimeout(hideT);
    if (!s || e.touches.length !== 1) { sv = null; return; }
    sv = s; mode = null; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!sv) return;
    const t = e.touches[0];
    if (!mode) { if (Math.abs(t.clientX - x0) < 6 && Math.abs(t.clientY - y0) < 6) return; mode = Math.abs(t.clientX - x0) >= Math.abs(t.clientY - y0) ? 'x' : 'y'; }
    if (mode !== 'x') { sv = null; clear(); return; }
    if (e.cancelable) e.preventDefault();
    show(t.clientX, t.clientY);
  }, { passive: false });
  document.addEventListener('touchend', function (e) {
    if (!sv) return;
    if (mode === 'x') { e.preventDefault(); hideT = setTimeout(clear, 1800); }
    sv = null; mode = null;
  }, { passive: false });
})();

/* ---------------------------------------------------------------- automatisk opdatering af selve appen
   Telefoner (især appen på hjemmeskærmen) gemmer siden. Ved start og når appen kommer i forgrunden
   tjekkes version.json; er der en nyere udgave, genindlæses siden én gang. */
A.checkUpdate = function () {
  if (!window.APP_V || location.protocol === 'file:') return;
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j || !j.v || j.v === window.APP_V) return;
    let tried = ''; try { tried = sessionStorage.getItem('kaelder-upd') || ''; } catch (e) { /* */ }
    if (tried === j.v) return;
    try { sessionStorage.setItem('kaelder-upd', j.v); } catch (e) { /* */ }
    location.replace(location.pathname + '?u=' + j.v + location.hash);
  }).catch(function () { /* offline: brug den gemte udgave */ });
};
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') A.checkUpdate(); });
setTimeout(A.checkUpdate, 1500);

/* test af en sprogmodel: en lille forespørgsel, der måler svartiden */
A.testModel = async function (model) {
  const t0 = Date.now();
  const r = await A.post({ action: 'llm', system: 'Du er en testassistent.', shape: '{"ok":true,"hilsen":"…"}',
    schema: { type: 'object', properties: { ok: { type: 'boolean' }, hilsen: { type: 'string' } }, required: ['ok', 'hilsen'], additionalProperties: false },
    messages: [{ role: 'user', content: 'Svar med en kort, venlig dansk hilsen om vin.' }], model: model }, 60000);
  return { ok: !!r.ok, secs: Math.round((Date.now() - t0) / 100) / 10, error: r.error || '', model: r.usage && r.usage.model, text: r.out && r.out.hilsen, fallback: r.usage && r.usage.fallback };
};
