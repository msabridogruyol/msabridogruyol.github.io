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
        p.ilce_gosterge(dict(g, kod=kod.replace('trm_', 'trm_ilce_', 1)), topla_yil([ilce[k] for k in kodlar]), en_az=en_az[1])

    for x in kat:
        if x['kod'] in CIP_DE_VAR:
            continue
        if x['grup'] == 'H':
            gosterge(p.kod(x['ad']), x['ad'], x['birim'], 'H', [x['kod']], 'hayvancılık istatistikleri; yıl sonu (Aralık) değeri. Aralık değeri henüz yayımlanmamış içinde bulunulan yılda Haziran dönemi gösterilir.')
        elif x['grup'] == 'AL':
            gosterge(p.kod(x['ad']), x['ad'], 'Dekar', 'AL', [x['kod']], 'bitkisel üretim istatistikleri, tarım alanı.')
    gosterge('trm_traktor', 'Traktör sayısı', 'Adet', 'TR', [x['kod'] for x in kat if x['grup'] == 'TR'], 'tarımsal alet ve makine istatistikleri; bütün traktör türlerinin toplamı.')
    gosterge('trm_bicerdover', 'Biçerdöver sayısı', 'Adet', 'BD', [x['kod'] for x in kat if x['grup'] == 'BD'], 'tarımsal alet ve makine istatistikleri; bütün yaş gruplarının toplamı.')
    for ad, grup, adlar in BIRLESIK:
        kodlar = [ad_kod[(grup, a)] for a in adlar if (grup, a) in ad_kod]
        gosterge(p.kod('uretim', ad), f'{ad} üretimi', 'Ton', grup, kodlar,
                 'bitkisel üretim istatistikleri, üretim miktarı' + (f' ({", ".join(adlar)} toplamı).' if len(adlar) > 1 else '.'))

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
