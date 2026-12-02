"""Hukuk Sade derleme çıktısını (cikti/*.json) site için hafif veri dosyalarına çevirir.

Kullanım: python3 hukuk-sade/araclar/site_veri.py <hukuk-sade proje klasörü>
Üretir:   hukuk-sade/veri/<kanun>.json  (okuma ekranı)
          hukuk-sade/veri/katalog.json  (kanun listesi ve sayılar)
          hukuk-sade/veri/dizin.json    (tüm kanunlarda arama dizini; ilk aramada yüklenir)
Yalnızca okura gösterilen alanlar alınır; iç notlar (hassasiyet gerekçesi, üretim bilgisi) yayımlanmaz.
"""
import json, os, sys

KAYNAK = sys.argv[1] if len(sys.argv) > 1 else "../hukuk-sade"
HEDEF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "veri")
TEMA = json.load(open(os.path.join(KAYNAK, "araclar", "temalar.json"), encoding="utf-8"))
SIRA = ["anayasa", "tmk", "tbk", "tck", "is", "tkhk", "kvkk", "kabahatler", "cmk", "hmk", "iyuk", "iik", "ttk", "ssgss"]

def sade(m):
    o = m["orijinal_metin"]
    s = m.get("seviyeler") or {}
    r = {
        "id": m["id"].split("-", 1)[1], "tur": m["tur"], "no": m["no"],
        "b": m.get("baslik_tam") or m["baslik"], "y": m["yapi"] + (m.get("ust_basliklar") or []),
        "d": m["yururluk"]["durum"], "k": m["anahtar_kavramlar"],
        "i": [x.split("-", 1)[1] for x in m["iliskili"] if x.startswith(m["kanun"] + "-")],
        "f": o.get("fikralar") or [], "v": o["dogrulama"]["durum"],
        "h": m["hukukcu_kontrolu"]["durum"],
        "s": {k: v for k, v in s.items() if v},
    }
    if m["yururluk"].get("not"): r["yn"] = m["yururluk"]["not"]
    if m.get("degisiklik_notu"): r["dn"] = m["degisiklik_notu"]
    if o.get("not"): r["on"] = o["not"]
    if o.get("dipnotlar"): r["dp"] = o["dipnotlar"]
    return r

tarih = ""
katalog, dizin, toplam = [], [], {"madde": 0, "yururlukte": 0, "cocuk": 0, "genc": 0, "yetiskin": 0}
for k in SIRA:
    d = json.load(open(os.path.join(KAYNAK, "cikti", k + ".json"), encoding="utf-8"))
    M = d["maddeler"]
    tarih = max(tarih, d["derleme_tarihi"])
    out = {"kanun": {x: d["kanun"].get(x) for x in ("id", "ad", "kisa", "no", "mevzuat_url")},
           "tarih": d["derleme_tarihi"], "maddeler": [sade(m) for m in M]}
    with open(os.path.join(HEDEF, k + ".json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    say = lambda l: sum(1 for m in M if (m.get("seviyeler") or {}).get(l))
    yur = sum(1 for m in M if m["yururluk"]["durum"] in ("yururlukte", "kismen_iptal"))
    t = TEMA[k]
    katalog.append({"id": k, "ad": d["kanun"]["ad"], "kisa": d["kanun"]["kisa"], "no": d["kanun"]["no"],
                    "madde": len(M), "yururlukte": yur, "cocuk": say("cocuk"), "genc": say("genc"), "yetiskin": say("yetiskin"),
                    "renk": t["vurgu"], "renk_koyu": t["vurgu_koyu_mod"], "derin": t["derin"],
                    "onayli": sum(1 for m in M if m["hukukcu_kontrolu"]["durum"] == "onaylandi")})
    for key in ("madde", "yururlukte", "cocuk", "genc", "yetiskin"):
        toplam[key] += katalog[-1][key]
    for m in M:
        dizin.append([k, m["id"].split("-", 1)[1], m["no"], m.get("baslik_tam") or m["baslik"], " ".join(m["anahtar_kavramlar"])])

with open(os.path.join(HEDEF, "katalog.json"), "w", encoding="utf-8") as f:
    json.dump({"tarih": tarih, "durum": "TASLAK - hukukçu kontrolünden geçmemiştir", "toplam": toplam, "kanunlar": katalog},
              f, ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(HEDEF, "dizin.json"), "w", encoding="utf-8") as f:
    json.dump(dizin, f, ensure_ascii=False, separators=(",", ":"))
print(toplam)
