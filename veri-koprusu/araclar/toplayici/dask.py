# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""DASK (Doğal Afet Sigortaları Kurumu) — Zorunlu Deprem Sigortası, il bazında sigortalılık.

Kaynak: https://www.dask.gov.tr/tr/faaliyet-raporlari → her yılın faaliyet raporu (PDF) → "İller bazında sigortalılık oranları" tablosu
  il, ZDS kapsamındaki toplam konut, sigortalı konut, (yıla göre) prim, sigortalılık oranı.
Tablonun biçimi yıldan yıla değişir; il satırlarında ilk iki sayı her zaman toplam konut ve sigortalı konuttur.
Sigortalılık oranı bu ikisinden hesaplanır. Prim sütunu tanınabildiği yıllarda ortalama prim de verilir.
"""
import html as _h
import re
from urllib.parse import urljoin

from ortak import Paket, getir, il_plaka, norm

TABAN = 'https://www.dask.gov.tr'
LISTE = TABAN + '/tr/faaliyet-raporlari'
TAKMA = {'d bakir': 21, 'k maras': 46, 'g antep': 27, 's urfa': 63, 'afyon': 3}
ILK_YIL = 2008


def il_bul(ad):
    n = norm(ad)
    return TAKMA.get(n) or il_plaka(ad)


def sayi(t):
    t = t.strip()
    if re.fullmatch(r'\d{1,3}(\.\d{3})+(,\d+)?', t):
        return float(t.replace('.', '').replace(',', '.'))
    if re.fullmatch(r'\d+(,\d+)?', t):
        return float(t.replace(',', '.'))
    if re.fullmatch(r'\d+\.\d{1,2}', t):   # 49.7 gibi
        return float(t)
    return None


def raporlar(s):
    """{yıl: adres}"""
    t = _h.unescape(getir(s, LISTE, timeout=60).text)
    out = {}
    for m in re.finditer(r'href="([^"]+\.pdf)"[^>]*>(.*?)</a>', t, re.I | re.S):
        metin = re.sub(r'<[^>]+>', ' ', m.group(2))
        y = re.search(r'((?:19|20)\d{2})\s*yılına ait faaliyet raporu', metin, re.I)
        if y and int(y.group(1)) >= ILK_YIL:
            out.setdefault(int(y.group(1)), urljoin(LISTE, m.group(1)))
    return out


def il_tablosu(icerik):
    """{plaka: (toplam konut, sigortalı konut, prim|None)}"""
    import pypdfium2 as pdfium
    belge = pdfium.PdfDocument(icerik)
    out = {}
    for i in range(len(belge)):
        metin = belge[i].get_textpage().get_text_range()
        if not re.search(r'(İ|I)L(LER)?(E)? (BAZINDA|GÖRE|BAZLI) (ZDS |ZORUNLU DEPREM S(İ|I)GORTASI )?S(İ|I)GORTALILIK|S(İ|I)GORTALILIK ORANLARI.{0,20}(İ|I)LLER',
                         metin, re.I) and not (out and len(out) < 81):
            continue
        bulunan = 0
        for satir in metin.splitlines():
            m = re.match(r'\s*([A-Za-zÇĞİÖŞÜçğıöşüâÂ.\s]+?)\s+(\d[\d.,\s%]*)$', satir.strip())
            if not m:
                continue
            pl = il_bul(m.group(1))
            if not pl:
                continue
            ss = [sayi(x) for x in m.group(2).replace('%', ' ').split()]
            ss = [x for x in ss if x is not None]
            if len(ss) < 2 or not ss[0] or ss[1] > ss[0] * 1.05:
                continue
            prim = None
            if len(ss) == 4 and ss[3] <= 100:        # toplam, sigortalı, prim, oran
                prim = ss[2]
            elif len(ss) >= 5 and ss[2] <= 100:      # toplam, sigortalı, oran, teminat, prim, ...
                prim = ss[4]
            out.setdefault(pl, (ss[0], ss[1], prim))
            bulunan += 1
        if out and bulunan == 0 and len(out) >= 81:
            break
    return out


def topla(katalog, s, klasor=None):
    p = Paket('dask', 'DASK Zorunlu Deprem Sigortası İstatistikleri', LISTE, 'dask_')
    rl = raporlar(s)
    if not rl:
        raise RuntimeError('DASK faaliyet raporu bağlantıları bulunamadı.')
    veri = {}
    for y, u in sorted(rl.items()):
        try:
            r = getir(s, u, timeout=180)
            t = il_tablosu(r.content) if r.content[:4] == b'%PDF' else {}
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{y} raporu indirilemedi: {str(e)[:100]}', True)
            continue
        if len(t) >= 75:
            veri[y] = t
        else:
            p.mesaj(f'{y} raporunda il tablosu okunamadı ({len(t)} il).')
    p.mesaj('Okunan yıllar: ' + (', '.join(map(str, sorted(veri))) or 'yok'))
    ortak = {'kategori': 'Konut', 'alttema': 'Deprem sigortası', 'kaynak': 'DASK', 'kaynak_url': LISTE}
    not_ = ' DASK faaliyet raporlarındaki "İller bazında sigortalılık oranları" tablosu (yıl sonu).'
    topk = {y: {pl: v[0] for pl, v in t.items()} for y, t in veri.items()}
    sig = {y: {pl: v[1] for pl, v in t.items()} for y, t in veri.items()}
    oran = {y: {pl: round(100 * v[1] / v[0], 1) for pl, v in t.items() if v[0]} for y, t in veri.items()}
    tr = lambda d: {y: sum(v.values()) for y, v in d.items()}  # noqa: E731
    p.il_gosterge(dict(ortak, kod='dask_sigortalilik_orani', ad='Zorunlu deprem sigortası (DASK) sigortalılık oranı', birim='%', ondalik=1,
                       toplanabilir=False, yon='yuksek_iyi',
                       aciklama='Zorunlu Deprem Sigortası kapsamındaki konutların yüzde kaçının yürürlükte poliçesi olduğu.' + not_),
                  oran, {y: round(100 * tr(sig)[y] / tr(topk)[y], 1) for y in veri})
    p.il_gosterge(dict(ortak, kod='dask_sigortali_konut', ad='DASK sigortalı konut sayısı', birim='Konut', ondalik=0, toplanabilir=True, yon='yuksek_iyi',
                       aciklama='Yıl sonunda yürürlükte Zorunlu Deprem Sigortası poliçesi olan konut sayısı.' + not_), sig, tr(sig))
    p.il_gosterge(dict(ortak, kod='dask_kapsam_konut', ad='Zorunlu deprem sigortası kapsamındaki konut sayısı', birim='Konut', ondalik=0,
                       toplanabilir=True, yon='notr',
                       aciklama='DASK\'ın tapuya kayıtlı ve sigorta kapsamına giren konut sayısı tahmini (yuvarlanmış).' + not_), topk, tr(topk))
    prim = {y: {pl: round(v[2] / v[1], 1) for pl, v in t.items() if v[2] and v[1]} for y, t in veri.items()}
    prim = {y: d for y, d in prim.items() if len(d) >= 75 and 20 < sorted(d.values())[len(d) // 2] < 100000}
    if len(prim) >= 2:
        p.il_gosterge(dict(ortak, kod='dask_ortalama_prim', ad='Ortalama zorunlu deprem sigortası primi', birim='TL', ondalik=0,
                           toplanabilir=False, yon='notr',
                           aciklama='İldeki toplam ZDS priminin sigortalı konut sayısına bölümü (cari TL). Deprem riski, bina yapı tarzı ve yüzölçümüne göre değişir.'
                           + not_), prim)
    return p.yaz(klasor) if klasor else p.yaz()
