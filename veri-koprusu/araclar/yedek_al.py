"""Veri Köprüsü: yayındaki veri setinin yedeği.

Supabase'teki yayınlanmış veri setini (vk_dataset, id=1 ve parçaları) herkese açık anahtarla okur,
parçaları sitedeki VK.birlestir ile aynı biçimde birleştirir ve veri-koprusu/veri.json'a yazar.
Site, Supabase'e ulaşamadığında bu dosyayı kullanır (assets/vk.js > loadData).

Yalnızca okur; Supabase'e yazmaz, gizli anahtar kullanmaz. Anahtar assets/config.js'teki
publishable anahtardır (herkese açıktır, veriler RLS ile korunur).
"""
import json
import pathlib
import re
import sys
import urllib.parse
import urllib.request

KOK = pathlib.Path(__file__).resolve().parents[2]
CIKTI = KOK / 'veri-koprusu' / 'veri.json'
DETAY = KOK / 'veri-koprusu' / 'veri' / 'detay'


def ayarlar():
    metin = (KOK / 'assets' / 'config.js').read_text(encoding='utf-8')
    url = re.search(r'url:\s*["\']([^"\']+)', metin).group(1).rstrip('/')
    key = re.search(r'key:\s*["\']([^"\']+)', metin).group(1)
    if not key.startswith('sb_publishable_'):
        sys.exit('config.js içindeki anahtar publishable anahtar değil; yedek alınmadı.')
    return url, key


def oku(url, key, sorgu):
    adres = f'{url}/rest/v1/vk_dataset?select={sorgu}&apikey={urllib.parse.quote(key)}'
    istek = urllib.request.Request(adres, headers={'apikey': key, 'Accept': 'application/json'})
    with urllib.request.urlopen(istek, timeout=120) as yanit:
        return json.load(yanit)


def birlestir(ana, satirlar):
    if not ana or not ana.get('parcalar'):
        return ana
    out = {k: v for k, v in ana.items() if k != 'parcalar'}
    out['degerler'] = dict(ana.get('degerler') or {})
    out['turkiye'] = dict(ana.get('turkiye') or {})
    for s in satirlar:
        d = s.get('data') or {}
        out['degerler'].update(d.get('degerler') or {})
        out['turkiye'].update(d.get('turkiye') or {})
    return out


def main():
    url, key = ayarlar()
    satir = oku(url, key, 'data,updated_at&id=eq.1')
    if not satir or not satir[0].get('data'):
        sys.exit('Yayında veri seti bulunamadı; mevcut yedek korunuyor.')
    ana, zaman = satir[0]['data'], satir[0].get('updated_at')
    parcalar = []
    for pid in ana.get('parcalar') or []:
        r = oku(url, key, f'id,data&id=eq.{int(pid)}')
        if not r:
            sys.exit(f'{pid} numaralı parça okunamadı; eksik yedek yazılmadı.')
        parcalar.extend(r)
    veri = birlestir(ana, parcalar)
    if not veri.get('gostergeler'):
        sys.exit('Veri setinde gösterge yok; mevcut yedek korunuyor.')
    if not veri.get('guncelleme') and zaman:
        veri['guncelleme'] = zaman
    veri['yedek'] = {'kaynak': 'supabase vk_dataset', 'updated_at': zaman}
    CIKTI.write_text(json.dumps(veri, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{CIKTI.relative_to(KOK)}: {len(veri["gostergeler"])} gösterge, {len(parcalar)} parça, '
          f'{CIKTI.stat().st_size / 1e6:.1f} MB, güncelleme {zaman}')


def detaylar(url, key, veri):
    """İl ayrıntıları (ilçe ve köy verisi, satır 100+plaka): veri/detay/NN.json.
    Site Supabase'e ulaşamazsa ilçe sayfaları ve asistan bu dosyaları kullanır."""
    DETAY.mkdir(parents=True, exist_ok=True)
    say, boyut = 0, 0
    for pl in sorted((veri.get('detay') or {}).keys(), key=int):
        r = oku(url, key, f'data&id=eq.{100 + int(pl)}')
        d = r[0].get('data') if r else None
        if not d:
            print(f'  {pl}: ayrıntı satırı yok, atlandı')
            continue
        if d.get('parcalar'):
            print(f'  {pl}: parçalı ayrıntı yedeklenmiyor')
            continue
        d.setdefault('plaka', int(pl))
        f = DETAY / f'{int(pl):02d}.json'
        f.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        say += 1
        boyut += f.stat().st_size
    print(f'{DETAY.relative_to(KOK)}: {say} il, {boyut / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
    u, k = ayarlar()
    detaylar(u, k, json.loads(CIKTI.read_text(encoding='utf-8')))
