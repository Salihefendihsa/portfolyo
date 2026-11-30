export type Lang = 'tr' | 'en';
export type L = { tr: string; en: string };

export const ui = {
  siteTitle: { tr: "Salih'in Atölyesi", en: "Salih's Workshop" },
  skip: { tr: 'İçeriğe geç', en: 'Skip to content' },
  nav: {
    workshop: { tr: 'Atölye', en: 'Workshop' },
    projects: { tr: 'Projeler', en: 'Projects' },
    lab: { tr: 'Deney Masası', en: 'Experiment Desk' },
    about: { tr: 'Hakkımda', en: 'About' },
  },
  langSwitch: { tr: 'English', en: 'Türkçe' },
  langSwitchLabel: { tr: 'Sayfayı İngilizce aç', en: 'Open this page in Turkish' },
  exploreWorkshop: { tr: 'Atölyeyi keşfet', en: 'Explore the workshop' },
  browseProjects: { tr: 'Projeleri incele', en: 'Browse projects' },
  routesTitle: { tr: 'Vaktine göre bir yol seç', en: 'Pick a path for your time' },
  routeBest: { tr: '2 dakikada en iyi işlerim', en: 'My best work in 2 minutes' },
  routeBestText: { tr: 'Üç proje, her birinin en iyi ekranı ve benim payım.', en: 'Three projects, the best screen of each and my part.' },
  routeTry: { tr: 'Bir şey denemek istiyorum', en: 'I want to try something' },
  routeTryText: { tr: 'Giriş yapmadan tamamlanan kısa demolar.', en: 'Short demos you finish without signing in.' },
  routeHow: { tr: 'Nasıl geliştirdiğini göster', en: 'Show me how you build' },
  routeHowText: { tr: 'En iyi belgelenmiş proje, geliştirici görünümünde.', en: 'The best-documented project, in developer view.' },
  featuredTitle: { tr: 'Seçili işler', en: 'Selected work' },
  categoriesTitle: { tr: 'Tüm işler, konusuna göre', en: 'All work, by topic' },
  projectsCount: { tr: (n: number) => `${n} proje`, en: (n: number) => `${n} ${n === 1 ? 'project' : 'projects'}` },
  allProjects: { tr: 'Tüm projeler', en: 'All projects' },
  stage: { tr: 'Aşama', en: 'Stage' },
  privateSource: { tr: 'Kaynak kodu özel', en: 'Private source' },
  // Kütüphane
  libTitle: { tr: 'Projeler', en: 'Projects' },
  libIntro: { tr: 'Ürün adını bilmiyorsan derdini yaz: “randevu”, “video”, “öğrenme”, “otomasyon” gibi.', en: 'If you don’t know a product name, describe what you need: “video”, “learning”, “automation”.' },
  searchLabel: { tr: 'Projelerde ara', en: 'Search projects' },
  searchPlaceholder: { tr: 'Ne arıyorsun? Örneğin video, oyun, pdf', en: 'What are you looking for? e.g. video, game, pdf' },
  filterAll: { tr: 'Hepsi', en: 'All' },
  filterTry: { tr: 'Deneyebileceklerim', en: 'Things to try' },
  filterTryHint: { tr: 'Yalnız çalışan demosu ya da etkileşimli örneği olanlar', en: 'Only work with a working demo or an interactive sample' },
  techLabel: { tr: 'Teknoloji', en: 'Technology' },
  techAny: { tr: 'Hepsi', en: 'Any' },
  resultCount: { tr: (n: number) => `${n} sonuç`, en: (n: number) => `${n} ${n === 1 ? 'result' : 'results'}` },
  noResults: { tr: 'Bu aramayla eşleşen proje yok.', en: 'No project matches this search.' },
  clearFilters: { tr: 'Filtreleri temizle', en: 'Clear filters' },
  copyLink: { tr: 'Bu görünümün bağlantısını kopyala', en: 'Copy a link to this view' },
  copied: { tr: 'Bağlantı kopyalandı', en: 'Link copied' },
  // Proje sayfası
  q: {
    who: { tr: 'Kim, hangi durumda kullanır?', en: 'Who uses it, and when?' },
    flow: { tr: 'Baştan sona ne yapılabiliyor?', en: 'What can you do, start to finish?' },
    contribution: { tr: 'Benim payım', en: 'My part' },
    evidence: { tr: 'Gösterilebilen kanıt', en: 'Evidence you can check' },
    now: { tr: 'Şu an hangi aşamada, ne denenebilir?', en: 'Where is it now, and what can you try?' },
  },
  viewVisitor: { tr: 'Ziyaretçi', en: 'Visitor' },
  viewDeveloper: { tr: 'Geliştirici', en: 'Developer' },
  viewSwitchLabel: { tr: 'Görünüm', en: 'View' },
  viewSwitchHint: { tr: 'Aynı işin iki yüzü: ne yaptığı ve nasıl yapıldığı.', en: 'Two sides of the same work: what it does and how it is built.' },
  howItWorks: { tr: 'Nasıl çalışıyor', en: 'How it works' },
  fromFirst: { tr: 'İlk sürümden bugüne', en: 'From the first version to today' },
  buildNotes: { tr: 'Yapım notları', en: 'Build notes' },
  noteProblem: { tr: 'Karşılaştığım sorun', en: 'The problem' },
  noteChoice: { tr: 'Seçtiğim yol', en: 'What I chose' },
  noteEffect: { tr: 'Ürüne etkisi', en: 'Effect on the product' },
  related: { tr: 'Buradan devam et', en: 'Continue from here' },
  playVideo: { tr: 'Videoyu oynat', en: 'Play video' },
  silent: { tr: 'sessiz', en: 'silent' },
  openInNewTab: { tr: 'yeni sekmede açılır', en: 'opens in a new tab' },
  embedLoad: { tr: 'Oyunu bu sayfada başlat', en: 'Start the game on this page' },
  embedNote: { tr: 'Oyun kendi sitesinden yüklenir ve ses çalabilir.', en: 'The game loads from its own site and may play sound.' },
  sketchTitle: { tr: 'Eskizden filme', en: 'From sketch to film' },
  sketchHelp: { tr: 'Kaydırıcıyı sürükle ya da ok tuşlarını kullan.', en: 'Drag the slider or use the arrow keys.' },
  sketchSlider: { tr: 'Karakter kartı ile film karesi arasındaki çizgi', en: 'Divider between character card and film frame' },
  sampleOutput: { tr: 'Doğrulanmış çıktı', en: 'Verified output' },
  backToProjects: { tr: 'Projelere dön', en: 'Back to projects' },
  // Deney masası
  labTitle: { tr: 'Deney Masası', en: 'Experiment Desk' },
  labIntro: { tr: 'Giriş yapmadan bitirebileceğin kısa ve gerçek demolar. Hiçbiri bir sunucuya veri yazmaz.', en: 'Short, real demos you can finish without signing in. None of them writes data to a server.' },
  projectStory: { tr: 'Bu projenin hikâyesi', en: "This project's story" },
  reset: { tr: 'Baştan dene', en: 'Start over' },
  // Galeri ve notlar
  galleryTitle: { tr: 'Görsel galeri', en: 'Visual gallery' },
  galleryIntro: { tr: 'Film, karakter, sahne ve arayüz işleri; hepsi kendi projelerimden.', en: 'Film, character, scene and interface work, all from my own projects.' },
  notesTitle: { tr: 'Yapım notları', en: 'Build notes' },
  notesIntro: { tr: 'Ekranda gördüğün belirli bir davranışın neden öyle tasarlandığı. Her not depodaki bir belgeye dayanıyor.', en: 'Why a specific behaviour you see on screen was designed that way. Every note is backed by a document in the repo.' },
  // Hakkımda
  aboutTitle: { tr: 'Hakkımda', en: 'About' },
  cv: { tr: 'Tek sayfalık CV', en: 'One-page CV' },
  printCv: { tr: 'CV’yi yazdır ya da PDF kaydet', en: 'Print the CV or save as PDF' },
  contact: { tr: 'İletişim', en: 'Contact' },
  education: { tr: 'Eğitim', en: 'Education' },
  selectedProjects: { tr: 'Seçili projeler', en: 'Selected projects' },
  skills: { tr: 'Projelerde kullandığım teknolojiler', en: 'Technologies used in my projects' },
  // Atölye
  wsTitle: { tr: 'Atölye', en: 'Workshop' },
  wsIntro: { tr: 'Masadaki bir şeye tıkla, dokun ya da Tab ile seç. Her nesne farklı bir iş açar.', en: 'Click, tap or Tab to anything on the desk. Each object opens a different piece of work.' },
  wsListTitle: { tr: 'Masadakiler', en: 'On the desk' },
  close: { tr: 'Kapat', en: 'Close' },
  openFullPage: { tr: 'Proje sayfasını aç', en: 'Open the project page' },
  // Rota
  tourTitle: { tr: '2 dakikada en iyi işlerim', en: 'My best work in 2 minutes' },
  tourNext: { tr: 'Sonraki iş', en: 'Next piece' },
  tourPrev: { tr: 'Önceki iş', en: 'Previous piece' },
  tourDone: { tr: 'Turu bitirdin. Hepsini görmek istersen:', en: 'That is the tour. To see everything:' },
  tourStep: { tr: (a: number, b: number) => `${a} / ${b}`, en: (a: number, b: number) => `${a} of ${b}` },
  // 404
  notFound: { tr: 'Bu adreste bir sayfa yok.', en: 'There is no page at this address.' },
  notFoundHelp: { tr: 'Bağlantı eskimiş olabilir. Projeler listesinden aradığını bulabilirsin.', en: 'The link may be out of date. You can find what you need in the project list.' },
  footer: { tr: 'Bu site, projelerin tek bir katalog dosyasından üretiliyor.', en: 'This site is generated from a single project catalog.' },
  sourceOfSite: { tr: 'Sitenin kaynağı', en: 'Site source' },
} as const;

export function t<T extends { tr: unknown; en: unknown }>(v: T, lang: Lang): T['tr'] {
  return (v as any)[lang];
}

/** Türkçe duyarlı arama normalizasyonu: büyük/küçük harf, şapka ve noktalı/noktasız i farkını kaldırır. */
export function normalize(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/[âàá]/g, 'a').replace(/[îíì]/g, 'i').replace(/[ûúù]/g, 'u')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .replace(/\s+/g, ' ')
    .trim();
}
