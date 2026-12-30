# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TÜİK MEDAS tarım verileri — hayvancılık, tarımsal alet ve makine, bitkisel üretim (il ve ilçe).

Gösterge kodları TÜİK Merkezi Dağıtım Sistemi'nden (biruni.tuik.gov.tr/medas) bir kez çıkarılıp
medas_katalog.json'a yazıldı. Değerler, aynı kodlarla çalışan TÜİK Coğrafi İstatistik Portalı'nın
veri isteğinden (cip.tuik.gov.tr/Home/GetMapData, düzey 3 = il, 4 = ilçe) alınır.

Paket:
  • göstergeler (il + ilçe, yıllara göre): hayvan sayıları, çiğ süt, arıcılık, kanatlılar; traktör ve
    biçerdöver toplamı; tarım alanı türleri; temel ürünlerin üretimi (çeşitler toplanarak: buğday, üzüm…)
  • ek dosyalar: tuik_medas_katalog.json ve il başına tuik_medas_tarim_<plaka>.json — son yılın bütün ürün,
    hayvan ve alet-makine dökümü (il ve ilçeleri); il/ilçe sayfası açılınca okunur.
"""
import json
import os

from ortak import Paket, Ulasilamiyor, getir, norm
from tuik_cip import TABAN, coz, ilce_eslemesi, stok_veri, veri

GRUP_AD = {'H': 'Hayvancılık', 'TR': 'Alet ve makine', 'BD': 'Alet ve makine', 'A': 'Alet ve makine', 'AL': 'Tarım alanı',
           'T': 'Tarla ürünleri', 'M': 'Meyve ve bahçe ürünleri', 'S': 'Sebzeler'}

# Çeşitleri toplanarak tek gösterge olan ürünler: ad -> (grup, katalog adları)
BIRLESIK = [
    ('Buğday', 'T', ['Durum buğdayı', 'Buğday (durum hariç)']), ('Arpa', 'T', ['Arpa (biralık)', 'Arpa (diğer)']),
    ('Mısır (dane)', 'T', ['Mısır (dane)']), ('Çeltik', 'T', ['Çeltik']), ('Yulaf', 'T', ['Yulaf']), ('Nohut', 'T', ['Nohut']),
    ('Mercimek', 'T', ['Mercimek (kırmızı)', 'Mercimek (yeşil)']), ('Kuru fasulye', 'T', ['Fasulye, kuru']),
    ('Ayçiçeği', 'T', ['Ayçiçeği (yağlık)', 'Ayçiçeği (çerezlik)']), ('Pamuk (kütlü)', 'T', ['Pamuk (kütlü)']),
    ('Şeker pancarı', 'T', ['Şeker pancarı']), ('Patates', 'T', ['Patates']), ('Tütün', 'T', ['Tütün']),
    ('Haşhaş tohumu', 'T', ['Haşhaş tohumu']), ('Kanola', 'T', ['Kanola (kolza)']), ('Yonca (yeşil ot)', 'T', ['Yonca (yeşil ot)']),
    ('Silajlık mısır', 'T', ['Mısır (silaj)']), ('Fiğ (yeşil ot)', 'T', ['Fiğ (yeşil ot)']),
    ('Üzüm', 'M', ['Sofralık üzüm (çekirdekli)', 'Sofralık üzüm (çekirdeksiz)', 'Şaraplık üzüm', 'Kurutmalık üzüm (çekirdekli)', 'Kurutmalık üzüm (çekirdeksiz)']),
    ('Elma', 'M', ['Elma (Golden)', 'Elma (Starking)', 'Elma (Amasya)', 'Elma (Granny Smith)', 'Elma (diğer)']),
    ('Portakal', 'M', ['Portakal (Washington)', 'Portakal (Yafa)', 'Portakal (diğer)']),
    ('Mandalina', 'M', ['Mandalina (Satsuma)', 'Mandalina (Klemantin)', 'Mandalina (King)', 'Mandalina (diğer)']),
    ('Zeytin', 'M', ['Zeytin (sofralık)', 'Zeytin (yağlık)']),
    ('Limon', 'M', ['Limon']), ('Kiraz', 'M', ['Kiraz']), ('Vişne', 'M', ['Vişne']), ('Kayısı', 'M', ['Kayısı']),
    ('Şeftali', 'M', ['Şeftali']), ('Armut', 'M', ['Armut']), ('Erik', 'M', ['Erik']), ('İncir', 'M', ['İncir']), ('Nar', 'M', ['Nar']),
    ('Çilek', 'M', ['Çilek']), ('Fındık', 'M', ['Fındık']), ('Ceviz', 'M', ['Ceviz']), ('Badem', 'M', ['Badem']),
    ('Antep fıstığı', 'M', ['Antep fıstığı']), ('Çay (yaş yaprak)', 'M', ['Çay (yaş yaprak)']),
    ('Domates', 'S', ['Domates (sofralık)', 'Domates (salçalık)']),
    ('Biber', 'S', ['Biber (salçalık, kapya)', 'Biber (dolmalık)', 'Biber (sivri)', 'Biber (çarliston)']),
    ('Hıyar', 'S', ['Hıyar (sofralık)', 'Hıyar (turşuluk)']), ('Karpuz', 'S', ['Karpuz']), ('Kavun', 'S', ['Kavun']),
    ('Patlıcan', 'S', ['Patlıcan']), ('Kuru soğan', 'S', ['Soğan (kuru)']), ('Kuru sarımsak', 'S', ['Sarımsak (kuru)']),
    ('Lahana', 'S', ['Lahana (beyaz)', 'Lahana (kırmızı)', 'Lahana (kara)', 'Brüksel lahanası']),
    ('Sakız kabağı', 'S', ['Kabak (sakız)']), ('Ispanak', 'S', ['Ispanak']), ('Havuç', 'S', ['Havuç']),
]


# TÜİK CİP toplayıcısının zaten aldığı kodlar: gösterge olarak yinelenmesin (ayrıntı dökümünde kalır)
CIP_DE_VAR = {'HYV-GK1696800-O32507'}

# MEDAS "Canlı hayvan sayısı (baş)" kırılımları (CPA 2008) ve "Hayvansal üretim" kalemleri.
# Toplam kodlar (Sığır sayısı vb.) CİP'te yalnızca il düzeyinde gelir; kırılım kodları ilçe düzeyinde de gelir.
# İl toplamları kırılımların toplamıyla birebir aynıdır (Afyonkarahisar sığır 2024 sonu: 378.009, 30/12/2026'da doğrulandı).
HAYVAN_KIRILIM = {  # gösterge no (GK...) -> CPA kodu
    1696706: '01.41.10.01.01', 1696707: '01.41.10.01.02', 1696709: '01.41.10.02.01', 1696710: '01.41.10.02.02',
    1696712: '01.41.10.03.01', 1696713: '01.41.10.03.02', 1696715: '01.41.10.04.01', 1696716: '01.41.10.04.02',
    1696718: '01.45.11.01.01', 1696719: '01.45.11.01.02', 1696720: '01.45.11.01.03', 1696721: '01.45.11.01.04', 1696722: '01.45.11.01.05',
    1696724: '01.45.11.02.01', 1696725: '01.45.11.02.02', 1696726: '01.45.11.02.03', 1696727: '01.45.11.02.04', 1696728: '01.45.11.02.05',
    1696730: '01.45.12.01.01', 1696731: '01.45.12.01.02', 1696732: '01.45.12.01.03', 1696733: '01.45.12.01.04', 1696734: '01.45.12.01.05',
    1696736: '01.45.12.02.01', 1696737: '01.45.12.02.02', 1696738: '01.45.12.02.03', 1696739: '01.45.12.02.04', 1696740: '01.45.12.02.05',
    1696745: '01.42.11.01.01', 1696746: '01.42.11.01.02', 1696747: '01.42.11.01.03', 1696748: '01.42.11.02.01', 1696749: '01.42.11.02.02',
    1696750: '01.42.11.02.03', 1696751: '01.42.11.03.01', 1696752: '01.42.11.03.02', 1696753: '01.42.11.03.03', 1696754: '01.42.11.04.01',
    1696755: '01.42.11.04.02', 1696756: '01.42.11.04.03', 1696757: '01.42.12.01.01', 1696758: '01.42.12.01.02', 1696759: '01.42.12.02.01',
    1696760: '01.42.12.02.02', 1696761: '01.42.12.03.01', 1696762: '01.42.12.03.02', 1696763: '01.42.12.04.01', 1696764: '01.42.12.04.02',
    1696765: '01.43.10.01.01', 1696766: '01.43.10.01.02', 1696767: '01.43.10.01.03', 1696768: '01.43.10.01.04', 1696769: '01.43.10.02.01',
    1696770: '01.43.10.02.02', 1696771: '01.43.10.03.01', 1696772: '01.43.10.03.02', 1696773: '01.44.10.00.01', 1696774: '01.44.10.00.02',
    1696775: '01.44.10.00.03', 1696784: '01.46.10.00.01', 1696785: '01.46.10.00.02',
}


def _cpa(*desenler):
    import re
    return [k for k, c in HAYVAN_KIRILIM.items() if any(re.match(d, c) for d in desenler)]


SIGIR = r'^01\.4(1\.10|2\.1[12])\.0[123]\.'
MANDA = r'^01\.4(1\.10|2\.1[12])\.04\.'
# (ad, kodlar, açıklama) — eski il göstergelerinin adları korunur, kodları değişmez
HAYVAN_GOSTERGE = [
    ('Büyükbaş hayvan sayısı', _cpa(SIGIR, MANDA), 'sığır ve manda toplamı'),
    ('Küçükbaş hayvan sayısı', _cpa(r'^01\.45\.1[12]\.'), 'koyun ve keçi toplamı'),
    ('Sığır sayısı', _cpa(SIGIR), 'kültür, melez ve yerli ırk; buzağı ve danalar dahil'),
    ('Kültür ırkı sığır sayısı', _cpa(r'^01\.4(1\.10|2\.1[12])\.01\.'), 'saf kültür ırkı; buzağı ve danalar dahil'),
    ('Kültür melezi sığır sayısı', _cpa(r'^01\.4(1\.10|2\.1[12])\.02\.'), 'kültür melezi; buzağı ve danalar dahil'),
    ('Yerli ırk sığır sayısı', _cpa(r'^01\.4(1\.10|2\.1[12])\.03\.'), 'yerli ırk; buzağı ve danalar dahil'),
    ('Süt ineği sayısı', _cpa(r'^01\.41\.10\.0[123]\.01'), '2 yaş ve üzeri dişi sığır (inek); manda hariç'),
    ('Manda sayısı', _cpa(MANDA), 'manda yavruları dahil'),
    ('Koyun sayısı', _cpa(r'^01\.45\.11\.'), 'merinos ve yerli ırk; kuzular dahil'),
    ('Merinos koyun sayısı', _cpa(r'^01\.45\.11\.01\.'), 'kuzular dahil'),
    ('Yerli ırk koyun sayısı', _cpa(r'^01\.45\.11\.02\.'), 'yerli ve diğer ırklar; kuzular dahil'),
    ('Keçi sayısı', _cpa(r'^01\.45\.12\.'), 'tiftik ve kıl keçisi; oğlaklar dahil'),
    ('Tiftik keçisi sayısı', _cpa(r'^01\.45\.12\.01\.'), 'oğlaklar dahil'),
    ('Kıl keçisi sayısı', _cpa(r'^01\.45\.12\.02\.'), 'kıl keçisi ve diğerleri; oğlaklar dahil'),
    ('At sayısı', _cpa(r'^01\.43\.10\.01\.'), 'taylar dahil'),
    ('Katır ve eşek sayısı', _cpa(r'^01\.43\.10\.0[23]\.'), 'katır ve eşek toplamı'),
    ('Deve sayısı', _cpa(r'^01\.44\.'), 'deve ve devegiller'),
    ('Domuz sayısı', _cpa(r'^01\.46\.'), ''),
]
URETIM = [  # (ad, birim, gösterge no'ları)
    ('İnek sütü üretimi', 'Ton', [378131479, 378131480, 378131477]),
    ('Manda sütü üretimi', 'Ton', [378131481]),
    ('Koyun sütü üretimi', 'Ton', [378131486, 378131478]),
    ('Keçi sütü üretimi', 'Ton', [378131482, 378131489]),
    ('Yapağı üretimi', 'Ton', [378131483, 378131490]),
    ('Tiftik üretimi', 'Ton', [378131484]),
    ('Keçi kılı üretimi', 'Ton', [378131485]),
    ('Bal üretimi', 'Ton', [378131487]),
    ('Balmumu üretimi', 'Ton', [378131491]),
    ('Arı kovanı sayısı', 'Adet', [378131492, 378131493]),
    ('İpek böceği kozası üretimi', 'Ton', [378131488]),
]
ESKI_TOPLAM = {'Büyükbaş hayvan sayısı', 'Küçükbaş hayvan sayısı', 'Sığır sayısı', 'Manda sayısı', 'Koyun sayısı', 'Keçi sayısı'}


def katalog_yukle():
    yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'medas_katalog.json')
    return json.load(open(yol, encoding='utf-8'))


def topla_yil(d_listesi):
    """[{yil: {kod: değer}}] -> toplam {yil: {kod: değer}} (eksik çeşit 0 sayılır, hiçbiri yoksa yazılmaz)."""
    out = {}
    for d in d_listesi:
        for y, kv in d.items():
            o = out.setdefault(y, {})
            for k, v in kv.items():
                o[k] = o.get(k, 0) + v
    return out


def topla(katalog, oturum, klasor=None):
    p = Paket('tuik_medas', 'TÜİK Tarım İstatistikleri (MEDAS)', 'https://biruni.tuik.gov.tr/medas/', 'trm_')
    ayar = katalog.get('tuik_medas', {})
    en_eski = int(ayar.get('en_eski_yil', 2010))
    kat = katalog_yukle()
    n3 = getir(oturum, TABAN + '/assets/geometri/nuts3.json').json()
    n4 = getir(oturum, TABAN + '/assets/geometri/nuts4.json').json()
    es, sorun = ilce_eslemesi(n3, n4)
    il, ilce, hata = {}, {}, []
    for i, g in enumerate(kat):
        try:
            if g['grup'] == 'H':   # hayvan sayıları: dönemlik veri, yıl sonu (Aralık) değeri
                d3 = stok_veri(oturum, {'gostergeNo': g['kod']}, 3)
                d4 = stok_veri(oturum, {'gostergeNo': g['kod']}, 4)
            else:
                d3 = coz(veri(oturum, {'gostergeNo': g['kod']}, 3))
                d4 = coz(veri(oturum, {'gostergeNo': g['kod']}, 4))
        except Ulasilamiyor as e:
            p.mesaj(str(e), True)
            break
        except Exception as e:  # noqa: BLE001
            hata.append(f'{g["ad"]} ({str(e)[:40]})')
            continue
        il[g['kod']] = {y: {k: v for k, v in kv.items() if 1 <= k <= 81} for y, kv in d3.items() if y >= en_eski}
        ilce[g['kod']] = {y: {es[k]: v for k, v in kv.items() if k in es} for y, kv in d4.items() if y >= en_eski}
        if i % 25 == 0:
            print(f'  {i + 1}/{len(kat)} {g["ad"]}', flush=True)
    if hata:
        p.mesaj(f'{len(hata)} kod alınamadı: ' + ', '.join(hata[:10]), True)
    if not il:
        raise RuntimeError('MEDAS kodlarının hiçbiri alınamadı.')
    ad_kod = {(x['grup'], x['ad']): x['kod'] for x in kat}

    def gosterge(kod, ad, birim, grup, kodlar, ack):
        kodlar = [k for k in kodlar if k in il]
        if not kodlar:
            return
        g = {'kod': kod, 'ad': ad, 'kategori': 'Tarım', 'alttema': GRUP_AD[grup], 'birim': birim, 'kaynak': 'TÜİK',
             'toplanabilir': True, 'eksik_sifir': True, 'ondalik': 0, 'aciklama': f'TÜİK, {ack} Kaynak: Merkezi Dağıtım Sistemi (MEDAS), CİP üzerinden.'}
        p.kodlar.add(kod)
        # Ürünler her ilde yetişmez: az sayıda il/ilçede üretilen ürünler de alınır.
        en_az = (60, 150) if grup in ('H', 'TR', 'BD', 'AL') else (3, 10)
        p.il_gosterge(dict(g), topla_yil([il[k] for k in kodlar]), None, en_az_il=en_az[0])
        iy = topla_yil([ilce[k] for k in kodlar])
        # İlçe haritasında eski yıl güncel gibi görünmesin: ilçe serisi 4 yıldan eskiyse yalnızca il düzeyinde kalır
        # (ör. süt üretimi ilçe düzeyinde 2019'da, deve ve domuz 2020'de kesilmiş).
        son_ilce = max((int(y) for y, kv in iy.items() if len(kv) >= en_az[1]), default=0)
        if son_ilce and son_ilce < __import__('datetime').date.today().year - 4:
            p.mesaj(f'{ad}: ilçe düzeyinde son veri {son_ilce}; yalnızca il düzeyinde alındı.')
        else:
            p.ilce_gosterge(dict(g, kod=kod.replace('trm_', 'trm_ilce_', 1)), iy, en_az=en_az[1])

    for x in kat:
        if x['kod'] in CIP_DE_VAR:
            continue
        if x['grup'] == 'H' and x['ad'] not in ESKI_TOPLAM:
            gosterge(p.kod(x['ad']), x['ad'], x['birim'], 'H', [x['kod']], 'hayvancılık istatistikleri; yıl sonu (Aralık) değeri. Aralık değeri henüz yayımlanmamış içinde bulunulan yılda Haziran dönemi gösterilir.')
        elif x['grup'] == 'AL':
            gosterge(p.kod(x['ad']), x['ad'], 'Dekar', 'AL', [x['kod']], 'bitkisel üretim istatistikleri, tarım alanı.')
    gosterge('trm_traktor', 'Traktör sayısı', 'Adet', 'TR', [x['kod'] for x in kat if x['grup'] == 'TR'], 'tarımsal alet ve makine istatistikleri; bütün traktör türlerinin toplamı.')
    gosterge('trm_bicerdover', 'Biçerdöver sayısı', 'Adet', 'BD', [x['kod'] for x in kat if x['grup'] == 'BD'], 'tarımsal alet ve makine istatistikleri; bütün yaş gruplarının toplamı.')
    for ad, grup, adlar in BIRLESIK:
        kodlar = [ad_kod[(grup, a)] for a in adlar if (grup, a) in ad_kod]
        gosterge(p.kod('uretim', ad), f'{ad} üretimi', 'Ton', grup, kodlar,
                 'bitkisel üretim istatistikleri, üretim miktarı' + (f' ({", ".join(adlar)} toplamı).' if len(adlar) > 1 else '.'))

    # Hayvan sayıları ve hayvansal üretim: MEDAS kırılımlarından il ve ilçe düzeyinde (toplamlar kırılımların toplamıdır)
    hk = {}
    for no in list(HAYVAN_KIRILIM) + [n for _, _, l in URETIM for n in l]:
        kod = f'HYV-GK{no}-O3250{1 if no in HAYVAN_KIRILIM else 2}'
        try:
            if no in HAYVAN_KIRILIM:
                d3 = stok_veri(oturum, {'gostergeNo': kod}, 3)
                d4 = stok_veri(oturum, {'gostergeNo': kod}, 4)
            else:
                d3 = coz(veri(oturum, {'gostergeNo': kod}, 3))
                d4 = coz(veri(oturum, {'gostergeNo': kod}, 4))
        except Ulasilamiyor as e:
            p.mesaj(str(e), True)
            break
        except Exception as e:  # noqa: BLE001
            hata.append(f'{kod} ({str(e)[:40]})')
            continue
        il[kod] = {y: {k: v for k, v in kv.items() if 1 <= k <= 81} for y, kv in d3.items() if y >= en_eski}
        ilce[kod] = {y: {es[k]: v for k, v in kv.items() if k in es} for y, kv in d4.items() if y >= en_eski}
        hk[no] = kod
    for ad, nolar, ack in HAYVAN_GOSTERGE:
        kodlar = [hk[n] for n in nolar if n in hk]
        gosterge(p.kod(ad), ad, 'Baş', 'H', kodlar,
                 'hayvancılık istatistikleri, canlı hayvan sayısı' + (f' ({ack})' if ack else '') +
                 '; ırk, yaş ve cinsiyet kırılımlarının toplamı; yıl sonu (Aralık) değeri. Aralık değeri henüz yayımlanmamış içinde bulunulan yılda Haziran dönemi gösterilir.')
    for ad, birim, nolar in URETIM:
        kodlar = [hk[n] for n in nolar if n in hk]
        gosterge(p.kod(ad), ad, birim, 'H', kodlar, 'hayvancılık istatistikleri, hayvansal üretim' + (' (çeşitlerin toplamı).' if len(kodlar) > 1 else '.'))

    # Birleşik göstergeye girmeyen bütün ürünler ve bütün alet-makine kalemleri de ayrı gösterge olur
    # (az yerde üretilen ürün ve az bulunan makineler de alınır; güncelliğini yitirmiş seriler ilce_gosterge/il_gosterge'de elenir).
    birlesik_ad = {a for _, _, adlar in BIRLESIK for a in adlar}
    for x in kat:
        if x['kod'] in CIP_DE_VAR:
            continue
        if x['grup'] in ('T', 'M', 'S') and x['ad'] not in birlesik_ad:
            gosterge(p.kod('uretim', x['ad']), f"{x['ad']} üretimi", x['birim'], x['grup'], [x['kod']],
                     'bitkisel üretim istatistikleri, üretim miktarı.')
        elif x['grup'] == 'A':
            gosterge(p.kod('alet', x['ad']), f"{x['ad']} sayısı", 'Adet', 'A', [x['kod']],
                     'tarımsal alet ve makine istatistikleri.')
        elif x['grup'] in ('TR', 'BD'):
            ad = x['ad'] if x['grup'] == 'TR' else x['ad']
            gosterge(p.kod('alet', x['ad']), f"{ad} sayısı", 'Adet', x['grup'], [x['kod']],
                     'tarımsal alet ve makine istatistikleri; tür ve güç ya da yaş grubuna göre.')

    # Ek: katalog ve il başına son yılın bütün dökümü
    # Son yıl: verisi büyük ölçüde yayımlanmış en yeni yıl (yayımlanmamış/eksik yılın il sayısı düşük kalır)
    sayi = {}
    for v in il.values():
        for y, kv in v.items():
            sayi[y] = sayi.get(y, 0) + len(kv)
    son = max(y for y, n in sayi.items() if n >= 0.6 * max(sayi.values()))
    kapsam = {k: [max((len(x) for x in il[k].values()), default=0), max((len(x) for x in ilce[k].values()), default=0),
                  min(il[k], default=None), max(il[k], default=None)] for k in il}
    p.ek('katalog', {'yil': son, 'gruplar': GRUP_AD, 'kapsam': kapsam, 'kodlar': [{'k': x['kod'], 'a': x['ad'], 'b': x['birim'], 'g': x['grup']} for x in kat if x['kod'] in il]})
    sira = {x['kod']: i for i, x in enumerate([x for x in kat if x['kod'] in il])}
    for pl in range(1, 82):
        d = {'yil': son, 'il': {}, 'ilce': {}}
        for kod, i in sira.items():
            v = il[kod].get(son, {}).get(pl)
            if v:
                d['il'][i] = v
            for k, vv in ilce[kod].get(son, {}).items():
                if k // 1000 == pl and vv:
                    d['ilce'].setdefault(str(k), {})[i] = vv
        p.ek(f'tarim_{pl:02d}', d)
    p.mesaj(f'{len(il)} MEDAS kodu alındı; son yıl {son}. Ayrıntı dökümü il başına ek dosyalarda.')
    if sorun:
        p.mesaj(f'{len(sorun)} ilçe adı konuma göre eşlendi.')
    return p.yaz(klasor) if klasor else p.yaz()
