# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""Kaynak keşfi: her kaynağın sitesinde veri sayfalarını ve indirilebilir dosya bağlantılarını bulur.
Toplayıcı yazmadan önce sitenin yapısını görmek için kullanılır; veri işlemez.
Kullanım: python3 kesif.py <çıktı_klasörü> [kaynak ...]"""
import json
import os
import re
import sys
import time
from urllib.parse import urljoin, urlparse

from playwright.sync_api import sync_playwright

KAYNAKLAR = {
    'meb': (['https://sgb.meb.gov.tr/', 'https://www.meb.gov.tr/istatistikler'], r'istatisti|örgün|orgun|yaygın'),
    'tobb': (['https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/KurulanKapananSirketistatistikleri.php',
              'https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/Istatistikler.php'], r'kurulan|kapanan|istatisti'),
    'tobb_kapasite': (['https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/KurulanKapananSirketistatistikleri.php',
                       'https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/AnaSayfa.php'], r'kapasite|sanayi'),
    'sanayi_sicil': (['https://www.sanayi.gov.tr/istatistikler/sanayi-sicil-istatistikleri', 'https://www.sanayi.gov.tr/istatistikler',
                      'https://osbbs.sanayi.gov.tr/'], r'sicil|osb|organize|istatisti|il bazında'),
    'iskur': (['https://www.iskur.gov.tr/kurumsal-bilgi/istatistikler/', 'https://www.iskur.gov.tr/'], r'istatisti|bülten|bulten|aylık'),
    'ktb': (['https://yigm.ktb.gov.tr/TR-201120/konaklama-istatistikleri.html', 'https://yigm.ktb.gov.tr/'], r'konaklama|istatisti|belgeli'),
    'tim': (['https://tim.org.tr/tr/ihracat-rakamlari', 'https://tim.org.tr/tr/'], r'ihracat|rakam|il bazında|iller'),
    'muhasebat': (['https://muhasebat.hmb.gov.tr/'], r'il bazında|il bazinda|istatisti|bütçe'),
    'gib': (['https://www.gib.gov.tr/yardim-ve-kaynaklar/istatistikler', 'https://www.gib.gov.tr/'], r'istatisti|il bazında|tahsilat'),
    'tbb': (['https://www.tbb.org.tr/tr/bankacilik/banka-ve-sektor-bilgileri/istatistiki-raporlar/59', 'https://www.tbb.org.tr/'], r'il |iller|istatisti|şube'),
    'epdk': (['https://www.epdk.gov.tr/Detay/Icerik/3-0-24/elektrikaylik-sektor-raporlar', 'https://www.epdk.gov.tr/'], r'rapor|sektör|istatisti|il bazında'),
    'saglik': (['https://sbsgm.saglik.gov.tr/', 'https://dosyamerkez.saglik.gov.tr/'], r'yıllı|istatisti'),
    'sbb': (['https://www.sbb.gov.tr/kamu-yatirim-programlari/', 'https://www.sbb.gov.tr/'], r'yatırım|il bazında|program'),
    'medas': (['https://biruni.tuik.gov.tr/medas/?locale=tr'], r'.'),
    'afad': (['https://deprem.afad.gov.tr/event-catalog'], r'katalog|catalog|event'),
    'meb2': (['https://istatistik.meb.gov.tr/OgrenciSayisi/Index', 'https://istatistik.meb.gov.tr/OgrenciSayisi/Arsiv',
              'https://istatistik.meb.gov.tr/OgretmenSayisi/Index', 'https://istatistik.meb.gov.tr/KurumSayisi/Index'], r'^$'),
    'egm': (['https://www.trafik.gov.tr/', 'https://www.trafik.gov.tr/istatistikler'], r'istatisti|bülten|bulten|aylık|yıllık'),
    'jandarma': (['https://jandarma.gov.tr/', 'https://jandarma.gov.tr/istatistikler'], r'trafik|istatisti|veri'),
    'dask': (['https://www.dask.gov.tr/tr/', 'https://www.dask.gov.tr/tr/istatistikler'], r'istatisti|rapor|sigortalılık|risk|dağılım'),
    'afad_ist': (['https://www.afad.gov.tr/', 'https://www.afad.gov.tr/kurumsal-raporlar'], r'istatisti|rapor|kütüphane|olay'),
    'tsb': (['https://www.tsb.org.tr/tr/istatistik', 'https://www.tsb.org.tr/'], r'istatisti|il|prim|hasar|motorlu'),
    'sbm': (['https://www.sbm.org.tr/', 'https://www.sbm.org.tr/tr/istatistikler'], r'istatisti|rapor|kaza|sigortasızlık'),
    'mgm_afet': (['https://mgm.gov.tr/', 'https://mgm.gov.tr/genel/raporlar.aspx'], r'afet|rapor|meteorolojik'),
}
DOSYA = re.compile(r'\.(xlsx?|csv|zip|rar|pdf|ods)(\?|$)', re.I)


def kesfet(sayfa, ad, baslar, desen, sinir=25):
    rx = re.compile(desen, re.I)
    host = urlparse(baslar[0]).netloc
    gorulen, kuyruk, sayfalar, dosyalar = set(), [(u, 0) for u in baslar], [], {}
    istekler = []

    def yanit(r):
        try:
            if r.request.resource_type in ('xhr', 'fetch') or 'json' in (r.headers.get('content-type') or ''):
                govde = ''
                try:
                    govde = r.text()[:1500]
                except Exception:  # noqa: BLE001
                    pass
                istekler.append({'url': r.url, 'yontem': r.request.method, 'veri': (r.request.post_data or '')[:500],
                                 'durum': r.status, 'tur': r.headers.get('content-type'), 'govde': govde})
        except Exception:  # noqa: BLE001
            pass
    sayfa.on('response', yanit)
    while kuyruk and len(sayfalar) < sinir:
        u, d = kuyruk.pop(0)
        if u in gorulen:
            continue
        gorulen.add(u)
        try:
            r = sayfa.goto(u, wait_until='domcontentloaded', timeout=45000)
            time.sleep(2.5)
            durum = r.status if r else None
            baslik = sayfa.title()
            metin = sayfa.evaluate('() => (document.body ? document.body.innerText : "").slice(0, 3000)')
            linkler = sayfa.evaluate('() => [...document.querySelectorAll("a[href]")].map(a => [a.href, (a.innerText || a.title || "").trim().replace(/\\s+/g, " ").slice(0, 160)])')
        except Exception as e:  # noqa: BLE001
            sayfalar.append({'url': u, 'hata': str(e)[:200]})
            continue
        sayfalar.append({'url': u, 'durum': durum, 'baslik': baslik, 'metin': metin, 'link_sayisi': len(linkler)})
        for h, t in linkler:
            if not h.startswith('http'):
                continue
            if DOSYA.search(h):
                dosyalar.setdefault(h, {'metin': t, 'sayfa': u})
            elif d < 2 and urlparse(h).netloc.endswith(host.split('.', 1)[-1]) and (rx.search(t) or rx.search(h)):
                kuyruk.append((urljoin(u, h.split('#')[0]), d + 1))
        # sayfadaki seçim kutularını da kaydet (ör. il ve yıl listeleri)
        try:
            sayfalar[-1]['secimler'] = sayfa.evaluate('() => [...document.querySelectorAll("select")].map(s => ({id: s.id, name: s.name, n: s.options.length, ilk: [...s.options].slice(0, 6).map(o => [o.value, o.text])}))')
            sayfalar[-1]['formlar'] = sayfa.evaluate('() => [...document.querySelectorAll("form")].map(f => ({action: f.action, method: f.method}))')
            sayfalar[-1]['scriptler'] = sayfa.evaluate('() => [...document.querySelectorAll("script")].map(s => s.src || (s.textContent || "").slice(0, 1500)).filter(Boolean)')
        except Exception:  # noqa: BLE001
            pass
    return {'kaynak': ad, 'sayfalar': sayfalar, 'dosyalar': [{'url': k, **v} for k, v in dosyalar.items()], 'istekler': istekler}


def meb_etkilesim(sayfa, hedef):
    """MEB formunu bir kullanıcı gibi doldurur; oluşan istekleri ve yanıtları kaydeder."""
    kayit = []
    sayfa.on('request', lambda r: kayit.append({'url': r.url, 'yontem': r.method, 'veri': (r.post_data or '')[:3000]}) if r.resource_type in ('xhr', 'fetch') else None)
    yanitlar = {}

    def yanit(r):
        if r.request.resource_type in ('xhr', 'fetch'):
            try:
                yanitlar[r.url + ' ' + (r.request.post_data or '')[:60]] = r.text()[:6000]
            except Exception:  # noqa: BLE001
                pass
    sayfa.on('response', yanit)
    out = {}
    for konu in ('OgrenciSayisi', 'KurumSayisi'):
        sayfa.goto(f'https://istatistik.meb.gov.tr/{konu}/Index', wait_until='networkidle', timeout=60000)
        sayfa.select_option('#egitim_yili_id', index=1)
        time.sleep(3)
        kademe = sayfa.evaluate('() => [...document.querySelectorAll("#egitim_kademesi_id option")].map(o => [o.value, o.text])')
        if len(kademe) > 1:
            sayfa.select_option('#egitim_kademesi_id', index=1)
            time.sleep(3)
        tur = sayfa.evaluate('() => [...document.querySelectorAll("#okul_turu_id option")].map(o => [o.value, o.text])')
        sayfa.evaluate('() => { const s = document.querySelector("select[name=\'sehir_id[]\']"); [...s.options].forEach(o => o.selected = true); s.dispatchEvent(new Event("change", {bubbles: true})); }')
        try:
            sayfa.click('button[type=submit], input[type=submit]', timeout=10000)
        except Exception as e:  # noqa: BLE001
            out[konu + '_tik'] = str(e)[:200]
        time.sleep(12)
        out[konu] = {'kademe': kademe, 'tur': tur, 'sonuc_html': sayfa.evaluate('() => (document.querySelector(".IstatistikSorguSonucu") || document.body).innerHTML.slice(0, 8000)')}
    out['istekler'] = kayit
    out['yanitlar'] = yanitlar
    json.dump(out, open(os.path.join(hedef, 'meb3.json'), 'w'), ensure_ascii=False, indent=1)
    print('meb3', len(kayit), 'istek', flush=True)


def medas_etkilesim(sayfa, hedef, konu='Hayvancılık İstatistikleri'):
    """MEDAS'ta konuyu seçer, sekmeleri gezer; her adımda ekran metnini, seçimleri ve istekleri kaydeder."""
    istekler = []
    sayfa.on('request', lambda r: istekler.append({'url': r.url, 'yontem': r.method, 'veri': (r.post_data or '')[:2000]}) if r.resource_type in ('xhr', 'fetch') else None)
    adimlar = []

    def kaydet(ad):
        time.sleep(4)
        adimlar.append({'adim': ad, 'metin': sayfa.evaluate('() => document.body.innerText.slice(0, 6000)'),
                        'secimler': sayfa.evaluate('() => [...document.querySelectorAll("select")].map(s => ({id: s.id, n: s.options.length, secili: s.value, ilk: [...s.options].slice(0, 40).map(o => o.text)}))'),
                        'kutular': sayfa.evaluate('() => [...document.querySelectorAll("input[type=checkbox]")].slice(0, 80).map(c => (c.parentElement ? c.parentElement.innerText : "").trim().slice(0, 80) + (c.checked ? " [x]" : ""))'),
                        'dugmeler': sayfa.evaluate('() => [...document.querySelectorAll("button, .gwt-Button, [role=tab], .gwt-TabBarItem")].map(b => b.innerText.trim()).filter(Boolean).slice(0, 60)')})
        sayfa.screenshot(path=os.path.join(hedef, f'medas_{len(adimlar)}.png'), full_page=True)
    sayfa.goto('https://biruni.tuik.gov.tr/medas/?locale=tr', wait_until='networkidle', timeout=90000)
    kaydet('acilis')
    sel = sayfa.evaluate('() => { const s = [...document.querySelectorAll("select")].find(s => [...s.options].some(o => o.text.includes("Hayvancılık"))); return s ? s.id : null; }')
    if sel:
        sayfa.select_option('#' + sel, label=konu)
        sayfa.evaluate('(id) => document.getElementById(id).dispatchEvent(new Event("change", {bubbles: true}))', sel)
    kaydet('konu')
    for sekme in ('Göstergeler', 'Zaman', 'Düzey', 'Rapor'):
        try:
            sayfa.get_by_text(sekme, exact=True).first.click(timeout=8000)
        except Exception as e:  # noqa: BLE001
            adimlar.append({'adim': sekme, 'hata': str(e)[:200]})
            continue
        kaydet(sekme)
    json.dump({'adimlar': adimlar, 'istekler': istekler[:200]}, open(os.path.join(hedef, 'medas2.json'), 'w'), ensure_ascii=False, indent=1)
    print('medas2', len(adimlar), 'adım', len(istekler), 'istek', flush=True)


def main():
    hedef = sys.argv[1]
    secili = sys.argv[2:] or list(KAYNAKLAR)
    os.makedirs(hedef, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for ad in secili:
            if ad == 'medas2':
                s = b.new_page(locale='tr-TR', viewport={'width': 1400, 'height': 1000})
                try:
                    medas_etkilesim(s, hedef)
                except Exception as e:  # noqa: BLE001
                    print('medas2 hata', e)
                continue
            if ad == 'meb3':
                s = b.new_page(locale='tr-TR')
                try:
                    meb_etkilesim(s, hedef)
                except Exception as e:  # noqa: BLE001
                    print('meb3 hata', e)
                s.screenshot(path=os.path.join(hedef, 'meb3.png'), full_page=True)
                continue
            baslar, desen = KAYNAKLAR[ad]
            s = b.new_page(locale='tr-TR')
            t0 = time.time()
            try:
                out = kesfet(s, ad, baslar, desen)
            except Exception as e:  # noqa: BLE001
                out = {'kaynak': ad, 'hata': str(e)[:300]}
            out['sure'] = round(time.time() - t0)
            try:
                s.screenshot(path=os.path.join(hedef, ad + '.png'), full_page=False)
            except Exception:  # noqa: BLE001
                pass
            s.close()
            json.dump(out, open(os.path.join(hedef, ad + '.json'), 'w'), ensure_ascii=False, indent=1)
            print(ad, len(out.get('sayfalar', [])), 'sayfa', len(out.get('dosyalar', [])), 'dosya', out['sure'], 'sn', flush=True)
        b.close()


if __name__ == '__main__':
    main()
