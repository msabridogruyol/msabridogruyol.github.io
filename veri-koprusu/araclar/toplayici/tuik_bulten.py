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
    # kaba, bebek ve beş yaş altı ölüm hızları TÜİK veri tabanından (tuik_db) zaten alınıyor: burada yalnızca ölüm nedenleri
    (r'^olum ve olum nedeni', r'il ve secilmis olum nedenlerine gore olumler', 'Sağlık', 'Ölüm ve ölüm nedenleri', [
        (r'dolasim sistemi', 'olum_dolasim', 'Dolaşım sistemi hastalıklarından ölüm', 'Kişi', True, 'dusuk_iyi'),
        (r'tumor', 'olum_tumor', 'Tümörlerden (kanser dahil) ölüm', 'Kişi', True, 'dusuk_iyi'),
        (r'solunum sistemi', 'olum_solunum', 'Solunum sistemi hastalıklarından ölüm', 'Kişi', True, 'dusuk_iyi'),
        (r'endokrin|beslenme', 'olum_endokrin', 'Endokrin, beslenme ve metabolizma hastalıklarından ölüm', 'Kişi', True, 'dusuk_iyi'),
        (r'dissal yaralanma', 'olum_dissal', 'Dışsal yaralanma ve zehirlenmelerden ölüm', 'Kişi', True, 'dusuk_iyi')]),
]

# Ceza infaz kurumu il tabloları (TÜİK, 2011–2020; bülten 2020'den sonra yayımlanmadı). İl satırları erkek ve kadın olarak
# ayrı verilir, il toplamı yoktur: iki satır toplanır. Sütunlar suç türüdür. (tablo adı deseni, [(sütun deseni, kod, ad)])
CEZA_BULTEN = r'^ceza infaz'
CEZA = [
    (r'suc turu ve sucun islendigi ile gore ceza infaz kurumuna giren', [
        (r'^toplam', 'hukumlu_islendigi', 'Cezaevine giren hükümlü (suçun işlendiği ile göre)'),
        (r'^oldurme', 'hukumlu_oldurme', 'Cezaevine giren hükümlü: öldürme (suçun işlendiği il)'),
        (r'^yaralama', 'hukumlu_yaralama', 'Cezaevine giren hükümlü: yaralama (suçun işlendiği il)'),
        (r'^hirsizlik', 'hukumlu_hirsizlik', 'Cezaevine giren hükümlü: hırsızlık (suçun işlendiği il)'),
        (r'^dolandiricilik', 'hukumlu_dolandiricilik', 'Cezaevine giren hükümlü: dolandırıcılık (suçun işlendiği il)'),
        (r'^uyus ?turucu', 'hukumlu_uyusturucu', 'Cezaevine giren hükümlü: uyuşturucu suçları (suçun işlendiği il)')]),
    (r'daimi ikametgah ve suc turune gore ceza infaz kurumuna giren', [
        (r'^toplam', 'hukumlu_giren', 'Cezaevine giren hükümlü (ikamet iline göre)')]),
]


def ceza_oku(icerik, sutunlar):
    """{kod: {yıl: {plaka: değer}}}. Yıl, il sütununun solunda blok başlığıdır (2020, 2019 …); il satırı erkek,
    altındaki satır kadın sayısıdır. Aynı desene uyan birden çok sütun (ör. iki uyuşturucu sütunu) toplanır."""
    out = {}
    for _, rows in excel_sayfalar(icerik, 'a.xls'):
        rr = [[hucre_metin(c) if not isinstance(c, (int, float)) else c for c in (r or [])] for r in rows]
        bas = next((i for i, r in enumerate(rr) if len(r) > 3 and norm(str(r[3])).startswith('toplam')), None)
        if bas is None:
            continue
        gen = max(len(r) for r in rr)
        etiket = [norm(' '.join(str(rr[i][c]) for i in range(max(0, bas - 10), bas + 1) if c < len(rr[i]) and rr[i][c] not in ('', None)))
                  for c in range(gen)]
        kols = {kod: [c for c in range(3, gen) if re.search(desen, re.sub(r'^suc turu type of crime ', '', etiket[c]))] for desen, kod, _ in sutunlar}
        yil = None
        for i in range(bas + 1, len(rr)):
            r = rr[i]
            if r and isinstance(r[0], (int, float)) and 1990 < r[0] < 2100:
                yil = int(r[0])
                continue
            if yil is None or len(r) < 4 or not isinstance(r[1], str) or not r[1].strip():
                continue
            pl = il_plaka(r[1].strip())
            if not pl or not norm(str(r[2])).startswith('erkek'):
                continue
            k = rr[i + 1] if i + 1 < len(rr) else []
            for kod, cs in kols.items():
                if not cs:
                    continue
                t, var = 0, False
                for c in cs:
                    for row in (r, k):
                        v = sayi(row[c]) if c < len(row) else None
                        if v is not None:
                            t += v
                            var = True
                        elif c < len(row) and str(row[c]).strip() == '-':
                            var = True   # "-": sıfır
                if var:
                    out.setdefault(kod, {}).setdefault(yil, {})[pl] = t
    return out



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
    ceza(p, s, liste)
    return p.yaz(klasor) if klasor else p.yaz()


def ceza(p, s, liste):
    b = next(((i, t) for i, t in liste if re.search(CEZA_BULTEN, norm(t))), None)
    if not b:
        p.mesaj('Bülten bulunamadı: Ceza İnfaz Kurumu İstatistikleri', True)
        return
    d = bulten_tablolari(s, b[0]) or {}
    tablolar = (d.get('statisticalTables') or []) + (d.get('tables') or [])
    for tdesen, sutunlar in CEZA:
        t = next((x for x in tablolar if x.get('type') in ('xls', 'xlsx') and re.search(tdesen, norm(x.get('title', '')))), None)
        if not t:
            p.mesaj(f'{b[1]}: tablo bulunamadı ({tdesen}).', True)
            continue
        try:
            f = indir(s, PORTAL + t['url'] if t['url'].startswith('/') else t['url'])
            o = ceza_oku(f.content, sutunlar)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{b[1]}: tablo okunamadı ({str(e)[:80]})', True)
            continue
        for _, kod, ad in sutunlar:
            if kod not in o:
                p.mesaj(f'{ad}: tabloda bulunamadı.', True)
                continue
            yer = 'suçun işlendiği il' if 'islendigi' in tdesen else 'hükümlünün daimi ikametgâhının bulunduğu il'
            g = {'kod': 'tbl_' + kod, 'ad': ad, 'kategori': 'Adalet', 'alttema': 'Ceza infaz', 'birim': 'Kişi', 'ondalik': 0,
                 'toplanabilir': True, 'tur_kesin': True, 'yon': 'notr', 'kaynak': 'TÜİK',
                 'aciklama': f'Yıl içinde ceza infaz kurumuna giren hükümlüler; il: {yer}. Erkek ve kadın hükümlüler toplanmıştır. '
                             f'Kaynak: TÜİK {b[1]} bülteninin İBBS 3. düzey tablosu.'}
            # bülten 2020 döneminden sonra yayımlanmadı: son yıl 3 yıldan eskiyse seri güncellenmiyor olarak işaretlenir
            son = max(int(y) for y in o[kod])
            if son < __import__('datetime').date.today().year - 3:
                g['guncel_degil'] = son
            p.il_gosterge(g, o[kod], en_az_il=60)
        p.mesaj(f'{b[1]}: "{t.get("title", "")[:70]}" okundu ({sum(len(v) for v in o.values())} gösterge-yıl).')
