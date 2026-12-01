# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TOBB Sanayi Kapasite Raporu istatistikleri — il bazında kapasite raporlu sanayi tesisleri ve çalışanları (yıllık).

Kapasite raporlarını il ticaret ve sanayi odaları / sanayi odaları düzenler; TOBB her yıl il il derler.
Kaynak sayfa: https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/sanayi-kapasite-raporu-istatistikleri.php
Yıllık Excel: /BilgiErisimMudurlugu/Documents/kapasiteistatistik/san-kap-ist-<yıl>.xls
  "İllere Göre Dağılım": il; kapasite rapor sayısı; mühendis, teknisyen, usta, işçi, idari, toplam çalışan; rapor başına çalışan
  "Yabancı Sermaye İller Dağılımı": yabancı sermayeli firmaların kapasite raporu sayısı
Site sertifika zincirini eksik gönderdiği için dosyalar tobb.py'deki gibi gerçek tarayıcıyla, sitenin kendi sayfası içinden indirilir.
"""
import base64
import html as _h
import re
import time
from urllib.parse import urljoin

from ortak import Paket, excel_sayfalar, hucre_metin, il_plaka, norm, sayi
from tobb import OKU

SAYFA = 'https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/sanayi-kapasite-raporu-istatistikleri.php'
DOSYA = re.compile(r'href="([^"]*kapasiteistatistik/san-kap-ist-(\d{4})\.xlsx?)"', re.I)
SUTUN = [('rapor', r'^kapasite rap'), ('muhendis', r'^muhendis'), ('teknisyen', r'^teknisyen'), ('usta', r'^usta'),
         ('isci', r'^isci'), ('idari', r'^idari'), ('calisan', r'^toplam'), ('basina', r'^rapor basina')]


def ilp(h):
    return il_plaka(h) if h and re.search(r'[^\W\d_]', h) else None


def iller_oku(icerik):
    """{plaka: {anahtar: değer}}, {plaka: yabancı sermayeli rapor sayısı}"""
    ss = excel_sayfalar(icerik)
    rows = next((r for n, r in ss if norm(n).startswith('illere gore dagilim')), None)
    if rows is None:
        raise ValueError('"İllere Göre Dağılım" sayfası yok')
    bas = next(i for i, r in enumerate(rows[:15]) if any(norm(hucre_metin(x)) == 'il adi' for x in r))
    ad_c = next(j for j, x in enumerate(rows[bas]) if norm(hucre_metin(x)) == 'il adi')
    kol = {}
    for j, x in enumerate(rows[bas]):
        b = norm(hucre_metin(x))
        for k, d in SUTUN:
            if b and re.search(d, b) and k not in kol:
                kol[k] = j  # ana başlığın altındaki ilk sütun "Sayı"dır
    out = {}
    for r in rows[bas + 2:]:
        if len(r) <= ad_c:
            continue
        pl = ilp(hucre_metin(r[ad_c]))
        if pl:
            out[pl] = {k: sayi(r[j]) for k, j in kol.items() if j < len(r)}
    yab = {}
    yr = next((r for n, r in ss if norm(n).startswith('yabanci sermaye iller')), None)
    if yr:
        hb = next((i for i, r in enumerate(yr[:12]) if any(norm(hucre_metin(x)) == 'iller' for x in r)), None)
        if hb is not None:
            ic = next(j for j, x in enumerate(yr[hb]) if norm(hucre_metin(x)) == 'iller')
            yillar = [(j, int(sayi(x))) for j, x in enumerate(yr[hb + 1]) if sayi(x) and 1990 < sayi(x) < 2100]
            if yillar:
                sj = max(yillar, key=lambda a: a[1])[0]
                for r in yr[hb + 2:]:
                    if len(r) > sj and ilp(hucre_metin(r[ic])):
                        v = sayi(r[sj])
                        if v is not None:
                            yab[ilp(hucre_metin(r[ic]))] = v
    return out, yab


def topla(katalog, oturum=None, klasor=None):
    from playwright.sync_api import sync_playwright
    p = Paket('tobb_kapasite', 'TOBB Sanayi Kapasite Raporu İstatistikleri', SAYFA, 'tobbk_')
    veri, yab = {}, {}
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        s = b.new_page(locale='tr-TR')
        for i in range(3):
            try:
                s.goto(SAYFA, wait_until='domcontentloaded', timeout=90000)
                break
            except Exception:  # noqa: BLE001
                time.sleep(10 * (i + 1))
        ln = {int(y): urljoin(SAYFA, u) for u, y in DOSYA.findall(_h.unescape(s.content()))}
        if not ln:
            b.close()
            raise RuntimeError('Kapasite istatistikleri sayfasında yıllık dosya bağlantısı bulunamadı.')
        for y, u in sorted(ln.items()):
            icerik, hata = None, ''
            for i in range(3):
                try:
                    v = s.evaluate(OKU, u.replace('http://www4.', 'https://www.'))
                    if v and v.startswith('HTTP '):
                        hata = v
                    else:
                        icerik = base64.b64decode(v) if v else None
                    if icerik:
                        break
                except Exception as e:  # noqa: BLE001
                    hata = str(e)[:150]
                time.sleep(4 * (i + 1))
            if not icerik:
                p.mesaj(f'{y}: dosya indirilemedi ({hata}).', hata=True)
                continue
            try:
                d, yb = iller_oku(icerik)
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{y}: okunamadı ({str(e)[:100]})', hata=True)
                continue
            if len(d) >= 75:
                veri[y] = d
            if len(yb) >= 30:
                yab[y] = yb
            print(f'  {y}: {len(d)} il, yabancı sermaye {len(yb)} il', flush=True)
            time.sleep(1.5)
        b.close()
    ortak = {'kategori': 'Ekonomi', 'alttema': 'Sanayi', 'kaynak': 'TOBB (Sanayi Kapasite Raporu)', 'ondalik': 0}
    TANIM = [
        ('rapor', 'Kapasite raporlu sanayi tesisi', 'Adet', True, 'yuksek', None, 'Yıl sonu itibarıyla geçerli sanayi kapasite raporu sayısı (odalarca düzenlenir).'),
        ('calisan', 'Kapasite raporlu tesislerde çalışan', 'Kişi', True, 'yuksek', None, 'Kapasite raporlu sanayi tesislerinde çalışanların toplamı.'),
        ('basina', 'Tesis başına çalışan', 'Kişi', False, 'notr', None, 'Kapasite raporu başına ortalama çalışan sayısı.'),
        ('muhendis', 'Sanayi çalışanı – Mühendis', 'Kişi', True, 'yuksek', 'Sanayi çalışanlarının mesleki dağılımı', None),
        ('teknisyen', 'Sanayi çalışanı – Teknisyen', 'Kişi', True, 'yuksek', 'Sanayi çalışanlarının mesleki dağılımı', None),
        ('usta', 'Sanayi çalışanı – Usta', 'Kişi', True, 'yuksek', 'Sanayi çalışanlarının mesleki dağılımı', None),
        ('isci', 'Sanayi çalışanı – İşçi', 'Kişi', True, 'yuksek', 'Sanayi çalışanlarının mesleki dağılımı', None),
        ('idari', 'Sanayi çalışanı – İdari', 'Kişi', True, 'notr', 'Sanayi çalışanlarının mesleki dağılımı', None),
    ]
    for k, ad, birim, top, yon, grup, ac in TANIM:
        d = {y: {pl: v.get(k) for pl, v in dd.items() if v.get(k) is not None} for y, dd in veri.items()}
        d = {y: v for y, v in d.items() if len(v) >= 75}
        if not d:
            p.mesaj(f'{ad}: veri bulunamadı.', True)
            continue
        g = dict(ortak, kod='tobbk_' + k, ad=ad, birim=birim, toplanabilir=top, yon=yon,
                 aciklama=ac or 'Kapasite raporlu sanayi tesislerindeki çalışanların meslek grubuna göre sayısı.')
        if grup:
            g['grup'] = grup
        if k == 'basina':
            g['ondalik'] = 1
        p.il_gosterge(g, d, {y: sum(v.values()) for y, v in d.items()} if top else None)
    if yab:
        p.il_gosterge(dict(ortak, kod='tobbk_yabanci', ad='Yabancı sermayeli sanayi tesisi', birim='Adet', toplanabilir=True, yon='yuksek',
                           eksik_sifir=True, aciklama='Yabancı sermayeli firmaların kapasite raporlu sanayi tesisi sayısı.'),
                      yab, {y: sum(v.values()) for y, v in yab.items()}, en_az_il=30)
    p.mesaj(f'{len(veri)} yıl okundu: {min(veri) if veri else "-"}–{max(veri) if veri else "-"}.')
    return p.yaz(klasor) if klasor else p.yaz()
