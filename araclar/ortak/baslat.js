/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    Araçları tarayıcıda çalıştırır: Python (Pyodide) + Streamlit arayüzü (stlite). Veriler cihazdan çıkmaz. */
(function () {
  'use strict';
  var STLITE = 'https://cdn.jsdelivr.net/npm/@stlite/browser@1.16.0/build/';
  var TEMA = {
    'theme.base': 'dark',
    'theme.primaryColor': '#B08D57',
    'theme.backgroundColor': '#0E1526',
    'theme.secondaryBackgroundColor': '#121B30',
    'theme.textColor': '#F3F3F4',
    'client.toolbarMode': 'viewer'
  };

  function mutlak(yol) { return new URL(yol, document.baseURI).href; }

  function baslat(kutu) {
    var cfg = JSON.parse(kutu.getAttribute('data-arac'));
    var sahne = kutu.querySelector('.a-sahne');
    var durum = kutu.querySelector('.a-durum');
    var dugme = kutu.querySelector('.a-baslat');
    dugme.disabled = true;
    kutu.classList.add('is-yukleniyor');
    var t0 = Date.now(), asama = 'Python ortamı tarayıcınıza yükleniyor';
    function sure() { return Math.round((Date.now() - t0) / 1000); }
    var perde = document.createElement('div');
    perde.className = 'a-perde'; perde.setAttribute('role', 'status'); perde.setAttribute('aria-live', 'polite');
    kutu.appendChild(perde);
    function yaz() {
      perde.style.top = sahne.offsetTop + 'px'; perde.style.height = (sahne.offsetHeight || 0) + 'px';
      durum.textContent = asama + '… ' + sure() + ' sn. İlk açılış 30–60 saniye sürebilir; sonraki açılışlar daha hızlıdır.';
      perde.innerHTML = '<span class="a-perde__donen" aria-hidden="true"></span><strong>' + asama + '…</strong><span>' + sure() + ' sn · İlk açılış 30–60 saniye sürebilir.</span>';
    }
    yaz();
    var sayac = setInterval(yaz, 1000);
    function hazir() {
      clearInterval(sayac);
      if (perde.parentNode) perde.parentNode.removeChild(perde);
      kutu.classList.remove('is-yukleniyor');
      durum.textContent = 'Araç hazır (' + sure() + ' sn). Veri bölümünden dosyanızı yükleyebilir ya da örnek veriyle deneyebilirsiniz.';
      setTimeout(function () { durum.textContent = ''; }, 15000);
    }

    if (!document.querySelector('link[data-stlite]')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = STLITE + 'stlite.css'; l.setAttribute('data-stlite', '');
      document.head.appendChild(l);
    }
    var files = {};
    Object.keys(cfg.dosyalar).forEach(function (ad) { files[ad] = { url: mutlak(cfg.dosyalar[ad]) }; });
    var gereksinim = cfg.gereksinim.map(function (g) { return /\.whl$/.test(g) ? mutlak(g) : g; });

    import(STLITE + 'stlite.js').then(function (m) {
      sahne.hidden = false;
      kutu.classList.add('is-acik');
      m.mount({
        entrypoint: cfg.giris,
        requirements: gereksinim,
        files: files,
        streamlitConfig: TEMA,
        disableModuleAutoLoadToasts: true,
        disableProgressToasts: true
      }, sahne);
      asama = 'Python paketleri kuruluyor';
      yaz();
      // Uygulamanın ilk içeriği çizildiğinde hazır say
      var gozcu = new MutationObserver(function () {
        if (sahne.querySelector('[data-testid="stSidebar"], [data-testid="stMarkdownContainer"]')) { gozcu.disconnect(); hazir(); }
      });
      gozcu.observe(sahne, { childList: true, subtree: true });
      setTimeout(function () { gozcu.disconnect(); if (kutu.classList.contains('is-yukleniyor')) hazir(); }, 180000);
      sahne.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function () {
      clearInterval(sayac);
      if (perde.parentNode) perde.parentNode.removeChild(perde);
      kutu.classList.remove('is-yukleniyor');
      dugme.disabled = false;
      durum.textContent = 'Araç yüklenemedi. İnternet bağlantınızı kontrol edip yeniden deneyin; kurumsal ağlarda cdn.jsdelivr.net erişimi kapalı olabilir.';
    });
  }

  document.querySelectorAll('[data-arac]').forEach(function (kutu) {
    var d = kutu.querySelector('.a-baslat');
    d.addEventListener('click', function () { baslat(kutu); });
    if (location.hash === '#baslat') baslat(kutu);
  });
})();
