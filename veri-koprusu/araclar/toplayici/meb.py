"""MEB Milli Eğitim İstatistikleri — il bazında okul, derslik, öğrenci ve öğretmen sayıları.

Kaynak: https://istatistik.meb.gov.tr (Strateji Geliştirme Başkanlığı)
Her konu sayfası (KurumSayisi, DerslikSayisi, OgrenciSayisi, OgretmenSayisi) bir form içerir:
  egitim_yili_id (yıl listesi sayfada), egitim_kademesi_id (-1 = tümü), okul_turu_id (-1 = tümü), sehir_id[] (1..81)
Form gönderildiğinde sayfa POST /<Konu>/SorguSonucu ile sonuç tablosunu (HTML) alır; toplayıcı da bunu yapar.
Yıl: eğitim-öğretim yılının başladığı yıl (2025 = 2025-2026).
"""
import html as _h
import re

from ortak import Paket, getir, il_plaka, norm, sayi

TABAN = 'https://istatistik.meb.gov.tr'
KONULAR = [
    ('KurumSayisi', 'meb_okul', 'Okul / kurum sayısı', 'Adet', 'Resmî ve özel okul ve kurumlar, tüm eğitim kademeleri.'),
    ('DerslikSayisi', 'meb_derslik', 'Derslik sayısı', 'Adet', 'Tüm eğitim kademeleri.'),
    ('OgrenciSayisi', 'meb_ogrenci', 'Öğrenci sayısı (MEB)', 'Kişi', 'Okul öncesi, ilkokul, ortaokul ve ortaöğretim; örgün eğitim.'),
    ('OgretmenSayisi', 'meb_ogretmen', 'Öğretmen sayısı', 'Kişi', 'Resmî ve özel okullarda görevli öğretmenler.'),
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
        il_yil, ilk = {}, True
        for yid, y in sorted(yl.items(), key=lambda t: t[1]):
            if y < int(ayar.get('en_eski_yil', 2012)):
                continue
            veri = [('egitim_yili_id', yid), ('egitim_kademesi_id', '-1'), ('okul_turu_id', '-1')] + [('sehir_id[]', str(i)) for i in range(1, 82)]
            try:
                r = getir(oturum, f'{TABAN}/{konu}/SorguSonucu', method='POST', data=veri,
                          headers={'X-Requested-With': 'XMLHttpRequest', 'Referer': f'{TABAN}/{konu}/Index'}, timeout=90)
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{ad} {y}: alınamadı ({str(e)[:100]})', hata=True)
                continue
            d = tablo_oku(r.text)
            if ilk:
                print(f'  [{konu} örnek yanıt, {len(r.text)} karakter]\n' + re.sub(r'\s+', ' ', r.text)[:2500], flush=True)
                ilk = False
            if len(d) < 75:
                p.mesaj(f'{ad} {y}: tabloda {len(d)} il bulundu; alınmadı.')
                continue
            il_yil[y] = d
            print(f'  {konu} {y}: {len(d)} il', flush=True)
        p.kodlar.add(kod)
        p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'Eğitim', 'birim': birim, 'kaynak': 'MEB', 'toplanabilir': True, 'ondalik': 0,
                       'aciklama': f'MEB Milli Eğitim İstatistikleri. {ack} Yıl, eğitim-öğretim yılının başladığı yıldır (2025 = 2025-2026).'},
                      il_yil, None, en_az_il=75)
    return p.yaz(klasor) if klasor else p.yaz()
