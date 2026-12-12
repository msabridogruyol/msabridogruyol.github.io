# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""YÖK Yükseköğretim İstatistikleri — il ve ilçe düzeyinde öğrenci, yeni kayıt, mezun, öğretim elemanı;
ilçe başına o ilçede birimi olan üniversiteler ve öğrencileri (meslek yüksekokulları dahil).

Kaynak: istatistik.yok.gov.tr. Site Excel dosyalarını sabit bir adreste tutmaz; tarayıcı (Playwright)
siteyi bir kullanıcı gibi gezer ve tabloları indirir (yok_arayuz.py). Okuma bu dosyadadır.

Kullanılan tablolar (her öğretim yılı):
  T102 Öğrenim gördüğü il ve ilçelere göre öğrenci sayıları
  T101 Öğrenim gördüğü il ve ilçelere göre yeni kayıt olan öğrenci sayıları
  M102 Öğrenim gördüğü il ve ilçelere göre mezun sayıları
  T028 Öğretim elemanlarının akademik görevlerine göre sayıları (üniversitenin bulunduğu il)

Yıl: öğretim yılının başladığı yıl ("2025" = 2025-2026 öğretim yılı).
Açık öğretim öğrencileri üniversitenin merkezinde sayıldığı için (Eskişehir, İstanbul, Erzurum)
il ve ilçe göstergelerinde açık öğretim hariç tutulur.
"""
import io
import re

from ortak import Paket, ilce_bul, il_plaka, ilceler, iller, norm

URL = 'https://istatistik.yok.gov.tr/'
KKTC = {'lefkosa', 'gazimagusa', 'girne', 'guzelyurt', 'iskele', 'lefke', 'kktc'}
YURTDISI = {'mogadisu', 'baku', 'bakü', 'bishkek', 'biskek', 'tiflis', 'saraybosna', 'uskup', 'tiran'}
# Eski ya da yerleşke adlarıyla yazılmış ilçeler
ESKI_AD = {(34, 'eyup'): 'eyupsultan', (6, 'kazan'): 'kahramankazan', (1, 'balcali'): 'saricam'}

TABLOLAR = {
    'ogrenci': ('ÖĞRENCİ SAYILARI', 'ÖĞRENİM GÖRDÜĞÜ İL VE İLÇELERE GÖRE ÖĞRENCİ SAYILARI'),
    'yeni': ('ÖĞRENCİ SAYILARI', 'ÖĞRENİM GÖRDÜĞÜ İL VE İLÇELERE GÖRE YENİ KAYIT OLAN ÖĞRENCİ SAYILARI'),
    'mezun': ('MEZUN SAYILARI', 'ÖĞRENİM GÖRDÜĞÜ İL VE İLÇELERE GÖRE MEZUN SAYILARI'),
    'eleman': ('ÖĞRETİM ELEMANLARI', 'ÖĞRETİM ELEMANLARININ AKADEMİK GÖREVLERİNE GÖRE SAYILARI'),
}


def _sayfa(icerik):
    import xlrd
    return xlrd.open_workbook(file_contents=icerik).sheet_by_index(0)


def _v(sh, r, c):
    x = sh.cell_value(r, c)
    if isinstance(x, (int, float)):
        return float(x)
    x = str(x).strip().replace('.', '').replace(',', '.')
    try:
        return float(x)
    except ValueError:
        return None


def _duzey(t):
    t = norm(t)
    if t.startswith('onlisans'):
        return 'onlisans'
    if t.startswith('lisans'):
        return 'lisans'
    if t.startswith('yuksek lisans'):
        return 'yl'
    if t.startswith('doktora'):
        return 'dr'
    if t.startswith('toplam'):
        return 'toplam'
    return None


def sutunlar(sh, bas=1, son=3):
    """Başlık satırlarından sütun tanımları: {sütun: (düzey, tür, cinsiyet)}. tür: orgun/ikinci/uzaktan/acik."""
    out, duz, tur = {}, None, None
    for c in range(sh.ncols):
        a = str(sh.cell_value(bas, c)).strip()
        b = str(sh.cell_value(bas + 1, c)).strip()
        z = str(sh.cell_value(son, c)).strip().upper()[:1]
        if a:
            duz, tur = _duzey(a), None
        if b:
            nb = norm(b)
            tur = 'acik' if nb.startswith('acik') else 'uzaktan' if nb.startswith('uzaktan') else 'ikinci' if nb.startswith('ikinci') else 'orgun' if nb.startswith('orgun') else None
        if duz and z in ('E', 'K', 'T'):
            out[c] = (duz, tur, z)
    return out


def _olcu(sh, r, cols):
    """Bir satırdan ölçüler: açık öğretim hariç toplam/kadın, düzeylere göre (açık hariç), açık öğretim."""
    o = {'toplam': 0.0, 'kadin': 0.0, 'onlisans': 0.0, 'lisans': 0.0, 'lisansustu': 0.0, 'acik': 0.0, 'acik_onlisans': 0.0, 'acik_lisans': 0.0}
    var = False
    for c, (duz, tur, z) in cols.items():
        if duz == 'toplam':
            continue
        v = _v(sh, r, c)
        if v is None:
            continue
        var = True
        if tur == 'acik':
            if z == 'T':
                o['acik'] += v
                if duz in ('onlisans', 'lisans'):
                    o['acik_' + duz] += v
            continue
        if z == 'T':
            o['toplam'] += v
            o['onlisans' if duz == 'onlisans' else 'lisans' if duz == 'lisans' else 'lisansustu'] += v
        elif z == 'K':
            o['kadin'] += v
    return o if var else None


def _topla(a, b):
    for k, v in b.items():
        a[k] = a.get(k, 0.0) + v


def baslik_satiri(sh):
    """Düzey başlıklarının (ÖNLİSANS / LİSANS …) bulunduğu satır. 2017 ve sonrası tablolarda 1. satır;
    2014–2016 tablolarında başlık iki satır (Türkçe + İngilizce) olduğu için 2. satır."""
    for r in range(min(10, sh.nrows)):
        if any(_duzey(str(sh.cell_value(r, c))) == 'onlisans' for c in range(sh.ncols)):
            return r
    return 1


def il_ilce_oku(icerik):
    """T101/T102/M102 biçimi. Döner: {'tr': ölçü, 'il': {plaka: ölçü}, 'ilce': {kod: ölçü},
    'uni': {ad: {'tur', 'yer': [(plaka, ilceKod)]}}, 'eslesmeyen': [...]}"""
    sh = _sayfa(icerik)
    bas = baslik_satiri(sh)
    cols = sutunlar(sh, bas, bas + 2)
    by_il_ad = {norm(v['ad']) for v in iller()[0].values()}
    out = {'tr': None, 'il': {}, 'ilce': {}, 'uni': {}, 'uni_ilce': {}, 'eslesmeyen': [], 'ozet_il': []}
    uni, plaka, uni_il, uni_ilce = None, None, {}, {}
    bekleyen = []  # [plaka, il satırı ölçüsü, ilçe satırı geldi mi]: eski tablolarda ilçe kırılımı yok

    def bekleyen_bitir():
        if bekleyen and not bekleyen[2] and bekleyen[1]:
            _topla(out['il'].setdefault(bekleyen[0], {}), bekleyen[1])
        bekleyen[:] = []
    for r in range(bas + 3, sh.nrows):
        c0 = str(sh.cell_value(r, 0)).strip()
        c1 = str(sh.cell_value(r, 1)).strip()
        c2 = str(sh.cell_value(r, 2)).strip()
        # Türkiye toplamı: "TOPLAM" etiketli satır; 2015-2016 tablosunda etiketsiz ilk veri satırı
        if norm(c0).startswith('toplam') or (r == bas + 3 and not (c0 or c1 or c2) and out['tr'] is None and _olcu(sh, r, cols)):
            out['tr'] = _olcu(sh, r, cols)
            out['tr_genel'] = sum(_v(sh, r, c) or 0 for c, (d, _, z) in cols.items() if d == 'toplam' and z == 'T')
            out['sutunlar'] = cols
            continue
        if norm(c0).startswith('resmi istatistik') or not c2:
            continue
        o = _olcu(sh, r, cols)
        if c0:  # üniversite satırı: ad, tür, il (il toplamı ilçe satırlarından hesaplanır)
            bekleyen_bitir()
            uni = re.sub(r'\s+', ' ', c0.split('\n')[0]).strip()
            plaka = il_plaka(c2)
            out['uni'].setdefault(uni, {'tur': c1, 'yer': [], 'il': plaka})
            if plaka:
                out['il'].setdefault(plaka, {})
                uni_il.setdefault(plaka, set()).add(uni)
                bekleyen[:] = [plaka, o, False]
            else:
                out['eslesmeyen'].append(f'il: {c2}')
            continue
        if not o or not uni:
            continue
        if norm(c2) in KKTC or norm(c2) in YURTDISI:
            continue
        c2 = c2 if not plaka or (plaka, norm(c2)) not in ESKI_AD else ESKI_AD[(plaka, norm(c2))]
        pl, k = plaka, (ilce_bul(plaka, c2) if plaka else None)
        if k is None and norm(c2) in by_il_ad:  # aynı üniversitenin başka ildeki satırı
            pl = il_plaka(c2)
            out['ozet_il'].append((pl, o))
            uni_il.setdefault(pl, set()).add(uni)
            continue
        if k is None:  # ilçe adı başka bir ilde tek ise oraya bağla (ör. İstanbul'daki üniversitenin Keçiören birimi)
            adaylar = [x for x in ilceler()[0] if norm(x['ad']) == norm(c2)]
            if len(adaylar) == 1:
                pl, k = adaylar[0]['plaka'], adaylar[0]['kod']
        if pl:
            _topla(out['il'].setdefault(pl, {}), o)
            uni_il.setdefault(pl, set()).add(uni)
            if bekleyen:
                bekleyen[2] = True
        if k is None:
            if norm(c2) not in ('merkez', 'bos', ''):
                out['eslesmeyen'].append(f'ilçe: {c2} ({plaka})')
            continue
        _topla(out['ilce'].setdefault(k, {}), o)
        _topla(out['uni_ilce'].setdefault((uni, k), {}), o)
        uni_ilce.setdefault(k, set()).add(uni)
        out['uni'][uni]['yer'].append((pl, k))
    bekleyen_bitir()
    for pl, o in out.pop('ozet_il'):
        if pl and not any(kk // 1000 == pl for kk in out['ilce']):
            _topla(out['il'].setdefault(pl, {}), o)
    for pl, us in uni_il.items():
        out['il'].setdefault(pl, {})['_uni'] = len(us)
    for k, us in uni_ilce.items():
        out['ilce'][k]['_uni'] = len(us)
    out['il'] = {pl: v for pl, v in out['il'].items() if v.get('toplam') is not None}
    return out


def eleman_oku(icerik):
    """T028: üniversite satırlarındaki öğretim elemanı sayıları, üniversitenin iline yazılır.
    Döner: {'tr': {...}, 'il': {plaka: {'toplam', 'uye', 'kadin'}}}"""
    sh = _sayfa(icerik)
    # unvan başlıkları 2017 sonrası 1. satırda; eski tablolarda başlık iki satır olduğu için bir satır aşağıda
    bas = next((r for r in range(min(10, sh.nrows)) if any(norm(str(sh.cell_value(r, c))).startswith('profesor') for c in range(sh.ncols))), 1)
    grup, cols = None, {}
    for c in range(3, sh.ncols):
        a = norm(str(sh.cell_value(bas, c)))
        if a:
            grup = 'prof' if a.startswith('profesor') else 'doc' if a.startswith('docent') else 'dou' if a.startswith('doktor') or a.startswith('yardimci docent') or a.startswith('yrd') else 'og' if a.startswith('ogretim gor') else 'ag' if a.startswith('arastirma') else 'toplam' if a.startswith('toplam') else None
        z = str(sh.cell_value(bas + 1, c)).strip().upper()[:1]
        if grup and z in ('E', 'K', 'T'):
            cols[c] = (grup, z)

    def olc(r):
        o = {'toplam': 0.0, 'uye': 0.0, 'kadin': 0.0}
        for c, (g, z) in cols.items():
            v = _v(sh, r, c)
            if v is None:
                continue
            if g == 'toplam':
                if z == 'T':
                    o['toplam'] = v
                elif z == 'K':
                    o['kadin'] = v
            elif g in ('prof', 'doc', 'dou') and z == 'T':
                o['uye'] += v
        return o
    out = {'tr': None, 'il': {}}
    for r in range(bas + 2, sh.nrows):
        c0, c1, c2 = (str(sh.cell_value(r, i)).strip() for i in range(3))
        if norm(c0).startswith('toplam'):
            out['tr'] = olc(r)
        elif c0 and c1 and c2:
            p = il_plaka(c2)
            if p:
                _topla(out['il'].setdefault(p, {}), olc(r))
    return out


def tr_baslik(t):
    """Türkçe büyük harf metni başlık biçimine çevirir: 'AFYON KOCATEPE ÜNİVERSİTESİ' -> 'Afyon Kocatepe Üniversitesi'."""
    kucuk = t.replace('I', 'ı').replace('İ', 'i').lower()
    out = []
    for w in kucuk.split(' '):
        if w in ('ve', 'ile'):
            out.append(w)
        elif w:
            out.append(('İ' if w[0] == 'i' else 'I' if w[0] == 'ı' else w[0].upper()) + w[1:])
    return ' '.join(out)


def denetle(d):
    """Okunan tablonun tutarlılık denetimi; sorun listesi döner (boşsa tablo güvenilir).
    Sütun kayması, düzeylerin karışması ya da il toplamlarının Türkiye satırını tutmaması burada yakalanır."""
    sorun = []
    cols = d.get('sutunlar') or {}
    ilk = {}
    for c, (duz, tur, z) in cols.items():
        if z == 'T':
            ilk[duz] = min(ilk.get(duz, c), c)
    sira = [k for k in ('onlisans', 'lisans', 'yl', 'dr', 'toplam') if k in ilk]
    if [k for k in sorted(ilk, key=ilk.get) if k in sira] != sira:
        sorun.append('düzey başlıklarının sırası beklenenden farklı: ' + ', '.join(sorted(ilk, key=ilk.get)))
    for k in ('onlisans', 'lisans', 'yl', 'toplam'):
        if k not in ilk:
            sorun.append(f'"{k}" sütunu bulunamadı')
    tr = d.get('tr')
    if not tr:
        return sorun + ['Türkiye toplam satırı okunamadı']
    hepsi = tr['toplam'] + tr['acik']
    if d.get('tr_genel') and abs(hepsi - d['tr_genel']) > 1:
        sorun.append(f'düzeylerin toplamı ({hepsi:.0f}) tablonun genel toplamını ({d["tr_genel"]:.0f}) tutmuyor')
    if tr['lisansustu'] and tr['lisans'] and tr['lisansustu'] > tr['lisans']:
        sorun.append('lisansüstü lisanstan büyük görünüyor (sütunlar karışmış olabilir)')
    for k in ('toplam', 'onlisans', 'lisans', 'lisansustu'):
        il = sum(o.get(k, 0) for o in d['il'].values())
        if tr.get(k) and not (0.95 * tr[k] <= il <= 1.001 * tr[k]):
            sorun.append(f'{k}: il toplamı {il:.0f}, Türkiye satırı {tr[k]:.0f}')
    return sorun


def ilce_universiteleri(d):
    """il_ilce_oku() çıktısından ilçe başına üniversite listesi (meslek yüksekokulu, fakülte ve
    yüksekokullardaki öğrenciler düzeylerine göre)."""
    out = {}
    for (uni, k), o in d['uni_ilce'].items():
        u = d['uni'].get(uni, {})
        out.setdefault(str(k), []).append({
            'universite': tr_baslik(uni), 'tur': tr_baslik(u.get('tur', '')),
            'ogrenci': int(o.get('toplam', 0)), 'onlisans': int(o.get('onlisans', 0)), 'lisans': int(o.get('lisans', 0)),
            'lisansustu': int(o.get('lisansustu', 0)), 'acik': int(o.get('acik', 0))})
    for v in out.values():
        v.sort(key=lambda z: -z['ogrenci'])
    return out


GOSTERGELER = [
    # (kod, tablo, ölçü, ad, açıklama-ek, toplanabilir, birim, ondalık)
    ('yok_ogrenci', 'ogrenci', 'toplam', 'Yükseköğretim öğrenci sayısı (açık öğretim hariç)', 'Önlisans, lisans ve lisansüstü; örgün, ikinci ve uzaktan öğretim. Açık öğretim hariç. YÖK\'ün duyurduğu Türkiye toplamı açık öğretimi de içerir; açık öğretim öğrencileri kayıtlı oldukları üniversitenin bulunduğu ilde (çoğunlukla Eskişehir, İstanbul, Erzurum) sayıldığı için il karşılaştırmasında hariç tutulur. Bu nedenle buradaki Türkiye toplamı YÖK\'ün duyurduğu sayıdan düşüktür; açık öğretim ayrı göstergede verilir.', True, 'Kişi', 0),
    ('yok_ogrenci_onlisans', 'ogrenci', 'onlisans', 'Önlisans öğrenci sayısı (açık öğretim hariç)', 'Meslek yüksekokulları dahil; örgün, ikinci ve uzaktan öğretim. Açık öğretim hariç. YÖK\'ün duyurduğu Türkiye toplamı açık öğretimi de içerir; açık öğretim öğrencileri kayıtlı oldukları üniversitenin bulunduğu ilde (çoğunlukla Eskişehir, İstanbul, Erzurum) sayıldığı için il karşılaştırmasında hariç tutulur. Bu nedenle buradaki Türkiye toplamı YÖK\'ün duyurduğu sayıdan düşüktür; açık öğretim ayrı göstergede verilir.', True, 'Kişi', 0),
    ('yok_ogrenci_lisans', 'ogrenci', 'lisans', 'Lisans öğrenci sayısı (açık öğretim hariç)', 'Örgün, ikinci ve uzaktan öğretim. Açık öğretim hariç. YÖK\'ün duyurduğu Türkiye toplamı açık öğretimi de içerir; açık öğretim öğrencileri kayıtlı oldukları üniversitenin bulunduğu ilde (çoğunlukla Eskişehir, İstanbul, Erzurum) sayıldığı için il karşılaştırmasında hariç tutulur. Bu nedenle buradaki Türkiye toplamı YÖK\'ün duyurduğu sayıdan düşüktür; açık öğretim ayrı göstergede verilir.', True, 'Kişi', 0),
    ('yok_ogrenci_lisansustu', 'ogrenci', 'lisansustu', 'Lisansüstü öğrenci sayısı', 'Yüksek lisans ve doktora (örgün, ikinci ve uzaktan öğretim); YÖK toplamıyla aynıdır.', True, 'Kişi', 0),
    ('yok_ogrenci_acik', 'ogrenci', 'acik', 'Açık öğretim öğrenci sayısı', 'Önlisans ve lisans açık öğretim programları; öğrenci, kayıtlı olduğu üniversitenin (birimin) bulunduğu ilde sayılır, il nüfusuyla karşılaştırılmamalıdır.', True, 'Kişi', 0),
    ('yok_ogrenci_acik_onlisans', 'ogrenci', 'acik_onlisans', 'Açık öğretim önlisans öğrenci sayısı', 'Öğrenci, kayıtlı olduğu üniversitenin (birimin) bulunduğu ilde sayılır. YÖK toplamındaki önlisans = bu gösterge + önlisans öğrenci sayısı.', True, 'Kişi', 0),
    ('yok_ogrenci_acik_lisans', 'ogrenci', 'acik_lisans', 'Açık öğretim lisans öğrenci sayısı', 'Öğrenci, kayıtlı olduğu üniversitenin (birimin) bulunduğu ilde sayılır. YÖK toplamındaki lisans = bu gösterge + lisans öğrenci sayısı.', True, 'Kişi', 0),
    ('yok_ogrenci_kadin', 'ogrenci', 'kadin_oran', 'Yükseköğretimde kadın öğrenci oranı', 'Açık öğretim hariç öğrenciler içinde kadınların payı.', False, '%', 1),
    ('yok_yeni_kayit', 'yeni', 'toplam', 'Yükseköğretime yeni kayıt olan öğrenci', 'Açık öğretim hariç.', True, 'Kişi', 0),
    ('yok_mezun', 'mezun', 'toplam', 'Yükseköğretim mezun sayısı', 'Açık öğretim hariç. Öğretim yılı içinde verilen mezuniyetler.', True, 'Kişi', 0),
    ('yok_universite', 'ogrenci', '_uni', 'Birimi bulunan üniversite sayısı', 'İlde ya da ilçede fakültesi, yüksekokulu veya meslek yüksekokulu olan üniversite ve vakıf meslek yüksekokulu sayısı.', False, 'Adet', 0),
]


def _deger(o, olcu):
    if not o:
        return None
    if olcu == 'kadin_oran':
        return o['kadin'] / o['toplam'] * 100 if o.get('toplam') else None
    v = o.get(olcu)
    return v if v else (0.0 if olcu != '_uni' else None)


def paketle(p, yillar):
    """yillar: {yil: {'ogrenci': il_ilce_oku(), 'yeni': ..., 'mezun': ..., 'eleman': eleman_oku()}}"""
    for kod, tablo, olcu, ad, ack, top, birim, ond in GOSTERGELER:
        il_yil, tr_yil, ilce_yil = {}, {}, {}
        for y, t in yillar.items():
            d = t.get(tablo)
            if not d:
                continue
            il_yil[y] = {pl: _deger(o, olcu) for pl, o in d['il'].items()}
            ilce_yil[y] = {k: _deger(o, olcu) for k, o in d['ilce'].items()}
            if d['tr'] and olcu != '_uni':
                tr_yil[y] = _deger(d['tr'], olcu)
        g = {'kod': kod, 'ad': ad, 'kategori': 'Eğitim', 'birim': birim, 'kaynak': 'YÖK',
             'aciklama': f'YÖK Yükseköğretim İstatistikleri. {ack} Yıl, öğretim yılının başladığı yıldır (2025 = 2025-2026).',
             'toplanabilir': top, 'ondalik': ond}
        # İlde üniversite birimi olmayan il yoktur; ilçede olmayan ilçe "yok" sayılır, değer yazılmaz.
        p.kodlar.add(kod)
        p.il_gosterge(dict(g), il_yil, tr_yil or None, en_az_il=75)
        gi = dict(g)
        gi['kod'] = kod.replace('yok_', 'yok_ilce_', 1)
        gi['aciklama'] += ' Yalnızca yükseköğretim birimi bulunan ilçeler.'
        p.ilce_gosterge(gi, ilce_yil, en_az=150)
    for kod, olcu, ad, ack in (('yok_ogretim_elemani', 'toplam', 'Öğretim elemanı sayısı', 'Profesör, doçent, doktor öğretim üyesi, öğretim görevlisi ve araştırma görevlisi.'),
                               ('yok_ogretim_uyesi', 'uye', 'Öğretim üyesi sayısı', 'Profesör, doçent ve doktor öğretim üyesi.')):
        il_yil, tr_yil = {}, {}
        for y, t in yillar.items():
            d = t.get('eleman')
            if not d:
                continue
            il_yil[y] = {pl: o.get(olcu) for pl, o in d['il'].items()}
            if d['tr']:
                tr_yil[y] = d['tr'].get(olcu)
        p.kodlar.add(kod)
        p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'Eğitim', 'birim': 'Kişi', 'kaynak': 'YÖK', 'toplanabilir': True, 'ondalik': 0,
                       'aciklama': f'YÖK Yükseköğretim İstatistikleri. {ack} Üniversitenin bulunduğu ile yazılır; başka ildeki birimlerde görevli olanlar da bu ilde sayılır.'},
                      il_yil, tr_yil or None, en_az_il=75)


def topla(katalog, oturum=None, klasor=None):
    from playwright.sync_api import sync_playwright

    from yok_arayuz import Yok
    ayar = katalog.get('yok', {})
    en_eski = int(ayar.get('en_eski_yil', 2014))
    p = Paket('yok', 'YÖK Yükseköğretim İstatistikleri', URL, 'yok_')
    yillar, son_birim = {}, None
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        s = b.new_page(locale='tr-TR')
        y = Yok(s)
        y.ac()
        menu = y.yillar()
        if not menu:
            raise RuntimeError('YÖK sitesinde öğretim yılı listesi bulunamadı')
        for i, ogr in enumerate(menu):
            yil = ogr[:4]
            if int(yil) < en_eski:
                continue
            try:
                y.yil_ac(ogr)
                gorunen = y.sekmeler()
                t = {}
                for anahtar, (sekme, ad) in TABLOLAR.items():
                    if sekme not in gorunen:
                        continue
                    y.sekme(sekme)
                    satir = [x for x in y.tablolar() if norm(x['ad']) == norm(ad)]
                    if not satir:
                        p.mesaj(f'{ogr}: "{ad.title()}" tablosu bulunamadı.', hata=True)
                        continue
                    icerik, _ = y.indir(satir[0]['id'])
                    t[anahtar] = icerik
                okunan = {}
                for k in ('ogrenci', 'yeni', 'mezun'):
                    if k in t:
                        okunan[k] = il_ilce_oku(t[k])
                        sorun = denetle(okunan[k])
                        if sorun:
                            p.mesaj(f'{ogr} {k}: tablo denetimi başarısız, yıl atlandı: ' + '; '.join(sorun), hata=True)
                            del okunan[k]
                            continue
                        if okunan[k]['eslesmeyen']:
                            p.mesaj(f'{ogr} {k}: eşleşmeyen yer adları: ' + ', '.join(sorted(set(okunan[k]['eslesmeyen']))[:8]))
                if 'eleman' in t:
                    okunan['eleman'] = eleman_oku(t['eleman'])
                if son_birim is None and 'ogrenci' in okunan:
                    son_birim = (yil, ilce_universiteleri(okunan['ogrenci']))
                yillar[yil] = okunan
                print(f'  {ogr}: ' + ', '.join(sorted(okunan)), flush=True)
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{ogr}: alınamadı ({str(e)[:160]})', hata=True)
        b.close()
    if not yillar:
        raise RuntimeError('Hiçbir öğretim yılı okunamadı')
    paketle(p, yillar)
    if son_birim:
        yil, ilce = son_birim
        p.ek('ilce_universiteler', {'yil': yil, 'ogretim_yili': f'{yil}-{int(yil) + 1}', 'kaynak': 'YÖK, Tablo 102',
                                    'aciklama': 'İlçede birimi (fakülte, yüksekokul, meslek yüksekokulu) bulunan üniversiteler ve o ilçede okuyan öğrencileri. Açık öğretim ayrı gösterilir.',
                                    'ilce': ilce})
        p.mesaj(f'{len(ilce)} ilçede {sum(len(v) for v in ilce.values())} üniversite birimi ({yil}-{int(yil) + 1}).')
    return p.yaz(klasor) if klasor else p.yaz()
