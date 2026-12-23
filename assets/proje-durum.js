/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır. */
/* Proje sitesinin (Hak Pusulası, Veri Köprüsü) yönetim panelindeki durumu: "Pasif" ise ziyaretçiye
   "şu anda yayında değil" notu gösterilir. Yönetici girişi yapılmış tarayıcıda site açık kalır (önizleme). */
(function () {
  'use strict';
  var s = document.currentScript, KEY = s && s.getAttribute('data-proje');
  if (!KEY) return;
  function yonetici() {
    try { return +(localStorage.getItem('adm_onizleme') || 0) > Date.now(); } catch (e) { return false; }
  }
  // İnceleme bağlantısı: site pasifken yalnızca ?inceleme=<kod> ile gelenler görür (60 gün bu tarayıcıda geçerli).
  // Kodun kendisi burada yok, SHA-256 özeti var; kodu değiştirmek bağlantıyı geçersiz kılar. Arama motorlarına kapalı kalır.
  var INCELEME = { hp: '6622c0ac2f7435820f3586e82b855f4361439df05d34ef850e6a62ce4396928e' }, GUN60 = 60 * 864e5;
  function inceleyen() {
    try { return +(localStorage.getItem('inceleme_' + KEY) || 0) > Date.now(); } catch (e) { return false; }
  }
  function pasifMi(data) {
    var ps = data && data.projects; if (!ps) return null;
    var p = ps.filter(function (x) { return x.key === KEY; })[0]; return p ? p.durum === 'pasif' : null;
  }
  var notEl = null;
  var sonPasif = null;
  function uygula(pasif) {
    sonPasif = pasif;
    if (yonetici() || inceleyen()) {
      if (notEl) { notEl.remove(); notEl = null; document.documentElement.style.overflow = ''; }
      if (pasif) { rozet(); if (!yonetici()) noindex(); }
      return;
    }
    if (pasif && !notEl) {
      var ad = KEY === 'hp' ? 'Hak Pusulası' : 'Veri Köprüsü';
      noindex();
      notEl = document.createElement('div');
      notEl.setAttribute('role', 'alert');
      notEl.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:2rem;background:#f5f6f9;color:#181b26;font:16px/1.6 system-ui,sans-serif;text-align:center';
      notEl.innerHTML = '<div style="max-width:30rem"><h1 style="font-size:1.6rem;margin:0 0 .6rem">' + ad + ' şu anda yayında değil</h1><p style="margin:0 0 1.4rem;color:#606675">Bu proje geçici olarak erişime kapatılmıştır.</p><a href="../" style="display:inline-block;padding:.6rem 1.2rem;border-radius:999px;background:#7D1D33;color:#fff;text-decoration:none;font-weight:600">Ana sayfaya dön</a></div>';
      document.documentElement.style.overflow = 'hidden';
      (document.body || document.documentElement).appendChild(notEl);
    } else if (!pasif && notEl) { notEl.remove(); notEl = null; document.documentElement.style.overflow = ''; }
  }
  function noindex() {
    if (document.querySelector('meta[name="robots"][content="noindex"]')) return;
    var m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
  }
  function rozet() {
    if (document.getElementById('proje-pasif-rozet')) return;
    var r = document.createElement('div'); r.id = 'proje-pasif-rozet';
    r.textContent = yonetici() ? 'Pasif: ziyaretçiler bu siteyi göremiyor (yönetici önizlemesi)' : 'İnceleme önizlemesi: site henüz yayında değil';
    r.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:99999;padding:.4rem .9rem;border-radius:999px;background:#a8530b;color:#fff;font:600 13px/1.4 system-ui,sans-serif';
    (document.body || document.documentElement).appendChild(r);
  }
  // bağlantıdaki inceleme kodu doğrulanır; doğruysa bu tarayıcıya 60 günlük izin yazılır ve kod adres çubuğundan silinir
  var q = /[?&]inceleme=([^&#]+)/.exec(location.search), bekle = false;
  if (q && INCELEME[KEY] && window.crypto && crypto.subtle && window.TextEncoder) {
    bekle = true;
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(decodeURIComponent(q[1]))).then(function (b) {
      var hex = Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      if (hex === INCELEME[KEY]) {
        try { localStorage.setItem('inceleme_' + KEY, String(Date.now() + GUN60)); } catch (e) {}
        try { history.replaceState(null, '', location.pathname + location.search.replace(/[?&]inceleme=[^&#]+/, '').replace(/^&/, '?') + location.hash); } catch (e) {}
      }
      bekle = false; if (sonPasif != null) uygula(sonPasif);
    }, function () { bekle = false; if (sonPasif != null) uygula(sonPasif); });
  }
  try { var c = pasifMi(JSON.parse(localStorage.getItem('site_content') || 'null')); if (c) uygula(true); } catch (e) {}
  var C = window.SUPABASE || {};
  if (!C.url || !C.key || !window.fetch) return;
  var h = { apikey: C.key }; if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
  fetch(C.url.replace(/\/+$/, '') + '/rest/v1/site_content?select=data&id=eq.1', { headers: h })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      var d = rows && rows[0] && rows[0].data; if (!d) return;
      try { localStorage.setItem('site_content', JSON.stringify(d)); } catch (e) {}
      var p = pasifMi(d); if (p != null) uygula(p);
    }).catch(function () {});
})();
