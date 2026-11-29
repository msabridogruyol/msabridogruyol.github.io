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
for i, u in enumerate(sys.argv[2:]):
    ad = f'{i:02d}_' + re.sub(r'[^A-Za-z0-9._-]+', '_', u.split('?')[0].rsplit('/', 1)[-1])[:80]
    try:
        r = s.get(u, timeout=90)
        open(os.path.join(hedef, ad), 'wb').write(r.content)
        print(r.status_code, r.headers.get('content-type'), len(r.content), u)
    except Exception as e:  # noqa: BLE001
        print('HATA', u, e)
