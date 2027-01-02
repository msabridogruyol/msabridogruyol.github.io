/*
  Statik içerik derleyici — msabridogruyol.com

  Ne yapar:
    1) Ana sayfayı (index.html) başsız Chrome'da açar; site.js içeriği data.js'ten çizer.
    2) Çizilen bölümleri index.html'deki boş kutuların içine <!--s-->…<!--/s--> işaretleriyle yazar.
       Böylece JavaScript çalıştırmayan arama ve yapay zekâ botları da tüm içeriği okur.
       Tarayıcıda site.js yine çalışır ve aynı kutuları yeniden çizer (dil değiştirme vb. bozulmaz).
    3) data.js'teki yayınlardan /yayinlar/ sayfalarını üretir.
    4) sitemap.xml'i yeniden yazar.

  data.js her değiştiğinde yeniden çalıştırın:
    NODE_PATH=/tmp/pp/node_modules node tools/statik.js
  (puppeteer-core ve /usr/bin/google-chrome gerekir.)
*/
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer-core');

const KOK = path.resolve(__dirname, '..');
const SITE = 'https://msabridogruyol.com';
const BUGUN = new Date().toISOString().slice(0, 10);
const crypto = require('crypto');
function surum(yol) { try { return crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname, '..', yol))).digest('hex').slice(0, 10); } catch (e) { return BUGUN.replace(/-/g, ''); } }

const KUTULAR = ['hero-kanit', 'about-text', 'tools', 'areas', 'band-title', 'band-venue', 'edu', 'exp',
  'corporate', 'community', 'ventures', 'pub-count', 'pub-filters', 'pubs', 'projects-featured', 'projects', 'research', 'year'];

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* ---------- 1) basit statik sunucu ---------- */
const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.ico': 'image/x-icon', '.pdf': 'application/pdf' };
function sunucu() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(KOK, p);
      if (!f.startsWith(KOK) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TUR[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

/* ---------- 2) ana sayfayı çiz ve yakala ---------- */
async function yakala(port) {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.setRequestInterception(true);
  p.on('request', q => (q.url().startsWith('http://127.0.0.1') ? q.continue() : q.abort()));
  await p.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle0' });
  await p.waitForFunction(() => document.querySelector('#exp li'));
  const veri = await p.evaluate(kutular => {
    const o = { kutu: {}, bag: {}, bandHref: document.getElementById('band-link')?.getAttribute('href') || '', site: window.SITE };
    kutular.forEach(id => { const e = document.getElementById(id); if (e) o.kutu[id] = e.innerHTML; });
    document.querySelectorAll('[data-bind]').forEach(e => { o.bag[e.dataset.bind] = e.textContent; });
    return o;
  }, KUTULAR);
  await b.close();
  return veri;
}

function gom(html, veri) {
  const isaretle = ic => '<!--s-->' + ic + '<!--/s-->';
  for (const [id, ic] of Object.entries(veri.kutu)) {
    const re = new RegExp('(<[a-z0-9]+\\b[^>]*\\bid="' + id + '"[^>]*>)(?:<!--s-->[\\s\\S]*?<!--/s-->)?');
    if (!re.test(html)) throw new Error('Kutu bulunamadı: ' + id);
    html = html.replace(re, (m, ac) => ac + isaretle(ic));
  }
  for (const [k, v] of Object.entries(veri.bag)) {
    const re = new RegExp('(<[a-z0-9]+\\b[^>]*\\bdata-bind="' + k.replace('.', '\\.') + '"[^>]*>)(?:<!--s-->[\\s\\S]*?<!--/s-->)?');
    html = html.replace(re, (m, ac) => ac + isaretle(esc(v)));
  }
  if (veri.bandHref) {
    html = html.replace(/(<a\b[^>]*\bid="band-link")(?: href="[^"]*")?/, '$1 href="' + esc(veri.bandHref) + '"');
  }
  return html;
}

/* ---------- 3) yayın sayfaları ---------- */
function slug(s) {
  const m = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'Ç': 'c', 'Ğ': 'g', 'Ö': 'o', 'Ş': 's', 'Ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
  return s.replace(/[çğıİöşüÇĞÖŞÜâîû]/g, c => m[c]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 8).join('-');
}
const TUR_AD = { article: 'Makale', paper: 'Çalışma makalesi', thesis: 'Yüksek lisans tezi' };
const SCHEMA_TUR = { article: 'ScholarlyArticle', paper: 'ScholarlyArticle', thesis: 'Thesis' };
const KISI = { '@type': 'Person', name: 'Mustafa Sabri Doğruyol', url: SITE + '/', sameAs: ['https://orcid.org/0000-0002-9382-1689'] };

function ozetler() {
  const f = path.join(KOK, 'tools', 'yayin-ozetleri.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
}

function sayfaKabuk({ baslik, aciklama, kanonik, ldjson, govde, derinlik }) {
  const u = '../'.repeat(derinlik);
  return `<!DOCTYPE html>
<!-- © ${new Date().getFullYear()} Mustafa Sabri Doğruyol. Tüm hakları saklıdır. Kullanım koşulları: ${SITE}/kullanim.html -->
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(baslik)}</title>
<meta name="description" content="${esc(aciklama)}">
<meta name="author" content="Mustafa Sabri Doğruyol">
<meta name="robots" content="index, follow, max-image-preview:large, noai, noimageai">
<meta name="tdm-reservation" content="1">
<link rel="canonical" href="${kanonik}">
<meta property="og:title" content="${esc(baslik)}">
<meta property="og:description" content="${esc(aciklama)}">
<meta property="og:url" content="${kanonik}">
<meta property="og:type" content="article">
<meta property="og:image" content="${SITE}/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${u}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${u}favicon.ico" sizes="any">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${u}yayinlar/yayin.css?v=${surum('yayinlar/yayin.css')}">
<script type="application/ld+json">
${JSON.stringify(ldjson, null, 2)}
</script>
</head>
<body>
<header class="y-bar"><a class="y-mark" href="${u}"><img src="${u}img/monogram-koyu-zemin.svg" alt="" width="28" height="28"><span>Mustafa Sabri Doğruyol</span></a></header>
<main class="y-wrap">
${govde}
</main>
<footer class="y-foot"><p>Mustafa Sabri Doğruyol, İstanbul'da Kiğılı İnsan Kaynakları'nda organizasyonel gelişim ve veri analitiği uzmanı olarak çalışan bir ekonometristtir.</p>
<p><a href="${u}">msabridogruyol.com</a> · <a href="${u}yayinlar/">Yayın listesi</a> · <a href="${u}kullanim.html">Kullanım ve telif</a></p></footer>
</body>
</html>
`;
}

function yayinlar(S) {
  const oz = ozetler();
  const dizin = path.join(KOK, 'yayinlar');
  fs.mkdirSync(dizin, { recursive: true });
  const liste = [];
  S.publications.forEach(p => {
    const s = slug(p.title);
    const venue = (p.venue && (p.venue.tr || p.venue)) || '';
    const kanonik = `${SITE}/yayinlar/${s}/`;
    const o = oz[s] || {};
    const adlar = o.yazarlar || ['Mustafa Sabri Doğruyol'].concat(o.ortakYazarlar || []);
    const yazarlar = adlar.map(n => n === 'Mustafa Sabri Doğruyol' ? KISI : { '@type': 'Person', name: n });
    const ld = {
      '@context': 'https://schema.org', '@type': SCHEMA_TUR[p.type] || 'ScholarlyArticle',
      headline: p.title.slice(0, 110), name: p.title, author: yazarlar, datePublished: String(p.year), inLanguage: o.dil || 'tr',
      url: kanonik, sameAs: p.href || undefined, isPartOf: venue && p.type !== 'thesis' ? { '@type': 'Periodical', name: venue.split(',')[0].replace(/^.*· /, '') } : undefined,
      about: o.konular, abstract: o.ozet, mainEntityOfPage: kanonik
    };
    if (p.type === 'thesis') { ld.inSupportOf = 'Yüksek lisans (Ekonometri)'; ld.sourceOrganization = { '@type': 'CollegeOrUniversity', name: 'Sakarya Üniversitesi' }; }
    const aciklama = (o.ozet || `${p.title}. ${venue}.`).slice(0, 158);
    const govde = `<p class="y-ust"><a href="../">Yayınlar</a> · ${esc(TUR_AD[p.type] || 'Yayın')} · ${p.year}</p>
<h1>${esc(p.title)}</h1>
<p class="y-yazar">${esc(adlar.join(', '))}</p>
<p class="y-venue">${esc(venue)}</p>
${o.ozet ? `<h2>Özet</h2>\n<p>${esc(o.ozet)}</p>` : ''}
${o.yontem ? `<h2>Yöntem</h2>\n<p>${esc(o.yontem)}</p>` : ''}
${o.konular ? `<p class="y-etiket">${o.konular.map(k => `<span>${esc(k)}</span>`).join('')}</p>` : ''}
${p.href ? `<p><a class="y-btn" href="${esc(p.href)}" rel="noopener">Yayının tam metni</a></p>` : ''}
<h2>Atıf</h2>
<p class="y-atif">${esc(o.atif || `Doğruyol, M. S. (${p.year}). ${p.title}. ${venue}.`)}</p>`;
    fs.mkdirSync(path.join(dizin, s), { recursive: true });
    fs.writeFileSync(path.join(dizin, s, 'index.html'), sayfaKabuk({ baslik: `${p.title} | Mustafa Sabri Doğruyol`, aciklama, kanonik, ldjson: ld, govde, derinlik: 2 }));
    liste.push({ s, p, venue });
  });
  const ldListe = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Mustafa Sabri Doğruyol — Yayınlar', url: `${SITE}/yayinlar/`,
    about: KISI, hasPart: liste.map(x => ({ '@type': SCHEMA_TUR[x.p.type] || 'ScholarlyArticle', name: x.p.title, url: `${SITE}/yayinlar/${x.s}/`, datePublished: String(x.p.year) })) };
  const govde = `<h1>Yayınlar</h1>
<p class="y-giris">Mustafa Sabri Doğruyol'un makaleleri, çalışma makalesi ve yüksek lisans tezi. Çalışmalar ekonometri, iktisat tarihi, İK analitiği ve çok kriterli karar verme alanlarındadır.</p>
<ol class="y-liste">
${liste.map(x => `  <li><a href="${x.s}/">${esc(x.p.title)}</a><span>${esc(x.venue)}</span></li>`).join('\n')}
</ol>`;
  fs.writeFileSync(path.join(dizin, 'index.html'), sayfaKabuk({ baslik: 'Yayınlar | Mustafa Sabri Doğruyol', aciklama: "Mustafa Sabri Doğruyol'un ekonometri, iktisat tarihi ve İK analitiği alanındaki makaleleri, çalışma makalesi ve yüksek lisans tezi.", kanonik: `${SITE}/yayinlar/`, ldjson: ldListe, govde, derinlik: 1 }));
  return liste.map(x => x.s);
}


/* ---------- 3b) araç sayfaları (/araclar/) ---------- */
function aracKabuk({ baslik, aciklama, kanonik, ldjson, govde, derinlik, ekBetik }) {
  const u = '../'.repeat(derinlik);
  return `<!DOCTYPE html>
<!-- © ${new Date().getFullYear()} Mustafa Sabri Doğruyol. Tüm hakları saklıdır. Kullanım koşulları: ${SITE}/kullanim.html -->
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(baslik)}</title>
<meta name="description" content="${esc(aciklama)}">
<meta name="author" content="Mustafa Sabri Doğruyol">
<meta name="robots" content="index, follow, max-image-preview:large, noai, noimageai">
<meta name="tdm-reservation" content="1">
<link rel="canonical" href="${kanonik}">
<meta property="og:title" content="${esc(baslik)}">
<meta property="og:description" content="${esc(aciklama)}">
<meta property="og:url" content="${kanonik}">
<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#14203B">
<link rel="icon" href="${u}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${u}favicon.ico" sizes="any">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&family=Source+Serif+4:opsz,wght@8..60,600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${u}araclar/ortak/arac.css?v=${surum('araclar/ortak/arac.css')}">
<script type="application/ld+json">
${JSON.stringify(ldjson, null, 2)}
</script>
</head>
<body>
<header class="a-bar"><a class="a-mark" href="${u}"><img src="${u}img/monogram-koyu-zemin.svg" alt="" width="28" height="28"><span>Mustafa Sabri Doğruyol</span></a>
<nav aria-label="Araçlar"><a href="${u}araclar/">Araçlar</a><a href="${u}yayinlar/">Yayınlar</a><a href="${u}veri-koprusu/">Veri Köprüsü</a></nav></header>
${govde}
<footer class="a-foot"><p>Mustafa Sabri Doğruyol, İstanbul'da Kiğılı İnsan Kaynakları'nda organizasyonel gelişim ve veri analitiği uzmanı olarak çalışan bir ekonometristtir.</p>
<p><a href="${u}">msabridogruyol.com</a> · <a href="${u}araclar/">Araçlar</a> · <a href="${u}yayinlar/">Yayınlar</a> · <a href="${u}kullanim.html">Kullanım ve telif</a> · <a href="${u}gizlilik.html">Gizlilik</a></p></footer>
${ekBetik ? `<script src="${ekBetik}" defer></script>` : `<script src="${u}araclar/ortak/baslat.js?v=${surum('araclar/ortak/baslat.js')}" defer></script>`}
<script src="${u}assets/tracker.js?v=202612032010" defer></script>
</body>
</html>
`;
}

function jsArac(a, kanonik, diger, dizin) {
  const betik = `araclar/${a.slug}/donusturucu.js`;
  const app = {
    '@type': 'WebApplication', '@id': kanonik + '#uygulama', name: a.ad, url: kanonik, description: a.aciklama,
    applicationCategory: 'UtilitiesApplication', applicationSubCategory: 'Dosya dönüştürme', operatingSystem: 'Web tarayıcısı',
    browserRequirements: 'Güncel bir web tarayıcısı (Chrome, Edge, Firefox, Safari)', inLanguage: 'tr', isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' }, featureList: a.donusumler.map(d => d.ad),
    author: { '@type': 'Person', name: 'Mustafa Sabri Doğruyol', url: SITE + '/' }
  };
  const sss = { '@type': 'FAQPage', '@id': kanonik + '#sss', mainEntity: a.sss.map(q => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: q[1] } })) };
  const ld = { '@context': 'https://schema.org', '@graph': [app, sss] };
  const kisa = d => `  <a href="#${d.id}" data-d="${d.id}"><span class="d-bicim">${d.bicim.map((b, k) => (k ? '<s aria-hidden="true">→</s>' : '') + `<i data-b="${b[0]}">${esc(b[1])}</i>`).join('')}</span><b>${esc(d.ad)}</b></a>`;
  const gruplar = [...new Set(a.donusumler.map(d => d.grup || 'Diğer'))];
  const kis = gruplar.map(g => `<div class="d-grup" role="group" aria-label="${esc(g)}"><h3>${esc(g)}</h3><div class="d-grup-izgara">\n${a.donusumler.filter(d => (d.grup || 'Diğer') === g).map(kisa).join('\n')}\n</div></div>`).join('\n');
  const govde = `<main class="a-wrap" id="main">
<p class="a-ust"><a href="../">Araçlar</a> · Ücretsiz · Tarayıcıda çalışır</p>
<h1>${esc(a.ad)}</h1>
<p class="a-giris">${esc(a.giris)}</p>
<dl class="a-rakam">${a.rakamlar.map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>

<section class="a-uyg d-kutu" id="donusturucu" aria-label="${esc(a.ad)}">
<nav class="d-kisayollar" aria-label="Dönüşüm türleri">
${kis}
</nav>
<div class="d-alan"><noscript><p class="d-not">Dönüştürücü JavaScript ile çalışır; tarayıcınızda JavaScript’i etkinleştirin.</p></noscript></div>
<p class="a-gizlilik">Dosyalarınız cihazınızdan çıkmaz: okuma ve dönüştürme tarayıcınızda yapılır; hiçbir sunucuya yüklenmez ya da kaydedilmez.</p>
</section>

<h2>Neler yapabilirsiniz?</h2>
${gruplar.map(g => `<h3>${esc(g)}</h3>\n<ul class="a-testler">\n${a.donusumler.filter(d => (d.grup || 'Diğer') === g).map(d => `  <li><b><a href="${d.sayfa ? d.sayfa.yol + '/' : '#' + d.id}">${esc(d.sayfa ? d.sayfa.h1 : d.ad)}</a></b><span>${esc(d.aciklama)}</span></li>`).join('\n')}\n</ul>`).join('\n')}

<h2>Nasıl çalışır?</h2>
<ul class="a-liste">
${a.nasil.map(x => `  <li>${esc(x)}</li>`).join('\n')}
</ul>

<h2>Desteklenen dosyalar</h2>
<p>${esc(a.bicim)}</p>

<h2>Sınırlar</h2>
<p class="a-not">${esc(a.sinirlar)}</p>

<h2>Sık sorulan sorular</h2>
${a.sss.map(q => `<h3>${esc(q[0])}</h3>\n<p>${esc(q[1])}</p>`).join('\n')}

<p style="margin-top:2rem">Kullanılan açık kaynak bileşenler ve lisansları: <a href="lib/LISANSLAR.txt">LISANSLAR.txt</a> · Diğer araç: <a href="../${diger.slug}/">${esc(diger.ad)}</a></p>
</main>`;
  fs.mkdirSync(path.join(dizin, a.slug), { recursive: true });
  fs.writeFileSync(path.join(dizin, a.slug, 'index.html'), aracKabuk({ baslik: `${a.baslik} | Mustafa Sabri Doğruyol`, aciklama: a.aciklama, kanonik, ldjson: ld, govde, derinlik: 2, ekBetik: `../../${betik}?v=${surum(betik)}` }));
  return a.donusumler.filter(d => d.sayfa).map(d => donusumSayfasi(a, d, kanonik, kis, betik, dizin));
}

/* Dosya dönüştürücünün her dönüşümü için ayrı sayfa (ör. /araclar/dosya-donusturucu/excel-pdf-cevir/).
   Araç aynı; sayfa açılınca ilgili dönüşüm seçili gelir (data-varsayilan). */
function donusumSayfasi(a, d, anaKanonik, kis, betik, dizin) {
  const s = d.sayfa, kanonik = `${anaKanonik}${s.yol}/`;
  const gizlilikS = ['Dosyalarım bir sunucuya yükleniyor mu?', 'Hayır. Dosyalar tarayıcınızda okunur ve dönüştürülür; hiçbir sunucuya gönderilmez, kaydedilmez.'];
  const sss = s.sss.concat([gizlilikS]);
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebApplication', '@id': kanonik + '#uygulama', name: s.h1, url: kanonik, description: s.aciklama,
      applicationCategory: 'UtilitiesApplication', applicationSubCategory: 'Dosya dönüştürme', operatingSystem: 'Web tarayıcısı',
      inLanguage: 'tr', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' },
      isPartOf: { '@id': anaKanonik + '#uygulama' }, author: { '@type': 'Person', name: 'Mustafa Sabri Doğruyol', url: SITE + '/' } },
    { '@type': 'FAQPage', '@id': kanonik + '#sss', mainEntity: sss.map(q => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: q[1] } })) },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Araçlar', item: `${SITE}/araclar/` },
      { '@type': 'ListItem', position: 2, name: a.ad, item: anaKanonik },
      { '@type': 'ListItem', position: 3, name: s.h1, item: kanonik }] }
  ] };
  const digerleri = a.donusumler.filter(x => x.sayfa && x.id !== d.id);
  const govde = `<main class="a-wrap" id="main">
<p class="a-ust"><a href="../../">Araçlar</a> · <a href="../">${esc(a.ad)}</a> · Ücretsiz · Tarayıcıda çalışır</p>
<h1>${esc(s.h1)}</h1>
<p class="a-giris">${esc(s.giris)}</p>

<section class="a-uyg d-kutu" id="donusturucu" data-varsayilan="${d.id}" aria-label="${esc(s.h1)}">
<nav class="d-kisayollar" aria-label="Dönüşüm türleri">
${kis}
</nav>
<div class="d-alan"><noscript><p class="d-not">Dönüştürücü JavaScript ile çalışır; tarayıcınızda JavaScript’i etkinleştirin.</p></noscript></div>
<p class="a-gizlilik">Dosyalarınız cihazınızdan çıkmaz: okuma ve dönüştürme tarayıcınızda yapılır; hiçbir sunucuya yüklenmez ya da kaydedilmez.</p>
</section>

<h2>Nasıl yapılır?</h2>
<ol class="a-liste">
${s.adimlar.map(x => `  <li>${esc(x)}</li>`).join('\n')}
</ol>

<h2>Sık sorulan sorular</h2>
${sss.map(q => `<h3>${esc(q[0])}</h3>\n<p>${esc(q[1])}</p>`).join('\n')}

<h2>Sınırlar</h2>
<p class="a-not">${esc(a.sinirlar)}</p>

<h2>Diğer dönüşümler</h2>
<ul class="a-testler">
${digerleri.map(x => `  <li><b><a href="../${x.sayfa.yol}/">${esc(x.sayfa.h1)}</a></b><span>${esc(x.aciklama)}</span></li>`).join('\n')}
</ul>

<p style="margin-top:2rem">Tüm dönüşümler tek sayfada: <a href="../">${esc(a.ad)}</a> · Açık kaynak bileşenler ve lisansları: <a href="../lib/LISANSLAR.txt">LISANSLAR.txt</a></p>
</main>`;
  fs.mkdirSync(path.join(dizin, a.slug, s.yol), { recursive: true });
  fs.writeFileSync(path.join(dizin, a.slug, s.yol, 'index.html'), aracKabuk({ baslik: `${s.baslik} | Mustafa Sabri Doğruyol`, aciklama: s.aciklama, kanonik, ldjson: ld, govde, derinlik: 3, ekBetik: `../../../${betik}?v=${surum(betik)}` }));
  return `${a.slug}/${s.yol}`;
}

function araclar() {
  const f = path.join(KOK, 'tools', 'araclar.json');
  if (!fs.existsSync(f)) return [];
  const A = JSON.parse(fs.readFileSync(f, 'utf8'));
  const dizin = path.join(KOK, 'araclar');
  const sl = [];
  A.forEach((a, i) => {
    const kanonik = `${SITE}/araclar/${a.slug}/`;
    const diger = A[(i + 1) % A.length];
    if (a.tur === 'js') { const alt = jsArac(a, kanonik, diger, dizin); sl.push(a.slug, ...alt); return; }
    const tumTest = a.kategoriler.flatMap(k => k.testler.map(t => t[0]));
    const ld = {
      '@context': 'https://schema.org', '@type': 'WebApplication', name: a.ad, url: kanonik, description: a.aciklama,
      applicationCategory: 'EducationalApplication', applicationSubCategory: 'İstatistik ve ekonometri', operatingSystem: 'Web tarayıcısı',
      browserRequirements: 'WebAssembly destekli güncel bir tarayıcı', inLanguage: 'tr', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' }, featureList: tumTest,
      author: { '@type': 'Person', name: 'Mustafa Sabri Doğruyol', url: SITE + '/' },
      sameAs: a.kaynak, softwareRequirements: 'Python (Pyodide), Streamlit (stlite), statsmodels, SciPy'
    };
    // Uygulama dosyaları içerik özetiyle sürümlenir; böylece tarayıcı önbelleği eski kodu çalıştırmaz
    const dosyalar = Object.fromEntries(Object.entries(a.dosyalar).map(([ad, yol]) => [ad, `${yol}?v=${surum(`araclar/${a.slug}/${yol}`)}`]));
    const cfg = { giris: a.girisDosyasi, dosyalar, gereksinim: a.gereksinim };
    const tablo = `<table class="a-tablo"><thead><tr>${a.ornekTablo[0].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${a.ornekTablo.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    const govde = `<main class="a-wrap" id="main">
<p class="a-ust"><a href="../">Araçlar</a> · Ücretsiz · Tarayıcıda çalışır</p>
<h1>${esc(a.ad)}</h1>
<p class="a-giris">${esc(a.giris)}</p>
<dl class="a-rakam">${a.rakamlar.map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>

<section class="a-uyg" aria-label="${esc(a.ad)} uygulaması" data-arac='${esc(JSON.stringify(cfg))}'>
  <div class="a-uyg__bas">
    <p>Araç Python ile doğrudan tarayıcınızda çalışır. Kendi Excel ya da CSV dosyanızı yükleyebilir veya hazır örnek veriyle hemen deneyebilirsiniz.</p>
    <button class="a-baslat" type="button">Aracı başlat</button>
  </div>
  <p class="a-durum" role="status" aria-live="polite"></p>
  <div class="a-sahne" hidden></div>
  <p class="a-gizlilik">Verileriniz cihazınızdan çıkmaz: dosya tarayıcınızda okunur ve hesaplamalar tarayıcınızda yapılır; hiçbir sunucuya gönderilmez ya da kaydedilmez.</p>
</section>

<h2>Neler yapabilirsiniz?</h2>
${a.kategoriler.map(k => `<h3>${esc(k.ad)}</h3>\n<ul class="a-testler">\n${k.testler.map(t => `  <li><b>${esc(t[0])}</b><span>${esc(t[1])}</span></li>`).join('\n')}\n</ul>`).join('\n')}

<h2>Veri biçimi</h2>
<p>${esc(a.bicim)}</p>
${tablo}
<p>Araçtaki "Örnek veri" seçeneği bu biçimde, yapay olarak üretilmiş bir veri setini açar; gerçek istatistik değildir. Veriyi dosya yüklemek yerine Excel'den kopyalayıp "Tablo yapıştır" alanına da yapıştırabilirsiniz.</p>

<h2>Nasıl çalışır?</h2>
<ul class="a-liste">
  <li>"Aracı başlat" düğmesine bastığınızda Python ortamı (Pyodide) ve istatistik kütüphaneleri tarayıcınıza yüklenir. İlk açılış bağlantınıza göre 30–60 saniye sürebilir; sonraki açılışlarda dosyalar önbellekten gelir.</li>
  <li>Testi ve değişkenleri seçip çalıştırdığınızda sonuç tablosu, grafikler ve Türkçe otomatik yorum birlikte gösterilir.</li>
  <li>Sonuç tablolarını Excel dosyası olarak indirebilirsiniz.</li>
</ul>

<h2>Sınırlar</h2>
<p class="a-not">${esc(a.sinirlar)}</p>

<h2>Atıf</h2>
<p class="a-atif">Doğruyol, M. S. (${new Date().getFullYear()}). ${esc(a.ad)} [Web uygulaması]. ${kanonik}</p>
<p>Kaynak kod: <a href="${esc(a.kaynak)}" rel="noopener">GitHub</a> · Diğer araç: <a href="../${diger.slug}/">${esc(diger.ad)}</a></p>
</main>`;
    fs.mkdirSync(path.join(dizin, a.slug), { recursive: true });
    fs.writeFileSync(path.join(dizin, a.slug, 'index.html'), aracKabuk({ baslik: `${a.baslik} | Mustafa Sabri Doğruyol`, aciklama: a.aciklama, kanonik, ldjson: ld, govde, derinlik: 2 }));
    sl.push(a.slug);
  });
  const ldListe = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Araçlar', url: `${SITE}/araclar/`,
    hasPart: A.map(a => ({ '@type': 'WebApplication', name: a.ad, url: `${SITE}/araclar/${a.slug}/` })) };
  const govde = `<main class="a-wrap" id="main">
<p class="a-ust">Ücretsiz · Kayıt gerektirmez · Tarayıcıda çalışır</p>
<h1>Araçlar</h1>
<p class="a-giris">Ekonometri ve istatistik analizlerini, Excel, Word, PDF ve görsel dönüşümlerini kurulum yapmadan doğrudan tarayıcıda çalıştıran ücretsiz araçlar. Dosyalarınız ve verileriniz cihazınızdan çıkmaz.</p>
<ul class="a-testler">
${A.map(a => `  <li><b><a href="${a.slug}/">${esc(a.ad)}</a></b><span>${esc(a.aciklama)}</span></li>`).join('\n')}
</ul>
<p style="margin-top:2rem">Açık veri paneli için: <a href="../veri-koprusu/">Veri Köprüsü</a></p>
</main>`;
  fs.writeFileSync(path.join(dizin, 'index.html'), aracKabuk({ baslik: 'Ücretsiz araçlar: ekonometri, istatistik ve dosya dönüştürme | Mustafa Sabri Doğruyol', aciklama: 'Ekonometrik testleri, istatistik analizlerini ve Excel, Word, PDF dönüşümlerini kurulum yapmadan tarayıcıda çalıştıran ücretsiz araçlar. Dosyalar cihazdan çıkmaz.', kanonik: `${SITE}/araclar/`, ldjson: ldListe, govde, derinlik: 1 }));
  return sl;
}

/* ---------- 4) sitemap ---------- */
function sitemap(sluglar, aracSl) {
  const sayfalar = [
    ['/', BUGUN, 'monthly', '1.0'],
    ['/yayinlar/', BUGUN, 'monthly', '0.8'],
    ...sluglar.map(s => [`/yayinlar/${s}/`, BUGUN, 'yearly', '0.6']),
    ['/araclar/', BUGUN, 'monthly', '0.8'],
    ...aracSl.map(s => [`/araclar/${s}/`, BUGUN, 'monthly', '0.8']),
    ['/veri-koprusu/', BUGUN, 'weekly', '0.9'],
    ['/veri-koprusu/hakkinda.html', BUGUN, null, '0.4'],
    ['/kart/', BUGUN, 'yearly', '0.5'],
    ['/cv.pdf', BUGUN, 'monthly', '0.6'],
    ['/gizlilik.html', '2026-11-14', null, '0.3'],
    ['/kullanim.html', BUGUN, null, '0.3']
    /* Hak Pusulası hukukçu onayına kadar sitemap'te yer almaz (sayfada noindex). */
  ];
  const x = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sayfalar.map(([u, d, c, p]) => `  <url>\n    <loc>${SITE}${u}</loc>\n    <lastmod>${d}</lastmod>\n${c ? `    <changefreq>${c}</changefreq>\n` : ''}    <priority>${p}</priority>\n  </url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(KOK, 'sitemap.xml'), x);
}

(async () => {
  const s = await sunucu();
  try {
    const veri = await yakala(s.address().port);
    const f = path.join(KOK, 'index.html');
    fs.writeFileSync(f, gom(fs.readFileSync(f, 'utf8'), veri));
    const sl = yayinlar(veri.site);
    const ar = araclar();
    sitemap(sl, ar);
    console.log('Gömülen kutu:', Object.keys(veri.kutu).length, '· yayın sayfası:', sl.length, '· araç sayfası:', ar.length);
  } finally { s.close(); }
})().catch(e => { console.error(e); process.exit(1); });
