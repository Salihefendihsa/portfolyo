// Atölye oyun motoru: tek Canvas, birden çok oda (hol + her kategori için bir oda), kendi kamera/yol bulma/girdi katmanı.
import { W, H, drawCharacter, hubRoom, galleryRoom, hubDoorOf, type StationDef, type DrawState, type RoomDef } from './room';

type Mode = 'keyboard' | 'mouse' | 'touch';
interface Cfg {
  lang: 'tr' | 'en';
  images: Record<string, string>;
  stations: Record<string, { name: string; verb: string }>;
  rooms: { id: string; title: string; colors: [string, string]; items: { slug: string; title: string; summary: string; client?: string; stage: string; team?: boolean; imgs: string[]; video?: string; webm?: string }[] }[];
  t: Record<string, string>;
}

const TOUR_KEY = 'atolye:rehber';
const SEEN_KEY = 'atolye:gezilen';
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch {} },
  del(k: string) { try { localStorage.removeItem(k); } catch {} },
};

export function startAtelier(root: HTMLElement) {
  const cfg: Cfg = JSON.parse(root.querySelector('script[data-cfg]')!.textContent!);
  const T = cfg.t;
  const canvas = root.querySelector<HTMLCanvasElement>('canvas.ws-canvas')!;
  const view = root.querySelector<HTMLElement>('.ws-view')!;
  const ctx = canvas.getContext('2d')!;
  const bg = document.createElement('canvas');
  let bgScale = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isNarrow = () => view.clientWidth < 760;

  // ---------- Odalar ----------
  const rooms: Record<string, RoomDef> = { hub: hubRoom() };
  for (const r of cfg.rooms) rooms[r.id] = galleryRoom(r.id, r.title, r.colors, r.items.map((it) => ({ slug: it.slug, title: it.title, imgKey: `p:${it.slug}:0`, imgKeys: it.imgs.map((_, i) => `p:${it.slug}:${i}`) })));
  let room: RoomDef = rooms.hub;
  const roomTitle = (id: string) => (id === 'hub' ? T.hubName : cfg.rooms.find((r) => r.id === id)?.title ?? id);

  // ---------- Görseller (odaya girince yüklenir) ----------
  const img: Record<string, HTMLImageElement | null> = {};
  const load = (k: string, src: string) => { if (img[k]) return; const im = new Image(); im.decoding = 'async'; if (!k.startsWith('p:')) im.onload = () => { if (room.id === 'hub') paintBg(true); }; im.src = src; img[k] = im; };
  for (const [k, src] of Object.entries(cfg.images)) load(k, src);
  const loadRoom = (id: string) => { const r = cfg.rooms.find((x) => x.id === id); r?.items.forEach((it) => it.imgs.forEach((src, i) => load(`p:${it.slug}:${i}`, src))); };
  function paintBg(force = true) {
    const want = Math.min(10, Math.ceil(Math.max(cam.ts || 1, cam.s || 1) * Math.min(2, window.devicePixelRatio || 1) * 1.15));
    if (!force && want <= bgScale) return;
    bgScale = Math.max(want, 2); bg.width = W * bgScale; bg.height = H * bgScale;
    const c = bg.getContext('2d')!; c.setTransform(bgScale, 0, 0, bgScale, 0, 0); room.drawBg(c, img);
  }

  // ---------- Yürünebilirlik ızgarası (4 birim), odaya göre ----------
  const CELL = 4, GW = W / CELL, GH = Math.ceil(H / CELL);
  const walk = new Uint8Array(GW * GH);
  const leftBound = (y: number) => (y < 114 ? Math.max(0, 40 - (y - 74)) : 0);
  const free = (x: number, y: number) => {
    if (y < 103 || y > 212 || x < leftBound(y) + 6 || x > W - 6) return false;
    return !room.blocks.some((b) => x > b.x - 5 && x < b.x + b.w + 5 && y > b.yBack - 2 && y < b.yFront + 4);
  };
  const buildGrid = () => { for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) walk[gy * GW + gx] = free(gx * CELL + 2, gy * CELL + 2) ? 1 : 0; };
  buildGrid();
  const cellOf = (x: number, y: number) => [Math.max(0, Math.min(GW - 1, Math.floor(x / CELL))), Math.max(0, Math.min(GH - 1, Math.floor(y / CELL)))];
  const nearestFree = (x: number, y: number) => {
    const [cx, cy] = cellOf(x, y);
    for (let rad = 0; rad < 30; rad++) for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < GW && ny < GH && walk[ny * GW + nx]) return [nx, ny];
    }
    return [cx, cy];
  };
  function astar(sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] {
    const [a0, a1] = nearestFree(sx, sy); const [b0, b1] = nearestFree(tx, ty);
    const start = a1 * GW + a0, goal = b1 * GW + b0;
    const g = new Float32Array(GW * GH).fill(Infinity); const from = new Int32Array(GW * GH).fill(-1);
    const open = new Set<number>([start]); const f = new Map<number, number>();
    const h = (i: number) => { const dx = Math.abs((i % GW) - b0), dy = Math.abs(Math.floor(i / GW) - b1); return Math.max(dx, dy) + 0.41 * Math.min(dx, dy); };
    g[start] = 0; f.set(start, h(start));
    let guard = 0;
    while (open.size && guard++ < 20000) {
      let cur = -1, best = Infinity; for (const i of open) { const v = f.get(i)!; if (v < best) { best = v; cur = i; } }
      if (cur === goal) break;
      open.delete(cur);
      const cx = cur % GW, cy = Math.floor(cur / GW);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const ni = ny * GW + nx; if (!walk[ni]) continue;
        if (dx && dy && (!walk[cy * GW + nx] || !walk[ny * GW + cx])) continue;
        const ng = g[cur] + (dx && dy ? 1.41 : 1);
        if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; f.set(ni, ng + h(ni)); open.add(ni); }
      }
    }
    if (from[goal] === -1 && goal !== start) return [{ x: tx, y: ty }];
    const path: { x: number; y: number }[] = [];
    for (let i = goal; i !== -1 && i !== start; i = from[i]) path.push({ x: (i % GW) * CELL + 2, y: Math.floor(i / GW) * CELL + 2 });
    path.reverse();
    if (free(tx, ty)) path.push({ x: tx, y: ty });
    const smooth: { x: number; y: number }[] = [];
    let anchor = { x: sx, y: sy };
    for (let i = 0; i < path.length; i++) {
      const next = path[i + 1];
      if (next && lineFree(anchor, next)) continue;
      smooth.push(path[i]); anchor = path[i];
    }
    return smooth;
  }
  const lineFree = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
    for (let i = 1; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n; if (!free(x, y)) return false; }
    return true;
  };

  // ---------- Durum ----------
  const START = rooms.hub.start;
  const me = { x: START.x, y: START.y, dir: 'right', frame: 0, acc: 0, moving: false };
  let path: { x: number; y: number }[] = [];
  let pendingOpen: StationDef | null = null;
  let ring: { x: number; y: number; t: number } | null = null;
  const keys = new Set<string>();
  let mode: Mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  let hot: StationDef | null = null;
  let openId: string | null = null;
  let lastOpener: HTMLElement | null = null;
  let wake = reduce ? 1 : 0;
  let movedOnce = false;
  let tour: 'off' | 'intro' | 'walk' | 'near' | 'inside' | 'outro' = 'off';
  const cam = { x: 0, y: 0, s: 1, tx: 0, ty: 0, ts: 1 };
  let senUntil = performance.now() + 4500;
  const startCard = root.querySelector<HTMLElement>('.ws-start');
  let started = !startCard;
  const seen = new Set<string>((() => { try { return JSON.parse(store.get(SEEN_KEY) || '[]'); } catch { return []; } })());

  const $ = <E extends HTMLElement>(sel: string) => root.querySelector<E>(sel)!;
  const prompt = $<HTMLElement>('.ws-prompt');
  const action = $<HTMLButtonElement>('.ws-action');
  const sen = $<HTMLElement>('.ws-sen');
  const dialog = $<HTMLElement>('.ws-dialog');
  const dialogText = $<HTMLElement>('.ws-dialog-text');
  const dialogHint = $<HTMLElement>('.ws-dialog-hint');
  const dialogOk = $<HTMLButtonElement>('[data-tour-ok]');
  const ringEl = $<HTMLElement>('.ws-ring');
  const fade = root.querySelector<HTMLElement>('.ws-fade');
  const info = root.querySelector<HTMLElement>('.ws-info');
  // Önündeki projenin videosu ekranda oynar (tek video öğesi, sessiz, döngüde)
  const vid = document.createElement('video'); vid.muted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'none'; vid.setAttribute('aria-hidden', 'true');
  let vidSlug: string | null = null;
  const itemOf = (stId: string | undefined | null) => { if (!stId?.startsWith('p:')) return null; const slug = stId.slice(2); for (const r of cfg.rooms) { const it = r.items.find((i) => i.slug === slug); if (it) return it; } return null; };
  function syncNear() {
    const it = !openId ? itemOf(hot?.id) : null;
    // video
    const want = it?.video && !reduce ? it.slug : null;
    if (want !== vidSlug) {
      vid.pause(); vidSlug = want;
      const mp4ok = !!vid.canPlayType('video/mp4; codecs="avc1.42E01E"');
      if (want && it?.video) { vid.src = mp4ok || !it.webm ? it.video : it.webm; vid.play().catch(() => {}); } else vid.removeAttribute('src');
    }
    // bilgi kartı: proje kendini anlatır
    if (!info) return;
    if (!it) { info.hidden = true; return; }
    info.hidden = false;
    info.querySelector('[data-i-title]')!.textContent = it.title;
    const cl = info.querySelector<HTMLElement>('[data-i-client]')!; cl.textContent = it.client ?? ''; cl.hidden = !it.client;
    info.querySelector('[data-i-sum]')!.textContent = it.summary;
    info.querySelector('[data-i-meta]')!.textContent = [it.stage, it.team ? T.teamWork : '', it.video ? T.videoOn : ''].filter(Boolean).join(' · ');
  }
  const roomNameEls = [...root.querySelectorAll<HTMLElement>('[data-room-name]')];
  const hotspots = [...root.querySelectorAll<HTMLAnchorElement>('[data-station]')];
  const labels = [...root.querySelectorAll<HTMLElement>('[data-label]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')];
  const help = root.querySelector<HTMLDialogElement>('dialog.ws-help')!;
  const pointer = root.querySelector<HTMLElement>('.ws-pointer');
  const progressEls = [...root.querySelectorAll<HTMLElement>('[data-progress]')];
  const groups = cfg.rooms.map((r) => r.id);
  function renderProgress() {
    const n = groups.filter((g) => seen.has(g)).length;
    progressEls.forEach((el) => {
      el.querySelector('[data-count]')!.textContent = `${n}/${groups.length}`;
      el.querySelectorAll<HTMLElement>('[data-seg]').forEach((seg) => seg.classList.toggle('on', seen.has(seg.dataset.seg!)));
      el.classList.toggle('done', n === groups.length);
    });
  }
  const markSeen = (g: string) => { if (groups.includes(g) && !seen.has(g)) { seen.add(g); store.set(SEEN_KEY, JSON.stringify([...seen])); renderProgress(); } };
  const stationById = (id: string) => room.stations.find((s) => s.id === id)!;
  const findStation = (id: string) => { for (const r of Object.values(rooms)) { const s = r.stations.find((x) => x.id === id); if (s) return { r, s }; } return null; };
  pointer?.addEventListener('click', (ev) => { setMode((ev as PointerEvent).pointerType === 'touch' || matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'); goTo(stationById('ortak-monitor'), false, pointer); });

  // ---------- Kamera ----------
  function baseCamera() {
    const vw = view.clientWidth, vh = view.clientHeight;
    const narrow = isNarrow() || vh > vw * 1.1; // telefon ya da dikey tablet
    const top = room.id === 'hub' ? 0 : 30; // odalarda duvar çerçeveleri üst göstergenin altında kalmasın
    const s = narrow ? Math.max(Math.min(vw / 128, 4), (vh - Math.min(190, vh * 0.24)) / H) : Math.max(vw / W, vh / (H + top));
    const viewW = vw / s, viewH = vh / s;
    const both = room.id === 'hub' && !movedOnce && viewW > 190 - me.x + 40;
    const fx = both ? (me.x + 190) / 2 : me.x;
    if (narrow && viewH >= H) return { s, x: clamp(fx - viewW / 2, 0, W - viewW), y: -Math.min(top, viewH - H) };
    return { s, x: clamp(fx - viewW / 2, 0, W - viewW), y: clamp(me.y - viewH * 0.55, -top, H - viewH) };
  }
  function focusCamera(st: StationDef) {
    const vw = view.clientWidth, vh = view.clientHeight;
    const base = baseCamera();
    if (isNarrow()) {
      const s = base.s * 1.1; const visibleH = vh * 0.3;
      return { s, x: clamp(st.focus.x - vw / s / 2, 0, W - vw / s), y: clamp(st.focus.y - visibleH / s / 2 - 10, 0, H - vh / s) };
    }
    const s = Math.max(base.s, (vh / H) * st.focus.zoom);
    const areaW = vw * 0.5;
    return { s, x: clamp(st.focus.x - areaW / s / 2, -40, W), y: clamp(st.focus.y - vh / s / 2, 0, H - vh / s) };
  }
  function setCamTarget(c: { s: number; x: number; y: number }, snap = false) {
    cam.ts = c.s; cam.tx = c.x; cam.ty = c.y;
    if (snap || reduce) { cam.s = c.s; cam.x = c.x; cam.y = c.y; }
    paintBg(false);
  }
  const clamp = (v: number, a: number, b: number) => (b < a ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
  const toScreen = (x: number, y: number) => ({ x: (x - cam.x) * cam.s, y: (y - cam.y) * cam.s });
  const toWorld = (sx: number, sy: number) => ({ x: sx / cam.s + cam.x, y: sy / cam.s + cam.y });

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(view.clientWidth * dpr); canvas.height = Math.round(view.clientHeight * dpr);
    setCamTarget(openId ? focusCamera(stationById(openId)) : baseCamera(), true);
  }
  new ResizeObserver(resize).observe(view);

  // ---------- Oda değiştirme ----------
  function syncRoomDom() {
    root.dataset.room = room.id;
    hotspots.forEach((h) => { const on = h.dataset.room === room.id; h.parentElement!.hidden = !on; });
    labels.forEach((l) => (l.hidden = room.id !== 'hub'));
    roomNameEls.forEach((el) => (el.textContent = roomTitle(room.id)));
    root.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === room.id)));
  }
  function setRoom(id: string, at?: { x: number; y: number; dir?: string }) {
    if (!rooms[id]) return;
    room = rooms[id]; buildGrid(); loadRoom(id); paintBg(true);
    const p = at ?? room.start; me.x = p.x; me.y = p.y; me.dir = at?.dir ?? 'right'; path = []; pendingOpen = null; keys.clear(); hot = null; syncNear();
    markSeen(id);
    syncRoomDom();
    const url = new URL(location.href); if (id === 'hub') url.searchParams.delete('oda'); else url.searchParams.set('oda', id); url.searchParams.delete('nesne'); history.replaceState(history.state, '', url);
    setCamTarget(baseCamera(), true);
    updateHints();
  }
  function goRoom(id: string) {
    if (openId) closePanel(true);
    const from = room.id;
    const at = id === 'hub' && from !== 'hub' ? (() => { const d = hubDoorOf(from); const s = d && rooms.hub.stations.find((x) => x.id === d); return s ? { x: s.spot.x, y: s.spot.y, dir: 'down' } : undefined; })() : undefined;
    if (reduce || !fade) { setRoom(id, at); return; }
    fade.classList.add('on');
    setTimeout(() => { setRoom(id, at); fade.classList.remove('on'); }, 260);
  }

  // ---------- Girdi ----------
  const MOVE: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const stageActive = () => {
    const a = document.activeElement;
    if (a && root.contains(a) && !(a as HTMLElement).closest('[data-panel]') && !(a as HTMLElement).closest('dialog')) return true;
    if (!a || a === document.body) { const r = view.getBoundingClientRect(); return r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5; }
    return false;
  };
  function setMode(m: Mode) { if (mode !== m) { mode = m; root.dataset.input = m; updateHints(); } }
  root.dataset.input = mode;

  addEventListener('keydown', (e) => {
    if (help.open) return;
    if (e.key === '?' && !(e.target as HTMLElement)?.matches?.('input,textarea')) { e.preventDefault(); openHelp(); return; }
    if (openId) { if (e.key === 'Escape') { e.preventDefault(); closePanel(); } return; }
    if (!stageActive()) return;
    if (!started && (MOVE[e.code] || e.code === 'Enter' && document.activeElement === view)) { enter(); if (!MOVE[e.code]) { e.preventDefault(); return; } }
    if (e.key === 'Escape' && room.id !== 'hub') { e.preventDefault(); goRoom('hub'); return; }
    if (MOVE[e.code]) { e.preventDefault(); setMode('keyboard'); keys.add(e.code); path = []; pendingOpen = null; }
    if ((e.code === 'KeyE' || (e.code === 'Space' && document.activeElement === view)) && hot) { e.preventDefault(); setMode('keyboard'); use(hot, null); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  view.addEventListener('pointerdown', (e) => {
    if (openId || !started) return;
    if ((e.target as HTMLElement).closest('button,a')) return;
    setMode(e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'mouse');
    const rect = view.getBoundingClientRect();
    const w = toWorld(e.clientX - rect.left, e.clientY - rect.top);
    const st = room.stations.find((s) => w.x >= s.box.x && w.x <= s.box.x + s.box.w && w.y >= s.box.y && w.y <= s.box.y + s.box.h);
    if (st) { goTo(st, true); return; }
    const [nx, ny] = nearestFree(w.x, w.y);
    const tx = free(w.x, w.y) ? w.x : nx * CELL + 2, ty = free(w.x, w.y) ? w.y : ny * CELL + 2;
    path = astar(me.x, me.y, tx, ty); pendingOpen = null;
    ring = { x: tx, y: ty, t: performance.now() };
    view.focus({ preventScroll: true });
  });

  function goTo(st: StationDef, thenOpen: boolean, opener: HTMLElement | null = null) {
    lastOpener = opener;
    if (Math.hypot(me.x - st.spot.x, me.y - st.spot.y) < 14) { me.dir = st.face; if (thenOpen) use(st, opener); return; }
    path = astar(me.x, me.y, st.spot.x, st.spot.y);
    pendingOpen = thenOpen ? st : null;
    ring = { x: st.spot.x, y: st.spot.y, t: performance.now() };
  }

  hotspots.forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    if (!started) enter();
    if ((e as PointerEvent).pointerType === 'touch') setMode('touch');
    else if ((e as MouseEvent).detail === 0) setMode('keyboard');
    else setMode('mouse');
    const st = stationById(b.dataset.station!); if (st) goTo(st, true, b);
  }));
  // Kısayollar: doğrudan odaya geç (holde ortak masaya yürür)
  root.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.addEventListener('click', () => {
    if (!started) enter();
    setMode(matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse');
    const id = b.dataset.go!;
    if (id === 'ortak-monitor') { if (room.id !== 'hub') { setRoom('hub'); } goTo(stationById('ortak-monitor'), false, b); return; }
    if (id !== room.id) goRoom(id);
  }));
  action.addEventListener('click', () => { if (hot) { setMode('touch'); use(hot, action); } });

  // ---------- İstasyon kullanımı ----------
  function use(st: StationDef, opener: HTMLElement | null) {
    if (st.kind === 'room') { goRoom(st.target!); return; }
    if (st.kind === 'door') { goRoom('hub'); return; }
    open(st, opener);
  }
  function open(st: StationDef, opener: HTMLElement | null) {
    const panelId = st.target ?? st.id;
    const panel = panels.find((p) => p.dataset.panel === panelId);
    if (!panel) return;
    openId = st.id; lastOpener = opener ?? lastOpener; keys.clear(); path = []; pendingOpen = null; me.moving = false;
    me.dir = st.face;
    panels.forEach((p) => { p.hidden = p !== panel; p.classList.toggle('open', p === panel); });
    if (panelId === 'ortak') showTeamTab(panel, st.id === 'ortak-defter' ? 'katki' : 'urun');
    panel.querySelectorAll<HTMLImageElement>('img[data-src]').forEach((im) => { im.src = im.dataset.src!; im.removeAttribute('data-src'); });
    root.classList.add('is-open');
    syncNear();
    if (room.id === 'hub' && panelId === 'ortak') markSeen('ortak');
    setCamTarget(focusCamera(st));
    const url = new URL(location.href); url.searchParams.set('nesne', st.id); history.replaceState(history.state, '', url);
    if (tour === 'near' || tour === 'walk' || tour === 'intro') { if (st.id.startsWith('ortak')) setTour('inside'); else dialog.hidden = true; }
    updateHints();
    requestAnimationFrame(() => panel.querySelector<HTMLElement>('[data-autofocus], h2, button')?.focus({ preventScroll: true }));
  }
  function closePanel(silent = false) {
    if (!openId) return;
    const st = stationById(openId);
    panels.forEach((p) => { p.hidden = true; p.classList.remove('open'); p.querySelectorAll('video').forEach((v) => v.pause()); });
    openId = null; root.classList.remove('is-open'); syncNear();
    if (st) { me.x = st.spot.x; me.y = st.spot.y; me.dir = st.face; }
    setCamTarget(baseCamera());
    const url = new URL(location.href); url.searchParams.delete('nesne'); history.replaceState(history.state, '', url);
    if (tour === 'inside') setTour('outro'); else if (tour !== 'off') dialog.hidden = false;
    updateHints();
    if (silent) return;
    const back = lastOpener && lastOpener.offsetParent !== null ? lastOpener : view;
    back.focus({ preventScroll: true });
  }
  root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closePanel()));
  root.querySelectorAll<HTMLElement>('[data-room-link]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); goRoom(b.dataset.roomLink!); }));
  function showTeamTab(panel: HTMLElement, tab: string) {
    panel.querySelectorAll<HTMLElement>('[data-tab]').forEach((x) => (x.hidden = x.dataset.tab !== tab));
    panel.querySelectorAll<HTMLButtonElement>('[data-tab-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tabBtn === tab)));
  }
  root.querySelectorAll<HTMLButtonElement>('[data-tab-btn]').forEach((b) => b.addEventListener('click', () => showTeamTab(b.closest('[data-panel]')!, b.dataset.tabBtn!)));

  // ---------- Rehber ----------
  function setTour(s: typeof tour) {
    tour = s;
    dialog.hidden = s === 'off' || s === 'inside';
    dialogOk.hidden = s !== 'outro';
    root.classList.toggle('touring', s !== 'off');
    if (s === 'intro') dialogText.textContent = T.tourIntro;
    if (s === 'walk') dialogText.textContent = T.tourWalk;
    if (s === 'near') dialogText.textContent = T.tourNear;
    if (s === 'outro') dialogText.textContent = T.tourOutro;
    if (s === 'off') store.set(TOUR_KEY, 'bitti');
    updateHints();
  }
  function updateHints() {
    if (tour === 'intro') dialogHint.textContent = mode === 'keyboard' ? T.hintKeys : mode === 'touch' ? T.hintTouch : T.hintMouse;
    else if (tour === 'near') dialogHint.textContent = mode === 'keyboard' ? T.hintE : mode === 'touch' ? T.hintTap : T.hintClick;
    else if (tour === 'outro') dialogHint.textContent = T.outroHint;
    else dialogHint.textContent = '';
    root.dataset.input = mode;
  }
  root.querySelector('[data-tour-skip]')!.addEventListener('click', () => { setTour('off'); store.set(TOUR_KEY, 'gecildi'); view.focus({ preventScroll: true }); });
  dialogOk.addEventListener('click', () => { setTour('off'); view.focus({ preventScroll: true }); });
  function enter() {
    if (started) return;
    started = true; root.classList.add('entered');
    if (startCard) startCard.hidden = true;
    senUntil = performance.now() + 4500;
    setTour(store.get(TOUR_KEY) || room.id !== 'hub' ? 'off' : 'intro');
    view.focus({ preventScroll: true });
  }
  root.querySelectorAll('[data-enter]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); if ((e as MouseEvent).detail === 0) setMode('keyboard'); enter(); }));
  function startTour() {
    if (!started) { started = true; root.classList.add('entered'); if (startCard) startCard.hidden = true; }
    if (openId) closePanel(true);
    if (room.id !== 'hub') setRoom('hub');
    me.x = START.x; me.y = START.y; me.dir = 'right'; movedOnce = false; wake = reduce ? 1 : 0; senUntil = performance.now() + 4500;
    setTour('intro');
    setCamTarget(baseCamera(), true);
  }

  // ---------- Yardım ----------
  function openHelp() { help.dataset.mode = mode; help.showModal(); }
  root.querySelectorAll('[data-help]').forEach((b) => b.addEventListener('click', openHelp));
  help.querySelector('[data-help-close]')!.addEventListener('click', () => help.close());
  help.querySelector('[data-tour-restart]')!.addEventListener('click', () => { help.close(); store.del(TOUR_KEY); startTour(); view.focus({ preventScroll: true }); });
  help.addEventListener('close', () => view.focus({ preventScroll: true }));

  // ---------- Döngü ----------
  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!openId) step(dt);
    if (wake < 1) wake = Math.min(1, wake + dt / 1.4);
    if (!openId && !reduce) { const b = baseCamera(); cam.tx = b.x; cam.ty = b.y; cam.ts = b.s; }
    else if (!openId) { const b = baseCamera(); cam.x = b.x; cam.y = b.y; cam.s = b.s; }
    const k = reduce ? 1 : 1 - Math.pow(0.001, dt);
    cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k; cam.s += (cam.ts - cam.s) * k;
    render(now);
    requestAnimationFrame(frame);
  }
  function step(dt: number) {
    let vx = 0, vy = 0;
    for (const k of keys) { const m = MOVE[k]; if (m) { vx += m[0]; vy += m[1]; } }
    const speed = 62;
    if (vx || vy) {
      const l = Math.hypot(vx, vy); vx /= l; vy /= l;
      const nx = me.x + vx * speed * dt, ny = me.y + vy * speed * dt;
      if (free(nx, ny)) { me.x = nx; me.y = ny; } else if (free(nx, me.y)) me.x = nx; else if (free(me.x, ny)) me.y = ny;
      me.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
      me.moving = true;
    } else if (path.length) {
      const p = path[0]; const dx = p.x - me.x, dy = p.y - me.y; const d = Math.hypot(dx, dy);
      if (d < 1.2) { path.shift(); if (!path.length && pendingOpen) { const st = pendingOpen; pendingOpen = null; me.dir = st.face; use(st, lastOpener); } }
      else { const s = Math.min(d, speed * dt); me.x += (dx / d) * s; me.y += (dy / d) * s; me.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; me.moving = true; }
    } else me.moving = false;
    if (me.moving) {
      me.acc += dt; if (me.acc > 0.16) { me.acc = 0; me.frame++; }
      if (!movedOnce) { movedOnce = true; if (tour === 'intro') setTour('walk'); }
    }
    let best: StationDef | null = null, bd = 22;
    for (const s of room.stations) { const d = Math.hypot(me.x - s.spot.x, me.y - s.spot.y); if (d < bd) { bd = d; best = s; } }
    if (best !== hot) { hot = best; if (tour === 'walk' && hot?.id === 'ortak-monitor') setTour('near'); updateHints(); syncNear(); }
  }

  function render(now: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#231c2a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const k = canvas.width / view.clientWidth;
    ctx.setTransform(cam.s * k, 0, 0, cam.s * k, -cam.x * cam.s * k, -cam.y * cam.s * k);
    drawWorld(ctx, now);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    placeOverlays(now);
  }
  function drawWorld(c: CanvasRenderingContext2D, now: number) {
    const st: DrawState = { img, wake, hot: hot?.id ?? null, reduce, video: vidSlug ? { slug: vidSlug, el: vid } : null };
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    if (bgScale) c.drawImage(bg, 0, 0, W, H);
    const list = [...room.drawables.map((d) => ({ y: d.sortY, f: () => d.draw(c, now, st) })), { y: me.y, f: () => drawCharacter(c, me.x, me.y, me.dir, me.moving ? me.frame + 1 : 0, reduce ? 0 : now) }];
    list.sort((a, b) => a.y - b.y).forEach((d) => d.f());
    room.lights(c, st, now);
    room.drawOver?.(c, st, now);
    if (hot && !openId) {
      const b = hot.box; const a = reduce ? 0.9 : 0.55 + 0.35 * Math.sin(now / 260);
      c.save(); c.strokeStyle = `rgba(255,246,228,${a})`; c.lineWidth = 1.1; c.setLineDash([3, 2]);
      c.beginPath(); c.roundRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4, 3); c.stroke(); c.restore();
    }
  }

  const verbOf = (s: StationDef) => {
    if (room.id === 'hub') return cfg.stations[s.id]?.verb ?? '';
    if (s.kind === 'door') return T.backHub;
    const it = cfg.rooms.find((r) => r.id === room.id)?.items.find((i) => `p:${i.slug}` === s.id);
    return it ? `${T.openProject}: ${it.title}` : T.openProject;
  };
  function placeOverlays(now: number) {
    hotspots.forEach((b) => {
      if (b.dataset.room !== room.id) return;
      const s = stationById(b.dataset.station!); if (!s) return; const p = toScreen(s.box.x, s.box.y);
      b.style.transform = `translate(${p.x}px, ${p.y}px)`; b.style.width = `${s.box.w * cam.s}px`; b.style.height = `${s.box.h * cam.s}px`;
    });
    if (room.id === 'hub') labels.forEach((l) => {
      const s = stationById(l.dataset.label!); if (!s) return; const p = toScreen(s.box.x + s.box.w / 2, s.box.y);
      l.style.transform = `translate(${p.x}px, ${p.y - 6}px) translate(-50%, -100%)`;
      l.classList.toggle('near', hot?.id === s.id);
    });
    if (hot && !openId) {
      const verb = verbOf(hot); const p = toScreen(hot.box.x + hot.box.w / 2, hot.box.y + hot.box.h);
      prompt.hidden = mode === 'touch';
      prompt.innerHTML = '';
      if (mode === 'keyboard') { const k = document.createElement('kbd'); k.textContent = 'E'; prompt.append(k, ` · ${verb}`); } else prompt.textContent = `${T.click} · ${verb}`;
      prompt.style.transform = `translate(${p.x}px, ${p.y + 8}px) translate(-50%, 0)`;
      action.hidden = mode !== 'touch'; action.textContent = verb;
    } else { prompt.hidden = true; action.hidden = true; }
    // bilgi kartı projenin karşı yarısında dursun (projeyi kapatmasın)
    if (info && !info.hidden && hot) { const c = toScreen(hot.box.x + hot.box.w / 2, hot.box.y + hot.box.h / 2); info.dataset.at = c.y < view.clientHeight * 0.5 ? 'bottom' : 'top'; }
    const show = started && now < senUntil && !openId;
    sen.hidden = !show;
    if (show) { const p = toScreen(me.x, me.y - 36); sen.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`; }
    if (pointer) {
      const want = room.id === 'hub' && started && !openId && (tour === 'intro' || tour === 'walk');
      const tgt = rooms.hub.stations.find((s) => s.id === 'ortak-monitor')!;
      const p = toScreen(tgt.box.x + tgt.box.w / 2, tgt.box.y + tgt.box.h / 2);
      const vw = view.clientWidth, vh = view.clientHeight;
      const off = p.x < 24 || p.x > vw - 24 || p.y < 24 || p.y > vh - 24;
      pointer.hidden = !(want && off);
      if (want && off) {
        const x = clamp(p.x, 70, vw - 70), y = clamp(p.y, 90, vh - 200);
        pointer.dataset.dir = p.x > vw - 24 ? 'right' : p.x < 24 ? 'left' : p.y < 24 ? 'up' : 'down';
        pointer.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      }
    }
    if (ring && now - ring.t < 600) { const p = toScreen(ring.x, ring.y); ringEl.hidden = false; ringEl.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`; }
    else { ringEl.hidden = true; ring = null; }
  }

  // ---------- Başlat ----------
  const q = new URLSearchParams(location.search);
  const deep = q.get('nesne'), deepRoom = q.get('oda');
  syncRoomDom();
  resize();
  renderProgress();
  const hit = deep ? findStation(deep) ?? findStation(`p:${deep}`) : null;
  if (hit) {
    started = true; if (startCard) startCard.hidden = true;
    if (hit.r.id !== 'hub') setRoom(hit.r.id);
    me.x = hit.s.spot.x; me.y = hit.s.spot.y;
    if (hit.s.kind === 'panel' || !hit.s.kind) open(hit.s, null); else use(hit.s, null);
  } else if (deepRoom && rooms[deepRoom]) { started = true; if (startCard) startCard.hidden = true; setRoom(deepRoom); }
  else if (!started) { dialog.hidden = true; }
  else if (!store.get(TOUR_KEY)) setTour('intro');
  else setTour('off');
  if (started) root.classList.add('entered');
  root.classList.add('ready');
  requestAnimationFrame(frame);
  if (!isNarrow() && root.dataset.autofocus === '1') view.focus({ preventScroll: true });
  if (!started && !isNarrow()) root.querySelector<HTMLElement>('[data-enter]')?.focus({ preventScroll: true });
  (window as any).__atolye = {
    get state() { return { x: me.x, y: me.y, openId, tour, hot: hot?.id ?? null, mode, started, room: room.id, seen: [...seen], cam: { ...cam } }; },
    startTour, enter, goRoom: (id: string) => setRoom(id),
    snapshot: () => { const c = document.createElement('canvas'); c.width = W * 4; c.height = H * 4; const x = c.getContext('2d')!; x.setTransform(4, 0, 0, 4, 0, 0); drawWorld(x, performance.now()); return c.toDataURL('image/png'); },
  };
}
