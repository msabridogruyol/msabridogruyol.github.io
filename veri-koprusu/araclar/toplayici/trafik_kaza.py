# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Trafik kazaları — Emniyet Genel Müdürlüğü (polis bölgesi) ve Jandarma Genel Komutanlığı (jandarma bölgesi) aylık bültenleri.

Her iki kurumun aylık "Trafik İstatistik Bülteni"nde "Trafik kaza ve sonuçlarının illere göre dağılımı" tablosu vardır:
il, ölümlü-yaralanmalı kaza, maddi hasarlı kaza (kolluğun tutanak tuttuğu), kaza yerinde ölü, yaralı.
Aralık bülteninin yıl toplamı tablosu okunur; iki kurumun toplamı ilin kolluk kayıtlı kaza sayısını verir.
Tarafların kendi aralarında tuttuğu tutanaklı maddi hasarlı kazalar bu sayılara dahil değildir (TRAMER kaydıdır).

Kaynaklar:
  EGM   https://www.trafik.gov.tr/istatistikler37  (son 12 ay listelenir; eski Aralık bültenleri adres kalıbıyla aranır)
  JGK   https://jandarma.gov.tr/<yıl>-yili-verileri → "<yıl> Aralık Ayı İstatistikleri" sayfası → PDF
"""
import datetime as dt
import html as _h
import re
from urllib.parse import urljoin

from ortak import Paket, getir, il_plaka, norm

EGM = 'https://www.trafik.gov.tr'
EGM_AYLIK = EGM + '/kurumlar/trafik.gov.tr/04-Istatistik/Aylik'
JGK = 'https://jandarma.gov.tr'
ILK_YIL = 2013
TAKMA = {'d bakir': 21, 'diyarbakir': 21, 'k maras': 46, 'g antep': 27, 's urfa': 63, 'a karahisar': 3, 'afyon': 3}


def il_bul(ad):
    n = norm(ad)
    return TAKMA.get(n) or il_plaka(ad)


def sayi(t):
    t = t.strip()
    if not re.fullmatch(r'\d{1,3}(\.\d{3})+|\d+', t):
        return None
    return int(t.replace('.', ''))


def il_tablolari(icerik):
    """PDF'teki il tabloları: [{plaka: (ölümlü-yaralanmalı, maddi hasarlı, ölü, yaralı)}] (sayfa başına bir tablo)."""
    import pypdfium2 as pdfium
    belge = pdfium.PdfDocument(icerik)
    out = []
    for i in range(len(belge)):
        metin = belge[i].get_textpage().get_text_range()
        if not re.search(r'İLLER', metin) or not re.search(r'Mad\.?\s*Has', metin):
            continue
        tablo, ad, sayilar = {}, [], []

        def bitir():
            if not ad or not sayilar:
                return
            pl = il_bul(ad[-1]) or (il_bul(' '.join(ad[-2:])) if len(ad) > 1 else None)
            if pl and len(sayilar) in (3, 4):
                v = sayilar if len(sayilar) == 4 else [sayilar[0], 0, sayilar[1], sayilar[2]]   # boş hücre: maddi hasarlı
                tablo.setdefault(pl, tuple(v))
        for tok in metin.split():
            v = sayi(tok)
            if v is None:
                if sayilar:
                    bitir()
                    ad, sayilar = [], []
                ad.append(tok)
            else:
                sayilar.append(v)
        bitir()
        if len(tablo) >= 70:
            out.append(tablo)
    return out


def yil_tablosu(icerik):
    """Aralık bülteninde aylık ve yıllık iki tablo vardır; yıllık olan toplamı büyük olandır."""
    ts = il_tablolari(icerik)
    if not ts:
        return None
    return max(ts, key=lambda t: sum(v[0] for v in t.values()))


def egm_adresleri(s):
    """{yıl: [aday adresler]} — listedeki Aralık bülteni + eski yıllar için bilinen ad kalıpları"""
    out = {}
    try:
        t = _h.unescape(getir(s, EGM + '/istatistikler37', timeout=60).text)
        for m in re.finditer(r'href="([^"]*/04-Istatistik/Aylik/(\d{4})12/[^"]+\.pdf)"', t, re.I):
            out.setdefault(int(m.group(2)), []).append(urljoin(EGM, m.group(1)))
    except Exception:  # noqa: BLE001
        pass
    for y in range(ILK_YIL, dt.date.today().year):
        yy = str(y)[2:]
        adlar = [f'Aralik-{y}', f'Aralik_{y}', 'ARALIK', f'ARALIK-{y}', f'ARALIK_{y}', f'Aralik{y}', f'Aralik{yy}', f'aralik{yy}',
                 f'Aralik-{yy}', f'aralik-{y}', f'aralik_{y}', 'Aralik', f'Aral%C4%B1k-{y}', f'Aral%C4%B1k_{y}', f'{y}-Aralik', f'Aralik-{y}(1)']
        adlar += [f'Aralik{yy}(1)', f'ARALIK{yy}', f'Aralik-{y}-1']
        out.setdefault(y, [])
        for k in (f'{y}12', f'{y}12(1)'):
            out[y] += [f'{EGM_AYLIK}/{k}/{a}.pdf' for a in adlar if f'{EGM_AYLIK}/{k}/{a}.pdf' not in out[y]]
    return out


def pdf_getir(s, adaylar):
    for u in adaylar:
        try:
            r = getir(s, u, timeout=60, deneme=1)
        except Exception:  # noqa: BLE001
            continue
        if r.status_code == 200 and r.content[:4] == b'%PDF':
            return u, r.content
    return None, None


def jgk_adresi(s, y):
    t = _h.unescape(getir(s, f'{JGK}/{y}-yili-verileri', timeout=60).text)
    m = re.search(r'href="([^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*' + str(y) + r'(?: Yılı)? Aralık Ayı', t)
    if not m:
        return None
    sayfa = urljoin(f'{JGK}/', m.group(1))
    t2 = _h.unescape(getir(s, sayfa, timeout=60).text)
    pdf = re.findall(r'href="([^"]+\.pdf)"', t2, re.I)
    pdf = [p for p in pdf if 'kurumlar/jandarma.gov.tr' in p] or pdf
    pdf = [p for p in pdf if re.search(r'trafik', p, re.I)] or [p for p in pdf if not re.search(r'asayi', p, re.I)]
    return urljoin(sayfa, pdf[0]) if pdf else None


def topla(katalog, s, klasor=None):
    p = Paket('trafik_kaza', 'Trafik İstatistik Bültenleri (Emniyet ve Jandarma)', EGM + '/istatistikler37', 'trafik_')
    egm, jgk = {}, {}
    for y, adaylar in sorted(egm_adresleri(s).items()):
        u, icerik = pdf_getir(s, adaylar)
        if not icerik:
            continue
        t = yil_tablosu(icerik)
        if t:
            egm[y] = t
        else:
            p.mesaj(f'EGM {y} Aralık bülteninde il tablosu okunamadı ({u}).', True)
    p.mesaj('EGM yılları: ' + (', '.join(map(str, sorted(egm))) or 'yok'))
    for y in range(ILK_YIL, dt.date.today().year):
        try:
            u = jgk_adresi(s, y)
        except Exception:  # noqa: BLE001
            u = None
        if not u:
            continue
        u, icerik = pdf_getir(s, [u])
        t = yil_tablosu(icerik) if icerik else None
        if t:
            jgk[y] = t
        elif icerik:
            p.mesaj(f'Jandarma {y} Aralık bülteninde il tablosu okunamadı ({u}).', True)
    p.mesaj('Jandarma yılları: ' + (', '.join(map(str, sorted(jgk))) or 'yok'))
    yillar = sorted(set(egm) & set(jgk))
    if not yillar:
        raise RuntimeError('Emniyet ve Jandarma bültenlerinin ortak yılı bulunamadı.')

    def seri(f):
        return {y: {pl: f(egm[y].get(pl, (0, 0, 0, 0)), jgk[y].get(pl, (0, 0, 0, 0))) for pl in range(1, 82)} for y in yillar}
    tr = lambda d: {y: sum(v.values()) for y, v in d.items()}  # noqa: E731
    ortak = {'kategori': 'Ulaşım', 'alttema': 'Trafik kazaları', 'kaynak': 'Emniyet Genel Müdürlüğü ve Jandarma Genel Komutanlığı',
             'toplanabilir': True, 'ondalik': 0, 'yon': 'dusuk_iyi'}
    not_ = (' Polis ve jandarma bölgelerinin toplamı (Emniyet Genel Müdürlüğü ve Jandarma Genel Komutanlığı aylık bültenleri, Aralık sayısının yıl toplamı).'
            ' Tarafların kolluk çağırmadan kendi aralarında tuttuğu kaza tespit tutanakları dahil değildir.')
    mh = seri(lambda a, b: a[1] + b[1])
    p.il_gosterge(dict(ortak, kod='trafik_maddi_hasarli', ad='Maddi hasarlı trafik kazası (kolluk kayıtlı)', birim='Kaza',
                       aciklama='Yalnızca maddi hasarın olduğu, kolluğun kayda geçirdiği trafik kazaları.' + not_), mh, tr(mh))
    top = seri(lambda a, b: a[0] + a[1] + b[0] + b[1])
    p.il_gosterge(dict(ortak, kod='trafik_kolluk_toplam', ad='Trafik kazası (kolluk kayıtlı, toplam)', birim='Kaza',
                       aciklama='Ölümlü-yaralanmalı ve maddi hasarlı kazaların toplamı.' + not_), top, tr(top))
    oran = {y: {pl: (top[y][pl] and round(100 * (egm[y].get(pl, (0, 0))[0] + egm[y].get(pl, (0, 0))[1]) / top[y][pl], 1)) or None
                for pl in range(1, 82)} for y in yillar}
    p.il_gosterge(dict(ortak, kod='trafik_polis_bolgesi_payi', ad='Trafik kazalarında polis bölgesinin payı', birim='%', ondalik=1,
                       toplanabilir=False, yon='notr',
                       aciklama='Kolluk kayıtlı kazaların yüzde kaçının polis bölgesinde (kent içi ağırlıklı) olduğu; kalanı jandarma bölgesidir (kırsal ve şehirlerarası yollar ağırlıklı).'
                       + not_), oran)
    return p.yaz(klasor) if klasor else p.yaz()
