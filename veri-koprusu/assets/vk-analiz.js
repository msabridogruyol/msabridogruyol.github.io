/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — çok göstergeli ve mekânsal analizler
   Sıcak/soğuk nokta (Moran's I, LISA), Lorenz–Gini, şok analizi, yetişme projeksiyonu,
   bileşik endeks, il tipolojisi (k-ortalamalar), beklenen–gerçekleşen (regresyon artığı),
   uzmanlaşma katsayısı ve değişim-pay ayrıştırması. vk.js tarafından ilk kullanımda yüklenir. */
(function () {
  'use strict';
  var VK = window.VK, I = window.VKI;
  if (!VK || !I) return;
  var ST = I.ST, esc = I.esc, nf = I.nf, pctf = I.pctf, cssv = I.cssv;
  function $(id) { return document.getElementById(id); }
  function D(s) { return VK.lc(s); }

  /* İl komşulukları (harita sırasıyla, ortak sınırı olan iller) */
  var KOMSU = [[30,32,37,45,50,79],[20,26,43,45,62],[14,19,25,31,41,42,63],[12,24,35,48,64,75],[18,54,59,65],[13,17,25,39,41,67,70],[14,31,32,41,47,69],[24,52,74],[19,34,44,47],[15,16,34,42,44],[13,15,25,42,53],[20,22,23,24,48,61],[3,48,55,64,71],[5,10,17,25,53,66,77,80],[2,6,19,31,47],[9,10,40,42,53,76],[9,21,58],[5,13,18,36,70,77],[4,17,36,54,56,65,70],[2,8,14,44,47,63],[1,11,22,43,46,48,62,71],[16,38,58],[11,20,23,43,61],[11,22,24,27,28,43,57,61,68],[3,7,11,23,35,48,52,68,74],[2,5,10,13,41,42],[1,30,45,62,78,79],[23,28,51,57,60],[23,27,60,68],[64,72],[0,26,79],[2,6,14,41],[0,6,41,50,69],[40,58],[8,9,44],[3,24,74,75],[17,18,56,73,77],[0,45,49,50,57,65],[21,58],[5,49,65,67,70],[15,33,53,76],[2,5,6,25,31,32,50,67,69],[2,9,10,15,25,44,63],[1,20,22,23,45,57],[8,9,19,34,42,63],[0,1,26,37,43,57,79],[20,55,62,71,72],[6,8,14,19],[3,11,12,20,24,71],[37,39,50,65,67],[0,32,37,41,49,67],[27,54,57,59],[7,24,60,68],[10,13,15,40,80],[4,18,51,56,59],[12,46,64,71,72],[18,36,54],[23,27,37,43,45,51,59,65],[16,21,33,38],[4,51,54,57,65],[27,28,52,68],[11,22,23],[1,20,26,46],[2,19,42,44],[3,12,29,55,72],[4,18,37,39,49,57,59,70],[13,73,77,80],[5,39,41,49,50],[23,24,28,52,60],[6,32,41],[5,17,18,39,65],[12,20,46,48,55,72],[29,46,55,64,71],[36,66,77],[7,24,35],[3,35],[15,40],[13,17,36,66,73],[26],[0,26,30,45],[13,53,66]];

  /* Olaylar (şok analizi) — plaka listeleri */
  var OLAYLAR = [
    { ad: '6 Şubat 2023 depremleri', yil: 2023, iller: [46, 31, 2, 44, 27, 80, 21, 79, 63, 1, 23], kisa: 'deprem bölgesindeki 11 il' },
    { ad: '2020 salgını (büyükşehirler)', yil: 2020, bs: true, kisa: 'büyükşehirler' },
    { ad: '2018 kur şoku (sanayi illeri)', yil: 2018, iller: [34, 41, 16, 35, 6, 54, 59, 45, 26, 42, 38, 27, 20, 1, 33, 7], kisa: 'sanayi ağırlıklı 16 il' }
  ];
  var BS = [1, 6, 7, 9, 10, 16, 20, 21, 25, 26, 27, 31, 33, 34, 35, 38, 41, 42, 44, 45, 46, 47, 48, 52, 54, 55, 59, 61, 63, 65];

  /* ---------------------------------------------------------------- yardımcılar */
  var X = { sec: null, yontem: 'mm', k: 4, bekl: null, lqGrup: null, lqIl: 5 };
  try { var kay = JSON.parse(localStorage.getItem('vk-endeks') || 'null'); if (kay && kay.sec) { X.sec = kay.sec; X.yontem = kay.yontem || 'mm'; } } catch (e) { /* */ }
  function kaydet() { try { localStorage.setItem('vk-endeks', JSON.stringify({ sec: X.sec, yontem: X.yontem })); } catch (e) { /* */ } }

  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function ortSd(v) { var a = v.filter(function (x) { return x != null && isFinite(x); }); if (a.length < 2) return null; var m = a.reduce(function (p, c) { return p + c; }, 0) / a.length; var s = Math.sqrt(a.reduce(function (p, c) { return p + (c - m) * (c - m); }, 0) / (a.length - 1)); return { m: m, s: s, n: a.length }; }
  /* Bir göstergenin en az n ilde verisi olan son yılı */
  function sonYil(kod, en) {
    var ys = VK.years(ST.ds, kod);
    for (var k = ys.length - 1; k >= 0; k--) { var a = VK.values(ST.ds, kod, ys[k]); if (a && a.filter(function (x) { return x != null; }).length >= (en || 60)) return ys[k]; }
    return null;
  }
  function vek(kod, en) { var y = sonYil(kod, en); return y ? { y: y, v: VK.values(ST.ds, kod, y) } : null; }
  function g(kod) { return ST.ds.byKod[kod]; }
  function ilAd(i) { return VK.iller[i].ad; }
  function ilLink(i) { return '<a href="#/il/' + VK.iller[i].slug + '">' + esc(ilAd(i)) + '</a>'; }
  function spearman(a, b) {
    var px = [], py = []; for (var i = 0; i < 81; i++) if (a[i] != null && b[i] != null) { px.push(a[i]); py.push(b[i]); }
    var n = px.length; if (n < 5) return null;
    var rk = function (v) { var o = v.map(function (x, k) { return [x, k]; }).sort(function (p, q) { return p[0] - q[0]; }), r = []; for (var k = 0; k < o.length;) { var j = k; while (j + 1 < o.length && o[j + 1][0] === o[k][0]) j++; for (var t = k; t <= j; t++) r[o[t][1]] = (k + j) / 2 + 1; k = j + 1; } return r; };
    var rx = rk(px), ry = rk(py), m = (n + 1) / 2, sxy = 0, sxx = 0, syy = 0;
    for (i = 0; i < n; i++) { sxy += (rx[i] - m) * (ry[i] - m); sxx += (rx[i] - m) * (rx[i] - m); syy += (ry[i] - m) * (ry[i] - m); }
    return sxx && syy ? { r: sxy / Math.sqrt(sxx * syy), n: n } : null;
  }
  function harita(el, renk, tipf, ek) {
    var m = ST.map;
    el.innerHTML = '<svg viewBox="' + m.viewBox + '" role="img" aria-label="Türkiye il haritası"><defs><pattern id="vk-hatch-x" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="' + cssv('--soft') + '"/><line x1="0" y1="0" x2="0" y2="5" stroke="' + cssv('--rule') + '" stroke-width="2"/></pattern></defs>' + m.iller.map(function (il, i) {
      var c = renk(i);
      return '<path d="' + il.d + '" fill="' + (c || 'url(#vk-hatch-x)') + '"' + (c ? '' : ' class="is-na"') + ' data-tip="' + esc(tipf(i)) + '" data-i="' + i + '"/>';
    }).join('') + (ek || '') + '</svg>';
    el.onclick = function (e) { var p = e.target.closest('path[data-i]'); if (p) location.hash = '#/il/' + VK.iller[+p.dataset.i].slug; };
  }
  function lejant(items) { return '<div class="vk-keys vk-xleg">' + items.map(function (x) { return '<span><i style="background:' + x[0] + '"></i>' + esc(x[1]) + '</span>'; }).join('') + '</div>'; }
  function siniflar(arr) {
    var v = arr.filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; }), b = [];
    for (var k = 1; k < 5; k++) { var i = (v.length - 1) * k / 5, lo = Math.floor(i); b.push(v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo)); }
    return b;
  }
  function sinif(v, br) { if (v == null) return -1; var k = 0; while (k < br.length && v > br[k]) k++; return k; }
  function iraksak() { var mid = I.isDark() ? '#3a3f4f' : '#eceef3', neg = I.isDark() ? '#f0915f' : '#c4561f', pos = I.isDark() ? '#7fb2f0' : '#1d5fb3'; return function (t) { t = Math.max(-1, Math.min(1, t)); return t >= 0 ? I.mixHex(mid, pos, t) : I.mixHex(mid, neg, -t); }; }
  function csv(ad, bas, satirlar) { I.download(ad, [bas].concat(satirlar).map(function (r) { return r.map(I.csvCell).join(';'); }).join('\n')); I.olay('indirme', ad); }
  /* Endeks/tipoloji/regresyon adayları: oran ve ortalama göstergeler, en az 70 ilde verisi olan */
  function adaylar() {
    if (X._ad && X._adDs === ST.ds) return X._ad;
    var out = ST.ds.gostergeler.filter(function (x) { return !x.toplanabilir && sonYil(x.kod, 70) && !/_sira$|_kademe$|_boyut_/.test(x.kod); });
    X._ad = out; X._adDs = ST.ds; return out;
  }
  function temaRenk(kod) { return (ST.temaOf && ST.temaOf[kod] || {}).renk || '#2a78d6'; }

  /* ---------------------------------------------------------------- giriş */
  function ciz(gs, col) {
    if (!ST.map || !ST.ds) return;
    X.g = gs; X.col = col || '#2a78d6';
    try { lisa(); } catch (e) { $('x-lisa-sonuc').textContent = 'Hesaplanamadı.'; }
    try { lorenz(); } catch (e) { $('x-lorenz').innerHTML = '<p class="vk-none">Hesaplanamadı.</p>'; }
    try { sok(); } catch (e) { $('x-sok').innerHTML = '<p class="vk-none">Hesaplanamadı.</p>'; }
    try { projeksiyon(); } catch (e) { $('x-proj').innerHTML = ''; }
    if (X._cokDs !== ST.ds || X._cokDark !== I.isDark()) { X._cokDs = ST.ds; X._cokDark = I.isDark(); cok(); }
    try { if (!X._beklDs || X._beklDs !== ST.ds) { X._beklDs = ST.ds; beklKur(); } bekl(); } catch (e) { $('x-bekl-sonuc').textContent = 'Hesaplanamadı.'; }
  }
  function cok() {
    secimKur();
    try { endeks(); } catch (e) { $('x-endeks-sonuc').textContent = 'Hesaplanamadı.'; }
    try { lq(); } catch (e) { $('x-lq-sonuc').textContent = 'Hesaplanamadı.'; }
  }

  /* ================================================================ 1. Sıcak/soğuk nokta */
  function lisa() {
    var gg = X.g, v = vek(gg.kod, 60), el = $('x-lisa-map');
    if (!v) { el.innerHTML = '<p class="vk-none">Bu gösterge için en az 60 ilde veri gerekir.</p>'; $('x-lisa-yan').innerHTML = ''; $('x-lisa-sonuc').innerHTML = ''; return; }
    var x = v.v, idx = [], n;
    for (var i = 0; i < 81; i++) if (x[i] != null) idx.push(i);
    n = idx.length;
    var os = ortSd(x), z = new Array(81).fill(null);
    idx.forEach(function (i) { z[i] = (x[i] - os.m) / (os.s || 1); });
    // satır standartlaştırılmış komşu ağırlıkları (verisi olan komşular)
    var nb = KOMSU.map(function (l) { return l.filter(function (j) { return z[j] != null; }); });
    var lag = function (zz, i) { var l = nb[i]; if (!l.length) return null; var s = 0; l.forEach(function (j) { s += zz[j]; }); return s / l.length; };
    var L = new Array(81).fill(null), num = 0, den = 0;
    idx.forEach(function (i) { L[i] = lag(z, i); if (L[i] != null) num += z[i] * L[i]; den += z[i] * z[i]; });
    var Ig = num / den, R = rng(20261201), perm = 999, ge = 0, zv = idx.map(function (i) { return z[i]; });
    var Ep = -1 / (n - 1);
    for (var p = 0; p < perm; p++) {
      // Fisher–Yates
      for (var k = zv.length - 1; k > 0; k--) { var r = Math.floor(R() * (k + 1)), t = zv[k]; zv[k] = zv[r]; zv[r] = t; }
      var zz = new Array(81).fill(null); idx.forEach(function (i, q) { zz[i] = zv[q]; });
      var nm = 0; idx.forEach(function (i) { var l = lag(zz, i); if (l != null) nm += zz[i] * l; });
      if ((Ig >= Ep && nm / den >= Ig) || (Ig < Ep && nm / den <= Ig)) ge++;
    }
    var pG = (ge + 1) / (perm + 1);
    // Yerel: koşullu permütasyon
    var sinifI = new Array(81).fill(null), pI = new Array(81).fill(null), lp = 499, havuz = idx.slice();
    idx.forEach(function (i) {
      var k2 = nb[i].length; if (!k2) return;
      var Ii = z[i] * L[i], c = 0, diger = havuz.filter(function (j) { return j !== i; });
      for (var q = 0; q < lp; q++) {
        var s = 0; for (var u = 0; u < k2; u++) { var w = Math.floor(R() * (diger.length - u)), sw = diger[w]; diger[w] = diger[diger.length - 1 - u]; diger[diger.length - 1 - u] = sw; s += z[sw]; }
        var Ip = z[i] * s / k2;
        if ((Ii >= 0 && Ip >= Ii) || (Ii < 0 && Ip <= Ii)) c++;
      }
      pI[i] = (c + 1) / (lp + 1);
      if (pI[i] < 0.05) sinifI[i] = z[i] >= 0 ? (L[i] >= 0 ? 'HH' : 'HL') : (L[i] >= 0 ? 'LH' : 'LL');
    });
    var dk = I.isDark();
    var RENK = { HH: dk ? '#e0605a' : '#b3261e', LL: dk ? '#5b9cf0' : '#1d5fb3', HL: dk ? '#f2a49e' : '#ef9a94', LH: dk ? '#a9c9f5' : '#9cbff0' };
    var AD = { HH: 'Yüksek–yüksek kümesi', LL: 'Düşük–düşük kümesi', HL: 'Düşük komşular içinde yüksek il', LH: 'Yüksek komşular içinde düşük il' };
    var nsR = I.isDark() ? '#3a3f4f' : '#e3e6ee';
    harita(el, function (i) { return z[i] == null ? null : sinifI[i] ? RENK[sinifI[i]] : nsR; }, function (i) {
      return '<b>' + esc(ilAd(i)) + '</b><span>' + esc(gg.ad) + ': ' + VK.fmt(x[i], gg) + esc(I.unit(gg)) + '</span>' + (L[i] != null ? '<br><span>Komşu ortalaması (z): ' + nf(L[i], 2) + '</span>' : '') + (sinifI[i] ? '<br><span><b>' + AD[sinifI[i]] + '</b> (p=' + nf(pI[i], 3) + ')</span>' : '<br><span>Anlamlı küme değil</span>');
    });
    var say = {}; ['HH', 'LL', 'HL', 'LH'].forEach(function (k) { say[k] = idx.filter(function (i) { return sinifI[i] === k; }); });
    // Moran saçılım grafiği
    var W = 360, H = 300, m = { l: 42, r: 10, t: 12, b: 34 }, pts = idx.filter(function (i) { return L[i] != null; });
    var ax = Math.max(2.5, Math.max.apply(null, pts.map(function (i) { return Math.max(Math.abs(z[i]), Math.abs(L[i])); })) * 1.08);
    var PX = function (v) { return m.l + (v + ax) / (2 * ax) * (W - m.l - m.r); }, PY = function (v) { return m.t + (1 - (v + ax) / (2 * ax)) * (H - m.t - m.b); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Moran saçılım grafiği"><g class="vk-grid"><line x1="' + PX(0) + '" x2="' + PX(0) + '" y1="' + m.t + '" y2="' + (H - m.b) + '"/><line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + PY(0) + '" y2="' + PY(0) + '"/></g>';
    s += '<line x1="' + PX(-ax) + '" y1="' + PY(-ax * Ig) + '" x2="' + PX(ax) + '" y2="' + PY(ax * Ig) + '" stroke="' + cssv('--ink') + '" stroke-dasharray="6 5" opacity=".6" stroke-width="2"/>';
    pts.forEach(function (i) { s += '<circle cx="' + PX(z[i]).toFixed(1) + '" cy="' + PY(L[i]).toFixed(1) + '" r="4.5" fill="' + (sinifI[i] ? RENK[sinifI[i]] : nsR) + '" stroke="' + cssv('--ink-2') + '" stroke-width=".6" data-tip="' + esc('<b>' + ilAd(i) + '</b><span>z: ' + nf(z[i], 2) + ', komşular: ' + nf(L[i], 2) + '</span>') + '"/>'; });
    s += '<text class="vk-tick" x="' + (W - m.r) + '" y="' + (H - 8) + '" text-anchor="end">İlin değeri (z)</text><text class="vk-tick" x="' + (m.l + 2) + '" y="' + (m.t + 10) + '">Komşuların ortalaması (z)</text></svg>';
    $('x-lisa-yan').innerHTML = '<div class="vk-xstat"><div><b>' + nf(Ig, 3) + '</b><span>Moran\'s I</span></div><div><b>' + (pG < 0.001 ? '<0,001' : nf(pG, 3)) + '</b><span>p değeri (999 permütasyon)</span></div><div><b>' + n + '</b><span>il</span></div></div>' +
      '<div class="vk-scatter">' + s + '</div>' + lejant([[RENK.HH, AD.HH + ' (' + say.HH.length + ')'], [RENK.LL, AD.LL + ' (' + say.LL.length + ')'], [RENK.HL, AD.HL + ' (' + say.HL.length + ')'], [RENK.LH, AD.LH + ' (' + say.LH.length + ')'], [nsR, 'Anlamlı değil (p ≥ 0,05)']]);
    $('x-lisa-meta').textContent = v.y + ' yılı, ' + n + ' il. Komşuluk: ortak sınırı olan iller (satır standartlaştırılmış). Yerel kümeler 499 koşullu permütasyonla, p < 0,05.' + (gg.toplanabilir ? ' Not: ham sayılarda kümelenme il büyüklüğünü de yansıtır; mümkünse kişi başı göstergeyi seçin.' : '');
    var anl = pG < 0.05, yorum = !anl ? 'İllerin değerleri coğrafi olarak rastgele dağılıyor sayılabilir; komşu illerin birbirine benzediğine dair istatistiksel kanıt yok.' : Ig > 0 ? 'Benzer değerli iller yan yana toplanıyor: ' + D(gg.ad) + ' coğrafi bir örüntü izliyor.' : 'Komşu iller birbirinden farklılaşma eğiliminde (dama tahtası örüntüsü).';
    var li = function (k) { return say[k].length ? '<li><b>' + AD[k] + ':</b> ' + say[k].map(ilLink).join(', ') + '</li>' : ''; };
    $('x-lisa-sonuc').innerHTML = '<h4>' + (anl ? (Ig > 0 ? 'Belirgin coğrafi kümelenme var' : 'Komşular arasında belirgin karşıtlık var') : 'Belirgin coğrafi örüntü yok') + '</h4><p>Moran\'s I = ' + nf(Ig, 3) + ' (p ' + (pG < 0.001 ? '< 0,001' : '= ' + nf(pG, 3)) + '). ' + yorum + '</p><ul>' + li('HH') + li('LL') + li('HL') + li('LH') + '</ul>';
    $('x-lisa-csv').onclick = function () { csv('veri-koprusu-lisa-' + gg.kod + '.csv', ['İl', gg.ad + ' (' + v.y + ')', 'z', 'Komşu ortalaması (z)', 'Yerel I', 'p', 'Küme'], idx.map(function (i) { return [ilAd(i), x[i], z[i] != null ? +z[i].toFixed(4) : '', L[i] != null ? +L[i].toFixed(4) : '', L[i] != null ? +(z[i] * L[i]).toFixed(4) : '', pI[i] != null ? pI[i] : '', sinifI[i] ? AD[sinifI[i]] : '']; })); };
  }

  /* ================================================================ 2. Lorenz ve Gini */
  function lorenzHesap(gg, y, nufK) {
    var a = VK.values(ST.ds, gg.kod, y); if (!a) return null;
    var w = gg.toplanabilir && nufK ? VK.values(ST.ds, nufK, sonYilYakin(nufK, y)) : null, pts = [];
    for (var i = 0; i < 81; i++) if (a[i] != null && a[i] >= 0 && (!w || w[i] > 0)) pts.push({ i: i, x: a[i], w: w ? w[i] : 1 });
    if (pts.length < 20) return null;
    // ağırlıklı: kişi başına göre sırala; ağırlıksız: değere göre
    pts.sort(function (p, q) { return (p.x / p.w) - (q.x / q.w); });
    var W = 0, S = 0; pts.forEach(function (p) { W += p.w; S += w ? p.x : p.x; });
    if (!S) return null;
    var cx = [0], cy = [0], aw = 0, as = 0, G = 0;
    pts.forEach(function (p) { var w0 = aw / W, s0 = as / S; aw += p.w; as += p.x; cx.push(aw / W); cy.push(as / S); G += (aw / W - w0) * (as / S + s0); });
    return { cx: cx, cy: cy, gini: 1 - G, n: pts.length, agirlikli: !!w, pts: pts, W: W, S: S };
  }
  function sonYilYakin(kod, y) { var ys = VK.years(ST.ds, kod); if (!ys.length) return null; var b = ys[0]; ys.forEach(function (x) { if (x <= y) b = x; }); return b; }
  function lorenz() {
    var gg = X.g, ys = VK.years(ST.ds, gg.kod).filter(function (y) { var a = VK.values(ST.ds, gg.kod, y); return a && a.filter(function (x) { return x != null; }).length >= 40; });
    var el = $('x-lorenz'), nufK = I.ilNufusKod();
    if (!ys.length) { el.innerHTML = '<p class="vk-none">Yeterli veri yok.</p>'; $('x-gini').innerHTML = ''; $('x-gini-keys').innerHTML = ''; $('x-lorenz-meta').textContent = ''; return; }
    var y = ys[ys.length - 1], L = lorenzHesap(gg, y, nufK);
    if (!L) { el.innerHTML = '<p class="vk-none">Bu gösterge için hesaplanamadı (negatif olmayan değer gerekir).</p>'; $('x-gini').innerHTML = ''; $('x-gini-keys').innerHTML = ''; return; }
    var Wd = 360, H = 300, m = { l: 44, r: 12, t: 12, b: 36 }, PX = function (v) { return m.l + v * (Wd - m.l - m.r); }, PY = function (v) { return m.t + (1 - v) * (H - m.t - m.b); };
    var s = '<svg viewBox="0 0 ' + Wd + ' ' + H + '" role="img" aria-label="Lorenz eğrisi"><g class="vk-grid">' + [0, .25, .5, .75, 1].map(function (t) { return '<line x1="' + PX(t) + '" x2="' + PX(t) + '" y1="' + m.t + '" y2="' + PY(0) + '"/><line x1="' + m.l + '" x2="' + PX(1) + '" y1="' + PY(t) + '" y2="' + PY(t) + '"/>'; }).join('') + '</g>';
    s += [0, .5, 1].map(function (t) { return '<text class="vk-tick" x="' + PX(t) + '" y="' + (H - m.b + 15) + '" text-anchor="middle">%' + t * 100 + '</text><text class="vk-tick" x="' + (m.l - 6) + '" y="' + (PY(t) + 4) + '" text-anchor="end">%' + t * 100 + '</text>'; }).join('');
    s += '<line x1="' + PX(0) + '" y1="' + PY(0) + '" x2="' + PX(1) + '" y2="' + PY(1) + '" stroke="' + cssv('--ink-2') + '" stroke-dasharray="5 4"/>';
    var d = L.cx.map(function (v, k) { return (k ? 'L' : 'M') + PX(v).toFixed(1) + ',' + PY(L.cy[k]).toFixed(1); }).join('');
    s += '<path d="' + d + 'L' + PX(1) + ',' + PY(1) + 'Z" fill="' + X.col + '" opacity=".16"/><path d="' + d + '" fill="none" stroke="' + X.col + '" stroke-width="2.5"/>';
    // %20 ve %50 noktaları
    var at = function (p) { for (var k = 1; k < L.cx.length; k++) if (L.cx[k] >= p) { var t = (p - L.cx[k - 1]) / (L.cx[k] - L.cx[k - 1] || 1); return L.cy[k - 1] + t * (L.cy[k] - L.cy[k - 1]); } return 1; };
    var a20 = at(0.2), a50 = at(0.5), u20 = 1 - at(0.8);
    s += '<circle cx="' + PX(0.5) + '" cy="' + PY(a50) + '" r="4" fill="' + X.col + '"/>';
    s += '<text class="vk-tick" x="' + (Wd - m.r) + '" y="' + (H - 6) + '" text-anchor="end">' + (L.agirlikli ? 'Nüfusun birikimli payı' : 'İllerin birikimli payı') + '</text><text class="vk-tick" x="' + (m.l + 4) + '" y="' + (m.t + 10) + '">Göstergenin birikimli payı</text></svg>';
    el.innerHTML = s;
    $('x-lorenz-meta').textContent = y + ' yılı, ' + L.n + ' il. ' + (L.agirlikli ? 'İller kişi başı değere göre sıralanır; yatay eksen nüfus payıdır.' : 'İller değere göre sıralanır; her il eşit ağırlıklıdır.') + ' Gini ' + nf(L.gini, 3) + ': 0 tam eşitlik, 1 tümünün tek yerde toplanması. ' +
      (L.agirlikli ? 'Nüfusun en alttaki %20\'lik kesimi göstergeden %' + nf(a20 * 100, 1) + ', en üstteki %20\'lik kesimi %' + nf(u20 * 100, 1) + ' pay alıyor.' : 'En düşük %20\'lik il dilimi toplamda %' + nf(a20 * 100, 1) + ', en yüksek %20\'lik dilim %' + nf(u20 * 100, 1) + ' pay tutuyor.');
    var gs = ys.map(function (yy) { var q = lorenzHesap(gg, yy, nufK); return q ? +(q.gini).toFixed(4) : null; });
    if (gs.filter(function (v) { return v != null; }).length >= 2) I.lineChart($('x-gini'), $('x-gini-keys'), ys, [{ ad: 'Gini katsayısı', renk: X.col, vals: gs }], { ad: 'Gini', ondalik: 3 });
    else { $('x-gini').innerHTML = ''; $('x-gini-keys').innerHTML = ''; }
  }

  /* ================================================================ 3. Şok analizi */
  function sok() {
    var gg = X.g, sel = $('x-sok-sec'), ys = VK.years(ST.ds, gg.kod);
    if (sel.options.length !== OLAYLAR.length) sel.innerHTML = OLAYLAR.map(function (o, k) { return '<option value="' + k + '">' + esc(o.ad) + '</option>'; }).join('');
    sel.value = String(X.olay || 0); sel.onchange = function () { X.olay = +this.value; sok(); };
    var o = OLAYLAR[X.olay || 0], pl = o.bs ? BS : o.iller, grp = new Array(81).fill(false);
    VK.iller.forEach(function (il, i) { if (pl.indexOf(+il.kod) >= 0) grp[i] = true; });
    var b0 = o.yil - 1, yy = ys.filter(function (y) { return y >= o.yil - 5; });
    var el = $('x-sok');
    if (ys.indexOf(b0) < 0 || !ys.some(function (y) { return y >= o.yil; })) {
      el.innerHTML = '<p class="vk-none">Bu gösterge için ' + b0 + ' ve sonrasına ait veri yok; olay öncesi ve sonrası karşılaştırılamıyor.</p>'; $('x-sok-keys').innerHTML = ''; $('x-sok-sonuc').innerHTML = ''; $('x-sok-meta').textContent = ''; return;
    }
    var agg = function (y, ic) { var a = VK.values(ST.ds, gg.kod, y); if (!a) return null; var s = 0, n = 0; for (var i = 0; i < 81; i++) if (grp[i] === ic && a[i] != null) { s += a[i]; n++; } return n ? (gg.toplanabilir ? s : s / n) : null; };
    var bA = agg(b0, true), bB = agg(b0, false);
    if (!bA || !bB) { el.innerHTML = '<p class="vk-none">Baz yılda değer sıfır ya da eksik.</p>'; $('x-sok-keys').innerHTML = ''; $('x-sok-sonuc').innerHTML = ''; return; }
    var sA = yy.map(function (y) { var v = agg(y, true); return v == null ? null : +(v / bA * 100).toFixed(2); }), sB = yy.map(function (y) { var v = agg(y, false); return v == null ? null : +(v / bB * 100).toFixed(2); });
    I.lineChart(el, $('x-sok-keys'), yy, [{ ad: o.kisa.charAt(0).toUpperCase() + o.kisa.slice(1), renk: X.col, vals: sA }, { ad: 'Diğer iller', renk: cssv('--ink'), dash: true, vals: sB }], { ad: 'Endeks (' + b0 + ' = 100)', ondalik: 1 });
    var son = yy.length - 1; while (son >= 0 && (sA[son] == null || sB[son] == null)) son--;
    $('x-sok-meta').textContent = (gg.toplanabilir ? 'Grup toplamları' : 'Grup ortalamaları') + ', ' + b0 + ' = 100. Kesikli çizgi karşılaştırma grubudur; iki çizgi arasındaki açılma olay sonrasındaki farklı seyri gösterir.';
    if (son < 0 || yy[son] < o.yil) { $('x-sok-sonuc').innerHTML = ''; return; }
    var fark = sA[son] - sB[son];
    // olay öncesi eğilim farkı (paralel eğilim kontrolü)
    var on = yy.indexOf(o.yil - 3) >= 0 ? yy.indexOf(o.yil - 3) : 0, onFark = (sA[yy.indexOf(b0)] - sA[on]) - (sB[yy.indexOf(b0)] - sB[on]);
    $('x-sok-sonuc').innerHTML = '<h4>' + (Math.abs(fark) < 2 ? 'Belirgin bir ayrışma yok' : fark < 0 ? o.kisa.charAt(0).toUpperCase() + o.kisa.slice(1) + ' diğer illerin gerisinde kaldı' : o.kisa.charAt(0).toUpperCase() + o.kisa.slice(1) + ' diğer illerden daha iyi seyretti') + '</h4><p>' + b0 + '–' + yy[son] + ' arasında ' + o.kisa + ' ' + pctf(sA[son] - 100) + ', diğer iller ' + pctf(sB[son] - 100) + ' değişti; fark ' + (fark >= 0 ? '+' : '−') + nf(Math.abs(fark), 1) + ' puan (fark-içinde-fark).' +
      (yy[on] < b0 ? ' Olay öncesinde (' + yy[on] + '–' + b0 + ') iki grubun eğilim farkı ' + (onFark >= 0 ? '+' : '−') + nf(Math.abs(onFark), 1) + ' puandı' + (Math.abs(onFark) > Math.abs(fark) / 2 ? '; olay öncesinde de ayrışma olduğundan farkın tamamı olaya bağlanamaz.' : '; olay öncesinde gruplar benzer seyrettiği için fark büyük ölçüde olay sonrasına ait.') : '') + '</p>';
  }

  /* ================================================================ 4. Yetişme projeksiyonu */
  function egim(xs, ys) { var n = xs.length; if (n < 3) return null; var mx = 0, my = 0; for (var i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; } mx /= n; my /= n; var sxy = 0, sxx = 0; for (i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); } return sxx ? sxy / sxx : null; }
  function projeksiyon() {
    var gg = X.g, el = $('x-proj'), ys = VK.years(ST.ds, gg.kod), card = $('x-proj-card');
    var yonlu = gg.yon === 'yuksek_iyi' || gg.yon === 'dusuk_iyi';
    if (!yonlu || ys.length < 4 || gg.toplanabilir) {
      card.hidden = false; el.innerHTML = '';
      $('x-proj-meta').textContent = !yonlu ? 'Bu gösterge için "iyi" yönü tanımlı değil (yüksek ya da düşük olmasının daha iyi olduğu belli değil); yetişme hesaplanmaz.' : gg.toplanabilir ? 'Ham sayılarda Türkiye ortalamasına yetişme anlamlı değil; kişi başı ya da oran göstergesi seçin.' : 'En az dört yıllık veri gerekir.';
      $('x-proj-csv').hidden = true; return;
    }
    $('x-proj-csv').hidden = false;
    var son = ys.slice(-Math.min(10, ys.length)), yL = son[son.length - 1];
    var trv = son.map(function (y) { var t = VK.turkiye(ST.ds, gg, y); return t ? t.v : null; }), trX = [], trY = [];
    son.forEach(function (y, k) { if (trv[k] != null) { trX.push(y); trY.push(trv[k]); } });
    var bTR = egim(trX, trY), tL = trv[trv.length - 1];
    if (bTR == null || tL == null) { el.innerHTML = ''; $('x-proj-meta').textContent = 'Türkiye serisi hesaplanamadı.'; return; }
    var iyi = gg.yon === 'yuksek_iyi' ? 1 : -1, rows = [];
    for (var i = 0; i < 81; i++) {
      var xs = [], vs = [];
      son.forEach(function (y) { var a = VK.values(ST.ds, gg.kod, y); if (a && a[i] != null) { xs.push(y); vs.push(a[i]); } });
      if (xs.length < 3 || xs[xs.length - 1] !== yL) continue;
      var b = egim(xs, vs), v = vs[vs.length - 1], acik = (tL - v) * iyi; // >0: geride
      if (acik <= 0) continue;
      var kapanma = (b - bTR) * iyi, yil = kapanma > 0 ? acik / kapanma : null;
      rows.push({ i: i, v: v, b: b, acik: acik, yil: yil });
    }
    rows.sort(function (p, q) { return (p.yil == null ? 1e9 : p.yil) - (q.yil == null ? 1e9 : q.yil); });
    var yet = rows.filter(function (r) { return r.yil != null; }), yetmez = rows.length - yet.length;
    $('x-proj-meta').textContent = son[0] + '–' + yL + ' arasındaki doğrusal eğilim sürerse, Türkiye değerinin gerisindeki ' + rows.length + ' ilin Türkiye\'ye kaç yılda yetişeceği. Türkiye yılda ' + (bTR >= 0 ? '+' : '−') + VK.fmt(Math.abs(bTR), gg) + I.unit(gg) + ' değişiyor. ' + yet.length + ' il aradaki farkı kapatıyor, ' + yetmez + ' ilde fark açılıyor ya da sabit. Bu bir öngörü değil, mevcut hızın sürmesi varsayımıdır.';
    var fy = function (r) { if (r.yil == null) return '<span class="vk-neg">Yetişmiyor</span>'; if (r.yil > 50) return '50 yıldan fazla'; return '≈ ' + Math.max(yL + 1, Math.ceil(yL + r.yil)) + ' <small>(' + nf(r.yil, r.yil < 10 ? 1 : 0) + ' yıl)</small>'; };
    el.innerHTML = '<thead><tr><th>İl</th><th class="num">' + yL + '</th><th class="num">Türkiye</th><th class="num">İlin yıllık değişimi</th><th class="num">Türkiye\'ye yetişme</th></tr></thead><tbody>' + rows.map(function (r) {
      return '<tr><td>' + ilLink(r.i) + '</td><td class="num">' + VK.fmt(r.v, gg) + '</td><td class="num">' + VK.fmt(tL, gg) + '</td><td class="num">' + (r.b >= 0 ? '+' : '−') + VK.fmt(Math.abs(r.b), gg) + '</td><td class="num">' + fy(r) + '</td></tr>';
    }).join('') + '</tbody>';
    $('x-proj-csv').onclick = function () { csv('veri-koprusu-yetisme-' + gg.kod + '.csv', ['İl', gg.ad + ' ' + yL, 'Türkiye ' + yL, 'İlin yıllık değişimi', 'Türkiye yıllık değişimi', 'Yetişme süresi (yıl)'], rows.map(function (r) { return [ilAd(r.i), r.v, tL, +r.b.toFixed(4), +bTR.toFixed(4), r.yil == null ? 'yetişmiyor' : +r.yil.toFixed(1)]; })); };
  }

  /* ================================================================ 5. Gösterge seçimi (endeks + tipoloji) */
  function varsayilanSecim() {
    var ad = adaylar(), sec = [], tem = {};
    var tercih = ['oran_vergi_kisi', 'oran_sirket_10bin', 'oran_sanayi_calisan_1000'];
    tercih.forEach(function (k) { if (g(k) && ad.indexOf(g(k)) >= 0 && g(k).yon && g(k).yon !== 'notr') sec.push({ kod: k, w: 1 }); });
    ad.forEach(function (x) { if (sec.length >= 6) return; if (x.yon && x.yon !== 'notr' && !tem[x.kategori] && !/^sege_/.test(x.kod)) { sec.push({ kod: x.kod, w: 1 }); tem[x.kategori] = 1; } });
    return sec;
  }
  function secimKur() {
    var ad = adaylar();
    if (!X.sec) X.sec = varsayilanSecim();
    X.sec = X.sec.filter(function (s) { return g(s.kod) && ad.indexOf(g(s.kod)) >= 0; });
    if (!X.sec.length) X.sec = varsayilanSecim();
    var el = $('x-secim');
    var liste = X.sec.map(function (s, k) {
      var x = g(s.kod);
      return '<li style="--c:' + temaRenk(s.kod) + '"><span class="vk-xsec__ad"><b>' + esc(x.ad) + '</b><small>' + esc(x.kategori) + (x.yon === 'notr' || !x.yon ? ' · kaynakta yön tanımsız' : '') + ' · ' + sonYil(s.kod, 70) + '</small></span>' +
        '<button type="button" class="vk-xsec__yon" data-yon="' + k + '" title="İyi yönünü değiştir">' + (yonOf(s) < 0 ? '↓ düşük iyi' : '↑ yüksek iyi') + '</button>' + '<label class="vk-xsec__w"><span class="sr">Ağırlık</span><input type="range" min="0" max="5" step="1" value="' + s.w + '" data-k="' + k + '"><output>' + s.w + '</output></label><button type="button" class="vk-xsec__sil" data-sil="' + k + '" aria-label="' + esc(x.ad) + ' göstergesini çıkar">×</button></li>';
    }).join('');
    el.innerHTML = '<ul class="vk-xsec">' + liste + '</ul><div class="vk-xsec__ekle"><label><span class="sr">Gösterge ekle</span><input type="search" id="x-ara" placeholder="Gösterge ekle: okuma yazma, işsizlik, kişi başı…" autocomplete="off"></label><div class="vk-chips" id="x-oneri"></div><button type="button" class="btn btn--sm" id="x-sifirla">Varsayılana dön</button></div>';
    var ara = $('x-ara'), oneri = $('x-oneri');
    var goster = function () {
      var q = VK.norm(ara.value || ''), secili = {}; X.sec.forEach(function (s) { secili[s.kod] = 1; });
      var l = ad.filter(function (x) { return !secili[x.kod] && (!q || VK.norm(x.ad + ' ' + x.kategori).indexOf(q) >= 0); }).slice(0, q ? 30 : 0);
      oneri.innerHTML = l.map(function (x) { return '<button type="button" class="vk-chip" data-ekle="' + x.kod + '" style="--acc:' + temaRenk(x.kod) + '">' + esc(x.ad) + '<small>' + esc(x.kategori) + '</small></button>'; }).join('') || (q ? '<p class="vk-none">Eşleşen oran/ortalama göstergesi yok.</p>' : '');
    };
    ara.oninput = goster;
    el.oninput = function (e) { var r = e.target.closest('input[type=range]'); if (!r) return; X.sec[+r.dataset.k].w = +r.value; r.nextElementSibling.textContent = r.value; clearTimeout(X._t); X._t = setTimeout(function () { kaydet(); endeks(); }, 250); };
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.yon != null) { var sx = X.sec[+b.dataset.yon]; sx.ters = yonOf(sx) > 0; }
      else if (b.dataset.sil != null) { if (X.sec.length <= 2) return; X.sec.splice(+b.dataset.sil, 1); }
      else if (b.dataset.ekle) { if (X.sec.length >= 15) return; X.sec.push({ kod: b.dataset.ekle, w: 1 }); ara.value = ''; }
      else if (b.id === 'x-sifirla') X.sec = varsayilanSecim();
      else return;
      kaydet(); secimKur(); endeks();
    };
    $('x-yontem').value = X.yontem;
    $('x-yontem').onchange = function () { X.yontem = this.value; kaydet(); endeks(); };
    $('x-k').value = String(X.k);
    $('x-k').onchange = function () { X.k = +this.value; tipoloji(); };
  }
  function yonOf(s) { if (s.ters != null) return s.ters ? -1 : 1; var x = g(s.kod); return x && x.yon === 'dusuk_iyi' ? -1 : 1; }
  /* Seçili göstergelerin il × gösterge matrisi: yön düzeltilmiş z-skorlar ve 0–100 ölçekler */
  function matris() {
    var cols = X.sec.filter(function (s) { return s.w > 0; }).map(function (s) {
      var x = g(s.kod), v = vek(s.kod, 70), a = v.v.slice(), yon = yonOf(s);
      var os = ortSd(a), st = VK.stats(a), z = a.map(function (q) { return q == null ? null : yon * (q - os.m) / (os.s || 1); });
      // 0–100: aykırı değerlere karşı %2,5–%97,5 aralığında kırpılmış
      var srt = a.filter(function (q) { return q != null; }).sort(function (p, q) { return p - q; }), qq = function (p) { var i = (srt.length - 1) * p, lo = Math.floor(i); return srt[lo] + (srt[Math.ceil(i)] - srt[lo]) * (i - lo); };
      var lo = qq(0.025), hi = qq(0.975), mm = a.map(function (q) { if (q == null) return null; var t = (Math.min(hi, Math.max(lo, q)) - lo) / ((hi - lo) || 1) * 100; return yon > 0 ? t : 100 - t; });
      return { kod: s.kod, g: x, w: s.w, y: v.y, a: a, z: z, mm: mm, st: st, yon: yon };
    });
    return cols;
  }

  /* ================================================================ 6. Bileşik endeks */
  function endeks() {
    var cols = matris(), el = $('x-endeks-map');
    if (cols.length < 2) { el.innerHTML = '<p class="vk-none">En az iki gösterge seçin (ağırlığı 0 olanlar sayılmaz).</p>'; $('x-endeks-yan').innerHTML = ''; $('x-endeks-sonuc').innerHTML = ''; tipoloji(); return; }
    var top = cols.reduce(function (p, c) { return p + c.w; }, 0), skor = new Array(81).fill(null), kapsam = new Array(81).fill(0);
    for (var i = 0; i < 81; i++) {
      var s = 0, w = 0;
      cols.forEach(function (c) { var v = X.yontem === 'z' ? c.z[i] : c.mm[i]; if (v != null) { s += v * c.w; w += c.w; } });
      kapsam[i] = w / top; if (w / top >= 0.6) skor[i] = s / w;
    }
    X.skor = skor; X.cols = cols;
    var rk = VK.ranks(skor, 'yuksek_iyi'), br = siniflar(skor), rp = I.ramp(X.col);
    harita(el, function (i) { var k = sinif(skor[i], br); return k < 0 ? null : rp[k]; }, function (i) {
      return '<b>' + esc(ilAd(i)) + '</b><span>Endeks: ' + (skor[i] == null ? '—' : nf(skor[i], X.yontem === 'z' ? 2 : 1)) + '</span>' + (rk.r[i] ? '<br><span>' + rk.n + ' il içinde ' + rk.r[i] + '.</span>' : '') + (kapsam[i] < 1 ? '<br><span>Göstergelerin %' + Math.round(kapsam[i] * 100) + '\'i mevcut</span>' : '');
    });
    var st = VK.stats(skor), ed = [st.min].concat(br, [st.max]), fd = function (v) { return nf(v, X.yontem === 'z' ? 2 : 0); };
    var ust = [], alt = [];
    for (i = 0; i < 81; i++) if (rk.r[i]) { if (rk.r[i] <= 10) ust.push(i); if (rk.r[i] > rk.n - 10) alt.push(i); }
    ust.sort(function (p, q) { return rk.r[p] - rk.r[q]; }); alt.sort(function (p, q) { return rk.r[p] - rk.r[q]; });
    var tb = function (l) { return '<ol class="vk-xlist">' + l.map(function (i) { return '<li><span class="vk-xlist__n">' + rk.r[i] + '</span>' + ilLink(i) + '<b>' + fd(skor[i]) + '</b></li>'; }).join('') + '</ol>'; };
    // SEGE karşılaştırması
    var seg = g('sege_il_skor') ? vek('sege_il_skor', 70) : null, kars = '', sr = null, segRk = null, fark = [];
    if (seg) {
      sr = spearman(skor, seg.v); segRk = VK.ranks(seg.v, 'yuksek_iyi');
      for (i = 0; i < 81; i++) if (rk.r[i] && segRk.r[i]) fark.push({ i: i, d: segRk.r[i] - rk.r[i] });
      fark.sort(function (p, q) { return Math.abs(q.d) - Math.abs(p.d); });
      kars = '<p class="vk-meta" style="margin-top:.8rem">SEGE ' + seg.y + ' sıralamasıyla sıra korelasyonu: <b>' + (sr ? (sr.r < 0 ? '−' : '') + nf(Math.abs(sr.r), 2) : '—') + '</b>. En büyük farklar: ' + fark.slice(0, 5).map(function (f) { return esc(ilAd(f.i)) + ' (endekste ' + rk.r[f.i] + '., SEGE\'de ' + segRk.r[f.i] + '.)'; }).join(', ') + '.</p>';
    }
    $('x-endeks-yan').innerHTML = lejant(rp.map(function (c, k) { return [c, fd(ed[k]) + ' – ' + fd(ed[k + 1])]; })) + '<div class="vk-grid2 vk-grid2--ic"><div><h3 class="vk-h4">En yüksek 10</h3>' + tb(ust) + '</div><div><h3 class="vk-h4">En düşük 10</h3>' + tb(alt) + '</div></div>' + kars;
    // gösterge katkıları: endeksle korelasyon
    var kat = cols.map(function (c) { var p = VK.pearson(c.z, skor); return { c: c, r: p ? p.r : null }; }).sort(function (p, q) { return (q.r || 0) - (p.r || 0); });
    $('x-endeks-sonuc').innerHTML = '<h4>Endeksi en çok belirleyen göstergeler</h4><p>' + kat.map(function (k) { return esc(k.c.g.ad) + ' <b>' + (k.r == null ? '—' : (k.r < 0 ? '−' : '') + nf(Math.abs(k.r), 2)) + '</b>'; }).join(' · ') + '</p><p class="vk-meta">Sayı, göstergenin endeksle korelasyonudur. Düşük ya da negatif değer, o göstergenin diğerleriyle farklı yönde hareket ettiğini gösterir; endeksin tutarlılığını zayıflatabilir.</p>';
    $('x-endeks-csv').onclick = function () {
      csv('veri-koprusu-bilesik-endeks.csv', ['Sıra', 'İl', 'Endeks'].concat(cols.map(function (c) { return c.g.ad + ' (' + c.y + ', ağırlık ' + c.w + ')'; })).concat(seg ? ['SEGE sırası ' + seg.y] : []),
        VK.iller.map(function (il, i) { return i; }).filter(function (i) { return rk.r[i]; }).sort(function (p, q) { return rk.r[p] - rk.r[q]; }).map(function (i) { return [rk.r[i], ilAd(i), +skor[i].toFixed(3)].concat(cols.map(function (c) { return c.a[i]; })).concat(seg ? [segRk.r[i] || ''] : []); }));
    };
    tipoloji();
  }

  /* ================================================================ 7. Tipoloji (k-ortalamalar) */
  function kmeans(P, W, k, R) {
    var n = P.length, d = P[0].length, best = null;
    var dist = function (a, b) { var s = 0; for (var j = 0; j < d; j++) { var t = a[j] - b[j]; s += W[j] * t * t; } return s; };
    for (var rep = 0; rep < 30; rep++) {
      var C = [P[Math.floor(R() * n)].slice()];
      while (C.length < k) { var dd = P.map(function (p) { return Math.min.apply(null, C.map(function (c) { return dist(p, c); })); }), tot = dd.reduce(function (a, b) { return a + b; }, 0), r = R() * tot, acc = 0, sec = 0; for (var i = 0; i < n; i++) { acc += dd[i]; if (acc >= r) { sec = i; break; } } C.push(P[sec].slice()); }
      var A = new Array(n).fill(-1);
      for (var it = 0; it < 60; it++) {
        var deg = false;
        for (i = 0; i < n; i++) { var bi = 0, bd = Infinity; for (var c = 0; c < k; c++) { var q = dist(P[i], C[c]); if (q < bd) { bd = q; bi = c; } } if (A[i] !== bi) { A[i] = bi; deg = true; } }
        if (!deg) break;
        for (c = 0; c < k; c++) { var mem = P.filter(function (_, t) { return A[t] === c; }); if (!mem.length) continue; for (var j = 0; j < d; j++) C[c][j] = mem.reduce(function (a, p) { return a + p[j]; }, 0) / mem.length; }
      }
      var sse = 0; for (i = 0; i < n; i++) sse += dist(P[i], C[A[i]]);
      if (!best || sse < best.sse) best = { A: A.slice(), C: C.map(function (x) { return x.slice(); }), sse: sse };
    }
    return best;
  }
  function tipoloji() {
    var cols = X.cols || [], el = $('x-tip-map');
    if (cols.length < 2) { el.innerHTML = '<p class="vk-none">Endekse en az iki gösterge ekleyin.</p>'; $('x-tip-yan').innerHTML = ''; $('x-tip-sonuc').innerHTML = ''; return; }
    var ids = [], P = [];
    for (var i = 0; i < 81; i++) { var eksik = cols.filter(function (c) { return c.z[i] == null; }).length; if (eksik / cols.length <= 0.4) { ids.push(i); P.push(cols.map(function (c) { return c.z[i] == null ? 0 : Math.max(-3.5, Math.min(3.5, c.z[i])); })); } }
    var k = Math.min(X.k, Math.max(2, Math.floor(ids.length / 6))), W = cols.map(function (c) { return c.w; });
    var km = kmeans(P, W, k, rng(4242 + k));
    // grupları ortalama endeks puanına göre sırala
    var gr = []; for (var c = 0; c < k; c++) gr.push({ c: c, uy: ids.filter(function (_, t) { return km.A[t] === c; }) });
    gr.forEach(function (x) { x.ort = cols.map(function (cc, j) { return km.C[x.c][j]; }); x.puan = x.uy.reduce(function (a, ii) { return a + (X.skor[ii] || 0); }, 0) / (x.uy.length || 1); });
    gr = gr.filter(function (x) { return x.uy.length; }).sort(function (p, q) { return q.puan - p.puan; });
    var tot = 0, mu = cols.map(function () { return 0; }); P.forEach(function (p) { p.forEach(function (v, j) { mu[j] += v / P.length; }); });
    P.forEach(function (p) { p.forEach(function (v, j) { tot += W[j] * (v - mu[j]) * (v - mu[j]); }); });
    var ayr = tot ? (1 - km.sse / tot) * 100 : 0;
    var pal = I.bPal();
    var ad = function (x) {
      var o = x.ort.map(function (v, j) { return { v: v, c: cols[j] }; }).sort(function (p, q) { return Math.abs(q.v) - Math.abs(p.v); }).filter(function (q) { return Math.abs(q.v) >= 0.35; }).slice(0, 2);
      if (!o.length) return 'Türkiye ortalamasına yakın';
      return o.map(function (q) { var yuk = (q.v > 0) === (q.c.yon > 0) ? 'yüksek' : 'düşük'; return q.c.g.ad + ' ' + yuk; }).join(', ');
    };
    var grupOf = new Array(81).fill(null); gr.forEach(function (x, gi) { x.ad = ad(x); x.renk = pal[gi % pal.length]; x.uy.forEach(function (ii) { grupOf[ii] = gi; }); });
    harita(el, function (i) { return grupOf[i] == null ? null : gr[grupOf[i]].renk; }, function (i) { return '<b>' + esc(ilAd(i)) + '</b>' + (grupOf[i] == null ? '<span>Yeterli veri yok</span>' : '<span>Grup ' + (grupOf[i] + 1) + ': ' + esc(gr[grupOf[i]].ad) + '</span>'); });
    var mx = 2;
    var prof = '<div class="vk-tablewrap"><table class="vk-table vk-xprof"><thead><tr><th>Gösterge</th>' + gr.map(function (x, gi) { return '<th class="num"><i class="vk-xdot" style="background:' + x.renk + '"></i>' + (gi + 1) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      cols.map(function (cc, j) { return '<tr><td>' + esc(cc.g.ad) + '</td>' + gr.map(function (x) { var v = x.ort[j], t = Math.max(-1, Math.min(1, v / mx)); return '<td class="num" style="background:' + iraksak()(t) + ';color:' + (Math.abs(t) > 0.6 ? '#fff' : 'var(--ink)') + '">' + (v >= 0 ? '+' : '−') + nf(Math.abs(v), 1) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div><p class="vk-meta">Hücreler grubun ortalama z-skorudur ("düşük iyi" olarak işaretlenen göstergeler ters çevrilmiştir): mavi Türkiye ortalamasından iyi, turuncu kötü.</p>';
    $('x-tip-yan').innerHTML = lejant(gr.map(function (x, gi) { return [x.renk, (gi + 1) + '. ' + x.ad + ' (' + x.uy.length + ' il)']; })) + prof;
    $('x-tip-sonuc').innerHTML = '<h4>Gruplar</h4><ul>' + gr.map(function (x, gi) { return '<li><b>' + (gi + 1) + '. ' + esc(x.ad) + '</b> — ' + x.uy.map(ilLink).join(', ') + '</li>'; }).join('') + '</ul><p class="vk-meta">Gruplar arası fark toplam değişkenliğin %' + nf(ayr, 0) + '\'ini açıklıyor' + (ayr < 45 ? '; oran düşük, iller arasında keskin ayrım yok, gruplar yaklaşık sınırlar olarak okunmalı.' : '.') + ' Gruplar endeks puanına göre sıralanmıştır. Sonuç, seçilen göstergelere ve grup sayısına bağlıdır.</p>';
    $('x-tip-csv').onclick = function () { csv('veri-koprusu-il-tipolojisi.csv', ['İl', 'Grup', 'Grup adı'].concat(cols.map(function (cc) { return cc.g.ad + ' (z)'; })), ids.map(function (ii) { return [ilAd(ii), grupOf[ii] + 1, gr[grupOf[ii]].ad].concat(cols.map(function (cc) { return cc.z[ii] == null ? '' : +cc.z[ii].toFixed(3); })); })); };
  }

  /* ================================================================ 8. Beklenen – gerçekleşen */
  function beklKur() {
    var ad = adaylar(), nk = I.ilNufusKod();
    var opt = function (secili, bos) { return (bos ? '<option value="">—</option>' : '') + ad.map(function (x) { return '<option value="' + x.kod + '"' + (x.kod === secili ? ' selected' : '') + '>' + esc(x.ad) + '</option>'; }).join(''); };
    if (!X.bekl) {
      var vs = [];
      ['sege_il_skor', 'oran_mb_gider_kisi', 'oran_vergi_kisi'].forEach(function (k) { if (g(k) && ad.indexOf(g(k)) >= 0 && vs.length < 2) vs.push(k); });
      ad.forEach(function (x) { if (vs.length < 2 && vs.indexOf(x.kod) < 0 && x.yon !== 'notr') vs.push(x.kod); });
      X.bekl = { x: vs.concat(['']).slice(0, 3), log: true, nuf: !!nk };
    }
    $('x-bekl-ctrl').innerHTML = '<p class="vk-meta" style="grid-column:1/-1;margin:0">Hedef: üstte seçili gösterge (<b id="x-bekl-hedef"></b>).</p>' +
      [0, 1, 2].map(function (k) { return '<label class="fld-inline"><span>Açıklayıcı ' + (k + 1) + '</span><select data-x="' + k + '">' + opt(X.bekl.x[k], k > 0) + '</select></label>'; }).join('') +
      (nk ? '<label class="fld-inline vk-xcb"><span>Nüfus büyüklüğü</span><span><input type="checkbox" id="x-bekl-nuf"' + (X.bekl.nuf ? ' checked' : '') + '> Kontrol değişkeni olarak ekle (log)</span></label>' : '');
    $('x-bekl-ctrl').onchange = function (e) {
      if (e.target.dataset.x != null) X.bekl.x[+e.target.dataset.x] = e.target.value;
      if (e.target.id === 'x-bekl-nuf') X.bekl.nuf = e.target.checked;
      bekl();
    };
  }
  function cozGauss(A, b) {
    var n = b.length, M = A.map(function (r, i) { return r.concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-10) return null; var t = M[c]; M[c] = M[p]; M[p] = t;
      for (r = 0; r < n; r++) if (r !== c) { var f = M[r][c] / M[c][c]; for (var k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map(function (r, i) { return r[n] / r[i]; });
  }
  function donustur(a) { var p = a.filter(function (x) { return x != null; }); if (p.length >= 20 && p.every(function (x) { return x > 0; }) && I.shouldLog(p)) return { v: a.map(function (x) { return x == null ? null : Math.log(x); }), log: true }; return { v: a, log: false }; }
  function bekl() {
    var hg = X.g, el = $('x-bekl-map');
    $('x-bekl-hedef').textContent = hg.ad;
    var hv = vek(hg.kod, 60);
    var xs = X.bekl.x.filter(function (k, i, s) { return k && k !== hg.kod && s.indexOf(k) === i; }).map(function (k) { var v = vek(k, 60); return v ? { kod: k, g: g(k), y: v.y, ham: v.v } : null; }).filter(Boolean);
    var nk = I.ilNufusKod();
    if (X.bekl.nuf && nk && nk !== hg.kod) { var nv = vek(nk, 60); if (nv) xs.push({ kod: nk, g: { ad: 'Nüfus (log)' }, y: nv.y, ham: nv.v, zorlaLog: true }); }
    if (!hv || !xs.length) { el.innerHTML = '<p class="vk-none">Hedef ve en az bir açıklayıcı gösterge seçin (en az 60 ilde veri gerekir).</p>'; $('x-bekl-yan').innerHTML = ''; $('x-bekl-sonuc').innerHTML = ''; return; }
    xs.forEach(function (x) { var d = x.zorlaLog ? { v: x.ham.map(function (q) { return q > 0 ? Math.log(q) : null; }), log: true } : donustur(x.ham); x.v = d.v; x.log = d.log; });
    var ids = []; for (var i = 0; i < 81; i++) if (hv.v[i] != null && xs.every(function (x) { return x.v[i] != null; })) ids.push(i);
    var p = xs.length + 1;
    if (ids.length < p + 15) { el.innerHTML = '<p class="vk-none">Ortak verisi olan il sayısı yetersiz (' + ids.length + ').</p>'; $('x-bekl-yan').innerHTML = ''; $('x-bekl-sonuc').innerHTML = ''; return; }
    // standartlaştırılmış açıklayıcılar
    var sx = xs.map(function (x) { return ortSd(ids.map(function (i) { return x.v[i]; })); });
    var Xm = ids.map(function (i) { return [1].concat(xs.map(function (x, j) { return (x.v[i] - sx[j].m) / (sx[j].s || 1); })); }), Y = ids.map(function (i) { return hv.v[i]; });
    var XtX = [], XtY = [];
    for (var a = 0; a < p; a++) { XtX.push([]); XtY.push(0); for (var b = 0; b < p; b++) { var s = 0; for (var r = 0; r < ids.length; r++) s += Xm[r][a] * Xm[r][b]; XtX[a].push(s); } for (r = 0; r < ids.length; r++) XtY[a] += Xm[r][a] * Y[r]; }
    var B = cozGauss(XtX, XtY);
    if (!B) { el.innerHTML = '<p class="vk-none">Açıklayıcılar birbirinin neredeyse aynısı; model kurulamadı.</p>'; return; }
    var yh = Xm.map(function (row) { return row.reduce(function (q, v, j) { return q + v * B[j]; }, 0); });
    var ym = Y.reduce(function (q, v) { return q + v; }, 0) / Y.length, sst = 0, sse = 0;
    Y.forEach(function (v, r) { sst += (v - ym) * (v - ym); sse += (v - yh[r]) * (v - yh[r]); });
    var R2 = 1 - sse / sst, n = ids.length, R2a = 1 - (1 - R2) * (n - 1) / (n - p), se = Math.sqrt(sse / (n - p));
    var res = new Array(81).fill(null), tah = new Array(81).fill(null), sr = new Array(81).fill(null);
    ids.forEach(function (i, r) { tah[i] = yh[r]; res[i] = Y[r] - yh[r]; sr[i] = res[i] / (se || 1); });
    // yön: hedef "düşük iyi" ise beklenenden düşük olmak olumlu
    var iyiYon = hg.yon === 'dusuk_iyi' ? -1 : 1, div = iraksak(), yonlu = hg.yon === 'dusuk_iyi' || hg.yon === 'yuksek_iyi';
    var E = yonlu ? ['Beklenenden iyi', 'Beklenenden kötü', 'Beklenenden en iyi 8 il', 'Beklenenden en kötü 8 il'] : ['Beklenenden yüksek', 'Beklenenden düşük', 'Beklenenden en yüksek 8 il', 'Beklenenden en düşük 8 il'];
    harita(el, function (i) { return sr[i] == null ? null : div(iyiYon * sr[i] / 2.5); }, function (i) {
      return '<b>' + esc(ilAd(i)) + '</b>' + (sr[i] == null ? '<span>Veri eksik</span>' : '<span>Gerçek: ' + VK.fmt(hv.v[i], hg) + esc(I.unit(hg)) + '</span><br><span>Beklenen: ' + VK.fmt(tah[i], hg) + esc(I.unit(hg)) + '</span><br><span>Fark: ' + (res[i] >= 0 ? '+' : '−') + VK.fmt(Math.abs(res[i]), hg) + ' (' + (sr[i] >= 0 ? '+' : '−') + nf(Math.abs(sr[i]), 1) + ' standart hata)</span>');
    });
    var srt = ids.slice().sort(function (p1, q) { return iyiYon * (sr[q] - sr[p1]); });
    var satir = function (i) { return '<tr><td>' + ilLink(i) + '</td><td class="num">' + VK.fmt(hv.v[i], hg) + '</td><td class="num">' + VK.fmt(tah[i], hg) + '</td><td class="num ' + (iyiYon * sr[i] >= 0 ? 'vk-pos' : 'vk-neg') + '">' + (sr[i] >= 0 ? '+' : '−') + nf(Math.abs(sr[i]), 1) + '</td></tr>'; };
    var tbl = function (l, bas) { return '<h3 class="vk-h4">' + bas + '</h3><div class="vk-tablewrap"><table class="vk-table"><thead><tr><th>İl</th><th class="num">Gerçek</th><th class="num">Beklenen</th><th class="num">Fark (SH)</th></tr></thead><tbody>' + l.map(satir).join('') + '</tbody></table></div>'; };
    var katsayi = xs.map(function (x, j) { return '<li>' + esc(x.g.ad) + (x.log && !x.zorlaLog ? ' (log)' : '') + ': <b>' + (B[j + 1] >= 0 ? '+' : '−') + VK.fmt(Math.abs(B[j + 1]), hg) + '</b> <small>(1 standart sapma artışında hedefteki değişim; ' + x.y + ')</small></li>'; }).join('');
    $('x-bekl-yan').innerHTML = '<div class="vk-xstat"><div><b>' + nf(R2 * 100, 0) + '%</b><span>Açıklanan değişkenlik (R²)</span></div><div><b>' + nf(R2a * 100, 0) + '%</b><span>Düzeltilmiş R²</span></div><div><b>' + n + '</b><span>il</span></div></div>' +
      lejant([[div(1), E[0]], [div(0), 'Beklendiği gibi'], [div(-1), E[1]]]) + tbl(srt.slice(0, 8), E[2]) + tbl(srt.slice(-8).reverse(), E[3]);
    $('x-bekl-sonuc').innerHTML = '<h4>Model</h4><ul>' + katsayi + '</ul><p class="vk-meta">' + hg.ad + ' (' + hv.y + ') için en küçük kareler regresyonu. ' + (R2 < 0.25 ? 'Açıklayıcılar hedefin küçük bir kısmını açıklıyor; "beklenen" değerler zayıf bir modele dayanıyor, farkları dikkatli okuyun. ' : '') + 'Fark, ilin gerçek değerinin modelin tahmininden kaç standart hata uzakta olduğudur; ±2\'nin dışı belirgin sayılır. Model il düzeyinde bir ilişkiyi özetler; nedensellik ya da bireysel düzeyde yorum için kullanılamaz.' + (xs.some(function (x) { return x.y !== hv.y; }) ? ' Göstergelerin yılları farklı; her biri kendi en son yılıyla kullanıldı.' : '') + '</p>';
    $('x-bekl-csv').onclick = function () { csv('veri-koprusu-beklenen-' + hg.kod + '.csv', ['İl', 'Gerçek', 'Beklenen', 'Fark', 'Fark (standart hata)'].concat(xs.map(function (x) { return x.g.ad + ' (' + x.y + ')'; })), srt.map(function (i) { return [ilAd(i), hv.v[i], +tah[i].toFixed(4), +res[i].toFixed(4), +sr[i].toFixed(3)].concat(xs.map(function (x) { return x.ham[i]; })); })); };
  }

  /* ================================================================ 9. Uzmanlaşma (LQ) ve değişim-pay */
  /* Bir bütünün parçalarından oluşan gruplar: toplam/ara toplam, oran ve "takipteki" gibi alt kırılımlar ayıklanır */
  function lqTemizle(uy, y) {
    var et = function (x) { return String(x.etiket || x.g.ad); };
    var l = uy.filter(function (x) { return !/toplam|takipteki|oran|%|pay\b/i.test(et(x)); });
    l = l.filter(function (x) { var e = et(x) + ','; return l.filter(function (o) { return o !== x && et(o).indexOf(e) === 0; }).length < 2; });
    if (l.some(function (x) { return /kişi|haksahibi/i.test(et(x)); })) l = l.filter(function (x) { return !/dosya/i.test(et(x)); });
    var tr = function (x) { var a = VK.values(ST.ds, x.g.kod, y); return a ? a.reduce(function (s, v) { return s + (v || 0); }, 0) : 0; };
    var v = l.map(tr), dur = true;
    while (dur && l.length >= 3) {
      dur = false;
      var sira = l.map(function (_, k) { return k; }).sort(function (p, q) { return v[q] - v[p]; });
      for (var t = 0; t < sira.length && !dur; t++) {
        var k = sira[t], vk = v[k]; if (!vk) continue;
        var kuc = sira.filter(function (j) { return j !== k && v[j] <= vk * 1.001; }).map(function (j) { return v[j]; });
        var cok = l.length > 8, esit = function (x) { return Math.abs(x - vk) <= vk * 0.004; };
        var bul = !cok ? (function () { var n = kuc.length; for (var m = 1; m < (1 << n); m++) { var s = 0; for (var j = 0; j < n; j++) if (m & (1 << j)) s += kuc[j]; if (esit(s)) return true; } return false; })() : esit(kuc.reduce(function (a, c) { return a + c; }, 0));
        if (bul) { l.splice(k, 1); v.splice(k, 1); dur = true; }
      }
    }
    return l;
  }
  function lqGruplar() {
    if (X._lq && X._lqDs === ST.ds) return X._lq;
    var out = [];
    VK.gGrupla(ST.ds.gostergeler.filter(function (x) { return x.toplanabilir; })).forEach(function (gr) {
      if (gr.tek || gr.gs.length < 3 || /pay|oran|%/i.test(gr.ad)) return;
      var kod = gr.gs.map(function (x) { return x.g.kod; }), ys = null;
      kod.forEach(function (k) { var y = VK.years(ST.ds, k); ys = ys ? ys.filter(function (q) { return y.indexOf(q) >= 0; }) : y; });
      ys = (ys || []).filter(function (y) { return kod.every(function (k) { var a = VK.values(ST.ds, k, y); return a && a.filter(function (q) { return q != null; }).length >= 60; }); });
      if (!ys.length) return;
      var uy = lqTemizle(gr.gs, ys[ys.length - 1]);
      if (uy.length < 3) return;
      out.push({ ad: gr.ad, uy: uy, ys: ys });
    });
    // en çok kalemi olan ve sektörel nitelikli gruplar öne
    out.sort(function (p, q) { return (/sektör|faaliyet|meslek/i.test(q.ad) ? 100 : 0) + q.uy.length - ((/sektör|faaliyet|meslek/i.test(p.ad) ? 100 : 0) + p.uy.length); });
    X._lq = out; X._lqDs = ST.ds; return out;
  }
  function lq() {
    var gl = lqGruplar(), sel = $('x-lq-grup'), card = $('x-lq-card');
    if (!gl.length) { card.hidden = true; return; }
    card.hidden = false;
    var gi = Math.max(0, gl.map(function (x) { return x.ad; }).indexOf(X.lqGrup)); X.lqGrup = gl[gi].ad;
    sel.innerHTML = gl.map(function (x, k) { return '<option value="' + k + '"' + (k === gi ? ' selected' : '') + '>' + esc(x.ad) + ' (' + x.uy.length + ')</option>'; }).join('');
    sel.onchange = function () { X.lqGrup = gl[+this.value].ad; lq(); };
    var isel = $('x-lq-il');
    if (!isel.options.length) isel.innerHTML = VK.iller.map(function (il, i) { return { i: i, ad: il.ad }; }).sort(function (p, q) { return p.ad.localeCompare(q.ad, 'tr'); }).map(function (x) { return '<option value="' + x.i + '">' + esc(x.ad) + '</option>'; }).join('');
    isel.value = String(X.lqIl); isel.onchange = function () { X.lqIl = +this.value; lq(); };
    var G = gl[gi], y1 = G.ys[G.ys.length - 1], y0 = G.ys[0], uy = G.uy;
    var ets = uy.map(function (x) { return String(x.etiket || x.g.ad); }), on = ets[0].lastIndexOf('–') > 0 ? ets[0].slice(0, ets[0].lastIndexOf('–') + 1) : '';
    if (on && ets.every(function (e) { return e.indexOf(on) === 0; })) uy = uy.map(function (x, k) { return { g: x.g, etiket: ets[k].slice(on.length).trim() }; });
    var M = function (y) { return uy.map(function (x) { return VK.values(ST.ds, x.g.kod, y); }); };
    var m1 = M(y1), il = X.lqIl;
    var topIl = function (m, i) { return m.reduce(function (s, a) { return s + (a[i] || 0); }, 0); };
    var TR = m1.map(function (a) { return a.reduce(function (s, v) { return s + (v || 0); }, 0); }), TT = TR.reduce(function (s, v) { return s + v; }, 0);
    var LQ = function (m, i, s) { var ti = topIl(m, i); return ti && TR[s] ? ((m[s][i] || 0) / ti) / (TR[s] / TT) : null; };
    var rows = uy.map(function (x, s) { return { ad: x.etiket || x.g.ad, lq: LQ(m1, il, s), pay: topIl(m1, il) ? (m1[s][il] || 0) / topIl(m1, il) * 100 : null, trPay: TR[s] / TT * 100 }; }).sort(function (p, q) { return (q.lq || 0) - (p.lq || 0); });
    var mx = Math.max(2, Math.max.apply(null, rows.map(function (r) { return r.lq || 0; })));
    var Wb = 420, L = 170, h = 24, s = '<svg viewBox="0 0 ' + Wb + ' ' + (rows.length * h + 24) + '" role="img" aria-label="Uzmanlaşma katsayıları">';
    var PX = function (v) { return L + Math.min(v, mx) / mx * (Wb - L - 46); };
    s += '<line x1="' + PX(1) + '" x2="' + PX(1) + '" y1="0" y2="' + rows.length * h + '" stroke="' + cssv('--ink') + '" stroke-dasharray="4 4" opacity=".6"/><text class="vk-tick" x="' + PX(1) + '" y="' + (rows.length * h + 16) + '" text-anchor="middle">1 = Türkiye ile aynı</text>';
    rows.forEach(function (r, k) {
      var y = k * h; s += '<text class="vk-tick" x="' + (L - 8) + '" y="' + (y + 15) + '" text-anchor="end">' + esc(r.ad.length > 26 ? r.ad.slice(0, 25) + '…' : r.ad) + '</text>';
      if (r.lq != null) s += '<rect x="' + L + '" y="' + (y + 4) + '" width="' + Math.max(2, PX(r.lq) - L).toFixed(1) + '" height="15" rx="4" fill="' + (r.lq >= 1.25 ? X.col : cssv('--soft')) + '" stroke="' + cssv('--rule') + '" data-tip="' + esc('<b>' + r.ad + '</b><span>LQ ' + nf(r.lq, 2) + '</span><br><span>İlde pay %' + nf(r.pay, 1) + ', Türkiye\'de %' + nf(r.trPay, 1) + '</span>') + '"/><text class="vk-tick" x="' + (PX(r.lq) + 5) + '" y="' + (y + 15) + '">' + nf(r.lq, 2) + '</text>';
    });
    $('x-lq').innerHTML = '<h3 class="vk-h4">' + esc(ilAd(il)) + ': uzmanlaşma katsayısı (' + y1 + ')</h3>' + s + '</svg>';
    // her kalemde en uzmanlaşmış iller
    var enler = uy.map(function (x, s2) { var l = []; for (var i = 0; i < 81; i++) { var q = LQ(m1, i, s2); if (q != null && topIl(m1, i) > 0) l.push({ i: i, q: q }); } l.sort(function (p, q) { return q.q - p.q; }); return { ad: x.etiket || x.g.ad, l: l.slice(0, 3) }; });
    // Değişim-pay
    var ss = '';
    if (y0 < y1) {
      var m0 = M(y0), T0 = m0.map(function (a) { return a.reduce(function (q, v) { return q + (v || 0); }, 0); }), TT0 = T0.reduce(function (q, v) { return q + v; }, 0), Gn = TT / TT0 - 1;
      var dec = function (i) { var ns = 0, im = 0, rs = 0, e0 = 0, e1 = 0; uy.forEach(function (_, s3) { var a = m0[s3][i] || 0, b = m1[s3][i] || 0, gs = T0[s3] ? TR[s3] / T0[s3] - 1 : 0, gi2 = a ? b / a - 1 : 0; e0 += a; e1 += b; ns += a * Gn; im += a * (gs - Gn); rs += a ? a * (gi2 - gs) : b; }); return { e0: e0, e1: e1, d: e1 - e0, ns: ns, im: im, rs: rs }; };
      var dI = dec(il), all = []; for (var i = 0; i < 81; i++) { var q = dec(i); if (q.e0 > 0) all.push({ i: i, q: q }); }
      all.sort(function (p, q) { return q.q.rs / q.q.e0 - p.q.rs / p.q.e0; });
      var bar = function (lbl, v, ref) { var w = ref ? Math.abs(v) / ref * 120 : 0; return '<div class="vk-xss"><span>' + lbl + '</span><i style="width:' + Math.max(2, w).toFixed(0) + 'px;background:' + (v >= 0 ? X.col : '#c4561f') + '"></i><b>' + (v >= 0 ? '+' : '−') + nf(Math.abs(v), 0) + '</b></div>'; };
      var ref = Math.max(Math.abs(dI.ns), Math.abs(dI.im), Math.abs(dI.rs), Math.abs(dI.d), 1);
      ss = '<h3 class="vk-h4">' + esc(ilAd(il)) + ': değişimin kaynağı (' + y0 + '–' + y1 + ')</h3>' + bar('Toplam değişim', dI.d, ref) + bar('Türkiye geneli büyüme', dI.ns, ref) + bar('Kalem yapısı (karma)', dI.im, ref) + bar('İle özgü (rekabet)', dI.rs, ref) +
        '<p class="vk-meta">Türkiye geneli büyüme: il, Türkiye\'nin toplam hızıyla büyüseydi. Karma: il, hızlı büyüyen kalemlerde yoğunsa pozitif. İle özgü: ilin her kalemde Türkiye\'den hızlı ya da yavaş büyümesi.</p>' +
        '<p class="vk-meta"><b>İle özgü etkisi en güçlü iller</b> (başlangıç düzeyine oranla): ' + all.slice(0, 5).map(function (x) { return esc(ilAd(x.i)) + ' (%' + nf(x.q.rs / x.q.e0 * 100, 0) + ')'; }).join(', ') + '. <b>En zayıf:</b> ' + all.slice(-5).reverse().map(function (x) { return esc(ilAd(x.i)) + ' (%' + nf(x.q.rs / x.q.e0 * 100, 0) + ')'; }).join(', ') + '.</p>';
    } else ss = '<p class="vk-none">Değişim-pay için grubun en az iki ortak yılı gerekir; bu grupta yalnızca ' + y1 + ' var.</p>';
    $('x-ss').innerHTML = ss;
    $('x-lq-meta').textContent = G.ad + ': ' + uy.length + ' kalem, yıllar ' + (y0 < y1 ? y0 + '–' + y1 : y1) + '. Uzmanlaşma katsayısı = kalemin ildeki payı / Türkiye\'deki payı; 1,25 üstü belirgin uzmanlaşma sayılır.';
    var gucl = rows.filter(function (r) { return r.lq >= 1.25; });
    $('x-lq-sonuc').innerHTML = '<h4>' + esc(ilAd(il)) + (gucl.length ? ' şu kalemlerde uzmanlaşmış: ' + gucl.map(function (r) { return esc(r.ad) + ' (' + nf(r.lq, 2) + ')'; }).join(', ') : ' hiçbir kalemde belirgin uzmanlaşmamış') + '</h4><ul>' + enler.map(function (e) { return '<li><b>' + esc(e.ad) + ':</b> ' + e.l.map(function (x) { return ilLink(x.i) + ' ' + nf(x.q, 1); }).join(', ') + '</li>'; }).join('') + '</ul>';
  }

  window.VKAnaliz = { ciz: ciz, _test: { KOMSU: KOMSU, kmeans: kmeans, cozGauss: cozGauss } };
})();
