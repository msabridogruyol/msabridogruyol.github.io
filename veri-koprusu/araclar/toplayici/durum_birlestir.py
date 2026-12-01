#!/usr/bin/env python3
# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Paralel çalışan toplayıcı işlerinin çıktılarını veri/otomatik/ klasörüne birleştirir.

Kullanım: python3 durum_birlestir.py <işler_klasörü> [hedef_klasör]
  <işler_klasörü>/<kaynak>/ altında her işin yazdığı <kaynak>.json ve durum.json bulunur.
Başarılı kaynağın paketi ve durumu yenilenir; başarısız kaynağın eski paketi korunur, durumuna
yalnızca son deneme zamanı ve hata eklenir.
"""
import json
import os
import shutil
import sys

from ortak import CIKTI


def main():
    kaynak_dir = sys.argv[1]
    hedef = sys.argv[2] if len(sys.argv) > 2 else CIKTI
    os.makedirs(hedef, exist_ok=True)
    dp = os.path.join(hedef, 'durum.json')
    durum = json.load(open(dp, encoding='utf-8')) if os.path.exists(dp) else {'kaynaklar': {}}
    son = durum.get('guncelleme')
    for ad in sorted(os.listdir(kaynak_dir)):
        d = os.path.join(kaynak_dir, ad)
        p = os.path.join(d, 'durum.json')
        if not os.path.isdir(d) or not os.path.exists(p):
            continue
        yeni = json.load(open(p, encoding='utf-8'))
        for k, v in yeni.get('kaynaklar', {}).items():
            paket = os.path.join(d, v.get('dosya') or '')
            if v.get('dosya') and os.path.exists(paket) and not v.get('son_hata'):
                shutil.copy(paket, os.path.join(hedef, v['dosya']))
                for e in v.get('ekler') or []:
                    if os.path.exists(os.path.join(d, e)):
                        shutil.copy(os.path.join(d, e), os.path.join(hedef, e))
                durum['kaynaklar'][k] = v
                print(f'{k}: güncellendi ({v.get("il_gosterge")} il, {v.get("ilce_gosterge")} ilçe göstergesi)')
            else:
                eski = durum['kaynaklar'].get(k, {'kaynak_id': k, 'kaynak': v.get('kaynak', k), 'durum': 'hata'})
                eski.update({'son_deneme': v.get('son_deneme'), 'son_hata': v.get('son_hata', 'bilinmeyen hata')})
                durum['kaynaklar'][k] = eski
                print(f'{k}: alınamadı, önceki veri korundu ({eski["son_hata"][:120]})')
        son = max(filter(None, [son, yeni.get('guncelleme')]))
    durum['guncelleme'] = son
    with open(dp, 'w', encoding='utf-8') as f:
        json.dump(durum, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
