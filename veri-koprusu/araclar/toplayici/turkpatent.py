# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TÜRKPATENT illere göre patent, faydalı model, marka ve tasarım başvuru ve tescilleri (1995'ten bugüne, yıllık).

Kaynak: https://www.turkpatent.gov.tr/istatistikler. Sayfalar dosya listesini JSON servisinden alır:
  /api/gallery?locale=tr&slug=<tür>-yillik-istatistikler  ->  payload.media[{title, slug}]
Dosya: https://webim.turkpatent.gov.tr/file/<slug>?download (xls). "… İllere Göre Dağılımı" tablolarında
yıllar sütunlarda, iller satırlardadır (ilk sütun plaka kodu). Tasarım tablolarında her yılın altında
"Dosya Sayısı" ve "Tasarım Sayısı" sütunları vardır; başvuru/tescil sayısı olarak dosya sayısı alınır.
Yerli başvurulardır (başvuru sahibinin ili); yabancı başvurular il tablosunda yer almaz.
"""
import re

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka, norm, sayi

SAYFA = 'https://www.turkpatent.gov.tr/istatistikler'
API = 'https://www.turkpatent.gov.tr/api/gallery?locale=tr&slug={}-yillik-istatistikler'
DOSYA = 'https://webim.turkpatent.gov.tr/file/{}?download'
# (galeri, kod öneki, ad)
TURLER = [('patent', 'patent', 'Patent'), ('faydali-model', 'faydali', 'Faydalı model'), ('marka', 'marka', 'Marka'), ('tasarim', 'tasarim', 'Tasarım')]
ISLEM = [('basvuru', r'basvurularinin illere gore dagilimi$', 'başvurusu'), ('tescil', r'tescillerinin illere gore dagilimi$', 'tescili')]


def dosyalar(js):
    """{'basvuru': slug, 'tescil': slug} — galerideki il tabloları."""
    out = {}
    for m in ((js or {}).get('payload') or {}).get('media') or []:
        t = norm(m.get('title') or m.get('name') or '')
        t = re.sub(r' xls[x]?$', '', t)
        for k, desen, _ in ISLEM:
            if re.search(desen, t) and 'aylik' not in t and m.get('slug'):
                out.setdefault(k, m['slug'])
    return out


def tablo_oku(rows):
    """{yıl: {plaka: değer}} — yıl başlık satırı (birleşik hücreler sağa devralınır) ve il satırları."""
    ys = None
    for i, r in enumerate(rows[:15]):
        yil = {c: int(float(v)) for c, v in enumerate(r) if v is not None and re.fullmatch(r'(19|20)\d\d(\.0)?', hucre_metin(v).strip())}
        if len(yil) >= 2:
            ys = i
            break
    if ys is None:
        return {}
    sut = {}
    son = None
    gen = max(len(r) for r in rows[ys:ys + 3])
    for c in range(gen):
        v = rows[ys][c] if c < len(rows[ys]) else None
        if v is not None and re.fullmatch(r'(19|20)\d\d(\.0)?', hucre_metin(v).strip()):
            son = int(float(v))
        if son is None:
            continue
        alt = ''
        for j in (ys + 1, ys + 2):
            if j < len(rows) and c < len(rows[j]) and rows[j][c] is not None:
                alt = norm(hucre_metin(rows[j][c]))
                break
        # tasarım tablosu: yıl başına "dosya sayısı" ve "tasarım sayısı" sütunları; dosya sayısı tercih edilir
        if son not in sut or (alt.startswith('dosya') and not sut[son][1]):
            sut[son] = (c, alt.startswith('dosya'))
    sut = {y: c for y, (c, _) in sut.items()}
    out = {}
    for r in rows[ys + 1:]:
        if not r or len(r) < 3:
            continue
        pl = None
        k = hucre_metin(r[0]).strip()
        if re.fullmatch(r'\d{1,2}(\.0)?', k) and 1 <= int(float(k)) <= 81:
            pl = int(float(k))
        elif len(r) > 1:
            pl = il_plaka(hucre_metin(r[1]))
        if not pl:
            continue
        for y, c in sut.items():
            v = sayi(r[c]) if c < len(r) else None
            if v is not None:
                out.setdefault(y, {})[pl] = v
    return out


def topla(katalog, s, klasor=None):
    p = Paket('turkpatent', 'TÜRKPATENT Sınai Mülkiyet İstatistikleri', SAYFA, 'tpe_')
    ilk = int(katalog.get('turkpatent', {}).get('ilk_yil', 2000))
    for galeri, kod, ad in TURLER:
        try:
            r = getir(s, API.format(galeri), timeout=60, headers={'Accept': 'application/json'})
            liste = dosyalar(r.json())
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{ad}: dosya listesi alınamadı ({str(e)[:80]})', True)
            continue
        for islem, _, ek in ISLEM:
            if islem not in liste:
                p.mesaj(f'{ad} {ek}: il tablosu bulunamadı.', True)
                continue
            try:
                f = getir(s, DOSYA.format(liste[islem]), timeout=120)
                tablo = {}
                for _, rows in excel_sayfalar(f.content, 'tablo.xls'):
                    tablo = tablo_oku(rows)
                    if tablo:
                        break
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{ad} {ek}: dosya okunamadı ({str(e)[:80]})', True)
                continue
            tablo = {y: v for y, v in tablo.items() if y >= ilk}
            if not tablo:
                p.mesaj(f'{ad} {ek}: tabloda il verisi okunamadı.', True)
                continue
            g = {'kod': f'tpe_{kod}_{islem}', 'ad': f'{ad} {ek}', 'kategori': 'Bilim ve teknoloji', 'alttema': 'Fikri mülkiyet',
                 'birim': 'Adet', 'ondalik': 0, 'toplanabilir': True, 'tur_kesin': True, 'eksik_sifir': True, 'yon': 'yuksek_iyi', 'kaynak': 'TÜRKPATENT',
                 'aciklama': f'TÜRKPATENT, illere göre yerli {ad.lower()} {ek} (başvuru sahibinin ili).' + (' Tasarımda dosya sayısıdır (bir dosyada birden çok tasarım olabilir).' if kod == 'tasarim' else '')}
            p.il_gosterge(g, tablo, en_az_il=60)
    return p.yaz(klasor) if klasor else p.yaz()
