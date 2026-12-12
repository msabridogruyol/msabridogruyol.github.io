# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Çevre, Şehircilik ve İklim Değişikliği Bakanlığı — Sürekli İzleme Merkezi (SİM) hava kalitesi istasyonları.

Kaynak: https://sim.csb.gov.tr/STN/STN_Report/StationDataDownloadNew (İstasyon Veri İndirme raporu)
Site yurt dışından gelen bağlantılara kapalıdır (GitHub sunucularından bağlantı zaman aşımına uğrar); bu nedenle
bilgisayarda çalışan toplayıcıyla (yerel.py, VeriKoprusuToplayici.exe) çekilir.
  GET  /STN/STN_Report/StationDataDownloadNew          sayfa: form doğrulama anahtarı (__RequestVerificationToken) ve çerez
  GET  /STN/STN_Report/StationDataDownloadNewDefaults  istasyon listesi (id, ad, il kimliği) ve il listesi
  POST /STN/STN_Report/StationDataDownloadNewData       istasyon başına günlük ortalamalar (DataPeriods=16), çok yıllık tek istek

İl değeri: yıl içinde günlerin en az %75'inde ölçüm bulunan istasyonların yıllık ortalamalarının ortalaması
(AB ve DSÖ değerlendirmelerinde kullanılan kapsama eşiği). Ölçümü yetersiz istasyonlar o yıl için hesaba katılmaz.
PM10 aşım günü: günlük ortalamanın 50 µg/m³'ü (Türkiye ve AB günlük sınır değeri) aştığı gün sayısı, istasyonların ortalaması.
"""
import datetime as _dt
import re
import time
from collections import defaultdict

from ortak import Paket, getir, il_plaka

TABAN = 'https://sim.csb.gov.tr'
SAYFA = TABAN + '/STN/STN_Report/StationDataDownloadNew'
PARAM = ['PM10', 'PM25', 'NO2', 'SO2']
GOSTERGE = [
    ('hava_pm10', 'PM10', 'PM10 yıllık ortalaması', 'İnce partikül madde (10 mikrondan küçük).'),
    ('hava_pm25', 'PM25', 'PM2,5 yıllık ortalaması', 'Çok ince partikül madde (2,5 mikrondan küçük); sağlık açısından en zararlı kirletici.'),
    ('hava_no2', 'NO2', 'NO2 yıllık ortalaması', 'Azot dioksit; büyük ölçüde trafik kaynaklı.'),
    ('hava_so2', 'SO2', 'SO2 yıllık ortalaması', 'Kükürt dioksit; kömür ve fuel-oil yakımı kaynaklı.'),
]
ESIK = 0.75
PM10_GUNLUK = 50.0


def anahtar(html):
    m = re.search(r'name="__RequestVerificationToken"[^>]*value="([^"]+)"', html) or re.search(r'value="([^"]+)"[^>]*name="__RequestVerificationToken"', html)
    return m.group(1) if m else None


def istasyonlar(d):
    """Varsayılanlar yanıtından [(istasyon kimliği, ad, plaka)]."""
    o = d.get('Object') or d
    sehir = {c['Id']: il_plaka(c['Name']) for c in o.get('CityId') or []}
    out = []
    for s in o.get('StationIds') or []:
        pl = sehir.get(s.get('CityId'))
        if pl:
            out.append((s['id'], s.get('Name') or s.get('Station_Title') or '', pl))
    return out


def yillik(veri):
    """Günlük kayıtlardan {parametre: {yıl: (ortalama, gün sayısı, aşım günü)}} (yeterli kapsamı olan yıllar)."""
    gun = defaultdict(lambda: defaultdict(list))
    for r in veri:
        y = int(str(r.get('ReadTime', ''))[:4] or 0)
        if not y:
            continue
        for p in PARAM:
            v = r.get(p)
            if isinstance(v, (int, float)) and v >= 0:
                gun[p][y].append(float(v))
    out = defaultdict(dict)
    for p, yv in gun.items():
        for y, vs in yv.items():
            n_gun = 366 if _dt.date(y, 12, 31).timetuple().tm_yday == 366 else 365
            if len(vs) >= ESIK * n_gun:
                out[p][y] = (sum(vs) / len(vs), len(vs), sum(1 for v in vs if v > PM10_GUNLUK))
    return out


def il_degerleri(istasyon_yillik):
    """{(plaka, istasyon): yillik()} → {kod: {yıl: {plaka: değer}}}"""
    top = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))
    for (pl, _), d in istasyon_yillik.items():
        for kod, p, _, _ in GOSTERGE:
            for y, (ort, _, asim) in d.get(p, {}).items():
                top[kod][y][pl].append(ort)
                if p == 'PM10':
                    top['hava_pm10_asim'][y][pl].append(asim)
    return {k: {y: {pl: sum(v) / len(v) for pl, v in m.items()} for y, m in yv.items()} for k, yv in top.items()}


def topla(katalog, s, klasor=None):
    p = Paket('hava', 'Çevre, Şehircilik ve İklim Değişikliği Bakanlığı — Hava Kalitesi İzleme (SİM)', SAYFA, 'hava_')
    ayar = katalog.get('hava') or {}
    ilk, son = int(ayar.get('ilk_yil', 2015)), _dt.date.today().year - 1
    r = getir(s, SAYFA, timeout=60)
    tok = anahtar(r.text)
    if not tok:
        raise RuntimeError('SİM sayfasında form doğrulama anahtarı bulunamadı (site yapısı değişmiş olabilir).')
    d = getir(s, TABAN + '/STN/STN_Report/StationDataDownloadNewDefaults', timeout=60, headers={'X-Requested-With': 'XMLHttpRequest'}).json()
    ist = istasyonlar(d)
    if len(ist) < 100:
        raise RuntimeError(f'İstasyon listesi eksik ({len(ist)} istasyon).')
    p.mesaj(f'{len(ist)} istasyon, {len({x[2] for x in ist})} il; {ilk}–{son} günlük veri.')
    sonuc, hata = {}, 0
    for i, (sid, ad, pl) in enumerate(ist, 1):
        form = [('__RequestVerificationToken', tok), ('StationType', '1'), ('StationIds', sid)] + [('Parameters', x) for x in PARAM] + \
               [('DataPeriods', '16'), ('StartDateTime', f'01.01.{ilk} 00:00'), ('EndDateTime', f'31.12.{son} 23:59')]
        try:
            rr = getir(s, TABAN + '/STN/STN_Report/StationDataDownloadNewData', method='POST', data=form, timeout=120,
                       headers={'X-Requested-With': 'XMLHttpRequest', 'Referer': SAYFA})
            j = rr.json()
            if not j.get('Result'):
                raise RuntimeError(str(j.get('Message'))[:80])
            sonuc[(pl, sid)] = yillik((j.get('Object') or {}).get('Data') or [])
        except Exception as e:  # noqa: BLE001
            hata += 1
            if hata <= 5:
                p.mesaj(f'{ad}: alınamadı ({str(e)[:80]})')
        if i % 50 == 0:
            print(f'  {i}/{len(ist)} istasyon', flush=True)
        time.sleep(0.2)
    if hata:
        p.mesaj(f'{hata} istasyonun verisi alınamadı.', hata > len(ist) // 10)
    veri = il_degerleri(sonuc)
    ortak = {'kategori': 'Çevre', 'alttema': 'Hava kalitesi', 'birim': 'µg/m³', 'ondalik': 1, 'toplanabilir': False, 'tur_kesin': True,
             'yon': 'dusuk_iyi', 'kaynak': 'Çevre, Şehircilik ve İklim Değişikliği Bakanlığı (SİM)'}
    not_ = (' İl değeri, yılın en az %75\'inde ölçüm yapan istasyonların yıllık ortalamalarının ortalamasıdır; istasyonların '
            'yeri (trafik, sanayi, kent arka planı) il değerini etkiler.')
    for kod, _, ad, ack in GOSTERGE:
        if kod in veri:
            p.il_gosterge(dict(ortak, kod=kod, ad=ad, aciklama=ack + not_), veri[kod], en_az_il=45)
    if 'hava_pm10_asim' in veri:
        p.il_gosterge(dict(ortak, kod='hava_pm10_asim', ad='PM10 günlük sınır değerinin aşıldığı gün', birim='Gün', ondalik=0,
                           aciklama='Günlük PM10 ortalamasının 50 µg/m³ sınır değerini aştığı gün sayısı (istasyonların ortalaması); '
                                    'AB mevzuatında yılda en çok 35 güne izin verilir.' + not_), veri['hava_pm10_asim'], en_az_il=45)
    return p.yaz(klasor) if klasor else p.yaz()
