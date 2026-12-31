/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — Raporlar: il (kent raporu), ilçe, bölge ve Türkiye
   Her düzey için bölümlü, yorumlu rapor: kapak, içindekiler, yönetici özeti, her konu için tablo + grafik + yorum.
   Rapor yıl bazındadır: seçilen yıla kadar olan veriler kullanılır (varsayılan: göstergelerin çoğunun son yılı).
   Düzeyler tek bir "düzey" nesnesiyle soyutlanır (L): birimler, göstergeler, yıllar, birim değerleri ve karşılaştırma değeri.
     il     : 81 il içinde sıra, Türkiye ile karşılaştırma
     bölge  : 7 coğrafi bölge; sayı göstergelerinde il toplamı, oran göstergelerinde nüfus ağırlıklı il ortalaması
     ilçe   : ilin ilçeleri içinde sıra, il (ilçe toplamı ya da ortalaması) ile karşılaştırma
     Türkiye: Türkiye değeri, iller arasındaki dağılım (en yüksek / en düşük il, değişim katsayısı) ve bölgeler
   Yorumlar yalnızca verinin söylediğini söyler. Yazdırma (tarayıcının "PDF olarak kaydet"i) için A4 düzeni vk.css'te. */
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
  var L = null, U = 0, CAP = 9999;   // geçerli düzey, birim sırası ve raporun yılı

  function ds() { return I.ST.ds; }
  function yuzdeBirim(g) { return /%|yüzde|^puan$/i.test(g.birim || '') || /oranı?$|oranı \(|payı?$/i.test(g.ad); }
  // sıra ve kademe göstergeleri birleştirilemez (bölge, Türkiye): yalnızca il ve ilçe raporlarında kullanılır
  function siraG(g) { return /^(sıra|kademe)$/i.test(g.birim || '') || /sırası|kademesi/i.test(g.ad); }
  function yillar(g) { return L.years(g).filter(function (y) { return y <= CAP; }); }
  function seri(g, u) {
    if (u == null) u = U;
    var rk = L.siralanir(g);
    return yillar(g).map(function (y) {
      var a = L.vals(g, y); if (!a || a[u] == null) return null;
      var t = L.ust ? L.ust(g, y) : null, r = rk ? VK.ranks(a, g.yon) : null;
      return { y: y, v: a[u], tr: t ? t.v : null, trTur: t ? t.tur : null, r: r ? r.r[u] : null, n: r ? r.n : 0 };
    }).filter(Boolean).filter(function (o, i, a) {
      // serinin başındaki sıfırlar (veri derlenmeye başlamadan önceki yıllar) atılır
      return !(o.v === 0 && a.slice(i + 1).some(function (x) { return x.v; }) && a.slice(0, i).every(function (x) { return x.v === 0; }));
    }).filter(function (o, i, a) { return a.some(function (x) { return x.v; }); });   // bütün değerleri sıfır olan seri (Türkiye'de net göç vb.) alınmaz
  }
  // sayı türündeki göstergelerde ondalık basamak belirtilmemişse tam sayı yazılır
  function gF(g) { return g.ondalik == null && g.toplanabilir ? Object.assign({}, g, { ondalik: 0 }) : g; }
  function f(v, g) { if (v != null && Math.abs(v) >= 1e6 && !(g && /^\s*(bin|milyon|milyar)\b/i.test(g.birim || ''))) return VK.okunur(v); var t = VK.fmt(v, gF(g)); return /^-0([,.]0+)?$/.test(t) ? t.slice(1) : t; }
  // cümle içinde birim küçük harfle yazılır ("684 kişi"); kısaltmalar (TL, MW, GSYH) olduğu gibi kalır
  function fb(v, g) { return v == null ? '—' : g.birim === '%' ? '%' + f(v, g) : /^(sıra|kademe)$/i.test(g.birim || '') ? f(v, g) + '. ' + g.birim.toLocaleLowerCase('tr') : f(v, g) + (g.birim && !/^(endeks|skor|oran|değer)$/i.test(g.birim) ? ' ' + kucuk(birimSade(g)) : ''); }
  // birimdeki parantezli açıklama göstergenin adında zaten geçiyorsa cümlede tekrarlanmaz: "bin TL (zincirlenmiş hacim)" → "bin TL"
  function birimSade(g) { var b = g.birim || '', m = /\s*\(([^)]+)\)\s*$/.exec(b); return m && (g.ad || '').toLocaleLowerCase('tr').indexOf(m[1].toLocaleLowerCase('tr')) >= 0 ? b.slice(0, m.index) : b; }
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
  // ekranda gösterilen ad: kaynak ayırt etme eki (" – TÜİK Veri Portalı" vb.) atılır, ad sadeleştirilir
  function gAd(g) {
    var a = VK.adSade ? VK.adSade(g.ad) : g.ad;
    return a.replace(/\s+–\s+(TÜİK[^–]*|SGK|BDDK|YÖK|MEB|EPDK|İŞKUR|TİM|TOBB)$/, '')
      // BDDK tablo adları göstergenin adını tekrar eder: "Toplam mevduat (Mevduat)"
      .replace(/\s+\((Mevduat|Krediler|Oranlar|Dosya|Şubeler \(Adet\) ve nüfusa göre dağılım|Altın kredileri ve altın mevduatı)\)$/, '')
      // CİP adlarındaki "İlkokul /Öğretmen başına" yazımı
      .replace(/\s+\/(\S)/g, function (m, c) { return ' ' + c.toLocaleLowerCase('tr'); });
  }
  function degisim(a, b, g) {
    if (a == null || b == null) return null;
    if (yuzdeBirim(g)) return { puan: true, d: b - a };
    // eksi değerli seriler ve logaritmik ölçekler (deprem büyüklüğü) için yüzde değişim anlamsızdır: fark yazılır
    if (siraG(g) || a < 0 || b < 0 || /^m[wl]$/i.test(g.birim || '')) return { fark: true, d: b - a, br: siraG(g) ? (/kademe/i.test(g.birim || g.ad) ? 'kademe' : 'basamak') : (g.birim || '') };
    if (!a) return null;
    return { puan: false, d: (b - a) / Math.abs(a) * 100 };
  }
  function dMetin(d) { if (d == null) return '—'; if (d.fark) return (d.d > 0 ? '+' : '') + nf(d.d, d.d % 1 ? 1 : 0); var sg = d.d > 0 ? '+' : d.d < 0 ? '−' : '', m = nf(Math.abs(d.d), Math.abs(d.d) < 10 ? 1 : 0); return d.puan ? sg + m + ' puan' : sg + '%' + m; }
  function dSoz(d) { return d.fark ? nf(Math.abs(d.d), d.d % 1 ? 1 : 0) + (d.br ? ' ' + kucuk(d.br) : '') : d.puan ? nf(Math.abs(d.d), Math.abs(d.d) < 1 ? 2 : 1) + ' puan' : '%' + nf(Math.abs(d.d), 1); }
  function kucuk(s) { return s && !/^.[A-ZÇĞİÖŞÜ]/.test(s) && !/^(M[wl]|[A-Z]|[kMG]W[h]?)$/.test(s) && !/^(Türkiye|Antep|Avrupa|Akdeniz|Ege|Karadeniz|Marmara)\b/.test(s) ? s.charAt(0).toLocaleLowerCase('tr') + s.slice(1) : s; }   // kısaltmalar (SEGE, GSYH) olduğu gibi kalır
  function yon(d) { return d > 0 ? 'artmıştır' : 'azalmıştır'; }
  function slugTr(s) { return VK.norm(s).replace(/\s+/g, '-'); }
  /* ---------------------------------------------------------- düzeyler */
  var BOLGELER = null;
  function bolgeler() {
    if (BOLGELER) return BOLGELER;
    var by = {}, l = [];
    VK.iller.forEach(function (il, i) { if (!by[il.bolge]) { by[il.bolge] = { ad: il.bolge + ' Bölgesi', kisa: il.bolge, slug: slugTr(il.bolge), uye: [] }; l.push(by[il.bolge]); } by[il.bolge].uye.push(i); });
    l.sort(function (a, b) { return a.kisa.localeCompare(b.kisa, 'tr'); });
    BOLGELER = l; return l;
  }
  function ilDuzey() {
    return {
      tur: 'il', es: 'il', ustAd: 'Türkiye', birimler: VK.iller, gs: ds().gostergeler,
      years: function (g) { return VK.years(ds(), g.kod); },
      vals: function (g, y) { return VK.values(ds(), g.kod, y); },
      ust: function (g, y) { return VK.turkiye(ds(), g, y); },
      siralanir: function () { return true; },
      ad: function (u) { return VK.iller[u].ad; }, yer: function (u) { return VK.iller[u].ad + ' ilinde'; }, ozne: function (u) { return 'İl'; }
    };
  }
  function bolgeDuzey() {
    var B = bolgeler(), cache = {}, nk = I.ilNufusKod ? I.ilNufusKod() : null;
    var agirlik = function (y) {
      var k = 'n|' + y; if (k in cache) return cache[k];
      var ys = nk ? VK.years(ds(), nk) : [], a = null;
      if (ys.length) { var yy = ys.reduce(function (p, q) { return Math.abs(q - y) < Math.abs(p - y) ? q : p; }); a = VK.values(ds(), nk, yy); }
      return (cache[k] = a);
    };
    return {
      tur: 'bolge', es: 'bölge', ustAd: 'Türkiye', birimler: B, gs: ds().gostergeler.filter(function (g) { return !siraG(g) && !g.pay_dagilim; }),
      years: function (g) { return VK.years(ds(), g.kod); },
      vals: function (g, y) {
        var k = g.kod + '|' + y; if (k in cache) return cache[k];
        var a = VK.values(ds(), g.kod, y), out = null;
        if (a) {
          var w = g.toplanabilir ? null : agirlik(y), dolu = 0;
          out = B.map(function (b) {
            var s = 0, sw = 0, n = 0, ok = 0;
            b.uye.forEach(function (i) {
              var v = a[i]; if (v == null) { if (g.toplanabilir && g.eksik_sifir) ok++; return; }
              ok++; n++;
              if (g.toplanabilir) s += v; else { var wi = w && w[i] != null ? w[i] : null; if (wi == null) { s += v; sw += 1; } else { s += v * wi; sw += wi; } }
            });
            // sayıda bütün iller, oranda illerin en az dörtte üçü gerekir
            if (g.toplanabilir ? ok < b.uye.length : n < b.uye.length * 0.75) return null;
            dolu++;
            return g.toplanabilir ? s : s / sw;
          });
          if (dolu < 4) out = null;
        }
        return (cache[k] = out);
      },
      ust: function (g, y) { return VK.turkiye(ds(), g, y); },
      siralanir: function () { return true; },
      ad: function (u) { return B[u].ad; }, yer: function (u) { return B[u].ad + '\'nde'; }, ozne: function () { return 'Bölge'; }
    };
  }
  function trDuzey() {
    return {
      tur: 'turkiye', es: '', ustAd: '', birimler: [{ ad: 'Türkiye' }],
      gs: ds().gostergeler.filter(function (g) { return !siraG(g) && !g.pay_dagilim; }),
      years: function (g) { return VK.years(ds(), g.kod); },
      vals: function (g, y) { var t = VK.turkiye(ds(), g, y); return t ? [t.v] : null; },
      tur_: function (g, y) { var t = VK.turkiye(ds(), g, y); return t ? t.tur : null; },
      ust: null, siralanir: function () { return false; },
      ad: function () { return 'Türkiye'; }, yer: function () { return 'Türkiye\'de'; }, ozne: function () { return 'Türkiye'; }
    };
  }
  function ilceDuzey(plaka, det) {
    var B = VK.ilceByPlaka[plaka] || [], il = VK.byKod[plaka];
    return {
      tur: 'ilce', es: 'ilçe', ustAd: il.ad + ' (il)', ilAd: il.ad, plaka: plaka, det: det, birimler: B,
      gs: (ds().ilce_gostergeler || []).filter(function (g) { return VK.ilceYears(det, g.kod).length; }),
      years: function (g) { return VK.ilceYears(det, g.kod); },
      vals: function (g, y) {
        var m = VK.ilceVals(det, g.kod, y); if (!m) return null;
        var n = 0, a = B.map(function (x) { var v = m[x.kod]; if (v != null) n++; return v == null ? null : v; });
        return n >= Math.max(1, B.length * 0.5) ? a : null;
      },
      ust: function (g, y) { return VK.ilceIlDegeri(det, g, y); },
      siralanir: function () { return B.length > 2; },
      ad: function (u) { return I.ilceAdi(B[u]); }, yer: function (u) { return I.ilceAdi(B[u]) + ' ilçesinde'; }, ozne: function () { return 'İlçe'; }
    };
  }

  /* ---------------------------------------------------------- görseller (SVG) */
  var BORDO = '#7D1D33', GRI = '#8a8f9c', YESIL = '#1d5fb3', KIRMIZI = '#c0640f';
  function tonlar(renk) { return [0.14, 0.32, 0.52, 0.74, 0.95].map(function (t) { return I.mixHex('#f4f5f7', renk, t); }); }
  function esikler(a) {
    var v = a.filter(function (x) { return x != null; }).sort(function (p, q) { return p - q; }); if (!v.length) return [];
    var b = []; for (var k = 1; k < 5; k++) { var i = (v.length - 1) * k / 5, lo = Math.floor(i); b.push(v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo)); }
    return b;
  }
  function sinif(v, br) { if (v == null) return -1; var k = 0; while (k < br.length && v > br[k]) k++; return k; }
  // eksi ve artı değerler bir aradaysa (net göç vb.) iki renkli ölçek: eksiler kırmızı, artılar mavi, sıfır gri
  function ikiYon(a) {
    var v = a.filter(function (x) { return x != null; }); if (!v.length) return null;
    var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v); if (!(mn < 0 && mx > 0)) return null;
    var med = function (l) { l.sort(function (p, q) { return p - q; }); var n = l.length; return n % 2 ? l[(n - 1) / 2] : (l[n / 2 - 1] + l[n / 2]) / 2; };
    var mN = med(v.filter(function (x) { return x < 0; })), mP = med(v.filter(function (x) { return x > 0; }));
    return { cols: ['#a3332a', '#e29a90', '#e4e6eb', '#8fb5e3', '#2a64b0'], k: function (x) { return x == null ? -1 : x < 0 ? (x <= mN ? 0 : 1) : x === 0 ? 2 : (x < mP ? 3 : 4); },
      ed: [[mn, mN], [mN, 0], [0, 0], [0, mP], [mP, mx]], sifir: v.some(function (x) { return x === 0; }) };
  }
  function lejantIki(iy, a, g) {
    return '<div class="kent-lejant">' + iy.cols.map(function (c, k) { return k === 2 && !iy.sifir ? '' : '<span><i style="background:' + c + '"></i>' + (k === 2 ? '0' : VK.fmt(iy.ed[k][0], gF(g), true) + ' – ' + VK.fmt(iy.ed[k][1], gF(g), true)) + '</span>'; }).join('') +
      (a.some(function (x) { return x == null; }) && !(g && g.yokGizle) ? '<span><i class="yok"></i>Veri yok</span>' : '') + '</div>';
  }
  function lejant(a, br, cols, g) {
    var v = a.filter(function (x) { return x != null; }); if (!v.length) return '';
    var ed = [Math.min.apply(null, v)].concat(br, [Math.max.apply(null, v)]);
    return '<div class="kent-lejant">' + cols.map(function (c, k) { return '<span><i style="background:' + c + '"></i>' + VK.fmt(ed[k], gF(g), true) + '–' + VK.fmt(ed[k + 1], gF(g), true) + '</span>'; }).join('') +
      (a.some(function (x) { return x == null; }) && !(g && g.yokGizle) ? '<span><i class="yok"></i>Veri yok</span>' : '') + '</div>';
  }
  function sekil(tur, baslik, ic, not, kay) {
    return '<figure class="kent-sekil" data-tur="' + tur + '"><div class="kent-sekil__ic">' + ic + '</div><figcaption><b>' + tur + ' 0:</b> ' + esc(baslik) + (not ? '<span>' + esc(not) + '</span>' : '') + (kay ? '<span class="kent-kaynak">' + kay + '</span>' : '') + '</figcaption></figure>';
  }
  /* Türkiye haritası: seçili illerin konumu ya da bir göstergenin 81 il dağılımı (seçili iller kalın çerçeveli)
     sec: il sıraları dizisi (boş olabilir), etiket: haritaya yazılacak ad */
  function turkiyeHarita(sec, g, y, renk, etiket) {
    var m = I.ST.map; if (!m) return '';
    var secili = {}; (sec || []).forEach(function (i) { secili[i] = 1; });
    var a = g ? g.dizi || VK.values(ds(), g.kod, y) || [] : null, br = a ? esikler(a) : [], iy = a ? ikiYon(a) : null, cols = iy ? iy.cols : tonlar(renk || BORDO);
    var boya = function (i) { var k = a ? (iy ? iy.k(a[i]) : sinif(a[i], br)) : -1; return a ? (k < 0 ? '#e9eaee' : cols[k]) : (secili[i] ? BORDO : '#dfe2e8'); };
    var yollar = m.iller.map(function (x, i) { return secili[i] ? '' : '<path d="' + x.d + '" fill="' + boya(i) + '"/>'; }).join('');
    (sec || []).forEach(function (i) { yollar += '<path class="sec" d="' + m.iller[i].d + '" fill="' + boya(i) + '"/>'; });
    var et = '';
    if (sec && sec.length) {
      var cx = 0, cy = 0; sec.forEach(function (i) { cx += m.iller[i].c[0]; cy += m.iller[i].c[1]; }); cx /= sec.length; cy /= sec.length;
      var tek = sec.length === 1 && a && a[sec[0]] != null ? ': ' + VK.fmt(a[sec[0]], gF(g), true) : '';
      et = '<text class="kent-harita__et" x="' + cx + '" y="' + (cy - 14) + '" text-anchor="middle">' + esc(etiket || '') + tek + '</text>';
    }
    return '<div class="kent-harita"><svg viewBox="' + m.viewBox + '" role="img" aria-label="Türkiye haritası">' + yollar + et + '</svg></div>' + (a ? (iy ? lejantIki(iy, a, g) : lejant(a, br, cols, g)) : '');
  }
  function ilceHarita(geo, vals, g, renk, secKod) {
    var a = geo.ilceler.map(function (x) { return vals[x.kod]; }), br = esikler(a), cols = tonlar(renk || BORDO);
    var boya = function (x) { var k = sinif(vals[x.kod], br); return k < 0 ? '#e9eaee' : cols[k]; };
    var yollar = geo.ilceler.map(function (x) { return x.kod === secKod ? '' : '<path d="' + x.d + '" fill="' + boya(x) + '"/>'; }).join('');
    geo.ilceler.forEach(function (x) { if (x.kod === secKod) yollar += '<path class="sec" d="' + x.d + '" fill="' + boya(x) + '"/>'; });
    var konan = [], etiket = geo.ilceler.slice().sort(function (p, q) { return (q.kod === secKod) - (p.kod === secKod) || (vals[q.kod] || 0) - (vals[p.kod] || 0); }).filter(function (x) {
      var w = x.ad.length * 6.4 + 4, bx = { l: x.c[0] - w / 2, r: x.c[0] + w / 2, t: x.c[1] - 12, b: x.c[1] + 14 };
      if (konan.some(function (p) { return !(bx.r < p.l || bx.l > p.r || bx.b < p.t || bx.t > p.b); })) return false;
      konan.push(bx); return true;
    }).map(function (x) {
      return '<text x="' + x.c[0] + '" y="' + x.c[1] + '" text-anchor="middle"' + (x.kod === secKod ? ' font-weight="700"' : '') + '>' + esc(x.ad) + '</text>' +
        (vals[x.kod] != null ? '<text class="d" x="' + x.c[0] + '" y="' + (x.c[1] + 12) + '" text-anchor="middle">' + VK.fmt(vals[x.kod], gF(g), true) + '</text>' : '');
    }).join('');
    return '<div class="kent-harita kent-harita--ilce"><svg viewBox="' + geo.viewBox + '" role="img" aria-label="İlçe haritası">' + yollar + '<g class="kent-harita__ilce">' + etiket + '</g></svg></div>' + lejant(a, br, cols, g);
  }
  // yatay çubuk grafik: [{ad, v, renk?, etiket?}]
  function cubuk(satirlar, g, renk) {
    if (!satirlar.length) return '';
    var W = 640, sol = 170, sag = 74, sat = 22, H = satirlar.length * sat + 8, mx = Math.max.apply(null, satirlar.map(function (r) { return Math.abs(r.v); })) || 1;
    var h = '<svg class="kent-cubuk" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Çubuk grafik">';
    satirlar.forEach(function (r, i) {
      var y = 4 + i * sat, w = Math.max(1.5, Math.abs(r.v) / mx * (W - sol - sag));
      h += '<text class="a" x="' + (sol - 8) + '" y="' + (y + 14) + '" text-anchor="end"' + (r.kalin ? ' font-weight="700"' : '') + '>' + esc(r.ad.length > 26 ? r.ad.slice(0, 25) + '…' : r.ad) + '</text>' +
        '<rect x="' + sol + '" y="' + (y + 3) + '" width="' + w.toFixed(1) + '" height="' + (sat - 7) + '" rx="3" fill="' + (r.renk || renk || BORDO) + '"/>' +
        '<text class="d" x="' + (sol + w + 6).toFixed(1) + '" y="' + (y + 14) + '">' + esc(r.etiket != null ? r.etiket : VK.fmt(r.v, gF(g || {}), true)) + '</text>';
    });
    return h + '</svg>';
  }
  // karşılaştırma karnesi (üst düzey = 100): 100 çizgisinden sağa (üzerinde) ya da sola (altında) çubuklar
  function karne(gs, renk) {
    var rows = gs.filter(function (g) { return !g.toplanabilir; }).map(function (g) {
      var s = seri(g), o = s[s.length - 1]; if (!o || !o.tr) return null;
      var v = o.v / o.tr * 100; if (!isFinite(v)) return null;
      var iyi = g.yon === 'yuksek_iyi' ? v >= 100 : g.yon === 'dusuk_iyi' ? v <= 100 : null;
      return { ad: gAd(g), v: v, y: o.y, iyi: iyi };
    }).filter(Boolean);
    if (rows.length < 3) return '';
    var W = 640, sol = 220, sag = 50, sat = 22, H = rows.length * sat + 24;
    var dv = Math.min(300, Math.max(50, Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v - 100); })) * 1.15));
    var X = function (v) { v = Math.max(100 - dv, Math.min(100 + dv, v)); return sol + (v - (100 - dv)) / (2 * dv) * (W - sol - sag); };
    var h = '<svg class="kent-cubuk" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(L.ustAd) + ' karşılaştırması">';
    h += '<line x1="' + X(100) + '" x2="' + X(100) + '" y1="0" y2="' + (H - 18) + '" stroke="#1b1e26" stroke-width="1"/><text class="a" x="' + X(100) + '" y="' + (H - 4) + '" text-anchor="middle">' + esc(L.ustAd) + ' = 100</text>';
    rows.forEach(function (r, i) {
      var y = 2 + i * sat, x1 = X(Math.min(r.v, 100)), x2 = X(Math.max(r.v, 100)), c = r.iyi == null ? renk : r.iyi ? YESIL : KIRMIZI;
      h += '<text class="a" x="' + (sol - 8) + '" y="' + (y + 14) + '" text-anchor="end">' + esc(r.ad.length > 34 ? r.ad.slice(0, 33) + '…' : r.ad) + '</text>' +
        '<rect x="' + x1.toFixed(1) + '" y="' + (y + 3) + '" width="' + Math.max(1.5, x2 - x1).toFixed(1) + '" height="' + (sat - 7) + '" rx="3" fill="' + c + '"/>' +
        '<text class="d" x="' + ((r.v >= 100 ? x2 + 5 : x1 - 5)).toFixed(1) + '" y="' + (y + 14) + '" text-anchor="' + (r.v >= 100 ? 'start' : 'end') + '">' + nf(r.v, 0) + '</text>';
    });
    return h + '</svg>';
  }
  // çizgi grafik: birim (alanlı) ve karşılaştırma değeri (kesikli), son değer etiketli. s: seri()
  function cizgi(g, s, renk, ad) {
    var ys = s.map(function (o) { return o.y; }), il = s.map(function (o) { return o.v; });
    var tr = g.toplanabilir || !L.ust ? null : s.map(function (o) { return o.tr; });
    if (tr && tr.every(function (v) { return v == null; })) tr = null;
    if (!il.length) return '';
    var W = 560, H = 250, m = { l: 58, r: 70, t: 14, b: 26 }, hep = il.concat(tr || []).filter(function (v) { return v != null; });
    var mn = Math.min.apply(null, hep), mx = Math.max.apply(null, hep), pad = (mx - mn) * 0.12 || Math.abs(mx) * 0.1 || 1;
    var lo = mn >= 0 && mn - pad < 0 ? 0 : mn - pad, tk = I.niceTicks(lo, mx + pad, 4); lo = tk[0]; var hi = tk[tk.length - 1];
    var X = function (i) { return m.l + (ys.length === 1 ? (W - m.l - m.r) / 2 : (ys[i] - ys[0]) / (ys[ys.length - 1] - ys[0]) * (W - m.l - m.r)); };
    var Y = function (v) { return m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b); };
    var yol = function (a) { var d = '', p = false; a.forEach(function (v, i) { if (v == null) { p = false; return; } d += (p ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1); p = true; }); return d; };
    var h = '<svg class="kent-cizgi" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(g.ad) + '">';
    h += tk.map(function (t) { return '<line class="iz" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(t) + '" y2="' + Y(t) + '"/><text class="e" x="' + (m.l - 7) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + VK.fmt(t, gF(g), true) + '</text>'; }).join('');
    var her = Math.ceil(ys.length / 8);
    var sonX = X(ys.length - 1);
    h += ys.map(function (y, i) { var son = i === ys.length - 1; return (i % her && !son) || (!son && sonX - X(i) < 30) ? '' : '<text class="e" x="' + X(i) + '" y="' + (H - 7) + '" text-anchor="middle">' + y + '</text>'; }).join('');
    var dolu = il.map(function (v, i) { return v == null ? null : [X(i), Y(v)]; }).filter(Boolean);
    if (dolu.length > 1) h += '<path d="M' + dolu[0][0] + ',' + Y(lo) + dolu.map(function (p) { return 'L' + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('') + 'L' + dolu[dolu.length - 1][0] + ',' + Y(lo) + 'Z" fill="' + renk + '" opacity=".12"/>';
    if (tr) h += '<path d="' + yol(tr) + '" fill="none" stroke="' + GRI + '" stroke-width="2" stroke-dasharray="5 4"/>';
    h += '<path d="' + yol(il) + '" fill="none" stroke="' + renk + '" stroke-width="2.6"/>';
    il.forEach(function (v, i) { if (v != null) h += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (i === il.length - 1 ? 4 : 2.2) + '" fill="' + renk + '"/>'; });
    var son = il.length - 1, sv = il[son], tv = tr ? tr[son] : null, ay = sv != null ? Y(sv) : null, by = tv != null ? Y(tv) : null;
    if (ay != null && by != null && Math.abs(ay - by) < 13) { if (ay < by) { ay -= 6; by += 6; } else { ay += 6; by -= 6; } }
    if (sv != null) h += '<text class="s" x="' + (X(son) + 7) + '" y="' + (ay + 4) + '" fill="' + renk + '">' + VK.fmt(sv, gF(g), true) + '</text>';
    if (tv != null) h += '<text class="s" x="' + (X(son) + 7) + '" y="' + (by + 4) + '" fill="' + GRI + '">' + VK.fmt(tv, gF(g), true) + '</text>';
    h += '</svg><div class="kent-anahtar"><span><i style="background:' + renk + '"></i>' + esc(ad) + '</span>' + (tr ? '<span><i class="kesik"></i>' + esc(L.ustAd) + '</span>' : '') + '</div>';
    return h;
  }

  /* ---------------------------------------------------------- Türkiye düzeyinde il dağılımı */
  function dagilim(g, y) {
    var a = VK.values(ds(), g.kod, y); if (!a) return null;
    var st = VK.stats(a); if (!st || st.n < 60) return null;
    var mx = -1, mn = -1; a.forEach(function (v, i) { if (v == null) return; if (mx < 0 || v > a[mx]) mx = i; if (mn < 0 || v < a[mn]) mn = i; });
    return { mx: mx, mn: mn, vmx: a[mx], vmn: a[mn], cv: st.mean ? st.sd / Math.abs(st.mean) * 100 : null, n: st.n, a: a };
  }
  // bölge değerleri (Türkiye raporunda): bölge düzeyi bir kez kurulur
  var BD = null;
  function bolgeDegerleri(g, y) { if (!BD) BD = bolgeDuzey(); return BD.vals(g, y); }

  /* ---------------------------------------------------------- yorum */
  // Türkiye değeriyle karşılaştırılması anlamsız göstergeler: il katkıları toplanarak Türkiye büyümesini verir
  var UST_YOK = { tdb_uh_bh_katki: 1 };
  function ustCumle(g, son) {
    if (son.tr == null || !son.tr || !L.ust || siraG(g) || UST_YOK[g.kod]) return '';
    var ilce = L.tur === 'ilce';
    if (son.trTur === 'toplam' || (g.toplanabilir && son.trTur === 'resmi')) {
      return 'Aynı yıl ' + kucuk(L.ozne(U)) + ', ' + (ilce ? L.ilAd + ' il toplamında' : 'Türkiye toplamında') + ' %' + nf(son.v / son.tr * 100, son.v / son.tr < 0.01 ? 2 : 1) + ' paya sahiptir.';
    }
    var bas = 'Aynı yıl ' + (ilce ? (son.trTur === 'ortalama' ? L.ilAd + ' ilçelerinin ortalaması ' : L.ilAd + ' il değeri ') : 'Türkiye ' + (son.trTur === 'ortalama' ? 'il ortalaması ' : 'değeri ')) + fb(son.tr, g) + ' olup ' + kucuk(L.ozne(U)) + ' ';
    if (yuzdeBirim(g)) {
      var pf = son.v - son.tr;
      return bas + (Math.abs(pf) < 0.1 ? 'bu değerle aynı düzeydedir.' : 'bu değerin ' + nf(Math.abs(pf), 1) + ' puan ' + (pf > 0 ? 'üzerindedir.' : 'altındadır.'));
    }
    var o = (son.v - son.tr) / Math.abs(son.tr) * 100;
    // karşılaştırma değeri sıfıra yakın ya da eksi işaretliyse (SEGE skoru, net göç) yüzde anlamsızdır: fark yazılır
    if (son.tr > 0 && son.v > 0 && o > 300) return bas + 'değeri bunun yaklaşık ' + nf(son.v / son.tr, son.v / son.tr < 10 ? 1 : 0) + ' katıdır.';
    if (son.tr <= 0 || son.v < 0 || Math.abs(o) > 300) {
      var fk = son.v - son.tr;
      return bas + 'bu değerin ' + fb(Math.abs(fk), g) + ' ' + (fk > 0 ? 'üzerindedir.' : 'altındadır.');
    }
    return bas + (Math.abs(o) < 2 ? 'bu değerle hemen hemen aynı düzeydedir.' : 'bu değerin %' + nf(Math.abs(o), 1) + ' ' + (o > 0 ? 'üzerindedir.' : 'altındadır.'));
  }
  function siraCumle(g, s) {
    var son = s[s.length - 1], c = '';
    var esik = L.tur === 'il' ? 40 : L.tur === 'bolge' ? 5 : 3;
    if (son.r && son.n >= esik) {
      // sayı türündeki göstergelerde (kayıtlı işsiz, hemşire sayısı) sıra büyüklükten gelir: "iyi/kötü" yargısı yapılmaz
      var yonlu = g.yon && g.yon !== 'notr' && !g.toplanabilir;
      // sıralama yönü değerle anlatılır ("en düşük değerden başlayarak"); iyi/kötü yargısı yapılmaz
      // eşit değerler aynı sırayı paylaşır: kaç birimle paylaşıldığı yazılır (ör. müze sayısı 1 olan iller)
      var ay = L.vals(g, son.y) || [], es = 0; ay.forEach(function (v, i) { if (i !== U && v === son.v) es++; });
      c = son.n + ' ' + L.es + ' içinde ' + (g.yon === 'dusuk_iyi' ? 'en düşük değerden başlayarak ' : 'en yüksek değerden başlayarak ') + son.r + '. sıradadır' +
        '';
      var r0 = s.length > 1 ? s[0] : null, ek = [];
      if (es) ek.push('aynı değere sahip ' + es + ' ' + L.es + ' ile birlikte');
      if (r0 && r0.r && r0.y !== son.y && Math.abs(r0.r - son.r) >= (son.n >= 40 ? 3 : 1)) ek.push(r0.y + ' yılında ' + r0.r + '. sıradaydı');
      if (ek.length) c += ' (' + ek.join('; ') + ')';
      var dus = g.yon === 'dusuk_iyi';
      if (yonlu && son.n >= 10 && son.r <= Math.ceil(son.n * 0.2)) c += '; değeri ' + (dus ? 'en düşük' : 'en yüksek') + ' beşte birlik dilimdedir';
      else if (yonlu && son.n >= 10 && son.r > Math.floor(son.n * 0.8)) c += '; değeri ' + (dus ? 'en yüksek' : 'en düşük') + ' beşte birlik dilimdedir';
      c = L.ozne(U) + ', ' + c + '.';
    }
    if (L.tur === 'ilce') {
      var t = VK.ilceTrSira(L.det, g.kod, L.birimler[U].kod);
      if (t && t.y === son.y && !siraG(g)) c += (c ? ' ' : '') + 'Türkiye\'deki ' + t.n + ' ilçe içinde ' + t.r + '. sıradadır.';
    }
    return c;
  }
  function trCumle(g, s) {
    var son = s[s.length - 1], d = dagilim(g, son.y), c = [];
    if (!d) return '';
    if (g.toplanabilir && son.v) c.push('Aynı yıl en büyük pay ' + VK.iller[d.mx].ad + ' ilindedir (%' + nf(d.vmx / son.v * 100, 1) + '); en küçük değer ' + VK.iller[d.mn].ad + ' ilinde görülmüştür (' + fb(d.vmn, g) + ').');
    else c.push('Aynı yıl en yüksek değer ' + VK.iller[d.mx].ad + ' (' + fb(d.vmx, g) + '), en düşük değer ' + VK.iller[d.mn].ad + ' ilindedir (' + fb(d.vmn, g) + ').');
    if (!g.toplanabilir && d.cv != null && d.vmn >= 0 && d.cv < 500) {
      var d0 = s.length > 1 ? dagilim(g, s[0].y) : null, t = 'İller arasındaki farkı gösteren değişim katsayısı %' + nf(d.cv, 1);
      if (d0 && d0.cv != null && Math.abs(d.cv - d0.cv) >= 2) t += ' olup ' + s[0].y + ' yılındaki %' + nf(d0.cv, 1) + ' düzeyine göre iller arasındaki fark ' + (d.cv < d0.cv ? 'azalmıştır' : 'artmıştır');
      c.push(t + '.');
    }
    return c.join(' ');
  }
  // tek yıllık sıçrama: komşu iki yıl birbirine yakınken (en çok 2 kat) aradaki yıl ikisinden de en az 5 kat farklı
  function sicrama(s, g) {
    var l = [];
    if (g && (yuzdeBirim(g) || /deprem/i.test(g.ad))) return l;   // deprem sayısındaki sıçramalar doğal olaydır   // oran/puan göstergelerinde küçük değerlerin yuvarlanması yanlış alarm verir
    for (var i = 1; i < s.length - 1; i++) {
      var a = s[i - 1], b = s[i], c = s[i + 1];
      if (!(a.v > 0 && b.v > 0 && c.v > 0) || b.y - a.y !== 1 || c.y - b.y !== 1) continue;
      var r1 = b.v / a.v, r2 = b.v / c.v, k = Math.max(a.v, c.v) / Math.min(a.v, c.v);
      if (Math.min(a.v, b.v, c.v) >= 1 && k <= 2 && ((r1 >= 5 && r2 >= 5) || (r1 <= 0.2 && r2 <= 0.2))) l.push(b.y);
    }
    return l;
  }
  function yorum(g, s) {
    var ilk = s[0], son = s[s.length - 1], c = [], ad = kucuk(gAd(g)), yer = L.yer(U);
    if (s.length > 1 && ilk.y !== son.y) {
      var d = degisim(ilk.v, son.v, g);
      // eksi değerli serilerde (net göç vb.) "artış/azalış" değerin kendisine aittir: okurun karıştırmaması için belirtilir
      var eksi = d && d.fark && !siraG(g) && (ilk.v < 0 || son.v < 0), gocNot = eksi && /net göç/i.test(g.ad);
      c.push(yer + ' ' + ad + ' ' + ilk.y + ' yılında ' + fb(ilk.v, g) + ' iken ' + son.y + ' yılında ' + fb(son.v, g) + ' olmuştur' +
        (ilk.v === son.v ? '; dönem boyunca değişmemiştir' : !d || (!d.fark && Math.abs(d.d) < (d.puan ? 0.05 : 0.5)) ? '; dönem boyunca belirgin bir değişim göstermemiştir'
          : !d.puan && !d.fark && d.d >= 200 && Math.abs(ilk.v) < 10 && !/TL/.test(g.birim || '') ? '; dönem boyunca belirgin biçimde artmıştır'
          : !d.puan && !d.fark && d.d >= 200 ? '; dönem boyunca ' + (/TL/.test(g.birim || '') && !/cari/i.test(g.ad) ? 'cari fiyatlarla ' : '') + 'yaklaşık ' + nf(son.v / ilk.v, son.v / ilk.v < 10 ? 1 : 0) + ' katına çıkmıştır'
          : '; dönem boyunca ' + (eksi ? 'değer ' : '') + (/TL/.test(g.birim || '') && !/cari/i.test(g.ad) && !d.puan ? 'cari fiyatlarla ' : '') + dSoz(d) + ' ' + yon(d.d)) + '.' +
        (gocNot ? ' Eksi değer, verilen göçün alınan göçten fazla olduğunu gösterir.' : ''));
      var mx = s.reduce(function (a, b) { return b.v > a.v ? b : a; }), mn = s.reduce(function (a, b) { return b.v < a.v ? b : a; });
      if (s.length > 3 && mx !== son && mx !== ilk && mx.v > son.v) c.push('Dönemin en yüksek değeri ' + mx.y + ' yılında (' + fb(mx.v, g) + ') görülmüştür.');
      else if (s.length > 3 && mn !== son && mn !== ilk && mn.v < son.v) c.push('Dönemin en düşük değeri ' + mn.y + ' yılında (' + fb(mn.v, g) + ') görülmüştür.');
      if (L.tur !== 'ilce') {
        var kir = VK.kirilmalar(ds(), g.kod).filter(function (k) { return k.y0 >= ilk.y && k.y1 <= son.y; });
        if (kir.length) c.push('Seride ' + kir.map(function (k) { return k.y1; }).join(', ') + ' yılında tanım ya da kapsam değişikliği bulunduğundan dönem karşılaştırması dikkatle yorumlanmalıdır.');
      }
    } else {
      c.push(/^(sıra|kademe)$/i.test(g.birim || '') ? L.ad(U) + ', ' + son.y + ' yılında ' + ad + ' bakımından ' + fb(son.v, g) + (/kademe/i.test(g.birim) ? 'de' : 'da') + ' yer almıştır.' : yer + ' ' + ad + ' ' + son.y + ' yılında ' + fb(son.v, g) + ' olarak gerçekleşmiştir.');
    }
    var sic = sicrama(s, g);
    if (sic.length) c.push(sic.join(', ') + (sic.length > 1 ? ' yıllarındaki değerler' : ' yılındaki değer') + ' önceki ve sonraki yıllardan belirgin biçimde farklıdır; bu fark gerçek bir değişimi ya da kaynaktaki bir kayıt hatasını yansıtabilir.');
    if (L.tur === 'turkiye') c.push(trCumle(g, s));
    // sıra göstergesinin kendisinde il sırası değerle aynıdır: tekrar edilmez (ilçede il içi sıra yine verilir)
    else { c.push(ustCumle(g, son)); if (!(siraG(g) && L.tur !== 'ilce')) c.push(siraCumle(g, s)); }
    return c.filter(Boolean).join(' ');
  }

  /* ---------------------------------------------------------- gösterge seçimi */
  function sec(t) {
    var ok = ozelKodlar();
    if (!ok) return secOto(t);
    var set = {}, l = []; ok.forEach(function (k) { set[k] = 1; });
    var H0 = I.hiyerarsi(t.gs)[0]; if (!H0) return [];
    H0.altlar.forEach(function (a) { a.gruplar.forEach(function (gr) { gr.gs.forEach(function (x) { if (set[x.g.kod] && seri(x.g).length) l.push(x.g); }); }); });
    return l;
  }
  function secOto(t) {
    var H = I.hiyerarsi(t.gs)[0]; if (!H) return [];
    var puan = function (g, s, tek) {
      return (tek ? 3 : 0) + (g.yon && g.yon !== 'notr' ? 2 : 0) + (g.turetilmis ? 1 : 0) + Math.min(s.length, 10) / 10 - (/ – /.test(gAd(g)) ? 1 : 0);
    };
    var adaylar = H.altlar.map(function (a) {
      return a.gruplar.map(function (gr) {
        var gs = gr.gs.map(function (x) { return x.g; }).map(function (g) { return { g: g, s: seri(g) }; }).filter(function (o) { return o.s.length; });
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
  function temaListesi(gs) {
    var sira = {}, by = {}, out = [];
    I.ST.temalar.forEach(function (t, i) { sira[t.ad] = { i: i, t: t }; });
    gs.forEach(function (g) {
      var k = g.kategori || 'Genel';
      if (!by[k]) { var m = sira[k]; by[k] = { ad: k, renk: m ? m.t.renk : BORDO, aciklama: m ? m.t.aciklama : '', i: m ? m.i : 999, gs: [] }; out.push(by[k]); }
      by[k].gs.push(g);
    });
    return out.sort(function (a, b) { return a.i - b.i; });
  }

  /* ---------------------------------------------------------- nüfus (özet ve genel görünüm için) */
  function nufusG() {
    if (L.tur === 'ilce') {
      if (L.gs.some(function (g) { return g.kod === 'nufus'; })) return ds().byKod.nufus || L.gs.filter(function (g) { return g.kod === 'nufus'; })[0];
      var en = -1, best = null;
      L.gs.forEach(function (g) {
        if (!g.toplanabilir || !/nüfus/i.test(g.ad) || /oranı|yoğunluğu|belediye/i.test(g.ad)) return;
        var ys = yillar(g); if (!ys.length) return;
        var a = L.vals(g, ys[ys.length - 1]) || [], t = 0; a.forEach(function (v) { t += v || 0; });
        t = t * (/toplam/i.test(g.ad) ? 1.0000001 : 1) + ys[ys.length - 1] * 1e-3;
        if (t > en) { en = t; best = g; }
      });
      return best;
    }
    var nk = I.ilNufusKod ? I.ilNufusKod() : null;
    return nk ? ds().byKod[nk] : null;
  }
  function nufusOzet(u) {
    var g = nufusG(); if (!g) return null;
    var s = seri(g, u); if (!s.length) return null;
    var son = s[s.length - 1], o0 = s.filter(function (x) { return x.y <= son.y - 10; }).pop() || s[0];
    return { v: son.v, y: son.y, r: son.r, n: son.n, y0: o0.y, d: o0 !== son && o0.v ? (son.v - o0.v) / o0.v * 100 : null, g: g };
  }

  /* ---------------------------------------------------------- yönetici özeti */
  function ozet() {
    if (L.tur === 'turkiye') return ozetTr();
    var ad = L.ad(U), satir = [], guclu = [], zayif = [], hareket = [], gor = {}, o = nufusOzet(U);
    var nMin = L.tur === 'il' ? 60 : L.tur === 'bolge' ? 6 : Math.max(3, Math.floor(L.birimler.length * 0.75));
    if (o) satir.push(ad + ', ' + o.y + ' yılı itibarıyla ' + VK.fmt(o.v, { ondalik: 0 }) + ' kişilik nüfusuyla ' + (o.r && o.n > 2 ? o.n + ' ' + L.es + ' içinde ' + o.r + '. sıradadır' : 'yer almaktadır') +
      (o.d != null ? '; nüfus ' + o.y0 + ' yılına göre %' + nf(Math.abs(o.d), 1) + ' ' + (o.d >= 0 ? 'artmıştır' : 'azalmıştır') : '') + '.');
    if (L.tur === 'il') { var s0 = I.ilSayilar(U); if (s0.alan) satir.push('İlin yüzölçümü ' + nf(s0.alan, 0) + ' km² olup ' + s0.ilceN + ' ilçesi bulunmaktadır.'); }
    if (L.tur === 'bolge') satir.push(ad + ' ' + L.birimler[U].uye.length + ' ilden oluşur: ' + L.birimler[U].uye.map(function (i) { return VK.iller[i].ad; }).join(', ') + '.');
    if (L.tur === 'ilce') satir.push(ad + ', ' + L.ilAd + ' iline bağlı ' + L.birimler.length + ' ilçeden biridir.');
    L.gs.forEach(function (g) {
      if (!g.yon || g.yon === 'notr' || g.toplanabilir || siraG(g)) return;
      var s = seri(g); if (!s.length) return;
      var son = s[s.length - 1]; if (!son.r || son.n < nMin) return;
      var anahtar = (g.kategori || '') + '|' + g.ad.split(/ – | \(|->/)[0].slice(0, 32);
      if (gor[anahtar]) return; gor[anahtar] = 1;
      var p = son.r / son.n, ust = L.tur === 'bolge' ? son.r === 1 : p <= 0.2, alt = L.tur === 'bolge' ? son.r === son.n : p > 0.8;
      if (ust) guclu.push({ g: g, s: son, p: p });
      if (alt) zayif.push({ g: g, s: son, p: -p });
      var bes = s.filter(function (x) { return x.y <= son.y - 4; }).pop(), esik = Math.max(2, Math.round(son.n * 0.15));
      if (bes && bes.r && (L.tur === 'ilce' || !VK.kirilmalar(ds(), g.kod).some(function (k) { return k.y0 >= bes.y && k.y1 <= son.y; }))) {
        var d = bes.r - son.r; if (Math.abs(d) >= esik) hareket.push({ g: g, d: d, y0: bes.y, r0: bes.r, s: son });
      }
    });
    var l = function (x) { return '<li><b>' + esc(gAd(x.g)) + '</b>: ' + fb(x.s.v, x.g) + ' (' + x.s.y + ', ' + x.s.n + ' ' + L.es + ' içinde ' + x.s.r + '. sıra)</li>'; };
    guclu.sort(function (a, b) { return a.p - b.p; }); zayif.sort(function (a, b) { return a.p - b.p; });
    hareket.sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); });
    var h = '<p>' + esc(satir.join(' ')) + '</p>';
    h += '<p>Bu rapor, Veri Köprüsü\'nde yayımlanan göstergelerden ' + CAP + ' yılı esas alınarak otomatik olarak hazırlanmıştır. Sıralamalarda düşük değerin olumlu kabul edildiği göstergeler (ör. ölüm oranları) en düşük, diğerleri en yüksek değerden başlayarak sıralanır. Yorumlar değerlendirme içermez; yalnızca verideki değişimi, ' + esc(L.ustAd) + ' ile karşılaştırmayı ve ' + L.es + 'ler arasındaki konumu özetler.</p>';
    if (guclu.length) h += '<h3>Sıralamada ilk beşte birlik dilimdeki göstergeler</h3><ul>' + guclu.slice(0, 8).map(l).join('') + '</ul>';
    if (zayif.length) h += '<h3>Sıralamada son beşte birlik dilimdeki göstergeler</h3><ul>' + zayif.slice(0, 8).map(l).join('') + '</ul>';
    if (hareket.length) h += '<h3>Son beş yılda sırası en çok değişen göstergeler</h3><ul>' + hareket.slice(0, 8).map(function (x) {
      return '<li><b>' + esc(gAd(x.g)) + '</b>: ' + x.y0 + ' yılında ' + x.r0 + '. sıradan ' + x.s.y + ' yılında ' + x.s.r + '. sıraya ' + (x.d > 0 ? 'yükselmiştir' : 'düşmüştür') + '.</li>';
    }).join('') + '</ul>';
    return h;
  }
  function ozetTr() {
    var o = nufusOzet(0), satir = [], art = [], azal = [], fark = [], gor = {};
    if (L.tema) {
      var alt0 = (I.hiyerarsi(L.gs)[0] || { altlar: [] }).altlar;
      satir.push(L.tema.ad + ' temasında ' + L.gs.length + ' gösterge ' + (alt0.length > 1 ? alt0.length + ' alt başlıkta toplanmıştır: ' + alt0.map(function (a) { return a.ad; }).join(', ') : 'bulunmaktadır') + '. Rapor her gösterge için Türkiye değerini, illerin ve bölgelerin dağılımını ve ilk/son beş ili verir.');
      o = null;
    }
    if (o) satir.push('Türkiye\'nin nüfusu ' + o.y + ' yılı itibarıyla ' + VK.fmt(o.v, { ondalik: 0 }) + ' kişidir' + (o.d != null ? '; nüfus ' + o.y0 + ' yılına göre %' + nf(Math.abs(o.d), 1) + ' ' + (o.d >= 0 ? 'artmıştır' : 'azalmıştır') : '') + '.');
    if (!L.tema) satir.push('Ülke 81 il, ' + (VK.ilceler || []).length + ' ilçe ve 7 coğrafi bölgeden oluşur.');
    L.gs.forEach(function (g) {
      var s = seri(g); if (s.length < 2) return;
      var son = s[s.length - 1], anahtar = (g.kategori || '') + '|' + g.ad.split(/ – | \(|->/)[0].slice(0, 32);
      if (gor[anahtar]) return; gor[anahtar] = 1;
      var bes = s.filter(function (x) { return x.y <= son.y - 4; }).pop();
      if (bes && bes.v && !VK.kirilmalar(ds(), g.kod).some(function (k) { return k.y0 >= bes.y && k.y1 <= son.y; })) {
        var d = degisim(bes.v, son.v, g);
        if (d && !d.puan && !d.fark && Math.abs(d.d) >= 5 && g.toplanabilir && !/TL/.test(g.birim || '')) (d.d > 0 ? art : azal).push({ g: g, d: d, y0: bes.y, v0: bes.v, s: son });
      }
      if (!g.toplanabilir && g.yon && g.yon !== 'notr') { var dg = dagilim(g, son.y); if (dg && dg.cv != null && dg.vmn > 0) fark.push({ g: g, s: son, d: dg }); }
    });
    art.sort(function (a, b) { return b.d.d - a.d.d; }); azal.sort(function (a, b) { return a.d.d - b.d.d; }); fark.sort(function (a, b) { return b.d.cv - a.d.cv; });
    var l = function (x) { return '<li><b>' + esc(gAd(x.g)) + '</b>: ' + x.y0 + ' yılında ' + fb(x.v0, x.g) + ', ' + x.s.y + ' yılında ' + fb(x.s.v, x.g) + ' (' + dMetin(x.d) + ')</li>'; };
    var h = '<p>' + esc(satir.join(' ')) + '</p>';
    h += '<p>Bu rapor, Veri Köprüsü\'nde yayımlanan göstergelerden ' + CAP + ' yılı esas alınarak otomatik olarak hazırlanmıştır. Türkiye değeri, kaynakta yayımlanmışsa resmî değer; yayımlanmamışsa sayı göstergelerinde il toplamı, oran göstergelerinde 81 ilin ortalamasıdır. İller arasındaki fark değişim katsayısıyla (standart sapma / ortalama) ölçülür.</p>';
    if (art.length) h += '<h3>Son beş yılda en çok artan göstergeler</h3><ul>' + art.slice(0, 8).map(l).join('') + '</ul>';
    if (azal.length) h += '<h3>Son beş yılda en çok azalan göstergeler</h3><ul>' + azal.slice(0, 8).map(l).join('') + '</ul>';
    if (fark.length) h += '<h3>İller arasındaki farkın en büyük olduğu göstergeler</h3><ul>' + fark.slice(0, 8).map(function (x) {
      return '<li><b>' + esc(gAd(x.g)) + '</b> (' + x.s.y + '): en yüksek ' + VK.iller[x.d.mx].ad + ' ' + fb(x.d.vmx, x.g) + ', en düşük ' + VK.iller[x.d.mn].ad + ' ' + fb(x.d.vmn, x.g) + '; en yüksek değer en düşüğün ' + nf(x.d.vmx / x.d.vmn, 1) + ' katı</li>';
    }).join('') + '</ul>';
    return h;
  }

  /* ---------------------------------------------------------- bloklar */
  var sayac;
  function blok(g, renk) {
    var s = seri(g); if (!s.length) return '';
    var son6 = s.slice(-YIL), top = g.toplanabilir, n = ++sayac.t, ad = L.ad(U), kol, rows;
    if (L.tur === 'turkiye') {
      kol = ['Yıl', 'Türkiye', 'Yıllık değişim', 'En yüksek il', 'En düşük il', 'İller arası fark (DK)'];
      rows = son6.map(function (o, i) {
        var onceki = i ? son6[i - 1] : s[s.length - son6.length - 1], d = dagilim(g, o.y);
        return '<tr><td>' + o.y + '</td><td><b>' + f(o.v, g) + '</b></td><td>' + (onceki ? dMetin(degisim(onceki.v, o.v, g)) : '—') + '</td><td>' + (d ? esc(VK.iller[d.mx].ad) + ' ' + f(d.vmx, g) : '—') + '</td><td>' + (d ? esc(VK.iller[d.mn].ad) + ' ' + f(d.vmn, g) : '—') + '</td><td>' + (d && d.cv != null && !top && d.vmn >= 0 && d.cv < 500 ? '%' + nf(d.cv, 1) : '—') + '</td></tr>';
      }).join('');
    } else {
      var sirali = s.some(function (o) { return o.r; });
      var ustYok = siraG(g) || UST_YOK[g.kod] || son6.every(function (o) { return !o.tr; });
      kol = ['Yıl', ad].concat(ustYok ? [] : [L.ustAd, top ? L.ustAd + ' içindeki pay' : L.ustAd + ' = 100']).concat(sirali ? ['Sıra (' + (son6[son6.length - 1].n || '') + ' ' + L.es + ')'] : [], ['Yıllık değişim']);
      rows = son6.map(function (o, i) {
        var onceki = i ? son6[i - 1] : s[s.length - son6.length - 1];
        var oran = o.tr ? (top && o.trTur !== 'ortalama' ? '%' + nf(o.v / o.tr * 100, 2) : nf(o.v / o.tr * 100, 0)) : '—';
        return '<tr><td>' + o.y + '</td><td><b>' + f(o.v, g) + '</b></td>' + (ustYok ? '' : '<td>' + f(o.tr, g) + '</td><td>' + oran + '</td>') + (sirali ? '<td>' + (o.r || '—') + '</td>' : '') + '<td>' + (onceki ? dMetin(degisim(onceki.v, o.v, g)) : '—') + '</td></tr>';
      }).join('');
    }
    return '<article class="kent-g" data-kod="' + esc(g.kod) + '">' +
      '<h4><span>Tablo ' + n + ':</span> ' + esc(ad) + ' – ' + esc(gAd(g)) + (g.birim ? ' <small>(' + esc(g.birim) + ')</small>' : '') + '</h4>' +
      '<div class="kent-g__ic"><table class="kent-tablo"><thead><tr>' + kol.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table>' +
      (s.length > 1 ? sekil('Grafik', gAd(g) + ', ' + s[0].y + '–' + s[s.length - 1].y, cizgi(g, s, renk || BORDO, ad)) : '') + '</div>' +
      '<p class="kent-yorum">' + esc(yorum(g, s)) + '</p>' + (L.tema ? ilSiraTablo(g, s[s.length - 1].y) : '') +
      '<p class="kent-kaynak">' + kaynakYaz(g) + (g.aciklama ? ' · ' + esc(g.aciklama.length > 220 ? g.aciklama.slice(0, 217) + '…' : g.aciklama) : '') + '</p>' +
      '</article>';
  }
  // tema raporu: göstergede ilk ve son 5 il (yönü tanımlı göstergelerde iyi → kötü)
  function ilSiraTablo(g, y) {
    var a = VK.values(ds(), g.kod, y); if (!a) return '';
    var rk = VK.ranks(a, g.yon || 'yuksek_iyi'), l = a.map(function (v, i) { return { i: i, v: v, r: rk.r[i] }; }).filter(function (x) { return x.v != null && x.r; }).sort(function (p, q) { return p.r - q.r; });
    if (l.length < 20) return '';
    var t = VK.turkiye(ds(), g, y), satir = function (x) { return '<tr><td>' + x.r + '</td><td><a href="#/il/' + VK.iller[x.i].slug + '">' + esc(VK.iller[x.i].ad) + '</a></td><td>' + f(x.v, g) + '</td><td>' + (t && t.v ? (g.toplanabilir ? pay(x.v, t.v) : nf(x.v / t.v * 100, 0)) : '—') + '</td></tr>'; };
    var bas = '<thead><tr><th>Sıra</th><th>İl</th><th>Değer (' + y + ')</th><th>' + (g.toplanabilir ? 'Türkiye içindeki pay' : 'Türkiye = 100') + '</th></tr></thead>';
    return '<div class="kent-ilsira"><table class="kent-tablo"><caption>İlk 5 il</caption>' + bas + '<tbody>' + l.slice(0, 5).map(satir).join('') + '</tbody></table>' +
      '<table class="kent-tablo"><caption>Son 5 il</caption>' + bas + '<tbody>' + l.slice(-5).map(satir).join('') + '</tbody></table></div>';
  }
  function pay(v, t) { return t ? '%' + nf(v / t * 100, v / t < 0.01 ? 2 : 1) : '—'; }
  function haritaGostergesi(gs) {
    return gs.filter(function (x) { return x.yon && x.yon !== 'notr' && !x.toplanabilir; })[0] || gs.filter(function (x) { return !x.toplanabilir; })[0] || gs[0];
  }
  function temaGorsel(t, gs) {
    var h = '', kr = L.tur === 'turkiye' ? '' : karne(gs, t.renk), ad = L.ad(U);
    if (kr) h += sekil('Grafik', ad + ', ' + t.ad + ' göstergelerinde ' + L.ustAd + ' ile karşılaştırma (' + L.ustAd + ' = 100)', kr, 'Son yıl değerleri. Yönü tanımlı göstergelerde mavi, değerin ' + L.ustAd + ' değerinden olumlu kabul edilen yönde (yüksek ya da düşük) ayrıştığını, turuncu ters yönde ayrıştığını gösterir.', kaynaklarYaz(gs.filter(function (g) { return !g.toplanabilir; })));
    var g = haritaGostergesi(gs), s = g && seri(g), o = s && s[s.length - 1];
    if (!o) return h ? '<div class="kent-tema__gorsel kent-tema__gorsel--tek">' + h + '</div>' : '';
    if (L.tur === 'ilce') {
      if (GEO) h += sekil('Harita', L.ilAd + ' ilçelerinde ' + kucuk(gAd(g)) + ' (' + o.y + ')', ilceHarita(GEO, VK.ilceVals(L.det, g.kod, o.y) || {}, g, t.renk, L.birimler[U].kod), ad + ' kalın çerçeveyle gösterilmiştir.', kaynakYaz(g));
    } else {
      var sec = L.tur === 'il' ? [U] : L.tur === 'bolge' ? L.birimler[U].uye : [];
      h += sekil('Harita', 'Türkiye\'de ' + kucuk(gAd(g)) + ' (' + o.y + ')', turkiyeHarita(sec, g, o.y, t.renk, L.tur === 'il' ? ad : ''),
        (L.tur === 'il' ? ad + ' kalın çerçeveyle gösterilmiştir; ' : L.tur === 'bolge' ? 'Bölgenin illeri kalın çerçeveyle gösterilmiştir; ' : '') + (ikiYon(VK.values(ds(), g.kod, o.y) || []) ? 'kırmızı tonlar eksi, mavi tonlar artı değerleri gösterir; her iki grup kendi içinde ortancadan ikiye ayrılmıştır.' : 'renkler 81 ilin beşte birlik dilimleridir.'), kaynakYaz(g));
      if (L.tur === 'turkiye') {
        var bv = bolgeDegerleri(g, o.y), B = bolgeler();
        if (bv) h += sekil('Grafik', 'Bölgelere göre ' + kucuk(gAd(g)) + ' (' + o.y + ')', cubuk(B.map(function (b, i) { return { ad: b.kisa, v: bv[i] }; }).filter(function (r) { return r.v != null; }).sort(function (a, b) { return b.v - a.v; }), g, t.renk),
          g.toplanabilir ? 'Bölgedeki illerin toplamı.' : 'Bölgedeki illerin nüfus ağırlıklı ortalaması.', kaynakYaz(g));
      }
      if (L.tur === 'bolge') {
        var a = VK.values(ds(), g.kod, o.y) || [];
        h += sekil('Grafik', ad + ' illerinde ' + kucuk(gAd(g)) + ' (' + o.y + ')', cubuk(L.birimler[U].uye.map(function (i) { return { ad: VK.iller[i].ad, v: a[i] }; }).filter(function (r) { return r.v != null; }).sort(function (p, q) { return q.v - p.v; }), g, t.renk), '', kaynakYaz(g));
      }
    }
    var adet = (h.match(/<figure/g) || []).length;
    return h ? '<div class="kent-tema__gorsel' + (adet > 1 ? '' : ' kent-tema__gorsel--tek') + '">' + h + '</div>' : '';
  }

  /* ---------------------------------------------------------- il raporu ekleri: piramit, ilçe nüfusları, tarım */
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
      var ys = VK.ilceYears(det, kod).filter(function (x) { return x <= CAP; }); if (!ys.length) return '';
      var y = ys[ys.length - 1], y0 = ys.filter(function (x) { return x <= y - 5; }).pop() || ys[0], m = VK.ilceVals(det, kod, y) || {}, m0 = VK.ilceVals(det, kod, y0) || {};
      var list = (VK.ilceByPlaka[il.kod] || []).map(function (x) { return { x: x, v: m[x.kod], v0: m0[x.kod] }; }).filter(function (r) { return r.v != null; }).sort(function (a, b) { return b.v - a.v; });
      if (!list.length) return '';
      var top = list.reduce(function (a, r) { return a + r.v; }, 0), n = ++sayac.t, ng = { ondalik: 0, toplanabilir: true };
      var gorsel = I.ilceGeo(il.kod).then(function (geo) {
        return (geo ? sekil('Harita', il.ad + ' ilçelerinin nüfusu (' + y + ')', ilceHarita(geo, m, ng, BORDO), '', sabitYaz('TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi', 'https://veriportali.tuik.gov.tr')) : '') +
          sekil('Grafik', il.ad + ' ilçelerinin nüfusu (' + y + ')', cubuk(list.map(function (r) { return { ad: I.ilceAdi(r.x), v: r.v }; }), ng, BORDO));
      }, function () { return ''; });
      return gorsel.then(function (gh) { return '<div class="kent-iki kent-iki--ilce">' + gh + '</div>' + '<article class="kent-g"><h4><span>Tablo ' + n + ':</span> ' + esc(il.ad) + ' ilçelerinin nüfusu</h4><table class="kent-tablo kent-tablo--genis"><thead><tr><th>İlçe</th><th>Nüfus (' + y + ')</th><th>İl içindeki pay</th>' + (y0 !== y ? '<th>' + y0 + '–' + y + ' değişim</th>' : '') + '</tr></thead><tbody>' +
        list.map(function (r) { return '<tr><td>' + esc(I.ilceAdi(r.x)) + '</td><td><b>' + nf(r.v, 0) + '</b></td><td>%' + nf(r.v / top * 100, 1) + '</td>' + (y0 !== y ? '<td>' + (r.v0 ? (r.v > r.v0 ? '+' : r.v < r.v0 ? '−' : '') + '%' + nf(Math.abs((r.v - r.v0) / r.v0 * 100), 1) : '—') + '</td>' : '') + '</tr>'; }).join('') +
        '</tbody></table><p class="kent-yorum">' + esc(il.ad + ' ilinin en kalabalık ilçesi ' + I.ilceAdi(list[0].x) + ' (' + nf(list[0].v, 0) + ' kişi; il nüfusundaki payı %' + nf(list[0].v / top * 100, 1) + '); en az nüfuslu ilçesi ise ' + I.ilceAdi(list[list.length - 1].x) + ' olup nüfusu ' + nf(list[list.length - 1].v, 0) + ' kişidir.' +
          (y0 !== y ? ' ' + y0 + '–' + y + ' döneminde nüfusu artan ilçe sayısı ' + list.filter(function (r) { return r.v0 && r.v > r.v0; }).length + ', azalan ilçe sayısı ' + list.filter(function (r) { return r.v0 && r.v < r.v0; }).length + '.' : '')) + '</p><p class="kent-kaynak">' + sabitYaz('TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi', 'https://veriportali.tuik.gov.tr') + '</p></article>'; });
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


  /* ---------------------------------------------------------- il raporu: ilçeler arası karşılaştırma */
  function ilceKarsilastirma(il, no) {
    return Promise.all([I.loadDetay(il.kod), I.ilceGeo(il.kod)]).then(function (r) {
      var det = r[0], geo = r[1]; if (!det) return '';
      var LI = ilceDuzey(il.kod, det), B = LI.birimler; if (B.length < 3) return '';
      // her göstergenin rapor yılına kadarki son yılı; ilçelerin en az %60'ında veri olmalı
      var son = function (g) { var ys = LI.years(g).filter(function (y) { return y <= CAP; }); for (var i = ys.length - 1; i >= 0; i--) { var a = LI.vals(g, ys[i]); if (a && a.filter(function (v) { return v != null; }).length >= B.length * 0.6) return { y: ys[i], a: a }; } return null; };
      var aday = LI.gs.filter(function (g) { return !siraG(g); }).map(function (g) { var o = son(g); return o ? { g: g, y: o.y, a: o.a } : null; }).filter(Boolean);
      if (!aday.length) return '';
      // seçim: ilçe nüfusu + temalara dağılmış, yönü tanımlı oran göstergeleri (ilçe büyüklüğünden bağımsız karşılaştırma)
      var nuf = aday.filter(function (o) { return o.g.kod === 'nufus'; })[0] || aday.filter(function (o) { return o.g.toplanabilir && /nüfus/i.test(o.g.ad) && !/oranı|yoğunluğu|belediye|erkek|kadın/i.test(o.g.ad); }).sort(function (p, q) { return (/toplam/i.test(q.g.ad) - /toplam/i.test(p.g.ad)) || q.y - p.y; })[0];
      var puan = function (o) { return (o.g.yon && o.g.yon !== 'notr' ? 4 : 0) + (o.g.toplanabilir ? 0 : 3) + (/sege/i.test(o.g.ad) ? 3 : 0) - (/ – /.test(gAd(o.g)) ? 2 : 0) + (o.y >= CAP - 2 ? 1 : 0); };
      var tema = {}, sec = [];
      aday.filter(function (o) { return o !== nuf && !(o.g.toplanabilir && /nüfus/i.test(o.g.ad)); }).sort(function (p, q) { return puan(q) - puan(p); }).forEach(function (o) {
        var k = o.g.kategori || 'Genel', kok = gAd(o.g).split(' – ')[0];
        if (sec.length >= 9 || (tema[k] || 0) >= 2 || sec.some(function (x) { return gAd(x.g).split(' – ')[0] === kok; })) return;
        tema[k] = (tema[k] || 0) + 1; sec.push(o);
      });
      var tum = (nuf ? [nuf] : []).concat(sec);
      if (!tum.length) return '';
      var nT = 0, h = '<section class="kent-bolum" id="kb-ilce"><h2>' + no + '. İlçeler arası karşılaştırma</h2>';
      h += '<p>' + esc(il.ad + ' ilinin ' + B.length + ' ilçesi aşağıdaki göstergelerde karşılaştırılmıştır. Her gösterge için ' + CAP + ' yılına kadarki en güncel yıl kullanılır; ilçe büyüklüğünden bağımsız karşılaştırma için mümkün olduğunca oran göstergeleri seçilmiştir. Sıralamalarda düşük değerin olumlu kabul edildiği göstergelerde en düşük, diğerlerinde en yüksek değer 1. sıradadır.') + '</p>';
      // 1) özet tablo: ilçeler × göstergeler
      var kolon = tum.slice(0, 7);
      var sira = kolon.map(function (o) { return VK.ranks(o.a, o.g.yon); });
      var satirlar = B.map(function (x, i) { return { x: x, i: i }; }).sort(function (p, q) { var a = kolon[0].a; return (a[q.i] || 0) - (a[p.i] || 0); });
      nT++;
      h += '<article class="kent-g"><h4><span>Tablo 0:</span> ' + esc(il.ad) + ' ilçelerinin karşılaştırması</h4><div class="kent-tablo-kay"><table class="kent-tablo kent-tablo--ilcekars"><thead><tr><th>İlçe</th>' +
        kolon.map(function (o) { return '<th>' + esc(gAd(o.g)) + (o.g.birim ? ' <small>(' + esc(o.g.birim) + ')</small>' : '') + '<br><small>' + o.y + '</small></th>'; }).join('') + '</tr></thead><tbody>' +
        satirlar.map(function (s) {
          return '<tr><td>' + esc(I.ilceAdi(s.x)) + '</td>' + kolon.map(function (o, k) {
            var v = o.a[s.i], rk = sira[k].r[s.i], n = sira[k].n, cls = rk === 1 ? ' class="ust"' : rk === n && n > 2 ? ' class="alt"' : '';
            return '<td' + cls + '>' + (v == null ? '—' : f(v, o.g) + (rk ? ' <small>(' + rk + ')</small>' : '')) + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div><p class="kent-kaynak">Parantez içindeki sayı ilçenin il içindeki sırasıdır. ' + kaynaklarYaz(kolon.map(function (o) { return o.g; })) + '</p></article>';
      // 2) gösterge başına harita, çubuk grafik ve yorum
      tum.slice(0, 6).forEach(function (o) {
        var g = o.g, a = o.a, rk = VK.ranks(a, g.yon), l = B.map(function (x, i) { return { x: x, v: a[i], r: rk.r[i] }; }).filter(function (q) { return q.v != null; });
        var st = VK.stats(a), sirali = l.slice().sort(function (p, q) { return q.v - p.v; }), ust = sirali[0], alt = sirali[sirali.length - 1];
        var ilD = VK.ilceIlDegeri(det, g, o.y), c = [];
        c.push(o.y + ' yılında ' + kucuk(gAd(g)) + ' en yüksek ' + I.ilceAdi(ust.x) + ' (' + fb(ust.v, g) + '), en düşük ' + I.ilceAdi(alt.x) + ' (' + fb(alt.v, g) + ') ilçesindedir.');
        if (alt.v > 0 && ust.v / alt.v >= 1.5) c.push('En yüksek değer en düşüğün ' + nf(ust.v / alt.v, ust.v / alt.v < 10 ? 1 : 0) + ' katıdır.');
        if (g.toplanabilir && ilD && ilD.v) c.push('En büyük ilçenin il toplamındaki payı %' + nf(ust.v / ilD.v * 100, 1) + '.');
        else if (st && st.mean > 0 && st.min >= 0 && !g.toplanabilir) c.push('İlçeler arasındaki farkı gösteren değişim katsayısı %' + nf(st.sd / Math.abs(st.mean) * 100, 1) + (ilD ? '; ilçe ortalaması ' + fb(ilD.v, g) : '') + '.');
        var t = VK.ilceTrSira(det, g.kod, ust.x.kod);
        if (t && t.y === o.y) c.push(I.ilceAdi(ust.x) + ', Türkiye\'deki ' + t.n + ' ilçe içinde ' + t.r + '. sıradadır.');
        // dönem değişimi: 5 yıl önceye göre ilçelerin sıra hareketi
        var ys = LI.years(g).filter(function (y) { return y <= o.y - 4; }), y0 = ys[ys.length - 1];
        if (y0) {
          var a0 = LI.vals(g, y0), r0 = a0 ? VK.ranks(a0, g.yon) : null, mv = [];
          if (r0) l.forEach(function (q) { var i = B.indexOf(q.x); if (r0.r[i] && q.r) mv.push({ x: q.x, d: r0.r[i] - q.r }); });
          mv.sort(function (p, q) { return q.d - p.d; });
          if (mv.length && mv[0].d >= 2) c.push(y0 + '–' + o.y + ' döneminde sırası en çok yükselen ilçe ' + I.ilceAdi(mv[0].x) + ' (' + mv[0].d + ' basamak)' + (mv[mv.length - 1].d <= -2 ? ', sırası en çok düşen ' + I.ilceAdi(mv[mv.length - 1].x) + ' (' + (-mv[mv.length - 1].d) + ' basamak)' : '') + ' olmuştur.');
        }
        var vals = VK.ilceVals(det, g.kod, o.y) || {}, renk = (I.ST.temalar.filter(function (x) { return x.ad === g.kategori; })[0] || {}).renk || BORDO;
        h += '<article class="kent-g"><h4><span>Tablo 0:</span> ' + esc(il.ad) + ' ilçelerinde ' + esc(kucuk(gAd(g))) + (g.birim ? ' <small>(' + esc(g.birim) + ')</small>' : '') + ' (' + o.y + ')</h4>' +
          '<div class="kent-iki kent-iki--ilce">' + (geo ? sekil('Harita', il.ad + ' ilçelerinde ' + kucuk(gAd(g)) + ' (' + o.y + ')', ilceHarita(geo, vals, g, renk)) : '') +
          sekil('Grafik', il.ad + ' ilçelerinde ' + kucuk(gAd(g)) + ' (' + o.y + ')', cubuk(sirali.slice(0, 25).map(function (q) { return { ad: I.ilceAdi(q.x), v: q.v }; }), g, renk), sirali.length > 25 ? 'En yüksek 25 ilçe.' : '') + '</div>' +
          '<p class="kent-yorum">' + esc(c.join(' ')) + '</p><p class="kent-kaynak">' + kaynakYaz(g) + '</p></article>';
      });
      return h + '</section>';
    }, function () { return ''; });
  }

  /* ---------------------------------------------------------- okuyucunun seçimi: rapora girecek göstergeler ve ek bölümler
     kodlar: null = otomatik (her temada en fazla TEMA_BASINA), dizi = okuyucunun seçtiği göstergeler; ekler: kapatılanlar false.
     Seçim rapor türü başına bu tarayıcıda saklanır (il raporu seçimi bütün illerde geçerlidir). */
  var EK_TUM = ['tum', 'Ek: Tüm göstergeler tablosu'];
  var EKLER = {
    il: [['hemsehri', 'Hemşehri ve göç'], ['piramit', 'Yaş ve cinsiyet yapısı (nüfus piramidi)'], ['ilce', 'İlçelerin nüfusu'], ['tarim', 'Öne çıkan tarım ve hayvancılık ürünleri'], ['ilcekars', 'İlçeler arası karşılaştırma'], EK_TUM],
    ilce: [EK_TUM], bolge: [EK_TUM], turkiye: [EK_TUM]
  };
  var SEC_BELLEK = {};
  function secimAl(tur) {
    if (!(tur in SEC_BELLEK)) {
      var s = null;
      try { s = JSON.parse(localStorage.getItem('vk-rapor-secim-' + tur) || 'null'); } catch (e) { s = null; }
      SEC_BELLEK[tur] = s && typeof s === 'object' ? s : null;
    }
    return SEC_BELLEK[tur] || { kodlar: null, ekler: {} };
  }
  function secimYaz(tur, s) {
    SEC_BELLEK[tur] = s;
    try { if (s) localStorage.setItem('vk-rapor-secim-' + tur, JSON.stringify(s)); else localStorage.removeItem('vk-rapor-secim-' + tur); } catch (e) { /* gizli mod: seçim yalnızca bu sayfa açıkken geçerli */ }
  }
  function ekAcik(ad) { return L.tema ? false : (secimAl(L.tur).ekler || {})[ad] !== false; }
  function ozelKodlar() { if (L.tema) return null; var k = secimAl(L.tur).kodlar; return Array.isArray(k) ? k : null; }
  function otoKodlar() { var l = []; temaListesi(L.gs).forEach(function (t) { secOto(t).forEach(function (g) { l.push(g.kod); }); }); return l; }
  function secimDurum() {
    var ok = ozelKodlar();
    return ok ? 'Seçiminiz: ' + ok.length + ' gösterge' : 'Önerilen seçim: her temadan en fazla ' + TEMA_BASINA + ' gösterge';
  }
  function ogeAdi(gr, x) { return gr.tek ? gAd(x.g) : gr.ad + ' › ' + x.etiket; }
  function secimPanelCiz(p, yenile) {
    var mevcut = secimAl(L.tur), secili = {}, ekS = {};
    (mevcut.kodlar || otoKodlar()).forEach(function (k) { secili[k] = 1; });
    (EKLER[L.tur] || []).forEach(function (e) { ekS[e[0]] = (mevcut.ekler || {})[e[0]] !== false; });
    var H = I.hiyerarsi(L.gs), top = 0;
    var temalar = H.map(function (t, ti) {
      var altlar = t.altlar.map(function (a) {
        var l = [];
        a.gruplar.forEach(function (gr) { gr.gs.forEach(function (x) { if (seri(x.g).length) l.push({ kod: x.g.kod, ad: ogeAdi(gr, x) }); }); });
        return { ad: a.ad, l: l };
      }).filter(function (a) { return a.l.length; });
      return { ad: t.ad, renk: t.renk, ti: ti, altlar: altlar };
    }).filter(function (t) { return t.altlar.length; });
    var h = '<div class="kent-secim__bas"><h2>Rapora girecek göstergeler</h2><p>İşaretlediğiniz göstergeler raporda tablo, grafik ve yorumla yer alır. Seçiminiz bu tarayıcıda saklanır ve bütün ' +
      { il: 'il', ilce: 'ilçe', bolge: 'bölge', turkiye: 'Türkiye' }[L.tur] + ' raporlarında kullanılır. "Önerilen seçim" her temadan en fazla ' + TEMA_BASINA + ' göstergeyi otomatik seçer.</p></div>' +
      '<div class="kent-secim__arac"><input type="search" class="kent-secim__ara" placeholder="Gösterge ara" aria-label="Gösterge ara">' +
      '<button type="button" class="btn btn--sm" data-k="oto">Önerilen seçim</button><button type="button" class="btn btn--sm" data-k="tum">Tümünü seç</button><button type="button" class="btn btn--sm" data-k="hic">Seçimi temizle</button></div>';
    if ((EKLER[L.tur] || []).length) h += '<fieldset class="kent-secim__ekler"><legend>Ek bölümler</legend>' + EKLER[L.tur].map(function (e) { return '<label><input type="checkbox" data-ek="' + e[0] + '"' + (ekS[e[0]] ? ' checked' : '') + '> ' + esc(e[1]) + '</label>'; }).join('') + '</fieldset>';
    h += '<div class="kent-secim__liste">' + temalar.map(function (t) {
      return '<div class="kent-secim__tema" style="--c:' + t.renk + '" data-ti="' + t.ti + '"><div class="kent-secim__tbas"><label><input type="checkbox" data-tema="' + t.ti + '"> <b>' + esc(t.ad) + '</b></label><small data-say="' + t.ti + '"></small>' +
        '<button type="button" class="kent-secim__ac" aria-expanded="false" data-ac="' + t.ti + '">Göstergeler</button></div><div class="kent-secim__ic" hidden>' +
        t.altlar.map(function (a) {
          top += a.l.length;
          return (t.altlar.length > 1 ? '<p class="kent-secim__alt">' + esc(a.ad) + '</p>' : '') + '<ul>' + a.l.map(function (o) { return '<li><label><input type="checkbox" data-kod="' + esc(o.kod) + '"' + (secili[o.kod] ? ' checked' : '') + '> ' + esc(o.ad) + '</label></li>'; }).join('') + '</ul>';
        }).join('') + '</div></div>';
    }).join('') + '</div><div class="kent-secim__son"><span class="kent-secim__say" role="status"></span><button type="button" class="btn btn--sm btn--solid" data-k="uygula">Raporu bu seçimle oluştur</button><button type="button" class="btn btn--sm" data-k="kapat">Vazgeç</button></div>';
    p.innerHTML = h;
    var q = function (s) { return p.querySelectorAll(s); }, kutular = q('input[data-kod]');
    var guncelle = function () {
      q('.kent-secim__tema').forEach(function (tb) {
        var k = tb.querySelectorAll('input[data-kod]'), n = 0; k.forEach(function (x) { if (x.checked) n++; });
        var tk = tb.querySelector('input[data-tema]'); tk.checked = n === k.length; tk.indeterminate = n > 0 && n < k.length;
        tb.querySelector('[data-say]').textContent = n + ' / ' + k.length;
      });
      var n = 0; kutular.forEach(function (x) { if (x.checked) n++; });
      p.querySelector('.kent-secim__say').textContent = n + ' / ' + top + ' gösterge seçili' + (n > 150 ? '. Çok sayıda gösterge raporu uzatır; hazırlanması biraz sürebilir.' : n === 0 ? '. Gösterge seçmezseniz rapor yalnızca genel görünümü ve ek bölümleri içerir.' : '.');
    };
    var hepsi = function (f) { kutular.forEach(function (x) { x.checked = f(x.dataset.kod); }); guncelle(); };
    p.addEventListener('change', function (e) {
      var t = e.target;
      if (t.dataset.tema != null) { t.closest('.kent-secim__tema').querySelectorAll('input[data-kod]').forEach(function (x) { if (!x.closest('li').hidden) x.checked = t.checked; }); }
      guncelle();
    });
    p.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ac != null) { var ic = b.parentNode.nextElementSibling, ac = ic.hidden; ic.hidden = !ac; b.setAttribute('aria-expanded', String(ac)); return; }
      var k = b.dataset.k;
      if (k === 'oto') { var o = {}; otoKodlar().forEach(function (x) { o[x] = 1; }); hepsi(function (x) { return !!o[x]; }); q('input[data-ek]').forEach(function (x) { x.checked = true; }); }
      else if (k === 'tum') hepsi(function () { return true; });
      else if (k === 'hic') hepsi(function () { return false; });
      else if (k === 'kapat') { p.hidden = true; var ab = document.getElementById('kent-secim-ac'); if (ab) { ab.setAttribute('aria-expanded', 'false'); ab.focus(); } }
      else if (k === 'uygula') {
        var kodlar = [], ekler = {}, oto = otoKodlar(), farkli, tumAcik = true;
        kutular.forEach(function (x) { if (x.checked) kodlar.push(x.dataset.kod); });
        q('input[data-ek]').forEach(function (x) { if (!x.checked) { ekler[x.dataset.ek] = false; tumAcik = false; } });
        farkli = kodlar.length !== oto.length || oto.some(function (x) { return kodlar.indexOf(x) < 0; });
        secimYaz(L.tur, farkli || !tumAcik ? { kodlar: farkli ? kodlar : null, ekler: ekler } : null);
        yenile();
      }
    });
    p.querySelector('.kent-secim__ara').addEventListener('input', function () {
      var tr = function (x) { return String(x || '').toLocaleLowerCase('tr'); }, s = tr(this.value.trim());
      q('.kent-secim__tema').forEach(function (tb) {
        var gor = 0;
        tb.querySelectorAll('li').forEach(function (li) { var v = !s || tr(li.textContent).indexOf(s) >= 0; li.hidden = !v; if (v) gor++; });
        tb.querySelectorAll('.kent-secim__alt').forEach(function (al) { var ul = al.nextElementSibling; al.hidden = !!s && !ul.querySelector('li:not([hidden])'); });
        tb.hidden = !!s && !gor;
        var ic = tb.querySelector('.kent-secim__ic'); ic.hidden = !s; tb.querySelector('[data-ac]').setAttribute('aria-expanded', String(!!s));
      });
    });
    guncelle();
  }

  /* ---------------------------------------------------------- ek: tüm göstergeler (son değer, üst düzey, sıra) */
  function sonDeger(g) {
    var ys = yillar(g);
    for (var i = ys.length - 1; i >= 0; i--) { var a = L.vals(g, ys[i]); if (a && a[U] != null) return { y: ys[i], v: a[U], a: a }; }
    return null;
  }
  function ekSatir(g, ad) {
    var o = sonDeger(g); if (!o) return '';
    if (L.tur === 'turkiye') return '<tr><td>' + esc(ad) + '</td><td>' + o.y + '</td><td><b>' + esc(fb(o.v, g)) + '</b></td></tr>';
    var t = L.ust ? L.ust(g, o.y) : null, r = L.siralanir(g) && !siraG(g) ? VK.ranks(o.a, g.yon) : null;
    return '<tr><td>' + esc(ad) + '</td><td>' + o.y + '</td><td><b>' + esc(fb(o.v, g)) + '</b></td><td>' + (t && t.v != null ? esc(fb(t.v, g)) : '—') + '</td><td>' + (r && r.r[U] ? r.r[U] + ' / ' + r.n : '—') + '</td></tr>';
  }
  function ekBaslik() { return '<thead><tr><th>Gösterge</th><th>Yıl</th><th>' + esc(L.ad(U)) + '</th>' + (L.tur === 'turkiye' ? '' : '<th>' + esc(L.ustAd) + '</th><th>Sıra</th>') + '</tr></thead>'; }
  function tumEk() {
    var H = I.hiyerarsi(L.gs), say = 0, sut = L.tur === 'turkiye' ? 3 : 5;
    var ic = H.map(function (t) {
      var govde = t.altlar.map(function (a) {
        var s = a.gruplar.map(function (gr) { return gr.gs.map(function (x) { return ekSatir(x.g, ogeAdi(gr, x)); }).join(''); }).join('');
        return s ? (t.altlar.length > 1 ? '<tr class="kent-ek__alt"><th colspan="' + sut + '">' + esc(a.ad) + '</th></tr>' : '') + s : '';
      }).join('');
      if (!govde) return '';
      say += (govde.match(/<tr>/g) || []).length;
      return '<section class="kent-tema kent-ek" style="--c:' + t.renk + '"><h3>' + esc(t.ad) + '</h3><div class="kent-tablo-kay"><table class="kent-tablo kent-tablo--genis kent-ek__tablo">' + ekBaslik() + '<tbody>' + govde + '</tbody></table></div></section>';
    }).join('');
    if (!ic) return '';
    var not = L.ad(U) + ' için yayımlanan ' + nf(say, 0) + ' göstergenin ' + CAP + ' yılına kadarki son değeri. ' +
      (L.tur === 'turkiye' ? '' : '"' + L.ustAd + '" sütunu aynı yıl için ' + L.ustAd + ' değeridir. "Sıra", ' + L.es + 'ler içindeki sıradır (sıra / veri bulunan ' + L.es + ' sayısı); düşük değerin olumlu kabul edildiği göstergelerde en düşük, diğerlerinde en yüksek değer 1. sıradadır. ') +
      'Göstergelerin tanımı ve kaynağı Veri Köprüsü\'ndeki gösterge sayfalarındadır.';
    return '<section class="kent-bolum" id="kb-ek" style="--c:#7D1D33"><h2>Ek: Tüm göstergeler</h2><p class="kent-tema__ac">' + esc(not) + '</p>' + ic + '</section>';
  }

  /* ---------------------------------------------------------- il raporu eki: hemşehri ve göç (TÜİK ADNKS, nüfusa kayıtlı il ve doğum yeri) */
  var HEMS = null;
  function hemsehriVeri() {
    if (!HEMS) HEMS = fetch('veri/hemsehri.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    return HEMS;
  }
  function hemsehriBolum(il) {
    return hemsehriVeri().then(function (d) {
      if (!d || !d.kutuk || !d.kutuk.m || !d.dogum || !d.dogum.m) return '';
      var hi = {}, vi = {}; d.iller.forEach(function (x, i) { hi[x.kod] = i; }); VK.iller.forEach(function (x, i) { vi[x.kod] = i; });
      var k = hi[il.kod]; if (k == null) return '';
      var K = d.kutuk, D = d.dogum, n = d.iller.length, top = function (a) { return a.reduce(function (t, v) { return t + (v || 0); }, 0); };
      var kSat = top(K.m[k]), kSelf = K.m[k][k], dSat = top(D.m[k]), dSelf = D.m[k][k], kRes = 0, dRes = (D.yurt_disi ? D.yurt_disi[k] || 0 : 0) + (D.bilinmeyen ? D.bilinmeyen[k] || 0 : 0);
      for (var i = 0; i < n; i++) { kRes += K.m[i][k] || 0; dRes += D.m[i][k] || 0; }
      if (!kSat || !dSat) return '';
      var nereye = [], nereden = [], dizi = VK.iller.map(function () { return null; });
      for (var j = 0; j < n; j++) {
        if (j === k) continue;
        var ad = d.iller[j].ad;
        nereye.push({ ad: ad, v: K.m[k][j] || 0 }); nereden.push({ ad: ad, v: K.m[j][k] || 0 });
        if (vi[d.iller[j].kod] != null) dizi[vi[d.iller[j].kod]] = K.m[k][j] || 0;
      }
      nereye.sort(function (a, b) { return b.v - a.v; }); nereden.sort(function (a, b) { return b.v - a.v; });
      var kDis = kSat - kSelf, resDis = kRes - kSelf, yil = K.yil, Y = '%', nk = { ondalik: 0, toplanabilir: true, birim: 'kişi', dizi: dizi, yokGizle: true };
      var kay = sabitYaz('TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi', 'https://veriportali.tuik.gov.tr');
      var tablo = function (baslik, l, payda, sutun) {
        return '<article class="kent-g"><h4><span>Tablo 0:</span> ' + esc(baslik) + '</h4><div class="kent-tablo-kay"><table class="kent-tablo"><thead><tr><th>İl</th><th>Kişi</th><th>' + esc(sutun) + '</th></tr></thead><tbody>' +
          l.slice(0, 10).map(function (r) { return '<tr><td>' + esc(r.ad) + '</td><td><b>' + nf(r.v, 0) + '</b></td><td>' + Y + nf(payda ? r.v / payda * 100 : 0, 1) + '</td></tr>'; }).join('') + '</tbody></table></div></article>';
      };
      var kut = kutular([
        ['Nüfusa kayıtlı (' + yil + ')', nf(kSat, 0), 'il içinde yaşayan: %' + nf(kSelf / kSat * 100, 1)],
        ['İlde doğan (' + D.yil + ')', nf(dSat, 0), 'il içinde yaşayan: %' + nf(dSelf / dSat * 100, 1)],
        ['İlde yaşayıp başka ile kayıtlı', nf(resDis, 0), 'il nüfusunun %' + nf(kRes ? resDis / kRes * 100 : 0, 1) + ' kadarı'],
        ['Kayıtlı / doğan oranı', nf(kSat / dSat, 2), 'nüfusa kayıtlı kişi ÷ ilde doğan kişi']
      ]);
      var yorumT = il.ad + ' iline nüfusa kayıtlı ' + nf(kSat, 0) + ' kişiden ' + nf(kSelf, 0) + ' kişi (%' + nf(kSelf / kSat * 100, 1) + ') il içinde, ' + nf(kDis, 0) + ' kişi başka illerde yaşamaktadır. ' +
        il.ad + ' ilinde doğan ' + nf(dSat, 0) + ' kişiden ' + nf(dSelf, 0) + ' kişi (%' + nf(dSelf / dSat * 100, 1) + ') il içinde yaşamaktadır. ' +
        'Nüfusa kayıtlı kişi sayısının ilde doğan kişi sayısına oranı ' + nf(kSat / dSat, 2) + '. ' +
        (nereye[0] && nereye[0].v ? 'Başka illerde yaşayan kayıtlıların en kalabalık olduğu il ' + nereye[0].ad + ' (' + nf(nereye[0].v, 0) + ' kişi); ' : '') +
        (nereden[0] && nereden[0].v ? 'ilde yaşayıp başka bir ile kayıtlı olanların en kalabalık grubu ' + nereden[0].ad + ' iline kayıtlıdır (' + nf(nereden[0].v, 0) + ' kişi).' : '');
      var gocGs = L.gs.filter(function (g) { return /göç/i.test(g.ad) && sonDeger(g); });
      var goc = gocGs.length ? '<article class="kent-g"><h4><span>Tablo 0:</span> ' + esc(il.ad) + ' – göç göstergeleri</h4><div class="kent-tablo-kay"><table class="kent-tablo kent-tablo--genis kent-ek__tablo">' + ekBaslik() + '<tbody>' + gocGs.map(function (g) { return ekSatir(g, gAd(g)); }).join('') + '</tbody></table></div><p class="kent-kaynak">' + kaynaklarYaz(gocGs) + '</p></article>' : '';
      return '<section class="kent-alt kent-hemsehri"><h3>Hemşehri ve göç</h3>' +
        '<div class="kent-iki">' + sekil('Harita', il.ad + ' iline nüfusa kayıtlı olup başka illerde yaşayanlar (' + yil + ')', turkiyeHarita([U], nk, null, '#7D1D33', il.ad), il.ad + ' kalın çerçeveyle gösterilmiştir; renkler kişi sayısının beşte birlik dilimleridir.', kay) + kut + '</div>' +
        '<p class="kent-yorum">' + esc(yorumT) + '</p>' +
        '<div class="kent-iki">' + tablo(il.ad + ' iline kayıtlı olanların en çok yaşadığı iller', nereye, kDis, 'İl dışındakiler içinde pay') +
        tablo(il.ad + ' ilinde yaşayanların en çok kayıtlı olduğu iller', nereden, resDis, 'Başka ile kayıtlılar içinde pay') + '</div>' + goc +
        '<p class="kent-kaynak">' + kay + '. Nüfusa kayıtlı il, kişinin nüfus kütüğünün bulunduğu ildir; genellikle aileden (çoğunlukla babadan) geçer ve kişinin doğduğu ya da yaşadığı ilden farklı olabilir. ' +
        'İllerin tamamı ve doğum yerine göre ayrıntı: <a href="#/hemsehri?il=' + esc(il.slug) + '">Hemşehri haritası</a>.</p></section>';
    }, function () { return ''; });
  }

  /* ---------------------------------------------------------- genel görünüm */
  function kutular(k) {
    return '<div class="kent-kutular kent-kutular--dik">' + k.map(function (x) { return '<div class="vk-pir-kutu"><span>' + esc(x[0]) + '</span><strong>' + esc(x[1]) + '</strong>' + (x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>';
  }
  function genelGorunum() {
    var ad = L.ad(U), o = nufusOzet(U), k = [], gorsel = '';
    var nd = o && o.d != null ? ['Nüfus değişimi', (o.d > 0 ? '+' : o.d < 0 ? '−' : '') + '%' + nf(Math.abs(o.d), 1), o.y0 + '–' + o.y] : null;
    if (L.tur === 'il') {
      var s0 = I.ilSayilar(U), il = VK.iller[U];
      if (o) k.push(['Nüfus (' + o.y + ')', VK.fmt(o.v, { ondalik: 0 }), '81 il içinde ' + o.r + '. sırada']);
      if (s0.alan) k.push(['Yüzölçümü', nf(s0.alan, 0) + ' km²', o ? 'km² başına ' + nf(o.v / s0.alan, 0) + ' kişi' : '']);
      k.push(['İlçe sayısı', String(s0.ilceN || '—'), il.bolge + ' Bölgesi']);
      gorsel = sekil('Harita', ad + ' ilinin Türkiye\'deki konumu', turkiyeHarita([U], null, null, BORDO, ad));
    } else if (L.tur === 'bolge') {
      var b = L.birimler[U], alan = 0; b.uye.forEach(function (i) { alan += I.ilSayilar(i).alan || 0; });
      if (o) k.push(['Nüfus (' + o.y + ')', VK.fmt(o.v, { ondalik: 0 }), '7 bölge içinde ' + o.r + '. sırada']);
      k.push(['İl sayısı', String(b.uye.length), b.uye.reduce(function (t, i) { return t + (VK.ilceByPlaka[i + 1] || []).length; }, 0) + ' ilçe']);
      if (alan) k.push(['Yüzölçümü', nf(alan, 0) + ' km²', o ? 'km² başına ' + nf(o.v / alan, 0) + ' kişi' : '']);
      gorsel = sekil('Harita', ad + '\'nin Türkiye\'deki konumu', turkiyeHarita(b.uye, null, null, BORDO, b.kisa));
      if (o) { var a = VK.values(ds(), o.g.kod, o.y) || []; gorsel += sekil('Grafik', ad + ' illerinin nüfusu (' + o.y + ')', cubuk(b.uye.map(function (i) { return { ad: VK.iller[i].ad, v: a[i] }; }).filter(function (r) { return r.v != null; }).sort(function (p, q) { return q.v - p.v; }), { ondalik: 0, toplanabilir: true }, BORDO)); }
    } else if (L.tur === 'turkiye') {
      var alanT = 0; VK.iller.forEach(function (x, i) { alanT += I.ilSayilar(i).alan || 0; });
      if (o) k.push(['Nüfus (' + o.y + ')', VK.fmt(o.v, { ondalik: 0 }), '']);
      k.push(['İl / ilçe', '81 / ' + (VK.ilceler || []).length, '7 coğrafi bölge']);
      if (alanT) k.push(['Yüzölçümü', nf(alanT, 0) + ' km²', o ? 'km² başına ' + nf(o.v / alanT, 0) + ' kişi' : '']);
      if (o) {
        gorsel = sekil('Harita', 'İllerin nüfusu (' + o.y + ')', turkiyeHarita([], o.g, o.y, BORDO), '', kaynakYaz(o.g));
        var bv = bolgeDegerleri(o.g, o.y), B = bolgeler();
        if (bv) gorsel += sekil('Grafik', 'Bölgelerin nüfusu (' + o.y + ')', cubuk(B.map(function (x, i) { return { ad: x.kisa, v: bv[i], etiket: VK.fmt(bv[i], { ondalik: 0 }, true) + ' (%' + nf(bv[i] / o.v * 100, 1) + ')' }; }).sort(function (p, q) { return q.v - p.v; }), { ondalik: 0 }, BORDO));
      }
    } else {
      var x = L.birimler[U], al = VK.ilceAlan(L.det, x.kod), ilT = null;
      if (o) { var aa = L.vals(o.g, o.y) || []; ilT = aa.reduce(function (t, v) { return t + (v || 0); }, 0); }
      if (o) k.push(['Nüfus (' + o.y + ')', VK.fmt(o.v, { ondalik: 0 }), (o.r ? o.n + ' ilçe içinde ' + o.r + '. sırada' : '')]);
      if (o && ilT) k.push(['İl nüfusundaki pay', '%' + nf(o.v / ilT * 100, 1), L.ilAd + ' ili']);
      if (al && al.v) k.push(['Yüzölçümü', nf(al.v, 0) + ' km²', o ? 'km² başına ' + nf(o.v / al.v, 0) + ' kişi' : '']);
      if (GEO) gorsel = sekil('Harita', ad + ' ilçesinin ' + L.ilAd + ' ilindeki konumu' + (o ? ' ve ilçelerin nüfusu (' + o.y + ')' : ''), ilceHarita(GEO, o ? VK.ilceVals(L.det, o.g.kod, o.y) || {} : {}, o ? o.g : {}, BORDO, x.kod));
    }
    if (nd) k.push(nd);
    return '<section class="kent-alt"><h3>Genel görünüm</h3><div class="kent-iki">' + gorsel + kutular(k) + '</div></section>';
  }

  /* ---------------------------------------------------------- yıl ve araç çubuğu */
  function yilSecenekleri() {
    var say = {}, son = {}, mx = 0;
    L.gs.forEach(function (g) { var ys = L.years(g); ys.forEach(function (y) { say[y] = (say[y] || 0) + 1; }); if (ys.length) son[ys[ys.length - 1]] = (son[ys[ys.length - 1]] || 0) + 1; });
    Object.keys(say).forEach(function (y) { mx = Math.max(mx, say[y]); });
    var l = Object.keys(say).map(Number).filter(function (y) { return y >= 2000 && say[y] >= mx * 0.3; }).sort(function (a, b) { return b - a; });
    // varsayılan: göstergelerin en sık rastlanan son yılı (tek tük ileri tarihli seriler aralığı bozmasın)
    var vars = +Object.keys(son).sort(function (a, b) { return son[b] - son[a] || b - a; })[0];
    if (l.indexOf(vars) < 0) vars = l[0];
    return { l: l, vars: vars };
  }
  var TURLER = [['il', 'İl raporu'], ['ilce', 'İlçe raporu'], ['kars', 'Karşılaştırma raporu'], ['bolge', 'Bölge raporu'], ['turkiye', 'Türkiye raporu'], ['tema', 'Tema raporu']];
  function rota(o) {
    var y = o.yil ? '?yil=' + o.yil : '';
    if (o.tur === 'kars') return '#/rapor/karsilastirma/' + (o.iller || []).map(function (i) { return VK.iller[i].slug; }).join(',');
    if (o.tur === 'tema') return '#/rapor/tema/' + (o.tema || I.ST.temalar[0].slug) + y;
    if (o.tur === 'turkiye') return '#/rapor/turkiye' + y;
    if (o.tur === 'bolge') return '#/rapor/bolge/' + o.bolge + y;
    var il = VK.iller[o.il];
    if (o.tur === 'ilce') { var x = (VK.ilceByPlaka[il.kod] || []).filter(function (z) { return z.kod === o.ilce; })[0] || (VK.ilceByPlaka[il.kod] || [])[0]; return '#/rapor/' + il.slug + (x ? '/' + x.slug : '') + y; }
    return '#/rapor/' + il.slug + y;
  }
  function arac(o, ys) {
    var sel = function (id, ad, opts) { return '<label class="fld-inline"><span>' + ad + '</span><select id="' + id + '">' + opts + '</select></label>'; };
    var opt = function (v, t, s) { return '<option value="' + esc(String(v)) + '"' + (s ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    var geri = o.tur === 'tema' ? ['#/tema/' + o.tema, L.tema.ad + ' teması'] : o.tur === 'il' ? ['#/il/' + VK.iller[o.il].slug, VK.iller[o.il].ad + ' profili'] : o.tur === 'ilce' ? ['#/il/' + VK.iller[o.il].slug + '/' + L.birimler[U].slug, L.ad(U) + ' profili'] : ['#/', 'Veri Köprüsü'];
    var h = '<div class="kent-arac"><a class="btn btn--sm" href="' + esc(geri[0]) + '">← ' + esc(geri[1]) + '</a>';
    h += sel('kent-tur', 'Rapor', TURLER.map(function (t) { return opt(t[0], t[1], t[0] === o.tur); }).join(''));
    if (o.tur === 'il' || o.tur === 'ilce') h += sel('kent-il', 'İl', VK.iller.map(function (x, i) { return opt(i, x.ad, i === o.il); }).join(''));
    if (o.tur === 'ilce') h += sel('kent-ilce', 'İlçe', L.birimler.map(function (x, i) { return opt(x.kod, I.ilceAdi(x), i === U); }).join(''));
    if (o.tur === 'tema') h += sel('kent-tema', 'Tema', I.ST.temalar.map(function (t) { return opt(t.slug, t.ad, t.slug === o.tema); }).join(''));
    if (o.tur === 'bolge') h += sel('kent-bolge', 'Bölge', bolgeler().map(function (b) { return opt(b.slug, b.ad, b.slug === o.bolge); }).join(''));
    h += sel('kent-yil', 'Yıl', ys.l.map(function (y) { return opt(y, y + (y === ys.vars ? ' (son)' : ''), y === CAP); }).join(''));
    if (!L.tema) h += '<button class="btn btn--sm" type="button" id="kent-secim-ac" aria-expanded="false" aria-controls="kent-secim">Göstergeleri seç</button><span class="kent-arac__not">' + esc(secimDurum()) + '</span>';
    return h + '<button class="btn btn--sm vk-pdfbtn" type="button" id="kent-yazdir">PDF olarak kaydet / yazdır</button><span class="kent-arac__not">Açılan pencerede hedef olarak "PDF olarak kaydet"i seçin.</span></div>';
  }
  function aracBagla(o, ys) {
    var git = function (d) { var n = Object.assign({}, o, d); if (n.yil === ys.vars && !d.yil) delete n.yil; location.hash = rota(n); };
    var $ = function (id) { return document.getElementById(id); };
    $('kent-tur').onchange = function () {
      var t = this.value, n = { tur: t, yil: o.yil };
      if (t === 'il' || t === 'ilce') n.il = o.il != null ? o.il : (o.tur === 'bolge' ? bolgeler().filter(function (b) { return b.slug === o.bolge; })[0].uye[0] : (I.ST.il || 0));
      if (t === 'bolge') n.bolge = o.il != null ? slugTr(VK.iller[o.il].bolge) : bolgeler()[0].slug;
      if (t === 'tema') n.tema = I.ST.temalar[0].slug;
      if (t === 'kars') { var b0 = o.il != null ? o.il : (I.ST.il || 0); n.iller = [b0].concat(I.benzerIller(b0).slice(0, 1)); }
      location.hash = rota(n);
    };
    if ($('kent-il')) $('kent-il').onchange = function () { git({ il: +this.value, ilce: null }); };
    if ($('kent-ilce')) $('kent-ilce').onchange = function () { git({ ilce: +this.value }); };
    if ($('kent-tema')) $('kent-tema').onchange = function () { git({ tema: this.value }); };
    if ($('kent-bolge')) $('kent-bolge').onchange = function () { git({ bolge: this.value }); };
    $('kent-yil').onchange = function () { var y = +this.value; var n = Object.assign({}, o, { yil: y === ys.vars ? null : y }); location.hash = rota(n); };
  }

  /* ---------------------------------------------------------- sayfa */
  var GEO = null;
  // opt: il sırası (eski çağrı) ya da {tur: 'il'|'ilce'|'bolge'|'turkiye', il, ilce, bolge, yil}
  function ciz(opt) {
    var kok = document.getElementById('kent'); if (!kok) return;
    var o = typeof opt === 'number' ? { tur: 'il', il: opt } : Object.assign({ tur: 'il' }, opt || {});
    if (o.tur === 'kars') return karsCiz(kok, o);
    if (o.tur === 'ilce') {
      var il = VK.iller[o.il];
      return Promise.all([I.loadDetay(il.kod), I.ilceGeo(il.kod)]).then(function (r) {
        if (!r[0]) { kok.innerHTML = '<p class="vk-none">' + esc(il.ad) + ' için ilçe verisi henüz yayımlanmadı.</p>'; return; }
        GEO = r[1] || null;
        L = ilceDuzey(il.kod, r[0]);
        U = Math.max(0, L.birimler.map(function (x) { return x.kod; }).indexOf(o.ilce));
        o.ilce = L.birimler[U].kod;
        ciz2(kok, o);
      });
    }
    GEO = null;
    if (o.tur === 'bolge') { L = bolgeDuzey(); U = Math.max(0, L.birimler.map(function (b) { return b.slug; }).indexOf(o.bolge)); o.bolge = L.birimler[U].slug; }
    else if (o.tur === 'turkiye') { L = trDuzey(); U = 0; }
    else if (o.tur === 'tema') {
      var tm = I.ST.temalar.filter(function (t) { return t.slug === o.tema; })[0] || I.ST.temalar[0];
      o.tema = tm.slug; L = trDuzey(); U = 0; L.tema = tm;
      L.gs = L.gs.filter(function (g) { return g.kategori === tm.ad; });
    }
    else { L = ilDuzey(); U = o.il; }
    ciz2(kok, o);
    return Promise.resolve();
  }

  /* ---------------------------------------------------------- karşılaştırma raporu
     İki ile dört il: temel göstergeler, skor ve haritada karşılaştırma ekranda; PDF ayrıca bütün göstergeleri tema tablosuyla içerir. */
  function karsCiz(kok, o) {
    var ids = (o.iller || []).slice(0, I.KMAX);
    if (!ids.length) ids = [I.ST.il || 0];
    if (ids.length < 2) { var bz = I.benzerIller(ids[0]); if (bz[0] != null) ids.push(bz[0]); }
    var pal = I.kPal(), git = function (l) { location.hash = rota({ tur: 'kars', iller: l }); };
    var opt = function (v, t, s) { return '<option value="' + esc(String(v)) + '"' + (s ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    var h = '<div class="kent-arac"><a class="btn btn--sm" href="#/karsilastir?' + new URLSearchParams({ d: 'il', s: ids.map(function (i) { return VK.iller[i].slug; }).join(',') }) + '">← Karşılaştır sayfasında aç</a>';
    h += '<label class="fld-inline"><span>Rapor</span><select id="kent-tur">' + TURLER.map(function (t) { return opt(t[0], t[1], t[0] === 'kars'); }).join('') + '</select></label>';
    h += ids.map(function (id, k) {
      return '<label class="fld-inline kars-il" style="--c:' + pal[k] + '"><span><i></i>' + (k + 1) + '. il</span><select data-k="' + k + '">' + VK.iller.map(function (x, i) { return opt(i, x.ad, i === id); }).join('') + '</select>' +
        (ids.length > 2 ? '<button type="button" class="kars-cikar" data-cikar="' + k + '" aria-label="' + esc(VK.iller[id].ad) + ' çıkar">×</button>' : '') + '</label>';
    }).join('');
    if (ids.length < I.KMAX) h += '<button type="button" class="btn btn--sm" id="kars-ekle">İl ekle</button>';
    h += '<button class="btn btn--sm btn--solid vk-pdfbtn" type="button" id="kars-pdf">PDF indir</button></div>';
    var adlar = ids.map(function (i, k) { return '<span style="color:' + pal[k] + '">' + esc(VK.iller[i].ad) + '</span>'; });
    var adStr = adlar.length > 1 ? adlar.slice(0, -1).join(', ') + ' ve ' + adlar[adlar.length - 1] : adlar[0];
    var rows = I.temelTablo(ids), sk = I.temelSkor(rows, ids.length);
    h += '<section class="kars-rapor"><p class="kars-rapor__ust">Karşılaştırma raporu</p><h1 class="kars-rapor__bas">' + adStr + '</h1>';
    if (sk.yonlu) h += '<div class="kars-skor"><div class="kars-skor__s">' + sk.s.map(function (n, k) { return '<b style="color:' + pal[k] + '">' + n + '</b>'; }).join('<span>–</span>') + '</div><p>Temel göstergelerden yönü tanımlı ' + sk.yonlu + ' göstergede önde olma sayısı: ' +
      ids.map(function (i, k) { return esc(VK.iller[i].ad) + ' ' + sk.s[k]; }).join(', ') + '. Nüfus, kütük nüfusu ve kentleşme puanlamaya katılmaz.</p></div>';
    h += '<table class="kars-tablo"><thead><tr><th scope="col">Gösterge</th>' + ids.map(function (i, k) { return '<th scope="col" style="color:' + pal[k] + '">' + esc(VK.iller[i].ad) + '</th>'; }).join('') + '<th scope="col">Yıl</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var b = r.g.birim === '%' ? function (v) { return '%' + VK.fmt(v, r.g, true); } : function (v) { return VK.fmt(v, r.g, true); };
        return '<tr><th scope="row">' + esc(r.ad) + (r.g.birim && r.g.birim !== '%' ? '<small>' + esc(r.g.birim) + '</small>' : '') + '</th>' + r.vals.map(function (v, k) { var on = r.onde.indexOf(k) >= 0; return '<td' + (on ? ' class="is-on" style="--c:' + pal[k] + '"' : '') + '>' + esc(b(v)) + '</td>'; }).join('') + '<td class="y">' + r.y + '</td></tr>';
      }).join('') + '</tbody></table>';
    h += '<p class="vk-meta">Renkli hücre, yönü tanımlı göstergede önde olan ili gösterir. PDF raporda bunlara ek olarak bütün göstergeler tema tablosuyla yer alır.</p>';
    h += '<article class="panel vk-card vk-kh" id="kars-harita"></article></section>';
    kok.innerHTML = h;
    var $ = function (id) { return document.getElementById(id); };
    $('kent-tur').onchange = function () {
      var t = this.value; if (t === 'kars') return;
      var n = { tur: t, il: ids[0] };
      if (t === 'bolge') n.bolge = slugTr(VK.iller[ids[0]].bolge);
      if (t === 'tema') n.tema = I.ST.temalar[0].slug;
      location.hash = rota(n);
    };
    kok.querySelectorAll('.kars-il select').forEach(function (sl) { sl.onchange = function () { var l = ids.slice(), v = +this.value, k = +this.dataset.k, e = l.indexOf(v); if (e >= 0 && e !== k) l[e] = l[k]; l[k] = v; git(l); }; });
    kok.querySelectorAll('[data-cikar]').forEach(function (b) { b.onclick = function () { var l = ids.slice(); l.splice(+this.dataset.cikar, 1); git(l); }; });
    if ($('kars-ekle')) $('kars-ekle').onclick = function () { var y = I.benzerIller(ids[0]).filter(function (i) { return ids.indexOf(i) < 0; })[0]; if (y != null) git(ids.concat([y])); };
    $('kars-pdf').onclick = function () { I.karsPdf(ids, this); };
    return I.khCiz($('kars-harita'), { plakalar: ids.map(function (i) { return i + 1; }), renkler: ids.map(function (_, k) { return pal[k]; }), kod: I.ST.khKod, onKod: function (k) { I.ST.khKod = k; } });
  }

  var icindekilerKur = I.icindekilerKur, sayfaNumarala = I.sayfaNumarala;

  function ciz2(kok, o) {
    var tarih = new Date().toLocaleDateString('tr-TR');
    sayac = { t: 0, g: 0 }; BD = null;
    var ys = yilSecenekleri(); CAP = o.yil && ys.l.indexOf(+o.yil) >= 0 ? +o.yil : ys.vars;
    var ad = L.tema ? L.tema.ad : L.ad(U), raporAd = L.tema ? 'Tema Raporu' : { il: 'Kent Raporu', ilce: 'İlçe Raporu', bolge: 'Bölge Raporu', turkiye: 'Türkiye Raporu' }[L.tur];
    // ekler (piramit, ilçeler, tarım) sonradan çizilir: kaynakları baştan listeye alınır
    KUL = { 'TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi': 'https://veriportali.tuik.gov.tr' };
    if (L.tur === 'il') KUL['TÜİK Tarım İstatistikleri (MEDAS)'] = 'https://biruni.tuik.gov.tr/medas/';
    var temalar = temaListesi(L.gs), atanan = {}, bol;
    if (L.tema) {
      // tema raporu: her alt başlık bir bölüm; bölümde en fazla 6 gösterge (Türkiye değeri, il dağılımı, bölgeler, il sıralaması)
      var H0 = I.hiyerarsi(L.gs)[0];
      bol = (H0 ? H0.altlar : []).map(function (a) { return { ad: a.ad, ts: [{ ad: a.ad, renk: L.tema.renk, aciklama: '', gs: a.gs, tek: true }] }; });
    } else {
      bol = BOLUMLER.map(function (b) {
        var ts = temalar.filter(function (t) { if (atanan[t.ad] || !b.tema.test(VK.norm(t.ad))) return false; atanan[t.ad] = 1; return true; });
        return { ad: b.ad, ts: ts };
      });
    }
    var kalan = L.tema ? [] : temalar.filter(function (t) { return !atanan[t.ad]; });
    if (kalan.length) bol.push({ ad: 'Diğer göstergeler', ts: kalan });
    bol = bol.filter(function (b) { return b.ts.length; });
    var yMin = CAP - YIL + 1;
    var alt = L.tema ? 'Türkiye geneli, iller ve bölgeler · ' + L.gs.length + ' gösterge' : L.tur === 'il' ? 'İl profili ve göstergeler' : L.tur === 'ilce' ? L.ilAd + ' ili · ilçe profili ve göstergeler' : L.tur === 'bolge' ? L.birimler[U].uye.length + ' il · bölge profili ve göstergeler' : '81 il · ülke profili, iller ve bölgeler arası dağılım';
    // ön kapak: raporun konusuna göre boyanmış harita (il/bölge/ilçenin ili vurgulu; Türkiye ve tema raporunda dağılım)
    var kh = {};
    if (L.tur === 'il') kh.sec = [U];
    else if (L.tur === 'bolge') kh.sec = L.birimler[U].uye;
    else if (L.tur === 'ilce') kh.sec = [L.plaka - 1];
    else {
      var hg = L.tema ? haritaGostergesi(L.gs.filter(function (g) { return yillar(g).length; })) : nufusG();
      if (hg) { var hy = yillar(hg); kh.a = hy.length ? VK.values(ds(), hg.kod, hy[hy.length - 1]) : null; }
    }
    var kRenk = L.tema ? L.tema.renk : '#9E1F3B';
    var kapak = I.kapak({ tur: raporAd, baslik: ad, alt: alt, renk: kRenk, donem: yMin + '–' + CAP, yil: CAP, harita: kh,
      etiket: L.tur === 'ilce' ? L.ilAd + ' ili' : L.tur === 'il' ? VK.iller[U].bolge + ' Bölgesi' : L.tur === 'bolge' ? L.birimler[U].uye.length + ' il' : L.tema ? 'Tema' : 'Ülke geneli' });
    var hakkinda = (L.tema ? L.tema.ad + ' temasındaki göstergelerin Türkiye geneli, iller ve bölgeler arasındaki dağılımı' : ad + ' için ' + (L.tur === 'turkiye' ? 'ülke geneli göstergeler, iller ve bölgeler arası dağılım' : 'temel göstergeler, ' + L.ustAd + ' ile karşılaştırma ve ' + L.es + 'ler arasındaki konum')) +
      ' ' + yMin + '–' + CAP + ' dönemi için, ' + CAP + ' yılı esas alınarak özetlenmiştir.';
    var arka = I.arkaKapak({ tur: raporAd, baslik: ad, renk: kRenk, adres: rota(o), hakkinda: hakkinda });
    var bolSay = bol.filter(function (b, i) { return i === 0 || b.ts.some(function (t) { return sec(t).length; }); }).length;
    var bolumSerit = function (no, top) { return '<div class="kent-bolum__serit" aria-hidden="true"><span>Bölüm ' + no + (top ? ' / ' + top : '') + '</span></div>'; };
    var bolIc = [];
    var govde = bol.map(function (b, i) {
      var bRenk = (b.ts[0] && b.ts[0].renk) || BORDO;
      var h = '<section class="kent-bolum" id="kb-' + i + '" style="--c:' + bRenk + '">' + bolumSerit(i + 1, bolSay) + '<h2>' + (i + 1) + '. ' + esc(b.ad) + '</h2>', icler = [];
      if (i === 0 && !L.tema) h += genelGorunum() + (L.tur === 'il' ? ['piramit', 'ilce', 'hemsehri'].filter(ekAcik).map(function (e) { return '<div data-ek="' + e + '"></div>'; }).join('') : '');
      if (i === 0 && L.tema && L.tema.aciklama) h += '<p class="kent-tema__ac">' + esc(L.tema.aciklama) + '</p>';
      b.ts.forEach(function (t) {
        var gs = sec(t); if (!gs.length) return;
        icler.push(t.ad);
        // bir bölümün bütün alt başlıkları (tablo, grafik, harita) bölümün rengini kullanır: bölüm içinde tek renk
        var tb = Object.assign({}, t, { renk: bRenk });
        h += '<section class="kent-tema" style="--c:' + bRenk + '">' + (t.tek ? '' : '<h3>' + (i + 1) + '.' + icler.length + '. ' + esc(t.ad) + '</h3>') + (t.aciklama ? '<p class="kent-tema__ac">' + esc(t.aciklama) + '</p>' : '');
        h += temaGorsel(tb, gs);
        if (L.tur === 'il' && /tarım/i.test(t.ad) && ekAcik('tarim')) h += '<div data-ek="tarim"></div>';
        h += gs.map(function (g) { return blok(g, bRenk); }).join('') + '</section>';
      });
      bolIc.push({ i: i, ad: b.ad, ts: icler });
      return icler.length || i === 0 ? h + '</section>' : '';
    }).join('');
    var bolN = bolIc.filter(function (b) { return b.ts.length || b.i === 0; }).length;
    var icindekiler = '<section class="kent-icindekiler"><h2>İçindekiler</h2><ol class="kent-ic"></ol></section>';
    var yontem = {
      il: '"Sıra", göstergenin 81 il içindeki sırasıdır; düşük değerin olumlu kabul edildiği göstergelerde (ör. ölüm oranları) en düşük, diğerlerinde en yüksek değer 1. sıradadır. "Türkiye = 100" sütunu il değerinin Türkiye değerine oranıdır. Sayı türündeki göstergelerde il değerinin Türkiye toplamındaki payı verilir.',
      bolge: 'Bölge değerleri il verilerinden hesaplanmıştır: sayı türündeki göstergelerde bölgedeki illerin toplamı (bütün illerin verisi varsa), oran ve ortalama türündeki göstergelerde illerin nüfus ağırlıklı ortalamasıdır (illerin en az dörtte üçünün verisi varsa). Nüfus ağırlıklı ortalama, oranın paydası nüfus değilse yaklaşık bir değerdir. Sıra ve kademe göstergeleri bölge düzeyinde birleştirilemediği için rapora alınmamıştır. "Sıra", 7 coğrafi bölge içindeki sıradır.',
      ilce: '"Sıra", göstergenin ilin ilçeleri içindeki sırasıdır; Türkiye sırası, bütün ilçelerin verisinin bulunduğu son yıl için verilir. "İl" sütunu, sayı türündeki göstergelerde ilçelerin toplamı, diğerlerinde ilçelerin ortalamasıdır.',
      turkiye: 'Türkiye değeri, kaynakta yayımlanmışsa resmî değerdir; yayımlanmamışsa sayı türündeki göstergelerde il toplamı, oran türündeki göstergelerde 81 ilin ortalamasıdır. "İller arası fark (DK)", il değerlerinin değişim katsayısıdır (standart sapma / ortalama); büyüdükçe iller arasındaki fark artar. Bölge değerleri, bölgedeki illerin toplamı ya da nüfus ağırlıklı ortalamasıdır.'
    }[L.tur];
    var secimNot = L.tema ? '' : ozelKodlar() ? ' Bu raporun göstergeleri okuyucu tarafından seçilmiştir (' + ozelKodlar().length + ' gösterge).' : ' Rapor her temadan en fazla ' + TEMA_BASINA + ' göstergeyi otomatik olarak seçer' + (ekAcik('tum') ? '; bütün göstergelerin son değerleri "Ek: Tüm göstergeler" bölümündedir.' : '.');
    if (L.tema) yontem = 'Rapor, ' + L.tema.ad + ' temasındaki göstergelerden her alt başlık için en fazla ' + TEMA_BASINA + ' göstergeyi seçer. ' + yontem + ' İl sıralaması tablolarında düşük değerin olumlu kabul edildiği göstergelerde en düşük, diğerlerinde en yüksek değer 1. sıradadır.';
    var kaynak = '<section class="kent-bolum" id="kb-kaynak"><h2>Kaynaklar ve notlar</h2><p>Veriler TÜİK, SGK, BDDK, YÖK, MEB, Sağlık Bakanlığı, İŞKUR, TİM, TOBB, EPDK, Kültür ve Turizm Bakanlığı, AFAD, Hazine ve Maliye Bakanlığı ile diğer kamu kurumlarının yayımladığı istatistiklerden derlenmiştir. Her tablonun ve şeklin altında ilgili göstergenin kaynağı yer alır.</p>' +
      (Object.keys(KUL).length ? '<h3>Bu raporda kullanılan kaynaklar</h3><ul class="kent-kaynaklar">' + Object.keys(KUL).sort(function (a, b) { return a.localeCompare(b, 'tr'); }).map(function (k) { return '<li>' + esc(k) + (KUL[k] ? ': <a href="' + esc(KUL[k]) + '" target="_blank" rel="noopener">' + esc(KUL[k]) + '</a>' : '') + '</li>'; }).join('') + '</ul>' : '') +
      '<p>' + yontem + secimNot + ' Oran ve yüzde göstergelerinde değişim puan farkı olarak, diğerlerinde yüzde değişim olarak gösterilir. Rapor ' + CAP + ' yılı esas alınarak hazırlanmıştır; tablolar bu yıla kadar olan son ' + YIL + ' yılı, grafikler serinin tamamını gösterir.</p>' +
      '<p>Bu rapor Veri Köprüsü tarafından ' + tarih + ' tarihinde, yayımlanan son verilerle otomatik olarak üretilmiştir. Çevrim içi sürüm: msabridogruyol.com/veri-koprusu/' + esc(rota(o)) + '</p>' +
      '<p class="kent-imza">© ' + new Date().getFullYear() + ' Mustafa Sabri Doğruyol. Tüm hakları saklıdır. Atıf: Doğruyol, M. S. (' + new Date().getFullYear() + '). ' + esc(L.tur === 'turkiye' ? '' : ad + ' ') + raporAd + ' (' + CAP + '). Veri Köprüsü.</p></section>';
    kok.innerHTML = arac(o, ys) + '<div class="kent-belge">' + kapak + icindekiler + '<section class="kent-bolum" id="kb-ozet"><h2>Yönetici özeti</h2>' + ozet() + '</section>' + govde + (L.tur === 'il' && ekAcik('ilcekars') ? '<div data-ek="ilcekars"></div>' : '') + (!L.tema && ekAcik('tum') ? tumEk() : '') + kaynak + arka + '</div>';
    aracBagla(o, ys);
    var sa = document.getElementById('kent-secim-ac');
    if (sa) {
      var pan = document.createElement('div'); pan.id = 'kent-secim'; pan.className = 'kent-secim'; pan.hidden = true;
      kok.querySelector('.kent-arac').insertAdjacentElement('afterend', pan);
      sa.onclick = function () {
        if (pan.hidden) { secimPanelCiz(pan, function () { ciz2(kok, o); }); pan.hidden = false; sa.setAttribute('aria-expanded', 'true'); var ilk = pan.querySelector('.kent-secim__ara'); if (ilk) ilk.focus(); }
        else { pan.hidden = true; sa.setAttribute('aria-expanded', 'false'); }
      };
    }
    document.getElementById('kent-yazdir').onclick = function () {
      var eski = document.title; document.title = (L.tur === 'turkiye' ? '' : ad + ' ') + raporAd + ' (' + CAP + ') – Veri Köprüsü';
      I.olay('download', raporAd + ': ' + ad); sayfaNumarala(kok); window.print(); setTimeout(function () { document.title = eski; }, 1500);
    };
    var numarala = function () {
      // sonradan eklenen tablo, harita ve grafiklerle birlikte numaraları belge sırasına göre ver
      kok.querySelectorAll('.kent-g h4 > span').forEach(function (s, i) { s.textContent = 'Tablo ' + (i + 1) + ':'; });
      ['Grafik', 'Harita'].forEach(function (tur) {
        kok.querySelectorAll('.kent-sekil[data-tur="' + tur + '"] > figcaption > b').forEach(function (b, i) { b.textContent = tur + ' ' + (i + 1) + ':'; });
      });
      icindekilerKur(kok);
    };
    numarala();
    if (L.tur === 'il') {
      var il = VK.iller[U];
      var ek = function (adx, p) { return p.then(function (h) { var el = kok.querySelector('[data-ek="' + adx + '"]'); if (el) el.outerHTML = h || ''; }); };
      var ik = ekAcik('ilcekars') ? ilceKarsilastirma(il, bolN + 1) : null;
      Promise.all([ek('piramit', ekAcik('piramit') ? piramit(il) : Promise.resolve('')), ek('ilce', ekAcik('ilce') ? ilceTablosu(il) : Promise.resolve('')), ek('hemsehri', ekAcik('hemsehri') ? hemsehriBolum(il) : Promise.resolve('')),
        ek('tarim', ekAcik('tarim') ? tarimTablosu(il) : Promise.resolve('')), ek('ilcekars', ekAcik('ilcekars') ? ik : Promise.resolve(''))]).then(numarala);
    }
    window.scrollTo(0, 0);
  }

  window.VKKent = { ciz: ciz, bolgeler: bolgeler, sayfaNumarala: sayfaNumarala };
})();
