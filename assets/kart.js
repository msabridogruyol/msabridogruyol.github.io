/* 3D kartvizit: imleçle eğilir, tıklayınca (veya Enter/Boşluk) döner. */
(function () {
  var kart = document.getElementById('kart3d');
  if (!kart) return;
  var azHareket = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var kare = null;

  function sifirla() {
    kart.classList.remove('is-egik');
    kart.style.setProperty('--rx', '0deg');
    kart.style.setProperty('--ry', '0deg');
    kart.style.setProperty('--parla', '0');
  }

  function cevir() {
    var cevrik = kart.classList.toggle('is-cevrik');
    kart.setAttribute('aria-pressed', cevrik ? 'true' : 'false');
  }

  if (!azHareket) {
    kart.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = kart.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      if (kare) cancelAnimationFrame(kare);
      kare = requestAnimationFrame(function () {
        kart.classList.add('is-egik');
        kart.style.setProperty('--rx', ((0.5 - y) * 14).toFixed(2) + 'deg');
        kart.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(2) + 'deg');
        kart.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
        kart.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
        kart.style.setProperty('--parla', '.8');
      });
    });
    kart.addEventListener('pointerleave', sifirla);
  }

  kart.addEventListener('click', function () {
    // Dönüş eğimle karışmasın diye önce yumuşak geçişe dön
    kart.classList.remove('is-egik');
    cevir();
  });
})();
