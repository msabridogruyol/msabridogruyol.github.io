/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Analiz sayfasında iki sütunlu kart ızgaralarını dengeler.
   Kartlar sırasını koruyarak, her seferinde boyu kısa kalan sütuna yerleştirilir; geniş kartlar (vk-card--wide)
   tam satır olarak araya girer. Böylece yan yana duran kartlardan biri uzun olduğunda öbür sütunda büyük boşluk kalmaz.
   Kartlar yeniden oluşturulmaz, yalnızca taşınır: içlerini çizen kod etkilenmez. */
(function () {
  'use strict';
  var DAR = 900, izle = typeof ResizeObserver !== 'undefined';
  function kartlar(g) { return g._kartlar; }
  function kur(g) {
    if (g._kartlar) return;
    g._kartlar = [].slice.call(g.children).filter(function (x) { return x.classList.contains('vk-card'); });
    if (g._kartlar.length < 2 || g._kartlar.length !== g.children.length) { g._kartlar = null; g._atla = true; return; }
    g.classList.add('vk-denge');
    if (izle) {
      var bekle = 0, ro = new ResizeObserver(function () { if (bekle) return; bekle = requestAnimationFrame(function () { bekle = 0; dengele(g); }); });
      g._kartlar.forEach(function (k) { ro.observe(k); });
    }
  }
  function dengele(g) {
    if (!g._kartlar) return;
    var dar = innerWidth <= DAR, plan = [], seg = null, imza = [];
    g._kartlar.forEach(function (k, i) {
      if (k.hidden || !k.offsetParent && getComputedStyle(k).display === 'none') { plan.push({ gizli: k }); imza.push('g' + i); return; }
      if (dar || k.classList.contains('vk-card--wide')) { seg = null; plan.push({ genis: k }); imza.push('w' + i); return; }
      if (!seg) { seg = { l: [] }; plan.push({ iki: seg }); }
      seg.l.push(k);
    });
    // her iki sütunlu bölümde en dengeli yerleşim: bütün olasılıklar denenir (kart sayısı az), sütun içi sıra korunur
    plan.forEach(function (p) {
      if (!p.iki) return; var l = p.iki.l, h = l.map(function (k) { return k.offsetHeight || 0; }), n = l.length, en = null;
      for (var m = 0; m < (1 << n); m++) {
        if (m & 1) continue;   // ilk kart hep sol sütunda
        var ha = 0, hb = 0;
        for (var i = 0; i < n; i++) { if (m & (1 << i)) hb += h[i]; else ha += h[i]; }
        var skor = Math.max(ha, hb) * 1000 + Math.abs(ha - hb) / 10 + (hb > ha ? 1 : 0);
        if (!en || skor < en.s) en = { s: skor, m: m };
      }
      p.iki.a = []; p.iki.b = [];
      l.forEach(function (k, i) { (en.m & (1 << i) ? p.iki.b : p.iki.a).push(k); });
      imza.push('|' + en.m + ':' + l.map(function (k) { return g._kartlar.indexOf(k); }).join('.'));
    });
    var s = imza.join(',');
    if (s === g._imza) return;
    g._imza = s;
    var frag = document.createDocumentFragment();
    plan.forEach(function (p) {
      if (p.gizli) frag.appendChild(p.gizli);
      else if (p.genis) frag.appendChild(p.genis);
      else {
        var iki = document.createElement('div'); iki.className = 'vk-denge__iki';
        [p.iki.a, p.iki.b].forEach(function (l) { var c = document.createElement('div'); c.className = 'vk-denge__sut'; l.forEach(function (k) { c.appendChild(k); }); iki.appendChild(c); });
        if (!p.iki.b.length) iki.classList.add('tek');
        frag.appendChild(iki);
      }
    });
    g.textContent = ''; g.appendChild(frag);
  }
  function hepsi() {
    document.querySelectorAll('#vk-analiz .vk-apanel > .vk-grid2, #vk-analiz > .wrap > .vk-grid2').forEach(function (g) { if (g._atla) return; kur(g); dengele(g); });
  }
  var t = []; function sonra() { t.forEach(clearTimeout); t = [150, 700, 1600, 3200].map(function (ms) { return setTimeout(hepsi, ms); }); }
  addEventListener('scroll', function () { clearTimeout(sonra.k); sonra.k = setTimeout(hepsi, 250); }, { passive: true });
  addEventListener('hashchange', sonra); addEventListener('resize', sonra);
  document.addEventListener('click', function (e) { if (e.target.closest('#vk-analiz')) sonra(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sonra); else sonra();
  setTimeout(hepsi, 1500); setTimeout(hepsi, 4000);
  window.VKDenge = { yenile: hepsi };
})();
