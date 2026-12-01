# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TÜİK Dağıtım Yönetim Sistemi (databrowser2.tuik.gov.tr) — Veri Portalı'nda "indirilemez" görünen tablolar.

Veri Portalı'ndaki tabloların bir kısmı (il bazında ölüm, intihar, bölgesel GSYH vb.) toplu indirmeye kapalıdır;
bunlar portalın içine gömülü veri tarayıcısından gelir. Aynı tarayıcının herkese açık uç noktası kullanılır:
  POST /api/core/nodes/1/datasets/TR,<KİMLİK>,<SÜRÜM>/download/jsondata   (gövde: [] = tüm veri)
Yanıt SDMX-JSON'dur; boyut değerlerinin adları yanıtın içindedir (il adı → plaka).

Seçim kuralı (tuik_sdmx ile aynı mantık): coğrafya boyutunda en az 40 il; diğer boyutlarda "Toplam" (_T) seçilir;
sıklıkta yıllık (A), yayım döneminde en son dönem, ölçü biriminde TL alınır; toplamı olmayan boyutlar en çok 15 göstergeye bölünür.
"""
import re
import time
from collections import defaultdict
from itertools import product

from ortak import Paket, Ulasilamiyor, getir, il_plaka, ilce_bul, norm, turkiye_mi

PORTAL = 'https://veriportali.tuik.gov.tr'
TABAN = 'https://databrowser2.tuik.gov.tr/api/core/nodes/1/datasets/'
BAS = {'Accept-Language': 'tr', 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest',
       'Origin': 'https://databrowser2.tuik.gov.tr', 'Referer': 'https://databrowser2.tuik.gov.tr/'}
TEMA = {'Nüfus ve Demografi': 'Nüfus', 'Eğitim': 'Eğitim', 'Çevre': 'Çevre', 'Ulaştırma ve Haberleşme': 'Ulaşım',
        'Kısa Dönemli Ekonomik Göstergeler': 'Ekonomi', 'Yapısal Ekonomik Göstergeler ve İş Demografisi': 'Ekonomi',
        'Çok Boyutlu İstatistikler': 'Sosyal', 'Kültür ve Spor': 'Kültür', 'Fiyat İstatistikleri': 'Ekonomi',
        'Bilim, Teknoloji ve Bilgi Toplumu': 'Bilim ve teknoloji', 'İstihdam, İşsizlik ve Ücret': 'İstihdam',
        'Uluslararası Ticaret': 'Ekonomi', 'Ulusal Hesaplar': 'Ekonomi', 'Adalet ve Seçim': 'Adalet', 'Enerji': 'Enerji',
        'Tarım': 'Tarım', 'Sağlık ve Sosyal Koruma': 'Sağlık', 'Turizm': 'Turizm', 'Gelir, Yaşam, Tüketim ve Yoksulluk': 'Sosyal'}
SINIR = 20
TOPLAM_KOD = {'_T', 'T', 'TOTAL', '_TOTAL', 'TOPLAM', 'B1GQ'}
TL_KOD = {'TTRY', 'TRY', 'TL', 'BTRY', 'MTRY'}


# Veri tarayıcısı boyut adlarını İngilizce veriyor; sık görülenler Türkçeleştirilir
CEVIRI = {
    'male': 'Erkek', 'female': 'Kadın', 'total': 'Toplam', 'unknown': 'Bilinmeyen', 'never married': 'Hiç evlenmemiş',
    'divorced': 'Boşanmış', 'widowed': 'Eşi ölmüş', 'married': 'Evli', 'urban': 'Kent', 'rural': 'Kır',
    'human development index': 'Beşeri kalkınma endeksi', 'education index': 'Eğitim endeksi', 'income index': 'Gelir endeksi',
    'life expectancy index': 'Yaşam beklentisi endeksi', 'index': 'Endeks', 'annual change (%)': 'Yıllık değişim (%)',
    'proportion of marriages between first cousins': 'Akraba evliliği oranı (%)',
    'the number of marriages between first cousins': 'Akraba evliliği sayısı', 'total number of marriages': 'Toplam evlenme sayısı',
    'average duration between last two births': 'Son iki doğum arası ortalama süre',
    '5th and above birth': '5. ve üzeri doğum', 'chain linked volume value': 'Zincirlenmiş hacim',
    'current prices': 'Cari fiyatlarla', 'value': 'Değer', 'rate': 'Oran', 'number': 'Sayı', 'percentage': 'Yüzde',
}


def cevir(s):
    s = ' '.join(str(s or '').split())
    k = s.lower()
    if k in CEVIRI:
        return CEVIRI[k]
    m = re.match(r'^(\d+)(?:st|nd|rd|th) birth\b', s, re.I)
    if m:
        return f'{m.group(1)}. doğum'
    s = re.sub(r'\bYears?\b', 'yaş', s)
    return s


def sayi(x):
    """SDMX-JSON gözlem değeri (sayı ya da '.' ondalıklı metin); boş → None"""
    if x is None or x == '':
        return None
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def toplam_mi(v):
    n = norm(v.get('name', ''))
    return v['id'].upper() in TOPLAM_KOD or n in ('toplam', 'genel toplam', 'total') or n.startswith('toplam ')


def veri_setleri(s):
    r = getir(s, PORTAL + '/api/tr/dataflows', headers={'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json'})
    if r.status_code != 200:
        raise RuntimeError(f'Veri Portalı listesi alınamadı (HTTP {r.status_code})')
    return [d for d in r.json() if not d.get('downloadable', True)]


def kimlik(df):
    """'DF_X+V1.0' → 'TR,DF_X,1.0'"""
    a, _, b = df['id'].partition('+')
    return f"TR,{a},{(df.get('version') or b.lstrip('Vv') or '1.0')}"


def indir(s, df):
    r = getir(s, TABAN + kimlik(df) + '/download/jsondata', method='POST', json=[], headers=BAS, timeout=300)
    if r.status_code != 200:
        raise RuntimeError(f'HTTP {r.status_code}: {r.text[:120]}')
    return r.json()


def coz(j):
    """SDMX-JSON → (boyutlar [{id, ad, degerler}], gözlemler [(kod_dizini, zaman, değer)])"""
    st = j['data']['structure']
    seri = st['dimensions'].get('series') or []
    obs_d = st['dimensions'].get('observation') or []
    ds = (j['data'].get('dataSets') or [{}])[0]
    boyut = [{'id': d['id'], 'ad': d.get('name', d['id']), 'degerler': d['values']} for d in seri]
    zi = next((i for i, d in enumerate(obs_d) if d['id'] == 'TIME_PERIOD'), 0)
    zaman = obs_d[zi]['values'] if obs_d else []
    out = []
    if 'series' in ds:
        for k, sv in ds['series'].items():
            idx = tuple(int(x) for x in k.split(':'))
            for ok, ov in (sv.get('observations') or {}).items():
                v = sayi(ov[0]) if ov else None
                if v is not None:
                    out.append((idx, zaman[int(ok.split(':')[zi])]['id'], v))
    else:  # düz gözlem biçimi
        boyut = [{'id': d['id'], 'ad': d.get('name', d['id']), 'degerler': d['values']} for d in obs_d if d['id'] != 'TIME_PERIOD']
        for ok, ov in (ds.get('observations') or {}).items():
            p = [int(x) for x in ok.split(':')]
            t = zaman[p[zi]]['id']
            idx = tuple(x for i, x in enumerate(p) if i != zi)
            v = sayi(ov[0]) if ov else None
            if v is not None:
                out.append((idx, t, v))
    return st.get('name', ''), boyut, out


def isle(p, df, j, tema, alt):
    baslik, boyut, obs = coz(j)
    if not obs:
        return 0, 'boş'
    gi = next((i for i, b in enumerate(boyut) if b['id'] == 'REF_AREA'), None)
    if gi is None:
        return 0, 'coğrafya yok'
    geo = boyut[gi]['degerler']
    pl_of = {}
    for k, v in enumerate(geo):
        if turkiye_mi(v.get('name', '')) or v['id'] == 'TR':
            pl_of[k] = 'TR'
        else:
            pl = il_plaka(v.get('name', ''))
            if pl:
                pl_of[k] = pl
    il_say = len({x for x in pl_of.values() if x != 'TR'})
    # ilçe: üst kodu bir il olan ve adı il adı olmayan değerler
    kod_pl = {geo[k]['id']: x for k, x in pl_of.items() if x != 'TR'}
    ilce_of = {}
    for k, v in enumerate(geo):
        if k in pl_of:
            continue
        pl = kod_pl.get(v.get('parent'))
        if pl:
            ik = ilce_bul(pl, v.get('name', ''))
            if ik:
                ilce_of[k] = ik
    if il_say < 40 and len(ilce_of) < 300:
        return 0, 'il düzeyinde değil'
    obs = [o for o in obs if o[0][gi] in pl_of or o[0][gi] in ilce_of]
    secim, ayir = {}, []
    for i, b in enumerate(boyut):
        if i == gi:
            continue
        kullan = sorted({o[0][i] for o in obs})
        if len(kullan) <= 1:
            continue
        vals = [b['degerler'][k] for k in kullan]
        bid = b['id'].upper()
        if bid == 'FREQ':
            a = [k for k in kullan if b['degerler'][k]['id'] == 'A']
            if not a:
                return 0, 'yıllık veri yok'
            secim[i] = set(a)
        elif 'DUZEY' in bid or 'KIRILIM' in bid or 'LEVEL' in bid:
            continue  # düzey bilgisi: il satırları zaten süzüldü; aynı değerin tekrarı
        elif 'YAYIM' in bid or 'REVIZ' in bid or 'BAZ_YIL' in bid:
            secim[i] = {max(kullan, key=lambda k: b['degerler'][k]['id'])}
        elif any(toplam_mi(v) for v in vals):
            secim[i] = {sorted((k for k in kullan if toplam_mi(b['degerler'][k])), key=lambda k: len(b['degerler'][k]['id']))[0]}
        elif 'UNIT' in bid or 'OLCU' in bid or 'BIRIM' in bid:
            tl = [k for k in kullan if b['degerler'][k]['id'].upper() in TL_KOD]
            secim[i] = {tl[0] if tl else kullan[0]}
        else:
            ayir.append((i, kullan))
    n_kombi = 1
    for _, k in ayir:
        n_kombi *= len(k)
    if n_kombi > SINIR:
        return 0, f'toplamı olmayan boyutlar {n_kombi} kombinasyon üretiyor'
    obs = [o for o in obs if all(o[0][i] in s for i, s in secim.items())]
    ad0 = ' '.join(str(df.get('name') or baslik).split())
    kod0 = df['id'].split('+')[0].replace('DF_', '').lower()
    n = 0
    for kombi in product(*[k for _, k in ayir]) if ayir else [()]:
        etiket = ' – '.join(cevir(boyut[i]['degerler'][k].get('name', boyut[i]['degerler'][k]['id'])) for (i, _), k in zip(ayir, kombi))
        ilv, trv, icv = defaultdict(dict), {}, defaultdict(dict)
        for idx, t, v in obs:
            if any(idx[i] != k for (i, _), k in zip(ayir, kombi)):
                continue
            m = re.match(r'^(\d{4})$', t)
            if not m:
                continue
            y = int(m.group(1))
            g = idx[gi]
            if g in pl_of:
                if pl_of[g] == 'TR':
                    trv[y] = v
                else:
                    ilv[y][pl_of[g]] = v
            elif g in ilce_of:
                icv[y][ilce_of[g]] = v
        kodek = '_'.join(boyut[i]['degerler'][k]['id'] for (i, _), k in zip(ayir, kombi))  # kod etiket dilinden bağımsız kalsın
        ad = ad0 + (f' – {etiket}' if etiket else '')
        ac = f'TÜİK, {df["id"].split("+")[0]} (Dağıtım Yönetim Sistemi).'
        g = {'kod': p.kod(kod0, kodek), 'ad': ad, 'kategori': tema, 'alttema': alt, 'kaynak': 'TÜİK', 'aciklama': ac,
             'birim': '', 'toplanabilir': False}
        if ilv and p.il_gosterge(g, ilv, trv):
            n += 1
        if icv:
            gi_ = dict(g, kod=p.kod('ilce', kod0, kodek))
            if p.ilce_gosterge(gi_, icv):
                n += 1
    return n, None


def topla(katalog, s, klasor=None):
    p = Paket('tuik_db', 'TÜİK Dağıtım Yönetim Sistemi (Veri Portalı tabloları)', 'https://databrowser2.tuik.gov.tr', 'tdb_')
    p.tur_tahmin = True   # kaynak sayı/oran bilgisi vermiyor; addan ve birimden belirlenir
    liste = veri_setleri(s)
    kapali = set(katalog.get('tuik_db_kapali') or [])  # katalogda kapatılan tablo kimlikleri (ör. DF_X)
    p.mesaj(f'Veri Portalı\'nda toplu indirmeye kapalı {len(liste)} tablo taranıyor.')
    alinan, atlanan, hata = [], [], []
    for i, df in enumerate(liste, 1):
        if df['id'].split('+')[0] in kapali:
            continue
        kat = df.get('category') or {}
        tema = TEMA.get(kat.get('name', ''), kat.get('name') or 'Genel')
        alt = (kat.get('child') or {}).get('name')
        try:
            j = indir(s, df)
            n, neden = isle(p, df, j, tema, alt)
            print(f'  [{i}/{len(liste)}] {df["id"]}: {n} gösterge' + (f' ({neden})' if neden else ''), flush=True)
            if n:
                alinan.append({'id': df['id'], 'ad': df.get('name'), 'tema': tema, 'gosterge': n})
            elif neden and neden != 'il düzeyinde değil':
                atlanan.append({'id': df['id'], 'ad': df.get('name'), 'neden': neden})
        except Ulasilamiyor as e:
            p.mesaj(str(e), True)
            break
        except Exception as e:  # noqa: BLE001
            hata.append(f'{df["id"]}: {str(e)[:100]}')
            print(f'  [{i}/{len(liste)}] {df["id"]}: hata {str(e)[:100]}', flush=True)
        time.sleep(0.5)
    p.mesaj(f'{len(alinan)} tablodan gösterge alındı; {len(atlanan)} tablo atlandı; {len(hata)} tablo indirilemedi.', hata=len(hata) > 20)
    for h in hata[:10]:
        p.mesaj(h)
    p.ek('tarama', {'alinan': alinan, 'atlanan': atlanan, 'hata': hata})
    return p.yaz(klasor) if klasor else p.yaz()
