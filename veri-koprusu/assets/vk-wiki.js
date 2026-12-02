/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — il ve ilçe tanıtım bilgileri (Wikidata + Vikipedi + Wikimedia Commons)
   Tarayıcıdan, ziyaret anında çekilir; 30 gün tarayıcıda saklanır. Sitenin kendi verisi (nüfus, sıralama vb.)
   bu dosyaya bağlı değildir; bu kaynaklara ulaşılamazsa kart yalnızca sitenin verisiyle görünür.
   Lisans: Vikipedi metni CC BY-SA 4.0; fotoğraflar yalnızca Wikimedia Commons'taki serbest lisanslı
   dosyalardır ve her birinin altında yazarı ve lisansı gösterilir. */
(function (root) {
  'use strict';
  var WDQS = 'https://query.wikidata.org/sparql';
  var WP = 'https://tr.wikipedia.org/api/rest_v1/page/summary/';
  var COM = 'https://commons.wikimedia.org/w/api.php';
  var TTL = 30 * 864e5, KEY = 'vk_wiki_v1';
  var mem = {}, store = null;
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { store = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* kota / gizli mod */ } }

  function norm(s) {
    return String(s || '').replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }
  /* "Bolvadin (ilçe)", "Merkez (Niğde)", "Çankaya ilçesi", "Köprübaşı, Manisa (ilçe)" → çekirdek ad */
  function cekirdek(l) {
    var n = norm(String(l).replace(/\([^)]*\)/g, ' ').replace(/,.*$/, ' '));
    return n.replace(/\b(ilcesi|ilce|rayon)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function getJSON(url) {
    return fetch(url, { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function sparql(q) {
    return getJSON(WDQS + '?format=json&query=' + encodeURIComponent(q)).then(function (j) {
      return j.results.bindings.map(function (b) { var o = {}; Object.keys(b).forEach(function (k) { o[k] = b[k].value; }); return o; });
    });
  }
  var OPT = 'OPTIONAL{?i wdt:P18 ?img} OPTIONAL{?i wdt:P2044 ?el} OPTIONAL{?i wdt:P571 ?inc} OPTIONAL{?i wdt:P473 ?tel} OPTIONAL{?i wdt:P281 ?post} OPTIONAL{?i wdt:P856 ?site} ' +
    'OPTIONAL{?art schema:about ?i; schema:isPartOf <https://tr.wikipedia.org/>} OPTIONAL{?i schema:description ?desc FILTER(lang(?desc)="tr")} ?i rdfs:label ?l FILTER(lang(?l)="tr")';
  function pad(p) { return (p < 10 ? '0' : '') + p; }

  /* Wikidata satırlarını öğe başına toplar */
  function topla(rows) {
    var by = {};
    rows.forEach(function (r) {
      var o = by[r.i] = by[r.i] || { qid: r.i.split('/').pop(), label: r.l, imgs: [] };
      if (r.img && o.imgs.indexOf(r.img) < 0) o.imgs.push(r.img);
      ['el', 'inc', 'tel', 'post', 'site', 'art', 'desc'].forEach(function (k) { if (r[k] && o[k] == null) o[k] = r[k]; });
    });
    return Object.keys(by).map(function (k) {
      var o = by[k];
      // harita, bayrak, logo değil; fotoğraf seçilir
      o.img = o.imgs.filter(fotoMu)[0] || null;
      return o;
    });
  }
  function fotoMu(u) { u = decodeURIComponent(String(u || '').split('?')[0]); return /\.(jpe?g|webp)$/i.test(u) && !/(district|map|harita|locator|location|konum|flag|bayrak|logo|arma|coat|seal|emblem)/i.test(u); }
  function puan(o) { return (o.art ? 2 : 0) + (o.img ? 1 : 0) + (o.el ? 0.5 : 0); }

  function bulIl(plaka, ad) {
    return sparql('SELECT * WHERE { ?i wdt:P31 wd:Q48336; wdt:P395 "' + pad(plaka) + '". ' + OPT + ' }').then(function (rows) {
      var c = topla(rows), a = norm(ad);
      c.sort(function (x, y) { return (cekirdek(y.label).indexOf(a) >= 0) - (cekirdek(x.label).indexOf(a) >= 0) || puan(y) - puan(x); });
      return c[0] || null;
    });
  }
  function bulIlce(plaka, ilAd, ad, merkez) {
    var q = 'SELECT * WHERE { ?i wdt:P31 wd:Q1147395; wdt:P131 ?pr. ?pr wdt:P31 wd:Q48336; wdt:P395 "' + pad(plaka) + '". FILTER NOT EXISTS{?i wdt:P576 ?e} ' + OPT + ' }';
    return sparql(q).then(function (rows) {
      var c = topla(rows), a = norm(ad), il = norm(ilAd);
      var hedef = merkez ? [il, 'merkez', il + ' merkez', 'merkez ' + il] : [a];
      var m = c.filter(function (o) { return hedef.indexOf(cekirdek(o.label)) >= 0; });
      m.sort(function (x, y) { return puan(y) - puan(x); });
      return m[0] || null;
    });
  }
  /* Vikipedi özeti: başlıktan; yoksa ad tahminleri (yer adının il adıyla geçtiği madde kabul edilir) */
  function ozet(baslik) { return getJSON(WP + encodeURIComponent(baslik.replace(/ /g, '_'))).catch(function () { return null; }); }
  function ozetBul(kesin, adaylar, ilAd) {
    // kesin: Wikidata'nın bağladığı madde; adaylar: tahmin edilen başlıklar (il adı metinde geçmeli)
    var il = norm(ilAd), liste = (kesin ? [{ t: kesin, k: true }] : []).concat(adaylar.map(function (t) { return { t: t }; })), i = 0;
    function dene() {
      if (i >= liste.length) return Promise.resolve(null);
      var x = liste[i++];
      return ozet(x.t).then(function (s) {
        if (s && s.type === 'standard' && (x.k || !il || norm(s.extract || '').indexOf(il) >= 0)) return s;
        return dene();
      });
    }
    return dene();
  }
  /* Commons dosyası: küçük resim adresi, yazar, lisans */
  function dosyaAdi(url) {
    if (!url) return null;
    url = String(url).split('?')[0];
    var m = /Special:FilePath\/(.+)$/.exec(url); if (m) return decodeURIComponent(m[1]).replace(/_/g, ' ');
    m = /\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/.exec(url); if (m) return decodeURIComponent(m[1]).replace(/_/g, ' ');
    return null; // tr.wikipedia'ya yerel yüklenmiş (serbest olmayabilir) dosyalar kullanılmaz
  }
  function temizle(html) { var d = document.createElement('div'); d.innerHTML = html || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function foto(dosya) {
    if (!dosya) return Promise.resolve(null);
    var u = COM + '?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&titles=' + encodeURIComponent('File:' + dosya);
    return getJSON(u).then(function (j) {
      var p = j.query && j.query.pages, k = p && Object.keys(p)[0], ii = k && p[k].imageinfo && p[k].imageinfo[0];
      if (!ii) return null;
      var md = ii.extmetadata || {}, lic = md.LicenseShortName ? md.LicenseShortName.value : '';
      if (/non-free|fair use|copyrighted/i.test(lic)) return null;
      return { src: ii.thumburl || ii.url, sayfa: ii.descriptionurl, yazar: temizle(md.Artist && md.Artist.value).slice(0, 80), lisans: lic, lisansUrl: md.LicenseUrl ? md.LicenseUrl.value : '', dosya: dosya };
    }).catch(function () { return null; });
  }

  function getir(anahtar, bul, adaylar, ilAd, yedekFoto) {
    if (mem[anahtar]) return mem[anahtar];
    var c = store[anahtar];
    if (c && Date.now() - c.t < TTL) return (mem[anahtar] = Promise.resolve(c.v));
    var p = bul().catch(function () { return null; }).then(function (o) {
      o = o || {};
      var kesin = o.art ? decodeURIComponent(o.art.split('/wiki/').pop()).replace(/_/g, ' ') : null;
      return ozetBul(kesin, adaylar, ilAd).then(function (s) {
        var si = s && (s.originalimage || s.thumbnail);
        var dosya = dosyaAdi(o.img) || (si && fotoMu(si.source) ? dosyaAdi(si.source) : null);
        // il maddesinde yalnızca harita varsa şehir maddesinin fotoğrafı kullanılır
        var yedek = dosya || !yedekFoto ? Promise.resolve(dosya) : ozet(yedekFoto).then(function (y) { var yi = y && (y.originalimage || y.thumbnail); return yi && fotoMu(yi.source) ? dosyaAdi(yi.source) : null; });
        return yedek.then(foto).then(function (f) {
          var v = {
            qid: o.qid || (s && s.wikibase_item) || null,
            aciklama: (s && s.description) || o.desc || '',
            metin: s ? s.extract : '',
            vikipedi: s && s.content_urls ? s.content_urls.desktop.page : null,
            foto: f,
            rakim: o.el ? Math.round(+o.el) : null,
            kurulus: o.inc && /^\d{4}/.test(o.inc) && +o.inc.slice(0, 4) >= 1000 ? +o.inc.slice(0, 4) : null,
            tel: o.tel || null, posta: o.post || null, site: o.site || null
          };
          store[anahtar] = { t: Date.now(), v: v }; save();
          return v;
        });
      });
    });
    p.catch(function () { delete mem[anahtar]; });
    return (mem[anahtar] = p);
  }


  /* Ürün ve hayvan tanıtımı: Vikipedi özeti, fotoğraf ve Wikidata'dan bilimsel ad / üst takson.
     Madde, metninde bitki ya da hayvan sözcükleri geçiyorsa kabul edilir (anlam ayrımı ve yer adları elenir). */
  var URUN_ES = { 'et tavugu': ['Tavuk'], 'yumurta tavugu': ['Tavuk'], 'kuru sogan': ['Soğan'], 'kuru sarimsak': ['Sarımsak'], 'misir dane': ['Mısır (bitki)', 'Mısır'],
    'silajlik misir': ['Silaj', 'Mısır (bitki)'], 'cay yas yaprak': ['Çay (bitki)', 'Çay'], 'pamuk kutlu': ['Pamuk'], 'kuru fasulye': ['Fasulye'], 'sakiz kabagi': ['Kabak'],
    'yonca yesil ot': ['Yonca'], 'hiyar': ['Salatalık', 'Hıyar'], 'kanola': ['Kolza', 'Kanola'], 'hashas tohumu': ['Haşhaş'], 'buyukbas hayvan': ['Büyükbaş hayvancılık', 'Sığır'],
    'kucukbas hayvan': ['Küçükbaş hayvancılık', 'Koyun'], 'aricilik': ['Arıcılık'], 'sigir': ['Sığır'], 'manda': ['Manda (hayvan)', 'Su sığırı', 'Manda'], 'kivi': ['Kivi (meyve)', 'Kivi'],
    'nar': ['Nar (meyve)', 'Nar'], 'erik': ['Erik'], 'misir': ['Mısır (bitki)'], 'biber': ['Biber (bitki)', 'Biber'], 'cilek': ['Çilek'], 'ceviz': ['Ceviz'], 'kavun': ['Kavun'] };
  var CANLI = /bitki|meyve|tahıl|sebze|baklagil|tür(ü|üdür|leri)?\b|cinsi|familya|ağaç|çalı|tohum|tarım|yetiştir|hayvan|memeli|evcil|kanatlı|kümes|arı|bal\b|yaprak|kök|yumru|yem/i;
  function urunBul(ad, adaylar) {
    var i = 0;
    function dene() {
      if (i >= adaylar.length) return Promise.resolve(null);
      return ozet(adaylar[i++]).then(function (s) {
        if (s && s.type === 'standard' && CANLI.test((s.description || '') + ' ' + (s.extract || '').slice(0, 400))) return s;
        return dene();
      });
    }
    return dene();
  }
  function takson(qid) {
    if (!qid) return Promise.resolve({});
    var q = 'SELECT ?ad ?ust ?ustAd ?fam ?famAd WHERE { OPTIONAL{wd:' + qid + ' wdt:P225 ?ad} OPTIONAL{wd:' + qid + ' wdt:P171 ?ust. ?ust rdfs:label ?ustAd FILTER(lang(?ustAd)="tr")} ' +
      'OPTIONAL{wd:' + qid + ' wdt:P171* ?fam. ?fam wdt:P105 wd:Q35409. ?fam wdt:P225 ?famAd} } LIMIT 3';
    return sparql(q).then(function (r) { var o = {}; r.forEach(function (x) { ['ad', 'ustAd', 'famAd'].forEach(function (k) { if (x[k] && !o[k]) o[k] = x[k]; }); }); return o; }).catch(function () { return {}; });
  }
  function urun(ad) {
    var n = norm(ad), anahtar = 'urun:' + n;
    if (mem[anahtar]) return mem[anahtar];
    var c = store[anahtar];
    if (c && Date.now() - c.t < TTL) return (mem[anahtar] = Promise.resolve(c.v));
    var sade = ad.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    var adaylar = (URUN_ES[n] || []).concat([ad + ' (bitki)', ad + ' (meyve)', ad, sade + ' (bitki)', sade]).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var p = urunBul(ad, adaylar).then(function (s) {
      if (!s) return null;
      var si = s.originalimage || s.thumbnail, dosya = si && fotoMu(si.source) ? dosyaAdi(si.source) : null;
      return Promise.all([foto(dosya), takson(s.wikibase_item)]).then(function (r) {
        var t = r[1] || {};
        var v = { qid: s.wikibase_item || null, baslik: s.title, aciklama: s.description || '', metin: s.extract || '', vikipedi: s.content_urls ? s.content_urls.desktop.page : null, foto: r[0],
          bilimsel: t.ad || null, ust: t.ustAd || null, familya: t.famAd || null };
        store[anahtar] = { t: Date.now(), v: v }; save();
        return v;
      });
    });
    p.catch(function () { delete mem[anahtar]; });
    return (mem[anahtar] = p);
  }

  root.VKWiki = {
    urun: urun,
    il: function (plaka, ad) { return getir('il:' + plaka, function () { return bulIl(plaka, ad); }, [ad + ' (il)', ad + ' ili', ad], '', ad); },
    ilce: function (plaka, ilAd, ad, merkez) {
      var adaylar = merkez ? [ilAd, ilAd + ' Merkez', 'Merkez, ' + ilAd] : [ad + ' (ilçe)', ad + ', ' + ilAd, ad];
      return getir('ilce:' + plaka + ':' + norm(ad), function () { return bulIlce(plaka, ilAd, ad, merkez); }, adaylar, ilAd);
    },
    _norm: norm, _cekirdek: cekirdek, _dosyaAdi: dosyaAdi,
    temizle: function () { store = {}; mem = {}; save(); }
  };
})(window);
