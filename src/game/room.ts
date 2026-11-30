// Salih'in Atölyesi — 384×216 mantıksal piksellik, üç çeyrek açılı ürün geliştirme stüdyosu.
// Zemin y=74'ten başlar; her mobilya bir taban izi (x, w, yBack, yFront) ve yükseklik (h) ile çizilir:
// üst yüz (x, yBack-h … yFront-h), ön yüz (x, yFront-h … yFront). Derinlik sırası yFront'a göre.

export const W = 384;
export const H = 216;
export const FLOOR_Y = 74;

type Ctx = CanvasRenderingContext2D;
const r = (c: Ctx, x: number, y: number, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(x, y, w, h); };

export const P = {
  ink: '#120f18', back: '#2b2335', backLo: '#241d2d', backHi: '#33293f', left: '#1d1726', leftHi: '#251d30',
  trim: '#3e2c22', trimHi: '#5a3f2d', floorA: '#3b2a20', floorB: '#41301f', floorLine: '#2a1d15', floorHi: '#4b3724',
  wood: '#5a3b26', woodTop: '#73502f', woodHi: '#8a6139', woodDark: '#3b2617', metal: '#4b4658', metalHi: '#6a6478',
  screen: '#0b0f17', bezel: '#1c1b24', cool: '#5ab4ff', warm: '#f0a84a', paper: '#ece3cf', red: '#c4584a', green: '#5f9a5b',
  rugA: '#3a2b48', rugB: '#4a3559', rugEdge: '#6b4c7a', plant: '#4f8a5b', plantHi: '#6bab6f', pot: '#8a5a3a',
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
  // Arka duvar
  r(c, 40, 0, W - 40, FLOOR_Y, P.back);
  for (let y = 4; y < 56; y += 6) r(c, 40, y, W - 40, 1, P.backLo);
  r(c, 40, 56, W - 40, 14, P.trim); r(c, 40, 56, W - 40, 1, P.trimHi); r(c, 40, 69, W - 40, 5, P.woodDark);
  for (let x = 48; x < W; x += 16) r(c, x, 58, 1, 11, '#35261d');
  // Sol duvar (perspektif): (0,0)-(40,0)-(40,74)-(0,114)
  for (let y = 0; y < 114; y++) {
    const right = 40; const bottomEdge = y <= 74 ? right : Math.max(0, 40 - (y - 74));
    const xEnd = y <= 74 ? 40 : bottomEdge;
    if (xEnd > 0) r(c, 0, y, xEnd, 1, y % 6 === 0 ? P.left : P.leftHi);
  }
  // sol duvar süpürgeliği (eğik)
  for (let i = 0; i < 40; i++) { r(c, 40 - i - 1, 60 + i, 1, 14, i % 2 ? P.trim : P.trimHi); }
  // Sol duvardaki kapı
  for (let i = 0; i < 18; i++) { r(c, 12 + i, 26 + Math.floor(i * 0.9), 1, 52 - Math.floor(i * 0.2), i < 2 || i > 15 ? P.woodDark : '#4a3121'); }
  r(c, 26, 56, 2, 3, P.warm);
  // Zemin
  for (let y = FLOOR_Y; y < H; y++) {
    const xStart = y < 114 ? Math.max(0, 40 - (y - 74)) : 0;
    r(c, xStart, y, W - xStart, 1, (Math.floor((y - FLOOR_Y) / 8) % 2) ? P.floorA : P.floorB);
  }
  for (let y = FLOOR_Y + 8; y < H; y += 8) {
    const xStart = y < 114 ? Math.max(0, 40 - (y - 74)) : 0;
    r(c, xStart, y, W - xStart, 1, P.floorLine);
    const off = ((y / 8) % 3) * 22;
    for (let x = xStart + 10 + off; x < W; x += 66) r(c, x, y - 7, 1, 7, P.floorLine);
  }
  for (let y = FLOOR_Y + 3; y < H; y += 8) { const xStart = y < 114 ? Math.max(0, 40 - (y - 74)) : 0; r(c, xStart, y, W - xStart, 1, '#46331f'); }

  // Pencere (gece şehir) arka duvarda
  r(c, 52, 8, 44, 32, P.trim); r(c, 54, 10, 40, 28, '#141b33');
  [[58, 14], [70, 12], [88, 18], [62, 22], [80, 15]].forEach(([x, y]) => r(c, x, y, 1, 1, '#c9d4ff'));
  r(c, 84, 12, 5, 5, '#e8e2c8'); r(c, 86, 13, 3, 3, '#141b33');
  [[54, 30, 6, 8], [61, 26, 5, 12], [67, 31, 7, 7], [75, 24, 4, 14], [80, 29, 8, 9], [89, 32, 5, 6]].forEach(([x, y, w, h]) => r(c, x, y, w, h, '#1b2238'));
  [[56, 32], [63, 28], [69, 33], [76, 27], [83, 31], [90, 34]].forEach(([x, y], i) => r(c, x, y, 1, 1, i % 2 ? P.warm : P.cool));
  r(c, 73, 10, 2, 28, P.trim); r(c, 54, 23, 40, 1, P.trim);

  // Mantar pano: ürün kararları
  r(c, 102, 10, 36, 26, '#5a4230'); r(c, 103, 11, 34, 24, '#7a5a3e');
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
  r(c, 108, 128, 168, 70, P.rugEdge); r(c, 110, 130, 164, 66, P.rugA);
  for (let y = 134; y < 194; y += 6) r(c, 114, y, 156, 2, P.rugB);
  for (let x = 110; x < 274; x += 4) { r(c, x, 196, 2, 2, P.rugEdge); r(c, x, 128, 2, 1, P.rugEdge); }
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
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = '#8f86a8'; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'screen';
  const glow = (x: number, y: number, rad: number, col: string, a: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, col.replace('A', String(a))); g.addColorStop(1, col.replace('A', '0'));
    c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  glow(112, 118, 110, 'rgba(240,168,74,A)', 0.5); // ayaklı lamba
  glow(114, 52, 40, 'rgba(240,168,74,A)', 0.3); // masa lambası
  glow(190, 42, 60, 'rgba(90,180,255,A)', 0.22); // ürün monitörü
  glow(70, 46, 46, 'rgba(90,180,255,A)', 0.18); // kurgu
  glow(315, 52, 44, 'rgba(224,122,216,A)', 0.2); // arcade
  glow(190, 112, 34 + 24 * s.wake, 'rgba(90,180,255,A)', 0.1 + 0.25 * s.wake); // ortak monitör uyanıyor
  c.restore();
}

// ---------- Karakter (12×22) ----------
export function drawCharacter(c: Ctx, x: number, y: number, dir: string, frame: number) {
  const px = Math.round(x) - 6, py = Math.round(y) - 22;
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(px + 1, py + 20, 11, 3);
  const step = frame % 2; const side = dir === 'left' || dir === 'right';
  // bacaklar ve ayakkabılar
  const lA = side ? (step ? -1 : 1) : 0, lB = -lA;
  r(c, px + 3 + lA, py + 15, 2, 5, '#2b3346'); r(c, px + 7 + lB, py + 15, 2, 5, '#2b3346');
  if (!side) { r(c, px + 3, py + 15 + step, 2, 4, '#2b3346'); r(c, px + 7, py + 16 - step, 2, 4, '#2b3346'); }
  r(c, px + 2 + lA, py + 20, 4, 2, '#1a1a1f'); r(c, px + 6 + lB, py + 20, 4, 2, '#1a1a1f');
  // gövde: lacivert kapüşonlu, amber fermuar şeridi
  r(c, px + 2, py + 8, 8, 8, '#2e3a5c'); r(c, px + 2, py + 8, 8, 1, '#3d4c74'); r(c, px + 1, py + 9, 10, 6, '#2e3a5c');
  if (dir !== 'up') { r(c, px + 5, py + 9, 2, 6, P.warm); r(c, px + 3, py + 8, 1, 3, '#d8c27a'); r(c, px + 8, py + 8, 1, 3, '#d8c27a'); }
  else r(c, px + 3, py + 7, 6, 3, '#26304a'); // kapüşon arkadan
  // kollar
  r(c, px, py + 9 + (step ? 1 : 0), 2, 6, '#2e3a5c'); r(c, px + 10, py + 9 + (step ? 0 : 1), 2, 6, '#2e3a5c');
  r(c, px, py + 15 + (step ? 1 : 0), 2, 1, '#d6a27a'); r(c, px + 10, py + 15 + (step ? 0 : 1), 2, 1, '#d6a27a');
  // baş
  r(c, px + 3, py + 1, 6, 7, '#d6a27a');
  r(c, px + 2, py, 8, 3, '#2a1c14'); r(c, px + 2, py + 2, 1, 3, '#2a1c14'); r(c, px + 9, py + 2, 1, 3, '#2a1c14');
  if (dir === 'up') r(c, px + 3, py + 1, 6, 6, '#2a1c14');
  else {
    if (dir !== 'right') r(c, px + 4, py + 4, 1, 1, '#1a1a1f');
    if (dir !== 'left') r(c, px + 7, py + 4, 1, 1, '#1a1a1f');
    r(c, px + 3, py + 6, 6, 2, '#5a3a28'); // sakal
    if (dir === 'left') r(c, px + 2, py + 3, 1, 3, '#d6a27a');
    if (dir === 'right') r(c, px + 9, py + 3, 1, 3, '#d6a27a');
  }
}
