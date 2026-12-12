# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Hazine ve Maliye Bakanlığı Muhasebat Genel Müdürlüğü — mahalli idarelerin il bazında bütçe giderleri.

Kaynak: muhasebat.hmb.gov.tr › Mahalli İdareler Alt Sektörü Mali İstatistikleri › <yıl> Genel Yönetim Bütçe İstatistikleri
  › Bütçe Gider Tabloları › "Genel Yönetim Bütçe Giderleri Kurumsal" (xls)
Bu tabloda belediyeler ve bağlı idareler ile il özel idarelerinin giderleri il il, çeyrek dönemler ve yıl toplamı olarak yer alır (bin TL).
Site bir WordPress API'si üzerinden çalışır: /portal/v2/pages?slug=… sayfa içeriği, /portal/v2/files?name=…&id=… dosya listesi.
Yalnızca dört çeyreği de yayımlanmış yıllar alınır.
"""
import re
from urllib.parse import quote

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka, norm, sayi

TABAN = 'https://muhasebat.hmb.gov.tr'
SAYFA = 'mahalli-idareler-alt-sektoru-mali-istatistikleri'
KAYNAK = 'Hazine ve Maliye Bakanlığı (Muhasebat)'


def yil_dosyalari(s):
    """{yıl: kurumsal gider xls adresi}"""
    r = getir(s, f'{TABAN}/portal/v2/pages?slug={SAYFA}', timeout=60)
    c = r.json()[0]['content']['rendered']
    out = {}
    # "<yıl> Yılı Genel Yönetim Bütçe İstatistikleri" bölümünün hemen ardından gelen "Bütçe Gider Tabloları" kimliği
    for m in re.finditer(r'data-name="(\d{4}) Yılı Genel Yönetim Bütçe [İi]statistikleri" data-id="\d+".*?data-name="Bütçe Gider Tabloları" data-id="(\d+)"', c, re.S):
        y, kid = int(m.group(1)), m.group(2)
        try:
            f = getir(s, f'{TABAN}/portal/v2/files?name={quote("Bütçe Gider Tabloları")}&id={kid}', timeout=60).json().get('content', '')
        except Exception:  # noqa: BLE001
            continue
        ln = [h for h in re.findall(r'href="([^"]+\.xlsx?)"', f) if re.search(r'kurumsal', h, re.I)]
        if ln:
            out[y] = ln[0]
    return out


def bolum_dosyalari(s, slug, bolum):
    """Sayfadaki her '<yıl> Yılı …' başlığının altındaki <bolum> listesinin dosyaları: {yıl: [(ad, url)]}"""
    c = getir(s, f'{TABAN}/portal/v2/pages?slug={slug}', timeout=60).json()[0]['content']['rendered']
    adlar = re.findall(r'data-name="([^"]+)" data-id="(\d+)"', c)
    out, yil = {}, None
    for ad, kid in adlar:
        m = re.match(r'^(\d{4}) Yılı', ad)
        if m:
            yil = int(m.group(1))
            continue
        if yil and ad.strip() == bolum and yil not in out:
            try:
                f = getir(s, f'{TABAN}/portal/v2/files?name={quote(bolum)}&id={kid}', timeout=60).json()
                f = f.get('content', '') if isinstance(f, dict) else ''
            except Exception:  # noqa: BLE001
                continue
            out[yil] = [(re.sub(r'<[^>]+>', '', t).strip(), h) for h, t in re.findall(r'href="([^"]+\.xlsx?)"[^>]*>(.*?)</a>', f, re.S)]
    return out


def il_tablo(icerik, sayfa_desen):
    """İl satırlı tablo: {sütun_adı(norm): {plaka: değer}}. sayfa_desen: yıl sonu sayfası (ör. 'aralik', 'iv donem')."""
    sayfalar = excel_sayfalar(icerik)
    rows = next((r for n, r in sayfalar if re.search(sayfa_desen, norm(n))), None)
    if rows is None and re.search(r'iv', sayfa_desen):
        # 2011 dosyasında yıl sonu sayfası "VI.DÖNEM" diye yazılmış (IV yerine)
        rows = next((r for n, r in sayfalar if re.search(r'^vi\W*donem', norm(n))), None)
    if rows is None:
        return None
    ilk = None

    def ilp(h):
        return il_plaka(h) if h and re.search(r'[^\W\d_]', h) else None
    for i, r in enumerate(rows):
        hs = [hucre_metin(x) for x in r[:3]]
        if any(ilp(h) for h in hs):
            ilk = i
            break
    if ilk is None:
        return None
    ad_sut = next(j for j in range(3) if ilp(hucre_metin(rows[ilk][j])))
    # başlık: il satırlarından önceki, metin içeren en yakın satır(lar)
    baslik = {}
    for r in rows[max(0, ilk - 4):ilk]:
        for j, x in enumerate(r):
            m = norm(hucre_metin(x))
            # dönem etiketleri ("ocak-eylül" vb.) bazı yıllarda başlığın üstüne denk gelir: sütun adına katılmaz
            if m and j > ad_sut and not re.fullmatch(r'[\d ]+|bin tl|ocak (mart|haziran|eylul|aralik)( donemi?)?|\d{4} yili.*', m):
                baslik[j] = (baslik.get(j, '') + ' ' + m).strip()
    out = {}
    for r in rows[ilk:]:
        if len(r) <= ad_sut:
            continue
        pl = ilp(hucre_metin(r[ad_sut]))
        if not pl:
            continue
        for j, b in baslik.items():
            v = sayi(r[j]) if j < len(r) else None
            if v is not None:
                out.setdefault(b, {})[pl] = v
    return out


def sutun(tablo, *desenler):
    for b, v in (tablo or {}).items():
        if all(re.search(d, b) for d in desenler):
            return v
    return None


def kurumsal_oku(icerik):
    """{'bel': {plaka: toplam}, 'ioi': {plaka: toplam}}, tam_yil(bool)"""
    sayfalar = excel_sayfalar(icerik)
    rows = sayfalar[0][1]
    # 2015 ve sonrası: çeyrek sütunları + TOPLAM; 2012–2014: birikimli sütunlar (Ocak-Mart … Ocak-Aralık), yıllık toplam Ocak-Aralık
    bas = next((i for i, r in enumerate(rows[:15]) if any(norm(hucre_metin(x)) in ('toplam', 'ocak aralik') for x in r)), None)
    if bas is None:
        raise ValueError('başlık satırı (TOPLAM ya da Ocak-Aralık) bulunamadı')
    h = [norm(hucre_metin(x)) for x in rows[bas]]
    ti = h.index('toplam') if 'toplam' in h else h.index('ocak aralik')
    ceyrek = [i for i, x in enumerate(h) if x and x != 'toplam' and i < ti] if h[ti] == 'toplam' else []
    out, bolum, tam = {'bel': {}, 'ioi': {}}, None, True
    for r in rows[bas + 1:]:
        if len(r) <= ti:
            continue
        ad = hucre_metin(r[1]).strip() if len(r) > 1 else ''
        n = norm(ad)
        if re.match(r'^i\s*belediyeler', n):
            bolum = 'bel'
            tam = all(sayi(r[i]) not in (None, 0) for i in ceyrek) and sayi(r[ti]) not in (None, 0)
            continue
        if re.match(r'^ii\s*il ozel', n):
            bolum = 'ioi'
            continue
        if re.match(r'^iii\s', n) or n.startswith('mahalli idareler konsol'):
            bolum = None
            continue
        if bolum:
            pl = il_plaka(ad)
            v = sayi(r[ti])
            if pl and v is not None:
                out[bolum][pl] = v
    return out, tam


def topla(katalog, s, klasor=None):
    p = Paket('muhasebat', 'Muhasebat Mahalli İdareler Bütçe İstatistikleri', f'{TABAN}/{SAYFA}', 'mhs_')
    dosya = yil_dosyalari(s)
    p.mesaj(f'{len(dosya)} yılın kurumsal gider tablosu bulundu: {", ".join(str(y) for y in sorted(dosya))}.')
    bel, ioi = {}, {}
    for y, u in sorted(dosya.items()):
        try:
            d, tam = kurumsal_oku(getir(s, u, timeout=120).content)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{y}: tablo okunamadı ({str(e)[:80]})', True)
            continue
        if not tam:
            p.mesaj(f'{y}: yıl henüz tamamlanmadı (dört çeyrek yok); alınmadı.')
            continue
        if len(d['bel']) >= 75:
            bel[y] = d['bel']
        if len(d['ioi']) >= 40:
            ioi[y] = d['ioi']
    il_merkezi_ve_mahalli(s, p)
    ortak = {'kategori': 'Ekonomi', 'alttema': 'Yerel yönetim bütçeleri', 'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0,
             'birim': 'Bin TL', 'yon': 'notr'}
    p.il_gosterge(dict(ortak, kod='mhs_belediye_gider', ad='Belediye bütçe giderleri',
                       aciklama='İldeki belediyeler (büyükşehir, il, ilçe, belde) ve bağlı idarelerinin yıllık bütçe giderleri toplamı, cari fiyatlarla.'),
                  bel, {y: sum(v.values()) for y, v in bel.items()})
    p.il_gosterge(dict(ortak, kod='mhs_ioi_gider', ad='İl özel idaresi bütçe giderleri',
                       aciklama='İl özel idaresinin yıllık bütçe giderleri (yalnızca büyükşehir olmayan 51 ilde il özel idaresi vardır), cari fiyatlarla.'),
                  ioi, {y: sum(v.values()) for y, v in ioi.items()}, en_az_il=40)
    return p.yaz(klasor) if klasor else p.yaz()


def il_merkezi_ve_mahalli(s, p):
    """İller itibarıyla merkezi yönetim (gider, gelir, vergi tahakkuk/tahsilat) ve mahalli idareler (gelir, gider) tabloları."""
    seri = {}  # kod -> {yıl: {plaka: değer}}

    def ekle(kod, y, d):
        if d and len(d) >= 75:
            seri.setdefault(kod, {})[y] = d

    for bolum, isler in (('Bütçe Gider Tabloları', [('gider', r'giderleri')]),
                         ('Bütçe Gelir Tabloları', [('vergi', r'vergi gelirleri'), ('gelir', r'butce gelirleri tahs')])):
        try:
            dosya = bolum_dosyalari(s, 'iller-itibariyle-merkezi-yonetim-butce-istatistikleri-2004-2026', bolum)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'İller itibarıyla merkezi yönetim ({bolum}) listesi alınamadı: {str(e)[:80]}', True)
            continue
        for y, ls in sorted(dosya.items()):
            for tur, desen in isler:
                u = next((h for a, h in ls if re.search(desen, norm(a))), None)
                if not u:
                    continue
                try:
                    tb = il_tablo(getir(s, u, timeout=120).content, r'^aralik')
                except Exception as e:  # noqa: BLE001
                    p.mesaj(f'{y} {tur}: okunamadı ({str(e)[:60]})', True)
                    continue
                if tb is None:
                    continue  # yıl tamamlanmadı (Aralık sayfası yok)
                if tur == 'gider':
                    ekle('mhs_mb_gider', y, sutun(tb, r'^toplam'))
                    ekle('mhs_mb_sermaye', y, sutun(tb, r'sermaye gider'))
                    ekle('mhs_mb_personel', y, sutun(tb, r'pers'))
                elif tur == 'vergi':
                    tah, tsl = sutun(tb, r'tahakkuk'), sutun(tb, r'tahsilat')
                    ekle('mhs_vergi_tahakkuk', y, tah)
                    ekle('mhs_vergi_tahsilat', y, tsl)
                    if tah and tsl:
                        ekle('mhs_vergi_oran', y, {pl: tsl[pl] / tah[pl] * 100 for pl in tsl if tah.get(pl)})
                else:
                    ekle('mhs_mb_gelir', y, sutun(tb, r'merkezi butce'))
    for bolum, tur in (('Bütçe Gelir Tabloları', 'mgelir'), ('Bütçe Gider Tabloları', 'mgider')):
        try:
            dosya = bolum_dosyalari(s, 'iller-itibariyle-mahalli-yonetim-butce-istatistikleri-2006-2026', bolum)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'İller itibarıyla mahalli idareler ({bolum}) listesi alınamadı: {str(e)[:80]}', True)
            continue
        for y, ls in sorted(dosya.items()):
            u = next((h for a, h in ls if re.search(r'mahalli', norm(a))), ls[0][1] if ls else None)
            if not u:
                continue
            try:
                tb = il_tablo(getir(s, u, timeout=120).content, r'^iv\W*donem')
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{y} mahalli {tur}: okunamadı ({str(e)[:60]})', True)
                continue
            if tb is None:
                continue
            if tur == 'mgelir':
                ekle('mhs_mi_gelir', y, sutun(tb, r'^butce gelirleri'))
                ekle('mhs_mi_vergi', y, sutun(tb, r'^vergi gelirleri'))
            else:
                ekle('mhs_mi_gider', y, sutun(tb, r'^butce giderleri') or sutun(tb, r'^toplam'))
    TANIM = {
        'mhs_vergi_tahakkuk': ('Genel bütçe vergi tahakkuku', 'Vergi gelirleri', 'yuksek', True, 'İlde tahakkuk eden genel bütçe vergi gelirleri (geçmiş yıllardan devreden dahil, yıl sonu birikimli), bin TL.'),
        'mhs_vergi_tahsilat': ('Genel bütçe vergi tahsilatı', 'Vergi gelirleri', 'yuksek', True, 'İlde tahsil edilen genel bütçe vergi gelirleri (yıl sonu birikimli), bin TL. Şirket merkezleri nedeniyle büyük illerde yüksektir.'),
        'mhs_vergi_oran': ('Vergi tahsilat oranı', 'Vergi gelirleri', 'yuksek', False, 'Tahsilatın tahakkuka oranı (%), yıl sonu birikimli.'),
        'mhs_mb_gider': ('Merkezi yönetim bütçe harcaması (ilde)', 'Merkezi yönetim', 'notr', True, 'Merkezi yönetim bütçesinden ilde yapılan harcamalar, bin TL.'),
        'mhs_mb_sermaye': ('Merkezi yönetim sermaye (yatırım) harcaması', 'Merkezi yönetim', 'yuksek', True, 'Merkezi yönetim bütçesinden ilde yapılan sermaye giderleri (kamu yatırımları), bin TL.'),
        'mhs_mb_personel': ('Merkezi yönetim personel harcaması (ilde)', 'Merkezi yönetim', 'notr', True, 'İldeki kamu personeline yapılan merkezi bütçe personel giderleri, bin TL.'),
        'mhs_mb_gelir': ('Merkezi yönetim bütçe geliri (ilden)', 'Merkezi yönetim', 'notr', True, 'İlden elde edilen merkezi yönetim bütçe gelirleri (tahsilat), bin TL.'),
        'mhs_mi_gelir': ('Mahalli idareler bütçe gelirleri', 'Yerel yönetim bütçeleri', 'notr', True, 'İldeki mahalli idarelerin (belediyeler, il özel idaresi, bağlı idareler) yıllık bütçe gelirleri, bin TL.'),
        'mhs_mi_vergi': ('Mahalli idareler vergi gelirleri', 'Yerel yönetim bütçeleri', 'yuksek', True, 'Mahalli idarelerin kendi topladığı vergi gelirleri (emlak vergisi vb.), bin TL.'),
        'mhs_mi_gider': ('Mahalli idareler bütçe giderleri', 'Yerel yönetim bütçeleri', 'notr', True, 'İldeki mahalli idarelerin yıllık bütçe giderleri, bin TL.'),
    }
    for kod, (ad, alt, yon, top, ac) in TANIM.items():
        if kod not in seri:
            p.mesaj(f'{ad}: veri bulunamadı.', True)
            continue
        d = seri[kod]
        tr = {y: sum(v.values()) for y, v in d.items()} if top else None
        p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'Ekonomi', 'alttema': alt, 'kaynak': KAYNAK, 'toplanabilir': top,
                       'ondalik': 1 if kod == 'mhs_vergi_oran' else 0, 'birim': '%' if kod == 'mhs_vergi_oran' else 'Bin TL',
                       'yon': yon, 'aciklama': ac}, d, tr)
    p.mesaj('İller itibarıyla tablolar: ' + ', '.join(f'{k} {min(v)}–{max(v)}' for k, v in seri.items()))
