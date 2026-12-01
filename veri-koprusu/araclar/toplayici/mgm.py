# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Meteoroloji Genel Müdürlüğü — il merkezlerinin uzun yıllar iklim istatistikleri.

Kaynak: https://www.mgm.gov.tr/veridegerlendirme/il-ve-ilceler-istatistik.aspx?k=A&m=<İL>
Her il sayfasında aylık ortalama sıcaklık, en yüksek/en düşük ortalamalar, güneşlenme, yağışlı gün ve yağış toplamı
ile ölçüm dönemindeki rekorlar yer alır. Değerler uzun yıllar ortalamasıdır; yıl olarak ölçüm döneminin son yılı yazılır.
"""
import html as _h
import re
import time

from ortak import Paket, getir, il_plaka, norm, sayi

TABAN = 'https://www.mgm.gov.tr/veridegerlendirme/il-ve-ilceler-istatistik.aspx'
KAYNAK = 'Meteoroloji Genel Müdürlüğü'


def il_kodlari(s):
    t = getir(s, TABAN + '?k=A&m=ANKARA', timeout=60).text
    out = {}
    for kod, ad in re.findall(r'href="\?k=A&(?:amp;)?m=([A-Z0-9_]+)">([^<]+)</a>', t):
        pl = il_plaka(_h.unescape(ad))
        if pl:
            out[pl] = kod
    return out


def sayfa_oku(t):
    """{satır_adı(norm): [12 aylık değer]}, ölçüm dönemi son yılı, rekorlar"""
    t = _h.unescape(t)
    tablolar = re.findall(r'(?s)<table.*?</table>', t)
    if not tablolar:
        return None
    out = {}
    for tb in tablolar[:2]:
        for tr in re.findall(r'(?s)<tr.*?</tr>', tb):
            hucre = [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', c)).strip() for c in re.findall(r'(?s)<t[hd][^>]*>(.*?)</t[hd]>', tr)]
            if len(hucre) >= 13 and hucre[0]:
                v = [sayi(x) for x in hucre[1:13]]
                if sum(1 for x in v if x is not None) >= 10:
                    out[norm(hucre[0])] = v
    m = re.findall(r'Ölçüm Periyodu\s*\(\s*(\d{4})\s*-\s*(\d{4})\s*\)', t)
    yil = int(m[0][1]) if m else None
    return out, yil


def satir(d, desen):
    return next((v for k, v in d.items() if re.search(desen, k)), None)


def topla(katalog, s, klasor=None):
    p = Paket('mgm', 'MGM İl İklim İstatistikleri', TABAN, 'mgm_')
    kod = il_kodlari(s)
    p.mesaj(f'{len(kod)} il bağlantısı bulundu.')
    olc = {}
    yillar = []
    for pl, k in sorted(kod.items()):
        try:
            r = sayfa_oku(getir(s, f'{TABAN}?k=A&m={k}', timeout=60).text)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{k}: alınamadı ({str(e)[:60]})', True)
            continue
        if not r or not r[0]:
            p.mesaj(f'{k}: tablo okunamadı', True)
            continue
        d, y = r
        yillar.append(y)
        ort = lambda v: sum(x for x in v if x is not None) / max(1, sum(1 for x in v if x is not None)) if v else None  # noqa: E731
        top = lambda v: sum(x for x in v if x is not None) if v else None  # noqa: E731
        ts, tmax, tmin = satir(d, r'^ortalama sicaklik'), satir(d, r'^ortalama en yuksek'), satir(d, r'^ortalama en dusuk')
        gun, yg, yag = satir(d, r'gunes'), satir(d, r'yagisli gun'), satir(d, r'toplam yagis')
        rmax, rmin = satir(d, r'^en yuksek sicaklik'), satir(d, r'^en dusuk sicaklik')
        olc[pl] = {
            'ort_sicaklik': ort(ts), 'yaz_max': tmax[6] if tmax else None, 'kis_min': tmin[0] if tmin else None,
            'gunes': ort(gun), 'yagisli_gun': top(yg), 'yagis': top(yag),
            'rekor_max': max(x for x in rmax if x is not None) if rmax else None,
            'rekor_min': min(x for x in rmin if x is not None) if rmin else None,
        }
        time.sleep(0.4)
    y = max(set(yillar), key=yillar.count) if yillar else 2025
    TANIM = [
        ('ort_sicaklik', 'Yıllık ortalama sıcaklık', '°C', 1, 'notr', 'Uzun yıllar aylık ortalama sıcaklıklarının ortalaması (il merkezi istasyonu).'),
        ('yaz_max', 'Temmuz ortalama en yüksek sıcaklık', '°C', 1, 'notr', 'Temmuz ayı günlük en yüksek sıcaklıklarının uzun yıllar ortalaması.'),
        ('kis_min', 'Ocak ortalama en düşük sıcaklık', '°C', 1, 'notr', 'Ocak ayı günlük en düşük sıcaklıklarının uzun yıllar ortalaması.'),
        ('yagis', 'Yıllık toplam yağış', 'mm', 0, 'notr', 'Aylık toplam yağış ortalamalarının toplamı (uzun yıllar).'),
        ('yagisli_gun', 'Yıllık yağışlı gün sayısı', 'Gün', 0, 'notr', 'Aylık ortalama yağışlı gün sayılarının toplamı.'),
        ('gunes', 'Günlük ortalama güneşlenme süresi', 'Saat', 1, 'notr', 'Aylık ortalama günlük güneşlenme sürelerinin ortalaması.'),
        ('rekor_max', 'Ölçülen en yüksek sıcaklık', '°C', 1, 'notr', 'Ölçüm döneminde il merkezinde ölçülen en yüksek sıcaklık.'),
        ('rekor_min', 'Ölçülen en düşük sıcaklık', '°C', 1, 'notr', 'Ölçüm döneminde il merkezinde ölçülen en düşük sıcaklık.'),
    ]
    for k, ad, birim, od, yon, ac in TANIM:
        p.il_gosterge({'kod': 'mgm_' + k, 'ad': ad, 'kategori': 'Çevre', 'alttema': 'İklim', 'birim': birim, 'ondalik': od, 'yon': yon,
                       'kaynak': KAYNAK, 'toplanabilir': False, 'aciklama': ac + f' Ölçüm dönemi sonu: {y}.'},
                      {y: {pl: v[k] for pl, v in olc.items() if v.get(k) is not None}})
    return p.yaz(klasor) if klasor else p.yaz()
