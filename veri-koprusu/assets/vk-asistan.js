/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü soru asistanı.
   Yapay zekâ kullanmaz: soruyu etiketlere ayırır (il, ilçe, gösterge, istek türü, sayı, yıl)
   ve cevabı yalnızca sitenin kendi verisinden, hazır cümle kalıplarıyla üretir. */
(function () {
  'use strict';
  var V = window.VK;
  if (!V) return;
  function ST() { return window.VKI && window.VKI.ST; }
  function ds() { var s = ST(); return s && s.ds; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var n = V.norm;

  /* ---------- Sözcük listeleri ---------- */
  var DOLGU = ('en cok az fazla yuksek dusuk buyuk kucuk il iller ilde ilin ile ili illerde illeri hangi hangisi nedir ne kac kaci kacinci nasil mi mu midir mudur ' +
    've veya ile de da te ta deki daki teki taki bir olan olarak gore gosterge degeri deger rakam sayisal veri verisi verileri turkiye turkiyede ortalama ortalamasi ' +
    'karsilastir karsilastirma kiyasla kiyas fark farki arasindaki sirala siralama sirasi sirada siralamasi ilk son yil yilda yillar yillarda yillik yili ' +
    'oldu olmus degisti degisim artti azaldi artis azalis trend egilim gelisim nasildi yukseldi dustu nerede neresi nereler goster soyle bana lutfen icin ' +
    'mi yoksa hem durumu durum profil profili hakkinda bilgi kadar dir dur tir tur hangileri').split(' ');
  var DOLGU_S = {}; DOLGU.forEach(function (w) { DOLGU_S[w] = 1; });
  // eş anlamlılar: sorudaki kelime → gösterge adında aranacak kelimeler
  var ES = {
    doktor: 'hekim', hekimler: 'hekim', hastane: 'hastane yatak', yatak: 'yatak', issiz: 'issizlik', issizler: 'issizlik', isizlik: 'issizlik',
    okuryazar: 'okuma yazma', okumayazma: 'okuma yazma', cahil: 'okuma yazma', nufusu: 'nufus', insan: 'nufus', yasayan: 'nufus', kalabalik: 'nufus',
    zengin: 'kisi basina gelir', gelir: 'gelir', refah: 'gelir', maas: 'ucret', ucret: 'ucret', ihracat: 'ihracat', ithalat: 'ithalat',
    ogretmen: 'ogretmen', ogrenci: 'ogrenci', okul: 'okul', universite: 'yuksekogretim', mezun: 'mezun', bebek: 'bebek', dogum: 'dogum', dogurganlik: 'dogurganlik',
    yasli: 'yas', genc: 'yas', yas: 'yas', goc: 'goc', kaza: 'kaza', trafik: 'trafik', arac: 'arac', otomobil: 'otomobil', sinema: 'sinema', muze: 'muze',
    kutuphane: 'kutuphane', elektrik: 'elektrik', su: 'su', konut: 'konut', ev: 'konut', kira: 'kira', turist: 'turizm konaklama yatak', otel: 'konaklama', tarim: 'tarim',
    bugday: 'bugday', hayvan: 'hayvan', mevduat: 'mevduat', kredi: 'kredi', banka: 'banka', vergi: 'vergi', evlilik: 'evlenme', bosanma: 'bosanma', olum: 'olum'
  };
  var UST = /\b(en (cok|fazla|yuksek|buyuk|iyi|kalabalik|zengin)|ilk \d+|en basta|lider)\b/;
  var ALT = /\b(en (az|dusuk|kucuk|kotu|geride|fakir)|son \d+|en sonda|en geri)\b/;
  var TREND = /\b(nasil degis|degisti|degisim|artti|azaldi|artis|azalis|trend|egilim|gelisim|yillar ?icinde|son \d+ yil|yukseldi|dustu|zaman ?icinde)\b/;
  var SIRA = /\b(kacinci|sirasi|siralamasi|sirada|siralamada|kacinci sirada)\b/;
  /* güçlü / zayıf yön soruları */
  var GK_POZ = /\b(iyi|iyidir|guclu|olumlu|avantaj\w*|artilari?|arti|basarili|ustun\w*|one cik\w*|parlak|lider)\b/;
  var GK_NEG = /\b(kotu|kotudur|zayif|olumsuz|dezavantaj\w*|eksileri?|eksi|eksik\w*|basarisiz|sorun\w*|problem\w*|geride|zorluk\w*|zaaf\w*)\b/;
  var GK_GEN = /\b(ozellik\w*|yon(leri|u)?|guclu ?zayif|artisi ?eksisi|karne\w*|genel durum\w*)\b/;
  var GK_TR = /\b(iyiles\w*|kotules\w*|gelist\w*|geriledi\w*|gerile\w*|ilerledi\w*)\b/;
  var GK_SIL = /^(iyi\w*|kotu\w*|guclu|zayif|olumlu|olumsuz|avantaj\w*|dezavantaj\w*|arti\w*|eksi\w*|basari\w*|ustun\w*|one|cik\w*|parlak|lider|sorun\w*|problem\w*|geride|zorluk\w*|zaaf\w*|ozellik\w*|yon|yonu|yonleri|alan|alanlar\w*|konu\w*|neler|nerede|nerelerde|karne\w*|genel|iyiles\w*|kotules\w*|gelist\w*|geril\w*|ilerle\w*|hangi\w*|acidan|bakimdan|yonden|iliniz|sehir\w*|kent\w*|bolge\w*|icinde|mi|mu)$/;
  var KARS = /\b(karsilastir|kiyasla|kiyas|farki?|arasindaki|mi yoksa|vs)\b/;

  /* ---------- Yer bulma ---------- */
  var YER = null;
  function yerDizin() {
    if (YER) return YER;
    YER = [];
    V.iller.forEach(function (il, i) { YER.push({ t: 'il', i: i, ad: il.ad, k: n(il.ad).replace(/ /g, '') }); });
    var ALIAS = { afyon: 3, maras: 46, kmaras: 46, icel: 33, urfa: 63, antep: 27, adapazari: 54, izmit: 41, istanbul: 34 };
    Object.keys(ALIAS).forEach(function (a) { var il = V.byKod[ALIAS[a]]; if (il) YER.push({ t: 'il', i: V.iller.indexOf(il), ad: il.ad, k: a }); });
    (V.ilceler || []).forEach(function (x) { if (x.merkez) return; var il = V.byKod[x.plaka]; if (!il) return; YER.push({ t: 'ilce', ad: x.ad, il: il, x: x, k: n(x.ad).replace(/ /g, '') }); });
    YER.sort(function (a, b) { return b.k.length - a.k.length; });
    return YER;
  }
  var EK = {}; 'da de ta te dan den tan ten in un nin nun yin yun a e ya ye i u yi yu daki deki taki teki li lu dir dur ile yla yle la le nda nde ndan nden ndaki ndeki nin nun'.split(' ').forEach(function (e) { EK[e] = 1; });
  function yerleriBul(kel) {
    var bulunan = [], kullan = {};
    // iki kelimelik adlar için bitişik deneme ("afyon karahisar", "sanli urfa")
    var aday = kel.map(function (w, i) { return { w: w, i: i }; });
    kel.forEach(function (w, i) { if (i < kel.length - 1) aday.push({ w: w + kel[i + 1], i: i, iki: true }); });
    yerDizin().forEach(function (y) {
      aday.forEach(function (a) {
        if (kullan[a.i] || (a.iki && kullan[a.i + 1])) return;
        var w = a.w;
        if (w === y.k || (w.indexOf(y.k) === 0 && y.k.length >= 3 && EK[w.slice(y.k.length)])) {
          if (bulunan.some(function (b) { return b.ad === y.ad && b.t === y.t; })) return;
          if (y.t === 'ilce' && bulunan.some(function (b) { return b.t === 'il' && n(b.ad).replace(/ /g, '') === y.k; })) return;
          bulunan.push(y); kullan[a.i] = 1; if (a.iki) kullan[a.i + 1] = 1;
        }
      });
    });
    // aynı ada sahip il ve ilçe: il öncelikli
    bulunan.sort(function (a, b) { return kel.join(' ').indexOf(a.k) - kel.join(' ').indexOf(b.k); });
    return { yerler: bulunan, kullanilan: kullan };
  }

  /* ---------- Gösterge bulma ---------- */
  var GENEL = { sayisi: 1, sayi: 1, sayilari: 1, orani: 1, oran: 1, oranlari: 1, kisi: 1, basina: 1, toplam: 1, toplami: 1, yuzde: 1, yuzdesi: 1, miktari: 1, miktar: 1, adet: 1 };
  function kok(w) { return w.length > 5 ? w.slice(0, Math.max(5, w.length - 3)) : w; }
  var GD = null, GD_DS = null;
  function gostergeDizin() {
    var d = ds(); if (GD && GD_DS === d) return GD;
    GD_DS = d; GD = [];
    var tema = {}; (ST().temalar || []).forEach(function (t) { t.gs.forEach(function (g) { tema[g.kod] = t; }); });
    d.gostergeler.forEach(function (g) {
      var ys = V.years(d, g.kod); if (!ys.length) return;
      var ad = V.adSade ? V.adSade(g.ad) : g.ad;
      var tk = n(ad + ' ' + (g.alttema || '')).split(' ').filter(function (w) { return w.length > 1 && !DOLGU_S[w]; });
      GD.push({ g: g, ad: ad, tk: tk, kat: n(g.kategori || ''), ys: ys, tema: tema[g.kod] });
    });
    return GD;
  }
  var KISAYOL = [
    { k: 'nufus nufusu nufusa insan kalabalik yasayan', ad: 'Nüfus', kod: function () { return window.VKI && VKI.ilNufusKod ? VKI.ilNufusKod() : null; } },
    { k: 'hekim doktor hekimler doktorlar', re: /bin kisi basina dusen toplam hekim/ },
    { k: 'gelir zengin refah gsyh hasila milli', re: /^kisi basina bolgesel gayrisafi yurt ici hasila$/ },
    { k: 'turist turizm', re: /^turizm belgeli tesislerde yatak/ },
    { k: 'sinema seyirci seyircisi izleyici', re: /^sinema seyirci sayisi$/ },
    { k: 'okuma yazma okuryazar okumayazma', re: /^okuma yazma bilmeyen sayisi$/ },
    { k: 'issizlik issiz', re: /^issizlik orani$/ }
  ];
  function kisayol(kel) {
    var anlamli = kel.filter(function (w) { return !DOLGU_S[w] && !GENEL[w] && w.length > 1 && !/^\d+$/.test(w); });
    if (!anlamli.length) return null;
    for (var i = 0; i < KISAYOL.length; i++) {
      var ks = KISAYOL[i].k.split(' ');
      if (!anlamli.every(function (w) { return ks.some(function (x) { return w === x || w.indexOf(x) === 0; }); })) continue;
      var kod = KISAYOL[i].kod && KISAYOL[i].kod(), re = KISAYOL[i].re;
      var o = gostergeDizin().filter(function (x) { return kod ? x.g.kod === kod : re.test(n(x.ad)); })[0];
      if (o) return KISAYOL[i].ad ? Object.assign({}, o, { ad: KISAYOL[i].ad }) : o;
    }
    return null;
  }
  function gostergeBul(kel) {
    var ks = kisayol(kel);
    if (ks) { var dig = gostergeBulKural(kel).filter(function (x) { return x.g.kod !== ks.g.kod; }); return [ks].concat(dig).slice(0, 4); }
    return gostergeBulKural(kel);
  }
  function gostergeBulKural(kel) {
    var ara = [];
    kel.forEach(function (w) { if (DOLGU_S[w] || w.length < 2 || /^\d+$/.test(w)) return; ara.push(w); if (ES[w]) ES[w].split(' ').forEach(function (x) { ara.push(x); }); else Object.keys(ES).forEach(function (k) { if (k.length >= 4 && w.indexOf(k) === 0) ES[k].split(' ').forEach(function (x) { ara.push(x); }); }); });
    if (!ara.length) return [];
    var sonuc = gostergeDizin().map(function (o) {
      var eslesen = 0, genel = 0, p = 0;
      ara.forEach(function (w) {
        var kw = kok(w), hit = o.tk.some(function (t) { return t === w || t.indexOf(kw) === 0 || (w.indexOf(kok(t)) === 0 && t.length >= 4); });
        if (hit) { if (GENEL[w]) genel++; else eslesen++; } else if (o.kat.indexOf(kw) === 0) p += 0.3;
      });
      if (!eslesen) return null;
      p += eslesen * 10 + genel * 2 - o.tk.length * 0.8 + (o.g.yon && o.g.yon !== 'notr' ? 1.5 : 0) + (o.g.turetilmis ? 0.5 : 0) + Math.min(o.ys.length, 10) * 0.15 - (o.ys[o.ys.length - 1] < 2018 ? 2 : 0);
      // gösterge adının tamamı soruda geçiyorsa öne al
      if (o.tk.length && o.tk.every(function (t) { return ara.some(function (w) { return w === t || kok(w) === kok(t); }); })) p += 6;
      return { o: o, p: p };
    }).filter(Boolean).sort(function (a, b) { return b.p - a.p; });
    var en = sonuc.length ? sonuc[0].p : 0;
    return sonuc.filter(function (x, i) { return i === 0 || x.p >= en - 6; }).slice(0, 4).map(function (x) { return x.o; });
  }

  /* ---------- Yardımcılar ---------- */
  function sonYil(o, i) {
    var d = ds();
    for (var k = o.ys.length - 1; k >= 0; k--) { var a = V.values(d, o.g.kod, o.ys[k]); if (!a) continue; if (i == null ? a.filter(function (v) { return v != null; }).length >= 40 : a[i] != null) return o.ys[k]; }
    return o.ys[o.ys.length - 1];
  }
  function deg(o, v) { if (v == null) return '—'; var b = String(o.g.birim || '').trim(); return b === '%' ? '%' + V.fmt(v, o.g) : V.fmt(v, o.g) + (b ? ' ' + b : ''); }
  function trAd(tr) { return tr.tur === 'toplam' ? 'Türkiye toplamı' : tr.tur === 'ortalama' ? '81 ilin ortalaması' : 'Türkiye değeri'; }
  function sirala(o, y) { var a = V.values(ds(), o.g.kod, y) || []; return V.ranks(a, o.g.yon === 'dusuk_iyi' ? 'dusuk_iyi' : 'yuksek'); }
  function yuzde(a, b) { return a != null && b != null && a > 0 ? (b - a) / a * 100 : null; }
  function pctTxt(p) { return '%' + new Intl.NumberFormat('tr-TR', { maximumFractionDigits: Math.abs(p) < 10 ? 1 : 0 }).format(Math.abs(p)); }
  function temaLink(o) { return o.tema ? '#/tema/' + o.tema.slug + '?g=' + encodeURIComponent(o.g.kod) : '#/'; }
  function ilLink(i) { return '#/il/' + V.iller[i].slug; }
  function ilceLink(y) { return '#/il/' + y.il.slug + '/' + y.x.slug; }
  function yorum(o) { return o.g.yon === 'yuksek_iyi' ? ' (yüksek olması iyi)' : o.g.yon === 'dusuk_iyi' ? ' (düşük olması iyi)' : ''; }
  function sira(o, i, y) {
    var r = sirala(o, y); if (r.r[i] == null) return '';
    var ust = o.g.yon === 'dusuk_iyi' ? 'en düşükten' : 'en yüksekten';
    return 'verisi olan ' + r.n + ' il içinde ' + ust + ' başlayan sıralamada ' + r.r[i] + '. sırada';
  }
  function cubuklar(o, y, idxs, vurgu) {
    var a = V.values(ds(), o.g.kod, y) || [], mx = 0;
    idxs.forEach(function (i) { if (a[i] != null) mx = Math.max(mx, Math.abs(a[i])); });
    return '<ol class="vka-cubuk">' + idxs.map(function (i, k) {
      var w = mx ? Math.max(2, Math.abs(a[i]) / mx * 100) : 0;
      return '<li' + (vurgu === i ? ' class="on"' : '') + '><a href="' + ilLink(i) + '"><span class="vka-cubuk__ad">' + esc(V.iller[i].ad) + '</span><span class="vka-cubuk__bar"><i style="width:' + w.toFixed(1) + '%"></i></span><span class="vka-cubuk__d">' + esc(V.fmt(a[i], o.g)) + '</span></a></li>';
    }).join('') + '</ol>';
  }
  function cizgi(o, i) {
    var d = ds(), pts = o.ys.map(function (y) { var a = V.values(d, o.g.kod, y); return { y: y, v: a ? (i == null ? (V.turkiye(d, o.g, y) || {}).v : a[i]) : null }; }).filter(function (p) { return p.v != null; });
    if (pts.length < 2) return { svg: '', pts: pts };
    var W = 300, H = 70, mn = Math.min.apply(null, pts.map(function (p) { return p.v; })), mx = Math.max.apply(null, pts.map(function (p) { return p.v; })), sp = mx - mn || 1;
    var xy = pts.map(function (p, k) { return [(k / (pts.length - 1)) * (W - 8) + 4, H - 6 - ((p.v - mn) / sp) * (H - 14)]; });
    var yol = xy.map(function (q, k) { return (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
    return { pts: pts, svg: '<svg class="vka-cizgi" viewBox="0 0 ' + W + ' ' + (H + 14) + '" aria-hidden="true"><path d="' + yol + ' L' + xy[xy.length - 1][0].toFixed(1) + ' ' + (H - 2) + ' L4 ' + (H - 2) + 'Z" class="vka-cizgi__a"/><path d="' + yol + '" class="vka-cizgi__l"/>' +
      xy.map(function (q, k) { return k === 0 || k === xy.length - 1 ? '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3.2"/>' : ''; }).join('') +
      '<text x="4" y="' + (H + 12) + '">' + pts[0].y + '</text><text x="' + (W - 4) + '" y="' + (H + 12) + '" text-anchor="end">' + pts[pts.length - 1].y + '</text></svg>' };
  }
  function kaynak(o, y) { return '<p class="vka-kaynak">' + esc(o.ad) + ' · ' + y + (o.g.kaynak ? ' · Kaynak: ' + esc(String(o.g.kaynak).replace(/<[^>]+>/g, '')) : '') + '</p>'; }
  function digerleri(list, ana) {
    var d = list.filter(function (x) { return x !== ana; }).slice(0, 3); if (!d.length) return '';
    return '<p class="vka-diger">Bunu mu demek istediniz: ' + d.map(function (x) { return '<button type="button" data-g="' + esc(x.g.kod) + '">' + esc(x.ad) + '</button>'; }).join('') + '</p>';
  }

  /* ---------- Cevap kalıpları ---------- */
  function cevapDeger(o, y_, i) {
    var d = ds(), y = y_ || sonYil(o, i), a = V.values(d, o.g.kod, y) || [], v = a[i], tr = V.turkiye(d, o.g, y), il = V.iller[i];
    if (v == null) return '<p>' + esc(il.ad) + ' için ' + esc(o.ad.toLocaleLowerCase('tr')) + ' verisi ' + y + ' yılında yok.</p>';
    var s = '<p class="vka-ana"><b>' + esc(il.ad) + '</b>: ' + esc(o.ad) + ' ' + y + ' yılında <b>' + esc(deg(o, v)) + '</b>.</p>';
    var ek = [];
    var srs = sira(o, i, y); if (srs) ek.push(il.ad + ', ' + srs + '.');
    if (tr && tr.v != null) { var p = yuzde(tr.v, v); ek.push(trAd(tr) + ': ' + deg(o, tr.v) + (tr.tur !== 'toplam' && p != null && Math.abs(p) >= 0.5 ? '. ' + il.ad + ' bu değerin ' + pctTxt(p) + ' ' + (p > 0 ? 'üstünde' : 'altında') : '') + '.'); }
    return s + (ek.length ? '<p>' + esc(ek.join(' ')) + esc(yorum(o) ? ' Bu göstergede' + yorum(o).replace(/[()]/g, '') + '.' : '') + '</p>' : '') +
      kaynak(o, y) + '<p class="vka-link"><a href="' + ilLink(i) + '">' + esc(il.ad) + ' profiline git</a><a href="' + temaLink(o) + '">Haritada gör</a></p>';
  }
  function cevapListe(o, yon, adet, y_) {
    var d = ds(), y = y_ || sonYil(o), a = V.values(d, o.g.kod, y) || [], idx = [];
    a.forEach(function (v, i) { if (v != null) idx.push(i); });
    idx.sort(function (p, q) { return yon === 'ust' ? a[q] - a[p] : a[p] - a[q]; });
    var l = idx.slice(0, adet), tr = V.turkiye(d, o.g, y);
    return '<p class="vka-ana">' + esc(o.ad) + ', ' + y + ': ' + (yon === 'ust' ? 'en yüksek' : 'en düşük') + ' ' + l.length + ' il' + (l.length ? ' — ilk sırada <b>' + esc(V.iller[l[0]].ad) + '</b> (' + esc(deg(o, a[l[0]])) + ')' : '') + '.</p>' +
      cubuklar(o, y, l) + (tr && tr.v != null ? '<p>' + trAd(tr) + ': ' + esc(deg(o, tr.v)) + '.' + esc(yorum(o) ? ' Bu göstergede' + yorum(o).replace(/[()]/g, '') + '.' : '') + '</p>' : '') +
      kaynak(o, y) + '<p class="vka-link"><a href="' + temaLink(o) + '">Bütün illeri haritada gör</a></p>';
  }
  function cevapTrend(o, i) {
    var c = cizgi(o, i), ad = i == null ? 'Türkiye' : V.iller[i].ad;
    if (c.pts.length < 2) return '<p>' + esc(ad) + ' için ' + esc(o.ad.toLocaleLowerCase('tr')) + ' göstergesinde birden fazla yılın verisi yok.</p>' + (i != null ? cevapDeger(o, null, i) : '');
    var b = c.pts[0], s = c.pts[c.pts.length - 1], p = yuzde(b.v, s.v);
    var soz = p == null ? '' : Math.abs(p) < 0.5 ? 'neredeyse değişmedi' : pctTxt(p) + ' ' + (p > 0 ? 'arttı' : 'azaldı');
    return '<p class="vka-ana"><b>' + esc(ad) + '</b>: ' + esc(o.ad) + ' — ' + b.y + ': ' + esc(deg(o, b.v)) + ', ' + s.y + ': ' + esc(deg(o, s.v)) + (soz ? '. Bu dönemde ' + soz : '') + '.</p>' + c.svg +
      (i != null ? '<p>' + esc(sira(o, i, s.y) ? ad + ', ' + s.y + ' yılında ' + sira(o, i, s.y) + '.' : '') + '</p>' : '') + kaynak(o, b.y + '–' + s.y) +
      '<p class="vka-link">' + (i != null ? '<a href="' + ilLink(i) + '">' + esc(ad) + ' profiline git</a>' : '') + '<a href="' + temaLink(o) + '">Haritada gör</a></p>';
  }
  function cevapKars(o, ids) {
    var d = ds(), y = o.ys[o.ys.length - 1];
    for (var k = o.ys.length - 1; k >= 0; k--) { var aa = V.values(d, o.g.kod, o.ys[k]); if (aa && ids.every(function (i) { return aa[i] != null; })) { y = o.ys[k]; break; } }
    var a = V.values(d, o.g.kod, y) || [], s = ids.slice().sort(function (p, q) { return (a[q] == null ? -Infinity : a[q]) - (a[p] == null ? -Infinity : a[p]); });
    var bas = '';
    if (ids.length === 2 && a[s[0]] != null && a[s[1]] != null) { var p = yuzde(a[s[1]], a[s[0]]); bas = (p != null && Math.abs(p) >= 0.5 ? 'Fark: ' + esc(V.iller[s[0]].ad) + ' ' + pctTxt(p) + ' daha yüksek.' : 'İki ilin değeri neredeyse aynı.'); }
    return '<p class="vka-ana">' + esc(o.ad) + ', ' + y + ': ' + s.map(function (i) { return '<b>' + esc(V.iller[i].ad) + '</b> ' + esc(deg(o, a[i])); }).join(' · ') + '.</p>' + (bas ? '<p>' + bas + esc(yorum(o) ? ' Bu göstergede' + yorum(o).replace(/[()]/g, '') + '.' : '') + '</p>' : '') +
      cubuklar(o, y, s) + kaynak(o, y) + '<p class="vka-link">' + ids.map(function (i) { return '<a href="' + ilLink(i) + '">' + esc(V.iller[i].ad) + '</a>'; }).join('') + '</p>';
  }
  function cevapIl(i) {
    var d = ds(), il = V.iller[i], ins = [];
    try { ins = (V.insights(d, i) || []).slice(0, 3); } catch (e) { ins = []; }
    return '<p class="vka-ana"><b>' + esc(il.ad) + '</b>' + (il.bolge ? ', ' + esc(il.bolge) + ' Bölgesi' : '') + '.</p>' +
      (ins.length ? '<ul class="vka-ozet">' + ins.map(function (x) { return '<li>' + esc(typeof x === 'string' ? x : (x.baslik || x.metin || '')) + '</li>'; }).join('') + '</ul>' : '') +
      '<p>Bir gösterge de yazarsanız ' + esc(il.ad) + ' için değerini, sırasını ve Türkiye ile farkını gösteririm. Örneğin: “' + esc(il.ad) + ' nüfusu” ya da “' + esc(il.ad) + ' işsizlik oranı nasıl değişti”.</p>' +
      '<p class="vka-link"><a href="' + ilLink(i) + '">' + esc(il.ad) + ' profiline git</a></p>';
  }
  function cevapIlce(y) {
    return '<p class="vka-ana"><b>' + esc(y.ad) + '</b>, ' + esc(y.il.ad) + ' ilinin ilçesi.</p><p>İlçe göstergeleri, köy bilgileri ve ilçe haritası ilçe sayfasında. Asistan şimdilik il düzeyindeki göstergelerle sayısal cevap veriyor.</p><p class="vka-link"><a href="' + ilceLink(y) + '">' + esc(y.ad) + ' sayfasına git</a><a href="' + ilLink(V.iller.indexOf(y.il)) + '">' + esc(y.il.ad) + ' profili</a></p>';
  }

  /* ---------- Güçlü ve zayıf yönler ---------- */
  function nfx(v) { return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: Math.abs(v) < 10 ? 2 : Math.abs(v) < 100 ? 1 : 0 }).format(v); }
  function gkKapsam(i, bolge) {
    var b = V.iller[i].bolge, u = [];
    V.iller.forEach(function (il, k) { if (!bolge || il.bolge === b) u.push(k); });
    return u;
  }
  // Yönü tanımlı her göstergede ilin son geçerli yıldaki sırası ve yaklaşık 10 yıl önceki sırası
  function gkHesap(i, bolge, temaSlug) {
    var d = ds(), u = gkKapsam(i, bolge), nkod = window.VKI && VKI.ilNufusKod ? VKI.ilNufusKod() : null;
    function nufus(y) { if (!nkod) return null; for (var k = 0; k <= 3; k++) { var a = V.values(d, nkod, y - k) || V.values(d, nkod, y + k); if (a) return a; } return null; }
    function dizi(o, y) {
      var a = V.values(d, o.g.kod, y); if (!a) return null;
      var pop = o.g.toplanabilir ? nufus(y) : null; if (o.g.toplanabilir && !pop) return null;
      return u.map(function (k) { var v = a[k]; if (v == null) return null; if (pop) return pop[k] ? v / pop[k] * 1000 : null; return v; });
    }
    function gecerli(arr) {
      if (!arr) return false; var dolu = arr.filter(function (v) { return v != null; });
      if (dolu.length < Math.max(5, Math.ceil(u.length * 0.75))) return false;
      var f = {}; dolu.forEach(function (v) { f[v] = 1; }); return Object.keys(f).length >= 5;
    }
    var j = u.indexOf(i), out = [];
    gostergeDizin().forEach(function (o) {
      var g = o.g; if (g.yon !== 'yuksek_iyi' && g.yon !== 'dusuk_iyi') return;
      if (temaSlug && (!o.tema || o.tema.slug !== temaSlug)) return;
      if (/yıllık değişim|katkı/i.test(o.ad)) return;
      var ys = o.ys, y1 = null, a1 = null;
      for (var k = ys.length - 1; k >= 0; k--) { var a = dizi(o, ys[k]); if (gecerli(a) && a[j] != null) { y1 = ys[k]; a1 = a; break; } }
      if (y1 == null || y1 < ys[ys.length - 1] - 3 || y1 < 2017) return;
      var es = a1.filter(function (v) { return v === a1[j]; }).length; if (es >= 4) return;
      var r = V.ranks(a1, g.yon), n1 = r.n, r1 = r.r[j]; if (r1 == null || n1 < 5) return;
      var x = { o: o, y1: y1, v: a1[j], r1: r1, n1: n1, p1: (r1 - 1) / (n1 - 1), kisi: !!g.toplanabilir };
      // ilk yıl: son yıldan en fazla 10 yıl önce, en az 4 yıl önce
      for (var m = 0; m < ys.length; m++) {
        if (ys[m] < y1 - 10 || ys[m] > y1 - 4) continue;
        var a0 = dizi(o, ys[m]); if (!gecerli(a0) || a0[j] == null) continue;
        var r0 = V.ranks(a0, g.yon); if (r0.r[j] == null) continue;
        x.y0 = ys[m]; x.r0 = r0.r[j]; x.n0 = r0.n; x.p0 = (x.r0 - 1) / (x.n0 - 1); break;
      }
      if (!x.kisi && !/s[ıi]ra|skor/i.test(g.birim || '')) { var tr = V.turkiye(d, g, y1); if (tr && tr.v != null) x.tr = tr.v; }
      out.push(x);
    });
    return out;
  }
  function gkIkiz(ad) { return n(ad).replace(/\b\d+ (bin )?kisi(ye|de|ya)( dusen)?\b|\bkisi basi(na)?( dusen)?\b|\bsayisi\b|\bskoru?\b|\bsirasi\b|\bsira\b/g, ' ').replace(/ +/g, ' ').trim(); }
  function gkTekil(list) {
    var m = {};
    list.forEach(function (x) { var k = gkIkiz(x.o.ad), e = m[k]; if (!e || (e.kisi && !x.kisi) || (/sira/i.test(x.o.g.birim || '') && !/sira/i.test(e.o.g.birim || '') ? false : (/skor/i.test(e.o.g.birim || '') && /sira/i.test(x.o.g.birim || '')))) m[k] = x; });
    return list.filter(function (x) { return m[gkIkiz(x.o.ad)] === x; });
  }
  function gkAnahtar(ad) { return n(String(ad).replace(/\([^)]*\)/g, ' ').split(/ [–-] /)[0]).replace(/ +/g, ' ').trim(); }
  function gkSec(list, kosul, sirala_, adet) {
    var gor = {}, tema = {}, out = [];
    list.filter(kosul).sort(sirala_).forEach(function (x) {
      if (out.length >= adet) return;
      var a = gkAnahtar(x.o.ad), t = x.o.tema ? x.o.tema.slug : '-';
      if (gor[a] || (tema[t] || 0) >= 2) return;
      gor[a] = 1; tema[t] = (tema[t] || 0) + 1; out.push(x);
    });
    return out;
  }
  function gkSatir(x, trendMi) {
    var o = x.o, deger = x.kisi ? (x.v < 1 ? nfx(x.v * 100) + ' (100.000 kişide)' : nfx(x.v) + ' (1.000 kişide)') : deg(o, x.v);
    var ek = trendMi ? x.y0 + ': ' + x.r0 + '/' + x.n0 + ' → ' + x.y1 + ': ' + x.r1 + '/' + x.n1
      : x.r1 + '/' + x.n1 + ' · ' + deger + (x.tr != null ? ' · Türkiye ' + deg(o, x.tr) : '') + ' · ' + x.y1;
    return '<li><a href="' + temaLink(o) + '"><b>' + esc(o.ad) + '</b><small>' + esc(ek) + esc(yorum(o)) + '</small></a></li>';
  }
  function cevapGucluZayif(i, q, temaO) {
    var il = V.iller[i], bolge = /\bbolge/.test(q), list = gkTekil(gkHesap(i, bolge, temaO && temaO.slug));
    var kapsam = bolge ? il.bolge + ' Bölgesi içinde' : 'Türkiye içinde';
    var trOnly = GK_TR.test(q) && !GK_POZ.test(q) && !GK_NEG.test(q);
    var poz = GK_POZ.test(q) || GK_TR.test(q), neg = GK_NEG.test(q) || GK_TR.test(q);
    if (!poz && !neg) poz = neg = true;
    if (list.length < 3) return '<p>' + esc(il.ad) + (temaO ? ' için ' + esc(temaO.ad.toLocaleLowerCase('tr')) + ' temasında' : ' için') + ' iyi ya da kötü yönü tanımlı yeterli gösterge bulunamadı.</p><p class="vka-link"><a href="' + ilLink(i) + '">' + esc(il.ad) + ' profiline git</a></p>';
    var c = Math.max(3, Math.round(list[0].n1 / 4)), kacUst = list.filter(function (x) { return x.r1 <= Math.ceil(x.n1 / 4); }).length, kacAlt = list.filter(function (x) { return x.r1 > x.n1 - Math.ceil(x.n1 / 4); }).length;
    var guclu = gkSec(list, function (x) { return x.r1 <= Math.ceil(x.n1 / 4); }, function (a, b) { return a.p1 - b.p1 || a.r1 - b.r1; }, 6);
    var zayif = gkSec(list, function (x) { return x.r1 > x.n1 - Math.ceil(x.n1 / 4); }, function (a, b) { return b.p1 - a.p1 || b.r1 - a.r1; }, 6);
    var deg_ = list.filter(function (x) { return x.p0 != null; });
    var iyiles = gkSec(deg_, function (x) { return x.p0 - x.p1 >= 0.15 && x.r0 - x.r1 >= (bolge ? 2 : 5); }, function (a, b) { return (b.p0 - b.p1) - (a.p0 - a.p1); }, 4);
    var geril = gkSec(deg_, function (x) { return x.p1 - x.p0 >= 0.15 && x.r1 - x.r0 >= (bolge ? 2 : 5); }, function (a, b) { return (b.p1 - b.p0) - (a.p1 - a.p0); }, 4);
    // tema karnesi: yeterli göstergesi olan temalarda ortalama yüzdelik konum
    var tk = {}; list.forEach(function (x) { if (!x.o.tema) return; var t = tk[x.o.tema.slug] || (tk[x.o.tema.slug] = { ad: x.o.tema.ad, s: 0, k: 0 }); t.s += x.p1; t.k++; });
    var tl = Object.keys(tk).map(function (k) { var t = tk[k]; return { ad: t.ad, p: t.s / t.k, k: t.k }; }).filter(function (t) { return t.k >= 3; }).sort(function (a, b) { return a.p - b.p; });
    var dilim = function (p) { return p <= 0.25 ? 'üst çeyrek' : p <= 0.5 ? 'üst yarı' : p <= 0.75 ? 'alt yarı' : 'alt çeyrek'; };
    var h = '<p class="vka-ana"><b>' + esc(il.ad) + '</b>' + (temaO ? ' · ' + esc(temaO.ad) : '') + ': yönü belli ' + list.length + ' göstergede ' + esc(kapsam) + ' sıralamaya göre <b>' + kacUst + '</b> göstergede ilk çeyrekte, <b>' + kacAlt + '</b> göstergede son çeyrekte.</p>';
    if (!temaO && tl.length >= 2 && !trOnly) {
      var iy = tl.slice(0, 2), ky = tl.slice(-2).reverse().filter(function (t) { return iy.indexOf(t) < 0; });
      h += '<p>Tema bazında görece en iyi: ' + iy.map(function (t) { return esc(t.ad) + ' (' + dilim(t.p) + ')'; }).join(', ') + (ky.length ? '. Görece en zayıf: ' + ky.map(function (t) { return esc(t.ad) + ' (' + dilim(t.p) + ')'; }).join(', ') : '') + '.</p>';
    }
    if (!trOnly && poz) h += '<p class="vka-alt">Güçlü yönler</p>' + (guclu.length ? '<ul class="vka-gz vka-gz--iyi">' + guclu.map(function (x) { return gkSatir(x); }).join('') + '</ul>' : '<p>İlk çeyreğe giren gösterge yok.</p>');
    if (!trOnly && neg) h += '<p class="vka-alt">Zayıf yönler</p>' + (zayif.length ? '<ul class="vka-gz vka-gz--kotu">' + zayif.map(function (x) { return gkSatir(x); }).join('') + '</ul>' : '<p>Son çeyreğe düşen gösterge yok.</p>');
    if (poz && iyiles.length) h += '<p class="vka-alt">Son yıllarda en çok iyileşen</p><ul class="vka-gz vka-gz--iyi">' + iyiles.map(function (x) { return gkSatir(x, true); }).join('') + '</ul>';
    if (neg && geril.length) h += '<p class="vka-alt">Son yıllarda en çok gerileyen</p><ul class="vka-gz vka-gz--kotu">' + geril.map(function (x) { return gkSatir(x, true); }).join('') + '</ul>';
    if (trOnly && !iyiles.length && !geril.length) h += '<p>Son 4–10 yılda sırası belirgin biçimde değişen gösterge yok.</p>';
    var kisiVar = list.some(function (x) { return x.kisi; });
    h += '<p class="vka-kaynak">Yalnızca iyi ya da kötü yönü tanımlı göstergeler değerlendirildi (ör. bebek ölüm hızının düşük, okullaşmanın yüksek olması iyi); nüfus, üretim miktarı gibi yönü olmayan göstergeler dahil değil. Sıra: ' + esc(kapsam.replace(' içinde', '')) + ', son geçerli yıl.' + (kisiVar ? ' Sayı ve tutar göstergeleri, büyük illerin öne çıkmaması için nüfusa oranlandı.' : '') + ' Aynı göstergenin alt kırılımlarından yalnızca biri, her temadan en fazla iki gösterge listelendi.</p>';
    h += '<p class="vka-link"><a href="#/siralama/' + il.slug + (bolge ? '?k=bolge' : '') + '">Tüm sıralama geçmişi</a><a href="' + ilLink(i) + '">' + esc(il.ad) + ' profili</a>' + (bolge ? '' : '<button type="button" data-ornek="' + esc(il.ad + ' bölgesinde güçlü ve zayıf yönleri') + '">Bölge içinde karşılaştır</button>') + '</p>';
    return h;
  }
  function temaBul(kel) {
    var t = (ST().temalar || []), bul = null;
    kel.forEach(function (w) { if (bul || w.length < 4) return; t.forEach(function (x) { if (bul) return; var a = n(x.ad).split(' ')[0]; if (w.indexOf(kok(a)) === 0 || a.indexOf(kok(w)) === 0) bul = x; }); });
    return bul;
  }
  function cevapGosterge(o) {
    return cevapListe(o, o.g.yon === 'dusuk_iyi' ? 'alt' : 'ust', 5);
  }

  /* ---------- Soru çözümleme ---------- */
  function coz(soru, zorG) {
    var d = ds(); if (!d || !d.gostergeler.length) return { html: '<p>Veriler henüz yükleniyor; birkaç saniye sonra tekrar deneyin.</p>' };
    var q = n(soru), kel = q.split(' ').filter(Boolean);
    var yb = yerleriBul(kel), yerler = yb.yerler, iller = yerler.filter(function (y) { return y.t === 'il'; }).map(function (y) { return y.i; });
    var kalan = kel.filter(function (w, i) { return !yb.kullanilan[i]; });
    var adet = (/\b(ilk|son|en (?:yuksek|dusuk|cok|az|fazla|buyuk|kucuk)) (\d{1,2})\b/.exec(q) || /\b(\d{1,2}) il\b/.exec(q) || [])[2] || (/\b(\d{1,2}) il\b/.exec(q) || [])[1];
    adet = Math.min(Math.max(+adet || 5, 3), 15);
    var yilm = /\b(19[5-9]\d|20[0-4]\d)\b/.exec(q), yil = yilm ? +yilm[1] : null;
    var gkSoru = !zorG && (GK_POZ.test(q) || GK_NEG.test(q) || GK_GEN.test(q) || GK_TR.test(q)) && !UST.test(q) && !ALT.test(q);
    if (gkSoru) {
      var gkKalan = kalan.filter(function (w) { return !GK_SIL.test(w); });
      var temaO = temaBul(gkKalan), gkAday = temaO ? [] : gostergeBul(gkKalan);
      if (temaO || !gkAday.length) {
        var et0 = [{ t: 'İstek', v: 'Güçlü ve zayıf yönler' }];
        yerler.forEach(function (y) { et0.push({ t: y.t === 'il' ? 'İl' : 'İlçe', v: y.ad }); });
        if (temaO) et0.push({ t: 'Tema', v: temaO.ad });
        if (iller.length) return { html: cevapGucluZayif(iller[0], q, temaO), etiket: et0 };
        if (yerler.length) { var yc = yerler[0]; return { html: '<p><b>' + esc(yc.ad) + '</b> (' + esc(yc.il.ad) + ') için ilçeler arasındaki sıra ve yıllara göre değişimi sıralama sayfasında görebilirsiniz. Asistan güçlü ve zayıf yön özetini il düzeyinde hazırlıyor.</p><p class="vka-link"><a href="#/siralama/' + yc.il.slug + '/' + yc.x.slug + '">' + esc(yc.ad) + ' sıralamaları</a><button type="button" data-ornek="' + esc(yc.il.ad + ' güçlü ve zayıf yönleri') + '">' + esc(yc.il.ad) + ' için özet</button></p>', etiket: et0 }; }
        return { html: '<p>Hangi il için? Örneğin: “Konya güçlü ve zayıf yönleri”, “Van hangi alanlarda gelişti”, “Ankara eğitimde zayıf yönleri”.</p>', etiket: et0 };
      }
      kalan = gkKalan;
    }
    var adaylar = zorG ? gostergeDizin().filter(function (o) { return o.g.kod === zorG; }) : gostergeBul(kalan), o = adaylar[0];
    var etiket = [];
    yerler.forEach(function (y) { etiket.push({ t: y.t === 'il' ? 'İl' : 'İlçe', v: y.ad }); });
    if (o) etiket.push({ t: 'Gösterge', v: o.ad });
    if (o && yil && o.ys.indexOf(yil) < 0) { etiket.push({ t: 'Yıl', v: yil + ' (veri yok)' }); yil = null; } else if (yil) etiket.push({ t: 'Yıl', v: String(yil) });
    var tur, html;
    if (o && iller.length >= 2) { tur = 'Karşılaştırma'; html = cevapKars(o, iller.slice(0, 6)); }
    else if (o && TREND.test(q)) { tur = 'Değişim'; html = cevapTrend(o, iller.length ? iller[0] : null); }
    else if (o && iller.length === 1 && !UST.test(q) && !ALT.test(q)) { tur = SIRA.test(q) ? 'Sıralama' : 'Değer'; html = cevapDeger(o, yil, iller[0]); }
    else if (o && (UST.test(q) || ALT.test(q))) { var alt = ALT.test(q) && !UST.test(q); tur = alt ? 'En düşük' : 'En yüksek'; html = cevapListe(o, alt ? 'alt' : 'ust', adet, yil); }
    else if (o) { tur = 'Genel'; html = cevapListe(o, o.g.yon === 'dusuk_iyi' ? 'alt' : 'ust', adet, yil); }
    else if (iller.length) { tur = 'İl'; html = cevapIl(iller[0]); }
    else if (yerler.length) { tur = 'İlçe'; html = cevapIlce(yerler[0]); }
    else { tur = null; html = '<p>Bu soruda bir il, ilçe ya da gösterge tanıyamadım. Şöyle sorabilirsiniz: “En yüksek işsizlik oranı hangi illerde?”, “Konya nüfusu”, “Ankara ile İzmir’i hekim sayısında karşılaştır”.</p>'; }
    if (tur) etiket.unshift({ t: 'İstek', v: tur });
    return { html: html + (o && !zorG ? digerleri(adaylar, o) : ''), etiket: etiket };
  }

  /* ---------- Arayüz ---------- */
  var kok_el, akis, giris, acik = false;
  function ornekler() {
    var d = ds(), gd = d ? gostergeDizin() : [], bul = function (w) { var x = gostergeBul([w])[0]; return x ? x.ad.toLocaleLowerCase('tr') : null; };
    var l = [], nf = bul('nufus'), is = bul('issizlik'), hk = bul('hekim'), gl = bul('gelir');
    if (is) l.push('En yüksek ' + is + ' hangi illerde?'); else if (gd[0]) l.push('En yüksek ' + gd[0].ad.toLocaleLowerCase('tr') + ' hangi illerde?');
    if (nf) l.push('Konya ' + nf + ' nasıl değişti?');
    if (hk) l.push('Ankara ile İzmir ' + hk + ' karşılaştır');
    if (gl) l.push('Van ' + gl + ' kaçıncı sırada?');
    l.push('Erzurum güçlü ve zayıf yönleri');
    return l.slice(0, 5);
  }
  function kur() {
    if (kok_el) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'vka-ac'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-controls', 'vka');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.8 7L4 20.5l1.5-4.6A8 8 0 1 1 21 12z"/><path d="M9 10h.01M12 10h.01M15 10h.01"/></svg><span>Veriye sor</span>';
    document.body.appendChild(b);
    kok_el = document.createElement('section'); kok_el.className = 'vka'; kok_el.id = 'vka'; kok_el.setAttribute('role', 'dialog'); kok_el.setAttribute('aria-label', 'Veri asistanı'); kok_el.hidden = true;
    kok_el.innerHTML = '<header class="vka__bas"><div><b>Veriye sor</b><small>Cevaplar yalnızca bu sitedeki resmî verilerden üretilir; yapay zekâ kullanılmaz.</small></div><button type="button" class="vka__x" aria-label="Kapat">×</button></header>' +
      '<div class="vka__akis" aria-live="polite"></div>' +
      '<form class="vka__form"><label class="sr" for="vka-q">Sorunuz</label><input id="vka-q" type="text" autocomplete="off" placeholder="Örn. En yüksek işsizlik hangi illerde?" maxlength="160"><button type="submit" aria-label="Sor"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>';
    document.body.appendChild(kok_el);
    akis = kok_el.querySelector('.vka__akis'); giris = kok_el.querySelector('#vka-q');
    b.addEventListener('click', function () { ac(!acik); });
    kok_el.querySelector('.vka__x').addEventListener('click', function () { ac(false); });
    kok_el.querySelector('.vka__form').addEventListener('submit', function (e) { e.preventDefault(); var s = giris.value.trim(); if (s) { sor(s); giris.value = ''; } });
    kok_el.addEventListener('click', function (e) {
      var c = e.target.closest('[data-ornek]'); if (c) { sor(c.dataset.ornek); return; }
      var g = e.target.closest('[data-g]'); if (g) { var son = kok_el.querySelectorAll('.vka-s'); var q = son.length ? son[son.length - 1].textContent : ''; sor(q, g.dataset.g); return; }
      var a = e.target.closest('a[href^="#/"]'); if (a && matchMedia('(max-width: 720px)').matches) ac(false);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && acik) ac(false); });
  }
  function hosgeldin() {
    akis.innerHTML = '<div class="vka-c"><p>Merhaba! İller, ilçeler ve göstergeler hakkında soru sorabilirsiniz. Soruyu il, gösterge ve istek türüne ayırıp cevabı sitedeki veriden hazırlıyorum.</p><div class="vka-ornekler">' +
      ornekler().map(function (x) { return '<button type="button" data-ornek="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div></div>';
  }
  function ac(v) {
    kur(); acik = v; kok_el.hidden = !v; document.querySelector('.vka-ac').setAttribute('aria-expanded', String(v));
    if (v) { if (!akis.children.length) hosgeldin(); setTimeout(function () { giris.focus(); }, 30); }
  }
  function sor(s, zorG) {
    var c = coz(s, zorG);
    var et = (c.etiket || []).length ? '<p class="vka-etiket">' + c.etiket.map(function (e) { return '<span><i>' + esc(e.t) + '</i>' + esc(e.v) + '</span>'; }).join('') + '</p>' : '';
    if (!zorG) akis.insertAdjacentHTML('beforeend', '<p class="vka-s">' + esc(s) + '</p>');
    akis.insertAdjacentHTML('beforeend', '<div class="vka-c">' + et + c.html + '</div>');
    var son = akis.lastElementChild; son.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    try { if (window.VKI && VKI.olay) VKI.olay('search', 'Asistan: ' + ((c.etiket || [])[0] || {}).v); } catch (e) { /* */ }
  }
  function bekle() { if (ST() && ds()) kur(); else setTimeout(bekle, 400); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bekle); else bekle();
  window.VKA = { coz: coz, ac: ac };
})();
