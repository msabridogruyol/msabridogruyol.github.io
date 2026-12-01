# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""TOBB — il bazında kurulan, kapanan ve tasfiyeye giren şirketler (yıllık).

Kaynak sayfa: https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/KurulanKapananSirketistatistikleri.php
Aylık Excel: /BilgiErisimMudurlugu/Documents/ResmiDosya/<yıl>/<yıl>-<ay>.xls(x)
Okunan sayfa: "İller (Birikimli)" — NUTS3 kodu, il adı; yıl başından itibaren kurulan / tasfiye / kapanan
(şirket, kooperatif, gerçek kişi ticari işletme). Aralık dosyası yıl toplamını verir.

Site sertifika zincirini eksik gönderdiği için dosyalar gerçek tarayıcıyla, sitenin kendi sayfası içinden
indirilir (doğrulama kapatılmaz).
"""
import base64
import html as _h
import re
import time

from ortak import Paket, excel_sayfalar, hucre_metin, il_plaka, norm, sayi

SAYFA = 'https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/KurulanKapananSirketistatistikleri.php'
DOSYA = re.compile(r'href="([^"]*ResmiDosya/(\d{4})/\d{4}-(\d{2})\.xlsx?)"', re.I)
OKU = """async (u) => { const x = new URL(u); const r = await fetch(x.pathname + x.search, {credentials: 'same-origin'});
  if (!r.ok) return 'HTTP ' + r.status;
  const b = new Uint8Array(await r.arrayBuffer()); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s); }"""


def baglantilar(html):
    out = {}
    from urllib.parse import urljoin
    for u, y, a in DOSYA.findall(_h.unescape(html)):
        out.setdefault(int(y), {})[int(a)] = urljoin(SAYFA, u)
    return out


def iller_oku(icerik, ad=''):
    """'İller (Birikimli)' sayfası. Döner: (yıl, {plaka: {(tür, kim): değer}}) — ilk dönem bloğu (bu yılın birikimlisi)."""
    sayfalar = excel_sayfalar(icerik, ad)
    rows = next((r for n, r in sayfalar if 'birikimli' in norm(n) and norm(n).startswith('iller')), None)
    if rows is None:
        raise ValueError('"İller (Birikimli)" sayfası bulunamadı')
    bas = next(i for i, r in enumerate(rows[:10]) if r and len(r) > 1 and norm(hucre_metin(r[1])).startswith('il adi'))
    donem = hucre_metin(rows[bas][2])
    m = re.search(r'(\d{4})', donem)
    yil = int(m.group(1)) if m else None
    ust, alt = rows[bas + 1], rows[bas + 2]
    cols, tur = {}, None
    for c in range(2, len(alt)):
        if c > 2 and hucre_metin(rows[bas][c]):  # ikinci dönem bloğu (geçen yıl) başladı
            break
        u = norm(hucre_metin(ust[c]))
        if u:
            tur = 'kurulan' if u.startswith('kurulan') else 'tasfiye' if u.startswith('tasfiye') else 'kapanan' if u.startswith('kapanan') else None
        a = norm(hucre_metin(alt[c]))
        kim = 'sirket' if a.startswith('sirket') else 'koop' if a.startswith('koop') else 'gercek' if a.startswith('ger') else None
        if tur and kim:
            cols[(tur, kim)] = c
    out = {}
    for r in rows[bas + 3:]:
        if not r or len(r) < 3:
            continue
        p = il_plaka(hucre_metin(r[1]))
        if p:
            out[p] = {k: sayi(r[c]) for k, c in cols.items()}
    return yil, out


GOSTERGELER = [
    ('tobb_kurulan_sirket', ('kurulan', 'sirket'), 'Kurulan şirket', 'yuksek_iyi'),
    ('tobb_kapanan_sirket', ('kapanan', 'sirket'), 'Kapanan şirket', 'dusuk_iyi'),
    ('tobb_tasfiye_sirket', ('tasfiye', 'sirket'), 'Tasfiyeye giren şirket', 'dusuk_iyi'),
    ('tobb_kurulan_gercek', ('kurulan', 'gercek'), 'Kurulan gerçek kişi ticari işletme', 'yuksek_iyi'),
    ('tobb_kapanan_gercek', ('kapanan', 'gercek'), 'Kapanan gerçek kişi ticari işletme', 'dusuk_iyi'),
    ('tobb_kurulan_koop', ('kurulan', 'koop'), 'Kurulan kooperatif', 'notr'),
]


def topla(katalog, oturum=None, klasor=None):
    from playwright.sync_api import sync_playwright
    p = Paket('tobb', 'TOBB Kurulan/Kapanan Şirket İstatistikleri', SAYFA, 'tobb_')
    ayar = katalog.get('tobb', {})
    veri = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        s = b.new_page(locale='tr-TR')
        for i in range(3):
            try:
                s.goto(SAYFA, wait_until='domcontentloaded', timeout=90000)
                break
            except Exception:  # noqa: BLE001
                time.sleep(10 * (i + 1))
        linkler = baglantilar(s.content())
        if not linkler:
            b.close()
            raise RuntimeError('TOBB sayfasında aylık dosya bağlantısı bulunamadı (sayfa yapısı değişmiş olabilir).')
        for y in sorted(linkler):
            if y < int(ayar.get('en_eski_yil', 2010)) or 12 not in linkler[y]:
                continue
            u = linkler[y][12]
            icerik, hata = None, ''
            for i in range(3):
                try:
                    v = s.evaluate(OKU, u)
                    if v and v.startswith('HTTP '):
                        hata = v
                    else:
                        icerik = base64.b64decode(v) if v else None
                    if icerik:
                        break
                except Exception as e:  # noqa: BLE001
                    hata = str(e)[:150]
                time.sleep(5 * (i + 1))
            if not icerik:
                p.mesaj(f'{y}: Aralık dosyası indirilemedi ({hata}; sayfa: {s.url}).', hata=True)
                continue
            try:
                yil, d = iller_oku(icerik, u)
            except Exception as e:  # noqa: BLE001
                p.mesaj(f'{y}: okunamadı ({str(e)[:120]})', hata=True)
                continue
            if yil and yil != y:
                p.mesaj(f'{y}: dosyadaki dönem {yil}; atlandı.')
                continue
            veri[y] = d
            print(f'  {y}: {len(d)} il', flush=True)
            time.sleep(1.5)
        b.close()
    son = max(linkler)
    if 12 not in linkler[son]:
        p.mesaj(f'{son} yılı henüz tamamlanmadı (son dosya: {max(linkler[son])}. ay); yalnızca tam yıllar alındı.')
    for kod, anahtar, ad, yon in GOSTERGELER:
        p.kodlar.add(kod)
        p.il_gosterge({'kod': kod, 'ad': ad, 'kategori': 'Ekonomi', 'birim': 'Adet', 'kaynak': 'TOBB', 'toplanabilir': True, 'ondalik': 0, 'yon': yon,
                       'aciklama': 'TOBB kurulan/kapanan şirket istatistikleri, Ocak–Aralık toplamı (Aralık bülteni, illere göre birikimli).'},
                      {y: {pl: v.get(anahtar) for pl, v in d.items()} for y, d in veri.items()}, None, en_az_il=75)
    return p.yaz(klasor) if klasor else p.yaz()
