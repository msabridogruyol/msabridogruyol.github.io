# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TÜİK haber bültenlerinin il tabloları — Veri Portalı'nda veri seti olarak bulunmayan il göstergeleri.

Veri Portalı'nın bülten arayüzü (veriportali.tuik.gov.tr/api/tr/press):
  /api/tr/press?text=            bütün bültenlerin son sayıları [{id, title, ...}]
  /api/tr/press/<id>             bülten: period, tables / statisticalTables [{type, title, url}], previousPresses
Her bülten tek bir dönemi kapsar; önceki dönemler previousPresses'teki bültenlerden okunur.
Tablolar Excel'dir (çoğu eski .xls). İl satırları il adından tanınır; sütunlar başlık satırlarındaki adlardan
(TANIM'daki desenlerle) seçilir. Yıl: sütun başlığında yıl varsa o, yoksa sayfa adındaki yıl, yoksa bültenin dönemi.
"""
import re

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka, norm, sayi

PORTAL = 'https://veriportali.tuik.gov.tr'
BAS = {'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json', 'Accept-Language': 'tr'}

# (bülten adı deseni, tablo adı deseni, tema, alt tema, [(sütun deseni (norm), kod, gösterge adı, birim, toplanabilir, yön)])
TANIM = [
    (r'^ic goc istatistikleri', r'illerin aldigi goc verdigi goc net goc', 'Nüfus', 'Göç ve doğum yeri', [
        (r'aldigi goc', 'goc_alinan', 'İllerin aldığı göç', 'Kişi', True, 'notr'),
        (r'verdigi goc', 'goc_verilen', 'İllerin verdiği göç', 'Kişi', True, 'notr'),
        (r'^net goc$|net goc(?! hizi)', 'goc_net', 'Net göç', 'Kişi', True, 'yuksek_iyi'),
        (r'net goc hizi', 'goc_net_hiz', 'Net göç hızı', '‰', False, 'yuksek_iyi')]),
    (r'^sinema', r'illere gore sinemalarda gosterilen film ve seyirci', 'Kültür', 'Sinema ve tiyatro', [
        (r'seyirci', 'sinema_seyirci', 'Sinema seyirci sayısı', 'Kişi', True, 'notr')]),
    (r'^sinema', r'illere gore tiyatrolarda oynanan eser gosteri ve seyirci', 'Kültür', 'Sinema ve tiyatro', [
        (r'seyirci', 'tiyatro_seyirci', 'Tiyatro seyirci sayısı', 'Kişi', True, 'notr'),
        (r'gosteri', 'tiyatro_gosteri', 'Tiyatro gösteri sayısı', 'Gösteri', True, 'notr')]),
    (r'^kutuphane istatistikleri', r'illere gore halk kutuphaneleri', 'Kültür', 'Kütüphaneler', [
        (r'^kutuphane sayisi|^halk kutuphanesi sayisi|^kutuphane$', 'halk_kutuphane', 'Halk kütüphanesi sayısı', 'Kütüphane', True, 'notr'),
        (r'yararlanan', 'kutuphane_yararlanan', 'Halk kütüphanelerinden yararlanan kişi', 'Kişi', True, 'notr'),
        (r'kayitli uye', 'kutuphane_uye', 'Halk kütüphanesi kayıtlı üye', 'Kişi', True, 'notr'),
        (r'^kitap|kitap sayisi', 'kutuphane_kitap', 'Halk kütüphanelerindeki kitap', 'Kitap', True, 'notr')]),
    (r'^kulturel miras', r'illere gore muze eser ve ziyaretci', 'Kültür', 'Müzeler ve kültürel miras', [
        (r'muze sayisi|^muze$', 'muze', 'Müze sayısı', 'Müze', True, 'notr'),
        (r'ziyaretci', 'muze_ziyaretci', 'Müze ziyaretçi sayısı', 'Kişi', True, 'notr')]),
    (r'^olum ve olum nedeni', r'illere gore kaba olum hizi', 'Sağlık', 'Ölüm ve ölüm nedenleri', [
        (r'^(19|20)\d\d', 'kaba_olum_hizi', 'Kaba ölüm hızı', '‰', False, 'dusuk_iyi')]),
    (r'^olum ve olum nedeni', r'illere gore bebek olum hizi', 'Sağlık', 'Ölüm ve ölüm nedenleri', [
        (r'^(19|20)\d\d', 'bebek_olum_hizi', 'Bebek ölüm hızı', '‰', False, 'dusuk_iyi')]),
    (r'^olum ve olum nedeni', r'illere gore bes yas alti olum hizi', 'Sağlık', 'Ölüm ve ölüm nedenleri', [
        (r'^(19|20)\d\d', 'bes_yas_alti_olum_hizi', 'Beş yaş altı ölüm hızı', '‰', False, 'dusuk_iyi')]),
    (r'^olum ve olum nedeni', r'il ve secilmis olum nedenlerine gore olumler', 'Sağlık', 'Ölüm ve ölüm nedenleri', [
        (r'dolasim sistemi', 'olum_dolasim', 'Dolaşım sistemi hastalıklarından ölüm', 'Kişi', True, 'dusuk_iyi'),
        (r'tumor', 'olum_tumor', 'Tümörlerden (kanser dahil) ölüm', 'Kişi', True, 'dusuk_iyi'),
        (r'solunum sistemi', 'olum_solunum', 'Solunum sistemi hastalıklarından ölüm', 'Kişi', True, 'dusuk_iyi'),
        (r'endokrin|beslenme', 'olum_endokrin', 'Endokrin, beslenme ve metabolizma hastalıklarından ölüm', 'Kişi', True, 'dusuk_iyi'),
        (r'dissal yaralanma', 'olum_dissal', 'Dışsal yaralanma ve zehirlenmelerden ölüm', 'Kişi', True, 'dusuk_iyi')]),
    (r'^ceza infaz', r'daimi ikametgah ve suc turune gore ceza infaz kurumuna giren', 'Adalet ve güvenlik', 'Ceza infaz', [
        (r'^toplam|toplam$', 'hukumlu_giren', 'Ceza infaz kurumuna giren hükümlü (ikamet iline göre)', 'Kişi', True, 'dusuk_iyi')]),
]


def bultenler(liste):
    return [(b['id'], b.get('title', '')) for b in liste if b.get('id')]


def yil_of(s):
    ys = re.findall(r'(20\d\d)', str(s or ''))
    return int(ys[-1]) if ys else None


def tablo_oku(icerik, varsayilan_yil, sutunlar):
    """{kod: {yıl: {plaka: değer}}} — sayfaların il satırlarından."""
    out = {}
    for sayfa, rows in excel_sayfalar(icerik, 'a.xls'):
        rr = [[hucre_metin(c) if not isinstance(c, (int, float)) else c for c in (r or [])] for r in rows]
        # il sütunu ve ilk il satırı
        ic = bas = None
        for i, r in enumerate(rr):
            for c in range(min(3, len(r))):
                if isinstance(r[c], str) and r[c] and il_plaka(re.sub(r'^TR\w+\s*', '', r[c]).strip()):
                    ic, bas = c, i
                    break
            if bas is not None:
                break
        if bas is None:
            continue
        gen = max(len(r) for r in rr[bas:bas + 5])
        # sütun adları: başlık satırları birleştirilir; boş üst hücre soldaki dolu hücreyi devralır (birleşik hücre)
        etiket = []
        for c in range(gen):
            parca, yil = [], None
            for r in rr[max(0, bas - 6):bas]:
                v = r[c] if c < len(r) else ''
                if v not in ('', None):
                    parca.append(str(v))
                k = c   # birleşik üst hücre: soldaki ilk dolu hücre
                while k > ic and (k >= len(r) or r[k] in ('', None)):
                    k -= 1
                if k > ic:
                    w = str(r[k]).strip()
                    if re.fullmatch(r'((19|20)\d\d)(\.0)?\s*(\([^)]*\))?|20\d\d\s*[-–/]\s*20\d\d', w):
                        yil = yil_of(w)
            etiket.append((norm(' '.join(parca)), yil))
        sayfa_yil = yil_of(sayfa)
        # Uzun biçim: yıl, il sütununun solunda blok başlığı olarak yazılır (ör. 2025 / Türkiye / Adana ...)
        blok, cur = {}, None
        for i, r in enumerate(rr):
            for c in range(min(ic, len(r))):
                w = str(r[c]).strip()
                if re.fullmatch(r'(19|20)\d\d(\.0)?', w):
                    cur = int(float(w))
            blok[i] = cur
        for desen, kod, *_ in sutunlar:
            kols = [(c, y) for c, (e, y) in enumerate(etiket) if c > ic and e and re.search(desen, e)]
            if not kols:
                continue
            yilli = len({y for _, y in kols if y}) > 1
            if not yilli:
                kols = kols[:1]
            for c, y in kols:
                for i in range(bas, len(rr)):
                    r = rr[i]
                    yy = (y if yilli else None) or blok.get(i) or sayfa_yil or varsayilan_yil
                    if len(r) <= max(c, ic) or not isinstance(r[ic], str):
                        continue
                    pl = il_plaka(re.sub(r'^TR\w+\s*', '', r[ic]).strip())
                    v = sayi(r[c])
                    if pl and v is not None:
                        out.setdefault(kod, {}).setdefault(yy, {}).setdefault(pl, v)
    return out


def indir(s, url, deneme=4):
    """TÜİK yoğunlukta dosya yerine "Yönlendiriliyor..." HTML sayfası döndürür: bekleyip yeniden dener."""
    import time
    for i in range(deneme):
        f = getir(s, url, timeout=120, headers={'X-Requested-With': 'XMLHttpRequest'})
        if f.status_code == 200 and not f.content.lstrip()[:15].lower().startswith((b'<!doctype', b'<html')):
            return f
        time.sleep(6 + 4 * i)
    raise RuntimeError('dosya yerine yönlendirme sayfası geldi (sunucu yoğun)')


def bulten_tablolari(s, bid):
    r = getir(s, f'{PORTAL}/api/tr/press/{bid}', headers=BAS, timeout=60)
    if r.status_code != 200:
        return None
    d = r.json().get('data') or {}
    return d


def topla(katalog, s, klasor=None):
    p = Paket('tuik_bulten', 'TÜİK Haber Bültenleri İl Tabloları', PORTAL, 'tbl_')
    en_cok = int((katalog.get('tuik_bulten') or {}).get('en_cok_donem', 8))
    r = getir(s, PORTAL + '/api/tr/press?text=', headers=BAS, timeout=60)
    if r.status_code != 200:
        raise RuntimeError(f'Bülten listesi alınamadı (HTTP {r.status_code})')
    liste = bultenler(r.json().get('data') or [])
    veri = {}
    for bdesen, tdesen, tema, alt, sutunlar in TANIM:
        b = next(((i, t) for i, t in liste if re.search(bdesen, norm(t))), None)
        if not b:
            p.mesaj(f'Bülten bulunamadı: {bdesen}', True)
            continue
        ilk = bulten_tablolari(s, b[0])
        if not ilk:
            continue
        onceki = []
        for x in ilk.get('previousPresses') or []:
            if isinstance(x, dict):
                m = re.search(r'/press/(\d+)', x.get('url') or '')
                if x.get('id') or m:
                    onceki.append(x.get('id') or m.group(1))
        donemler = [b[0]] + onceki[:en_cok - 1]
        okunan = 0
        for bid in donemler:
            d = ilk if bid == b[0] else bulten_tablolari(s, bid)
            if not d:
                continue
            # istatistiksel tablolar (uzun seri) önce: bülten içi tablolar çoğunlukla yalnızca son dönemi içerir
            tablolar = (d.get('statisticalTables') or []) + (d.get('tables') or [])
            t = next((x for x in tablolar if x.get('type') in ('xls', 'xlsx') and re.search(tdesen, norm(x.get('title', '')))), None)
            if not t:
                continue
            try:
                f = indir(s, PORTAL + t['url'] if t['url'].startswith('/') else t['url'])
                o = tablo_oku(f.content, yil_of(d.get('period')) or yil_of(t.get('title')), sutunlar)
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{b[1]} ({d.get("period")}): tablo okunamadı ({str(e)[:80]})')
                continue
            if o:
                okunan += 1
            for kod, yv in o.items():
                for y, m in yv.items():
                    hedef = veri.setdefault(kod, {}).setdefault(y, {})
                    for pl, v in m.items():
                        hedef.setdefault(pl, v)   # yeni bülten önce okunur: düzeltilmiş değer kalır
        p.mesaj(f'{b[1]}: {okunan} dönem okundu.')
        for desen, kod, ad, birim, top, yon in sutunlar:
            if kod not in veri:
                p.mesaj(f'{ad}: tabloda bulunamadı.', True)
                continue
            g = {'kod': 'tbl_' + kod, 'ad': ad, 'kategori': tema, 'alttema': alt, 'birim': birim, 'ondalik': 0 if top else 1,
                 'toplanabilir': top, 'tur_kesin': True, 'yon': yon, 'kaynak': 'TÜİK',
                 'aciklama': f'TÜİK {b[1]} bülteninin il tablosu.'}
            p.il_gosterge(g, veri[kod], en_az_il=60)
    return p.yaz(klasor) if klasor else p.yaz()
