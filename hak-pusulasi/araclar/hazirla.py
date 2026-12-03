#!/usr/bin/env python3
"""Hak Pusulası site verisini hazırlar.

Kaynak: Hukuk Sade projesinin derlenmiş çıktıları (cikti/<kanun>.json).
Çıktı:  hak-pusulasi/veri/<kanun>.json  (madde içerikleri, sitede ve PDF'te kullanılır)
        hak-pusulasi/veri/dizin.json    (kanun listesi, sayılar, renkler, hayat konuları)
        hak-pusulasi/veri/arama.json    (hafif arama dizini)

Kullanım: python3 hak-pusulasi/araclar/hazirla.py <hukuk-sade proje kökü> [--tarih 2026-12-02]
  (kökte cikti/<kanun>.json ve bölüm adları için icerik/<kanun>/kaynak/ham.txt bulunur)
"""
import json, os, re, sys, glob, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yapi_ham

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, 'veri')
TEMA = json.load(open(os.path.join(KOK, 'araclar', 'temalar.json'), encoding='utf-8'))

# Okur dostu sıralama (sitede kanun kartları bu sırayla görünür)
SIRA = ['anayasa', 'kvkk', 'tkhk', 'is', 'tmk', 'tck', 'kabahatler', 'cmk', 'tbk', 'ssgss', 'hmk', 'iyuk', 'iik', 'ttk']
ACIKLAMA = {
    'anayasa': 'Devletin temel düzeni ve herkesin temel hakları.',
    'kvkk': 'Kişisel bilgilerimizin nasıl korunduğu.',
    'tkhk': 'Alışverişte tüketici olarak haklarımız.',
    'is': 'Çalışanların ve işverenlerin hak ve borçları.',
    'tmk': 'Kişiler, aile, miras ve mülkiyet.',
    'tck': 'Suçlar ve cezalar.',
    'kabahatler': 'Suç sayılmayan ama yaptırımı olan davranışlar.',
    'cmk': 'Soruşturma ve ceza davası nasıl yürür.',
    'tbk': 'Sözleşmeler, kira, borç ve tazminat.',
    'ssgss': 'Sigortalılık, emeklilik ve genel sağlık sigortası.',
    'hmk': 'Hukuk davaları nasıl açılır ve yürür.',
    'iyuk': 'İdareye karşı dava yolları.',
    'iik': 'Borçların icra yoluyla tahsili ve iflas.',
    'ttk': 'Ticari işletmeler, şirketler ve kıymetli evrak.',
}

KONULAR = [
    {'id': 'haklarim', 'ad': 'Temel haklarım', 'ikon': 'kalkan',
     'aciklama': 'Eşitlik, özel hayat, düşünce, eğitim gibi herkesin sahip olduğu temel haklar.',
     'kural': [('anayasa', None, range(10, 43))]},
    {'id': 'internet', 'ad': 'İnternette ve verilerim', 'ikon': 'ekran',
     'aciklama': 'Kişisel verilerin korunması, özel hayatın gizliliği ve bilişim suçları.',
     'kural': [('kvkk', None, range(1, 19)), ('tck', None, list(range(132, 141)) + list(range(243, 246))), ('anayasa', None, [20, 22])]},
    {'id': 'aile', 'ad': 'Ailede', 'ikon': 'ev',
     'aciklama': 'Velayet, nafaka, evlenme, boşanma ve çocuğun aile içindeki hakları.',
     'kural': [('anayasa', None, [41]), ('tmk', None, range(335, 352)),
               ('tmk', ['nafaka', 'evlenme izni', 'boşanma', 'soybağı', 'evlat edinme'], range(118, 330))]},
    {'id': 'calisma', 'ad': 'Çalışırken', 'ikon': 'canta',
     'aciklama': 'İş sözleşmesi, ücret, çalışma süresi, izin ve çocuk işçiler.',
     'kural': [('anayasa', None, [49, 50, 55]),
               ('is', ['iş sözleşmesi', 'fesih', 'ücret ve', 'gününde', 'asgari', 'fazla çalışma ücreti', 'yıllık ücretli izin hakkı', 'çalışma süresi', 'çalıştırma yaşı'], None)]},
    {'id': 'alisveris', 'ad': 'Alışverişte', 'ikon': 'sepet',
     'aciklama': 'Ayıplı mal ve hizmet, cayma hakkı, garanti, reklam ve tüketici mahkemesi.',
     'kural': [('tkhk', ['haksız şart', 'satıştan kaçınma', 'ayıplı', 'cayma', 'mesafeli sözleşmeler', 'abonelik', 'fiyat etiketi', 'garanti', 'satış sonrası', 'ticari reklam', 'hakem', 'tüketici mahkeme'], None)]},
    {'id': 'polis', 'ad': 'Polis, savcılık ve mahkeme', 'ikon': 'terazi',
     'aciklama': 'Yakalama, gözaltı, avukat hakkı, arama ve adil yargılanma.',
     'kural': [('anayasa', None, [19, 36, 38]),
               ('cmk', ['yakalama', 'gözaltı', 'tutuklama nedenleri', 'tutuklama kararı', 'ifade', 'müdafi seçimi', 'müdafiin görevlendirilmesi', 'müdafi ile görüşme', 'arama kararı', 'şüpheli veya sanıkla ilgili arama'], None)]},
    {'id': 'kira', 'ad': 'Kira ve ev', 'ikon': 'anahtar',
     'aciklama': 'Kira sözleşmesi, kira bedeli, ayıplar, tahliye ve kiracı ile ev sahibinin hakları.',
     'kural': [('tbk', None, range(299, 357))]},
]

DIPNOT = re.compile(r'(?<=[a-zçğıöşüâîû\)])\d{1,2}$', re.I)

def temiz(s):
    return DIPNOT.sub('', s.strip()) if isinstance(s, str) else s

KISA = {'ssgss': '5510 s. Kanun', 'is': 'İş Kanunu', 'kabahatler': 'Kabahatler Kanunu'}

def kanun_yaz(d, tarih):
    k = d['kanun']; kid = k['id']; ms = []
    # Bölüm adları resmî ham metinden (ör. "İkinci Kısım · Hayata Karşı Suçlar"); bulunamazsa derlenmiş yapı
    ham = yapi_ham.yapilar(kid, d['maddeler'])
    for i, m in enumerate(d['maddeler']):
        yol = ham[i] if ham else [yapi_ham.baslik_temiz(y).replace(' - ', ' · ') for y in (m.get('yapi') or [])]
        o = m['orijinal_metin']
        ms.append({
            'id': m['id'], 'tur': m['tur'], 'no': m['no'], 'sira': m['sira'],
            'baslik': temiz(m.get('baslik') or ''), 'yapi': yol,
            'yururluk': m['yururluk'], 'degisiklik': m.get('degisiklik_notu'),
            'kavramlar': m.get('anahtar_kavramlar') or [], 'iliskili': m.get('iliskili') or [],
            'metin': o.get('fikralar') or [], 'metin_not': o.get('not'), 'dipnot': o.get('dipnotlar') or [],
            'cocuk': m['seviyeler'].get('cocuk'), 'genc': m['seviyeler'].get('genc'), 'yetiskin': m['seviyeler'].get('yetiskin'),
        })
    ms.sort(key=lambda x: x['sira'])
    kaynak = next((m['orijinal_metin']['dogrulama'].get('kaynak') for m in d['maddeler'] if m['orijinal_metin']['dogrulama'].get('kaynak')), None)
    meta = {'id': kid, 'ad': k['ad'], 'kisa': KISA.get(kid) or k.get('kisa') or k['ad'], 'no': k.get('no'), 'kaynak': kaynak,
            'metin_tarihi': tarih, 'renk': TEMA.get(kid, {}), 'aciklama': ACIKLAMA.get(kid, '')}
    out = {'kanun': meta, 'maddeler': ms}
    with open(os.path.join(VERI, kid + '.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    say = {'madde': len(ms), 'yururlukte': sum(1 for m in ms if m['yururluk']['durum'] not in ('mulga', 'iptal'))}
    return meta, say, ms

def main():
    kok = sys.argv[1]; src = os.path.join(kok, 'cikti'); yapi_ham.KOK = kok; tarih = '2026-12-02'
    if '--tarih' in sys.argv: tarih = sys.argv[sys.argv.index('--tarih') + 1]
    os.makedirs(VERI, exist_ok=True)
    kanunlar, arama, tum = [], [], {}
    for kid in SIRA:
        d = json.load(open(os.path.join(src, kid + '.json'), encoding='utf-8'))
        meta, say, ms = kanun_yaz(d, tarih)
        kanunlar.append(dict(meta, **say)); tum[kid] = ms
        for m in ms:
            arama.append([kid, m['id'], m['no'], m['baslik'], ' '.join(m['kavramlar'])])
    konular = []
    for t in KONULAR:
        ids = []
        for kid, kw, rng in t['kural']:
            for m in tum[kid]:
                if m['tur'] != 'madde' or m['yururluk']['durum'] in ('mulga', 'iptal'):
                    continue
                n = int(m['no']) if m['no'].isdigit() else None
                if rng is not None and (n is None or n not in rng): continue
                if kw and not any(w in m['baslik'].lower() for w in kw): continue
                if m['id'] not in ids: ids.append(m['id'])
        konular.append({'id': t['id'], 'ad': t['ad'], 'ikon': t['ikon'], 'aciklama': t['aciklama'], 'maddeler': ids})
    dizin = {'surum': datetime.date.today().isoformat(), 'metin_tarihi': tarih, 'kanunlar': kanunlar, 'konular': konular,
             'toplam': sum(k['madde'] for k in kanunlar)}
    json.dump(dizin, open(os.path.join(VERI, 'dizin.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(arama, open(os.path.join(VERI, 'arama.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for t in konular: print(t['id'], len(t['maddeler']))
    print('toplam madde', dizin['toplam'])

if __name__ == '__main__':
    main()
