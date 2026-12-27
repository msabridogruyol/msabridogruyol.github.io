"""27 Aralık 2026 mevzuat güncellemesi (takip.json'daki değişikliklere göre).

- TTK m. 33, 38, 51, 562: 2027 idari para cezası tutarları (10/12/2026 tarihli ve 33456 sayılı RG, Ticaret Bakanlığı tebliği).
- TKHK m. 88: metin sonundaki m. 77 ceza tablosu 2027 tutarları (25/12/2026 tarihli ve 33471 sayılı RG); m. 77 dipnotu ve anlatımları.
- 5510 geçici m. 78: resmî metindeki yazım düzeltmesi ("ashup" -> "mahsup").
- 5510 geçici m. 113 ve 114: 7599 sayılı Kanunla eklenen yeni maddeler.
CMK m. 141, 144, 253, 273, 277, 297, TTK m. 1534 ve 5510 geçici m. 108'deki farklar yalnızca dipnot numarası/metin notu
kaymasıdır; içerik aynı olduğu için dokunulmaz (taban yenilenince takipte görünmez).
Her anlatım değişikliği araclar/anlatim_duzeltmeleri.json'a işlenir.
"""
import json, os, re

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, 'veri')
TARIH = '2026-12-27'
yukle = lambda ad: json.load(open(os.path.join(VERI, ad), encoding='utf-8'))
def kaydet(ad, d):
    json.dump(d, open(os.path.join(VERI, ad), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

takip = yukle('takip.json')
YENI = {d['id']: d for k in takip['kanunlar'] for d in k['degisen']}
EKLENEN = {d['id']: d for k in takip['kanunlar'] for d in k['yeni']}
LOG = json.load(open(os.path.join(KOK, 'araclar', 'anlatim_duzeltmeleri.json'), encoding='utf-8'))

def logla(mid, sev, alan, eski, yeni, neden, dayanak):
    LOG.append({'id': mid, 'seviye': sev, 'alan': alan, 'eski': eski, 'yeni': yeni, 'neden': neden, 'dayanak': dayanak,
                'tarih': TARIH, 'kaynak': 'mevzuat güncellemesi 2027'})

def metni_yenile(m):
    y = YENI[m['id']]
    assert m['metin'] == y['eski'], m['id'] + ': sitedeki metin takip tabanıyla aynı değil'
    m['metin'] = y['yeni']

def anlatim_degistir(m, esle, neden, dayanak):
    for sev in ('cocuk', 'genc', 'yetiskin'):
        for alan, v in list((m.get(sev) or {}).items()):
            if not isinstance(v, str): continue
            yeni = v
            for a, b in esle: yeni = yeni.replace(a, b)
            if yeni != v:
                m[sev][alan] = yeni; logla(m['id'], sev, alan, v, yeni, neden, dayanak)

# ---------- TTK ----------
ttk = yukle('ttk.json')
TTK_TUTAR = [('22.194', '28.370'), ('44.443', '56.811'), ('88.997', '113.764'), ('173.801', '222.169')]
TTK_DN = [('17/12/2025 tarihli ve 33110 sayılı', '10/12/2026 tarihli ve 33456 sayılı'), ('2026 Yılında', '2027 Yılında'),
          ('1/1/2026 ile 31/12/2026', '1/1/2027 ile 31/12/2027')]
TTK_DEG = [("17/12/2025 tarihli Resmî Gazete'de", "10/12/2026 tarihli Resmî Gazete'de"), ('17/12/2025 tarihli Ticaret Bakanlığı Tebliğiyle', '10/12/2026 tarihli Ticaret Bakanlığı Tebliğiyle'),
           ('1/1/2026–31/12/2026', '1/1/2027–31/12/2027')]
TTK_ANL = TTK_TUTAR + [('2026 için', '2027 için'), ('2026 yılı için', '2027 yılı için'), ('(2026)', '(2027)'), ('2026 yılı Ticaret Bakanlığı Tebliğiyle', '2027 yılı Ticaret Bakanlığı Tebliğiyle')]
for m in ttk['maddeler']:
    if m['id'] not in ('ttk-m33', 'ttk-m38', 'ttk-m51', 'ttk-m562'): continue
    metni_yenile(m)
    m['dipnot'] = [re.sub('|'.join(map(re.escape, [a for a, _ in TTK_DN])), lambda x: dict(TTK_DN)[x.group(0)], dn) if '33110' in dn else dn for dn in m['dipnot']]
    for a, b in TTK_DEG: m['degisiklik'] = m['degisiklik'].replace(a, b)
    anlatim_degistir(m, TTK_ANL, '2027 yılı idari para cezası tutarları metne işlendi; anlatımdaki tutar ve yıl güncellendi.',
                     '10/12/2026 tarihli ve 33456 sayılı RG, 6102 sayılı Kanuna göre 2027 yılında uygulanacak idari para cezalarına ilişkin tebliğ')
ttk['kanun']['metin_tarihi'] = TARIH
kaydet('ttk.json', ttk)

# ---------- TKHK ----------
tkhk = yukle('tkhk.json')
y88 = YENI['tkhk-m88']
TUT = {}
for a, b in zip(y88['eski'], y88['yeni']):
    for x, z in zip(re.findall(r'\d{1,3}(?:\.\d{3})+', a), re.findall(r'\d{1,3}(?:\.\d{3})+', b)):
        if x != z: TUT[x] = z
TKHK_ANL = [(a, b) for a, b in TUT.items()] + [('1/1/2026', '1/1/2027'), ('2026 yılı için', '2027 yılı için'), ('23/12/2025 tarihli Tebliğ', '25/12/2026 tarihli Tebliğ')]
for m in tkhk['maddeler']:
    if m['id'] == 'tkhk-m88':
        metni_yenile(m)
    if m['id'] == 'tkhk-m77':
        m['dipnot'] = [dn.replace('1/1/2026', '1/1/2027') for dn in m['dipnot']]
    if m['id'] in ('tkhk-m77', 'tkhk-m88'):
        anlatim_degistir(m, TKHK_ANL, '2027 yılı idari para cezası tablosu metne işlendi; anlatımdaki tutar, tarih ve tebliğ güncellendi.',
                         '25/12/2026 tarihli ve 33471 sayılı RG, 6502 sayılı Kanunun 77 nci maddesine göre 2027 yılında uygulanacak idari para cezalarına ilişkin tebliğ')
tkhk['kanun']['metin_tarihi'] = TARIH
kaydet('tkhk.json', tkhk)

# ---------- 5510 ----------
ss = yukle('ssgss.json')
for m in ss['maddeler']:
    if m['id'] == 'ssgss-g78': metni_yenile(m)
YAPI = next(m['yapi'] for m in ss['maddeler'] if m['id'] == 'ssgss-g112')
YENI_MADDELER = [{
    'id': 'ssgss-g113', 'tur': 'gecici', 'no': 'Geçici 113', 'sira': 10113, 'baslik': 'Geçici Madde 113', 'yapi': YAPI,
    'yururluk': {'durum': 'yururlukte', 'not': None},
    'degisiklik': 'Madde 3/12/2026 tarihli ve 7599 sayılı Kanunla eklenmiştir.',
    'kavramlar': ['götürü bedel', 'kamu üniversitesi sağlık hizmeti sunucuları', 'terkin'], 'iliskili': ['ssgss-m73'],
    'metin': EKLENEN['ssgss-g113']['metin'], 'metin_not': '(Ek: 3/12/2026-7599 sayılı Kanun)', 'dipnot': [],
    'cocuk': {
        'ozet': "Sosyal Güvenlik Kurumu 2026 yılında bazı kamu üniversitesi hastaneleriyle, verilecek tedaviler için önceden belirlenmiş sabit bir tutar (götürü bedel) üzerinden anlaştı. Hastanelerin 2026 sonuna kadar bu anlaşmayla verdiği tedavilerin toplamı bu tutardan düşük kalırsa, aradaki fark silinir.",
        'hikaye': "Bir üniversite hastanesinin 2026 yılında bu anlaşmayla verdiği tedavilerin toplamı, anlaşılan sabit tutardan az kaldı. Aradaki fark silindi."},
    'genc': {
        'aciklama': "2026 yılında Kurumla götürü bedel üzerinden hizmet alım sözleşmesi yapmış kamu üniversitesi sağlık hizmeti sunucularının, 31/12/2026'ya kadar bu sözleşme kapsamında verdikleri tedavi hizmetlerinin toplam tahakkuk tutarı götürü bedel sözleşme tutarından düşükse, aradaki fark terkin edilir (silinir). Terkin edilen tutar, Bakanlık bütçesine bu amaçla tahsis edilecek ödenekten karşılanır. Usul ve esasları, Hazine ve Maliye Bakanlığının görüşü alınarak Kurum belirler.",
        'ornek': "Götürü bedel sözleşme tutarı 100 birim olan bir kamu üniversitesi hastanesinin, 2026 yılında bu sözleşme kapsamında verdiği tedavi hizmetlerinin toplam tahakkuk tutarı 90 birim olursa, aradaki 10 birimlik fark terkin edilir.",
        'neden_onemli': "Kamu üniversitesi hastanelerinin 2026 yılı götürü bedel sözleşmelerinde tahakkuk ile sözleşme tutarı arasındaki farkın nasıl karşılanacağını düzenler."},
    'yetiskin': {
        'ozet': "2026 yılında götürü bedel üzerinden hizmet alım sözleşmesi yapılmış kamu üniversitesi sağlık hizmeti sunucularının Kuruma 31/12/2026'ya kadar bu sözleşme kapsamında verdikleri tedavi hizmetlerine ilişkin toplam tahakkuk tutarı, götürü bedel sözleşme tutarından düşük kalırsa aradaki fark terkin edilir. Terkin edilen tutar Bakanlık bütçesine bu amaçla tahsis edilecek ödenekten karşılanır; usul ve esaslar Hazine ve Maliye Bakanlığının görüşü alınarak Kurumca belirlenir.",
        'ornek': "Madde yalnızca 2026 yılında götürü bedel üzerinden sözleşme yapmış kamu üniversitesi sağlık hizmeti sunucularını ve 31/12/2026'ya kadar verilen tedavi hizmetlerini kapsar."},
    'guncel_not': None,
}, {
    'id': 'ssgss-g114', 'tur': 'gecici', 'no': 'Geçici 114', 'sira': 10114, 'baslik': 'Geçici Madde 114', 'yapi': YAPI,
    'yururluk': {'durum': 'yururlukte', 'not': None},
    'degisiklik': 'Madde 3/12/2026 tarihli ve 7599 sayılı Kanunla eklenmiştir.',
    'kavramlar': ['genel sağlık sigortası primi', 'tahsilden vazgeçme', 'gecikme cezası', 'gecikme zammı'], 'iliskili': ['ssgss-m60'],
    'metin': EKLENEN['ssgss-g114']['metin'], 'metin_not': '(Ek: 3/12/2026-7599 sayılı Kanun)', 'dipnot': [],
    'cocuk': {
        'ozet': "Genel sağlık sigortası primini Kanunun 60. maddesinin (g) bendine göre ödeyen kişilerin, 1 Ocak 2017'den önceki dönemlere ait ödenmemiş primleri ile bunların gecikme cezası ve gecikme zammı artık istenmez. Bu maddenin yayımlandığı güne kadar ödenmiş primler ise geri verilmez.",
        'hikaye': "Ali'nin, 60. maddenin (g) bendine göre ödemesi gereken 2015 yılına ait genel sağlık sigortası primi ödenmemişti. Bu madde yürürlüğe girince bu prim ve gecikme cezası artık istenmedi."},
    'genc': {
        'aciklama': "Kanunun 60. maddesinin birinci fıkrasının (g) bendi kapsamındaki kişilerin 1/1/2017'den önceki dönemlere ait ödenmemiş genel sağlık sigortası primleri ile gecikme cezası ve gecikme zammı gibi fer'î alacakların tamamının tahsilinden vazgeçilir. Maddenin yayımlandığı tarihe kadar bu dönemler için ödenmiş primler iade edilmez ve mahsup edilmez.",
        'ornek': "60. maddenin birinci fıkrasının (g) bendi kapsamında 2015 ve 2018 yıllarına ait ödenmemiş primi bulunan bir kişinin 2015 yılına ait prim ve fer'î alacaklarının tahsilinden vazgeçilir; 2018 yılına ait borç bu maddenin kapsamında değildir.",
        'neden_onemli': "1/1/2017'den önceki dönemlere ait genel sağlık sigortası prim borçlarının akıbetini belirler."},
    'yetiskin': {
        'ozet': "5510 sayılı Kanunun 60/1-(g) bendi kapsamında 1/1/2017'den önceki dönemlere ait olup ödenmemiş genel sağlık sigortası primleri ile gecikme cezası ve gecikme zammı gibi fer'î alacakların tamamının tahsilinden vazgeçilir. Maddenin yayımı tarihine kadar bu süreler için ödenmiş primler iade ve mahsup edilmez.",
        'ornek': "Madde yalnızca 60/1-(g) kapsamındaki ve 1/1/2017'den önceki dönemlere ait prim borçlarını kapsar; aynı kişinin bu tarihten sonraki dönemlere ait borçları kapsam dışındadır."},
    'guncel_not': None,
}]
var = {m['id'] for m in ss['maddeler']}
for ym in YENI_MADDELER:
    if ym['id'] not in var: ss['maddeler'].append(ym)
ss['maddeler'].sort(key=lambda m: m['sira'])
ss['kanun']['metin_tarihi'] = TARIH
kaydet('ssgss.json', ss)

# ---------- dizin ve arama ----------
dizin = yukle('dizin.json')
for k in dizin['kanunlar']:
    if k['id'] in ('ttk', 'tkhk', 'ssgss'): k['metin_tarihi'] = TARIH
    if k['id'] == 'ssgss':
        k['madde'] = len(ss['maddeler'])
        k['yururlukte'] = sum(1 for m in ss['maddeler'] if (m.get('yururluk') or {}).get('durum') == 'yururlukte')
kaydet('dizin.json', dizin)
arama = yukle('arama.json')
var = {x[1] for x in arama}
yer = next(i for i, x in enumerate(arama) if x[1] == 'ssgss-g112') + 1
for ym in YENI_MADDELER:
    if ym['id'] not in var:
        arama.insert(yer, ['ssgss', ym['id'], ym['no'], ym['baslik'], ' '.join(ym['kavramlar'])]); yer += 1
kaydet('arama.json', arama)
json.dump(LOG, open(os.path.join(KOK, 'araclar', 'anlatim_duzeltmeleri.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('tamam; TKHK tutar eşlemesi:', len(TUT))
