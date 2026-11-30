import rawProjects from '../../catalog/projects.json';
import site from '../../catalog/site.json';
import { Catalog, publishedView } from './schema.mjs';
import type { Lang, L } from './i18n';
import { normalize } from './i18n';

const parsed = Catalog.parse(rawProjects);
export const projects = publishedView(parsed) as any[];
export type Project = (typeof projects)[number];
export { site };

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Site içi yol: dil önekini ve base'i ekler. path "projeler/x/" gibi, başında / olmadan. */
export function href(lang: Lang, path = ''): string {
  if (/^https?:\/\//.test(path)) return path;
  const clean = path.replace(/^\//, '');
  return `${BASE}/${lang === 'en' ? 'en/' : ''}${clean}`;
}
export function asset(path: string): string {
  return `${BASE}/${path.replace(/^\//, '')}`;
}

export const featured = projects.filter((p) => p.featured != null).sort((a, b) => a.featured - b.featured);
export const bySlug = (slug: string) => projects.find((p) => p.slug === slug);

/** Yalnız yayımlanmış kaydı olan kategoriler; boş kategori menüye girmez. */
export const categories = site.categories
  .map((c) => ({ ...c, count: projects.filter((p) => p.category === c.id).length }))
  .filter((c) => c.count > 0);
export const categoryOf = (id: string) => site.categories.find((c) => c.id === id)!;
export const stageLabel = (stage: string, lang: Lang) => (site.stages as Record<string, L>)[stage][lang];

/** "Deneyebileceklerim": gerçekten çalışan bir demosu ya da sitede etkileşimli örneği olanlar. */
export const isTryable = (p: Project) =>
  Boolean(p.experiment) || p.primaryAction.type === 'play' || p.primaryAction.type === 'live' || Boolean(p.video);

/** Teknoloji filtresi için anlamlı, birden fazla projede geçen etiketler. */
export const techTags = (() => {
  const count = new Map<string, number>();
  for (const p of projects) for (const t of p.tags) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([t]) => t);
})();

export function searchText(p: Project, lang: Lang): string {
  return normalize([
    p.title.tr, p.title.en, p.summary[lang], p.tags.join(' '), p.keywords.tr.join(' '), p.keywords.en.join(' '),
    categoryOf(p.category).title.tr, categoryOf(p.category).title.en,
  ].join(' '));
}

/** Atölye nesneleri: katalogdaki "workshop" alanından türetilir; proje yayından kalkınca nesne de kalkar. */
export function workshopObject(id: string) {
  return projects.find((p) => p.workshop.includes(id));
}

export const decisions = projects.flatMap((p) => (p.decisions ?? []).map((d: any, i: number) => ({ ...d, project: p, id: `${p.slug}-${i + 1}` })));

export function galleryItems(lang: Lang) {
  const items: any[] = [];
  for (const p of projects) {
    if (p.video) items.push({ kind: 'video', project: p, src: p.video.src, webm: p.video.webm, poster: p.video.poster, w: p.video.w, h: p.video.h, caption: p.video.caption[lang], alt: p.video.caption[lang], duration: p.video.duration });
    if (p.sketch) items.push({ kind: 'compare', project: p, sketch: p.sketch, caption: p.sketch.caption[lang], src: p.sketch.after.src, alt: p.sketch.after.alt[lang], w: p.sketch.w, h: p.sketch.h });
    if (p.category === 'tasarim-video' || p.category === 'oyunlar') {
      if (p.cover && !p.cover.src.endsWith('.svg')) items.push({ kind: 'image', project: p, src: p.cover.src, w: p.cover.w, h: p.cover.h, alt: p.cover.alt[lang], caption: p.summary[lang] });
      for (const m of p.media ?? []) items.push({ kind: 'image', project: p, src: m.src, w: m.w, h: m.h, alt: m.alt[lang], caption: m.caption[lang] });
    }
  }
  return items.map((x, i) => ({ ...x, id: `g${i + 1}` }));
}

// Kategori renkleri (kartlarda görseli olmayan projeler ve kategori başlıkları için)
export const CAT_COLOR: Record<string, [string, string]> = {
  musteri: ['#d4574a', '#f3a64a'], urunler: ['#3f7a8a', '#6fbf9a'], ortak: ['#3a5bb0', '#7ad1ff'], 'yapay-zeka': ['#5b3fa8', '#ff7ad9'],
  oyunlar: ['#2a2050', '#7a6bff'], 'tasarim-video': ['#b0413e', '#f2c46d'], gelistirici: ['#33415a', '#5ab4ff'], egitim: ['#5e3b22', '#d8c27a'],
};
/** Bir kategorideki projeler: önce öne çıkanlar, sonra görseli olanlar, sonra yıl. */
export function projectsIn(cat: string) {
  return projects.filter((p) => p.category === cat).sort((a, b) => (a.featured ?? 99) - (b.featured ?? 99) || Number(!!b.cover) - Number(!!a.cover) || b.year - a.year);
}
/** Kartta gösterilecek görsel: kapak, yoksa küçük görsel, yoksa ilk medya. */
export const imageOf = (p: any) => p.thumb ?? p.cover ?? (p.media ?? [])[0] ?? null;
