# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Toplayıcı birim testleri (ağ gerektirmez; sahte yanıtlarla).  python3 test_toplayici.py [sgk_ham.json]"""
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bddk  # noqa: E402
import ortak  # noqa: E402
import sgk  # noqa: E402
import tuik_cip  # noqa: E402
import tuik_sdmx  # noqa: E402
import afad  # noqa: E402
import iskur  # noqa: E402
import meb  # noqa: E402
import ktb  # noqa: E402
import tim  # noqa: E402
import tuik_medas  # noqa: E402
import tobb  # noqa: E402
import yok  # noqa: E402
from ortak import Paket, iller, ilceler  # noqa: E402

OK = 0
HATA = []


def kontrol(ad, kosul, detay=''):
    global OK
    if kosul:
        OK += 1
    else:
        HATA.append(f'{ad} {detay}')
        print('FAIL', ad, detay)


class Yanit:
    def __init__(self, metin, durum=200, bom=False):
        self.text, self.status_code = metin, durum
        self.content = (b'\xef\xbb\xbf' if bom else b'') + metin.encode('utf-8')
        self.headers = {'content-type': 'text/csv'}

    def json(self):
        return json.loads(self.text)


class Oturum:
    def __init__(self, yol):
        self.yol, self.cagri = yol, []

    def request(self, method, url, **kw):
        self.cagri.append((method, url, kw))
        for k, f in self.yol.items():
            if k in url:
                return f(method, url, kw)
        return Yanit('Sayfa bulunamadı', 404)


IL = iller()[0]
q = lambda *xs: ';'.join('"' + str(x) + '"' for x in xs)  # noqa: E731


def csv_il(gosterge='Nüfus yoğunluğu', yillar=(2023, 2024), carpan=1.0):
    h = q('Coğrafi Kapsam', 'Gözlem Sıklığı', 'İstatistiksel Gösterge', 'İkamet edilen yer', 'ADNKS Gösterge', 'Zaman', 'Gözlem', 'Gözlem Durumu', 'Zaman Formatı', 'Ondalık Basamak Sayısı', 'Ölçü Birimi', 'Birim Çarpanı')
    rows = [h]
    for y in yillar:
        rows.append(q('Türkiye', 'Yıllık', 'ADNKS', 'Türkiye', gosterge, y, '111,5', '', '', '', 'kişi/km²', ''))
        for pl, il in IL.items():
            rows.append(q('Türkiye', 'Yıllık', 'ADNKS', il['ad'], gosterge, y, str(pl * carpan + y - 2000).replace('.', ','), '', '', '', 'kişi/km²', ''))
    return '\r\n'.join(rows)


def test_sdmx():
    p = Paket('tuik_sdmx', 'TÜİK', 'u', 'tuik_')
    n = tuik_sdmx.isle(p, {'id': 'DF_ADNKS_T20+V1.1', 'ad': 'Nüfus yoğunluğu', 'kat': 'Nüfus ve Demografi', 'kod': 'nufus_t20'}, csv_il())
    kontrol('sdmx il: 1 gösterge', n == 1, n)
    g = p.d['gostergeler'][0]
    kontrol('sdmx kod', g['kod'] == 'tuik_nufus_t20', g['kod'])
    kontrol('sdmx birim', g['birim'] == 'kişi/km²', g['birim'])
    kontrol('sdmx Afyon 2024', p.d['degerler'][g['kod']]['2024'][2] == 3 + 24, p.d['degerler'][g['kod']]['2024'][2])
    kontrol('sdmx Türkiye', p.d['turkiye'][g['kod']]['2023'] == 111.5)
    kontrol('sdmx tema', g['kategori'] == 'Nüfus')

    # karışık il + ilçe listesi, Yerleşim yeri türüne göre bölünmüş (T22 biçimi)
    h = q('Coğrafi Kapsam', 'Gözlem Sıklığı', 'İstatistiksel Gösterge', 'Yerleşim Yeri türü', 'İkamet edilen yer (_T)', 'Zaman (2024)', 'Gözlem', 'Gözlem Durumu', 'Zaman Formatı', 'Ondalık Basamak Sayısı', 'Ölçü Birimi', 'Birim Çarpanı')
    rows = [h]
    _, by_il = ilceler()
    for tur in ('Toplam', 'İl ve ilçe merkezleri', 'Belde ve köyler'):
        rows.append(q('Türkiye', 'Yıllık', 'ADNKS', tur, 'Toplam', 2025, 1000, '', '', '', '', ''))
        for pl, il in IL.items():
            rows.append(q('Türkiye', 'Yıllık', 'ADNKS', tur, il['ad'], 2025, pl * 100, '', '', '', '', ''))
            for x in by_il.get(pl, []):
                ad = (il['ad'] + ' Merkez') if x.get('merkez') and pl not in (34, 6, 35) else x['ad']
                rows.append(q('Türkiye', 'Yıllık', 'ADNKS', tur, ad, 2025, x['kod'], '', '', '', '', ''))
    p2 = Paket('tuik_sdmx', 'TÜİK', 'u', 'tuik_')
    n = tuik_sdmx.isle(p2, {'id': 'DF_ADNKS_T22+V1.1', 'ad': 'Nüfus', 'kat': 'Nüfus ve Demografi', 'kod': 'nufus_t22', 'ayir': 'Yerleşim Yeri türü'}, '\r\n'.join(rows))
    kontrol('sdmx t22: 3 il + 3 ilçe göstergesi', n == 6, n)
    kontrol('sdmx t22 ilçe göstergesi', len(p2.d['ilce_gostergeler']) == 3)
    ik = p2.d['ilce_gostergeler'][0]['kod']
    v = p2.d['ilce'][ik]['2025']
    kontrol('sdmx t22 Bolvadin', v.get('3004') == 3004, v.get('3004'))
    kontrol('sdmx t22 Afyon Merkez', v.get('3001') == 3001, v.get('3001'))
    kontrol('sdmx t22 973 ilçenin çoğu', len(v) > 900, len(v))
    kontrol('sdmx t22 il değeri', p2.d['degerler'][p2.d['gostergeler'][0]['kod']]['2025'][2] == 300)

    # aylık veri + Ay boyutu (Toplam yok) → yıl sonu
    h = q('Coğrafi Kapsam', 'İstatistiksel Gösterge', 'Ay', 'Araç Türü', 'Zaman', 'Gözlem', 'Gizlilik Durumu')
    rows = [h]
    for ay in range(1, 13):
        for tur, k in (('Toplam', 1), ('Otomobil', 0.5)):
            for pl, il in IL.items():
                rows.append(q(il['ad'], 'Taşıt', f'M{ay:02d}', tur, 2024, pl * 10 + ay * k, ''))
    for ay in range(1, 11):
        for pl, il in IL.items():
            rows.append(q(il['ad'], 'Taşıt', f'M{ay:02d}', 'Toplam', 2025, pl * 10 + ay, ''))
    p3 = Paket('tuik_sdmx', 'TÜİK', 'u', 'tuik_')
    n = tuik_sdmx.isle(p3, {'id': 'DF_MOTORLU_KARA_TASIT_ILLER_V3+V1.0', 'ad': 'Taşıt', 'kat': 'Ulaştırma ve Haberleşme'}, '\r\n'.join(rows))
    g = p3.d['gostergeler'][0]
    d = p3.d['degerler'][g['kod']]
    kontrol('sdmx aylık: Aralık değeri', d['2024'][5] == 60 + 12, d['2024'][5])
    kontrol('sdmx aylık: eksik yıl alınmaz', '2025' not in d, list(d))

    # toplamı olmayan çok değerli boyut → atlanır, mesaj yazılır
    h = q('Coğrafi Kapsam', 'Uyruk Ülke', 'Zaman', 'Gözlem')
    rows = [h] + [q(il['ad'], f'Ülke {u}', 2024, 1) for pl, il in IL.items() for u in range(30)]
    p4 = Paket('tuik_sdmx', 'TÜİK', 'u', 'tuik_')
    n = tuik_sdmx.isle(p4, {'id': 'DF_X+V1.0', 'ad': 'X'}, '\r\n'.join(rows))
    kontrol('sdmx çok değerli boyut atlanır', n == 0 and p4.d['durum'] == 'kismi', p4.d['mesajlar'])

    # topla(): indirme ve hata yolu
    def yanit(m, url, kw):
        return Yanit(csv_il(), bom=True) if 'T20' in url else Yanit('Sayfa bulunamadı', 404)
    s = Oturum({'/file/csv': yanit})
    with tempfile.TemporaryDirectory() as t:
        out = tuik_sdmx.topla({'tuik_sdmx': [{'id': 'DF_ADNKS_T20+V1.1', 'ad': 'Yoğunluk'}, {'id': 'DF_YOK+V1.0', 'ad': 'Yok'}, {'id': 'DF_K+V1', 'kapali': True}]}, s, t)
        d = json.load(open(out, encoding='utf-8'))
    kontrol('sdmx topla: kısmi', d['durum'] == 'kismi' and len(d['gostergeler']) == 1, d['durum'])
    kontrol('sdmx topla: + kodlanır', any('%2B' in c[1] for c in s.cagri))
    kontrol('sdmx topla: kapalı atlanır', not any('DF_K' in c[1] for c in s.cagri))

    # sunucuya hiç ulaşılamıyorsa kalan veri setleri denenmeden durur
    import ortak
    ortak.time.sleep = lambda *_: None
    class Kopuk(Oturum):
        def request(self, method, url, **kw):
            self.cagri.append(url)
            raise ConnectionError('bağlantı reddedildi')
    k = Kopuk({})
    with tempfile.TemporaryDirectory() as t:
        d = json.load(open(tuik_sdmx.topla({'tuik_sdmx': [{'id': f'DF_{i}+V1', 'ad': str(i)} for i in range(20)]}, k, t), encoding='utf-8'))
    kontrol('ulaşılamayan sunucuda erken durma', len(k.cagri) <= 6 and any('ulaşılamıyor' in m for m in d['mesajlar']), (len(k.cagri), d['mesajlar'][-1:]))
    ortak._HATA.clear()


def test_cip():
    _, by_il = ilceler()
    menu = [{'altMenu': [{'gostergeNo': 'ADNKS-1', 'gostergeAdi': 'Toplam Nüfus', 'duzeyler': [2, 3, 4], 'kaynak': 'medas', 'period': 'yillik'},
                         {'gostergeNo': 'BTUR-2', 'gostergeAdi': 'Tarım Alanı (dekar)', 'duzeyler': [3], 'kaynak': 'medas', 'period': 'yillik'},
                         {'gostergeNo': 'AY-1', 'gostergeAdi': 'Aylık', 'duzeyler': [3], 'kaynak': 'medas', 'period': 'aylik'}]}]
    bolge = {3: 'TR33', 43: 'TR33', 45: 'TR33', 64: 'TR33', 6: 'TR51'}
    nuts3 = {'features': [{'properties': {'duzeyKodu': str(pl), 'bolgeKodu': bolge.get(pl, 'TRX' + str(pl))}} for pl in IL]}
    merk = {x['kod']: x['nokta'] for x in ilceler()[0]}
    feats = []
    tk = 5000
    tkod = {}
    for pl in IL:  # TR33'te Afyon, Kütahya, Uşak'ın hepsinde MERKEZ var
        for x in by_il[pl]:
            tk += 1
            tkod[tk] = x['kod']
            ad = 'MERKEZ' if x.get('merkez') and pl not in (6, 34, 35) else x['ad'].upper().replace('i', 'İ')
            c = merk[x['kod']]
            feats.append({'properties': {'duzeyKodu': tk, 'ad': ad, 'name': ad, 'bolgeKodu': bolge.get(pl, 'TRX' + str(pl))},
                          'geometry': {'type': 'Polygon', 'coordinates': [[[c[0] - .01, c[1] - .01], [c[0] + .01, c[1] - .01], [c[0] + .01, c[1] + .01], [c[0] - .01, c[1] + .01]]]}})
    nuts4 = {'features': feats}
    es, sorun = tuik_cip.ilce_eslemesi(nuts3, nuts4)
    dogru = sum(1 for k, v in es.items() if tkod[k] == v)
    kontrol('cip ilçe eşleme (MERKEZ dahil)', dogru == len(tkod), f'{dogru}/{len(tkod)} {sorun}')

    def harita(m, url, kw):
        pr = kw.get('params', {})
        tar = ['2025', '2024']
        if pr.get('duzey') == 3:
            return Yanit(json.dumps({'tarihler': tar, 'veriler': [{'duzeyKodu': str(pl), 'veri': [str(pl * 2), str(pl)]} for pl in IL]}))
        return Yanit(json.dumps({'tarihler': tar, 'veriler': [{'duzeyKodu': str(k), 'veri': ['7', '6']} for k in tkod]}))
    s = Oturum({'sideMenu.json': lambda *a: Yanit(json.dumps(menu)), 'nuts3.json': lambda *a: Yanit(json.dumps(nuts3)),
                'nuts4.json': lambda *a: Yanit(json.dumps(nuts4)), 'GetMapData': harita})
    with tempfile.TemporaryDirectory() as t:
        d = json.load(open(tuik_cip.topla({'tuik_cip': {'tema': {'ADNKS-1': 'Nüfus'}}}, s, t), encoding='utf-8'))
    kontrol('cip il göstergeleri (aylık hariç)', len(d['gostergeler']) == 2, [g['kod'] for g in d['gostergeler']])
    g = [x for x in d['gostergeler'] if x['ad'] == 'Tarım Alanı'][0]
    kontrol('cip birim ayrıştırma', g['birim'] == 'dekar')
    kontrol('cip il değeri', d['degerler'][g['kod']]['2025'][2] == 6)
    kontrol('cip ilçe göstergesi', len(d['ilce_gostergeler']) == 1, d['mesajlar'])


def test_tur():
    T = ortak.tur_tahmin
    for ad, b, beklenen in [('Sinema Salon Sayısı', '', True), ('Kişi Başına GSYH', 'TL', False), ('İl ve Dava Süresine Göre Boşanmalar', '', True),
                            ('İllere Göre Bebek Ölüm Hızı', '', False), ('Konut satışlarının cinsiyete göre payı – Erkek', '', False),
                            ('Girişim Sayısı – Doğan Girişimler', '', True), ('Ortalama hanehalkı büyüklüğü', '', False),
                            ('Bin kişi başına otomobil sayısı', '', False), ('Resmî ilan yayımlayan süreli yayınlar', '', True),
                            ('Son iki doğum arası ortalama süre – 2. Doğum', '', False), ('Yıllık yağışlı gün sayısı', '', False)]:
        kontrol('tür: ' + ad, T(ad, b) is beklenen, T(ad, b))
    # pay dağılımı: il değerleri toplamı 100
    g = {'kod': 'x', 'ad': 'Girişim Oranı(%) – Doğan', 'toplanabilir': False}
    deg = {'2024': [100 / 81] * 81}; tr = {'2024': 15.8}
    ortak.tur_denetle(g, deg, tr, True)
    kontrol('pay dağılımı', g.get('pay_dagilim') and g['toplanabilir'] and not tr, (g, tr))
    # tutarsız Türkiye değeri kaldırılır, tutarlısı kalır
    g = {'kod': 'y', 'ad': 'Taşıt sayısı', 'toplanabilir': True}; tr = {'2024': 81 * 7.0}
    ortak.tur_denetle(g, {'2024': [1.0] * 81}, tr); kontrol('tutarsız Türkiye kaldırıldı', not tr)
    tr = {'2024': 81.0}; ortak.tur_denetle(g, {'2024': [1.0] * 81}, tr); kontrol('tutarlı Türkiye korundu', tr == {'2024': 81.0})
    # ikinci çağrı değişiklik yapmaz
    g = {'kod': 'z', 'ad': 'Konut satışlarının cinsiyete göre payı – Erkek – Konut Satış Sayıları', 'toplanabilir': True}
    ortak.tur_denetle(g, {'2024': [55.0] * 81}, {}, True); kontrol('tekrar çağrı boş', ortak.tur_denetle(g, {'2024': [55.0] * 81}, {}, True) == [] and g['toplanabilir'] is False)


def test_bddk():
    html = ('<select id="ddlDonem"><option value="2025-9">2025-9</option><option value="2024-12">2024-12</option><option value="2025-12">2025-12</option></select>'
            '<select id="ddlTablo"><option value="1">Krediler (Bin TL)</option><option value="5">Oranlar (%)</option></select>'
            '<input name="__RequestVerificationToken" type="hidden" value="tok123">')
    def veri(m, url, kw):
        d = kw['data']
        y = int(d['donem'][:4])
        cols = ['Eftodu', 'Yıl', 'Ay', 'Şehir', 'Grup', 'Toplam Nakdi Krediler', 'Takipteki Alacaklar']
        rows = [{'cell': [10001, y, 12, il['ad'].upper().replace('i', 'İ'), 'SEKTÖR', pl * 1000 + y, pl]} for pl, il in IL.items()]
        # Türkiye satırı: il toplamıyla tutarlı (tutarsız olsaydı ortak.tur_denetle kaldırırdı)
        rows.append({'cell': [10001, y, 12, 'TOPLAM', 'SEKTÖR', sum(pl * 1000 + y for pl in IL), sum(IL)]})
        return Yanit(json.dumps({'Json': {'colNames': cols, 'colModels': [], 'data': {'page': '1', 'rows': rows}, 'uyari': None}}))
    s = Oturum({'VeriGetir': veri, 'BultenFinturk': lambda *a: Yanit(html)})
    with tempfile.TemporaryDirectory() as t:
        d = json.load(open(bddk.topla({'bddk': {}}, s, t), encoding='utf-8'))
    kontrol('bddk 2 tablo × 2 sütun', len(d['gostergeler']) == 4, [g['kod'] for g in d['gostergeler']])
    g = d['gostergeler'][0]
    kontrol('bddk yalnız Aralık', sorted(d['degerler'][g['kod']]) == ['2024', '2025'])
    kontrol('bddk Afyon', d['degerler'][g['kod']]['2025'][2] == 3000 + 2025)
    kontrol('bddk Türkiye', d['turkiye'][g['kod']]['2025'] == sum(pl * 1000 + 2025 for pl in IL))
    kontrol('bddk token gönderildi', any(c[2].get('data', {}).get('__RequestVerificationToken') == 'tok123' for c in s.cagri))
    kontrol('bddk birim', g['birim'] == 'Bin TL' and d['gostergeler'][2]['birim'] == '%')


def test_sgk(yol):
    if not yol or not os.path.exists(yol):
        print('(sgk ham dosyası verilmedi; atlandı)')
        return
    ham = json.load(open(yol, encoding='utf-8'))
    p = Paket('sgk', 'SGK', 'u', 'sgk_')
    sgk.ham_paket(ham, p)
    d = p.d
    kontrol('sgk gösterge sayısı', len(d['gostergeler']) >= 70, len(d['gostergeler']))
    k = 'sgk_aktif_4a'
    kontrol('sgk aktif 4a var', k in d['degerler'])
    kontrol('sgk Afyon 2020', d['degerler'][k]['2020'][2] == 117667, d['degerler'][k]['2020'][2])
    kontrol('sgk Türkiye', bool(d['turkiye'].get(k)))
    kontrol('sgk dilimler', sgk.dilimler([str(y) for y in range(2009, 2027)])[-1] == ['2024', '2025', '2026'])
    kontrol('sgk dilim tek yıl', sgk.dilimler([str(y) for y in range(2009, 2025)])[-1] == ['2023', '2024'])


def test_tim():
    icerik = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test_veri', 'tim_2025_12.xlsx'), 'rb').read()
    il, tr, dolu = tim.oku(icerik)
    kontrol('tim: 81 il', len(il) == 81, str(len(il)))
    kontrol('tim: 12 ay dolu', dolu == 12)
    kontrol('tim: il toplamı = Türkiye', abs(sum(il.values()) - tr) < 1, f'{sum(il.values())} {tr}')
    kontrol('tim: bağlantı', tim.baglantilar('<a href="https://tim.org.tr/files/downloads/rakamlar/2025/12/2025-12-iller-bazinda-rakamlar.xlsx?v=1&amp;l=x">')[2025][12].endswith('l=x'))


def _tv(ad):
    return open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test_veri', ad), 'rb').read()


def test_iskur():
    d = iskur.yil_oku(_tv('iskur_2025.xlsx'), 'x.xlsx')
    kontrol('iskur: 81 il', len(d) == 81, str(len(d)))
    kontrol('iskur: Adana kayıtlı', d[1].get(('arayan', 'toplam')) == 65839, str(d.get(1)))
    kontrol('iskur: ödenek başvurusu', d[3].get(('odenek_basvuru', 'toplam')) == 11024, str(d.get(3)))
    kontrol('iskur: açık iş ve yerleştirme', d[1].get(('acik', 'toplam')) == 67129 and d[1].get(('yerlestirme', 'toplam')) == 46490)
    kontrol('iskur: bağlantı', 2014 in iskur.baglantilar('<a href="https://www.iskur.gov.tr/medya/x/2014-y%C4%B1ll%C4%B1k-tablolar%C4%B1.xls"><span>2014 Yıllık Tabloları</span></a>'))


def test_ktb():
    d = ktb.konaklama_oku(_tv('ktb_konaklama_2025.xlsx'), 'x.xlsx')
    kontrol('ktb: il toplamları', len(d['il']) >= 75, str(len(d['il'])))
    kontrol('ktb: ilçeler eşleşti', len(d['ilce']) > 700 and not d['eslesmeyen'], str(d['eslesmeyen'][:5]))
    kontrol('ktb: Antalya geceleme', d['il'][7]['geceleme'] == 111340634)
    kontrol('ktb: Bolvadin doluluk', 0 < d['ilce'][3004]['doluluk'] < 100)
    t = ktb.tesis_oku(_tv('ktb_tesis_2025.xlsx'), 'x.xlsx')
    kontrol('ktb: tesis 81 il', len(t) == 81 and t[7]['yatak'] > 500000, str(t.get(7)))
    ln = ktb.baglantilar(['<a href="/Eklenti/1,konaklama-yillik-b-lten-2025-ver2xlsx.xlsx?0">x</a><a href="/Eklenti/2,konaklama-aylik-b-lten-2026---eylul.xlsx?0">a</a>'])
    kontrol('ktb: yıllık bülten bağlantısı, aylık değil', list(ln['konaklama']) == [2025], str(ln))


def test_tobb():
    y, d = tobb.iller_oku(_tv('tobb_2026_10.xlsx'), 'x.xlsx')
    kontrol('tobb: yıl ve 81 il', y == 2026 and len(d) == 81, f'{y} {len(d)}')
    kontrol('tobb: Adana kurulan şirket', d[1][('kurulan', 'sirket')] == 2774, str(d.get(1)))
    kontrol('tobb: Afyon (kısa ad) kapanan', d[3][('kapanan', 'sirket')] == 65)
    kontrol('tobb: ikinci blok alınmadı', len(d[1]) == 8, str(d[1]))
    ln = tobb.baglantilar('<a href="../Documents/ResmiDosya/2025/2025-12.xls">x</a>')
    kontrol('tobb: göreli bağlantı', ln[2025][12] == 'https://www.tobb.org.tr/BilgiErisimMudurlugu/Documents/ResmiDosya/2025/2025-12.xls', str(ln))


def test_afad_meb():
    kontrol('afad: ilçe (il)', afad.yer('Saimbeyli (Adana)') == (1, afad.ilce_bul(1, 'Saimbeyli')) and afad.yer('Saimbeyli (Adana)')[1])
    kontrol('afad: deniz alınmaz', afad.yer('Akdeniz') == (None, None) and afad.yer('Ege Denizi - [12 km] Gökçeada (Çanakkale)') == (None, None))
    kontrol('afad: koordinattan ilçe', afad.en_yakin_ilce(38.97, 31.17)[0] == 3 and afad.en_yakin_ilce(35.0, 30.0) == (None, None), str(afad.en_yakin_ilce(38.97, 31.17)))
    kontrol('afad: gövde', afad.govde('2020-01-01', '2020-12-31', 4, 0)['EventSearchFilterList'][4] == {'FilterType': 11, 'Value': '4'})
    h = '<select name="egitim_yili_id"><option value="-1">Seçiniz</option><option value="17">2025-2026</option><option value="16">2024-2025</option></select>'
    kontrol('meb: yıllar', meb.yillar(h) == {'17': 2025, '16': 2024}, str(meb.yillar(h)))
    t = '<table><tr><th>İl</th><th>Erkek</th><th>Kadın</th><th>Toplam</th></tr><tr><td>ADANA</td><td>1.000</td><td>900</td><td>1.900</td></tr><tr><td>AFYONKARAHİSAR</td><td>10</td><td>5</td><td>15</td></tr><tr><td>TOPLAM</td><td>1</td><td>1</td><td>2</td></tr></table>'
    kontrol('meb: toplam türü', meb.toplam_turu(meb.secenekler('<option value="-1">Seçiniz</option><option value="218">Anaokulu</option><option value="220">Okul &#214;ncesi Toplam</option>')) == '220')
    kontrol('meb: tablo toplam sütunu', meb.tablo_oku(t) == {1: 1900, 3: 15}, str(meb.tablo_oku(t)))


def test_medas():
    kat = tuik_medas.katalog_yukle()
    adlar = {(x['grup'], x['ad']) for x in kat}
    eksik = [a for ad, g, l in tuik_medas.BIRLESIK for a in l if (g, a) not in adlar]
    kontrol('medas: birleşik ürün adları katalogda', not eksik, str(eksik))
    kontrol('medas: kodlar tekil', len({x['kod'] for x in kat}) == len(kat))
    t = tuik_medas.topla_yil([{2024: {1: 10, 3: 5}}, {2024: {1: 2}, 2023: {1: 1}}])
    kontrol('medas: çeşit toplamı', t == {2024: {1: 12, 3: 5}, 2023: {1: 1}}, str(t))


def test_yok():
    icerik = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test_veri', 'yok_t102.xls'), 'rb').read()
    d = yok.il_ilce_oku(icerik)
    kontrol('yok: Afyon il toplamı ilçelerin toplamı', abs(d['il'][3]['toplam'] - sum(v['toplam'] for k, v in d['ilce'].items() if k // 1000 == 3)) < 1)
    kontrol('yok: Afyon iki üniversite', d['il'][3]['_uni'] == 2, str(d['il'][3].get('_uni')))
    kontrol('yok: Bolvadin iki üniversite', d['ilce'].get(3004, {}).get('_uni') == 2)
    kontrol('yok: açık öğretim hariç', all(v['toplam'] >= v['onlisans'] for v in d['ilce'].values()))
    kontrol('yok: eşleşmeyen yer adı yok', not d['eslesmeyen'], str(d['eslesmeyen']))
    kontrol('yok: KKTC alınmadı', not any(k // 1000 > 81 for k in d['ilce']))
    iu = yok.ilce_universiteleri(d)
    kontrol('yok: ilçe üniversite listesi', iu['3004'][0]['universite'] == 'Afyon Kocatepe Üniversitesi' and iu['3004'][0]['onlisans'] > 0, str(iu.get('3004'))[:200])
    kontrol('yok: Türkçe başlık', yok.tr_baslik('IĞDIR ÜNİVERSİTESİ') == 'Iğdır Üniversitesi')
    p = Paket('yok', 'YÖK', 'u', 'yok_')
    yok.paketle(p, {'2025': {'ogrenci': d}})
    kontrol('yok: il düzeyi az ilde yayınlanmaz', not p.d['gostergeler'])
    p = Paket('yok', 'YÖK', 'u', 'yok_')
    tam = {'tr': d['tr'], 'il': {pl: dict(d['il'][3]) for pl in range(1, 82)}, 'ilce': {k: v for k, v in d['ilce'].items()} | {k: d['ilce'][3004] for k in range(1001, 1160)}, 'uni': {}, 'uni_ilce': {}}
    yok.paketle(p, {'2025': {'ogrenci': tam}})
    kodlar = [g['kod'] for g in p.d['gostergeler']]
    kontrol('yok: il göstergeleri', 'yok_ogrenci' in kodlar and 'yok_ogrenci_kadin' in kodlar, str(kodlar))
    kontrol('yok: ilçe kodları ayrı', all(g['kod'].startswith('yok_ilce_') for g in p.d['ilce_gostergeler']) and p.d['ilce_gostergeler'])
    kadin = p.d['degerler']['yok_ogrenci_kadin']['2025'][0]
    kontrol('yok: kadın oranı yüzde', 0 < kadin < 100, str(kadin))


if __name__ == '__main__':
    test_sdmx()
    test_cip()
    test_tur()
    test_bddk()
    test_yok()
    test_tim()
    test_iskur()
    test_ktb()
    test_tobb()
    test_afad_meb()
    test_medas()
    test_sgk(sys.argv[1] if len(sys.argv) > 1 else None)
    print(f'{OK} PASS, {len(HATA)} FAIL')
    sys.exit(1 if HATA else 0)
