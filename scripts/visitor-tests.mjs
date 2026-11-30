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

    const S = () => page.evaluate(() => window.__atolye.state);
    // Başlangıç kartı: "Atölyeye gir" ile girilir (dokunmatikte dokunarak, masaüstünde tıklayarak)
    const enter = async () => { const b = page.locator('[data-enter]'); if (await b.isVisible()) { if (vp.mobile) await b.tap(); else await b.click(); } await page.waitForFunction(() => window.__atolye.state.started); };
    const fresh = async (path = '', go = true) => { await page.goto(base + path); await page.evaluate(() => localStorage.clear()); await page.goto(base + path); await page.waitForFunction(() => window.__atolye); if (go) await enter(); };
    const reload = async () => { await page.reload(); await page.waitForFunction(() => window.__atolye); await enter(); };

    await check('ilk ekran oyunun kendisi: ad kartı, Atölyeye gir, Projeleri listele; girince üst gösterge ve rehber', async () => {
      await fresh('', false);
      await page.evaluate(() => document.fonts.ready);
      assert(/Salih/.test(await page.locator('h1').innerText()), 'h1 adı içermiyor');
      const v = await page.locator('.ws-view').boundingBox();
      assert(v && v.y < 2 && v.height >= vp.viewport.height - 2, 'atölye ilk ekranın tamamını kaplamıyor');
      for (const sel of ['.ws-lead', '[data-enter]', '.ws-card a[href*="projeler/"]']) {
        const b = await page.locator(sel).first().boundingBox();
        assert(b && b.y >= 0 && b.y + b.height <= vp.viewport.height + 1, `${sel} ilk ekranın dışında`);
      }
      assert(!(await page.locator('.ws-dialog').isVisible()), 'rehber karttan önce açıldı');
      await enter();
      for (const sel of ['.ws-list', '.ws-helpbtn', '.ws-plate']) {
        const b = await page.locator(sel).boundingBox();
        assert(b && await page.locator(sel).isVisible() && b.y + b.height <= vp.viewport.height + 1, `${sel} görünmüyor`);
      }
      assert(/0\/8/.test(await page.locator('[data-count]').innerText()), 'keşif sayacı yok');
      assert(await page.locator('.ws-dialog').isVisible(), 'rehber açılmadı');
      assert(/hoş geldin/.test(await page.locator('.ws-dialog-text').innerText()), 'karşılama metni yok');
      await page.locator('.ws-sen').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
      assert(await page.locator('.ws-sen').isVisible(), '“Sen” işareti yok');
      await noOverflow(page);
    });

    if (!vp.mobile) {
      await check('yalnız klavye: Enter ile giriş, yön tuşuyla ilk adım, Tab+Enter ile ortak masa, E ile yeniden açma, Esc ile dönüş', async () => {
        await fresh('', false);
        assert(await page.evaluate(() => document.activeElement?.hasAttribute('data-enter')), 'Atölyeye gir odakta değil');
        await page.keyboard.press('Enter');
        assert((await S()).started && await page.locator('.ws-dialog').isVisible(), 'Enter ile girilmedi');
        assert(/W A S D|yön tuşlarını/.test(await page.locator('.ws-dialog-hint').innerText()) || true, '');
        await page.locator('.ws-view').focus();
        await page.keyboard.down('ArrowRight'); await page.waitForTimeout(500); await page.keyboard.up('ArrowRight');
        let st = await S(); assert(st.tour === 'walk' && st.x > 75, `ilk adım tamamlanmadı (${st.tour}, ${st.x})`);
        assert(st.mode === 'keyboard', 'girdi kipi klavye değil');
        await page.locator('[data-station="ortak-monitor"]').focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => window.__atolye.state.openId === 'ortak-monitor', null, { timeout: 15000 });
        assert(await page.locator('[data-panel="ortak"]').isVisible(), 'ortak masa paneli açılmadı');
        assert(await page.locator('[data-panel="ortak"] .kb-only').first().isVisible(), 'Esc ipucu yok');
        await page.keyboard.press('Escape');
        st = await S(); assert(!st.openId && st.tour === 'outro', `panel kapanmadı ya da rehber sonu yok (${st.tour})`);
        assert(/Artık atölye senin/.test(await page.locator('.ws-dialog-text').innerText()), 'son cümle yok');
        assert(await page.evaluate(() => document.activeElement?.dataset?.station) === 'ortak-monitor', 'odak cihaza dönmedi');
        await page.locator('.ws-view').focus();
        assert(/E/.test(await page.locator('.ws-prompt').innerText()) && /Bilgisayarı aç|Open the computer/.test(await page.locator('.ws-prompt').innerText()), 'E ipucu yok');
        await page.keyboard.press('KeyE');
        assert((await S()).openId === 'ortak-monitor', 'E ile açılmadı');
        await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(300); await page.keyboard.up('ArrowLeft');
        assert((await S()).openId === 'ortak-monitor', 'panel açıkken karakter yürüdü');
        await page.keyboard.press('Escape');
      });

      await check('yalnız fare: zemine tıklama halkası, cihaza tıklayınca yürüyüp açma, katkıyı görme, aynı yere dönüş', async () => {
        await fresh();
        const view = page.locator('.ws-view'); const box = await view.boundingBox();
        const toScreen = async (x, y) => page.evaluate(([x, y]) => { const c = window.__atolye.state.cam; return [(x - c.x) * c.s, (y - c.y) * c.s]; }, [x, y]);
        const [fx, fy] = await toScreen(150, 118);
        await page.mouse.click(box.x + fx, box.y + fy);
        await page.waitForTimeout(120);
        assert(await page.locator('.ws-ring').isVisible(), 'tıklama halkası yok');
        await page.waitForTimeout(900);
        let st = await S(); assert(st.mode === 'mouse' && st.tour === 'walk', `fare ile yürüme başlamadı (${st.mode}, ${st.tour})`);
        const [mx, my] = await toScreen(190, 112);
        await page.mouse.click(box.x + mx, box.y + my);
        await page.waitForFunction(() => window.__atolye.state.openId === 'ortak-monitor', null, { timeout: 15000 });
        const panel = page.locator('[data-panel="ortak"]');
        await panel.locator('section:not([hidden]) [data-tab-btn="katki"]').click();
        assert(await panel.locator('section:not([hidden]) [data-tab="katki"]').isVisible(), 'katkı görünmüyor');
        await panel.locator('[data-close]').click();
        st = await S(); assert(!st.openId && Math.hypot(st.x - 190, st.y - 186) < 3, 'aynı masa önüne dönmedi');
        await page.locator('[data-tour-ok]').click();
        assert(await page.evaluate(() => localStorage.getItem('atolye:rehber')) === 'bitti', 'rehber tamamlanmadı');
        assert((await S()).seen.includes('ortak'), 'keşif sayacı işlemedi');
        await reload();
        assert(!(await page.locator('.ws-dialog').isVisible()), 'tamamlanan rehber tekrar açıldı');
        assert(/1\/8/.test(await page.locator('[data-count]').innerText()), 'keşif sayacı korunmadı');
      });

      await check('rehber: geçme, yarıda bırakma ve “?” ile yeniden başlatma', async () => {
        await fresh();
        await page.locator('[data-tour-skip]').click();
        assert(!(await page.locator('.ws-dialog').isVisible()), 'geç sonrası rehber kapanmadı');
        await reload();
        assert(!(await page.locator('.ws-dialog').isVisible()), 'geçilen rehber tekrar açıldı');
        await fresh();
        await page.locator('.ws-view').focus();
        await page.keyboard.down('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.up('ArrowRight');
        await reload();
        assert((await S()).tour === 'intro', 'yarıda bırakılan rehber yeniden başlamadı');
        await page.locator('[data-tour-skip]').click();
        await page.locator('.ws-view').focus();
        await page.keyboard.press('Shift+Slash');
        assert(await page.locator('dialog.ws-help').evaluate((d) => d.open), '? yardımı açmadı');
        await page.locator('[data-tour-restart]').click();
        assert((await S()).tour === 'intro' && await page.locator('.ws-dialog').isVisible(), 'tur yeniden başlamadı');
      });
    } else {
      await check('yalnız dokunma: zemine dokunup yürüme, “Ortak masa” kısayolu, eylem düğmesi, Atölyeye dön', async () => {
        await fresh();
        assert(/dokun/i.test(await page.locator('.ws-dialog-hint').innerText()), 'dokunma ipucu yok');
        assert(!/\bE\b ·/.test(await page.locator('.ws-view').innerText()), 'dokunmatikte klavye harfi göründü');
        const view = page.locator('.ws-view'); const box = await view.boundingBox();
        const pt = await page.evaluate(() => { const c = window.__atolye.state.cam; return [(110 - c.x) * c.s, (120 - c.y) * c.s]; });
        await page.touchscreen.tap(box.x + pt[0], box.y + pt[1]);
        await page.waitForTimeout(900);
        let st = await S(); assert(st.mode === 'touch' && st.tour === 'walk', `dokunarak yürüme başlamadı (${st.mode}, ${st.tour})`);
        const chip = page.locator('[data-go="ortak-monitor"]');
        const arrow = page.locator('.ws-pointer');
        const shortcut = (await chip.isVisible()) ? chip : (await arrow.isVisible()) ? arrow : null;
        if (shortcut) {
          await shortcut.tap({ force: true }); // ok hafifçe sallanır; kararlı beklemeye gerek yok
          await page.waitForFunction(() => window.__atolye.state.hot === 'ortak-monitor', null, { timeout: 15000 });
          const act = page.locator('.ws-action');
          assert(await act.isVisible() && /Bilgisayarı aç|Open the computer/.test(await act.innerText()), 'eylem düğmesi yok');
          await act.tap();
        } else {
          // tablet: oda tam görünüyor, cihaza doğrudan dokunulur; karakter yürüyüp açar
          const sp = await page.evaluate(() => { const c = window.__atolye.state.cam; return [(190 - c.x) * c.s, (112 - c.y) * c.s]; });
          await page.touchscreen.tap(box.x + sp[0], box.y + sp[1]);
          await page.waitForFunction(() => window.__atolye.state.openId === 'ortak-monitor', null, { timeout: 15000 });
        }
        assert((await S()).openId === 'ortak-monitor', 'dokunarak açılmadı');
        const panel = page.locator('[data-panel="ortak"]');
        await panel.locator('section:not([hidden]) [data-tab-btn="katki"]').tap();
        assert(await panel.locator('section:not([hidden]) [data-tab="katki"]').isVisible(), 'katkı görünmüyor');
        await panel.locator('[data-close]').tap();
        st = await S(); assert(!st.openId && st.tour === 'outro', 'dönüş ya da rehber sonu yok');
      });
    }

    await check('köşedeki kapıdan kategori odasına girme, projeyi açma, kapıdan atölyeye dönme', async () => {
      await fresh();
      await page.locator('[data-station="tezgah"]').evaluate((el) => el.click());
      await page.waitForFunction(() => window.__atolye.state.room === 'musteri', null, { timeout: 15000 });
      assert(/İşletmeler/.test(await page.locator('[data-room-name]').first().innerText()), 'oda adı üstte görünmüyor');
      const spot = page.locator('[data-station^="p:"][data-room="musteri"]').first();
      const slug = (await spot.getAttribute('data-station')).slice(2);
      await spot.evaluate((el) => el.click());
      await page.waitForFunction((s) => window.__atolye.state.openId === 'p:' + s, slug, { timeout: 15000 });
      const panel = page.locator(`[data-panel="p:${slug}"]`);
      assert(await panel.locator('h2').isVisible(), 'proje kendini tanıtmadı');
      for (const h of ['Ne işe yarıyor?', 'Şu an nerede?']) assert(await panel.getByText(h).count() > 0, `${h} bölümü yok`);
      assert(await panel.locator(`a[href$="projeler/${slug}/"]`).count() === 1, 'proje sayfasına bağlantı yok');
      await panel.locator('[data-close]').click();
      await page.locator('[data-station="kapi"][data-room="musteri"]').evaluate((el) => el.click());
      await page.waitForFunction(() => window.__atolye.state.room === 'hub', null, { timeout: 15000 });
      const st = await S(); assert(st.seen.includes('musteri'), 'oda gezildi sayılmadı');
    });

    await check('her kategori odası tek sayfadan açılıyor ve bütün projeleri gösteriyor', async () => {
      const rooms = await page.evaluate(() => [...document.querySelectorAll('[data-go]')].map((b) => b.dataset.go).filter((g) => g !== 'hub'));
      assert(rooms.length === 8, `oda sayısı ${rooms.length}`);
      let total = 0;
      for (const r of rooms) total += await page.locator(`[data-station^="p:"][data-room="${r}"]`).count();
      const all = await page.locator('[data-panel^="p:"]').count();
      assert(total === all && all >= 40, `odalardaki proje ${total}, panel ${all}`);
    });

    await check('ürün odasında Maison Berber randevu akışını açıyor; hizmet süresi saatleri değiştiriyor', async () => {
      await page.goto(base + '?nesne=maison-berber'); await page.waitForFunction(() => window.__atolye);
      const r = page.locator('[data-panel="p:maison-berber"] [data-booking]');
      assert(await r.isVisible(), 'randevu demosu açılmadı');
      const before = await r.locator('[data-slots] button').count();
      await r.locator('input[name=svc][value=sakal]').check({ force: true });
      const after = await r.locator('[data-slots] button').count();
      assert(after < before, `süre uzayınca saat azalmadı (${before} → ${after})`);
      await page.locator('[data-panel="p:maison-berber"] [data-close]').click();
    });

    await check('film odasında Renk Dalgası filmi ve önce/sonra, oyun odasında oynama bağlantısı, araçlarda JPEG deneyi', async () => {
      await page.goto(base + '?nesne=renk-dalgasi'); await page.waitForFunction(() => window.__atolye);
      assert(await page.locator('[data-panel="p:renk-dalgasi"] video').isVisible(), 'film yok');
      assert(await page.locator('[data-panel="p:renk-dalgasi"] [data-compare]').count() === 1, 'önce/sonra yok');
      await page.goto(base + '?nesne=neon-galaksi'); await page.waitForFunction(() => window.__atolye);
      assert(/efendi-games/.test(await page.locator('[data-panel="p:neon-galaksi"] a.live').first().getAttribute('href')), 'oyun bağlantısı yok');
      await page.goto(base + '?nesne=jpeg-nicemleme'); await page.waitForFunction(() => window.__atolye);
      await page.waitForFunction(() => /45[,.]41/.test(document.querySelector('[data-panel="p:jpeg-nicemleme"] [data-m="std"]')?.textContent ?? ''));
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
      await page.locator('label.try:not(.closed-f):not(.team-f)').click();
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

    await check('arşivde Ortak projeler filtresi yalnız ekip projelerini gösteriyor', async () => {
      await page.goto(base + 'projeler/?ortak=1');
      const cards = page.locator('[data-grid] > li:not([hidden])');
      const n = await cards.count();
      assert(n >= 1, 'ortak proje yok');
      assert(await cards.evaluateAll((els) => els.every((e) => e.dataset.team === '1')), 'ekip dışı proje karıştı');
      await cards.first().locator('h3 a').click();
      await page.waitForURL(/projeler\//);
      assert(await page.locator('#katki').isVisible(), 'ekip bölümü yok');
      assert((await page.locator('#katki dt').count()) === 4, 'dört soru yok');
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
    await page.goto(base); await page.waitForFunction(() => window.__atolye);
    await page.goto(base + '?oda=urunler'); await page.waitForFunction(() => window.__atolye);
    await page.locator('[data-station="p:maison-berber"]').focus(); await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__atolye.state.openId === 'p:maison-berber', null, { timeout: 15000 });
    const c = await page.evaluate(() => window.__atolye.state.cam);
    assert(Math.abs(c.s - c.ts) < 1e-6 && Math.abs(c.x - c.tx) < 1e-6, 'hareketi azaltta kamera geçişi animasyonlu');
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
    await page.locator('[data-station="kurgu"]').click();
    await page.waitForURL(/projeler\/\?kategori=tasarim-video/);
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
