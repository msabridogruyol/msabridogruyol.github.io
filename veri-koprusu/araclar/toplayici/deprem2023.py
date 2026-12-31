# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""6 Şubat 2023 Kahramanmaraş merkezli depremler — il bazında hasar tespit sonuçları (11 il).

Kaynak: Cumhurbaşkanlığı Strateji ve Bütçe Başkanlığı, "Kahramanmaraş ve Hatay Depremleri Yeniden İmar ve Gelişme Raporu"
  2024 sürümü, Tablo 7: Binalardaki hasar durumu ve kaldırılan enkaz sayısı (Ocak 2024; kaynak ÇŞİDB ve AFAD)
    il, yıkık, acil yıkılacak, ağır hasarlı, orta hasarlı, az hasarlı ve hasarsız, kaldırılan enkaz
  2026 sürümü, Tablo 7: Orta ve daha üstü hasarlı konut, ticarethane, ahır ve samanlık sayısı (26 Ocak 2026; kaynak ÇŞİDB)
Tek bir olayın verisidir; değerler 2023 yılına yazılır, veri tarihi açıklamada belirtilir.
Bina bina sorgu ekranından (hasartespit.csb.gov.tr) veri alınmaz.
"""
import re

from ortak import Paket, getir, il_plaka

R2024 = 'https://www.sbb.gov.tr/wp-content/uploads/2024/02/Kahramanmaras-ve-Hatay-Depremleri-Yeniden-Imar-ve-Gelisme-Raporu-1.pdf'
R2026 = 'https://www.sbb.gov.tr/wp-content/uploads/2026/02/Kahramanmaras-ve-Hatay-Depremleri-Yeniden-Imar-ve-Gelisme-Raporu.pdf'
SAYFA = 'https://www.sbb.gov.tr/kahramanmaras-ve-hatay-depremleri-yeniden-imar-ve-gelisme-raporu-06022024/'
ILLER = {'Adana', 'Adıyaman', 'Diyarbakır', 'Elazığ', 'Gaziantep', 'Hatay', 'Kahramanmaraş', 'Kilis', 'Malatya', 'Osmaniye', 'Şanlıurfa'}


def tablo(icerik, baslik_rx, sutun):
    """Başlığı tutan sayfadaki il satırları: {plaka: [sayılar]} (yalnız 11 deprem ili, sütun sayısı tutanlar)"""
    import pypdfium2 as pdfium
    belge = pdfium.PdfDocument(icerik)
    for i in range(len(belge)):
        t = belge[i].get_textpage().get_text_range()
        m = re.search(baslik_rx, t)
        if not m:
            continue
        out = {}
        for satir in t[m.end():].splitlines():
            s = re.match(r'\s*([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+([\d.\s]+)$', satir.strip())
            if not s or s.group(1) not in ILLER:
                if out and re.match(r'\s*(Toplam|Kaynak)', satir):
                    break
                continue
            ss = [int(x.replace('.', '')) for x in s.group(2).split()]
            if len(ss) == sutun:
                out[il_plaka(s.group(1))] = ss
        if len(out) == len(ILLER):
            return out
    return None


def topla(katalog, s, klasor=None):
    p = Paket('deprem2023', '6 Şubat 2023 depremleri hasar tespiti (SBB)', SAYFA, 'dep23_')
    ortak = {'kategori': 'Afet ve kaza', 'alttema': '6 Şubat 2023 depremleri', 'kaynak': 'Strateji ve Bütçe Başkanlığı (ÇŞİDB, AFAD)', 'kaynak_url': SAYFA,
             'ondalik': 0, 'yon': 'dusuk_iyi'}
    tek = ' Yalnızca 6 Şubat 2023 depremlerinden etkilenen 11 il için vardır; tek bir olayın verisidir.'
    b = tablo(getir(s, R2024, timeout=180).content, r'Tablo \d+: Binalardaki Hasar Durumu ve Kaldırılan Enkaz Sayısı[^\n]*', 6)
    if not b:
        raise RuntimeError('2024 raporunda bina hasar tablosu okunamadı.')
    not24 = ' Kaynak: SBB, Kahramanmaraş ve Hatay Depremleri Yeniden İmar ve Gelişme Raporu (Şubat 2024), Tablo 7; veri tarihi Ocak 2024, ÇŞİDB ve AFAD.' + tek
    def il(f):
        return {2023: {pl: f(v) for pl, v in b.items()}}
    def tr(d):
        return {y: sum(x.values()) for y, x in d.items()}
    for k, ad, f, ack in [
        ('yikik', 'Yıkık bina sayısı', lambda v: v[0], 'Hasar tespitinde yıkık olarak kaydedilen bina sayısı.'),
        ('acil', 'Acil yıkılacak bina sayısı', lambda v: v[1], 'Acil yıkılması gerektiği tespit edilen bina sayısı.'),
        ('agir', 'Ağır hasarlı bina sayısı', lambda v: v[2], 'Ağır hasarlı olarak tespit edilen bina sayısı.'),
        ('orta', 'Orta hasarlı bina sayısı', lambda v: v[3], 'Orta hasarlı olarak tespit edilen bina sayısı.'),
        ('yag', 'Yıkık, acil yıkılacak veya ağır hasarlı bina sayısı', lambda v: v[0] + v[1] + v[2], 'Yıkık, acil yıkılacak ve ağır hasarlı binaların toplamı.'),
        ('enkaz', 'Kaldırılan enkaz sayısı', lambda v: v[5], 'Ocak 2024 itibarıyla kaldırılan enkaz (bina) sayısı.'),
    ]:
        d = il(f)
        p.il_gosterge(dict(ortak, kod='dep23_' + k, ad=ad + ' (6 Şubat 2023 depremleri)', birim='Bina', toplanabilir=True, aciklama=ack + not24), d, tr(d), en_az_il=11)
    oran = {2023: {pl: round(100 * (v[0] + v[1] + v[2]) / sum(v[:5]), 1) for pl, v in b.items()}}
    top = [sum(v[:5]) for v in b.values()]; yag = [v[0] + v[1] + v[2] for v in b.values()]
    p.il_gosterge(dict(ortak, kod='dep23_agir_oran', ad='Ağır hasar oranı (6 Şubat 2023 depremleri)', birim='%', ondalik=1, toplanabilir=False,
                       aciklama='Hasar tespiti yapılan binalar içinde yıkık, acil yıkılacak veya ağır hasarlı olanların oranı.' + not24),
                  oran, {2023: round(100 * sum(yag) / sum(top), 1)}, en_az_il=11)
    try:
        k = tablo(getir(s, R2026, timeout=180).content, r'Tablo \d+: Hasar Tespit Durumu- ?Konut, Ticarethane ve Ahır-Samanlık[^\n]*', 3)
    except Exception as e:  # noqa: BLE001
        k = None
        p.mesaj(f'2026 raporu indirilemedi: {str(e)[:100]}', True)
    if k:
        not26 = ' Kaynak: SBB, Kahramanmaraş ve Hatay Depremleri Yeniden İmar ve Gelişme Raporu (Şubat 2026), Tablo 7; veri tarihi 26 Ocak 2026, ÇŞİDB.' + tek
        for j, (kk, ad, birim) in enumerate([('konut', 'Orta ve üstü hasarlı konut sayısı', 'Konut'), ('ticarethane', 'Orta ve üstü hasarlı ticarethane sayısı', 'İşyeri'),
                                             ('ahir', 'Orta ve üstü hasarlı ahır ve samanlık sayısı', 'Yapı')]):
            d = {2023: {pl: v[j] for pl, v in k.items()}}
            p.il_gosterge(dict(ortak, kod='dep23_' + kk, ad=ad + ' (6 Şubat 2023 depremleri)', birim=birim, toplanabilir=True,
                               aciklama='Orta hasarlı, ağır hasarlı, acil yıkılacak veya yıkık olarak tespit edilenler (hak sahipliğine esas sayım).' + not26), d, tr(d), en_az_il=11)
    else:
        p.mesaj('2026 raporunda konut tablosu okunamadı.', True)
    return p.yaz(klasor) if klasor else p.yaz()
