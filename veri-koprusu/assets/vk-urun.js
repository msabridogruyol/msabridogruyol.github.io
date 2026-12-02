/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — Ürün profilleri (#/urun/<ürün>) ve ürün dizini (#/urunler)
   İki kaynak birleştirilir:
     1) Yayımlanan il göstergeleri (trm_uretim_*): 81 il, yıllık seri → Türkiye eğilimi, il sıralaması ve değişim
     2) TÜİK MEDAS bitkisel üretim tabloları (veri/otomatik/tuik_medas_*): son yıl, il ve ilçe, çeşit kırılımı
        (ör. Elma: Golden, Starking, Amasya…). Yalnızca MEDAS'ta bulunan ürünler (avokado, kivi…) tek yıllık profille gösterilir.
   Ürün eşleştirmesi ad üzerinden yapılır: MEDAS kalemi, adında ürün adını tam kelime olarak içeren en uzun ürüne bağlanır;
   yeşil ot / silajlık / hasıl gibi yem kalemleri ana ürüne katılmaz. */
(function () {
  'use strict';
  var I = window.VKI, VK = window.VK, esc = I.esc, nf = I.nf;
  var BORDO = '#7D1D33';
  var GRUP_RENK = { 'Tarla ürünleri': '#6b8e23', 'Meyve ve bahçe ürünleri': '#c0392b', 'Sebzeler': '#2e8b57', 'Hayvancılık': '#8d5a2b' };
  // hayvancılık profilleri: yayımlanan il göstergeleri (kod → ad, birim, MEDAS adı); büyükbaş ve küçükbaş türlere ayrılır
  var HAYVAN = [
    ['trm_buyukbas_hayvan_sayisi', 'Büyükbaş hayvan', 'baş', 'Büyükbaş hayvan sayısı', ['trm_sigir_sayisi', 'trm_manda_sayisi']],
    ['trm_kucukbas_hayvan_sayisi', 'Küçükbaş hayvan', 'baş', 'Küçükbaş hayvan sayısı', ['trm_koyun_sayisi', 'trm_keci_sayisi']],
    ['trm_sigir_sayisi', 'Sığır', 'baş', 'Sığır sayısı'], ['trm_manda_sayisi', 'Manda', 'baş', 'Manda sayısı'],
    ['trm_koyun_sayisi', 'Koyun', 'baş', 'Koyun sayısı'], ['trm_keci_sayisi', 'Keçi', 'baş', 'Keçi sayısı'],
    ['trm_et_tavugu_sayisi', 'Et tavuğu', 'adet', 'Et tavuğu sayısı'], ['cip_hyv_gk1696800_o32507', 'Yumurta tavuğu', 'adet', 'Yumurta tavuğu sayısı'],
    ['trm_aricilik_yapan_isletme_sayi', 'Arıcılık', 'işletme', 'Arıcılık yapan işletme sayısı']
  ];
  var YEM = /yeşil ot|silajlık|hasıl|\(ot\)/i;

  function slugU(s) { return VK.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function ds() { return I.ST.ds; }
  function ilAd(i) { return VK.iller[i].ad; }
  function ton(v, b) { b = b || 'ton'; return v >= 1e6 ? nf(v / 1e6, 2) + ' milyon ' + b : v >= 1e4 ? nf(v / 1e3, 0) + ' bin ' + b : nf(v, 0) + ' ' + b; }
  function pay(v, t) { return t ? '%' + nf(v / t * 100, v / t < 0.01 ? 2 : 1) : '—'; }

  /* ---------------------------------------------------------- ürün listesi */
  var LISTE = null, MED = null;
  function medasYukle() {
    if (MED) return MED;
    MED = Promise.all([I.loadTarimKat()].concat(VK.iller.map(function (il) { return I.loadTarim(il.kod).catch(function () { return null; }); }))).then(function (r) {
      return { kat: r[0], iller: r.slice(1) };
    }).catch(function () { MED = null; return null; });
    return MED;
  }
  function listeKur(kat) {
    if (LISTE && LISTE.kat === !!kat) return LISTE.l;
    var l = [], by = {};
    (ds().gostergeler || []).forEach(function (g) {
      if (!/^trm_uretim_/.test(g.kod) || !VK.years(ds(), g.kod).length) return;
      var ad = g.ad.replace(/\s+üretimi$/i, ''), u = { slug: slugU(ad), ad: ad, n: VK.norm(ad), grup: g.alttema || 'Tarla ürünleri', g: g, gi: 'trm_ilce_uretim_' + g.kod.slice(11), medas: [] };
      by[u.slug] = u; l.push(u);
    });
    var byKod = {}; (ds().gostergeler || []).forEach(function (g) { byKod[g.kod] = g; });
    HAYVAN.forEach(function (h) {
      var g = byKod[h[0]]; if (!g || !VK.years(ds(), g.kod).length) return;
      var u = { slug: slugU(h[1]), ad: h[1], n: VK.norm(h[1]), grup: 'Hayvancılık', g: g, birim: h[2], hayvan: true, medasAd: h[3], turler: (h[4] || []).map(function (k) { return byKod[k]; }).filter(Boolean), medas: [] };
      by[u.slug] = u; l.push(u);
    });
    if (kat) {
      kat.kodlar.forEach(function (x, i) { if (x.g !== 'H') return; var u = l.filter(function (u) { return u.hayvan && VK.norm(u.medasAd) === VK.norm(x.a); })[0]; if (u) u.medas.push(i); });
      var bas = l.filter(function (u) { return !u.hayvan; }).sort(function (a, b) { return b.n.length - a.n.length; });
      var kel = function (metin, k) { return (' ' + metin.replace(/[()]/g, ' ') + ' ').indexOf(' ' + k.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim() + ' ') >= 0; };
      var kalan = {};
      kat.kodlar.forEach(function (x, i) {
        if (['T', 'M', 'S'].indexOf(x.g) < 0 || x.b !== 'Ton') return;
        var n = VK.norm(x.a);
        var u = bas.filter(function (u) { return kel(n, u.n) && (!YEM.test(x.a) || YEM.test(u.ad)); })[0];
        if (u) { u.medas.push(i); if (!u.grupM) u.grupM = kat.gruplar[x.g]; return; }
        if (YEM.test(x.a)) return;
        var temel = x.a.replace(/\s*\(.*\)\s*$/, '').trim(), s = slugU(temel);
        if (!kalan[s]) { kalan[s] = { slug: s, ad: temel, n: VK.norm(temel), grup: kat.gruplar[x.g], g: null, gi: null, medas: [] }; }
        kalan[s].medas.push(i);
      });
      Object.keys(kalan).forEach(function (s) { if (!by[s]) { by[s] = kalan[s]; l.push(kalan[s]); } });
      l.forEach(function (u) { if (u.grupM && !/ürün|sebze/i.test(u.grup)) u.grup = u.grupM; });
    }
    l.sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); });
    LISTE = { kat: !!kat, l: l };
    return l;
  }

  /* ---------------------------------------------------------- veri */
  function seriTr(u) {
    if (!u.g) return [];
    return VK.years(ds(), u.g.kod).map(function (y) { var t = VK.turkiye(ds(), u.g, y); return t && t.v ? { y: y, v: t.v } : null; }).filter(Boolean);
  }
  function ilDegerleri(u, med) {
    // önce yayımlanan il göstergesi (son yıl), yoksa MEDAS il toplamları
    if (u.g) {
      var ys = VK.years(ds(), u.g.kod), y = ys[ys.length - 1], a = VK.values(ds(), u.g.kod, y);
      if (a) return { y: y, a: a.slice(), kaynak: 'gosterge' };
    }
    if (!med || !u.medas.length) return null;
    var a = VK.iller.map(function (il, i) {
      var d = med.iller[i]; if (!d || !d.il) return null;
      var t = 0, var_ = false; u.medas.forEach(function (k) { var v = d.il[k]; if (v != null) { t += v; var_ = true; } });
      return var_ ? t : 0;
    });
    return { y: med.kat.yil, a: a, kaynak: 'medas' };
  }
  function ilceDegerleri(u, med) {
    if (!med || !u.medas.length) return null;
    var out = [];
    med.iller.forEach(function (d) {
      if (!d || !d.ilce) return;
      Object.keys(d.ilce).forEach(function (k) {
        var x = VK.ilceByKod[+k]; if (!x) return;
        var t = 0; u.medas.forEach(function (i) { t += d.ilce[k][i] || 0; });
        if (t > 0) out.push({ x: x, v: t });
      });
    });
    return out.sort(function (a, b) { return b.v - a.v; });
  }
  function cesitler(u, med) {
    if (!med || u.medas.length < 2) return [];
    return u.medas.map(function (i) {
      var t = 0; med.iller.forEach(function (d) { if (d && d.il && d.il[i]) t += d.il[i]; });
      return { ad: med.kat.kodlar[i].a, v: t };
    }).filter(function (c) { return c.v > 0; }).sort(function (a, b) { return b.v - a.v; });
  }

  /* ---------------------------------------------------------- görseller */
  function harita(a, renk, B) {
    var m = I.ST.map; if (!m) return '';
    var v = a.filter(function (x) { return x > 0; }).sort(function (p, q) { return p - q; }), br = [];
    for (var k = 1; k < 5; k++) { var i = (v.length - 1) * k / 5, lo = Math.floor(i); if (v.length) br.push(v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo)); }
    var cols = [0.16, 0.34, 0.54, 0.74, 0.95].map(function (t) { return I.mixHex('#f4f5f7', renk, t); });
    var sinif = function (x) { if (!(x > 0)) return -1; var k = 0; while (k < br.length && x > br[k]) k++; return k; };
    var yol = m.iller.map(function (x, i) { var c = sinif(a[i]); return '<path d="' + x.d + '" fill="' + (c < 0 ? '#e9eaee' : cols[c]) + '"><title>' + esc(ilAd(i)) + ': ' + (a[i] > 0 ? ton(a[i], B) : 'kayıt yok') + '</title></path>'; }).join('');
    var ed = v.length ? [v[0]].concat(br, [v[v.length - 1]]) : [];
    return '<div class="kent-harita"><svg viewBox="' + m.viewBox + '" role="img" aria-label="İllere göre üretim haritası">' + yol + '</svg></div>' +
      (ed.length ? '<div class="kent-lejant">' + cols.map(function (c, k) { return '<span><i style="background:' + c + '"></i>' + nf(ed[k], 0) + '–' + nf(ed[k + 1], 0) + '</span>'; }).join('') + '<span><i class="yok"></i>Kayıt yok</span></div>' : '');
  }
  function cubuk(rows, renk, toplam) {
    if (!rows.length) return '';
    var W = 640, sol = 190, sag = 120, sat = 22, H = rows.length * sat + 6, mx = rows[0].v || 1;
    return '<svg class="kent-cubuk" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sıralama">' + rows.map(function (r, i) {
      var y = 3 + i * sat, w = Math.max(1.5, r.v / mx * (W - sol - sag));
      return '<text class="a" x="' + (sol - 8) + '" y="' + (y + 14) + '" text-anchor="end">' + esc(r.ad.length > 30 ? r.ad.slice(0, 29) + '…' : r.ad) + '</text>' +
        '<rect x="' + sol + '" y="' + (y + 3) + '" width="' + w.toFixed(1) + '" height="' + (sat - 7) + '" rx="3" fill="' + renk + '"/>' +
        '<text class="d" x="' + (sol + w + 6).toFixed(1) + '" y="' + (y + 14) + '">' + nf(r.v, 0) + (toplam ? ' (' + pay(r.v, toplam) + ')' : '') + '</text>';
    }).join('') + '</svg>';
  }
  function cizgi(s, renk, B) {
    if (s.length < 2) return '';
    var W = 560, H = 220, m = { l: 62, r: 60, t: 12, b: 26 }, vs = s.map(function (o) { return o.v; });
    var mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), pad = (mx - mn) * 0.12 || mx * 0.1, lo = Math.max(0, mn - pad);
    var tk = I.niceTicks(lo, mx + pad, 4); lo = tk[0]; var hi = tk[tk.length - 1];
    var kisa = function (t) { return t >= 1e6 ? nf(t / 1e6, t >= 1e7 ? 0 : 2) + ' mn' : t >= 1e3 ? nf(t / 1e3, 0) + ' bin' : nf(t, 0); };
    var X = function (y) { return m.l + (y - s[0].y) / (s[s.length - 1].y - s[0].y) * (W - m.l - m.r); }, Y = function (v) { return m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b); };
    var d = s.map(function (o, i) { return (i ? 'L' : 'M') + X(o.y).toFixed(1) + ',' + Y(o.v).toFixed(1); }).join('');
    var her = Math.ceil(s.length / 8), sonX = X(s[s.length - 1].y);
    return '<svg class="kent-cizgi" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Türkiye üretimi">' +
      tk.map(function (t) { return '<line class="iz" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(t) + '" y2="' + Y(t) + '"/><text class="e" x="' + (m.l - 7) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + (t >= 1e6 ? nf(t / 1e6, 1) + ' mn' : t >= 1e3 ? nf(t / 1e3, 0) + ' bin' : nf(t, 0)) + '</text>'; }).join('') +
      s.map(function (o, i) { var son = i === s.length - 1; return (i % her && !son) || (!son && sonX - X(o.y) < 30) ? '' : '<text class="e" x="' + X(o.y) + '" y="' + (H - 7) + '" text-anchor="middle">' + o.y + '</text>'; }).join('') +
      '<path d="M' + X(s[0].y) + ',' + Y(lo) + d.slice(1).replace(/^/, 'L') + 'L' + sonX + ',' + Y(lo) + 'Z" fill="' + renk + '" opacity=".12"/>' +
      '<path d="' + d + '" fill="none" stroke="' + renk + '" stroke-width="2.6"/>' +
      s.map(function (o, i) { return '<circle cx="' + X(o.y).toFixed(1) + '" cy="' + Y(o.v).toFixed(1) + '" r="' + (i === s.length - 1 ? 4 : 2.2) + '" fill="' + renk + '"><title>' + o.y + ': ' + ton(o.v, B) + '</title></circle>'; }).join('') +
      '<text class="s" x="' + (sonX + 7) + '" y="' + (Y(s[s.length - 1].v) + 4) + '" fill="' + renk + '">' + kisa(s[s.length - 1].v) + '</text></svg>';
  }
  function sekil(baslik, ic, not) { return ic ? '<figure class="kent-sekil">' + ic + '<figcaption>' + esc(baslik) + (not ? '<span>' + esc(not) + '</span>' : '') + '</figcaption></figure>' : ''; }
  function kutular(k) { return '<div class="kent-kutular kent-kutular--dik">' + k.filter(Boolean).map(function (x) { return '<div class="vk-pir-kutu"><span>' + esc(x[0]) + '</span><strong>' + x[1] + '</strong>' + (x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>'; }

  /* ---------------------------------------------------------- ürün profili */
  var KAYNAK = '<p class="kent-kaynak">Kaynak: <a href="https://biruni.tuik.gov.tr/medas/" target="_blank" rel="noopener">TÜİK Bitkisel Üretim İstatistikleri (MEDAS)</a>. Türkiye değeri il toplamıdır.</p>';
  function profil(kok, slug) {
    kok.innerHTML = '<p class="vk-meta">Ürün bilgileri yükleniyor…</p>';
    return medasYukle().then(function (med) {
      var l = listeKur(med && med.kat), u = l.filter(function (x) { return x.slug === slug; })[0];
      if (!u) { kok.innerHTML = '<p class="vk-none">Bu ürün bulunamadı. <a href="#/urunler">Bütün ürünler</a></p>'; return null; }
      var B = u.birim || 'ton', H = !!u.hayvan, T = function (v) { return ton(v, B); }, ADK = u.ad.toLocaleLowerCase('tr'), renk = GRUP_RENK[u.grup] || BORDO, s = seriTr(u), il = ilDegerleri(u, med), ilce = ilceDegerleri(u, med), ces = cesitler(u, med);
      if (!il) { kok.innerHTML = '<p class="vk-none">' + esc(u.ad) + ' için il verisi yok.</p>'; return u; }
      var a = il.a, top = 0, n = 0; a.forEach(function (v) { if (v > 0) { top += v; n++; } });
      var son = s.length ? s[s.length - 1] : null, trTop = son && son.y === il.y ? son.v : top;
      var sirali = a.map(function (v, i) { return { i: i, v: v }; }).filter(function (r) { return r.v > 0; }).sort(function (p, q) { return q.v - p.v; });
      var bes = sirali.slice(0, 5).reduce(function (t, r) { return t + r.v; }, 0);
      var y10 = s.filter(function (o) { return son && o.y <= son.y - 10; }).pop() || s[0], d10 = son && y10 && y10 !== son && y10.v ? (son.v - y10.v) / y10.v * 100 : null;
      var ilceTop = ilce ? ilce.reduce(function (t, r) { return t + r.v; }, 0) : 0;
      // giriş cümlesi
      var c = [];
      // hayvan sayılarında içinde bulunulan yıl Haziran sayımıdır (Aralık değeri henüz yayımlanmamıştır)
      var yilAd = H && il.y >= new Date().getFullYear() ? il.y + ' Haziran sayımında' : il.y + ' yılında';
      c.push((H ? 'Türkiye\'de ' + yilAd + ' ' + (B === 'işletme' ? 'arıcılık yapan ' + T(trTop) + ' bulunmaktadır' : T(trTop) + ' ' + ADK + ' bulunmaktadır') : 'Türkiye\'de ' + il.y + ' yılında ' + T(trTop) + ' ' + ADK + ' üretilmiştir') + (d10 != null ? '; ' + (H ? 'sayı' : 'üretim') + ' ' + y10.y + ' yılına göre %' + nf(Math.abs(d10), 1) + ' ' + (d10 >= 0 ? 'artmıştır' : 'azalmıştır') : '') + '.');
      if (sirali.length) c.push((H ? 'En çok bulunduğu il ' : 'En çok üreten il ') + ilAd(sirali[0].i) + ' (Türkiye ' + (H ? 'toplamındaki' : 'üretimindeki') + ' payı ' + pay(sirali[0].v, top) + ')' + (sirali.length > 5 ? '; ilk beş ilin toplam payı ' + pay(bes, top) : '') + '. ' + (H ? (ilce && ilce.length ? n + ' il ve ' + ilce.length + ' ilçede kayıt bulunmaktadır.' : n + ' ilde kayıt bulunmaktadır.') : 'Ürün ' + n + ' ilde' + (ilce && ilce.length ? ' ve ' + ilce.length + ' ilçede' : '') + ' üretilmektedir.'));
      if (ilce && ilce.length) c.push('İlçeler arasında ilk sırada ' + I.ilceAdi(ilce[0].x) + ' yer alır (' + ilAd(ilce[0].x.plaka - 1) + ', ilçeler toplamındaki payı ' + pay(ilce[0].v, ilceTop) + ').');
      // bölgeler
      var bol = {}; a.forEach(function (v, i) { if (v > 0) { var b = VK.iller[i].bolge; bol[b] = (bol[b] || 0) + v; } });
      var bolL = Object.keys(bol).map(function (b) { return { ad: b, v: bol[b] }; }).sort(function (p, q) { return q.v - p.v; });
      // 5 yıllık il değişimi (yalnızca gösterge serisi olan ürünlerde)
      var y5 = null, a5 = null;
      if (u.g && il.kaynak === 'gosterge') { var ys = VK.years(ds(), u.g.kod).filter(function (y) { return y <= il.y - 5; }); y5 = ys[ys.length - 1]; a5 = y5 ? VK.values(ds(), u.g.kod, y5) : null; }
      var tablo = '<div class="kent-tablo-kay"><table class="kent-tablo"><thead><tr><th>Sıra</th><th>İl</th><th>' + (H ? 'Sayı' : 'Üretim') + ' (' + B + ', ' + il.y + ')</th><th>Türkiye içindeki pay</th>' + (a5 ? '<th>' + y5 + '–' + il.y + ' değişim</th>' : '') + '</tr></thead><tbody>' +
        sirali.slice(0, 25).map(function (r, k) {
          var d = a5 && a5[r.i] ? (r.v - a5[r.i]) / a5[r.i] * 100 : null;
          return '<tr><td>' + (k + 1) + '</td><td><a href="#/il/' + VK.iller[r.i].slug + '">' + esc(ilAd(r.i)) + '</a></td><td><b>' + nf(r.v, 0) + '</b></td><td>' + pay(r.v, top) + '</td>' + (a5 ? '<td>' + (d == null ? '—' : (d > 0 ? '+' : '') + nf(d, 0) + '%') + '</td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div>' + (sirali.length > 25 ? '<p class="kent-kaynak">İlk 25 il gösterilmiştir; üretim yapan il sayısı ' + n + '.</p>' : '');
      var benzer = l.filter(function (x) { return x.grup === u.grup && x !== u; });
      var h = '<div class="kent-arac"><a class="btn btn--sm" href="#/urunler">← Bütün ürünler</a><label class="fld-inline"><span>Ürün</span><select id="urun-sec">' +
        l.map(function (x) { return '<option value="' + x.slug + '"' + (x === u ? ' selected' : '') + '>' + esc(x.ad) + '</option>'; }).join('') + '</select></label>' +
        '<button class="btn btn--sm vk-pdfbtn" type="button" id="urun-yazdir">PDF olarak kaydet / yazdır</button>' + (u.g ? '<a class="btn btn--sm" href="#/tema/' + (I.ST.temalar.filter(function (t) { return t.ad === u.g.kategori; })[0] || { slug: 'tarim' }).slug + '?g=' + encodeURIComponent(u.g.kod) + '">Haritada aç</a>' : '') + '</div>';
      // tanıtım alanı: fotoğraf + kısa tanıtım (Vikipedi) + kimlik kartı (Wikidata ve sitenin verisi)
      var kim = [
        ['Grup', esc(u.grup)],
        [(H ? 'Türkiye toplamı (' : 'Türkiye üretimi (') + il.y + ')', T(trTop) + (d10 != null ? ' <small>(' + y10.y + '–' + son.y + ': ' + (d10 >= 0 ? '+' : '') + nf(d10, 1) + '%)</small>' : '')],
        sirali.length ? [H ? 'En çok bulunduğu il' : 'En çok üreten il', '<a href="#/il/' + VK.iller[sirali[0].i].slug + '">' + esc(ilAd(sirali[0].i)) + '</a> <small>(' + pay(sirali[0].v, top) + ')</small>'] : null,
        ['İlk 5 ilin payı', pay(bes, top)],
        [H ? 'Kayıt bulunan il / ilçe' : 'Üretilen il / ilçe', n + (ilce ? ' / ' + ilce.length : '') + ' <small>(81 il, 973 ilçe)</small>'],
        ilce && ilce.length ? [H ? 'En çok bulunduğu ilçe' : 'En çok üreten ilçe', '<a href="#/il/' + VK.byKod[ilce[0].x.plaka].slug + '/' + ilce[0].x.slug + '">' + esc(I.ilceAdi(ilce[0].x)) + '</a> <small>(' + esc(ilAd(ilce[0].x.plaka - 1)) + ')</small>'] : null,
        bolL.length ? ['En çok ' + (H ? 'bulunduğu' : 'üretildiği') + ' bölge', esc(bolL[0].ad) + ' <small>(' + pay(bolL[0].v, top) + ')</small>'] : null,
        s.length > 1 ? ['Veri dönemi', s[0].y + '–' + son.y] : ['Veri yılı', String(il.y)]
      ].filter(Boolean);
      var kimHtml = function (ek) { return '<dl class="vk-kimlik">' + ek.concat(kim).map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>'; };
      var kap = { tur: 'Ürün Raporu', baslik: u.ad, alt: u.grup + ' · Türkiye geneli, iller' + (ilce && ilce.length ? ', ilçeler' : '') + ' ve bölgeler', renk: renk, donem: s.length > 1 ? s[0].y + '–' + son.y : String(il.y), yil: il.y, harita: { a: a }, etiket: u.grup, adres: '#/urun/' + u.slug,
        hakkinda: u.ad + ' için Türkiye ' + (H ? 'toplamı' : 'üretimi') + ', en çok ' + (H ? 'bulunduğu' : 'üretildiği') + ' il ve ilçeler, bölgelere göre dağılım' + (s.length > 1 ? ' ve yıllar içindeki seyir' : '') + ' özetlenmiştir (TÜİK).' };
      h += '<div class="kent-belge vk-urun" style="--c:' + renk + '">' + I.kapak(kap).replace('class="vk-kapak"', 'class="vk-kapak vk-kapak--baski"') + '<p class="vk-urun__baski">Veri Köprüsü · Ürün Raporu · ' + new Date().toLocaleDateString('tr-TR') + ' · msabridogruyol.com/veri-koprusu/#/urun/' + u.slug + '</p><section class="kent-icindekiler"><h2>İçindekiler</h2><ol class="kent-ic"></ol></section><section class="panel vk-tanit has-foto vk-urun__tanit" id="urun-tanit">' +
        '<figure class="vk-tanit__foto is-ad" aria-hidden="true" style="background:linear-gradient(135deg,' + renk + ',' + I.mixHex(renk, '#1b1e26', 0.45) + ')"><span>' + esc(u.ad) + '</span></figure>' +
        '<div class="vk-tanit__b"><p class="kent-kapak__ust">' + esc(u.grup) + '</p><h1 class="vk-urun__h">' + esc(u.ad) + '</h1><p class="vk-tanit__lead">' + esc(c.join(' ')) + '</p>' +
        '<p class="vk-tanit__txt" data-w="txt"></p><div data-w="kim">' + kimHtml([]) + '</div><p class="vk-tanit__src">Sayılar Veri Köprüsü verisidir (TÜİK).</p></div></section>';
      TANIT = { u: u, kimHtml: kimHtml };
      h += '<section class="kent-bolum"><h2>' + (H ? 'İllere göre dağılım' : 'Üretimin coğrafyası') + '</h2><div class="kent-iki">' + sekil('İllere göre ' + ADK + (H ? ' sayısı' : ' üretimi') + ' (' + il.y + ', ' + B + ')', harita(a, renk, B)) +
        sekil((H ? 'En çok bulunduğu iller (' : 'En çok üreten iller (') + il.y + ')', cubuk(sirali.slice(0, 12).map(function (r) { return { ad: ilAd(r.i), v: r.v }; }), renk, top)) + '</div>' + KAYNAK + '</section>';
      if (s.length > 1) h += '<section class="kent-bolum"><h2>' + (H ? 'Türkiye\'de yıllar içindeki seyir' : 'Türkiye üretiminin seyri') + '</h2>' + sekil('Türkiye ' + ADK + (H ? ' sayısı, ' : ' üretimi, ') + s[0].y + '–' + son.y, cizgi(s, renk, B)) +
        '<p class="kent-yorum">' + esc(seriYorum(s, u)) + '</p></section>';
      h += '<section class="kent-bolum"><h2>İl sıralaması</h2>' + tablo + '</section>';
      if (ilce && ilce.length) h += '<section class="kent-bolum"><h2>' + (H ? 'En çok bulunduğu ilçeler (' : 'En çok üreten ilçeler (') + med.kat.yil + ')</h2>' +
        sekil(H ? 'Türkiye\'de ' + ADK + ' sayısının en yüksek olduğu ilçeler' : 'Türkiye\'de en çok ' + ADK + ' üreten ilçeler', cubuk(ilce.slice(0, 20).map(function (r) { return { ad: I.ilceAdi(r.x) + ' (' + ilAd(r.x.plaka - 1) + ')', v: r.v }; }), renk, ilceTop)) +
        '<p class="vk-urun__ilce">' + ilce.slice(0, 20).map(function (r) { var ilx = VK.byKod[r.x.plaka]; return '<a href="#/il/' + ilx.slug + '/' + r.x.slug + '">' + esc(I.ilceAdi(r.x)) + '</a>'; }).join(' · ') + '</p>' + KAYNAK + '</section>';
      h += '<section class="kent-bolum"><h2>Bölgelere göre ' + (H ? 'dağılım' : 'üretim') + ' (' + il.y + ')</h2>' + sekil('Coğrafi bölgelere göre ' + (H ? 'dağılım' : 'üretim'), cubuk(bolL, renk, top)) + '</section>';
      if (u.turler && u.turler.length) {
        var tr = u.turler.map(function (g) { var t = VK.turkiye(ds(), g, il.y); return t ? { ad: g.ad.replace(/\s+sayısı$/i, ''), v: t.v, slug: slugU(g.ad.replace(/\s+sayısı$/i, '')) } : null; }).filter(Boolean).sort(function (p, q) { return q.v - p.v; });
        if (tr.length) h += '<section class="kent-bolum"><h2>Türlere göre (' + il.y + ')</h2>' + sekil(u.ad + ' sayısının türlere göre dağılımı', cubuk(tr, renk, tr.reduce(function (t, x) { return t + x.v; }, 0))) +
          '<p class="vk-urun__benzer">' + tr.map(function (x) { return '<a href="#/urun/' + x.slug + '">' + esc(x.ad) + '</a>'; }).join('') + '</p></section>';
      }
      if (ces.length > 1) h += '<section class="kent-bolum"><h2>Çeşitler ve türler (' + med.kat.yil + ')</h2>' + sekil(u.ad + ' üretiminin çeşitlere göre dağılımı', cubuk(ces, renk, ces.reduce(function (t, x) { return t + x.v; }, 0))) + KAYNAK + '</section>';
      if (benzer.length) h += '<section class="kent-bolum vk-ekran"><h2>' + (H ? 'Diğer hayvancılık profilleri' : 'Diğer ' + esc(u.grup.toLocaleLowerCase('tr'))) + '</h2><p class="vk-urun__benzer">' + benzer.map(function (x) { return '<a href="#/urun/' + x.slug + '">' + esc(x.ad) + '</a>'; }).join('') + '</p></section>';
      // basılı raporda bölüm şeridi: "Bölüm n / N" (ekranda gizli)
      var bN = (h.match(/<section class="kent-bolum">/g) || []).length, bi = 0;
      h = h.replace(/<section class="kent-bolum">/g, function (m) { bi++; return m + '<div class="kent-bolum__serit" aria-hidden="true"><span>Bölüm ' + bi + ' / ' + bN + '</span></div>'; });
      kok.innerHTML = h + I.arkaKapak(kap).replace('class="vk-kapak vk-kapak--arka"', 'class="vk-kapak vk-kapak--arka vk-kapak--baski"') + '</div>';
      document.getElementById('urun-sec').onchange = function () { location.hash = '#/urun/' + this.value; };
      tanitDoldur(u, TANIT.kimHtml);
      I.icindekilerKur(kok);
      document.getElementById('urun-yazdir').onclick = function () {
        var eski = document.title; document.title = u.ad + ' Ürün Raporu – Veri Köprüsü';
        try { I.olay('download', 'Ürün raporu: ' + u.ad); } catch (e) { /* */ }
        I.sayfaNumarala(kok); window.print(); setTimeout(function () { document.title = eski; }, 1500);
      };
      window.scrollTo(0, 0);
      return u;
    });
  }
  var TANIT = null;
  // Vikipedi/Wikidata gelince fotoğraf, kısa tanıtım ve bilimsel ad eklenir; gelmezse ürün adlı renkli alan kalır
  function tanitDoldur(u, kimHtml) {
    if (!window.VKWiki || !VKWiki.urun) return;
    VKWiki.urun(u.ad).then(function (w) {
      var el = document.getElementById('urun-tanit'); if (!el || !w || !TANIT || TANIT.u !== u) return;
      if (w.foto) {
        el.querySelector('.vk-tanit__foto').outerHTML = '<figure class="vk-tanit__foto"><img src="' + esc(w.foto.src) + '" alt="' + esc(u.ad) + '" loading="lazy" decoding="async"><figcaption><a href="' + esc(w.foto.sayfa) + '" target="_blank" rel="noopener">Fotoğraf: ' + esc(w.foto.yazar || 'Wikimedia Commons') + (w.foto.lisans ? ', ' + esc(w.foto.lisans) : '') + '</a></figcaption></figure>';
      }
      var tx = el.querySelector('[data-w=txt]');
      if (w.metin) {
        var m = w.metin.split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9])/), out = '';
        for (var i = 0; i < m.length; i++) { if ((out + ' ' + m[i]).length > 560 && out) break; out = out ? out + ' ' + m[i] : m[i]; }
        tx.innerHTML = esc(out) + (w.vikipedi ? ' <a href="' + esc(w.vikipedi) + '" target="_blank" rel="noopener">Vikipedi\'de devamı</a>' : '');
      } else tx.remove();
      var ek = [];
      if (w.bilimsel) ek.push(['Bilimsel adı', '<i>' + esc(w.bilimsel) + '</i>']);
      if (w.familya && w.familya !== w.bilimsel) ek.push(['Familya', '<i>' + esc(w.familya) + '</i>']);
      else if (w.ust) ek.push(['Üst takson', esc(w.ust)]);
      el.querySelector('[data-w=kim]').innerHTML = kimHtml(ek);
      el.querySelector('.vk-tanit__src').textContent = 'Tanıtım metni Vikipedi\'den (CC BY-SA 4.0), bilimsel ad Wikidata\'dan alınmıştır; sayılar Veri Köprüsü verisidir (TÜİK).';
    }, function () { /* yalnızca sitenin verisi kalır */ });
  }
  function seriYorum(s, u) {
    var B = u.birim || 'ton', ADK = u.ad.toLocaleLowerCase('tr'), ne = u.hayvan ? ' sayısı' : ' üretimi', T = function (v) { return ton(v, B); };
    var ilk = s[0], son = s[s.length - 1], mx = s.reduce(function (a, b) { return b.v > a.v ? b : a; }), mn = s.reduce(function (a, b) { return b.v < a.v ? b : a; });
    var d = ilk.v ? (son.v - ilk.v) / ilk.v * 100 : null, c = [];
    c.push(ilk.y + '–' + son.y + ' döneminde Türkiye ' + ADK + ne + ' ' + T(ilk.v) + ' düzeyinden ' + T(son.v) + ' düzeyine ' + (d == null ? 'değişmiştir' : d >= 0 ? 'çıkmıştır (' + (d >= 1000 ? 'yaklaşık ' + nf(1 + d / 100, 0) + ' kat' : '%' + nf(d, 1) + ' artış') + ')' : 'azalmıştır (%' + nf(-d, 1) + ' azalış)') + '.');
    if (mx !== son && mx !== ilk) c.push('En yüksek değer ' + mx.y + ' yılında (' + T(mx.v) + ') gerçekleşmiştir.');
    if (mn !== son && mn !== ilk) c.push('En düşük değer ' + mn.y + ' yılında (' + T(mn.v) + ') görülmüştür.');
    var son5 = s.filter(function (o) { return o.y > son.y - 5; });
    if (son5.length >= 4) {
      var art = 0; for (var i = 1; i < son5.length; i++) art += son5[i].v > son5[i - 1].v ? 1 : -1;
      c.push('Son beş yılda ' + ADK + ne + ' ' + (art >= 2 ? 'genel olarak artış eğilimindedir.' : art <= -2 ? 'genel olarak azalış eğilimindedir.' : 'dalgalı bir seyir izlemiştir.'));
    }
    if (u.hayvan && son.y >= new Date().getFullYear()) c.push(son.y + ' değeri Haziran sayımıdır; önceki yıllar yıl sonu (Aralık) değeridir.');
    return c.join(' ');
  }

  /* ---------------------------------------------------------- ürün dizini */
  function dizin(kok) {
    kok.innerHTML = '<p class="vk-meta">Ürünler yükleniyor…</p>';
    return medasYukle().then(function (med) {
      var l = listeKur(med && med.kat), gr = {};
      l.forEach(function (u) { (gr[u.grup] = gr[u.grup] || []).push(u); });
      var kart = function (u) {
        var il = ilDegerleri(u, med); if (!il) return '';
        var top = 0, mx = -1; il.a.forEach(function (v, i) { if (v > 0) { top += v; if (mx < 0 || v > il.a[mx]) mx = i; } });
        if (!top) return '';
        return '<a class="vk-urunk" href="#/urun/' + u.slug + '"><b>' + esc(u.ad) + '</b><span>' + ton(top, u.birim) + ' <small>(' + il.y + ')</small></span><small>En çok: ' + esc(ilAd(mx)) + ' (' + pay(il.a[mx], top) + ')</small></a>';
      };
      var sira = ['Tarla ürünleri', 'Meyve ve bahçe ürünleri', 'Sebzeler', 'Hayvancılık'];
      var h = '<div class="kent-belge vk-urun"><section class="kent-bolum"><h1 class="vk-urun__h">Tarım ürünleri ve hayvancılık</h1><p class="vk-urun__lead">Her ürün ve hayvan türü için Türkiye toplamı, en çok üretilen ya da bulunan il ve ilçeler, bölgelere göre dağılım, çeşit ve türler. Yıllık seri bulunanlarda yıllar içindeki seyir de gösterilir.</p>' +
        '<input id="urun-ara" class="vk-urun__ara" type="search" placeholder="Ürün ara: arpa, kiraz, koyun…" autocomplete="off"></section>';
      Object.keys(gr).sort(function (a, b) { return (sira.indexOf(a) + 1 || 9) - (sira.indexOf(b) + 1 || 9); }).forEach(function (g) {
        var k = gr[g].map(kart).filter(Boolean);
        if (k.length) h += '<section class="kent-bolum" style="--c:' + (GRUP_RENK[g] || BORDO) + '"><h2>' + esc(g) + ' <small>(' + k.length + ')</small></h2><div class="vk-urungrid">' + k.join('') + '</div></section>';
      });
      kok.innerHTML = h + KAYNAK + '</div>';
      document.getElementById('urun-ara').oninput = function () {
        var q = VK.norm(this.value);
        kok.querySelectorAll('.vk-urunk').forEach(function (a) { a.hidden = q && VK.norm(a.querySelector('b').textContent).indexOf(q) < 0; });
      };
      window.scrollTo(0, 0);
    });
  }

  window.VKUrun = { profil: profil, dizin: dizin, slug: slugU };
})();
