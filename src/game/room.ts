// Salih'in Atölyesi — yumuşak çizim, üç çeyrek açılı stüdyo. Koordinatlar 384×216 birimlik bir dünyada;
// her şey vektör olarak (yuvarlak köşe, degrade, yumuşak gölge) ekran çözünürlüğünde çizilir, piksel büyütme yok.
// Zemin y=74'ten başlar; mobilyalar taban izi (x, w, yBack, yFront) ve yükseklik (h) ile çizilir. Derinlik sırası yFront'a göre.

export const W = 384;
export const H = 216;
export const FLOOR_Y = 74;

type Ctx = CanvasRenderingContext2D;

export const P = {
  wallTop: '#b9cbb3', wallBottom: '#a6bb9f', leftWall: '#93aa8d', wains: '#8b5d3b', wainsDark: '#6c4429', wainsHi: '#a9764c',
  floorBack: '#c99a68', floorFront: '#b8834f', plank: 'rgba(96,56,26,0.20)',
  wood: '#8c5d39', woodTop: '#b07a4d', woodHi: '#c99263', woodDark: '#5e3b22',
  metal: '#5d5f6e', metalHi: '#8a8c9c', bezel: '#22212b', paper: '#f6efe1', ink: '#1d1a22',
  warm: '#f3a64a', cool: '#5ab4ff', red: '#d4574a', green: '#5e9c62', leaf: '#4f9a5c', leafHi: '#7cc47e', pot: '#c06b42',
  rug: '#33457a', rugIn: '#3f548f', rugEdge: '#e2b04f',
  shadow: 'rgba(70,40,18,0.22)',
};

export interface Footprint { x: number; w: number; yBack: number; yFront: number; }
export interface StationDef {
  id: string;
  group: string;
  box: { x: number; y: number; w: number; h: number };
  spot: { x: number; y: number };
  face: 'up' | 'down' | 'left' | 'right';
  focus: { x: number; y: number; zoom: number };
  /** panel: bir panel açar · room: bir kategori odasına geçer · door: atölyeye döner */
  kind?: 'panel' | 'room' | 'door';
  target?: string;
}

// Yürünemez alanlar
export const BLOCKS: Footprint[] = [
  { x: 44, w: 80, yBack: 74, yFront: 100 }, // kurgu masası
  { x: 146, w: 88, yBack: 74, yFront: 100 }, // ürün masası
  { x: 244, w: 42, yBack: 74, yFront: 96 }, // deney tezgâhı
  { x: 296, w: 38, yBack: 74, yFront: 96 }, // arcade
  { x: 342, w: 40, yBack: 74, yFront: 94 }, // kitaplık
  { x: 128, w: 124, yBack: 140, yFront: 168 }, // ortak masa
  { x: 140, w: 16, yBack: 168, yFront: 182 }, // sandalye 1
  { x: 224, w: 16, yBack: 168, yFront: 182 }, // sandalye 2
  { x: 106, w: 10, yBack: 150, yFront: 160 }, // ayaklı lamba
  { x: 14, w: 78, yBack: 170, yFront: 196 }, // müşteri tezgâhı
  { x: 292, w: 60, yBack: 152, yFront: 178 }, // yapay zekâ köşesi
  { x: 352, w: 22, yBack: 188, yFront: 202 }, // bitki
];

export const STATIONS: StationDef[] = [
  { id: 'ortak-monitor', group: 'ortak', box: { x: 170, y: 98, w: 40, h: 32 }, spot: { x: 190, y: 186 }, face: 'up', focus: { x: 190, y: 140, zoom: 1.5 } },
  { id: 'ortak-defter', group: 'ortak', box: { x: 134, y: 126, w: 26, h: 16 }, spot: { x: 122, y: 160 }, face: 'right', focus: { x: 160, y: 140, zoom: 1.5 } },
  { id: 'ortak-dosya', group: 'ortak', box: { x: 224, y: 124, w: 24, h: 18 }, spot: { x: 258, y: 160 }, face: 'left', focus: { x: 220, y: 140, zoom: 1.5 } },
  { id: 'urun', group: 'urun', box: { x: 156, y: 20, w: 68, h: 42 }, spot: { x: 190, y: 108 }, face: 'up', focus: { x: 190, y: 62, zoom: 1.45 } },
  { id: 'kurgu', group: 'kurgu', box: { x: 48, y: 28, w: 72, h: 32 }, spot: { x: 84, y: 108 }, face: 'up', focus: { x: 84, y: 66, zoom: 1.45 } },
  { id: 'deney', group: 'deney', box: { x: 246, y: 46, w: 38, h: 32 }, spot: { x: 264, y: 106 }, face: 'up', focus: { x: 266, y: 66, zoom: 1.45 } },
  { id: 'arcade', group: 'arcade', box: { x: 296, y: 26, w: 38, h: 70 }, spot: { x: 314, y: 106 }, face: 'up', focus: { x: 314, y: 66, zoom: 1.45 } },
  { id: 'kitaplik', group: 'kitaplik', box: { x: 342, y: 18, w: 40, h: 76 }, spot: { x: 362, y: 108 }, face: 'up', focus: { x: 350, y: 62, zoom: 1.45 } },
  { id: 'tezgah', group: 'tezgah', box: { x: 14, y: 138, w: 78, h: 58 }, spot: { x: 54, y: 160 }, face: 'down', focus: { x: 56, y: 168, zoom: 1.45 } },
  { id: 'yz', group: 'yz', box: { x: 292, y: 112, w: 60, h: 66 }, spot: { x: 322, y: 192 }, face: 'up', focus: { x: 322, y: 150, zoom: 1.45 } },
];

export const START = { x: 96, y: 130 };

// ---------- çizim yardımcıları ----------
function rr(c: Ctx, x: number, y: number, w: number, h: number, rad: number, fill: string | CanvasGradient) {
  c.beginPath(); c.roundRect(x, y, w, h, rad); c.fillStyle = fill; c.fill();
}
function lg(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g;
}
function rg(c: Ctx, x: number, y: number, r0: number, r1: number, stops: [number, string][]) {
  const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g;
}
function ell(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
}
function poly(c: Ctx, pts: number[], fill: string | CanvasGradient) {
  c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fillStyle = fill; c.fill();
}
function floorShadow(c: Ctx, x: number, y: number, w: number, d = 5) {
  ell(c, x + w / 2, y + 1, w / 2 + 3, d, rg(c, x + w / 2, y + 1, 0, w / 2 + 3, [[0, 'rgba(70,40,18,0.30)'], [1, 'rgba(70,40,18,0)']]));
}

function drawImg(c: Ctx, im: HTMLImageElement | null | undefined, x: number, y: number, w: number, h: number) {
  if (!im || !im.complete || !im.naturalWidth) { c.fillStyle = '#2a3347'; c.fillRect(x, y, w, h); return; }
  const prev = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  const ir = im.naturalWidth / im.naturalHeight, tr = w / h;
  let sx = 0, sy = 0, sw = im.naturalWidth, sh = im.naturalHeight;
  if (ir > tr) { sw = sh * tr; sx = (im.naturalWidth - sw) / 2; } else { sh = sw / tr; sy = 0; }
  c.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  c.imageSmoothingEnabled = prev;
}

// Mobilya gövdesi: üst yüz + ön yüz, yuvarlatılmış ve degradeli
function cabinet(c: Ctx, x: number, yBack: number, yFront: number, w: number, h: number, top = P.woodTop, front = P.wood) {
  floorShadow(c, x, yFront, w, 4);
  c.fillStyle = 'rgba(70,40,18,0.18)'; c.fillRect(x + 2, yFront - 1, w, 3);
  rr(c, x, yBack - h, w, yFront - yBack + 2, 1.6, lg(c, 0, yBack - h, 0, yFront - h, [[0, shade(top, 12)], [1, top]]));
  rr(c, x, yFront - h, w, h, 1.4, lg(c, 0, yFront - h, 0, yFront, [[0, front], [1, shade(front, -18)]]));
  c.fillStyle = 'rgba(255,240,215,0.35)'; c.fillRect(x + 1, yFront - h, w - 2, 0.7);
}
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function monitor(c: Ctx, x: number, y: number, w: number, h: number) {
  rr(c, x - 2, y - 2, w + 4, h + 4, 2, P.bezel);
  c.fillStyle = '#0d1220'; c.fillRect(x, y, w, h);
  rr(c, x + w / 2 - 2.5, y + h + 2, 5, 4, 0.8, P.metal);
  rr(c, x + w / 2 - 8, y + h + 5.5, 16, 2.2, 1.1, P.metalHi);
}

// ---------- Duvarlar ve zemin (önbelleğe alınan katman) ----------
export function drawBackground(c: Ctx, img: Record<string, HTMLImageElement | null>) {
  c.fillStyle = '#2a2230'; c.fillRect(0, 0, W, H);
  // arka duvar
  c.fillStyle = lg(c, 0, 0, 0, 46, [[0, shade(P.wallTop, -14)], [0.12, P.wallTop], [1, P.wallBottom]]); c.fillRect(40, 0, W - 40, 46);
  // lambri
  c.fillStyle = lg(c, 0, 44, 0, 74, [[0, P.wainsHi], [0.08, P.wains], [1, P.wainsDark]]); c.fillRect(40, 44, W - 40, 30);
  for (let x = 46; x < W - 6; x += 24) { rr(c, x, 49, 19, 18, 1.2, 'rgba(60,35,18,0.25)'); rr(c, x + 0.8, 49.8, 17.4, 16.4, 1, lg(c, 0, 49, 0, 66, [[0, '#94643f'], [1, '#7b4f30']])); }
  c.fillStyle = '#5a3820'; c.fillRect(40, 70, W - 40, 4);
  c.fillStyle = 'rgba(255,230,200,0.35)'; c.fillRect(40, 44, W - 40, 0.8);
  // sol duvar (perspektif)
  poly(c, [0, 0, 40, 0, 40, 74, 0, 114], lg(c, 0, 0, 40, 0, [[0, shade(P.leftWall, -18)], [1, P.leftWall]]));
  poly(c, [0, 84, 40, 44, 40, 74, 0, 114], lg(c, 0, 60, 40, 60, [[0, '#5d3a22'], [1, '#7a4e2f']]));
  poly(c, [0, 108, 40, 70, 40, 74, 0, 114], '#4b2e19');
  c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(39.4, 0, 1.2, 74);
  // kapı (sol duvar)
  poly(c, [12, 24, 30, 15, 30, 64, 12, 80], lg(c, 12, 0, 30, 0, [[0, '#6b4329'], [1, '#8a5a37']]));
  poly(c, [14, 27, 28, 20, 28, 40, 14, 46], 'rgba(255,255,255,0.07)');
  ell(c, 26, 46, 1.2, 1.4, '#e8c36a');
  // zemin
  poly(c, [0, 114, 40, 74, W, 74, W, H, 0, H], lg(c, 0, 74, 0, H, [[0, P.floorBack], [1, P.floorFront]]));
  c.save(); c.beginPath(); c.moveTo(0, 114); c.lineTo(40, 74); c.lineTo(W, 74); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.clip();
  c.strokeStyle = P.plank; c.lineWidth = 0.5;
  for (let row = 0, y = 74; y < H; row++, y += 9) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    for (let x = ((row % 3) * 23) - 10; x < W; x += 70) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 9); c.stroke(); }
    if (row % 2) { c.fillStyle = 'rgba(255,225,185,0.05)'; c.fillRect(0, y, W, 9); }
  }
  c.restore();
  // pencere
  rr(c, 49, 5, 52, 39, 2.5, '#f2ebe0');
  c.save(); c.beginPath(); c.roundRect(52, 8, 46, 33, 1.2); c.clip();
  c.fillStyle = lg(c, 0, 8, 0, 41, [[0, '#ffe3b2'], [0.55, '#ffc58f'], [1, '#f6a079']]); c.fillRect(52, 8, 46, 33);
  ell(c, 78, 27, 12, 12, rg(c, 78, 27, 0, 12, [[0, 'rgba(255,250,225,0.95)'], [0.35, 'rgba(255,240,190,0.7)'], [1, 'rgba(255,220,160,0)']]));
  ell(c, 78, 27, 4.5, 4.5, '#fff6d8');
  ell(c, 62, 15, 7, 1.6, 'rgba(255,255,255,0.7)'); ell(c, 89, 19, 6, 1.3, 'rgba(255,255,255,0.6)');
  c.beginPath(); c.moveTo(52, 41); for (let x = 52; x <= 98; x += 2) c.lineTo(x, 34 - 3 * Math.sin(x / 6) - 1.5 * Math.sin(x / 2.7)); c.lineTo(98, 41); c.closePath(); c.fillStyle = '#b48079'; c.fill();
  c.beginPath(); c.moveTo(52, 41); for (let x = 52; x <= 98; x += 2) c.lineTo(x, 37.5 - 2 * Math.sin(x / 4 + 1)); c.lineTo(98, 41); c.closePath(); c.fillStyle = '#8a5f68'; c.fill();
  c.restore();
  c.fillStyle = '#f2ebe0'; c.fillRect(74, 8, 2, 33); c.fillRect(52, 23.5, 46, 1.8);
  poly(c, [52, 8, 58, 8, 56, 41, 52, 41], 'rgba(255,255,255,0.35)'); poly(c, [92, 8, 98, 8, 98, 41, 94, 41], 'rgba(255,255,255,0.35)');
  rr(c, 47, 43, 56, 3, 1, '#e8dfcf');
  // pencere önü saksı
  rr(c, 53, 36, 7, 7, 1.2, P.pot); ell(c, 56.5, 33, 5, 4, P.leaf); ell(c, 55, 31, 2.5, 3, P.leafHi);
  // mantar pano
  rr(c, 104, 9, 34, 25, 1.5, '#7a5536'); rr(c, 105.5, 10.5, 31, 22, 1, lg(c, 0, 10, 0, 33, [[0, '#d2a774'], [1, '#bf915d']]));
  [[108, 13, 9, 8, P.paper], [119, 14, 8, 9, '#f6dc8e'], [128, 12.5, 7, 7, '#cfe8d8'], [109, 23, 11, 8, '#d5c7f0'], [123, 24, 10, 7, P.paper]].forEach(([x, y, w, h, col]) => { rr(c, x as number, y as number, w as number, h as number, 0.6, col as string); });
  [[112, 13.5, P.red], [122, 14.5, P.cool], [131, 13, P.red]].forEach(([x, y, col]) => ell(c, x as number, y as number, 0.9, 0.9, col as string));
  // saat
  ell(c, 146, 13, 6, 6, '#3b3440'); ell(c, 146, 13, 5, 5, '#f7f1e6');
  c.strokeStyle = '#3b3440'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(146, 13); c.lineTo(146, 9.5); c.moveTo(146, 13); c.lineTo(148.6, 13.6); c.stroke();
  // Renk Dalgası posteri
  rr(c, 158, 4, 18, 13, 1, '#2a2230'); drawImg(c, img.poster, 159.2, 5.2, 15.6, 10.6);
  // raf
  rr(c, 290, 17, 48, 2.4, 1, P.woodTop); c.fillStyle = 'rgba(70,40,18,0.25)'; c.fillRect(291, 19.4, 46, 1.5);
  const books = ['#7b5aa6', '#3f7a8a', '#c96f4a', '#d8c27a', '#4a6fb0', '#5f9a5b'];
  let bx = 293; books.forEach((col, i) => { const h = 8 + (i * 5) % 5; rr(c, bx, 17 - h, 3.6, h, 0.6, col); bx += 4.4; });
  rr(c, 322, 10, 8, 7, 1.2, P.pot); ell(c, 326, 8, 6, 4, P.leaf); ell(c, 324, 6.5, 3, 3, P.leafHi);
  // halı
  floorShadow(c, 108, 198, 168, 3);
  rr(c, 108, 128, 168, 70, 6, P.rugEdge);
  rr(c, 111, 131, 162, 64, 5, P.rug);
  rr(c, 117, 137, 150, 52, 4, P.rugIn);
  for (let i = 0; i < 6; i++) { const cx = 132 + i * 24, cy = 163; c.save(); c.translate(cx, cy); c.rotate(Math.PI / 4); rr(c, -4.5, -4.5, 9, 9, 1.5, 'rgba(226,176,79,0.55)'); rr(c, -2, -2, 4, 4, 1, '#f1cf86'); c.restore(); }
  // sol ön köşe: zemin süsü (paspas)
  rr(c, 100, 200, 34, 9, 3, 'rgba(120,80,50,0.35)');
}

// ---------- Mobilyalar ----------
export interface Drawable { sortY: number; draw: (c: Ctx, t: number, s: DrawState) => void; }
export interface DrawState { img: Record<string, HTMLImageElement | null>; wake: number; hot: string | null; reduce: boolean; video?: { slug: string; el: HTMLVideoElement } | null; }

function chair(c: Ctx, x: number, y: number) {
  floorShadow(c, x, y, 16, 3);
  c.strokeStyle = P.metal; c.lineWidth = 1.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x + 3, y); c.lineTo(x + 8, y - 6); c.lineTo(x + 13, y); c.moveTo(x + 8, y - 6); c.lineTo(x + 8, y - 9); c.stroke();
  rr(c, x, y - 12, 16, 5, 2.4, lg(c, 0, y - 12, 0, y - 7, [[0, '#4c5f86'], [1, '#34446a']]));
  rr(c, x + 1, y - 25, 14, 12, 3, lg(c, 0, y - 25, 0, y - 13, [[0, '#4c5f86'], [1, '#34446a']]));
  c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(x + 3, y - 24, 10, 1);
}
function plant(c: Ctx, x: number, y: number, big = 1) {
  floorShadow(c, x, y, 18 * big, 3);
  c.beginPath(); c.moveTo(x + 2 * big, y - 10 * big); c.lineTo(x + 16 * big, y - 10 * big); c.lineTo(x + 14 * big, y); c.lineTo(x + 4 * big, y); c.closePath();
  c.fillStyle = lg(c, x, 0, x + 18 * big, 0, [[0, shade(P.pot, 12)], [1, shade(P.pot, -20)]]); c.fill();
  const leaves: [number, number, number, number, number][] = [[9, -20, 7, 10, -0.4], [4, -16, 6, 8, -0.9], [14, -16, 6, 8, 0.9], [9, -27, 4, 8, 0.1], [12, -23, 4, 7, 0.6]];
  leaves.forEach(([lx, ly, rx, ry, rot], i) => { c.save(); c.translate(x + lx * big, y + ly * big); c.rotate(rot); ell(c, 0, 0, rx * big * 0.55, ry * big * 0.75, i % 2 ? P.leafHi : P.leaf); c.restore(); });
}

export function buildDrawables(): Drawable[] {
  const D: Drawable[] = [];
  // Kurgu masası (Film, tasarım ve web)
  D.push({ sortY: 100, draw: (c, t, s) => {
    cabinet(c, 44, 78, 100, 80, 20);
    for (let i = 0; i < 3; i++) rr(c, 50 + i * 24, 84, 20, 12, 1, 'rgba(60,35,18,0.18)');
    monitor(c, 50, 30, 34, 22); monitor(c, 90, 32, 28, 20);
    rr(c, 52, 61, 64, 7, 1.5, '#1d1a22');
    const cols = ['#f3a64a', '#8a6bd1', '#5ab4ff', '#6fbf73', '#e0705a'];
    let tx = 54; cols.forEach((col, i) => { const w = 8 + (i * 7) % 9; rr(c, tx, 62.4, w, 2, 0.8, col); rr(c, tx + 2, 65.2, Math.max(3, w - 4), 1.2, 0.6, 'rgba(224,112,90,0.8)'); tx += w + 1.4; });
    const ph = s.reduce ? 80 : 54 + ((t / 70) % 60); c.fillStyle = '#fff'; c.fillRect(ph, 60.5, 0.8, 8);
    // masa lambası
    c.strokeStyle = P.metalHi; c.lineWidth = 1; c.beginPath(); c.moveTo(114, 60); c.lineTo(114, 52); c.lineTo(110, 48); c.stroke();
    poly(c, [104, 46, 113, 44, 114, 49, 106, 51], P.warm); rr(c, 111, 59, 7, 2, 1, P.metal);
  } });
  // Ürün masası (Kendi ürünlerim)
  D.push({ sortY: 100, draw: (c) => {
    cabinet(c, 146, 78, 100, 88, 20);
    rr(c, 151, 83, 24, 13, 1, 'rgba(60,35,18,0.22)'); rr(c, 205, 83, 24, 13, 1, 'rgba(60,35,18,0.22)');
    ell(c, 163, 89.5, 1, 1, '#e8c36a'); ell(c, 217, 89.5, 1, 1, '#e8c36a');
    monitor(c, 158, 20, 64, 38);
    rr(c, 172, 64, 36, 3.2, 1.2, '#2b2833'); c.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 8; i++) c.fillRect(174 + i * 4, 64.8, 3, 0.6);
    rr(c, 214, 59, 6, 7, 1.4, P.red); c.strokeStyle = P.red; c.lineWidth = 1; c.beginPath(); c.arc(220.5, 62, 1.8, -1.3, 1.3); c.stroke();
    rr(c, 149, 57, 11, 9, 1, P.paper); c.fillStyle = '#9b917e'; c.fillRect(151, 59.5, 6, 0.7); c.fillRect(151, 61.5, 7, 0.7);
  } });
  // Deney tezgâhı (Araçlar ve deneyler): JPEG cihazı + takım panosu
  D.push({ sortY: 96, draw: (c) => {
    rr(c, 246, 20, 38, 22, 1.5, '#d9cdb5'); for (let yy = 23; yy < 40; yy += 3.5) for (let xx = 249; xx < 282; xx += 3.5) ell(c, xx, yy, 0.45, 0.45, '#b3a689');
    c.strokeStyle = '#5d5f6e'; c.lineWidth = 1.3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(252, 25); c.lineTo(252, 37); c.moveTo(259, 25); c.lineTo(262, 36); c.stroke();
    rr(c, 266, 24, 4, 12, 1.5, '#d4574a'); rr(c, 273, 27, 8, 4, 1.5, '#3f7a8a');
    cabinet(c, 244, 80, 96, 42, 16);
    rr(c, 249, 48, 32, 25, 2.5, lg(c, 0, 48, 0, 73, [[0, '#4a5a72'], [1, '#33415a']]));
    rr(c, 252, 51, 17, 17, 1, '#0f1622');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) rr(c, 252.5 + i * 4, 51.5 + j * 4, 3.6, 3.6, 0.5, i + j < 3 ? P.cool : '#2a6fa8');
    ell(c, 275, 55, 3, 3, P.warm); ell(c, 275, 55, 1, 1, '#33415a');
    rr(c, 271.5, 61, 7, 1.2, 0.6, '#8b97a8'); rr(c, 271.5, 64, 7, 1.2, 0.6, '#8b97a8');
    rr(c, 255, 73, 20, 3, 1, P.metal);
  } });
  // Arcade (Oyunlar)
  D.push({ sortY: 96, draw: (c, t, s) => {
    const x = 298, w = 34;
    floorShadow(c, x, 96, w, 4);
    rr(c, x, 24, w, 72, 4, lg(c, x, 0, x + w, 0, [[0, '#2a2050'], [0.5, '#3a2c6e'], [1, '#231a44']]));
    rr(c, x + 3, 28, w - 6, 8, 2, '#1b1436'); rr(c, x + 6, 30.5, w - 12, 3, 1.5, lg(c, x + 6, 0, x + w - 6, 0, [[0, '#ff7ad9'], [1, '#7ad1ff']]));
    monitor(c, x + 5, 40, w - 10, 22);
    rr(c, x + 2, 66, w - 4, 9, 2, '#2b2246');
    ell(c, x + 9, 70.5, 2.4, 2.4, '#ff6a6a'); c.fillStyle = '#3c3946'; c.fillRect(x + 8.4, 66.8, 1.2, 3);
    ell(c, x + 20, 70.5, 1.8, 1.8, P.cool); ell(c, x + 25.5, 70.5, 1.8, 1.8, P.warm);
    rr(c, x + 4, 78, w - 8, 16, 2, '#241e3a'); rr(c, x + 12, 83, 10, 5, 1.2, '#120f18');
    c.fillStyle = `rgba(255,122,217,${s.reduce ? 0.5 : 0.35 + 0.25 * Math.sin(t / 400)})`; c.fillRect(x, 24, 1.2, 72); c.fillRect(x + w - 1.2, 24, 1.2, 72);
  } });
  // Kitaplık (Eğitim ve ders ödevleri)
  D.push({ sortY: 94, draw: (c) => {
    const x = 342, w = 40;
    floorShadow(c, x, 94, w, 4);
    rr(c, x, 16, w, 78, 2, lg(c, x, 0, x + w, 0, [[0, '#7a4f30'], [1, '#93613b']]));
    rr(c, x + 2.5, 19, w - 5, 72, 1, '#5a3820');
    const shelfY = [36, 54, 72, 90];
    const pal = ['#c96f4a', '#3f7a8a', '#d8c27a', '#7b5aa6', '#5f9a5b', '#4a6fb0', '#e0d6c0', '#b0413e'];
    shelfY.forEach((sy, k) => {
      rr(c, x + 2, sy, w - 4, 2, 0.6, '#a87449');
      let bx = x + 4;
      for (let i = 0; i < 7 && bx < x + w - 6; i++) { const bw = 3 + ((i + k) % 3); const bh = 11 + ((i * 3 + k) % 5); const col = pal[(i + k * 3) % pal.length]; rr(c, bx, sy - bh, bw, bh, 0.6, col); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(bx + 0.6, sy - bh + 2, bw - 1.2, 0.6); bx += bw + 0.6; }
    });
    // mezuniyet kepi + diploma rulosu
    poly(c, [x + 26, 21.5, x + 34, 19, x + 38, 21.5, x + 30, 24], '#1d1a22'); rr(c, x + 29, 23, 5, 3, 0.8, '#1d1a22'); c.strokeStyle = P.warm; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x + 34, 21); c.lineTo(x + 36, 26); c.stroke();
  } });
  // Ayaklı lamba
  D.push({ sortY: 160, draw: (c) => {
    floorShadow(c, 104, 159, 16, 3);
    ell(c, 112, 158, 5, 1.6, P.metal);
    c.strokeStyle = P.metalHi; c.lineWidth = 1.2; c.beginPath(); c.moveTo(112, 158); c.lineTo(112, 120); c.stroke();
    poly(c, [104, 120, 120, 120, 117, 109, 107, 109], lg(c, 0, 109, 0, 120, [[0, '#ffd08a'], [1, P.warm]]));
  } });
  // Ortak masa
  D.push({ sortY: 168, draw: (c, t, s) => {
    cabinet(c, 128, 142, 168, 124, 18);
    rr(c, 132, 152, 4, 15, 1, P.woodDark); rr(c, 244, 152, 4, 15, 1, P.woodDark);
    monitor(c, 170, 98, 40, 26);
    // açık defter
    poly(c, [135, 131, 147, 129.5, 147, 141, 135, 142.5], P.paper); poly(c, [147, 129.5, 159, 131, 159, 142.5, 147, 141], '#fbf5ea');
    c.fillStyle = '#8a6bd1'; c.fillRect(137, 133.5, 7, 0.7); c.fillStyle = '#9b917e'; c.fillRect(137, 135.5, 8, 0.6); c.fillRect(137, 137.5, 6, 0.6); c.fillRect(149, 133.5, 7, 0.6);
    c.fillStyle = P.cool; c.fillRect(149, 135.5, 6, 0.7);
    c.strokeStyle = P.warm; c.lineWidth = 0.9; c.beginPath(); c.moveTo(160, 133); c.lineTo(160.5, 140); c.stroke();
    // dosyalar
    rr(c, 226, 127, 21, 4, 1, '#c9b38a'); rr(c, 225, 131, 23, 4, 1, '#ece1c8'); rr(c, 227, 135, 21, 4, 1, '#b7a27a');
    rr(c, 229, 125.5, 6, 2, 0.6, P.red); rr(c, 237, 125.5, 6, 2, 0.6, P.cool);
    // kupalar ve bitki
    rr(c, 214, 132, 6, 6, 1.4, '#f7f1e6'); ell(c, 217, 132.5, 2.4, 0.8, '#6b4a33');
    rr(c, 163, 135, 4.5, 5, 1.2, P.red);
    void t; void s;
  } });
  D.push({ sortY: 182, draw: (c) => chair(c, 140, 182) });
  D.push({ sortY: 182, draw: (c) => chair(c, 224, 182) });
  // Müşteri tezgâhı (İşletmeler için): tente, tezgâh, QR standı, pasta, oyuncak, ilaçlama şişesi
  D.push({ sortY: 196, draw: (c) => {
    const x = 14, w = 78;
    floorShadow(c, x, 196, w, 4);
    // direkler ve tente
    rr(c, x + 2, 140, 2.4, 40, 1, '#6c4429'); rr(c, x + w - 4.4, 140, 2.4, 40, 1, '#6c4429');
    for (let i = 0; i < 8; i++) { const sx = x - 2 + i * ((w + 4) / 8); c.beginPath(); c.moveTo(sx, 140); c.lineTo(sx + (w + 4) / 8, 140); c.lineTo(sx + (w + 4) / 8, 149); c.quadraticCurveTo(sx + (w + 4) / 16, 153, sx, 149); c.closePath(); c.fillStyle = i % 2 ? '#f6efe1' : '#d4574a'; c.fill(); }
    rr(c, x - 3, 137, w + 6, 4, 1.5, '#b8463b');
    rr(c, x + w / 2 - 15, 129, 30, 8, 2, '#1d1a22'); c.fillStyle = '#f3a64a'; c.font = 'bold 5px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AÇIK', x + w / 2, 133.4);
    cabinet(c, x, 172, 196, w, 16, '#d9c29a', '#b07a4d');
    for (let i = 0; i < 3; i++) rr(c, x + 5 + i * 24, 183, 20, 10, 1, 'rgba(60,35,18,0.18)');
    // tezgâh üstü ürünler
    rr(c, x + 6, 162, 9, 12, 1.2, '#f7f1e6'); rr(c, x + 7.5, 163.5, 6, 6, 0.5, '#1d1a22'); c.fillStyle = '#f7f1e6'; c.fillRect(x + 9, 165, 1.2, 1.2); c.fillRect(x + 11, 167, 1.2, 1.2); c.fillRect(x + 9, 167.5, 1, 1); // QR
    ell(c, x + 26, 172, 7, 2, '#e6dccb'); rr(c, x + 20.5, 164, 11, 7, 2, '#f2c6d0'); rr(c, x + 20.5, 164, 11, 2.4, 1.2, '#fff4f6'); ell(c, x + 26, 163.4, 1.3, 1.3, P.red); // pasta
    rr(c, x + 38, 163, 9, 9, 1.5, '#d8a35a'); ell(c, x + 40.5, 173, 2, 2, '#3a3442'); ell(c, x + 45, 173, 2, 2, '#3a3442'); rr(c, x + 40, 160, 5, 4, 1, '#c98a45'); // ahşap oyuncak araba
    rr(c, x + 53, 160, 6, 12, 2, '#5e9c62'); rr(c, x + 54.5, 157, 3, 3.5, 1, '#33414f'); // ilaçlama şişesi
    rr(c, x + 63, 163, 10, 9, 1.4, '#ffffff'); c.fillStyle = '#8a6bd1'; c.fillRect(x + 65, 165.5, 6, 0.8); c.fillRect(x + 65, 168, 4, 0.8); // randevu kartı
  } });
  // Yapay zekâ köşesi: büyük ekran + sinir ağı + küçük robot
  D.push({ sortY: 178, draw: (c, t, s) => {
    const x = 292;
    floorShadow(c, x, 178, 60, 4);
    cabinet(c, x, 160, 178, 60, 10, '#4a4566', '#38334f');
    rr(c, x + 4, 171, 52, 4, 1, 'rgba(0,0,0,0.18)');
    rr(c, x + 6, 112, 48, 34, 3, '#1b1836');
    rr(c, x + 8, 114, 44, 30, 2, lg(c, 0, 114, 0, 144, [[0, '#1f2a55'], [1, '#2a1f4f']]));
    const nodes = [[x + 14, 120], [x + 14, 129], [x + 14, 138], [x + 30, 124], [x + 30, 134], [x + 46, 129]];
    c.strokeStyle = 'rgba(122,209,255,0.55)'; c.lineWidth = 0.5;
    [[0, 3], [0, 4], [1, 3], [1, 4], [2, 3], [2, 4], [3, 5], [4, 5]].forEach(([a, b]) => { c.beginPath(); c.moveTo(nodes[a][0], nodes[a][1]); c.lineTo(nodes[b][0], nodes[b][1]); c.stroke(); });
    nodes.forEach(([nx, ny], i) => { const pulse = s.reduce ? 0.8 : 0.55 + 0.45 * Math.sin(t / 300 + i); ell(c, nx, ny, 2.1, 2.1, `rgba(${i === 5 ? '255,122,217' : '122,209,255'},${pulse})`); });
    rr(c, x + 28, 146, 4, 14, 1, P.metal);
    // robot
    rr(c, x + 40, 149, 12, 11, 3, '#f2f0f7'); rr(c, x + 42, 151.5, 8, 4.5, 2, '#1d1a22');
    ell(c, x + 44, 153.8, 1, 1, P.cool); ell(c, x + 48, 153.8, 1, 1, P.cool);
    c.strokeStyle = '#9a96ab'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x + 46, 149); c.lineTo(x + 46, 146); c.stroke(); ell(c, x + 46, 145.6, 1, 1, '#ff7ad9');
    // kedi koltukta değil, tezgâhın önünde uyuyor
  } });
  D.push({ sortY: 202, draw: (c) => plant(c, 352, 202, 1.25) });
  // Uyuyan kedi
  D.push({ sortY: 206, draw: (c, t, s) => {
    const br = s.reduce ? 0 : Math.sin(t / 700) * 0.4;
    ell(c, 290, 205, 9, 2, 'rgba(70,40,18,0.25)');
    ell(c, 290, 201.5, 8, 4.4 + br, '#4a4352'); ell(c, 296.5, 200, 3.6, 3.2, '#4a4352');
    poly(c, [294.5, 197.6, 295.5, 195, 297, 197.4], '#4a4352'); poly(c, [297, 197.3, 298.6, 195, 299, 197.8], '#4a4352');
    c.strokeStyle = '#4a4352'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(282.5, 202); c.quadraticCurveTo(279, 206, 285, 205.6); c.stroke();
  } });
  return D;
}

// ---------- Parlayan ekranlar (ışık katmanından sonra) ----------
export const SCREENS: { key: string; x: number; y: number; w: number; h: number; wake?: boolean }[] = [
  { key: 'kurgu1', x: 50, y: 30, w: 34, h: 22 },
  { key: 'kurgu2', x: 90, y: 32, w: 28, h: 20 },
  { key: 'urun', x: 158, y: 20, w: 64, h: 38 },
  { key: 'arcade', x: 303, y: 40, w: 24, h: 22 },
  { key: 'ortak', x: 170, y: 98, w: 40, h: 26, wake: true },
];
export function drawScreens(c: Ctx, s: DrawState) {
  for (const sc of SCREENS) {
    const a = sc.wake ? 0.15 + 0.85 * s.wake : 1;
    c.save(); c.beginPath(); c.roundRect(sc.x, sc.y, sc.w, sc.h, 0.8); c.clip();
    c.globalAlpha = a; drawImg(c, s.img[sc.key], sc.x, sc.y, sc.w, sc.h);
    c.globalAlpha = 1; c.fillStyle = lg(c, sc.x, sc.y, sc.x + sc.w, sc.y + sc.h, [[0, 'rgba(255,255,255,0.14)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.08)']]); c.fillRect(sc.x, sc.y, sc.w, sc.h);
    c.restore();
  }
}

// ---------- Işık ----------
export function drawLights(c: Ctx, s: DrawState, t: number) {
  c.save();
  // köşelerde yumuşak kararma
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = rg(c, W * 0.47, H * 0.58, H * 0.4, W * 0.66, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(120,96,120,0.5)']]);
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'screen';
  // pencereden düşen güneş huzmeleri
  const beam = (x0: number, x1: number, a: number) => {
    c.beginPath(); c.moveTo(x0, 42); c.lineTo(x1, 42); c.lineTo(x1 + 74, 210); c.lineTo(x0 + 74, 210); c.closePath();
    c.fillStyle = lg(c, 0, 42, 0, 210, [[0, `rgba(255,214,150,${a})`], [1, 'rgba(255,214,150,0)']]); c.fill();
  };
  beam(53, 73, 0.2); beam(77, 97, 0.16);
  const glow = (x: number, y: number, rad: number, col: string, a: number) => {
    c.fillStyle = rg(c, x, y, 0, rad, [[0, col.replace('A', String(a))], [1, col.replace('A', '0')]]); c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  glow(75, 25, 40, 'rgba(255,220,160,A)', 0.32);
  glow(112, 116, 60, 'rgba(243,166,74,A)', 0.2);
  glow(110, 50, 22, 'rgba(243,166,74,A)', 0.22);
  glow(315, 50, 34, 'rgba(255,122,217,A)', 0.14);
  glow(322, 128, 36, 'rgba(122,209,255,A)', 0.14);
  glow(190, 112, 26 + 20 * s.wake, 'rgba(90,180,255,A)', 0.05 + 0.18 * s.wake);
  if (!s.reduce) {
    for (let i = 0; i < 14; i++) { const p = ((t / 9000) + i * 0.137) % 1; const x = 58 + (i * 23) % 36 + p * 62, y = 50 + p * 145 + Math.sin(t / 900 + i) * 3; ell(c, x, y, 0.5, 0.5, 'rgba(255,240,200,0.6)'); }
  }
  c.restore();
}

// ---------- Karakter: yumuşak çizim, lacivert kapüşonlu, sakallı ----------
export function drawCharacter(c: Ctx, x: number, y: number, dir: string, frame: number, t = 0) {
  const moving = frame > 0;
  const phase = moving ? (frame % 4) / 4 * Math.PI * 2 + (t / 160) % (Math.PI * 2) * 0 : 0;
  const swing = moving ? Math.sin(phase + (t / 130)) : 0;
  const bob = moving ? Math.abs(Math.sin(t / 130)) * 0.8 : (Math.sin(t / 700) * 0.35);
  const side = dir === 'left' || dir === 'right';
  const flip = dir === 'left' ? -1 : 1;
  c.save();
  c.translate(x, y);
  ell(c, 0, 0, 7, 2, 'rgba(60,32,14,0.32)');
  c.translate(0, -bob);
  if (side) c.scale(flip, 1);
  const J = '#33477a', Jd = '#27385f', SH = '#f4efe6', HD = '#304373', HDd = '#253559', HDh = '#41579a', SK = '#e7b08a', SKd = '#cf9370', HR = '#2d1e16', BR = '#5c3a26';
  // bacaklar
  const leg = (lx: number, ang: number, back: boolean) => {
    c.save(); c.translate(lx, -11); c.rotate(ang);
    rr(c, -1.6, 0, 3.2, 9.5, 1.4, back ? Jd : J);
    rr(c, -2.2 + (side ? 0.8 : 0), 8.6, side ? 5 : 4.4, 2.4, 1.2, SH);
    c.restore();
  };
  if (side) { leg(0.5, swing * 0.45, true); leg(-0.5, -swing * 0.45, false); }
  else { leg(-2.6, 0, false); leg(2.6, 0, false); if (moving) { c.fillStyle = 'rgba(0,0,0,0)'; } }
  if (!side && moving) { /* önden yürürken bacaklar sırayla kısalır */ }
  // gövde
  rr(c, -6, -21, 12, 11.5, 3.5, lg(c, -6, 0, 6, 0, [[0, HDh], [0.5, HD], [1, HDd]]));
  if (dir === 'down' || side) {
    c.fillStyle = P.warm; c.fillRect(side ? 1.4 : -0.6, -20, 1.2, 10);
    c.strokeStyle = '#e8d29a'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-1.8, -20.5); c.lineTo(-2.2, -17); c.moveTo(1.8, -20.5); c.lineTo(2.2, -17); c.stroke();
  } else { rr(c, -4, -22, 8, 5, 2.4, HDd); }
  // kollar
  const arm = (ax: number, ang: number, back: boolean) => { c.save(); c.translate(ax, -19.5); c.rotate(ang); rr(c, -1.5, 0, 3, 8.5, 1.4, back ? HDd : HD); ell(c, 0, 9, 1.5, 1.4, SK); c.restore(); };
  if (side) { arm(0, -swing * 0.6, false); }
  else { arm(-6.4, moving ? swing * 0.25 : 0.06, false); arm(6.4, moving ? -swing * 0.25 : -0.06, false); }
  // baş
  rr(c, -1.6, -23.5, 3.2, 3, 1, SKd);
  ell(c, 0, -28, 5.4, 5.8, SK);
  if (dir === 'up') {
    ell(c, 0, -29, 5.8, 6, HR); ell(c, -1.5, -32, 2.6, 1.4, '#47311f');
  } else {
    // saç
    c.fillStyle = HR; c.beginPath(); c.ellipse(0, -30.4, 5.9, 4.3, 0, Math.PI * 0.95, Math.PI * 2.05); c.fill();
    ell(c, side ? -4.2 : -5, -28, 1.3, 2.6, HR); if (!side) ell(c, 5, -28, 1.3, 2.6, HR);
    ell(c, -1.8, -33.4, 2.2, 1, '#47311f');
    // sakal
    c.beginPath(); c.ellipse(side ? 1 : 0, -24.9, 4.2, 2.1, 0, 0, Math.PI); c.fillStyle = BR; c.fill();
    rr(c, (side ? 1 : 0) - 4.2, -25.6, 8.4, 1.0, 0.5, BR);
    // gözler ve kaşlar
    const ex = side ? 1.6 : 0;
    if (!side) { ell(c, -2 + ex, -28.4, 0.75, 0.95, '#1d1a22'); ell(c, 2 + ex, -28.4, 0.75, 0.95, '#1d1a22'); }
    else ell(c, 2.6, -28.4, 0.75, 0.95, '#1d1a22');
    c.strokeStyle = '#3a2618'; c.lineWidth = 0.6;
    c.beginPath(); if (!side) { c.moveTo(-3, -30); c.lineTo(-1.2, -30.2); c.moveTo(1.2, -30.2); c.lineTo(3, -30); } else { c.moveTo(1.6, -30.2); c.lineTo(3.6, -30); } c.stroke();
    ell(c, (side ? 1.6 : 0), -26.6, 0.9, 0.35, '#a3553f');
    // yanak
    ell(c, side ? 0 : -3, -27, 0.9, 0.6, 'rgba(222,120,100,0.25)'); if (!side) ell(c, 3, -27, 0.9, 0.6, 'rgba(222,120,100,0.25)');
  }
  c.restore();
}

// =====================================================================
// Kategori odaları: her proje kendi çerçevesinde (duvar) ya da kioskunda (zemin).
// =====================================================================
export interface RoomDef {
  id: string;
  stations: StationDef[];
  blocks: Footprint[];
  start: { x: number; y: number };
  drawBg: (c: Ctx, img: Record<string, HTMLImageElement | null>) => void;
  drawables: Drawable[];
  drawOver?: (c: Ctx, s: DrawState, t: number) => void;
  lights: (c: Ctx, s: DrawState, t: number) => void;
}
export interface GalleryItem { slug: string; title: string; imgKey: string; imgKeys: string[]; }

// Merkez atölye (hol): köşeler kategori odalarına açılan kapılardır
const HUB_DOORS: Record<string, string> = { urun: 'urunler', kurgu: 'tasarim-video', deney: 'gelistirici', arcade: 'oyunlar', kitaplik: 'egitim', tezgah: 'musteri', yz: 'yapay-zeka', 'ortak-dosya': 'ortak' };
export function hubRoom(): RoomDef {
  const stations = STATIONS.map((s) => (HUB_DOORS[s.id] ? { ...s, kind: 'room' as const, target: HUB_DOORS[s.id] } : { ...s, kind: 'panel' as const, target: 'ortak' }));
  const drawables = buildDrawables();
  return { id: 'hub', stations, blocks: BLOCKS, start: START, drawBg: drawBackground, drawables, drawOver: (c, s) => drawScreens(c, s), lights: drawLights };
}
export const hubDoorOf = (cat: string) => Object.entries(HUB_DOORS).find(([, v]) => v === cat)?.[0] ?? null;

function wrapText(c: Ctx, text: string, maxW: number, maxLines: number) {
  const words = text.split(/\s+/); const lines: string[] = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
  return lines;
}
function plaque(c: Ctx, cx: number, y: number, w: number, text: string) {
  c.save(); c.font = '700 3.3px "Atkinson Hyperlegible Next", system-ui, sans-serif';
  const lines = wrapText(c, text, w - 3, 2); const h = 2.4 + lines.length * 3.9;
  rr(c, cx - w / 2, y, w, h, 1.4, '#fffaf1'); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(cx - w / 2 + 1, y + h, w - 2, 0.7);
  c.fillStyle = '#1d1a22'; c.textAlign = 'center'; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, cx, y + 1.3 + i * 3.9));
  c.restore();
}

// Ekranda proje oynar: önündeysen videosu, değilse görüntüleri yavaşça yakınlaşarak sırayla akar.
function cover(c: Ctx, src: CanvasImageSource, iw: number, ih: number, x: number, y: number, w: number, h: number, z = 1, px = 0.5) {
  const ir = iw / ih, tr = w / h;
  let sw = iw, sh = ih; if (ir > tr) sw = ih * tr; else sh = iw / tr;
  sw /= z; sh /= z;
  const sx = (iw - sw) * px, sy = Math.min((ih - sh) * 0.15, ih - sh);
  c.drawImage(src, sx, Math.max(0, sy), sw, sh, x, y, w, h);
}
const ready = (im: HTMLImageElement | null | undefined): im is HTMLImageElement => !!im && im.complete && im.naturalWidth > 0;
function screen(c: Ctx, s: DrawState, it: GalleryItem, x: number, y: number, w: number, h: number, colors: [string, string], t: number) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  const v = s.video && s.video.slug === it.slug ? s.video.el : null;
  if (v && v.readyState >= 2 && v.videoWidth) {
    c.fillStyle = '#000'; c.fillRect(x, y, w, h);
    const vr = v.videoWidth / v.videoHeight;
    if (vr < w / h) { const dw = h * vr; c.drawImage(v, x + (w - dw) / 2, y, dw, h); } else cover(c, v, v.videoWidth, v.videoHeight, x, y, w, h, 1, 0.5);
    // oynuyor işareti
    c.fillStyle = 'rgba(212,87,74,0.95)'; c.beginPath(); c.arc(x + 3, y + 3, 1.2, 0, Math.PI * 2); c.fill();
    c.restore(); return;
  }
  const ims = it.imgKeys.map((k) => s.img[k]).filter(ready);
  if (!ims.length) { c.restore(); card(c, null, x, y, w, h, colors, it.title); return; }
  const hotHere = s.hot === `p:${it.slug}`;
  const period = hotHere ? 2600 : 4200, fadeT = 700;
  const seed = it.slug.length * 977;
  const tt = s.reduce ? 0 : t + seed;
  const i = Math.floor(tt / period) % ims.length, k = (tt % period) / period;
  const zoomOf = (kk: number) => (s.reduce ? 1 : 1 + 0.12 * kk);
  const panOf = (n: number, kk: number) => (s.reduce ? 0.5 : n % 2 ? 0.2 + 0.6 * kk : 0.8 - 0.6 * kk);
  const a = ims[i];
  cover(c, a, a.naturalWidth, a.naturalHeight, x, y, w, h, zoomOf(k), panOf(i, k));
  if (ims.length > 1 && !s.reduce && (tt % period) > period - fadeT) {
    const b = ims[(i + 1) % ims.length]; c.globalAlpha = ((tt % period) - (period - fadeT)) / fadeT;
    cover(c, b, b.naturalWidth, b.naturalHeight, x, y, w, h, zoomOf(0), panOf(i + 1, 0)); c.globalAlpha = 1;
  }
  if (ims.length > 1) { for (let d = 0; d < ims.length; d++) { c.fillStyle = d === i ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(x + w / 2 + (d - (ims.length - 1) / 2) * 2.2, y + h - 1.6, 0.6, 0, Math.PI * 2); c.fill(); } }
  c.restore();
}

// Görseli olmayan proje: kategori renginde kart + baş harfler
function card(c: Ctx, im: HTMLImageElement | null | undefined, x: number, y: number, w: number, h: number, colors: [string, string], title: string) {
  if (im && im.complete && im.naturalWidth) { drawImg(c, im, x, y, w, h); return; }
  c.fillStyle = lg(c, x, y, x + w, y + h, [[0, colors[0]], [1, colors[1]]]); c.fillRect(x, y, w, h);
  c.fillStyle = rg(c, x + w * 0.8, y, 0, w, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(x, y, w, h);
  const ini = title.split(/\s+/).filter((t) => /[A-Za-zÇĞİÖŞÜçğıöşü0-9]/.test(t[0] ?? '')).slice(0, 2).map((t) => t[0].toLocaleUpperCase('tr')).join('');
  c.save(); c.fillStyle = 'rgba(255,255,255,0.95)'; c.font = `800 ${Math.min(h * 0.45, w * 0.32)}px "Bricolage Grotesque", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ini, x + w / 2, y + h / 2 + 0.5); c.restore();
}

export function galleryRoom(id: string, title: string, colors: [string, string], items: GalleryItem[]): RoomDef {
  const [c1, c2] = colors;
  const stations: StationDef[] = [];
  const blocks: Footprint[] = [{ x: 352, w: 22, yBack: 188, yFront: 202 }];
  const drawables: Drawable[] = [];
  const nWall = Math.min(items.length, 6);
  const wall = items.slice(0, nWall), floor = items.slice(nWall);
  // duvar çerçeveleri: ortalanmış sıra
  const fw = 42, fh = 28, gap = 12, startX = 40 + (344 - (nWall * fw + (nWall - 1) * gap)) / 2;
  wall.forEach((it, i) => {
    const x = startX + i * (fw + gap), y = 6;
    stations.push({ id: `p:${it.slug}`, group: id, box: { x: x - 2, y: y - 2, w: fw + 4, h: fh + 14 }, spot: { x: x + fw / 2, y: 108 }, face: 'up', focus: { x: x + fw / 2, y: 40, zoom: 1.6 }, kind: 'panel', target: `p:${it.slug}` });
    drawables.push({ sortY: 70, draw: (c, t, s) => {
      c.fillStyle = 'rgba(40,20,10,0.25)'; c.fillRect(x + 1.5, y + 1.5, fw, fh);
      rr(c, x - 2, y - 2, fw + 4, fh + 4, 1.6, lg(c, x, y, x + fw, y + fh, [[0, '#d9b98a'], [1, '#a77d4c']]));
      rr(c, x - 0.6, y - 0.6, fw + 1.2, fh + 1.2, 0.8, '#fffaf1');
      screen(c, s, it, x, y, fw, fh, colors, t);
      c.fillStyle = lg(c, x, y, x + fw, y + fh, [[0, 'rgba(255,255,255,0.16)'], [0.45, 'rgba(255,255,255,0)']]); c.fillRect(x, y, fw, fh);
      plaque(c, x + fw / 2, y + fh + 3.2, fw + 2, it.title);
      c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = rg(c, x + fw / 2, y - 6, 0, 30, [[0, 'rgba(255,230,180,0.35)'], [1, 'rgba(255,230,180,0)']]); c.fillRect(x - 10, y - 8, fw + 20, fh + 24); c.restore();
      void t;
    } });
  });
  // zemin kioskları: iki sıra, sıra başına en çok 5
  const rows = [floor.slice(0, 5), floor.slice(5, 10)];
  rows.forEach((row, r) => {
    const yFront = r === 0 ? 140 : 184;
    const kw = 30, kgap = 36, sx = (W - (row.length * kw + (row.length - 1) * kgap)) / 2 + 8;
    row.forEach((it, j) => {
      const x = sx + j * (kw + kgap);
      blocks.push({ x: x + 2, w: kw - 4, yBack: yFront - 8, yFront });
      stations.push({ id: `p:${it.slug}`, group: id, box: { x: x - 1, y: yFront - 44, w: kw + 2, h: 44 }, spot: { x: x + kw / 2, y: yFront + 11 }, face: 'up', focus: { x: x + kw / 2, y: yFront - 26, zoom: 1.6 }, kind: 'panel', target: `p:${it.slug}` });
      drawables.push({ sortY: yFront, draw: (c, t, s) => {
        floorShadow(c, x + 2, yFront, kw - 4, 4);
        cabinet(c, x + 4, yFront - 8, yFront, kw - 8, 12, '#efe6d6', '#d8cbb3');
        rr(c, x + kw / 2 - 1.2, yFront - 24, 2.4, 12, 1, P.metal);
        rr(c, x - 1, yFront - 44, kw + 2, 22, 2, '#1d1a22');
        screen(c, s, it, x + 0.6, yFront - 42.4, kw - 1.2, 18.8, colors, t);
        c.fillStyle = lg(c, x, yFront - 44, x + kw, yFront - 22, [[0, 'rgba(255,255,255,0.18)'], [0.5, 'rgba(255,255,255,0)']]); c.fillRect(x + 0.6, yFront - 42.4, kw - 1.2, 18.8);
        plaque(c, x + kw / 2, yFront - 20.4, kw + 6, it.title);
        void t;
      } });
    });
  });
  // dönüş kapısı (sol duvar)
  stations.push({ id: 'kapi', group: id, box: { x: 10, y: 22, w: 22, h: 58 }, spot: { x: 30, y: 116 }, face: 'left', focus: { x: 40, y: 60, zoom: 1.3 }, kind: 'door', target: 'hub' });
  drawables.push({ sortY: 205, draw: (c) => plant(c, 352, 202, 1.2) });
  const drawBg = (c: Ctx) => {
    c.fillStyle = '#2a2230'; c.fillRect(0, 0, W, H);
    c.fillStyle = lg(c, 0, 0, 0, 46, [[0, shade(c1, -30)], [0.15, c1], [1, shade(c1, -12)]]); c.fillRect(40, 0, W - 40, 46);
    c.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 50; x < W; x += 16) c.fillRect(x, 0, 6, 46);
    c.fillStyle = lg(c, 0, 44, 0, 74, [[0, '#f2ead9'], [1, '#d6c7aa']]); c.fillRect(40, 44, W - 40, 30);
    c.fillStyle = '#8a6a48'; c.fillRect(40, 44, W - 40, 1.2); c.fillRect(40, 70, W - 40, 4);
    poly(c, [0, 0, 40, 0, 40, 74, 0, 114], lg(c, 0, 0, 40, 0, [[0, shade(c1, -45)], [1, shade(c1, -25)]]));
    poly(c, [0, 84, 40, 44, 40, 74, 0, 114], lg(c, 0, 60, 40, 60, [[0, '#cbbb9c'], [1, '#e3d6bb']]));
    poly(c, [0, 108, 40, 70, 40, 74, 0, 114], '#6b5238');
    poly(c, [12, 24, 30, 15, 30, 64, 12, 80], lg(c, 12, 0, 30, 0, [[0, '#6b4329'], [1, '#8a5a37']]));
    poly(c, [14, 27, 28, 20, 28, 40, 14, 46], 'rgba(255,255,255,0.08)'); ell(c, 26, 46, 1.2, 1.4, '#e8c36a');
    poly(c, [0, 114, 40, 74, W, 74, W, H, 0, H], lg(c, 0, 74, 0, H, [[0, P.floorBack], [1, P.floorFront]]));
    c.save(); c.beginPath(); c.moveTo(0, 114); c.lineTo(40, 74); c.lineTo(W, 74); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.clip();
    c.strokeStyle = P.plank; c.lineWidth = 0.5;
    for (let row = 0, y = 74; y < H; row++, y += 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); for (let x = ((row % 3) * 23) - 10; x < W; x += 70) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 9); c.stroke(); } }
    c.restore();
    rr(c, 70, 112, 280, 92, 8, shade(c2, -40)); rr(c, 73, 115, 274, 86, 7, lg(c, 0, 115, 0, 201, [[0, shade(c2, -20)], [1, shade(c2, -35)]]));
    c.save(); c.font = '800 7px "Bricolage Grotesque", system-ui, sans-serif'; const tw = c.measureText(title).width + 14;
    rr(c, 211 - tw / 2, 48, tw, 13, 6.5, '#1d1a22'); c.fillStyle = '#fffaf1'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, 211, 54.8);
    c.restore();
  };
  const lights = (c: Ctx, s: DrawState) => {
    c.save(); c.globalCompositeOperation = 'multiply';
    c.fillStyle = rg(c, W * 0.5, H * 0.55, H * 0.45, W * 0.7, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(110,90,120,0.45)']]); c.fillRect(0, 0, W, H);
    c.restore(); void s;
  };
  return { id, stations, blocks, start: { x: 44, y: 124 }, drawBg, drawables, lights };
}
