/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* SGK Veri Uygulaması (net.sgk.gov.tr/SgkVeriV2) arayüzünü bir kullanıcı gibi kullanan yardımcılar.
   Toplayıcı (sgk.py) bu dosyayı sayfaya ekler ve S.* işlevlerini sırayla çağırır.
   Sitenin sınırları: bir seferde en çok 5 gösterge ve 5 yıl. "Yurtdışı" satırı seçilirse tablo başlıkları
   eksik çizildiği için iller listesinden çıkarılır. */
window.S = (function () {
  const W = ms => new Promise(r => setTimeout(r, ms));
  const S = { W };
  S.R = () => document.getElementById('leftcanvasExample');
  S.nodes = () => [...S.R().querySelectorAll('li.p-tree-node')];
  S.lab = l => (l.querySelector('.p-tree-node-label') || l).textContent.trim();
  S.top = k => S.nodes().find(l => l.getAttribute('aria-level') == '1' && S.lab(l).startsWith(k));
  S.sc = () => S.R().querySelector('.p-virtualscroller');
  S.to = async y => { const sc = S.sc(); sc.scrollTop = y; sc.dispatchEvent(new Event('scroll')); await W(250); };
  S.collapseAll = async () => { for (const l of S.nodes().filter(l => l.getAttribute('aria-level') == '1' && l.getAttribute('aria-expanded') == 'true')) { l.querySelector('.p-tree-node-toggle-button').click(); await W(300); } };
  S.expand = async k => {
    for (let a = 0; a < 3; a++) {
      await S.to(0); await S.collapseAll(); await S.to(0); await W(300);
      let n = S.top(k);
      for (let y = 0; y < 3000 && !n; y += 100) { await S.to(y); n = S.top(k); }
      if (n) { if (n.getAttribute('aria-expanded') !== 'true') { n.querySelector('.p-tree-node-toggle-button').click(); await W(600); } await S.to(0); return; }
    }
    throw new Error('Kategori bulunamadı: ' + k);
  };
  S.kategoriler = () => S.nodes().filter(l => l.getAttribute('aria-level') == '1').map(S.lab);
  S.list = async k => {
    await S.expand(k); const seen = new Map();
    for (let y = 0; y < 5000; y += 120) { await S.to(y); S.nodes().forEach(l => { if (l.getAttribute('aria-level') == '2') { const i = l.querySelector('input[type=checkbox]'); if (i) seen.set(i.value, S.lab(l)); } }); }
    await S.to(0); return [...seen].map(([id, ad]) => ({ id, ad, kat: k }));
  };
  S.hdr = () => [...S.R().querySelectorAll('button.p-accordionheader')];
  S.panel = i => document.getElementById(S.hdr()[i].getAttribute('aria-controls'));
  S.panelByName = ad => { const i = S.hdr().findIndex(h => h.textContent.trim().startsWith(ad)); return i < 0 ? null : S.panel(i); };
  S.tags = () => [...S.R().querySelectorAll('.p-tag-label')].map(t => t.textContent).filter(t => t.startsWith('Mevcut'));
  S.setSel = async (cat, ids, on) => {
    await S.expand(cat); const left = new Set(ids.map(String));
    for (let y = 0; y < 5000 && left.size; y += 100) {
      await S.to(y);
      for (const l of S.nodes()) { const i = l.querySelector('input[type=checkbox]'); if (i && left.has(i.value) && l.getAttribute('aria-level') == '2') { if (i.checked !== on) { i.click(); await W(150); } left.delete(i.value); } }
    }
    await S.to(0); return [...left];
  };
  S.iller = async () => { const p = S.panelByName('İl'); for (const o of p.querySelectorAll('[role=option]')) { const want = o.textContent.trim() !== 'Yurtdışı'; if ((o.getAttribute('aria-selected') === 'true') !== want) { o.click(); await W(60); } } };
  S.yillarListe = () => [...S.panelByName('Yıl').querySelectorAll('[role=option]')].map(o => o.textContent.trim()).filter(t => /^\d{4}$/.test(t)).sort();
  S.years = async ys => {
    const opts = [...S.panelByName('Yıl').querySelectorAll('[role=option]')];
    for (const o of opts) if (o.getAttribute('aria-selected') === 'true' && !ys.includes(o.textContent.trim())) { o.click(); await W(150); }
    for (const o of opts) if (o.getAttribute('aria-selected') !== 'true' && ys.includes(o.textContent.trim())) { o.click(); await W(150); }
  };
  S.table = () => { const tb = document.querySelector('table.table-striped') || document.querySelector('table'); if (!tb) return null; return [...tb.querySelectorAll('tr')].map(r => [...r.querySelectorAll('th,td')].map(c => c.textContent.trim())); };
  S.applyYs = async ys => {
    const before = JSON.stringify(S.table() || []);
    [...document.querySelectorAll('button')].find(b => b.textContent.trim() == 'Değişiklikleri Uygula').click();
    let part = null;
    for (let i = 0; i < 60; i++) {
      await W(500); const t = S.table(); if (!t) continue;
      const h = t[0].slice(6), changed = JSON.stringify(t) !== before;
      if (changed && ys.every(y => h.some(x => x.startsWith(y)))) { await W(1500); return S.table(); }
      if (changed && h.length && ys.some(y => h.some(x => x.startsWith(y)))) part = t;
    }
    return part;
  };
  /* Bir gösterge grubunu (≤5) verilen yıl dilimleriyle çeker; eksik yılları gösterge gösterge yeniden dener. */
  S.grup = async (onceki, grup, dilimler) => {
    if (onceki) await S.setSel(onceki.kat, onceki.ids, false);
    const eksikSecim = await S.setSel(grup.kat, grup.ids, true);
    await S.iller();
    const tablolar = [], log = [];
    for (const ys of dilimler) {
      await S.years(ys); const t = await S.applyYs(ys);
      const got = t ? t[0].slice(6) : [];
      if (t) tablolar.push({ h: t[0], r: t.slice(1).map(r => [r[0], r[2], r[5], ...r.slice(6)]) });
      const eksik = ys.filter(y => !got.some(x => x.startsWith(y)));
      log.push(ys[0] + '…: ' + (t ? t.length - 1 : 0) + ' satır' + (eksik.length ? ', eksik ' + eksik.join('/') : ''));
      if (eksik.length && grup.ids.length > 1) {
        for (const id of grup.ids) {
          await S.setSel(grup.kat, grup.ids.filter(x => x !== id), false);
          await S.setSel(grup.kat, [id], true);
          await S.years(eksik.length === 1 && eksik[0] === ys[ys.length - 1] && ys.length > 1 ? ys.slice(-2) : eksik);
          const t2 = await S.applyYs(eksik);
          if (t2) tablolar.push({ h: t2[0], r: t2.slice(1).map(r => [r[0], r[2], r[5], ...r.slice(6)]) });
          await S.setSel(grup.kat, [id], false);
        }
        await S.setSel(grup.kat, grup.ids, true);
      }
    }
    return { tablolar, log, eksikSecim };
  };
  return S;
})();
