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

ESKI_GERCEK = ortak.ESKI_SERI_YAS
ortak.ESKI_SERI_YAS = 100   # test verileri eski yıllı; kural ayrıca test_eski_seri'de denenir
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
import epdk  # noqa: E402
import btk  # noqa: E402
import dhmi  # noqa: E402
import tuik_bulten  # noqa: E402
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


def test_tuik_bulten_olum():
    import io
    import openpyxl
    import tuik_bulten as t

    def x(rows):
        wb = openpyxl.Workbook(); ws = wb.active
        for r in rows:
            ws.append(r)
        b = io.BytesIO(); wb.save(b); return b.getvalue()
    rows = [['T'], [], [], ['Yıl Year', 'İl Province', 'Toplam Total', 'Ölüm nedeni-Cause of death'],
            [None, None, None, 'Dolaşım sistemi hastalıkları', 'İyi huylu ve kötü huylu tümörler', 'Dışsal yaralanma nedenleri'],
            [2025, 'Türkiye', 9, 9, 9, 9], [None, 'Adana', 13451, 5179, 1762, 772], [2024, 'Türkiye', 1, 1, 1, 1], [None, 'Adana', 13000, 5000, 1700, 700]]
    T = [d for d in t.TANIM if 'nedenlerine' in d[1]][0][4]
    o = t.tablo_oku(x(rows), 2025, T)
    kontrol('tuik_bulten: uzun biçimde yıl blokları', o.get('olum_dolasim') == {2025: {1: 5179.0}, 2024: {1: 5000.0}}, str(o))
    rows = [['T'], [], [], ['İl-Province', '2009', '2020(1)', '2022(r)'], ['Türkiye', 17.6, 10.7, 11.2], ['Adana', 17.5, 11.9, 13.1]]
    o = t.tablo_oku(x(rows), 2025, [(r'^(19|20)\d\d', 'hiz', 'Hız', '‰', False, 'dusuk_iyi')])
    kontrol('tuik_bulten: dipnotlu yıl başlıkları', o == {'hiz': {2009: {1: 17.5}, 2020: {1: 11.9}, 2022: {1: 13.1}}}, str(o))


def test_hava():
    import hava
    kontrol('hava: form anahtarı', hava.anahtar('<input name="__RequestVerificationToken" type="hidden" value="abc123" />') == 'abc123')
    d = {'Object': {'CityId': [{'Id': 'c1', 'Name': 'Adana'}, {'Id': 'c2', 'Name': 'Ankara'}],
                    'StationIds': [{'id': 's1', 'Name': 'Adana - A', 'CityId': 'c1'}, {'id': 's2', 'Name': 'X', 'CityId': 'yok'}]}}
    kontrol('hava: istasyon ili', hava.istasyonlar(d) == [('s1', 'Adana - A', 1)])
    import datetime as dt
    gunler = [{'ReadTime': (dt.date(2024, 1, 1) + dt.timedelta(days=i)).isoformat() + 'T00:00:00', 'PM10': 60.0 if i < 40 else 30.0, 'PM25': None} for i in range(300)]
    gunler += [{'ReadTime': '2023-05-01T00:00:00', 'PM10': 99.0}]   # 2023: tek gün, kapsam yetersiz
    y = hava.yillik(gunler)
    kontrol('hava: %75 kapsam ve aşım günü', set(y['PM10']) == {2024} and y['PM10'][2024][2] == 40 and abs(y['PM10'][2024][0] - 34.0) < 1e-9, str(dict(y)))
    v = hava.il_degerleri({(1, 's1'): {'PM10': {2024: (30.0, 300, 10)}}, (1, 's2'): {'PM10': {2024: (50.0, 300, 30)}}})
    kontrol('hava: il ortalaması', v['hava_pm10'][2024][1] == 40.0 and v['hava_pm10_asim'][2024][1] == 20.0, str(v))


def test_denetim_duzeltme():
    import io
    import openpyxl
    import muhasebat
    from ortak import Paket
    p = Paket('meb', 'MEB', 'https://x', 'meb_')
    veri = {2013: {pl: 100.0 + pl for pl in range(1, 82)}, 2014: {pl: 100.0 + pl for pl in range(1, 82)}}
    veri[2014][8] = 17257.0
    p.il_gosterge({'kod': 'meb_meb_ogrenci_okul_oncesi', 'ad': 'Öğrenci sayısı – Okul öncesi', 'birim': 'Kişi', 'toplanabilir': True}, veri)
    kontrol('denetim: doğrulanmış hatalı değer çıkarılır', p.d['degerler']['meb_meb_ogrenci_okul_oncesi']['2014'][7] is None and 'hatalı' in p.d['gostergeler'][0]['aciklama'])
    p = Paket('sgk', 'SGK', 'https://x', 'sgk_')
    p.il_gosterge({'kod': 'sgk_x', 'ad': 'X (Tarım)', 'birim': 'Kişi', 'toplanabilir': True}, {2024: {pl: float(pl) for pl in range(1, 82)}, 2025: {pl: 0.0 for pl in range(1, 82)}})
    kontrol('denetim: bütün illerin 0 olduğu yıl alınmaz', list(p.d['degerler']['sgk_x']) == ['2024'])
    p.il_gosterge({'kod': 'sgk_y', 'ad': 'Pay', 'birim': '%', 'toplanabilir': False}, {2024: {pl: 100.0 for pl in range(1, 82)}})
    kontrol('denetim: sabit gösterge alınmaz', 'sgk_y' not in p.d['degerler'])
    p.il_gosterge({'kod': 'sgk_z', 'ad': 'Nüfus yoğunluğu', 'birim': '', 'toplanabilir': False}, {2024: {pl: float(pl) for pl in range(1, 82)}})
    kontrol('denetim: birim addan tamamlanır', p.d['gostergeler'][-1]['birim'] == 'Kişi/km²')
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'VI.DÖNEM'
    for r in [[], [None, None, 'OCAK-HAZİRAN', 'OCAK-EYLÜL'], [], [None, 'Bütçe Gelirleri', 'Vergi Gelirleri'], [' Adana', 100, 20]]:
        ws.append(r)
    b = io.BytesIO(); wb.save(b)
    t = muhasebat.il_tablo(b.getvalue(), r'^iv\W*donem')
    kontrol('muhasebat: VI.DÖNEM yazım hatası ve dönem etiketi', muhasebat.sutun(t, r'^vergi gelirleri') == {1: 20.0}, str(t))


def test_ticaret():
    import ticaret
    rows = [[None, 'Faaliyet İllerine Göre İhracat'], [None, 'Değer: ABD Doları'], [], [None, 'İl Adı', 2024, 2025, 'Değişim %', '2025 OCAK-EKİM', '2026 OCAK-EKİM'],
            [None, 'İSTANBUL', 56393723121.5, 57278849980.7, 1.5, 1, 2], [None, 'AFYON', 100.0, 200.0, 100, 1, 2], [None, 'TOPLAM', 1, 1, 1, 1, 1]]
    kontrol('ticaret: yalnızca tam yıl sütunları', ticaret.tablo_oku(rows) == {2024: {34: 56393723121.5, 3: 100.0}, 2025: {34: 57278849980.7, 3: 200.0}}, str(ticaret.tablo_oku(rows)))
    h = '<a href="https://ticaret.gov.tr/data/x/FAAL&#304;YET &#304;LLER&#304; 81 &#304;L-EK&#304;M.xlsx">t</a>'
    kontrol('ticaret: dosya bağlantısı', ticaret.dosya_bul(h) == 'https://ticaret.gov.tr/data/x/FAALİYET İLLERİ 81 İL-EKİM.xlsx', str(ticaret.dosya_bul(h)))


def test_yok_denetim():
    import yok
    d = yok.il_ilce_oku(open(os.path.join(os.path.dirname(__file__), 'test_veri', 'yok_t102.xls'), 'rb').read())
    sorun = yok.denetle(d)
    kontrol('yok denetim: sütun sırası ve genel toplam tutarlı', not [x for x in sorun if 'sırası' in x or 'genel toplam' in x or 'lisansüstü' in x], str(sorun))
    kontrol('yok denetim: kırpılmış örnekte il toplamı uyarısı', any('il toplamı' in x for x in sorun))
    d['tr']['lisansustu'], d['tr']['lisans'] = d['tr']['lisans'], d['tr']['lisansustu']
    kontrol('yok denetim: lisans/lisansüstü karışması yakalanır', any('lisansüstü' in x for x in yok.denetle(d)))


def test_turkpatent():
    import turkpatent
    rows = [['TASARIM'], [], [None, None, 2023.0, None, 2024.0, None], ['İl kodu', 'İller', 'Dosya Sayısı', 'Tasarım Sayısı', 'Dosya Sayısı', 'Tasarım Sayısı'],
            ['01', 'ADANA', 10, 30, 12, 40], ['06', 'ANKARA', 5, 9, 6, 8], [None, 'TOPLAM', 15, 39, 18, 48]]
    kontrol('turkpatent: tasarımda dosya sayısı', turkpatent.tablo_oku(rows) == {2023: {1: 10.0, 6: 5.0}, 2024: {1: 12.0, 6: 6.0}}, str(turkpatent.tablo_oku(rows)))
    js = {'payload': {'media': [{'title': 'Patent Başvurularının İllere Göre Dağılımı', 'slug': 'a'}, {'title': 'Patent Başvurularının İllere Göre Dağılımı Aylık', 'slug': 'b'},
                                {'title': 'Patent Tescillerinin İllere Göre Dağılımı', 'slug': 'c'}]}}
    kontrol('turkpatent: aylık tablo seçilmez', turkpatent.dosyalar(js) == {'basvuru': 'a', 'tescil': 'c'})


def test_iskur_ek():
    rows = [['T'], ['İller \nProvinces', 'İlköğretim', None, None, 'Önlisans', None, None, 'Lisans', None, None, 'Yüksek Lisans', None, None, 'Doktora', None, None],
            [None] + ['Erkek', 'Kadın', 'Toplam'] * 5, ['ADANA', 1, 2, 3, 4, 5, 9, 6, 7, 13, 1, 1, 2, 0, 1, 1]]
    t = [x for x in iskur.EK if 'ogrenim' in x[0]][0][1]
    kontrol('iskur: yükseköğretim mezunu (önlisans lisans sayılmaz)', iskur.ek_tablo(rows, t) == {1: {'iskur_arayan_yuksekogretim': 25.0, 'iskur_arayan_ilkogretim': 3.0}},
            str(iskur.ek_tablo(rows, t)))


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
    tam = {'tr': d['tr'], 'il': {pl: {k: (v * (1 + pl / 100) if isinstance(v, (int, float)) and k != 'kadin' else v) for k, v in d['il'][3].items()} for pl in range(1, 82)}, 'ilce': {k: v for k, v in d['ilce'].items()} | {k: d['ilce'][3004] for k in range(1001, 1160)}, 'uni': {}, 'uni_ilce': {}}
    yok.paketle(p, {'2025': {'ogrenci': tam}})
    kodlar = [g['kod'] for g in p.d['gostergeler']]
    kontrol('yok: il göstergeleri', 'yok_ogrenci' in kodlar and 'yok_ogrenci_kadin' in kodlar, str(kodlar))
    kontrol('yok: ilçe kodları ayrı', all(g['kod'].startswith('yok_ilce_') for g in p.d['ilce_gostergeler']) and p.d['ilce_gostergeler'])
    kadin = p.d['degerler']['yok_ogrenci_kadin']['2025'][0]
    kontrol('yok: kadın oranı yüzde', 0 < kadin < 100, str(kadin))


def _docx(govde):
    """Asgari Word dosyası: govde = [('p', metin) | ('t', [[hücre | (hücre, gridSpan)]])]."""
    import io as _io
    import zipfile as _zf
    from xml.sax.saxutils import escape as _e
    W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    p = lambda t: f'<w:p><w:r><w:t>{_e(t)}</w:t></w:r></w:p>'  # noqa: E731
    x = ''
    for tur, v in govde:
        if tur == 'p':
            x += p(v)
        else:
            x += '<w:tbl>' + ''.join('<w:tr>' + ''.join(
                (f'<w:tc><w:tcPr><w:gridSpan w:val="{c[1]}"/></w:tcPr>{p(c[0])}</w:tc>' if isinstance(c, tuple) else f'<w:tc>{p(c)}</w:tc>')
                for c in r) + '</w:tr>' for r in v) + '</w:tbl>'
    b = _io.BytesIO()
    with _zf.ZipFile(b, 'w') as z:
        z.writestr('[Content_Types].xml', '<Types/>')
        z.writestr('word/document.xml', f'<w:document {W}><w:body>{x}</w:body></w:document>')
    return b.getvalue()


def test_epdk():
    # bağlantılar: Türkçe Excel ek > Türkçe Word > İngilizce; PDF okunmaz
    html = ('<li class="accordion-pop"><a data-id="1">2025 Yılı Elektrik Piyasası Gelişim Raporu</a><br>'
            '<a style="float: right;" href="/Detay/DownloadDocument?id=P1=" title="2025_Yılı Rapor"><img src="/Content/img/pdf.png"></a>'
            '<a style="float: right;" href="/Detay/DownloadDocument?id=X1=" title="2025 Yılı Elektrik Piyasası Gelişim Raporu Eki"><img src="/Content/img/excel.png"></a>'
            '<a style="float: right;" href="/Detay/DownloadDocument?id=X2=" title="Electricity Market Development Report 2025 - Annex"><img src="/Content/img/excel.png"></a></li>'
            '<li class="accordion-pop"><a data-id="2">2024 Yılı Elektrik Piyasası Gelişim Raporu</a><br>'
            '<a href="/Detay/DownloadDocument?id=E4=" title="Electricity Market Report 2024"><img src="/Content/img/word.png"></a>'
            '<a href="/Detay/DownloadDocument?id=W4=" title="2024 Yılı_Elektrik Piyasası Gelişim Raporu "><img src="/Content/img/word.png"></a></li>')
    sc = epdk.sec(epdk.baglantilar(html))
    kontrol('epdk: bağlantılar ve öncelik', sc == {2025: ['https://www.epdk.gov.tr/Detay/DownloadDocument?id=X1=', 'https://www.epdk.gov.tr/Detay/DownloadDocument?id=X2='],
                                                    2024: ['https://www.epdk.gov.tr/Detay/DownloadDocument?id=W4=', 'https://www.epdk.gov.tr/Detay/DownloadDocument?id=E4=']}, str(sc))

    # 2024 Word raporu: il toplamı (GWh, İstanbul TÜMÜ), uzun tür tablosu, tüketici sayısı, lisanssız (iki yıl), iki bloklu lisanslı
    d24 = _docx([
        ('p', 'Tablo 1.14: Faturalanan Tüketimin İllere Göre Dağılımı (MWh - %)'),
        ('t', [['İLLER', 'Dağıtım ... (GWh)', 'İletim ... (GWh)', 'Toplam (GWh)', 'Oran (%)'],
               ['İSTANBUL (TÜMÜ)', '40.725,37', '3.457,98', '44.183,35', '15,83'], ['İSTANBUL (AVRUPA)', '27.327,62', '1.947,27', '29.274,89', '10,49'],
               ['ADANA', '5.645,67', '2.783,75', '8.429,42', '3,02'], ['YALOVA', '926,45', '', '926,45', '0,33'], ['Genel Toplam', '1', '1', '279.044,49', '100']]),
        ('p', 'Tablo 1.15: Faturalanan Tüketimin İllere ve Tüketici Türüne Göre Dağılımı (MWh)'),
        ('t', [['İl Adı', 'Tüketici Türü', 'Miktar (MWh)', 'Pay'], ['İSTANBUL', 'Aydınlatma', '520.237,81', '0,19%'], ['', 'Mesken', '13.812.679,39', '4,95%'],
               ['', 'Sanayi', '11.671.492,75', '4,18%'], ['', 'İl Toplam', '44.183.350,75', '15,83%'], ['ADANA', 'Mesken', '2.619.120,46', '0,94%'], ['', 'İl Toplam', '8.429.419,72', '3,02%']]),
        ('p', 'Tablo 1.17 2023 Yılı Tüketici Sayısının İl ve Tüketici Türü Bazında Dağılımı (Adet-%)'),
        ('t', [['İl Adı', 'Tüketici Türü', 'Tüketici Sayısı', 'Pay'], ['ADANA', 'Mesken', '1.044.644', '2,06%'], ['', 'İl Toplam', '1.223.808', '2,41%']]),
        ('p', 'Tablo 1.6: Lisanssız Kurulu Gücün İllere Göre Dağılımı (MW-%)'),
        ('t', [['İLLER', ('2023', 2), ('2024', 2)], ['', 'Kurulu Güç (MW)', 'Toplam İçindeki Payı (%)', 'Kurulu Güç (MW)', 'Toplam İçindeki Payı (%)'],
               ['Adana', '469,28', '3,27', '547,30', '2,94'], ['İstanbul', '220,81', '1,54', '269,13', '1,45']]),
        ('p', 'Tablo 1.3 Lisanslı Kurulu Gücün İl Bazında Dağılımı (MW-%)'),
        ('t', [['İL ADI', 'Kurulu Güç (MW', 'Oran (%)', 'İL ADI', 'Kurulu Güç (MW', 'Oran (%)'], ['İzmir', '5.249,61', '5,39', 'Sinop', '612,56', '0,63'],
               ['Adana', '5.244,77', '5,39', 'Genel Toplam', '97.354,09', '100']]),
        ('p', 'Tablo 5.6:  2024 Yılı Sonu İtibarıyla İller Bazında Dağıtım Gerilim Seviyesindeki Hat Uzunlukları, Trafo Sayıları ve Trafo Kapasiteleri'),
        ('t', [['İller', 'Hat uzunluğu (Km)', 'Trafo Kapasitesi (MVA)', 'Trafo Sayısı (Adet)'], ['ADANA', '38.910', '6.013', '13.852']]),
        ('p', 'Tablo 1.2: Lisanslı Elektrik Üretiminin İl Bazında Dağılımı (MWh-%)'),
        ('t', [['İL ADI', 'Üretim (MWh)', 'Oran (%)', 'İL ADI', 'Üretim (MWh)', 'Oran (%)'], ['ÇANAKKALE', '26.276.480,43', '8,93', 'ERZURUM', '1.129.280,44', '0,38']]),
    ])
    t = epdk.Toplayici()
    islenen = epdk.isle(d24, 2024, epdk.ELK_TABLO, t)
    v = t.bitir()
    kontrol('epdk: 2024 tabloları tanındı', len(islenen) == 7, str(islenen))
    kontrol('epdk: il toplamı GWh, İstanbul TÜMÜ', v[('elk_tuketim', 2024)].get(34) == 44183.35 and v[('elk_tuketim', 2024)].get(77) == 926.45, str(v.get(('elk_tuketim', 2024))))
    kontrol('epdk: mesken MWh→GWh', abs(v[('elk_mesken', 2024)][1] - 2619.12046) < 1e-6, str(v.get(('elk_mesken', 2024))))
    kontrol('epdk: tüketici sayısı (başlıktaki yıl değil rapor yılı)', v[('elk_tuketici', 2024)] == {1: 1223808.0}, str(v.get(('elk_tuketici', 2024))))
    kontrol('epdk: lisanssız iki yıl', v[('elk_lisanssiz_kg', 2023)][1] == 469.28 and v[('elk_lisanssiz_kg', 2024)][34] == 269.13)
    kontrol('epdk: lisanslı iki blok', v[('elk_lisansli_kg', 2024)] == {35: 5249.61, 57: 612.56, 1: 5244.77}, str(v.get(('elk_lisansli_kg', 2024))))
    kontrol('epdk: şebeke', v[('elk_hat', 2024)] == {1: 38910.0} and v[('elk_trafo', 2024)] == {1: 13852.0} and v[('elk_trafo_kap', 2024)] == {1: 6013.0})
    kontrol('epdk: üretim MWh→GWh', abs(v[('elk_uretim', 2024)][17] - 26276.48043) < 1e-6)

    # 2021 Word: geniş tür tablosu, İstanbul yakaları ayrı → toplanır
    d21 = _docx([
        ('p', 'Tablo 1.15: Faturalanan Tüketimin İllere ve Tüketici Türüne Göre Dağılımı (MWh)'),
        ('t', [['İller', 'Aydınlatma', 'Mesken', 'Sanayi', 'Tarımsal Sulama', 'Ticarethane', 'Genel Toplam', 'Payı (%)'],
               ['ADANA', '128.882', '1.905.074', '4.047.205', '202.339', '1.482.163', '7.765.662', '3,07'],
               ['İSTANBUL (ANADOLU)', '209.010', '4.683.517', '3.646.147', '3.987', '4.839.333', '13.381.994', '5,29'],
               ['İSTANBUL (AVRUPA)', '344.532', '7.907.430', '8.770.506', '6.236', '10.404.061', '27.432.764', '10,84']]),
    ])
    t21 = epdk.Toplayici()
    epdk.isle(d21, 2021, epdk.ELK_TABLO, t21)
    v21 = t21.bitir()
    kontrol('epdk: geniş tablo mesken', v21[('elk_mesken', 2021)][1] == 1905.074, str(v21.get(('elk_mesken', 2021))))
    kontrol('epdk: İstanbul yakaları toplandı', abs(v21[('elk_tuketim', 2021)][34] - 40814.758) < 1e-6, str(v21.get(('elk_tuketim', 2021))))

    # 2025 Excel ek: başlık İçindekiler'den; uzun tablo iki yıl; 2024 değeri bu rapordan (düzeltilmiş) alınır
    import io as _io
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Tablo 3'
    for r in [[None, None, 2024, None, 2025, None, None], ['İl Adı', 'Tüketici Türü', 'Miktar (MWh)', 'Pay(%)', 'Miktar (MWh)', 'Pay(%)', 'Değişim (%)'],
              ['YALOVA', 'Mesken', 275766.154, 0.001, 283915.05, 0.001, 0.03], [None, 'İl Toplam', 927902.84592, 0.003, 943484.93, 0.003, 0.02]]:
        ws.append(r)
    ic = wb.create_sheet('İçindekiler')
    ic.append(['Tablo 3: Faturalanan Tüketimin İllere ve Tüketici Türüne Göre Dağılımı '])
    b = _io.BytesIO()
    wb.save(b)
    t25 = epdk.Toplayici()
    kontrol('epdk: Excel ek tanındı', len(epdk.isle(b.getvalue(), 2025, epdk.ELK_TABLO, t25)) == 1)
    v = epdk.birlestir([(2024, t), (2025, t25)])
    kontrol('epdk: Excel iki yıl', abs(v[('elk_tuketim', 2025)][77] - 943.48493) < 1e-6)
    kontrol('epdk: yeni rapordaki düzeltilmiş değer öncelikli', abs(v[('elk_tuketim', 2024)][77] - 927.90284592) < 1e-6 and v[('elk_tuketim', 2024)][34] == 44183.35,
            str(v[('elk_tuketim', 2024)]))

    # doğal gaz: il ve şirket satırları karışık abone tablosu ("İZMİR DOĞALGAZ ..." şirketi il sayılmamalı), tüketim, Excel blokları
    g = _docx([
        ('p', 'Tablo 7.4: 2024 Yılı Sonu İtibarıyla İl ve Dağıtım Şirketi bazında Abone ve Serbest Tüketici Sayısının Dağılımı'),
        ('t', [['İl/Şirket', 'Abone Sayısı*', 'Serbest Tüketici Sayısı*'], ['ADANA', '249.571', '2.609'], ['AKSA ÇUKUROVA DOĞAL GAZ DAĞITIM ANONİM ŞİRKETİ', '249.571', '2.609'],
               ['İZMİR', '1.013.888', '14.686'], ['İZMİR DOĞALGAZ DAĞITIM TİCARET VE TAAHHÜT ANONİM ŞİRKETİ', '1', '1'], ['Genel Toplam', '21.035.070', '808.654']]),
        ('p', 'Tablo 8.3: 2024 yılı İl Bazında Tüketim Miktarları(Milyon Sm3)'),
        ('t', [['İl Adı', 'CNG', 'Boru Gazı', 'LNG', 'Oto CNG', 'Genel Toplam'], ['ADANA', '1,831', '546,944', '5,452', '', '554,227'], ['DAHİLİ KULLANIM GAZI', '', '177,080', '', '', '177,080']]),
    ])
    tg = epdk.Toplayici()
    epdk.isle(g, 2024, epdk.GAZ_TABLO, tg)
    vg = tg.bitir()
    kontrol('epdk: gaz abone (şirket satırı il sayılmadı)', vg[('gaz_abone', 2024)] == {1: 249571.0, 35: 1013888.0}, str(vg.get(('gaz_abone', 2024))))
    kontrol('epdk: gaz tüketim', vg[('gaz_tuketim', 2024)] == {1: 554.227}, str(vg.get(('gaz_tuketim', 2024))))
    tb = epdk.Toplayici()
    epdk.gaz_satis_bloklari(tb, [['Tablo-13 ...'], ['ADANA', 'Lisans Tipi', 'Sanayi Sektörü', 'Konutlar', 'Genel Toplam'],
                                 ['AKSA', 'Dağıtım Lisansı', 1.0, 2.0, 3.0], [None, 'TOPLAM', 357081621.5, 169310421.7, 639526651.13],
                                 ['BOTAŞ', 'İthalat Lisansı', 5.0, None, 5.0], [None, 'TOPLAM', 1.0, 1.0, 138585781.67]], 2025)
    # petrol: 2025 eki (adlı Toplam sütunu) ve 2024 il sayfaları (adsız toplam sütunu)
    tp = epdk.Toplayici()
    epdk.petrol_teslim(tp, [['Tablo 16: 2025 Yılı İller Bazında Petrol Ürünü Teslimlerinin ...'], [],
                            ['İl', 'Lisans Sahibinin Ünvanı', 'Benzin Türleri', None, None, 'Motorin Türleri', None, 'Diğer Ürünler', 'Toplam (Ton)'],
                            [None, None, 'Bayiye Teslim', 'İhrakiye-İhracat', 'Diğer Teslim', 'Bayiye Teslim', 'Diğer Teslim', 'Bayiye Teslim', None],
                            ['ADANA', 'PETROL OFİSİ', 1.0, 0, 2.0, 3.0, 0, 0, 6.0],
                            [None, 'İl Toplam', 100.0, 1.0, 10.0, 500.0, 5.0, 2.0, 618.0]], 2025)
    epdk.petrol_teslim(tp, [['TÜRKİYE'], [None, 'YIL : 2024'], [None, None, 'Benzin Türleri', None, 'Motorin Türleri', None, 'Diğer Ürünler'],
                            ['İL', 'Lisans Sahibinin Unvanı', 'Bayiye Teslim', 'Diğer Teslim', 'Bayiye Teslim', 'Diğer Teslim', 'Bayiye Teslim', None],
                            ['ADIYAMAN', 'OPET', 4972.5, 0, 38129.5, 0, 0, 43102.0], [None, 'İl Toplam', 17605.4, 0, 183444.6, 7247.7, 3.0, 208300.7]], 2024)
    vp = tp.bitir()
    kontrol('epdk: petrol 2025', vp[('petrol_benzin', 2025)] == {1: 111.0} and vp[('petrol_motorin', 2025)] == {1: 505.0} and vp[('petrol_toplam', 2025)] == {1: 618.0}, str(vp))
    kontrol('epdk: petrol 2024 il sayfası', abs(vp[('petrol_motorin', 2024)][2] - 190692.3) < 1e-6 and vp[('petrol_toplam', 2024)] == {2: 208300.7}, str(vp))
    # LPG: tablo B sütunundan başlıyor (A boş), başlık iki satır
    tl = epdk.Toplayici()
    epdk.isle(_docx([('p', 'Tablo 3.11: 2024 Yılı LPG Satışlarının İllere ve Ürün Türlerine Göre Dağılımı'),
                     ('t', [['', 'Tablo 3.11 ...'], ['', 'İl', ('Tüplü', 2), ('Dökme', 2), ('Otogaz', 2), ('Toplam', 2)],
                            ['', '', 'Miktar (ton)', 'Pay (%)', 'Miktar (ton)', 'Pay (%)', 'Miktar (ton)', 'Pay (%)', 'Miktar (ton)', 'Pay (%)'],
                            ['', 'ANKARA', '18.328,12', '3,20', '2.438,04', '2,04', '378.987,10', '10,99', '399.753,27', '9,66']]),
                     ('p', 'Tablo 3.12: 2024 Yılı Aralık Ayında LPG Satışı Yapılan Tüplügaz ve Otogaz Bayi  Sayısı ile Dökme Kullanıcı Sayısının İllere Göre Dağılımı'),
                     ('t', [['İl', 'Tüplügaz Bayi Sayısı', 'Dökme Kullanıcı Sayısı', 'Otogaz Bayi Sayısı'], ['ADANA', '195', '117', '251']])]), 2024, epdk.LPG_TABLO, tl)
    vl = tl.bitir()
    kontrol('epdk: LPG satış ve bayi', vl.get(('lpg_toplam', 2024)) == {6: 399753.27} and vl.get(('lpg_otogaz', 2024)) == {6: 378987.1}
            and vl.get(('lpg_otogaz_bayi', 2024)) == {1: 251.0} and vl.get(('lpg_tup_bayi', 2024)) == {1: 195.0}, str(vl))
    kontrol('epdk: Excel il blokları (başlıksız blok alınmaz)', tb.bitir() == {('gaz_tuketim', 2025): {1: 639.52665113}}, str(tb.d))


def test_btk():
    html = ('<div class="matrix-block"><a href="https://www.btk.gov.tr/s3/x/2026/05/aa.pdf" target="_blank"><span>Bülten</span><span>2020-2025</span></a>'
            '<a href="https://www.btk.gov.tr/s3/x/2026/03/bb.pdf"><span>2019 - 2024</span></a></div>')
    kontrol('btk: bülten bağlantıları', [b[:2] for b in btk.bultenler(html)] == [(2025, 2020), (2024, 2019)], str(btk.bultenler(html)))
    sayfa = """                                   ADANA
                                                          2020        2021        2022        2023        2024        2025
  Nüfus (Population)                                  2.258.718   2.263.373   2.274.106   2.270.298   2.280.484   2.283.609
  Sabit Telefon Erişim Hat Sayısı (Number of Fixed Telephony Access Lines)  223.405  223.688  201.059  177.643  162.293  155.713
  Mobil Telefon Abone Sayısı - Toplam (Number of Mobile Telephony Subscriptions - Total)  2.154.007  2.264.528  2.353.513  2.465.346  2.532.790  2.661.252
  Mobil Telefon Abone Sayısı - 2N (2G)                 31.353      34.118      55.641      32.072      28.585      25.792
  Mobil Telefon Abone Sayısı 3N+4.5N (3G+4.5G)      2.122.654   2.230.410   2.297.872   2.433.274   2.504.205   2.635.460
  Fiber                                                114.239     132.074     144.191     150.694     168.761     188.447
  Kablo (Cable)
  Kablo TV Abone Sayısı (Number of Cable TV Subscriptions)                              53.551      56.782      61.330
  Fiber-Optik Kablo Uzunluğu-km (The Length of Fiber-km)   9.734  10.459  10.980  11.655  12.278  13.280
  4.5 Mobil Kapsama Oranları (4.5 Mobile Coverage Rates)  99,95
                                                    1
"""
    d = btk.oku('TOPLAM\n2020 2021\n\f' + sayfa + '\f')
    a = d.get(1, {})
    kontrol('btk: il sayfası', a.get('mobil_abone', {}).get(2025) == 2661252 and a.get('sabit_hat', {}).get(2020) == 223405 and a.get('fiber_km', {}).get(2023) == 11655, str(a))
    kontrol('btk: 2N/3N satırları toplam sayılmadı, fiber abone', a.get('fiber_abone', {}).get(2021) == 132074 and len(a.get('mobil_abone', {})) == 6, str(a.get('fiber_abone')))
    kontrol('btk: eksik yıllar en yeni yıllara hizalanır', a.get('kablo_tv') == {2023: 53551, 2024: 56782, 2025: 61330}, str(a.get('kablo_tv')))


def test_dhmi():
    e = {a: dhmi.havalimani_il(a) for a in ['İstanbul Sabiha Gökçen (*)', 'Tekirdağ Çorlu Atatürk', 'Muğla Milas-Bodrum', 'Gazipaşa Alanya (*)', 'Çukurova (*)',
                                             'Ordu-Giresun', 'Kapadokya', 'Zafer(*)', 'Şanlıurfa GAP', 'Kocaeli Cengiz Topel', 'TÜRKİYE GENELİ', 'DHMİ TOPLAMI']}
    kontrol('dhmi: havalimanı → il', e == {'İstanbul Sabiha Gökçen (*)': 34, 'Tekirdağ Çorlu Atatürk': 59, 'Muğla Milas-Bodrum': 48, 'Gazipaşa Alanya (*)': 7,
                                          'Çukurova (*)': 33, 'Ordu-Giresun': 52, 'Kapadokya': 50, 'Zafer(*)': 43, 'Şanlıurfa GAP': 63,
                                          'Kocaeli Cengiz Topel': 41, 'TÜRKİYE GENELİ': None, 'DHMİ TOPLAMI': None}, str(e))
    import io as _io
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'YOLCU'
    for r in [['YOLCU TRAFİĞİ (Gelen-Giden)'], ['Havalimanları', '2024 ARALIK SONU', None, None, '2025 ARALIK SONU', None, None, '2025/2024 (%)'],
              [None, 'İç Hat', 'Dış Hat', 'Toplam', 'İç Hat', 'Dış Hat', 'Toplam', 'İç Hat'],
              ['İstanbul (*)', 1, 2, 3, 10, 20, 30, 0], ['İstanbul Sabiha Gökçen (*)', 1, 1, 2, 5, 5, 10, 0], ['Antalya', 4, 4, 8, 6, 6, 12, 0],
              ['Gazipaşa Alanya (*)', 1, 0, 1, 2, 0, 2, 0], ['TÜRKİYE GENELİ', 9, 9, 18, 9, 9, 18, 0]]:
        ws.append(r)
    b = _io.BytesIO()
    wb.save(b)
    o, es = dhmi.oku(b.getvalue())
    kontrol('dhmi: il toplamları (iki havalimanı toplanır)', o['yolcu'][2025] == {34: 40, 7: 14} and o['yolcu'][2024] == {34: 5, 7: 9} and o['yolcu_dis'][2025][34] == 25 and not es, str(o))
    h = '<td>KASIM SONU</td><a href="/Lists/Istatislikler/Attachments/428/YOLCU.pdf"></a><td>ARALIK SONU</td><td><a href="/Lists/Istatislikler/Attachments/429/T%C3%9CM%20U%C3%87AK.pdf">'
    kontrol('dhmi: yıl sonu eki', dhmi.aralik_eki(h) == 'https://www.dhmi.gov.tr/Lists/Istatislikler/Attachments/429/T%C3%9CM%C3%9C.xlsx', str(dhmi.aralik_eki(h)))


def test_tuik_bulten():
    import io as _io
    import openpyxl
    def xl(sayfalar):
        wb = openpyxl.Workbook()
        wb.remove(wb.active)
        for ad, rows in sayfalar:
            ws = wb.create_sheet(ad)
            for r in rows:
                ws.append(r)
        b = _io.BytesIO()
        wb.save(b)
        return b.getvalue()
    goc = [c for c in tuik_bulten.TANIM if c[1].startswith('illerin aldigi')][0][4]
    x = xl([('Tablo', [['İllerin aldığı göç, verdiği göç, net göç ve net göç hızı, 2024-2025'], [None, None, '2024-2025', None, None, None],
                       ['İBBS', 'İl', 'Aldığı göç', 'Verdiği göç', 'Net göç', 'Net göç hızı (‰)'],
                       ['TR621', 'Adana', 52000, 55000, -3000, -1.3], ['TR100', 'İstanbul', 400000, 420000, -20000, -1.2], ['', 'Toplam', 1, 1, 0, 0]])])
    o = tuik_bulten.tablo_oku(x, 2025, goc)
    kontrol('tuik_bulten: göç sütunları ve yıl', o.get('goc_alinan') == {2025: {1: 52000, 34: 400000}} and o.get('goc_net', {}).get(2025, {}).get(34) == -20000
            and o.get('goc_net_hiz', {}).get(2025, {}).get(1) == -1.3, str(o))
    x2 = xl([('2025', [['İllere göre müze, eser ve ziyaretçi sayıları'], ['İl', 'Müze sayısı', 'Eser sayısı', 'Ziyaretçi sayısı'], ['TR100 İstanbul', 120, 5, 18307485], ['Ankara', 40, 3, 4642683]])])
    m = [c for c in tuik_bulten.TANIM if 'muze' in c[1]][0][4]
    o2 = tuik_bulten.tablo_oku(x2, 2024, m)
    kontrol('tuik_bulten: müze (sayfa yılı, TR kodlu il)', o2.get('muze') == {2025: {34: 120, 6: 40}} and o2['muze_ziyaretci'][2025][6] == 4642683, str(o2))


def test_saglik():
    import saglik
    # gerçek yıllık satırları (2024 ve 2017; 2017'de yazı tipi eşlemesi bozuk: 'Elaz', 'stanbul', ameliyat hücresi boş)
    gercek = ['Adana | 32 | 7.203 | 31,6 | 4.642 | 1.551 | 82,1 | 6,8 | 782 | 2.916',
              'Adana | 31 | 7.201 | 32,5 | 3.426 | 1.312 | 58,2 | 5,9',
              'Adana | 693 | 3.198 | 54 | 41.046 | 86 | 25.773',
              'Adana | 68 | 33.537 | 106 | 21.514 | 14,8',
              'Adana | 15.368.016 | 16.042.613 | 13,8 | 1.274.198 | 0,56',
              'Adana | 422.689 | 1.801.913 | 203.643 | 68,5 | 4,3 | 58,7 | 2,0',
              'Antalya | 451.055 | 1.607.252 | 65,1 | 3,6 | 66,7 | 1,9 | 18,0',
              'Adana | 2.971 | 1.384 | 1.502 | 5.857 | 1.212 | 1.262 | 6.921 | 1.722 | 7.902',
              'Türkiye | 3.498 | 24.490 | 5.664 | 15.124 | 11,2']
    bek = ['kurum', 'kurum', 'ahb_acil', 'acil', 'kullanim', 'yatis', 'yatis', 'personel', 'acil']
    bulunan = []
    for s, b in zip(gercek, bek):
        ad, v = saglik.satir_ayir(s)
        t = next((t[0] for t in saglik.TABLOLAR if t[1](v)), None)
        if t is None and saglik._yatis_bosluklu(v) and saglik._yatis(saglik._yatis_bosluklu(v)):
            t = 'yatis'
        bulunan.append(t)
    kontrol('saglik: tablolar sütun ilişkisinden tanınır', bulunan == bek, str(bulunan))
    ad, v = saglik.satir_ayir('Artvin | 169.280 | 39,8 | 60,2 | 0,0 | 15,0 | 18,6')
    kontrol('saglik: yüzde tablosu satırı yatış sanılmaz', not saglik._yatis(v) and not saglik._yatis_bosluklu(v))
    kontrol('saglik: bozuk il adları', [saglik.il_bul(a) for a in ('Elaz', 'stanbul', 'anakkale', 'Kahramanmara', 'rnak', 'Tekirda', 'Kars')] == [23, 34, 17, 46, 73, 59, 36])
    kontrol('saglik: yıl ve PDF bağlantıları',
            saglik.yil_sayfalari('<a href="/TR-107087/saglik-istatistikleri-yilligi-2023.html">x</a><a href="/TR-93572/saglik-istatistikleri-yilligi-2017.html">') ==
            {2023: 'https://sbsgm.saglik.gov.tr/TR-107087/saglik-istatistikleri-yilligi-2023.html', 2017: 'https://sbsgm.saglik.gov.tr/TR-93572/saglik-istatistikleri-yilligi-2017.html'}
            and saglik.pdf_bul('<a href="https://dosyamerkez.saglik.gov.tr/Eklenti/50500/0/siy2023pdf.pdf">') == 'https://dosyamerkez.saglik.gov.tr/Eklenti/50500/0/siy2023pdf.pdf')
    # pdfium yolu: 81 il, iki sayfaya bölünmüş personel tablosu + başlık satırları
    import io
    try:   # PDF üretimi yalnızca reportlab ve DejaVu yazı tipi olan ortamda denenir (toplama ortamında gerekmez)
        from reportlab.pdfgen import canvas
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        import pypdfium2  # noqa: F401
        pdfmetrics.registerFont(TTFont('DV', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
    except Exception as e:
        print('  (saglik PDF testi atlandı: ' + str(e)[:80] + ')')
        return
    from ortak import iller
    by, _ = iller()
    tr_fmt = lambda x: f'{x:,}'.replace(',', '.')
    buf = io.BytesIO(); c = canvas.Canvas(buf, pagesize=(595, 842))
    satir = []
    for pl in sorted(by):
        u, p_, a = 100 + pl * 7, 50 + pl, pl % 5
        satir.append((by[pl]['ad'], [u, p_, a, u + p_ + a, 10 + pl, 20 + pl, 300 + pl * 11, 40 + pl, 1000 + pl]))
    satir.append(('Türkiye', [9000, 4000, 1000, 14000, 2000, 3000, 50000, 5000, 60000]))
    for parca in (satir[:41], satir[41:]):
        c.setFont('DV', 7); c.drawString(40, 800, 'Tablo 10.12. İllere Göre Bazı Sağlık Göstergeleri, 2024')
        c.drawString(40, 785, 'İl Adı    Uzman Hekim   Pratisyen Hekim   Asistan')
        y = 760
        for ad, v in parca:
            c.drawString(40, y, ad)
            for i, x in enumerate(v):
                c.drawRightString(170 + i * 45, y, tr_fmt(x))
            y -= 16
        c.showPage()
    c.save()
    sayfalar = saglik.pdf_satirlari(buf.getvalue())
    alan, bilgi = saglik.tablolari_oku(sayfalar)
    kontrol('saglik: PDF → 81 il personel', bilgi['personel'] == 81 and alan['hemsire'][0][34] == 300 + 34 * 11
            and alan['uzman'][1] == 9000 and alan['ebe'][0][81] == 121, str(bilgi))


def test_eski_seri():
    ortak.ESKI_SERI_YAS = ESKI_GERCEK
    try:
        kontrol('eski seri: 2018 biten seri 2026da eski', ortak.eski_seri_mi({'2010': 1, '2018': 2}, 2026) and not ortak.eski_seri_mi({'2019': 1}, 2026))
        p = ortak.Paket('x', 'X', 'https://x', 'x_')
        ok = p.il_gosterge({'kod': 'x_a', 'ad': 'A'}, {2010: {i: i for i in range(1, 82)}})
        kontrol('eski seri: Paket uyarıyla alır', ok and p.d['gostergeler'][0].get('guncel_degil') == 2010 and 'güncellenmiyor' in p.d['gostergeler'][0]['aciklama'], str(p.d.get('mesajlar')))
    finally:
        ortak.ESKI_SERI_YAS = 100


def test_donem():
    from tuik_cip import donem_carpanlari, donem_duzelt
    s = {2012: {1: 10, 2: 10}, 2013: {1: 11, 2: 11}, 2014: {1: 22, 2: 23}, 2015: {1: 23, 2: 23}, 2016: {1: 12, 2: 12}, 2017: {1: 12, 2: 13}}
    c = donem_carpanlari(s)
    kontrol('dönem: iki dönem toplamı yılları yarıya', [y for y in sorted(c) if c[y] != 1] == [2014, 2015] and donem_duzelt(s, c)[2014][1] == 11)
    from tuik_cip import coz_donem
    j = {'tarihler': ['2026/1', '2025/1', '2025/0', '2013/0'], 'veriler': [{'duzeyKodu': '42', 'veri': ['989380', '976383', '965476', '716172']}]}
    d = coz_donem(j)
    kontrol('dönem: yıl sonu (Aralık), yoksa Haziran', d[2025][42] == 965476 and d[2026][42] == 989380 and d[2013][42] == 716172, str(d))
    kontrol('dönem: normal artış dokunulmaz', all(v == 1 for v in donem_carpanlari({2010: {1: 10}, 2011: {1: 15}, 2012: {1: 16}}).values()))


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
    test_iskur_ek()
    test_turkpatent()
    test_yok_denetim()
    test_ticaret()
    test_denetim_duzeltme()
    test_hava()
    test_saglik()
    test_eski_seri()
    test_donem()
    test_tuik_bulten_olum()
    test_afad_meb()
    test_medas()
    test_epdk()
    test_btk()
    test_dhmi()
    test_tuik_bulten()
    test_sgk(sys.argv[1] if len(sys.argv) > 1 else None)
    print(f'{OK} PASS, {len(HATA)} FAIL')
    sys.exit(1 if HATA else 0)
