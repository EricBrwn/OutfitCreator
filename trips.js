/* OutfitCreator trip planner: builds the outfits of a trip and a suitcase that fits. No DOM, testable with Node. */
(function (root) {
'use strict';
const C = typeof module !== 'undefined' ? require('./engine.js') : root.Closet;
const BY = C.BY, SLOTS = ['base', 'layer', 'outer', 'bottom', 'shoes'];

// f: how dressy (1-5) · climate: usual weather · hi/lo: usual temperatures used when there is no forecast
const TYPES = {
  city: { n: 'City', f: 2.6, climate: 'mild' },
  roadtrip: { n: 'Road trip', f: 2, climate: 'mild' },
  beach: { n: 'Beach', f: 2, climate: 'hot' },
  snow: { n: 'Snow', f: 2, climate: 'cold' },
  nature: { n: 'Nature', f: 1.8, climate: 'cool' },
  formal: { n: 'Dressy', f: 3.4, climate: 'mild', dress: true },
};
const EXTRAS = { dinner: 'Nice dinner', night: 'Night out', hike: 'Hike', swim: 'Swimming' };
// l: usable liters · k: how much each packed liter costs in points · max pieces: shoes besides the ones you wear, pants, layers
const BAGS = {
  backpack: { n: 'Backpack', l: 28, k: 0.3, shoes: 1, pants: 2, layers: 2 },
  carry: { n: 'Carry-on', l: 40, k: 0.16, shoes: 1, pants: 3, layers: 3 },
  checked: { n: 'Large suitcase', l: 80, k: 0.07, shoes: 2, pants: 4, layers: 5 },
};
// Rough folded volume in liters
function bulk(x) {
  const c = x.cat;
  if (x.r.includes('shoes')) return 6;
  if (x.r.includes('outer')) return c === 'Coat' ? 7 : x.w >= 2 ? 5 : 2.5;
  if (x.r.includes('bottom')) return /^denim|ecru/.test(x.fam) ? 3 : 2.5;
  if (c === 'Hoodie') return 4;
  if (c === 'Overshirt') return 2.5;
  if (x.r.includes('layer')) return x.r.includes('base') ? 1.5 : 3;
  if (x.r.includes('socks')) return 0.2;
  return 1;
}

const EARTH = ['olive', 'brown', 'khaki', 'camel', 'charcoal', 'black', 'gray', 'sage', 'green'];
// What suits each kind of trip, based on the data of the pieces so any closet works
function suits(kind, o) {
  const [b, l, ou, p, s] = SLOTS.map(k => o[k] && BY[o[k]]);
  const boot = s.f >= 3, white = s.fam === 'white';
  let v = 0;
  if (kind === 'beach') v += (b.L > 60 ? 0.7 : b.L < 25 ? -0.5 : 0) + (p.L > 60 ? 0.6 : 0) + (boot ? -2.5 : 0.3) + (l && l.lt === 'open' ? 0.4 : 0);
  if (kind === 'snow') v += (white ? -2 : 0) + (p.L > 60 ? -0.7 : 0) + (ou ? (ou.w - 2) * 1.2 : -1) + (ou && ou.cat === 'Coat' ? -1.5 : 0);
  if (kind === 'nature') v += (white ? -2.5 : 0) + (p.tier === 'tactical' ? 2.4 : p.tex === 'canvas' ? 1 : 0) + (p.L > 60 ? -1.2 : 0) + (b.L > 75 ? -0.8 : 0) + (ou && ou.cat === 'Coat' ? -3 : 0)
    + (l && (l.cat === 'Shirt' || l.g === 'knit') && l.pat !== 'plaid' ? -0.8 : 0) + [b, l, ou, p].filter(x => x && EARTH.includes(x.fam)).length * 0.2;
  if (kind === 'roadtrip') v += (l && (l.lt === 'hood' || l.lt === 'zip' || l.lt === 'open') ? 0.4 : 0) + (boot ? -0.4 : 0.2);
  if (kind === 'city') v += (l && l.lt === 'open' ? 0.3 : 0) + (s.f < 3 ? 0.2 : 0);
  return v;
}

// Synthetic forecast from the temperatures of the trip, for the engine's cold-morning rules
function tripWx(t) {
  if (t.lo == null || t.hi == null) return null;
  const cold = Math.round(t.lo + (t.hi - t.lo) * 0.2), peak = Math.round(t.hi);
  return { cold, morning: cold, night: cold, peak, rain: t.rain ? 60 : 0, prevMm: 0, wet: !!t.rain, puddles: false, swing: peak - cold >= 8 && peak >= 23, hrs: [] };
}
const climateOf = (lo, hi) => { const c = lo + (hi - lo) * 0.2; return hi >= 29 && c >= 19 ? 'hot' : c < 12 ? 'cold' : c < 18 ? 'cool' : c < 24 ? 'mild' : 'hot'; };

// Days and occasions: the first outfit is the one you travel in; special plans go spread over the trip
function agenda(t) {
  const n = t.outfits, days = t.days, out = [];
  const per = Math.min(n, days);
  for (let i = 0; i < per; i++) out.push({ kind: 'day', days: [] });
  for (let d = 0; d < days; d++) out[d % per].days.push(d);
  const free = [];
  for (let i = 0; i < n - per; i++) { const d = days === 1 ? 0 : Math.round(1 + (i + 0.5) * (days - 1) / (n - per) - 0.5) % days; const e = { kind: 'evening', days: [d] }; out.push(e); free.push(e); }
  const special = (t.extras || []).filter(x => x !== 'swim');
  const mid = out.filter(e => e.kind === 'day').slice(1);
  special.forEach((x, i) => {
    const e = (x !== 'hike' && free.length) ? free.shift() : mid.length ? mid.splice(Math.min(mid.length - 1, Math.floor((i + 1) * mid.length / (special.length - i + 1))), 1)[0] : null;
    if (e) e.kind = x;
  });
  out.sort((a, b) => a.days[0] - b.days[0] || (a.kind === 'day' ? -1 : 0) - (b.kind === 'day' ? -1 : 0));
  return out;
}

function contexts(t, items, th) {
  const T0 = TYPES[t.type] || TYPES.city, clean = {};
  for (const x of C.ITEMS) { const s = items[x.id] || {}; clean[x.id] = { repair: (t.ban || []).includes(x.id) ? true : s.repair }; } // you'd wash before leaving
  const allow = (t.must || []).concat(t.type === 'nature' || (t.extras || []).includes('hike') ? C.ITEMS.filter(x => x.tier === 'tactical').map(x => x.id) : []);
  return kind => {
    const outdoors = kind === 'hike' || t.type === 'nature';
    const dress = kind === 'dinner' || (T0.dress && kind !== 'hike');
    return { date: t.start, mode: 'hangout', place: 'both', weather: t.climate, wx: tripWx(t), dressUp: dress || kind === 'night', sockPref: dress || kind === 'night' ? null : false,
      underPref: t.type === 'snow' && t.climate === 'cold' ? true : null, targetF: kind === 'dinner' ? 3 : kind === 'night' ? 2.6 : kind === 'hike' ? 1.8 : T0.f - (dress ? 0.5 : 0),
      pins: {}, rej: [], items: clean, log: [], th: th || {}, allow: outdoors ? allow : (t.must || []) };
  };
}
const suitKind = (t, kind) => kind === 'hike' ? 'nature' : kind === 'dinner' || kind === 'night' ? 'city' : t.type;

// Chooses outfits one by one, paying for every new liter that goes into the bag, and keeps the best of many attempts
function planTrip(t, items, th, keep) {
  const bag = BAGS[t.bag] || BAGS.carry, slots = agenda(t), ctxOf = contexts(t, items || {}, th), pool = {}, must = t.must || [];
  for (const e of slots) if (!pool[e.kind]) {
    const ctx = ctxOf(e.kind), k = suitKind(t, e.kind);
    pool[e.kind] = C.generate(ctx).list.map(o => { o.v = o.score + suits(k, o) + (e.kind === 'dinner' ? (BY[o.shoes].f - 2.3) * 1.5 : 0) - (t.type === 'snow' && BY[o.shoes].fam === 'white' ? 4 : 0); return o; }).sort((a, b) => b.v - a.v).slice(0, 9000);
  }
  if (slots.some(e => !pool[e.kind].length)) return null;
  const canWash = t.wash && slots.length > 3 ? Math.ceil(slots.length / 2) : Infinity;
  const attempt = (n, fixed) => {
    const r = C.rng((t.id || 'trip') + '|' + (t.shuf || 0) + '|' + n), taste = {};
    const like = id => id ? (taste[id] ??= (r() - 0.5) * 1.4) : 0;
    const wears = {}, base = {}, worn = new Set(), packed = new Set(), sigs = new Set(), combos = new Set(), res = [];
    let liters = 0, total = 0, prev = null;
    const count = f => { let c = 0; for (const id of packed) if (f(BY[id])) c++; return c; };
    slots.forEach((e, i) => {
      let best = null, bv = -1e9;
      const fx = fixed && fixed[i];
      if (fx && SLOTS.every(k => !fx[k] || BY[fx[k]])) { best = Object.assign({ v: 0 }, fx); bv = 0; }
      const nShoes = count(x => x.r.includes('shoes')), nPants = count(x => x.r.includes('bottom')), nLay = count(x => x.r.includes('layer') || x.r.includes('outer'));
      for (let relax = 0; !best && relax < 4; relax++) for (const o of pool[e.kind]) {
        if (sigs.has(o.sig) || (t.rej || []).includes(o.sig)) continue;
        if (o.v + 6 + must.length * 5 < bv) break; // the list is sorted: nothing below can win
        const B = BY[o.base];
        if (relax < 2 && (base[o.base] || []).length >= (B.qty || 1) && !(i - base[o.base][base[o.base].length - 1] >= canWash)) continue;
        if (relax < 2 && o.layer && base[o.layer]) continue;
        if (relax < 3 && prev && prev.bottom === o.bottom && prev.day !== e.days[0]) continue;
        let v = o.v + like(o.base) + like(o.layer) + like(o.outer) + like(o.bottom) + like(o.shoes), add = 0, sh = 0, pa = 0, la = 0;
        for (const k of SLOTS) {
          const id = o[k]; if (!id) continue; const x = BY[id];
          if (must.includes(id) && !worn.has(id) && !packed.has(id)) v += 5;
          if (worn.has(id) || packed.has(id)) continue;
          if (i === 0) { if (x.tier === 'tactical') v -= 4; if (k === 'outer' || k === 'shoes') v += bulk(x) * bag.k * 0.6; continue; } // travel wearing the bulky things
          add += bulk(x) * (k === 'shoes' ? 0.5 : 1); if (k === 'shoes') sh++; // a second pair pays off over several days
          else if (k === 'bottom') pa++; else if (k !== 'base') la++;
        }
        if (!relax && i && bag.shoes < 2 && o.outer && !worn.has(o.outer) && [...worn, ...packed].some(id => BY[id].r.includes('outer'))) continue; // one jacket is enough in a small bag
        if (!relax && (nShoes + sh > bag.shoes && sh || nPants + pa > bag.pants - 1 && pa || nLay + la > bag.layers && la)) continue;
        v -= add * bag.k + Math.max(0, liters + add - bag.l * 0.85) * 1.5;
        const th1 = id => C.thOf(BY[id], { th: th || {} }), over = id => id && C.isMulti(BY[id]) && (wears[id] || 0) + 1 > th1(id) ? 1.5 : 0;
        v -= over(o.bottom) + over(o.layer);
        if (o.layer && prev && prev.layer === o.layer) v -= 1;
        if (o.layer) v -= 0.35 * (wears[o.layer] || 0);
        v -= 0.25 * Math.min(wears[o.shoes] || 0, 4);
        if (combos.has(o.layer + '|' + o.bottom)) v -= 0.8;
        if (relax >= 2 && (base[o.base] || []).length) v -= 3 * base[o.base].length;
        if (v > bv) { bv = v; best = o; }
      }
      if (!best) { best = pool[e.kind][0]; bv = best.v - 6; }
      for (const k of SLOTS) { const id = best[k]; if (!id) continue; wears[id] = (wears[id] || 0) + 1; if (i === 0) worn.add(id); else if (!worn.has(id) && !packed.has(id)) { packed.add(id); liters += bulk(BY[id]); } }
      (base[best.base] = base[best.base] || []).push(i);
      sigs.add(best.sig); combos.add(best.layer + '|' + best.bottom); total += bv; prev = { bottom: best.bottom, layer: best.layer, day: e.days[0] };
      res.push(best);
    });
    return { res, total };
  };
  let win = null;
  for (let n = 0; n < (keep ? 6 : 14); n++) { const a = attempt(n, keep); if (!win || a.total > win.total) win = a; }
  // Thermal, socks, scarf and the reasons
  const used = {}, outfits = slots.map((e, i) => {
    const ctx = ctxOf(e.kind), o = win.res[i];
    ctx.items = Object.assign({}, ctx.items); for (const id in used) ctx.items[id] = { basket: true };
    const f = C.finish(o, ctx);
    if (f.socks && BY[f.socks].g === 'sock') used[f.socks] = 1;
    return { kind: e.kind, days: e.days, sig: o.sig, base: f.base, layer: f.layer, outer: f.outer, bottom: f.bottom, shoes: f.shoes, under: f.under, socks: f.socks, scarf: f.scarf };
  });
  return { outfits };
}

// What goes on you, what goes in the bag and how much room it takes
function packing(t, plan) {
  const first = plan.outfits[0], wear = ['outer', 'layer', 'under', 'base', 'bottom', 'shoes', 'scarf'].map(k => first[k]).filter(id => id && BY[id]);
  const uses = {}, wearings = {};
  plan.outfits.forEach((o, i) => ['outer', 'layer', 'under', 'base', 'bottom', 'shoes', 'socks', 'scarf'].forEach(k => { const id = o[k]; if (!id || !BY[id]) return; (uses[id] = uses[id] || []).push(i); if (C.oneWear(BY[id], k)) wearings[id] = (wearings[id] || 0) + 1; }));
  for (const id of t.must || []) if (BY[id] && !uses[id]) uses[id] = [];
  const pack = [];
  for (const id in uses) {
    const x = BY[id]; if (x.r.includes('socks') && x.g !== 'sock') continue; // everyday socks are counted with the basics
    let n = Math.min(x.qty || 1, wearings[id] || 1) - (wear.includes(id) ? 1 : 0);
    if (n > 0) pack.push({ id, n, uses: uses[id] });
  }
  const order = x => x.r.includes('outer') ? 0 : x.r.includes('under') ? 3 : x.r.includes('base') ? 2 : x.r.includes('layer') ? 1 : x.r.includes('bottom') ? 4 : x.r.includes('shoes') ? 5 : 6;
  pack.sort((a, b) => order(BY[a.id]) - order(BY[b.id]));
  const under = Math.min(t.days, t.wash ? Math.ceil(t.days / 2) + 1 : 99) + 1;
  const bag = BAGS[t.bag] || BAGS.carry;
  const liters = Math.round(pack.reduce((s, p) => s + bulk(BY[p.id]) * p.n, 0) + under * 0.35 + 3);
  // One-wear pieces that repeat need a wash on the way
  const repeat = Object.keys(wearings).filter(id => wearings[id] > (BY[id].qty || 1) || plan.outfits.some(o => o.base === id && o.days.length > 1));
  return { wear, pack, under, liters, bag, repeat };
}

const api = { TYPES, EXTRAS, BAGS, bulk, agenda, planTrip, packing, climateOf };
if (typeof module !== 'undefined') module.exports = api; else root.Trips = api;
})(this);
