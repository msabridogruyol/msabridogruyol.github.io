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


# ---------------------------------------------------------------------------
# Dünya Mutluluk Raporu (Oxford Wellbeing Research Centre). Şekil 2.1 verisi
# CC BY 4.0 lisansıyla yayımlanır; kaynak gösterilerek kullanılabilir.
# ---------------------------------------------------------------------------
WHR_DOSYA = 'https://files.worldhappiness.report/WHR{yy}_Data_Figure_2.1.xlsx'
WHR_ULKE = [('Türkiye', ('Türkiye', 'Turkiye', 'Turkey')), ('Almanya', ('Germany',)), ('Yunanistan', ('Greece',)),
            ('Bulgaristan', ('Bulgaria',)), ('Finlandiya (sıralamada ilk)', ('Finland',))]
WHR_BILESEN = [('Log GDP per capita', 'Kişi başı gelir'), ('Social support', 'Sosyal destek'),
               ('Healthy life expectancy', 'Sağlıklı yaşam beklentisi'), ('Freedom to make life choices', 'Seçim özgürlüğü'),
               ('Generosity', 'Cömertlik'), ('Perceptions of corruption', 'Yolsuzluk algısı'), ('Dystopia + residual', 'Distopya ve açıklanamayan kısım')]


def whr_oku(icerik):
    """Şekil 2.1 dosyasından (Year, Rank, Country name, ...) satırlarını sözlük listesi olarak döndürür."""
    for _ad, satirlar in excel_sayfalar(icerik, 'whr.xlsx'):
        for i, r in enumerate(satirlar[:10]):
            bas = [str(c or '').strip() for c in r]
            if 'Year' in bas and 'Country name' in bas:
                return [dict(zip(bas, x)) for x in satirlar[i + 1:] if x and x[bas.index('Year')] is not None]
    return []


def whr(s):
    from datetime import date
    icerik, url, yy = None, None, None
    for y in range(date.today().year + 1, 2025, -1):
        u = WHR_DOSYA.format(yy=str(y)[2:])
        try:
            r = getir(s, u, timeout=120, deneme=2)
            if r.content[:2] == b'PK':
                icerik, url, yy = r.content, u, y
                break
        except Exception:  # noqa: BLE001
            continue
    if not icerik:
        raise RuntimeError('Dünya Mutluluk Raporu veri dosyası indirilemedi.')
    rows = whr_oku(icerik)
    if not rows:
        raise RuntimeError('Dünya Mutluluk Raporu dosyasında beklenen sütunlar yok.')
    puan_s = next(k for k in rows[0] if k.startswith('Life evaluation') or k == 'Ladder score')
    yillar = sorted({int(r['Year']) for r in rows})

    def ulke(adlar):
        return [r for r in rows if str(r.get('Country name') or '').strip() in adlar]

    tr = ulke(WHR_ULKE[0][1])
    if not tr:
        raise RuntimeError('Dünya Mutluluk Raporu dosyasında Türkiye satırı yok.')
    tablolar = []
    sat = []
    for ad, adlar in WHR_ULKE:
        v = {f'|{int(r["Year"])}': round(float(r[puan_s]), 3) for r in ulke(adlar) if sayi(r.get(puan_s)) is not None}
        if v:
            sat.append({'grup': '', 'ad': ad, 'v': v})
    ort = {}
    for y in yillar:
        L = [float(r[puan_s]) for r in rows if int(r['Year']) == y and sayi(r.get(puan_s)) is not None]
        if L:
            ort[f'|{y}'] = round(sum(L) / len(L), 3)
    sat.append({'grup': '', 'ad': 'Bütün ülkelerin ortalaması', 'v': ort})
    tablolar.append({'baslik': 'Yaşam değerlendirmesi (0–10 merdiven ölçeği, üç yıllık ortalama): Türkiye ve seçili ülkeler',
                     'gruplar': [''], 'yillar': yillar, 'satirlar': sat, 'url': url})
    sira = {f'|{int(r["Year"])}': int(r['Rank']) for r in tr if sayi(r.get('Rank')) is not None}
    say = {f'|{y}': sum(1 for r in rows if int(r['Year']) == y) for y in yillar}
    tablolar.append({'baslik': 'Türkiye\'nin sıralamadaki yeri (1 = en yüksek yaşam değerlendirmesi)', 'gruplar': [''], 'yillar': yillar,
                     'satirlar': [{'grup': '', 'ad': 'Türkiye\'nin sırası', 'v': sira}, {'grup': '', 'ad': 'Sıralamadaki ülke sayısı', 'v': say}], 'url': url})
    ga = []
    for k, ad in (('Lower whisker', 'Alt sınır (%95)'), (puan_s, 'Puan'), ('Upper whisker', 'Üst sınır (%95)')):
        v = {f'|{int(r["Year"])}': round(float(r[k]), 3) for r in tr if sayi(r.get(k)) is not None}
        if v:
            ga.append({'grup': '', 'ad': ad, 'v': v})
    if len(ga) == 3:
        gy = sorted({int(k[1:]) for k in ga[0]['v']})
        ga[1]['v'] = {k: x for k, x in ga[1]['v'].items() if int(k[1:]) in gy}
        tablolar.append({'baslik': 'Türkiye puanı ve %95 güven aralığı', 'gruplar': [''], 'yillar': gy, 'satirlar': ga, 'url': url})
    bl = []
    for en, ad in WHR_BILESEN:
        k = next((c for c in rows[0] if en in c), None)
        if not k:
            continue
        v = {f'|{int(r["Year"])}': round(float(r[k]), 3) for r in tr if sayi(r.get(k)) is not None}
        if v:
            bl.append({'grup': '', 'ad': ad, 'v': v})
    if bl:
        by = sorted({int(k[1:]) for x in bl for k in x['v']})
        tablolar.append({'baslik': 'Türkiye puanının açıklanan bileşenleri (puan katkısı)', 'gruplar': [''], 'yillar': by, 'satirlar': bl, 'url': url})
    for t in tablolar:
        for r in t['satirlar']:
            r['v'] = dict(sorted(r['v'].items(), key=lambda kv: int(kv[0][1:])))
    son = max(yillar)
    return {'id': f'whr{yy}', 'ad': 'Dünya Mutluluk Raporu', 'baslik': f'World Happiness Report {yy}', 'kategori': 'Uluslararası araştırmalar',
            'donem': f'{min(yillar)}–{son}', 'tarih': f'{yy}-03-01', 'kurum': 'Wellbeing Research Centre, Oxford Üniversitesi (Gallup Dünya Anketi verisi)',
            'duzey': 'Türkiye ve ülke karşılaştırması', 'bulten': 'https://worldhappiness.report/data-sharing/', 'bag_ad': 'Veri sayfası',
            'lisans': 'CC BY 4.0', 'not': 'Puanlar Gallup Dünya Anketi\'nde 0–10 merdiven sorusunun üç yıllık ortalamasıdır; ülke adları Türkçeleştirilmiştir.',
            'tablolar': tablolar}


# İki dilli etiketlerde kalan İngilizce parçaları ayıklar ("Erkek Male" -> "Erkek").
EN_SOZ = set("""and or the of with to than less more above below over under total male female year years age group groups
person persons times once a day days hours hour min minutes month months ago longer portions portion overnights number
thousand household households median income regular casual employee employees purpose weapon similar object other none
per rate share trainings tranings yes no all never always sometimes often at least most some any every week weekly daily
monthly annually in on for by from not know answer refused don't want single married divorced widowed child children
boy girl boys girls student students individuals individual who use used using internet people population average mean
urban rural level education primary secondary school university graduate employed unemployed retired housewife
happiness bathing toothbrushing fruit fruits vegetable vegetables hand washing handwashing""".split())


def _en_mi(t):
    return t.strip('.,;:()*/"').lower() in EN_SOZ


def _notr_mu(t):
    return bool(re.fullmatch(r'[-–/%()*.,\d ]+|\d[\d%.,\-–]*|TRY|TL', t.strip()))


def ing_ayikla(x):
    if not x or not isinstance(x, str):
        return x
    x = re.sub(r'\byaş\s*-\s*age\b', 'yaş', x).replace('Once or more a day', 'Günde bir veya daha fazla')
    tk = x.split()
    sil = [False] * len(tk)
    i = 0
    while i < len(tk):
        if _en_mi(tk[i]) or _notr_mu(tk[i]):
            j = i
            while j < len(tk) and (_en_mi(tk[j]) or _notr_mu(tk[j])):
                j += 1
            if any(_en_mi(t) for t in tk[i:j]) and i > 0:
                # baştaki sayıları, İngilizce kısım Türkçe kısmın tekrarıysa sil
                for k in range(i, j):
                    sil[k] = True
            i = j
        else:
            i += 1
    kalan = [t for t, d in zip(tk, sil) if not d]
    n = lambda t: t.strip('.,;:()*/"').lower()  # noqa: E731
    for b in range(1, len(kalan) - 1):   # sondaki tekrar: "Tv, video ve DVD Tv, video DVD"
        B, A_ = kalan[b:], {n(t) for t in kalan[:b]}
        if len(B) >= 2 and all(n(t) in A_ for t in B):
            kalan = kalan[:b]
            break
    y = ' '.join(kalan).strip(' -–')
    return y if len(y) >= 2 else x


def etiket_temizle(sonuc):
    for a in sonuc:
        for t in a.get('tablolar', []):
            t['baslik'] = ing_ayikla(t['baslik'])
            es = {g: ing_ayikla(g) for g in t.get('gruplar', [])}
            if len(set(es.values())) == len(es):
                t['gruplar'] = [es[g] for g in t['gruplar']]
                for r in t['satirlar']:
                    r['v'] = {es.get(k.split('|')[0], k.split('|')[0]) + '|' + k.split('|')[1]: v for k, v in r['v'].items()}
            for r in t['satirlar']:
                r['ad'] = ing_ayikla(r['ad'])
                r['grup'] = ing_ayikla(r['grup'])
    return sonuc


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
    try:
        w = whr(s)
        sonuc.append(w)
        p.mesaj(f'{w["baslik"]}: {len(w["tablolar"])} tablo.')
    except Exception as e:  # noqa: BLE001
        p.mesaj(f'Dünya Mutluluk Raporu okunamadı ({str(e)[:80]})', True)
    if not sonuc:
        raise RuntimeError('Hiçbir araştırma bülteni okunamadı.')
    p.ek('tablolar', etiket_temizle(sonuc))
    return p.yaz(klasor) if klasor else p.yaz()
