# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TİM — il bazında ihracat (Türkiye İhracatçılar Meclisi).

Kaynak sayfa: https://tim.org.tr/tr/ihracat-rakamlari  (aylık "İller Bazında Rakamlar" Excel dosyaları)
Dosya: tim.org.tr/files/downloads/rakamlar/<yıl>/<ay>/<yıl>-<ay>-iller-bazinda-rakamlar.xlsx
Sütunlar: İLLER, OCAK ... ARALIK, KÜMÜLATİF (bin ABD doları).

Yıllık değer: Aralık dosyasındaki KÜMÜLATİF (yıl toplamı). Yılı tamamlanmamış yıl için ayrıca
"yılbaşından bu yana" değeri alınmaz; yıl karşılaştırması bozulmasın diye yalnızca tam yıllar yazılır.
Not: İhracat, ihracatçı firmanın kayıtlı olduğu ile yazılır (genel merkez etkisi; İstanbul yüksek görünür).
"""
import io
import re

from ortak import Paket, getir, il_plaka, norm

SAYFA = 'https://tim.org.tr/tr/ihracat-rakamlari'
DOSYA = re.compile(r'((?:https?://[^"\'\s>]*?)?/files/downloads/rakamlar/(\d{4})/(\d{1,2})/\d{4}-\d{2}-iller-bazinda-rakamlar\.xlsx[^"\'\s>]*)', re.I)


def baglantilar(html):
    """{yıl: {ay: url}}"""
    out = {}
    import html as _h
    for u, y, a in DOSYA.findall(_h.unescape(html)):
        if not u.startswith('http'):
            u = 'https://tim.org.tr' + u
        out.setdefault(int(y), {})[int(a)] = u
    return out


def oku(icerik):
    """Excel'den {plaka: yıl_toplamı (bin $)}, Türkiye toplamı ve dolu ay sayısı."""
    import openpyxl
    ws = openpyxl.load_workbook(io.BytesIO(icerik), data_only=True, read_only=True).worksheets[0]
    satirlar = list(ws.iter_rows(values_only=True))
    bas = next(i for i, r in enumerate(satirlar) if r and norm(str(r[0] or '')) == 'iller')
    hdr = [norm(str(x or '')) for x in satirlar[bas]]
    kum = next(i for i, h in enumerate(hdr) if h.startswith('kumulatif'))
    aylar = [i for i in range(1, kum)]
    il, tr, dolu = {}, None, 0
    for r in satirlar[bas + 1:]:
        if not r or r[0] is None:
            continue
        ad = str(r[0]).strip()
        v = r[kum]
        if not isinstance(v, (int, float)):
            continue
        if norm(ad) == 'toplam':
            tr = float(v)
            dolu = sum(1 for i in aylar if isinstance(r[i], (int, float)) and r[i] > 0)
            continue
        p = il_plaka(ad)
        if p:
            il[p] = il.get(p, 0.0) + float(v)
    return il, tr, dolu


def topla(katalog, oturum, klasor=None):
    p = Paket('tim', 'TİM İhracat Rakamları', SAYFA, 'tim_')
    ayar = katalog.get('tim', {})
    html = getir(oturum, SAYFA).text
    linkler = baglantilar(html)
    if not linkler:  # sayfa bağlantıları tarayıcıda oluşturuyorsa
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            s = b.new_page(locale='tr-TR')
            s.goto(SAYFA, wait_until='networkidle', timeout=90000)
            linkler = baglantilar(s.content())
            b.close()
    if not linkler:
        raise RuntimeError('TİM sayfasında "İller Bazında Rakamlar" dosyası bulunamadı (sayfa yapısı değişmiş olabilir).')
    il_yil, tr_yil = {}, {}
    for y in sorted(linkler):
        if y < int(ayar.get('en_eski_yil', 2010)) or 12 not in linkler[y]:
            continue
        try:
            r = getir(oturum, linkler[y][12], timeout=90)
            il, tr, dolu = oku(r.content)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{y}: okunamadı ({str(e)[:120]})', hata=True)
            continue
        if dolu < 12:
            p.mesaj(f'{y}: Aralık dosyasında {dolu} ay dolu; alınmadı.')
            continue
        il_yil[y], tr_yil[y] = il, tr
        print(f'  {y}: {len(il)} il', flush=True)
    son = max(linkler)
    if 12 not in linkler[son]:
        p.mesaj(f'{son} yılı henüz tamamlanmadı (son dosya: {max(linkler[son])}. ay); yalnızca tam yıllar alındı.')
    g = {'kod': 'tim_ihracat', 'ad': 'İhracat', 'kategori': 'Ekonomi', 'birim': 'Bin $', 'kaynak': 'TİM',
         'aciklama': 'TİM il bazında ihracat, yıl toplamı. İhracat, ihracatçı firmanın kayıtlı olduğu ile yazılır; genel merkezi büyük şehirlerde olan firmalar nedeniyle bu iller yüksek görünür.',
         'toplanabilir': True, 'ondalik': 0, 'yon': 'yuksek_iyi'}
    p.kodlar.add(g['kod'])
    p.il_gosterge(g, il_yil, tr_yil, en_az_il=75)
    return p.yaz(klasor) if klasor else p.yaz()
