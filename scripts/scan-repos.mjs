// Herkese açık GitHub depolarını tarar ve yalnız inceleme listesini günceller.
// - Kimlik doğrulaması kullanmaz: yalnız herkese açık veri okunur, özel depo bilgisi buraya giremez.
// - Editoryal metinlere dokunmaz. Yalnız yeniden adlandırılmış deponun adını/bağlantısını düzeltir.
// - Aynı taramayı iki kez çalıştırmak aynı sonucu verir (depo kimliğiyle eşleştirilir).
// Kullanım: npm run scan            → tarama
//           npm run scan -- --links → ek olarak demo/kaynak bağlantılarını yoklar
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const P = (p) => join(root, p);
const readJson = (p, d) => (existsSync(P(p)) ? JSON.parse(readFileSync(P(p), 'utf8')) : d);
const writeJson = (p, v) => writeFileSync(P(p), JSON.stringify(v, null, 2) + '\n');

const site = readJson('catalog/site.json');
const owner = site.owner.github;
const checkLinks = process.argv.includes('--links');

async function fetchPublicRepos() {
  const out = [];
  for (let page = 1; page < 20; page++) {
    const res = await fetch(`https://api.github.com/users/${owner}/repos?type=owner&per_page=100&page=${page}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolyo-scan' },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    const batch = await res.json();
    out.push(...batch.filter((r) => !r.private));
    if (batch.length < 100) break;
  }
  return out
    .map((r) => ({
      id: r.id, name: r.name, description: r.description ?? '', homepage: r.homepage || null,
      fork: r.fork, archived: r.archived, pushedAt: r.pushed_at, url: r.html_url,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const repos = await fetchPublicRepos();
const byId = new Map(repos.map((r) => [r.id, r]));
const projects = readJson('catalog/projects.json');
const queue = readJson('catalog/review-queue.json', { note: '', pending: [], ignored: [], renamed: [], missing: [], linkIssues: [] });
queue.note = 'Tarama burayı doldurur; yayına alma kararı insanındır. Bir depoyu yayına almak için catalog/projects.json içine kayıt ekleyin, istemiyorsanız kimliğini "ignored" listesine taşıyın.';

// 1) Yeniden adlandırma: kimlik aynı, ad farklı → yalnız ad ve GitHub bağlantıları güncellenir
let changed = false;
for (const p of projects) {
  for (const r of p.repos) {
    const live = byId.get(r.id);
    if (live && live.name !== r.name) {
      const from = r.name;
      const text = JSON.stringify(p).split(`github.com/${owner}/${from}"`).join(`github.com/${owner}/${live.name}"`)
        .split(`github.com/${owner}/${from}/`).join(`github.com/${owner}/${live.name}/`);
      Object.assign(p, JSON.parse(text));
      p.repos.find((x) => x.id === r.id).name = live.name;
      if (!queue.renamed.some((x) => x.id === r.id && x.to === live.name)) queue.renamed.push({ id: r.id, from, to: live.name, slug: p.slug });
      changed = true;
    }
  }
}

// 2) Kaybolan depo (silinmiş ya da özele alınmış): kayıt otomatik silinmez, incelemeye düşer
const referenced = new Set(projects.flatMap((p) => p.repos.map((r) => r.id)));
queue.missing = projects.flatMap((p) => p.repos.filter((r) => !byId.has(r.id)).map((r) => ({ id: r.id, name: r.name, slug: p.slug })));

// 3) Yeni depolar: katalogda ve yok sayılanlarda olmayanlar bekleyen listeye bir kez eklenir
const ignored = new Set(queue.ignored.map((x) => x.id));
const pendingIds = new Set(queue.pending.map((x) => x.id));
for (const r of repos) {
  if (referenced.has(r.id) || ignored.has(r.id) || pendingIds.has(r.id) || r.name === `${owner}.github.io` || r.name === 'portfolyo') continue;
  queue.pending.push({ id: r.id, name: r.name, description: r.description, url: r.url, homepage: r.homepage, pushedAt: r.pushedAt, foundAt: new Date().toISOString().slice(0, 10) });
}
queue.pending = queue.pending.filter((x) => byId.has(x.id) && !referenced.has(x.id));

// 4) İsteğe bağlı bağlantı yoklaması: kırık demo otomatik kaldırılmaz, raporlanır
if (checkLinks) {
  queue.linkIssues = [];
  const urls = projects.filter((p) => p.status === 'published').flatMap((p) => [
    ...(p.primaryAction.href.startsWith('https://') ? [{ slug: p.slug, url: p.primaryAction.href }] : []),
    ...p.links.map((l) => ({ slug: p.slug, url: l.href })),
    ...(p.embed ? [{ slug: p.slug, url: p.embed.src }] : []),
  ]);
  for (const u of urls) {
    try {
      const res = await fetch(u.url, { method: 'GET', redirect: 'follow', headers: { 'User-Agent': 'portfolyo-scan' } });
      if (res.status >= 400) queue.linkIssues.push({ ...u, status: res.status, checkedAt: new Date().toISOString() });
    } catch (e) {
      queue.linkIssues.push({ ...u, status: 'error', error: String(e.message ?? e), checkedAt: new Date().toISOString() });
    }
  }
}

writeJson('catalog/github-public.json', { owner, scannedAt: new Date().toISOString().slice(0, 10), repos });
writeJson('catalog/review-queue.json', queue);
if (changed) writeJson('catalog/projects.json', projects);

console.log(`Herkese açık depo: ${repos.length}`);
console.log(`İnceleme bekleyen: ${queue.pending.length} · yeniden adlandırılan: ${queue.renamed.length} · kaybolan: ${queue.missing.length}${checkLinks ? ` · kırık bağlantı: ${queue.linkIssues.length}` : ''}`);
