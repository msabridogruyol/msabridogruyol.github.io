# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""EPDK yıllık piyasa gelişim raporları — il düzeyinde elektrik ve doğal gaz göstergeleri.

Kaynak sayfalar (epdk.gov.tr):
  Elektrik: /Detay/Icerik/3-0-24-3/elektrikyillik-sektor-raporu
  Doğal gaz: /Detay/Icerik/3-0-94-1007/dogal-gazyillik-sektor-raporu
  Petrol: /Detay/Icerik/3-0-107/yillik-sektor-raporu
  LPG: /Detay/Icerik/3-0-108-1002/lpgyillik-sektor-raporlari
Her yıl için rapor Word (.docx) olarak, son yıllarda ayrıca "Ek" Excel olarak yayımlanır (PDF'ler okunmaz).
Dosyalardaki tablolar başlıklarından tanınır; sütunlar başlık satırlarındaki adlardan bulunur (yıllara göre
sütun sırası değişiyor). Aynı yıl birden çok raporda varsa en yeni raporun (düzeltilmiş) değeri alınır.

İl göstergeleri:
  Elektrik: faturalanan tüketim (toplam, mesken, sanayi), tüketici sayısı, lisanslı/lisanssız kurulu güç,
            lisanslı üretim.
  Doğal gaz: abone sayısı (yıl sonu), il bazında tüketim.
  Petrol: il bazında petrol ürünü teslimleri (benzin, motorin, toplam).
  LPG: il bazında satış (toplam, otogaz), otogaz ve tüplügaz bayi sayısı.
İstanbul bazı yıllarda Avrupa ve Anadolu yakası olarak ayrı verilir; "TÜMÜ" satırı yoksa iki yaka toplanır.
"""
import html as _h
import io
import re
import zipfile
import xml.etree.ElementTree as ET

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka, norm, sayi

TABAN = 'https://www.epdk.gov.tr'
SAYFA = {'elektrik': TABAN + '/Detay/Icerik/3-0-24-3/elektrikyillik-sektor-raporu',
         'gaz': TABAN + '/Detay/Icerik/3-0-94-1007/dogal-gazyillik-sektor-raporu',
         'petrol': TABAN + '/Detay/Icerik/3-0-107/yillik-sektor-raporu',
         'lpg': TABAN + '/Detay/Icerik/3-0-108-1002/lpgyillik-sektor-raporlari'}
KAYNAK = 'EPDK'
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
INGILIZCE = re.compile(r'\b(report|market|annex|electricity|natural gas|development)\b', re.I)

# (kod, ad, birim, ondalık, toplanabilir, alt tema, açıklama)
GOSTERGELER = {
    'elk_tuketim': ('Faturalanan elektrik tüketimi', 'GWh', 1, True, 'Elektrik',
                    'Dağıtım ve iletim şebekesinden bağlı tüm tüketicilerin faturalanan tüketimi.'),
    'elk_mesken': ('Meskenlerde elektrik tüketimi', 'GWh', 1, True, 'Elektrik', 'Mesken (konut) tüketici türünün faturalanan tüketimi.'),
    'elk_sanayi': ('Sanayide elektrik tüketimi', 'GWh', 1, True, 'Elektrik', 'Sanayi tüketici türünün faturalanan tüketimi.'),
    'elk_tuketici': ('Elektrik tüketici sayısı', 'Tüketici', 0, True, 'Elektrik', 'Yıl sonu itibarıyla tüm tüketici türlerinde tüketici (sayaç) sayısı.'),
    'elk_lisanssiz_kg': ('Lisanssız elektrik kurulu gücü', 'MW', 1, True, 'Elektrik',
                         'Lisanssız (çoğunluğu güneş) üretim tesislerinin yıl sonu kurulu gücü.'),
    'elk_lisansli_kg': ('Lisanslı elektrik kurulu gücü', 'MW', 1, True, 'Elektrik', 'Lisanslı üretim tesislerinin yıl sonu kurulu gücü.'),
    'elk_uretim': ('Lisanslı elektrik üretimi', 'GWh', 1, True, 'Elektrik', 'Lisanslı üretim tesislerinin yıllık üretimi.'),
    'elk_hat': ('Elektrik dağıtım hattı uzunluğu', 'km', 0, True, 'Elektrik', 'Yıl sonu itibarıyla dağıtım gerilim seviyesindeki hat uzunluğu.'),
    'elk_trafo': ('Dağıtım trafosu sayısı', 'Trafo', 0, True, 'Elektrik', 'Yıl sonu itibarıyla dağıtım gerilim seviyesindeki trafo sayısı.'),
    'elk_trafo_kap': ('Dağıtım trafosu kapasitesi', 'MVA', 0, True, 'Elektrik', 'Yıl sonu itibarıyla dağıtım gerilim seviyesindeki trafoların toplam kapasitesi.'),
    'gaz_abone': ('Doğal gaz abone sayısı', 'Abone', 0, True, 'Doğal gaz', 'Yıl sonu itibarıyla dağıtım şirketlerinin abone sayısı.'),
    'gaz_tuketim': ('Doğal gaz tüketimi', 'milyon Sm³', 2, True, 'Doğal gaz',
                    'İl bazında toplam doğal gaz tüketimi (boru gazı, LNG, CNG).'),
    'petrol_benzin': ('Benzin teslimleri', 'ton', 0, True, 'Akaryakıt ve LPG', 'Lisans sahiplerinin ildeki benzin türleri teslimleri (bayiye ve diğer).'),
    'petrol_motorin': ('Motorin teslimleri', 'ton', 0, True, 'Akaryakıt ve LPG', 'Lisans sahiplerinin ildeki motorin türleri teslimleri (bayiye, serbest kullanıcıya ve diğer).'),
    'petrol_toplam': ('Petrol ürünü teslimleri', 'ton', 0, True, 'Akaryakıt ve LPG', 'Lisans sahiplerinin ildeki tüm petrol ürünü teslimleri.'),
    'lpg_toplam': ('LPG satışı', 'ton', 0, True, 'Akaryakıt ve LPG', 'Tüplü, dökme ve otogaz LPG satışlarının toplamı.'),
    'lpg_otogaz': ('Otogaz (LPG) satışı', 'ton', 0, True, 'Akaryakıt ve LPG', 'Araç yakıtı olarak satılan LPG.'),
    'lpg_otogaz_bayi': ('Otogaz bayi sayısı', 'Bayi', 0, True, 'Akaryakıt ve LPG', 'Aralık ayında LPG satışı yapan otogaz bayi sayısı.'),
    'lpg_tup_bayi': ('Tüplügaz bayi sayısı', 'Bayi', 0, True, 'Akaryakıt ve LPG', 'Aralık ayında LPG satışı yapan tüplügaz bayi sayısı.'),
}


# ---------------------------------------------------------------- bağlantılar
def baglantilar(html):
    """Sayfadaki raporlar: [(yıl, url, tür, başlık)]; tür 'excel' | 'word' | 'pdf'.
    Her rapor yılı bir <li class="accordion-pop"> bloğudur; yıl blok başlığından ya da dosya başlığından alınır."""
    out = []
    for blok in re.split(r'<li[^>]*accordion-pop[^>]*>', html)[1:]:
        bas = re.sub(r'<[^>]+>', ' ', blok.split('<br', 1)[0])
        m = re.search(r'(20\d\d)', bas)
        for a in re.finditer(r'<a\b([^>]*DownloadDocument[^>]*)>(.*?)</a>', blok, re.S | re.I):
            at, ic = a.group(1), a.group(2)
            href = re.search(r'href="([^"]+)"', at)
            if not href:
                continue
            baslik = _h.unescape((re.search(r'title="([^"]*)"', at) or [None, ''])[1])
            tur = re.search(r'/(pdf|excel|word)\.png', ic, re.I)
            y = m or re.search(r'(20\d\d)', baslik)
            if not y:
                continue
            u = _h.unescape(href.group(1))
            out.append((int(y.group(1)), u if u.startswith('http') else TABAN + u, (tur.group(1).lower() if tur else ''), baslik.strip()))
    return out


def sec(baglar):
    """Yıl başına okunacak dosyalar, öncelik sırasıyla: Türkçe Excel ek, Türkçe Word, sonra İngilizce (Türkçesi yoksa)."""
    yil = {}
    for y, u, tur, b in baglar:
        if tur == 'pdf':
            continue
        sira = (1 if INGILIZCE.search(b) and not re.search(r'rapor|yılı', b, re.I) else 0, 0 if tur == 'excel' else 1)
        yil.setdefault(y, []).append((sira, u))
    return {y: [u for _, u in sorted(v)] for y, v in yil.items()}


# ---------------------------------------------------------------- dosya → tablolar
def _metin(el):
    return re.sub(r'\s+', ' ', ' '.join(''.join(t.text or '' for t in p.iter(W + 't')) for p in el.iter(W + 'p'))).strip()


def docx_tablolar(icerik):
    """[(başlık, satırlar)] — başlık tablodan önceki ilk dolu paragraf; birleşik hücreler (gridSpan) çoğaltılır."""
    z = zipfile.ZipFile(io.BytesIO(icerik))
    kok = ET.fromstring(z.read('word/document.xml'))
    out, son = [], ''

    def gez(el):
        # belge sırasıyla; tablolar içerik denetimi (sdt) ya da benzeri kapların içinde de olabilir
        nonlocal son
        for c in list(el):
            if c.tag == W + 'p':
                t = _metin(c)
                if t:
                    son = t
            elif c.tag == W + 'tbl':
                tablo(c)
            else:
                gez(c)

    def tablo(el):
        rows = []
        for tr in el.iter(W + 'tr'):
            r = []
            for tc in tr.findall(W + 'tc'):
                gs = tc.find(f'{W}tcPr/{W}gridSpan')
                n = int(gs.get(W + 'val', '1')) if gs is not None else 1
                r += [_metin(tc)] * max(1, n)
            rows.append(r)
        out.append((son, rows))

    gez(kok.find(W + 'body'))
    return out


def xlsx_tablolar(icerik):
    """Her sayfa bir tablo; başlık = İçindekiler sayfasındaki "Tablo N: ..." adı (yoksa sayfanın ilk satırları)."""
    sayfalar = [(ad, [[hucre_metin(c) if not isinstance(c, (int, float)) else c for c in r] for r in rows])
                for ad, rows in excel_sayfalar(icerik, 'ek.xlsx')]
    icindekiler = {}
    for ad, rows in sayfalar:
        if re.search(r'icindekiler|contents', norm(ad)):
            for r in rows:
                for c in r:
                    m = re.match(r'^\s*(tablo|table)[\s-]*(\d+)\s*[:.\-]?\s*(.+)$', str(c or ''), re.I)
                    if m:
                        icindekiler[m.group(2)] = m.group(3).strip()
    out = []
    for ad, rows in sayfalar:
        no = re.search(r'(\d+)', ad)
        ilk = ' '.join(str(c) for r in rows[:3] for c in r if c not in (None, ''))
        out.append((f'{ad} :: {icindekiler.get(no.group(1), "") if no else ""} :: {ilk}', rows))
    return out


def tablolar(icerik):
    if icerik[:2] != b'PK':
        return []
    try:
        adlar = zipfile.ZipFile(io.BytesIO(icerik)).namelist()
    except zipfile.BadZipFile:
        return []
    if 'word/document.xml' in adlar:
        return docx_tablolar(icerik)
    if 'xl/workbook.xml' in adlar:
        return xlsx_tablolar(icerik)
    return []


# ---------------------------------------------------------------- tablo yardımcıları
def il_ad(x):
    """Hücreden (plaka, parça): parça 'tumu' | 'avrupa' | 'anadolu' | None."""
    s = hucre_metin(x) if not isinstance(x, (int, float)) else ''
    if not s or len(s) > 40:
        return None, None
    n = norm(s)
    parca = 'avrupa' if 'avrupa' in n else 'anadolu' if 'anadolu' in n else 'tumu' if re.search(r'tumu|total|toplam', n) else None
    s2 = re.sub(r'\(.*?\)', '', s).strip()
    p = il_plaka(s2)
    if p is None:
        return None, None
    if parca and p != 34:
        return None, None
    return p, parca


def ilk_il_satiri(rows, sutun=0):
    for i, r in enumerate(rows):
        if len(r) > sutun and il_ad(r[sutun])[0]:
            return i
    return None


def etiketler(rows, bas):
    """Başlık satırlarından (rows[:bas]) sütun adları ve yılları: [(norm ad, yıl|None)]."""
    ust = rows[:bas]
    gen = max((len(r) for r in rows[:bas + 3]), default=0)
    out = []
    for c in range(gen):
        parca, yil = [], None
        for r in ust:
            v = r[c] if c < len(r) else ''
            v = '' if v is None else str(v).strip()
            if v:
                parca.append(v)
            # yıl: bu satırda bu sütunun ya da solundaki ilk dolu hücre bir yılsa
            k = c
            while k >= 0 and (k >= len(r) or r[k] in (None, '')):
                k -= 1
            if k >= 0:
                ym = re.fullmatch(r'(20\d\d)(\.0)?', str(r[k]).strip())
                if ym:
                    yil = int(ym.group(1))
        out.append((norm(' '.join(parca)), yil))
    return out


def birim_carpani(etiket, hedef):
    """Etiketteki birimden hedef birime çarpan (GWh hedefi için MWh → /1000)."""
    if hedef == 'GWh':
        return 1.0 if 'gwh' in etiket else 1e-3 if 'mwh' in etiket else None
    return 1.0


class Toplayici:
    """Tablolardan {(kod, yıl): {plaka: değer}}. İstanbul yakaları ayrıca tutulur ve sonunda birleştirilir."""

    def __init__(self):
        self.d = {}
        self.ist = {}

    def koy(self, kod, yil, pl, parca, v):
        if v is None or pl is None or yil is None:
            return
        if pl == 34 and parca in ('avrupa', 'anadolu'):
            self.ist.setdefault((kod, yil), {}).setdefault(parca, v)
            return
        self.d.setdefault((kod, yil), {}).setdefault(pl, v)   # aynı raporda aynı değer iki tabloda olabilir: ilki kalır

    def bitir(self):
        for k, p in self.ist.items():
            m = self.d.setdefault(k, {})
            if 34 not in m and len(p) == 2:
                m[34] = p['avrupa'] + p['anadolu']
        return self.d


# ---------------------------------------------------------------- elektrik
def elk_il_toplam(t, rows, yil):
    """'Faturalanan Tüketimin İllere Göre Dağılımı': il başına toplam (GWh)."""
    bas = ilk_il_satiri(rows)
    if bas is None:
        return
    et = etiketler(rows, bas)
    c = next((i for i, (e, _) in enumerate(et) if re.search(r'^toplam|^total', e) and 'oran' not in e), None)
    if c is None:
        c = next((i for i, (e, _) in enumerate(et) if 'toplam' in e or 'total' in e), None)
    if c is None:
        return
    carp = birim_carpani(et[c][0], 'GWh') or 1e-3
    for r in rows[bas:]:
        pl, parca = il_ad(r[0]) if r else (None, None)
        if pl and c < len(r):
            v = sayi(r[c])
            t.koy('elk_tuketim', yil, pl, parca, v * carp if v is not None else None)


TUR = [('elk_mesken', r'^mesken|household'), ('elk_sanayi', r'^sanayi|^industry'), ('elk_tuketim', r'^(il|genel) toplam|^total|^grand total')]


def elk_tur(t, rows, yil, sayi_mi=False):
    """'Faturalanan Tüketimin İllere ve Tüketici Türüne Göre' (MWh) ya da 'Tüketici Sayısının İl ve Tüketici Türü' (adet).
    Uzun biçim: il | tüketici türü | değer(ler); geniş biçim: il | tür sütunları."""
    bas = ilk_il_satiri(rows)
    if bas is None:
        return
    et = etiketler(rows, bas)
    uzun = len(et) > 1 and re.search(r'tuketici turu|consumer type', et[1][0] or '') or any(
        re.search(r'^(il toplam|mesken)$', norm(hucre_metin(r[1]))) for r in rows[bas:bas + 12] if len(r) > 1 and not isinstance(r[1], (int, float)))
    carp = 1.0 if sayi_mi else 1e-3   # MWh → GWh
    if uzun:
        degc = [(i, y or yil) for i, (e, y) in enumerate(et) if i >= 2 and re.search(r'miktar|tuketici sayisi|sayi|amount|number', e) and not re.search(r'pay|oran|degisim|share', e)]
        if not degc:
            degc = [(2, yil)]
        pl = parca = None
        for r in rows[bas:]:
            if not r:
                continue
            a = il_ad(r[0])
            if a[0]:
                pl, parca = a
            elif hucre_metin(r[0]) if not isinstance(r[0], (int, float)) else '':
                pl = parca = None   # Genel Toplam vb.
            if not pl or len(r) < 2:
                continue
            tur = norm(hucre_metin(r[1]) if not isinstance(r[1], (int, float)) else '')
            for kod, desen in TUR:
                if re.search(desen, tur):
                    if sayi_mi:
                        kod = {'elk_tuketim': 'elk_tuketici'}.get(kod)
                    if not kod:
                        break
                    for c, y in degc:
                        if c < len(r):
                            v = sayi(r[c])
                            t.koy(kod, y, pl, parca, v * carp if v is not None else None)
                    break
    else:
        if sayi_mi:
            return
        kols = {}
        for kod, desen in TUR:
            c = next((i for i, (e, _) in enumerate(et) if i >= 1 and re.search(desen.replace('^(il|genel) toplam', '^genel toplam'), e)), None)
            if c is not None:
                kols[kod] = c
        for r in rows[bas:]:
            pl, parca = il_ad(r[0]) if r else (None, None)
            if not pl:
                continue
            for kod, c in kols.items():
                if c < len(r):
                    v = sayi(r[c])
                    t.koy(kod, yil, pl, parca, v * carp if v is not None else None)


def elk_lisanssiz(t, rows, yil):
    """'Lisanssız Kurulu Gücün İllere Göre Dağılımı': iki yıl yan yana (MW)."""
    bas = ilk_il_satiri(rows)
    if bas is None:
        return
    et = etiketler(rows, bas)
    cols = [(i, y) for i, (e, y) in enumerate(et) if y and re.search(r'kurulu guc|installed', e) and not re.search(r'pay|share|oran', e)]
    if not cols:
        return
    for r in rows[bas:]:
        pl, parca = il_ad(r[0]) if r else (None, None)
        if pl:
            for c, y in cols:
                if c < len(r):
                    t.koy('elk_lisanssiz_kg', y, pl, parca, sayi(r[c]))


def elk_iki_blok(t, rows, yil, kod):
    """İki blok yan yana yazılmış il tabloları (İL ADI | değer | oran | İL ADI | değer | oran)."""
    if not rows:
        return
    bas = ilk_il_satiri(rows)
    if bas is None:
        return
    et = etiketler(rows, bas)
    bloklar = []
    for i, (e, _) in enumerate(et):
        if re.search(r'^il adi|^province|^iller?$', e):
            c = next((j for j in range(i + 1, len(et)) if re.search(r'kurulu|uretim|generation|installed|capacity', et[j][0])), None)
            if c is not None:
                bloklar.append((i, c))
    for r in rows[bas:]:
        for ic, vc in bloklar:
            if vc < len(r):
                pl, parca = il_ad(r[ic])
                v = sayi(r[vc])
                if kod == 'elk_uretim' and v is not None:
                    v *= birim_carpani(et[vc][0], 'GWh') or 1.0
                t.koy(kod, yil, pl, parca, v)


def elk_sebeke(t, rows, yil):
    """'İller Bazında Dağıtım Gerilim Seviyesindeki Hat Uzunlukları, Trafo Sayıları ve Kapasiteleri'."""
    bas = ilk_il_satiri(rows)
    if bas is None:
        return
    et = etiketler(rows, bas)
    kols = {}
    for kod, desen in (('elk_hat', r'hat uzunlugu|line length'), ('elk_trafo_kap', r'trafo kapasitesi|transformer capacity'),
                       ('elk_trafo', r'trafo sayisi|number of transfo')):
        c = next((i for i, (e, _) in enumerate(et) if i >= 1 and re.search(desen, e)), None)
        if c is not None:
            kols[kod] = c
    for r in rows[bas:]:
        pl, parca = il_ad(r[0]) if r else (None, None)
        if pl:
            for kod, c in kols.items():
                if c < len(r):
                    t.koy(kod, yil, pl, parca, sayi(r[c]))


ELK_TABLO = [
    (r'faturalanan tuketimin illere ve tuketici tur|invoiced consumption by province and consumer', lambda t, r, y: elk_tur(t, r, y)),
    (r'faturalanan tuketimin illere gore|invoiced consumption by province', elk_il_toplam),
    (r'tuketici sayisinin il ve tuketici tur', lambda t, r, y: elk_tur(t, r, y, sayi_mi=True)),
    (r'iller bazinda dagitim gerilim seviyesindeki hat|line lengths at distribution voltage', elk_sebeke),
    (r'lisanssiz kurulu gucun illere|unlicensed installed capacity by province', elk_lisanssiz),
    (r'lisansli kurulu gucun il bazinda|licensed installed capacity by province', lambda t, r, y: elk_iki_blok(t, r, y, 'elk_lisansli_kg')),
    (r'lisansli elektrik uretiminin il bazinda|licensed electricity generation by province', lambda t, r, y: elk_iki_blok(t, r, y, 'elk_uretim')),
]


# ---------------------------------------------------------------- petrol ve LPG
def petrol_teslim(t, rows, yil):
    """'İller Bazında Petrol Ürünü Teslimleri': ürün grupları üst satırda (birleşik), altında teslim türleri;
    her il bloğunun "İl Toplam" satırından benzin ve motorin grupları toplanır."""
    h = next((i for i, r in enumerate(rows[:12]) if any(norm(hucre_metin(c) if not isinstance(c, (int, float)) else '') == 'benzin turleri' for c in r)), None)
    if h is None:
        return
    ust = [norm(hucre_metin(c)) if not isinstance(c, (int, float)) else '' for c in rows[h]]
    alt = [norm(hucre_metin(c)) if not isinstance(c, (int, float)) else '' for c in (rows[h + 1] if h + 1 < len(rows) else [])]
    grup, g = [], ''
    for i in range(max(len(ust), len(alt))):
        u = ust[i] if i < len(ust) else ''
        if u:
            g = u
        grup.append(g)
    alt_var = any(alt[2:])
    top = next((i for i, u in enumerate(ust) if i >= 2 and 'toplam' in u), None)
    pl = None
    for r in rows[h + 1:]:
        if not r:
            continue
        a = il_ad(r[0])[0]
        if a:
            pl = a
        b = norm(hucre_metin(r[1])) if len(r) > 1 and not isinstance(r[1], (int, float)) else ''
        if not (pl and b == 'il toplam'):
            continue
        def topla(ad):
            cs = [i for i in range(2, len(r)) if i < len(grup) and grup[i] == ad and (not alt_var or (i < len(alt) and alt[i])) and i != top]
            vs = [sayi(r[i]) for i in cs]
            return sum(v for v in vs if v is not None) if cs else None
        t.koy('petrol_benzin', yil, pl, None, topla('benzin turleri'))
        t.koy('petrol_motorin', yil, pl, None, topla('motorin turleri'))
        if top is not None and top < len(r):
            t.koy('petrol_toplam', yil, pl, None, sayi(r[top]))
        else:
            # toplam sütunu adsızsa: alt başlığı boş son sayısal sütun
            son = next((i for i in range(len(r) - 1, 1, -1) if (i >= len(alt) or not alt[i]) and sayi(r[i]) is not None), None)
            if son is not None:
                t.koy('petrol_toplam', yil, pl, None, sayi(r[son]))
        pl = None


def lpg_urun(t, rows, yil):
    """'LPG Satışlarının İllere ve Ürün Türlerine Göre Dağılımı': Tüplü | Dökme | Otogaz | Toplam (miktar, pay)."""
    bas = ilk_il_satiri(rows)
    if bas is None:
        return
    et = etiketler(rows, bas)
    kols = {}
    for kod, desen in (('lpg_otogaz', r'^otogaz.*miktar|^autogas.*amount'), ('lpg_toplam', r'^toplam.*miktar|^total.*amount')):
        c = next((i for i, (e, _) in enumerate(et) if i >= 1 and re.search(desen, e)), None)
        if c is not None:
            kols[kod] = c
    for r in rows[bas:]:
        pl, parca = il_ad(r[0]) if r else (None, None)
        if pl:
            for kod, c in kols.items():
                if c < len(r):
                    t.koy(kod, yil, pl, parca, sayi(r[c]))


def lpg_bayi(t, rows, yil):
    bas = ilk_il_satiri(rows)
    if bas is None:
        return
    et = etiketler(rows, bas)
    kols = {}
    for kod, desen in (('lpg_otogaz_bayi', r'otogaz bayi'), ('lpg_tup_bayi', r'tuplugaz bayi|tuplu gaz bayi')):
        c = next((i for i, (e, _) in enumerate(et) if i >= 1 and re.search(desen, e)), None)
        if c is not None:
            kols[kod] = c
    for r in rows[bas:]:
        pl, parca = il_ad(r[0]) if r else (None, None)
        if pl:
            for kod, c in kols.items():
                if c < len(r):
                    t.koy(kod, yil, pl, parca, sayi(r[c]))


PETROL_TABLO = [(r'il.{0,20}petrol urunu teslim|yil 20\d\d .*benzin turleri', petrol_teslim)]
LPG_TABLO = [(r'lpg satislarinin illere ve urun tur', lpg_urun), (r'otogaz bayi.*sayisi.*illere|bayi sayisi ile dokme kullanici', lpg_bayi)]


# ---------------------------------------------------------------- doğal gaz
def gaz_abone(t, rows, yil):
    """İl ve dağıtım şirketi satırları karışık: yalnızca hücresi tam il adı olan satırlar alınır."""
    bas = next((i for i, r in enumerate(rows) if r and il_plaka(hucre_metin(r[0]) if not isinstance(r[0], (int, float)) else '')), None)
    if bas is None:
        return
    et = etiketler(rows, bas)
    c = next((i for i, (e, _) in enumerate(et) if i >= 1 and re.search(r'^abone sayisi|^number of subscribers', e)), None)
    if c is None:
        return
    for r in rows[bas:]:
        if r and c < len(r) and not isinstance(r[0], (int, float)):
            pl = il_plaka(hucre_metin(r[0]))
            if pl:
                t.koy('gaz_abone', yil, pl, None, sayi(r[c]))


def gaz_tuketim(t, rows, yil):
    """'İl Bazında Tüketim Miktarları (Milyon Sm3)': 'Genel Toplam' sütunu."""
    bas = ilk_il_satiri(rows)
    if bas is None:
        return
    et = etiketler(rows, bas)
    c = next((i for i, (e, _) in enumerate(et) if i >= 1 and re.search(r'genel toplam|^total', e)), None)
    if c is None:
        return
    for r in rows[bas:]:
        if r and c < len(r) and not isinstance(r[0], (int, float)):
            pl = il_plaka(hucre_metin(r[0]))
            if pl:
                t.koy('gaz_tuketim', yil, pl, None, sayi(r[c]))


def gaz_satis_bloklari(t, rows, yil):
    """Excel ekindeki 'Tüm İller Bazında ... Doğal Gaz Satışları' (Sm3): her il bir blok, son satırı TOPLAM."""
    pl, col = None, None
    for r in rows:
        if not r or len(r) < 3:
            continue
        a = hucre_metin(r[0]) if not isinstance(r[0], (int, float)) else ''
        b = norm(hucre_metin(r[1]) if not isinstance(r[1], (int, float)) else '')
        p = il_plaka(a) if a else None
        if p and b.startswith('lisans tipi'):
            pl = p
            col = next((i for i, x in enumerate(r) if norm(hucre_metin(x) if not isinstance(x, (int, float)) else '') == 'genel toplam'), None)
            continue
        if pl and col is not None and b == 'toplam' and col < len(r):
            v = sayi(r[col])
            t.koy('gaz_tuketim', yil, pl, None, v / 1e6 if v is not None else None)
            pl = None


GAZ_TABLO = [
    (r'abone ve serbest tuketici sayisi|number of subscribers|subscriber', gaz_abone),
    (r'il bazinda tuketim miktarlari|consumption amounts by province|consumption by provinces', gaz_tuketim),
    (r'tum iller bazinda .*dogal gaz satislari', gaz_satis_bloklari),
]


def kirp(rows):
    """Excel eklerinde tablo B sütunundan başlayabiliyor: A sütunu hep boşsa atılır."""
    if any(len(r) > 1 and il_ad(r[1])[0] for r in rows) and not any(r and il_ad(r[0])[0] for r in rows):
        return [r[1:] if r and r[0] in (None, '') else r for r in rows]
    return rows


def isle(icerik, rapor_yili, desenler, t):
    """Bir rapor dosyasındaki tanınan tabloları işler; işlenen tablo başlıklarını döndürür."""
    islenen = []
    for baslik, rows in tablolar(icerik):
        rows = kirp(rows)
        b = norm(baslik)
        for desen, f in desenler:
            if re.search(desen, b):
                once = sum(len(v) for v in t.d.values())
                f(t, rows, rapor_yili)
                if sum(len(v) for v in t.d.values()) > once or t.ist:
                    islenen.append(baslik[:80])
                break
    return islenen


def birlestir(raporlar):
    """raporlar: [(rapor yılı, Toplayici)] → {(kod, yıl): {plaka: değer}}; aynı yıl için en yeni rapor öncelikli."""
    out = {}
    for _, t in sorted(raporlar, key=lambda x: -x[0]):
        for k, m in t.bitir().items():
            hedef = out.setdefault(k, {})
            for pl, v in m.items():
                hedef.setdefault(pl, v)
    return out


def topla(katalog, s, klasor=None):
    p = Paket('epdk', 'EPDK Piyasa Gelişim Raporları (elektrik ve doğal gaz)', SAYFA['elektrik'], 'epdk_')
    ayar = katalog.get('epdk') or {}
    ilk = int(ayar.get('ilk_yil', 2016))
    raporlar = []
    for alan, desenler in (('elektrik', ELK_TABLO), ('gaz', GAZ_TABLO), ('petrol', PETROL_TABLO), ('lpg', LPG_TABLO)):
        r = getir(s, SAYFA[alan], timeout=60)
        if r.status_code != 200:
            p.mesaj(f'{alan}: rapor sayfası alınamadı (HTTP {r.status_code}).', True)
            continue
        secim = sec(baglantilar(r.text))
        if not secim:
            p.mesaj(f'{alan}: sayfada rapor bağlantısı bulunamadı.', True)
            continue
        okunan = 0
        for y in sorted(secim, reverse=True):
            if y < ilk:
                continue
            t = Toplayici()
            for u in secim[y]:
                try:
                    f = getir(s, u, timeout=180)
                    if f.status_code != 200:
                        continue
                    islenen = isle(f.content, y, desenler, t)
                except Exception as e:  # noqa: BLE001
                    p.mesaj(f'{alan} {y}: dosya okunamadı ({str(e)[:80]}).')
                    continue
                if islenen:
                    okunan += 1
                    break   # yılın Türkçe dosyası okundu; İngilizcesine gerek yok
            raporlar.append((y, t))
        p.mesaj(f'{alan}: {okunan} yıllık rapor okundu.')
    veri = birlestir(raporlar)
    n = 0
    for kod, (ad, birim, od, top, alt, ac) in GOSTERGELER.items():
        il_yil = {y: m for (k, y), m in veri.items() if k == kod}
        if not il_yil:
            p.mesaj(f'{ad}: hiçbir raporda bulunamadı.', True)
            continue
        g = {'kod': 'epdk_' + kod, 'ad': ad, 'kategori': 'Enerji', 'alttema': alt, 'birim': birim, 'ondalik': od,
             'toplanabilir': top, 'tur_kesin': True, 'yon': 'notr', 'kaynak': KAYNAK,
             'aciklama': ac + ' Kaynak: EPDK yıllık piyasa gelişim raporları; bir yıl sonraki raporda düzeltilen değerler esas alınır.'}
        if p.il_gosterge(g, il_yil, en_az_il=60):
            n += 1
    p.mesaj(f'{n} il göstergesi alındı.')
    return p.yaz(klasor) if klasor else p.yaz()
