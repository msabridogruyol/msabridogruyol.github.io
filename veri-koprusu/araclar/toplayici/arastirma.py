# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TÜİK anket araştırmaları — Türkiye geneli (ve varsa bölge) sonuç tabloları → Araştırmalar sayfası.

Kaynak: TÜİK Veri Portalı haber bültenleri (GET /api/tr/press?text= ve /api/tr/press/{id}); her bültenin
"istatistiksel tablolar" listesindeki Excel dosyaları zaman serisi tablolarıdır. TÜİK verileri kaynak gösterilerek
kullanılabilir.

Tablo biçimi (genel okuyucu): ilk satır Türkçe başlık, ikinci satır İngilizce başlık; bir satırda yıllar (sütun
başlığı), varsa üstünde sütun grupları (Toplam / Erkek / Kadın …); solda iki düzey satır etiketi (grup + alt satır).
Etiketlerdeki İngilizce karşılıklar atılır. Sonuç: {başlık, gruplar[], yillar[], satirlar[{grup, ad, v{grup|yıl: değer}}]}.

Çıktı: veri/otomatik/arastirma.json (paket) + arastirma_tablolar.json (ek: araştırma → tablolar).
"""
import re
import time

from ortak import Paket, excel_sayfalar, getir, hucre_metin, norm, sayi

PORTAL = 'https://veriportali.tuik.gov.tr'
# (başlık deseni, kategori)
ARASTIRMALAR = [
    (r'^yasam memnuniyeti arastirmasi', 'Yaşam ve toplum'),
    (r'^yasam kalitesi modulu', 'Yaşam ve toplum'),
    (r'^turkiye aile yapisi arastirmasi', 'Yaşam ve toplum'),
    (r'^zaman kullanim arastirmasi', 'Yaşam ve toplum'),
    (r'^is ve aile yasaminin uyumu', 'Yaşam ve toplum'),
    (r'^hizmetlere erisim ve ayrimcilik', 'Yaşam ve toplum'),
    (r'^turkiye suc magduriyeti arastirmasi', 'Yaşam ve toplum'),
    (r'^turkiye kadina yonelik siddet arastirmasi', 'Yaşam ve toplum'),
    (r'^turkiye cocuk arastirmasi', 'Çocuk, genç ve yaşlı'),
    (r'^turkiye genclik endeksi', 'Çocuk, genç ve yaşlı'),
    (r'^turkiye yasli profili arastirmasi', 'Çocuk, genç ve yaşlı'),
    (r'^cocuk isgucu anketi', 'Çocuk, genç ve yaşlı'),
    (r'^turkiye saglik arastirmasi', 'Sağlık ve spor'),
    (r'^saglik modulu', 'Sağlık ve spor'),
    (r'^turkiye spor kulturu arastirmasi', 'Sağlık ve spor'),
    (r'^hanehalki bilisim teknolojileri', 'Bilişim'),
    (r'^cocuklarda bilisim teknolojileri', 'Bilişim'),
    (r'^yetiskin egitimi arastirmasi', 'Eğitim'),
    (r'^tuketici guven endeksi', 'Ekonomi ve tüketim'),
    (r'^hanehalki tuketim harcamasi$', 'Ekonomi ve tüketim'),
    (r'^yoksulluk ve yasam kosullari', 'Ekonomi ve tüketim'),
    (r'^hanehalki yurt ici turizm', 'Ekonomi ve tüketim'),
]
EN_TABLO = 25          # araştırma başına en çok tablo
INGILIZCE = re.compile(r'\s+(?:Neither|Within|Between|More than|Never|Services?|Total|Male|Female|Latest|Satisfied|Not |No idea|Very|Happy|'
                       r'Unhappy|Proportion|Individuals?|Households?|Persons?|Age|Sex|Other|Yes|No$|Urban|Rural|Employed|Unemployed|'
                       r'Educational|Judicial|Health|Security|Public|General|Average|Rate|Share)\b.*$')


def tr_etiket(x):
    """'Mutlu-Happy' → 'Mutlu'; 'Orta Neither happy…' → 'Orta'; dipnot işaretleri (1) atılır."""
    s = ' '.join(str(x).split())
    if not s:
        return ''
    s = re.sub(r'\s*\(\d+\)', '', s)
    m = re.match(r'^(.*?[a-zçğıöşü\)])\s*-\s*[A-Z]', s)
    if m:
        s = m.group(1)
    s = INGILIZCE.sub('', s).strip(' -')
    return s


def yil_mi(v):
    if isinstance(v, (int, float)) and 1950 < v < 2100 and float(v).is_integer():
        return int(v)
    m = re.fullmatch(r'\s*((?:19|20)\d\d)(?:\s*\(.*\))?\s*', str(v))
    return int(m.group(1)) if m else None


def tablo_oku(icerik):
    for _, rows in excel_sayfalar(icerik, 'a.xls'):
        rr = [[hucre_metin(c) if not isinstance(c, (int, float)) else c for c in (r or [])] for r in rows]
        if not rr:
            continue
        baslik = tr_etiket(rr[0][0]) if rr[0] else ''
        baslik = re.sub(r',\s*(?:19|20)\d\d(?:\s*[-–,]\s*(?:19|20)\d\d)*\s*$', '', ' '.join(str(rr[0][0]).split())) if rr[0] else ''
        # yıl satırı: en çok yıl içeren satır (ilk 12 satırda)
        yr, ycols = None, {}
        for i, r in enumerate(rr[:12]):
            c = {j: yil_mi(v) for j, v in enumerate(r) if j >= 1 and yil_mi(v)}
            if len(c) >= 1 and len(c) > len(ycols):
                yr, ycols = i, c
        if yr is None:
            continue
        # sütun grupları: yıl satırının üstündeki satırda, sütundan sola doğru en yakın dolu hücre
        grup = {}
        if yr > 0:
            ust = rr[yr - 1]
            son = ''
            for j in range(0, max(ycols) + 1):
                if j < len(ust) and str(ust[j]).strip() and j >= 1 and not yil_mi(ust[j]):
                    son = tr_etiket(ust[j])
                if j in ycols:
                    grup[j] = son if len({tr_etiket(x) for x in ust[1:] if str(x).strip()}) > 1 else ''
        gruplar = []
        for j in sorted(ycols):
            g = grup.get(j, '')
            if g not in gruplar:
                gruplar.append(g)
        yillar = sorted(set(ycols.values()))
        satirlar, ust_grup = [], ''
        for r in rr[yr + 1:]:
            if not r:
                continue
            a, b = (str(r[0]).strip() if len(r) > 0 else ''), (str(r[1]).strip() if len(r) > 1 and not isinstance(r[1], (int, float)) else '')
            deg = {}
            for j, y in ycols.items():
                if j < len(r):
                    v = r[j] if isinstance(r[j], (int, float)) else sayi(r[j])
                    if v is not None:
                        deg[f'{grup.get(j, "")}|{y}'] = round(float(v), 2)
            if not deg:
                if a and re.match(r'^(TÜİK|TurkStat|Tablodaki|Figures|Kaynak|Source|\(\d|Not|Note)', a):
                    break
                if a:
                    ust_grup = tr_etiket(a)
                continue
            ad = tr_etiket(b) if b else tr_etiket(a)
            if a and b:
                ust_grup = tr_etiket(a)
            satirlar.append({'grup': ust_grup if b else '', 'ad': ad or ust_grup, 'v': deg})
        if satirlar:
            return {'baslik': baslik, 'gruplar': gruplar, 'yillar': yillar, 'satirlar': satirlar[:80]}
    return None


def topla(katalog, s, klasor=None):
    p = Paket('arastirma', 'TÜİK anket araştırmaları (Türkiye geneli)', PORTAL, 'ara_')
    h = {'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json'}
    liste = getir(s, PORTAL + '/api/tr/press?text=', headers=h, timeout=180, deneme=3).json().get('data') or []
    bultenler = {}
    for b in liste:
        t = norm(' '.join(str(b.get('title') or '').split()))
        if t not in bultenler:
            bultenler[t] = b.get('id')
    sonuc = []
    for desen, kategori in ARASTIRMALAR:
        ad_id = next(((t, i) for t, i in bultenler.items() if re.search(desen, t)), None)
        if not ad_id:
            p.mesaj(f'Bülten bulunamadı: {desen}', True)
            continue
        try:
            d = getir(s, f'{PORTAL}/api/tr/press/{ad_id[1]}', headers=h, timeout=120, deneme=3).json().get('data') or {}
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{ad_id[0]}: bülten okunamadı ({str(e)[:80]})', True)
            continue
        tablolar, hata = [], 0
        for t in (d.get('statisticalTables') or [])[:EN_TABLO]:
            if t.get('type') not in ('xls', 'xlsx') or not t.get('url'):
                continue
            try:
                f = getir(s, PORTAL + t['url'], timeout=120, deneme=3)
                o = tablo_oku(f.content)
            except Exception:  # noqa: BLE001
                hata += 1
                continue
            if o:
                o['baslik'] = o['baslik'] or ' '.join(str(t.get('title') or '').split())
                o['url'] = PORTAL + t['url']
                tablolar.append(o)
            time.sleep(0.2)
        baslik = ' '.join(str(d.get('title') or '').split())
        ad = re.sub(r'\s*,?\s*(?:19|20)\d\d(?:\s*[-–]\s*(?:19|20)\d\d)?\s*$', '', baslik)
        sonuc.append({'id': d.get('id'), 'ad': ad, 'baslik': baslik, 'kategori': kategori, 'donem': d.get('period'),
                      'tarih': (d.get('date') or '')[:10], 'kurum': 'TÜİK', 'bulten': f'{PORTAL}/tr/press/{d.get("id")}',
                      'tablolar': tablolar})
        p.mesaj(f'{baslik}: {len(tablolar)} tablo' + (f' ({hata} okunamadı)' if hata else '') + '.')
    if not sonuc:
        raise RuntimeError('Hiçbir araştırma bülteni okunamadı.')
    p.ek('tablolar', sonuc)
    return p.yaz(klasor) if klasor else p.yaz()
