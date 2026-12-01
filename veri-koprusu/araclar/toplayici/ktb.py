# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Kültür ve Turizm Bakanlığı — konaklama istatistikleri (il ve ilçe) ve belgeli tesis kapasitesi (il).

Kaynak sayfalar (yigm.ktb.gov.tr):
  Konaklama istatistikleri: "konaklama yıllık bülten" Excel — "İl İlçe" sayfası:
     il, ilçe, tesise geliş (yabancı/yerli/toplam), geceleme, ortalama kalış, doluluk oranı
  Tesis istatistikleri: "yıllık bülten" Excel — "İl" sayfası: yatırım ve işletme belgeli tesis/oda/yatak
Yalnızca bakanlığın sayfalarında bağlantısı bulunan yıllar alınır; önceki dönem sayfaları da taranır.
"""
import html as _h
import re

from ortak import Paket, excel_sayfalar, getir, hucre_metin, ilce_bul, il_plaka, norm, sayi, sayfa_bul

TABAN = 'https://yigm.ktb.gov.tr'
# Bültende ilçe yerine yazılan belde ve semtler
YERLESIM = {(7, 'kalkan'): 'Kaş', (34, 'buyukada'): 'Adalar', (35, 'alsancak'): 'Konak', (48, 'gocek'): 'Fethiye',
            (48, 'turgutreis'): 'Bodrum', (7, 'belek'): 'Serik', (7, 'side'): 'Manavgat', (9, 'kusadasi'): 'Kuşadası'}
SAYFALAR = ['/TR-201120/konaklama-istatistikleri.html', '/TR-201121/bakanlik-belgeli-tesis-konaklama-istatistikleri.html',
            '/TR-201131/tesis-istatistikleri.html', '/TR-201123/onceki-donemlere-ait-istatistikler.html',
            '/TR-201127/onceki-donemlere-ait-istatistikler.html']


def baglantilar(htmls):
    """{'konaklama': {yıl: url}, 'tesis': {yıl: url}}"""
    out = {'konaklama': {}, 'tesis': {}}
    for html in htmls:
        for href, metin in re.findall(r'<a[^>]+href="([^"]+\.xlsx?[^"]*)"[^>]*>(.*?)</a>', _h.unescape(html), re.S | re.I):
            t = norm(re.sub(r'<[^>]+>', ' ', metin) + ' ' + href)
            u = href if href.startswith('http') else TABAN + href
            m = re.search(r'(20\d\d)', t)
            if not m or 'aylik' in t or 'sinir' in t or 'belediye' in t:
                continue
            y = int(m.group(1))
            if 'konaklama' in t and ('yillik' in t or 'yilik' in t) and re.search(r'b\W?.?lten', t):
                out['konaklama'].setdefault(y, u)
            elif ('tesis' in t or 'yillik bulten' in t.replace('-', ' ')) and 'konaklama' not in t:
                out['tesis'].setdefault(y, u)
    return out


def konaklama_oku(icerik, ad=''):
    """'İl İlçe' sayfası. Döner: {'il': {plaka: ölçü}, 'ilce': {kod: ölçü}, 'eslesmeyen': [...]};
    ölçü: gelis, geceleme, gelis_yabanci, geceleme_yabanci, doluluk."""
    sayfalar = excel_sayfalar(icerik, ad)
    rows = next((r for n, r in sayfalar if norm(n).replace(' ', '') in ('ililce', 'ilveilce', 'ililcebazinda')), None)
    if rows is None:
        _, rows = sayfa_bul(sayfalar, r'(il ilce|ilce) dagilim', 3)
    if rows is None:
        raise ValueError('"İl İlçe" sayfası bulunamadı')
    bas = next(i for i, r in enumerate(rows[:8]) if r and norm(hucre_metin(r[0])).startswith('il'))
    ust, alt = rows[bas], rows[bas + 1]
    grup, cols = None, {}
    for c in range(2, len(ust)):
        u = norm(hucre_metin(ust[c]))
        if u:
            grup = 'gelis' if u.startswith('tesise gelis') else 'geceleme' if u.startswith('geceleme') else 'kalis' if 'kalis' in u else 'doluluk' if 'doluluk' in u else None
        a = norm(hucre_metin(alt[c]))
        if grup and a in ('yabanci', 'yerli', 'toplam'):
            cols[(grup, a)] = c
    out = {'il': {}, 'ilce': {}, 'eslesmeyen': []}
    plaka = None

    def olc(r):
        g = lambda k: sayi(r[cols[k]]) if k in cols and cols[k] < len(r) else None  # noqa: E731
        return {'gelis': g(('gelis', 'toplam')), 'geceleme': g(('geceleme', 'toplam')), 'gelis_yabanci': g(('gelis', 'yabanci')),
                'geceleme_yabanci': g(('geceleme', 'yabanci')), 'doluluk': g(('doluluk', 'toplam'))}
    for r in rows[bas + 2:]:
        if not r or len(r) < 3:
            continue
        a, b = hucre_metin(r[0]), hucre_metin(r[1])
        if a and a.lower() != 'none':
            p = il_plaka(a)
            if p:
                plaka = p
            elif norm(a).startswith(('genel toplam', 'turkiye', 'toplam')):
                plaka = None
                continue
        if not plaka or not b:
            continue
        if norm(b) == 'toplam':
            out['il'][plaka] = olc(r)
            continue
        b = re.sub(r'\s*\(.*?\)\s*', ' ', b).strip()
        b = YERLESIM.get((plaka, norm(b)), b)
        k = ilce_bul(plaka, b)
        if k is None:
            out['eslesmeyen'].append(f'{b} ({plaka})')
            continue
        o = olc(r)
        if k in out['ilce']:  # aynı ilçenin ayrı yazılmış beldesi (ör. Kaş ve Kalkan): sayılar toplanır
            for key in ('gelis', 'geceleme', 'gelis_yabanci', 'geceleme_yabanci'):
                if o[key] is not None:
                    out['ilce'][k][key] = (out['ilce'][k][key] or 0) + o[key]
            continue
        out['ilce'][k] = o
    return out


def tesis_oku(icerik, ad=''):
    """'İl' sayfası (İBBS'ye göre il bazında tesis/oda/yatak). Döner: {plaka: {'tesis', 'yatak'}} (yatırım + işletme belgeli)."""
    sayfalar = excel_sayfalar(icerik, ad)
    rows = next((r for n, r in sayfalar if norm(n) == 'il'), None)
    if rows is None:
        _, rows = sayfa_bul(sayfalar, r'il bazinda')
    if rows is None:
        raise ValueError('"İl" sayfası bulunamadı')
    bas = next(i for i, r in enumerate(rows[:8]) if any(norm(hucre_metin(x)) == 'yatak' for x in r))
    hdr = [norm(hucre_metin(x)) for x in rows[bas]]
    tesis = [i for i, h in enumerate(hdr) if h == 'tesis']
    yatak = [i for i, h in enumerate(hdr) if h == 'yatak']
    out = {}
    for r in rows[bas + 1:]:
        if not r:
            continue
        ad_ = hucre_metin(r[1]) if len(r) > 1 and hucre_metin(r[1]) else ''
        p = il_plaka(ad_) if ad_ else None
        if not p:
            continue
        top = lambda idx: sum(v for v in (sayi(r[i]) for i in idx if i < len(r)) if v is not None)  # noqa: E731
        out[p] = {'tesis': top(tesis), 'yatak': top(yatak)}
    return out


def topla(katalog, oturum, klasor=None):
    p = Paket('ktb', 'Kültür ve Turizm Bakanlığı Konaklama İstatistikleri', TABAN + SAYFALAR[0], 'ktb_')
    htmls = []
    for s in SAYFALAR:
        try:
            htmls.append(getir(oturum, TABAN + s).text)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{s}: açılamadı ({str(e)[:80]})')
    ln = baglantilar(htmls)
    if not ln['konaklama'] and not ln['tesis']:
        raise RuntimeError('Bakanlık sayfalarında yıllık bülten bağlantısı bulunamadı (sayfa yapısı değişmiş olabilir).')
    kon = {}
    for y, u in sorted(ln['konaklama'].items()):
        try:
            d = konaklama_oku(getir(oturum, u, timeout=120).content, u.split('?')[0])
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'Konaklama {y}: okunamadı ({str(e)[:120]})', hata=True)
            continue
        if d['eslesmeyen']:
            p.mesaj(f'Konaklama {y}: eşleşmeyen ilçeler: ' + ', '.join(d['eslesmeyen'][:10]))
        kon[y] = d
        print(f'  konaklama {y}: {len(d["il"])} il, {len(d["ilce"])} ilçe', flush=True)
    tes = {}
    for y, u in sorted(ln['tesis'].items()):
        try:
            tes[y] = tesis_oku(getir(oturum, u, timeout=120).content, u.split('?')[0])
            print(f'  tesis {y}: {len(tes[y])} il', flush=True)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'Tesis {y}: okunamadı ({str(e)[:120]})', hata=True)
    ack = 'Kültür ve Turizm Bakanlığı konaklama istatistikleri; işletme ve basit belgeli tesisler.'
    for kod, olcu, ad, birim, top, ond in (('ktb_gelis', 'gelis', 'Konaklama tesislerine geliş', 'Kişi', True, 0),
                                          ('ktb_geceleme', 'geceleme', 'Konaklama tesislerinde geceleme', 'Gece', True, 0),
                                          ('ktb_gelis_yabanci', 'gelis_yabanci', 'Konaklama tesislerine yabancı geliş', 'Kişi', True, 0),
                                          ('ktb_doluluk', 'doluluk', 'Konaklama tesislerinde doluluk oranı', '%', False, 1)):
        g = {'kod': kod, 'ad': ad, 'kategori': 'Turizm', 'birim': birim, 'kaynak': 'Kültür ve Turizm Bakanlığı', 'toplanabilir': top,
             'ondalik': ond, 'aciklama': ack + ' Yalnızca konaklama tesisi olan il ve ilçeler.'}
        p.kodlar.add(kod)
        p.il_gosterge(dict(g), {y: {pl: o.get(olcu) for pl, o in d['il'].items()} for y, d in kon.items()}, None, en_az_il=60)
        gi = dict(g, kod=kod.replace('ktb_', 'ktb_ilce_', 1))
        p.ilce_gosterge(gi, {y: {k: o.get(olcu) for k, o in d['ilce'].items()} for y, d in kon.items()}, en_az=150)
    for kod, olcu, ad in (('ktb_tesis', 'tesis', 'Turizm belgeli konaklama tesisi'), ('ktb_yatak', 'yatak', 'Turizm belgeli tesislerde yatak sayısı')):
        p.kodlar.add(kod)
        p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'Turizm', 'birim': 'Adet' if olcu == 'tesis' else 'Yatak', 'kaynak': 'Kültür ve Turizm Bakanlığı',
                       'toplanabilir': True, 'ondalik': 0, 'aciklama': 'Bakanlık belgeli (yatırım ve işletme belgeli) konaklama tesisleri, yıl sonu.'},
                      {y: {pl: o.get(olcu) for pl, o in d.items()} for y, d in tes.items()}, None, en_az_il=75)
    return p.yaz(klasor) if klasor else p.yaz()
