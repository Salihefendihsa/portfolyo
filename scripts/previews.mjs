// Masaüstü ve mobil önizlemeleri çalışan siteden yeniden üretir.
//   npm run previews                 → dist'i derler, yerel önizleme sunucusunu açar, ekran görüntülerini alır
//   PREVIEW_URL=https://... npm run previews  → canlı siteden alır
// Sayfa hazır olmadan (fontlar, görseller, ağ) çekim yapılmaz; boyut ve kırpma her seferinde aynıdır.
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs', 'previews');
mkdirSync(out, { recursive: true });

let server;
let base = process.env.PREVIEW_URL;
if (!base) {
  if (!process.argv.includes('--no-build')) execSync('npm run build', { cwd: root, stdio: 'inherit' });
  const port = 4329;
  server = spawn(process.execPath, [join(root, 'node_modules/astro/astro.js'), 'preview', '--port', String(port)], { cwd: root, stdio: 'pipe' });
  base = `http://localhost:${port}/portfolyo/`;
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(base); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
}

const shots = [
  { file: 'masaustu.png', path: '', viewport: { width: 1440, height: 900 }, scale: 1, enter: true },
  { file: 'mobil.png', path: '', viewport: { width: 390, height: 844 }, scale: 2, touch: true, enter: true },
  { file: 'mobil-kart.png', path: '', viewport: { width: 390, height: 844 }, scale: 2, touch: true },
  { file: 'atolye.png', path: 'atolye/', viewport: { width: 1440, height: 900 }, scale: 1 },
  { file: 'atolye-panel.png', path: '?nesne=urun', viewport: { width: 1440, height: 900 }, scale: 1 },
  { file: 'deney.png', path: 'deney-masasi/', viewport: { width: 1280, height: 900 }, scale: 1, element: '#jpeg' },
  { file: 'proje-gelistirici.png', path: 'projeler/renk-dalgasi/?gorunum=gelistirici#nasil', viewport: { width: 1440, height: 900 }, scale: 1, element: '#nasil' },
  { file: 'kutuphane.png', path: 'projeler/', viewport: { width: 1440, height: 900 }, scale: 1 },
  { file: '../../public/og.png', path: '', viewport: { width: 1200, height: 630 }, scale: 1 },
];

async function ready(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter((i) => !i.complete && i.loading !== 'lazy').map((i) => new Promise((r) => { i.onload = i.onerror = r; })));
  });
  await page.waitForTimeout(300);
}

const browser = await chromium.launch();
try {
  // Oda posteri: JS kapalıyken ve ilk yüklemede görünen, oyunun kendi çizimi (karaktersiz rehber anı)
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(base + '?nesne=');
    await page.waitForFunction(() => window.__atolye);
    await page.waitForTimeout(800);
    const data = await page.evaluate(() => window.__atolye.snapshot());
    const png = join(root, 'docs', 'previews', '_oda.png');
    writeFileSync(png, Buffer.from(data.split(',')[1], 'base64'));
    execSync(`ffmpeg -v error -y -i "${png}" -c:v libwebp -quality 85 "${join(root, 'public/media/atolye/oda.webp')}"`);
    console.log('✓ public/media/atolye/oda.webp');
    await ctx.close();
  }
  for (const s of shots) {
    const ctx = await browser.newContext({ viewport: s.viewport, deviceScaleFactor: s.scale, reducedMotion: 'reduce', colorScheme: 'dark', ...(s.touch ? { isMobile: true, hasTouch: true } : {}) });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + s.path, { waitUntil: 'load' });
    await ready(page);
    if (s.enter) { await page.evaluate(() => window.__atolye?.enter?.()); await page.waitForTimeout(700); }
    if (s.element) {
      const el = page.locator(s.element);
      await el.scrollIntoViewIfNeeded();
      await ready(page);
      await el.screenshot({ path: join(out, s.file) });
    } else {
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: join(out, s.file) });
    }
    if (errors.length) throw new Error(`${s.path}: ${errors.join('; ')}`);
    console.log(`✓ ${s.file}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server?.kill();
}
