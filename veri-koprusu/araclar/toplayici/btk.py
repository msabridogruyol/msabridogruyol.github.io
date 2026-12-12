# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""BTK Elektronik Haberleşme Sektörü İl Bazında Yıllık İstatistik Bülteni — il düzeyinde telefon, internet, fiber.

Kaynak: https://www.btk.gov.tr/yillik-il-istatistikleri (her bülten altı yılı kapsayan bir PDF).
Bültende her il ayrı sayfadır: sayfa başında il adı, altında göstergeler (Türkçe ad, parantez içinde İngilizce)
ve altı yıl sütunu. Metin 'pdftotext -layout' ile çıkarılır. Birden çok bülten varsa aynı yıl için en yeni
bültenin değeri alınır (BTK geçmiş yılları düzeltebiliyor).
"""
import html as _h
import os
import re
import subprocess
import tempfile

from ortak import Paket, getir, il_plaka, norm, sayi

SAYFA = 'https://www.btk.gov.tr/yillik-il-istatistikleri'
# (kod, satır adı deseni (norm), gösterge adı, birim)
SATIRLAR = [
    ('sabit_hat', r'^sabit telefon erisim hat sayisi', 'Sabit telefon hat sayısı', 'Hat'),
    ('mobil_abone', r'^mobil telefon abone sayisi toplam', 'Mobil telefon abone sayısı', 'Abone'),
    ('genisbant', r'^genisbant internet abone sayisi toplam', 'Genişbant internet abone sayısı', 'Abone'),
    ('sabit_genisbant', r'^sabit genisbant internet abone sayisi toplam', 'Sabit genişbant internet abone sayısı', 'Abone'),
    ('fiber_abone', r'^fiber$', 'Fiber internet abone sayısı', 'Abone'),
    ('xdsl_abone', r'^xdsl$', 'xDSL internet abone sayısı', 'Abone'),
    ('mobil_genisbant', r'^mobil genisbant internet abone sayisi toplam', 'Mobil genişbant internet abone sayısı', 'Abone'),
    ('kablo_tv', r'^kablo tv abone sayisi', 'Kablo TV abone sayısı', 'Abone'),
    ('fiber_km', r'^fiber optik kablo uzunlugu', 'Fiber optik kablo uzunluğu', 'km'),
]
SAYI = re.compile(r'(?<![\d.,])\d{1,3}(?:\.\d{3})+(?:,\d+)?(?![\d.,])|(?<![\d.,])\d+(?:,\d+)?(?![\d.,])')


def bultenler(html):
    """[(son yıl, ilk yıl, url)] en yeniden eskiye."""
    out = []
    for m in re.finditer(r'<a\b[^>]*href="([^"]+\.pdf)"[^>]*>(.*?)</a>', html, re.S | re.I):
        t = re.sub(r'<[^>]+>', ' ', _h.unescape(m.group(2)))
        y = re.search(r'(20\d\d)\s*[-–]\s*(20\d\d)', t)
        if y:
            out.append((int(y.group(2)), int(y.group(1)), _h.unescape(m.group(1))))
    return sorted(set(out), reverse=True)


def pdf_metin(veri):
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'a.pdf')
        open(p, 'wb').write(veri)
        subprocess.run(['pdftotext', '-layout', p, p + '.txt'], check=True)
        return open(p + '.txt', encoding='utf-8', errors='replace').read()


def oku(metin):
    """{plaka: {kod: {yıl: değer}}} — her sayfa bir il.
    Sayfa düzeni: ilk satırda yıllar, sonra il adı; her gösterge Türkçe ad satırı ve onun altında parantez içinde
    İngilizce ad + yıl değerleri (eski düzende değerler Türkçe adın yanında da olabilir)."""
    out = {}
    for sayfa in metin.split('\f'):
        satirlar = [s for s in sayfa.splitlines() if s.strip()]
        if len(satirlar) < 3:
            continue
        yillar, pl = None, None
        for s in satirlar[:4]:
            t = s.strip()
            ys = re.findall(r'\b(20\d\d)\b', t)
            if yillar is None and len(ys) >= 3 and not re.search(r'[a-zçğıöşü]{4,}', t, re.I):
                yillar = [int(y) for y in ys]
            elif pl is None and not re.search(r'\d', t):
                pl = il_plaka(t)
        if not yillar or not pl:
            continue
        d = out.setdefault(pl, {})
        etiket = None
        for s in satirlar:
            t = s.strip()
            if t.startswith('('):
                govde, ad = re.sub(r'\([^)]*\)', ' ', t), etiket
            else:
                ad = re.split(r'\s{2,}', t, maxsplit=1)[0]
                govde = t[len(ad):]
                if not SAYI.search(re.sub(r'\([^)]*\)', ' ', govde)):
                    etiket = ad   # değerler bir alt satırda
                    continue
                govde = re.sub(r'\([^)]*\)', ' ', govde)
            if not ad:
                continue
            n = norm(ad)
            vs = [v for v in (sayi(x) for x in SAYI.findall(govde)) if v is not None]
            if not vs:
                continue
            for kod, desen, _, _ in SATIRLAR:
                if re.search(desen, n) and kod not in d:
                    # boş hücreler: değerler en yeni yıllara hizalanır
                    ys = yillar[-len(vs):] if len(vs) <= len(yillar) else yillar
                    d[kod] = {y: v for y, v in zip(ys, vs[-len(ys):])}
                    break
            etiket = None
    return out


def topla(katalog, s, klasor=None):
    p = Paket('btk', 'BTK İl Bazında Elektronik Haberleşme İstatistikleri', SAYFA, 'btk_')
    r = getir(s, SAYFA, timeout=60)
    if r.status_code != 200:
        raise RuntimeError(f'BTK sayfası alınamadı (HTTP {r.status_code})')
    bl = bultenler(r.text)
    if not bl:
        raise RuntimeError('BTK sayfasında il bülteni bağlantısı bulunamadı.')
    veri = {}
    okunan = 0
    for son, ilk, u in bl:
        try:
            f = getir(s, u, timeout=180)
            if f.status_code != 200 or not f.content.startswith(b'%PDF'):
                continue
            d = oku(pdf_metin(f.content))
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{ilk}–{son} bülteni okunamadı: {str(e)[:80]}')
            continue
        if len(d) < 70:
            p.mesaj(f'{ilk}–{son} bülteninde yalnızca {len(d)} il okunabildi; bülten atlandı.', True)
            continue
        okunan += 1
        for pl, kodlar in d.items():
            for kod, yv in kodlar.items():
                for y, v in yv.items():
                    veri.setdefault(kod, {}).setdefault(y, {}).setdefault(pl, v)   # en yeni bülten öncelikli
    p.mesaj(f'{okunan} bülten okundu.')
    for kod, _, ad, birim in SATIRLAR:
        if kod not in veri:
            p.mesaj(f'{ad}: bültenlerde bulunamadı.', True)
            continue
        g = {'kod': 'btk_' + kod, 'ad': ad, 'kategori': 'Bilim ve teknoloji', 'alttema': 'İletişim ve internet', 'birim': birim,
             'ondalik': 0, 'toplanabilir': True, 'tur_kesin': True, 'yon': 'notr', 'kaynak': 'BTK',
             'aciklama': 'BTK Elektronik Haberleşme Sektörü İl Bazında Yıllık İstatistik Bülteni; yıl sonu abonelik sayısı.'}
        p.il_gosterge(g, veri[kod], en_az_il=60)
    return p.yaz(klasor) if klasor else p.yaz()
