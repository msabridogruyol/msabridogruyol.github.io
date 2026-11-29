"""YÖK deneme çekimi: sitenin erişilebilirliğini ve tablo yapısını görmek için.
Son öğretim yılının bütün Excel tablolarını ve diğer yılların tablo listesini klasöre yazar."""
import json
import os
import re
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yok_arayuz import Yok  # noqa: E402

hedef = sys.argv[1] if len(sys.argv) > 1 else 'deneme'
os.makedirs(hedef, exist_ok=True)
rapor = {'yillar': {}, 'hatalar': []}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    s = b.new_page(locale='tr-TR')
    y = Yok(s)
    y.ac()
    yillar = y.yillar()
    rapor['menu_yillari'] = yillar
    print('yıllar:', yillar)
    for i, yil in enumerate(yillar):
        try:
            if i == 0:
                for t in y.yil_tablolari(yil):
                    ad = re.sub(r'[^A-Za-z0-9ÇĞİÖŞÜçğıöşü]+', '_', t['sekme'] + '__' + t['ad'])[:120]
                    open(os.path.join(hedef, ad + '.xls'), 'wb').write(t['icerik'])
                    rapor['yillar'].setdefault(yil, []).append({'sekme': t['sekme'], 'ad': t['ad'], 'dosya': t['dosya'], 'boyut': len(t['icerik'])})
                    print(yil, t['sekme'], t['ad'], len(t['icerik']))
            else:
                y.yil_ac(yil)
                for sk in y.sekmeler():
                    y.sekme(sk)
                    rapor['yillar'].setdefault(yil, []).extend({'sekme': sk, 'ad': t['ad']} for t in y.tablolar())
                print(yil, len(rapor['yillar'].get(yil, [])), 'tablo')
        except Exception as e:  # noqa: BLE001
            rapor['hatalar'].append(f'{yil}: {e}')
            print('HATA', yil, e)
            s.screenshot(path=os.path.join(hedef, f'hata_{yil}.png'))
    b.close()
json.dump(rapor, open(os.path.join(hedef, 'rapor.json'), 'w'), ensure_ascii=False, indent=1)
