# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""DHMİ havalimanı istatistikleri — il düzeyinde yolcu ve yük trafiği.

Kaynak: https://www.dhmi.gov.tr/Sayfalar/Istatistikler.aspx. Sayfa yıl seçimini ASP.NET geri gönderimiyle
(__doPostBack) değiştirir; her yıl için "ARALIK SONU" satırındaki "Tümünü İndir" Excel'i alınır.
Excel'de "YOLCU" ve "YÜK" sayfaları: havalimanı | önceki yıl (iç, dış, toplam) | o yıl (iç, dış, toplam) | değişim.
Havalimanları ile eşlenir (Ordu-Giresun Ordu'ya, Rize-Artvin Rize'ye, Çukurova Mersin'e yazılır).
Havalimanı olmayan illerin değeri 0'dır (yolcu trafiği yoktur).
"""
import html as _h
import re

from ortak import Paket, excel_sayfalar, getir, hucre_metin, iller, norm, sayi

SAYFA = 'https://www.dhmi.gov.tr/Sayfalar/Istatistikler.aspx'
TABAN = 'https://www.dhmi.gov.tr'
# adında il adı geçmeyen havalimanları
OZEL = [('dalaman', 48), ('milas', 48), ('bodrum', 48), ('gazipasa', 7), ('alanya', 7), ('cukurova', 33), ('kapadokya', 50),
        ('merzifon', 5), ('zafer', 43), ('gokceada', 17), ('ordu giresun', 52), ('rize artvin', 53), ('gap', 63),
        ('sabiha', 34), ('ataturk', 34), ('esenboga', 6), ('adnan menderes', 35), ('cengiz topel', 41), ('corlu', 59)]


def havalimani_il(ad):
    n = norm(re.sub(r'\(.*?\)', ' ', ad))
    if not n or re.search(r'toplam|genel|transit|direk|isaretli|revize', n):
        return None
    _, m = iller()
    k = n.split(' ')
    for uz in (2, 1):   # önce adın başındaki il adı ("Tekirdağ Çorlu Atatürk" İstanbul sayılmasın)
        if ' '.join(k[:uz]) in m:
            return m[' '.join(k[:uz])]
    for anahtar, pl in OZEL:
        if re.search(r'(^| )' + anahtar + r'( |$)', n):
            return pl
    return None


def form_alanlari(html):
    out = {}
    for m in re.finditer(r'<input type="hidden" name="([^"]+)" id="[^"]*" value="([^"]*)"', html):
        out[m.group(1)] = _h.unescape(m.group(2))
    sec = re.search(r'<select name="([^"]+ddlyil)"', html)
    yillar = [int(y) for y in re.findall(r'<option[^>]*value="(20\d\d)"', html)]
    return out, (sec.group(1) if sec else None), sorted(set(yillar), reverse=True)


def aralik_eki(html):
    """'ARALIK SONU' satırındaki 'Tümünü İndir' Excel adresi."""
    i = html.find('ARALIK SONU')
    if i < 0:
        return None
    m = re.search(r'href="([^"]*Attachments/(\d+)/)[^"]*"', html[i:i + 4000])
    return (TABAN + m.group(1) if m.group(1).startswith('/') else m.group(1)) + 'T%C3%9CM%C3%9C.xlsx' if m else None


def oku(icerik):
    """{'yolcu'|'yolcu_dis'|'yuk': {yıl: {plaka: değer}}}, eşleşmeyen havalimanları"""
    out, eslesmeyen = {}, set()
    for ad, rows in excel_sayfalar(icerik, 'a.xlsx'):
        a = norm(ad)
        tur = 'yolcu' if a.startswith('yolcu') else 'yuk' if a.startswith('yuk') else None
        if not tur:
            continue
        bas = next((i for i, r in enumerate(rows[:6]) if r and norm(hucre_metin(r[0])).startswith('havalimanlari')), None)
        if bas is None:
            continue
        ust = [norm(hucre_metin(c)) for c in rows[bas]]
        yillar = []   # (yıl, toplam sütunu, dış hat sütunu)
        for i, c in enumerate(ust):
            y = re.match(r'^(20\d\d) (yili|yil|aralik)', c)
            if y:
                yillar.append((int(y.group(1)), i + 2, i + 1))
        for r in rows[bas + 2:]:
            if not r or not r[0]:
                continue
            ad0 = hucre_metin(r[0])
            pl = havalimani_il(ad0)
            if pl is None:
                if not re.search(r'toplam|genel|transit|direk|işaretli|revize', ad0, re.I) and len(ad0) < 60:
                    eslesmeyen.add(ad0)
                continue
            for y, ct, cd in yillar:
                for k, c in ((tur, ct), (tur + '_dis', cd) if tur == 'yolcu' else (None, None)):
                    if k and c < len(r):
                        v = sayi(r[c])
                        if v is not None:
                            m = out.setdefault(k, {}).setdefault(y, {})
                            m[pl] = m.get(pl, 0) + v
    return out, eslesmeyen


GOSTERGELER = [('yolcu', 'Havalimanı yolcu trafiği', 'Yolcu', 'İç ve dış hat gelen-giden yolcu toplamı.'),
               ('yolcu_dis', 'Havalimanı dış hat yolcu trafiği', 'Yolcu', 'Dış hat gelen-giden yolcu.'),
               ('yuk', 'Havalimanı yük trafiği', 'ton', 'Bagaj, kargo ve posta toplamı (iç ve dış hat).')]


def topla(katalog, s, klasor=None):
    p = Paket('dhmi', 'DHMİ Havalimanı İstatistikleri', SAYFA, 'dhmi_')
    ilk = int((katalog.get('dhmi') or {}).get('ilk_yil', 2011))
    r = getir(s, SAYFA, timeout=60)
    if r.status_code != 200:
        raise RuntimeError(f'DHMİ istatistik sayfası alınamadı (HTTP {r.status_code})')
    alan, sec, yillar = form_alanlari(r.text)
    if not sec or not yillar:
        raise RuntimeError('DHMİ sayfasında yıl seçimi bulunamadı.')
    veri, eslesmeyen, okunan = {}, set(), 0
    for y in yillar:
        if y < ilk:
            continue
        d = dict(alan)
        d['__EVENTTARGET'] = sec
        d['__EVENTARGUMENT'] = ''
        d[sec] = str(y)
        try:
            h = getir(s, SAYFA, method='POST', data=d, timeout=60).text
            u = aralik_eki(h)
            if not u:
                continue   # yıl henüz bitmedi ya da yıl sonu eki yok
            f = getir(s, u, timeout=120)
            if f.status_code != 200:
                continue
            o, e = oku(f.content)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{y}: okunamadı ({str(e)[:80]}).')
            continue
        okunan += 1
        eslesmeyen |= e
        for k, yv in o.items():
            for yy, m in yv.items():
                veri.setdefault(k, {}).setdefault(yy, None)
                if veri[k][yy] is None:   # aynı yıl iki dosyada: sonraki yılın dosyası (düzeltilmiş) önce okunur
                    veri[k][yy] = m
    p.mesaj(f'{okunan} yıl sonu dosyası okundu.')
    if eslesmeyen:
        p.mesaj('İle eşlenemeyen havalimanları: ' + ', '.join(sorted(eslesmeyen)), True)
    for k, ad, birim, ac in GOSTERGELER:
        if k not in veri:
            continue
        il_yil = {y: {pl: m.get(pl, 0) for pl in range(1, 82)} for y, m in veri[k].items() if m}
        g = {'kod': 'dhmi_' + k, 'ad': ad, 'kategori': 'Ulaşım', 'alttema': 'Havalimanları', 'birim': birim, 'ondalik': 0,
             'toplanabilir': True, 'tur_kesin': True, 'eksik_sifir': True, 'yon': 'notr', 'kaynak': 'DHMİ',
             'aciklama': ac + ' Havalimanı bulunmayan illerin değeri 0\'dır; Ordu-Giresun Havalimanı Ordu\'ya, Rize-Artvin Havalimanı Rize\'ye yazılmıştır.'}
        p.il_gosterge(g, il_yil)
    return p.yaz(klasor) if klasor else p.yaz()
