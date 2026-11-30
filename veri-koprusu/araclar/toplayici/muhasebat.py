"""Hazine ve Maliye Bakanlığı Muhasebat Genel Müdürlüğü — mahalli idarelerin il bazında bütçe giderleri.

Kaynak: muhasebat.hmb.gov.tr › Mahalli İdareler Alt Sektörü Mali İstatistikleri › <yıl> Genel Yönetim Bütçe İstatistikleri
  › Bütçe Gider Tabloları › "Genel Yönetim Bütçe Giderleri Kurumsal" (xls)
Bu tabloda belediyeler ve bağlı idareler ile il özel idarelerinin giderleri il il, çeyrek dönemler ve yıl toplamı olarak yer alır (bin TL).
Site bir WordPress API'si üzerinden çalışır: /portal/v2/pages?slug=… sayfa içeriği, /portal/v2/files?name=…&id=… dosya listesi.
Yalnızca dört çeyreği de yayımlanmış yıllar alınır.
"""
import re
from urllib.parse import quote

from ortak import Paket, excel_sayfalar, getir, hucre_metin, il_plaka, norm, sayi

TABAN = 'https://muhasebat.hmb.gov.tr'
SAYFA = 'mahalli-idareler-alt-sektoru-mali-istatistikleri'
KAYNAK = 'Hazine ve Maliye Bakanlığı (Muhasebat)'


def yil_dosyalari(s):
    """{yıl: kurumsal gider xls adresi}"""
    r = getir(s, f'{TABAN}/portal/v2/pages?slug={SAYFA}', timeout=60)
    c = r.json()[0]['content']['rendered']
    out = {}
    # "<yıl> Yılı Genel Yönetim Bütçe İstatistikleri" bölümünün hemen ardından gelen "Bütçe Gider Tabloları" kimliği
    for m in re.finditer(r'data-name="(\d{4}) Yılı Genel Yönetim Bütçe [İi]statistikleri" data-id="\d+".*?data-name="Bütçe Gider Tabloları" data-id="(\d+)"', c, re.S):
        y, kid = int(m.group(1)), m.group(2)
        try:
            f = getir(s, f'{TABAN}/portal/v2/files?name={quote("Bütçe Gider Tabloları")}&id={kid}', timeout=60).json().get('content', '')
        except Exception:  # noqa: BLE001
            continue
        ln = [h for h in re.findall(r'href="([^"]+\.xlsx?)"', f) if re.search(r'kurumsal', h, re.I)]
        if ln:
            out[y] = ln[0]
    return out


def kurumsal_oku(icerik):
    """{'bel': {plaka: toplam}, 'ioi': {plaka: toplam}}, tam_yil(bool)"""
    sayfalar = excel_sayfalar(icerik)
    rows = sayfalar[0][1]
    bas = next((i for i, r in enumerate(rows[:15]) if any(norm(hucre_metin(x)) == 'toplam' for x in r)), None)
    if bas is None:
        raise ValueError('başlık satırı (TOPLAM) bulunamadı')
    h = [norm(hucre_metin(x)) for x in rows[bas]]
    ti = h.index('toplam')
    ceyrek = [i for i, x in enumerate(h) if x and x != 'toplam' and i < ti]
    out, bolum, tam = {'bel': {}, 'ioi': {}}, None, True
    for r in rows[bas + 1:]:
        if len(r) <= ti:
            continue
        ad = hucre_metin(r[1]).strip() if len(r) > 1 else ''
        n = norm(ad)
        if re.match(r'^i\s*belediyeler', n):
            bolum = 'bel'
            tam = all(sayi(r[i]) not in (None, 0) for i in ceyrek)
            continue
        if re.match(r'^ii\s*il ozel', n):
            bolum = 'ioi'
            continue
        if re.match(r'^iii\s', n) or n.startswith('mahalli idareler konsol'):
            bolum = None
            continue
        if bolum:
            pl = il_plaka(ad)
            v = sayi(r[ti])
            if pl and v is not None:
                out[bolum][pl] = v
    return out, tam


def topla(katalog, s, klasor=None):
    p = Paket('muhasebat', 'Muhasebat Mahalli İdareler Bütçe İstatistikleri', f'{TABAN}/{SAYFA}', 'mhs_')
    dosya = yil_dosyalari(s)
    p.mesaj(f'{len(dosya)} yılın kurumsal gider tablosu bulundu: {", ".join(str(y) for y in sorted(dosya))}.')
    bel, ioi = {}, {}
    for y, u in sorted(dosya.items()):
        try:
            d, tam = kurumsal_oku(getir(s, u, timeout=120).content)
        except Exception as e:  # noqa: BLE001
            p.mesaj(f'{y}: tablo okunamadı ({str(e)[:80]})', True)
            continue
        if not tam:
            p.mesaj(f'{y}: yıl henüz tamamlanmadı (dört çeyrek yok); alınmadı.')
            continue
        if len(d['bel']) >= 75:
            bel[y] = d['bel']
        if len(d['ioi']) >= 40:
            ioi[y] = d['ioi']
    ortak = {'kategori': 'Ekonomi', 'alttema': 'Yerel yönetim bütçeleri', 'kaynak': KAYNAK, 'toplanabilir': True, 'ondalik': 0,
             'birim': 'Bin TL', 'yon': 'notr'}
    p.il_gosterge(dict(ortak, kod='mhs_belediye_gider', ad='Belediye bütçe giderleri',
                       aciklama='İldeki belediyeler (büyükşehir, il, ilçe, belde) ve bağlı idarelerinin yıllık bütçe giderleri toplamı, cari fiyatlarla.'),
                  bel, {y: sum(v.values()) for y, v in bel.items()})
    p.il_gosterge(dict(ortak, kod='mhs_ioi_gider', ad='İl özel idaresi bütçe giderleri',
                       aciklama='İl özel idaresinin yıllık bütçe giderleri (yalnızca büyükşehir olmayan 51 ilde il özel idaresi vardır), cari fiyatlarla.'),
                  ioi, {y: sum(v.values()) for y, v in ioi.items()}, en_az_il=40)
    return p.yaz(klasor) if klasor else p.yaz()
