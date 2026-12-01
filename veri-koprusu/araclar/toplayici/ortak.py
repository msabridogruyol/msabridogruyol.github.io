# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Toplayıcı modüllerinin ortak yardımcıları.

Paket biçimi (veri/otomatik/<kaynak>.json) Veri Köprüsü veri setiyle aynı alan adlarını kullanır;
yönetici panelindeki "Otomatik veri kaynakları" kartı bu paketleri yayındaki veriye ekler.

  {
    "kaynak_id": "sgk", "kaynak": "SGK Veri Uygulaması", "url": "...",
    "alindi": "2026-11-28T16:30:00Z", "durum": "tamam" | "kismi" | "hata", "mesajlar": [...],
    "gostergeler": [{kod, ad, kategori, birim, kaynak, aciklama, ondalik, toplanabilir, yon}],
    "degerler": {kod: {yil: [81 değer, plaka sırasıyla, yoksa null]}},
    "turkiye":  {kod: {yil: değer}},
    "ilce_gostergeler": [{kod, ad, kategori, birim, kaynak, aciklama, ondalik, toplanabilir, yon}],
    "ilce": {kod: {yil: {ilceKod: değer}}}
  }
"""
import datetime as _dt
import json
import os
import re
import time
import unicodedata

BURADA = os.path.dirname(os.path.abspath(__file__))
VK = os.path.normpath(os.path.join(BURADA, '..', '..'))
ASSETS = os.path.join(VK, 'assets')
CIKTI = os.path.join(VK, 'veri', 'otomatik')
if getattr(__import__('sys'), 'frozen', False):  # bilgisayarda çalışan tek dosyalık program (PyInstaller)
    BURADA = VK = getattr(__import__('sys'), '_MEIPASS')
    ASSETS = os.path.join(BURADA, 'assets')
    CIKTI = os.path.join(os.path.expanduser('~'), 'Downloads', 'VeriKoprusu')

TR_LOWER = str.maketrans({'I': 'ı', 'İ': 'i'})
UA = 'Mozilla/5.0 (VeriKoprusu veri toplayici; +https://msabridogruyol.com/veri-koprusu/)'


def norm(s):
    """Karşılaştırma için: küçük harf, Türkçe karakterler sadeleşmiş, yalnızca a-z0-9 ve boşluk."""
    s = str(s or '').strip().translate(TR_LOWER).lower().replace('ı', 'i')
    s = ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def kod_yap(*parcalar, kullanilan=None, onek=''):
    k = onek + '_'.join(norm(p).replace(' ', '_') for p in parcalar if p)
    k = re.sub(r'_+', '_', k).strip('_')
    if not re.match(r'^[a-z_]', k):
        k = 'g_' + k
    k = k[:31].rstrip('_')
    if kullanilan is None:
        return k
    base, n = k, 2
    while k in kullanilan:
        suf = '_' + str(n)
        k = base[:31 - len(suf)].rstrip('_') + suf
        n += 1
    kullanilan.add(k)
    return k


def sayi(x):
    """'1.234,56' / '1234.5' / '160.605' / 1234 → float; boş ya da okunamayan → None."""
    if x is None:
        return None
    if isinstance(x, (int, float)):
        return float(x)
    s = str(x).strip().replace('\xa0', '').replace(' ', '')
    if s in ('', '-', '—', '..', ':', 'x', 'X'):
        return None
    if ',' in s and '.' in s:
        s = s.replace('.', '').replace(',', '.')
    elif ',' in s:
        s = s.replace(',', '.')
    elif re.fullmatch(r'-?\d{1,3}(\.\d{3})+', s):
        s = s.replace('.', '')
    try:
        return float(s)
    except ValueError:
        return None


def yuvarla(v, ondalik=4):
    if v is None:
        return None
    r = round(v, ondalik)
    return int(r) if float(r).is_integer() else r


# ---------------------------------------------------------------- iller ve ilçeler
_IL = None
_ILCE = None


def iller():
    """{'plaka': {kod, ad, bolge}}, {norm(ad): plaka}"""
    global _IL
    if _IL is None:
        d = json.load(open(os.path.join(ASSETS, 'tr-iller.json'), encoding='utf-8'))
        by = {i['kod']: {'kod': i['kod'], 'ad': i['ad']} for i in d['iller']}
        ad = {norm(i['ad']): i['kod'] for i in d['iller']}
        for eski, yeni in (('afyon', 'afyonkarahisar'), ('afyon karahisar', 'afyonkarahisar'), ('k maras', 'kahramanmaras'), ('icel', 'mersin'),
                           ('kahramanmaras', 'kahramanmaras'), ('sanliurfa', 'sanliurfa'), ('urfa', 'sanliurfa'),
                           ('s urfa', 'sanliurfa'), ('s.urfa', 'sanliurfa'), ('k.maras', 'kahramanmaras'), ('maras', 'kahramanmaras')):
            if yeni in ad:
                ad[eski] = ad[yeni]
        _IL = (by, ad)
    return _IL


def il_plaka(ad):
    by, m = iller()
    n = norm(ad)
    if n in m:
        return m[n]
    if n.isdigit() and 1 <= int(n) <= 81:
        return int(n)
    return None


def turkiye_mi(ad):
    return norm(ad) in ('turkiye', 'turkey', 'tr', 'toplam turkiye', 'genel toplam')


def ilceler():
    """[{kod, plaka, ad, merkez}] ve il başına liste"""
    global _ILCE
    if _ILCE is None:
        d = json.load(open(os.path.join(ASSETS, 'ilceler.json'), encoding='utf-8'))['ilceler']
        merk = {}
        p = os.path.join(BURADA, '..', 'ilce_merkezleri.json')
        if os.path.exists(p):
            merk = {int(k): v for k, v in json.load(open(p, encoding='utf-8')).items()}
        for x in d:
            x['nokta'] = merk.get(x['kod'])
        by_il = {}
        for x in d:
            by_il.setdefault(x['plaka'], []).append(x)
        _ILCE = (d, by_il)
    return _ILCE


def ilce_bul(plaka, ad):
    """İl içinde ilçe adını site ilçe koduna çevirir. 'Merkez', '<İl> Merkez', '<İl> <İlçe>' biçimlerini tanır."""
    _, by_il = ilceler()
    adaylar = by_il.get(plaka, [])
    by, _m = iller()
    il_ad = norm(by[plaka]['ad']) if plaka in by else ''
    n = norm(ad)
    if il_ad and n.startswith(il_ad + ' '):
        n = n[len(il_ad) + 1:]
    if n in ('merkez', il_ad):
        m = [x for x in adaylar if x.get('merkez')]
        if len(m) == 1:
            return m[0]['kod']
        m = [x for x in adaylar if norm(x['ad']) in ('merkez', il_ad + ' merkez')]
        return m[0]['kod'] if m else None
    m = [x for x in adaylar if norm(x['ad']) == n]
    if m:
        return m[0]['kod']
    # küçük yazım farkları (ör. "Kahramankazan" / "Kazan")
    m = [x for x in adaylar if n and (norm(x['ad']).replace(' ', '') == n.replace(' ', ''))]
    return m[0]['kod'] if m else None


# ---------------------------------------------------------------- paket
# Sitenin beklediği yön değerleri: yuksek_iyi | dusuk_iyi | notr
YON = {'yuksek': 'yuksek_iyi', 'dusuk': 'dusuk_iyi', 'yuksek_iyi': 'yuksek_iyi', 'dusuk_iyi': 'dusuk_iyi', 'notr': 'notr'}


class Paket:
    def __init__(self, kaynak_id, kaynak, url, onek):
        self.d = {'kaynak_id': kaynak_id, 'kaynak': kaynak, 'url': url, 'alindi': None, 'durum': 'tamam',
                  'mesajlar': [], 'gostergeler': [], 'degerler': {}, 'turkiye': {}, 'ilce_gostergeler': [], 'ilce': {}}
        self.onek = onek
        self.kodlar = set()
        self.ekler = {}

    def ek(self, ad, veri):
        """Pakete eşlik eden ek dosya (ör. birim listesi). <kaynak>_<ad>.json olarak yazılır; site doğrudan okur."""
        self.ekler[ad] = veri

    def mesaj(self, m, hata=False):
        self.d['mesajlar'].append(m)
        if hata and self.d['durum'] == 'tamam':
            self.d['durum'] = 'kismi'
        print(('  ! ' if hata else '  · ') + m, flush=True)

    def kod(self, *parcalar):
        return kod_yap(*parcalar, kullanilan=self.kodlar, onek=self.onek)

    def il_gosterge(self, g, il_yil, tr_yil=None, en_az_il=60):
        """g: gösterge tanımı (kod dahil). il_yil: {yil: {plaka: değer}}. Yetersiz kapsamlı göstergeyi almaz."""
        out = {}
        for y, pv in il_yil.items():
            arr = [None] * 81
            for pl, v in pv.items():
                if 1 <= pl <= 81 and v is not None:
                    arr[pl - 1] = yuvarla(v)
            if sum(1 for v in arr if v is not None) >= en_az_il:
                out[str(y)] = arr
        if not out:
            self.mesaj(f'{g["ad"]}: il düzeyinde yeterli veri yok, alınmadı.')
            self.kodlar.discard(g['kod'])
            return False
        g['yon'] = YON.get(g.get('yon') or 'notr', g.get('yon') or 'notr')
        g.setdefault('toplanabilir', False)
        self.d['gostergeler'].append(g)
        self.d['degerler'][g['kod']] = dict(sorted(out.items()))
        if tr_yil:
            self.d['turkiye'][g['kod']] = {str(y): yuvarla(v) for y, v in sorted(tr_yil.items()) if v is not None}
        return True

    def ilce_gosterge(self, g, ilce_yil, en_az=100):
        """ilce_yil: {yil: {ilceKod: değer}}"""
        out = {str(y): {str(k): yuvarla(v) for k, v in sorted(kv.items()) if v is not None} for y, kv in ilce_yil.items()}
        out = {y: v for y, v in out.items() if len(v) >= en_az}
        if not out:
            self.mesaj(f'{g["ad"]}: ilçe düzeyinde yeterli veri yok, alınmadı.')
            return False
        g['yon'] = YON.get(g.get('yon') or 'notr', g.get('yon') or 'notr')
        g.setdefault('toplanabilir', False)
        self.d['ilce_gostergeler'].append(g)
        self.d['ilce'][g['kod']] = dict(sorted(out.items()))
        return True

    def yaz(self, klasor=CIKTI):
        os.makedirs(klasor, exist_ok=True)
        self.d['alindi'] = _dt.datetime.now(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        if not self.d['gostergeler'] and not self.d['ilce_gostergeler']:
            self.d['durum'] = 'hata'
        self.d['ekler'] = []
        for ad, veri in self.ekler.items():
            dosya = f"{self.d['kaynak_id']}_{ad}.json"
            with open(os.path.join(klasor, dosya), 'w', encoding='utf-8') as f:
                json.dump(veri, f, ensure_ascii=False, separators=(',', ':'))
            self.d['ekler'].append(dosya)
        p = os.path.join(klasor, self.d['kaynak_id'] + '.json')
        with open(p, 'w', encoding='utf-8') as f:
            json.dump(self.d, f, ensure_ascii=False, separators=(',', ':'))
        return p


def oturum():
    import requests
    s = requests.Session()
    s.headers.update({'User-Agent': UA, 'Accept-Language': 'tr-TR,tr;q=0.9'})
    return s


class Ulasilamiyor(Exception):
    """Kaynağın sunucusuna art arda bağlanılamadı; kaynağın kalanı atlanır."""


_HATA = {}


def getir(s, url, method='GET', deneme=2, timeout=40, **kw):
    """Basit yeniden deneme (5xx, bağlantı hatası, zaman aşımı).
    Aynı sunucuya 3 istek üst üste bağlanılamazsa Ulasilamiyor fırlatır (yurt dışı engeli vb.)."""
    from urllib.parse import urlparse
    host = urlparse(url).netloc
    if _HATA.get(host, 0) >= 3:
        raise Ulasilamiyor(f'{host} sunucusuna ulaşılamıyor (art arda bağlantı hatası).')
    son = None
    for i in range(deneme):
        try:
            r = s.request(method, url, timeout=timeout, **kw)
            _HATA[host] = 0
            if r.status_code < 500:
                return r
            son = Exception(f'HTTP {r.status_code}: {url}')
        except Exception as e:  # noqa: BLE001
            son = e
            if i == deneme - 1:
                _HATA[host] = _HATA.get(host, 0) + 1
        time.sleep(2 * (i + 1))
    if _HATA.get(host, 0) >= 3:
        raise Ulasilamiyor(f'{host} sunucusuna ulaşılamıyor: {son}')
    raise son


# ---------------------------------------------------------------- Excel
def excel_sayfalar(icerik, ad=''):
    """xls, xlsx ya da içinde bunlar olan zip içeriğinden [(sayfa_adı, [satır, ...])] döndürür.
    Hücreler ham değerdir (sayı, metin ya da None)."""
    import io
    import zipfile
    if icerik[:2] == b'PK' and not (ad.lower().endswith('.xlsx') or b'xl/workbook' in icerik[:4000]):
        try:
            z = zipfile.ZipFile(io.BytesIO(icerik))
            out = []
            for n in z.namelist():
                if n.lower().endswith(('.xls', '.xlsx')):
                    out += excel_sayfalar(z.read(n), n)
            if out:
                return out
        except zipfile.BadZipFile:
            pass
    if icerik[:4] == b'\xd0\xcf\x11\xe0':
        import xlrd
        import xlrd.book
        import xlrd.formatting
        if not getattr(xlrd.book.Book, '_vk_yama', False):
            # Bazı kurum dosyalarında bozuk sayı biçimi kaydı var; biçimler kullanılmadığı için atlanır.
            asil = xlrd.formatting.handle_format

            def guvenli(self, data, rtype=1054):
                try:
                    return asil(self, data, rtype)
                except UnicodeDecodeError:
                    return None
            xlrd.formatting.handle_format = guvenli
            xlrd.book.Book.handle_format = guvenli
            xlrd.book.Book._vk_yama = True
        wb = xlrd.open_workbook(file_contents=icerik)
        out = []
        for sh in wb.sheets():
            rows = [[(None if sh.cell_value(r, c) == '' else sh.cell_value(r, c)) for c in range(sh.ncols)] for r in range(sh.nrows)]
            out.append((sh.name, rows))
        return out
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(icerik), data_only=True, read_only=True)
    return [(ws.title, [list(r) for r in ws.iter_rows(values_only=True)]) for ws in wb.worksheets]


def hucre_metin(x):
    return re.sub(r'\s+', ' ', str(x)).strip() if x is not None else ''


def sayfa_bul(sayfalar, desen, satir=6):
    """İlk satırlarında desen geçen sayfayı bulur."""
    rx = re.compile(desen, re.I)
    for ad, rows in sayfalar:
        bas = ' '.join(hucre_metin(x) for r in rows[:satir] for x in r if x is not None)
        if rx.search(norm(bas)) or rx.search(bas):
            return ad, rows
    return None, None


def tarayici_indir(urller, baslangic=None, bekle=2.0):
    """Dosyaları gerçek tarayıcıyla, sitenin kendi sayfasından (aynı köken) indirir.
    Sertifika zinciri eksik ya da tarayıcı dışı istemcileri engelleyen siteler için.
    Döner: {url: bytes} (inemeyenler None)."""
    import base64
    from urllib.parse import urlparse
    from playwright.sync_api import sync_playwright
    oku = """async (u) => { const x = new URL(u); const r = await fetch(x.pathname + x.search, {credentials: 'same-origin'}); if (!r.ok) return null;
      const b = new Uint8Array(await r.arrayBuffer()); let s = '';
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      return btoa(s); }"""
    out = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        s = b.new_page(locale='tr-TR')
        koken = None
        for u in urller:
            k = urlparse(u)
            k = f'{k.scheme}://{k.netloc}/'
            if k != koken:
                s.goto(baslangic or k, wait_until='domcontentloaded', timeout=90000)
                time.sleep(bekle)
                koken = k
            try:
                v = s.evaluate(oku, u)
                out[u] = base64.b64decode(v) if v else None
            except Exception:  # noqa: BLE001
                out[u] = None
        b.close()
    return out


def tarayici_sayfa(url, bekle=2.0):
    """Sayfanın tarayıcıda oluşmuş HTML'i."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        s = b.new_page(locale='tr-TR')
        s.goto(url, wait_until='networkidle', timeout=90000)
        time.sleep(bekle)
        h = s.content()
        b.close()
    return h
