// Ziyaretçi gibi uçtan uca test. Yerel derlemede ya da canlı sitede çalışır:
//   npm test                                  → dist'i önizleme sunucusunda test eder (önce npm run build)
//   SITE_URL=https://salihefendihsa.github.io/portfolyo/ npm test → canlı siteyi test eder
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let base = process.env.SITE_URL;
let server;
if (!base) {
  const port = 4330;
  server = spawn(process.execPath, [join(root, 'node_modules/astro/astro.js'), 'preview', '--port', String(port)], { cwd: root, stdio: 'pipe' });
  base = `http://localhost:${port}/portfolyo/`;
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
}

const results = [];
let failed = 0;
async function check(name, fn) {
  try {
    await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('60 sn içinde bitmedi')), 60000))]);
    results.push(`  ✓ ${name}`);
  }
  catch (e) { failed++; results.push(`  ✗ ${name}\n      ${String(e.message ?? e).split('\n')[0]}`); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

const viewports = [
  { label: 'telefon 390', viewport: { width: 390, height: 844 }, touch: true, mobile: true },
  { label: 'tablet 768', viewport: { width: 768, height: 1024 }, touch: true, mobile: true },
  { label: 'masaüstü 1440', viewport: { width: 1440, height: 900 }, touch: false, mobile: false },
];

async function noOverflow(page) {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(o <= 1, `yatay taşma: ${o}px`);
}
async function imagesOk(page) {
  await page.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; } });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 5000))]));
  const bad = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src));
  assert(bad.length === 0, `kırık görsel: ${bad.join(', ')}`);
}

const browser = await chromium.launch();
try {
  for (const vp of viewports) {
    results.push(`\n${vp.label}`);
    const ctx = await browser.newContext({ viewport: vp.viewport, hasTouch: vp.touch, isMobile: vp.mobile, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(e.message));

    await check('ilk ekranda ad, tanıtım, iki eylem ve öne çıkan proje görünüyor', async () => {
      await page.goto(base);
      await page.evaluate(() => document.fonts.ready);
      const h1 = await page.locator('h1').innerText();
      assert(/Salih/.test(h1), 'h1 adı içermiyor');
      for (const sel of ['.intro', '.hero-actions a >> nth=0', '.hero-actions a >> nth=1', '.hero-pick']) {
        const b = await page.locator(sel).boundingBox();
        assert(b && b.y + b.height <= vp.viewport.height + 1, `${sel} ilk ekranın dışında (alt: ${b && Math.round(b.y + b.height)})`);
      }
      await noOverflow(page);
      await imagesOk(page);
    });

    await check('ana sayfadan en güçlü projenin çalışan önizlemesine ulaşılıyor (video oynuyor)', async () => {
      await page.goto(base);
      await page.locator('.hero-pick').click();
      await page.waitForURL(/projeler\/maison-berber/);
      assert(await page.locator('.cover-sec img').isVisible(), 'kapak görseli yok');
      const v = page.locator('#film video');
      await v.scrollIntoViewIfNeeded();
      const playing = await v.evaluate(async (el) => { el.muted = true; await Promise.race([el.play(), new Promise((r) => setTimeout(r, 5000))]); await new Promise((r) => setTimeout(r, 1500)); return el.currentTime > 0.3 && !el.paused; });
      assert(playing, 'video oynamadı');
      await noOverflow(page);
      await imagesOk(page);
    });

    await check('atölyede nesne açılıyor (fare/dokunma) ve kapanınca odak nesneye dönüyor', async () => {
      await page.goto(base + 'atolye/');
      const target = vp.mobile ? page.locator('.scene-list [data-object="kurgu"]') : page.locator('.hot[data-object="kurgu"]');
      if (vp.touch) await target.tap(); else await target.click();
      const dlg = page.locator('dialog[data-panel="kurgu"]');
      assert(await dlg.evaluate((d) => d.open), 'panel açılmadı');
      assert(/nesne=kurgu/.test(page.url()), 'URL nesneyi tutmuyor');
      await dlg.locator('[data-close]').click();
      const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-object'));
      assert(focused === 'kurgu', `odak dönmedi: ${focused}`);
      await noOverflow(page);
    });

    await check('atölyede klavyeyle nesne açılıyor, Esc ile kapanıyor', async () => {
      await page.goto(base + 'atolye/');
      const link = vp.mobile ? page.locator('.scene-list [data-object="cihaz"]') : page.locator('.hot[data-object="cihaz"]');
      await link.focus();
      await page.keyboard.press('Enter');
      const dlg = page.locator('dialog[data-panel="cihaz"]');
      assert(await dlg.evaluate((d) => d.open), 'panel açılmadı');
      await page.keyboard.press('Escape');
      assert(!(await dlg.evaluate((d) => d.open)), 'panel kapanmadı');
      const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-object'));
      assert(focused === 'cihaz', `odak dönmedi: ${focused}`);
    });

    await check('doğrudan nesne bağlantısı (?nesne=eskiz) paneli açıyor', async () => {
      await page.goto(base + 'atolye/?nesne=eskiz');
      assert(await page.locator('dialog[data-panel="eskiz"]').evaluate((d) => d.open), 'panel açılmadı');
    });

    await check('arama: Türkçe karakter ve büyük/küçük harf farkı aynı sonucu veriyor', async () => {
      const count = async (q) => { await page.goto(base + 'projeler/?q=' + encodeURIComponent(q)); return page.locator('[data-grid] > li:not([hidden])').count(); };
      const a = await count('yapay zeka'), b = await count('yapay zekâ'), c = await count('YAPAY ZEKÂ');
      assert(a > 0 && a === b && b === c, `yapay zeka ${a} / zekâ ${b} / ZEKÂ ${c}`);
      const v1 = await count('Video'), v2 = await count('video');
      assert(v1 > 0 && v1 === v2, `video ${v1}/${v2}`);
      const o = await count('otomasyon'); assert(o > 0, 'otomasyon sonuç vermedi');
      const l = await count('öğrenme'); assert(l > 0, 'öğrenme sonuç vermedi');
    });

    await check('filtre URL’de korunuyor, projeye girip geri dönünce seçim ve kaydırma kalıyor', async () => {
      await page.goto(base + 'projeler/');
      await page.locator('label.try:not(.closed-f)').click();
      await page.locator('input[name=kategori][value="gelistirici"]').check({ force: true });
      assert(/dene=1/.test(page.url()) && /kategori=gelistirici/.test(page.url()), `URL: ${page.url()}`);
      const visible = await page.locator('[data-grid] > li:not([hidden])').count();
      assert(visible >= 1, 'deneyebileceklerim + geliştirici boş');
      const allTry = await page.locator('[data-grid] > li:not([hidden])').evaluateAll((els) => els.every((e) => e.dataset.try === '1'));
      assert(allTry, 'deneyebileceklerim filtresi denenemeyen proje gösteriyor');
      const link = page.locator('[data-grid] > li:not([hidden]) h3 a').last();
      await link.scrollIntoViewIfNeeded();
      const y0 = await page.evaluate(() => scrollY);
      await link.click();
      await page.waitForURL(/projeler\/[a-z-]+\/$/);
      await page.goBack();
      await page.waitForLoadState('load');
      await page.waitForTimeout(300);
      assert(/dene=1/.test(page.url()), 'geri dönünce filtre kayboldu');
      assert(await page.locator('input[name=dene]').isChecked(), 'kutu işaretsiz');
      const y1 = await page.evaluate(() => scrollY);
      assert(Math.abs(y1 - y0) < 40, `kaydırma kayboldu (${y0} → ${y1})`);
    });

    await check('sonuç yoksa tek dokunuşla filtreler temizleniyor', async () => {
      await page.goto(base + 'projeler/?q=zzzyokboyle&kategori=egitim');
      assert(await page.locator('[data-empty]').isVisible(), 'boş durum görünmüyor');
      await page.locator('[data-clear]').click();
      const n = await page.locator('[data-grid] > li:not([hidden])').count();
      assert(n === await page.locator('[data-grid] > li').count(), 'temizleme bütün projeleri getirmedi');
    });

    await check('doğrudan proje adresi açılıyor ve yenilemede çalışıyor; dil değişince aynı proje açık', async () => {
      for (const slug of ['maison-berber', 'navlonix', 'medway', 'kuyumcu-fiyat-panosu', 'renk-dalgasi', 'neon-galaksi', 'yerel-belge-cikarici', 'jpeg-nicemleme']) {
        const r = await page.goto(base + `projeler/${slug}/`);
        assert(r.status() === 200, `${slug} ${r.status()}`);
        const r2 = await page.reload();
        assert(r2.status() === 200, `${slug} yenileme ${r2.status()}`);
      }
      await page.goto(base + 'projeler/renk-dalgasi/?gorunum=gelistirici#nasil');
      await page.locator('[data-lang-switch]').click();
      await page.waitForURL(/\/en\/projeler\/renk-dalgasi\//);
      assert(/gorunum=gelistirici/.test(page.url()), 'dil değişiminde görünüm kayboldu');
      assert((await page.locator('h1').innerText()).includes('Renk'), 'İngilizce sayfada proje yok');
      assert((await page.locator('html').getAttribute('lang')) === 'en', 'lang en değil');
    });

    await check('Ziyaretçi/Geliştirici anahtarı aynı projeyi ve konumu koruyor', async () => {
      await page.goto(base + 'projeler/renk-dalgasi/#nasil');
      const btn = page.locator('[data-view-btn="dev"]');
      await btn.scrollIntoViewIfNeeded();
      const before = (await btn.boundingBox()).y;
      if (vp.touch) await btn.tap(); else await btn.click();
      const after = (await btn.boundingBox()).y;
      assert(Math.abs(after - before) < 3, `anahtar ${before} → ${after} kaydı`);
      assert(await page.locator('.dev').isVisible(), 'geliştirici paneli görünmüyor');
      assert(await page.locator('.film-sheet').isVisible(), 'aynı ekran görüntüsü kayboldu');
      assert(/gorunum=gelistirici/.test(page.url()), 'URL güncellenmedi');
    });

    await check('deney masası: JPEG sonuçları depodaki ölçümlerle aynı; belge demosu ve Baştan dene çalışıyor', async () => {
      await page.goto(base + 'deney-masasi/');
      await page.waitForFunction(() => /45[,.]41/.test(document.querySelector('[data-m="std"]')?.textContent ?? ''));
      assert(/41[,.]90/.test(await page.locator('[data-m="rsu"]').innerText()), 'gradyan RSU 41,90 değil');
      await page.locator('#jpeg input[value=checker]').check();
      await page.waitForFunction(() => /51[,.]14/.test(document.querySelector('[data-m="std"]')?.textContent ?? ''));
      await page.locator('#jpeg input[value=noise]').check();
      await page.waitForFunction(() => /22[,.]37/.test(document.querySelector('[data-m="std"]')?.textContent ?? ''), null, { timeout: 5000 });
      assert(/18[,.]97/.test(await page.locator('[data-m="rsu"]').innerText()), 'gürültü RSU 18,97 değil');
      await page.locator('#belge input[value=tarama]').check({ force: true });
      assert((await page.locator('[data-status]').innerText()) === 'NoTextLayer', 'taranmış PDF NoTextLayer değil');
      await page.locator('#belge [data-reset]').click();
      assert((await page.locator('[data-status]').innerText()) === 'Extracted', 'Baştan dene başlangıca dönmedi');
      await noOverflow(page);
    });

    await check('randevu demosu: hizmet süresine göre boş saat, özet ve takvime yerleşme; Baştan dene', async () => {
      await page.goto(base + 'deney-masasi/#randevu');
      const r = page.locator('#randevu');
      const before = await r.locator('[data-slots] button').count();
      await r.locator('input[name=svc][value=sakal]').check({ force: true });
      const longer = await r.locator('[data-slots] button').count();
      assert(before > 0 && longer < before, `uzun hizmette boş saat azalmalı (${before} → ${longer})`);
      await r.locator('[data-slots] button').first().click();
      assert(/Randevun örnek takvime eklendi|added to the sample calendar/.test(await r.locator('[data-summary]').innerText()), 'özet yok');
      assert(await r.locator('.cal .mine').count() >= 1, 'takvimde randevu yok');
      await r.locator('[data-reset]').click();
      assert((await r.locator('.cal .mine').count()) === 0, 'Baştan dene sıfırlamadı');
    });

    await check('arşivde kapalı kaynak filtresi yalnız özel projeleri gösteriyor, özel kartta GitHub bağlantısı yok', async () => {
      await page.goto(base + 'projeler/?kapali=1');
      const cards = page.locator('[data-grid] > li:not([hidden])');
      const n = await cards.count();
      assert(n >= 5, `kapalı kaynak sonucu az: ${n}`);
      assert(await cards.evaluateAll((els) => els.every((e) => e.dataset.private === '1')), 'açık proje karıştı');
      await page.goto(base + 'projeler/maison-berber/');
      const gh = await page.locator('main a[href*="github.com/Salihefendihsa/"]').count();
      assert(gh === 0, `özel proje sayfasında GitHub bağlantısı: ${gh}`);
      const r1 = await page.goto(base + 'projeler/medway/'); assert(r1.status() === 200, 'medway sayfası yok');
    });

    await check('galeri ve yapım notları açılıyor, görseller yükleniyor', async () => {
      for (const p of ['galeri/', 'notlar/', 'rota/', 'hakkimda/', 'en/', 'en/projeler/']) {
        const r = await page.goto(base + p); assert(r.status() === 200, `${p} ${r.status()}`);
        await noOverflow(page); await imagesOk(page);
      }
      await page.goto(base + 'galeri/');
      await page.locator('[data-pick]').nth(2).click();
      assert(/is=g3/.test(page.url()), 'galeri seçimi URL’de değil');
    });

    await check('konsol hatası yok', async () => { assert(consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | ')); });
    await ctx.close();
  }

  results.push('\nGenel');
  await check('hareketi azalt tercihiyle animasyon durur, site kullanılabilir', async () => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(base + 'atolye/');
    const dur = await page.locator('.playhead').first().evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
    assert(dur < 0.01, `animasyon süresi ${dur}s`);
    await page.locator('.hot[data-object="monitor"]').click();
    assert(await page.locator('dialog[data-panel="monitor"]').evaluate((d) => d.open), 'panel açılmadı');
    await ctx.close();
  });
  await check('CV yazdırılınca tek sayfa A4', async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(base + 'cv/');
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    assert(pages === 1, `${pages} sayfa`);
    await ctx.close();
  });
  await check('JS kapalıyken atölye nesneleri proje sayfalarına gidiyor (yedek klasik görünüm)', async () => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(base + 'atolye/');
    await page.locator('.hot[data-object="monitor"]').click();
    await page.waitForURL(/projeler\/maison-berber/);
    await ctx.close();
  });
  await check('dış demo ve kaynak bağlantıları yanıt veriyor', async () => {
    for (const u of ['https://salihefendihsa.github.io/efendi-games/', 'https://github.com/Salihefendihsa/renk-dalgasi', 'https://github.com/Salihefendihsa/navlonix-localdocuments', 'https://github.com/Salihefendihsa/rsu-jpeg-compression']) {
      const r = await fetch(u, { method: 'GET' }); assert(r.ok, `${u} ${r.status}`);
    }
  });
} finally {
  await browser.close();
  server?.kill();
}

console.log(`Test edilen adres: ${base}`);
console.log(results.join('\n'));
console.log(failed ? `\n${failed} test başarısız.` : '\nBütün testler geçti.');
process.exit(failed ? 1 : 0);
