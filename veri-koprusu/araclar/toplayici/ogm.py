# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Tarım ve Orman Bakanlığı — Ormancılık İstatistikleri (Orman Genel Müdürlüğü verileri), il düzeyi tablolar.

Kaynak: https://istatistik.tarimorman.gov.tr bülten sayfası "Ormancılık İstatistikleri, <yıl>" → "Tablo-1" sayfası → Excel dosyaları
  1.6  Ormanların alan, servet ve artımının il düzeyinde dağılımı (orman alanı ha, ormanlık oranı %, servet m³, artım m³)
  2.14 İllere göre orman yangınlarının dağılımı (sayı, yanan alan ha)
  4.3  Ağaçlandırma faaliyetlerinin il düzeyinde dağılımı (ha, yıllar)
  6.15 Orman köy sayısı ve nüfusunun il düzeyinde dağılımı (yıllar)
Son iki bülten okunur; yıllık tablolar (1.6, 2.14) böylece iki yıllık seri verir, çok yıllı tablolar (4.3, 6.15) tam seri verir.
"""
import html as _h
import re

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka

TABAN = 'https://istatistik.tarimorman.gov.tr'
KAYNAK = 'Tarım ve Orman Bakanlığı (OGM)'


def sayi_hucre(x):
    if x is None:
        return None
    if isinstance(x, (int, float)):
        return float(x)
    s = str(x).strip().replace(' ', '').replace(' ', '')
    if s in ('', '-', '–', '—'):
        return 0.0 if s else None
    s = s.replace(',', '.') if s.count(',') == 1 and '.' not in s else s.replace(',', '')
    try:
        return float(s)
    except ValueError:
        return None


def ilp(h):
    return il_plaka(h) if h and re.search(r'[^\W\d_]', h) else None


def bultenler(s):
    """[(yıl, tablo sayfası adresi)] — en yeni iki bülten"""
    t = _h.unescape(getir(s, TABAN + '/Sayfa/Detay/2363', timeout=60).text)
    ls = {}
    for m in re.finditer(r'href="([^"]*Sayfa/Detay/(\d+))"[^>]*>\s*Ormancılık İstatistikleri,\s*(\d{4})\s*<', t):
        ls[int(m.group(3))] = m.group(2)
    out = []
    for y in sorted(ls, reverse=True)[:2]:
        d = _h.unescape(getir(s, f'{TABAN}/Sayfa/Detay/{ls[y]}', timeout=60).text)
        m = re.search(r'href="([^"]*Sayfa/Detay/(\d+))"[^>]*>\s*Tablo-1', d)
        tablo = m.group(2) if m else ls[y]
        out.append((y, f'{TABAN}/Sayfa/Detay/{tablo}'))
    return out


def dosyalar(s, url):
    t = _h.unescape(getir(s, url, timeout=60).text)
    return re.findall(r'href="(https://cdniys[^"]+\.xlsx?)"', t)


def oku(s, u):
    return excel_sayfalar(getir(s, u, timeout=120).content, u)[0][1]


def il_satirlari(rows, ad_c=1):
    for r in rows:
        if len(r) > ad_c and ilp(hucre_metin(r[ad_c])):
            yield ilp(hucre_metin(r[ad_c])), r


def alan_oku(rows):
    """1.6: başlık satırındaki grup başlangıçları + 2 = 'Toplam' sütunu"""
    bas = next(i for i, r in enumerate(rows[:8]) if any('Orman Alanı' in hucre_metin(x) for x in r))
    h = [hucre_metin(x) for x in rows[bas]]
    c_or = next(j for j, x in enumerate(h) if x.startswith('Orman Alanı'))
    c_oran = next(j for j, x in enumerate(h) if x.startswith('Ormanlık Alan'))
    c_ser = next(j for j, x in enumerate(h) if x.startswith('Servet'))
    c_art = next((j for j, x in enumerate(h) if x.startswith('Artım')), None)
    out = {'alan': {}, 'oran': {}, 'servet': {}, 'artim': {}}
    for pl, r in il_satirlari(rows[bas + 1:]):
        out['alan'][pl] = sayi_hucre(r[c_or + 2])
        out['oran'][pl] = sayi_hucre(r[c_oran])
        out['servet'][pl] = sayi_hucre(r[c_ser + 2])
        if c_art is not None and len(r) > c_art + 2:
            out['artim'][pl] = sayi_hucre(r[c_art + 2])
    return out


def yangin_oku(rows):
    """2.14: yan yana iki blok (kod, il, adet, ha)"""
    sayi, alan = {}, {}
    for r in rows:
        for b in (0, 5):
            if len(r) > b + 3 and ilp(hucre_metin(r[b + 1])):
                pl = ilp(hucre_metin(r[b + 1]))
                sayi[pl], alan[pl] = sayi_hucre(r[b + 2]), sayi_hucre(r[b + 3])
    return sayi, alan


def yillik_oku(rows, adim, alt=0):
    """Çok yıllı tablolar: başlıkta yıl olan sütunlar. adim: yıl başına sütun sayısı (yıl sütunundan itibaren alt kaydırma)."""
    bas = next(i for i, r in enumerate(rows[:10]) if sum(1 for x in r if re.fullmatch(r'(19|20)\d{2}(\.0)?', hucre_metin(x).strip())) >= 3)
    yc = [(j, int(float(hucre_metin(x)))) for j, x in enumerate(rows[bas]) if re.fullmatch(r'(19|20)\d{2}(\.0)?', hucre_metin(x).strip())]
    out = {}
    for pl, r in il_satirlari(rows[bas + 1:]):
        for j, y in yc:
            if j + alt < len(r):
                v = sayi_hucre(r[j + alt])
                if v is not None:
                    out.setdefault(y, {})[pl] = v
    return out


def topla(katalog, s, klasor=None):
    p = Paket('ogm', 'Ormancılık İstatistikleri (Tarım ve Orman Bakanlığı)', TABAN + '/Sayfa/Detay/2363', 'ogm_')
    bl = bultenler(s)
    if not bl:
        raise RuntimeError('Ormancılık İstatistikleri bülteni bulunamadı.')
    p.mesaj('Bültenler: ' + ', '.join(str(y) for y, _ in bl))
    alan, yangin_s, yangin_a, agac, koy_s, koy_n = {}, {}, {}, {}, {}, {}
    for i, (y, url) in enumerate(bl):
        fs = dosyalar(s, url)
        bul = lambda d: next((u for u in fs if re.search(d, u, re.I)), None)  # noqa: E731
        try:
            u = bul(r'/1\.6_ormanlarin_alan')
            if u:
                alan[y] = alan_oku(oku(s, u))
            u = bul(r'/2\.14_illere_gore_orman_yangin')
            if u:
                yangin_s[y], yangin_a[y] = yangin_oku(oku(s, u))
            if i == 0:
                u = bul(r'/4\.3_agaclandirma')
                if u:
                    agac = yillik_oku(oku(s, u), 1)
                u = bul(r'/6\.15_orman_koy')
                if u:
                    rows = oku(s, u)
                    koy_s, koy_n = yillik_oku(rows, 3, 0), yillik_oku(rows, 3, 1)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{y} bülteni okunamadı: {str(e)[:100]}', True)
    ortak = {'kategori': 'Çevre', 'alttema': 'Orman', 'kaynak': KAYNAK}
    tr = lambda d: {y: sum(v.values()) for y, v in d.items()}  # noqa: E731

    def seri(k):
        return {y: {pl: v for pl, v in d[k].items() if v is not None} for y, d in alan.items()}
    p.il_gosterge(dict(ortak, kod='ogm_orman_alani', ad='Orman alanı', birim='Hektar', ondalik=0, toplanabilir=True, yon='yuksek_iyi',
                       aciklama='Normal kapalı ve boşluklu kapalı orman alanı toplamı.'), seri('alan'), tr(seri('alan')))
    p.il_gosterge(dict(ortak, kod='ogm_ormanlik_orani', ad='Ormanlık alan oranı', birim='%', ondalik=1, toplanabilir=False, yon='yuksek_iyi',
                       aciklama='Orman alanının il genel alanına oranı.'), seri('oran'))
    p.il_gosterge(dict(ortak, kod='ogm_orman_serveti', ad='Orman serveti (ağaç hacmi)', birim='m³', ondalik=0, toplanabilir=True, yon='yuksek_iyi',
                       aciklama='Ormanlardaki dikili ağaç gövde hacmi toplamı.'), seri('servet'), tr(seri('servet')))
    if any(d['artim'] for d in alan.values()):
        p.il_gosterge(dict(ortak, kod='ogm_orman_artim', ad='Ormanların yıllık cari artımı', birim='m³', ondalik=0, toplanabilir=True, yon='yuksek_iyi',
                           aciklama='Ormanlardaki ağaç hacminin yıllık artışı.'), seri('artim'), tr(seri('artim')))
    for kod, ad, d, birim, od in (('ogm_yangin_sayisi', 'Orman yangını sayısı', yangin_s, 'Adet', 0),
                                  ('ogm_yangin_alani', 'Orman yangınında yanan alan', yangin_a, 'Hektar', 1)):
        d = {y: {pl: m.get(pl, 0) or 0 for pl in range(1, 82)} for y, m in d.items() if len(m) >= 20}  # tabloda olmayan ilde yangın yok
        p.il_gosterge(dict(ortak, kod=kod, ad=ad, birim=birim, ondalik=od, toplanabilir=True, yon='dusuk_iyi', eksik_sifir=True,
                           aciklama='Yıl içinde çıkan orman yangınları (Orman Genel Müdürlüğü).'), d, tr(d))
    agac = {y: v for y, v in agac.items() if y >= 2003}
    p.il_gosterge(dict(ortak, kod='ogm_agaclandirma', ad='Ağaçlandırma yapılan alan', birim='Hektar', ondalik=0, toplanabilir=True, yon='yuksek_iyi',
                       aciklama='Yıl içinde ağaçlandırma çalışması yapılan alan (dikilen fidan sayısı değil).'), agac, tr(agac))
    p.il_gosterge(dict(ortak, kod='ogm_orman_koy', ad='Orman köyü sayısı', birim='Köy', ondalik=0, toplanabilir=True, yon='notr',
                       aciklama='Orman içi ve ormana bitişik köy sayısı.'), koy_s, tr(koy_s))
    p.il_gosterge(dict(ortak, kod='ogm_orman_koy_nufus', ad='Orman köyü nüfusu', birim='Kişi', ondalik=0, toplanabilir=True, yon='notr',
                       aciklama='Orman içi ve ormana bitişik köylerde yaşayan nüfus.'), koy_n, tr(koy_n))
    return p.yaz(klasor) if klasor else p.yaz()
