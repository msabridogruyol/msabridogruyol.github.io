#!/usr/bin/env python3
# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""SGK Veri Uygulaması çıktısını Veri Köprüsü yönetici Excel biçimine çevirir.

Girdi: tarayıcıda SGK veri uygulamasından toplanan ham tablo dosyası (sgk_ham.json)
  {"batches": [{"cat": "...", "ids": [...]}, ...],
   "tablolar": {"sgk|<batch>|<yil>": {"h": [başlıklar], "r": [[il, gösterge, birim, değerler...], ...]}}}

Çıktı:
  - sgk_uzun.csv      : il, gösterge, dönem, değer (ham, tüm aylar ve yıllar)
  - sgk_vk.xlsx       : Göstergeler sayfası + gösterge başına il × yıl sayfası
  - --mevcut verilirse: yönetici panelinden indirilen mevcut Excel'e SGK göstergeleri eklenir
                        (aynı kodlu gösterge varsa değiştirilir), sonuç --cikti dosyasına yazılır.

Yıllık değer kuralı (varsayım, raporda da yazılır):
  - Stok göstergeler (sigortalı, işyeri, aylık alan): yıllık sütun varsa o; yalnızca aylar varsa Aralık değeri.
  - Akım göstergeler (Sağlık, SGK Mali Bünye): yıllık sütun varsa o; yalnızca aylar varsa 12 ayın toplamı.
  - 12 ayı tamamlanmamış yıl (ör. 2026) varsayılan olarak alınmaz (--eksik-yil ile alınır).

Kullanım:
  python3 sgk_donustur.py sgk_ham.json [--mevcut mevcut.xlsx] [--cikti yeni.xlsx] [--eksik-yil]
"""
import argparse, csv, json, os, re, sys, unicodedata
from collections import defaultdict

BURADA = os.path.dirname(os.path.abspath(__file__))
ILLER = os.path.join(BURADA, '..', 'assets', 'tr-iller.json')

TEMA = {'Aktif Sigortalılar': 'İstihdam', 'İşyeri': 'İstihdam', 'Pasif Sigortalılar': 'Sosyal güvenlik',
        'Sağlık': 'Sağlık', 'SGK Mali Bünye': 'Sosyal güvenlik'}
AKIM = {'Sağlık', 'SGK Mali Bünye'}
KAYNAK = 'SGK Veri Uygulaması (veri.sgk.gov.tr)'
TR = str.maketrans('çğıöşüÇĞİÖŞÜâîû', 'cgiosuCGIOSUaiu')


def norm(s):
    s = str(s).strip().translate(TR).lower()
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def sayi(x):
    if x is None:
        return None
    s = str(x).strip().replace('\xa0', '').replace(' ', '')
    if s in ('', '-', '—'):
        return None
    if ',' in s:
        s = s.replace('.', '').replace(',', '.')
    elif re.fullmatch(r'-?\d{1,3}(\.\d{3})+', s):
        s = s.replace('.', '')
    try:
        return float(s)
    except ValueError:
        return None


KISALT = [('4a 4b 4c', 'tum'), ('surekli is goremezlik olum geliri alanlar', 'sig_olum_gelir'),
          ('surekli is goremezlik geliri alanlar', 'sig_gelir'), ('toplam aylik ve gelir alanlar', 'aylik_gelir'),
          ('yaslilik ayligi alanlar', 'yaslilik'), ('malulluk ayligi alanlar', 'malulluk'),
          ('vazife malulu ayligi alanlar', 'vazife_malul'), ('olum ayligi alanlar', 'olum_ayligi'),
          ('isyerindeki zorunlu sigortali sayisi', 'isyeri_zorunlu'), ('is yeri sayisi', 'isyeri'),
          ('toplam aktif sigortali', 'aktif'), ('zorunlu sigortali', 'zorunlu'), ('istege bagli sigortali', 'istege_bagli'),
          ('yurtdisi topluluk sigortalisi', 'yurtdisi_topluluk'), ('tarim sigortalisi 2925 s k', 'tarim_2925'),
          ('stajyer ve kursiyerler', 'stajyer'), ('diger sigortalilar', 'diger'), ('tarim ve muhtar haric', 'tmh'),
          ('tarim haric', 'th'), ('haksahibi', 'hak'), ('toplam', 'top')]


def kod_uret(ad, kullanilan):
    a = norm(re.sub(r'^\d+\.', '', ad))
    for x, y in KISALT:
        a = re.sub(r'\b' + x + r'\b', y, a)
    k = 'sgk_' + re.sub(r'[ _]+', '_', a).strip('_')
    k = k[:31].rstrip('_')
    base, n = k, 2
    while k in kullanilan:
        suf = '_' + str(n)
        k = base[:31 - len(suf)] + suf
        n += 1
    kullanilan.add(k)
    return k


def il_eslestir():
    d = json.load(open(ILLER, encoding='utf-8'))
    m = {norm(i['ad']): (i['kod'], i['ad']) for i in d['iller']}
    m[norm('Afyon')] = m[norm('Afyonkarahisar')]
    m[norm('K.Maraş')] = m[norm('Kahramanmaraş')]
    return m


def oku(ham):
    """(kategori, gösterge) -> {'birim':..., 'il': {il_ad: {dönem: değer}}}"""
    batches = ham['batches']
    out = {}
    for key, tb in ham['tablolar'].items():
        _, bi, _ = key.split('|')
        b = batches[int(bi)]
        cat = b.get('cat') or b.get('kat')
        donemler = tb['h'][6:]
        for r in tb['r']:
            il, gost, birim = r[0], r[1], r[2]
            g = out.setdefault((cat, gost), {'birim': birim, 'il': defaultdict(dict)})
            for d, v in zip(donemler, r[3:]):
                val = sayi(v)
                if val is not None:
                    g['il'][il][d] = val
    return out


def yilliklar(donem_deger, akim, eksik_yil):
    yil = {}
    aylar = defaultdict(dict)
    for d, v in donem_deger.items():
        if re.fullmatch(r'\d{4}', d):
            yil[int(d)] = v
        elif re.fullmatch(r'\d{4}-\d{2}', d):
            aylar[int(d[:4])][int(d[5:])] = v
    for y, ay in aylar.items():
        if y in yil:
            continue
        tam = len(ay) == 12
        if not tam and not eksik_yil:
            continue
        yil[y] = sum(ay.values()) if akim else ay[max(ay)]
    return yil


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ham')
    ap.add_argument('--mevcut')
    ap.add_argument('--cikti', default='sgk_vk.xlsx')
    ap.add_argument('--uzun', default='sgk_uzun.csv')
    ap.add_argument('--eksik-yil', action='store_true')
    a = ap.parse_args()

    from openpyxl import Workbook, load_workbook

    ham = json.load(open(a.ham, encoding='utf-8'))
    veri = oku(ham)
    iller = il_eslestir()

    with open(a.uzun, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(['Kategori', 'Gösterge', 'Birim', 'İl', 'Dönem', 'Değer'])
        for (cat, g), d in sorted(veri.items()):
            for il, dd in sorted(d['il'].items()):
                for p, v in sorted(dd.items()):
                    w.writerow([cat, g, d['birim'], il, p, v])

    kullanilan, gostergeler, sayfalar, rapor = set(), [], {}, []
    for (cat, g), d in sorted(veri.items(), key=lambda x: (list(TEMA).index(x[0][0]) if x[0][0] in TEMA else 9, x[0][1])):
        akim = cat in AKIM
        tablo, disarida = {}, []
        for il, dd in d['il'].items():
            e = iller.get(norm(il))
            if not e:
                disarida.append(il)
                continue
            tablo[e[0]] = (e[1], yilliklar(dd, akim, a.eksik_yil))
        dolu = sum(1 for _, ys in tablo.values() if ys)
        if dolu < 70:  # il düzeyinde yayımlanmayan (ör. yalnızca Türkiye) göstergeler alınmaz
            rapor.append(f'ATLANDI  {cat} / {g}: il düzeyinde {dolu} il dolu')
            continue
        yillar = sorted({y for _, ys in tablo.values() for y in ys})
        kod = kod_uret(g, kullanilan)
        birim = {'Kisi': 'Kişi', 'Adet': 'Adet'}.get(d['birim'], d['birim'])
        tam = all(isinstance(v, float) and v.is_integer() for _, ys in tablo.values() for v in ys.values())
        gostergeler.append([kod, re.sub(r'^\d+\.', '', g).strip(), TEMA.get(cat, 'Genel'), birim, KAYNAK,
                            f'SGK {cat}. Yıllık değer: ' + ('yıl toplamı' if akim else 'yıl sonu (Aralık)') + '.',
                            0 if tam else 2, 'Evet', 'İl'])
        sayfalar[kod] = (yillar, tablo)
        rapor.append(f'ALINDI   {kod}: {len(tablo)} il, {yillar[0]}–{yillar[-1]}' + (f' (dışarıda: {", ".join(sorted(set(disarida)))})' if disarida else ''))

    BAS = ['Kod', 'Gösterge adı', 'Tema', 'Birim', 'Kaynak', 'Açıklama', 'Ondalık', 'Toplanabilir', 'Düzey']
    if a.mevcut:
        wb = load_workbook(a.mevcut)
        gs = next(ws for ws in wb.worksheets if norm(ws.title) == 'gostergeler')
        bas = [norm(c.value or '') for c in gs[1]]
        def col(*adlar):
            for ad in adlar:
                if ad in bas:
                    return bas.index(ad)
            return None
        ci = {k: col(*v) for k, v in {'Kod': ['kod'], 'Gösterge adı': ['gosterge adi', 'gosterge', 'ad'], 'Tema': ['tema', 'kategori'],
                                       'Birim': ['birim'], 'Kaynak': ['kaynak'], 'Açıklama': ['aciklama'], 'Ondalık': ['ondalik'],
                                       'Toplanabilir': ['toplanabilir'], 'Düzey': ['duzey', 'seviye']}.items()}
        for k in BAS:  # eksik başlıkları sona ekle
            if ci[k] is None:
                gs.cell(1, gs.max_column + 1, k)
                ci[k] = gs.max_column - 1
        mevcut_satir = {str(gs.cell(r, ci['Kod'] + 1).value).strip(): r for r in range(2, gs.max_row + 1) if gs.cell(r, ci['Kod'] + 1).value}
        for g in gostergeler:
            r = mevcut_satir.get(g[0]) or gs.max_row + 1
            for k, v in zip(BAS, g):
                gs.cell(r, ci[k] + 1, v)
        for kod in sayfalar:
            if kod in wb.sheetnames:
                del wb[kod]
    else:
        wb = Workbook()
        gs = wb.active
        gs.title = 'Göstergeler'
        gs.append(BAS)
        for g in gostergeler:
            gs.append(g)

    for kod, (yillar, tablo) in sayfalar.items():
        ws = wb.create_sheet(kod)
        ws.append(['Plaka', 'İl'] + yillar)
        for pl in sorted(tablo):
            ad, ys = tablo[pl]
            ws.append([pl, ad] + [ys.get(y) for y in yillar])

    wb.save(a.cikti)
    with open(os.path.splitext(a.cikti)[0] + '_rapor.txt', 'w', encoding='utf-8') as f:
        f.write('\n'.join(rapor) + '\n')
    print(f'{len(gostergeler)} gösterge yazıldı → {a.cikti}; atlanan: {sum(1 for r in rapor if r.startswith("ATLANDI"))}; ham: {a.uzun}')


if __name__ == '__main__':
    sys.exit(main())
