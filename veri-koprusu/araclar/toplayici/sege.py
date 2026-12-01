# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""SEGE — Sosyo-Ekonomik Gelişmişlik Sıralaması (Sanayi ve Teknoloji Bakanlığı / kalkınma ajansları).

  İl SEGE-2025:   il skoru, sırası, kademesi ve 8 alt boyuttaki sıraları (Tablo 12 ve Tablo 20)
  İlçe SEGE-2022: 973 ilçenin skoru ve sırası
Raporlar PDF'tir; metin 'pdftotext -layout' ile çıkarılıp satır kalıplarıyla okunur.
Yeni dönem yayımlanınca RAPORLAR listesine eklenmesi yeterlidir. Yerel deneme: SEGE_PDF=<klasör> (dosya adları URL'nin son parçası).
"""
import os
import re
import subprocess
import tempfile

from ortak import Paket, getir, il_plaka, ilce_bul

RAPORLAR = [
    {'tur': 'il', 'yil': 2025, 'url': 'https://bebka.org.tr/wp-content/uploads/2025/10/2025-il-sege.pdf'},
    {'tur': 'ilce', 'yil': 2022, 'url': 'https://www.geka.gov.tr/uploads/news_v/sege-2022.pdf'},
]
KAYNAK = 'Sanayi ve Teknoloji Bakanlığı (SEGE)'
BOYUT = [('DEM', 'Demografi'), ('İST', 'İstihdam'), ('EĞT', 'Eğitim'), ('SAĞ', 'Sağlık'), ('RYK', 'Rekabetçi ve yenilikçi kapasite'),
         ('MAL', 'Mali'), ('ERİ', 'Erişilebilirlik'), ('YKL', 'Yaşam kalitesi')]
ILCE_ESKI = {'ondokuzmayis': '19 Mayıs'}
W = r"[A-ZÇĞİÖŞÜÂ][\wçğıöşüâîûÇĞİÖŞÜÂÎÛ'\.\-]*(?: [A-ZÇĞİÖŞÜÂ0-9][\wçğıöşüâîûÇĞİÖŞÜÂÎÛ'\.\-]*)*"


def metin(s, url):
    ad = url.rsplit('/', 1)[-1]
    yerel = os.environ.get('SEGE_PDF')
    if yerel and os.path.exists(os.path.join(yerel, ad)):
        veri = open(os.path.join(yerel, ad), 'rb').read()
    else:
        r = getir(s, url, timeout=180)
        if r.status_code != 200 or not r.content.startswith(b'%PDF'):
            raise RuntimeError(f'{ad}: PDF indirilemedi (HTTP {r.status_code})')
        veri = r.content
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'a.pdf')
        open(p, 'wb').write(veri)
        subprocess.run(['pdftotext', '-layout', p, p + '.txt'], check=True)
        return open(p + '.txt', encoding='utf-8').read()


def sayi(x):
    return float(x.replace(',', '.'))


def il_oku(t):
    """{plaka: (sıra, skor, kademe)}, {plaka: {boyut: sıra}}"""
    genel = {}
    for m in re.finditer(r'(?<!\S)(\d{1,2})\s+([A-ZÇĞİÖŞÜ][\wçğıöşüâÂ\.]*)\s+(-?\d+,\d{3})\s+([1-6])(?!\S)', t):
        pl = il_plaka(m.group(2))
        if pl and pl not in genel:
            genel[pl] = (int(m.group(1)), sayi(m.group(3)), int(m.group(4)))
    boyut = {}
    i = t.find('SEGE DEM')
    if i >= 0:
        for satir in t[i:].splitlines():
            m = re.match(r'^\s*([A-ZÇĞİÖŞÜ][\wçğıöşüâÂ\.]*)\s+((?:\d{1,2}\s+){8}\d{1,2})\s*$', satir)
            if m and il_plaka(m.group(1)) and il_plaka(m.group(1)) not in boyut:
                v = [int(x) for x in m.group(2).split()]
                boyut[il_plaka(m.group(1))] = {k: v[j + 1] for j, (k, _) in enumerate(BOYUT)}
    return genel, boyut


def ilce_oku(t):
    """{ilçeKod: (sıra, skor)}, eşleşmeyenler"""
    out, esl = {}, []
    rx = re.compile(r'(?<!\S)(\d{1,3})\s+(' + W + r')\s+(' + W + r')\s+(-?\d+,\d{3})(?!\S)')
    for m in rx.finditer(t):
        pl = il_plaka(m.group(2))
        if not pl:
            continue
        ad = m.group(3)
        from ortak import norm
        kod = ilce_bul(pl, ILCE_ESKI.get(norm(ad).replace(' ', ''), ad))
        if not kod:
            esl.append(f'{m.group(2)}/{ad}')
            continue
        out.setdefault(kod, (int(m.group(1)), sayi(m.group(4))))
    return out, sorted(set(esl))


def topla(katalog, s, klasor=None):
    p = Paket('sege', 'SEGE Sosyo-Ekonomik Gelişmişlik Sıralaması', 'https://www.sanayi.gov.tr/merkez-birimi/b94224510b7b/sege', 'sege_')
    for r in RAPORLAR:
        try:
            t = metin(s, r['url'])
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{r["url"]}: {e}', True)
            continue
        y = r['yil']
        ac = f'SEGE-{y} raporu ({r["url"].split("/")[2]}).'
        if r['tur'] == 'il':
            genel, boyut = il_oku(t)
            if len(genel) < 81:
                p.mesaj(f'İl SEGE-{y}: {len(genel)} il okunabildi (81 bekleniyordu).', True)
            ortak = {'kategori': 'Ekonomi', 'alttema': 'Gelişmişlik (SEGE)', 'kaynak': KAYNAK, 'toplanabilir': False}
            p.il_gosterge(dict(ortak, kod='sege_il_skor', ad='SEGE gelişmişlik skoru', birim='Endeks', ondalik=3, yon='yuksek',
                               aciklama='İllerin sosyo-ekonomik gelişmişlik endeksi skoru (0 Türkiye ortalaması). ' + ac),
                          {y: {pl: v[1] for pl, v in genel.items()}})
            p.il_gosterge(dict(ortak, kod='sege_il_sira', ad='SEGE gelişmişlik sırası', birim='Sıra', ondalik=0, yon='dusuk',
                               aciklama='81 il içinde gelişmişlik sırası (1 = en gelişmiş). ' + ac), {y: {pl: v[0] for pl, v in genel.items()}})
            p.il_gosterge(dict(ortak, kod='sege_il_kademe', ad='SEGE gelişmişlik kademesi', birim='Kademe', ondalik=0, yon='dusuk',
                               aciklama='1 (en gelişmiş) – 6 (en az gelişmiş) arası kademe. ' + ac), {y: {pl: v[2] for pl, v in genel.items()}})
            if len(boyut) >= 75:
                for k, ad in BOYUT:
                    p.il_gosterge(dict(ortak, kod=p.kod('il', 'boyut', ad), ad=f'SEGE alt boyut sırası – {ad}', grup='SEGE alt boyut sırası',
                                       birim='Sıra', ondalik=0, yon='dusuk', aciklama=f'{ad} boyutunda 81 il içinde sıra (1 = en iyi). ' + ac),
                                  {y: {pl: v[k] for pl, v in boyut.items()}})
            else:
                p.mesaj(f'İl SEGE-{y}: alt boyut tablosu okunamadı ({len(boyut)} il).', True)
            p.mesaj(f'İl SEGE-{y}: {len(genel)} il, alt boyut {len(boyut)} il.')
        else:
            ilce, esl = ilce_oku(t)
            p.mesaj(f'İlçe SEGE-{y}: {len(ilce)} ilçe' + (f'; eşleşmeyen: {", ".join(esl[:15])}' if esl else ''), hata=len(esl) > 5)
            ortak = {'kategori': 'Ekonomi', 'alttema': 'Gelişmişlik (SEGE)', 'kaynak': KAYNAK, 'toplanabilir': False}
            p.ilce_gosterge(dict(ortak, kod='sege_ilce_skor', ad='SEGE gelişmişlik skoru', birim='Endeks', ondalik=3, yon='yuksek',
                                 aciklama='İlçelerin sosyo-ekonomik gelişmişlik endeksi skoru. ' + ac), {y: {k: v[1] for k, v in ilce.items()}})
            p.ilce_gosterge(dict(ortak, kod='sege_ilce_sira', ad='SEGE gelişmişlik sırası', birim='Sıra', ondalik=0, yon='dusuk',
                                 aciklama='973 ilçe içinde gelişmişlik sırası (1 = en gelişmiş). ' + ac), {y: {k: v[0] for k, v in ilce.items()}})
    return p.yaz(klasor) if klasor else p.yaz()
