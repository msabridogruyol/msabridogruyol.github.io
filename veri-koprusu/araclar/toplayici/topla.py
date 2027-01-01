#!/usr/bin/env python3
# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Veri Köprüsü otomatik veri toplayıcı.

Kaynakları çeker ve her biri için veri-koprusu/veri/otomatik/<kaynak>.json paketi ile
veri/otomatik/durum.json özetini yazar. Yönetici panelindeki "Otomatik veri kaynakları"
kartı bu dosyaları okur; yayına alma panelden, sizin onayınızla yapılır.

Kullanım:
  python3 topla.py                  # katalogdaki tüm kaynaklar
  python3 topla.py tuik_sdmx bddk   # yalnızca seçilenler
  python3 topla.py --cikti /tmp/x   # başka klasöre yaz (deneme)

Kaynaklar: tuik_sdmx (TÜİK Veri Portalı), tuik_cip (TÜİK CİP), bddk (BDDK FinTürk), sgk (SGK, tarayıcıyla), yok (YÖK, tarayıcıyla)
Bir kaynak hata verirse önceki paketi korunur; durum.json'da hata olarak görünür.
"""
import argparse
import datetime as dt
import json
import os
import shutil
import sys
import time
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import BURADA, CIKTI, oturum  # noqa: E402

import bddk  # noqa: E402
import verikaynagi  # noqa: E402
import sgk  # noqa: E402
import yok  # noqa: E402
import afad  # noqa: E402
import iskur  # noqa: E402
import meb  # noqa: E402
import ktb  # noqa: E402
import tim  # noqa: E402
import tuik_medas  # noqa: E402
import derbis  # noqa: E402
import sanayi  # noqa: E402
import sege  # noqa: E402
import tuik_db  # noqa: E402
import vgm  # noqa: E402
import muhasebat  # noqa: E402
import mgm  # noqa: E402
import tobb_kapasite  # noqa: E402
import oranlar  # noqa: E402
import ogm  # noqa: E402
import tobb  # noqa: E402
import tuik_cip  # noqa: E402
import tuik_sdmx  # noqa: E402
import epdk  # noqa: E402
import btk  # noqa: E402
import dhmi  # noqa: E402
import tuik_bulten  # noqa: E402
import turkpatent  # noqa: E402
import ticaret  # noqa: E402
import hava  # noqa: E402
import trafik_kaza  # noqa: E402
import dask  # noqa: E402
import deprem2023  # noqa: E402
import ysk  # noqa: E402
import arastirma  # noqa: E402
import saglik  # noqa: E402

KAYNAKLAR = {
    'tuik_sdmx': ('TÜİK Veri Portalı', tuik_sdmx.topla),
    'tuik_cip': ('TÜİK Coğrafi İstatistik Portalı', tuik_cip.topla),
    'bddk': ('BDDK FinTürk', bddk.topla),
    'sgk': ('SGK Veri Uygulaması', sgk.topla),
    'yok': ('YÖK Yükseköğretim İstatistikleri', yok.topla),
    'tim': ('TİM İhracat Rakamları', tim.topla),
    'iskur': ('İŞKUR İstatistik Yıllıkları', iskur.topla),
    'ktb': ('Kültür ve Turizm Bakanlığı Konaklama İstatistikleri', ktb.topla),
    'tobb': ('TOBB Kurulan/Kapanan Şirket İstatistikleri', tobb.topla),
    'meb': ('MEB Milli Eğitim İstatistikleri', meb.topla),
    'afad': ('AFAD Deprem Kataloğu', afad.topla),
    'tuik_medas': ('TÜİK Tarım İstatistikleri (MEDAS)', tuik_medas.topla),
    'derbis': ('DERBİS Dernek İstatistikleri', derbis.topla),
    'sanayi': ('Sanayi ve Teknoloji Bakanlığı Yatırım Teşvik Belgeleri', sanayi.topla),
    'tuik_db': ('TÜİK Dağıtım Yönetim Sistemi', tuik_db.topla),
    'vgm': ('Vakıflar Genel Müdürlüğü Yeni Vakıf İstatistikleri', vgm.topla),
    'muhasebat': ('Muhasebat Mahalli İdareler Bütçe İstatistikleri', muhasebat.topla),
    'mgm': ('MGM İl İklim İstatistikleri', mgm.topla),
    'tobb_kapasite': ('TOBB Sanayi Kapasite Raporu İstatistikleri', tobb_kapasite.topla),
    'ogm': ('Ormancılık İstatistikleri', ogm.topla),
    'oranlar': ('Nüfusa oranlanmış göstergeler', oranlar.topla),
    'sege': ('SEGE Sosyo-Ekonomik Gelişmişlik Sıralaması', sege.topla),
    'epdk': ('EPDK Elektrik ve Doğal Gaz Piyasası Gelişim Raporları', epdk.topla),
    'btk': ('BTK İl Bazında Elektronik Haberleşme İstatistikleri', btk.topla),
    'dhmi': ('DHMİ Havalimanı İstatistikleri', dhmi.topla),
    'tuik_bulten': ('TÜİK Haber Bültenleri İl Tabloları', tuik_bulten.topla),
    'turkpatent': ('TÜRKPATENT Sınai Mülkiyet İstatistikleri', turkpatent.topla),
    'ticaret': ('Ticaret Bakanlığı Faaliyet İllerine Göre İhracat', ticaret.topla),
    'hava': ('Hava Kalitesi İzleme (SİM)', hava.topla),
    'saglik': ('Sağlık Bakanlığı Sağlık İstatistikleri Yıllığı', saglik.topla),
    'trafik_kaza': ('Emniyet ve Jandarma Trafik İstatistik Bültenleri', trafik_kaza.topla),
    'dask': ('DASK Zorunlu Deprem Sigortası İstatistikleri', dask.topla),
    'deprem2023': ('6 Şubat 2023 depremleri hasar tespiti (SBB)', deprem2023.topla),
    'ysk': ('YSK Açık Veri Portalı seçim sonuçları', ysk.topla),
    'arastirma': ('TÜİK anket araştırmaları (Türkiye geneli)', arastirma.topla),
    'verikaynagi': ('Veri Kaynağı (İzlemedeyiz) grafik verileri', verikaynagi.topla),
}


def ozet(p):
    d = json.load(open(p, encoding='utf-8'))
    yillar = sorted({y for v in d['degerler'].values() for y in v} | {y for v in d['ilce'].values() for y in v})
    return {'kaynak_id': d['kaynak_id'], 'kaynak': d['kaynak'], 'url': d['url'], 'alindi': d['alindi'], 'durum': d['durum'],
            'il_gosterge': len(d['gostergeler']), 'ilce_gosterge': len(d['ilce_gostergeler']),
            'yillar': [yillar[0], yillar[-1]] if yillar else None, 'mesajlar': d['mesajlar'][:20],
            'dosya': os.path.basename(p), 'boyut': os.path.getsize(p), 'ekler': d.get('ekler', [])}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('kaynaklar', nargs='*')
    ap.add_argument('--cikti', default=CIKTI)
    a = ap.parse_args()
    katalog = json.load(open(os.path.join(BURADA, 'katalog.json'), encoding='utf-8'))
    secili = a.kaynaklar or [k for k in KAYNAKLAR if not katalog.get(k, {}) == {'kapali': True}]
    os.makedirs(a.cikti, exist_ok=True)
    dp = os.path.join(a.cikti, 'durum.json')
    durum = json.load(open(dp, encoding='utf-8')) if os.path.exists(dp) else {'kaynaklar': {}}
    s = oturum()
    hata = 0
    for k in secili:
        if k not in KAYNAKLAR:
            print(f'Bilinmeyen kaynak: {k}')
            continue
        ad, f = KAYNAKLAR[k]
        print(f'== {ad}', flush=True)
        t0 = time.time()
        gecici = os.path.join(a.cikti, '.gecici')
        os.makedirs(gecici, exist_ok=True)
        try:
            p = f(katalog, s, gecici)
            o = ozet(p)
            if o['durum'] == 'hata':
                raise RuntimeError('; '.join(o['mesajlar'][-3:]) or 'veri alınamadı')
            shutil.move(p, os.path.join(a.cikti, os.path.basename(p)))
            for e in o['ekler']:
                shutil.move(os.path.join(gecici, e), os.path.join(a.cikti, e))
            o['sure_sn'] = round(time.time() - t0)
            durum['kaynaklar'][k] = o
            print(f'   {o["il_gosterge"]} il, {o["ilce_gosterge"]} ilçe göstergesi ({o["durum"]})', flush=True)
        except Exception as e:  # noqa: BLE001
            hata += 1
            traceback.print_exc()
            eski = durum['kaynaklar'].get(k, {'kaynak_id': k, 'kaynak': ad})
            eski.update({'son_deneme': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'son_hata': str(e)[:400]})
            eski.setdefault('durum', 'hata')
            durum['kaynaklar'][k] = eski
        finally:
            shutil.rmtree(gecici, ignore_errors=True)
    durum['guncelleme'] = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    with open(dp, 'w', encoding='utf-8') as fh:
        json.dump(durum, fh, ensure_ascii=False, indent=1)
    print(f'Bitti. {len(secili) - hata}/{len(secili)} kaynak başarılı.')
    return 1 if hata == len(secili) else 0


if __name__ == '__main__':
    sys.exit(main())
