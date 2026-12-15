{
const C = window.Closet, BY = C.BY;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WIDE = new Set('b1,c2,c3,c4,c5,g1,j1,j2,j4,k1,k2,k4,k5,k6,v1,z1,z2,z3'.split(','));
const PHK = 'outfitcreator-photos';
let PH = {}; // photos added from the app: { id: dataURL }
try { PH = JSON.parse(localStorage.getItem(PHK)) || {}; } catch (e) { }
const swatch = id => { const x = BY[id]; const c = x ? (C.SWATCH[x.fam] || '#999') : '#999'; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 4"><rect width="3" height="4" fill="${c}"/></svg>`); };
const srcOf = id => PH[id] || (C.BASE.some(x => x.id === id) ? `i/${id}.jpg` : swatch(id));
const img = (id, cls = '') => `<img src="${esc(srcOf(id))}" alt="" loading="lazy" class="${WIDE.has(id) || (BY[id] && BY[id].wide) ? 'wide ' : ''}${cls}">`;
const today = () => C.ymd(new Date());
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = s => { const d = C.parse(s); return `${DOW[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}`; };
const SLOT = { outer: 'Jacket', layer: 'Layer', base: 'Base', bottom: 'Pants', shoes: 'Shoes', socks: 'Socks' };
const clone = o => JSON.parse(JSON.stringify(o));
const LS = 'outfitcreator-v1', LS_OLD = 'eric-outfits-v1';

// ---------- State ----------
const blank = () => ({ v: 3, ts: 0, items: {}, th: {}, days: {}, lastWash: null, delLog: [], wardrobe: { custom: {}, edits: {}, removed: [] } });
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
  if ((S.v || 1) < 3) {
    for (const k in S.days) { const d = migrateEntry(S.days[k]); if (!d.weather) d.weather = 'auto'; d.cur = null; }
    S.v = 3;
  }
  LOG.forEach(migrateEntry);
  if (!S.wardrobe) S.wardrobe = { custom: {}, edits: {}, removed: [] };
  C.applyWardrobe(S.wardrobe);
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
  timer = setTimeout(() => { const data = clone(S); chain = chain.then(() => db.doc(base + '/state').set(data)).then(() => setSync('Saved to your account'), () => setSync('Offline: saved on this device')).finally(() => { pend = 0; }); }, 600);
}
function saveLog(e) { saveLocal(); if (!db && gh && gh.gist) ghPush(); if (db) chain = chain.then(() => db.doc(base + '/lists/log/' + e.id).set(clone(e))).catch(() => setSync('Offline: saved on this device')); }
function dropLog(id) { S.delLog.push(id); saveLocal(); if (!db && gh && gh.gist) ghPush(); if (db) chain = chain.then(() => db.doc(base + '/lists/log/' + id).delete()).catch(() => { }); }

function savePhoto(id) {
  try { localStorage.setItem(PHK, JSON.stringify(PH)); } catch (e) { toast('This device is out of storage for photos.'); }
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
  saveLocal(); render();
}

// ---------- Sync outside Claude: a private GitHub Gist ----------
const GHT = 'outfitcreator-gh-token', GHG = 'outfitcreator-gh-gist', GDESC = 'OutfitCreator data';
let gh = null, ghT = null;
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
  const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  merge(JSON.parse(txt));
  const pf = g.files['photos.json'];
  if (pf) { try { const pt = pf.truncated ? await (await fetch(pf.raw_url)).text() : pf.content; PH = Object.assign(JSON.parse(pt), PH); localStorage.setItem(PHK, JSON.stringify(PH)); } catch (e) { } }
  render();
}
let ghPT = null;
function ghPushPhotos() {
  clearTimeout(ghPT);
  ghPT = setTimeout(() => ghFetch('/gists/' + gh.gist, { method: 'PATCH', body: JSON.stringify({ files: { 'photos.json': { content: JSON.stringify(PH) } } }) }).catch(() => setSync('Offline: photos saved on this device')), 1500);
}
function ghPush() {
  clearTimeout(ghT);
  ghT = setTimeout(() => ghFetch('/gists/' + gh.gist, { method: 'PATCH', body: JSON.stringify({ description: GDESC, files: { 'outfits.json': { content: JSON.stringify({ S, LOG }) } } }) }).then(() => setSync('Synced with GitHub'), () => setSync('Offline: saved on this device')), 1500);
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
async function loadWx(force) {
  const L = loc();
  if (!force && WX && WX.r && WX.lat === L.lat && WX.lon === L.lon && Date.now() - WX.fetched < 2 * 3600e3) return;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${L.lat}&longitude=${L.lon}&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation&timezone=auto&past_days=1&forecast_days=3`);
    if (!r.ok) throw 0;
    const j = await r.json();
    WX = { fetched: Date.now(), lat: L.lat, lon: L.lon, time: j.hourly.time, t: j.hourly.temperature_2m, a: j.hourly.apparent_temperature, p: j.hourly.precipitation_probability, r: j.hourly.precipitation };
    try { localStorage.setItem(WXK, JSON.stringify(WX)); } catch (e) { }
    wxFail = false;
  } catch (e) { wxFail = true; }
  render();
}
function wxFor(date) {
  if (!WX || !WX.time) return null;
  const hrs = [], prev = C.addDays(date, -1);
  let prevMm = 0; // rain from yesterday and from today before 6 am
  WX.time.forEach((t, i) => {
    const d = t.slice(0, 10), h = +t.slice(11, 13), r = (WX.r && WX.r[i]) || 0;
    if (d === prev || (d === date && h < 6)) prevMm += r;
    if (d === date && h >= 6 && h <= 22 && WX.a[i] != null) hrs.push({ h, t: WX.t[i], a: WX.a[i], p: WX.p[i] || 0, r });
  });
  return hrs.length >= 12 ? C.wxSummary(hrs, prevMm) : null;
}
function effWeather(date) { const d = day(date); if (d.weather !== 'auto') return d.weather; const w = wxFor(date); return w ? w.weather : guessWeather(); }

(async () => {
  const t = setTimeout(() => setSync('Saved on this device only'), 10000);
  try {
    const cl = window.claude;
    if (!cl || !cl.use) throw 0;
    const [d, u] = await Promise.all([cl.use('db'), cl.use('user')]);
    if (!d || !u) throw 0;
    const id = await u.id();
    if (!id) throw 0;
    db = d; base = 'data/users/' + id;
    await pull();
    clearTimeout(t); setSync('Saved to your account');
  } catch (e) {
    clearTimeout(t);
    if (gh && gh.gist) { setSync('Syncing…'); ghPull().then(() => setSync('Synced with GitHub'), () => setSync('Offline: saved on this device')); }
    else setSync('Saved on this device only');
  }
})();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (db && !pend) pull().catch(() => { });
  else if (!db && gh && gh.gist) ghPull().catch(() => { });
  loadWx(); render();
});

// ---------- Days ----------
let view = 'today';
const curDate = () => view === 'today' ? today() : C.addDays(today(), 1);
function guessWeather() {
  const ks = Object.keys(S.days).sort().reverse().filter(k => S.days[k].weather && S.days[k].weather !== 'auto');
  if (ks.length) return S.days[ks[0]].weather;
  const m = new Date().getMonth();
  return m === 11 || m <= 1 ? 'cool' : (m >= 5 && m <= 8 ? 'hot' : 'mild');
}
function day(date) {
  if (!S.days[date]) {
    const dw = C.parse(date).getDay();
    S.days[date] = { mode: dw >= 1 && dw <= 5 ? 'school' : 'hangout', weather: 'auto', dressUp: false, sockPref: null, pins: {}, rej: [], cur: null, key: '', shuf: 0, done: false };
  }
  return S.days[date];
}
(function prune() { const lim = C.addDays(today(), -10); for (const k in S.days) if (k < lim) delete S.days[k]; })();

function applyWear(items, o, date) {
  for (const id of [o.base, o.layer, o.outer, o.bottom, o.shoes, o.socks, o.scarf]) {
    if (!id) continue;
    const x = BY[id]; if (!x) continue;
    const s = items[id] = items[id] || {};
    s.total = (s.total || 0) + 1; s.last = date;
    if (!x.g) continue;
    s.wears = (s.wears || 0) + 1;
    if (x.g === 'top' || x.g === 'sock') s.basket = true;
  }
  return items;
}
function ctxFor(date) {
  const d = day(date);
  let items = S.items, log = LOG;
  if (date !== today()) {
    const t = day(today());
    if (!LOG.some(e => e.date === today()) && t.cur) { items = applyWear(clone(S.items), C.finish(t.cur, ctxFor(today())), today()); log = LOG.concat([{ date: today(), o: t.cur }]); }
  }
  return { date, mode: d.mode, weather: effWeather(date), wx: wxFor(date), dressUp: d.dressUp, sockPref: d.sockPref, pins: d.pins, rej: d.rej, items, log, th: S.th };
}
const keyOf = (d, date) => { const w = wxFor(date); return [d.mode, effWeather(date), d.dressUp ? 1 : 0, w && w.swing ? 1 : 0, w && (w.wet || w.puddles) ? 1 : 0, JSON.stringify(d.pins)].join('|'); };
let lastGen = null;
function outfitFor(date) {
  const d = day(date), ctx = ctxFor(date);
  const ok = d.cur && d.key === keyOf(d, date) && ['base', 'layer', 'outer', 'bottom', 'shoes'].every(k => !d.cur[k] || !C.blocked(d.cur[k], ctx)) && ('bottom' in d.pins || !C.soft(d.cur.bottom, 'bottom', ctx));
  if (!ok) {
    lastGen = C.generate(ctx);
    const o = C.pick(lastGen.list, date + keyOf(d, date) + d.shuf);
    d.cur = o ? { base: o.base, layer: o.layer, outer: o.outer, bottom: o.bottom, shoes: o.shoes, sig: o.sig } : null;
    d.key = keyOf(d, date); saveLocal();
  }
  return d.cur ? C.finish(d.cur, ctx) : null;
}

// ---------- Render: header ----------
function renderHeader() {
  const date = curDate(), d = day(date);
  $('ttl').textContent = view === 'today' ? 'Today’s outfit' : 'Tomorrow’s outfit';
  $('dateline').textContent = fmt(date) + (view === 'tomorrow' ? ' · planning ahead' : '');
  $('dToday').setAttribute('aria-pressed', view === 'today'); $('dTomorrow').setAttribute('aria-pressed', view === 'tomorrow');
  $('modes').innerHTML = Object.entries(C.MODES).map(([k, m]) => `<button data-mode="${k}" aria-pressed="${d.mode === k}">${esc(m.n)}</button>`).join('');
  const w = wxFor(date), eff = effWeather(date), auto = d.weather === 'auto';
  $('weathers').innerHTML = (w ? `<button data-weather="auto" aria-pressed="${auto}">Auto · ${w.cold}° to ${w.peak}°</button>` : '') + Object.entries(C.WEATHER).map(([k, m]) => `<button data-weather="${k}" aria-pressed="${(!auto || !w) && eff === k}">${esc(m.n)}</button>`).join('');
  $('tDress').setAttribute('aria-pressed', d.dressUp);
}

// ---------- Render: alerts ----------
function renderAlerts() {
  const date = curDate(), d = day(date), ctx = ctxFor(date), out = [];
  if (view === 'today') {
    for (const x of C.ITEMS) {
      if (!x.g || x.g === 'top' || x.g === 'sock') continue;
      const s = S.items[x.id] || {};
      if (s.basket || !s.wears) continue;
      const th = C.thOf(x, ctx) + (s.snooze || 0);
      if (s.wears >= th) {
        const what = x.cat === 'Pants' ? 'Time to wash them' : 'Time to put it in the laundry';
        out.push(`<div class="al w"><p><b>${esc(x.n)}</b>: worn ${s.wears} times since the last wash. ${what}.</p><div class="row"><button data-basket="${x.id}">To the laundry</button><button data-snooze="${x.id}">2 more wears</button></div></div>`);
      }
    }
    const clean = C.ITEMS.filter(x => x.r.includes('base') && x.tier === 'normal' && !C.blocked(x.id, ctx)).length;
    if (clean <= 3) out.push(`<div class="al w"><p>Only <b>${clean}</b> clean tees or shirts left. Laundry day is coming.</p><button data-go="laundry">Go to laundry</button></div>`);
    if (!d.dressUp && d.mode === 'school') {
      const lastB = [...LOG].reverse().find(e => ['base', 'layer', 'outer'].some(k => e.o[k] && BY[e.o[k]].tier === 'nice'));
      const since = lastB ? C.diffDays(date, lastB.date) : (LOG.length >= 5 ? 99 : 0);
      if (since >= 10) out.push(`<div class="al"><p>${since === 99 ? 'You haven’t worn your nicer clothes yet.' : `It’s been ${since} days since you wore your nicer clothes.`} If you wait for the perfect occasion, it never comes.</p><button data-dress="1">Dress up today</button></div>`);
    }
    if (d.dressUp && d.mode === 'school') {
      const n = LOG.filter(e => C.diffDays(date, e.date) <= 7 && C.diffDays(date, e.date) > 0 && ['base', 'layer', 'outer'].some(k => e.o[k] && BY[e.o[k]].tier === 'nice')).length;
      if (n >= 2) out.push(`<div class="al"><p>You’ve already dressed up ${n} times this week. Save the nicer pieces a bit so they stand out when something special comes up.</p></div>`);
    }
  }
  const un = C.ITEMS.filter(x => (S.items[x.id] || {}).unavail === date);
  if (un.length) out.push(`<div class="al"><p>Unavailable ${view === 'today' ? 'today' : 'tomorrow'}: ${un.map(x => esc(x.n)).join(', ')}.</p><button data-avail="1">They’re available again</button></div>`);
  $('alerts').innerHTML = out.join('');
}

// ---------- Render: weather ----------
function renderWx() {
  const date = curDate(), w = wxFor(date), d = day(date);
  if (!w) { $('wx').innerHTML = wxFail && !WX ? '<p class="muted wxn">Pick the weather by hand here. The version installed on your phone (GitHub Pages) connects to the forecast automatically.</p>' : ''; return; }
  const lo = Math.min(...w.hrs.map(x => x.a)), hi = Math.max(...w.hrs.map(x => x.a)), span = Math.max(hi - lo, 1);
  const wetTip = w.wet ? ' Rain expected: boots, no white sneakers.' : w.puddles ? ` It rained yesterday (${w.prevMm} mm): watch out for puddles.` : '';
  const tip = w.swing ? `Starts at ${w.cold}° and reaches ${w.peak}°: layers you can take off and carry easily.` : w.weather === 'cold' ? 'Cold most of the day: wear a real jacket.' : w.weather === 'hot' ? 'Hot all day: no layers.' : 'Steady temperature throughout the day.';
  $('wx').innerHTML = `<div class="wxc"><div class="wxs"><div><span>6 to 9 am</span><b>${w.morning}°</b></div><div><span>Afternoon</span><b>${w.peak}°</b></div><div><span>Night</span><b>${w.night}°</b></div><div><span>Rain today</span><b>${w.rain}%</b></div>${w.prevMm ? `<div><span>Rain yesterday</span><b>${w.prevMm} mm</b></div>` : ''}</div>
    <div class="wxb" aria-hidden="true">${w.hrs.map(x => `<i style="height:${18 + (x.a - lo) / span * 82}%" title="${x.h}:00 · ${Math.round(x.a)}°"></i>`).join('')}</div><div class="wxl"><span>6 am</span><span>2 pm</span><span>10 pm</span></div>
    <p>${esc(tip + wetTip)} <span class="muted">Feels-like temperature at ${esc(loc().name)}.${d.weather !== 'auto' ? ' You set the weather manually.' : ''}</span></p></div>`;
}

// ---------- Render: outfit ----------
function tile(slot, id, pinned, why, ro) {
  if (!id || !BY[id]) return '';
  const x = BY[id];
  const ac = ro ? '' : `<button data-pick="${slot}">Swap</button><button data-skip="${id}">Not ${view === 'today' ? 'today' : 'tomorrow'}</button>`;
  return `<div class="tile"><div class="ph">${img(id)}${pinned ? '<span class="pin">Pinned</span>' : ''}</div><div class="tx"><div class="sl">${esc(SLOT[slot])}${why ? ' · ' + esc(why) : ''}</div><div class="nm">${esc(x.n)}</div></div><div class="ac">${ac}</div></div>`;
}
function renderOutfit() {
  const date = curDate(), d = day(date), ctx = ctxFor(date);
  const todays = LOG.filter(e => e.date === date);
  if (view === 'today' && d.done && todays.length) {
    const e = todays[todays.length - 1];
    $('outfit').innerHTML = `<span class="done">Logged ✓</span>${boardHTML(e.o, {}, e.mode, true)}<div class="bar"><button class="heart" data-fav="${e.id}" aria-pressed="${!!e.fav}">${e.fav ? 'Loved it' : 'Love this one'}</button><button data-undo="${e.id}">Undo log</button><button data-again="1">Another outfit for today</button></div><p class="muted">"Another outfit for today" is for when you change later, like going out at night: whatever you already wore today stays out.</p>`;
    return;
  }
  const o = outfitFor(date);
  if (!o) {
    const C2 = lastGen ? lastGen.cands : {};
    const miss = Object.entries({ base: 'clean tees or shirts', bottom: 'available pants', shoes: 'available shoes' }).filter(([k]) => C2[k] && !C2[k].length).map(([, v]) => v);
    $('outfit').innerHTML = `<div class="empty"><h3>No outfit fits all the rules</h3><p>${miss.length ? 'Missing ' + esc(miss.join(' and ')) + '. ' : ''}${d.rej.length ? 'You also skipped ' + d.rej.length + ' options. ' : ''}Try doing laundry, removing pins or changing the weather.</p><div class="row"><button data-reset="1">Clear pins and skips</button><button data-go="laundry">Go to laundry</button></div></div>`;
    return;
  }
  const why = C.explain(o, ctx);
  $('outfit').innerHTML = boardHTML(o, d.pins, d.mode) +
    `<ul class="why">${why.map(w => `<li>${esc(w)}</li>`).join('')}${o.sockWhy ? `<li>${esc(o.sockWhy)}</li>` : ''}${o.scarfWhy ? `<li>${esc(o.scarfWhy)}</li>` : ''}</ul>
    <div class="bar">${view === 'today' ? '<button class="pri" id="wear">I’m wearing it</button>' : ''}<button id="shuffle">Shuffle</button>${Object.keys(d.pins).length || d.rej.length ? '<button id="clearPins" class="ghost">Clear pins and skips</button>' : ''}</div>
    ${view === 'tomorrow' ? '<p class="muted">This plan assumes you wear today’s outfit today. Confirm it tomorrow with "I’m wearing it".</p>' : ''}`;
}
function boardHTML(o, pins, mode, ro) {
  const p = pins || {};
  const none = (slot, t) => `<div class="tile none"><div class="ph">${t}</div><div class="tx"><div class="sl">${SLOT[slot]}</div></div><div class="ac"><button data-pick="${slot}">Add</button></div></div>`;
  let h = '<div class="board">';
  h += o.outer ? tile('outer', o.outer, 'outer' in p, '', ro) : '';
  h += o.layer ? tile('layer', o.layer, 'layer' in p, BY[o.layer].lt === 'open' ? 'worn open' : '', ro) : '';
  h += tile('base', o.base, 'base' in p, o.layer && BY[o.layer].lt === 'mock' ? 'underneath' : '', ro);
  h += tile('bottom', o.bottom, 'bottom' in p, '', ro);
  h += tile('shoes', o.shoes, 'shoes' in p, '', ro);
  if (!ro && !o.layer && !o.outer && effWeather(curDate()) !== 'hot') h += none('layer', 'No layer on top');
  h += '</div><div class="accs">';
  let acc = [['w1', 'Watch'], ['b1', 'Belt'], ['g1', 'Glasses']];
  if (o.scarf) acc.push(['f1', 'Scarf']);
  if (mode === 'school') acc.push(['m1', 'Backpack'], ['m2', 'Bottle']);
  acc = acc.filter(([id]) => BY[id]);
  if (!o.socks || !BY[o.socks]) return h + acc.map(([id, n]) => `<span class="acc">${img(id)}${esc(n)}</span>`).join('') + '</div>';
  h += (ro ? `<span class="acc">${img(o.socks)}${esc(BY[o.socks].n)}</span>` : `<button class="acc" data-pick="socks">${img(o.socks)}${esc(BY[o.socks].n)}</button>`) + acc.map(([id, n]) => `<span class="acc">${img(id)}${esc(n)}</span>`).join('');
  return h + '</div>';
}

// ---------- Render: closet ----------
const FILT = [['All', null], ['Tees', ['Tee']], ['Shirts', ['Shirt']], ['Sweaters', ['Sweater', 'Shirt jacket']], ['Hoodies', ['Hoodie']], ['Jackets', ['Jacket', 'Light jacket', 'Coat']], ['Pants', ['Pants']], ['Shoes', ['Shoes']], ['Socks', ['Socks']], ['Accessories', ['Accessory', 'School gear']], ['VantTec', ['VantTec']]];
let filt = 0;
function status(x) {
  const s = S.items[x.id] || {}, ctx = ctxFor(today());
  if (s.basket) return ['In the laundry', 'bad'];
  if (s.repair ?? x.repair) return ['Needs repair', 'bad'];
  if (s.unavail === today()) return ['Unavailable today', 'bad'];
  if (x.g && x.g !== 'top' && x.g !== 'sock' && (s.wears || 0) >= C.thOf(x, ctx) + (s.snooze || 0)) return ['Needs a wash', 'bad'];
  if (x.tier === 'nice') return ['Dress-up', 'ok'];
  if (x.tier === 'manual') return ['Manual pick only', ''];
  return ['Ready', 'ok'];
}
function renderCloset() {
  $('filt').innerHTML = FILT.map(([n], i) => `<button data-filt="${i}" aria-pressed="${i === filt}">${n}</button>`).join('');
  const q = $('q').value.trim().toLowerCase(), cats = FILT[filt][1];
  const list = C.ITEMS.filter(x => (!cats || cats.includes(x.cat)) && (!q || (x.n + ' ' + (C.COLOR[x.fam] || '') + ' ' + x.cat).toLowerCase().includes(q)));
  const ctx = ctxFor(today());
  $('grid').innerHTML = list.map(x => {
    const [t, c] = status(x), s = S.items[x.id] || {};
    const multi = x.g && x.g !== 'top' && x.g !== 'sock';
    const th = multi ? C.thOf(x, ctx) + (s.snooze || 0) : 0, w = s.wears || 0;
    return `<button class="card" data-item="${x.id}"><div class="ph">${img(x.id)}</div><div class="tx"><div class="nm">${esc(x.n)}</div><span class="pill ${c}">${esc(t)}</span>${multi ? `<div class="meter${w >= th ? ' full' : ''}" title="${w} of ${th} wears"><i style="width:${Math.min(100, w / th * 100)}%"></i></div>` : ''}</div></button>`;
  }).join('');
  const n = C.ITEMS.filter(x => !['acc', 'school'].includes(x.r[0])).length;
  $('closetSub').textContent = `${n} pieces and ${C.ITEMS.length - n} accessories. Tap one to see details, edit it, send it to the laundry or mark it for repair.`;
}

// ---------- Render: laundry ----------
let sel = new Set();
function renderLaundry() {
  const ctx = ctxFor(today());
  const bk = C.ITEMS.filter(x => (S.items[x.id] || {}).basket);
  const clean = C.ITEMS.filter(x => x.r.includes('base') && x.tier === 'normal' && !C.blocked(x.id, ctx)).length;
  $('laundryStats').innerHTML = `<div><span>In the laundry</span><b class="big">${bk.length}</b></div><div><span>Clean tees and shirts</span><b class="big">${clean}</b></div><div><span>Last laundry day</span><b class="big" style="font-size:24px">${S.lastWash ? esc(fmt(S.lastWash)) : '—'}</b></div>`;
  sel = new Set([...sel].filter(id => bk.some(x => x.id === id)));
  $('washSel').disabled = !sel.size; $('washAll').disabled = !bk.length;
  $('basket').innerHTML = bk.length ? bk.map(x => `<label class="li"><input type="checkbox" data-sel="${x.id}" ${sel.has(x.id) ? 'checked' : ''}>${img(x.id)}<span class="grow">${esc(x.n)}<br><small class="muted">${esc(x.cat)}</small></span></label>`).join('') : '<p class="muted">The laundry basket is empty.</p>';
  const fl = C.ITEMS.filter(x => x.g && x.g !== 'top' && x.g !== 'sock' && !(S.items[x.id] || {}).basket && (S.items[x.id] || {}).wears);
  $('filling').innerHTML = fl.length ? fl.map(x => { const s = S.items[x.id], th = C.thOf(x, ctx) + (s.snooze || 0); return `<div class="li">${img(x.id)}<span class="grow">${esc(x.n)}<div class="meter${s.wears >= th ? ' full' : ''}"><i style="width:${Math.min(100, s.wears / th * 100)}%"></i></div><small class="muted">${s.wears} of ${th} wears</small></span><button data-basket="${x.id}">To the laundry</button><button data-clean="${x.id}">Washed</button></div>`; }).join('') : '<p class="muted">Nothing yet.</p>';
}

// ---------- Render: history ----------
let confirmDel = null;
function renderHist() {
  if (!LOG.length) { $('hist').innerHTML = '<div class="empty"><h3>No outfits logged yet</h3><p>Every time you tap "I’m wearing it", the outfit shows up here with its date.</p></div>'; $('usage').innerHTML = ''; return; }
  $('hist').innerHTML = [...LOG].reverse().slice(0, 60).map(e => {
    const ids = ['outer', 'layer', 'base', 'bottom', 'shoes'].map(k => e.o[k]).filter(id => id && BY[id]);
    const canUndo = e.date === today();
    return `<div class="ent"><div class="hd"><b>${esc(fmt(e.date))}</b><span class="muted">${esc(C.MODES[e.mode] ? C.MODES[e.mode].n : '')} · ${esc(C.WEATHER[e.weather] ? C.WEATHER[e.weather].n : 'Auto')}</span></div><div class="thumbs">${ids.map(id => img(id)).join('')}</div><div class="nm">${ids.map(id => esc(BY[id].n)).join(' · ')}</div><div class="row"><button class="heart" data-fav="${e.id}" aria-pressed="${!!e.fav}">Loved it</button>${canUndo ? `<button data-undo="${e.id}">Undo</button>` : `<button data-del="${e.id}">${confirmDel === e.id ? 'Tap again to delete' : 'Delete'}</button>`}</div></div>`;
  }).join('');
  const cnt = C.ITEMS.filter(x => !['acc', 'school', 'socks', 'scarf'].includes(x.r[0])).map(x => [x, (S.items[x.id] || {}).total || 0]).sort((a, b) => b[1] - a[1]);
  const max = cnt[0][1] || 1, first = LOG[0].date;
  const forgot = cnt.filter(([x]) => { const s = S.items[x.id] || {}; return x.tier === 'normal' && !(s.repair ?? x.repair) && C.diffDays(today(), s.last || first) >= 21; }).map(([x]) => x.n);
  $('usage').innerHTML = `<h3>What you wear most</h3><div class="bars">${cnt.filter(c => c[1]).slice(0, 8).map(([x, n]) => `<div class="b"><span>${esc(x.n)}</span><i style="width:${n / max * 100}%"></i><span>${n}</span></div>`).join('')}</div>${forgot.length ? `<div class="sec"><h3>Not worn in 3+ weeks</h3><p class="muted">${esc(forgot.join(' · '))}</p></div>` : ''}`;
}

// ---------- Render: rules ----------
let confirmReset = false;
function renderRules() {
  $('ths').innerHTML = Object.entries(C.GROUPS).filter(([k]) => k !== 'top' && k !== 'sock').map(([k, g]) => { const v = S.th[k] || g.th; return `<div class="th"><span>${esc(g.n)}</span><span class="step"><button data-th="${k}" data-d="-1" aria-label="Fewer">−</button><b>${v}</b><button data-th="${k}" data-d="1" aria-label="More">+</button></span></div>`; }).join('');
  $('reset').textContent = confirmReset ? 'Tap again to erase everything' : 'Erase everything and start over';
  $('dataNote').textContent = db ? 'Your data is saved to your Claude account, so it’s the same on your phone and computer inside Claude.' : gh && gh.gist ? 'Your data is saved on this device and synced to a private Gist on your GitHub.' : 'Your data is saved on this device only. Connect GitHub below to keep it in sync between your phone and computer.';
  $('locName').textContent = loc().name + ` (${loc().lat.toFixed(3)}, ${loc().lon.toFixed(3)})`;
  $('ghBox').hidden = !!db;
  $('ghState').textContent = gh && gh.gist ? 'Connected. Every change is saved to your private Gist.' : 'Not connected.';
  $('ghOff').hidden = !(gh && gh.gist);
}

// ---------- Navigation ----------
const VIEWS = ['today', 'closet', 'add', 'laundry', 'history', 'rules'];
const curView = () => VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today';
function route() { const v = curView(); VIEWS.forEach(k => { $('v-' + k).hidden = k !== v; }); document.querySelectorAll('nav a').forEach(a => a.setAttribute('aria-current', a.dataset.v === v ? 'page' : 'false')); render(); }
function render() {
  const v = curView();
  renderHeader();
  document.querySelector('header .ctl').hidden = v !== 'today'; document.querySelector('header .top .row').hidden = v !== 'today';
  if (v !== 'today') { $('ttl').textContent = 'My closet'; $('dateline').textContent = fmt(today()); }
  if (v === 'today') { renderOutfit(); renderAlerts(); renderWx(); }
  if (v === 'closet') renderCloset();
  if (v === 'laundry') renderLaundry();
  if (v === 'history') renderHist();
  if (v === 'rules') renderRules();
  if (v === 'add') renderAdd();
}
addEventListener('hashchange', route);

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

function itemSheet(id) {
  const x = BY[id], s = S.items[id] || {}, [t] = status(x);
  const rep = s.repair ?? x.repair;
  const multi = x.g && x.g !== 'top' && x.g !== 'sock';
  const ctx = ctxFor(today());
  const dl = [['Category', x.cat], ['Color', C.COLOR[x.fam] + (x.pal ? ' (plaid: ' + x.pal.map(p => C.COLOR[p]).join(', ') + ')' : '')], ['Texture', x.tex || '—'], ['How much you like it', x.like + '/10'], ['Fit', x.fit + '/10'], ['Status', t]];
  if (multi) dl.push(['Since last wash', `${s.wears || 0} of ${C.thOf(x, ctx) + (s.snooze || 0)} wears`]);
  dl.push(['Times worn', String(s.total || 0)], ['Last worn', s.last ? fmt(s.last) : 'Not yet']);
  const roles = x.r.filter(r => SLOT[r] && r !== 'socks');
  const useBtns = roles.map(r => `<button data-use="${id}" data-slot="${r}">${roles.length > 1 ? (r === 'base' ? 'Wear it today, buttoned' : 'Wear it today, open') : 'Wear it today'}</button>`).join('');
  const wearable = !['acc', 'school'].includes(x.r[0]);
  openSheet(x.n, `<div class="det">${img(id)}<div><dl>${dl.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${x.note ? `<p class="muted">${esc(x.note)}</p>` : ''}</div></div>
    ${wearable ? `<div class="row" style="margin-top:16px">${s.basket ? `<button data-clean="${id}">It’s clean</button>` : (x.g ? `<button data-basket="${id}">To the laundry</button>` : '')}${multi && !s.basket && s.wears ? `<button data-clean="${id}">Washed (reset)</button>` : ''}<button data-skip="${id}" data-force="${s.unavail === today() ? 'off' : 'on'}">${s.unavail === today() ? 'Available again' : 'Unavailable today'}</button><button data-repair="${id}">${rep ? 'It’s repaired' : 'Needs repair'}</button>${!s.basket && !rep ? useBtns : ''}${EDITABLE(x) ? `<button data-edit="${id}">Edit</button>` : ''}</div>` : ''}`);
}

function pickSheet(slot) {
  const date = curDate(), d = day(date), ctx = ctxFor(date);
  if (slot === 'socks') {
    const opts = ['x3', 'x4', 'x1', 'x2'].map(id => { const b = C.blocked(id, ctx); return `<button ${b ? 'disabled' : ''} data-sockinfo="${id}">${img(id)}<span>${esc(BY[id].n)}<small>${esc(b || BY[id].note || '')}</small></span></button>`; }).join('');
    const c = d.sockPref === true ? 'on' : d.sockPref === false ? 'off' : 'auto';
    openSheet('Socks', `<p class="muted">On auto, the app picks the brown or cream socks when they’re worth it: dates, events, "Dress up", sharp hangout outfits, or when they match perfectly and you haven’t worn them in a while.</p><div class="row" role="group" aria-label="Special socks" style="margin-bottom:14px"><button data-socks="auto" aria-pressed="${c === 'auto'}">Auto</button><button data-socks="on" aria-pressed="${c === 'on'}">Match them today</button><button data-socks="off" aria-pressed="${c === 'off'}">Not today</button></div><div class="pick">${opts}</div>`);
    return;
  }
  const pins = Object.assign({}, d.pins); delete pins[slot];
  const g = C.generate(Object.assign({}, ctx, { pins }));
  const best = g.bestBy[slot];
  const all = C.ITEMS.filter(x => x.r.includes(slot));
  const rows = all.map(x => ({ x, b: C.blocked(x.id, ctx), s: C.soft(x.id, slot, ctx), v: best[x.id] }));
  const rec = rows.filter(r => !r.b && r.v !== undefined).sort((a, b) => b.v - a.v);
  rec.forEach((r, i) => { r.lab = i < 3 ? 'One of today’s best matches' : 'Also works'; });
  const other = rows.filter(r => !r.b && r.v === undefined);
  const no = rows.filter(r => r.b);
  const btn = (r, dis) => `<button ${dis ? 'disabled' : ''} data-pin="${r.x.id}" data-slot="${slot}">${img(r.x.id)}<span>${esc(r.x.n)}<small>${esc(r.b || r.s || (r.v !== undefined ? r.lab : 'Doesn’t make a valid outfit with your pins'))}</small></span></button>`;
  const noneBtn = slot === 'layer' || slot === 'outer' ? `<button data-pin="" data-slot="${slot}"><span>${slot === 'layer' ? 'No layer' : 'No jacket'}<small>Remove this piece from the outfit</small></span></button>` : '';
  const un = slot in d.pins ? `<div class="row" style="margin-bottom:12px"><button data-unpin="${slot}">Unpin and let the app choose</button></div>` : '';
  openSheet('Choose ' + SLOT[slot].toLowerCase(), `${un}<div class="pick">${noneBtn}${rec.map(r => btn(r)).join('')}</div>${other.length ? `<h3 class="sec" style="font-size:18px;margin-bottom:8px">You can also pick these by hand</h3><div class="pick">${other.map(r => btn(r)).join('')}</div>` : ''}${no.length ? `<h3 class="sec" style="font-size:18px;margin-bottom:8px">Unavailable</h3><div class="pick">${no.map(r => btn(r, true)).join('')}</div>` : ''}`);
}

// ---------- Wardrobe editor (Add tab) ----------
// Each category fills in the technical fields so you only answer simple questions
const CATS = {
  'Tee': { r: () => ['base'], g: () => 'top', f: 2, w: 0 },
  'Shirt': { r: F => F.open ? ['base', 'layer'] : ['base'], lt: F => F.open ? 'open' : undefined, g: () => 'top', f: 2.8, w: 0.8, open: true },
  'Shirt jacket': { r: () => ['layer'], lt: () => 'open', g: () => 'ovs', f: 2.6, w: 1.2, warm: true },
  'Sweater': { r: () => ['layer'], lt: F => F.neck, g: F => F.neck === 'mock' ? 'mock' : F.mat === 'knit' ? 'knit' : 'sweat', f: 2.6, w: 2, neck: true, warm: true },
  'Hoodie': { r: () => ['layer'], lt: () => 'hood', g: () => 'hoodie', f: 1.4, w: 2, warm: true },
  'Jacket': { r: () => ['outer'], g: () => 'coat', f: 2.2, w: 2.5, warm: true },
  'Light jacket': { r: () => ['outer'], g: () => 'light', f: 2.5, w: 1, warm: true },
  'Coat': { r: () => ['outer'], g: () => 'coat', f: 4.5, w: 2.5, warm: true },
  'Pants': { r: () => ['bottom'], g: F => F.fam === 'denimD' ? 'jeans' : F.L >= 60 ? 'jeansL' : 'pants', f: 2.4, w: 0 },
  'Shoes': { r: () => ['shoes'], g: () => undefined, f: 2.5, w: 0 },
  'Socks': { r: () => ['socks'], g: F => F.tier === 'nice' ? 'sock' : undefined, f: 2, w: 0 },
  'VantTec': { r: () => ['base'], g: () => 'top', f: 2.6, w: 0, tier: 'vanttec' },
};
CATS.Shirt.warm = true;
const EDITABLE = x => !!CATS[x.cat];
const PATS = [['solid', 'Solid'], ['plaid', 'Plaid'], ['logo', 'Small logo'], ['graphic', 'Big graphic'], ['cable', 'Textured knit']];
const TIERS = [['normal', 'Everyday'], ['nice', 'Only when dressing up'], ['vanttec', 'VantTec events only'], ['tactical', 'Tactical mode only'], ['manual', 'Never suggest (pick by hand)']];
const FORM_LBL = ['', 'Very casual', 'Casual', 'Smart casual', 'Dressy', 'Formal'];
const WARM_LBL = ['None', 'Light', 'Medium', 'Warm'];
// How each color actually looks in photos taken indoors (averaged from the original wardrobe photos)
const DETECT = { olive: '#65624b', cream: '#c1baac', khaki: '#847b6a', brown: '#513d36', brick: '#782c32', burgundy: '#4c1219', navy: '#171825', black: '#202020', white: '#b3b4b8', charcoal: '#4e4b47', camel: '#b08353', sage: '#606a5c', plum: '#462424', gray: '#797570', red: '#cf0116', green: '#26402d', silver: '#959289', denimL: '#8f918d', denimD: '#5a6068', ecru: '#90918c' };
// Typical shade of a color family, taken from your clothes when possible
const famL = f => { const xs = C.BASE.filter(x => x.fam === f && x.L != null); return xs.length ? Math.round(xs.reduce((t, x) => t + x.L, 0) / xs.length) : hexL(C.SWATCH[f]); };
const hexL = h => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) / 2.55); };
let F = null, editId = null, confirmDelItem = false;

function newForm(cat = 'Tee') { const c = CATS[cat]; return { cat, name: '', photo: null, top: null, wide: false, fam: 'black', L: 10, pat: 'solid', pal: [], tex: '', f: c.f, w: c.w, like: 9, fit: 9, tier: c.tier || 'normal', note: '', rep: false, open: true, neck: 'crew', mat: 'fleece', touchedColor: false }; }
function formFrom(x) {
  return { cat: x.cat, name: x.n, photo: PH[x.id] || null, wide: !!(x.wide || WIDE.has(x.id)), fam: x.fam, L: x.L ?? 50, pat: x.pat === 'knit' ? 'cable' : (x.pat || 'solid'), pal: (x.pal || []).slice(), tex: x.tex || '', f: x.f, w: x.w || 0, like: x.like, fit: x.fit, tier: x.tier, note: x.note || '', rep: !!((S.items[x.id] || {}).repair ?? x.repair), open: x.r.includes('layer'), neck: ['crew', 'zip', 'mock'].includes(x.lt) ? x.lt : 'crew', mat: x.g === 'knit' || x.g === 'mock' ? 'knit' : 'fleece', touchedColor: true };
}
function startEdit(id) { editId = id; F = formFrom(BY[id]); confirmDelItem = false; closeSheet(); location.hash = 'add'; render(); }

function renderAdd() {
  if (!F) { F = newForm(); editId = null; }
  const c = CATS[F.cat];
  const chips = (sel, attr, multi, keys) => (keys || Object.keys(C.COLOR)).map(k => `<button type="button" class="sw" data-${attr}="${k}" aria-pressed="${multi ? sel.includes(k) : sel === k}" title="${esc(C.COLOR[k])}"><i style="background:${C.SWATCH[k]}"></i>${esc(C.COLOR[k])}</button>`).join('');
  const removed = (S.wardrobe.removed || []).map(id => C.BASE.find(x => x.id === id)).filter(Boolean);
  $('addForm').innerHTML = `
    <h2>${editId ? 'Edit ' + esc(BY[editId] ? BY[editId].n : 'piece') : 'Add a piece'}</h2>
    <p class="muted">${editId ? 'Change anything and save. The outfits update right away.' : 'Take a photo and answer a few questions. The app fills in the rest.'}</p>
    <div class="fg photo"><div class="pv">${F.photo ? `<img src="${esc(F.photo)}" alt="" class="${F.wide ? 'wide' : ''}">` : editId ? img(editId) : '<span>No photo yet</span>'}</div>
      <div><label class="filebtn" for="fPhoto">${F.photo || editId ? 'Change photo' : 'Take or choose a photo'}</label><input type="file" id="fPhoto" accept="image/*" hidden>
      <p class="muted small">Lay the piece flat on a plain surface. The app reads its color from the center of the photo.</p></div></div>
    <div class="fg"><label for="fName">Name</label><input id="fName" class="in" value="${esc(F.name)}" placeholder="e.g. Gray tee" maxlength="60"></div>
    <div class="fg"><label for="fCat">Category</label><select id="fCat" class="in">${Object.keys(CATS).map(k => `<option ${k === F.cat ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
    ${c.open ? `<div class="fg"><label class="ck"><input type="checkbox" id="fOpen" ${F.open ? 'checked' : ''}> Can also be worn open over a tee</label></div>` : ''}
    ${c.neck ? `<div class="fg"><span class="lb">Neck</span><div class="row" role="group">${[['crew', 'Crewneck'], ['zip', 'Quarter-zip'], ['mock', 'Mock neck']].map(([k, n]) => `<button type="button" data-neck="${k}" aria-pressed="${F.neck === k}">${n}</button>`).join('')}</div></div>
      <div class="fg"><span class="lb">Material</span><div class="row" role="group">${[['knit', 'Knit sweater'], ['fleece', 'Sweatshirt or fleece']].map(([k, n]) => `<button type="button" data-mat="${k}" aria-pressed="${F.mat === k}">${n}</button>`).join('')}</div></div>` : ''}
    ${F.top ? `<div class="fg"><span class="lb">Closest to your photo <small class="muted">· tap the right one</small></span><div class="sws">${chips(F.fam, 'fam', false, F.top)}</div></div>` : ''}
    <div class="fg"><span class="lb">${F.top ? 'All colors' : 'Main color'}</span><div class="sws">${chips(F.fam, 'fam')}</div></div>
    <div class="fg"><label for="fL">Shade: <b id="fLv">${F.L < 30 ? 'dark' : F.L < 65 ? 'medium' : 'light'}</b></label><input type="range" id="fL" min="0" max="100" value="${F.L}"></div>
    <div class="fg"><span class="lb">Pattern</span><div class="row" role="group">${PATS.map(([k, n]) => `<button type="button" data-pat="${k}" aria-pressed="${F.pat === k}">${n}</button>`).join('')}</div></div>
    ${F.pat === 'plaid' ? `<div class="fg"><span class="lb">Colors in the plaid <small class="muted">(pick 2 or 3)</small></span><div class="sws">${chips(F.pal, 'pal', true)}</div></div>` : ''}
    <div class="fg"><label for="fF">How dressy: <b id="fFv">${FORM_LBL[Math.round(F.f)]}</b></label><input type="range" id="fF" min="1" max="5" step="0.5" value="${F.f}"></div>
    ${c.warm ? `<div class="fg"><label for="fW">How warm: <b id="fWv">${WARM_LBL[Math.round(F.w)]}</b></label><input type="range" id="fW" min="0" max="3" step="0.5" value="${F.w}"></div>` : ''}
    <div class="fg two"><div><label for="fLike">How much you like it: <b id="fLikev">${F.like}</b>/10</label><input type="range" id="fLike" min="1" max="10" value="${F.like}"></div>
      <div><label for="fFit">How well it fits: <b id="fFitv">${F.fit}</b>/10</label><input type="range" id="fFit" min="1" max="10" value="${F.fit}"></div></div>
    <div class="fg"><label for="fTier">When to wear it</label><select id="fTier" class="in">${TIERS.map(([k, n]) => `<option value="${k}" ${k === F.tier ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="fg"><label for="fTex">Material <small class="muted">(optional)</small></label><input id="fTex" class="in" value="${esc(F.tex)}" placeholder="e.g. cotton, denim, wool"></div>
    <div class="fg"><label for="fNote">Notes <small class="muted">(optional)</small></label><input id="fNote" class="in" value="${esc(F.note)}" placeholder="e.g. Fits a little snug"></div>
    <div class="fg"><label class="ck"><input type="checkbox" id="fRep" ${F.rep ? 'checked' : ''}> Needs repair (won’t be suggested until you uncheck this)</label></div>
    <div class="bar"><button class="pri" id="fSave">${editId ? 'Save changes' : 'Add to closet'}</button>${editId ? `<button id="fCancel">Cancel</button><button id="fDel">${confirmDelItem ? 'Tap again to remove' : 'Remove from closet'}</button>` : '<button id="fCancel">Clear</button>'}</div>
    ${removed.length ? `<div class="sec"><h3>Removed pieces</h3><div class="list">${removed.map(x => `<div class="li">${img(x.id)}<span class="grow">${esc(x.n)}</span><button data-restore="${x.id}">Restore</button></div>`).join('')}</div></div>` : ''}`;
}

// Shrinks the photo to about 420 px and reads the color at its center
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
  if (!name) { toast('Give it a name first.'); $('fName').focus(); return; }
  if (F.pat === 'plaid' && F.pal.length < 2) { toast('Pick at least 2 colors for the plaid.'); return; }
  const c = CATS[F.cat];
  const id = editId || 'u' + Date.now().toString(36);
  const item = { id, n: name, cat: F.cat, r: c.r(F), fam: F.fam, L: +F.L, pat: F.pat, tex: F.tex.trim() || undefined, g: c.g(F), w: c.warm ? +F.w : 0, f: +F.f, like: +F.like, fit: +F.fit, tier: F.tier, note: F.note.trim() || undefined, wide: F.wide };
  const lt = c.lt ? c.lt(F) : undefined; if (lt) item.lt = lt;
  if (F.pat === 'plaid') item.pal = F.pal.slice(0, 3);
  if (F.cat === 'Shirt' && F.L >= 80) item.light = true;
  if (F.cat === 'Tee' && F.L >= 80) item.light = true;
  const W = S.wardrobe;
  if (C.BASE.some(x => x.id === id)) W.edits[id] = item; else W.custom[id] = item;
  it(id).repair = F.rep;
  if (F.photo && F.photo !== PH[id]) { PH[id] = F.photo; savePhoto(id); }
  C.applyWardrobe(W);
  for (const k in S.days) if (k >= today()) regen(S.days[k]);
  save();
  toast(editId ? `${name} updated.` : `${name} added to your closet.`);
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
  if (!F || !ev.target.id || !ev.target.id.startsWith('f')) return;
  const t = ev.target, v = t.value;
  const map = { fName: 'name', fTex: 'tex', fNote: 'note' };
  if (map[t.id]) { F[map[t.id]] = v; return; }
  if (t.id === 'fL') { F.L = +v; $('fLv').textContent = F.L < 30 ? 'dark' : F.L < 65 ? 'medium' : 'light'; }
  if (t.id === 'fF') { F.f = +v; $('fFv').textContent = FORM_LBL[Math.round(F.f)]; }
  if (t.id === 'fW') { F.w = +v; $('fWv').textContent = WARM_LBL[Math.round(F.w)]; }
  if (t.id === 'fLike') { F.like = +v; $('fLikev').textContent = v; }
  if (t.id === 'fFit') { F.fit = +v; $('fFitv').textContent = v; }
});
document.addEventListener('change', ev => {
  if (!F) return;
  const t = ev.target;
  if (t.id === 'fCat') { const prev = F.cat; F.cat = t.value; if (!editId || prev !== F.cat) { const c = CATS[F.cat]; F.f = c.f; F.w = c.w; if (c.tier) F.tier = c.tier; else if (F.tier === 'vanttec') F.tier = 'normal'; } renderAdd(); }
  if (t.id === 'fTier') F.tier = t.value;
  if (t.id === 'fOpen') F.open = t.checked;
  if (t.id === 'fRep') F.rep = t.checked;
  if (t.id === 'fPhoto' && t.files && t.files[0]) {
    readPhoto(t.files[0]).then(p => { F.photo = p.data; F.wide = p.wide; F.top = p.top; if (!F.touchedColor) { F.fam = p.fam; F.L = famL(p.fam); } renderAdd(); }, () => toast('Couldn’t read that photo. Try another one.'));
  }
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || !F && !b.dataset.edit && !b.dataset.restore && b.id !== 'addNew') return;
  const D = b.dataset;
  if (D.edit) { startEdit(D.edit); return; }
  if (b.id === 'addNew') { F = newForm(); editId = null; location.hash = 'add'; render(); return; }
  if (D.restore) { S.wardrobe.removed = S.wardrobe.removed.filter(x => x !== D.restore); C.applyWardrobe(S.wardrobe); save(); toast(`${BY[D.restore].n} is back in your closet.`); renderAdd(); return; }
  if (D.fam) { F.fam = D.fam; F.L = famL(D.fam); F.touchedColor = true; renderAdd(); return; }
  if (D.pal) { F.pal = F.pal.includes(D.pal) ? F.pal.filter(x => x !== D.pal) : F.pal.concat(D.pal).slice(-3); renderAdd(); return; }
  if (D.pat) { F.pat = D.pat; if (D.pat === 'plaid' && !F.pal.length) F.pal = [F.fam]; renderAdd(); return; }
  if (D.neck) { F.neck = D.neck; renderAdd(); return; }
  if (D.mat) { F.mat = D.mat; renderAdd(); return; }
  if (b.id === 'fSave') { saveForm(); return; }
  if (b.id === 'fCancel') { const wasEdit = editId; F = newForm(); editId = null; if (wasEdit) location.hash = 'closet'; render(); return; }
  if (b.id === 'fDel') { if (!confirmDelItem) { confirmDelItem = true; renderAdd(); return; } const n = BY[editId].n; removeItem(editId); toast(`${n} removed. You can restore it from the Add tab.`); F = null; editId = null; confirmDelItem = false; location.hash = 'closet'; render(); return; }
});

// ---------- Actions ----------
function regen(d) { d.cur = null; }
function wear() {
  const date = today(), d = day(date), o = outfitFor(date);
  if (!o) return;
  if (!o.socks) o.socks = null;
  const full = { base: o.base, layer: o.layer, outer: o.outer, bottom: o.bottom, shoes: o.shoes, socks: o.socks, scarf: o.scarf };
  const prev = {};
  for (const id of Object.values(full)) if (id) prev[id] = S.items[id] ? clone(S.items[id]) : null;
  applyWear(S.items, full, date);
  const e = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, ts: Date.now(), mode: d.mode, weather: effWeather(date), dressUp: d.dressUp, sockPref: d.sockPref, o: full, fav: false, prev };
  LOG.push(e); d.done = true;
  save(); saveLog(e); render();
  const gone = [full.base, full.socks && BY[full.socks].g === 'sock' ? full.socks : null].filter(Boolean).map(id => BY[id].n.toLowerCase());
  toast(`Logged. To the laundry: ${gone.join(' and ')}.`, 'Undo', () => undo(e.id));
}
function undo(id) {
  const e = LOG.find(x => x.id === id); if (!e) return;
  for (const [k, v] of Object.entries(e.prev || {})) { if (v) S.items[k] = v; else delete S.items[k]; }
  LOG = LOG.filter(x => x.id !== id); dropLog(id);
  const d = day(e.date); if (!LOG.some(x => x.date === e.date)) d.done = false;
  save(); render();
}
function wash(ids) {
  for (const id of ids) { const s = it(id); s.basket = false; s.wears = 0; s.snooze = 0; }
  for (const k in S.days) if (k >= today()) regen(S.days[k]);
}

document.addEventListener('click', ev => {
  const b = ev.target.closest('button, [data-sel]'); if (!b) return;
  const D = b.dataset, date = curDate(), d = day(date);
  if (b.id === 'dToday' || b.id === 'dTomorrow') { view = b.id === 'dToday' ? 'today' : 'tomorrow'; if (location.hash && location.hash !== '#today') location.hash = 'today'; render(); return; }
  if (D.mode) { d.mode = D.mode; if (C.MODES[D.mode].dressUp) d.dressUp = true; regen(d); save(); render(); return; }
  if (D.weather) { d.weather = D.weather; regen(d); save(); render(); return; }
  if (b.id === 'tDress' || D.dress) { d.dressUp = D.dress ? true : !d.dressUp; regen(d); save(); render(); return; }
  if (D.socks) { d.sockPref = D.socks === 'on' ? true : D.socks === 'off' ? false : null; save(); closeSheet(); render(); return; }
  if (b.id === 'wear') { wear(); return; }
  if (b.id === 'shuffle') { if (d.cur) d.rej.push(d.cur.sig); d.shuf++; regen(d); save(); render(); return; }
  if (b.id === 'clearPins' || D.reset) { d.pins = {}; d.rej = []; regen(d); save(); render(); return; }
  if (D.again) { d.done = false; d.shuf++; regen(d); save(); render(); return; }
  if (D.go) { location.hash = D.go; return; }
  if (D.pick) { pickSheet(D.pick); return; }
  if (D.pin !== undefined && D.slot) { d.pins[D.slot] = D.pin || null; regen(d); save(); closeSheet(); if (location.hash && location.hash !== '#today') location.hash = 'today'; render(); return; }
  if (D.unpin) { delete d.pins[D.unpin]; regen(d); save(); closeSheet(); render(); return; }
  if (D.use) { view = 'today'; const t = day(today()); t.pins[D.slot] = D.use; t.done = false; regen(t); save(); closeSheet(); location.hash = 'today'; render(); return; }
  if (D.skip) {
    const id = D.skip, s = it(id), on = D.force ? D.force === 'on' : true;
    const was = s.unavail; s.unavail = on ? (D.force ? today() : date) : null;
    for (const k in d.pins) if (d.pins[k] === id) delete d.pins[k];
    regen(day(today())); regen(d); save(); closeSheet(); render();
    if (on) toast(`${BY[id].n}: unavailable ${s.unavail === today() ? 'today' : 'tomorrow'}. Found an alternative.`, 'Undo', () => { s.unavail = was; regen(d); save(); render(); });
    return;
  }
  if (D.avail) { for (const x of C.ITEMS) { const s = S.items[x.id]; if (s && s.unavail === date) s.unavail = null; } regen(d); save(); render(); return; }
  if (D.basket) { const s = it(D.basket); s.basket = true; for (const k in S.days) if (k >= today()) regen(S.days[k]); save(); closeSheet(); render(); toast(`${BY[D.basket].n} is in the laundry.`); return; }
  if (D.snooze) { const s = it(D.snooze); s.snooze = (s.snooze || 0) + 2; save(); render(); return; }
  if (D.clean) { wash([D.clean]); save(); closeSheet(); render(); return; }
  if (D.repair) { const x = BY[D.repair], s = it(D.repair); s.repair = !(s.repair ?? x.repair); for (const k in S.days) if (k >= today()) regen(S.days[k]); save(); itemSheet(D.repair); render(); return; }
  if (D.item) { itemSheet(D.item); return; }
  if (D.filt) { filt = +D.filt; renderCloset(); return; }
  if (D.fav) { const e = LOG.find(x => x.id === D.fav); if (e) { e.fav = !e.fav; saveLog(e); render(); } return; }
  if (D.undo) { undo(D.undo); return; }
  if (D.del) { if (confirmDel === D.del) { LOG = LOG.filter(x => x.id !== D.del); dropLog(D.del); confirmDel = null; save(); } else confirmDel = D.del; renderHist(); return; }
  if (D.th) { const g = C.GROUPS[D.th]; S.th[D.th] = Math.max(1, Math.min(30, (S.th[D.th] || g.th) + +D.d)); save(); renderRules(); return; }
  if (b.id === 'washAll') { const ids = C.ITEMS.filter(x => (S.items[x.id] || {}).basket).map(x => x.id); wash(ids); S.lastWash = today(); sel.clear(); save(); render(); toast(`Done: ${ids.length} pieces are clean again.`); return; }
  if (b.id === 'washSel') { wash([...sel]); S.lastWash = today(); sel.clear(); save(); render(); return; }
  if (b.id === 'ghGo') { const tk = $('ghTok').value.trim(); if (!tk) return; setSync('Connecting…'); ghConnect(tk).then(() => { $('ghTok').value = ''; setSync('Synced with GitHub'); toast('GitHub connected.'); render(); }, err => { gh = null; setSync('Saved on this device only'); toast('Couldn’t connect: check the token (' + err.message + ').'); }); return; }
  if (b.id === 'ghOff') { try { [GHT, GHG, 'eric-gh-token', 'eric-gh-gist'].forEach(k => localStorage.removeItem(k)); } catch (e) { } gh = null; renderRules(); setSync('Saved on this device only'); return; }
  if (b.id === 'myLoc') { navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { S.loc = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'your location' }; save(); loadWx(true); renderRules(); }, () => toast('Couldn’t read your location here.')) : toast('Your browser doesn’t share location.'); return; }
  if (b.id === 'tecLoc') { S.loc = null; save(); loadWx(true); renderRules(); return; }
  if (b.id === 'impGo') { try { const dd = JSON.parse($('impTxt').value); if (!dd.S || !Array.isArray(dd.LOG)) throw 0; merge(dd, true); S.ts = Date.now(); save(); if (db) LOG.forEach(saveLog); $('impTxt').value = ''; toast('Backup imported.'); render(); } catch (e) { toast('That text isn’t a valid backup.'); } return; }
  if (b.id === 'copyBk') { navigator.clipboard.writeText(JSON.stringify({ S, LOG })).then(() => toast('Backup copied.'), () => toast('Couldn’t copy.')); return; }
  if (b.id === 'reset') { if (confirmReset) { LOG.forEach(e => dropLog(e.id)); S = blank(); LOG = []; C.applyWardrobe(S.wardrobe); confirmReset = false; save(); toast('Data erased.'); } else confirmReset = true; renderRules(); return; }
});
document.addEventListener('change', ev => { const D = ev.target.dataset; if (D.sel) { ev.target.checked ? sel.add(D.sel) : sel.delete(D.sel); $('washSel').disabled = !sel.size; } });
$('q').addEventListener('input', renderCloset);

route();
loadWx();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !(window.claude && window.claude.use)) navigator.serviceWorker.register('sw.js').catch(() => { });
setInterval(() => { if (document.hidden) return; const t = today(); if (t !== window.__lastDay) { window.__lastDay = t; render(); } }, 60000);
window.__lastDay = today();
}
