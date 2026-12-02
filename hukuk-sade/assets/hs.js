/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Hukuk Sade: genel bakış + okuma ekranı.
   Veri: veri/katalog.json (kanun listesi), veri/<kanun>.json (maddeler), veri/dizin.json (arama; ilk aramada yüklenir).
   Adresler: #/ · #/seviyeler · #/kanunlar · #/kitaplar · #/yontem · #/oku/<kanun>/<madde>/<seviye> */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (n) { return Number(n).toLocaleString('tr-TR'); };
  var LV = { cocuk: 'Çocuk', genc: 'Genç', yetiskin: 'Yetişkin' };
  var root = document.documentElement;
  var KAT = null, KMAP = {}, CACHE = {}, DIZIN = null;
  var st = { k: 'anayasa', id: null, l: 'genc', q: '' };
  try { var sv = JSON.parse(localStorage.getItem('hukuk-sade') || '{}'); if (LV[sv.l]) st.l = sv.l; if (sv.k) st.k = sv.k; } catch (e) {}

  var KITAPLAR = [
    ['anayasa', 'Anayasa', ['anayasa']], ['medeni-hukuk', 'Medeni Hukuk', ['tmk']], ['borclar-hukuku', 'Borçlar Hukuku', ['tbk']],
    ['suc-ve-ceza', 'Suç ve Ceza', ['tck', 'kabahatler']], ['ceza-yargilamasi', 'Ceza Yargılaması', ['cmk']],
    ['calisma-hayati', 'Çalışma Hayatı', ['is', 'ssgss']], ['gunluk-hayatta-haklarim', 'Günlük Hayatta Haklarım', ['tkhk', 'kvkk']],
    ['dava-yollari', 'Dava Yolları', ['hmk', 'iyuk']], ['icra-ve-iflas', 'İcra ve İflas', ['iik']], ['ticaret-hukuku', 'Ticaret Hukuku', ['ttk']]
  ];
  var IKON = { anayasa: 'AY', kabahatler: 'KK', is: 'İş K' };
  var COCUK = ['anayasa', 'medeni-hukuk', 'suc-ve-ceza', 'gunluk-hayatta-haklarim', 'calisma-hayati'];
  var SERI = [
    { l: 'cocuk', ad: 'Çocuk serisi', yas: '8–12 yaş', seri: 'Hukuk Sade' },
    { l: 'genc', ad: 'Genç serisi', yas: '13–17 yaş', seri: 'Hukuk Sade' },
    { l: 'yetiskin', ad: 'Yetişkin serisi', yas: '18+', seri: 'Hukuk Sade' }
  ];

  function getJSON(u) { return fetch(u, { cache: 'default' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function kanun(k) { return CACHE[k] ? Promise.resolve(CACHE[k]) : getJSON('veri/' + k + '.json').then(function (d) { CACHE[k] = d; return d; }); }
  function dark() { return root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }

  /* ---------- Genel bakış ---------- */
  function renderGenel() {
    var t = KAT.toplam;
    $('durum').textContent = KAT.kanunlar.length + ' kanun, ' + fmt(t.madde) + ' madde';
    $('facts').innerHTML =
      '<div style="--c:var(--yet-a)"><dt>Kanun</dt><dd>' + KAT.kanunlar.length + '</dd></div>' +
      '<div style="--c:var(--genc-b)"><dt>Madde</dt><dd>' + fmt(t.madde) + '</dd></div>' +
      '<div style="--c:var(--cocuk-b)"><dt>Sade anlatım</dt><dd>' + fmt(t.cocuk + t.genc + t.yetiskin) + '</dd></div>' +
      '<div style="--c:var(--genc-a)"><dt>Cep kitabı</dt><dd>' + (KITAPLAR.length * 2 + COCUK.length) + '</dd></div>';
    $('onayli').textContent = fmt(KAT.kanunlar.reduce(function (a, k) { return a + k.onayli; }, 0)) + ' / ' + fmt(t.madde);
    $('laws').innerHTML = KAT.kanunlar.map(function (k) {
      var p = Math.round(100 * k.yururlukte / k.madde);
      return '<a class="hs-law" href="#/oku/' + k.id + '" style="--c:' + k.renk + ';--d:' + k.derin + '" data-track="Kanun: ' + esc(k.kisa) + '">' +
        '<div class="hs-law__top"><span class="hs-law__ico">' + esc(IKON[k.id] || k.kisa) + '</span><div><h3>' + esc(k.ad) + '</h3><span class="hs-law__no">' + esc(k.no) + ' sayılı</span></div></div>' +
        '<div class="hs-law__kpi"><span><strong>' + fmt(k.madde) + '</strong> madde</span><span>%' + p + ' yürürlükte</span></div>' +
        '<span class="hs-law__bar" aria-hidden="true"><i style="width:' + p + '%;background:' + k.renk + '"></i></span></a>';
    }).join('');
    $('raf').innerHTML = SERI.map(function (S) {
      var L = KITAPLAR.filter(function (b) { return S.l !== 'cocuk' || COCUK.indexOf(b[0]) >= 0; });
      return '<div class="hs-lv--' + S.l + '" style="--a:var(--' + (S.l === 'yetiskin' ? 'yet' : S.l) + '-a);--b:var(--' + (S.l === 'yetiskin' ? 'yet' : S.l) + '-b)"><div class="hs-raf__head"><span class="hs-raf__dot"></span><h3>' + S.ad + '</h3><span>' + S.yas + ' · ' + L.length + ' kitap</span></div><div class="hs-books">' +
        L.map(function (b, i) {
          var ks = b[2].map(function (id) { return KMAP[id]; }).filter(Boolean);
          var n = ks.reduce(function (a, k) { return a + k.madde; }, 0);
          return '<a class="hs-book hs-book--' + S.l + '" href="#/oku/' + b[2][0] + '//' + S.l + '" style="--c:' + (ks[0] ? ks[0].renk : '#fff') + '" data-track="Kitap: ' + esc(b[1]) + ' (' + S.l + ')">' +
            '<div class="hs-cover"><span class="hs-cover__no">' + (i + 1) + '</span><span class="hs-cover__seri">' + S.seri + '</span><span class="hs-cover__ad">' + esc(b[1]) + '</span>' +
            '<span class="hs-cover__kn">' + ks.map(function (k) { return '<span>' + esc(k.kisa) + '</span>'; }).join('') + '</span></div>' +
            '<p class="hs-book__alt"><b>' + esc(b[1]) + '</b>' + fmt(n) + ' madde · ' + S.yas + '</p></a>';
        }).join('') + '</div></div>';
    }).join('');
    // Seviye örneği: KVKK m. 11
    kanun('kvkk').then(function (d) {
      var m = d.maddeler.filter(function (x) { return x.id === 'm11'; })[0];
      if (!m) return;
      [].forEach.call(document.querySelectorAll('[data-f]'), function (el) {
        var p = el.dataset.f.split('.'), s = m.s[p[0]];
        el.textContent = s && s[p[1]] ? s[p[1]] : '';
      });
    }).catch(function () {});
  }

  /* ---------- Arama (tüm kanunlar) ---------- */
  var araSec = -1;
  function norm(s) { return String(s).toLocaleLowerCase('tr'); }
  function ara(q) {
    var box = $('ara-sonuc'), inp = $('ara');
    q = q.trim();
    if (q.length < 2) { box.hidden = true; inp.setAttribute('aria-expanded', 'false'); return; }
    if (!DIZIN) { box.hidden = false; box.innerHTML = '<p>Dizin yükleniyor…</p>'; getJSON('veri/dizin.json').then(function (d) { DIZIN = d; ara($('ara').value); }).catch(function () { box.innerHTML = '<p>Arama dizini yüklenemedi.</p>'; }); return; }
    var nq = norm(q), num = q.replace(/^(md\.?|madde)\s*/i, ''), out = [];
    for (var i = 0; i < DIZIN.length && out.length < 40; i++) {
      var r = DIZIN[i], sk = 0;
      if (r[2] === num) sk = 3; else if (norm(r[3]).indexOf(nq) >= 0) sk = 2; else if (norm(r[4]).indexOf(nq) >= 0) sk = 1;
      if (sk) out.push([sk, r]);
    }
    out.sort(function (a, b) { return b[0] - a[0]; });
    araSec = -1;
    box.innerHTML = out.length ? out.slice(0, 12).map(function (o) {
      var r = o[1], k = KMAP[r[0]] || {};
      return '<a role="option" href="#/oku/' + r[0] + '/' + r[1] + '" style="--c:' + (k.renk || 'var(--navy)') + '"><b>' + esc(k.kisa) + ' ' + esc(r[2]) + '</b><span>' + esc(r[3]) + '</span><small>' + esc(k.ad) + (r[4] ? ' · ' + esc(r[4]) : '') + '</small></a>';
    }).join('') : '<p>Eşleşen madde bulunamadı.</p>';
    box.hidden = false; inp.setAttribute('aria-expanded', 'true');
  }

  /* ---------- Okuma ekranı ---------- */
  var aktif = function (m) { return m.d === 'yururlukte' || m.d === 'kismen_iptal'; };
  var kisaNo = function (m) { return m.tur === 'baslangic' ? 'Başl.' : m.tur === 'gecici' ? 'G.' + m.no.replace(/\D/g, '') : m.tur === 'ek' ? 'Ek ' + m.no.replace(/\D/g, '') : m.no; };
  function eslesir(m, q) { if (!q) return true; q = norm(q); return norm(m.no + ' ' + m.b + ' ' + m.k.join(' ')).indexOf(q) >= 0; }
  function idxHTML(D, cur) {
    var groups = [], map = {};
    D.maddeler.forEach(function (m) {
      if (!eslesir(m, st.q)) return;
      var g = m.y.slice(0, 2).join(' › ') || 'Maddeler';
      if (!map[g]) { map[g] = { g: g, items: [] }; groups.push(map[g]); }
      map[g].items.push(m);
    });
    if (!groups.length) return '<p class="h">Aramayla eşleşen madde yok.</p>';
    var curG = cur ? cur.y.slice(0, 2).join(' › ') || 'Maddeler' : '';
    return groups.map(function (G) {
      return '<details' + (st.q || G.g === curG || groups.length === 1 ? ' open' : '') + '><summary>' + esc(G.g.split(' › ').pop()) + '<small>' + G.items.length + ' madde</small></summary><ul>' +
        G.items.map(function (m) {
          return '<li><a href="#/oku/' + st.k + '/' + m.id + '/' + st.l + '" class="' + (aktif(m) ? '' : 'off') + '" aria-current="' + (cur && m.id === cur.id) + '"><b>' + esc(kisaNo(m)) + '</b><span>' + esc(m.b) + (aktif(m) ? '' : ' (yürürlükte değil)') + '</span></a></li>';
        }).join('') + '</ul></details>';
    }).join('');
  }
  var dogAd = { bekliyor: 'Resmî metin doğrulanmadı', ikincil_kaynak: 'İkincil kopyayla karşılaştırıldı', dogrulandi: 'Resmî metinle doğrulandı', fark_var: 'Resmî metinde fark var' };
  var hukAd = { bekliyor: 'Hukukçu kontrolü bekliyor', duzeltme_istendi: 'Hukukçu düzeltme istedi', onaylandi: 'Hukukçu onayladı' };
  function orig(m) {
    if (!m.f.length) return '<p class="wait">' + esc(m.on || 'Resmî metin henüz eklenmedi.') + '</p>';
    return (m.on ? '<p class="hs-chg">' + esc(m.on) + '</p>' : '') + '<ol>' + m.f.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>' +
      (m.dn ? '<p class="hs-chg">' + esc(m.dn) + '</p>' : '') +
      (m.dp && m.dp.length ? '<details><summary class="hs-chg" style="cursor:pointer">Resmî metindeki dipnotlar (' + m.dp.length + ')</summary><ol class="hs-chg" style="font-family:var(--sans)">' + m.dp.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ol></details>' : '');
  }
  function govde(m, l) {
    var s = m.s[l];
    if (!s) {
      var alt = ['yetiskin', 'genc', 'cocuk'].filter(function (x) { return m.s[x]; })[0];
      return '<p class="hs-nolevel">Bu madde için ' + norm(LV[l]) + ' seviyesi anlatımı yazılmadı' + (m.d !== 'yururlukte' ? ' (madde yürürlükte değil)' : '') + '.' + (alt ? ' <a class="link" href="#/oku/' + st.k + '/' + m.id + '/' + alt + '">' + LV[alt] + ' seviyesini oku</a>' : '') + '</p>';
    }
    if (l === 'cocuk') return '<div class="hs-kid"><p class="hs-lead2">' + esc(s.ozet) + '</p>' + (s.hikaye ? '<div class="hs-box story"><h3>Bir hikâye</h3><p>' + esc(s.hikaye) + '</p></div>' : '') + '</div>';
    if (l === 'genc') return '<p class="hs-lead2">' + esc(s.aciklama) + '</p>' + (s.ornek ? '<div class="hs-box ex"><h3>Örnek</h3><p>' + esc(s.ornek) + '</p></div>' : '') + (s.neden_onemli ? '<div class="hs-box why"><h3>Neden önemli?</h3><p>' + esc(s.neden_onemli) + '</p></div>' : '');
    return '<p class="hs-lead2">' + esc(s.ozet) + '</p>' + (s.ornek ? '<div class="hs-box ex"><h3>Uygulamada</h3><p>' + esc(s.ornek) + '</p></div>' : '') + '<div class="hs-orig"><h3>Orijinal madde metni</h3>' + orig(m) + '</div>';
  }
  function renk(k) {
    var K = KMAP[k] || {}, sec = $('hs-oku');
    sec.style.setProperty('--acc', K.renk || '#0B2A66');
    sec.style.setProperty('--acc-d', K.derin || '#0B2A66');
    sec.style.setProperty('--acc-ink', dark() ? (K.renk_koyu || '#9DB8F0') : (K.renk || '#0B2A66'));
    sec.style.setProperty('--acc-bg', 'color-mix(in srgb,' + (K.renk || '#0B2A66') + (dark() ? ' 22%' : ' 10%') + ',var(--surface))');
  }
  function renderOku(scroll) {
    var K = KMAP[st.k];
    $('kanun').value = st.k;
    renk(st.k);
    $('oku-kt').textContent = K.no + ' sayılı · ' + fmt(K.madde) + ' madde';
    $('h-oku').textContent = K.ad;
    $('oku-alt').textContent = LV[st.l] + ' seviyesi · ' + (st.l === 'cocuk' ? '8–12 yaş' : st.l === 'genc' ? '13–17 yaş' : 'özet, uygulama örneği ve resmî metin');
    [].forEach.call(document.querySelectorAll('#seg button'), function (b) { b.setAttribute('aria-pressed', b.dataset.l === st.l); });
    var page = $('page');
    if (!CACHE[st.k]) page.innerHTML = '<p class="hs-yuk">' + esc(K.ad) + ' yükleniyor…</p>';
    kanun(st.k).then(function (D) {
      var ms = D.maddeler, i = 0;
      for (var j = 0; j < ms.length; j++) if (ms[j].id === st.id) { i = j; break; }
      var m = ms[i]; st.id = m.id;
      $('idx').innerHTML = idxHTML(D, m); $('mobidx').innerHTML = idxHTML(D, m);
      var d = m.v, h = m.h, lk = function (x) { return '#/oku/' + st.k + '/' + x.id + '/' + st.l; };
      page.innerHTML =
        '<div class="hs-num"><b class="' + (m.tur === 'madde' ? '' : 't') + '">' + esc(m.no) + '</b><div><h2>' + esc(m.b) + '</h2><span>' + esc(K.kisa) + (m.y.length ? ' · ' + esc(m.y.join(' › ')) : '') + '</span></div></div>' +
        '<div class="hs-badges">' + (!aktif(m) ? '<span class="hs-bd r">' + (m.d === 'iptal' ? 'İptal edildi' : m.d === 'gecici_etkisini_yitirdi' ? 'Uygulama süresi doldu' : 'Yürürlükten kaldırıldı') + '</span>' : '') +
        (m.d === 'kismen_iptal' ? '<span class="hs-bd r">Kısmen iptal</span>' : '') +
        '<span class="hs-bd ' + (d === 'dogrulandi' ? 'g' : d === 'fark_var' ? 'r' : '') + '">' + (dogAd[d] || '') + '</span>' +
        '<span class="hs-bd ' + (h === 'onaylandi' ? 'g' : 'a') + '">' + (hukAd[h] || '') + '</span></div>' +
        (!aktif(m) && m.yn ? '<p class="hs-mulga">' + esc(m.yn) + '</p>' : '') +
        govde(m, st.l) +
        (st.l !== 'yetiskin' ? '<details class="hs-ori"><summary>Maddenin resmî metnini göster</summary><div class="hs-orig">' + orig(m) + '</div></details>' : '') +
        '<div class="hs-pn"><a class="btn btn--sm" ' + (i > 0 ? 'href="' + lk(ms[i - 1]) + '"' : 'aria-disabled="true" style="opacity:.4;pointer-events:none"') + '>← Önceki madde</a><a class="btn btn--sm btn--solid" ' + (i < ms.length - 1 ? 'href="' + lk(ms[i + 1]) + '"' : 'aria-disabled="true" style="opacity:.4;pointer-events:none"') + '>Sonraki madde →</a></div>';
      var byId = {}; ms.forEach(function (x) { byId[x.id] = x; });
      var rel = m.i.map(function (x) { var r = byId[x]; return r ? '<a class="hs-chip" href="#/oku/' + st.k + '/' + r.id + '/' + st.l + '">' + esc(kisaNo(r)) + ' · ' + esc(r.b) + '</a>' : ''; }).filter(Boolean);
      $('side').innerHTML = '<h3>Anahtar kavramlar</h3><div class="hs-chips">' + (m.k.map(function (k) { return '<span class="hs-chip">' + esc(k) + '</span>'; }).join('') || '<span class="hs-small">-</span>') + '</div>' +
        (rel.length ? '<h3 style="margin-top:1rem">İlgili maddeler</h3><div class="hs-chips">' + rel.join('') + '</div>' : '') +
        '<p class="hs-small" style="margin-top:1rem">Klavyede ← → ile maddeler arasında geçebilirsiniz.</p>';
      $('kaynak').innerHTML = '<strong>Kaynak:</strong> ' + esc(K.no) + ' sayılı ' + esc(K.ad) + ', ' + esc(D.tarih.split('-').reverse().join('.')) + ' tarihli konsolide metin. Resmî ve güncel metin: <a href="' + esc(D.kanun.mevzuat_url || 'https://www.mevzuat.gov.tr') + '" rel="noopener" target="_blank">mevzuat.gov.tr</a>.';
      var h2 = '#/oku/' + st.k + '/' + m.id + '/' + st.l;
      if (location.hash !== h2) history.replaceState(null, '', h2);
      document.title = kisaNo(m) + '. madde: ' + m.b + ' | ' + K.kisa + ' | Hukuk Sade';
      try { localStorage.setItem('hukuk-sade', JSON.stringify({ l: st.l, k: st.k })); } catch (e) {}
      if (scroll) {
        var a = $('idx').querySelector('[aria-current="true"]'); if (a) a.scrollIntoView({ block: 'nearest' });
        var top = $('hs-oku').getBoundingClientRect().top + scrollY; if (scrollY > top + 200) scrollTo({ top: top, behavior: 'auto' });
      }
    }).catch(function () { page.innerHTML = '<p class="hs-yuk">Kanun yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>'; });
  }

  /* ---------- Yönlendirme ---------- */
  function goster(view) {
    [].forEach.call(document.querySelectorAll('.hs-view'), function (v) { v.hidden = v.dataset.view !== view; });
  }
  function route() {
    var p = location.hash.replace(/^#\/?/, '').split('/');
    [].forEach.call(document.querySelectorAll('#nav a'), function (a) { a.classList.toggle('is-active', a.dataset.route === (p[0] === 'oku' ? 'oku' : p[0] || 'genel')); });
    if (p[0] === 'oku') {
      var prevK = st.k;
      if (p[1] && KMAP[p[1]]) st.k = p[1]; else if (!KMAP[st.k]) st.k = KAT.kanunlar[0].id;
      st.id = p[2] || (st.k === prevK ? st.id : null);
      if (st.k !== prevK) { st.q = ''; $('kara').value = ''; }
      if (LV[p[3]]) st.l = p[3];
      var was = $('hs-oku').hidden;
      goster('oku'); if (was) scrollTo(0, 0);
      renderOku(!was);
      return;
    }
    goster('genel');
    document.title = 'Hukuk Sade | Kanunlar herkesin anlayacağı dille';
    var t = p[0] && $(p[0]);
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); else scrollTo(0, 0);
  }

  /* ---------- Olaylar ---------- */
  function baglan() {
    $('yr').textContent = new Date().getFullYear();
    $('theme').addEventListener('click', function () {
      root.dataset.theme = dark() ? 'light' : 'dark';
      try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
      if (!$('hs-oku').hidden) renk(st.k);
    });
    var menu = $('menu'), nav = $('nav');
    menu.addEventListener('click', function () { var o = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', o); nav.classList.toggle('is-open', o); });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') { menu.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); if (e.target.getAttribute('href') === location.hash) route(); } });
    var inp = $('ara'), box = $('ara-sonuc'), tm;
    inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { ara(inp.value); }, 120); });
    inp.addEventListener('keydown', function (e) {
      var opts = box.querySelectorAll('a');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!opts.length) return; e.preventDefault(); araSec = (araSec + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; [].forEach.call(opts, function (a, i) { a.setAttribute('aria-selected', i === araSec); }); }
      else if (e.key === 'Enter') { var a = opts[araSec >= 0 ? araSec : 0]; if (a) { location.hash = a.getAttribute('href'); box.hidden = true; } }
      else if (e.key === 'Escape') box.hidden = true;
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.hs-search')) box.hidden = true; });
    box.addEventListener('click', function () { box.hidden = true; });
    $('kanun').addEventListener('change', function (e) { location.hash = '#/oku/' + e.target.value + '//' + st.l; });
    $('kara').addEventListener('input', function (e) {
      st.q = e.target.value.trim(); var D = CACHE[st.k]; if (!D) return;
      var cur = D.maddeler.filter(function (m) { return m.id === st.id; })[0];
      $('idx').innerHTML = idxHTML(D, cur); $('mobidx').innerHTML = idxHTML(D, cur); if (st.q) $('mobwrap').open = true;
    });
    $('seg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) location.hash = '#/oku/' + st.k + '/' + (st.id || '') + '/' + b.dataset.l; });
    $('mobidx').addEventListener('click', function (e) { if (e.target.closest('a')) $('mobwrap').open = false; });
    document.addEventListener('keydown', function (e) {
      if ($('hs-oku').hidden || e.target.closest('input,select,textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
      var a = e.key === 'ArrowRight' ? document.querySelector('.hs-pn a:last-child[href]') : e.key === 'ArrowLeft' ? document.querySelector('.hs-pn a:first-child[href]') : null;
      if (a) location.hash = a.getAttribute('href');
    });
    addEventListener('hashchange', route);
  }

  baglan();
  getJSON('veri/katalog.json').then(function (d) {
    KAT = d; d.kanunlar.forEach(function (k) { KMAP[k.id] = k; });
    $('kanun').innerHTML = d.kanunlar.map(function (k) { return '<option value="' + k.id + '">' + esc(k.ad) + ' (' + fmt(k.madde) + ')</option>'; }).join('');
    renderGenel();
    route();
  }).catch(function () { $('durum').textContent = 'Veri yüklenemedi'; });
})();
