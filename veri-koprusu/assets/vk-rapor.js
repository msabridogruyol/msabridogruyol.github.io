/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — PDF raporları
   vk.js bir rapor modeli hazırlar; bu dosya modeli A4 PDF'e çevirir ve indirir.
   Kütüphaneler (jsPDF, AutoTable, yazı tipi) yalnızca ilk rapor istendiğinde yüklenir.

   Model:
   { tur, ad, alt, yatay, renk, donem, kapakHarita: {src,w,h}, amblem (PNG data URL), ozet: [[etiket, değer, not]], notlar: [metin], dosya,
     gorseller: [{ baslik, aciklama, src (PNG data URL), w, h }],
     tablolar: [{ baslik, aciklama, kolonlar: [{ b, hiza: 'sol'|'orta', gen, spark }],
                  satirlar: [ { grup: 'Başlık', renk, duzey: 1|2 } | { h: [hücre…], iyi: [sütun…], spark: [değerler] } ] }] }
   Hücre metninde "\n" ikinci satırı (gri, küçük) ayırır. */
(function () {
  'use strict';
  var KOK = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*$/, '') : 'assets/'; })();
  var SAHIP = 'Mustafa Sabri Doğruyol', UNVAN = 'Veri Analisti ve Ekonometrist', SITE = 'msabridogruyol.com';
  var BORDO = [125, 29, 51], MUREKKEP = [24, 27, 38], GRI = [96, 102, 117], CIZGI = [222, 225, 232], ZEMIN = [245, 246, 249], YESIL = [19, 121, 91];

  var yuk = null;
  function script(src) {
    return new Promise(function (ok, hata) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { hata(new Error('Yüklenemedi: ' + src)); }; document.head.appendChild(s); });
  }
  function hazirla() {
    if (!yuk) yuk = script(KOK + 'vendor/jspdf.umd.min.js').then(function () { return script(KOK + 'vendor/jspdf.plugin.autotable.min.js'); }).then(function () { return script(KOK + 'vendor/vk-rapor-font.js'); })
      .catch(function (e) { yuk = null; throw e; });
    return yuk;
  }
  function rgb(hex) { if (Array.isArray(hex)) return hex; hex = String(hex || '').replace('#', ''); if (hex.length !== 6) return GRI; return [0, 2, 4].map(function (i) { return parseInt(hex.substr(i, 2), 16); }); }
  function acik(c, k) { c = rgb(c); return c.map(function (x) { return Math.round(x + (255 - x) * k); }); }
  function tarih() { var d = new Date(), p = function (n) { return n < 10 ? '0' + n : n; }; return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear(); }

  function olustur(M) {
    var J = window.jspdf.jsPDF, doc = new J({ orientation: M.yatay ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true });
    var F = window.VK_RAPOR_FONT;
    doc.addFileToVFS('PJS-R.ttf', F.r); doc.addFont('PJS-R.ttf', 'PJS', 'normal');
    doc.addFileToVFS('PJS-B.ttf', F.b); doc.addFont('PJS-B.ttf', 'PJS', 'bold');
    doc.setFont('PJS', 'normal');
    doc.setProperties({ title: M.tur + ': ' + M.ad + ' | Veri Köprüsü', author: SAHIP, subject: M.alt || '', creator: 'Veri Köprüsü, ' + SITE, keywords: 'Veri Köprüsü, il, ilçe, istatistik, TÜİK' });
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), K = 14;
    var autoTable = window.autoTable || function (d, o) { return d.autoTable(o); };

    function ust() {
      doc.setFillColor.apply(doc, BORDO); doc.rect(0, 0, W, 13, 'F');
      // köprü işareti
      doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.6);
      doc.line(K, 9.2, K + 8, 9.2); doc.lines([[2, -4.5], [4, 0], [2, 4.5]], K, 9.2, [1, 1], 'S'); doc.line(K + 4, 4.7, K + 4, 9.2);
      doc.setTextColor(255, 255, 255); doc.setFont('PJS', 'bold'); doc.setFontSize(10.5); doc.text('Veri Köprüsü', K + 10.5, 8.4);
      doc.setFont('PJS', 'normal'); doc.setFontSize(8); doc.text('Türkiye\'nin 81 ili için açık veri paneli', K + 34, 8.4);
      doc.setFont('PJS', 'bold'); doc.text(SITE, W - K, 8.4, { align: 'right' });
    }
    function alt(no, top) {
      doc.setDrawColor.apply(doc, CIZGI); doc.setLineWidth(0.2); doc.line(K, H - 12, W - K, H - 12);
      doc.setFontSize(7.5); doc.setTextColor.apply(doc, GRI); doc.setFont('PJS', 'bold');
      doc.text('Hazırlayan: ' + SAHIP, K, H - 7.5);
      doc.setFont('PJS', 'normal'); doc.text(UNVAN + ' · ' + SITE + '/veri-koprusu · Rapor tarihi ' + tarih(), K + doc.getTextWidth('Hazırlayan: ' + SAHIP) + 6, H - 7.5);
      doc.text('Sayfa ' + no + (top ? ' / ' + top : ''), W - K, H - 7.5, { align: 'right' });
    }

    var KN = [20, 26, 51], RENK = rgb(M.renk || BORDO), IC = [];   // IC: içindekiler kayıtları {b, s, d}
    function sayfaNo() { return doc.internal.getCurrentPageInfo().pageNumber; }
    function icEkle(b, d) { if (b && !IC.some(function (x) { return x.b === b && x.d === d; })) IC.push({ b: b, s: sayfaNo(), d: d || 1 }); }
    function zemin() { doc.setFillColor.apply(doc, KN); doc.rect(0, 0, W, H, 'F'); doc.setFillColor.apply(doc, RENK); doc.rect(0, 0, 5, H, 'F'); }
    function marka(x, y, boy) {
      if (M.amblem) { try { doc.addImage(M.amblem, 'PNG', x, y, boy, boy); } catch (e) { /* amblem çizilemezse yalnız yazı */ } }
    }

    // Ön kapak
    zemin();
    marka(K + 4, 16, 14);
    doc.setTextColor(255, 255, 255); doc.setFont('PJS', 'bold'); doc.setFontSize(13); doc.text('Veri Köprüsü', K + 21, 22.4);
    doc.setFont('PJS', 'normal'); doc.setFontSize(8.5); doc.setTextColor(196, 202, 222); doc.text('Türkiye\'nin 81 ili için açık veri', K + 21, 27.4);
    doc.setFont('PJS', 'bold'); doc.setFontSize(8.5); doc.setTextColor(255, 255, 255); doc.text(M.tur.toLocaleUpperCase('tr'), W - K, 22.4, { align: 'right' });
    var ky = 40, alt0 = H - (M.yatay ? 82 : 112);   // başlık bloğu sayfanın alt kısmına oturur, harita aradaki boşluğun ortasına
    if (M.kapakHarita) {
      var hw = W - 2 * K - 8, hh = hw * M.kapakHarita.h / M.kapakHarita.w, sinir = alt0 - 14 - 36; if (hh > sinir) { hh = sinir; hw = hh * M.kapakHarita.w / M.kapakHarita.h; }
      ky = Math.max(alt0, 36 + hh + 14);
      try { doc.addImage(M.kapakHarita.src, 'PNG', (W - hw) / 2 + 2, 36 + (ky - 14 - 36 - hh) / 2, hw, hh); } catch (e) { /* harita çizilemezse boş */ }
    } else ky = alt0;
    doc.setFont('PJS', 'bold'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, acik(RENK, 0.45)); doc.text(M.tur.toLocaleUpperCase('tr'), K + 4, ky); ky += 12;
    doc.setTextColor(255, 255, 255); doc.setFontSize(M.ad.length > 28 ? 26 : 34);
    var kb = doc.splitTextToSize(M.ad, W - 2 * K - 8); doc.text(kb, K + 4, ky); ky += kb.length * (M.ad.length > 28 ? 10.5 : 13) - 2;
    if (M.alt) { doc.setFont('PJS', 'normal'); doc.setFontSize(10.5); doc.setTextColor(196, 202, 222); var ka = doc.splitTextToSize(M.alt, W - 2 * K - 8); doc.text(ka, K + 4, ky + 4); ky += ka.length * 5 + 4; }
    var bilgi = [['Hazırlanma tarihi', tarih()], ['Hazırlayan', SAHIP]];
    if (M.donem) bilgi.unshift(['Dönem', M.donem]);
    var bw = (W - 2 * K - 8) / bilgi.length;
    doc.setDrawColor(70, 80, 120); doc.setLineWidth(0.3); doc.line(K + 4, H - 44, W - K, H - 44);
    bilgi.forEach(function (b, i) {
      doc.setFont('PJS', 'normal'); doc.setFontSize(7.5); doc.setTextColor(160, 168, 196); doc.text(b[0], K + 4 + i * bw, H - 37);
      doc.setFont('PJS', 'bold'); doc.setFontSize(10); doc.setTextColor(255, 255, 255); doc.text(doc.splitTextToSize(String(b[1]), bw - 4)[0], K + 4 + i * bw, H - 31.5);
    });
    doc.setFont('PJS', 'normal'); doc.setFontSize(8); doc.setTextColor(160, 168, 196); doc.text(SITE + '/veri-koprusu', K + 4, H - 14);

    // İlk içerik sayfası
    doc.addPage();
    ust();
    icEkle('Özet', 1);
    var y = 24;
    doc.setTextColor.apply(doc, BORDO); doc.setFont('PJS', 'bold'); doc.setFontSize(9); doc.text(M.tur.toLocaleUpperCase('tr'), K, y);
    y += 9; doc.setTextColor.apply(doc, MUREKKEP); doc.setFontSize(22);
    var adSat = doc.splitTextToSize(M.ad, W - 2 * K); doc.text(adSat, K, y); y += adSat.length * 8.5;
    if (M.alt) { doc.setFont('PJS', 'normal'); doc.setFontSize(10); doc.setTextColor.apply(doc, GRI); var a = doc.splitTextToSize(M.alt, W - 2 * K); doc.text(a, K, y); y += a.length * 4.8 + 2; }
    if (M.ozet && M.ozet.length) {
      var n = Math.min(M.ozet.length, M.yatay ? 6 : 4), gw = (W - 2 * K - (n - 1) * 3) / n, sat = Math.ceil(M.ozet.length / n);
      M.ozet.forEach(function (o, i) {
        var x = K + (i % n) * (gw + 3), yy = y + Math.floor(i / n) * 21;
        doc.setFillColor.apply(doc, ZEMIN); doc.setDrawColor.apply(doc, CIZGI); doc.roundedRect(x, yy, gw, 18, 2, 2, 'FD');
        doc.setFont('PJS', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, GRI); doc.text(doc.splitTextToSize(String(o[0]), gw - 6)[0], x + 3, yy + 5.2);
        doc.setFont('PJS', 'bold'); doc.setFontSize(12.5); doc.setTextColor.apply(doc, MUREKKEP); doc.text(doc.splitTextToSize(String(o[1]), gw - 6)[0], x + 3, yy + 11.6);
        if (o[2]) { doc.setFont('PJS', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, GRI); doc.text(doc.splitTextToSize(String(o[2]), gw - 6)[0], x + 3, yy + 15.6); }
      });
      y += sat * 21 + 2;
    }
    (M.notlar || []).forEach(function (t) {
      doc.setFont('PJS', 'normal'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, GRI);
      var s = doc.splitTextToSize(t, W - 2 * K); doc.text(s, K, y + 3); y += s.length * 4 + 2;
    });

    // Görseller (ör. haritada karşılaştırma): sayfa genişliğinde, oran korunarak
    (M.gorseller || []).forEach(function (G) {
      var gw = W - 2 * K, gh = gw * G.h / G.w, ust0 = 6 + (G.aciklama ? 8 : 0);
      if (gh > H - 60) { gh = H - 60; gw = gh * G.w / G.h; }
      if (y + ust0 + gh > H - 18) { doc.addPage(); ust(); y = 22; }
      y += 4; icEkle(G.baslik, 1);
      doc.setFont('PJS', 'bold'); doc.setFontSize(12); doc.setTextColor.apply(doc, MUREKKEP); doc.text(G.baslik, K, y + 3); y += 6;
      if (G.aciklama) { doc.setFont('PJS', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, GRI); var ga = doc.splitTextToSize(G.aciklama, W - 2 * K); doc.text(ga, K, y + 2.5); y += ga.length * 3.8 + 1; }
      try { doc.addImage(G.src, 'PNG', K, y + 1, gw, gh); } catch (e) { /* görsel çizilemezse atlanır */ }
      y += gh + 3;
    });
    (M.tablolar || []).forEach(function (T, ti) {
      y += 4;
      if (y > H - 50) { doc.addPage(); ust(); y = 22; }
      icEkle(T.baslik, 1);
      doc.setFont('PJS', 'bold'); doc.setFontSize(12); doc.setTextColor.apply(doc, MUREKKEP); doc.text(T.baslik, K, y + 3); y += 6;
      if (T.aciklama) { doc.setFont('PJS', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, GRI); var s = doc.splitTextToSize(T.aciklama, W - 2 * K); doc.text(s, K, y + 2.5); y += s.length * 3.8 + 1; }
      var ncol = T.kolonlar.length, body = [], meta = [];
      T.satirlar.forEach(function (r) {
        if (r.grup != null) {
          body.push([{ content: r.grup, colSpan: ncol, styles: r.duzey === 2
            ? { fontStyle: 'bold', fontSize: 7.8, textColor: GRI, fillColor: [255, 255, 255], cellPadding: { top: 2.4, bottom: 1.2, left: 4, right: 2 } }
            : { fontStyle: 'bold', fontSize: 9.2, textColor: MUREKKEP, fillColor: acik(r.renk || BORDO, 0.86), cellPadding: { top: 2.4, bottom: 2.2, left: 3, right: 2 } } }]);
          meta.push({ grup: true, renk: r.renk, duzey: r.duzey });
        } else { body.push(r.h.map(function (c) { return c == null ? '—' : String(c); })); meta.push(r); }
      });
      var colStyles = {};
      T.kolonlar.forEach(function (c, i) { colStyles[i] = { halign: c.hiza === 'sol' ? 'left' : 'center', cellWidth: c.gen || 'auto' }; if (i === 0) colStyles[i].fontStyle = 'normal'; });
      autoTable(doc, {
        startY: y + 1, margin: { top: 20, left: K, right: K, bottom: 16 },
        head: [T.kolonlar.map(function (c) { return { content: c.b, styles: { halign: c.hiza === 'sol' ? 'left' : 'center' } }; })],
        body: body, theme: 'plain', columnStyles: colStyles,
        styles: { font: 'PJS', fontSize: 8.2, textColor: MUREKKEP, cellPadding: { top: 1.9, bottom: 1.9, left: 2, right: 2 }, lineColor: CIZGI, lineWidth: { bottom: 0.15 }, valign: 'middle', overflow: 'linebreak' },
        headStyles: { font: 'PJS', fontStyle: 'bold', fontSize: 7.8, textColor: GRI, fillColor: [255, 255, 255], lineWidth: { bottom: 0.5 }, lineColor: BORDO },
        alternateRowStyles: {},
        didParseCell: function (d) {
          if (d.section !== 'body') return;
          var m = meta[d.row.index]; if (!m || m.grup) return;
          var txt = d.cell.raw == null ? '' : String(d.cell.raw);
          if (txt.indexOf('\n') >= 0) { d.cell.styles.minCellHeight = 9.5; }
          if (d.column.index > 0) d.cell.styles.fontStyle = 'bold';
          if (m.iyi && m.iyi.indexOf(d.column.index) >= 0) d.cell.styles.textColor = YESIL;
          if (T.kolonlar[d.column.index].spark) d.cell.text = [''];
          // ikinci satır gri ve küçük çizilecek: AutoTable tek stil uyguladığı için metni elle yazıyoruz
          // İki satırlı hücre: yükseklik AutoTable'a hesaplatılır, metin didDrawCell'de iki stille yazılır
          if (txt.indexOf('\n') >= 0) { var pp = txt.split('\n'); d.cell._iki = [pp[0], pp.slice(1).join(' ')]; d.cell.text = [pp[0], pp.slice(1).join(' ')]; }
        },
        willDrawCell: function (d) { if (d.section === 'body' && d.cell._iki) d.cell.text = []; },
        didDrawCell: function (d) {
          if (d.section !== 'body') return;
          var m = meta[d.row.index]; if (m && m.grup && m.duzey !== 2 && d.column.index === 0) { icEkle(String(d.cell.raw && d.cell.raw.content || ''), 2); return; }
          if (!m || m.grup) return;
          var c = d.cell, kol = T.kolonlar[d.column.index], cx = kol.hiza === 'sol' ? c.x + c.padding('left') : c.x + c.width / 2, al = kol.hiza === 'sol' ? 'left' : 'center';
          if (c._iki) {
            doc.setFont('PJS', d.column.index > 0 ? 'bold' : 'normal'); doc.setFontSize(8.2); doc.setTextColor.apply(doc, m.iyi && m.iyi.indexOf(d.column.index) >= 0 ? YESIL : MUREKKEP);
            var bir = doc.splitTextToSize(c._iki[0], c.width - 4), satH = 3.3, top = bir.length * satH + 2.9, y0 = c.y + (c.height - top) / 2 + 2.6;
            bir.forEach(function (t, i) { doc.text(t, cx, y0 + i * satH, { align: al }); });
            doc.setFont('PJS', 'normal'); doc.setFontSize(6.6); doc.setTextColor.apply(doc, GRI);
            doc.text(doc.splitTextToSize(c._iki[1], c.width - 4)[0] || '', cx, y0 + bir.length * satH + 0.2, { align: al });
          }
          if (kol.spark && m.spark) {
            var v = m.spark, pts = []; v.forEach(function (x, i) { if (x != null && isFinite(x)) pts.push([i, x]); });
            if (pts.length < 2) return;
            var mn = Math.min.apply(null, pts.map(function (p) { return p[1]; })), mx = Math.max.apply(null, pts.map(function (p) { return p[1]; })); if (mx === mn) { mx += 1; mn -= 1; }
            var x0 = c.x + 2, w = c.width - 4, y0 = c.y + 1.6, h = c.height - 3.2, n = v.length - 1 || 1;
            doc.setDrawColor.apply(doc, rgb(m.renk || BORDO)); doc.setLineWidth(0.35);
            for (var i = 1; i < pts.length; i++) doc.line(x0 + pts[i - 1][0] / n * w, y0 + h - (pts[i - 1][1] - mn) / (mx - mn) * h, x0 + pts[i][0] / n * w, y0 + h - (pts[i][1] - mn) / (mx - mn) * h);
            var l = pts[pts.length - 1]; doc.setFillColor.apply(doc, rgb(m.renk || BORDO)); doc.circle(x0 + l[0] / n * w, y0 + h - (l[1] - mn) / (mx - mn) * h, 0.6, 'F');
          }
        },
        didDrawPage: function () { ust(); }
      });
      y = doc.lastAutoTable.finalY + 2;
    });

    // Kaynak notu ve sayfa altlıkları
    if (y > H - 34) { doc.addPage(); ust(); y = 22; }
    doc.setFont('PJS', 'normal'); doc.setFontSize(7.6); doc.setTextColor.apply(doc, GRI);
    var kay = doc.splitTextToSize('Kaynak: ' + (M.kaynak || 'TÜİK ve ilgili kamu kurumları') + '. Değerler Veri Köprüsü\'nde yayımlanan son verilerdir; her göstergenin yılı yanında belirtilmiştir. Çevrim içi sürüm: ' + (M.url || SITE + '/veri-koprusu'), W - 2 * K);
    doc.text(kay, K, y + 6);
    // Arka kapak
    doc.addPage(); zemin();
    var ay = H * 0.3;
    marka(W / 2 - 13, ay - 34, 26);
    doc.setTextColor(255, 255, 255); doc.setFont('PJS', 'bold'); doc.setFontSize(22); doc.text('Veri Köprüsü', W / 2, ay, { align: 'center' });
    doc.setFont('PJS', 'normal'); doc.setFontSize(10); doc.setTextColor(196, 202, 222);
    var sl = doc.splitTextToSize('Türkiye\'nin 81 ili, 973 ilçesi ve 7 bölgesi için açık kamu verilerini tek panelde buluşturan bağımsız veri platformu.', W - 70); doc.text(sl, W / 2, ay + 9, { align: 'center' }); ay += 9 + sl.length * 5 + 14;
    doc.setFont('PJS', 'bold'); doc.setFontSize(11); doc.setTextColor(255, 255, 255); doc.text('Bu rapor hakkında', K + 14, ay); ay += 7;
    doc.setFont('PJS', 'normal'); doc.setFontSize(9); doc.setTextColor(206, 211, 228);
    [M.tur + ': ' + M.ad + (M.alt ? ' (' + M.alt + ')' : '') + '. Bu rapor, Veri Köprüsü\'nde yayımlanan son verilerle ' + tarih() + ' tarihinde otomatik olarak hazırlanmıştır.',
     'Veriler ' + (M.kaynak || 'TÜİK ve ilgili kamu kurumlarının') + ' yayımladığı istatistiklerden derlenmiştir; her göstergenin yılı tabloda belirtilmiştir. Değerler resmî kaynakların yerine geçmez; güncel değer için ilgili kurumun yayınına başvurulmalıdır.',
     'Çevrim içi sürüm: ' + (M.url || SITE + '/veri-koprusu')].forEach(function (t) { var a = doc.splitTextToSize(t, W - 2 * K - 28); doc.text(a, K + 14, ay); ay += a.length * 4.6 + 4; });
    doc.setFontSize(8); doc.setTextColor(160, 168, 196);
    doc.text('© ' + new Date().getFullYear() + ' ' + SAHIP + ' · Tüm hakları saklıdır · ' + SITE, W / 2, H - 14, { align: 'center' });

    // İçindekiler (ön kapaktan sonra): kayıtlar sayfası bir kaydırılır
    doc.insertPage(2); ust();
    var iy = 30, satH = 6.4, sigar = Math.floor((H - 30 - 22) / satH);
    if (IC.length > sigar) { IC = IC.filter(function (x) { return x.d === 1; }).concat(IC.filter(function (x) { return x.d === 2; })).slice(0, sigar).sort(function (a, b) { return a.s - b.s; }); }
    doc.setFont('PJS', 'bold'); doc.setFontSize(18); doc.setTextColor.apply(doc, MUREKKEP); doc.text('İçindekiler', K, iy); iy += 11;
    IC.forEach(function (x) {
      var s = x.s + 1, gx = x.d === 2 ? K + 6 : K;
      doc.setFont('PJS', x.d === 1 ? 'bold' : 'normal'); doc.setFontSize(x.d === 1 ? 10.5 : 9.5); doc.setTextColor.apply(doc, x.d === 1 ? MUREKKEP : GRI);
      var b = doc.splitTextToSize(x.b, W - 2 * K - 30)[0]; doc.text(b, gx, iy);
      var bx = gx + doc.getTextWidth(b) + 2, sx = W - K - 10; doc.setDrawColor.apply(doc, CIZGI); doc.setLineDashPattern([0.4, 1.2], 0); doc.setLineWidth(0.3); if (sx > bx) doc.line(bx, iy - 0.6, sx, iy - 0.6); doc.setLineDashPattern([], 0);
      doc.text(String(s), W - K, iy, { align: 'right' });
      doc.link(gx, iy - 4.5, W - K - gx, 6, { pageNumber: s });
      iy += satH;
    });

    var top = doc.internal.getNumberOfPages();
    for (var p = 2; p < top; p++) { doc.setPage(p); alt(p, top); }
    return doc;
  }

  window.VKRapor = {
    indir: function (M) {
      return hazirla().then(function () { var doc = olustur(M); doc.save(M.dosya || 'veri-koprusu-rapor.pdf'); return true; });
    },
    hazirla: hazirla
  };
})();
