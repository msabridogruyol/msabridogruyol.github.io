# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""İl ve ilçe resmî bağlantıları: belediye, kaymakamlık, valilik web siteleri.

Türkiye'de alan adları büyük ölçüde düzenlidir (konya.bel.tr, meram.bel.tr, konya.gov.tr, meram.gov.tr),
ama aynı adı taşıyan ilçelerde (Ereğli, Merkez…) ya da eski/yeni adlarda sapmalar olur. Bu yüzden
her ilçe için birkaç aday adres denenir ve yalnızca sayfası gerçekten o kuruma ait görünenler alınır:
  • sayfa açılmalı (HTTP 200),
  • metinde ilçenin adı ve "belediye" (belediye için) ya da "kaymakam" (kaymakamlık için) geçmeli,
  • aynı adlı başka ilçe varsa ilin adı da geçmeli.
Doğrulanamayan adres yazılmaz; sitede o bağlantı görünmez.

Çıktı: veri/otomatik/belediye_linkleri.json
  {"alindi": "...", "il": {"42": {"belediye": url, "valilik": url, "buyuksehir": true}},
   "ilce": {"42009": {"belediye": url, "kaymakamlik": url}}}
"""
import concurrent.futures as cf
import datetime as dt
import json
import os
import re
import sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import norm, oturum  # noqa: E402

KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BUYUKSEHIR = {1, 6, 7, 9, 10, 16, 20, 21, 25, 26, 27, 31, 33, 34, 35, 38, 41, 42, 44, 45, 46, 47, 48, 52, 54, 55, 59, 61, 63, 65}
S = oturum()
# Otomatik doğrulamanın geçemediği (sayfası betikle yüklenen ya da yurt dışından erişimi kısıtlı)
# ama adresi kesin bilinen il belediyeleri. Doğrulama başarısız olursa bunlar kullanılır.
IL_BELEDIYE_ELLE = {34: 'https://www.ibb.istanbul', 41: 'https://www.kocaeli.bel.tr', 26: 'https://www.eskisehir.bel.tr',
                    48: 'https://www.mugla.bel.tr', 44: 'https://www.malatya.bel.tr', 65: 'https://www.van.bel.tr', 9: 'https://www.aydin.bel.tr',
                    19: 'https://www.corum.bel.tr', 23: 'https://www.elazig.bel.tr', 32: 'https://www.isparta.bel.tr', 58: 'https://www.sivas.bel.tr'}


def alan(s):
    return re.sub(r'[^a-z0-9]', '', norm(s))


def sayfa(url):
    """(son adres, normalleştirilmiş başlık, normalleştirilmiş metin) ya da None"""
    try:
        r = S.get(url, timeout=12, allow_redirects=True)
        if r.status_code != 200 or 'html' not in r.headers.get('content-type', 'text/html'):
            return None
        r.encoding = r.apparent_encoding if not r.encoding or r.encoding.lower() == 'iso-8859-1' else r.encoding
        m = re.search(r'<title[^>]*>(.*?)</title>', r.text[:200000], re.S | re.I)
        metin = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', r.text[:400000], flags=re.S | re.I)
        return r.url, norm(m.group(1) if m else ''), norm(re.sub(r'<[^>]+>', ' ', metin))
    except Exception:  # noqa: BLE001
        return None


def dogrula(adaylar, ad, kelime, il_ad=None, rakipler=()):
    """Adayları sırayla dener; doğrulanan ilk adresi ve il adının sayfadaki ağırlığını döndürür.
    Aynı adlı ilçelerde (Ereğli, Kemalpaşa…) il adının sayfanın başlığında ya da ilk bölümünde
    geçmesi ya da sayfada il adı geçip aynı adlı öteki ilçelerin illerinin hiç geçmemesi şarttır
    (ör. eregli.bel.tr'de Konya geçiyor, Zonguldak geçmiyor: Konya Ereğli)."""
    n_ad, n_il = norm(ad), norm(il_ad) if il_ad else None
    for host in adaylar:
        for url in (f'https://www.{host}', f'https://{host}', f'http://www.{host}'):
            s = sayfa(url)
            if not s:
                continue
            son_url, baslik, metin = s
            if n_ad in metin and kelime in metin:
                agirlik = 0
                if n_il:
                    il_onde = n_il in baslik or n_il in metin[:1500] or n_il.replace(' ', '') in host
                    ayirt = n_il in metin and not any(norm(r) in metin for r in rakipler)
                    if not (il_onde or ayirt):
                        break
                    agirlik = metin.count(n_il) + (50 if n_il in baslik else 0)
                return re.sub(r'(https?://[^/]+).*', r'\1', son_url), agirlik
            break  # alan adı açıldı ama kuruma ait görünmüyor: diğer şemaları deneme
    return None


def main(cikti):
    iller = {x['kod']: x for x in json.load(open(os.path.join(KOK, 'assets', 'tr-iller.json'), encoding='utf-8'))['iller']}
    ilceler = json.load(open(os.path.join(KOK, 'assets', 'ilceler.json'), encoding='utf-8'))['ilceler']
    say = Counter(norm(x['ad']) for x in ilceler)
    isler = {}
    with cf.ThreadPoolExecutor(max_workers=24) as ex:
        for pl, il in iller.items():
            a = alan(il['ad'])
            ek = ['afyon.bel.tr'] if pl == 3 else []
            isler[ex.submit(dogrula, [f'{a}.bel.tr'] + ek, il['ad'], 'belediye')] = ('il', pl, 'belediye')
            isler[ex.submit(dogrula, [f'{a}.gov.tr'], il['ad'], 'valilik')] = ('il', pl, 'valilik')
        for x in ilceler:
            il = iller[x['plaka']]
            if x.get('merkez') and x['plaka'] not in BUYUKSEHIR:
                continue  # merkez ilçede belediye il belediyesidir, kaymakamlık yoktur (valilik)
            a, ia = alan(x['ad']), alan(il['ad'])
            cift = say[norm(x['ad'])] > 1
            il_ad = il['ad'] if cift else None
            rakip = [iller[z['plaka']]['ad'] for z in ilceler if cift and norm(z['ad']) == norm(x['ad']) and z['plaka'] != x['plaka']]
            ek_ad = {('Ereğli', 67): ['karadenizeregli', 'kdzeregli']}.get((x['ad'], x['plaka']), [])
            bel = [f'{e}.bel.tr' for e in ek_ad] + ([f'{a}.bel.tr', f'{ia}{a}.bel.tr', f'{a}{ia}.bel.tr'] if not cift else [f'{ia}{a}.bel.tr', f'{a}{ia}.bel.tr', f'{a}.bel.tr'])
            kay = [f'{e}.gov.tr' for e in ek_ad] + ([f'{a}.gov.tr', f'{ia}{a}.gov.tr', f'{a}{ia}.gov.tr'] if not cift else [f'{ia}{a}.gov.tr', f'{a}{ia}.gov.tr', f'{a}.gov.tr'])
            isler[ex.submit(dogrula, bel, x['ad'], 'belediye', il_ad, rakip)] = ('ilce', x['kod'], 'belediye')
            isler[ex.submit(dogrula, kay, x['ad'], 'kaymakam', il_ad, rakip)] = ('ilce', x['kod'], 'kaymakamlik')
        out = {'il': {}, 'ilce': {}}
        agir = {}
        for i, f in enumerate(cf.as_completed(isler)):
            tur, kod, alan_adi = isler[f]
            sonuc = f.result()
            if sonuc:
                out[tur].setdefault(str(kod), {})[alan_adi] = sonuc[0]
                agir[(str(kod), alan_adi)] = sonuc[1]
            if i % 200 == 0:
                print(f'  {i}/{len(isler)}', flush=True)
    # Aynı adres birden çok ilçeye düştüyse: il adının sayfada en ağır geçtiği ilçede bırak, diğerlerinden sil
    sahip = {}
    for kod, v in out['ilce'].items():
        for t, url in v.items():
            sahip.setdefault(url, []).append((agir.get((kod, t), 0), kod, t))
    for url, liste in sahip.items():
        if len(liste) > 1:
            liste.sort(reverse=True)
            esit = liste[0][0] == liste[1][0]
            for _, kod, t in (liste if esit else liste[1:]):
                out['ilce'][kod].pop(t, None)
            print(f'  çakışma {url}: ' + ('hepsinden silindi' if esit else f'{liste[0][1]} ilçesinde bırakıldı'), flush=True)
    for pl in iller:
        r = out['il'].setdefault(str(pl), {})
        r['buyuksehir'] = pl in BUYUKSEHIR
        if 'belediye' not in r and pl in IL_BELEDIYE_ELLE:
            r['belediye'] = IL_BELEDIYE_ELLE[pl]
    out['alindi'] = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    nb = sum(1 for v in out['ilce'].values() if 'belediye' in v)
    nk = sum(1 for v in out['ilce'].values() if 'kaymakamlik' in v)
    print(f'İl belediyesi {sum(1 for v in out["il"].values() if "belediye" in v)}/81, valilik {sum(1 for v in out["il"].values() if "valilik" in v)}/81, '
          f'ilçe belediyesi {nb}, kaymakamlık {nk} (toplam {len(ilceler)} ilçe)')
    os.makedirs(os.path.dirname(cikti), exist_ok=True)
    json.dump(out, open(cikti, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(KOK, 'veri', 'otomatik', 'belediye_linkleri.json'))
