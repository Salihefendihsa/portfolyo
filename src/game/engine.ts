// Atölye oyun motoru: tek Canvas, kendi kamera/yol bulma/girdi katmanı. Oyun motoru kütüphanesi yok.
import { W, H, STATIONS, BLOCKS, START, drawBackground, buildDrawables, drawLights, drawScreens, drawCharacter, type StationDef, type DrawState } from './room';

type Mode = 'keyboard' | 'mouse' | 'touch';
interface Cfg {
  lang: 'tr' | 'en';
  images: Record<string, string>;
  stations: Record<string, { name: string; verb: string; label?: string }>;
  groups: Record<string, string>;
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
  const world = document.createElement('canvas'); world.width = W; world.height = H;
  const wctx = world.getContext('2d')!;
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isNarrow = () => view.clientWidth < 760;

  // ---------- Görseller ----------
  const img: Record<string, HTMLImageElement | null> = {};
  let pending = 0;
  for (const [k, src] of Object.entries(cfg.images)) {
    const im = new Image(); pending++;
    im.onload = im.onerror = () => { pending--; if (pending === 0) paintBg(); };
    im.src = src; img[k] = im;
  }
  const paintBg = () => { const c = bg.getContext('2d')!; c.imageSmoothingEnabled = false; drawBackground(c, img); };
  paintBg();
  const drawables = buildDrawables();

  // ---------- Yürünebilirlik ızgarası (4 px) ----------
  const CELL = 4, GW = W / CELL, GH = Math.ceil(H / CELL);
  const walk = new Uint8Array(GW * GH);
  const leftBound = (y: number) => (y < 114 ? Math.max(0, 40 - (y - 74)) : 0);
  const free = (x: number, y: number) => {
    if (y < 103 || y > 212 || x < leftBound(y) + 6 || x > W - 6) return false;
    return !BLOCKS.some((b) => x > b.x - 5 && x < b.x + b.w + 5 && y > b.yBack - 2 && y < b.yFront + 4);
  };
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) walk[gy * GW + gx] = free(gx * CELL + 2, gy * CELL + 2) ? 1 : 0;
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
    // kesin hedef noktası (yürünebilirse)
    if (free(tx, ty)) path.push({ x: tx, y: ty });
    // yol düzleştirme: görüş hattı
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
  const groupOf = (id: string) => (id.startsWith('ortak') ? 'ortak' : id);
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
  const hotspots = [...root.querySelectorAll<HTMLButtonElement>('[data-station]')];
  const labels = [...root.querySelectorAll<HTMLElement>('[data-label]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')];
  const help = root.querySelector<HTMLDialogElement>('dialog.ws-help')!;
  const pointer = root.querySelector<HTMLElement>('.ws-pointer');
  pointer?.addEventListener('click', (ev) => { setMode((ev as PointerEvent).pointerType === 'touch' || matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'); goTo(stationById('ortak-monitor'), false, pointer); });
  const progressEls = [...root.querySelectorAll<HTMLElement>('[data-progress]')];
  const groups = panels.map((p) => p.dataset.panel!);
  function renderProgress() {
    const n = groups.filter((g) => seen.has(g)).length;
    progressEls.forEach((el) => {
      el.querySelector('[data-count]')!.textContent = `${n}/${groups.length}`;
      el.querySelectorAll<HTMLElement>('[data-seg]').forEach((seg) => seg.classList.toggle('on', seen.has(seg.dataset.seg!)));
      el.classList.toggle('done', n === groups.length);
    });
  }
  const stationById = (id: string) => STATIONS.find((s) => s.id === id)!;

  // ---------- Kamera ----------
  // Oda her zaman yüksekliği doldurur; genişliğe sığmıyorsa kamera karakteri yatayda izler.
  function baseCamera() {
    const vw = view.clientWidth, vh = view.clientHeight;
    // telefonda oda üstte durur, alttaki koyu şerit rehber kutusuna ve düğmelere kalır
    const narrow = isNarrow() || vh > vw * 1.1; // telefon ya da dikey tablet
    const s = narrow ? Math.max(Math.min(vw / 128, 4), (vh - Math.min(190, vh * 0.24)) / H) : Math.max(vw / W, vh / H);
    const viewW = vw / s, viewH = vh / s;
    if (narrow && viewH >= H) {
      const both = !movedOnce && viewW > 190 - me.x + 40;
      return { s, x: clamp((both ? (me.x + 190) / 2 : me.x) - viewW / 2, 0, W - viewW), y: 0 };
    }
    // ilk adımdan önce: sığıyorsa karakter ve ortak masa birlikte görünsün
    const both = !movedOnce && viewW > 190 - me.x + 40;
    const fx = both ? (me.x + 190) / 2 : me.x;
    return { s, x: clamp(fx - viewW / 2, 0, W - viewW), y: clamp(me.y - viewH * 0.55, 0, H - viewH) };
  }
  function focusCamera(st: StationDef) {
    const vw = view.clientWidth, vh = view.clientHeight;
    const base = baseCamera();
    if (isNarrow()) {
      const s = base.s * 1.1; const visibleH = vh * 0.3; // panel altta, odanın üst bandı görünür
      return { s, x: clamp(st.focus.x - vw / s / 2, 0, W - vw / s), y: clamp(st.focus.y - visibleH / s / 2 - 10, 0, H - vh / s) };
    }
    const s = Math.max(base.s, (vh / H) * st.focus.zoom);
    const areaW = vw * 0.5; // sağda panel var; odak sol yarıda
    return { s, x: clamp(st.focus.x - areaW / s / 2, -40, W), y: clamp(st.focus.y - vh / s / 2, 0, H - vh / s) };
  }
  function setCamTarget(c: { s: number; x: number; y: number }, snap = false) {
    cam.ts = c.s; cam.tx = c.x; cam.ty = c.y;
    if (snap || reduce) { cam.s = c.s; cam.x = c.x; cam.y = c.y; }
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
    if (MOVE[e.code]) { e.preventDefault(); setMode('keyboard'); keys.add(e.code); path = []; pendingOpen = null; }
    if ((e.code === 'KeyE' || (e.code === 'Space' && document.activeElement === view)) && hot) { e.preventDefault(); setMode('keyboard'); open(hot, null); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  view.addEventListener('pointerdown', (e) => {
    if (openId || !started) return;
    if ((e.target as HTMLElement).closest('button,a')) return;
    setMode(e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'mouse');
    const rect = view.getBoundingClientRect();
    const w = toWorld(e.clientX - rect.left, e.clientY - rect.top);
    const st = STATIONS.find((s) => w.x >= s.box.x && w.x <= s.box.x + s.box.w && w.y >= s.box.y && w.y <= s.box.y + s.box.h);
    if (st) { goTo(st, true); return; }
    const [nx, ny] = nearestFree(w.x, w.y);
    const tx = free(w.x, w.y) ? w.x : nx * CELL + 2, ty = free(w.x, w.y) ? w.y : ny * CELL + 2;
    path = astar(me.x, me.y, tx, ty); pendingOpen = null;
    ring = { x: tx, y: ty, t: performance.now() };
    view.focus({ preventScroll: true });
  });

  function goTo(st: StationDef, thenOpen: boolean, opener: HTMLElement | null = null) {
    lastOpener = opener;
    if (Math.hypot(me.x - st.spot.x, me.y - st.spot.y) < 14) { me.dir = st.face; if (thenOpen) open(st, opener); return; }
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
    goTo(stationById(b.dataset.station!), true, b);
  }));
  root.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.addEventListener('click', () => {
    if (!started) enter();
    setMode(matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse');
    goTo(stationById(b.dataset.go!), false, b);
  }));
  action.addEventListener('click', () => { if (hot) { setMode('touch'); open(hot, action); } });

  // ---------- Paneller ----------
  function open(st: StationDef, opener: HTMLElement | null) {
    const panelId = st.id.startsWith('ortak') ? 'ortak' : st.id;
    const panel = panels.find((p) => p.dataset.panel === panelId);
    if (!panel) return;
    openId = st.id; lastOpener = opener ?? lastOpener; keys.clear(); path = []; pendingOpen = null; me.moving = false;
    me.dir = st.face;
    panels.forEach((p) => { p.hidden = p !== panel; p.classList.toggle('open', p === panel); });
    if (panelId === 'ortak') {
      const tab = st.id === 'ortak-defter' ? 'katki' : st.id === 'ortak-dosya' ? 'dosyalar' : 'urun';
      showTeamTab(panel, tab);
    }
    root.classList.add('is-open');
    if (!seen.has(groupOf(st.id))) { seen.add(groupOf(st.id)); store.set(SEEN_KEY, JSON.stringify([...seen])); renderProgress(); }
    setCamTarget(focusCamera(st));
    const url = new URL(location.href); url.searchParams.set('nesne', st.id); history.replaceState(history.state, '', url);
    if (tour === 'near' || tour === 'walk' || tour === 'intro') { if (st.id.startsWith('ortak')) setTour('inside'); else dialog.hidden = true; }
    updateHints();
    requestAnimationFrame(() => panel.querySelector<HTMLElement>('[data-autofocus], h2, button')?.focus({ preventScroll: true }));
  }
  function closePanel() {
    if (!openId) return;
    const st = stationById(openId);
    panels.forEach((p) => { p.hidden = true; p.classList.remove('open'); p.querySelectorAll('video').forEach((v) => v.pause()); });
    openId = null; root.classList.remove('is-open');
    me.x = st.spot.x; me.y = st.spot.y; me.dir = st.face; // aynı konuma dönüş
    setCamTarget(baseCamera());
    const url = new URL(location.href); url.searchParams.delete('nesne'); history.replaceState(history.state, '', url);
    if (tour === 'inside') setTour('outro'); else if (tour !== 'off') dialog.hidden = false;
    updateHints();
    const back = lastOpener && lastOpener.offsetParent !== null ? lastOpener : view;
    back.focus({ preventScroll: true });
  }
  root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePanel));
  function showTeamTab(panel: HTMLElement, tab: string) {
    panel.querySelectorAll<HTMLElement>('[data-tab]').forEach((x) => (x.hidden = x.dataset.tab !== tab));
    panel.querySelectorAll<HTMLButtonElement>('[data-tab-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tabBtn === tab)));
  }
  root.querySelectorAll<HTMLButtonElement>('[data-tab-btn]').forEach((b) => b.addEventListener('click', () => showTeamTab(b.closest('[data-panel]')!, b.dataset.tabBtn!)));
  root.querySelectorAll<HTMLButtonElement>('[data-team-pick]').forEach((b) => b.addEventListener('click', () => {
    const panel = b.closest('[data-panel]') as HTMLElement;
    panel.querySelectorAll<HTMLElement>('[data-team]').forEach((x) => (x.hidden = x.dataset.team !== b.dataset.teamPick));
    showTeamTab(panel, 'urun');
    panel.querySelector<HTMLElement>(`[data-team="${b.dataset.teamPick}"] h2`)?.focus();
  }));

  // ---------- Rehber ----------
  function setTour(s: typeof tour) {
    tour = s;
    dialog.hidden = s === 'off' || s === 'inside';
    dialogOk.hidden = s !== 'outro';
    root.classList.toggle('touring', s !== 'off');
    if (s === 'intro') dialogText.textContent = T.tourIntro;
    if (s === 'walk') dialogText.textContent = T.tourWalk;
    if (s === 'near') dialogText.textContent = T.tourNear;
    if (s === 'outro') { dialogText.textContent = T.tourOutro; }
    if (s === 'off') store.set(TOUR_KEY, 'bitti');
    updateHints();
  }
  function updateHints() {
    // rehber satırı: son kullanılan girdi yöntemine göre
    if (tour === 'intro') dialogHint.textContent = mode === 'keyboard' ? T.hintKeys : mode === 'touch' ? T.hintTouch : T.hintMouse;
    else if (tour === 'near') dialogHint.textContent = mode === 'keyboard' ? T.hintE : mode === 'touch' ? T.hintTap : T.hintClick;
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
    setTour(store.get(TOUR_KEY) ? 'off' : 'intro');
    view.focus({ preventScroll: true });
  }
  root.querySelectorAll('[data-enter]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); if ((e as MouseEvent).detail === 0) setMode('keyboard'); enter(); }));
  function startTour() {
    if (!started) { started = true; root.classList.add('entered'); if (startCard) startCard.hidden = true; }
    me.x = START.x; me.y = START.y; me.dir = 'right'; movedOnce = false; wake = reduce ? 1 : 0; senUntil = performance.now() + 4500;
    if (openId) closePanel();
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
    // kamera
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
    const speed = 58;
    if (vx || vy) {
      const l = Math.hypot(vx, vy); vx /= l; vy /= l;
      const nx = me.x + vx * speed * dt, ny = me.y + vy * speed * dt;
      if (free(nx, ny)) { me.x = nx; me.y = ny; } else if (free(nx, me.y)) me.x = nx; else if (free(me.x, ny)) me.y = ny;
      me.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
      me.moving = true;
    } else if (path.length) {
      const p = path[0]; const dx = p.x - me.x, dy = p.y - me.y; const d = Math.hypot(dx, dy);
      if (d < 1.2) { path.shift(); if (!path.length && pendingOpen) { const st = pendingOpen; pendingOpen = null; me.dir = st.face; open(st, lastOpener); } }
      else { const s = Math.min(d, speed * dt); me.x += (dx / d) * s; me.y += (dy / d) * s; me.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; me.moving = true; }
    } else me.moving = false;
    if (me.moving) {
      me.acc += dt; if (me.acc > 0.16) { me.acc = 0; me.frame++; }
      if (!movedOnce) { movedOnce = true; if (tour === 'intro') setTour('walk'); }
    }
    // yakınlık
    let best: StationDef | null = null, bd = 22;
    for (const s of STATIONS) { const d = Math.hypot(me.x - s.spot.x, me.y - s.spot.y); if (d < bd) { bd = d; best = s; } }
    if (best !== hot) { hot = best; if (tour === 'walk' && hot?.id === 'ortak-monitor') setTour('near'); updateHints(); }
  }

  function render(now: number) {
    const st: DrawState = { img, wake, hot: hot?.id ?? null, reduce };
    wctx.imageSmoothingEnabled = false;
    wctx.drawImage(bg, 0, 0);
    const list = [...drawables.map((d) => ({ y: d.sortY, f: () => d.draw(wctx, now, st) })), { y: me.y, f: () => drawCharacter(wctx, me.x, me.y, me.dir, me.moving ? me.frame + 1 : 0, reduce ? 0 : now) }];
    list.sort((a, b) => a.y - b.y).forEach((d) => d.f());
    drawLights(wctx, st, now);
    drawScreens(wctx, st);
    // etkileşim vurgusu: ince kenar
    if (hot && !openId) {
      const b = hot.box; const a = reduce ? 0.9 : 0.6 + 0.3 * Math.sin(now / 220);
      wctx.strokeStyle = `rgba(236,227,207,${a})`; wctx.lineWidth = 1; wctx.strokeRect(b.x - 1.5, b.y - 1.5, b.w + 3, b.h + 3);
    }
    // ekrana çiz
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#120f18'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const k = canvas.width / view.clientWidth;
    ctx.setTransform(cam.s * k, 0, 0, cam.s * k, -cam.x * cam.s * k, -cam.y * cam.s * k);
    ctx.drawImage(world, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    placeOverlays(now);
  }

  function placeOverlays(now: number) {
    hotspots.forEach((b) => {
      const s = stationById(b.dataset.station!); const p = toScreen(s.box.x, s.box.y);
      b.style.transform = `translate(${p.x}px, ${p.y}px)`; b.style.width = `${s.box.w * cam.s}px`; b.style.height = `${s.box.h * cam.s}px`;
    });
    labels.forEach((l) => {
      const s = stationById(l.dataset.label!); const p = toScreen(s.box.x + s.box.w / 2, s.box.y);
      l.style.transform = `translate(${p.x}px, ${p.y - 6}px) translate(-50%, -100%)`;
      l.classList.toggle('near', hot?.id === s.id);
    });
    // yakın nesne ipucu
    if (hot && !openId) {
      const s = cfg.stations[hot.id]; const p = toScreen(hot.box.x + hot.box.w / 2, hot.box.y + hot.box.h);
      prompt.hidden = mode === 'touch';
      prompt.innerHTML = mode === 'keyboard' ? `<kbd>E</kbd> · ${s.verb}` : `${T.click} · ${s.verb}`;
      prompt.style.transform = `translate(${p.x}px, ${p.y + 8}px) translate(-50%, 0)`;
      action.hidden = mode !== 'touch'; action.textContent = s.verb;
    } else { prompt.hidden = true; action.hidden = true; }
    // "Sen" işareti
    const show = started && now < senUntil && !openId;
    sen.hidden = !show;
    if (show) { const p = toScreen(me.x, me.y - 30); sen.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`; }
    // rehberde hedef ekran dışındaysa kenarda yön oku
    if (pointer) {
      const tgt = stationById('ortak-monitor');
      const want = started && !openId && (tour === 'intro' || tour === 'walk') && STATIONS.includes(tgt);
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
    // tıklama halkası
    if (ring && now - ring.t < 600) { const p = toScreen(ring.x, ring.y); ringEl.hidden = false; ringEl.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`; }
    else { ringEl.hidden = true; ring = null; }
  }

  // ---------- Başlat ----------
  resize();
  renderProgress();
  const deep = new URLSearchParams(location.search).get('nesne');
  if (deep && STATIONS.some((s) => s.id === deep)) { started = true; root.classList.add('entered'); if (startCard) startCard.hidden = true; const s = stationById(deep); me.x = s.spot.x; me.y = s.spot.y; open(s, null); }
  else if (!started) { dialog.hidden = true; }
  else if (!store.get(TOUR_KEY)) setTour('intro');
  else setTour('off');
  if (started) root.classList.add('entered');
  root.classList.add('ready');
  requestAnimationFrame(frame);
  if (!isNarrow() && root.dataset.autofocus === '1') view.focus({ preventScroll: true });
  if (!started && !isNarrow()) root.querySelector<HTMLElement>('[data-enter]')?.focus({ preventScroll: true });
  // test ve önizleme için küçük bir kapı
  (window as any).__atolye = { get state() { return { x: me.x, y: me.y, openId, tour, hot: hot?.id ?? null, mode, started, seen: [...seen], cam: { ...cam } }; }, startTour, enter, snapshot: () => { const c = document.createElement('canvas'); c.width = W * 4; c.height = H * 4; const x = c.getContext('2d')!; x.imageSmoothingEnabled = false; x.drawImage(world, 0, 0, c.width, c.height); return c.toDataURL('image/png'); } };
}
