// Yayın kataloğunu doğrular. Derlemeden önce çalışır; hata varsa derleme durur.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { Catalog } from '../src/lib/schema.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const errors = [];
const fail = (m) => errors.push(m);

const site = read('catalog/site.json');
const raw = read('catalog/projects.json');
const parsed = Catalog.safeParse(raw);
if (!parsed.success) {
  for (const i of parsed.error.issues) fail(`şema: [${i.path.join('.')}] ${i.message}`);
  report();
}
const projects = parsed.data;
const categories = new Set(site.categories.map((c) => c.id));
const known = existsSync(join(root, 'catalog/github-public.json')) ? read('catalog/github-public.json') : null;
const publicRepoNames = known ? new Set(known.repos.map((r) => r.name)) : null;
const owner = site.owner.github;

const seen = new Set();
const featured = new Set();
for (const p of projects) {
  const at = `[${p.slug}]`;
  if (seen.has(p.slug)) fail(`${at} slug tekrar ediyor`);
  seen.add(p.slug);
  if (!categories.has(p.category)) fail(`${at} bilinmeyen kategori: ${p.category}`);
  if (p.featured != null && p.status === 'published') {
    if (featured.has(p.featured)) fail(`${at} öne çıkarma sırası tekrar ediyor: ${p.featured}`);
    featured.add(p.featured);
    if (!p.cover) fail(`${at} öne çıkan projenin kapağı olmalı`);
  }
  const files = [p.cover?.src, p.video?.src, p.video?.webm, p.video?.poster, ...(p.media ?? []).map((m) => m.src),
    p.sketch?.before.src, p.sketch?.after.src, ...(p.timeline ?? []).map((t) => t.img), ...(p.decisions ?? []).map((d) => d.img)].filter(Boolean);
  for (const f of files) if (!existsSync(join(root, 'public', f))) fail(`${at} dosya yok: public/${f}`);
  if (p.private) {
    if (p.repos.length) fail(`${at} özel projede repo adı tutulamaz`);
    if (p.links.some((l) => l.href.includes('github.com'))) fail(`${at} özel proje kartı bir GitHub deposuna bağlanamaz`);
  }
  // Bütün GitHub bağlantıları herkese açık bir depoya gitmeli
  const links = JSON.stringify(p).match(new RegExp(`github\\.com/${owner}/([A-Za-z0-9._-]+)`, 'g')) ?? [];
  for (const l of links) {
    const name = l.split('/')[2];
    if (publicRepoNames && !publicRepoNames.has(name)) fail(`${at} herkese açık olmayan depoya bağlantı: ${name}`);
  }
  for (const r of p.repos) if (publicRepoNames && !publicRepoNames.has(r.name)) fail(`${at} depo herkese açık listede yok: ${r.name}`);
  for (const r of p.related) if (!raw.some((x) => x.slug === r.slug)) fail(`${at} ilgili proje yok: ${r.slug}`);
}

report();

function report() {
  if (errors.length) {
    console.error(`Katalog doğrulanamadı (${errors.length} hata):\n- ` + errors.join('\n- '));
    process.exit(1);
  }
  const pub = projects.filter((p) => p.status === 'published');
  console.log(`Katalog geçerli: ${pub.length} yayımlanmış, ${projects.length - pub.length} gizli kayıt.`);
}
