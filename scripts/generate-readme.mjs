// README.md'nin işaretli bölümlerini yayın kataloğundan üretir. Elle yazılmış diğer bölümlere dokunmaz.
// Bir proje yayından kaldırılınca README seçkisi de bir sonraki çalıştırmada güncellenir.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Catalog, publishedView } from '../src/lib/schema.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://salihefendihsa.github.io/portfolyo/';
const projects = publishedView(Catalog.parse(JSON.parse(readFileSync(join(root, 'catalog/projects.json'), 'utf8'))));
const site = JSON.parse(readFileSync(join(root, 'catalog/site.json'), 'utf8'));
const readmePath = join(root, 'README.md');
let readme = readFileSync(readmePath, 'utf8');

function replaceBlock(name, body) {
  const re = new RegExp(`(<!-- ${name}:START -->)[\\s\\S]*?(<!-- ${name}:END -->)`);
  if (!re.test(readme)) throw new Error(`README'de ${name} işareti yok`);
  readme = readme.replace(re, `$1\n<!-- scripts/generate-readme.mjs üretir; elle düzenlemeyin. -->\n${body}\n$2`);
}

// 1. satır: öne çıkan kapalı kaynak çalışmalar; 2. satır: farklı türden açık işler (oyun, araç, görsel)
const feat = projects.filter((p) => p.featured != null && p.cover).sort((a, b) => a.featured - b.featured);
const closed = feat.filter((p) => p.private).slice(0, 3);
const used = new Set(closed.map((p) => p.slug));
const pickOpen = (fn) => projects.find((p) => !p.private && !used.has(p.slug) && p.cover && fn(p));
const open = [
  pickOpen((p) => p.primaryAction.type === 'play'),
  pickOpen((p) => p.experiment === 'jpeg') ?? pickOpen((p) => p.experiment),
  pickOpen((p) => p.category === 'tasarim-video' && p.video),
].filter(Boolean);
const kind = (p) => (p.private ? 'Kapalı kaynak · ' : '') + (p.primaryAction.type === 'play' ? 'Oynanabilir ürün' : p.experiment ? 'Denenebilir demo' : p.video ? 'Video ve görsel' : 'Ürün');
// docs/readme/<slug>.webp küçük görseli kapaktan farklı bir ekransa, alternatif metni burada
const THUMB_ALT = { 'jpeg-nicemleme': 'Deney masasındaki JPEG demosu: aynı görüntü orijinal, standart tabloyla ve rastgele tabloyla yan yana, altında PSNR değerleri.' };
// Küçük görsel kapaktan farklı bir medya dosyasından kırpıldıysa alternatif metin o medyadan gelir
const THUMB_FROM = { navlonix: '03-ilan-detayi-teslimat-qr.webp', medway: 'medway-tesvik-simulatoru.webp' };
const altOf = (p) => THUMB_ALT[p.slug] ?? (THUMB_FROM[p.slug] && (p.media ?? []).find((m) => m.src.endsWith(THUMB_FROM[p.slug]))?.alt.tr) ?? p.cover.alt.tr;
const cell = (p) => {
  const url = `${SITE}projeler/${p.slug}/`;
  const img = existsSync(join(root, `docs/readme/${p.slug}.webp`)) ? `docs/readme/${p.slug}.webp` : `public/${p.cover.src}`;
  return `<td width="33%" valign="top"><a href="${url}"><img src="${img}" alt="${altOf(p).replace(/"/g, '&quot;')}" width="100%"></a><br><sub>${kind(p)}</sub><br><a href="${url}"><b>${p.title.tr}</b></a><br>${p.summary.tr}</td>`;
};
const NL = '\n';
const row = (list) => (list.length ? `<tr>${NL}${list.map(cell).join(NL)}${NL}</tr>` : '');
replaceBlock('SECKI', `<table>${NL}${[row(closed), row(open)].filter(Boolean).join(NL)}${NL}</table>`);

// Ortak çalışmalar: en güçlü ekip projeleri, gerçek görsel + katkıyı anlatan tek cümle
const mineN = (p) => (p.media ?? []).filter((m) => m.mine).length;
const team = projects.filter((p) => p.team && p.cover).sort((a, b) => Number(!!b.team.lead) - Number(!!a.team.lead) || mineN(b) - mineN(a)).slice(0, 3);
const firstSentence = (t) => (t.match(/^.*?[.!?](\s|$)/)?.[0] ?? t).trim();
const teamCell = (p) => {
  const url = `${SITE}projeler/${p.slug}/#katki`;
  const mine = (p.media ?? []).find((m) => m.mine);
  const img = `public/${(mine ?? p.cover).src}`;
  const alt = (mine ?? p.cover).alt.tr;
  const who = p.team.members.map((m) => '@' + m.login).join(', ');
  return `<td width="33%" valign="top"><a href="${url}"><img src="${img}" alt="${alt.replace(/"/g, '&quot;')}" width="100%"></a><br><a href="${url}"><b>${p.title.tr}</b></a><br>${firstSentence(p.team.myRole.tr)}<br><sub>Ekip: @Salihefendihsa, ${who}</sub></td>`;
};
replaceBlock('ORTAK', team.length ? `<table>${NL}<tr>${NL}${team.map(teamCell).join(NL)}${NL}</tr>${NL}</table>${NL}${NL}[Bütün ortak projeler](${SITE}projeler/?ortak=1)` : `[Ortak projeler](${SITE}projeler/?ortak=1)`);

const cats = site.categories
  .map((c) => ({ c, list: projects.filter((p) => p.category === c.id) }))
  .filter((x) => x.list.length);
const stage = (s) => site.stages[s].tr;
replaceBlock('KATALOG', cats.map(({ c, list }) =>
  `**${c.title.tr}** (${list.length})\n\n` + list.map((p) => `- [${p.title.tr}](${SITE}projeler/${p.slug}/): ${p.summary.tr} _${stage(p.stage)}._`).join('\n')
).join('\n\n'));

writeFileSync(readmePath, readme);
console.log(`README güncellendi: ${closed.length + open.length} seçki, ${projects.length} proje.`);
