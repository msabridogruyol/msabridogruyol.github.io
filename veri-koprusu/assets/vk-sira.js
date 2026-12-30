/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — İl ve ilçe sıralamaları
   Seçilen ilin (ya da ilçenin) her göstergedeki sırasını yıl yıl hesaplar ve sıranın nasıl değiştiğini gösterir.
     il   : Türkiye (81 il) ya da kendi coğrafi bölgesi içinde sıra
     ilçe : ilin ilçeleri içinde sıra; Türkiye geneli ilçe sırası (yalnızca son yıl) ayrı sütunda
   Sıra 1: yönü belli göstergelerde en iyi durumdaki birim ("yüksek iyi" ise en yüksek, "düşük iyi" ise en düşük değer);
   yönü belirsiz (nötr) göstergelerde en yüksek değer. Bu yüzden yalnızca yönü belli göstergelerde yükselme "iyileşme",
   düşüş "gerileme" diye renklendirilir; nötr göstergelerde değişim yalnızca "yükseldi / düştü" olarak gösterilir.
   Bir yıl, kapsamdaki birimlerin en az %75'inde veri varsa ve değerler yeterince ayrışıyorsa (en az 5 farklı değer) sıralanır.
   Nüfusa oranlama açıksa sıralar oranlanmış değerlerle hesaplanır (VK.values ve VK.ilceVals oranlı değer döndürür). */
(function () {
  'use strict';
  var I = window.VKI, VK = window.VK, esc = I.esc;
  var KOK = null, S = { k: 'tr', f: 'yon', t: '', q: '', s: 'degisim', g: null };
  function ds() { return I.ST.ds; }
  function temalar() { return I.ST.temalar || []; }
  function temaOf(kod) { var t = I.ST.temaOf && I.ST.temaOf[kod]; return t || null; }
  function fmtRank(r, n) { return r == null ? '—' : r + '<small>/' + n + '</small>'; }

  /* ---------- hesap ---------- */
  function ilKapsam(idx, k) {
    if (k === 'bolge') { var b = VK.iller[idx].bolge; return VK.iller.map(function (il, i) { return il.bolge === b ? i : -1; }).filter(function (i) { return i >= 0; }); }
    var a = []; for (var i = 0; i < 81; i++) a.push(i); return a;
  }
  function farkli(vals) { var u = {}, n = 0; vals.forEach(function (v) { if (v != null && !u[v]) { u[v] = 1; n++; } }); return n; }
  function ilSeri(g, idx, kapsam) {
    var ic = {}; kapsam.forEach(function (i) { ic[i] = 1; });
    var esik = Math.max(3, Math.ceil(kapsam.length * 0.75)), out = [];
    VK.years(ds(), g.kod).forEach(function (y) {
      var a = VK.values(ds(), g.kod, y); if (!a || a[idx] == null) return;
      var b = a.map(function (v, i) { return ic[i] ? v : null; }), n = b.filter(function (v) { return v != null; }).length;
      if (n < esik || farkli(b) < Math.min(5, n)) return;
      var rk = VK.ranks(b, g.yon);
      out.push({ y: y, r: rk.r[idx], n: rk.n, v: a[idx] });
    });
    return out;
  }
  function ilceSeri(g, det, ik, ilceN) {
    var esik = Math.max(3, Math.ceil(ilceN * 0.75)), out = [];
    VK.ilceYears(det, g.kod).forEach(function (y) {
      var m = VK.ilceVals(det, g.kod, y); if (!m || m[ik] == null) return;
      var vals = Object.keys(m).map(function (k) { return m[k]; }), n = vals.filter(function (v) { return v != null; }).length;
      if (n < esik || farkli(vals) < Math.min(5, n)) return;
      var rk = VK.ilceRanks(m, g.yon);
      out.push({ y: y, r: rk.r[ik], n: rk.n, v: m[ik] });
    });
    return out;
  }
  /* Bir göstergenin özet satırı: ilk ve son yıl, değişim (yukarı = sıra numarası küçüldü) ve sınıf */
  function satir(g, seri) {
    if (!seri.length) return null;
    var a = seri[0], b = seri[seri.length - 1], d = a.r - b.r;
    // farklı kapsam büyüklüklerinde karşılaştırılabilir olsun diye yüzdelik konum değişimi de tutulur
    var p = function (x) { return x.n > 1 ? (x.r - 1) / (x.n - 1) : 0; }, dp = p(a) - p(b);
    var yonlu = g.yon === 'yuksek_iyi' || g.yon === 'dusuk_iyi';
    var sinif = seri.length < 2 || d === 0 ? 'ayni' : yonlu ? (d > 0 ? 'iyi' : 'kotu') : (d > 0 ? 'yuk' : 'dus');
    var t = temaOf(g.kod);
    return { g: g, seri: seri, ilk: a, son: b, d: d, dp: dp, yonlu: yonlu, sinif: sinif, tema: t };
  }

  /* ---------- çizim ---------- */
  function spark(seri) {
    if (seri.length < 2) return '<span class="vk-sr-tek">tek yıl</span>';
    var W = 96, H = 26, P = 3, n = seri.length;
    var x = function (i) { return P + i * (W - 2 * P) / (n - 1); };
    var y = function (o) { var p = o.n > 1 ? (o.r - 1) / (o.n - 1) : 0; return P + p * (H - 2 * P); };
    var d = seri.map(function (o, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(o).toFixed(1); }).join('');
    var son = seri[n - 1];
    return '<svg class="vk-sr-spark" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' +
      '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + P + '" y2="' + P + '" class="vk-sr-ust"/>' +
      '<path d="' + d + '"/><circle cx="' + x(n - 1).toFixed(1) + '" cy="' + y(son).toFixed(1) + '" r="2.6"/></svg>';
  }
  function degisimHtml(r) {
    if (r.seri.length < 2) return '<span class="vk-sr-d is-ayni">—</span>';
    if (r.d === 0) return '<span class="vk-sr-d is-ayni" title="Değişmedi">=</span>';
    var ok = r.d > 0 ? '▲' : '▼', ad = { iyi: 'İyileşti', kotu: 'Geriledi', yuk: 'Yükseldi', dus: 'Düştü' }[r.sinif];
    return '<span class="vk-sr-d is-' + r.sinif + '" title="' + ad + ': ' + Math.abs(r.d) + ' sıra">' + ok + ' ' + Math.abs(r.d) + '</span>';
  }
  function detayGrafik(r, birimAd) {
    var s = r.seri, W = 640, H = 240, L = 44, R = 14, T = 16, B = 30;
    var nMax = Math.max.apply(null, s.map(function (o) { return o.n; }));
    var y0 = s[0].y, y1 = s[s.length - 1].y, span = Math.max(1, y1 - y0);
    var x = function (y) { return L + (s.length < 2 ? (W - L - R) / 2 : (y - y0) * (W - L - R) / span); };
    var y = function (rk) { return T + (nMax > 1 ? (rk - 1) / (nMax - 1) : 0) * (H - T - B); };
    var ticks = I.niceTicks ? I.niceTicks(1, nMax, 5) : [1, Math.round(nMax / 2), nMax];
    ticks = ticks.filter(function (t) { return t >= 1 && t <= nMax && Math.round(t) === t; }); if (ticks.indexOf(1) < 0) ticks.unshift(1);
    var yT = ticks.map(function (t) { return '<g class="vk-sr-gt"><line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text x="' + (L - 6) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + t + '</text></g>'; }).join('');
    var adim = Math.max(1, Math.ceil(s.length / 8));
    var xT = s.filter(function (o, i) { return i % adim === 0 || i === s.length - 1; }).map(function (o) { return '<text x="' + x(o.y) + '" y="' + (H - 8) + '" text-anchor="middle">' + o.y + '</text>'; }).join('');
    var d = s.map(function (o, i) { return (i ? 'L' : 'M') + x(o.y).toFixed(1) + ',' + y(o.r).toFixed(1); }).join('');
    var nok = s.map(function (o) {
      return '<g class="vk-sr-nok" tabindex="0"><circle cx="' + x(o.y).toFixed(1) + '" cy="' + y(o.r).toFixed(1) + '" r="4"/><circle class="vk-sr-hit" cx="' + x(o.y).toFixed(1) + '" cy="' + y(o.r).toFixed(1) + '" r="12"/>' +
        '<title>' + o.y + ': ' + o.r + '. sıra (' + o.n + ' ' + birimAd + ' içinde) · ' + VK.fmt(o.v, r.g) + (r.g.birim ? ' ' + r.g.birim : '') + '</title></g>';
    }).join('');
    return '<svg class="vk-sr-grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(r.g.ad) + ' sıralamasının yıllara göre değişimi">' +
      '<text x="4" y="12" class="vk-sr-ax">Sıra</text>' + yT + xT + '<path class="vk-sr-cizgi" d="' + d + '"/>' + nok + '</svg>';
  }

  /* ---------- görünüm ---------- */
  function git(deg) {
    var o = { k: S.k, f: S.f, t: S.t, s: S.s, g: S.g }; Object.keys(deg).forEach(function (k) { o[k] = deg[k]; });
    var q = {}; if (o.k !== 'tr') q.k = o.k; if (o.f !== 'yon') q.f = o.f; if (o.t) q.t = o.t; if (o.s !== 'degisim') q.s = o.s; if (o.g) q.g = o.g;
    I.ST.noScroll = true; I.setHash(KOK.dataset.yol, q);
  }
  function ciz(kok, o) {
    KOK = kok;
    var q = o.q || {}; S.k = q.k === 'bolge' ? 'bolge' : 'tr'; S.f = q.f === 'tum' ? 'tum' : 'yon'; S.t = q.t || ''; S.s = ['sira', 'ad', 'degisim'].indexOf(q.s) >= 0 ? q.s : 'degisim'; S.g = q.g || null;
    var idx = o.il, il = VK.iller[idx], ilce = o.ilce || null;
    kok.dataset.yol = 'siralama/' + il.slug + (ilce ? '/' + ilce.slug : '');
    if (!ilce) return Promise.resolve(icerik(kok, { tur: 'il', idx: idx, il: il }));
    kok.innerHTML = '<p class="vk-meta">İlçe verisi yükleniyor…</p>';
    return I.loadDetay(il.kod).then(function (det) { return icerik(kok, { tur: 'ilce', idx: idx, il: il, ilce: ilce, det: det }); });
  }

  function icerik(kok, c) {
    var ilceler = VK.ilceByPlaka[c.il.kod] || [];
    if (c.tur === 'ilce' && !c.det) { kok.innerHTML = '<header class="vk-hs-bas"><h1>' + esc(I.ilceAdi(c.ilce)) + ': sıralamalar</h1></header><p class="vk-none">' + esc(c.il.ad) + ' için ilçe verisi yüklenemedi. Sayfayı yenileyip tekrar deneyin ya da <a href="#/siralama/' + c.il.slug + '">il sıralamalarına</a> bakın.</p>'; return { ad: I.ilceAdi(c.ilce), n: 0 }; }
    var adBirim = c.tur === 'ilce' ? I.ilceAdi(c.ilce) : c.il.ad;
    var kapsamAd = c.tur === 'ilce' ? c.il.ad + ' ilçeleri' : S.k === 'bolge' ? c.il.bolge + ' Bölgesi' : 'Türkiye';
    var birimAd = c.tur === 'ilce' ? 'ilçe' : 'il';
    var gs, rows = [];
    if (c.tur === 'il') {
      var kapsam = ilKapsam(c.idx, S.k);
      gs = [];
      temalar().forEach(function (t) { t.gs.forEach(function (g) { if (gs.indexOf(g) < 0) gs.push(g); }); });
      gs.forEach(function (g) { var r = satir(g, ilSeri(g, c.idx, kapsam)); if (r) rows.push(r); });
    } else if (c.det) {
      gs = (ds().ilce_gostergeler || []);
      gs.forEach(function (g) {
        var r = satir(g, ilceSeri(g, c.det, c.ilce.kod, ilceler.length)); if (!r) return;
        r.tema = { ad: g.kategori || 'Genel', slug: '', renk: '#7D1D33' };
        if (!VK.oranK()) r.tr = VK.ilceTrSira(c.det, g.kod, c.ilce.kod);
        rows.push(r);
      });
    }
    // özet yalnızca yönü belli göstergelerden ve en az iki yılı olanlardan
    var yonlu = rows.filter(function (r) { return r.yonlu && r.seri.length > 1; });
    var say = { iyi: 0, kotu: 0, ayni: 0 }; yonlu.forEach(function (r) { say[r.sinif === 'iyi' ? 'iyi' : r.sinif === 'kotu' ? 'kotu' : 'ayni']++; });
    var enIyi = yonlu.filter(function (r) { return r.d > 0; }).sort(function (a, b) { return b.dp - a.dp; }).slice(0, 5);
    var enKotu = yonlu.filter(function (r) { return r.d < 0; }).sort(function (a, b) { return a.dp - b.dp; }).slice(0, 5);
    var ilk10 = yonlu.filter(function (r) { return r.son.r <= Math.max(1, Math.round(r.son.n * 0.125)); }).length;

    // süzme ve sıralama
    var temaSecenek = [];
    rows.forEach(function (r) { if (r.tema && !temaSecenek.some(function (t) { return t.ad === r.tema.ad; })) temaSecenek.push(r.tema); });
    var liste = rows.filter(function (r) { return (S.f === 'tum' || r.yonlu) && (!S.t || (r.tema && (r.tema.slug || r.tema.ad) === S.t)); });
    var qn = VK.norm ? VK.norm(S.q) : S.q.toLowerCase();
    if (qn) liste = liste.filter(function (r) { return (VK.norm ? VK.norm(r.g.ad) : r.g.ad.toLowerCase()).indexOf(qn) >= 0; });
    liste.sort(S.s === 'ad' ? function (a, b) { return a.g.ad.localeCompare(b.g.ad, 'tr'); }
      : S.s === 'sira' ? function (a, b) { return (a.son.r - 1) / Math.max(1, a.son.n - 1) - (b.son.r - 1) / Math.max(1, b.son.n - 1); }
      : function (a, b) { return Math.abs(b.dp) - Math.abs(a.dp) || b.seri.length - a.seri.length; });

    var ilSec = '<label class="vk-hs-il">İl <select id="sr-il">' + VK.iller.slice().sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); }).map(function (x) { return '<option value="' + x.slug + '"' + (x === c.il ? ' selected' : '') + '>' + esc(x.ad) + '</option>'; }).join('') + '</select></label>';
    var ilceSec = ilceler.length ? '<label class="vk-hs-il">İlçe <select id="sr-ilce"><option value="">İl geneli</option>' + ilceler.slice().sort(function (a, b) { return I.ilceAdi(a).localeCompare(I.ilceAdi(b), 'tr'); }).map(function (x) { return '<option value="' + x.slug + '"' + (c.ilce === x ? ' selected' : '') + '>' + esc(I.ilceAdi(x)) + '</option>'; }).join('') + '</select></label>' : '';
    var seg = function (ad, k, deger, etiket) { return '<button type="button" data-sr-' + ad + '="' + deger + '" aria-pressed="' + (k === deger) + '">' + etiket + '</button>'; };
    var kapsamSeg = c.tur === 'il' ? '<div class="vk-seg seg" role="group" aria-label="Sıralama kapsamı">' + seg('k', S.k, 'tr', 'Türkiye içinde') + seg('k', S.k, 'bolge', esc(c.il.bolge) + ' Bölgesi içinde') + '</div>' : '<span class="vk-sr-kapsam">' + esc(c.il.ad) + ' ilçeleri içinde (' + ilceler.length + ' ilçe)</span>';
    var oranNot = VK.oranK() ? '<p class="vk-sr-oran">Sıralar <strong>nüfusa oranlanmış</strong> değerlerle (' + esc(VK.oranEtiket()) + ') hesaplandı. Sayı ve tutar göstergelerinde büyük nüfuslu birimlerin öne çıkması bu sayede ortadan kalkar.</p>' : '';

    var ozet = yonlu.length ? '<div class="vk-sr-ozet">' +
      '<div class="vk-sr-kpi is-iyi"><b>' + say.iyi + '</b><span>göstergede sıra iyileşti</span></div>' +
      '<div class="vk-sr-kpi is-kotu"><b>' + say.kotu + '</b><span>göstergede sıra geriledi</span></div>' +
      '<div class="vk-sr-kpi"><b>' + say.ayni + '</b><span>göstergede değişmedi</span></div>' +
      '<div class="vk-sr-kpi"><b>' + ilk10 + '</b><span>göstergede ilk %12,5 içinde</span></div></div>' +
      '<div class="vk-sr-iki">' + hareketListe('En çok iyileşen', enIyi, 'iyi') + hareketListe('En çok gerileyen', enKotu, 'kotu') + '</div>' : '';

    var acik = S.g && rows.filter(function (r) { return r.g.kod === S.g; })[0];
    var detay = acik ? detayKutu(acik, c, birimAd, kapsamAd) : '';

    var tablo = liste.length ? '<div class="vk-tablewrap vk-sr-tw"><table class="vk-table vk-sr-tab"><thead><tr><th>Gösterge</th><th class="num">İlk yıl</th><th class="num">Son yıl</th><th class="num">Değişim</th><th>Seyir</th>' + (c.tur === 'ilce' && !VK.oranK() ? '<th class="num">Türkiye sırası</th>' : '') + '</tr></thead><tbody>' +
      liste.map(function (r) {
        return '<tr' + (acik === r ? ' class="is-sel"' : '') + '><td><button type="button" class="vk-sr-ad" data-sr-g="' + esc(r.g.kod) + '">' + esc(r.g.ad) + '</button>' +
          '<small class="vk-sr-alt">' + esc(r.tema ? r.tema.ad : '') + (r.yonlu ? ' · ' + (r.g.yon === 'yuksek_iyi' ? 'yüksek iyi' : 'düşük iyi') : ' · yönsüz') + '</small></td>' +
          '<td class="num">' + fmtRank(r.ilk.r, r.ilk.n) + '<small class="vk-sr-y">' + r.ilk.y + '</small></td>' +
          '<td class="num">' + fmtRank(r.son.r, r.son.n) + '<small class="vk-sr-y">' + r.son.y + '</small></td>' +
          '<td class="num">' + degisimHtml(r) + '</td><td>' + spark(r.seri) + '</td>' +
          (c.tur === 'ilce' && !VK.oranK() ? '<td class="num">' + (r.tr ? fmtRank(r.tr.r, r.tr.n) + '<small class="vk-sr-y">' + r.tr.y + '</small>' : '—') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>' : '<p class="vk-none">Bu seçimde sıralanabilecek gösterge yok.' + (S.f === 'yon' ? ' "Tüm göstergeler"i seçmeyi deneyin.' : '') + '</p>';

    kok.innerHTML =
      '<header class="vk-hs-bas"><h1>' + esc(adBirim) + ': sıralamalar</h1>' +
      '<p>' + esc(adBirim) + ' her göstergede ' + esc(kapsamAd) + ' içinde kaçıncı sırada ve bu sıra yıllar içinde nasıl değişti? Yönü belli göstergelerde (ör. okullaşma oranı yüksek, bebek ölüm hızı düşük olması iyi) sıranın yükselmesi iyileşme, düşmesi gerileme demektir.</p></header>' +
      '<div class="vk-hs-kontrol">' + ilSec + ilceSec + kapsamSeg + '</div>' + oranNot + ozet + detay +
      '<div class="vk-sr-suz">' +
      '<div class="vk-seg seg" role="group" aria-label="Göstergeler">' + seg('f', S.f, 'yon', 'Yönü belli göstergeler') + seg('f', S.f, 'tum', 'Tüm göstergeler') + '</div>' +
      '<label class="vk-hs-il">Tema <select id="sr-tema"><option value="">Tümü</option>' + temaSecenek.map(function (t) { var v = t.slug || t.ad; return '<option value="' + esc(v) + '"' + (S.t === v ? ' selected' : '') + '>' + esc(t.ad) + '</option>'; }).join('') + '</select></label>' +
      '<label class="vk-hs-il">Sırala <select id="sr-sort"><option value="degisim"' + (S.s === 'degisim' ? ' selected' : '') + '>En çok değişen</option><option value="sira"' + (S.s === 'sira' ? ' selected' : '') + '>Son sıraya göre</option><option value="ad"' + (S.s === 'ad' ? ' selected' : '') + '>Ada göre</option></select></label>' +
      '<input type="search" id="sr-ara" class="vk-sr-ara" placeholder="Gösterge ara" aria-label="Gösterge ara" value="' + esc(S.q) + '">' +
      '<button type="button" class="btn btn--sm" id="sr-csv">CSV indir</button></div>' +
      '<p class="vk-meta vk-sr-say">' + liste.length + ' gösterge' + (rows.length !== liste.length ? ' (toplam ' + rows.length + ')' : '') + '. Göstergenin adına tıklayarak yıllara göre sıra grafiğini açın.</p>' + tablo +
      '<aside class="vk-card vk-hs-not"><h3>Nasıl hesaplanıyor?</h3><ul>' +
      '<li><b>Sıra 1</b>, yönü belli göstergelerde en iyi durumdaki ' + birimAd + 'dir; yönsüz göstergelerde en yüksek değere sahip ' + birimAd + 'dir.</li>' +
      '<li>Bir yıl, ' + esc(kapsamAd) + ' içindeki ' + birimAd + 'lerin en az %75\'inde veri varsa sıralanır. Bu yüzden yıllar arasında sıralanan ' + birimAd + ' sayısı biraz değişebilir; sayı her sıranın yanında yazılıdır.</li>' +
      '<li><b>Değişim</b>, ilk ve son sıralanabilen yıl arasındaki farktır. "En çok değişen" sıralaması, kapsam büyüklüğündeki farkları dengelemek için yüzdelik konumdaki değişime göre yapılır.</li>' +
      '<li>Sayı ve tutar göstergelerinde (öğrenci sayısı, mevduat gibi) sıra büyük ölçüde nüfusu yansıtır. Üst çubuktaki <b>Nüfusa oranla</b> seçimiyle bu göstergeleri kişi başına ya da 1.000 kişide değerlere çevirebilirsiniz.</li>' +
      (c.tur === 'ilce' ? '<li>İlçelerin Türkiye geneli sırası yalnızca en son yıl için hesaplanır ve nüfusa oranlama açıkken gösterilmez.</li>' : '') +
      '</ul></aside>';
    bagla(kok, c, liste, kapsamAd, birimAd);
    return { ad: adBirim, kapsam: kapsamAd, n: rows.length };
  }
  function hareketListe(baslik, l, sinif) {
    return '<div class="vk-card vk-sr-hl"><h3>' + baslik + '</h3>' + (l.length ? '<ol>' + l.map(function (r) {
      return '<li><button type="button" class="vk-sr-ad" data-sr-g="' + esc(r.g.kod) + '">' + esc(r.g.ad) + '</button><span class="vk-sr-d is-' + sinif + '">' + r.ilk.r + ' → ' + r.son.r + '</span><small>' + r.ilk.y + '–' + r.son.y + ', ' + r.son.n + ' içinde</small></li>';
    }).join('') + '</ol>' : '<p class="vk-meta">Yok.</p>') + '</div>';
  }
  function detayKutu(r, c, birimAd, kapsamAd) {
    var ek = r.g.birim ? ' ' + esc(r.g.birim) : '';
    var t = r.tema && r.tema.slug ? '<a class="btn btn--sm" href="#/tema/' + r.tema.slug + '?g=' + encodeURIComponent(r.g.kod) + '">Haritada gör</a>' : '';
    return '<section class="vk-card vk-sr-detay" id="sr-detay" aria-label="' + esc(r.g.ad) + '"><div class="vk-sr-dbas"><div><h2>' + esc(r.g.ad) + '</h2><p class="vk-meta">' + esc(kapsamAd) + ' içinde sıra · ' +
      (r.yonlu ? (r.g.yon === 'yuksek_iyi' ? 'yüksek değer iyi' : 'düşük değer iyi') : 'yönsüz gösterge: 1. sıra en yüksek değer') + (r.g.kaynak ? ' · Kaynak: ' + esc(r.g.kaynak) : '') + '</p></div>' +
      '<div class="vk-sr-dbtn">' + t + '<button type="button" class="btn btn--sm" data-sr-kapat>Kapat</button></div></div>' + detayGrafik(r, birimAd) +
      '<div class="vk-tablewrap"><table class="vk-table vk-sr-ytab"><thead><tr><th>Yıl</th><th class="num">Değer</th><th class="num">Sıra</th><th class="num">Önceki yıla göre</th></tr></thead><tbody>' +
      r.seri.slice().reverse().map(function (o, i, a) { var on = a[i + 1], d = on ? on.r - o.r : 0;
        return '<tr><td>' + o.y + '</td><td class="num">' + VK.fmt(o.v, r.g) + ek + '</td><td class="num">' + fmtRank(o.r, o.n) + '</td><td class="num">' + (on ? (d === 0 ? '=' : '<span class="vk-sr-d is-' + (r.yonlu ? (d > 0 ? 'iyi' : 'kotu') : (d > 0 ? 'yuk' : 'dus')) + '">' + (d > 0 ? '▲ ' : '▼ ') + Math.abs(d) + '</span>') : '—') + '</td></tr>'; }).join('') +
      '</tbody></table></div></section>';
  }
  function bagla(kok, c, liste, kapsamAd, birimAd) {
    var $ = function (s) { return kok.querySelector(s); };
    $('#sr-il').onchange = function () { I.ST.noScroll = true; I.setHash('siralama/' + this.value, S.k !== 'tr' ? { k: S.k } : null); };
    if ($('#sr-ilce')) $('#sr-ilce').onchange = function () { I.ST.noScroll = true; I.setHash('siralama/' + c.il.slug + (this.value ? '/' + this.value : ''), null); };
    kok.querySelectorAll('[data-sr-k]').forEach(function (b) { b.onclick = function () { git({ k: b.dataset.srK }); }; });
    kok.querySelectorAll('[data-sr-f]').forEach(function (b) { b.onclick = function () { git({ f: b.dataset.srF }); }; });
    $('#sr-tema').onchange = function () { git({ t: this.value }); };
    $('#sr-sort').onchange = function () { git({ s: this.value }); };
    var ara = $('#sr-ara'), zam = null;
    ara.oninput = function () { clearTimeout(zam); var v = ara.value; zam = setTimeout(function () { S.q = v; icerik(kok, c); var a = kok.querySelector('#sr-ara'); a.focus(); a.setSelectionRange(v.length, v.length); }, 250); };
    kok.querySelectorAll('[data-sr-g]').forEach(function (b) { b.onclick = function () { git({ g: b.dataset.srG }); setTimeout(function () { var d = document.getElementById('sr-detay'); if (d) d.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 80); }; });
    var kp = $('[data-sr-kapat]'); if (kp) kp.onclick = function () { git({ g: null }); };
    $('#sr-csv').onclick = function () {
      var bas = ['Gösterge', 'Tema', 'Yön', 'Birim', 'Kapsam'], yillar = {};
      liste.forEach(function (r) { r.seri.forEach(function (o) { yillar[o.y] = 1; }); });
      var ys = Object.keys(yillar).sort();
      var satirlar = [bas.concat(ys.map(function (y) { return y + ' sıra'; })).map(I.csvCell).join(';')];
      liste.forEach(function (r) {
        var m = {}; r.seri.forEach(function (o) { m[o.y] = o.r + '/' + o.n; });
        satirlar.push([r.g.ad, r.tema ? r.tema.ad : '', r.g.yon || 'notr', r.g.birim || '', kapsamAd].concat(ys.map(function (y) { return m[y] || ''; })).map(I.csvCell).join(';'));
      });
      I.download('siralama-' + (c.tur === 'ilce' ? c.ilce.slug : c.il.slug) + (c.tur === 'il' && S.k === 'bolge' ? '-bolge' : '') + (VK.oranK() ? '-nufusa-oranli' : '') + '.csv', satirlar.join('\n'));
    };
  }

  window.VKSira = { ciz: ciz };
})();
