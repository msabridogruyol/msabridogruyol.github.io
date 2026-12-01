# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Mevcut veri paketlerinde gösterge türünü (sayı/oran) ve Türkiye değerlerini yeniden denetler.

Toplayıcılar yeni paketleri zaten bu denetimden geçirerek yazar (ortak.Paket.il_gosterge).
Bu betik, düzeltmeden önce yazılmış paketleri yeniden toplamadan aynı kurallarla günceller.
Değişen paketlerin "alindi" zamanı yenilenir; böylece yönetim panelinde "yayında olmayan" olarak görünür.

Kullanım: python paket_duzelt.py [klasör]   (varsayılan: veri/otomatik)
"""
import datetime as _dt
import json
import os
import sys

import ortak

TAHMIN = {'tuik_cip', 'tuik_sdmx', 'tuik_db'}   # kaynağı sayı/oran bilgisi vermeyen paketler


def duzelt(yol):
    with open(yol, encoding='utf-8') as f:
        d = json.load(f)
    if not isinstance(d, dict) or not d.get('gostergeler'):
        return []
    tahmin = d.get('kaynak_id') in TAHMIN
    rapor = []
    d.setdefault('turkiye', {})
    for g in d['gostergeler'] + (d.get('ilce_gostergeler') or []):
        n = ortak.tema_duzelt(g)
        if n:
            rapor.append(f"{g['kod']} | {g['ad']}: {n}")
    for g in d['gostergeler']:
        tr = d['turkiye'].get(g['kod'])
        tr_kopya = dict(tr) if tr else {}
        notlar = ortak.tur_denetle(g, d['degerler'].get(g['kod'], {}), tr_kopya, tahmin)
        if tr is not None and tr_kopya != tr:
            if tr_kopya:
                d['turkiye'][g['kod']] = tr_kopya
            else:
                del d['turkiye'][g['kod']]
        for n in notlar:
            rapor.append(f"{g['kod']} | {g['ad']}: {n}")
    for g in d.get('ilce_gostergeler') or []:
        if tahmin and not g.get('tur_kesin'):
            t = ortak.tur_tahmin(g.get('ad'), g.get('birim'))
            if t is not None and bool(g.get('toplanabilir')) != t:
                g['toplanabilir'] = t
                rapor.append(f"{g['kod']} (ilçe) | {g['ad']}: {'sayı' if t else 'oran'} olarak işaretlendi")
    if rapor:
        d['alindi'] = _dt.datetime.now(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        d.setdefault('mesajlar', []).append('Gösterge türleri ve Türkiye değerleri yeniden denetlendi: ' + str(len(rapor)) + ' düzeltme.')
        with open(yol, 'w', encoding='utf-8') as f:
            json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    return rapor


def durum_guncelle(klasor, degisen):
    """durum.json'daki çekim zamanlarını paketlerle eşitler (panel "daha yeni" paketleri buradan anlar)."""
    yol = os.path.join(klasor, 'durum.json')
    if not degisen or not os.path.exists(yol):
        return
    with open(yol, encoding='utf-8') as f:
        d = json.load(f)
    for kid, alindi in degisen.items():
        if kid in d.get('kaynaklar', {}):
            d['kaynaklar'][kid]['alindi'] = alindi
    with open(yol, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    klasor = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'veri', 'otomatik')
    toplam = 0
    degisen = {}
    for ad in sorted(os.listdir(klasor)):
        if not ad.endswith('.json') or ad == 'durum.json':
            continue
        r = duzelt(os.path.join(klasor, ad))
        if r:
            with open(os.path.join(klasor, ad), encoding='utf-8') as f:
                pd = json.load(f)
            degisen[pd['kaynak_id']] = pd['alindi']
            print(f'\n## {ad}: {len(r)} düzeltme')
            for x in r:
                print('  ' + x)
            toplam += len(r)
    durum_guncelle(klasor, degisen)
    print(f'\nToplam {toplam} düzeltme.')
