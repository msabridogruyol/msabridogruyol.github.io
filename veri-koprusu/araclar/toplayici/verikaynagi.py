"""Veri Kaynağı (verikaynagi.com, İzlemedeyiz Derneği) grafik verileri.

Lisans: site içerikleri CC BY-NC (Sıkça Sorulan Sorular sayfası). Ticari olmayan kullanımda
Veri Kaynağı'na atıfla yeniden yayımlanabilir. Veri Köprüsü ticari değildir; her tabloda
Veri Kaynağı ve verinin asıl kaynağı gösterilir.

Yalnızca asıl kaynağı resmî ya da uluslararası kamu kurumu olan grafikler alınır. Haber
siteleri, anket şirketleri ve özel kuruluşlardan derlenen grafikler alınmaz: onların
içeriğini Veri Kaynağı lisanslayamaz. Seçim ve siyasi içerikler alınmaz (Seçim teması YSK'dan
doğrudan beslenir). Veri Köprüsü'nün başka toplayıcılarla zaten aldığı araştırmalar atlanır.

Çıktı: ek dosya verikaynagi_grafikler.json (Araştırmalar sayfası okur).
"""
import ast
import json
import re
import time

from ortak import Paket, getir

KOK = 'https://www.verikaynagi.com'
API = KOK + '/wp-json/wp/v2/data_graphs'

RESMI = re.compile(
    r'T[ÜU][İI]K|TCMB|Merkez Bankas|SGK|Sosyal G[üu]venlik|[İI][ŞS]KUR|Bakanl[ıi][ğg]|Genel M[üu]d[üu]rl[üu][ğg]|Ba[şs]kanl[ıi][ğg]|'
    r'AFAD|T[ÜU]B[İI]TAK|Y[ÖO]K\b|Y[üu]ksek[öo][ğg]retim|BDDK|SPK|EPDK|BTK|Hazine|Emniyet|Jandarma|Adalet|Say[ıi][şs]tay|'
    r'Karayollar|DHM[İI]|TEİA[ŞS]|Borsa [İI]stanbul|Belediye|[İI]BB|Eurostat|OECD|D[üu]nya Bankas|World Bank|IMF|'
    r'Birle[şs]mi[şs] Milletler|United Nations|UNICEF|UNHCR|D[üu]nya Sa[ğg]l[ıi]k|World Health|Avrupa Komisyonu|European Commission|European Court|'
    r'Resm[iî] Gazete|Cumhurba[şs]kanl[ıi][ğg]|Strateji ve B[üu]t[çc]e|TBMM', re.I)
OZEL = re.compile(r'ENAG|Ipsos|IPSOS|Forbes|Trading Economics|Gemius|Euronews|H[üu]rriyet|Anadolu Ajans|Gazeteci|Konda|KONDA|'
                  r'MetroPOLL|ORC|Areda|Optimar|Sonar|Ticaret Odas|Sanayi Odas|T[ÜU]S[İI]AD|T[ÜU]RK-[İI][ŞS]|D[İI]SK|Wikipedia|'
                  r'Do[ğg]ruluk Pay|Dr Data|FEDIAF|Fortune|Gallup|Statista|McDonald|Economist|Reuters|Bloomberg|Politik Yol|[İI]S[İI]G|'
                  r'[İI][şs] Cinayet|Politico|BBC|CNN|Kadir Has|Aydin, M|[A-ZÇĞİÖŞÜ]\. [A-ZÇĞİÖŞÜ][a-zçğıöşü]+, [A-ZÇĞİÖŞÜ]\.', re.I)
SIYASI = re.compile(r'se[çc]im|se[çc]men|milletvekil|parti|oy oran|cumhurba[şs]kan|referandum|halkoylamas|anket|genel ba[şs]kan|lider|hakaret', re.I)
# Veri Köprüsü'nün zaten aldığı kaynaklar (araştırma bültenleri ve YSK)
BIZDE = re.compile(r'\bYSK\b|Y[üu]ksek Se[çc]im|Ya[şs]am Memnuniyeti|[ÇC]ocuk Ara[şs]t[ıi]rmas|Sa[ğg]l[ıi]k Ara[şs]t[ıi]rmas|'
                   r'Aile Yap[ıi]s[ıi]|Zaman Kullan[ıi]m|Gen[çc]lik|Su[çc] Ma[ğg]duriyeti|Kad[ıi]na Y[öo]nelik|Bili[şs]im Teknolojileri Kullan[ıi]m|'
                   r'Spor|Ya[şs]am Kalitesi|Hizmetlere Eri[şs]im|[İI]statistiklerle Ya[şs]l[ıi]lar|D[üu]nya Mutluluk', re.I)


def temiz(s):
    import html
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', str(s or '')))).strip()


def sayi(v):
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, dict):
        return sayi(v.get('y'))
    if isinstance(v, (list, tuple)) and v:
        return sayi(v[-1])
    try:
        return float(str(v).replace('.', '').replace(',', '.')) if re.fullmatch(r'-?[\d.]+,\d+', str(v).strip()) else float(v)
    except (TypeError, ValueError):
        return None


def csv_seri(cfg):
    """Highcharts Editor 'settings.dataProvider.csv' alanından seri yapısı kurar."""
    st = cfg.get('settings') if isinstance(cfg, dict) else None
    if isinstance(st, str):
        try:
            st = ast.literal_eval(st)
        except (ValueError, SyntaxError):
            try:
                st = json.loads(st)
            except ValueError:
                return None
    csv_ = ((st or {}).get('dataProvider') or {}).get('csv') if isinstance(st, dict) else None
    if not csv_:
        return None
    import csv as _csv
    import io
    satir = list(_csv.reader(io.StringIO(csv_), delimiter=';' if csv_.count(';') >= csv_.count(',') else ','))
    if len(satir) < 2 or len(satir[0]) < 2:
        return None
    bas = [temiz(x) for x in satir[0]]
    seriler = [{'name': bas[j], 'data': []} for j in range(1, len(bas))]
    for r in satir[1:]:
        if not r:
            continue
        for j in range(1, min(len(r), len(bas))):
            seriler[j - 1]['data'].append({'name': temiz(r[0]), 'y': sayi(r[j])})
    return {'series': seriler}


def grafik_tablo(cfg, baslik):
    """Highcharts yapılandırmasından Araştırmalar tablo biçimini üretir."""
    if isinstance(cfg, dict) and not any(isinstance(sr, dict) and sr.get('data') for sr in ((cfg.get('options') or cfg).get('series') or [])):
        cfg = csv_seri(cfg) or cfg
    if isinstance(cfg, list):
        cfg = cfg[0] if cfg and isinstance(cfg[0], dict) else {}
    if isinstance(cfg.get('options'), dict):   # Highcharts Editor dışa aktarımı
        cfg = cfg['options']
    seriler = cfg.get('series') or []
    xa = cfg.get('xAxis') or {}
    if isinstance(xa, list):
        xa = xa[0] if xa else {}
    kat = [temiz(c) for c in (xa.get('categories') or [])]
    rows = []   # (seri, [(x, y)])
    for sr in seriler:
        if not isinstance(sr, dict):
            continue
        ad = temiz(sr.get('name')) or 'Değer'
        nok = []
        for i, d in enumerate(sr.get('data') or []):
            if isinstance(d, dict):
                x = temiz(d.get('name')) or (kat[i] if i < len(kat) else str(d.get('x', i)))
            elif isinstance(d, (list, tuple)) and len(d) >= 2:
                if isinstance(d[0], (int, float)) and kat and 0 <= d[0] < len(kat) and float(d[0]).is_integer():
                    x = kat[int(d[0])]
                elif isinstance(d[0], float) and d[0].is_integer():
                    x = str(int(d[0]))
                else:
                    x = temiz(d[0])
            else:
                x = kat[i] if i < len(kat) else str(i)
            y = sayi(d)
            if y is not None and x:
                nok.append((x, round(y, 4)))
        if nok:
            rows.append((ad, nok))
    if not rows:
        return None
    xs = []
    for _, nok in rows:
        for x, _ in nok:
            if x not in xs:
                xs.append(x)
    yil_mi = all(re.fullmatch(r'(19|20)\d\d', x) for x in xs) and len(xs) >= 2
    if yil_mi:
        yillar = sorted(int(x) for x in xs)
        sat = [{'grup': '', 'ad': ad, 'v': {f'|{x}': y for x, y in sorted(nok, key=lambda t: int(t[0]))}} for ad, nok in rows]
        return {'baslik': baslik, 'gruplar': [''], 'yillar': yillar, 'satirlar': sat[:12]}
    # kesit: satırlar x kategorileri, sütunlar seriler
    my = re.search(r'\((?:[^)]*?)((?:19|20)\d\d)\)|((?:19|20)\d\d)\s*$', baslik)
    y0 = int(next(g for g in my.groups() if g)) if my else 0
    adlar = [ad for ad, _ in rows][:8]
    sat = []
    for x in xs[-60:]:
        v = {}
        for ad, nok in rows[:8]:
            for xx, y in nok:
                if xx == x:
                    v[f'{ad}|{y0}'] = y
        if v:
            sat.append({'grup': '', 'ad': x, 'v': v})
    return {'baslik': baslik, 'gruplar': adlar, 'yillar': [y0], 'satirlar': sat}


def topla(katalog, s, klasor=None):
    p = Paket('verikaynagi', 'Veri Kaynağı (İzlemedeyiz) grafik verileri', KOK, 'vk_')
    p.yalniz_ek = True
    liste, sayfa = [], 1
    while sayfa <= 40:
        r = getir(s, f'{API}?per_page=100&page={sayfa}&_fields=id,slug,title,date,modified,konular,graphs,references', timeout=90, deneme=3)
        if r.status_code == 400:
            break
        r.raise_for_status()
        d = r.json()
        if not d:
            break
        liste += d
        if len(d) < 100:
            break
        sayfa += 1
        time.sleep(0.5)
    p.mesaj(f'{len(liste)} grafik listelendi.')
    konular, atla = {}, {'ozel': 0, 'siyasi': 0, 'bizde': 0, 'okunamadi': 0, 'kaynaksiz': 0}
    tani = {'json_degil': 0, 'http': 0, 'bicim': 0}
    for g in liste:
        baslik = temiz((g.get('title') or {}).get('rendered'))
        refs = [r for r in (g.get('references') or []) if isinstance(r, dict)]
        radlar = ' | '.join(temiz(r.get('reference_name')) for r in refs)
        if not refs or not radlar:
            atla['kaynaksiz'] += 1
            continue
        if SIYASI.search(baslik) or SIYASI.search(radlar):
            atla['siyasi'] += 1
            continue
        if OZEL.search(radlar) or not all(RESMI.search(temiz(r.get('reference_name')) + ' ' + str(r.get('reference_url') or '')) for r in refs):
            atla['ozel'] += 1
            continue
        if BIZDE.search(radlar) or BIZDE.search(baslik):
            atla['bizde'] += 1
            continue
        gr = g.get('graphs')
        if isinstance(gr, str):
            try:
                gr = ast.literal_eval(gr)
            except (ValueError, SyntaxError):
                gr = []
        tablolar = []
        for x in gr or []:
            u = (x or {}).get('graph') if isinstance(x, dict) else None
            if not u or not str(u).lower().endswith('.json'):
                tani['json_degil'] += 1
                continue
            try:
                import unicodedata
                from urllib.parse import quote
                r = getir(s, quote(unicodedata.normalize('NFD', u), safe=':/%'), timeout=60, deneme=2)
                if r.status_code == 404:   # bazı dosyalar NFC adla yüklenmiş
                    r = getir(s, quote(unicodedata.normalize('NFC', u), safe=':/%'), timeout=60, deneme=2)
                if r.status_code != 200:
                    tani['http'] += 1
                    continue
                cfg = r.json()
                t = grafik_tablo(cfg, baslik)
                if not t:
                    tani['bicim'] += 1
            except Exception:  # noqa: BLE001
                tani['bicim'] += 1
                t = None
            if t:
                t['url'] = f'{KOK}/grafik/{g.get("slug")}/'
                t['kaynak_ad'] = radlar
                t['kaynak_url'] = str(refs[0].get('reference_url') or '')
                tablolar.append(t)
            time.sleep(0.2)
        if not tablolar:
            atla['okunamadi'] += 1
            continue
        kn = [temiz((k or {}).get('title', {}).get('rendered') if isinstance((k or {}).get('title'), dict) else (k or {}).get('title'))
              for k in (g.get('konular') or []) if isinstance(k, dict)]
        kn = [k for k in kn if k] or ['Genel']
        konular.setdefault(kn[0], []).extend(tablolar)
    sonuc = []
    for k, tl in sorted(konular.items()):
        tl.sort(key=lambda t: t['baslik'])
        sonuc.append({'id': 'vk-' + re.sub(r'[^a-z0-9]+', '-', k.lower()), 'ad': f'Veri Kaynağı: {k}', 'baslik': k,
                      'kategori': 'Veri Kaynağı derlemeleri', 'donem': '', 'tarih': '', 'kurum': 'Veri Kaynağı (İzlemedeyiz Derneği)',
                      'duzey': 'Türkiye geneli', 'bulten': KOK + '/', 'bag_ad': 'verikaynagi.com', 'lisans': 'CC BY-NC',
                      'not': 'Grafikler Veri Kaynağı\'nın resmî kurumlardan derlediği verilerdir; her tablonun asıl kaynağı altında yazılıdır.',
                      'tablolar': tl[:40]})
    p.mesaj(f'{sum(len(x["tablolar"]) for x in sonuc)} tablo, {len(sonuc)} konu alındı. Atlanan: ' +
            ', '.join(f'{k} {v}' for k, v in atla.items()) + '. Okunamayan grafik dosyaları: ' + ', '.join(f'{k} {v}' for k, v in tani.items()) + '.')
    if not sonuc:
        raise RuntimeError('Veri Kaynağı grafiklerinden hiçbiri okunamadı.')
    p.ek('grafikler', sonuc)
    return p.yaz(klasor) if klasor else p.yaz()


if __name__ == '__main__':
    import sys
    from ortak import oturum
    print(json.dumps(topla(None, oturum(), sys.argv[1] if len(sys.argv) > 1 else None), ensure_ascii=False)[:500])
