// rsu-jpeg-compression projesindeki (src/jpeg_pipeline.py) DCT → nicemleme → geri dönüşüm
// adımlarının tarayıcı karşılığı. Python sürümüyle aynı sırayı izler: 8×8 blok, 128 kaydırma,
// ortonormal 2B DCT, round(katsayı / tablo), ters işlem, orijinal boyuta kırpma.

export const STANDARD_TABLE = [
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];

// outputs/quant_tables/rsu_quant.txt (tohum 42)
export const RSU_TABLE = [
  50, 23, 47, 6, 13, 110, 45, 8,
  24, 11, 58, 111, 70, 90, 160, 111,
  9, 6, 33, 23, 45, 29, 82, 172,
  3, 68, 2, 93, 117, 130, 201, 184,
  67, 10, 129, 83, 174, 103, 150, 33,
  106, 68, 31, 106, 47, 26, 187, 224,
  127, 139, 1, 15, 20, 15, 105, 136,
  133, 24, 198, 115, 39, 56, 153, 186,
];

const N = 8;
const C = (() => {
  const m = new Float64Array(64);
  for (let k = 0; k < N; k++) {
    const a = k === 0 ? Math.sqrt(1 / N) : Math.sqrt(2 / N);
    for (let n = 0; n < N; n++) m[k * N + n] = a * Math.cos((Math.PI * (2 * n + 1) * k) / (2 * N));
  }
  return m;
})();

function dct2(b) {
  const t = new Float64Array(64), o = new Float64Array(64);
  for (let k = 0; k < 8; k++) for (let x = 0; x < 8; x++) {
    let s = 0; for (let n = 0; n < 8; n++) s += C[k * 8 + n] * b[n * 8 + x]; t[k * 8 + x] = s;
  }
  for (let k = 0; k < 8; k++) for (let l = 0; l < 8; l++) {
    let s = 0; for (let n = 0; n < 8; n++) s += t[k * 8 + n] * C[l * 8 + n]; o[k * 8 + l] = s;
  }
  return o;
}

function idct2(b) {
  const t = new Float64Array(64), o = new Float64Array(64);
  for (let n = 0; n < 8; n++) for (let l = 0; l < 8; l++) {
    let s = 0; for (let k = 0; k < 8; k++) s += C[k * 8 + n] * b[k * 8 + l]; t[n * 8 + l] = s;
  }
  for (let n = 0; n < 8; n++) for (let m = 0; m < 8; m++) {
    let s = 0; for (let l = 0; l < 8; l++) s += t[n * 8 + l] * C[l * 8 + m]; o[n * 8 + m] = s;
  }
  return o;
}

// numpy.round ile aynı: yarımları çifte yuvarlar
function roundHalfEven(v) {
  const r = Math.round(v);
  if (Math.abs(v % 1) === 0.5 && r % 2 !== 0) return r - 1;
  return r;
}

/** img: Float64Array (w*h), 0–255 gri. table: 64 elemanlı dizi. */
export function compress(img, w, h, table) {
  const pw = Math.ceil(w / 8) * 8, ph = Math.ceil(h / 8) * 8;
  const out = new Float64Array(w * h);
  let zeros = 0, total = 0;
  const block = new Float64Array(64);
  for (let by = 0; by < ph; by += 8) for (let bx = 0; bx < pw; bx += 8) {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const sy = by + y, sx = bx + x;
      const v = sy < h && sx < w ? img[sy * w + sx] : 0;
      block[y * 8 + x] = v - 128;
    }
    const d = dct2(block);
    const q = new Float64Array(64);
    for (let i = 0; i < 64; i++) {
      q[i] = roundHalfEven(d[i] / table[i]);
      if (q[i] === 0) zeros++;
      total++;
      q[i] *= table[i];
    }
    const r = idct2(q);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const sy = by + y, sx = bx + x;
      if (sy < h && sx < w) out[sy * w + sx] = r[y * 8 + x] + 128;
    }
  }
  return { reconstructed: out, sparsity: zeros / total };
}

export function psnr(a, b) {
  let mse = 0;
  for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; mse += d * d; }
  mse /= a.length;
  return mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);
}

export function makeGradient() {
  const img = new Float64Array(128 * 128);
  for (let i = 0; i < 128; i++) for (let j = 0; j < 128; j++) img[i * 128 + j] = (i + j) % 256;
  return img;
}

export function makeCheckerboard() {
  const img = new Float64Array(128 * 128);
  for (let i = 0; i < 128; i++) for (let j = 0; j < 128; j++) img[i * 128 + j] = (Math.floor(i / 8) + Math.floor(j / 8)) % 2 ? 255 : 0;
  return img;
}

/** Tabloyu 1–255 arasında ölçekler (deney masasındaki "sertlik" kaydırıcısı). */
export function scaleTable(table, factor) {
  return table.map((v) => Math.min(255, Math.max(1, Math.round(v * factor))));
}
