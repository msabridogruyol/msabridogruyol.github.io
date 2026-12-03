#!/usr/bin/env python3
"""Hak Pusulası mevzuat takibi.

Her kanunun güncel metnini mevzuat.gov.tr'den alır (sayfanın görünen metni, tarayıcıyla),
resmi_ayristir.py ile maddelere ayırır ve sitedeki resmî metinle madde madde karşılaştırır.
Karşılaştırma, sitedeki metnin üretildiği resmî metnin aynı ayrıştırıcıyla çıkarılmış özetine
(veri/takip_taban.json, madde başına parmak izi) göre yapılır; böylece yalnızca mevzuat.gov.tr'de
gerçekten değişen maddeler raporlanır. Tabanı olmayan kanun için ilk başarılı çekim taban olur.
Sonuç: hak-pusulasi/veri/takip.json (yönetim panelindeki "Mevzuat takibi" bölümü bunu gösterir).

Kullanım:
  python3 hak-pusulasi/araclar/mevzuat_takip.py                 # mevzuat.gov.tr'den çek (Playwright gerekir)
  python3 hak-pusulasi/araclar/mevzuat_takip.py --ham <kök>     # <kök>/icerik/<kanun>/kaynak/ham.txt dosyalarını kullan
  python3 hak-pusulasi/araclar/mevzuat_takip.py --ham <kök> --taban   # sitedeki içeriğin dayandığı metinlerden tabanı kur
"""
import json, os, re, sys, subprocess, tempfile, datetime, difflib, hashlib

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, 'veri')
AYRISTIR = os.path.join(KOK, 'araclar', 'resmi_ayristir.py')
DN = re.compile(r'\[\d+\]')

GORUNMEZ = re.compile('[\u00ad\u200b\u200c\u200d\ufeff]')

def norm(fikralar):
    t = GORUNMEZ.sub('', DN.sub('', ' '.join(fikralar or []))).replace('\u00a0', ' ')
    return re.sub(r'\s+', ' ', t).strip()

def iz(fikralar):
    return hashlib.sha1(norm(fikralar).encode('utf-8')).hexdigest()[:16]

def iframe_url(kaynak):
    # mevzuat?MevzuatNo=..&MevzuatTur=..&MevzuatTertip=.. → metnin bulunduğu iç çerçeve
    q = kaynak.split('?', 1)[1] if '?' in kaynak else ''
    if not q:  # ör. "mevzuat.gov.tr (MevzuatNo 2709, Tertip 5) konsolide metin"
        no = re.search(r'MevzuatNo\D*(\d+)', kaynak); te = re.search(r'Tertip\D*(\d+)', kaynak)
        if no: q = 'MevzuatNo=%s&MevzuatTur=1&MevzuatTertip=%s' % (no.group(1), te.group(1) if te else '5')
    return 'https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?' + q

def metinleri_cek(kanunlar):
    from playwright.sync_api import sync_playwright
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(user_agent='Mozilla/5.0 (HakPusulasi mevzuat takibi; +https://msabridogruyol.com/hak-pusulasi/)')
        for k in kanunlar:
            try:
                pg.goto(iframe_url(k['kaynak']), wait_until='domcontentloaded', timeout=90000)
                pg.wait_for_timeout(2500)
                t = pg.evaluate('document.body.innerText')
                out[k['id']] = t if len(t) > 2000 else None
            except Exception as e:
                print(k['id'], 'alınamadı:', e); out[k['id']] = None
            pg.wait_for_timeout(1500)  # sunucuya yük bindirmemek için
        b.close()
    return out

def ayristir(kid, metin, url):
    with tempfile.TemporaryDirectory() as td:
        h = os.path.join(td, 'ham.txt'); c = os.path.join(td, 'o.json')
        open(h, 'w', encoding='utf-8').write(metin)
        subprocess.run([sys.executable, '-I', AYRISTIR, kid, h, c, url], check=True, capture_output=True)
        return json.load(open(c, encoding='utf-8'))['maddeler']

def main():
    dizin = json.load(open(os.path.join(VERI, 'dizin.json'), encoding='utf-8'))
    kanunlar = dizin['kanunlar']
    if '--ham' in sys.argv:
        hk = sys.argv[sys.argv.index('--ham') + 1]
        metinler = {}
        for k in kanunlar:
            f = os.path.join(hk, 'icerik', k['id'], 'kaynak', 'ham.txt')
            metinler[k['id']] = open(f, encoding='utf-8').read() if os.path.exists(f) else None
    else:
        metinler = metinleri_cek(kanunlar)
    onceki = {}
    tf = os.path.join(VERI, 'takip.json'); tb = os.path.join(VERI, 'takip_taban.json')
    if os.path.exists(tf):
        try: onceki = json.load(open(tf, encoding='utf-8'))
        except Exception: onceki = {}
    taban = json.load(open(tb, encoding='utf-8')) if os.path.exists(tb) else {}
    taban_kur = '--taban' in sys.argv
    sonuc = {'tarih': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'kanunlar': []}
    for k in kanunlar:
        kid = k['id']; r = {'id': kid, 'ad': k['ad'], 'kaynak': k['kaynak']}
        eski = next((x for x in onceki.get('kanunlar', []) if x['id'] == kid), None)
        if not metinler.get(kid):
            r['durum'] = 'alinamadi' if kid in taban else 'taban_yok'
            if eski and eski.get('degisen'): r['degisen'] = eski['degisen']; r['yeni'] = eski.get('yeni', [])
            sonuc['kanunlar'].append(r); print(kid, r['durum']); continue
        resmi = {mid.lower(): x for mid, x in ayristir(kid, metinler[kid], k['kaynak']).items()}
        if taban_kur or kid not in taban:
            taban[kid] = {mid: iz(x.get('fikralar')) for mid, x in resmi.items()}
            r.update({'durum': 'taban_olusturuldu', 'madde_resmi': len(resmi), 'degisen': [], 'yeni': []})
            sonuc['kanunlar'].append(r); print(kid, r['durum'], len(resmi)); continue
        site = {m['id'].lower(): m for m in json.load(open(os.path.join(VERI, kid + '.json'), encoding='utf-8'))['maddeler']}
        tk = taban[kid]; degisen, yeni = [], []
        for mid, x in resmi.items():
            if mid not in tk:
                yeni.append({'id': mid, 'baslik': x.get('baslik'), 'metin': x.get('fikralar')}); continue
            if iz(x.get('fikralar')) != tk[mid]:
                sm = site.get(mid, {})
                a, b = norm(sm.get('metin')), norm(x.get('fikralar'))
                degisen.append({'id': sm.get('id', mid), 'baslik': sm.get('baslik') or x.get('baslik'),
                                'benzerlik': round(difflib.SequenceMatcher(None, a, b).ratio(), 3),
                                'eski': sm.get('metin'), 'yeni': x.get('fikralar'), 'not': x.get('not')})
        kalkan = [mid for mid in tk if mid not in resmi]
        r.update({'durum': 'degisiklik_var' if (degisen or yeni or kalkan) else 'guncel', 'madde_resmi': len(resmi),
                  'degisen': degisen, 'yeni': yeni, 'kaldirilan': kalkan})
        sonuc['kanunlar'].append(r)
        print(f"{kid}: {r['durum']} · değişen {len(degisen)} · yeni {len(yeni)} · kaldırılan {len(kalkan)}")
    json.dump(taban, open(tb, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    json.dump(sonuc, open(tf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
