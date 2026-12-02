# msabridogruyol.com

Kişisel web sitesi (GitHub Pages) + Supabase ile yönetim paneli ve ziyaret analizleri.

## Günlük kullanım

Sitenin en altındaki **Yönetici** bağlantısından giriş yapın.

- **Analiz:** Ziyaretlerin tarihi ve saati, şehri, cihazı, geldiği kaynak, tıklamalar ve bölümlerde geçirilen süre. Bir satıra tıklayınca o ziyaretin dakika dakika akışı açılır.
- **İçerik:** Yayın ekleme, düzenleme, sıralama ve silme; deneyim, projeler, bağlantılar ve diğer bölümler. **Yayınla** dediğiniz anda sitede görünür.
- **Veri Köprüsü:** Excel ile il verisi yükleme (kontrol raporu, önizleme, yayın), otomatik çekilen kurum verilerini (TÜİK, BDDK, SGK, YÖK, MEB, İŞKUR, TİM, TOBB, Kültür ve Turizm, AFAD) yayına ekleme, Dünya Bankası'ndan ülke verisi çekme ve Veri Köprüsü ziyaret istatistikleri.

## Veri Köprüsü

`msabridogruyol.com/veri-koprusu/` adresinde üç katmanlı panel:

- **Türkiye ve iller:** tema bazlı harita (2B/3B), sıralama, dağılım, zaman serisi, il profili, gösterge ilişkileri, dünya karşılaştırması.
- **İlçeler:** il sayfasında ilçe haritası, ilçe sıralaması ve mevcut durum tablosu; her ilçe için ayrı profil (yüzölçümü, göstergeler, il içindeki sırası, otomatik yorumlar).
- **Köyler:** ilçe profilinde köy listesi (arama, sıralama, CSV), nüfus değişimi dağılımı ve büyüklük grafiği.
- **Önizleme kartı ve tanıtım:** Haritada bir il ya da ilçeye tıklayınca fotoğraf, kısa tanıtım ve temel sayıları gösteren kart açılır; **Profili aç** ile analiz sayfasına geçilir. İl ve ilçe profillerinin başında fotoğraf, tanıtım metni ve kimlik kartı (plaka, nüfus, yüzölçümü, rakım, telefon kodu, resmî site…) bulunur. Fotoğraf ve metin ziyaret anında Wikidata, Vikipedi ve Wikimedia Commons'tan alınır (`assets/vk-wiki.js`); yalnızca serbest lisanslı fotoğraflar, yazarı ve lisansıyla gösterilir. Bu kaynaklara ulaşılamazsa kart sitenin kendi verisiyle açılır.
- **Karşılaştır:** 2–4 il ya da ilçe yan yana; grup ortalamaları (ör. Ege Bölgesi, büyükşehir olmayan iller, 3. kademe iller) da eklenebilir. En benzer il/ilçeler otomatik önerilir.
- **Kategoriler:** Bölge, büyükşehir, nüfus büyüklüğü (il); il merkezi, büyükşehir ilçesi, nüfus büyüklüğü (ilçe) hazır gelir. SEGE kademesi gibi kendi kategorilerinizi Excel'deki "Kategoriler" sayfasıyla eklersiniz. Tema sayfasında grup filtresi, Analizler'de gruplara göre ayrışma, il/ilçe profilinde kategori etiketleri olarak görünür.
- **Analizler:** iller arası farkın zaman içindeki değişimi, geride kalan illerin yetişme eğilimi, bölgeler arası/bölge içi ayrışma, sıralama hareketleri, il içinde ilçeler arası fark ve korelasyon matrisi.

Önceki Afyonkarahisar Power BI panelinin yerini Afyonkarahisar'ın ilçe ve köy verisi alır; veri yüklenene kadar il sayfasından eski panele bağlantı verilir. Veri yayınlanana kadar sayfa eski Power BI panelini gösterir. Tasarımı sentetik veriyle görmek için `veri-koprusu/?ornek=1`.

## Hukuk Sade

`msabridogruyol.com/hukuk-sade/` adresinde 14 temel kanunun 5.723 maddesi; çocuk (8–12), genç (13–17) ve yetişkin seviyesinde sade anlatım, örnek ve resmî metin. Genel bakış (seviye örneği, kanun kartları, cep kitabı rafları, yöntem) ve okuma ekranı (`#/oku/<kanun>/<madde>/<seviye>`) tek sayfadadır. Tüm kanunlarda arama `veri/dizin.json` ile, ilk aramada yüklenir.

Veri güncelleme: Hukuk Sade projesinde `python3 araclar/derle.py` çalıştırıldıktan sonra

```
python3 hukuk-sade/araclar/site_veri.py <hukuk-sade proje klasörü>
```

`hukuk-sade/veri/` klasörünü yeniden üretir (yalnızca okura gösterilen alanlar; iç notlar yayımlanmaz).

## Otomatik veri toplama

`.github/workflows/veri-topla.yml` her ayın 3'ünde çalışır (GitHub > Actions > "Veri topla" > **Run workflow** ile istendiğinde de). Kaynakları çeker, `veri-koprusu/veri/otomatik/` klasörüne yazar ve depoya işler. Supabase'e yazmaz; yayına alma panelden yapılır:

**Panel > Veri Köprüsü > Otomatik veri kaynakları:** kaynağı işaretleyin, gerekirse göstergeleri seçin, **Sitede önizle**, sonra **Seçilenleri yayına ekle**. Seçim hatırlanır; sonraki aylarda yalnızca yeni veriyi yayına eklersiniz. Seçimi kaldırılan gösterge yayından çıkar.

| Kaynak | Ne gelir | Düzey | Nasıl |
| --- | --- | --- | --- |
| TÜİK Veri Portalı | Nüfus, doğum-evlenme-boşanma, eğitim, taşıt, konut satışı, girişim, belediye çevre hizmetleri (62 veri seti) | İl, bazıları ilçe | CSV indirme |
| TÜİK CİP | 80 gösterge; nüfus, okuma yazma, tarım alanı, SES skoru vb. ilçe düzeyinde de | İl ve ilçe | JSON |
| BDDK FinTürk | Kredi, mevduat, bireysel bankacılık, şube, oranlar | İl | Sayfanın kendi veri isteği |
| SGK | Aktif sigortalı, işyeri, aylık ve gelir alanlar (75 gösterge, 2009–) | İl | Tarayıcı ile, kullanıcı gibi (Playwright) |
| YÖK | Öğrenci (önlisans, lisans, lisansüstü), yeni kayıt, mezun, birimi olan üniversite (2014–); öğretim elemanı; ilçe başına üniversite birimleri (`yok_ilce_universiteler.json`) | İl ve ilçe | Tarayıcı ile Excel tabloları |
| MEB | Okul, derslik, öğrenci, öğretmen (kademelere göre, 2012–) | İl | Sayfanın kendi sorgu isteği |
| İŞKUR | Kayıtlı iş arayan / işsiz, açık iş, işe yerleştirme, işsizlik ödeneği başvurusu (2009–) | İl | İstatistik yıllığı Excel tabloları |
| TİM | İhracat, yıl toplamı (bin $, 2019–) | İl | Aylık "İller bazında rakamlar" Excel'i |
| TOBB | Kurulan, kapanan, tasfiyeye giren şirket; gerçek kişi ticari işletme; kooperatif (2013–) | İl | Aralık bülteni, tarayıcı ile (sertifika zinciri eksik) |
| Kültür ve Turizm | Konaklama tesislerine geliş, geceleme, doluluk; belgeli tesis ve yatak | İl ve ilçe | Yıllık bülten Excel'i |
| AFAD | M≥4 deprem sayısı, yılın en büyük depremi (2000–) | İl ve ilçe | Deprem kataloğunun veri isteği |

Elle kalan kaynaklar: YSK (indirmede doğrulama kodu), TCMB EVDS (kişisel API anahtarı gerekir), Sağlık Bakanlığı yıllığı (yalnızca PDF), Sanayi Bakanlığı teşvik (il ayrıntısı yayımlanmıyor), köy envanteri (resmî yazıyla istenir).

`kesif.yml` (Actions > "Kaynak keşfi"): yeni bir kaynak eklemeden önce sitenin sayfalarını, dosya bağlantılarını ve veri isteklerini çıkarıp `kesif` dalına yazar; veri işlemez.

Kaynak listesi ve seçim kuralları: `veri-koprusu/araclar/toplayici/katalog.json`. Bir kaynak hata verirse önceki verisi korunur, panelde "Son deneme başarısız" görünür.

Bir kez yapılacak ayar: GitHub > Settings > Actions > General > **Workflow permissions: Read and write permissions** (toplayıcının veriyi depoya yazabilmesi için).

Devlet siteleri yurt dışı sunuculara kapalıysa (GitHub'ın sunucuları ABD'de) aynı toplayıcıyı kendi bilgisayarınızda çalıştırın, sonra GitHub Desktop ile gönderin:

```
pip install -r veri-koprusu/araclar/toplayici/requirements.txt
python -m playwright install chromium
python veri-koprusu/araclar/toplayici/topla.py
```

## Kurulum

Tek seferlik Supabase kurulumu için `supabase/KURULUM.md` dosyasına bakın.

## Dosyalar

- `index.html`: ana sayfa
- `admin.html`: yönetim paneli (arama motorlarına kapalı)
- `gizlilik.html`: KVKK aydınlatma metni ve rıza tercihi
- `veri-koprusu/`: Veri Köprüsü sayfası (`assets/vk.js`, `vk-data.js`, `vk3d.js`, `tr-iller.json`)
- `veri-koprusu/assets/ilce/NN.json`, `ilceler.json`: 973 ilçenin sınırları ve listesi (OCHA/HDX COD-AB; `araclar/ilce_harita_uret.py` ile üretildi)
- `veri-koprusu/src/vk3d.src.js`: 3B haritanın kaynak kodu (`vk3d.js` bundan üretilir)
- `veri-koprusu/araclar/ornek_veri_uret.py`: örnek (sentetik) veri üretici
- `veri-koprusu/araclar/toplayici/`: otomatik veri toplayıcı (`topla.py`, kaynak modülleri, `katalog.json`, testler)
- `veri-koprusu/araclar/sgk_donustur.py`: SGK tablolarını Excel şablonuna çeviren yardımcı
- `veri-koprusu/veri/otomatik/`: toplayıcının çıktıları (`durum.json` ve kaynak başına paket)
- `.github/workflows/veri-topla.yml`: aylık otomatik çalışma
- `veri-koprusu.html`: eski adres; yeni sayfaya yönlendirir
- `hukuk-sade/`: Hukuk Sade sayfası (`assets/hs.js`, `hs.css`, `img/amblem.svg`, `veri/*.json`, `araclar/site_veri.py`)
- `assets/admin-vk.js`, `assets/vendor/xlsx.full.min.js`: panelde Excel okuma/yazma
- `data.js`: içeriğin yedeği; Supabase'e ulaşılamazsa kullanılır
- `assets/config.js`: Supabase adresi ve herkese açık anahtar
- `assets/site.js`, `assets/site.css`: site
- `assets/tracker.js`: rıza bandı ve ziyaret istatistikleri
- `assets/admin.js`, `assets/admin.css`: yönetim paneli
- `supabase/kurulum.sql`: veritabanı tabloları ve güvenlik kuralları
- `img/`: görseller

## GitHub'a yüklerken

Depodaki eski dosyalar artık kullanılmıyor, silinebilir: kök dizindeki `logo-*.png`, `profil_daire.png` ve `veri-köprüsü.html`.
