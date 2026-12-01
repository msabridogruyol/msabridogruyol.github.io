# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""İŞKUR — il bazında açık iş, işe yerleştirme, kayıtlı iş arayan ve işsizlik ödeneği (yıllık).

Kaynak sayfa: https://www.iskur.gov.tr/kurumsal/istatistikler/istatistik-yilliklari/
  "<yıl> Yıllık Tabloları" (2003'ten bu yana; xlsx, xls ya da zip)
Okunan tablolar:
  "İllere göre genel çalışmalar": açık iş, işe yerleştirme, kayıtlı iş arayan (toplam ve kadın)
  "İller bazında işsizlik sigortası faaliyetleri": işsizlik ödeneği başvurusu
Tablo numaraları yıldan yıla değiştiği için sayfalar başlıklarına göre bulunur.
"""
import re

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka, norm, sayi, sayfa_bul

SAYFA = 'https://www.iskur.gov.tr/kurumsal/istatistikler/istatistik-yilliklari/'


def baglantilar(html):
    """{yıl: url} — 'Yıllık Tabloları' dosyaları."""
    import html as _h
    from urllib.parse import quote
    out = {}
    for href, metin in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', html, re.S | re.I):
        href = quote(_h.unescape(href), safe=':/?&=%#.,-_~')
        t = re.sub(r'<[^>]+>', ' ', metin)
        m = re.search(r'(\d{4})\s*Y[ıi]ll[ıi]k\s*Tablolar', t, re.I) or re.search(r'/(\d{4})-y[^/]*tablolar', href, re.I)
        if m and re.search(r'\.(xlsx?|zip)(\?|$)', href, re.I):
            u = href if href.startswith('http') else 'https://www.iskur.gov.tr' + href
            out.setdefault(int(m.group(1)), u)
    return out


def _grup(etiket):
    n = norm(etiket)
    if 'issizlik odenegi' in n or 'unemployment pay' in n or 'unemployment insurance' in n:
        return 'odenek_basvuru' if 'basvuru' in n else None
    if 'acik is' in n:
        return 'acik'
    if 'yerlestirme' in n:
        return 'yerlestirme'
    if 'kayitli issiz' in n:
        return 'issiz'
    if 'kayitli isgucu' in n:
        return 'isgucu'
    if 'kayitli' in n and ('arayan' in n or 'job seeker' in n):
        return 'arayan'
    return None


def _gruplar(rows, bas, ilk):
    """Başlık bloklarından {(grup, cins): sütun}. Blok: başlık satırlarından birinde dolu hücresi olan sütunla başlar
    (cinsiyet satırı hariç) ve bir sonraki blok başlangıcına kadar sürer."""
    genis = max(len(r) for r in rows[bas:ilk])
    hc = lambda r, c: hucre_metin(rows[r][c]) if c < len(rows[r]) else ''  # noqa: E731
    cz = lambda t: next((k for k in ('toplam', 'erkek', 'kadin') if norm(t).startswith(k)), None)  # noqa: E731
    cins_satir = next((r for r in range(ilk - 1, bas - 1, -1) if sum(1 for c in range(1, genis) if cz(hc(r, c))) >= 2), None)
    ust = [r for r in range(bas, cins_satir if cins_satir is not None else ilk)]
    out, grup = {}, None
    for c in range(1, genis):
        etiket = ' '.join(hc(r, c) for r in ust if hc(r, c))
        if etiket:
            grup = _grup(etiket)
        if not grup:
            continue
        if cins_satir is None:
            cins = 'toplam' if etiket else None
        else:
            cins = cz(hc(cins_satir, c))
        if cins and (grup, cins) not in out:
            out[(grup, cins)] = c
    return out


def il_tablosu(rows):
    """{plaka: {(grup, cins): değer}}"""
    bas = next((i for i, r in enumerate(rows[:12]) if r and norm(hucre_metin(r[0])).startswith('iller')), None)
    if bas is None:
        return {}
    ilk = next(i for i in range(bas + 1, len(rows)) if rows[i] and il_plaka(hucre_metin(rows[i][0])))
    cols = _gruplar(rows, bas, ilk)
    out = {}
    for r in rows[ilk:]:
        if not r:
            continue
        p = il_plaka(hucre_metin(r[0]))
        if not p:
            continue
        out[p] = {k: sayi(r[c]) for k, c in cols.items() if c < len(r)}
    return out


GOSTERGELER = [
    ('iskur_kayitli', ('arayan', 'toplam'), 'İŞKUR\'a kayıtlı iş arayan', 'İŞKUR\'a kayıtlı iş arayanlar (2021 öncesinde yayımlanmıyor).', 'dusuk_iyi'),
    ('iskur_kayitli_kadin', ('arayan', 'kadin'), 'İŞKUR\'a kayıtlı iş arayan kadın', 'İŞKUR\'a kayıtlı iş arayan kadınlar.', 'notr'),
    ('iskur_kayitli_issiz', ('issiz', 'toplam'), 'Kayıtlı işsiz (İŞKUR)', 'İŞKUR\'a kayıtlı işsizler, yıl sonu (yeni yıllıklarda "kayıtlı iş arayan" olarak yayımlanıyor).', 'dusuk_iyi'),
    ('iskur_kayitli_isgucu', ('isgucu', 'toplam'), 'Kayıtlı işgücü (İŞKUR)', 'İŞKUR\'a kayıtlı işgücü, yıl sonu.', 'notr'),
    ('iskur_acik_is', ('acik', 'toplam'), 'Açık iş (İŞKUR)', 'İşverenlerin İŞKUR\'a bildirdiği işçi istemi.', 'yuksek_iyi'),
    ('iskur_yerlestirme', ('yerlestirme', 'toplam'), 'İŞKUR aracılığıyla işe yerleştirme', 'İŞKUR aracılığıyla işe yerleştirilenler.', 'yuksek_iyi'),
    ('iskur_odenek_basvuru', ('odenek_basvuru', 'toplam'), 'İşsizlik ödeneği başvurusu', 'İşsizlik sigortası ödeneği başvuru sayısı.', 'dusuk_iyi'),
]


def yil_oku(icerik, ad=''):
    sayfalar = excel_sayfalar(icerik, ad)
    out = {}
    _, genel = sayfa_bul(sayfalar, r'illere gore genel calismalar')
    if genel:
        out.update(il_tablosu(genel))
    _, odenek = sayfa_bul(sayfalar, r'iller bazinda issizlik sigortasi')
    if odenek:
        for p, v in il_tablosu(odenek).items():
            out.setdefault(p, {}).update(v)
    return out


def topla(katalog, oturum, klasor=None):
    p = Paket('iskur', 'İŞKUR İstatistik Yıllıkları', SAYFA, 'iskur_')
    ayar = katalog.get('iskur', {})
    linkler = baglantilar(getir(oturum, SAYFA).text)
    if not linkler:
        raise RuntimeError('İŞKUR sayfasında "Yıllık Tabloları" dosyası bulunamadı (sayfa yapısı değişmiş olabilir).')
    veri = {}
    for y in sorted(linkler):
        if y < int(ayar.get('en_eski_yil', 2008)):
            continue
        try:
            r = getir(oturum, linkler[y], timeout=120)
            d = yil_oku(r.content, linkler[y].split('?')[0])
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{y}: okunamadı ({str(e)[:120]})', hata=True)
            continue
        if len(d) < 75:
            p.mesaj(f'{y}: il tablosu bulunamadı ya da eksik ({len(d)} il).')
            continue
        veri[y] = d
        print(f'  {y}: {len(d)} il, ' + ', '.join(sorted({k[0] for v in d.values() for k in v})), flush=True)
    for kod, anahtar, ad, ack, yon in GOSTERGELER:
        il_yil = {y: {pl: v.get(anahtar) for pl, v in d.items()} for y, d in veri.items()}
        p.kodlar.add(kod)
        p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'İstihdam', 'birim': 'Kişi', 'kaynak': 'İŞKUR', 'toplanabilir': True, 'ondalik': 0, 'yon': yon,
                       'aciklama': f'İŞKUR İstatistik Yıllığı, illere göre yıllık tablolar. {ack}'},
                      il_yil, None, en_az_il=75)
    return p.yaz(klasor) if klasor else p.yaz()
