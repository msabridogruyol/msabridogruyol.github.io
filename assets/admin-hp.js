/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Yönetim paneli: Hak Pusulası (içerik özeti ve mevzuat takibi).
   Veri statik dosyalardan okunur: hak-pusulasi/veri/dizin.json ve takip.json (GitHub Actions haftalık günceller). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var acildi = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nf(v) { return new Intl.NumberFormat('tr-TR').format(v); }
  function json(y) { return fetch(y + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  var DURUM = { guncel: ['Güncel', 'ok'], degisiklik_var: ['Değişiklik var', 'bad'], alinamadi: ['Metin alınamadı', 'warn'], taban_olusturuldu: ['İlk karşılaştırma yapıldı', 'ok'], taban_yok: ['Henüz karşılaştırılmadı', 'warn'] };
  function mLink(id) { var i = id.indexOf('-'); return 'hak-pusulasi/#/k/' + id.slice(0, i) + '/' + id.slice(i + 1); }

  /* Kelime düzeyinde fark: silinen kısım kırmızı, eklenen yeşil */
  function fark(a, b) {
    var x = (a || '').split(/(\s+)/), y = (b || '').split(/(\s+)/), n = x.length, m = y.length;
    if (n * m > 4e6) return '<del>' + esc(a) + '</del> <ins>' + esc(b) + '</ins>';
    var L = []; for (var i = 0; i <= n; i++) { L.push(new Uint16Array(m + 1)); }
    for (i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var o = ''; i = 0; j = 0;
    while (i < n && j < m) {
      if (x[i] === y[j]) { o += esc(x[i]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) { o += '<del>' + esc(x[i]) + '</del>'; i++; }
      else { o += '<ins>' + esc(y[j]) + '</ins>'; j++; }
    }
    while (i < n) o += '<del>' + esc(x[i++]) + '</del>';
    while (j < m) o += '<ins>' + esc(y[j++]) + '</ins>';
    return o;
  }

  function goster(dz, tk) {
    var degisen = 0, yeni = 0, kaldirilan = 0, alinamayan = 0;
    var byId = {}; (tk && tk.kanunlar || []).forEach(function (k) { byId[k.id] = k; degisen += (k.degisen || []).length; yeni += (k.yeni || []).length; kaldirilan += (k.kaldirilan || []).length; if (k.durum === 'alinamadi') alinamayan++; });
    var son = tk && tk.tarih ? new Date(tk.tarih).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'henüz çalışmadı';
    $('hp-status').textContent = dz.kanunlar.length + ' kanun, ' + nf(dz.toplam) + ' madde · resmî metin tarihi ' + new Date(dz.metin_tarihi + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · son takip: ' + son;
    var kp = [['Kanun', dz.kanunlar.length, 'Her biri 3 seviyede'], ['Madde', nf(dz.toplam), 'Hayatın içinden: ' + dz.konular.length + ' konu'], ['Güncellenecek madde', degisen + yeni + kaldirilan, degisen + ' değişen, ' + yeni + ' yeni, ' + kaldirilan + ' kaldırılan'], ['Son takip', tk && tk.tarih ? new Date(tk.tarih).toLocaleDateString('tr-TR') : '—', alinamayan ? alinamayan + ' kanunun metni alınamadı' : 'Bütün kanunlar okundu']];
    $('hp-kpis').innerHTML = kp.map(function (k) { return '<div class="kpi"><p class="kpi__l">' + k[0] + '</p><p class="kpi__v">' + esc(k[1]) + '</p><p class="kpi__s">' + esc(k[2]) + '</p></div>'; }).join('');
    $('hp-kanunlar').querySelector('tbody').innerHTML = dz.kanunlar.map(function (k) {
      var t = byId[k.id] || {}, d = DURUM[t.durum] || ['Henüz karşılaştırılmadı', 'warn'];
      return '<tr><td><a href="hak-pusulasi/#/k/' + k.id + '" target="_blank" rel="noopener">' + esc(k.ad) + '</a> <span class="muted small">' + esc(k.no ? k.no + ' sayılı' : '') + '</span></td><td class="num">' + nf(k.madde) + '</td><td><span class="tag tag--' + d[1] + '">' + d[0] + '</span></td><td class="num">' + ((t.degisen || []).length || '—') + '</td><td class="num">' + ((t.yeni || []).length || '—') + '</td><td class="num">' + ((t.kaldirilan || []).length || '—') + '</td></tr>';
    }).join('');
    var liste = [];
    (tk && tk.kanunlar || []).forEach(function (k) {
      (k.degisen || []).forEach(function (x) { liste.push('<details class="hp-fark"><summary><b>' + esc(k.ad) + '</b> · ' + esc(x.id) + ' · ' + esc(x.baslik || '') + ' <span class="muted small">benzerlik %' + Math.round((x.benzerlik || 0) * 100) + '</span></summary><p class="small"><a href="' + mLink(x.id) + '" target="_blank" rel="noopener">Sitede aç</a> · <a href="' + esc(k.kaynak) + '" target="_blank" rel="noopener">mevzuat.gov.tr</a></p><div class="hp-fark__metin">' + fark((x.eski || []).join('\n'), (x.yeni || []).join('\n')) + '</div></details>'); });
      (k.yeni || []).forEach(function (x) { liste.push('<details class="hp-fark"><summary><b>' + esc(k.ad) + '</b> · yeni madde ' + esc(x.id) + ' · ' + esc(x.baslik || '') + '</summary><div class="hp-fark__metin"><ins>' + esc((x.metin || []).join('\n')) + '</ins></div></details>'); });
      (k.kaldirilan || []).forEach(function (id) { liste.push('<details class="hp-fark"><summary><b>' + esc(k.ad) + '</b> · resmî metinde bulunamayan madde ' + esc(id) + '</summary><p class="small">Madde yürürlükten kaldırılmış ya da numarası değişmiş olabilir. <a href="' + mLink(id) + '" target="_blank" rel="noopener">Sitede aç</a></p></details>'); });
    });
    $('hp-degisen-kart').hidden = !liste.length;
    $('hp-degisen').innerHTML = liste.join('');
  }

  function open() {
    if (acildi) return; acildi = true;
    Promise.all([json('hak-pusulasi/veri/dizin.json'), json('hak-pusulasi/veri/takip.json').catch(function () { return null; })])
      .then(function (r) { goster(r[0], r[1]); })
      .catch(function (e) { acildi = false; $('hp-status').textContent = 'Hak Pusulası verisi okunamadı (' + e.message + ').'; });
  }
  $('hp-stats').addEventListener('click', function () { if (window.ADM && window.ADM.showHpStats) window.ADM.showHpStats(); });
  window.HPADM = { open: open, fark: fark };
})();
