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
      if (!seg) { seg = { a: [], b: [], ha: 0, hb: 0 }; plan.push({ iki: seg }); imza.push('|'); }
      var h = k.offsetHeight || 0;
      if (seg.ha <= seg.hb) { seg.a.push(k); seg.ha += h; imza.push('a' + i); } else { seg.b.push(k); seg.hb += h; imza.push('b' + i); }
    });
    // ince ayar: bir sütunun son kartı öbür sütuna geçince fark azalıyorsa geçir (en fazla iki tur)
    plan.forEach(function (p) {
      if (!p.iki) return; var S = p.iki;
      for (var tur = 0; tur < 2; tur++) {
        var uzun = S.ha > S.hb ? 'a' : 'b', kisa = uzun === 'a' ? 'b' : 'a', l = S[uzun]; if (l.length < 2) break;
        var k = l[l.length - 1], h = k.offsetHeight || 0, fark = Math.abs(S.ha - S.hb), yeni = Math.abs((S['h' + uzun] - h) - (S['h' + kisa] + h));
        if (yeni >= fark) break;
        l.pop(); S[kisa].push(k); S['h' + uzun] -= h; S['h' + kisa] += h;
      }
      imza.push(S.a.length + '/' + S.b.length + ':' + S.a.concat(S.b).map(function (k) { return g._kartlar.indexOf(k); }).join('.'));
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
  var t = 0; function sonra() { clearTimeout(t); t = setTimeout(hepsi, 120); }
  addEventListener('hashchange', sonra); addEventListener('resize', sonra);
  document.addEventListener('click', function (e) { if (e.target.closest('#vk-analiz')) sonra(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sonra); else sonra();
  setTimeout(hepsi, 1500); setTimeout(hepsi, 4000);
  window.VKDenge = { yenile: hepsi };
})();
