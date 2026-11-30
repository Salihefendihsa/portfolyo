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

// Üç farklı türden iş: ürün ekranı (oynanabilir), etkileşimli araç, görsel çalışma
const pickBy = (fn) => projects.filter((p) => p.featured != null).sort((a, b) => a.featured - b.featured).find(fn);
const picks = [
  pickBy((p) => p.primaryAction.type === 'play'),
  pickBy((p) => p.experiment === 'jpeg') ?? pickBy((p) => p.experiment),
  pickBy((p) => p.category === 'tasarim-video'),
].filter(Boolean);
const kind = (p) => (p.primaryAction.type === 'play' ? 'Oynanabilir ürün' : p.experiment ? 'Etkileşimli araç' : 'Görsel çalışma');
// docs/readme/<slug>.webp küçük görseli kapaktan farklı bir ekransa, alternatif metni burada
const THUMB_ALT = { 'jpeg-nicemleme': 'Deney masasındaki JPEG demosu: aynı görüntü orijinal, standart tabloyla ve rastgele tabloyla yan yana, altında PSNR değerleri.' };
const cell = (p) => {
  const url = `${SITE}projeler/${p.slug}/`;
  return `<td width="33%" valign="top"><a href="${url}"><img src="${existsSync(join(root, `docs/readme/${p.slug}.webp`)) ? `docs/readme/${p.slug}.webp` : `public/${p.cover.src}`}" alt="${(THUMB_ALT[p.slug] ?? p.cover.alt.tr).replace(/"/g, '&quot;')}" width="100%"></a><br><sub>${kind(p)}</sub><br><a href="${url}"><b>${p.title.tr}</b></a><br>${p.summary.tr}</td>`;
};
replaceBlock('SECKI', `<table>\n<tr>\n${picks.map(cell).join('\n')}\n</tr>\n</table>`);

const cats = site.categories
  .map((c) => ({ c, list: projects.filter((p) => p.category === c.id) }))
  .filter((x) => x.list.length);
const stage = (s) => site.stages[s].tr;
replaceBlock('KATALOG', cats.map(({ c, list }) =>
  `**${c.title.tr}** (${list.length})\n\n` + list.map((p) => `- [${p.title.tr}](${SITE}projeler/${p.slug}/): ${p.summary.tr} _${stage(p.stage)}._`).join('\n')
).join('\n\n'));

writeFileSync(readmePath, readme);
console.log(`README güncellendi: ${picks.length} seçki, ${projects.length} proje.`);
