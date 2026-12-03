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
  /* İki göstergenin, ikisinde de en az n ilde verisi olan son ortak yılı */
  function ortakYil(k1, k2, en) {
    var y1 = VK.years(ST.ds, k1), y2 = VK.years(ST.ds, k2);
    for (var i = y1.length - 1; i >= 0; i--) {
      if (y2.indexOf(y1[i]) < 0) continue;
      var a = VK.values(ST.ds, k1, y1[i]), b = VK.values(ST.ds, k2, y1[i]), n = 0;
      for (var j = 0; j < 81; j++) if (a[j] != null && b[j] != null) n++;
      if (n >= (en || 40)) return y1[i];
    }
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
  /* ---------------------------------------------------------------- harita: coğrafi ya da petek */
  /* Petek (hex) yerleşimi: her il eşit büyüklükte; konumlar il merkezlerinden en küçük toplam kaymayla atanmıştır (13 × 8 ızgara) */
  var HEX = [[6,6],[8,5],[3,4],[11,3],[6,2],[4,4],[3,6],[10,1],[0,5],[0,3],[2,3],[10,4],[11,4],[4,2],[2,5],[1,2],[0,2],[5,2],[5,1],[1,5],[9,5],[0,0],[9,4],[8,3],[11,2],[3,3],[8,6],[8,2],[9,2],[12,5],[6,7],[3,5],[5,6],[1,1],[0,4],[12,2],[5,0],[7,4],[1,0],[5,3],[2,1],[4,5],[1,3],[8,4],[1,4],[7,5],[10,6],[1,6],[10,3],[6,4],[5,5],[7,1],[9,1],[3,2],[6,1],[11,5],[6,0],[7,3],[0,1],[7,2],[8,1],[9,3],[9,6],[2,4],[12,4],[6,3],[3,0],[5,4],[10,2],[4,6],[4,3],[10,5],[11,6],[4,0],[11,1],[12,3],[2,2],[4,1],[7,6],[6,5],[3,1]];
  try { X.hgor = localStorage.getItem('vk-harita') === 'hex' ? 'hex' : 'geo'; } catch (e) { X.hgor = 'geo'; }
  function hexYol(cx, cy, R) { var p = []; for (var k = 0; k < 6; k++) { var a = Math.PI / 180 * (60 * k - 30); p.push((cx + R * Math.cos(a)).toFixed(1) + ',' + (cy + R * Math.sin(a)).toFixed(1)); } return 'M' + p.join('L') + 'Z'; }
  function koyuMu(c) { var m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return false; var n = parseInt(m[1], 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255 < 0.55; }
  function harita(el, renk, tipf, ek) {
    var defs = '<defs><pattern id="vk-hatch-x" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="' + cssv('--soft') + '"/><line x1="0" y1="0" x2="0" y2="5" stroke="' + cssv('--rule') + '" stroke-width="2"/></pattern></defs>', s;
    if (X.hgor === 'hex') {
      var R = 30, w = Math.sqrt(3) * R, W = 13.5 * w, H = 7 * 1.5 * R + 2 * R, yazi = '', ink = cssv('--ink');
      s = '<svg viewBox="0 0 ' + W.toFixed(0) + ' ' + H.toFixed(0) + '" role="img" aria-label="Türkiye il petek haritası">' + defs;
      HEX.forEach(function (h, i) {
        var cx = (h[0] + 0.5 * (h[1] % 2)) * w + w / 2, cy = h[1] * 1.5 * R + R, c = renk(i);
        s += '<path d="' + hexYol(cx, cy, R - 1.2) + '" fill="' + (c || 'url(#vk-hatch-x)') + '"' + (c ? '' : ' class="is-na"') + ' data-tip="' + esc(tipf(i)) + '" data-i="' + i + '"/>';
        yazi += '<text x="' + cx.toFixed(1) + '" y="' + (cy + 4).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="600" fill="' + (koyuMu(c) ? '#fff' : ink) + '">' + parseInt(VK.iller[i].kod, 10) + '</text>';
      });
      s += '<g class="vk-hexno" aria-hidden="true">' + yazi + '</g></svg>';
    } else {
      var m = ST.map;
      s = '<svg viewBox="' + m.viewBox + '" role="img" aria-label="Türkiye il haritası">' + defs + m.iller.map(function (il, i) {
        var c = renk(i);
        return '<path d="' + il.d + '" fill="' + (c || 'url(#vk-hatch-x)') + '"' + (c ? '' : ' class="is-na"') + ' data-tip="' + esc(tipf(i)) + '" data-i="' + i + '"/>';
      }).join('') + (ek || '') + '</svg>';
    }
    el.innerHTML = s; el.classList.toggle('is-hex', X.hgor === 'hex');
    el.onclick = function (e) { var p = e.target.closest('path[data-i]'); if (p) location.hash = '#/il/' + VK.iller[+p.dataset.i].slug; };
  }
  function hgorKur() {
    var el = $('x-hgor'); if (!el) return;
    el.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.h === X.hgor ? 'true' : 'false'); });
    if (el._kur) return; el._kur = true;
    el.onclick = function (e) {
      var b = e.target.closest('button[data-h]'); if (!b || b.dataset.h === X.hgor) return;
      X.hgor = b.dataset.h; try { localStorage.setItem('vk-harita', X.hgor); } catch (er) { /* */ }
      I.yenidenCiz();
    };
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

  /* ---------------------------------------------------------------- giriş: yalnızca açık sekme hesaplanır */
  function dene(f, id) { try { f(); } catch (e) { var el = $(id); if (el) el.innerHTML = '<p class="vk-none">Hesaplanamadı.</p>'; if (window.console) console.warn(e); } }
  /* ---------------------------------------------------------------- sayfa düzeni: soru başlıkları, yöntem satırı, "Nasıl okunur?",
     sekme içi atlama menüsü, ileri analizler ve gerektiğinde hesaplama */
  var SEKME_AD = { bolge: 'Bölgeler', esit: 'Eşitsizlik', mekan: 'Coğrafi örüntü', zaman: 'Zaman', iliski: 'Gösterge ilişkileri', endeks: 'Endeks ve gruplama' };
  // k: atlama menüsündeki kısa ad, s: soru biçimli başlık (null: başlık başka yerde yazılıyor), y: yöntem,
  // o: nasıl okunur, m: yöntem ayrıntısı ('META': kartın sabit açıklaması buraya taşınır), l: sınırlama
  var KART = {
    'b-line-card': { k: 'Zaman içinde', y: 'Nüfus ağırlıklı grup ortalaması', o: 'Her çizgi bir bölgenin (ya da seçili grubun) yıllara göre değerini gösterir; kesikli çizgi Türkiye değeridir. Çizgiler arasındaki aralığın daralması grupların birbirine yaklaştığını, açılması uzaklaştığını gösterir.', l: 'Grup ortalaması grup içindeki il farklarını göstermez; illerin dağılımı için “Grupların içinde iller nasıl dağılıyor?” kartına bakın.' },
    'b-pay-card': { k: 'Pay ve endeks', y: 'Türkiye payı ya da Türkiye = 100 endeksi', o: 'Toplanabilir göstergelerde her grubun Türkiye toplamındaki payı, diğer göstergelerde grubun değerinin Türkiye değerine oranı (Türkiye = 100) gösterilir. 100’ün üstü Türkiye değerinin üzerinde, altı altında demektir.', l: 'Pay, grubun büyüklüğünü de yansıtır; nüfusu büyük gruplarda pay da büyüktür.' },
    'b-karne-card': { k: 'Bölge karnesi', s: 'Bölgeler bu göstergede nerede duruyor?', y: 'Bölge karnesi (ilk ve son yıl sıralaması)', o: 'Tabloda her grubun ilk ve son yıl değeri ile sırası yer alır; oklar sıra değişimini gösterir. Sütun başlığına tıklayarak tabloyu sıralayabilirsiniz.', l: 'Gruplar farklı sayıda il içerir; az ilden oluşan gruplarda değerler yıldan yıla daha fazla oynayabilir.' },
    'b-fark-card': { k: 'Bölgeler arası fark', s: 'En yüksek ve en düşük bölge arasındaki fark nasıl değişti?', y: 'En yüksek / en düşük grup oranı', o: 'Çizgi, her yıl en yüksek değerli grubun en düşük değerli grubun kaç katı olduğunu gösterir. Çizginin düşmesi aradaki farkın kapandığını gösterir.', l: 'Yalnızca iki uç grubu karşılaştırır; aradaki grupların durumunu yansıtmaz. Uçtaki gruplar yıldan yıla değişebilir.' },
    'b-heat-card': { k: 'Öne çıkan alanlar', y: 'Konum katsayısı', m: 'META', o: 'Satırlar göstergeleri, sütunlar grupları gösterir. Koyu hücre, grubun o göstergedeki Türkiye payının nüfus payından belirgin biçimde yüksek olduğunu gösterir.', l: 'Konum katsayısı yalnızca payları karşılaştırır; düzey, kalite ya da verimlilik hakkında bilgi vermez.' },
    'x-dag-card': { k: 'İl dağılımı', y: 'Nokta dağılımı (ortanca ve çeyrekler arası aralık)', o: 'Her nokta bir il, her satır bir gruptur. Koyu çizgi grubun ortancası, gölgeli alan illerin ortadaki yarısıdır. Gölgeli alanın geniş olması grup içindeki farkın büyük olduğunu gösterir.', l: 'Uç değerli tek bir il grubun görünümünü etkileyebilir; noktanın üzerine gelerek hangi il olduğunu görebilirsiniz.' },
    'a-sigma-card': { k: 'Fark zamanla', s: 'İller arasındaki fark zamanla daralıyor mu?', y: 'Sigma yakınsaması (değişim katsayısı)', m: 'META', o: 'Çizgi, illerin değerlerinin ortalamaya göre ne kadar dağınık olduğunu yıllara göre gösterir. Çizginin düşmesi illerin birbirine yaklaştığını, yükselmesi uzaklaştığını gösterir.', l: 'Ortalaması sıfıra yakın ya da eksi değer alabilen göstergelerde hesaplanmaz.' },
    'a-beta-card': { k: 'Yetişme eğilimi', y: 'Beta yakınsaması', o: 'Her nokta bir il: yatay eksen başlangıç yılındaki değer, dikey eksen sonraki yıllık ortalama değişimdir. Noktaların sağa doğru aşağı inmesi, başlangıçta değeri düşük olan illerin daha hızlı değiştiğini gösterir.', l: 'Eğilim çizgisi ortalama bir ilişkiyi gösterir; tek tek iller bu eğilimden ayrışabilir. İlişki nedensellik göstermez.' },
    'a-theil-card': { k: 'Grup içi ve arası', y: 'Theil ayrıştırması', o: 'Toplam eşitsizlik iki parçaya ayrılır: grup ortalamaları arasındaki fark (gruplar arası) ve aynı gruptaki iller arasındaki fark (grup içi). Gruplar arası payın yüksek olması, farkın daha çok gruplar arasında olduğunu gösterir.', l: 'Yalnızca pozitif değerli göstergelerde hesaplanır; sonuç seçilen gruplamaya bağlıdır.' },
    'x-lorenz-card': { k: 'Lorenz ve Gini', s: 'Değer iller arasında ne kadar eşit dağılıyor?', y: 'Lorenz eğrisi ve Gini katsayısı', o: 'Eğri, en düşük değerli illerden başlayarak toplamın birikimli payını gösterir; köşegene ne kadar yakınsa dağılım o kadar eşittir. Gini katsayısı 0 (tam eşitlik) ile 1 arasında değer alır.', l: 'Ham sayılarda Gini, illerin nüfus büyüklüğündeki farkı da yansıtır; mümkünse kişi başı göstergeleri tercih edin.' },
    'a-top-card': { k: 'Yoğunlaşma', s: 'Toplamın ne kadarı en büyük illerde?', y: 'Yoğunlaşma oranı (ilk 5 ve ilk 10 il)', m: 'META', o: 'Çizgiler, en büyük 5 ve 10 ilin Türkiye toplamındaki payını yıllara göre gösterir. Payın artması toplamın daha az ilde toplandığını gösterir.', l: 'Yalnızca toplanabilir göstergelerde gösterilir; il nüfuslarındaki değişim de payı etkiler.' },
    'a-ilce-card': { k: 'İlçeler arası fark', s: 'İl içinde ilçeler arasındaki fark ne kadar?', y: 'İlçe değişim katsayısı ve en büyük ilçenin payı', m: 'META', o: 'Tablo, ilçe verisi olan illerde ilçeler arasındaki dağınıklığı ve en büyük ilçenin il toplamındaki payını gösterir.', l: 'Yalnızca ilçe verisi bulunan göstergelerde hesaplanır; ilçe sayısı az olan illerde ölçüler daha oynaktır.' },
    'x-proj-card': { k: 'Ulaşma süresi', y: 'Doğrusal eğilim projeksiyonu', o: 'Tablo, Türkiye değerine henüz ulaşmamış illerin son yıllardaki değişim hızı sürerse bu değere kaç yılda ulaşacağını gösterir. Aradaki farkın açıldığı ya da sabit kaldığı illerde süre hesaplanmaz.', l: 'Bir öngörü değil, mevcut hızın sürmesi varsayımıdır; hızdaki küçük değişiklikler süreyi belirgin biçimde değiştirebilir.' },
    'x-anim-card': { k: 'Yıllar içinde harita', s: 'Harita yıllar içinde nasıl değişti?', y: 'Yıllara göre harita (sabit renk dilimleri)', o: 'Kaydırıcıyla yıl seçin ya da Oynat’a basın. Renk dilimleri bütün yıllar için aynı tutulur; bu nedenle renk değişimi değer değişimini gösterir.', l: 'Parasal göstergelerde değerler nominaldir; zamanla koyulaşma fiyat artışını da yansıtır.' },
    'x-bi-card': { k: 'İki gösterge', s: 'İki gösterge haritada nerede birlikte yüksek ya da düşük?', y: 'İki değişkenli harita (3×3 dilim)', o: 'Her gösterge illerin üçte birlik dilimlerine ayrılır; renk iki dilimin birleşimidir. Lejanttaki kare, iki göstergenin birlikte hangi dilimde olduğunu gösterir.', l: 'Dilimler illerin sıralamasına göre belirlenir; iki göstergenin birlikte yüksek olması aralarında neden-sonuç ilişkisi olduğunu göstermez.' },
    'x-lisa-card': { k: 'Sıcak ve soğuk noktalar', s: 'Benzer değerli iller yan yana mı toplanıyor?', y: 'Moran’s I ve yerel kümeler (LISA)', o: 'Renkli iller, değeri komşularıyla birlikte yüksek ya da düşük olan, istatistiksel olarak anlamlı kümeleri gösterir; gri iller anlamlı bir kümeye girmez. Sağdaki grafikte her nokta bir ildir: ilin değeri ve komşularının ortalaması.', l: 'Komşuluk yalnızca ortak sınıra dayanır. Ham sayılarda kümelenme il büyüklüğünü de yansıtır.' },
    'x-bump-card': { k: 'Sıralama değişimi', y: 'Sıralama çizelgesi', o: 'Her çizgi bir ilin yıllara göre sırasını gösterir. Bir il seçerek çizgisini vurgulayabilirsiniz.', l: 'Sıra, değerler arasındaki farkın büyüklüğünü göstermez; birbirine çok yakın değerler arasında sıra kolayca değişebilir.' },
    'x-slope-card': { k: 'İlk ve son yıl', s: 'İller ilk yıldan son yıla nasıl değişti?', y: 'Eğim grafiği', o: 'Sol uç ilk yılı, sağ uç son yılı gösterir; çizginin eğimi değişimin yönünü ve büyüklüğünü verir.', l: 'Yalnızca iki yıl karşılaştırılır; aradaki yıllardaki dalgalanmalar görünmez.' },
    'a-rank-card': { k: 'Sırası değişenler', s: 'Sıralamada en çok hangi iller yer değiştirdi?', y: 'İki yıl arasındaki sıra farkı', o: 'Listeler, iki yıl arasında sırası en çok yükselen ve düşen illeri gösterir; sıralama yönü kart açıklamasında yazılıdır.', l: 'Sıra, değerler arasındaki farkın büyüklüğünü göstermez; birbirine yakın değerlerde küçük değişimler büyük sıra farkı üretebilir.' },
    'x-sok-card': { k: 'Şok analizi', s: 'Bir olayın öncesinde ve sonrasında ne değişti?', y: 'Olay öncesi ve sonrası karşılaştırması (başlangıç yılı = 100)', o: 'Olaydan etkilenen il grubu ile karşılaştırma grubunun değerleri aynı başlangıç yılına (100) göre izlenir. Olaydan sonra iki çizgi arasındaki açılma, iki grubun farklı seyrettiğini gösterir.', l: 'Aynı dönemde başka gelişmeler de etkili olabilir; ayrışma olayın tek başına etkisi olarak okunmamalıdır.' },
    'x-kor-card': { k: 'Korelasyon', s: 'Bu gösterge hangi göstergelerle birlikte hareket ediyor?', y: 'Pearson korelasyonu', m: 'META', o: 'Liste, seçili göstergeyle iller genelinde birlikte artan ve ters yönde hareket eden göstergeleri verir. Matriste mavi aynı yönlü, turuncu ters yönlü ilişkiyi gösterir; renk koyulaştıkça ilişki güçlenir. Satıra ya da hücreye tıklayınca iki gösterge dağılım grafiğinde açılır.', l: 'Korelasyon nedensellik göstermez; iki göstergenin il büyüklüğü gibi ortak bir etkene bağlı olması da güçlü korelasyon üretebilir.' },
    'x-bekl-card': { k: 'Beklenen ve gerçekleşen', s: 'Hangi illerde değer, koşullara göre beklenenden yüksek ya da düşük?', y: 'Çoklu doğrusal regresyon (artık analizi)', m: 'META', o: 'Haritadaki renkler, ilin gerçek değerinin seçilen açıklayıcı göstergelerle yapılan tahminden ne kadar ayrıştığını (standart hata cinsinden) gösterir. Tablolar en çok ayrışan illeri sıralar.', l: 'Model yalnızca seçilen açıklayıcı göstergeleri içerir; ayrışma modelde yer almayan etkenlerden kaynaklanabilir.' },
    'x-lq-card': { k: 'Uzmanlaşma', s: 'Bir il hangi alanlarda uzmanlaşmış, değişim nereden geliyor?', y: 'Konum katsayısı ve değişim-pay ayrıştırması', o: 'Sol grafik, seçili ilde her kalemin payının Türkiye’deki payına oranını gösterir; 1,25’in üstü belirgin uzmanlaşma sayılır. Sağ grafik ilin toplam değişimini Türkiye geneli büyüme, kalem yapısı ve ile özgü bileşenlere ayırır.', l: 'Yalnızca bir bütünün parçalarından oluşan gösterge gruplarında hesaplanır; ayrıştırma bir hesap özdeşliğidir, nedensellik göstermez.' },
    'x-endeks-card': { k: 'Bileşik endeks', y: 'Ağırlıklı bileşik endeks (en düşük–en yüksek ya da z-skor ölçekleme)', o: 'Haritada koyu renk yüksek endeks değerini gösterir. Gösterge ekleyip çıkararak ve ağırlıkları değiştirerek sıralamanın nasıl değiştiğini izleyebilirsiniz.', l: 'Endeks, gösterge ve ağırlık seçimine bağlıdır; farklı seçimler farklı sıralamalar üretebilir. Bu duyarlılık “İleri analizler” bölümündeki kartta ölçülür.' },
    'x-tip-card': { k: 'İl tipolojisi', s: 'Hangi iller benzer profilde gruplanıyor?', y: 'k-ortalamalar kümelemesi', m: 'META', o: 'Her renk bir il grubunu gösterir. Grup sayısını değiştirerek daha ayrıntılı ya da daha genel gruplar elde edebilirsiniz.', l: 'Sonuç grup sayısına ve seçilen göstergelere duyarlıdır; gruplar arasındaki sınır keskin değildir.' },
    'x-ikiz-card': { k: 'İkiz il', s: 'Seçtiğiniz ile en çok hangi iller benziyor?', y: 'Standartlaştırılmış uzaklığa dayalı benzerlik', o: 'Liste, seçili ile göstergelerde en yakın illeri benzerlik yüzdesiyle sıralar; harita aynı benzerliği renkle gösterir.', l: 'Benzerlik yalnızca seçilen göstergelere dayanır; kapsam dışındaki özellikleri (ör. coğrafya, tarih) yansıtmaz.' },
    'x-guv-card': { k: 'Ağırlık duyarlılığı', s: 'Endeks sıralaması ağırlık seçimine ne kadar bağlı?', y: 'Duyarlılık analizi (400 rastgele ağırlık senaryosu)', o: 'Her ağırlık yarısına indirilip bir buçuk katına kadar rastgele değiştirilir. Grafik her ilin mevcut sırasını ve senaryolardaki sıra aralığını gösterir; aralığın dar olması sıranın ağırlık seçiminden az etkilendiğini gösterir.', l: 'Yalnızca ağırlıklar değiştirilir; gösterge seçimi ve ölçekleme yöntemi sabit tutulur.' }
  };
  var BEK = {}, GOZ = null;
  function azHareket() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function ileriKapali(card) { var d = card && card.closest('details.vk-ileri'); return d && !d.open; }
  /* Kart ekrana yaklaşınca (ya da ileri analizler açılınca) hesapla */
  function tembel(id, f, hata) {
    var card = $(id);
    var calis = function () { delete BEK[id]; if (GOZ && card) GOZ.unobserve(card); dene(f, hata); var p = card && card.closest('.vk-apanel'); disaAktarKur(p); atlaKur(p); };
    if (!card) return dene(f, hata);
    if (ileriKapali(card)) { BEK[id] = calis; return; }
    if (!('IntersectionObserver' in window)) return calis();
    var r = card.getBoundingClientRect();
    if (r.top < innerHeight + 500 && r.bottom > -500) return calis();
    if (!GOZ) GOZ = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var f2 = BEK[e.target.id]; if (f2) f2(); } }); }, { rootMargin: '500px 0px' });
    BEK[id] = calis; GOZ.observe(card);
  }
  function tembelTemizle(pan) {
    Object.keys(BEK).forEach(function (id) { var c = $(id); if (!c || !pan || pan.contains(c)) { delete BEK[id]; if (GOZ && c) GOZ.unobserve(c); } });
  }
  function git(t, id) {
    if (t && t !== ST.at && I.analizSekme) I.analizSekme(t);
    var card = $(id); if (!card) return;
    var d = card.closest('details.vk-ileri'); if (d && !d.open) d.open = true;
    var ust = function () { var br = document.querySelector('.bar'), at = document.querySelector('.vk-atabs'), h = br ? br.offsetHeight : 0; if (at && getComputedStyle(at).position === 'sticky') h += at.offsetHeight + 8; return h + 12; };
    var kay = function (yum) { scrollTo({ top: Math.max(0, card.getBoundingClientRect().top + scrollY - ust()), behavior: yum && !azHareket() ? 'smooth' : 'auto' }); };
    requestAnimationFrame(function () { kay(true); });
    // geç çizilen kartlar yerleşimi kaydırabilir: bir kez düzelt
    setTimeout(function () { var r = card.getBoundingClientRect(); if (Math.abs(r.top - ust()) > 40 && innerHeight + scrollY < document.documentElement.scrollHeight - 4) kay(false); if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1'); card.focus({ preventScroll: true }); }, 700);
  }
  function duzenKur() {
    if (X._duzen) return; X._duzen = true;
    Object.keys(KART).forEach(function (id) {
      var K = KART[id], card = $(id); if (!card) return;
      var h = card.querySelector('h2, h3'); if (!h) return;
      if (K.s) h.textContent = K.s;
      var ust = h.closest('.vk-card__head') || h;
      var yp = document.createElement('p'); yp.className = 'vk-yontem'; yp.textContent = 'Yöntem: ' + K.y;
      ust.parentNode.insertBefore(yp, ust.nextSibling);
      var meta = card.querySelector('p.vk-meta'), m = K.m;
      if (m === 'META') { m = meta ? meta.textContent.trim() : ''; if (meta) { meta.hidden = true; meta.classList.add('vk-meta--tasindi'); } }
      var det = document.createElement('details'); det.className = 'vk-nasil';
      det.innerHTML = '<summary>Nasıl okunur?</summary><dl><dt>Okuma</dt><dd>' + esc(K.o) + '</dd>' + (m ? '<dt>Yöntem</dt><dd>' + esc(m) + '</dd>' : '') + '<dt>Sınırlama</dt><dd>' + esc(K.l) + '</dd></dl>';
      var once = meta && !meta.hidden ? meta : yp;
      once.parentNode.insertBefore(det, once.nextSibling);
      det.addEventListener('toggle', function () { if (det.open) I.olay && I.olay('nasil', id); });
    });
    document.querySelectorAll('#vk-analiz details.vk-ileri').forEach(function (d) {
      d.addEventListener('toggle', function () {
        if (!d.open) return;
        d.querySelectorAll('.vk-card').forEach(function (c) { var f = BEK[c.id]; if (f) f(); });
        if (I.olay) I.olay('ileri', X.t);
      });
    });
    $('vk-analiz').addEventListener('click', function (e) {
      var b = e.target.closest('[data-git]'); if (!b) return;
      e.preventDefault(); var p = b.dataset.git.split('|'); git(p[0], p[1]);
    });
  }
  function atlaKur(pan) {
    if (!pan) return;
    var kartlar = [].filter.call(pan.querySelectorAll('.vk-card[id]'), function (c) { return KART[c.id] && !c.hidden && c.style.display !== 'none'; });
    var imza = kartlar.map(function (c) { return c.id; }).join(',');
    var nav = pan.querySelector(':scope > .vk-atla');
    if (nav && nav._imza === imza) return;
    if (!nav) { nav = document.createElement('nav'); nav.className = 'vk-atla'; nav.setAttribute('aria-label', (SEKME_AD[pan.dataset.at] || 'Bu sekme') + ': analizlere geç'); pan.insertBefore(nav, pan.firstChild); }
    nav._imza = imza;
    nav.innerHTML = '<span class="vk-atla__b">Bu sekmede</span>' + kartlar.map(function (c) {
      var il = !!c.closest('details.vk-ileri');
      return '<button type="button" data-git="|' + c.id + '"' + (il ? ' class="is-ileri" title="İleri analizler bölümünde"' : '') + '>' + esc(KART[c.id].k) + '</button>';
    }).join('');
  }

  function ciz(gs, col, t) {
    if (!ST.map || !ST.ds) return;
    X.g = gs; X.col = col || '#2a78d6'; X.t = t || 'bolge';
    duzenKur(); animDur(); hgorKur();
    var ok = gs.kod + '|' + I.isDark();
    if (X._oz !== ok) { X._oz = ok; dene(ozet, 'x-ozet'); }
    var pan = $('ap-' + X.t);
    tembelTemizle(pan);
    if (X.t === 'bolge') tembel('x-dag-card', dagilim, 'x-dag');
    else if (X.t === 'esit') { tembel('x-lorenz-card', lorenz, 'x-lorenz'); tembel('x-proj-card', projeksiyon, 'x-proj'); }
    else if (X.t === 'mekan') { tembel('x-anim-card', anim, 'x-anim-map'); tembel('x-bi-card', ikiDegisken, 'x-bi-map'); tembel('x-lisa-card', lisa, 'x-lisa-map'); }
    else if (X.t === 'zaman') { tembel('x-bump-card', bump, 'x-bump'); tembel('x-slope-card', egimGrafik, 'x-slope'); tembel('x-sok-card', sok, 'x-sok'); }
    else if (X.t === 'iliski') {
      dene(korelasyon, 'x-kor-liste');
      tembel('x-bekl-card', function () { if (!X._beklDs || X._beklDs !== ST.ds) { X._beklDs = ST.ds; beklKur(); } bekl(); }, 'x-bekl-sonuc');
      tembel('x-lq-card', lq, 'x-lq-sonuc');
    }
    else if (X.t === 'endeks') {
      var ck = I.isDark() + '|' + X.hgor;
      if (X._cokDs !== ST.ds || X._cokK !== ck) { X._cokDs = ST.ds; X._cokK = ck; cok(); }
    }
    disaAktarKur(pan); atlaKur(pan);
    // vk.js'in sonradan doldurduğu ya da gizlediği kartlar (ör. ilçe tablosu) için bir kez daha
    setTimeout(function () { disaAktarKur(pan); atlaKur(pan); }, 1500);
  }
  function cok() {
    secimKur();
    try { endeks(); } catch (e) { $('x-endeks-sonuc').textContent = 'Hesaplanamadı.'; }
    dene(ikiz, 'x-ikiz-map');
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
    });
    // Çoklu test: 81 il ayrı ayrı sınandığında tesadüfen "anlamlı" çıkanları sınırlamak için Benjamini–Hochberg (FDR %5)
    if (X.fdr == null) X.fdr = true;
    var esik = 0.05, ps = idx.filter(function (i) { return pI[i] != null; }).map(function (i) { return pI[i]; }).sort(function (a, b) { return a - b; });
    if (X.fdr) { esik = 0; ps.forEach(function (p, k) { if (p <= (k + 1) / ps.length * 0.05) esik = p; }); }
    idx.forEach(function (i) { if (pI[i] != null && pI[i] <= esik && esik > 0) sinifI[i] = z[i] >= 0 ? (L[i] >= 0 ? 'HH' : 'HL') : (L[i] >= 0 ? 'LH' : 'LL'); });
    var fdrK = $('x-lisa-fdr');
    if (fdrK) { fdrK.checked = X.fdr; fdrK.onchange = function () { X.fdr = this.checked; lisa(); }; }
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
      '<div class="vk-scatter">' + s + '</div>' + lejant([[RENK.HH, AD.HH + ' (' + say.HH.length + ')'], [RENK.LL, AD.LL + ' (' + say.LL.length + ')'], [RENK.HL, AD.HL + ' (' + say.HL.length + ')'], [RENK.LH, AD.LH + ' (' + say.LH.length + ')'], [nsR, 'Anlamlı değil']]);
    $('x-lisa-meta').textContent = v.y + ' yılı, ' + n + ' il. Komşuluk: ortak sınırı olan iller (satır standartlaştırılmış). Yerel kümeler 499 koşullu permütasyonla; ' + (X.fdr ? 'çoklu test düzeltmesi (Benjamini–Hochberg, yanlış keşif oranı %5) uygulanır' + (esik > 0 ? ', eşik p ≤ ' + nf(esik, 3) : ', bu düzeltmeyle anlamlı il kalmadı') + '.' : 'p < 0,05 (düzeltmesiz: 81 il sınandığı için 3–4 il tesadüfen anlamlı çıkabilir).') + (gg.toplanabilir ? ' Not: ham sayılarda kümelenme il büyüklüğünü de yansıtır; mümkünse kişi başı göstergeyi seçin.' : '');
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
    $('x-sok-sonuc').innerHTML = '<h4>' + (Math.abs(fark) < 2 ? 'Belirgin bir ayrışma yok' : fark < 0 ? o.kisa.charAt(0).toUpperCase() + o.kisa.slice(1) + ' diğer illerden daha düşük bir değişim gösterdi' : o.kisa.charAt(0).toUpperCase() + o.kisa.slice(1) + ' diğer illerden daha yüksek bir değişim gösterdi') + '</h4><p>' + b0 + '–' + yy[son] + ' arasında ' + o.kisa + ' ' + pctf(sA[son] - 100) + ', diğer iller ' + pctf(sB[son] - 100) + ' değişti; fark ' + (fark >= 0 ? '+' : '−') + nf(Math.abs(fark), 1) + ' puan (fark-içinde-fark).' +
      (yy[on] < b0 ? ' Olay öncesinde (' + yy[on] + '–' + b0 + ') iki grubun eğilim farkı ' + (onFark >= 0 ? '+' : '−') + nf(Math.abs(onFark), 1) + ' puandı' + (Math.abs(onFark) > Math.abs(fark) / 2 ? '; olay öncesinde de ayrışma olduğundan farkın tamamı olaya bağlanamaz.' : '; olay öncesinde gruplar benzer seyrettiği için fark büyük ölçüde olay sonrasına ait.') : '') + '</p>';
  }

  /* ================================================================ 4. Yetişme projeksiyonu */
  function egim(xs, ys) { var n = xs.length; if (n < 3) return null; var mx = 0, my = 0; for (var i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; } mx /= n; my /= n; var sxy = 0, sxx = 0; for (i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); } return sxx ? sxy / sxx : null; }
  function projeksiyon() {
    var gg = X.g, el = $('x-proj'), ys = VK.years(ST.ds, gg.kod), card = $('x-proj-card');
    var yonlu = gg.yon === 'yuksek_iyi' || gg.yon === 'dusuk_iyi';
    if (!yonlu || ys.length < 4 || gg.toplanabilir) {
      card.hidden = false; el.innerHTML = '';
      $('x-proj-meta').textContent = !yonlu ? 'Bu göstergede olumlu kabul edilen yön tanımlı değil; ulaşma süresi hesaplanmaz.' : gg.toplanabilir ? 'Ham sayılarda Türkiye ortalamasına ulaşma süresi anlamlı değil; kişi başı ya da oran göstergesi seçin.' : 'En az dört yıllık veri gerekir.';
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
    $('x-proj-meta').textContent = son[0] + '–' + yL + ' arasındaki doğrusal eğilim sürerse, Türkiye değerine henüz ulaşmamış ' + rows.length + ' ilin bu değere kaç yılda ulaşacağı. Türkiye yılda ' + (bTR >= 0 ? '+' : '−') + VK.fmt(Math.abs(bTR), gg) + I.unit(gg) + ' değişiyor. ' + yet.length + ' il aradaki farkı kapatıyor, ' + yetmez + ' ilde fark açılıyor ya da sabit. Bu bir öngörü değil, mevcut hızın sürmesi varsayımıdır.';
    var fy = function (r) { if (r.yil == null) return '<span class="vk-neg">Bu eğilimle ulaşmıyor</span>'; if (r.yil > 50) return '50 yıldan fazla'; return '≈ ' + Math.max(yL + 1, Math.ceil(yL + r.yil)) + ' <small>(' + nf(r.yil, r.yil < 10 ? 1 : 0) + ' yıl)</small>'; };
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
        '<button type="button" class="vk-xsec__yon" data-yon="' + k + '" title="Olumlu kabul edilen yönü değiştir">' + (yonOf(s) < 0 ? '↓ düşük değer olumlu' : '↑ yüksek değer olumlu') + '</button>' + '<label class="vk-xsec__w"><span class="sr">Ağırlık</span><input type="range" min="0" max="5" step="1" value="' + s.w + '" data-k="' + k + '"><output>' + s.w + '</output></label><button type="button" class="vk-xsec__sil" data-sil="' + k + '" aria-label="' + esc(x.ad) + ' göstergesini çıkar">×</button></li>';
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
    if (cols.length < 2) { el.innerHTML = '<p class="vk-none">En az iki gösterge seçin (ağırlığı 0 olanlar sayılmaz).</p>'; $('x-endeks-yan').innerHTML = ''; $('x-endeks-sonuc').innerHTML = ''; X.cols = cols; X.skor = null; tipoloji(); tembel('x-guv-card', guvenilirlik, 'x-guv'); if (X.ikizSet !== 'tum') dene(ikiz, 'x-ikiz-map'); return; }
    var top = cols.reduce(function (p, c) { return p + c.w; }, 0), skor = new Array(81).fill(null), kapsam = new Array(81).fill(0);
    for (var i = 0; i < 81; i++) {
      var s = 0, w = 0;
      cols.forEach(function (c) { var v = X.yontem === 'z' ? c.z[i] : c.mm[i]; if (v != null) { s += v * c.w; w += c.w; } });
      kapsam[i] = w / top; if (w / top >= 0.6) skor[i] = s / w;
    }
    X.skor = skor; X.cols = cols;
    var gAd = cols.map(function (c) { return c.g.ad + (c.w !== 1 ? ' ×' + c.w : ''); }).join(', ');
    $('x-endeks-card').dataset.alt = 'Göstergeler: ' + gAd; $('x-tip-card').dataset.alt = 'Göstergeler: ' + gAd; $('x-guv-card').dataset.alt = 'Bileşik endeks: ' + gAd;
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
    tembel('x-guv-card', guvenilirlik, 'x-guv');
    if (X.ikizSet !== 'tum') dene(ikiz, 'x-ikiz-map');
    if (X.t === 'endeks') disaAktarKur($('ap-endeks'));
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
      cols.map(function (cc, j) { return '<tr><td>' + esc(cc.g.ad) + '</td>' + gr.map(function (x) { var v = x.ort[j], t = Math.max(-1, Math.min(1, v / mx)); return '<td class="num" style="background:' + iraksak()(t) + ';color:' + (Math.abs(t) > 0.6 ? '#fff' : 'var(--ink)') + '">' + (v >= 0 ? '+' : '−') + nf(Math.abs(v), 1) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div><p class="vk-meta">Hücreler grubun ortalama z-skorudur (düşük değerin olumlu kabul edildiği göstergeler ters çevrilmiştir): mavi, değerin Türkiye ortalamasından olumlu kabul edilen yönde; turuncu ters yönde ayrıştığını gösterir.</p>';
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
    $('x-bekl-hedef').textContent = hg.ad; $('x-bekl-card').dataset.alt = 'Hedef: ' + hg.ad;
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
    // etiketler yönü değerle anlatır (beklenenden yüksek/düşük); iyi/kötü yargısı kullanılmaz
    var E = hg.yon === 'dusuk_iyi' ? ['Beklenenden düşük', 'Beklenenden yüksek', 'Beklenenin en çok altında kalan 8 il', 'Beklenenin en çok üzerinde kalan 8 il'] : ['Beklenenden yüksek', 'Beklenenden düşük', 'Beklenenin en çok üzerinde kalan 8 il', 'Beklenenin en çok altında kalan 8 il'];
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
    card.dataset.alt = G.ad + ' · ' + ilAd(X.lqIl) + ', ' + y1;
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
        '<p class="vk-meta"><b>İle özgü etkisi en yüksek iller</b> (başlangıç düzeyine oranla): ' + all.slice(0, 5).map(function (x) { return esc(ilAd(x.i)) + ' (%' + nf(x.q.rs / x.q.e0 * 100, 0) + ')'; }).join(', ') + '. <b>En düşük:</b> ' + all.slice(-5).reverse().map(function (x) { return esc(ilAd(x.i)) + ' (%' + nf(x.q.rs / x.q.e0 * 100, 0) + ')'; }).join(', ') + '.</p>';
    } else ss = '<p class="vk-none">Değişim-pay için grubun en az iki ortak yılı gerekir; bu grupta yalnızca ' + y1 + ' var.</p>';
    $('x-ss').innerHTML = ss;
    $('x-lq-meta').textContent = G.ad + ': ' + uy.length + ' kalem, yıllar ' + (y0 < y1 ? y0 + '–' + y1 : y1) + '. Uzmanlaşma katsayısı = kalemin ildeki payı / Türkiye\'deki payı; 1,25 üstü belirgin uzmanlaşma sayılır.';
    var gucl = rows.filter(function (r) { return r.lq >= 1.25; });
    $('x-lq-sonuc').innerHTML = '<h4>' + esc(ilAd(il)) + (gucl.length ? ' şu kalemlerde uzmanlaşmış: ' + gucl.map(function (r) { return esc(r.ad) + ' (' + nf(r.lq, 2) + ')'; }).join(', ') : ' hiçbir kalemde belirgin uzmanlaşmamış') + '</h4><ul>' + enler.map(function (e) { return '<li><b>' + esc(e.ad) + ':</b> ' + e.l.map(function (x) { return ilLink(x.i) + ' ' + nf(x.q, 1); }).join(', ') + '</li>'; }).join('') + '</ul>';
  }


  /* ================================================================ 10. Özet (yönetici özeti) */
  function moran(x, perm) {
    var idx = []; for (var i = 0; i < 81; i++) if (x[i] != null) idx.push(i);
    if (idx.length < 30) return null;
    var os = ortSd(x); if (!os || !os.s) return null;
    var z = new Array(81).fill(null); idx.forEach(function (i) { z[i] = (x[i] - os.m) / os.s; });
    var nb = KOMSU.map(function (l) { return l.filter(function (j) { return z[j] != null; }); });
    var hes = function (zz) { var num = 0; idx.forEach(function (i) { var l = nb[i]; if (!l.length) return; var s = 0; for (var k = 0; k < l.length; k++) s += zz[l[k]]; num += zz[i] * s / l.length; }); return num; };
    var den = 0; idx.forEach(function (i) { den += z[i] * z[i]; });
    var I0 = hes(z) / den, R = rng(77), zv = idx.map(function (i) { return z[i]; }), ge = 0, zz = new Array(81).fill(null);
    for (var p = 0; p < perm; p++) {
      for (var k = zv.length - 1; k > 0; k--) { var r = Math.floor(R() * (k + 1)), t = zv[k]; zv[k] = zv[r]; zv[r] = t; }
      for (var q = 0; q < idx.length; q++) zz[idx[q]] = zv[q];
      if (hes(zz) / den >= I0) ge++;
    }
    return { I: I0, p: (ge + 1) / (perm + 1) };
  }
  function ozet() {
    var gg = X.g, ds = ST.ds, el = $('x-ozet'), y = sonYil(gg.kod, 40);
    if (!y) { el.innerHTML = '<p class="vk-none">Bu gösterge için özet çıkaracak kadar il verisi yok.</p>'; return; }
    var a = VK.values(ds, gg.kod, y), u = I.unit(gg), f = function (v) { return VK.fmt(v, gg) + u; };
    var idx = []; for (var i = 0; i < 81; i++) if (a[i] != null) idx.push(i);
    idx.sort(function (p, q) { return a[q] - a[p]; });
    var mx = idx[0], mn = idx[idx.length - 1], tr = VK.turkiye(ds, gg, y), cumle = [], kart = [], gitL = [], gitE = function (v) { gitL[cumle.length - 1] = v; };
    var kat = a[mn] > 0 ? a[mx] / a[mn] : null;
    cumle.push(y + ' yılında ' + (tr ? 'Türkiye değeri ' + f(tr.v) + '; ' : '') + 'en yüksek değer ' + ilAd(mx) + ' (' + f(a[mx]) + '), en düşük değer ' + ilAd(mn) + ' (' + f(a[mn]) + ')' + (kat && kat >= 1.05 ? '; aradaki fark ' + nf(kat, kat < 10 ? 1 : 0) + ' kat.' : '.'));
    gitE('bolge|x-dag-card');
    if (tr) kart.push(['Türkiye, ' + y, f(tr.v)]);
    if (kat && kat >= 1.05) kart.push(['En yüksek / en düşük il', nf(kat, kat < 10 ? 1 : 0) + ' kat']);
    var sg = VK.sigma(ds, gg.kod).filter(function (x) { return x.n >= 40; });
    if (sg.length >= 2) {
      var c0 = sg[0], c1 = sg[sg.length - 1], rel = (c1.cv - c0.cv) / Math.abs(c0.cv || 1) * 100;
      var yon = Math.abs(rel) < 3 ? 'belirgin biçimde değişmedi' : rel < 0 ? 'daraldı' : 'açıldı';
      var t0 = VK.turkiye(ds, gg, c0.y), t1 = VK.turkiye(ds, gg, c1.y), trD = t0 && t1 && t0.v > 0 && t1.v >= 0 ? (t1.v - t0.v) / t0.v * 100 : null;
      var bt = VK.beta(ds, gg.kod), bs = '';
      if (bt && bt.n >= 30 && Math.abs(bt.r) >= 0.2) bs = bt.b < 0 ? '; başlangıç değeri düşük olan illerde değişim daha hızlı oldu' : '; başlangıç değeri yüksek olan illerde değişim daha hızlı oldu';
      var trMetin = trD == null ? '' : trD >= 200 ? 'Türkiye değeri ' + nf(t1.v / t0.v, t1.v / t0.v < 10 ? 1 : 0) + ' katına çıktı' + (/TL|\$|lira|dolar/i.test(gg.birim || '') ? ' (nominal)' : '') + ', ' : 'Türkiye değeri ' + pctf(trD) + ' değişti, ';
      cumle.push(c0.y + '–' + c1.y + ' arasında ' + trMetin + 'iller arası fark ' + yon + ' (değişim katsayısı %' + nf(c0.cv, 1) + ' → %' + nf(c1.cv, 1) + ')' + bs + '.');
      gitE('esit|a-sigma-card');
      kart.push(['İller arası fark, ' + c0.y + '–' + c1.y, Math.abs(rel) < 3 ? 'Yatay' : rel < 0 ? '↓ Daralıyor' : '↑ Açılıyor']);
    }
    if (!gg.toplanabilir) {
      var mo = moran(a, 199);
      var kb = VK.kategoriler(ds, 'il')[0], gr = VK.kategoriGruplari(kb, idx.slice()).map(function (x) { var s = 0; x.ids.forEach(function (j) { s += a[j]; }); return { ad: x.deger, ort: s / x.ids.length, n: x.ids.length }; }).filter(function (x) { return x.n >= 3; }).sort(function (p, q) { return q.ort - p.ort; });
      if (mo) {
        var anl = mo.p < 0.05 && mo.I > 0, bl = gr.length >= 2 ? ' Ortalaması en yüksek bölge ' + gr[0].ad + ', en düşük ' + gr[gr.length - 1].ad + '.' : '';
        cumle.push((anl ? 'Değerler coğrafi olarak kümeleniyor; komşu iller birbirine benziyor (Moran\'s I = ' + nf(mo.I, 2) + ').' : 'Belirgin bir coğrafi kümelenme yok (Moran\'s I = ' + nf(mo.I, 2) + ').') + bl);
        gitE('mekan|x-lisa-card');
        kart.push(['Coğrafi kümelenme', anl ? 'Var' : 'Belirgin değil']);
      }
    }
    var mv = VK.rankMoves(ds, gg);
    if (mv && mv.list.length > 20) {
      var o = mv.list.slice().sort(function (p, q) { return q.d - p.d; }), up = o[0], dn = o[o.length - 1];
      if (up.d > 0 && dn.d < 0) cumle.push(mv.y0 + '–' + mv.y1 + ' sıralamasında en çok yükselen ' + ilAd(up.i) + ' (' + up.r0 + '. sıradan ' + up.r1 + '. sıraya), sırası en çok düşen ' + ilAd(dn.i) + ' (' + dn.r0 + '. sıradan ' + dn.r1 + '. sıraya).'), gitE('zaman|a-rank-card');
    }
    var kir = VK.kirilmalar(ST.ds, gg.kod); if (kir.length) kart.push(['Seri kırılması', kir.map(function (x) { return x.y0 + '→' + x.y1; }).join(', ')]);
    el.innerHTML = '<div class="vk-ozet__metin"><h2 class="vk-h3">Özet: ' + esc(gg.ad) + '</h2><p>' + cumle.map(function (c, k) { var gt = gitL[k]; return esc(c) + (gt ? ' <a href="#" class="vk-ozet__git" data-git="' + gt + '">Ayrıntı: ' + esc(SEKME_AD[gt.split('|')[0]]) + '</a>' : ''); }).join(' ') + '</p>' + I.kirilmaNotu(gg) + '</div><dl class="vk-ozet__kart">' + kart.map(function (k) { return '<div><dt>' + esc(k[0]) + '</dt><dd>' + esc(k[1]) + '</dd></div>'; }).join('') + '</dl>';
  }

  /* ================================================================ 11. Gruplar içinde il dağılımı */
  function dagilim() {
    var gg = X.g, ds = ST.ds, el = $('x-dag'), y = sonYil(gg.kod, 40);
    var kats = VK.kategoriler(ds, 'il'), kat = kats.filter(function (k) { return k.key === ST.bgrp; })[0] || kats[0];
    if (!y) { el.innerHTML = '<p class="vk-none">Yeterli veri yok.</p>'; $('x-dag-meta').textContent = ''; $('x-dag-sonuc').innerHTML = ''; return; }
    var a = VK.values(ds, gg.kod, y), ids = []; for (var i = 0; i < 81; i++) if (a[i] != null) ids.push(i);
    var pos = ids.every(function (j) { return a[j] > 0; }), lg = pos && I.shouldLog(ids.map(function (j) { return a[j]; }));
    var tx = function (v) { return lg ? Math.log10(v) : v; };
    var qf = function (v, p) { var t = (v.length - 1) * p, lo = Math.floor(t); return v[lo] + (v[Math.ceil(t)] - v[lo]) * (t - lo); };
    var gr = VK.kategoriGruplari(kat, ids).map(function (x) {
      var v = x.ids.map(function (j) { return tx(a[j]); }).sort(function (p, q) { return p - q; });
      return { ad: String(x.deger).replace(/ Bölgesi$/, ''), ids: x.ids, med: qf(v, 0.5), q1: qf(v, 0.25), q3: qf(v, 0.75), n: v.length };
    }).sort(function (p, q) { return q.med - p.med; });
    var vs = ids.map(function (j) { return tx(a[j]); }), x0 = Math.min.apply(null, vs), x1 = Math.max.apply(null, vs), pad = (x1 - x0) * 0.04 || 1; x0 -= pad; x1 += pad;
    var W = 760, L = 150, Rm = 24, rh = 46, top = 16, H = top + gr.length * rh + 30, r = 5;
    var PX = function (t) { return L + (t - x0) / (x1 - x0) * (W - L - Rm); };
    var tk = (lg ? I.logTicks(x0, x1) : I.niceTicks(x0, x1, 6)).filter(function (t) { return t >= x0 && t <= x1; });
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gruplara göre il dağılımı"><g class="vk-grid">' + tk.map(function (t) { return '<line x1="' + PX(t).toFixed(1) + '" x2="' + PX(t).toFixed(1) + '" y1="' + top + '" y2="' + (H - 26) + '"/>'; }).join('') + '</g>';
    s += tk.map(function (t) { return '<text class="vk-tick" x="' + PX(t).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + VK.fmt(lg ? Math.pow(10, t) : t, gg, true) + '</text>'; }).join('');
    var tr = VK.turkiye(ds, gg, y);
    if (tr && !gg.toplanabilir && (!lg || tr.v > 0)) { var tp = PX(tx(tr.v)); s += '<line x1="' + tp.toFixed(1) + '" x2="' + tp.toFixed(1) + '" y1="' + (top - 4) + '" y2="' + (H - 26) + '" stroke="' + cssv('--ink') + '" stroke-dasharray="5 4" opacity=".55"/><text class="vk-tick" x="' + (tp + 4).toFixed(1) + '" y="' + (top + 6) + '">Türkiye</text>'; }
    var aykiri = [], satir = [], etiket = [];
    gr.forEach(function (x, k) {
      var cy = top + k * rh + rh / 2, iqr = x.q3 - x.q1, lo = x.q1 - 1.5 * iqr, hi = x.q3 + 1.5 * iqr;
      s += '<text class="vk-tick" x="' + (L - 10) + '" y="' + (cy + 4) + '" text-anchor="end">' + esc(x.ad) + ' (' + x.n + ')</text>';
      s += '<rect x="' + PX(x.q1).toFixed(1) + '" y="' + (cy - 14) + '" width="' + Math.max(1, PX(x.q3) - PX(x.q1)).toFixed(1) + '" height="28" rx="4" fill="' + X.col + '" opacity=".14"/>';
      s += '<line x1="' + PX(x.med).toFixed(1) + '" x2="' + PX(x.med).toFixed(1) + '" y1="' + (cy - 16) + '" y2="' + (cy + 16) + '" stroke="' + cssv('--ink') + '" stroke-width="2.5"/>';
      var yer = [];
      x.ids.slice().sort(function (p, q) { return a[p] - a[q]; }).forEach(function (j) {
        var px = PX(tx(a[j])), off = 0;
        for (var tr2 = 0; tr2 < 9; tr2++) { off = (tr2 % 2 ? 1 : -1) * Math.ceil(tr2 / 2) * r * 1.15; var bos = yer.every(function (p) { return Math.abs(p[0] - px) >= 2 * r - 0.5 || Math.abs(p[1] - off) >= 2 * r - 0.5; }); if (bos) break; }
        off = Math.max(-15, Math.min(15, off)); yer.push([px, off]);
        var ayk = x.n >= 5 && (tx(a[j]) < lo || tx(a[j]) > hi);
        if (ayk) aykiri.push({ i: j, gr: x.ad, yuk: tx(a[j]) > hi });
        satir.push([ilAd(j), x.ad, a[j], lg ? Math.pow(10, x.med) : x.med, ayk ? (tx(a[j]) > hi ? 'yüksek aykırı' : 'düşük aykırı') : '']);
        s += '<circle cx="' + px.toFixed(1) + '" cy="' + (cy + off).toFixed(1) + '" r="' + r + '" fill="' + (ayk ? X.col : cssv('--ink-2')) + '" fill-opacity="' + (ayk ? 1 : 0.5) + '" stroke="' + cssv('--surface') + '" stroke-width="1" data-i="' + j + '" data-tip="' + esc('<b>' + ilAd(j) + '</b><span>' + x.ad + '</span><br><span>' + VK.fmt(a[j], gg) + esc(u()) + '</span>') + '"/>';
        if (ayk) {
          var tw = ilAd(j).length * 6.4 + 6, yer2 = [cy - 19, cy + 27].filter(function (ty) { return etiket.every(function (e) { return Math.abs(e.y - ty) > 11 || Math.abs(e.x - px) > (e.w + tw) / 2; }); })[0];
          if (yer2 != null) { etiket.push({ x: px, y: yer2, w: tw }); s += '<text class="vk-tick" x="' + px.toFixed(1) + '" y="' + yer2.toFixed(1) + '" text-anchor="middle">' + esc(ilAd(j)) + '</text>'; }
        }
      });
    });
    function u() { return I.unit(gg); }
    el.innerHTML = s + '</svg>';
    el.onclick = function (e) { var c = e.target.closest('[data-i]'); if (c) location.hash = '#/il/' + VK.iller[+c.dataset.i].slug; };
    $('x-dag-meta').textContent = y + ' yılı, gruplama: ' + kat.ad + ' (Bölgeler sekmesindeki seçim). Her nokta bir il; koyu çizgi grubun ortancası, gölgeli alan illerin ortadaki yarısı. Gruplar ortancaya göre sıralıdır.' + (lg ? ' Yatay eksen logaritmiktir.' : '');
    var genis = gr.filter(function (x) { return x.n >= 4; }).map(function (x) { return { x: x, w: lg ? Math.pow(10, x.q3 - x.q1) : x.q3 - x.q1 }; }).sort(function (p, q) { return q.w - p.w; });
    var ad2 = function (l) { return l.map(function (o) { return ilLink(o.i) + ' <small>(' + esc(o.gr) + ')</small>'; }).join(', '); };
    $('x-dag-sonuc').innerHTML = '<h4>' + (genis.length ? 'İller arasında en dağınık grup: ' + esc(genis[0].x.ad) : 'Dağılım') + '</h4><ul>' +
      (genis.length > 1 ? '<li>En toplu grup: <b>' + esc(genis[genis.length - 1].x.ad) + '</b>; illerin değerleri birbirine en yakın.</li>' : '') +
      (aykiri.filter(function (o) { return o.yuk; }).length ? '<li><b>Grubuna göre belirgin yüksek:</b> ' + ad2(aykiri.filter(function (o) { return o.yuk; })) + '</li>' : '') +
      (aykiri.filter(function (o) { return !o.yuk; }).length ? '<li><b>Grubuna göre belirgin düşük:</b> ' + ad2(aykiri.filter(function (o) { return !o.yuk; })) + '</li>' : '') +
      (!aykiri.length ? '<li>Grubundan belirgin biçimde ayrışan il yok (ortadaki yarının 1,5 katı dışı).</li>' : '') + '</ul>';
    $('x-dag-csv').onclick = function () { csv('veri-koprusu-grup-dagilimi-' + gg.kod + '.csv', ['İl', 'Grup (' + kat.ad + ')', gg.ad + ' (' + y + ')', 'Grup ortancası', 'Aykırı'], satir); };
  }

  /* ================================================================ 12. İki değişkenli harita */
  var BIP = [['#e8e8e8', '#e4acac', '#c85a5a'], ['#b0d5df', '#ad9ea5', '#985356'], ['#64acbe', '#627f8c', '#574249']];
  function ikiDegisken() {
    var gx = X.g, el = $('x-bi-map'), sel = $('x-bi-y'), ad = adaylar().filter(function (x) { return x.kod !== gx.kod; }), vx = vek(gx.kod, 60);
    var bos = function (m) { el.innerHTML = '<p class="vk-none">' + m + '</p>'; $('x-bi-yan').innerHTML = ''; $('x-bi-sonuc').innerHTML = ''; $('x-bi-meta').textContent = ''; };
    if (!vx) return bos('Seçili gösterge için en az 60 ilde veri gerekir.');
    X._biDef = X._biDef || {};
    var q = X.biY || (ST.aq && ST.aq.y2);
    if (!q || !g(q) || q === gx.kod) {
      if (!X._biDef[gx.kod]) {
        var best = null;
        ad.forEach(function (x) { if (x.kategori === gx.kategori) return; var v = vek(x.kod, 60); if (!v) return; var p = VK.pearson(vx.v, v.v); if (p && p.n >= 50 && Math.abs(p.r) < 0.98 && (!best || Math.abs(p.r) > Math.abs(best.r))) best = { kod: x.kod, r: p.r }; });
        X._biDef[gx.kod] = best ? best.kod : (ad[0] && ad[0].kod);
      }
      q = X._biDef[gx.kod];
    }
    if (!q) return bos('İkinci gösterge için uygun aday yok.');
    var gruplar = {}, sira = [];
    ad.forEach(function (x) { if (!gruplar[x.kategori]) { gruplar[x.kategori] = []; sira.push(x.kategori); } gruplar[x.kategori].push(x); });
    sel.innerHTML = sira.map(function (k) { return '<optgroup label="' + esc(k) + '">' + gruplar[k].map(function (x) { return '<option value="' + x.kod + '"' + (x.kod === q ? ' selected' : '') + '>' + esc(x.ad) + '</option>'; }).join('') + '</optgroup>'; }).join('');
    sel.onchange = function () { X.biY = this.value; ST.aq = ST.aq || {}; ST.aq.y2 = this.value; I.analizHash(); ikiDegisken(); disaAktarKur($('ap-mekan')); };
    var gy = g(q), oy = ortakYil(gx.kod, q, 50), vy;
    if (oy) { vx = { y: oy, v: VK.values(ST.ds, gx.kod, oy) }; vy = { y: oy, v: VK.values(ST.ds, q, oy) }; } else vy = vek(q, 60);
    if (!vy) return bos('İkinci gösterge için en az 60 ilde veri gerekir.');
    var ids = []; for (var i = 0; i < 81; i++) if (vx.v[i] != null && vy.v[i] != null) ids.push(i);
    if (ids.length < 30) return bos('İki göstergenin ortak verisi olan il sayısı yetersiz (' + ids.length + ').');
    var kes = function (arr) { var v = ids.map(function (j) { return arr[j]; }).sort(function (p, q2) { return p - q2; }), qq = function (p) { var t = (v.length - 1) * p, lo = Math.floor(t); return v[lo] + (v[Math.ceil(t)] - v[lo]) * (t - lo); }; return [qq(1 / 3), qq(2 / 3)]; };
    var bx = kes(vx.v), by = kes(vy.v), sx = new Array(81).fill(null), sy = new Array(81).fill(null);
    ids.forEach(function (j) { sx[j] = vx.v[j] <= bx[0] ? 0 : vx.v[j] <= bx[1] ? 1 : 2; sy[j] = vy.v[j] <= by[0] ? 0 : vy.v[j] <= by[1] ? 1 : 2; });
    var SN = ['düşük', 'orta', 'yüksek'];
    harita(el, function (j) { return sx[j] == null ? null : BIP[sy[j]][sx[j]]; }, function (j) {
      return '<b>' + esc(ilAd(j)) + '</b>' + (sx[j] == null ? '<span>Veri eksik</span>' : '<span>' + esc(gx.ad) + ': ' + VK.fmt(vx.v[j], gx) + esc(I.unit(gx)) + ' (' + SN[sx[j]] + ')</span><br><span>' + esc(gy.ad) + ': ' + VK.fmt(vy.v[j], gy) + esc(I.unit(gy)) + ' (' + SN[sy[j]] + ')</span>');
    });
    var pr = VK.pearson(vx.v, vy.v);
    $('x-bi-card').dataset.alt = '1. ' + gx.ad + ' (' + vx.y + ') · 2. ' + gy.ad + ' (' + vy.y + ')';
    // 3×3 lejant (SVG: dışa aktarılan görsele de girer)
    var c = 34, ox = 34, oy = 6, lg = '<svg viewBox="0 0 160 152" class="vk-bileg" role="img" aria-label="Renk anahtarı">';
    for (var yy = 0; yy < 3; yy++) for (var xx = 0; xx < 3; xx++) lg += '<rect x="' + (ox + xx * c) + '" y="' + (oy + (2 - yy) * c) + '" width="' + (c - 3) + '" height="' + (c - 3) + '" rx="4" fill="' + BIP[yy][xx] + '"/>';
    lg += '<text class="vk-tick" x="' + (ox + 1.5 * c) + '" y="' + (oy + 3 * c + 16) + '" text-anchor="middle">1. gösterge →</text>';
    lg += '<text class="vk-tick" transform="translate(' + (ox - 10) + ',' + (oy + 1.5 * c) + ') rotate(-90)" text-anchor="middle">2. gösterge →</text></svg>';
    var kose = [[2, 2, 'İkisi de yüksek'], [0, 0, 'İkisi de düşük'], [2, 0, '1. yüksek, 2. düşük'], [0, 2, '1. düşük, 2. yüksek']];
    var liste = kose.map(function (k) { var l = ids.filter(function (j) { return sx[j] === k[0] && sy[j] === k[1]; }); return { k: k, l: l }; });
    $('x-bi-yan').innerHTML = '<div class="vk-xstat"><div><b>' + (pr ? (pr.r < 0 ? '−' : '') + nf(Math.abs(pr.r), 2) : '—') + '</b><span>Korelasyon (r)</span></div><div><b>' + ids.length + '</b><span>il</span></div></div>' + lg +
      '<p class="vk-meta vk-bitanim"><b>1.</b> ' + esc(gx.ad) + '<br><b>2.</b> ' + esc(gy.ad) + '</p><ul class="vk-bikose">' + liste.map(function (o) { return '<li><i style="background:' + BIP[o.k[1]][o.k[0]] + '"></i><b>' + o.k[2] + '</b> <small>(' + o.l.length + ' il)</small></li>'; }).join('') + '</ul>';
    $('x-bi-meta').textContent = gx.ad + ' (' + vx.y + ') ve ' + gy.ad + ' (' + vy.y + '). ' + (oy ? 'İki gösterge de aynı yılın (' + oy + ') verisiyle karşılaştırılır. ' : 'Ortak yıl bulunamadığı için her gösterge kendi son yılıyla kullanılır. ') + 'Her gösterge illerin üçte birlik dilimlerine (düşük, orta, yüksek) ayrılır; renk iki dilimin birleşimidir. Açık gri ikisinde de düşük, koyu mor ikisinde de yüksek; kırmızı tonlar 1. göstergenin, mavi tonlar 2. göstergenin öne çıktığı illerdir.';
    var bas = !pr || Math.abs(pr.r) < 0.2 ? 'Belirgin bir ilişki yok' : pr.r > 0 ? 'İki gösterge birlikte artma eğiliminde' : 'İki gösterge ters yönde hareket ediyor';
    var yorum = !pr ? '' : Math.abs(pr.r) < 0.2 ? 'Korelasyon zayıf (r = ' + (pr.r < 0 ? '−' : '') + nf(Math.abs(pr.r), 2) + '); iller dört köşeye dağılıyor.' : pr.r > 0 ? 'Korelasyon ' + nf(pr.r, 2) + '; iller çoğunlukla "ikisi de yüksek" ya da "ikisi de düşük" köşelerinde. Ters köşelerdeki iller genel eğilimden ayrışanlardır.' : 'Korelasyon −' + nf(Math.abs(pr.r), 2) + '; iller çoğunlukla karşıt köşelerde ("1. yüksek, 2. düşük" ya da tersi).';
    $('x-bi-sonuc').innerHTML = '<h4>' + bas + '</h4><p>' + yorum + ' İlişki nedensellik göstermez.</p><ul>' + liste.filter(function (o) { return o.l.length; }).map(function (o) { return '<li><b>' + o.k[2] + ':</b> ' + o.l.map(ilLink).join(', ') + '</li>'; }).join('') + '</ul>';
    $('x-bi-csv').onclick = function () { csv('veri-koprusu-iki-degiskenli-' + gx.kod + '-' + gy.kod + '.csv', ['İl', gx.ad + ' (' + vx.y + ')', gy.ad + ' (' + vy.y + ')', gx.ad + ' dilimi', gy.ad + ' dilimi'], ids.map(function (j) { return [ilAd(j), vx.v[j], vy.v[j], SN[sx[j]], SN[sy[j]]]; })); };
  }
  function kisalt(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* ================================================================ 13. Yıllar içinde harita */
  function animDur() { if (X.animT) { clearInterval(X.animT); X.animT = null; } var b = $('x-anim-oynat'); if (b) b.textContent = 'Oynat'; }
  function anim() {
    var gg = X.g, el = $('x-anim-map'), rg = $('x-anim-yil'), btn = $('x-anim-oynat');
    var ys = VK.years(ST.ds, gg.kod).filter(function (y) { var a = VK.values(ST.ds, gg.kod, y); return a && a.filter(function (v) { return v != null; }).length >= 40; });
    if (ys.length < 2) { el.innerHTML = '<p class="vk-none">Haritayı yıllar içinde izlemek için en az iki yıllık il verisi gerekir.</p>'; $('x-anim-yan').innerHTML = ''; $('x-anim-meta').textContent = ''; rg.disabled = true; btn.disabled = true; $('x-anim-etiket').textContent = ''; return; }
    rg.disabled = false; btn.disabled = false;
    var hep = []; ys.forEach(function (y) { VK.values(ST.ds, gg.kod, y).forEach(function (v) { if (v != null) hep.push(v); }); });
    var br = siniflar(hep), rp = I.ramp(X.col), st = VK.stats(hep), ed = [st.min].concat(br, [st.max]), u = I.unit(gg);
    rg.max = ys.length - 1;
    var k0 = X.animKod === gg.kod && X.animK != null ? Math.min(X.animK, ys.length - 1) : ys.length - 1; X.animKod = gg.kod;
    var bir = function (k) {
      X.animK = k; rg.value = k; var y = ys[k], a = VK.values(ST.ds, gg.kod, y), tr = VK.turkiye(ST.ds, gg, y);
      $('x-anim-etiket').textContent = y;
      harita(el, function (i) { var c = sinif(a[i], br); return c < 0 ? null : rp[c]; }, function (i) { return '<b>' + esc(ilAd(i)) + '</b><span>' + y + ': ' + (a[i] == null ? '—' : VK.fmt(a[i], gg) + esc(u)) + '</span>'; });
      var o = []; for (var i = 0; i < 81; i++) if (a[i] != null) o.push(i);
      o.sort(function (p, q) { return a[q] - a[p]; });
      var li = function (i) { return '<li>' + ilLink(i) + '<b>' + VK.fmt(a[i], gg, true) + '</b></li>'; };
      $('x-anim-yan').innerHTML = lejant(rp.map(function (c, j) { return [c, VK.fmt(ed[j], gg, true) + ' – ' + VK.fmt(ed[j + 1], gg, true)]; })) +
        (tr ? '<div class="vk-xstat"><div><b>' + VK.fmt(tr.v, gg, true) + '</b><span>Türkiye, ' + y + '</span></div><div><b>' + o.length + '</b><span>il</span></div></div>' : '') +
        '<div class="vk-grid2 vk-grid2--ic"><div><h3 class="vk-h4">En yüksek 5</h3><ol class="vk-xlist">' + o.slice(0, 5).map(li).join('') + '</ol></div><div><h3 class="vk-h4">En düşük 5</h3><ol class="vk-xlist">' + o.slice(-5).reverse().map(li).join('') + '</ol></div></div>';
    };
    rg.oninput = function () { animDur(); bir(+this.value); };
    btn.onclick = function () {
      if (X.animT) { animDur(); return; }
      var k = +rg.value >= ys.length - 1 ? 0 : +rg.value; bir(k); this.textContent = 'Durdur';
      I.olay('analiz', 'harita-oynat');
      X.animT = setInterval(function () {
        if ($('ap-zaman').hidden || $('vk-analiz').hidden) { animDur(); return; }
        k++; if (k >= ys.length) { animDur(); return; } bir(k);
      }, 1000);
    };
    bir(k0);
    $('x-anim-meta').textContent = ys[0] + '–' + ys[ys.length - 1] + ', ' + ys.length + ' yıl. Renk dilimleri bütün yıllardaki değerlerden tek seferde belirlenir; böylece renk değişimi gerçek değişimi gösterir. Kaydırıcıyla yıl seçin ya da Oynat\'a basın.' + (/TL|\$|dolar|lira/i.test(gg.birim || '') ? ' Parasal değerler nominaldir; zamanla koyulaşma enflasyonu da yansıtır.' : '') + (gg.toplanabilir ? ' Ham sayılar il büyüklüğünü de yansıtır.' : '');
  }

  /* ================================================================ 14. Sıralama grafiği (yıllar boyunca) */
  function renkYon(yukari) { var dk = I.isDark(); return yukari ? (dk ? '#8fbaf3' : '#1d5fb3') : (dk ? '#f3b27a' : '#c0640f'); }
  function bump() {
    var gg = X.g, el = $('x-bump'), sel = $('x-bump-il');
    var ys = VK.years(ST.ds, gg.kod).filter(function (y) { var a = VK.values(ST.ds, gg.kod, y); return a && a.filter(function (v) { return v != null; }).length >= 60; }).slice(-12);
    if (ys.length < 3) { el.innerHTML = '<p class="vk-none">Sıralama grafiği için en az üç yıllık il verisi gerekir.</p>'; $('x-bump-meta').textContent = ''; sel.disabled = true; return; }
    sel.disabled = false;
    var RK = ys.map(function (y) { return VK.ranks(VK.values(ST.ds, gg.kod, y), gg.yon); }), N = Math.max.apply(null, RK.map(function (r) { return r.n; })), son = ys.length - 1;
    var mv = []; for (var i = 0; i < 81; i++) if (RK[0].r[i] && RK[son].r[i]) mv.push({ i: i, d: RK[0].r[i] - RK[son].r[i] });
    mv.sort(function (p, q) { return q.d - p.d; });
    var up = mv.slice(0, 3).filter(function (x) { return x.d > 0; }), dn = mv.slice(-3).reverse().filter(function (x) { return x.d < 0; });
    if (!sel.options.length) sel.innerHTML = '<option value="">Seçilmedi</option>' + VK.iller.map(function (il, k) { return { k: k, ad: il.ad }; }).sort(function (p, q) { return p.ad.localeCompare(q.ad, 'tr'); }).map(function (x) { return '<option value="' + x.k + '">' + esc(x.ad) + '</option>'; }).join('');
    sel.value = X.bumpIl == null ? '' : String(X.bumpIl);
    sel.onchange = function () { X.bumpIl = this.value === '' ? null : +this.value; bump(); };
    var W = 780, H = 600, m = { l: 34, r: 150, t: 14, b: 28 };
    var PX = function (k) { return m.l + k / son * (W - m.l - m.r); }, PY = function (r) { return m.t + (r - 1) / Math.max(1, N - 1) * (H - m.t - m.b); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Yıllara göre il sıralaması" class="vk-bump"><g class="vk-grid">' + ys.map(function (y, k) { return '<line x1="' + PX(k).toFixed(1) + '" x2="' + PX(k).toFixed(1) + '" y1="' + m.t + '" y2="' + (H - m.b) + '"/>'; }).join('') + '</g>';
    s += ys.map(function (y, k) { return '<text class="vk-tick" x="' + PX(k).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + y + '</text>'; }).join('');
    s += [1, 10, 20, 30, 40, 50, 60, 70, 80].filter(function (r) { return r <= N; }).map(function (r) { return '<text class="vk-tick" x="' + (m.l - 8) + '" y="' + (PY(r) + 4).toFixed(1) + '" text-anchor="end">' + r + '</text>'; }).join('');
    var yol = function (i) { var d = '', ac = false; RK.forEach(function (r, k) { if (r.r[i]) { d += (ac ? 'L' : 'M') + PX(k).toFixed(1) + ',' + PY(r.r[i]).toFixed(1); ac = true; } else ac = false; }); return d; };
    var vurgu = {}; up.forEach(function (x) { vurgu[x.i] = renkYon(true); }); dn.forEach(function (x) { vurgu[x.i] = renkYon(false); });
    if (X.bumpIl != null) vurgu[X.bumpIl] = cssv('--ink');
    for (i = 0; i < 81; i++) if (!vurgu[i]) { var d0 = yol(i); if (d0) s += '<path d="' + d0 + '" fill="none" stroke="' + cssv('--ink-2') + '" stroke-opacity=".22" stroke-width="1.4" data-i="' + i + '" data-tip="' + esc('<b>' + ilAd(i) + '</b><span>' + ys[0] + ': ' + (RK[0].r[i] || '—') + '. → ' + ys[son] + ': ' + (RK[son].r[i] || '—') + '.</span>') + '"/>'; }
    var etik = [];
    Object.keys(vurgu).forEach(function (k) {
      var i2 = +k, d1 = yol(i2); if (!d1) return;
      s += '<path d="' + d1 + '" fill="none" stroke="' + vurgu[k] + '" stroke-width="3" data-i="' + i2 + '" data-tip="' + esc('<b>' + ilAd(i2) + '</b><span>' + ys.map(function (y, j) { return y + ': ' + (RK[j].r[i2] || '—'); }).join(' · ') + '</span>') + '"/>';
      RK.forEach(function (r, j) { if (r.r[i2]) s += '<circle cx="' + PX(j).toFixed(1) + '" cy="' + PY(r.r[i2]).toFixed(1) + '" r="3.5" fill="' + vurgu[k] + '"/>'; });
      var sr = RK[son].r[i2]; if (sr) etik.push({ y: PY(sr), t: ilAd(i2) + ' ' + sr + '.', c: vurgu[k] });
    });
    etik.sort(function (p, q) { return p.y - q.y; });
    for (var e = 1; e < etik.length; e++) if (etik[e].y - etik[e - 1].y < 13) etik[e].y = etik[e - 1].y + 13;
    s += etik.map(function (o) { return '<text x="' + (PX(son) + 8).toFixed(1) + '" y="' + (o.y + 4).toFixed(1) + '" font-size="12" font-weight="600" fill="' + o.c + '">' + esc(o.t) + '</text>'; }).join('');
    el.innerHTML = s + '</svg>';
    el.onclick = function (ev) { var p = ev.target.closest('path[data-i]'); if (!p) return; X.bumpIl = +p.dataset.i === X.bumpIl ? null : +p.dataset.i; bump(); };
    $('x-bump-meta').textContent = ys[0] + '–' + ys[son] + ', her yıl verisi olan iller arasında sıra. ' + (gg.yon === 'dusuk_iyi' ? 'Düşük değer 1. sırada.' : gg.yon === 'yuksek_iyi' ? 'Yüksek değer 1. sırada.' : 'Büyükten küçüğe sıralı.') + ' Mavi: sırası en çok yükselen 3 il, turuncu: sırası en çok düşen 3 il. Bir çizgiye tıklayarak ya da listeden seçerek il vurgulayın.';
  }

  /* ================================================================ 15. İlk ve son yıl: 81 il ortalamasına göre konum */
  function egimGrafik() {
    var gg = X.g, el = $('x-slope');
    var ys = VK.years(ST.ds, gg.kod).filter(function (y) { var a = VK.values(ST.ds, gg.kod, y); return a && a.filter(function (v) { return v != null; }).length >= 60; });
    if (ys.length < 2) { el.innerHTML = '<p class="vk-none">En az iki yıllık il verisi gerekir.</p>'; $('x-slope-meta').textContent = ''; return; }
    var y0 = ys[0], y1 = ys[ys.length - 1], a0 = VK.values(ST.ds, gg.kod, y0), a1 = VK.values(ST.ds, gg.kod, y1), ids = [];
    for (var i = 0; i < 81; i++) if (a0[i] != null && a1[i] != null) ids.push(i);
    var poz = ids.filter(function (j) { return a0[j] > 0 && a1[j] > 0; });
    if (poz.length >= 60) ids = poz;
    if (!ids.every(function (j) { return a0[j] > 0 && a1[j] > 0; })) { el.innerHTML = '<p class="vk-none">Göstergede sıfır ya da negatif değerler olduğu için ortalamaya göre konum hesaplanamıyor; sıralama değişimi için yukarıdaki grafiğe bakın.</p>'; $('x-slope-meta').textContent = ''; return; }
    var ort = function (a) { return ids.reduce(function (s, j) { return s + a[j]; }, 0) / ids.length; }, m0 = ort(a0), m1 = ort(a1);
    var disarida = 0; for (i = 0; i < 81; i++) if (a0[i] != null && a1[i] != null && ids.indexOf(i) < 0) disarida++;
    var x0 = {}, x1 = {}; ids.forEach(function (j) { x0[j] = a0[j] / m0 * 100; x1[j] = a1[j] / m1 * 100; });
    var hep = ids.map(function (j) { return x0[j]; }).concat(ids.map(function (j) { return x1[j]; })), lg = I.shouldLog(hep);
    var t = function (v) { return lg ? Math.log10(v) : v; }, lo = Math.min.apply(null, hep.map(t)), hi = Math.max.apply(null, hep.map(t)), pd = (hi - lo) * 0.04; lo -= pd; hi += pd;
    var W = 420, H = 440, m = { l: 108, r: 108, t: 22, b: 26 }, XL = m.l, XR = W - m.r;
    var PY = function (v) { return m.t + (1 - (t(v) - lo) / (hi - lo)) * (H - m.t - m.b); };
    var ch = ids.map(function (j) { return { j: j, d: Math.log(x1[j] / x0[j]) }; }).sort(function (p, q) { return q.d - p.d; });
    var vurgu = {}; ch.slice(0, 3).forEach(function (o) { vurgu[o.j] = renkYon(true); }); ch.slice(-3).forEach(function (o) { vurgu[o.j] = renkYon(false); });
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="İlk ve son yılda ortalamaya göre konum">';
    s += '<line x1="' + XL + '" x2="' + XL + '" y1="' + m.t + '" y2="' + (H - m.b) + '" stroke="' + cssv('--rule') + '"/><line x1="' + XR + '" x2="' + XR + '" y1="' + m.t + '" y2="' + (H - m.b) + '" stroke="' + cssv('--rule') + '"/>';
    s += '<line x1="' + XL + '" x2="' + XR + '" y1="' + PY(100).toFixed(1) + '" y2="' + PY(100).toFixed(1) + '" stroke="' + cssv('--ink') + '" stroke-dasharray="5 4" opacity=".6"/><text class="vk-tick" x="' + ((XL + XR) / 2) + '" y="' + (PY(100) - 6).toFixed(1) + '" text-anchor="middle">81 il ortalaması = 100</text>';
    s += '<text class="vk-lab" x="' + XL + '" y="' + (H - 6) + '" text-anchor="middle">' + y0 + '</text><text class="vk-lab" x="' + XR + '" y="' + (H - 6) + '" text-anchor="middle">' + y1 + '</text>';
    ids.forEach(function (j) { if (!vurgu[j]) s += '<line x1="' + XL + '" x2="' + XR + '" y1="' + PY(x0[j]).toFixed(1) + '" y2="' + PY(x1[j]).toFixed(1) + '" stroke="' + cssv('--ink-2') + '" stroke-opacity=".25" stroke-width="1.3" data-tip="' + esc('<b>' + ilAd(j) + '</b><span>' + y0 + ': ' + nf(x0[j], 0) + ' → ' + y1 + ': ' + nf(x1[j], 0) + '</span>') + '"/>'; });
    var sol = [], sag = [];
    Object.keys(vurgu).forEach(function (k) { var j = +k; s += '<line x1="' + XL + '" x2="' + XR + '" y1="' + PY(x0[j]).toFixed(1) + '" y2="' + PY(x1[j]).toFixed(1) + '" stroke="' + vurgu[k] + '" stroke-width="2.6" data-tip="' + esc('<b>' + ilAd(j) + '</b><span>' + y0 + ': ' + nf(x0[j], 0) + ' → ' + y1 + ': ' + nf(x1[j], 0) + '</span>') + '"/>'; sol.push({ y: PY(x0[j]), t: ilAd(j) + ' ' + nf(x0[j], 0), c: vurgu[k] }); sag.push({ y: PY(x1[j]), t: nf(x1[j], 0) + ' ' + ilAd(j), c: vurgu[k] }); });
    var yay = function (l) { l.sort(function (p, q) { return p.y - q.y; }); for (var e = 1; e < l.length; e++) if (l[e].y - l[e - 1].y < 13) l[e].y = l[e - 1].y + 13; return l; };
    s += yay(sol).map(function (o) { return '<text x="' + (XL - 6) + '" y="' + (o.y + 4).toFixed(1) + '" text-anchor="end" font-size="11.5" font-weight="600" fill="' + o.c + '">' + esc(o.t) + '</text>'; }).join('');
    s += yay(sag).map(function (o) { return '<text x="' + (XR + 6) + '" y="' + (o.y + 4).toFixed(1) + '" font-size="11.5" font-weight="600" fill="' + o.c + '">' + esc(o.t) + '</text>'; }).join('');
    el.innerHTML = s + '</svg>';
    var sdl = function (o) { var v = ids.map(function (j) { return Math.log(o[j]); }), mu = v.reduce(function (a, b) { return a + b; }, 0) / v.length; return Math.sqrt(v.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / (v.length - 1)); };
    var s0 = sdl(x0), s1 = sdl(x1), rl = (s1 - s0) / s0 * 100;
    $('x-slope-meta').textContent = 'Her çizgi bir il; değerler o yılın 81 il ortalamasına oranlanmıştır (ortalama = 100), böylece genel artış ya da enflasyon karşılaştırmayı bozmaz. Çizgilerin 100\'e doğru toplanması illerin birbirine yaklaştığını gösterir. ' + (Math.abs(rl) < 3 ? 'İllerin ortalama etrafındaki dağınıklığı belirgin biçimde değişmedi.' : 'İllerin ortalama etrafındaki dağınıklığı %' + nf(Math.abs(rl), 0) + (rl < 0 ? ' azaldı: iller yakınlaşıyor.' : ' arttı: iller uzaklaşıyor.')) + (lg ? ' Dikey eksen logaritmik.' : '') + (disarida ? ' Değeri sıfır olan ' + disarida + ' il gösterilmiyor.' : '');
  }

  /* ================================================================ 16. Korelasyon: seçili göstergenin ilişkileri + tema matrisi */
  function korelasyon() {
    var gg = X.g, ad = adaylar(), vx = vek(gg.kod, 50), el = $('x-kor-liste');
    if (vx) {
      var rs = [];
      ad.forEach(function (x) {
        if (x.kod === gg.kod) return;
        var y = ortakYil(gg.kod, x.kod, 40); if (!y) return;
        var p = VK.pearson(VK.values(ST.ds, gg.kod, y), VK.values(ST.ds, x.kod, y));
        if (p && p.n >= 40 && Math.abs(p.r) < 0.97) rs.push({ g: x, r: p.r, n: p.n, y: y });
      });
      // aynı göstergenin farklı kaynaklardaki kopyalarını ayıkla (ör. "İllere Göre …")
      // aynı göstergenin kopyaları ya da doğrusal dönüşümleri (ör. kişi başı GSYH ve TR=100 endeksi) aynı korelasyonu verir: biri yeter
      var kalan = []; rs.sort(function (p, q) { return p.g.ad.length - q.g.ad.length; });
      rs.forEach(function (x) { if (!kalan.some(function (k) { return k.g.kategori === x.g.kategori && Math.abs(k.r - x.r) < 0.005; })) kalan.push(x); }); rs = kalan;
      var poz = rs.filter(function (x) { return x.r > 0; }).sort(function (p, q) { return q.r - p.r; }).slice(0, 8), neg = rs.filter(function (x) { return x.r < 0; }).sort(function (p, q) { return p.r - q.r; }).slice(0, 8);
      var row = function (x) { return '<li><button type="button" data-y="' + x.g.kod + '" title="Dağılım grafiğinde aç"><span class="vk-kor__ad">' + esc(x.g.ad) + '<small>' + esc(x.g.kategori) + ' · ' + x.y + ' · ' + x.n + ' il</small></span><span class="vk-kor__bar"><i style="width:' + (Math.abs(x.r) * 100).toFixed(0) + '%;background:' + renkYon(x.r > 0) + '"></i></span><b>' + (x.r < 0 ? '−' : '+') + nf(Math.abs(x.r), 2) + '</b></button></li>'; };
      el.innerHTML = '<h3 class="vk-h4">' + esc(kisalt(gg.ad, 60)) + ' ile birlikte artanlar</h3><ol class="vk-kor__l">' + (poz.map(row).join('') || '<li class="vk-none">Yok</li>') + '</ol><h3 class="vk-h4">Ters yönde hareket edenler</h3><ol class="vk-kor__l">' + (neg.map(row).join('') || '<li class="vk-none">Yok</li>') + '</ol>';
      el.onclick = function (e) { var b = e.target.closest('button[data-y]'); if (b) location.hash = '#/iliskiler?x=' + encodeURIComponent(gg.kod) + '&y=' + encodeURIComponent(b.dataset.y); };
    } else el.innerHTML = '<p class="vk-none">Seçili gösterge için en az 50 ilde veri gerekir.</p>';
    var sel = $('x-kor-tema'), tm = ST.temalar.filter(function (t) { return t.gs.filter(function (x) { return ad.indexOf(x) >= 0; }).length >= 3; });
    if (!tm.length) { $('a-corr').innerHTML = '<p class="vk-none">Matris için bir temada en az üç oran ya da ortalama göstergesi gerekir.</p>'; return; }
    var cur = X.korTema && tm.some(function (t) { return t.ad === X.korTema; }) ? X.korTema : (ST.temaOf[gg.kod] && tm.indexOf(ST.temaOf[gg.kod]) >= 0 ? ST.temaOf[gg.kod].ad : tm[0].ad);
    X.korTema = cur;
    sel.innerHTML = tm.map(function (t) { return '<option' + (t.ad === cur ? ' selected' : '') + '>' + esc(t.ad) + '</option>'; }).join('');
    sel.onchange = function () { X.korTema = this.value; matrisCiz(); };
    $('x-kor-card').dataset.alt = gg.ad + ' · matris: ' + cur;
    matrisCiz();
  }
  function matrisCiz() {
    var ad = adaylar(), t = ST.temalar.filter(function (x) { return x.ad === X.korTema; })[0];
    var gs = t.gs.filter(function (x) { return ad.indexOf(x) >= 0; }).map(function (x) { var v = vek(x.kod, 60); return { g: x, n: v ? v.v.filter(function (q) { return q != null; }).length : 0 }; }).filter(function (o) { return o.n; }).sort(function (p, q) { return q.n - p.n; }).slice(0, 16).map(function (o) { return o.g; });
    if (gs.length < 3) { $('a-corr').innerHTML = '<p class="vk-none">Bu temada yeterli gösterge yok.</p>'; $('a-corr-legend').innerHTML = ''; return; }
    var M = VK.corrMatrix(ST.ds, gs.map(function (x) { return x.kod; })), colr = iraksak();
    var h = '<table class="vk-heat__t"><thead><tr><th></th>' + gs.map(function (x, j) { return '<th scope="col" title="' + esc(x.ad) + '">' + (j + 1) + '</th>'; }).join('') + '</tr></thead><tbody>';
    gs.forEach(function (a, i) {
      h += '<tr><th scope="row"><span>' + (i + 1) + '</span>' + esc(a.ad) + '</th>';
      gs.forEach(function (b, j) {
        var c = M[a.kod][b.kod];
        if (i === j) { h += '<td class="d"></td>'; return; }
        if (!c) { h += '<td class="na">·</td>'; return; }
        h += '<td style="background:' + colr(c.r) + ';color:' + (Math.abs(c.r) > 0.55 ? '#fff' : 'var(--ink)') + '" data-a="' + a.kod + '" data-b="' + b.kod + '" data-tip="' + esc('<b>' + a.ad + ' ve ' + b.ad + '</b><span>r = ' + (c.r < 0 ? '−' : '') + nf(Math.abs(c.r), 2) + ', ' + c.y + ', ' + c.n + ' il</span>') + '">' + (c.r < 0 ? '−' : '') + VK.NF({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(c.r)) + '</td>';
      });
      h += '</tr>';
    });
    $('a-corr').innerHTML = h + '</tbody></table>';
    $('a-corr').onclick = function (e) { var td = e.target.closest('td[data-a]'); if (td) location.hash = '#/iliskiler?x=' + encodeURIComponent(td.dataset.a) + '&y=' + encodeURIComponent(td.dataset.b); };
    $('a-corr-legend').innerHTML = '<span>−1</span><i style="background:linear-gradient(90deg,' + [-1, -0.5, 0, 0.5, 1].map(colr).join(',') + ')"></i><span>+1</span><small>' + esc(t.ad) + ' temasından en çok ilde verisi olan ' + gs.length + ' gösterge. Turuncu: biri artarken diğeri azalıyor. Mavi: birlikte artıyor.</small>';
  }

  /* ================================================================ 17. Endeks sıralamasının ağırlıklara duyarlılığı */
  function guvenilirlik() {
    var cols = X.cols || [], el = $('x-guv');
    if (cols.length < 2 || !X.skor) { el.innerHTML = '<p class="vk-none">Endekse en az iki gösterge ekleyin.</p>'; $('x-guv-sonuc').innerHTML = ''; $('x-guv-meta').textContent = ''; return; }
    var base = VK.ranks(X.skor, 'yuksek_iyi'), ids = []; for (var i = 0; i < 81; i++) if (base.r[i]) ids.push(i);
    ids.sort(function (p, q) { return base.r[p] - base.r[q]; });
    var DN = 400, R = rng(9090), kay = {}; ids.forEach(function (j) { kay[j] = []; });
    for (var d = 0; d < DN; d++) {
      var w = cols.map(function (c) { return c.w * (0.5 + R()); }), tw = w.reduce(function (a, b) { return a + b; }, 0), sk = new Array(81).fill(null);
      ids.forEach(function (j) { var s = 0, ww = 0; cols.forEach(function (c, k) { var v = X.yontem === 'z' ? c.z[j] : c.mm[j]; if (v != null) { s += v * w[k]; ww += w[k]; } }); if (ww / tw >= 0.6) sk[j] = s / ww; });
      var rk = VK.ranks(sk, 'yuksek_iyi'); ids.forEach(function (j) { if (rk.r[j]) kay[j].push(rk.r[j]); });
    }
    var qf = function (a, p) { var t = (a.length - 1) * p, lo = Math.floor(t); return a[lo] + (a[Math.ceil(t)] - a[lo]) * (t - lo); };
    var rows = ids.map(function (j) { var a = kay[j].slice().sort(function (p, q) { return p - q; }); return { i: j, r: base.r[j], lo: Math.round(qf(a, 0.05)), hi: Math.round(qf(a, 0.95)), med: Math.round(qf(a, 0.5)) }; });
    var n = ids.length, W = 780, H = 320, m = { l: 40, r: 12, t: 12, b: 34 };
    var PX = function (k) { return m.l + (k + 0.5) / n * (W - m.l - m.r); }, PY = function (r) { return m.t + (r - 1) / Math.max(1, n - 1) * (H - m.t - m.b); }, bw = (W - m.l - m.r) / n;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sıra aralıkları"><g class="vk-grid">' + [1, 10, 20, 30, 40, 50, 60, 70, 80].filter(function (r) { return r <= n; }).map(function (r) { return '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + PY(r).toFixed(1) + '" y2="' + PY(r).toFixed(1) + '"/>'; }).join('') + '</g>';
    s += [1, 10, 20, 30, 40, 50, 60, 70, 80].filter(function (r) { return r <= n; }).map(function (r) { return '<text class="vk-tick" x="' + (m.l - 6) + '" y="' + (PY(r) + 4).toFixed(1) + '" text-anchor="end">' + r + '</text>'; }).join('');
    s += '<text class="vk-tick" x="' + (W - m.r) + '" y="' + (H - 8) + '" text-anchor="end">İller, mevcut endeks sırasına göre (soldan sağa) →</text>';
    rows.forEach(function (o, k) {
      var x = PX(k);
      s += '<g data-tip="' + esc('<b>' + ilAd(o.i) + '</b><span>Mevcut sıra: ' + o.r + '.</span><br><span>Ağırlıklar değişince: ' + o.lo + '.–' + o.hi + '. (%90)</span>') + '"><rect x="' + (x - bw / 2).toFixed(1) + '" y="' + m.t + '" width="' + bw.toFixed(1) + '" height="' + (H - m.t - m.b) + '" fill="transparent"/>';
      s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + PY(o.lo).toFixed(1) + '" y2="' + PY(Math.max(o.hi, o.lo + 0.3)).toFixed(1) + '" stroke="' + X.col + '" stroke-opacity=".55" stroke-width="' + Math.max(2, bw * 0.55).toFixed(1) + '" stroke-linecap="round"/>';
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + PY(o.r).toFixed(1) + '" r="2.6" fill="' + cssv('--ink') + '"/></g>';
    });
    el.innerHTML = s + '</svg>';
    var ust = rows.filter(function (o) { return o.r <= 10; }), sabit = ust.filter(function (o) { return o.hi <= 10; }).length;
    var gen = rows.reduce(function (a, o) { return a + (o.hi - o.lo); }, 0) / rows.length, oyn = rows.slice().sort(function (p, q) { return (q.hi - q.lo) - (p.hi - p.lo); }).slice(0, 5);
    var karar = gen < 6 ? 'Sıralama ağırlık seçimine karşı sağlam' : gen < 14 ? 'Sıralama ağırlık seçimine orta düzeyde duyarlı' : 'Sıralama ağırlık seçimine belirgin biçimde duyarlı';
    $('x-guv-meta').textContent = 'Her sütun bir il. Nokta mevcut ağırlıklarla sıra; çubuk, her göstergenin ağırlığı rastgele %50 artırılıp azaltıldığında (' + DN + ' deneme) sıranın %90 olasılıkla düştüğü aralık. Kısa çubuk, ilin sırasının ağırlık seçimine bağlı olmadığını gösterir.';
    $('x-guv-sonuc').innerHTML = '<h4>' + karar + '</h4><p>İller ortalama ' + nf(gen, 1) + ' basamaklık bir aralıkta oynuyor. İlk 10\'daki illerin ' + VK.ek3(sabit) + ' denemelerin en az %95\'inde ilk 10\'da kalıyor. Sırası ağırlıklara en duyarlı iller: ' + oyn.map(function (o) { return ilLink(o.i) + ' <small>(' + o.lo + '.–' + o.hi + '.)</small>'; }).join(', ') + '.</p>';
    $('x-guv-csv').onclick = function () { csv('veri-koprusu-endeks-guvenilirlik.csv', ['İl', 'Mevcut sıra', 'Ortanca sıra', 'Alt sınır (%5)', 'Üst sınır (%95)'], rows.map(function (o) { return [ilAd(o.i), o.r, o.med, o.lo, o.hi]; })); };
  }

  /* ================================================================ 18. İkiz il */
  function ikizBoyut(set) {
    if (set === 'endeks') return (X.cols || []).map(function (c) { return { g: c.g, kat: c.g.kategori, a: c.a, z: c.z.map(function (v) { return v == null ? null : Math.max(-3.5, Math.min(3.5, v)); }) }; });
    if (X._ikizTum && X._ikizDs === ST.ds) return X._ikizTum;
    var out = adaylar().map(function (x) { var v = vek(x.kod, 70), os = ortSd(v.v); return { g: x, kat: x.kategori, a: v.v, z: v.v.map(function (q) { return q == null ? null : Math.max(-3.5, Math.min(3.5, (q - os.m) / (os.s || 1))); }) }; });
    X._ikizTum = out; X._ikizDs = ST.ds; return out;
  }
  function ikiz() {
    var el = $('x-ikiz-map'), sel = $('x-ikiz-il'), ssel = $('x-ikiz-set');
    X.ikizSet = X.ikizSet || 'endeks';
    if (X.ikizIl == null) X.ikizIl = ST.il != null ? ST.il : 5;
    if (!sel.options.length) sel.innerHTML = VK.iller.map(function (il, k) { return { k: k, ad: il.ad }; }).sort(function (p, q) { return p.ad.localeCompare(q.ad, 'tr'); }).map(function (x) { return '<option value="' + x.k + '">' + esc(x.ad) + '</option>'; }).join('');
    sel.value = String(X.ikizIl); ssel.value = X.ikizSet;
    sel.onchange = function () { X.ikizIl = +this.value; ikiz(); };
    ssel.onchange = function () { X.ikizSet = this.value; ikiz(); };
    var D = ikizBoyut(X.ikizSet), dengeli = X.ikizSet === 'tum', o = X.ikizIl;
    $('x-ikiz-card').dataset.alt = 'Seçili il: ' + ilAd(o) + ' · ' + (dengeli ? 'bütün temalar' : 'endeks göstergeleri');
    if (D.length < 2) { el.innerHTML = '<p class="vk-none">Endekse en az iki gösterge ekleyin ya da "Bütün temalar"ı seçin.</p>'; $('x-ikiz-yan').innerHTML = ''; $('x-ikiz-sonuc').innerHTML = ''; return; }
    var katlar = []; D.forEach(function (d) { if (katlar.indexOf(d.kat) < 0) katlar.push(d.kat); });
    var uzak = function (i, j) {
      if (!dengeli) { var s = 0, n = 0; D.forEach(function (d) { if (d.z[i] != null && d.z[j] != null) { var t = d.z[i] - d.z[j]; s += t * t; n++; } }); return n / D.length >= 0.6 ? Math.sqrt(s / n) : null; }
      var top = 0, nk = 0;
      katlar.forEach(function (k) { var s = 0, n = 0; D.forEach(function (d) { if (d.kat === k && d.z[i] != null && d.z[j] != null) { var t = d.z[i] - d.z[j]; s += t * t; n++; } }); if (n) { top += s / n; nk++; } });
      return nk / katlar.length >= 0.5 ? Math.sqrt(top / nk) : null;
    };
    var dist = new Array(81).fill(null); for (var i = 0; i < 81; i++) if (i !== o) dist[i] = uzak(o, i);
    var gecerli = []; for (i = 0; i < 81; i++) if (dist[i] != null) gecerli.push(i);
    if (gecerli.length < 5) { el.innerHTML = '<p class="vk-none">' + esc(ilAd(o)) + ' için yeterli veri yok.</p>'; $('x-ikiz-yan').innerHTML = ''; $('x-ikiz-sonuc').innerHTML = ''; return; }
    gecerli.sort(function (p, q) { return dist[p] - dist[q]; });
    var dmax = dist[gecerli[gecerli.length - 1]], ben = function (j) { return Math.max(0, 100 * (1 - dist[j] / dmax)); };
    var rp = I.ramp(X.col), br = siniflar(gecerli.map(function (j) { return dist[j]; })), ink = cssv('--ink');
    harita(el, function (j) { if (j === o) return ink; if (dist[j] == null) return null; var c = sinif(dist[j], br); return rp[4 - c]; }, function (j) {
      return '<b>' + esc(ilAd(j)) + '</b>' + (j === o ? '<span>Seçili il</span>' : dist[j] == null ? '<span>Yeterli veri yok</span>' : '<span>Benzerlik: %' + nf(ben(j), 0) + ' · ' + (gecerli.indexOf(j) + 1) + '. en benzer</span>');
    });
    var fark = function (j) {
      if (!dengeli) { var l = D.filter(function (d) { return d.z[o] != null && d.z[j] != null; }).map(function (d) { return { ad: d.g.ad, f: Math.abs(d.z[o] - d.z[j]), d: d }; }).sort(function (p, q) { return p.f - q.f; }); return { yakin: l.slice(0, 2), uzak: l.slice(-2).reverse() }; }
      var kl = katlar.map(function (k) { var s = 0, n = 0; D.forEach(function (d) { if (d.kat === k && d.z[o] != null && d.z[j] != null) { s += Math.abs(d.z[o] - d.z[j]); n++; } }); return n ? { ad: k, f: s / n } : null; }).filter(Boolean).sort(function (p, q) { return p.f - q.f; });
      return { yakin: kl.slice(0, 2), uzak: kl.slice(-2).reverse() };
    };
    var ilk = gecerli.slice(0, 6);
    $('x-ikiz-yan').innerHTML = lejant([[ink, ilAd(o) + ' (seçili)'], [rp[4], 'En benzer beşte bir'], [rp[0], 'En az benzer beşte bir']]) +
      '<ol class="vk-xlist vk-ikiz">' + ilk.map(function (j, k) { var f = fark(j); return '<li><span class="vk-xlist__n">' + (k + 1) + '</span><span>' + ilLink(j) + '<small>Yakın: ' + f.yakin.map(function (x) { return esc(kisalt(x.ad, 34)); }).join(', ') + '<br>Farklı: ' + f.uzak.map(function (x) { return esc(kisalt(x.ad, 34)); }).join(', ') + '</small></span><b>%' + nf(ben(j), 0) + '</b></li>'; }).join('') + '</ol>';
    var en = gecerli[0], sn = gecerli[gecerli.length - 1];
    $('x-ikiz-meta').textContent = (dengeli ? 'Bütün temalardaki ' + D.length + ' oran ve ortalama göstergesi; her tema eşit ağırlıklı (çok göstergeli temalar sonucu domine etmez).' : 'Endeks kartındaki ' + D.length + ' gösterge, ağırlıksız.') + ' Benzerlik, standartlaştırılmış değerler arasındaki uzaklıktan hesaplanır: %100 aynı profil, %0 bu ile en uzak il.';
    $('x-ikiz-sonuc').innerHTML = '<h4>Seçili il ' + esc(ilAd(o)) + '; en çok benzeyen il ' + esc(ilAd(en)) + ' (%' + nf(ben(en), 0) + ')</h4><p>En az benzeyen il: ' + ilLink(sn) + '. Benzerlik seçilen göstergelere bağlıdır; farklı bir gösterge setiyle ikiz değişebilir.</p>';
    $('x-ikiz-csv').onclick = function () { csv('veri-koprusu-ikiz-' + VK.iller[o].slug + '.csv', ['Sıra', 'İl', 'Benzerlik (%)', 'Uzaklık (z)'], gecerli.map(function (j, k) { return [k + 1, ilAd(j), +ben(j).toFixed(1), +dist[j].toFixed(4)]; })); };
  }

  /* ================================================================ 19. Grafik dışa aktarma (PNG/SVG, imzalı) */
  var STIL = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-opacity', 'stroke-linecap', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'letter-spacing'];
  function disaAktarKur(pan) {
    pan = pan || $('ap-' + X.t); if (!pan) return;
    pan.querySelectorAll('.vk-card').forEach(function (card) {
      if (card._dis || card.hidden || !card.querySelector('svg:not(.vk-bileg)')) return;
      card._dis = true;
      var b = document.createElement('span'); b.className = 'vk-dis';
      b.innerHTML = '<button type="button" class="btn btn--sm" data-dis="png" title="Grafiği PNG olarak indir">PNG</button><button type="button" class="btn btn--sm" data-dis="svg" title="Grafiği SVG olarak indir">SVG</button>';
      var head = card.querySelector('.vk-card__head');
      if (!head) { var h = card.querySelector('h2,h3'); if (!h) return; head = document.createElement('div'); head.className = 'vk-card__head'; h.parentNode.insertBefore(head, h); head.appendChild(h); }
      // başlık dışındaki kontroller ve indirme düğmeleri sağda tek grupta
      var arac = document.createElement('span'); arac.className = 'vk-card__arac';
      [].slice.call(head.children).forEach(function (ch) { if (!/^H[23]$/.test(ch.tagName)) arac.appendChild(ch); });
      arac.appendChild(b); head.appendChild(arac);
      b.onclick = function (e) { var t = e.target.closest('[data-dis]'); if (t) disaAktar(card, t.dataset.dis); };
    });
  }
  function satirla(svg) {
    var r = svg.getBoundingClientRect(); if (r.width < 60 || r.height < 40) return null;
    var c = svg.cloneNode(true), src = svg.querySelectorAll('*'), dst = c.querySelectorAll('*');
    for (var k = 0; k < src.length; k++) {
      var cs = getComputedStyle(src[k]), st = '';
      STIL.forEach(function (p) { var v = cs.getPropertyValue(p); if (v && v !== 'normal' && v !== 'none' || p === 'fill' || p === 'stroke') st += p + ':' + v + ';'; });
      dst[k].setAttribute('style', st); dst[k].removeAttribute('data-tip'); dst[k].removeAttribute('class');
    }
    return { el: c, w: r.width, h: r.height, vb: svg.getAttribute('viewBox') || ('0 0 ' + r.width + ' ' + r.height) };
  }
  function xmlEsc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function disaAktar(card, tur) {
    var parca = [].map.call(card.querySelectorAll('svg'), satirla).filter(Boolean);
    if (!parca.length) return;
    var IM = I.IMZA || { site: 'Veri Köprüsü – msabridogruyol.com/veri-koprusu', sahip: 'Mustafa Sabri Doğruyol' }, yil = new Date().getFullYear();
    var ink = cssv('--ink') || '#111', ink2 = cssv('--ink-2') || '#555', bg = cssv('--surface') || '#fff', rule = cssv('--rule') || '#ddd';
    var font = 'font-family="Public Sans, Segoe UI, Helvetica, Arial, sans-serif"';
    var pad = 28, Wt = Math.max(640, Math.ceil(Math.max.apply(null, parca.map(function (p) { return p.w; }))) + pad * 2);
    var h = card.querySelector('.vk-card__head h2, .vk-card__head h3, h2, h3'), bas = h ? h.textContent.trim() : 'Veri Köprüsü';
    var alt = card.dataset.alt != null ? card.dataset.alt : (card.closest('#ap-endeks, #ap-iliski') ? '' : (X.g ? X.g.ad : ''));
    var y = pad, govde = '';
    govde += '<text x="' + pad + '" y="' + (y + 18) + '" ' + font + ' font-size="19" font-weight="700" fill="' + ink + '">' + xmlEsc(bas) + '</text>'; y += 30;
    if (alt.length > 140) alt = alt.slice(0, 139) + '…';
    if (alt) { govde += '<text x="' + pad + '" y="' + (y + 12) + '" ' + font + ' font-size="13" fill="' + ink2 + '">' + xmlEsc(alt) + '</text>'; y += 26; }
    parca.forEach(function (p) { govde += '<svg x="' + pad + '" y="' + y + '" width="' + p.w.toFixed(0) + '" height="' + p.h.toFixed(0) + '" viewBox="' + p.vb + '">' + p.el.innerHTML + '</svg>'; y += p.h + 14; });
    // HTML lejantları
    var lj = [].map.call(card.querySelectorAll('.vk-keys > span, .vk-xleg > span'), function (sp) { var i = sp.querySelector('i'); return { c: i ? getComputedStyle(i).backgroundColor : null, t: sp.textContent.trim() }; }).filter(function (o) { return o.t; });
    if (lj.length) {
      var lx = pad, ly = y + 4;
      lj.forEach(function (o) { var w = 18 + o.t.length * 6.6 + 16; if (lx + w > Wt - pad) { lx = pad; ly += 20; } if (o.c && o.c !== 'rgba(0, 0, 0, 0)') govde += '<rect x="' + lx + '" y="' + (ly - 9) + '" width="11" height="11" rx="2" fill="' + o.c + '"/>'; govde += '<text x="' + (lx + 16) + '" y="' + ly + '" ' + font + ' font-size="11.5" fill="' + ink2 + '">' + xmlEsc(o.t) + '</text>'; lx += w; });
      y = ly + 16;
    }
    y += 8;
    govde += '<line x1="' + pad + '" x2="' + (Wt - pad) + '" y1="' + y + '" y2="' + y + '" stroke="' + rule + '"/>';
    govde += '<text x="' + pad + '" y="' + (y + 20) + '" ' + font + ' font-size="12.5" font-weight="700" fill="' + ink + '">' + xmlEsc(IM.site) + '</text>';
    govde += '<text x="' + (Wt - pad) + '" y="' + (y + 20) + '" ' + font + ' font-size="12.5" font-weight="600" fill="' + ink + '" text-anchor="end">© ' + yil + ' ' + xmlEsc(IM.sahip) + '</text>';
    govde += '<text x="' + pad + '" y="' + (y + 38) + '" ' + font + ' font-size="11" fill="' + ink2 + '">Ham veriler ilgili kamu kurumlarına aittir; hesaplama ve görselleştirme: Veri Köprüsü. İzinsiz çoğaltılamaz.</text>';
    var H = Math.ceil(y + 52);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + Wt + '" height="' + H + '" viewBox="0 0 ' + Wt + ' ' + H + '"><title>' + xmlEsc(bas + (alt ? ' – ' + alt : '')) + '</title><desc>© ' + yil + ' ' + xmlEsc(IM.sahip) + '. ' + xmlEsc(IM.site) + '. Tüm hakları saklıdır.</desc><metadata><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/"><rdf:Description dc:creator="' + xmlEsc(IM.sahip) + '" dc:rights="© ' + yil + ' ' + xmlEsc(IM.sahip) + '. Tüm hakları saklıdır." dc:source="https://msabridogruyol.com/veri-koprusu/" dc:title="' + xmlEsc(bas) + '"/></rdf:RDF></metadata><rect width="100%" height="100%" fill="' + bg + '"/>' + govde + '</svg>';
    var ad = 'veri-koprusu-' + (card.id || 'grafik').replace(/-card$/, '').replace(/^x-|^a-/, '') + (X.g ? '-' + X.g.kod : '');
    if (tur === 'svg') { indirBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), ad + '.svg'); return; }
    var img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = function () {
      var cv = document.createElement('canvas'), k = 2; cv.width = Wt * k; cv.height = H * k;
      var cx = cv.getContext('2d'); cx.scale(k, k); cx.drawImage(img, 0, 0); URL.revokeObjectURL(url);
      cv.toBlob(function (b) {
        if (!b) return;
        b.arrayBuffer().then(function (buf) {
          var meta = [['Title', bas + (alt ? ' – ' + alt : '')], ['Author', IM.sahip], ['Copyright', '© ' + yil + ' ' + IM.sahip + '. Tüm hakları saklıdır.'], ['Source', 'https://msabridogruyol.com/veri-koprusu/'], ['Description', IM.site]];
          indirBlob(new Blob([pngMeta(new Uint8Array(buf), meta)], { type: 'image/png' }), ad + '.png');
        }, function () { indirBlob(b, ad + '.png'); });
      }, 'image/png');
    };
    img.onerror = function () { URL.revokeObjectURL(url); indirBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), ad + '.svg'); };
    img.src = url;
  }
  /* PNG dosyasına iTXt (UTF-8) üst veri parçaları ekler: yazar, telif, kaynak */
  var CRCT = null;
  function crc32(u8) { if (!CRCT) { CRCT = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRCT[n] = c >>> 0; } } var crc = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) crc = CRCT[(crc ^ u8[i]) & 255] ^ (crc >>> 8); return (crc ^ 0xFFFFFFFF) >>> 0; }
  function pngMeta(png, meta) {
    try {
      var enc = new TextEncoder(), parts = [];
      meta.forEach(function (m) {
        var kw = enc.encode(m[0]), tx = enc.encode(m[1]), data = new Uint8Array(kw.length + 5 + tx.length);
        data.set(kw, 0); data.set([0, 0, 0, 0, 0], kw.length); data.set(tx, kw.length + 5);
        var tip = enc.encode('iTXt'), ch = new Uint8Array(12 + data.length), dv = new DataView(ch.buffer);
        dv.setUint32(0, data.length); ch.set(tip, 4); ch.set(data, 8);
        var crcIn = new Uint8Array(4 + data.length); crcIn.set(tip, 0); crcIn.set(data, 4); dv.setUint32(8 + data.length, crc32(crcIn));
        parts.push(ch);
      });
      var ihdrSon = 8 + 4 + 4 + 13 + 4, ek = parts.reduce(function (a, p) { return a + p.length; }, 0), out = new Uint8Array(png.length + ek), o = ihdrSon;
      out.set(png.subarray(0, ihdrSon), 0); parts.forEach(function (p) { out.set(p, o); o += p.length; }); out.set(png.subarray(ihdrSon), o);
      return out;
    } catch (e) { return png; }
  }
  function indirBlob(blob, ad) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ad; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500); I.olay('indirme', ad); }

  window.VKAnaliz = { ciz: ciz, _test: { KOMSU: KOMSU, HEX: HEX, kmeans: kmeans, cozGauss: cozGauss, moran: moran, pngMeta: pngMeta, crc32: crc32 } };
})();
