# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""MEB Milli Eğitim İstatistikleri — il bazında okul, derslik, öğrenci ve öğretmen sayıları.

Kaynak: https://istatistik.meb.gov.tr (Strateji Geliştirme Başkanlığı)
Her konu sayfası (KurumSayisi, DerslikSayisi, OgrenciSayisi, OgretmenSayisi) bir form içerir:
  egitim_yili_id (yıl listesi sayfada), egitim_kademesi_id (-1 = tümü), okul_turu_id (-1 = tümü), sehir_id[] (1..81)
Form gönderildiğinde sayfa POST /<Konu>/SorguSonucu ile sonuç tablosunu (HTML) alır; toplayıcı da bunu yapar.
Yıl: eğitim-öğretim yılının başladığı yıl (2025 = 2025-2026).
"""
import html as _h
import re

from ortak import Paket, getir, il_plaka, norm, sayi, turkiye_mi

TABAN = 'https://istatistik.meb.gov.tr'
KONULAR = [
    ('KurumSayisi', 'meb_okul', 'Okul / kurum sayısı', 'Adet', 'Resmî ve özel okul ve kurumlar, tüm eğitim kademeleri.'),
    ('DerslikSayisi', 'meb_derslik', 'Derslik sayısı', 'Adet', 'Tüm eğitim kademeleri.'),
    ('OgrenciSayisi', 'meb_ogrenci', 'Öğrenci sayısı – Toplam', 'Kişi', 'Okul öncesi, ilkokul, ortaokul ve ortaöğretim; örgün eğitim.'),
    ('OgretmenSayisi', 'meb_ogretmen', 'Öğretmen sayısı – Toplam', 'Kişi', 'Resmî ve özel okullarda görevli öğretmenler.'),
]


def yillar(html):
    """{egitim_yili_id: başlangıç yılı}"""
    m = re.search(r'<select[^>]*name="egitim_yili_id"[^>]*>(.*?)</select>', html, re.S | re.I)
    out = {}
    for v, t in re.findall(r'<option[^>]*value="(\d+)"[^>]*>\s*(\d{4})\s*-\s*\d{4}', m.group(1) if m else '', re.I):
        out[v] = int(t)
    return out


def tablo_oku(html):
    """Sonuç HTML'indeki tablodan {plaka: değer}. Başlıkta 'toplam' geçen sütun, yoksa son sayısal sütun alınır."""
    html = _h.unescape(html)
    out, toplam_sutun = {}, None
    for tablo in re.findall(r'<table.*?</table>', html, re.S | re.I):
        satirlar = re.findall(r'<tr.*?</tr>', tablo, re.S | re.I)
        for tr in satirlar:
            hucreler = [re.sub(r'<[^>]+>', ' ', h).strip() for h in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', tr, re.S | re.I)]
            hucreler = [re.sub(r'\s+', ' ', h) for h in hucreler]
            if not hucreler:
                continue
            if toplam_sutun is None and any(norm(h).startswith('toplam') for h in hucreler[1:]):
                toplam_sutun = next(i for i, h in enumerate(hucreler) if i and norm(h).startswith('toplam'))
                continue
            p = il_plaka(hucreler[0])
            if not p:
                continue
            sayilar = [(i, sayi(h.replace('.', ''))) for i, h in enumerate(hucreler[1:], 1)]
            sayilar = [(i, v) for i, v in sayilar if v is not None]
            if not sayilar:
                continue
            v = dict(sayilar).get(toplam_sutun) if toplam_sutun else None
            out[p] = v if v is not None else sayilar[-1][1]
    return out


def secenekler(html):
    """<select> yanıtından [(değer, metin)] (Seçiniz hariç)."""
    out = []
    for v, t in re.findall(r'<option[^>]*value="(-?\d+)"[^>]*>(.*?)</option>', _h.unescape(html), re.S | re.I):
        if v != '-1':
            out.append((v, re.sub(r'\s+', ' ', t).strip()))
    return out


def toplam_turu(turler):
    """Okul türü listesinden kademenin toplamını veren seçenek (ör. 'Okul Öncesi Toplam'); yoksa '-1'."""
    t = [v for v, ad in turler if 'toplam' in norm(ad)]
    return t[0] if t else '-1'


# Okullaşma oranı: kademe adı (MEB'deki) -> (kod eki, gösterge adı)
OKULLASMA = [
    ('okul oncesi 5 yas', 'okuloncesi5', 'Okul öncesi (5 yaş)'),
    ('ilkokul', 'ilkokul', 'İlkokul'),
    ('ortaokul', 'ortaokul', 'Ortaokul'),
    ('ortaogretim lise', 'lise', 'Ortaöğretim (lise)'),
]


def okullasma_oku(html):
    """Okullaşma sonucu: satır '# | Şehir | Brüt T | Brüt E | Brüt K | Net T | Net E | Net K'.
    {'il': {plaka: (net_toplam, net_kadin)}, 'tr': (net_toplam, net_kadin)}"""
    html = _h.unescape(html)
    out = {'il': {}, 'tr': None}
    for tr in re.findall(r'<tr.*?</tr>', html, re.S | re.I):
        h = [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', x)).strip() for x in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', tr, re.S | re.I)]
        if len(h) < 8:
            continue
        ad, sayilar = h[1], [sayi(x.replace('.', '').replace(',', '.')) if x else None for x in h[2:8]]
        if sayilar[3] is None:
            continue
        deger = (sayilar[3], sayilar[5])
        if turkiye_mi(ad):
            out['tr'] = deger
        else:
            pl = il_plaka(ad)
            if pl:
                out['il'][pl] = deger
    return out


def okullasma(p, oturum, en_eski):
    """MEB net okullaşma oranları (toplam ve kızlar), kademe kademe, il bazında."""
    try:
        sayfa = getir(oturum, f'{TABAN}/OkullasmaOrani/Index').text
    except Exception as e:  # noqa: BLE001
        p.mesaj(f'Okullaşma oranı: sayfa açılamadı ({str(e)[:100]})', hata=True)
        return
    seri = {}  # ek -> {'t': {yil: {pl: v}}, 'k': {...}, 'trt': {yil: v}, 'trk': {...}}
    for yid, y in sorted(yillar(sayfa).items(), key=lambda t: t[1]):
        if y < en_eski:
            continue
        try:
            sev = secenekler(getir(oturum, f'{TABAN}/OkullasmaOrani/EgitimSeviyesi', params={'egitim_yili_id': yid}).text)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'Okullaşma {y}: seviye listesi alınamadı ({str(e)[:80]})', hata=True)
            continue
        for sid, sad in sev:
            hedef = [o for o in OKULLASMA if norm(sad) == o[0]]
            if not hedef:
                continue
            ek = hedef[0][1]
            try:
                r = getir(oturum, f'{TABAN}/OkullasmaOrani/SorguSonucu', method='POST', data={'egitim_yili_id': yid, 'egitim_seviyesi_id': sid},
                          headers={'X-Requested-With': 'XMLHttpRequest', 'Referer': f'{TABAN}/OkullasmaOrani/Index'}, timeout=90)
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'Okullaşma {y} {sad}: alınamadı ({str(e)[:60]})', hata=True)
                continue
            d = okullasma_oku(r.text)
            if len(d['il']) < 75:
                p.mesaj(f'Okullaşma {y} {sad}: {len(d["il"])} il okundu, atlandı.')
                continue
            s = seri.setdefault(ek, {'t': {}, 'k': {}, 'trt': {}, 'trk': {}})
            s['t'][y] = {pl: v[0] for pl, v in d['il'].items()}
            s['k'][y] = {pl: v[1] for pl, v in d['il'].items() if v[1] is not None}
            if d['tr']:
                s['trt'][y], s['trk'][y] = d['tr']
    for _, ek, ad in OKULLASMA:
        s = seri.get(ek)
        if not s:
            continue
        for alt, nad, tr in (('t', f'Net okullaşma oranı – {ad}', 'trt'), ('k', f'Net okullaşma oranı (kızlar) – {ad}', 'trk')):
            kod = p.kod('okullasma', ek, alt)
            p.kodlar.add(kod)
            p.il_gosterge({'kod': kod, 'ad': nad, 'kategori': 'Eğitim', 'alttema': 'Okullaşma', 'birim': '%', 'kaynak': 'MEB', 'toplanabilir': False,
                           'yon': 'yuksek_iyi', 'ondalik': 1,
                           'aciklama': 'MEB Milli Eğitim İstatistikleri. Net okullaşma oranı: kademenin teorik yaş grubundaki öğrencilerin aynı yaş grubundaki toplam nüfusa oranı. Yıl, eğitim-öğretim yılının başladığı yıldır (2025 = 2025-2026).'},
                          s[alt], s[tr] or None, en_az_il=75)


def topla(katalog, oturum, klasor=None):
    p = Paket('meb', 'MEB Milli Eğitim İstatistikleri', TABAN, 'meb_')
    ayar = katalog.get('meb', {})
    for konu, kod, ad, birim, ack in KONULAR:
        try:
            sayfa = getir(oturum, f'{TABAN}/{konu}/Index').text
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{ad}: sayfa açılamadı ({str(e)[:100]})', hata=True)
            continue
        yl = yillar(sayfa)
        il_yil, kademe_yil, ilk = {}, {}, True
        for yid, y in sorted(yl.items(), key=lambda t: t[1]):
            if y < int(ayar.get('en_eski_yil', 2012)):
                continue
            try:
                kademeler = secenekler(getir(oturum, f'{TABAN}/{konu}/EgitimKademesi', params={'egitim_yili_id': yid}).text)
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{ad} {y}: kademe listesi alınamadı ({str(e)[:80]})', hata=True)
                continue
            toplam, eksik = {}, []
            for kid, kad in kademeler:
                try:
                    tur = toplam_turu(secenekler(getir(oturum, f'{TABAN}/{konu}/OkulTuru', params={'egitim_kademesi_id': kid}).text))
                    veri = [('egitim_yili_id', yid), ('egitim_kademesi_id', kid), ('okul_turu_id', tur)] + [('sehir_id[]', str(i)) for i in range(1, 82)]
                    r = getir(oturum, f'{TABAN}/{konu}/SorguSonucu', method='POST', data=veri,
                              headers={'X-Requested-With': 'XMLHttpRequest', 'Referer': f'{TABAN}/{konu}/Index'}, timeout=90)
                except Exception as e:  # noqa: BLE001
                    eksik.append(f'{kad} ({str(e)[:60]})')
                    continue
                if ilk:
                    print(f'  [{konu} {y} {kad} örnek yanıt, {len(r.text)} karakter]\n' + re.sub(r'\s+', ' ', r.text)[:2500], flush=True)
                    ilk = False
                d = tablo_oku(r.text)
                if len(d) < 75:
                    eksik.append(f'{kad} ({len(d)} il)')
                    continue
                kademe_yil.setdefault(kad, {})[y] = d
                for pl, v in d.items():
                    toplam[pl] = toplam.get(pl, 0) + v
            if eksik:
                p.mesaj(f'{ad} {y}: eksik kademeler: ' + ', '.join(eksik), hata=bool(toplam))
            if len(toplam) >= 75 and not eksik:
                il_yil[y] = toplam
                print(f'  {konu} {y}: {len(toplam)} il, {len(kademeler)} kademe', flush=True)
        p.kodlar.add(kod)
        p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'Eğitim', 'birim': birim, 'kaynak': 'MEB', 'toplanabilir': True, 'ondalik': 0,
                       'aciklama': f'MEB Milli Eğitim İstatistikleri. {ack} Kademelerin toplamı. Yıl, eğitim-öğretim yılının başladığı yıldır (2025 = 2025-2026).'},
                      il_yil, None, en_az_il=75)
        if konu in ('OgrenciSayisi', 'OgretmenSayisi'):
            for kad, ky in kademe_yil.items():
                kk = p.kod(kod, kad)
                p.il_gosterge({'kod': kk, 'ad': f'{ad.replace(" – Toplam", "")} – {kad}', 'kategori': 'Eğitim', 'birim': birim, 'kaynak': 'MEB',
                               'toplanabilir': True, 'ondalik': 0,
                               'aciklama': f'MEB Milli Eğitim İstatistikleri, {kad}. Yıl, eğitim-öğretim yılının başladığı yıldır.'},
                              ky, None, en_az_il=75)
    okullasma(p, oturum, int(ayar.get('en_eski_yil', 2012)))
    return p.yaz(klasor) if klasor else p.yaz()
