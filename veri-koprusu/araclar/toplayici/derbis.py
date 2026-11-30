"""İçişleri Bakanlığı Sivil Toplumla İlişkiler Genel Müdürlüğü — DERBİS dernek istatistikleri (il ve ilçe).

Kaynak: https://derbis.dernekler.gov.tr/default/anonymous/... sayfalarının kullandığı herkese açık uç nokta
  POST /dernek/api/EdrKurum/GetIstatistikAnonymous  {pageType, seciliIl, seciliIlce, yil, yilBaslangic, yilBitis}
  pageType: 1 il faal dernek sayısı · 3 kamu yararına çalışan dernek · 6 yıllara göre faal dernek
            9 nevi (faaliyet alanı) bazında güncel dernek ve üye sayısı · 10 yıllara göre fesih
  İl/ilçe kimlikleri: POST /dernek/api/SisCityInfo/GetAllCache (groupIndex 1 il, 2 ilçe; ilçede fk = il)
Sayılar dernek, dernek şubesi, federasyon, konfederasyon, birlik ve birlik şubelerini kapsar.
Son yıl (içinde bulunulan yıl) toplama günündeki durumu gösterir.
"""
import datetime as _dt
import time

from ortak import Paket, Ulasilamiyor, getir, ilce_bul, norm

TABAN = 'https://derbis.dernekler.gov.tr'
UC = TABAN + '/dernek/api/EdrKurum/GetIstatistikAnonymous'
LO = {'filter': {'sort': [], 'group': [], 'filter': [], 'totalSummary': [], 'groupSummary': [], 'select': [], 'preSelect': [], 'primaryKey': []}}
BAS = {'Content-Type': 'application/json', 'Accept': 'application/json', 'api-version': 'v1',
       'Origin': TABAN, 'Referer': TABAN + '/default/anonymous/illere-gore-faal-kurulus-sayi-anonim'}
KAYNAK = 'İçişleri Bakanlığı (DERBİS)'
IL_ILK = 2005
ILCE_ILK = 2010

# Faaliyet alanı (nevi) → kısa ad. Bilinmeyen nevi adı olduğu gibi (baş harfi büyük) kullanılır.
NEVI_KISA = [
    ('mesleki', 'Mesleki ve dayanışma'), ('dini', 'Dini hizmetler'), ('spor', 'Spor'),
    ('insani yardim', 'İnsani yardım'), ('kultur', 'Kültür, sanat ve turizm'), ('egitim', 'Eğitim, araştırma'),
    ('toplumsal deger', 'Toplumsal değerleri yaşatma'), ('bireysel', 'Bireysel öğreti ve toplumsal gelişim'),
    ('genclik', 'Gençlik'), ('dis turk', 'Dış Türklerle dayanışma'),
    ('cevre', 'Çevre, doğal hayat ve hayvan koruma'), ('saglik', 'Sağlık'), ('engelli', 'Engelli'),
    ('yasli', 'Yaşlı ve çocuklara yönelik'), ('cocuk dernek', 'Çocuk'), ('dusunce', 'Düşünce temelli'), ('hak', 'Hak ve savunuculuk'),
    ('kamu kurum', 'Kamu kurum ve personelini destekleme'), ('gida', 'Gıda, tarım ve hayvancılık'), ('tarim', 'Gıda, tarım ve hayvancılık'),
    ('imar', 'İmar, şehircilik ve kalkındırma'), ('uluslar', 'Uluslararası teşekküller ve işbirliği'),
    ('sehit', 'Şehit yakını ve gazi'), ('gazi', 'Şehit yakını ve gazi'), ('ihtiyac', 'İhtiyaç (konut vb.)'), ('diger', 'Diğer'),
]


# DERBİS'te eski/bitişik yazılan ilçe adları → site adı
ILCE_ESKI = {'eyup': 'Eyüpsultan', 'ondokuzmayis': '19 Mayıs', 'kocaelimerkez': 'İzmit'}
BUYUKSEHIR = {1, 6, 7, 9, 10, 16, 20, 21, 25, 26, 27, 31, 33, 34, 35, 38, 41, 42, 44, 45, 46, 47, 48, 52, 54, 55, 59, 61, 63, 65}


def ilce_kodu(pl, ad):
    """Site ilçe kodu; büyükşehirlerin 2014 öncesi 'XMERKEZ' kayıtları ve kapanan ilçeler için None, ikinci değer 'eski'."""
    n = norm(ad).replace(' ', '')
    if n in ILCE_ESKI:
        return ilce_bul(pl, ILCE_ESKI[n]), False
    if n.endswith('merkez'):
        if pl in BUYUKSEHIR:
            return None, True
        return ilce_bul(pl, 'Merkez'), False
    if n == 'eminonu':
        return None, True
    return ilce_bul(pl, ad), False


def nevi_kisa(ad):
    n = norm(ad)
    for anah, kisa in NEVI_KISA:
        if anah in n:
            return kisa
    s = ' '.join(str(ad or '').split()).lower()
    return s[:1].upper() + s[1:]


def sorgu(s, govde, deneme=3):
    b = dict({'loadOptions': LO, 'yil': _dt.date.today().year}, **govde)
    son = None
    for i in range(deneme):
        try:
            r = getir(s, UC, method='POST', json=b, headers=BAS, timeout=60)
            if r.status_code == 200:
                j = r.json()
                return ((j or {}).get('loadResult') or {}).get('data') or []
            son = Exception(f'HTTP {r.status_code}')
        except Ulasilamiyor:
            raise
        except Exception as e:  # noqa: BLE001
            son = e
        time.sleep(1.5 * (i + 1))
    raise son


def yerler(s):
    r = getir(s, TABAN + '/dernek/api/SisCityInfo/GetAllCache', method='POST', json={}, headers=BAS, timeout=120)
    a = r.json().get('sisCityInfoItemDtos') or []
    il = {x['id']: str(x.get('il') or '').strip() for x in a if x.get('groupIndex') == 1}
    ilce = [{'id': x['id'], 'plaka': x.get('fk'), 'ad': str(x.get('ilce') or '').strip()} for x in a if x.get('groupIndex') == 2]
    return il, ilce


def topla(katalog, s, klasor=None):
    p = Paket('derbis', 'DERBİS Dernek İstatistikleri', TABAN + '/default/anonymous/illere-gore-faal-kurulus-sayi-anonim', 'drn_')
    yil = _dt.date.today().year
    il_ad, ilceler = yerler(s)
    p.mesaj(f'DERBİS: {len(il_ad)} il, {len(ilceler)} ilçe kaydı.')

    # ------------------------------------------------ il
    faal, fesih, kycd = {}, {}, {}
    nevi_il, uye_il = {}, {}
    for x in sorgu(s, {'pageType': 3}):
        if x.get('ilId') and 1 <= x['ilId'] <= 81:
            kycd[x['ilId']] = x.get('sayi') or 0
    for pl in range(1, 82):
        for x in sorgu(s, {'pageType': 6, 'seciliIl': pl, 'yilBaslangic': IL_ILK, 'yilBitis': yil}):
            faal.setdefault(x['sira'], {})[pl] = x['sayi']
        for x in sorgu(s, {'pageType': 10, 'seciliIl': pl, 'yilBaslangic': IL_ILK, 'yilBitis': yil}):
            fesih.setdefault(x['sira'], {})[pl] = x['sayi']
        uye = 0
        for x in sorgu(s, {'pageType': 9, 'seciliIl': pl}):
            k = nevi_kisa(x.get('nevi'))
            nevi_il.setdefault(k, {})[pl] = nevi_il.get(k, {}).get(pl, 0) + (x.get('sayi') or 0)
            uye += x.get('uyeSayi') or 0
        uye_il[pl] = uye
        if pl % 10 == 0 or pl == 81:
            print(f'  il {pl}/81', flush=True)
        time.sleep(0.2)
    tr = lambda d: {y: sum(v.values()) for y, v in d.items()}  # noqa: E731
    p.il_gosterge({'kod': 'drn_faal', 'ad': 'Faal dernek sayısı', 'kategori': 'Sivil toplum', 'alttema': 'Dernekler', 'birim': 'Adet',
                   'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0, 'yon': 'yuksek',
                   'aciklama': 'Yıl sonu itibarıyla faal dernek, şube, federasyon, konfederasyon ve birlik sayısı (içinde bulunulan yıl: toplama günü).'},
                  faal, tr(faal))
    p.il_gosterge({'kod': 'drn_fesih', 'ad': 'Feshedilen dernek sayısı', 'kategori': 'Sivil toplum', 'alttema': 'Dernekler', 'birim': 'Adet',
                   'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0, 'yon': 'notr', 'aciklama': 'Yıl içinde fesih kaydı düşülen dernek sayısı.'},
                  fesih, tr(fesih))
    g_uye = {yil: uye_il}
    p.il_gosterge({'kod': 'drn_uye', 'ad': 'Dernek üye sayısı', 'kategori': 'Sivil toplum', 'alttema': 'Dernekler', 'birim': 'Kişi',
                   'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0, 'yon': 'yuksek',
                   'aciklama': 'Faal derneklerin beyanname ve kayıtlara göre güncel toplam üye sayısı (bir kişi birden çok derneğe üye olabilir).'},
                  g_uye, tr(g_uye))
    g_k = {yil: {pl: kycd.get(pl, 0) for pl in range(1, 82)}}
    p.il_gosterge({'kod': 'drn_kamu_yararina', 'ad': 'Kamu yararına çalışan dernek sayısı', 'kategori': 'Sivil toplum', 'alttema': 'Dernekler',
                   'birim': 'Adet', 'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0, 'yon': 'yuksek', 'eksik_sifir': True,
                   'aciklama': 'Cumhurbaşkanı kararıyla kamu yararına çalışan dernek statüsü verilmiş faal dernekler (güncel).'},
                  g_k, tr(g_k))
    nevi_kod = {}
    for k in sorted(nevi_il, key=lambda k: -sum(nevi_il[k].values())):
        kod = p.kod('fa', k)
        nevi_kod[k] = kod
        d = {yil: {pl: nevi_il[k].get(pl, 0) for pl in range(1, 82)}}
        p.il_gosterge({'kod': kod, 'ad': f'Dernek sayısı – {k}', 'grup': 'Faaliyet alanına göre dernek sayısı', 'kategori': 'Sivil toplum',
                       'alttema': 'Faaliyet alanları', 'birim': 'Adet', 'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0, 'yon': 'notr',
                       'eksik_sifir': True, 'aciklama': f'{k} alanında faaliyet gösteren faal dernek sayısı (güncel).'}, d, tr(d))

    # ------------------------------------------------ ilçe
    i_faal, i_uye, i_nevi = {}, {}, {}
    esl, eslesmeyen = 0, []
    for sira, x in enumerate(ilceler, 1):
        if sira % 100 == 0:
            print(f'  ilçe {sira}/{len(ilceler)}', flush=True)
        pl = x['plaka']
        if not pl or not 1 <= pl <= 81:
            continue
        a = sorgu(s, {'pageType': 6, 'seciliIl': pl, 'seciliIlce': x['id'], 'yilBaslangic': ILCE_ILK, 'yilBitis': yil})
        if not any(z.get('sayi') for z in a):
            continue  # kapanmış/eski ilçe kaydı
        kod, eski = ilce_kodu(pl, x['ad'])
        if not kod:
            if eski:
                continue  # büyükşehir öncesi merkez ilçe kaydı (birkaç dernek); ilçe düzeyine alınmaz
            eslesmeyen.append(f"{il_ad.get(pl, pl)}/{x['ad']}")
            continue
        esl += 1
        for z in a:
            i_faal.setdefault(z['sira'], {})[kod] = i_faal.get(z['sira'], {}).get(kod, 0) + z['sayi']
        uye = 0
        for z in sorgu(s, {'pageType': 9, 'seciliIl': pl, 'seciliIlce': x['id']}):
            k = nevi_kisa(z.get('nevi'))
            i_nevi.setdefault(k, {})[kod] = i_nevi.get(k, {}).get(kod, 0) + (z.get('sayi') or 0)
            uye += z.get('uyeSayi') or 0
        i_uye[kod] = i_uye.get(kod, 0) + uye
        time.sleep(0.1)
    p.mesaj(f'İlçe eşleşmesi: {esl} ilçe' + (f'; eşleşmeyen {len(eslesmeyen)}: ' + ', '.join(eslesmeyen[:20]) if eslesmeyen else ''),
            hata=len(eslesmeyen) > 15)
    tum = [k for k in i_uye]
    p.ilce_gosterge({'kod': 'drn_faal', 'ad': 'Faal dernek sayısı', 'kategori': 'Sivil toplum', 'alttema': 'Dernekler', 'birim': 'Adet',
                     'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0, 'yon': 'yuksek'}, i_faal)
    p.ilce_gosterge({'kod': 'drn_uye', 'ad': 'Dernek üye sayısı', 'kategori': 'Sivil toplum', 'alttema': 'Dernekler', 'birim': 'Kişi',
                     'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0, 'yon': 'yuksek'}, {yil: i_uye})
    for k in sorted(i_nevi, key=lambda k: -sum(i_nevi[k].values())):
        kod = nevi_kod.get(k) or p.kod('fa', k)
        p.ilce_gosterge({'kod': kod, 'ad': f'Dernek sayısı – {k}', 'grup': 'Faaliyet alanına göre dernek sayısı', 'kategori': 'Sivil toplum',
                         'alttema': 'Faaliyet alanları', 'birim': 'Adet', 'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0, 'yon': 'notr'},
                        {yil: {kk: i_nevi[k].get(kk, 0) for kk in tum}})
    return p.yaz(klasor) if klasor else p.yaz()
