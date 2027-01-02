/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    Dosya Dönüştürücü: tüm dönüşümler tarayıcıda yapılır, dosyalar hiçbir sunucuya gönderilmez. */
(function () {
  'use strict';

  var BETIK = document.currentScript;
  var LIB = new URL('lib/', BETIK.src).href;
  var kok = document.getElementById('donusturucu');
  if (!kok) return;

  /* ================= Yardımcılar ================= */

  function el(tag, ozellik) {
    var e = document.createElement(tag);
    if (ozellik) Object.keys(ozellik).forEach(function (k) {
      var v = ozellik[k];
      if (v == null || v === false) return;
      if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else e.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x != null && x !== false) e.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return e;
  }

  var SAYI = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
  function boyut(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return SAYI.format(n / 1024) + ' KB';
    return SAYI.format(n / 1048576) + ' MB';
  }
  function uzanti(ad) { var m = /\.([^.]+)$/.exec(ad || ''); return m ? m[1].toLowerCase() : ''; }
  function tabanAd(ad) { return String(ad || 'dosya').replace(/\.[^.]+$/, '') || 'dosya'; }
  function guvenliAd(s) { return String(s).replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'dosya'; }
  function bekle(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hata(mesaj) { var e = new Error(mesaj); e.kullanici = true; return e; }

  /* ---------- Kütüphaneleri gerektiğinde yükle ---------- */
  var betikler = {};
  function betik(ad) {
    if (!betikler[ad]) betikler[ad] = new Promise(function (ok, red) {
      var s = document.createElement('script');
      s.src = LIB + ad; s.async = true;
      s.onload = function () { ok(); };
      s.onerror = function () { delete betikler[ad]; red(hata('Gerekli bileşen yüklenemedi (' + ad + '). İnternet bağlantınızı kontrol edip yeniden deneyin.')); };
      document.head.appendChild(s);
    });
    return betikler[ad];
  }
  var kutuphaneler = {};
  function kutuphane(ad) {
    if (kutuphaneler[ad]) return kutuphaneler[ad];
    var p;
    if (ad === 'jspdf') p = betik('jspdf.umd.min.js').then(function () { return betik('jspdf.plugin.autotable.min.js'); }).then(function () { return window.jspdf.jsPDF; });
    else if (ad === 'pdflib') p = betik('pdf-lib.min.js').then(function () { return window.PDFLib; });
    else if (ad === 'mammoth') p = betik('mammoth.browser.min.js').then(function () { return window.mammoth; });
    else if (ad === 'fflate') p = betik('fflate.min.js').then(function () { return window.fflate; });
    else if (ad === 'heic') p = betik('heic2any.min.js').then(function () { return window.heic2any; });
    else if (ad === 'pdfjs') p = import(LIB + 'pdf.min.mjs').then(function (m) { m.GlobalWorkerOptions.workerSrc = LIB + 'pdf.worker.min.mjs'; return m; });
    kutuphaneler[ad] = p.catch(function (e) { delete kutuphaneler[ad]; throw e.kullanici ? e : hata('Gerekli bileşen yüklenemedi. Sayfayı yenileyip yeniden deneyin.'); });
    return kutuphaneler[ad];
  }
  function tablo(doc, ayar) { return window.autoTable(doc, ayar); }

  /* ---------- Excel işçisi (SheetJS ayrı iş parçacığında) ---------- */
  var isci = null, isciNo = 0, bekleyen = {};
  function isciKapat(neden) {
    if (isci) { isci.terminate(); isci = null; }
    Object.keys(bekleyen).forEach(function (k) { bekleyen[k].red(hata(neden)); clearTimeout(bekleyen[k].zaman); delete bekleyen[k]; });
  }
  function excelIs(mesaj, sure) {
    if (!isci) {
      isci = new Worker(LIB + 'xlsx-isci.js');
      isci.onmessage = function (e) {
        var b = bekleyen[e.data.id]; if (!b) return;
        clearTimeout(b.zaman); delete bekleyen[e.data.id];
        if (e.data.ok) b.ok(e.data.sonuc); else b.red(hata('Dosya okunamadı: ' + e.data.hata));
      };
      isci.onerror = function () { isciKapat('Excel dosyası işlenemedi. Dosya bozuk ya da desteklenmeyen bir biçimde olabilir.'); };
    }
    return new Promise(function (ok, red) {
      var id = ++isciNo;
      bekleyen[id] = { ok: ok, red: red, zaman: setTimeout(function () { isciKapat('İşlem çok uzun sürdü ve durduruldu. Dosya çok büyük ya da bozuk olabilir.'); }, sure || 120000) };
      mesaj.id = id;
      isci.postMessage(mesaj, mesaj.veri ? [mesaj.veri] : []);
    });
  }

  /* ---------- PDF yazı tipi (Türkçe karakterli Noto Sans) ---------- */
  var fontSozu = null;
  function base64(buf) {
    var u8 = new Uint8Array(buf), s = '', P = 0x8000;
    for (var i = 0; i < u8.length; i += P) s += String.fromCharCode.apply(null, u8.subarray(i, i + P));
    return btoa(s);
  }
  function fontlar() {
    if (!fontSozu) {
      var ad = { normal: 'NotoSans-400Regular.ttf', bold: 'NotoSans-700Bold.ttf', italic: 'NotoSans-400Regular_Italic.ttf', bolditalic: 'NotoSans-700Bold_Italic.ttf' };
      fontSozu = Promise.all(Object.keys(ad).map(function (k) {
        return fetch(LIB + ad[k]).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return [k, base64(b)]; });
      })).then(function (l) { var o = {}; l.forEach(function (x) { o[x[0]] = x[1]; }); return o; })
        .catch(function () { fontSozu = null; throw hata('Yazı tipi yüklenemedi. İnternet bağlantınızı kontrol edin.'); });
    }
    return fontSozu;
  }
  function pdfFont(doc, F) {
    ['normal', 'bold', 'italic', 'bolditalic'].forEach(function (k) {
      doc.addFileToVFS('Noto-' + k + '.ttf', F[k]);
      doc.addFont('Noto-' + k + '.ttf', 'Noto', k);
    });
    doc.setFont('Noto', 'normal');
  }
  function sayfaNumarasi(doc, ad, hiza) {
    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p);
      var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
      doc.setFont('Noto', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120, 123, 128);
      if (hiza === 'orta') doc.text(String(p), W / 2, H - 18, { align: 'center' });
      else {
        doc.text(p + ' / ' + n, W - 28, H - 14, { align: 'right' });
        if (ad) doc.text(ad.length > 70 ? ad.slice(0, 67) + '…' : ad, 28, H - 14);
      }
    }
  }
  var KAGIT = { a4: [595.28, 841.89], a3: [841.89, 1190.55], letter: [612, 792] };

  /* ---------- Metin ve CSV ---------- */
  function metinCoz(buf) {
    var u8 = new Uint8Array(buf);
    if (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) return new TextDecoder('utf-8').decode(u8.subarray(3));
    if (u8[0] === 0xFF && u8[1] === 0xFE) return new TextDecoder('utf-16le').decode(u8.subarray(2));
    if (u8[0] === 0xFE && u8[1] === 0xFF) return new TextDecoder('utf-16be').decode(u8.subarray(2));
    try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); }
    catch (e) { return new TextDecoder('windows-1254').decode(u8); }
  }
  function ayracBul(metin) {
    var satirlar = metin.slice(0, 50000).split(/\r?\n/).filter(function (l) { return l.trim(); }).slice(0, 40);
    var en = ',', puan = -1;
    [';', '\t', ',', '|'].forEach(function (a) {
      var sayilar = satirlar.map(function (l) {
        var n = 0, tirnak = false;
        for (var i = 0; i < l.length; i++) { var c = l[i]; if (c === '"') tirnak = !tirnak; else if (c === a && !tirnak) n++; }
        return n;
      });
      var esit = {}; sayilar.forEach(function (n) { if (n > 0) esit[n] = (esit[n] || 0) + 1; });
      var mod = 0, modSay = 0; Object.keys(esit).forEach(function (k) { if (esit[k] > modSay) { modSay = esit[k]; mod = +k; } });
      var p = modSay * 100 + mod;
      if (p > puan) { puan = p; en = a; }
    });
    return en;
  }
  function csvCoz(metin, ayrac) {
    var satirlar = [], satir = [], alan = '', tirnak = false, i = 0, n = metin.length;
    while (i < n) {
      var c = metin[i];
      if (tirnak) {
        if (c === '"') { if (metin[i + 1] === '"') { alan += '"'; i += 2; continue; } tirnak = false; i++; continue; }
        alan += c; i++; continue;
      }
      if (c === '"' && alan === '') { tirnak = true; i++; continue; }
      if (c === ayrac) { satir.push(alan); alan = ''; i++; continue; }
      if (c === '\r' || c === '\n') {
        satir.push(alan); satirlar.push(satir); satir = []; alan = '';
        if (c === '\r' && metin[i + 1] === '\n') i++;
        i++; continue;
      }
      alan += c; i++;
    }
    if (alan !== '' || satir.length) { satir.push(alan); satirlar.push(satir); }
    while (satirlar.length && satirlar[satirlar.length - 1].every(function (v) { return v.trim() === ''; })) satirlar.pop();
    var gen = satirlar.reduce(function (m, s) { return Math.max(m, s.length); }, 0);
    satirlar.forEach(function (s) { while (s.length < gen) s.push(''); });
    return satirlar;
  }
  var TR_SAYI = /^[-+]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/;
  var EN_SAYI = /^[-+]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/;
  function ondalikBul(satirlar, ayrac) {
    var tr = 0, en = 0;
    for (var i = 0; i < Math.min(satirlar.length, 500); i++) satirlar[i].forEach(function (v) {
      v = v.trim();
      if (/^[-+]?\d+,\d+$/.test(v) || /^[-+]?\d{1,3}(\.\d{3})+,\d+$/.test(v)) tr++;
      else if (/^[-+]?\d+\.\d+$/.test(v) && !/^[-+]?\d{1,3}\.\d{3}$/.test(v)) en++;
      else if (/^[-+]?\d{1,3}(,\d{3})+\.\d+$/.test(v)) en++;
    });
    if (tr === en) return ayrac === ';' ? ',' : '.';
    return tr > en ? ',' : '.';
  }
  function sayiTani(v, ondalik) {
    var s = String(v).trim().replace(/\u00a0/g, '');
    if (!s || s.length > 22) return null;
    if (/^[-+]?0\d/.test(s) && !/^[-+]?0[.,]/.test(s)) return null;      // 0532…, 01234 gibi kodlar metin kalır
    var d = s.replace(/^[-+]/, '').replace(/[.,]/g, '');
    if (/^\d+$/.test(d) && d.length > 15) return null;                     // IBAN, uzun kimlik numaraları
    if (ondalik === ',') { if (!TR_SAYI.test(s)) return null; return Number(s.replace(/\./g, '').replace(',', '.')); }
    if (!EN_SAYI.test(s)) return null;
    return Number(s.replace(/,/g, ''));
  }
  function tarihTani(v) {
    var s = String(v).trim(), m, y, a, g, sa = 0, dk = 0, sn = 0, zaman = false;
    if ((m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s))) { g = +m[1]; a = +m[2]; y = +m[3]; if (m[4]) { zaman = true; sa = +m[4]; dk = +m[5]; sn = +(m[6] || 0); } }
    else if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s))) { y = +m[1]; a = +m[2]; g = +m[3]; if (m[4]) { zaman = true; sa = +m[4]; dk = +m[5]; sn = +(m[6] || 0); } }
    else return null;
    if (a < 1 || a > 12 || g < 1 || g > 31 || y < 1900 || y > 2200 || sa > 23 || dk > 59 || sn > 59) return null;
    var t = Date.UTC(y, a - 1, g);
    if (new Date(t).getUTCDate() !== g) return null;
    return { seri: (t - Date.UTC(1899, 11, 30)) / 86400000 + (sa * 3600 + dk * 60 + sn) / 86400, zaman: zaman };
  }

  /* ---------- Windows-1254 (Türkçe) kodlama ---------- */
  var CP1254 = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x0178: 0x9F, 0x011E: 0xD0, 0x0130: 0xDD, 0x015E: 0xDE, 0x011F: 0xF0, 0x0131: 0xFD, 0x015F: 0xFE };
  var LATIN1_DISI = { 0xD0: 1, 0xDD: 1, 0xDE: 1, 0xF0: 1, 0xFD: 1, 0xFE: 1 };
  function cp1254(metin) {
    var cikti = [], kayip = 0;
    for (var ch of metin) {
      var k = ch.codePointAt(0);
      if (k < 0x80) cikti.push(k);
      else if (CP1254[k]) cikti.push(CP1254[k]);
      else if (k >= 0xA0 && k <= 0xFF && !LATIN1_DISI[k]) cikti.push(k);
      else { cikti.push(0x3F); kayip++; }
    }
    return { bayt: new Uint8Array(cikti), kayip: kayip };
  }

  /* ---------- Görseller ---------- */
  function heicMi(f) { return /\.(heic|heif)$/i.test(f.name) || /image\/hei[cf]/.test(f.type); }
  function imgAc(blob) {
    return new Promise(function (ok, red) {
      var u = URL.createObjectURL(blob), i = new Image();
      i.onload = function () { ok(i); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); };
      i.onerror = function () { URL.revokeObjectURL(u); red(new Error('çözülemedi')); };
      i.src = u;
    });
  }
  async function gorselAc(dosya) {
    try { return await createImageBitmap(dosya, { imageOrientation: 'from-image' }); }
    catch (e) {
      if (heicMi(dosya)) {
        var h = await kutuphane('heic');
        var o;
        try { o = await h({ blob: dosya, toType: 'image/jpeg', quality: 0.92 }); }
        catch (e2) { throw hata(dosya.name + ' açılamadı: HEIC dosyası çözülemedi.'); }
        if (Array.isArray(o)) o = o[0];
        return createImageBitmap(o);
      }
      try { return await imgAc(dosya); }
      catch (e3) { throw hata(dosya.name + ' açılamadı: görsel bozuk ya da tarayıcının desteklemediği bir biçimde.'); }
    }
  }
  function gorselBoyut(g) { return { w: g.naturalWidth || g.width, h: g.naturalHeight || g.height }; }
  function kanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function ciz(g, w, h, beyaz) {
    var b = gorselBoyut(g), kaynak = g, kw = b.w, kh = b.h;
    // Çok küçültmede kaliteyi korumak için adım adım yarıya indir
    while (kw / 2 >= w && kh / 2 >= h) {
      var ara = kanvas(kw / 2, kh / 2), ac = ara.getContext('2d');
      ac.imageSmoothingQuality = 'high'; ac.drawImage(kaynak, 0, 0, ara.width, ara.height);
      kaynak = ara; kw = ara.width; kh = ara.height;
    }
    var c = kanvas(w, h), x = c.getContext('2d');
    if (beyaz) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    x.imageSmoothingQuality = 'high';
    x.drawImage(kaynak, 0, 0, c.width, c.height);
    return c;
  }
  function kanvasBlob(c, tur, kalite) {
    return new Promise(function (ok, red) { c.toBlob(function (b) { b ? ok(b) : red(hata('Görsel oluşturulamadı (bellek yetersiz olabilir).')); }, tur, kalite); });
  }
  function saydamMi(c) {
    var x = c.getContext('2d'), w = c.width, h = c.height;
    var d = x.getImageData(0, 0, w, h).data, adim = Math.max(4, Math.floor(d.length / 4 / 200000)) * 4;
    for (var i = 3; i < d.length; i += adim) if (d[i] < 250) return true;
    return false;
  }
  function jpegYon(buf) {
    var v = new DataView(buf);
    if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return 0;
    var o = 2;
    while (o + 4 < v.byteLength) {
      var m = v.getUint16(o), uz = v.getUint16(o + 2);
      if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
        var t = o + 10, kucuk = v.getUint16(t) === 0x4949;
        var ifd = t + v.getUint32(t + 4, kucuk), say = v.getUint16(ifd, kucuk);
        for (var i = 0; i < say; i++) {
          var g = ifd + 2 + i * 12;
          if (g + 10 > v.byteLength) break;
          if (v.getUint16(g, kucuk) === 0x0112) return v.getUint16(g + 8, kucuk);
        }
        return 1;
      }
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
      o += 2 + uz;
    }
    return 1;
  }

  /* ---------- ZIP ---------- */
  function tekilAdlar(liste) {
    var goruldu = {};
    return liste.map(function (s) {
      var ad = s.ad, k = 2;
      while (goruldu[ad.toLowerCase()]) ad = tabanAd(s.ad) + ' (' + (k++) + ')' + (uzanti(s.ad) ? '.' + uzanti(s.ad) : '');
      goruldu[ad.toLowerCase()] = true;
      return ad;
    });
  }
  async function zipYap(liste) {
    var f = await kutuphane('fflate'), adlar = tekilAdlar(liste), o = {};
    for (var i = 0; i < liste.length; i++) {
      var u8 = new Uint8Array(await liste[i].blob.arrayBuffer());
      o[adlar[i]] = [u8, { level: /\.(csv|txt)$/i.test(adlar[i]) ? 6 : 0 }];
    }
    return new Blob([f.zipSync(o)], { type: 'application/zip' });
  }

  /* ---------- Sayfa aralığı ("1-3, 5, 8-") ---------- */
  function aralikCoz(metin, n) {
    var gruplar = [];
    String(metin || '').split(/[,;]/).forEach(function (p) {
      p = p.trim(); if (!p) return;
      var m = /^(\d*)\s*[-–]\s*(\d*)$/.exec(p), a, b;
      if (m) { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; }
      else if (/^\d+$/.test(p)) { a = b = +p; }
      else throw hata('Sayfa aralığı anlaşılamadı: "' + p + '". Örnek: 1-3, 5, 8-');
      if (a < 1 || b > n || a > b) throw hata('Geçersiz sayfa aralığı: "' + p + '" (belgede ' + n + ' sayfa var).');
      var g = []; for (var i = a; i <= b; i++) g.push(i); gruplar.push(g);
    });
    return gruplar;
  }

  async function pdfLibAc(PDFLib, buf, ad) {
    try { return await PDFLib.PDFDocument.load(buf, { updateMetadata: false }); }
    catch (e) {
      if (/encrypt/i.test(e && (e.name + e.message))) throw hata(ad + ' parola ya da düzenleme korumalı. Korumayı kaldırdıktan sonra yeniden deneyin.');
      throw hata(ad + ' okunamadı: dosya bozuk ya da geçerli bir PDF değil.');
    }
  }
  async function pdfjsAc(buf, ad) {
    var pdfjs = await kutuphane('pdfjs');
    try { return await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false }).promise; }
    catch (e) {
      if (e && e.name === 'PasswordException') throw hata(ad + ' parola korumalı; açmak için parola gerekiyor.');
      throw hata(ad + ' okunamadı: dosya bozuk ya da geçerli bir PDF değil.');
    }
  }
  function uretici(doc, ad) {
    doc.setTitle(ad); doc.setCreator('Dosya Dönüştürücü — msabridogruyol.com'); doc.setProducer('msabridogruyol.com');
  }

  /* ================= Dönüşümler ================= */

  /* ---------- Excel → PDF ---------- */
  function excelYerlesim(t, s) {
    var gizli = t.genislik.map(function (g) { return g === -1; });
    var tut = []; for (var k = 0; k < (t.satirlar[0] || []).length; k++) if (!gizli[k]) tut.push(k);
    var dogal = tut.map(function (k) {
      var g = t.genislik[k];
      if (!(g > 0)) {
        g = 3;
        for (var r = 0; r < Math.min(t.satirlar.length, 400); r++) g = Math.max(g, Math.min(40, (t.satirlar[r][k] || '').length + 1));
      }
      return Math.max(3, Math.min(60, g));
    });
    var PT = 9 * 0.56, PAD = 6;
    var toplam = dogal.reduce(function (a, g) { return a + g * PT + PAD; }, 0);
    var kg = KAGIT[s.kagit] || KAGIT.a4, KENAR = 28;
    var yon = s.yon === 'oto' ? (toplam > (kg[0] - 2 * KENAR) * 1.04 ? 'l' : 'p') : s.yon;
    var genis = (yon === 'l' ? kg[1] : kg[0]) - 2 * KENAR;
    var oran = s.sigdir && toplam > genis ? genis / toplam : 1;
    var yay = s.sigdir && toplam < genis && toplam > genis * 0.45 ? genis / toplam : 1;
    return { tut: tut, yon: yon, punto: Math.max(5, 9 * oran), genislik: dogal.map(function (g) { return (g * PT + PAD) * oran * yay; }), kenar: KENAR, sigdi: oran };
  }
  function excelGovde(t, y, baslikVar) {
    var kapali = {}, yay = {};
    t.birlesik.forEach(function (m) {
      yay[m.s.r + ':' + m.s.c] = { rowSpan: m.e.r - m.s.r + 1, colSpan: m.e.c - m.s.c + 1, er: m.e.r, ec: m.e.c };
      for (var r = m.s.r; r <= m.e.r; r++) for (var c = m.s.c; c <= m.e.c; c++) if (r !== m.s.r || c !== m.s.c) kapali[r + ':' + c] = true;
    });
    var konum = {}; y.tut.forEach(function (k, i) { konum[k] = i; });
    var satirlar = t.satirlar.map(function (satir, r) {
      var hucreler = [];
      y.tut.forEach(function (k) {
        if (kapali[r + ':' + k]) return;
        var h = { content: satir[k] || '' };
        if (t.sayisal[r][k]) h.styles = { halign: 'right' };
        var sp = yay[r + ':' + k];
        if (sp) {
          var cs = 0; for (var c = k; c <= sp.ec; c++) if (konum[c] != null) cs++;
          if (cs > 1) h.colSpan = cs;
          var rs = baslikVar && r === 0 ? 1 : sp.rowSpan;
          if (rs > 1) h.rowSpan = rs;
          if (cs > 1 || rs > 1) { h.styles = h.styles || {}; h.styles.halign = h.styles.halign || 'center'; }
        }
        hucreler.push(h);
      });
      return hucreler;
    });
    if (baslikVar) {
      // Başlıktan gövdeye taşan birleştirmelerin altındaki hücreleri geri ekle
      t.birlesik.forEach(function (m) {
        if (m.s.r !== 0 || m.e.r === 0) return;
        for (var r = 1; r <= m.e.r; r++) for (var c = m.s.c; c <= m.e.c; c++) if (konum[c] != null) delete kapali[r + ':' + c];
      });
    }
    return satirlar;
  }
  // Tablonun üstündeki tek hücrelik başlık satırları (ör. birleştirilmiş rapor adı) tablo başlığı sayılmaz
  function baslikSatirlari(t) {
    var gen = (t.satirlar[0] || []).length, ust = [];
    if (gen < 3) return ust;
    for (var r = 0; r < Math.min(3, t.satirlar.length - 2); r++) {
      var dolu = t.satirlar[r].filter(function (v) { return String(v).trim(); });
      if (dolu.length === 1 && !t.sayisal[r].some(Boolean)) ust.push(dolu[0]); else break;
    }
    return ust;
  }
  function altTablo(t, n) {
    return {
      ad: t.ad, satirlar: t.satirlar.slice(n), sayisal: t.sayisal.slice(n), genislik: t.genislik,
      birlesik: t.birlesik.filter(function (m) { return m.s.r >= n; }).map(function (m) { return { s: { r: m.s.r - n, c: m.s.c }, e: { r: m.e.r - n, c: m.e.c } }; })
    };
  }
  // "88,503.45" → "88.503,45", "76.4%" → "%76,4"
  function trSayi(t) {
    t.satirlar.forEach(function (s, r) {
      s.forEach(function (v, c) {
        if (!t.sayisal[r][c] || !v) return;
        var y = v.replace(/[.,]/g, function (x) { return x === ',' ? '.' : ','; });
        var m = /^(-?)([\d.,]+)\s?%$/.exec(y); if (m) y = m[1] + '%' + m[2];
        s[c] = y;
      });
    });
  }
  async function excelPdf(dosyalar, s, ilerle, uyar) {
    var jsPDF = await kutuphane('jspdf'), F = await fontlar(), cikti = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], ad = d.dosya.name;
      ilerle(ad + ' okunuyor…', i / dosyalar.length);
      var buf = await d.dosya.arrayBuffer(), tablolar;
      if (/^(csv|tsv|txt)$/.test(uzanti(ad))) {
        var metin = metinCoz(buf), ay = uzanti(ad) === 'tsv' ? '\t' : ayracBul(metin), satirlar = csvCoz(metin, ay), od = ondalikBul(satirlar, ay);
        tablolar = [{ ad: tabanAd(ad), satirlar: satirlar, sayisal: satirlar.map(function (r) { return r.map(function (v) { return sayiTani(v, od) !== null; }); }), birlesik: [], genislik: [] }];
      } else {
        var secili = (d.sayfalar || []).filter(function (x) { return x.secili; }).map(function (x) { return x.ad; });
        if (!secili.length) throw hata(ad + ': en az bir çalışma sayfası seçin.');
        tablolar = await excelIs({ tur: 'tablo', veri: buf, sayfalar: secili, trTarih: s.sayi === 'tr' });
      }
      if (s.sayi === 'tr') tablolar.forEach(trSayi);
      var dolu = tablolar.filter(function (t) { return t.satirlar.length; });
      tablolar.filter(function (t) { return !t.satirlar.length; }).forEach(function (t) { uyar(ad + ' › "' + t.ad + '" sayfası boş olduğu için atlandı.'); });
      tablolar.filter(function (t) { return t.kesildi; }).forEach(function (t) { uyar(ad + ' › "' + t.ad + '" sayfasının yalnızca ilk 50.000 satırı aktarıldı.'); });
      if (!dolu.length) { uyar(ad + ' içinde aktarılacak veri bulunamadı.'); continue; }
      var doc = null;
      for (var j = 0; j < dolu.length; j++) {
        var t = dolu[j], y = excelYerlesim(t, s);
        ilerle(ad + ' › ' + t.ad + ' (' + SAYI.format(t.satirlar.length) + ' satır) PDF’e yazılıyor…', (i + (j + 0.5) / dolu.length) / dosyalar.length);
        await bekle(20);
        if (!doc) { doc = new jsPDF({ unit: 'pt', format: s.kagit, orientation: y.yon, compress: true }); pdfFont(doc, F); }
        else doc.addPage(s.kagit, y.yon);
        var basY = y.kenar, ustlar = baslikSatirlari(t);
        if (dolu.length > 1) {
          doc.setFont('Noto', 'bold'); doc.setFontSize(11); doc.setTextColor(20, 32, 59);
          doc.text(t.ad, y.kenar, y.kenar + 8); basY = y.kenar + 20;
        }
        ustlar.forEach(function (m, k) {
          doc.setFont('Noto', k ? 'normal' : 'bold'); doc.setFontSize(k ? 9.5 : 12); doc.setTextColor(20, 32, 59);
          var sat = doc.splitTextToSize(m, (doc.internal.pageSize.getWidth() - 2 * y.kenar));
          doc.text(sat, y.kenar, basY + (k ? 9 : 10)); basY += sat.length * (k ? 12 : 15) + 3;
        });
        if (ustlar.length) { basY += 4; t = altTablo(t, ustlar.length); }
        var baslikVar = s.baslik && t.satirlar.length > 1;
        var govde = excelGovde(t, y, baslikVar);
        var kolon = {}; y.genislik.forEach(function (g, k) { kolon[k] = { cellWidth: g }; });
        var cizgi = s.cizgi;
        tablo(doc, {
          head: baslikVar ? [govde[0]] : [], body: baslikVar ? govde.slice(1) : govde, startY: basY,
          margin: { top: y.kenar, left: y.kenar, right: y.kenar, bottom: y.kenar + 10 },
          theme: cizgi ? 'grid' : 'plain', columnStyles: kolon, tableWidth: 'wrap',
          styles: { font: 'Noto', fontStyle: 'normal', fontSize: y.punto, cellPadding: Math.max(1.5, y.punto * 0.32), overflow: 'linebreak', textColor: [27, 34, 51], lineColor: [196, 198, 202], lineWidth: cizgi ? 0.4 : 0, valign: 'middle' },
          headStyles: { font: 'Noto', fontStyle: 'bold', fillColor: [20, 32, 59], textColor: [243, 243, 244], lineColor: [20, 32, 59] },
          alternateRowStyles: cizgi ? {} : { fillColor: [244, 244, 246] },
          horizontalPageBreak: !s.sigdir, horizontalPageBreakRepeat: s.sigdir ? null : 0,
          rowPageBreak: 'avoid'
        });
        if (y.sigdi < 0.55 && s.sigdir) uyar(ad + ' › "' + t.ad + '" çok geniş; sığdırmak için yazı küçük ölçeklendi. Okunabilirlik için "sığdır" seçeneğini kapatıp tabloyu sayfalara bölebilirsiniz.');
      }
      if (s.no) sayfaNumarasi(doc, ad);
      doc.setProperties({ title: tabanAd(ad), creator: 'Dosya Dönüştürücü — msabridogruyol.com' });
      cikti.push({ ad: tabanAd(ad) + '.pdf', blob: doc.output('blob') });
    }
    return cikti;
  }

  /* ---------- Word → PDF ---------- */
  function Yerlesim(doc, o) {
    this.doc = doc; this.k = o.kenar; this.temel = o.punto;
    this.W = doc.internal.pageSize.getWidth(); this.H = doc.internal.pageSize.getHeight();
    this.y = this.k; this.girinti = 0; this.gorseller = o.gorseller;
  }
  Yerlesim.prototype.yer = function (h) {
    if (this.y + h > this.H - this.k && this.y > this.k + 1) { this.doc.addPage(); this.y = this.k; return true; }
    return false;
  };
  Yerlesim.prototype.stil = function (st) {
    this.doc.setFont('Noto', st.b && st.i ? 'bolditalic' : st.b ? 'bold' : st.i ? 'italic' : 'normal');
    this.doc.setFontSize(st.punto);
  };
  Yerlesim.prototype.parcala = function (dugum, st, cikti) {
    var self = this;
    dugum.childNodes.forEach(function (n) {
      if (n.nodeType === 3) {
        n.textContent.replace(/[\t\r\n ]+/g, ' ').split(/( )/).forEach(function (p) { if (p) cikti.push({ m: p, st: st, bosluk: p === ' ' }); });
        return;
      }
      if (n.nodeType !== 1) return;
      var t = n.tagName.toLowerCase(), y = Object.assign({}, st);
      if (t === 'br') { cikti.push({ br: true, st: st }); return; }
      if (t === 'img') { cikti.push({ img: n }); return; }
      if (t === 'strong' || t === 'b') y.b = true;
      else if (t === 'em' || t === 'i') y.i = true;
      else if (t === 'u') y.u = true;
      else if (t === 's' || t === 'del') y.ustu = true;
      else if (t === 'a' && n.getAttribute('href') && /^(https?:|mailto:)/i.test(n.getAttribute('href'))) y.link = n.getAttribute('href');
      else if (t === 'sup' || t === 'sub') y.punto = st.punto * 0.7;
      self.parcala(n, y, cikti);
    });
    return cikti;
  };
  Yerlesim.prototype.paragraf = function (parcalar, o) {
    var self = this, doc = this.doc, x0 = this.k + this.girinti + (o.girinti || 0), gen = this.W - this.k - x0;
    var satir = [], w = 0, bekleyenBosluk = 0, ilk = true;
    if (o.once) this.y += o.once;
    function bas() {
      var buyuk = satir.reduce(function (m, p) { return Math.max(m, p.st.punto); }, o.punto);
      var yuk = buyuk * (o.aralik || 1.38);
      self.yer(yuk);
      var taban = self.y + buyuk * 1.02, x = x0;
      if (ilk && o.isaret) {
        self.stil({ punto: o.punto, b: o.isaretKalin });
        doc.setTextColor(27, 34, 51);
        doc.text(o.isaret, x0 - 4, taban, { align: 'right' });
      }
      satir.forEach(function (p) {
        if (p.bosluk) { x += p.w; return; }
        self.stil(p.st);
        if (p.st.link) doc.setTextColor(30, 80, 160); else doc.setTextColor(o.renk ? o.renk[0] : 27, o.renk ? o.renk[1] : 34, o.renk ? o.renk[2] : 51);
        doc.text(p.m, x, taban);
        if (p.st.u || p.st.link) { doc.setLineWidth(0.5); doc.setDrawColor(p.st.link ? 30 : 27, p.st.link ? 80 : 34, p.st.link ? 160 : 51); doc.line(x, taban + 1.6, x + p.w, taban + 1.6); }
        if (p.st.ustu) { doc.setLineWidth(0.5); doc.line(x, taban - p.st.punto * 0.3, x + p.w, taban - p.st.punto * 0.3); }
        if (p.st.link) doc.link(x, taban - p.st.punto, p.w, p.st.punto * 1.2, { url: p.st.link });
        x += p.w;
      });
      self.y += yuk; satir = []; w = 0; bekleyenBosluk = 0; ilk = false;
    }
    parcalar.forEach(function (p) {
      if (p.img) { if (satir.length) bas(); self.gorsel(p.img); ilk = false; return; }
      if (p.br) { bas(); return; }
      if (p.bosluk) { if (satir.length) { self.stil(p.st); bekleyenBosluk = doc.getTextWidth(' '); } return; }
      self.stil(p.st);
      var pw = doc.getTextWidth(p.m);
      if (satir.length && w + bekleyenBosluk + pw > gen) bas();
      if (pw > gen) {
        // Satıra sığmayan uzun sözcüğü (adres, bağlantı) karakterlerle böl
        var parca = '';
        for (var ch of p.m) {
          if (doc.getTextWidth(parca + ch) > gen - w && parca) { satir.push({ m: parca, st: p.st, w: doc.getTextWidth(parca) }); bas(); self.stil(p.st); parca = ''; }
          parca += ch;
        }
        p = { m: parca, st: p.st }; pw = doc.getTextWidth(parca);
      }
      if (satir.length && bekleyenBosluk) { satir.push({ bosluk: true, w: bekleyenBosluk, st: p.st }); w += bekleyenBosluk; }
      bekleyenBosluk = 0;
      satir.push({ m: p.m, st: p.st, w: pw }); w += pw;
    });
    if (satir.length) bas();
    if (o.sonra) this.y += o.sonra;
  };
  Yerlesim.prototype.gorsel = function (img) {
    var g = this.gorseller.get(img);
    if (!g) return;
    var enGen = this.W - 2 * this.k - this.girinti, enYuk = this.H - 2 * this.k;
    var w = g.w * 0.75, h = g.h * 0.75;
    if (g.ptW) { w = g.ptW; h = g.ptH; }
    var o = Math.min(1, enGen / w, enYuk / h); w *= o; h *= o;
    this.yer(h + 4);
    this.doc.addImage(g.veri, g.tur, this.k + this.girinti, this.y + 2, w, h, undefined, 'FAST');
    this.y += h + 8;
  };
  Yerlesim.prototype.liste = function (ul, seviye) {
    var self = this, sirali = ul.tagName.toLowerCase() === 'ol', no = parseInt(ul.getAttribute('start') || '1', 10);
    Array.prototype.forEach.call(ul.children, function (li) {
      if (li.tagName.toLowerCase() !== 'li') return;
      var isaret = sirali ? (no++) + '.' : (seviye % 2 ? '–' : '•');
      var girinti = 18 * (seviye + 1), parcalar = [], ilk = true;
      var yaz = function () {
        if (!parcalar.length) return;
        self.paragraf(parcalar, { punto: self.temel, girinti: girinti, isaret: ilk ? isaret : null, sonra: 2 });
        parcalar = []; ilk = false;
      };
      li.childNodes.forEach(function (n) {
        var t = n.nodeType === 1 ? n.tagName.toLowerCase() : '';
        if (t === 'ul' || t === 'ol') { yaz(); if (ilk) { self.paragraf([{ m: ' ', st: { punto: self.temel } }], { punto: self.temel, girinti: girinti, isaret: isaret }); ilk = false; } self.liste(n, seviye + 1); }
        else if (t === 'p') { yaz(); self.parcala(n, { punto: self.temel }, parcalar); yaz(); }
        else if (n.nodeType === 3) parcalar.push.apply(parcalar, self.parcala({ childNodes: [n] }, { punto: self.temel }, []));
        else if (n.nodeType === 1) self.parcala({ childNodes: [n] }, { punto: self.temel }, parcalar);
      });
      yaz();
    });
    if (seviye === 0) this.y += this.temel * 0.4;
  };
  Yerlesim.prototype.tablo = function (el) {
    var satirlar = Array.prototype.filter.call(el.querySelectorAll('tr'), function (tr) { return tr.closest('table') === el; });
    function metin(h) {
      var p = h.querySelectorAll('p');
      return p.length ? Array.prototype.map.call(p, function (x) { return x.textContent.trim(); }).join('\n') : h.textContent.trim();
    }
    var bas = [], govde = [];
    satirlar.forEach(function (tr) {
      var hucre = Array.prototype.filter.call(tr.children, function (c) { return /^t[dh]$/i.test(c.tagName); });
      var r = hucre.map(function (c) {
        var o = { content: metin(c) };
        if (c.colSpan > 1) o.colSpan = c.colSpan;
        if (c.rowSpan > 1) o.rowSpan = c.rowSpan;
        if (c.tagName.toLowerCase() === 'th' || c.querySelector('strong')) o.styles = { fontStyle: 'bold' };
        return o;
      });
      var hepsiTh = hucre.length && hucre.every(function (c) { return c.tagName.toLowerCase() === 'th'; });
      if (hepsiTh && !govde.length) bas.push(r); else govde.push(r);
    });
    if (!bas.length && !govde.length) return;
    tablo(this.doc, {
      head: bas, body: govde, startY: this.y + 2, theme: 'grid',
      margin: { left: this.k + this.girinti, right: this.k, top: this.k, bottom: this.k },
      styles: { font: 'Noto', fontStyle: 'normal', fontSize: this.temel * 0.85, cellPadding: 3.5, lineColor: [170, 173, 178], lineWidth: 0.4, textColor: [27, 34, 51], overflow: 'linebreak' },
      headStyles: { font: 'Noto', fontStyle: 'bold', fillColor: [232, 233, 236], textColor: [20, 32, 59] }
    });
    this.y = this.doc.lastAutoTable.finalY + this.temel * 0.8;
  };
  Yerlesim.prototype.bloklar = function (dugumler) {
    var self = this, T = this.temel;
    var BAS = { h1: 2, h2: 1.55, h3: 1.3, h4: 1.15, h5: 1.05, h6: 1 };
    dugumler.forEach(function (n) {
      if (n.nodeType === 3) { if (n.textContent.trim()) self.paragraf(self.parcala({ childNodes: [n] }, { punto: T }, []), { punto: T, sonra: T * 0.5 }); return; }
      if (n.nodeType !== 1) return;
      var t = n.tagName.toLowerCase();
      if (BAS[t]) {
        var p = T * (n.className === 'belge-basligi' ? 2.4 : BAS[t]);
        self.yer(p * 3.2);
        self.paragraf(self.parcala(n, { punto: p, b: true }, []), { punto: p, once: self.y > self.k + 1 ? p * 0.6 : 0, sonra: p * 0.35, aralik: 1.25, renk: [20, 32, 59] });
      } else if (t === 'p') {
        var parcalar = self.parcala(n, { punto: T }, []);
        if (!parcalar.some(function (x) { return x.img || x.br || (x.m && x.m.trim()); })) { self.y += T * 0.9; return; }
        self.paragraf(parcalar, { punto: T, sonra: T * 0.55 });
      } else if (t === 'ul' || t === 'ol') self.liste(n, 0);
      else if (t === 'table') self.tablo(n);
      else if (t === 'img') self.gorsel(n);
      else if (t === 'hr') { self.yer(10); self.doc.setDrawColor(190, 192, 196); self.doc.setLineWidth(0.6); self.doc.line(self.k, self.y + 5, self.W - self.k, self.y + 5); self.y += 12; }
      else if (t === 'blockquote') { self.girinti += 20; self.bloklar(Array.prototype.slice.call(n.childNodes)); self.girinti -= 20; }
      else self.bloklar(Array.prototype.slice.call(n.childNodes));
    });
  };
  // Belgedeki görsel boyutları (word/document.xml içindeki wp:extent, EMU cinsinden)
  async function docxOlculer(buf) {
    try {
      var f = await kutuphane('fflate');
      var z = f.unzipSync(new Uint8Array(buf), { filter: function (x) { return x.name === 'word/document.xml'; } });
      var xml = new TextDecoder().decode(z['word/document.xml']), sonuc = [], m;
      var re = /<w:drawing>[\s\S]*?<\/w:drawing>|<w:pict>[\s\S]*?<\/w:pict>/g;
      while ((m = re.exec(xml))) {
        var blok = m[0];
        if (blok.indexOf('<w:drawing>') === 0) {
          if (!/<a:blip\b/.test(blok)) continue;
          var e = /<wp:extent cx="(\d+)" cy="(\d+)"/.exec(blok);
          sonuc.push(e ? { w: +e[1] / 12700, h: +e[2] / 12700 } : null);
        } else {
          if (!/<v:imagedata\b/.test(blok)) continue;
          var st = /style="([^"]*)"/.exec(blok), sw = st && /width:([\d.]+)pt/.exec(st[1]), sh = st && /height:([\d.]+)pt/.exec(st[1]);
          sonuc.push(sw && sh ? { w: +sw[1], h: +sh[1] } : null);
        }
      }
      return sonuc;
    } catch (e) { return []; }
  }
  async function wordGorselleri(govde, uyar, ad, olculer) {
    var harita = new Map(), atlanan = 0;
    var imgs = Array.prototype.slice.call(govde.querySelectorAll('img'));
    if (olculer.length !== imgs.length) olculer = [];
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i], src = img.getAttribute('src') || '', tur = (/^data:image\/([a-z0-9.+-]+)/i.exec(src) || [])[1] || '';
      try {
        var resim = await new Promise(function (ok, red) { var r = new Image(); r.onload = function () { ok(r); }; r.onerror = red; r.src = src; });
        var w = resim.naturalWidth, h = resim.naturalHeight;
        if (!w || !h) throw 0;
        var ol = olculer[i];
        var kayit;
        if (/^jpe?g$/i.test(tur)) kayit = { veri: src, tur: 'JPEG', w: w, h: h };
        else if (/^png$/i.test(tur)) kayit = { veri: src, tur: 'PNG', w: w, h: h };
        else kayit = { veri: ciz(resim, w, h, false).toDataURL('image/png'), tur: 'PNG', w: w, h: h };
        if (ol && ol.w > 0 && ol.h > 0) { kayit.ptW = ol.w; kayit.ptH = ol.h; }
        harita.set(img, kayit);
      } catch (e) { atlanan++; }
    }
    if (atlanan) uyar(ad + ': ' + atlanan + ' görsel (EMF/WMF gibi tarayıcının açamadığı biçimde) aktarılamadı.');
    return harita;
  }
  async function wordPdf(dosyalar, s, ilerle, uyar) {
    var mammoth = await kutuphane('mammoth'), jsPDF = await kutuphane('jspdf'), F = await fontlar(), cikti = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var ad = dosyalar[i].dosya.name;
      if (uzanti(ad) === 'doc') throw hata(ad + ': eski Word biçimi (.doc) tarayıcıda okunamıyor. Dosyayı Word’de “Farklı kaydet → .docx” ile kaydedip yeniden deneyin.');
      ilerle(ad + ' okunuyor…', i / dosyalar.length);
      var sonuc, wbuf = await dosyalar[i].dosya.arrayBuffer(), olculer = await docxOlculer(wbuf);
      try {
        sonuc = await mammoth.convertToHtml({ arrayBuffer: wbuf }, {
          styleMap: ['u => u', 'strike => s', "p[style-name='Title'] => h1.belge-basligi:fresh", "p[style-name='Subtitle'] => h2:fresh", "p[style-name='Quote'] => blockquote > p:fresh", "p[style-name='Intense Quote'] => blockquote > p:fresh"],
          convertImage: mammoth.images.imgElement(function (r) { return r.read('base64').then(function (b) { return { src: 'data:' + r.contentType + ';base64,' + b }; }); })
        });
      } catch (e) { throw hata(ad + ' okunamadı: dosya bozuk, parola korumalı ya da geçerli bir .docx değil.'); }
      var govde = new DOMParser().parseFromString('<!DOCTYPE html><body>' + sonuc.value + '</body>', 'text/html').body;
      ilerle(ad + ' PDF’e yazılıyor…', (i + 0.5) / dosyalar.length);
      var gorseller = await wordGorselleri(govde, uyar, ad, olculer);
      var doc = new jsPDF({ unit: 'pt', format: s.kagit, compress: true });
      pdfFont(doc, F);
      var Y = new Yerlesim(doc, { kenar: s.kenar === 'dar' ? 36 : 70.87, punto: +s.punto, gorseller: gorseller });
      Y.bloklar(Array.prototype.slice.call(govde.childNodes));
      if (s.no) sayfaNumarasi(doc, null, 'orta');
      doc.setProperties({ title: tabanAd(ad), creator: 'Dosya Dönüştürücü — msabridogruyol.com' });
      cikti.push({ ad: tabanAd(ad) + '.pdf', blob: doc.output('blob') });
    }
    return cikti;
  }

  /* ---------- Görsel → PDF ---------- */
  async function pdfIcinGorsel(dosya) {
    var buf = await dosya.arrayBuffer(), u8 = new Uint8Array(buf, 0, Math.min(8, buf.byteLength));
    if (u8[0] === 0xFF && u8[1] === 0xD8 && jpegYon(buf) <= 1) return { bayt: buf, tur: 'jpg' };
    if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47) return { bayt: buf, tur: 'png', dosya: dosya };
    return kanvastanGorsel(dosya);
  }
  async function kanvastanGorsel(dosya) {
    var g = await gorselAc(dosya), b = gorselBoyut(g), c = ciz(g, b.w, b.h, false);
    if (g.close) g.close();
    var saydam = saydamMi(c);
    if (!saydam) { var c2 = ciz(c, c.width, c.height, true); c = c2; }
    var blob = await kanvasBlob(c, saydam ? 'image/png' : 'image/jpeg', 0.92);
    return { bayt: await blob.arrayBuffer(), tur: saydam ? 'png' : 'jpg' };
  }
  async function gorselPdf(dosyalar, s, ilerle) {
    var PDFLib = await kutuphane('pdflib'), cikti = [], tek = s.birlestir || dosyalar.length === 1, belge = null;
    var KENAR = { yok: 0, kucuk: 18, normal: 36 }[s.kenar];
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i];
      ilerle(d.dosya.name + ' ekleniyor…', i / dosyalar.length);
      if (!belge || !tek) belge = await PDFLib.PDFDocument.create();
      var g = await pdfIcinGorsel(d.dosya), gorsel;
      try { gorsel = g.tur === 'jpg' ? await belge.embedJpg(g.bayt) : await belge.embedPng(g.bayt); }
      catch (e) { g = await kanvastanGorsel(d.dosya); gorsel = g.tur === 'jpg' ? await belge.embedJpg(g.bayt) : await belge.embedPng(g.bayt); }
      var w = gorsel.width, h = gorsel.height, PW, PH, m = KENAR;
      if (s.kagit === 'gorsel') {
        var o = Math.min(1, 14000 / Math.max(w * 0.75, h * 0.75));
        PW = w * 0.75 * o; PH = h * 0.75 * o; m = 0;
      } else {
        var kg = KAGIT[s.kagit], yatay = s.yon === 'l' || (s.yon === 'oto' && w > h * 1.05);
        PW = yatay ? kg[1] : kg[0]; PH = yatay ? kg[0] : kg[1];
      }
      var olcek = Math.min((PW - 2 * m) / w, (PH - 2 * m) / h), dw = w * olcek, dh = h * olcek;
      var sayfa = belge.addPage([PW, PH]);
      sayfa.drawImage(gorsel, { x: (PW - dw) / 2, y: (PH - dh) / 2, width: dw, height: dh });
      if (!tek) { uretici(belge, tabanAd(d.dosya.name)); cikti.push({ ad: tabanAd(d.dosya.name) + '.pdf', blob: new Blob([await belge.save()], { type: 'application/pdf' }) }); }
    }
    if (tek) {
      var ad = dosyalar.length === 1 ? tabanAd(dosyalar[0].dosya.name) : 'gorseller';
      uretici(belge, ad);
      ilerle('PDF kaydediliyor…', 0.95);
      cikti.push({ ad: ad + '.pdf', blob: new Blob([await belge.save()], { type: 'application/pdf' }) });
    }
    return cikti;
  }

  /* ---------- PDF birleştir ---------- */
  async function pdfBirlestir(dosyalar, s, ilerle) {
    var PDFLib = await kutuphane('pdflib'), yeni = await PDFLib.PDFDocument.create(), toplam = 0;
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i];
      ilerle(d.dosya.name + ' ekleniyor…', i / dosyalar.length);
      var kaynak = await pdfLibAc(PDFLib, await d.dosya.arrayBuffer(), d.dosya.name);
      var sayfalar = await yeni.copyPages(kaynak, kaynak.getPageIndices());
      sayfalar.forEach(function (p) { yeni.addPage(p); });
      toplam += sayfalar.length;
    }
    var ad = guvenliAd(s.ad || 'birlesik').replace(/\.pdf$/i, '');
    uretici(yeni, ad);
    ilerle('PDF kaydediliyor…', 0.95);
    return [{ ad: ad + '.pdf', blob: new Blob([await yeni.save()], { type: 'application/pdf' }), not: toplam + ' sayfa' }];
  }

  /* ---------- PDF sayfa düzenle ---------- */
  async function pdfDuzenle(dosyalar, s, ilerle) {
    var d = dosyalar[0], dz = d.duzen;
    if (!dz) throw hata('Sayfalar henüz yüklenmedi; biraz bekleyip yeniden deneyin.');
    var PDFLib = await kutuphane('pdflib'), kaynak = await pdfLibAc(PDFLib, await d.dosya.arrayBuffer(), d.dosya.name);
    var n = kaynak.getPageCount(), taban = tabanAd(d.dosya.name), gruplar;
    if (s.cikti === 'grup') {
      if (!String(s.gruplar || '').trim()) throw hata('Bölmek için sayfa aralıklarını yazın. Örnek: 1-3, 4-6, 7-');
      gruplar = aralikCoz(s.gruplar, n);
    } else {
      var secili = dz.sayfalar.filter(function (p) { return p.secili; }).map(function (p) { return p.no; });
      if (!secili.length) throw hata('En az bir sayfa seçin.');
      gruplar = s.cikti === 'ayri' ? secili.map(function (x) { return [x]; }) : [secili];
    }
    var cikti = [], hane = String(n).length;
    for (var gi = 0; gi < gruplar.length; gi++) {
      var g = gruplar[gi];
      ilerle('PDF hazırlanıyor (' + (gi + 1) + '/' + gruplar.length + ')…', gi / gruplar.length);
      var yeni = await PDFLib.PDFDocument.create();
      var kopya = await yeni.copyPages(kaynak, g.map(function (x) { return x - 1; }));
      kopya.forEach(function (p, k) {
        var ek = dz.sayfalar[g[k] - 1].dondur;
        if (ek) p.setRotation(PDFLib.degrees((p.getRotation().angle + ek) % 360));
        yeni.addPage(p);
      });
      var ad;
      if (gruplar.length === 1) ad = taban + (g.length === n ? '_duzenlenmis' : '_secili');
      else if (g.length === 1) ad = taban + '_s' + String(g[0]).padStart(hane, '0');
      else ad = taban + '_s' + g[0] + '-' + g[g.length - 1];
      uretici(yeni, ad);
      cikti.push({ ad: ad + '.pdf', blob: new Blob([await yeni.save()], { type: 'application/pdf' }), not: g.length + ' sayfa' });
    }
    return cikti;
  }

  /* ---------- PDF → Görsel ---------- */
  async function pdfGorsel(dosyalar, s, ilerle, uyar) {
    var cikti = [], tur = s.bicim === 'png' ? 'image/png' : 'image/jpeg', uz = s.bicim === 'png' ? 'png' : 'jpg';
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], pdf = await pdfjsAc(await d.dosya.arrayBuffer(), d.dosya.name), n = pdf.numPages;
      var sayfalar = String(s.aralik || '').trim() ? [].concat.apply([], aralikCoz(s.aralik, n)) : Array.from({ length: n }, function (_, k) { return k + 1; });
      var hane = String(n).length, kucultuldu = false;
      for (var j = 0; j < sayfalar.length; j++) {
        var no = sayfalar[j];
        ilerle(d.dosya.name + ' › sayfa ' + no + ' / ' + n, (i + j / sayfalar.length) / dosyalar.length);
        var sayfa = await pdf.getPage(no), olcek = (+s.dpi) / 72, vp = sayfa.getViewport({ scale: olcek });
        var sinir = Math.min(1, 10000 / Math.max(vp.width, vp.height), Math.sqrt(50e6 / (vp.width * vp.height)));
        if (sinir < 1) { vp = sayfa.getViewport({ scale: olcek * sinir }); kucultuldu = true; }
        var c = kanvas(vp.width, vp.height), x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        await sayfa.render({ canvasContext: x, viewport: vp }).promise;
        var blob = await kanvasBlob(c, tur, 0.9);
        c.width = c.height = 0; sayfa.cleanup();
        cikti.push({ ad: tabanAd(d.dosya.name) + (n > 1 ? '_s' + String(no).padStart(hane, '0') : '') + '.' + uz, blob: blob });
      }
      if (kucultuldu) uyar(d.dosya.name + ': bazı sayfalar çok büyük olduğu için çözünürlük bellek sınırına göre düşürüldü.');
      pdf.destroy();
    }
    return cikti;
  }

  /* ---------- Excel → CSV ---------- */
  async function excelCsv(dosyalar, s, ilerle, uyar) {
    var cikti = [], ayrac = { noktavirgul: ';', virgul: ',', sekme: '\t' }[s.ayrac], ondalik = s.ayrac === 'virgul' ? '.' : s.ondalik;
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], ad = d.dosya.name;
      ilerle(ad + ' dönüştürülüyor…', i / dosyalar.length);
      var secili = (d.sayfalar || []).filter(function (x) { return x.secili; }).map(function (x) { return x.ad; });
      if (!secili.length) throw hata(ad + ': en az bir çalışma sayfası seçin.');
      var sonuc = await excelIs({ tur: 'csv', veri: await d.dosya.arrayBuffer(), sayfalar: secili, ayrac: ayrac, ondalik: ondalik });
      var bos = sonuc.filter(function (r) { return !r.csv; });
      bos.forEach(function (r) { uyar(ad + ' › "' + r.ad + '" sayfası boş olduğu için atlandı.'); });
      sonuc = sonuc.filter(function (r) { return r.csv; });
      sonuc.forEach(function (r) {
        var bayt, kayip = 0;
        if (s.kodlama === 'cp1254') { var k = cp1254(r.csv); bayt = k.bayt; kayip = k.kayip; }
        else bayt = new TextEncoder().encode((s.kodlama === 'utf8bom' ? '\uFEFF' : '') + r.csv);
        if (kayip) uyar(ad + ' › ' + r.ad + ': Windows-1254’te karşılığı olmayan ' + kayip + ' karakter “?” olarak yazıldı.');
        cikti.push({ ad: tabanAd(ad) + (sonuc.length > 1 ? '_' + guvenliAd(r.ad) : '') + (s.ayrac === 'sekme' ? '.tsv' : '.csv'), blob: new Blob([bayt], { type: 'text/csv' }) });
      });
    }
    return cikti;
  }

  /* ---------- CSV → Excel ---------- */
  async function csvExcel(dosyalar, s, ilerle) {
    var sayfalar = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i];
      ilerle(d.dosya.name + ' okunuyor…', i / dosyalar.length * 0.7);
      var metin = metinCoz(await d.dosya.arrayBuffer());
      var ay = uzanti(d.dosya.name) === 'tsv' ? '\t' : ayracBul(metin), satirlar = csvCoz(metin, ay), tarihler = [];
      if (s.tani && satirlar.length) {
        var od = s.ondalik === 'oto' ? ondalikBul(satirlar, ay) : s.ondalik;
        var ilkSayisal = satirlar[0].filter(function (v) { return v.trim() && (sayiTani(v, od) !== null || tarihTani(v)); }).length > satirlar[0].filter(function (v) { return v.trim(); }).length / 2;
        satirlar = satirlar.map(function (r, ri) {
          if (ri === 0 && !ilkSayisal) return r;
          return r.map(function (v, ci) {
            var t = tarihTani(v); if (t) { tarihler.push([ri, ci, t.zaman]); return t.seri; }
            var n = sayiTani(v, od); return n === null ? v : n;
          });
        });
      }
      sayfalar.push({ ad: tabanAd(d.dosya.name), aoa: satirlar, tarihler: tarihler });
    }
    ilerle('Excel dosyası yazılıyor…', 0.8);
    if (s.birlestir && sayfalar.length > 1) {
      var buf = await excelIs({ tur: 'yaz', sayfalar: sayfalar });
      return [{ ad: 'birlesik.xlsx', blob: new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), not: sayfalar.length + ' sayfa' }];
    }
    var cikti = [];
    for (var k = 0; k < sayfalar.length; k++) {
      var b = await excelIs({ tur: 'yaz', sayfalar: [sayfalar[k]] });
      cikti.push({ ad: sayfalar[k].ad + '.xlsx', blob: new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) });
    }
    return cikti;
  }

  /* ---------- Görsel dönüştür / küçült ---------- */
  async function gorselDonustur(dosyalar, s, ilerle, uyar) {
    var TUR = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }, cikti = [], uyarildi = false;
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i];
      ilerle(d.dosya.name + ' işleniyor…', i / dosyalar.length);
      var g = await gorselAc(d.dosya), b = gorselBoyut(g), en = +s.enBuyuk, o = en && Math.max(b.w, b.h) > en ? en / Math.max(b.w, b.h) : 1;
      var c = ciz(g, b.w * o, b.h * o, s.bicim === 'jpg');
      if (g.close) g.close();
      var blob = await kanvasBlob(c, TUR[s.bicim], (+s.kalite) / 100), uz = s.bicim;
      if (blob.type !== TUR[s.bicim]) {
        uz = blob.type === 'image/png' ? 'png' : 'jpg';
        if (!uyarildi) { uyar('Tarayıcınız ' + s.bicim.toUpperCase() + ' kaydetmeyi desteklemiyor; dosyalar ' + uz.toUpperCase() + ' olarak kaydedildi.'); uyarildi = true; }
      }
      var fark = 1 - blob.size / d.dosya.size;
      cikti.push({
        ad: tabanAd(d.dosya.name) + '.' + uz, blob: blob,
        not: c.width + '×' + c.height + ' · ' + boyut(d.dosya.size) + ' → ' + boyut(blob.size) + (fark > 0.02 ? ' (%' + Math.round(fark * 100) + ' küçük)' : fark < -0.02 ? ' (%' + Math.round(-fark * 100) + ' büyük)' : '')
      });
      c.width = c.height = 0;
    }
    return cikti;
  }

  /* ================= Yeni işlemler (2027) ================= */

  /* ---------- Metni görsele çiz (Türkçe karakterler için; pdf-lib standart yazı tipleri ğ, ş, ı desteklemez) ---------- */
  var metinGorselOnbellek = {};
  async function metinGorselOlcu(PDFLib, belge, metin, ayar) {
    var anahtar = [metin, ayar.punto, ayar.renk, ayar.kalin ? 1 : 0].join('|'), kayit = metinGorselOnbellek[anahtar];
    if (kayit && kayit.belge === belge) return kayit;
    var olcek = 4, punto = ayar.punto * olcek, font = (ayar.kalin ? '700 ' : '400 ') + punto + 'px "Noto Sans", "Segoe UI", Arial, sans-serif';
    var c = document.createElement('canvas'), x = c.getContext('2d');
    x.font = font;
    var w = Math.ceil(x.measureText(metin).width + punto * 0.4), h = Math.ceil(punto * 1.45);
    c.width = Math.max(1, w); c.height = Math.max(1, h);
    x.font = font; x.fillStyle = ayar.renk || '#333'; x.textBaseline = 'middle';
    x.fillText(metin, punto * 0.2, h / 2);
    var g = await belge.embedPng(await (await kanvasBlob(c, 'image/png')).arrayBuffer());
    kayit = { belge: belge, g: g, w: c.width / olcek, h: c.height / olcek };
    metinGorselOnbellek[anahtar] = kayit;
    return kayit;
  }

  /* ---------- PDF sıkıştır ---------- */
  async function pdfHafif(PDFLib, buf, ad) {
    var belge = await pdfLibAc(PDFLib, buf, ad);
    uretici(belge, tabanAd(ad));
    return belge.save({ useObjectStreams: true });
  }
  async function pdfGorselSikistir(PDFLib, buf, ad, a, ilerle, o0, o1) {
    var pdf = await pdfjsAc(buf, ad), n = pdf.numPages, yeni = await PDFLib.PDFDocument.create();
    for (var p = 1; p <= n; p++) {
      ilerle(ad + ' › sayfa ' + p + ' / ' + n, o0 + (o1 - o0) * p / n);
      var sayfa = await pdf.getPage(p), vp1 = sayfa.getViewport({ scale: 1 }), vp = sayfa.getViewport({ scale: a.dpi / 72 });
      var c = kanvas(vp.width, vp.height), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      await sayfa.render({ canvasContext: x, viewport: vp }).promise;
      var jpg = await (await kanvasBlob(c, 'image/jpeg', a.kalite)).arrayBuffer();
      c.width = c.height = 0; sayfa.cleanup();
      var g = await yeni.embedJpg(jpg), yp = yeni.addPage([vp1.width, vp1.height]);
      yp.drawImage(g, { x: 0, y: 0, width: vp1.width, height: vp1.height });
    }
    pdf.destroy();
    uretici(yeni, tabanAd(ad));
    return yeni.save({ useObjectStreams: true });
  }
  async function pdfSikistir(dosyalar, s, ilerle, uyar) {
    var PDFLib = await kutuphane('pdflib'), cikti = [], gorsele = false;
    var AYAR = { orta: { dpi: 150, kalite: 0.72 }, guclu: { dpi: 110, kalite: 0.55 }, en: { dpi: 80, kalite: 0.45 } };
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], ad = d.dosya.name, buf = await d.dosya.arrayBuffer(), pay = 1 / dosyalar.length, yeniBayt, yontem = s.seviye;
      if (s.seviye === 'hafif') { ilerle(ad + ' yeniden yapılandırılıyor…', i * pay); yeniBayt = await pdfHafif(PDFLib, buf, ad); }
      else if (s.seviye === 'oto') {
        // Önce metni koruyan yöntem; görsel sıkıştırma ancak belirgin biçimde daha küçükse seçilir (taranmış, fotoğraflı PDF'ler)
        ilerle(ad + ' inceleniyor…', i * pay);
        var hafif = await pdfHafif(PDFLib, buf.slice(0), ad);
        var gorsel = await pdfGorselSikistir(PDFLib, buf.slice(0), ad, AYAR.orta, ilerle, (i + 0.1) * pay, (i + 1) * pay);
        if (gorsel.byteLength < hafif.byteLength * 0.6) { yeniBayt = gorsel; yontem = 'orta'; } else { yeniBayt = hafif; yontem = 'hafif'; }
      } else yeniBayt = await pdfGorselSikistir(PDFLib, buf, ad, AYAR[s.seviye], ilerle, i * pay, (i + 1) * pay);
      var fark = 1 - yeniBayt.byteLength / buf.byteLength;
      if (fark <= 0.01) {
        uyar(ad + ': dosya zaten iyi sıkıştırılmış; bu seviyede küçülmediği için yeni dosya oluşturulmadı' + (s.seviye !== 'hafif' && s.seviye !== 'oto' ? '. Metin ağırlıklı PDF’lerde görsel sıkıştırma dosyayı büyütebilir; “Otomatik” seviyeyi deneyin.' : '.'));
        continue;
      }
      if (yontem !== 'hafif') gorsele = true;
      cikti.push({ ad: tabanAd(ad) + '_kucuk.pdf', blob: new Blob([yeniBayt], { type: 'application/pdf' }),
        not: boyut(buf.byteLength) + ' → ' + boyut(yeniBayt.byteLength) + ' (%' + Math.round(fark * 100) + ' küçük' + (s.seviye === 'oto' ? (yontem === 'hafif' ? ', metin korundu' : ', görsel sıkıştırma') : '') + ')' });
    }
    if (gorsele) uyar('Görsel sıkıştırmada sayfalar görsele çevrilerek küçültülür; metin seçilemez ve aranamaz hale gelir. Metnin seçilebilir kalması gerekiyorsa “Hafif” seviyeyi kullanın.');
    return cikti;
  }

  /* ---------- PDF → Word / metin ---------- */
  function xmlKacis(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  async function pdfMetinBloklari(pdf, ilerle, ad, oran0, oran1) {
    var n = pdf.numPages, sayfalar = [];
    for (var p = 1; p <= n; p++) {
      ilerle(ad + ' › sayfa ' + p + ' / ' + n + ' okunuyor…', oran0 + (oran1 - oran0) * p / n);
      var sayfa = await pdf.getPage(p), icerik = await sayfa.getTextContent();
      var ogeler = icerik.items.filter(function (o) { return o.str !== undefined && (o.str.trim() || o.hasEOL); }).map(function (o) {
        return { m: o.str, x: o.transform[4], y: o.transform[5], h: Math.abs(o.transform[3]) || o.height || 10, w: o.width || 0 };
      });
      sayfa.cleanup();
      // Satırlara ayır
      ogeler.sort(function (a, b) { return Math.abs(b.y - a.y) > Math.min(a.h, b.h) * 0.5 ? b.y - a.y : a.x - b.x; });
      var satirlar = [];
      ogeler.forEach(function (o) {
        var son = satirlar[satirlar.length - 1];
        if (son && Math.abs(son.y - o.y) <= Math.max(2, Math.min(son.h, o.h) * 0.5)) {
          var bosluk = o.x - son.sonX;
          if (bosluk > son.h * 0.15 && !/\s$/.test(son.m) && !/^\s/.test(o.m)) son.m += (bosluk > son.h * 2.5 ? '\t' : ' ');
          son.m += o.m; son.sonX = o.x + o.w; son.h = Math.max(son.h, o.h);
        } else satirlar.push({ m: o.m, x: o.x, y: o.y, h: o.h, sonX: o.x + o.w });
      });
      satirlar = satirlar.filter(function (l) { return l.m.trim(); });
      // Paragraflar
      var yukseklikler = satirlar.map(function (l) { return l.h; }).sort(function (a, b) { return a - b; });
      var govdeH = yukseklikler.length ? yukseklikler[Math.floor(yukseklikler.length / 2)] : 10;
      var paragraflar = [], simdi = null;
      satirlar.forEach(function (l, k) {
        var onceki = satirlar[k - 1];
        var aralik = onceki ? onceki.y - l.y : 0;
        var baslik = l.h > govdeH * 1.25;
        var yeni = !simdi || aralik > Math.max(onceki.h, l.h) * 1.65 || baslik !== simdi.baslik || (onceki && /[.:!?]$/.test(onceki.m.trim()) && l.x > onceki.x + govdeH);
        if (yeni) { simdi = { m: l.m.trim(), baslik: baslik, h: l.h }; paragraflar.push(simdi); }
        else {
          var sonKarakter = simdi.m.slice(-1);
          if (sonKarakter === '-' && /[a-zçğıöşü]/i.test(l.m.trim()[0] || '')) simdi.m = simdi.m.slice(0, -1) + l.m.trim();
          else simdi.m += ' ' + l.m.trim();
        }
      });
      sayfalar.push({ paragraflar: paragraflar, govdeH: govdeH });
    }
    return sayfalar;
  }
  async function docxYap(sayfalar, baslik) {
    var f = await kutuphane('fflate'), enc = new TextEncoder(), govde = [];
    sayfalar.forEach(function (sp, i) {
      sp.paragraflar.forEach(function (p) {
        var buyuk = p.baslik ? Math.min(48, Math.max(26, Math.round(p.h / sp.govdeH * 22))) : 22;
        var parcalar = p.m.split('\t').map(function (m, k) { return (k ? '<w:r><w:tab/></w:r>' : '') + '<w:r><w:rPr>' + (p.baslik ? '<w:b/>' : '') + '<w:sz w:val="' + buyuk + '"/></w:rPr><w:t xml:space="preserve">' + xmlKacis(m) + '</w:t></w:r>'; }).join('');
        govde.push('<w:p><w:pPr>' + (p.baslik ? '<w:keepNext/>' : '') + '<w:spacing w:after="' + (p.baslik ? 120 : 160) + '"/></w:pPr>' + parcalar + '</w:p>');
      });
      if (i < sayfalar.length - 1) govde.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    });
    var belge = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + govde.join('') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var stiller = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="tr-TR"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>';
    var d = {
      '[Content_Types].xml': enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'),
      '_rels/.rels': enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'),
      'word/_rels/document.xml.rels': enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'),
      'word/document.xml': enc.encode(belge),
      'word/styles.xml': enc.encode(stiller),
      'docProps/core.xml': enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + xmlKacis(baslik) + '</dc:title><dc:creator>Dosya Dönüştürücü — msabridogruyol.com</dc:creator></cp:coreProperties>')
    };
    return new Blob([f.zipSync(d, { level: 6 })], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  async function pdfWord(dosyalar, s, ilerle, uyar) {
    var cikti = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], ad = d.dosya.name, pdf = await pdfjsAc(await d.dosya.arrayBuffer(), ad);
      var sayfalar = await pdfMetinBloklari(pdf, ilerle, ad, i / dosyalar.length, (i + 0.85) / dosyalar.length);
      pdf.destroy();
      var karakter = sayfalar.reduce(function (t, sp) { return t + sp.paragraflar.reduce(function (u, p) { return u + p.m.length; }, 0); }, 0);
      if (!karakter) throw hata(ad + ': bu PDF’te seçilebilir metin yok. Taranmış (görüntü) bir belge olabilir; bu tür belgelerden metin çıkarmak için OCR gerekir.');
      var bosSayfa = sayfalar.filter(function (sp) { return !sp.paragraflar.length; }).length;
      if (bosSayfa) uyar(ad + ': ' + bosSayfa + ' sayfada metin bulunamadı (görsel ya da taranmış sayfa olabilir).');
      if (s.bicim === 'txt') {
        var metin = sayfalar.map(function (sp) { return sp.paragraflar.map(function (p) { return p.m; }).join('\r\n\r\n'); }).join('\r\n\r\n\f\r\n');
        cikti.push({ ad: tabanAd(ad) + '.txt', blob: new Blob(['\uFEFF' + metin], { type: 'text/plain;charset=utf-8' }), not: sayfalar.length + ' sayfa · ' + karakter.toLocaleString('tr-TR') + ' karakter' });
      } else {
        ilerle(ad + ' Word belgesi yazılıyor…', (i + 0.9) / dosyalar.length);
        cikti.push({ ad: tabanAd(ad) + '.docx', blob: await docxYap(sayfalar, tabanAd(ad)), not: sayfalar.length + ' sayfa · ' + karakter.toLocaleString('tr-TR') + ' karakter' });
      }
    }
    uyar('Metin ve paragraf yapısı aktarılır; tablolar, görseller, sütun düzeni ve yazı tipleri aktarılmaz. Karmaşık sayfalarda satır sırası değişebilir; çıktıyı kontrol edin.');
    return cikti;
  }

  /* ---------- Sayfa numarası ve filigran ---------- */
  async function pdfNumaraFiligran(dosyalar, s, ilerle, uyar) {
    if (!s.numara && !String(s.filigran || '').trim()) throw hata('Sayfa numarası seçeneğini işaretleyin ya da filigran metni yazın.');
    var PDFLib = await kutuphane('pdflib'), cikti = [], bas = parseInt(s.baslangic, 10);
    if (!(bas >= 0)) bas = 1;
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], ad = d.dosya.name, belge = await pdfLibAc(PDFLib, await d.dosya.arrayBuffer(), ad);
      var sayfalar = belge.getPages(), n = sayfalar.length, fil = String(s.filigran || '').trim(), filG = null;
      if (fil) filG = await metinGorselOlcu(PDFLib, belge, fil, { punto: 60, renk: s.renk === 'kirmizi' ? '#b3261e' : '#6b7280', kalin: true });
      for (var k = 0; k < n; k++) {
        if (k % 10 === 0) ilerle(ad + ' › sayfa ' + (k + 1) + ' / ' + n, (i + k / n) / dosyalar.length);
        var sp = sayfalar[k], w = sp.getWidth(), h = sp.getHeight(), don = (sp.getRotation().angle % 360 + 360) % 360;
        var gw = (don === 90 || don === 270) ? h : w, gh = (don === 90 || don === 270) ? w : h;
        // Görünen koordinatı (döndürülmüş sayfada) gerçek koordinata çevir
        var yerles = function (g, x, y, gen, yuk, aci, opak) {
          var xx = x, yy = y, rot = aci || 0;
          if (don === 90) { xx = w - y; yy = x; rot += 90; }
          else if (don === 180) { xx = w - x; yy = h - y; rot += 180; }
          else if (don === 270) { xx = y; yy = h - x; rot += 270; }
          sp.drawImage(g, { x: xx, y: yy, width: gen, height: yuk, rotate: PDFLib.degrees(rot), opacity: opak == null ? 1 : opak });
        };
        if (filG) {
          var capraz = s.yon !== 'yatay', hedef = Math.min(gw, gh) * (capraz ? 1.05 : 0.8), o = hedef / filG.w, fw = filG.w * o, fh = filG.h * o;
          var aci = capraz ? Math.atan2(gh, gw) * 180 / Math.PI : 0, r = aci * Math.PI / 180;
          // merkez etrafında döndürülmüş dikdörtgenin sol alt köşesi
          var cx = gw / 2, cy = gh / 2, x0 = cx - (fw / 2) * Math.cos(r) + (fh / 2) * Math.sin(r), y0 = cy - (fw / 2) * Math.sin(r) - (fh / 2) * Math.cos(r);
          yerles(filG.g, x0, y0, fw, fh, aci, (+s.opaklik || 20) / 100);
        }
        if (s.numara) {
          var no = bas + k, son = bas + n - 1;
          var yazi = s.bicim === 'bolu' ? no + ' / ' + son : s.bicim === 'sayfa' ? 'Sayfa ' + no : s.bicim === 'sayfabolu' ? 'Sayfa ' + no + ' / ' + son : String(no);
          var ng = await metinGorselOlcu(PDFLib, belge, yazi, { punto: 10, renk: '#444' });
          var m = 28, nx = s.konum === 'sag' ? gw - m - ng.w : s.konum === 'sol' ? m : (gw - ng.w) / 2;
          var ny = s.ust ? gh - m - ng.h * 0.6 : m - ng.h * 0.4;
          yerles(ng.g, nx, ny, ng.w, ng.h);
        }
      }
      uretici(belge, tabanAd(ad));
      cikti.push({ ad: tabanAd(ad) + (s.numara && fil ? '_numarali_filigranli' : s.numara ? '_numarali' : '_filigranli') + '.pdf', blob: new Blob([await belge.save()], { type: 'application/pdf' }), not: n + ' sayfa' });
    }
    return cikti;
  }

  /* ---------- PDF sayfa sırala ---------- */
  async function pdfSirala(dosyalar, s, ilerle) {
    var d = dosyalar[0], dz = d.duzen;
    if (!dz) throw hata('Sayfalar henüz yüklenmedi; biraz bekleyip yeniden deneyin.');
    var PDFLib = await kutuphane('pdflib'), kaynak = await pdfLibAc(PDFLib, await d.dosya.arrayBuffer(), d.dosya.name);
    ilerle('Sayfalar yeni sıraya diziliyor…', 0.3);
    var yeni = await PDFLib.PDFDocument.create(), kopya = await yeni.copyPages(kaynak, dz.sira);
    kopya.forEach(function (p) { yeni.addPage(p); });
    uretici(yeni, tabanAd(d.dosya.name));
    var degisti = dz.sira.some(function (v, k) { return v !== k; });
    return [{ ad: tabanAd(d.dosya.name) + '_sirali.pdf', blob: new Blob([await yeni.save()], { type: 'application/pdf' }), not: dz.sira.length + ' sayfa' + (degisti ? '' : ' (sıra değişmedi)') }];
  }

  /* ---------- PDF'e imza / görsel ekle ---------- */
  async function imzaHazirla(dosya, saydam) {
    var g = await gorselAc(dosya), b = gorselBoyut(g), o = Math.min(1, 1600 / Math.max(b.w, b.h));
    var c = ciz(g, b.w * o, b.h * o, false);
    if (g.close) g.close();
    if (saydam) {
      var x = c.getContext('2d'), v = x.getImageData(0, 0, c.width, c.height), p = v.data;
      for (var i = 0; i < p.length; i += 4) {
        var parlak = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114);
        if (parlak > 235) p[i + 3] = 0;
        else if (parlak > 200) p[i + 3] = Math.round(p[i + 3] * (235 - parlak) / 35);
      }
      x.putImageData(v, 0, 0);
    }
    var blob = await kanvasBlob(c, 'image/png');
    return { bayt: await blob.arrayBuffer(), w: c.width, h: c.height };
  }
  async function pdfImza(dosyalar, s, ilerle) {
    var pdfD = dosyalar.filter(function (d) { return uzanti(d.dosya.name) === 'pdf'; }), imD = dosyalar.filter(function (d) { return uzanti(d.dosya.name) !== 'pdf'; });
    if (pdfD.length !== 1 || imD.length !== 1) throw hata('Bir PDF ve bir imza/kaşe görseli (PNG ya da JPG) seçin.');
    var PDFLib = await kutuphane('pdflib');
    ilerle('İmza görseli hazırlanıyor…', 0.1);
    var im = await imzaHazirla(imD[0].dosya, s.saydam), belge = await pdfLibAc(PDFLib, await pdfD[0].dosya.arrayBuffer(), pdfD[0].dosya.name);
    var g = await belge.embedPng(im.bayt), sayfalar = belge.getPages(), n = sayfalar.length, hedef;
    if (s.sayfa === 'son') hedef = [n];
    else if (s.sayfa === 'ilk') hedef = [1];
    else if (s.sayfa === 'tum') hedef = Array.from({ length: n }, function (_, k) { return k + 1; });
    else hedef = [].concat.apply([], aralikCoz(s.aralik, n));
    ilerle('Görsel sayfalara yerleştiriliyor…', 0.5);
    hedef.forEach(function (no) {
      var sp = sayfalar[no - 1], w = sp.getWidth(), h = sp.getHeight(), don = (sp.getRotation().angle % 360 + 360) % 360;
      var gw = (don === 90 || don === 270) ? h : w, gh = (don === 90 || don === 270) ? w : h;
      var iw = gw * (+s.genislik || 25) / 100, ih = iw * im.h / im.w, m = 36, k = s.konum;
      var x = /sol/.test(k) ? m : /sag/.test(k) ? gw - m - iw : (gw - iw) / 2;
      var y = /ust/.test(k) ? gh - m - ih : /alt/.test(k) ? m : (gh - ih) / 2;
      var xx = x, yy = y, rot = 0;
      if (don === 90) { xx = w - y; yy = x; rot = 90; } else if (don === 180) { xx = w - x; yy = h - y; rot = 180; } else if (don === 270) { xx = y; yy = h - x; rot = 270; }
      sp.drawImage(g, { x: xx, y: yy, width: iw, height: ih, rotate: PDFLib.degrees(rot) });
    });
    uretici(belge, tabanAd(pdfD[0].dosya.name));
    return [{ ad: tabanAd(pdfD[0].dosya.name) + '_imzali.pdf', blob: new Blob([await belge.save()], { type: 'application/pdf' }), not: hedef.length + ' sayfaya eklendi' }];
  }

  /* ---------- Tablo okuma (Excel ham değerler, CSV çözümleme) ---------- */
  var XLSX_TUR = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  async function tablolariOku(d) {
    var ad = d.dosya.name;
    if (/^(csv|tsv|txt)$/.test(uzanti(ad))) {
      var metin = metinCoz(await d.dosya.arrayBuffer()), ay = uzanti(ad) === 'tsv' ? '\t' : ayracBul(metin), satirlar = csvCoz(metin, ay);
      var od = ondalikBul(satirlar, ay), tarihler = [];
      var aoa = satirlar.map(function (r, ri) {
        if (ri === 0) return r;
        return r.map(function (v, ci) { var t = tarihTani(v); if (t) { tarihler.push([ri, ci, t.zaman]); return t.seri; } var n = sayiTani(v, od); return n === null ? v : n; });
      });
      return [{ ad: tabanAd(ad), aoa: aoa, tarihler: tarihler }];
    }
    var secili = (d.sayfalar || []).filter(function (x) { return x.secili; }).map(function (x) { return x.ad; });
    if (!secili.length) throw hata(ad + ': en az bir çalışma sayfası seçin.');
    var sonuc = await excelIs({ tur: 'ham', veri: await d.dosya.arrayBuffer(), sayfalar: secili });
    return sonuc.filter(function (t) { return t.aoa.length; });
  }
  function hucreMetin(v) { return v == null ? '' : String(v).trim(); }
  function sutunBul(baslik, ifade) {
    var q = String(ifade || '').trim();
    if (!q) return -1;
    var kucuk = function (s) { return s.toLocaleLowerCase('tr-TR'); };
    var i = baslik.findIndex(function (b) { return kucuk(hucreMetin(b)) === kucuk(q); });
    if (i >= 0) return i;
    if (/^[A-Za-z]{1,3}$/.test(q)) { var n = 0; q.toUpperCase().split('').forEach(function (c) { n = n * 26 + c.charCodeAt(0) - 64; }); return n - 1; }
    if (/^\d+$/.test(q)) return +q - 1;
    return -1;
  }
  async function excelYaz(sayfalar) { return new Blob([await excelIs({ tur: 'yaz', sayfalar: sayfalar })], { type: XLSX_TUR }); }
  function csvYaz(t) {
    var ts = {}; (t.tarihler || []).forEach(function (rc) { ts[rc[0] + ':' + rc[1]] = rc[2]; });
    var satir = t.aoa.map(function (r, ri) {
      return r.map(function (v, ci) {
        if ((ri + ':' + ci) in ts && typeof v === 'number') v = seriTarih(v, ts[ri + ':' + ci]);
        else if (typeof v === 'number') v = String(v).replace('.', ',');
        else if (typeof v === 'boolean') v = v ? 'DOĞRU' : 'YANLIŞ';
        v = v == null ? '' : String(v);
        return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(';');
    });
    return new Blob(['\uFEFF' + satir.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  }
  function seriTarih(seri, saatli) {
    var t = new Date(Math.round((seri - 25569) * 86400000)), iki = function (n) { return (n < 10 ? '0' : '') + n; };
    var s = iki(t.getUTCDate()) + '.' + iki(t.getUTCMonth() + 1) + '.' + t.getUTCFullYear();
    return saatli ? s + ' ' + iki(t.getUTCHours()) + ':' + iki(t.getUTCMinutes()) : s;
  }

  /* ---------- Excel birleştir ---------- */
  async function excelBirlestir(dosyalar, s, ilerle, uyar) {
    var hepsi = [];
    for (var i = 0; i < dosyalar.length; i++) {
      ilerle(dosyalar[i].dosya.name + ' okunuyor…', i / dosyalar.length * 0.7);
      var t = await tablolariOku(dosyalar[i]);
      t.forEach(function (x) { x.dosya = tabanAd(dosyalar[i].dosya.name); x.tamAd = dosyalar.length > 1 || t.length > 1 ? (t.length > 1 ? x.dosya + ' - ' + x.ad : x.dosya) : x.ad; if (x.kesildi) uyar(x.dosya + ' › ' + x.ad + ': satır sınırı nedeniyle tablo kısaltıldı.'); });
      hepsi = hepsi.concat(t);
    }
    if (hepsi.length < 2) throw hata('Birleştirmek için en az iki dolu çalışma sayfası gerekiyor (birden fazla dosya ya da birden fazla sayfa seçin).');
    ilerle('Birleştiriliyor…', 0.8);
    if (s.yontem === 'sayfa') {
      var blob = await excelYaz(hepsi.map(function (t) { return { ad: t.tamAd, aoa: t.aoa, tarihler: t.tarihler }; }));
      return [{ ad: guvenliAd(s.ad || 'birlesik').replace(/\.xlsx$/i, '') + '.xlsx', blob: blob, not: hepsi.length + ' çalışma sayfası' }];
    }
    // Alt alta: başlıklara göre eşleştir
    var baslikVar = s.baslik, basliklar = [], anahtar = {}, satirlar = [], tarihler = [];
    var ekle = function (b) { var k = hucreMetin(b).toLocaleLowerCase('tr-TR') || ('__' + basliklar.length); if (!(k in anahtar)) { anahtar[k] = basliklar.length; basliklar.push(hucreMetin(b) || ('Sütun ' + (basliklar.length + 1))); } return anahtar[k]; };
    if (s.kaynak) ekle('Kaynak');
    hepsi.forEach(function (t) {
      var bas = baslikVar ? t.aoa[0] : t.aoa[0].map(function (_, k) { return 'Sütun ' + (k + 1); });
      var harita = bas.map(function (b) { return ekle(b); });
      var tset = {}; (t.tarihler || []).forEach(function (rc) { tset[rc[0] + ':' + rc[1]] = rc[2]; });
      t.aoa.slice(baslikVar ? 1 : 0).forEach(function (r, ri0) {
        var ri = ri0 + (baslikVar ? 1 : 0), yeni = [];
        if (s.kaynak) yeni[0] = t.tamAd;
        r.forEach(function (v, ci) {
          var hedef = harita[ci]; if (hedef == null) return;
          yeni[hedef] = v;
          if ((ri + ':' + ci) in tset) tarihler.push([satirlar.length + 1, hedef, tset[ri + ':' + ci]]);
        });
        if (yeni.some(function (v) { return v !== '' && v != null; })) satirlar.push(yeni);
      });
    });
    satirlar = satirlar.map(function (r) { var o = []; for (var k = 0; k < basliklar.length; k++) o.push(r[k] == null ? '' : r[k]); return o; });
    var tablo = { ad: 'Birleşik', aoa: [basliklar].concat(satirlar), tarihler: tarihler };
    var adB = guvenliAd(s.ad || 'birlesik').replace(/\.(xlsx|csv)$/i, '');
    if (s.cikti === 'csv') return [{ ad: adB + '.csv', blob: csvYaz(tablo), not: satirlar.length.toLocaleString('tr-TR') + ' satır · ' + basliklar.length + ' sütun' }];
    return [{ ad: adB + '.xlsx', blob: await excelYaz([tablo]), not: satirlar.length.toLocaleString('tr-TR') + ' satır · ' + basliklar.length + ' sütun' }];
  }

  /* ---------- Excel böl ---------- */
  async function excelBol(dosyalar, s, ilerle, uyar) {
    var d = dosyalar[0], tablolar = await tablolariOku(d), cikti = [], taban = tabanAd(d.dosya.name);
    var yaz = async function (t, ad) { return s.cikti === 'csv' ? { ad: ad + '.csv', blob: csvYaz(t) } : { ad: ad + '.xlsx', blob: await excelYaz([t]) }; };
    if (s.yontem === 'sayfa') {
      if (tablolar.length < 2) throw hata('Bu dosyada bölünecek birden fazla dolu çalışma sayfası yok. Bir sütuna ya da satır sayısına göre bölmeyi deneyin.');
      for (var i = 0; i < tablolar.length; i++) { ilerle(tablolar[i].ad + ' yazılıyor…', i / tablolar.length); var o = await yaz(tablolar[i], taban + '_' + guvenliAd(tablolar[i].ad)); o.not = (tablolar[i].aoa.length - 1).toLocaleString('tr-TR') + ' satır'; cikti.push(o); }
      return cikti;
    }
    if (tablolar.length > 1) uyar('Birden fazla çalışma sayfası seçildi; yalnızca ilk sayfa ("' + tablolar[0].ad + '") bölündü.');
    var t = tablolar[0], bas = t.aoa[0], govde = t.aoa.slice(1), tset = {};
    (t.tarihler || []).forEach(function (rc) { tset[rc[0] + ':' + rc[1]] = rc[2]; });
    var parcaYap = function (indeksler) {
      var aoa = [bas], tr = [];
      (t.tarihler || []).forEach(function (rc) { if (rc[0] === 0) tr.push(rc); });
      indeksler.forEach(function (ri, k) { aoa.push(govde[ri]); bas.forEach(function (_, ci) { if (((ri + 1) + ':' + ci) in tset) tr.push([k + 1, ci, tset[(ri + 1) + ':' + ci]]); }); });
      return { ad: t.ad, aoa: aoa, tarihler: tr };
    };
    var gruplar = [];
    if (s.yontem === 'sutun') {
      var ci = sutunBul(bas, s.sutun);
      if (ci < 0 || ci >= bas.length) throw hata('"' + (s.sutun || '') + '" sütunu bulunamadı. Başlık adını (ör. İl) ya da sütun harfini (ör. B) yazın.');
      var sira = [], harita = {};
      govde.forEach(function (r, ri) { var v = hucreMetin(typeof r[ci] === 'number' && ((ri + 1) + ':' + ci) in tset ? seriTarih(r[ci]) : r[ci]) || '(boş)'; if (!(v in harita)) { harita[v] = []; sira.push(v); } harita[v].push(ri); });
      if (sira.length > 500) throw hata('"' + bas[ci] + '" sütununda ' + sira.length + ' farklı değer var; en fazla 500 dosyaya bölünebilir.');
      gruplar = sira.map(function (v) { return { ad: taban + '_' + guvenliAd(v), ind: harita[v] }; });
    } else {
      var adet = parseInt(s.satir, 10);
      if (!(adet > 0)) throw hata('Her dosyadaki satır sayısını yazın (ör. 1000).');
      for (var b0 = 0, k = 1; b0 < govde.length; b0 += adet, k++) gruplar.push({ ad: taban + '_' + String(k).padStart(String(Math.ceil(govde.length / adet)).length, '0'), ind: Array.from({ length: Math.min(adet, govde.length - b0) }, function (_, j) { return b0 + j; }) });
      if (gruplar.length > 500) throw hata('Bu ayarla ' + gruplar.length + ' dosya oluşuyor; satır sayısını artırın (en fazla 500 dosya).');
    }
    for (var g = 0; g < gruplar.length; g++) {
      if (g % 5 === 0) ilerle('Dosyalar yazılıyor (' + (g + 1) + '/' + gruplar.length + ')…', g / gruplar.length);
      var o2 = await yaz(parcaYap(gruplar[g].ind), gruplar[g].ad); o2.not = gruplar[g].ind.length.toLocaleString('tr-TR') + ' satır'; cikti.push(o2);
    }
    return cikti;
  }

  /* ---------- JSON ↔ Excel/CSV ---------- */
  function duzlestir(o, on, hedef) {
    Object.keys(o).forEach(function (k) {
      var v = o[k], ad = on ? on + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) duzlestir(v, ad, hedef);
      else if (Array.isArray(v)) hedef[ad] = v.every(function (x) { return x == null || typeof x !== 'object'; }) ? v.join(', ') : JSON.stringify(v);
      else hedef[ad] = v;
    });
    return hedef;
  }
  function jsonSatirlar(veri) {
    if (Array.isArray(veri)) return veri;
    if (veri && typeof veri === 'object') {
      var diziler = Object.keys(veri).filter(function (k) { return Array.isArray(veri[k]) && veri[k].some(function (x) { return x && typeof x === 'object'; }); });
      if (diziler.length) return veri[diziler[0]];
      var degerler = Object.keys(veri).map(function (k) { return veri[k]; });
      if (degerler.length && degerler.every(function (x) { return x && typeof x === 'object' && !Array.isArray(x); })) return Object.keys(veri).map(function (k) { var o = { 'anahtar': k }; Object.keys(veri[k]).forEach(function (a) { o[a] = veri[k][a]; }); return o; });
      return [veri];
    }
    return [{ deger: veri }];
  }
  async function jsonDonustur(dosyalar, s, ilerle, uyar) {
    var cikti = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], ad = d.dosya.name;
      ilerle(ad + ' dönüştürülüyor…', i / dosyalar.length);
      if (uzanti(ad) === 'json') {
        var veri;
        try { veri = JSON.parse(metinCoz(await d.dosya.arrayBuffer())); }
        catch (e) { throw hata(ad + ' okunamadı: geçerli bir JSON değil (' + (e.message || '').slice(0, 80) + ').'); }
        var satir = jsonSatirlar(veri), sutunlar = [], gor = {};
        var duz = satir.map(function (r) { var o = r && typeof r === 'object' && !Array.isArray(r) ? duzlestir(r, '', {}) : Array.isArray(r) ? r.reduce(function (a, v, k) { a['Sütun ' + (k + 1)] = v && typeof v === 'object' ? JSON.stringify(v) : v; return a; }, {}) : { deger: r }; Object.keys(o).forEach(function (k) { if (!gor[k]) { gor[k] = 1; sutunlar.push(k); } }); return o; });
        if (sutunlar.length > 16000) throw hata(ad + ': çok fazla sütun çıktı (' + sutunlar.length + ').');
        var aoa = [sutunlar].concat(duz.map(function (o) { return sutunlar.map(function (k) { var v = o[k]; return v == null ? '' : typeof v === 'boolean' ? (v ? 'true' : 'false') : v; }); }));
        var t = { ad: tabanAd(ad), aoa: aoa, tarihler: [] };
        cikti.push(s.hedef === 'csv' ? { ad: tabanAd(ad) + '.csv', blob: csvYaz(t), not: duz.length.toLocaleString('tr-TR') + ' kayıt · ' + sutunlar.length + ' sütun' } : { ad: tabanAd(ad) + '.xlsx', blob: await excelYaz([t]), not: duz.length.toLocaleString('tr-TR') + ' kayıt · ' + sutunlar.length + ' sütun' });
      } else {
        var tablolar = await tablolariOku(d), sonuc = {};
        tablolar.forEach(function (tb) {
          var ts = {}; (tb.tarihler || []).forEach(function (rc) { ts[rc[0] + ':' + rc[1]] = rc[2]; });
          var cevir = function (v, ri, ci) { return (ri + ':' + ci) in ts && typeof v === 'number' ? seriTarih(v, ts[ri + ':' + ci]) : v; };
          if (s.yapi === 'dizi') sonuc[tb.ad] = tb.aoa.map(function (r, ri) { return r.map(function (v, ci) { return cevir(v, ri, ci); }); });
          else {
            var bas = tb.aoa[0].map(function (b, k) { return hucreMetin(b) || 'sutun' + (k + 1); });
            sonuc[tb.ad] = tb.aoa.slice(1).map(function (r, ri) { var o = {}; bas.forEach(function (b, ci) { var v = cevir(r[ci], ri + 1, ci); o[b] = v === '' ? null : v; }); return o; });
          }
        });
        var anahtarlar = Object.keys(sonuc), cik = anahtarlar.length === 1 ? sonuc[anahtarlar[0]] : sonuc;
        var metin = JSON.stringify(cik, null, s.girinti ? 2 : 0);
        cikti.push({ ad: tabanAd(ad) + '.json', blob: new Blob([metin], { type: 'application/json' }), not: (Array.isArray(cik) ? cik.length.toLocaleString('tr-TR') + ' kayıt' : anahtarlar.length + ' sayfa') + ' · ' + boyut(metin.length) });
      }
    }
    return cikti;
  }

  /* ---------- Word → metin / HTML / Markdown ---------- */
  async function wordMetin(dosyalar, s, ilerle, uyar) {
    var mammoth = await kutuphane('mammoth'), cikti = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var ad = dosyalar[i].dosya.name;
      if (uzanti(ad) === 'doc') throw hata(ad + ': eski Word biçimi (.doc) tarayıcıda okunamıyor. Dosyayı Word’de “Farklı kaydet → .docx” ile kaydedip yeniden deneyin.');
      ilerle(ad + ' okunuyor…', i / dosyalar.length);
      var buf = await dosyalar[i].dosya.arrayBuffer(), sonuc;
      try {
        if (s.bicim === 'txt') sonuc = await mammoth.extractRawText({ arrayBuffer: buf });
        else if (s.bicim === 'md') sonuc = await mammoth.convertToMarkdown({ arrayBuffer: buf });
        else sonuc = await mammoth.convertToHtml({ arrayBuffer: buf }, { styleMap: ['u => u', 'strike => s'], convertImage: s.gorsel ? mammoth.images.imgElement(function (r) { return r.read('base64').then(function (b) { return { src: 'data:' + r.contentType + ';base64,' + b }; }); }) : mammoth.images.imgElement(function () { return Promise.resolve({ src: '' }); }) });
      } catch (e) { throw hata(ad + ' okunamadı: dosya bozuk, parola korumalı ya da geçerli bir .docx değil.'); }
      var metin = sonuc.value, tur = 'text/plain;charset=utf-8', uz = s.bicim;
      if (s.bicim === 'txt') metin = '\uFEFF' + metin.replace(/\n{3,}/g, '\n\n').replace(/\n/g, '\r\n');
      else if (s.bicim === 'md') { metin = metin.replace(/\\([.\-()!#])/g, '$1'); tur = 'text/markdown;charset=utf-8'; }
      else {
        if (!s.gorsel) metin = metin.replace(/<img src=""[^>]*>/g, '');
        metin = '<!DOCTYPE html>\n<html lang="tr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + xmlKacis(tabanAd(ad)) + '</title>\n<style>body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#1b2233}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:.3rem .5rem}img{max-width:100%;height:auto}</style>\n</head>\n<body>\n' + metin + '\n</body>\n</html>\n';
        tur = 'text/html;charset=utf-8';
      }
      cikti.push({ ad: tabanAd(ad) + '.' + uz, blob: new Blob([metin], { type: tur }) });
    }
    return cikti;
  }

  /* ---------- Görsel birleştir / kolaj ---------- */
  async function gorselKolaj(dosyalar, s, ilerle) {
    var gorseller = [];
    for (var i = 0; i < dosyalar.length; i++) { ilerle(dosyalar[i].dosya.name + ' açılıyor…', i / dosyalar.length * 0.6); var g = await gorselAc(dosyalar[i].dosya); gorseller.push({ g: g, b: gorselBoyut(g) }); }
    var bosluk = +s.bosluk || 0, yerler = [], W, H;
    if (s.duzen === 'yatay') {
      var h = Math.min.apply(null, gorseller.map(function (x) { return x.b.h; })), x0 = bosluk;
      h = Math.max(200, Math.min(h, 4000));
      gorseller.forEach(function (x) { var w = x.b.w * h / x.b.h; yerler.push([x, x0, bosluk, w, h]); x0 += w + bosluk; });
      W = x0; H = h + 2 * bosluk;
    } else if (s.duzen === 'dikey') {
      var w1 = Math.min.apply(null, gorseller.map(function (x) { return x.b.w; })), y0 = bosluk;
      w1 = Math.max(200, Math.min(w1, 4000));
      gorseller.forEach(function (x) { var hh = x.b.h * w1 / x.b.w; yerler.push([x, bosluk, y0, w1, hh]); y0 += hh + bosluk; });
      W = w1 + 2 * bosluk; H = y0;
    } else {
      var n = gorseller.length, sut = Math.ceil(Math.sqrt(n)), sat = Math.ceil(n / sut), hucre = 1200;
      gorseller.forEach(function (x, k) {
        var o = Math.min(hucre / x.b.w, hucre / x.b.h), w = x.b.w * o, hh = x.b.h * o, cx = bosluk + (k % sut) * (hucre + bosluk), cy = bosluk + Math.floor(k / sut) * (hucre + bosluk);
        yerler.push([x, cx + (hucre - w) / 2, cy + (hucre - hh) / 2, w, hh]);
      });
      W = sut * hucre + (sut + 1) * bosluk; H = sat * hucre + (sat + 1) * bosluk;
    }
    var enB = +s.enBuyuk || 0, olcek = Math.min(1, (enB || 12000) / Math.max(W, H), Math.sqrt(60e6 / (W * H)));
    var c = kanvas(W * olcek, H * olcek), x = c.getContext('2d'), saydam = s.zemin === 'saydam' && s.bicim === 'png';
    if (!saydam) { x.fillStyle = s.zemin === 'siyah' ? '#000' : '#fff'; x.fillRect(0, 0, c.width, c.height); }
    x.imageSmoothingQuality = 'high';
    ilerle('Görsel oluşturuluyor…', 0.75);
    yerler.forEach(function (y) { x.drawImage(y[0].g, y[1] * olcek, y[2] * olcek, y[3] * olcek, y[4] * olcek); if (y[0].g.close) y[0].g.close(); });
    var blob = await kanvasBlob(c, s.bicim === 'png' ? 'image/png' : 'image/jpeg', 0.9);
    var not = c.width + '×' + c.height + ' · ' + boyut(blob.size);
    c.width = c.height = 0;
    return [{ ad: 'kolaj.' + (s.bicim === 'png' ? 'png' : 'jpg'), blob: blob, not: not }];
  }

  /* ---------- Kırp, döndür, yeniden boyutlandır ---------- */
  async function gorselDuzenle(dosyalar, s, ilerle, uyar) {
    var TUR = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }, cikti = [];
    var ORAN = { '1:1': 1, '4:3': 4 / 3, '3:4': 3 / 4, '16:9': 16 / 9, '9:16': 9 / 16, '3:2': 3 / 2, '2:3': 2 / 3 };
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i];
      ilerle(d.dosya.name + ' işleniyor…', i / dosyalar.length);
      var g = await gorselAc(d.dosya), b = gorselBoyut(g), sx = 0, sy = 0, sw = b.w, sh = b.h, aci = +s.dondur || 0;
      if (ORAN[s.kirp]) {
        var hedefOran = ORAN[s.kirp];
        if (aci === 90 || aci === 270) hedefOran = 1 / hedefOran;   // döndürme sonrası oran tutsun
        if (sw / sh > hedefOran) { var yw = sh * hedefOran; sx = (sw - yw) / 2; sw = yw; } else { var yh = sw / hedefOran; sy = (sh - yh) / 2; sh = yh; }
      }
      var dik = aci === 90 || aci === 270, ow = dik ? sh : sw, oh = dik ? sw : sh, en = +s.enBuyuk || 0, o = en && Math.max(ow, oh) > en ? en / Math.max(ow, oh) : 1;
      var c = kanvas(ow * o, oh * o), x = c.getContext('2d');
      var bicim = s.bicim === 'ayni' ? ({ png: 'png', webp: 'webp' }[uzanti(d.dosya.name)] || 'jpg') : s.bicim;
      if (bicim === 'jpg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.imageSmoothingQuality = 'high';
      x.translate(c.width / 2, c.height / 2);
      x.rotate(aci * Math.PI / 180);
      x.scale(s.cevir === 'yatay' ? -1 : 1, s.cevir === 'dikey' ? -1 : 1);
      var dw = sw * o, dh = sh * o;
      x.drawImage(g, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
      if (g.close) g.close();
      var blob = await kanvasBlob(c, TUR[bicim], (+s.kalite) / 100), uz = blob.type === TUR[bicim] ? bicim : (blob.type === 'image/png' ? 'png' : 'jpg');
      cikti.push({ ad: tabanAd(d.dosya.name) + '_duzenlenmis.' + uz, blob: blob, not: b.w + '×' + b.h + ' → ' + c.width + '×' + c.height + ' · ' + boyut(blob.size) });
      c.width = c.height = 0;
    }
    return cikti;
  }

  /* ---------- Konum ve cihaz bilgisini sil (EXIF) ---------- */
  function exifOku(u8) {
    // JPEG APP1 Exif bölümünden GPS, marka, model ve tarih var mı?
    var bilgi = { gps: false, cihaz: '', tarih: '' };
    try {
      var i = 2;
      while (i < u8.length - 4 && u8[i] === 0xFF) {
        var tip = u8[i + 1], uz = (u8[i + 2] << 8) | u8[i + 3];
        if (tip === 0xE1 && u8[i + 4] === 0x45 && u8[i + 5] === 0x78 && u8[i + 6] === 0x69 && u8[i + 7] === 0x66) {
          var t = i + 10, le = u8[t] === 0x49, r16 = function (p) { return le ? u8[p] | (u8[p + 1] << 8) : (u8[p] << 8) | u8[p + 1]; }, r32 = function (p) { return le ? (u8[p] | (u8[p + 1] << 8) | (u8[p + 2] << 16) | (u8[p + 3] << 24)) >>> 0 : ((u8[p] << 24) | (u8[p + 1] << 16) | (u8[p + 2] << 8) | u8[p + 3]) >>> 0; };
          var ifd = t + r32(t + 4), n = r16(ifd), marka = '', model = '';
          var metin = function (e) { var say = r32(e + 4), ofs = say > 4 ? t + r32(e + 8) : e + 8, s = ''; for (var k = 0; k < say - 1 && k < 64; k++) s += String.fromCharCode(u8[ofs + k]); return s.trim(); };
          for (var k = 0; k < n; k++) {
            var e = ifd + 2 + k * 12, etiket = r16(e);
            if (etiket === 0x8825) bilgi.gps = true;
            else if (etiket === 0x010F) marka = metin(e);
            else if (etiket === 0x0110) model = metin(e);
            else if (etiket === 0x0132) bilgi.tarih = metin(e);
          }
          bilgi.cihaz = model.indexOf(marka) === 0 ? model : (marka + ' ' + model).trim();
          return bilgi;
        }
        if (tip === 0xDA) break;
        i += 2 + uz;
      }
    } catch (e) { /* okunamazsa bilgi boş kalır */ }
    return bilgi;
  }
  function jpegTemizle(u8) {
    var parca = [u8.subarray(0, 2)], i = 2, silinen = 0;
    while (i < u8.length - 4) {
      if (u8[i] !== 0xFF) return null;
      var tip = u8[i + 1];
      if (tip === 0xDA) { parca.push(u8.subarray(i)); break; }
      var uz = (u8[i + 2] << 8) | u8[i + 3];
      var sil = tip === 0xE1 || tip === 0xED || tip === 0xFE || (tip >= 0xE3 && tip <= 0xEF);   // Exif/XMP, IPTC, yorum, diğer uygulama blokları (ICC renk profili APP2 korunur)
      if (sil) silinen++; else parca.push(u8.subarray(i, i + 2 + uz));
      i += 2 + uz;
    }
    return { blob: new Blob(parca, { type: 'image/jpeg' }), silinen: silinen };
  }
  function pngTemizle(u8) {
    var parca = [u8.subarray(0, 8)], i = 8, silinen = 0, SIL = { tEXt: 1, zTXt: 1, iTXt: 1, eXIf: 1, tIME: 1 };
    while (i < u8.length) {
      var uz = ((u8[i] << 24) | (u8[i + 1] << 16) | (u8[i + 2] << 8) | u8[i + 3]) >>> 0, tip = String.fromCharCode(u8[i + 4], u8[i + 5], u8[i + 6], u8[i + 7]);
      if (SIL[tip]) silinen++; else parca.push(u8.subarray(i, i + 12 + uz));
      i += 12 + uz;
      if (tip === 'IEND') break;
    }
    return { blob: new Blob(parca, { type: 'image/png' }), silinen: silinen };
  }
  async function exifSil(dosyalar, s, ilerle, uyar) {
    var cikti = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], ad = d.dosya.name, u8 = new Uint8Array(await d.dosya.arrayBuffer()), uz = uzanti(ad), sonuc = null, not = '', bilgi = null;
      ilerle(ad + ' temizleniyor…', i / dosyalar.length);
      if (u8[0] === 0xFF && u8[1] === 0xD8) {
        bilgi = exifOku(u8);
        if (jpegYon(u8.buffer) > 1) {   // yönlendirme bilgisi silinince fotoğraf yan dönmesin: yönü uygulayarak yeniden kaydet
          var g = await gorselAc(d.dosya), b = gorselBoyut(g), c = ciz(g, b.w, b.h, true); if (g.close) g.close();
          sonuc = { blob: await kanvasBlob(c, 'image/jpeg', 0.95), silinen: 1 }; c.width = c.height = 0;
          not = 'yön uygulanıp yeniden kaydedildi';
        } else sonuc = jpegTemizle(u8);
      } else if (u8[0] === 0x89 && u8[1] === 0x50) sonuc = pngTemizle(u8);
      if (!sonuc) {   // WEBP, HEIC ve diğerleri: yeniden kodlayarak tüm bilgiyi at
        var g2 = await gorselAc(d.dosya), b2 = gorselBoyut(g2), saydamOlabilir = uz === 'webp' || uz === 'png', c2 = ciz(g2, b2.w, b2.h, !saydamOlabilir); if (g2.close) g2.close();
        var tur = uz === 'webp' ? 'image/webp' : 'image/jpeg';
        sonuc = { blob: await kanvasBlob(c2, tur, 0.95), silinen: 1 }; c2.width = c2.height = 0;
        uz = tur === 'image/webp' ? 'webp' : 'jpg'; not = 'yeniden kaydedildi';
      }
      var parcalar = [];
      if (bilgi && bilgi.gps) parcalar.push('konum bilgisi silindi');
      if (bilgi && bilgi.cihaz) parcalar.push('cihaz (' + bilgi.cihaz + ') silindi');
      if (!parcalar.length) parcalar.push(sonuc.silinen ? 'üst veri silindi' : 'silinecek bilgi bulunamadı');
      if (not) parcalar.push(not);
      var yeniUz = sonuc.blob.type === 'image/png' ? 'png' : sonuc.blob.type === 'image/webp' ? 'webp' : 'jpg';
      cikti.push({ ad: tabanAd(ad) + '_temiz.' + yeniUz, blob: sonuc.blob, not: parcalar.join(' · ') });
    }
    return cikti;
  }

  /* ---------- ZIP oluştur / aç ---------- */
  async function zipOlustur(dosyalar, s, ilerle) {
    var f = await kutuphane('fflate'), o = {}, adlar = tekilAdlar(dosyalar.map(function (d) { return { ad: d.dosya.name }; })), toplam = 0;
    var seviye = { normal: 6, hizli: 1, yok: 0 }[s.sikistirma];
    for (var i = 0; i < dosyalar.length; i++) {
      ilerle(dosyalar[i].dosya.name + ' ekleniyor…', i / dosyalar.length * 0.8);
      var u8 = new Uint8Array(await dosyalar[i].dosya.arrayBuffer()); toplam += u8.length;
      var sikisik = /\.(zip|rar|7z|gz|jpe?g|png|webp|heic|mp[34]|m4a|mov|avi|mkv|docx|xlsx|pptx|pdf)$/i.test(adlar[i]);
      o[adlar[i]] = [u8, { level: sikisik ? 0 : seviye }];
    }
    ilerle('ZIP oluşturuluyor…', 0.85);
    var z = await new Promise(function (ok, red) { f.zip(o, function (e, v) { if (e) red(e); else ok(v); }); });
    var ad = guvenliAd(s.ad || 'arsiv').replace(/\.zip$/i, '');
    return [{ ad: ad + '.zip', blob: new Blob([z], { type: 'application/zip' }), not: dosyalar.length + ' dosya · ' + boyut(toplam) + ' → ' + boyut(z.length) }];
  }
  function zipAdCoz(ad) {
    // UTF-8 bayrağı olmadan yazılmış adlar fflate'te Latin-1 görünür; baytlar geçerli UTF-8 ise düzelt
    if (!/[\u0080-\u00ff]/.test(ad)) return ad;
    try { var b = new Uint8Array(Array.prototype.map.call(ad, function (c) { return c.charCodeAt(0) & 255; })); return new TextDecoder('utf-8', { fatal: true }).decode(b); }
    catch (e) { return ad; }
  }
  async function zipAc(dosyalar, s, ilerle, uyar) {
    var f = await kutuphane('fflate'), cikti = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var ad = dosyalar[i].dosya.name, icerik;
      ilerle(ad + ' açılıyor…', i / dosyalar.length);
      var zb = new Uint8Array(await dosyalar[i].dosya.arrayBuffer());
      try { icerik = f.unzipSync(zb); }
      catch (e) { throw hata(ad + ' açılamadı: dosya bozuk, parola korumalı ya da desteklenmeyen bir sıkıştırma yöntemi kullanıyor.'); }
      var adlar = Object.keys(icerik).filter(function (k) { return !/\/$/.test(k) && !/(^|\/)(__MACOSX|\.DS_Store)/.test(k); });
      if (adlar.length > 1000) { uyar(ad + ': ' + adlar.length + ' dosya var; ilk 1000 dosya gösterildi.'); adlar = adlar.slice(0, 1000); }
      adlar.forEach(function (k) {
        var tam = zipAdCoz(k), parca = tam.split('/'), kisa = parca.pop();
        cikti.push({ ad: guvenliAd(kisa) || 'dosya', blob: new Blob([icerik[k]]), not: (parca.length ? parca.join('/') + '/ · ' : '') + boyut(icerik[k].length) });
      });
      if (!adlar.length) uyar(ad + ': ZIP boş.');
    }
    return cikti;
  }

  /* ---------- Ses dönüştür (MP4 → MP3 vb.) ---------- */
  function saniyeCoz(v) {
    var s = String(v || '').trim().replace(',', '.');
    if (!s) return null;
    var p = s.split(':').map(Number);
    if (p.some(isNaN)) throw hata('Süre anlaşılamadı: "' + v + '". Örnek: 90 ya da 1:30');
    return p.reduce(function (t, x) { return t * 60 + x; }, 0);
  }
  function wavYap(kanallar, hiz) {
    var n = kanallar[0].length, k = kanallar.length, buf = new ArrayBuffer(44 + n * k * 2), v = new DataView(buf), p = 0;
    var yaz = function (s) { for (var i = 0; i < s.length; i++) v.setUint8(p++, s.charCodeAt(i)); };
    yaz('RIFF'); v.setUint32(p, 36 + n * k * 2, true); p += 4; yaz('WAVE'); yaz('fmt '); v.setUint32(p, 16, true); p += 4;
    v.setUint16(p, 1, true); p += 2; v.setUint16(p, k, true); p += 2; v.setUint32(p, hiz, true); p += 4; v.setUint32(p, hiz * k * 2, true); p += 4; v.setUint16(p, k * 2, true); p += 2; v.setUint16(p, 16, true); p += 2;
    yaz('data'); v.setUint32(p, n * k * 2, true); p += 4;
    for (var i = 0; i < n; i++) for (var c = 0; c < k; c++) { var x = Math.max(-1, Math.min(1, kanallar[c][i])); v.setInt16(p, x < 0 ? x * 0x8000 : x * 0x7FFF, true); p += 2; }
    return new Blob([buf], { type: 'audio/wav' });
  }
  function mp3Kodla(sol, sag, hiz, kbps, ilerle) {
    return new Promise(function (ok, red) {
      var w = new Worker(LIB + 'ses-isci.js');
      w.onmessage = function (e) {
        if (e.data.ilerleme != null) { ilerle(e.data.ilerleme); return; }
        w.terminate();
        if (e.data.ok) ok(e.data.blob); else red(hata('MP3 kodlanamadı: ' + e.data.hata));
      };
      w.onerror = function () { w.terminate(); red(hata('MP3 kodlayıcı yüklenemedi. İnternet bağlantınızı kontrol edip yeniden deneyin.')); };
      var aktar = [sol.buffer]; if (sag) aktar.push(sag.buffer);
      w.postMessage({ sol: sol, sag: sag, hiz: hiz, kbps: kbps }, aktar);
    });
  }
  async function sesDonustur(dosyalar, s, ilerle, uyar) {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) throw hata('Tarayıcınız ses işlemeyi desteklemiyor. Güncel Chrome, Edge, Firefox ya da Safari kullanın.');
    var bas = saniyeCoz(s.bas), bit = saniyeCoz(s.bit), cikti = [];
    for (var i = 0; i < dosyalar.length; i++) {
      var d = dosyalar[i], ad = d.dosya.name, pay = 1 / dosyalar.length;
      if (d.dosya.size > 400 * 1048576) throw hata(ad + ': dosya çok büyük (' + boyut(d.dosya.size) + '). Tarayıcıda en fazla 400 MB işlenebilir.');
      ilerle(ad + ' çözülüyor…', i * pay + 0.05 * pay);
      var ctx, ses;
      try { ctx = new Ctx({ sampleRate: 44100 }); } catch (e) { ctx = new Ctx(); }
      try { ses = await ctx.decodeAudioData(await d.dosya.arrayBuffer()); }
      catch (e) { ctx.close && ctx.close(); throw hata(ad + ': ses çözülemedi. Dosyada ses kanalı olmayabilir ya da bu biçim tarayıcınızda desteklenmiyor olabilir.'); }
      ctx.close && ctx.close();
      var hiz = ses.sampleRate, n = ses.length, a = bas != null ? Math.floor(bas * hiz) : 0, b = bit != null ? Math.floor(bit * hiz) : n;
      a = Math.max(0, Math.min(a, n)); b = Math.max(a, Math.min(b, n));
      if (b - a < hiz * 0.05) throw hata(ad + ': seçilen aralıkta ses yok. Başlangıç ve bitiş sürelerini kontrol edin (ses ' + Math.round(n / hiz) + ' saniye).');
      var sol = ses.getChannelData(0).slice(a, b), sag = ses.numberOfChannels > 1 ? ses.getChannelData(1).slice(a, b) : null;
      if (s.kanal === 'mono' && sag) { for (var k = 0; k < sol.length; k++) sol[k] = (sol[k] + sag[k]) / 2; sag = null; }
      var sure = (b - a) / hiz, dk = Math.floor(sure / 60), sn = Math.round(sure % 60), sureMetin = dk + ':' + (sn < 10 ? '0' : '') + sn;
      var blob;
      if (s.bicim === 'wav') { ilerle(ad + ' WAV yazılıyor…', i * pay + 0.6 * pay); blob = wavYap(sag ? [sol, sag] : [sol], hiz); }
      else blob = await mp3Kodla(sol, sag, hiz, +s.kbps, function (o) { ilerle(ad + ' MP3’e kodlanıyor… %' + Math.round(o * 100), i * pay + (0.15 + 0.85 * o) * pay); });
      cikti.push({ ad: tabanAd(ad) + '.' + (s.bicim === 'wav' ? 'wav' : 'mp3'), blob: blob, not: sureMetin + ' · ' + boyut(blob.size) });
    }
    return cikti;
  }

  /* ================= Dönüşüm tanımları ================= */
  var EXCEL = '.xlsx,.xlsm,.xls,.ods';
  var GORSEL = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.heic,.heif,.avif';
  var KAGIT_SEC = { ad: 'kagit', etiket: 'Kâğıt', tur: 'secim', secenekler: [['a4', 'A4'], ['a3', 'A3'], ['letter', 'Letter']] };
  var D = {
    'excel-pdf': {
      baslik: 'Excel → PDF', aciklama: 'Excel, ODS ya da CSV tablolarını düzenli, Türkçe karakterli PDF’e çevirir. Uzun tablolarda başlık satırı her sayfada tekrarlanır.',
      kabul: EXCEL + ',.csv,.tsv', kabulMetin: 'XLSX, XLS, ODS, CSV', coklu: true, sayfaSec: true, dugme: 'PDF’e dönüştür', calis: excelPdf,
      secenekler: [KAGIT_SEC,
        { ad: 'yon', etiket: 'Yön', tur: 'secim', secenekler: [['oto', 'Otomatik'], ['p', 'Dikey'], ['l', 'Yatay']] },
        { ad: 'sayi', etiket: 'Sayı biçimi', tur: 'secim', secenekler: [['tr', 'Türkçe (1.234,56)'], ['dosya', 'Dosyadaki gibi (1,234.56)']] },
        { ad: 'sigdir', etiket: 'Sütunları sayfa genişliğine sığdır', tur: 'onay', vars: true },
        { ad: 'baslik', etiket: 'İlk satırı başlık olarak tekrarla', tur: 'onay', vars: true },
        { ad: 'cizgi', etiket: 'Kılavuz çizgileri', tur: 'onay', vars: true },
        { ad: 'no', etiket: 'Sayfa numarası', tur: 'onay', vars: true }]
    },
    'word-pdf': {
      baslik: 'Word → PDF', aciklama: 'Word (.docx) belgesindeki başlık, paragraf, liste, tablo ve görselleri PDF’e aktarır. Metin seçilebilir kalır.',
      kabul: '.docx,.doc', kabulMetin: 'DOCX', coklu: true, dugme: 'PDF’e dönüştür', calis: wordPdf,
      secenekler: [KAGIT_SEC,
        { ad: 'kenar', etiket: 'Kenar boşluğu', tur: 'secim', secenekler: [['normal', 'Normal (2,5 cm)'], ['dar', 'Dar (1,27 cm)']] },
        { ad: 'punto', etiket: 'Yazı boyutu', tur: 'secim', secenekler: [['11', '11 pt'], ['10', '10 pt'], ['12', '12 pt']] },
        { ad: 'no', etiket: 'Sayfa numarası', tur: 'onay', vars: false }]
    },
    'gorsel-pdf': {
      baslik: 'Görsel → PDF', aciklama: 'Fotoğrafları, taranmış belgeleri ve ekran görüntülerini tek bir PDF’te birleştirir. Sırayı oklarla değiştirebilirsiniz.',
      kabul: GORSEL, kabulMetin: 'JPG, PNG, WEBP, HEIC, GIF, BMP', coklu: true, sirali: true, dugme: 'PDF oluştur', calis: gorselPdf,
      secenekler: [
        { ad: 'kagit', etiket: 'Sayfa', tur: 'secim', secenekler: [['a4', 'A4'], ['letter', 'Letter'], ['gorsel', 'Görsel boyutunda']] },
        { ad: 'yon', etiket: 'Yön', tur: 'secim', secenekler: [['oto', 'Görsele göre'], ['p', 'Dikey'], ['l', 'Yatay']] },
        { ad: 'kenar', etiket: 'Kenar boşluğu', tur: 'secim', secenekler: [['kucuk', 'Küçük'], ['yok', 'Yok'], ['normal', 'Normal']] },
        { ad: 'birlestir', etiket: 'Tümünü tek PDF’te birleştir', tur: 'onay', vars: true }]
    },
    'pdf-birlestir': {
      baslik: 'PDF birleştir', aciklama: 'Birden fazla PDF’i istediğiniz sırayla tek dosyada birleştirir.',
      kabul: '.pdf', kabulMetin: 'PDF', coklu: true, sirali: true, enAz: 2, dugme: 'Birleştir', calis: pdfBirlestir,
      secenekler: [{ ad: 'ad', etiket: 'Dosya adı', tur: 'metin', vars: 'birlesik', yer: 'birlesik' }]
    },
    'pdf-duzenle': {
      baslik: 'PDF sayfa düzenle', aciklama: 'Sayfaları seçin, silin, döndürün; seçtiklerinizi yeni PDF olarak kaydedin ya da belgeyi aralıklara bölün.',
      kabul: '.pdf', kabulMetin: 'PDF', coklu: false, duzen: true, dugme: 'Kaydet', calis: pdfDuzenle,
      secenekler: [
        { ad: 'cikti', etiket: 'Çıktı', tur: 'secim', secenekler: [['tek', 'Seçili sayfalar tek PDF'], ['ayri', 'Her seçili sayfa ayrı PDF'], ['grup', 'Aralıklara böl']] },
        { ad: 'gruplar', etiket: 'Aralıklar', tur: 'metin', vars: '', yer: 'ör. 1-3, 4-6, 7-', goster: { cikti: 'grup' } }]
    },
    'pdf-gorsel': {
      baslik: 'PDF → Görsel', aciklama: 'PDF sayfalarını yüksek çözünürlüklü JPG ya da PNG görsellere çevirir.',
      kabul: '.pdf', kabulMetin: 'PDF', coklu: true, dugme: 'Görsellere dönüştür', calis: pdfGorsel,
      secenekler: [
        { ad: 'bicim', etiket: 'Biçim', tur: 'secim', secenekler: [['jpg', 'JPG'], ['png', 'PNG']] },
        { ad: 'dpi', etiket: 'Çözünürlük', tur: 'secim', secenekler: [['150', '150 dpi (ekran)'], ['300', '300 dpi (baskı)'], ['96', '96 dpi (küçük)']] },
        { ad: 'aralik', etiket: 'Sayfalar', tur: 'metin', vars: '', yer: 'Tümü (ör. 1-3, 5)' }]
    },
    'excel-csv': {
      baslik: 'Excel → CSV', aciklama: 'Çalışma sayfalarını CSV’ye çevirir. Türkçe Excel ve eski sistemlerle uyumlu ayraç ve kodlama seçilebilir.',
      kabul: EXCEL, kabulMetin: 'XLSX, XLS, ODS', coklu: true, sayfaSec: true, dugme: 'CSV’ye dönüştür', calis: excelCsv,
      secenekler: [
        { ad: 'ayrac', etiket: 'Ayraç', tur: 'secim', secenekler: [['noktavirgul', 'Noktalı virgül ( ; )'], ['virgul', 'Virgül ( , )'], ['sekme', 'Sekme']] },
        { ad: 'ondalik', etiket: 'Ondalık', tur: 'secim', secenekler: [[',', 'Virgül (1234,5)'], ['.', 'Nokta (1234.5)']], goster: { ayrac: ['noktavirgul', 'sekme'] } },
        { ad: 'kodlama', etiket: 'Kodlama', tur: 'secim', secenekler: [['utf8bom', 'UTF-8 (Excel uyumlu)'], ['utf8', 'UTF-8 (BOM’suz)'], ['cp1254', 'Windows-1254 (Türkçe)']] }]
    },
    'csv-excel': {
      baslik: 'CSV → Excel', aciklama: 'CSV dosyalarını Excel’e çevirir. Ayraç ve Türkçe karakter kodlaması kendiliğinden tanınır; sayılar ve tarihler hesaplanabilir hücrelere dönüşür.',
      kabul: '.csv,.tsv,.txt', kabulMetin: 'CSV, TSV, TXT', coklu: true, dugme: 'Excel’e dönüştür', calis: csvExcel,
      secenekler: [
        { ad: 'tani', etiket: 'Sayıları ve tarihleri tanı', tur: 'onay', vars: true },
        { ad: 'ondalik', etiket: 'Ondalık', tur: 'secim', secenekler: [['oto', 'Otomatik'], [',', 'Virgül (1.234,5)'], ['.', 'Nokta (1,234.5)']], goster: { tani: true } },
        { ad: 'birlestir', etiket: 'Tek Excel’de birleştir (her dosya bir sayfa)', tur: 'onay', vars: false }]
    },
    'gorsel-donustur': {
      baslik: 'Görsel dönüştür ve küçült', aciklama: 'JPG, PNG, WEBP ve iPhone HEIC görsellerini birbirine çevirir; boyutu ve dosya ağırlığını küçültür.',
      kabul: GORSEL, kabulMetin: 'JPG, PNG, WEBP, HEIC, GIF, BMP', coklu: true, dugme: 'Dönüştür', calis: gorselDonustur,
      secenekler: [
        { ad: 'bicim', etiket: 'Biçim', tur: 'secim', secenekler: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WEBP']] },
        { ad: 'enBuyuk', etiket: 'En uzun kenar', tur: 'secim', secenekler: [['0', 'Orijinal'], ['3840', '3840 px'], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px'], ['800', '800 px']] },
        { ad: 'kalite', etiket: 'Kalite', tur: 'aralik', vars: 85, min: 40, max: 100, goster: { bicim: ['jpg', 'webp'] } }]
    }    ,
    'pdf-sikistir': {
      baslik: 'PDF sıkıştır', aciklama: 'PDF dosyasının boyutunu küçültür. Otomatik seviye dosyaya en uygun yöntemi seçer: metin ağırlıklı PDF’lerde metni korur, taranmış ve fotoğraflı PDF’lerde sayfaları görsel olarak yeniden sıkıştırır.',
      kabul: '.pdf', kabulMetin: 'PDF', coklu: true, dugme: 'Sıkıştır', calis: pdfSikistir,
      secenekler: [{ ad: 'seviye', etiket: 'Seviye', tur: 'secim', secenekler: [['oto', 'Otomatik (önerilen)'], ['hafif', 'Hafif (metin seçilebilir kalır)'], ['orta', 'Orta (150 dpi)'], ['guclu', 'Güçlü (110 dpi)'], ['en', 'En küçük (80 dpi)']] }]
    },
    'pdf-word': {
      baslik: 'PDF → Word / metin', aciklama: 'PDF’teki metni düzenlenebilir Word (.docx) belgesine ya da düz metne (.txt) aktarır. Başlıklar ve paragraflar korunur.',
      kabul: '.pdf', kabulMetin: 'PDF', coklu: true, dugme: 'Dönüştür', calis: pdfWord,
      secenekler: [{ ad: 'bicim', etiket: 'Biçim', tur: 'secim', secenekler: [['docx', 'Word (.docx)'], ['txt', 'Düz metin (.txt)']] }]
    },
    'pdf-numara': {
      baslik: 'Sayfa numarası ve filigran', aciklama: 'PDF sayfalarına numara ve isteğe bağlı olarak “TASLAK”, “GİZLİ” gibi bir filigran ekler. Türkçe karakterler desteklenir.',
      kabul: '.pdf', kabulMetin: 'PDF', coklu: true, dugme: 'Ekle', calis: pdfNumaraFiligran,
      secenekler: [
        { ad: 'numara', etiket: 'Sayfa numarası ekle', tur: 'onay', vars: true },
        { ad: 'bicim', etiket: 'Biçim', tur: 'secim', secenekler: [['sade', '1'], ['bolu', '1 / 10'], ['sayfa', 'Sayfa 1'], ['sayfabolu', 'Sayfa 1 / 10']], goster: { numara: true } },
        { ad: 'konum', etiket: 'Konum', tur: 'secim', secenekler: [['orta', 'Ortada'], ['sag', 'Sağda'], ['sol', 'Solda']], goster: { numara: true } },
        { ad: 'ust', etiket: 'Sayfanın üstüne yaz', tur: 'onay', vars: false, goster: { numara: true } },
        { ad: 'baslangic', etiket: 'İlk numara', tur: 'metin', vars: '1', goster: { numara: true } },
        { ad: 'filigran', etiket: 'Filigran metni (boş bırakılabilir)', tur: 'metin', vars: '', yer: 'ör. TASLAK' },
        { ad: 'yon', etiket: 'Filigran yönü', tur: 'secim', secenekler: [['capraz', 'Çapraz'], ['yatay', 'Yatay']] },
        { ad: 'renk', etiket: 'Filigran rengi', tur: 'secim', secenekler: [['gri', 'Gri'], ['kirmizi', 'Kırmızı']] },
        { ad: 'opaklik', etiket: 'Filigran yoğunluğu (%)', tur: 'aralik', vars: 20, min: 5, max: 60 }]
    },
    'pdf-sirala': {
      baslik: 'PDF sayfa sırala', aciklama: 'Sayfaları sürükleyerek ya da oklarla yeniden sıralayın; yeni sırayla kaydedin.',
      kabul: '.pdf', kabulMetin: 'PDF', coklu: false, duzen: true, sirala: true, dugme: 'Yeni sırayla kaydet', calis: pdfSirala,
      secenekler: []
    },
    'pdf-imza': {
      baslik: 'PDF’e imza ya da kaşe ekle', aciklama: 'Taranmış imzanızı, kaşenizi ya da logonuzu PDF sayfalarına yerleştirir. Beyaz arka plan otomatik olarak saydam yapılabilir.',
      kabul: '.pdf,.png,.jpg,.jpeg,.webp', kabulMetin: 'Bir PDF ve bir görsel (PNG, JPG)', coklu: true, enAz: 2, dugme: 'Ekle', calis: pdfImza,
      secenekler: [
        { ad: 'sayfa', etiket: 'Sayfalar', tur: 'secim', secenekler: [['son', 'Son sayfa'], ['ilk', 'İlk sayfa'], ['tum', 'Tüm sayfalar'], ['aralik', 'Belirli sayfalar']] },
        { ad: 'aralik', etiket: 'Sayfa aralığı', tur: 'metin', vars: '', yer: 'ör. 1, 3-5', goster: { sayfa: 'aralik' } },
        { ad: 'konum', etiket: 'Konum', tur: 'secim', secenekler: [['sag-alt', 'Sağ alt'], ['sol-alt', 'Sol alt'], ['orta-alt', 'Alt orta'], ['sag-ust', 'Sağ üst'], ['sol-ust', 'Sol üst'], ['orta', 'Sayfa ortası']] },
        { ad: 'genislik', etiket: 'Genişlik (sayfanın %’si)', tur: 'aralik', vars: 25, min: 8, max: 70 },
        { ad: 'saydam', etiket: 'Beyaz arka planı saydam yap', tur: 'onay', vars: true }]
    },
    'excel-birlestir': {
      baslik: 'Excel birleştir', aciklama: 'Birden fazla Excel ya da CSV dosyasını tek dosyada toplar: ya her tablo ayrı sayfaya ya da hepsi başlıklarına göre tek tabloda alt alta.',
      kabul: EXCEL + ',.csv,.tsv', kabulMetin: 'XLSX, XLS, ODS, CSV', coklu: true, sirali: true, sayfaSec: true, dugme: 'Birleştir', calis: excelBirlestir,
      secenekler: [
        { ad: 'yontem', etiket: 'Yöntem', tur: 'secim', secenekler: [['alt', 'Tek tabloda alt alta (başlıklara göre)'], ['sayfa', 'Her tablo ayrı çalışma sayfası']] },
        { ad: 'baslik', etiket: 'İlk satır başlık', tur: 'onay', vars: true, goster: { yontem: 'alt' } },
        { ad: 'kaynak', etiket: '“Kaynak” sütunu ekle (hangi dosyadan geldiği)', tur: 'onay', vars: true, goster: { yontem: 'alt' } },
        { ad: 'cikti', etiket: 'Çıktı', tur: 'secim', secenekler: [['xlsx', 'Excel (.xlsx)'], ['csv', 'CSV']], goster: { yontem: 'alt' } },
        { ad: 'ad', etiket: 'Dosya adı', tur: 'metin', vars: 'birlesik', yer: 'birlesik' }]
    },
    'excel-bol': {
      baslik: 'Excel böl', aciklama: 'Bir Excel dosyasını çalışma sayfalarına, bir sütundaki değerlere (ör. il, şube) ya da belirli satır sayısına göre ayrı dosyalara böler.',
      kabul: EXCEL + ',.csv,.tsv', kabulMetin: 'XLSX, XLS, ODS, CSV', coklu: false, sayfaSec: true, dugme: 'Böl', calis: excelBol,
      secenekler: [
        { ad: 'yontem', etiket: 'Bölme şekli', tur: 'secim', secenekler: [['sutun', 'Bir sütundaki değere göre'], ['sayfa', 'Her çalışma sayfası ayrı dosya'], ['satir', 'Belirli satır sayısına göre']] },
        { ad: 'sutun', etiket: 'Sütun (başlık adı ya da harfi)', tur: 'metin', vars: '', yer: 'ör. İl ya da B', goster: { yontem: 'sutun' } },
        { ad: 'satir', etiket: 'Her dosyadaki satır sayısı', tur: 'metin', vars: '1000', goster: { yontem: 'satir' } },
        { ad: 'cikti', etiket: 'Çıktı', tur: 'secim', secenekler: [['xlsx', 'Excel (.xlsx)'], ['csv', 'CSV']] }]
    },
    'json': {
      baslik: 'JSON ↔ Excel / CSV', aciklama: 'JSON dosyalarını Excel ya da CSV tablosuna, Excel ve CSV tablolarını JSON’a çevirir. İç içe alanlar “adres.il” gibi sütunlara açılır.',
      kabul: '.json,' + EXCEL + ',.csv,.tsv', kabulMetin: 'JSON, XLSX, XLS, CSV', coklu: true, sayfaSec: true, dugme: 'Dönüştür', calis: jsonDonustur,
      secenekler: [
        { ad: 'hedef', etiket: 'JSON dosyaları için hedef', tur: 'secim', secenekler: [['xlsx', 'Excel (.xlsx)'], ['csv', 'CSV']] },
        { ad: 'yapi', etiket: 'Tablolar için JSON yapısı', tur: 'secim', secenekler: [['nesne', 'Nesne listesi (başlıklar alan adı)'], ['dizi', 'Satır dizileri']] },
        { ad: 'girinti', etiket: 'Okunaklı (girintili) JSON', tur: 'onay', vars: true }]
    },
    'word-metin': {
      baslik: 'Word → metin / HTML', aciklama: 'Word (.docx) belgesini düz metne, web sayfasına (HTML) ya da Markdown’a çevirir.',
      kabul: '.docx,.doc', kabulMetin: 'DOCX', coklu: true, dugme: 'Dönüştür', calis: wordMetin,
      secenekler: [
        { ad: 'bicim', etiket: 'Biçim', tur: 'secim', secenekler: [['txt', 'Düz metin (.txt)'], ['html', 'Web sayfası (.html)'], ['md', 'Markdown (.md)']] },
        { ad: 'gorsel', etiket: 'Görselleri HTML’in içine göm', tur: 'onay', vars: true, goster: { bicim: 'html' } }]
    },
    'gorsel-kolaj': {
      baslik: 'Görsel birleştir / kolaj', aciklama: 'Birden fazla görseli yan yana, alt alta ya da ızgara halinde tek görselde birleştirir. Sırayı oklarla değiştirebilirsiniz.',
      kabul: GORSEL, kabulMetin: 'JPG, PNG, WEBP, HEIC, GIF, BMP', coklu: true, sirali: true, enAz: 2, dugme: 'Birleştir', calis: gorselKolaj,
      secenekler: [
        { ad: 'duzen', etiket: 'Düzen', tur: 'secim', secenekler: [['yatay', 'Yan yana'], ['dikey', 'Alt alta'], ['izgara', 'Izgara']] },
        { ad: 'bosluk', etiket: 'Aralık', tur: 'secim', secenekler: [['0', 'Yok'], ['10', 'İnce'], ['30', 'Orta'], ['60', 'Geniş']] },
        { ad: 'zemin', etiket: 'Zemin', tur: 'secim', secenekler: [['beyaz', 'Beyaz'], ['siyah', 'Siyah'], ['saydam', 'Saydam (PNG)']] },
        { ad: 'enBuyuk', etiket: 'En uzun kenar', tur: 'secim', secenekler: [['4000', '4000 px'], ['0', 'Sınırsız'], ['2000', '2000 px'], ['1200', '1200 px']] },
        { ad: 'bicim', etiket: 'Biçim', tur: 'secim', secenekler: [['jpg', 'JPG'], ['png', 'PNG']] }]
    },
    'gorsel-duzenle': {
      baslik: 'Kırp, döndür, yeniden boyutlandır', aciklama: 'Görselleri döndürür, aynalar, ortadan seçtiğiniz orana kırpar ve boyutlandırır. Birden fazla görsele aynı ayar uygulanır.',
      kabul: GORSEL, kabulMetin: 'JPG, PNG, WEBP, HEIC, GIF, BMP', coklu: true, dugme: 'Uygula', calis: gorselDuzenle,
      secenekler: [
        { ad: 'dondur', etiket: 'Döndür', tur: 'secim', secenekler: [['0', 'Döndürme'], ['90', '90° sağa'], ['270', '90° sola'], ['180', '180°']] },
        { ad: 'cevir', etiket: 'Aynala', tur: 'secim', secenekler: [['yok', 'Yok'], ['yatay', 'Yatay'], ['dikey', 'Dikey']] },
        { ad: 'kirp', etiket: 'Kırp (ortadan)', tur: 'secim', secenekler: [['yok', 'Kırpma'], ['1:1', 'Kare 1:1'], ['4:3', '4:3'], ['3:4', '3:4'], ['16:9', '16:9'], ['9:16', '9:16 (hikâye)'], ['3:2', '3:2'], ['2:3', '2:3']] },
        { ad: 'enBuyuk', etiket: 'En uzun kenar', tur: 'secim', secenekler: [['0', 'Orijinal'], ['3840', '3840 px'], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px'], ['1080', '1080 px'], ['800', '800 px'], ['500', '500 px']] },
        { ad: 'bicim', etiket: 'Biçim', tur: 'secim', secenekler: [['ayni', 'Aynı biçim'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WEBP']] },
        { ad: 'kalite', etiket: 'Kalite', tur: 'aralik', vars: 90, min: 40, max: 100, goster: { bicim: ['ayni', 'jpg', 'webp'] } }]
    },
    'exif-sil': {
      baslik: 'Konum ve cihaz bilgisini sil', aciklama: 'Fotoğraflardaki konum (GPS), telefon modeli, çekim tarihi gibi gizli bilgileri siler. JPG ve PNG’de görüntü yeniden sıkıştırılmaz, kalite değişmez.',
      kabul: '.jpg,.jpeg,.png,.webp,.heic,.heif', kabulMetin: 'JPG, PNG, WEBP, HEIC', coklu: true, dugme: 'Bilgileri sil', calis: exifSil,
      secenekler: []
    },
    'zip-olustur': {
      baslik: 'ZIP oluştur', aciklama: 'Seçtiğiniz dosyaları tek bir ZIP arşivinde toplar. Türkçe dosya adları korunur.',
      kabul: '*', kabulMetin: 'Her türlü dosya', coklu: true, dugme: 'ZIP oluştur', calis: zipOlustur,
      secenekler: [
        { ad: 'ad', etiket: 'Arşiv adı', tur: 'metin', vars: 'arsiv', yer: 'arsiv' },
        { ad: 'sikistirma', etiket: 'Sıkıştırma', tur: 'secim', secenekler: [['normal', 'Normal'], ['hizli', 'Hızlı'], ['yok', 'Sıkıştırmadan (yalnızca topla)']] }]
    },
    'zip-ac': {
      baslik: 'ZIP aç', aciklama: 'ZIP arşivinin içindeki dosyaları listeler; dilediğinizi tek tek indirebilirsiniz.',
      kabul: '.zip', kabulMetin: 'ZIP', coklu: true, dugme: 'Aç', calis: zipAc,
      secenekler: []
    },
    'ses': {
      baslik: 'Ses dönüştür (MP4 → MP3)', aciklama: 'Videodaki sesi MP3 olarak çıkarır; M4A, WAV, OGG, WEBM ve diğer ses dosyalarını MP3 ya da WAV’a çevirir. İsterseniz belirli bir bölümünü kesip alabilirsiniz.',
      kabul: '.mp4,.m4a,.mov,.mp3,.wav,.ogg,.oga,.opus,.webm,.weba,.aac,.flac,.3gp', kabulMetin: 'MP4, MOV, M4A, MP3, WAV, OGG, WEBM, AAC, FLAC', coklu: true, dugme: 'Dönüştür', calis: sesDonustur,
      secenekler: [
        { ad: 'bicim', etiket: 'Biçim', tur: 'secim', secenekler: [['mp3', 'MP3'], ['wav', 'WAV (sıkıştırmasız)']] },
        { ad: 'kbps', etiket: 'Kalite', tur: 'secim', secenekler: [['192', '192 kbps (önerilen)'], ['320', '320 kbps (en yüksek)'], ['128', '128 kbps'], ['96', '96 kbps (konuşma)']], goster: { bicim: 'mp3' } },
        { ad: 'kanal', etiket: 'Kanal', tur: 'secim', secenekler: [['ayni', 'Aynı (stereo ise stereo)'], ['mono', 'Mono']] },
        { ad: 'bas', etiket: 'Başlangıç (isteğe bağlı)', tur: 'metin', vars: '', yer: 'ör. 0:30' },
        { ad: 'bit', etiket: 'Bitiş (isteğe bağlı)', tur: 'metin', vars: '', yer: 'ör. 2:15' }]
    }

  };

  /* ================= Arayüz ================= */
  var nav = kok.querySelector('.d-kisayollar');
  // Telefonda 24 işlemlik menü araca ulaşmayı zorlaştırmasın: açılır-kapanır seçici
  var menuDugme = el('button', { type: 'button', class: 'd-menu-dugme', 'aria-expanded': 'false', 'aria-controls': 'd-kisayollar' });
  nav.id = 'd-kisayollar';
  nav.parentNode.insertBefore(menuDugme, nav);
  function menuAc(acik) { menuDugme.setAttribute('aria-expanded', acik ? 'true' : 'false'); nav.classList.toggle('is-acik', acik); }
  menuDugme.addEventListener('click', function () { menuAc(menuDugme.getAttribute('aria-expanded') !== 'true'); });
  var alan = kok.querySelector('.d-alan');
  var etkin = null, sayac = 0;

  function ac(id, odak) {
    if (!D[id]) id = 'excel-pdf';
    var spec = D[id];
    menuDugme.replaceChildren(el('span', { class: 'd-not', text: 'İşlem' }), el('b', { text: spec.baslik }), el('span', { class: 'd-menu-ok', 'aria-hidden': 'true', text: '▾' }));
    menuAc(false);
    nav.querySelectorAll('a').forEach(function (a) {
      if (a.getAttribute('data-d') === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (etkin && etkin.sonucUrl) etkin.sonucUrl.forEach(URL.revokeObjectURL);
    etkin = { id: id, spec: spec, dosyalar: [], sonucUrl: [], calisiyor: false };

    var girdi = el('input', { type: 'file', accept: spec.kabul === '*' ? null : spec.kabul, multiple: spec.coklu ? true : null, class: 'd-gizli', tabindex: '-1', 'aria-hidden': 'true' });
    var birak = el('div', { class: 'd-birak', role: 'button', tabindex: '0', 'aria-label': 'Dosya seç ya da buraya bırak' },
      el('strong', { text: spec.coklu ? 'Dosyaları buraya bırakın' : 'Dosyayı buraya bırakın' }),
      el('span', null, 'ya da ', el('u', { text: 'bilgisayarınızdan seçin' })),
      el('small', { text: spec.kabulMetin + (spec.coklu ? ' · birden fazla dosya seçebilirsiniz' : '') }));
    var liste = el('ul', { class: 'd-liste', 'aria-label': 'Seçilen dosyalar' });
    var duzen = el('div', { class: 'd-duzen', hidden: true });
    var secenek = el('div', { class: 'd-secenek' });
    var dugme = el('button', { class: 'a-baslat d-calis', type: 'button', disabled: true, text: spec.dugme });
    var temizle = el('button', { class: 'd-ikincil', type: 'button', hidden: true, text: 'Listeyi temizle' });
    var durum = el('p', { class: 'd-durum', role: 'status', 'aria-live': 'polite' });
    var cubuk = el('div', { class: 'd-cubuk', hidden: true }, el('i'));
    var sonuc = el('div', { class: 'd-sonuc', hidden: true, tabindex: '-1' });

    spec.secenekler.forEach(function (o) {
      var kimlik = 'd-' + id + '-' + o.ad, kontrol, kutu;
      if (o.tur === 'secim') {
        kontrol = el('select', { id: kimlik, name: o.ad }, o.secenekler.map(function (s) { return el('option', { value: s[0], text: s[1] }); }));
        kutu = el('label', { class: 'd-alan-sec', for: kimlik }, el('span', { text: o.etiket }), kontrol);
      } else if (o.tur === 'onay') {
        kontrol = el('input', { type: 'checkbox', id: kimlik, name: o.ad, checked: o.vars ? true : null });
        kutu = el('label', { class: 'd-alan-onay', for: kimlik }, kontrol, el('span', { text: o.etiket }));
      } else if (o.tur === 'aralik') {
        var deger = el('output', { text: String(o.vars) });
        kontrol = el('input', { type: 'range', id: kimlik, name: o.ad, min: o.min, max: o.max, value: o.vars, oninput: function () { deger.textContent = this.value; } });
        kutu = el('label', { class: 'd-alan-sec', for: kimlik }, el('span', null, o.etiket + ' ', deger), kontrol);
      } else {
        kontrol = el('input', { type: 'text', id: kimlik, name: o.ad, value: o.vars, placeholder: o.yer || '', autocomplete: 'off', spellcheck: 'false' });
        kutu = el('label', { class: 'd-alan-sec d-alan-metin', for: kimlik }, el('span', { text: o.etiket }), kontrol);
      }
      if (o.goster) kutu.setAttribute('data-goster', JSON.stringify(o.goster));
      secenek.appendChild(kutu);
    });
    function gorunurluk() {
      var s = secenekleriOku();
      secenek.querySelectorAll('[data-goster]').forEach(function (k) {
        var kural = JSON.parse(k.getAttribute('data-goster'));
        k.hidden = !Object.keys(kural).every(function (a) { var v = kural[a]; return Array.isArray(v) ? v.indexOf(s[a]) >= 0 : s[a] === v; });
      });
    }
    function secenekleriOku() {
      var s = {};
      spec.secenekler.forEach(function (o) {
        var k = secenek.querySelector('[name="' + o.ad + '"]');
        s[o.ad] = o.tur === 'onay' ? k.checked : k.value;
      });
      return s;
    }
    secenek.addEventListener('change', gorunurluk);
    gorunurluk();

    function dosyaEkle(listeF) {
      var kabul = spec.kabul.split(','), red = [];
      Array.prototype.forEach.call(listeF, function (f) {
        if (spec.kabul !== '*' && kabul.indexOf('.' + uzanti(f.name)) < 0) { red.push(f.name); return; }
        if (!spec.coklu) etkin.dosyalar = [];
        var d = { no: ++sayac, dosya: f };
        etkin.dosyalar.push(d);
        if (spec.sayfaSec && /^(xlsx|xlsm|xls|ods)$/.test(uzanti(f.name))) sayfaListesi(d);
        if (spec.duzen) duzenYukle(d);
      });
      durum.textContent = red.length ? red.join(', ') + ' bu dönüşümde desteklenmiyor (' + spec.kabulMetin + ' bekleniyor).' : '';
      sonuc.hidden = true;
      ciz_();
    }
    function sayfaListesi(d) {
      d.yukleniyor = true;
      d.dosya.arrayBuffer().then(function (b) { return excelIs({ tur: 'liste', veri: b }, 60000); }).then(function (s) {
        d.sayfalar = s.map(function (x) { return { ad: x.ad, gizli: x.gizli, bos: x.bos, secili: !x.gizli && !x.bos }; });
        if (!d.sayfalar.some(function (x) { return x.secili; }) && d.sayfalar[0]) d.sayfalar[0].secili = true;
      }).catch(function (e) { d.hata = e.message; }).then(function () { d.yukleniyor = false; if (etkin.dosyalar.indexOf(d) >= 0) ciz_(); });
    }
    async function duzenYukle(d) {
      duzen.hidden = false;
      duzen.replaceChildren(el('p', { class: 'd-not', text: 'Sayfalar yükleniyor…' }));
      try {
        var pdf = await pdfjsAc(await d.dosya.arrayBuffer(), d.dosya.name);
        if (etkin.dosyalar[0] !== d) return;
        var n = pdf.numPages;
        d.duzen = { sayfalar: Array.from({ length: n }, function (_, k) { return { no: k + 1, secili: true, dondur: 0 }; }), sira: Array.from({ length: n }, function (_, k) { return k; }) };
        if (spec.sirala) siralaCiz(d, pdf); else duzenCiz(d, pdf);
      } catch (e) { duzen.replaceChildren(el('p', { class: 'd-hata', text: e.message })); d.hata = e.message; ciz_(); }
    }
    function siralaCiz(d, pdf) {
      var dz = d.duzen, n = dz.sira.length, surukle = null;
      var izgara = el('div', { class: 'd-izgara d-izgara--sira' }), kucukler = [];
      for (var k = 0; k < n; k++) kucukler.push(el('canvas', { class: 'd-kucuk', width: 1, height: 1, 'aria-hidden': 'true' }));
      function tasi(i, j) { if (j < 0 || j >= n || i === j) return; var v = dz.sira.splice(i, 1)[0]; dz.sira.splice(j, 0, v); yenile(); }
      function yenile() {
        izgara.replaceChildren();
        dz.sira.forEach(function (kaynak, i) {
          var fig = el('figure', { class: 'is-secili', draggable: 'true', 'data-i': i },
            el('div', { class: 'd-kucuk-kap' }, kucukler[kaynak]),
            el('figcaption', null,
              el('button', { type: 'button', class: 'd-dondur', 'aria-label': (i + 1) + '. sırayı sola taşı', text: '←', disabled: i === 0 ? true : null, onclick: function () { tasi(i, i - 1); } }),
              el('span', { class: 'd-sira-no', text: (i + 1) + (kaynak !== i ? ' (s.' + (kaynak + 1) + ')' : '') }),
              el('button', { type: 'button', class: 'd-dondur', 'aria-label': (i + 1) + '. sırayı sağa taşı', text: '→', disabled: i === n - 1 ? true : null, onclick: function () { tasi(i, i + 1); } })));
          fig.addEventListener('dragstart', function (e) { surukle = i; fig.classList.add('is-surukleniyor'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch (x) { /* yok */ } });
          fig.addEventListener('dragend', function () { fig.classList.remove('is-surukleniyor'); surukle = null; });
          fig.addEventListener('dragover', function (e) { if (surukle !== null) { e.preventDefault(); e.stopPropagation(); fig.classList.add('is-hedef'); } });
          fig.addEventListener('dragleave', function () { fig.classList.remove('is-hedef'); });
          fig.addEventListener('drop', function (e) { if (surukle === null) return; e.preventDefault(); e.stopPropagation(); fig.classList.remove('is-hedef'); tasi(surukle, i); });
          izgara.appendChild(fig);
        });
        ozet.textContent = n + ' sayfa' + (dz.sira.some(function (v, k) { return v !== k; }) ? ' · sıra değişti' : '');
      }
      var ozet = el('span', { class: 'd-not' });
      var arac = el('div', { class: 'd-duzen-arac' },
        el('button', { type: 'button', class: 'd-ikincil', text: 'Sırayı tersine çevir', onclick: function () { dz.sira.reverse(); yenile(); } }),
        el('button', { type: 'button', class: 'd-ikincil', text: 'Baştaki sıraya dön', onclick: function () { dz.sira.sort(function (a, b) { return a - b; }); yenile(); } }),
        el('span', { class: 'd-not', text: 'Sayfaları sürükleyip bırakın ya da oklarla taşıyın.' }), ozet);
      duzen.replaceChildren(arac, izgara);
      yenile(); ciz_();
      (async function () {
        for (var i = 0; i < Math.min(n, 400); i++) {
          if (etkin.dosyalar[0] !== d) return;
          try {
            var sayfa = await pdf.getPage(i + 1), vp0 = sayfa.getViewport({ scale: 1 }), vp = sayfa.getViewport({ scale: 220 / Math.max(vp0.width, vp0.height) });
            var cv = kucukler[i]; cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
            var x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
            await sayfa.render({ canvasContext: x, viewport: vp }).promise; sayfa.cleanup();
          } catch (e) { /* küçük resim çizilemezse numara yeterli */ }
        }
      })();
    }
    function duzenCiz(d, pdf) {
      var dz = d.duzen, n = dz.sayfalar.length;
      var ozet = el('span', { class: 'd-not' });
      var aralik = el('input', { type: 'text', placeholder: 'ör. 1-3, 5, 8-', 'aria-label': 'Seçilecek sayfa aralığı', spellcheck: 'false' });
      function guncelle() {
        var s = dz.sayfalar.filter(function (p) { return p.secili; }).length;
        ozet.textContent = n + ' sayfadan ' + s + ' seçili';
        izgara.querySelectorAll('figure').forEach(function (f, i) {
          var p = dz.sayfalar[i];
          f.classList.toggle('is-secili', p.secili);
          f.querySelector('input').checked = p.secili;
          f.querySelector('.d-kucuk').style.transform = 'rotate(' + p.dondur + 'deg)';
        });
      }
      function hepsi(f) { dz.sayfalar.forEach(function (p, i) { p.secili = f(p, i); }); guncelle(); }
      var arac = el('div', { class: 'd-duzen-arac' },
        el('button', { type: 'button', class: 'd-ikincil', text: 'Tümünü seç', onclick: function () { hepsi(function () { return true; }); } }),
        el('button', { type: 'button', class: 'd-ikincil', text: 'Seçimi kaldır', onclick: function () { hepsi(function () { return false; }); } }),
        el('button', { type: 'button', class: 'd-ikincil', text: 'Seçimi tersine çevir', onclick: function () { hepsi(function (p) { return !p.secili; }); } }),
        el('button', { type: 'button', class: 'd-ikincil', text: 'Seçilileri 90° döndür', onclick: function () { dz.sayfalar.forEach(function (p) { if (p.secili) p.dondur = (p.dondur + 90) % 360; }); guncelle(); } }),
        el('span', { class: 'd-aralik' }, aralik, el('button', {
          type: 'button', class: 'd-ikincil', text: 'Aralığı seç', onclick: function () {
            try { var sec = {}; aralikCoz(aralik.value, n).forEach(function (g) { g.forEach(function (x) { sec[x] = true; }); }); hepsi(function (p) { return !!sec[p.no]; }); durum.textContent = ''; }
            catch (e) { durum.textContent = e.message; }
          }
        })), ozet);
      var izgara = el('div', { class: 'd-izgara' });
      dz.sayfalar.forEach(function (p, i) {
        var cv = el('canvas', { class: 'd-kucuk', width: 1, height: 1, 'aria-hidden': 'true' });
        var onay = el('input', { type: 'checkbox', checked: true, 'aria-label': 'Sayfa ' + p.no });
        onay.addEventListener('change', function () { p.secili = onay.checked; guncelle(); });
        var fig = el('figure', { class: 'is-secili' },
          el('div', { class: 'd-kucuk-kap', onclick: function () { p.secili = !p.secili; guncelle(); } }, cv),
          el('figcaption', null, el('label', null, onay, ' ' + p.no),
            el('button', { type: 'button', class: 'd-dondur', title: 'Sayfayı 90° döndür', 'aria-label': 'Sayfa ' + p.no + ' döndür', text: '↻', onclick: function () { p.dondur = (p.dondur + 90) % 360; guncelle(); } })));
        izgara.appendChild(fig);
      });
      duzen.replaceChildren(arac, izgara);
      guncelle(); ciz_();
      // Küçük resimleri sırayla çiz (ilk 400 sayfa)
      (async function () {
        var figs = izgara.querySelectorAll('canvas');
        for (var i = 0; i < Math.min(n, 400); i++) {
          if (etkin.dosyalar[0] !== d) return;
          try {
            var sayfa = await pdf.getPage(i + 1), vp0 = sayfa.getViewport({ scale: 1 }), vp = sayfa.getViewport({ scale: 220 / Math.max(vp0.width, vp0.height) });
            var cv = figs[i]; cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
            var x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
            await sayfa.render({ canvasContext: x, viewport: vp }).promise; sayfa.cleanup();
          } catch (e) { /* küçük resim çizilemezse numara yeterli */ }
        }
      })();
    }

    function ciz_() {
      liste.replaceChildren();
      etkin.dosyalar.forEach(function (d, i) {
        var satir = el('li', null,
          el('span', { class: 'd-ad', text: d.dosya.name, title: d.dosya.name }),
          el('span', { class: 'd-boyut', text: boyut(d.dosya.size) }));
        if (spec.sirali && etkin.dosyalar.length > 1) {
          satir.appendChild(el('span', { class: 'd-sira' },
            el('button', { type: 'button', 'aria-label': d.dosya.name + ' yukarı taşı', disabled: i === 0 ? true : null, text: '↑', onclick: function () { var a = etkin.dosyalar; a.splice(i - 1, 0, a.splice(i, 1)[0]); ciz_(); } }),
            el('button', { type: 'button', 'aria-label': d.dosya.name + ' aşağı taşı', disabled: i === etkin.dosyalar.length - 1 ? true : null, text: '↓', onclick: function () { var a = etkin.dosyalar; a.splice(i + 1, 0, a.splice(i, 1)[0]); ciz_(); } })));
        }
        satir.appendChild(el('button', { type: 'button', class: 'd-sil', 'aria-label': d.dosya.name + ' listeden çıkar', text: '✕', onclick: function () { etkin.dosyalar.splice(i, 1); if (spec.duzen) { duzen.hidden = true; duzen.replaceChildren(); } ciz_(); } }));
        if (d.yukleniyor) satir.appendChild(el('span', { class: 'd-alt d-not', text: 'Çalışma sayfaları okunuyor…' }));
        else if (d.hata) satir.appendChild(el('span', { class: 'd-alt d-hata', text: d.hata }));
        else if (d.sayfalar && d.sayfalar.length > 1) {
          satir.appendChild(el('span', { class: 'd-alt d-sayfalar' }, el('span', { class: 'd-not', text: 'Sayfalar:' }), d.sayfalar.map(function (sp) {
            var c = el('input', { type: 'checkbox', checked: sp.secili ? true : null });
            c.addEventListener('change', function () { sp.secili = c.checked; hazirMi(); });
            return el('label', { class: 'd-cip', title: sp.gizli ? 'Gizli sayfa' : sp.bos ? 'Boş sayfa' : null }, c, ' ' + sp.ad + (sp.gizli ? ' (gizli)' : sp.bos ? ' (boş)' : ''));
          })));
        }
        liste.appendChild(satir);
      });
      temizle.hidden = etkin.dosyalar.length < 2;
      hazirMi();
    }
    function hazirMi() {
      var n = etkin.dosyalar.length, enAz = spec.enAz || 1;
      var bekliyor = etkin.dosyalar.some(function (d) { return d.yukleniyor; }) || (spec.duzen && n && !etkin.dosyalar[0].duzen);
      dugme.disabled = etkin.calisiyor || n < enAz || bekliyor || etkin.dosyalar.some(function (d) { return d.hata; });
      if (n && n < enAz && !etkin.calisiyor) durum.textContent = 'Birleştirmek için en az ' + enAz + ' dosya ekleyin.';
    }

    async function calistir() {
      if (dugme.disabled) return;
      etkin.calisiyor = true; hazirMi();
      var uyarilar = [], ben = etkin;
      sonuc.hidden = true; cubuk.hidden = false; durum.className = 'd-durum';
      var ilerle = function (m, o) { if (ben !== etkin) return; durum.textContent = m; cubuk.firstChild.style.width = Math.round(Math.max(0.03, Math.min(1, o || 0)) * 100) + '%'; };
      try {
        ilerle('Hazırlanıyor…', 0.02);
        var cikti = await spec.calis(etkin.dosyalar, secenekleriOku(), ilerle, function (u) { uyarilar.push(u); });
        if (ben !== etkin) return;
        sonucGoster(cikti, uyarilar);
        durum.textContent = '';
      } catch (e) {
        if (ben !== etkin) return;
        console.error(e);
        durum.className = 'd-durum d-hata';
        durum.textContent = e && e.kullanici ? e.message : 'Dönüştürme tamamlanamadı: ' + (e && e.message ? e.message : 'beklenmeyen hata') + '. Dosya bozuk olabilir ya da cihazın belleği yetmemiş olabilir.';
      } finally {
        if (ben === etkin) { etkin.calisiyor = false; cubuk.hidden = true; hazirMi(); }
      }
    }
    function sonucGoster(cikti, uyarilar) {
      etkin.sonucUrl.forEach(URL.revokeObjectURL); etkin.sonucUrl = [];
      var adlar = tekilAdlar(cikti);
      var ul = el('ul', null, cikti.map(function (c, i) {
        var u = URL.createObjectURL(c.blob); etkin.sonucUrl.push(u);
        return el('li', null,
          el('span', { class: 'd-ad', text: adlar[i], title: adlar[i] }),
          el('span', { class: 'd-boyut', text: c.not || boyut(c.blob.size) }),
          el('a', { class: 'd-indir', href: u, download: adlar[i], text: 'İndir' }));
      }));
      var kisim = [el('p', { class: 'd-sonuc-bas', text: cikti.length ? (cikti.length === 1 ? 'Dosyanız hazır.' : cikti.length + ' dosya hazır.') : 'Oluşturulacak dosya çıkmadı.' }), ul];
      if (cikti.length > 1) {
        var zd = el('button', {
          type: 'button', class: 'a-baslat d-zip', text: 'Tümünü ZIP olarak indir', onclick: async function () {
            zd.disabled = true; zd.textContent = 'ZIP hazırlanıyor…';
            try {
              var z = await zipYap(cikti), u = URL.createObjectURL(z); etkin.sonucUrl.push(u);
              var a = el('a', { href: u, download: (etkin.dosyalar.length === 1 ? tabanAd(etkin.dosyalar[0].dosya.name) : 'donusturulen-dosyalar') + '.zip' });
              document.body.appendChild(a); a.click(); a.remove();
              zd.textContent = 'ZIP indirildi (' + boyut(z.size) + ')';
            } catch (e) { zd.textContent = 'ZIP oluşturulamadı'; }
            zd.disabled = false;
          }
        });
        kisim.push(zd);
      }
      if (uyarilar.length) kisim.push(el('ul', { class: 'd-uyari' }, uyarilar.map(function (u) { return el('li', { text: u }); })));
      sonuc.replaceChildren.apply(sonuc, kisim);
      sonuc.hidden = false;
      sonuc.focus({ preventScroll: true });
      sonuc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    birak.addEventListener('click', function () { girdi.click(); });
    birak.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girdi.click(); } });
    girdi.addEventListener('change', function () { dosyaEkle(girdi.files); girdi.value = ''; });
    dugme.addEventListener('click', calistir);
    temizle.addEventListener('click', function () { etkin.dosyalar = []; duzen.hidden = true; duzen.replaceChildren(); sonuc.hidden = true; durum.textContent = ''; ciz_(); });
    etkin.dosyaEkle = dosyaEkle;
    etkin.birak = birak;

    alan.replaceChildren(
      el('div', { class: 'd-bas' }, el('h2', { class: 'd-baslik', text: spec.baslik }), el('p', { text: spec.aciklama })),
      birak, girdi, liste, duzen,
      el('div', { class: 'd-ayar' }, secenek),
      el('div', { class: 'd-eylem' }, dugme, temizle),
      cubuk, durum, sonuc);
    if (odak) birak.focus({ preventScroll: true });
  }

  nav.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-d]');
    if (!a) return;
    e.preventDefault();
    history.replaceState(null, '', '#' + a.getAttribute('data-d'));
    ac(a.getAttribute('data-d'), true);
    if (window.innerWidth < 700) alan.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  window.addEventListener('hashchange', function () { var h = location.hash.slice(1); if (D[h] && (!etkin || etkin.id !== h)) ac(h); });

  // Dosyayı kutunun herhangi bir yerine sürükleyip bırakma
  var derinlik = 0;
  kok.addEventListener('dragenter', function (e) { if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return; e.preventDefault(); derinlik++; etkin && etkin.birak.classList.add('is-uzerinde'); });
  kok.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  kok.addEventListener('dragleave', function () { if (--derinlik <= 0) { derinlik = 0; etkin && etkin.birak.classList.remove('is-uzerinde'); } });
  kok.addEventListener('drop', function (e) {
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault(); derinlik = 0;
    etkin.birak.classList.remove('is-uzerinde');
    etkin.dosyaEkle(e.dataTransfer.files);
  });
  // Pencerenin başka yerine bırakılan dosya tarayıcıda açılmasın
  window.addEventListener('dragover', function (e) { if (!kok.contains(e.target)) e.preventDefault(); });
  window.addEventListener('drop', function (e) { if (!kok.contains(e.target)) e.preventDefault(); });

  kok.classList.add('is-hazir');
  ac(location.hash.slice(1) || kok.getAttribute('data-varsayilan') || '');

  // Test ve hata ayıklama için iç işlevler
  window.__donusturucu = { csvCoz: csvCoz, ayracBul: ayracBul, sayiTani: sayiTani, tarihTani: tarihTani, ondalikBul: ondalikBul, aralikCoz: aralikCoz, cp1254: cp1254, jpegYon: jpegYon };
})();
