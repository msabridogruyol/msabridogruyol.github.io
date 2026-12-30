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
  var KISI = /\b(nufusa (oran\w*|gore|bol\w*)|nufus(a)? oranl\w*|nufusa oranl\w*|kisi bas\w*|nufus bas\w*|(\d+ )?bin kisi\w*)\b/;
  var KISI_SIL = /^(nufusa|nufus|oran\w*|gore|bol\w*|kisi\w*|bas\w*|bin|\d+)$/;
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
  function gostergeBulKural(kel, dizin) {
    var ara = [];
    kel.forEach(function (w) { if (DOLGU_S[w] || w.length < 2 || /^\d+$/.test(w)) return; ara.push(w); if (ES[w]) ES[w].split(' ').forEach(function (x) { ara.push(x); }); else Object.keys(ES).forEach(function (k) { if (k.length >= 4 && w.indexOf(k) === 0) ES[k].split(' ').forEach(function (x) { ara.push(x); }); }); });
    if (!ara.length) return [];
    var sonuc = (dizin || gostergeDizin()).map(function (o) {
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
  function vals(o, y, kb) { return kb ? V.kbIl(ds(), o.g.kod, y, kb) : V.values(ds(), o.g.kod, y); }
  function trv(o, y, kb) { return kb ? V.kbTr(ds(), o.g, y, kb) : V.turkiye(ds(), o.g, y); }
  function degK(o, v, kb) { return v == null ? '—' : kb ? nfx(v) + ' (' + V.kbEk(kb) + ')' : deg(o, v); }
  function ysK(o, kb) { return kb ? o.ys.filter(function (y) { return !!vals(o, y, kb); }) : o.ys; }
  function kbAcik(q) {
    var m = /\b(\d+) ?bin kisi/.exec(q); if (m) return +m[1] * 1000;
    if (/\bbin kisi/.test(q)) return 1000;
    return 0;
  }
  function kbSec(o, q) {
    var k = q ? kbAcik(q) : 0; if (k) return k;
    var ys = ysK(o, 1), y = ys[ys.length - 1]; if (y == null) return 1000;
    var t = trv(o, y, 1); if (t && t.v != null) return V.kbOlcek(t.v);
    var a = (vals(o, y, 1) || []).filter(function (v) { return v != null; }).sort(function (p, r) { return p - r; });
    return V.kbOlcek(a.length ? a[a.length >> 1] : null);
  }
  function sonYil(o, i, kb) {
    var ys = ysK(o, kb);
    for (var k = ys.length - 1; k >= 0; k--) { var a = vals(o, ys[k], kb); if (!a) continue; if (i == null ? a.filter(function (v) { return v != null; }).length >= 40 : a[i] != null) return ys[k]; }
    return ys[ys.length - 1];
  }
  function deg(o, v) { if (v == null) return '—'; var b = String(o.g.birim || '').trim(); return b === '%' ? '%' + V.fmt(v, o.g) : V.fmt(v, o.g) + (b ? ' ' + b : ''); }
  function trAd(tr) { return tr.tur === 'toplam' ? 'Türkiye toplamı' : tr.tur === 'ortalama' ? '81 ilin ortalaması' : 'Türkiye değeri'; }
  function sirala(o, y, kb) { var a = vals(o, y, kb) || []; return V.ranks(a, o.g.yon === 'dusuk_iyi' ? 'dusuk_iyi' : 'yuksek'); }
  function yuzde(a, b) { return a != null && b != null && a > 0 ? (b - a) / a * 100 : null; }
  function pctTxt(p) { return '%' + new Intl.NumberFormat('tr-TR', { maximumFractionDigits: Math.abs(p) < 10 ? 1 : 0 }).format(Math.abs(p)); }
  function temaLink(o) { return o.tema ? '#/tema/' + o.tema.slug + '?g=' + encodeURIComponent(o.g.kod) : '#/'; }
  function ilLink(i) { return '#/il/' + V.iller[i].slug; }
  function ilceLink(y) { return '#/il/' + y.il.slug + '/' + y.x.slug; }
  function yorum(o) { return o.g.yon === 'yuksek_iyi' ? ' (yüksek olması iyi)' : o.g.yon === 'dusuk_iyi' ? ' (düşük olması iyi)' : ''; }
  function ustYon(o) { return o.g.yon === 'dusuk_iyi' ? 'en düşükten' : 'en yüksekten'; }
  function sira(o, i, y, kb) {
    var r = sirala(o, y, kb); if (r.r[i] == null) return '';
    return 'verisi olan ' + r.n + ' il içinde ' + ustYon(o) + ' başlayan sıralamada ' + r.r[i] + '. sırada';
  }
  // sıra değişimi: r0 → r1 (küçük sayı üst sıra)
  function siraDeg(r0, r1, o) {
    if (r0 == null || r1 == null) return '';
    if (r0 === r1) return 'sırası değişmedi';
    var yuk = r1 < r0, iy = o && o.g.yon && o.g.yon !== 'notr' ? (yuk ? ' (iyileşme)' : ' (gerileme)') : '';
    return Math.abs(r0 - r1) + ' basamak ' + (yuk ? 'yukarı çıktı' : 'aşağı düştü') + iy;
  }
  function oranCumle(ad, rh, ro) {
    if (rh == null || ro == null) return '';
    return rh === ro ? ad + ' ham sayıda da nüfusa oranlı değerde de ' + rh + '. sırada.' : ad + ' ham sayıda ' + rh + '. sıradayken nüfusa oranlayınca ' + ro + '. sıraya ' + (ro > rh ? 'düşüyor' : 'çıkıyor') + ' (' + Math.abs(ro - rh) + ' basamak).';
  }
  // ham sayı ile nüfusa oranlı değerin sıra farkı (yalnızca sayı ve tutar göstergeleri)
  function kbNot(o, i, y) {
    if (!V.kbUygun(o.g)) return '';
    var k = kbSec(o), a = vals(o, y, k); if (!a || a[i] == null) return '';
    var t = trv(o, y, k);
    return 'Nüfusa oranlandığında ' + degK(o, a[i], k) + (t && t.v != null ? ' (Türkiye ' + nfx(t.v) + ')' : '') + '. ' + oranCumle(V.iller[i].ad, sirala(o, y, 0).r[i], sirala(o, y, k).r[i]);
  }
  function kbBtn(q, o, ad) { return '<button type="button" class="vka-kb" data-q="' + esc(q) + '" data-g="' + esc(o.g.kod) + '">' + esc(ad || 'Nüfusa oranlı göster') + '</button>'; }
  function cubuklar(o, y, idxs, vurgu, kb) {
    var a = vals(o, y, kb) || [], mx = 0;
    idxs.forEach(function (i) { if (a[i] != null) mx = Math.max(mx, Math.abs(a[i])); });
    return '<ol class="vka-cubuk">' + idxs.map(function (i, k) {
      var w = mx ? Math.max(2, Math.abs(a[i]) / mx * 100) : 0;
      return '<li' + (vurgu === i ? ' class="on"' : '') + '><a href="' + ilLink(i) + '"><span class="vka-cubuk__ad">' + esc(V.iller[i].ad) + '</span><span class="vka-cubuk__bar"><i style="width:' + w.toFixed(1) + '%"></i></span><span class="vka-cubuk__d">' + esc(kb ? nfx(a[i]) : V.fmt(a[i], o.g)) + '</span></a></li>';
    }).join('') + '</ol>';
  }
  function cizgi(o, i, kb) {
    var pts = ysK(o, kb).map(function (y) { var a = vals(o, y, kb); return { y: y, v: a ? (i == null ? (trv(o, y, kb) || {}).v : a[i]) : null }; }).filter(function (p) { return p.v != null; });
    if (pts.length < 2) return { svg: '', pts: pts };
    var W = 300, H = 70, mn = Math.min.apply(null, pts.map(function (p) { return p.v; })), mx = Math.max.apply(null, pts.map(function (p) { return p.v; })), sp = mx - mn || 1;
    var xy = pts.map(function (p, k) { return [(k / (pts.length - 1)) * (W - 8) + 4, H - 6 - ((p.v - mn) / sp) * (H - 14)]; });
    var yol = xy.map(function (q, k) { return (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
    return { pts: pts, svg: '<svg class="vka-cizgi" viewBox="0 0 ' + W + ' ' + (H + 14) + '" aria-hidden="true"><path d="' + yol + ' L' + xy[xy.length - 1][0].toFixed(1) + ' ' + (H - 2) + ' L4 ' + (H - 2) + 'Z" class="vka-cizgi__a"/><path d="' + yol + '" class="vka-cizgi__l"/>' +
      xy.map(function (q, k) { return k === 0 || k === xy.length - 1 ? '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3.2"/>' : ''; }).join('') +
      '<text x="4" y="' + (H + 12) + '">' + pts[0].y + '</text><text x="' + (W - 4) + '" y="' + (H + 12) + '" text-anchor="end">' + pts[pts.length - 1].y + '</text></svg>' };
  }
  function kaynak(o, y, kb) { return '<p class="vka-kaynak">' + esc(o.ad) + (kb ? ' (nüfusa oranlı, ' + V.kbEk(kb) + ')' : '') + ' · ' + y + (o.g.kaynak ? ' · Kaynak: ' + esc(String(o.g.kaynak).replace(/<[^>]+>/g, '')) : '') + '</p>'; }
  function digerleri(list, ana) {
    var d = list.filter(function (x) { return x !== ana; }).slice(0, 3); if (!d.length) return '';
    return '<p class="vka-diger">Bunu mu demek istediniz: ' + d.map(function (x) { return '<button type="button" data-g="' + esc(x.g.kod) + '">' + esc(x.ad) + '</button>'; }).join('') + '</p>';
  }

  /* ---------- Cevap kalıpları ---------- */
  function cevapDeger(o, y_, i, kb) {
    var y = (y_ && ysK(o, kb).indexOf(y_) >= 0 && y_) || sonYil(o, i, kb), a = vals(o, y, kb) || [], v = a[i], tr = trv(o, y, kb), il = V.iller[i];
    if (v == null) return '<p>' + esc(il.ad) + ' için ' + esc(o.ad.toLocaleLowerCase('tr')) + ' verisi ' + y + ' yılında yok.</p>';
    var s_ = '<p class="vka-ana"><b>' + esc(il.ad) + '</b>: ' + esc(o.ad) + (kb ? ' (nüfusa oranlı)' : '') + ' ' + y + ' yılında <b>' + esc(degK(o, v, kb)) + '</b>.</p>';
    var ek = [];
    var srs = sira(o, i, y, kb); if (srs) ek.push(il.ad + ', ' + srs + '.');
    if (tr && tr.v != null) { var p = yuzde(tr.v, v); ek.push((kb ? 'Türkiye' : trAd(tr)) + ': ' + degK(o, tr.v, kb) + (tr.tur !== 'toplam' && !(o.g.toplanabilir && !kb) && p != null && Math.abs(p) >= 0.5 ? '. ' + il.ad + ' bu değerin ' + pctTxt(p) + ' ' + (p > 0 ? 'üstünde' : 'altında') : '') + '.'); }
    if (kb) ek.push(oranCumle(il.ad, sirala(o, y, 0).r[i], sirala(o, y, kb).r[i]));
    var kn = kb ? '' : kbNot(o, i, y);
    var r0 = null, y0 = null, ys = ysK(o, kb);
    for (var k = 0; k < ys.length; k++) { if (ys[k] < y - 10 || ys[k] > y - 3) continue; var rr = sirala(o, ys[k], kb).r[i]; if (rr != null) { r0 = rr; y0 = ys[k]; break; } }
    var r1 = sirala(o, y, kb).r[i];
    var gecmis = r0 != null && r1 != null ? 'Sıra geçmişi: ' + y0 + ' yılında ' + r0 + '. iken ' + y + ' yılında ' + r1 + '.; ' + siraDeg(r0, r1, o) + '.' : '';
    return s_ + (ek.length ? '<p>' + esc(ek.join(' ')) + esc(yorum(o) ? ' Bu göstergede' + yorum(o).replace(/[()]/g, '') + '.' : '') + '</p>' : '') +
      (gecmis ? '<p>' + esc(gecmis) + '</p>' : '') + (kn ? '<p class="vka-kbn">' + esc(kn) + '</p>' : '') +
      kaynak(o, y, kb) + '<p class="vka-link"><a href="' + ilLink(i) + '">' + esc(il.ad) + ' profiline git</a><a href="' + temaLink(o) + '">Haritada gör</a><a href="#/siralama/' + il.slug + '?g=' + encodeURIComponent(o.g.kod) + '">Sıra geçmişi</a>' + (kn ? kbBtn(il.ad + ' ' + o.ad + ' nüfusa oranla', o) : '') + '</p>';
  }
  function cevapListe(o, yon, adet, y_, kb) {
    var y = (y_ && ysK(o, kb).indexOf(y_) >= 0 && y_) || sonYil(o, null, kb), a = vals(o, y, kb) || [], idx = [];
    a.forEach(function (v, i) { if (v != null) idx.push(i); });
    idx.sort(function (p, q) { return yon === 'ust' ? a[q] - a[p] : a[p] - a[q]; });
    var l = idx.slice(0, adet), tr = trv(o, y, kb);
    var hamFark = '';
    if (kb) { var rh = sirala(o, y, 0); hamFark = l.slice(0, 3).map(function (i) { return V.iller[i].ad + ' ' + rh.r[i] + '.'; }).join(', '); }
    var oneri = !kb && V.kbUygun(o.g);
    return '<p class="vka-ana">' + esc(o.ad) + (kb ? ' (nüfusa oranlı, ' + V.kbEk(kb) + ')' : '') + ', ' + y + ': ' + (yon === 'ust' ? 'en yüksek' : 'en düşük') + ' ' + l.length + ' il' + (l.length ? ' — ilk sırada <b>' + esc(V.iller[l[0]].ad) + '</b> (' + esc(kb ? nfx(a[l[0]]) : deg(o, a[l[0]])) + ')' : '') + '.</p>' +
      cubuklar(o, y, l, null, kb) + (tr && tr.v != null ? '<p>' + (kb ? 'Türkiye' : trAd(tr)) + ': ' + esc(degK(o, tr.v, kb)) + '.' + esc(yorum(o) ? ' Bu göstergede' + yorum(o).replace(/[()]/g, '') + '.' : '') + '</p>' : '') +
      (hamFark ? '<p class="vka-kbn">Ham sayıdaki sıraları: ' + esc(hamFark) + '</p>' : '') +
      (oneri ? '<p class="vka-kbn">Bu bir sayı göstergesi; büyük nüfuslu iller doğal olarak üstte. Nüfusa oranlı sıralama farklı olabilir.</p>' : '') +
      kaynak(o, y, kb) + '<p class="vka-link"><a href="' + temaLink(o) + '">Bütün illeri haritada gör</a>' + (oneri ? kbBtn((yon === 'ust' ? 'en yüksek ' : 'en düşük ') + o.ad + ' nüfusa oranla', o, 'Nüfusa oranlı sırala') : '') + '</p>';
  }
  function kbTrendNot(o, i, p) {
    if (!V.kbUygun(o.g)) return '';
    var k = kbSec(o), cc = cizgi(o, i, k); if (cc.pts.length < 2) return '';
    var b = cc.pts[0], s = cc.pts[cc.pts.length - 1], kp = yuzde(b.v, s.v), q0 = i == null ? null : sirala(o, b.y, k).r[i], q1 = i == null ? null : sirala(o, s.y, k).r[i];
    return 'Nüfusa oranlı (' + V.kbEk(k) + '): ' + b.y + ': ' + nfx(b.v) + ', ' + s.y + ': ' + nfx(s.v) + (kp != null ? '; ' + (Math.abs(kp) < 0.5 ? 'neredeyse değişmedi' : pctTxt(kp) + ' ' + (kp > 0 ? 'arttı' : 'azaldı')) : '') +
      (q0 != null && q1 != null ? '. Bu ölçüyle sıra ' + q0 + '. iken ' + q1 + '.; ' + siraDeg(q0, q1, o) : '') + '.' +
      (p != null && kp != null && Math.abs(p) >= 0.5 && Math.abs(kp) >= 0.5 && (p > 0) !== (kp > 0) ? ' Ham sayı ' + (p > 0 ? 'artarken' : 'azalırken') + ' nüfusa oranlı değer ' + (kp > 0 ? 'arttı' : 'azaldı') + ': değişimin önemli kısmı nüfus değişiminden geliyor.' : '');
  }
  function cevapTrend(o, i, kb) {
    var c = cizgi(o, i, kb), ad = i == null ? 'Türkiye' : V.iller[i].ad;
    if (c.pts.length < 2) return '<p>' + esc(ad) + ' için ' + esc(o.ad.toLocaleLowerCase('tr')) + ' göstergesinde birden fazla yılın verisi yok.</p>' + (i != null ? cevapDeger(o, null, i, kb) : '');
    var b = c.pts[0], s = c.pts[c.pts.length - 1], p = yuzde(b.v, s.v);
    var soz = p == null ? '' : Math.abs(p) < 0.5 ? 'neredeyse değişmedi' : pctTxt(p) + ' ' + (p > 0 ? 'arttı' : 'azaldı');
    var ek = '';
    if (i != null) {
      var rb = sirala(o, b.y, kb), rs = sirala(o, s.y, kb), r0 = rb.r[i], r1 = rs.r[i];
      if (r0 != null && r1 != null) ek += '<p>Sıralamada (' + ustYon(o) + '): ' + b.y + ' yılında ' + rb.n + ' il içinde ' + r0 + '. iken ' + s.y + ' yılında ' + r1 + '.; ' + esc(siraDeg(r0, r1, o)) + '.</p>';
    }
    var kn = kb ? '' : kbTrendNot(o, i, p);
    if (kn) ek += '<p class="vka-kbn">' + esc(kn) + '</p>';
    return '<p class="vka-ana"><b>' + esc(ad) + '</b>: ' + esc(o.ad) + (kb ? ' (nüfusa oranlı, ' + V.kbEk(kb) + ')' : '') + ' — ' + b.y + ': ' + esc(degK(o, b.v, kb)) + ', ' + s.y + ': ' + esc(degK(o, s.v, kb)) + (soz ? '. Bu dönemde ' + soz : '') + '.</p>' + c.svg + ek +
      kaynak(o, b.y + '–' + s.y, kb) +
      '<p class="vka-link">' + (i != null ? '<a href="' + ilLink(i) + '">' + esc(ad) + ' profiline git</a><a href="#/siralama/' + V.iller[i].slug + '?g=' + encodeURIComponent(o.g.kod) + '">Sıra geçmişi</a>' : '') + '<a href="' + temaLink(o) + '">Haritada gör</a></p>';
  }
  function cevapKars(o, ids, kb) {
    var ys = ysK(o, kb), y = ys[ys.length - 1];
    for (var k = ys.length - 1; k >= 0; k--) { var aa = vals(o, ys[k], kb); if (aa && ids.every(function (i) { return aa[i] != null; })) { y = ys[k]; break; } }
    var a = vals(o, y, kb) || [], rk = sirala(o, y, kb), s = ids.slice().sort(function (p, q) { return (a[q] == null ? -Infinity : a[q]) - (a[p] == null ? -Infinity : a[p]); });
    var bas = '';
    if (ids.length === 2 && a[s[0]] != null && a[s[1]] != null) { var p = yuzde(a[s[1]], a[s[0]]); bas = (p != null && Math.abs(p) >= 0.5 ? 'Fark: ' + esc(V.iller[s[0]].ad) + ' ' + pctTxt(p) + ' daha yüksek.' : 'İki ilin değeri neredeyse aynı.'); }
    var kn = '';
    if (!kb && V.kbUygun(o.g)) {
      var kk = kbSec(o), ka = vals(o, y, kk), kr = sirala(o, y, kk);
      if (ka) { var ks = ids.slice().sort(function (p, q) { return (ka[q] == null ? -Infinity : ka[q]) - (ka[p] == null ? -Infinity : ka[p]); }); kn = 'Nüfusa oranlandığında (' + V.kbEk(kk) + '): ' + ks.map(function (i) { return V.iller[i].ad + ' ' + nfx(ka[i]) + ' (' + kr.r[i] + '.)'; }).join(' · ') + '.' + (ks[0] !== s[0] ? ' Sıralama tersine dönüyor: nüfusa göre ' + V.iller[ks[0]].ad + ' önde.' : ''); }
    }
    return '<p class="vka-ana">' + esc(o.ad) + (kb ? ' (nüfusa oranlı, ' + V.kbEk(kb) + ')' : '') + ', ' + y + ': ' + s.map(function (i) { return '<b>' + esc(V.iller[i].ad) + '</b> ' + esc(degK(o, a[i], kb)) + (rk.r[i] ? ' (' + rk.r[i] + '.)' : ''); }).join(' · ') + '.</p>' + (bas ? '<p>' + bas + esc(yorum(o) ? ' Bu göstergede' + yorum(o).replace(/[()]/g, '') + '.' : '') + '</p>' : '') +
      cubuklar(o, y, s, null, kb) + (kn ? '<p class="vka-kbn">' + esc(kn) + '</p>' : '') + kaynak(o, y, kb) + '<p class="vka-link">' + ids.map(function (i) { return '<a href="' + ilLink(i) + '">' + esc(V.iller[i].ad) + '</a>'; }).join('') + '</p>';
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
      if (x.kisi) { var hm = V.values(d, g.kod, y1); if (hm) x.rHam = V.ranks(u.map(function (k) { return hm[k]; }), g.yon).r[j]; }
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
      : x.r1 + '/' + x.n1 + (x.kisi && x.rHam ? ' (ham sayıda ' + x.rHam + '.)' : '') + ' · ' + deger + (x.tr != null ? ' · Türkiye ' + deg(o, x.tr) : '') + ' · ' + x.y1;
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

  /* ---------- İlçe düzeyi ---------- */
  var GDI = null, GDI_DS = null;
  function ilceDizin() {
    var d = ds(); if (GDI && GDI_DS === d) return GDI; GDI_DS = d;
    GDI = (d.ilce_gostergeler || []).map(function (g) {
      var ad = V.adSade ? V.adSade(g.ad) : g.ad;
      return { g: g, ad: ad, tk: n(ad + ' ' + (g.alttema || '')).split(' ').filter(function (w) { return w.length > 1 && !DOLGU_S[w]; }), kat: n(g.kategori || ''), ys: [], ilce: true };
    });
    return GDI;
  }
  function ilceGostergeBul(kel, det) {
    var anl = kel.filter(function (w) { return !DOLGU_S[w] && !GENEL[w] && w.length > 1 && !/^\d+$/.test(w); });
    var var_ = function (o) { return !det || V.ilceYears(det, o.g.kod).length > 0; };
    if (anl.length && anl.every(function (w) { return /^(nufus|insan|kalabalik|yasayan)/.test(w); })) {
      var nk = V.nufusKod(ds(), 'ilce'), o = ilceDizin().filter(function (x) { return x.g.kod === nk; })[0];
      if (o) return [Object.assign({}, o, { ad: 'Nüfus' })];
    }
    return gostergeBulKural(anl, ilceDizin().filter(var_));
  }
  function iAd(x) { return window.VKI && VKI.ilceAdi ? VKI.ilceAdi(x) : x.ad; }
  function iIlO(x) { return V.byKod[x.plaka]; }
  function iY(det, o, kb) { var ys = V.ilceYears(det, o.g.kod); return kb ? ys.filter(function (y) { return !!V.kbIlce(det, o.g.kod, y, kb); }) : ys; }
  function iV(det, o, y, kb) { return kb ? V.kbIlce(det, o.g.kod, y, kb) : V.ilceVals(det, o.g.kod, y); }
  function iR(det, o, y, kb) { return V.ilceRanks(iV(det, o, y, kb) || {}, o.g.yon === 'dusuk_iyi' ? 'dusuk_iyi' : 'yuksek'); }
  function iIl(det, o, y, kb) {
    if (!kb) return V.ilceIlDegeri(det, o.g, y);
    var m = V.ilceValsHam(det, o.g.kod, y), p = V.kbIlceNufus(det, y); if (!m || !p) return null;
    var s_ = 0, ps = 0; Object.keys(m).forEach(function (k) { if (m[k] != null && p[k] > 0) { s_ += m[k]; ps += p[k]; } });
    return ps ? { v: s_ / ps * kb, tur: 'oran' } : null;
  }
  function iKbSec(det, o, q) {
    var k = q ? kbAcik(q) : 0; if (k) return k;
    var ys = iY(det, o, 1), y = ys[ys.length - 1], t = y != null ? iIl(det, o, y, 1) : null;
    return V.kbOlcek(t ? t.v : null);
  }
  function iSon(det, o, x, kb) { var ys = iY(det, o, kb); for (var k = ys.length - 1; k >= 0; k--) { var m = iV(det, o, ys[k], kb); if (m && m[x.kod] != null) return ys[k]; } return null; }
  function iSira(x, o) { var il = iIlO(x); return '#/siralama/' + il.slug + '/' + x.slug + (o ? '?g=' + encodeURIComponent(o.g.kod) : ''); }
  function iSayfa(x) { return '#/il/' + iIlO(x).slug + '/' + x.slug; }
  function iCubuk(det, o, y, xs, vurgu, kb) {
    var m = iV(det, o, y, kb) || {}, mx = 0;
    xs.forEach(function (x) { if (m[x.kod] != null) mx = Math.max(mx, Math.abs(m[x.kod])); });
    return '<ol class="vka-cubuk">' + xs.map(function (x) {
      var w = mx ? Math.max(2, Math.abs(m[x.kod]) / mx * 100) : 0;
      return '<li' + (vurgu === x.kod ? ' class="on"' : '') + '><a href="' + iSayfa(x) + '"><span class="vka-cubuk__ad">' + esc(iAd(x)) + '</span><span class="vka-cubuk__bar"><i style="width:' + w.toFixed(1) + '%"></i></span><span class="vka-cubuk__d">' + esc(kb ? nfx(m[x.kod]) : V.fmt(m[x.kod], o.g)) + '</span></a></li>';
    }).join('') + '</ol>';
  }
  function cizgiPts(pts) {
    if (pts.length < 2) return '';
    var W = 300, H = 70, mn = Math.min.apply(null, pts.map(function (p) { return p.v; })), mx = Math.max.apply(null, pts.map(function (p) { return p.v; })), sp = mx - mn || 1;
    var xy = pts.map(function (p, k) { return [(k / (pts.length - 1)) * (W - 8) + 4, H - 6 - ((p.v - mn) / sp) * (H - 14)]; });
    var yol = xy.map(function (q, k) { return (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
    return '<svg class="vka-cizgi" viewBox="0 0 ' + W + ' ' + (H + 14) + '" aria-hidden="true"><path d="' + yol + ' L' + xy[xy.length - 1][0].toFixed(1) + ' ' + (H - 2) + ' L4 ' + (H - 2) + 'Z" class="vka-cizgi__a"/><path d="' + yol + '" class="vka-cizgi__l"/>' +
      '<circle cx="' + xy[0][0].toFixed(1) + '" cy="' + xy[0][1].toFixed(1) + '" r="3.2"/><circle cx="' + xy[xy.length - 1][0].toFixed(1) + '" cy="' + xy[xy.length - 1][1].toFixed(1) + '" r="3.2"/>' +
      '<text x="4" y="' + (H + 12) + '">' + pts[0].y + '</text><text x="' + (W - 4) + '" y="' + (H + 12) + '" text-anchor="end">' + pts[pts.length - 1].y + '</text></svg>';
  }
  function iKaynak(o, y, kb) { return kaynak(o, y, kb); }
  function iLinkler(x, o, ek) { return '<p class="vka-link"><a href="' + iSayfa(x) + '">' + esc(iAd(x)) + ' sayfası</a><a href="' + iSira(x, o) + '">Sıra geçmişi</a>' + (ek || '') + '</p>'; }

  function cevapIlceDeger(det, o, x, kb, yil) {
    var il = iIlO(x), y = yil && iY(det, o, kb).indexOf(yil) >= 0 ? yil : iSon(det, o, x, kb);
    if (y == null) return '<p>' + esc(iAd(x)) + ' için ' + esc(o.ad.toLocaleLowerCase('tr')) + ' verisi yok.</p>' + iLinkler(x, o);
    var m = iV(det, o, y, kb), v = m[x.kod], rk = iR(det, o, y, kb), r = rk.r[x.kod], ek = [];
    if (r) ek.push(iAd(x) + ', ' + il.ad + ' ilinin verisi olan ' + rk.n + ' ilçesi içinde ' + ustYon(o) + ' başlayan sıralamada ' + r + '. sırada.');
    var ilv = iIl(det, o, y, kb);
    if (ilv && ilv.v != null) {
      if (!kb && ilv.tur === 'toplam' && ilv.v > 0) ek.push(il.ad + ' toplamı ' + deg(o, ilv.v) + '; ' + iAd(x) + ' bunun %' + nfx(v / ilv.v * 100) + ' kadarını oluşturuyor.');
      else { var p = yuzde(ilv.v, v); ek.push((kb ? il.ad + ' geneli' : il.ad + ' ilçelerinin ortalaması') + ': ' + degK(o, ilv.v, kb) + (p != null && Math.abs(p) >= 0.5 ? '; ' + iAd(x) + ' bunun ' + pctTxt(p) + ' ' + (p > 0 ? 'üstünde' : 'altında') : '') + '.'); }
    }
    if (!kb) { var ts = V.ilceTrSira(det, o.g.kod, x.kod); if (ts) ek.push('Türkiye’deki ' + ts.n + ' ilçe içinde ' + ts.r + '. sırada (' + ts.y + ').'); }
    if (kb) ek.push(oranCumle(iAd(x), iR(det, o, y, 0).r[x.kod], r).replace(/\)\.$/, ', il içinde).'));
    var kn = '';
    if (!kb && V.kbUygun(o.g)) {
      var k = iKbSec(det, o), km = iV(det, o, y, k);
      if (km && km[x.kod] != null) { var kil = iIl(det, o, y, k); kn = 'Nüfusa oranlandığında ' + degK(o, km[x.kod], k) + (kil ? ' (' + il.ad + ' geneli ' + nfx(kil.v) + ')' : '') + '. ' + oranCumle(iAd(x), r, iR(det, o, y, k).r[x.kod]).replace(/\)\.$/, ', il içinde).'); }
    }
    var ys = iY(det, o, kb), r0 = null, y0 = null;
    for (var j = 0; j < ys.length; j++) { if (ys[j] < y - 10 || ys[j] > y - 3) continue; var rr = iR(det, o, ys[j], kb).r[x.kod]; if (rr != null) { r0 = rr; y0 = ys[j]; break; } }
    var gecmis = r0 != null && r ? 'İl içindeki sıra geçmişi: ' + y0 + ' yılında ' + r0 + '. iken ' + y + ' yılında ' + r + '.; ' + siraDeg(r0, r, o) + '.' : '';
    return '<p class="vka-ana"><b>' + esc(iAd(x)) + '</b> (' + esc(il.ad) + '): ' + esc(o.ad) + (kb ? ' (nüfusa oranlı)' : '') + ' ' + y + ' yılında <b>' + esc(degK(o, v, kb)) + '</b>.</p>' +
      (ek.length ? '<p>' + esc(ek.join(' ')) + esc(yorum(o) ? ' Bu göstergede' + yorum(o).replace(/[()]/g, '') + '.' : '') + '</p>' : '') +
      (gecmis ? '<p>' + esc(gecmis) + '</p>' : '') + (kn ? '<p class="vka-kbn">' + esc(kn) + '</p>' : '') +
      iKaynak(o, y, kb) + iLinkler(x, o, kn ? kbBtn(iAd(x) + ' ' + o.ad + ' nüfusa oranla', o) : '');
  }
  function cevapIlceTrend(det, o, x, kb) {
    var il = iIlO(x), pts = iY(det, o, kb).map(function (y) { var m = iV(det, o, y, kb); return { y: y, v: m ? m[x.kod] : null }; }).filter(function (p) { return p.v != null; });
    if (pts.length < 2) return '<p>' + esc(iAd(x)) + ' için ' + esc(o.ad.toLocaleLowerCase('tr')) + ' göstergesinde birden fazla yılın verisi yok.</p>' + cevapIlceDeger(det, o, x, kb);
    var b = pts[0], s = pts[pts.length - 1], p = yuzde(b.v, s.v);
    var soz = p == null ? '' : Math.abs(p) < 0.5 ? 'neredeyse değişmedi' : pctTxt(p) + ' ' + (p > 0 ? 'arttı' : 'azaldı');
    var ek = [];
    var r0 = iR(det, o, b.y, kb), r1 = iR(det, o, s.y, kb);
    if (r0.r[x.kod] && r1.r[x.kod]) ek.push('İl içindeki sırası (' + ustYon(o) + '): ' + b.y + ' yılında ' + r0.r[x.kod] + '. iken ' + s.y + ' yılında ' + r1.r[x.kod] + './' + r1.n + '; ' + siraDeg(r0.r[x.kod], r1.r[x.kod], o) + '.');
    var i0 = iIl(det, o, b.y, kb), i1 = iIl(det, o, s.y, kb), ip = i0 && i1 ? yuzde(i0.v, i1.v) : null;
    if (ip != null && p != null) ek.push('Aynı dönemde ' + il.ad + ' genelinde ' + (Math.abs(ip) < 0.5 ? 'neredeyse değişmedi' : pctTxt(ip) + ' ' + (ip > 0 ? 'arttı' : 'azaldı')) + '; ' + iAd(x) + ' ' + (p > ip + 1 ? 'il genelinden daha hızlı arttı' : p < ip - 1 ? 'il genelinin gerisinde kaldı' : 'il geneline yakın seyretti') + '.');
    var kn = '';
    if (!kb && V.kbUygun(o.g)) {
      var k = iKbSec(det, o), kp_ = iY(det, o, k).map(function (y) { var m = iV(det, o, y, k); return { y: y, v: m ? m[x.kod] : null }; }).filter(function (q) { return q.v != null; });
      if (kp_.length >= 2) {
        var kb0 = kp_[0], kb1 = kp_[kp_.length - 1], kp = yuzde(kb0.v, kb1.v), q0 = iR(det, o, kb0.y, k).r[x.kod], q1 = iR(det, o, kb1.y, k).r[x.kod];
        kn = 'Nüfusa oranlı (' + V.kbEk(k) + '): ' + kb0.y + ': ' + nfx(kb0.v) + ', ' + kb1.y + ': ' + nfx(kb1.v) + (kp != null ? '; ' + (Math.abs(kp) < 0.5 ? 'neredeyse değişmedi' : pctTxt(kp) + ' ' + (kp > 0 ? 'arttı' : 'azaldı')) : '') +
          (q0 && q1 ? '. Bu ölçüyle il içindeki sıra ' + q0 + '. iken ' + q1 + '.; ' + siraDeg(q0, q1, o) : '') + '.' +
          (p != null && kp != null && Math.abs(p) >= 0.5 && Math.abs(kp) >= 0.5 && (p > 0) !== (kp > 0) ? ' Ham sayı ' + (p > 0 ? 'artarken' : 'azalırken') + ' nüfusa oranlı değer ' + (kp > 0 ? 'arttı' : 'azaldı') + ': değişimin önemli kısmı nüfus değişiminden geliyor.' : '');
      }
    }
    return '<p class="vka-ana"><b>' + esc(iAd(x)) + '</b> (' + esc(il.ad) + '): ' + esc(o.ad) + (kb ? ' (nüfusa oranlı, ' + V.kbEk(kb) + ')' : '') + ' — ' + b.y + ': ' + esc(degK(o, b.v, kb)) + ', ' + s.y + ': ' + esc(degK(o, s.v, kb)) + (soz ? '. Bu dönemde ' + soz : '') + '.</p>' + cizgiPts(pts) +
      (ek.length ? '<p>' + esc(ek.join(' ')) + '</p>' : '') + (kn ? '<p class="vka-kbn">' + esc(kn) + '</p>' : '') + iKaynak(o, b.y + '–' + s.y, kb) + iLinkler(x, o);
  }
  function cevapIlceKars(DT, o, xs, kb) {
    // her ilçenin kendi ilindeki son ortak yıl
    var ortak = null;
    xs.forEach(function (x) { var ys = iY(DT[x.plaka], o, kb).filter(function (y) { var m = iV(DT[x.plaka], o, y, kb); return m && m[x.kod] != null; }); ortak = ortak ? ortak.filter(function (y) { return ys.indexOf(y) >= 0; }) : ys; });
    var y = ortak && ortak.length ? ortak[ortak.length - 1] : null;
    if (y == null) return '<p>Bu ilçeler için ' + esc(o.ad.toLocaleLowerCase('tr')) + ' göstergesinde ortak yıl bulunamadı.</p>';
    var row = function (k_) { return xs.map(function (x) { var det = DT[x.plaka], m = iV(det, o, y, k_) || {}; return { x: x, v: m[x.kod], r: iR(det, o, y, k_).r[x.kod], n: iR(det, o, y, k_).n }; }).sort(function (a, b) { return (b.v == null ? -Infinity : b.v) - (a.v == null ? -Infinity : a.v); }); };
    var R = row(kb), ayniIl = xs.every(function (x) { return x.plaka === xs[0].plaka; });
    var bas = '';
    if (R.length === 2 && R[0].v != null && R[1].v != null) { var p = yuzde(R[1].v, R[0].v); bas = p != null && Math.abs(p) >= 0.5 ? 'Fark: ' + iAd(R[0].x) + ' ' + pctTxt(p) + ' daha yüksek.' : 'İki ilçenin değeri neredeyse aynı.'; }
    var kn = '';
    if (!kb && V.kbUygun(o.g)) {
      var k = iKbSec(DT[xs[0].plaka], o), K = row(k);
      if (K.every(function (z) { return z.v != null; })) kn = 'Nüfusa oranlandığında (' + V.kbEk(k) + '): ' + K.map(function (z) { return iAd(z.x) + ' ' + nfx(z.v) + (z.r ? ' (il içinde ' + z.r + '.)' : ''); }).join(' · ') + '.' + (K[0].x !== R[0].x ? ' Sıralama tersine dönüyor: nüfusa göre ' + iAd(K[0].x) + ' önde.' : '');
    }
    var cub = ayniIl ? iCubuk(DT[xs[0].plaka], o, y, R.map(function (z) { return z.x; }), null, kb) : '';
    return '<p class="vka-ana">' + esc(o.ad) + (kb ? ' (nüfusa oranlı, ' + V.kbEk(kb) + ')' : '') + ', ' + y + ': ' + R.map(function (z) { return '<b>' + esc(iAd(z.x)) + '</b> ' + esc(degK(o, z.v, kb)) + (z.r ? ' (' + (ayniIl ? '' : esc(iIlO(z.x).ad) + ' içinde ') + z.r + './' + z.n + ')' : ''); }).join(' · ') + '.</p>' +
      (bas ? '<p>' + esc(bas) + esc(yorum(o) ? ' Bu göstergede' + yorum(o).replace(/[()]/g, '') + '.' : '') + '</p>' : '') + cub + (kn ? '<p class="vka-kbn">' + esc(kn) + '</p>' : '') + iKaynak(o, y, kb) +
      '<p class="vka-link">' + xs.map(function (x) { return '<a href="' + iSayfa(x) + '">' + esc(iAd(x)) + '</a>'; }).join('') + '</p>';
  }
  function cevapIlceListe(det, o, plaka, yon, adet, kb, yil, vurgu) {
    var il = V.byKod[plaka], ilc = V.ilceByPlaka[plaka] || [], ys = iY(det, o, kb), y = yil && ys.indexOf(yil) >= 0 ? yil : null;
    if (y == null) for (var k = ys.length - 1; k >= 0; k--) { var mm = iV(det, o, ys[k], kb) || {}; if (Object.keys(mm).length >= Math.max(2, ilc.length * 0.6)) { y = ys[k]; break; } }
    if (y == null) return '<p>' + esc(il.ad) + ' ilçeleri için ' + esc(o.ad.toLocaleLowerCase('tr')) + ' verisi yok.</p>';
    var m = iV(det, o, y, kb) || {}, l = ilc.filter(function (x) { return m[x.kod] != null; }).sort(function (a, b) { return yon === 'ust' ? m[b.kod] - m[a.kod] : m[a.kod] - m[b.kod]; });
    var top = l.slice(0, adet); if (vurgu && top.indexOf(vurgu) < 0 && l.indexOf(vurgu) >= 0) top.push(vurgu);
    var ilv = iIl(det, o, y, kb), oneri = !kb && V.kbUygun(o.g);
    var hamS = '';
    if (kb) { var rh = iR(det, o, y, 0); hamS = top.slice(0, 3).map(function (x) { return iAd(x) + ' ' + rh.r[x.kod] + '.'; }).join(', '); }
    return '<p class="vka-ana">' + esc(il.ad) + ' ilçeleri · ' + esc(o.ad) + (kb ? ' (nüfusa oranlı, ' + V.kbEk(kb) + ')' : '') + ', ' + y + ': ' + (yon === 'ust' ? 'en yüksek' : 'en düşük') + ' ' + Math.min(adet, l.length) + ' ilçe' + (l.length ? ' — ilk sırada <b>' + esc(iAd(l[0])) + '</b> (' + esc(degK(o, m[l[0].kod], kb)) + ')' : '') + '.</p>' +
      iCubuk(det, o, y, top, vurgu && vurgu.kod, kb) +
      (ilv && ilv.v != null ? '<p>' + esc(kb ? il.ad + ' geneli' : ilv.tur === 'toplam' ? il.ad + ' toplamı' : il.ad + ' ilçelerinin ortalaması') + ': ' + esc(degK(o, ilv.v, kb)) + '.</p>' : '') +
      (hamS ? '<p class="vka-kbn">Ham sayıdaki sıraları: ' + esc(hamS) + '</p>' : '') +
      (oneri ? '<p class="vka-kbn">Bu bir sayı göstergesi; kalabalık ilçeler doğal olarak üstte. Nüfusa oranlı sıralama farklı olabilir.</p>' : '') +
      iKaynak(o, y, kb) + '<p class="vka-link"><a href="#/siralama/' + il.slug + '/' + (l[0] ? l[0].slug : '') + '?g=' + encodeURIComponent(o.g.kod) + '">İlçe sıralamaları</a>' + (oneri ? kbBtn(il.ad + ' ilçelerinde ' + (yon === 'ust' ? 'en yüksek ' : 'en düşük ') + o.ad + ' nüfusa oranla', o, 'Nüfusa oranlı sırala') : '') + '</p>';
  }
  /* İlçe karnesi: yönü belli göstergelerde il içi / Türkiye konumu, ilin toplamındaki payı nüfus payından belirgin yüksek alanlar, nüfus değişimi */
  function cevapIlceGZ(det, x, q) {
    var il = iIlO(x), ilc = V.ilceByPlaka[x.plaka] || [], nI = ilc.length, nk = V.nufusKod(ds(), 'ilce');
    var poz = GK_POZ.test(q) || GK_TR.test(q), neg = GK_NEG.test(q) || GK_TR.test(q); if (!poz && !neg) poz = neg = true;
    var yonl = [], uzm = [];
    ilceDizin().forEach(function (o) {
      var g = o.g; if (g.kod === nk) return;
      var kb = V.kbUygun(g) ? 1000 : 0, ys = iY(det, o, kb), y1 = null, m1 = null;
      for (var k = ys.length - 1; k >= 0; k--) { var m = iV(det, o, ys[k], kb); if (!m || m[x.kod] == null) continue; if (Object.keys(m).filter(function (z) { return m[z] != null; }).length >= Math.max(3, Math.ceil(nI * 0.6))) { y1 = ys[k]; m1 = m; break; } }
      if (y1 == null || y1 < ys[ys.length - 1] - 3) return;
      if (g.yon === 'yuksek_iyi' || g.yon === 'dusuk_iyi') {
        var rk = V.ilceRanks(m1, g.yon), r = rk.r[x.kod], ts = !kb ? V.ilceTrSira(det, g.kod, x.kod) : null;
        var pos = ts ? (ts.r - 1) / Math.max(1, ts.n - 1) : rk.n >= 4 ? (r - 1) / (rk.n - 1) : null; if (pos == null) return;
        yonl.push({ o: o, y1: y1, v: m1[x.kod], r: r, n: rk.n, ts: ts, pos: pos, kb: kb });
      } else if (g.toplanabilir && g.kategori !== 'Nüfus' && !/nüfus/i.test(g.ad)) {
        var ham = V.ilceValsHam(det, g.kod, y1), pop = V.kbIlceNufus(det, y1); if (!ham || !pop || !ham[x.kod] || !pop[x.kod]) return;
        var top = 0, ptop = 0; Object.keys(ham).forEach(function (z) { if (ham[z] != null && pop[z] > 0) { top += ham[z]; ptop += pop[z]; } });
        if (!top || !ptop) return;
        var pay = ham[x.kod] / top, npay = pop[x.kod] / ptop, ts2 = V.ilceTrSira(det, g.kod, x.kod);
        if ((pay >= 0.1 && pay / npay >= 1.5) || (ts2 && ts2.r <= 20 && ts2.n >= 200)) uzm.push({ o: o, y1: y1, v: ham[x.kod], pay: pay, npay: npay, idx: pay / npay, ts: ts2 });
      }
    });
    var sat = function (z) {
      var ek = z.kb ? nfx(z.v) + ' (1.000 kişide)' : deg(z.o, z.v);
      return '<li><a href="' + iSira(x, z.o) + '"><b>' + esc(z.o.ad) + '</b><small>' + esc('il içinde ' + z.r + '/' + z.n + (z.ts ? ' · Türkiye ' + z.ts.r + '/' + z.ts.n : '') + ' · ' + ek + ' · ' + z.y1 + yorum(z.o)) + '</small></a></li>';
    };
    var tek = {}; yonl.forEach(function (z) { var k = gkIkiz(z.o.ad), e = tek[k]; if (!e || (e.kb && !z.kb)) tek[k] = z; }); yonl = yonl.filter(function (z) { return tek[gkIkiz(z.o.ad)] === z; });
    var iyi = yonl.filter(function (z) { return z.pos <= 1 / 3; }).sort(function (a, b) { return a.pos - b.pos; });
    var kot = yonl.filter(function (z) { return z.pos >= 2 / 3; }).sort(function (a, b) { return b.pos - a.pos; });
    var kat = {}; uzm.sort(function (a, b) { return (a.ts && a.ts.r <= 20 ? 0 : 1) - (b.ts && b.ts.r <= 20 ? 0 : 1) || b.idx * b.pay - a.idx * a.pay; });
    uzm = uzm.filter(function (z) { var k = z.o.g.kategori || '-'; kat[k] = (kat[k] || 0) + 1; return kat[k] <= 2; }).slice(0, 6);
    // nüfus değişimi
    var nufus = '';
    if (nk) {
      var nys = V.ilceYearsHam(det, nk), y1n = null;
      for (var a_ = nys.length - 1; a_ >= 0; a_--) { var mm = V.ilceValsHam(det, nk, nys[a_]); if (mm && mm[x.kod] != null) { y1n = nys[a_]; break; } }
      var y0n = nys.filter(function (y) { return y >= y1n - 10 && y < y1n; })[0];
      if (y1n != null && y0n != null) {
        var M0 = V.ilceValsHam(det, nk, y0n), M1 = V.ilceValsHam(det, nk, y1n), art = {};
        ilc.forEach(function (z) { if (M0[z.kod] > 0 && M1[z.kod] != null) art[z.kod] = (M1[z.kod] - M0[z.kod]) / M0[z.kod] * 100; });
        var ar = V.ilceRanks(art, 'yuksek'), p_ = art[x.kod];
        var t0 = 0, t1 = 0; ilc.forEach(function (z) { if (M0[z.kod] != null && M1[z.kod] != null) { t0 += M0[z.kod]; t1 += M1[z.kod]; } });
        if (p_ != null) nufus = 'Nüfus ' + y0n + ' yılında ' + nfx(M0[x.kod]) + ', ' + y1n + ' yılında ' + nfx(M1[x.kod]) + ': ' + pctTxt(p_) + ' ' + (p_ >= 0 ? 'artış' : 'azalış') + ' (' + il.ad + ' genelinde ' + (t0 ? (t1 >= t0 ? '%' + nfx((t1 - t0) / t0 * 100) + ' artış' : '%' + nfx((t0 - t1) / t0 * 100) + ' azalış') : '—') + '). Nüfus artış hızında ilin ' + ar.n + ' ilçesi içinde ' + ar.r[x.kod] + '. sırada.';
      }
    }
    var h = '<p class="vka-ana"><b>' + esc(iAd(x)) + '</b> (' + esc(il.ad) + ') için ilçe karnesi.</p>' + (nufus ? '<p>' + esc(nufus) + '</p>' : '');
    if (poz) h += '<p class="vka-alt">Güçlü yönler</p>' + (iyi.length ? '<ul class="vka-gz vka-gz--iyi">' + iyi.map(sat).join('') + '</ul>' : '<p>İyi ya da kötü yönü tanımlı göstergelerde üst üçte bire giren gösterge yok.</p>');
    if (neg) h += '<p class="vka-alt">Zayıf yönler</p>' + (kot.length ? '<ul class="vka-gz vka-gz--kotu">' + kot.map(sat).join('') + '</ul>' : '<p>İyi ya da kötü yönü tanımlı göstergelerde alt üçte bire düşen gösterge yok.</p>');
    if (uzm.length) h += '<p class="vka-alt">Öne çıktığı alanlar</p><ul class="vka-gz">' + uzm.map(function (z) {
      return '<li><a href="' + iSira(x, z.o) + '"><b>' + esc(z.o.ad) + '</b><small>' + esc('ilin toplamının %' + nfx(z.pay * 100) + ' kadarı (nüfus payı %' + nfx(z.npay * 100) + ')' + (z.ts ? ' · Türkiye ' + z.ts.r + '/' + z.ts.n : '') + ' · ' + deg(z.o, z.v) + ' · ' + z.y1) + '</small></a></li>';
    }).join('') + '</ul>';
    h += '<p class="vka-kaynak">İlçe düzeyinde iyi ya da kötü yönü tanımlı gösterge sayısı az (' + yonl.length + ' gösterge); bunlarda Türkiye sırası varsa o, yoksa il içi sıra kullanıldı. Sayı göstergeleri nüfusa oranlandı. “Öne çıktığı alanlar”: ilçenin il toplamındaki payının nüfus payının en az 1,5 katı olduğu ya da Türkiye’de ilk 20’ye girdiği göstergeler; iyi ya da kötü yorumu taşımaz.</p>';
    return h + iLinkler(x, null, '<button type="button" data-ornek="' + esc(il.ad + ' güçlü ve zayıf yönleri') + '">' + esc(il.ad) + ' için özet</button>');
  }
  function cozIlce(q, kalan, yerler, iller, zorG, yil, adet, gkSoru) {
    var xs = yerler.filter(function (y) { return y.t === 'ilce'; }).map(function (y) { return y.x; });
    var pl = xs.length ? xs.map(function (x) { return x.plaka; }) : [V.iller[iller[0]].kod];
    pl = pl.filter(function (p, k) { return pl.indexOf(p) === k; });
    var et = [{ t: 'Düzey', v: 'İlçe' }];
    xs.forEach(function (x) { et.push({ t: 'İlçe', v: iAd(x) }); }); if (!xs.length) et.push({ t: 'İl', v: V.iller[iller[0]].ad });
    return Promise.all(pl.map(function (p) { return VKI.loadDetay(p).then(function (d) { if (d && !d.plaka) d.plaka = p; return d; }, function () { return null; }); })).then(function (dl) {
      var DT = {}; pl.forEach(function (p, k) { DT[p] = dl[k]; });
      var eksik = pl.filter(function (p) { return !DT[p]; });
      if (eksik.length) return { html: '<p>' + esc(eksik.map(function (p) { return V.byKod[p].ad; }).join(', ')) + ' için ilçe verisi şu anda yüklenemedi. Biraz sonra tekrar deneyin.</p>' + (xs[0] ? iLinkler(xs[0], null) : ''), etiket: et };
      var det0 = DT[pl[0]], k2 = kalan.filter(function (w) { return !/^ilce\w*$/.test(w); });
      if (gkSoru) k2 = k2.filter(function (w) { return !GK_SIL.test(w); });
      var kisiQ = KISI.test(q); if (kisiQ) k2 = k2.filter(function (w) { return !KISI_SIL.test(w); });
      var ad = zorG ? ilceDizin().filter(function (o) { return o.g.kod === zorG; }) : ilceGostergeBul(k2, det0), o = ad[0];
      if (o) et.push({ t: 'Gösterge', v: o.ad });
      var kb = kisiQ && o && V.kbUygun(o.g) ? iKbSec(det0, o, q) : 0;
      if (kb) et.push({ t: 'Ölçü', v: 'Nüfusa oranlı' });
      var tur, html, ustAlt = UST.test(q) || ALT.test(q), alt = ALT.test(q) && !UST.test(q);
      if (o && xs.length >= 2) { tur = 'Karşılaştırma'; html = cevapIlceKars(DT, o, xs.slice(0, 6), kb); }
      else if (o && xs.length === 1 && TREND.test(q)) { tur = 'Değişim'; html = cevapIlceTrend(det0, o, xs[0], kb); }
      else if (o && xs.length === 1 && !ustAlt) { tur = SIRA.test(q) ? 'Sıralama' : 'Değer'; html = cevapIlceDeger(det0, o, xs[0], kb, yil); }
      else if (o) { tur = alt ? 'En düşük' : 'En yüksek'; html = cevapIlceListe(det0, o, xs.length ? xs[0].plaka : pl[0], alt ? 'alt' : (o.g.yon === 'dusuk_iyi' && !ustAlt ? 'alt' : 'ust'), adet, kb, yil, xs[0]); }
      else if (xs.length) { tur = 'Güçlü ve zayıf yönler'; html = cevapIlceGZ(det0, xs[0], q); }
      else {
        var nko = ilceGostergeBul(['nufus'], det0)[0];
        tur = 'İlçeler'; html = nko ? cevapIlceListe(det0, nko, pl[0], 'ust', Math.max(adet, 10), 0, yil) : '<p>Bir gösterge de yazın; örneğin “' + esc(V.iller[iller[0]].ad) + ' ilçelerinde en yüksek nüfus”.</p>';
      }
      et.unshift({ t: 'İstek', v: tur });
      var dg = o && !zorG ? ad.filter(function (z) { return z !== o; }).slice(0, 3) : [];
      return { html: html + (dg.length ? '<p class="vka-diger">Bunu mu demek istediniz: ' + dg.map(function (z) { return '<button type="button" data-g="' + esc(z.g.kod) + '">' + esc(z.ad) + '</button>'; }).join('') + '</p>' : ''), etiket: et };
    });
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
    var ilceYer = yerler.some(function (y) { return y.t === 'ilce'; });
    if (window.VKI && VKI.loadDetay && (ilceYer || (iller.length && /\bilce/.test(q)))) return { bekle: cozIlce(q, kalan, yerler, iller, zorG, yil, adet, gkSoru) };
    var kisiQ = KISI.test(q); if (kisiQ) kalan = kalan.filter(function (w) { return !KISI_SIL.test(w); });
    if (gkSoru) {
      var gkKalan = kalan.filter(function (w) { return !GK_SIL.test(w); });
      var temaO = temaBul(gkKalan), gkAday = temaO ? [] : gostergeBul(gkKalan);
      if (temaO || !gkAday.length) {
        var et0 = [{ t: 'İstek', v: 'Güçlü ve zayıf yönler' }];
        yerler.forEach(function (y) { et0.push({ t: y.t === 'il' ? 'İl' : 'İlçe', v: y.ad }); });
        if (temaO) et0.push({ t: 'Tema', v: temaO.ad });
        if (iller.length) return { html: cevapGucluZayif(iller[0], q, temaO), etiket: et0 };
        return { html: '<p>Hangi il için? Örneğin: “Konya güçlü ve zayıf yönleri”, “Van hangi alanlarda gelişti”, “Ankara eğitimde zayıf yönleri”.</p>', etiket: et0 };
      }
      kalan = gkKalan;
    }
    var adaylar = zorG ? gostergeDizin().filter(function (o) { return o.g.kod === zorG; }) : gostergeBul(kalan), o = adaylar[0];
    var etiket = [];
    yerler.forEach(function (y) { etiket.push({ t: y.t === 'il' ? 'İl' : 'İlçe', v: y.ad }); });
    if (o) etiket.push({ t: 'Gösterge', v: o.ad });
    var kb = kisiQ && o && V.kbUygun(o.g) ? kbSec(o, q) : 0;
    if (kb) etiket.push({ t: 'Ölçü', v: 'Nüfusa oranlı' });
    var zatenOran = kisiQ && o && !kb;
    if (o && yil && o.ys.indexOf(yil) < 0) { etiket.push({ t: 'Yıl', v: yil + ' (veri yok)' }); yil = null; } else if (yil) etiket.push({ t: 'Yıl', v: String(yil) });
    var tur, html;
    if (o && iller.length >= 2) { tur = 'Karşılaştırma'; html = cevapKars(o, iller.slice(0, 6), kb); }
    else if (o && TREND.test(q)) { tur = 'Değişim'; html = cevapTrend(o, iller.length ? iller[0] : null, kb); }
    else if (o && iller.length === 1 && !UST.test(q) && !ALT.test(q)) { tur = SIRA.test(q) ? 'Sıralama' : 'Değer'; html = cevapDeger(o, yil, iller[0], kb); }
    else if (o && (UST.test(q) || ALT.test(q))) { var alt = ALT.test(q) && !UST.test(q); tur = alt ? 'En düşük' : 'En yüksek'; html = cevapListe(o, alt ? 'alt' : 'ust', adet, yil, kb); }
    else if (o) { tur = 'Genel'; html = cevapListe(o, o.g.yon === 'dusuk_iyi' ? 'alt' : 'ust', adet, yil, kb); }
    else if (iller.length) { tur = 'İl'; html = cevapIl(iller[0]); }
    else if (yerler.length) { tur = 'İlçe'; html = cevapIlce(yerler[0]); }
    else { tur = null; html = '<p>Bu soruda bir il, ilçe ya da gösterge tanıyamadım. Şöyle sorabilirsiniz: “En yüksek işsizlik oranı hangi illerde?”, “Konya nüfusu”, “Ankara ile İzmir’i hekim sayısında karşılaştır”.</p>'; }
    if (tur) etiket.unshift({ t: 'İstek', v: tur });
    if (zatenOran) html = '<p class="vka-kbn">Bu gösterge zaten bir oran ya da kişi başı değer; ayrıca nüfusa oranlanmadı.</p>' + html;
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
    l.push('Bolvadin nüfusu nasıl değişti');
    return l.slice(0, 6);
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
      var g = e.target.closest('[data-g]'); if (g) { var son = kok_el.querySelectorAll('.vka-s'); var q = g.dataset.q || (son.length ? son[son.length - 1].textContent : ''); sor(q, g.dataset.g, !!g.dataset.q); return; }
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
  function etiketHtml(c) { return (c.etiket || []).length ? '<p class="vka-etiket">' + c.etiket.map(function (e) { return '<span><i>' + esc(e.t) + '</i>' + esc(e.v) + '</span>'; }).join('') + '</p>' : ''; }
  function sor(s, zorG, yeniSoru) {
    var c = coz(s, zorG);
    if (!zorG || yeniSoru) akis.insertAdjacentHTML('beforeend', '<p class="vka-s">' + esc(s) + '</p>');
    akis.insertAdjacentHTML('beforeend', '<div class="vka-c">' + (c.bekle ? '<p class="vka-bekle">İlçe verisi yükleniyor…</p>' : etiketHtml(c) + c.html) + '</div>');
    var kutu = akis.lastElementChild;
    var kaydir = function () { kutu.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    kaydir();
    var olay = function (r) { try { if (window.VKI && VKI.olay) VKI.olay('search', 'Asistan: ' + ((r.etiket || [])[0] || {}).v); } catch (e) { /* */ } };
    if (c.bekle) c.bekle.then(function (r) { kutu.innerHTML = etiketHtml(r) + r.html; kaydir(); olay(r); }, function () { kutu.innerHTML = '<p>İlçe verisi yüklenemedi. Biraz sonra tekrar deneyin.</p>'; });
    else olay(c);
  }
  function bekle() { if (ST() && ds()) kur(); else setTimeout(bekle, 400); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bekle); else bekle();
  window.VKA = { coz: coz, ac: ac, sor: function (s) { kur(); sor(s); } };
})();
