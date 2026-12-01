/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — Kent raporu
   Bir il için bölümlü, yorumlu rapor: kapak, içindekiler, yönetici özeti, her konu için tablo + grafik + yorum.
   Yorumlar yalnızca verinin söylediğini söyler: dönem değişimi, Türkiye ile karşılaştırma, 81 il içindeki sıra.
   Yazdırma (tarayıcının "PDF olarak kaydet"i) için A4 düzeni vk.css'te (@media print). */
(function () {
  'use strict';
  var I = window.VKI, VK = window.VK;
  var esc = I.esc, nf = I.nf;
  // tema adları VK.norm ile (küçük harf, Türkçe karakter sadeleşmiş) eşleştirilir
  var BOLUMLER = [
    { ad: 'Demografik özellikler', tema: /^nufus/ },
    { ad: 'Eğitim ve kültür', tema: /egitim|kultur/ },
    { ad: 'Ekonomik özellikler', tema: /^ekonomi|kalkinma|tarim|turizm|finans|kamu maliyesi/ },
    { ad: 'İstihdam ve sosyal güvenlik', tema: /istihdam|sosyal guvenlik/ },
    { ad: 'Toplumsal özellikler', tema: /saglik|sivil|sosyal/ },
    { ad: 'Bina, altyapı ve çevre', tema: /konut|ulasim|cevre/ },
    { ad: 'Enerji ve yakıt', tema: /enerji/ },
    { ad: 'Bilim, teknoloji ve iletişim', tema: /bilim|teknoloji|iletisim/ },
    { ad: 'Adalet ve güvenlik', tema: /adalet|guvenlik/ },
    { ad: 'Spor ve gençlik', tema: /spor|genclik/ }
  ];
  var TEMA_BASINA = 6, YIL = 6;

  function ds() { return I.ST.ds; }
  function yuzdeBirim(g) { return /%|yüzde/i.test(g.birim || '') || /oranı?$|oranı \(|payı?$/i.test(g.ad); }
  function seri(g, idx) {
    var ys = VK.years(ds(), g.kod);
    return ys.map(function (y) {
      var a = VK.values(ds(), g.kod, y) || [], t = VK.turkiye(ds(), g, y), rk = VK.ranks(a, g.yon);
      return { y: y, v: a[idx], tr: t ? t.v : null, trTur: t ? t.tur : null, r: rk.r[idx], n: rk.n };
    }).filter(function (o) { return o.v != null; }).filter(function (o, i, a) {
      // serinin başındaki sıfırlar (veri derlenmeye başlamadan önceki yıllar) atılır
      return !(o.v === 0 && a.slice(i + 1).some(function (x) { return x.v; }) && a.slice(0, i).every(function (x) { return x.v === 0; }));
    });
  }
  // sayı türündeki göstergelerde ondalık basamak belirtilmemişse tam sayı yazılır
  function gF(g) { return g.ondalik == null && g.toplanabilir ? Object.assign({}, g, { ondalik: 0 }) : g; }
  function f(v, g) { return VK.fmt(v, gF(g)); }
  function fb(v, g) { return v == null ? '—' : g.birim === '%' ? '%' + f(v, g) : f(v, g) + (g.birim ? ' ' + g.birim : ''); }
  // ekranda gösterilen ad: kaynak ayırt etme eki (" – TÜİK Veri Portalı" vb.) atılır, ad sadeleştirilir
  // Raporda kullanılan kaynaklar: sonda bağlantılarıyla listelenir
  var KUL = {};
  function kaynakYaz(g) {
    var b = I.kaynakBilgi ? I.kaynakBilgi(g) : { ad: g.kaynak || 'TÜİK', url: '' };
    if (b && b.ad) KUL[b.ad] = b.url || KUL[b.ad] || '';
    return I.kaynakLink ? I.kaynakLink(g) : 'Kaynak: ' + esc(b.ad);
  }
  function kaynaklarYaz(gs) {
    var gor = {}, out = [];
    gs.forEach(function (g) { var b = I.kaynakBilgi ? I.kaynakBilgi(g) : null; if (!b || gor[b.ad]) return; gor[b.ad] = 1; KUL[b.ad] = b.url || KUL[b.ad] || ''; out.push(b.url ? '<a href="' + esc(b.url) + '" target="_blank" rel="noopener">' + esc(b.ad) + '</a>' : esc(b.ad)); });
    return out.length ? 'Kaynak: ' + out.join(', ') : '';
  }
  function sabitYaz(ad, url) { KUL[ad] = url; return 'Kaynak: <a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(ad) + '</a>'; }
  function gAd(g) { var a = VK.adSade ? VK.adSade(g.ad) : g.ad; return a.replace(/\s+–\s+(TÜİK[^–]*|SGK|BDDK|YÖK|MEB|EPDK|İŞKUR|TİM|TOBB)$/, ''); }
  function degisim(a, b, g) {
    if (a == null || b == null) return null;
    if (yuzdeBirim(g)) return { puan: true, d: b - a };
    if (!a) return null;
    return { puan: false, d: (b - a) / Math.abs(a) * 100 };
  }
  function dMetin(d) { return d == null ? '—' : (d.d > 0 ? '+' : '') + nf(d.d, Math.abs(d.d) < 10 ? 1 : 0) + (d.puan ? ' puan' : '%'); }
  function kucuk(s) { return s ? s.charAt(0).toLocaleLowerCase('tr') + s.slice(1) : s; }
  function yon(d) { return d > 0 ? 'artmıştır' : 'azalmıştır'; }

  /* ---------------------------------------------------------- görseller (SVG) */
  var BORDO = '#7D1D33', GRI = '#8a8f9c', YESIL = '#1f8a5b', KIRMIZI = '#c0392b';
  function tonlar(renk) { return [0.14, 0.32, 0.52, 0.74, 0.95].map(function (t) { return I.mixHex('#f4f5f7', renk, t); }); }
  function esikler(a) {
    var v = a.filter(function (x) { return x != null; }).sort(function (p, q) { return p - q; }); if (!v.length) return [];
    var b = []; for (var k = 1; k < 5; k++) { var i = (v.length - 1) * k / 5, lo = Math.floor(i); b.push(v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo)); }
    return b;
  }
  function sinif(v, br) { if (v == null) return -1; var k = 0; while (k < br.length && v > br[k]) k++; return k; }
  function lejant(a, br, cols, g) {
    var v = a.filter(function (x) { return x != null; }); if (!v.length) return '';
    var ed = [Math.min.apply(null, v)].concat(br, [Math.max.apply(null, v)]);
    return '<div class="kent-lejant">' + cols.map(function (c, k) { return '<span><i style="background:' + c + '"></i>' + VK.fmt(ed[k], gF(g), true) + '–' + VK.fmt(ed[k + 1], gF(g), true) + '</span>'; }).join('') +
      (a.some(function (x) { return x == null; }) ? '<span><i class="yok"></i>Veri yok</span>' : '') + '</div>';
  }
  function sekil(tur, baslik, ic, not, kay) {
    return '<figure class="kent-sekil" data-tur="' + tur + '">' + ic + '<figcaption><b>' + tur + ' 0:</b> ' + esc(baslik) + (not ? '<span>' + esc(not) + '</span>' : '') + (kay ? '<span class="kent-kaynak">' + kay + '</span>' : '') + '</figcaption></figure>';
  }
  // Türkiye haritası: ilin konumu ya da bir göstergenin 81 il dağılımı (seçili il kalın çerçeveli)
  function turkiyeHarita(idx, g, y, renk) {
    var m = I.ST.map; if (!m) return '';
    var a = g ? VK.values(ds(), g.kod, y) || [] : null, br = a ? esikler(a) : [], cols = tonlar(renk || BORDO);
    var yollar = m.iller.map(function (x, i) {
      var k = a ? sinif(a[i], br) : -1, fill = a ? (k < 0 ? '#e9eaee' : cols[k]) : (i === idx ? BORDO : '#dfe2e8');
      return i === idx ? '' : '<path d="' + x.d + '" fill="' + fill + '"/>';
    }).join('');
    var sec = m.iller[idx], k0 = a ? sinif(a[idx], br) : -1;
    yollar += '<path class="sec" d="' + sec.d + '" fill="' + (a ? (k0 < 0 ? '#e9eaee' : cols[k0]) : BORDO) + '"/>';
    var et = '<text class="kent-harita__et" x="' + sec.c[0] + '" y="' + (sec.c[1] - 14) + '" text-anchor="middle">' + esc(VK.iller[idx].ad) + (a && a[idx] != null ? ': ' + VK.fmt(a[idx], gF(g), true) : '') + '</text>';
    return '<div class="kent-harita"><svg viewBox="' + m.viewBox + '" role="img" aria-label="Türkiye haritası">' + yollar + et + '</svg></div>' + (a ? lejant(a, br, cols, g) : '');
  }
  function ilceHarita(geo, vals, g, renk) {
    var a = geo.ilceler.map(function (x) { return vals[x.kod]; }), br = esikler(a), cols = tonlar(renk || BORDO);
    var yollar = geo.ilceler.map(function (x) { var k = sinif(vals[x.kod], br); return '<path d="' + x.d + '" fill="' + (k < 0 ? '#e9eaee' : cols[k]) + '"/>'; }).join('');
    var konan = [], etiket = geo.ilceler.slice().sort(function (p, q) { return (vals[q.kod] || 0) - (vals[p.kod] || 0); }).filter(function (x) {
      var w = x.ad.length * 6.4 + 4, bx = { l: x.c[0] - w / 2, r: x.c[0] + w / 2, t: x.c[1] - 12, b: x.c[1] + 14 };
      if (konan.some(function (p) { return !(bx.r < p.l || bx.l > p.r || bx.b < p.t || bx.t > p.b); })) return false;
      konan.push(bx); return true;
    }).map(function (x) {
      return '<text x="' + x.c[0] + '" y="' + x.c[1] + '" text-anchor="middle">' + esc(x.ad) + '</text>' +
        (vals[x.kod] != null ? '<text class="d" x="' + x.c[0] + '" y="' + (x.c[1] + 12) + '" text-anchor="middle">' + VK.fmt(vals[x.kod], gF(g), true) + '</text>' : '');
    }).join('');
    return '<div class="kent-harita kent-harita--ilce"><svg viewBox="' + geo.viewBox + '" role="img" aria-label="İlçe haritası">' + yollar + '<g class="kent-harita__ilce">' + etiket + '</g></svg></div>' + lejant(a, br, cols, g);
  }
  // yatay çubuk grafik: [{ad, v, renk?}]
  function cubuk(satirlar, g, renk) {
    if (!satirlar.length) return '';
    var W = 640, sol = 170, sag = 74, sat = 22, H = satirlar.length * sat + 8, mx = Math.max.apply(null, satirlar.map(function (r) { return Math.abs(r.v); })) || 1;
    var h = '<svg class="kent-cubuk" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Çubuk grafik">';
    satirlar.forEach(function (r, i) {
      var y = 4 + i * sat, w = Math.max(1.5, Math.abs(r.v) / mx * (W - sol - sag));
      h += '<text class="a" x="' + (sol - 8) + '" y="' + (y + 14) + '" text-anchor="end">' + esc(r.ad.length > 26 ? r.ad.slice(0, 25) + '…' : r.ad) + '</text>' +
        '<rect x="' + sol + '" y="' + (y + 3) + '" width="' + w.toFixed(1) + '" height="' + (sat - 7) + '" rx="3" fill="' + (r.renk || renk || BORDO) + '"/>' +
        '<text class="d" x="' + (sol + w + 6).toFixed(1) + '" y="' + (y + 14) + '">' + esc(r.etiket != null ? r.etiket : VK.fmt(r.v, gF(g || {}), true)) + '</text>';
    });
    return h + '</svg>';
  }
  // Türkiye = 100 karnesi: 100 çizgisinden sağa (üzerinde) ya da sola (altında) çubuklar
  function karne(gs, idx, renk) {
    var rows = gs.filter(function (g) { return !g.toplanabilir; }).map(function (g) {
      var s = seri(g, idx), o = s[s.length - 1]; if (!o || !o.tr) return null;
      var v = o.v / o.tr * 100; if (!isFinite(v)) return null;
      var iyi = g.yon === 'yuksek_iyi' ? v >= 100 : g.yon === 'dusuk_iyi' ? v <= 100 : null;
      return { ad: gAd(g), v: v, y: o.y, iyi: iyi };
    }).filter(Boolean);
    if (rows.length < 3) return '';
    var W = 640, sol = 220, sag = 50, sat = 22, H = rows.length * sat + 24;
    var dv = Math.min(300, Math.max(50, Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v - 100); })) * 1.15));
    var X = function (v) { v = Math.max(100 - dv, Math.min(100 + dv, v)); return sol + (v - (100 - dv)) / (2 * dv) * (W - sol - sag); };
    var h = '<svg class="kent-cubuk" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Türkiye karşılaştırması">';
    h += '<line x1="' + X(100) + '" x2="' + X(100) + '" y1="0" y2="' + (H - 18) + '" stroke="#1b1e26" stroke-width="1"/><text class="a" x="' + X(100) + '" y="' + (H - 4) + '" text-anchor="middle">Türkiye = 100</text>';
    rows.forEach(function (r, i) {
      var y = 2 + i * sat, x1 = X(Math.min(r.v, 100)), x2 = X(Math.max(r.v, 100)), c = r.iyi == null ? renk : r.iyi ? YESIL : KIRMIZI;
      h += '<text class="a" x="' + (sol - 8) + '" y="' + (y + 14) + '" text-anchor="end">' + esc(r.ad.length > 34 ? r.ad.slice(0, 33) + '…' : r.ad) + '</text>' +
        '<rect x="' + x1.toFixed(1) + '" y="' + (y + 3) + '" width="' + Math.max(1.5, x2 - x1).toFixed(1) + '" height="' + (sat - 7) + '" rx="3" fill="' + c + '"/>' +
        '<text class="d" x="' + ((r.v >= 100 ? x2 + 5 : x1 - 5)).toFixed(1) + '" y="' + (y + 14) + '" text-anchor="' + (r.v >= 100 ? 'start' : 'end') + '">' + nf(r.v, 0) + '</text>';
    });
    return h + '</svg>';
  }
  // çizgi grafik: il (alanlı) ve Türkiye (kesikli), son değer etiketli
  function cizgi(g, idx, renk) {
    var ys = VK.years(ds(), g.kod), il = ys.map(function (y) { return (VK.values(ds(), g.kod, y) || [])[idx]; });
    var tr = g.toplanabilir ? null : ys.map(function (y) { var t = VK.turkiye(ds(), g, y); return t ? t.v : null; });
    var bas = il.findIndex(function (v) { return v != null && v !== 0; }); if (bas < 0) return '';
    ys = ys.slice(bas); il = il.slice(bas); if (tr) tr = tr.slice(bas);
    var W = 560, H = 250, m = { l: 58, r: 70, t: 14, b: 26 }, hep = il.concat(tr || []).filter(function (v) { return v != null; });
    var mn = Math.min.apply(null, hep), mx = Math.max.apply(null, hep), pad = (mx - mn) * 0.12 || Math.abs(mx) * 0.1 || 1;
    var lo = mn >= 0 && mn - pad < 0 ? 0 : mn - pad, tk = I.niceTicks(lo, mx + pad, 4); lo = tk[0]; var hi = tk[tk.length - 1];
    var X = function (i) { return m.l + (ys.length === 1 ? (W - m.l - m.r) / 2 : i / (ys.length - 1) * (W - m.l - m.r)); };
    var Y = function (v) { return m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b); };
    var yol = function (a) { var d = '', p = false; a.forEach(function (v, i) { if (v == null) { p = false; return; } d += (p ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1); p = true; }); return d; };
    var h = '<svg class="kent-cizgi" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(g.ad) + '">';
    h += tk.map(function (t) { return '<line class="iz" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(t) + '" y2="' + Y(t) + '"/><text class="e" x="' + (m.l - 7) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + VK.fmt(t, gF(g), true) + '</text>'; }).join('');
    var her = Math.ceil(ys.length / 8);
    h += ys.map(function (y, i) { return i % her && i !== ys.length - 1 ? '' : '<text class="e" x="' + X(i) + '" y="' + (H - 7) + '" text-anchor="middle">' + y + '</text>'; }).join('');
    var dolu = il.map(function (v, i) { return v == null ? null : [X(i), Y(v)]; }).filter(Boolean);
    if (dolu.length > 1) h += '<path d="M' + dolu[0][0] + ',' + Y(lo) + dolu.map(function (p) { return 'L' + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('') + 'L' + dolu[dolu.length - 1][0] + ',' + Y(lo) + 'Z" fill="' + renk + '" opacity=".12"/>';
    if (tr) h += '<path d="' + yol(tr) + '" fill="none" stroke="' + GRI + '" stroke-width="2" stroke-dasharray="5 4"/>';
    h += '<path d="' + yol(il) + '" fill="none" stroke="' + renk + '" stroke-width="2.6"/>';
    il.forEach(function (v, i) { if (v != null) h += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (i === il.length - 1 ? 4 : 2.2) + '" fill="' + renk + '"/>'; });
    var son = il.length - 1, sv = il[son], tv = tr ? tr[son] : null, ay = sv != null ? Y(sv) : null, by = tv != null ? Y(tv) : null;
    if (ay != null && by != null && Math.abs(ay - by) < 13) { if (ay < by) { ay -= 6; by += 6; } else { ay += 6; by -= 6; } }
    if (sv != null) h += '<text class="s" x="' + (X(son) + 7) + '" y="' + (ay + 4) + '" fill="' + renk + '">' + VK.fmt(sv, gF(g), true) + '</text>';
    if (tv != null) h += '<text class="s" x="' + (X(son) + 7) + '" y="' + (by + 4) + '" fill="' + GRI + '">' + VK.fmt(tv, gF(g), true) + '</text>';
    h += '</svg><div class="kent-anahtar"><span><i style="background:' + renk + '"></i>' + esc(VK.iller[idx].ad) + '</span>' + (tr ? '<span><i class="kesik"></i>Türkiye' + (g.toplanabilir ? '' : '') + '</span>' : '') + '</div>';
    return h;
  }

  /* ---------------------------------------------------------- yorum */
  function yorum(g, il, s) {
    var ilk = s[0], son = s[s.length - 1], c = [], ad = kucuk(gAd(g));
    if (s.length > 1 && ilk.y !== son.y) {
      var d = degisim(ilk.v, son.v, g);
      c.push(il.ad + ' ilinde ' + ad + ' ' + ilk.y + ' yılında ' + fb(ilk.v, g) + ' iken ' + son.y + ' yılında ' + fb(son.v, g) + ' olmuştur' +
        (!d || Math.abs(d.d) < (d.puan ? 0.05 : 0.5) ? '; dönem boyunca belirgin bir değişim göstermemiştir'
          : !d.puan && d.d >= 200 ? '; dönem boyunca yaklaşık ' + nf(son.v / ilk.v, son.v / ilk.v < 10 ? 1 : 0) + ' katına çıkmıştır'
          : '; dönem boyunca ' + (d.puan ? nf(Math.abs(d.d), 1) + ' puan' : '%' + nf(Math.abs(d.d), 1)) + ' ' + yon(d.d)) + '.');
      var mx = s.reduce(function (a, b) { return b.v > a.v ? b : a; }), mn = s.reduce(function (a, b) { return b.v < a.v ? b : a; });
      if (s.length > 3 && mx !== son && mx !== ilk && mx.v > son.v) c.push('Dönemin en yüksek değeri ' + mx.y + ' yılında (' + fb(mx.v, g) + ') görülmüştür.');
      else if (s.length > 3 && mn !== son && mn !== ilk && mn.v < son.v) c.push('Dönemin en düşük değeri ' + mn.y + ' yılında (' + fb(mn.v, g) + ') görülmüştür.');
      var kir = VK.kirilmalar(ds(), g.kod).filter(function (k) { return k.y0 >= ilk.y && k.y1 <= son.y; });
      if (kir.length) c.push('Seride ' + kir.map(function (k) { return k.y1; }).join(', ') + ' yılında tanım ya da kapsam değişikliği bulunduğundan dönem karşılaştırması dikkatle yorumlanmalıdır.');
    } else {
      c.push(il.ad + ' ilinde ' + ad + ' ' + son.y + ' yılında ' + fb(son.v, g) + ' olarak gerçekleşmiştir.');
    }
    if (son.tr != null && son.tr) {
      if (son.trTur === 'toplam' || (g.toplanabilir && son.trTur === 'resmi')) {
        c.push('Aynı yıl il, Türkiye toplamında %' + nf(son.v / son.tr * 100, son.v / son.tr < 0.01 ? 2 : 1) + ' paya sahiptir.');
      } else {
        var bas = 'Aynı yıl Türkiye ' + (son.trTur === 'ortalama' ? 'il ortalaması ' : 'değeri ') + fb(son.tr, g) + ' olup il ';
        if (yuzdeBirim(g)) {
          var pf = son.v - son.tr;
          c.push(bas + (Math.abs(pf) < 0.1 ? 'Türkiye ile aynı düzeydedir.' : 'bu değerin ' + nf(Math.abs(pf), 1) + ' puan ' + (pf > 0 ? 'üzerindedir.' : 'altındadır.')));
        } else {
          var o = (son.v - son.tr) / Math.abs(son.tr) * 100;
          c.push(bas + (Math.abs(o) < 2 ? 'Türkiye ile hemen hemen aynı düzeydedir.' : 'Türkiye\'nin %' + nf(Math.abs(o), 1) + ' ' + (o > 0 ? 'üzerindedir.' : 'altındadır.')));
        }
      }
    }
    if (son.r && son.n >= 40) {
      var yonlu = g.yon && g.yon !== 'notr';
      var cumle = son.n + ' il içinde ' + (yonlu ? 'en iyi değerden başlayarak ' : 'en yüksek değerden başlayarak ') + son.r + '. sıradadır';
      var r0 = s.length > 1 ? s[0] : null;
      if (r0 && r0.r && r0.y !== son.y && Math.abs(r0.r - son.r) >= 3) cumle += ' (' + r0.y + ' yılında ' + r0.r + '. sıradaydı)';
      if (yonlu && son.r <= Math.ceil(son.n * 0.2)) cumle += '; bu göstergede il, en iyi beşte bir arasında yer almaktadır';
      else if (yonlu && son.r > Math.floor(son.n * 0.8)) cumle += '; bu göstergede il, en geride kalan beşte bir arasında yer almaktadır';
      c.push('İl, ' + cumle + '.');
    }
    return c.join(' ');
  }

  /* ---------------------------------------------------------- gösterge seçimi */
  function sec(t, idx) {
    var H = I.hiyerarsi(t.gs)[0]; if (!H) return [];
    var puan = function (g, s, tek) {
      return (tek ? 3 : 0) + (g.yon && g.yon !== 'notr' ? 2 : 0) + (g.turetilmis ? 1 : 0) + Math.min(s.length, 10) / 10 - (/ – /.test(gAd(g)) ? 1 : 0);
    };
    var adaylar = H.altlar.map(function (a) {
      return a.gruplar.map(function (gr) {
        var gs = gr.gs.map(function (x) { return x.g; }).map(function (g) { return { g: g, s: seri(g, idx) }; }).filter(function (o) { return o.s.length; });
        if (!gs.length) return null;
        var top = gs.filter(function (o) { return /(^|– )toplam$/i.test(gAd(o.g)) || /toplam/i.test(o.g.ad); })[0];
        if (!gr.tek && !top) return null;   // toplamı olmayan kırılımlar (yaş grubu, tür…) rapora tek başına alınmaz
        var o = top || gs[0];
        o.p = puan(o.g, o.s, gr.tek);
        return o;
      }).filter(Boolean).sort(function (a, b) { return b.p - a.p; });
    });
    var out = [], gor = {}, i = 0, kalan = true;
    while (out.length < TEMA_BASINA && kalan) {
      kalan = false;
      adaylar.forEach(function (l) {
        var o = l[i]; if (!o) return; kalan = true; if (out.length >= TEMA_BASINA) return;
        var son = o.s[o.s.length - 1], anahtar = son.y + '|' + son.v;   // aynı değeri veren farklı tablolar (nüfus toplamları vb.)
        if (gor[anahtar]) return; gor[anahtar] = 1; out.push(o.g);
      });
      i++;
    }
    return out;
  }

  /* ---------------------------------------------------------- yönetici özeti */
  function ozet(il, idx) {
    var o = I.ilSayilar(idx), satir = [], guclu = [], zayif = [], hareket = [], gor = {};
    if (o.nufus) satir.push(il.ad + ', ' + o.nufus.y + ' yılı itibarıyla ' + VK.fmt(o.nufus.v, { ondalik: 0 }) + ' kişilik nüfusuyla 81 il içinde ' + o.nufus.r + '. sıradadır' +
      (o.nufus.d != null ? '; nüfus ' + o.nufus.y0 + ' yılına göre %' + nf(Math.abs(o.nufus.d), 1) + ' ' + (o.nufus.d >= 0 ? 'artmıştır' : 'azalmıştır') : '') + '.');
    if (o.alan) satir.push('İlin yüzölçümü ' + nf(o.alan, 0) + ' km² olup ' + o.ilceN + ' ilçesi bulunmaktadır.');
    ds().gostergeler.forEach(function (g) {
      if (!g.yon || g.yon === 'notr' || g.toplanabilir || /^(sıra|kademe)$/i.test(g.birim || '') || /sırası|kademesi/i.test(g.ad)) return;
      var s = seri(g, idx); if (!s.length) return;
      var son = s[s.length - 1]; if (!son.r || son.n < 60) return;
      var anahtar = (g.kategori || '') + '|' + g.ad.split(/ – | \(|->/)[0].slice(0, 32);
      if (gor[anahtar]) return; gor[anahtar] = 1;
      var p = son.r / son.n;
      if (p <= 0.2) guclu.push({ g: g, s: son, p: p });
      if (p > 0.8) zayif.push({ g: g, s: son, p: -p });
      var bes = s.filter(function (x) { return x.y <= son.y - 4; }).pop();
      if (bes && bes.r && !VK.kirilmalar(ds(), g.kod).some(function (k) { return k.y0 >= bes.y && k.y1 <= son.y; })) {
        var d = bes.r - son.r; if (Math.abs(d) >= 12) hareket.push({ g: g, d: d, y0: bes.y, r0: bes.r, s: son });
      }
    });
    var l = function (x) { return '<li><b>' + esc(gAd(x.g)) + '</b>: ' + fb(x.s.v, x.g) + ' (' + x.s.y + ', ' + x.s.n + ' il içinde ' + x.s.r + '. sıra)</li>'; };
    guclu.sort(function (a, b) { return a.p - b.p; }); zayif.sort(function (a, b) { return a.p - b.p; });
    hareket.sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); });
    var h = '<p>' + esc(satir.join(' ')) + '</p>';
    h += '<p>Bu rapor, Veri Köprüsü\'nde ' + il.ad + ' için yayımlanan göstergelerden otomatik olarak hazırlanmıştır. Sıralamalarda yönü tanımlı göstergeler (yüksek ya da düşük değerin olumlu kabul edildiği göstergeler) en iyi değerden başlayarak sıralanır; yorumlar yalnızca verideki değişimi, Türkiye ile karşılaştırmayı ve iller arasındaki konumu özetler.</p>';
    if (guclu.length) h += '<h3>Görece güçlü yönler</h3><ul>' + guclu.slice(0, 8).map(l).join('') + '</ul>';
    if (zayif.length) h += '<h3>Görece zayıf yönler</h3><ul>' + zayif.slice(0, 8).map(l).join('') + '</ul>';
    if (hareket.length) h += '<h3>Son beş yılda sırası en çok değişen göstergeler</h3><ul>' + hareket.slice(0, 8).map(function (x) {
      return '<li><b>' + esc(gAd(x.g)) + '</b>: ' + x.y0 + ' yılında ' + x.r0 + '. sıradan ' + x.s.y + ' yılında ' + x.s.r + '. sıraya ' + (x.d > 0 ? 'yükselmiştir' : 'gerilemiştir') + '.</li>';
    }).join('') + '</ul>';
    return h;
  }

  /* ---------------------------------------------------------- bloklar */
  var sayac;
  function blok(g, il, idx, renk) {
    var s = seri(g, idx); if (!s.length) return '';
    var son6 = s.slice(-YIL), top = g.toplanabilir, n = ++sayac.t;
    var kol = ['Yıl', il.ad, 'Türkiye', top ? 'TR içindeki pay' : 'TR = 100', 'Sıra (81 il)', 'Yıllık değişim'];
    var rows = son6.map(function (o, i) {
      var onceki = i ? son6[i - 1] : s[s.length - son6.length - 1];
      var oran = o.tr ? (top && o.trTur !== 'ortalama' ? '%' + nf(o.v / o.tr * 100, 2) : nf(o.v / o.tr * 100, 0)) : '—';
      return '<tr><td>' + o.y + '</td><td><b>' + f(o.v, g) + '</b></td><td>' + f(o.tr, g) + '</td><td>' + oran + '</td><td>' + (o.r ? o.r + (o.n !== 81 ? ' / ' + o.n : '') : '—') + '</td><td>' + (onceki ? dMetin(degisim(onceki.v, o.v, g)) : '—') + '</td></tr>';
    }).join('');
    return '<article class="kent-g" data-kod="' + esc(g.kod) + '">' +
      '<h4><span>Tablo ' + n + ':</span> ' + esc(il.ad) + ' – ' + esc(gAd(g)) + (g.birim ? ' <small>(' + esc(g.birim) + ')</small>' : '') + '</h4>' +
      '<div class="kent-g__ic"><table class="kent-tablo"><thead><tr>' + kol.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table>' +
      sekil('Grafik', gAd(g) + ', ' + s[0].y + '–' + s[s.length - 1].y, cizgi(g, idx, renk || BORDO)) + '</div>' +
      '<p class="kent-yorum">' + esc(yorum(g, il, s)) + '</p>' +
      '<p class="kent-kaynak">' + kaynakYaz(g) + (g.aciklama ? ' · ' + esc(g.aciklama.length > 220 ? g.aciklama.slice(0, 217) + '…' : g.aciklama) : '') + '</p>' +
      '</article>';
  }
  function ilceTablosu(il) {
    return I.loadDetay(il.kod).then(function (det) {
      if (!det) return '';
      // ilçe toplam nüfusu: "nufus" kodu yoksa adında nüfus geçen sayı göstergelerinden son yıl toplamı en büyük olan
      var kod = 'nufus';
      if (!VK.ilceYears(det, kod).length) {
        var en = -1; kod = null;
        (ds().ilce_gostergeler || []).forEach(function (g) {
          if (!g.toplanabilir || !/nüfus/i.test(g.ad) || /oranı|yoğunluğu|belediye/i.test(g.ad)) return;
          var yy = VK.ilceYears(det, g.kod); if (!yy.length) return;
          var t = 0; Object.values(VK.ilceVals(det, g.kod, yy[yy.length - 1]) || {}).forEach(function (v) { t += v || 0; });
          t = t * (/toplam/i.test(g.ad) ? 1.0000001 : 1) + yy[yy.length - 1] * 1e-3;
          if (t > en) { en = t; kod = g.kod; }
        });
        if (!kod) return '';
      }
      var ys = VK.ilceYears(det, kod); if (!ys.length) return '';
      var y = ys[ys.length - 1], y0 = ys.filter(function (x) { return x <= y - 5; }).pop() || ys[0], m = VK.ilceVals(det, kod, y) || {}, m0 = VK.ilceVals(det, kod, y0) || {};
      var list = (VK.ilceByPlaka[il.kod] || []).map(function (x) { return { x: x, v: m[x.kod], v0: m0[x.kod] }; }).filter(function (r) { return r.v != null; }).sort(function (a, b) { return b.v - a.v; });
      if (!list.length) return '';
      var top = list.reduce(function (a, r) { return a + r.v; }, 0), n = ++sayac.t, ng = { ondalik: 0, toplanabilir: true };
      var gorsel = I.ilceGeo(il.kod).then(function (geo) {
        return (geo ? sekil('Harita', il.ad + ' ilçelerinin nüfusu (' + y + ')', ilceHarita(geo, m, ng, BORDO), '', sabitYaz('TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi', 'https://veriportali.tuik.gov.tr')) : '') +
          sekil('Grafik', il.ad + ' ilçelerinin nüfusu (' + y + ')', cubuk(list.map(function (r) { return { ad: I.ilceAdi(r.x), v: r.v }; }), ng, BORDO));
      }, function () { return ''; });
      return gorsel.then(function (gh) { return '<div class="kent-iki kent-iki--ilce">' + gh + '</div>' + '<article class="kent-g"><h4><span>Tablo ' + n + ':</span> ' + esc(il.ad) + ' ilçelerinin nüfusu</h4><table class="kent-tablo kent-tablo--genis"><thead><tr><th>İlçe</th><th>Nüfus (' + y + ')</th><th>İl içindeki pay</th>' + (y0 !== y ? '<th>' + y0 + '–' + y + ' değişim</th>' : '') + '</tr></thead><tbody>' +
        list.map(function (r) { return '<tr><td>' + esc(I.ilceAdi(r.x)) + '</td><td><b>' + nf(r.v, 0) + '</b></td><td>%' + nf(r.v / top * 100, 1) + '</td>' + (y0 !== y ? '<td>' + (r.v0 ? (r.v >= r.v0 ? '+' : '') + nf((r.v - r.v0) / r.v0 * 100, 1) + '%' : '—') + '</td>' : '') + '</tr>'; }).join('') +
        '</tbody></table><p class="kent-yorum">' + esc(il.ad + ' ilinin en kalabalık ilçesi ' + I.ilceAdi(list[0].x) + ' (' + nf(list[0].v, 0) + ' kişi, il nüfusunun %' + nf(list[0].v / top * 100, 1) + '\'i), en az nüfuslu ilçesi ' + I.ilceAdi(list[list.length - 1].x) + '\'dir (' + nf(list[list.length - 1].v, 0) + ' kişi).' +
          (y0 !== y ? ' ' + y0 + '–' + y + ' döneminde nüfusu artan ilçe sayısı ' + list.filter(function (r) { return r.v0 && r.v > r.v0; }).length + ', azalan ilçe sayısı ' + list.filter(function (r) { return r.v0 && r.v < r.v0; }).length + '\'dir.' : '')) + '</p><p class="kent-kaynak">' + sabitYaz('TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi', 'https://veriportali.tuik.gov.tr') + '</p></article>'; });
    }, function () { return ''; });
  }
  function tarimTablosu(il) {
    return Promise.all([I.loadTarimKat(), I.loadTarim(il.kod)]).then(function (r) {
      var kat = r[0], d = r[1]; if (!kat || !d || !d.il) return '';
      var rows = Object.keys(d.il).map(function (i) { return { x: kat.kodlar[+i], v: d.il[i] }; }).filter(function (o) { return o.x && o.v > 0; });
      var gr = function (kod) { return rows.filter(function (o) { return o.x.g === kod; }).sort(function (a, b) { return b.v - a.v; }); };
      var bolum = [['Hayvancılık', ['H']], ['Bitkisel üretim', ['TR', 'BD', 'M', 'S']]].map(function (b) {
        var l = []; b[1].forEach(function (k) { l = l.concat(gr(k)); }); l.sort(function (a, c) { return c.v - a.v; });
        return l.length ? '<div><h5>' + b[0] + '</h5>' + cubuk(l.slice(0, 10).map(function (o) { return { ad: o.x.a, v: o.v, etiket: VK.fmt(o.v, { ondalik: 0 }, true) + (o.x.b ? ' ' + o.x.b : '') }; }), null, b[0] === 'Hayvancılık' ? '#8a5a3c' : '#6b8e23') + '<table class="kent-tablo"><thead><tr><th>Ürün</th><th>Miktar</th><th>Birim</th></tr></thead><tbody>' +
          l.slice(0, 12).map(function (o) { return '<tr><td>' + esc(o.x.a) + '</td><td><b>' + nf(o.v, 0) + '</b></td><td>' + esc(o.x.b || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
      }).join('');
      if (!bolum) return '';
      var n = ++sayac.t;
      return '<article class="kent-g"><h4><span>Tablo ' + n + ':</span> ' + esc(il.ad) + ' ilinde öne çıkan tarım ve hayvancılık ürünleri (' + esc(String(d.yil || '')) + ')</h4><div class="kent-iki">' + bolum + '</div>' +
        '<p class="kent-kaynak">' + sabitYaz('TÜİK Tarım İstatistikleri (MEDAS)', 'https://biruni.tuik.gov.tr/medas/') + '. Ürünler üretim miktarına ya da hayvan sayısına göre sıralıdır; ilçe ayrıntısı Veri Köprüsü\'ndeki ilçe sayfalarındadır.</p></article>';
    }, function () { return ''; });
  }

  function piramit(il) {
    return I.loadPiramit().then(function (d) {
      if (!d || !d.il || !d.il[String(il.kod)]) return '';
      var dz = d.il[String(il.kod)];
      return '<section class="kent-alt"><h3>Yaş ve cinsiyet yapısı</h3>' + sekil('Grafik', il.ad + ' nüfus piramidi (' + d.yil + ')',
        '<div class="kent-piramit">' + I.piramitSvg(dz, d.tr, d.yaslar) + '</div><div class="kent-anahtar"><span><i style="background:#3E63B8"></i>Erkek</span><span><i style="background:#C24A7A"></i>Kadın</span><span><i class="kesik"></i>Türkiye (aynı yaş grubunun payı)</span></div>',
        'Her yaş grubunun il nüfusu içindeki payı.', sabitYaz('TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi', 'https://veriportali.tuik.gov.tr')) + '<div class="kent-kutular">' + I.piramitOzet(dz, d.yaslar) + '</div></section>';
    }, function () { return ''; });
  }
  function genelGorunum(il, idx) {
    var o = I.ilSayilar(idx), k = [];
    if (o.nufus) k.push(['Nüfus (' + o.nufus.y + ')', VK.fmt(o.nufus.v, { ondalik: 0 }), '81 il içinde ' + o.nufus.r + '. sırada']);
    if (o.alan) k.push(['Yüzölçümü', nf(o.alan, 0) + ' km²', o.nufus ? 'km² başına ' + nf(o.nufus.v / o.alan, 0) + ' kişi' : '']);
    k.push(['İlçe sayısı', String(o.ilceN || '—'), il.bolge + ' Bölgesi']);
    if (o.nufus && o.nufus.d != null) k.push(['Nüfus değişimi', (o.nufus.d >= 0 ? '+' : '') + nf(o.nufus.d, 1) + '%', o.nufus.y0 + '–' + o.nufus.y]);
    return '<section class="kent-alt"><h3>Genel görünüm</h3><div class="kent-iki">' + sekil('Harita', il.ad + ' ilinin Türkiye\'deki konumu', turkiyeHarita(idx, null, null, BORDO)) +
      '<div class="kent-kutular kent-kutular--dik">' + k.map(function (x) { return '<div class="vk-pir-kutu"><span>' + esc(x[0]) + '</span><strong>' + esc(x[1]) + '</strong>' + (x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</div>'; }).join('') + '</div></div></section>';
  }
  function temaGorsel(t, gs, idx) {
    var h = '', kr = karne(gs, idx, t.renk);
    if (kr) h += sekil('Grafik', VK.iller[idx].ad + ', ' + t.ad + ' göstergelerinde Türkiye ile karşılaştırma (Türkiye = 100)', kr, 'Son yıl değerleri. Yeşil: Türkiye\'den iyi, kırmızı: Türkiye\'den kötü (yönü tanımlı göstergelerde).', kaynaklarYaz(gs.filter(function (g) { return !g.toplanabilir; })));
    var g = gs.filter(function (x) { return x.yon && x.yon !== 'notr'; })[0] || gs.filter(function (x) { return !x.toplanabilir; })[0] || gs[0];
    var s = g && seri(g, idx), o = s && s[s.length - 1];
    if (o) h += sekil('Harita', 'Türkiye\'de ' + kucuk(gAd(g)) + ' (' + o.y + ')', turkiyeHarita(idx, g, o.y, t.renk), VK.iller[idx].ad + ' kalın çerçeveyle gösterilmiştir; renkler 81 ilin beşte birlik dilimleridir.', kaynakYaz(g));
    return h ? '<div class="kent-tema__gorsel' + (kr ? '' : ' kent-tema__gorsel--tek') + '">' + h + '</div>' : '';
  }

  /* ---------------------------------------------------------- sayfa */
  function ciz(idx) {
    var kok = document.getElementById('kent'); if (!kok) return;
    var il = VK.iller[idx], tarih = new Date().toLocaleDateString('tr-TR');
    sayac = { t: 0, g: 0 };
    // ekler (piramit, ilçeler, tarım) sonradan çizilir: kaynakları baştan listeye alınır
    KUL = { 'TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi': 'https://veriportali.tuik.gov.tr', 'TÜİK Tarım İstatistikleri (MEDAS)': 'https://biruni.tuik.gov.tr/medas/' };
    var temalar = I.ST.temalar.slice(), atanan = {}, bol = BOLUMLER.map(function (b) {
      var ts = temalar.filter(function (t) { if (atanan[t.ad] || !b.tema.test(VK.norm(t.ad))) return false; atanan[t.ad] = 1; return true; });
      return { ad: b.ad, ts: ts };
    });
    var kalan = temalar.filter(function (t) { return !atanan[t.ad]; });
    if (kalan.length) bol.push({ ad: 'Diğer göstergeler', ts: kalan });
    bol = bol.filter(function (b) { return b.ts.length; });

    // raporun yılı: göstergelerin en sık rastlanan son yılı (tek tük ileri tarihli seriler aralığı bozmasın)
    var sayim = {}; ds().gostergeler.forEach(function (g) { var ys = VK.years(ds(), g.kod); if (ys.length) sayim[ys[ys.length - 1]] = (sayim[ys[ys.length - 1]] || 0) + 1; });
    var yMax = +Object.keys(sayim).sort(function (a, b) { return sayim[b] - sayim[a]; })[0], yMin = yMax - YIL + 1;
    var kapak = '<section class="kent-kapak"><div class="kent-kapak__ust">Veri Köprüsü · Kent Raporu</div><h1>' + esc(il.ad) + '</h1><p class="kent-kapak__alt">İl profili ve göstergeler (' + yMin + '–' + yMax + ')</p>' +
      '<p class="kent-kapak__ad">Mustafa Sabri Doğruyol</p><p class="kent-kapak__tarih">' + tarih + '</p><p class="kent-kapak__site">msabridogruyol.com/veri-koprusu</p></section>';
    var icindekiler = '<section class="kent-icindekiler"><h2>İçindekiler</h2><ol><li><a href="#kb-ozet">Yönetici özeti</a></li>' +
      bol.map(function (b, i) { return '<li><a href="#kb-' + i + '">' + esc(b.ad) + '</a><ol>' + b.ts.map(function (t) { return '<li>' + esc(t.ad) + '</li>'; }).join('') + '</ol></li>'; }).join('') +
      '<li><a href="#kb-kaynak">Kaynaklar ve notlar</a></li></ol></section>';
    var gsHepsi = [];
    var govde = bol.map(function (b, i) {
      var h = '<section class="kent-bolum" id="kb-' + i + '"><h2>' + (i + 1) + '. ' + esc(b.ad) + '</h2>';
      if (i === 0) h += genelGorunum(il, idx) + '<div data-ek="piramit"></div><div data-ek="ilce"></div>';
      b.ts.forEach(function (t, j) {
        var gs = sec(t, idx); if (!gs.length) return;
        gsHepsi = gsHepsi.concat(gs);
        h += '<section class="kent-tema" style="--c:' + t.renk + '"><h3>' + (i + 1) + '.' + (j + 1) + '. ' + esc(t.ad) + '</h3>' + (t.aciklama ? '<p class="kent-tema__ac">' + esc(t.aciklama) + '</p>' : '');
        h += temaGorsel(t, gs, idx);
        if (/tarım/i.test(t.ad)) h += '<div data-ek="tarim"></div>';
        h += gs.map(function (g) { return blok(g, il, idx, t.renk); }).join('') + '</section>';
      });
      return h + '</section>';
    }).join('');
    var kaynak = '<section class="kent-bolum" id="kb-kaynak"><h2>Kaynaklar ve notlar</h2><p>Veriler TÜİK, SGK, BDDK, YÖK, MEB, İŞKUR, TİM, TOBB, EPDK, Kültür ve Turizm Bakanlığı, AFAD, Hazine ve Maliye Bakanlığı ile diğer kamu kurumlarının yayımladığı istatistiklerden derlenmiştir. Her tablonun ve şeklin altında ilgili göstergenin kaynağı yer alır.</p>' +
      (Object.keys(KUL).length ? '<h3>Bu raporda kullanılan kaynaklar</h3><ul class="kent-kaynaklar">' + Object.keys(KUL).sort(function (a, b) { return a.localeCompare(b, 'tr'); }).map(function (k) { return '<li>' + esc(k) + (KUL[k] ? ': <a href="' + esc(KUL[k]) + '" target="_blank" rel="noopener">' + esc(KUL[k]) + '</a>' : '') + '</li>'; }).join('') + '</ul>' : '') +
      '<p>"Sıra", göstergenin 81 il içindeki sırasıdır; yönü tanımlı göstergelerde en iyi değer 1. sıradadır, diğerlerinde en yüksek değer 1. sıradadır. "TR = 100" sütunu il değerinin Türkiye değerine oranıdır (Türkiye = 100). Sayı türündeki göstergelerde il değerinin Türkiye toplamındaki payı verilir. Oran ve yüzde göstergelerinde değişim puan farkı olarak, diğerlerinde yüzde değişim olarak gösterilir.</p>' +
      '<p>Bu rapor Veri Köprüsü tarafından ' + tarih + ' tarihinde, yayımlanan son verilerle otomatik olarak üretilmiştir. Çevrim içi ve güncel sürüm: msabridogruyol.com/veri-koprusu/#/rapor/' + esc(il.slug) + '</p>' +
      '<p class="kent-imza">© ' + new Date().getFullYear() + ' Mustafa Sabri Doğruyol. Tüm hakları saklıdır. Atıf: Doğruyol, M. S. (' + new Date().getFullYear() + '). ' + esc(il.ad) + ' Kent Raporu. Veri Köprüsü.</p></section>';
    var arac = '<div class="kent-arac"><a class="btn btn--sm" href="#/il/' + esc(il.slug) + '">← ' + esc(il.ad) + ' profili</a><label class="fld-inline"><span>İl</span><select id="kent-il">' +
      VK.iller.map(function (x, i) { return '<option value="' + esc(x.slug) + '"' + (i === idx ? ' selected' : '') + '>' + esc(x.ad) + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn btn--sm vk-pdfbtn" type="button" id="kent-yazdir">PDF olarak kaydet / yazdır</button><span class="kent-arac__not">Açılan pencerede hedef olarak "PDF olarak kaydet"i seçin.</span></div>';
    kok.innerHTML = arac + '<div class="kent-belge">' + kapak + icindekiler + '<section class="kent-bolum" id="kb-ozet"><h2>Yönetici özeti</h2>' + ozet(il, idx) + '</section>' + govde + kaynak + '</div>';
    document.getElementById('kent-il').onchange = function () { location.hash = '#/rapor/' + this.value; };
    document.getElementById('kent-yazdir').onclick = function () {
      var eski = document.title; document.title = il.ad + ' Kent Raporu – Veri Köprüsü';
      I.olay('download', 'Kent raporu: ' + il.ad); window.print(); setTimeout(function () { document.title = eski; }, 1500);
    };
    // ilçe ve tarım tabloları ayrı dosyalardan gelir
    var ek = function (ad, p) { return p.then(function (h) { var el = kok.querySelector('[data-ek="' + ad + '"]'); if (el) el.outerHTML = h || ''; }); };
    var numarala = function () {
      // sonradan eklenen tablo, harita ve grafiklerle birlikte numaraları belge sırasına göre ver
      kok.querySelectorAll('.kent-g h4 > span').forEach(function (s, i) { s.textContent = 'Tablo ' + (i + 1) + ':'; });
      ['Grafik', 'Harita'].forEach(function (tur) {
        kok.querySelectorAll('.kent-sekil[data-tur="' + tur + '"] > figcaption > b').forEach(function (b, i) { b.textContent = tur + ' ' + (i + 1) + ':'; });
      });
    };
    numarala();
    Promise.all([ek('piramit', piramit(il)), ek('ilce', ilceTablosu(il)), ek('tarim', tarimTablosu(il))]).then(numarala);
    window.scrollTo(0, 0);
  }

  window.VKKent = { ciz: ciz };
})();
