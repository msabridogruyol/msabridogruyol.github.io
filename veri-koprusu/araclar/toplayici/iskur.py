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


def _gruplar(rows, bas, son):
    """Başlık satırlarından (grup, alt) sütun eşleşmesi. Grup: ilk dolu üst başlık; alt: toplam/erkek/kadın."""
    grup, out = None, {}
    for c in range(1, max(len(r) for r in rows[bas:son + 1])):
        ust = hucre_metin(rows[bas][c] if c < len(rows[bas]) else None)
        if ust:
            n = norm(ust)
            grup = ('acik' if n.startswith('acik is') else 'yerlestirme' if n.startswith('ise yerlestirme') else
                    'kayitli' if 'kayitli' in n else 'basvuru' if 'basvuru' in n else 'hakeden' if 'hakeden' in n.replace(' ', '') or 'hak eden' in n else None)
        alt = ' '.join(norm(hucre_metin(rows[r][c] if c < len(rows[r]) else None)) for r in range(bas + 1, son + 1))
        cins = 'kadin' if alt.startswith('kadin') else 'erkek' if alt.startswith('erkek') else 'toplam' if alt.startswith('toplam') or not alt.strip() else None
        if grup and cins and (grup, cins) not in out:
            out[(grup, cins)] = c
    return out


def il_tablosu(rows):
    """{plaka: {(grup, cins): değer}}"""
    bas = next((i for i, r in enumerate(rows[:12]) if r and norm(hucre_metin(r[0])).startswith('iller')), None)
    if bas is None:
        return {}
    ilk = next(i for i in range(bas + 1, len(rows)) if rows[i] and il_plaka(hucre_metin(rows[i][0])))
    cols = _gruplar(rows, bas, ilk - 1)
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
    ('iskur_kayitli', ('kayitli', 'toplam'), 'İŞKUR\'a kayıtlı iş arayan', 'Yıl içinde İŞKUR\'a kayıtlı iş arayanlar.', 'dusuk_iyi'),
    ('iskur_kayitli_kadin', ('kayitli', 'kadin'), 'İŞKUR\'a kayıtlı iş arayan kadın', 'Yıl içinde İŞKUR\'a kayıtlı iş arayan kadınlar.', 'notr'),
    ('iskur_acik_is', ('acik', 'toplam'), 'Açık iş (İŞKUR)', 'İşverenlerin İŞKUR\'a bildirdiği işçi istemi.', 'yuksek_iyi'),
    ('iskur_yerlestirme', ('yerlestirme', 'toplam'), 'İŞKUR aracılığıyla işe yerleştirme', 'İŞKUR aracılığıyla işe yerleştirilenler.', 'yuksek_iyi'),
    ('iskur_odenek_basvuru', ('basvuru', 'toplam'), 'İşsizlik ödeneği başvurusu', 'İşsizlik sigortası ödeneği başvuru sayısı.', 'dusuk_iyi'),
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
