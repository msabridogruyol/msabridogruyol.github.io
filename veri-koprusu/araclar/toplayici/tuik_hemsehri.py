#!/usr/bin/env python3
# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Hemşehri haritası verisi: TÜİK ADNKS il × il çapraz tabloları.

  DF_ADNKS_T05  Doğum yeri (il) × ikamet edilen il
  DF_ADNKS_T09  Nüfusa kayıtlı olunan il × ikamet edilen il

Çıktı: veri-koprusu/veri/hemsehri.json
  {"guncelleme", "iller": [{kod, ad}] (plaka sırası),
   "dogum": {"id", "ad", "yil", "m": [[...81...] x 81]},   m[kaynak_il-1][ikamet_il-1] = kişi sayısı
   "kutuk": {...aynı...}}
Ayrıca ilk satırların bir örneği veri-koprusu/veri/hemsehri_ornek.txt dosyasına yazılır (denetim için).

Kullanım: python3 tuik_hemsehri.py [--cikti KLASÖR]
"""
import argparse
import datetime as dt
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import getir, iller, norm, oturum, sayi, turkiye_mi  # noqa: E402
from tuik_sdmx import TABAN, META, baslik, csv_oku, toplam_mi, veri_setleri  # noqa: E402

TABLOLAR = {'dogum': ('DF_ADNKS_T05', 'DF_ADNKS_T05+V1.1', 'Doğum yeri (il) ve ikamet edilen ile göre nüfus'),
            'kutuk': ('DF_ADNKS_T09', 'DF_ADNKS_T09+V1.1', 'Nüfusa kayıtlı olunan il ve ikamet edilen ile göre nüfus')}
VK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def il_sutunlari(h, rows):
    _, m = iller()
    out = []
    for i, ad in enumerate(h):
        b = baslik(ad)
        if b in META or b.startswith('zaman'):
            continue
        deg = {r[i] for r in rows if i < len(r)}
        if sum(1 for v in deg if norm(v) in m) >= 70:
            out.append(i)
    return out


def isle(metin, log):
    h, rows = csv_oku(metin)
    hn = [baslik(x) for x in h]
    log.append('Başlıklar: ' + ' | '.join(h))
    ilc = il_sutunlari(h, rows)
    if len(ilc) != 2:
        raise RuntimeError(f'iki il sütunu bekleniyordu, bulunan: {[h[i] for i in ilc]}')
    ik = [i for i in ilc if 'ikamet' in hn[i]]
    if len(ik) != 1:
        raise RuntimeError(f'ikamet sütunu belirlenemedi: {[h[i] for i in ilc]}')
    ik = ik[0]
    kay = [i for i in ilc if i != ik][0]
    zi = next(i for i, b in enumerate(hn) if b.startswith('zaman'))
    gi = next(i for i, b in enumerate(hn) if b == 'gozlem')
    diger = [i for i, b in enumerate(hn) if i not in (ik, kay, zi, gi) and b not in META]
    # diğer boyutlar: Toplam varsa ona süz; "revizyon" boyutunda en son dönem; tek değerliyse dokunma
    for i in diger:
        deg = sorted({r[i] for r in rows if i < len(r)})
        if len(deg) <= 1:
            continue
        if 'revizyon' in hn[i]:
            son = max(deg)
            rows = [r for r in rows if r[i] == son]
            log.append(f'{h[i]}: {son} alındı')
            continue
        t = [v for v in deg if toplam_mi(v)]
        if not t:
            raise RuntimeError(f'{h[i]} boyutunda Toplam yok: {deg[:10]}')
        rows = [r for r in rows if r[i] == t[0]]
        log.append(f'{h[i]}: "{t[0]}" süzüldü ({len(deg)} değer vardı)')
    yil = max(r[zi][:4] for r in rows)
    rows = [r for r in rows if r[zi][:4] == yil]
    _, m = iller()
    M = [[0] * 81 for _ in range(81)]
    dolu = 0
    ekstra = {'kaynak_disi': {}, 'ikamet_disi': {}}
    for r in rows:
        a, b, v = norm(r[kay]), norm(r[ik]), sayi(r[gi])
        if v is None:
            continue
        if a in m and b in m:
            M[m[a] - 1][m[b] - 1] = int(round(v)); dolu += 1
        elif b in m:      # kaynak sütununda il dışı değer (yurt dışı, bilinmeyen, toplam)
            ekstra['kaynak_disi'].setdefault(r[kay], [0] * 81)[m[b] - 1] = int(round(v))
        elif a in m:
            ekstra['ikamet_disi'].setdefault(r[ik], [0] * 81)[m[a] - 1] = int(round(v))
    log.append(f'Yıl {yil}; il×il hücre {dolu}; il dışı kaynak değerleri: {list(ekstra["kaynak_disi"])}; il dışı ikamet değerleri: {list(ekstra["ikamet_disi"])}')
    if dolu < 6000:
        raise RuntimeError(f'il×il hücre sayısı az: {dolu}')
    # kaynak sütunundaki "yurt dışı" ve "bilinmeyen" satırları ikamet iline göre tutulur (doğum yeri tablosunda anlamlı)
    ek = {}
    for k, dizi in ekstra['kaynak_disi'].items():
        n = norm(k)
        if 'yurt' in n:
            ek['yurt_disi'] = dizi
        elif 'bilin' in n:
            ek['bilinmeyen'] = dizi
    return {'yil': int(yil), 'kaynak_sutun': h[kay], 'ikamet_sutun': h[ik], 'm': M, **ek}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cikti', default=os.path.join(VK, 'veri'))
    a = ap.parse_args()
    s = oturum()
    try:
        liste = {df['id']: df for df in veri_setleri(s)}
    except Exception as e:  # noqa: BLE001
        print('veri seti listesi alınamadı:', e); liste = {}
    out = {'guncelleme': dt.date.today().isoformat(), 'kaynak': 'TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi (ADNKS)',
           'iller': [{'kod': k, 'ad': v['ad']} for k, v in sorted(iller()[0].items())]}
    ornek = []
    for ad, (onek, varsayilan, baslik_) in TABLOLAR.items():
        ids = sorted(i for i in liste if i.split('+')[0] == onek) or [varsayilan]
        kid = ids[-1]
        url = f'{TABAN}/api/tr/dataflows/{kid.replace("+", "%2B")}/file/csv'
        r = getir(s, url, timeout=300)
        metin = r.content.decode('utf-8-sig', errors='replace')
        ornek.append(f'### {kid} (HTTP {r.status_code}, {len(metin)} karakter)\n' + '\n'.join(metin.splitlines()[:25]))
        log = []
        try:
            d = isle(metin, log)
            d.update({'id': kid, 'ad': (liste.get(kid) or {}).get('name') or baslik_, 'guncel': (liste.get(kid) or {}).get('updatedAt')})
            out[ad] = d
        except Exception as e:  # noqa: BLE001
            log.append(f'HATA: {e}')
        ornek.append('\n'.join(log))
        print(kid, '\n  ' + '\n  '.join(log), flush=True)
    os.makedirs(a.cikti, exist_ok=True)
    open(os.path.join(a.cikti, 'hemsehri_ornek.txt'), 'w', encoding='utf-8').write('\n\n'.join(ornek) + '\n')
    if 'dogum' in out or 'kutuk' in out:
        json.dump(out, open(os.path.join(a.cikti, 'hemsehri.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print('hemsehri.json yazıldı')
    else:
        sys.exit('İki tablo da işlenemedi.')


if __name__ == '__main__':
    main()
