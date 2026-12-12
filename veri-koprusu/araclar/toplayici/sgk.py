# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""SGK Veri Uygulaması — il bazında sigortalı, işyeri ve aylık/gelir alan sayıları.

Site veri servisini doğrudan açmaz; tarayıcıyı (Playwright, Chromium) bir kullanıcı gibi kullanır:
gösterge seçer, illeri ve yılları işaretler, "Değişiklikleri Uygula"ya basar ve ekrandaki tabloyu okur.
Arayüz işlemleri sgk_arayuz.js dosyasındadır.

Yıllık değer: geçmiş yıllar sitede yıllık sütun olarak gelir; son yıllar aylıktır. Stok göstergelerde
Aralık değeri alınır; 12 ayı tamamlanmamış yıl alınmaz. Sağlık ve Mali Bünye göstergeleri sitede yalnızca
Türkiye düzeyinde olduğu için varsayılan olarak çekilmez.
"""
import json
import re
import os
import sys

from ortak import BURADA, Paket

sys.path.insert(0, os.path.join(BURADA, '..'))
import sgk_donustur as D  # noqa: E402

URL = 'https://net.sgk.gov.tr/SgkVeriV2/'


def ham_paket(ham, paket):
    """Tarayıcıdan okunan tabloları (ham) pakete çevirir. Excel dönüştürücüsüyle aynı kurallar."""
    veri = D.oku(ham)
    il_es = D.il_eslestir()
    kullanilan = set()
    for (cat, g), d in sorted(veri.items(), key=lambda x: (list(D.TEMA).index(x[0][0]) if x[0][0] in D.TEMA else 9, x[0][1])):
        akim = cat in D.AKIM
        il_yil, tr_yil = {}, {}
        for il, dd in d['il'].items():
            ys = D.yilliklar(dd, akim, False)
            if D.norm(il) in ('turkiye',):
                tr_yil = ys
                continue
            e = il_es.get(D.norm(il))
            if not e:
                continue
            for y, v in ys.items():
                il_yil.setdefault(y, {})[e[0]] = v
        kod = D.kod_uret(g, kullanilan)
        paket.kodlar.add(kod)
        birim = {'Kisi': 'Kişi'}.get(d['birim'], d['birim'])
        # SGK iş yeri ve aylık/gelir dosyası tablolarında birim "Bin Adet" yazıyor ama değerler gerçek adet
        # (Türkiye'de 2,3 milyon iş yeri, 45 bin kamu iş yeri, 16 milyon aylık dosyası; 20 tablonun hepsi denetlendi)
        if re.match(r'(?i)^bin\s+adet$', (birim or '').strip()):
            birim = 'Adet'
        gg = {'kod': kod, 'ad': D.re.sub(r'^\d+\.', '', g).strip(), 'kategori': D.TEMA.get(cat, 'Genel'), 'birim': birim,
              'kaynak': 'SGK', 'aciklama': f'SGK Veri Uygulaması, {cat}. Yıllık değer: ' + ('yıl toplamı' if akim else 'yıl sonu (Aralık)') + '.',
              'toplanabilir': True, 'ondalik': 0}
        paket.il_gosterge(gg, il_yil, tr_yil or None, en_az_il=70)


def dilimler(yillar):
    out = [yillar[i:i + 5] for i in range(0, len(yillar), 5)]
    if len(out) > 1 and len(out[-1]) == 1:  # tek yıllık son dilim sitede boş tablo verebiliyor
        out[-1] = [out[-2][-1]] + out[-1]
    return out


def topla(katalog, oturum=None, klasor=None):
    ayar = katalog.get('sgk', {})
    p = Paket('sgk', 'SGK Veri Uygulaması', 'https://veri.sgk.gov.tr', 'sgk_')
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        p.mesaj('Playwright kurulu değil (pip install playwright && playwright install chromium).', True)
        return p.yaz(klasor) if klasor else p.yaz()
    js = open(os.path.join(BURADA, 'sgk_arayuz.js'), encoding='utf-8').read()
    haric = set(ayar.get('haric_kategoriler', ['Sağlık', 'SGK Mali Bünye']))
    ham = {'batches': [], 'tablolar': {}}
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        page = br.new_page(locale='tr-TR', viewport={'width': 1400, 'height': 900})
        page.goto(URL, wait_until='networkidle', timeout=120000)
        page.wait_for_selector('#leftcanvasExample li.p-tree-node', state='attached', timeout=60000)
        page.add_script_tag(content=js)
        kats = [k for k in page.evaluate('S.kategoriler()') if k not in haric]
        yillar = page.evaluate('S.yillarListe()')
        if ayar.get('ilk_yil'):
            yillar = [y for y in yillar if int(y) >= int(ayar['ilk_yil'])]
        dl = dilimler(yillar)
        p.mesaj(f'{len(kats)} kategori, yıllar {yillar[0]}–{yillar[-1]}')
        gruplar = []
        for k in kats:
            lst = page.evaluate('k => S.list(k)', k)
            for i in range(0, len(lst), 5):
                gruplar.append({'kat': k, 'ids': [x['id'] for x in lst[i:i + 5]]})
        onceki = None
        for bi, gr in enumerate(gruplar):
            try:
                res = page.evaluate('([o, g, d]) => S.grup(o, g, d)', [onceki, gr, dl])
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{gr["kat"]} grup {bi + 1}: {e}', True)
                page.goto(URL, wait_until='networkidle', timeout=120000)
                page.add_script_tag(content=js)
                onceki = None
                continue
            ham['batches'].append({'cat': gr['kat'], 'ids': gr['ids']})
            for ti, t in enumerate(res['tablolar']):
                ham['tablolar'][f'sgk|{len(ham["batches"]) - 1}|{ti}'] = t
            print(f'  {gr["kat"]} {",".join(gr["ids"])}: ' + '; '.join(res['log']), flush=True)
            onceki = gr
        br.close()
    if ayar.get('ham_kaydet'):
        with open(ayar['ham_kaydet'], 'w', encoding='utf-8') as f:
            json.dump(ham, f, ensure_ascii=False)
    ham_paket(ham, p)
    return p.yaz(klasor) if klasor else p.yaz()


if __name__ == '__main__':
    # Tarayıcıdan elle indirilmiş ham tablolarla paket üretmek için: python3 sgk.py sgk_ham.json [klasör]
    ham = json.load(open(sys.argv[1], encoding='utf-8'))
    p = Paket('sgk', 'SGK Veri Uygulaması', 'https://veri.sgk.gov.tr', 'sgk_')
    ham_paket(ham, p)
    print(p.yaz(sys.argv[2]) if len(sys.argv) > 2 else p.yaz())
