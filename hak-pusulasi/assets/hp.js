/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Hak Pusulası: kanunların çocuk, genç ve yetişkin için sade anlatımı.
   Veri: veri/dizin.json (kanunlar, konular), veri/arama.json (arama dizini), veri/<kanun>.json (maddeler).
   Yönlendirme: #/  #/kanunlar  #/k/<kanun>  #/k/<kanun>/<madde>  #/konular  #/konu/<id>  #/ara?q=  #/hakkinda  #/pdf/<kanun>/<seviye> */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var G = $('gorunum');
  var SURUM = (function () { var s = document.querySelector('script[src*="hp.js"]'); var m = s && /v=(\w+)/.exec(s.src); return m ? m[1] : '1'; })();
  var SITE = 'msabridogruyol.com/hak-pusulasi';
  var ST = { dizin: null, arama: null, kanun: {}, bekleyen: {} };
  var SEV = {
    cocuk: { ad: 'Çocuk', yas: '8–12 yaş', ikon: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>' },
    genc: { ad: 'Genç', yas: '13–17 yaş', ikon: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/><path d="M9 7h6M9 10.5h4"/>' },
    yetiskin: { ad: 'Yetişkin', yas: '18 yaş ve üzeri', ikon: '<path d="M12 3v18M7 21h10"/><path d="M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>' }
  };
  function sevIkon(k) { return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SEV[k].ikon + '</svg>'; }
  var SEV_SIRA = ['cocuk', 'genc', 'yetiskin'];
  var DURUM = { mulga: 'Yürürlükten kaldırıldı', iptal: 'İptal edildi', kismen_iptal: 'Kısmen iptal edildi', gecici_etkisini_yitirdi: 'Geçici madde, uygulaması bitti' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kucuk(s) { return String(s || '').replace(/I/g, 'ı').replace(/İ/g, 'i').toLocaleLowerCase('tr'); }
  function sade(s) { return kucuk(s).replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u').replace(/[^a-z0-9çğıöşü\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
  // Rehberde seçilen konu ve durum (ör. aile içi şiddet) hassas bilgi sayılabilir: istatistiğe yalnızca "rehber" yazılır
  function gizle(t) { return String(t || '').replace(/#\/rehber\/[^\s]*/g, '#/rehber'); }
  function olay(tur, etiket) { try { if (window.SiteTrack) window.SiteTrack.olay(tur, gizle(etiket), gizle(location.hash || '#/')); } catch (e) {} }
  function seviye() { try { return localStorage.getItem('hp-seviye') || 'genc'; } catch (e) { return 'genc'; } }
  function seviyeYaz(s) { try { localStorage.setItem('hp-seviye', s); } catch (e) {} }
  function tarihYaz(t) { if (!t) return ''; var d = new Date(t + 'T12:00:00'); return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); }

  function json(yol) {
    return fetch(yol + '?v=' + SURUM).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function dizin() { return ST.dizin ? Promise.resolve(ST.dizin) : json('veri/dizin.json').then(function (d) { ST.dizin = d; d.byId = {}; d.kanunlar.forEach(function (k) { d.byId[k.id] = k; }); return d; }); }
  function kanun(kid) {
    if (ST.kanun[kid]) return Promise.resolve(ST.kanun[kid]);
    if (ST.bekleyen[kid]) return ST.bekleyen[kid];
    return (ST.bekleyen[kid] = json('veri/' + kid + '.json').then(function (d) {
      d.byId = {}; d.maddeler.forEach(function (m, i) { m.i = i; d.byId[m.id] = m; });
      ST.kanun[kid] = d; delete ST.bekleyen[kid]; return d;
    }));
  }
  /* Sözlük: zor kelimeler tıklanınca sade açıklama */
  var HARF = 'a-zçğıöşüâîû';
  function sozluk() {
    if (ST.sozluk) return Promise.resolve(ST.sozluk);
    return json('veri/sozluk.json').then(function (l) {
      l.forEach(function (e) {
        var p = e.k.map(function (x) { return rxKac(x) + '[' + HARF + ']*'; }).concat(e.e.map(function (x) { return rxKac(x) + '(?![' + HARF + '])'; }));
        e.rx = new RegExp('(^|[^' + HARF + '])(' + p.join('|') + ')', 'g');
      });
      return (ST.sozluk = l);
    }).catch(function () { return (ST.sozluk = []); });
  }
  function rxKac(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function kucukTR(t) { return t.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase(); }
  var TERIM_SAYFA = {};
  function terimli(t) {
    t = String(t || ''); var l = ST.sozluk; if (!l || !l.length) return esc(t);
    var low = kucukTR(t), aday = [];
    if (low.length !== t.length) return esc(t);
    l.forEach(function (e, i) {
      if (TERIM_SAYFA[i]) return; e.rx.lastIndex = 0; var m = e.rx.exec(low);
      if (m) aday.push({ s: m.index + m[1].length, e: m.index + m[0].length, i: i });
    });
    aday.sort(function (a, b) { return a.s - b.s || (b.e - b.s) - (a.e - a.s); });
    var out = '', son = 0;
    aday.forEach(function (a) {
      if (a.s < son || TERIM_SAYFA[a.i]) return;
      TERIM_SAYFA[a.i] = 1;
      out += esc(t.slice(son, a.s)) + '<button type="button" class="hp-terim" data-terim="' + a.i + '" aria-expanded="false">' + esc(t.slice(a.s, a.e)) + '</button>';
      son = a.e;
    });
    return out + esc(t.slice(son));
  }
  var terimPop = null;
  function terimKapat() { if (terimPop) { terimPop.remove(); terimPop = null; document.querySelectorAll('.hp-terim[aria-expanded="true"]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); }); } }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.hp-terim');
    if (!b) { if (terimPop && !e.target.closest('.hp-terim-pop')) terimKapat(); return; }
    var acik = b.getAttribute('aria-expanded') === 'true'; terimKapat(); if (acik) return;
    var t = ST.sozluk[+b.dataset.terim]; if (!t) return;
    terimPop = document.createElement('div'); terimPop.className = 'hp-terim-pop'; terimPop.setAttribute('role', 'dialog'); terimPop.setAttribute('aria-label', t.t);
    terimPop.innerHTML = '<button type="button" class="hp-terim-pop__x" aria-label="Kapat">×</button><b>' + esc(t.t) + '</b><p>' + esc(t.a) + '</p><a href="#/ara?q=' + encodeURIComponent(t.t) + '">Bu kelimenin geçtiği maddeler</a>';
    document.body.appendChild(terimPop); b.setAttribute('aria-expanded', 'true');
    var r = b.getBoundingClientRect(), w = terimPop.offsetWidth, x = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12);
    var y = r.bottom + 10; if (y + terimPop.offsetHeight > innerHeight - 10 && r.top > terimPop.offsetHeight + 20) { y = r.top - terimPop.offsetHeight - 10; terimPop.classList.add('ust'); }
    terimPop.style.left = (x + scrollX) + 'px'; terimPop.style.top = (y + scrollY) + 'px';
    terimPop.style.setProperty('--ok', (r.left + r.width / 2 - x) + 'px');
    terimPop.querySelector('.hp-terim-pop__x').addEventListener('click', terimKapat);
    olay('click', 'Sözlük: ' + t.t);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') terimKapat(); });
  addEventListener('hashchange', terimKapat);

  /* Haftalık mevzuat takibinde değişen ya da kaldırılan maddeler: sayfada uyarı gösterilir */
  function takip() {
    if (ST.takip) return Promise.resolve(ST.takip);
    return fetch('veri/takip.json?g=' + new Date().toISOString().slice(0, 10)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (t) {
      var o = {}; (t.kanunlar || []).forEach(function (k) { (k.degisen || []).forEach(function (x) { o[String(x.id).toLowerCase()] = 1; }); (k.kaldirilan || []).forEach(function (id) { o[String(id).toLowerCase()] = 1; }); });
      o.tarih = t.tarih ? String(t.tarih).slice(0, 10) : null; return (ST.takip = o);
    }).catch(function () { return (ST.takip = {}); });
  }
  function arama() { return ST.arama ? Promise.resolve(ST.arama) : json('veri/arama.json').then(function (a) { ST.arama = a.map(function (x) { return { k: x[0], id: x[1], no: x[2], b: x[3], kv: x[4], s: sade(x[3] + ' ' + x[4]) }; }); return ST.arama; }); }

  /* Madde kimliği ↔ adres: tck-m81 → #/k/tck/m81 */
  function mLink(id) { var i = id.indexOf('-'); return '#/k/' + id.slice(0, i) + '/' + id.slice(i + 1); }
  function mNo(m) { return m.tur === 'baslangic' ? 'Başlangıç' : m.tur === 'madde' ? 'Madde ' + m.no : m.no.replace(/^(Geçici|Ek)\s*/, function (x) { return x.trim() + ' Madde '; }).replace(/Madde\s+Madde/, 'Madde'); }
  function mKisaNo(m) { return m.tur === 'baslangic' ? 'Baş.' : m.tur === 'madde' ? m.no : m.no.replace('Geçici ', 'G.').replace('Ek ', 'Ek '); }
  function kunye(k) { return (k.no ? k.no + ' sayılı ' : '') + k.ad; }
  function mulgaMi(m) { return m.yururluk && (m.yururluk.durum === 'mulga' || m.yururluk.durum === 'iptal'); }

  /* Metin içindeki fıkra ve bentleri paragraflara çevirir */
  function resmiHtml(m, cls) {
    return (m.metin || []).map(function (f) { var b = /^([a-zçğıöşü]{1,2}|\d{1,2})\)\s/.test(f) && !/^\(\d+\)/.test(f); return '<p' + (b ? ' class="bent"' : '') + '>' + esc(f) + '</p>'; }).join('');
  }

  var IKON = {
    agac: '<circle cx="12" cy="5" r="2.5"/><circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/><path d="M12 7.5V12M12 12H5.5v3.5M12 12h6.5v3.5"/>',
    kisi: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
    para: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>',
    bina: '<path d="M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10"/><path d="M2 10h20L12 3z"/>',
    kalkan: '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    ekran: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M10 9.5l2 2 3-3.5"/>',
    ev: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9.5 21v-6h5v6"/>',
    canta: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M3 13h18"/>',
    sepet: '<path d="M5 7h14l-1.5 13h-11z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
    terazi: '<path d="M12 3v17M7.5 20.5h9M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
    anahtar: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
    kitap: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
    bilgi: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    ornek: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
    neden: '<path d="M12 2l3 6.5 7 1-5 5 1.2 7-6.2-3.3L5.8 21.5 7 14.5l-5-5 7-1z"/>',
    resmi: '<path d="M7 3h10l4 4v14H7z"/><path d="M17 3v4h4M10 11h8M10 15h8M10 19h5"/><path d="M3 7v14h4"/>'
  };
  function ikon(ad, b) { return '<svg viewBox="0 0 24 24" width="' + (b || 24) + '" height="' + (b || 24) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IKON[ad] || IKON.kitap) + '</svg>'; }
  var BILGE = '<svg viewBox="0 0 60 64" aria-hidden="true"><ellipse cx="30" cy="38" rx="22" ry="24" fill="#7D1D33"/><path d="M10 22 L14 8 L22 18 Z M50 22 L46 8 L38 18 Z" fill="#7D1D33"/><ellipse cx="30" cy="44" rx="13" ry="15" fill="#FFF3D6"/><circle cx="21" cy="28" r="8" fill="#fff"/><circle cx="39" cy="28" r="8" fill="#fff"/><circle cx="22.5" cy="29" r="3.6" fill="#14183A"/><circle cx="37.5" cy="29" r="3.6" fill="#14183A"/><circle cx="23.6" cy="27.8" r="1.1" fill="#fff"/><circle cx="38.6" cy="27.8" r="1.1" fill="#fff"/><path d="M27 35 L33 35 L30 40 Z" fill="#FFB020"/><path d="M22 48 q2 2 4 0 M28 52 q2 2 4 0 M34 48 q2 2 4 0" stroke="#7D1D33" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M13 58 h8 M39 58 h8" stroke="#FFB020" stroke-width="2.6" stroke-linecap="round"/></svg>';
  var UYARI_IKON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.5"/></svg>';
  function uyari(d) {
    return '<p class="hp-uyari" role="note">' + UYARI_IKON + '<span><b>Bilgilendirme amaçlıdır, hukuki danışmanlık değildir.</b> Sade anlatımlar resmî metni anlamayı kolaylaştırmak için yazılmıştır; uyuşmazlık hâlinde resmî metin esastır. Kanun metinleri ' + esc(tarihYaz(d && d.metin_tarihi || '2026-12-02')) + ' tarihinde mevzuat.gov.tr\'de yayımlanan güncel hâline göredir. Kendi durumunuz için bir avukata ya da baroların adli yardım bürolarına danışın.</span></p>';
  }
  function yukleniyor(v) { $('yukleyici').hidden = !v; }
  function baslik(t) { document.title = t ? t + ' | Hak Pusulası' : 'Hak Pusulası | Kanunlar her yaşa sade bir dille'; }
  function hata(e) { console.error(e); G.innerHTML = '<div class="wrap hp-sayfa"><div class="hp-bos"><h1 class="hp-h2">Sayfa yüklenemedi</h1><p>Bağlantınızı kontrol edip sayfayı yenileyin.</p><p style="margin-top:1rem"><a class="hp-link" href="#/">Ana sayfaya dön</a></p></div></div>'; yukleniyor(false); }

  /* ---------------- Seviye seçici ---------------- */
  function seviyeKartlari() {
    var s = seviye(), A = { cocuk: 'Kısa özet ve Bilge\'nin anlattığı bir hikâye.', genc: 'Açıklama, okul ve sosyal medyadan örnek, neden önemli olduğu.', yetiskin: 'Bütün fıkraları kapsayan özet, günlük hayattan örnek ve resmî metin.' };
    return '<div class="hp-seviyeler" role="group" aria-label="Okuma seviyesi">' + SEV_SIRA.map(function (k) {
      return '<button type="button" class="hp-sev hp-sev--' + k + '" data-sev="' + k + '" aria-pressed="' + (s === k) + '"><span class="hp-sev__ust"><span class="hp-sev__ico">' + sevIkon(k) + '</span><span><small>' + SEV[k].yas + '</small><b>' + SEV[k].ad + '</b></span></span><span class="hp-sev__d">' + A[k] + '</span><span class="hp-sev__durum">' + (s === k ? 'Seçili seviye' : 'Bu seviyeyi seç') + '</span></button>';
    }).join('') + '</div>';
  }
  function seviyeSekme(s) {
    return '<div class="hp-sekme" role="tablist" aria-label="Okuma seviyesi">' + SEV_SIRA.map(function (k) {
      return '<button type="button" role="tab" class="hp-sev--' + k + '" data-sev="' + k + '" aria-selected="' + (s === k) + '">' + sevIkon(k) + '<span>' + SEV[k].ad + '</span></button>';
    }).join('') + '</div>';
  }
  G.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sev]'); if (!b) return;
    seviyeYaz(b.dataset.sev); olay('click', 'Seviye: ' + b.dataset.sev); route(true);
  });

  /* ---------------- Ana sayfa ---------------- */
  function kanunKart(k) {
    return '<a class="hp-kanun" href="#/k/' + k.id + '" style="--k:' + esc(k.renk && k.renk.vurgu || '#7D1D33') + '" data-track="Kanun kartı: ' + esc(k.kisa) + '"><span class="hp-kanun__ico" aria-hidden="true">' + kanunIkon(k.id) + '</span><small>' + esc(k.no ? k.no + ' sayılı' : '') + '</small><b>' + esc(k.ad) + '</b><span>' + esc(k.aciklama) + '</span><em><span>' + k.madde + ' madde</span><i aria-hidden="true">→</i></em></a>';
  }
  function konuKart(t) {
    var renk = { haklarim: '#7D1D33', internet: '#5338C2', aile: '#C8102E', calisma: '#B4470F', alisveris: '#0D7680', polis: '#3F5F7F', kira: '#7B4B22' }[t.id] || '#7D1D33';
    return '<a class="hp-konu" href="#/konu/' + t.id + '" style="--r:' + renk + '" data-track="Konu: ' + esc(t.ad) + '"><span class="hp-konu__ico">' + ikon(t.ikon, 26) + '</span><span class="hp-konu__m"><b>' + esc(t.ad) + '</b><span>' + esc(t.aciklama) + '</span></span><small><span>' + t.maddeler.length + ' madde</span><i aria-hidden="true">→</i></small></a>';
  }
  function tarihTR(t) { try { return new Date(t + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return t; } }
  /* Kanun sekmeleri (Veri Köprüsü'ndeki tema sekmeleri gibi) ve üst şerit rengi */
  var KANUN_IKON = {
    anayasa: '<path d="M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10"/><path d="M2 10h20L12 3z"/>',
    kvkk: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/><path d="M12 14.5v2.5"/>',
    tkhk: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h3l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.5-1.1L21 7.5H6.4"/>',
    is: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2"/><path d="M3 12.5h18"/>',
    tmk: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M12 17.5s-3-1.8-3-3.8a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 2-3 3.8-3 3.8z"/>',
    tck: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z"/>',
    kabahatler: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.5h.01"/>',
    cmk: '<path d="m13 5.5-6 6 6 6 6-6z"/><path d="m16 2.5 6 6M10 8.5l6 6"/><path d="m7 17.5-4 3.5"/>',
    tbk: '<path d="M14.5 3H6.5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14.5 3v5h5"/><path d="M8 13h8M8 16.5h5"/>',
    ssgss: '<path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9z"/><path d="M12 12v6.5a2 2 0 0 1-4 0"/>',
    hmk: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>',
    iyuk: '<path d="M4 21V9l8-5 8 5v12"/><path d="M2.5 21h19M9 21v-6h6v6"/>',
    iik: '<path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2z"/><path d="M9 7.5h6M9 11h6M9 14.5h3.5"/>',
    ttk: '<path d="M3 9.5 4.5 4h15L21 9.5"/><path d="M3 9.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M4.5 12v8.5h15V12M10 20.5v-5h4v5"/>'
  };
  function kanunIkon(id) { return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (KANUN_IKON[id] || '<path d="M12 3v18"/>') + '</svg>'; }
  var SEKME_AD = { kabahatler: 'Kabahatler', ssgss: 'Sosyal Sigorta' };
  var sekmeKur = false;
  function sekmeler(d, kid) {
    var n = $('sekmeler'); if (!n) return;
    if (!sekmeKur) {
      n.innerHTML = d.kanunlar.map(function (k) {
        var r = k.renk || {};
        return '<a class="hp-ktab" href="#/k/' + k.id + '" data-kid="' + k.id + '" title="' + esc(k.ad) + '" style="--c:' + esc(r.vurgu || '#7D1D33') + ';--c-koyu:' + esc(r.vurgu_koyu_mod || r.vurgu || '#F08A9C') + '" data-track="Sekme: ' + esc(k.kisa) + '"><span class="hp-ktab__ico" aria-hidden="true">' + kanunIkon(k.id) + '</span><span class="hp-ktab__ad">' + esc(SEKME_AD[k.id] || k.kisa) + '</span></a>';
      }).join('');
      sekmeKur = true;
    }
    var akt = null;
    n.querySelectorAll('.hp-ktab').forEach(function (a) { var on = a.dataset.kid === kid; if (on) { a.setAttribute('aria-current', 'page'); akt = a; } else a.removeAttribute('aria-current'); });
    var k = kid && d.kanunlar.filter(function (x) { return x.id === kid; })[0];
    var r = k && k.renk, bs = document.body.style;
    document.body.classList.toggle('hp-kanun-mod', !!r);
    [['--k-vurgu', r && r.vurgu], ['--k-koyu', r && (r.vurgu_koyu_mod || r.vurgu)], ['--k-zemin', r && r.acik_zemin], ['--k-zemin-koyu', r && r.koyu_zemin], ['--k-derin', r && (r.derin || r.vurgu)]]
      .forEach(function (x) { if (x[1]) bs.setProperty(x[0], x[1]); else bs.removeProperty(x[0]); });
    if (akt) { var ar = akt.getBoundingClientRect(), nr = n.getBoundingClientRect(); if (ar.left < nr.left || ar.right > nr.right) n.scrollLeft += ar.left - nr.left - 40; }
  }
  function anaSayfa(d) {
    baslik('');
    G.innerHTML = '<div class="wrap">' +
      '<section class="hp-giris"><div class="hp-giris__txt"><div class="hp-marka">' +
        '<img class="acik" src="assets/img/amblem.webp" alt="" width="240" height="240"><img class="koyu" src="assets/img/amblem-beyaz.webp" alt="" width="240" height="240">' +
        '<div><p class="status">Haklarını sade bir dille öğren</p><h1>Hak Pusulası</h1></div></div>' +
      '<p class="hp-alt">Türkiye\'nin temel kanunlarını madde madde anlatır. Her madde çocuk, genç ve yetişkin için ayrı yazıldı; hepsinde günlük hayattan bir örnek ve resmî metin var.</p>' +
      '<form class="hp-ara" role="search" id="ana-ara"><label class="sr" for="ana-q">Madde ya da konu ara</label><input id="ana-q" type="search" placeholder="Ara: kira artışı, gözaltı, kişisel veri, TCK 81…" autocomplete="off"><button class="btn" type="submit">Ara</button></form></div>' +
      '<dl class="hp-olgular"><div><dt>Kanun</dt><dd>' + d.kanunlar.length + '</dd></div><div><dt>Madde</dt><dd>' + d.toplam.toLocaleString('tr-TR') + '</dd></div><div><dt>Okuma seviyesi</dt><dd>3</dd></div><div><dt>Resmî metin</dt><dd>' + tarihTR(d.metin_tarihi) + '</dd></div></dl></section>' +
      '<section class="hp-bolum" aria-labelledby="h-konu"><div class="hp-bolum__bas"><div><h2 class="hp-h2" id="h-konu">Hayatın içinden</h2><p class="hp-alt">Kanunun adını bilmen gerekmez; durumunu seç, ilgili maddeler gelsin.</p></div><a class="hp-link" href="#/konular">Bütün konular</a></div><div class="hp-konular">' + d.konular.map(konuKart).join('') + '</div></section>' +
      '<a class="hp-rcagri" href="#/rehber"><span class="hp-rcagri__ico" aria-hidden="true">' + ikon('kalkan', 30) + '</span><span><b>Başına bir şey mi geldi?</b><span>Durumunu seç; kanunun ne dediğini, ilgili maddeleri ve destek alabileceğin kurumları göstereyim.</span></span><span class="hp-rcagri__ok" aria-hidden="true">Rehberi aç →</span></a>' +
      '<section class="hp-bolum" aria-labelledby="h-kanun"><div class="hp-bolum__bas"><div><h2 class="hp-h2" id="h-kanun">Kanunlar</h2><p class="hp-alt">Her kanun kendi düzeninde, kısım ve bölümleriyle; istersen PDF olarak indir.</p></div></div><div class="hp-kanunlar">' + d.kanunlar.map(kanunKart).join('') + '</div></section>' +
      '<section class="hp-bolum" aria-labelledby="h-sev"><div class="hp-bolum__bas"><div><h2 class="hp-h2" id="h-sev">Kaç yaşındasın?</h2><p class="hp-alt">Seçtiğin seviye bütün sayfalarda hatırlanır; istediğin zaman değiştirebilirsin.</p></div></div>' + seviyeKartlari() + '</section>' +
      '<section class="hp-bolum">' + uyari(d) + '</section></div>';
    $('ana-ara').addEventListener('submit', function (e) { e.preventDefault(); location.hash = '#/ara?q=' + encodeURIComponent($('ana-q').value.trim()); });
  }
  function kanunlarSayfa(d) {
    baslik('Kanunlar');
    G.innerHTML = '<div class="wrap hp-sayfa"><nav class="hp-ust" aria-label="Konum"><a href="#/">Hak Pusulası</a><span aria-hidden="true">/</span><span>Kanunlar</span></nav><h1 class="hp-h1">Kanunlar</h1><p class="hp-alt">14 temel kanunun bütün maddeleri; yürürlükten kaldırılan maddeler de kısa bir notla yerinde duruyor.</p><div class="hp-kanunlar" style="margin-top:1.6rem">' + d.kanunlar.map(kanunKart).join('') + '</div><div class="hp-bolum">' + uyari(d) + '</div></div>';
  }
  function konularSayfa(d) {
    baslik('Hayatın içinden');
    G.innerHTML = '<div class="wrap hp-sayfa"><nav class="hp-ust" aria-label="Konum"><a href="#/">Hak Pusulası</a><span aria-hidden="true">/</span><span>Hayatın içinden</span></nav><h1 class="hp-h1">Hayatın içinden</h1><p class="hp-alt">Günlük hayatta en sık karşılaşılan durumlar ve ilgili kanun maddeleri.</p><div class="hp-konular" style="margin-top:1.6rem">' + d.konular.map(konuKart).join('') + '</div></div>';
  }

  /* Seviyeye göre kısa özet (listelerde kullanılır) */
  function kisaOzet(m, s) {
    var x = m[s] || m.genc || m.yetiskin || {};
    var t = x.ozet || x.aciklama || '';
    return t.length > 230 ? t.slice(0, 225).replace(/\s+\S*$/, '') + '…' : t;
  }

  function konuSayfa(d, id) {
    var t = d.konular.filter(function (x) { return x.id === id; })[0];
    if (!t) return bulunamadi();
    baslik(t.ad);
    var kids = []; t.maddeler.forEach(function (mid) { var k = mid.slice(0, mid.indexOf('-')); if (kids.indexOf(k) < 0) kids.push(k); });
    yukleniyor(true);
    return Promise.all(kids.map(kanun)).then(function () {
      var s = seviye();
      G.innerHTML = '<div class="wrap hp-sayfa"><nav class="hp-ust" aria-label="Konum"><a href="#/">Hak Pusulası</a><span aria-hidden="true">/</span><a href="#/konular">Hayatın içinden</a><span aria-hidden="true">/</span><span>' + esc(t.ad) + '</span></nav>' +
        '<div class="hp-kbas" style="--k:#7D1D33"><div><h1 class="hp-h1">' + esc(t.ad) + '</h1><p class="hp-alt">' + esc(t.aciklama) + '</p></div><div class="hp-kbas__arac">' + seviyeSekme(s) + '</div></div>' +
        '<div class="hp-sonuclar" style="margin-top:1.6rem">' + t.maddeler.map(function (mid) {
          var k = mid.slice(0, mid.indexOf('-')), kd = ST.kanun[k], m = kd.byId[mid]; if (!m) return '';
          return '<a class="hp-sonuc" href="' + mLink(mid) + '"><small>' + esc(kd.kanun.kisa) + ' · ' + esc(mNo(m)) + '</small><b>' + esc(m.baslik) + '</b><p>' + esc(kisaOzet(m, s)) + '</p></a>';
        }).join('') + '</div><div class="hp-bolum">' + uyari(d) + '</div></div>';
      yukleniyor(false);
    });
  }

  /* ---------------- Kanun sayfası ---------------- */
  function agac(ms) {
    // Maddeleri yapı yoluna (kitap/kısım/bölüm) göre iç içe gruplar; ardışık aynı yol aynı gruba girer
    var kok = { alt: [], ms: [] };
    ms.forEach(function (m) {
      var d = kok;
      (m.yapi || []).forEach(function (ad) {
        var son = d.alt[d.alt.length - 1];
        if (!son || son.ad !== ad) { son = { ad: ad, alt: [], ms: [] }; d.alt.push(son); }
        d = son;
      });
      d.ms.push(m);
    });
    return kok;
  }
  function grupSay(g) { return g.ms.length + g.alt.reduce(function (a, x) { return a + grupSay(x); }, 0); }
  function mListe(ms) {
    return ms.length ? '<div class="hp-mlist">' + ms.map(function (m) {
      var e = mulgaMi(m) ? '<span class="hp-etiket hp-etiket--mulga">' + DURUM[m.yururluk.durum] + '</span>' : '';
      return '<a href="' + mLink(m.id) + '"' + (mulgaMi(m) ? ' class="is-mulga"' : '') + '><b>' + esc(mKisaNo(m)) + '</b><span>' + esc(m.baslik || mNo(m)) + '</span>' + e + '</a>';
    }).join('') + '</div>' : '';
  }
  function grupHtml(g, acik) {
    // Bir grupta önce kendi maddeleri, sonra alt grupları gelir (kanun düzeni böyle)
    return '<details class="hp-grup"' + (acik ? ' open' : '') + '><summary><span>' + esc(g.ad) + '</span><small>' + grupSay(g) + ' madde</small></summary>' + mListe(g.ms) + g.alt.map(function (x) { return grupHtml(x, false); }).join('') + '</details>';
  }
  function kanunSayfa(d, kid) {
    if (!d.byId[kid]) return bulunamadi();
    yukleniyor(true);
    return kanun(kid).then(function (kd) {
      var k = kd.kanun, s = seviye(), a = agac(kd.maddeler);
      baslik(k.ad);
      G.innerHTML = '<div class="wrap hp-sayfa"><nav class="hp-ust" aria-label="Konum"><a href="#/">Hak Pusulası</a><span aria-hidden="true">/</span><a href="#/kanunlar">Kanunlar</a><span aria-hidden="true">/</span><span>' + esc(k.kisa) + '</span></nav>' +
        '<div class="hp-kbas" style="--k:' + esc(k.renk.vurgu || '#7D1D33') + '"><div><small class="hp-etiket hp-etiket--hp">' + esc(k.no ? k.no + ' sayılı' : '') + ' · ' + kd.maddeler.length + ' madde</small><h1 class="hp-h1" style="margin-top:.6rem">' + esc(k.ad) + '</h1><p class="hp-alt">' + esc(k.aciklama) + ' Resmî metin: ' + esc(tarihYaz(k.metin_tarihi)) + ', <a class="hp-link" href="' + esc(k.kaynak) + '" target="_blank" rel="noopener">mevzuat.gov.tr</a>.</p></div>' +
        '<div class="hp-kbas__arac">' + seviyeSekme(s) + '<a class="btn btn--sm hp-pdf" href="#/pdf/' + kid + '/' + s + '" data-track="PDF görünümü: ' + esc(k.kisa) + '">' + SEV[s].ad + ' kitabı (PDF)</a></div></div>' +
        '<div class="hp-icerik">' + mListe(a.ms).replace('class="hp-mlist"', 'class="hp-mlist hp-grup" style="border-top:1px solid var(--rule)"') + a.alt.map(function (g, i) { return grupHtml(g, a.alt.length <= 3 && i === 0); }).join('') + '</div>' +
        '<div class="hp-bolum">' + uyari(k) + '</div></div>';
      yukleniyor(false);
    });
  }

  /* ---------------- Madde sayfası ---------------- */
  /* ---------- Çocuk ve genç seviyeleri: canlı, renkli anlatım ---------- */
  function maddeler(t) {
    var out = [];
    cumleler(t).forEach(function (c) { c.split(/;\s+/).forEach(function (p) { p = p.trim(); if (!p) return; p = p.charAt(0).toLocaleUpperCase('tr') + p.slice(1); if (!/[.!?…]$/.test(p)) p += '.'; out.push(p); }); });
    return out;
  }
  function liste(t, cls) { var l = maddeler(t); return l.length > 1 ? '<ul class="' + cls + '">' + l.map(function (x) { return '<li>' + terimli(x) + '</li>'; }).join('') + '</ul>' : '<p class="' + cls + '">' + terimli(t) + '</p>'; }
  function cumleler(t) { return String(t || '').replace(/\s+/g, ' ').trim().replace(/([.!?…])\s+(?=[A-ZÇĞİÖŞÜ"“(])/g, '$1\u0001').split('\u0001').filter(Boolean); }
  var ISIM_DEGIL = /^(Türkiye|Anayasa|Cumhuriyet|Bilge|Kanun|Devlet|Meclis|Türk|Avrupa|İstanbul|Ankara|Birleşik|Krallık|Cumhurbaşkanı|Bakanlık|Mahkeme|Yargıtay|Danıştay|Hakim|Hâkim|Savcı|Polis|Allah|Tanrı|İnternet|Instagram|Okul|Belediye|Sosyal|Genel|Kurul|Millet|Ulus|Atatürk)$/;
  function isimBul(t) {
    var re = /([A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,})(?=['’])/g, m, out = [];
    while ((m = re.exec(t))) if (!ISIM_DEGIL.test(m[1]) && out.indexOf(m[1]) < 0) out.push(m[1]);
    return out;
  }
  function ozet(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
  var TEN = ['#F6D3B3', '#E8B88F', '#C98E62', '#8D5A3B'], SAC = ['#3B2416', '#1F1A17', '#7A4A22', '#C8892F', '#5B3A1E'], GOM = ['#2F80ED', '#EB5757', '#27AE60', '#F2994A', '#9B51E0', '#00A8A8'], ZEM = ['#FFE7A3', '#CDEBFF', '#D7F5DD', '#FFD9E2', '#E6DDFF'];
  function cocukAvatar(ad) {
    var h = ozet(ad || 'çocuk'), ten = TEN[h % 4], sac = SAC[(h >> 3) % 5], gom = GOM[(h >> 6) % 6], zem = ZEM[(h >> 9) % 5], tip = (h >> 12) % 3;
    var sacYol = tip === 0 ? '<path d="M21 37c0-14 8-22 19-22s19 8 19 22c-5-7-11-10-19-10s-14 3-19 10z" fill="' + sac + '"/>'
      : tip === 1 ? '<path d="M18 52V36c0-15 9-23 22-23s22 8 22 23v16c-3 3-6 3-7 0V38c-4-7-9-10-15-10s-11 3-15 10v14c-1 3-4 3-7 0z" fill="' + sac + '"/>'
      : '<circle cx="40" cy="12" r="7" fill="' + sac + '"/><path d="M21 37c0-14 8-22 19-22s19 8 19 22c-5-7-11-10-19-10s-14 3-19 10z" fill="' + sac + '"/>';
    return '<svg class="hp-avatar" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40" fill="' + zem + '"/><path d="M14 80c2-14 13-21 26-21s24 7 26 21z" fill="' + gom + '"/>' +
      '<circle cx="40" cy="39" r="19" fill="' + ten + '"/>' + sacYol +
      '<g class="hp-goz"><circle cx="33" cy="40" r="2.4" fill="#1F1A17"/><circle cx="47" cy="40" r="2.4" fill="#1F1A17"/></g>' +
      '<circle cx="29" cy="46" r="2.6" fill="#F28B82" opacity=".45"/><circle cx="51" cy="46" r="2.6" fill="#F28B82" opacity=".45"/>' +
      '<path d="M34 48q6 5 12 0" stroke="#1F1A17" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';
  }
  var BILGE_SON = /(benzer|İşte|işte|Bu yüzden|bu yüzden|Kanun|kanun|Anayasa|madde|hakkı|hakkın|Bu da|Yani|yani)/;
  function cizgiRoman(hikaye, kid) {
    var c = cumleler(hikaye); if (!c.length) return '';
    var n = Math.min(4, c.length), per = Math.ceil(c.length / n), gr = [];
    for (var i = 0; i < c.length; i += per) gr.push(c.slice(i, i + per).join(' '));
    var adlar = isimBul(hikaye);
    return '<section class="hp-roman" aria-label="Bilge\'nin hikâyesi"><h2 class="hp-cbas"><span class="hp-cbas__ico">' + ikon('kitap', 18) + '</span>Bilge anlatıyor</h2><ol class="hp-roman__k">' + gr.map(function (t, j) {
      var son = j === gr.length - 1 && gr.length > 1 && BILGE_SON.test(t);
      var ad = null; for (var a = 0; a < adlar.length; a++) if (t.indexOf(adlar[a]) >= 0) { ad = adlar[a]; break; }
      if (!ad && !son) ad = adlar[j % Math.max(1, adlar.length)] || null;
      var kisi = son ? '<span class="hp-bilge-av">' + BILGE + '</span>' : cocukAvatar(ad || ('k' + kid + j));
      return '<li class="hp-roman__p" style="--i:' + j + '"><span class="hp-roman__no" aria-hidden="true">' + (j + 1) + '</span><span class="hp-roman__dekor" aria-hidden="true">' + kanunIkon(kid) + '</span>' +
        '<div class="hp-roman__kisi">' + kisi + (son ? '<b>Bilge</b>' : ad ? '<b>' + esc(ad) + '</b>' : '') + '</div><p class="hp-roman__m">' + terimli(t) + '</p></li>';
    }).join('') + '</ol></section>';
  }
  function eylemler(m) {
    var say = anladimlar().length, ok = anladimlar().indexOf(m.id) >= 0;
    return '<div class="hp-eylem"><button type="button" class="hp-eylem__b hp-anladim" data-anladim="' + esc(m.id) + '" aria-pressed="' + ok + '"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="currentColor"/></svg><span>' + (ok ? 'Öğrendim' : 'Anladım!') + '</span></button>' +
      '<span class="hp-yildizlar" aria-live="polite"><b id="yildiz-say">' + say + '</b> yıldız topladın</span></div>';
  }
  function anladimlar() { try { return JSON.parse(localStorage.getItem('hp-anladim') || '[]'); } catch (e) { return []; } }
  var HASSAS = /(öldür|intihar|cinsel|istismar|taciz|saldırı|yaralama|işkence|eziyet|uyuşturucu|uyarıcı madde|terör|silah|patlayıcı|kaçırıl|kaçırma|alıkoy|fuhuş|müstehcen|soykırım|insanlığa karşı|insan ticaret|göçmen kaçakçı|organ veya doku|organ ticaret|çocuk düşür|kötü muamele|tehdit|yağma|zehir|ölüme|cenin|kan davası|reşit olmayan)/;
  function hassasMi(m) { return HASSAS.test(kucuk((m.baslik || '') + ' ' + (m.kavramlar || []).join(' '))); }
  function destekKutusu() {
    return '<aside class="hp-destek" role="note"><b>Yalnız değilsin.</b> Sana ya da bir arkadaşına böyle bir şey oluyorsa güvendiğin bir yetişkine anlat. Acil bir tehlikede <a href="tel:112">112</a>\'yi, destek için ücretsiz ve 7/24 açık <a href="tel:183">ALO 183</a>\'ü arayabilirsin.</aside>';
  }
  function seviyeIcerik(m, s, kid) {
    var x = m[s];
    if (!x) return '<div class="hp-kart"><p class="hp-sade">' + (mulgaMi(m) ? 'Bu madde artık yürürlükte olmadığı için çocuk seviyesinde anlatılmadı. Genç ya da yetişkin seviyesinde kısa bir açıklama var.' : 'Bu seviye için anlatım bulunmuyor.') + '</p></div>';
    var hs = hassasMi(m);
    if (s === 'cocuk') return '<section class="hp-ckisa' + (hs ? ' hp-ckisa--sakin' : '') + '"><div class="hp-ckisa__bilge">' + BILGE + '</div><div class="hp-ckisa__balon"><b>Kısaca</b>' + liste(x.ozet, 'hp-ckisa__l') + '</div></section>' +
      (x.hikaye ? (hs ? '<section class="hp-sakin-hikaye"><h2 class="hp-cbas"><span class="hp-cbas__ico">' + ikon('kitap', 18) + '</span>Bilge anlatıyor</h2><p>' + terimli(x.hikaye) + '</p></section>' : cizgiRoman(x.hikaye, kid)) : '') +
      (hs ? destekKutusu() : eylemler(m));
    if (s === 'genc') {
      var c = cumleler(x.aciklama), ilk = c.shift() || '';
      return '<article class="hp-gkart">' +
        '<section class="hp-gbol"><h2 class="hp-gbas"><span>' + ikon('bilgi', 16) + '</span>Bu madde ne diyor?</h2><p class="hp-gkart__ilk">' + terimli(ilk) + '</p>' + (c.length ? liste(c.join(' '), 'hp-gkart__d hp-gkart__l') : '') + '</section>' +
        (x.ornek ? '<section class="hp-gbol"><h2 class="hp-gbas"><span>' + ikon('kitap', 16) + '</span>Örnek</h2><p class="hp-gkart__d hp-gkart__orn">' + terimli(x.ornek) + '</p></section>' : '') +
        (x.neden_onemli ? '<section class="hp-gbol"><h2 class="hp-gbas"><span><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg></span>Neden önemli?</h2><p class="hp-gkart__d">' + terimli(x.neden_onemli) + '</p></section>' : '') +
        (hs ? destekKutusu() : '') + '<footer class="hp-gkart__alt">' + (m.kavramlar && m.kavramlar.length ? '<div class="hp-etiketler">' + m.kavramlar.map(function (k) { return '<a href="#/ara?q=' + encodeURIComponent(k) + '">#' + esc(k) + '</a>'; }).join('') + '</div>' : '<span></span>') + (hs ? '' : eylemler(m)) + '</footer></article>';
    }
    return '<div class="hp-kart"><h2><i>' + ikon('bilgi', 16) + '</i>Sade özet</h2><p class="hp-sade">' + terimli(x.ozet) + '</p>' +
      (x.ornek ? '<div class="hp-orn"><b>Örnek</b><p>' + terimli(x.ornek) + '</p></div>' : '') + '</div>';
  }
  function maddeSayfa(d, kid, mk) {
    yukleniyor(true);
    return Promise.all([kanun(kid), sozluk(), takip()]).then(function (r) {
      var kd = r[0], tk = r[2]; TERIM_SAYFA = {};
      var m = kd.byId[kid + '-' + mk]; if (!m) return bulunamadi();
      var k = kd.kanun, s = seviye(), onc = kd.maddeler[m.i - 1], son = kd.maddeler[m.i + 1];
      baslik(k.kisa + ' ' + mNo(m) + (m.baslik ? ': ' + m.baslik : ''));
      var aramaIfade = (k.no ? k.no + ' sayılı ' : '') + k.ad + ' ' + (m.tur === 'madde' ? m.no + '. madde' : mNo(m));
      var ilgili = (m.iliskili || []).map(function (id) {
        var kk = id.slice(0, id.indexOf('-')), x = ST.kanun[kk] && ST.kanun[kk].byId[id];
        var ad = x ? x.baslik : ''; var no = x ? mKisaNo(x) : id.slice(id.indexOf('-') + 1).replace(/^m/, '');
        return '<a href="' + mLink(id) + '"><b>' + esc((kk !== kid && d.byId[kk] ? d.byId[kk].kisa + ' ' : 'Md. ') + no) + '</b><span>' + esc(ad) + '</span></a>';
      }).join('');
      var yr = m.yururluk || {};
      G.innerHTML = '<div class="wrap hp-sayfa"><nav class="hp-ust" aria-label="Konum"><a href="#/">Hak Pusulası</a><span aria-hidden="true">/</span><a href="#/k/' + kid + '">' + esc(k.kisa) + '</a>' + (m.yapi || []).slice(-1).map(function (y) { return '<span aria-hidden="true">/</span><span>' + esc(y) + '</span>'; }).join('') + '</nav>' +
        '<div class="hp-madde"><article style="--k:' + esc(k.renk.vurgu || '#7D1D33') + '">' +
        '<header class="hp-mbas"><p class="hp-tarih" title="Bu sayfadaki resmî metnin tarihi ve mevzuat.gov.tr ile son otomatik karşılaştırma"><span><b>Resmî metin</b>' + esc(tarihYaz(k.metin_tarihi || d.metin_tarihi)) + '</span>' + (tk.tarih ? '<span><b>Son kontrol</b>' + esc(tarihYaz(tk.tarih)) + '</span>' : '') + '</p><span class="hp-mbas__ico" aria-hidden="true">' + kanunIkon(kid) + '</span><small>' + esc(k.kisa) + ' · ' + esc(mNo(m)) + '</small><h1>' + esc(m.baslik || mNo(m)) + '</h1><p class="hp-kunye">' + esc(kunye(k)) + ' · ' + esc(mNo(m)) + '</p>' +
        '<div class="hp-durum">' + (mulgaMi(m) || yr.durum === 'kismen_iptal' || yr.durum === 'gecici_etkisini_yitirdi' ? '<span class="hp-etiket hp-etiket--mulga">' + esc(DURUM[yr.durum]) + '</span>' : '<span class="hp-etiket">Yürürlükte</span>') + (yr.not ? '<span class="hp-kunye">' + esc(yr.not) + '</span>' : '') + '</div></header>' +
        (tk[String(m.id).toLowerCase()] ? '<p class="hp-degisti" role="note"><b>Bu maddenin resmî metninde değişiklik tespit edildi' + (tk.tarih ? ' (' + esc(tarihYaz(tk.tarih)) + ')' : '') + '.</b> Aşağıdaki sade anlatım henüz güncellenmemiş olabilir; güncel metin için <a href="' + esc(k.kaynak) + '" target="_blank" rel="noopener">mevzuat.gov.tr</a>\'yi esas alın.</p>' : '') +
        '<div class="hp-seviye-sec">' + seviyeSekme(s) + '</div>' + seviyeIcerik(m, s, kid) +
        (m.guncel_not && m.guncel_not.length ? '<aside class="hp-guncel" role="note" aria-label="Güncel bilgi notu"><h2>Güncel bilgi notu</h2><p class="hp-guncel__alt">Bu not kanun maddesinin metninde yer almaz. Başka hükümlere dayanan bilgilendirmedir; hukuki danışmanlık değildir.</p><ul>' + m.guncel_not.map(function (n) { return '<li>' + esc(n.metin) + (n.dayanak ? ' <small>Dayanak: ' + esc(n.dayanak) + '</small>' : '') + '</li>'; }).join('') + '</ul></aside>' : '') +
        '<div class="hp-kart"><h2><i>' + ikon('resmi', 16) + '</i>Resmî metin</h2>' + (s === 'yetiskin' ? '<div class="hp-resmi">' + resmiHtml(m) + '</div>' : '<details><summary class="hp-link" style="cursor:pointer">Kanunun kendi metnini göster</summary><div class="hp-resmi" style="margin-top:.8rem">' + resmiHtml(m) + '</div></details>') +
        (m.metin_not ? '<p class="hp-resmi-not">' + esc(m.metin_not) + '</p>' : '') + (m.degisiklik ? '<p class="hp-resmi-not"><b>Değişiklik:</b> ' + esc(m.degisiklik) + '</p>' : '') + '</div>' +
        '<nav class="hp-gez" aria-label="Önceki ve sonraki madde">' + (onc ? '<a href="' + mLink(onc.id) + '"><small>Önceki</small><span>' + esc(mKisaNo(onc)) + ' · ' + esc(onc.baslik || '') + '</span></a>' : '<span></span>') + (son ? '<a class="sonraki" href="' + mLink(son.id) + '"><small>Sonraki</small><span>' + esc(mKisaNo(son)) + ' · ' + esc(son.baslik || '') + '</span></a>' : '') + '</nav>' +
        '<p class="hp-mhata"><button type="button" class="hp-hata-ac" data-hata="' + esc(k.kisa + ' ' + mNo(m)) + '">Bu sayfada hata mı var? Bildir</button></p>' +
        '<div class="hp-bolum" style="margin-top:1.6rem">' + uyari(k) + '</div></article>' +
        '<aside class="hp-yan">' +
        (m.kavramlar && m.kavramlar.length ? '<div class="hp-kart"><h2>Anahtar kavramlar</h2><div class="hp-kavramlar">' + m.kavramlar.map(function (c) { return '<a href="#/ara?q=' + encodeURIComponent(c) + '">' + esc(c) + '</a>'; }).join('') + '</div></div>' : '') +
        (ilgili ? '<div class="hp-kart"><h2>İlgili maddeler</h2><div class="hp-ilgili" id="ilgili">' + ilgili + '</div></div>' : '') +
        '<div class="hp-kart hp-yan-kaynak"><h2>Kaynak ve yargı kararları</h2><div class="hp-kaynak"><a href="' + esc(k.kaynak) + '" target="_blank" rel="noopener">Resmî metin (mevzuat.gov.tr)</a>' +
        '<span>Bu maddeyle ilgili mahkeme kararlarını resmî sitelerde arayabilirsiniz:</span>' +
        '<button type="button" class="hp-kopya" data-kopya="' + esc(aramaIfade) + '" title="Arama ifadesini kopyala">' + esc(aramaIfade) + '<br><small>Kopyalamak için dokunun</small></button>' +
        '<a href="https://karararama.yargitay.gov.tr/" target="_blank" rel="noopener">Yargıtay Karar Arama</a><a href="https://emsal.uyap.gov.tr/" target="_blank" rel="noopener">UYAP Emsal Karar Arama</a>' +
        (kid === 'anayasa' ? '<a href="https://kararlarbilgibankasi.anayasa.gov.tr/" target="_blank" rel="noopener">Anayasa Mahkemesi Kararlar Bilgi Bankası</a>' : '') +
        (kid === 'iyuk' ? '<a href="https://karararama.danistay.gov.tr/" target="_blank" rel="noopener">Danıştay Karar Arama</a>' : '') + '</div></div>' +
        '<div class="hp-kart"><h2>Bu kanunun kitabı</h2><p style="font-size:.9rem;color:var(--ink-2);margin-bottom:.7rem">' + esc(k.ad) + ', ' + SEV[s].ad.toLocaleLowerCase('tr') + ' seviyesinde; her sayfada amblem ve sayfa numarasıyla.</p><a class="btn btn--sm hp-pdf" href="#/pdf/' + kid + '/' + s + '">PDF olarak indir</a></div>' +
        '</aside></div></div>';
      yukleniyor(false);
      document.body.classList.add('sev-' + s);
      // Başka kanundaki ilgili maddelerin başlıklarını sonradan doldur
      var eksik = (m.iliskili || []).map(function (id) { return id.slice(0, id.indexOf('-')); }).filter(function (kk, i, a) { return kk !== kid && !ST.kanun[kk] && a.indexOf(kk) === i && d.byId[kk]; });
      if (eksik.length) Promise.all(eksik.map(kanun)).then(function () { if (location.hash.indexOf('#/k/' + kid + '/' + mk) === 0) maddeSayfa(d, kid, mk); });
    });
  }
  G.addEventListener('click', function (e) {
    var b = e.target.closest('[data-kopya]'); if (!b) return;
    var t = b.dataset.kopya, ok = function () { var s = b.querySelector('small'); if (s) { s.textContent = 'Kopyalandı'; setTimeout(function () { s.textContent = 'Kopyalamak için dokunun'; }, 1600); } };
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, function () {}); olay('click', 'Karar arama ifadesi kopyalandı');
  });

  /* ---------------- Rehber: durumunu seç, kanunun ne dediğini ve destek kurumlarını gör ---------------- */
  var KONU_RENK = { miras: '#55701F', komsu: '#8A2B8F', borc: '#846800', devlet: '#1565A8', okul: '#2E8B3E', internet: '#5338C2', aile: '#C8102E', calisma: '#B4470F', alisveris: '#0D7680', polis: '#3F5F7F', kira: '#7B4B22' };
  function rehberVeri() { return ST.rehber ? Promise.resolve(ST.rehber) : json('veri/rehber.json').then(function (r) { return (ST.rehber = r); }); }
  function rehberSayfa(d, kz, dz) {
    yukleniyor(true);
    return Promise.all([rehberVeri(), arama(), sozluk()]).then(function (r) {
      var R = r[0], A = {}; r[1].forEach(function (x) { A[x.id] = x; }); TERIM_SAYFA = {};
      var konu = kz && R.konular.filter(function (k) { return k.id === kz; })[0], dur = konu && dz && konu.durumlar.filter(function (x) { return x.id === dz; })[0];
      baslik('Rehber' + (konu ? ': ' + konu.ad : ''));
      var adim = dur ? 3 : konu ? 2 : 1;
      var ust = '<nav class="hp-ust" aria-label="Konum"><a href="#/">Hak Pusulası</a><span aria-hidden="true">/</span>' + (konu ? '<a href="#/rehber">Rehber</a><span aria-hidden="true">/</span>' + (dur ? '<a href="#/rehber/' + konu.id + '">' + esc(konu.ad) + '</a>' : '<span>' + esc(konu.ad) + '</span>') : '<span>Rehber</span>') + '</nav>';
      var adimlar = '<ol class="hp-adimlar" aria-label="Adımlar">' + ['Konunu seç', 'Durumunu seç', 'Kanun ne diyor?'].map(function (t, i) { return '<li class="' + (i + 1 < adim ? 'bitti' : i + 1 === adim ? 'simdi' : '') + '"' + (i + 1 === adim ? ' aria-current="step"' : '') + '><span>' + (i + 1) + '</span>' + t + '</li>'; }).join('') + '</ol>';
      var ic;
      if (!konu) {
        ic = '<h1 class="hp-h1">Başına ne geldi?</h1><p class="hp-alt">Konunu seç, sonra durumunu. Kanunun bu konuda ne dediğini, ilgili maddeleri ve destek alabileceğin resmî kurumları göstereyim.</p><p class="hp-racil hp-racil--yumusak"><b>Acil ve tehlikeli bir durumdaysan</b> hemen <a href="tel:112">112</a>\'yi ara. Bu rehber genel bilgi verir, avukat yerine geçmez.</p>' +
          '<div class="hp-rkonular' + (R.konular.length % 3 === 0 && R.konular.length % 4 !== 0 ? ' hp-rkonular--3' : '') + '">' + R.konular.map(function (k) { return '<a class="hp-rkonu" href="#/rehber/' + k.id + '" style="--r:' + (KONU_RENK[k.id] || '#7D1D33') + '"><span class="hp-rkonu__ico">' + ikon(k.ikon, 26) + '</span><b>' + esc(k.ad) + '</b><small>' + k.durumlar.length + ' durum</small></a>'; }).join('') + '</div>';
      } else if (!dur) {
        ic = '<h1 class="hp-h1">' + esc(konu.ad) + '</h1><p class="hp-alt">Sana en yakın durumu seç.</p><div class="hp-rdurumlar" style="--r:' + (KONU_RENK[konu.id] || '#7D1D33') + '">' +
          konu.durumlar.map(function (x) { return '<a class="hp-rdurum" href="#/rehber/' + konu.id + '/' + x.id + '"><span>' + esc(x.soru) + '</span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>'; }).join('') +
          '</div><p class="hp-rgeri"><a class="hp-link" href="#/rehber">← Başka bir konu seç</a></p>';
      } else {
        var acil = dur.yerler.indexOf('112') >= 0;
        ic = '<div class="hp-rsonuc" style="--r:' + (KONU_RENK[konu.id] || '#7D1D33') + '">' +
          (acil ? '<p class="hp-racil"><b>Acil bir tehlike varsa</b> hemen <a href="tel:112">112</a>\'yi ara.</p>' : '') +
          '<div class="hp-rbaslik"><h1 class="hp-h1">' + esc(dur.soru) + '</h1><p class="hp-tarih"><span><b>Son kontrol</b>' + esc(tarihYaz(R.kontrol)) + '</span><span><b>Resmî metin</b>' + esc(tarihYaz(d.metin_tarihi)) + '</span></p></div><p class="hp-rgenel"><b>Genel bilgidir, hukuki danışmanlık değildir.</b> Kişisel durumun için bir avukata ya da baronun ücretsiz adli yardım bürosuna danış.</p><div class="hp-rizgara"><div class="hp-rana">' +
          '<section class="hp-rkart"><h2>Kanun ne diyor?</h2><p class="hp-rozet">' + terimli(dur.ozet) + '</p>' +
            (dur.bilgiler && dur.bilgiler.length ? '<ul class="hp-rbilgi">' + dur.bilgiler.map(function (x) { var mm = A[x.m], kk = x.m.slice(0, x.m.indexOf('-')); return '<li><span>' + terimli(x.t) + '</span><a href="' + mLink(x.m) + '">' + esc((d.byId[kk] ? d.byId[kk].kisa : kk) + ' ' + (mm ? mm.no : '')) + '</a></li>'; }).join('') + '</ul>' : '') + '<p class="hp-rozet__not">Bu özet ilgili maddelerin genel kuralını anlatır; istisnaları ve senin durumuna nasıl uygulanacağını ancak bir avukat ya da ilgili kurum değerlendirebilir.</p></section>' +
          (dur.belgeler && dur.belgeler.length ? '<section class="hp-rkart"><h2>İşine yarayabilecek belgeler</h2><ul class="hp-rbelge">' + dur.belgeler.map(function (t) { return '<li>' + terimli(t) + '</li>'; }).join('') + '</ul></section>' : '') +
          '<section class="hp-rkart"><h2>İlgili maddeler</h2><p class="hp-alt" style="margin-bottom:.8rem">Her birini kendi seviyende sade dille ve resmî metniyle okuyabilirsin.</p><div class="hp-ilgili">' + dur.maddeler.map(function (id) { var x = A[id]; var kk = id.slice(0, id.indexOf('-'));
            return '<a href="' + mLink(id) + '"><b>' + esc((d.byId[kk] ? d.byId[kk].kisa : kk) + ' ' + (x ? x.no : '')) + '</b><span>' + esc(x ? x.b : '') + '</span></a>'; }).join('') + '</div></section>' +
          '</div><aside class="hp-ryan">' +
          '<section class="hp-rkart hp-rkart--yer"><h2>Nereden destek alabilirsin?</h2><div class="hp-ryerler">' + dur.yerler.map(function (y) { var Y = R.yerler[y]; if (!Y) return ''; var h = Y.tel ? 'tel:' + Y.tel : Y.url;
            return (h ? '<a class="hp-ryer" href="' + esc(h) + '"' + (Y.url ? ' target="_blank" rel="noopener"' : '') + '>' : '<div class="hp-ryer">') + (Y.tel ? '<span class="hp-ryer__tel">' + esc(Y.tel) + '</span>' : '') + '<b>' + esc(Y.ad) + '</b><span>' + esc(Y.not) + '</span>' + (h ? '</a>' : '</div>'); }).join('') + '</div></section>' +
          '</aside></div>' +
          '<p class="hp-rnot">Bu sayfa herkes için aynı genel bilgiyi verir; kimsenin durumu hakkında değerlendirme yapmaz ve sonuç vaat etmez. ' +
          '<span>Son kontrol: ' + esc(tarihYaz(R.kontrol)) + ' · <button type="button" class="hp-hata-ac" data-hata="' + esc('Rehber: ' + dur.soru) + '">Hata bildir</button></span></p>' +
          '<p class="hp-rgeri"><a class="hp-link" href="#/rehber/' + konu.id + '">← ' + esc(konu.ad) + ': başka bir durum</a></p>' +
          '<div class="hp-bolum" style="margin-top:1.2rem">' + uyari(d) + '</div></div>';
        olay('view', 'Rehber sonucu');
      }
      G.innerHTML = '<div class="wrap hp-sayfa hp-rehber">' + ust + adimlar + ic + '</div>';
      yukleniyor(false);
    });
  }

  /* Hata bildirimi: yönetim panelindeki listeye düşer (Supabase, ziyaretçiye yalnızca ekleme izni) */
  var HATA_TUR = [['icerik', 'Anlatımda hata var'], ['guncel', 'Bilgi eskimiş ya da kanun değişmiş'], ['yazim', 'Yazım ya da dil hatası'], ['teknik', 'Sayfa düzgün çalışmıyor'], ['diger', 'Diğer']];
  function hataFormu(konu, odak) {
    var C = window.SUPABASE || {}, dlg = document.createElement('div');
    dlg.className = 'hp-hata'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'hata-b');
    dlg.innerHTML = '<form class="hp-hata__k"><button type="button" class="hp-hata__x" aria-label="Kapat">×</button><h2 id="hata-b">Hata bildir</h2>' +
      '<p class="hp-hata__konu">' + esc(konu) + '</p>' +
      '<label>Ne tür bir hata?<select name="tur">' + HATA_TUR.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>Hatayı kısaca anlat<textarea name="mesaj" rows="5" minlength="5" maxlength="2000" required placeholder="Örn. İkinci cümlede süre 15 gün yazıyor, resmî metinde 30 gün."></textarea></label>' +
      '<input type="text" name="web" class="hp-hata__tuzak" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<p class="hp-hata__not">Bu form yalnızca sitedeki hataları bildirmek içindir; kişisel sorulara cevap verilmez. <b>Adını, iletişim bilgini ya da kendi durumunu yazma.</b> Bildirimde yalnızca yazdığın metin, sayfa ve tarih saklanır.</p>' +
      '<p class="hp-hata__durum" role="status" aria-live="polite"></p><div class="hp-hata__d"><button type="button" class="btn hp-hata__iptal">Vazgeç</button><button type="submit" class="btn btn--solid">Gönder</button></div></form>';
    document.body.appendChild(dlg);
    var f = dlg.querySelector('form'), dur = dlg.querySelector('.hp-hata__durum');
    var tus = function (e) { if (e.key === 'Escape') kapat(); };
    var kapat = function () { dlg.remove(); document.removeEventListener('keydown', tus); if (odak) odak.focus(); };
    document.addEventListener('keydown', tus);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) kapat(); });
    dlg.querySelector('.hp-hata__x').onclick = kapat; dlg.querySelector('.hp-hata__iptal').onclick = kapat;
    f.mesaj.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (f.web.value) { kapat(); return; }
      var msg = f.mesaj.value.trim(); if (msg.length < 5) { dur.textContent = 'Lütfen hatayı birkaç kelimeyle anlat.'; return; }
      if (!C.url || !C.key) { dur.textContent = 'Bildirim şu anda gönderilemiyor; lütfen daha sonra tekrar dene.'; return; }
      var btn = f.querySelector('[type=submit]'); btn.disabled = true; dur.textContent = 'Gönderiliyor…';
      fetch(C.url.replace(/\/$/, '') + '/rest/v1/hata_bildirimleri', { method: 'POST', headers: { apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ proje: 'hp', sayfa: gizle(location.hash || '#/').slice(0, 300), konu: String(konu).slice(0, 200), tur: f.tur.value, mesaj: msg.slice(0, 2000) }) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          f.innerHTML = '<h2>Teşekkürler</h2><p>Bildirimin alındı; incelenip gerekirse düzeltilecek.</p><div class="hp-hata__d"><button type="button" class="btn btn--solid">Kapat</button></div>';
          var k = f.querySelector('button'); k.onclick = kapat; k.focus(); olay('click', 'Hata bildirimi gönderildi');
        })
        .catch(function () { btn.disabled = false; dur.textContent = 'Bildirim gönderilemedi. Bağlantını kontrol edip tekrar dene.'; });
    });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('.hp-hata-ac'); if (b) { e.preventDefault(); hataFormu(b.dataset.hata || 'Genel', b); } });

  /* Anladım! */
  G.addEventListener('click', function (e) {
    var a = e.target.closest('[data-anladim]');
    if (a) {
      var l = anladimlar(), id = a.dataset.anladim, i = l.indexOf(id);
      if (i < 0) { l.push(id); yildizPatlat(a); } else l.splice(i, 1);
      try { localStorage.setItem('hp-anladim', JSON.stringify(l)); } catch (er) {}
      a.setAttribute('aria-pressed', String(i < 0)); a.querySelector('span').textContent = i < 0 ? 'Öğrendim' : 'Anladım!';
      var n = $('yildiz-say'); if (n) { n.textContent = l.length; n.parentNode.classList.remove('is-yeni'); void n.offsetWidth; if (i < 0) n.parentNode.classList.add('is-yeni'); }
    }
  });
  function yildizPatlat(el) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var r = el.getBoundingClientRect(), renk = ['#FFC93C', '#FF6B6B', '#4D96FF', '#6BCB77', '#B983FF'];
    for (var i = 0; i < 14; i++) {
      var y = document.createElement('span'); y.className = 'hp-kivilcim'; y.textContent = i % 3 ? '★' : '●';
      var aci = (Math.PI * 2 * i) / 14, mes = 50 + Math.random() * 45;
      y.style.cssText = 'left:' + (r.left + r.width / 2) + 'px;top:' + (r.top + r.height / 2) + 'px;color:' + renk[i % 5] + ';--dx:' + Math.cos(aci) * mes + 'px;--dy:' + Math.sin(aci) * mes + 'px';
      document.body.appendChild(y); setTimeout(function (n) { n.remove(); }.bind(null, y), 900);
    }
  }

  /* ---------------- Arama ---------------- */
  function aramaSayfa(d, q) {
    baslik('Ara');
    G.innerHTML = '<div class="wrap hp-sayfa"><nav class="hp-ust" aria-label="Konum"><a href="#/">Hak Pusulası</a><span aria-hidden="true">/</span><span>Ara</span></nav><h1 class="hp-h1">Ara</h1>' +
      '<form class="hp-ara" role="search" id="ara-f"><label class="sr" for="ara-q">Madde ya da konu ara</label><input id="ara-q" type="search" value="' + esc(q) + '" placeholder="Ara: kira artışı, gözaltı, kişisel veri, TCK 81…" autocomplete="off"><button class="btn" type="submit">Ara</button></form><div id="ara-s" style="margin-top:1.6rem"></div></div>';
    $('ara-f').addEventListener('submit', function (e) { e.preventDefault(); location.hash = '#/ara?q=' + encodeURIComponent($('ara-q').value.trim()); });
    if (!q) { $('ara-s').innerHTML = '<p class="hp-alt">Bir kelime yazın ya da "TCK 81", "Anayasa 10" gibi doğrudan bir madde arayın.</p>'; $('ara-q').focus(); return; }
    $('ara-s').innerHTML = '<p class="hp-alt">Aranıyor…</p>';
    return arama().then(function (A) {
      var qs = sade(q), toks = qs.split(' ').filter(Boolean);
      // "tck 81", "anayasa 10", "iş kanunu 17" gibi doğrudan madde aramaları
      var m = /^(.*?)\s*(?:md\.?|madde)?\s*(\d+(?:\/[a-z])?)$/.exec(qs), dogru = [];
      if (m && m[1]) {
        var ad = m[1].trim();
        d.kanunlar.forEach(function (k) { if (sade(k.kisa) === ad || sade(k.ad).indexOf(ad) === 0 || k.no === ad) dogru = dogru.concat(A.filter(function (x) { return x.k === k.id && sade(x.no) === m[2]; })); });
      }
      var puan = A.map(function (x) {
        var p = 0; toks.forEach(function (t) { if (t.length < 2) return; var i = x.s.indexOf(t); if (i >= 0) p += (sade(x.b).indexOf(t) >= 0 ? 3 : 1) + (i === 0 || x.s.charAt(i - 1) === ' ' ? 1 : 0); else p -= 2; });
        if (qs.length > 3 && sade(x.b).indexOf(qs) >= 0) p += 4; return { x: x, p: p };
      }).filter(function (o) { return o.p > 0; }).sort(function (a, b) { return b.p - a.p; }).slice(0, 80).map(function (o) { return o.x; });
      var liste = dogru.concat(puan.filter(function (x) { return dogru.indexOf(x) < 0; }));
      olay('view', 'Arama yapıldı');
      if (!liste.length) { $('ara-s').innerHTML = '<p class="hp-alt">"' + esc(q) + '" için sonuç bulunamadı. Daha genel bir kelime deneyin ya da <a class="hp-link" href="#/konular">konulara</a> göz atın.</p>'; return; }
      var vurgula = function (s) { var h = esc(s); toks.forEach(function (t) { if (t.length < 3) return; var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); h = h.replace(re, '<mark>$1</mark>'); }); return h; };
      $('ara-s').innerHTML = '<p class="hp-alt" style="margin-bottom:1rem">' + liste.length + (liste.length >= 80 ? '+' : '') + ' sonuç</p><div class="hp-sonuclar">' + liste.map(function (x) {
        var k = d.byId[x.k];
        return '<a class="hp-sonuc" href="' + mLink(x.id) + '"><small>' + esc(k.kisa) + ' · ' + (/^\d/.test(x.no) ? 'Madde ' : '') + esc(x.no) + '</small><b>' + vurgula(x.b || '') + '</b>' + (x.kv ? '<p>' + vurgula(x.kv) + '</p>' : '') + '</a>';
      }).join('') + '</div>';
    });
  }

  /* ---------------- Hakkında ---------------- */
  function hakkinda(d) {
    baslik('Hakkında');
    G.innerHTML = '<div class="wrap hp-sayfa"><nav class="hp-ust" aria-label="Konum"><a href="#/">Hak Pusulası</a><span aria-hidden="true">/</span><span>Hakkında</span></nav><div class="hp-metin"><h1 class="hp-h1">Hak Pusulası hakkında</h1>' +
      '<p class="hp-alt">Çocuk ve gençlerin haklarını bilmemesinin en büyük nedeni, kanunların sade ve açıklayıcı bir dille anlatılmaması. Hak Pusulası bu boşluğu doldurmak için hazırlandı.</p>' +
      '<h2>Ne var?</h2><ul><li>' + d.kanunlar.length + ' temel kanunun ' + d.toplam.toLocaleString('tr-TR') + ' maddesi, her biri üç seviyede.</li><li><b>Çocuk</b> (8–12 yaş): iki üç cümlelik özet ve Bilge baykuşun anlattığı kısa bir hikâye.</li><li><b>Genç</b> (13–17 yaş): açıklama, okul ya da sosyal medyadan bir örnek ve maddenin neden önemli olduğu.</li><li><b>Yetişkin</b>: maddenin bütün fıkralarını kapsayan özet, günlük hayattan bir örnek ve resmî metin.</li><li>Her kanun için her seviyede indirilebilir PDF kitap.</li></ul>' +
      '<h2>Nasıl hazırlandı?</h2><p>Resmî metinler mevzuat.gov.tr\'deki güncel konsolide metinden fıkra fıkra alındı (' + esc(tarihYaz(d.metin_tarihi)) + '). Sade anlatımlar tarafsız bir dille yazıldı: değerlendirme, övgü ya da eleştiri içermez; gerçek kişi, parti ya da dava örneği kullanılmaz; istisnalar ve sınırlamalar atlanmaz. Yürürlükten kaldırılan maddeler numara düzeni bozulmasın diye kısa bir notla yerinde tutuldu.</p>' +
      '<p>Metinler her hafta otomatik olarak mevzuat.gov.tr ile karşılaştırılır. Resmî metni değişen bir madde tespit edilirse, sade anlatım güncellenene kadar o maddenin sayfasında bir uyarı gösterilir.</p>' +
      '<p>Sade anlatımlar, sözlük ve rehber resmî metne dayanılarak hazırlanmış ve resmî metinle karşılaştırılarak kontrol edilmiştir; her biri ayrı ayrı bir hukukçu incelemesinden geçmemiştir. Hata ya da eskimiş bir bilgi görürseniz <button type="button" class="hp-hata-ac" data-hata="Genel">bildirin</button>; en kısa sürede düzeltilir.</p>' +
      '<h2>Rehber ve sözlük</h2><p><b>Rehber</b>, sık karşılaşılan durumlarda kanunun genel kuralını, ilgili maddeleri ve destek alınabilecek resmî kurumları gösterir. Ne yapılması gerektiğini söylemez. Herkese aynı bilgiyi verir; kişiye özel değerlendirme yapmaz ve sonuç vaat etmez. <b>Sözlük</b>, metinlerdeki zor kelimelerin sade karşılığını verir. Rehberde seçtiğiniz konu ve durum hiçbir yere kaydedilmez.</p>' +
      '<h2>Önemli uyarı</h2><p>Hak Pusulası bir eğitim kaynağıdır; hukuki danışmanlık değildir. Sade anlatımlar resmî metni anlamayı kolaylaştırmak içindir, yorum ya da tavsiye değildir. Bir uyuşmazlıkta resmî metin ve yargı kararları esas alınır. Kendi durumunuz için bir avukata ya da baroların adli yardım bürolarına danışın.</p>' +
      '<h2>Kullanım</h2><p>Sayfalara bağlantı verebilir, PDF kitapları kişisel ve eğitim amaçlı kullanabilir, okulda paylaşabilirsiniz. Sade metinler ve tasarım Mustafa Sabri Doğruyol\'a aittir; ayrıntılar <a class="hp-link" href="../kullanim.html">kullanım koşullarında</a>.</p></div></div>';
  }

  function bulunamadi() {
    baslik('Bulunamadı'); yukleniyor(false);
    G.innerHTML = '<div class="wrap hp-sayfa"><div class="hp-bos"><h1 class="hp-h2">Aradığınız sayfa bulunamadı</h1><p>Bağlantı eskimiş ya da yanlış yazılmış olabilir.</p><p style="margin-top:1rem"><a class="hp-link" href="#/">Ana sayfaya dön</a> · <a class="hp-link" href="#/ara">Ara</a></p></div></div>';
  }

  /* ================================================================
     KİTAP (PDF): tarayıcıda yazdırılarak PDF'e dönüştürülür.
     Kapak, künye ve okuma rehberi, sayfa numaralı içindekiler, maddeler, arka kapak.
     Boş ayraç sayfası yok: bölüm başlıkları akışın içinde, sayfa sonları ölçülerek konur.
     ================================================================ */
  var MM = 96 / 25.4;
  function kitapMadde(m, s, k) {
    var x = m[s] || (s === 'cocuk' ? null : null), h = '<section class="kb-m ' + s + '" data-mid="' + esc(m.id) + '"><div class="mb"><h3><span>' + esc(mNo(m)) + '</span>' + (m.baslik && m.baslik !== mNo(m) ? esc(m.baslik) : '') + '</h3><div class="kk">' + esc(kunye(k)) + ' · ' + esc(mNo(m)) + '</div></div>';
    if (mulgaMi(m) || (m.yururluk && m.yururluk.durum === 'gecici_etkisini_yitirdi')) h += '<span class="mulga">' + esc(DURUM[m.yururluk.durum]) + '</span>';
    if (!x && s === 'cocuk') x = null;
    if (x) {
      if (s === 'cocuk') h += '<p>' + esc(x.ozet) + '</p>' + (x.hikaye ? '<div class="orn"><div class="etk">Bilge anlatıyor</div><p>' + esc(x.hikaye) + '</p></div>' : '');
      else if (s === 'genc') h += '<p>' + esc(x.aciklama) + '</p>' + (x.ornek ? '<div class="orn"><div class="etk">Örnek</div><p>' + esc(x.ornek) + '</p></div>' : '') + (x.neden_onemli ? '<div class="etk">Neden önemli?</div><p>' + esc(x.neden_onemli) + '</p>' : '');
      else h += '<p>' + esc(x.ozet) + '</p>' + (x.ornek ? '<div class="orn"><div class="etk">Örnek</div><p>' + esc(x.ornek) + '</p></div>' : '');
    } else if (m.yururluk && m.yururluk.not) h += '<p>' + esc(m.yururluk.not) + '</p>';
    if (s === 'yetiskin' && m.metin && m.metin.length) h += '<div class="rm-b">Resmî metin</div><div class="rm">' + resmiHtml(m) + '</div>';
    return h + '</section>';
  }
  function kitapSayfa(d, kid, s) {
    if (!d.byId[kid] || !SEV[s]) return bulunamadi();
    yukleniyor(true);
    return kanun(kid).then(function (kd) {
      var k = kd.kanun, ms = kd.maddeler, ad = k.ad + ' · ' + SEV[s].ad;
      // Çocuk kitabında yalnızca çocuk metni olan maddeler (mülgalar dışarıda)
      if (s === 'cocuk') ms = ms.filter(function (m) { return m.cocuk; });
      baslik(ad + ' (PDF)');
      var govde = '', oncekiYol = [], basliklar = [];
      ms.forEach(function (m) {
        var yol = m.yapi || [];
        for (var i = 0; i < yol.length; i++) {
          if (oncekiYol[i] !== yol[i]) {
            for (var j = i; j < yol.length; j++) { var bid = 'kb-b' + basliklar.length; basliklar.push({ id: bid, ad: yol[j], d: j + 1 }); govde += '<div class="kb-baslik d' + Math.min(j + 1, 3) + '" id="' + bid + '">' + esc(yol[j]) + '</div>'; }
            break;
          }
        }
        oncekiYol = yol;
        govde += kitapMadde(m, s, k);
      });
      // İçindekiler çok uzunsa (ör. 3. düzey ayırımlar) yalnızca ilk iki düzey
      var icList = basliklar.filter(function (b) { return b.d <= (basliklar.length > 70 ? 2 : 3); });
      var simgeBeyaz = 'assets/img/simge-beyaz.svg', amblemBeyaz = 'assets/img/amblem-beyaz.webp';
      var yil = new Date().getFullYear();
      G.innerHTML = '<div class="wrap hp-sayfa"><div class="hp-kitap-arac"><p><b>' + esc(ad) + '</b>: ' + ms.length + ' madde. "PDF olarak kaydet"e basın, yazdırma penceresinde hedef olarak <b>PDF olarak kaydet</b>i seçin. En iyi sonuç Chrome ve Edge\'de alınır.</p><span style="display:flex;gap:.5rem;flex-wrap:wrap"><a class="btn btn--sm" href="#/k/' + kid + '">Kanuna dön</a><button class="btn btn--sm hp-pdf" type="button" id="yazdir" disabled>Hazırlanıyor…</button></span></div>' +
        '<div class="hp-kitap-kap"><div class="hp-kitap" id="kitap">' +
        '<section class="kb-kapak"><div><div class="ust">Hak Pusulası · ' + esc(SEV[s].ad) + ' · ' + esc(SEV[s].yas) + '</div></div><img src="' + amblemBeyaz + '" alt=""><div><h1>' + esc(k.ad) + '</h1><div class="sev">' + esc(k.no ? k.no + ' sayılı · ' : '') + ms.length + ' madde</div><p class="alt" style="margin-top:8mm">Kanunlar her yaşa sade bir dille · ' + SITE + '</p></div></section>' +
        '<section class="kb-kunye"><h2>' + esc(k.ad) + '</h2><div class="alt">' + esc(SEV[s].ad) + ' seviyesi · ' + esc(SEV[s].yas) + '</div><dl>' +
        '<div><dt>Bu kitaptaki kanun</dt><dd>' + esc(kunye(k)) + '</dd></div>' +
        '<div><dt>Derleyen</dt><dd>Mustafa Sabri Doğruyol</dd></div>' +
        '<div><dt>Web</dt><dd>' + SITE + '</dd></div>' +
        '<div><dt>Metin</dt><dd>Kanun metni, ' + esc(tarihYaz(k.metin_tarihi)) + ' tarihinde mevzuat.gov.tr\'de yayımlanan konsolide metne göredir.</dd></div>' +
        '<div><dt>Bu kitap nasıl okunur?</dt><dd>' + (s === 'cocuk' ? 'Her maddede önce kısa bir özet, ardından Bilge\'nin anlattığı bir hikâye var. Aklına bir soru gelirse ailene ya da öğretmenine sor.' : s === 'genc' ? 'Her maddede önce maddenin ne dediği, sonra okuldan ya da sosyal medyadan bir örnek ve maddenin neden önemli olduğu anlatılır.' : 'Her maddede bütün fıkraları kapsayan sade özet, çoğu maddede bir örnek ve resmî metin yer alır.') + ' Yürürlükten kaldırılan maddeler kısa bir notla yerinde bırakılmıştır.</dd></div></dl>' +
        '<p class="kb-uyari"><b>Bilgilendirme amaçlıdır, hukuki danışmanlık değildir.</b> Sade anlatımlar resmî metni anlamayı kolaylaştırmak için yazılmıştır; uyuşmazlık hâlinde resmî metin esastır. Güncel metin ve bu kitabın son sürümü: ' + SITE + '</p>' +
        '<p style="margin-top:6mm;font:500 7pt/1.5 \'Plus Jakarta Sans\',sans-serif;color:#8a8fa3">© ' + yil + ' Mustafa Sabri Doğruyol. Sade metinler ve tasarım izinsiz çoğaltılamaz; kişisel ve eğitim amaçlı paylaşılabilir. Kanunların resmî metinleri kamuya açıktır.</p></section>' +
        (icList.length ? '<section class="kb-ic"><h2 class="kb-h">İçindekiler</h2><ol>' + icList.map(function (b) { return '<li class="d' + Math.min(b.d, 3) + '"><span>' + esc(b.ad) + '</span><span class="l"></span><span class="n" data-ic="' + b.id + '">…</span></li>'; }).join('') + '</ol></section>' : '') +
        '<div class="kb-govde" id="kb-govde">' + govde + '</div>' +
        '<section class="kb-kapak kb-arka"><div></div><img src="' + amblemBeyaz + '" alt=""><div><p class="alt">Hak Pusulası, Türkiye\'nin temel kanunlarını çocuk, genç ve yetişkin için sade bir dille anlatır. Bütün kanunlar, güncel metinler ve diğer seviyeler: ' + SITE + '</p></div></section>' +
        '</div></div></div>';
      // Sayfa kenarı: üstte kitap adı ve Hak Pusulası, altta amblem + site ve sayfa numarası
      var st = document.getElementById('kb-sayfa-stil') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'kb-sayfa-stil' }));
      st.textContent = '@media print{@page{size:148mm 210mm;margin:17mm 14mm 16mm;' +
        '@top-left{content:"' + ad.replace(/"/g, '') + '";font:600 6.8pt/1 \'Plus Jakarta Sans\',sans-serif;color:#8a8fa3;vertical-align:bottom;padding-bottom:3mm;border-bottom:.5pt solid #e6c9d0}' +
        '@top-right{content:"Hak Pusulası";font:800 6.8pt/1 \'Plus Jakarta Sans\',sans-serif;color:#7D1D33;vertical-align:bottom;padding-bottom:3mm;border-bottom:.5pt solid #e6c9d0}' +
        '@bottom-left{content:"' + SITE + '";font:500 6.6pt/1 \'Plus Jakarta Sans\',sans-serif;color:#8a8fa3;vertical-align:middle;padding-left:7.5mm;background:url(assets/img/simge.svg) no-repeat left center/5.6mm 5.6mm}' +
        '@bottom-right{content:counter(page);font:700 7.2pt/1 \'Plus Jakarta Sans\',sans-serif;color:#7D1D33;vertical-align:middle}}' +
        '@page kapak{size:148mm 210mm;margin:0}}';
      yukleniyor(false);
      olay('view', 'PDF görünümü: ' + ad);
      var fontHazir = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      return fontHazir.then(function () { return new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 60); }); }); }).then(function () {
        sayfala(); var b = $('yazdir'); if (!b) return;
        b.disabled = false; b.textContent = 'PDF olarak kaydet';
        b.addEventListener('click', function () { olay('download', 'PDF: ' + ad); window.print(); });
      });
    });
  }
  /* Sayfa sonlarını ölçerek koyar ve içindekiler sayfa numaralarını yazar.
     Kural: madde bölünmez (sayfadan uzunsa bölünebilir); bölüm başlığı sonraki maddeyle birlikte kalır. */
  function sayfala() {
    var kitap = $('kitap'); if (!kitap) return;
    var H = (210 - 17 - 16) * MM * 0.975, gov = $('kb-govde'), ic = kitap.querySelector('.kb-ic');
    var parcalar = [].slice.call(gov.children);
    kitap.querySelectorAll('.vk-sb,.uzun').forEach(function (e) { e.classList.remove('vk-sb', 'uzun'); });
    var top = function (e) { return e.getBoundingClientRect().top; };
    var yuk = parcalar.map(function (e, i) { var n = parcalar[i + 1]; return (n ? top(n) : e.getBoundingClientRect().bottom + 4) - top(e); });
    var y = 0, sayfa = 0, basSayfa = {};
    // Zorunlu sayfa sonunda Chrome öğenin üst boşluğunu korur: yeni sayfa o boşlukla başlar
    var yeniSayfa = function (e) { e.classList.add('vk-sb'); sayfa++; y = parseFloat(getComputedStyle(e).marginTop) || 0; };
    for (var i = 0; i < parcalar.length; i++) {
      var e = parcalar[i], h = yuk[i], baslikMi = e.classList.contains('kb-baslik');
      if (window.HP_TANI) setTimeout(function (e, s0, y0) { return function () { e.dataset.sp = e.classList.contains('vk-sb') ? s0 + (y0 > 0 ? 1 : 0) : s0; }; }(e, sayfa, y), 0);
      if (baslikMi) {
        // Başlık zinciri ve ardından gelen maddenin başı aynı sayfada kalmalı
        var birim = h, j = i + 1; while (j < parcalar.length && parcalar[j].classList.contains('kb-baslik')) { birim += yuk[j]; j++; }
        if (j < parcalar.length) birim += Math.min(yuk[j], H * 0.3);
        if (y > 0 && y + birim > H) yeniSayfa(e);
        y += h; basSayfa[e.id] = sayfa; continue;
      }
      if (y + h <= H) { y += h; continue; }
      if (h < H * 0.45) { if (y > 0) yeniSayfa(e); y += h; continue; }
      // Uzun madde: sayfalar arasında bölünür; parçaları (paragraf, örnek kutusu, resmî metin fıkraları) tek tek yerleştirilir
      e.classList.add('uzun');
      var atom = [];
      [].forEach.call(e.children, function (c) { if (c.classList.contains('rm')) [].push.apply(atom, c.children); else atom.push(c); });
      var mTop = top(e), mBot = e.getBoundingClientRect().bottom + 4;
      for (var a = 0; a < atom.length; a++) {
        var c = atom[a], ah = (a + 1 < atom.length ? top(atom[a + 1]) : mBot) - (a ? top(c) : mTop);
        var yapis = c.classList.contains('mb') || c.classList.contains('etk') || c.classList.contains('rm-b') || c.classList.contains('mulga');
        var gerek = ah; if (yapis && a + 1 < atom.length) gerek += Math.min((a + 2 < atom.length ? top(atom[a + 2]) : mBot) - top(atom[a + 1]), H * 0.3);
        if (y > 0 && y + gerek > H) yeniSayfa(a ? c : e);
        y += ah; if (y > H) { sayfa += Math.floor(y / H); y = y % H; }
      }
    }
    // Önceki sayfalar: kapak (1), künye (1), içindekiler (n)
    var ky = kitap.querySelector('.kb-kunye');
    var kunyeSayfa = ky ? Math.max(1, Math.ceil((ky.getBoundingClientRect().height - 2) / H)) : 0;
    var icSayfa = ic ? Math.max(1, Math.ceil((ic.getBoundingClientRect().height - 2) / H)) : 0;
    var bas = 1 + kunyeSayfa + icSayfa + 1;
    kitap.querySelectorAll('[data-ic]').forEach(function (n) { var s = basSayfa[n.dataset.ic]; n.textContent = s == null ? '' : String(bas + s); });
  }

  /* ---------------- Yönlendirme ---------------- */
  function route(ayniYer) {
    var h = location.hash.replace(/^#/, '') || '/', soru = h.indexOf('?'), q = {};
    if (soru >= 0) { new URLSearchParams(h.slice(soru + 1)).forEach(function (v, k) { q[k] = v; }); h = h.slice(0, soru); }
    var p = h.split('/').filter(Boolean);
    document.body.classList.remove('sev-cocuk', 'sev-genc', 'sev-yetiskin');
    document.querySelectorAll('#nav a').forEach(function (a) {
      var r = a.dataset.route, on = (r === 'ana' && !p.length) || (r === 'kanunlar' && (p[0] === 'kanunlar' || p[0] === 'k')) || (r === 'konular' && (p[0] === 'konular' || p[0] === 'konu')) || r === p[0];
      a.classList.toggle('is-active', !!on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('nav').classList.remove('is-open'); $('menu').setAttribute('aria-expanded', 'false');
    var y = ayniYer ? scrollY : 0;
    yukleniyor(true);
    dizin().then(function (d) {
      yukleniyor(false);
      sekmeler(d, p[0] === 'k' || p[0] === 'pdf' ? p[1] : null);
      var r;
      if (!p.length) r = anaSayfa(d);
      else if (p[0] === 'kanunlar') r = kanunlarSayfa(d);
      else if (p[0] === 'konular') r = konularSayfa(d);
      else if (p[0] === 'konu' && p[1]) r = konuSayfa(d, p[1]);
      else if (p[0] === 'rehber') r = rehberSayfa(d, p[1], p[2]);
      else if (p[0] === 'ara') r = aramaSayfa(d, q.q || '');
      else if (p[0] === 'hakkinda') r = hakkinda(d);
      else if (p[0] === 'k' && p[1] && p[2]) r = maddeSayfa(d, p[1], p[2]);
      else if (p[0] === 'k' && p[1]) r = kanunSayfa(d, p[1]);
      else if (p[0] === 'pdf' && p[1] && p[2]) r = kitapSayfa(d, p[1], p[2]);
      else r = bulunamadi();
      return Promise.resolve(r).then(function () {
        if (ayniYer) window.scrollTo(0, y); else window.scrollTo(0, 0);
        if (!ayniYer) olay('view', 'Hak Pusulası: ' + (location.hash || '#/'));
      });
    }).catch(hata);
  }
  window.addEventListener('hashchange', function () { route(false); });

  /* ---------------- Üst çubuk ---------------- */
  $('yr').textContent = new Date().getFullYear();
  $('theme').addEventListener('click', function () {
    var root = document.documentElement, dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
  });
  $('menu').addEventListener('click', function () { var n = $('nav'), o = !n.classList.contains('is-open'); n.classList.toggle('is-open', o); this.setAttribute('aria-expanded', String(o)); });
  window.HP = { ST: ST, route: route, sayfala: sayfala };
  route(false);
})();
