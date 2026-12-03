#!/usr/bin/env python3
"""mevzuat.gov.tr düz metnini (document.body.innerText) madde kayıtlarına ayırır.
Kullanım: python3 -I araclar/resmi_ayristir.py <kanun_id> <ham.txt> <cikti.json> [kaynak_url]"""
import json, re, sys
kid, ham, cikti = sys.argv[1:4]
url = sys.argv[4] if len(sys.argv) > 4 else "mevzuat.gov.tr"
T = open(ham, encoding="utf-8").read().replace("\r", "")
L = [l.strip() for l in T.split("\n")]
BUYUK = "A-ZÇĞİÖŞÜÂÎÛ"
YAPI_RE = re.compile(rf"^(BAŞLANGIÇ|[{BUYUK} ]+ (KİTAP|KISIM|BÖLÜM|AYIRIM))$")
SEVIYE = {"KİTAP": 0, "KISIM": 1, "BÖLÜM": 2, "AYIRIM": 3, "BAŞLANGIÇ": 0}
MADDE_RE = re.compile(r"^(Geçici Madde|GEÇİCİ MADDE|Ek Madde|EK MADDE|Madde|MADDE)\s+(\d+(?:/[A-Za-z])?)\.?\s*(?:[–-]|(?=\())\s*(.*)$")
DN_RE = re.compile(r"\[(\d+)\]")
# gövde sonu ve dipnotlar
son = len(L)
for i, l in enumerate(L):
    if "İŞLENEMEYEN HÜKÜMLER" in l or re.match(r"^\[1\]\s", l):
        son = i; break
dipnot = {}
cur = None
for l in L[son:]:
    m = re.match(r"^\[(\d+)\]\s*(.*)$", l)
    if m:
        cur = m.group(1); dipnot[cur] = m.group(2)
    elif cur and l and not re.match(r"^\[\d+\]", l):
        pass  # dipnotlar tek satır kabul edilir; ek satırlar işlenemeyen hükümlerdir
G = L[:son]
def baslik_mi(l):
    s = DN_RE.sub("", l).strip()
    if not s or len(s) > 160 or s.startswith("(") or YAPI_RE.match(s): return False
    if s[-1] in ".;:,": return False
    return True
def tip(s):
    m = re.match(r"^([A-ZÇĞİÖŞÜ]|[IVXL]+|\d+|[a-zçğıöşü]{1,3})\.\s", s)
    if not m: return None
    p = m.group(1)
    if re.fullmatch(r"[IVXL]+", p) and p != "I": return 2
    if p == "I": return "I"
    if p.isdigit(): return 3
    if p.isupper(): return 1
    return 4 if len(p) == 1 else 5
yapi = {}; stack = {}; son_harf = None
kayit = {}; sira = []
i = 0; bekleyen = []
madde_satir = [j for j, l in enumerate(G) if MADDE_RE.match(l)]
# her madde için: başlangıç satırı, gövde (sonraki maddeye kadar), sondaki başlık satırları sonraki maddeye ait
onceki_bitis = 0
for n, j in enumerate(madde_satir):
    bitis = madde_satir[n + 1] if n + 1 < len(madde_satir) else len(G)
    # j'den önceki aralıkta (onceki_bitis..j) yapı ve başlık satırları
    k = onceki_bitis
    yeni_baslik = False
    while k < j:
        l = G[k]
        ym = YAPI_RE.match(l)
        if ym:
            anahtar = ym.group(2) or "BAŞLANGIÇ"
            sv = SEVIYE[anahtar]
            ad = ""
            if anahtar != "BAŞLANGIÇ":
                for q in range(k + 1, min(k + 6, j)):
                    if G[q]:
                        if G[q].upper() == G[q] and not MADDE_RE.match(G[q]): ad = G[q]; k = q
                        break
            for s in list(yapi):
                if s >= sv: del yapi[s]
            yapi[sv] = l + (" - " + ad if ad else "")
            stack = {}
        elif l and baslik_mi(l):
            s = DN_RE.sub("", l).strip()
            t = tip(s)
            if t == "I":
                t = 1 if son_harf == "H" and 2 not in stack else 2
            if t is None:
                stack = {}; t = 9
            if t == 1: son_harf = s[0]
            for s2 in list(stack):
                if s2 >= t: del stack[s2]
            stack[t] = l
            yeni_baslik = True
        k += 1
    m = MADDE_RE.match(G[j])
    g1 = m.group(1).replace("İ", "I").lower()
    tur = "gecici" if g1.startswith("geç") else ("ek" if g1.startswith("ek") else "madde")
    no = m.group(2)
    # gövde: j..bitis, sondaki başlık/yapı satırlarını ayır
    govde = [x for x in [m.group(3)] + G[j + 1:bitis]]
    kes = len(govde)
    q = kes - 1
    while q > 0:
        if not govde[q]: q -= 1; continue
        if baslik_mi(govde[q]) or YAPI_RE.match(govde[q]) or (q > 0 and YAPI_RE.match(next((g for g in reversed(govde[:q]) if g), "") or "")):
            kes = q; q -= 1; continue
        break
    # yapı adı satırı (büyük harf) da kesilmeli: yukarıdaki döngü kapsar
    fikralar = [x for x in govde[:kes] if x]
    onceki_bitis = j + kes if kes < len(govde) else bitis
    if kes < len(govde):
        onceki_bitis = j + 1 + (kes - 1) if kes > 0 else j
        # govde[0] satır j'ye karşılık gelir; govde[kes] satır j+kes
        onceki_bitis = j + kes
    not_ = None
    if fikralar:
        nm = re.match(r"^(\((?:Değişik|Ek|Mülga|İptal)[^)]*\))\s*(.*)$", fikralar[0])
        if nm and fikralar[0].startswith("(") and not nm.group(2):
            not_ = nm.group(1); fikralar = fikralar[1:]
        elif nm and re.match(r"^\((Değişik|Ek|Mülga):\s", fikralar[0]):
            not_ = nm.group(1); fikralar[0] = nm.group(2)
    basliklar = [stack[s] for s in sorted(stack)]
    bas = DN_RE.sub("", basliklar[-1]).strip() if basliklar and (yeni_baslik or tur == "madde") else ""
    bas = re.sub(r"^([A-ZÇĞİÖŞÜ]|[IVXL]+|\d+|[a-zçğıöşü]{1,3})\.\s+", "", bas)
    refs = set(DN_RE.findall(" ".join(fikralar + basliklar + [not_ or ""])))
    pre = {"madde": "m", "gecici": "g", "ek": "e"}[tur]
    mid = f"{kid}-{pre}{no}"
    if mid in kayit:  # tekrar (işlenemeyen hükümler vb.) - ilkini koru
        continue
    kayit[mid] = {"baslik": bas or (f"Geçici Madde {no}" if tur == "gecici" else f"Madde {no}"), "not": not_,
                  "yapi": [yapi[s] for s in sorted(yapi)],
                  "ust_basliklar": [DN_RE.sub("", b).strip() for b in (basliklar[:-1] if bas else basliklar)],
                  "fikralar": fikralar, "kaynak": url, "tarih": None,
                  "dipnotlar": [f"[{r}] {dipnot[r]}" for r in sorted(refs, key=int) if r in dipnot]}
    sira.append(mid)
json.dump({"kanun": kid, "aciklama": "mevzuat.gov.tr resmî metninden otomatik ayrıştırıldı (resmi_ayristir.py).", "maddeler": kayit},
          open(cikti, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
mulga = [k for k, v in kayit.items() if v["not"] and v["not"].startswith("(Mülga") and not v["fikralar"]]
bos = [k for k, v in kayit.items() if not v["fikralar"] and k not in mulga]
print(f"{len(kayit)} kayıt · mülga {len(mulga)} · boş {len(bos)} {bos[:10]} · dipnot {len(dipnot)}")
