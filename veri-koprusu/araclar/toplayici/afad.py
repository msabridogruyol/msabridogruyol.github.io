# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""AFAD deprem kataloğu — il ve ilçe bazında yıllık deprem sayısı ve en büyük deprem (M ≥ 4).

Uç nokta (sayfanın kendi kullandığı): POST https://deprem.afad.gov.tr/EventData/GetEventsByFilterForInstrumental
  gövde: {"EventSearchFilterList": [{"FilterType": 1..4 enlem/boylam kutusu}, {"FilterType": 11, büyüklük alt sınırı},
          {"FilterType": 8, başlangıç}, {"FilterType": 9, bitiş}], "Skip", "Take", "SortDescriptor"}
  yanıt: {"eventList": [{eventDate, latitude, longitude, magnitude, location: "İlçe (İl)", ...}], "totalCount"?}
Yer, AFAD'ın verdiği "İlçe (İl)" adından eşleştirilir; yer adı olmayan eski kayıtlarda koordinata en yakın ilçe
merkezi (30 km içinde) kullanılır. Denizdeki ya da yurt dışındaki depremler alınmaz.
"""
import datetime as dt
import re
import time

from ortak import Paket, getir, ilce_bul, il_plaka, norm

TABAN = 'https://deprem.afad.gov.tr'
UC = TABAN + '/EventData/GetEventsByFilterForInstrumental'


def govde(bas, son, mag, skip, take=500):
    return {'EventSearchFilterList': [{'FilterType': 1, 'Value': '35.5'}, {'FilterType': 2, 'Value': '42.5'},
                                      {'FilterType': 3, 'Value': '25.5'}, {'FilterType': 4, 'Value': '45.0'},
                                      {'FilterType': 11, 'Value': str(mag)},
                                      {'FilterType': 8, 'Value': bas + 'T00:00:00.000Z'}, {'FilterType': 9, 'Value': son + 'T23:59:59.000Z'}],
            'Skip': skip, 'Take': take, 'SortDescriptor': {'field': 'eventDate', 'dir': 'asc'}}


def yer(location):
    """'Saimbeyli (Adana)' -> (plaka, ilçeKod); 'Adana' gibi yalnız il -> (plaka, None); bulunamazsa (None, None)."""
    if '[' in (location or '') or re.search(r'deniz|korfez|golu$', norm(location or '')):
        return None, None  # denizde, körfezde ya da kıyıdan uzaklıkla verilen depremler
    m = re.match(r'^\s*(.+?)\s*\((.+?)\)\s*$', location or '')
    if m:
        p = il_plaka(m.group(2))
        if p:
            return p, ilce_bul(p, m.group(1))
        return None, None
    p = il_plaka(location or '')
    return (p, None) if p else (None, None)


_MERKEZ = None


def en_yakin_ilce(lat, lon, sinir_km=30):
    """Yer adı olmayan (eski) kayıtlar için: en yakın ilçe merkezi, en fazla sinir_km uzaklıkta."""
    import json
    import math
    import os
    global _MERKEZ
    if _MERKEZ is None:
        _MERKEZ = {int(k): v for k, v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ilce_merkezleri.json'), encoding='utf-8')).items()}
    if lat is None or lon is None:
        return None, None
    k = math.cos(math.radians(lat))
    en, ek = None, 1e9
    for kod, (x, y) in _MERKEZ.items():
        d = ((x - lon) * k) ** 2 + (y - lat) ** 2
        if d < ek:
            en, ek = kod, d
    if en is None or math.sqrt(ek) * 111 > sinir_km:
        return None, None
    return en // 1000, en


def yil_olaylari(oturum, yil, mag):
    out, skip = [], 0
    son = f'{yil}-12-31' if yil < dt.date.today().year else dt.date.today().isoformat()
    while True:
        j = None
        for i in range(6):
            r = getir(oturum, UC, method='POST', json=govde(f'{yil}-01-01', son, mag, skip),
                      headers={'Referer': TABAN + '/event-instrumental', 'Content-Type': 'application/json',
                               'Accept': 'application/json, text/plain, */*', 'Origin': TABAN}, timeout=90)
            try:
                j = r.json()
                break
            except ValueError:
                print(f'    {yil}: JSON değil (HTTP {r.status_code}): {r.text[:200]!r}', flush=True)
                time.sleep(45 * (i + 1) if r.status_code == 429 else 15 * (i + 1))
                try:
                    getir(oturum, TABAN + '/Session/Init')
                except Exception:  # noqa: BLE001
                    pass
        if j is None:
            raise RuntimeError('servis JSON döndürmedi')
        lst = j.get('eventList') or []
        out += lst
        if len(lst) < 500:
            break
        skip += 500
        time.sleep(5)
    return out


def topla(katalog, oturum, klasor=None):
    p = Paket('afad', 'AFAD Deprem Kataloğu', TABAN + '/event-instrumental', 'afad_')
    ayar = katalog.get('afad', {})
    mag = float(ayar.get('en_kucuk_buyukluk', 4.0))
    try:
        getir(oturum, TABAN + '/Session/Init')
    except Exception:  # noqa: BLE001
        pass
    bu_yil = dt.date.today().year
    sayi_il, sayi_ilce, enb_il, enb_ilce = {}, {}, {}, {}
    eslesmeyen = set()
    for y in range(int(ayar.get('en_eski_yil', 2000)), bu_yil):
        try:
            olaylar = yil_olaylari(oturum, y, mag)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{y}: alınamadı ({str(e)[:120]})', hata=True)
            continue
        si, sc, ei, ec = {pl: 0 for pl in range(1, 82)}, {}, {}, {}
        if y == int(ayar.get('en_eski_yil', 2000)) and olaylar:
            print('    örnek olaylar: ' + ' | '.join(f"{o.get('location')!r} {o.get('eventType')!r} {o.get('province')!r} {o.get('district')!r}" for o in olaylar[:6]), flush=True)
        for o in olaylar:
            if norm(o.get('eventType') or 'deprem') not in ('deprem', 'earthquake'):
                continue
            loc = (o.get('location') or '').strip()
            pl, k = yer(loc)
            if not pl and o.get('province'):
                pl = il_plaka(o['province'])
                k = ilce_bul(pl, o['district']) if pl and o.get('district') else None
            if not pl and loc in ('', '-'):  # eski kayıtlarda yer adı yok: koordinattan en yakın ilçe merkezi
                pl, k = en_yakin_ilce(o.get('latitude'), o.get('longitude'))
            if not pl:
                eslesmeyen.add(re.sub(r'\s*\(.*', '', o.get('location') or '')[:30])
                continue
            mg = o.get('magnitude') or 0
            si[pl] += 1
            ei[pl] = max(ei.get(pl, 0), mg)
            if k:
                sc[k] = sc.get(k, 0) + 1
                ec[k] = max(ec.get(k, 0), mg)
        sayi_il[y], enb_il[y] = si, ei
        sayi_ilce[y], enb_ilce[y] = sc, ec
        print(f'  {y}: {len(olaylar)} olay, {sum(si.values())} il eşleşti', flush=True)
        time.sleep(6)
    if not sayi_il:
        raise RuntimeError('AFAD deprem kataloğundan veri alınamadı.')
    p.mesaj(f'Deniz, yurt dışı ya da adı eşleşmeyen yerler (alınmadı): {len(eslesmeyen)} farklı yer.')
    ack = f'AFAD deprem kataloğu, büyüklüğü {mag:g} ve üzeri depremler. Yer, AFAD\'ın verdiği ilçe-il adından eşleştirilir (yer adı olmayan eski kayıtlarda koordinata en yakın ilçe merkezi, yaklaşık); denizdeki depremler dahil değildir.'
    g = {'kod': 'afad_deprem', 'ad': f'Deprem sayısı (M≥{mag:g})', 'kategori': 'Çevre', 'birim': 'Adet', 'kaynak': 'AFAD',
         'toplanabilir': True, 'ondalik': 0, 'aciklama': ack}
    p.kodlar.add(g['kod'])
    p.il_gosterge(dict(g), sayi_il, None, en_az_il=75)
    p.ilce_gosterge(dict(g, kod='afad_ilce_deprem', aciklama=ack + ' Yalnızca o yıl deprem olan ilçeler.'), sayi_ilce, en_az=1)
    e = {'kod': 'afad_en_buyuk', 'ad': 'Yılın en büyük depremi', 'kategori': 'Çevre', 'birim': 'Mw', 'kaynak': 'AFAD',
         'toplanabilir': False, 'ondalik': 1, 'aciklama': ack + ' Yıl içinde il sınırında kaydedilen en büyük deprem.'}
    p.kodlar.add(e['kod'])
    p.il_gosterge(dict(e), enb_il, None, en_az_il=1)
    return p.yaz(klasor) if klasor else p.yaz()
