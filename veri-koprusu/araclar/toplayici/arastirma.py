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


TR_HARF = re.compile(r'[çğıöşüÇĞİÖŞÜ]')
TR_EK = re.compile(r'(?:leri|ları|ler|lar|den|dan|ten|tan|biri|nin|nın|nun|nün|sı|si|su|sü|ndan|nden|daki|deki|ması|mesi|lik|lık|luk|lük|cı|ci|cu|cü)$', re.I)
ENG = set('the of by and to a an in on for with from at as or is are was i my me have has had such time dont do does can could you your his her our their it its this that not no yes '
          'total male female boys girls men women usage use used users user going trip abroad hometown village holiday hotel house '
          'west east north south central northeast southeast aegean mediterranean anatolia black sea marmara region regions '
          'level age group sex education status rate share proportion individuals individual households household persons person '
          'children child youth young old elderly never always often sometimes rarely daily weekly monthly yearly year years '
          'satisfied unsatisfied happy unhappy very neither nor more less than within between ago last months month '
          'services service health security public general average other others none all internet social media mobile phone '
          'playing game games digital information communication technologies technology school primary secondary high university '
          'employed unemployed labour force urban rural married single divorced widowed overall score domain domains index'.split())


def tr_etiket(x):
    """Çift dilli TÜİK etiketinden Türkçe kısım: 'Mutlu-Happy' → 'Mutlu'; 'Toplam Total' → 'Toplam';
    'Erkek Çocuk Boys' → 'Erkek Çocuk'; 'TR2 Batı Marmara TR2 West Marmara' → 'TR2 Batı Marmara'. Dipnot işaretleri atılır."""
    s = ' '.join(str(x).split())
    if not s:
        return ''
    s = re.sub(r'\s*\(\d+\)', '', s).strip()
    m = re.match(r'^(TR[A-C0-9]+)\b(.*?)\s+\1\b', s)          # bölge kodu tekrarı
    if m:
        return (m.group(1) + m.group(2)).strip()
    m = re.match(r'^([^-]+?)\s*-\s*([^-]+)$', s)              # "Türkçe-English" ya da "Türkiye-Türkiye"
    if m and (m.group(1).strip() == m.group(2).strip() or (re.match(r'[A-Z]', m.group(2).strip())
              and not TR_HARF.search(m.group(2)) and re.search(r'[a-zçğıöşü0-9\)\]]$', m.group(1).strip()))):
        return m.group(1).strip()
    w = s.split(' ')
    for i in range(1, len(w)):
        sag = w[i:]
        if not w[i][:1].isupper() and w[i][:1] not in '[(':
            continue
        k0 = re.sub(r'[^a-z]', '', w[i].lower())
        if k0 in ENG and not TR_HARF.search(w[i]):
            return ' '.join(w[:i]).strip(' -/')
        if TR_HARF.search(' '.join(sag)):
            continue
        kelimeler = [k for k in (re.sub(r'[^a-z]', '', t.lower()) for t in sag) if k]
        if kelimeler and sum(k in ENG for k in kelimeler) / len(kelimeler) >= 0.6:
            return ' '.join(w[:i]).strip(' -/')
        # dil geçişi: sol kısım Türkçe (Türkçe harf ya da küçük harfle biten kelime), sağ kısım Türkçe harf içermeyen ve
        # Türkçe ek taşımayan kelimelerden oluşuyor ("Hayat pahalılığı Cost of living", "Fiziksel şiddet Physical violence")
        sol = ' '.join(w[:i])
        if (TR_HARF.search(sol) or re.search(r'[a-zçğıöşü\)]$', sol)) and len(kelimeler) >= 2 \
                and not any(TR_EK.search(t) for t in sag[:3]) and re.match(r'^[A-Z][a-z]', w[i]):
            return sol.strip(' -/')
    return s


def yil_mi(v):
    if isinstance(v, (int, float)) and 1950 < v < 2100 and float(v).is_integer():
        return int(v)
    m = re.fullmatch(r'\s*((?:19|20)\d\d)(?:\s*\(.*\))?\s*', str(v))
    return int(m.group(1)) if m else None


def _sayi(v):
    if isinstance(v, (int, float)):
        return float(v)
    t = str(v).strip()
    return None if t in ('', '-', '..', '…') else sayi(t)


SON_SATIR = re.compile(r'^(TÜİK|TurkStat|Tablodaki|Figures|Kaynak|Source|\(\d|\*|Not|Note|Açıklama)')


def tablo_oku(icerik, yil_varsayilan=None):
    """Üç biçim: (1) yıllar sütun başlığında; (2) yıllar ilk sütunda satır bloğu olarak; (3) tek yıllık kesit (sütunlar kırılım).
    Çıktı: {baslik, gruplar[sütun adları], yillar[], satirlar[{grup, ad, v{"sütun|yıl": değer}}]}."""
    for _, rows in excel_sayfalar(icerik, 'a.xls'):
        rr = [[hucre_metin(c) if not isinstance(c, (int, float)) else c for c in (r or [])] for r in rows]
        if not rr or not rr[0]:
            continue
        ham = ' '.join(str(rr[0][0]).split())
        m = re.search(r',\s*((?:19|20)\d\d)(?:\s*[-–,]\s*((?:19|20)\d\d))*\s*$', ham)
        baslik = ham[:m.start()] if m else ham
        yil_bas = int(re.findall(r'(?:19|20)\d\d', m.group(0))[-1]) if m else yil_varsayilan
        # veri başlangıcı: ilk 2 satırdan sonra, 1. sütundan sonrasında sayı olan ilk satır
        veri0 = next((i for i, r in enumerate(rr) if i >= 2 and any(_sayi(v) is not None and not yil_mi(v) for v in r[1:])), None)
        if veri0 is None:
            continue
        sonuc = None
        # (2) satırda yıl bloğu: ilk sütunda birden çok yıl
        yil_sat = [i for i in range(veri0, len(rr)) if rr[i] and yil_mi(rr[i][0])]
        # (1) sütun başlığında yıllar
        yr, ycols = None, {}
        for i, r in enumerate(rr[:veri0 + 1]):
            c = {j: yil_mi(v) for j, v in enumerate(r) if j >= 1 and yil_mi(v)}
            if len(c) > len(ycols):
                yr, ycols = i, c
        bas = [r for r in rr[2:veri0] if sum(1 for v in r[1:] if str(v).strip()) >= 1]
        gen = max(len(r) for r in rr[:veri0 + 40])

        def kolon_adlari(basliklar, gen):
            """Başlık satırlarından sütun adları; üst satırlar birleşik hücre gibi sağa taşınır."""
            ad = [''] * gen
            for k, r in enumerate(basliklar):
                son = ''
                for j in range(gen):
                    v = r[j] if j < len(r) else ''
                    if str(v).strip() and not yil_mi(v):
                        son = tr_etiket(v)
                        ad[j] = (ad[j] + ' ' + son).strip() if ad[j] != son else ad[j]
                    elif k < len(basliklar) - 1 and son and j >= 1:
                        ad[j] = (ad[j] + ' ' + son).strip() if not ad[j].endswith(son) else ad[j]
            return [re.sub(r'\s+', ' ', a).strip() for a in ad]

        if len(yil_sat) >= 2:
            ilk_sayi = min(j for j in range(1, gen) if any(_sayi(rr[i][j]) is not None for i in yil_sat if j < len(rr[i])))
            kad = kolon_adlari(bas, gen)
            kols = [j for j in range(ilk_sayi, gen) if kad[j]]
            yil, satirlar = None, {}
            for r in rr[veri0:]:
                if r and SON_SATIR.match(str(r[0]).strip()):
                    break
                if r and yil_mi(r[0]):
                    yil = yil_mi(r[0])
                etk = ' '.join(tr_etiket(r[j]) for j in range(1, ilk_sayi) if j < len(r) and str(r[j]).strip()) or 'Toplam'
                if yil is None:
                    continue
                for j in kols:
                    v = _sayi(r[j]) if j < len(r) else None
                    if v is not None:
                        satirlar.setdefault((kad[j], etk), {})[f'|{yil}'] = round(v, 2)
            yillar = sorted({yil_mi(rr[i][0]) for i in yil_sat})
            sonuc = {'gruplar': [''], 'yillar': yillar,
                     'satirlar': [{'grup': g, 'ad': a, 'v': v} for (g, a), v in satirlar.items()]}
        elif ycols:
            grup = {}
            if yr > 0:
                ust = rr[yr - 1]
                farkli = len({tr_etiket(x) for x in ust[1:] if str(x).strip()}) > 1
                son = ''
                for j in range(0, max(ycols) + 1):
                    if j < len(ust) and str(ust[j]).strip() and j >= 1 and not yil_mi(ust[j]):
                        son = tr_etiket(ust[j])
                    if j in ycols:
                        grup[j] = son if farkli else ''
            gruplar = []
            for j in sorted(ycols):
                if grup.get(j, '') not in gruplar:
                    gruplar.append(grup.get(j, ''))
            satirlar, ust_grup = [], ''
            for r in rr[yr + 1:]:
                if not r:
                    continue
                a = str(r[0]).strip() if r else ''
                b = str(r[1]).strip() if len(r) > 1 and not isinstance(r[1], (int, float)) else ''
                deg = {}
                for j, y in ycols.items():
                    v = _sayi(r[j]) if j < len(r) else None
                    if v is not None:
                        deg[f'{grup.get(j, "")}|{y}'] = round(v, 2)
                if not deg:
                    if a and SON_SATIR.match(a):
                        break
                    if a:
                        ust_grup = tr_etiket(a)
                    continue
                if a and b:
                    ust_grup = tr_etiket(a)
                satirlar.append({'grup': ust_grup if b else '', 'ad': tr_etiket(b) if b else tr_etiket(a), 'v': deg})
            sonuc = {'gruplar': gruplar, 'yillar': sorted(set(ycols.values())), 'satirlar': satirlar}
        else:
            # (3) kesit: tek yıl, sütunlar kırılım
            ilk_sayi = min((j for j in range(1, gen) if any(_sayi(r[j]) is not None for r in rr[veri0:veri0 + 20] if j < len(r))), default=None)
            if ilk_sayi is None:
                continue
            kad = kolon_adlari(bas, gen)
            kols = [j for j in range(ilk_sayi, gen) if kad[j] and any(j < len(r) and _sayi(r[j]) is not None for r in rr[veri0:])]
            Y = yil_bas or 0
            satirlar, ust_grup = [], ''
            for r in rr[veri0 - 1 if veri0 > 2 and not any(_sayi(v) is not None for v in rr[veri0 - 1][1:]) else veri0:]:
                if not r:
                    continue
                a = str(r[0]).strip()
                if a and SON_SATIR.match(a):
                    break
                etk = ' '.join(tr_etiket(r[j]) for j in range(0, ilk_sayi) if j < len(r) and str(r[j]).strip())
                deg = {f'{kad[j]}|{Y}': round(_sayi(r[j]), 2) for j in kols if j < len(r) and _sayi(r[j]) is not None}
                if not deg:
                    if etk:
                        ust_grup = etk
                    continue
                satirlar.append({'grup': ust_grup, 'ad': etk or ust_grup, 'v': deg})
            sonuc = {'gruplar': [kad[j] for j in kols], 'yillar': [Y], 'satirlar': satirlar}
        if sonuc and sonuc['satirlar']:
            sonuc['satirlar'] = sonuc['satirlar'][:80]
            sonuc['baslik'] = baslik
            return sonuc
    return None


def topla(katalog, s, klasor=None):
    p = Paket('arastirma', 'TÜİK anket araştırmaları (Türkiye geneli)', PORTAL, 'ara_')
    p.yalniz_ek = True   # il göstergesi yok; Araştırmalar sayfası ek dosyayı okur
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
        tablolar, hata, gorulen = [], 0, set()
        my = re.search(r'(?:19|20)\d\d', str(d.get('period') or ''))
        y0 = int(my.group(0)) if my else None
        adaylar = (d.get('statisticalTables') or []) + (d.get('tables') or [])
        for t in adaylar:
            if len(tablolar) >= EN_TABLO:
                break
            tb = norm(' '.join(str(t.get('title') or '').split()))
            if tb in gorulen:
                continue
            gorulen.add(tb)
            if t.get('type') not in ('xls', 'xlsx') or not t.get('url'):
                continue
            try:
                f = getir(s, PORTAL + t['url'], timeout=120, deneme=3)
                o = tablo_oku(f.content, y0)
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
