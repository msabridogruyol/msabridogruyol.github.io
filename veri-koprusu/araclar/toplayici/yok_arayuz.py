# © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
# İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
"""YÖK Yükseköğretim Bilgi Yönetim Sistemi (istatistik.yok.gov.tr) arayüz işlemleri.

Site ZK çatısıyla çalışır; Excel dosyaları sabit bir adreste durmaz, tabloda Excel simgesine
tıklanınca oturuma özel bir indirme adresi üretilir. Bu modül siteyi bir kullanıcı gibi gezer:
"Yükseköğretim İstatistikleri" menüsünden öğretim yılını açar, sekmelerdeki tabloların Excel
simgelerine tıklar ve indirme adresini yakalayıp dosyayı aynı oturumda okur.
"""
import base64
import re
import time

URL = 'https://istatistik.yok.gov.tr/'

KANCA = """() => {
  window.__yok = [];
  if (window.zAu && zAu.cmd0 && !zAu.cmd0.__yok) {
    zAu.cmd0.download = function (u) { window.__yok.push(u); };
    zAu.cmd0.__yok = true;
  }
  return !!(window.zAu && zAu.cmd0);
}"""

OKU = """async (u) => {
  const r = await fetch(u, {credentials: 'same-origin'});
  const b = new Uint8Array(await r.arrayBuffer());
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return {durum: r.status, veri: btoa(s)};
}"""

SATIRLAR = """() => {
  const out = [];
  document.querySelectorAll('img.z-image').forEach((img) => {
    if (!/xls/i.test(img.getAttribute('src') || '') || !img.offsetParent) return;
    const tr = img.closest('tr');
    const lab = tr && tr.querySelector('span.z-label');
    if (lab) out.push({ad: lab.textContent.trim().replace(/\\s+/g, ' '), id: img.id});
  });
  return out;
}"""


def buyuk(s):
    return re.sub(r'\s+', ' ', s.replace('i', 'İ').upper()).strip()


class Yok:
    def __init__(self, sayfa, bekle=1.2):
        self.p = sayfa
        self.bekle = bekle

    def ac(self):
        self.p.goto(URL, wait_until='networkidle', timeout=90000)
        self.p.wait_for_selector('.z-menu', timeout=60000)

    def yillar(self):
        """Menüdeki öğretim yılları (ör. '2025-2026'), yeniden eskiye."""
        self.p.locator('.z-menu', has_text='Yükseköğretim İstatistikleri').first.click()
        time.sleep(self.bekle)
        ys = self.p.eval_on_selector_all('.z-menuitem', 'es => es.map(e => e.textContent.trim())')
        self.p.keyboard.press('Escape')
        out = []
        for t in ys:
            m = re.match(r'^(\d{4}-\d{4}) Öğretim Yılı', t)
            if m:
                out.append(m.group(1))
        return sorted(set(out), reverse=True)

    def yil_ac(self, yil):
        self.p.locator('.z-menu', has_text='Yükseköğretim İstatistikleri').first.click()
        time.sleep(self.bekle)
        self.p.locator('.z-menuitem', has_text=f'{yil} Öğretim Yılı').first.click()
        self.p.wait_for_selector('.z-tab', timeout=60000)
        time.sleep(self.bekle * 2)
        if not self.p.evaluate(KANCA):
            raise RuntimeError('Sayfa indirme işlevi bulunamadı (site yapısı değişmiş olabilir).')

    def sekmeler(self):
        return [t.strip() for t in self.p.eval_on_selector_all('.z-tab', 'es => es.map(e => e.textContent)') if t.strip()]

    def sekme(self, ad):
        self.p.locator('.z-tab', has_text=ad).first.click()
        time.sleep(self.bekle)

    def tablolar(self):
        return self.p.evaluate(SATIRLAR)

    def indir(self, img_id, deneme=3):
        """Excel simgesine tıklar, üretilen indirme adresinden dosyayı okur."""
        for _ in range(deneme):
            self.p.evaluate('() => { window.__yok = []; }')
            self.p.locator('#' + img_id).click()
            for _ in range(40):
                u = self.p.evaluate('() => window.__yok[0] || null')
                if u:
                    r = self.p.evaluate(OKU, u)
                    if r['durum'] == 200 and r['veri']:
                        return base64.b64decode(r['veri']), u.rsplit('/', 1)[-1]
                    break
                time.sleep(0.5)
            time.sleep(self.bekle)
        raise RuntimeError('Excel indirilemedi')

    def yil_tablolari(self, yil, sec=None):
        """Bir öğretim yılındaki tabloları indirir. sec(sekme, ad) -> bool ile süzülebilir.
        Döner: [{'sekme', 'ad', 'dosya', 'icerik'}]"""
        self.yil_ac(yil)
        out = []
        for sk in self.sekmeler():
            self.sekme(sk)
            for t in self.tablolar():
                if sec and not sec(sk, t['ad']):
                    continue
                icerik, dosya = self.indir(t['id'])
                out.append({'sekme': sk, 'ad': t['ad'], 'dosya': dosya, 'icerik': icerik})
        return out
