# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TÜİK Veri Portalı — il ve ilçe düzeyli SDMX veri setleri (CSV).

Uç nokta: GET https://veriportali.tuik.gov.tr/api/tr/dataflows/{kimlik}/file/csv
CSV: ';' ayraçlı, tırnaklı, ondalık virgül. Sütunlar: boyutlar + "Zaman" + "Gözlem" + meta sütunlar.

Seçim kuralı (katalog.json'da veri seti başına değiştirilebilir):
  - Coğrafya sütunu: değerlerinin çoğu il adı olan sütun (il ve ilçe karışık listelerde il → ilçe sırası izlenir).
  - Diğer boyutlar: "Toplam" değeri varsa ona süzülür; yoksa "ayir" ile ayrı göstergelere bölünür (en çok 15).
  - "Revizyon Dönemi": en son dönem alınır.  "Ay" boyutu: Toplam yoksa yılın son ayı alınır.
  - Aylık zaman ("2025-10"): stok göstergelerde yılın son ayı, "toplam": true ise 12 ayın toplamı.
"""
import csv
import io
import json
import os
import re
import time
from collections import defaultdict

from ortak import Paket, Ulasilamiyor, getir, il_plaka, ilce_bul, iller, norm, sayi, turkiye_mi

TABAN = 'https://veriportali.tuik.gov.tr'
META = {'gozlem', 'gozlem durumu', 'zaman formati', 'ondalik basamak sayisi', 'olcu birimi', 'birim carpani',
        'gizlilik durumu', 'olcu birimi', 'duzeltme', 'gozlem sikligi'}
TEMA = {'Nüfus ve Demografi': 'Nüfus', 'Eğitim': 'Eğitim', 'Çevre': 'Çevre', 'Ulaştırma ve Haberleşme': 'Ulaşım',
        'Kısa Dönemli Ekonomik Göstergeler': 'Konut', 'Yapısal Ekonomik Göstergeler ve İş Demografisi': 'Ekonomi',
        'Çok Boyutlu İstatistikler': 'Sosyal', 'Kültür ve Spor': 'Kültür', 'Fiyat İstatistikleri': 'Ekonomi',
        'Bilim, Teknoloji ve Bilgi Toplumu': 'Bilim ve teknoloji', 'İstihdam, İşsizlik ve Ücret': 'İstihdam',
        'Uluslararası Ticaret': 'Ekonomi', 'Ulusal Hesaplar': 'Ekonomi', 'Adalet ve Seçim': 'Adalet', 'Enerji': 'Enerji',
        'Tarım': 'Tarım', 'Sağlık ve Sosyal Koruma': 'Sağlık', 'Turizm': 'Turizm', 'Gelir, Yaşam, Tüketim ve Yoksulluk': 'Sosyal'}
# Aylık veride 12 ayın toplanacağı (akım) göstergeler; diğerlerinde yıl sonu (stok) değeri alınır
AKIM = re.compile(r'satı[sş]|ihracat|ithalat|do[gğ]um|ölüm|olum|evlen|bo[sş]an|kayıt|kayit|üretim|uretim|tüketim|tuketim|giri[sş]|çıkı[sş]|'
                  r'kaza|ziyaret|yolcu|ta[sş]ıma|tasima|kurulan|kapanan|tescil|ruhsat|izin|göç|goc|geceleme|gelen|mezun', re.I)


def baslik(h):
    """'Coğrafi Kapsam (TR)' → 'coğrafi kapsam' (normlu, parantezsiz)"""
    return norm(re.sub(r'\s*\([^)]*\)\s*$', '', h))


def csv_oku(metin):
    r = csv.reader(io.StringIO(metin.lstrip('﻿')), delimiter=';', quotechar='"')
    rows = [x for x in r if x]
    return rows[0], rows[1:]


def cografya_sutunu(h, rows):
    by, m = iller()
    en, en_s = None, 0
    for i, ad in enumerate(h):
        if baslik(ad) in META or baslik(ad).startswith('zaman'):
            continue
        degerler = {r[i] for r in rows if i < len(r)}
        s = sum(1 for v in degerler if norm(v) in m)
        # ikamet / coğrafi kapsam başlıkları eşitlikte önceliklidir
        s2 = s + (0.5 if ('ikamet' in norm(ad) or 'cografi' in norm(ad)) else 0)
        if s >= 40 and s2 > en_s:
            en, en_s = i, s2
    return en


def ilce_karisik(degerler):
    """Değerlerin ~400'den fazlası il adı değilse liste il+ilçe karışıktır."""
    _, m = iller()
    return sum(1 for v in degerler if norm(v) not in m and not turkiye_mi(v)) > 300


def toplam_mi(v):
    n = norm(v)
    return n in ('toplam', 'genel toplam', 't', 'total') or n.startswith('toplam ') or n == '_t'


def isle(paket, spec, metin):
    h, rows = csv_oku(metin)
    hn = [baslik(x) for x in h]
    zaman = [i for i, x in enumerate(hn) if (x.startswith('zaman') and 'format' not in x) or x in ('time period', 'time', 'yil', 'donem', 'tarih', 'referans donemi')]
    gozlem = [i for i, x in enumerate(hn) if x in ('gozlem', 'gozlem degeri', 'obs value', 'deger', 'value')] or \
        [i for i, x in enumerate(hn) if x.startswith('gozlem') and not x.startswith(('gozlem durumu', 'gozlem sikligi'))]
    if not zaman or not gozlem:
        if not spec.get('oto'):
            paket.mesaj(f'{spec["id"]}: Zaman/Gözlem sütunu bulunamadı (sütunlar: {" | ".join(h)[:300]}).', True)
        return 0
    ti, gi = zaman[0], gozlem[0]
    ci = cografya_sutunu(h, rows)
    if ci is None:
        if not spec.get('oto'):
            paket.mesaj(f'{spec["id"]}: il sütunu bulunamadı.', True)
        return 0
    birim_i = hn.index('olcu birimi') if 'olcu birimi' in hn else None
    karisik = ilce_karisik({r[ci] for r in rows})

    # boyutlar
    boyut = [i for i, x in enumerate(hn) if i not in (ti, gi, ci) and x not in META and not x.startswith('cografi kapsam')]
    if 'cografi kapsam' in hn and hn.index('cografi kapsam') != ci:
        boyut = [i for i in boyut if hn[i] != 'cografi kapsam']
    filtre = {norm(k): v for k, v in (spec.get('filtre') or {}).items()}
    ayirlar = []  # değerleri ayrı göstergelere bölünen boyutlar (çarpımları en çok en_cok_ayir)
    sinir = int(spec.get('en_cok_ayir', 15))
    carpim = lambda ek=1: ek * __import__('math').prod(len({r[j] for r in rows if j < len(r)}) for j in ayirlar)  # noqa: E731
    secim = {}
    for i in boyut:
        vals = sorted({r[i] for r in rows if i < len(r)})
        if len(vals) <= 1:
            continue
        ad = hn[i]
        if spec.get('ayir') and ad == baslik(spec['ayir']):
            ayirlar.append(i)
        elif ad in filtre:
            secim[i] = {filtre[ad]} if isinstance(filtre[ad], str) else set(filtre[ad])
        elif ad.startswith('revizyon'):
            secim[i] = {vals[-1]}
        elif any(toplam_mi(v) for v in vals):
            secim[i] = {v for v in vals if toplam_mi(v)}
            if len(secim[i]) > 1:
                secim[i] = {sorted(secim[i], key=len)[0]}
            # "-" (bu satır için uygulanamaz) da kabul edilir: ör. su veri setinde çekilen suyun "alıcı ortam"ı "-"dır
            secim[i] |= {v for v in vals if v.strip() in ('-', '')}
        elif ad == 'ay' or ad.startswith('ay '):
            secim[i] = 'son_ay'
        elif all(re.match(r'^\d{4}\s*[-–]\s*\d{4}$', v.strip()) for v in vals):
            continue  # dönem etiketi (ör. "2006-2015" kohortu) zamanla birebir eşleşir: tek seri olarak birleştirilir
        elif carpim(len(vals)) <= sinir:
            ayirlar.append(i)
        else:
            if spec.get('oto'):
                spec['_atla'] = f'"{h[i]}" boyutunda {len(vals)} değer, toplam yok'
            else:
                paket.mesaj(f'{spec["id"]}: "{h[i]}" boyutunda {len(vals)} değer var ({", ".join(vals[:5])}…), toplam yok; veri seti atlandı (katalogda filtre tanımlayın).', True)
            return 0

    # (ayir değeri) -> düzey -> yıl -> yer -> [(ay, değer)]
    seri = defaultdict(lambda: {'il': defaultdict(lambda: defaultdict(list)), 'tr': defaultdict(list), 'ilce': defaultdict(lambda: defaultdict(list))})
    birim = {}
    son_ay = defaultdict(str)
    cur_il = None
    for r in rows:
        if len(r) <= max(ti, gi, ci):
            continue
        ok = True
        for i, s in secim.items():
            if s == 'son_ay':
                continue
            if r[i] not in s:
                ok = False
                break
        if not ok:
            continue
        z = r[ti].strip()
        m = re.match(r'^(\d{4})(?:[-/ ]?(?:M|Q)?(\d{1,2}))?$', z)
        if not m:
            continue
        yil, ay = int(m.group(1)), int(m.group(2) or 0)
        ay_boyut = next((r[i] for i, s in secim.items() if s == 'son_ay'), None)
        if ay_boyut is not None:
            mm = re.search(r'(\d{1,2})\s*$', ay_boyut)
            ay = int(mm.group(1)) if mm else ay
        v = sayi(r[gi])
        if v is None:
            continue
        k = ' – '.join(r[j] for j in ayirlar) if ayirlar else ''
        if birim_i is not None and r[birim_i]:
            birim[k] = r[birim_i]
        yer = r[ci]
        hedef = seri[k]
        if turkiye_mi(yer):
            hedef['tr'][yil].append((ay, v))
            continue
        pl = il_plaka(yer)
        if pl and (not karisik or norm(yer) == norm(iller()[0][pl]['ad'])):
            cur_il = pl
            hedef['il'][yil][pl].append((ay, v))
        elif karisik and cur_il:
            ik = ilce_bul(cur_il, yer)
            if ik:
                hedef['ilce'][yil][ik].append((ay, v))

    def yillik(lst, top):
        if not lst:
            return None
        aylar = [a for a, _ in lst]
        if max(aylar) == 0:
            return lst[-1][1]
        if top:
            return sum(v for a, v in lst if a) if len({a for a, _ in lst if a}) >= 12 else None
        return max(lst)[1] if max(aylar) == 12 else None  # eksik yıl alınmaz

    top = bool(spec.get('toplam'))
    n = 0
    tema = spec.get('tema') or TEMA.get(spec.get('kat', ''), 'Genel')
    for k, d in sorted(seri.items()):
        ad = spec.get('ad') or spec['id']
        if k:
            ad = f'{ad} – {k}'
        aciklama = 'TÜİK Veri Portalı, ' + spec['id'].split('+')[0] + ('. Aylık veriden yıllık: ' + ('12 ay toplamı' if top else 'yıl sonu') if secim and any(s == 'son_ay' for s in secim.values()) else '') + '.'
        il_yil = {y: {pl: yillik(l, top) for pl, l in pv.items()} for y, pv in d['il'].items()}
        tr_yil = {y: yillik(l, top) for y, l in d['tr'].items()}
        if il_yil:
            g = {'kod': paket.kod(spec.get('kod') or spec['id'].split('+')[0].replace('DF_', ''), k), 'ad': ad, 'kategori': tema,
                 'birim': spec.get('birim') or birim.get(k, ''), 'kaynak': 'TÜİK', 'aciklama': aciklama,
                 'toplanabilir': bool(spec.get('toplanabilir', False))}
            if 'ondalik' in spec:
                g['ondalik'] = spec['ondalik']
            if spec.get('alttema'):
                g['alttema'] = spec['alttema']
            if paket.il_gosterge(g, il_yil, tr_yil):
                n += 1
        if d['ilce']:
            ilce_yil = {y: {ik: yillik(l, top) for ik, l in kv.items()} for y, kv in d['ilce'].items()}
            g = {'kod': paket.kod('ilce', spec.get('kod') or spec['id'].split('+')[0].replace('DF_', ''), k), 'ad': ad, 'kategori': tema,
                 'birim': spec.get('birim') or birim.get(k, ''), 'kaynak': 'TÜİK', 'aciklama': aciklama}
            if spec.get('alttema'):
                g['alttema'] = spec['alttema']
            if paket.ilce_gosterge(g, ilce_yil):
                n += 1
    return n


PIRAMIT_ID = 'DF_ADNKS_T16+V1.0'  # İl, yaş grubu ve cinsiyete göre nüfus
YAS_SIRA = ['0-4', '5-9', '10-14', '15-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64',
            '65-69', '70-74', '75-79', '80-84', '85-89', '90+']


def piramit_oku(metin):
    """Son yıl için {yil, yaslar, il: {plaka: [[erkek, kadın], ...]}, tr: [[erkek, kadın], ...]}"""
    h, rows = csv_oku(metin)
    hn = [baslik(x) for x in h]
    try:
        yi, ci, ai = hn.index('ikamet edilen yer'), hn.index('cinsiyet'), hn.index('yas grubu')
    except ValueError:
        return None
    ti = next(i for i, x in enumerate(hn) if x.startswith('zaman') and 'format' not in x)
    gi = hn.index('gozlem')
    son = max(int(r[ti]) for r in rows if len(r) > ti and r[ti].isdigit())
    il, tr = {}, [[0, 0] for _ in YAS_SIRA]
    for r in rows:
        if len(r) <= max(yi, ci, ai, ti, gi) or r[ti] != str(son) or r[ai] not in YAS_SIRA:
            continue
        cs = norm(r[ci])
        if cs not in ('erkek', 'kadin'):
            continue
        v = sayi(r[gi])
        if v is None:
            continue
        j, k = YAS_SIRA.index(r[ai]), 0 if cs == 'erkek' else 1
        if toplam_mi(r[yi]) or turkiye_mi(r[yi]):
            tr[j][k] = int(v)
            continue
        pl = il_plaka(r[yi])
        if pl:
            il.setdefault(pl, [[0, 0] for _ in YAS_SIRA])[j][k] = int(v)
    return {'yil': son, 'yaslar': YAS_SIRA, 'il': {str(k): v for k, v in sorted(il.items())}, 'tr': tr} if len(il) >= 75 else None


def veri_setleri(oturum):
    """Portaldaki tüm veri setleri: [{id, name, period, downloadable, category:{name, child:{name}}}]"""
    r = getir(oturum, TABAN + '/api/tr/dataflows', headers={'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json'})
    if r.status_code != 200:
        raise RuntimeError(f'veri seti listesi alınamadı (HTTP {r.status_code})')
    return r.json()


def oto_spec(df):
    kat = (df.get('category') or {})
    alt = (kat.get('child') or {}).get('name') or ''
    ad = ' '.join(str(df.get('name') or df['id']).split())
    tema = TEMA.get(kat.get('name', ''), kat.get('name') or 'Genel')
    if kat.get('name') == 'Kısa Dönemli Ekonomik Göstergeler' and not re.search(r'konut|yapı|bina|ruhsat|iskan', ad + ' ' + alt, re.I):
        tema = 'Ekonomi'
    return {'id': df['id'], 'ad': ad, 'tema': tema, 'alttema': alt or None, 'oto': True,
            'kod': 'o_' + df['id'].split('+')[0].replace('DF_', '').lower(), 'toplam': bool(AKIM.search(ad))}


def topla(katalog, oturum, klasor=None):
    p = Paket('tuik_sdmx', 'TÜİK Veri Portalı', TABAN + '/tr/bulk-download', 'tuik_')
    p.tur_tahmin = True   # kaynak sayı/oran bilgisi vermiyor; addan ve birimden belirlenir
    specler = [s for s in katalog.get('tuik_sdmx', []) if not s.get('kapali')]
    elle = {s['id'].split('+')[0] for s in katalog.get('tuik_sdmx', [])}
    onceki, guncel = {}, {}
    try:
        liste = veri_setleri(oturum)
        # önceki taramada il/ilçe düzeyinde olmadığı görülen ve o günden beri güncellenmeyen veri setleri yeniden indirilmez
        try:
            from ortak import CIKTI
            onceki = json.load(open(os.path.join(CIKTI, 'tuik_sdmx_tarama.json'), encoding='utf-8')).get('il_degil') or {}
        except Exception:  # noqa: BLE001
            pass
        guncel = {df['id']: df.get('updatedAt') for df in liste}
        oto = [oto_spec(df) for df in liste if df.get('downloadable', True) and df['id'].split('+')[0] not in elle
               and not (df['id'] in onceki and onceki[df['id']] == df.get('updatedAt'))]
        p.mesaj(f'Portalda {len(liste)} veri seti var; {len(specler)} tanesi katalogda tanımlı, {len(oto)} tanesi otomatik taranıyor.')
        specler += oto
    except Ulasilamiyor:
        raise
    except Exception as e:  # noqa: BLE001
        p.mesaj(f'Veri seti listesi alınamadı, yalnızca katalogdakiler çekiliyor: {e}', True)
    il_yok, atlanan, alinan = 0, [], []
    il_degil = dict(onceki)
    for spec in specler:
        url = f'{TABAN}/api/tr/dataflows/{spec["id"].replace("+", "%2B")}/file/csv'
        try:
            r = getir(oturum, url, timeout=180)
            metin = r.content.decode('utf-8-sig', errors='replace')
            if r.status_code != 200 or not metin.lstrip().startswith('"'):
                p.mesaj(f'{spec["id"]}: indirilemedi (HTTP {r.status_code}, {r.headers.get("content-type", "?")}: {metin[:60]!r}).', True)
                continue
            n = isle(p, spec, metin)
            print(f'  {spec["id"]}: {n} gösterge', flush=True)
            if spec.get('oto'):
                if n:
                    alinan.append({'id': spec['id'], 'ad': spec['ad'], 'tema': spec['tema'], 'gosterge': n})
                elif spec.get('_atla'):
                    atlanan.append({'id': spec['id'], 'ad': spec['ad'], 'neden': spec['_atla']})
                else:
                    il_yok += 1
                    il_degil[spec['id']] = guncel.get(spec['id'])
            time.sleep(0.3)
        except Ulasilamiyor as e:
            p.mesaj(str(e), True)
            break
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{spec["id"]}: {e}', not spec.get('oto'))
    if alinan or atlanan or il_yok:
        p.mesaj(f'Otomatik tarama: {len(alinan)} veri setinden gösterge alındı; {il_yok} veri seti il/ilçe düzeyinde değil; '
                f'{len(atlanan)} veri seti toplamı olmayan çok değerli boyut nedeniyle atlandı (katalogda filtre tanımlanabilir).')
    try:  # il nüfus piramidi (ek dosya)
        r = getir(oturum, f'{TABAN}/api/tr/dataflows/{PIRAMIT_ID.replace("+", "%2B")}/file/csv', timeout=180)
        pir = piramit_oku(r.content.decode('utf-8-sig', errors='replace')) if r.status_code == 200 else None
        if pir:
            p.ek('piramit', pir)
            p.mesaj(f'Nüfus piramidi: {len(pir["il"])} il, {pir["yil"]}.')
        else:
            p.mesaj('Nüfus piramidi verisi okunamadı.', True)
    except Exception as e:  # noqa: BLE001
        p.mesaj(f'Nüfus piramidi: {str(e)[:80]}', True)
    if alinan or atlanan or il_yok or il_degil:
        p.ek('tarama', {'alinan': alinan, 'atlanan': atlanan, 'il_duzeyinde_degil': il_yok, 'il_degil': il_degil})
    return p.yaz(klasor) if klasor else p.yaz()
