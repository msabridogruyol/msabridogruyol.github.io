# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""ÖRNEK (SENTETİK) VERİ ÜRETİCİ — gerçek istatistik değildir.
Yalnızca Veri Köprüsü tasarımını gerçek veri yüklenmeden önizlemek için kullanılır.
Çıktı: ../ornek-veri.json  (sayfa ?ornek=1 ile açıldığında yüklenir)"""
import json, math, random, os

random.seed(2026)
HERE = os.path.dirname(os.path.abspath(__file__))
harita = json.load(open(os.path.join(HERE, "..", "assets", "tr-iller.json")))
iller = harita["iller"]
YILLAR = list(range(2018, 2025))

# Sentetik nüfus büyüklükleri (büyük şehirler daha büyük)
buyuk = {34: 15.5e6, 6: 5.7e6, 35: 4.4e6, 16: 3.1e6, 7: 2.6e6, 42: 2.3e6, 1: 2.2e6, 63: 2.1e6, 27: 2.1e6, 41: 2.0e6, 33: 1.9e6, 21: 1.8e6, 31: 1.6e6, 45: 1.4e6, 38: 1.4e6}
bolge_gelir = {"Marmara": 1.35, "Ege": 1.1, "İç Anadolu": 1.05, "Akdeniz": 1.0, "Karadeniz": 0.9, "Doğu Anadolu": 0.7, "Güneydoğu Anadolu": 0.68}
base = []
for il in iller:
    n = buyuk.get(il["kod"], math.exp(random.gauss(math.log(550e3), 0.55)))
    base.append({"nufus": n, "gelir": bolge_gelir[il["bolge"]] * random.uniform(0.85, 1.15), "genc": random.uniform(0.85, 1.25) * (1.25 if "Doğu" in il["bolge"] or "Güneydoğu" in il["bolge"] else 1)})

def seri(f):
    out = {}
    for t, y in enumerate(YILLAR):
        arr = []
        for i, b in enumerate(base):
            v = f(b, t, i)
            arr.append(None if v is None else round(v, 2))
        out[str(y)] = arr
    return out

degerler = {
    "nufus": seri(lambda b, t, i: round(b["nufus"] * (1 + 0.008 * t * random.uniform(0.3, 1.6)))),
    "dogurganlik": seri(lambda b, t, i: max(1.1, 1.9 * b["genc"] - 0.04 * t + random.gauss(0, .05))),
    "ortanca_yas": seri(lambda b, t, i: 33 / b["genc"] + 0.35 * t + random.gauss(0, .3)),
    "ogrenci_sayisi": seri(lambda b, t, i: round(b["nufus"] * 0.19 * b["genc"] * (1 + 0.021 * t) * random.uniform(.97, 1.03))),
    "ogretmen_sayisi": seri(lambda b, t, i: round(b["nufus"] * 0.012 * (1 + 0.012 * t) * random.uniform(.9, 1.1))),
    "kutuphane_sayisi": seri(lambda b, t, i: max(1, round((8 + b["nufus"] / 90e3) * (1 - 0.017 * t) * random.uniform(.85, 1.15)))),
    "okullasma": seri(lambda b, t, i: min(99.5, 78 + 9 * b["gelir"] / 1.35 + 0.6 * t + random.gauss(0, 1.2))),
    "hekim_sayisi": seri(lambda b, t, i: round(b["nufus"] * 0.0019 * b["gelir"] * (1 + 0.03 * t) * random.uniform(.85, 1.15))),
    "hastane_yatak": seri(lambda b, t, i: round(b["nufus"] * 0.0029 * (1 + 0.015 * t) * random.uniform(.8, 1.2))),
    "bebek_olum": seri(lambda b, t, i: max(3, 11 * b["genc"] / b["gelir"] - 0.25 * t + random.gauss(0, .6))),
    "kisi_basi_gelir": seri(lambda b, t, i: 62000 * b["gelir"] * (1.42 ** t) * random.uniform(.92, 1.08)),
    "issizlik": seri(lambda b, t, i: max(3, 11 / b["gelir"] + 1.5 * math.sin(t) + random.gauss(0, .8))),
    "ihracat": seri(lambda b, t, i: round(b["nufus"] * 0.9 * b["gelir"] ** 3 * (1 + 0.07 * t) * random.uniform(.5, 1.6))),
    "sinema_seyirci": seri(lambda b, t, i: None if t == 2 else round(b["nufus"] * 0.55 * b["gelir"] * (0.35 if t == 3 else 1) * random.uniform(.7, 1.3))),
    "muze_ziyaret": seri(lambda b, t, i: round(b["nufus"] * 0.3 * random.uniform(.2, 2.5) * (0.4 if t == 2 else 1 + 0.05 * t))),
}

G = lambda kod, ad, birim, kat, yon="notr", ond=0, top=False, formul=None, aciklama="": {
    "kod": kod, "ad": ad, "birim": birim, "kategori": kat, "kaynak": "ÖRNEK VERİ (sentetik)", "aciklama": aciklama,
    "yon": yon, "ondalik": ond, "toplanabilir": top, **({"formul": formul} if formul else {})}
gostergeler = [
    G("nufus", "Nüfus", "kişi", "Nüfus", top=True),
    G("dogurganlik", "Toplam doğurganlık hızı", "çocuk", "Nüfus", ond=2),
    G("ortanca_yas", "Ortanca yaş", "yaş", "Nüfus", ond=1),
    G("ogrenci_sayisi", "Öğrenci sayısı", "kişi", "Eğitim", top=True),
    G("ogretmen_sayisi", "Öğretmen sayısı", "kişi", "Eğitim", top=True),
    G("kutuphane_sayisi", "Kütüphane sayısı", "adet", "Eğitim", top=True),
    G("okullasma", "Net okullaşma oranı", "%", "Eğitim", "yuksek_iyi", 1),
    G("ogretmen_basina_ogrenci", "Öğretmen başına öğrenci", "öğrenci", "Eğitim", "dusuk_iyi", 1, formul="ogrenci_sayisi / ogretmen_sayisi"),
    G("kutuphane_bin_ogrenci", "Bin öğrenci başına kütüphane", "adet", "Eğitim", "yuksek_iyi", 2, formul="kutuphane_sayisi / ogrenci_sayisi * 1000"),
    G("hekim_sayisi", "Hekim sayısı", "kişi", "Sağlık", top=True),
    G("hastane_yatak", "Hastane yatak sayısı", "adet", "Sağlık", top=True),
    G("bebek_olum", "Bebek ölüm hızı", "binde", "Sağlık", "dusuk_iyi", 1),
    G("hekim_yuzbin", "Yüz bin kişi başına hekim", "hekim", "Sağlık", "yuksek_iyi", 0, formul="hekim_sayisi / nufus * 100000"),
    G("yatak_onbin", "On bin kişi başına yatak", "yatak", "Sağlık", "yuksek_iyi", 1, formul="hastane_yatak / nufus * 10000"),
    G("kisi_basi_gelir", "Kişi başına gelir", "TL", "Ekonomi", "yuksek_iyi", 0),
    G("issizlik", "İşsizlik oranı", "%", "Ekonomi", "dusuk_iyi", 1),
    G("ihracat", "İhracat", "bin $", "Ekonomi", "yuksek_iyi", 0, True),
    G("sinema_seyirci", "Sinema seyircisi", "kişi", "Kültür", "yuksek_iyi", 0, True),
    G("muze_ziyaret", "Müze ziyaretçisi", "kişi", "Kültür", "yuksek_iyi", 0, True),
    G("sinema_kisi_basi", "Kişi başına sinema seyirciliği", "kez", "Kültür", "yuksek_iyi", 2, formul="sinema_seyirci / nufus"),
]
temalar = [
    {"ad": "Nüfus", "aciklama": "Nüfus büyüklüğü, yaş yapısı ve doğurganlık.", "simge": "nufus"},
    {"ad": "Eğitim", "aciklama": "Öğrenci, öğretmen ve kütüphane altyapısı.", "simge": "egitim"},
    {"ad": "Sağlık", "aciklama": "Sağlık personeli, yatak kapasitesi ve temel sağlık sonuçları.", "simge": "saglik"},
    {"ad": "Ekonomi", "aciklama": "Gelir, istihdam ve dış ticaret.", "simge": "ekonomi"},
    {"ad": "Kültür", "aciklama": "Sinema ve müze katılımı.", "simge": "kultur"},
]
iliskiler = [
    {"a": "ogrenci_sayisi", "b": "kutuphane_sayisi", "not": ""},
    {"a": "ogrenci_sayisi", "b": "ogretmen_sayisi", "not": ""},
    {"a": "nufus", "b": "hekim_sayisi", "not": ""},
    {"a": "nufus", "b": "hastane_yatak", "not": ""},
]

# Dünya (sentetik)
ulkeler = [("TUR", "Türkiye"), ("DEU", "Almanya"), ("FRA", "Fransa"), ("ITA", "İtalya"), ("ESP", "İspanya"), ("POL", "Polonya"), ("GRC", "Yunanistan"),
           ("BGR", "Bulgaristan"), ("ROU", "Romanya"), ("HUN", "Macaristan"), ("USA", "ABD"), ("GBR", "Birleşik Krallık"), ("JPN", "Japonya"), ("KOR", "Güney Kore"),
           ("MEX", "Meksika"), ("BRA", "Brezilya"), ("IND", "Hindistan"), ("CHN", "Çin"), ("AZE", "Azerbaycan"), ("GEO", "Gürcistan"), ("IRN", "İran"), ("KAZ", "Kazakistan"), ("UZB", "Özbekistan")]
wbg = [("NY.GDP.PCAP.PP.CD", "Kişi başına GSYH (SAGP)", "$", 0, "yuksek_iyi", 38000, 0.5),
       ("SL.UEM.TOTL.ZS", "İşsizlik oranı", "%", 1, "dusuk_iyi", 7, 0.4),
       ("SE.TER.ENRR", "Yükseköğretim brüt okullaşma", "%", 1, "yuksek_iyi", 65, 0.3),
       ("SP.DYN.LE00.IN", "Doğumda beklenen yaşam süresi", "yıl", 1, "yuksek_iyi", 77, 0.05)]
dv = {}
for kod, ad, b, o, y, m, s in wbg:
    dv[kod] = {}
    for iso, _ in ulkeler:
        lvl = m * math.exp(random.gauss(0, s))
        dv[kod][iso] = {str(yy): round(lvl * (1 + 0.02 * (yy - 2015) * random.uniform(-.5, 1.5)), 2) for yy in range(2015, 2024)}
dunya = {"guncelleme": "2026-11-28", "kaynak": "ÖRNEK VERİ (sentetik)", "ulkeler": [{"iso3": i, "ad": a} for i, a in ulkeler],
         "gostergeler": [{"kod": k, "ad": a, "birim": b, "ondalik": o, "yon": y} for k, a, b, o, y, _, _ in wbg], "degerler": dv}

# ---- Afyonkarahisar ilçe ve köy ayrıntısı (sentetik) ----
ilce_idx = json.load(open(os.path.join(HERE, "..", "assets", "ilceler.json")))["ilceler"]
afy = [x for x in ilce_idx if x["plaka"] == 3]
POP = {"Merkez": 330e3, "Sandıklı": 55e3, "Dinar": 45e3, "Bolvadin": 45e3, "Emirdağ": 37e3, "Sinanpaşa": 36e3, "Şuhut": 35e3, "Çay": 31e3,
       "İhsaniye": 28e3, "İscehisar": 24e3, "Sultandağı": 14e3, "Çobanlar": 13e3, "Dazkırı": 10e3, "Başmakçı": 10e3, "Hocalar": 8e3, "Bayat": 7e3, "Evciler": 7e3, "Kızılören": 2.2e3}
IG = lambda kod, ad, birim, kat, yon="notr", ond=0, top=False, formul=None: {
    "kod": kod, "ad": ad, "birim": birim, "kategori": kat, "kaynak": "ÖRNEK VERİ (sentetik)", "aciklama": "", "yon": yon, "ondalik": ond, "toplanabilir": top, **({"formul": formul} if formul else {})}
ilce_gostergeler = [
    IG("nufus", "Nüfus", "kişi", "Nüfus", top=True),
    IG("yasli_orani", "65 yaş üstü nüfus oranı", "%", "Nüfus", ond=1),
    IG("nufus_yogunlugu", "Nüfus yoğunluğu", "kişi/km²", "Nüfus", ond=1, formul="nufus / alan"),
    IG("okul_sayisi", "Okul sayısı", "adet", "Eğitim", top=True),
    IG("ogrenci_sayisi", "Öğrenci sayısı", "kişi", "Eğitim", top=True),
    IG("okul_basina_ogrenci", "Okul başına öğrenci", "öğrenci", "Eğitim", ond=0, formul="ogrenci_sayisi / okul_sayisi"),
    IG("hekim_sayisi", "Hekim sayısı", "kişi", "Sağlık", top=True),
    IG("hekim_onbin", "On bin kişi başına hekim", "hekim", "Sağlık", "yuksek_iyi", 1, formul="hekim_sayisi / nufus * 10000"),
    IG("tarim_alani", "Tarım alanı", "dekar", "Ekonomi", top=True),
    IG("buyukbas", "Büyükbaş hayvan sayısı", "baş", "Ekonomi", top=True),
]
det_ilce = {k["kod"]: {} for k in ilce_gostergeler if not k.get("formul")}
koyler = []
for x in afy:
    p0 = POP.get(x["ad"], 10e3); trend = 0.012 if x["merkez"] else random.uniform(-0.025, 0.004)
    yasli0 = (9 if x["merkez"] else random.uniform(15, 24))
    okul = max(4, round(p0 / 2600 * random.uniform(.8, 1.2)))
    for t, y in enumerate(YILLAR):
        n = round(p0 * (1 + trend) ** t)
        det_ilce["nufus"].setdefault(str(y), {})[x["kod"]] = n
        det_ilce["yasli_orani"].setdefault(str(y), {})[x["kod"]] = round(yasli0 + 0.35 * t + random.gauss(0, .2), 1)
        det_ilce["okul_sayisi"].setdefault(str(y), {})[x["kod"]] = max(3, okul - (t // 3 if not x["merkez"] else -(t // 2)))
        det_ilce["ogrenci_sayisi"].setdefault(str(y), {})[x["kod"]] = round(n * (0.17 if x["merkez"] else 0.13) * (1 - 0.01 * t))
        det_ilce["hekim_sayisi"].setdefault(str(y), {})[x["kod"]] = max(2, round(n * (0.0024 if x["merkez"] else 0.0011) * (1 + 0.03 * t) * random.uniform(.9, 1.1)))
        det_ilce["tarim_alani"].setdefault(str(y), {})[x["kod"]] = round(x["alan"] * 1000 * random.uniform(.35, .55) * (1 - 0.004 * t))
        det_ilce["buyukbas"].setdefault(str(y), {})[x["kod"]] = round(x["alan"] * random.uniform(12, 30) * (1 + 0.02 * t))
    nk = max(3, round(x["alan"] / random.uniform(30, 45)))
    kpop = p0 * (0.12 if x["merkez"] else random.uniform(.3, .5))
    w = [random.lognormvariate(0, .7) for _ in range(nk)]; sw = sum(w)
    for j in range(nk):
        k0 = max(12, kpop * w[j] / sw); kt = random.gauss(-0.022, 0.018)
        koyler.append({"ilce": x["kod"], "ad": "Örnek köy %d" % (j + 1), "tur": "Köy",
                       "d": {"nufus": {str(y): max(3, round(k0 * (1 + kt) ** t)) for t, y in enumerate(YILLAR)},
                             "hane": {"0": max(2, round(k0 * (1 + kt) ** 6 / random.uniform(2.3, 3.1)))},
                             "rakim": {"0": round(random.uniform(900, 1500))},
                             "uzaklik": {"0": round(random.uniform(4, 45))}}})
koy_alanlar = [{"kod": "nufus", "ad": "Nüfus", "birim": "kişi", "ondalik": 0}, {"kod": "hane", "ad": "Hane sayısı", "birim": "hane", "ondalik": 0},
               {"kod": "rakim", "ad": "Rakım", "birim": "m", "ondalik": 0}, {"kod": "uzaklik", "ad": "İlçe merkezine uzaklık", "birim": "km", "ondalik": 0}]
detay_veri = {"3": {"plaka": 3, "ilce": det_ilce, "koyler": koyler}}
detay = {"3": {"ilce": len(afy), "koy": len(koyler), "yillar": [YILLAR[0], YILLAR[-1]]}}

ds = {"ornek": True, "guncelleme": "2026-11-28", "kaynaklar": [{"ad": "ÖRNEK VERİ — gerçek istatistik değildir"}],
      "temalar": temalar, "gostergeler": gostergeler, "degerler": degerler, "turkiye": {}, "iliskiler": iliskiler, "dunya": dunya,
      "ilce_gostergeler": ilce_gostergeler, "koy_alanlar": koy_alanlar, "detay": detay, "detay_veri": detay_veri,
      "kategoriler": {"il": {"Gelişmişlik kademesi (örnek)": {str(il["kod"]): str(min(6, max(1, int(7 - base[i]["gelir"] * 4.4 + random.uniform(-.6, .6))))) + ". kademe" for i, il in enumerate(iller)}},
                      "ilce": {"Kırsallık (örnek)": {str(x["kod"]): ("Kentsel" if x["merkez"] else "Kırsal" if POP.get(x["ad"], 1e4) < 20e3 else "Ara") for x in afy}}}}
out = os.path.join(HERE, "..", "ornek-veri.json")
json.dump(ds, open(out, "w"), ensure_ascii=False, separators=(",", ":"))
print("yazıldı:", out, os.path.getsize(out), "bayt")
