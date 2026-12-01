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


# Ayrıntı tabloları: (sayfa başlığı deseni, [(kod, ad, açıklama, yön, [toplanacak sütun desenleri])]).
# Sütun adı = birleşik üst başlık (sağa doğru devralınır) + alt başlıklar, normlu; örn. "lisans toplam".
EK = [
    (r'kayitli is arayanlarin ogrenim durumlarina gore', [
        ('iskur_arayan_yuksekogretim', 'Kayıtlı iş arayan yükseköğretim mezunu', 'Önlisans, lisans, yüksek lisans ve doktora mezunu kayıtlı iş arayanlar.', 'notr',
         [r'^onlisans toplam', r'^lisans toplam', r'^yuksek lisans toplam', r'^doktora toplam']),
        ('iskur_arayan_ilkogretim', 'Kayıtlı iş arayan ilköğretim mezunu', 'İlköğretim (ilkokul ve ortaokul) mezunu kayıtlı iş arayanlar.', 'notr', [r'^ilkogretim toplam'])]),
    (r'yas gruplarina ve illere gore yerlestirmeler', [
        ('iskur_yerlestirme_genc', 'Gençlerin (15-24) işe yerleştirilmesi', '15-24 yaş grubunda İŞKUR aracılığıyla işe yerleştirilenler.', 'yuksek_iyi', [r'^15 24 toplam'])]),
    (r'engellilere iliskin sayisal veriler', [
        ('iskur_engelli_calisan', 'Kontenjan kapsamında çalışan engelli', 'Kamu ve özel sektörde engelli kontenjanı kapsamında halen çalışan engelliler.', 'yuksek_iyi', [r'halen calisan engelli.* toplam$']),
        ('iskur_engelli_acik', 'Engelli açık kontenjanı', 'Doldurulmamış engelli kontenjanı (kamu ve özel).', 'dusuk_iyi', [r'acik kontenjan.* toplam$'])]),
    (r'iller bazinda issizlik sigortasi faaliyetleri', [
        ('iskur_odenek_hak', 'İşsizlik ödeneği hak kazanan', 'İşsizlik ödeneğine hak kazanan kişi sayısı.', 'dusuk_iyi', [r'hak kazan'])]),
    (r'illere gore aktif isgucu piyasasi programlari', [
        ('iskur_kursiyer', 'Mesleki eğitim kursiyeri', 'İŞKUR mesleki eğitim kurslarına katılanlar.', 'yuksek_iyi', [r'^mesleki egitim kur.* kursiyer sayisi toplam$']),
        ('iskur_isbasi', 'İşbaşı eğitim programı katılımcısı', 'İŞKUR işbaşı eğitim programlarına katılanlar.', 'yuksek_iyi', [r'^isbasi egitim prog.* katilimci sayisi toplam$'])]),
]


def ek_tablo(rows, tanimlar):
    """{plaka: {kod: değer}} — il satırları, birleşik başlıklı sütunlardan."""
    bas = next((i for i, r in enumerate(rows[:14]) if r and norm(hucre_metin(r[0])).startswith('iller')), None)
    if bas is None:
        return {}
    ilk = next((i for i in range(bas + 1, len(rows)) if rows[i] and il_plaka(hucre_metin(rows[i][0]))), None)
    if ilk is None:
        return {}
    gen = max(len(r) for r in rows[bas:ilk + 3])
    ust = rows[bas:ilk]
    dolu = []
    for j, r in enumerate(ust):
        sat, son = [], ''
        for c in range(gen):
            v = hucre_metin(r[c]) if c < len(r) and r[c] is not None else ''
            v = v.split('\n')[0].strip()
            if v and not re.fullmatch(r'provinces?', v, re.I):
                son = v
            # alt satırlar (erkek/kadın/toplam) devralınmaz, üst gruplar devralınır
            sat.append(v if (v or j == len(ust) - 1) else son)
        dolu.append(sat)
    etiket = [norm(' '.join(dolu[j][c] for j in range(len(dolu)) if dolu[j][c])) for c in range(gen)]
    out = {}
    for r in rows[ilk:]:
        if not r:
            continue
        pl = il_plaka(hucre_metin(r[0]))
        if not pl:
            continue
        for kod, _, _, _, desenler in tanimlar:
            top, n = 0.0, 0
            for d in desenler:
                c = next((i for i in range(1, gen) if re.search(d, etiket[i])), None)
                v = sayi(r[c]) if c is not None and c < len(r) else None
                if v is not None:
                    top += v
                    n += 1
            if n == len(desenler):
                out.setdefault(pl, {})[kod] = top
    return out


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
    for desen, tanimlar in EK:
        _, t = sayfa_bul(sayfalar, desen)
        if t:
            for p, v in ek_tablo(t, tanimlar).items():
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
    for _, tanimlar in EK:
        for kod, ad, ack, yon, _ in tanimlar:
            il_yil = {y: {pl: v.get(kod) for pl, v in d.items()} for y, d in veri.items()}
            if sum(1 for m in il_yil.values() if sum(1 for x in m.values() if x is not None) >= 75) == 0:
                continue
            p.kodlar.add(kod)
            p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'İstihdam', 'alttema': 'İŞKUR', 'birim': 'Kişi', 'kaynak': 'İŞKUR', 'toplanabilir': True,
                           'tur_kesin': True, 'ondalik': 0, 'yon': yon, 'aciklama': f'İŞKUR İstatistik Yıllığı, illere göre tablolar. {ack}'}, il_yil, None, en_az_il=75)
    for kod, anahtar, ad, ack, yon in GOSTERGELER:
        il_yil = {y: {pl: v.get(anahtar) for pl, v in d.items()} for y, d in veri.items()}
        p.kodlar.add(kod)
        p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'İstihdam', 'birim': 'Kişi', 'kaynak': 'İŞKUR', 'toplanabilir': True, 'ondalik': 0, 'yon': yon,
                       'aciklama': f'İŞKUR İstatistik Yıllığı, illere göre yıllık tablolar. {ack}'},
                      il_yil, None, en_az_il=75)
    return p.yaz(klasor) if klasor else p.yaz()
