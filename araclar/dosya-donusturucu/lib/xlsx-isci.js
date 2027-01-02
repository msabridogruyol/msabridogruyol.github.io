/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    Excel okuma/yazma işçisi. SheetJS ayrı bir işçide çalışır; böylece bozuk ya da kötü niyetli bir dosya
    sayfanın kendisini etkileyemez ve çok uzun süren işlem dışarıdan durdurulabilir. */
/* global XLSX */
importScripts('xlsx.full.min.js');

var EN_FAZLA_SATIR = 50000;

function hucreMetni(c) {
  if (!c) return '';
  if (c.w != null) return String(c.w);
  if (c.v == null) return '';
  return String(c.v);
}

function tarihMi(c) {
  if (!c || c.t !== 'n') return false;
  if (c.z && XLSX.SSF.is_date(c.z)) return true;
  return false;
}

function iki(n) { return (n < 10 ? '0' : '') + n; }

function tarihYaz(seri) {
  var o = XLSX.SSF.parse_date_code(seri);
  if (!o) return String(seri);
  var t = iki(o.d) + '.' + iki(o.m) + '.' + o.y;
  if (o.H || o.M || o.S) t += ' ' + iki(o.H) + ':' + iki(o.M) + (o.S ? ':' + iki(Math.round(o.S)) : '');
  return t;
}

function aralik(ws) {
  if (!ws || !ws['!ref']) return null;
  var r = XLSX.utils.decode_range(ws['!ref']);
  // Sondaki boş satır ve sütunları kırp
  var sonS = r.s.r - 1, sonK = r.s.c - 1;
  for (var R = r.s.r; R <= r.e.r; R++) {
    for (var C = r.s.c; C <= r.e.c; C++) {
      var c = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (c && hucreMetni(c).trim() !== '') { if (R > sonS) sonS = R; if (C > sonK) sonK = C; }
    }
  }
  if (sonS < r.s.r) return null;
  r.e.r = sonS; r.e.c = sonK;
  return r;
}

function sayfalar(wb) {
  var gizli = {};
  ((wb.Workbook && wb.Workbook.Sheets) || []).forEach(function (s) { if (s.Hidden) gizli[s.name] = true; });
  return wb.SheetNames.map(function (ad) { return { ad: ad, gizli: !!gizli[ad], bos: !aralik(wb.Sheets[ad]) }; });
}

function tablo(ws, trTarih) {
  var r = aralik(ws);
  if (!r) return { satirlar: [], sayisal: [], birlesik: [], genislik: [], kesildi: false };
  var kesildi = false;
  if (r.e.r - r.s.r + 1 > EN_FAZLA_SATIR) { r.e.r = r.s.r + EN_FAZLA_SATIR - 1; kesildi = true; }
  var satirlar = [], sayisal = [];
  for (var R = r.s.r; R <= r.e.r; R++) {
    var s = [], n = [];
    for (var C = r.s.c; C <= r.e.c; C++) {
      var c = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      s.push(tarihMi(c) && (trTarih || !c.w) ? tarihYaz(c.v) : hucreMetni(c));
      n.push(!!(c && c.t === 'n' && !tarihMi(c)));
    }
    satirlar.push(s); sayisal.push(n);
  }
  var birlesik = (ws['!merges'] || []).map(function (m) {
    return { s: { r: m.s.r - r.s.r, c: m.s.c - r.s.c }, e: { r: Math.min(m.e.r, r.e.r) - r.s.r, c: Math.min(m.e.c, r.e.c) - r.s.c } };
  }).filter(function (m) { return m.s.r >= 0 && m.s.c >= 0 && m.s.r < satirlar.length && m.s.c <= r.e.c - r.s.c; });
  var genislik = [];
  for (var K = r.s.c; K <= r.e.c; K++) {
    var col = (ws['!cols'] || [])[K];
    genislik.push(col && !col.hidden ? (col.wch || (col.wpx ? col.wpx / 7 : 0)) : (col && col.hidden ? -1 : 0));
  }
  return { satirlar: satirlar, sayisal: sayisal, birlesik: birlesik, genislik: genislik, kesildi: kesildi };
}

// Ham değerler: sayılar sayı, tarihler seri numarası (konumları 'tarihler' listesinde) olarak döner.
function ham(ws, ad) {
  var r = aralik(ws), aoa = [], tarihler = [];
  if (!r) return { ad: ad, aoa: aoa, tarihler: tarihler, kesildi: false };
  var kesildi = false;
  if (r.e.r - r.s.r + 1 > EN_FAZLA_SATIR * 4) { r.e.r = r.s.r + EN_FAZLA_SATIR * 4 - 1; kesildi = true; }
  for (var R = r.s.r; R <= r.e.r; R++) {
    var s = [];
    for (var C = r.s.c; C <= r.e.c; C++) {
      var c = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (!c || c.v == null) { s.push(''); continue; }
      if (tarihMi(c)) { tarihler.push([R - r.s.r, C - r.s.c, c.v % 1 !== 0]); s.push(c.v); }
      else if (c.t === 'n' || c.t === 'b') s.push(c.v);
      else if (c.t === 'e') s.push(hucreMetni(c));
      else s.push(String(c.v));
    }
    aoa.push(s);
  }
  return { ad: ad, aoa: aoa, tarihler: tarihler, kesildi: kesildi };
}

function csvAlan(v, ayrac) {
  if (v === '' || v == null) return '';
  if (v.indexOf(ayrac) >= 0 || v.indexOf('"') >= 0 || v.indexOf('\n') >= 0 || v.indexOf('\r') >= 0) return '"' + v.replace(/"/g, '""') + '"';
  return v;
}

function csv(ws, ayrac, ondalik) {
  var r = aralik(ws);
  if (!r) return '';
  var satirlar = [];
  for (var R = r.s.r; R <= r.e.r; R++) {
    var s = [];
    for (var C = r.s.c; C <= r.e.c; C++) {
      var c = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      var v;
      if (!c || c.v == null) v = '';
      else if (tarihMi(c)) v = tarihYaz(c.v);
      else if (c.t === 'n') { v = String(c.v); if (ondalik === ',') v = v.replace('.', ','); }
      else if (c.t === 'b') v = c.v ? 'DOĞRU' : 'YANLIŞ';
      else if (c.t === 'e') v = hucreMetni(c);
      else v = String(c.v);
      s.push(csvAlan(v, ayrac));
    }
    satirlar.push(s.join(ayrac));
  }
  return satirlar.join('\r\n') + '\r\n';
}

function yaz(sayfaListesi) {
  var wb = XLSX.utils.book_new();
  var kullanilan = {};
  sayfaListesi.forEach(function (sp) {
    var ws = XLSX.utils.aoa_to_sheet(sp.aoa);
    (sp.tarihler || []).forEach(function (rc) {
      var c = ws[XLSX.utils.encode_cell({ r: rc[0], c: rc[1] })];
      if (c) { c.t = 'n'; c.z = rc[2] ? 'dd.mm.yyyy hh:mm' : 'dd.mm.yyyy'; }
    });
    var ts = {};
    (sp.tarihler || []).forEach(function (rc) { ts[rc[0] + ':' + rc[1]] = 1; });
    var gen = [];
    sp.aoa.forEach(function (satir, i) {
      if (i > 2000) return;
      satir.forEach(function (v, j) {
        var u = ts[i + ':' + j] ? 10 : String(v == null ? '' : v).length;
        gen[j] = Math.max(gen[j] || 6, Math.min(60, u + 2));
      });
    });
    ws['!cols'] = gen.map(function (w) { return { wch: w }; });
    var ad = String(sp.ad || 'Sayfa').replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31) || 'Sayfa';
    var temel = ad, k = 2;
    while (kullanilan[ad.toLowerCase()]) { ad = temel.slice(0, 28) + ' ' + (k++); }
    kullanilan[ad.toLowerCase()] = true;
    XLSX.utils.book_append_sheet(wb, ws, ad);
  });
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx', compression: true });
}

self.onmessage = function (e) {
  var m = e.data;
  try {
    if (m.tur === 'yaz') {
      var buf = yaz(m.sayfalar);
      self.postMessage({ id: m.id, ok: true, sonuc: buf }, [buf]);
      return;
    }
    var wb = XLSX.read(m.veri, { type: 'array', cellDates: false, cellNF: true, cellStyles: false, codepage: 1254, sheetStubs: false, dense: false });
    var sonuc;
    if (m.tur === 'liste') sonuc = sayfalar(wb);
    else if (m.tur === 'tablo') sonuc = m.sayfalar.map(function (ad) { var t = tablo(wb.Sheets[ad], !!m.trTarih); t.ad = ad; return t; });
    else if (m.tur === 'ham') sonuc = m.sayfalar.map(function (ad) { return ham(wb.Sheets[ad], ad); });
    else if (m.tur === 'csv') sonuc = m.sayfalar.map(function (ad) { return { ad: ad, csv: csv(wb.Sheets[ad], m.ayrac, m.ondalik) }; });
    else throw new Error('Bilinmeyen işlem');
    self.postMessage({ id: m.id, ok: true, sonuc: sonuc });
  } catch (err) {
    self.postMessage({ id: m.id, ok: false, hata: String(err && err.message || err) });
  }
};
