/*! © 2027 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    MP3 kodlama işçisi: ses ayrı bir iş parçacığında kodlanır, sayfa donmaz. Kodlayıcı: lamejs (LGPL-3.0). */
/* global lamejs */
importScripts('lame.min.js');

function int16(f) {
  var o = new Int16Array(f.length);
  for (var i = 0; i < f.length; i++) { var s = f[i] < -1 ? -1 : f[i] > 1 ? 1 : f[i]; o[i] = s < 0 ? s * 0x8000 : s * 0x7FFF; }
  return o;
}

self.onmessage = function (e) {
  var m = e.data;
  try {
    var sol = int16(m.sol), sag = m.sag ? int16(m.sag) : null, kanal = sag ? 2 : 1;
    var enc = new lamejs.Mp3Encoder(kanal, m.hiz, m.kbps), parca = 1152 * 20, cikti = [], n = sol.length, son = 0;
    for (var i = 0; i < n; i += parca) {
      var b = kanal === 2 ? enc.encodeBuffer(sol.subarray(i, i + parca), sag.subarray(i, i + parca)) : enc.encodeBuffer(sol.subarray(i, i + parca));
      if (b.length) cikti.push(new Uint8Array(b.buffer, b.byteOffset, b.length).slice());
      var o = i / n; if (o - son > 0.02) { son = o; self.postMessage({ ilerleme: o }); }
    }
    var f = enc.flush(); if (f.length) cikti.push(new Uint8Array(f.buffer, f.byteOffset, f.length).slice());
    var blob = new Blob(cikti, { type: 'audio/mpeg' });
    self.postMessage({ ok: true, blob: blob });
  } catch (err) { self.postMessage({ ok: false, hata: String(err && err.message || err) }); }
};
