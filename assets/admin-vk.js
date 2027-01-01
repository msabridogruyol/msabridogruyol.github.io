/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Yönetim paneli — Veri Köprüsü sekmesi
   Excel yükleme ve doğrulama, şablon/dışa aktarma, Dünya Bankası verisi, yayınlama. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var VK = window.VK, A = function () { return window.ADM; };
  function esc(s) { return A().esc(s); }
  function nf(v, d) { return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: d == null ? 1 : d }).format(v); }

  var S = { live: null, liveAt: null, parsed: null, wb: null, map: null };

  /* ------------------------------------------------------------------
     Yardımcılar: harita, SheetJS
     ------------------------------------------------------------------ */
  function loadMap() {
    if (S.map) return Promise.resolve(S.map);
    return Promise.all([fetch('veri-koprusu/assets/tr-iller.json').then(function (r) { return r.json(); }), fetch('veri-koprusu/assets/ilceler.json').then(function (r) { return r.json(); })])
      .then(function (m) { S.map = m[0]; VK.init(m[0]); VK.initIlce(m[1]); return m[0]; });
  }
  /* İl başına ayrıntı satırları (id = 100 + plaka) */
  function loadDetails() {
    return A().api('vk_dataset?select=id,data&id=gt.100').then(function (r) { return r.json(); }).then(function (rows) {
      var o = {}; rows.forEach(function (x) { o[x.id - 100] = x.data; }); return o;
    });
  }
  var xlsxP = null;
  function loadXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (xlsxP) return xlsxP;
    xlsxP = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'assets/vendor/xlsx.full.min.js';
      s.onload = function () { res(window.XLSX); }; s.onerror = function () { xlsxP = null; rej(new Error('Excel kütüphanesi yüklenemedi')); };
      document.head.appendChild(s);
    });
    return xlsxP;
  }

  /* ------------------------------------------------------------------
     Açılış: yayındaki veri
     ------------------------------------------------------------------ */
  var opened = false;
  function open() {
    if (opened) return; opened = true;
    loadMap().then(loadLive).then(function () { renderWB(); return autoLoad(); });
    loadXLSX().catch(function () {});
  }
  function loadLive() {
    return A().api('vk_dataset?select=data,updated_at&id=eq.1').then(function (r) { return r.json(); }).then(function (rows) {
      var d = rows[0] ? rows[0].data : null;
      S.liveAt = rows[0] ? rows[0].updated_at : null;
      S.liveParca = d && d.parcalar ? d.parcalar.slice() : [];
      if (!d || !S.liveParca.length) return d;
      return A().api('vk_dataset?select=id,data&id=in.(' + S.liveParca.join(',') + ')').then(function (r) { return r.json(); })
        .then(function (ps) { return VK.birlestir(d, ps); });
    }).then(function (d) {
      S.live = d;
      renderStatus();
    }).catch(function (e) {
      if (e.message === '401') return;
      $('vk-status').textContent = 'Yayındaki veri okunamadı: ' + e.message + '. Kurulum SQL dosyasının güncel sürümünü çalıştırdığınızdan emin olun.';
    });
  }
  function summary(ds) {
    var p = VK.prepare(ds || {}), yrs = [], temalar = {};
    p.gostergeler.forEach(function (g) { temalar[g.kategori || 'Genel'] = 1; yrs = yrs.concat(VK.years(p, g.kod)); });
    return { tema: Object.keys(temalar).length, gosterge: p.gostergeler.length, oran: p.gostergeler.filter(function (g) { return g.formul; }).length,
      y0: yrs.length ? Math.min.apply(null, yrs) : null, y1: yrs.length ? Math.max.apply(null, yrs) : null, iliski: (p.iliskiler || []).length,
      dunya: ds && ds.dunya && ds.dunya.gostergeler ? ds.dunya.gostergeler.length : 0,
      ilceG: ds && ds.ilce_gostergeler ? ds.ilce_gostergeler.length : 0,
      detayIl: ds && ds.detay ? Object.keys(ds.detay).length : 0,
      koy: ds && ds.detay ? Object.keys(ds.detay).reduce(function (a, k) { return a + (ds.detay[k].koy || 0); }, 0) : 0 };
  }
  function renderStatus() {
    var s = summary(S.live);
    $('vk-status').textContent = S.live ? 'Son yayın: ' + A().fmtDate(new Date(S.liveAt)) + '.' : 'Henüz veri yayınlanmadı. Sayfa yedek veriden açılıyor.';
    var k = [['Tema', s.tema || '—', ''], ['Gösterge', s.gosterge || '—', s.oran ? s.oran + ' tanesi formülle hesaplanan oran' : ''], ['Yıl aralığı', s.y0 ? s.y0 + '–' + s.y1 : '—', ''], ['Tanımlı ilişki', s.iliski || '—', 'Otomatik yorumlar için'], ['İlçe ve köy', s.detayIl ? s.detayIl + ' il' : '—', s.detayIl ? s.ilceG + ' ilçe göstergesi' + (s.koy ? ', ' + nf(s.koy, 0) + ' köy' : '') : 'İlçe sayfalarıyla eklenir'], ['Dünya göstergesi', s.dunya || '—', 'Dünya Bankası']];
    $('vk-kpis').innerHTML = k.map(function (x) { return '<div class="kpi"><p class="kpi__l">' + x[0] + '</p><p class="kpi__v">' + esc(x[1]) + '</p><p class="kpi__s">' + esc(x[2]) + '</p></div>'; }).join('');
  }

  /* ------------------------------------------------------------------
     Excel: şablon ve dışa aktarma
     ------------------------------------------------------------------ */
  var YON_TXT = { yuksek_iyi: 'Yüksek iyi', dusuk_iyi: 'Düşük iyi', notr: 'Nötr' };
  var GUIDE = [
    ['Veri Köprüsü veri dosyası — nasıl kullanılır'],
    [''],
    ['1. "Göstergeler" sayfasına her gösterge için bir satır ekleyin. Kod: küçük harf, rakam ve alt çizgi (ör. ogrenci_sayisi).'],
    ['2. Her gösterge için, adı göstergenin KODU olan ayrı bir sayfa açın. A sütunu Plaka, B sütunu İl, sonraki sütunlar yıllar (2019, 2020…).'],
    ['   İl adları "Afyon", "K.Maraş", "İçel" gibi yazımlarla da tanınır. Plaka girilirse ad kontrol edilmez.'],
    ['   Türkiye için resmi değer varsa son satıra İl = "Türkiye" yazın. Yoksa toplanabilir göstergelerde il toplamı, diğerlerinde il ortalaması kullanılır.'],
    ['   Boş hücre ya da "-" veri yok demektir. 1.234,5 ve 1234.5 biçimlerinin ikisi de okunur.'],
    ['3. Oranlar için sayfa açmanıza gerek yok: "Formül" sütununa ör. kutuphane_sayisi / ogrenci_sayisi * 1000 yazın.'],
    ['4. "İlişkiler" sayfasında birlikte yorumlanacak gösterge çiftlerini yazın (ör. ogrenci_sayisi ile kutuphane_sayisi). Sistem ters yönlü hareketleri otomatik yorumlar.'],
    ['5. "Temalar" sayfası isteğe bağlıdır: tema açıklaması, renk (#2a78d6) ve simge (egitim, saglik, nufus, ekonomi, kultur, cevre, istihdam, sosyal, ulasim).'],
    ['6. Yorum yönü: "Yüksek iyi" (ör. okullaşma), "Düşük iyi" (ör. işsizlik) ya da "Nötr" (ör. nüfus). Sıralama ve otomatik yorumlar buna göre yapılır.'],
    [''],
    ['İLÇE VERİSİ'],
    ['7. "Göstergeler" sayfasında "Düzey" sütununa İlçe yazın. İlçe göstergesinin sayfa adı ilce_ ile başlar (ör. ilce_nufus).'],
    ['   Sayfada A sütunu İl, B sütunu İlçe, sonraki sütunlar yıllar. Merkez ilçe için "Merkez" yazın. Yalnızca verisi olan illeri doldurmanız yeterli.'],
    ['   İsterseniz bir ilin altına İlçe = "Toplam" satırı ekleyin; panel ilçelerin toplamını bu satırla karşılaştırır.'],
    ['   Yüzölçümü için kodu "yuzolcumu" olan bir ilçe göstergesi ekleyin; eklemezseniz haritadan hesaplanan yaklaşık değer kullanılır.'],
    ['   İlçe formüllerinde "alan" yüzölçümü (km²) anlamına gelir: ör. nüfus yoğunluğu için  nufus / alan'],
    [''],
    ['KATEGORİLER (isteğe bağlı)'],
    ['9. "Kategoriler" sayfasında A sütunu İl, B sütunu İlçe, sonraki her sütun bir kategori (ör. SEGE kademesi, Kalkınma ajansı bölgesi).'],
    ['   İlçe boş bırakılırsa satır ilin kategorisidir. Bölge, büyükşehir ve nüfus büyüklüğü kategorileri sistemde hazır; yazmanıza gerek yok.'],
    [''],
    ['KÖY VERİSİ'],
    ['8. "Köyler" sayfası: İl, İlçe, Köy, Tür (Köy / Mahalle / Belde, isteğe bağlı) ve alan sütunları.'],
    ['   Yıllara göre değişen alanlarda başlığa yılı ekleyin: "nufus 2022", "nufus 2023". Yılsız alanlar tek değerdir: "rakim", "hane".'],
    ['   "Köy alanları" sayfasında her alanın adını, birimini ve ondalığını yazın. "Gizle (5 altı)" Evet ise 5\'ten küçük değerler sitede "<5" görünür.'],
    [''],
    ['Dosyayı yönetim panelindeki Veri Köprüsü sekmesine sürükleyin; panel hataları hücre adresiyle gösterir.']
  ];
  function ilRows(get, years) {
    return VK.iller.map(function (il, i) { return [il.kod, il.ad].concat(years.map(function (y) { var v = get(y, i); return v == null ? null : v; })); });
  }
  function buildWorkbook(ds, blank, det) {
    var X = window.XLSX, wb = X.utils.book_new(), aoa = X.utils.aoa_to_sheet;
    var gu = aoa(GUIDE); gu['!cols'] = [{ wch: 130 }]; X.utils.book_append_sheet(wb, gu, 'Nasıl kullanılır');
    var tem = [['Tema', 'Açıklama', 'Renk', 'Simge']].concat((ds.temalar || []).map(function (t) { return [t.ad, t.aciklama || '', t.renk || '', t.simge || '']; }));
    if (blank) tem.push(['Eğitim', 'Öğrenci, öğretmen ve okul altyapısı.', '', 'egitim']);
    var ts = aoa(tem); ts['!cols'] = [{ wch: 18 }, { wch: 60 }, { wch: 10 }, { wch: 12 }]; X.utils.book_append_sheet(wb, ts, 'Temalar');
    var gh = ['Kod', 'Gösterge adı', 'Tema', 'Birim', 'Kaynak', 'Açıklama', 'Yorum yönü', 'Ondalık', 'Toplanabilir', 'Formül', 'Düzey'];
    var grow = function (g, d) { return [g.kod, g.ad, g.kategori || '', g.birim || '', g.kaynak || '', g.aciklama || '', YON_TXT[g.yon] || 'Nötr', g.ondalik == null ? '' : g.ondalik, g.toplanabilir ? 'Evet' : 'Hayır', g.formul || '', d]; };
    var gs = (ds.gostergeler || []).map(function (g) { return grow(g, 'İl'); }).concat((ds.ilce_gostergeler || []).map(function (g) { return grow(g, 'İlçe'); }));
    if (blank) gs = [['ogrenci_sayisi', 'Öğrenci sayısı', 'Eğitim', 'kişi', 'MEB', '', 'Nötr', 0, 'Evet', '', 'İl'], ['ogretmen_sayisi', 'Öğretmen sayısı', 'Eğitim', 'kişi', 'MEB', '', 'Nötr', 0, 'Evet', '', 'İl'], ['ogretmen_basina_ogrenci', 'Öğretmen başına öğrenci', 'Eğitim', 'öğrenci', '', '', 'Düşük iyi', 1, 'Hayır', 'ogrenci_sayisi / ogretmen_sayisi', 'İl'],
      ['nufus', 'Nüfus', 'Nüfus', 'kişi', 'TÜİK ADNKS', '', 'Nötr', 0, 'Evet', '', 'İlçe'], ['nufus_yogunlugu', 'Nüfus yoğunluğu', 'Nüfus', 'kişi/km²', '', '', 'Nötr', 1, 'Hayır', 'nufus / alan', 'İlçe']];
    var gsh = aoa([gh].concat(gs)); gsh['!cols'] = [{ wch: 24 }, { wch: 34 }, { wch: 14 }, { wch: 10 }, { wch: 18 }, { wch: 30 }, { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 40 }, { wch: 8 }];
    X.utils.book_append_sheet(wb, gsh, 'Göstergeler');
    var rel = [['Gösterge 1 (kod)', 'Gösterge 2 (kod)', 'Not']].concat((ds.iliskiler || []).map(function (r) { return [r.a, r.b, r.not || '']; }));
    if (blank) rel.push(['ogrenci_sayisi', 'ogretmen_sayisi', '']);
    var rs = aoa(rel); rs['!cols'] = [{ wch: 26 }, { wch: 26 }, { wch: 50 }]; X.utils.book_append_sheet(wb, rs, 'İlişkiler');
    var sheets = blank ? [{ kod: 'ogrenci_sayisi' }, { kod: 'ogretmen_sayisi' }] : (ds.gostergeler || []).filter(function (g) { return !g.formul; });
    sheets.forEach(function (g) {
      var years = blank ? [2022, 2023, 2024] : Object.keys((ds.degerler || {})[g.kod] || {}).map(Number).sort();
      var rows = [['Plaka', 'İl'].concat(years)].concat(ilRows(function (y, i) { return blank ? null : ((ds.degerler[g.kod] || {})[y] || [])[i]; }, years));
      var tr = ((ds.turkiye || {})[g.kod]) || {};
      if (!blank && Object.keys(tr).length) rows.push(['', 'Türkiye'].concat(years.map(function (y) { return tr[y] == null ? null : tr[y]; })));
      var sh = aoa(rows); sh['!cols'] = [{ wch: 7 }, { wch: 16 }].concat(years.map(function () { return { wch: 12 }; }));
      X.utils.book_append_sheet(wb, sh, g.kod.slice(0, 31));
    });
    // Kategoriler
    var kat = ds.kategoriler || {}, kIl = Object.keys(kat.il || {}), kIlce = Object.keys(kat.ilce || {}), kAll = kIl.concat(kIlce.filter(function (x) { return kIl.indexOf(x) < 0; }));
    if (blank) kAll = ['SEGE kademesi'];
    var kRows = [['İl', 'İlçe'].concat(kAll)];
    if (blank) { kRows.push(['Afyonkarahisar', '', 3]); kRows.push(['Afyonkarahisar', 'Bolvadin', 4]); }
    else {
      VK.iller.forEach(function (il) { if (kIl.some(function (a) { return kat.il[a][il.kod] != null; })) kRows.push([il.ad, ''].concat(kAll.map(function (a) { var v = (kat.il[a] || {})[il.kod]; return v == null ? null : v; }))); });
      VK.ilceler.forEach(function (x) { if (kIlce.some(function (a) { return kat.ilce[a][x.kod] != null; })) kRows.push([VK.byKod[x.plaka].ad, x.ad].concat(kAll.map(function (a) { var v = (kat.ilce[a] || {})[x.kod]; return v == null ? null : v; }))); });
    }
    if (blank || kAll.length) { var kss = aoa(kRows); kss['!cols'] = [{ wch: 16 }, { wch: 16 }].concat(kAll.map(function () { return { wch: 18 }; })); X.utils.book_append_sheet(wb, kss, 'Kategoriler'); }
    // İlçe sayfaları
    det = det || {};
    var ilceSheets = blank ? [{ kod: 'nufus' }] : (ds.ilce_gostergeler || []).filter(function (g) { return !g.formul; });
    ilceSheets.forEach(function (g) {
      var ys = {}, plakalar = Object.keys(det).map(Number).sort(function (a, b) { return a - b; });
      plakalar.forEach(function (p) { Object.keys(((det[p].ilce || {})[g.kod]) || {}).forEach(function (y) { ys[y] = 1; }); });
      var years = blank ? [2022, 2023, 2024] : Object.keys(ys).map(Number).sort();
      var list = blank ? VK.ilceler : VK.ilceler.filter(function (x) { return plakalar.indexOf(x.plaka) >= 0; });
      var rows = [['İl', 'İlçe'].concat(years)].concat(list.map(function (x) {
        return [VK.byKod[x.plaka].ad, x.ad].concat(years.map(function (y) { var v = blank ? null : ((((det[x.plaka] || {}).ilce || {})[g.kod] || {})[y] || {})[x.kod]; return v == null ? null : v; }));
      }));
      var sh = aoa(rows); sh['!cols'] = [{ wch: 16 }, { wch: 18 }].concat(years.map(function () { return { wch: 12 }; }));
      X.utils.book_append_sheet(wb, sh, ('ilce_' + g.kod).slice(0, 31));
    });
    // Köyler
    var alanlar = blank ? [{ kod: 'nufus', ad: 'Nüfus', birim: 'kişi', ondalik: 0 }, { kod: 'hane', ad: 'Hane sayısı', birim: 'hane', ondalik: 0 }, { kod: 'rakim', ad: 'Rakım', birim: 'm', ondalik: 0 }] : (ds.koy_alanlar || []);
    if (blank || alanlar.length) {
      var ka = aoa([['Kod', 'Alan adı', 'Birim', 'Ondalık', 'Gizle (5 altı)']].concat(alanlar.map(function (a) { return [a.kod, a.ad, a.birim || '', a.ondalik == null ? '' : a.ondalik, a.gizle ? 'Evet' : 'Hayır']; })));
      ka['!cols'] = [{ wch: 16 }, { wch: 26 }, { wch: 10 }, { wch: 8 }, { wch: 14 }]; X.utils.book_append_sheet(wb, ka, 'Köy alanları');
      var koyler = []; Object.keys(det).forEach(function (p) { (det[p].koyler || []).forEach(function (k) { koyler.push(k); }); });
      var heads = [];
      alanlar.forEach(function (a) {
        var ys = {}; koyler.forEach(function (k) { Object.keys((k.d || {})[a.kod] || {}).forEach(function (y) { ys[y] = 1; }); });
        var yl = Object.keys(ys).map(Number).sort();
        if (blank) yl = a.kod === 'nufus' ? [2023, 2024] : [0];
        if (!yl.length) yl = [0];
        yl.forEach(function (y) { heads.push([a.kod, y]); });
      });
      var kr = [['İl', 'İlçe', 'Köy', 'Tür'].concat(heads.map(function (h) { return h[1] ? h[0] + ' ' + h[1] : h[0]; }))];
      koyler.forEach(function (k) {
        var x = VK.ilceByKod[k.ilce]; if (!x) return;
        kr.push([VK.byKod[x.plaka].ad, x.ad, k.ad, k.tur || 'Köy'].concat(heads.map(function (h) { var v = ((k.d || {})[h[0]] || {})[h[1]]; return v == null ? null : v; })));
      });
      var ks = aoa(kr); ks['!cols'] = [{ wch: 16 }, { wch: 16 }, { wch: 24 }, { wch: 9 }].concat(heads.map(function () { return { wch: 12 }; }));
      X.utils.book_append_sheet(wb, ks, 'Köyler');
    }
    return wb;
  }
  $('vk-template').onclick = function () {
    Promise.all([loadMap(), loadXLSX()]).then(function () { window.XLSX.writeFile(buildWorkbook({}, true), 'veri-koprusu-sablon.xlsx'); }).catch(function (e) { A().toast(e.message, true); });
  };
  $('vk-export').onclick = function () {
    if (!S.live) { A().toast('Henüz yayınlanmış veri yok. Boş şablonla başlayın.', true); return; }
    Promise.all([loadMap(), loadXLSX(), loadDetails()]).then(function (r) { window.XLSX.writeFile(buildWorkbook(S.live, false, r[2]), 'veri-koprusu-' + new Date().toISOString().slice(0, 10) + '.xlsx'); }).catch(function (e) { A().toast(e.message, true); });
  };

  /* ------------------------------------------------------------------
     Excel: okuma ve doğrulama
     ------------------------------------------------------------------ */
  var drop = $('vk-drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (e) { var f = e.dataTransfer.files[0]; if (f) readFile(f); });
  $('vk-file').addEventListener('change', function () { if (this.files[0]) readFile(this.files[0]); this.value = ''; });

  function readFile(file) {
    $('vk-file-name').textContent = file.name + ' okunuyor…';
    Promise.all([loadMap(), loadXLSX(), file.arrayBuffer()]).then(function (r) {
      var wb = window.XLSX.read(r[2], { type: 'array' });
      S.parsed = parseWorkbook(wb);
      $('vk-file-name').textContent = file.name;
      renderReport();
    }).catch(function (e) { $('vk-file-name').textContent = 'Dosya okunamadı: ' + e.message; A().toast('Dosya okunamadı: ' + e.message, true); });
  }

  function findSheet(wb, name) {
    var n = VK.norm(name).replace(/ /g, '_');
    return wb.SheetNames.filter(function (s) { return VK.norm(s).replace(/ /g, '_') === n; })[0];
  }
  function rows(wb, sheet) { return window.XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, raw: true, defval: null, blankrows: false }); }
  function cellRef(sheet, r, c) { return "'" + sheet + "'!" + window.XLSX.utils.encode_cell({ r: r, c: c }); }
  function headerMap(head, spec) {
    var out = {};
    (head || []).forEach(function (h, i) {
      var n = VK.norm(h);
      Object.keys(spec).forEach(function (k) { if (out[k] == null && spec[k].some(function (s) { return n === s || n.indexOf(s) === 0; })) out[k] = i; });
    });
    return out;
  }
  function yon(v) { var n = VK.norm(v); if (/yuksek/.test(n)) return 'yuksek_iyi'; if (/dusuk/.test(n)) return 'dusuk_iyi'; return 'notr'; }
  function evet(v) { var n = VK.norm(v); return v === true || v === 1 || /^(evet|e|true|1|var|yes)$/.test(n); }

  function parseWorkbook(wb) {
    var err = [], warn = [], ds = { guncelleme: new Date().toISOString().slice(0, 10), temalar: [], gostergeler: [], degerler: {}, turkiye: {}, iliskiler: [] }, ilceG = [];
    var E = function (m, ref) { err.push({ m: m, ref: ref }); }, W = function (m, ref) { warn.push({ m: m, ref: ref }); };

    // Göstergeler
    var gsName = findSheet(wb, 'Göstergeler');
    if (!gsName) { E('"Göstergeler" adlı sayfa bulunamadı. Şablondaki sayfa adını değiştirmeyin.'); return { ds: ds, err: err, warn: warn }; }
    var gr = rows(wb, gsName), hm = headerMap(gr[0], { kod: ['kod'], ad: ['gosterge adi', 'gosterge', 'ad'], tema: ['tema', 'kategori'], birim: ['birim'], kaynak: ['kaynak'], aciklama: ['aciklama'], yon: ['yorum yonu', 'yon'], ondalik: ['ondalik'], top: ['toplanabilir'], formul: ['formul'], duzey: ['duzey', 'seviye'] });
    if (hm.kod == null || hm.ad == null) { E('"Göstergeler" sayfasının ilk satırında "Kod" ve "Gösterge adı" başlıkları olmalı.', cellRef(gsName, 0, 0)); return { ds: ds, err: err, warn: warn }; }
    var kodlar = {}, ikodlar = {};
    gr.slice(1).forEach(function (r, k) {
      var ri = k + 1, raw = r[hm.kod], ad = r[hm.ad];
      if (raw == null && ad == null) return;
      if (raw == null || String(raw).trim() === '') { E('Kod boş.', cellRef(gsName, ri, hm.kod)); return; }
      var kod = String(raw).trim(), nk = VK.norm(kod).replace(/ /g, '_');
      if (nk !== kod) { W('Kod "' + kod + '" sisteme "' + nk + '" olarak alındı (küçük harf, Türkçe karaktersiz, boşluk yerine alt çizgi).', cellRef(gsName, ri, hm.kod)); kod = nk; }
      if (!/^[a-z_][a-z0-9_]*$/.test(kod)) { E('Kod "' + kod + '" harfle başlamalı; yalnızca harf, rakam ve alt çizgi içermeli.', cellRef(gsName, ri, hm.kod)); return; }
      var dz = hm.duzey != null && r[hm.duzey] != null ? VK.norm(r[hm.duzey]) : '', isIlce = /^ilce/.test(dz);
      if (dz && !isIlce && !/^il$/.test(dz)) W('"' + kod + '" için düzey "' + r[hm.duzey] + '" anlaşılamadı; İl kabul edildi (İl ya da İlçe yazın).', cellRef(gsName, ri, hm.duzey));
      var bag = isIlce ? ikodlar : kodlar;
      if (bag[kod]) { E('Kod "' + kod + '" ' + (isIlce ? 'ilçe' : 'il') + ' düzeyinde iki kez kullanılmış.', cellRef(gsName, ri, hm.kod)); return; }
      if (isIlce && kod === 'alan') { E('"alan" kodu ayrılmıştır (formüllerde yüzölçümü anlamına gelir); başka bir kod seçin.', cellRef(gsName, ri, hm.kod)); return; }
      bag[kod] = 1;
      if (!ad) E('"' + kod + '" için gösterge adı boş.', cellRef(gsName, ri, hm.ad));
      var tema = hm.tema != null && r[hm.tema] ? String(r[hm.tema]).trim() : '';
      if (!tema) { W('"' + kod + '" için tema yazılmamış; "Genel" temasına alındı.', cellRef(gsName, ri, hm.tema == null ? 2 : hm.tema)); tema = 'Genel'; }
      var g = { kod: kod, ad: String(ad || kod).trim(), kategori: tema, birim: hm.birim != null && r[hm.birim] != null ? String(r[hm.birim]).trim() : '',
        kaynak: hm.kaynak != null && r[hm.kaynak] != null ? String(r[hm.kaynak]).trim() : '', aciklama: hm.aciklama != null && r[hm.aciklama] != null ? String(r[hm.aciklama]).trim() : '',
        yon: hm.yon != null ? yon(r[hm.yon]) : 'notr', toplanabilir: hm.top != null ? evet(r[hm.top]) : false };
      if (hm.ondalik != null && r[hm.ondalik] != null && r[hm.ondalik] !== '') { var od = parseInt(r[hm.ondalik], 10); if (od >= 0 && od <= 4) g.ondalik = od; else W('"' + kod + '" için ondalık 0–4 arasında olmalı; otomatik seçilecek.', cellRef(gsName, ri, hm.ondalik)); }
      if (hm.formul != null && r[hm.formul]) { g.formul = String(r[hm.formul]).trim(); g._fref = cellRef(gsName, ri, hm.formul); }
      (isIlce ? ilceG : ds.gostergeler).push(g);
    });
    if (!ds.gostergeler.length) E('"Göstergeler" sayfasında il düzeyinde gösterge yok.');

    // Formüller
    var kl = ds.gostergeler.map(function (g) { return g.kod; });
    ds.gostergeler.forEach(function (g) {
      if (!g.formul) return;
      try { VK.compile(g.formul, kl); if (g.toplanabilir) { W('"' + g.kod + '" formülle hesaplandığı için toplanabilir sayılmaz.', g._fref); g.toplanabilir = false; } }
      catch (e) { E(g.kod + ': ' + e.message, g._fref); }
      delete g._fref;
    });

    // Veri sayfaları
    ds.gostergeler.forEach(function (g) {
      if (g.formul) return;
      var sn = findSheet(wb, g.kod);
      if (sn && /^ilce_/.test(VK.norm(sn).replace(/ /g, '_')) && !/^ilce_/.test(g.kod)) sn = null;
      if (!sn) { E('"' + g.kod + '" için veri sayfası yok. Sayfa adı göstergenin kodu olmalı ("' + g.kod + '") ya da Formül sütunu doldurulmalı.'); return; }
      var rr = rows(wb, sn), hi = -1;
      for (var i = 0; i < Math.min(rr.length, 10); i++) if ((rr[i] || []).some(function (c) { return /^\s*(19|20)\d{2}\s*$/.test(String(c == null ? '' : c)); })) { hi = i; break; }
      if (hi < 0) { E('"' + sn + '" sayfasında yıl başlıkları (ör. 2023) bulunamadı.', cellRef(sn, 0, 2)); return; }
      var head = rr[hi], ycols = [], pc = null, ic = null;
      head.forEach(function (h, c) {
        var s = String(h == null ? '' : h).trim(), n = VK.norm(s);
        if (/^(19|20)\d{2}$/.test(s)) ycols.push([c, +s]);
        else if (pc == null && /^(plaka|plaka kodu|il kodu|kod)$/.test(n)) pc = c;
        else if (ic == null && /^(il|il adi|sehir|il ad)$/.test(n)) ic = c;
      });
      if (pc == null && ic == null) { if (ycols[0] && ycols[0][0] >= 2) { pc = 0; ic = 1; } else ic = 0; W('"' + sn + '" sayfasında "Plaka"/"İl" başlığı bulunamadı; ilk sütunlar il bilgisi kabul edildi.', cellRef(sn, hi, 0)); }
      var vals = {}, tr = {}, seen = {};
      ycols.forEach(function (yc) { vals[yc[1]] = new Array(81).fill(null); });
      rr.slice(hi + 1).forEach(function (r, k) {
        var ri = hi + 1 + k, pl = pc != null ? r[pc] : null, ad = ic != null ? r[ic] : null;
        if ((pl == null || pl === '') && (ad == null || ad === '')) return;
        var m = VK.matchIl(pl, ad);
        if (!m.il && !m.turkiye) {
          var rf = cellRef(sn, ri, ic != null ? ic : pc);
          if (pl != null && pl !== '' && !(+pl >= 1 && +pl <= 81)) E('Plaka "' + pl + '" geçersiz (1–81 olmalı).', rf);
          else E('"' + ad + '" il olarak tanınmadı' + (m.oneriler ? '. Şunlardan biri mi: ' + m.oneriler.join(', ') + '?' : '.'), rf);
          return;
        }
        if (m.il && pl != null && pl !== '' && ad && VK.norm(ad) !== VK.norm(m.il.ad)) {
          var chk = VK.matchIl('', ad);
          if (chk.il && chk.il !== m.il) W('Plaka ' + pl + ' ' + m.il.ad + ' iline ait, ama ad "' + ad + '" yazılmış. Plaka esas alındı.', cellRef(sn, ri, ic));
        }
        if (m.il) { if (seen[m.il.kod]) { E(m.il.ad + ' iki kez yazılmış (satır ' + (seen[m.il.kod] + 1) + ' ve ' + (ri + 1) + ').', cellRef(sn, ri, ic != null ? ic : pc)); return; } seen[m.il.kod] = ri; }
        ycols.forEach(function (yc) {
          var p = VK.parseNum(r[yc[0]]);
          if (p.err) { E('"' + r[yc[0]] + '" sayı olarak okunamadı.', cellRef(sn, ri, yc[0])); return; }
          if (m.turkiye) { if (p.v != null) tr[yc[1]] = p.v; } else vals[yc[1]][m.il.kod - 1] = p.v;
        });
      });
      var missing = VK.iller.filter(function (il) { return !seen[il.kod]; });
      if (missing.length && missing.length < 81) W('"' + sn + '": ' + missing.length + ' il yok (' + missing.slice(0, 6).map(function (x) { return x.ad; }).join(', ') + (missing.length > 6 ? '…' : '') + '). Bu iller haritada "veri yok" görünür.');
      var out = {};
      Object.keys(vals).forEach(function (y) {
        var n = vals[y].filter(function (v) { return v != null; }).length;
        if (!n) { W('"' + sn + '" sayfasında ' + y + ' sütunu boş; yok sayıldı.'); return; }
        // Olağandışı değer kontrolü
        var st = VK.stats(vals[y]);
        if (st && st.n >= 10) {
          var iqr = st.q3 - st.q1, hiL = st.q3 + 8 * iqr, loL = st.q1 - 8 * iqr;
          vals[y].forEach(function (v, i) { if (iqr > 0 && v != null && (v > hiL || v < loL) && !g.toplanabilir) W('"' + sn + '" ' + y + ': ' + VK.iller[i].ad + ' değeri (' + nf(v, 2) + ') diğer illerden çok farklı. Birim ya da virgül hatası olabilir.'); });
        }
        out[y] = vals[y];
      });
      if (!Object.keys(out).length) { E('"' + sn + '" sayfasında hiç sayı yok.'); return; }
      ds.degerler[g.kod] = out;
      if (Object.keys(tr).length) ds.turkiye[g.kod] = tr;
    });

    // Temalar (isteğe bağlı)
    var tn = findSheet(wb, 'Temalar');
    if (tn) {
      var trr = rows(wb, tn), th = headerMap(trr[0], { ad: ['tema'], aciklama: ['aciklama'], renk: ['renk'], simge: ['simge'] });
      trr.slice(1).forEach(function (r, k) {
        if (th.ad == null || !r[th.ad]) return;
        var t = { ad: String(r[th.ad]).trim() };
        if (th.aciklama != null && r[th.aciklama]) t.aciklama = String(r[th.aciklama]).trim();
        if (th.renk != null && r[th.renk]) { var rc = String(r[th.renk]).trim(); if (/^#[0-9a-f]{6}$/i.test(rc)) t.renk = rc; else W('Renk "' + rc + '" #RRGGBB biçiminde olmalı; otomatik renk kullanılacak.', cellRef(tn, k + 1, th.renk)); }
        if (th.simge != null && r[th.simge]) t.simge = VK.norm(r[th.simge]);
        if (!ds.gostergeler.some(function (g) { return g.kategori === t.ad; })) W('"' + t.ad + '" temasında gösterge yok; sitede görünmeyecek.', cellRef(tn, k + 1, th.ad));
        ds.temalar.push(t);
      });
    }

    // İlişkiler (isteğe bağlı)
    var rn = findSheet(wb, 'İlişkiler');
    if (rn) {
      rows(wb, rn).slice(1).forEach(function (r, k) {
        if (!r[0] && !r[1]) return;
        var a = VK.norm(r[0]).replace(/ /g, '_'), b = VK.norm(r[1]).replace(/ /g, '_');
        if (!kodlar[a] || !kodlar[b]) { E('İlişkideki kod bulunamadı: ' + (!kodlar[a] ? r[0] : r[1]) + '.', cellRef(rn, k + 1, !kodlar[a] ? 0 : 1)); return; }
        ds.iliskiler.push({ a: a, b: b, not: r[2] ? String(r[2]).trim() : '' });
      });
    }

    // Kategoriler (isteğe bağlı): İl, İlçe (boşsa il kategorisi), sonraki sütunlar kategori adları
    var kn2 = findSheet(wb, 'Kategoriler');
    if (kn2) {
      var kr2 = rows(wb, kn2), kh = kr2[0] || [], ci = null, cc = null, cp = null, cats = [];
      kh.forEach(function (h, i) { var n = VK.norm(h); if (!n) return; if (ci == null && /^(il|il adi)$/.test(n)) ci = i; else if (cp == null && /^(plaka|il kodu)$/.test(n)) cp = i; else if (cc == null && /^(ilce|ilce adi)$/.test(n)) cc = i; else cats.push([i, String(h).trim()]); });
      if ((ci == null && cp == null) || !cats.length) E('"Kategoriler" sayfasının ilk satırında "İl" (ya da "Plaka") ve en az bir kategori başlığı olmalı.', cellRef(kn2, 0, 0));
      else {
        ds.kategoriler = { il: {}, ilce: {} };
        kr2.slice(1).forEach(function (r, k) {
          var ri = k + 1, ia = ci != null ? r[ci] : null, pl = cp != null ? r[cp] : null, ca = cc != null ? r[cc] : null;
          if ((ia == null || ia === '') && (pl == null || pl === '')) return;
          var mi = VK.matchIl(pl, ia);
          if (!mi.il) { E('"' + (ia || pl) + '" il olarak tanınmadı' + (mi.oneriler ? '. Şunlardan biri mi: ' + mi.oneriler.join(', ') + '?' : '.'), cellRef(kn2, ri, ci != null ? ci : cp)); return; }
          var lvl = 'il', id = mi.il.kod;
          if (ca != null && String(ca).trim() !== '') {
            var mc = VK.matchIlce(mi.il.kod, ca);
            if (!mc.ilce) { E('"' + ca + '" ' + mi.il.ad + ' ilçesi olarak tanınmadı' + (mc.oneriler ? '. Şunlardan biri mi: ' + mc.oneriler.join(', ') + '?' : '.'), cellRef(kn2, ri, cc)); return; }
            lvl = 'ilce'; id = mc.ilce.kod;
          }
          cats.forEach(function (c) { var v = r[c[0]]; if (v == null || String(v).trim() === '') return; (ds.kategoriler[lvl][c[1]] = ds.kategoriler[lvl][c[1]] || {})[id] = String(v).trim(); });
        });
        ['il', 'ilce'].forEach(function (l) { Object.keys(ds.kategoriler[l]).forEach(function (ad) { var vs = {}; Object.keys(ds.kategoriler[l][ad]).forEach(function (k) { vs[ds.kategoriler[l][ad][k]] = 1; }); if (Object.keys(vs).length > 12) W('"' + ad + '" kategorisinde ' + Object.keys(vs).length + ' farklı değer var; grup filtresi kalabalık görünebilir.'); }); });
      }
    }

    var prep = VK.prepare(ds);
    prep.hatalar.forEach(function (h) { if (!err.some(function (x) { return x.m === h; })) E(h); });
    ds.gostergeler.filter(function (g) { return g.formul; }).forEach(function (g) { if (!VK.years(prep, g.kod).length) W('"' + g.kod + '" formülündeki göstergelerin ortak yılı yok; hesaplanamadı.'); });

    var dt = parseIlce(wb, ilceG, ds, prep, E, W);
    return { ds: ds, err: err, warn: warn, prep: prep, detay: dt.detay, hasDetay: dt.has };
  }

  /* İlçe göstergeleri ve köyler. ds'ye ilce_gostergeler, koy_alanlar ve detay özeti ekler; il başına ayrıntıyı döndürür. */
  function parseIlce(wb, ilceG, ds, prep, E, W) {
    var det = {}, has = false;
    var D = function (pl) { return det[pl] = det[pl] || { plaka: pl, ilce: {}, koyler: [] }; };
    var ik = ilceG.map(function (g) { return g.kod; }).concat(['alan']);
    ilceG.forEach(function (g) {
      if (g.formul) { try { VK.compile(g.formul, ik); if (g.toplanabilir) { W('"' + g.kod + '" (ilçe) formülle hesaplandığı için toplanabilir sayılmaz.', g._fref); g.toplanabilir = false; } } catch (e) { E(g.kod + ' (ilçe): ' + e.message, g._fref); } }
      delete g._fref;
    });
    if (ilceG.length) has = true;
    ilceG.forEach(function (g) {
      if (g.formul) return;
      var sn = findSheet(wb, 'ilce_' + g.kod);
      if (!sn && !ds.gostergeler.some(function (x) { return x.kod === g.kod; })) sn = findSheet(wb, g.kod);
      if (!sn) { E('"' + g.kod + '" ilçe göstergesi için veri sayfası yok. Sayfa adı "ilce_' + g.kod + '" olmalı.'); return; }
      var rr = rows(wb, sn), hi = -1;
      for (var i = 0; i < Math.min(rr.length, 10); i++) if ((rr[i] || []).some(function (c) { return /^\s*(19|20)\d{2}\s*$/.test(String(c == null ? '' : c)); })) { hi = i; break; }
      if (hi < 0) { E('"' + sn + '" sayfasında yıl başlıkları (ör. 2023) bulunamadı.', cellRef(sn, 0, 2)); return; }
      var ycols = [], pc = null, ic = null, cc = null;
      rr[hi].forEach(function (h, c) {
        var t = String(h == null ? '' : h).trim(), n = VK.norm(t);
        if (/^(19|20)\d{2}$/.test(t)) ycols.push([c, +t]);
        else if (cc == null && /^(ilce|ilce adi)$/.test(n)) cc = c;
        else if (pc == null && /^(plaka|il kodu)$/.test(n)) pc = c;
        else if (ic == null && /^(il|il adi|sehir)$/.test(n)) ic = c;
      });
      if (cc == null || (ic == null && pc == null)) { E('"' + sn + '" sayfasında "İl" ve "İlçe" başlıkları bulunamadı.', cellRef(sn, hi, 0)); return; }
      var seen = {}, toplam = {}, n = 0;
      rr.slice(hi + 1).forEach(function (r, k) {
        var ri = hi + 1 + k, ia = ic != null ? r[ic] : null, pl = pc != null ? r[pc] : null, ca = r[cc];
        if ((ia == null || ia === '') && (pl == null || pl === '') && (ca == null || ca === '')) return;
        var vals = ycols.map(function (yc) { return [yc, VK.parseNum(r[yc[0]])]; });
        if (!vals.some(function (v) { return v[1].v != null || v[1].err; })) return; // boş satır: o ilçe için veri yok
        var mi = VK.matchIl(pl, ia);
        if (!mi.il) { E('"' + (ia || pl) + '" il olarak tanınmadı' + (mi.oneriler ? '. Şunlardan biri mi: ' + mi.oneriler.join(', ') + '?' : '.'), cellRef(sn, ri, ic != null ? ic : pc)); return; }
        var mc = VK.matchIlce(mi.il.kod, ca);
        if (mc.toplam) { vals.forEach(function (v) { if (v[1].v != null) (toplam[mi.il.kod] = toplam[mi.il.kod] || {})[v[0][1]] = v[1].v; }); return; }
        if (!mc.ilce) { E('"' + ca + '" ' + mi.il.ad + ' ilçesi olarak tanınmadı' + (mc.oneriler ? '. Şunlardan biri mi: ' + mc.oneriler.join(', ') + '?' : '.'), cellRef(sn, ri, cc)); return; }
        if (seen[mc.ilce.kod]) { E(mi.il.ad + ' / ' + mc.ilce.ad + ' iki kez yazılmış (satır ' + (seen[mc.ilce.kod] + 1) + ' ve ' + (ri + 1) + ').', cellRef(sn, ri, cc)); return; }
        seen[mc.ilce.kod] = ri;
        vals.forEach(function (v) {
          if (v[1].err) { E('"' + r[v[0][0]] + '" sayı olarak okunamadı.', cellRef(sn, ri, v[0][0])); return; }
          if (v[1].v == null) return;
          var o = D(mi.il.kod).ilce; ((o[g.kod] = o[g.kod] || {})[v[0][1]] = o[g.kod][v[0][1]] || {})[mc.ilce.kod] = v[1].v; n++;
        });
      });
      if (!n) { W('"' + sn + '" sayfasında hiç değer yok; yalnızca tanım alındı.'); return; }
      // Eksik ilçeler ve toplam kontrolü
      Object.keys(det).forEach(function (pl) {
        var m = (det[pl].ilce[g.kod]) || {}; if (!Object.keys(m).length) return;
        var list = VK.ilceByPlaka[pl] || [], il = VK.byKod[pl];
        Object.keys(m).forEach(function (y) {
          var miss = list.filter(function (x) { return m[y][x.kod] == null; });
          if (miss.length) { W('"' + sn + '" ' + y + ': ' + il.ad + ' için ' + miss.length + ' ilçe eksik (' + miss.slice(0, 5).map(function (x) { return x.ad; }).join(', ') + (miss.length > 5 ? '…' : '') + ').'); return; }
          if (!g.toplanabilir) return;
          var sum = list.reduce(function (a, x) { return a + m[y][x.kod]; }, 0), ref = (toplam[pl] || {})[y], kaynak = 'Toplam satırı';
          if (ref == null) { var ilg = prep.byKod[g.kod]; if (ilg && ilg.toplanabilir) { var a = VK.values(prep, g.kod, +y); if (a && a[pl - 1] != null) { ref = a[pl - 1]; kaynak = 'il sayfasındaki değer'; } } }
          if (ref != null && ref && Math.abs(sum - ref) / Math.abs(ref) > 0.01) W('"' + sn + '" ' + y + ': ' + il.ad + ' ilçelerinin toplamı (' + nf(sum, 0) + ') ' + kaynak + ' (' + nf(ref, 0) + ') ile %' + nf(Math.abs(sum - ref) / Math.abs(ref) * 100, 1) + ' farklı.');
        });
      });
    });

    // Köyler
    var kn = findSheet(wb, 'Köyler'), an = findSheet(wb, 'Köy alanları'), alanlar = [];
    if (an) {
      var ar = rows(wb, an), ah = headerMap(ar[0], { kod: ['kod'], ad: ['alan adi', 'ad'], birim: ['birim'], ondalik: ['ondalik'], gizle: ['gizle'] });
      ar.slice(1).forEach(function (r, k) {
        if (ah.kod == null || r[ah.kod] == null || r[ah.kod] === '') return;
        var kod = VK.norm(r[ah.kod]).replace(/ /g, '_');
        if (!/^[a-z_][a-z0-9_]*$/.test(kod)) { E('Köy alanı kodu "' + r[ah.kod] + '" geçersiz.', cellRef(an, k + 1, ah.kod)); return; }
        var a = { kod: kod, ad: ah.ad != null && r[ah.ad] ? String(r[ah.ad]).trim() : kod, birim: ah.birim != null && r[ah.birim] ? String(r[ah.birim]).trim() : '' };
        if (ah.ondalik != null && r[ah.ondalik] !== null && r[ah.ondalik] !== '') { var od = parseInt(r[ah.ondalik], 10); if (od >= 0 && od <= 4) a.ondalik = od; }
        if (ah.gizle != null && evet(r[ah.gizle])) a.gizle = true;
        alanlar.push(a);
      });
    }
    if (kn) {
      var kr = rows(wb, kn), h = kr[0] || [], c = { il: null, ilce: null, ad: null, tur: null }, fc = [];
      h.forEach(function (x, i) {
        var n = VK.norm(x); if (!n) return;
        if (c.il == null && /^(il|il adi)$/.test(n)) c.il = i;
        else if (c.ilce == null && /^(ilce|ilce adi)$/.test(n)) c.ilce = i;
        else if (c.ad == null && /^(koy|koy adi|ad|yerlesim|koy mahalle|mahalle)$/.test(n)) c.ad = i;
        else if (c.tur == null && /^(tur|tip|tipi)$/.test(n)) c.tur = i;
        else {
          var m = /^(.*?)[ _]?((?:19|20)\d{2})$/.exec(n), base = (m ? m[1] : n).trim().replace(/ /g, '_'), y = m ? +m[2] : 0;
          var al = alanlar.filter(function (a) { return a.kod === base || VK.norm(a.ad).replace(/ /g, '_') === base; })[0];
          if (!al) { al = { kod: base, ad: String(x).replace(/\s*(19|20)\d{2}\s*$/, '').trim() }; if (!/^[a-z_][a-z0-9_]*$/.test(al.kod)) { E('Köyler sayfasındaki "' + x + '" başlığı alan kodu olarak kullanılamıyor.', cellRef(kn, 0, i)); return; } alanlar.push(al); if (an) W('"' + x + '" sütunu "Köy alanları" sayfasında tanımlı değil; adı başlıktan alındı.', cellRef(kn, 0, i)); }
          fc.push({ i: i, kod: al.kod, y: y });
        }
      });
      if (c.il == null || c.ilce == null || c.ad == null) E('"Köyler" sayfasının ilk satırında "İl", "İlçe" ve "Köy" başlıkları olmalı.', cellRef(kn, 0, 0));
      else {
        has = true;
        var ks = {};
        kr.slice(1).forEach(function (r, k) {
          var ri = k + 1; if (r[c.il] == null && r[c.ilce] == null && r[c.ad] == null) return;
          var mi = VK.matchIl('', r[c.il]);
          if (!mi.il) { E('"' + r[c.il] + '" il olarak tanınmadı' + (mi.oneriler ? '. Şunlardan biri mi: ' + mi.oneriler.join(', ') + '?' : '.'), cellRef(kn, ri, c.il)); return; }
          var mc = VK.matchIlce(mi.il.kod, r[c.ilce]);
          if (!mc.ilce) { E('"' + r[c.ilce] + '" ' + mi.il.ad + ' ilçesi olarak tanınmadı' + (mc.oneriler ? '. Şunlardan biri mi: ' + mc.oneriler.join(', ') + '?' : '.'), cellRef(kn, ri, c.ilce)); return; }
          var ad = r[c.ad] == null ? '' : String(r[c.ad]).trim();
          if (!ad) { E('Köy adı boş.', cellRef(kn, ri, c.ad)); return; }
          var key = mc.ilce.kod + '|' + VK.norm(ad);
          if (ks[key]) { E(mi.il.ad + ' / ' + mc.ilce.ad + ' / ' + ad + ' iki kez yazılmış (satır ' + (ks[key] + 1) + ' ve ' + (ri + 1) + ').', cellRef(kn, ri, c.ad)); return; }
          ks[key] = ri;
          var tur = c.tur != null && r[c.tur] ? String(r[c.tur]).trim() : 'Köy', tn = VK.norm(tur);
          tur = /^mah/.test(tn) ? 'Mahalle' : /^bel/.test(tn) ? 'Belde' : 'Köy';
          var kay = { ilce: mc.ilce.kod, ad: ad, tur: tur, d: {} };
          fc.forEach(function (f) {
            var p = VK.parseNum(r[f.i]);
            if (p.err) { E('"' + r[f.i] + '" sayı olarak okunamadı.', cellRef(kn, ri, f.i)); return; }
            if (p.v != null) (kay.d[f.kod] = kay.d[f.kod] || {})[f.y] = p.v;
          });
          D(mi.il.kod).koyler.push(kay);
        });
        if (!Object.keys(ks).length) W('"Köyler" sayfasında köy satırı yok.');
      }
    }
    ilceG.forEach(function (g) { delete g.duzey; });
    if (has) {
      ds.ilce_gostergeler = ilceG; ds.koy_alanlar = alanlar.filter(function (a) { return Object.keys(det).some(function (p) { return det[p].koyler.some(function (k) { return k.d[a.kod]; }); }); });
      ds.detay = {};
      Object.keys(det).forEach(function (pl) {
        var d = det[pl], ys = [];
        Object.keys(d.ilce).forEach(function (k) { ys = ys.concat(Object.keys(d.ilce[k]).map(Number)); });
        d.koyler.forEach(function (k) { Object.keys(k.d).forEach(function (a) { ys = ys.concat(Object.keys(k.d[a]).map(Number).filter(function (y) { return y > 0; })); }); });
        var ilc = {}; Object.keys(d.ilce).forEach(function (k) { Object.keys(d.ilce[k]).forEach(function (y) { Object.keys(d.ilce[k][y]).forEach(function (c) { ilc[c] = 1; }); }); });
        ds.detay[pl] = { ilce: Object.keys(ilc).length, koy: d.koyler.length, yillar: ys.length ? [Math.min.apply(null, ys), Math.max.apply(null, ys)] : null };
        var pd = VK.prepareDetay(ds, d);
        pd.hatalar.forEach(function (x) { if (/döngüsel/.test(x)) E(VK.byKod[pl].ad + ', ' + x); });
      });
    }
    return { detay: det, has: has };
  }

  function renderReport() {
    var P = S.parsed, ds = P.ds, prep = P.prep || VK.prepare(ds), s = summary(ds);
    $('vk-report-card').hidden = false;
    var li = function (x, cls) { return '<li class="' + cls + '">' + (x.ref ? '<code>' + esc(x.ref) + '</code> ' : '') + esc(x.m) + '</li>'; };
    var html = '<div class="vkrep"><div class="vkrep-sum">' +
      '<span class="ok">' + s.gosterge + ' gösterge</span><span>' + s.tema + ' tema</span>' + (s.y0 ? '<span>' + s.y0 + '–' + s.y1 + '</span>' : '') +
      (s.oran ? '<span>' + s.oran + ' oran (formül)</span>' : '') + (s.iliski ? '<span>' + s.iliski + ' ilişki</span>' : '') +
      (P.hasDetay ? '<span>' + s.ilceG + ' ilçe göstergesi</span><span>' + s.detayIl + ' ilde ilçe verisi</span>' + (s.koy ? '<span>' + nf(s.koy, 0) + ' köy</span>' : '') : '') +
      '<span class="' + (P.err.length ? 'err' : 'ok') + '">' + P.err.length + ' hata</span><span class="' + (P.warn.length ? 'warn' : 'ok') + '">' + P.warn.length + ' uyarı</span></div>';
    if (P.err.length) html += '<p><strong>Yayınlamadan önce şu hataları düzeltin:</strong></p><ul class="vkrep-list">' + P.err.slice(0, 60).map(function (x) { return li(x, 'err'); }).join('') + (P.err.length > 60 ? '<li class="err">… ve ' + (P.err.length - 60) + ' hata daha</li>' : '') + '</ul>';
    if (P.warn.length) html += '<details' + (P.err.length ? '' : ' open') + '><summary>Uyarılar (' + P.warn.length + ')</summary><ul class="vkrep-list">' + P.warn.slice(0, 80).map(function (x) { return li(x, 'warn'); }).join('') + '</ul></details>';
    if (ds.gostergeler.length) {
      html += '<div class="tablewrap"><table class="sessions"><thead><tr><th>Tema</th><th>Gösterge</th><th>Birim</th><th>Yıllar</th><th>Kapsam (son yıl)</th><th>Türkiye (son yıl)</th><th>Yorum</th></tr></thead><tbody>' +
        prep.gostergeler.map(function (g) {
          var ys = VK.years(prep, g.kod), y = ys[ys.length - 1], a = y ? VK.values(prep, g.kod, y) : null, n = a ? a.filter(function (v) { return v != null; }).length : 0, t = y ? VK.turkiye(prep, g, y) : null;
          return '<tr><td>' + esc(g.kategori) + '</td><td><strong>' + esc(g.ad) + '</strong><div class="dim">' + esc(g.kod) + (g.formul ? ' = ' + esc(g.formul) : '') + '</div></td><td>' + esc(g.birim) + '</td><td>' + (ys.length ? ys[0] + (ys.length > 1 ? '–' + ys[ys.length - 1] : '') : '—') + '</td>' +
            '<td><span class="cov"><i style="width:' + (n / 81 * 100) + '%"></i></span>' + n + '/81</td><td class="num">' + (t ? VK.fmt(t.v, g) + (t.tur !== 'resmi' ? ' <span class="dim">(' + (t.tur === 'toplam' ? 'il toplamı' : 'il ortalaması') + ')</span>' : '') : '—') + '</td><td>' + ({ yuksek_iyi: 'Yüksek iyi', dusuk_iyi: 'Düşük iyi' }[g.yon] || 'Nötr') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      if (P.hasDetay && ds.detay) {
        html += '<p style="margin-top:1rem"><strong>İlçe ve köy verisi</strong></p><div class="tablewrap"><table class="sessions"><thead><tr><th>İl</th><th>İlçe</th><th>Köy</th><th>Yıllar</th><th>İlçe göstergeleri</th></tr></thead><tbody>' +
          Object.keys(ds.detay).map(function (pl) {
            var d = ds.detay[pl], det = P.detay[pl], top = (VK.ilceByPlaka[pl] || []).length;
            var gl = (ds.ilce_gostergeler || []).filter(function (g) { return g.formul || (det.ilce[g.kod] && Object.keys(det.ilce[g.kod]).length); }).map(function (g) { return g.ad; });
            return '<tr><td><strong>' + esc(VK.byKod[pl].ad) + '</strong></td><td><span class="cov"><i style="width:' + (top ? d.ilce / top * 100 : 0) + '%"></i></span>' + d.ilce + '/' + top + '</td><td class="num">' + nf(d.koy, 0) + '</td><td>' + (d.yillar ? d.yillar[0] + (d.yillar[1] !== d.yillar[0] ? '–' + d.yillar[1] : '') : '—') + '</td><td>' + esc(gl.join(', ') || '—') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
        var pl0 = Object.keys(ds.detay)[0];
        if (pl0) { var di = VK.ilceInsights(prep2(ds), VK.prepareDetay(ds, P.detay[pl0]), +pl0, null).slice(0, 2); if (di.length) html += '<ul class="vkrep-list" style="margin-top:.6rem">' + di.map(function (x) { return '<li>' + esc(x.metin) + '</li>'; }).join('') + '</ul>'; }
      }
      var ins = VK.insights(prep, null).slice(0, 3);
      if (ins.length) html += '<p style="margin-top:1rem"><strong>Bu veriden üretilecek ilk yorumlar:</strong></p><ul class="vkrep-list">' + ins.map(function (x) { return '<li>' + esc(x.metin) + '</li>'; }).join('') + '</ul>';
    }
    $('vk-report').innerHTML = html + '</div>';
    $('vk-publish').disabled = !!P.err.length || !ds.gostergeler.length;
    $('vk-preview').disabled = !ds.gostergeler.length;
    $('vk-report-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function prep2(ds) { var p = VK.prepare(ds); p.ilce_gostergeler = ds.ilce_gostergeler || []; p.koy_alanlar = ds.koy_alanlar || []; return p; }
  function merged() {
    var ds = JSON.parse(JSON.stringify(S.parsed.ds));
    if (S.live && S.live.dunya) ds.dunya = S.live.dunya;
    // Dosyada ilçe/köy sayfası yoksa yayındaki ilçe ve köy verisi korunur
    if (!S.parsed.hasDetay && S.live) ['ilce_gostergeler', 'koy_alanlar', 'detay'].forEach(function (k) { if (S.live[k]) ds[k] = S.live[k]; });
    if (!ds.kategoriler && S.live && S.live.kategoriler) ds.kategoriler = S.live.kategoriler;
    return ds;
  }
  $('vk-preview').onclick = function () {
    var ds = merged(), btn = this;
    var go = function (det) {
      ds.detay_veri = det || {};
      try { localStorage.setItem('vk_preview', JSON.stringify(ds)); }
      catch (e) {
        // Çok büyükse köyler olmadan dene
        Object.keys(ds.detay_veri).forEach(function (k) { ds.detay_veri[k] = { plaka: ds.detay_veri[k].plaka, ilce: ds.detay_veri[k].ilce, koyler: [] }; });
        try { localStorage.setItem('vk_preview', JSON.stringify(ds)); A().toast('Önizleme köy listesi olmadan açıldı (tarayıcı depolama sınırı).'); }
        catch (e2) { A().toast('Önizleme için veri çok büyük: ' + e2.message, true); return; }
      }
      window.open('veri-koprusu/?onizleme=1', '_blank', 'noopener');
    };
    if (S.parsed.hasDetay) go(S.parsed.detay);
    else { btn.disabled = true; loadDetails().then(go, function () { go({}); }).finally(function () { btn.disabled = false; }); }
  };
  $('vk-cancel').onclick = function () { S.parsed = null; $('vk-report-card').hidden = true; $('vk-file-name').textContent = '.xlsx, .xls'; };
  $('vk-publish').onclick = function () {
    if (!S.parsed || S.parsed.err.length) return;
    var btn = this; btn.disabled = true; btn.textContent = 'Yayınlanıyor…';
    publish(merged(), S.parsed.hasDetay ? S.parsed.detay : null).then(function () {
      A().toast('Yayınlandı. Veri Köprüsü sayfası yeni veriyle açılıyor.');
      S.parsed = null; $('vk-report-card').hidden = true; $('vk-file-name').textContent = '.xlsx, .xls';
    }).catch(function (e) { if (e.message !== '401') A().toast('Yayınlanamadı: ' + e.message, true); })
      .finally(function () { btn.textContent = 'Yayınla'; btn.disabled = !S.parsed; });
  };
  /* det verilirse il ayrıntı satırları da yazılır; artık olmayan illerin satırları silinir */
  /* Yayınlama: büyük veri tek istekte yazılınca veritabanı süre sınırına takılıyordu (statement timeout).
     Değerler parça satırlarına bölünür ve her satır ayrı, küçük bir istekle yazılır. Önce yeni parçalar,
     sonra ana satır (yeni parçaları gösterir), en son eski parçalar silinir; yarıda kalırsa yayındaki veri bozulmaz. */
  function yaz(rows) {
    return A().api('vk_dataset?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: rows });
  }
  function sirayla(isler) {
    return isler.reduce(function (p, f) { return p.then(f); }, Promise.resolve());
  }
  function publish(data, det) {
    var now = new Date().toISOString();
    var b = VK.parcala(data, S.liveParca), eski = (S.liveParca || []).slice();
    var isler = b.parcalar.map(function (x) { return function () { return yaz([{ id: x.id, data: x.data, updated_at: now }]); }; });
    isler.push(function () { return yaz([{ id: 1, data: b.ana, updated_at: now }]); });
    if (det) {
      try { VK.trSira(data, det); } catch (e) { console.warn('Türkiye ilçe sırası hesaplanamadı', e); }
      // il ayrıntı satırları: yaklaşık 1 MB'lık gruplar halinde
      var grup = [], boy = 0, gruplar = [grup];
      Object.keys(det).forEach(function (pl) {
        var n = JSON.stringify(det[pl]).length;
        if (boy + n > 500000 && grup.length) { grup = []; gruplar.push(grup); boy = 0; }
        grup.push({ id: 100 + +pl, data: det[pl], updated_at: now }); boy += n;
      });
      gruplar.forEach(function (g) { if (g.length) isler.push(function () { return yaz(g); }); });
    }
    return sirayla(isler).then(function () {
      S.live = data; S.liveAt = now; S.liveParca = b.ana.parcalar.slice(); renderStatus();
      var sil = eski.filter(function (id) { return b.ana.parcalar.indexOf(id) < 0; });
      var p = sil.length ? A().api('vk_dataset?id=in.(' + sil.join(',') + ')', { method: 'DELETE' }) : Promise.resolve();
      if (!det) return p;
      var keep = Object.keys(det).map(function (pl) { return 100 + +pl; });
      return p.then(function () { return A().api('vk_dataset?id=gt.100' + (keep.length ? '&id=not.in.(' + keep.join(',') + ')' : ''), { method: 'DELETE' }); });
    }).catch(function (e) {
      if (/vk_dataset_id_check|check constraint/i.test(String(e && e.message))) {
        throw new Error('Veritabanı güncellemesi gerekiyor: supabase/parcali-yayin.sql dosyasındaki komutu Supabase > SQL Editor\'da bir kez çalıştırın.');
      }
      throw e;
    });
  }
  $('vk-stats').onclick = function () { A().showVkStats(); };

  /* ------------------------------------------------------------------
     Dünya Bankası
     ------------------------------------------------------------------ */
  var WB_DEFAULT = [
    ['NY.GDP.PCAP.PP.CD', 'Kişi başına GSYH (SAGP, cari $)', '$', 0, 'yuksek_iyi'],
    ['NY.GDP.MKTP.KD.ZG', 'GSYH büyümesi', '%', 1, 'yuksek_iyi'],
    ['FP.CPI.TOTL.ZG', 'Enflasyon (TÜFE)', '%', 1, 'dusuk_iyi'],
    ['SL.UEM.TOTL.ZS', 'İşsizlik oranı', '%', 1, 'dusuk_iyi'],
    ['SL.TLF.CACT.FE.ZS', 'Kadınların işgücüne katılımı', '%', 1, 'yuksek_iyi'],
    ['SP.POP.TOTL', 'Nüfus', 'kişi', 0, 'notr'],
    ['SP.DYN.LE00.IN', 'Doğumda beklenen yaşam süresi', 'yıl', 1, 'yuksek_iyi'],
    ['SP.DYN.TFRT.IN', 'Doğurganlık hızı', 'çocuk', 2, 'notr'],
    ['SE.TER.ENRR', 'Yükseköğretim brüt okullaşma', '%', 1, 'yuksek_iyi'],
    ['SE.XPD.TOTL.GD.ZS', 'Eğitim harcaması (GSYH\'ye oranı)', '%', 1, 'yuksek_iyi'],
    ['GB.XPD.RSDV.GD.ZS', 'Ar-Ge harcaması (GSYH\'ye oranı)', '%', 2, 'yuksek_iyi'],
    ['SH.XPD.CHEX.GD.ZS', 'Sağlık harcaması (GSYH\'ye oranı)', '%', 1, 'notr'],
    ['IT.NET.USER.ZS', 'İnternet kullanıcıları', '%', 1, 'yuksek_iyi'],
    ['SI.POV.GINI', 'Gini katsayısı', 'puan', 1, 'dusuk_iyi'],
    ['NE.EXP.GNFS.ZS', 'İhracat (GSYH\'ye oranı)', '%', 1, 'notr']
  ];
  var COUNTRY = {
    TUR: 'Türkiye', AUS: 'Avustralya', AUT: 'Avusturya', BEL: 'Belçika', CAN: 'Kanada', CHL: 'Şili', COL: 'Kolombiya', CRI: 'Kosta Rika', CZE: 'Çekya', DNK: 'Danimarka',
    EST: 'Estonya', FIN: 'Finlandiya', FRA: 'Fransa', DEU: 'Almanya', GRC: 'Yunanistan', HUN: 'Macaristan', ISL: 'İzlanda', IRL: 'İrlanda', ISR: 'İsrail', ITA: 'İtalya',
    JPN: 'Japonya', KOR: 'Güney Kore', LVA: 'Letonya', LTU: 'Litvanya', LUX: 'Lüksemburg', MEX: 'Meksika', NLD: 'Hollanda', NZL: 'Yeni Zelanda', NOR: 'Norveç', POL: 'Polonya',
    PRT: 'Portekiz', SVK: 'Slovakya', SVN: 'Slovenya', ESP: 'İspanya', SWE: 'İsveç', CHE: 'İsviçre', GBR: 'Birleşik Krallık', USA: 'ABD', BGR: 'Bulgaristan', HRV: 'Hırvatistan',
    CYP: 'GKRY', MLT: 'Malta', ROU: 'Romanya', ARG: 'Arjantin', BRA: 'Brezilya', CHN: 'Çin', IND: 'Hindistan', IDN: 'Endonezya', RUS: 'Rusya', SAU: 'Suudi Arabistan',
    ZAF: 'Güney Afrika', GEO: 'Gürcistan', ARM: 'Ermenistan', AZE: 'Azerbaycan', IRN: 'İran', IRQ: 'Irak', SYR: 'Suriye', KAZ: 'Kazakistan', KGZ: 'Kırgızistan', UZB: 'Özbekistan',
    TKM: 'Türkmenistan', WLD: 'Dünya'
  };
  function wbList() {
    var cur = (S.live && S.live.dunya && S.live.dunya.gostergeler) || [];
    var list = WB_DEFAULT.map(function (d) { var c = cur.filter(function (g) { return g.kod === d[0]; })[0]; return { kod: d[0], ad: d[1], birim: d[2], ondalik: d[3], yon: d[4], on: !cur.length || !!c }; });
    cur.forEach(function (g) { if (!list.some(function (x) { return x.kod === g.kod; })) list.push({ kod: g.kod, ad: g.ad, birim: g.birim, ondalik: g.ondalik, yon: g.yon || 'notr', on: true }); });
    return list;
  }
  function renderWB() {
    S.wbList = S.wbList || wbList();
    var d = S.live && S.live.dunya;
    if (d && d.guncelleme) $('wb-status').textContent = 'Yayında ' + d.gostergeler.length + ' gösterge, ' + d.ulkeler.length + ' ülke var (' + new Date(d.guncelleme).toLocaleDateString('tr-TR') + ' tarihinde alındı). Güncellemek için yeniden çekip yayınlayın.';
    $('wb-table').innerHTML = '<thead><tr><th></th><th>Gösterge</th><th>Kod</th><th>Birim</th><th>Yorum</th><th>Durum</th></tr></thead><tbody>' + S.wbList.map(function (g, i) {
      var r = S.wb && S.wb.res[g.kod];
      return '<tr><td><input class="wb-on" type="checkbox" data-i="' + i + '"' + (g.on ? ' checked' : '') + ' aria-label="' + esc(g.ad) + '"></td><td>' + esc(g.ad) + '</td><td class="dim">' + esc(g.kod) + '</td><td>' + esc(g.birim) + '</td><td>' + ({ yuksek_iyi: 'Yüksek iyi', dusuk_iyi: 'Düşük iyi' }[g.yon] || 'Nötr') + '</td><td>' + (r ? (r.err ? '<span style="color:#b3261e">' + esc(r.err) + '</span>' : r.n + ' ülke, ' + r.y0 + '–' + r.y1 + (r.tr != null ? ', Türkiye ' + r.ty + ': ' + nf(r.tr, 2) : '')) : '') + '</td></tr>';
    }).join('') + '</tbody>';
  }
  $('wb-table').addEventListener('change', function (e) { if (e.target.matches('.wb-on')) S.wbList[+e.target.dataset.i].on = e.target.checked; });
  $('wb-add').onclick = function () {
    var kod = $('wb-code').value.trim().toUpperCase(), ad = $('wb-name').value.trim();
    if (!/^[A-Z0-9]+(\.[A-Z0-9_]+)+$/.test(kod)) { A().toast('Kod Dünya Bankası biçiminde olmalı (ör. EN.ATM.PM25.MC.M3).', true); return; }
    if (!ad) { A().toast('Göstergenin Türkçe adını yazın.', true); return; }
    S.wbList.push({ kod: kod, ad: ad, birim: $('wb-unit').value.trim(), ondalik: 1, yon: 'notr', on: true });
    $('wb-code').value = $('wb-name').value = $('wb-unit').value = ''; renderWB();
  };
  $('wb-fetch').onclick = function () {
    var sel = S.wbList.filter(function (g) { return g.on; }); if (!sel.length) { A().toast('En az bir gösterge seçin.', true); return; }
    var btn = this; btn.disabled = true; $('wb-publish').disabled = true;
    var isos = Object.keys(COUNTRY), y1 = new Date().getFullYear(), out = { degerler: {}, res: {} }, k = 0;
    function next() {
      if (k >= sel.length) { finish(); return; }
      var g = sel[k++]; $('wb-progress').textContent = k + '/' + sel.length + ': ' + g.ad + ' çekiliyor…';
      fetchWB(g.kod, isos, y1).then(function (vals) {
        var n = Object.keys(vals).length, ys = []; Object.keys(vals).forEach(function (c) { ys = ys.concat(Object.keys(vals[c]).map(Number)); });
        var trY = vals.TUR ? Object.keys(vals.TUR).map(Number).sort().pop() : null;
        out.degerler[g.kod] = vals; out.res[g.kod] = { n: n, y0: ys.length ? Math.min.apply(null, ys) : '—', y1: ys.length ? Math.max.apply(null, ys) : '—', tr: trY ? vals.TUR[trY] : null, ty: trY };
        if (!n) out.res[g.kod].err = 'Veri dönmedi; kodu kontrol edin.';
      }).catch(function (e) { out.res[g.kod] = { err: e.message }; }).then(function () { S.wb = out; renderWB(); next(); });
    }
    function finish() {
      btn.disabled = false;
      var ok = sel.filter(function (g) { return out.res[g.kod] && !out.res[g.kod].err; });
      var bad = sel.length - ok.length;
      $('wb-progress').textContent = ok.length + ' gösterge çekildi' + (bad ? ', ' + bad + ' gösterge alınamadı' : '') + '. Kontrol edip "Yayınla"ya basın.';
      if (!ok.length && sel.length) $('wb-progress').textContent = 'Dünya Bankası\'na ulaşılamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.';
      S.wbReady = ok.length ? { gostergeler: ok.map(function (g) { return { kod: g.kod, ad: g.ad, birim: g.birim, ondalik: g.ondalik, yon: g.yon }; }), degerler: {} } : null;
      if (S.wbReady) ok.forEach(function (g) { S.wbReady.degerler[g.kod] = out.degerler[g.kod]; });
      $('wb-publish').disabled = !S.wbReady;
    }
    next();
  };
  function fetchWB(kod, isos, y1) {
    var url = 'https://api.worldbank.org/v2/country/' + isos.join(';') + '/indicator/' + encodeURIComponent(kod) + '?format=json&date=2000:' + y1 + '&per_page=20000';
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('Dünya Bankası yanıtı: ' + r.status); return r.json(); }).then(function (j) {
      if (!Array.isArray(j) || !j[1]) { var msg = j && j[0] && j[0].message && j[0].message[0] ? j[0].message[0].value : 'Gösterge bulunamadı'; throw new Error(msg); }
      var vals = {};
      j[1].forEach(function (rec) {
        var c = rec.countryiso3code || (rec.country && rec.country.id); if (!c || rec.value == null || !COUNTRY[c]) return;
        (vals[c] = vals[c] || {})[rec.date] = Math.round(rec.value * 1e4) / 1e4;
      });
      return vals;
    });
  }
  $('wb-publish').onclick = function () {
    if (!S.wbReady) return;
    var base = S.live ? JSON.parse(JSON.stringify(S.live)) : { gostergeler: [], degerler: {} };
    var used = {}; Object.keys(S.wbReady.degerler).forEach(function (k) { Object.keys(S.wbReady.degerler[k]).forEach(function (c) { used[c] = 1; }); });
    base.dunya = { guncelleme: new Date().toISOString().slice(0, 10), kaynak: 'Dünya Bankası Açık Veri (CC BY 4.0)', ulkeler: Object.keys(used).map(function (c) { return { iso3: c, ad: COUNTRY[c] }; }), gostergeler: S.wbReady.gostergeler, degerler: S.wbReady.degerler };
    var btn = this; btn.disabled = true;
    publish(base).then(function () { A().toast('Dünya verisi yayınlandı.'); S.wbReady = null; renderWB(); })
      .catch(function (e) { if (e.message !== '401') A().toast('Yayınlanamadı: ' + e.message, true); btn.disabled = false; });
  };

  /* ------------------------------------------------------------------
     Otomatik veri kaynakları
     GitHub Actions (veri-topla.yml) her ay TÜİK, BDDK ve SGK verisini çekip
     veri-koprusu/veri/otomatik/ klasörüne yazar. Bu kart o paketleri okur;
     seçilen göstergeler yayındaki veriye eklenir ya da güncellenir.
     ------------------------------------------------------------------ */
  var AUTO_DIR = 'veri-koprusu/veri/otomatik/';
  var AUTO = { durum: null, paket: {}, sec: {}, acik: null, err: null };
  function autoFetch(f) { return fetch(AUTO_DIR + f + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status === 404 ? 'yok' : 'HTTP ' + r.status); return r.json(); }); }
  function autoLoad() {
    return autoFetch('durum.json').then(function (d) { AUTO.durum = d; AUTO.err = null; }).catch(function (e) { AUTO.durum = null; AUTO.err = e.message; }).then(renderAuto);
  }
  function autoPaket(id) {
    if (AUTO.paket[id]) return Promise.resolve(AUTO.paket[id]);
    var k = AUTO.durum.kaynaklar[id];
    return autoFetch(k.dosya || id + '.json').then(function (p) { return autoSecHazirla(id, p); });
  }
  /* Bilgisayardaki toplayıcının (VeriKoprusuToplayici.exe) yazdığı paketleri karta ekler */
  function autoYerel(files) {
    var oku = function (f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { try { res(JSON.parse(r.result)); } catch (e) { rej(new Error(f.name + ': JSON okunamadı')); } }; r.onerror = function () { rej(new Error(f.name + ': okunamadı')); }; r.readAsText(f, 'utf-8'); }); };
    return Promise.all([].slice.call(files).map(oku)).then(function (ps) {
      var n = 0;
      ps.forEach(function (p) {
        if (!p || !p.kaynak_id || !Array.isArray(p.gostergeler) || !p.degerler) return;
        var yil = {}; Object.keys(p.degerler).forEach(function (k) { Object.keys(p.degerler[k]).forEach(function (y) { yil[y] = 1; }); });
        Object.keys(p.ilce || {}).forEach(function (k) { Object.keys(p.ilce[k]).forEach(function (y) { yil[y] = 1; }); });
        var ys = Object.keys(yil).sort();
        AUTO.durum = AUTO.durum || { kaynaklar: {}, guncelleme: new Date().toISOString() };
        AUTO.durum.kaynaklar[p.kaynak_id] = { kaynak_id: p.kaynak_id, kaynak: p.kaynak + ' (bilgisayardan)', url: p.url, alindi: p.alindi, durum: p.durum,
          il_gosterge: p.gostergeler.length, ilce_gosterge: (p.ilce_gostergeler || []).length, yillar: ys.length ? [ys[0], ys[ys.length - 1]] : null, yerel: true };
        p.ilce_gostergeler = p.ilce_gostergeler || []; p.ilce = p.ilce || {}; p.turkiye = p.turkiye || {};
        delete AUTO.paket[p.kaynak_id]; delete AUTO.sec[p.kaynak_id];
        autoSecHazirla(p.kaynak_id, p); AUTO.acik = p.kaynak_id; n++;
      });
      if (!n) throw new Error('Seçilen dosya Veri Köprüsü paketi değil.');
      AUTO.err = null; renderAuto();
      $('auto-progress').textContent = n + ' paket bilgisayardan eklendi. Göstergeleri kontrol edip "Seçilenleri yayına ekle" ile yayına alın.';
    });
  }
  function autoSecHazirla(id, p) {
    {
      AUTO.paket[id] = p;
      if (!AUTO.sec[id]) {
        // Daha önce yayına alındıysa o seçim korunur; o günden sonra kaynağa eklenen yeni göstergeler seçili gelir.
        var y = ((S.live && S.live.otomatik) || {})[id], bil = y && y.bilinen ? y.bilinen : [];
        var sec = function (kod, tur) { return !y || (y.kodlar[tur] || []).indexOf(kod) >= 0 || bil.indexOf(kod) < 0; };
        var s = { on: true, il: {}, ilce: {} };
        p.gostergeler.forEach(function (g) { s.il[g.kod] = sec(g.kod, 'il'); });
        p.ilce_gostergeler.forEach(function (g) { s.ilce[g.kod] = sec(g.kod, 'ilce'); });
        AUTO.sec[id] = s;
      }
      return p;
    }
  }
  function autoDurumEt(k) {
    if (k.son_hata && (!k.alindi || k.son_deneme > k.alindi)) return '<span style="color:#b3261e">Son deneme başarısız</span><div class="dim">' + esc(k.son_hata.slice(0, 160)) + '</div>';
    if (k.durum === 'kismi') return '<span style="color:#9a6700">Kısmen alındı</span>';
    if (k.durum === 'hata') return '<span style="color:#b3261e">Alınamadı</span>';
    return '<span style="color:#1a7f37">Tamam</span>';
  }
  function renderAuto() {
    var t = $('auto-table'); if (!t) return;
    if (!AUTO.durum) {
      $('auto-status').textContent = AUTO.err === 'yok' ? 'Henüz otomatik çekim yapılmadı. "Şimdi çek" ile GitHub\'da ilk çalıştırmayı başlatın; birkaç dakika sonra burada görünür.' : 'Otomatik veri durumu okunamadı' + (AUTO.err ? ' (' + AUTO.err + ')' : '') + '.';
      t.innerHTML = ''; $('auto-detail').innerHTML = ''; return;
    }
    var ks = AUTO.durum.kaynaklar || {}, ids = Object.keys(ks), oto = (S.live && S.live.otomatik) || {};
    $('auto-status').textContent = 'Son toplama: ' + A().fmtDate(new Date(AUTO.durum.guncelleme)) + '. Seçtiğiniz kaynakların göstergeleri yayındaki veriye eklenir; aynı kodlu göstergeler güncellenir.';
    t.innerHTML = '<thead><tr><th></th><th>Kaynak</th><th>Son çekim</th><th>Durum</th><th>İl göstergesi</th><th>İlçe göstergesi</th><th>Yıllar</th><th>Yayında</th><th></th></tr></thead><tbody>' + ids.map(function (id) {
      var k = ks[id], s = AUTO.sec[id], y = oto[id];
      var secN = s ? Object.keys(s.il).filter(function (x) { return s.il[x]; }).length + Object.keys(s.ilce).filter(function (x) { return s.ilce[x]; }).length : null;
      return '<tr><td><input class="auto-on" type="checkbox" data-id="' + esc(id) + '"' + (s && s.on ? ' checked' : '') + (k.durum === 'hata' && !k.il_gosterge ? ' disabled' : '') + ' aria-label="' + esc(k.kaynak) + '"></td>' +
        '<td><strong>' + esc(k.kaynak) + '</strong>' + (k.url ? '<div class="dim"><a href="' + esc(k.url) + '" target="_blank" rel="noopener">' + esc(k.url.replace(/^https?:\/\//, '').slice(0, 40)) + '</a></div>' : '') + '</td>' +
        '<td>' + (k.alindi ? A().fmtDate(new Date(k.alindi)) : '—') + '</td><td>' + autoDurumEt(k) + '</td>' +
        '<td class="num">' + (k.il_gosterge || 0) + '</td><td class="num">' + (k.ilce_gosterge || 0) + '</td><td>' + (k.yillar ? k.yillar[0] + '–' + k.yillar[1] : '—') + '</td>' +
        '<td>' + (y ? (y.kodlar.il || []).concat(y.kodlar.ilce || []).length + ' gösterge<div class="dim">' + (y.alindi ? A().fmtDate(new Date(y.alindi)) + ' çekimi' : '') + (y.alindi && k.alindi && k.alindi > y.alindi ? ', <strong>yeni veri var</strong>' : '') + '</div>' : '—') + '</td>' +
        '<td><button class="btn btn--sm auto-det" type="button" data-id="' + esc(id) + '">' + (secN != null ? secN + ' seçili' : 'Göstergeler') + '</button></td></tr>';
    }).join('') + '</tbody>';
    renderAutoDetail();
    var any = ids.some(function (id) { return AUTO.sec[id] && AUTO.sec[id].on; });
    var yb = $('auto-yeni');
    if (yb) { var yn = autoYeniler().length; yb.disabled = !yn; yb.textContent = 'Yayında olmayanları seç' + (yn ? ' (' + yn + ')' : ''); }
    $('auto-publish').disabled = !any || !S.live && !ids.length; $('auto-preview').disabled = !any;
  }
  // Yayına hiç alınmamış ya da yayındaki çekimden daha yeni verisi olan, henüz seçilmemiş kaynaklar
  function autoYeniler() {
    var ks = (AUTO.durum && AUTO.durum.kaynaklar) || {}, oto = (S.live && S.live.otomatik) || {};
    return Object.keys(ks).filter(function (id) {
      var k = ks[id], y = oto[id];
      if (k.durum === 'hata' && !k.il_gosterge) return false;
      if (!k.il_gosterge && !k.ilce_gosterge) return false;   // yalnız ek dosya üreten kaynaklar (ör. Araştırmalar) yayımlanmaz; site dosyayı doğrudan okur
      if (AUTO.sec[id] && AUTO.sec[id].on) return false;
      return !y || (k.alindi && y.alindi && k.alindi > y.alindi) || k.yerel;
    });
  }
  function autoYeniSec() {
    var ids = autoYeniler(); if (!ids.length) return;
    var b = $('auto-yeni'); b.disabled = true;
    var bitti = 0, hata = [];
    $('auto-progress').textContent = ids.length + ' kaynak okunuyor…';
    // sırayla oku: paketler büyük olabilir
    return ids.reduce(function (pr, id) {
      return pr.then(function () {
        return autoPaket(id).then(function () { AUTO.sec[id].on = true; bitti++; $('auto-progress').textContent = bitti + '/' + ids.length + ' kaynak okundu…'; })
          .catch(function (er) { hata.push(((AUTO.durum.kaynaklar[id] || {}).kaynak || id) + ': ' + er.message); });
      });
    }, Promise.resolve()).then(function () {
      renderAuto();
      $('auto-progress').textContent = bitti + ' kaynak seçildi. Göstergeleri kontrol edip "Seçilenleri yayına ekle" ile yayına alın.' + (hata.length ? ' Okunamayan: ' + hata.join('; ') : '');
    });
  }
  function renderAutoDetail() {
    var id = AUTO.acik, el = $('auto-detail'); if (!id || !AUTO.paket[id]) { el.innerHTML = ''; return; }
    var p = AUTO.paket[id], s = AUTO.sec[id], live = S.live || {}, varmi = {};
    (live.gostergeler || []).concat(live.ilce_gostergeler || []).forEach(function (g) { varmi[g.kod] = 1; });
    var satir = function (g, tur) {
      var d = tur === 'il' ? p.degerler[g.kod] : p.ilce[g.kod], ys = Object.keys(d || {}).sort(), son = ys[ys.length - 1];
      var n = !son ? 0 : tur === 'il' ? d[son].filter(function (v) { return v != null; }).length : Object.keys(d[son]).length;
      return '<tr><td><input class="auto-g" type="checkbox" data-tur="' + tur + '" data-kod="' + esc(g.kod) + '"' + (s[tur][g.kod] ? ' checked' : '') + ' aria-label="' + esc(g.ad) + '"></td><td>' + esc(g.kategori) + '</td><td><strong>' + esc(g.ad) + '</strong><div class="dim">' + esc(g.kod) + '</div></td><td>' + esc(g.birim || '') + '</td><td>' + (ys.length ? ys[0] + '–' + son : '—') + '</td><td>' + n + (tur === 'il' ? '/81 il' : ' ilçe') + '</td><td>' + (varmi[g.kod] ? 'Güncellenir' : '<strong>Yeni</strong>') + '</td></tr>';
    };
    var msgs = (p.mesajlar || []).filter(function (m) { return !/yeterli veri yok/.test(m); });
    el.innerHTML = '<div class="vkadm-row" style="justify-content:space-between;align-items:center"><p style="margin:0"><strong>' + esc(p.kaynak) + '</strong> — ' + p.gostergeler.length + ' il, ' + p.ilce_gostergeler.length + ' ilçe göstergesi</p>' +
      '<span><button class="btn btn--sm" type="button" id="auto-all">Tümünü seç</button> <button class="btn btn--sm" type="button" id="auto-none">Hiçbirini seçme</button></span></div>' +
      (msgs.length ? '<details><summary>Toplayıcı notları (' + msgs.length + ')</summary><ul class="vkrep-list">' + msgs.slice(0, 40).map(function (m) { return '<li class="warn">' + esc(m) + '</li>'; }).join('') + '</ul></details>' : '') +
      '<div class="tablewrap" style="max-height:420px;overflow:auto"><table class="sessions"><thead><tr><th></th><th>Tema</th><th>Gösterge</th><th>Birim</th><th>Yıllar</th><th>Kapsam</th><th>Yayına</th></tr></thead><tbody>' +
      p.gostergeler.map(function (g) { return satir(g, 'il'); }).join('') + p.ilce_gostergeler.map(function (g) { return satir(g, 'ilce'); }).join('') + '</tbody></table></div>' +
      '<p class="muted small">Seçimi kaldırılan ve daha önce bu kaynaktan yayına alınmış göstergeler yayından çıkarılır.</p>';
    $('auto-all').onclick = function () { ['il', 'ilce'].forEach(function (t) { Object.keys(s[t]).forEach(function (k) { s[t][k] = true; }); }); renderAuto(); };
    $('auto-none').onclick = function () { ['il', 'ilce'].forEach(function (t) { Object.keys(s[t]).forEach(function (k) { s[t][k] = false; }); }); renderAuto(); };
  }
  if ($('auto-table')) {
    $('auto-table').addEventListener('change', function (e) {
      if (!e.target.matches('.auto-on')) return;
      var id = e.target.dataset.id, on = e.target.checked;
      $('auto-progress').textContent = on ? 'Paket okunuyor…' : '';
      autoPaket(id).then(function () { AUTO.sec[id].on = on; if (on) AUTO.acik = id; $('auto-progress').textContent = ''; renderAuto(); })
        .catch(function (er) { e.target.checked = false; $('auto-progress').textContent = 'Paket okunamadı: ' + er.message; });
    });
    $('auto-table').addEventListener('click', function (e) {
      var b = e.target.closest('.auto-det'); if (!b) return;
      var id = b.dataset.id;
      if (AUTO.acik === id) { AUTO.acik = null; renderAuto(); return; }
      autoPaket(id).then(function () { AUTO.acik = id; renderAuto(); $('auto-detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); })
        .catch(function (er) { $('auto-progress').textContent = 'Paket okunamadı: ' + er.message; });
    });
    if ($('auto-yeni')) $('auto-yeni').addEventListener('click', autoYeniSec);
    var yf = $('auto-yerel-dosya');
    if (yf) yf.addEventListener('change', function () {
      if (!yf.files.length) return;
      $('auto-progress').textContent = 'Dosya okunuyor…';
      autoYerel(yf.files).catch(function (er) { $('auto-progress').textContent = er.message; }).then(function () { yf.value = ''; });
    });
    $('auto-detail').addEventListener('change', function (e) {
      if (!e.target.matches('.auto-g')) return;
      AUTO.sec[AUTO.acik][e.target.dataset.tur][e.target.dataset.kod] = e.target.checked; renderAuto();
    });
  }
  /* Seçimleri yayındaki veriye uygular. det: il ayrıntı satırları (ilçe göstergesi varsa gerekir). */
  /* Yayındaki göstergenin tanımını paketten günceller. Tür (sayı/oran) ve birim düzeltmeleri de taşınır;
     yön yalnızca yayındaki gösterge yönsüzse alınır (panelde elle verilen yön korunur). */
  function metaGuncelle(mev, g) {
    // tema (kategori) da paketten gelir: toplayıcılardaki ortak tema kuralları yayına böyle yansır
    ['ad', 'kategori', 'alttema', 'birim', 'kaynak', 'kaynak_url', 'aciklama', 'toplanabilir', 'eksik_sifir', 'pay_dagilim', 'ondalik', 'guncel_degil'].forEach(function (f) { if (g[f] != null) mev[f] = g[f]; });
    if (g.guncel_degil == null) delete mev.guncel_degil;   // kaynak yeniden yayımlamaya başladıysa uyarı kalkar
    if (g.yon && g.yon !== 'notr' && (!mev.yon || mev.yon === 'notr')) mev.yon = g.yon;
  }
  function autoMerge(base, det) {
    var uyari = [], ozet = { eklenen: 0, guncellenen: 0, cikarilan: 0 };
    base.gostergeler = base.gostergeler || []; base.degerler = base.degerler || {}; base.turkiye = base.turkiye || {};
    base.otomatik = base.otomatik || {};
    var formulde = function (kod) { return base.gostergeler.concat(base.ilce_gostergeler || []).filter(function (g) { return g.formul && new RegExp('\\b' + kod + '\\b').test(g.formul); }).map(function (g) { return g.kod; }); };
    Object.keys(AUTO.sec).forEach(function (id) {
      var s = AUTO.sec[id], p = AUTO.paket[id]; if (!s || !s.on || !p) return;
      var once = (base.otomatik[id] && base.otomatik[id].kodlar) || { il: [], ilce: [] };
      var yeniIl = Object.keys(s.il).filter(function (k) { return s.il[k]; }), yeniIlce = Object.keys(s.ilce).filter(function (k) { return s.ilce[k]; });
      // çıkarılacaklar
      (once.il || []).filter(function (k) { return yeniIl.indexOf(k) < 0; }).forEach(function (k) {
        var f = formulde(k); if (f.length) { uyari.push(k + ' formüllerde kullanıldığı için yayında bırakıldı (' + f.join(', ') + ').'); yeniIl.push(k); return; }
        base.gostergeler = base.gostergeler.filter(function (g) { return g.kod !== k; }); delete base.degerler[k]; delete base.turkiye[k]; ozet.cikarilan++;
      });
      (once.ilce || []).filter(function (k) { return yeniIlce.indexOf(k) < 0; }).forEach(function (k) {
        var f = formulde(k); if (f.length) { uyari.push(k + ' formüllerde kullanıldığı için yayında bırakıldı.'); yeniIlce.push(k); return; }
        base.ilce_gostergeler = (base.ilce_gostergeler || []).filter(function (g) { return g.kod !== k; });
        if (det) Object.keys(det).forEach(function (pl) { if (det[pl].ilce) delete det[pl].ilce[k]; });
        ozet.cikarilan++;
      });
      // eklenecek / güncellenecek
      p.gostergeler.forEach(function (g) {
        if (!s.il[g.kod]) return;
        var mev = base.gostergeler.filter(function (x) { return x.kod === g.kod; })[0];
        if (mev) { metaGuncelle(mev, g); ozet.guncellenen++; }
        else { base.gostergeler.push(JSON.parse(JSON.stringify(g))); ozet.eklenen++; }
        base.degerler[g.kod] = p.degerler[g.kod];
        if (p.turkiye && p.turkiye[g.kod] && Object.keys(p.turkiye[g.kod]).length) base.turkiye[g.kod] = p.turkiye[g.kod]; else delete base.turkiye[g.kod];
      });
      if (yeniIlce.length) {
        base.ilce_gostergeler = base.ilce_gostergeler || [];
        p.ilce_gostergeler.forEach(function (g) {
          if (!s.ilce[g.kod]) return;
          var mev = base.ilce_gostergeler.filter(function (x) { return x.kod === g.kod; })[0];
          if (mev) { metaGuncelle(mev, g); ozet.guncellenen++; }
          else { base.ilce_gostergeler.push(JSON.parse(JSON.stringify(g))); ozet.eklenen++; }
          var v = p.ilce[g.kod] || {};
          Object.keys(v).forEach(function (y) {
            Object.keys(v[y]).forEach(function (ik) {
              var pl = Math.floor(+ik / 1000); if (!(pl >= 1 && pl <= 81)) return;
              var row = det[pl] = det[pl] || { plaka: pl, ilce: {}, koyler: [] }; row.ilce = row.ilce || {}; row.koyler = row.koyler || [];
              var a = row.ilce[g.kod] = row.ilce[g.kod] || {}; (a[y] = a[y] || {})[ik] = v[y][ik];
            });
          });
        });
      }
      base.otomatik[id] = { alindi: p.alindi, kaynak: p.kaynak, kodlar: { il: yeniIl, ilce: yeniIlce }, bilinen: p.gostergeler.concat(p.ilce_gostergeler).map(function (g) { return g.kod; }) };
    });
    if (det) {
      base.detay = base.detay || {};
      Object.keys(det).forEach(function (pl) {
        var d = det[pl], ys = [], ilc = {};
        Object.keys(d.ilce || {}).forEach(function (k) { Object.keys(d.ilce[k]).forEach(function (y) { ys.push(+y); Object.keys(d.ilce[k][y]).forEach(function (c) { ilc[c] = 1; }); }); });
        (d.koyler || []).forEach(function (k) { Object.keys(k.d || {}).forEach(function (a) { Object.keys(k.d[a]).forEach(function (y) { if (+y > 0) ys.push(+y); }); }); });
        base.detay[pl] = { ilce: Object.keys(ilc).length, koy: (d.koyler || []).length, yillar: ys.length ? [Math.min.apply(null, ys), Math.max.apply(null, ys)] : null };
      });
    }
    return { uyari: uyari, ozet: ozet };
  }
  function autoHazirla() {
    var ids = Object.keys(AUTO.sec).filter(function (id) { return AUTO.sec[id].on; });
    return Promise.all(ids.map(autoPaket)).then(function () {
      var base = S.live ? JSON.parse(JSON.stringify(S.live)) : { gostergeler: [], degerler: {}, turkiye: {} };
      var ilceLazim = ids.some(function (id) {
        var s = AUTO.sec[id], once = ((base.otomatik || {})[id] || { kodlar: {} }).kodlar.ilce || [];
        return Object.keys(s.ilce).some(function (k) { return s.ilce[k]; }) || once.length;
      });
      return (ilceLazim ? loadDetails() : Promise.resolve(null)).then(function (det) {
        var r = autoMerge(base, det);
        VK.prepare(base); // biçim denetimi: hata varsa burada fırlatır
        return { ds: base, det: det, r: r };
      });
    });
  }
  if ($('auto-publish')) {
    $('auto-publish').onclick = function () {
      var btn = this; btn.disabled = true; btn.textContent = 'Yayınlanıyor…';
      autoHazirla().then(function (x) {
        return publish(x.ds, x.det).then(function () {
          A().toast('Yayına eklendi: ' + x.r.ozet.eklenen + ' yeni, ' + x.r.ozet.guncellenen + ' güncellenen' + (x.r.ozet.cikarilan ? ', ' + x.r.ozet.cikarilan + ' çıkarılan' : '') + ' gösterge.');
          $('auto-progress').textContent = x.r.uyari.join(' ');
          Object.keys(AUTO.sec).forEach(function (id) { AUTO.sec[id].on = false; }); AUTO.acik = null; renderAuto();
        });
      }).catch(function (e) { if (e.message !== '401') A().toast('Yayınlanamadı: ' + e.message, true); })
        .finally(function () { btn.textContent = 'Seçilenleri yayına ekle'; renderAuto(); });
    };
    $('auto-preview').onclick = function () {
      var btn = this; btn.disabled = true;
      autoHazirla().then(function (x) {
        var go = function (det) {
          x.ds.detay_veri = det || {};
          try { localStorage.setItem('vk_preview', JSON.stringify(x.ds)); }
          catch (e) {
            Object.keys(x.ds.detay_veri).forEach(function (k) { x.ds.detay_veri[k] = { plaka: x.ds.detay_veri[k].plaka, ilce: x.ds.detay_veri[k].ilce, koyler: [] }; });
            try { localStorage.setItem('vk_preview', JSON.stringify(x.ds)); } catch (e2) { A().toast('Önizleme için veri çok büyük: ' + e2.message, true); return; }
          }
          window.open('veri-koprusu/?onizleme=1', '_blank', 'noopener');
        };
        if (x.det) go(x.det); else return loadDetails().then(go, function () { go({}); });
      }).catch(function (e) { if (e.message !== '401') A().toast('Önizleme hazırlanamadı: ' + e.message, true); })
        .finally(function () { btn.disabled = false; });
    };
  }

  window.VKADM = { open: open, _parse: function (wb) { return parseWorkbook(wb); }, _autoMerge: function (base, det, auto) { if (auto) { AUTO.sec = auto.sec; AUTO.paket = auto.paket; } return autoMerge(base, det); } };
})();
