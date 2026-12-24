/* OutfitCreator engine: wardrobe, rules and scoring. No DOM, so it can be tested with Node. */
(function (root) {
'use strict';

// Translation hook: the app plugs in its dictionary; {0}, {1}… are filled with the arguments
const fill = (s, a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]);
let T = (s, ...a) => fill(s, a);
const setT = fn => { T = fn; };

// ---------- Wardrobe ----------
// r: roles · lt: layer type (open | hood | crew | zip | mock) · f: formality 1-5 · w: warmth 0-3
// g: laundry group · tier: normal | nice | vanttec | tactical | manual
const I = (id, n, cat, o) => Object.assign({ id, n, cat, pat: 'solid', w: 0, f: 2, like: 10, fit: 10, tier: 'normal', r: [] }, o);
const ITEMS = [
  I('t1', 'Olive tee', 'Tee', { r: ['base'], fam: 'olive', L: 45, tex: 'cotton', g: 'top', like: 9, fit: 8, note: 'Fits a little snug.' }),
  I('t2', 'Olive logo tee', 'Tee', { r: ['base'], fam: 'olive', L: 42, pat: 'logo', tex: 'cotton', g: 'top' }),
  I('t3', 'Heather olive tee', 'Tee', { r: ['base'], fam: 'olive', L: 40, tex: 'heather cotton', g: 'top' }),
  I('t4', 'Cream tee', 'Tee', { r: ['base'], fam: 'cream', L: 88, tex: 'cotton', g: 'top', fit: 9, light: true }),
  I('t5', 'Khaki pocket tee', 'Tee', { r: ['base'], fam: 'khaki', L: 68, pat: 'logo', tex: 'heavyweight cotton (Carhartt)', g: 'top', f: 1.8 }),
  I('t6', 'Chocolate brown tee', 'Tee', { r: ['base'], fam: 'brown', L: 25, tex: 'cotton', g: 'top' }),
  I('t7', 'Heather brown tee', 'Tee', { r: ['base'], fam: 'brown', L: 32, tex: 'heather cotton', g: 'top' }),
  I('t8', 'Brick red tee', 'Tee', { r: ['base'], fam: 'brick', L: 38, tex: 'cotton', g: 'top' }),
  I('t9', 'Burgundy logo tee', 'Tee', { r: ['base'], fam: 'burgundy', L: 22, pat: 'logo', tex: 'cotton', g: 'top', note: 'Listed as a shirt in the original file, but the photo shows a tee.' }),
  I('t10', 'Navy pocket tee', 'Tee', { r: ['base'], fam: 'navy', L: 18, pat: 'logo', tex: 'heavyweight cotton (Carhartt)', g: 'top', f: 1.8 }),
  I('t11', 'Black tee', 'Tee', { r: ['base'], fam: 'black', L: 8, tex: 'cotton', g: 'top' }),
  I('c1', 'Brown knit shirt', 'Shirt', { r: ['base'], fam: 'brown', L: 25, pat: 'knit', tex: 'textured knit', g: 'top', w: 0.5, f: 4, fit: 9, tier: 'nice', note: 'For dressy plans or when you want to look sharp.' }),
  I('c2', 'White Oxford shirt', 'Shirt', { r: ['base', 'layer'], lt: 'open', fam: 'white', L: 92, tex: 'Oxford cloth', g: 'top', w: 0.6, f: 3.2, light: true, note: 'Worn open over a tee, or buttoned under a sweater.' }),
  I('c3', 'Cream and brown flannel', 'Shirt', { r: ['base', 'layer'], lt: 'open', fam: 'cream', L: 68, pat: 'plaid', pal: ['cream', 'brown', 'black'], tex: 'flannel', g: 'top', w: 1, f: 2.5 }),
  I('c4', 'Cream and olive flannel', 'Shirt', { r: ['base', 'layer'], lt: 'open', fam: 'cream', L: 72, pat: 'plaid', pal: ['cream', 'olive', 'khaki'], tex: 'flannel', g: 'top', w: 1, f: 2.5, like: 9, fit: 9 }),
  I('c5', 'Red and black buffalo flannel', 'Shirt', { r: ['base', 'layer'], lt: 'open', fam: 'red', L: 35, pat: 'plaid', pal: ['red', 'black'], tex: 'buffalo check flannel', g: 'top', w: 1, f: 2.2, like: 8, fit: 9, rare: true }),
  I('o1', 'Olive knit overshirt', 'Overshirt', { r: ['layer'], lt: 'open', fam: 'olive', L: 42, tex: 'heavy knit (shacket)', g: 'ovs', w: 1.2, f: 2.8, like: 8, fit: 7 }),
  I('o2', 'Charcoal knit overshirt', 'Overshirt', { r: ['layer'], lt: 'open', fam: 'charcoal', L: 35, tex: 'heavy knit (shacket)', g: 'ovs', w: 1.2, f: 2.8, like: 8, fit: 7 }),
  I('o3', 'Beige hooded plaid shirt', 'Overshirt', { r: ['layer'], lt: 'open', fam: 'camel', L: 65, pat: 'plaid', pal: ['camel', 'cream', 'brown'], tex: 'hooded flannel', g: 'ovs', w: 1, f: 2, like: 8, fit: 7 }),
  I('v1', 'VantTec long-sleeve shirt', 'VantTec', { r: ['base'], fam: 'navy', L: 15, pat: 'logo', tex: 'technical fabric', g: 'top', f: 2.8, tier: 'vanttec' }),
  I('v2', 'VantTec polo', 'VantTec', { r: ['base'], short: true, fam: 'navy', L: 15, pat: 'logo', tex: 'piqué', g: 'top', f: 2.5, tier: 'vanttec' }),
  I('h1', 'Black The North Face hoodie', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'black', L: 10, pat: 'logo', tex: 'fleece', g: 'hoodie', w: 2, f: 1.3, like: 8, fit: 7 }),
  I('h2', 'Navy graphic hoodie', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'navy', L: 18, pat: 'graphic', tex: 'fleece', g: 'hoodie', w: 2, f: 1 }),
  I('h3', 'Camel hoodie', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'camel', L: 62, tex: 'fleece', g: 'hoodie', w: 2, f: 1.4, like: 8, fit: 9 }),
  I('h4', 'Dark brown hoodie', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'brown', L: 18, tex: 'fleece', g: 'hoodie', w: 2, f: 1.5 }),
  I('h5', 'Cream The North Face hoodie', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'cream', L: 88, pat: 'logo', tex: 'fleece', g: 'hoodie', w: 2, f: 1.4 }),
  I('s1', 'Green The North Face quarter-zip', 'Sweater', { r: ['layer'], lt: 'zip', fam: 'sage', L: 50, pat: 'logo', tex: 'athletic fleece', g: 'sweat', w: 1.6, f: 1.5, like: 8, fit: 8 }),
  I('s2', 'Olive crewneck', 'Sweater', { r: ['layer'], lt: 'crew', fam: 'olive', L: 48, tex: 'sweatshirt', g: 'sweat', w: 2, f: 1.9, like: 9, fit: 8 }),
  I('s3', 'Green Québec crewneck', 'Sweater', { r: ['layer'], lt: 'crew', fam: 'olive', L: 40, pat: 'graphic', tex: 'sweatshirt', g: 'sweat', w: 2, f: 1.5 }),
  I('s4', 'Plum crewneck', 'Sweater', { r: ['layer'], lt: 'crew', fam: 'plum', L: 22, tex: 'sweatshirt', g: 'sweat', w: 2, f: 2.1 }),
  I('s5', 'Black fleece quarter-zip', 'Sweater', { r: ['layer'], lt: 'zip', fam: 'black', L: 10, tex: 'soft fleece (loungewear feel)', g: 'sweat', w: 2, f: 1.6, like: 9, fit: 9 }),
  I('s6', 'Gray fleece quarter-zip', 'Sweater', { r: ['layer'], lt: 'zip', fam: 'gray', L: 50, tex: 'soft fleece (loungewear feel)', g: 'sweat', w: 2, f: 1.6, like: 9, fit: 9 }),
  I('s7', 'Red Tommy quarter-zip', 'Sweater', { r: ['layer'], lt: 'zip', fam: 'red', L: 45, tex: 'sweatshirt', g: 'sweat', w: 2, f: 2.4, like: 9, rare: true, note: 'Very bright red: shows up rarely and only with neutrals.' }),
  I('s8', 'Burgundy Tommy quarter-zip', 'Sweater', { r: ['layer'], lt: 'zip', fam: 'burgundy', L: 20, tex: 'sweatshirt', g: 'sweat', w: 2, f: 2.5, repair: true, note: 'Needs repair.' }),
  I('s9', 'Gray FIRST quarter-zip', 'Sweater', { r: ['layer'], lt: 'zip', fam: 'gray', L: 75, pat: 'graphic', tex: 'sweatshirt', g: 'sweat', w: 2, f: 1.4, like: 9, fit: 9, tier: 'manual', repair: true, note: 'Never suggested automatically. Once repaired, pick it by hand with "Swap".' }),
  I('k1', 'Green cable-knit quarter-zip', 'Sweater', { r: ['layer'], lt: 'zip', fam: 'green', L: 25, pat: 'cable', tex: 'cable knit', g: 'knit', w: 2, f: 3.6, tier: 'nice' }),
  I('k2', 'Cream cable-knit sweater', 'Sweater', { r: ['layer'], lt: 'crew', fam: 'cream', L: 88, pat: 'cable', tex: 'cable knit', g: 'knit', w: 2, f: 3.6, tier: 'nice' }),
  I('k3', 'Navy Tommy sweater', 'Sweater', { r: ['layer'], lt: 'crew', fam: 'navy', L: 15, tex: 'fine knit', g: 'knit', w: 1.8, f: 3.2, like: 9, fit: 8, note: 'Getting a little short on you.' }),
  I('k4', 'Black mock neck sweater', 'Sweater', { r: ['layer'], lt: 'mock', fam: 'black', L: 8, tex: 'fine knit (mock neck)', g: 'mock', w: 1.8, f: 3.4, like: 8, fit: 7, note: 'Fits snug.' }),
  I('k5', 'Gray mock neck sweater', 'Sweater', { r: ['layer'], lt: 'mock', fam: 'gray', L: 55, tex: 'fine knit (mock neck)', g: 'mock', w: 1.8, f: 3.4, like: 9, fit: 7, note: 'Fits snug.' }),
  I('k6', 'Burgundy mock neck sweater', 'Sweater', { r: ['layer'], lt: 'mock', fam: 'burgundy', L: 22, tex: 'fine knit (mock neck)', g: 'mock', w: 1.8, f: 3.4, like: 9, fit: 7, note: 'Fits snug.' }),
  I('c6', 'Cream knit polo', 'Shirt', { r: ['base'], short: true, fam: 'cream', L: 88, pat: 'knit', tex: 'rib knit', g: 'top', f: 4, fit: 9, tier: 'nice', light: true, note: 'For dressy plans or when you want to look sharp.' }),
  I('j1', 'Sage green puffer', 'Jacket', { r: ['outer'], fam: 'sage', L: 55, tex: 'quilted nylon', g: 'coat', w: 3, f: 2 }),
  I('j2', 'Levi’s plaid sherpa trucker', 'Jacket', { r: ['outer'], fam: 'brown', L: 30, pat: 'plaid', pal: ['brown', 'black', 'camel'], tex: 'plaid wool + sherpa', g: 'light', w: 2, f: 2.4 }),
  I('a1', 'Black wool overcoat', 'Coat', { r: ['outer'], fam: 'black', L: 10, tex: 'wool', g: 'coat', w: 2.5, f: 4.5, like: 8, fit: 8, tier: 'nice' }),
  I('j3', 'Navy The North Face puffer', 'Jacket', { r: ['outer'], fam: 'navy', L: 12, tex: 'quilted nylon', g: 'coat', w: 2, f: 2, like: 9, fit: 9, note: 'For when it’s not that cold.' }),
  I('l1', 'Gray bomber', 'Light jacket', { r: ['outer'], fam: 'charcoal', L: 40, tex: 'light nylon', g: 'light', w: 1, f: 2.8, like: 9, fit: 8, note: 'Listed as a sweater in the original file; it works as a light jacket.' }),
  I('l2', 'Olive hooded jacket', 'Light jacket', { r: ['outer'], fam: 'olive', L: 40, tex: 'utility cotton', g: 'light', w: 1.2, f: 2.2, like: 8, fit: 8, note: 'Listed as a sweater in the original file; it works as a light jacket.' }),
  I('j4', 'Silver reflective puffer', 'Jacket', { r: ['outer'], fam: 'silver', L: 80, pat: 'reflect', tex: 'reflective nylon', g: 'coat', w: 3, f: 1.5, like: 8, fit: 8, rare: true }),
  I('p1', 'Light wash jeans', 'Pants', { r: ['bottom'], fam: 'denimL', L: 70, tex: 'light denim', g: 'jeansL', f: 2.2, fit: 9, hem: true, note: 'Hem needs shortening. Wearable meanwhile: give them a small cuff with sneakers.' }),
  I('p2', 'Dark wash jeans', 'Pants', { r: ['bottom'], fam: 'denimD', L: 22, tex: 'dark denim', g: 'jeans', f: 2.8 }),
  I('p3', 'Ecru jeans', 'Pants', { r: ['bottom'], fam: 'ecru', L: 82, tex: 'ecru denim', g: 'jeansL', f: 2.8 }),
  I('p4', 'Brown carpenter pants', 'Pants', { r: ['bottom'], fam: 'brown', L: 35, tex: 'canvas', g: 'pants', f: 2.2 }),
  I('p5', 'Gray cargo pants', 'Pants', { r: ['bottom'], fam: 'gray', L: 50, tex: 'cargo', g: 'pants', f: 1.3, like: 9, fit: 9, tier: 'tactical', note: 'Tactical mode only.' }),
  I('z1', 'Olive sneakers', 'Shoes', { r: ['shoes'], fam: 'olive', L: 35, tex: 'synthetic leather', f: 2.3 }),
  I('z2', 'Brown chukka boots', 'Shoes', { r: ['shoes'], fam: 'brown', L: 35, tex: 'leather', f: 3.3 }),
  I('z3', 'White Air Max 90', 'Shoes', { r: ['shoes'], fam: 'white', L: 95, tex: 'leather', f: 2 }),
  I('x1', 'Brown socks', 'Socks', { r: ['socks'], fam: 'brown', L: 35, g: 'sock', tier: 'nice', note: 'Only one pair.' }),
  I('x2', 'Cream socks', 'Socks', { r: ['socks'], fam: 'cream', L: 85, g: 'sock', tier: 'nice', note: 'Only one pair.' }),
  I('x3', 'Black socks', 'Socks', { r: ['socks'], fam: 'black', L: 10, note: 'Everyday pairs (about 14).' }),
  I('x4', 'White socks', 'Socks', { r: ['socks'], fam: 'white', L: 90, like: 7, fit: 8, note: 'About 5 older pairs: backup only.' }),
  I('th1', 'Black thermal base layer', 'Thermal', { r: ['under'], fam: 'black', L: 8, tex: 'thermal knit', g: 'top', qty: 4, w: 1, f: 2, note: 'You have 4. It goes under everything and can’t come off during the day.' }),
  I('w1', 'Gold watch, green dial', 'Accessory', { r: ['acc'], fam: 'brown', fit: 8, note: 'A bit large on the wrist; may fit better as you build up at the gym.' }),
  I('b1', 'Brown leather belt', 'Accessory', { r: ['acc'], fam: 'brown' }),
  I('g1', 'Glasses', 'Accessory', { r: ['acc'], fam: 'green' }),
  I('f1', 'Olive scarf', 'Accessory', { r: ['scarf'], fam: 'olive', L: 25, tex: 'knit' }),
  I('m1', 'The North Face backpack', 'School gear', { r: ['school'], fam: 'olive' }),
  I('m2', 'Owala bottle', 'School gear', { r: ['school'], fam: 'sage' }),
];
const BY = Object.fromEntries(ITEMS.map(x => [x.id, x]));
const BASE = ITEMS.slice(); // the original wardrobe; the app layers its own additions and edits on top

// Rebuilds ITEMS and BY in place from the wardrobe saved in the app: { base, custom, edits, removed }
// base: 'sample' keeps the original wardrobe; 'none' starts an empty closet
function applyWardrobe(w) {
  w = w || {};
  const ed = w.edits || {}, rm = new Set(w.removed || []);
  ITEMS.length = 0;
  if (w.base !== 'none') for (const x of BASE) if (!rm.has(x.id)) ITEMS.push(ed[x.id] ? Object.assign({}, x, ed[x.id], { id: x.id, own: !!ed[x.id].n && ed[x.id].n !== x.n }) : x);
  for (const c of Object.values(w.custom || {})) ITEMS.push(Object.assign({ pat: 'solid', w: 0, f: 2, like: 10, fit: 10, tier: 'normal', r: [] }, c, { own: true }));
  for (const x of ITEMS) if (x.cat === 'Shirt jacket') x.cat = 'Overshirt'; // older name of the category
  for (const k in BY) delete BY[k];
  for (const x of ITEMS) BY[x.id] = x;
}

const GROUPS = {
  top: { n: 'Tees and shirts', th: 1 },
  open: { n: 'Shirts worn open over a tee', th: 3 },
  ovs: { n: 'Overshirts', th: 3 },
  hoodie: { n: 'Hoodies', th: 4 },
  sweat: { n: 'Sweatshirts and quarter-zips', th: 4 },
  knit: { n: 'Knit sweaters', th: 3 },
  mock: { n: 'Mock neck sweaters', th: 2 },
  light: { n: 'Light jackets', th: 8 },
  coat: { n: 'Puffers and coat', th: 15 },
  jeans: { n: 'Dark jeans', th: 6 },
  jeansL: { n: 'Light pants', th: 4 },
  pants: { n: 'Canvas pants', th: 5 },
  sock: { n: 'Special socks', th: 1 },
  under: { n: 'Thermal base layers', th: 1 },
};

const COLOR = { olive: 'olive', brown: 'brown', cream: 'cream', khaki: 'khaki', camel: 'camel', navy: 'navy', black: 'black', gray: 'gray', charcoal: 'charcoal', white: 'white', ecru: 'ecru', denimL: 'light denim', denimD: 'dark denim', red: 'red', brick: 'brick red', burgundy: 'burgundy', plum: 'plum', green: 'forest green', sage: 'sage green', silver: 'silver' };
// Reference color of each family: shown when a piece has no photo, and used to detect a photo's color
const SWATCH = { olive: '#6b6b3a', brown: '#5a3a28', cream: '#e8dfc8', khaki: '#b5a582', camel: '#c19a6b', navy: '#1f2a44', black: '#1a1a1a', gray: '#8a8a8a', charcoal: '#45474a', white: '#f4f4f2', ecru: '#d9d2bd', denimL: '#8fa8c4', denimD: '#2e3f5c', red: '#c8202a', brick: '#9a3b32', burgundy: '#6b1f2a', plum: '#4e2a3a', green: '#1f5a37', sage: '#8fa38a', silver: '#c0c0c4' };
const ACCENT = new Set(['red', 'brick', 'burgundy', 'plum', 'green']);
const GREENS = { olive: 1, green: 1, sage: 1 };

// Color compatibility (-2 clashes … +2 classic pairing)
const P = {};
const pairs = `olive cream 2,olive ecru 2,olive khaki 1.5,olive denimD 1.8,olive denimL 1.2,olive brown 1.6,olive camel 1.3,olive white 1.2,olive black 1,olive gray .8,olive navy .9,olive charcoal 1,olive burgundy 1,olive brick .5,olive red -1.5,olive plum .3,olive green -.6,olive sage -.4,olive silver -.5,
brown cream 2,brown ecru 2,brown khaki 1.5,brown denimL 1.8,brown denimD 1.4,brown camel 1.2,brown white 1.3,brown navy 1.2,brown black -.6,brown gray .5,brown charcoal .3,brown burgundy .5,brown red -1,brown brick .3,brown plum .2,brown green 1.3,brown sage 1.2,brown silver -1,
cream denimD 2,cream navy 1.8,cream black 1.4,cream charcoal 1.5,cream gray 1.2,cream camel 1.4,cream khaki .6,cream ecru .2,cream denimL .8,cream white .2,cream burgundy 1.6,cream plum 1.6,cream brick 1.3,cream green 1.8,cream sage 1.4,cream red .8,cream silver .3,
khaki navy 1.8,khaki denimD 1.6,khaki denimL .6,khaki black 1,khaki white 1.2,khaki burgundy 1.2,khaki green 1.4,khaki sage 1,khaki gray .7,khaki charcoal 1,khaki ecru .3,khaki camel .6,khaki red .4,khaki brick .8,khaki plum .8,khaki silver -.5,
camel denimD 1.8,camel navy 1.7,camel black 1.5,camel white 1.3,camel ecru 1.2,camel gray 1.1,camel charcoal 1.4,camel denimL 1,camel burgundy 1,camel green 1.2,camel sage .8,camel red -.8,camel brick -.5,camel plum .4,camel silver -.5,
navy ecru 1.8,navy denimL 1.4,navy denimD -.4,navy gray 1.5,navy white 1.6,navy black -.8,navy charcoal .6,navy burgundy 1.2,navy red 1,navy brick 1,navy plum .4,navy green 1.2,navy sage 1,navy silver .4,
black gray 1.6,black charcoal 1.2,black white 1.6,black ecru 1.7,black denimL 1.5,black denimD .8,black burgundy 1.3,black red 1.1,black brick .8,black plum .9,black green 1.2,black sage 1.1,black silver 1,
gray denimD 1.6,gray denimL .8,gray white 1.2,gray ecru 1,gray charcoal .6,gray burgundy 1.6,gray red 1.2,gray brick 1.2,gray plum 1.5,gray green 1.3,gray sage 1,gray silver .6,
charcoal ecru 1.6,charcoal denimL 1.4,charcoal denimD 1,charcoal white 1.3,charcoal burgundy 1.4,charcoal red 1,charcoal brick 1,charcoal plum 1.3,charcoal green 1.3,charcoal sage 1,charcoal silver .5,
white denimD 1.8,white denimL 1,white ecru .3,white burgundy 1.2,white red 1,white brick 1,white plum 1.1,white green 1.3,white sage 1.2,white silver .5,
ecru denimL .2,ecru burgundy 1.7,ecru red 1,ecru brick 1.2,ecru plum 1.6,ecru green 1.8,ecru sage 1.4,ecru silver .2,
denimD burgundy 1.5,denimD red 1.2,denimD brick 1.3,denimD plum 1.2,denimD green 1.5,denimD sage 1.4,denimD silver .6,denimD denimL -1,
denimL burgundy 1.2,denimL red 1,denimL brick 1,denimL plum 1,denimL green 1.2,denimL sage 1.1,denimL silver .4,
red brick -1.5,red burgundy -1.8,red plum -1.8,red green -2,red sage -1.5,red silver 0,
brick burgundy -1.5,brick plum -1.5,brick green -1.2,brick sage -.6,brick silver -.3,
burgundy plum -1.8,burgundy green .3,burgundy sage .2,burgundy silver -.3,
plum green -.8,plum sage -.3,plum silver 0,green sage -.8,green silver -.3,sage silver 0`;
pairs.split(',').forEach(s => { const [a, b, v] = s.trim().split(' '); if (!a) return; P[a + '|' + b] = P[b + '|' + a] = +v; });
const famComp = (a, b) => a === b ? 0.3 : (P[a + '|' + b] ?? 0.4);
function comp(x, y) {
  const pa = x.pal || [x.fam], pb = y.pal || [y.fam];
  let s = 0, n = 0;
  for (const a of pa) for (const b of pb) { s += famComp(a, b); n++; }
  let v = s / n;
  if (x.pal && !y.pal && x.pal.includes(y.fam)) v += 0.8; // echoes a color from the plaid
  if (y.pal && !x.pal && y.pal.includes(x.fam)) v += 0.8;
  return v;
}

// ---------- Dates ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);

// ---------- Plans and weather ----------
const MODES = {
  school: { n: 'Tec', f: 2.3 },
  hangout: { n: 'Hangout', f: 2.6 },
  date: { n: 'Date', f: 3.4, dressUp: true },
  event: { n: 'Event', f: 3.8, dressUp: true },
  vanttec: { n: 'VantTec', f: 2.5 },
  tactical: { n: 'Tactical', f: 1.9 },
};
const WEATHER = {
  hot: { n: 'Hot', lo: 0, hi: 0.6 },
  mild: { n: 'Mild', lo: 0, hi: 1.7 },
  cool: { n: 'Cool', lo: 1.5, hi: 3.6 },
  cold: { n: 'Cold', lo: 3.4, hi: 6 },
};

// Weather for what you keep on: indoors it's a warm room unless it's hot outside
const innerWeather = ctx => ctx.place === 'inside' ? (ctx.weather === 'hot' ? 'hot' : 'mild') : ctx.weather;

// ---------- Item state ----------
// Washing depends on how a piece was worn, not only on what it is.
// A shirt that can go both ways (Oxford, flannel): buttoned it touches the skin, so it's one wear;
// open over a tee it counts wears like an overshirt.
const isDual = x => x.g === 'top' && x.r.includes('layer');
const oneWear = (x, role) => x.g === 'sock' || (x.g === 'top' && role !== 'layer'); // straight to the basket
const isMulti = x => !!x.g && (isDual(x) || (x.g !== 'top' && x.g !== 'sock'));     // counts wears up to a limit
const washGroup = x => isDual(x) ? 'open' : x.g;
const thOf = (it, ctx) => { const g = washGroup(it); return (ctx.th && ctx.th[g]) || (GROUPS[g] ? GROUPS[g].th : 99); };
const st = (ctx, id) => ctx.items[id] || {};
const nm = x => x.own ? x.n : T(x.n);          // user-typed names stay as typed
const cn = f => T(COLOR[f]);

// What kind of piece it is, based on its data instead of specific ids, so any closet works
const isWhiteSneaker = x => x.r.includes('shoes') && x.fam === 'white';
const isLeatherBoot = x => x.r.includes('shoes') && x.f >= 3 && (x.fam === 'brown' || x.fam === 'black');
const isPuffer = x => x.r.includes('outer') && x.cat === 'Jacket' && x.w >= 2;
const isSolo = x => x.cat === 'Shirt' && !x.r.includes('layer') && x.f >= 3.8; // a dressy shirt meant to be seen
const isShort = x => x.short ?? x.cat === 'Tee';

// Hard availability: laundry basket, repair, unavailable today
function blocked(id, ctx) {
  const it = BY[id], s = st(ctx, id);
  if (!it) return T('Removed from closet');
  if (ctx.only && !ctx.only.includes(id)) return T('Not in your suitcase');
  if (s.basket) return T('In the laundry');
  const rep = s.repair ?? it.repair;
  if (rep) return T('Needs repair');
  if (s.unavail === ctx.date) return T('Unavailable today');
  return '';
}

function worn(log, date) { return log.filter(e => e.date === date); }

// Why an item stays out of automatic suggestions (a soft rule that a pin can override)
function soft(id, slot, ctx) {
  const it = BY[id], s = st(ctx, id);
  if (ctx.reserved && ctx.reserved[id]) return T('Saved for {0}', ctx.dateName ? ctx.dateName(ctx.reserved[id]) : ctx.reserved[id]);
  if (ctx.allow && ctx.allow.includes(id)) return ''; // pieces you insist on, like the must-bring ones of a trip
  if (it.tier === 'manual') return T('Never suggested automatically');
  if (it.tier === 'vanttec' && ctx.mode !== 'vanttec') return T('VantTec events only');
  if (it.tier === 'tactical' && ctx.mode !== 'tactical') return T('Tactical mode only');
  if (it.tier === 'nice' && !ctx.dressUp && it.r[0] !== 'socks') return T('Turn on "Dress up" to wear it');
  if (slot === 'bottom') {
    const yest = worn(ctx.log, addDays(ctx.date, -1));
    if (yest.some(e => e.o.bottom === id)) return T('You wore them yesterday');
    if ((s.wears || 0) >= thOf(it, ctx) + 2 + (s.snooze || 0)) return T('Due for a wash');
  }
  if ((slot === 'layer' || slot === 'outer' || (slot === 'base' && isDual(it))) && isMulti(it) && (s.wears || 0) >= thOf(it, ctx) + (s.snooze || 0)) return T('Due for a wash');
  return '';
}

// ---------- Thermal base layer ----------
// It can't come off during the day, so it's only worn when the whole day stays cold,
// or as a visible layered look (long sleeves under a short-sleeve tee) on a day that stays cool.
function thermalFor(o, ctx) {
  if (ctx.underPref === false) return null;
  if (ctx.place === 'inside' && ctx.underPref !== true) return null; // warm indoors and it can't come off
  const list = ITEMS.filter(x => x.r.includes('under') && !blocked(x.id, ctx));
  if (!list.length || !BY[o.base]) return null;
  const base = BY[o.base], layer = o.layer ? BY[o.layer] : null, wx = ctx.wx;
  const visible = isShort(base) && (!layer || layer.lt === 'open');
  const th = visible ? list.slice().sort((a, b) => comp(b, base) - comp(a, base))[0] : list[0];
  const peak = wx ? wx.peak : null;
  const steadyCold = ctx.weather === 'cold' && (peak === null || peak <= 18);
  const allDayCool = (ctx.weather === 'cold' || ctx.weather === 'cool') && (peak === null ? ctx.weather === 'cold' : peak <= 21);
  const look = visible && allDayCool && comp(th, base) >= 1.2 && Math.abs(th.L - base.L) >= 25;
  if (ctx.underPref === true) return { id: th.id, visible, why: T('{0}: you chose to wear it today', nm(th)) };
  if (steadyCold) return { id: th.id, visible, why: peak === null ? T('{0}: cold all day, and it can’t come off', nm(th)) : T('{0}: it stays cold all day (max {1}°), and it can’t come off', nm(th), peak) };
  if (look) return { id: th.id, visible, why: T('{0} under the short sleeves: a layered look that works with {1}', nm(th), cn(base.fam)) };
  return null;
}

// ---------- Scoring ----------
const VIS = { open: 0.8, hood: 0.35, zip: 0.35, crew: 0.15, mock: 0 };
function score(o, ctx, why) {
  const base = BY[o.base], layer = o.layer ? BY[o.layer] : null, outer = o.outer ? BY[o.outer] : null;
  const bottom = BY[o.bottom], shoes = BY[o.shoes];
  let vb = layer ? VIS[layer.lt] : 1;
  if (layer && base.cat === 'Shirt' && (layer.lt === 'crew' || layer.lt === 'zip')) vb = 0.4; // shirt collar peeking out
  const vl = layer ? (outer ? 0.8 : 1) : 0;
  const parts = [[base, vb], [bottom, 1], [shoes, 0.6]];
  if (layer) parts.push([layer, vl]);
  if (outer) parts.push([outer, 1]);
  const gear = ITEMS.find(x => x.r.includes('school'));
  if (ctx.mode === 'school' && gear) parts.push([gear, 0.3]);
  let s = 0;
  // Color harmony
  let hs = 0, hw = 0, best = null;
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const [a, wa] = parts[i], [b, wb] = parts[j], w = wa * wb;
    if (!w) continue;
    const c = comp(a, b); hs += c * w; hw += w;
    if (a.r[0] !== 'school' && b.r[0] !== 'school' && w >= 0.3 && (!best || c * w > best.v)) best = { v: c * w, a, b, c };
  }
  s += hw ? (hs / hw) * 3 : 0;
  if (why && best && best.c >= 1.4) why.push(T(best.c >= 1.8 ? '{0} with {1}: a classic pairing' : '{0} with {1}: they work well together', cap(cname(best.a)), cname(best.b)));
  // Only one accent color
  const acc = new Set(parts.filter(([x, w]) => w >= 0.3 && ACCENT.has(x.fam)).map(([x]) => x.fam));
  if (acc.size > 1) s -= 2.5;
  // Only one plaid
  const plaid = parts.filter(([x, w]) => w >= 0.5 && x.pat === 'plaid').length;
  if (plaid > 1) s -= 4;
  if (plaid && parts.some(([x, w]) => w >= 0.5 && x.pat === 'graphic')) s -= 1;
  if (why && plaid === 1) { const pl = parts.find(([x]) => x.pat === 'plaid')[0]; const echo = parts.find(([x, w]) => x !== pl && w >= 0.5 && pl.pal.includes(x.fam) && x.r[0] !== 'shoes'); if (echo) why.push(T('{0}: its {1} echoes a color in the plaid', nm(echo[0]), cn(echo[0].fam))); }
  // Too much green
  let g = parts.reduce((t, [x, w]) => t + (GREENS[x.fam] ? Math.min(1, w + 0.2) : 0), 0);
  if (g > 2.6) s -= 1.5 * (g - 2.6);
  // Top vs bottom contrast
  const torso = parts.filter(([x]) => x === base || x === layer || x === outer);
  const tw = torso.reduce((t, [, w]) => t + w, 0) || 1;
  const tL = torso.reduce((t, [x, w]) => t + x.L * w, 0) / tw;
  const dL = Math.abs(tL - bottom.L);
  if (dL < 12) s -= 1.2; else if (dL > 28) { s += 0.6; if (why) why.push(T(tL > bottom.L ? 'Light on top, dark below: good contrast' : 'Dark on top, light below: good contrast')); }
  // A light, fitted tee worn alone shows the stomach
  if (base.light && !layer && !isSolo(base)) s -= 0.6;
  // Formality
  const fw = parts.filter(([x]) => x.r[0] !== 'school');
  const F = fw.reduce((t, [x, w]) => t + x.f * (w || 0.2), 0) / fw.reduce((t, [, w]) => t + (w || 0.2), 0);
  const target = (ctx.targetF ?? MODES[ctx.mode].f) + (ctx.dressUp ? 0.7 : 0);
  s -= 1.3 * Math.max(0, Math.abs(F - target) - 0.4);
  if (isWhiteSneaker(shoes) && [base, layer, outer].some(x => x && x.f >= 4)) s -= 1.2;
  if (isLeatherBoot(shoes) && (bottom.fam === 'denimD' || bottom.fam === 'denimL' || bottom.fam === 'ecru')) s += 0.2;
  if (isLeatherBoot(shoes) && shoes.fam === 'brown' && why && F >= 2.6 && ITEMS.some(x => x.r.includes('acc') && x.fam === 'brown' && x.cat === 'Accessory' && /belt/i.test(x.n))) why.push(T('Brown leather boots and belt: the leather matches'));
  if (shoes.fam === 'olive' && vb > 0.5 && (base.fam === 'red' || base.fam === 'brick')) s -= 1;
  // Weather
  const th = thermalFor(o, ctx);
  if (th && th.visible) s += (comp(BY[th.id], base) - 0.6) * 1.2;
  const inside = ctx.place === 'inside', wx = ctx.wx;
  // Indoors: what you keep on inside is sized for a warm room, and the jacket covers the trip there and back
  const W = (layer ? layer.w : 0) + (inside ? 0 : (outer ? outer.w : 0)) + (base.w || 0) * 0.5 + (th ? 1 : 0);
  const cl = WEATHER[innerWeather(ctx)];
  const lo = cl.lo - (wx && wx.swing && !inside ? 0.8 : 0);
  if (W < lo) s -= 1.5 * (lo - W); if (W > cl.hi) s -= 1.5 * (W - cl.hi);
  if (inside && outer) {
    const ow = outer.w;
    if (ctx.weather === 'cold' && ow < 2) s -= 1.2 * (2 - ow);
    if (ctx.weather === 'cool' && ow > 2.5) s -= 0.5;
    if (why && (ctx.weather === 'cold' || ctx.weather === 'cool')) why.push(T('Indoors most of the time: comfortable inside, and the {0} for the trip there and back', nm(outer)));
  }
  if (!inside && wx && wx.swing && (layer || outer)) {
    // Layers come off in the afternoon, so the base has to look good on its own
    const alone = (comp(base, bottom) + comp(base, shoes) * 0.5) / 1.5;
    const dA = Math.abs(base.L - bottom.L);
    s += 1.2 * alone + (dA < 12 ? -0.8 : 0) - (base.light ? 0.4 : 0);
    if (outer && isPuffer(outer) && wx.peak >= 25) s -= 1.2; // carrying a puffer all day
    if (layer && layer.lt === 'hood' && wx.peak >= 27) s -= 0.5;
    if ((layer && (layer.lt === 'open' || layer.lt === 'zip')) || (outer && outer.w <= 1.2)) s += 0.4;
    if (why && alone >= 1.2) why.push(T('Starts at {0}° and climbs to {1}°: take the layer off and the base still works on its own', wx.cold, wx.peak));
  }
  if (wx && (wx.wet || wx.puddles)) {
    // Rain today or puddles from yesterday: white sneakers and light pants get dirty
    if (isWhiteSneaker(shoes)) s -= 0.9;
    if (bottom.fam === 'ecru' || bottom.fam === 'denimL') s -= 0.4;
    if (isLeatherBoot(shoes)) { s += 0.4; if (why) why.push(wx.wet ? T('{0}% chance of rain today: boots instead of white sneakers', wx.rain) : T('It rained yesterday ({0} mm): expect puddles, boots instead of white sneakers', wx.prevMm)); }
    if (wx.wet && outer && /hood/i.test(outer.n)) s += 0.3;
  }
  // Taste and fit
  for (const [x, w] of parts) { if (x.r[0] === 'school') continue; const k = Math.max(w, 0.3); s += ((x.like - 8.5) * 0.3 + (x.fit - 8.5) * 0.35) * k; if (x.rare) s -= 0.8; }
  if (bottom.hem) s -= 0.2;
  // Rotation: reward what hasn't been worn in a while
  for (const [x, k] of [[base, 0.05], [layer, 0.05], [outer, 0.02], [bottom, 0.04], [shoes, 0.045]]) {
    if (!x) continue; const last = st(ctx, x.id).last;
    const d = last ? Math.max(0, diffDays(ctx.date, last)) : 21;
    s += k * Math.min(d, 21);
  }
  const y1 = worn(ctx.log, addDays(ctx.date, -1)), y2 = worn(ctx.log, addDays(ctx.date, -2));
  if (y2.some(e => e.o.bottom === o.bottom)) s -= 0.5;
  if (layer && y1.some(e => e.o.layer === o.layer)) s -= 0.8;
  if (y1.some(e => e.o.shoes === o.shoes)) s -= 0.6;
  if (y2.some(e => e.o.shoes === o.shoes)) s -= 0.25;
  // Pants close to their wash
  const bs = st(ctx, bottom.id);
  if ((bs.wears || 0) >= thOf(bottom, ctx) + (bs.snooze || 0)) s -= 1.5;
  // Nicer pieces when you want to dress up
  const sp = [base, layer, outer].filter(x => x && x.tier === 'nice');
  if (ctx.dressUp && sp.length) { s += 2.5 + 0.8 * (sp.length - 1); if (why) why.push(T('Dressing up today: {0}', nm(sp[0]))); }
  // Learn from favorites
  const fav = ctx.favPairs || {};
  const ids = [o.base, o.layer, o.outer, o.bottom, o.shoes].filter(Boolean);
  let fb = 0;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) fb += fav[key(ids[i], ids[j])] ? 0.7 : 0;
  fb = Math.min(fb, 2.1); s += fb;
  if (why && fb >= 1.4) why.push(T('Similar to outfits you marked as favorites'));
  if (why && !inside && W >= cl.lo && W <= cl.hi && (layer || outer)) why.push(T('Layers sized for today’s weather'));
  return s;
}
const cname = x => x.pat === 'plaid' ? T('{0} and {1} plaid', cn(x.pal[0]), cn(x.pal[1] || x.pal[0])) : cn(x.fam);
const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const sigOf = o => [o.base, o.layer || '-', o.outer || '-', o.bottom, o.shoes].join('/');

function favPairs(log) {
  const m = {};
  for (const e of log) if (e.fav) { const ids = [e.o.base, e.o.layer, e.o.outer, e.o.bottom, e.o.shoes].filter(Boolean); for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) m[key(ids[i], ids[j])] = 1; }
  return m;
}

// Pieces to keep aside on a given date because a later day needs them.
// plans: [{ date, o: outfit, chosen: [ids you picked yourself] }]. Returns { id: date it's saved for }
function reserve(plans, date, items, th) {
  const out = {}, need = {}, ctx = { items, th };
  const later = plans.filter(p => p.date > date).sort((a, b) => a.date < b.date ? -1 : 1);
  for (const p of later) for (const role of ['base', 'layer', 'outer', 'bottom', 'shoes', 'socks', 'scarf']) {
    const id = p.o[role], x = BY[id]; if (!x) continue;
    need[id] = (need[id] || 0) + 1;
    if (out[id]) continue;
    const s = st(ctx, id), spare = (x.qty || 1) - (s.dirty || 0) - need[id];
    if ((p.chosen || []).includes(id)) { if ((x.qty || 1) === 1 || spare < 1) out[id] = p.date; continue; } // the star of that day
    if (diffDays(p.date, date) > 7) continue; // far away: there's time to wash the rest
    if (oneWear(x, role)) { if (spare < 1) out[id] = p.date; }
    else if (isMulti(x) && (s.wears || 0) + 1 + need[id] > thOf(x, ctx)) out[id] = p.date;   // one more wear and it wouldn't make it
    else if (role === 'bottom' && p.date === addDays(date, 1)) out[id] = p.date;               // never two days in a row
  }
  return out;
}

// Candidates for each slot
function cands(slot, ctx) {
  const pin = ctx.pins && ctx.pins[slot];
  if (pin !== undefined) return pin === null ? [null] : (blocked(pin, ctx) ? [] : [pin]);
  const find = c => ITEMS.filter(x => x.r.includes(slot) && !blocked(x.id, c) && !soft(x.id, slot, c)).map(x => x.id);
  let list = find(ctx);
  // Small closet: better to use a saved piece than to leave you without an outfit
  if (!list.length && ctx.reserved && ['base', 'bottom', 'shoes'].includes(slot)) list = find(Object.assign({}, ctx, { reserved: null }));
  if (ctx.mode === 'vanttec' && slot === 'base' && list.some(id => BY[id].tier === 'vanttec')) list = list.filter(id => BY[id].tier === 'vanttec');
  if (ctx.mode === 'tactical' && slot === 'bottom' && list.some(id => BY[id].tier === 'tactical')) list = list.filter(id => BY[id].tier === 'tactical');
  if (slot === 'layer' || slot === 'outer') list.push(null);
  return list;
}

function layerOk(b, l) {
  if (!l) return true;
  if (b === l) return false;
  const B = BY[b], L = BY[l];
  if (B.tier === 'vanttec' || isSolo(B)) return false; // meant to be seen; only a jacket on top
  if (B.cat === 'Shirt') return L.lt === 'crew' || L.lt === 'zip';
  return true;
}

function generate(ctx) {
  ctx.favPairs = ctx.favPairs || favPairs(ctx.log);
  const recent = new Set();
  for (let k = 1; k <= 7; k++) for (const e of worn(ctx.log, addDays(ctx.date, -k))) recent.add(sigOf(e.o));
  const rej = new Set(ctx.rej || []);
  const C = { base: cands('base', ctx), layer: cands('layer', ctx), outer: cands('outer', ctx), bottom: cands('bottom', ctx), shoes: cands('shoes', ctx) };
  // A closet with no layers or jackets yet still gets outfits
  const needLayer = C.layer.some(Boolean), needOuter = C.outer.some(Boolean);
  const out = [], bestBy = { base: {}, layer: {}, outer: {}, bottom: {}, shoes: {} };
  const inner = innerWeather(ctx);
  // Indoors, a cool or cold trip still needs a jacket; outdoors, only a cold day does
  const jacketNeeded = ctx.place === 'inside' ? (ctx.weather === 'cool' || ctx.weather === 'cold') : ctx.weather === 'cold';
  for (const b of C.base) for (const l of C.layer) {
    if (!layerOk(b, l)) continue;
    if (inner === 'hot' && l && !(ctx.pins && ctx.pins.layer)) continue;
    if (needLayer && (inner === 'cool' || inner === 'cold') && !l && !(ctx.pins && 'layer' in ctx.pins) && BY[b].tier !== 'vanttec' && !isSolo(BY[b])) continue;
    for (const ou of C.outer) {
      if (ctx.weather === 'hot' && ou && !(ctx.pins && ctx.pins.outer)) continue;
      if (needOuter && jacketNeeded && !ou && !(ctx.pins && 'outer' in ctx.pins)) continue;
      if (ou && l && BY[l].lt === 'open' && BY[ou].pat === 'plaid') continue;
      for (const bo of C.bottom) for (const sh of C.shoes) {
        const o = { base: b, layer: l, outer: ou, bottom: bo, shoes: sh };
        const sig = sigOf(o);
        if (recent.has(sig) || rej.has(sig)) continue;
        const v = score(o, ctx);
        o.score = v; o.sig = sig; out.push(o);
        for (const k of ['base', 'layer', 'outer', 'bottom', 'shoes']) { const id = o[k] || '-'; if (!(id in bestBy[k]) || bestBy[k][id] < v) bestBy[k][id] = v; }
      }
    }
  }
  out.sort((a, b) => b.score - a.score);
  return { list: out, bestBy, cands: C };
}

// Picks among the best with a little randomness (stable for the same seed)
function rng(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pick(list, seed) {
  if (!list.length) return null;
  const top = list.slice(0, 25), r = rng(seed), m = top[0].score;
  const ws = top.map(o => Math.exp((o.score - m) / 0.7));
  let x = r() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < top.length; i++) { x -= ws[i]; if (x <= 0) return top[i]; }
  return top[0];
}

// Thermal layer, socks, scarf
function finish(o, ctx) {
  const bottom = BY[o.bottom], shoes = BY[o.shoes];
  const free = id => !blocked(id, ctx) && !(ctx.reserved && ctx.reserved[id]);
  // Thermal base layer
  const th = thermalFor(o, ctx);
  const under = th ? th.id : null, underWhy = th ? th.why : '';
  // Socks
  const sockItems = ITEMS.filter(x => x.r.includes('socks') && free(x.id));
  const everyday = sockItems.filter(x => x.tier !== 'nice').sort((a, b) => (b.like + b.fit) - (a.like + a.fit));
  let socks = everyday[0] ? everyday[0].id : null, sockWhy = '';
  // Special socks: how well each one ties into the pants or the shoes (2 = perfect, 1 = good)
  const opts = [];
  for (const x of sockItems.filter(x => x.tier === 'nice')) {
    let m = 0;
    if (x.fam === bottom.fam || (x.fam === shoes.fam && shoes.fam !== 'white')) m = 2;
    else if (x.L >= 70 && bottom.L >= 65) m = 2;
    else if (comp(x, bottom) >= 1.3 || (x.L >= 70 && isWhiteSneaker(shoes))) m = 1;
    if (x.fam === 'brown' && isWhiteSneaker(shoes)) m = 0;
    if (m) opts.push([x.id, m]);
  }
  opts.sort((a, b) => b[1] - a[1]);
  const best = opts[0];
  const core = [o.base, o.layer, o.outer, o.bottom, o.shoes].filter(Boolean).map(id => BY[id]);
  const F = core.reduce((t, x) => t + x.f, 0) / core.length;
  const since = id => { const l = st(ctx, id).last; return l ? diffDays(ctx.date, l) : 99; };
  let why = '';
  if (ctx.sockPref === true) why = best ? 'you chose to match them' : '';
  else if (ctx.sockPref !== false && best) {
    if (ctx.mode === 'date') why = 'it’s a date, the detail is worth it';
    else if (ctx.mode === 'event') why = 'it’s an event, the detail is worth it';
    else if (ctx.dressUp) why = 'you’re dressing up and they finish the look';
    else if (ctx.mode === 'hangout' && F >= 2.6 && best[1] >= 2) why = 'a sharp hangout outfit and they match perfectly';
    else if (ctx.mode !== 'school' && best[1] >= 2 && since(best[0]) >= 14) why = since(best[0]) === 99 ? 'they match these pants perfectly and you haven’t worn them yet' : 'they match perfectly and it’s been two weeks';
  }
  if (why && best) { socks = best[0]; sockWhy = T('{0}: ' + why, nm(BY[socks])); }
  else if (ctx.sockPref === true) sockWhy = ITEMS.some(x => x.r.includes('socks') && x.tier === 'nice' && free(x.id)) ? T('The special socks don’t match these pants today') : T('Your special socks are in the laundry');
  // Scarf: the one that best suits the jacket and layer
  let scarf = null, scarfWhy = '';
  const scarves = ITEMS.filter(x => x.r.includes('scarf'));
  if (scarves.length && (ctx.weather === 'cold' || (ctx.weather === 'cool' && o.outer))) {
    const near = [o.outer, o.layer].filter(Boolean).map(id => BY[id]);
    const avail = scarves.filter(x => free(x.id));
    const rated = avail.map(f => [f, near.length ? near.reduce((t, x) => t + comp(f, x), 0) / near.length : 0.5]).sort((a, b) => b[1] - a[1]);
    const red = [o.base, o.layer, o.outer].some(id => id && (BY[id].fam === 'red' || BY[id].fam === 'brick'));
    const top = rated[0];
    if (!top) scarfWhy = T('Scarf unavailable');
    else if (red && GREENS[top[0].fam]) scarfWhy = T('No scarf: green and red together look like Christmas');
    else if (GREENS[top[0].fam] && [o.base, o.layer, o.outer, o.shoes].filter(id => id && GREENS[BY[id].fam]).length >= 2) scarfWhy = T('No scarf: you already have enough green');
    else if (top[1] >= 0.7) { scarf = top[0].id; scarfWhy = T('{0}: it goes with {1}', nm(top[0]), cn(near[0] ? near[0].fam : bottom.fam)); }
    else scarfWhy = T('No scarf: it doesn’t suit these colors');
  } else if (scarves.length && (ctx.weather === 'cold' || ctx.weather === 'cool')) scarfWhy = T('No scarf: it’s not cold enough');
  return Object.assign({}, o, { under, underWhy, socks, scarf, sockWhy, scarfWhy });
}

// Weather summary for the hours you'll be out (feels-like temperature).
// hrs: [{ h, a, p, r }] for your time window; place 'outside' feels 2° colder because there's no break from it
function wxSummary(hrs, prevMm = 0, place = 'both') {
  const shift = place === 'outside' ? -2 : 0;
  const A = hrs.map(x => x.a + shift), n = A.length, k = Math.max(1, Math.min(3, Math.floor(n / 3)));
  const r = v => Math.round(v);
  const morning = r(Math.min(...A.slice(0, k)));             // when you leave
  const night = r(Math.min(...A.slice(n - k)));              // when you come back
  const peak = r(Math.max(...A));                            // warmest moment
  const cold = Math.min(morning, night, r(Math.min(...A))), rain = Math.max(...hrs.map(x => x.p || 0));
  let weather = cold < 12 ? 'cold' : cold < 18 ? 'cool' : cold < 24 ? 'mild' : 'hot';
  if (peak >= 29 && cold >= 19) weather = 'hot';
  const todayMm = Math.round(hrs.reduce((t, x) => t + (x.r || 0), 0) * 10) / 10;
  prevMm = Math.round(prevMm * 10) / 10;
  // wet: rain expected while you're out · puddles: it rained before you leave
  return { hrs, morning, peak, night, cold, rain, todayMm, prevMm, weather, place, swing: peak - cold >= 8 && peak >= 23, wet: rain >= 50 || todayMm >= 1, puddles: prevMm >= 2 };
}

function explain(o, ctx) { const why = []; score(o, ctx, why); return [...new Set(why)].slice(0, 4); }

const api = { reserve, rng, isDual, oneWear, isMulti, washGroup, innerWeather, setT, nm, isShort, thermalFor, SWATCH, applyWardrobe, BASE, wxSummary, ITEMS, BY, GROUPS, COLOR, MODES, WEATHER, ymd, parse, addDays, diffDays, blocked, soft, generate, pick, finish, explain, sigOf, thOf, comp, favPairs, layerOk };
if (typeof module !== 'undefined') module.exports = api; else root.Closet = api;
})(this);
