/* Motor de outfits de Eric: inventario, reglas y puntuación. Sin DOM: se prueba en Node. */
(function (root) {
'use strict';

// ---------- Inventario (de ClosetParaSalir) ----------
// r: roles · lt: tipo de capa (open | hood | crew | zip | mock) · f: formalidad 1-5 · w: abrigo
// g: grupo de lavado · tier: normal | bonito | vanttec | tactico | fuera
const I = (id, n, cat, o) => Object.assign({ id, n, cat, pat: 'solid', w: 0, f: 2, like: 10, fit: 10, tier: 'normal', r: [] }, o);
const ITEMS = [
  I('t1', 'Playera oliva', 'Playera', { r: ['base'], fam: 'olive', L: 45, tex: 'algodón', g: 'top', like: 9, fit: 8, note: 'Te queda un poco ajustada.' }),
  I('t2', 'Playera oliva con logo', 'Playera', { r: ['base'], fam: 'olive', L: 42, pat: 'logo', tex: 'algodón', g: 'top' }),
  I('t3', 'Playera olivo jaspeada', 'Playera', { r: ['base'], fam: 'olive', L: 40, tex: 'algodón jaspeado (heather)', g: 'top' }),
  I('t4', 'Playera crema', 'Playera', { r: ['base'], fam: 'cream', L: 88, tex: 'algodón', g: 'top', fit: 9, light: true }),
  I('t5', 'Playera khaki con bolsa', 'Playera', { r: ['base'], fam: 'khaki', L: 68, pat: 'logo', tex: 'algodón grueso (Carhartt)', g: 'top', f: 1.8 }),
  I('t6', 'Playera café chocolate', 'Playera', { r: ['base'], fam: 'brown', L: 25, tex: 'algodón', g: 'top' }),
  I('t7', 'Playera café jaspeada', 'Playera', { r: ['base'], fam: 'brown', L: 32, tex: 'algodón jaspeado (heather)', g: 'top' }),
  I('t8', 'Playera rojo ladrillo', 'Playera', { r: ['base'], fam: 'brick', L: 38, tex: 'algodón', g: 'top' }),
  I('t9', 'Playera vino con logo', 'Playera', { r: ['base'], fam: 'burgundy', L: 22, pat: 'logo', tex: 'algodón', g: 'top', note: 'En tu archivo decía "Camisa", pero en la foto es playera.' }),
  I('t10', 'Playera azul marino con bolsa', 'Playera', { r: ['base'], fam: 'navy', L: 18, pat: 'logo', tex: 'algodón grueso (Carhartt)', g: 'top', f: 1.8 }),
  I('t11', 'Playera negra', 'Playera', { r: ['base'], fam: 'black', L: 8, tex: 'algodón', g: 'top' }),
  I('c1', 'Camisa tejida café', 'Camisa', { r: ['base'], fam: 'brown', L: 25, pat: 'knit', tex: 'tejido texturizado (knit)', g: 'top', w: 0.5, f: 4, fit: 9, tier: 'bonito', note: 'Para cosas elegantes o cuando te quieres ver bien.' }),
  I('c2', 'Camisa Oxford blanca', 'Camisa', { r: ['base', 'layer'], lt: 'open', fam: 'white', L: 92, tex: 'Oxford', g: 'top', w: 0.6, f: 3.2, light: true, note: 'Abierta sobre playera, o cerrada debajo de un suéter.' }),
  I('c3', 'Franela a cuadros crema y café', 'Camisa', { r: ['base', 'layer'], lt: 'open', fam: 'cream', L: 68, pat: 'plaid', pal: ['cream', 'brown', 'black'], tex: 'franela (flannel)', g: 'top', w: 1, f: 2.5 }),
  I('c4', 'Franela a cuadros crema y oliva', 'Camisa', { r: ['base', 'layer'], lt: 'open', fam: 'cream', L: 72, pat: 'plaid', pal: ['cream', 'olive', 'khaki'], tex: 'franela (flannel)', g: 'top', w: 1, f: 2.5, like: 9, fit: 9 }),
  I('c5', 'Franela buffalo roja y negra', 'Camisa', { r: ['base', 'layer'], lt: 'open', fam: 'red', L: 35, pat: 'plaid', pal: ['red', 'black'], tex: 'franela (buffalo check)', g: 'top', w: 1, f: 2.2, like: 8, fit: 9, rare: true }),
  I('o1', 'Overshirt tejida oliva', 'Suéter camisa', { r: ['layer'], lt: 'open', fam: 'olive', L: 42, tex: 'punto grueso (shacket)', g: 'ovs', w: 1.2, f: 2.8, like: 8, fit: 7 }),
  I('o2', 'Overshirt tejida gris Oxford', 'Suéter camisa', { r: ['layer'], lt: 'open', fam: 'charcoal', L: 35, tex: 'punto grueso (shacket)', g: 'ovs', w: 1.2, f: 2.8, like: 8, fit: 7 }),
  I('o3', 'Camisa a cuadros beige con capucha', 'Suéter camisa', { r: ['layer'], lt: 'open', fam: 'camel', L: 65, pat: 'plaid', pal: ['camel', 'cream', 'brown'], tex: 'franela con capucha', g: 'ovs', w: 1, f: 2, like: 8, fit: 7 }),
  I('v1', 'Camisa VantTec manga larga', 'VantTec', { r: ['base'], fam: 'navy', L: 15, pat: 'logo', tex: 'tela técnica', g: 'top', f: 2.8, tier: 'vanttec' }),
  I('v2', 'Polo VantTec', 'VantTec', { r: ['base'], fam: 'navy', L: 15, pat: 'logo', tex: 'piqué', g: 'top', f: 2.5, tier: 'vanttec' }),
  I('h1', 'Hoodie negra The North Face', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'black', L: 10, pat: 'logo', tex: 'felpa (fleece)', g: 'hoodie', w: 2, f: 1.3, like: 8, fit: 7 }),
  I('h2', 'Hoodie azul marino con gráfico', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'navy', L: 18, pat: 'graphic', tex: 'felpa', g: 'hoodie', w: 2, f: 1 }),
  I('h3', 'Hoodie camel', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'camel', L: 62, tex: 'felpa', g: 'hoodie', w: 2, f: 1.4, like: 8, fit: 9 }),
  I('h4', 'Hoodie café oscuro', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'brown', L: 18, tex: 'felpa', g: 'hoodie', w: 2, f: 1.5 }),
  I('h5', 'Hoodie crema The North Face', 'Hoodie', { r: ['layer'], lt: 'hood', fam: 'cream', L: 88, pat: 'logo', tex: 'felpa', g: 'hoodie', w: 2, f: 1.4 }),
  I('s1', 'Quarter-zip verde The North Face', 'Suéter', { r: ['layer'], lt: 'zip', fam: 'sage', L: 50, pat: 'logo', tex: 'fleece deportivo', g: 'sweat', w: 1.6, f: 1.5, like: 8, fit: 8 }),
  I('s2', 'Crewneck oliva', 'Suéter', { r: ['layer'], lt: 'crew', fam: 'olive', L: 48, tex: 'sudadera (sweatshirt)', g: 'sweat', w: 2, f: 1.9, like: 9, fit: 8 }),
  I('s3', 'Crewneck Québec verde', 'Suéter', { r: ['layer'], lt: 'crew', fam: 'olive', L: 40, pat: 'graphic', tex: 'sudadera (sweatshirt)', g: 'sweat', w: 2, f: 1.5 }),
  I('s4', 'Crewneck ciruela', 'Suéter', { r: ['layer'], lt: 'crew', fam: 'plum', L: 22, tex: 'sudadera (sweatshirt)', g: 'sweat', w: 2, f: 2.1 }),
  I('s5', 'Quarter-zip fleece negra', 'Suéter', { r: ['layer'], lt: 'zip', fam: 'black', L: 10, tex: 'fleece suave (tipo pijama)', g: 'sweat', w: 2, f: 1.6, like: 9, fit: 9 }),
  I('s6', 'Quarter-zip fleece gris', 'Suéter', { r: ['layer'], lt: 'zip', fam: 'gray', L: 50, tex: 'fleece suave (tipo pijama)', g: 'sweat', w: 2, f: 1.6, like: 9, fit: 9 }),
  I('s7', 'Quarter-zip roja Tommy', 'Suéter', { r: ['layer'], lt: 'zip', fam: 'red', L: 45, tex: 'sudadera', g: 'sweat', w: 2, f: 2.4, like: 9, rare: true, note: 'Es muy rojo: sale poco y con neutros.' }),
  I('s8', 'Quarter-zip vino Tommy', 'Suéter', { r: ['layer'], lt: 'zip', fam: 'burgundy', L: 20, tex: 'sudadera', g: 'sweat', w: 2, f: 2.5, repair: true, note: 'Se tiene que arreglar.' }),
  I('s9', 'Quarter-zip gris FIRST', 'Suéter', { r: ['layer'], lt: 'zip', fam: 'gray', L: 75, pat: 'graphic', tex: 'sudadera', g: 'sweat', w: 2, f: 1.4, like: 9, fit: 9, tier: 'fuera', repair: true, note: 'No sale en recomendaciones. Cuando esté arreglado, elígelo a mano con "Cambiar".' }),
  I('k1', 'Suéter trenzado verde (quarter-zip)', 'Suéter', { r: ['layer'], lt: 'zip', fam: 'green', L: 25, pat: 'cable', tex: 'punto trenzado (cable knit)', g: 'knit', w: 2, f: 3.6, tier: 'bonito' }),
  I('k2', 'Suéter trenzado crema', 'Suéter', { r: ['layer'], lt: 'crew', fam: 'cream', L: 88, pat: 'cable', tex: 'punto trenzado (cable knit)', g: 'knit', w: 2, f: 3.6, tier: 'bonito' }),
  I('k3', 'Suéter azul marino Tommy', 'Suéter', { r: ['layer'], lt: 'crew', fam: 'navy', L: 15, tex: 'punto fino', g: 'knit', w: 1.8, f: 3.2, like: 9, fit: 8, note: 'Ya te queda un poco corto.' }),
  I('k4', 'Suéter negro cuello alto', 'Suéter', { r: ['layer'], lt: 'mock', fam: 'black', L: 8, tex: 'punto fino (mock neck)', g: 'mock', w: 1.8, f: 3.4, like: 8, fit: 7, note: 'Te queda justo.' }),
  I('k5', 'Suéter gris cuello alto', 'Suéter', { r: ['layer'], lt: 'mock', fam: 'gray', L: 55, tex: 'punto fino (mock neck)', g: 'mock', w: 1.8, f: 3.4, like: 9, fit: 7, note: 'Te queda justo.' }),
  I('k6', 'Suéter vino cuello alto', 'Suéter', { r: ['layer'], lt: 'mock', fam: 'burgundy', L: 22, tex: 'punto fino (mock neck)', g: 'mock', w: 1.8, f: 3.4, like: 9, fit: 7, note: 'Te queda justo.' }),
  I('c6', 'Polo tejido crema', 'Camisa', { r: ['base'], fam: 'cream', L: 88, pat: 'knit', tex: 'punto acanalado (rib knit)', g: 'top', f: 4, fit: 9, tier: 'bonito', light: true, note: 'Para cosas elegantes o cuando te quieres ver bien.' }),
  I('j1', 'Puffer verde salvia', 'Chamarra', { r: ['outer'], fam: 'sage', L: 55, tex: 'nylon acolchado', g: 'coat', w: 3, f: 2 }),
  I('j2', 'Trucker Levi’s a cuadros con borrego', 'Chamarra', { r: ['outer'], fam: 'brown', L: 30, pat: 'plaid', pal: ['brown', 'black', 'camel'], tex: 'lana a cuadros + sherpa', g: 'light', w: 2, f: 2.4 }),
  I('a1', 'Abrigo negro de lana', 'Abrigo', { r: ['outer'], fam: 'black', L: 10, tex: 'lana', g: 'coat', w: 2.5, f: 4.5, like: 8, fit: 8, tier: 'bonito' }),
  I('j3', 'Puffer azul marino The North Face', 'Chamarra', { r: ['outer'], fam: 'navy', L: 12, tex: 'nylon acolchado', g: 'coat', w: 2, f: 2, like: 9, fit: 9, note: 'Para cuando no hace tanto frío.' }),
  I('l1', 'Bomber gris', 'Chamarra ligera', { r: ['outer'], fam: 'charcoal', L: 40, tex: 'nylon ligero', g: 'light', w: 1, f: 2.8, like: 9, fit: 8, note: 'En tu archivo era "Suéter"; funciona como chamarra ligera.' }),
  I('l2', 'Chamarra oliva con capucha', 'Chamarra ligera', { r: ['outer'], fam: 'olive', L: 40, tex: 'algodón tipo utility', g: 'light', w: 1.2, f: 2.2, like: 8, fit: 8, note: 'En tu archivo era "Suéter"; funciona como chamarra ligera.' }),
  I('j4', 'Puffer plateado reflejante', 'Chamarra', { r: ['outer'], fam: 'silver', L: 80, pat: 'reflect', tex: 'nylon reflejante', g: 'coat', w: 3, f: 1.5, like: 8, fit: 8, rare: true }),
  I('p1', 'Jeans deslavados', 'Pantalón', { r: ['bottom'], fam: 'denimL', L: 70, tex: 'mezclilla clara', g: 'jeansL', f: 2.2, fit: 9, hem: true, note: 'Bastilla pendiente. Se puede usar mientras: dale un dobladillo pequeño con tenis.' }),
  I('p2', 'Jeans oscuros', 'Pantalón', { r: ['bottom'], fam: 'denimD', L: 22, tex: 'mezclilla oscura', g: 'jeans', f: 2.8 }),
  I('p3', 'Jeans crudo (ecru)', 'Pantalón', { r: ['bottom'], fam: 'ecru', L: 82, tex: 'mezclilla cruda', g: 'jeansL', f: 2.8 }),
  I('p4', 'Pantalón carpenter café', 'Pantalón', { r: ['bottom'], fam: 'brown', L: 35, tex: 'lona (canvas)', g: 'pants', f: 2.2 }),
  I('p5', 'Cargo gris', 'Pantalón', { r: ['bottom'], fam: 'gray', L: 50, tex: 'cargo', g: 'pants', f: 1.3, like: 9, fit: 9, tier: 'tactico', note: 'Solo en Modo táctico.' }),
  I('z1', 'Tenis verde olivo', 'Tenis', { r: ['shoes'], fam: 'olive', L: 35, tex: 'piel sintética', f: 2.3 }),
  I('z2', 'Botas chukka café', 'Tenis', { r: ['shoes'], fam: 'brown', L: 35, tex: 'piel', f: 3.3 }),
  I('z3', 'Air Max 90 blancos', 'Tenis', { r: ['shoes'], fam: 'white', L: 95, tex: 'piel', f: 2 }),
  I('x1', 'Calcetines café', 'Calcetines', { r: ['socks'], fam: 'brown', L: 35, g: 'sock', tier: 'bonito', note: 'Solo 1 par.' }),
  I('x2', 'Calcetines crema', 'Calcetines', { r: ['socks'], fam: 'cream', L: 85, g: 'sock', tier: 'bonito', note: 'Solo 1 par.' }),
  I('x3', 'Calcetines negros', 'Calcetines', { r: ['socks'], fam: 'black', L: 10, note: 'Los de diario (unos 14 pares).' }),
  I('x4', 'Calcetines blancos', 'Calcetines', { r: ['socks'], fam: 'white', L: 90, like: 7, fit: 8, note: 'Unos 5 pares, ya viejos: de respaldo.' }),
  I('w1', 'Reloj dorado, carátula verde', 'Accesorio', { r: ['acc'], fam: 'brown', fit: 8, note: 'Te queda un poco grande; con el gym puede quedar mejor.' }),
  I('b1', 'Cinturón café de piel', 'Accesorio', { r: ['acc'], fam: 'brown' }),
  I('g1', 'Lentes', 'Accesorio', { r: ['acc'], fam: 'green' }),
  I('f1', 'Bufanda verde olivo', 'Accesorio', { r: ['scarf'], fam: 'olive', L: 25, tex: 'tejido' }),
  I('m1', 'Mochila The North Face', 'Tec', { r: ['tec'], fam: 'olive' }),
  I('m2', 'Termo Owala', 'Tec', { r: ['tec'], fam: 'sage' }),
];
const BY = Object.fromEntries(ITEMS.map(x => [x.id, x]));

const GROUPS = {
  top: { n: 'Playeras y camisas', th: 1 },
  ovs: { n: 'Overshirts', th: 3 },
  hoodie: { n: 'Hoodies', th: 4 },
  sweat: { n: 'Sudaderas y quarter-zips', th: 4 },
  knit: { n: 'Suéteres de punto', th: 3 },
  mock: { n: 'Suéteres cuello alto', th: 2 },
  light: { n: 'Chamarras ligeras', th: 8 },
  coat: { n: 'Puffers y abrigo', th: 15 },
  jeans: { n: 'Jeans oscuros', th: 6 },
  jeansL: { n: 'Pantalones claros', th: 4 },
  pants: { n: 'Pantalones de lona', th: 5 },
  sock: { n: 'Calcetines especiales', th: 1 },
};

const COLOR = { olive: 'verde olivo', brown: 'café', cream: 'crema', khaki: 'khaki', camel: 'camel', navy: 'azul marino', black: 'negro', gray: 'gris', charcoal: 'gris Oxford', white: 'blanco', ecru: 'crudo', denimL: 'mezclilla clara', denimD: 'mezclilla oscura', red: 'rojo', brick: 'rojo ladrillo', burgundy: 'vino', plum: 'ciruela', green: 'verde bosque', sage: 'verde salvia', silver: 'plateado' };
const ACCENT = new Set(['red', 'brick', 'burgundy', 'plum', 'green']);
const GREENS = { olive: 1, green: 1, sage: 1 };

// Compatibilidad entre colores (-2 choca … +2 combinación clásica)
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
  if (x.pal && !y.pal && x.pal.includes(y.fam)) v += 0.8; // repite un color del cuadro
  if (y.pal && !x.pal && y.pal.includes(x.fam)) v += 0.8;
  return v;
}

// ---------- Fechas ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);

// ---------- Modos y clima ----------
const MODES = {
  tec: { n: 'Tec', f: 2.3 },
  salida: { n: 'Salida', f: 2.6 },
  cita: { n: 'Cita', f: 3.4, mejor: true },
  evento: { n: 'Evento', f: 3.8, mejor: true },
  vanttec: { n: 'VantTec', f: 2.5 },
  tactico: { n: 'Modo táctico', f: 1.9 },
};
const CLIMA = {
  calor: { n: 'Calor', lo: 0, hi: 0.6 },
  templado: { n: 'Templado', lo: 0, hi: 1.7 },
  fresco: { n: 'Fresco', lo: 1.5, hi: 3.6 },
  frio: { n: 'Frío', lo: 3.4, hi: 6 },
};

// ---------- Estado de prendas ----------
const thOf = (it, ctx) => (ctx.th && ctx.th[it.g]) || (GROUPS[it.g] ? GROUPS[it.g].th : 99);
const st = (ctx, id) => ctx.items[id] || {};

// Disponibilidad dura: cesto, arreglo, no disponible hoy
function blocked(id, ctx) {
  const it = BY[id], s = st(ctx, id);
  if (s.basket) return 'En el cesto';
  const rep = s.repair ?? it.repair;
  if (rep) return 'En arreglo';
  if (s.unavail === ctx.date) return 'No disponible hoy';
  return '';
}

function worn(log, date) { return log.filter(e => e.date === date); }

// ¿Por qué no entra en las sugerencias automáticas? (regla suave que un pin puede saltar)
function soft(id, slot, ctx) {
  const it = BY[id], s = st(ctx, id);
  if (it.tier === 'fuera') return 'Fuera de recomendaciones';
  if (it.tier === 'vanttec' && ctx.mode !== 'vanttec') return 'Solo en eventos de VantTec';
  if (it.tier === 'tactico' && ctx.mode !== 'tactico') return 'Solo en Modo táctico';
  if (it.tier === 'bonito' && !ctx.mejor && it.r[0] !== 'socks') return 'Activa "Verme mejor" para usarla';
  if (slot === 'bottom') {
    const yest = worn(ctx.log, addDays(ctx.date, -1));
    if (yest.some(e => e.o.bottom === id)) return 'Lo usaste ayer';
    if ((s.wears || 0) >= thOf(it, ctx) + 2 + (s.snooze || 0)) return 'Ya toca lavarlo';
  }
  if ((slot === 'layer' || slot === 'outer') && it.g !== 'top' && (s.wears || 0) >= thOf(it, ctx) + (s.snooze || 0)) return 'Ya toca lavarla';
  return '';
}

// ---------- Puntuación ----------
const VIS = { open: 0.8, hood: 0.35, zip: 0.35, crew: 0.15, mock: 0 };
function score(o, ctx, why) {
  const base = BY[o.base], layer = o.layer ? BY[o.layer] : null, outer = o.outer ? BY[o.outer] : null;
  const bottom = BY[o.bottom], shoes = BY[o.shoes];
  let vb = layer ? VIS[layer.lt] : 1;
  if (layer && base.cat === 'Camisa' && (layer.lt === 'crew' || layer.lt === 'zip')) vb = 0.4; // cuello de camisa debajo
  const vl = layer ? (outer ? 0.8 : 1) : 0;
  const parts = [[base, vb], [bottom, 1], [shoes, 0.6]];
  if (layer) parts.push([layer, vl]);
  if (outer) parts.push([outer, 1]);
  if (ctx.mode === 'tec') parts.push([BY.m1, 0.3]);
  let s = 0;
  // Armonía de color
  let hs = 0, hw = 0, best = null;
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const [a, wa] = parts[i], [b, wb] = parts[j], w = wa * wb;
    if (!w) continue;
    const c = comp(a, b); hs += c * w; hw += w;
    if (a.r[0] !== 'tec' && b.r[0] !== 'tec' && w >= 0.3 && (!best || c * w > best.v)) best = { v: c * w, a, b, c };
  }
  s += hw ? (hs / hw) * 3 : 0;
  if (why && best && best.c >= 1.4) why.push(`${cap(cname(best.a))} con ${cname(best.b)}: ${best.c >= 1.8 ? 'combinación clásica' : 'combinan bien'}`);
  // Un solo color de acento
  const acc = new Set(parts.filter(([x, w]) => w >= 0.3 && ACCENT.has(x.fam)).map(([x]) => x.fam));
  if (acc.size > 1) s -= 2.5;
  // Un solo estampado de cuadros
  const plaid = parts.filter(([x, w]) => w >= 0.5 && x.pat === 'plaid').length;
  if (plaid > 1) s -= 4;
  if (plaid && parts.some(([x, w]) => w >= 0.5 && x.pat === 'graphic')) s -= 1;
  if (why && plaid === 1) { const pl = parts.find(([x]) => x.pat === 'plaid')[0]; const echo = parts.find(([x, w]) => x !== pl && w >= 0.5 && pl.pal.includes(x.fam) && x.r[0] !== 'shoes'); if (echo) why.push(`El ${COLOR[echo[0].fam]} de ${lower(echo[0].n)} repite un color del cuadro`); }
  // Demasiado verde
  let g = parts.reduce((t, [x, w]) => t + (GREENS[x.fam] ? Math.min(1, w + 0.2) : 0), 0);
  if (g > 2.6) s -= 1.5 * (g - 2.6);
  // Contraste arriba / abajo
  const torso = parts.filter(([x]) => x === base || x === layer || x === outer);
  const tw = torso.reduce((t, [, w]) => t + w, 0) || 1;
  const tL = torso.reduce((t, [x, w]) => t + x.L * w, 0) / tw;
  const dL = Math.abs(tL - bottom.L);
  if (dL < 12) s -= 1.2; else if (dL > 28) { s += 0.6; if (why) why.push(tL > bottom.L ? 'Arriba claro, abajo oscuro: buen contraste' : 'Arriba oscuro, abajo claro: buen contraste'); }
  // Prenda clara ajustada sola (te marca el abdomen)
  if (base.light && !layer && base.id !== 'c6') s -= 0.6;
  // Formalidad
  const fw = parts.filter(([x]) => x.r[0] !== 'tec');
  const F = fw.reduce((t, [x, w]) => t + x.f * (w || 0.2), 0) / fw.reduce((t, [, w]) => t + (w || 0.2), 0);
  const target = MODES[ctx.mode].f + (ctx.mejor ? 0.7 : 0);
  s -= 1.3 * Math.max(0, Math.abs(F - target) - 0.4);
  if (shoes.id === 'z3' && [base, layer, outer].some(x => x && x.f >= 4)) s -= 1.2;
  if (shoes.id === 'z2' && (bottom.fam === 'denimD' || bottom.fam === 'denimL' || bottom.fam === 'ecru')) { s += 0.2; }
  if (shoes.id === 'z2' && why && F >= 2.6) why.push('Botas y cinturón café de piel: el cuero hace juego');
  if (shoes.id === 'z1' && ACCENT.has(base.fam) && vb > 0.5 && (base.fam === 'red' || base.fam === 'brick')) s -= 1;
  // Clima
  const W = (layer ? layer.w : 0) + (outer ? outer.w : 0) + (base.w || 0) * 0.5;
  const cl = CLIMA[ctx.clima], wx = ctx.wx;
  const lo = cl.lo - (wx && wx.swing ? 0.8 : 0);
  if (W < lo) s -= 1.5 * (lo - W); if (W > cl.hi) s -= 1.5 * (W - cl.hi);
  if (wx && wx.swing && (layer || outer)) {
    // En la tarde te quitas las capas: la base sola también tiene que verse bien
    const alone = (comp(base, bottom) + comp(base, shoes) * 0.5) / 1.5;
    const dA = Math.abs(base.L - bottom.L);
    s += 1.2 * alone + (dA < 12 ? -0.8 : 0) - (base.light ? 0.4 : 0);
    if (outer && ['j1', 'j3', 'j4'].includes(outer.id) && wx.peak >= 25) s -= 1.2; // cargar un puffer todo el día
    if (layer && layer.lt === 'hood' && wx.peak >= 27) s -= 0.5;
    if ((layer && (layer.lt === 'open' || layer.lt === 'zip')) || (outer && outer.w <= 1.2)) s += 0.4;
    if (why && alone >= 1.2) why.push(`Empieza a ${wx.cold}° y sube a ${wx.peak}°: te quitas la capa y la base sola también combina`);
  }
  if (wx && (wx.wet || wx.puddles)) {
    // Lluvia hoy o charcos de ayer: los tenis blancos y el pantalón claro se manchan
    if (shoes.id === 'z3') s -= 0.9;
    if (bottom.fam === 'ecru' || bottom.fam === 'denimL') s -= 0.4;
    if (shoes.id === 'z2') { s += 0.4; if (why) why.push(wx.wet ? `${wx.rain}% de probabilidad de lluvia hoy: botas mejor que tenis blancos` : `Llovió ayer (${wx.prevMm} mm): habrá charcos, botas mejor que tenis blancos`); }
    if (wx.wet && outer && (outer.id === 'l2' || outer.id === 'j4')) s += 0.3;
  }
  // Gustos y talla
  for (const [x, w] of parts) { if (x.r[0] === 'tec') continue; const k = Math.max(w, 0.3); s += ((x.like - 8.5) * 0.3 + (x.fit - 8.5) * 0.35) * k; if (x.rare) s -= 0.8; }
  if (bottom.hem) s -= 0.2;
  // Rotación: premia lo que llevas días sin usar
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
  // Pantalón cerca de lavado
  const bs = st(ctx, bottom.id);
  if ((bs.wears || 0) >= thOf(bottom, ctx) + (bs.snooze || 0)) s -= 1.5;
  // Prendas bonitas cuando quieres verte mejor
  const sp = [base, layer, outer].filter(x => x && x.tier === 'bonito');
  if (ctx.mejor && sp.length) { s += 2.5 + 0.8 * (sp.length - 1); if (why) why.push(`Hoy toca verse mejor: ${lower(sp[0].n)}`); }
  // Aprende de tus favoritos
  const fav = ctx.favPairs || {};
  const ids = [o.base, o.layer, o.outer, o.bottom, o.shoes].filter(Boolean);
  let fb = 0;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) fb += fav[key(ids[i], ids[j])] ? 0.7 : 0;
  fb = Math.min(fb, 2.1); s += fb;
  if (why && fb >= 1.4) why.push('Se parece a combinaciones que marcaste como favoritas');
  if (why && W >= cl.lo && W <= cl.hi && (layer || outer)) why.push(`Capas pensadas para clima ${cl.n.toLowerCase()}`);
  return s;
}
const cname = x => x.pat === 'plaid' ? 'cuadros ' + x.pal.slice(0, 2).map(p => COLOR[p]).join(' y ') : COLOR[x.fam];
const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const lower = s => s[0].toLowerCase() + s.slice(1);
const sigOf = o => [o.base, o.layer || '-', o.outer || '-', o.bottom, o.shoes].join('/');

function favPairs(log) {
  const m = {};
  for (const e of log) if (e.fav) { const ids = [e.o.base, e.o.layer, e.o.outer, e.o.bottom, e.o.shoes].filter(Boolean); for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) m[key(ids[i], ids[j])] = 1; }
  return m;
}

// Candidatos por espacio (slot)
function cands(slot, ctx) {
  const pin = ctx.pins && ctx.pins[slot];
  if (pin !== undefined) return pin === null ? [null] : (blocked(pin, ctx) ? [] : [pin]);
  let list = ITEMS.filter(x => x.r.includes(slot) && !blocked(x.id, ctx) && !soft(x.id, slot, ctx)).map(x => x.id);
  if (ctx.mode === 'vanttec' && slot === 'base') list = list.filter(id => BY[id].tier === 'vanttec');
  if (ctx.mode === 'tactico' && slot === 'bottom') list = list.filter(id => id === 'p5');
  if (slot === 'layer' || slot === 'outer') list.push(null);
  return list;
}

function layerOk(b, l) {
  if (!l) return true;
  if (b === l) return false;
  const B = BY[b], L = BY[l];
  if (B.tier === 'vanttec' || B.id === 'c1' || B.id === 'c6') return false; // se ven solas, solo chamarra encima
  if (B.cat === 'Camisa') return L.lt === 'crew' || L.lt === 'zip';
  return true;
}

function generate(ctx) {
  ctx.favPairs = ctx.favPairs || favPairs(ctx.log);
  const recent = new Set();
  for (let k = 1; k <= 7; k++) for (const e of worn(ctx.log, addDays(ctx.date, -k))) recent.add(sigOf(e.o));
  const rej = new Set(ctx.rej || []);
  const C = { base: cands('base', ctx), layer: cands('layer', ctx), outer: cands('outer', ctx), bottom: cands('bottom', ctx), shoes: cands('shoes', ctx) };
  const cl = CLIMA[ctx.clima];
  const out = [], bestBy = { base: {}, layer: {}, outer: {}, bottom: {}, shoes: {} };
  for (const b of C.base) for (const l of C.layer) {
    if (!layerOk(b, l)) continue;
    if (ctx.clima === 'calor' && l && !(ctx.pins && ctx.pins.layer)) continue;
    if ((ctx.clima === 'fresco' || ctx.clima === 'frio') && !l && !(ctx.pins && 'layer' in ctx.pins) && BY[b].tier !== 'vanttec' && BY[b].id !== 'c1' && BY[b].id !== 'c6') continue;
    for (const ou of C.outer) {
      if (ctx.clima === 'calor' && ou && !(ctx.pins && ctx.pins.outer)) continue;
      if (ctx.clima === 'frio' && !ou && !(ctx.pins && 'outer' in ctx.pins)) continue;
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

// Elige con algo de azar entre los mejores (estable con la misma semilla)
function rng(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pick(list, seed) {
  if (!list.length) return null;
  const top = list.slice(0, 25), r = rng(seed), m = top[0].score;
  const ws = top.map(o => Math.exp((o.score - m) / 0.7));
  let x = r() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < top.length; i++) { x -= ws[i]; if (x <= 0) return top[i]; }
  return top[0];
}

// Calcetines, bufanda y accesorios
function finish(o, ctx) {
  const bottom = BY[o.bottom], shoes = BY[o.shoes];
  const free = id => !blocked(id, ctx);
  let socks = free('x3') ? 'x3' : 'x4', sockWhy = '';
  const opts = [];
  if (free('x1') && ['brown', 'denimD', 'denimL', 'olive'].includes(bottom.fam) && shoes.id !== 'z3') opts.push(['x1', bottom.fam === 'brown' || (shoes.id === 'z2' && bottom.fam !== 'olive') ? 2 : 1]);
  if (free('x2') && (['ecru', 'denimL', 'khaki'].includes(bottom.fam) || shoes.id === 'z3')) opts.push(['x2', bottom.fam === 'ecru' || (shoes.id === 'z3' && bottom.fam === 'denimL') ? 2 : 1]);
  opts.sort((a, b) => b[1] - a[1]);
  const best = opts[0];
  const core = [o.base, o.layer, o.outer, o.bottom, o.shoes].filter(Boolean).map(id => BY[id]);
  const F = core.reduce((t, x) => t + x.f, 0) / core.length;
  const since = id => { const l = st(ctx, id).last; return l ? diffDays(ctx.date, l) : 99; };
  let why = '';
  if (ctx.calc === true) why = best ? 'elegiste combinarlas' : '';
  else if (ctx.calc !== false && best) {
    if (ctx.mode === 'cita' || ctx.mode === 'evento') why = `es ${ctx.mode === 'cita' ? 'cita' : 'evento'}, vale la pena el detalle`;
    else if (ctx.mejor) why = 'hoy te quieres ver mejor y completan el outfit';
    else if (ctx.mode === 'salida' && F >= 2.6 && best[1] >= 2) why = 'salida con outfit arreglado y combinan perfecto';
    else if (ctx.mode !== 'tec' && best[1] >= 2 && since(best[0]) >= 14) why = since(best[0]) === 99 ? 'combinan perfecto con este pantalón y aún no las estrenas' : 'combinan perfecto y llevas dos semanas sin usarlas';
  }
  if (why && best) { socks = best[0]; sockWhy = `${socks === 'x1' ? 'Calcetas café' : 'Calcetas crema'}: ${why}`; }
  else if (ctx.calc === true) sockWhy = free('x1') || free('x2') ? 'Hoy las calcetas especiales no combinan con este pantalón' : 'Tus calcetas especiales están en el cesto';
  // Bufanda
  let scarf = null, scarfWhy = '';
  if ((ctx.clima === 'frio' || (ctx.clima === 'fresco' && o.outer)) && free('f1')) {
    const f = BY.f1, near = [o.outer, o.layer].filter(Boolean).map(id => BY[id]);
    const c = near.length ? near.reduce((t, x) => t + comp(f, x), 0) / near.length : 0.5;
    const greens = [o.base, o.layer, o.outer, o.shoes].filter(id => id && GREENS[BY[id].fam]).length;
    const red = [o.base, o.layer, o.outer].some(id => id && (BY[id].fam === 'red' || BY[id].fam === 'brick'));
    if (red) scarfWhy = 'Sin bufanda: verde y rojo juntos se ven navideños';
    else if (greens >= 2) scarfWhy = 'Sin bufanda: ya llevas suficiente verde';
    else if (c >= 0.7) { scarf = 'f1'; scarfWhy = `Bufanda: el verde olivo va con ${COLOR[near[0] ? near[0].fam : bottom.fam]}`; }
    else scarfWhy = 'Sin bufanda: no luce con estos colores';
  } else if (ctx.clima === 'frio' || ctx.clima === 'fresco') scarfWhy = blocked('f1', ctx) ? 'Bufanda no disponible' : 'Sin bufanda: no hace tanto frío';
  return Object.assign({}, o, { socks, scarf, sockWhy, scarfWhy });
}

// Resumen del clima de 6 am a 10 pm (sensación térmica)
function wxSummary(hrs, prevMm = 0) {
  const r = (a, f) => Math.round(f(...a));
  const morning = r(hrs.filter(x => x.h <= 9).map(x => x.a), Math.min);
  const peak = r(hrs.filter(x => x.h >= 12 && x.h <= 17).map(x => x.a), Math.max);
  const night = r(hrs.filter(x => x.h >= 19).map(x => x.a), Math.min);
  const cold = Math.min(morning, night), rain = Math.max(...hrs.map(x => x.p || 0));
  let clima = cold < 12 ? 'frio' : cold < 18 ? 'fresco' : cold < 24 ? 'templado' : 'calor';
  if (peak >= 29 && cold >= 19) clima = 'calor';
  const todayMm = Math.round(hrs.reduce((t, x) => t + (x.r || 0), 0) * 10) / 10;
  prevMm = Math.round(prevMm * 10) / 10;
  // wet: lloverá hoy · puddles: llovió ayer o en la madrugada, habrá charcos
  return { hrs, morning, peak, night, cold, rain, todayMm, prevMm, clima, swing: peak - cold >= 8 && peak >= 23, wet: rain >= 50 || todayMm >= 1, puddles: prevMm >= 2 };
}

function explain(o, ctx) { const why = []; score(o, ctx, why); return [...new Set(why)].slice(0, 4); }

const api = { wxSummary, ITEMS, BY, GROUPS, COLOR, MODES, CLIMA, ymd, parse, addDays, diffDays, blocked, soft, generate, pick, finish, explain, sigOf, thOf, comp, favPairs, layerOk };
if (typeof module !== 'undefined') module.exports = api; else root.Closet = api;
})(this);
