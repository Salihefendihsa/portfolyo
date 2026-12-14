# Portfolyo katkı akışı

- main dalına doğrudan push yapma. Her bağımsız değişikliği güncel main üzerinden ayrı bir PR ile gönder. Mevcut kullanıcı çalışmalarını koru.
- Git Bash veya sh kullan. Değişen dosyaları incele. Kod değişikliklerinde npm run build ve ilgili testleri çalıştır. Hata varsa yayımlama.
- Yalnızca kapsam içindeki dosyaları git add ile hazırla ve git diff --cached çıktısını denetle. Gizli bilgiler veya ilgisiz değişiklikler varsa dur.
- Gönderim için `sh scripts/submit.sh "Değişikliği açıklayan başlık"` çalıştır. Talha ile birlikte yazılan değişikliklerde `sh scripts/submit.sh --pair "Başlık"` kullan. Bu seçenek ortak yazar satırını otomatik ekler. Tek kişilik katkılarda kullanma.
- Betik tarihli feat/guncelleme-* dalını oluşturur, commit atar, dalı gönderir, PR açar ve merge commit ile birleştirip dalı silmeyi ister. GitHub kontrollerini veya inceleme şartlarını atlama.
- Hata durumunda dal ve PR durumunu incele. Aynı iş için ikinci PR açma. Birleştirmeyi ve uzak dalın silindiğini doğrula. PR bağlantısını ve test sonuçlarını bildir.
