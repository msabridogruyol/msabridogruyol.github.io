"""İBB Veriye Dayalı Yönetim Modeli (VDYM) araştırması, ilçe bazlı sonuçlar.

Kaynak: İBB Açık Veri Portalı (data.ibb.gov.tr), İstanbul Büyükşehir Belediyesi Açık Veri Lisansı
(CC BY 4.0 ile uyumlu; ticari ve ticari olmayan kullanım serbest, kaynak gösterilmesi şart).

Portal yurt dışı IP'lerden gelen istekleri kabul etmediği için bu dönüştürücü GitHub Actions'ta
çalışmaz. Veri, portalın CKAN API'sinden (datastore_search) tarayıcıyla alınan vdym_ilce.json
dosyasından üretilir:

    python ibb_vdym.py vdym_ilce.json

Çıktı: veri/otomatik/ibb_vdym_tablolar.json (Araştırmalar sayfası okur).
Saha çalışması 29.11.2021 – 07.03.2022; 50.000 hane, yüz yüze anket. Tek seferlik araştırma.
"""
import json
import re
import sys
from pathlib import Path

CIKTI = Path(__file__).resolve().parents[2] / 'veri' / 'otomatik' / 'ibb_vdym_tablolar.json'
YIL = 2022

# ASCII yazılmış yanıt etiketlerini Türkçe karakterlere döndürür.
TR = {
    'Acik': 'Açık', 'acik': 'açık', 'Adim': 'Adım', 'Soyadim': 'Soyadım', 'Akrabaligimiz': 'Akrabalığımız', 'Alisveris': 'Alışveriş',
    'alisverisi': 'alışverişi', 'Arac': 'Araç', 'arac': 'araç', 'Arkadas': 'Arkadaş', 'Asansor': 'Asansör', 'Atik': 'Atık',
    'Atiklarin': 'Atıkların', 'atiklari': 'atıkları', 'Atolye': 'Atölye', 'Ayakkabi': 'Ayakkabı', 'Ayristirdigim': 'Ayrıştırdığım',
    'Ayristirma': 'Ayrıştırma', 'Baglanti': 'Bağlantı', 'baglantisi': 'bağlantısı', 'Bakim': 'Bakım', 'Balik': 'Balık',
    'Bulasik': 'Bulaşık', 'Calisiyorum': 'Çalışıyorum', 'Camasir': 'Çamaşır', 'Cevremde': 'Çevremde', 'cevre': 'çevre',
    'cevrede': 'çevrede', 'Cinsiyetim': 'Cinsiyetim', 'Cocuklarinin': 'Çocuklarının', 'cocuklu': 'çocuklu', 'Cogunlukla': 'Çoğunlukla',
    'Cok': 'Çok', 'Degersiz': 'Değersiz', 'Degil': 'Değil', 'Degilim': 'Değilim', 'degilim': 'değilim', 'Diger': 'Diğer',
    'diger': 'diğer', 'Dijital': 'Dijital', 'Dilim': 'Dilim', 'Dis': 'Dış', 'Dislanmis': 'Dışlanmış', 'Dizustu': 'Dizüstü',
    'Doga': 'Doğa', 'doga': 'doğa', 'Dogalgaz': 'Doğalgaz', 'Donusum': 'Dönüşüm', 'donusum': 'dönüşüm', 'Dovus': 'Dövüş',
    'Egitim': 'Eğitim', 'egitimleri': 'eğitimleri', 'Es': 'Eş', 'esim': 'eşim', 'esitsizligi': 'eşitsizliği', 'Farkli': 'Farklı',
    'farkli': 'farklı', 'Fiyat': 'Fiyat', 'Fransiz': 'Fransız', 'Gelistirme': 'Geliştirme', 'Gunu': 'Günü', 'Hastalik': 'Hastalık',
    'Hayir': 'Hayır', 'Hic': 'Hiç', 'Hicbiri': 'Hiçbiri', 'Hiz': 'Hız', 'Ihtiyac': 'İhtiyaç', 'Interneetten': 'İnternetten',
    'Internet': 'İnternet', 'Internette': 'İnternette', 'Is': 'İş', "Ispark'ta": "İspark'ta", 'Istanbul': 'İstanbul',
    'Isyeri': 'İşyeri', 'Kadikoy': 'Kadıköy', 'Kadin': 'Kadın', 'Kapali': 'Kapalı', 'kapali': 'kapalı', 'Kapici': 'Kapıcı',
    'Kaplica': 'Kaplıca', 'Kisisel': 'Kişisel', 'Kiyafet': 'Kıyafet', 'kiyafet': 'kıyafet', 'Kiyi': 'Kıyı', 'Komsu': 'Komşu',
    'Komur-Odun': 'Kömür-Odun', 'Konustuklari': 'Konuştukları', 'Kopek': 'Köpek', 'Kosu': 'Koşu', 'Kultur': 'Kültür',
    'Kulturel': 'Kültürel', 'Kulturum': 'Kültürüm', 'Kus': 'Kuş', 'Marmarayda': "Marmaray'da", 'Masaustu': 'Masaüstü',
    'Meslegim': 'Mesleğim', 'Metrobuste': 'Metrobüste', 'Meydani': 'Meydanı', 'Memnunum': 'Memnunum', 'Musteri': 'Müşteri',
    'Muzik': 'Müzik', 'Nasil': 'Nasıl', 'Onemli': 'Önemli', 'Ortaklasa': 'Ortaklaşa', 'Oturdugum': 'Oturduğum', 'Ozel': 'Özel',
    'ozel': 'özel', 'Ozellikle': 'Özellikle', 'ozellik': 'özellik', 'Pazari': 'Pazarı', 'Pisirme': 'Pişirme', 'Radyo': 'Radyo',
    'Rahatsizlik': 'Rahatsızlık', 'Sehir': 'Şehir', 'sehir': 'şehir', 'Siddet': 'Şiddet', 'siddet': 'şiddet', 'Sik': 'Sık',
    'Siklikla': 'Sıklıkla', 'Sokaklarda': 'Sokaklarda', 'Sozlu': 'Sözlü', 'Sporlari': 'Sporları', 'Tamemen': 'Tamamen',
    'Traktor': 'Traktör', 'Tup': 'Tüp', 'Turkiye': 'Türkiye', 'Ucretli': 'Ücretli', 'ucretsiz': 'ücretsiz', 'Ulasim': 'Ulaşım',
    'Universitede': 'Üniversitede', 'Utu': 'Ütü', 'Uye': 'Üye', 'Uzuntu': 'Üzüntü', 'Vakif': 'Vakıf', 'Vucut': 'Vücut',
    'Yangin': 'Yangın', 'Yapi': 'Yapı', 'Yardim': 'Yardım', 'Yari': 'Yarı', 'Yariya': 'Yarıya', 'Yasadigim': 'Yaşadığım',
    'Yasam': 'Yaşam', 'yasam': 'yaşam', 'Yasim': 'Yaşım', 'Yetiskin': 'Yetişkin', 'Yikama': 'Yıkama', 'Yil': 'Yıl',
    'Yurume': 'Yürüme', 'Yuzme': 'Yüzme', 'aliskanliklari': 'alışkanlıkları', 'aliyoruz': 'alıyoruz', 'amaci': 'amacı',
    'amacli': 'amaçlı', 'ayirmak': 'ayırmak', 'ayristiracagimi': 'ayrıştıracağımı', 'ayristirilabildigini': 'ayrıştırılabildiğini',
    'ayristiriliyor': 'ayrıştırılıyor', 'ayristiriyorum': 'ayrıştırıyorum', 'ayristirmami': 'ayrıştırmamı',
    'ayristirmanin': 'ayrıştırmanın', 'ayristirmasam': 'ayrıştırmasam', 'basari': 'başarı', 'baskasi': 'başkası',
    'baskilar': 'baskılar', 'baskisi': 'baskısı', 'bekar': 'bekâr', 'bilgisayar': 'bilgisayar', 'bolge': 'bölge',
    'bolgesinde': 'bölgesinde', 'bulunmaktaydi': 'bulunmaktaydı', 'bulusmalar': 'buluşmalar', 'buyukleri': 'büyükleri',
    'carsi': 'çarşı', 'cikmak': 'çıkmak', 'cop': 'çöp', 'degerlerim': 'değerlerim', 'disi': 'dışı', 'disina': 'dışına',
    'disinda': 'dışında', 'dolayisiyla': 'dolayısıyla', 'durumum': 'durumum', 'dusunmuyorum': 'düşünmüyorum',
    'dusunuyorum': 'düşünüyorum', 'eglenceye': 'eğlenceye', 'esnasinda': 'esnasında', 'ettigim': 'ettiğim',
    'genis': 'geniş', 'gerektigini': 'gerektiğini', 'girislerinde': 'girişlerinde', 'gorme': 'görme', 'gorulme': 'görülme',
    'gorunumum': 'görünümüm', 'gorunusum': 'görünüşüm', 'gorusleri': 'görüşleri', 'gorusum': 'görüşüm', 'goruyorum': 'görüyorum',
    'goturmem': 'götürmem', 'haric': 'hariç', 'hayatinda': 'hayatında', 'hayatindan': 'hayatından', 'hisstemiyorum': 'hissetmiyorum',
    'ici': 'içi', 'icinde': 'içinde', 'isitici': 'ısıtıcı', 'isitma': 'ısıtma', 'kanallari': 'kanalları', 'karsilasmiyorum': 'karşılaşmıyorum',
    'kimliklere': 'kimliklere', 'kismini': 'kısmını', 'kokenim': 'kökenim', 'kullanildigini': 'kullanıldığını',
    'kurslari': 'kursları', 'kutularinin': 'kutularının', 'mekanlarin': 'mekânların', 'misefirlerinin': 'misafirlerinin',
    'oldugu': 'olduğu', 'oldugunu': 'olduğunu', 'olmamasi': 'olmaması', 'oncesinde': 'öncesinde', 'onemsiz': 'önemsiz',
    'oren': 'ören', 'otoparkinda': 'otoparkında', 'oyun': 'oyun', 'platformu': 'platformu', 'rastlamiyorum': 'rastlamıyorum',
    'saglanan': 'sağlanan', 'saglayacak': 'sağlayacak', 'saldirilar': 'saldırılar', 'satin': 'satın', 'sira': 'sıra',
    'sobasi': 'sobası', 'supuren': 'süpüren', 'supurgesi': 'süpürgesi', 'tanidiklarimiz': 'tanıdıklarımız', 'tanistik': 'tanıştık',
    'tanistirdi': 'tanıştırdı', 'tanistirildik': 'tanıştırıldık', 'tarafindan': 'tarafından', 'tarim': 'tarım', 'tarzi': 'tarzı',
    'tarzim': 'tarzım', 'tatili': 'tatili', 'tacizler': 'tacizler', 'temizligi': 'temizliği', 'tesisinde': 'tesisinde',
    'tuketme': 'tüketme', 'turu': 'türü', 'ugrama': 'uğrama', 'ulke': 'ülke', 'uniteleri': 'üniteleri', 'yapmiyorum': 'yapmıyorum',
    'yasayan': 'yaşayan', 'yayini': 'yayını', 'yildirilma': 'yıldırılma', 'yogunlugu': 'yoğunluğu', 'yonelik': 'yönelik',
    'yonelimim': 'yönelimim', 'yukselememe': 'yükselememe', 'zorlugu': 'zorluğu', 'Alkol': 'Alkol', 'Cinayete': 'Cinayete',
    'Dini': 'Dini', 'Dinim': 'Dinim', 'mezhebim': 'mezhebim', 'Memleketim': 'Memleketim', 'Gaziosmanpasa': 'Gaziosmanpaşa',
    'Metroda': 'Metroda', 'Vapurlarda': 'Vapurlarda', 'Meydanlarda': 'Meydanlarda', 'Sokakta': 'Sokakta', 'Evde': 'Evde',
    'gezileri': 'gezileri', 'makineleri': 'makineleri', 'makinesi': 'makinesi', 'Tempolu': 'Tempolu', 'okulda': 'okulda',
    'sekilde': 'şekilde', 'aksanim': 'aksanım', 'alanim': 'alanım', 'Binanin': 'Binanın', 'ciftler': 'çiftler', 'Brut': 'Brüt',
    'Kaygi': 'Kaygı', 'Piknik': 'Piknik', 'Termal': 'Termal', 'Yok': 'Yok', 'Var': 'Var', 'Evet': 'Evet', 'Gezme': 'Gezme', 'mut': 'mut',
}
SIL = ('VDYM İlçe Bazında ', 'VDYM İlçe Bazlı ')
HAM = re.compile(r'Ortalama|Gün Sayısı', re.I)   # oran değil, ham değer gösterilecek tablolar


def tr(s):
    s = str(s).strip().replace('&', 've')
    s = re.sub(r"[A-Za-z'\-]+", lambda m: TR.get(m.group(0), m.group(0)), s)
    s = s.replace('ülke şehir/mut', 'ülke veya şehir)').replace('Tamamen Ben', 'Tamamen ben')
    return re.sub(r'\s*\.{3,}\s*', '', s).strip()


def ilce_ad(s):
    s = str(s).strip()
    low = s.replace('I', 'ı').replace('İ', 'i').lower()
    return ' '.join(w[:1].replace('i', 'İ').replace('ı', 'I').upper() + w[1:] for w in low.split())


def donustur(veri):
    tablolar = []
    for x in veri:
        baslik = x['ad']
        for s in SIL:
            baslik = baslik.replace(s, '')
        alanlar = x['f'][1:]
        satirlar = [(ilce_ad(r[0]), r[1:]) for r in x['r']]
        # "Aile_Çok önemli" biçimindeki alanlar alt sorulara bölünür
        gruplar = {}
        for i, a in enumerate(alanlar):
            on, _, son = a.partition('_') if '_' in a else ('', '', a)
            gruplar.setdefault(on, []).append((i, son))
        ham = HAM.search(baslik) or len(alanlar) == 1
        for on, kol in gruplar.items():
            if len(kol) == 2 and re.search(r'^(Yok|Hayır)$|Değil$|etmiyorum$', tr(kol[0][1])):
                kol = kol[::-1]   # "Var/Evet" seçeneği önce gelsin
            ad = baslik + (f': {tr(on)}' if on and not (len(gruplar) == 1 or tr(on).split()[0].lower() in baslik.lower()) else '')
            if on and any(t['baslik'].startswith(ad + ' (') or t['baslik'] == ad for t in tablolar) or (on and ad == baslik and '' in gruplar):
                ad = f'{baslik}: {tr(on)}'
            kolad = [tr(k) for _, k in kol]
            sat = []
            tum = [0.0] * len(kol)
            for ilce, v in satirlar:
                deg = [float(v[i] or 0) for i, _ in kol]
                top = sum(deg)
                if ham:
                    vv = {f'{kolad[j]}|{YIL}': round(d, 1) for j, d in enumerate(deg)}
                else:
                    if top <= 0:
                        continue
                    vv = {f'{kolad[j]}|{YIL}': round(100 * d / top, 1) for j, d in enumerate(deg)}
                    tum = [t + d for t, d in zip(tum, deg)]
                sat.append({'grup': '', 'ad': ilce, 'v': vv})
            if not ham and sum(tum) > 0:
                sat.insert(0, {'grup': '', 'ad': 'İstanbul geneli', 'v': {f'{kolad[j]}|{YIL}': round(100 * t / sum(tum), 1) for j, t in enumerate(tum)}})
            tablolar.append({'baslik': ad + ('' if ham else ' (ilçe içindeki yanıt dağılımı, %)'), 'gruplar': kolad, 'yillar': [YIL],
                             'satirlar': sat, 'url': f'https://data.ibb.gov.tr/dataset/{x["slug"]}'})
    tablolar.sort(key=lambda t: t['baslik'])
    return [{'id': 'ibb-vdym', 'ad': 'İBB Veriye Dayalı Yönetim Modeli Araştırması', 'baslik': 'Veriye Dayalı Yönetim Modeli (VDYM)',
             'kategori': 'Yaşam ve toplum', 'donem': '2021–2022', 'tarih': max(x['mod'] for x in veri), 'kurum': 'İstanbul Büyükşehir Belediyesi',
             'duzey': 'İstanbul, 39 ilçe', 'bulten': 'https://data.ibb.gov.tr/dataset?q=veriye+dayal%C4%B1+y%C3%B6netim+modeli',
             'bag_ad': 'İBB Açık Veri Portalı', 'lisans': 'İBB Açık Veri Lisansı (CC BY 4.0 uyumlu)',
             'not': '50.000 haneyle yüz yüze anket; saha çalışması 29.11.2021 – 07.03.2022. Oranlar, her ilçede ilgili soruya verilen '
                    'yanıtların dağılımıdır; birden fazla seçenek işaretlenebilen sorularda yanıt sayısı üzerinden hesaplanmıştır. '
                    'Kamu sektörü bilgilerini içerir, İBB Açık Veri Lisansı kapsamında kullanılmıştır.',
             'tablolar': tablolar}]


if __name__ == '__main__':
    veri = json.load(open(sys.argv[1], encoding='utf-8'))
    sonuc = donustur(veri)
    CIKTI.write_text(json.dumps(sonuc, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(CIKTI, len(sonuc[0]['tablolar']), 'tablo')
