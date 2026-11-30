// Salih'in Atölyesi — 384×216 mantıksal piksellik, üç çeyrek açılı ürün geliştirme stüdyosu.
// Zemin y=74'ten başlar; her mobilya bir taban izi (x, w, yBack, yFront) ve yükseklik (h) ile çizilir:
// üst yüz (x, yBack-h … yFront-h), ön yüz (x, yFront-h … yFront). Derinlik sırası yFront'a göre.

export const W = 384;
export const H = 216;
export const FLOOR_Y = 74;

type Ctx = CanvasRenderingContext2D;
const r = (c: Ctx, x: number, y: number, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(x, y, w, h); };

// İkindi ışığı: adaçayı sıvalı duvar, bal rengi meşe zemin, lacivert-kehribar halı.
export const P = {
  ink: '#1b1722', back: '#5d7a70', backLo: '#557168', backHi: '#6a887d', left: '#45604f', leftHi: '#4d6a59',
  trim: '#6b4428', trimHi: '#8a5c38', floorA: '#b07a46', floorB: '#a87240', floorLine: '#7d5130', floorHi: '#c08a53',
  wood: '#7d5232', woodTop: '#9a6a40', woodHi: '#b5824f', woodDark: '#4e321e', metal: '#5b5866', metalHi: '#7a7788',
  screen: '#0b0f17', bezel: '#1f1d26', cool: '#5ab4ff', warm: '#f0a84a', paper: '#f1e7d0', red: '#c4584a', green: '#5f9a5b',
  rugA: '#2f3f6b', rugB: '#3a4d80', rugEdge: '#d9a441', plant: '#4f8a5b', plantHi: '#74b874', pot: '#b0663f',
  shadow: 'rgba(60,30,12,0.28)',
};

export interface Footprint { x: number; w: number; yBack: number; yFront: number; }
export interface StationDef {
  id: string; // ortak-monitor | ortak-defter | ortak-dosya | urun | kurgu | arcade | deney
  group: 'ortak' | 'urun' | 'kurgu' | 'oyun';
  // vurgulanacak alan (ekran koordinatı) ve karakterin duracağı nokta
  box: { x: number; y: number; w: number; h: number };
  spot: { x: number; y: number };
  face: 'up' | 'down' | 'left' | 'right';
  focus: { x: number; y: number; zoom: number };
}

// Yürünemez alanlar (taban izleri + küçük pay)
export const BLOCKS: Footprint[] = [
  { x: 44, w: 80, yBack: 74, yFront: 100 }, // kurgu masası
  { x: 146, w: 88, yBack: 74, yFront: 100 }, // ürün masası
  { x: 244, w: 42, yBack: 74, yFront: 96 }, // deney sehpası
  { x: 296, w: 38, yBack: 74, yFront: 96 }, // arcade
  { x: 344, w: 36, yBack: 74, yFront: 92 }, // raf dolabı
  { x: 128, w: 124, yBack: 140, yFront: 168 }, // ortak masa
  { x: 140, w: 16, yBack: 166, yFront: 182 }, // sandalye 1
  { x: 224, w: 16, yBack: 166, yFront: 182 }, // sandalye 2
  { x: 106, w: 10, yBack: 150, yFront: 160 }, // ayaklı lamba
  { x: 350, w: 20, yBack: 186, yFront: 200 }, // bitki sağ
  { x: 6, w: 18, yBack: 192, yFront: 206 }, // bitki sol
  { x: 300, w: 46, yBack: 150, yFront: 176 }, // koltuk
];

export const STATIONS: StationDef[] = [
  { id: 'ortak-monitor', group: 'ortak', box: { x: 170, y: 100, w: 40, h: 30 }, spot: { x: 190, y: 186 }, face: 'up', focus: { x: 190, y: 140, zoom: 1.5 } },
  { id: 'ortak-defter', group: 'ortak', box: { x: 134, y: 126, w: 26, h: 16 }, spot: { x: 122, y: 160 }, face: 'right', focus: { x: 160, y: 140, zoom: 1.5 } },
  { id: 'ortak-dosya', group: 'ortak', box: { x: 224, y: 124, w: 24, h: 18 }, spot: { x: 258, y: 160 }, face: 'left', focus: { x: 220, y: 140, zoom: 1.5 } },
  { id: 'urun', group: 'urun', box: { x: 156, y: 22, w: 68, h: 40 }, spot: { x: 190, y: 108 }, face: 'up', focus: { x: 190, y: 62, zoom: 1.45 } },
  { id: 'kurgu', group: 'kurgu', box: { x: 48, y: 30, w: 72, h: 30 }, spot: { x: 84, y: 108 }, face: 'up', focus: { x: 84, y: 66, zoom: 1.45 } },
  { id: 'deney', group: 'oyun', box: { x: 246, y: 48, w: 38, h: 30 }, spot: { x: 264, y: 106 }, face: 'up', focus: { x: 290, y: 66, zoom: 1.45 } },
  { id: 'arcade', group: 'oyun', box: { x: 296, y: 30, w: 38, h: 64 }, spot: { x: 314, y: 106 }, face: 'up', focus: { x: 300, y: 66, zoom: 1.45 } },
];

export const START = { x: 72, y: 150 };

// ---------- Duvarlar ve zemin (statik katman) ----------
export function drawBackground(c: Ctx, img: Record<string, HTMLImageElement | null>) {
  r(c, 0, 0, W, H, P.ink);
  const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  // Arka duvar: sıva dokusu
  r(c, 40, 0, W - 40, FLOOR_Y, P.back);
  for (let y = 0; y < 44; y++) for (let x = 40; x < W; x += 2) { const v = hash(x, y); if (v > 0.975) r(c, x, y, 1, 1, P.backHi); else if (v < 0.02) r(c, x, y, 1, 1, P.backLo); }
  r(c, 40, 0, W - 40, 2, '#4c665d'); // tavan gölgesi
  // Ahşap lambri (alt duvar)
  r(c, 40, 44, W - 40, 26, P.wood); r(c, 40, 44, W - 40, 2, P.trimHi); r(c, 40, 46, W - 40, 1, P.woodDark);
  for (let x = 44; x < W - 4; x += 22) { r(c, x, 49, 18, 17, '#86583a'); r(c, x, 49, 18, 1, P.woodDark); r(c, x, 49, 1, 17, P.woodDark); r(c, x + 17, 50, 1, 16, P.woodHi); r(c, x + 1, 65, 17, 1, P.woodHi); }
  r(c, 40, 68, W - 40, 6, P.woodDark); r(c, 40, 68, W - 40, 1, P.trim);
  // Sol duvar (perspektif): (0,0)-(40,0)-(40,74)-(0,114)
  for (let y = 0; y < 114; y++) {
    const xEnd = y <= 74 ? 40 : Math.max(0, 40 - (y - 74));
    if (xEnd > 0) r(c, 0, y, xEnd, 1, y % 7 === 0 ? P.left : P.leftHi);
  }
  r(c, 39, 0, 1, 74, '#3d5546'); // köşe çizgisi
  // sol duvar lambrisi (eğik)
  for (let i = 0; i < 40; i++) { r(c, 40 - i - 1, 44 + i, 1, 26, i % 4 === 0 ? P.woodDark : P.wood); r(c, 40 - i - 1, 44 + i, 1, 2, P.trimHi); r(c, 40 - i - 1, 68 + i, 1, 6, P.woodDark); }
  // Sol duvardaki kapı
  for (let i = 0; i < 18; i++) { r(c, 12 + i, 26 + Math.floor(i * 0.9), 1, 52 - Math.floor(i * 0.2), i < 2 || i > 15 ? P.woodDark : i % 5 === 0 ? '#6a4429' : '#7a4f30'); }
  r(c, 26, 56, 2, 3, '#e8c36a');
  // Zemin: bal rengi meşe tahtalar, tahta başına ton farkı
  for (let y = FLOOR_Y; y < H; y++) {
    const xStart = y < 114 ? Math.max(0, 40 - (y - 74)) : 0;
    r(c, xStart, y, W - xStart, 1, (Math.floor((y - FLOOR_Y) / 8) % 2) ? P.floorA : P.floorB);
  }
  for (let row = 0, y = FLOOR_Y; y < H; row++, y += 8) {
    const xStart = y < 114 ? Math.max(0, 40 - (y - 74)) : 0;
    const off = (row % 3) * 22;
    for (let x = xStart - 66 + off; x < W; x += 66) {
      const v = hash(row, x);
      if (v > 0.55) { c.fillStyle = v > 0.8 ? 'rgba(255,220,170,0.10)' : 'rgba(80,40,15,0.10)'; c.fillRect(Math.max(xStart, x), y, 66, 8); }
      if (x > xStart) r(c, x, y + 1, 1, 7, P.floorLine);
      if (v < 0.3) r(c, Math.max(xStart, x) + 20, y + 4, 6, 1, '#9b6838'); // damar
    }
    r(c, xStart, y + 7, W - xStart, 1, P.floorLine);
    r(c, xStart, y, W - xStart, 1, P.floorHi);
  }

  // Pencere: ikindi güneşi, uzak tepeler
  r(c, 50, 6, 50, 36, P.trim); r(c, 50, 6, 50, 1, P.trimHi);
  const sky = ['#f7d9a0', '#f6cc8e', '#f4bb7c', '#f2a86e', '#ee9463'];
  for (let i = 0; i < 32; i++) r(c, 52, 8 + i, 46, 1, sky[Math.min(4, Math.floor(i / 6.5))]);
  r(c, 74, 22, 10, 6, '#fff1c4'); r(c, 75, 21, 8, 8, '#fff1c4'); r(c, 76, 20, 6, 10, '#ffe7a8');
  r(c, 56, 13, 12, 2, '#fbe6c0'); r(c, 59, 12, 6, 1, '#fbe6c0'); r(c, 84, 16, 10, 2, '#fbe6c0'); // bulutlar
  for (let x = 52; x < 98; x++) { const h = 6 + Math.round(3 * Math.sin(x / 5) + 2 * Math.sin(x / 2.3)); r(c, x, 40 - h, 1, h, '#9a6a6e'); }
  for (let x = 52; x < 98; x++) { const h = 3 + Math.round(2 * Math.sin(x / 3.1 + 1)); r(c, x, 40 - h, 1, h, '#6f4f5e'); }
  r(c, 74, 8, 2, 32, P.trim); r(c, 52, 23, 46, 2, P.trim);
  r(c, 52, 8, 46, 5, '#e6d3ad'); r(c, 52, 12, 46, 1, '#c9b48a'); r(c, 74, 13, 2, 3, '#c9b48a'); // stor perde
  r(c, 48, 42, 54, 3, P.trimHi); r(c, 48, 44, 54, 1, P.woodDark); // denizlik
  r(c, 52, 37, 7, 5, P.pot); r(c, 51, 32, 9, 5, P.plant); r(c, 54, 29, 3, 3, P.plantHi); // pencere önü bitkisi

  // Duvar saati
  r(c, 141, 8, 9, 9, '#e9dcc0'); r(c, 140, 9, 11, 7, '#e9dcc0'); r(c, 142, 7, 7, 11, '#e9dcc0');
  r(c, 145, 9, 1, 4, '#2b2833'); r(c, 145, 12, 3, 1, '#2b2833'); r(c, 140, 9, 1, 7, P.trim); r(c, 150, 9, 1, 7, P.trim);

  // Mantar pano: ürün kararları
  r(c, 102, 10, 36, 26, '#5a4230'); r(c, 103, 11, 34, 24, '#b98a5a');
  r(c, 106, 13, 9, 8, P.paper); r(c, 117, 14, 8, 9, '#f3d58a'); r(c, 127, 13, 8, 7, '#cfe3d4'); r(c, 108, 24, 12, 8, '#c9b9e6'); r(c, 123, 25, 10, 7, P.paper);
  r(c, 110, 12, 2, 2, P.red); r(c, 120, 13, 2, 2, P.cool); r(c, 130, 12, 2, 2, P.red);
  r(c, 108, 16, 5, 1, '#7d7464'); r(c, 108, 18, 4, 1, '#7d7464'); r(c, 119, 17, 4, 1, '#7d6a3a'); r(c, 119, 19, 5, 1, '#7d6a3a');

  // Renk Dalgası kadro posteri (gerçek görsel)
  r(c, 238, 6, 46, 34, '#1a1520'); r(c, 239, 7, 44, 32, P.trimHi);
  drawImg(c, img.poster, 241, 9, 40, 27);

  // Raf (kitaplar + ödül/oyun kartuşları)
  r(c, 292, 18, 70, 3, P.wood); r(c, 292, 21, 70, 1, P.woodDark);
  const books = ['#7b5aa6', '#3f7a8a', '#c96f4a', '#d8c27a', '#4a6fb0', '#5f9a5b', '#b0413e', '#e0d6c0'];
  let bx = 296; books.forEach((col, i) => { const h = 9 + (i * 5) % 6; r(c, bx, 18 - h, 4, h, col); bx += 5; });
  r(c, 340, 10, 9, 8, P.pot); r(c, 339, 6, 11, 4, P.plant); r(c, 342, 3, 3, 3, P.plantHi);
  r(c, 352, 12, 8, 6, '#2f3a4a'); r(c, 353, 13, 6, 3, P.cool);

  // Halı (ortak masanın altında)
  c.fillStyle = P.shadow; c.fillRect(110, 198, 168, 2);
  r(c, 108, 128, 168, 70, P.rugEdge); r(c, 110, 130, 164, 66, P.rugA);
  r(c, 114, 134, 156, 58, P.rugB); r(c, 117, 137, 150, 52, P.rugA);
  for (let i = 0; i < 6; i++) { const cx = 132 + i * 24, cy = 163; for (let k = 0; k < 6; k++) { r(c, cx - k, cy - 6 + k, 2 * k + 1, 1, '#c98f3a'); r(c, cx - k, cy + 6 - k, 2 * k + 1, 1, '#c98f3a'); } r(c, cx - 2, cy - 1, 5, 3, '#e9c27a'); }
  for (let x = 110; x < 274; x += 4) { r(c, x, 198, 2, 2, '#e9c27a'); r(c, x, 127, 2, 1, '#e9c27a'); }
}

function drawImg(c: Ctx, im: HTMLImageElement | null | undefined, x: number, y: number, w: number, h: number) {
  if (!im || !im.complete || !im.naturalWidth) { r(c, x, y, w, h, '#2a3347'); return; }
  const prev = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true;
  const ir = im.naturalWidth / im.naturalHeight, tr = w / h;
  let sx = 0, sy = 0, sw = im.naturalWidth, sh = im.naturalHeight;
  if (ir > tr) { sw = sh * tr; sx = (im.naturalWidth - sw) / 2; } else { sh = sw / tr; sy = 0; }
  c.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  c.imageSmoothingEnabled = prev;
}

// ---------- Mobilyalar (derinliğe göre sıralanır) ----------
export interface Drawable { sortY: number; draw: (c: Ctx, t: number, s: DrawState) => void; }
export interface DrawState { img: Record<string, HTMLImageElement | null>; wake: number; hot: string | null; reduce: boolean; }

function box(c: Ctx, x: number, yBack: number, yFront: number, w: number, h: number, top: string, front: string, edge = P.woodDark) {
  c.fillStyle = P.shadow; c.fillRect(x + 2, yFront, w, 3); c.fillRect(x + w, yFront - h + 2, 3, h);
  r(c, x, yBack - h, w, yFront - yBack, top);
  r(c, x, yFront - h, w, h, front);
  r(c, x, yFront - h, w, 1, P.woodHi);
  r(c, x, yFront - 1, w, 1, edge);
}

function monitor(c: Ctx, x: number, y: number, w: number, h: number, im: HTMLImageElement | null | undefined, glow = 1) {
  r(c, x - 2, y - 2, w + 4, h + 4, P.bezel); r(c, x - 1, y - 1, w + 2, 1, '#2c2a36');
  drawImg(c, im, x, y, w, h);
  if (glow < 1) { c.fillStyle = `rgba(5,7,12,${1 - glow})`; c.fillRect(x, y, w, h); }
  r(c, x + Math.floor(w / 2) - 2, y + h + 2, 4, 3, P.metal); r(c, x + Math.floor(w / 2) - 6, y + h + 5, 12, 2, P.metalHi);
}

function chair(c: Ctx, x: number, y: number, facingUp: boolean) {
  // y: zemin teması (ön)
  r(c, x + 2, y - 2, 2, 3, P.metal); r(c, x + 12, y - 2, 2, 3, P.metal); r(c, x + 7, y - 6, 2, 5, P.metal);
  r(c, x, y - 10, 16, 5, '#2e3a52'); r(c, x, y - 10, 16, 1, '#41506e');
  if (facingUp) { r(c, x + 1, y - 22, 14, 11, '#2e3a52'); r(c, x + 1, y - 22, 14, 1, '#41506e'); }
}

export function buildDrawables(): Drawable[] {
  const D: Drawable[] = [];
  // Kurgu masası (sol arka): iki monitör, zaman çizelgesi, masa lambası
  D.push({ sortY: 100, draw: (c, t, s) => {
    box(c, 44, 78, 100, 80, 20, P.woodTop, P.wood);
    for (let x = 48; x < 120; x += 18) r(c, x, 84, 1, 14, P.woodDark);
    r(c, 66, 100, 1, 3, '#14101a'); r(c, 66, 102, 30, 1, '#14101a'); // kablo
    monitor(c, 50, 32, 34, 22, s.img.kurgu1);
    monitor(c, 90, 34, 28, 20, s.img.kurgu2);
    // zaman çizelgesi şeridi (masa üstünde)
    r(c, 52, 62, 64, 6, '#14101a');
    const cols = ['#f0a84a', '#7b5aa6', '#5ab4ff', '#5f9a5b', '#c96f4a'];
    let tx = 53; cols.forEach((col, i) => { const w = 8 + (i * 7) % 9; r(c, tx, 63, w, 2, col); r(c, tx + 2, 66, Math.max(3, w - 4), 1, '#c96f4a'); tx += w + 1; });
    const ph = s.reduce ? 80 : 53 + Math.floor((t / 120) % 60); r(c, ph, 61, 1, 8, '#ffffff');
    // masa lambası
    r(c, 112, 60, 6, 2, P.metal); r(c, 114, 50, 1, 10, P.metalHi); r(c, 110, 46, 8, 4, P.warm);
  } });
  // Ürün masası (orta arka): büyük monitör + klavye + kupa
  D.push({ sortY: 100, draw: (c, t, s) => {
    box(c, 146, 78, 100, 88, 20, P.woodTop, P.wood);
    r(c, 150, 82, 80, 14, '#5a3b26'); r(c, 152, 84, 22, 10, P.woodDark); r(c, 206, 84, 22, 10, P.woodDark);
    monitor(c, 158, 22, 64, 36, s.img.urun);
    r(c, 172, 64, 36, 3, '#2b2833'); r(c, 173, 64, 34, 1, '#3c3946');
    r(c, 214, 60, 6, 6, P.red); r(c, 220, 61, 2, 3, P.red);
    r(c, 150, 58, 10, 8, P.paper); r(c, 151, 60, 6, 1, '#7d7464'); r(c, 151, 62, 7, 1, '#7d7464');
  } });
  // Deney sehpası + JPEG cihazı
  D.push({ sortY: 96, draw: (c, t, s) => {
    box(c, 244, 80, 96, 42, 16, P.woodTop, P.wood);
    r(c, 250, 50, 30, 22, '#2f3a4a'); r(c, 251, 51, 28, 20, '#394658'); r(c, 253, 53, 16, 16, '#0f1622');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) r(c, 253 + i * 4, 53 + j * 4, 4, 4, i + j < 3 ? P.cool : '#2a5f8f');
    r(c, 272, 54, 5, 5, P.warm); r(c, 274, 56, 1, 1, '#2f3a4a'); r(c, 272, 62, 5, 1, '#8b97a8'); r(c, 272, 65, 5, 1, '#8b97a8');
    r(c, 256, 72, 18, 3, P.metal);
  } });
  // Arcade kabini (Neon Galaksi)
  D.push({ sortY: 96, draw: (c, t, s) => {
    const x = 298, w = 34;
    r(c, x, 26, w, 70, '#1d1830'); r(c, x, 26, w, 2, '#e07ad8'); r(c, x, 26, 2, 70, '#3a2d5a'); r(c, x + w - 2, 26, 2, 70, '#3a2d5a');
    r(c, x + 3, 30, w - 6, 6, '#2b2246'); r(c, x + 6, 32, w - 12, 2, '#e07ad8');
    monitor(c, x + 5, 40, w - 10, 22, s.img.arcade);
    r(c, x + 2, 66, w - 4, 8, '#2b2246'); r(c, x + 8, 68, 2, 3, '#ff6a6a'); r(c, x + 7, 67, 4, 1, '#3c3946'); r(c, x + 18, 69, 3, 3, P.cool); r(c, x + 23, 69, 3, 3, '#f0a84a');
    r(c, x + 4, 76, w - 8, 18, '#241e3a'); r(c, x + 12, 82, 10, 6, '#120f18');
  } });
  // Raf dolabı (sağ arka)
  D.push({ sortY: 92, draw: (c) => {
    box(c, 344, 80, 92, 36, 36, '#4a3121', P.wood);
    r(c, 346, 58, 32, 1, P.woodDark); r(c, 346, 70, 32, 1, P.woodDark);
    [['#7b5aa6', 348], ['#3f7a8a', 352], ['#c96f4a', 356]].forEach(([col, x]) => r(c, x as number, 61, 3, 8, col as string));
    r(c, 362, 62, 12, 7, '#2f3a4a'); r(c, 363, 63, 10, 3, '#5ab4ff');
    r(c, 349, 72, 26, 6, '#3b2a20');
    r(c, 348, 36, 12, 8, '#2b2833'); r(c, 350, 38, 8, 3, '#14101a'); r(c, 352, 41, 4, 3, '#ece3cf'); // kahve makinesi
    r(c, 364, 38, 10, 2, '#2b2833'); r(c, 363, 40, 2, 4, '#2b2833'); r(c, 373, 40, 2, 4, '#2b2833'); // kulaklık
  } });
  // Ayaklı lamba
  D.push({ sortY: 160, draw: (c) => { r(c, 108, 157, 8, 3, P.metal); r(c, 111, 118, 2, 39, P.metalHi); r(c, 104, 110, 16, 9, P.warm); r(c, 105, 119, 14, 1, '#c98535'); } });
  // Ortak masa + iki sandalye + paylaşılan monitör + defter + dosyalar
  D.push({ sortY: 168, draw: (c, t, s) => {
    box(c, 128, 142, 168, 124, 18, P.woodTop, P.wood);
    r(c, 132, 152, 4, 14, P.woodDark); r(c, 244, 152, 4, 14, P.woodDark);
    // paylaşılan monitör (arka kenar ortası)
    const wake = s.wake;
    monitor(c, 170, 100, 40, 24, s.img.ortak, 0.25 + 0.75 * wake);
    // açık defter
    r(c, 136, 130, 22, 12, '#d9cdb4'); r(c, 136, 130, 10, 11, P.paper); r(c, 148, 130, 10, 11, P.paper); r(c, 147, 130, 1, 12, '#9a8f7a');
    r(c, 138, 133, 6, 1, '#7b5aa6'); r(c, 138, 135, 7, 1, '#7d7464'); r(c, 150, 133, 6, 1, '#7d7464'); r(c, 150, 135, 5, 1, '#5ab4ff'); r(c, 138, 137, 5, 1, '#7d7464');
    r(c, 158, 132, 1, 8, P.warm);
    // dosya yığını
    r(c, 226, 128, 20, 4, '#c9b38a'); r(c, 225, 132, 22, 4, '#e0d6c0'); r(c, 227, 136, 20, 4, '#b7a27a'); r(c, 229, 126, 6, 2, P.red); r(c, 237, 126, 6, 2, P.cool);
    // kupalar
    r(c, 216, 132, 5, 5, '#ece3cf'); r(c, 162, 136, 4, 4, P.red);
  } });
  // sandalyeler (masanın ziyaretçi tarafında, masaya dönük)
  D.push({ sortY: 182, draw: (c) => chair(c, 140, 182, true) });
  D.push({ sortY: 182, draw: (c) => chair(c, 224, 182, true) });
  // Koltuk (sağ ön)
  D.push({ sortY: 176, draw: (c) => {
    r(c, 300, 136, 46, 14, '#2e3a52'); r(c, 300, 136, 46, 2, '#41506e'); // sırtlık
    box(c, 300, 152, 176, 46, 10, '#3a4a6a', '#2e3a52', '#1f2738');
    r(c, 296, 144, 6, 32, '#26304a'); r(c, 296, 144, 6, 2, '#41506e'); r(c, 344, 144, 6, 32, '#26304a'); r(c, 344, 144, 6, 2, '#41506e'); // kollar
    r(c, 306, 145, 10, 7, '#c96f4a'); r(c, 330, 146, 9, 6, '#d8c27a'); // yastıklar
  } });
  // Bitkiler
  const plant = (x: number, y: number) => (c: Ctx) => { r(c, x + 3, y - 8, 12, 8, P.pot); r(c, x + 3, y - 8, 12, 1, '#a8704a'); r(c, x, y - 18, 18, 10, P.plant); r(c, x + 4, y - 24, 4, 7, P.plantHi); r(c, x + 11, y - 22, 4, 6, P.plant); r(c, x + 7, y - 27, 3, 5, P.plantHi); };
  D.push({ sortY: 200, draw: plant(350, 200) });
  D.push({ sortY: 206, draw: plant(6, 206) });
  // Uyuyan kedi (koltuğun önünde)
  D.push({ sortY: 190, draw: (c) => { r(c, 312, 184, 16, 6, '#3a3442'); r(c, 309, 186, 4, 4, '#3a3442'); r(c, 326, 182, 4, 3, '#3a3442'); r(c, 326, 181, 1, 1, '#3a3442'); r(c, 329, 181, 1, 1, '#3a3442'); r(c, 327, 184, 1, 1, P.warm); } });
  return D;
}

// ---------- Parlayan ekranlar (ışık katmanından sonra) ----------
export const SCREENS: { key: string; x: number; y: number; w: number; h: number; wake?: boolean }[] = [
  { key: 'kurgu1', x: 50, y: 32, w: 34, h: 22 },
  { key: 'kurgu2', x: 90, y: 34, w: 28, h: 20 },
  { key: 'urun', x: 158, y: 22, w: 64, h: 36 },
  { key: 'arcade', x: 303, y: 40, w: 24, h: 22 },
  { key: 'ortak', x: 170, y: 100, w: 40, h: 24, wake: true },
];
export function drawScreens(c: Ctx, s: DrawState) {
  for (const sc of SCREENS) {
    const a = sc.wake ? 0.15 + 0.8 * s.wake : 0.9;
    c.save(); c.globalAlpha = a; drawImg(c, s.img[sc.key], sc.x, sc.y, sc.w, sc.h); c.restore();
    c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(sc.x, sc.y, sc.w, 1);
  }
}

// ---------- Işık katmanı ----------
export function drawLights(c: Ctx, s: DrawState, t: number) {
  c.save();
  // sıcak ikindi tonu + kenarlarda hafif kararma
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = '#f4e4cf'; c.fillRect(0, 0, W, H);
  const v = c.createRadialGradient(W * 0.45, H * 0.6, H * 0.35, W * 0.45, H * 0.6, W * 0.62);
  v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(120,90,110,0.55)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'screen';
  const glow = (x: number, y: number, rad: number, col: string, a: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, col.replace('A', String(a))); g.addColorStop(1, col.replace('A', '0'));
    c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  // pencereden düşen güneş huzmeleri (zemine doğru, sağa eğik)
  const beam = (x0: number, x1: number, a: number) => {
    c.beginPath(); c.moveTo(x0, 42); c.lineTo(x1, 42); c.lineTo(x1 + 70, 206); c.lineTo(x0 + 70, 206); c.closePath();
    const g = c.createLinearGradient(0, 42, 0, 206); g.addColorStop(0, `rgba(255,214,150,${a})`); g.addColorStop(1, 'rgba(255,214,150,0)');
    c.fillStyle = g; c.fill();
  };
  beam(53, 73, 0.22); beam(77, 97, 0.18);
  glow(75, 25, 40, 'rgba(255,220,160,A)', 0.35); // pencere
  glow(112, 118, 70, 'rgba(240,168,74,A)', 0.22); // ayaklı lamba
  glow(114, 50, 26, 'rgba(240,168,74,A)', 0.25); // masa lambası
  glow(315, 52, 36, 'rgba(224,122,216,A)', 0.14); // arcade
  glow(190, 112, 26 + 20 * s.wake, 'rgba(90,180,255,A)', 0.05 + 0.18 * s.wake); // ortak monitör uyanıyor
  // havada süzülen toz zerreleri huzmede
  if (!s.reduce) {
    c.fillStyle = 'rgba(255,240,200,0.7)';
    for (let i = 0; i < 14; i++) { const p = ((t / 9000) + i * 0.137) % 1; const x = 58 + (i * 23) % 36 + p * 60, y = 50 + p * 140 + Math.sin(t / 900 + i) * 3; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
  }
  c.restore();
}

// ---------- Karakter (14×27): lacivert kapüşonlu, kehribar fermuar, beyaz spor ayakkabı ----------
export function drawCharacter(c: Ctx, x: number, y: number, dir: string, frame: number, t = 0) {
  const px = Math.round(x) - 7, py0 = Math.round(y) - 27;
  const step = frame % 2; const side = dir === 'left' || dir === 'right'; const moving = frame > 0;
  const bob = !moving && Math.floor(t / 600) % 2 ? 1 : 0; // nefes
  const py = py0 + bob;
  c.fillStyle = 'rgba(50,25,10,0.32)'; c.fillRect(px + 2, py0 + 25, 11, 3); c.fillRect(px + 1, py0 + 26, 13, 1);
  const J = '#34476b', Jd = '#27365a', S = '#f2ede2', Sd = '#9d968a';
  const Hd = '#2f3f66', Hs = '#25324f', Hh = '#41558a', SK = '#e3ad84', SKd = '#c48d66', HR = '#2b1d16', HRh = '#4a3326';
  // bacaklar
  const lA = side ? (step ? -2 : 2) : 0, lB = -lA;
  const lyA = !side && moving ? step : 0, lyB = !side && moving ? 1 - step : 0;
  r(c, px + 3 + lA, py0 + 18 - lyA, 3, 6, J); r(c, px + 3 + lA, py0 + 18 - lyA, 1, 6, Jd);
  r(c, px + 8 + lB, py0 + 18 - lyB, 3, 6, J); r(c, px + 10 + lB, py0 + 18 - lyB, 1, 6, Jd);
  r(c, px + 2 + lA, py0 + 24 - lyA, 5, 2, S); r(c, px + 2 + lA, py0 + 25 - lyA, 5, 1, Sd);
  r(c, px + 7 + lB, py0 + 24 - lyB, 5, 2, S); r(c, px + 7 + lB, py0 + 25 - lyB, 5, 1, Sd);
  // gövde
  r(c, px + 2, py + 11, 10, 8, Hd); r(c, px + 1, py + 12, 12, 6, Hd); r(c, px + 2, py + 18, 10, 1, Hs);
  r(c, px + 2, py + 11, 10, 1, Hh); r(c, px + 11, py + 12, 2, 6, Hs);
  if (dir !== 'up') {
    r(c, px + 6, py + 12, 2, 6, P.warm); r(c, px + 6, py + 12, 1, 6, '#f6c27a');
    r(c, px + 4, py + 11, 1, 4, '#d8c27a'); r(c, px + 9, py + 11, 1, 4, '#d8c27a');
    r(c, px + 3, py + 16, 3, 2, Hs); r(c, px + 8, py + 16, 3, 2, Hs); // cepler
  } else { r(c, px + 3, py + 10, 8, 4, Hs); r(c, px + 4, py + 10, 6, 1, Hh); } // kapüşon arkadan
  // kollar (yürürken sallanır)
  const aA = moving ? (step ? 1 : -1) : 0;
  r(c, px, py + 12 + aA, 2, 6, Hd); r(c, px, py + 12 + aA, 1, 6, Hs); r(c, px, py + 18 + aA, 2, 2, SK);
  r(c, px + 12, py + 12 - aA, 2, 6, Hd); r(c, px + 13, py + 12 - aA, 1, 6, Hs); r(c, px + 12, py + 18 - aA, 2, 2, SK);
  // boyun ve baş
  r(c, px + 5, py + 9, 4, 2, SKd);
  r(c, px + 3, py + 2, 8, 8, SK); r(c, px + 4, py + 10, 6, 1, SK); r(c, px + 10, py + 3, 1, 6, SKd);
  // saç
  r(c, px + 2, py, 10, 3, HR); r(c, px + 3, py - 1, 8, 1, HR); r(c, px + 4, py - 1, 3, 1, HRh); r(c, px + 3, py, 4, 1, HRh);
  if (dir === 'up') { r(c, px + 2, py + 2, 10, 7, HR); r(c, px + 4, py + 3, 5, 1, HRh); }
  else {
    r(c, px + 2, py + 3, 1, 4, HR); r(c, px + 11, py + 3, 1, 4, HR);
    const ex = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    r(c, px + 3, py + 3, 3 + (ex > 0 ? 1 : 0), 1, HR); // perçem
    // gözler, kaşlar
    if (dir !== 'right') { r(c, px + 4 + ex, py + 4, 2, 1, '#3a2a20'); r(c, px + 5 + ex, py + 5, 1, 2, '#1c1a22'); }
    if (dir !== 'left') { r(c, px + 8 + ex, py + 4, 2, 1, '#3a2a20'); r(c, px + 8 + ex, py + 5, 1, 2, '#1c1a22'); }
    // sakal ve ağız
    r(c, px + 3, py + 8, 8, 2, '#5a3a28'); r(c, px + 4, py + 10, 6, 1, '#5a3a28'); r(c, px + 3, py + 6, 1, 2, '#5a3a28'); r(c, px + 10, py + 6, 1, 2, '#5a3a28');
    r(c, px + 6 + ex, py + 8, 2, 1, '#8a4a3a');
    if (dir === 'left') r(c, px + 2, py + 4, 1, 3, SK);
    if (dir === 'right') r(c, px + 11, py + 4, 1, 3, SK);
  }
}
