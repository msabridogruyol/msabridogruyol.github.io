/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — ortak veri yardımcıları (site ve yönetim paneli birlikte kullanır)

   Veri seti biçimi:
   {
     guncelleme: "2026-11-28",
     gostergeler: [{ kod, ad, birim, kategori, kaynak, aciklama, yon: "yuksek_iyi"|"dusuk_iyi"|"notr", ondalik, toplanabilir }],
     degerler: { <kod>: { <yıl>: [81 değer, plaka sırasıyla; boş = null] } },
     turkiye:  { <kod>: { <yıl>: değer } }          // isteğe bağlı; yoksa hesaplanır
   }
*/
(function (root) {
  'use strict';

  /* Sayı biçimleyiciler önbelleği: Intl.NumberFormat kurmak pahalı, her çağrıda yeniden kurulmasın */
  var NFC = {};
  function NF(o) { var k = (o.minimumFractionDigits == null ? '' : o.minimumFractionDigits) + '|' + o.maximumFractionDigits; return NFC[k] || (NFC[k] = new Intl.NumberFormat('tr-TR', o)); }
  var TRMAP = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'i̇': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
      .replace(/[çğıöşüâîû]/g, function (c) { return TRMAP[c] || c; })
      .replace(/̇/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // Sık karşılaşılan yazım farkları → plaka kodu
  var ALIAS = {
    'afyon': 3, 'k maras': 46, 'kmaras': 46, 'maras': 46, 'icel': 33, 'urfa': 63, 's urfa': 63, 'antep': 27,
    'hakkari': 30, 'igdir': 76, 'istanbul': 34, 'izmir': 35, 'adapazari': 54, 'izmit': 41, 'sanli urfa': 63,
    'kirikkale': 71, 'kirsehir': 40, 'kirklareli': 39, 'canakkale': 17, 'cankiri': 18, 'corum': 19
  };

  var STATS_ONB = new WeakMap();
  var D = {
    iller: [], byKod: {}, bySlug: {}, byNorm: {},

    init: function (map) {
      D.map = map; D.iller = map.iller;
      map.iller.forEach(function (il) { D.byKod[il.kod] = il; D.bySlug[il.slug] = il; D.byNorm[norm(il.ad)] = il; });
      return D;
    },

    norm: norm,

    /* İl eşleştirme: plaka, resmi ad ya da bilinen varyant. Bulunamazsa en yakın 3 öneri. */
    matchIl: function (plaka, ad) {
      var p = parseInt(plaka, 10);
      if (p >= 1 && p <= 81) return { il: D.byKod[p] };
      var n = norm(ad);
      if (!n) return { il: null };
      if (D.byNorm[n]) return { il: D.byNorm[n] };
      if (ALIAS[n]) return { il: D.byKod[ALIAS[n]] };
      var compact = n.replace(/ /g, '');
      for (var k in D.byNorm) if (k.replace(/ /g, '') === compact) return { il: D.byNorm[k] };
      if (/^(turkiye|tr|toplam|turkiye toplam|genel toplam)$/.test(n)) return { turkiye: true };
      var sug = D.iller.map(function (il) { return [lev(n, norm(il.ad)), il.ad]; })
        .sort(function (a, b) { return a[0] - b[0]; }).slice(0, 3).map(function (x) { return x[1]; });
      return { il: null, oneriler: sug };
    },

    /* "1.234,5", "1,234.5", "%12,3", "12 345", "-", ".." → sayı ya da null */
    parseNum: function (v) {
      if (v == null) return { v: null };
      if (typeof v === 'number') return isFinite(v) ? { v: v } : { v: null, err: true };
      var s = String(v).trim().replace(/[% \s]/g, '');
      if (s === '' || /^[-–—.]+$|^(yok|na|n\/a|bilinmiyor)$/i.test(s)) return { v: null };
      var neg = /^\(.*\)$/.test(s); s = s.replace(/[()]/g, '');
      var hasDot = s.indexOf('.') >= 0, hasCom = s.indexOf(',') >= 0;
      if (hasDot && hasCom) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
      else if (hasCom) s = /,\d{3}(,\d{3})*$/.test(s) && !/^0,/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
      else if (hasDot && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
      var n = Number(s);
      if (!isFinite(n)) return { v: null, err: true };
      return { v: neg ? -n : n };
    },

    years: function (ds, kod) {
      var y = Object.keys((ds.degerler || {})[kod] || {}).map(Number).filter(function (x) { return x > 0; });
      return y.sort(function (a, b) { return a - b; });
    },

    values: function (ds, kod, yil) {
      var a = ((ds.degerler || {})[kod] || {})[yil];
      return a && a.length === 81 ? a : null;
    },

    stats: function (arr) {
      if (!arr || !arr.length) return null;
      // aynı dizi için sonuç önbellekte (veri dizileri değişmez); dönen nesne paylaşıldığı için dondurulur
      var on = STATS_ONB.get(arr); if (on !== undefined) return on;
      var s = D._stats(arr); STATS_ONB.set(arr, s ? Object.freeze(s) : s); return s ? STATS_ONB.get(arr) : s;
    },
    _stats: function (arr) {
      // Float64Array sayısal sıralama: karşılaştırma işlevli sort'tan belirgin biçimde hızlı
      var v = new Float64Array(arr.length), m = 0;
      for (var i = 0; i < arr.length; i++) { var x = arr[i]; if (x != null && isFinite(x)) v[m++] = x; }
      if (!m) return null;
      v = v.subarray(0, m).sort();
      var n = m, sum = 0; for (i = 0; i < n; i++) sum += v[i]; var mean = sum / n;
      var q = function (p) { var i = (n - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return v[lo] + (v[hi] - v[lo]) * (i - lo); };
      var ss = 0; for (i = 0; i < n; i++) ss += (v[i] - mean) * (v[i] - mean);
      var sd = Math.sqrt(ss / (n > 1 ? n - 1 : 1));
      return { n: n, sum: sum, mean: mean, median: q(0.5), q1: q(0.25), q3: q(0.75), min: v[0], max: v[n - 1], sd: sd };
    },

    /* Türkiye değeri: veri setinde verilmişse o; toplanabilir göstergede il toplamı; değilse il ortalaması */
    turkiye: function (ds, g, yil) {
      var t = ((ds.turkiye || {})[g.kod] || {})[yil];
      if (t != null) return { v: t, tur: 'resmi' };
      var st = D.stats(D.values(ds, g.kod, yil));
      if (!st) return null;
      if (g.pay_dagilim) return null; // illerin Türkiye içindeki payları: Türkiye değeri yok (toplam %100)
      if (g.toplanabilir && (st.n === 81 || g.eksik_sifir)) return { v: st.sum, tur: 'toplam' }; // eksik_sifir: verisi olmayan il = üretim yok
      if (g.toplanabilir) return null; // bazı illeri eksik bir sayının ortalaması Türkiye değeri değildir
      return { v: st.mean, tur: 'ortalama' };
    },

    /* Sıralama: yön "dusuk_iyi" ise küçük değer 1. sıra; diğerlerinde büyük değer 1. sıra */
    ranks: function (arr, yon) {
      var idx = [];
      (arr || []).forEach(function (v, i) { if (v != null) idx.push(i); });
      idx.sort(function (a, b) { return yon === 'dusuk_iyi' ? arr[a] - arr[b] : arr[b] - arr[a]; });
      var r = new Array(81).fill(null);
      idx.forEach(function (i, k) { r[i] = (k > 0 && arr[idx[k - 1]] === arr[i]) ? r[idx[k - 1]] : k + 1; });
      return { r: r, n: idx.length };
    },

    pearson: function (x, y) {
      var px = [], py = [];
      for (var i = 0; i < 81; i++) if (x[i] != null && y[i] != null) { px.push(x[i]); py.push(y[i]); }
      var n = px.length; if (n < 3) return null;
      var mx = px.reduce(function (a, b) { return a + b; }) / n, my = py.reduce(function (a, b) { return a + b; }) / n;
      var sxy = 0, sxx = 0, syy = 0;
      for (i = 0; i < n; i++) { sxy += (px[i] - mx) * (py[i] - my); sxx += (px[i] - mx) * (px[i] - mx); syy += (py[i] - my) * (py[i] - my); }
      if (!sxx || !syy) return null;
      return { r: sxy / Math.sqrt(sxx * syy), n: n, b: sxy / sxx, a: my - (sxy / sxx) * mx };
    },

    /* Büyük sayıları okunur yazar: 1.111.111 → "1,11 milyon", 58.848 → "58,8 bin"; birim verilirse sona eklenir */
    okunur: function (v, birim, ondalik) {
      if (v == null || !isFinite(v)) return '—';
      var a = Math.abs(v), t;
      if (a >= 1e9) t = NF({ maximumFractionDigits: a >= 1e10 ? 1 : 2 }).format(v / 1e9) + ' milyar';
      else if (a >= 1e6) t = NF({ maximumFractionDigits: a >= 1e7 ? 1 : 2 }).format(v / 1e6) + ' milyon';
      else if (a >= 1e4) t = NF({ maximumFractionDigits: a >= 1e5 ? 0 : 1 }).format(v / 1e3) + ' bin';
      else t = NF({ maximumFractionDigits: ondalik != null ? ondalik : (a < 10 ? 2 : a < 1000 ? 1 : 0) }).format(v);
      return t + (birim ? ' ' + birim : '');
    },
    fmt: function (v, g, compact) {
      if (v == null || !isFinite(v)) return '—';
      var d = g && g.ondalik != null ? +g.ondalik : (Math.abs(v) < 10 ? 2 : Math.abs(v) < 1000 ? 1 : 0);
      if (compact && g && /^\s*(bin|milyon|milyar)\b/i.test(g.birim || '')) compact = false;   // birim zaten "bin ..." ise "bin bin" yazılmasın
      if (compact && Math.abs(v) >= 1e9) return NF({ maximumFractionDigits: Math.abs(v) >= 1e10 ? 1 : 2 }).format(v / 1e9) + ' milyar';
      if (compact && Math.abs(v) >= 1e6) return NF({ maximumFractionDigits: Math.abs(v) >= 1e7 ? 1 : 2 }).format(v / 1e6) + ' milyon';
      if (compact && Math.abs(v) >= 1e4) return NF({ maximumFractionDigits: 1 }).format(v / 1e3) + ' bin';
      return NF({ minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
    }
  };

  /* ------------------------------------------------------------------
     Türetilmiş göstergeler: "kutuphane / ogrenci * 1000" gibi formüller
     Yalnızca gösterge kodları, sayılar, + - * / ve parantez kabul edilir.
     ------------------------------------------------------------------ */
  D.compile = function (formul, kodlar) {
    var src = String(formul || ''), toks = [], m, re = /\s*([A-Za-z_][A-Za-z0-9_]*|\d+(?:[.,]\d+)?|[-+*\/()])/gy, pos = 0;
    re.lastIndex = 0;
    while (pos < src.length) {
      re.lastIndex = pos; m = re.exec(src);
      if (!m) { if (/^\s*$/.test(src.slice(pos))) break; throw new Error('Formülde tanınmayan karakter: "' + src.slice(pos).trim().slice(0, 10) + '"'); }
      toks.push(m[1]); pos = re.lastIndex;
    }
    var refs = [], i = 0;
    function peek() { return toks[i]; }
    function expr() { var n = term(); while (peek() === '+' || peek() === '-') { var op = toks[i++], r = term(); n = { op: op, a: n, b: r }; } return n; }
    function term() { var n = unary(); while (peek() === '*' || peek() === '/') { var op = toks[i++], r = unary(); n = { op: op, a: n, b: r }; } return n; }
    function unary() { if (peek() === '-') { i++; return { op: 'neg', a: unary() }; } return atom(); }
    function atom() {
      var t = toks[i++];
      if (t === '(') { var n = expr(); if (toks[i++] !== ')') throw new Error('Formülde kapanmayan parantez'); return n; }
      if (t == null) throw new Error('Formül eksik bitiyor');
      if (/^\d/.test(t)) return { num: Number(t.replace(',', '.')) };
      if (/^[A-Za-z_]/.test(t)) {
        if (kodlar && kodlar.indexOf(t) < 0) throw new Error('Formülde bilinmeyen gösterge kodu: ' + t);
        if (refs.indexOf(t) < 0) refs.push(t); return { ref: t };
      }
      throw new Error('Formülde beklenmeyen ifade: ' + t);
    }
    var tree = expr();
    if (i < toks.length) throw new Error('Formülde fazla ifade: ' + toks.slice(i).join(' '));
    function ev(n, get) {
      if ('num' in n) return n.num;
      if (n.ref) return get(n.ref);
      var a = ev(n.a, get); if (a == null) return null;
      if (n.op === 'neg') return -a;
      var b = ev(n.b, get); if (b == null) return null;
      if (n.op === '+') return a + b; if (n.op === '-') return a - b; if (n.op === '*') return a * b;
      return b === 0 ? null : a / b;
    }
    return { refs: refs, eval: function (get) { var v = ev(tree, get); return v == null || !isFinite(v) ? null : v; } };
  };

  /* Veri setini kullanıma hazırlar: türetilmiş göstergeleri hesaplar. Orijinal nesneyi değiştirmez. */
  /* Büyük veri setini Supabase'e parça parça yazmak için böler.
     Ana satır (id 1) gösterge tanımlarını ve diğer alanları taşır; değerler ve Türkiye değerleri
     gösterge gösterge parça satırlarına (id 2–49 ya da 50–97, sırayla) dağıtılır. */
  D.PARCA_SINIR = 400000;
  D.parcala = function (data, eskiler) {
    var eski = (eskiler || []).length && eskiler[0] < 50, bas = eski ? 50 : 2;
    var ana = {}, k;
    for (k in data) if (k !== 'degerler' && k !== 'turkiye' && k !== 'parcalar') ana[k] = data[k];
    var parcalar = [], cur = null, boy = 0;
    Object.keys(data.degerler || {}).forEach(function (kod) {
      var d = data.degerler[kod], t = data.turkiye && data.turkiye[kod];
      var n = JSON.stringify(d).length + (t ? JSON.stringify(t).length : 0);
      if (!cur || boy + n > D.PARCA_SINIR) { cur = { degerler: {}, turkiye: {} }; parcalar.push(cur); boy = 0; }
      cur.degerler[kod] = d; if (t) cur.turkiye[kod] = t; boy += n;
    });
    Object.keys(data.turkiye || {}).forEach(function (kod) {
      if (data.degerler && data.degerler[kod]) return;
      if (!cur) { cur = { degerler: {}, turkiye: {} }; parcalar.push(cur); }
      cur.turkiye[kod] = data.turkiye[kod];
    });
    if (parcalar.length > 47) throw new Error('Veri çok büyük (' + parcalar.length + ' parça).');
    ana.parcalar = parcalar.map(function (_, i) { return bas + i; });
    ana.degerler = {}; ana.turkiye = {};
    return { ana: ana, parcalar: parcalar.map(function (x, i) { return { id: bas + i, data: x }; }) };
  };
  /* Ana satıra parça satırlarını geri ekler. */
  D.birlestir = function (ana, rows) {
    if (!ana || !ana.parcalar) return ana;
    var out = {}, k;
    for (k in ana) if (k !== 'parcalar') out[k] = ana[k];
    out.degerler = {}; out.turkiye = {};
    for (k in ana.degerler || {}) out.degerler[k] = ana.degerler[k];
    for (k in ana.turkiye || {}) out.turkiye[k] = ana.turkiye[k];
    (rows || []).forEach(function (r) {
      var d = r.data || r;
      for (var a in d.degerler || {}) out.degerler[a] = d.degerler[a];
      for (var b in d.turkiye || {}) out.turkiye[b] = d.turkiye[b];
    });
    return out;
  };

  /* Veri denetiminde doğrulanan düzeltmeler (toplayıcıdaki VERI_DUZELT ile aynı): yeni toplama yayınlanana kadar yayındaki veriye de uygulanır */
  var DUZELT = [
    ['meb_meb_ogrenci_okul_oncesi', 2014, 8, 'Artvin 2014 değeri (17.257) önceki ve sonraki yılın 8 katı'],
    ['meb_meb_ogrenci_okul_oncesi', 2014, 40, 'Kırşehir 2014 değeri (69.983) önceki ve sonraki yılın 20 katı'],
    ['ogm_orman_koy_nufus', 2015, 17, 'Çanakkale 2015 değeri (15.479) komşu yılların onda biri: bir basamak eksik'],
    ['ogm_orman_koy_nufus', 2019, 34, 'İstanbul 2019 değeri (10.608) komşu yılların onda biri: bir basamak eksik'],
    ['trm_uretim_patates', 2015, 36, 'Kars 2015 değeri (152.010 ton) komşu yılların 80 katı']
  ];
  var BIRIM_KURAL = [
    [/nüfus yoğunluğu/, 'Kişi/km²'], [/hanehalkı büyüklüğü/, 'Kişi'], [/toplam doğurganlık hızı/, 'Çocuk'], [/intihar hızı/, 'Yüz binde'],
    [/doğurganlık hızı|ölüm hızı|evlenme hızı|boşanma hızı|nüfus artış hızı|göç hızı/, '‰'],
    [/bağımlılık oranı|beyin göçü oranı|evlilik oranı|payı/, '%'],
    [/endeks/, 'Endeks'], [/ortanca yaş|yaşı(\s|$|\b)|evlenme yaşı/, 'Yaş'], [/süre/, 'Yıl'],
    [/öğretmen başına|derslik başına/, 'Öğrenci'], [/kişi başına otomobil/, 'Otomobil'], [/kişi başına .*yatak/, 'Yatak'], [/kişi başına .*hekim/, 'Hekim'],
    [/araç başına (ölü|yaralı)/, 'Kişi'], [/kişi başına .*hasıla/, 'TL'], [/zincirlenmiş/, 'Bin TL (zincirlenmiş hacim)'], [/hasıla/, 'Bin TL'],
    [/hanehalkı sayısı|hanehalkı$/, 'Hanehalkı'], [/girişim sayı/, 'Girişim'], [/satış sayı/, 'Adet'], [/salon sayısı/, 'Salon'], [/film sayısı/, 'Film'],
    [/hastane sayısı/, 'Hastane'], [/yatak sayısı/, 'Yatak'], [/otomobil sayısı|taşıt/, 'Araç'], [/bina sayısı/, 'Bina'], [/daire sayısı/, 'Daire'],
    [/kaza sayısı/, 'Kaza'], [/yayın/, 'Yayın'],
    [/nüfus|evlen|evlilik sayısı|boşanma|doğum sayısı|ölüm|intihar|okuma yazma|ölü sayısı|yaralı sayısı|kişi/, 'Kişi']
  ];
  D.birimTahmin = function (ad) { var a = String(ad || '').toLocaleLowerCase('tr-TR'); for (var i = 0; i < BIRIM_KURAL.length; i++) if (BIRIM_KURAL[i][0].test(a)) return BIRIM_KURAL[i][1]; return ''; };
  D.denetle = function (ds) {
    DUZELT.forEach(function (d) {
      var a = (ds.degerler[d[0]] || {})[d[1]], g = (ds.gostergeler.filter(function (x) { return x.kod === d[0]; }))[0];
      if (!a || a[d[2] - 1] == null || !g) return;
      a[d[2] - 1] = null;
      if ((g.aciklama || '').indexOf(d[3]) < 0) g.aciklama = (g.aciklama || '') + ' Kaynakta hatalı görünen değer çıkarıldı: ' + d[3] + '.';
    });
    ds.gostergeler.forEach(function (g) {
      var dv = ds.degerler[g.kod]; if (!dv) return;
      // BDDK 2007: il dağılımı tutarsız (kalemler genel müdürlük iline yazılmış); il karşılaştırması 2008'den başlar
      if (/^bddk_/.test(g.kod) && dv['2007']) { delete dv['2007']; if (ds.turkiye[g.kod]) delete ds.turkiye[g.kod]['2007']; }
      // bütün illerin 0 olduğu yıllar yayımlanmamış sayılır
      Object.keys(dv).forEach(function (y) { var a = dv[y] || [], n = 0, z = 0; a.forEach(function (v) { if (v != null) { n++; if (v === 0) z++; } }); if (n >= 60 && n === z) delete dv[y]; });
      if (!(g.birim || '').trim()) { var b = D.birimTahmin(g.ad); if (b) g.birim = b; }
    });
    // her il ve yılda aynı değeri taşıyan (ör. her ilde %100) göstergeler bilgi taşımaz
    ds.gostergeler = ds.gostergeler.filter(function (g) {
      var dv = ds.degerler[g.kod] || {}, ilk = null, n = 0, ys = Object.keys(dv);
      for (var k = 0; k < ys.length; k++) {
        var a = dv[ys[k]] || [];
        for (var i = 0; i < a.length; i++) { var v = a[i]; if (v == null) continue; if (n && v !== ilk) return true; ilk = v; n++; }
      }
      return n < 60;
    });
    // güncelliğini yitirmiş seriler gösterilmez: son yılı bu yıldan 7 yıl önceden eski (2026'da 2018 ve öncesinde biten).
    // Değerler ds.degerler'de kalır: bunlara dayanan güncel formüller çalışmaya devam eder.
    var sinir = new Date().getFullYear() - D.ESKI_SERI_YAS;
    ds.eskiSeriler = [];
    ds.gostergeler = ds.gostergeler.filter(function (g) {
      var ys = Object.keys(ds.degerler[g.kod] || {}).map(Number).filter(function (y) { return y > 0; }), son = ys.length ? Math.max.apply(null, ys) : 0;
      if (son && son < sinir) { ds.eskiSeriler.push({ kod: g.kod, ad: g.ad, son: son }); return false; }
      return true;
    });
  };
  D.ESKI_SERI_YAS = 7;

  D.prepare = function (src, opt) {
    var ds = opt && opt.yerinde ? (src || {}) : JSON.parse(JSON.stringify(src || {}));
    ds.gostergeler = ds.gostergeler || []; ds.degerler = ds.degerler || {}; ds.turkiye = ds.turkiye || {}; ds.iliskiler = ds.iliskiler || [];
    // Kaynaktan HTML karakter kodlarıyla gelmiş adları çöz (ör. "Se&#231;ilmiş" → "Seçilmiş")
    var cozAd = function (g) { if (g && g.ad && g.ad.indexOf('&#') >= 0) g.ad = g.ad.replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }); };
    ds.gostergeler.forEach(cozAd); (ds.ilce_gostergeler || []).forEach(cozAd);
    // Kaynak adlarının okunur biçimi: kısaltmalar açılır, uzun tablo önekleri ve bozuk karakterler (i + birleşik nokta) temizlenir
    var adDuzelt = function (g) {
      if (!g || !g.ad) return;
      var a = g.ad.replace(/i̇/g, 'i').replace(/\s{2,}/g, ' ').trim();
      var m = /^(.*?)\s*\(Dosya\)\s*\((4[abc])\)(?:\s*\((Tarım hariç|Tarım Hariç|Tarım)\))?$/.exec(a);
      if (m) { a = m[1] + ' – dosya sayısı (' + m[2] + (m[3] ? ', ' + m[3].toLocaleLowerCase('tr') : '') + ')'; if (/^bin adet$|^adet$/i.test(g.birim || '')) g.birim = 'Dosya'; }
      a = a.replace(/\s*\(2925 S\.K\.\)\s*\((4[abc])\)/, ' (2925 sayılı Kanun, $1)')
        .replace(/^(İllere göre )?beşeri kalkınma endeksi, alt endeksleri ve değişim oranları – /i, 'Beşeri kalkınma endeksi – ').replace(/^Beşeri kalkınma endeksi – Beşeri kalkınma endeksi/, 'Beşeri kalkınma endeksi')
        .replace(/ – Yıllık değişim(\s*\(%\))?$/, ' – yıllık değişim')
        .replace(/\s*\[TR=100\]$/, ' (Türkiye = 100)')
        .replace(/^Bölgelerin Türkiye GSYH büyümesine katkısı \(zincirlenmiş hacim endeksine göre\)(\s*\(%\))?$/, 'Türkiye GSYH büyümesine katkı (zincirlenmiş hacim)');
      if (g.kod === 'oran_sinema_seyirci_kisi') a = 'Kişi başı sinemaya gidiş';
      g.ad = a;
    };
    ds.gostergeler.forEach(adDuzelt); (ds.ilce_gostergeler || []).forEach(adDuzelt);
    // Kaynak tanımında yanlış olduğu doğrulanan birimler (veri yeniden yayımlanana kadar burada düzeltilir; toplayıcıda da BIRIM_KESIN)
    var BIRIM_DUZELT = { tuik_nufus_t4_dogum_yeri_bilinm: '%', tuik_nufus_t4_farkli_bir_ilde_d: '%', tuik_nufus_t4_yurt_disinda_doga: '%', tuik_nufus_t4_ikamet_ettikleri: '%',
      tdb_uh_bh_gsyh_hacim_23: 'Bin TL (zincirlenmiş hacim)', tuik_resmi_ilan_kontenjan: 'Adet', tdb_uh_bh_katki: 'Puan' };
    ds.gostergeler.concat(ds.ilce_gostergeler || []).forEach(function (g) { if (BIRIM_DUZELT[g.kod]) g.birim = BIRIM_DUZELT[g.kod]; });
    // SGK iş yeri ve aylık/gelir dosyası tablolarında birim "Bin Adet" yazıyor, değerler ise gerçek adettir
    // (Türkiye'de 2,3 milyon iş yeri, 45 bin kamu iş yeri, 16 milyon aylık dosyası; 20 tablonun hepsi denetlendi). Toplayıcıda da düzeltildi.
    ds.gostergeler.forEach(function (g) { if (g.kaynak === 'SGK' && /^bin adet$/i.test((g.birim || '').trim())) g.birim = 'Adet'; });
    // Kapsamı değiştiği için ilk yılları karşılaştırılamayan seriler: bu yıldan önceki değerler gösterilmez
    var SERI_BASLA = { sgk_diger_4a: { y: 2013, not: '2009–2012 değerleri kapsam değişikliği nedeniyle tutarsız olduğundan gösterilmez.' } };
    ds.gostergeler.forEach(function (g) {
      var sb = SERI_BASLA[g.kod]; if (!sb) return;
      [ds.degerler[g.kod], ds.turkiye[g.kod]].forEach(function (o) { if (o) Object.keys(o).forEach(function (y) { if (+y < sb.y) delete o[y]; }); });
      g.aciklama = (g.aciklama ? g.aciklama + ' ' : '') + sb.not;
    });
    ds.gostergeler = ds.gostergeler.filter(function (g) { return g.kod !== 'tuik_evlenme_akraba_evlil'; });   // yanlış tablo sütunu (toplam evlenme); toplayıcıda kapatıldı
    // birim yazımı tek biçime getirilir (kaynaklar aynı birimi farklı yazıyor: "ton"/"Ton", "Bin Metreküp"/"Bin m³")
    var BIRIM_ESLE = { 'ton': 'Ton', 'dekar': 'Dekar', 'adet': 'Adet', 'bin TL': 'Bin TL', 'Bin Metreküp': 'Bin m³', 'metrekare': 'm²', 'L/Kişi-Gün': 'Litre/kişi/gün' };
    // belirsiz "Sayı" birimi göstergenin saydığı şeyle değiştirilir; endeks diye yazılmış yıllık değişimler yüzdedir
    var BIRIM_KOD = { tuik_atik_belediye_hizmet: 'Belediye', tuik_atik_belediye_atikyo_atik: 'Belediye', tuik_su_atiksu_belediye_a_sayis: 'Tesis', tuik_su_atiksu_belediye_i_sayis: 'Tesis',
      oran_sinema_seyirci_kisi: 'Kez', tuik_motorlu_kara_tasit_d: 'Taşıt', tuik_motorlu_kara_tasit_k: 'Taşıt', tuik_trafik_kaza_olu_yara: 'Kaza', sege_il_skor: 'Skor',
      tdb_beseri_kalkinma_endeks_e_2: '%', tdb_beseri_kalkinma_endeks_e_3: '%', tdb_beseri_kalkinma_endeks_e_4: '%', tdb_beseri_kalkinma_endeks_e_5: '%' };
    ds.gostergeler.concat(ds.ilce_gostergeler || []).forEach(function (g) {
      if (BIRIM_KOD[g.kod]) g.birim = BIRIM_KOD[g.kod];
      else if (BIRIM_ESLE[(g.birim || '').trim()]) g.birim = BIRIM_ESLE[g.birim.trim()];
    });
    var kodlar = ds.gostergeler.map(function (g) { return g.kod; });
    ds.byKod = {}; ds.gostergeler.forEach(function (g) { ds.byKod[g.kod] = g; });
    ds.hatalar = [];
    // Formüller başka türetilmiş göstergelere bağlı olabilir: bağımlılık sırasıyla hesapla
    var pending = ds.gostergeler.filter(function (g) { return g.formul; }), guard = 0;
    pending.forEach(function (g) { try { g._c = D.compile(g.formul, kodlar); g.turetilmis = true; g.toplanabilir = false; } catch (e) { ds.hatalar.push(g.kod + ': ' + e.message); g._bad = true; } });
    pending = pending.filter(function (g) { return !g._bad; });
    while (pending.length && guard++ < 20) {
      pending = pending.filter(function (g) {
        if (g._c.refs.some(function (r) { return ds.byKod[r].formul && !ds.degerler[r]; })) return true;
        var yrs = null;
        g._c.refs.forEach(function (r) { var y = D.years(ds, r); yrs = yrs ? yrs.filter(function (x) { return y.indexOf(x) >= 0; }) : y; });
        var out = {}, tout = {};
        (yrs || []).forEach(function (y) {
          var arr = [];
          for (var i = 0; i < 81; i++) arr.push(g._c.eval(function (r) { var a = D.values(ds, r, y); return a ? a[i] : null; }));
          out[y] = arr;
          var tv = g._c.eval(function (r) { var t = D.turkiye(ds, ds.byKod[r], y); return t ? t.v : null; });
          if (tv != null) tout[y] = tv;
        });
        ds.degerler[g.kod] = out; ds.turkiye[g.kod] = tout;
        return false;
      });
    }
    pending.forEach(function (g) { ds.hatalar.push(g.kod + ': döngüsel formül'); });
    if (opt && opt.kopyaGizle) {
      D.denetle(ds); D.kopyalariAyikla(ds); D.adlariSadelestir(ds);
      ds.gostergeler.forEach(function (g) { if (!(g.birim || '').trim()) { var b = D.birimTahmin(g.ad); if (b) g.birim = b; } });
    }
    return ds;
  };

  /* Görünen adları sadeleştirir (yalnızca sitede; kodlar ve kaynak adı değişmez):
     "İllere Göre" gibi tablo önekleri, "– İBBS-3 (81 İl)" bölge düzeyi etiketi, "X – X (‰)" tekrarları,
     parantez öncesi eksik boşluk ve TÜİK CİP'in Başlık Biçimi Yazımı. */
  var KORU = /^(Türkiye|TÜİK|İBBS|GSYH|SGK|MEB|YÖK|BDDK|AFAD|TOBB|İŞKUR|KOSGEB|Türk.*)$/;
  function cumleBicimi(seg) {
    var w = seg.split(' '), buyuk = w.filter(function (x) { return /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]/.test(x); }).length;
    if (w.length < 2 || buyuk < 2) return seg;
    return w.map(function (x, i) { if (i === 0 || KORU.test(x) || /[0-9]/.test(x) || x === x.toLocaleUpperCase('tr') || !/^[A-ZÇĞİÖŞÜ][a-zçğıöşü]/.test(x)) return x; return x.toLocaleLowerCase('tr'); }).join(' ');
  }
  D.adSade = function (ad) {
    var x = String(ad || '').replace(/\s+/g, ' ').trim();
    x = x.replace(/^(İllere|illere) [Gg]öre\s+/, '').replace(/^İl Düzeyinde\s+/, '');
    x = x.replace(/\s+[–-]\s+[İI]BBS-?3\s*\((81 İl|İller)\)/g, '').replace(/\s*[–-]?\s*[İI]BBS-?3\s*\((81 İl|İller)\)/g, '');
    var p = x.split(/\s+–\s+/);
    if (p.length >= 2 && norm(p[1]).indexOf(norm(p[0])) === 0) p.shift();
    x = p.map(cumleBicimi).join(' – ');
    x = x.replace(/([0-9A-Za-zÇĞİÖŞÜçğıöşü])\((?!\))/g, '$1 (');
    // BDDK tablo adı tekrarı ("Toplam mevduat (Mevduat)") ve CİP yazımı ("İlkokul /Öğretmen başına")
    x = x.replace(/\s+\((Mevduat|Krediler|Oranlar|Dosya|Şubeler \(Adet\) ve nüfusa göre dağılım|Altın kredileri ve altın mevduatı)\)$/, '')
      .replace(/\s+\/(\S)/g, function (m, c) { return ' ' + c.toLocaleLowerCase('tr'); });
    return x.charAt(0).toLocaleUpperCase('tr') + x.slice(1);
  };
  // TÜİK CİP'te birim alanına kırılım yazılmış göstergeler ("Konut satış sayıları" / "ilk satış"); toplayıcı artık doğru yazar
  var BIRIM_RE = /^(%|‰|\$|tl|bin tl|milyon tl|kwh|mwh|dekar|hektar|adet|kişi|yıl|gün|metrekare|m2|m²|m³|ton|km|.*\/.*)$/i;
  function cipDuzelt(g) {
    if (!/^cip_/.test(g.kod)) return;
    var ad = g.ad.replace(/\s*->\s*[A-Z]\.?$/, ''), b = String(g.birim || '').trim();
    // birim alanında gerçekten birim varsa (Salon, Öğrenci, Girişim…) korunur
    if (b && D.birimTahmin(ad) && D.birimTahmin(ad).toLocaleLowerCase('tr-TR') === b.toLocaleLowerCase('tr-TR')) { g.birim = D.birimTahmin(ad); g.ad = ad; return; }
    if (b && !BIRIM_RE.test(b)) { if (!/^y[ıi]ll[ıi]k$/i.test(b)) ad += ' – ' + cumleBicimi(b.charAt(0) + b.slice(1)); g.birim = ''; }
    g.ad = ad;
  }
  D.adlariSadelestir = function (ds) {
    var tum = ds.gostergeler.concat(ds.ilce_gostergeler || []);
    tum.forEach(function (g) {
      if (!g._adAlindi) cipDuzelt(g);
      g.ad = D.adSade(g.ad);
      // adın sonundaki birim ("… hızı (‰)") birim alanına taşınır
      var m = /\s*\((‰|%)\)$/.exec(g.ad);
      if (m && !g.pay_dagilim) { g.ad = g.ad.slice(0, m.index); if (!g.birim) g.birim = m[1]; }
    });
    // Aynı temada aynı adı taşıyan farklı seriler: kaynak adıyla ayırt edilir
    var say = {}; ds.gostergeler.forEach(function (g) { var k = g.kategori + '|' + norm(g.ad); (say[k] = say[k] || []).push(g); });
    Object.keys(say).forEach(function (k) {
      var l = say[k]; if (l.length < 2) return;
      // " – kaynak" eki seçicide bu serileri tek başlık altında kırılım gibi toplar
      var etiket = function (g) { var o = kaynakOnek(g.kod); return o === 'tuik' ? 'TÜİK Veri Portalı' : o === 'tdb' ? 'TÜİK veri tabanı' : o === 'cip' ? 'TÜİK CİP' : String(g.kaynak || o || 'diğer'); };
      var et = l.map(etiket);
      l.forEach(function (g, i) {
        var e = et[i];
        if (et.filter(function (x) { return x === e; }).length > 1) {
          var bs = l.map(function (x) { return x.birim || ''; }), ys = D.years(ds, g.kod);
          e = bs.filter(function (b) { return b === (g.birim || ''); }).length === 1 && g.birim ? g.birim : e + ', ' + (ys.length ? ys[0] + '–' + ys[ys.length - 1] : g.kod);
        }
        g.ad += ' – ' + e;
      });
    });
  };

  /* Aynı verinin farklı kaynaklardan (ya da aynı adla iki tablodan) gelen kopyaları listelerden çıkarılır.
     Kopya göstergeler byKod ve degerler içinde kalır: eski bağlantılar ve formüller çalışmaya devam eder.
     Korunan: en çok yılı olan; eşitlikte elle yüklenen, sonra TÜİK Veri Portalı, Dağıtım Sistemi, CİP. */
  var KAYNAK_ONCELIK = ['tuik', 'tdb', 'cip'];
  function kaynakOnek(kod) { var m = /^([a-z]+)_/.exec(kod); return m ? m[1] : ''; }
  D.kopyalariAyikla = function (ds) {
    ds.kopyalar = {};
    // yıllar, puan, ad kökü ve toplamlar bir kez hesaplanır (karşılaştırmalar gösterge sayısının karesiyle büyür)
    var YC = {}, yil = function (kod) { return YC[kod] || (YC[kod] = D.years(ds, kod)); };
    var formulde = {}; ds.gostergeler.forEach(function (g) { if (g._c) g._c.refs.forEach(function (r) { formulde[r] = 1; }); });
    var grup = {};
    ds.gostergeler.forEach(function (g) {
      if (g.formul) return;
      var ys = yil(g.kod); if (!ys.length) return;
      var a = ds.degerler[g.kod][ys[ys.length - 1]], n = 0;
      var k = ys[ys.length - 1] + '|' + a.map(function (v) { if (v != null) n++; return v == null ? '' : +(+v).toPrecision(6); }).join(',');
      if (n >= 60) (grup[k] = grup[k] || []).push(g);
    });
    var ayni = function (p, q) {
      var yp = yil(p.kod), ortak = yil(q.kod).filter(function (y) { return yp.indexOf(y) >= 0; });
      return ortak.every(function (y) { var a = ds.degerler[p.kod][y], b = ds.degerler[q.kod][y]; for (var i = 0; i < 81; i++) { if ((a[i] == null) !== (b[i] == null)) return false; if (a[i] != null && Math.abs(a[i] - b[i]) > 1e-6 * Math.max(1, Math.abs(a[i]))) return false; } return true; });
    };
    var PC = {}, puan = function (g) { return g.kod in PC ? PC[g.kod] : (PC[g.kod] = puan0(g)); };
    var puan0 = function (g) { var o = kaynakOnek(g.kod), i = KAYNAK_ONCELIK.indexOf(o); return (formulde[g.kod] ? 1e6 : 0) + (i < 0 && !/_/.test(g.kod) ? 5e5 : 0) + yil(g.kod).length * 10 + (i < 0 ? 0 : 3 - i) - (/\bgöre\b/i.test(g.ad) ? 2 : 0) - (/ – /.test(g.ad) ? 1 : 0); };
    Object.keys(grup).forEach(function (k) {
      var l = grup[k]; if (l.length < 2) return;
      l.sort(function (p, q) { return puan(q) - puan(p); });
      var tut = [];
      l.forEach(function (g) {
        // bütün ortak yıllarda il il aynı değerler: aynı veri (kırılım tablolarının toplam satırı ya da başka kaynaktaki kopyası)
        var es = tut.filter(function (t) { return ayni(t, g); })[0];
        if (es && !formulde[g.kod]) {
          ds.kopyalar[g.kod] = es.kod;
          // Kırılım tablosunun toplam satırı "… göre …" adıyla gelir; kopyanın adı daha yalınsa onu kullan
          var kirilim = /\bgöre\b/i;
          if (kirilim.test(es.ad) && !kirilim.test(g.ad) && !es._adAlindi) { es.ad = g.ad; es._adAlindi = true; }
        } else tut.push(g);
      });
      // Kalan gösterge hâlâ "… göre …" adlı bir kırılım tablosundan geliyorsa ve grupta yalın ad yoksa: "göre"den sonraki kısım
      tut.forEach(function (t) {
        if (t._adAlindi || !/\bgöre\b/i.test(t.ad) || !l.some(function (g) { return ds.kopyalar[g.kod] === t.kod; })) return;
        var son = t.ad.split(/\bgöre\b/i).pop().replace(/^[\s–-]+/, '').trim();
        if (son.length > 3 && !/ – /.test(son)) { t.ad = son.charAt(0).toLocaleUpperCase('tr-TR') + son.slice(1); t._adAlindi = true; }
      });
    });
    // Yakın kopyalar: iki kaynak aynı veriyi farklı yuvarlamayla yayımlar (ör. 3,25 ile 3,2512). Farklı kaynaktan gelen ya da adı aynı
    // olan göstergelerde ortak yılların her birinde iller ±%2 (ya da ±0,06) içinde ve en çok 2 ilde fark varsa kopya sayılır.
    var AK = {}, adKok = function (g) { return AK[g.kod] || (AK[g.kod] = adKok0(g)); };
    var adKok0 = function (g) { return norm(String(g.ad || '').split(' – ')[0].replace(/\s*\(.*?\)\s*/g, ' ')); };
    var kalan = ds.gostergeler.filter(function (g) { return !ds.kopyalar[g.kod] && !g.formul && yil(g.kod).length; });
    var yakin = function (p, q) {
      var yp = yil(p.kod), ortak = yil(q.kod).filter(function (y) { return yp.indexOf(y) >= 0; });
      if (!ortak.length) return false;
      return ortak.every(function (y) {
        var a = ds.degerler[p.kod][y], b = ds.degerler[q.kod][y], fark = 0, n = 0;
        for (var i = 0; i < 81; i++) {
          if (a[i] == null || b[i] == null) { if ((a[i] == null) !== (b[i] == null)) fark++; continue; }
          n++; if (Math.abs(a[i] - b[i]) > Math.max(0.02 * Math.max(Math.abs(a[i]), Math.abs(b[i])), 0.06)) fark++;
        }
        return n >= 60 && fark <= 2;
      });
    };
    var son = {}; kalan.forEach(function (g) { var ys = yil(g.kod); (son[ys[ys.length - 1]] = son[ys[ys.length - 1]] || []).push(g); });
    Object.keys(son).forEach(function (y) {
      var l = son[y].slice().sort(function (p, q) { return puan(q) - puan(p); });
      var TOP = l.map(function (g) { var t = 0, n = 0; ds.degerler[g.kod][y].forEach(function (v) { if (v != null) { t += Math.abs(v); n++; } }); return { t: t, n: n }; });
      var KO = l.map(function (g) { return kaynakOnek(g.kod); });
      for (var i = 0; i < l.length; i++) {
        if (ds.kopyalar[l[i].kod]) continue;
        var ort = TOP[i].t; if (TOP[i].n < 60) continue;
        for (var j = i + 1; j < l.length; j++) {
          var q = l[j]; if (ds.kopyalar[q.kod] || formulde[q.kod]) continue;
          var ob = TOP[j].t;
          if (!ort || Math.abs(ob / ort - 1) > 0.03) continue;   // önce ucuz eleme: il toplamları %3'ten fazla farklıysa kopya olamaz
          if (!(KO[i] !== KO[j] || adKok(l[i]) === adKok(q))) continue;
          if (yakin(l[i], q)) ds.kopyalar[q.kod] = l[i].kod;
        }
      }
    });
    var gizli = ds.kopyalar;
    ds.gostergeler = ds.gostergeler.filter(function (g) { return !gizli[g.kod]; });
    return ds.kopyalar;
  };

  /* ------------------------------------------------------------------
     Otomatik yorumlar
     ------------------------------------------------------------------ */
  // Cümle içi küçük harf: yalnızca ilk harf; kısaltmalar (GSYH, TÜFE) korunur
  function lc(s) {
    s = String(s || ''); var w = s.split(' ')[0];
    if (w.length > 1 && w === w.toLocaleUpperCase('tr-TR')) return s;
    if (/^(Türkiye|Antep|Avrupa|Akdeniz|Ege|Karadeniz|Marmara)\b/.test(s)) return s;   // özel adlar küçültülmez
    return s.charAt(0).toLocaleLowerCase('tr-TR') + s.slice(1);
  }
  // Sayıdan sonra bulunma eki: 2024'te, 2020'de, 2019'da
  function de(n) {
    n = Math.abs(Math.round(n));
    var ek = { 1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te', 6: 'da', 7: 'de', 8: 'de', 9: 'da' }, onl = { 1: 'da', 2: 'de', 3: 'da', 4: 'ta', 5: 'de', 6: 'ta', 7: 'te', 8: 'de', 9: 'da' };
    var e = n % 10 ? ek[n % 10] : (n % 100 ? onl[(n % 100) / 10] : 'de');
    return n + "'" + e;
  }
  D.lc = lc; D.de = de;
  function pct(a, b) { return a != null && b != null && a > 0 && b >= 0 ? (b - a) / a * 100 : null; }   // eksi ya da sıfır tabanda yüzde anlamsız
  // "%12 arttı", "%8 azaldı"; %1000 üstünde "yaklaşık 69 katına çıktı"
  function degSoz(p) { return Math.abs(p) < 0.05 ? 'değişmedi' : p >= 1000 ? 'yaklaşık ' + pf(p) + 'ına çıktı' : pf(p) + ' ' + (p > 0 ? 'arttı' : 'azaldı'); }
  function yonKelime(p) { return p > 0 ? 'arttı' : p < 0 ? 'azaldı' : 'değişmedi'; }
  function pf(p) { if (p >= 1000) { var k = 1 + p / 100; return NF({ maximumFractionDigits: k < 10 ? 1 : 0 }).format(k) + ' kat'; } return '%' + NF({ maximumFractionDigits: Math.abs(p) < 10 ? 1 : 0 }).format(Math.abs(p)); }
  function valAt(ds, kod, y, idx) {
    if (idx == null) { var t = D.turkiye(ds, ds.byKod[kod], y); return t ? t.v : null; }
    var a = D.values(ds, kod, y); return a ? a[idx] : null;
  }
  function span(ds, kodlar, idx) {
    var ys = null;
    kodlar.forEach(function (k) {
      var y = D.years(ds, k).filter(function (x) { return valAt(ds, k, x, idx) != null; });
      ys = ys ? ys.filter(function (x) { return y.indexOf(x) >= 0; }) : y;
    });
    return ys && ys.length >= 2 ? [ys[0], ys[ys.length - 1]] : null;
  }
  function iyiKotu(g, p) {
    if (!g.yon || g.yon === 'notr' || !p) return '';
    var iyi = (g.yon === 'yuksek_iyi') === (p > 0);
    return iyi ? 'olumlu' : 'olumsuz';
  }

  /* idx: il sırası (0-80) ya da Türkiye için null */
  // değer + birim ("456.986 TL", "145,8 kişi"); yüzde ve binde işareti D.fmt'te, endeks/skor/oran birimsiz yazılır
  function fmtB(v, g) {
    var t = D.fmt(v, g), b = (g.birim || '').trim();
    if (!b || /^(%|‰|endeks|skor|oran|değer|sıra|kademe)$/i.test(b) || t.indexOf(b) >= 0) return t;
    return t + ' ' + (/^.[A-ZÇĞİÖŞÜ]|^[A-Z]$|^M[wl]$/.test(b) ? b : b.charAt(0).toLocaleLowerCase('tr') + b.slice(1));
  }
  D.insights = function (ds, idx) {
    var out = [], yer = idx == null ? 'Türkiye genelinde' : D.iller[idx].ad + ' ilinde';

    // 1) Tanımlı ilişkiler
    (ds.iliskiler || []).forEach(function (rel) {
      var A = ds.byKod[rel.a], B = ds.byKod[rel.b]; if (!A || !B) return;
      var sp = span(ds, [A.kod, B.kod], idx); if (!sp) return;
      var a0 = valAt(ds, A.kod, sp[0], idx), a1 = valAt(ds, A.kod, sp[1], idx), b0 = valAt(ds, B.kod, sp[0], idx), b1 = valAt(ds, B.kod, sp[1], idx);
      var pa = pct(a0, a1), pb = pct(b0, b1); if (pa == null || pb == null) return;
      var ters = (pa > 1 && pb < -1) || (pa < -1 && pb > 1);
      var oran = (b1 / a1) / (b0 / a0) * 100 - 100;
      var metin = sp[0] + '–' + sp[1] + ' döneminde ' + yer + ' ' + lc(A.ad) + ' ' + pf(pa) + ' ' + yonKelime(pa) + ', ' +
        lc(B.ad) + ' ' + pf(pb) + ' ' + yonKelime(pb) + '.';
      if (isFinite(oran) && Math.abs(oran) >= 1) metin += ' ' + B.ad + ' / ' + lc(A.ad) + ' oranı ' + pf(oran) + ' ' + (oran > 0 ? 'yükseldi' : 'azaldı') + '.';
      if (rel.not) metin += ' ' + rel.not;
      out.push({ tur: ters ? 'ayrisma' : 'iliski', baslik: ters ? A.ad + ' ile ' + B.ad + ' ters yönde' : A.ad + ' ve ' + B.ad, metin: metin, onem: (ters ? 100 : 40) + Math.min(50, Math.abs(oran || 0)), kodlar: [A.kod, B.kod] });
    });

    // 2) En çok değişen göstergeler
    var moves = [];
    ds.gostergeler.forEach(function (g) {
      var sp = span(ds, [g.kod], idx); if (!sp) return;
      var p = pct(valAt(ds, g.kod, sp[0], idx), valAt(ds, g.kod, sp[1], idx)); if (p == null || !isFinite(p)) return;
      // seri kırılması olan dönemdeki "değişim" tanım/birim değişikliğinden gelebilir: öne çıkarılmaz
      // nominal TL serilerde uzun dönemli yüzde artış enflasyonu yansıtır; %1000 üstü bilgi taşımaz
      if (Math.abs(p) > 1000) return;
      // cari fiyatlı para serilerinin (TL, $) yüzde artışı çoğunlukla fiyat artışını yansıtır: "en çok değişen" olarak öne çıkarılmaz
      if (/(^|\s)(TL|\$)$|^(bin |milyon )?(TL|\$)/i.test(g.birim || '') && !/reel|sabit|zincirlenmiş/i.test(g.ad)) return;
      if (D.kirilmalar(ds, g.kod).some(function (k) { return k.y0 >= sp[0] && k.y1 <= sp[1]; })) return;
      moves.push({ g: g, p: p, sp: sp });
    });
    moves.sort(function (a, b) { return Math.abs(b.p) - Math.abs(a.p); });
    moves.slice(0, 3).forEach(function (m) {
      if (Math.abs(m.p) < 5) return;
      var ik = iyiKotu(m.g, m.p);
      out.push({ tur: 'degisim', baslik: m.g.ad + ' ' + pf(m.p) + ' ' + yonKelime(m.p), metin: yer + ' ' + lc(m.g.ad) + ' ' + m.sp[0] + '–' + m.sp[1] + ' arasında ' + pf(m.p) + ' ' + yonKelime(m.p) + '.', onem: 30 + Math.min(40, Math.abs(m.p) / 2), kodlar: [m.g.kod], iyi: ik });
    });

    // 3) İl için: sıralama ve Türkiye'den sapma
    if (idx != null) {
      ds.gostergeler.forEach(function (g) {
        var ys = D.years(ds, g.kod); if (!ys.length) return;
        var y1 = ys[ys.length - 1], arr = D.values(ds, g.kod, y1); if (!arr || arr[idx] == null) return;
        var rk = D.ranks(arr, g.yon), r1 = rk.r[idx];
        if (ys.length >= 2) {
          var y0 = ys[0], a0 = D.values(ds, g.kod, y0), r0 = D.ranks(a0, g.yon).r[idx];
          // çok ilin aynı değeri paylaştığı yıllarda (ör. %100) sıra anlamsızdır
          var es = function (a) { var v = a[idx]; return v == null ? 0 : a.filter(function (x) { return x === v; }).length; };
          // yıllık değişim göstergelerinin sırası yıldan yıla oynaktır: "sıralamada yükseliş" olarak öne çıkarılmaz
          if (r0 != null && Math.abs(r0 - r1) >= 10 && es(a0) < 4 && es(arr) < 4 && !D.kirilmalar(ds, g.kod).length && !/yıllık değişim/i.test(g.ad)) {
            out.push({ tur: 'sira', baslik: g.ad + ' sıralamasında ' + Math.abs(r0 - r1) + ' basamak ' + (r1 < r0 ? 'yükseliş' : 'düşüş'), metin: D.iller[idx].ad + ', ' + lc(g.ad) + ' bakımından ' + de(y0) + ' ' + r0 + '. sıradayken ' + de(y1) + ' ' + r1 + '. sıraya ' + (r1 < r0 ? 'yükseldi' : 'düştü') + '.', onem: 35 + Math.abs(r0 - r1) / 2, kodlar: [g.kod] });
          }
        }
        if (!g.toplanabilir && (r1 <= 5 || r1 > rk.n - 5)) {
          var t = D.turkiye(ds, g, y1), dif = t ? pct(t.v, arr[idx]) : null;
          out.push({ tur: 'uc', baslik: g.ad + ': ' + rk.n + ' il içinde ' + r1 + '.', metin: y1 + ' verisine göre ' + D.iller[idx].ad + ', ' + lc(g.ad) + ' bakımından ' + (r1 <= 5 ? 'en üst' : 'en alt') + ' beş il arasında' + (dif != null && isFinite(dif) ? '; değer Türkiye ' + (t.tur === 'ortalama' ? 'il ortalamasının' : 'değerinin') + ' ' + pf(dif) + ' ' + (dif > 0 ? 'üzerinde' : 'altında') : '') + '.', onem: 45, kodlar: [g.kod] });
        }
      });
    } else {
      // Türkiye: iller arası uçurum
      ds.gostergeler.forEach(function (g) {
        if (g.toplanabilir) return;
        var ys = D.years(ds, g.kod); if (!ys.length) return;
        var y = ys[ys.length - 1], arr = D.values(ds, g.kod, y), st = D.stats(arr); if (!st || st.min <= 0) return;
        // en düşük değer sıfıra çok yakınsa "kat" farkı anlamsızlaşır (0,00 ile 0,59 arasında 986 kat): öne çıkarılmaz
        var kat = st.max / st.min; if (kat < 3 || kat > 100) return;
        var iMax = arr.indexOf(st.max), iMin = arr.indexOf(st.min);
        out.push({ tur: 'fark', baslik: g.ad + ': iller arasında ' + NF({ maximumFractionDigits: 1 }).format(kat) + ' kat fark', metin: y + ' yılında en yüksek değer ' + D.iller[iMax].ad + ' (' + fmtB(st.max, g) + '), en düşük değer ' + D.iller[iMin].ad + ' (' + fmtB(st.min, g) + ').', onem: 30 + Math.min(30, kat), kodlar: [g.kod] });
      });
    }
    return out.sort(function (a, b) { return b.onem - a.onem; });
  };

  /* ------------------------------------------------------------------
     İLÇE VE KÖY KATMANI
     Ana veri setinde yalnızca tanımlar durur:
       ilce_gostergeler: [gösterge tanımları, il göstergeleriyle aynı alanlar]
       koy_alanlar:      [{ kod, ad, birim, ondalik, gizle }]
       detay:            { <plaka>: { ilce: n, koy: n, yillar: [ilk, son] } }
     İl başına ayrıntı (ayrı satırda saklanır, sayfada gerektiğinde yüklenir):
       { plaka, ilce: { <kod>: { <yıl>: { <ilçe kodu>: değer } } },
         koyler: [{ ilce: <ilçe kodu>, ad, tur: "Köy"|"Mahalle"|"Belde", d: { <alan>: { <yıl | 0>: değer } } }] }
     ------------------------------------------------------------------ */
  D.initIlce = function (idx) {
    D.ilceler = (idx && idx.ilceler) || []; D.ilceByKod = {}; D.ilceByPlaka = {};
    D.ilceler.forEach(function (x) {
      x.n = norm(x.ad); D.ilceByKod[x.kod] = x;
      (D.ilceByPlaka[x.plaka] = D.ilceByPlaka[x.plaka] || []).push(x);
    });
    return D;
  };

  /* İlçe eşleştirme (il içinde). "Merkez", il adı ya da "<il> merkez" merkez ilçeye gider. */
  D.matchIlce = function (plaka, ad) {
    var list = D.ilceByPlaka[plaka] || [], il = D.byKod[plaka], n = norm(ad);
    if (!n) return { ilce: null };
    var kod = parseInt(ad, 10);
    if (String(ad).trim() === String(kod) && D.ilceByKod[kod] && D.ilceByKod[kod].plaka === plaka) return { ilce: D.ilceByKod[kod] };
    var ilN = il ? norm(il.ad) : '', alias = ilN === 'afyonkarahisar' ? 'afyon' : null;
    if (n === 'merkez' || n === ilN || n === ilN + ' merkez' || (alias && (n === alias || n === alias + ' merkez'))) {
      var m = list.filter(function (x) { return x.merkez; })[0];
      if (m) return { ilce: m };
    }
    for (var i = 0; i < list.length; i++) if (list[i].n === n) return { ilce: list[i] };
    var c = n.replace(/ /g, '');
    for (i = 0; i < list.length; i++) if (list[i].n.replace(/ /g, '') === c) return { ilce: list[i] };
    if (/^(toplam|il toplami|genel toplam|il geneli)$/.test(n)) return { toplam: true };
    return { ilce: null, oneriler: list.map(function (x) { return [lev(n, x.n), x.ad]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 3).map(function (x) { return x[1]; }) };
  };

  D.ilceYears = function (det, kod) {
    return Object.keys(((det || {}).ilce || {})[kod] || {}).map(Number).filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
  };
  D.ilceVals = function (det, kod, yil) { return (((det || {}).ilce || {})[kod] || {})[yil] || null; };

  /* Yüzölçümü: yüklenen "yuzolcumu" göstergesinin son değeri; yoksa haritadan hesaplanan yaklaşık değer */
  D.ilceAlan = function (det, ik) {
    var ys = D.ilceYears(det, 'yuzolcumu');
    for (var i = ys.length - 1; i >= 0; i--) { var v = (D.ilceVals(det, 'yuzolcumu', ys[i]) || {})[ik]; if (v != null) return { v: v, resmi: true }; }
    var x = D.ilceByKod[ik]; return x && x.alan ? { v: x.alan, resmi: false } : null;
  };

  /* Ayrıntıyı kullanıma hazırlar: ilçe formüllerini hesaplar ("alan" formülde yüzölçümü olarak kullanılabilir) */
  D.prepareDetay = function (ds, src) {
    var det = JSON.parse(JSON.stringify(src || {}));
    det.ilce = det.ilce || {}; det.koyler = det.koyler || []; det.hatalar = []; det.tr = det.tr || {};
    var gs = ds.ilce_gostergeler || [], kodlar = gs.map(function (g) { return g.kod; }).concat(['alan']);
    var ilceler = D.ilceByPlaka[det.plaka] || [];
    var pending = [];
    gs.forEach(function (g) { if (!g.formul) return; try { g._c = D.compile(g.formul, kodlar); pending.push(g); } catch (e) { det.hatalar.push(g.kod + ': ' + e.message); } });
    var guard = 0;
    while (pending.length && guard++ < 20) {
      pending = pending.filter(function (g) {
        if (g._c.refs.some(function (r) { return r !== 'alan' && gs.some(function (x) { return x.kod === r && x.formul; }) && !det.ilce[r]; })) return true;
        var yrs = null;
        g._c.refs.forEach(function (r) { if (r === 'alan') return; var y = D.ilceYears(det, r); yrs = yrs ? yrs.filter(function (x) { return y.indexOf(x) >= 0; }) : y; });
        var out = {};
        (yrs || []).forEach(function (y) {
          var o = {}, any = false;
          ilceler.forEach(function (il) {
            var v = g._c.eval(function (r) { if (r === 'alan') { var a = D.ilceAlan(det, il.kod); return a ? a.v : null; } var m = D.ilceVals(det, r, y); return m && m[il.kod] != null ? m[il.kod] : null; });
            if (v != null) { o[il.kod] = v; any = true; }
          });
          if (any) out[y] = o;
        });
        det.ilce[g.kod] = out;
        return false;
      });
    }
    pending.forEach(function (g) { det.hatalar.push(g.kod + ': döngüsel formül'); });
    gs.forEach(function (g) { if (g.formul) { g.turetilmis = true; g.toplanabilir = false; } delete g._c; });
    return det;
  };

  /* İl içinde sıra (yöne göre) */
  D.ilceRanks = function (vals, yon) {
    var ks = Object.keys(vals || {}).filter(function (k) { return vals[k] != null; });
    ks.sort(function (a, b) { return yon === 'dusuk_iyi' ? vals[a] - vals[b] : vals[b] - vals[a]; });
    var r = {}; ks.forEach(function (k, i) { r[k] = (i > 0 && vals[ks[i - 1]] === vals[k]) ? r[ks[i - 1]] : i + 1; });
    return { r: r, n: ks.length };
  };

  /* Türkiye geneli ilçe sırası: yayında bütün illerin ilçe verisi bir aradayken hesaplanır ve her ilin
     ayrıntı satırına yazılır (det[pl].tr = {kod: {y, n, s: {ilceKod: sıra}}}). Yıl: ilçelerin büyük
     çoğunluğunda verisi olan en yeni yıl. Türetilmiş (formüllü) göstergeler de dahildir. */
  D.trSira = function (ds, det) {
    var pls = Object.keys(det || {}), hazir = {};
    pls.forEach(function (pl) { det[pl].tr = {}; hazir[pl] = D.prepareDetay(ds, det[pl]); });
    (ds.ilce_gostergeler || []).forEach(function (g) {
      var say = {};
      pls.forEach(function (pl) { var m = hazir[pl].ilce[g.kod] || {}; Object.keys(m).forEach(function (y) { say[y] = (say[y] || 0) + Object.keys(m[y] || {}).length; }); });
      var ys = Object.keys(say); if (!ys.length) return;
      var mx = Math.max.apply(null, ys.map(function (y) { return say[y]; }));
      var y = ys.filter(function (x) { return say[x] >= mx * 0.6; }).sort().pop();
      var tum = {};
      pls.forEach(function (pl) { var m = (hazir[pl].ilce[g.kod] || {})[y] || {}; Object.keys(m).forEach(function (k) { if (m[k] != null) tum[k] = m[k]; }); });
      var rk = D.ilceRanks(tum, g.yon); if (rk.n < 20) return;
      pls.forEach(function (pl) {
        var m = (hazir[pl].ilce[g.kod] || {})[y]; if (!m) return;
        var o = {}, var_ = false; Object.keys(m).forEach(function (k) { if (rk.r[k]) { o[k] = rk.r[k]; var_ = true; } });
        if (var_) det[pl].tr[g.kod] = { y: +y, n: rk.n, s: o };
      });
    });
    return det;
  };
  /* Bir ilçenin Türkiye sırası: {r, n, y} ya da null */
  D.ilceTrSira = function (det, kod, ilceKod) {
    var t = det && det.tr && det.tr[kod]; if (!t || !t.s[ilceKod]) return null;
    return { r: t.s[ilceKod], n: t.n, y: t.y };
  };

  /* İl düzeyi değer: ilçe toplamı (toplanabilir) ya da ilçe ortalaması */
  D.ilceIlDegeri = function (det, g, yil) {
    var m = D.ilceVals(det, g.kod, yil); if (!m) return null;
    var v = Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return x != null; });
    if (!v.length) return null;
    var s = v.reduce(function (a, b) { return a + b; }, 0);
    return g.toplanabilir ? { v: s, tur: 'toplam', n: v.length } : { v: s / v.length, tur: 'ortalama', n: v.length };
  };

  /* Köy alanının yılları ve değeri ("0" = yılsız, tek değer) */
  D.koyYears = function (det, alan) {
    var s = {};
    (det.koyler || []).forEach(function (k) { Object.keys((k.d || {})[alan] || {}).forEach(function (y) { s[y] = 1; }); });
    return Object.keys(s).map(Number).sort(function (a, b) { return a - b; });
  };
  D.koyVal = function (k, alan, yil) {
    var o = (k.d || {})[alan]; if (!o) return null;
    if (yil != null) return o[yil] != null ? o[yil] : null;
    var ys = Object.keys(o).map(Number).sort(function (a, b) { return a - b; });
    return ys.length ? o[ys[ys.length - 1]] : null;
  };

  function nfmt(v, d) { return NF({ maximumFractionDigits: d == null ? 0 : d }).format(v); }
  // Sayıya iyelik eki: 3'ü, 40'ı, 72'si, %58'i
  function ek3(n) {
    n = Math.abs(Math.round(n));
    var bir = { 0: 'ı', 1: 'i', 2: 'si', 3: 'ü', 4: 'ü', 5: 'i', 6: 'sı', 7: 'si', 8: 'i', 9: 'u' };
    var on = { 1: 'u', 2: 'si', 3: 'u', 4: 'ı', 5: 'si', 6: 'ı', 7: 'i', 8: 'i', 9: 'ı' };
    var e = n === 0 ? 'ı' : n % 10 ? bir[n % 10] : n % 100 ? on[(n % 100) / 10] : n % 1000 ? 'ü' : 'i';
    return nfmt(n) + "'" + e;
  }
  D.ek3 = ek3;
  /* Yüzde ve iyelik eki: pctEk(6.73, 1) → "%6,7'si" */
  D.pctEk = function (v, d) {
    var t = NF({ maximumFractionDigits: d == null ? 1 : d }).format(Math.abs(v));
    var bir = { 0: 'ı', 1: 'i', 2: 'si', 3: 'ü', 4: 'ü', 5: 'i', 6: 'sı', 7: 'si', 8: 'i', 9: 'u' };
    var m = /,(\d+)$/.exec(t), e;
    if (m) { var last = m[1].replace(/0+$/, ''); e = last ? bir[last.slice(-1)] : bir[0]; if (m[1].length === 2 && m[1][1] === '0') e = { 1: 'u', 2: 'si', 3: 'u', 4: 'ı', 5: 'si', 6: 'ı', 7: 'i', 8: 'i', 9: 'ı' }[m[1][0]]; }
    else e = ek3(Math.round(Math.abs(v))).split("'")[1];
    return '%' + t + "'" + e;
  };

  /* İlçe katmanı yorumları. ik = null → il içindeki ilçelerin genel tablosu; ik = ilçe kodu → o ilçe */
  D.ilceInsights = function (ds, det, plaka, ik) {
    var out = [], gs = ds.ilce_gostergeler || [], il = D.byKod[plaka], ilceler = D.ilceByPlaka[plaka] || [];
    var adOf = function (k) { var x = D.ilceByKod[k]; return x ? (x.merkez ? 'Merkez ilçe' : x.ad) : k; };
    var ilcede = function (k) { var x = D.ilceByKod[k]; return x ? (x.merkez ? 'Merkez ilçede' : x.ad + ' ilçesinde') : k; };
    var ilcesi = function (k) { var x = D.ilceByKod[k]; return x ? (x.merkez ? 'Merkez ilçe' : x.ad + ' ilçesi') : k; };
    var ilcenin = function (k) { var x = D.ilceByKod[k]; return x ? (x.merkez ? 'Merkez ilçenin' : x.ad + ' ilçesinin') : k; };
    gs.forEach(function (g) {
      var ys = D.ilceYears(det, g.kod); if (!ys.length) return;
      var y1 = ys[ys.length - 1], y0 = ys[0], m1 = D.ilceVals(det, g.kod, y1), m0 = D.ilceVals(det, g.kod, y0);
      if (ik == null) {
        // En hızlı artan / azalan ilçe
        var olcek = g.formul && /\balan\b/.test(g.formul);
        if (ys.length >= 2 && !olcek) {
          var ch = [];
          // Oran, hız ve ortalamalarda (ya da negatif değer alabilen serilerde) yüzde değişim anlamsızdır: fark (puan) kullanılır
          var farkla = !g.toplanabilir || Object.keys(m0).some(function (k) { return m0[k] < 0; }) || Object.keys(m1).some(function (k) { return m1[k] < 0; });
          Object.keys(m1).forEach(function (k) {
            if (m1[k] == null || m0[k] == null) return;
            if (farkla) ch.push([k, m1[k] - m0[k]]); else if (m0[k] > 0 && m1[k] >= 0) ch.push([k, (m1[k] - m0[k]) / m0[k] * 100]);
          });
          if (ch.length >= 3) {
            ch.sort(function (a, b) { return b[1] - a[1]; });
            var esik = farkla ? 1e-9 : 0.5;
            var up = ch[0], dn = ch[ch.length - 1], dusen = ch.filter(function (x) { return x[1] < -esik; }).length;
            var od = g.ondalik != null ? g.ondalik : 1;
            var sp = farkla
              ? function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + nfmt(Math.abs(v), od) + (g.birim === '%' ? ' puan' : g.birim ? ' ' + g.birim : ''); }
              : function (v) { return Math.abs(v) < 0.05 ? '%0' : v >= 1000 ? pf(v) : (v > 0 ? '+' : '−') + '%' + nfmt(Math.abs(v), 1); };
            var nn = ch.length, artan = ch.filter(function (x) { return x[1] > esik; }).length;
            var bas = dusen === 0 ? g.ad + ': hiçbir ilçede düşüş yok' : dusen === nn ? g.ad + ': tüm ilçelerde düşüş' : g.ad + ': ' + dusen + ' ilçede düşüş, ' + artan + ' ilçede artış';
            out.push({ tur: 'degisim', baslik: bas, metin: y0 + '–' + y1 + ' döneminde ' + lc(g.ad) + ' ' + (up[1] > esik && dn[1] < -esik
              ? 'en çok ' + ilcede(up[0]) + ' arttı (' + sp(up[1]) + '), en çok ' + ilcede(dn[0]) + ' azaldı (' + sp(dn[1]) + ').'
              : dn[1] >= -esik && dn[1] <= esik ? 'en çok ' + ilcede(up[0]) + ' arttı (' + sp(up[1]) + '); ' + ilcede(dn[0]) + ' değişmedi.'
              : dn[1] >= -esik ? 'en çok ' + ilcede(up[0]) + ' (' + sp(up[1]) + '), en az ' + ilcede(dn[0]) + ' (' + sp(dn[1]) + ') arttı.'
              : 'en çok ' + ilcede(dn[0]) + ' (' + sp(dn[1]) + '), en az ' + ilcede(up[0]) + ' (' + sp(up[1]) + ') azaldı.') + (dusen && dusen < nn ? ' ' + nn + ' ilçenin ' + ek3(dusen) + ' azaldı.' : ''), onem: 40 + (farkla ? 20 : Math.min(40, Math.abs(up[1] - dn[1]))), kodlar: [g.kod] });
          }
        }
        var ks = Object.keys(m1).filter(function (k) { return m1[k] != null; });
        if (g.toplanabilir && ks.length >= 3) {
          var top = ks.sort(function (a, b) { return m1[b] - m1[a]; })[0], sum = ks.reduce(function (a, k) { return a + m1[k]; }, 0);
          var pay = m1[top] / sum * 100;
          if (pay >= 30) out.push({ tur: 'yogunluk', baslik: adOf(top) + ': il genelindeki ' + lc(g.ad) + ' toplamının %' + ek3(pay), metin: y1 + ' yılında ' + il.ad + ' genelindeki ' + lc(g.ad) + ' ' + ks.length + ' ilçeye dağılıyor; en büyük pay ' + ilcenin(top) + '. Diğer ilçelerin ortalama payı %' + nfmt((100 - pay) / (ks.length - 1), 1) + '.', onem: 30 + pay / 3, kodlar: [g.kod] });
        } else if (!g.toplanabilir && ks.length >= 3) {
          var vs = ks.map(function (k) { return m1[k]; }), mx = Math.max.apply(null, vs), mn = Math.min.apply(null, vs);
          if (mn > 0 && mx / mn >= 2) {
            var kmx = ks.filter(function (k) { return m1[k] === mx; })[0], kmn = ks.filter(function (k) { return m1[k] === mn; })[0];
            out.push({ tur: 'fark', baslik: g.ad + ': ilçeler arasında ' + nfmt(mx / mn, 1) + ' kat fark', metin: y1 + ' yılında en yüksek değer ' + adOf(kmx) + ' (' + fmtB(mx, g) + '), en düşük değer ' + adOf(kmn) + ' (' + fmtB(mn, g) + ').', onem: 30 + Math.min(30, mx / mn * 3), kodlar: [g.kod] });
          }
        }
      } else {
        if (m1[ik] == null) return;
        var rk = D.ilceRanks(m1, g.yon), r = rk.r[ik];
        if (ys.length >= 2 && m0[ik] && !(g.formul && /\balan\b/.test(g.formul))) {
          var p = pct(m0[ik], m1[ik]), ilv0 = D.ilceIlDegeri(det, g, y0), ilv1 = D.ilceIlDegeri(det, g, y1);
          var pil = ilv0 && ilv1 ? pct(ilv0.v, ilv1.v) : null;
          if (Math.abs(p) >= 1 || (pil != null && Math.abs(p - pil) >= 2)) {
            var ters = pil != null && ((p > 0.5 && pil < -0.5) || (p < -0.5 && pil > 0.5));
            var ik2 = !g.yon || g.yon === 'notr' ? '' : ((g.yon === 'yuksek_iyi') === (p > 0) ? 'olumlu' : 'olumsuz');
            out.push({ tur: ters ? 'ayrisma' : 'degisim', baslik: g.ad + ' ' + (p >= 1000 ? pf(p) : (p > 0 ? '+' : '−') + pf(p)), metin: y0 + '–' + y1 + ' döneminde ' + ilcede(ik) + ' ' + lc(g.ad) + ' ' + degSoz(p) + (pil != null ? '; il genelinde ' + (ilv1.tur === 'ortalama' ? 'ilçe ortalaması ' : '') + degSoz(pil) : '') + '.', onem: (ters ? 80 : 35) + Math.min(40, Math.abs(p)), kodlar: [g.kod], iyi: ik2 });
          }
        }
        if (rk.n >= 4 && r && (r === 1 || r === rk.n)) {
          out.push({ tur: 'uc', baslik: g.ad + ': ' + rk.n + ' ilçe içinde ' + r + '.', metin: y1 + ' verisine göre ' + ilcesi(ik) + ', ' + il.ad + ' ilçeleri arasında ' + lc(g.ad) + ' bakımından ' + (r === 1 ? (g.yon === 'dusuk_iyi' ? 'en düşük' : 'en yüksek') : (g.yon === 'dusuk_iyi' ? 'en yüksek' : 'en düşük')) + ' değere sahip.', onem: 45, kodlar: [g.kod] });
        }
      }
    });
    // Köy nüfusu
    var nk = (ds.koy_alanlar || []).filter(function (a) { return a.kod === 'nufus'; })[0];
    if (nk) {
      var koyler = (det.koyler || []).filter(function (k) { return ik == null || k.ilce === +ik; });
      var kys = D.koyYears(det, 'nufus').filter(function (y) { return y > 0; });
      if (koyler.length >= 3 && kys.length >= 2) {
        var a0 = kys[0], a1 = kys[kys.length - 1], s0 = 0, s1 = 0, kayip = 0, n = 0;
        koyler.forEach(function (k) { var v0 = D.koyVal(k, 'nufus', a0), v1 = D.koyVal(k, 'nufus', a1); if (v0 == null || v1 == null) return; n++; s0 += v0; s1 += v1; if (v1 < v0) kayip++; });
        if (n >= 3 && s0) {
          var pk = (s1 - s0) / s0 * 100, yer = ik == null ? il.ad + ' genelinde' : ilcede(ik);
          out.push({ tur: 'koy', baslik: 'Köy ve mahallelerin %' + ek3(kayip / n * 100) + ' nüfus kaybetti', metin: a0 + '–' + a1 + ' döneminde ' + yer + ' verisi olan ' + n + ' köy ve mahallenin ' + ek3(kayip) + ' nüfus kaybetti; bu yerleşimlerin toplam nüfusu %' + nfmt(Math.abs(pk), 1) + ' ' + (pk > 0 ? 'arttı' : 'azaldı') + '.', onem: 55 + Math.min(30, kayip / n * 30), kodlar: [] });
        }
      }
    }
    return out.sort(function (a, b) { return b.onem - a.onem; });
  };

  /* ------------------------------------------------------------------
     ANALİZ ÖLÇÜLERİ (Analizler sayfası)
     ------------------------------------------------------------------ */
  function clean(arr) { return (arr || []).filter(function (x) { return x != null && isFinite(x); }); }
  D.cv = function (arr) { var st = D.stats(arr); if (!st || !(st.mean > 0)) return null; var en = Math.min.apply(null, arr.filter(function (v) { return v != null && isFinite(v); })); if (en < 0) return null; return st.sd / st.mean * 100; };
  D.gini = function (arr) {
    var v = clean(arr).filter(function (x) { return x >= 0; }).sort(function (a, b) { return a - b; }), n = v.length;
    if (n < 2) return null; var s = 0, t = 0;
    v.forEach(function (x, i) { s += (2 * (i + 1) - n - 1) * x; t += x; });
    return t ? s / (n * t) : null;
  };
  /* Theil T ve bölgeler arası / bölge içi ayrışma. gruplar: her elemanın grubu (bölge adı) */
  D.theil = function (arr, gruplar) {
    var idx = []; (arr || []).forEach(function (v, i) { if (v != null && v > 0) idx.push(i); });
    var n = idx.length; if (n < 5) return null;
    var mu = idx.reduce(function (a, i) { return a + arr[i]; }, 0) / n;
    var T = idx.reduce(function (a, i) { var r = arr[i] / mu; return a + r * Math.log(r); }, 0) / n;
    var G = {}; idx.forEach(function (i) { (G[gruplar[i]] = G[gruplar[i]] || []).push(arr[i]); });
    var between = 0, gs = [];
    Object.keys(G).forEach(function (k) {
      var v = G[k], m = v.reduce(function (a, b) { return a + b; }, 0) / v.length;
      between += v.length / n * (m / mu) * Math.log(m / mu);
      gs.push({ ad: k, n: v.length, ort: m });
    });
    return { T: T, arasi: between, ici: T - between, pay: T > 0 ? between / T * 100 : null, gruplar: gs };
  };
  /* σ-yakınsama: her yıl iller arası değişim katsayısı */
  D.sigma = function (ds, kod) {
    return D.years(ds, kod).map(function (y) { var a = D.values(ds, kod, y); return { y: y, cv: D.cv(a), gini: D.gini(a), n: clean(a).length }; }).filter(function (x) { return x.cv != null; });
  };
  /* β-yakınsama: başlangıç düzeyi (log) ile yıllık ortalama büyüme arasındaki eğim */
  D.beta = function (ds, kod) {
    // başlangıç yılı: en az 60 ilde pozitif değeri olan ilk yıl (boş ya da sıfırlarla dolu ilk yıllar atlanır)
    var ys = D.years(ds, kod).filter(function (y) { return (D.values(ds, kod, y) || []).filter(function (v) { return v > 0; }).length >= 60; });
    if (ys.length < 2) return null;
    var y0 = ys[0], y1 = ys[ys.length - 1], a0 = D.values(ds, kod, y0), a1 = D.values(ds, kod, y1), T = y1 - y0;
    var X = new Array(81).fill(null), Y = new Array(81).fill(null), pts = [];
    for (var i = 0; i < 81; i++) if (a0[i] > 0 && a1[i] > 0) { X[i] = Math.log(a0[i]); Y[i] = (Math.pow(a1[i] / a0[i], 1 / T) - 1) * 100; pts.push({ i: i, x: a0[i], y: Y[i] }); }
    var pr = D.pearson(X, Y); if (!pr) return null;
    return { y0: y0, y1: y1, b: pr.b, a: pr.a, r: pr.r, n: pr.n, pts: pts };
  };
  /* Seri kırılması: art arda iki veri yılı arasında illerin değeri tipik olarak yıllık 4 kattan fazla değişiyorsa
     (ya da dörtte birine iniyorsa) tanım, birim ya da kapsam değişikliği olasıdır. İl bazında oranların ortancası kullanılır;
     sıfır çevresinde dalgalanan seriler (göç hızı gibi) için hesaplanmaz. */
  D.kirilmalar = function (ds, kod) {
    ds._kir = ds._kir || {}; if (ds._kir[kod]) return ds._kir[kod];
    var ys = D.years(ds, kod).filter(function (y) { var v = D.values(ds, kod, y), n = 0; if (v) for (var i = 0; i < 81; i++) if (v[i] != null && isFinite(v[i])) n++; return n >= 40; }), out = [];
    for (var k = 1; k < ys.length; k++) {
      var a = D.values(ds, kod, ys[k - 1]), b = D.values(ds, kod, ys[k]), r = new Float64Array(81), n = 0;
      for (var i = 0; i < 81; i++) if (a[i] > 0 && b[i] > 0) r[n++] = b[i] / a[i];
      if (n < 30) continue;
      r = r.subarray(0, n).sort();
      var md = r[Math.floor(n / 2)], yil = Math.max(1, ys[k] - ys[k - 1]), yillik = Math.pow(md, 1 / yil);
      if (yillik > 4 || yillik < 0.25) out.push({ y0: ys[k - 1], y1: ys[k], kat: md });
    }
    ds._kir[kod] = out; return out;
  };
  D.kirilmaMetni = function (l) {
    if (!l || !l.length) return '';
    var f = function (x) { return x.y0 + '→' + x.y1 + ' (' + (x.kat >= 1 ? NF({ maximumFractionDigits: 1 }).format(x.kat) + ' katına çıkıyor' : NF({ maximumFractionDigits: 1 }).format(1 / x.kat) + ' kat düşüyor') + ')'; };
    return 'Seride olağan dışı sıçrama var: ' + l.map(f).join(', ') + '. Gerçek bir değişim olabileceği gibi kaynaktaki tanım, birim ya da kapsam değişikliğinden de kaynaklanabilir; bu yılların öncesi ve sonrası karşılaştırılırken dikkatli olunmalı.';
  };
    /* En büyük k ilin toplamdaki payı */
  D.topShare = function (arr, k) {
    var v = clean(arr).filter(function (x) { return x >= 0; }).sort(function (a, b) { return b - a; });
    var t = v.reduce(function (a, b) { return a + b; }, 0); if (!t || v.length < k) return null;
    return v.slice(0, k).reduce(function (a, b) { return a + b; }, 0) / t * 100;
  };
  /* Sıralama değişimi: ilk ve son yıl */
  D.rankMoves = function (ds, g) {
    // yalnızca en az 60 ilde ve en az 10 farklı değeri olan yıllar (hepsi aynı/boş yıllar sıralamayı bozar)
    var ys = D.years(ds, g.kod).filter(function (y) { var a = clean(D.values(ds, g.kod, y)), u = {}; a.forEach(function (v) { u[v] = 1; }); return a.length >= 60 && Object.keys(u).length >= 10; });
    if (ys.length < 2) return null;
    var r0 = D.ranks(D.values(ds, g.kod, ys[0]), g.yon).r, r1 = D.ranks(D.values(ds, g.kod, ys[ys.length - 1]), g.yon).r, out = [];
    for (var i = 0; i < 81; i++) if (r0[i] != null && r1[i] != null) out.push({ i: i, r0: r0[i], r1: r1[i], d: r0[i] - r1[i] });
    return { y0: ys[0], y1: ys[ys.length - 1], list: out };
  };
  /* Korelasyon matrisi: her çift için ortak son yıl */
  D.corrMatrix = function (ds, kodlar) {
    var M = {};
    kodlar.forEach(function (a) {
      M[a] = {};
      kodlar.forEach(function (b) {
        if (a === b) { M[a][b] = { r: 1 }; return; }
        if (M[b] && M[b][a]) { M[a][b] = M[b][a]; return; }
        var yb = D.years(ds, b), ys = D.years(ds, a).filter(function (y) { return yb.indexOf(y) >= 0; });
        if (!ys.length) { M[a][b] = null; return; }
        var y = ys[ys.length - 1], pr = D.pearson(D.values(ds, a, y), D.values(ds, b, y));
        M[a][b] = pr ? { r: pr.r, n: pr.n, y: y } : null;
      });
    });
    return M;
  };

  /* Benzerlik: rows = [{ id, v: [sayılar | null] }], boyutlar standartlaştırılıp Öklid uzaklığı alınır.
     En az 3 ortak boyut gerekir. Dönen: [{ id, d, n, skor (0–100) }] yakından uzağa */
  D.benzerlik = function (rows, id) {
    var dim = rows.length ? rows[0].v.length : 0, mu = [], sd = [];
    for (var j = 0; j < dim; j++) {
      var col = rows.map(function (r) { return r.v[j]; }).filter(function (x) { return x != null && isFinite(x); });
      var st = D.stats(col); mu[j] = st ? st.mean : 0; sd[j] = st && st.sd ? st.sd : 0;
    }
    var t = rows.filter(function (r) { return r.id === id; })[0]; if (!t) return [];
    return rows.filter(function (r) { return r.id !== id; }).map(function (r) {
      var s = 0, n = 0;
      for (var j = 0; j < dim; j++) { var a = t.v[j], b = r.v[j]; if (a == null || b == null || !sd[j]) continue; var z = (a - b) / sd[j]; s += z * z; n++; }
      if (n < 3) return null;
      var d = Math.sqrt(s / n);
      return { id: r.id, d: d, n: n, skor: Math.max(0, Math.round(100 * Math.exp(-d * d / 2))) };
    }).filter(Boolean).sort(function (a, b) { return a.d - b.d; });
  };

  /* ------------------------------------------------------------------
     KATEGORİLER (gruplar)
     il: bölge, büyükşehir, nüfus sınıfı + Excel'den tanımlananlar (ds.kategoriler.il)
     ilçe: il merkezi, büyükşehir ilçesi, nüfus sınıfı, il + Excel'den (ds.kategoriler.ilce)
     ------------------------------------------------------------------ */
  var BUYUKSEHIR = [1, 6, 7, 9, 10, 16, 20, 21, 25, 26, 27, 31, 33, 34, 35, 38, 41, 42, 44, 45, 46, 47, 48, 52, 54, 55, 59, 61, 63, 65];
  D.BUYUKSEHIR = BUYUKSEHIR;

  /* Tema içindeki göstergeleri alt başlıklara ayırır (Tema → Alt başlık → Gösterge).
     Öncelik: göstergenin "grup" alanı; sonra adındaki ayraç ("A – B", "A -> B");
     sonra ortak gövde ("Zorunlu Sigortalı (4a)", "(4b)"…); sonra ortak parantez ("… (Krediler)").
     Tek göstergeli başlıklar doğrudan gösterge olarak kalır. */
  /* Kalabalık temalarda bir üst kademe: alt tema (göstergenin "alttema" alanı ya da adına göre) */
  var ALT = {
    'nufus': [['Göç ve doğum yeri', /göç|doğum yeri|yabancı|doğanlar/i], ['Ölüm ve yaşam süresi', /ölüm|ölü|yaşam süre|intihar/i], ['Doğum ve doğurganlık', /doğ(um|urgan|an)|anne|bebek/i],
      ['Evlenme ve boşanma', /evlen|evlil|boşan|medeni/i], ['Hanehalkı ve aile', /hanehalk|aile/i], ['Kent, kır ve yerleşim', /kent|kır|belde|köy|merkez/i],
      ['Yaş ve cinsiyet', /yaş|erkek|kadın|bağımlılık/i], ['Nüfus büyüklüğü ve artış', /./]],
    'istihdam': [['İŞKUR', /işkur|açık iş|işe yerleştirme|işsizlik ödeneği|kayıtlı (iş|işsiz)/i], ['İşgücü', /işgücü|istihdam oranı|işsiz/i], ['İşyerleri', /iş ?yeri|işyer/i], ['Sigortalılar', /./]],
    'egitim': [['Okul eğitimi (MEB)', /okul|derslik|öğretmen|^öğrenci sayısı/i], ['Yükseköğretim', /yükseköğretim|lisans|üniversite|öğretim elemanı|öğretim üyesi|mezun/i], ['Eğitim düzeyi', /./]],
    'ekonomi': [['Gelir (GSYH)', /gsyh|hasıla/i], ['Dış ticaret', /ihracat|ithalat/i], ['Şirketler', /şirket|ticari işletme|kooperatif/i], ['Girişimler', /girişim/i], ['Diğer', /./]],
    'konut': [['Satışlar', /satış/i], ['Yapı izinleri', /ruhsat|yapı|bina|daire/i], ['Diğer', /./]],
    'ulasim': [['Taşıtlar', /taşıt|otomobil|araç/i], ['Trafik kazaları', /kaza|ölü|yaralı/i], ['Diğer', /./]],
    'tarim': [['Hayvancılık', /hayvan|tavu|arıcılık|süt|sığır|koyun|keçi|manda/i], ['Tarım alanı', /alan/i], ['Alet ve makine', /traktör|biçerdöver|makine/i], ['Diğer', /./]],
    'enerji': [['Elektrik', /elektrik|trafo|dağıtım hattı/i], ['Doğal gaz', /doğal ?gaz/i], ['Akaryakıt ve LPG', /benzin|motorin|petrol|lpg|otogaz|tüplügaz/i], ['Diğer', /./]],
    'cevre': [['Deprem', /deprem/i], ['Su ve atıksu', /su |suyu|atıksu|kanalizasyon|şebeke/i], ['Atık', /atık/i], ['Diğer', /./]]
  };
  // Kaynağın verdiği çok genel alt başlıklar (TÜİK tablo kategorileri) yerine ad kuralları kullanılır
  var GENEL_ALT = /^(hayati istatistikler|nüfus ve demografi|demografi|genel|diğer)$/i;
  D.altTema = function (temaAd, g) {
    if (g.alttema && !GENEL_ALT.test(g.alttema)) return g.alttema;
    var k = ALT[norm(temaAd).replace(/\s+/g, '_')]; if (!k) return null;
    for (var i = 0; i < k.length; i++) if (k[i][1].test(g.ad)) return k[i][0];
    return null;
  };

  D.gGrupla = function (gs) {
    var temiz = function (x) { return String(x || '').replace(/\u00a0/g, ' ').replace(/^\d+\.\s*/, '').replace(/\s+/g, ' ').trim(); };
    var buyuk = function (x) { return x ? x.charAt(0).toLocaleUpperCase('tr') + x.slice(1) : x; };
    var c = gs.map(function (g) {
      var ad = temiz(g.ad), o = { g: g, ad: ad };
      if (g.grup) { o.grup = temiz(g.grup); o.etiket = ad.indexOf(o.grup) === 0 && ad.length > o.grup.length ? ad.slice(o.grup.length).replace(/^[\s–\-:>(]+|\)$/g, '') : ad; return o; }
      var m = /^(.+?)\s+(?:–|—|->|-\s)\s*(.+)$/.exec(ad) || /^(.+?)->\s*(.+)$/.exec(ad);
      if (m) { o.ayr = m[1].trim(); o.ayrE = m[2].trim(); }
      var p = /^(.+?)\s*\((.+)\)\s*$/.exec(ad);
      if (p) { o.govde = p[1].trim(); o.par = p[2].split(/\)\s*\(/).join(', ').trim(); }
      return o;
    });
    var say = function (k) { var n = {}; c.forEach(function (o) { if (o[k]) n[o[k]] = (n[o[k]] || 0) + 1; }); return n; };
    var nA = say('ayr'), nG = say('govde');
    c.forEach(function (o) {
      if (o.grup) return;
      if (o.ayr && nA[o.ayr] >= 2) { o.grup = o.ayr; o.etiket = o.ayrE; }
      else if (o.govde && nG[o.govde] >= 2) { o.grup = o.govde; o.etiket = o.par; }
    });
    // ortak parantez (tablo adı gibi): yalnızca henüz gruplanmamış ve parantezi kod gibi kısa olmayanlar
    var nP = {}; c.forEach(function (o) { if (!o.grup && o.par && o.par.length > 4) nP[o.par] = (nP[o.par] || 0) + 1; });
    c.forEach(function (o) {
      if (o.grup) return;
      if (o.par && nP[o.par] >= 3) { o.grup = o.par; o.etiket = o.govde; }
      else { o.grup = null; o.etiket = o.ad; }
    });
    var out = [], by = {};
    c.forEach(function (o) {
      var k = o.grup || ('\u0000' + o.g.kod);
      if (!by[k]) { by[k] = { ad: o.grup || o.ad, gs: [], tek: !o.grup }; out.push(by[k]); }
      by[k].gs.push({ g: o.g, etiket: buyuk(o.etiket) });
    });
    return out;
  };
  function sinif(v, sin) { if (v == null) return null; for (var i = 0; i < sin.length; i++) if (v >= sin[i][0]) return sin[i][1]; return sin[sin.length - 1][1]; }
  var IL_NS = [[2e6, '2 milyon ve üzeri'], [1e6, '1–2 milyon'], [5e5, '500 bin–1 milyon'], [25e4, '250–500 bin'], [-Infinity, '250 binden az']];
  var ILCE_NS = [[1e5, '100 bin ve üzeri'], [5e4, '50–100 bin'], [2e4, '20–50 bin'], [1e4, '10–20 bin'], [-Infinity, '10 binden az']];
  /* Dönen: [{ key, ad, deger: function(id) → etiket | null, sira: [etiketler] }]
     il düzeyinde id = il sırası (0–80); ilçe düzeyinde id = ilçe kodu, dets = { plaka: ayrıntı } */
  /* Toplam nüfus göstergesinin kodu: "nufus" kodu yoksa ada göre (alt kırılımlar, ör. belde/köy, cinsiyet, yaş hariç) */
  D.nufusKod = function (ds, lvl) {
    var gs = (lvl === 'ilce' ? ds.ilce_gostergeler : ds.gostergeler) || [], n = function (g) { return norm(g.ad); };
    var g = gs.filter(function (x) { return x.kod === 'nufus'; })[0] ||
      gs.filter(function (x) { return /^(toplam nufus|nufus|il nufusu|ilce nufusu|nufus toplam)$/.test(n(x)); })[0] ||
      gs.filter(function (x) { return x.toplanabilir && /nufus/.test(n(x)) && /toplam$/.test(n(x)); })[0] ||
      gs.filter(function (x) { return x.toplanabilir && /nufus/.test(n(x)) && !/erkek|kadin|belde|koy|merkez|yas|orani|yogunlug|belediye|tahmin|artis/.test(n(x)); })[0];
    return g ? g.kod : null;
  };
  D.kategoriler = function (ds, lvl, dets) {
    var out = [], ozel = ((ds.kategoriler || {})[lvl]) || {};
    if (lvl === 'il') {
      out.push({ key: 'bolge', ad: 'Bölge', deger: function (i) { return D.iller[i].bolge + ' Bölgesi'; } });
      out.push({ key: 'bs', ad: 'Büyükşehir', sira: ['Büyükşehir', 'Büyükşehir olmayan'], deger: function (i) { return BUYUKSEHIR.indexOf(i + 1) >= 0 ? 'Büyükşehir' : 'Büyükşehir olmayan'; } });
      var nk = D.nufusKod(ds, 'il'), ys = nk ? D.years(ds, nk) : [];
      if (ys.length) { var a = D.values(ds, nk, ys[ys.length - 1]); out.push({ key: 'ns', ad: 'Nüfus büyüklüğü (' + ys[ys.length - 1] + ')', sira: IL_NS.map(function (x) { return x[1]; }), deger: function (i) { return sinif(a[i], IL_NS); } }); }
      Object.keys(ozel).forEach(function (ad, k) { out.push({ key: 'o' + k, ad: ad, deger: function (i) { var v = ozel[ad][i + 1]; return v == null || v === '' ? null : String(v); } }); });
    } else {
      out.push({ key: 'il', ad: 'İl', deger: function (k) { var x = D.ilceByKod[k]; return x ? D.byKod[x.plaka].ad : null; } });
      out.push({ key: 'mz', ad: 'İlçe türü', sira: ['İl merkezi', 'Diğer ilçeler'], deger: function (k) { var x = D.ilceByKod[k]; return x ? (x.merkez ? 'İl merkezi' : 'Diğer ilçeler') : null; } });
      out.push({ key: 'bs', ad: 'Büyükşehir', sira: ['Büyükşehir ilçesi', 'Büyükşehir olmayan ilin ilçesi'], deger: function (k) { var x = D.ilceByKod[k]; return x ? (BUYUKSEHIR.indexOf(x.plaka) >= 0 ? 'Büyükşehir ilçesi' : 'Büyükşehir olmayan ilin ilçesi') : null; } });
      var ink = D.nufusKod(ds, 'ilce');
      var nv = function (k) { var x = D.ilceByKod[k], d = x && dets && dets[x.plaka]; if (!d) return null; var y = D.ilceYears(d, ink); return y.length ? (D.ilceVals(d, ink, y[y.length - 1]) || {})[k] : null; };
      if (ink) out.push({ key: 'ns', ad: 'Nüfus büyüklüğü', sira: ILCE_NS.map(function (x) { return x[1]; }), deger: function (k) { return sinif(nv(k), ILCE_NS); } });
      Object.keys(ozel).forEach(function (ad, j) { out.push({ key: 'o' + j, ad: ad, deger: function (k) { var v = ozel[ad][k]; return v == null || v === '' ? null : String(v); } }); });
    }
    return out;
  };
  /* Bir kategorinin değerleri ve üyeleri: [{ deger, ids }] */
  D.kategoriGruplari = function (kat, ids) {
    var m = {}, ord = [];
    ids.forEach(function (id) { var v = kat.deger(id); if (v == null) return; if (!m[v]) { m[v] = []; ord.push(v); } m[v].push(id); });
    if (kat.sira) ord.sort(function (a, b) { return kat.sira.indexOf(a) - kat.sira.indexOf(b); });
    else ord.sort(function (a, b) { return String(a).localeCompare(String(b), 'tr', { numeric: true }); });
    return ord.map(function (v) { return { deger: v, ids: m[v] }; });
  };

  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) d[i] = [i];
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }

  /* ------------------------------------------------------------------
     Nüfusa oranlama (28.12.2026)
     Sayım ve tutar türündeki (toplanabilir) göstergeler, aynı yılın nüfusuna bölünür: kişi başına,
     1.000 ya da 100.000 kişide. Oranlama veriye erişilen üç ortak noktada yapılır (D.values, D.ilceVals,
     D.turkiye), böylece haritalar, profiller, sıralamalar, karşılaştırmalar ve raporlar aynı değeri görür.
     Yüzde, binde, endeks, yaş, yıl, sıra gibi zaten oran ya da ölçek olan göstergeler ve nüfusun kendisi
     oranlanmaz. Nüfus verisi o yıl yoksa en yakın yıl (en çok 3 yıl uzak) kullanılır.
     Açıkken uygun göstergelerin birimi geçici olarak "… / 1.000 kişi" olur ve toplanabilir sayılmaz
     (bölge değerleri toplam yerine nüfus ağırlıklı hesaplanır); kapatılınca özgün değerler geri gelir.
     ------------------------------------------------------------------ */
  var ORAN = { k: 0, ds: null, nk: null, nki: null, igBy: {}, onb: new Map(), ionb: new WeakMap() };
  var ORAN_DIS = /^(%|‰|yüzde|binde|endeks|yaş|yıl|gün|ay|saat|sıra|kademe|puan|°c|oran|katsayı|kişi\/km²|kişi\/km2|km²\/kişi|tl\/m²)$/i;
  var valuesHam = D.values, yearsHam = D.years, turkiyeHam = D.turkiye;
  var ilceValsHam = D.ilceVals, ilceYearsHam = D.ilceYears, ilceIlDegeriHam = D.ilceIlDegeri;
  D.ORAN_SECENEK = [[0, 'Ham değer'], [1, 'Kişi başına'], [1000, '1.000 kişide'], [100000, '100.000 kişide']];
  function oranEk(k) { return k === 1 ? 'kişi başına' : k === 1000 ? '1.000 kişide' : '100.000 kişide'; }
  /* Gösterge oranlanabilir mi (seçimden bağımsız; özgün tanıma bakar) */
  D.oranlanabilir = function (g) {
    if (!g) return false;
    var h = g._ham || g;
    return !!h.toplanabilir && !g.pay_dagilim && !g.formul && !g.turetilmis && g.kod !== ORAN.nk && g.kod !== ORAN.nki &&
      !ORAN_DIS.test(String(h.birim || '').trim()) && !/oranı?$|oranı \(|payı?$|yoğunluğu|ortalaması?$|başına/i.test(g.ad || '');
  };
  D.oranlaniyor = function (g) { return !!ORAN.k && !!g && !!g._ham; };
  D.oranK = function () { return ORAN.k; };
  D.oranEtiket = function () { return ORAN.k ? oranEk(ORAN.k) : ''; };
  function enYakin(ys, y) {
    var b = null; for (var i = 0; i < ys.length; i++) if (b == null || Math.abs(ys[i] - y) < Math.abs(b - y) || (Math.abs(ys[i] - y) === Math.abs(b - y) && ys[i] < b)) b = ys[i];
    return b != null && Math.abs(b - y) <= 3 ? b : null;
  }
  function popIl(ds, y) { var py = enYakin(yearsHam(ds, ORAN.nk), +y); return py == null ? null : valuesHam(ds, ORAN.nk, py); }
  function popTr(ds, y) {
    var py = enYakin(yearsHam(ds, ORAN.nk), +y); if (py == null) return null;
    var t = ((ds.turkiye || {})[ORAN.nk] || {})[py]; if (t != null) return t;
    var a = valuesHam(ds, ORAN.nk, py), s = 0, n = 0; (a || []).forEach(function (v) { if (v != null) { s += v; n++; } });
    return n === 81 ? s : null;
  }
  function popIlce(det, y) { var py = enYakin(ilceYearsHam(det, ORAN.nki), +y); return py == null ? null : ilceValsHam(det, ORAN.nki, py); }

  /* Oranlamayı hazırlar: veri seti ve il/ilçe nüfus göstergelerinin kodları */
  D.oranHazirla = function (ds, nk, nki) {
    ORAN.ds = ds; ORAN.nk = nk; ORAN.nki = nki; ORAN.igBy = {};
    (ds.ilce_gostergeler || []).forEach(function (g) { ORAN.igBy[g.kod] = g; });
  };
  /* Seçimi uygular: 0 (ham), 1, 1000 ya da 100000. Uygun göstergelerin birimi geçici olarak değişir. */
  D.oranAyarla = function (k) {
    k = [0, 1, 1000, 100000].indexOf(+k) >= 0 ? +k : 0;
    var ds = ORAN.ds; if (!ds || (k && !ORAN.nk)) k = 0;
    ORAN.k = k; ORAN.onb = new Map(); ORAN.ionb = new WeakMap();
    if (!ds) return k;
    ds.gostergeler.concat(ds.ilce_gostergeler || []).forEach(function (g) {
      if (g._ham) { g.birim = g._ham.birim; g.ondalik = g._ham.ondalik; g.toplanabilir = g._ham.toplanabilir; delete g._ham; }
      if (!k || !D.oranlanabilir(g)) return;
      g._ham = { birim: g.birim, ondalik: g.ondalik, toplanabilir: g.toplanabilir };
      g.birim = (g.birim ? g.birim + ' ' : '') + '(' + oranEk(k) + ')';
      g.ondalik = null; g.toplanabilir = false;
    });
    return k;
  };

  D.values = function (ds, kod, yil) {
    var a = valuesHam(ds, kod, yil);
    if (!a || !ORAN.k || ds !== ORAN.ds) return a;
    var g = ds.byKod && ds.byKod[kod]; if (!g || !g._ham) return a;
    var key = kod + '|' + yil; if (ORAN.onb.has(key)) return ORAN.onb.get(key);
    var p = popIl(ds, yil), out = null;
    if (p) { out = new Array(81); for (var i = 0; i < 81; i++) out[i] = a[i] != null && p[i] > 0 ? a[i] / p[i] * ORAN.k : null; }
    ORAN.onb.set(key, out); return out;
  };
  D.years = function (ds, kod) {
    var ys = yearsHam(ds, kod);
    if (!ORAN.k || ds !== ORAN.ds) return ys;
    var g = ds.byKod && ds.byKod[kod]; if (!g || !g._ham) return ys;
    var pys = yearsHam(ds, ORAN.nk); return ys.filter(function (y) { return enYakin(pys, y) != null; });
  };
  D.turkiye = function (ds, g, yil) {
    if (!ORAN.k || !g || !g._ham || ds !== ORAN.ds) return turkiyeHam(ds, g, yil);
    var t = ((ds.turkiye || {})[g.kod] || {})[yil];
    if (t == null) {
      var a = valuesHam(ds, g.kod, yil), s = 0, n = 0; (a || []).forEach(function (v) { if (v != null) { s += v; n++; } });
      if (n === 81 || (g.eksik_sifir && n)) t = s;
    }
    var p = popTr(ds, yil);
    return t != null && p > 0 ? { v: t / p * ORAN.k, tur: 'oran' } : null;
  };
  D.ilceVals = function (det, kod, yil) {
    var m = ilceValsHam(det, kod, yil);
    if (!m || !ORAN.k || !ORAN.nki) return m;
    var g = ORAN.igBy[kod]; if (!g || !g._ham) return m;
    var c = ORAN.ionb.get(det); if (!c) { c = {}; ORAN.ionb.set(det, c); }
    var key = kod + '|' + yil; if (key in c) return c[key];
    var p = popIlce(det, yil), out = null;
    if (p) { out = {}; Object.keys(m).forEach(function (ik) { if (m[ik] != null && p[ik] > 0) out[ik] = m[ik] / p[ik] * ORAN.k; }); }
    c[key] = out; return out;
  };
  D.ilceYears = function (det, kod) {
    var ys = ilceYearsHam(det, kod);
    if (!ORAN.k || !ORAN.nki) return ys;
    var g = ORAN.igBy[kod]; if (!g || !g._ham) return ys;
    var pys = ilceYearsHam(det, ORAN.nki); return ys.filter(function (y) { return enYakin(pys, y) != null; });
  };
  /* İl düzeyi değer (ilçelerden): oranlıyken ilçe toplamı / ilçe nüfusu toplamı */
  D.ilceIlDegeri = function (det, g, yil) {
    if (!ORAN.k || !g || !g._ham) return ilceIlDegeriHam(det, g, yil);
    var m = ilceValsHam(det, g.kod, yil), p = popIlce(det, yil); if (!m || !p) return null;
    var s = 0, ps = 0, n = 0; Object.keys(m).forEach(function (ik) { if (m[ik] != null && p[ik] > 0) { s += m[ik]; ps += p[ik]; n++; } });
    return n && ps > 0 ? { v: s / ps * ORAN.k, tur: 'oran', n: n } : null;
  };

  /* Kişi başı yardımcıları (asistan ve sıralamalar için): genel "Değerler" seçiminden bağımsız,
     her zaman ham değeri nüfusa böler. Gösterge zaten oranlanmış gösteriliyorsa (seçim açık) false döner. */
  D.kbUygun = function (g) { return D.oranlanabilir(g) && !D.oranlaniyor(g) && !!ORAN.nk; };
  D.kbEk = oranEk;
  D.kbIl = function (ds, kod, yil, k) {
    var a = valuesHam(ds, kod, yil), p = popIl(ds, yil); if (!a || !p) return null;
    var out = new Array(81); for (var i = 0; i < 81; i++) out[i] = a[i] != null && p[i] > 0 ? a[i] / p[i] * k : null; return out;
  };
  D.kbTr = function (ds, g, yil, k) {
    var t = turkiyeHam(ds, g, yil), p = popTr(ds, yil);
    return t && t.tur === 'toplam' && p > 0 ? { v: t.v / p * k, tur: 'oran' } : null;
  };
  D.kbIlce = function (det, kod, yil, k) {
    var m = ilceValsHam(det, kod, yil), p = popIlce(det, yil); if (!m || !p) return null;
    var out = {}; Object.keys(m).forEach(function (ik) { if (m[ik] != null && p[ik] > 0) out[ik] = m[ik] / p[ik] * k; }); return out;
  };
  D.kbIlceNufus = function (det, yil) { return ORAN.nki ? popIlce(det, yil) : null; };
  D.ilceValsHam = function (det, kod, yil) { return ilceValsHam(det, kod, yil); };
  D.valuesHam = function (ds, kod, yil) { return valuesHam(ds, kod, yil); };
  D.ilceYearsHam = function (det, kod) { return ilceYearsHam(det, kod); };
  /* Ölçek: kişi başı değer 1'in üstündeyse kişi başına, değilse 1.000 ya da 100.000 kişide */
  D.kbOlcek = function (ornek) { return ornek == null ? 1000 : ornek >= 1 ? 1 : ornek * 1000 >= 1 ? 1000 : 100000; };

  D.NF = NF;
  root.VK = D;
  if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
