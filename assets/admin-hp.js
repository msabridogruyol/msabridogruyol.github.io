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
    kp.splice(2, 0, ['Yeni hata bildirimi', '…', 'Aşağıdaki listede']);
    $('hp-kpis').innerHTML = kp.map(function (k, i) { return '<div class="kpi"' + (i === 2 ? ' data-hb="1"' : '') + '><p class="kpi__l">' + k[0] + '</p><p class="kpi__v">' + esc(k[1]) + '</p><p class="kpi__s">' + esc(k[2]) + '</p></div>'; }).join('');
    hataCiz();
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

  /* ---------- Hata bildirimleri ---------- */
  var HB = { d: 'yeni', l: [] };
  var TUR = { icerik: 'Anlatımda hata', guncel: 'Eskimiş bilgi', yazim: 'Yazım', teknik: 'Teknik', diger: 'Diğer' };
  var DURUM_AD = { yeni: ['Yeni', 'bad'], inceleniyor: ['İnceleniyor', 'warn'], duzeltildi: ['Düzeltildi', 'ok'], gecersiz: ['Geçersiz', ''] };
  function hataYukle() {
    if (!window.ADM) return;
    ADM.api('hata_bildirimleri?select=*&order=created_at.desc&limit=500').then(function (r) { return r.json(); }).then(function (l) { HB.l = l || []; hataCiz(); })
      .catch(function (e) {
        $('hp-hata-liste').innerHTML = '<p class="small">Bildirimler okunamadı (' + esc(e.message) + '). Tablo henüz kurulmadıysa Supabase SQL Editor\'de <code>supabase/hata-bildirimleri.sql</code> dosyasını bir kez çalıştırın.</p>';
      });
  }
  function hataCiz() {
    var yeni = HB.l.filter(function (x) { return x.durum === 'yeni'; }).length;
    var t = $('tab-hp'); if (t) t.textContent = 'Hak Pusulası' + (yeni ? ' (' + yeni + ')' : '');
    var k = $('hp-kpis').querySelector('[data-hb]'); if (k) k.querySelector('.kpi__v').textContent = yeni;
    var l = HB.l.filter(function (x) { return !HB.d || x.durum === HB.d; });
    $('hp-hata-liste').innerHTML = l.length ? l.map(function (x) {
      var d = DURUM_AD[x.durum] || [x.durum, ''];
      return '<div class="hp-hb" data-id="' + esc(x.id) + '"><div class="hp-hb__ust"><span class="tag tag--' + d[1] + '">' + d[0] + '</span><b>' + esc(x.konu || '—') + '</b><span class="muted small">' + esc(TUR[x.tur] || x.tur) + ' · ' + esc(new Date(x.created_at).toLocaleString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })) + '</span>' +
        (x.sayfa ? '<a class="small" href="hak-pusulasi/' + esc(x.sayfa) + '" target="_blank" rel="noopener">Sayfayı aç</a>' : '') + '</div>' +
        '<p class="hp-hb__m">' + esc(x.mesaj) + '</p>' +
        '<div class="hp-hb__alt"><textarea rows="2" maxlength="2000" placeholder="Yönetici notu (ne düzeltildi?)">' + esc(x.yonetici_notu || '') + '</textarea>' +
        '<div class="vkadm-acts">' + ['inceleniyor', 'duzeltildi', 'gecersiz'].filter(function (s) { return s !== x.durum; }).map(function (s) { return '<button class="btn btn--sm" type="button" data-durum="' + s + '">' + DURUM_AD[s][0] + '</button>'; }).join('') +
        '<button class="btn btn--sm" type="button" data-not="1">Notu kaydet</button><button class="btn btn--sm hp-hb__sil" type="button" data-sil="1">Sil</button></div></div>' +
        (x.cozuldu_at ? '<p class="muted small">Sonuçlandırıldı: ' + esc(new Date(x.cozuldu_at).toLocaleString('tr-TR')) + '</p>' : '') + '</div>';
    }).join('') : '<p class="muted small">' + (HB.d ? 'Bu durumda bildirim yok.' : 'Henüz bildirim yok.') + '</p>';
  }
  function hataGuncelle(id, veri) {
    return ADM.api('hata_bildirimleri?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: veri, headers: { Prefer: 'return=minimal' } })
      .then(function () { HB.l.forEach(function (x) { if (x.id === id) Object.assign(x, veri); }); hataCiz(); if (ADM.toast) ADM.toast('Kaydedildi'); })
      .catch(function (e) { if (ADM.toast) ADM.toast('Kaydedilemedi: ' + e.message); });
  }
  $('hp-hata-f').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    HB.d = b.dataset.d; this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); hataCiz();
  });
  $('hp-hata-liste').addEventListener('click', function (e) {
    var kart = e.target.closest('.hp-hb'); if (!kart) return; var id = kart.dataset.id, not = kart.querySelector('textarea').value.trim();
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.durum) { var son = b.dataset.durum === 'duzeltildi' || b.dataset.durum === 'gecersiz'; hataGuncelle(id, { durum: b.dataset.durum, yonetici_notu: not || null, cozuldu_at: son ? new Date().toISOString() : null }); }
    else if (b.dataset.not) hataGuncelle(id, { yonetici_notu: not || null });
    else if (b.dataset.sil && confirm('Bu bildirim kalıcı olarak silinsin mi?')) {
      ADM.api('hata_bildirimleri?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
        .then(function () { HB.l = HB.l.filter(function (x) { return x.id !== id; }); hataCiz(); });
    }
  });

  function open() {
    if (acildi) return; acildi = true; hataYukle();
    Promise.all([json('hak-pusulasi/veri/dizin.json'), json('hak-pusulasi/veri/takip.json').catch(function () { return null; })])
      .then(function (r) { goster(r[0], r[1]); })
      .catch(function (e) { acildi = false; $('hp-status').textContent = 'Hak Pusulası verisi okunamadı (' + e.message + ').'; });
  }
  $('hp-stats').addEventListener('click', function () { if (window.ADM && window.ADM.showHpStats) window.ADM.showHpStats(); });
  window.HPADM = { open: open, fark: fark };
})();
