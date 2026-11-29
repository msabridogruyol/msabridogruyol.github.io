# Supabase kurulumu (yaklaşık 10 dakika)

Yönetim paneli ve ziyaret analizleri için gereken tek seferlik adımlar.

## 1. Proje oluştur

1. https://supabase.com adresinde giriş yapın ve **New project** deyin.
2. Proje adı olarak örneğin `msabridogruyol-site` yazın, bir veritabanı şifresi belirleyin.
3. Bölge olarak **Central EU (Frankfurt)** seçin; Türkiye'ye en yakın bölge budur.
4. Proje hazır olana kadar 1-2 dakika bekleyin.

## 2. Veritabanını kur

1. Sol menüden **SQL Editor** > **New query**.
2. Bu klasördeki `kurulum.sql` dosyasının tamamını yapıştırın ve **Run** deyin.
3. Çıktıda "Success. No rows returned" görmelisiniz.

> **Güncelleme:** `kurulum.sql` dosyasının yeni bir sürümünü aldığınızda aynı şekilde tamamını yeniden çalıştırın. Dosya tekrar çalıştırılmaya uygundur; mevcut ziyaret kayıtları ve içerik silinmez.

## 3. Yönetici hesabını oluştur

1. **Authentication** > **Users** > **Add user** > **Create new user**.
2. E-posta ve güçlü bir şifre girin, **Auto Confirm User** kutusunu işaretleyin.
3. Tekrar **SQL Editor**'e gidin ve e-postayı kendi adresinizle değiştirerek şunu çalıştırın:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'SIZIN-EPOSTANIZ@ornek.com'
on conflict do nothing;
```

4. Önerilir: **Authentication** > **Sign In / Providers** altında **Allow new users to sign up** seçeneğini kapatın. Veriler zaten yalnızca `admins` tablosundaki hesaba açık, ama başkalarının hesap açamaması daha temizdir.

## 4. Siteye bağla

1. **Project Settings** > **API Keys** (ya da **Data API**) sayfasından iki değeri alın:
   - **Project URL** (ör. `https://abcdxyz.supabase.co`)
   - **Publishable key** (`sb_publishable_...`) ya da eski tip **anon public** anahtarı
2. `assets/config.js` dosyasına yazın:

```js
window.SUPABASE = {
  url: "https://abcdxyz.supabase.co",
  key: "sb_publishable_..."
};
```

Bu anahtar herkese açık olacak şekilde tasarlanmıştır; güvenliği veritabanındaki kurallar sağlar. **service_role** ya da **secret** anahtarını asla bu dosyaya yazmayın.

## 5. Kullanmaya başla

1. Siteyi GitHub'a yükleyin.
2. Sitenin altındaki **Yönetici** bağlantısından giriş yapın.
3. **İçerik** sekmesinde ilk değişikliğinizi yapıp **Yayınla** dediğinizde içerik Supabase'e taşınır. O zamana kadar site `data.js` içeriğini gösterir.

## 6. Veri Köprüsü verisini yükle

`kurulum.sql` dosyasının güncel sürümü `vk_dataset` tablosunu ve il başına ilçe/köy satırlarının izinlerini kurar. Daha önce eski sürümü çalıştırdıysanız dosyanın tamamını bir kez daha çalıştırın.

1. Panelde **Veri Köprüsü** sekmesini açın, **Boş şablonu indir** deyin.
2. Excel'i doldurun:
   - **Temalar:** Eğitim, Sağlık gibi tema adları (renk ve simge isteğe bağlı).
   - **Göstergeler:** her gösterge için kısa bir kod (ör. `ogrenci_sayisi`), adı, teması, birimi, kaynağı ve yorum yönü (Yüksek iyi / Düşük iyi / Nötr). Oranlar için veri girmek yerine **Formül** sütununa `kutuphane_sayisi / ogrenci_sayisi * 1000` gibi bir ifade yazılabilir.
   - **İlişkiler:** birlikte yorumlanacak gösterge çiftleri (ör. öğrenci sayısı ile kütüphane sayısı). Otomatik yorumlar buradan üretilir.
   - **Her gösterge için bir sayfa:** sayfa adı gösterge kodu; satırlarda 81 il, sütunlarda yıllar. Resmî Türkiye değeri varsa en alta "Türkiye" satırı eklenir; yoksa toplanabilir göstergelerde il toplamı kullanılır.
3. Dosyayı panele sürükleyin. Panel hücre adresiyle birlikte hataları (tanınmayan il adı, sayı olmayan hücre, tekrar eden il, hatalı formül) ve uyarıları listeler. Hata varken **Yayınla** kapalıdır.
4. **Sitede önizle** ile yayınlamadan sayfayı görün, sonra **Yayınla**.
5. **Dünya Bankası verisi** kartında istediğiniz göstergeleri seçip **Seçilenleri çek** ve **Yayınla** deyin. Ülke karşılaştırmaları buradan gelir; il verisine dokunmaz.

### İlçe ve köy verisi

Aynı Excel dosyasında:

- **Göstergeler** sayfasında "Düzey" sütununa **İlçe** yazın. İlçe göstergesinin sayfa adı `ilce_` ile başlar (ör. `ilce_nufus`); sütunlar İl, İlçe ve yıllar. Merkez ilçe için "Merkez" yazın. Yalnızca verisi olan illeri doldurmanız yeterli.
- Yüzölçümü için kodu `yuzolcumu` olan bir ilçe göstergesi ekleyin; eklemezseniz harita sınırlarından hesaplanan yaklaşık değer gösterilir. İlçe formüllerinde `alan` yüzölçümü demektir (ör. `nufus / alan`).
- **Köyler** sayfası: İl, İlçe, Köy, Tür ve alan sütunları. Yıla göre değişen alanlarda başlığa yılı ekleyin (`nufus 2023`, `nufus 2024`); yılsız alanlar tek değerdir (`rakim`). Alanların adı ve birimi **Köy alanları** sayfasında yazılır.
- Panel, ilçe ve köy adlarını il içinde eşleştirir, yanlış yazımlarda öneri verir, tekrar eden satırları ve sayı olmayan hücreleri gösterir. İlin altına İlçe = "Toplam" satırı eklerseniz ilçe toplamını onunla karşılaştırır.
- Her ilin ilçe/köy verisi veritabanında ayrı satırda durur ve sayfada yalnızca o il açılınca yüklenir. İlçe/köy sayfası olmayan bir dosya yüklerseniz yayındaki ilçe/köy verisi korunur.

### Kategoriler (isteğe bağlı)

**Kategoriler** sayfası: A sütunu İl, B sütunu İlçe, sonraki her sütun bir kategori (ör. "SEGE kademesi"). İlçe boşsa satır ilin kategorisidir. Bölge, büyükşehir ve nüfus büyüklüğü sistemde hazır olduğu için yazmanıza gerek yok. Kategori sayfası olmayan bir dosya yüklerseniz yayındaki kategoriler korunur.

Veriyi güncellemenin en kolay yolu: **Yayındaki veriyi Excel olarak indir**, düzenle, tekrar yükle.

## Bilmeniz gerekenler

- **Yedek:** Supabase'e ulaşılamazsa site `data.js` içeriğiyle açılır. Panelde **data.js indir** butonuyla güncel içeriği indirip arada bir GitHub'daki dosyanın yerine koymanız iyi olur.
- **Saklama süresi:** Gizlilik metni kayıtların en fazla 12 ay saklandığını söylüyor. Panelin Analiz sekmesinin altındaki **12 aydan eski kayıtları sil** butonunu ayda bir kullanın.
- **Ücretsiz plan:** Supabase ücretsiz planda uzun süre hiç kullanılmayan projeleri duraklatabilir. Duraklatılırsa Supabase panelinden tek tıkla yeniden başlatılır; bu sürede site `data.js` ile çalışmaya devam eder.
- **Google'da görünme:** `veri-koprusu/` sayfası site haritasında var. İsterseniz [Google Search Console](https://search.google.com/search-console)'a alan adınızı ekleyip `sitemap.xml` adresini gönderin; dizine girme süresi kısalır.
- **Botlar:** Otomatik tarayıcılar (`navigator.webdriver`) istatistiğe dahil edilmez.
