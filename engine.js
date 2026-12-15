{
const C = window.Closet, BY = C.BY;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WIDE = new Set('b1,c2,c3,c4,c5,g1,j1,j2,j4,k1,k2,k4,k5,k6,v1,z1,z2,z3'.split(','));
const img = (id, cls = '') => `<img src="i/${esc(id)}.jpg" alt="" loading="lazy" class="${WIDE.has(id) ? 'wide ' : ''}${cls}">`;
const today = () => C.ymd(new Date());
const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MON = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fmt = s => { const d = C.parse(s); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
const SLOT = { outer: 'Chamarra', layer: 'Capa', base: 'Base', bottom: 'Pantalón', shoes: 'Tenis', socks: 'Calcetines' };
const clone = o => JSON.parse(JSON.stringify(o));
const LS = 'eric-outfits-v1';

// ---------- Estado ----------
const blank = () => ({ v: 1, ts: 0, items: {}, th: {}, days: {}, lastWash: null, delLog: [] });
let S = blank(), LOG = [];
try { const raw = localStorage.getItem(LS); if (raw) { const d = JSON.parse(raw); S = Object.assign(blank(), d.S); LOG = d.LOG || []; } } catch (e) { }
function migrate() { if ((S.v || 1) < 2) { for (const k in S.days) { S.days[k].clima = 'auto'; S.days[k].calc = null; S.days[k].cur = null; } S.v = 2; } }
migrate();
const it = id => (S.items[id] = S.items[id] || {});

let db = null, base = null, pend = 0, timer = null, chain = Promise.resolve();
function setSync(t) { $('sync').textContent = t; }
function saveLocal() { try { localStorage.setItem(LS, JSON.stringify({ S, LOG })); } catch (e) { } }
function save() {
  S.ts = Date.now(); saveLocal();
  if (!db) { if (gh && gh.gist) ghPush(); return; }
  clearTimeout(timer); pend++;
  timer = setTimeout(() => { const data = clone(S); chain = chain.then(() => db.doc(base + '/state').set(data)).then(() => setSync('Guardado en tu cuenta'), () => setSync('Sin conexión: guardado aquí')).finally(() => { pend = 0; }); }, 600);
}
function saveLog(e) { saveLocal(); if (!db && gh && gh.gist) ghPush(); if (db) chain = chain.then(() => db.doc(base + '/lists/log/' + e.id).set(clone(e))).catch(() => setSync('Sin conexión: guardado aquí')); }
function dropLog(id) { S.delLog.push(id); saveLocal(); if (!db && gh && gh.gist) ghPush(); if (db) chain = chain.then(() => db.doc(base + '/lists/log/' + id).delete()).catch(() => { }); }

async function pull() {
  const snap = await db.doc(base + '/state').get();
  const ls = await db.collection(base + '/lists/log').get();
  const cached = snap.metadata && snap.metadata.fromCache;
  if (snap.exists) {
    const r = clone(snap.data());
    if ((r.ts || 0) >= (S.ts || 0)) { S = Object.assign(blank(), r); migrate(); } else if (!cached) save();
  } else if (!cached && S.ts) save();
  const del = new Set(S.delLog);
  const remote = ls.docs.map(d => clone(d.data())).filter(e => !del.has(e.id));
  const ids = new Set(remote.map(e => e.id));
  const localOnly = LOG.filter(e => !ids.has(e.id) && !del.has(e.id));
  if (!(ls.metadata && ls.metadata.fromCache)) localOnly.forEach(saveLog);
  const map = new Map(remote.map(e => [e.id, e])); localOnly.forEach(e => map.set(e.id, e));
  LOG = [...map.values()].sort((a, b) => a.ts - b.ts);
  saveLocal(); render();
}
// ---------- Sincronizar sin Claude: un Gist privado de GitHub ----------
const GHT = 'eric-gh-token', GHG = 'eric-gh-gist', GDESC = 'Outfit del día — datos';
let gh = null, ghT = null;
try { const tk = localStorage.getItem(GHT); if (tk) gh = { token: tk, gist: localStorage.getItem(GHG) }; } catch (e) { }
const ghFetch = (path, opt = {}) => fetch('https://api.github.com' + path, Object.assign({}, opt, { headers: { Authorization: 'Bearer ' + gh.token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } })).then(r => { if (!r.ok) throw new Error('GitHub ' + r.status); return r.json(); });
function merge(d, force) {
  if (d.S && (force || (d.S.ts || 0) > (S.ts || 0))) { S = Object.assign(blank(), d.S); migrate(); }
  const del = new Set(S.delLog), map = new Map();
  for (const e of [...(d.LOG || []), ...LOG]) if (!del.has(e.id) && !map.has(e.id)) map.set(e.id, e);
  LOG = [...map.values()].sort((a, b) => a.ts - b.ts);
  saveLocal();
}
async function ghPull() {
  const g = await ghFetch('/gists/' + gh.gist), f = g.files['outfits.json'];
  if (!f) return;
  const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  merge(JSON.parse(txt)); render();
}
function ghPush() {
  clearTimeout(ghT);
  ghT = setTimeout(() => ghFetch('/gists/' + gh.gist, { method: 'PATCH', body: JSON.stringify({ files: { 'outfits.json': { content: JSON.stringify({ S, LOG }) } } }) }).then(() => setSync('Sincronizado con GitHub'), () => setSync('Sin conexión: guardado aquí')), 1500);
}
async function ghConnect(token) {
  gh = { token };
  const list = await ghFetch('/gists?per_page=100');
  let g = list.find(x => x.description === GDESC);
  if (!g) g = await ghFetch('/gists', { method: 'POST', body: JSON.stringify({ description: GDESC, public: false, files: { 'outfits.json': { content: JSON.stringify({ S, LOG }) } } }) });
  gh.gist = g.id;
  localStorage.setItem(GHT, token); localStorage.setItem(GHG, g.id);
  await ghPull(); ghPush();
}

// ---------- Clima real (Open-Meteo, sin cuenta) ----------
const WXK = 'eric-outfits-wx', LOC0 = { lat: 25.6515, lon: -100.2895, name: 'Tec de Monterrey' };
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
  let prevMm = 0; // lluvia de ayer y de la madrugada de hoy (antes de las 6 am)
  WX.time.forEach((t, i) => {
    const d = t.slice(0, 10), h = +t.slice(11, 13), r = (WX.r && WX.r[i]) || 0;
    if (d === prev || (d === date && h < 6)) prevMm += r;
    if (d === date && h >= 6 && h <= 22 && WX.a[i] != null) hrs.push({ h, t: WX.t[i], a: WX.a[i], p: WX.p[i] || 0, r });
  });
  return hrs.length >= 12 ? C.wxSummary(hrs, prevMm) : null;
}
function effClima(date) { const d = day(date); if (d.clima !== 'auto') return d.clima; const w = wxFor(date); return w ? w.clima : guessClima(); }

(async () => {
  const t = setTimeout(() => setSync('Guardado solo en este dispositivo'), 10000);
  try {
    const cl = window.claude;
    if (!cl || !cl.use) throw 0;
    const [d, u] = await Promise.all([cl.use('db'), cl.use('user')]);
    if (!d || !u) throw 0;
    const id = await u.id();
    if (!id) throw 0;
    db = d; base = 'data/users/' + id;
    await pull();
    clearTimeout(t); setSync('Guardado en tu cuenta');
  } catch (e) {
    clearTimeout(t);
    if (gh && gh.gist) { setSync('Sincronizando…'); ghPull().then(() => setSync('Sincronizado con GitHub'), () => setSync('Sin conexión: guardado aquí')); }
    else setSync('Guardado solo en este dispositivo');
  }
})();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (db && !pend) pull().catch(() => { });
  else if (!db && gh && gh.gist) ghPull().catch(() => { });
  loadWx(); render();
});

// ---------- Días ----------
let view = 'today';
const curDate = () => view === 'today' ? today() : C.addDays(today(), 1);
function guessClima() {
  const ks = Object.keys(S.days).sort().reverse().filter(k => S.days[k].clima !== 'auto');
  if (ks.length) return S.days[ks[0]].clima;
  const m = new Date().getMonth();
  return m === 11 || m <= 1 ? 'fresco' : (m >= 5 && m <= 8 ? 'calor' : 'templado');
}
function day(date) {
  if (!S.days[date]) {
    const dw = C.parse(date).getDay();
    S.days[date] = { mode: dw >= 1 && dw <= 5 ? 'tec' : 'salida', clima: 'auto', mejor: false, calc: null, pins: {}, rej: [], cur: null, key: '', shuf: 0, done: false };
  }
  return S.days[date];
}
(function prune() { const lim = C.addDays(today(), -10); for (const k in S.days) if (k < lim) delete S.days[k]; })();

function applyWear(items, o, date) {
  for (const id of [o.base, o.layer, o.outer, o.bottom, o.shoes, o.socks, o.scarf]) {
    if (!id) continue;
    const s = items[id] = items[id] || {}, x = BY[id];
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
  return { date, mode: d.mode, clima: effClima(date), wx: wxFor(date), mejor: d.mejor, calc: d.calc, pins: d.pins, rej: d.rej, items, log, th: S.th };
}
const keyOf = (d, date) => { const w = wxFor(date); return [d.mode, effClima(date), d.mejor ? 1 : 0, w && w.swing ? 1 : 0, w && (w.wet || w.puddles) ? 1 : 0, JSON.stringify(d.pins)].join('|'); };
let lastGen = null;
function outfitFor(date) {
  const d = day(date), ctx = ctxFor(date);
  const ok = d.cur && (d.key === keyOf(d, date) || (date === today() && d.lock)) && ['base', 'layer', 'outer', 'bottom', 'shoes'].every(k => !d.cur[k] || !C.blocked(d.cur[k], ctx)) && ('bottom' in d.pins || !C.soft(d.cur.bottom, 'bottom', ctx));
  if (!ok) {
    lastGen = C.generate(ctx);
    const o = C.pick(lastGen.list, date + keyOf(d, date) + d.shuf);
    d.cur = o ? { base: o.base, layer: o.layer, outer: o.outer, bottom: o.bottom, shoes: o.shoes, sig: o.sig } : null;
    d.key = keyOf(d, date); saveLocal();
  }
  return d.cur ? C.finish(d.cur, ctx) : null;
}

// ---------- Render: encabezado ----------
function renderHeader() {
  const date = curDate(), d = day(date);
  $('ttl').textContent = view === 'today' ? 'Outfit de hoy' : 'Outfit de mañana';
  $('dateline').textContent = fmt(date)[0].toUpperCase() + fmt(date).slice(1) + (view === 'tomorrow' ? ' · plan para mañana' : '');
  $('dHoy').setAttribute('aria-pressed', view === 'today'); $('dMan').setAttribute('aria-pressed', view === 'tomorrow');
  $('modes').innerHTML = Object.entries(C.MODES).map(([k, m]) => `<button data-mode="${k}" aria-pressed="${d.mode === k}">${esc(m.n)}</button>`).join('');
  const w = wxFor(date), eff = effClima(date), auto = d.clima === 'auto';
  $('climas').innerHTML = (w ? `<button data-clima="auto" aria-pressed="${auto}">Automático · ${w.cold}° a ${w.peak}°</button>` : '') + Object.entries(C.CLIMA).map(([k, m]) => `<button data-clima="${k}" aria-pressed="${(!auto || !w) && eff === k}">${esc(m.n)}</button>`).join('');
  $('tMejor').setAttribute('aria-pressed', d.mejor);
}

// ---------- Render: alertas ----------
function renderAlerts() {
  const date = curDate(), d = day(date), ctx = ctxFor(date), out = [];
  if (view === 'today') {
    for (const x of C.ITEMS) {
      if (!x.g || x.g === 'top' || x.g === 'sock') continue;
      const s = S.items[x.id] || {};
      if (s.basket || !s.wears) continue;
      const th = C.thOf(x, ctx) + (s.snooze || 0);
      if (s.wears >= th) {
        const pl = x.cat === 'Pantalón' ? 'lavarlo' : 'mandarla al cesto';
        out.push(`<div class="al w"><p><b>${esc(x.n)}</b>: ${s.wears} puestas desde que se lavó. Ya toca ${pl}.</p><div class="row"><button data-basket="${x.id}">Al cesto</button><button data-snooze="${x.id}">Aguanta 2 más</button></div></div>`);
      }
    }
    const clean = C.ITEMS.filter(x => x.r.includes('base') && x.tier === 'normal' && !C.blocked(x.id, ctx)).length;
    if (clean <= 3) out.push(`<div class="al w"><p>Te quedan <b>${clean}</b> playeras o camisas limpias. Toca lavar pronto.</p><button data-go="cesto">Ir al cesto</button></div>`);
    if (!d.mejor && d.mode === 'tec') {
      const lastB = [...LOG].reverse().find(e => ['base', 'layer', 'outer'].some(k => e.o[k] && BY[e.o[k]].tier === 'bonito'));
      const since = lastB ? C.diffDays(date, lastB.date) : (LOG.length >= 5 ? 99 : 0);
      if (since >= 10) out.push(`<div class="al"><p>${since === 99 ? 'Todavía no has usado tu ropa bonita.' : `Llevas ${since} días sin usar tu ropa bonita.`} Si no le das chance, nunca va a llegar el día perfecto.</p><button data-mejor="1">Hoy sí, verme mejor</button></div>`);
    }
    if (d.mejor && d.mode === 'tec') {
      const n = LOG.filter(e => C.diffDays(date, e.date) <= 7 && C.diffDays(date, e.date) > 0 && ['base', 'layer', 'outer'].some(k => e.o[k] && BY[e.o[k]].tier === 'bonito')).length;
      if (n >= 2) out.push(`<div class="al"><p>Ya usaste ropa bonita ${n} veces esta semana. Guárdala un poco para que luzca cuando sí haya algo especial.</p></div>`);
    }
  }
  const un = C.ITEMS.filter(x => (S.items[x.id] || {}).unavail === date);
  if (un.length) out.push(`<div class="al"><p>No disponible ${view === 'today' ? 'hoy' : 'mañana'}: ${un.map(x => esc(x.n)).join(', ')}.</p><button data-avail="1">Ya están disponibles</button></div>`);
  $('alerts').innerHTML = out.join('');
}

// ---------- Render: clima ----------
function renderWx() {
  const date = curDate(), w = wxFor(date), d = day(date);
  if (!w) { $('wx').innerHTML = wxFail && !WX ? '<p class="muted wxn">Aquí el clima se elige a mano. En la versión instalada en tu teléfono (GitHub Pages) se conecta solo al pronóstico.</p>' : ''; return; }
  const lo = Math.min(...w.hrs.map(x => x.a)), hi = Math.max(...w.hrs.map(x => x.a)), span = Math.max(hi - lo, 1);
  const wetTip = w.wet ? ' Va a llover: botas y nada de tenis blancos.' : w.puddles ? ` Ayer llovió (${w.prevMm} mm): cuidado con los charcos.` : '';
  const tip = w.swing ? `Empieza a ${w.cold}° y llega a ${w.peak}°: capas que te puedas quitar y cargar fácil.` : w.clima === 'frio' ? 'Frío casi todo el día: chamarra de verdad.' : w.clima === 'calor' ? 'Calor todo el día: sin capas.' : 'Temperatura estable durante el día.';
  $('wx').innerHTML = `<div class="wxc"><div class="wxs"><div><span>6 a 9 am</span><b>${w.morning}°</b></div><div><span>Tarde</span><b>${w.peak}°</b></div><div><span>Noche</span><b>${w.night}°</b></div><div><span>Lluvia hoy</span><b>${w.rain}%</b></div>${w.prevMm ? `<div><span>Llovió ayer</span><b>${w.prevMm} mm</b></div>` : ''}</div>
    <div class="wxb" aria-hidden="true">${w.hrs.map(x => `<i style="height:${18 + (x.a - lo) / span * 82}%" title="${x.h}:00 · ${Math.round(x.a)}°"></i>`).join('')}</div><div class="wxl"><span>6 am</span><span>2 pm</span><span>10 pm</span></div>
    <p>${esc(tip + wetTip)} <span class="muted">Sensación térmica en ${esc(loc().name)}.${d.clima !== 'auto' ? ' Elegiste el clima a mano.' : ''}</span></p></div>`;
}

// ---------- Render: outfit ----------
function tile(slot, id, pinned, why, ro) {
  if (!id) return '';
  const x = BY[id];
  const ac = ro ? '' : slot === 'socks' ? `<button data-pick="socks">Ver opciones</button>` : `<button data-pick="${slot}">Cambiar</button><button data-nohoy="${id}">No ${view === 'today' ? 'hoy' : 'mañana'}</button>`;
  return `<div class="tile"><div class="ph">${img(id)}${pinned ? '<span class="pin">Fijada</span>' : ''}</div><div class="tx"><div class="sl">${esc(SLOT[slot])}${why ? ' · ' + esc(why) : ''}</div><div class="nm">${esc(x.n)}</div></div><div class="ac">${ac}</div></div>`;
}
function renderOutfit() {
  const date = curDate(), d = day(date), ctx = ctxFor(date);
  const todays = LOG.filter(e => e.date === date);
  if (view === 'today' && d.done && todays.length) {
    const e = todays[todays.length - 1];
    $('outfit').innerHTML = `<span class="done">Registrado ✓</span>${boardHTML(e.o, {}, e.mode, true)}<div class="bar"><button class="heart" data-fav="${e.id}" aria-pressed="${!!e.fav}">${e.fav ? 'Me encantó' : 'Me encantó este'}</button><button data-undo="${e.id}">Deshacer registro</button><button data-again="1">Otro outfit para hoy</button></div><p class="muted">"Otro outfit para hoy" sirve si en la tarde sales y te cambias: lo que ya usaste hoy queda fuera.</p>`;
    return;
  }
  const o = outfitFor(date);
  if (!o) {
    const C2 = lastGen ? lastGen.cands : {};
    const miss = Object.entries({ base: 'playeras o camisas limpias', bottom: 'pantalones disponibles', shoes: 'tenis disponibles' }).filter(([k]) => C2[k] && !C2[k].length).map(([, v]) => v);
    $('outfit').innerHTML = `<div class="empty"><h3>No encontré un outfit que cumpla todas las reglas</h3><p>${miss.length ? 'Faltan ' + esc(miss.join(' y ')) + '. ' : ''}${d.rej.length ? 'También descartaste ' + d.rej.length + ' opciones. ' : ''}Prueba lavar, quitar prendas fijadas o cambiar el clima.</p><div class="row"><button data-reset="1">Quitar fijadas y descartes</button><button data-go="cesto">Ir al cesto</button></div></div>`;
    return;
  }
  const why = C.explain(o, ctx);
  $('outfit').innerHTML = boardHTML(o, d.pins, d.mode) +
    `<ul class="why">${why.map(w => `<li>${esc(w)}</li>`).join('')}${o.sockWhy ? `<li>${esc(o.sockWhy)}</li>` : ''}${o.scarfWhy ? `<li>${esc(o.scarfWhy)}</li>` : ''}</ul>
    <div class="bar">${view === 'today' ? '<button class="pri" id="wear">Me lo puse</button>' : ''}<button id="shuffle">Otra opción</button>${Object.keys(d.pins).length || d.rej.length ? '<button id="clearPins" class="ghost">Quitar fijadas y descartes</button>' : ''}</div>
    ${view === 'tomorrow' ? '<p class="muted">Este plan cuenta que hoy te pones el outfit de hoy. Mañana lo confirmas con "Me lo puse".</p>' : ''}`;
}
function boardHTML(o, pins, mode, ro) {
  const p = pins || {};
  const none = (slot, t) => `<div class="tile none"><div class="ph">${t}</div><div class="tx"><div class="sl">${SLOT[slot]}</div></div><div class="ac"><button data-pick="${slot}">Agregar</button></div></div>`;
  let h = '<div class="board">';
  h += o.outer ? tile('outer', o.outer, 'outer' in p, '', ro) : '';
  h += o.layer ? tile('layer', o.layer, 'layer' in p, BY[o.layer].lt === 'open' ? 'abierta' : '', ro) : '';
  h += tile('base', o.base, 'base' in p, o.layer && BY[o.layer].lt === 'mock' ? 'debajo' : '', ro);
  h += tile('bottom', o.bottom, 'bottom' in p, '', ro);
  h += tile('shoes', o.shoes, 'shoes' in p, '', ro);
  if (!ro && !o.layer && !o.outer && day(curDate()).clima !== 'calor') h += none('layer', 'Sin capa encima');
  h += '</div><div class="accs">';
  const acc = [['w1', 'Reloj'], ['b1', 'Cinturón'], ['g1', 'Lentes']];
  if (o.scarf) acc.push(['f1', 'Bufanda']);
  if (mode === 'tec') acc.push(['m1', 'Mochila'], ['m2', 'Termo']);
  h += (ro ? `<span class="acc">${img(o.socks)}${esc(BY[o.socks].n)}</span>` : `<button class="acc" data-pick="socks">${img(o.socks)}${esc(BY[o.socks].n)}</button>`) + acc.map(([id, n]) => `<span class="acc">${img(id)}${esc(n)}</span>`).join('');
  return h + '</div>';
}

// ---------- Render: clóset ----------
const FILT = [['Todo', null], ['Playeras', ['Playera']], ['Camisas', ['Camisa']], ['Suéteres', ['Suéter', 'Suéter camisa']], ['Hoodies', ['Hoodie']], ['Chamarras', ['Chamarra', 'Chamarra ligera', 'Abrigo']], ['Pantalones', ['Pantalón']], ['Tenis', ['Tenis']], ['Calcetines', ['Calcetines']], ['Accesorios', ['Accesorio', 'Tec']], ['VantTec', ['VantTec']]];
let filt = 0;
function status(x) {
  const s = S.items[x.id] || {}, ctx = ctxFor(today());
  if (s.basket) return ['En el cesto', 'bad'];
  if (s.repair ?? x.repair) return ['En arreglo', 'bad'];
  if (s.unavail === today()) return ['No disponible hoy', 'bad'];
  if (x.g && x.g !== 'top' && x.g !== 'sock' && (s.wears || 0) >= C.thOf(x, ctx) + (s.snooze || 0)) return ['Toca lavar', 'bad'];
  if (x.tier === 'bonito') return ['Bonita', 'ok'];
  if (x.tier === 'fuera') return ['Solo a mano', ''];
  return ['Lista', 'ok'];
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
    return `<button class="card" data-item="${x.id}"><div class="ph">${img(x.id)}</div><div class="tx"><div class="nm">${esc(x.n)}</div><span class="pill ${c}">${esc(t)}</span>${multi ? `<div class="meter${w >= th ? ' full' : ''}" title="${w} de ${th} puestas"><i style="width:${Math.min(100, w / th * 100)}%"></i></div>` : ''}</div></button>`;
  }).join('');
  const n = C.ITEMS.filter(x => !['acc', 'tec'].includes(x.r[0])).length;
  $('closetSub').textContent = `${n} prendas y ${C.ITEMS.length - n} accesorios. Toca una para ver detalles, mandarla al cesto o marcarla en arreglo.`;
}

// ---------- Render: cesto ----------
let sel = new Set();
function renderCesto() {
  const ctx = ctxFor(today());
  const bk = C.ITEMS.filter(x => (S.items[x.id] || {}).basket);
  const clean = C.ITEMS.filter(x => x.r.includes('base') && x.tier === 'normal' && !C.blocked(x.id, ctx)).length;
  $('cestoStats').innerHTML = `<div><span>En el cesto</span><b class="big">${bk.length}</b></div><div><span>Playeras y camisas limpias</span><b class="big">${clean}</b></div><div><span>Último lavado</span><b class="big" style="font-size:24px">${S.lastWash ? esc(fmt(S.lastWash)) : '—'}</b></div>`;
  sel = new Set([...sel].filter(id => bk.some(x => x.id === id)));
  $('washSel').disabled = !sel.size; $('washAll').disabled = !bk.length;
  $('basket').innerHTML = bk.length ? bk.map(x => `<label class="li"><input type="checkbox" data-sel="${x.id}" ${sel.has(x.id) ? 'checked' : ''}>${img(x.id)}<span class="grow">${esc(x.n)}<br><small class="muted">${esc(x.cat)}</small></span></label>`).join('') : '<p class="muted">El cesto está vacío.</p>';
  const fl = C.ITEMS.filter(x => x.g && x.g !== 'top' && x.g !== 'sock' && !(S.items[x.id] || {}).basket && (S.items[x.id] || {}).wears);
  $('filling').innerHTML = fl.length ? fl.map(x => { const s = S.items[x.id], th = C.thOf(x, ctx) + (s.snooze || 0); return `<div class="li">${img(x.id)}<span class="grow">${esc(x.n)}<div class="meter${s.wears >= th ? ' full' : ''}"><i style="width:${Math.min(100, s.wears / th * 100)}%"></i></div><small class="muted">${s.wears} de ${th} puestas</small></span><button data-basket="${x.id}">Al cesto</button><button data-clean="${x.id}">Lavada</button></div>`; }).join('') : '<p class="muted">Nada por ahora.</p>';
}

// ---------- Render: historial ----------
let confirmDel = null;
function renderHist() {
  if (!LOG.length) { $('hist').innerHTML = '<div class="empty"><h3>Aún no hay outfits registrados</h3><p>Cada vez que toques "Me lo puse", el outfit aparece aquí con su fecha.</p></div>'; $('usage').innerHTML = ''; return; }
  $('hist').innerHTML = [...LOG].reverse().slice(0, 60).map(e => {
    const ids = ['outer', 'layer', 'base', 'bottom', 'shoes'].map(k => e.o[k]).filter(Boolean);
    const canUndo = e.date === today();
    return `<div class="ent"><div class="hd"><b>${esc(fmt(e.date))}</b><span class="muted">${esc(C.MODES[e.mode] ? C.MODES[e.mode].n : '')} · ${esc(C.CLIMA[e.clima] ? C.CLIMA[e.clima].n : '')}</span></div><div class="thumbs">${ids.map(id => img(id)).join('')}</div><div class="nm">${ids.map(id => esc(BY[id].n)).join(' · ')}</div><div class="row"><button class="heart" data-fav="${e.id}" aria-pressed="${!!e.fav}">Me encantó</button>${canUndo ? `<button data-undo="${e.id}">Deshacer</button>` : `<button data-del="${e.id}">${confirmDel === e.id ? 'Toca otra vez para borrar' : 'Borrar'}</button>`}</div></div>`;
  }).join('');
  const cnt = C.ITEMS.filter(x => !['acc', 'tec', 'socks', 'scarf'].includes(x.r[0])).map(x => [x, (S.items[x.id] || {}).total || 0]).sort((a, b) => b[1] - a[1]);
  const max = cnt[0][1] || 1, first = LOG[0].date;
  const forgot = cnt.filter(([x]) => { const s = S.items[x.id] || {}; return x.tier === 'normal' && !(s.repair ?? x.repair) && C.diffDays(today(), s.last || first) >= 21; }).map(([x]) => x.n);
  $('usage').innerHTML = `<h3>Lo que más usas</h3><div class="bars">${cnt.filter(c => c[1]).slice(0, 8).map(([x, n]) => `<div class="b"><span>${esc(x.n)}</span><i style="width:${n / max * 100}%"></i><span>${n}</span></div>`).join('')}</div>${forgot.length ? `<div class="sec"><h3>Sin usar en 3 semanas o más</h3><p class="muted">${esc(forgot.join(' · '))}</p></div>` : ''}`;
}

// ---------- Render: reglas ----------
let confirmReset = false;
function renderReglas() {
  $('ths').innerHTML = Object.entries(C.GROUPS).filter(([k]) => k !== 'top' && k !== 'sock').map(([k, g]) => { const v = S.th[k] || g.th; return `<div class="th"><span>${esc(g.n)}</span><span class="step"><button data-th="${k}" data-d="-1" aria-label="Menos">−</button><b>${v}</b><button data-th="${k}" data-d="1" aria-label="Más">+</button></span></div>`; }).join('');
  $('reset').textContent = confirmReset ? 'Toca otra vez para borrar todo' : 'Borrar todo y empezar de cero';
  $('dataNote').textContent = db ? 'Tus datos se guardan en tu cuenta de Claude: los ves igual en el celular y en la compu dentro de Claude.' : gh && gh.gist ? 'Tus datos se guardan en este dispositivo y se sincronizan con un Gist privado de tu GitHub.' : 'Tus datos se guardan solo en este dispositivo. Conecta GitHub abajo para tenerlos igual en el celular y en la compu.';
  $('locName').textContent = loc().name + ` (${loc().lat.toFixed(3)}, ${loc().lon.toFixed(3)})`;
  $('ghBox').hidden = !!db;
  $('ghState').textContent = gh && gh.gist ? 'Conectado. Cada cambio se guarda en tu Gist privado.' : 'Sin conectar.';
  $('ghOff').hidden = !(gh && gh.gist);
}

// ---------- Navegación ----------
const VIEWS = ['hoy', 'closet', 'cesto', 'historial', 'reglas'];
function route() { const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'hoy'; VIEWS.forEach(k => { $('v-' + k).hidden = k !== v; }); document.querySelectorAll('nav a').forEach(a => a.setAttribute('aria-current', a.dataset.v === v ? 'page' : 'false')); render(); }
function render() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'hoy';
  renderHeader();
  document.querySelector('header .ctl').hidden = v !== 'hoy'; document.querySelector('header .top .row').hidden = v !== 'hoy';
  if (v !== 'hoy') { $('ttl').textContent = 'Mi clóset'; $('dateline').textContent = fmt(today())[0].toUpperCase() + fmt(today()).slice(1); }
  if (v === 'hoy') { renderOutfit(); renderAlerts(); renderWx(); }
  if (v === 'closet') renderCloset();
  if (v === 'cesto') renderCesto();
  if (v === 'historial') renderHist();
  if (v === 'reglas') renderReglas();
}
addEventListener('hashchange', route);

// ---------- Toast ----------
let tt = null;
function toast(msg, label, fn) {
  $('toastM').textContent = msg; const b = $('toastB');
  b.hidden = !label; b.textContent = label || ''; b.onclick = () => { $('toast').hidden = true; fn && fn(); };
  $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 6000);
}

// ---------- Hoja (detalles y selector) ----------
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
  const dl = [['Categoría', x.cat], ['Color', C.COLOR[x.fam] + (x.pal ? ' (cuadros: ' + x.pal.map(p => C.COLOR[p]).join(', ') + ')' : '')], ['Textura', x.tex || '—'], ['Te gusta', x.like + '/10'], ['Te queda', x.fit + '/10'], ['Estado', t]];
  if (multi) dl.push(['Desde el lavado', `${s.wears || 0} de ${C.thOf(x, ctx) + (s.snooze || 0)} puestas`]);
  dl.push(['Veces usada', String(s.total || 0)], ['Última vez', s.last ? fmt(s.last) : 'Aún no']);
  const roles = x.r.filter(r => SLOT[r] && r !== 'socks');
  const useBtns = roles.map(r => `<button data-use="${id}" data-slot="${r}">${roles.length > 1 ? (r === 'base' ? 'Usarla hoy cerrada' : 'Usarla hoy abierta') : 'Usarla hoy'}</button>`).join('');
  const wearable = !['acc', 'tec'].includes(x.r[0]);
  openSheet(x.n, `<div class="det">${img(id)}<div><dl>${dl.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${x.note ? `<p class="muted">${esc(x.note)}</p>` : ''}</div></div>
    ${wearable ? `<div class="row" style="margin-top:16px">${s.basket ? `<button data-clean="${id}">Ya se lavó</button>` : (x.g ? `<button data-basket="${id}">Al cesto</button>` : '')}${multi && !s.basket && s.wears ? `<button data-clean="${id}">Lavada (reiniciar)</button>` : ''}<button data-nohoy="${id}" data-force="${s.unavail === today() ? 'off' : 'on'}">${s.unavail === today() ? 'Ya está disponible' : 'No disponible hoy'}</button><button data-repair="${id}">${rep ? 'Ya está arreglada' : 'En arreglo'}</button>${!s.basket && !rep ? useBtns : ''}</div>` : ''}`);
}

function pickSheet(slot) {
  const date = curDate(), d = day(date), ctx = ctxFor(date);
  if (slot === 'socks') {
    const opts = ['x3', 'x4', 'x1', 'x2'].map(id => { const b = C.blocked(id, ctx); return `<button ${b ? 'disabled' : ''} data-sockinfo="${id}">${img(id)}<span>${esc(BY[id].n)}<small>${esc(b || BY[id].note || '')}</small></span></button>`; }).join('');
    const c = d.calc === true ? 'on' : d.calc === false ? 'off' : 'auto';
    openSheet('Calcetines', `<p class="muted">En automático, la app pone las calcetas café o crema cuando vale la pena: citas, eventos, "Verme mejor", salidas arregladas, o cuando combinan perfecto y llevas tiempo sin usarlas.</p><div class="row" role="group" aria-label="Calcetas especiales" style="margin-bottom:14px"><button data-calc="auto" aria-pressed="${c === 'auto'}">Automático</button><button data-calc="on" aria-pressed="${c === 'on'}">Sí combinar hoy</button><button data-calc="off" aria-pressed="${c === 'off'}">Hoy no</button></div><div class="pick">${opts}</div>`);
    return;
  }
  const pins = Object.assign({}, d.pins); delete pins[slot];
  const g = C.generate(Object.assign({}, ctx, { pins }));
  const best = g.bestBy[slot];
  const all = C.ITEMS.filter(x => x.r.includes(slot));
  const rows = all.map(x => ({ x, b: C.blocked(x.id, ctx), s: C.soft(x.id, slot, ctx), v: best[x.id] }));
  const rec = rows.filter(r => !r.b && r.v !== undefined).sort((a, b) => b.v - a.v);
  rec.forEach((r, i) => { r.lab = i < 3 ? 'De las que mejor combinan hoy' : 'También combina'; });
  const other = rows.filter(r => !r.b && r.v === undefined);
  const no = rows.filter(r => r.b);
  const btn = (r, dis) => `<button ${dis ? 'disabled' : ''} data-pin="${r.x.id}" data-slot="${slot}">${img(r.x.id)}<span>${esc(r.x.n)}<small>${esc(r.b || r.s || (r.v !== undefined ? r.lab : 'No arma un outfit válido con lo fijado'))}</small></span></button>`;
  const noneBtn = slot === 'layer' || slot === 'outer' ? `<button data-pin="" data-slot="${slot}"><span>${slot === 'layer' ? 'Sin capa' : 'Sin chamarra'}<small>Quitar esta prenda del outfit</small></span></button>` : '';
  const un = slot in d.pins ? `<div class="row" style="margin-bottom:12px"><button data-unpin="${slot}">Soltar y dejar que la app elija</button></div>` : '';
  openSheet('Elegir ' + SLOT[slot].toLowerCase(), `${un}<div class="pick">${noneBtn}${rec.map(r => btn(r)).join('')}</div>${other.length ? `<h3 class="sec" style="font-size:18px;margin-bottom:8px">También puedes elegirla a mano</h3><div class="pick">${other.map(r => btn(r)).join('')}</div>` : ''}${no.length ? `<h3 class="sec" style="font-size:18px;margin-bottom:8px">No disponibles</h3><div class="pick">${no.map(r => btn(r, true)).join('')}</div>` : ''}`);
}

// ---------- Acciones ----------
function regen(d) { d.cur = null; }
function wear() {
  const date = today(), d = day(date), o = outfitFor(date);
  if (!o) return;
  const full = { base: o.base, layer: o.layer, outer: o.outer, bottom: o.bottom, shoes: o.shoes, socks: o.socks, scarf: o.scarf };
  const prev = {};
  for (const id of Object.values(full)) if (id) prev[id] = S.items[id] ? clone(S.items[id]) : null;
  applyWear(S.items, full, date);
  const e = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, ts: Date.now(), mode: d.mode, clima: d.clima, mejor: d.mejor, calc: d.calc, o: full, fav: false, prev };
  LOG.push(e); d.done = true;
  save(); saveLog(e); render();
  const gone = [full.base, full.socks !== 'x3' && full.socks !== 'x4' ? full.socks : null].filter(Boolean).map(id => BY[id].n.toLowerCase());
  toast(`Registrado. Al cesto: ${gone.join(' y ')}.`, 'Deshacer', () => undo(e.id));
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
  if (b.id === 'dHoy' || b.id === 'dMan') { view = b.id === 'dHoy' ? 'today' : 'tomorrow'; if (location.hash && location.hash !== '#hoy') location.hash = 'hoy'; render(); return; }
  if (D.mode) { d.mode = D.mode; if (C.MODES[D.mode].mejor) d.mejor = true; regen(d); save(); render(); return; }
  if (D.clima) { d.clima = D.clima; regen(d); save(); render(); return; }
  if (b.id === 'tMejor' || D.mejor) { d.mejor = D.mejor ? true : !d.mejor; regen(d); save(); render(); return; }
  if (D.calc) { d.calc = D.calc === 'on' ? true : D.calc === 'off' ? false : null; save(); closeSheet(); render(); return; }
  if (b.id === 'wear') { wear(); return; }
  if (b.id === 'shuffle') { if (d.cur) d.rej.push(d.cur.sig); d.shuf++; regen(d); save(); render(); return; }
  if (b.id === 'clearPins' || D.reset) { d.pins = {}; d.rej = []; regen(d); save(); render(); return; }
  if (D.again) { d.done = false; d.shuf++; regen(d); save(); render(); return; }
  if (D.go) { location.hash = D.go; return; }
  if (D.pick) { pickSheet(D.pick); return; }
  if (D.pin !== undefined && D.slot) { d.pins[D.slot] = D.pin || null; regen(d); save(); closeSheet(); if (location.hash && location.hash !== '#hoy') location.hash = 'hoy'; render(); return; }
  if (D.unpin) { delete d.pins[D.unpin]; regen(d); save(); closeSheet(); render(); return; }
  if (D.use) { view = 'today'; const t = day(today()); t.pins[D.slot] = D.use; t.done = false; regen(t); save(); closeSheet(); location.hash = 'hoy'; render(); return; }
  if (D.nohoy) {
    const id = D.nohoy, s = it(id), on = D.force ? D.force === 'on' : true;
    const was = s.unavail; s.unavail = on ? (D.force ? today() : date) : null;
    for (const k in d.pins) if (d.pins[k] === id) delete d.pins[k];
    regen(day(today())); regen(d); save(); closeSheet(); render();
    if (on) toast(`${BY[id].n}: no disponible ${s.unavail === today() ? 'hoy' : 'mañana'}. Ya busqué alternativa.`, 'Deshacer', () => { s.unavail = was; regen(d); save(); render(); });
    return;
  }
  if (D.avail) { for (const x of C.ITEMS) { const s = S.items[x.id]; if (s && s.unavail === date) s.unavail = null; } regen(d); save(); render(); return; }
  if (D.basket) { const s = it(D.basket); s.basket = true; for (const k in S.days) if (k >= today()) regen(S.days[k]); save(); closeSheet(); render(); toast(`${BY[D.basket].n} al cesto.`); return; }
  if (D.snooze) { const s = it(D.snooze); s.snooze = (s.snooze || 0) + 2; save(); render(); return; }
  if (D.clean) { wash([D.clean]); save(); closeSheet(); render(); return; }
  if (D.repair) { const x = BY[D.repair], s = it(D.repair); s.repair = !(s.repair ?? x.repair); for (const k in S.days) if (k >= today()) regen(S.days[k]); save(); itemSheet(D.repair); render(); return; }
  if (D.item) { itemSheet(D.item); return; }
  if (D.filt) { filt = +D.filt; renderCloset(); return; }
  if (D.fav) { const e = LOG.find(x => x.id === D.fav); if (e) { e.fav = !e.fav; saveLog(e); render(); } return; }
  if (D.undo) { undo(D.undo); return; }
  if (D.del) { if (confirmDel === D.del) { LOG = LOG.filter(x => x.id !== D.del); dropLog(D.del); confirmDel = null; save(); } else confirmDel = D.del; renderHist(); return; }
  if (D.th) { const g = C.GROUPS[D.th]; S.th[D.th] = Math.max(1, Math.min(30, (S.th[D.th] || g.th) + +D.d)); save(); renderReglas(); return; }
  if (b.id === 'washAll') { const ids = C.ITEMS.filter(x => (S.items[x.id] || {}).basket).map(x => x.id); wash(ids); S.lastWash = today(); sel.clear(); save(); render(); toast(`Listo: ${ids.length} prendas limpias otra vez.`); return; }
  if (b.id === 'washSel') { wash([...sel]); S.lastWash = today(); sel.clear(); save(); render(); return; }
  if (b.id === 'ghGo') { const tk = $('ghTok').value.trim(); if (!tk) return; setSync('Conectando…'); ghConnect(tk).then(() => { $('ghTok').value = ''; setSync('Sincronizado con GitHub'); toast('GitHub conectado.'); render(); }, err => { gh = null; setSync('Guardado solo en este dispositivo'); toast('No se pudo conectar: revisa el token (' + err.message + ').'); }); return; }
  if (b.id === 'ghOff') { try { localStorage.removeItem(GHT); localStorage.removeItem(GHG); } catch (e) { } gh = null; renderReglas(); setSync('Guardado solo en este dispositivo'); return; }
  if (b.id === 'myLoc') { navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { S.loc = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'tu ubicación' }; save(); loadWx(true); renderReglas(); }, () => toast('No se pudo leer tu ubicación aquí.')) : toast('Tu navegador no da ubicación.'); return; }
  if (b.id === 'tecLoc') { S.loc = null; save(); loadWx(true); renderReglas(); return; }
  if (b.id === 'impGo') { try { const dd = JSON.parse($('impTxt').value); if (!dd.S || !Array.isArray(dd.LOG)) throw 0; merge(dd, true); S.ts = Date.now(); save(); if (db) LOG.forEach(saveLog); $('impTxt').value = ''; toast('Respaldo importado.'); render(); } catch (e) { toast('Ese texto no es un respaldo válido.'); } return; }
  if (b.id === 'copyBk') { navigator.clipboard.writeText(JSON.stringify({ S, LOG })).then(() => toast('Respaldo copiado.'), () => toast('No se pudo copiar.')); return; }
  if (b.id === 'reset') { if (confirmReset) { LOG.forEach(e => dropLog(e.id)); S = blank(); LOG = []; confirmReset = false; save(); toast('Datos borrados.'); } else confirmReset = true; renderReglas(); return; }
});
document.addEventListener('change', ev => { const D = ev.target.dataset; if (D.sel) { ev.target.checked ? sel.add(D.sel) : sel.delete(D.sel); $('washSel').disabled = !sel.size; } });
$('q').addEventListener('input', renderCloset);

route();
loadWx();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !(window.claude && window.claude.use)) navigator.serviceWorker.register('sw.js').catch(() => { });
setInterval(() => { if (document.hidden) return; const t = today(); if (t !== window.__lastDay) { window.__lastDay = t; render(); } }, 60000);
window.__lastDay = today();
}
