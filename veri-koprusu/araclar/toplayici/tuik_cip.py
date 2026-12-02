# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TÜİK Coğrafi İstatistik Portalı (CİP) — il ve ilçe düzeyinde göstergeler.

Uç noktalar:
  /assets/sideMenu.json                       gösterge listesi (gostergeNo, gostergeAdi, duzeyler, kaynak, period)
  /Home/GetMapData?kaynak=..&duzey=3|4&gostergeNo=..&kayitSayisi=30&period=yillik
        → {tarihler: ["2025", ...], veriler: [{duzeyKodu, veri: [...]}]}   (duzey 3: duzeyKodu = plaka)
  /assets/geometri/nuts3.json, nuts4.json     il ve ilçe kodları (nuts4: TÜİK ilçe kodu, ad, İBBS-2 bölgesi)

TÜİK ilçe kodu site ilçe koduna şöyle eşlenir: ilçenin İBBS-2 bölgesindeki illerde aynı adlı ilçe aranır;
"MERKEZ" ya da birden çok aday varsa ilçe sınırının merkez noktasına en yakın aday seçilir.
"""
import math

from ortak import Paket, Ulasilamiyor, getir, ilce_bul, ilceler, norm, sayi

TABAN = 'https://cip.tuik.gov.tr'
# gösterge numarasının ön ekine göre tema
TEMA_ON = {'ADNKS': 'Nüfus', 'DGM': 'Nüfus', 'OLM': 'Nüfus', 'EVL': 'Nüfus', 'BSM': 'Nüfus', 'DMG': 'Nüfus', 'NFS': 'Nüfus',
           'ULE': 'Eğitim', 'EGT': 'Eğitim', 'SNM': 'Kültür', 'SGL': 'Sağlık', 'ISGD': 'İstihdam', 'ISKYT': 'Ekonomi',
           'UHS': 'Ekonomi', 'INS': 'Konut', 'ENR': 'Enerji', 'CVRBA': 'Çevre', 'CVRAS': 'Çevre', 'CVRBS': 'Çevre',
           'BTUR': 'Tarım', 'HYV': 'Tarım', 'TRM': 'Tarım', 'ULS': 'Ulaşım', 'KAZA': 'Ulaşım'}


def tema_bul(no, ayar):
    return ayar.get(no) or TEMA_ON.get(str(no).split('-')[0].upper(), 'Genel')


def gostergeler(menu):
    out = []

    def gez(x):
        if isinstance(x, list):
            for y in x:
                gez(y)
        elif isinstance(x, dict):
            if x.get('gostergeNo'):
                out.append(x)
            for v in x.values():
                if isinstance(v, (list, dict)):
                    gez(v)
    gez(menu)
    tek = {}
    for g in out:
        tek.setdefault(g['gostergeNo'], g)
    return list(tek.values())


def merkez(geom):
    xs = ys = n = 0
    polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
    for pl in polys:
        for x, y in pl[0]:
            xs += x
            ys += y
            n += 1
    return (xs / n, ys / n) if n else None


def ilce_eslemesi(nuts3, nuts4):
    """TÜİK ilçe kodu → site ilçe kodu"""
    bolge_il = {}
    for f in nuts3['features']:
        p = f['properties']
        bolge_il.setdefault(p['bolgeKodu'], []).append(int(p['duzeyKodu']))
    hepsi, by_il = ilceler()
    es, sorun = {}, []
    for f in nuts4['features']:
        p = f['properties']
        illr = bolge_il.get(p['bolgeKodu'], [])
        c = merkez(f['geometry'])
        adaylar = []
        for pl in illr:
            k = ilce_bul(pl, p.get('ad') or p.get('name'))
            if k:
                adaylar.append(k)
        if not adaylar:  # ad tutmadıysa bölgedeki en yakın ilçe
            adaylar = [x['kod'] for pl in illr for x in by_il.get(pl, [])]
            sorun.append(p.get('ad'))
        if len(adaylar) > 1 and c:
            nk = {x['kod']: x['nokta'] for x in hepsi}
            adaylar.sort(key=lambda k: math.dist(c, nk[k]) if nk.get(k) else 1e9)
        if adaylar:
            es[int(p['duzeyKodu'])] = adaylar[0]
    return es, sorun


def veri(oturum, g, duzey):
    url = f'{TABAN}/Home/GetMapData'
    r = getir(oturum, url, params={'kaynak': g.get('kaynak', 'medas'), 'duzey': duzey, 'gostergeNo': g['gostergeNo'],
                                   'kayitSayisi': 30, 'period': g.get('period', 'yillik')})
    if r.status_code != 200:
        raise Exception(f'HTTP {r.status_code}')
    return r.json()


def donem_carpanlari(il_yil):
    """Hayvan sayıları gibi stok göstergelerinde TÜİK bazı yıllar için iki dönem (Haziran ve Aralık) yayımlar;
    CİP/MEDAS'ın yıllık değeri bu yıllarda iki dönemin TOPLAMI olur (2014–2025 sığır, 2014–2018 kanatlılar…).
    Türkiye toplamı bir yılda ~2 katına çıkıp sonra ~yarıya inerse aradaki yıllar ikiye bölünür.
    {yıl: {il: değer}} -> {yıl: çarpan}; sıçrama yoksa hepsi 1."""
    top = {y: sum(v for v in kv.values() if v) for y, kv in il_yil.items()}
    ys = sorted(y for y in top if top[y])
    f, out = 1.0, {}
    for i, y in enumerate(ys):
        if i:
            r = top[y] / top[ys[i - 1]]
            if f == 1.0 and 1.75 <= r <= 2.3:
                f = 0.5
            elif f == 0.5 and 0.43 <= r <= 0.57:
                f = 1.0
        out[y] = f
    return out


def donem_duzelt(seri, carpan):
    """{yıl: {birim: değer}} serisine yıl çarpanlarını uygular."""
    return {y: ({k: (v * carpan.get(y, 1.0) if v is not None else v) for k, v in kv.items()} if carpan.get(y, 1.0) != 1.0 else kv) for y, kv in seri.items()}


def coz_donem(j):
    """period=donemlik yanıtı -> {yil: {duzeyKodu: değer}}. Tarihler "2025/0" (Aralık, yıl sonu; tek dönemli yıllarda
    yıllık değer) ve "2025/1" (Haziran) biçimindedir. Her yıl için yıl sonu alınır; yıl sonu henüz yayımlanmamışsa
    (içinde bulunulan yıl) Haziran değeri kullanılır."""
    tar = j.get('tarihler') or []
    out, haz = {}, {}
    for rec in j.get('veriler') or []:
        for t, v in zip(tar, rec.get('veri') or []):
            m = str(t).split('/')
            if len(m) != 2 or not m[0].isdigit():
                continue
            x = sayi(v)
            if x is None:
                continue
            hedef = out if m[1] == '0' else haz
            hedef.setdefault(int(m[0]), {})[int(rec['duzeyKodu'])] = x
    for y, kv in haz.items():
        if y not in out:
            out[y] = kv
    return out


def stok_veri(oturum, g, duzey):
    """Stok göstergesi (hayvan sayısı): dönemlik veri; alınamazsa yıllık veri iki dönem toplamı düzeltmesiyle."""
    try:
        d = veri_donem(oturum, g['gostergeNo'], duzey, g.get('kaynak', 'medas'))
        if d:
            return d
    except Ulasilamiyor:
        raise
    except Exception:  # noqa: BLE001
        pass
    d = coz(veri(oturum, g, duzey))
    return donem_duzelt(d, donem_carpanlari({y: {k: v for k, v in kv.items() if 1 <= k <= 81} for y, kv in d.items()}) if duzey == 3 else {})


def veri_donem(oturum, no, duzey, kaynak='medas'):
    """Dönemlik (Haziran/Aralık) veri: hayvan sayıları gibi stok göstergeleri için."""
    return coz_donem(veri(oturum, {'gostergeNo': no, 'kaynak': kaynak, 'period': 'donemlik'}, duzey))


def coz(j):
    """{yil: {duzeyKodu: değer}}"""
    tar = j.get('tarihler') or []
    out = {}
    for rec in j.get('veriler') or []:
        for t, v in zip(tar, rec.get('veri') or []):
            if not str(t)[:4].isdigit() or len(str(t)) != 4:
                continue
            x = sayi(v)
            if x is not None:
                out.setdefault(int(t), {})[int(rec['duzeyKodu'])] = x
    return out


BIRIM_RE = r'^(%|‰|\$|tl|bin tl|milyon tl|kwh|mwh|dekar|hektar|adet|kişi|yıl|gün|metrekare|m2|m²|m³|ton|km|.*/.*)$'


def birim_ad(ad):
    """CİP adındaki son parantez bazen birim ("kWh"), bazen kırılımdır ("ilk satış", "Tarım, Ormancılık…").
    Birimse ayrılır; kırılımsa "Ad – kırılım" yapılır. "Girişim Sayıları->A." gibi kodlar atılır."""
    import re
    ad = re.sub(r'\s+', ' ', str(ad).replace('\xa0', ' ')).strip()
    m = re.search(r'\(([^)]+)\)\s*$', ad)
    if not m:
        return ad, ''
    gov, ic = ad[:m.start()].strip(), m.group(1).strip()
    gov = re.sub(r'\s*->\s*[A-Z]\.?$', '', gov)
    if re.match(BIRIM_RE, ic.lower()):
        return gov, ic
    if ic.lower() in ('yıllık', 'yillik'):
        return gov, ''
    ic = ic[0].upper() + ic[1:].lower() if ic.istitle() and len(ic.split()) > 1 else ic
    return f'{gov} – {ic}', ''


def topla(katalog, oturum, klasor=None):
    p = Paket('tuik_cip', 'TÜİK Coğrafi İstatistik Portalı', TABAN, 'cip_')
    p.tur_tahmin = True   # kaynak sayı/oran bilgisi vermiyor; addan ve birimden belirlenir
    ayar = katalog.get('tuik_cip', {})
    try:
        menu = getir(oturum, TABAN + '/assets/sideMenu.json').json()
    except Exception as e:  # noqa: BLE001
        p.mesaj(f'Gösterge listesi alınamadı: {e}', True)
        return p.yaz(klasor) if klasor else p.yaz()
    gl = [g for g in gostergeler(menu) if g.get('period', 'yillik') == 'yillik' and g['gostergeNo'] not in set(ayar.get('haric', []))]
    es = None
    if any(4 in (g.get('duzeyler') or []) for g in gl):
        try:
            n3 = getir(oturum, TABAN + '/assets/geometri/nuts3.json').json()
            n4 = getir(oturum, TABAN + '/assets/geometri/nuts4.json').json()
            es, sorun = ilce_eslemesi(n3, n4)
            if sorun:
                p.mesaj(f'{len(sorun)} ilçe adı eşleşmedi, konuma göre eşlendi: {", ".join(sorted(set(sorun))[:12])}')
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'İlçe kodları alınamadı, ilçe düzeyi atlandı: {e}', True)
    tema = ayar.get('tema', {})
    for g in gl:
        ad, birim = birim_ad(g.get('gostergeAdi', g['gostergeNo']))
        kat = tema_bul(g['gostergeNo'], tema)
        dz = g.get('duzeyler') or []
        try:
            if 3 in dz:
                hyv = g['gostergeNo'].startswith('HYV')
                d = stok_veri(oturum, g, 3) if hyv else coz(veri(oturum, g, 3))
                il_yil = {y: {k: v for k, v in kv.items() if 1 <= k <= 81} for y, kv in d.items()}
                ek = ' Hayvan sayıları yıl sonu (Aralık) değeridir; içinde bulunulan yılın değeri Haziran dönemidir.' if hyv else ''
                gg = {'kod': p.kod(g['gostergeNo']), 'ad': ad, 'kategori': kat, 'birim': birim, 'kaynak': 'TÜİK CİP',
                      'aciklama': f'TÜİK Coğrafi İstatistik Portalı, {g["gostergeNo"]}.' + ek}
                p.il_gosterge(gg, il_yil)
            if 4 in dz and es:
                d = coz(veri(oturum, g, 4))
                d = stok_veri(oturum, g, 4) if g['gostergeNo'].startswith('HYV') else d
                ilce_yil = {y: {es[k]: v for k, v in kv.items() if k in es} for y, kv in d.items()}
                gg = {'kod': p.kod('ilce', g['gostergeNo']), 'ad': ad, 'kategori': kat, 'birim': birim, 'kaynak': 'TÜİK CİP',
                      'aciklama': f'TÜİK Coğrafi İstatistik Portalı, {g["gostergeNo"]} (ilçe).'}
                p.ilce_gosterge(gg, ilce_yil)
            print(f'  {g["gostergeNo"]}: tamam', flush=True)
        except Ulasilamiyor as e:
            p.mesaj(str(e), True)
            break
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{ad}: {e}', True)
    return p.yaz(klasor) if klasor else p.yaz()
