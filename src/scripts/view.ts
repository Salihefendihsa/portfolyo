// Ziyaretçi / Geliştirici görünümü. Durum URL'de (?gorunum=gelistirici) tutulur ki paylaşılabilsin
// ve dil değişiminde korunsun. Geçişte, düğmenin ekrandaki yeri sabit kalacak şekilde kaydırma düzeltilir.
export type View = 'visitor' | 'dev';

export function currentView(): View {
  return new URLSearchParams(location.search).get('gorunum') === 'gelistirici' ? 'dev' : 'visitor';
}

export function applyView(view: View, anchor?: Element | null) {
  const before = anchor?.getBoundingClientRect().top;
  document.documentElement.dataset.view = view;
  document.querySelectorAll<HTMLButtonElement>('[data-view-btn]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.viewBtn === view));
  });
  const url = new URL(location.href);
  if (view === 'dev') url.searchParams.set('gorunum', 'gelistirici');
  else url.searchParams.delete('gorunum');
  history.replaceState(history.state, '', url);
  dispatchEvent(new Event('urlchange'));
  if (anchor && before != null) {
    const after = anchor.getBoundingClientRect().top;
    window.scrollBy({ top: after - before, behavior: 'instant' as ScrollBehavior });
  }
}

export function initViewToggle() {
  applyView(currentView());
  document.querySelectorAll<HTMLButtonElement>('[data-view-btn]').forEach((b) => {
    b.addEventListener('click', () => applyView(b.dataset.viewBtn as View, b));
  });
}
