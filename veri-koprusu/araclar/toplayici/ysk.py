# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Yüksek Seçim Kurulu Açık Veri Portalı — il düzeyinde seçim sonuçları ve katılım.

Kaynak: https://acikveri.ysk.gov.tr (portal verileri herkesin kullanımına açık olarak sunar; kaynak: YSK).
Uç noktalar (portalın kendi arayüzünün kullandığı, giriş gerektirmeyen):
  GET /api/getSecimSandikSonucList?secimId=&secimTuru=&ilId=&…&yurtIciDisi=1&sorguTuru=1
      il başına bir satır (+ "İLLER TOPLAMI"): secmen_SAYISI, oy_KULLANAN_SECMEN_SAYISI, gecerli_OY_TOPLAMI,
      gecersiz_OY_TOPLAMI, partiN_ALDIGI_OY / bagimsizN_ALDIGI_OY …
  GET /api/getSandikSecimSonucBaslikList?secimId=&secimTuru=&bagimsiz=1&yurtIciDisi=1
      sütun adı → parti/aday adı (sira_NO > 0 olanlar)
Yalnızca yurt içi oylar alınır (yurt dışı ve gümrük oyları il değildir).
İlçe düzeyi: aynı uç nokta ilId=<plaka> ile ilçe satırları verir (yerel seçimde belde belediyeleri ayrı satırdır, ilçeye
toplanır). Geçmiş seçimlerin sonucu değişmediği için ilçe toplamları ek dosyada (ysk_ilce_ham.json) saklanır; her çalışmada
yalnızca henüz alınmamış seçimler çekilir (çalışma başına süre sınırı var, kalan seçimler sonraki çalışmada alınır).

Sunum ilkesi (tarafsızlık): her parti ve aday ayrı gösterge olarak verilir; "kazanan" ya da birinci parti
göstergesi üretilmez, sıralamada yön verilmez (yon: notr). Parti adları YSK'daki yazımıyla kalır.
Aynı yıl iki seçim varsa seride yılın son seçimi kullanılır (Haziran–Kasım 2015 → Kasım), açıklamada belirtilir.
"""
import json
import os
import re
import time

from ortak import CIKTI, Paket, getir, il_plaka, ilce_bul, norm

TABAN = 'https://acikveri.ysk.gov.tr'
API = TABAN + '/api/'
BOS = ('ilId=&ilceId=&beldeId=&birimId=&muhtarlikId=&cezaeviId=&sandikTuru=&sandikNoIlk=&sandikNoSon=&ulkeId=&disTemsilcilikId='
       '&gumrukId=&yurtIciDisi=1&sandikRumuzIlk=&sandikRumuzSon=&secimCevresiId=&sandikId=&sorguTuru=1')

# seçim türü kodları (portal): 3 belediye meclisi, 7 halkoylaması, 8 milletvekili, 9 cumhurbaşkanı
# (seri, yıl, seçim kimliği, seçim türü, seçimin adı)
SECIMLER = [
    ('mv', 2011, 7468, 8, '12 Haziran 2011 Milletvekili Genel Seçimi'),
    ('mv', 2015, 14868, 8, '1 Kasım 2015 Milletvekili Genel Seçimi'),
    ('mv', 2018, 16300, 8, '24 Haziran 2018 Milletvekili Genel Seçimi'),
    ('mv', 2023, 20230, 8, '14 Mayıs 2023 Milletvekili Genel Seçimi'),
    ('cb', 2014, 13340, 9, '10 Ağustos 2014 Cumhurbaşkanı Seçimi'),
    ('cb', 2018, 16300, 9, '24 Haziran 2018 Cumhurbaşkanı Seçimi'),
    ('cb', 2023, 20230, 9, '14 Mayıs 2023 Cumhurbaşkanı Seçimi (birinci oylama)'),
    ('cb2', 2023, 20240, 9, '28 Mayıs 2023 Cumhurbaşkanı Seçimi (ikinci oylama)'),
    ('yerel', 2009, 4290, 3, '29 Mart 2009 Mahalli İdareler Genel Seçimi'),
    ('yerel', 2014, 11979, 3, '30 Mart 2014 Mahalli İdareler Genel Seçimi'),
    ('yerel', 2019, 16400, 3, '31 Mart 2019 Mahalli İdareler Genel Seçimi'),
    ('yerel', 2024, 20260, 3, '31 Mart 2024 Mahalli İdareler Genel Seçimi'),
    ('ho', 2010, 6522, 7, '12 Eylül 2010 Halkoylaması'),
    ('ho', 2017, 15575, 7, '16 Nisan 2017 Halkoylaması'),
]
SERI = {
    'mv': ('Milletvekili seçimleri', 'Milletvekili seçimi', 'Haziran 2015 seçimi seride yer almaz; 2015 değeri 1 Kasım 2015 seçimine aittir.'),
    'cb': ('Cumhurbaşkanı seçimleri', 'Cumhurbaşkanı seçimi', '2023 değeri birinci oylamaya aittir; ikinci oylama ayrı göstergedir.'),
    'cb2': ('Cumhurbaşkanı seçimleri', 'Cumhurbaşkanı seçimi ikinci oylama', ''),
    'yerel': ('Yerel seçimler', 'Yerel seçim (belediye meclisi)', 'Yerel seçimde partilerin oyu belediye meclisi üyeliği seçimi sonuçlarından alınır; '
              'bütün illerde yapıldığı için iller karşılaştırılabilir.'),
    'ho': ('Halkoylamaları', 'Halkoylaması', ''),
}
ILCE_SURE = 35 * 60   # ilçe çekimi için çalışma başına en çok süre (saniye)
ESIK = 1.0   # bir parti/aday, serinin en az bir seçiminde Türkiye genelinde %1 ve üzeri oy aldıysa gösterge olur
SECMEN_ONCELIK = ['mv', 'cb', 'yerel', 'ho', 'cb2']


def kod_ad(ad):
    return re.sub(r'[^a-z0-9]+', '_', norm(ad)).strip('_')[:24]


def oran(a, b):
    return round(a / b * 100, 2) if a is not None and b else None


def il_bul(ad):
    """'İSTANBUL', 'İSTANBUL 1. BÖLGE', 'ANKARA-2' → plaka (milletvekili seçiminde büyük iller bölgelere ayrılır)."""
    pl = il_plaka(ad)
    if pl:
        return pl
    w = re.sub(r'[-–/]', ' ', ad).split()
    for n in range(len(w) - 1, 0, -1):
        pl = il_plaka(' '.join(w[:n]))
        if pl:
            return pl
    return None


def ad_duz(ad):
    """YSK adı → gösterge adı: seçenekler Türkçe büyük/küçük harfle, bağımsız toplamı açık adla."""
    a = ' '.join(str(ad).split())
    if norm(a) in ('bagimsiz toplam oy', 'bagimsiz toplam'):
        return 'Bağımsız adaylar (toplam)'
    if norm(a) in ('evet', 'hayir'):
        return {'evet': 'Evet', 'hayir': 'Hayır'}[norm(a)]
    return a


def isle(satirlar, baslik):
    """→ {'il': {plaka: kayıt}, 'tr': kayıt, 'bilinmeyen': [ad]}; kayıt: secmen, oy, gecerli, gecersiz, adlar {ad: oy}.
    Aynı ile düşen satırlar (seçim bölgeleri) toplanır."""
    sutun = [(b['column_NAME'], ad_duz(b['ad'])) for b in baslik if (b.get('sira_NO') or 0) > 0 and b.get('column_NAME')]
    out = {'il': {}, 'tr': None, 'bilinmeyen': []}
    for r in satirlar:
        k = {'secmen': r.get('secmen_SAYISI'), 'oy': r.get('oy_KULLANAN_SECMEN_SAYISI'),
             'gecerli': r.get('gecerli_OY_TOPLAMI'), 'gecersiz': r.get('gecersiz_OY_TOPLAMI'),
             'adlar': {ad: r.get(c) or 0 for c, ad in sutun}}
        ad = str(r.get('il_ADI') or '')
        if 'TOPLAM' in ad.upper():
            out['tr'] = k
            continue
        pl = il_bul(ad)
        if not pl:
            out['bilinmeyen'].append(ad)
            continue
        m = out['il'].get(pl)
        if m is None:
            out['il'][pl] = k
            continue
        for f in ('secmen', 'oy', 'gecerli', 'gecersiz'):
            m[f] = (m[f] or 0) + (k[f] or 0)
        for a, v in k['adlar'].items():
            m['adlar'][a] = m['adlar'].get(a, 0) + v
    return out


def ilce_isle(plaka, satirlar, baslik, adlar):
    """İl sorgusunun ilçe (ve belde) satırları → {ilçe kodu: kayıt}; yalnızca seçili parti/aday adları saklanır."""
    sutun = [(b['column_NAME'], ad_duz(b['ad'])) for b in baslik if (b.get('sira_NO') or 0) > 0 and b.get('column_NAME')]
    sutun = [(c, a) for c, a in sutun if a in adlar]
    out, eslesmeyen = {}, set()
    for r in satirlar:
        ad = str(r.get('ilce_ADI') or '').split(' - ')[0].strip()   # "ŞUHUT - KARAADİLLİ" → belde, ilçeye toplanır
        if not ad or 'TOPLAM' in ad.upper():
            continue
        kod = ilce_bul(plaka, ad)
        if not kod:
            eslesmeyen.add(ad)
            continue
        m = out.setdefault(str(kod), {'secmen': 0, 'oy': 0, 'gecerli': 0, 'gecersiz': 0, 'adlar': {}})
        for f, c in (('secmen', 'secmen_SAYISI'), ('oy', 'oy_KULLANAN_SECMEN_SAYISI'), ('gecerli', 'gecerli_OY_TOPLAMI'), ('gecersiz', 'gecersiz_OY_TOPLAMI')):
            m[f] += r.get(c) or 0
        for c, a in sutun:
            m['adlar'][a] = m['adlar'].get(a, 0) + (r.get(c) or 0)
    return out, eslesmeyen


def topla(katalog, s, klasor=None):
    p = Paket('ysk', 'YSK Açık Veri Portalı seçim sonuçları', TABAN, 'ysk_')
    s.headers.update({'Accept': 'application/json, text/plain, */*', 'Referer': TABAN + '/'})
    veri = {}   # seri -> yıl -> isle() çıktısı
    for seri, yil, sid, tur, ad in SECIMLER:
        try:
            r = getir(s, f'{API}getSecimSandikSonucList?secimId={sid}&secimTuru={tur}&{BOS}', deneme=4, timeout=120)
            b = getir(s, f'{API}getSandikSecimSonucBaslikList?secimId={sid}&secimCevresiId=&ilId=&bagimsiz=1&secimTuru={tur}&yurtIciDisi=1',
                      deneme=4, timeout=60)
            o = isle(r.json(), b.json())
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{ad}: alınamadı ({str(e)[:100]})', True)
            continue
        if len(o['il']) < 75:
            p.mesaj(f'{ad}: yalnızca {len(o["il"])} il bulundu, alınmadı.', True)
            continue
        if o['bilinmeyen']:
            p.mesaj(f'{ad}: ile eşlenemeyen satırlar: {", ".join(o["bilinmeyen"][:8])}', True)
        o['ad'] = ad
        veri.setdefault(seri, {})[yil] = o
        p.mesaj(f'{ad}: {len(o["il"])} il, {len(o["tr"]["adlar"]) if o["tr"] else 0} parti/aday.')

    ortak = {'kategori': 'Seçim', 'kaynak': 'Yüksek Seçim Kurulu', 'kaynak_url': TABAN, 'yon': 'notr', 'tur_kesin': True}

    def yaz(kod, ad, alt, birim, ondalik, toplanabilir, aciklama, f, kaynaklar):
        il_yil, tr_yil = {}, {}
        for yil, o in kaynaklar.items():
            v = {pl: f(k) for pl, k in o['il'].items()}
            v = {pl: x for pl, x in v.items() if x is not None}
            if v:
                il_yil[yil] = v
            if o['tr'] is not None and f(o['tr']) is not None:
                tr_yil[yil] = f(o['tr'])
        if not il_yil:
            return
        g = dict(ortak, kod='ysk_' + kod, ad=ad, alttema=alt, birim=birim, ondalik=ondalik, toplanabilir=toplanabilir,
                 aciklama=aciklama + ' Yalnızca yurt içi oylar. Kaynak: YSK Açık Veri Portalı.')
        p.il_gosterge(g, il_yil, tr_yil, en_az_il=75)

    # kayıtlı seçmen: her yıl için öncelikli seçimden (aynı gün yapılan seçimlerde liste aynıdır)
    secmen = {}
    for seri in SECMEN_ONCELIK:
        for yil, o in (veri.get(seri) or {}).items():
            secmen.setdefault(yil, o)
    yaz('secmen', 'Kayıtlı seçmen sayısı', 'Seçmen ve katılım', 'Seçmen', 0, True,
        'Seçimdeki yurt içi kayıtlı seçmen sayısı (sandık listesinde yazılı seçmen); her yıl o yılın seçiminden.', lambda k: k['secmen'], secmen)

    secilen = {}
    for seri, ys in veri.items():
        alt, ad, notu = SERI[seri]
        yaz(seri + '_katilim', f'{ad} katılım oranı', 'Seçmen ve katılım', '%', 1, False,
            f'Oy kullanan seçmenin kayıtlı seçmene oranı. {notu}'.strip(), lambda k: oran(k['oy'], k['secmen']), ys)
        if seri in ('mv', 'yerel'):
            yaz(seri + '_gecersiz', f'{ad} geçersiz oy oranı', 'Seçmen ve katılım', '%', 1, False,
                f'Geçersiz oyların kullanılan oylara oranı. {notu}'.strip(), lambda k: oran(k['gecersiz'], k['oy']), ys)
        # parti / aday oy oranları: Türkiye genelinde eşiği geçenler
        adlar = {}
        for yil, o in ys.items():
            if not o['tr']:
                continue
            for x, v in o['tr']['adlar'].items():
                if (oran(v, o['tr']['gecerli']) or 0) >= ESIK:
                    adlar.setdefault(x, set()).add(yil)
        secilen[seri] = sorted(adlar)
        kim = 'Aday' if seri in ('cb', 'cb2') else ('Seçenek' if seri == 'ho' else 'Parti')
        for x in sorted(adlar, key=lambda a: norm(a)):
            g_ad = f'{ad} oy oranı: {x}' if seri != 'ho' else f'Halkoylaması: "{x}" oyu oranı'
            yaz(f'{seri}_{kod_ad(x)}', g_ad, alt, '%', 1, False,
                f'{kim} "{x}" için kullanılan oyların geçerli oylara oranı. {notu}'.strip(),
                lambda k, x=x: oran(k['adlar'].get(x), k['gecerli']) if x in k['adlar'] else None, ys)
    ilce(p, s, veri, secilen)
    p.ek('secimler', [{'seri': s_, 'yil': y, 'ad': a} for s_, y, _, _, a in SECIMLER])
    return p.yaz(klasor) if klasor else p.yaz()


def ilce(p, s, veri, secilen):
    """İlçe düzeyi göstergeler: kayıtlı seçmen, katılım, geçersiz oy, parti/aday oy oranları (il düzeyindekilerle aynı)."""
    try:
        ham = json.load(open(os.path.join(CIKTI, 'ysk_ilce_ham.json'), encoding='utf-8'))
    except Exception:  # noqa: BLE001
        ham = {}
    bas = time.time()
    bekleyen = 0
    for seri, yil, sid, tur, ad in SECIMLER:
        anahtar = f'{sid}_{tur}'
        if anahtar in ham or seri not in veri or yil not in veri[seri]:
            continue
        if time.time() - bas > ILCE_SURE:
            bekleyen += 1
            continue
        try:
            baslik = getir(s, f'{API}getSandikSecimSonucBaslikList?secimId={sid}&secimCevresiId=&ilId=&bagimsiz=1&secimTuru={tur}&yurtIciDisi=1',
                           deneme=4, timeout=60).json()
            kayit, eslesmeyen, hata = {}, set(), 0
            for pl in range(1, 82):
                q = BOS.replace('ilId=&', f'ilId={pl}&')
                try:
                    r = getir(s, f'{API}getSecimSandikSonucList?secimId={sid}&secimTuru={tur}&{q}', deneme=4, timeout=120)
                    o, e = ilce_isle(pl, r.json(), baslik, set(secilen.get(seri, [])))
                except Exception:  # noqa: BLE001
                    hata += 1
                    continue
                kayit.update(o)
                eslesmeyen |= {f'{pl}:{x}' for x in e}
            if hata > 3:
                p.mesaj(f'{ad}: ilçe sonuçları {hata} ilde alınamadı; sonraki çalışmada yeniden denenecek.', True)
                continue
            ham[anahtar] = kayit
            p.mesaj(f'{ad}: {len(kayit)} ilçe alındı' + (f'; eşlenemeyen (eski/kaldırılmış ilçe olabilir): {", ".join(sorted(eslesmeyen)[:10])}' if eslesmeyen else '') + '.')
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{ad}: ilçe sonuçları alınamadı ({str(e)[:80]})', True)
    if bekleyen:
        p.mesaj(f'İlçe düzeyi: {bekleyen} seçim süre sınırı nedeniyle sonraki çalışmaya kaldı.')
    p.ek('ilce_ham', ham)

    ortak = {'kategori': 'Seçim', 'kaynak': 'Yüksek Seçim Kurulu', 'kaynak_url': TABAN, 'yon': 'notr', 'tur_kesin': True}

    def yaz(kod, ad, alt, birim, ondalik, top, aciklama, f, yillar):
        d = {}
        for yil, anahtar in yillar.items():
            v = {k: f(x) for k, x in (ham.get(anahtar) or {}).items()}
            v = {k: x for k, x in v.items() if x is not None}
            if v:
                d[yil] = v
        if d:
            g = dict(ortak, kod='ysk_ilce_' + kod, ad=ad, alttema=alt, birim=birim, ondalik=ondalik, toplanabilir=top,
                     aciklama=aciklama + ' Yalnızca yurt içi oylar. Kaynak: YSK Açık Veri Portalı.')
            p.ilce_gosterge(g, d, en_az=300)

    anahtarlar = {}
    for seri, yil, sid, tur, _ in SECIMLER:
        anahtarlar.setdefault(seri, {})[yil] = f'{sid}_{tur}'
    secmen = {}
    for seri in SECMEN_ONCELIK:
        for yil, a in anahtarlar.get(seri, {}).items():
            if seri != 'yerel':   # yerel seçimde belediye meclisi seçmeni köyleri kapsamaz
                secmen.setdefault(yil, a)
    yaz('secmen', 'Kayıtlı seçmen sayısı', 'Seçmen ve katılım', 'Seçmen', 0, True,
        'İlçedeki yurt içi kayıtlı seçmen sayısı; her yıl o yılın genel seçiminden.', lambda k: k['secmen'] or None, secmen)
    yerel_not = (' İlçe düzeyinde belediye meclisi sonuçları belediye sınırları içindeki seçmeni kapsar; büyükşehir dışındaki illerde '
                 'köy seçmeni bu seçimde oy kullanmaz.')
    for seri, ys in anahtarlar.items():
        alt, ad, notu = SERI[seri]
        ek = yerel_not if seri == 'yerel' else ''
        yaz(seri + '_katilim', f'{ad} katılım oranı', 'Seçmen ve katılım', '%', 1, False,
            f'Oy kullanan seçmenin kayıtlı seçmene oranı. {notu}{ek}'.strip(), lambda k: oran(k['oy'], k['secmen']), ys)
        if seri in ('mv', 'yerel'):
            yaz(seri + '_gecersiz', f'{ad} geçersiz oy oranı', 'Seçmen ve katılım', '%', 1, False,
                f'Geçersiz oyların kullanılan oylara oranı. {notu}{ek}'.strip(), lambda k: oran(k['gecersiz'], k['oy']), ys)
        for x in secilen.get(seri, []):
            g_ad = f'{ad} oy oranı: {x}' if seri != 'ho' else f'Halkoylaması: "{x}" oyu oranı'
            yaz(f'{seri}_{kod_ad(x)}', g_ad, alt, '%', 1, False, f'"{x}" için kullanılan oyların geçerli oylara oranı. {notu}{ek}'.strip(),
                lambda k, x=x: oran(k['adlar'].get(x), k['gecerli']) if x in k['adlar'] else None, ys)
