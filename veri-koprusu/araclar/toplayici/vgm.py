# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Vakıflar Genel Müdürlüğü — yeni vakıf sayıları (il ve ilçe, 2001'den bugüne yıllık).

Kaynak: vgm.gov.tr › Vakıf İşlemleri › Vakıf İstatistikleri › Yeni Vakıflar sayfasındaki PDF tablolar
  04 – Yeni vakıfların yıl bazında illere göre dağılımı
  05 – Yeni vakıfların yıl bazında ilçelere göre dağılımı
Sayfa her güncellemede dosya adını değiştirebildiği için bağlantılar sayfadan okunur.
Metin 'pdftotext -layout' ile çıkarılır. Yerel deneme: VGM_PDF=<klasör> (dosya adları bağlantının son parçası).
Son yıl, tablonun hazırlandığı güne kadarki durumdur.
"""
import html as _h
import os
import re
import subprocess
import tempfile

from ortak import Paket, getir, il_plaka, ilce_bul, norm

SAYFA = 'https://www.vgm.gov.tr/vakif-islemleri/vakif-istatistikleri/yeni-vakiflar'
KAYNAK = 'Vakıflar Genel Müdürlüğü'
ILCE_ESKI = {'ondokuzmayis': '19 Mayıs', '19 mayis': '19 Mayıs', 'm kemalpasa': 'Mustafakemalpaşa', 'arapkir': 'Arapgir', 'beytussebab': 'Beytüşşebap'}
SAYI = r'\d{1,3}(?:\.\d{3})*'


def baglantilar(s):
    t = _h.unescape(getir(s, SAYFA, timeout=90).text)
    pdf = re.findall(r'href="([^"]+\.pdf)"', t, re.I)
    bul = lambda desen: next((u for u in pdf if re.search(desen, u, re.I)), None)  # noqa: E731
    return {'il': bul(r'illere-gore-dagilim'), 'ilce': bul(r'ilcelere-gore-dagil')}


def metin(s, url):
    ad = url.rsplit('/', 1)[-1]
    yerel = os.environ.get('VGM_PDF')
    if yerel and os.path.exists(os.path.join(yerel, ad)):
        veri = open(os.path.join(yerel, ad), 'rb').read()
    else:
        r = getir(s, url, timeout=120)
        if r.status_code != 200 or not r.content.startswith(b'%PDF'):
            raise RuntimeError(f'{ad}: PDF indirilemedi (HTTP {r.status_code})')
        veri = r.content
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'a.pdf')
        open(p, 'wb').write(veri)
        subprocess.run(['pdftotext', '-layout', p, p + '.txt'], check=True)
        return open(p + '.txt', encoding='utf-8').read()


def yillar(t):
    """Başlıktaki aralık: '(2001 - 07.08.2026)' → [2001..2026]"""
    m = re.search(r'\((\d{4})\s*-\s*(?:\d{2}\.\d{2}\.)?(\d{4})\)', t)
    return list(range(int(m.group(1)), int(m.group(2)) + 1)) if m else None


def sayilar(x):
    return [int(v.replace('.', '')) for v in x.split()]


def il_oku(t):
    out = {}
    for satir in t.splitlines():
        m = re.match(r'^\s*([A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ\. ]+?)\s+((?:' + SAYI + r'\s+){10,}' + SAYI + r')\s*$', satir)
        if m and il_plaka(m.group(1)):
            out[il_plaka(m.group(1))] = sayilar(m.group(2))
    return out


def ilce_oku(t):
    out, esl, cur = {}, [], None
    rx = re.compile(r'^\s*(?:([A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ\.]*(?: [A-ZÇĞİÖŞÜ\.]+)*)\s{2,})?([A-ZÇĞİÖŞÜ0-9][A-ZÇĞİÖŞÜ0-9\. ]*?)\s+((?:' + SAYI + r'\s+){10,}' + SAYI + r')\s*$')
    for satir in t.splitlines():
        m = rx.match(satir)
        if not m:
            continue
        if m.group(1):
            cur = il_plaka(m.group(1))
        if not cur:
            continue
        ad = m.group(2).strip()
        if ad.isdigit():
            continue  # ilçesi belirtilmemiş kayıt
        if il_plaka(ad) and not m.group(1):
            continue  # il toplam satırı
        n = norm(ad)
        if n == 'merkez' and not any(x.get('merkez') for x in __import__('ortak').ilceler()[1].get(cur, [])):
            continue  # büyükşehirlerin 2014 öncesi merkez ilçe kaydı
        k = ilce_bul(cur, ILCE_ESKI.get(n, ad))
        if k:
            v = sayilar(m.group(3))
            out[k] = [a + b for a, b in zip(out[k], v)] if k in out else v
        else:
            esl.append(f'{cur}/{ad}')
    return out, esl


def topla(katalog, s, klasor=None):
    p = Paket('vgm', 'Vakıflar Genel Müdürlüğü Yeni Vakıf İstatistikleri', SAYFA, 'vkf_')
    yerel = os.environ.get('VGM_PDF')
    if yerel:
        dosya = os.listdir(yerel)
        ln = {'il': next((f for f in dosya if 'illere' in f and f.endswith('.pdf')), None),
              'ilce': next((f for f in dosya if 'ilcelere' in f and f.endswith('.pdf')), None)}
        ln = {k: 'yerel/' + v for k, v in ln.items() if v}
    else:
        ln = baglantilar(s)
    ortak = {'kategori': 'Sivil toplum', 'alttema': 'Vakıflar', 'birim': 'Adet', 'kaynak': KAYNAK, 'toplanabilir': True,
             'ondalik': 0, 'yon': 'yuksek'}
    if ln.get('il'):
        t = metin(s, ln['il'])
        ys, il = yillar(t), il_oku(t)
        if ys and il:
            if any(len(v) != len(ys) for v in il.values()):
                p.mesaj('İl tablosunda sütun sayısı yıllarla uyuşmayan satırlar var; bunlar alınmadı.', True)
            veri = {y: {pl: v[i] for pl, v in il.items() if len(v) == len(ys)} for i, y in enumerate(ys)}
            p.il_gosterge(dict(ortak, kod='vkf_yeni_vakif', ad='Yeni vakıf sayısı',
                               aciklama=f'Türk Medeni Kanunu\'na göre kurulmuş faal (yeni) vakıf sayısı, yıl itibarıyla; {ys[-1]} değeri tablonun hazırlandığı güne kadardır.'),
                          veri, {y: sum(v.values()) for y, v in veri.items()})
            p.mesaj(f'İl tablosu: {len(il)} il, {ys[0]}–{ys[-1]}.', hata=len(il) < 81)
    else:
        p.mesaj('İllere göre dağılım PDF bağlantısı sayfada bulunamadı.', True)
    if ln.get('ilce'):
        t = metin(s, ln['ilce'])
        ys = yillar(t)
        ilce, esl = ilce_oku(t)
        if ys and ilce:
            veri = {y: {k: v[i] for k, v in ilce.items() if len(v) == len(ys)} for i, y in enumerate(ys)}
            p.ilce_gosterge(dict(ortak, kod='vkf_yeni_vakif', ad='Yeni vakıf sayısı'), veri)
        p.mesaj(f'İlçe tablosu: {len(ilce)} ilçe' + (f'; eşleşmeyen: {", ".join(esl[:15])}' if esl else ''), hata=len(esl) > 10)
    else:
        p.mesaj('İlçelere göre dağılım PDF bağlantısı sayfada bulunamadı.', True)
    return p.yaz(klasor) if klasor else p.yaz()
