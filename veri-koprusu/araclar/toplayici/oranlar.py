# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Nüfusa oranlanmış göstergeler (kişi başı, 10 bin kişiye …) — diğer paketlerden türetilir.

Sayı olarak toplanan göstergeler (dernek, vergi, harcama, sanayi çalışanı …) büyük illerde doğal olarak yüksek çıkar;
iller arası karşılaştırma için nüfusa bölünmüş hâlleri gerekir. Bu toplayıcı ağ isteği yapmaz: depodaki
veri/otomatik/*.json paketlerini okur, TÜİK ADNKS toplam nüfusuyla aynı yılın değerlerini oranlar.
Kaynak paket henüz yoksa (ör. dernekler bilgisayardan yüklenir) o oran atlanır.
"""
import json
import os

from ortak import CIKTI, Paket

IL_NUFUS = ('tuik_sdmx', 'tuik_nufus_t35_toplam')
ILCE_NUFUS = ('tuik_sdmx', 'tuik_ilce_nufus_t22_toplam')

# (paket, kaynak kod, yeni kod, ad, çarpan, birim, ondalık, yön, tema, alt tema, ilçe de?)
ORANLAR = [
    # dernek oranları derbis paketinin içinde hesaplanır (dernekler bilgisayardan toplanır)
    ('vgm', 'vkf_yeni_vakif', 'oran_vakif_100bin', '100 bin kişiye yeni vakıf', 1e5, 'Vakıf', 1, 'yuksek', 'Sivil toplum', 'Vakıflar', True),
    ('muhasebat', 'mhs_vergi_tahsilat', 'oran_vergi_kisi', 'Kişi başı genel bütçe vergi tahsilatı', 1000, 'TL', 0, 'yuksek', 'Ekonomi', 'Vergi gelirleri', False),
    ('muhasebat', 'mhs_mb_gider', 'oran_mb_gider_kisi', 'Kişi başı merkezi yönetim harcaması', 1000, 'TL', 0, 'notr', 'Ekonomi', 'Merkezi yönetim', False),
    ('muhasebat', 'mhs_mb_sermaye', 'oran_mb_yatirim_kisi', 'Kişi başı kamu yatırımı (merkezi yönetim)', 1000, 'TL', 0, 'yuksek', 'Ekonomi', 'Merkezi yönetim', False),
    ('muhasebat', 'mhs_mi_gider', 'oran_mi_gider_kisi', 'Kişi başı mahalli idare harcaması', 1000, 'TL', 0, 'notr', 'Ekonomi', 'Yerel yönetim bütçeleri', False),
    ('muhasebat', 'mhs_mi_vergi', 'oran_mi_vergi_kisi', 'Kişi başı yerel vergi geliri (mahalli idareler)', 1000, 'TL', 0, 'yuksek', 'Ekonomi', 'Yerel yönetim bütçeleri', False),
    ('muhasebat', 'mhs_belediye_gider', 'oran_bel_gider_kisi', 'Kişi başı belediye harcaması', 1000, 'TL', 0, 'notr', 'Ekonomi', 'Yerel yönetim bütçeleri', False),
    ('tobb_kapasite', 'tobbk_calisan', 'oran_sanayi_calisan_1000', '1000 kişiye kapasite raporlu sanayi çalışanı', 1000, 'Kişi', 1, 'yuksek', 'Ekonomi', 'Sanayi', False),
    ('tobb_kapasite', 'tobbk_rapor', 'oran_sanayi_tesis_10bin', '10 bin kişiye sanayi tesisi', 1e4, 'Tesis', 1, 'yuksek', 'Ekonomi', 'Sanayi', False),
    ('tobb_kapasite', 'tobbk_muhendis', 'oran_sanayi_muhendis_10bin', '10 bin kişiye sanayide çalışan mühendis', 1e4, 'Kişi', 1, 'yuksek', 'Ekonomi', 'Sanayi', False),
    ('epdk', 'epdk_elk_mesken', 'oran_elk_mesken_kisi', 'Kişi başı mesken elektrik tüketimi', 1e6, 'kWh', 0, 'notr', 'Enerji', 'Elektrik', False),
    ('epdk', 'epdk_elk_lisanssiz_kg', 'oran_lisanssiz_kg_kisi', 'Kişi başı lisanssız elektrik kurulu gücü', 1e6, 'W', 0, 'yuksek', 'Enerji', 'Elektrik', False),
    ('epdk', 'epdk_gaz_abone', 'oran_gaz_abone_100', '100 kişiye doğal gaz abonesi', 100, 'Abone', 1, 'yuksek', 'Enerji', 'Doğal gaz', False),
    ('epdk', 'epdk_gaz_tuketim', 'oran_gaz_kisi', 'Kişi başı doğal gaz tüketimi', 1e6, 'Sm³', 0, 'notr', 'Enerji', 'Doğal gaz', False),
    ('dhmi', 'dhmi_yolcu', 'oran_hava_yolcu_kisi', 'Kişi başı havalimanı yolcusu', 1, 'Yolcu', 2, 'notr', 'Ulaşım', 'Havalimanları', False),
    ('tuik_sdmx', 'tuik_motorlu_kara_tasit_i_topla', 'oran_tasit_1000', '1000 kişiye motorlu kara taşıtı', 1000, 'Taşıt', 0, 'notr', 'Ulaşım', 'Taşıtlar', False),
    ('tuik_sdmx', 'tuik_motorlu_kara_tasit_i_motos', 'oran_motosiklet_1000', '1000 kişiye motosiklet', 1000, 'Taşıt', 1, 'notr', 'Ulaşım', 'Taşıtlar', False),
    ('tuik_sdmx', 'tuik_motorlu_kara_tasit_i_kam_2', 'oran_kamyonet_1000', '1000 kişiye kamyonet', 1000, 'Taşıt', 1, 'notr', 'Ulaşım', 'Taşıtlar', False),
    ('tuik_sdmx', 'tuik_su_atiksu_belediye_c_dagit', 'oran_su_dagitilan_gun', 'Kişi başı günlük dağıtılan su (belediyeler, il nüfusuna göre)', 1e6 / 365, 'Litre', 0, 'notr', 'Çevre', 'Su ve atıksu', False),
    ('tuik_bulten', 'tbl_hukumlu_islendigi', 'oran_hukumlu_100bin', '100 bin kişiye cezaevine giren hükümlü (suçun işlendiği il)', 1e5, 'Kişi', 1, 'notr', 'Adalet', 'Ceza infaz', False),
    ('tuik_bulten', 'tbl_hukumlu_giren', 'oran_hukumlu_ikamet_100bin', '100 bin kişiye cezaevine giren hükümlü (ikamet ili)', 1e5, 'Kişi', 1, 'notr', 'Adalet', 'Ceza infaz', False),
    ('turkpatent', 'tpe_patent_basvuru', 'oran_patent_100bin', '100 bin kişiye patent başvurusu', 100000, 'Başvuru', 1, 'yuksek', 'Bilim ve teknoloji', 'Fikri mülkiyet', False),
    ('turkpatent', 'tpe_marka_basvuru', 'oran_marka_100bin', '100 bin kişiye marka başvurusu', 100000, 'Başvuru', 0, 'yuksek', 'Bilim ve teknoloji', 'Fikri mülkiyet', False),
    ('turkpatent', 'tpe_tasarim_basvuru', 'oran_tasarim_100bin', '100 bin kişiye tasarım başvurusu', 100000, 'Başvuru', 1, 'yuksek', 'Bilim ve teknoloji', 'Fikri mülkiyet', False),
    ('tuik_bulten', 'tbl_olum_dolasim', 'oran_olum_dolasim_100bin', '100 bin kişide dolaşım sistemi hastalıklarından ölüm', 100000, 'Kişi', 1, 'dusuk', 'Sağlık', 'Ölüm ve ölüm nedenleri', False),
    ('tuik_bulten', 'tbl_olum_tumor', 'oran_olum_tumor_100bin', '100 bin kişide tümörlerden (kanser dahil) ölüm', 100000, 'Kişi', 1, 'dusuk', 'Sağlık', 'Ölüm ve ölüm nedenleri', False),
    ('tuik_bulten', 'tbl_olum_solunum', 'oran_olum_solunum_100bin', '100 bin kişide solunum sistemi hastalıklarından ölüm', 100000, 'Kişi', 1, 'dusuk', 'Sağlık', 'Ölüm ve ölüm nedenleri', False),
    ('tuik_bulten', 'tbl_olum_dissal', 'oran_olum_dissal_100bin', '100 bin kişide dışsal yaralanma ve zehirlenmelerden ölüm', 100000, 'Kişi', 1, 'dusuk', 'Sağlık', 'Ölüm ve ölüm nedenleri', False),
    ('tuik_bulten', 'tbl_sinema_seyirci', 'oran_sinema_seyirci_kisi', 'Kişi başı sinemaya gidiş', 1, 'Kez', 2, 'yuksek', 'Kültür', 'Sinema ve tiyatro', False),
    ('tuik_bulten', 'tbl_tiyatro_seyirci', 'oran_tiyatro_seyirci_1000', '1000 kişiye tiyatro seyircisi', 1000, 'Seyirci', 0, 'yuksek', 'Kültür', 'Sinema ve tiyatro', False),
    ('tuik_bulten', 'tbl_kutuphane_uye', 'oran_kutuphane_uye_1000', '1000 kişiye halk kütüphanesi üyesi', 1000, 'Üye', 1, 'yuksek', 'Kültür', 'Kütüphaneler', False),
    ('tuik_bulten', 'tbl_hukumlu_giren', 'oran_hukumlu_100bin', '100 bin kişiye ceza infaz kurumuna giren hükümlü', 1e5, 'Kişi', 1, 'dusuk_iyi', 'Adalet ve güvenlik', 'Ceza infaz', False),
    ('saglik', 'sb_hemsire', 'oran_hemsire_10bin', '10 bin kişiye hemşire', 1e4, 'Kişi', 1, 'yuksek', 'Sağlık', 'Sağlık personeli', False),
    ('saglik', 'sb_ebe', 'oran_ebe_10bin', '10 bin kişiye ebe', 1e4, 'Kişi', 1, 'yuksek', 'Sağlık', 'Sağlık personeli', False),
    ('saglik', 'sb_uzman_hekim', 'oran_uzman_hekim_10bin', '10 bin kişiye uzman hekim', 1e4, 'Kişi', 1, 'yuksek', 'Sağlık', 'Sağlık personeli', False),
    ('saglik', 'sb_dis_hekimi', 'oran_dis_hekimi_10bin', '10 bin kişiye diş hekimi', 1e4, 'Kişi', 1, 'yuksek', 'Sağlık', 'Sağlık personeli', False),
    ('saglik', 'sb_eczaci', 'oran_eczaci_10bin', '10 bin kişiye eczacı', 1e4, 'Kişi', 1, 'yuksek', 'Sağlık', 'Sağlık personeli', False),
    ('saglik', 'sb_ameliyat', 'oran_ameliyat_1000', '1000 kişiye ameliyat', 1000, 'Ameliyat', 1, 'notr', 'Sağlık', 'Hizmet kullanımı', False),
    ('tobb', 'tobb_kurulan_sirket', 'oran_sirket_10bin', '10 bin kişiye kurulan şirket', 1e4, 'Şirket', 2, 'yuksek', 'Ekonomi', None, False),
]


# Aynı paketteki göstergelerin oranı: (paket, pay kodları, payda kodları (çıkarılacaklar '-' ile), yeni kod, ad, tema, alt tema, ilçe kodları|None, açıklama)
PAYLAR = [
    ('tuik_sdmx', ['tuik_nufus_t37_yogun_kent_nufus', 'tuik_nufus_t37_orta_kent_nufusu'],
     ['tuik_nufus_t37_yogun_kent_nufus', 'tuik_nufus_t37_orta_kent_nufusu', 'tuik_nufus_t37_kir_nufusu'],
     'oran_kent_nufus', 'Kentte yaşayan nüfus oranı', 'Nüfus', 'Kent ve kır', None,
     'TÜİK kent-kır sınıflamasına göre yoğun kent ve orta yoğun kentte yaşayanların toplam nüfusa oranı.'),
    ('tuik_sdmx', ['tuik_nufus_t22_il_ve_ilce_merke'], ['tuik_nufus_t22_toplam'],
     'oran_merkez_nufus', 'İl ve ilçe merkezlerinde yaşayan nüfus oranı', 'Nüfus', 'Kent ve kır',
     (['tuik_ilce_nufus_t22_il_ve_ilce'], ['tuik_ilce_nufus_t22_toplam']),
     'İl ve ilçe merkezlerinde yaşayanların toplam nüfusa oranı (kalanı belde ve köylerdedir).'),
    ('tuik_sdmx', ['tuik_ulusal_egitim_istati_yuk_2', 'tuik_ulusal_egitim_istati_yukse', 'tuik_ulusal_egitim_istati_dokto'],
     ['tuik_ulusal_egitim_istati_topla', '-tuik_ulusal_egitim_istati_bilin'],
     'oran_yuksekogretim_mezun', 'Yükseköğretim mezunu oranı (15 yaş ve üstü)', 'Eğitim', 'Eğitim düzeyi', None,
     '15 yaş ve üstü nüfusta yüksekokul, fakülte, yüksek lisans veya doktora bitirenlerin oranı; eğitim durumu bilinmeyenler paydadan çıkarılır.'),
]


def pay_seri(pk, pay, payda, seri=None):
    seri = seri or il_seri
    sp = [seri(pk, k) for k in pay]
    sd = [(-1 if k.startswith('-') else 1, seri(pk, k.lstrip('-'))) for k in payda]
    out = {}
    for y in set.intersection(*[set(x) for x in sp + [d for _, d in sd]]) if sp else set():
        for pl in sp[0][y]:
            try:
                a = sum(x[y][pl] for x in sp)
                b = sum(i * d[y][pl] for i, d in sd)
            except KeyError:
                continue
            if b:
                out.setdefault(y, {})[pl] = 100 * a / b
    return out


def kutuk(p):
    """Hemşehri verisinden (nüfus kütüğüne kayıtlı olunan il × ikamet edilen il) türetilen göstergeler."""
    try:
        h = json.load(open(os.path.join(os.path.dirname(CIKTI), 'hemsehri.json'), encoding='utf-8'))
        m, y = h['kutuk']['m'], int(h['kutuk']['yil'])
    except Exception:  # noqa: BLE001
        p.mesaj('Hemşehri verisi (veri/hemsehri.json) bulunamadı; kütük göstergeleri atlandı.')
        return
    ortak = {'kategori': 'Nüfus', 'alttema': 'Kütük ve hemşehri', 'kaynak': 'TÜİK ADNKS (nüfusa kayıtlı olunan il)',
             'kaynak_url': 'https://veriportali.tuik.gov.tr', 'yon': 'notr'}
    ktk = {pl: sum(m[pl - 1]) for pl in range(1, 82)}
    ikamet = {pl: sum(m[i][pl - 1] for i in range(81)) for pl in range(1, 82)}
    p.il_gosterge(dict(ortak, kod='oran_kutuk_nufus', ad='Kütük nüfusu (nüfusa kayıtlı olanlar)', birim='Kişi', ondalik=0, toplanabilir=True,
                       aciklama='Nüfus kütüğü bu ile kayıtlı olup Türkiye\'nin herhangi bir yerinde yaşayan kişi sayısı. Aile kütüğüne göre belirlenir, doğum yeri değildir.'),
                  {y: ktk}, {y: sum(ktk.values())})
    p.il_gosterge(dict(ortak, kod='oran_kutuk_ikamet', ad='Kütük nüfusunun il nüfusuna oranı', birim='Kat', ondalik=2, toplanabilir=False,
                       aciklama='Kütük nüfusunun ilde yaşayan nüfusa bölümü. 1\'in üstü ilin dışarıya göç verdiğini, altı dışarıdan nüfus çektiğini gösterir.'),
                  {y: {pl: ktk[pl] / ikamet[pl] for pl in ktk if ikamet[pl]}})
    p.il_gosterge(dict(ortak, kod='oran_kutuk_ilde', ad='Hemşehrilerin ilde yaşayan payı', birim='%', ondalik=1, toplanabilir=False, yon='yuksek',
                       aciklama='Nüfus kütüğü bu ile kayıtlı olanların yüzde kaçının yine bu ilde yaşadığı.'),
                  {y: {pl: 100 * m[pl - 1][pl - 1] / ktk[pl] for pl in ktk if ktk[pl]}})


def paket(ad):
    p = os.path.join(CIKTI, ad + '.json')
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:  # noqa: BLE001
        return None


def il_seri(pk, kod):
    """{yıl: {plaka: değer}}"""
    out = {}
    for y, arr in ((pk or {}).get('degerler', {}).get(kod) or {}).items():
        if isinstance(arr, list):
            out[int(y)] = {i + 1: v for i, v in enumerate(arr) if v is not None}
        elif isinstance(arr, dict):
            out[int(y)] = {int(k): v for k, v in arr.items() if v is not None}
    return out


def ilce_seri(pk, kod):
    return {int(y): {int(k): v for k, v in m.items() if v is not None} for y, m in ((pk or {}).get('ilce', {}).get(kod) or {}).items()}


def topla(katalog, s=None, klasor=None):
    p = Paket('oranlar', 'Nüfusa oranlanmış göstergeler (türetilmiş)', 'https://data.tuik.gov.tr', 'oran_')
    nuf_il = il_seri(paket(IL_NUFUS[0]), IL_NUFUS[1])
    nuf_ilce = ilce_seri(paket(ILCE_NUFUS[0]), ILCE_NUFUS[1])
    if not nuf_il:
        raise RuntimeError('İl nüfusu (TÜİK ADNKS) paketi bulunamadı; önce tuik_sdmx toplanmalı.')
    onbellek, eksik = {}, []
    for pad, kk, kod, ad, carp, birim, od, yon, tema, alt, ilce_de in ORANLAR:
        if pad not in onbellek:
            onbellek[pad] = paket(pad)
        pk = onbellek[pad]
        if not pk:
            eksik.append(pad)
            continue
        ac = (f'{ad}: ({kk} / toplam nüfus) × {int(carp) if carp >= 1 else carp}. Kaynak gösterge: {pk.get("kaynak", pad)}; '
              f'nüfus: TÜİK ADNKS. Aynı yılın değerleri kullanılır' + ('; tutarlar cari fiyatlarla' if birim == 'TL' else '') + '.')
        g = {'kod': kod, 'ad': ad, 'kategori': tema, 'birim': birim, 'ondalik': od, 'yon': yon, 'toplanabilir': False,
             'kaynak': 'Türetilmiş (' + str(pk.get('kaynak', pad)) + ' / TÜİK nüfus)', 'aciklama': ac}
        if alt:
            g['alttema'] = alt
        if str(pk.get('url', '')).startswith('http'):
            g['kaynak_url'] = pk['url']   # kaynak göstergenin bağlantısı (nüfus TÜİK ADNKS)
        seri = il_seri(pk, kk)
        d = {y: {pl: v / nuf_il[y][pl] * carp for pl, v in m.items() if nuf_il.get(y, {}).get(pl)} for y, m in seri.items() if y in nuf_il}
        trv = {}
        for y, v in ((pk.get('turkiye') or {}).get(kk) or {}).items():
            n = sum(nuf_il.get(int(y), {}).values())
            if v is not None and n:
                trv[int(y)] = v / n * carp
        p.il_gosterge(g, d, trv or None)
        if ilce_de and nuf_ilce:
            si = ilce_seri(pk, kk)
            di = {y: {k: v / nuf_ilce[y][k] * carp for k, v in m.items() if nuf_ilce.get(y, {}).get(k)} for y, m in si.items() if y in nuf_ilce}
            if di:
                p.ilce_gosterge(dict(g), di)
    for pad, pay, payda, kod, ad, tema, alt, ilce_k, ack in PAYLAR:
        pk = onbellek.get(pad) or paket(pad)
        if not pk:
            eksik.append(pad)
            continue
        g = {'kod': kod, 'ad': ad, 'kategori': tema, 'alttema': alt, 'birim': '%', 'ondalik': 1, 'yon': 'notr', 'toplanabilir': False,
             'kaynak': 'Türetilmiş (' + str(pk.get('kaynak', pad)) + ')', 'aciklama': ack}
        if str(pk.get('url', '')).startswith('http'):
            g['kaynak_url'] = pk['url']
        p.il_gosterge(g, pay_seri(pk, pay, payda))
        if ilce_k:
            di = pay_seri(pk, ilce_k[0], ilce_k[1], ilce_seri)
            if di:
                p.ilce_gosterge(dict(g), di)
    kutuk(p)
    if eksik:
        p.mesaj('Kaynak paketi henüz olmayan oranlar atlandı: ' + ', '.join(sorted(set(eksik))) + '.')
    return p.yaz(klasor) if klasor else p.yaz()
