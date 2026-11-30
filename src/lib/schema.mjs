import { z } from 'zod';

const L = z.object({ tr: z.string().min(1), en: z.string().min(1) }).strict();
const relPath = z.string().regex(/^media\/[a-z0-9\-/]+\.(webp|svg|png|jpg|mp4|webm)$/, 'medya yolu media/… ile başlamalı');
const href = z.string().refine((v) => /^https:\/\//.test(v) || /^[a-z0-9\-/#]*$/.test(v), 'bağlantı https:// ya da site içi yol olmalı');

const Image = z.object({ src: relPath, w: z.number().int().positive(), h: z.number().int().positive(), alt: L }).strict();
const MediaItem = Image.extend({ caption: L, mobileSrc: relPath.optional(), mine: z.boolean().optional() });

export const WORKSHOP_OBJECTS = ['monitor', 'kurgu', 'eskiz', 'cihaz', 'tepsi', 'konsol', 'urun', 'arcade', 'deney'];
export const STAGES = ['yayinda', 'calisiyor', 'gelistiriliyor', 'prototip', 'ders'];

export const Project = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  status: z.enum(['published', 'hidden']),
  featured: z.number().int().positive().nullable(),
  category: z.string(),
  tags: z.array(z.string()).min(1).max(6),
  stage: z.enum(STAGES),
  year: z.number().int(),
  private: z.boolean().optional(),
  client: z.boolean().optional(),
  clientName: z.string().optional(),
  clientUrl: z.string().url().optional(),
  team: z.object({
    lead: z.boolean().optional(),
    members: z.array(z.object({ login: z.string(), name: z.string().optional(), did: L.optional() }).strict()).min(1),
    together: L,
    myRole: L,
    myVisible: L,
    tryIt: L,
    roleUnclear: z.boolean().optional(),
  }).strict().optional(),
  repos: z.array(z.object({ name: z.string(), id: z.number().int() }).strict()),
  title: L,
  summary: L,
  stageNote: L,
  cover: Image.nullable(),
  thumb: Image.optional(),
  primaryAction: z.object({ type: z.enum(['watch', 'play', 'demo', 'live', 'read', 'code']), href, label: L }).strict(),
  links: z.array(z.object({ type: z.enum(['source', 'download', 'live']), href: z.string().url(), label: L }).strict()),
  video: z.object({ src: relPath, webm: relPath.optional(), poster: relPath, duration: z.string(), w: z.number(), h: z.number(), caption: L }).strict().optional(),
  embed: z.object({ src: z.string().url(), title: z.string() }).strict().optional(),
  media: z.array(MediaItem).optional(),
  sample: z.object({ title: L, command: z.string(), output: z.string(), note: L }).strict().optional(),
  story: z.object({ who: L, flow: L, contribution: L, evidence: L, now: L }).strict(),
  devView: z.object({
    title: L,
    steps: z.array(L).min(2),
    sample: z.object({ label: L, code: z.string() }).strict().optional(),
    note: L,
    sourceHref: z.string().url().optional(),
  }).strict().optional(),
  sketch: z.object({
    before: z.object({ src: relPath, label: L, alt: L }).strict(),
    after: z.object({ src: relPath, label: L, alt: L }).strict(),
    w: z.number(), h: z.number(), caption: L,
  }).strict().optional(),
  timeline: z.array(z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), commit: z.string(), title: L, text: L, img: relPath, w: z.number(), h: z.number(), alt: L,
  }).strict()).max(3).optional(),
  decisions: z.array(z.object({
    title: L, problem: L, choice: L, effect: L, evidence: z.object({ label: z.string(), href: z.string().url().optional() }).strict(), img: relPath.optional(),
  }).strict()).optional(),
  related: z.array(z.object({ slug: z.string(), relation: L }).strict()).max(2),
  workshop: z.array(z.enum(WORKSHOP_OBJECTS)),
  experiment: z.enum(['jpeg', 'belge', 'randevu']).optional(),
  keywords: z.object({ tr: z.array(z.string()), en: z.array(z.string()) }).strict(),
}).strict();

export const Catalog = z.array(Project);

/** Yalnız yayımlanmış kayıtları döndürür ve kırık ilişkileri ayıklar (yayından kaldırma her yere yansısın). */
export function publishedView(projects) {
  const pub = projects.filter((p) => p.status === 'published');
  const slugs = new Set(pub.map((p) => p.slug));
  return pub.map((p) => ({ ...p, related: p.related.filter((r) => slugs.has(r.slug)) }));
}
