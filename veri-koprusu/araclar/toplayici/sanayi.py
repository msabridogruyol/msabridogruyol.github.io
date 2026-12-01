# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Sanayi ve Teknoloji Bakanlığı — yatırım teşvik belgeleri (il ve ilçe).

Bakanlık 2019–2023 döneminde düzenlenen, tamamlama vizesi yapılan ve iptal edilen yatırım teşvik belgelerinin
firma listesini dönem dönem Excel olarak yayımladı. Bu toplayıcı listeleri il/ilçe ve yıl bazında toplar:
belge sayısı, sabit yatırım tutarı, öngörülen istihdam, imalat sanayii payı, tamamlanan ve iptal edilen yatırımlar.
Site yurt dışından gelen isteklere kapalı olduğu için bilgisayardaki toplayıcıyla (exe) çalıştırılır.
Dosya listesi sitenin kendi içerik dosyasından (assets/data/statistics.json) okunur; yeni dönem eklenirse kendiliğinden alınır.
"""
import re
from collections import defaultdict

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka, ilce_bul, norm

TABAN = 'https://www.sanayi.gov.tr'
LISTE = TABAN + '/assets/data/statistics.json'
DOSYA = TABAN + '/assets/doc/'
SAYFA = TABAN + '/istatistikler/yatirim-istatistikleri'
KAYNAK = 'Sanayi ve Teknoloji Bakanlığı (yatırım teşvik belgeleri)'
AYLAR = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik']
BAS = {'X-Requested-With': 'XMLHttpRequest', 'Referer': SAYFA, 'Accept': 'application/json, text/plain, */*'}


def dosyalar(s):
    j = getir(s, LISTE, headers=BAS, timeout=60).json()
    out = []
    for c in (j.get('yatirim-istatistikleri') or {}).get('content') or []:
        if 'teşvik' not in str(c.get('text', '')).lower() and 'tesvik' not in norm(c.get('text', '')):
            continue
        for pc in c.get('pageContent') or []:
            for l in pc.get('linkAddress') or []:
                ad = l.get('name') or ''
                if ad.lower().endswith(('.xlsx', '.xls')):
                    out.append(ad)
    return out


def donem(ad):
    """Dosya adından (yıl, [aylar]). 'EylulAralik2023' → (2023, 9..12); 'OcakMart2019' → (2019, 1..3)."""
    n = norm(re.sub(r'(?<=[a-zçğıöşü])(?=[A-ZÇĞİÖŞÜ])', ' ', ad.rsplit('.', 1)[0]))
    m = re.search(r'(20\d\d)', n)
    if not m:
        return None, []
    ay = [i + 1 for i, a in enumerate(AYLAR) if a in n.replace(' ', '')]
    # aralık ifadesi: ilk ve son ay
    if len(ay) == 2:
        bas = n.replace(' ', '').find(AYLAR[ay[0] - 1])
        son = n.replace(' ', '').find(AYLAR[ay[1] - 1])
        a, b = (ay[0], ay[1]) if bas < son else (ay[1], ay[0])
        ay = list(range(a, b + 1))
    return int(m.group(1)), ay


def sayfa_turu(ad):
    n = norm(ad)
    if 'iptal' in n:
        return 'iptal'
    if 'tamamlama' in n or 'vize' in n:
        return 'vize'
    if 'taslak' in n or 'draft' in n:
        return None
    return 'yeni'


def sutunlar(rows):
    """Başlık satırını bulur; (veri başlangıç satırı, {alan: sütun}) döndürür. İki satırlı başlıkları birleştirir."""
    for r0 in range(min(15, len(rows))):
        satir = [norm(hucre_metin(x)) for x in rows[r0]]
        if not any(x.startswith('sira') for x in satir):
            continue
        alt = [norm(hucre_metin(x)) for x in rows[r0 + 1]] if r0 + 1 < len(rows) else []
        sira = next(i for i, x in enumerate(satir) if x.startswith('sira'))
        alt_veri = len(alt) > sira and re.fullmatch(r'\d+(\.0)?', alt[sira] or '') is not None
        lab = []
        for c in range(max(len(satir), len(alt))):
            a = satir[c] if c < len(satir) else ''
            b = alt[c] if (c < len(alt) and not alt_veri) else ''
            lab.append((a + ' ' + b).strip())
        # birleştirilmiş üst başlık: alt satırı dolu, üstü boş sütunlar soldaki üst başlığı devralır
        for c in range(1, len(lab)):
            if c < len(satir) and not satir[c] and not alt_veri and c < len(alt) and alt[c] and satir[c - 1]:
                lab[c] = (satir[c - 1] + ' ' + alt[c]).strip()
        S = {}
        for c, l in enumerate(lab):
            w = l.split()
            if 'il' not in S and ('ili' in w or l in ('yatirimin yeri', 'yeri') or (l.startswith('yatirimin yeri') and 'ilcesi' not in w)):
                S['il'] = c
            elif 'ilce' not in S and 'ilcesi' in w:
                S['ilce'] = c
            elif 'tutar' not in S and ('yatirim tutari' in l or 'sabit yatirim' in l) and '$' not in l and 'ithal' not in l:
                S['tutar'] = c
            elif 'istihdam' not in S and 'istihdam' in l:
                S['istihdam'] = c
            elif 'konu' not in S and ('konusu' in w or 'sektoru' in w) and 'ana' not in w:
                S['konu'] = c
            elif 'ana' not in S and 'ana sektoru' in l:
                S['ana'] = c
        if 'il' in S:
            S['sira'] = sira
            return r0 + (1 if alt_veri else 2), S
    return None, None


def sayi(x):
    if x is None or x == '':
        return None
    if isinstance(x, (int, float)):
        return float(x)
    t = str(x).strip().replace('.', '').replace(',', '.')
    try:
        return float(t)
    except ValueError:
        return None


def topla(katalog, s, klasor=None):
    p = Paket('sanayi', 'Sanayi ve Teknoloji Bakanlığı — Yatırım Teşvik Belgeleri', SAYFA, 'stb_')
    ad_liste = dosyalar(s)
    p.mesaj(f'{len(ad_liste)} teşvik listesi bulundu.')
    # yıl → alan → ...
    say = defaultdict(lambda: defaultdict(lambda: defaultdict(float)))     # say[yil][tur][plaka]
    tut = defaultdict(lambda: defaultdict(float))
    ist = defaultdict(lambda: defaultdict(float))
    imal = defaultdict(lambda: defaultdict(float))
    ilce = defaultdict(lambda: defaultdict(float))
    aylar = defaultdict(set)
    kapsam = defaultdict(lambda: {'tutar': True, 'istihdam': True, 'ilce': True, 'sektor': True})
    eslesmeyen = defaultdict(int)
    for ad in ad_liste:
        yil, ay = donem(ad)
        if not yil or not ay:
            p.mesaj(f'{ad}: dönem anlaşılamadı, atlandı.', hata=True)
            continue
        try:
            r = getir(s, DOSYA + ad, timeout=120)
            sayfalar = excel_sayfalar(r.content, ad)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{ad}: indirilemedi ({str(e)[:80]})', hata=True)
            continue
        yeni_var = False
        for sad, rows in sayfalar:
            tur = sayfa_turu(sad)
            if not tur:
                continue
            bas, S = sutunlar(rows)
            if bas is None:
                continue
            if tur == 'yeni':
                yeni_var = True
                K = kapsam[yil]
                K['tutar'] &= 'tutar' in S
                K['istihdam'] &= 'istihdam' in S
                K['ilce'] &= 'ilce' in S
            n_sek = n_top = 0
            for row in rows[bas:]:
                if S['sira'] >= len(row) or sayi(row[S['sira']]) is None:
                    continue
                il_ad = hucre_metin(row[S['il']]) if S['il'] < len(row) else ''
                pl = il_plaka(il_ad)
                if not pl:
                    if il_ad:
                        eslesmeyen[il_ad] += 1
                    continue
                say[yil][tur][pl] += 1
                if tur != 'yeni':
                    continue
                if 'tutar' in S and S['tutar'] < len(row):
                    v = sayi(row[S['tutar']])
                    if v:
                        tut[yil][pl] += v
                if 'istihdam' in S and S['istihdam'] < len(row):
                    v = sayi(row[S['istihdam']])
                    if v:
                        ist[yil][pl] += v
                konu = norm(hucre_metin(row[S['konu']])) if 'konu' in S and S['konu'] < len(row) else ''
                n_top += 1
                if ' - ' in hucre_metin(row[S['konu']] if 'konu' in S and S['konu'] < len(row) else '') or 'ana' in S:
                    n_sek += 1
                    ana = norm(hucre_metin(row[S['ana']])) if 'ana' in S and S['ana'] < len(row) else konu.split(' - ')[0]
                    if ana.startswith('imalat'):
                        imal[yil][pl] += 1
                if 'ilce' in S and S['ilce'] < len(row):
                    k = ilce_bul(pl, hucre_metin(row[S['ilce']]))
                    if k:
                        ilce[yil][k] += 1
            if tur == 'yeni' and n_top and n_sek < n_top * 0.8:
                kapsam[yil]['sektor'] = False
        if yeni_var:
            aylar[yil].update(ay)
        else:
            p.mesaj(f'{ad}: "yeni belge" sayfası okunamadı.', hata=True)
    if eslesmeyen:
        p.mesaj('İl adı eşleşmeyen satırlar: ' + ', '.join(f'{k} ({v})' for k, v in sorted(eslesmeyen.items(), key=lambda x: -x[1])[:10]))
    tam = sorted(y for y in aylar if len(aylar[y]) == 12)
    eksik = sorted(set(aylar) - set(tam))
    p.mesaj('Tam yıllar: ' + (', '.join(map(str, tam)) or 'yok') + ('; eksik aylı yıllar alınmadı: ' + ', '.join(f'{y} ({len(aylar[y])} ay)' for y in eksik) if eksik else ''))
    if not tam:
        return p.yaz(klasor) if klasor else p.yaz()

    def tamla(d, yillar):
        return {y: {pl: d[y].get(pl, 0) for pl in range(1, 82)} for y in yillar}
    tr = lambda d: {y: sum(v.values()) for y, v in d.items()}  # noqa: E731
    g = {'kategori': 'Ekonomi', 'alttema': 'Yatırım', 'kaynak': KAYNAK, 'toplanabilir': True, 'eksik_sifir': True}
    d = tamla({y: say[y]['yeni'] for y in tam}, tam)
    p.il_gosterge(dict(g, kod='stb_tesvik_belge', ad='Düzenlenen yatırım teşvik belgesi', birim='Belge', ondalik=0, yon='yuksek_iyi',
                       aciklama='Yıl içinde düzenlenen yatırım teşvik belgesi sayısı (yatırımın yapılacağı ile göre).'), d, tr(d))
    yt = [y for y in tam if kapsam[y]['tutar']]
    if yt:
        d = {y: {pl: tut[y].get(pl, 0) / 1e6 for pl in range(1, 82)} for y in yt}
        p.il_gosterge(dict(g, kod='stb_tesvik_tutar', ad='Teşvik belgeli sabit yatırım tutarı', birim='Milyon TL', ondalik=1, yon='yuksek_iyi',
                           aciklama='Yıl içinde düzenlenen teşvik belgelerinde öngörülen sabit yatırım tutarı (cari fiyatlarla; enflasyondan arındırılmamıştır).'), d, tr(d))
    yi = [y for y in tam if kapsam[y]['istihdam']]
    if yi:
        d = tamla(ist, yi)
        p.il_gosterge(dict(g, kod='stb_tesvik_istihdam', ad='Teşvik belgeleriyle öngörülen istihdam', birim='Kişi', ondalik=0, yon='yuksek_iyi',
                           aciklama='Yıl içinde düzenlenen teşvik belgelerinde yatırım tamamlandığında öngörülen ek istihdam.'), d, tr(d))
    ys = [y for y in tam if kapsam[y]['sektor']]
    if ys:
        d = tamla(imal, ys)
        p.il_gosterge(dict(g, kod='stb_tesvik_imalat', ad='İmalat sanayii yatırım teşvik belgesi', birim='Belge', ondalik=0, yon='yuksek_iyi',
                           aciklama='Düzenlenen teşvik belgelerinden yatırım konusu imalat sanayii olanlar.'), d, tr(d))
        pay = {y: {pl: (imal[y].get(pl, 0) / say[y]['yeni'][pl] * 100) for pl in range(1, 82) if say[y]['yeni'].get(pl, 0) >= 5} for y in ys}
        p.il_gosterge(dict(g, kod='stb_tesvik_imalat_pay', ad='Teşvik belgelerinde imalat sanayii payı', birim='%', ondalik=1, yon='notr', toplanabilir=False,
                           eksik_sifir=False, aciklama='İmalat sanayii belgelerinin yıl içinde düzenlenen tüm belgelere oranı (en az 5 belgesi olan iller).'), pay, en_az_il=50)
    for tur, kod, adg, ac in (('vize', 'stb_tesvik_vize', 'Tamamlama vizesi yapılan yatırım', 'Yıl içinde tamamlanarak vizesi yapılan teşvik belgeli yatırım sayısı.'),
                              ('iptal', 'stb_tesvik_iptal', 'İptal edilen yatırım teşvik belgesi', 'Yıl içinde iptal edilen teşvik belgesi sayısı.')):
        yy = [y for y in tam if say[y][tur]]
        if yy:
            d = tamla({y: say[y][tur] for y in yy}, yy)
            p.il_gosterge(dict(g, kod=kod, ad=adg, birim='Belge', ondalik=0, yon='yuksek_iyi' if tur == 'vize' else 'dusuk_iyi', aciklama=ac), d, tr(d))
    yc = [y for y in tam if kapsam[y]['ilce'] and ilce[y]]
    if yc:
        from ortak import ilceler
        tum = [x['kod'] for x in ilceler()[0]]
        p.ilce_gosterge(dict(g, kod='stb_tesvik_belge', ad='Düzenlenen yatırım teşvik belgesi', birim='Belge', ondalik=0, yon='yuksek_iyi'),
                        {y: {k: ilce[y].get(k, 0) for k in tum} for y in yc})
    return p.yaz(klasor) if klasor else p.yaz()
