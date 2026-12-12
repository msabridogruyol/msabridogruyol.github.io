# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Geçici kaynak incelemesi: okunamayan kaynakların ham yapısını çıkarır (veri işlemez, ana dala yazmaz).
Kullanım: python3 inceleme.py <çıktı_klasörü> [btk hava yok muhasebat akraba]"""
import csv
import io
import json
import os
import re
import socket
import sys
import time
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import excel_sayfalar, getir, hucre_metin, oturum  # noqa: E402

CIKTI = sys.argv[1]
os.makedirs(CIKTI, exist_ok=True)


def yaz(ad, metin):
    open(os.path.join(CIKTI, ad), 'w', encoding='utf-8').write(metin)


def btk(s):
    import btk as B
    r = getir(s, B.SAYFA, timeout=60)
    bl = B.bultenler(r.text)
    out = [f'bülten: {x}' for x in bl]
    for son, ilk, u in bl[:2]:
        f = getir(s, u, timeout=180)
        m = B.pdf_metin(f.content)
        sayfalar = m.split('\f')
        out.append(f'\n==== {ilk}-{son} {u} sayfa={len(sayfalar)}')
        # il sayfalarından ilk ikisi ve Türkiye sayfası
        n = 0
        for sf in sayfalar:
            sat = [x for x in sf.splitlines() if x.strip()]
            if not sat:
                continue
            if n < 3 or re.search(r'türkiye|turkiye', sat[0], re.I):
                out.append('---- SAYFA ----\n' + '\n'.join(sat[:80]))
                n += 1
            if n >= 4:
                break
        d = B.oku(m)
        out.append(f'oku(): {len(d)} il; ilk ilin kodları: ' + json.dumps({k: v for k, v in list(d.items())[:1]}, ensure_ascii=False)[:800])
    yaz('btk.txt', '\n'.join(out))


def hava(s):
    out = []
    hedefler = ['https://sim.csb.gov.tr/STN/STN_Report/StationDataDownloadNew', 'http://sim.csb.gov.tr/', 'https://havaizleme.gov.tr/',
                'https://www.havaizleme.gov.tr/', 'https://api.openaq.org/v3/locations?countries_id=158&limit=5',
                'https://eeadmz1-downloads-api-appservice.azurewebsites.net/swagger/index.html',
                'https://discomap.eea.europa.eu/map/fme/AirQualityExport.htm']
    for u in hedefler:
        h = re.sub(r'^https?://([^/]+).*', r'\1', u)
        try:
            ip = socket.gethostbyname(h)
        except Exception as e:  # noqa: BLE001
            out.append(f'{u}: DNS yok ({e})')
            continue
        t = time.time()
        try:
            r = s.get(u, timeout=25)
            out.append(f'{u}: {ip} HTTP {r.status_code} {time.time() - t:.1f}s {r.headers.get("content-type")} {r.text[:300]!r}')
        except Exception as e:  # noqa: BLE001
            out.append(f'{u}: {ip} HATA {time.time() - t:.1f}s {str(e)[:200]}')
    # EEA indirme servisi: Türkiye için istasyon dosya listesi
    try:
        r = s.post('https://eeadmz1-downloads-api-appservice.azurewebsites.net/ParquetFile/urls',
                   json={'countries': ['TR'], 'cities': [], 'pollutants': ['PM10'], 'dataset': 2, 'source': 'Api',
                         'dateTimeStart': '2023-01-01T00:00:00Z', 'dateTimeEnd': '2023-12-31T23:59:59Z', 'aggregationType': 'day'}, timeout=60)
        out.append(f'EEA ParquetFile/urls TR: HTTP {r.status_code} {r.text[:1500]!r}')
    except Exception as e:  # noqa: BLE001
        out.append(f'EEA: HATA {str(e)[:200]}')
    yaz('hava.txt', '\n'.join(out))


def yok(s):
    from playwright.sync_api import sync_playwright

    import yok as Y
    from yok_arayuz import Yok
    out = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        sf = b.new_page(locale='tr-TR')
        y = Yok(sf)
        y.ac()
        menu = y.yillar()
        out.append('menü: ' + ', '.join(menu))
        for ogr in [m for m in menu if m[:4] in ('2014', '2015', '2016', '2017')]:
            try:
                y.yil_ac(ogr)
                y.sekme('ÖĞRENCİ SAYILARI')
                tl = y.tablolar()
                out.append(f'\n==== {ogr}: tablolar: ' + ' | '.join(x['ad'] for x in tl))
                ad = Y.TABLOLAR['ogrenci'][1]
                sat = [x for x in tl if Y.norm(x['ad']) == Y.norm(ad)]
                if not sat:
                    continue
                icerik, _ = y.indir(sat[0]['id'])
                open(os.path.join(CIKTI, f'yok_{ogr[:4]}.xls'), 'wb').write(icerik)
                sh = Y._sayfa(icerik)
                out.append(f'boyut {sh.nrows}x{sh.ncols}')
                for r in range(min(12, sh.nrows)):
                    out.append(f'{r}: ' + ' | '.join(str(sh.cell_value(r, c)).strip()[:22] for c in range(min(sh.ncols, 40))))
                for r in range(sh.nrows):
                    if re.search(r'türkiye|toplam', str(sh.cell_value(r, 0)) + str(sh.cell_value(r, 1)), re.I):
                        out.append(f'TOPLAM satırı {r}: ' + ' | '.join(str(sh.cell_value(r, c)).strip()[:12] for c in range(min(sh.ncols, 40))))
                        break
            except Exception:  # noqa: BLE001
                out.append(f'{ogr}: ' + traceback.format_exc()[-600:])
        b.close()
    yaz('yok.txt', '\n'.join(out))


def muhasebat(s):
    import muhasebat as M
    out = []
    d = M.yil_dosyalari(s)
    out.append(json.dumps(d, ensure_ascii=False))
    for y in (2012, 2013, 2014, 2015):
        if y not in d:
            continue
        c = getir(s, d[y], timeout=120).content
        open(os.path.join(CIKTI, f'muhasebat_{y}.' + d[y].rsplit('.', 1)[-1]), 'wb').write(c)
        sf = excel_sayfalar(c)
        out.append(f'\n==== {y} {d[y]} sayfalar: ' + ', '.join(n for n, _ in sf))
        rows = sf[0][1]
        for i, r in enumerate(rows[:22]):
            out.append(f'{i}: ' + ' | '.join(hucre_metin(x)[:20] for x in r[:12]))
    yaz('muhasebat.txt', '\n'.join(out))


def akraba(s):
    out = []
    from tuik_sdmx import TABAN, veri_setleri
    liste = veri_setleri(s)
    ids = [df for df in liste if 'AKRABA' in df['id'] or re.search(r'akraba', str(df.get('name')), re.I)]
    out.append(json.dumps(ids, ensure_ascii=False)[:2000])
    for df in ids[:3]:
        u = f'{TABAN}/api/tr/dataflows/{df["id"].replace("+", "%2B")}/file/csv'
        m = getir(s, u, timeout=180).content.decode('utf-8-sig', errors='replace')
        rd = list(csv.reader(io.StringIO(m), delimiter=';'))
        out.append(f'\n==== {df["id"]} satır={len(rd)}\nbaşlık: {rd[0]}')
        for j, h in enumerate(rd[0]):
            vals = sorted({x[j] for x in rd[1:] if len(x) > j})
            out.append(f'  {h}: {len(vals)} değer: {vals[:20]}')
        out.append('örnek: ' + json.dumps(rd[1:6], ensure_ascii=False))
    yaz('akraba.txt', '\n'.join(out))


if __name__ == '__main__':
    s = oturum()
    for k in (sys.argv[2:] or ['btk', 'hava', 'yok', 'muhasebat', 'akraba']):
        try:
            globals()[k](s)
            print(k, 'tamam', flush=True)
        except Exception:  # noqa: BLE001
            yaz(k + '_hata.txt', traceback.format_exc())
            print(k, 'HATA', flush=True)
