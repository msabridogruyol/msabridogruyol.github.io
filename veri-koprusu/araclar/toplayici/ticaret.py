# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Ticaret Bakanlığı — faaliyet illerine göre ihracat (Ticaret Bakanlığı ve TÜİK ortak çalışması).

Kaynak: https://ticaret.gov.tr/istatistikler/bakanlik-istatistikleri/dis-ticaret-istatistikleri/faaliyet-illerine-gore-istatistikler
Sayfadaki "Faaliyet İllerine Göre İstatistik Tabloları" xlsx dosyası: il satırları; sütunlarda son iki tam yıl
(başlık yalnızca yıl, ör. "2024", "2025"), yılbaşından bu yana ve ay sütunları. Yalnızca tam yıllar alınır.
TİM verisinden farkı: ihracat, firmanın merkezinin değil üretimin yapıldığı (faaliyet) iline yazılır.
İl bazında ithalat yayımlanmıyor.
"""
import html as _h
import re

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka, sayi

SAYFA = 'https://ticaret.gov.tr/istatistikler/bakanlik-istatistikleri/dis-ticaret-istatistikleri/faaliyet-illerine-gore-istatistikler'


def dosya_bul(html):
    for m in re.finditer(r'<a\b[^>]*href="([^"]+\.xlsx?)"', html, re.I):
        u = _h.unescape(m.group(1))
        if re.search(r'faaliyet', u, re.I):
            return u
    return None


def tablo_oku(rows):
    """{yıl: {plaka: değer ($)}} — başlığı yalnızca yıl olan sütunlar."""
    bas = None
    for i, r in enumerate(rows[:15]):
        if any(re.fullmatch(r'(19|20)\d\d(\.0)?', hucre_metin(v).strip()) for v in r if v is not None):
            bas = i
            break
    if bas is None:
        return {}
    yillar = {c: int(float(hucre_metin(v))) for c, v in enumerate(rows[bas]) if v is not None and re.fullmatch(r'(19|20)\d\d(\.0)?', hucre_metin(v).strip())}
    out = {}
    for r in rows[bas + 1:]:
        if not r:
            continue
        # yalnızca metin hücreleri: sayı hücresi plaka sanılmasın
        pl = next((il_plaka(r[c]) for c in range(min(3, len(r))) if isinstance(r[c], str) and not r[c].strip().isdigit() and il_plaka(r[c])), None)
        if not pl:
            continue
        for c, y in yillar.items():
            v = sayi(r[c]) if c < len(r) else None
            if v is not None:
                out.setdefault(y, {})[pl] = v
    return out


def topla(katalog, s, klasor=None):
    p = Paket('ticaret', 'Ticaret Bakanlığı Faaliyet İllerine Göre İhracat', SAYFA, 'tic_')
    r = getir(s, SAYFA, timeout=60)
    if r.status_code != 200:
        raise RuntimeError(f'Ticaret Bakanlığı sayfası alınamadı (HTTP {r.status_code})')
    u = dosya_bul(r.text)
    if not u:
        raise RuntimeError('Sayfada "Faaliyet İllerine Göre İstatistik Tabloları" dosyası bulunamadı.')
    from urllib.parse import quote
    f = getir(s, quote(u, safe=':/%?=&'), timeout=120)
    veri = {}
    for _, rows in excel_sayfalar(f.content, 'a.xlsx'):
        veri = tablo_oku(rows)
        if veri:
            break
    if not veri:
        raise RuntimeError('İhracat tablosunda il satırı okunamadı.')
    veri = {y: {pl: v / 1000 for pl, v in m.items()} for y, m in veri.items()}
    g = {'kod': 'tic_faaliyet_ihracat', 'ad': 'İhracat (faaliyet iline göre)', 'kategori': 'Ekonomi', 'alttema': 'Dış ticaret',
         'birim': 'Bin $', 'ondalik': 0, 'toplanabilir': True, 'tur_kesin': True, 'yon': 'yuksek_iyi', 'kaynak': 'Ticaret Bakanlığı',
         'aciklama': 'Ticaret Bakanlığı ve TÜİK; ihracat, üretimin yapıldığı (faaliyet) iline yazılır. TİM verisi ise firmanın merkezinin bulunduğu ile yazar. '
                     'Bakanlık dosyası son iki tam yılı içerir.'}
    p.il_gosterge(g, veri, en_az_il=75)
    return p.yaz(klasor) if klasor else p.yaz()
