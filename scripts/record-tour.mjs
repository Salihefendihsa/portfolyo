// Gerçek oynanış kaydı: ilk adım → ortak masaya yürüme → "Bilgisayarı aç" → ekip projesi → Salih'in katkısı → atölyeye dönüş.
//   npm run record              → yerel derlemeden (önce npm run build)
//   SITE_URL=https://... npm run record → canlı siteden
// Çıktılar: docs/oynanis/masaustu.{mp4,webm,gif}, docs/oynanis/telefon.{mp4,gif}
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs', 'oynanis');
const tmp = join(out, '_ham');
mkdirSync(tmp, { recursive: true });

let base = process.env.SITE_URL, server;
if (!base) {
  server = spawn(process.execPath, [join(root, 'node_modules/astro/astro.js'), 'preview', '--port', '4333'], { cwd: root, stdio: 'pipe' });
  base = 'http://localhost:4333/portfolyo/';
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ff = (args) => execSync(`ffmpeg -v error -y ${args}`, { stdio: 'inherit' });

async function record(name, ctxOpts, script) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...ctxOpts, recordVideo: { dir: tmp, size: ctxOpts.viewport } });
  const page = await ctx.newPage();
  await page.goto(base); await page.evaluate(() => localStorage.clear());
  await page.goto(base); await page.waitForFunction(() => window.__atolye);
  await page.evaluate(() => document.fonts.ready);
  await wait(1800);
  await script(page);
  await wait(800);
  const video = page.video(); await ctx.close(); await browser.close();
  const raw = await video.path();
  renameSync(raw, join(tmp, `${name}.webm`));
}

// Masaüstü: klavyeyle yürü, E ile aç
await record('masaustu', { viewport: { width: 1280, height: 720 } }, async (page) => {
  await page.keyboard.press('Enter'); // başlangıç kartı: Atölyeye gir (odakta)
  await wait(1400);
  await page.locator('.ws-view').focus();
  await page.keyboard.down('ArrowDown'); await wait(650); await page.keyboard.up('ArrowDown'); // ilk adım
  await wait(500);
  await page.keyboard.down('ArrowRight'); await wait(2000); await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => window.__atolye.state.hot === 'ortak-monitor', null, { timeout: 8000 }).catch(async () => {
    await page.locator('[data-station="ortak-monitor"]').focus(); await page.keyboard.press('Enter');
  });
  await wait(1400); // "E · Bilgisayarı aç" görünür
  if (!(await page.evaluate(() => window.__atolye.state.openId))) await page.keyboard.press('KeyE');
  await wait(2600); // ekip projesi
  await page.locator('[data-panel="ortak"] section:not([hidden]) [data-tab-btn="katki"]').click();
  await wait(3200); // Salih'in katkısı
  await page.keyboard.press('Escape');
  await wait(2600); // aynı masanın önü + son cümle
});

// Telefon: dokunarak
await record('telefon', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, async (page) => {
  await page.locator('[data-enter]').tap();
  await wait(1400);
  const box = await page.locator('.ws-view').boundingBox();
  const pt = await page.evaluate(() => { const c = window.__atolye.state.cam; return [(100 - c.x) * c.s, (165 - c.y) * c.s]; });
  await page.touchscreen.tap(box.x + pt[0], box.y + pt[1]);
  await wait(1200);
  const chip = page.locator('[data-go="ortak-monitor"]');
  if (await chip.isVisible()) await chip.tap(); else await page.locator('.ws-pointer').tap({ force: true });
  await page.waitForFunction(() => window.__atolye.state.hot === 'ortak-monitor', null, { timeout: 15000 });
  await wait(1200);
  await page.locator('.ws-action').tap();
  await wait(2600);
  await page.locator('[data-panel="ortak"] section:not([hidden]) [data-tab-btn="katki"]').tap();
  await wait(3000);
  await page.locator('[data-panel="ortak"] [data-close]').tap();
  await wait(2400);
});

server?.kill();
// Kodlama: mp4 (h264) + webm (vp9) + küçük GIF (README içinde oynar)
const m = join(tmp, 'masaustu.webm'), t = join(tmp, 'telefon.webm');
ff(`-i "${m}" -an -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart "${join(out, 'masaustu.mp4')}"`);
ff(`-i "${m}" -an -c:v libvpx-vp9 -b:v 0 -crf 36 -row-mt 1 "${join(out, 'masaustu.webm')}"`);
ff(`-i "${m}" -vf "fps=7,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=80:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" "${join(out, 'masaustu.gif')}"`);
ff(`-i "${t}" -an -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart "${join(out, 'telefon.mp4')}"`);
ff(`-i "${t}" -vf "fps=7,scale=260:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=80:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" "${join(out, 'telefon.gif')}"`);
ff(`-ss 8 -i "${m}" -frames:v 1 "${join(out, 'masaustu-kare.png')}"`);
rmSync(tmp, { recursive: true, force: true });
for (const f of readdirSync(out)) console.log('✓ docs/oynanis/' + f);
