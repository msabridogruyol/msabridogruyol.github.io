/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — Hemşehri haritası (#/hemsehri)
   Kaynak: TÜİK ADNKS il × il tabloları (veri/hemsehri.json):
     kutuk: nüfusa kayıtlı olunan il × ikamet edilen il (DF_ADNKS_T09)
     dogum: doğum yeri (il) × ikamet edilen il (DF_ADNKS_T05)
   m[kaynak-1][ikamet-1] = kişi sayısı.
   Görünümler: Nüfusa kayıtlı il | Doğum yeri | Fark analizi (ikisinin karşılaştırması).
   Adres: #/hemsehri?il=<slug>&tur=kutuk|dogum|fark&yon=nerede|nereli&olcu=kisi|pay */
(function () {
  'use strict';
  var I = window.VKI, VK = window.VK, esc = I.esc, nf = I.nf;
  var VERI = null, YUK = null;
  var TUR = { kutuk: 'Nüfusa kayıtlı il', dogum: 'Doğum yeri', fark: 'Fark analizi' };

  function yukle() {
    if (VERI) return Promise.resolve(VERI);
    if (!YUK) YUK = fetch('veri/hemsehri.json').then(function (r) { if (!r.ok) throw new Error('hemsehri'); return r.json(); })
      .then(function (d) { VERI = hazirla(d); return VERI; }).catch(function (e) { YUK = null; throw e; });
    return YUK;
  }
  function hazirla(d) {
    ['kutuk', 'dogum'].forEach(function (k) {
      var t = d[k]; if (!t) return;
      var m = t.m, sat = [], sut = new Array(81).fill(0);
      for (var i = 0; i < 81; i++) { var s = 0; for (var j = 0; j < 81; j++) { s += m[i][j]; sut[j] += m[i][j]; } sat.push(s); }
      t.sat = sat;            // kaynak ilin (kayıtlı/doğan) Türkiye'deki toplamı
      t.sut = sut;            // ikamet ilindeki, kaynağı bir il olan nüfus
      if (t.yurt_disi) for (var j2 = 0; j2 < 81; j2++) t.sut[j2] += 0; // yurt dışı ayrıca gösterilir, oranlar il kaynaklı nüfus üzerinden
    });
    return d;
  }

  function ilAd(i) { return VK.iller[i].ad; }
  function ek(ad, tur) {
    // "Ankara" → "Ankara'ya kayıtlı" / "Ankara'da doğan" — Türkçe ekler (kaynaştırma ve ünlü uyumu)
    var son = VK.norm(ad).replace(/[^a-z]/g, '').slice(-1), unluler = ad.toLocaleLowerCase('tr').match(/[aeıioöuü]/g) || ['a'];
    var u = unluler[unluler.length - 1], ince = 'eiöü'.indexOf(u) >= 0, sert = 'çfhkpsşt'.indexOf(ad.toLocaleLowerCase('tr').slice(-1)) >= 0;
    var unluBiter = 'aeıioöuü'.indexOf(ad.toLocaleLowerCase('tr').slice(-1)) >= 0;
    if (tur === 'yonelme') return ad + "'" + (unluBiter ? 'y' : '') + (ince ? 'e' : 'a');
    if (tur === 'bulunma') return ad + "'" + (sert ? 't' : 'd') + (ince ? 'e' : 'a');
    if (tur === 'ayrilma') return ad + "'" + (sert ? 't' : 'd') + (ince ? 'en' : 'an');
    return ad + son.slice(0, 0);
  }
  function kaynakIfade(i, tur) { return tur === 'dogum' ? ek(ilAd(i), 'bulunma') + ' doğan' : ek(ilAd(i), 'yonelme') + ' kayıtlı'; }
  function kisi(v) { return nf(v, 0); }
  function yuzde(v, o) { return '%' + nf(v, o == null ? (v < 1 ? 2 : 1) : o); }

  /* ---------------------------------------------------------- harita */
  function harita(deger, sec, opt) {
    var m = I.ST.map, vals = [], i;
    for (i = 0; i < 81; i++) if (i !== sec && deger[i] != null) vals.push(deger[i]);
    var renk = opt.iraksak ? iraksakRenk(vals) : siraliRenk(vals, opt.renk || '#7D1D33');
    var p = m.iller.map(function (x) {
      var k = x.kod - 1, v = deger[k], f = k === sec ? 'var(--vk-hs-sec, #2b2b2b)' : v == null ? 'var(--line, #ddd)' : renk.f(v);
      return '<path d="' + x.d + '" fill="' + f + '" data-i="' + k + '"' + (k === sec ? ' class="is-sec"' : '') + '><title>' + esc(ilAd(k)) + (k === sec ? ' (seçili il)' : ': ' + (v == null ? 'veri yok' : opt.fmt(v))) + '</title></path>';
    }).join('');
    return '<div class="vk-filigran"><svg class="vk-hs-map" viewBox="' + m.viewBox + '" role="img" aria-label="' + esc(opt.etiket) + '">' + p + '</svg></div>' + renk.lejant(opt.fmt);
  }
  function kantil(vals, q) { var s = vals.slice().sort(function (a, b) { return a - b; }); if (!s.length) return 0; var p = (s.length - 1) * q, a = Math.floor(p), b = Math.ceil(p); return s[a] + (s[b] - s[a]) * (p - a); }
  function siraliRenk(vals, hex) {
    var r = I.ramp(hex), sinir = [0.2, 0.4, 0.6, 0.8].map(function (q) { return kantil(vals, q); });
    return {
      f: function (v) { var k = 0; while (k < 4 && v > sinir[k]) k++; return r[k]; },
      lejant: function (fmt) {
        var mn = vals.length ? Math.min.apply(null, vals) : 0, mx = vals.length ? Math.max.apply(null, vals) : 0, s = [mn].concat(sinir, [mx]);
        return '<div class="vk-hs-lej">' + r.map(function (c, i) { return '<span><i style="background:' + c + '"></i>' + esc(fmt(s[i])) + ' – ' + esc(fmt(s[i + 1])) + '</span>'; }).join('') +
          '<span><i style="background:var(--vk-hs-sec, #2b2b2b)"></i>Seçili il</span></div>';
      }
    };
  }
  function iraksakRenk(vals) {
    var mx = Math.max(1e-9, Math.max.apply(null, vals.map(Math.abs).concat([0]))), neg = I.ramp('#2a78d6'), pos = I.ramp('#c0392b');
    var adim = [0.1, 0.3, 0.6].map(function (x) { return x * mx; });
    return {
      f: function (v) { var a = Math.abs(v); if (a <= adim[0]) return 'var(--vk-hs-notr, #ecebe8)'; var k = a <= adim[1] ? 1 : a <= adim[2] ? 2 : 4; return (v > 0 ? pos : neg)[k]; },
      lejant: function (fmt) {
        return '<div class="vk-hs-lej">' + [[neg[4], '≤ −' + fmt(adim[2])], [neg[2], '−' + fmt(adim[1]) + ' – −' + fmt(adim[2])], [neg[1], '−' + fmt(adim[0]) + ' – −' + fmt(adim[1])], ['var(--vk-hs-notr, #ecebe8)', '±' + fmt(adim[0])], [pos[1], fmt(adim[0]) + ' – ' + fmt(adim[1])], [pos[2], fmt(adim[1]) + ' – ' + fmt(adim[2])], [pos[4], '≥ ' + fmt(adim[2])]]
          .map(function (x) { return '<span><i style="background:' + x[0] + '"></i>' + esc(x[1]) + '</span>'; }).join('') + '<span><i style="background:var(--vk-hs-sec, #2b2b2b)"></i>Seçili il</span></div>';
      }
    };
  }

  /* ---------------------------------------------------------- yardımcılar */
  function sirala(deger, sec, n) {
    var l = []; for (var i = 0; i < 81; i++) if (i !== sec && deger[i] != null) l.push({ i: i, v: deger[i] });
    l.sort(function (a, b) { return b.v - a.v; }); return n ? l.slice(0, n) : l;
  }
  function cubuklar(liste, fmt, renk) {
    var mx = liste.length ? Math.max.apply(null, liste.map(function (x) { return Math.abs(x.v); })) : 1;
    return '<ol class="vk-hs-bar">' + liste.map(function (x) {
      return '<li><a href="#/hemsehri?' + I.ST.hsQ({ il: VK.iller[x.i].slug }) + '">' + esc(ilAd(x.i)) + '</a><span class="vk-hs-bar__c"><i style="width:' + (Math.abs(x.v) / mx * 100).toFixed(1) + '%;background:' + (renk && x.v < 0 ? '#2a78d6' : renk || '#7D1D33') + '"></i></span><b>' + esc(fmt(x.v)) + '</b></li>';
    }).join('') + '</ol>';
  }
  function csv(ad, basliklar, satirlar) {
    var t = [basliklar].concat(satirlar).map(function (r) { return r.map(function (c) { return I.csvCell(typeof c === 'number' ? String(c).replace('.', ',') : c); }).join(';'); }).join('\n');
    I.download(ad + '.csv', t);
  }

  /* ---------------------------------------------------------- tek tablo görünümü */
  function tekGorunum(d, q, sec) {
    var t = d[q.tur], nerede = q.yon !== 'nereli', pay = q.olcu === 'pay';
    if (!t) return '<p class="vk-none">' + esc(TUR[q.tur]) + ' verisi henüz yüklenmedi.</p>';
    var deger = new Array(81), i, ad = ilAd(sec), kaynakAd = kaynakIfade(sec, q.tur);
    for (i = 0; i < 81; i++) {
      var v = nerede ? t.m[sec][i] : t.m[i][sec];
      deger[i] = pay ? (nerede ? (t.sut[i] ? v / t.sut[i] * 100 : null) : (t.sut[sec] ? v / t.sut[sec] * 100 : null)) : v;
    }
    var fmt = pay ? function (v) { return yuzde(v); } : kisi;
    var toplamDis = nerede ? t.sat[sec] - t.m[sec][sec] : t.sut[sec] - t.m[sec][sec];
    var kendi = t.m[sec][sec];
    var baslik = nerede
      ? (q.tur === 'dogum' ? ek(ad, 'bulunma') + ' doğanlar hangi illerde yaşıyor?' : ek(ad, 'yonelme') + ' kayıtlı olanlar hangi illerde yaşıyor?')
      : (ek(ad, 'bulunma') + ' yaşayanlar ' + (q.tur === 'dogum' ? 'nerede doğmuş?' : 'hangi illere kayıtlı?'));
    var olcuAd = pay ? (nerede ? 'O ilde yaşayanlar içindeki payı' : ek(ad, 'bulunma') + ' yaşayanlar içindeki pay') : 'Kişi sayısı';
    var ozet = nerede ? [
      ['Türkiye\'de yaşayan ' + kaynakAd + ' kişi', kisi(t.sat[sec])],
      ['Bunlardan ' + ek(ad, 'bulunma') + ' yaşayan', kisi(kendi) + ' <small>(' + yuzde(kendi / t.sat[sec] * 100, 1) + ')</small>'],
      ['Başka illerde yaşayan', kisi(toplamDis) + ' <small>(' + yuzde(toplamDis / t.sat[sec] * 100, 1) + ')</small>']
    ] : [
      [ek(ad, 'bulunma') + ' yaşayan (' + (q.tur === 'dogum' ? 'doğum yeri Türkiye\'de bir il olan' : 'bir ile kayıtlı') + ')', kisi(t.sut[sec])],
      [(q.tur === 'dogum' ? ek(ad, 'bulunma') + ' doğmuş olan' : ek(ad, 'yonelme') + ' kayıtlı olan'), kisi(kendi) + ' <small>(' + yuzde(kendi / t.sut[sec] * 100, 1) + ')</small>'],
      [(q.tur === 'dogum' ? 'Başka bir ilde doğmuş olan' : 'Başka bir ile kayıtlı olan'), kisi(toplamDis) + ' <small>(' + yuzde(toplamDis / t.sut[sec] * 100, 1) + ')</small>']
    ];
    if (!nerede && q.tur === 'dogum' && t.yurt_disi) ozet.push(['Yurt dışında doğmuş olan', kisi(t.yurt_disi[sec])]);
    var ilk = sirala(deger, sec, 10);
    I.ST.hsCsv = function () {
      csv('hemsehri-' + q.tur + '-' + VK.iller[sec].slug + '-' + (nerede ? 'nerede' : 'nereli'), ['İl', 'Kişi', nerede ? 'O ilde yaşayanlar içindeki pay (%)' : ad + ' nüfusu içindeki pay (%)'],
        VK.iller.map(function (il, k) { var v = nerede ? t.m[sec][k] : t.m[k][sec]; var p = nerede ? (t.sut[k] ? v / t.sut[k] * 100 : '') : (t.sut[sec] ? v / t.sut[sec] * 100 : ''); return [il.ad, v, p === '' ? '' : Math.round(p * 100) / 100]; }));
    };
    return '<div class="vk-hs-grid"><div class="vk-card vk-hs-harita"><h3>' + esc(baslik) + '</h3><p class="vk-meta">' + esc(olcuAd) + ', ' + t.yil + '. Seçili il haritada koyu renkle gösterilir ve renk ölçeğine katılmaz.</p>' +
      harita(deger, sec, { fmt: fmt, etiket: baslik }) + '</div>' +
      '<div class="vk-card"><h3>Özet</h3><dl class="vk-hs-ozet">' + ozet.map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>' +
      '<h3>' + (pay ? 'Payın en yüksek olduğu 10 il' : 'En çok kişinin olduğu 10 il') + '</h3>' + cubuklar(ilk, fmt) +
      '<button type="button" class="link" id="hs-csv">Bu görünümü CSV olarak indir</button></div></div>';
  }

  /* ---------------------------------------------------------- fark analizi */
  function farkGorunum(d, q, sec) {
    var K = d.kutuk, D = d.dogum, ad = ilAd(sec);
    if (!K || !D) return '<p class="vk-none">Fark analizi için iki tablonun da yüklenmiş olması gerekir.</p>';
    var kAyni = K.yil === D.yil;
    var fark = new Array(81), i, puan = q.olcu === 'pay';
    for (i = 0; i < 81; i++) fark[i] = puan ? (K.m[sec][i] / (K.sat[sec] - K.m[sec][sec]) - D.m[sec][i] / (D.sat[sec] - D.m[sec][sec])) * 100 : K.m[sec][i] - D.m[sec][i];
    var ffmt = puan ? function (v) { return nf(v, 2) + ' puan'; } : kisi, isaret = function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + ffmt(Math.abs(v)); };
    var kKendi = K.m[sec][sec] / K.sat[sec] * 100, dKendi = D.m[sec][sec] / D.sat[sec] * 100;
    var oz = [
      ['', ek(ad, 'yonelme') + ' kayıtlı', ek(ad, 'bulunma') + ' doğan', 'Fark'],
      ['Türkiye\'de yaşayan kişi', kisi(K.sat[sec]), kisi(D.sat[sec]), (K.sat[sec] >= D.sat[sec] ? '+' : '−') + kisi(Math.abs(K.sat[sec] - D.sat[sec]))],
      [ek(ad, 'bulunma') + ' yaşayan', kisi(K.m[sec][sec]), kisi(D.m[sec][sec]), (K.m[sec][sec] >= D.m[sec][sec] ? '+' : '−') + kisi(Math.abs(K.m[sec][sec] - D.m[sec][sec]))],
      ['Kendi ilinde yaşama oranı', yuzde(kKendi, 1), yuzde(dKendi, 1), (kKendi >= dKendi ? '+' : '−') + nf(Math.abs(kKendi - dKendi), 1) + ' puan'],
      ['Başka illerde yaşayan', kisi(K.sat[sec] - K.m[sec][sec]), kisi(D.sat[sec] - D.m[sec][sec]), '']
    ];
    var arti = sirala(fark, sec, 8), eksi = sirala(fark.map(function (v) { return v == null ? null : -v; }), sec, 8).map(function (x) { return { i: x.i, v: -x.v }; });
    var liste = function (l, bas) { return l.length ? '<h3>' + bas + '</h3>' + cubuklar(l, isaret, '#c0392b') : ''; };
    // 81 il tablosu: kayıtlı / doğan oranı ve kendi ilinde yaşama oranları
    var tablo = VK.iller.map(function (il, k) {
      return { k: k, kayitli: K.sat[k], dogan: D.sat[k], oran: K.sat[k] / D.sat[k], kk: K.m[k][k] / K.sat[k] * 100, dk: D.m[k][k] / D.sat[k] * 100 };
    });
    var srt = q.sira || 'oran';
    tablo.sort(function (a, b) { return srt === 'ad' ? VK.iller[a.k].ad.localeCompare(VK.iller[b.k].ad, 'tr') : (b[srt] - a[srt]); });
    I.ST.hsCsv = function () {
      csv('hemsehri-fark-' + VK.iller[sec].slug, ['İl', ek(ad, 'yonelme') + ' kayıtlı (kişi)', ek(ad, 'bulunma') + ' doğan (kişi)', 'Fark (kişi)', 'Kayıtlıların başka illerdeki dağılımı (%)', 'Doğanların başka illerdeki dağılımı (%)', 'Dağılım farkı (puan)'],
        VK.iller.map(function (il, k) { var a = k === sec ? '' : K.m[sec][k] / (K.sat[sec] - K.m[sec][sec]) * 100, b = k === sec ? '' : D.m[sec][k] / (D.sat[sec] - D.m[sec][sec]) * 100, r2 = function (x) { return x === '' ? '' : Math.round(x * 1000) / 1000; };
          return [il.ad, K.m[sec][k], D.m[sec][k], K.m[sec][k] - D.m[sec][k], r2(a), r2(b), a === '' ? '' : r2(a - b)]; }));
    };
    var th = function (k, a) { return '<th' + (k === 'ad' ? '' : ' class="num"') + ' data-hs-sira="' + k + '" tabindex="0"' + (srt === k ? ' aria-sort="' + (k === 'ad' ? 'ascending' : 'descending') + '"' : '') + '>' + a + '</th>'; };
    return (kAyni ? '' : '<p class="vk-meta">İki tablonun yılı farklı (kayıt: ' + K.yil + ', doğum: ' + D.yil + '); karşılaştırma yaklaşıktır.</p>') +
      '<div class="vk-hs-grid"><div class="vk-card vk-hs-harita"><h3>' + esc(ek(ad, 'yonelme')) + ' kayıtlı olanlar ile ' + esc(ek(ad, 'bulunma')) + ' doğanlar: il il fark</h3>' +
      '<p class="vk-meta">' + (puan
        ? 'Başka illerde yaşayan ' + esc(ek(ad, 'yonelme')) + ' kayıtlıların her ile düşen payı eksi başka illerde yaşayan ' + esc(ek(ad, 'bulunma')) + ' doğanların o ile düşen payı (yüzde puan), ' + K.yil + '. İki grubun büyüklüğü farklı olduğu için dağılımları karşılaştırır. Kırmızı: kayıtlılar o ilde daha yoğun; mavi: doğanlar daha yoğun.'
        : 'Her ilde yaşayan ' + esc(ek(ad, 'yonelme')) + ' kayıtlı kişi sayısı eksi ' + esc(ek(ad, 'bulunma')) + ' doğan kişi sayısı, ' + K.yil + '. Kırmızı: kayıtlı olan daha çok; mavi: doğan daha çok.') + '</p>' +
      harita(fark, sec, { iraksak: true, fmt: puan ? function (v) { return nf(v, 2); } : kisi, etiket: ad + ' kayıt ve doğum yeri farkı' }) + '</div>' +
      '<div class="vk-card"><h3>Karşılaştırma</h3><div class="vk-tablewrap"><table class="vk-table vk-hs-kars"><tbody>' + oz.map(function (r, n) { return '<tr>' + r.map(function (c, j) { return n === 0 ? '<th' + (j ? ' class="num"' : '') + '>' + esc(c) + '</th>' : (j ? '<td class="num">' + esc(c) + '</td>' : '<th scope="row">' + esc(c) + '</th>'); }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
      liste(arti.filter(function (x) { return x.v > 0; }), puan ? 'Kayıtlıların doğanlara göre daha yoğun olduğu iller' : 'Kayıtlı olanın doğandan en çok fazla olduğu iller') +
      liste(eksi.filter(function (x) { return x.v < 0; }), puan ? 'Doğanların kayıtlılara göre daha yoğun olduğu iller' : 'Doğanın kayıtlıdan en çok fazla olduğu iller') +
      '<button type="button" class="link" id="hs-csv">Bu karşılaştırmayı CSV olarak indir</button></div></div>' +
      '<div class="vk-card"><h3>81 il: nüfusa kayıtlı olanlar ve orada doğanlar</h3>' +
      '<p class="vk-meta">Oran 1\'den büyükse o ile kayıtlı kişi sayısı, o ilde doğan kişi sayısından fazladır. Kendi ilinde yaşama oranı: o ile kayıtlı (ya da orada doğan) kişilerden yine o ilde yaşayanların payı.</p>' +
      '<div class="vk-tablewrap"><table class="vk-table vk-hs-81"><thead><tr>' + th('ad', 'İl') + th('kayitli', 'Kayıtlı (kişi)') + th('dogan', 'Doğan (kişi)') + th('oran', 'Kayıtlı / doğan') + th('kk', 'Kendi ilinde yaşama — kayıt') + th('dk', 'Kendi ilinde yaşama — doğum') + '</tr></thead><tbody>' +
      tablo.map(function (r) { return '<tr' + (r.k === sec ? ' class="is-sec"' : '') + '><td><a href="#/hemsehri?' + I.ST.hsQ({ il: VK.iller[r.k].slug }) + '">' + esc(VK.iller[r.k].ad) + '</a></td><td class="num">' + kisi(r.kayitli) + '</td><td class="num">' + kisi(r.dogan) + '</td><td class="num">' + nf(r.oran, 2) + '</td><td class="num">' + yuzde(r.kk, 1) + '</td><td class="num">' + yuzde(r.dk, 1) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
  }

  /* ---------------------------------------------------------- sayfa */
  function ciz(kok, q) {
    kok.innerHTML = '<p class="vk-meta">Hemşehri verisi yükleniyor…</p>';
    return yukle().then(function (d) {
      var sec = VK.bySlug[q.il] ? VK.bySlug[q.il].kod - 1 : 5;   // varsayılan Ankara
      q = { il: VK.iller[sec].slug, tur: TUR[q.tur] ? q.tur : 'kutuk', yon: q.yon === 'nereli' ? 'nereli' : 'nerede', olcu: q.olcu === 'pay' || q.olcu === 'kisi' ? q.olcu : (q.tur === 'fark' ? 'pay' : 'kisi'), sira: q.sira };
      if (!d[q.tur] && q.tur !== 'fark') q.tur = d.kutuk ? 'kutuk' : 'dogum';
      I.ST.hsQ = function (deg) { var o = { il: q.il, tur: q.tur, yon: q.yon, olcu: q.olcu }; for (var k in deg) o[k] = deg[k]; return new URLSearchParams(o).toString(); };
      var git = function (deg) { location.hash = '#/hemsehri?' + I.ST.hsQ(deg); };
      var sekme = function (k) { return '<button type="button" aria-pressed="' + (q.tur === k) + '" data-hs-tur="' + k + '"' + (k !== 'fark' && !d[k] || k === 'fark' && !(d.kutuk && d.dogum) ? ' disabled' : '') + '>' + TUR[k] + '</button>'; };
      var tutar = function (ad, deg, etiket, sec2) { return '<button type="button" aria-pressed="' + !!sec2 + '" data-hs-' + ad + '="' + deg + '">' + etiket + '</button>'; };
      var ilSec = '<label class="vk-hs-il">İl <select id="hs-il">' + VK.iller.slice().sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); }).map(function (il) { return '<option value="' + il.slug + '"' + (il.kod - 1 === sec ? ' selected' : '') + '>' + esc(il.ad) + '</option>'; }).join('') + '</select></label>';
      var kaynak = [d.kutuk, d.dogum].filter(Boolean).map(function (t) { return esc(t.ad) + ' (' + esc(t.id.split('+')[0]) + ', ' + t.yil + ')'; }).join('; ');
      var adSec = ilAd(sec);
      kok.innerHTML =
        '<header class="vk-hs-bas"><h1>Hemşehri haritası</h1>' +
        '<p>Bir il seçin: o ile nüfusa kayıtlı olanların ya da orada doğanların Türkiye\'nin hangi illerinde yaşadığını haritada görün. Yönü çevirerek seçili ilde yaşayanların nereli olduğuna da bakabilirsiniz. Fark analizi, nüfus kaydına göre ve doğum yerine göre hemşehrilik arasındaki farkı gösterir.</p></header>' +
        '<div class="vk-hs-kontrol">' + ilSec +
        '<div class="vk-seg" role="group" aria-label="Hemşehrilik ölçütü">' + sekme('kutuk') + sekme('dogum') + sekme('fark') + '</div>' +
        (q.tur === 'fark' ? '<div class="vk-seg" role="group" aria-label="Ölçü">' + tutar('olcu', 'kisi', 'Kişi farkı', q.olcu === 'kisi') + tutar('olcu', 'pay', 'Dağılım farkı (puan)', q.olcu === 'pay') + '</div>' : '') +
        (q.tur !== 'fark' ? '<div class="vk-seg" role="group" aria-label="Yön">' + tutar('yon', 'nerede', (q.tur === 'dogum' ? ek(adSec, 'bulunma') + ' doğanlar' : ek(adSec, 'yonelme') + ' kayıtlılar') + ' nerede yaşıyor', q.yon === 'nerede') + tutar('yon', 'nereli', ek(adSec, 'bulunma') + ' yaşayanlar ' + (q.tur === 'dogum' ? 'nerede doğmuş' : 'nereye kayıtlı'), q.yon === 'nereli') + '</div>' +
          '<div class="vk-seg" role="group" aria-label="Ölçü">' + tutar('olcu', 'kisi', 'Kişi', q.olcu === 'kisi') + tutar('olcu', 'pay', 'Pay (%)', q.olcu === 'pay') + '</div>' : '') +
        '</div>' +
        '<div id="hs-icerik">' + (q.tur === 'fark' ? farkGorunum(d, q, sec) : tekGorunum(d, q, sec)) + '</div>' +
        '<aside class="vk-card vk-hs-not"><h3>Okurken bilinmesi gerekenler</h3><ul>' +
        '<li><b>Nüfusa kayıtlı il</b>, kişinin nüfus kütüğünün bulunduğu ildir. Kayıt çoğunlukla aileden (babadan) geçer; bu yüzden bir ile kayıtlı kişi o ilde doğmamış ya da hiç yaşamamış olabilir.</li>' +
        '<li><b>Doğum yeri</b>, kişinin doğduğu ildir. Yurt dışında doğanlar ve doğum yeri bilinmeyenler il × il tablosunda yer almaz.</li>' +
        '<li>"Yaşadığı il", Adrese Dayalı Nüfus Kayıt Sistemi\'ndeki yerleşim yeri adresidir.</li>' +
        '<li>Pay hesapları, kaynağı Türkiye\'de bir il olan kişiler üzerinden yapılır.</li></ul>' +
        '<p class="vk-meta">Kaynak: TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi — ' + kaynak + '. Veri güncellemesi: ' + esc(d.guncelleme || '') + '.</p></aside>';
      kok.querySelector('#hs-il').onchange = function () { git({ il: this.value }); };
      kok.querySelectorAll('[data-hs-tur]').forEach(function (b) { b.onclick = function () { git({ tur: b.dataset.hsTur, olcu: b.dataset.hsTur === 'fark' ? 'pay' : 'kisi' }); }; });
      kok.querySelectorAll('[data-hs-yon]').forEach(function (b) { b.onclick = function () { git({ yon: b.dataset.hsYon }); }; });
      kok.querySelectorAll('[data-hs-olcu]').forEach(function (b) { b.onclick = function () { git({ olcu: b.dataset.hsOlcu }); }; });
            baglaIc(kok, q, d, sec);
      kok.querySelectorAll('.vk-hs-map path').forEach(function (p) { p.onclick = function () { git({ il: VK.iller[+p.dataset.i].slug }); }; });
      return { ad: adSec, tur: q.tur };
    });
  }
  function baglaIc(kok, q, d, sec) {
    var c = kok.querySelector('#hs-csv'); if (c) c.onclick = function () { I.ST.hsCsv && I.ST.hsCsv(); };
    kok.querySelectorAll('#hs-icerik [data-hs-sira]').forEach(function (b) { var f = function () { q.sira = b.dataset.hsSira; kok.querySelector('#hs-icerik').innerHTML = farkGorunum(d, q, sec); baglaIc(kok, q, d, sec); var t = kok.querySelector('.vk-hs-81'); if (t) t.scrollIntoView({ block: 'nearest' }); }; b.onclick = f; b.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } }; });
    kok.querySelectorAll('#hs-icerik .vk-hs-map path').forEach(function (p) { p.onclick = function () { location.hash = '#/hemsehri?' + I.ST.hsQ({ il: VK.iller[+p.dataset.i].slug }); }; });
  }

  window.VKHemsehri = { ciz: ciz, ek: ek };
})();
