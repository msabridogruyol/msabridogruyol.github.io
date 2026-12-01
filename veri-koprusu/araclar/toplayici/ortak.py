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


# ---------------------------------------------------------------- gösterge türü (sayı mı, oran mı?)
# "toplanabilir": illerin değeri toplanınca bölge/Türkiye değeri çıkar (kişi, adet, TL, ton...).
# Oran, ortalama, hız, yüzde, kişi başı ve endeksler toplanamaz. Kaynağın kendisi bu bilgiyi vermeyen
# toplayıcılar (TÜİK CİP, Veri Portalı, Dağıtım Yönetim Sistemi) adı ve birimden tahmin eder.
_ORAN = re.compile(r'oran|%|‰|yüzde|\bpay\b|payı|payları|paylar|başı|başına|hızı|\bhız\b|yoğunluğu|ortalama|ortanca|medyan|'
                   r'endeks|indeks|katsayı|süresi\b|\bsüre\b|süreleri|beklenen|büyüklüğü|düşen|\byaşı\b|\bskor|\bpuan|kademe|sıra(sı)?\b|'
                   r'sıcaklık|metreküp/kişi|/kişi|l/kişi|gün sayısı')
_SAYI = re.compile(r'sayısı|sayıları|\bsayı\b|\badet\b|nüfus\b|nüfusu|doğumlar|ölümler|evlilikler|evlenenler|evlenmeler|'
                   r'boşanmalar|intiharlar|hasıla|gsyh|miktar|kapasite|alanı|\balan\b|değeri|tutar|\bkişi\b|\bbin tl\b|\btl\b|'
                   r'\bton\b|hektar|dekar|metrekare|metreküp|\bm³|\bkwh\b|yayınlar|evliliği\b|taşıtı\b|taşıt\b')
# Adın sonundaki kırılım ("– Erkek", "– 15-19", "– Toplam") ölçüyü söylemez; ölçü baştaki adda ya da "… göre X" kısmındadır
_KIRILIM_OLCU = re.compile(r'oran|sayı|hız|pay|ortalama|endeks|nüfus|miktar|süre|%|‰|alan|değer|doğum|ölüm|evlil|boşanma|girişim')
# Ad tek başına yanıltıcı olan göstergeler: kod → (toplanabilir, yeni ad ya da None)
TUR_KESIN = {
    'cip_snm_gk160951_o33303': (False, None),   # sinema film sayısı: aynı film birçok ilde gösterilir, toplanamaz
    'tuik_su_atiksu_sebeke_tes': (True, 'Şebeke ve arıtma tesisiyle hizmet verilen belediye sayısı'),   # değerler belediye sayısı
    'tuik_atik_belediye_hizmet': (True, 'Atık hizmeti verilen belediye sayısı'),
    'tuik_nufus_t38': (None, 'Yıllık nüfus artış hızı (‰), ilçe tablosundan'),
    'bddk_6_yurtici_sube_sayisi': (True, None),   # tablo birimi TL yazıyor; sütun adet
}
BIRIM_KESIN = {'bddk_6_yurtici_sube_sayisi': 'Adet', 'bddk_6_subeye_dusen_nufus': 'Kişi'}


def _kucuk(s):
    return str(s or '').replace('İ', 'i').replace('I', 'ı').lower()


def tur_tahmin(ad, birim=''):
    """Addan ve birimden toplanabilirliği tahmin eder: True (sayı), False (oran), None (belirsiz).
    Önce adın son kırılımına ("– Kadın" gibi ölçü söylemeyenler atlanır), sonra baştaki ada, en son tüm ada bakılır."""
    ad = str(ad or '')
    parca = [p.strip() for p in re.split(r'\s+[–-]\s+', ad) if p.strip()]
    adaylar = []
    if len(parca) > 1:
        if _KIRILIM_OLCU.search(_kucuk(parca[-1])):
            adaylar.append(parca[-1])
        bas = ' – '.join(parca[:-1])
        m = re.split(r'\bgöre\b', bas, flags=re.I)
        adaylar.append(m[-1] if len(m) > 1 and len(m[-1].strip()) > 2 else bas)
    m = re.split(r'\bgöre\b', ad, flags=re.I)
    if len(m) > 1 and len(m[-1].strip()) > 2:
        adaylar.append(m[-1])
    adaylar.append(ad)
    for olcu in adaylar:
        t = _kucuk(olcu + ' ' + (birim or ''))
        if _ORAN.search(t):
            return False
        if _SAYI.search(t):
            return True
    return None


def _yillar_dizi(degerler):
    """{yıl: [81]} ya da {yıl: {plaka: v}} → {yıl: [81]}"""
    out = {}
    for y, a in degerler.items():
        if isinstance(a, dict):
            arr = [None] * 81
            for pl, v in a.items():
                pl = int(pl)
                if 1 <= pl <= 81:
                    arr[pl - 1] = v
            a = arr
        out[str(y)] = a
    return out


def tur_denetle(g, degerler, turkiye, tahmin=False):
    """Gösterge tanımını veriyle tutarlı hale getirir ve yaptığı değişiklikleri açıklayan notlar döndürür.
    g ve turkiye yerinde değiştirilir; turkiye boş sözlük olabilir. Aynı girdiyle tekrar çağrılınca değişiklik yapmaz."""
    notlar = []
    once = bool(g.get('toplanabilir'))
    neden = ''
    kesin = TUR_KESIN.get(g.get('kod'))
    if kesin and kesin[1] and g.get('ad') != kesin[1]:
        notlar.append(f"ad düzeltildi: {g.get('ad')} → {kesin[1]}"); g['ad'] = kesin[1]
    if g.get('kod') in BIRIM_KESIN and g.get('birim') != BIRIM_KESIN[g['kod']]:
        notlar.append(f"birim düzeltildi: {g.get('birim')} → {BIRIM_KESIN[g['kod']]}"); g['birim'] = BIRIM_KESIN[g['kod']]
    if kesin and kesin[0] is not None:
        g['toplanabilir'] = kesin[0]; neden = ' (elle)'
    elif tahmin and not g.get('tur_kesin') and not g.get('pay_dagilim'):
        t = tur_tahmin(g.get('ad'), g.get('birim'))
        if t is not None:
            g['toplanabilir'] = t; neden = ' (ad ve birimden)'
    D = _yillar_dizi(degerler or {})
    tam = {y: [v for v in a if v is not None] for y, a in D.items()}
    tam = {y: v for y, v in tam.items() if len(v) >= 78}
    hep = [v for a in D.values() for v in a if v is not None]
    adk = _kucuk(g.get('ad', '') + ' ' + (g.get('birim') or ''))
    # Değerleri toplamı her yıl ~100 olan yüzdeler: ilin Türkiye içindeki payı (dağılım)
    if g.get('pay_dagilim') or (tam and all(99 <= sum(v) <= 101 and max(v) <= 100 and min(v) >= 0 for v in tam.values()) and re.search(r'%|oran|pay', adk)):
        if not g.get('pay_dagilim'):
            if not re.search(r'pay', _kucuk(g['ad'])):
                parca = [p for p in re.split(r'\s+–\s+', g['ad']) if not re.search(r'oran', _kucuk(p))]
                g['ad'] = ' – '.join(parca) + ' (ilin Türkiye içindeki payı, %)'
            g['birim'] = '%'; g['pay_dagilim'] = True
            notlar.append('değerler illerin Türkiye içindeki payı; ad ve tür düzeltildi')
        g['toplanabilir'] = True; neden = ''
        if turkiye:
            turkiye.clear(); notlar.append('Türkiye değeri kaldırıldı (pay dağılımında anlamsız)')
    else:
        # Yüzde/binde birimli ya da adı pay/oran olup bütün değerleri 0–100 arasında kalan gösterge toplanamaz
        if g.get('toplanabilir') and (g.get('birim') in ('%', '‰') or re.search(r'\((%|‰)\)', g.get('ad', '')) or
                                      (hep and min(hep) >= 0 and max(hep) <= 100 and re.search(r'\bpay|payı|oran', _kucuk(g.get('ad'))))):
            g['toplanabilir'] = False; neden = ' (yüzde/pay değerleri)'
        # Toplanabilir göstergede kaynağın Türkiye değeri il toplamıyla uyuşmuyorsa güvenilmez
        if g.get('toplanabilir') and turkiye:
            oran = sorted(sum(v) / turkiye[y] for y, v in tam.items() if turkiye.get(y))
            if oran:
                md = oran[len(oran) // 2]
                if not 0.9 <= md <= 1.1:
                    turkiye.clear(); notlar.append(f'kaynağın Türkiye değeri il toplamıyla uyuşmuyor (oran {md:.2f}); kaldırıldı, site il toplamını kullanır')
    if bool(g.get('toplanabilir')) != once:
        notlar.append(('sayı (toplanabilir)' if g.get('toplanabilir') else 'oran/ortalama') + ' olarak işaretlendi' + neden)
    return notlar


SAYI_BIRIM = re.compile(r'^(kişi|adet|abone|hat|başvuru|seyirci|öğrenci|hasta|yatak|araç|konut|daire|bina|işyeri|firma|şirket|ton|kg|m2|m²|ha|hektar|dekar|km|mwh|kwh|gwh|tl|bin tl|milyon tl|\$|bin \$|abd doları)$', re.I)


def veri_denetle(g, out, tr):
    """Kaynaktan bağımsız tutarlılık denetimi. [(not, ağır mı)] döner; ağır notlar paketi "kısmen alındı" yapar.
    Amaç sütun kayması, birim karışması, yanlış tabloyu okuma gibi hataları veri yayına girmeden yakalamak."""
    notlar = []
    D = _yillar_dizi(out or {})
    ys = sorted(D)
    birim = (g.get('birim') or '').strip()
    sayi_mi = bool(g.get('toplanabilir')) and (not birim or SAYI_BIRIM.match(birim))
    # 1) Sayılarda negatif değer olmaz (net göç gibi farklar hariç)
    if sayi_mi and not re.search(r'net|fark|değişim|bakiye|denge|artış', _kucuk(g.get('ad', ''))):
        neg = sorted({y for y in ys for v in D[y] if v is not None and v < 0})
        if neg:
            notlar.append((f'negatif değer var ({", ".join(map(str, neg[:5]))}); sayı göstergesinde beklenmez, kaynak tablosu kontrol edilmeli', True))
    # 2) Toplanabilir göstergede her yıl il toplamı kaynağın Türkiye değerini tutmalı
    if g.get('toplanabilir') and tr:
        sapan = []
        for y in ys:
            dolu = [v for v in D[y] if v is not None]
            t = tr.get(y) if isinstance(tr, dict) else None
            if t and len(dolu) >= 78 and not g.get('pay_dagilim'):
                o = sum(dolu) / t
                if not 0.97 <= o <= 1.03:
                    sapan.append(f'{y} ({o:.2f})')
        if sapan:
            notlar.append(('il toplamı Türkiye değerini tutmuyor: ' + ', '.join(sapan[:6]) + ' (yanlış sütun ya da eksik il olabilir)', True))
    # 3) Ardışık yıllarda illerin değerleri topluca 10 kattan fazla değişiyorsa kayma/birim değişikliği şüphesi
    for a, b in zip(ys, ys[1:]):
        r = sorted(D[b][i] / D[a][i] for i in range(81) if D[a][i] and D[b][i] and D[a][i] > 0 and D[b][i] > 0)
        if len(r) >= 40:
            md = r[len(r) // 2]
            if md > 10 or md < 0.1:
                notlar.append((f'{a}→{b} arasında değerler topluca {md:.3g} katına değişiyor; birim ya da sütun kayması olabilir', True))
    # 4) Yüzde birimli oranlarda 100'ü aşan değer (değişim/artış hızı değilse) şüphelidir
    if birim == '%' and not g.get('toplanabilir') and not re.search(r'değişim|artış|büyüme|hız|fark|endeks|reel|nominal|mevduat|kredi', _kucuk(g.get('ad', ''))):
        ust = sorted({y for y in ys for v in D[y] if v is not None and v > 100.5})
        if ust:
            notlar.append((f'%100\'ü aşan oran var ({", ".join(map(str, ust[:5]))})', False))
    return notlar


def kopya_denetle(d):
    """Aynı paketteki iki farklı göstergenin son yıl değerleri birebir aynıysa (en az 60 dolu il, hepsi sıfır değil)
    sütunlar karışmış olabilir: uyarı notları döner."""
    imza = {}
    notlar = []
    for g in d.get('gostergeler', []):
        dv = d.get('degerler', {}).get(g['kod']) or {}
        if not dv:
            continue
        y = max(dv)
        a = dv[y]
        dolu = [v for v in a if v is not None]
        if len(dolu) < 60 or not any(dolu) or len(set(dolu)) < 10:
            continue
        k = (y, tuple(a))
        if k in imza:
            notlar.append(f'"{imza[k]}" ile "{g["ad"]}" {y} yılında il il aynı değerlere sahip; kaynakta sütunlar karışmış olabilir')
        else:
            imza[k] = g['ad']
    return notlar


# Kaynakların verdiği temalar bazı göstergeleri yanlış ya da çok kalabalık bir temaya koyar.
# Bu kurallar tüm paketlerde aynı temayı garanti eder (yazarken ve paket_duzelt'te uygulanır).
KAMU_ALT = {'Vergi gelirleri', 'Merkezi yönetim', 'Yerel yönetim bütçeleri'}


def tema_duzelt(g):
    """Göstergenin temasını ortak kurallara göre düzeltir; değiştiyse açıklama döndürür."""
    eski, ad, alt = g.get('kategori'), g.get('ad') or '', g.get('alttema') or ''
    yeni = eski
    if alt in KAMU_ALT:
        yeni = 'Kamu maliyesi'
    elif alt == 'Gelişmişlik (SEGE)' or re.search(r'beşeri kalkınma', ad, re.I):
        yeni = 'Kalkınma'
        if not alt or alt == 'Beşeri endeksler':
            g['alttema'] = 'Beşeri kalkınma endeksi'
    if yeni != eski:
        g['kategori'] = yeni
        return f'tema: {eski} → {yeni}'
    return None


class Paket:
    def __init__(self, kaynak_id, kaynak, url, onek):
        self.d = {'kaynak_id': kaynak_id, 'kaynak': kaynak, 'url': url, 'alindi': None, 'durum': 'tamam',
                  'mesajlar': [], 'gostergeler': [], 'degerler': {}, 'turkiye': {}, 'ilce_gostergeler': [], 'ilce': {}}
        self.onek = onek
        self.tur_tahmin = False   # True: toplanabilirlik addan/birimden tahmin edilir (kaynak vermiyorsa)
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
        if self.d.get('url', '').startswith('http'):
            g.setdefault('kaynak_url', self.d['url'])   # her göstergenin altında bağlantılı kaynak gösterilir
        tema_duzelt(g)
        tr = {str(y): yuvarla(v) for y, v in sorted(tr_yil.items()) if v is not None} if tr_yil else {}
        for n in tur_denetle(g, out, tr, self.tur_tahmin):
            self.mesaj(f"{g['ad']}: {n}")
        for n, agir in veri_denetle(g, out, tr):
            self.mesaj(f"{g['ad']}: {n}", hata=agir)
        self.d['gostergeler'].append(g)
        self.d['degerler'][g['kod']] = dict(sorted(out.items()))
        if tr:
            self.d['turkiye'][g['kod']] = tr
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
        if self.d.get('url', '').startswith('http'):
            g.setdefault('kaynak_url', self.d['url'])
        tema_duzelt(g)
        if self.tur_tahmin and not g.get('tur_kesin'):
            t = tur_tahmin(g.get('ad'), g.get('birim'))
            if t is not None:
                g['toplanabilir'] = t
        self.d['ilce_gostergeler'].append(g)
        self.d['ilce'][g['kod']] = dict(sorted(out.items()))
        return True

    def yaz(self, klasor=CIKTI):
        for n in kopya_denetle(self.d):
            self.mesaj(n)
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
