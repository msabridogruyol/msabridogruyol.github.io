# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Veri Köprüsü — bilgisayarda çalışan toplayıcı.

Yurt dışından erişime kapalı kaynakları (DERBİS dernek istatistikleri, Sanayi ve Teknoloji Bakanlığı yatırım teşvik
belgeleri, Çevre Bakanlığı hava kalitesi istasyonları) sizin bilgisayarınızdan çeker. TÜİK taraması isteğe bağlıdır: VeriKoprusuToplayici.exe tuik_sdmx
Çift tıklayınca çalışır; sonuç İndirilenler\\VeriKoprusu klasörüne paket olarak yazılır ve yönetim paneli açılır.
Panelde "Otomatik veri kaynakları" kartındaki "Bilgisayardan yükle" ile dosyayı seçip yayına eklersiniz.
Şifre, oturum ya da anahtar kullanmaz; yalnızca herkese açık istatistik sayfalarının verisini okur.
"""
import os
import sys
import time
import traceback
import webbrowser

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import json  # noqa: E402

import derbis  # noqa: E402
import hava  # noqa: E402
import sanayi  # noqa: E402
import tuik_sdmx  # noqa: E402
from ortak import BURADA, CIKTI, oturum  # noqa: E402

PANEL = 'https://msabridogruyol.com/admin.html'
# (kimlik, ad, işlev, varsayılan): varsayılanlar çift tıklayınca çalışır; diğerleri yalnızca adı verilince
KAYNAKLAR = [('derbis', 'DERBİS dernek istatistikleri', derbis.topla, True),
             ('sanayi', 'Sanayi ve Teknoloji Bakanlığı yatırım teşvik belgeleri', sanayi.topla, True),
             ('hava', 'Çevre Bakanlığı hava kalitesi istasyonları (SİM; 10–20 dakika sürebilir)', hava.topla, True),
             ('tuik_sdmx', 'TÜİK Veri Portalı (tüm il/ilçe veri setleri; uzun sürer)', tuik_sdmx.topla, False)]


def bekle():
    if getattr(sys, 'frozen', False):
        try:
            input('\nKapatmak için Enter tuşuna basın...')
        except EOFError:
            pass


def main():
    print('Veri Köprüsü — bilgisayardan veri toplama\n© 2026 Mustafa Sabri Doğruyol · msabridogruyol.com\n' + '=' * 44)
    os.makedirs(CIKTI, exist_ok=True)
    s = oturum()
    try:
        katalog = json.load(open(os.path.join(BURADA, 'katalog.json'), encoding='utf-8'))
    except Exception:  # noqa: BLE001
        katalog = {}
    secili = [a for a in sys.argv[1:] if not a.startswith('-')]
    yazilan = []
    for kid, ad, f, vars_ in KAYNAKLAR:
        if (secili and kid not in secili) or (not secili and not vars_):
            continue
        print(f'\n== {ad} (birkaç dakika sürebilir)', flush=True)
        t0 = time.time()
        try:
            p = f(katalog, s, CIKTI)
            yazilan.append(p)
            print(f'   Tamam ({round(time.time() - t0)} sn): {p}')
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            print(f'   ! {ad} alınamadı: {e}')
    if not yazilan:
        print('\nHiçbir kaynak alınamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.')
        return 1
    print('\nDosyalar hazır:\n  ' + '\n  '.join(yazilan))
    print('\nŞimdi yönetim paneli açılıyor: "Otomatik veri kaynakları" kartında "Bilgisayardan yükle" ile bu dosyaları seçin.')
    try:
        if os.name == 'nt':
            os.startfile(CIKTI)  # noqa: S606 — klasörü Gezgin'de göster
        webbrowser.open(PANEL)
    except Exception:  # noqa: BLE001
        pass
    return 0


if __name__ == '__main__':
    if '--deneme' in sys.argv:  # derleme sonrası kontrol: paketlenmiş il/ilçe listeleri okunuyor mu
        from ortak import ilceler, iller
        print(len(iller()[0]), 'il,', len(ilceler()[0]), 'ilçe;', derbis.ilce_kodu(42, 'SEYDİŞEHİR'), CIKTI)
        sys.exit(0 if len(iller()[0]) == 81 and len(ilceler()[0]) > 900 else 1)
    kod = main()
    bekle()
    sys.exit(kod)
