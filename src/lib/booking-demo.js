// Maison Berber randevu kurallarının tarayıcıdaki izole demosu.
// Gerçek sistemle aynı kurallar: 15 dk adım; blok = hizmet süreleri toplamı + yalnız son hizmetin tamponu;
// blok tamamen çalışma saati içinde olmalı; mola ve mevcut randevularla çakışmamalı;
// "Fark etmez" seçiminde o gün en az randevusu olan usta, eşitlikte sıradaki ilk usta.
// Veriler deponun kurgusal örnek verisinden (supabase/seed.sql). Hiçbir sunucuya yazılmaz.

export const SERVICES = [
  { id: 'sac', name: { tr: 'Saç Kesimi', en: 'Haircut' }, duration: 45, buffer: 10, price: 600 },
  { id: 'sakal', name: { tr: 'Sakal Tasarımı', en: 'Beard design' }, duration: 30, buffer: 0, price: 350 },
  { id: 'sac-sakal', name: { tr: 'Saç + Sakal', en: 'Hair + beard' }, duration: 75, buffer: 10, price: 850 },
  { id: 'ustura', name: { tr: 'Sıcak Havlu Ustura Tıraşı', en: 'Hot towel razor shave' }, duration: 40, buffer: 0, price: 500 },
  { id: 'cocuk', name: { tr: 'Çocuk Kesimi', en: 'Kids cut' }, duration: 30, buffer: 0, price: 400 },
  { id: 'bakim', name: { tr: 'Saç Bakımı + Yıkama', en: 'Hair care + wash' }, duration: 30, buffer: 0, price: 450 },
];

export const STAFF = [
  { id: 'kerem', name: 'Kerem', title: { tr: 'Master', en: 'Master' }, priceFactor: 1.3, color: '#b8860b' },
  { id: 'emre', name: 'Emre', title: { tr: 'Kıdemli', en: 'Senior' }, priceFactor: 1, color: '#4f8a8a' },
  { id: 'can', name: 'Can', title: { tr: 'Kıdemli', en: 'Senior' }, priceFactor: 1, color: '#b0413e' },
  { id: 'arda', name: 'Arda', title: { tr: 'Usta', en: 'Barber' }, priceFactor: 1, color: '#4a6fb0' },
];

export const DAY = { open: 10 * 60, close: 21 * 60, breaks: [[14 * 60, 14 * 60 + 45]] };

// Örnek günün mevcut (sentetik) randevuları: [başlangıç dk, bitiş dk] — tampon dahil
export const BUSY = {
  kerem: [[600, 655], [660, 745], [780, 835], [900, 985], [1020, 1075], [1140, 1195]],
  emre: [[630, 685], [720, 750], [930, 985], [1080, 1110]],
  can: [[600, 640], [690, 775], [840, 870], [960, 1015], [1050, 1105], [1170, 1225]],
  arda: [[660, 690], [1005, 1060]],
};

export const STEP = 15;

export function totals(serviceIds) {
  const list = serviceIds.map((id) => SERVICES.find((s) => s.id === id)).filter(Boolean);
  const duration = list.reduce((a, s) => a + s.duration, 0);
  const buffer = list.length ? list[list.length - 1].buffer : 0;
  return { list, duration, buffer, block: duration + buffer, basePrice: list.reduce((a, s) => a + s.price, 0) };
}

const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

export function slotsFor(staffId, block, extraBusy = []) {
  const obstacles = [...DAY.breaks, ...(BUSY[staffId] ?? []), ...extraBusy];
  const out = [];
  for (let s = DAY.open; s + block <= DAY.close; s += STEP) {
    if (obstacles.some(([b0, b1]) => overlaps(s, s + block, b0, b1))) continue;
    out.push(s);
  }
  return out;
}

/** "Fark etmez": her saat için o gün en az randevusu olan uygun usta. */
export function anyStaffSlots(block) {
  const best = new Map();
  STAFF.forEach((st, order) => {
    const load = (BUSY[st.id] ?? []).length;
    for (const s of slotsFor(st.id, block)) {
      const cur = best.get(s);
      if (!cur || load < cur.load || (load === cur.load && order < cur.order)) best.set(s, { staffId: st.id, load, order });
    }
  });
  return [...best.entries()].sort((a, b) => a[0] - b[0]).map(([start, v]) => ({ start, staffId: v.staffId }));
}

export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
