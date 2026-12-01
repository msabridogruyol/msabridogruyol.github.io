# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Örnek dosya indirme: keşifte bulunan dosyaları toplayıcı yazmadan önce incelemek için indirir.
Kullanım: python3 ornek.py <klasör> <url> [url ...]"""
import os
import re
import sys

import requests

hedef = sys.argv[1]
os.makedirs(hedef, exist_ok=True)
s = requests.Session()
s.headers['User-Agent'] = 'Mozilla/5.0 (VeriKoprusu toplayici; +https://msabridogruyol.com/veri-koprusu/)'
s.headers['X-Requested-With'] = 'XMLHttpRequest'  # bazı tek sayfa uygulama API'leri bunu ister
s.headers['Accept'] = 'application/json, text/plain, */*'
for i, u in enumerate(sys.argv[2:]):
    ad = f'{i:02d}_' + re.sub(r'[^A-Za-z0-9._-]+', '_', u.split('?')[0].rstrip('/').rsplit('/', 1)[-1])[:80]
    try:
        if u.startswith('POST:'):  # POST:<adres> → gövde: boş ölçüt listesi ([])
            u = u[5:]
            r = s.post(u, json=[], timeout=180)
        else:
            r = s.get(u, timeout=90)
        open(os.path.join(hedef, ad), 'wb').write(r.content)
        print(r.status_code, r.headers.get('content-type'), len(r.content), u)
    except Exception as e:  # noqa: BLE001
        print('HATA', u, str(e)[:120], '-> tarayıcıyla deneniyor')
        try:
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            from ortak import tarayici_indir
            v = tarayici_indir([u])[u]
            if v:
                open(os.path.join(hedef, ad), 'wb').write(v)
            print('TARAYICI', len(v or b''), u)
        except Exception as e2:  # noqa: BLE001
            print('HATA2', u, e2)
