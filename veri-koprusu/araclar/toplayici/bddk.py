# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""BDDK FinTürk — il bazında bankacılık verileri (çeyreklik, 2007'den bu yana).

Uç nokta (sayfanın kendi kullandığı):  POST https://www.bddk.org.tr/BultenFinturk/tr/Home/VeriGetir
  form: tabloNo, donem ('2025-12'), tarafList[0] ('10001' = Sektör), sehirList[0] ('HEPSİ')
  yanıt: {Json: {colNames: [...], data: {rows: [{cell: [eft, yıl, ay, şehir, grup, değer...]}]}}}
Yıllık değer: Aralık dönemi (yıl sonu stoku). Aralığı yayımlanmamış yıl alınmaz.
"""
import html
import re

from ortak import Paket, Ulasilamiyor, getir, il_plaka, norm, sayi, turkiye_mi

TABAN = 'https://www.bddk.org.tr/BultenFinturk'
TABLOLAR = {1: 'Krediler', 2: 'Mevduat', 3: 'Bireysel Bankacılık', 4: 'Seçilmiş Sektörel Krediler', 5: 'Oranlar',
            6: 'Şubeler ve Nüfusa Göre Dağılım', 7: 'Altın Kredileri ve Altın Mevduatı'}


def sayfa_bilgisi(oturum):
    r = getir(oturum, TABAN)
    html = r.text
    donem = re.findall(r'<option[^>]*value="(\d{4}-\d{1,2})"', html)
    tablo = {}
    for v, t in re.findall(r'<option[^>]*value="(\d+)"[^>]*>([^<]+)</option>', html):
        if 'TL' in t or '%' in t or 'Adet' in t:
            tablo[int(v)] = t.strip()
    token = re.search(r'name="__RequestVerificationToken"[^>]*value="([^"]+)"', html)
    return sorted(set(donem)), tablo, token.group(1) if token else None


def tablo_getir(oturum, no, donem, token):
    data = {'tabloNo': no, 'donem': donem, 'tarafList[0]': '10001', 'sehirList[0]': 'HEPSİ'}
    if token:
        data['__RequestVerificationToken'] = token
    r = getir(oturum, TABAN + '/tr/Home/VeriGetir', method='POST', data=data,
              headers={'X-Requested-With': 'XMLHttpRequest', 'Referer': TABAN})
    j = r.json()
    j = j.get('Json', j)
    rows = j['data']['rows'] if isinstance(j.get('data'), dict) else j.get('data', [])
    return j['colNames'], [x['cell'] if isinstance(x, dict) else x for x in rows]


def birim(tablo_ad):
    m = re.search(r'\(([^)]+)\)\s*$', tablo_ad)
    return m.group(1) if m else ''


def topla(katalog, oturum, klasor=None):
    p = Paket('bddk', 'BDDK FinTürk', TABAN, 'bddk_')
    ayar = katalog.get('bddk', {})
    try:
        donemler, tablolar, token = sayfa_bilgisi(oturum)
    except Exception as e:  # noqa: BLE001
        p.mesaj(f'FinTürk sayfası açılamadı: {e}', True)
        return p.yaz(klasor) if klasor else p.yaz()
    if not tablolar:
        tablolar = {k: v for k, v in TABLOLAR.items()}
    secili = ayar.get('tablolar') or list(tablolar)
    # 2007 Aralık verisinde il dağılımı tutarsız (ör. kredi kartları neredeyse tümüyle İstanbul'da: 26,8 milyar TL,
    # Ankara 42 milyon TL; 2008'de İstanbul 14,8, Ankara 2,9 milyar TL). Bankalar o yıl birçok kalemi genel müdürlük
    # iline yazmış görünüyor; il karşılaştırması 2008'den başlatılır.
    ilk = int((katalog.get('bddk') or {}).get('ilk_yil', 2008))
    aralik = [d for d in donemler if d.endswith('-12') and int(d[:4]) >= ilk]
    if not aralik:
        p.mesaj('Dönem listesi okunamadı.', True)
        return p.yaz(klasor) if klasor else p.yaz()
    for no in secili:
        tad = tablolar.get(no, TABLOLAR.get(no, str(no)))
        seriler = {}
        hatali = []   # (yıl, hata) — tablonun yayımlanmadığı erken yıllarda sunucu HTTP 500 döndürüyor
        for d in aralik:
            yil = int(d[:4])
            try:
                cols, rows = tablo_getir(oturum, no, d, token)
            except Ulasilamiyor as e:
                p.mesaj(str(e), True)
                return p.yaz(klasor) if klasor else p.yaz()
            except Exception as e:  # noqa: BLE001
                hatali.append((yil, str(e)))
                continue
            # ilk 5 sütun: kod, yıl, ay, şehir, grup
            for ci in range(5, len(cols)):
                s = seriler.setdefault(cols[ci], {'il': {}, 'tr': {}})
                for c in rows:
                    v = sayi(c[ci]) if ci < len(c) else None
                    if v is None:
                        continue
                    yer = str(c[3])
                    if turkiye_mi(yer) or norm(yer) in ('toplam', 'hepsi'):
                        s['tr'][yil] = v
                    else:
                        pl = il_plaka(yer)
                        if pl:
                            s['il'].setdefault(yil, {})[pl] = v
        if hatali:
            alinan = sorted({int(y) for sr in seriler.values() for y in sr['il']})
            erken = [y for y, _ in hatali if alinan and y < alinan[0]]
            if alinan and len(erken) == len(hatali):
                p.mesaj(f'{tad}: {min(erken)}–{max(erken)} dönemleri için veri yok; tablo {alinan[0]} yılından itibaren yayımlanıyor.')
            else:
                for y, e in hatali:
                    p.mesaj(f'{tad} {y}-12: {e}', True)
        for col, s in seriler.items():
            b = birim(tad)
            # Tablo birimi her sütun için geçerli değil: "Şube Sayısı" adet, "Şubeye Düşen Nüfus" kişi
            if re.search(r'şube sayısı|personel sayısı', col.lower()):
                b = 'Adet'
            elif re.search(r'düşen nüfus', col.lower()):
                b = 'Kişi'
            tkisa = re.sub(r'\s*\([^)]*\)\s*$', '', tad)
            # Kod eski adla aynı kalsın (yayındaki göstergeler değişmesin); adda HTML karakter kodları çözülür
            g = {'kod': p.kod(str(no), col), 'ad': html.unescape(f'{col} ({tkisa})'), 'kategori': 'Finans', 'birim': b,
                 'kaynak': 'BDDK FinTürk', 'aciklama': f'BDDK FinTürk, {tad}, bankacılık sektörü toplamı, yıl sonu (Aralık).',
                 'toplanabilir': b.startswith(('Bin TL', 'Adet')) and not re.search(r'başı|düşen', col.lower())}
            p.il_gosterge(g, s['il'], s['tr'] or None)
        print(f'  {tad}: {len(seriler)} sütun', flush=True)
    return p.yaz(klasor) if klasor else p.yaz()
