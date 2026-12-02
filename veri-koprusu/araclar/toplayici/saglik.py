# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Sağlık Bakanlığı — Sağlık İstatistikleri Yıllığı (SBSGM), il tabloları.

Kaynak: https://sbsgm.saglik.gov.tr/TR-93566/saglik-istatistikleri-yilligi.html → yıl sayfaları → yıllık PDF.
Yıllıkta her bölümün sonunda "İllere Göre Bazı Sağlık Göstergeleri" tablosu var (il satırları, Türkiye satırı):
  • Kurumlar ve altyapı: hastane, yatak, nitelikli yatak, yoğun bakım yatağı, aile hekimliği birimi
  • Hizmet kullanımı: birinci / ikinci-üçüncü basamak müracaat, diş hekimi müracaatı; yatan hasta, ameliyat, doluluk
  • İnsan kaynakları: uzman / pratisyen / asistan hekim, diş hekimi, eczacı, hemşire, ebe, diğer personel
  • Acil sağlık (112): istasyon, ambulans, asılsız ihbar oranı
PDF'te sütun başlıkları çok satırlı ve yıldan yıla birkaç sütun eklenip çıkıyor; bu yüzden tablolar başlıktan değil,
sütunlar arasındaki aritmetik ilişkiden tanınır (ör. uzman + pratisyen + asistan = toplam hekim; nitelikli yatak /
(yatak − yoğun bakım) = nitelikli yatak oranı). İlişkiyi sağlamayan satır alınmaz — sütun kayması sessizce geçemez.
Hastane sayısı, yatak sayısı ve toplam hekim TÜİK'ten zaten geldiği için tekrar alınmaz.
"""
import difflib
import html as _h
import re

from ortak import Paket, getir, iller, il_plaka, norm, turkiye_mi

LISTE = 'https://sbsgm.saglik.gov.tr/TR-93566/saglik-istatistikleri-yilligi.html'
KOK = 'https://sbsgm.saglik.gov.tr'
SAYI = re.compile(r'^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$')


def yil_sayfalari(html):
    """{yıl: yıl sayfası adresi}"""
    out = {}
    for m in re.finditer(r'href="([^"]*yilligi-(20\d\d)\.html)"', html, re.I):
        u = _h.unescape(m.group(1))
        out.setdefault(int(m.group(2)), u if u.startswith('http') else KOK + u)
    return out


def pdf_bul(html):
    for m in re.finditer(r'href="([^"]+\.pdf)"', html, re.I):
        u = _h.unescape(m.group(1))
        if 'dosyamerkez' in u or u.startswith('/'):
            return u if u.startswith('http') else KOK + u
    return None


def sayi_oku(t):
    t = t.strip()
    if t in ('-', '–', '—', '..', ''):
        return None
    if not SAYI.match(t):
        raise ValueError(t)
    return float(t.replace('.', '').replace(',', '.'))


_ADLAR = None


def il_bul(ad):
    """Yazı tipi eşlemesi bozuk PDF'lerde (ör. 'ı' yerine 'š') il adını en yakın eşleşmeyle bulur."""
    global _ADLAR
    temiz = re.sub(r'[\d*¹²³()]+', '', ad).strip()
    pl = il_plaka(temiz)
    if pl:
        return pl
    if _ADLAR is None:
        by, _ = iller()
        _ADLAR = {norm(v['ad']): k for k, v in by.items()}
    n = norm(temiz)
    if len(n) < 3:
        return None
    m = difflib.get_close_matches(n, list(_ADLAR), n=1, cutoff=0.75)
    return _ADLAR[m[0]] if m else None


def satir_ayir(metin_satiri):
    """'Adana | 32 | 7.203 | 31,6' ya da boşlukla ayrılmış satır → (ad, [değerler]) / None."""
    parca = [p for p in re.split(r'\s*\|\s*|\s{2,}|\s(?=-?\d)', metin_satiri.strip()) if p]
    if len(parca) < 4:
        return None
    ad, deg = parca[0], parca[1:]
    if not re.search(r'[A-Za-zÇĞİÖŞÜçğıöşüš]', ad):
        return None
    try:
        return ad, [sayi_oku(x) for x in deg]
    except ValueError:
        return None


def pdf_satirlari(icerik):
    """PDF → sayfa sayfa satır metinleri; yalnızca il tablosu olabilecek sayfalar (≥20 il adıyla başlayan satır).
    Karakter kutularından satır kurulur: aynı yükseklikteki karakterler bir satır, geniş boşluk sütun ayırır."""
    import pypdfium2 as pdfium
    by, _ = iller()
    adlar = re.compile(r'(?m)^\s*(' + '|'.join(sorted({re.escape(v['ad'][:4]) for v in by.values()}, key=len, reverse=True)) + r')')
    doc = pdfium.PdfDocument(icerik)
    out = []
    try:
        for i in range(len(doc)):
            sayfa = doc[i]
            tp = sayfa.get_textpage()
            if len(adlar.findall(tp.get_text_range())) >= 20:
                kar = []
                for k in range(tp.count_chars()):
                    c = tp.get_text_range(k, 1)
                    if not c or c in '\r\n':
                        continue
                    x0, y0, x1, y1 = tp.get_charbox(k, loose=True)
                    kar.append((x0, y0, x1, y1, c))
                out.append(satirla(kar))
            tp.close()
            sayfa.close()
    finally:
        doc.close()
    return out


def satirla(kar):
    """[(x0, y0, x1, y1, harf)] → ['Adana | 32 | 7.203', …] (üstten alta)."""
    kar = [k for k in kar if k[4].strip()]
    kar.sort(key=lambda k: (-(k[1] + k[3]) / 2, k[0]))
    satirlar = []
    for k in kar:
        yc, h = (k[1] + k[3]) / 2, max(k[3] - k[1], 1)
        s = satirlar[-1] if satirlar else None
        if s and abs(s['y'] - yc) <= max(s['h'], h) * 0.45:
            s['k'].append(k)
        else:
            satirlar.append({'y': yc, 'h': h, 'k': [k]})
    metin = []
    for s in satirlar:
        ks = sorted(s['k'], key=lambda k: k[0])
        parca, onceki = '', None
        for k in ks:
            if onceki is not None:
                bosluk = k[0] - onceki[2]
                if bosluk > s['h'] * 0.9:
                    parca += ' | '
                elif bosluk > s['h'] * 0.2:
                    parca += ' '
            parca += k[4]
            onceki = k
        metin.append(parca)
    return metin


def yakin(a, b, oran):
    return a is not None and b is not None and b != 0 and abs(a - b) <= abs(b) * oran


# (ad, uygun mu?(değerler), {alan: sütun})
def _kurum(v):
    return (len(v) >= 7 and None not in v[1:6] and v[1] - v[4] > 0 and v[3] > 0
            and abs(v[3] / (v[1] - v[4]) * 100 - v[5]) <= 0.6)


def _ahb_acil(v):   # eski yıllar: AHB + 112 tek tabloda (6 sütun)
    return (len(v) == 6 and None not in v and min(v) > 0
            and yakin(v[2] * v[3], v[0] * v[1], 0.06) and yakin(v[4] * v[5], v[0] * v[1], 0.06))


def _acil(v):
    return (len(v) in (4, 5) and None not in v[:4] and min(v[:4]) > 0 and v[1] > 1000 and v[3] > 1000
            and yakin(v[2] * v[3], v[0] * v[1], 0.06) and (len(v) == 4 or v[4] is None or 0 <= v[4] <= 100))


def _kullanim(v):
    return (len(v) == 5 and None not in v and min(v) > 0 and v[2] < 100 and v[4] < 20
            and yakin((v[0] + v[1]) / v[2], v[3] / v[4], 0.12))


def _yatis(v):
    # yatılan gün > yatan hasta ve ortalama kalış ≥ 1 gün: yüzde tablolarındaki benzer satırlar elenir
    return (len(v) >= 7 and None not in (v[0], v[1], v[3], v[4]) and v[0] >= 100 and v[1] > v[0] and 0 < v[3] <= 100
            and 1 <= v[4] <= 30 and abs(v[1] / v[0] - v[4]) <= max(0.06, v[4] * 0.02))


def _yatis_bosluklu(v):
    """Eski yıllıklarda bazı illerin ameliyat hücresi boş: değer kayar. Kalış günü bir sola kaymışsa boşluğu geri koyar."""
    if (len(v) >= 6 and None not in v[:4] and v[0] >= 100 and v[1] > v[0] and 0 < v[2] <= 100 and 1 <= v[3] <= 30
            and abs(v[1] / v[0] - v[3]) <= max(0.06, v[3] * 0.02)):
        return v[:2] + [None] + v[2:]
    return None


def _personel(v):
    return len(v) == 9 and None not in v[:4] and abs(v[0] + v[1] + v[2] - v[3]) <= 1 and v[3] > 0


TABLOLAR = [
    ('kurum', _kurum, {'nitelikli_yatak': 3, 'yogun_bakim': 4, 'nitelikli_oran': 5, 'yb_10bin': 6, 'ahb': 7, 'ahb_nufus': 8}),
    ('ahb_acil', _ahb_acil, {'ahb': 0, 'ahb_nufus': 1, 'istasyon': 2, 'istasyon_nufus': 3, 'ambulans': 4, 'ambulans_nufus': 5}),
    ('acil', _acil, {'istasyon': 0, 'istasyon_nufus': 1, 'ambulans': 2, 'ambulans_nufus': 3, 'asilsiz': 4}),
    ('kullanim', _kullanim, {'mur_birinci': 0, 'mur_ikinci': 1, 'mur_kisi': 2, 'dis_mur': 3, 'dis_mur_kisi': 4}),
    ('yatis', _yatis, {'yatan': 0, 'yatilan_gun': 1, 'ameliyat': 2, 'doluluk': 3, 'kalis': 4, 'devir_hizi': 5, 'devir_araligi': 6}),
    ('personel', _personel, {'uzman': 0, 'pratisyen': 1, 'asistan': 2, 'dis_hekimi': 4, 'eczaci': 5, 'hemsire': 6, 'ebe': 7, 'diger': 8}),
]


def tablolari_oku(sayfalar):
    """sayfa satırları → {alan: ({plaka: değer}, Türkiye değeri)}; tablolar sütun ilişkisinden tanınır.
    Döner: (alanlar, bilgi) — bilgi: {tablo: kaç il}."""
    tab = {t[0]: {} for t in TABLOLAR}
    for satirlar in sayfalar:
        for s in satirlar:
            r = satir_ayir(s)
            if not r:
                continue
            ad, v = r
            tr = turkiye_mi(ad)
            pl = None if tr else il_bul(ad)
            if not tr and not pl:
                continue
            for ad_t, uygun, _ in TABLOLAR:
                if uygun(v):
                    tab[ad_t].setdefault('tr' if tr else pl, v)
                    break
            else:
                d = _yatis_bosluklu(v)
                if d and _yatis(d):
                    tab['yatis'].setdefault('tr' if tr else pl, d)
    alanlar, bilgi = {}, {}
    for ad_t, _, sut in TABLOLAR:
        t = tab[ad_t]
        n = sum(1 for k in t if k != 'tr')
        bilgi[ad_t] = n
        if n < 75:
            continue
        for alan, c in sut.items():
            il = {pl: v[c] for pl, v in t.items() if pl != 'tr' and c < len(v) and v[c] is not None}
            if len(il) < 75 or alan in alanlar:
                continue
            trv = t.get('tr')
            alanlar[alan] = (il, trv[c] if trv and c < len(trv) else None)
    return alanlar, bilgi


G = 'Sağlık'
GOSTERGELER = [
    # alan, kod, ad, birim, toplanabilir, yön, alt tema, ondalık
    ('nitelikli_yatak', 'sb_nitelikli_yatak', 'Nitelikli yatak sayısı', 'Yatak', True, 'yuksek', 'Sağlık altyapısı', 0),
    ('nitelikli_oran', 'sb_nitelikli_yatak_oran', 'Nitelikli yatak oranı (yoğun bakım hariç yataklar içinde)', '%', False, 'yuksek', 'Sağlık altyapısı', 1),
    ('yogun_bakim', 'sb_yogun_bakim_yatak', 'Yoğun bakım yatağı sayısı', 'Yatak', True, 'yuksek', 'Sağlık altyapısı', 0),
    ('yb_10bin', 'sb_yogun_bakim_10bin', '10 bin kişiye yoğun bakım yatağı', 'Yatak', False, 'yuksek', 'Sağlık altyapısı', 1),
    ('ahb', 'sb_ahb', 'Aile hekimliği birimi sayısı', 'Birim', True, 'yuksek', 'Birinci basamak', 0),
    ('ahb_nufus', 'sb_ahb_nufus', 'Aile hekimliği birimi başına nüfus', 'Kişi', False, 'dusuk', 'Birinci basamak', 0),
    ('mur_birinci', 'sb_mur_birinci', 'Birinci basamak müracaat sayısı', 'Müracaat', True, 'notr', 'Hizmet kullanımı', 0),
    ('mur_ikinci', 'sb_mur_ikinci_ucuncu', 'İkinci ve üçüncü basamak müracaat sayısı', 'Müracaat', True, 'notr', 'Hizmet kullanımı', 0),
    ('mur_kisi', 'sb_mur_kisi', 'Kişi başı hekime müracaat', 'Müracaat', False, 'notr', 'Hizmet kullanımı', 1),
    ('dis_mur', 'sb_dis_mur', 'Diş hekimine müracaat sayısı', 'Müracaat', True, 'notr', 'Hizmet kullanımı', 0),
    ('dis_mur_kisi', 'sb_dis_mur_kisi', 'Kişi başı diş hekimine müracaat', 'Müracaat', False, 'notr', 'Hizmet kullanımı', 2),
    ('yatan', 'sb_yatan_hasta', 'Hastanelerde yatan hasta sayısı', 'Hasta', True, 'notr', 'Hizmet kullanımı', 0),
    ('yatilan_gun', 'sb_yatilan_gun', 'Hastanelerde yatılan gün sayısı', 'Gün', True, 'notr', 'Hizmet kullanımı', 0),
    ('ameliyat', 'sb_ameliyat', 'Ameliyat sayısı', 'Ameliyat', True, 'notr', 'Hizmet kullanımı', 0),
    ('doluluk', 'sb_yatak_doluluk', 'Hastanelerde yatak doluluk oranı', '%', False, 'notr', 'Hizmet kullanımı', 1),
    ('kalis', 'sb_ortalama_kalis', 'Hastanede ortalama kalış süresi', 'Gün', False, 'notr', 'Hizmet kullanımı', 1),
    ('devir_hizi', 'sb_yatak_devir_hizi', 'Yatak devir hızı', 'Hasta', False, 'notr', 'Hizmet kullanımı', 1),
    ('devir_araligi', 'sb_yatak_devir_araligi', 'Yatak devir aralığı', 'Gün', False, 'notr', 'Hizmet kullanımı', 1),
    ('uzman', 'sb_uzman_hekim', 'Uzman hekim sayısı', 'Kişi', True, 'yuksek', 'Sağlık personeli', 0),
    ('pratisyen', 'sb_pratisyen_hekim', 'Pratisyen hekim sayısı', 'Kişi', True, 'yuksek', 'Sağlık personeli', 0),
    ('asistan', 'sb_asistan_hekim', 'Asistan hekim sayısı', 'Kişi', True, 'notr', 'Sağlık personeli', 0),
    ('dis_hekimi', 'sb_dis_hekimi', 'Diş hekimi sayısı', 'Kişi', True, 'yuksek', 'Sağlık personeli', 0),
    ('eczaci', 'sb_eczaci', 'Eczacı sayısı', 'Kişi', True, 'yuksek', 'Sağlık personeli', 0),
    ('hemsire', 'sb_hemsire', 'Hemşire sayısı', 'Kişi', True, 'yuksek', 'Sağlık personeli', 0),
    ('ebe', 'sb_ebe', 'Ebe sayısı', 'Kişi', True, 'yuksek', 'Sağlık personeli', 0),
    ('diger', 'sb_diger_personel', 'Diğer sağlık personeli sayısı', 'Kişi', True, 'notr', 'Sağlık personeli', 0),
    ('istasyon', 'sb_112_istasyon', '112 acil yardım istasyonu sayısı', 'İstasyon', True, 'yuksek', 'Acil sağlık', 0),
    ('istasyon_nufus', 'sb_112_istasyon_nufus', '112 istasyonu başına nüfus', 'Kişi', False, 'dusuk', 'Acil sağlık', 0),
    ('ambulans', 'sb_112_ambulans', '112 acil yardım ambulansı sayısı', 'Ambulans', True, 'yuksek', 'Acil sağlık', 0),
    ('ambulans_nufus', 'sb_112_ambulans_nufus', '112 ambulansı başına nüfus', 'Kişi', False, 'dusuk', 'Acil sağlık', 0),
    ('asilsiz', 'sb_112_asilsiz_ihbar', '112 asılsız ihbar oranı', '%', False, 'dusuk', 'Acil sağlık', 1),
]
ACIKLAMA = {
    'sb_nitelikli_yatak_oran': 'Nitelikli yatak / (toplam yatak − yoğun bakım yatağı). Tüm sektörler.',
    'sb_ahb_nufus': 'Aile hekimliği birimi başına düşen nüfus; düşük değer, birim başına daha az kişi düştüğünü gösterir.',
    'sb_mur_kisi': 'Tüm basamaklarda hekime yapılan müracaatların nüfusa oranı.',
    'sb_asistan_hekim': 'Uzmanlık eğitimindeki hekimler; eğitim hastanesi olan illerde yoğunlaşır.',
    'sb_112_istasyon_nufus': 'İstasyon başına düşen nüfus; düşük değer, birim başına daha az kişi düştüğünü gösterir.',
    'sb_112_ambulans_nufus': 'Ambulans başına düşen nüfus; düşük değer, birim başına daha az kişi düştüğünü gösterir.',
}


def topla(katalog, s, klasor=None):
    p = Paket('saglik', 'Sağlık Bakanlığı Sağlık İstatistikleri Yıllığı', LISTE, 'sb_')
    r = getir(s, LISTE, timeout=60)
    if r.status_code != 200:
        raise RuntimeError(f'Sağlık İstatistikleri Yıllığı sayfası alınamadı (HTTP {r.status_code})')
    yillar = yil_sayfalari(r.text)
    if not yillar:
        raise RuntimeError('Yıllık sayfasında yıl bağlantısı bulunamadı.')
    veri = {}   # alan → {yıl: ({pl: v}, tr)}
    for y in sorted(yillar):
        try:
            ys = getir(s, yillar[y], timeout=60)
            u = pdf_bul(ys.text)
            if not u:
                p.mesaj(f'{y}: yıllık PDF bağlantısı bulunamadı.', hata=True)
                continue
            f = getir(s, u, timeout=300)
            alanlar, bilgi = tablolari_oku(pdf_satirlari(f.content))
        except Exception as e:   # bir yılın sorunu diğer yılları durdurmaz
            p.mesaj(f'{y}: okunamadı ({str(e)[:120]})', hata=True)
            continue
        p.mesaj(f'{y}: ' + ', '.join(f'{k} {n} il' for k, n in bilgi.items()))
        for alan, deg in alanlar.items():
            veri.setdefault(alan, {})[y] = deg
    for alan, kod, ad, birim, topl, yon, alt, ond in GOSTERGELER:
        if alan not in veri:
            continue
        il_yil = {y: d[0] for y, d in veri[alan].items()}
        tr_yil = {y: d[1] for y, d in veri[alan].items() if d[1] is not None}
        g = {'kod': kod, 'ad': ad, 'kategori': G, 'alttema': alt, 'birim': birim, 'ondalik': ond, 'toplanabilir': topl,
             'tur_kesin': True, 'yon': yon, 'kaynak': 'Sağlık Bakanlığı',
             'aciklama': ('Sağlık İstatistikleri Yıllığı, "İllere Göre Bazı Sağlık Göstergeleri" tablosu. ' + ACIKLAMA.get(kod, '')).strip()}
        p.il_gosterge(g, il_yil, tr_yil, en_az_il=75)
    if not p.d['gostergeler']:
        raise RuntimeError('Yıllıklarda il tablosu okunamadı.')
    return p.yaz(klasor) if klasor else p.yaz()
