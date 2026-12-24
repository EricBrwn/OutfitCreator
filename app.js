{
const C = window.Closet, BY = C.BY;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const today = () => C.ymd(new Date());
const LS = 'outfitcreator-v1', LS_OLD = 'eric-outfits-v1';

// ---------- Language ----------
// English is the source text; window.I18N maps each English string to its translations
const LANGS = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch' };
const LOCALE = { en: 'en-US', es: 'es-MX', fr: 'fr-FR', de: 'de-DE' };
let LANG = 'en';
const fill = (s, a) => String(s).replace(/\{(\d)\}/g, (_, i) => a[i]);
const T = (s, ...a) => { const d = window.I18N && window.I18N[s]; return fill(LANG !== 'en' && d && d[LANG] ? d[LANG] : s, a); };
C.setT(T);
const nm = x => x ? C.nm(x) : '';
const txt = (x, k) => x[k] ? (x.own ? x[k] : T(x[k])) : '';
const fmt = s => { const t = new Intl.DateTimeFormat(LOCALE[LANG], { weekday: 'long', month: 'short', day: 'numeric' }).format(C.parse(s)); return t[0].toUpperCase() + t.slice(1); };
// Translates the fixed text written in index.html (data-t, data-tp for placeholders, data-ta for aria-labels)
function applyStatic() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = T(el.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(el => { el.placeholder = T(el.dataset.tp); });
  document.querySelectorAll('[data-ta]').forEach(el => { el.setAttribute('aria-label', T(el.dataset.ta)); });
  $('lang').value = LANG;
}

// ---------- Photos ----------
const WIDE = new Set('b1,c2,c3,c4,c5,g1,j1,j2,j4,k1,k2,k4,k5,k6,v1,z1,z2,z3'.split(','));
const PHK = 'outfitcreator-photos';
let PH = {}; // photos added from the app: { id: dataURL }
try { PH = JSON.parse(localStorage.getItem(PHK)) || {}; } catch (e) { }
const swatch = id => { const x = BY[id]; const c = x ? (C.SWATCH[x.fam] || '#999') : '#999'; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 4"><rect width="3" height="4" fill="${c}"/></svg>`); };
const srcOf = id => PH[id] || (C.BASE.some(x => x.id === id) ? `i/${id}.jpg` : swatch(id));
const img = (id, cls = '') => `<img src="${esc(srcOf(id))}" alt="" loading="lazy" class="${WIDE.has(id) || (BY[id] && BY[id].wide) ? 'wide ' : ''}${cls}">`;

// ---------- State ----------
const blank = () => ({ v: 5, ts: 0, items: {}, th: {}, days: {}, lastWash: null, delLog: [], wardrobe: { base: 'sample', custom: {}, edits: {}, removed: [] }, trips: {} });
let S = blank(), LOG = [];
try { const raw = localStorage.getItem(LS) || localStorage.getItem(LS_OLD); if (raw) { const d = JSON.parse(raw); S = Object.assign(blank(), d.S, { v: (d.S && d.S.v) || 1 }); LOG = d.LOG || []; } } catch (e) { }

// Older versions stored legacy keys; convert them so saved data keeps working
const MODE_MAP = { tec: 'school', salida: 'hangout', cita: 'date', evento: 'event', tactico: 'tactical' };
const WX_MAP = { calor: 'hot', templado: 'mild', fresco: 'cool', frio: 'cold' };
function migrateEntry(e) {
  if (MODE_MAP[e.mode]) e.mode = MODE_MAP[e.mode];
  if ('clima' in e) { e.weather = WX_MAP[e.clima] || e.clima; delete e.clima; }
  if ('mejor' in e) { e.dressUp = !!e.mejor; delete e.mejor; }
  if ('calc' in e) { e.sockPref = e.calc ?? null; delete e.calc; }
  return e;
}
function migrate() {
  let fixOpen = false;
  if ((S.v || 1) < 3) {
    for (const k in S.days) { const d = migrateEntry(S.days[k]); if (!d.weather) d.weather = 'auto'; d.cur = null; }
    S.v = 3;
  }
  if (S.v < 4) { if (S.ts || LOG.length) S.setup = true; S.v = 4; } // anyone who already used the app skips the welcome screen
  LOG.forEach(migrateEntry);
  if (S.v < 5) { fixOpen = true; S.v = 5; }
  if (!S.wardrobe) S.wardrobe = { custom: {}, edits: {}, removed: [] };
  if (!S.wardrobe.base) S.wardrobe.base = 'sample'; // and keeps the original closet
  if (!S.lang) S.lang = S.ts ? 'en' : ((navigator.language || 'en').slice(0, 2) in LANGS ? (navigator.language || 'en').slice(0, 2) : 'en');
  LANG = S.lang;
  C.applyWardrobe(S.wardrobe);
  // Shirts used to go to the basket even when worn open: bring back the ones whose last wear was open
  if (fixOpen) for (const x of C.ITEMS) {
    const s = S.items[x.id]; if (!C.isDual(x) || !s || !s.basket) continue;
    const e = [...LOG].reverse().find(e => e.o.layer === x.id || e.o.base === x.id);
    if (e && e.o.layer === x.id) { s.basket = false; s.dirty = 0; }
  }
}
migrate();
const it = id => (S.items[id] = S.items[id] || {});

let db = null, base = null, pend = 0, timer = null, chain = Promise.resolve();
function setSync(t) { $('sync').textContent = t; }
function saveLocal() { try { localStorage.setItem(LS, JSON.stringify({ S, LOG })); } catch (e) { } }
function save() {
  S.ts = Date.now(); saveLocal();
  if (!db) { if (gh && gh.gist) ghPush(); return; }
  clearTimeout(timer); pend++;
  timer = setTimeout(() => { const data = clone(S); chain = chain.then(() => db.doc(base + '/state').set(data)).then(() => setSync(T('Saved to your account')), () => setSync(T('Offline: saved on this device'))).finally(() => { pend = 0; }); }, 600);
}
function saveLog(e) { saveLocal(); if (!db && gh && gh.gist) ghPush(); if (db) chain = chain.then(() => db.doc(base + '/lists/log/' + e.id).set(clone(e))).catch(() => setSync(T('Offline: saved on this device'))); }
function dropLog(id) { S.delLog.push(id); saveLocal(); if (!db && gh && gh.gist) ghPush(); if (db) chain = chain.then(() => db.doc(base + '/lists/log/' + id).delete()).catch(() => { }); }
function savePhoto(id) {
  try { localStorage.setItem(PHK, JSON.stringify(PH)); } catch (e) { toast(T('This device is out of storage for photos.')); }
  if (db) chain = chain.then(() => PH[id] ? db.doc(base + '/lists/photos/' + id).set({ id, d: PH[id] }) : db.doc(base + '/lists/photos/' + id).delete()).catch(() => { });
  else if (gh && gh.gist) ghPushPhotos();
}

async function pull() {
  const snap = await db.doc(base + '/state').get();
  const ls = await db.collection(base + '/lists/log').get();
  const cached = snap.metadata && snap.metadata.fromCache;
  if (snap.exists) {
    const r = clone(snap.data());
    if ((r.ts || 0) >= (S.ts || 0)) { S = Object.assign(blank(), r, { v: r.v || 1 }); migrate(); } else if (!cached) save();
  } else if (!cached && S.ts) save();
  const del = new Set(S.delLog);
  const remote = ls.docs.map(d => migrateEntry(clone(d.data()))).filter(e => !del.has(e.id));
  const ids = new Set(remote.map(e => e.id));
  const localOnly = LOG.filter(e => !ids.has(e.id) && !del.has(e.id));
  if (!(ls.metadata && ls.metadata.fromCache)) localOnly.forEach(saveLog);
  const map = new Map(remote.map(e => [e.id, e])); localOnly.forEach(e => map.set(e.id, e));
  LOG = [...map.values()].sort((a, b) => a.ts - b.ts);
  try { const ps = await db.collection(base + '/lists/photos').get(); ps.docs.forEach(p => { const v = p.data(); if (v && v.id && v.d) PH[v.id] = v.d; }); localStorage.setItem(PHK, JSON.stringify(PH)); } catch (e) { }
  saveLocal(); applyStatic(); render();
}

// ---------- Sync outside Claude: a private GitHub Gist ----------
const GHT = 'outfitcreator-gh-token', GHG = 'outfitcreator-gh-gist', GDESC = 'OutfitCreator data';
let gh = null, ghT = null, ghPT = null;
try { const tk = localStorage.getItem(GHT) || localStorage.getItem('eric-gh-token'); if (tk) gh = { token: tk, gist: localStorage.getItem(GHG) || localStorage.getItem('eric-gh-gist') }; } catch (e) { }
const ghFetch = (path, opt = {}) => fetch('https://api.github.com' + path, Object.assign({}, opt, { headers: { Authorization: 'Bearer ' + gh.token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } })).then(r => { if (!r.ok) throw new Error('GitHub ' + r.status); return r.json(); });
function merge(d, force) {
  if (d.S && (force || (d.S.ts || 0) > (S.ts || 0))) { S = Object.assign(blank(), d.S, { v: d.S.v || 1 }); }
  const del = new Set(S.delLog), map = new Map();
  for (const e of [...(d.LOG || []), ...LOG]) if (!del.has(e.id) && !map.has(e.id)) map.set(e.id, e);
  LOG = [...map.values()].sort((a, b) => a.ts - b.ts);
  migrate(); saveLocal();
}
async function ghPull() {
  const g = await ghFetch('/gists/' + gh.gist), f = g.files['outfits.json'];
  if (!f) return;
  const raw = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  merge(JSON.parse(raw));
  const pf = g.files['photos.json'];
  if (pf) { try { const pt = pf.truncated ? await (await fetch(pf.raw_url)).text() : pf.content; PH = Object.assign(JSON.parse(pt), PH); localStorage.setItem(PHK, JSON.stringify(PH)); } catch (e) { } }
  applyStatic(); render();
}
function ghPush() {
  clearTimeout(ghT);
  ghT = setTimeout(() => ghFetch('/gists/' + gh.gist, { method: 'PATCH', body: JSON.stringify({ description: GDESC, files: { 'outfits.json': { content: JSON.stringify({ S, LOG }) } } }) }).then(() => setSync(T('Synced with GitHub')), () => setSync(T('Offline: saved on this device'))), 1500);
}
function ghPushPhotos() {
  clearTimeout(ghPT);
  ghPT = setTimeout(() => ghFetch('/gists/' + gh.gist, { method: 'PATCH', body: JSON.stringify({ files: { 'photos.json': { content: JSON.stringify(PH) } } }) }).catch(() => setSync(T('Offline: photos saved on this device'))), 1500);
}
async function ghConnect(token) {
  gh = { token };
  const list = await ghFetch('/gists?per_page=100');
  let g = list.find(x => x.description === GDESC);
  if (!g) g = await ghFetch('/gists', { method: 'POST', body: JSON.stringify({ description: GDESC, public: false, files: { 'outfits.json': { content: JSON.stringify({ S, LOG }) } } }) });
  gh.gist = g.id;
  localStorage.setItem(GHT, token); localStorage.setItem(GHG, g.id);
  await ghPull(); ghPush(); if (Object.keys(PH).length) ghPushPhotos();
}

// ---------- Live weather (Open-Meteo, no account needed) ----------
const WXK = 'outfitcreator-wx', LOC0 = { lat: 25.6515, lon: -100.2895, name: 'Tec de Monterrey' };
let WX = null, wxFail = false;
try { WX = JSON.parse(localStorage.getItem(WXK)); } catch (e) { }
const loc = () => S.loc || LOC0;
const locName = () => S.loc && S.loc.name === 'your location' ? T('your location') : loc().name;
async function loadWx(force) {
  const L = loc();
  if (!force && WX && WX.r && WX.lat === L.lat && WX.lon === L.lon && Date.now() - WX.fetched < 2 * 3600e3) return;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${L.lat}&longitude=${L.lon}&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation&timezone=auto&past_days=1&forecast_days=16`);
    if (!r.ok) throw 0;
    const j = await r.json();
    WX = { fetched: Date.now(), lat: L.lat, lon: L.lon, time: j.hourly.time, t: j.hourly.temperature_2m, a: j.hourly.apparent_temperature, p: j.hourly.precipitation_probability, r: j.hourly.precipitation };
    try { localStorage.setItem(WXK, JSON.stringify(WX)); } catch (e) { }
    wxFail = false;
  } catch (e) { wxFail = true; }
  render();
}
// Forecast for the hours you'll be out; hours past 24 belong to the next morning
function wxFor(date) {
  if (!WX || !WX.time) return null;
  const dd = day(date), from = dd.from, to = dd.to;
  const hrs = [], prev = C.addDays(date, -1), next = C.addDays(date, 1);
  let prevMm = 0; // rain in the 24 hours before you leave
  WX.time.forEach((t, i) => {
    const d = t.slice(0, 10), h0 = +t.slice(11, 13), r = (WX.r && WX.r[i]) || 0;
    const h = d === date ? h0 : d === next ? h0 + 24 : d === prev ? h0 - 24 : null;
    if (h === null) return;
    if (h < from && h >= from - 24) prevMm += r;
    if (h >= from && h <= to && WX.a[i] != null) hrs.push({ h, t: WX.t[i], a: WX.a[i], p: WX.p[i] || 0, r });
  });
  return hrs.length >= Math.min(3, to - from + 1) && hrs.length ? C.wxSummary(hrs, prevMm, dd.place) : null;
}
const hourName = h => new Intl.DateTimeFormat(LOCALE[LANG], { hour: 'numeric' }).format(new Date(2000, 0, 1, h % 24));
function effWeather(date) { const d = day(date); if (d.weather !== 'auto') return d.weather; const w = wxFor(date); return w ? w.weather : guessWeather(); }

(async () => {
  const t = setTimeout(() => setSync(T('Saved on this device only')), 10000);
  try {
    const cl = window.claude;
    if (!cl || !cl.use) throw 0;
    const [d, u] = await Promise.all([cl.use('db'), cl.use('user')]);
    if (!d || !u) throw 0;
    const id = await u.id();
    if (!id) throw 0;
    db = d; base = 'data/users/' + id;
    await pull();
    clearTimeout(t); setSync(T('Saved to your account'));
  } catch (e) {
    clearTimeout(t);
    if (gh && gh.gist) { setSync(T('Syncing…')); ghPull().then(() => setSync(T('Synced with GitHub')), () => setSync(T('Offline: saved on this device'))); }
    else setSync(T('Saved on this device only'));
  }
})();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (db && !pend) pull().catch(() => { });
  else if (!db && gh && gh.gist) ghPull().catch(() => { });
  loadWx(); render();
});

// ---------- Days ----------
// Usual hours and setting for each plan (end hours past 24 go into the next morning)
const PLAN_DEF = { school: [6, 22, 'both'], hangout: [17, 23, 'inside'], date: [19, 23, 'both'], event: [18, 24, 'inside'], vanttec: [8, 20, 'both'], tactical: [6, 22, 'outside'] };
function planDefaults(d) { const p = PLAN_DEF[d.mode] || PLAN_DEF.school; d.from = p[0]; d.to = p[1]; d.place = p[2]; }
let view = 'today';
let planDate = null; // day open in the calendar
const curDate = () => curView() === 'calendar' ? calDate() : view === 'today' ? today() : C.addDays(today(), 1);
function guessWeather() {
  const ks = Object.keys(S.days).sort().reverse().filter(k => S.days[k].weather && S.days[k].weather !== 'auto');
  if (ks.length) return S.days[ks[0]].weather;
  const m = new Date().getMonth();
  return m === 11 || m <= 1 ? 'cool' : (m >= 5 && m <= 8 ? 'hot' : 'mild');
}
function day(date) {
  if (!S.days[date]) {
    const dw = C.parse(date).getDay();
    S.days[date] = { mode: dw >= 1 && dw <= 5 ? 'school' : 'hangout', weather: 'auto', dressUp: false, sockPref: null, underPref: null, pins: {}, rej: [], cur: null, key: '', shuf: 0, done: false };
  }
  const d = S.days[date];
  if (d.from == null) planDefaults(d);
  return d;
}
(function prune() { const lim = C.addDays(today(), -10); for (const k in S.days) if (k < lim) delete S.days[k]; })();

// A piece you own several of (like 4 thermals) only goes to the basket once all of them are dirty
function applyWear(items, o, date) {
  for (const role of ['under', 'base', 'layer', 'outer', 'bottom', 'shoes', 'socks', 'scarf']) {
    const id = o[role]; if (!id) continue;
    const x = BY[id]; if (!x) continue;
    const s = items[id] = items[id] || {};
    s.total = (s.total || 0) + 1; s.last = date;
    if (!x.g) continue;
    const once = C.oneWear(x, role), many = (x.qty || 1) > 1;
    if (!(once && many)) s.wears = (s.wears || 0) + 1;
    if (once) {
      if (many) { s.dirty = (s.dirty || 0) + 1; s.basket = s.dirty >= x.qty; }
      else s.basket = true;
    }
  }
  return items;
}
// Days you planned in the calendar (or a trip) after a date, with the outfit locked for each one
const plansFrom = date => Object.keys(S.days).filter(k => k > date && S.days[k].planned && S.days[k].lock).sort().map(k => ({ date: k, o: S.days[k].lock, chosen: Object.values(S.days[k].pins).filter(Boolean) }));
const dayName = s => { const t = new Intl.DateTimeFormat(LOCALE[LANG], { weekday: 'long', day: 'numeric' }).format(C.parse(s)); return t; };
function ctxFor(date) {
  const d = day(date);
  let items = S.items, log = LOG;
  if (date > today()) {
    const t = day(today());
    items = clone(S.items);
    if (!LOG.some(e => e.date === today()) && t.cur) { applyWear(items, C.finish(t.cur, ctxFor(today())), today()); log = LOG.concat([{ date: today(), o: t.cur }]); }
    // Count what the plans in between will use
    for (const p of plansFrom(today())) if (p.date < date) { applyWear(items, p.o, p.date); log = log.concat([{ date: p.date, o: p.o }]); }
    // A piece you picked for a future day can be planned even if it's in the laundry now: the app reminds you to wash it
    for (const id of Object.values(d.pins)) if (id && items[id] && items[id].basket) Object.assign(items[id], { basket: false, wears: 0, dirty: 0 });
  }
  const later = plansFrom(date), trip = d.trip && S.trips[d.trip];
  const reserved = C.reserve(later, date, items, S.th);
  const rej = d.rej.concat(later.filter(p => C.diffDays(p.date, date) <= 7 && p.o.sig).map(p => p.o.sig));
  return { date, mode: d.mode, place: d.place, weather: effWeather(date), wx: wxFor(date), dressUp: d.dressUp, sockPref: d.sockPref, underPref: d.underPref ?? null, pins: d.pins, rej, items, log, th: S.th, reserved, dateName: dayName, only: trip && trip.plan ? tripPieces(trip) : undefined };
}
const keyOf = (d, date) => { const w = wxFor(date); return [d.mode, d.from, d.to, d.place, effWeather(date), d.dressUp ? 1 : 0, d.underPref ?? '', w && w.swing ? 1 : 0, w && (w.wet || w.puddles) ? 1 : 0, w && w.peak <= 21 ? 1 : 0, JSON.stringify(d.pins)].join('|'); };
let lastGen = null;
function outfitFor(date) {
  const d = day(date), ctx = ctxFor(date), SL = ['base', 'layer', 'outer', 'bottom', 'shoes'];
  if (d.planned && d.lock) {
    // A planned outfit stays as it is; on the day itself every piece must really be available
    const fine = SL.every(k => { const id = d.lock[k]; if (!id) return true; if (!BY[id] || ((S.items[id] || {}).repair ?? BY[id].repair)) return false; return date > today() || d.trip || !C.blocked(id, ctx); });
    if (fine) { d.cur = Object.fromEntries(SL.map(k => [k, d.lock[k] || null])); d.cur.sig = C.sigOf(d.cur); d.key = keyOf(d, date); return C.finish(d.cur, ctx); }
    d.lock = null;
  }
  const kept = d.cur && !d.planned && SL.some(k => d.cur[k] && !(k in d.pins) && ctx.reserved[d.cur[k]]) && d.rkey !== JSON.stringify(ctx.reserved);
  const ok = !kept && d.cur && d.key === keyOf(d, date) && ['base', 'layer', 'outer', 'bottom', 'shoes'].every(k => !d.cur[k] || !C.blocked(d.cur[k], ctx)) && ('bottom' in d.pins || !C.soft(d.cur.bottom, 'bottom', ctx));
  if (!ok) {
    lastGen = C.generate(ctx);
    const o = C.pick(lastGen.list, date + keyOf(d, date) + d.shuf);
    d.cur = o ? { base: o.base, layer: o.layer, outer: o.outer, bottom: o.bottom, shoes: o.shoes, sig: o.sig } : null;
    d.key = keyOf(d, date); d.rkey = JSON.stringify(ctx.reserved);
    if (d.planned && d.cur) d.lock = Object.assign({}, d.cur, { socks: C.finish(d.cur, ctx).socks });
    saveLocal();
  }
  return d.cur ? C.finish(d.cur, ctx) : null;
}

// ---------- Plans ----------
const sample = () => S.wardrobe.base !== 'none';
const modeName = k => k === 'school' ? (sample() ? 'Tec' : T('School')) : T(C.MODES[k].n);
// VantTec and Tactical only show up when the closet has pieces meant for them
const modesShown = cur => Object.keys(C.MODES).filter(k => k === cur || !['vanttec', 'tactical'].includes(k) || C.ITEMS.some(x => x.tier === k));

// ---------- Render: header ----------
function renderHeader() {
  const date = curDate(), d = day(date);
  $('ttl').textContent = view === 'today' ? T('Today’s outfit') : T('Tomorrow’s outfit');
  $('dateline').textContent = fmt(date) + (view === 'tomorrow' ? ' · ' + T('planning ahead') : '');
  $('dToday').setAttribute('aria-pressed', view === 'today'); $('dTomorrow').setAttribute('aria-pressed', view === 'tomorrow');
  $('modes').innerHTML = modesShown(d.mode).map(k => `<button data-mode="${k}" aria-pressed="${d.mode === k}">${esc(modeName(k))}</button>`).join('');
  const w = wxFor(date), eff = effWeather(date), auto = d.weather === 'auto';
  $('weathers').innerHTML = (w ? `<button data-weather="auto" aria-pressed="${auto}">${esc(T('Auto · {0}° to {1}°', w.cold, w.peak))}</button>` : '') + Object.entries(C.WEATHER).map(([k, m]) => `<button data-weather="${k}" aria-pressed="${(!auto || !w) && eff === k}">${esc(T(m.n))}</button>`).join('');
  $('tDress').setAttribute('aria-pressed', d.dressUp);
  const opt = (a, b, cur) => { let o = ''; for (let h = a; h <= b; h++) o += `<option value="${h}" ${h === cur ? 'selected' : ''}>${esc(hourName(h))}</option>`; return o; };
  $('tFrom').innerHTML = opt(5, 23, d.from); $('tTo').innerHTML = opt(d.from + 1, 27, d.to);
  $('places').innerHTML = [['inside', 'Indoors'], ['both', 'Both'], ['outside', 'Outdoors']].map(([k, n]) => `<button data-place="${k}" aria-pressed="${d.place === k}">${esc(T(n))}</button>`).join('');
}

// ---------- Render: alerts ----------
function renderAlerts() {
  const date = curDate(), d = day(date), ctx = ctxFor(date), out = [];
  if (view === 'today') {
    for (const x of C.ITEMS) {
      if (!C.isMulti(x)) continue;
      const s = S.items[x.id] || {};
      if (s.basket || !s.wears) continue;
      const th = C.thOf(x, ctx) + (s.snooze || 0);
      if (s.wears >= th) {
        const what = x.cat === 'Pants' ? T('Time to wash them.') : T('Time to put it in the laundry.');
        out.push(`<div class="al w"><p><b>${esc(nm(x))}</b>: ${esc(T('worn {0} times since the last wash.', s.wears))} ${esc(what)}</p><div class="row"><button data-basket="${x.id}">${esc(T('To the laundry'))}</button><button data-snooze="${x.id}">${esc(T('2 more wears'))}</button></div></div>`);
      }
    }
    const bases = C.ITEMS.filter(x => x.r.includes('base') && x.tier === 'normal');
    const clean = bases.filter(x => !C.blocked(x.id, ctx)).length;
    if (bases.length >= 5 && clean <= 3) out.push(`<div class="al w"><p>${esc(T('Only {0} clean tees or shirts left. Laundry day is coming.', clean))}</p><button data-go="laundry">${esc(T('Go to laundry'))}</button></div>`);
    if (!d.dressUp && d.mode === 'school' && C.ITEMS.some(x => x.tier === 'nice' && !x.r.includes('socks'))) {
      const lastB = [...LOG].reverse().find(e => ['base', 'layer', 'outer'].some(k => e.o[k] && BY[e.o[k]] && BY[e.o[k]].tier === 'nice'));
      const since = lastB ? C.diffDays(date, lastB.date) : (LOG.length >= 5 ? 99 : 0);
      if (since >= 10) out.push(`<div class="al"><p>${esc(since === 99 ? T('You haven’t worn your nicer clothes yet.') : T('It’s been {0} days since you wore your nicer clothes.', since))} ${esc(T('If you wait for the perfect occasion, it never comes.'))}</p><button data-dress="1">${esc(T('Dress up today'))}</button></div>`);
    }
    if (d.dressUp && d.mode === 'school') {
      const n = LOG.filter(e => C.diffDays(date, e.date) <= 7 && C.diffDays(date, e.date) > 0 && ['base', 'layer', 'outer'].some(k => e.o[k] && BY[e.o[k]] && BY[e.o[k]].tier === 'nice')).length;
      if (n >= 2) out.push(`<div class="al"><p>${esc(T('You’ve already dressed up {0} times this week. Save the nicer pieces a bit so they stand out when something special comes up.', n))}</p></div>`);
    }
  }
  if (d.planned) out.push(`<div class="al"><p>${esc(d.trip && S.trips[d.trip] ? T('This outfit comes from your trip: {0}.', tripName(S.trips[d.trip])) : T('You planned this outfit in the calendar.'))}</p></div>`);
  if (view === 'today') {
    for (const p of plansFrom(today())) {
      if (C.diffDays(p.date, today()) > 14 || S.days[p.date].trip) continue;
      const dirty = ['base', 'layer', 'outer', 'bottom'].map(k => p.o[k]).filter(id => id && BY[id] && (S.items[id] || {}).basket);
      if (dirty.length) out.push(`<div class="al w"><p>${esc(T('Wash this before {0}, you planned it for that day: {1}.', dayName(p.date), dirty.map(id => nm(BY[id])).join(', ')))}</p><button data-calday="${p.date}">${esc(T('See that day'))}</button></div>`);
    }
    for (const t of Object.values(S.trips)) { const n = C.diffDays(t.start, today()); if (t.plan && n >= 0 && n <= 5) out.push(`<div class="al"><p>${esc(n === 1 ? T('{0} starts tomorrow.', tripName(t)) : n ? T('{0} starts in {1} days.', tripName(t), n) : T('{0} starts today.', tripName(t)))}</p><button data-trip="${t.id}">${esc(T('See the suitcase'))}</button></div>`); }
  }
  const un = C.ITEMS.filter(x => (S.items[x.id] || {}).unavail === date);
  if (un.length) out.push(`<div class="al"><p>${esc(view === 'today' ? T('Unavailable today:') : T('Unavailable tomorrow:'))} ${un.map(x => esc(nm(x))).join(', ')}.</p><button data-avail="1">${esc(T('They’re available again'))}</button></div>`);
  $('alerts').innerHTML = out.join('');
}

// ---------- Render: weather ----------
function renderWx() {
  const date = curDate(), w = wxFor(date), d = day(date);
  if (!w) { $('wx').innerHTML = wxFail && !WX ? `<p class="muted wxn">${esc(T('Pick the weather by hand here. The version installed on your phone (GitHub Pages) connects to the forecast automatically.'))}</p>` : ''; return; }
  const lo = Math.min(...w.hrs.map(x => x.a)), hi = Math.max(...w.hrs.map(x => x.a)), span = Math.max(hi - lo, 1);
  const wetTip = w.wet ? ' ' + T('Rain expected: boots, no white sneakers.') : w.puddles ? ' ' + T('It rained before you leave ({0} mm): watch out for puddles.', w.prevMm) : '';
  const cold = w.weather === 'cold' || w.weather === 'cool';
  const tip = d.place === 'inside' ? (cold ? T('Mostly indoors: an outfit that’s comfortable inside, and a jacket for the trip ({0}° when you leave, {1}° when you return).', w.morning, w.night) : T('Mostly indoors and it’s not cold: no jacket needed.'))
    : w.swing ? T('Starts at {0}° and reaches {1}°: layers you can take off and carry easily.', w.cold, w.peak) : w.weather === 'cold' ? (d.place === 'outside' ? T('Cold the whole time and you’ll be outside: dress warm.') : T('Cold most of the time: wear a real jacket.')) : w.weather === 'hot' ? T('Hot the whole time: no layers.') : T('Steady temperature while you’re out.');
  const ends = w.hrs[w.hrs.length - 1].h, mid = Math.round((w.hrs[0].h + ends) / 2);
  $('wx').innerHTML = `<div class="wxc"><div class="wxs"><div><span>${esc(T('Leaving · {0}', hourName(w.hrs[0].h)))}</span><b>${w.morning}°</b></div><div><span>${esc(T('Warmest'))}</span><b>${w.peak}°</b></div><div><span>${esc(T('Returning · {0}', hourName(ends)))}</span><b>${w.night}°</b></div><div><span>${esc(T('Rain'))}</span><b>${w.rain}%</b></div>${w.prevMm ? `<div><span>${esc(T('Rain before you leave'))}</span><b>${w.prevMm} mm</b></div>` : ''}</div>
    <div class="wxb" aria-hidden="true">${w.hrs.map(x => `<i style="height:${18 + (x.a - lo) / span * 82}%" title="${esc(hourName(x.h))} · ${Math.round(x.a)}°"></i>`).join('')}</div><div class="wxl"><span>${esc(hourName(w.hrs[0].h))}</span><span>${esc(hourName(mid))}</span><span>${esc(hourName(ends))}</span></div>
    <p>${esc(tip + wetTip)} <span class="muted">${esc(T('Feels-like temperature at {0}.', locName()))}${d.place === 'outside' ? ' ' + esc(T('Counted 2° colder because you’ll be outside the whole time.')) : ''}${d.weather !== 'auto' ? ' ' + esc(T('You set the weather manually.')) : ''}</span></p></div>`;
}

// ---------- Render: outfit ----------
const SLOT = { outer: 'Jacket', layer: 'Layer', base: 'Base', bottom: 'Pants', shoes: 'Shoes', socks: 'Socks', under: 'Base layer' };
function tile(slot, id, pinned, why, ro, e) {
  if (!id || !BY[id]) return '';
  const x = BY[id], off = e && (e.skip || []).includes(id);
  let ac = ro ? '' : `<button data-pick="${slot}">${esc(T('Swap'))}</button>${curView() === 'calendar' ? '' : `<button data-skip="${id}">${esc(view === 'today' ? T('Not today') : T('Not tomorrow'))}</button>`}`;
  if (e && SKIPPABLE.includes(slot) && canSkip(e)) ac = `<button data-worn="${id}" data-entry="${e.id}" aria-pressed="${!!off}">${esc(off ? T('I did wear it') : T('Didn’t wear it'))}</button>`;
  if (off) why = T('not worn · not counted');
  return `<div class="tile${off ? ' skipped' : ''}"><div class="ph">${img(id)}${pinned ? `<span class="pin">${esc(T('Pinned'))}</span>` : ''}</div><div class="tx"><div class="sl">${esc(T(SLOT[slot]))}${why ? ' · ' + esc(why) : ''}</div><div class="nm">${esc(nm(x))}</div></div><div class="ac">${ac}</div></div>`;
}
// What the closet still needs before the app can build an outfit
function missingBasics() {
  const need = [['base', 'a tee or shirt'], ['bottom', 'pants'], ['shoes', 'shoes']];
  return need.filter(([r]) => !C.ITEMS.some(x => x.r.includes(r))).map(([, n]) => T(n));
}
function renderOutfit() {
  const date = curDate(), d = day(date), ctx = ctxFor(date);
  const miss = missingBasics();
  if (miss.length) {
    const have = C.ITEMS.filter(x => !['acc', 'school', 'scarf'].includes(x.r[0])).length;
    $('outfit').innerHTML = `<div class="empty"><h3>${esc(have ? T('Almost there') : T('Your closet is empty'))}</h3><p>${esc(T('To build outfits, the app needs at least: {0}.', miss.join(', ')))} ${esc(T('Add them with a photo from your phone. Layers, jackets and extras make the outfits better.'))}</p><div class="row"><button class="pri" data-go="add">${esc(T('Add a piece'))}</button></div></div>`;
    return;
  }
  const todays = LOG.filter(e => e.date === date);
  if (view === 'today' && d.done && todays.length) {
    const e = todays[todays.length - 1];
    $('outfit').innerHTML = `<span class="done">${esc(T('Logged ✓'))}</span>${boardHTML(e.o, {}, e.mode, true, e)}<div class="bar"><button class="heart" data-fav="${e.id}" aria-pressed="${!!e.fav}">${esc(e.fav ? T('Loved it') : T('Love this one'))}</button><button data-undo="${e.id}">${esc(T('Undo log'))}</button><button data-again="1">${esc(T('Another outfit for today'))}</button></div><p class="muted">${esc(T('"Another outfit for today" is for when you change later, like going out at night: whatever you already wore today stays out.'))}${e.o.outer || e.o.layer || e.o.scarf ? ' ' + esc(T('Didn’t end up putting on the jacket or a layer? Tap "Didn’t wear it" so it doesn’t count toward its wash.')) : ''}</p>`;
    return;
  }
  const o = outfitFor(date);
  if (!o) {
    const C2 = lastGen ? lastGen.cands : {};
    const m2 = Object.entries({ base: T('clean tees or shirts'), bottom: T('available pants'), shoes: T('available shoes') }).filter(([k]) => C2[k] && !C2[k].length).map(([, v]) => v);
    $('outfit').innerHTML = `<div class="empty"><h3>${esc(T('No outfit fits all the rules'))}</h3><p>${m2.length ? esc(T('Missing: {0}.', m2.join(', '))) + ' ' : ''}${d.rej.length ? esc(T('You also skipped {0} options.', d.rej.length)) + ' ' : ''}${esc(T('Try doing laundry, removing pins or changing the weather.'))}</p><div class="row"><button data-reset="1">${esc(T('Clear pins and skips'))}</button><button data-go="laundry">${esc(T('Go to laundry'))}</button></div></div>`;
    return;
  }
  const why = C.explain(o, ctx);
  const extra = [o.underWhy, o.sockWhy, o.scarfWhy].filter(Boolean);
  $('outfit').innerHTML = boardHTML(o, d.pins, d.mode) +
    `<ul class="why">${why.concat(extra).map(w => `<li>${esc(w)}</li>`).join('')}</ul>
    <div class="bar">${view === 'today' ? `<button class="pri" id="wear">${esc(T('I’m wearing it'))}</button>` : ''}<button id="shuffle">${esc(T('Shuffle'))}</button>${Object.keys(d.pins).length || d.rej.length ? `<button id="clearPins" class="ghost">${esc(T('Clear pins and skips'))}</button>` : ''}</div>
    ${view === 'tomorrow' ? `<p class="muted">${esc(T('This plan assumes you wear today’s outfit today. Confirm it tomorrow with "I’m wearing it".'))}</p>` : ''}`;
}
function boardHTML(o, pins, mode, ro, e) {
  const p = pins || {};
  const none = (slot, t) => `<div class="tile none"><div class="ph">${esc(t)}</div><div class="tx"><div class="sl">${esc(T(SLOT[slot]))}</div></div><div class="ac"><button data-pick="${slot}">${esc(T('Add'))}</button></div></div>`;
  let h = '<div class="board">';
  h += o.outer ? tile('outer', o.outer, 'outer' in p, '', ro, e) : '';
  h += o.layer ? tile('layer', o.layer, 'layer' in p, BY[o.layer] && BY[o.layer].lt === 'open' ? T('worn open') : '', ro, e) : '';
  h += tile('base', o.base, 'base' in p, o.layer && BY[o.layer] && BY[o.layer].lt === 'mock' ? T('underneath') : '', ro);
  h += tile('bottom', o.bottom, 'bottom' in p, '', ro);
  h += tile('shoes', o.shoes, 'shoes' in p, '', ro);
  if (!ro && !o.layer && !o.outer && effWeather(curDate()) !== 'hot' && C.ITEMS.some(x => x.r.includes('layer'))) h += none('layer', T('No layer on top'));
  h += '</div><div class="accs">';
  const chip = (id, slot) => !BY[id] ? '' : ro || !slot ? `<span class="acc">${img(id)}${esc(nm(BY[id]))}</span>` : `<button class="acc" data-pick="${slot}">${img(id)}${esc(nm(BY[id]))}</button>`;
  // The thermal chip is always shown when you own one, so you can switch it on or off for the day
  const thermals = C.ITEMS.filter(x => x.r.includes('under'));
  if (o.under) h += chip(o.under, 'under');
  else if (!ro && thermals.length) h += `<button class="acc off" data-pick="under">${img(thermals[0].id)}${esc(T('No thermal today'))}</button>`;
  if (o.socks) h += chip(o.socks, 'socks');
  h += C.ITEMS.filter(x => x.r.includes('acc')).map(x => chip(x.id)).join('');
  if (o.scarf) h += e && canSkip(e) ? `<button class="acc${(e.skip || []).includes(o.scarf) ? ' off' : ''}" data-worn="${o.scarf}" data-entry="${e.id}">${img(o.scarf)}${esc(nm(BY[o.scarf]))}${(e.skip || []).includes(o.scarf) ? ' · ' + esc(T('not counted')) : ''}</button>` : chip(o.scarf);
  if (mode === 'school') h += C.ITEMS.filter(x => x.r.includes('school')).map(x => chip(x.id)).join('');
  return h + '</div>';
}

// ---------- Render: closet ----------
const FILT = [['All', null], ['Tees', ['Tee', 'Thermal']], ['Shirts', ['Shirt']], ['Overshirts', ['Overshirt']], ['Sweaters', ['Sweater']], ['Hoodies', ['Hoodie']], ['Jackets', ['Jacket', 'Light jacket', 'Coat']], ['Pants', ['Pants']], ['Shoes', ['Shoes']], ['Socks', ['Socks']], ['Accessories', ['Accessory', 'School gear']], ['VantTec', ['VantTec']]];
let filt = 0;
function status(x) {
  const s = S.items[x.id] || {}, ctx = ctxFor(today());
  if (s.basket) return [T('In the laundry'), 'bad'];
  if (s.repair ?? x.repair) return [T('Needs repair'), 'bad'];
  if (s.unavail === today()) return [T('Unavailable today'), 'bad'];
  if (C.isMulti(x) && (s.wears || 0) >= C.thOf(x, ctx) + (s.snooze || 0)) return [T('Needs a wash'), 'bad'];
  if ((x.qty || 1) > 1 && s.dirty) return [T('{0} of {1} clean', x.qty - s.dirty, x.qty), 'ok'];
  if (x.tier === 'nice') return [T('Dress-up'), 'ok'];
  if (x.tier === 'manual') return [T('Manual pick only'), ''];
  return [T('Ready'), 'ok'];
}
function renderCloset() {
  const shown = FILT.filter(([, cats]) => !cats || C.ITEMS.some(x => cats.includes(x.cat)));
  if (!shown[filt]) filt = 0;
  $('filt').innerHTML = shown.map(([n], i) => `<button data-filt="${i}" aria-pressed="${i === filt}">${esc(T(n))}</button>`).join('');
  const q = $('q').value.trim().toLowerCase(), cats = shown[filt][1];
  const list = C.ITEMS.filter(x => (!cats || cats.includes(x.cat)) && (!q || (nm(x) + ' ' + x.n + ' ' + T(C.COLOR[x.fam] || '') + ' ' + T(x.cat)).toLowerCase().includes(q)));
  const ctx = ctxFor(today());
  $('grid').innerHTML = list.length ? list.map(x => {
    const [t, c] = status(x), s = S.items[x.id] || {};
    const multi = C.isMulti(x);
    const th = multi ? C.thOf(x, ctx) + (s.snooze || 0) : 0, w = s.wears || 0;
    return `<button class="card" data-item="${x.id}"><div class="ph">${img(x.id)}</div><div class="tx"><div class="nm">${esc(nm(x))}${(x.qty || 1) > 1 ? ' ×' + x.qty : ''}</div><span class="pill ${c}">${esc(t)}</span>${multi ? `<div class="meter${w >= th ? ' full' : ''}" title="${esc(T('{0} of {1} wears', w, th))}"><i style="width:${Math.min(100, w / th * 100)}%"></i></div>` : ''}</div></button>`;
  }).join('') : `<p class="muted">${esc(T('Nothing here yet. Tap "Add a piece" to start.'))}</p>`;
  const n = C.ITEMS.filter(x => !['acc', 'school'].includes(x.r[0])).length;
  $('closetSub').textContent = T('{0} pieces and {1} accessories. Tap one to see details, edit it, send it to the laundry or mark it for repair.', n, C.ITEMS.length - n);
}

// ---------- Render: laundry ----------
let sel = new Set();
const dirtyIds = () => C.ITEMS.filter(x => { const s = S.items[x.id] || {}; return s.basket || s.dirty; }).map(x => x.id);
function renderLaundry() {
  const ctx = ctxFor(today());
  const bk = dirtyIds().map(id => BY[id]);
  const clean = C.ITEMS.filter(x => x.r.includes('base') && x.tier === 'normal' && !C.blocked(x.id, ctx)).length;
  $('laundryStats').innerHTML = `<div><span>${esc(T('In the laundry'))}</span><b class="big">${bk.length}</b></div><div><span>${esc(T('Clean tees and shirts'))}</span><b class="big">${clean}</b></div><div><span>${esc(T('Last laundry day'))}</span><b class="big" style="font-size:24px">${S.lastWash ? esc(fmt(S.lastWash)) : '—'}</b></div>`;
  sel = new Set([...sel].filter(id => bk.some(x => x.id === id)));
  $('washSel').disabled = !sel.size; $('washAll').disabled = !bk.length;
  $('basket').innerHTML = bk.length ? bk.map(x => { const s = S.items[x.id] || {}; const cnt = (x.qty || 1) > 1 ? ' · ' + T('{0} of {1} dirty', s.basket ? x.qty : s.dirty, x.qty) : ''; return `<label class="li"><input type="checkbox" data-sel="${x.id}" ${sel.has(x.id) ? 'checked' : ''}>${img(x.id)}<span class="grow">${esc(nm(x))}<br><small class="muted">${esc(T(x.cat) + cnt)}</small></span></label>`; }).join('') : `<p class="muted">${esc(T('The laundry basket is empty.'))}</p>`;
  const fl = C.ITEMS.filter(x => C.isMulti(x) && !(S.items[x.id] || {}).basket && (S.items[x.id] || {}).wears);
  $('filling').innerHTML = fl.length ? fl.map(x => { const s = S.items[x.id], th = C.thOf(x, ctx) + (s.snooze || 0); return `<div class="li">${img(x.id)}<span class="grow">${esc(nm(x))}<div class="meter${s.wears >= th ? ' full' : ''}"><i style="width:${Math.min(100, s.wears / th * 100)}%"></i></div><small class="muted">${esc(T('{0} of {1} wears', s.wears, th))}</small></span><button data-basket="${x.id}">${esc(T('To the laundry'))}</button><button data-clean="${x.id}">${esc(T('Washed'))}</button></div>`; }).join('') : `<p class="muted">${esc(T('Nothing yet.'))}</p>`;
}

// ---------- Render: history ----------
let confirmDel = null;
function renderHist() {
  if (!LOG.length) { $('hist').innerHTML = `<div class="empty"><h3>${esc(T('No outfits logged yet'))}</h3><p>${esc(T('Every time you tap "I’m wearing it", the outfit shows up here with its date.'))}</p></div>`; $('usage').innerHTML = ''; return; }
  $('hist').innerHTML = [...LOG].reverse().slice(0, 60).map(e => {
    const ids = ['outer', 'layer', 'base', 'bottom', 'shoes'].map(k => e.o[k]).filter(id => id && BY[id]);
    const canUndo = e.date === today();
    const skips = canSkip(e) ? SKIPPABLE.map(k => e.o[k]).filter(id => id && BY[id]).map(id => { const off = (e.skip || []).includes(id); return `<button data-worn="${id}" data-entry="${e.id}" aria-pressed="${off}">${esc(T(off ? '{0}: not worn' : 'Didn’t wear: {0}', nm(BY[id])))}</button>`; }).join('') : '';
    return `<div class="ent"><div class="hd"><b>${esc(fmt(e.date))}</b><span class="muted">${esc(C.MODES[e.mode] ? modeName(e.mode) : '')} · ${esc(C.WEATHER[e.weather] ? T(C.WEATHER[e.weather].n) : T('Auto'))}</span></div><div class="thumbs">${ids.map(id => img(id, (e.skip || []).includes(id) ? 'off' : '')).join('')}</div><div class="nm">${ids.map(id => esc(nm(BY[id])) + ((e.skip || []).includes(id) ? ' (' + esc(T('not worn')) + ')' : '')).join(' · ')}</div>${skips ? `<div class="row">${skips}</div>` : ''}<div class="row"><button class="heart" data-fav="${e.id}" aria-pressed="${!!e.fav}">${esc(T('Loved it'))}</button>${canUndo ? `<button data-undo="${e.id}">${esc(T('Undo'))}</button>` : `<button data-del="${e.id}">${esc(confirmDel === e.id ? T('Tap again to delete') : T('Delete'))}</button>`}</div></div>`;
  }).join('');
  const cnt = C.ITEMS.filter(x => !['acc', 'school', 'socks', 'scarf'].includes(x.r[0])).map(x => [x, (S.items[x.id] || {}).total || 0]).sort((a, b) => b[1] - a[1]);
  const max = (cnt[0] && cnt[0][1]) || 1, first = LOG[0].date;
  const forgot = cnt.filter(([x]) => { const s = S.items[x.id] || {}; return x.tier === 'normal' && !(s.repair ?? x.repair) && C.diffDays(today(), s.last || first) >= 21; }).map(([x]) => nm(x));
  $('usage').innerHTML = `<h3>${esc(T('What you wear most'))}</h3><div class="bars">${cnt.filter(c => c[1]).slice(0, 8).map(([x, n]) => `<div class="b"><span>${esc(nm(x))}</span><i style="width:${n / max * 100}%"></i><span>${n}</span></div>`).join('')}</div>${forgot.length ? `<div class="sec"><h3>${esc(T('Not worn in 3+ weeks'))}</h3><p class="muted">${esc(forgot.join(' · '))}</p></div>` : ''}`;
}

// ---------- Render: rules ----------
let confirmReset = false;
function renderRules() {
  $('ths').innerHTML = Object.entries(C.GROUPS).filter(([k]) => k !== 'top' && k !== 'sock' && k !== 'under').map(([k, g]) => { const v = S.th[k] || g.th; return `<div class="th"><span>${esc(T(g.n))}</span><span class="step"><button data-th="${k}" data-d="-1" aria-label="${esc(T('Fewer'))}">−</button><b>${v}</b><button data-th="${k}" data-d="1" aria-label="${esc(T('More'))}">+</button></span></div>`; }).join('');
  $('reset').textContent = confirmReset ? T('Tap again to erase everything') : T('Erase everything and start over');
  $('dataNote').textContent = db ? T('Your data is saved to your Claude account, so it’s the same on your phone and computer inside Claude.') : gh && gh.gist ? T('Your data is saved on this device and synced to a private Gist on your GitHub.') : T('Your data is saved on this device only. Connect GitHub below to keep it in sync between your phone and computer.');
  $('locName').textContent = locName() + ` (${loc().lat.toFixed(3)}, ${loc().lon.toFixed(3)})`;
  $('ghBox').hidden = !!db;
  $('ghState').textContent = gh && gh.gist ? T('Connected. Every change is saved to your private Gist.') : T('Not connected.');
  $('ghOff').hidden = !(gh && gh.gist);
  $('sampleState').textContent = sample() ? T('Showing the example closet plus the pieces you add.') : T('Showing only the pieces you add.');
  $('sampleToggle').textContent = sample() ? T('Hide the example closet') : T('Show the example closet');
}

// ---------- Welcome (first time on a new device) ----------
function renderWelcome() {
  $('welcome').innerHTML = `
    <div class="row" role="group" aria-label="${esc(T('Language'))}">${Object.entries(LANGS).map(([k, n]) => `<button data-setlang="${k}" aria-pressed="${LANG === k}">${n}</button>`).join('')}</div>
    <h2>${esc(T('Welcome to OutfitCreator'))}</h2>
    <p>${esc(T('Every morning it builds your outfit from your own clothes, based on the weather, what’s clean and what you wore before.'))}</p>
    <div class="choices">
      <button class="choice" data-start="none"><b>${esc(T('Start my own closet'))}</b><span>${esc(T('Add your clothes one by one with a photo from your phone. Start with a few tees, pants and shoes.'))}</span></button>
      <button class="choice" data-start="sample"><b>${esc(T('Try the example closet'))}</b><span>${esc(T('Explore the app with a ready-made closet of 69 pieces. You can hide it later in Rules.'))}</span></button>
    </div>
    <div class="row"><button data-start-loc="1">${esc(T('Use my location for the weather'))}</button><span class="muted small">${esc(S.loc ? T('Location saved.') : T('Optional. Otherwise it uses Tec de Monterrey.'))}</span></div>
    <p class="muted small">${esc(T('Already using it on another device? Start either way, then connect GitHub in Rules to bring your data over.'))}</p>`;
}

// ---------- Navigation ----------
const VIEWS = ['today', 'calendar', 'trips', 'closet', 'add', 'laundry', 'history', 'rules'];
const curView = () => VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today';
function route() { const v = curView(); VIEWS.forEach(k => { $('v-' + k).hidden = k !== v; }); document.querySelectorAll('nav a').forEach(a => a.setAttribute('aria-current', a.dataset.v === v ? 'page' : 'false')); render(); const on = document.querySelector('nav a[aria-current=page]'), bar = on && on.parentElement; if (bar) bar.scrollLeft = on.offsetLeft - 60; }
function render() {
  const welcome = !S.setup;
  $('welcome').hidden = !welcome; document.querySelector('header').hidden = welcome; document.querySelector('nav').hidden = welcome; document.querySelector('main').hidden = welcome;
  if (welcome) { renderWelcome(); return; }
  const v = curView();
  renderHeader();
  document.querySelector('header .ctl').hidden = v !== 'today'; document.querySelector('header .top .row').hidden = v !== 'today';
  if (v !== 'today') { $('ttl').textContent = v === 'calendar' ? T('Calendar') : v === 'trips' ? T('Trips') : T('My closet'); $('dateline').textContent = fmt(today()); }
  if (v === 'today') { renderOutfit(); renderAlerts(); renderWx(); }
  if (v === 'calendar') renderCalendar();
  if (v === 'trips') renderTrips();
  if (v === 'closet') renderCloset();
  if (v === 'laundry') renderLaundry();
  if (v === 'history') renderHist();
  if (v === 'rules') renderRules();
  if (v === 'add') renderAdd();
}
addEventListener('hashchange', route);
function setLang(l) { if (!LANGS[l]) return; LANG = S.lang = l; if (S.setup) save(); else saveLocal(); applyStatic(); render(); }

// ---------- Toast ----------
let tt = null;
function toast(msg, label, fn) {
  $('toastM').textContent = msg; const b = $('toastB');
  b.hidden = !label; b.textContent = label || ''; b.onclick = () => { $('toast').hidden = true; fn && fn(); };
  $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 6000);
}

// ---------- Sheet (details and picker) ----------
function openSheet(title, html) { $('shT').textContent = title; $('shB').innerHTML = html; $('sheet').hidden = false; $('shX').focus(); }
function closeSheet() { $('sheet').hidden = true; }
$('shX').onclick = closeSheet;
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

// How a piece gets washed, in words
const wearsText = n => n === 1 ? T('after 1 wear') : T('after {0} wears', n);
function washText(x) {
  const n = C.thOf(x, { th: S.th });
  if (C.isDual(x)) return T('after 1 wear if buttoned, {0} if open over a tee', wearsText(n));
  return C.isMulti(x) ? wearsText(n) : T('after 1 wear');
}
function itemSheet(id) {
  const x = BY[id], s = S.items[id] || {}, [t] = status(x);
  const rep = s.repair ?? x.repair;
  const multi = C.isMulti(x);
  const ctx = ctxFor(today());
  const dl = [[T('Category'), T(x.cat)], [T('Color'), T(C.COLOR[x.fam] || '') + (x.pal ? ' (' + T('plaid:') + ' ' + x.pal.map(p => T(C.COLOR[p])).join(', ') + ')' : '')], [T('Texture'), txt(x, 'tex') || '—'], [T('How much you like it'), x.like + '/10'], [T('Fit'), x.fit + '/10'], [T('Status'), t]];
  if ((x.qty || 1) > 1) dl.push([T('How many you have'), String(x.qty)]);
  if (multi) dl.push([T('Since last wash'), T('{0} of {1} wears', s.wears || 0, C.thOf(x, ctx) + (s.snooze || 0))]);
  if (x.g) dl.push([T('Washing'), washText(x)]);
  dl.push([T('Times worn'), String(s.total || 0)], [T('Last worn'), s.last ? fmt(s.last) : T('Not yet')]);
  const roles = x.r.filter(r => ['base', 'layer', 'outer', 'bottom', 'shoes'].includes(r));
  const useBtns = roles.map(r => `<button data-use="${id}" data-slot="${r}">${esc(roles.length > 1 ? (r === 'base' ? T('Wear it today, buttoned') : T('Wear it today, open')) : T('Wear it today'))}</button>`).join('');
  const wearable = !['acc', 'school'].includes(x.r[0]);
  openSheet(nm(x), `<div class="det">${img(id)}<div><dl>${dl.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${x.note ? `<p class="muted">${esc(txt(x, 'note'))}</p>` : ''}</div></div>
    ${wearable ? `<div class="row" style="margin-top:16px">${s.basket || s.dirty ? `<button data-clean="${id}">${esc(T('It’s clean'))}</button>` : ''}${!s.basket && x.g ? `<button data-basket="${id}">${esc(T('To the laundry'))}</button>` : ''}${multi && !s.basket && s.wears ? `<button data-clean="${id}">${esc(T('Washed (reset)'))}</button>` : ''}<button data-skip="${id}" data-force="${s.unavail === today() ? 'off' : 'on'}">${esc(s.unavail === today() ? T('Available again') : T('Unavailable today'))}</button><button data-repair="${id}">${esc(rep ? T('It’s repaired') : T('Needs repair'))}</button>${!s.basket && !rep ? useBtns : ''}${roles.length ? `<button data-planitem="${id}">${esc(T('Save it for a day'))}</button>` : ''}${EDITABLE(x) ? `<button data-edit="${id}">${esc(T('Edit'))}</button>` : ''}</div>` : ''}`);
}

// Auto / on / off sheet for the pieces the app adds on its own (special socks and thermal)
function prefSheet(title, intro, attr, val, list, ctx) {
  const c = val === true ? 'on' : val === false ? 'off' : 'auto';
  const opts = list.map(x => { const b = C.blocked(x.id, ctx); return `<button ${b ? 'disabled' : ''} data-info="${x.id}">${img(x.id)}<span>${esc(nm(x))}<small>${esc(b || txt(x, 'note'))}</small></span></button>`; }).join('');
  openSheet(title, `<p class="muted">${esc(intro)}</p><div class="row" role="group" style="margin-bottom:14px"><button data-${attr}="auto" aria-pressed="${c === 'auto'}">${esc(T('Auto'))}</button><button data-${attr}="on" aria-pressed="${c === 'on'}">${esc(T('Yes, today'))}</button><button data-${attr}="off" aria-pressed="${c === 'off'}">${esc(T('Not today'))}</button></div><div class="pick">${opts}</div>`);
}
function pickSheet(slot) {
  const date = curDate(), d = day(date), ctx = ctxFor(date);
  if (slot === 'socks') return prefSheet(T('Socks'), T('On auto, the app picks your special socks when they’re worth it: dates, events, "Dress up", sharp hangout outfits, or when they match perfectly and you haven’t worn them in a while.'), 'socks', d.sockPref, C.ITEMS.filter(x => x.r.includes('socks')), ctx);
  if (slot === 'under') return prefSheet(T('Thermal base layer'), T('On auto, the app adds it when the whole day stays cold, because it can’t come off during the day. It can also suggest it as a layered look under a short-sleeve tee on a day that stays cool.'), 'under', d.underPref, C.ITEMS.filter(x => x.r.includes('under')), ctx);
  const pins = Object.assign({}, d.pins); delete pins[slot];
  const g = C.generate(Object.assign({}, ctx, { pins }));
  const best = g.bestBy[slot];
  const all = C.ITEMS.filter(x => x.r.includes(slot));
  const rows = all.map(x => ({ x, b: C.blocked(x.id, ctx), s: C.soft(x.id, slot, ctx), v: best[x.id] }));
  const rec = rows.filter(r => !r.b && r.v !== undefined).sort((a, b) => b.v - a.v);
  rec.forEach((r, i) => { r.lab = i < 3 ? T('One of today’s best matches') : T('Also works'); });
  const other = rows.filter(r => !r.b && r.v === undefined);
  const no = rows.filter(r => r.b);
  const btn = (r, dis) => `<button ${dis ? 'disabled' : ''} data-pin="${r.x.id}" data-slot="${slot}">${img(r.x.id)}<span>${esc(nm(r.x))}<small>${esc(r.b || r.s || (r.v !== undefined ? r.lab : T('Doesn’t make a valid outfit with your pins')))}</small></span></button>`;
  const noneBtn = slot === 'layer' || slot === 'outer' ? `<button data-pin="" data-slot="${slot}"><span>${esc(slot === 'layer' ? T('No layer') : T('No jacket'))}<small>${esc(T('Remove this piece from the outfit'))}</small></span></button>` : '';
  const un = slot in d.pins ? `<div class="row" style="margin-bottom:12px"><button data-unpin="${slot}">${esc(T('Unpin and let the app choose'))}</button></div>` : '';
  openSheet(T('Choose: {0}', T(SLOT[slot])), `${un}<div class="pick">${noneBtn}${rec.map(r => btn(r)).join('')}</div>${other.length ? `<h3 class="sec" style="font-size:18px;margin-bottom:8px">${esc(T('You can also pick these by hand'))}</h3><div class="pick">${other.map(r => btn(r)).join('')}</div>` : ''}${no.length ? `<h3 class="sec" style="font-size:18px;margin-bottom:8px">${esc(T('Unavailable'))}</h3><div class="pick">${no.map(r => btn(r, true)).join('')}</div>` : ''}`);
}

// ---------- Calendar: save a piece or a whole outfit for a day ----------
const CAL_DAYS = 28, TR = window.Trips;
let pending = null; // piece waiting for you to choose its day
function calDate() { const t = today(); if (!planDate || planDate <= t) planDate = Object.keys(S.days).sort().find(k => k > t && S.days[k].planned) || C.addDays(t, 1); return planDate; }
const slotOf = x => ['layer', 'base', 'outer', 'bottom', 'shoes'].find(r => x.r.includes(r));
function planPiece(date, id, slot) {
  const d = day(date); if (d.trip) d.trip = null;
  d.planned = true; d.done = false; d.pins = Object.assign({}, d.pins, { [slot]: id }); redo(d);
  if (!outfitFor(date) && Object.keys(d.pins).length > 1) { d.pins = { [slot]: id }; redo(d); outfitFor(date); }
  save();
}
function unplan(d) { d.planned = false; d.trip = null; d.pins = {}; d.rej = []; redo(d); }
function renderCalendar() {
  const t0 = today(), date = calDate(), d = day(date), wd = new Intl.DateTimeFormat(LOCALE[LANG], { weekday: 'short' }), mo = new Intl.DateTimeFormat(LOCALE[LANG], { month: 'short' });
  const seg = (attr, cur, opts) => opts.map(([k, n]) => `<button data-${attr}="${k}" aria-pressed="${cur === k}">${esc(n)}</button>`).join('');
  const heads = Array.from({ length: 7 }, (_, i) => `<span>${esc(wd.format(C.parse(C.addDays(t0, i))))}</span>`).join('');
  const cells = Array.from({ length: CAL_DAYS }, (_, i) => {
    const k = C.addDays(t0, i), s = S.days[k] || {}, p = C.parse(k), star = s.planned && s.lock && (Object.values(s.pins).filter(Boolean)[0] || s.lock.layer || s.lock.base);
    return `<button class="cal${star ? ' has' : ''}" data-calday="${k}" aria-pressed="${k === date}" aria-label="${esc(fmt(k))}"><b>${p.getDate()}</b>${i === 0 || p.getDate() === 1 ? `<small>${esc(mo.format(p))}</small>` : ''}${star && BY[star] ? img(star) : ''}${s.trip ? '<i></i>' : ''}</button>`;
  }).join('');
  let h = `<p class="muted">${esc(T('Save a piece for a day and the app builds the best outfit around it. Until then it keeps those pieces ready, so nothing you need ends up dirty.'))}</p>`;
  if (pending && BY[pending]) h += `<div class="al"><p>${esc(T('Choose the day for: {0}', nm(BY[pending])))}</p><button data-calcancel="1">${esc(T('Cancel'))}</button></div>`;
  h += `<div class="calh">${heads}</div><div class="calg">${cells}</div><h3 class="cald">${esc(fmt(date))}</h3>`;
  if (!d.planned) h += `<div class="empty"><h3>${esc(T('Nothing planned'))}</h3><p>${esc(T('Choose what you want to wear that day.'))}</p><div class="row"><button class="pri" data-calpick="1">${esc(T('Choose a piece'))}</button><button data-calauto="1">${esc(T('Let the app choose'))}</button></div></div>`;
  else {
    const w = wxFor(date), eff = effWeather(date), auto = d.weather === 'auto', hrs = (a, b, cur) => { let o = ''; for (let x = a; x <= b; x++) o += `<option value="${x}" ${x === cur ? 'selected' : ''}>${esc(hourName(x))}</option>`; return o; };
    const o = outfitFor(date), trip = d.trip && S.trips[d.trip];
    if (trip) h += `<div class="al"><p>${esc(T('This outfit comes from your trip: {0}.', tripName(trip)))}</p><button data-trip="${trip.id}">${esc(T('See the suitcase'))}</button></div>`;
    else h += `<div class="calset"><div class="row">${seg('mode', d.mode, modesShown(d.mode).map(k => [k, modeName(k)]))}</div>
      <div class="row"><select class="in hr" data-hr="from" aria-label="${esc(T('From'))}">${hrs(5, 23, d.from)}</select><select class="in hr" data-hr="to" aria-label="${esc(T('To'))}">${hrs(d.from + 1, 27, d.to)}</select>${seg('place', d.place, [['inside', T('Indoors')], ['both', T('Both')], ['outside', T('Outdoors')]])}</div>
      <div class="row">${w ? seg('weather', auto ? 'auto' : '', [['auto', T('Auto · {0}° to {1}°', w.cold, w.peak)]]) : ''}${seg('weather', auto && w ? '' : eff, Object.entries(C.WEATHER).map(([k, m]) => [k, T(m.n)]))}<button data-dresst="1" aria-pressed="${!!d.dressUp}">${esc(T('Dress up'))}</button></div></div>`;
    if (!o) h += `<div class="empty"><h3>${esc(T('No outfit fits all the rules'))}</h3><p>${esc(T('Try doing laundry, removing pins or changing the weather.'))}</p></div>`;
    else {
      const chosen = Object.values(d.pins).filter(Boolean), kept = Object.keys(C.reserve([{ date, o: Object.assign({}, o), chosen }], t0, S.items, S.th)).filter(id => BY[id]);
      const why = C.explain(o, ctxFor(date)).concat([o.underWhy, o.sockWhy].filter(Boolean));
      h += boardHTML(o, d.pins, d.mode) + `<ul class="why">${why.map(x => `<li>${esc(x)}</li>`).join('')}${kept.length ? `<li>${esc(T('Kept aside until then: {0}.', kept.map(id => nm(BY[id])).join(', ')))}</li>` : ''}</ul>`;
    }
    h += `<div class="bar"><button data-calpick="1">${esc(T('Choose a piece'))}</button><button id="shuffle">${esc(T('Shuffle'))}</button><button class="ghost" data-calclear="1">${esc(T('Remove plan'))}</button></div>`;
  }
  $('calBox').innerHTML = h;
}
const PICK_SECT = [['layer', 'Layer'], ['base', 'Base'], ['outer', 'Jacket'], ['bottom', 'Pants'], ['shoes', 'Shoes']];
function calPick() {
  const date = calDate();
  openSheet(T('Choose a piece'), `<p class="muted">${esc(fmt(date))}</p>` + PICK_SECT.map(([r, n]) => { const xs = C.ITEMS.filter(x => x.r.includes(r) && !((S.items[x.id] || {}).repair ?? x.repair)); return xs.length ? `<h3 class="ps">${esc(T(n))}</h3><div class="pick">${xs.map(x => `<button data-calpiece="${x.id}" data-role="${r}">${img(x.id)}<span>${esc(nm(x))}<small>${esc((S.items[x.id] || {}).basket ? T('In the laundry') : x.r.includes('base') && x.r.includes('layer') ? (r === 'base' ? T('buttoned') : T('worn open')) : T(x.cat))}</small></span></button>`).join('')}</div>` : ''; }).join(''));
}

// ---------- Trips ----------
let formOpen = null; // trip whose details panel you opened
let tripId = null, building = false, confirmTrip = false;
const tripName = t => t.name || T(TR.TYPES[t.type].n);
const tripPieces = t => { const p = TR.packing(t, t.plan); return p.wear.concat(p.pack.map(x => x.id)).concat(C.ITEMS.filter(x => ['acc', 'socks', 'scarf'].includes(x.r[0])).map(x => x.id)); };
function newTrip() { const id = 't' + Date.now().toString(36); S.trips[id] = { id, name: '', type: 'city', start: C.addDays(today(), 7), days: 5, outfits: 5, climate: 'mild', bag: 'carry', wash: false, extras: [], must: [], ban: [], rej: [], packed: {}, custom: [], shuf: 0, plan: null }; tripId = id; return S.trips[id]; }
const curTrip = () => (tripId && S.trips[tripId]) || (tripId = Object.values(S.trips).sort((a, b) => b.id < a.id ? -1 : 1).map(t => t.id)[0], S.trips[tripId]);
const ESS = { all: ['Pajamas', 'Toiletries', 'Charger and headphones', 'ID, cards and documents'], beach: ['Swimsuit', 'Shorts', 'Sandals', 'Sunscreen', 'Sunglasses', 'Beach towel'], snow: ['Gloves', 'Beanie', 'Thick socks', 'Waterproof boots', 'Lip balm and sunscreen'], nature: ['Rain jacket', 'Insect repellent', 'Reusable bottle', 'Small first-aid kit', 'Flashlight'], roadtrip: ['Car charger', 'Snacks and water', 'Travel pillow'], city: ['Day bag', 'Power bank', 'Umbrella'], formal: ['Lint roller', 'Perfume'], swim: ['Swimsuit', 'Sandals', 'Beach towel'], hike: ['Reusable bottle', 'Sunscreen', 'Insect repellent'] };
function essentials(t) { return [...new Set([...ESS.all, ...(ESS[t.type] || []), ...t.extras.flatMap(x => ESS[x] || []), ...(t.rain ? ['Umbrella'] : [])])]; }
const KIND = { evening: 'Evening', dinner: 'Nice dinner', night: 'Night out', hike: 'Hike' };

function syncTrip(t, on) {
  for (const k in S.days) if (S.days[k].trip === t.id) unplan(S.days[k]);
  t.cal = !!on; let skipped = 0;
  if (on && t.plan) for (let i = 0; i < t.days; i++) {
    const date = C.addDays(t.start, i), o = t.plan.outfits.find(x => x.days.includes(i)); if (!o || date < today()) continue;
    const d = day(date); if (d.planned) { skipped++; continue; }
    Object.assign(d, { planned: true, trip: t.id, mode: 'hangout', place: 'both', weather: t.climate, dressUp: false, pins: {}, rej: [], done: LOG.some(e => e.date === date) });
    d.lock = { base: o.base, layer: o.layer, outer: o.outer, bottom: o.bottom, shoes: o.shoes, socks: o.socks, sig: o.sig }; d.cur = null;
  }
  return skipped;
}
function buildTrip(t, keep) {
  building = true; render();
  setTimeout(() => {
    let p = null; try { p = TR.planTrip(t, S.items, S.th, keep); } catch (e) { console.error(e); }
    building = false;
    if (p) { t.plan = p; t.stale = false; formOpen = null; if (t.cal) syncTrip(t, true); save(); } else toast(T('There aren’t enough clothes for this trip. Add more pieces or change the weather.'));
    render();
  }, 40);
}
async function tripWeather(t) {
  const q = (t.place || '').trim(); if (!q) { toast(T('Write the destination first.')); return; }
  try {
    const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=${LANG}`)).json(), c = g.results && g.results[0];
    if (!c) { toast(T('Couldn’t find that place. Pick the weather by hand.')); return; }
    let a = t.start, b = C.addDays(t.start, t.days - 1), host = 'api.open-meteo.com/v1/forecast', past = false;
    if (C.diffDays(b, today()) > 14) { // too far for a forecast: use the same dates last year
      const back = s => { const d = C.parse(s); do d.setFullYear(d.getFullYear() - 1); while (C.diffDays(C.ymd(d), today()) > -t.days - 7); return C.ymd(d); }; a = back(t.start); b = C.addDays(a, t.days - 1); host = 'archive-api.open-meteo.com/v1/archive'; past = true;
    }
    const r = await fetch(`https://${host}?latitude=${c.latitude}&longitude=${c.longitude}&start_date=${a}&end_date=${b}&daily=apparent_temperature_max,apparent_temperature_min,precipitation_sum&timezone=auto`); if (!r.ok) throw 0;
    const j = (await r.json()).daily, av = v => { const x = v.filter(n => n != null); return x.reduce((p, n) => p + n, 0) / x.length; };
    const hi = av(j.apparent_temperature_max), lo = av(j.apparent_temperature_min); if (!isFinite(hi) || !isFinite(lo)) throw 0;
    Object.assign(t, { hi: Math.round(hi), lo: Math.round(lo), rain: j.precipitation_sum.filter(n => n >= 2).length * 2 >= t.days, climate: TR.climateOf(lo, hi), wxPlace: [c.name, c.country].filter(Boolean).join(', '), wxPast: past });
    if (t.plan) t.stale = true; save(); render();
  } catch (e) { toast(T('Couldn’t get the weather here. Pick it by hand.')); }
}
function renderTrips() {
  const t = curTrip(), all = Object.values(S.trips).sort((a, b) => a.start < b.start ? -1 : 1);
  if (!t) { $('tripBox').innerHTML = `<div class="empty"><h3>${esc(T('Plan your suitcase'))}</h3><p>${esc(T('Tell the app where you’re going and for how long. It builds the outfits, reuses pieces to save space and gives you the packing list.'))}</p><button class="pri" data-tripnew="1">${esc(T('New trip'))}</button></div>`; return; }
  const seg = (k, opts) => `<div class="row">${opts.map(([v, n]) => `<button data-tk="${k}" data-tv="${v}" aria-pressed="${String(t[k]) === String(v)}">${esc(n)}</button>`).join('')}</div>`;
  const step = (k, n) => `<div><span class="lb">${esc(T(n))}</span><span class="step"><button data-tn="${k}" data-d="-1" aria-label="${esc(T('Fewer'))}">−</button><b>${t[k]}</b><button data-tn="${k}" data-d="1" aria-label="${esc(T('More'))}">+</button></span></div>`;
  const f = `<div class="fg two"><div><label for="trName">${esc(T('Trip name'))}</label><input class="in" id="trName" data-ti="name" maxlength="40" value="${esc(t.name)}" placeholder="${esc(T(TR.TYPES[t.type].n))}"></div><div><label for="trStart">${esc(T('First day'))}</label><input class="in" id="trStart" type="date" data-ti="start" value="${esc(t.start)}"></div></div>
    <div class="fg"><span class="lb">${esc(T('Kind of trip'))}</span>${seg('type', Object.entries(TR.TYPES).map(([k, v]) => [k, T(v.n)]))}</div>
    <div class="fg two">${step('days', 'Days')}${step('outfits', 'Outfits')}</div>
    <p class="muted small">${esc(t.outfits > t.days ? T('{0} extra outfits for evenings or changes.', t.outfits - t.days) : t.outfits < t.days ? T('Some outfits repeat on another day.') : T('One outfit per day.'))}</p>
    <div class="fg"><label for="trPlace">${esc(T('Destination'))} <small class="muted">(${esc(T('optional'))})</small></label><div class="row"><input class="in" id="trPlace" data-ti="place" style="flex:1 1 180px" value="${esc(t.place || '')}" placeholder="${esc(T('e.g. Cancún'))}"><button data-twx="1">${esc(T('Check the weather'))}</button></div>${t.wxPlace ? `<p class="muted small">${esc(T(t.wxPast ? '{0}: {1}° to {2}° on those dates last year.' : '{0}: {1}° to {2}° in the forecast.', t.wxPlace, t.lo, t.hi))}</p>` : ''}</div>
    <div class="fg"><span class="lb">${esc(T('Weather'))}</span>${seg('climate', Object.entries(C.WEATHER).map(([k, m]) => [k, T(m.n)]))}</div>
    <div class="fg"><span class="lb">${esc(T('Special plans'))}</span><div class="row">${Object.entries(TR.EXTRAS).map(([k, n]) => `<button data-tx="${k}" aria-pressed="${t.extras.includes(k)}">${esc(T(n))}</button>`).join('')}</div></div>
    <div class="fg"><span class="lb">${esc(T('Luggage'))}</span>${seg('bag', Object.entries(TR.BAGS).map(([k, b]) => [k, T(b.n)]))}</div>
    <div class="fg"><label class="ck"><input type="checkbox" data-tc="wash" ${t.wash ? 'checked' : ''}> ${esc(T('I can do laundry during the trip'))}</label></div>
    <div class="fg"><span class="lb">${esc(T('Must bring'))} <small class="muted">(${esc(T('optional'))})</small></span><div class="accs" style="margin:0">${t.must.filter(id => BY[id]).map(id => `<button class="acc" data-tmust="${id}" aria-label="${esc(T('Remove'))}">${img(id)}${esc(nm(BY[id]))} ×</button>`).join('')}<button data-tmustadd="1">${esc(T('Add'))}</button></div></div>
    <div class="bar"><button class="pri" data-tbuild="1" ${building ? 'disabled' : ''}>${esc(building ? T('Building your suitcase…') : t.plan ? T('Build again') : T('Build my suitcase'))}</button></div>`;
  let h = `<div class="row trs">${all.map(x => `<button data-trip="${x.id}" aria-pressed="${x === t}">${esc(tripName(x))}</button>`).join('')}<button data-tripnew="1">+ ${esc(T('New trip'))}</button></div>
    <details class="tform" ${!t.plan || t.stale || formOpen === t.id ? 'open' : ''}><summary>${esc(T('Trip details'))} <span class="muted">${esc([T('{0} days', t.days), T('{0} outfits', t.outfits), T(C.WEATHER[t.climate].n), T(TR.BAGS[t.bag].n)].join(' · '))}</span></summary>${f}</details>`;
  if (t.plan && t.stale && !building) h += `<div class="al w"><p>${esc(T('You changed the details. Tap "Build again" to update the suitcase.'))}</p></div>`;
  if (t.plan) {
    const p = TR.packing(t, t.plan), pct = Math.min(100, p.liters / p.bag.l * 100), od = t.plan.outfits;
    const dl = o => o.days.map(d => T('Day {0}', d + 1)).join(', ') + (KIND[o.kind] ? ' · ' + T(KIND[o.kind]) : ''), when = o => dayName(C.addDays(t.start, o.days[0]));
    const ck = (key, label, extra = '', im = '', act = '') => `<div class="li${t.packed[key] ? ' ok' : ''}"><label><input type="checkbox" data-tp="${esc(key)}" ${t.packed[key] ? 'checked' : ''}>${im}<span class="grow">${esc(label)}${extra ? `<br><small class="muted">${esc(extra)}</small>` : ''}</span></label>${act}</div>`;
    const pieces = new Set(od.flatMap(o => ['base', 'layer', 'outer', 'bottom', 'shoes'].map(k => o[k])).filter(Boolean)).size;
    const wash = p.wear.concat(p.pack.map(x => x.id)).filter(id => { const s = S.items[id] || {}; return s.basket || (C.isMulti(BY[id]) && (s.wears || 0) >= C.thOf(BY[id], { th: S.th })); });
    const tips = [];
    if (t.type === 'beach' && !C.ITEMS.some(x => x.r.includes('bottom') && /short|bermuda/i.test(x.n))) tips.push(T('Your closet has no shorts yet. A light pair would be worth it for this trip.'));
    if (t.type === 'snow') tips.push(T('Leather and suede suffer in deep snow: bring or rent waterproof boots for being out in it.'));
    if (p.repeat.length) tips.push(T('You’ll need to wash these once during the trip: {0}.', p.repeat.map(id => nm(BY[id])).join(', ')));
    if (p.liters > p.bag.l) tips.push(T('It doesn’t fit comfortably. Try fewer outfits, a bigger bag or wearing the bulky pieces.'));
    h += `<div class="tsum"><div><b class="big">${esc(T('{0} outfits', od.length))}</b><span class="muted">${esc(T('with {0} pieces', pieces))}</span></div><div class="grow"><div class="meter${p.liters > p.bag.l ? ' full' : ''}"><i style="width:${pct}%"></i></div><small class="muted">${esc(T('About {0} of {1} L of your bag ({2})', p.liters, p.bag.l, T(p.bag.n)))}</small></div></div>
      ${tips.map(x => `<div class="al"><p>${esc(x)}</p></div>`).join('')}
      ${wash.length ? `<div class="al w"><p>${esc(T('Wash before packing: {0}.', wash.map(id => nm(BY[id])).join(', ')))}</p></div>` : ''}
      <div class="sec"><h3>${esc(T('Outfits'))}</h3><div class="tgrid">${od.map((o, i) => `<div class="ent"><div class="hd"><b>${esc(dl(o))}</b><span class="muted">${esc(i ? when(o) : T('you travel in this'))}</span></div><div class="thumbs">${['outer', 'layer', 'base', 'bottom', 'shoes'].map(k => o[k]).filter(id => id && BY[id]).map(id => img(id)).join('')}</div><div class="nm">${['outer', 'layer', 'base', 'bottom', 'shoes', 'under', 'scarf'].map(k => o[k]).filter(id => id && BY[id]).concat(o.socks && BY[o.socks] && BY[o.socks].g === 'sock' ? [o.socks] : []).map(id => esc(nm(BY[id]))).join(' · ')}</div><div class="row"><button data-tshuf="${i}">${esc(T('Shuffle'))}</button></div></div>`).join('')}</div>
      <div class="bar"><button data-tcal="1" aria-pressed="${!!t.cal}">${esc(t.cal ? T('In your calendar ✓') : T('Put them in my calendar'))}</button><button data-tshufall="1">${esc(T('Shuffle everything'))}</button></div></div>
      <div class="sec"><h3>${esc(T('Wear on day 1'))}</h3><p class="muted">${esc(T('This goes on you, so it takes no space. The shoes and jacket stay with you the whole trip.'))}</p><div class="accs">${p.wear.map(id => `<span class="acc">${img(id)}${esc(nm(BY[id]))}</span>`).join('')}</div></div>
      <div class="sec"><h3>${esc(T('In the suitcase'))}</h3><div class="list">${p.pack.map(x => ck(x.id, nm(BY[x.id]) + (x.n > 1 ? ' ×' + x.n : ''), x.uses.length ? [...new Set(x.uses.flatMap(i => od[i].days))].sort((a, b) => a - b).map(d => T('Day {0}', d + 1)).join(', ') : T('You asked to bring it'), img(x.id), `<button data-tban="${x.id}">${esc(T('Don’t bring'))}</button>`)).join('')}</div>
      ${t.ban.length ? `<p class="muted">${esc(T('Left out:'))} ${t.ban.filter(id => BY[id]).map(id => `<button class="acc" data-tunban="${id}">${esc(nm(BY[id]))} ×</button>`).join(' ')}</p>` : ''}</div>
      <div class="sec"><h3>${esc(T('Basics'))}</h3><div class="list">${ck('b:under', T('Underwear') + ' ×' + p.under)}${ck('b:socks', T('Everyday socks') + ' ×' + p.under)}${essentials(t).map(n => ck('b:' + n, T(n))).join('')}${t.custom.map((n, i) => ck('c:' + n, n, '', '', `<button data-tcdel="${i}">${esc(T('Remove'))}</button>`)).join('')}</div>
      <div class="row" style="margin-top:10px"><input class="in" id="trItem" style="flex:1 1 180px" maxlength="60" aria-label="${esc(T('Something else'))}" placeholder="${esc(T('Something else'))}"><button data-tcadd="1">${esc(T('Add'))}</button></div></div>`;
  }
  h += `<div class="bar"><button class="ghost" data-tdel="1">${esc(confirmTrip ? T('Tap again to delete') : T('Delete trip'))}</button></div>`;
  $('tripBox').innerHTML = h;
}
document.addEventListener('click', ev => { const m = ev.target.closest('.tform summary'); if (m) formOpen = m.parentElement.open ? null : tripId; });
const tset = t => { if (t.plan) t.stale = true; save(); render(); };
document.addEventListener('input', ev => { const k = ev.target.dataset && ev.target.dataset.ti, t = k && curTrip(); if (!t || k === 'start') return; t[k] = ev.target.value; save(); });
document.addEventListener('change', ev => {
  const D = ev.target.dataset || {}, t = (D.ti || D.tc || D.tp) && curTrip(); if (!t) return;
  if (D.ti === 'start' && ev.target.value) { const c = t.cal; if (c) syncTrip(t, false); t.start = ev.target.value; if (c) syncTrip(t, true); save(); render(); }
  if (D.tc) { t[D.tc] = ev.target.checked; tset(t); }
  if (D.tp) { if (ev.target.checked) t.packed[D.tp] = 1; else delete t.packed[D.tp]; ev.target.closest('.li').classList.toggle('ok', ev.target.checked); save(); }
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const D = b.dataset;
  // Calendar
  if (D.calday) { if (D.calday === today()) { view = 'today'; location.hash = 'today'; render(); return; } planDate = D.calday; if (pending) { const id = pending; pending = null; planPiece(planDate, id, slotOf(BY[id])); } if (curView() !== 'calendar') location.hash = 'calendar'; render(); return; }
  if (D.calcancel) { pending = null; render(); return; }
  if (D.planitem) { pending = D.planitem; closeSheet(); location.hash = 'calendar'; render(); return; }
  if (D.calpick) { calPick(); return; }
  if (D.calpiece) { planPiece(calDate(), D.calpiece, D.role); closeSheet(); render(); return; }
  if (D.calauto) { const d = day(calDate()); d.planned = true; redo(d); outfitFor(calDate()); save(); render(); return; }
  if (D.calclear) { unplan(day(calDate())); save(); render(); return; }
  if (D.dresst) { const d = day(curDate()); d.dressUp = !d.dressUp; redo(d); save(); render(); return; }
  // Trips
  if (D.tripnew) { newTrip(); save(); render(); return; }
  if (D.trip) { tripId = D.trip; confirmTrip = false; if (curView() !== 'trips') location.hash = 'trips'; render(); return; }
  const t = curView() === 'trips' && curTrip(); if (!t) return;
  if (D.tk) { t[D.tk] = D.tv; if (D.tk === 'type') { t.climate = TR.TYPES[D.tv].climate; } if (D.tk === 'type' || D.tk === 'climate') { t.hi = t.lo = null; t.wxPlace = null; t.rain = false; } tset(t); return; }
  if (D.tn) { const was = t.days; t[D.tn] = Math.max(1, Math.min(D.tn === 'days' ? 30 : 30, t[D.tn] + +D.d)); if (D.tn === 'days' && t.outfits === was) t.outfits = t.days; tset(t); return; }
  if (D.tx) { t.extras = t.extras.includes(D.tx) ? t.extras.filter(x => x !== D.tx) : t.extras.concat(D.tx); tset(t); return; }
  if (D.twx) { tripWeather(t); return; }
  if (D.tbuild) { t.rej = []; if (t.plan && !t.stale) t.shuf++; buildTrip(t); return; }
  if (D.tshufall) { t.shuf++; buildTrip(t); return; }
  if (D.tshuf) { const i = +D.tshuf; t.rej.push(t.plan.outfits[i].sig); t.shuf++; buildTrip(t, t.plan.outfits.map((o, k) => k === i ? null : o)); return; }
  if (D.tban) { t.ban.push(D.tban); t.must = t.must.filter(x => x !== D.tban); buildTrip(t); return; }
  if (D.tunban) { t.ban = t.ban.filter(x => x !== D.tunban); buildTrip(t); return; }
  if (D.tmustadd) { openSheet(T('Must bring'), PICK_SECT.map(([r, n]) => { const xs = C.ITEMS.filter(x => slotOf(x) === r && !t.must.includes(x.id) && !((S.items[x.id] || {}).repair ?? x.repair)); return xs.length ? `<h3 class="ps">${esc(T(n))}</h3><div class="pick">${xs.map(x => `<button data-tmustpick="${x.id}">${img(x.id)}<span>${esc(nm(x))}</span></button>`).join('')}</div>` : ''; }).join('')); return; }
  if (D.tmustpick) { t.must.push(D.tmustpick); t.ban = t.ban.filter(x => x !== D.tmustpick); closeSheet(); tset(t); return; }
  if (D.tmust) { t.must = t.must.filter(x => x !== D.tmust); tset(t); return; }
  if (D.tcal) { const n = syncTrip(t, !t.cal); save(); render(); if (t.cal) toast(n ? T('Added. {0} days already had a plan, so they stayed as they were.', n) : T('Added to your calendar. The app keeps those clothes ready.')); return; }
  if (D.tcadd) { const v = $('trItem').value.trim(); if (v && !t.custom.includes(v)) { t.custom.push(v); save(); render(); } return; }
  if (D.tcdel) { t.custom.splice(+D.tcdel, 1); save(); render(); return; }
  if (D.tdel) { if (!confirmTrip) { confirmTrip = true; render(); return; } syncTrip(t, false); delete S.trips[t.id]; tripId = null; confirmTrip = false; save(); render(); return; }
});

// ---------- Wardrobe editor (Add tab) ----------
// Each category fills in the technical fields so you only answer simple questions
const CATS = {
  'Tee': { r: () => ['base'], g: () => 'top', f: 2, w: 0, short: true },
  'Shirt': { r: F => F.open ? ['base', 'layer'] : ['base'], lt: F => F.open ? 'open' : undefined, g: () => 'top', f: 2.8, w: 0.8, open: true, warm: true, sleeves: true },
  'Thermal': { r: () => ['under'], g: () => 'top', f: 2, w: 1 },
  'Overshirt': { r: () => ['layer'], lt: () => 'open', g: () => 'ovs', f: 2.6, w: 1.2, warm: true },
  'Sweater': { r: () => ['layer'], lt: F => F.neck, g: F => F.neck === 'mock' ? 'mock' : F.mat === 'knit' ? 'knit' : 'sweat', f: 2.6, w: 2, neck: true, warm: true },
  'Hoodie': { r: () => ['layer'], lt: () => 'hood', g: () => 'hoodie', f: 1.4, w: 2, warm: true },
  'Jacket': { r: () => ['outer'], g: () => 'coat', f: 2.2, w: 2.5, warm: true },
  'Light jacket': { r: () => ['outer'], g: () => 'light', f: 2.5, w: 1, warm: true },
  'Coat': { r: () => ['outer'], g: () => 'coat', f: 4.5, w: 2.5, warm: true },
  'Pants': { r: () => ['bottom'], g: F => F.fam === 'denimD' ? 'jeans' : F.L >= 60 ? 'jeansL' : 'pants', f: 2.4, w: 0 },
  'Shoes': { r: () => ['shoes'], g: () => undefined, f: 2.5, w: 0 },
  'Socks': { r: () => ['socks'], g: F => F.tier === 'nice' ? 'sock' : undefined, f: 2, w: 0 },
  'VantTec': { r: () => ['base'], g: () => 'top', f: 2.6, w: 0, tier: 'vanttec', sleeves: true },
};
const EDITABLE = x => !!CATS[x.cat];
const PATS = [['solid', 'Solid'], ['plaid', 'Plaid'], ['logo', 'Small logo'], ['graphic', 'Big graphic'], ['cable', 'Textured knit']];
const TIERS = [['normal', 'Everyday'], ['nice', 'Only when dressing up'], ['vanttec', 'VantTec events only'], ['tactical', 'Tactical mode only'], ['manual', 'Never suggest (pick by hand)']];
const FORM_LBL = ['', 'Very casual', 'Casual', 'Smart casual', 'Dressy', 'Formal'];
const WARM_LBL = ['None', 'Light', 'Medium', 'Warm'];
const shadeLbl = L => T(L < 30 ? 'dark' : L < 65 ? 'medium' : 'light');
const hexL = h => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) / 2.55); };
// How each color actually looks in photos taken indoors (averaged from the example closet photos)
const DETECT = { olive: '#65624b', cream: '#c1baac', khaki: '#847b6a', brown: '#513d36', brick: '#782c32', burgundy: '#4c1219', navy: '#171825', black: '#202020', white: '#b3b4b8', charcoal: '#4e4b47', camel: '#b08353', sage: '#606a5c', plum: '#462424', gray: '#797570', red: '#cf0116', green: '#26402d', silver: '#959289', denimL: '#8f918d', denimD: '#5a6068', ecru: '#90918c' };
// Typical shade of a color family, taken from the example closet when possible
const famL = f => { const xs = C.BASE.filter(x => x.fam === f && x.L != null); return xs.length ? Math.round(xs.reduce((t, x) => t + x.L, 0) / xs.length) : hexL(C.SWATCH[f]); };
let F = null, editId = null, confirmDelItem = false;

function newForm(cat = 'Tee') { const c = CATS[cat]; return { cat, name: '', photo: null, top: null, wide: false, fam: 'black', L: 10, pat: 'solid', pal: [], tex: '', f: c.f, w: c.w, like: 9, fit: 9, tier: c.tier || 'normal', note: '', rep: false, open: true, neck: 'crew', mat: 'fleece', short: !!c.short, qty: 1, touchedColor: false }; }
function formFrom(x) {
  return { cat: x.cat, name: nm(x), photo: PH[x.id] || null, top: null, wide: !!(x.wide || WIDE.has(x.id)), fam: x.fam, L: x.L ?? 50, pat: x.pat === 'knit' ? 'cable' : (x.pat || 'solid'), pal: (x.pal || []).slice(), tex: txt(x, 'tex'), f: x.f, w: x.w || 0, like: x.like, fit: x.fit, tier: x.tier, note: txt(x, 'note'), rep: !!((S.items[x.id] || {}).repair ?? x.repair), open: x.r.includes('layer'), neck: ['crew', 'zip', 'mock'].includes(x.lt) ? x.lt : 'crew', mat: x.g === 'knit' || x.g === 'mock' ? 'knit' : 'fleece', short: C.isShort(x), qty: x.qty || 1, touchedColor: true, origName: nm(x) };
}
function startEdit(id) { editId = id; F = formFrom(BY[id]); confirmDelItem = false; closeSheet(); location.hash = 'add'; render(); }

// Explains what the chosen category means for the outfits and the laundry
const CAT_HINT = {
  'Shirt': 'A shirt you can button up on its own or under a sweater. It can also go open over a tee if you check the box below.',
  'Overshirt': 'A thicker shirt you only wear open over a tee, like a light jacket. It never goes buttoned as the base.',
};
function catHint() {
  const c = CATS[F.cat], x = { r: c.r(F), g: c.g(F) };
  const where = T('In the outfit: {0}.', x.r.map(r => T(SLOT[r])).join(' / '));
  return [CAT_HINT[F.cat] ? T(CAT_HINT[F.cat]) : '', where, x.g ? T('Washing') + ': ' + washText(x).replace(/\.$/, '') + '.' : ''].filter(Boolean).join(' ');
}
function renderAdd() {
  if (!F) { F = newForm(); editId = null; }
  const c = CATS[F.cat];
  const chips = (sel, attr, multi, keys) => (keys || Object.keys(C.COLOR)).map(k => `<button type="button" class="sw" data-${attr}="${k}" aria-pressed="${multi ? sel.includes(k) : sel === k}"><i style="background:${C.SWATCH[k]}"></i>${esc(T(C.COLOR[k]))}</button>`).join('');
  const removed = (S.wardrobe.removed || []).map(id => C.BASE.find(x => x.id === id)).filter(Boolean);
  const seg = (attr, cur, opts) => `<div class="row" role="group">${opts.map(([k, n]) => `<button type="button" data-${attr}="${k}" aria-pressed="${cur === k}">${esc(T(n))}</button>`).join('')}</div>`;
  $('addForm').innerHTML = `
    <h2>${esc(editId ? T('Edit: {0}', BY[editId] ? nm(BY[editId]) : '') : T('Add a piece'))}</h2>
    <p class="muted">${esc(editId ? T('Change anything and save. The outfits update right away.') : T('Take a photo and answer a few questions. The app fills in the rest.'))}</p>
    <div class="fg photo"><div class="pv">${F.photo ? `<img src="${esc(F.photo)}" alt="" class="${F.wide ? 'wide' : ''}">` : editId ? img(editId) : `<span>${esc(T('No photo yet'))}</span>`}</div>
      <div><label class="filebtn" for="fPhoto">${esc(F.photo || editId ? T('Change photo') : T('Take or choose a photo'))}</label><input type="file" id="fPhoto" accept="image/*" hidden>
      <p class="muted small">${esc(T('Lay the piece flat on a plain surface. The app reads its color from the center of the photo.'))}</p></div></div>
    <div class="fg"><label for="fName">${esc(T('Name'))}</label><input id="fName" class="in" value="${esc(F.name)}" placeholder="${esc(T('e.g. Gray tee'))}" maxlength="60"></div>
    <div class="fg"><label for="fCat">${esc(T('Category'))}</label><select id="fCat" class="in">${Object.keys(CATS).map(k => `<option value="${k}" ${k === F.cat ? 'selected' : ''}>${esc(T(k))}</option>`).join('')}</select>
      <p class="muted small" id="fCatHint">${esc(catHint())}</p></div>
    ${c.open ? `<div class="fg"><label class="ck"><input type="checkbox" id="fOpen" ${F.open ? 'checked' : ''}> ${esc(T('Can also be worn open over a tee'))}</label></div>` : ''}
    ${c.sleeves ? `<div class="fg"><label class="ck"><input type="checkbox" id="fShort" ${F.short ? 'checked' : ''}> ${esc(T('Short sleeves'))}</label></div>` : ''}
    ${c.neck ? `<div class="fg"><span class="lb">${esc(T('Neck'))}</span>${seg('neck', F.neck, [['crew', 'Crewneck'], ['zip', 'Quarter-zip'], ['mock', 'Mock neck']])}</div>
      <div class="fg"><span class="lb">${esc(T('Material'))}</span>${seg('mat', F.mat, [['knit', 'Knit sweater'], ['fleece', 'Sweatshirt or fleece']])}</div>` : ''}
    ${F.top ? `<div class="fg"><span class="lb">${esc(T('Closest to your photo'))} <small class="muted">· ${esc(T('tap the right one'))}</small></span><div class="sws">${chips(F.fam, 'fam', false, F.top)}</div></div>` : ''}
    <div class="fg"><span class="lb">${esc(F.top ? T('All colors') : T('Main color'))}</span><div class="sws">${chips(F.fam, 'fam')}</div></div>
    <div class="fg"><label for="fL">${esc(T('Shade:'))} <b id="fLv">${esc(shadeLbl(F.L))}</b></label><input type="range" id="fL" min="0" max="100" value="${F.L}"></div>
    <div class="fg"><span class="lb">${esc(T('Pattern'))}</span>${seg('pat', F.pat, PATS)}</div>
    ${F.pat === 'plaid' ? `<div class="fg"><span class="lb">${esc(T('Colors in the plaid'))} <small class="muted">(${esc(T('pick 2 or 3'))})</small></span><div class="sws">${chips(F.pal, 'pal', true)}</div></div>` : ''}
    <div class="fg"><label for="fF">${esc(T('How dressy:'))} <b id="fFv">${esc(T(FORM_LBL[Math.round(F.f)]))}</b></label><input type="range" id="fF" min="1" max="5" step="0.5" value="${F.f}"></div>
    ${c.warm ? `<div class="fg"><label for="fW">${esc(T('How warm:'))} <b id="fWv">${esc(T(WARM_LBL[Math.round(F.w)]))}</b></label><input type="range" id="fW" min="0" max="3" step="0.5" value="${F.w}"></div>` : ''}
    <div class="fg two"><div><label for="fLike">${esc(T('How much you like it:'))} <b id="fLikev">${F.like}</b>/10</label><input type="range" id="fLike" min="1" max="10" value="${F.like}"></div>
      <div><label for="fFit">${esc(T('How well it fits:'))} <b id="fFitv">${F.fit}</b>/10</label><input type="range" id="fFit" min="1" max="10" value="${F.fit}"></div></div>
    <div class="fg"><label for="fTier">${esc(T('When to wear it'))}</label><select id="fTier" class="in">${TIERS.map(([k, n]) => `<option value="${k}" ${k === F.tier ? 'selected' : ''}>${esc(T(n))}</option>`).join('')}</select></div>
    <div class="fg"><label for="fQty">${esc(T('How many identical ones you have'))}</label><input id="fQty" class="in" type="number" min="1" max="30" inputmode="numeric" value="${F.qty}" style="max-width:120px"></div>
    <div class="fg"><label for="fTex">${esc(T('Material'))} <small class="muted">(${esc(T('optional'))})</small></label><input id="fTex" class="in" value="${esc(F.tex)}" placeholder="${esc(T('e.g. cotton, denim, wool'))}"></div>
    <div class="fg"><label for="fNote">${esc(T('Notes'))} <small class="muted">(${esc(T('optional'))})</small></label><input id="fNote" class="in" value="${esc(F.note)}" placeholder="${esc(T('e.g. Fits a little snug'))}"></div>
    <div class="fg"><label class="ck"><input type="checkbox" id="fRep" ${F.rep ? 'checked' : ''}> ${esc(T('Needs repair (won’t be suggested until you uncheck this)'))}</label></div>
    <div class="bar"><button class="pri" id="fSave">${esc(editId ? T('Save changes') : T('Add to closet'))}</button>${editId ? `<button id="fCancel">${esc(T('Cancel'))}</button><button id="fDel">${esc(confirmDelItem ? T('Tap again to remove') : T('Remove from closet'))}</button>` : `<button id="fCancel">${esc(T('Clear'))}</button>`}</div>
    ${removed.length ? `<div class="sec"><h3>${esc(T('Removed pieces'))}</h3><div class="list">${removed.map(x => `<div class="li">${img(x.id)}<span class="grow">${esc(nm(x))}</span><button data-restore="${x.id}">${esc(T('Restore'))}</button></div>`).join('')}</div></div>` : ''}`;
}

// Shrinks the photo and ranks the colors closest to its center
function readPhoto(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 560 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h);
      const px = cx.getImageData(Math.round(w * 0.3), Math.round(h * 0.3), Math.max(1, Math.round(w * 0.4)), Math.max(1, Math.round(h * 0.4))).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < px.length; i += 16) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
      r /= n; g /= n; b /= n;
      const ranked = Object.entries(DETECT).map(([f, hx]) => { const v = parseInt(hx.slice(1), 16); return [f, (r - (v >> 16)) ** 2 + (g - ((v >> 8) & 255)) ** 2 + (b - (v & 255)) ** 2]; }).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      URL.revokeObjectURL(url);
      ok({ data: cv.toDataURL('image/jpeg', 0.75), wide: w > h, fam: ranked[0], top: ranked.slice(0, 3) });
    };
    im.onerror = () => { URL.revokeObjectURL(url); no(); };
    im.src = url;
  });
}

function saveForm() {
  const name = F.name.trim();
  if (!name) { toast(T('Give it a name first.')); $('fName').focus(); return; }
  if (F.pat === 'plaid' && F.pal.length < 2) { toast(T('Pick at least 2 colors for the plaid.')); return; }
  const c = CATS[F.cat];
  const id = editId || 'u' + Date.now().toString(36);
  const isBase = C.BASE.some(x => x.id === id);
  const orig = isBase ? C.BASE.find(x => x.id === id) : null;
  // Keep the original (translatable) name and texts unless you actually changed them
  const keep = (val, origVal, key) => orig && val === txt(Object.assign({}, orig, { own: false }), key) ? origVal : (val.trim() || undefined);
  const item = { id, n: orig && name === F.origName ? orig.n : name, cat: F.cat, r: c.r(F), fam: F.fam, L: +F.L, pat: F.pat, tex: keep(F.tex, orig && orig.tex, 'tex'), g: c.g(F), w: c.warm || F.cat === 'Thermal' ? +F.w : 0, f: +F.f, like: +F.like, fit: +F.fit, tier: F.tier, note: keep(F.note, orig && orig.note, 'note'), wide: F.wide, qty: Math.max(1, Math.min(30, +F.qty || 1)) };
  const lt = c.lt ? c.lt(F) : undefined; if (lt) item.lt = lt;
  if (c.sleeves || c.short) item.short = !!F.short;
  if (F.pat === 'plaid') item.pal = F.pal.slice(0, 3);
  if ((F.cat === 'Shirt' || F.cat === 'Tee') && F.L >= 80) item.light = true;
  const W = S.wardrobe;
  if (isBase) W.edits[id] = item; else W.custom[id] = item;
  it(id).repair = F.rep;
  if (F.photo && F.photo !== PH[id]) { PH[id] = F.photo; savePhoto(id); }
  C.applyWardrobe(W);
  for (const k in S.days) if (k >= today()) regen(S.days[k]);
  save();
  toast(editId ? T('{0} updated.', name) : T('{0} added to your closet.', name));
  F = null; editId = null; location.hash = 'closet'; render();
}
function removeItem(id) {
  const W = S.wardrobe;
  if (W.custom[id]) { delete W.custom[id]; if (PH[id]) { delete PH[id]; savePhoto(id); } }
  else if (!W.removed.includes(id)) W.removed.push(id);
  C.applyWardrobe(W);
  for (const k in S.days) { const d = S.days[k]; for (const s in d.pins) if (d.pins[s] === id) delete d.pins[s]; if (k >= today()) regen(d); }
  save();
}

document.addEventListener('input', ev => {
  if (!F || !ev.target.id || !/^f[A-Z]/.test(ev.target.id)) return;
  const t = ev.target, v = t.value;
  const map = { fName: 'name', fTex: 'tex', fNote: 'note', fQty: 'qty' };
  if (map[t.id]) { F[map[t.id]] = v; return; }
  if (t.id === 'fL') { F.L = +v; $('fLv').textContent = shadeLbl(F.L); }
  if (t.id === 'fF') { F.f = +v; $('fFv').textContent = T(FORM_LBL[Math.round(F.f)]); }
  if (t.id === 'fW') { F.w = +v; $('fWv').textContent = T(WARM_LBL[Math.round(F.w)]); }
  if (t.id === 'fLike') { F.like = +v; $('fLikev').textContent = v; }
  if (t.id === 'fFit') { F.fit = +v; $('fFitv').textContent = v; }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'lang') { setLang(t.value); return; }
  if (t.id === 'tFrom' || t.id === 'tTo' || t.dataset.hr) { const d = day(curDate()); d[t.id === 'tFrom' || t.dataset.hr === 'from' ? 'from' : 'to'] = +t.value; if (d.to <= d.from) d.to = Math.min(27, d.from + 1); redo(d); save(); render(); return; }
  const D = t.dataset;
  if (D.sel) { t.checked ? sel.add(D.sel) : sel.delete(D.sel); $('washSel').disabled = !sel.size; return; }
  if (!F) return;
  if (t.id === 'fCat') { F.cat = t.value; const c = CATS[F.cat]; F.f = c.f; F.w = c.w; F.short = !!c.short; if (c.tier) F.tier = c.tier; else if (F.tier === 'vanttec') F.tier = 'normal'; renderAdd(); }
  if (t.id === 'fTier') F.tier = t.value;
  if (t.id === 'fOpen') { F.open = t.checked; $('fCatHint').textContent = catHint(); }
  if (t.id === 'fShort') F.short = t.checked;
  if (t.id === 'fRep') F.rep = t.checked;
  if (t.id === 'fPhoto' && t.files && t.files[0]) {
    readPhoto(t.files[0]).then(p => { F.photo = p.data; F.wide = p.wide; F.top = p.top; if (!F.touchedColor) { F.fam = p.fam; F.L = famL(p.fam); } renderAdd(); }, () => toast(T('Couldn’t read that photo. Try another one.')));
  }
});

// ---------- Actions ----------
function regen(d) { d.cur = null; }
function redo(d) { d.cur = null; d.lock = null; } // you changed something about that day
function wear() {
  const date = today(), d = day(date), o = outfitFor(date);
  if (!o) return;
  const full = { under: o.under || null, base: o.base, layer: o.layer, outer: o.outer, bottom: o.bottom, shoes: o.shoes, socks: o.socks || null, scarf: o.scarf };
  const prev = {};
  for (const id of Object.values(full)) if (id) prev[id] = S.items[id] ? clone(S.items[id]) : null;
  applyWear(S.items, full, date);
  const e = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, ts: Date.now(), mode: d.mode, from: d.from, to: d.to, place: d.place, weather: effWeather(date), dressUp: d.dressUp, sockPref: d.sockPref, underPref: d.underPref ?? null, o: full, fav: false, prev };
  LOG.push(e); d.done = true;
  save(); saveLog(e); render();
  const gone = [full.under, full.base, full.socks && BY[full.socks].g === 'sock' ? full.socks : null].filter(Boolean).map(id => nm(BY[id]));
  toast(T('Logged. To the laundry: {0}.', gone.join(', ')), T('Undo'), () => undo(e.id));
}
function undo(id) {
  const e = LOG.find(x => x.id === id); if (!e) return;
  for (const [k, v] of Object.entries(e.prev || {})) { if (v) S.items[k] = v; else delete S.items[k]; }
  LOG = LOG.filter(x => x.id !== id); dropLog(id);
  const d = day(e.date); if (!LOG.some(x => x.date === e.date)) d.done = false;
  save(); render();
}
// "Didn't wear it": a piece suggested just in case (a jacket for a short car ride) stops counting
// toward its wash and its rotation for that day; tapping again counts it back
const SKIPPABLE = ['outer', 'layer', 'scarf'];
const canSkip = e => C.diffDays(today(), e.date) <= 1;
function toggleWorn(e, id) {
  e.skip = e.skip || [];
  const s = it(id), x = BY[id], was = e.skip.includes(id);
  if (!was) {
    if (x && x.g) s.wears = Math.max(0, (s.wears || 0) - 1);
    s.total = Math.max(0, (s.total || 0) - 1);
    if (s.last === e.date) { const p = (e.prev || {})[id]; const other = LOG.filter(o => o !== e && o.date === e.date && Object.values(o.o).includes(id) && !(o.skip || []).includes(id)).length; if (!other) { if (p && p.last) s.last = p.last; else delete s.last; } }
    e.skip.push(id);
  } else {
    if (x && x.g) s.wears = (s.wears || 0) + 1;
    s.total = (s.total || 0) + 1;
    if (!s.last || s.last < e.date) s.last = e.date;
    e.skip = e.skip.filter(k => k !== id);
  }
  for (const k in S.days) if (k > e.date) regen(S.days[k]);
  save(); saveLog(e); render();
  toast(T(was ? '{0}: counted again.' : '{0}: not counted this time.', nm(x)));
}

function wash(ids) {
  for (const id of ids) { const s = it(id); s.basket = false; s.wears = 0; s.snooze = 0; s.dirty = 0; }
  for (const k in S.days) if (k >= today()) regen(S.days[k]);
}
const pref = v => v === 'on' ? true : v === 'off' ? false : null;

document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const D = b.dataset, date = curDate(), d = day(date);
  // Welcome screen
  if (D.setlang) { setLang(D.setlang); return; }
  if (D.start) { S.setup = true; S.wardrobe.base = D.start; C.applyWardrobe(S.wardrobe); save(); location.hash = D.start === 'none' ? 'add' : 'today'; render(); loadWx(true); return; }
  if (D.startLoc) { navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { S.loc = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'your location' }; saveLocal(); render(); }, () => toast(T('Couldn’t read your location here.'))) : toast(T('Your browser doesn’t share location.')); return; }
  // Outfit
  if (b.id === 'dToday' || b.id === 'dTomorrow') { view = b.id === 'dToday' ? 'today' : 'tomorrow'; if (location.hash && location.hash !== '#today') location.hash = 'today'; render(); return; }
  if (D.mode) { d.mode = D.mode; planDefaults(d); if (C.MODES[D.mode].dressUp) d.dressUp = true; redo(d); save(); render(); return; }
  if (D.place) { d.place = D.place; redo(d); save(); render(); return; }
  if (D.weather) { d.weather = D.weather; redo(d); save(); render(); return; }
  if (b.id === 'tDress' || D.dress) { d.dressUp = D.dress ? true : !d.dressUp; redo(d); save(); render(); return; }
  if (D.socks) { d.sockPref = pref(D.socks); save(); closeSheet(); render(); return; }
  if (D.under) { d.underPref = pref(D.under); redo(d); save(); closeSheet(); render(); return; }
  if (b.id === 'wear') { wear(); return; }
  if (b.id === 'shuffle') { if (d.cur) d.rej.push(d.cur.sig); d.shuf++; redo(d); save(); render(); return; }
  if (b.id === 'clearPins' || D.reset) { d.pins = {}; d.rej = []; redo(d); save(); render(); return; }
  if (D.again) { d.done = false; d.shuf++; redo(d); save(); render(); return; }
  if (D.go) { if (D.go === 'add') { F = newForm(); editId = null; } location.hash = D.go; return; }
  if (D.pick) { pickSheet(D.pick); return; }
  if (D.pin !== undefined && D.slot) { d.pins[D.slot] = D.pin || null; redo(d); if (curView() === 'calendar') { d.planned = true; save(); closeSheet(); render(); return; } save(); closeSheet(); if (location.hash && location.hash !== '#today') location.hash = 'today'; render(); return; }
  if (D.unpin) { delete d.pins[D.unpin]; redo(d); save(); closeSheet(); render(); return; }
  if (D.use) { view = 'today'; const t = day(today()); t.pins[D.slot] = D.use; t.done = false; redo(t); save(); closeSheet(); location.hash = 'today'; render(); return; }
  if (D.skip) {
    const id = D.skip, s = it(id), on = D.force ? D.force === 'on' : true;
    const was = s.unavail; s.unavail = on ? (D.force ? today() : date) : null;
    for (const k in d.pins) if (d.pins[k] === id) delete d.pins[k];
    regen(day(today())); redo(d); save(); closeSheet(); render();
    if (on) toast(T(s.unavail === today() ? '{0}: unavailable today. Found an alternative.' : '{0}: unavailable tomorrow. Found an alternative.', nm(BY[id])), T('Undo'), () => { s.unavail = was; redo(d); save(); render(); });
    return;
  }
  if (D.avail) { for (const x of C.ITEMS) { const s = S.items[x.id]; if (s && s.unavail === date) s.unavail = null; } redo(d); save(); render(); return; }
  // Closet and laundry
  if (D.basket) { const s = it(D.basket); s.basket = true; for (const k in S.days) if (k >= today()) regen(S.days[k]); save(); closeSheet(); render(); toast(T('{0} is in the laundry.', nm(BY[D.basket]))); return; }
  if (D.snooze) { const s = it(D.snooze); s.snooze = (s.snooze || 0) + 2; save(); render(); return; }
  if (D.clean) { wash([D.clean]); save(); closeSheet(); render(); return; }
  if (D.repair) { const x = BY[D.repair], s = it(D.repair); s.repair = !(s.repair ?? x.repair); for (const k in S.days) if (k >= today()) regen(S.days[k]); save(); itemSheet(D.repair); render(); return; }
  if (D.item) { itemSheet(D.item); return; }
  if (D.filt) { filt = +D.filt; renderCloset(); return; }
  if (b.id === 'washAll') { const ids = dirtyIds(); wash(ids); S.lastWash = today(); sel.clear(); save(); render(); toast(T('Done: {0} pieces are clean again.', ids.length)); return; }
  if (b.id === 'washSel') { wash([...sel]); S.lastWash = today(); sel.clear(); save(); render(); return; }
  // Editor
  if (D.edit) { startEdit(D.edit); return; }
  if (b.id === 'addNew') { F = newForm(); editId = null; location.hash = 'add'; render(); return; }
  if (D.restore) { S.wardrobe.removed = S.wardrobe.removed.filter(x => x !== D.restore); C.applyWardrobe(S.wardrobe); save(); toast(T('{0} is back in your closet.', nm(BY[D.restore]))); renderAdd(); return; }
  if (F && D.fam) { F.fam = D.fam; F.L = famL(D.fam); F.touchedColor = true; renderAdd(); return; }
  if (F && D.pal) { F.pal = F.pal.includes(D.pal) ? F.pal.filter(x => x !== D.pal) : F.pal.concat(D.pal).slice(-3); renderAdd(); return; }
  if (F && D.pat) { F.pat = D.pat; if (D.pat === 'plaid' && !F.pal.length) F.pal = [F.fam]; renderAdd(); return; }
  if (F && D.neck) { F.neck = D.neck; renderAdd(); return; }
  if (F && D.mat) { F.mat = D.mat; renderAdd(); return; }
  if (b.id === 'fSave') { saveForm(); return; }
  if (b.id === 'fCancel') { const wasEdit = editId; F = newForm(); editId = null; if (wasEdit) location.hash = 'closet'; render(); return; }
  if (b.id === 'fDel') { if (!confirmDelItem) { confirmDelItem = true; renderAdd(); return; } const n = nm(BY[editId]); removeItem(editId); toast(T('{0} removed. You can restore it from the Add tab.', n)); F = null; editId = null; confirmDelItem = false; location.hash = 'closet'; render(); return; }
  // History
  if (D.worn && D.entry) { const e = LOG.find(x => x.id === D.entry); if (e) toggleWorn(e, D.worn); return; }
  if (D.fav) { const e = LOG.find(x => x.id === D.fav); if (e) { e.fav = !e.fav; saveLog(e); render(); } return; }
  if (D.undo) { undo(D.undo); return; }
  if (D.del) { if (confirmDel === D.del) { LOG = LOG.filter(x => x.id !== D.del); dropLog(D.del); confirmDel = null; save(); } else confirmDel = D.del; renderHist(); return; }
  // Rules
  if (D.th) { const g = C.GROUPS[D.th]; S.th[D.th] = Math.max(1, Math.min(30, (S.th[D.th] || g.th) + +D.d)); save(); renderRules(); return; }
  if (b.id === 'sampleToggle') { S.wardrobe.base = sample() ? 'none' : 'sample'; C.applyWardrobe(S.wardrobe); for (const k in S.days) if (k >= today()) { S.days[k].pins = {}; regen(S.days[k]); } save(); render(); return; }
  if (b.id === 'ghGo') { const tk = $('ghTok').value.trim(); if (!tk) return; setSync(T('Connecting…')); ghConnect(tk).then(() => { $('ghTok').value = ''; setSync(T('Synced with GitHub')); toast(T('GitHub connected.')); render(); }, err => { gh = null; setSync(T('Saved on this device only')); toast(T('Couldn’t connect: check the token ({0}).', err.message)); }); return; }
  if (b.id === 'ghOff') { try { [GHT, GHG, 'eric-gh-token', 'eric-gh-gist'].forEach(k => localStorage.removeItem(k)); } catch (e) { } gh = null; renderRules(); setSync(T('Saved on this device only')); return; }
  if (b.id === 'myLoc') { navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { S.loc = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'your location' }; save(); loadWx(true); renderRules(); }, () => toast(T('Couldn’t read your location here.'))) : toast(T('Your browser doesn’t share location.')); return; }
  if (b.id === 'tecLoc') { S.loc = null; save(); loadWx(true); renderRules(); return; }
  if (b.id === 'impGo') { try { const dd = JSON.parse($('impTxt').value); if (!dd.S || !Array.isArray(dd.LOG)) throw 0; merge(dd, true); S.ts = Date.now(); save(); if (db) LOG.forEach(saveLog); $('impTxt').value = ''; toast(T('Backup imported.')); applyStatic(); render(); } catch (e) { toast(T('That text isn’t a valid backup.')); } return; }
  if (b.id === 'copyBk') { navigator.clipboard.writeText(JSON.stringify({ S, LOG })).then(() => toast(T('Backup copied.')), () => toast(T('Couldn’t copy.'))); return; }
  if (b.id === 'reset') { if (confirmReset) { LOG.forEach(e => dropLog(e.id)); const l = LANG; S = blank(); S.lang = l; LOG = []; C.applyWardrobe(S.wardrobe); confirmReset = false; save(); toast(T('Data erased.')); } else confirmReset = true; render(); return; }
});
$('q').addEventListener('input', renderCloset);

applyStatic();
route();
loadWx();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !(window.claude && window.claude.use)) navigator.serviceWorker.register('sw.js').catch(() => { });
setInterval(() => { if (document.hidden) return; const t = today(); if (t !== window.__lastDay) { window.__lastDay = t; render(); } }, 60000);
window.__lastDay = today();
}
