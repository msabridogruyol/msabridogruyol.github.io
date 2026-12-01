# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""İlçe haritalarını ve 973 ilçelik indeksi üretir.

Kaynak: OCHA / HDX, Türkiye idari sınırları (COD-AB, ADM2). Sınırlar mapshaper ile
topolojiyi koruyarak sadeleştirilir (komşu ilçeler arasında boşluk kalmaz):

  npx mapshaper -i tur_polbna_adm2.shp encoding=utf8 -simplify 12% keep-shapes -clean \
      -o ilce12.json format=geojson precision=0.0001

Kullanım: python3 ilce_harita_uret.py <ilce12.json> <tam_cozunurluk.shp> <cikti_klasoru>
Çıktı: <klasör>/ilceler.json (indeks) ve <klasör>/ilce/NN.json (il başına SVG yolları)
"""
import json, math, os, re, sys, unicodedata
import shapefile
from shapely.geometry import shape
from shapely.ops import transform
import pyproj

TR_LOWER = str.maketrans({"I": "ı", "İ": "i"})
TR_UPPER = str.maketrans({"i": "İ", "ı": "I"})


def tr_lower(s):
    return s.translate(TR_LOWER).lower()


def tr_title(s):
    out = []
    for w in re.split(r"(\s+|-)", tr_lower(s.strip())):
        out.append(w[:1].translate(TR_UPPER).upper() + w[1:] if w and not w.isspace() and w != "-" else w)
    return "".join(out)


def fold(s):
    s = tr_lower(s).replace("ı", "i")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", fold(s)).strip("-")


# Kaynaktaki yazımları resmî yazıma çevir
DUZELT = {"Gazi Osmanpaşa": "Gaziosmanpaşa", "Oniki Şubat": "Onikişubat", "Marmara Ereğlisi": "Marmaraereğlisi"}


def main(simple_path, full_shp, out_dir):
    il_adlari = {i["kod"]: i["ad"] for i in json.load(open(os.path.join(out_dir, "tr-iller.json"), encoding="utf-8"))["iller"]}
    gj = json.load(open(simple_path, encoding="utf-8"))
    # Yüzölçümü: tam çözünürlüklü sınırlardan, Türkiye için eşit alanlı (Albers) projeksiyonla
    aea = pyproj.Transformer.from_crs("EPSG:4326", "+proj=aea +lat_1=37 +lat_2=41 +lat_0=39 +lon_0=35 +datum=WGS84 +units=m", always_xy=True).transform
    alan = {}
    r = shapefile.Reader(full_shp, encoding="utf-8")
    for sr in r.iterShapeRecords():
        import warnings; warnings.simplefilter("ignore", DeprecationWarning)
        alan[sr.record["pcode"]] = transform(aea, shape(sr.shape.__geo_interface__)).area / 1e6

    iller = {}
    for f in gj["features"]:
        p = f["properties"]
        plaka = int(p["pcode"][3:6])
        iller.setdefault(plaka, []).append(f)

    os.makedirs(os.path.join(out_dir, "ilce"), exist_ok=True)
    index = []
    for plaka, feats in sorted(iller.items()):
        geoms = [shape(f["geometry"]) for f in feats]
        minx = min(g.bounds[0] for g in geoms); miny = min(g.bounds[1] for g in geoms)
        maxx = max(g.bounds[2] for g in geoms); maxy = max(g.bounds[3] for g in geoms)
        k = math.cos(math.radians((miny + maxy) / 2))
        W, H, PAD = 640.0, 440.0, 8.0
        sx = (W - 2 * PAD) / ((maxx - minx) * k); sy = (H - 2 * PAD) / (maxy - miny)
        s = min(sx, sy)
        w = (maxx - minx) * k * s + 2 * PAD; h = (maxy - miny) * s + 2 * PAD
        P = lambda x, y: ((x - minx) * k * s + PAD, (maxy - y) * s + PAD)
        il_adi = il_adlari[plaka]
        out = []
        for f, g in zip(feats, geoms):
            p = f["properties"]
            kod = int(p["pcode"][3:])
            merkez = fold(p["adm2_tr"]) == fold(p["adm1_tr"])
            ad = "Merkez" if merkez else tr_title(p["adm2_tr"])
            ad = DUZELT.get(ad, ad)
            polys = [g] if g.geom_type == "Polygon" else list(g.geoms)
            d = []
            for poly in polys:
                for ring in [poly.exterior] + list(poly.interiors):
                    pts = [P(x, y) for x, y in ring.coords[:-1]]
                    if len(pts) < 3: continue
                    d.append("M" + " ".join("%.1f,%.1f" % pt for pt in pts) + "Z")
            c = g.representative_point()
            cx, cy = P(c.x, c.y)
            out.append({"kod": kod, "ad": ad, "slug": slug(ad), "d": "".join(d), "c": [round(cx, 1), round(cy, 1)]})
            index.append({"kod": kod, "plaka": plaka, "ad": ad, "slug": slug(ad), "alan": round(alan[p["pcode"]]), "merkez": merkez})
        out.sort(key=lambda x: (x["ad"] != "Merkez", fold(x["ad"])))
        with open(os.path.join(out_dir, "ilce", "%02d.json" % plaka), "w", encoding="utf-8") as fh:
            json.dump({"plaka": plaka, "il": il_adi, "viewBox": "0 0 %.0f %.0f" % (w, h), "ilceler": out}, fh, ensure_ascii=False, separators=(",", ":"))
    index.sort(key=lambda x: (x["plaka"], x["ad"] != "Merkez", fold(x["ad"])))
    with open(os.path.join(out_dir, "ilceler.json"), "w", encoding="utf-8") as fh:
        json.dump({"kaynak": "OCHA / HDX, Türkiye idari sınırları (COD-AB ADM2); alan: sınırlardan hesaplanan yaklaşık değer (km²)",
                   "ilceler": index}, fh, ensure_ascii=False, separators=(",", ":"))
    print(len(index), "ilçe,", len(iller), "il")


if __name__ == "__main__":
    main(*sys.argv[1:4])
