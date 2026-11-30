// Derleme çıktısını denetler:
//  1) Site içi bağlantı ve dosya yolları gerçekten var mı (base yolu dahil)?
//  2) Yayın kataloğu dışındaki depo adları ya da özel bilgiler statik dosyalara sızmış mı?
// Özel depo adlarının listesi bu depoda TUTULMAZ. İsteğe bağlı olarak PRIVATE_DENYLIST ortam
// değişkeni, depo dışındaki bir dosyanın yolunu gösterebilir (satır başına bir kelime).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const BASE = '/portfolyo/';
const errors = [];

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(dist);
const textFiles = files.filter((f) => ['.html', '.js', '.css', '.json', '.svg', '.xml', '.txt'].includes(extname(f)));

// 1) Bağlantılar
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const html = readFileSync(f, 'utf8');
  for (const m of html.matchAll(/(?:href|src|srcset|poster)="([^"#?]+)[^"]*"/g)) {
    const url = m[1];
    if (!url.startsWith(BASE)) continue;
    let target = join(dist, url.slice(BASE.length));
    if (url.endsWith('/')) target = join(target, 'index.html');
    if (!existsSync(target)) errors.push(`${f.slice(dist.length)} → kırık yol: ${url}`);
  }
}

// 2) Sızıntı denetimi: yalnız herkese açık depolara GitHub bağlantısı
const pub = JSON.parse(readFileSync(join(root, 'catalog/github-public.json'), 'utf8'));
const publicNames = new Set(pub.repos.map((r) => r.name.toLowerCase()));
publicNames.add('portfolyo');
const deny = process.env.PRIVATE_DENYLIST && existsSync(process.env.PRIVATE_DENYLIST)
  ? readFileSync(process.env.PRIVATE_DENYLIST, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  : [];
for (const f of textFiles) {
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/github\.com\/Salihefendihsa\/([A-Za-z0-9._-]+)/g)) {
    if (!publicNames.has(m[1].toLowerCase())) errors.push(`${f.slice(dist.length)} → herkese açık olmayan depo bağlantısı: ${m[1]}`);
  }
  for (const w of deny) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu');
    if (re.test(s)) errors.push(`${f.slice(dist.length)} → yasak kelime: ${w.slice(0, 3)}…`);
  }
  if (/gh[opsu]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|BEGIN (RSA|OPENSSH) PRIVATE KEY/.test(s)) errors.push(`${f.slice(dist.length)} → kimlik bilgisi benzeri metin`);
}

if (errors.length) {
  console.error(`dist denetimi başarısız (${errors.length}):\n- ` + [...new Set(errors)].join('\n- '));
  process.exit(1);
}
console.log(`dist denetimi geçti: ${files.length} dosya, ${files.filter((x) => x.endsWith('.html')).length} sayfa${deny.length ? `, ${deny.length} yasak kelime` : ''}.`);
