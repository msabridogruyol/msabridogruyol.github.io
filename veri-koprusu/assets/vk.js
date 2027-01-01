/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — sayfa mantığı */
(function () {
  'use strict';
  try { console.info('%cVeri Köprüsü%c\n© 2026 Mustafa Sabri Doğruyol · msabridogruyol.com\nKod, tasarım ve derlenmiş veri izinsiz kullanılamaz: https://msabridogruyol.com/kullanim.html', 'font-weight:700;font-size:13px', ''); } catch (e) {}
  var VK = window.VK, C = window.SUPABASE || {};
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function slug(s) { return VK.norm(s).replace(/ /g, '-'); }
  // CSS değişkeni okuma: getComputedStyle pahalı olduğu için tema ve vurgu rengi değişmedikçe önbellekten
  var CSSV = {}, CSSV_ANAHTAR = '';
  function cssv(n) {
    var a = (document.documentElement.getAttribute('data-theme') || '') + '|' + document.body.style.cssText + '|' + document.documentElement.style.cssText;
    if (a !== CSSV_ANAHTAR) { CSSV = {}; CSSV_ANAHTAR = a; }
    return n in CSSV ? CSSV[n] : (CSSV[n] = getComputedStyle(document.body).getPropertyValue(n).trim());
  }
  function nf(v, d) { return VK.NF({ maximumFractionDigits: d == null ? 1 : d }).format(v); }
  function pctf(p) {
    if (Math.abs(p) < 0.05) return '%0';
    if (p >= 1000) { var k = 1 + p / 100; return nf(k, k < 10 ? 1 : 0) + ' kat'; }   // küçük tabandan büyük artış: "+%6.800" yerine "69 kat"
    return (p > 0 ? '+' : p < 0 ? '−' : '') + '%' + nf(Math.abs(p), Math.abs(p) < 10 ? 1 : 0);
  }
  // Yüzde fark yalnızca iki değer de pozitifse anlamlıdır (SEGE skoru, net göç gibi eksi değerli ya da ortalaması sıfıra yakın
  // göstergelerde yüzde milyonlara çıkar): öyle değilse birimli fark yazılır.
  function yuzdeAnlamli(v, ref) { return v != null && ref != null && ref > 0 && v >= 0; }
  function farkMetin(v, ref, g) {
    if (yuzdeAnlamli(v, ref)) return pctf((v - ref) / ref * 100);
    var d = v - ref; return (d > 0 ? '+' : d < 0 ? '−' : '') + VK.fmt(Math.abs(d), g) + unit(g);
  }
  // Türkiye ile karşılaştırma metni: çok büyük oranda "Türkiye'ye göre 22 kat" yerine "Türkiye'nin 22 katı"
  function trKarsi(v, trv, g) {
    if (yuzdeAnlamli(v, trv) && (v - trv) / trv * 100 >= 1000) { var k = v / trv; return 'Türkiye\'nin ' + nf(k, k < 10 ? 1 : 0) + ' katı'; }
    return 'Türkiye\'ye göre ' + farkMetin(v, trv, g);
  }
  // Kaynağın artık yayımlamadığı seri: kartta ve gösterge başlığında uyarı
  function eskiRozet(g) { return g && g.guncel_degil ? ' <span class="vk-eski" title="Bu veri kaynakta artık güncellenmiyor; son yayımlanan yıl ' + g.guncel_degil + '.">Güncellenmiyor</span>' : ''; }
  function eskiNot(g) { return g && g.guncel_degil ? ' <span class="vk-eski vk-eski--not">Bu veri kaynakta artık güncellenmiyor; son yayımlanan yıl ' + g.guncel_degil + '.</span>' : ''; }
  /* Tema sekmeleri yatay kayar: taşınca kenarlarda ok düğmeleri ve solma görünür, seçili sekme görünür alana getirilir */
  function temaKaydirDurum() {
    var n = $('themes'); if (!n) return;
    var k = n.parentNode, sol = n.scrollLeft > 4, sag = n.scrollLeft + n.clientWidth < n.scrollWidth - 4;
    k.classList.toggle('is-sol', sol); k.classList.toggle('is-sag', sag);
    k.querySelector('.vk-themes__ok--sol').hidden = !sol; k.querySelector('.vk-themes__ok--sag').hidden = !sag;
  }
  function temaKaydirKur() {
    var n = $('themes'); if (!n || n._kaydir) { temaKaydirDurum(); return; }
    n._kaydir = true;
    n.addEventListener('scroll', temaKaydirDurum, { passive: true });
    window.addEventListener('resize', temaKaydirDurum);
    if (window.ResizeObserver) new ResizeObserver(temaKaydirDurum).observe(n);   // yükleme bitip sekmeler görünür olunca da
    n.parentNode.querySelectorAll('.vk-themes__ok').forEach(function (b) {
      b.addEventListener('click', function () { n.scrollBy({ left: +b.dataset.yon * Math.max(200, n.clientWidth * 0.7), behavior: 'smooth' }); });
    });
    temaKaydirDurum();
    tumTemaKur();
  }
  /* Tüm temalar: şeridin sağındaki düğme bütün temaları tek bakışta gösteren bir liste açar */
  function tumTemaKur() {
    var b = $('themes-tum-ac'), p = $('themes-tum'); if (!b || !p || b._kur) return;
    b._kur = true;
    function kapat(odak) { if (p.hidden) return; p.hidden = true; b.setAttribute('aria-expanded', 'false'); if (odak) b.focus(); }
    function ac() {
      p.innerHTML = $('themes').innerHTML;
      p.hidden = false; b.setAttribute('aria-expanded', 'true');
      var s = p.querySelector('[aria-current="page"]') || p.querySelector('a'); if (s) s.focus();
    }
    b.addEventListener('click', function () { p.hidden ? ac() : kapat(true); });
    p.addEventListener('click', function (e) { if (e.target.closest('a')) kapat(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') kapat(true); });
    document.addEventListener('click', function (e) { if (!p.hidden && !p.contains(e.target) && !b.contains(e.target)) kapat(false); });
    window.addEventListener('hashchange', function () { kapat(false); });
  }
  function temaGoster(tab) {
    var n = $('themes'); if (!n || !tab) return;
    var a = tab.offsetLeft - n.offsetLeft, b = a + tab.offsetWidth;
    if (a < n.scrollLeft + 40 || b > n.scrollLeft + n.clientWidth - 40) n.scrollTo({ left: Math.max(0, a - n.clientWidth / 2 + tab.offsetWidth / 2), behavior: 'smooth' });
  }
  /* ------------------------------------------------------------------
     ARAŞTIRMALAR: Türkiye geneli anket sonuçları (TÜİK bülten tabloları, veri/otomatik/arastirma_tablolar.json) ve
     kullanım koşulları nedeniyle yalnızca bağlantıyla verilen araştırmalar. Her sonucun kaynağı gösterilir.
     ------------------------------------------------------------------ */
  var ARA_SIRA = ['Yaşam ve toplum', 'Çocuk, genç ve yaşlı', 'Sağlık ve spor', 'Bilişim', 'Eğitim', 'Ekonomi ve tüketim', 'Uluslararası araştırmalar', 'Veri Kaynağı derlemeleri', 'Akademik veri arşivleri', 'Siyasi anketler'];
  var ARA_NOT = {
    'Siyasi anketler': 'Seçim ve oy eğilimi anketleri şirketlerin kendi yöntemine dayanır; tarih, örneklem büyüklüğü, görüşme yöntemi ve hata payı anketten ankete değişir. Veri Köprüsü anket sonucu yayımlamaz; anketleri kaynaklarıyla derleyen sayfalara yönlendirir. Şirketlerin raporlarının çoğu abonelikle ya da kullanım kısıtıyla yayımlanır.',
    'Veri Kaynağı derlemeleri': 'Veri Kaynağı (verikaynagi.com, İzlemedeyiz Derneği) resmî kurumların yayımladığı verileri grafiklerle derler. Buradaki tablolar Veri Kaynağı\'nın CC BY-NC lisanslı grafiklerinden, yalnızca asıl kaynağı kamu kurumu olanlar seçilerek alınmıştır; her tablonun asıl kaynağı altında yazılıdır.',
    'Akademik veri arşivleri': 'Makalelerde kullanılan anket veri setleri bu arşivlerde yayımlanır. Her veri setinin lisansı ayrıdır; kullanmadan önce veri setinin sayfasındaki lisansı ve atıf biçimini kontrol edin.'
  };
  var ARA_BAG = [
    { k: 'Uluslararası araştırmalar', ad: 'OECD Bölgesel İyi Oluş', kurum: 'OECD', duzey: '26 alt bölge (İBBS-2)', d: 'Gelir, iş, konut, eğitim, sağlık, çevre, güvenlik, katılım, hizmetlere erişim, sosyal destek ve yaşam memnuniyeti boyutlarında bölgeler arası karşılaştırma.', u: 'https://www.oecdregionalwellbeing.org' },
    { k: 'Uluslararası araştırmalar', ad: 'Dünya Değerler Araştırması (WVS)', kurum: 'World Values Survey Association', duzey: 'Türkiye geneli, 1990–2018 dalgaları', d: 'İnançlar, değerler, güven, aile, din, siyasete ilgi ve öznel iyi oluş üzerine uluslararası karşılaştırmalı araştırma; Türkiye bütün dalgalarda yer alır.', u: 'https://www.worldvaluessurvey.org' },
    { k: 'Sağlık ve spor', ad: 'Türkiye Nüfus ve Sağlık Araştırması', kurum: 'Hacettepe Üniversitesi Nüfus Etütleri Enstitüsü', duzey: 'Türkiye, 5 ve 12 bölge', d: 'Doğurganlık, aile planlaması, anne ve çocuk sağlığı, bebek ve çocuk ölümlülüğü; 1968\'den bu yana yaklaşık beş yılda bir.', u: 'https://hips.hacettepe.edu.tr/en/2018_turkey_demographic_and_health_survey-198' },
    { k: 'Uluslararası araştırmalar', ad: 'Avrupa Sosyal Araştırması (ESS)', kurum: 'ESS ERIC', duzey: 'Türkiye geneli, 2004 ve 2008', d: 'Güven, değerler, siyasete ilgi, iyi oluş, göç ve ayrımcılık algısı üzerine Avrupa karşılaştırmalı araştırma; veri ESS Veri Portalı\'nda.', u: 'https://ess.sikt.no' },
    { k: 'Uluslararası araştırmalar', ad: 'Avrupa Değerler Araştırması (EVS)', kurum: 'EVS / GESIS', duzey: 'Türkiye geneli, 1990–2008 dalgaları', d: 'Aile, iş, din, siyaset ve toplum değerleri; Dünya Değerler Araştırması ile ortak soru kümesi.', u: 'https://europeanvaluesstudy.eu' },
    { k: 'Uluslararası araştırmalar', ad: 'Uluslararası Sosyal Anket Programı (ISSP)', kurum: 'ISSP / GESIS', duzey: 'Türkiye geneli, dönemsel modüller', d: 'Her yıl farklı bir konu: rol ve aile, çalışma, sağlık, çevre, ulusal kimlik, sosyal eşitsizlik.', u: 'https://issp.org' },
    { k: 'Uluslararası araştırmalar', ad: 'Eurobarometre', kurum: 'Avrupa Komisyonu', duzey: 'Türkiye geneli (aday ülke dalgaları)', d: 'AB\'ye bakış, ekonomik beklentiler, gündem algısı ve yaşam memnuniyeti; Türkiye aday ülke olarak birçok dalgada yer alır.', u: 'https://europa.eu/eurobarometer' },
    { k: 'Uluslararası araştırmalar', ad: 'Geçiş Sürecinde Yaşam Araştırması (LiTS)', kurum: 'EBRD ve Dünya Bankası', duzey: 'Türkiye geneli; kent ve kır', d: 'Yaşam memnuniyeti, kurumlara güven, kamu hizmetleri, hanehalkı dayanıklılığı; 2006\'dan bu yana dört dalga.', u: 'https://www.ebrd.com/home/what-we-do/office-of-the-chief-economist/lits/life-in-transition-survey-data.html' },
    { k: 'Uluslararası araştırmalar', ad: 'Küresel Finansal Erişim (Global Findex)', kurum: 'Dünya Bankası', duzey: 'Türkiye geneli, 2011–2025', d: 'Banka hesabı, dijital ödeme, tasarruf, borçlanma ve finansal dayanıklılık üzerine yetişkin anketi.', u: 'https://www.worldbank.org/en/publication/globalfindex' },
    { k: 'Uluslararası araştırmalar', ad: 'Pew Küresel Tutumlar Araştırması', kurum: 'Pew Research Center', duzey: 'Türkiye geneli', d: 'Uluslararası ilişkiler, ekonomi, din ve teknoloji konularında ülkeler arası kamuoyu araştırması; raporlar ve veri setleri.', u: 'https://www.pewresearch.org/global/' },
    { k: 'Uluslararası araştırmalar', ad: 'Dünya Mutluluk Veritabanı', kurum: 'Erasmus Üniversitesi Rotterdam', duzey: 'Türkiye geneli', d: 'Türkiye\'de yapılmış mutluluk ve yaşam memnuniyeti anketlerinin derlemesi; her bulgu yöntem bilgisiyle.', u: 'https://worlddatabaseofhappiness.eur.nl' },
    { k: 'Eğitim', ad: 'PISA', kurum: 'OECD', duzey: 'Türkiye geneli, 2003–2022', d: '15 yaş öğrencilerinin okuma, matematik ve fen becerileri; öğrenci ve okul anketleriyle birlikte.', u: 'https://www.oecd.org/pisa/' },
    { k: 'Eğitim', ad: 'TIMSS ve PIRLS', kurum: 'IEA', duzey: 'Türkiye geneli', d: '4. ve 8. sınıf matematik ve fen başarısı (TIMSS), 4. sınıf okuma becerisi (PIRLS); uluslararası karşılaştırma.', u: 'https://timssandpirls.bc.edu' },
    { k: 'Ekonomi ve tüketim', ad: 'TCMB beklenti ve eğilim anketleri', kurum: 'Türkiye Cumhuriyet Merkez Bankası', duzey: 'Türkiye geneli, aylık', d: 'Hanehalkı Beklenti Anketi, Piyasa Katılımcıları Anketi, Sektörel Enflasyon Beklentileri, Tüketici Eğilim Anketi; seriler EVDS\'de.', u: 'https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler' },
    { k: 'Yaşam ve toplum', ad: 'İBB Açık Veri Portalı', kurum: 'İstanbul Büyükşehir Belediyesi', duzey: 'İstanbul, ilçe ve mahalle', d: 'Ulaşım, çevre, sosyal hizmetler ve kent yaşamına ilişkin 580\'i aşkın veri seti; İBB Açık Veri Lisansı ile açık.', u: 'https://data.ibb.gov.tr' },
    { k: 'Yaşam ve toplum', ad: 'İstanbul Barometresi', kurum: 'İstanbul Planlama Ajansı', duzey: 'İstanbul', d: 'İstanbullu hanelerin gündemi, ekonomik durumu, duygu durumu ve kent yaşamına ilişkin aylık araştırma raporları.', u: 'https://ipa.istanbul' },
    { k: 'Akademik veri arşivleri', ad: 'Veri Kaynağı', kurum: 'verikaynagi.com', duzey: 'Türkiye geneli ve il', d: 'Türkiye\'ye ilişkin ekonomi, eğitim, nüfus, madencilik ve toplum verilerini kategorilere ayırarak grafiklerle sunan derleme platformu; her verinin asıl kaynağı sitede belirtilir.', u: 'https://www.verikaynagi.com/' },
    { k: 'Akademik veri arşivleri', ad: 'ICPSR', kurum: 'Michigan Üniversitesi', duzey: 'Veri seti başına değişir', d: 'Sosyal bilimlerde dünyanın en büyük veri arşivlerinden biri; Türkiye\'yi kapsayan anket veri setleri ve kod kitapları.', u: 'https://www.icpsr.umich.edu' },
    { k: 'Akademik veri arşivleri', ad: 'GESIS Veri Arama', kurum: 'GESIS Leibniz Sosyal Bilimler Enstitüsü', duzey: 'Veri seti başına değişir', d: 'Eurobarometre, EVS ve ISSP mikroverileri; ücretsiz kayıtla bilimsel kullanım.', u: 'https://search.gesis.org' },
    { k: 'Akademik veri arşivleri', ad: 'Dünya Bankası Mikroveri Kütüphanesi', kurum: 'Dünya Bankası', duzey: 'Türkiye geneli', d: 'Global Findex, LiTS ve işletme anketleri dahil Türkiye\'de yapılmış araştırmaların mikroverisi ve belgeleri.', u: 'https://microdata.worldbank.org' },
    { k: 'Akademik veri arşivleri', ad: 'Harvard Dataverse', kurum: 'Harvard Üniversitesi', duzey: 'Veri seti başına değişir', d: 'Türkiye üzerine yapılmış anket ve deney çalışmalarının çoğaltma (replikasyon) veri setleri.', u: 'https://dataverse.harvard.edu' },
    { k: 'Akademik veri arşivleri', ad: 'Aperta', kurum: 'TÜBİTAK ULAKBİM', duzey: 'Veri seti başına değişir', d: 'Türkiye\'nin açık arşivi: proje çıktıları, raporlar ve araştırma veri setleri, DOI ile.', u: 'https://aperta.ulakbim.gov.tr' },
    { k: 'Akademik veri arşivleri', ad: 'Mendeley Data', kurum: 'Elsevier', duzey: 'Veri seti başına değişir', d: 'Makalelere eşlik eden veri setleri; Türkiye\'nin 81 ili için derlenmiş göstergeler de yer alır.', u: 'https://data.mendeley.com' },
    { k: 'Akademik veri arşivleri', ad: 'IHSN Mikroveri Kataloğu', kurum: 'International Household Survey Network', duzey: 'Türkiye geneli', d: 'Türkiye\'de yapılmış hanehalkı ve birey anketlerinin üst verisi, anket formları ve mikroveri erişim bilgisi.', u: 'https://catalog.ihsn.org' },
    { k: 'Akademik veri arşivleri', ad: 'DergiPark', kurum: 'TÜBİTAK ULAKBİM', duzey: 'Makale', d: 'Türkiye\'deki akademik dergilerde yayımlanmış, anket verisine dayanan makaleler.', u: 'https://dergipark.org.tr' },
    { k: 'Siyasi anketler', ad: 'Türkiye\'de kamuoyu yoklamaları', kurum: 'Vikipedi (derleme)', duzey: 'Türkiye geneli', d: 'Türkiye\'de anket yapan şirketler ve yoklamalar hakkında genel bilgi; kaynak bağlantılarıyla.', u: 'https://en.wikipedia.org/wiki/Opinion_polls_in_Turkey' },
    { k: 'Siyasi anketler', ad: '2023 milletvekili seçimi anket derlemesi', kurum: 'Vikipedi (derleme)', duzey: 'Türkiye geneli', d: 'Seçim öncesi bütün şirketlerin yayımlanan anketleri: tarih, şirket, örneklem ve sonuç; her satır kaynağıyla.', u: 'https://en.wikipedia.org/wiki/Opinion_polling_for_the_2023_Turkish_parliamentary_election' }
  ];
  var ARA_PAL = ['#2a78d6', '#d9822b', '#2e9e6b', '#8e5cc4', '#c4463a', '#6b7b8c', '#b3841f', '#1f8a99'];
  var ARA = { veri: null, yuk: null };
  function araYukle() {
    if (ARA.yuk) return ARA.yuk;
    function al(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }); }
    ARA.yuk = Promise.all([al('veri/otomatik/arastirma_tablolar.json'), al('veri/otomatik/ibb_vdym_tablolar.json'), al('veri/otomatik/verikaynagi_grafikler.json')]).then(function (L) {
      ARA.veri = [].concat.apply([], L.map(function (x) { return Array.isArray(x) ? x : []; })); ARA.veri.forEach(function (a) { a.slug = slugify(a.ad); }); return ARA.veri; });
    return ARA.yuk;
  }
  function slugify(t) { return VK.norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function renderArastirma(slug, q) {
    var liste = $('ara-liste'), detay = $('ara-detay');
    liste.innerHTML = '<p class="vk-meta">Araştırmalar yükleniyor…</p>';
    araYukle().then(function (veri) {
      var a = slug ? veri.filter(function (x) { return x.slug === slug; })[0] : null;
      liste.hidden = !!a; detay.hidden = !a; $('ara-sub').hidden = !!a;
      if (a) return araDetay(a, q);
      var kartlar = veri.map(function (x) { return { k: x.kategori, ad: x.ad, kurum: x.kurum, duzey: x.duzey || 'Türkiye geneli', d: x.tablolar.length + ' sonuç tablosu' + ((x.donem || x.tarih) ? '; son dönem ' + (x.donem || (x.tarih || '').slice(0, 4)) : '') + '.', href: '#/arastirmalar/' + x.slug, veri: true, tarih: x.tarih }; })
        .concat(ARA_BAG.map(function (x) { return { k: x.k, ad: x.ad, kurum: x.kurum, duzey: x.duzey, d: x.d, u: x.u }; }));
      liste.innerHTML = '<nav class="vk-ksekme vk-ara-filtre" aria-label="Araştırma kategorileri"><a href="#/arastirmalar" data-k="" aria-current="page">Tümü</a>' +
        ARA_SIRA.filter(function (k) { return kartlar.some(function (x) { return x.k === k; }); }).map(function (k) { return '<a href="#/arastirmalar" data-k="' + esc(k) + '">' + esc(k) + '</a>'; }).join('') + '</nav>' +
        ARA_SIRA.map(function (k) {
          var L = kartlar.filter(function (x) { return x.k === k; }); if (!L.length) return '';
          return '<section class="vk-ara-grup" data-k="' + esc(k) + '"><h3 class="vk-h3">' + esc(k) + '</h3>' + (ARA_NOT[k] ? '<p class="vk-ara-not">' + esc(ARA_NOT[k]) + '</p>' : '') +
            '<div class="vk-ara-grid">' + L.map(function (x) {
              var ic = '<span class="vk-ara-rozet' + (x.veri ? ' is-veri' : '') + '">' + (x.veri ? 'Grafik ve tablo' : 'Kaynağa bağlantı') + '</span><b>' + esc(x.ad) + '</b><span>' + esc(x.d) + '</span><small>' + esc(x.kurum) + ' · ' + esc(x.duzey) + '</small>';
              return x.veri ? '<a class="vk-ara-kart" href="' + x.href + '" data-track="Araştırma: ' + esc(x.ad) + '">' + ic + '</a>'
                : '<a class="vk-ara-kart" href="' + x.u + '" target="_blank" rel="noopener" data-track="Araştırma bağlantısı: ' + esc(x.ad) + '">' + ic + '</a>';
            }).join('') + '</div></section>';
        }).join('') + (veri.length ? '' : '<p class="vk-meta">Türkiye geneli anket tabloları şu anda yüklenemedi; bağlantılar aşağıda.</p>');
      liste.querySelectorAll('.vk-ara-filtre a').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.preventDefault(); var k = b.dataset.k;
          liste.querySelectorAll('.vk-ara-filtre a').forEach(function (x) { if (x === b) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
          liste.querySelectorAll('.vk-ara-grup').forEach(function (s) { s.hidden = !!k && s.dataset.k !== k; });
        });
      });
    });
  }
  function araDetay(a, q) {
    var el = $('ara-detay'), ti = Math.max(0, Math.min(a.tablolar.length - 1, +(q.t || 0) || 0));
    var tarihS = a.tarih ? new Date(a.tarih).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    el.innerHTML = '<p class="vk-meta"><a href="#/arastirmalar">Araştırmalar</a> / ' + esc(a.kategori) + '</p>' +
      '<h2 class="vk-h2">' + esc(a.ad) + '</h2>' +
      '<p class="vk-sub">Kaynak: ' + esc(a.kurum) + ', ' + esc(a.baslik) + (tarihS ? ' (yayım: ' + esc(tarihS) + ')' : '') + '. <a href="' + esc(a.bulten) + '" target="_blank" rel="noopener">' + esc(a.bag_ad || 'Haber bülteni') + '</a>.' + (a.lisans ? ' Lisans: ' + esc(a.lisans) + '.' : '') + (a.not ? ' ' + esc(a.not) : '') + '</p>' +
      (a.tablolar.length ? '<div class="vk-controls panel"><label class="vk-ara-sec"><span>Tablo</span><select id="ara-tablo">' + a.tablolar.map(function (t, i) { return '<option value="' + i + '"' + (i === ti ? ' selected' : '') + '>' + esc(t.baslik) + '</option>'; }).join('') + '</select></label>' +
        '<label class="vk-ara-sec" id="ara-grup-l"><span>Kırılım</span><select id="ara-grup"></select></label><label class="vk-ara-sec" id="ara-sutun-l"><span>Sütun</span><select id="ara-sutun"></select></label></div>' +
        '<article class="panel vk-card"><h3 class="vk-h3" id="ara-g-bas"></h3><div class="vk-line" id="ara-line"></div><div class="vk-keys" id="ara-keys"></div><p class="vk-meta" id="ara-g-kay"></p></article>' +
        '<article class="panel vk-card"><h3 class="vk-h3">Tablo</h3><div class="vk-ara-tablo" id="ara-tbl"></div></article>'
        : '<p class="vk-none">Bu araştırmanın bülteninde okunabilen bir sonuç tablosu yok.</p>');
    if (!a.tablolar.length) return;
    function ciz() {
      var t = a.tablolar[+$('ara-tablo').value], gs = Array.from(new Set(t.satirlar.map(function (r) { return r.grup; })));
      var gsel = $('ara-grup'), ssel = $('ara-sutun');
      if (gsel.dataset.t !== $('ara-tablo').value) {
        gsel.dataset.t = $('ara-tablo').value;
        gsel.innerHTML = gs.map(function (g) { return '<option value="' + esc(g) + '">' + esc(g || 'Tümü') + '</option>'; }).join('');
        var coklu = gs.filter(function (g) { return t.satirlar.filter(function (r) { return r.grup === g; }).length >= 2; })[0]; if (coklu != null) gsel.value = coklu;
        ssel.innerHTML = t.gruplar.map(function (g) { return '<option value="' + esc(g) + '">' + esc(g || 'Değer') + '</option>'; }).join('');
        // varsayılan sütun: satırlar arasında değeri değişen ilk sütun ("Toplam = 100" gibi sabit sütunlar atlanır)
        var Y0 = t.yillar[t.yillar.length - 1], fark = t.gruplar.filter(function (g) { var vs = t.satirlar.map(function (r) { return r.v[g + '|' + Y0]; }).filter(function (v) { return v != null; }); return vs.length > 1 && Math.max.apply(null, vs) !== Math.min.apply(null, vs); })[0];
        if (fark != null) ssel.value = fark;
      }
      $('ara-grup-l').hidden = gs.length < 2; $('ara-sutun-l').hidden = t.gruplar.length < 2;
      var G = gsel.value, S = ssel.value, tumu = t.satirlar.filter(function (r) { return r.grup === G; });
      var g = { ad: t.baslik, birim: '', ondalik: 1 };
      $('ara-g-bas').textContent = t.baslik + (G ? ': ' + G : '') + (S ? ' (' + S + ')' : '') + (t.yillar.length === 1 && t.yillar[0] ? ', ' + t.yillar[0] : '');
      if (t.yillar.length >= 2) {
        var rows = tumu.slice(0, 8), ys = t.yillar.filter(function (y) { return rows.some(function (r) { return r.v[S + '|' + y] != null; }); });
        lineChart($('ara-line'), $('ara-keys'), ys, rows.map(function (r, i) { return { ad: r.ad, renk: ARA_PAL[i % ARA_PAL.length], vals: ys.map(function (y) { var v = r.v[S + '|' + y]; return v == null ? null : v; }) }; }), g);
      } else {
        // tek yıllık kesit: seçili sütunda satırların yatay çubukları
        var Y = t.yillar[0], dz = tumu.map(function (r) { return [r.ad, r.v[S + '|' + Y]]; }).filter(function (x) { return x[1] != null; });
        var mx = Math.max.apply(null, dz.map(function (x) { return Math.abs(x[1]); }).concat([0])) || 1;
        $('ara-line').innerHTML = dz.length ? '<ul class="vk-ara-bar">' + dz.map(function (x) {
          return '<li><span class="vk-ara-bar__ad">' + esc(x[0]) + '</span><span class="vk-ara-bar__iz"><i style="width:' + (Math.abs(x[1]) / mx * 100).toFixed(1) + '%"></i></span><b>' + nf(x[1], 1) + '</b></li>';
        }).join('') + '</ul>' : '<p class="vk-none">Bu seçim için değer yok.</p>';
        $('ara-keys').innerHTML = '';
      }
      $('ara-g-kay').innerHTML = t.kaynak_ad
        ? 'Asıl kaynak: ' + (t.kaynak_url ? '<a href="' + esc(t.kaynak_url) + '" target="_blank" rel="noopener">' + esc(t.kaynak_ad) + '</a>' : esc(t.kaynak_ad)) + '. Derleyen: ' + esc(a.kurum) + ', <a href="' + esc(t.url) + '" target="_blank" rel="noopener">grafiğin sayfası</a> (' + esc(a.lisans || '') + ').'
        : 'Kaynak: ' + esc(a.kurum) + ', ' + esc(a.ad) + '. <a href="' + esc(t.url) + '" target="_blank" rel="noopener">' + (a.kurum === 'TÜİK' ? 'Tabloyu TÜİK\'ten indir' : 'Kaynak dosyayı indir') + '</a>';
      var son = t.yillar.slice(-6), kols = [];
      t.gruplar.forEach(function (gr) { son.forEach(function (y) { kols.push([gr, y]); }); });
      $('ara-tbl').innerHTML = '<table class="vk-table"><thead><tr><th scope="col">Satır</th>' + kols.map(function (c) { return '<th scope="col">' + (t.gruplar.length > 1 ? esc(c[0]) + ' ' : '') + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
        t.satirlar.map(function (r) { return '<tr><th scope="row">' + (r.grup && r.grup !== r.ad ? '<small>' + esc(r.grup) + '</small> ' : '') + esc(r.ad) + '</th>' + kols.map(function (c) { var v = r.v[c[0] + '|' + c[1]]; return '<td>' + (v == null ? '–' : nf(v, 1)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' +
        '<p class="vk-meta">Değerler tablodaki birimdedir (çoğunlukla yüzde). Son ' + son.length + ' yıl gösterilir; tamamı için tabloyu indirin.</p>';
    }
    ['ara-tablo', 'ara-grup', 'ara-sutun'].forEach(function (id) { $(id).addEventListener('change', ciz); });
    ciz();
  }

  /* Resmî sorgu ekranları: tek merkez (Kaynaklar → Resmî sorgu ekranları). Arsa, imar, deprem ve sigorta için
     ilgili kurumun sorgu ekranına bağlantı. Veri alınmaz; kullanıcı kendi bilgileriyle kurumun sitesinde sorgular. */
  var SORGU_GRUP = [
    { t: 'Arsa ve imar', d: 'Bir arsanın yeri, niteliği ve imar durumu.', L: [
      { imar: true, t: 'İmar durumu ve imar planı', d: 'Belediyenin e-Devlet\'teki imar hizmetleri: imar durumu, askıdaki planlar, e-İmar. Hizmet sunmayan belediyelerde imar müdürlüğüne başvurulur.', k: 'e-Devlet (belediye hizmetleri)', e: false,
        i: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>' },
      { t: 'Arsa ve parsel bilgisi', d: 'Ada ve parselin yeri, yüzölçümü ve niteliği. İmar bilgisi belediyeden öğrenilir.', k: 'Tapu ve Kadastro Genel Müdürlüğü', u: 'https://parselsorgu.tkgm.gov.tr/', e: true,
        i: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>' }
    ] },
    { t: 'Deprem ve afet', d: 'Yerin deprem tehlikesi, fay hatları, afet sonrası bina hasarı ve orman yangınları.', L: [
      { t: 'Deprem tehlikesi', d: 'Adres ya da koordinata göre beklenen yer ivmesi (PGA). Bina tasarımında ve arsa seçiminde kullanılan resmî değerdir.', k: 'AFAD, Türkiye Deprem Tehlike Haritası', u: 'https://tdth.afad.gov.tr/', e: true,
        i: '<path d="M2 12h3l2-6 4 12 3-9 2 3h6"/>' },
      { t: 'Diri fay haritası', d: 'Aktif fay hatlarının yeri ve yer bilimleri haritaları.', k: 'Maden Tetkik ve Arama Genel Müdürlüğü', u: 'http://yerbilimleri.mta.gov.tr/anasayfa.aspx', e: false,
        i: '<path d="M4 20 9 9l3 5 3-8 5 14"/>' },
      { t: 'Bina hasar tespiti', d: 'Afet sonrası hasar tespiti yapılan binaların sonucu ve itiraz işlemleri. Adres ya da kimlik bilgisiyle sorgulanır.', k: 'Çevre, Şehircilik ve İklim Değişikliği Bakanlığı', u: 'https://www.turkiye.gov.tr/cevre-ve-sehircilik-hasar-tespit-sorgulama', e: true,
        i: '<path d="M4 21V10l8-6 8 6v11z"/><path d="m10 12 2 3-2 2 2 4"/>' },
      { t: 'Orman yangını istatistikleri', d: 'Yıllara ve orman bölge müdürlüklerine göre yangın sayısı, yanan alan ve yangın nedenleri; Ormancılık İstatistikleri yayınında.', k: 'Orman Genel Müdürlüğü', u: 'https://www.ogm.gov.tr/tr/e-kutuphane/resmi-istatistikler', e: false,
        i: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5"/>' }
    ] },
    { t: 'Sigorta', d: 'Konut deprem sigortası; araç, kaza ve eksper kayıtları.', L: [
      { t: 'Zorunlu deprem sigortası (DASK)', d: 'Konutun DASK poliçesi, adres kodu (UAVT) ve prim hesaplama. Poliçe kimlik, poliçe numarası ya da adres koduyla sorgulanır.', k: 'Doğal Afet Sigortaları Kurumu', u: 'https://www.dask.gov.tr/tr/', e: false,
        i: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>' },
      { t: 'Sigorta poliçe, hasar ve eksper kayıtları', d: 'Trafik ve kasko poliçe ve hasar bilgileri, kaza tespit tutanağı, eksper raporları ve eksper atama; konut, ferdi kaza ve diğer poliçeler.', k: 'Sigorta Bilgi ve Gözetim Merkezi', u: 'https://www.turkiye.gov.tr/sigorta-bilgi-ve-gozetim-merkezi', e: true,
        i: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>' }
    ] },
    { t: 'Seçim ve adalet', d: 'Seçim sonuçlarının sandık ve tutanak ayrıntısı ile resmî adalet istatistikleri, kurumların kendi ekranlarında.', L: [
      { t: 'Sandık sonuçları ve tutanaklar', d: 'Sandık bazında seçim sonuçları, ıslak imzalı sandık sonuç tutanakları ve il, ilçe birleştirme tutanakları.', k: 'Yüksek Seçim Kurulu', u: 'https://sonuc.ysk.gov.tr', e: false,
        i: '<path d="M4 12h16v8H4z"/><path d="M8 12V5h8v7"/><path d="M10 8.5l1.5 1.5L14 7.5"/>' },
      { t: 'YSK Açık Veri Portalı', d: 'Seçmen, aday, siyasi parti ve seçim sonucu verileri; il, ilçe ve muhtarlık kırılımında sorgu ve indirme.', k: 'Yüksek Seçim Kurulu', u: 'https://acikveri.ysk.gov.tr', e: false,
        i: '<path d="M3 20h18"/><path d="M6 16v-5M11 16V7M16 16v-8M21 16V4"/>' },
      { t: 'Adalet istatistikleri', d: 'Yargı birimlerine gelen dosya, suç ve kişi sayıları; adli ve idari yargı faaliyetleri (yıllık yayın).', k: 'Adalet Bakanlığı, Adli Sicil ve İstatistik Genel Müdürlüğü', u: 'https://adlisicil.adalet.gov.tr', e: false,
        i: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>' }
    ] },
    { t: 'Yatırım ve emeklilik', d: 'İl bazında borsa yatırımcısı ve bireysel emeklilik istatistikleri, kurumların kendi veri ekranlarında.', L: [
      { t: 'İllere göre borsa yatırımcıları', d: 'Her ilde pay senedi yatırımcı sayısı ve portföy değeri; yaş grubu ve uyruk kırılımları da aynı platformda.', k: 'Merkezi Kayıt Kuruluşu, Veri Analiz Platformu', u: 'https://www.vap.org.tr/illere-gore-yatirimci-sayilari', e: false,
        i: '<path d="M3 20h18"/><path d="M6 16v-5M11 16V7M16 16v-8M21 16V4"/>' },
      { t: 'Bireysel emeklilik istatistikleri', d: 'Bireysel emeklilik ve otomatik katılım göstergeleri; katılımcıların illere göre dağılımı.', k: 'Emeklilik Gözetim Merkezi', u: 'https://egm.org.tr/bilgi-merkezi/istatistikler/', e: false,
        i: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' }
    ] }
  ];
  function sorguIkon(x) { return '<span class="vk-sorgu__ik"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + x.i + '</svg></span>'; }
  function sorguAlt(x) { return '<small>' + esc(x.k) + (x.e ? ' · e-Devlet girişi gerekir' : '') + '</small>'; }
  function renderSorgular(q) {
    var kok = $('kaynak-sorgu'); if (!kok) return;
    var ilS = q && q.il ? VK.iller.filter(function (z) { return z.slug === q.il; })[0] : null, ilce = (q && q.ilce) || '';
    kok.innerHTML = '<h2 class="vk-h2" id="sorgular">Resmî sorgu ekranları</h2><p class="vk-sub">Arsa, imar, deprem, sigorta, seçim, adalet, yatırım ve emeklilikle ilgili resmî sorgu ve veri ekranları. Sorgular ilgili kurumun sitesinde, kendi bilgilerinizle yapılır; Veri Köprüsü bu ekranlardan veri almaz ve sizin girdiğiniz bilgileri görmez.</p>' +
      SORGU_GRUP.map(function (gr) {
        return '<section class="vk-sorgu-grup"><h3 class="vk-h3">' + esc(gr.t) + '</h3><p class="vk-meta">' + esc(gr.d) + '</p><div class="vk-sorgu__grid">' + gr.L.map(function (x) {
          if (x.imar) return '<div class="vk-sorgu__k vk-sorgu__k--form">' + sorguIkon(x) + '<span class="vk-sorgu__m"><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span>' +
            '<form class="vk-sorgu__form" id="imar-form" action="https://www.turkiye.gov.tr/arama" method="get" target="_blank" rel="noopener">' +
            '<label><span>İl</span><select id="imar-il" required><option value="">İl seçin</option>' + VK.iller.map(function (z) { return '<option value="' + esc(z.ad) + '"' + (z === ilS ? ' selected' : '') + '>' + esc(z.ad) + '</option>'; }).join('') + '</select></label>' +
            '<label><span>İlçe (isteğe bağlı)</span><input id="imar-ilce" type="text" autocomplete="off" value="' + esc(ilce) + '" placeholder="Örn. Bolvadin"></label>' +
            '<input type="hidden" name="aranan" id="imar-aranan"><button class="btn btn--sm" type="submit" data-track="Resmî sorgu: İmar araması">e-Devlet\'te ara</button></form>' +
            sorguAlt(x) + '</span></div>';
          return '<a class="vk-sorgu__k" href="' + x.u + '" target="_blank" rel="noopener" data-track="Resmî sorgu: ' + esc(x.t) + '">' + sorguIkon(x) + '<span class="vk-sorgu__m"><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span>' + sorguAlt(x) + '</span></a>';
        }).join('') + '</div></section>';
      }).join('');
    $('imar-form').addEventListener('submit', function () {
      var c = $('imar-ilce').value.trim(); if (/^merkez$/i.test(c)) c = '';
      $('imar-aranan').value = (c || $('imar-il').value) + ' imar';
    });
  }
  // İl ve ilçe sayfalarında: merkeze giden tek satırlık bağlantı (il ve ilçe önceden seçili gelir)
  function sorguBag(kok, yerAd, ilSlug, ilceAd) {
    if (!kok) return;
    var h = '#/kaynaklar/sorgular?il=' + encodeURIComponent(ilSlug) + (ilceAd ? '&ilce=' + encodeURIComponent(ilceAd) : '');
    kok.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>' + esc(yerAd) + ' için arsa, imar, deprem ve sigorta sorgulamaları:</span> <a href="' + h + '" data-track="Resmî sorgu ekranlarına git">Resmî sorgu ekranları</a>';
    kok.hidden = false;
  }
  function yilBeri(y) { return VK.de(y) + 'n beri'; }   // 2010'dan beri, 2000'den beri

  var ST = { ds: null, map: null, temalar: [], tema: null, g: null, yi: null, il: 2, cmp: '', mode: '2d', dir: 'top', sort: { k: 'sira', asc: true } };

  /* ------------------------------------------------------------------
     Tema renkleri ve simgeler
     ------------------------------------------------------------------ */
  // Tema renkleri: her tema kendi rengiyle tanınır (sekme, başlık bandı, kartlar, harita). Sıra önemli: ilk eşleşen kazanır.
  var COLORS = [
    ['secim', '#5C6B73'], ['afet', '#A8432A'], ['guvenlik', '#0E7C86'], ['egitim', '#1F6FD1'], ['saglik', '#C2334D'], ['nufus', '#6A4FD3'], ['ekonomi', '#D9682F'],
    ['kultur', '#9C4FB8'], ['cevre', '#2E8B57'], ['istihdam', '#A87B00'], ['sosyal', '#C2457A'], ['ulasim', '#4A5D78'],
    ['tarim', '#6B8E23'], ['turizm', '#0A9CC2'], ['finans', '#24508C'], ['konut', '#8A5A3C'], ['sanayi', '#7A5C3E'],
    ['adalet', '#5B5F75'], ['enerji', '#E07B00'], ['sivil', '#8E3B5E'], ['bilim', '#0B6E4F'], ['kalkinma', '#E0533D'], ['kamu', '#356D8C']
  ];
  // Panelde açıklama girilmemiş, sonradan eklenen temalar için
  var TEMA_ACIK = {
    nufus: 'Nüfus büyüklüğü ve yapısı, doğum, ölüm, göç, hane ve yaş dağılımı.',
    egitim: 'Okullaşma oranları, öğrenci ve öğretmen sayıları, derslik ve eğitim düzeyi.',
    saglik: 'Hastane, yatak ve sağlık personeli sayıları; doğum, ölüm ve sağlık hizmetlerinin kullanımı.',
    ekonomi: 'Gelir, üretim, dış ticaret, girişimler ve kredi-mevduat gibi temel ekonomik göstergeler.',
    istihdam: 'Sigortalı çalışanlar, iş yerleri, işsizlik ve işgücü piyasasına ilişkin göstergeler.',
    sosyal: 'Emekli ve hak sahipleri, sosyal yardımlar ve sosyal güvenlik kapsamı.',
    cevre: 'Su, atık, hava ve arazi kullanımına ilişkin çevre göstergeleri.',
    ulasim: 'Taşıt sayıları, karayolu, havalimanları ve ulaşım altyapısı.',
    afet: 'Depremler, zorunlu deprem sigortası (DASK), trafik kazaları ve orman yangınları; il ve ilçelerin risk görünümü.',
    kultur: 'Sinema, tiyatro, müze, kütüphane ve kültürel etkinliklere katılım.',
    konut: 'Konut satışları, yapı izinleri ve konut stokuna ilişkin göstergeler.',
    tarim: 'Tarım alanı, bitkisel üretim, hayvancılık ve tarımsal makine istatistikleri.',
    turizm: 'Konaklama tesisleri, tesislere geliş ve geceleme sayıları.',
    bilim: 'Patent, faydalı model ve tasarım başvuruları; araştırma ve teknoloji göstergeleri.',
    enerji: 'Elektrik tüketimi ve üretimi, enerji lisansları ve kurulu güç.',
    finans: 'Banka kredileri, mevduat ve finansal hizmetlere erişim.',
    guvenlik: 'Asayiş, suç ve trafik güvenliğine ilişkin göstergeler.',
    secim: 'Kayıtlı seçmen, sandığa katılım ve geçersiz oy; milletvekili, cumhurbaşkanı, yerel seçim ve halkoylamalarında parti ve adayların il il oy oranları (YSK).',
    adalet: 'Ceza infaz kurumlarına giren hükümlüler; suçun işlendiği ile ve suç türüne göre.',
    sivil: 'Dernek, vakıf ve sivil toplum kuruluşları.',
    kamu: 'Vergi tahsilatı, merkezi yönetim ve yerel yönetim bütçeleri; il başına ve kişi başına kamu geliri ve harcaması.',
    kalkinma: 'Bileşik gelişmişlik ölçüleri: SEGE gelişmişlik endeksi ve alt boyutları, beşeri kalkınma endeksi.'
  };
  var FALLBACK = ['#2a78d6', '#14967a', '#6250d6', '#d9682f', '#c2457a', '#2f8f2f', '#c98500', '#d94848'];
  var ICONS = {
    nufus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M15.5 14.3c.6-.2 1.3-.3 2-.3 2.5 0 4.5 2 4.5 4.5"/></svg>',
    egitim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/><path d="M22 9v6"/></svg>',
    saglik: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/><path d="M9.5 12h5M12 9.5v5"/></svg>',
    ekonomi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M6 16v-4M11 16V8M16 16v-6"/><path d="M4 9l5-4 4 3 7-5"/></svg>',
    kultur: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h10v6a5 5 0 0 1-10 0z"/><path d="M7 8h.01M11 8h.01M7.5 11.5c.8.7 2.2.7 3 0"/><path d="M14 9h6v5a5 5 0 0 1-7.6 4.3"/><path d="M16 12h.01M19 12h.01"/></svg>',
    cevre: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15"/><path d="M5 19l7-7"/></svg>',
    istihdam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/></svg>',
    sosyal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21l-8-8a4.2 4.2 0 0 1 6-6l2 2 2-2a4.2 4.2 0 0 1 6 6z"/></svg>',
    ulasim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14l-1.5-6.5A2 2 0 0 0 15.6 9H8.4a2 2 0 0 0-1.9 1.5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>',
    turizm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/></svg>',
    tarim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9"/><path d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zM12 13c3 0 5-2 5-5-3 0-5 2-5 5zM12 9c-2.2 0-3.5-1.6-3.5-4 2.2 0 3.5 1.6 3.5 4zM12 9c2.2 0 3.5-1.6 3.5-4-2.2 0-3.5 1.6-3.5 4z"/></svg>',
    finans: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/></svg>',
    konut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
    guvenlik: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
    bilim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/></svg>',
    sivil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.2"/><circle cx="5" cy="16" r="2.2"/><circle cx="19" cy="16" r="2.2"/><path d="M12 7.2v4.3M10.2 12.8l-3.4 1.9M13.8 12.8l3.4 1.9"/><circle cx="12" cy="12.5" r="1.3"/></svg>',
    kalkinma: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M5 20v-5h4v5M10 20v-9h4v9M15 20V6h4v14"/></svg>',
    kamu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    afet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    secim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16v8H4z"/><path d="M8 12V5h8v7"/><path d="M10 8.5l1.5 1.5L14 7.5"/></svg>',
    adalet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 21h10M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/></svg>',
    enerji: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    genel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>'
  };
  function temaKey(ad) {
    var n = VK.norm(ad);
    for (var i = 0; i < COLORS.length; i++) if (n.indexOf(COLORS[i][0]) >= 0) return COLORS[i][0];
    if (/is gucu|issizlik/.test(n)) return 'istihdam';
    if (/gelir|ticaret|ihracat|sanayi/.test(n)) return 'ekonomi';
    return null;
  }

  /* OKLab ile tek renk tonundan açık→koyu ardışık skala */
  function hex2rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function delin(c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function toOklab(hex) {
    var c = hex2rgb(hex).map(lin);
    var l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]), m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]), s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function fromOklab(L, a, b) {
    var l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    var rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    return '#' + rgb.map(function (c) { return ('0' + Math.round(Math.max(0, Math.min(1, delin(c))) * 255).toString(16)).slice(-2); }).join('');
  }
  function isDark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
  function ramp(hex) {
    var o = toOklab(hex), C0 = Math.hypot(o[1], o[2]), h = Math.atan2(o[2], o[1]);
    var Ls = isDark() ? [0.30, 0.42, 0.55, 0.68, 0.82] : [0.93, 0.81, 0.67, 0.53, 0.39];
    var Cs = [0.30, 0.65, 0.95, 1, 0.85];
    return Ls.map(function (L, i) { var c = C0 * Cs[i]; return fromOklab(L, c * Math.cos(h), c * Math.sin(h)); });
  }

  /* ------------------------------------------------------------------
     Yükleme
     ------------------------------------------------------------------ */
  var Q = new URLSearchParams(location.search), DEMO = Q.get('ornek') === '1', PREVIEW = Q.get('onizleme') === '1';
  function fromSupabase(id) {
    if (!C.url || !C.key) return Promise.reject();
    var h = { apikey: C.key }; if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    var base = C.url.replace(/\/+$/, '') + '/rest/v1/vk_dataset?select=';
    // Anahtar adres satırında gönderilirse istek "basit istek" olur ve tarayıcı her parça için ayrıca CORS ön kontrolü (OPTIONS) yapmaz.
    // Ağ geçidi kabul etmezse başlıklı yönteme dönülür ve bu oturumda öyle devam edilir.
    var qs = !/^eyJ/.test(C.key);
    var al = function (q) {
      return (qs ? fetch(base + q + '&apikey=' + encodeURIComponent(C.key)) : fetch(base + q, { headers: h })).then(function (r) {
        if (!r.ok) { if (qs) { qs = false; return al(q); } throw new Error(r.status); }
        return r.text();
      }, function (e) { if (qs) { qs = false; return al(q); } throw e; });
    };
    id = id || 1;
    // yayın tarihi veri setinde yoksa satırın güncellenme zamanı kullanılır (ana sayfadaki "Son güncelleme")
    var tarihli = function (d, at) { if (d && !d.guncelleme && at) d.guncelleme = at; return d; };
    var tam = function () {
      // İlk ziyaret hızlandırması: parça satırları her zaman 2–49 ya da 50–97 aralığındadır (VK.parcala). Ana satırı beklemeden
      // iki aralık da ana satırla aynı anda istenir; ana satır gelince yalnızca listelenen parçalar alınır, eksik kalan olursa tek tek okunur.
      var tahmin = function (q) { return qs ? fetch(base + q + '&apikey=' + encodeURIComponent(C.key)).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }) : Promise.resolve([]); };   // başarısız olursa yöntem değiştirmez
      var on = id === 1 ? [tahmin('id,data&id=gte.2&id=lte.49'), tahmin('id,data&id=gte.50&id=lte.97')] : null;
      return al('data,updated_at&id=eq.' + id).then(function (anaT) {
        var rows = JSON.parse(anaT), d = rows[0] && rows[0].data, at = rows[0] && rows[0].updated_at;
        tarihli(d, at);
        if (!d || !d.parcalar || !d.parcalar.length) { onbellekYaz(id, at, anaT, []); return d; }
        var tekTek = function (pids) { return Promise.all(pids.map(function (pid) { return al('id,data&id=eq.' + pid); })); };
        var hazir = on ? Promise.all(on).then(function (ab) {
          var by = {}; ab[0].concat(ab[1]).forEach(function (r) { by[r.id] = r; });
          var eksik = d.parcalar.filter(function (pid) { return !by[pid]; });
          return (eksik.length ? tekTek(eksik) : Promise.resolve([])).then(function (ek) {
            ek.forEach(function (t) { JSON.parse(t).forEach(function (r) { by[r.id] = r; }); });
            return d.parcalar.map(function (pid) { return JSON.stringify(by[pid] ? [by[pid]] : []); });
          });
        }) : tekTek(d.parcalar);
        return hazir.then(function (ts) { onbellekYaz(id, at, anaT, ts); return VK.birlestir(d, [].concat.apply([], ts.map(function (t) { return JSON.parse(t); }))); });
      });
    };
    // Tarayıcı önbelleği: yalnızca güncelleme zamanını sor; değişmemişse veriyi yeniden indirme
    return onbellekOku(id).then(function (c) {
      if (!c) return tam();
      return al('updated_at&id=eq.' + id).then(function (t) {
        var rows = JSON.parse(t);
        return rows[0] && rows[0].updated_at === c.at ? tarihli(c.d(), c.at) : tam();
      }, function () { return tarihli(c.d(), c.at); });
    });
  }
  /* Veri önbelleği (Cache Storage). Sunucudan gelen metinler olduğu gibi saklanır (yeniden JSON'a çevirme maliyeti yok).
     Desteklenmiyorsa ya da hata olursa sessizce ağdan okunur. */
  var ONB = 'vk-veri-v2';
  try { if (window.caches) caches.delete('vk-veri-v1'); } catch (e) { /* */ }
  function onbellekAnahtar(id) { return location.pathname.replace(/[^/]*$/, '') + '__veri/' + id; }
  function onbellekOku(id) {
    if (!window.caches || DEMO || PREVIEW) return Promise.resolve(null);
    return caches.open(ONB).then(function (c) { return c.match(onbellekAnahtar(id)); }).then(function (r) { return r ? r.json() : null; })
      .then(function (o) {
        if (!o || !o.at || !o.ana) return null;
        return { at: o.at, d: function () { var d = o.ana[0] && o.ana[0].data; return d && d.parcalar && d.parcalar.length ? VK.birlestir(d, [].concat.apply([], o.parcalar)) : d; } };
      }).catch(function () { return null; });
  }
  function onbellekYaz(id, at, anaT, ts) {
    if (!window.caches || !at || !anaT || DEMO || PREVIEW) return;
    try {
      var govde = '{"at":' + JSON.stringify(at) + ',"ana":' + anaT + ',"parcalar":[' + ts.join(',') + ']}';
      caches.open(ONB).then(function (c) { return c.put(onbellekAnahtar(id), new Response(govde, { headers: { 'Content-Type': 'application/json' } })); }).catch(function () { /* kota ya da gizli mod */ });
    } catch (e) { /* */ }
  }
  /* İlçe ayrıntısı olan iller: arama, bölge süzgeci, ilk 3 satır + "daha fazla" */
  var DF = { q: '', b: '', acik: false };
  function detayFiltreKur(dk) {
    var bolgeler = [];
    dk.forEach(function (k) { var b = VK.byKod[+k].bolge; if (b && bolgeler.indexOf(b) < 0) bolgeler.push(b); });
    bolgeler.sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    $('detay-bolge').innerHTML = ['', ].concat(bolgeler).map(function (b) { return '<button type="button" data-b="' + esc(b) + '" aria-pressed="' + (DF.b === b) + '">' + (b ? esc(b) : 'Tümü') + '</button>'; }).join('');
    if (!DF.kuruldu) {
      DF.kuruldu = 1;
      $('detay-q').addEventListener('input', function () { DF.q = VK.norm(this.value); DF.acik = false; detayFiltre(); });
      $('detay-bolge').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return; DF.b = b.dataset.b; DF.acik = false;
        this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); detayFiltre();
      });
      $('detay-more').addEventListener('click', function () { DF.acik = !DF.acik; detayFiltre(); if (!DF.acik) $('detay-wrap').scrollIntoView({ block: 'start' }); });
      addEventListener('resize', function () { if (!$('detay-wrap').hidden) detayFiltre(); });
    }
    detayFiltre();
  }
  function detayFiltre() {
    var el = $('detay-cards'), kart = [].slice.call(el.children), uyan = kart.filter(function (a) {
      return (!DF.b || a.dataset.bolge === DF.b) && (!DF.q || a.dataset.ad.indexOf(DF.q) >= 0);
    });
    var kol = Math.max(1, (getComputedStyle(el).gridTemplateColumns || '').split(' ').filter(Boolean).length), sinir = kol * 3;
    kart.forEach(function (a) { a.hidden = true; });
    uyan.forEach(function (a, i) { a.hidden = !DF.acik && i >= sinir; });
    $('detay-bos').hidden = uyan.length > 0;
    var btn = $('detay-more'), kalan = uyan.length - sinir;
    btn.hidden = kalan <= 0;
    btn.textContent = DF.acik ? 'Daha az göster' : 'Daha fazla göster (' + kalan + ' il daha)';
    btn.setAttribute('aria-expanded', String(DF.acik));
  }

  function fileJson(p) { return fetch(p).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function loadData() {
    if (DEMO) return fileJson('ornek-veri.json');
    if (PREVIEW) { try { var pv = JSON.parse(localStorage.getItem('vk_preview') || 'null'); if (pv) return Promise.resolve(pv); } catch (e) {} }
    return fromSupabase().catch(function () { return null; }).then(function (d) {
      return d && d.gostergeler && d.gostergeler.length ? d : fileJson('veri.json');
    });
  }

  // ilk açılış: veri gelene kadar boş sayfa bölümleri yerine yükleniyor göstergesi (body.vk-yukl, bkz. vk.css)
  function yuklendi() { document.body.classList.remove('vk-yukl'); }
  Promise.all([fileJson('assets/tr-iller.json'), loadData(), fileJson('assets/ilceler.json')]).then(function (r) {
    if (!r[0]) { yuklendi(); return; }
    ST.map = r[0]; VK.init(r[0]); VK.initIlce(r[2]);
    var raw = r[1] || {};
    ST.raw = { detay_veri: raw.detay_veri };
    ST.ds = VK.prepare(raw, { kopyaGizle: true, yerinde: true }); // ham veri başka yerde kullanılmıyor: kopyalamadan hazırla
    ST.ds.ilce_gostergeler = ST.ds.ilce_gostergeler || []; ST.ds.koy_alanlar = ST.ds.koy_alanlar || []; ST.ds.detay = ST.ds.detay || {};
    delete ST.ds.detay_veri;
    ST.has = ST.ds.gostergeler.length > 0;
    if (DEMO) { $('demo-note').hidden = false; $('demo-note').firstElementChild.innerHTML = '<strong>Örnek veri.</strong> Bu görünüm tasarımı önizlemek için üretilmiş sentetik verilerle çalışıyor; sayılar gerçek istatistik değildir.'; }
    if (PREVIEW && raw.gostergeler) { $('demo-note').hidden = false; $('demo-note').firstElementChild.innerHTML = '<strong>Önizleme.</strong> Bu görünüm yönetim panelinde yüklediğiniz, henüz yayınlanmamış veriyi gösteriyor. Ziyaretçiler hâlâ yayındaki veriyi görüyor.'; }
    buildThemes();
    oranKur();
    setup();
    route();
    yuklendi();
  }).catch(yuklendi);
  setTimeout(yuklendi, 20000);   // ağ takılırsa sayfa yine görünsün

  /* Nüfusa oranlama seçimi (üst çubuk). Seçim tarayıcıda hatırlanır; ?oran=1000 ile bağlantıdan da açılabilir. */
  function oranKur() {
    VK.oranHazirla(ST.ds, ilNufusKod(), VK.nufusKod(ST.ds, 'ilce'));
    var q = parseHash().q, k = 0;
    if (q.oran != null) k = +q.oran; else { try { k = +(localStorage.getItem('vk-oran') || 0); } catch (e) { k = 0; } }
    var sel = $('oran');
    if (sel) {
      sel.innerHTML = VK.ORAN_SECENEK.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[0] ? o[1] : 'Hayır, ham değer') + '</option>'; }).join('');
      sel.addEventListener('change', function () { oranSec(+sel.value); olay('oran', sel.options[sel.selectedIndex].text); });
    }
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-oran-kapat]')) oranSec(0); });
    oranSec(k, true);
  }
  function oranSec(k, ilk) {
    k = VK.oranAyarla(k);
    try { localStorage.setItem('vk-oran', String(k)); } catch (e) { /* gizli mod */ }
    var sel = $('oran'); if (sel) { sel.value = String(k); var ks = sel.closest('.vk-oransec'); if (ks) ks.classList.toggle('is-on', !!k); }
    var n = $('oran-not');
    if (n) {
      n.hidden = !k;
      n.innerHTML = k ? '<p><strong>Nüfusa oranlanmış değerler (' + esc(VK.oranEtiket()) + ').</strong> Sayı ve tutar göstergeleri aynı yılın nüfusuna bölündü; yüzde, endeks, yaş gibi oran ve ölçek göstergeleri değişmedi. <button type="button" class="vk-oran-kapat" data-oran-kapat>Ham değerlere dön</button></p>' : '';
    }
    if (!ilk) { ST.noScroll = true; route(); }
  }

  function buildThemes() {
    var ds = ST.ds, order = (ds.temalar || []).map(function (t) { return t.ad; }), seen = {};
    ds.gostergeler.forEach(function (g) { var k = g.kategori || 'Genel'; g.kategori = k; if (order.indexOf(k) < 0) order.push(k); });
    var used = {};
    ST.temalar = order.filter(function (ad) { return ds.gostergeler.some(function (g) { return g.kategori === ad; }); }).map(function (ad, i) {
      var meta = (ds.temalar || []).filter(function (t) { return t.ad === ad; })[0] || {};
      var key = meta.simge && ICONS[meta.simge] ? meta.simge : (temaKey(ad) || 'genel');
      var col = meta.renk || (COLORS.filter(function (c) { return c[0] === key; })[0] || [])[1];
      if (!col || used[col]) col = FALLBACK.filter(function (c) { return !used[c]; })[0] || FALLBACK[i % FALLBACK.length];
      used[col] = 1;
      return { ad: ad, slug: slug(ad), aciklama: meta.aciklama || TEMA_ACIK[key] || '', renk: col, ikon: ICONS[key] || ICONS.genel, gs: ds.gostergeler.filter(function (g) { return g.kategori === ad; }) };
    });
    ST.temaOf = {}; ST.temalar.forEach(function (t) { t.gs.forEach(function (g) { ST.temaOf[g.kod] = t; }); });
  }

  /* ------------------------------------------------------------------
     Yönlendirme
     ------------------------------------------------------------------ */
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, ''), q = {}, i = h.indexOf('?');
    if (i >= 0) { new URLSearchParams(h.slice(i + 1)).forEach(function (v, k) { q[k] = v; }); h = h.slice(0, i); }
    // listeden çıkarılan kopya göstergelere verilmiş eski bağlantılar asıl göstergeye gider
    var kp = ST.ds && ST.ds.kopyalar; if (kp) ['g', 'x', 'y', 'y2', 's'].forEach(function (k) { if (q[k] && kp[q[k]]) q[k] = kp[q[k]]; });
    var p = h.split('/').filter(Boolean);
    return { p: p, q: q };
  }
  function setHash(path, q, replace) {
    var s = '#/' + path + (q && Object.keys(q).length ? '?' + new URLSearchParams(q).toString() : '');
    if (replace) history.replaceState(null, '', location.pathname + location.search + s); else location.hash = s;
  }
  addEventListener('hashchange', route);

  function show(view) {
    document.body.classList.toggle('vk-kent-baski', view === 'kent' || view === 'urun');
    document.querySelectorAll('.vk-view').forEach(function (s) { s.hidden = s.dataset.view !== view; });
    document.querySelectorAll('#nav a').forEach(function (a) { a.classList.toggle('is-active', a.dataset.route === view); });
    // il ve ilçe profillerinde konular sayfadaki sekmelerden seçilir; üstteki tema şeridi iki ayrı sınıflandırma görünmesin diye gizlenir
    var ts = $('themes'); if (ts) ts.closest('.vk-themes-wrap').classList.toggle('is-gizli', view === 'il' || view === 'ilce' || view === 'arastirma');
    var oa = document.querySelector('.vk-arac'); if (oa) oa.hidden = view === 'arastirma';   // nüfusa oranlama il göstergeleri içindir
    ST.view = view;
  }
  function setAccent(col) {
    document.body.style.setProperty('--acc', col || '#2a78d6');
  }
  function setMeta(title, desc) {
    document.title = title;
    var m = document.querySelector('meta[name=description]'); if (m && desc) m.setAttribute('content', desc);
  }

  function bulunamadiGoster() {
    var m = ST.bulunamadi, el = document.getElementById('vk-bulunamadi');
    ST.bulunamadi = null;
    if (!m) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('p'); el.id = 'vk-bulunamadi'; el.className = 'vk-bulunamadi'; el.setAttribute('role', 'status'); var mn = document.querySelector('main'); mn.insertBefore(el, mn.firstChild); }
    el.textContent = m;
  }
  function route() {
    if (!ST.ds) return;
    stopPlay(); popKapat();
    var r = parseHash(), p0 = r.p[0] || '';
    // bulunamayan adres: uyarı gösterip ana sayfaya yönlendir (sessizce başka bir sayfa açmak yerine)
    var yok = function (m) { ST.bulunamadi = m; setHash('', null, true); return route(); };
    if ((p0 === 'il' || p0 === 'siralama') && r.p[1] && !VK.bySlug[r.p[1]]) return yok('"' + r.p[1] + '" adında bir il bulunamadı. Haritadan ya da aramadan il seçebilirsiniz.');
    if (p0 === 'tema' && r.p[1] && ST.temalar && !ST.temalar.some(function (x) { return x.slug === r.p[1]; })) return yok('"' + r.p[1] + '" adında bir tema bulunamadı.');
    if (p0 && !/^(tema|il|karsilastir|urun|urunler|rapor|analiz|analizler|iliskiler|dunya|arastirmalar|kaynaklar|kaynak|hemsehri|siralama)$/.test(p0)) return yok('Aradığınız sayfa bulunamadı.');
    bulunamadiGoster();
    if (r.q.il) { var il = VK.bySlug[r.q.il]; if (il) ST.il = il.kod - 1; }
    document.querySelectorAll('.vk-tab').forEach(function (a) { a.removeAttribute('aria-current'); });
    if (!p0) { var gt = document.querySelector('.vk-tab--genel'); if (gt) { gt.setAttribute('aria-current', 'page'); temaGoster(gt); } }
    if (p0 === 'tema' && ST.has) {
      var t = ST.temalar.filter(function (x) { return x.slug === r.p[1]; })[0] || ST.temalar[0];
      var tab = document.querySelector('.vk-tab[data-slug="' + t.slug + '"]'); if (tab) { tab.setAttribute('aria-current', 'page'); temaGoster(tab); }
      if (ST.tema !== t) { ST.tema = t; ST.g = null; ST.yi = null; }
      if (r.q.g && ST.ds.byKod[r.q.g] && ST.temaOf[r.q.g] === t) ST.g = ST.ds.byKod[r.q.g];
      if (r.q.grp != null) ST.grp = r.q.grp || null;
      if (!ST.g) ST.g = pickHeadline(t);
      var ys = VK.years(ST.ds, ST.g.kod);
      if (r.q.y && ys.indexOf(+r.q.y) >= 0) ST.yi = ys.indexOf(+r.q.y); else if (ST.yi == null || ST.yi >= ys.length) ST.yi = ys.length - 1;
      show('tema'); setAccent(t.renk); renderTema();
      setMeta(t.ad + ' göstergeleri il il | Veri Köprüsü', t.ad + ': ' + t.gs.map(function (g) { return g.ad; }).slice(0, 6).join(', ') + ' — 81 il için harita, sıralama ve zaman serisi.');
    } else if (p0 === 'il' && r.p[2] && r.p[1] && VK.bySlug[r.p[1]]) {
      ST.il = VK.bySlug[r.p[1]].kod - 1;
      var ilc = (VK.ilceByPlaka[ST.il + 1] || []).filter(function (x) { return x.slug === r.p[2]; })[0];
      if (!ilc) { setHash('il/' + r.p[1], null, true); return route(); }
      if (r.q.g) ST.ipg = r.q.g;
      show('ilce'); setAccent('#7D1D33'); renderIlceP(ilc);
      var iad = ilceAdi(ilc);
      setMeta(iad + ' ilçe profili | Veri Köprüsü', iad + ' için nüfus, yüzölçümü, eğitim, sağlık göstergeleri ve köy bilgileri; ' + VK.iller[ST.il].ad + ' ilçeleriyle karşılaştırma.');
    } else if (p0 === 'karsilastir' && ST.has) {
      kFromRoute(r.q);
      show('kars'); setAccent('#2a78d6'); renderKars();
      setMeta((ST.K.items.length ? ST.K.items.map(function (x) { return kName(ST.K.lvl, x.id); }).join(', ') + ' karşılaştırması' : (ST.K.lvl === 'il' ? 'İl' : 'İlçe') + ' karşılaştırma') + ' | Veri Köprüsü', 'İl ve ilçeleri yan yana karşılaştırın: göstergeler, sıralar, zaman serileri ve en benzer il/ilçe önerileri.');
    } else if ((p0 === 'urun' || p0 === 'urunler') && ST.has) {
      // ürün profilleri: #/urun/<ürün>, dizin: #/urunler
      show('urun'); setAccent('#6b8e23');
      var uk = $('urun'), uslug = p0 === 'urun' ? r.p[1] : null;
      urunYukle().then(function () { return uslug ? window.VKUrun.profil(uk, uslug) : window.VKUrun.dizin(uk); }).then(function (u) {
        setMeta((u ? u.ad + ' üretimi: iller, ilçeler ve çeşitler' : 'Tarım ürünleri') + ' | Veri Köprüsü', u ? u.ad + ' için Türkiye üretimi, en çok üreten il ve ilçeler, bölgelere göre dağılım ve çeşitler (TÜİK).' : 'Tarla ürünleri, meyveler ve sebzeler için il ve ilçe üretim profilleri (TÜİK).');
      }).catch(function () { uk.innerHTML = '<p class="vk-none">Ürün sayfası yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>'; });
    } else if (p0 === 'rapor' && ST.has && r.p[1]) {
      // raporlar: #/rapor/<il>, #/rapor/<il>/<ilçe>, #/rapor/bolge/<bölge>, #/rapor/turkiye — ?yil=YYYY ile yıl seçilir
      var ro = { yil: r.q.yil ? +r.q.yil : null }, rad;
      if (r.p[1] === 'turkiye') { ro.tur = 'turkiye'; rad = 'Türkiye Raporu'; }
      else if (r.p[1] === 'tema') { ro.tur = 'tema'; ro.tema = r.p[2] || ''; var rt = ST.temalar.filter(function (t) { return t.slug === ro.tema; })[0]; rad = (rt ? rt.ad + ' ' : '') + 'Tema Raporu'; }
      else if (r.p[1] === 'bolge') { ro.tur = 'bolge'; ro.bolge = r.p[2] || ''; rad = 'Bölge Raporu'; }
      else if (r.p[1] === 'karsilastirma') {
        ro.tur = 'kars'; ro.iller = (r.p[2] || '').split(',').map(function (t) { return VK.bySlug[t] ? VK.bySlug[t].kod - 1 : null; }).filter(function (v, i, a) { return v != null && a.indexOf(v) === i; }).slice(0, KMAX);
        rad = ro.iller.length ? ro.iller.map(function (i) { return VK.iller[i].ad; }).join(' ve ') + ' Karşılaştırma Raporu' : 'Karşılaştırma Raporu';
      }
      else if (VK.bySlug[r.p[1]]) {
        ST.il = VK.bySlug[r.p[1]].kod - 1; ro.il = ST.il;
        var rilc = r.p[2] ? (VK.ilceByPlaka[ST.il + 1] || []).filter(function (x) { return x.slug === r.p[2]; })[0] : null;
        if (rilc) { ro.tur = 'ilce'; ro.ilce = rilc.kod; rad = ilceAdi(rilc) + ' İlçe Raporu'; } else { ro.tur = 'il'; rad = VK.iller[ST.il].ad + ' Kent Raporu'; }
      } else return yok('İstenen rapor bulunamadı.');
      show('kent'); setAccent('#7D1D33');
      $('kent').innerHTML = '<p class="vk-meta">Rapor hazırlanıyor…</p>';
      kentYukle().then(function () { return window.VKKent.ciz(ro); }).catch(function () { $('kent').innerHTML = '<p class="vk-none">Rapor yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>'; });
      setMeta((rad || 'Rapor') + ' | Veri Köprüsü', 'Nüfus, eğitim, sağlık, ekonomi, istihdam, konut, ulaşım ve enerji göstergelerinden yıl bazında otomatik hazırlanan yorumlu rapor: il, ilçe, bölge ve Türkiye.');
    } else if (p0 === 'analizler' && ST.has) {
      if (r.q.g && ST.ds.byKod[r.q.g]) ST.ag = r.q.g;
      if (r.q.t === 'cok') r.q.t = 'endeks'; // eski 'Çok gösterge' bağlantıları
      if (r.q.t && ATABS.indexOf(r.q.t) >= 0) ST.at = r.q.t;
      ST.aq = r.q;
      show('analiz'); setAccent('#2a78d6'); renderAnaliz();
      setMeta('Analizler: iller arası fark, yakınsama ve bölgesel ayrışma | Veri Köprüsü', 'Türkiye\'nin 81 ili için iller arası farkın zaman içindeki değişimi, yetişme eğilimi, bölgesel ayrışma, sıralama hareketleri ve korelasyonlar.');
    } else if (p0 === 'il' && ST.has) {
      if (r.p[1] && VK.bySlug[r.p[1]]) ST.il = VK.bySlug[r.p[1]].kod - 1;
      if (r.q.k != null) ST.cmp = r.q.k;
      if (r.q.ilce) { ST.scrollIlce = true; ST.noScroll = true; }
      show('il'); setAccent('#7D1D33'); renderIl();
      var ad = VK.iller[ST.il].ad;
      setMeta(ad + ' il profili | Veri Köprüsü', ad + ' için eğitim, sağlık, nüfus ve ekonomi göstergeleri, 81 il içindeki sırası ve Türkiye ile karşılaştırması.');
    } else if (p0 === 'iliskiler' && ST.has) {
      if (r.q.x && ST.ds.byKod[r.q.x] && r.q.y && ST.ds.byKod[r.q.y]) { ST.sxInit = true; $('sx').value = r.q.x; $('sy').value = r.q.y; }
      show('iliski'); setAccent('#2a78d6'); renderIliski();
      setMeta('Göstergeler arası ilişkiler | Veri Köprüsü', '81 il için iki göstergenin ilişkisini dağılım grafiği ve korelasyonla inceleyin.');
    } else if (p0 === 'siralama' && ST.has) {
      // sıralamalar: #/siralama/<il>, #/siralama/<il>/<ilçe>; ?k=bolge (bölge içinde), f=tum, t=<tema>, s=sira|ad, g=<gösterge>
      if (r.p[1] && VK.bySlug[r.p[1]]) ST.il = VK.bySlug[r.p[1]].kod - 1;
      if (ST.il == null) ST.il = 33;
      var sil = VK.iller[ST.il], silc = r.p[2] ? (VK.ilceByPlaka[ST.il + 1] || []).filter(function (x) { return x.slug === r.p[2]; })[0] : null;
      if (r.p[2] && !silc) { setHash('siralama/' + sil.slug, null, true); return route(); }
      show('sira'); setAccent('#7D1D33');
      var sk = $('sira'); if (!sk.firstChild) sk.innerHTML = '<p class="vk-meta">Sıralamalar hesaplanıyor…</p>';
      siraYukle().then(function () { return window.VKSira.ciz(sk, { il: ST.il, ilce: silc, q: r.q }); }).catch(function () { sk.innerHTML = '<p class="vk-none">Sıralamalar yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>'; });
      var sad = silc ? ilceAdi(silc) : sil.ad;
      setMeta(sad + ' sıralamaları: yıllar içinde iyileşme ve gerileme | Veri Köprüsü', sad + ' için her göstergede ' + (silc ? 'il içindeki' : 'Türkiye ve bölge içindeki') + ' sıra ve bu sıranın yıllara göre değişimi; iyileşen ve gerileyen göstergeler.');
    } else if (p0 === 'hemsehri' && ST.has) {
      show('hemsehri'); setAccent('#7D1D33');
      var hk = $('hemsehri');
      hemsehriYukle().then(function () { return window.VKHemsehri.ciz(hk, r.q); }).then(function (o) {
        var hsT = { kutuk: 'nüfusa kayıtlı olanlar', dogum: 'doğanlar', fark: 'kayıt ve doğum yeri farkı' }[o.tur];
        setMeta(o.ad + ' hemşehri haritası: ' + hsT + ' | Veri Köprüsü', o.ad + ' ile nüfusa kayıtlı olanların ve orada doğanların Türkiye\'nin hangi illerinde yaşadığı; il il harita, en çok 10 il ve iki ölçütün farkı (TÜİK ADNKS).');
      }).catch(function () { hk.innerHTML = '<p class="vk-none">Hemşehri haritası yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>'; });
    } else if (p0 === 'arastirmalar') {
      show('arastirma'); setAccent('#2a78d6'); renderArastirma(r.p[1] || '', r.q || {});
      setMeta('Araştırmalar | Veri Köprüsü', 'Türkiye geneli anket ve araştırma sonuçları: yaşam memnuniyeti, bilişim kullanımı, aile, gençlik, sağlık ve daha fazlası; uluslararası araştırmalar, akademik veri arşivleri ve seçim anketi derlemeleri. Her sonuç kaynağıyla.');
    } else if (p0 === 'dunya') {
      show('dunya'); setAccent('#2a78d6'); renderDunya();
      setMeta('Türkiye ve dünya | Veri Köprüsü', 'Türkiye\'nin OECD, AB, G20 ve komşu ülkelerle karşılaştırması.');
    } else if (p0 === 'kaynaklar') {
      var sorguS = r.p[1] === 'sorgular';
      show('kaynak'); setAccent('#2a78d6');
      $('kaynak-veri').hidden = sorguS; $('kaynak-sorgu').hidden = !sorguS;
      document.querySelectorAll('.vk-ksekme a').forEach(function (a) { if ((a.dataset.k === 'sorgu') === sorguS) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (sorguS) {
        renderSorgular(r.q);
        setMeta('Resmî sorgu ekranları | Veri Köprüsü', 'Arsa, imar durumu, parsel, deprem tehlikesi, diri fay, bina hasar tespiti, DASK, sigorta kayıtları, il bazında borsa yatırımcısı ve bireysel emeklilik için resmî ekranlar tek yerde.');
      } else {
        renderKaynak();
        setMeta('Veri ve kaynaklar | Veri Köprüsü', 'Veri Köprüsü göstergeleri, kaynakları, hesaplama yöntemleri ve indirilebilir veri.');
      }
    } else {
      show('genel'); setAccent('#2a78d6'); renderGenel();
      setMeta('Veri Köprüsü | Türkiye\'nin 81 ili için açık veri paneli', null);
    }
    // Görüntüleme sayacı: her farklı sayfa (il, ilçe, tema, karşılaştırma…) bir kez sayılır
    if (ST.sonGor !== location.hash) { ST.sonGor = location.hash; olay('view', document.title.replace(/\s*\|\s*Veri Köprüsü.*$/, '').slice(0, 150)); }
    var nav = $('nav'); nav.classList.remove('is-open'); $('menu').setAttribute('aria-expanded', 'false');
    if (!ST.noScroll) scrollTo({ top: 0 });
    ST.noScroll = false;
  }

  function pickHeadline(t) {
    var gs = t.gs.filter(function (g) { return VK.years(ST.ds, g.kod).length; });
    var sira = gs.filter(function (g) { return g.turetilmis && g.yon && g.yon !== 'notr'; })
      .concat(gs.filter(function (g) { return !g.toplanabilir && g.yon && g.yon !== 'notr'; }), gs);
    // Kartta gösterilecek değer anlamlı olmalı: son yılda Türkiye değeri olan, en az üç yıllık,
    // ortalaması sıfır olacak biçimde ölçeklenmiş (ör. z-skor endeksleri) olmayan gösterge
    var uygun = function (g, en) {
      var s = trSeries(g), v = s.vals.filter(function (x) { return x != null; }), son = s.vals[s.vals.length - 1];
      return v.length >= en && son != null && Math.abs(son) >= 1e-3;
    };
    for (var en = 3; en >= 1; en--) for (var i = 0; i < sira.length; i++) if (uygun(sira[i], en)) return sira[i];
    return sira[0] || t.gs[0];
  }

  /* ------------------------------------------------------------------
     Ortak kurulum
     ------------------------------------------------------------------ */
  function setup() {
    $('yr').textContent = new Date().getFullYear();
    $('themes').innerHTML = '<a class="vk-tab vk-tab--genel" href="#/" style="--c:#7D1D33" data-track="Tema: Genel"><span class="vk-tab__ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></span>Genel</a>' + ST.temalar.map(function (t) {
      return '<a class="vk-tab" href="#/tema/' + t.slug + '" data-slug="' + t.slug + '" style="--c:' + t.renk + '" data-track="Tema: ' + esc(t.ad) + '"><span class="vk-tab__ico">' + t.ikon + '</span>' + esc(t.ad) + '</a>';
    }).join('');
    $('themes').closest('.vk-themes-wrap').hidden = !ST.temalar.length;
    temaKaydirKur();
    /* Ana sayfa araması: il, ilçe ve gösterge ("arpa", "işsizlik", "hemşire"…) aynı kutuda.
       Öneriler kutunun altında gruplu listelenir; ok tuşları ve Enter ile seçilir. */
    var ARA = { el: null, l: [], i: -1 };
    function araDizin() {
      if (ARA.dz) return ARA.dz;
      var n = VK.norm, dz = [];
      VK.iller.forEach(function (il) { dz.push({ tur: 'il', ad: il.ad, n: n(il.ad), alt: il.bolge + ' Bölgesi', git: 'il/' + il.slug }); });
      VK.ilceler.forEach(function (x) { if (x.merkez) return; var il = VK.byKod[x.plaka]; dz.push({ tur: 'ilce', ad: x.ad, n: n(x.ad), alt: il.ad + ' ili', git: 'il/' + il.slug + '/' + x.slug }); });
      var gor = {};
      ST.temalar.forEach(function (t) {
        t.gs.forEach(function (g) {
          var ys = VK.years(ST.ds, g.kod); if (!ys.length) return;
          var ad = VK.adSade ? VK.adSade(g.ad) : g.ad, k = n(ad); if (gor[k]) return; gor[k] = 1;
          dz.push({ tur: 'g', ad: ad, n: k, gk: g.kod, ek: n((g.alttema || '') + ' ' + t.ad), alt: t.ad + (g.alttema ? ' · ' + g.alttema : '') + ' · ' + ys[0] + (ys.length > 1 ? '–' + ys[ys.length - 1] : ''), renk: t.renk, git: 'tema/' + t.slug, g: g.kod, yon: g.yon && g.yon !== 'notr', topl: g.toplanabilir });
        });
      });
      // yalnızca ilçe düzeyinde bulunan göstergeler: il profilinin ilçe haritasında görülür
      // tarım ürünleri: ürün profili (yayımlanan üretim göstergelerinden; MEDAS'taki ek ürünler profil sayfasında)
      ST.ds.gostergeler.forEach(function (g) {
        if (!/^trm_uretim_/.test(g.kod) || !VK.years(ST.ds, g.kod).length) return;
        var ad = g.ad.replace(/\s+üretimi$/i, '');
        dz.push({ tur: 'u', ad: ad, n: n(ad), ek: 'urun tarim', alt: 'Ürün profili · ' + (g.alttema || 'Tarım') + ' · iller, ilçeler, çeşitler', renk: '#6b8e23', git: 'urun/' + n(ad).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') });
      });
      [['trm_buyukbas_hayvan_sayisi', 'Büyükbaş hayvan'], ['trm_kucukbas_hayvan_sayisi', 'Küçükbaş hayvan'], ['trm_sigir_sayisi', 'Sığır'], ['trm_manda_sayisi', 'Manda'], ['trm_koyun_sayisi', 'Koyun'], ['trm_keci_sayisi', 'Keçi'],
        ['trm_et_tavugu_sayisi', 'Et tavuğu'], ['cip_hyv_gk1696800_o32507', 'Yumurta tavuğu'], ['trm_aricilik_yapan_isletme_sayi', 'Arıcılık']].forEach(function (h) {
        if (!VK.years(ST.ds, h[0]).length) return;
        dz.push({ tur: 'u', ad: h[1], n: n(h[1]), ek: 'hayvan hayvancilik tarim ' + n(h[1]) + ' sayisi', alt: 'Hayvancılık profili · iller, bölgeler, yıllar', renk: '#8d5a2b', git: 'urun/' + n(h[1]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') });
      });
      // ilçe düzeyindeki göstergeler: il profilindeki ilçe haritasında açılır (aynı adlı il göstergesi varsa en yüksek değerli ilde)
      var gorI = {};
      (ST.ds.ilce_gostergeler || []).forEach(function (g) {
        var ad = (VK.adSade ? VK.adSade(g.ad) : g.ad).replace(/\s*\(ilçe\)$/i, ''), k = n(ad); if (gorI[k]) return; gorI[k] = 1;
        var es = dz.filter(function (o) { return o.tur === 'g' && o.n === k; })[0];
        dz.push({ tur: 'gi', ad: ad + ' (ilçeler)', n: k, ek: n(g.kategori || ''), alt: (g.kategori || 'Gösterge') + ' · ilçe haritası', renk: katRenk(g.kategori), git: null, g: g.kod, esKod: es ? es.gk : null });
      });
      return (ARA.dz = dz);
    }
    function araBul(q) {
      var n = VK.norm(q).trim(); if (n.length < 2) return [];
      var kel = n.split(/\s+/);
      var puan = function (o) {
        var p = 0;
        var ilkKelime = o.n.split(' ')[0];
        if (o.n === n) p += 100; else if (ilkKelime === n) p += 70; else if (o.n.indexOf(n) === 0) p += 60; else if ((' ' + o.n).indexOf(' ' + n) >= 0) p += 45; else if (o.n.indexOf(n) >= 0) p += 25;
        else if (kel.every(function (k) { return (o.n + ' ' + (o.ek || '')).indexOf(k) >= 0; })) p += 12; else return 0;
        if (o.tur === 'il') p += 8; if (o.tur === 'u') p += 9; if (o.tur === 'g') p += (o.yon ? 3 : 0) - o.ad.length / 40; if (o.tur === 'gi') p -= 6;
        return p;
      };
      var l = araDizin().map(function (o) { return { o: o, p: puan(o) }; }).filter(function (x) { return x.p > 0; }).sort(function (a, b) { return b.p - a.p; });
      var yer = l.filter(function (x) { return x.o.tur === 'il' || x.o.tur === 'ilce'; }).slice(0, 5), gos = l.filter(function (x) { return x.o.tur === 'u' || x.o.tur === 'g' || x.o.tur === 'gi'; }).slice(0, 8);
      // en iyi eşleşmenin bulunduğu grup önce gelir; Enter ilk satırı açar ("arpa" → Arpa üretimi, "bolv" → Bolvadin)
      var once = gos.length && (!yer.length || gos[0].p > yer[0].p) ? gos.concat(yer) : yer.concat(gos);
      return once.map(function (x) { return x.o; });
    }
    function araCiz() {
      var q = $('il-search').value, l = ARA.l = araBul(q); ARA.i = l.length ? 0 : -1;
      var el = ARA.el; if (!el) { el = ARA.el = document.createElement('div'); el.className = 'vk-ara'; el.id = 'ara-sonuc'; el.setAttribute('role', 'listbox'); $('il-search').parentNode.appendChild(el); }
      if (!l.length) { el.hidden = q.trim().length < 2; el.innerHTML = '<p class="vk-ara__yok">"' + esc(q) + '" için il, ilçe ya da gösterge bulunamadı.</p>'; return; }
      var bas = { il: 'İl ve ilçeler', ilce: 'İl ve ilçeler', u: 'Göstergeler ve ürünler', g: 'Göstergeler ve ürünler', gi: 'Göstergeler ve ürünler' }, son = '';
      el.innerHTML = l.map(function (o, i) {
        var h = bas[o.tur] !== son ? '<p class="vk-ara__bas">' + (son = bas[o.tur]) + '</p>' : '';
        return h + '<a role="option" class="vk-ara__o' + (i === ARA.i ? ' is-on' : '') + '" data-i="' + i + '" href="' + (o.git ? '#/' + o.git + (o.g ? '?g=' + encodeURIComponent(o.g) : '') : '#/') + '"' + (o.renk ? ' style="--c:' + o.renk + '"' : '') + '>' +
          '<span class="vk-ara__ik vk-ara__ik--' + o.tur + '"></span><span class="vk-ara__ad">' + esc(o.ad) + '</span><span class="vk-ara__alt">' + esc(o.alt) + '</span></a>';
      }).join('');
      el.hidden = false;
    }
    function araSec(o) {
      if (!o) return;
      ARA.el.hidden = true; $('il-search').blur();
      I_olay('İl ara: ' + (o.tur === 'g' || o.tur === 'gi' ? 'gösterge' : o.tur === 'u' ? 'ürün' : o.tur), o.ad);
      if (o.tur === 'gi') {   // ilçe göstergesi: aynı adlı il göstergesinde en yüksek değerli ilin ilçe haritasında açılır
        var hedef = ST.il != null ? ST.il : 5;
        if (o.esKod) { var ys = VK.years(ST.ds, o.esKod), a = ys.length ? VK.values(ST.ds, o.esKod, ys[ys.length - 1]) : null; if (a) { var mx = -1; a.forEach(function (v, i) { if (v != null && (mx < 0 || v > a[mx])) mx = i; }); if (mx >= 0) hedef = mx; } }
        var il = VK.iller[hedef];
        ST.ig = o.g; setHash('il/' + il.slug, { ilce: '1' }); return;
      }
      if (o.g) setHash(o.git, { g: o.g }); else setHash(o.git);
    }
    function I_olay(a, b) { try { if (window.VKI && VKI.olay) VKI.olay('search', a + ': ' + b); } catch (e) { /* */ } }
    function goIl() {
      if (ARA.l.length && ARA.i >= 0) return araSec(ARA.l[ARA.i]);
      var l = araBul($('il-search').value);
      if (l.length) return araSec(l[0]);
      $('il-search').setCustomValidity('İl, ilçe ya da gösterge bulunamadı'); $('il-search').reportValidity(); setTimeout(function () { $('il-search').setCustomValidity(''); }, 1500);
    }
    $('il-search').removeAttribute('list');
    $('il-go').onclick = goIl;
    $('il-search').addEventListener('input', araCiz);
    $('il-search').addEventListener('focus', function () { if (this.value.trim().length >= 2) araCiz(); });
    $('il-search').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); goIl(); return; }
      if (e.key === 'Escape' && ARA.el) { ARA.el.hidden = true; return; }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && ARA.l.length) {
        e.preventDefault(); ARA.i = (ARA.i + (e.key === 'ArrowDown' ? 1 : -1) + ARA.l.length) % ARA.l.length;
        ARA.el.querySelectorAll('.vk-ara__o').forEach(function (a) { var on = +a.dataset.i === ARA.i; a.classList.toggle('is-on', on); if (on) a.scrollIntoView({ block: 'nearest' }); });
      }
    });
    document.addEventListener('click', function (e) {
      if (!ARA.el || ARA.el.hidden) return;
      var a = e.target.closest('.vk-ara__o'); if (a) { e.preventDefault(); araSec(ARA.l[+a.dataset.i]); return; }
      if (!e.target.closest('.vk-search')) ARA.el.hidden = true;
    });

    // İlçe katmanı
    $('ilce-year').onchange = function () { ST.iy = +this.value; drawIlceSection(); };
    $('ilce-csv').onclick = downloadIlce;
    $('ilcep-sel').onchange = function () { var x = VK.ilceByKod[+this.value]; setHash('il/' + VK.iller[ST.il].slug + '/' + x.slug); };
    $('ilcep-g').onchange = function () { ST.ipg = this.value; drawIlceTrend(); };
    $('koy-q').addEventListener('input', function () { drawKoyTable(); });
    $('koy-csv').onclick = downloadKoy;
    $('b-grp').onchange = function () { ST.bgrp = this.value; renderAnaliz(); };
    kSetup();

    $('menu').onclick = function () { var o = this.getAttribute('aria-expanded') !== 'true'; this.setAttribute('aria-expanded', o); $('nav').classList.toggle('is-open', o); };
    $('theme').onclick = function () {
      var root = document.documentElement; root.dataset.theme = isDark() ? 'light' : 'dark';
      try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
      ST.noScroll = true; ST.corrDone = null; route();
    };
    var bar = document.querySelector('.bar');
    addEventListener('scroll', function () { bar.classList.toggle('is-scrolled', scrollY > 8); }, { passive: true });

    // Tema sayfası kontrolleri
    $('tema-grp').innerHTML = '<option value="">Tüm iller</option>' + VK.kategoriler(ST.ds, 'il').map(function (k) {
      return '<optgroup label="' + esc(k.ad) + '">' + VK.kategoriGruplari(k, VK.iller.map(function (_, i) { return i; })).map(function (gr) { return '<option value="' + esc(k.key + ':' + gr.deger) + '">' + esc(gr.deger) + ' (' + gr.ids.length + ')</option>'; }).join('') + '</optgroup>';
    }).join('');
    $('tema-grp').onchange = function () { ST.grp = this.value || null; updateTema(false); };
    $('year').addEventListener('input', function () { ST.yi = +this.value; updateTema(true); });
    $('play').onclick = function () { ST.playing ? stopPlay() : startPlay(); };
    document.querySelector('#vk-tema .vk-mapcard .vk-seg').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      ST.mode = b.dataset.mode; this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      updateTema(false);
    });
    $('rank-dir').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; ST.dir = b.dataset.dir;
      this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); renderRank();
    });
    $('rank').addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) selectIl(+li.dataset.i); });
    $('csv').onclick = function () { downloadTable(); };
    $('csv-all').onclick = function () {
      // Kaynaklar sayfasındaki gösterge listesi (seçili kaynak filtresiyle) PDF olarak
      pdfIndir(this, function () {
        var t = $('meta-table'), th = [].map.call(t.querySelectorAll('thead th'), function (x) { return x.textContent.trim(); });
        var rows = [].map.call(t.querySelectorAll('tbody tr'), function (tr) { return { h: [].map.call(tr.children, function (td) { return td.textContent.replace(/\s+/g, ' ').trim(); }) }; });
        var k = $('meta-kaynak'), ks = k && k.value ? k.options[k.selectedIndex].text : 'Bütün kaynaklar';
        return raporTablo('Gösterge listesi', 'Veri Köprüsü göstergeleri', ks + ' · ' + rows.length + ' gösterge', th.map(function (b, i) { return { b: b, hiza: 'sol' }; }), rows, 'gosterge-listesi');
      });
    };
    $('il-pdf').onclick = function () { pdfIndir(this, function () { return raporIl(ST.il); }); };
    $('ilcep-pdf').onclick = function () { var x = ST.ilce; pdfIndir(this, function () { return raporIlce(x); }); };

    // İl
    var opts = VK.iller.map(function (il, i) { return '<option value="' + i + '">' + esc(il.ad) + '</option>'; }).join('');
    $('il-sel').innerHTML = opts; $('il-cmp').innerHTML = '<option value="">Türkiye</option>' + opts;
    $('il-sel').onchange = function () { setHash('il/' + VK.iller[+this.value].slug, ST.cmp !== '' ? { k: ST.cmp } : null); };
    $('il-cmp').onchange = function () { ST.cmp = this.value; renderIl(); };

    // İlişkiler
    var gopts = gOpts(ST.ds.gostergeler.filter(function (g) { return VK.years(ST.ds, g.kod).length; }));
    $('sx').innerHTML = gopts; $('sy').innerHTML = gopts; $('ss').innerHTML = '<option value="">Yok</option>' + gopts;
    var bolgeler = []; VK.iller.forEach(function (il) { if (bolgeler.indexOf(il.bolge) < 0) bolgeler.push(il.bolge); });
    $('sb').innerHTML = '<option value="">Tüm bölgeler</option>' + bolgeler.sort().map(function (b) { return '<option>' + esc(b) + '</option>'; }).join('');
    ['sx', 'sy', 'ss', 'sb', 'syear'].forEach(function (id) { $(id).onchange = function () { if (id !== 'syear') ST.syearAuto = true; renderIliski(id); }; });

    // Dünya
    ['wg', 'wgr', 'wc'].forEach(function (id) { $(id).onchange = function () { renderDunya(id); }; });


    // İpucu
    document.addEventListener('mousemove', function (e) {
      var el = e.target.closest && e.target.closest('[data-tip]');
      if (!el) { if (!ST.tipLock) hideTip(); return; }
      showTip(el.getAttribute('data-tip'), e.clientX, e.clientY);
    });
  }

  var tip;
  function showTip(html, x, y) {
    tip = tip || $('tip'); tip.innerHTML = html; tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, x + 14)) + 'px';
    tip.style.top = (y - h - 14 < 8 ? y + 18 : y - h - 14) + 'px';
  }
  function hideTip() { if (tip) tip.hidden = true; }

  /* ------------------------------------------------------------------
     Grafik yardımcıları
     ------------------------------------------------------------------ */
  function niceTicks(min, max, n) {
    if (min === max) { min -= 1; max += 1; }
    var span = max - min, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = span / n / step;
    step *= err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1;
    var t = [], s = Math.floor(min / step) * step;
    for (var v = s; v <= max + step * 0.5; v += step) t.push(+v.toFixed(10));
    return t;
  }
  function spark(vals, color, w, h) {
    w = w || 110; h = h || 38;
    var pts = vals.map(function (v, i) { return [i, v]; }).filter(function (p) { return p[1] != null; });
    if (pts.length < 2) return '<svg class="vk-spark" viewBox="0 0 ' + w + ' ' + h + '"></svg>';
    var xs = vals.length - 1 || 1, mn = Math.min.apply(null, pts.map(function (p) { return p[1]; })), mx = Math.max.apply(null, pts.map(function (p) { return p[1]; }));
    if (mx === mn) { mx += 1; mn -= 1; }
    var X = function (i) { return 3 + i / xs * (w - 6); }, Y = function (v) { return h - 4 - (v - mn) / (mx - mn) * (h - 8); };
    var d = pts.map(function (p, k) { return (k ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join('');
    var a = d + 'L' + X(pts[pts.length - 1][0]).toFixed(1) + ',' + h + 'L' + X(pts[0][0]).toFixed(1) + ',' + h + 'Z';
    var last = pts[pts.length - 1];
    return '<svg class="vk-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="--c:' + color + '" aria-hidden="true"><path class="a" d="' + a + '"/><path class="l" d="' + d + '" pathLength="1" vector-effect="non-scaling-stroke"/><circle cx="' + X(last[0]).toFixed(1) + '" cy="' + Y(last[1]).toFixed(1) + '" r="3"/></svg>';
  }
  function trSeries(g) {
    var ys = VK.years(ST.ds, g.kod);
    return { ys: ys, vals: ys.map(function (y) { var t = VK.turkiye(ST.ds, g, y); return t ? t.v : null; }) };
  }
  function ilSeries(g, idx) {
    var ys = VK.years(ST.ds, g.kod);
    return { ys: ys, vals: ys.map(function (y) { var a = VK.values(ST.ds, g.kod, y); return a ? a[idx] : null; }) };
  }
  function trLabel(t) { return t && t.tur === 'ortalama' ? 'Türkiye (il ortalaması)' : 'Türkiye'; }
  function unit(g) { var b = g.birim; if (!b) return ''; return ' ' + (b.length > 1 && b.charAt(1) === b.charAt(1).toLocaleUpperCase('tr') && /[A-ZÇĞİÖŞÜ]/.test(b.charAt(1)) ? b : b.charAt(0).toLocaleLowerCase('tr') + b.slice(1)); }

  /* Çizgi grafik: series [{ad, renk, dash, vals}] aynı yıllar üzerinde */
  // eksen etiketleri tek ölçekte yazılır: biri "bin" ile kısaltılıyorsa hepsi ("-5 bin, -10 bin"; "-5.000, -10 bin" değil)
  function tickEtiket(ticks, g) {
    var mx = Math.max.apply(null, ticks.map(Math.abs)), b = (g.birim || '');
    if (mx < 1e4 || /%|‰/.test(b) || /^\s*(bin|milyon|milyar)\b/i.test(b)) return ticks.map(function (t) { return VK.fmt(t, g, true); });
    var sc = mx >= 1e9 ? [1e9, 'milyar'] : mx >= 1e6 ? [1e6, 'milyon'] : [1e3, 'bin'];
    var adim = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) / sc[0] : 1, od = adim >= 1 || adim === 0 ? 0 : adim >= 0.1 ? 1 : 2;
    return ticks.map(function (t) { return t === 0 ? '0' : nf(t / sc[0], od) + ' ' + sc[1]; });
  }
  function lineChart(el, keysEl, ys, series, g) {
    var W = 560, H = 260, m = { l: 56, r: 16, t: 12, b: 28 };
    var all = []; series.forEach(function (s) { s.vals.forEach(function (v) { if (v != null) all.push(v); }); });
    if (!all.length || ys.length < 1) { el.innerHTML = '<p class="vk-none">Bu gösterge için zaman serisi yok.</p>'; keysEl.innerHTML = ''; return; }
    var mn = Math.min.apply(null, all), mx = Math.max.apply(null, all), pad = (mx - mn) * 0.1 || Math.abs(mx) * 0.1 || 1;
    var lo = mn >= 0 && mn - pad < 0 ? 0 : mn - pad, ticks = niceTicks(lo, mx + pad, 4);
    lo = ticks[0]; var hi = ticks[ticks.length - 1];
    var etk = tickEtiket(ticks, g);
    m.l = Math.max(m.l, 14 + Math.max.apply(null, etk.map(function (t) { return t.length; })) * 6.4);
    var X = function (i) { return m.l + (ys.length === 1 ? (W - m.l - m.r) / 2 : i / (ys.length - 1) * (W - m.l - m.r)); };
    var Y = function (v) { return m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(g.ad) + ' zaman serisi">';
    s += '<g class="vk-grid">' + ticks.map(function (t) { return '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(t) + '" y2="' + Y(t) + '"' + (t === 0 && lo < 0 ? ' class="vk-sifir"' : '') + '/>'; }).join('') + '</g>';
    s += ticks.map(function (t, k) { return '<text class="vk-tick" x="' + (m.l - 8) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + esc(etk[k]) + '</text>'; }).join('');
    var every = Math.ceil(ys.length / 8);
    // son yıl her zaman yazılır; ondan hemen önceki etiket ona çok yakınsa atlanır ("20252026" üst üste binmesi)
    s += ys.map(function (y, i) { var son = i === ys.length - 1; return (i % every && !son) || (!son && X(ys.length - 1) - X(i) < 34) ? '' : '<text class="vk-tick" x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + y + '</text>'; }).join('');
    series.forEach(function (sr) {
      var d = '', pen = false;
      sr.vals.forEach(function (v, i) { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1); pen = true; });
      s += '<path class="vk-ln" d="' + d + '" stroke="' + sr.renk + '"' + (sr.dash ? ' stroke-dasharray="5 5"' : '') + '/>';
      sr.vals.forEach(function (v, i) { if (v != null) s += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (i === ys.length - 1 ? 4 : 2.5) + '" fill="' + sr.renk + '" stroke="' + cssv('--surface') + '" stroke-width="1.5"/>'; });
    });
    var bw = ys.length > 1 ? (W - m.l - m.r) / (ys.length - 1) : W - m.l - m.r;
    s += ys.map(function (y, i) {
      var tipHtml = '<b>' + y + '</b>' + series.map(function (sr) { return '<span>' + esc(sr.ad) + ': ' + VK.fmt(sr.vals[i], g) + unit(g) + '</span>'; }).join('<br>');
      return '<rect class="vk-hit" x="' + (X(i) - bw / 2) + '" y="' + m.t + '" width="' + bw + '" height="' + (H - m.t - m.b) + '" data-tip="' + esc(tipHtml) + '"/>';
    }).join('');
    el.innerHTML = s + '</svg>';
    keysEl.innerHTML = series.map(function (sr) { return '<span><i style="background:' + sr.renk + '"' + (sr.dash ? ' class="dash"' : '') + '></i>' + esc(sr.ad) + '</span>'; }).join('');
  }

  /* ------------------------------------------------------------------
     GENEL BAKIŞ
     ------------------------------------------------------------------ */
  function renderGenel() {
    var ds = ST.ds;
    $('empty').hidden = ST.has;
    $('h-temalar').hidden = !ST.has;
    var yrs = []; ds.gostergeler.forEach(function (g) { yrs = yrs.concat(VK.years(ds, g.kod)); });
    var y0 = yrs.length ? Math.min.apply(null, yrs) : null, y1 = yrs.length ? Math.max.apply(null, yrs) : null;
    var facts = [['Tema', ST.temalar.length || '—'], ['Gösterge', ds.gostergeler.length || '—'], ['Yıl aralığı', y0 ? (y0 === y1 ? y0 : y0 + '–' + y1) : '—'], ['Son güncelleme', ds.guncelleme ? new Date(ds.guncelleme).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—']];
    $('facts').innerHTML = facts.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('');

    $('theme-cards').innerHTML = ST.temalar.map(function (t) {
      var g = pickHeadline(t), s = trSeries(g), last = s.vals[s.vals.length - 1], tl = VK.turkiye(ds, g, s.ys[s.ys.length - 1]);
      return '<a class="vk-tcard" href="#/tema/' + t.slug + '" style="--c:' + t.renk + '" data-track="Tema kartı: ' + esc(t.ad) + '">' +
        '<div class="vk-tcard__top"><span class="vk-tcard__ico">' + t.ikon + '</span><div><h3>' + esc(t.ad) + '</h3><span class="vk-tcard__n">' + t.gs.length + ' gösterge</span></div></div>' +
        (t.aciklama ? '<p>' + esc(t.aciklama) + '</p>' : '') +
        '<div class="vk-tcard__kpi"><small>' + esc(g.ad) + ', ' + esc(trLabel(tl)) + ' ' + (s.ys[s.ys.length - 1] || '') + '</small><b>' + VK.fmt(last, g, true) + '<small> ' + esc(g.birim || '') + '</small></b>' + spark(s.vals, t.renk) + '</div></a>';
    }).join('');
    var dk = Object.keys(ds.detay || {}).filter(function (k) { return VK.byKod[+k]; });
    $('detay-wrap').hidden = !dk.length;
    $('detay-cards').innerHTML = dk.map(function (k) {
      var il = VK.byKod[+k], d = ds.detay[k];
      return '<a class="vk-dcard" href="#/il/' + il.slug + '?ilce=1" data-ad="' + esc(VK.norm(il.ad)) + '" data-bolge="' + esc(il.bolge || '') + '" data-track="İlçe ayrıntısı: ' + esc(il.ad) + '"><svg viewBox="' + ST.map.viewBox + '" aria-hidden="true">' + ST.map.iller.map(function (x) { return '<path d="' + x.d + '"' + (x.kod === il.kod ? ' class="on"' : '') + '/>'; }).join('') + '</svg>' +
        '<div><h3>' + esc(il.ad) + '</h3><p>' + (d.ilce || 0) + ' ilçe' + (d.koy ? ', ' + nf(d.koy, 0) + ' köy' : '') + (d.yillar ? '. ' + d.yillar[0] + (d.yillar[1] !== d.yillar[0] ? '–' + d.yillar[1] : '') : '') + '</p><span class="link">İlçeleri aç</span></div></a>';
    }).join('');
    detayFiltreKur(dk);
    // Bulgular tüm göstergeleri tarar: kartlar ekrana geldikten sonra hesapla
    $('ins-genel').setAttribute('aria-busy', 'true');
    var bulgu = function () { if (ST.ds !== ds) return; renderInsights($('ins-genel'), VK.insights(ds, null).slice(0, 6), null); $('ins-genel').removeAttribute('aria-busy'); };
    if (ST._genelBulgu) bulgu(); else { ST._genelBulgu = 1; (window.requestIdleCallback || function (f) { return setTimeout(f, 50); })(bulgu, { timeout: 600 }); }
    $('ins-sub').hidden = !ST.has;
  }

  function renderInsights(el, list, idx) {
    if (!list.length) { el.innerHTML = ST.has ? '<p class="vk-none">Bu seçim için öne çıkan bir bulgu yok.</p>' : ''; return; }
    var TAG = { ayrisma: 'Ters yönlü hareket', iliski: 'Birlikte hareket', degisim: 'Belirgin değişim', sira: 'Sıralama değişimi', uc: 'Uç değer', fark: 'İller arası fark' };
    el.innerHTML = list.map(function (x) {
      var t = ST.temaOf[x.kodlar[0]], cls = x.iyi === 'olumlu' ? ' is-ok' : x.iyi === 'olumsuz' ? ' is-bad' : '';
      var q = { g: x.kodlar[0] }; if (idx != null) q.il = VK.iller[idx].slug;
      return '<article class="vk-ins' + cls + '"' + (!cls && t ? ' style="--c:' + t.renk + '"' : '') + '><span class="vk-ins__tag">' + (TAG[x.tur] || 'Bulgu') + (t ? ', ' + esc(t.ad) : '') + '</span>' +
        '<h3>' + esc(x.baslik) + '</h3><p>' + esc(x.metin) + '</p>' + (t ? '<a href="#/tema/' + t.slug + '?' + new URLSearchParams(q) + '" data-track="Bulgu: haritada gör">Haritada gör</a>' : '') + '</article>';
    }).join('');
  }

  /* ------------------------------------------------------------------
     TEMA
     ------------------------------------------------------------------ */
  function curYears() { return VK.years(ST.ds, ST.g.kod); }
  function curYear() { var ys = curYears(); return ys[Math.max(0, Math.min(ST.yi, ys.length - 1))]; }

  function renderTema() {
    var t = ST.tema;
    $('h-tema').textContent = t.ad;
    $('tema-desc').textContent = t.aciklama || t.gs.length + ' gösterge';
    $('tema-ico').innerHTML = t.ikon;
    if ($('tema-rapor')) $('tema-rapor').href = '#/rapor/tema/' + t.slug;
    // Tema → alt başlık → gösterge: ortak açılır seçici
    var var_ = function (g) { return VK.years(ST.ds, g.kod).length > 0; };
    var cizSec = function () { secici($('ind-sec'), t.gs, ST.g.kod, function (k) { sec(ST.ds.byKod[k]); }, 'Tema göstergesi'); };
    var sec = function (g) {
      if (!g || !var_(g)) return;
      ST.g = g;
      var ys = curYears(), want = ys.indexOf(curYearPrev());
      ST.yi = want >= 0 ? want : ys.length - 1;
      cizSec(); updateTema(false);
    };
    cizSec();
    buildMap();
    updateTema(false);
  }
  function curYearPrev() { return ST.lastYear; }
  /* SGK sigortalılık türü kodlarını okunur yapar: "4a" → "4/a (hizmet akdiyle)" */
  function etiketGuzel(e) {
    var T = { '4a': '4/a (hizmet akdiyle)', '4b': '4/b (kendi adına)', '4c': '4/c (kamu)' };
    var x = String(e).trim(), k = x.toLowerCase().replace(/\s+/g, '');
    if (k === '4a,4b,4c') return 'Toplam (4/a + 4/b + 4/c)';
    return x.replace(/^(4[abc])(?=$|,)/i, function (m) { return T[m.toLowerCase()]; });
  }

  function updateTema(fromYear) {
    var g = ST.g, ys = curYears(), y = curYear(); ST.lastYear = y;
    $('year').max = Math.max(0, ys.length - 1); $('year').value = ST.yi; $('year').disabled = ys.length < 2; $('play').disabled = ys.length < 2;
    $('year-out').textContent = y || '—';
    var q = { g: g.kod, y: y }; if (ST.il != null) q.il = VK.iller[ST.il].slug; if (ST.grp) q.grp = ST.grp;
    setHash('tema/' + ST.tema.slug, q, true);
    var arr = VK.values(ST.ds, g.kod, y) || new Array(81).fill(null);
    ST.arr = arr; ST.rk = VK.ranks(arr, g.yon); ST.tr = VK.turkiye(ST.ds, g, y);
    ST.gset = grpSet(); $('tema-grp').value = ST.grp || '';
    ST.rkG = ST.gset ? VK.ranks(arr.map(function (v, i) { return ST.gset[i] ? v : null; }), g.yon) : null;
    colorMap();
    renderKpi();
    renderRank();
    renderStrip();
    if (!fromYear || !ST.playing) { renderTrend(); renderTable(); }
    else renderTable();
    if (!fromYear) {
      var kodlar = ST.tema.gs.map(function (x) { return x.kod; });
      var ins = (ST.il != null ? VK.insights(ST.ds, ST.il) : []).concat(VK.insights(ST.ds, null))
        .filter(function (x) { return x.kodlar.some(function (k) { return kodlar.indexOf(k) >= 0; }); });
      var seen = {}; ins = ins.filter(function (x) { if (seen[x.baslik]) return false; seen[x.baslik] = 1; return true; });
      renderInsights($('ins-tema'), ins.slice(0, 6), ST.il);
    }
  }

  /* Harita */
  function buildMap() {
    if (ST.mapBuilt) return;
    var m = ST.map;
    $('map').innerHTML = '<svg viewBox="' + m.viewBox + '" role="img" aria-label="Türkiye il haritası"><defs><pattern id="vk-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="' + cssv('--soft') + '"/><line x1="0" y1="0" x2="0" y2="5" stroke="' + cssv('--rule') + '" stroke-width="2"/></pattern></defs>' +
      m.iller.map(function (il, i) { return '<path d="' + il.d + '" data-i="' + i + '" tabindex="-1"/>'; }).join('') + '</svg>';
    var svg = $('map').firstChild;
    svg.addEventListener('mousemove', function (e) { var p = e.target.closest('path[data-i]'); if (p) { ST.tipLock = true; showTip(ilTip(+p.dataset.i), e.clientX, e.clientY); } });
    svg.addEventListener('mouseleave', function () { ST.tipLock = false; hideTip(); });
    svg.addEventListener('click', function (e) { var p = e.target.closest('path[data-i]'); if (p) { selectIl(+p.dataset.i); popIl(+p.dataset.i, e); } });
    ST.mapBuilt = true;
  }
  function grpSet() {
    if (!ST.grp) return null;
    var c = ST.grp.indexOf(':'), key = ST.grp.slice(0, c), val = ST.grp.slice(c + 1);
    var k = VK.kategoriler(ST.ds, 'il').filter(function (x) { return x.key === key; })[0]; if (!k) { ST.grp = null; return null; }
    var o = {}, n = 0; VK.iller.forEach(function (_, i) { if (k.deger(i) === val) { o[i] = true; n++; } });
    if (!n) { ST.grp = null; return null; }
    o._ad = val; o._n = n; return o;
  }
  function ilTip(i) {
    var g = ST.g, v = ST.arr[i], r = ST.rk.r[i];
    if (ST.rkG && ST.rkG.r[i]) return ilTip0(i) + '<br><span>' + esc(ST.gset._ad) + ' içinde ' + ST.rkG.r[i] + '/' + ST.rkG.n + '</span>';
    return ilTip0(i);
  }
  function ilTip0(i) {
    var g = ST.g, v = ST.arr[i], r = ST.rk.r[i];
    var dif = ST.tr && v != null && ST.tr.v != null && !g.toplanabilir ? trKarsi(v, ST.tr.v, g) : null;
    var share = ST.tr && v != null && g.toplanabilir && ST.tr.v ? v / ST.tr.v * 100 : null;
    return '<b>' + esc(VK.iller[i].ad) + '</b><span>' + esc(g.ad) + ': ' + VK.fmt(v, g) + esc(unit(g)) + '</span>' +
      (r ? '<br><span>' + ST.rk.n + ' il içinde ' + r + '. sırada</span>' : '') +
      (dif != null ? '<br><span>' + esc(dif) + '</span>' : '') +
      (share != null ? '<br><span>Türkiye toplamının ' + VK.pctEk(share, 1) + '</span>' : '');
  }
  function breaks(arr) {
    var v = arr.filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
    if (!v.length) return [];
    var b = [];
    for (var k = 1; k < 5; k++) { var i = (v.length - 1) * k / 5, lo = Math.floor(i); b.push(v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo)); }
    return b;
  }
  function klass(v, br) { if (v == null) return -1; var k = 0; while (k < br.length && v > br[k]) k++; return k; }
  // eksi ve artı değerlerin bir arada olduğu göstergeler (net göç, büyümeye katkı): sıfır ortada, iki renkli ölçek
  // eksiler ve artılar kendi içinde ortancadan ikiye bölünür; tam sıfır gri
  function ikiYonlu(arr) {
    var st = VK.stats(arr); if (!st || !(st.min < 0 && st.max > 0)) return null;
    var med = function (l) { l.sort(function (a, b) { return a - b; }); var n = l.length; return n % 2 ? l[(n - 1) / 2] : (l[n / 2 - 1] + l[n / 2]) / 2; };
    var neg = arr.filter(function (x) { return x != null && x < 0; }), pos = arr.filter(function (x) { return x != null && x > 0; });
    var mN = med(neg.slice()), mP = med(pos.slice()), R = ramp('#c0392b'), B = ramp('#2a78d6');
    return {
      cols: [R[4], R[2], isDark() ? '#3a3f4b' : '#e4e6eb', B[2], B[4]],
      k: function (v) { return v == null ? -1 : v < 0 ? (v <= mN ? 0 : 1) : v === 0 ? 2 : (v < mP ? 3 : 4); },
      edges: [[st.min, mN], [mN, 0], [0, 0], [0, mP], [mP, st.max]], sifir: arr.some(function (x) { return x === 0; })
    };
  }
  function colorMap() {
    var iy = ikiYonlu(ST.arr), cols = iy ? iy.cols : ramp(ST.tema.renk), br = breaks(ST.arr), g = ST.g;
    var kf = iy ? iy.k : function (v) { return klass(v, br); };
    ST.cols = cols; ST.br = br; ST.kf = kf;
    $('map').querySelectorAll('path[data-i]').forEach(function (p) {
      var i = +p.dataset.i, k = kf(ST.arr[i]);
      p.style.fill = k < 0 ? '' : cols[k];
      p.classList.toggle('is-na', k < 0);
      p.classList.toggle('is-sel', i === ST.il);
      p.classList.toggle('is-dim', !!ST.gset && !ST.gset[i]);
    });
    var sel = $('map').querySelector('path.is-sel'); if (sel) sel.parentNode.appendChild(sel);
    $('map-title').textContent = g.ad;
    $('map-meta').innerHTML = esc(curYear() + (g.birim ? ', ' + g.birim : '')) + '. ' + kaynakLink(g) + eskiNot(g);
    document.querySelectorAll('[data-kaynak="tema"]').forEach(function (p) { p.innerHTML = kaynakLink(g); });
    var st = VK.stats(ST.arr), edges = st ? [st.min].concat(br, [st.max]) : [];
    $('legend').innerHTML = st && iy ? cols.map(function (c, k) {
        if (k === 2 && !iy.sifir) return '';
        var e = iy.edges[k]; return '<span><i style="background:' + c + '"></i>' + (k === 2 ? '0' : VK.fmt(e[0], g, true) + ' – ' + VK.fmt(e[1], g, true)) + '</span>';
      }).join('') + (ST.arr.some(function (x) { return x == null; }) ? '<span><i class="na"></i>Veri yok</span>' : '') :
      st ? cols.map(function (c, k) { return '<span><i style="background:' + c + '"></i>' + VK.fmt(edges[k], g, true) + '–' + VK.fmt(edges[k + 1], g, true) + '</span>'; }).join('') +
      (ST.arr.some(function (x) { return x == null; }) ? '<span><i class="na"></i>Veri yok</span>' : '') : '<span>Bu yıl için veri yok</span>';
    // 3B
    var is3d = ST.mode === '3d';
    $('map').hidden = is3d; $('map3d').hidden = !is3d;
    if (is3d) update3d();
  }

  /* 3B harita (three.js, ilk kullanımda yüklenir) */
  function update3d() {
    var payload = function () {
      var st = VK.stats(ST.arr);
      return {
        heights: ST.arr.map(function (v) { return v == null || !st ? 0 : (st.max === st.min ? 0.5 : (v - Math.min(0, st.min)) / (st.max - Math.min(0, st.min))); }),
        colors: ST.arr.map(function (v) { var k = ST.kf ? ST.kf(v) : klass(v, ST.br); return k < 0 ? cssv('--soft') : ST.cols[k]; }),
        sel: ST.il, dark: isDark(), bg: cssv('--surface')
      };
    };
    if (ST.three) { ST.three.update(payload()); return; }
    if (ST.threeLoading) return;
    ST.threeLoading = true;
    var host = $('map3d');
    var load = document.createElement('p'); load.className = 'vk-meta'; load.textContent = '3B harita yükleniyor…'; load.style.padding = '1rem'; host.appendChild(load);
    import('./vk3d.js').then(function (mod) {
      load.remove();
      ST.three = mod.create(host, ST.map, {
        onHover: function (i, x, y) { if (i == null) { ST.tipLock = false; hideTip(); } else { ST.tipLock = true; showTip(ilTip(i), x, y); } },
        onClick: function (i) { selectIl(i); }
      });
      ST.three.update(payload());
    }).catch(function (e) {
      load.textContent = '3B görünüm bu tarayıcıda açılamadı (WebGL desteği gerekli).';
      console.warn(e);
    });
  }

  function selectIl(i) {
    ST.il = i;
    if (ST.view === 'tema') { updateTema(false); }
    else if (ST.view === 'iliski') renderIliski();
  }

  function renderKpi() {
    var g = ST.g, s = trSeries(g), y = curYear(), i = s.ys.indexOf(y), v = s.vals[i], prev = i > 0 ? s.vals[i - 1] : null, first = s.vals.filter(function (x) { return x != null; })[0];
    var chg = prev != null && v != null && prev ? (v - prev) / Math.abs(prev) * 100 : null;
    var good = chg == null || !g.yon || g.yon === 'notr' ? '' : ((g.yon === 'yuksek_iyi') === (chg > 0) ? 'up' : 'down');
    var lt = (ST.tr && ST.tr.tur === 'ortalama') ? 'Türkiye (il ortalaması), ' : (ST.tr && ST.tr.tur === 'toplam' ? 'Türkiye (81 il toplamı), ' : 'Türkiye, ');
    $('tr-kpi').innerHTML = '<p class="vk-kpi__l">' + lt + y + '</p><p class="vk-kpi__v">' + VK.fmt(v, g) + '</p><p class="vk-kpi__u">' + esc(g.birim || '') + '</p>' +
      (chg != null && isFinite(chg) ? '<span class="vk-kpi__chg ' + good + '">' + pctf(chg) + ' önceki yıla göre</span>' : '') +
      spark(s.vals, ST.tema.renk, 300, 56) + kirilmaNotu(g);
  }
  function kirilmaNotu(g) { var t = VK.kirilmaMetni(VK.kirilmalar(ST.ds, g.kod)); return t ? '<p class="vk-kirilma" role="note">' + esc(t) + '</p>' : ''; }

  function renderRank() {
    var g = ST.g, arr = ST.arr, idx = [], RK = ST.rkG || ST.rk;
    arr.forEach(function (v, i) { if (v != null && (!ST.gset || ST.gset[i])) idx.push(i); });
    idx.sort(function (a, b) { return RK.r[a] - RK.r[b]; });
    var list = ST.dir === 'top' ? idx.slice(0, 10) : idx.slice(-10).reverse();
    var mx = Math.max.apply(null, idx.map(function (i) { return Math.abs(arr[i]); })) || 1;
    var html = list.map(function (i) {
      return '<li data-i="' + i + '" class="' + (i === ST.il ? 'is-sel' : '') + '" data-track="Sıralama: ' + esc(VK.iller[i].ad) + '"><span class="n">' + RK.r[i] + '</span><span class="a">' + esc(VK.iller[i].ad) + '</span><span class="v">' + VK.fmt(arr[i], g, true) + '</span><span class="b"><i style="width:' + (Math.abs(arr[i]) / mx * 100).toFixed(1) + '%"></i></span></li>';
    }).join('');
    if (ST.il != null && list.indexOf(ST.il) < 0 && arr[ST.il] != null && RK.r[ST.il]) {
      var i = ST.il;
      html += '<li data-i="' + i + '" class="is-sel"><span class="n">' + RK.r[i] + '</span><span class="a">' + esc(VK.iller[i].ad) + '</span><span class="v">' + VK.fmt(arr[i], g, true) + '</span><span class="b"><i style="width:' + (Math.abs(arr[i]) / mx * 100).toFixed(1) + '%"></i></span></li>';
    }
    $('rank').innerHTML = (ST.gset ? '<li class="vk-rank__grp">' + esc(ST.gset._ad) + ' (' + ST.gset._n + ' il)</li>' : '') + (html || '<li class="vk-none">Veri yok</li>');
  }

  /* Dağılım şeridi: 81 nokta, çakışanlar dikeyde yayılır */
  function renderStrip() {
    var g = ST.g, arr = ST.arr, st = VK.stats(arr), el = $('strip');
    if (!st) { el.innerHTML = '<p class="vk-none">Bu yıl için veri yok.</p>'; return; }
    var W = 560, H = 150, m = { l: 14, r: 14, t: 18, b: 30 }, mid = (H - m.b + m.t) / 2;
    // Çok çarpık dağılımda (ör. İstanbul diğer illerin onlarca katıysa) logaritmik eksen
    var log = st.min > 0 && st.q3 > 0 && st.max / st.q3 > 8, ticks, lo, hi, X;
    if (log) {
      var e0 = Math.floor(Math.log10(st.min)), e1 = Math.ceil(Math.log10(st.max));
      ticks = []; for (var e = e0; e <= e1; e++) [1, 2, 5].forEach(function (k) { var t = k * Math.pow(10, e); if (t >= st.min / 1.0001 && t <= st.max * 1.0001) ticks.push(t); });
      if (ticks.length > 6) ticks = ticks.filter(function (t) { return String(t).charAt(0) === '1'; });
      if (ticks.length < 2) ticks = [st.min, st.max];
      lo = Math.log10(st.min); hi = Math.log10(st.max);
      X = function (v) { return m.l + (Math.log10(v) - lo) / (hi - lo || 1) * (W - m.l - m.r); };
    } else {
      ticks = niceTicks(st.min, st.max, 5); lo = Math.min(ticks[0], st.min); hi = Math.max(ticks[ticks.length - 1], st.max);
      X = function (v) { return m.l + (v - lo) / (hi - lo || 1) * (W - m.l - m.r); };
    }
    var pts = [];
    arr.forEach(function (v, i) { if (v != null) pts.push({ i: i, x: X(v) }); });
    pts.sort(function (a, b) { return a.x - b.x; });
    // Noktalar bant içinde kalacak şekilde dizilir; sığmazsa nokta küçülür, en sonda üst üste biner
    var R, band = (H - m.t - m.b) / 2;
    [5.2, 4.4, 3.6, 3, 2.5].some(function (r) {
      R = r; var placed = [], tasti = false, satir = Math.max(1, Math.floor((band - r) / (r * 1.9)));
      pts.forEach(function (p) {
        var k = 0, dy = 0, ok = false;
        for (; k <= satir * 2; k++) {
          dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (r * 1.9);
          var y = mid + dy;
          if (placed.every(function (q) { return Math.abs(q.x - p.x) >= r * 2 || Math.hypot(q.x - p.x, q.y - y) >= r * 2; })) { ok = true; break; }
        }
        if (!ok) { tasti = true; dy = ((placed.length % (satir * 2 + 1)) - satir) * (r * 1.9); }
        p.y = mid + dy; placed.push(p);
      });
      return !tasti;
    });
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="81 ilin dağılımı">';
    s += '<rect x="' + X(st.q1) + '" y="' + m.t + '" width="' + Math.max(1, X(st.q3) - X(st.q1)) + '" height="' + (H - m.t - m.b) + '" fill="' + cssv('--soft') + '" rx="8"/>';
    s += '<line class="vk-ax" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + (H - m.b) + '" y2="' + (H - m.b) + '"/>';
    s += ticks.map(function (t) { return '<text class="vk-tick" x="' + X(t) + '" y="' + (H - m.b + 16) + '" text-anchor="middle">' + VK.fmt(t, g, true) + '</text>'; }).join('');
    if (log) s += '<text class="vk-tick" x="' + (W - m.r) + '" y="' + (m.t - 6) + '" text-anchor="end">logaritmik ölçek</text>';
    if (ST.tr && !g.toplanabilir && ST.tr.v > 0) s += '<line x1="' + X(ST.tr.v) + '" x2="' + X(ST.tr.v) + '" y1="' + (m.t - 6) + '" y2="' + (H - m.b) + '" stroke="' + cssv('--ink') + '" stroke-width="2"/><text class="vk-lab" x="' + X(ST.tr.v) + '" y="' + (m.t - 9) + '" text-anchor="middle">Türkiye</text>';
    pts.forEach(function (p) {
      s += '<circle class="vk-dotp' + (p.i === ST.il ? ' is-sel' : '') + (ST.gset && !ST.gset[p.i] && p.i !== ST.il ? ' is-dim' : '') + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (p.i === ST.il ? 7 : R) + '" data-i="' + p.i + '" data-tip="' + esc(ilTip(p.i)) + '"/>';
    });
    el.innerHTML = s + '</svg>';
    el.firstChild.onclick = function (e) { var c = e.target.closest('[data-i]'); if (c) selectIl(+c.dataset.i); };
  }

  function bolgeOrt(g, idx) {
    var b = VK.iller[idx].bolge, ys = VK.years(ST.ds, g.kod);
    return ys.map(function (y) {
      var a = VK.values(ST.ds, g.kod, y), s = 0, n = 0;
      VK.iller.forEach(function (il, i) { if (il.bolge === b && a && a[i] != null) { s += a[i]; n++; } });
      return n ? s / n : null;
    });
  }
  function renderTrend() {
    var g = ST.g, tr = trSeries(g), series = [];
    if (!g.toplanabilir || ST.il == null) series.push({ ad: trLabel(VK.turkiye(ST.ds, g, tr.ys[tr.ys.length - 1])), renk: cssv('--ink'), vals: tr.vals });
    if (ST.il != null) {
      var il = VK.iller[ST.il];
      series.push({ ad: il.ad, renk: cssv('--wine'), vals: ilSeries(g, ST.il).vals });
      series.push({ ad: il.bolge + ' ortalaması', renk: ST.tema.renk, dash: true, vals: bolgeOrt(g, ST.il) });
    }
    if (ST.gset) series.push({ ad: ST.gset._ad + ' ortalaması', renk: cssv('--ink-2'), dash: true, vals: tr.ys.map(function (y) { var a = VK.values(ST.ds, g.kod, y); var st = a ? VK.stats(a.filter(function (v, i) { return ST.gset[i]; })) : null; return st ? st.mean : null; }) });
    $('trend-title').innerHTML = esc(g.ad) + (ST.il != null ? ', ' + esc(VK.iller[ST.il].ad) + ' <a class="link" href="#/il/' + VK.iller[ST.il].slug + '" style="font-size:.82rem;margin-left:.4rem" data-track="İl profiline git">İl profili</a>' : '');
    lineChart($('trend'), $('trend-keys'), tr.ys, series, g);
  }

  function tableRows() {
    var g = ST.g, ys = curYears(), y = curYear(), y0 = ys[0], a0 = VK.values(ST.ds, g.kod, y0);
    return VK.iller.map(function (il, i) {
      var v = ST.arr[i], d = ST.tr && !g.toplanabilir && yuzdeAnlamli(v, ST.tr.v) ? (v - ST.tr.v) / ST.tr.v * 100 : null;
      var ch = y0 !== y && a0 && yuzdeAnlamli(v, a0[i]) ? (v - a0[i]) / a0[i] * 100 : null;
      return { i: i, sira: (ST.rkG || ST.rk).r[i], il: il.ad, bolge: il.bolge, deger: v, tr: d, degisim: ch };
    }).filter(function (r) { return !ST.gset || ST.gset[r.i]; });
  }
  function renderTable() {
    var g = ST.g, rows = tableRows(), ys = curYears(), k = ST.sort.k, asc = ST.sort.asc;
    rows.sort(function (a, b) {
      var x = a[k], y = b[k];
      if (x == null) return 1; if (y == null) return -1;
      return (typeof x === 'string' ? x.localeCompare(y, 'tr') : x - y) * (asc ? 1 : -1);
    });
    var cols = [['sira', 'Sıra', 1], ['il', 'İl'], ['bolge', 'Bölge'], ['deger', esc(g.ad) + ' (' + curYear() + ')', 1]];
    if (!g.toplanabilir) cols.push(['tr', 'Türkiye\'ye göre', 1]);
    if (ys.length > 1) cols.push(['degisim', yilBeri(ys[0]), 1]);
    // Renk yalnızca yönü tanımlı göstergelerde: olumlu kabul edilen yönde mavi, ters yönde turuncu (yargı çağrıştıran yeşil/kırmızı kullanılmaz)
    var cls = function (v) { if (v == null || !v || !g.yon || g.yon === 'notr') return ''; return ((g.yon === 'yuksek_iyi') === (v > 0)) ? ' vk-pos' : ' vk-neg'; };
    var html = '<thead><tr>' + cols.map(function (c) { return '<th data-k="' + c[0] + '"' + (c[2] ? ' class="num"' : '') + (k === c[0] ? ' aria-sort="' + (asc ? 'ascending' : 'descending') + '"' : '') + '>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>';
    html += rows.map(function (r) {
      return '<tr><td class="num">' + (r.sira || '—') + '</td><td><a href="#/il/' + VK.iller[r.i].slug + '">' + esc(r.il) + '</a></td><td>' + esc(r.bolge) + '</td><td class="num">' + VK.fmt(r.deger, g) + '</td>' +
        (!g.toplanabilir ? '<td class="num' + cls(r.tr) + '">' + (r.tr == null ? '—' : pctf(r.tr)) + '</td>' : '') +
        (ys.length > 1 ? '<td class="num' + cls(r.degisim) + '">' + (r.degisim == null ? '—' : pctf(r.degisim)) + '</td>' : '') + '</tr>';
    }).join('') + '</tbody>';
    $('table').innerHTML = html;
    $('table').querySelector('thead').onclick = function (e) {
      var th = e.target.closest('th'); if (!th) return;
      var nk = th.dataset.k; ST.sort = { k: nk, asc: ST.sort.k === nk ? !ST.sort.asc : (nk === 'sira' || nk === 'il' || nk === 'bolge') };
      renderTable();
    };
  }

  /* ------------------------------------------------------------------
     PDF RAPORLARI (vk-rapor.js modeli çizer) ve indirme sayacı
     ------------------------------------------------------------------ */
  var raporP = null;
  function raporYukle() { if (!raporP) raporP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'assets/vk-rapor.js?v=' + VKSURUM; s.onload = ok; s.onerror = function () { raporP = null; no(new Error('rapor')); }; document.head.appendChild(s); }); return raporP; }
  var VKSURUM = (function () { var s = document.querySelector('script[src*="vk.js"]'); var m = s && /v=(\d+)/.exec(s.src); return m ? m[1] : '1'; })();
  function olay(tur, etiket) { try { if (window.SiteTrack) window.SiteTrack.olay(tur, etiket, location.hash || '#/'); } catch (e) {} }
  function pdfIndir(btn, modelFn) {
    if (btn.disabled) return;
    var eski = btn.innerHTML; btn.disabled = true; btn.innerHTML = 'PDF hazırlanıyor…';
    raporYukle().then(function () { return Promise.resolve(modelFn()); }).then(function (M) {
      if (!M) throw new Error('bos');
      M.url = location.href.split('?')[0].replace(/\?.*$/, '') ;
      return kapakGorsel(M).then(function () { return window.VKRapor.indir(M); }).then(function () { olay('download', 'PDF: ' + M.tur + ' – ' + M.ad); });
    }).catch(function (e) { console.error(e); alert('PDF hazırlanamadı. Sayfayı yenileyip tekrar deneyin.'); })
      .then(function () { btn.disabled = false; btn.innerHTML = eski; });
  }
  /* İlçe görünümünde varsayılan gösterge: toplam nüfus (alt kırılımlar, ör. "belde ve köyler", il nüfusu sanılmasın) */
  function ilceNufusG(gs) {
    var k = VK.nufusKod({ ilce_gostergeler: gs }, 'ilce');
    return k ? gs.filter(function (x) { return x.kod === k; })[0] : null;
  }
  /* PDF kapakları için Türkiye haritası (rapor konusundaki il vurgulu) ve amblem PNG olarak hazırlanır */
  function pngYap(src, w, h, zemin) {
    return new Promise(function (ok) {
      var im = new Image(); im.onload = function () {
        try { var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); if (zemin) { x.fillStyle = zemin; x.fillRect(0, 0, w, h); } x.drawImage(im, 0, 0, w, h); ok(c.toDataURL('image/png')); } catch (e) { ok(null); }
      }; im.onerror = function () { ok(null); }; im.src = src;
    });
  }
  function kapakGorsel(M) {
    var m = ST.map, isler = [];
    if (m && m.viewBox) {
      var vb = m.viewBox.split(/[\s,]+/).map(Number), w = 1800, h = Math.round(w * vb[3] / vb[2]), renk = M.renk || '#9E1F3B', sec = {};
      ((M.harita || {}).sec || []).forEach(function (i) { sec[i] = 1; });
      var yol = m.iller.map(function (x, i) { var on = sec[i]; return '<path d="' + x.d + '" fill="' + (on ? renk : '#2a3463') + '" stroke="' + (on ? '#ffffff' : '#141a33') + '" stroke-width="' + (on ? 1.6 : 0.8) + '"/>'; });
      // seçili il en üstte çizilsin ki beyaz kenarı görünsün
      yol = yol.filter(function (_, i) { return !sec[i]; }).concat(yol.filter(function (_, i) { return sec[i]; }));
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + m.viewBox + '" width="' + w + '" height="' + h + '">' + yol.join('') + '</svg>';
      isler.push(pngYap('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), w, h, '#141a33').then(function (d) { if (d) M.kapakHarita = { src: d, w: w, h: h }; }));
    }
    isler.push(pngYap('assets/img/amblem-beyaz.webp', 256, 256).then(function (d) { if (d) M.amblem = d; }));
    return Promise.all(isler);
  }
  function dosyaAd(s) { return 'veri-koprusu-' + VK.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.pdf'; }
  function hucre(v, alt2) { return alt2 ? v + '\n' + alt2 : v; }
  function birimli(v, g) { return v == null ? '—' : VK.fmt(v, g, true) + (g.birim ? ' ' + g.birim : ''); }
  function pdfGrupla(gs, satir) {
    var out = [];
    hiyerarsi(gs).forEach(function (t) {
      var tRows = [];
      t.altlar.forEach(function (a) {
        var aRows = []; a.gs.forEach(function (g) { var r = satir(g, t); if (r) { r.renk = r.renk || t.renk; aRows.push(r); } });
        if (aRows.length && t.altlar.length > 1) tRows.push({ grup: a.ad, duzey: 2 });
        tRows = tRows.concat(aRows);
      });
      if (tRows.length) out.push({ grup: t.ad, renk: t.renk, duzey: 1 }); out = out.concat(tRows);
    });
    return out;
  }
  function egilimTablo(liste, kiyasAd) {
    var art = liste.filter(function (e) { return e.yillik > 0; }).sort(function (a, b) { return b.yillik - a.yillik; }).slice(0, 10);
    var az = liste.filter(function (e) { return e.yillik < 0; }).sort(function (a, b) { return a.yillik - b.yillik; }).slice(0, 10);
    if (!art.length && !az.length) return null;
    var sat = function (e) { var g = e.g, iyi = g.yon && g.yon !== 'notr' && (g.yon === 'yuksek_iyi') === (e.yillik > 0); return { h: [hucre(g.ad, g.birim || ''), e.y0 + '–' + e.y1, hucre(VK.fmt(e.v0, g, true) + ' → ' + VK.fmt(e.v1, g, true), ''), hucre(pctf(e.yillik), e.r2 < 0.4 ? 'dalgalı' : 'yılda'), e.tr != null ? hucre(pctf(e.tr), egilimKiyas(e.yillik, e.tr, kiyasAd)) : '—', ''], spark: e.vals, renk: katRenk(g.kategori), iyi: iyi ? [3] : [] }; };
    var satirlar = [];
    if (art.length) satirlar = satirlar.concat([{ grup: 'En hızlı artanlar', renk: '#1d5fb3', duzey: 1 }], art.map(sat));
    if (az.length) satirlar = satirlar.concat([{ grup: 'En hızlı azalanlar', renk: '#a8530b', duzey: 1 }], az.map(sat));
    return { baslik: 'Artış ve azalış eğilimleri (son 10 yıl)', aciklama: 'Yıllık ortalama değişim, dönemdeki bütün yıllara uydurulan eğilim çizgisinden hesaplanır. "Dalgalı" yıllar arasında düzensiz seyreden, eğilimi zayıf göstergeleri işaretler. Mavi, yönü tanımlı göstergelerde olumlu kabul edilen yöndeki değişimi; turuncu ters yöndeki değişimi gösterir.',
      kolonlar: [{ b: 'Gösterge', hiza: 'sol' }, { b: 'Dönem', gen: 20 }, { b: 'İlk → son', gen: 34 }, { b: 'Yıllık değişim', gen: 22 }, { b: kiyasAd + ' (yıllık)', gen: 24 }, { b: 'Eğilim', gen: 20, spark: true }], satirlar: satirlar };
  }
  /* İl raporu: temel göstergelerin son 6 yıldaki değerleri (her temadan en fazla 2 gösterge) */
  function zamanTablo(idx) {
    var ds = ST.ds, son = 0, adaylar = [];
    hiyerarsi(ds.gostergeler.filter(function (g) { return !/_sira$|_kademe$/.test(g.kod); })).forEach(function (t) {
      var sec = [];
      t.altlar.forEach(function (a) { a.gs.forEach(function (g) {
        var ys = VK.years(ds, g.kod).filter(function (y) { var a2 = VK.values(ds, g.kod, y); return a2 && a2[idx] != null; });
        if (ys.length < 5) return;
        var sonDeg = ys.slice(-3).map(function (y) { return VK.values(ds, g.kod, y)[idx]; });
        if (sonDeg.every(function (x) { return !x; })) return;   // son yıllarda hep sıfır: tabloda bilgi vermez
        sec.push({ g: g, ys: ys, p: (g.kod === ilNufusKod() ? 10 : 0) + (g.yon && g.yon !== 'notr' ? 3 : 0) + (g.toplanabilir ? 0 : 1) + Math.min(ys.length, 15) / 15 -
          (/ – /.test(g.ad) ? 1 : 0) - (/\((4a|4b|4c|dosya|haksahibi|tarım|tarim)/i.test(g.ad) ? 2 : 0) });
      }); });
      sec.sort(function (a, b) { return b.p - a.p; }).slice(0, 2).forEach(function (o) { o.t = t; adaylar.push(o); });
    });
    if (!adaylar.length) return null;
    // tablonun son yılı: seçilen göstergelerin en az yarısında verisi olan en son yıl
    var sayac = {}; adaylar.forEach(function (o) { o.ys.forEach(function (y) { sayac[y] = (sayac[y] || 0) + 1; }); });
    Object.keys(sayac).forEach(function (y) { if (sayac[y] >= adaylar.length / 2) son = Math.max(son, +y); });
    var yillar = []; for (var y = son - 5; y <= son; y++) yillar.push(y);
    var satirlar = [], tOnce = null;
    adaylar.forEach(function (o) {
      var g = o.g, v = yillar.map(function (y) { var a = VK.values(ds, g.kod, y); return a ? a[idx] : null; });
      if (v.filter(function (x) { return x != null; }).length < 3) return;
      if (o.t !== tOnce) { satirlar.push({ grup: o.t.ad, renk: o.t.renk, duzey: 1 }); tOnce = o.t; }
      var ilk = null, sonv = null, yi = null, ys2 = null; v.forEach(function (x, i) { if (x != null) { if (ilk == null) { ilk = x; yi = yillar[i]; } sonv = x; ys2 = yillar[i]; } });
      satirlar.push({ h: [hucre(g.ad, g.birim || '')].concat(v.map(function (x) { return x == null ? '—' : VK.fmt(x, g, true); }), [ilk != null && yi !== ys2 ? hucre(farkMetin(sonv, ilk, g), yi + '–' + ys2) : '—']), spark: v });
    });
    if (!satirlar.length) return null;
    return { baslik: 'Yıllara göre temel göstergeler (' + yillar[0] + '–' + son + ')', aciklama: 'Her temadan en fazla iki gösterge, ilin ' + yillar[0] + '–' + son + ' dönemindeki değerleriyle. Büyük sayılar "bin", "milyon" ve "milyar" olarak kısaltılmıştır (ör. 1,11 milyon = 1.110.000). "—" o yıl veri bulunmadığını gösterir.',
      kolonlar: [{ b: 'Gösterge', hiza: 'sol' }].concat(yillar.map(function (y) { return { b: String(y), gen: 17 }; }), [{ b: 'Değişim', gen: 22 }]), satirlar: satirlar };
  }
  function raporIl(idx) {
    var ds = ST.ds, il = VK.iller[idx], o = ilSayilar(idx);
    var satirlar = pdfGrupla(ds.gostergeler, function (g) {
      var ys = VK.years(ds, g.kod); if (!ys.length) return null;
      var y = ys[ys.length - 1], arr = VK.values(ds, g.kod, y) || [], v = arr[idx]; if (v == null) return null;
      var rk = VK.ranks(arr, g.yon), tr = VK.turkiye(ds, g, y), y0 = ys[0], a0 = (VK.values(ds, g.kod, y0) || [])[idx];
      var trTxt = !tr || tr.v == null ? '—' : g.toplanabilir && tr.v ? hucre('%' + nf(v / tr.v * 100, 2) + ' pay', 'TR ' + VK.fmt(tr.v, g, true)) : hucre(VK.fmt(tr.v, g, true), trKarsi(v, tr.v, g).replace('Türkiye\'ye göre ', 'fark '));
      return { h: [hucre(g.ad, g.birim || ''), y, VK.fmt(v, g, true), rk.r[idx] ? rk.r[idx] + ' / ' + rk.n : '—', trTxt, a0 != null && y0 !== y ? hucre(farkMetin(v, a0, g), yilBeri(y0)) : '—', ''], spark: ilSeries(g, idx).vals };
    });
    var ozet = [['Bölge', il.bolge], ['İlçe sayısı', String(o.ilceN || '—')]];
    if (o.nufus) ozet.unshift(['Nüfus (' + o.nufus.y + ')', VK.fmt(o.nufus.v, { ondalik: 0 }), '81 il içinde ' + o.nufus.r + '. sırada']);
    if (o.alan) ozet.push(['Yüzölçümü', nf(o.alan, 0) + ' km²']);
    var M = { tur: 'İl raporu', ad: il.ad, harita: { sec: [idx] }, alt: il.bolge + ' Bölgesi · ' + satirlar.filter(function (r) { return r.h; }).length + ' gösterge, tema ve alt başlıklara göre', ozet: ozet, dosya: dosyaAd(il.ad + '-il-raporu'),
      notlar: ['Her gösterge son yılıyla verilmiştir. "Türkiye\'de sıra" 81 il içindeki sıradır; yönü olmayan göstergelerde büyükten küçüğe sıralanır. Toplanabilir göstergelerde ilin Türkiye toplamındaki payı, diğerlerinde Türkiye değeri ve fark gösterilir.'],
      kaynak: 'TÜİK, SGK, BDDK, YÖK, MEB, İŞKUR, TİM, TOBB, Kültür ve Turizm Bakanlığı, AFAD',
      tablolar: [{ baslik: 'Göstergeler', kolonlar: [{ b: 'Gösterge', hiza: 'sol' }, { b: 'Yıl', gen: 12 }, { b: 'Değer', gen: 26 }, { b: 'Türkiye\'de sıra', gen: 22 }, { b: 'Türkiye', gen: 28 }, { b: 'Değişim', gen: 22 }, { b: 'Eğilim', gen: 20, spark: true }], satirlar: satirlar }] };
    var eg = egilimTablo(egilimListe(ds.gostergeler.filter(function (g) { return !g.turetilmis || g.yon; }), function (g) { return ilSeries(g, idx); }, function (g) { return trSeries(g); }, 10), 'Türkiye');
    if (eg) M.tablolar.unshift(eg);
    var zt = zamanTablo(idx); if (zt) M.tablolar.unshift(zt);
    // Tarım ve hayvancılık ayrıntısı (varsa)
    return Promise.all([loadTarimKat(), loadTarim(il.kod)]).then(function (r) {
      var t = tarimTablo(r[0], r[1] && r[1].il, r[1] && r[1].yil); if (t) M.tablolar.push(t); return M;
    }, function () { return M; });
  }
  function tarimTablo(kat, deg, yil) {
    if (!kat || !deg) return null;
    var rows = Object.keys(deg).map(function (i) { return { x: kat.kodlar[+i], v: deg[i] }; }).filter(function (r) { return r.x && r.v > 0; });
    if (!rows.length) return null;
    var sira = ['H', 'TR', 'BD', 'A', 'AL', 'T', 'M', 'S'], satirlar = [];
    sira.forEach(function (gr) {
      var g = rows.filter(function (r) { return r.x.g === gr; }).sort(function (a, b) { return b.v - a.v; }); if (!g.length) return;
      if (gr === 'BD' || (gr === 'A' && rows.some(function (r) { return r.x.g === 'TR' || r.x.g === 'BD'; }))) { /* aynı grup başlığı altında devam */ } else satirlar.push({ grup: kat.gruplar[gr], renk: '#6b8e23', duzey: 1 });
      g.slice(0, gr === 'A' ? 15 : 40).forEach(function (r) { satirlar.push({ h: [r.x.a, r.v >= 1e4 ? hucre(VK.okunur(r.v), nf(r.v, 0)) : nf(r.v, 0), r.x.b] }); });
    });
    return { baslik: 'Tarım ve hayvancılık ayrıntısı (' + yil + ')', aciklama: 'TÜİK hayvancılık, bitkisel üretim ve tarımsal alet-makine istatistikleri (MEDAS). Ürünler üretim miktarına göre sıralıdır.', kolonlar: [{ b: 'Kalem', hiza: 'sol' }, { b: 'Değer', gen: 34 }, { b: 'Birim', gen: 22 }], satirlar: satirlar };
  }
  function raporIlce(x) {
    var il = VK.byKod[x.plaka];
    return loadDetay(x.plaka).then(function (det) {
      if (!det) return null;
      var o = ilceSayilar(x, det), gs = ST.ds.ilce_gostergeler;
      var satirlar = pdfGrupla(gs, function (g) {
        var ys = VK.ilceYears(det, g.kod), y = ys[ys.length - 1], m = VK.ilceVals(det, g.kod, y) || {}, v = m[x.kod]; if (v == null) return null;
        var rk = VK.ilceRanks(m, g.yon), tr = VK.ilceTrSira(det, g.kod, x.kod), m0 = VK.ilceVals(det, g.kod, ys[0]) || {};
        return { h: [hucre(g.ad, g.birim || ''), y, VK.fmt(v, g, true), rk.r[x.kod] ? rk.r[x.kod] + ' / ' + rk.n : '—', tr ? hucre(tr.r + ' / ' + tr.n, tr.y !== +y ? String(tr.y) : '') : '—', ys.length > 1 && m0[x.kod] != null ? hucre(farkMetin(v, m0[x.kod], g), yilBeri(ys[0])) : '—', ''],
          spark: ys.map(function (yy) { return (VK.ilceVals(det, g.kod, yy) || {})[x.kod]; }) };
      });
      var koyN = (det.koyler || []).filter(function (k) { return k.ilce === x.kod; }).length;
      var ozet = [['İl', il.ad], ['Bölge', il.bolge]];
      if (o.nufus) ozet.unshift(['Nüfus (' + o.nufus.y + ')', VK.fmt(o.nufus.v, { ondalik: 0 }), il.ad + ' ilçeleri içinde ' + o.nufus.r + '. sırada']);
      if (o.alan) ozet.push(['Yüzölçümü', nf(o.alan, 0) + ' km²']);
      if (koyN) ozet.push(['Köy sayısı', String(koyN)]);
      var M = { tur: 'İlçe raporu', ad: ilceAdi(x), harita: { sec: [VK.iller.indexOf(il)] }, alt: il.ad + ' ili, ' + il.bolge + ' Bölgesi · ' + satirlar.filter(function (r) { return r.h; }).length + ' gösterge', ozet: ozet, dosya: dosyaAd(il.ad + '-' + x.ad + '-ilce-raporu'),
        notlar: ['"İl içinde sıra" ilçenin ' + il.ad + ' ilçeleri, "Türkiye\'de sıra" Türkiye\'deki bütün ilçeler içindeki sırasıdır. Yönü olmayan göstergelerde büyükten küçüğe sıralanır.'],
        kaynak: 'TÜİK, YÖK, Kültür ve Turizm Bakanlığı, AFAD',
        tablolar: [{ baslik: 'Göstergeler', kolonlar: [{ b: 'Gösterge', hiza: 'sol' }, { b: 'Yıl', gen: 12 }, { b: 'Değer', gen: 26 }, { b: 'İl içinde sıra', gen: 22 }, { b: 'Türkiye\'de sıra', gen: 24 }, { b: 'Değişim', gen: 22 }, { b: 'Eğilim', gen: 20, spark: true }], satirlar: satirlar }] };
      var eg = egilimTablo(egilimListe(gs, function (g) { var ys = VK.ilceYears(det, g.kod); return { ys: ys, vals: ys.map(function (y) { return (VK.ilceVals(det, g.kod, y) || {})[x.kod]; }) }; }, null, 10), il.ad);
      if (eg) M.tablolar.unshift(eg);
      return Promise.all([loadTarimKat(), loadTarim(x.plaka)]).then(function (r) {
        var t = tarimTablo(r[0], r[1] && (r[1].ilce || {})[String(x.kod)], r[1] && r[1].yil); if (t) M.tablolar.push(t); return M;
      }, function () { return M; });
    });
  }
  function raporKars() {
    var K = ST.K, lvl = K.lvl, items = K.items; if (!items.length) return null;
    var gs = kGsF(), adlar = items.map(function (x) { return kName(lvl, x.id); });
    var satirlar = pdfGrupla(gs, function (g) {
      var ys = kYears(g), y = ys[ys.length - 1], vals = items.map(function (x) { return kVal(x.id, g, y); });
      var nn = vals.filter(function (v) { return v != null; }); if (!nn.length) return null;
      var dir = g.yon === 'dusuk_iyi' ? -1 : g.yon === 'yuksek_iyi' ? 1 : 0, best = dir && nn.length > 1 ? (dir > 0 ? Math.max : Math.min).apply(null, nn) : null, iyi = [];
      var h = [hucre(g.ad, y + (g.birim ? ' · ' + g.birim : ''))].concat(items.map(function (x, i) {
        var v = vals[i]; if (v == null) return '—';
        if (best != null && v === best) iyi.push(i + 1);
        var rk = kRank(x.id, g, y), tr = null;
        if (lvl === 'ilce' && !isGrp(x.id)) { var t2 = VK.ilceTrSira(ST.kdets[VK.ilceByKod[x.id].plaka], g.kod, x.id); if (t2 && t2.y === +y) tr = t2; }
        return hucre(VK.fmt(v, g, true), [rk ? (lvl === 'ilce' ? 'İl ' : 'Sıra ') + rk.r + '/' + rk.n : '', tr ? 'TR ' + tr.r + '/' + tr.n : ''].filter(Boolean).join(' · '));
      }));
      if (lvl === 'il') { var tr = VK.turkiye(ST.ds, g, y); h.push(tr ? VK.fmt(tr.v, g, true) : '—'); }
      return { h: h, iyi: iyi };
    });
    var kol = [{ b: 'Gösterge', hiza: 'sol', gen: items.length > 3 ? 70 : 62 }].concat(adlar.map(function (a) { return { b: a }; }));
    if (lvl === 'il') kol.push({ b: 'Türkiye', gen: 26 });
    var ozet = items.map(function (x, i) {
      if (lvl === 'il' && !isGrp(x.id)) { var o = ilSayilar(x.id); return [adlar[i], o.nufus ? VK.fmt(o.nufus.v, { ondalik: 0 }) + ' kişi' : VK.iller[x.id].bolge, VK.iller[x.id].bolge + ' Bölgesi']; }
      if (lvl === 'ilce' && !isGrp(x.id)) { var z = VK.ilceByKod[x.id], d = ST.kdets[z.plaka], oo = ilceSayilar(z, d); return [adlar[i], oo.nufus ? VK.fmt(oo.nufus.v, { ondalik: 0 }) + ' kişi' : VK.byKod[z.plaka].ad, VK.byKod[z.plaka].ad + ' ili']; }
      return [adlar[i], 'Grup', ''];
    });
    var tm = kTema();
    var M = { tur: (lvl === 'il' ? 'İl' : 'İlçe') + ' karşılaştırma raporu', ad: adlar.join(' · '), alt: (tm ? tm.ad + ' göstergeleri' : 'Bütün göstergeler') + ', her biri son yılıyla', yatay: items.length > 2, ozet: ozet,
      dosya: dosyaAd('karsilastirma-' + adlar.join('-')), kaynak: 'TÜİK ve ilgili kamu kurumları',
      notlar: ['Mavi ● işaretli değer, yönü tanımlı göstergelerde karşılaştırılanlar arasında sıralamanın ilk sırasındaki değerdir (düşük değerin olumlu kabul edildiği göstergelerde en düşük, diğerlerinde en yüksek değer). ' + (lvl === 'il' ? '"Sıra" 81 il içindeki sıradır.' : '"İl" kendi ilinin ilçeleri, "TR" Türkiye\'deki bütün ilçeler içindeki sıradır.')],
      tablolar: [{ baslik: 'Karşılaştırma tablosu', kolonlar: kol, satirlar: satirlar }] };
    var ids = items.filter(function (x) { return !isGrp(x.id); }).map(function (x) { return x.id; });
    if (lvl !== 'il' || ids.length < 2) return M;
    // Temel göstergeler tablosu ve skor
    var tem = temelTablo(ids), tadlar = ids.map(function (id) { return VK.iller[id].ad; });
    if (tem.length) {
      var sk = temelSkor(tem, ids.length);
      M.tablolar.unshift({ baslik: 'Temel göstergeler', aciklama: 'Her gösterge, seçilen illerin hepsinde verisi olan son yılıyla. Yeşil değer, yönü tanımlı göstergede önde olan ildir.',
        kolonlar: [{ b: 'Gösterge', hiza: 'sol', gen: ids.length > 3 ? 62 : 70 }].concat(tadlar.map(function (a) { return { b: a }; })).concat([{ b: 'Yıl', gen: 14 }]),
        satirlar: tem.map(function (r) { return { h: [hucre(r.ad, r.g.birim || '')].concat(r.vals.map(function (v) { return VK.fmt(v, r.g, true); })).concat([String(r.y)]), iyi: r.onde.map(function (i) { return i + 1; }) }; }) });
      if (sk.yonlu) M.notlar.unshift('Temel göstergelerden yönü tanımlı ' + sk.yonlu + ' göstergede önde olma sayısı: ' + tadlar.map(function (a, i) { return a + ' ' + sk.s[i]; }).join(', ') + '. Nüfus, kütük nüfusu ve kentleşme gibi yönsüz göstergeler sayılmaz.');
    }
    M.harita = { sec: ids };
    var pal = kPal();
    return khPng(ids.map(function (id) { return id + 1; }), items.filter(function (x) { return !isGrp(x.id); }).map(function (x) { return pal[x.slot]; }), ST.khKod)
      .then(function (img) { if (img) M.gorseller = [img]; return M; }).catch(function () { return M; });
  }
  /* Tek bir tabloyu PDF'e çevirir (tema sıralaması, ilçe tablosu, köy listesi) */
  function raporTablo(tur, ad, alt, kolonlar, satirlar, dosya, not) {
    return { tur: tur, ad: ad, alt: alt, dosya: dosyaAd(dosya), yatay: kolonlar.length > 6, notlar: not ? [not] : [], tablolar: [{ baslik: 'Tablo', kolonlar: kolonlar, satirlar: satirlar }] };
  }
  function csvCell(v) { var s = v == null ? '' : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  /* İndirilen her CSV'nin sonuna kaynak ve hak sahibi satırları eklenir */
  var IMZA = { site: 'Veri Köprüsü – msabridogruyol.com/veri-koprusu', sahip: 'Mustafa Sabri Doğruyol' };
  function csvImza() {
    var t = new Date(), gun = ('0' + t.getDate()).slice(-2) + '.' + ('0' + (t.getMonth() + 1)).slice(-2) + '.' + t.getFullYear();
    return '\n\n' + [['Kaynak', IMZA.site], ['Hazırlayan', '© ' + t.getFullYear() + ' ' + IMZA.sahip + '. Tüm hakları saklıdır.'], ['Atıf', 'Doğruyol, M. S. (' + t.getFullYear() + '). Veri Köprüsü: Türkiye\'nin 81 ili için açık veri paneli. https://msabridogruyol.com/veri-koprusu/'], ['Not', 'Ham veriler ilgili kamu kurumlarına aittir; hesaplanan göstergeler Veri Köprüsü tarafından üretilmiştir.'], ['İndirme tarihi', gun]].map(function (r) { return r.map(csvCell).join(';'); }).join('\n');
  }
  function download(name, text) {
    if (/\.csv$/i.test(name)) text += csvImza();
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function downloadTable() {
    var g = ST.g, rows = tableRows().sort(function (a, b) { return (a.sira || 999) - (b.sira || 999); }), ys = curYears();
    pdfIndir($('csv'), function () {
      return raporTablo('Gösterge raporu', g.ad, (ST.temaOf[g.kod] || {}).ad + ' · ' + curYear() + ' · 81 il sıralaması' + (g.birim ? ' (' + g.birim + ')' : ''),
        [{ b: 'Sıra', gen: 14 }, { b: 'İl', hiza: 'sol' }, { b: 'Bölge', hiza: 'sol' }, { b: 'Değer (' + curYear() + ')' }].concat(!g.toplanabilir ? [{ b: 'Türkiye\'ye göre' }] : []).concat(ys.length > 1 ? [{ b: ys[0] + '\'den beri' }] : []),
        rows.map(function (r) { return { h: [r.sira || '—', r.il, r.bolge, VK.fmt(r.deger, g, true)].concat(!g.toplanabilir ? [r.tr == null ? '—' : pctf(r.tr)] : []).concat(ys.length > 1 ? [r.degisim == null ? '—' : pctf(r.degisim)] : []) }; }),
        g.ad + '-' + curYear(), g.aciklama || '');
    });
  }
  function downloadTableCsv() {
    var g = ST.g, rows = tableRows().sort(function (a, b) { return a.i - b.i; });
    var lines = [['Plaka', 'İl', 'Bölge', g.ad + ' (' + curYear() + ')', 'Sıra'].map(csvCell).join(';')];
    rows.forEach(function (r) { lines.push([r.i + 1, r.il, r.bolge, r.deger == null ? '' : String(r.deger).replace('.', ','), r.sira || ''].map(csvCell).join(';')); });
    download('veri-koprusu-' + g.kod + '-' + curYear() + '.csv', lines.join('\n'));
  }
  function downloadAll() {
    var ds = ST.ds, lines = [['Tema', 'Gösterge kodu', 'Gösterge', 'Birim', 'Yıl', 'Plaka', 'İl', 'Değer'].map(csvCell).join(';')];
    ds.gostergeler.forEach(function (g) {
      VK.years(ds, g.kod).forEach(function (y) {
        var a = VK.values(ds, g.kod, y); if (!a) return;
        a.forEach(function (v, i) { if (v != null) lines.push([g.kategori, g.kod, g.ad, g.birim, y, i + 1, VK.iller[i].ad, String(+v.toFixed(6)).replace('.', ',')].map(csvCell).join(';')); });
      });
    });
    download('veri-koprusu-tum-veri.csv', lines.join('\n'));
  }

  function startPlay() {
    var ys = curYears(); if (ys.length < 2) return;
    if (ST.yi >= ys.length - 1) ST.yi = 0;
    ST.playing = true; $('play').setAttribute('aria-pressed', 'true'); $('play').setAttribute('aria-label', 'Durdur');
    $('play').innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
    updateTema(true);
    ST.timer = setInterval(function () {
      if (ST.yi >= curYears().length - 1) { stopPlay(); updateTema(false); return; }
      ST.yi++; updateTema(true);
    }, 1200);
  }
  function stopPlay() {
    if (!ST.playing) return;
    clearInterval(ST.timer); ST.playing = false;
    $('play').setAttribute('aria-pressed', 'false'); $('play').setAttribute('aria-label', 'Yılları oynat');
    $('play').innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 5l12 7-12 7z" fill="currentColor"/></svg>';
  }

  /* ------------------------------------------------------------------
     İL PROFİLİ
     ------------------------------------------------------------------ */
  // Göstergedeki yüzdelik konum (100 = en iyi). Yönü tanımsız ya da toplanabilir göstergeler hariç.
  function pctRank(g, y, v) {
    if (!g.yon || g.yon === 'notr' || g.toplanabilir || v == null) return null;
    var a = (VK.values(ST.ds, g.kod, y) || []).filter(function (x) { return x != null; });
    if (a.length < 5) return null;
    var worse = a.filter(function (x) { return g.yon === 'yuksek_iyi' ? x < v : x > v; }).length;
    var eq = a.filter(function (x) { return x === v; }).length;
    return (worse + (eq - 1) / 2) / (a.length - 1) * 100;
  }
  function themeScore(t, idx) {
    var sc = [];
    t.gs.forEach(function (g) {
      var ys = VK.years(ST.ds, g.kod); if (!ys.length) return; var y = ys[ys.length - 1];
      var v = idx === 'tr' ? (VK.turkiye(ST.ds, g, y) || {}).v : (VK.values(ST.ds, g.kod, y) || [])[idx];
      var p = pctRank(g, y, v); if (p != null) sc.push(p);
    });
    return sc.length ? sc.reduce(function (a, b) { return a + b; }) / sc.length : null;
  }

  /* ------------------------------------------------------------------
     ARTIŞ VE AZALIŞ EĞİLİMLERİ
     Yıllık ortalama değişim, dönemdeki bütün yıllara log-doğrusal eğilim uydurularak hesaplanır
     (yalnızca ilk ve son yıla bakmaz, tek yıllık sıçramalardan daha az etkilenir).
     Sıfır ya da eksi değer içeren serilerde doğrusal eğim, dönem ortalamasına oranlanır.
     ------------------------------------------------------------------ */
  /* Özel ada Türkçe ek: tur 'e' (yönelme), 'den' (ayrılma), 'in' (ilgi). Ör. Konya'ya, Konya'dan, Konya'nın */
  function trEk(ad, tur) {
    var s = String(ad).replace(/\s*\(.*\)\s*$/, ''), k = s.toLocaleLowerCase('tr'), m = k.match(/[aeıioöuü](?=[^aeıioöuü]*$)/), v = m ? m[0] : 'e';
    var kalin = 'aıou'.indexOf(v) >= 0, sonUnlu = /[aeıioöuü]$/.test(k), sert = /[fstkçşhp]$/.test(k);
    var ek;
    if (tur === 'e') ek = (sonUnlu ? 'y' : '') + (kalin ? 'a' : 'e');
    else if (tur === 'den') ek = (sert ? 't' : 'd') + (kalin ? 'a' : 'e') + 'n';
    else ek = (sonUnlu ? 'n' : '') + ({ a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' }[v] || 'i') + 'n';
    var par = String(ad).slice(s.length);
    return s + '\'' + ek + par;
  }
  function egilimHesap(ys, vals, donem) {
    var p = []; ys.forEach(function (y, i) { if (vals[i] != null && isFinite(vals[i])) p.push([+y, vals[i]]); });
    if (donem) { var son = p.length ? p[p.length - 1][0] : 0; p = p.filter(function (q) { return q[0] > son - donem; }); }
    if (p.length < 3) return null;
    var n = p.length, log = p.every(function (q) { return q[1] > 0; });
    if (!log) return null; // sıfır ya da eksi değer içeren serilerde (ör. net göç hızı) yüzde değişim anlamsız
    var xs = p.map(function (q) { return q[0]; }), yv = p.map(function (q) { return log ? Math.log(q[1]) : q[1]; });
    var mx = xs.reduce(function (a, b) { return a + b; }, 0) / n, my = yv.reduce(function (a, b) { return a + b; }, 0) / n, sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < n; i++) { sxy += (xs[i] - mx) * (yv[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); syy += (yv[i] - my) * (yv[i] - my); }
    if (!sxx) return null;
    var b = sxy / sxx, r2 = syy ? sxy * sxy / (sxx * syy) : 0, ort = p.reduce(function (a, q) { return a + q[1]; }, 0) / n;
    var yillik = log ? (Math.exp(b) - 1) * 100 : (ort ? b / Math.abs(ort) * 100 : null);
    if (yillik == null || !isFinite(yillik)) return null;
    return { yillik: yillik, r2: r2, y0: p[0][0], y1: p[n - 1][0], v0: p[0][1], v1: p[n - 1][1], n: n };
  }
  function egilimKiyas(a, t, ad) {
    if (a < 0 && t > 0.5) return trEk(ad, 'in') + ' arttığı yerde azalıyor';
    if (a > 0 && t < -0.5) return trEk(ad, 'in') + ' azaldığı yerde artıyor';
    if (Math.abs(Math.abs(a) - Math.abs(t)) < 1) return 'benzer hızda';
    return (Math.abs(a) > Math.abs(t) ? 'daha hızlı ' : 'daha yavaş ') + (a > 0 ? 'artış' : 'düşüş');
  }
  function egilimListe(gs, seri, trSeri, donem) {
    var out = [];
    gs.forEach(function (g) {
      var s = seri(g); if (!s) return;
      var e = egilimHesap(s.ys, s.vals, donem); if (!e || Math.abs(e.yillik) < 0.5) return;
      e.g = g; e.vals = s.vals; e.ys = s.ys;
      if (trSeri) { var t = trSeri(g); var te = t && egilimHesap(t.ys, t.vals, donem); if (te) e.tr = te.yillik; }
      out.push(e);
    });
    // Güncelliğini yitirmiş seriler (son verisi en yeni yıldan 3+ yıl eski) listelenmez
    var enYeni = Math.max.apply(null, out.map(function (e) { return e.y1; }).concat([0]));
    return out.filter(function (e) { return e.y1 >= enYeni - 2; });
  }
  function egilimCiz(pre, ad, liste, kiyasAd) {
    var el = $(pre + '-egilim'); if (!el) return;
    if (!liste.length) { el.hidden = true; return; }
    el.hidden = false;
    // Sıralama: kendi değişimine göre ya da karşılaştırma birimine (Türkiye / il) göre fark
    var gore = ST.egGore === 'fark' && liste.some(function (e) { return e.tr != null; }) ? 'fark' : 'degisim';
    var olc = function (e) { return gore === 'fark' ? (e.tr == null ? null : e.yillik - e.tr) : e.yillik; };
    var L = liste.filter(function (e) { return olc(e) != null; });
    var art = L.filter(function (e) { return olc(e) > 0; }).sort(function (a, b) { return olc(b) - olc(a); }).slice(0, 10);
    var az = L.filter(function (e) { return olc(e) < 0; }).sort(function (a, b) { return olc(a) - olc(b); }).slice(0, 10);
    var gsec = $(pre + '-egilim-gore');
    if (gsec) { gsec.hidden = !liste.some(function (e) { return e.tr != null; }); gsec.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.g === gore)); b.textContent = b.dataset.g === 'fark' ? trEk(kiyasAd, 'e') + ' göre' : 'Değişime göre'; }); }
    var satir = function (e) {
      var g = e.g, renk = katRenk(g.kategori), iyi = !g.yon || g.yon === 'notr' ? '' : ((g.yon === 'yuksek_iyi') === (e.yillik > 0) ? ' is-iyi' : ' is-kotu');
      var kiyas = e.tr != null ? '<small>' + esc(kiyasAd) + ': ' + pctf(e.tr) + '/yıl · ' + egilimKiyas(e.yillik, e.tr, kiyasAd) + '</small>' : '';
      var guven = e.r2 < 0.4 ? '<small class="vk-egilim__dal" title="Yıllar arasında dalgalı; eğilim zayıf (R² ' + nf(e.r2, 2) + ')">dalgalı</small>' : '';
      return '<li class="vk-egilim__r' + iyi + '" data-g="' + g.kod + '"><span class="vk-egilim__ad"><b>' + esc(g.ad) + '</b><small>' + e.y0 + '–' + e.y1 + ' · ' + VK.fmt(e.v0, g, true) + ' → ' + VK.fmt(e.v1, g, true) + (g.birim ? ' ' + esc(g.birim) : '') + '</small>' + kiyas + '</span>' +
        spark(e.vals, renk, 120, 34) + '<span class="vk-egilim__v">' + pctf(e.yillik) + '<small>yılda</small>' + guven + '</span></li>';
    };
    $(pre + '-egilim-sub').textContent = ad + ' için göstergelerin yıllık ortalama değişimi. Değer, seçili dönemdeki bütün yıllara uydurulan eğilim çizgisinden hesaplanır; tek yıllık sıçramalar sonucu az etkiler. Yönü tanımlı göstergelerde mavi, değişimin olumlu kabul edilen yönde; turuncu ters yönde olduğunu gösterir. TL cinsinden tutarlar enflasyonu da içerdiği için "' + trEk(kiyasAd, 'e') + ' göre" sıralaması daha anlamlıdır: ' + trEk(ad, 'in') + ' ' + trEk(kiyasAd, 'den') + ' hızlı ya da yavaş değiştiği alanları gösterir.';
    $(pre + '-egilim-icerik').innerHTML =
      '<article class="panel vk-card"><h3 class="vk-h3 vk-egilim__h vk-egilim__h--up">' + (gore === 'fark' ? trEk(kiyasAd, 'den') + ' hızlı artanlar' : 'En hızlı artanlar') + ' <small>' + liste.filter(function (e) { return e.yillik > 0; }).length + ' gösterge artışta</small></h3>' + (art.length ? '<ol class="vk-egilim__l">' + art.map(satir).join('') + '</ol>' : '<p class="vk-none">Artış eğiliminde gösterge yok.</p>') + '</article>' +
      '<article class="panel vk-card"><h3 class="vk-h3 vk-egilim__h vk-egilim__h--down">' + (gore === 'fark' ? kiyasAd + ' ile kıyasla daha düşük seyredenler' : 'En hızlı azalanlar') + ' <small>' + liste.filter(function (e) { return e.yillik < 0; }).length + ' gösterge azalışta</small></h3>' + (az.length ? '<ol class="vk-egilim__l">' + az.map(satir).join('') + '</ol>' : '<p class="vk-none">Azalış eğiliminde gösterge yok.</p>') + '</article>';
  }
  function egilimIl(idx) {
    var il = VK.iller[idx], d = ST.egDonem == null ? 10 : ST.egDonem;
    var gs = ST.ds.gostergeler.filter(function (g) { return !g.turetilmis || g.yon; });
    egilimCiz('il', il.ad, egilimListe(gs, function (g) { return ilSeries(g, idx); }, function (g) { return trSeries(g); }, d), 'Türkiye');
    donemSec('il-egilim-donem', function () { egilimIl(idx); });
  }
  function egilimIlce(x, det) {
    var d = ST.egDonem == null ? 10 : ST.egDonem;
    egilimCiz('ilcep', ilceAdi(x), egilimListe(ST.ds.ilce_gostergeler, function (g) { var ys = VK.ilceYears(det, g.kod); return { ys: ys, vals: ys.map(function (y) { return (VK.ilceVals(det, g.kod, y) || {})[x.kod]; }) }; },
      function (g) { var ys = VK.ilceYears(det, g.kod); return { ys: ys, vals: ys.map(function (y) { var m = VK.ilceVals(det, g.kod, y) || {}, k = Object.keys(m); if (!k.length) return null; return g.toplanabilir ? k.reduce(function (a, q) { return a + (m[q] || 0); }, 0) : null; }) }; }, d), VK.byKod[x.plaka].ad);
    donemSec('ilcep-egilim-donem', function () { egilimIlce(x, det); });
  }
  function donemSec(id, yeniden) {
    var el = $(id); if (!el) return;
    var d = ST.egDonem == null ? 10 : ST.egDonem;
    el.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.d === d)); });
    el.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; ST.egDonem = +b.dataset.d; yeniden(); };
    var gs = $(id.replace('-donem', '-gore'));
    if (gs) gs.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; ST.egGore = b.dataset.g; yeniden(); };
  }
  function renderIl() {
    var idx = ST.il, il = VK.iller[idx];
    $('il-sel').value = idx; $('il-cmp').value = ST.cmp;
    $('h-il').textContent = il.ad;
    $('il-meta').textContent = il.bolge + ' Bölgesi, plaka ' + il.kod;
    tanitIl(idx); uniIl(idx); tarimIl(idx); egilimIl(idx); resmiIl(idx); piramitIl(idx);
    sorguBag($('il-sorgu'), il.ad, il.slug, '');
    guncelNot('il-guncel', ST.ds.gostergeler, function (g) { var ys = VK.years(ST.ds, g.kod); for (var i = ys.length - 1; i >= 0; i--) if ((VK.values(ST.ds, g.kod, ys[i]) || [])[idx] != null) return ys[i]; return null; });
    $('locator').innerHTML = '<svg viewBox="' + ST.map.viewBox + '">' + ST.map.iller.map(function (x, i) { return '<path d="' + x.d + '"' + (i === idx ? ' class="on"' : '') + '/>'; }).join('') + '</svg>';

    // Radar
    var axes = ST.temalar.map(function (t) { return { t: t, a: themeScore(t, idx), b: themeScore(t, ST.cmp === '' ? 'tr' : +ST.cmp) }; }).filter(function (x) { return x.a != null; });
    var cmpName = ST.cmp === '' ? 'Türkiye' : VK.iller[+ST.cmp].ad;
    if (axes.length >= 3) {
      var W = 420, H = 380, cx = W / 2, cy = H / 2 + 6, R = 130, n = axes.length;
      var P = function (k, v) { var ang = -Math.PI / 2 + k / n * Math.PI * 2; return [cx + Math.cos(ang) * R * v / 100, cy + Math.sin(ang) * R * v / 100]; };
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tema karnesi radar grafiği">';
      [25, 50, 75, 100].forEach(function (r) { s += '<polygon class="ring" points="' + axes.map(function (_, k) { return P(k, r).join(','); }).join(' ') + '"/>'; });
      axes.forEach(function (x, k) {
        var e = P(k, 100), l = P(k, 122);
        s += '<line class="spoke" x1="' + cx + '" y1="' + cy + '" x2="' + e[0] + '" y2="' + e[1] + '"/>';
        s += '<text x="' + l[0] + '" y="' + (l[1] + 4) + '" text-anchor="middle">' + esc(x.t.ad) + '</text>';
        s += '<text class="p" x="' + l[0] + '" y="' + (l[1] + 18) + '" text-anchor="middle">' + Math.round(x.a) + '</text>';
      });
      var poly = function (key) { return axes.map(function (x, k) { return P(k, x[key] == null ? 0 : x[key]).map(function (v) { return v.toFixed(1); }).join(','); }).join(' '); };
      var cB = cssv('--ink'), cA = cssv('--wine');
      s += '<polygon class="shape" points="' + poly('b') + '" fill="' + cB + '" fill-opacity=".06" stroke="' + cB + '" stroke-dasharray="5 4"/>';
      s += '<polygon class="shape" points="' + poly('a') + '" fill="' + cA + '" fill-opacity=".22" stroke="' + cA + '"/>';
      axes.forEach(function (x, k) { var p = P(k, x.a); s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="' + x.t.renk + '" stroke="' + cssv('--surface') + '" stroke-width="2" data-tip="' + esc('<b>' + x.t.ad + '</b><span>' + il.ad + ': ' + Math.round(x.a) + '</span><br><span>' + cmpName + ': ' + (x.b == null ? '—' : Math.round(x.b)) + '</span>') + '"/>'; });
      $('radar').innerHTML = s + '</svg>';
      $('radar-keys').innerHTML = '<span><i style="background:' + cA + '"></i>' + esc(il.ad) + '</span><span><i class="dash" style="color:' + cB + '"></i>' + esc(cmpName) + '</span>';
    } else {
      $('radar').innerHTML = '<p class="vk-none">Tema karnesi için en az üç temada yönü tanımlı (yüksek ya da düşük değerin olumlu kabul edildiği) gösterge gerekir.</p>'; $('radar-keys').innerHTML = '';
    }

    renderInsights($('ins-il'), VK.insights(ST.ds, idx).slice(0, 5), idx);
    $('il-kat').innerHTML = VK.kategoriler(ST.ds, 'il').map(function (k) { var v = k.deger(idx); return v == null ? '' : '<a href="#/karsilastir?' + new URLSearchParams({ d: 'il', s: il.slug + ',g:' + k.key + ':' + v }) + '" title="' + esc(k.ad) + ': ' + esc(v) + ' ortalamasıyla karşılaştır" data-track="İl kategorisi">' + esc(v) + '</a>'; }).join('');
    if ($('il-kent')) $('il-kent').href = '#/rapor/' + il.slug;
    if ($('il-sira')) $('il-sira').href = '#/siralama/' + il.slug;
    $('il-kars').href = '#/karsilastir?' + new URLSearchParams(ST.cmp !== '' ? { d: 'il', s: il.slug + ',' + VK.iller[+ST.cmp].slug } : { d: 'il', s: il.slug, oto: '1' });
    renderIlIlce();

    // Tema blokları
    $('il-themes').innerHTML = kartBolumleri(ST.ds.gostergeler, function (g, t) {
      var ys = VK.years(ST.ds, g.kod); if (!ys.length) return '';
      var y = ys[ys.length - 1], arr = VK.values(ST.ds, g.kod, y), v = arr ? arr[idx] : null, rk = VK.ranks(arr, g.yon), r = rk.r[idx];
      if (v == null || (v === 0 && g.kategori === 'Tarım')) return '';
      var tr = VK.turkiye(ST.ds, g, y), extra;
      if (g.toplanabilir && tr && tr.v && v != null) extra = 'Türkiye\'nin ' + VK.pctEk(v / tr.v * 100, 2);
      else if (tr && v != null && tr.v != null) extra = trKarsi(v, tr.v, g);
      return '<article class="vk-k" data-tema="' + t.slug + '" data-g="' + g.kod + '" data-track="İl kartı: ' + esc(g.ad) + '" tabindex="0"><span class="vk-k__l">' + esc(g.ad) + ' <small>' + y + '</small>' + eskiRozet(g) + '</span><span class="vk-k__v">' + VK.fmt(v, g, true) + '<small>' + esc(g.birim || '') + '</small></span>' +
        '<div class="vk-k__sira"><span>Türkiye\'de ' + (r ? siraRozet(r, rk.n, tierOf(g, r, rk.n), rk.n + ' il içinde sıra (' + y + ')') : '—') + '</span>' + (extra ? '<span>' + esc(extra) + '</span>' : '') + '</div>' + spark(ilSeries(g, idx).vals, t.renk, 200, 34) + '<span class="vk-k__kay">' + kaynakLink(g) + '</span></article>';
    }, 'il', function (t) { return '<a href="#/tema/' + t.slug + '?il=' + il.slug + '" data-track="İl: temayı haritada aç">Haritada gör</a>'; });
    $('il-themes').onclick = function (e) { if (e.target.closest('a')) return; var k = e.target.closest('.vk-k'); if (k) setHash('tema/' + k.dataset.tema, { g: k.dataset.g, il: il.slug }); };
    $('il-themes').onkeydown = function (e) { if (e.key === 'Enter' && e.target.matches('.vk-k')) e.target.click(); };
  }

  /* ------------------------------------------------------------------
     İLÇE VE KÖY KATMANI
     ------------------------------------------------------------------ */
  var GEO = {}, DET = {};
  function ilceGeo(plaka) { if (!GEO[plaka]) GEO[plaka] = fileJson('assets/ilce/' + ('0' + plaka).slice(-2) + '.json'); return GEO[plaka]; }
  function loadDetay(plaka) {
    if (DET[plaka]) return DET[plaka];
    var inline = ST.raw.detay_veri && ST.raw.detay_veri[plaka], p;
    if (inline) p = Promise.resolve(inline);
    else if (!ST.ds.detay[plaka] || DEMO || PREVIEW) p = Promise.resolve(null);
    else p = fromSupabase(100 + plaka).then(function (d) { if (!d) throw 0; return d; }).catch(function () { return fileJson('veri/detay/' + ('0' + plaka).slice(-2) + '.json'); });
    DET[plaka] = p.then(function (d) { return d ? VK.prepareDetay(ST.ds, d) : null; }).catch(function () { return null; });
    return DET[plaka];
  }
  function ilceAdi(x) { return x.merkez ? VK.byKod[x.plaka].ad + ' Merkez' : x.ad; }
  function ilceGs(det) { return ST.ds.ilce_gostergeler.filter(function (g) { return VK.ilceYears(det, g.kod).length; }); }
  /* ------------------------------------------------------------------
     Gösterge hiyerarşisi: Tema → alt tema → gösterge grubu → gösterge
     Bütün seçicilerde, kart listelerinde ve açılır listelerde aynı düzen kullanılır.
     ------------------------------------------------------------------ */
  function hiyerarsi(gs) {
    var out = [], by = {};
    gs.forEach(function (g) {
      var k = g.kategori || 'Genel';
      if (!by[k]) {
        var t = ST.temalar.filter(function (x) { return x.ad === k; })[0];
        by[k] = { ad: k, slug: t ? t.slug : slug(k), renk: katRenk(k), ikon: t ? t.ikon : ICONS.genel, sira: t ? ST.temalar.indexOf(t) : 999, gs: [] };
        out.push(by[k]);
      }
      by[k].gs.push(g);
    });
    out.sort(function (a, b) { return a.sira - b.sira; });
    out.forEach(function (t) {
      var ab = {}, altlar = [];
      VK.gGrupla(t.gs).forEach(function (gr) {
        var a = VK.altTema(t.ad, { ad: gr.tek ? gr.gs[0].g.ad : gr.ad, alttema: gr.gs[0].g.alttema }) || 'Diğer';
        if (!ab[a]) { ab[a] = { ad: a, gruplar: [], gs: [] }; altlar.push(ab[a]); }
        ab[a].gruplar.push(gr); gr.gs.forEach(function (x) { ab[a].gs.push(x.g); });
      });
      altlar.sort(function (a, b) { return (a.ad === 'Diğer') - (b.ad === 'Diğer'); });
      t.altlar = altlar;
    });
    return out;
  }
  function hYer(H, kod) {
    for (var i = 0; i < H.length; i++) for (var j = 0; j < H[i].altlar.length; j++) {
      var a = H[i].altlar[j];
      for (var k = 0; k < a.gruplar.length; k++) for (var m = 0; m < a.gruplar[k].gs.length; m++)
        if (a.gruplar[k].gs[m].g.kod === kod) return { t: H[i], a: a, gr: a.gruplar[k], x: a.gruplar[k].gs[m] };
    }
    return null;
  }
  /* Açılır liste seçenekleri: "Tema › Alt tema" başlıklı gruplar */
  function gOpts(gs) {
    return hiyerarsi(gs).map(function (t) {
      return t.altlar.map(function (a) {
        return '<optgroup label="' + esc(t.ad + (t.altlar.length > 1 ? ' › ' + a.ad : '')) + '">' + a.gs.map(function (g) { return '<option value="' + g.kod + '">' + esc(g.ad) + '</option>'; }).join('') + '</optgroup>';
      }).join('');
    }).join('');
  }
  var trK = function (x) { return String(x || '').toLocaleLowerCase('tr').replace(/[ıi̇]/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  /* Gösterge seçici (bütün sayfalarda aynı): kapalıyken seçili gösterge ve kırılımları; açılınca arama kutulu,
     solda tema ya da alt başlık, sağda gösterge listesi. opt.yilf(g): göstergenin yılları (ilçe seçicisi için). */
  function secici(el, gs, kod, onSec, iz, opt) {
    opt = opt || {};
    var H = hiyerarsi(gs), yer = hYer(H, kod) || hYer(H, gs[0].kod), st = el._sec || (el._sec = { hatir: {} });
    var yilf = opt.yilf || function (g) { return VK.years(ST.ds, g.kod); };
    var tekTema = H.length === 1, grKey = function (t, a, gr) { return t.ad + '›' + a.ad + '›' + gr.ad; };
    st.H = H; st.onSec = onSec;
    st.hatir[grKey(yer.t, yer.a, yer.gr)] = yer.x.g.kod;
    st.sol = st.sol && st.solKod === yer.x.g.kod ? st.sol : (tekTema ? yer.a.ad : yer.t.ad); st.solKod = yer.x.g.kod;
    var ok = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var yol = [];
    if (!tekTema) yol.push(yer.t.ad);
    if (yer.t.altlar.length > 1) yol.push(yer.a.ad);
    var ad = yer.gr.tek ? yer.x.g.ad : yer.gr.ad;
    var cesit = '';
    if (!yer.gr.tek && yer.gr.gs.length > 1) {
      var ces = yer.gr.gs.map(function (x) { return { kod: x.g.kod, et: etiketGuzel(x.etiket), on: x === yer.x, bos: !yilf(x.g).length }; });
      cesit = ces.length <= 6 && ces.every(function (c) { return c.et.length <= 28; })
        ? '<div class="seg vk-gs__cesit" role="group" aria-label="' + esc(ad) + ' kırılımı">' + ces.map(function (c) { return '<button type="button" data-kod="' + c.kod + '" aria-pressed="' + c.on + '"' + (c.bos ? ' disabled' : '') + ' data-track="' + esc(iz) + ' kırılımı: ' + esc(c.et) + '">' + esc(c.et) + '</button>'; }).join('') + '</div>'
        : '<label class="fld-inline vk-gs__cesitsel"><span>Kırılım</span><select data-ces="1" data-track="' + esc(iz) + ': kırılım">' + ces.map(function (c) { return '<option value="' + c.kod + '"' + (c.on ? ' selected' : '') + (c.bos ? ' disabled' : '') + '>' + esc(c.et) + '</option>'; }).join('') + '</select></label>';
    }
    el.classList.add('vk-gs'); el.classList.remove('vk-sec'); el.style.setProperty('--acc', yer.t.renk);
    var pid = (el.id || 'gs') + '-liste';
    el.innerHTML = '<div class="vk-gs__ust"><button type="button" class="vk-gs__btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="' + pid + '" data-track="' + esc(iz) + ': aç">' +
      '<span class="vk-gs__metin"><span class="vk-gs__yol">' + esc(yol.join(' › ') || yer.t.ad) + '</span><span class="vk-gs__ad">' + esc(ad) + (yer.x.g.turetilmis ? '<i>hesaplanan</i>' : '') + '</span></span>' + ok + '</button>' + cesit + '</div>' +
      '<div class="vk-gs__pan" id="' + pid + '" role="dialog" aria-label="' + esc(iz) + ' seç" hidden><div class="vk-gs__ara"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<input type="search" placeholder="' + (tekTema ? 'Bu temada ara' : 'Gösterge ara') + ': ' + esc(ornekAra(H)) + '" aria-label="Gösterge ara" autocomplete="off" data-track="' + esc(iz) + ': ara"><button type="button" class="vk-gs__kapat" aria-label="Kapat">×</button></div>' +
      '<div class="vk-gs__gov"><div class="vk-gs__sol" role="tablist" aria-label="' + (tekTema ? 'Alt başlıklar' : 'Temalar') + '"></div><div class="vk-gs__sag" role="listbox" aria-label="Göstergeler"></div></div></div>';
    var btn = el.querySelector('.vk-gs__btn'), pan = el.querySelector('.vk-gs__pan'), inp = pan.querySelector('input'), sol = pan.querySelector('.vk-gs__sol'), sag = pan.querySelector('.vk-gs__sag');
    var yilMetin = function (g) { var y = yilf(g); return !y.length ? 'veri yok' : y.length === 1 ? String(y[0]) : y[0] + '–' + y[y.length - 1]; };
    var grSec = function (t, a, gr) {
      var h = st.hatir[grKey(t, a, gr)], var_ = gr.gs.filter(function (x) { return yilf(x.g).length; });
      return (h && gr.gs.some(function (x) { return x.g.kod === h; }) ? h : (var_[0] || gr.gs[0]).g.kod);
    };
    var oge = function (t, a, gr, ti, ai, gi) {
      var tek = gr.tek || gr.gs.length < 2, g0 = gr.gs[0].g, secili = gr === yer.gr, bos = !gr.gs.some(function (x) { return yilf(x.g).length; });
      return '<button type="button" role="option" class="vk-gs__oge" data-p="' + ti + '.' + ai + '.' + gi + '" aria-selected="' + secili + '"' + (bos ? ' disabled' : '') + ' data-track="' + esc(iz) + ': ' + esc(tek ? g0.ad : gr.ad) + '">' +
        '<span>' + esc(tek ? g0.ad : gr.ad) + (tek && g0.turetilmis ? '<i>hesaplanan</i>' : '') + '</span><small>' + (tek ? yilMetin(g0) : gr.gs.length + ' kırılım') + '</small></button>';
    };
    var solCiz = function () {
      var t0 = tekTema ? H[0] : null, liste = tekTema ? t0.altlar : H;
      sol.hidden = liste.length < 2; pan.classList.toggle('is-tek', liste.length < 2);
      sol.innerHTML = liste.map(function (x) {
        var n = (x.gs || []).length, on = x.ad === st.sol;
        return '<button type="button" role="tab" data-sol="' + esc(x.ad) + '" aria-selected="' + on + '"' + (x.renk ? ' style="--c:' + x.renk + '"' : '') + '>' + (x.renk ? '<i aria-hidden="true"></i>' : '') + '<span>' + esc(x.ad) + '</span><small>' + n + '</small></button>';
      }).join('');
    };
    var sagCiz = function () {
      var h = '';
      H.forEach(function (t, ti) {
        if (!tekTema && t.ad !== st.sol) return;
        t.altlar.forEach(function (a, ai) {
          if (tekTema && t.altlar.length > 1 && a.ad !== st.sol) return;
          if (!tekTema && t.altlar.length > 1) h += '<p class="vk-gs__bas">' + esc(a.ad) + '</p>';
          h += a.gruplar.map(function (gr, gi) { return oge(t, a, gr, ti, ai, gi); }).join('');
        });
      });
      sag.innerHTML = h || '<p class="vk-none">Bu başlıkta gösterge yok.</p>';
      var s = sag.querySelector('[aria-selected="true"]'); if (s) s.scrollIntoView({ block: 'nearest' });
    };
    var ara = function () {
      var q = trK(inp.value.trim());
      if (!q) { sol.classList.remove('is-pasif'); sagCiz(); return; }
      sol.classList.add('is-pasif');
      var bul = [], parca = q.split(/\s+/);
      H.forEach(function (t) { t.altlar.forEach(function (a) { a.gruplar.forEach(function (gr) { gr.gs.forEach(function (x) {
        var metin = trK(x.g.ad + ' ' + (gr.tek ? '' : gr.ad + ' ' + x.etiket) + ' ' + a.ad + ' ' + t.ad);
        if (parca.every(function (p) { return metin.indexOf(p) >= 0; })) bul.push({ t: t, a: a, gr: gr, x: x, bas: trK(x.g.ad).indexOf(parca[0]) === 0 });
      }); }); }); });
      bul.sort(function (p, r) { return r.bas - p.bas; });
      sag.innerHTML = bul.length ? '<p class="vk-gs__bas">' + bul.length + ' gösterge</p>' + bul.map(function (b) {
        var bos = !yilf(b.x.g).length;
        return '<button type="button" role="option" class="vk-gs__oge" data-kod="' + b.x.g.kod + '" aria-selected="' + (b.x === yer.x) + '"' + (bos ? ' disabled' : '') + '><span>' + esc(b.gr.tek ? b.x.g.ad : b.gr.ad + ' › ' + etiketGuzel(b.x.etiket)) + '</span><small>' + esc((tekTema ? '' : b.t.ad + ' › ') + b.a.ad) + ' · ' + yilMetin(b.x.g) + '</small></button>';
      }).join('') : '<p class="vk-none">“' + esc(inp.value) + '” geçen gösterge yok.' + (/İlçe/.test(iz) ? ' Bazı veriler (ör. hayvan sayıları) yalnızca il düzeyinde yayımlanır.' : ' Daha kısa bir kelime deneyin.') + '</p>';
    };
    var ac = function () {
      if (!pan.hidden) return;
      pan.hidden = false; btn.setAttribute('aria-expanded', 'true'); el.classList.add('is-acik');
      solCiz(); inp.value = ''; ara();
      setTimeout(function () { inp.focus(); }, 0);
      st.disari = function (e) { if (!el.contains(e.target)) kapat(); };
      document.addEventListener('mousedown', st.disari);
    };
    var kapat = function (odak) {
      if (pan.hidden) return;
      pan.hidden = true; btn.setAttribute('aria-expanded', 'false'); el.classList.remove('is-acik');
      if (st.disari) document.removeEventListener('mousedown', st.disari);
      if (odak) btn.focus();
    };
    var sec = function (k) { kapat(); if (k && k !== yer.x.g.kod) onSec(k); };
    btn.onclick = function () { if (pan.hidden) ac(); else kapat(); };
    inp.oninput = ara;
    pan.onkeydown = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); kapat(true); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var l = [].slice.call(sag.querySelectorAll('.vk-gs__oge:not([disabled])')); if (!l.length) return;
      e.preventDefault();
      var i = l.indexOf(document.activeElement);
      (l[e.key === 'ArrowDown' ? Math.min(l.length - 1, i + 1) : Math.max(0, i - 1)] || l[0]).focus();
      if (e.key === 'ArrowUp' && i <= 0) inp.focus();
    };
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = sag.querySelector('.vk-gs__oge:not([disabled])'); if (b) b.click(); } };
    pan.onclick = function (e) {
      if (e.target.closest('.vk-gs__kapat')) { kapat(true); return; }
      var s = e.target.closest('[data-sol]');
      if (s) { st.sol = s.dataset.sol; inp.value = ''; solCiz(); sagCiz(); return; }
      var b = e.target.closest('.vk-gs__oge'); if (!b || b.disabled) return;
      if (b.dataset.kod) { sec(b.dataset.kod); return; }
      var p = b.dataset.p.split('.').map(Number), t = H[p[0]], a = t.altlar[p[1]], gr = a.gruplar[p[2]];
      sec(grSec(t, a, gr));
    };
    el.querySelector('.vk-gs__ust').onclick = function (e) {
      var b = e.target.closest('.vk-gs__cesit button[data-kod]'); if (b && !b.disabled) sec(b.dataset.kod);
    };
    el.querySelector('.vk-gs__ust').onchange = function (e) { if (e.target.dataset.ces) sec(e.target.value); };
  }
  /* Arama kutusundaki örnek: seçicideki ilk üç kısa gösterge adı */
  function ornekAra(H) {
    var l = [];
    H.forEach(function (t) { t.altlar.forEach(function (a) { a.gruplar.forEach(function (gr) { var x = gr.tek ? gr.gs[0].g.ad : gr.ad; if (l.length < 3 && x.length < 22) l.push(x.toLocaleLowerCase('tr')); }); }); });
    return l.join(', ') + '…';
  }
  /* Kart listesini hiyerarşik bölümlere ayırır: tema başlığı → alt başlık (katlanır) → kartlar.
     kart(g, t) bir kartın HTML'ini (ya da boş) döndürür; bas(t) tema başlığına ek bağlantı ekler. */
  function kartBolumleri(gs, kart, on, bas) {
    var H = hiyerarsi(gs), bolumler = [];
    H.forEach(function (t) {
      var ic = t.altlar.map(function (a) {
        var k = a.gs.map(function (g) { return kart(g, t); }).filter(Boolean);
        if (!k.length) return '';
        var grid = '<div class="vk-kgrid">' + k.join('') + '</div>';
        return t.altlar.length > 1 ? '<details class="vk-ilalt"' + (k.length <= 16 ? ' open' : '') + '><summary><span>' + esc(a.ad) + '</span><small>' + k.length + ' gösterge</small></summary>' + grid + '</details>' : grid;
      }).filter(Boolean);
      if (!ic.length) return;
      bolumler.push({ t: t, html: '<section class="vk-ilth" id="' + on + '-' + t.slug + '" style="--c:' + t.renk + '"><div class="vk-ilth__h"><span class="vk-tcard__ico">' + t.ikon + '</span><h2>' + esc(t.ad) + '</h2>' + (bas ? bas(t) : '') + '</div>' + ic.join('') + '</section>' });
    });
    // Tema sekmeleri: "Tümü" ya da tek tema; seçim sayfa yenilenene kadar hatırlanır
    var sec = TNAV[on] && bolumler.some(function (b) { return b.t.slug === TNAV[on]; }) ? TNAV[on] : '';
    // profil sayfasında tek sınıflandırma: üstteki tema şeridi gizlenir, bu sekmeler aynı büyük görünümle gösterilir
    var GENEL_IKON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
    var nav = bolumler.length > 2 ? '<nav class="vk-tnav vk-tnav--buyuk" aria-label="Tema seç" data-on="' + on + '"><button type="button" class="vk-tab" data-tsec="" aria-pressed="' + !sec + '" style="--c:#7D1D33"><span class="vk-tab__ico">' + GENEL_IKON + '</span>Tümü</button>' +
      bolumler.map(function (b) { return '<button type="button" class="vk-tab" data-tsec="' + b.t.slug + '" aria-pressed="' + (sec === b.t.slug) + '" style="--c:' + b.t.renk + '"><span class="vk-tab__ico">' + b.t.ikon + '</span>' + esc(b.t.ad) + '</button>'; }).join('') + '</nav>' : '';
    return nav + bolumler.map(function (b) { return b.html.replace('<section ', '<section data-tslug="' + b.t.slug + '"' + (sec && sec !== b.t.slug ? ' hidden' : '') + ' '); }).join('');
  }
  var TNAV = {};
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.vk-tnav [data-tsec]'); if (!b) return;
    var nav = b.parentNode, on = nav.dataset.on, v = b.dataset.tsec; TNAV[on] = v;
    nav.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    nav.parentNode.querySelectorAll('section[data-tslug]').forEach(function (sct) { sct.hidden = !!v && sct.dataset.tslug !== v; });
  });
  /* Sıra rozetleri: il içinde ve Türkiye genelinde */
  function siraRozet(r, n, tier, title) { return '<span class="vk-badge' + (tier || '') + '" title="' + esc(title) + '">' + r + '/' + n + '</span>'; }
  function tierOf(g, r, n) { return !g.yon || g.yon === 'notr' || !r ? '' : r <= n / 3 ? ' t1' : r > n * 2 / 3 ? ' t3' : ''; }
  function katRenk(kat) { var t = ST.temalar.filter(function (x) { return x.ad === kat; })[0]; if (t) return t.renk; var k = temaKey(kat || ''); var c = k && COLORS.filter(function (x) { return x[0] === k; })[0]; return c ? c[1] : '#7D1D33'; }
  function ilceSvg(geo, cls, extra) {
    return '<svg viewBox="' + geo.viewBox + '" role="img" aria-label="' + esc(geo.il) + ' ilçe haritası">' + (extra || '') +
      geo.ilceler.map(function (x) { return '<path d="' + x.d + '" data-k="' + x.kod + '"' + (cls ? cls(x) : '') + '/>'; }).join('') + '</svg>';
  }
  function ilceTip(x, g, vals, rk, y) {
    var a = VK.ilceAlan(ST.idet, x.kod), v = vals ? vals[x.kod] : null;
    return '<b>' + esc(ilceAdi(x)) + '</b>' + (g ? '<span>' + esc(g.ad) + ' (' + y + '): ' + VK.fmt(v, g) + esc(unit(g)) + '</span>' + (rk && rk.r[x.kod] ? '<br><span>' + rk.n + ' ilçe içinde ' + rk.r[x.kod] + '. sırada</span>' : '') + '<br>' : '') +
      (a ? '<span>Yüzölçümü: ' + nf(a.v, 0) + ' km²' + (a.resmi ? '' : ' (yaklaşık)') + '</span>' : '');
  }

  /* ------------------------------------------------------------------
     Önizleme kartı (haritada tıklanınca) ve profil tanıtımı
     Sayılar sitenin kendi verisinden; fotoğraf ve kısa tanıtım Wikidata / Vikipedi'den (vk-wiki.js).
     ------------------------------------------------------------------ */
  var NUF_AD = ['nufus', 'toplam nufus', 'il nufusu', 'ilce nufusu', 'nufus toplam', 'yillara gore il nufuslari'];
  // Adı belli bir toplam nüfus göstergesi yoksa: adında "nüfus" geçen sayı göstergelerinden son yıl toplamı en büyük olanı
  // (yaş grubu, cinsiyet ya da kent-kır kırılımları toplamdan küçüktür; eşitlikte adında "toplam" geçen tercih edilir)
  function enBuyukNufus(c) {
    var ds = ST.ds, enY = 0, best = null, bestT = -1;
    var ad = c.filter(function (g) { return g.toplanabilir && /nüfus/i.test(g.ad) && !/tahmin|oranı|yoğunluğu|belediye/i.test(g.ad); });
    ad.forEach(function (g) { var ys = VK.years(ds, g.kod); if (ys.length) enY = Math.max(enY, ys[ys.length - 1]); });
    ad.forEach(function (g) {
      var ys = VK.years(ds, g.kod), y = ys[ys.length - 1]; if (!y || y < enY - 1) return;
      var a = VK.values(ds, g.kod, y) || [], t = 0, n = 0; a.forEach(function (v) { if (v != null) { t += v; n++; } }); if (n < 75) return;
      t = t * (/toplam/i.test(g.ad) ? 1.0000001 : 1);
      if (t > bestT) { bestT = t; best = g; }
    });
    return best;
  }
  var NUFUS_ONB = new WeakMap();
  function nufusG(gs) {
    if (gs && NUFUS_ONB.has(gs)) return NUFUS_ONB.get(gs);
    var r = nufusG_(gs); if (gs) NUFUS_ONB.set(gs, r); return r;
  }
  function nufusG_(gs) {
    var n = function (s) { return VK.norm ? VK.norm(s) : String(s).toLowerCase(); };
    var c = (gs || []).filter(function (g) { return !g.formul; });
    return c.filter(function (g) { return g.kod === 'nufus'; })[0] ||
      c.filter(function (g) { return NUF_AD.indexOf(n(g.ad)) >= 0; })[0] ||
      enBuyukNufus(c) || null;
  }
  function ilAlan(plaka) { var s = 0; (VK.ilceByPlaka[plaka] || []).forEach(function (z) { s += z.alan || 0; }); return s || null; }
  function ilSayilar(idx) {
    var il = VK.iller[idx], o = { alan: ilAlan(il.kod), ilceN: (VK.ilceByPlaka[il.kod] || []).length };
    var g = nufusG(ST.ds.gostergeler);
    if (g) {
      var ys = VK.years(ST.ds, g.kod), y = ys[ys.length - 1], arr = y ? VK.values(ST.ds, g.kod, y) : null;
      if (arr && arr[idx] != null) {
        var rk = VK.ranks(arr, 'yuksek_iyi'), y0 = ys.filter(function (x) { return x <= y - 10; }).pop() || ys[0], a0 = VK.values(ST.ds, g.kod, y0);
        o.nufus = { v: arr[idx], y: y, r: rk.r[idx], n: rk.n, g: g, y0: y0, d: a0 && a0[idx] && y0 !== y ? (arr[idx] - a0[idx]) / a0[idx] * 100 : null };
      }
    }
    return o;
  }
  function ilceSayilar(x, det) {
    var o = { alan: (det && VK.ilceAlan(det, x.kod) || {}).v || x.alan || null };
    var g = det && nufusG(ST.ds.ilce_gostergeler);
    if (g) {
      var ys = VK.ilceYears(det, g.kod), y = ys[ys.length - 1], m = y ? VK.ilceVals(det, g.kod, y) : null;
      if (m && m[x.kod] != null) {
        var rk = VK.ilceRanks(m, 'yuksek_iyi');
        var y0 = ys.filter(function (q) { return q <= y - 10; }).pop() || ys[0], m0 = VK.ilceVals(det, g.kod, y0);
        o.nufus = { v: m[x.kod], y: y, r: rk.r[x.kod], n: rk.n, g: g, y0: y0, d: m0 && m0[x.kod] && y0 !== y ? (m[x.kod] - m0[x.kod]) / m0[x.kod] * 100 : null };
      }
    }
    return o;
  }
  function sayilarCumle(ad, o, kapsam) {
    if (!o.nufus) return '';
    var s = esc(ad) + ' ' + o.nufus.y + ' yılında ' + VK.fmt(o.nufus.v, { ondalik: 0 }) + ' kişilik nüfusuyla ' + kapsam + ' ' + o.nufus.r + '. sırada.';
    if (o.nufus.d != null && isFinite(o.nufus.d)) s += ' ' + o.nufus.y0 + '–' + o.nufus.y + ' arasında nüfus ' + (Math.abs(o.nufus.d) < 0.5 ? 'hemen hemen aynı kaldı' : '%' + nf(Math.abs(o.nufus.d), 1) + (o.nufus.d > 0 ? ' arttı' : ' azaldı')) + '.';
    return s;
  }
  /* bulunma eki: Ankara'da, İzmir'de, Muş'ta, Tokat'ta */
  function deEki(ad) {
    var a = String(ad).toLocaleLowerCase('tr'), v = (a.match(/[aeıioöuü](?=[^aeıioöuü]*$)/) || ['e'])[0], son = a.slice(-1);
    return ad + '\'' + ('fstkçşhp'.indexOf(son) >= 0 ? 't' : 'd') + ('aıou'.indexOf(v) >= 0 ? 'a' : 'e');
  }
  function kisaMetin(t, max) {
    if (!t) return '';
    var c = t.split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9])/), out = '';
    for (var i = 0; i < c.length; i++) { if ((out + ' ' + c[i]).length > max && out) break; out = out ? out + ' ' + c[i] : c[i]; }
    return out.length > max + 40 ? out.slice(0, max).replace(/\s+\S*$/, '') + '…' : out;
  }
  function fotoHtml(f, cls) {
    if (!f) return '';
    return '<figure class="' + cls + '"><img src="' + esc(f.src) + '" alt="" loading="lazy" decoding="async"><figcaption><a href="' + esc(f.sayfa) + '" target="_blank" rel="noopener">Fotoğraf: ' + esc(f.yazar || 'Wikimedia Commons') + (f.lisans ? ', ' + esc(f.lisans) : '') + '</a></figcaption></figure>';
  }
  /* fotoğraf yoksa resim alanında yalnızca ad görünür */
  function adPanel(ad, cls) { return '<figure class="' + cls + ' is-ad" aria-hidden="true"><span>' + esc(ad) + '</span></figure>'; }
  function wikiIl(il) { return window.VKWiki ? VKWiki.il(il.kod, il.ad) : Promise.resolve(null); }
  function wikiIlce(x) { var il = VK.byKod[x.plaka]; return window.VKWiki ? VKWiki.ilce(x.plaka, il.ad, x.ad, !!x.merkez) : Promise.resolve(null); }

  var POP = { el: null, tok: 0, son: null };
  function popKapat() { if (POP.el && !POP.el.hidden) { POP.el.hidden = true; if (POP.son && POP.son.focus) try { POP.son.focus({ preventScroll: true }); } catch (e) { /* */ } } }
  function popKonum(ev) {
    var el = POP.el, mob = innerWidth < 700;
    el.classList.toggle('is-sheet', mob);
    if (mob) { el.style.left = el.style.top = ''; return; }
    var w = el.offsetWidth, h = el.offsetHeight, x = ev ? ev.clientX : innerWidth / 2, y = ev ? ev.clientY : innerHeight / 2;
    var l = x + 18 + w > innerWidth - 12 ? x - w - 18 : x + 18;
    el.style.left = Math.max(12, l) + 'px';
    el.style.top = Math.max(12, Math.min(innerHeight - h - 12, y - h / 2)) + 'px';
  }
  function popAc(html, ev, wiki, ad) {
    POP.el = POP.el || $('pop');
    var tok = ++POP.tok; POP.son = document.activeElement; POP.ev = ev ? { clientX: ev.clientX, clientY: ev.clientY } : null;
    hideTip();
    POP.el.innerHTML = '<button class="vk-pop__x" type="button" aria-label="Kapat">×</button><div class="vk-pop__img is-yukl" data-w="img"></div><div class="vk-pop__b">' + html + '</div>';
    POP.el.hidden = false; popKonum(POP.ev);
    POP.el.querySelector('.vk-pop__x').onclick = popKapat;
    var ilk = POP.el.querySelector('.vk-pop__act a'); if (ilk) ilk.focus({ preventScroll: true });
    wiki.then(function (w) {
      if (tok !== POP.tok || POP.el.hidden) return;
      var im = POP.el.querySelector('[data-w=img]'), tx = POP.el.querySelector('[data-w=txt]');
      im.outerHTML = w && w.foto ? fotoHtml(w.foto, 'vk-pop__img') : adPanel(ad, 'vk-pop__img');
      if (tx) tx.innerHTML = w && w.metin ? esc(kisaMetin(w.metin, 230)) + (w.vikipedi ? ' <a href="' + esc(w.vikipedi) + '" target="_blank" rel="noopener" class="vk-pop__wp">Vikipedi</a>' : '') : (w && w.aciklama ? esc(w.aciklama) : '');
      if (tx && !tx.textContent.trim()) tx.remove();
      popKonum(POP.ev);
    }, function () { var im = POP.el.querySelector('[data-w=img]'); if (im) im.outerHTML = adPanel(ad, 'vk-pop__img'); var tx = POP.el.querySelector('[data-w=txt]'); if (tx) tx.remove(); });
  }
  function kpiHtml(list) { return '<dl class="vk-pop__kpi">' + list.filter(Boolean).map(function (k) { return '<div><dt>' + k[0] + '</dt><dd>' + k[1] + (k[2] ? '<small>' + k[2] + '</small>' : '') + '</dd></div>'; }).join('') + '</dl>'; }
  function popIl(idx, ev) {
    POP.bek = null;
    var il = VK.iller[idx], o = ilSayilar(idx), k = [];
    if (o.nufus) k.push(['Nüfus, ' + o.nufus.y, VK.fmt(o.nufus.v, { ondalik: 0 }), o.nufus.n + ' il içinde ' + o.nufus.r + '.']);
    if (o.alan) k.push(['Yüzölçümü', nf(o.alan, 0) + ' km²', o.nufus ? nf(o.nufus.v / o.alan, 0) + ' kişi/km²' : '']);
    k.push(['İlçe', String(o.ilceN), il.kod === 6 || VK.BUYUKSEHIR && VK.BUYUKSEHIR.indexOf(il.kod) >= 0 ? 'büyükşehir' : '']);
    if (ST.view === 'tema' && ST.g && ST.arr && ST.arr[idx] != null) k.push([esc(ST.g.ad) + ', ' + curYear(), VK.fmt(ST.arr[idx], ST.g) + ' <span class="u">' + esc(ST.g.birim || '') + '</span>', ST.rk && ST.rk.r[idx] ? ST.rk.n + ' il içinde ' + ST.rk.r[idx] + '.' : '']);
    var h = '<p class="vk-pop__meta">' + esc(il.bolge) + ' Bölgesi, plaka ' + il.kod + '</p><h2 class="vk-pop__h" id="pop-h">' + esc(il.ad) + '</h2>' +
      '<p class="vk-pop__txt" data-w="txt"><span class="vk-skel"></span><span class="vk-skel vk-skel--k"></span></p>' + kpiHtml(k) +
      '<div class="vk-pop__act"><a class="btn btn--sm btn--wine" href="#/il/' + il.slug + '" data-track="Önizleme: il profili">Profili aç</a>' +
      '<a class="btn btn--sm" href="#/il/' + il.slug + '?ilce=1" data-track="Önizleme: ilçeler">İlçeler</a>' +
      '<a class="btn btn--sm" href="#/karsilastir?' + new URLSearchParams({ d: 'il', s: il.slug, oto: '1' }) + '" data-track="Önizleme: karşılaştır">Karşılaştır</a></div>';
    popAc(h, ev, wikiIl(il), il.ad);
  }
  function popIlce(x, ev) {
    var il = VK.byKod[x.plaka];
    var h0 = function (o) {
      var k = [];
      if (o.nufus) k.push(['Nüfus, ' + o.nufus.y, VK.fmt(o.nufus.v, { ondalik: 0 }), o.nufus.n + ' ilçe içinde ' + o.nufus.r + '.']);
      if (o.alan) k.push(['Yüzölçümü', nf(o.alan, 0) + ' km²', o.nufus ? nf(o.nufus.v / o.alan, 0) + ' kişi/km²' : '']);
      if (ST.ig && ST.idet0 && ST.idet0.plaka === x.plaka) {
        var g = ST.ds.ilceByKod && ST.ds.ilceByKod[ST.ig];
        var gg = g || (ST.ds.ilce_gostergeler || []).filter(function (q) { return q.kod === ST.ig; })[0];
        if (gg && gg !== (o.nufus && o.nufus.g)) {
          var ys = VK.ilceYears(ST.idet0, gg.kod), y = ys[ys.length - 1], m = y && VK.ilceVals(ST.idet0, gg.kod, y);
          if (m && m[x.kod] != null) k.push([esc(gg.ad) + ', ' + y, VK.fmt(m[x.kod], gg) + ' <span class="u">' + esc(gg.birim || '') + '</span>', '']);
        }
      }
      return '<p class="vk-pop__meta">' + esc(il.ad) + ' ili' + (x.merkez ? ', merkez ilçe' : '') + '</p><h2 class="vk-pop__h" id="pop-h">' + esc(ilceAdi(x)) + '</h2>' +
        '<p class="vk-pop__txt" data-w="txt"><span class="vk-skel"></span><span class="vk-skel vk-skel--k"></span></p>' + kpiHtml(k) +
        '<div class="vk-pop__act"><a class="btn btn--sm btn--wine" href="#/il/' + il.slug + '/' + x.slug + '" data-track="Önizleme: ilçe profili">Profili aç</a>' +
        (ST.ds.detay[x.plaka] ? '<a class="btn btn--sm" href="#/karsilastir?' + new URLSearchParams({ d: 'ilce', s: String(x.kod), oto: '1' }) + '" data-track="Önizleme: ilçe karşılaştır">Karşılaştır</a>' : '') + '</div>';
    };
    var bek = POP.bek = {};
    loadDetay(x.plaka).then(function (det) { if (POP.bek !== bek) return; ST.idet0 = det ? Object.assign(det, { plaka: x.plaka }) : null; popAc(h0(ilceSayilar(x, det)), ev, wikiIlce(x), ilceAdi(x)); });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') popKapat(); });
    document.addEventListener('click', function (e) {
      if (!POP.el || POP.el.hidden) return;
      if (POP.el.contains(e.target)) { if (e.target.closest('.vk-pop__act a')) POP.el.hidden = true; return; }
      if (e.target.closest('#map path[data-i], #ilce-map path[data-k]')) return;
      popKapat();
    }, true);
    addEventListener('resize', function () { if (POP.el && !POP.el.hidden) popKonum(null); });
  }

  /* Profil başındaki tanıtım: fotoğraf, kısa tanıtım ve kimlik kartı */
  function kimlikHtml(list) {
    return '<dl class="vk-kimlik">' + list.filter(function (x) { return x && x[1] != null && x[1] !== ''; }).map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>';
  }
  function siteLink(u) { if (!u) return null; var h = u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); return /^https?:\/\//.test(u) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(h) + '</a>' : null; }
  function tanitCiz(el, tok, ad, sayilar, kapsam, temel, wiki) {
    var cumle = sayilarCumle(ad, sayilar, kapsam);
    var ciz = function (w) {
      if (el._tok !== tok) return;
      var metin = w && w.metin ? kisaMetin(w.metin, 620) : '';
      var ek = w ? [['Rakım', w.rakim != null ? nf(w.rakim, 0) + ' m' : null], ['Kuruluş', w.kurulus], ['Telefon kodu', w.tel ? '0' + w.tel.replace(/^0/, '') : null], ['Posta kodu', w.posta], ['Resmî site', siteLink(w.site)]] : [];
      el.innerHTML = (w && w.foto ? fotoHtml(w.foto, 'vk-tanit__foto') : adPanel(ad, 'vk-tanit__foto')) +
        '<div class="vk-tanit__b">' + (cumle ? '<p class="vk-tanit__lead">' + cumle + '</p>' : '') +
        (metin ? '<p class="vk-tanit__txt">' + esc(metin) + (w.vikipedi ? ' <a href="' + esc(w.vikipedi) + '" target="_blank" rel="noopener">Vikipedi\'de devamı</a>' : '') + '</p>' : '') +
        kimlikHtml(temel.concat(ek)) +
        (w && (w.metin || w.foto) ? '<p class="vk-tanit__src">Tanıtım metni Vikipedi\'den (CC BY-SA 4.0), bilgiler Wikidata\'dan alınmıştır; sayılar Veri Köprüsü verisidir.</p>' : '') + '</div>';
      el.classList.add('has-foto');
      el.hidden = false;
    };
    ciz(null);
    wiki.then(ciz, function () { /* yalnızca sitenin verisi kalır */ });
  }
  /* ---------- Resmî bağlantılar: belediye, kaymakamlık, valilik, açık veri portalı ----------
     Adresler belediye_linkleri.py ile sayfası açılıp doğrulanarak toplanır; doğrulanamayan gösterilmez. */
  var resmiP = null;
  function loadResmi() { if (!resmiP) resmiP = fileJson('veri/otomatik/belediye_linkleri.json'); return resmiP; }
  // Belediyelerin açık veri portalları (veri setlerini doğrudan yayımlayan belediyeler)
  var ACIK_VERI = { 34: 'https://data.ibb.gov.tr', 6: 'https://seffaf.ankara.bel.tr', 35: 'https://acikveri.bizizmir.com', 7: 'https://acikveri.antalya.bel.tr',
    41: 'https://veri.kocaeli.bel.tr', 42: 'https://acikveri.konya.bel.tr', 38: 'https://acikveri.kayseri.bel.tr', 17: 'https://acikveri.canakkale.bel.tr' };
  var ACIK_VERI_ILCE = { 'kucukcekmece': 'https://acikveri.kucukcekmece.bel.tr', 'beyoglu': 'https://acikveri.beyoglu.bel.tr' };
  var IKON_DIS = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
  function resmiLink(url, ad, iz) { return '<a class="vk-resmi__a" href="' + esc(url) + '" target="_blank" rel="noopener" data-track="Resmî bağlantı: ' + esc(iz) + '">' + esc(ad) + IKON_DIS + '</a>'; }
  function resmiIl(idx) {
    var el = $('il-resmi'); if (!el) return; var il = VK.iller[idx], tok = el._tok = {}; el.hidden = true;
    loadResmi().then(function (d) {
      if (el._tok !== tok || !d) return;
      var r = (d.il || {})[il.kod] || {}, h = [];
      if (r.belediye) h.push(resmiLink(r.belediye, il.ad + (r.buyuksehir ? ' Büyükşehir Belediyesi' : ' Belediyesi'), il.ad + ' belediye'));
      if (r.valilik) h.push(resmiLink(r.valilik, il.ad + ' Valiliği', il.ad + ' valilik'));
      if (ACIK_VERI[il.kod]) h.push(resmiLink(ACIK_VERI[il.kod], 'Açık veri portalı', il.ad + ' açık veri'));
      el.innerHTML = h.length ? '<span class="vk-resmi__h">Resmî siteler</span>' + h.join('') : '';
      el.hidden = !h.length;
    });
  }
  function resmiIlce(x) {
    var el = $('ilcep-resmi'); if (!el) return; var tok = el._tok = {}; el.hidden = true;
    var il = VK.byKod[x.plaka];
    loadResmi().then(function (d) {
      if (el._tok !== tok || !d) return;
      var r = (d.ilce || {})[x.kod] || {}, ri = (d.il || {})[x.plaka] || {}, h = [];
      if (r.belediye) h.push(resmiLink(r.belediye, x.ad + ' Belediyesi', ilceAdi(x) + ' belediye'));
      else if (x.merkez && ri.belediye && !ri.buyuksehir) h.push(resmiLink(ri.belediye, il.ad + ' Belediyesi', il.ad + ' belediye'));
      if (r.kaymakamlik) h.push(resmiLink(r.kaymakamlik, x.ad + ' Kaymakamlığı', ilceAdi(x) + ' kaymakamlık'));
      if (ri.buyuksehir && ri.belediye) h.push(resmiLink(ri.belediye, il.ad + ' Büyükşehir Belediyesi', il.ad + ' belediye'));
      if (ri.valilik) h.push(resmiLink(ri.valilik, il.ad + ' Valiliği', il.ad + ' valilik'));
      var av = ACIK_VERI_ILCE[x.slug] || ACIK_VERI[x.plaka];
      if (av) h.push(resmiLink(av, ACIK_VERI_ILCE[x.slug] ? 'Belediyenin açık veri portalı' : il.ad + ' açık veri portalı', ilceAdi(x) + ' açık veri'));
      el.innerHTML = h.length ? '<span class="vk-resmi__h">Resmî siteler</span>' + h.join('') : '';
      el.hidden = !h.length;
    });
  }
  /* ---------- Tarım ve hayvancılık (TÜİK MEDAS ayrıntı dökümü) ---------- */
  var tarimKatP = null, tarimP = {};
  function loadTarimKat() { if (!tarimKatP) tarimKatP = fileJson('veri/otomatik/tuik_medas_katalog.json'); return tarimKatP; }
  function loadTarim(pl) { var k = ('0' + pl).slice(-2); if (!tarimP[k]) tarimP[k] = fileJson('veri/otomatik/tuik_medas_tarim_' + k + '.json'); return tarimP[k]; }
  function tarimCiz(pre, ad, deg, kat, yil) {
    var kod = kat.kodlar, satir = [];
    Object.keys(deg || {}).forEach(function (i) { var x = kod[+i]; if (x && deg[i] > 0) satir.push({ x: x, v: deg[i] }); });
    var el = $(pre + '-tarim');
    if (!satir.length) { el.hidden = true; return; }
    var g = function (gr) { return satir.filter(function (r) { return r.x.g === gr; }); };
    var top = function (gr) { return g(gr).reduce(function (s, r) { return s + r.v; }, 0); };
    var kart = function (baslik, deger, birim) { return '<div class="vk-tkart"><span>' + esc(baslik) + '</span><b>' + nf(deger, 0) + '</b><small>' + esc(birim) + '</small></div>'; };
    var h = '';
    var hay = g('H');
    if (hay.length) h += '<h3 class="vk-h3">Hayvancılık</h3><div class="vk-tkartlar">' + hay.map(function (r) { return kart(r.x.a.replace(/ sayısı$/, ''), r.v, r.x.b); }).join('') + '</div>';
    var tr = top('TR'), bd = top('BD'), alet = g('A').sort(function (a, b) { return b.v - a.v; });
    if (tr || bd || alet.length) {
      h += '<h3 class="vk-h3">Alet ve makine</h3><div class="vk-tkartlar">' + (tr ? kart('Traktör', tr, 'adet') : '') + (bd ? kart('Biçerdöver', bd, 'adet') : '') +
        alet.slice(0, 6).map(function (r) { return kart(r.x.a, r.v, 'adet'); }).join('') + '</div>';
    }
    var urun = satir.filter(function (r) { return /^[TMS]$/.test(r.x.g); }).sort(function (a, b) { return b.v - a.v; });
    if (urun.length) {
      var mx = urun[0].v;
      h += '<h3 class="vk-h3">Bitkisel üretim <small>(en çok üretilen ' + Math.min(15, urun.length) + ' ürün, ton)</small></h3><div class="vk-tbar">' +
        urun.slice(0, 15).map(function (r) { return '<div class="vk-tbar__r"><span>' + esc(r.x.a) + ' <em>' + esc(kat.gruplar[r.x.g]) + '</em></span><i style="width:' + Math.max(1.5, r.v / mx * 100).toFixed(1) + '%"></i><b>' + nf(r.v, 0) + '</b></div>'; }).join('') + '</div>';
    }
    var alan = g('AL').sort(function (a, b) { return b.v - a.v; });
    var tum = urun.concat(alet);
    if (tum.length > 15 || alan.length) {
      h += '<details class="vk-tdetay"><summary>Bütün ürünler, tarım alanları ve alet-makine dökümü (' + (urun.length + alet.length + alan.length) + ' kalem)</summary><div class="vk-tablewrap"><table class="vk-table"><thead><tr><th>Grup</th><th>Kalem</th><th class="num">Değer</th><th>Birim</th></tr></thead><tbody>' +
        alan.concat(urun, alet).map(function (r) { return '<tr><td>' + esc(kat.gruplar[r.x.g]) + '</td><td>' + esc(r.x.a) + '</td><td class="num">' + nf(r.v, 0) + '</td><td>' + esc(r.x.b) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
    }
    $(pre + '-tarim-sub').innerHTML = esc(ad + ', ' + yil + ' yılı. ') + sabitKaynak('tuik_medas', 'TÜİK hayvancılık, bitkisel üretim ve tarımsal alet-makine istatistikleri (MEDAS)') + '.';
    $(pre + '-tarim-icerik').innerHTML = h;
    el.hidden = false;
  }
  function tarimIl(idx) {
    var el = $('il-tarim'); if (!el) return;
    var il = VK.iller[idx], tok = el._tok = {}; el.hidden = true;
    Promise.all([loadTarimKat(), loadTarim(il.kod)]).then(function (r) {
      if (el._tok !== tok || !r[0] || !r[1]) return;
      tarimCiz('il', il.ad, r[1].il, r[0], r[1].yil);
    });
  }
  function tarimIlce(x) {
    var el = $('ilce-tarim'); if (!el) return;
    var tok = el._tok = {}; el.hidden = true;
    Promise.all([loadTarimKat(), loadTarim(Math.floor(x.kod / 1000))]).then(function (r) {
      if (el._tok !== tok || !r[0] || !r[1]) return;
      tarimCiz('ilce', ilceAdi(x), (r[1].ilce || {})[String(x.kod)], r[0], r[1].yil);
    });
  }

  /* ---------- Nüfus piramidi (TÜİK ADNKS, il × yaş grubu × cinsiyet) ----------
     Çubuklar ilin kendi nüfusu içindeki payı (%); gri çizgi Türkiye'nin aynı yaş grubundaki payı. */
  var piramitP = null;
  function loadPiramit() { if (!piramitP) piramitP = fileJson('veri/otomatik/tuik_sdmx_piramit.json'); return piramitP; }
  function piramitSvg(dz, tr, yaslar) {
    var top = function (d) { return d.reduce(function (s, x) { return s + x[0] + x[1]; }, 0) || 1; };
    var T = top(dz), TT = top(tr), n = yaslar.length;
    var pay = dz.map(function (x) { return [x[0] / T * 100, x[1] / T * 100]; }), payTr = tr.map(function (x) { return [x[0] / TT * 100, x[1] / TT * 100]; });
    var mx = Math.max.apply(null, pay.concat(payTr).map(function (x) { return Math.max(x[0], x[1]); })) * 1.08;
    var W = 640, orta = 52, satir = 17, gen = (W - orta) / 2 - 10, H = n * satir + 34, x0 = W / 2;
    var sx = function (v) { return v / mx * gen; };
    var h = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Nüfus piramidi">';
    h += '<text x="' + (x0 - orta / 2 - 6) + '" y="12" text-anchor="end" class="vk-pir-bas">Erkek</text><text x="' + (x0 + orta / 2 + 6) + '" y="12" class="vk-pir-bas">Kadın</text>';
    var trE = [], trK = [];
    for (var i = 0; i < n; i++) {
      var j = n - 1 - i, y = 20 + i * satir, e = pay[j][0], k = pay[j][1];
      var bilgi = yaslar[j] + ' yaş: erkek ' + nf(dz[j][0], 0) + ' (%' + nf(e, 1) + '), kadın ' + nf(dz[j][1], 0) + ' (%' + nf(k, 1) + '); Türkiye %' + nf(payTr[j][0], 1) + ' / %' + nf(payTr[j][1], 1);
      h += '<g class="vk-pir-sat"><title>' + esc(bilgi) + '</title>' +
        '<rect class="vk-pir-e" x="' + (x0 - orta / 2 - sx(e)).toFixed(1) + '" y="' + y + '" width="' + Math.max(1, sx(e)).toFixed(1) + '" height="' + (satir - 3) + '" rx="2"/>' +
        '<rect class="vk-pir-k" x="' + (x0 + orta / 2).toFixed(1) + '" y="' + y + '" width="' + Math.max(1, sx(k)).toFixed(1) + '" height="' + (satir - 3) + '" rx="2"/>' +
        '<text x="' + x0 + '" y="' + (y + satir - 6) + '" text-anchor="middle" class="vk-pir-yas">' + esc(yaslar[j]) + '</text></g>';
      var ym = y + (satir - 3) / 2;
      trE.push((x0 - orta / 2 - sx(payTr[j][0])).toFixed(1) + ',' + ym.toFixed(1));
      trK.push((x0 + orta / 2 + sx(payTr[j][1])).toFixed(1) + ',' + ym.toFixed(1));
    }
    h += '<polyline class="vk-pir-tr" points="' + trE.join(' ') + '"/><polyline class="vk-pir-tr" points="' + trK.join(' ') + '"/>';
    return h + '</svg>';
  }
  function piramitOzet(dz, yaslar) {
    var top = 0, cocuk = 0, yasli = 0, cal = 0, e = 0, k = 0;
    dz.forEach(function (x, i) {
      var s = x[0] + x[1], alt = parseInt(yaslar[i], 10); top += s; e += x[0]; k += x[1];
      if (alt < 15) cocuk += s; else if (alt >= 65) yasli += s; else cal += s;
    });
    var co = e / k * 100;
    var kutu = function (b, d, a) { return '<div class="vk-pir-kutu"><span>' + b + '</span><strong>' + d + '</strong>' + (a ? '<small>' + a + '</small>' : '') + '</div>'; };
    return kutu('0–14 yaş payı', '%' + nf(cocuk / top * 100, 1)) + kutu('65 ve üzeri payı', '%' + nf(yasli / top * 100, 1)) +
      kutu('Yaş bağımlılık oranı', nf((cocuk + yasli) / cal * 100, 1), 'Çalışma çağındaki (15–64) her 100 kişiye düşen çocuk (0–14) ve yaşlı (65+) sayısı') +
      kutu('Cinsiyet oranı', nf(co, 1), 'Her 100 kadına düşen erkek sayısı · ' + (co > 101 ? 'erkek nüfus fazla' : co < 99 ? 'kadın nüfus fazla' : 'dengeli'));
  }
  function piramitIl(idx) {
    var el = $('il-piramit'); if (!el) return;
    var il = VK.iller[idx], tok = el._tok = {}; el.hidden = true;
    loadPiramit().then(function (d) {
      if (el._tok !== tok || !d || !d.il || !d.il[String(il.kod)]) return;
      var dz = d.il[String(il.kod)];
      $('il-piramit-svg').innerHTML = piramitSvg(dz, d.tr, d.yaslar) + '<p class="vk-pir-not"><span class="vk-pir-lej vk-pir-lej--e"></span>Erkek <span class="vk-pir-lej vk-pir-lej--k"></span>Kadın <span class="vk-pir-lej vk-pir-lej--tr"></span>Türkiye (aynı yaş grubunun payı)</p>';
      $('il-piramit-ozet').innerHTML = piramitOzet(dz, d.yaslar);
      $('il-piramit-sub').innerHTML = esc(il.ad + ', ' + d.yil + '. Her yaş grubunun il nüfusu içindeki payı. ') + sabitKaynak('tuik_sdmx', 'TÜİK Adrese Dayalı Nüfus Kayıt Sistemi') + '.';
      el.hidden = false;
    });
  }

  /* ---------- Yükseköğretim (YÖK): ilçe başına üniversite birimleri ---------- */
  var uniP = null;
  function loadUni() { if (!uniP) uniP = fileJson('veri/otomatik/yok_ilce_universiteler.json'); return uniP; }
  function uniSatir(u) {
    var p = [];
    if (u.onlisans) p.push(nf(u.onlisans, 0) + ' önlisans');
    if (u.lisans) p.push(nf(u.lisans, 0) + ' lisans');
    if (u.lisansustu) p.push(nf(u.lisansustu, 0) + ' lisansüstü');
    return p.join(', ');
  }
  function uniIl(idx) {
    var el = $('il-uni'); if (!el) return;
    var plaka = VK.iller[idx].kod, tok = el._tok = {};
    el.hidden = true;
    loadUni().then(function (d) {
      if (el._tok !== tok || !d || !d.ilce) return;
      var rows = [];
      Object.keys(d.ilce).forEach(function (k) { if (Math.floor(+k / 1000) !== plaka) return; d.ilce[k].forEach(function (u) { rows.push({ k: +k, u: u }); }); });
      if (!rows.length) return;
      rows.sort(function (a, b) { return b.u.ogrenci - a.u.ogrenci; });
      var unis = {}, ilc = {}, top = 0; rows.forEach(function (r) { unis[r.u.universite] = 1; ilc[r.k] = 1; top += r.u.ogrenci - (r.u.acik || 0); });
      $('il-uni-sub').textContent = Object.keys(unis).length + ' üniversitenin ' + Object.keys(ilc).length + ' ilçedeki birimlerinde ' + nf(top, 0) + ' öğrenci (açık öğretim hariç), ' + d.ogretim_yili + ' öğretim yılı. Kaynak: YÖK.';
      $('il-uni-table').innerHTML = '<thead><tr><th>İlçe</th><th>Üniversite</th><th>Tür</th><th class="num">Öğrenci</th><th class="num">Önlisans</th><th class="num">Lisans</th><th class="num">Lisansüstü</th></tr></thead><tbody>' +
        rows.map(function (r) { var x = VK.ilceByKod[r.k]; return '<tr><td>' + (x ? '<a href="#/il/' + VK.iller[idx].slug + '/' + x.slug + '">' + esc(x.ad) + '</a>' : '—') + '</td><td>' + esc(r.u.universite) + '</td><td>' + esc(r.u.tur) + '</td><td class="num">' + nf(r.u.ogrenci - (r.u.acik || 0), 0) + '</td><td class="num">' + (r.u.onlisans ? nf(r.u.onlisans, 0) : '—') + '</td><td class="num">' + (r.u.lisans ? nf(r.u.lisans, 0) : '—') + '</td><td class="num">' + (r.u.lisansustu ? nf(r.u.lisansustu, 0) : '—') + '</td></tr>'; }).join('') + '</tbody>';
      document.querySelectorAll('[data-kaynak="yok"]').forEach(function (p) { p.innerHTML = sabitKaynak('yok') + ', Tablo 102 (öğrenim görülen il ve ilçelere göre öğrenci sayıları).'; });
      el.hidden = false;
    });
  }
  function uniIlce(x) {
    var el = $('ilce-uni'); if (!el) return;
    var tok = el._tok = {};
    el.hidden = true;
    loadUni().then(function (d) {
      if (el._tok !== tok || !d || !d.ilce) return;
      var list = d.ilce[String(x.kod)] || [];
      el.hidden = false;
      if (!list.length) {
        $('ilce-uni-sub').textContent = ilceAdi(x) + ' ilçesinde ' + d.ogretim_yili + ' öğretim yılında üniversite birimi (fakülte, yüksekokul ya da meslek yüksekokulu) bulunmuyor. Kaynak: YÖK.';
        $('ilce-uni-list').innerHTML = ''; return;
      }
      var top = list.reduce(function (s, u) { return s + u.ogrenci - (u.acik || 0); }, 0);
      $('ilce-uni-sub').textContent = ilceAdi(x) + ' ilçesinde ' + list.length + ' üniversitenin birimi var; toplam ' + nf(top, 0) + ' öğrenci okuyor (' + d.ogretim_yili + ' öğretim yılı, açık öğretim hariç). Önlisans öğrencileri meslek yüksekokullarındadır. Kaynak: YÖK.';
      $('ilce-uni-list').innerHTML = list.map(function (u) {
        var n = u.ogrenci - (u.acik || 0);
        var tip = u.onlisans && !u.lisans && !u.lisansustu ? 'Meslek yüksekokulu' : u.onlisans ? 'Meslek yüksekokulu ve fakülte' : 'Fakülte / yüksekokul';
        return '<article class="panel vk-unikart"><h3>' + esc(u.universite) + '</h3><p class="vk-meta">' + esc(u.tur) + ' · ' + tip + '</p><b>' + nf(n, 0) + '<small> öğrenci</small></b><p>' + esc(uniSatir(u)) + '</p></article>';
      }).join('');
    });
  }


  /* Kimlik kartı ek bilgileri: sitenin kendi verisinden son yıl değerleri (gösterge yoksa satır çıkmaz).
     Kodlar önce, bulunamazsa ad kalıbı denenir; her değerin yanında yılı ve gerektiğinde sırası yazılır. */
  function gBul(gs, kodlar, re) {
    var by = {}; (gs || []).forEach(function (g) { by[g.kod] = g; });
    for (var i = 0; i < kodlar.length; i++) if (by[kodlar[i]]) return by[kodlar[i]];
    return re ? (gs || []).filter(function (g) { return re.test(g.ad); })[0] || null : null;
  }
  function ilSon(g, idx) {
    if (!g) return null;
    var ys = VK.years(ST.ds, g.kod);
    for (var k = ys.length - 1; k >= 0; k--) { var a = VK.values(ST.ds, g.kod, ys[k]); if (a && a[idx] != null) { var rk = VK.ranks(a, g.yon || 'yuksek_iyi'); return { v: a[idx], y: ys[k], r: rk.r[idx], n: rk.n, a: a }; } }
    return null;
  }
  function ilceSon(det, g, kod) {
    if (!g || !det) return null;
    var ys = VK.ilceYears(det, g.kod);
    for (var k = ys.length - 1; k >= 0; k--) { var m = VK.ilceVals(det, g.kod, ys[k]); if (m && m[kod] != null) return { v: m[kod], y: ys[k], m: m }; }
    return null;
  }
  function kDeger(o, g, ek) { return o ? VK.fmt(o.v, g) + (ek || '') + ' <small>(' + o.y + ')</small>' : null; }
  function ilEkBilgi(idx, o) {
    var gs = ST.ds.gostergeler, out = [];
    if (o.nufus && o.nufus.g) {
      var a = VK.values(ST.ds, o.nufus.g.kod, o.nufus.y) || [], t = VK.turkiye(ST.ds, o.nufus.g, o.nufus.y);
      if (t && t.v) out.push(['Türkiye nüfusundaki payı', '%' + nf(o.nufus.v / t.v * 100, 2) + ' <small>(' + o.nufus.y + ')</small>']);
    }
    var sat = function (ad, kodlar, re, bicim) {
      var g = gBul(gs, kodlar, re), x = ilSon(g, idx); if (!x) return;
      out.push([ad, bicim ? bicim(x, g) : kDeger(x, g, g.birim && !/^(Kişi|Yaş)$/.test(g.birim) ? ' ' + esc(g.birim) : (g.birim === 'Yaş' ? ' yaş' : ''))]);
    };
    var sirali = function (x, g, b) { return VK.fmt(x.v, g) + (b || '') + ' <small>(' + x.y + ', ' + x.r + '. sıra)</small>'; };
    sat('Ortanca yaş', ['tuik_nufus_t23'], /^ortanca yaş$/i);
    sat('Yıllık nüfus artış hızı', ['tuik_nufus_t29_yillik_nufus_art', 'tuik_nufus_t38'], /yıllık nüfus artış hızı/i, function (x, g) { return VK.fmt(x.v, Object.assign({}, g, { ondalik: 1 })) + ' ‰ <small>(' + x.y + ')</small>'; });
    sat('Ortalama hanehalkı büyüklüğü', ['tuik_nufus_t25', 'cip_nfs_gk069_o005'], /ortalama hane ?halkı büyüklüğü/i, function (x, g) { return VK.fmt(x.v, Object.assign({}, g, { ondalik: 2 })) + ' kişi <small>(' + x.y + ')</small>'; });
    sat('Kişi başına GSYH', ['cip_uhs_gk095_o0011'], null, function (x, g) { return VK.fmt(x.v, Object.assign({}, g, { ondalik: 0 })) + ' $ <small>(' + x.y + ', ' + x.r + '. sıra)</small>'; });
    sat('İşsizlik oranı', ['cip_isgd_gk18575_o18504'], /^işsizlik oranı$/i, function (x, g) { return '%' + VK.fmt(x.v, Object.assign({}, g, { ondalik: 1 })) + ' <small>(' + x.y + ')</small>'; });
    sat('İhracat', ['tim_ihracat'], null, function (x) { return nf(x.v / 1000, x.v < 1e5 ? 1 : 0) + ' milyon $ <small>(' + x.y + ', ' + x.r + '. sıra)</small>'; });
    sat('SEGE gelişmişlik', ['sege_il_sira'], null, function (x) {
      var k = ilSon(gBul(gs, ['sege_il_kademe']), idx);
      return x.v + '. sıra' + (k && k.y === x.y ? ', ' + k.v + '. kademe' : '') + ' <small>(' + x.y + ')</small>';
    });
    return out;
  }
  function ilceEkBilgi(x, det, o) {
    var gs = ST.ds.ilce_gostergeler || [], out = [], il = VK.byKod[x.plaka];
    if (o.nufus) {
      var t = VK.ilceTrSira(det, o.nufus.g.kod, x.kod);
      if (t && t.y === o.nufus.y) out.push(['Türkiye\'deki nüfus sırası', t.r + ' <small>(' + t.n + ' ilçe, ' + t.y + ')</small>']);
      var m = VK.ilceVals(det, o.nufus.g.kod, o.nufus.y) || {}, top = 0; Object.keys(m).forEach(function (k) { top += m[k] || 0; });
      if (top) out.push(['İl nüfusundaki payı', '%' + nf(o.nufus.v / top * 100, 1) + ' <small>(' + o.nufus.y + ')</small>']);
    }
    var mer = ilceSon(det, gBul(gs, ['tuik_ilce_nufus_t22_il_ve_ilce']), x.kod), tp = ilceSon(det, gBul(gs, ['tuik_ilce_nufus_t22_toplam']), x.kod);
    if (mer && tp && tp.v && mer.y === tp.y) out.push(['İlçe merkezinde yaşayan', '%' + nf(mer.v / tp.v * 100, 1) + ' <small>(' + mer.y + ')</small>']);
    var ah = ilceSon(det, gBul(gs, ['tuik_ilce_nufus_t38'], /yıllık nüfus artış hızı/i), x.kod);
    if (ah) out.push(['Yıllık nüfus artış hızı', nf(ah.v, 1) + ' ‰ <small>(' + ah.y + ')</small>']);
    var dg = ilceSon(det, gBul(gs, ['tdb_ilce_dogum_il_ilce_c'], /doğum/i), x.kod);
    if (dg && o.nufus) { var ny = VK.ilceVals(det, o.nufus.g.kod, dg.y); var nv = ny && ny[x.kod]; if (nv) out.push(['Kaba doğum hızı', nf(dg.v / nv * 1000, 1) + ' ‰ <small>(' + dg.y + ')</small>']); }
    var sg = ilceSon(det, gBul(gs, ['sege_ilce_sira']), x.kod), sk = ilceSon(det, gBul(gs, ['sege_ilce_skor']), x.kod);
    if (sg) out.push(['SEGE gelişmişlik', sg.v + '. sıra <small>(973 ilçe, ' + sg.y + ')</small>']);
    else if (sk) out.push(['SEGE gelişmişlik skoru', nf(sk.v, 3) + ' <small>(' + sk.y + ')</small>']);
    var dr = ilceSon(det, gBul(gs, ['drn_10bin']), x.kod);
    if (dr) out.push(['10 bin kişiye dernek', nf(dr.v, 1) + ' <small>(' + dr.y + ')</small>']);
    var yo = ilceSon(det, gBul(gs, ['yok_ilce_ogrenci']), x.kod);
    if (yo && yo.v > 0) out.push(['Üniversite öğrencisi', nf(yo.v, 0) + ' <small>(' + yo.y + ')</small>']);
    var kg = ilceSon(det, gBul(gs, ['ktb_ilce_gelis']), x.kod);
    if (kg && kg.v > 0) out.push(['Konaklama tesislerine geliş', nf(kg.v, 0) + ' <small>(' + kg.y + ')</small>']);
    var ta = ilceSon(det, gBul(gs, ['cip_ilce_btur_gk4056122_o32001']), x.kod);
    if (ta && ta.v > 0) out.push(['Tarım alanı', nf(ta.v / 1000, 0) + ' km² <small>(' + ta.y + (o.alan ? ', yüzölçümünün %' + nf(Math.min(100, ta.v / 1000 / o.alan * 100), 0) : '') + ')</small>']);
    // başlıca tarım ürünleri: son yılda en çok üretilen üç ürün (ton)
    var urun = gs.filter(function (g) { return /^trm_ilce_uretim_/.test(g.kod) && !/silajlık|yonca/i.test(g.ad); }).map(function (g) { var s = ilceSon(det, g, x.kod); return s && s.v > 0 ? { ad: g.ad.replace(/ üretimi$/i, ''), v: s.v, y: s.y } : null; }).filter(Boolean);
    if (urun.length) {
      var ys = Math.max.apply(null, urun.map(function (u) { return u.y; }));
      urun = urun.filter(function (u) { return u.y === ys; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 3);
      out.push(['Başlıca tarım ürünleri', urun.map(function (u) { return '<a href="#/urun/' + VK.norm(u.ad).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '">' + esc(u.ad) + '</a>'; }).join(', ') + ' <small>(' + ys + ', üretim miktarına göre)</small>']);
    }
    return out;
  }

  function tanitIl(idx) {
    var el = $('il-tanit'); if (!el) return;
    var il = VK.iller[idx], o = ilSayilar(idx), tok = el._tok = {};
    tanitCiz(el, tok, il.ad, o, 'Türkiye\'de', [
      ['Bölge', esc(il.bolge)], ['Plaka', String(il.kod)],
      ['Nüfus', o.nufus ? VK.fmt(o.nufus.v, { ondalik: 0 }) + ' <small>(' + o.nufus.y + ')</small>' : null],
      ['Yüzölçümü', o.alan ? nf(o.alan, 0) + ' km² <small>(yaklaşık)</small>' : null],
      ['Nüfus yoğunluğu', o.nufus && o.alan ? nf(o.nufus.v / o.alan, 0) + ' kişi/km²' : null],
      ['İlçe sayısı', String(o.ilceN)]
    ].concat(ilEkBilgi(idx, o)), wikiIl(il));
  }
  function tanitIlce(x) {
    var el = $('ilce-tanit'); if (!el) return;
    var il = VK.byKod[x.plaka], tok = el._tok = {};
    el.hidden = true;
    loadDetay(x.plaka).then(function (det) {
      if (el._tok !== tok) return;
      var o = ilceSayilar(x, det);
      tanitCiz(el, tok, ilceAdi(x), o, deEki(il.ad) + ' ilçeler arasında', [
        ['İl', '<a href="#/il/' + il.slug + '">' + esc(il.ad) + '</a>'],
        ['Nüfus', o.nufus ? VK.fmt(o.nufus.v, { ondalik: 0 }) + ' <small>(' + o.nufus.y + ')</small>' : null],
        ['Yüzölçümü', o.alan ? nf(o.alan, 0) + ' km²' : null],
        ['Nüfus yoğunluğu', o.nufus && o.alan ? nf(o.nufus.v / o.alan, 0) + ' kişi/km²' : null]
      ].concat(ilceEkBilgi(x, det, o)), wikiIlce(x));
    });
  }

  function renderIlIlce() {
    var plaka = ST.il + 1, tok = ST.ilceTok = {};
    $('ilce-map').innerHTML = '<p class="vk-meta">Harita yükleniyor…</p>';
    Promise.all([ilceGeo(plaka), loadDetay(plaka)]).then(function (r) {
      if (ST.ilceTok !== tok || !r[0]) return;
      ST.igeo = r[0]; ST.idet = r[1]; ST.iy = null;
      drawIlceSection();
      if (ST.scrollIlce) { ST.scrollIlce = false; $('il-ilce').scrollIntoView({ block: 'start' }); }
    });
  }

  function drawIlceSection() {
    var plaka = ST.il + 1, il = VK.iller[ST.il], geo = ST.igeo, det = ST.idet, gs = det ? ilceGs(det) : [], has = gs.length > 0;
    var list = VK.ilceByPlaka[plaka] || [], nk = det ? det.koyler.length : 0;
    $('ilce-sub').innerHTML = has
      ? esc(list.length + ' ilçe' + (nk ? ' ve ' + nf(nk, 0) + ' köy' : '') + ' için veri var. Bir ilçeye tıklayınca ilçe profili ve köyleri açılır.')
      : esc(il.ad + ' için ilçe verisi şu anda gösterilemiyor. Haritada ' + list.length + ' ilçenin sınırları görünüyor; bir ilçeye tıklayınca yüzölçümü bilgisi açılır.');
    $('ilce-ctrl').hidden = !has; $('ilce-more').hidden = !has; $('ilce-kpi').hidden = !has;
    var g = null, ys = [], y = null, vals = null, rk = null;
    if (has) {
      g = gs.filter(function (x) { return x.kod === ST.ig; })[0] || ilceNufusG(gs) || gs[0]; ST.ig = g.kod;
      ys = VK.ilceYears(det, g.kod); y = ST.iy && ys.indexOf(ST.iy) >= 0 ? ST.iy : ys[ys.length - 1];
      vals = VK.ilceVals(det, g.kod, y) || {}; rk = VK.ilceRanks(vals, g.yon);
      secici($('ilce-chips'), gs, g.kod, function (k) { ST.ig = k; ST.iy = null; drawIlceSection(); }, 'İlçe göstergesi', { yilf: function (x) { return VK.ilceYears(det, x.kod); } });
      $('ilce-year').innerHTML = ys.slice().reverse().map(function (v) { return '<option' + (v === y ? ' selected' : '') + '>' + v + '</option>'; }).join('');
    }
    // Harita
    var col = has ? katRenk(g.kategori) : '#7D1D33', cols = ramp(col);
    var arr = has ? list.map(function (x) { return vals[x.kod]; }) : [], br = has ? breaks(arr) : [];
    // Etiketler: büyük ilçeden küçüğe, çakışanlar atlanır
    var placed = [], lab = geo.ilceler.slice().sort(function (p, q) { return ((VK.ilceByKod[q.kod] || {}).alan || 0) - ((VK.ilceByKod[p.kod] || {}).alan || 0); }).filter(function (x) {
      var w = x.ad.length * 6.1 + 4, h = 13, bx = { l: x.c[0] - w / 2, r: x.c[0] + w / 2, t: x.c[1] - h + 3, b: x.c[1] + 3 };
      if (placed.some(function (p) { return !(bx.r < p.l || bx.l > p.r || bx.b < p.t || bx.t > p.b); })) return false;
      placed.push(bx); return true;
    });
    var labels = '<g class="vk-ilab">' + lab.map(function (x) { return '<text x="' + x.c[0] + '" y="' + x.c[1] + '" text-anchor="middle">' + esc(x.ad) + '</text>'; }).join('') + '</g>';
    $('ilce-map').innerHTML = ilceSvg(geo, function (x) {
      var k = has ? klass(vals[x.kod], br) : -1;
      return ' tabindex="-1" style="' + (has ? (k < 0 ? 'fill:url(#vk-hatch-i)' : 'fill:' + cols[k]) : '') + '"' + (has && k < 0 ? ' class="is-na"' : '');
    }, '<defs><pattern id="vk-hatch-i" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="' + cssv('--soft') + '"/><line x1="0" y1="0" x2="0" y2="5" stroke="' + cssv('--rule') + '" stroke-width="2"/></pattern></defs>').replace('</svg>', labels + '</svg>');
    var svg = $('ilce-map').firstChild;
    svg.addEventListener('mousemove', function (e) { var p = e.target.closest('path[data-k]'); if (p) { ST.tipLock = true; showTip(ilceTip(VK.ilceByKod[+p.dataset.k], g, vals, rk, y), e.clientX, e.clientY); } });
    svg.addEventListener('mouseleave', function () { ST.tipLock = false; hideTip(); });
    svg.addEventListener('click', function (e) { var p = e.target.closest('path[data-k]'); if (p) { hideTip(); popIlce(VK.ilceByKod[+p.dataset.k], e); } });
    $('ilce-map-title').textContent = has ? g.ad + ', ' + il.ad + ' ilçeleri' : il.ad + ' ilçeleri';
    $('ilce-map-meta').innerHTML = has ? esc(y + (g.birim ? ', ' + g.birim : '')) + '. ' + kaynakLink(g) + eskiNot(g) : 'Sınırlar: OCHA / HDX';
    document.querySelectorAll('[data-kaynak="ilce"]').forEach(function (p) { p.innerHTML = has ? kaynakLink(g) : ''; });
    var st = has ? VK.stats(arr) : null, edges = st ? [st.min].concat(br, [st.max]) : [];
    $('ilce-legend').innerHTML = st ? cols.map(function (c, k) { return '<span><i style="background:' + c + '"></i>' + VK.fmt(edges[k], g, true) + '–' + VK.fmt(edges[k + 1], g, true) + '</span>'; }).join('') + (arr.some(function (x) { return x == null; }) ? '<span><i class="na"></i>Veri yok</span>' : '') : '';

    // Sıralama: veri yoksa yüzölçümüne göre
    var rows = list.map(function (x) { return { x: x, v: has ? vals[x.kod] : (VK.ilceAlan(det, x.kod) || {}).v }; }).filter(function (r) { return r.v != null; });
    var gg = has ? g : { ad: 'Yüzölçümü', birim: 'km²', ondalik: 0, yon: 'yuksek_iyi' }, trs = has && det.tr && det.tr[g.kod];
    rows.sort(function (a, b) { return gg.yon === 'dusuk_iyi' ? a.v - b.v : b.v - a.v; });
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v); })) || 1;
    $('ilce-rank-card').querySelector('h3').innerHTML = has ? 'İlçe sıralaması' + (trs && trs.y === +y ? ' <small class="vk-meta">TR: Türkiye\'deki ' + trs.n + ' ilçe içinde sırası</small>' : '') : 'Yüzölçümüne göre ilçeler';
    $('ilce-rank').style.setProperty('--acc', col);
    $('ilce-rank').innerHTML = rows.map(function (r, k) {
      return '<li data-k="' + r.x.kod + '" data-track="İlçe sıralaması: ' + esc(r.x.ad) + '"><span class="n">' + (has ? rk.r[r.x.kod] : k + 1) + '</span><span class="a">' + esc(r.x.ad) + (has && trs ? (function (t) { return t && t.y === +y ? ' <small class="vk-trs" title="Türkiye\'deki ' + t.n + ' ilçe içinde sırası">TR ' + t.r + '.</small>' : ''; })(VK.ilceTrSira(det, gg.kod, r.x.kod)) : '') + '</span><span class="v">' + VK.fmt(r.v, gg, true) + '</span><span class="b"><i style="width:' + (Math.abs(r.v) / mx * 100).toFixed(1) + '%"></i></span></li>';
    }).join('');
    $('ilce-rank').onclick = function (e) { var li = e.target.closest('li[data-k]'); if (li) setHash('il/' + il.slug + '/' + VK.ilceByKod[+li.dataset.k].slug); };
    if (!has) return;

    // İl geneli KPI
    var ilv = VK.ilceIlDegeri(det, g, y), yi = ys.indexOf(y), prev = yi > 0 ? VK.ilceIlDegeri(det, g, ys[yi - 1]) : null;
    var chg = ilv && prev && prev.v ? (ilv.v - prev.v) / Math.abs(prev.v) * 100 : null;
    var good = chg == null || !g.yon || g.yon === 'notr' ? '' : ((g.yon === 'yuksek_iyi') === (chg > 0) ? 'up' : 'down');
    $('ilce-kpi').style.setProperty('--acc', col);
    $('ilce-kpi').innerHTML = '<p class="vk-kpi__l">' + esc(il.ad) + (ilv && ilv.tur === 'ortalama' ? ' ilçelerinin ortalaması, ' : ' ilçelerinin toplamı, ') + y + '</p><p class="vk-kpi__g">' + esc(g.ad) +
      (ilv && ilv.n < list.length ? ' · ' + list.length + ' ilçeden ' + ilv.n + ' ilçenin verisi' + (ilv.tur === 'toplam' ? ' (verisi olmayan ilçeler toplama girmez)' : '') : '') +
      (ilv && ilv.tur === 'ortalama' ? ' · basit ortalama, il değeri değildir' : '') + '</p><p class="vk-kpi__v">' + VK.fmt(ilv ? ilv.v : null, g) + '</p><p class="vk-kpi__u">' + esc(g.birim || '') + '</p>' +
      (chg != null && isFinite(chg) ? '<span class="vk-kpi__chg ' + good + '">' + pctf(chg) + ' önceki yıla göre</span>' : '') +
      spark(ys.map(function (yy) { var t = VK.ilceIlDegeri(det, g, yy); return t ? t.v : null; }), col, 300, 56);

    // Mevcut durum tablosu
    var cols2 = [['ad', 'İlçe'], ['alan', 'Yüzölçümü (km²)', 1]];
    if (nk) cols2.push(['koy', 'Köy sayısı', 1]);
    // Tablo yalnızca seçili göstergenin tema/alt başlığındaki göstergeleri gösterir (yüzlerce sütun yerine)
    var hy = hYer(hiyerarsi(gs), g.kod), tgs = hy ? hy.a.gs : gs;
    ST.itableBaslik = hy ? hy.t.ad + (hy.t.altlar.length > 1 ? ' › ' + hy.a.ad : '') : '';
    tgs.forEach(function (x) { var yy = VK.ilceYears(det, x.kod); cols2.push([x.kod, esc(x.ad) + ' <small>' + yy[yy.length - 1] + '</small>', 1, x]); });
    var trow = list.map(function (x) {
      var o = { x: x, ad: ilceAdi(x), alan: (VK.ilceAlan(det, x.kod) || {}).v, koy: det.koyler.filter(function (k) { return k.ilce === x.kod; }).length };
      tgs.forEach(function (gx) { var yy = VK.ilceYears(det, gx.kod); o[gx.kod] = (VK.ilceVals(det, gx.kod, yy[yy.length - 1]) || {})[x.kod]; });
      return o;
    });
    ST.itable = { cols: cols2, rows: trow };
    $('ilce-table-meta').textContent = ST.itableBaslik ? ST.itableBaslik + ' göstergeleri. Başka bir başlık için yukarıdan tema seçin.' : '';
    drawIlceTable();
    renderIlceIns($('ins-ilce'), VK.ilceInsights(ST.ds, det, plaka, null).slice(0, 8));
  }
  function drawIlceTable() {
    var T = ST.itable, so = ST.isort || { k: 'ad', asc: true }, il = VK.iller[ST.il];
    var rows = T.rows.slice().sort(function (a, b) {
      var x = a[so.k], y = b[so.k]; if (x == null) return 1; if (y == null) return -1;
      if (so.k === 'ad') { if (a.x.merkez !== b.x.merkez) return (a.x.merkez ? -1 : 1) * (so.asc ? 1 : -1); return x.localeCompare(y, 'tr') * (so.asc ? 1 : -1); }
      return (x - y) * (so.asc ? 1 : -1);
    });
    $('ilce-table').innerHTML = '<thead><tr>' + T.cols.map(function (c) { return '<th data-k="' + c[0] + '"' + (c[2] ? ' class="num"' : '') + (so.k === c[0] ? ' aria-sort="' + (so.asc ? 'ascending' : 'descending') + '"' : '') + '>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td><a href="#/il/' + il.slug + '/' + r.x.slug + '">' + esc(r.ad) + '</a></td>' + T.cols.slice(1).map(function (c) {
          var v = r[c[0]]; return '<td class="num">' + (c[3] ? VK.fmt(v, c[3], true) : v == null ? '—' : nf(v, 0)) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody>';
    $('ilce-table').querySelector('thead').onclick = function (e) {
      var th = e.target.closest('th'); if (!th) return; var k = th.dataset.k;
      ST.isort = { k: k, asc: (ST.isort || {}).k === k ? !(ST.isort || {}).asc : k === 'ad' }; drawIlceTable();
    };
  }
  function downloadIlce() {
    var T = ST.itable; if (!T) return;
    var il = VK.iller[ST.il], temiz = function (h) { return h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
    pdfIndir($('ilce-csv'), function () {
      return raporTablo('İlçe tablosu', il.ad + ' ilçeleri', (ST.itableBaslik || '') + ' · ' + T.rows.length + ' ilçe', T.cols.map(function (c, i) { return { b: temiz(c[1]), hiza: i ? 'orta' : 'sol' }; }),
        T.rows.map(function (r) { return { h: T.cols.map(function (c) { var v = c[0] === 'ad' ? r.ad : r[c[0]]; return v == null ? '—' : typeof v === 'number' ? (c[3] ? VK.fmt(v, c[3], true) : nf(v, 0)) : v; }) }; }),
        il.ad + '-ilceler-' + (ST.itableBaslik || ''));
    });
  }
  function downloadIlceCsv() {
    var T = ST.itable; if (!T) return;
    var lines = [T.cols.map(function (c) { return csvCell(c[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()); }).join(';')];
    T.rows.forEach(function (r) { lines.push(T.cols.map(function (c) { var v = c[0] === 'ad' ? r.ad : r[c[0]]; return csvCell(v == null ? '' : typeof v === 'number' ? String(+v.toFixed(6)).replace('.', ',') : v); }).join(';')); });
    download('veri-koprusu-' + VK.iller[ST.il].slug + '-ilceler.csv', lines.join('\n'));
  }
  function renderIlceIns(el, list) {
    var TAG = { ayrisma: 'İlden farklı yönde', degisim: 'Değişim', uc: 'Uç değer', fark: 'İlçeler arası fark', yogunluk: 'Yoğunlaşma', koy: 'Köyler' };
    if (!list.length) { el.innerHTML = '<p class="vk-none">Öne çıkan bir bulgu yok.</p>'; return; }
    el.innerHTML = list.map(function (x) {
      var g = ST.ds.ilce_gostergeler.filter(function (z) { return z.kod === x.kodlar[0]; })[0], cls = x.iyi === 'olumlu' ? ' is-ok' : x.iyi === 'olumsuz' ? ' is-bad' : '';
      var c = g ? katRenk(g.kategori) : '#7D1D33';
      return '<article class="vk-ins' + cls + '"' + (!cls ? ' style="--c:' + c + '"' : '') + '><span class="vk-ins__tag">' + (TAG[x.tur] || 'Bulgu') + (g ? ', ' + esc(g.kategori) : '') + '</span><h3>' + esc(x.baslik) + '</h3><p>' + esc(x.metin) + '</p></article>';
    }).join('');
  }

  /* İlçe profili */
  function renderIlceP(x) {
    var plaka = x.plaka, il = VK.byKod[plaka], tok = ST.ipTok = {};
    ST.ilce = x;
    $('ilce-crumb').innerHTML = '<a href="#/">Türkiye</a><span aria-hidden="true">/</span><a href="#/il/' + il.slug + '?ilce=1">' + esc(il.ad) + '</a><span aria-hidden="true">/</span><span aria-current="page">' + esc(x.ad) + '</span>';
    $('h-ilcep').textContent = ilceAdi(x);
    if ($('ilcep-rapor')) $('ilcep-rapor').href = '#/rapor/' + il.slug + '/' + x.slug;
    $('ilcep-meta').textContent = il.ad + ' ili, ' + il.bolge + ' Bölgesi';
    tanitIlce(x); uniIlce(x); tarimIlce(x); resmiIlce(x);
    sorguBag($('ilce-sorgu'), ilceAdi(x), il.slug, /^merkez$/i.test(x.ad) ? '' : x.ad);
    $('ilcep-sel').innerHTML = (VK.ilceByPlaka[plaka] || []).map(function (z) { return '<option value="' + z.kod + '"' + (z === x ? ' selected' : '') + '>' + esc(z.ad) + '</option>'; }).join('');
    $('ilce-locator').innerHTML = ''; $('ilcep-durum').innerHTML = ''; $('ilcep-egilim').hidden = true;
    $('ilce-kars').hidden = !ST.ds.detay[plaka];
    if ($('ilce-sira')) { $('ilce-sira').hidden = !ST.ds.detay[plaka]; $('ilce-sira').href = '#/siralama/' + VK.byKod[plaka].slug + '/' + x.slug; }
    $('ilce-kars').href = '#/karsilastir?' + new URLSearchParams({ d: 'ilce', s: String(x.kod), oto: '1' });
    Promise.all([ilceGeo(plaka), loadDetay(plaka)]).then(function (r) {
      if (ST.ipTok !== tok || !r[0]) return;
      ST.igeo = r[0]; ST.idet = r[1];
      $('ilce-locator').innerHTML = ilceSvg(r[0], function (z) { return z.kod === x.kod ? ' class="on"' : ''; });
      drawIlceP();
    });
  }
  /* ---------- Veri güncelliği notu: son yayın tarihi ve göstergelerin son veri yılı dağılımı ---------- */
  function guncelNot(id, gs, sonYil) {
    var el = $(id); if (!el) return;
    var say = {}, n = 0;
    gs.forEach(function (g) { var y = sonYil(g); if (y) { say[y] = (say[y] || 0) + 1; n++; } });
    var ys = Object.keys(say).map(Number).sort(function (a, b) { return b - a; });
    if (!n) { el.textContent = ''; return; }
    var parca = ys.slice(0, 2).map(function (y) { return '<b>' + y + '</b> (' + say[y] + ')'; }), eski = ys.slice(2).reduce(function (a, y) { return a + say[y]; }, 0);
    if (eski) parca.push('daha eski (' + eski + ')');
    el.innerHTML = 'Veri güncelliği: ' + n + ' göstergenin son verisi ' + parca.join(', ') + ' yılına ait' +
      (ST.ds.guncelleme ? '; yayın ' + new Date(ST.ds.guncelleme).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '') +
      '. <a href="#/kaynaklar" data-track="Güncellik: kaynaklar">Kaynaklar ve toplama tarihleri</a>';
  }

  /* ---------- Benzer ilçeler: oran göstergeleri ve büyüklükler (log) standartlaştırılıp Öklid uzaklığı ----------
     "İl içinde" yalnızca açık ilin verisiyle; "Türkiye genelinde" bütün illerin ilçe verisini bir kez yükler. */
  function benzerSatirlar(dets) {
    var gs = ST.ds.ilce_gostergeler, rows = [];
    Object.keys(dets).forEach(function (p) {
      var det = dets[p]; if (!det) return;
      var son = gs.map(function (g) { var ys = VK.ilceYears(det, g.kod); return ys.length ? VK.ilceVals(det, g.kod, ys[ys.length - 1]) || {} : null; });
      (VK.ilceByPlaka[p] || []).forEach(function (z) {
        rows.push({ id: z.kod, v: gs.map(function (g, j) { var v = son[j] && son[j][z.kod]; if (v == null || !isFinite(v)) return null; return g.toplanabilir ? Math.log1p(Math.max(0, v)) : v; }) });
      });
    });
    return rows;
  }
  function benzerIlce(x, det, kapsam) {
    var el = $('ilcep-benzer'); if (!el) return;
    var tok = el._tok = {};
    el.hidden = true;
    if (!det) return;
    var yukle = kapsam === 'tr' ? Promise.all(Object.keys(ST.ds.detay).map(function (p) { return loadDetay(+p).then(function (d) { return [p, d]; }); }))
      .then(function (ls) { var o = {}; ls.forEach(function (a) { o[a[0]] = a[1]; }); return o; }) : Promise.resolve((function () { var o = {}; o[x.plaka] = det; return o; })());
    $('ilcep-benzer-kapsam').querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.k === kapsam));
      b.onclick = function () { if (b.dataset.k === kapsam) return; ST.benzerKapsam = b.dataset.k; $('ilcep-benzer-sub').textContent = b.dataset.k === 'tr' ? 'Bütün illerin ilçe verisi yükleniyor…' : ''; benzerIlce(x, det, b.dataset.k); };
    });
    if (kapsam === 'tr') el.hidden = false;
    yukle.then(function (dets) {
      if (el._tok !== tok) return;
      var list = VK.benzerlik(benzerSatirlar(dets), x.kod).slice(0, 6);
      if (!list.length) { el.hidden = true; return; }
      $('ilcep-benzer-list').innerHTML = list.map(function (b) {
        var z = VK.ilceByKod[b.id], il = VK.byKod[z.plaka];
        return '<li><a href="#/il/' + il.slug + '/' + z.slug + '" data-track="Benzer ilçe">' + esc(ilceAdi(z)) + (z.plaka !== x.plaka ? ' <small>' + esc(il.ad) + '</small>' : '') + '</a>' +
          '<span class="vk-benzer__bar" title="' + b.n + ' ortak göstergeye göre benzerlik"><i style="width:' + b.skor + '%"></i></span><span class="vk-benzer__skor">' + b.skor + '</span></li>';
      }).join('');
      $('ilcep-benzer-kars').href = '#/karsilastir?' + new URLSearchParams({ d: 'ilce', s: [x.kod].concat(list.slice(0, 3).map(function (b) { return b.id; })).join(',') });
      $('ilcep-benzer-sub').textContent = (kapsam === 'tr' ? 'Türkiye\'deki bütün ilçeler' : VK.byKod[x.plaka].ad + ' ilçeleri') + ' içinde göstergelerin son yıl değerlerine göre en çok benzeyenler. Oranlar doğrudan, sayılar (nüfus, işyeri vb.) büyüklük olarak karşılaştırılır; puan 100\'e yaklaştıkça benzerlik artar.';
      el.hidden = false;
    });
  }
  function drawIlceP() {
    var x = ST.ilce, il = VK.byKod[x.plaka], det = ST.idet, gs = det ? ilceGs(det) : [], has = gs.length > 0;
    var koyler = det ? det.koyler.filter(function (k) { return k.ilce === x.kod; }) : [];
    var alan = VK.ilceAlan(det, x.kod), ilAlan = (VK.ilceByPlaka[x.plaka] || []).reduce(function (a, z) { var v = VK.ilceAlan(det, z.kod); return a + (v ? v.v : 0); }, 0);
    $('ilcep-empty').hidden = has || koyler.length > 0;
    $('ilcep-empty').innerHTML = '<h2>İlçe verisi şu anda gösterilemiyor</h2><p>' + esc(ilceAdi(x)) + ' için şimdilik haritadan hesaplanan yüzölçümü gösteriliyor. Birkaç dakika sonra sayfayı yenileyerek tekrar deneyin.</p>';
    $('ilcep-grid').hidden = !has;
    var dd = {}; if (det) dd[x.plaka] = det;
    $('ilcep-kat').innerHTML = VK.kategoriler(ST.ds, 'ilce', dd).filter(function (k) { return k.key !== 'il'; }).map(function (k) { var v = k.deger(x.kod); return v == null ? '' : (has ? '<a href="#/karsilastir?' + new URLSearchParams({ d: 'ilce', s: x.kod + ',g:' + k.key + ':' + v }) + '" title="' + esc(k.ad) + ': ' + esc(v) + ' ortalamasıyla karşılaştır" data-track="İlçe kategorisi">' + esc(v) + '</a>' : '<span title="' + esc(k.ad) + '">' + esc(v) + '</span>'); }).join('');
    // Mevcut durum kartları
    var cards = [];
    if (alan) cards.push(durumKart('Yüzölçümü', nf(alan.v, 0), 'km²', (alan.resmi ? '' : 'Yaklaşık, sınırlardan. ') + (ilAlan ? 'İlin ' + VK.pctEk(alan.v / ilAlan * 100, 1) : ''), null, '#7D1D33'));
    var nkod = ilceNufusG(gs), nYs = nkod ? VK.ilceYears(det, nkod.kod) : [], nSon = nkod ? (VK.ilceVals(det, nkod.kod, nYs[nYs.length - 1]) || {})[x.kod] : null;
    if (koyler.length) {
      var kys = VK.koyYears(det, 'nufus').filter(function (y) { return y > 0; }), ky = kys[kys.length - 1];
      var ksum = ky ? koyler.reduce(function (a, k) { var v = VK.koyVal(k, 'nufus', ky); return a + (v || 0); }, 0) : null;
      cards.push(durumKart('Köy sayısı', nf(koyler.length, 0), 'köy', ksum != null ? 'Köylerde ' + nf(ksum, 0) + ' kişi (' + ky + ')' + (nSon && ky === nYs[nYs.length - 1] ? ', ilçe nüfusunun ' + VK.pctEk(ksum / nSon * 100, 1) : '') : '', null, '#6b8e23'));
    }
    var kart = function (g) {
      var ys = VK.ilceYears(det, g.kod), y = ys[ys.length - 1], m = VK.ilceVals(det, g.kod, y) || {}, v = m[x.kod]; if (v == null || (v === 0 && g.kategori === 'Tarım')) return '';
      var rk = VK.ilceRanks(m, g.yon), r = rk.r[x.kod], m0 = VK.ilceVals(det, g.kod, ys[0]) || {};
      var ch = ys.length > 1 && yuzdeAnlamli(v, m0[x.kod]) ? (v - m0[x.kod]) / m0[x.kod] * 100 : null;
      var tone = ch == null || !g.yon || g.yon === 'notr' ? '' : ((g.yon === 'yuksek_iyi') === (ch > 0) ? ' up' : ' down');
      var tr = VK.ilceTrSira(det, g.kod, x.kod);
      return '<article class="vk-k vk-k--d" data-g="' + g.kod + '" tabindex="0" style="--c:' + katRenk(g.kategori) + '" data-track="İlçe kartı: ' + esc(g.ad) + '"><span class="vk-k__l">' + esc(g.ad) + ' <small>' + y + '</small>' + eskiRozet(g) + '</span><span class="vk-k__v">' + VK.fmt(v, g, true) + '<small>' + esc(g.birim || '') + '</small></span>' +
        '<div class="vk-k__sira"><span>' + esc(il.ad) + ' içinde ' + siraRozet(r, rk.n, tierOf(g, r, rk.n), trEk(il.ad, 'in') + ' ' + rk.n + ' ilçesi içinde sıra (' + y + ')') + '</span>' +
        (tr ? '<span>Türkiye\'de ' + siraRozet(tr.r, tr.n, tierOf(g, tr.r, tr.n), 'Türkiye\'deki ' + tr.n + ' ilçe içinde sıra (' + tr.y + ')') + (tr.y !== +y ? ' <small>' + tr.y + '</small>' : '') + '</span>' : '') + '</div>' +
        (ch != null ? '<div class="vk-k__row"><span class="vk-chg' + tone + '">' + pctf(ch) + ' ' + yilBeri(ys[0]) + '</span></div>' : '') +
        spark(ys.map(function (yy) { return (VK.ilceVals(det, g.kod, yy) || {})[x.kod]; }), katRenk(g.kategori), 200, 34) + '<span class="vk-k__kay">' + kaynakLink(g) + '</span></article>';
    };
    $('ilcep-durum').innerHTML = (cards.length ? '<div class="vk-kgrid vk-kgrid--durum">' + cards.join('') + '</div>' : '') + (has ? kartBolumleri(gs, kart, 'ilcep') : '');
    if (has) egilimIlce(x, det); else $('ilcep-egilim').hidden = true;
    benzerIlce(x, det, ST.benzerKapsam || 'il');
    guncelNot('ilcep-guncel', gs, function (g) { var ys = VK.ilceYears(det, g.kod); for (var i = ys.length - 1; i >= 0; i--) if ((VK.ilceVals(det, g.kod, ys[i]) || {})[x.kod] != null) return +ys[i]; return null; });
    $('durum-sub').textContent = has ? 'Göstergeler tema ve alt başlıklara göre gruplu; her kart son yılı gösterir. Rozetler ilçenin ' + il.ad + ' ilçeleri içindeki ve Türkiye\'deki bütün ilçeler içindeki sırasıdır; mavi üst üçte bir, turuncu alt üçte bir. Yönü olmayan göstergelerde (ör. hayvan sayısı) sıra büyükten küçüğe verilir.' : '';
    $('ilcep-durum').onclick = function (e) { if (e.target.closest('a')) return; var k = e.target.closest('.vk-k[data-g]'); if (k) { ST.ipg = k.dataset.g; $('ilcep-g').value = ST.ipg; drawIlceTrend(); $('ilcep-grid').scrollIntoView({ behavior: 'smooth', block: 'center' }); } };
    $('ilcep-durum').onkeydown = function (e) { if (e.key === 'Enter' && e.target.matches('.vk-k[data-g]')) e.target.click(); };
    if (has) {
      $('ilcep-g').innerHTML = gOpts(gs);
      if (!gs.some(function (g) { return g.kod === ST.ipg; })) ST.ipg = (nkod || gs[0]).kod;
      $('ilcep-g').value = ST.ipg;
      drawIlceTrend();
      renderIlceIns($('ins-ilcep'), VK.ilceInsights(ST.ds, det, x.plaka, x.kod).slice(0, 8));
    }
    drawKoyler(koyler);
  }
  function durumKart(l, v, u, note, ch, c) {
    return '<article class="vk-k vk-k--d vk-k--fact" style="--c:' + c + '"><span class="vk-k__l">' + esc(l) + '</span><span class="vk-k__v">' + v + '<small>' + esc(u) + '</small></span><div class="vk-k__row"><span>' + esc(note || '') + '</span></div></article>';
  }
  function drawIlceTrend() {
    var x = ST.ilce, det = ST.idet, g = ST.ds.ilce_gostergeler.filter(function (z) { return z.kod === ST.ipg; })[0]; if (!g || !det) return;
    var ys = VK.ilceYears(det, g.kod), list = VK.ilceByPlaka[x.plaka] || [];
    var own = ys.map(function (y) { return (VK.ilceVals(det, g.kod, y) || {})[x.kod]; });
    var med = ys.map(function (y) { var m = VK.ilceVals(det, g.kod, y) || {}; var st = VK.stats(list.map(function (z) { return m[z.kod]; })); return st ? st.median : null; });
    $('ilcep-trend-title').textContent = g.ad;
    lineChart($('ilcep-trend'), $('ilcep-trend-keys'), ys, [{ ad: ilceAdi(x), renk: cssv('--wine'), vals: own }, { ad: VK.byKod[x.plaka].ad + ' ilçelerinin medyanı', renk: cssv('--ink'), dash: true, vals: med }], g);
  }

  /* Köyler */
  var HIST = [[-Infinity, -30, '−%30 ve daha fazla'], [-30, -15, '−%30 ile −%15'], [-15, -5, '−%15 ile −%5'], [-5, 5, '±%5'], [5, 15, '+%5 ile +%15'], [15, Infinity, '+%15 ve üzeri']];
  function histColors() { return isDark() ? ['#f3b27a', '#d98a45', '#9a6a43', '#6b7080', '#5f8fd0', '#8fbaf3'] : ['#a8530b', '#d9822f', '#f2c497', '#b8bcc8', '#8fb3e6', '#1d5fb3']; }
  function drawKoyler(koyler) {
    ST.koyler = koyler;
    $('koy-wrap').hidden = !koyler.length;
    if (!koyler.length) return;
    var alanlar = ST.ds.koy_alanlar, kys = VK.koyYears(ST.idet, 'nufus').filter(function (y) { return y > 0; });
    var y0 = kys[0], y1 = kys[kys.length - 1];
    var sum1 = koyler.reduce(function (a, k) { return a + (VK.koyVal(k, 'nufus', y1) || 0); }, 0);
    $('koy-sub').textContent = nf(koyler.length, 0) + ' köy' + (y1 ? '; ' + y1 + ' yılında toplam ' + nf(sum1, 0) + ' kişi yaşıyor.' : '.');
    // Histogram: ilk ve son yıl arası nüfus değişimi
    var ch = koyler.map(function (k) { var a = VK.koyVal(k, 'nufus', y0), b = VK.koyVal(k, 'nufus', y1); return a && b != null ? (b - a) / a * 100 : null; }).filter(function (v) { return v != null; });
    var hasH = kys.length >= 2 && ch.length >= 3;
    $('koy-hist').parentNode.hidden = !hasH;
    if (hasH) {
      var counts = HIST.map(function (b) { return ch.filter(function (v) { return b[0] === -5 ? v >= -5 && v <= 5 : v > b[0] && v <= b[1] && !(v >= -5 && v <= 5); }).length; });
      var cs = histColors(), W = 520, H = 230, m = { l: 12, r: 12, t: 22, b: 46 }, bw = (W - m.l - m.r) / HIST.length, mx = Math.max.apply(null, counts) || 1;
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Köy nüfus değişimi dağılımı">';
      s += '<line class="vk-ax" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + (H - m.b) + '" y2="' + (H - m.b) + '"/>';
      HIST.forEach(function (b, i) {
        var h = counts[i] / mx * (H - m.t - m.b), x0 = m.l + i * bw + 2, w = bw - 4, yb = H - m.b;
        var d = 'M' + x0 + ',' + yb + 'V' + (yb - h + Math.min(4, h)) + 'Q' + x0 + ',' + (yb - h) + ' ' + (x0 + Math.min(4, h)) + ',' + (yb - h) + 'H' + (x0 + w - Math.min(4, h)) + 'Q' + (x0 + w) + ',' + (yb - h) + ' ' + (x0 + w) + ',' + (yb - h + Math.min(4, h)) + 'V' + yb + 'Z';
        s += '<path d="' + (h > 0 ? d : '') + '" fill="' + cs[i] + '" data-tip="' + esc('<b>' + b[2] + '</b><span>' + counts[i] + ' köy (%' + nf(counts[i] / ch.length * 100, 0) + ')</span>') + '"/>';
        s += '<rect class="vk-hit" x="' + (m.l + i * bw) + '" y="' + m.t + '" width="' + bw + '" height="' + (H - m.t - m.b) + '" data-tip="' + esc('<b>' + b[2] + '</b><span>' + counts[i] + ' köy (%' + nf(counts[i] / ch.length * 100, 0) + ')</span>') + '"/>';
        s += '<text class="vk-lab" x="' + (x0 + w / 2) + '" y="' + (yb - h - 6) + '" text-anchor="middle">' + counts[i] + '</text>';
        s += '<text class="vk-tick" x="' + (x0 + w / 2) + '" y="' + (H - m.b + 16) + '" text-anchor="middle">' + b[2].split(' ile ')[0].replace(' ve daha fazla', ' ve altı').replace(' ve üzeri', ' ve üstü') + '</text>';
        if (b[2].indexOf(' ile ') > 0) s += '<text class="vk-tick" x="' + (x0 + w / 2) + '" y="' + (H - m.b + 30) + '" text-anchor="middle">' + b[2].split(' ile ')[1] + '</text>';
      });
      $('koy-hist').innerHTML = s + '</svg>';
      var kayip = ch.filter(function (v) { return v < 0; }).length;
      $('koy-hist-title').textContent = 'Köylerde nüfus değişimi, ' + y0 + '–' + y1;
      $('koy-hist-meta').textContent = ch.length + ' köyün ' + VK.ek3(kayip) + ' nüfus kaybetti. Çubuklar değişim aralığındaki köy sayısını gösteriyor.';
    }
    // Büyüklük şeridi
    var pts = koyler.map(function (k) { return { k: k, v: VK.koyVal(k, 'nufus', y1) }; }).filter(function (p) { return p.v > 0; });
    if (pts.length) {
      var W2 = 520, H2 = 170, m2 = { l: 14, r: 14, t: 14, b: 30 }, mid = (H2 - m2.b + m2.t) / 2;
      var lv = pts.map(function (p) { return Math.log10(p.v); }), lo = Math.min.apply(null, lv) - 0.12, hi = Math.max.apply(null, lv) + 0.12;
      var X = function (v) { return m2.l + (Math.log10(v) - lo) / (hi - lo) * (W2 - m2.l - m2.r); };
      pts.forEach(function (p) { p.x = X(p.v); }); pts.sort(function (a, b) { return a.x - b.x; });
      var R = 4, placed = [];
      pts.forEach(function (p) { var k = 0, dy = 0; while (k < 80) { dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * R * 1.9; var yy = mid + dy; if (placed.every(function (q) { return Math.hypot(q.x - p.x, q.y - yy) >= R * 2; })) break; k++; } p.y = mid + dy; placed.push(p); });
      var nAl = alanlar.filter(function (a) { return a.kod === 'nufus'; })[0] || { ondalik: 0 };
      var s2 = '<svg viewBox="0 0 ' + W2 + ' ' + H2 + '" role="img" aria-label="Köylerin nüfus büyüklüğü">';
      s2 += '<line class="vk-ax" x1="' + m2.l + '" x2="' + (W2 - m2.r) + '" y1="' + (H2 - m2.b) + '" y2="' + (H2 - m2.b) + '"/>';
      for (var e = Math.floor(lo); e <= Math.ceil(hi); e++) [1, 2, 5].forEach(function (f) { var v = f * Math.pow(10, e); if (Math.log10(v) > hi || Math.log10(v) < lo) return; s2 += '<text class="vk-tick" x="' + X(v) + '" y="' + (H2 - m2.b + 16) + '" text-anchor="middle">' + nf(v, 0) + '</text>'; });
      pts.forEach(function (p) { s2 += '<circle class="vk-dotp vk-dotp--koy" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + R + '" data-tip="' + esc('<b>' + p.k.ad + '</b><span>' + y1 + ' nüfusu: ' + VK.fmt(p.v, nAl) + '</span>') + '"/>'; });
      $('koy-strip').innerHTML = s2 + '</svg>';
    } else $('koy-strip').innerHTML = '<p class="vk-none">Köy nüfusu verisi yok.</p>';
    drawKoyTable();
  }
  function koyCols() {
    var cols = [['ad', 'Köy']], turler = {};
    ST.koyler.forEach(function (k) { turler[k.tur || 'Köy'] = 1; });
    if (Object.keys(turler).length > 1) cols.push(['tur', 'Tür']);
    ST.ds.koy_alanlar.forEach(function (a) {
      var ys = VK.koyYears(ST.idet, a.kod).filter(function (y) { return y > 0; });
      if (!ST.koyler.some(function (k) { return (k.d || {})[a.kod]; })) return;
      cols.push([a.kod, esc(a.ad) + (ys.length ? ' <small>' + ys[ys.length - 1] + '</small>' : '') + (a.birim ? ' <small>(' + esc(a.birim) + ')</small>' : ''), 1, a]);
      if (ys.length >= 2) cols.push([a.kod + '__d', esc(a.ad) + ' değişimi <small>' + ys[0] + '–' + ys[ys.length - 1] + '</small>', 1, a, ys]);
    });
    return cols;
  }
  function koyCell(k, c) {
    if (c[0] === 'ad') return k.ad; if (c[0] === 'tur') return k.tur || 'Köy';
    if (c[4]) { var a = VK.koyVal(k, c[3].kod, c[4][0]), b = VK.koyVal(k, c[3].kod, c[4][c[4].length - 1]); return a && b != null ? (b - a) / a * 100 : null; }
    var ys = VK.koyYears(ST.idet, c[3].kod).filter(function (y) { return y > 0; });
    return ys.length ? VK.koyVal(k, c[3].kod, ys[ys.length - 1]) : VK.koyVal(k, c[3].kod);
  }
  function drawKoyTable() {
    if (!ST.koyler || !ST.koyler.length) return;
    var cols = koyCols(), q = VK.norm($('koy-q').value), so = ST.ksort || { k: 'ad', asc: true };
    var col = cols.filter(function (c) { return c[0] === so.k; })[0] || cols[0];
    var rows = ST.koyler.filter(function (k) { return !q || VK.norm(k.ad).indexOf(q) >= 0; }).map(function (k) { return { k: k, v: koyCell(k, col) }; });
    rows.sort(function (a, b) { var x = a.v, y = b.v; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y, 'tr', { numeric: true }) : x - y) * (so.asc ? 1 : -1); });
    $('koy-table').innerHTML = '<thead><tr>' + cols.map(function (c) { return '<th data-k="' + c[0] + '"' + (c[2] ? ' class="num"' : '') + (so.k === c[0] ? ' aria-sort="' + (so.asc ? 'ascending' : 'descending') + '"' : '') + '>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.map(function (r) {
        return '<tr>' + cols.map(function (c) {
          var v = koyCell(r.k, c);
          if (!c[2]) return '<td>' + esc(v) + '</td>';
          if (c[4]) { var cl = v == null || Math.abs(v) < 0.05 ? '' : v > 0 ? ' vk-pos' : ' vk-neg'; return '<td class="num' + cl + '">' + (v == null ? '—' : pctf(v)) + '</td>'; }
          if (c[3].gizle && v != null && v > 0 && v < 5) return '<td class="num">&lt;5</td>';
          return '<td class="num">' + VK.fmt(v, c[3]) + '</td>';
        }).join('') + '</tr>';
      }).join('') : '<tr><td colspan="' + cols.length + '" class="vk-none">Aramaya uyan köy yok.</td></tr>') + '</tbody>';
    $('koy-table').querySelector('thead').onclick = function (e) {
      var th = e.target.closest('th'); if (!th) return; var k = th.dataset.k;
      ST.ksort = { k: k, asc: (ST.ksort || {}).k === k ? !(ST.ksort || {}).asc : (k === 'ad' || k === 'tur') }; drawKoyTable();
    };
  }
  function downloadKoy() {
    var cols = koyCols(), x = ST.ilce, temiz = function (h) { return h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
    pdfIndir($('koy-csv'), function () {
      return raporTablo('Köy listesi', ilceAdi(x), VK.byKod[x.plaka].ad + ' ili · ' + ST.koyler.length + ' köy/mahalle', cols.map(function (c, i) { return { b: temiz(c[1]), hiza: i ? 'orta' : 'sol' }; }),
        ST.koyler.map(function (k) { return { h: cols.map(function (c) { var v = koyCell(k, c); return v == null ? '—' : typeof v === 'number' ? nf(v, 1) : v; }) }; }),
        VK.byKod[x.plaka].slug + '-' + x.slug + '-koyler');
    });
  }
  function downloadKoyCsv() {
    var cols = koyCols(), x = ST.ilce;
    var lines = [cols.map(function (c) { return csvCell(c[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()); }).join(';')];
    ST.koyler.forEach(function (k) { lines.push(cols.map(function (c) { var v = koyCell(k, c); return csvCell(v == null ? '' : typeof v === 'number' ? String(+v.toFixed(4)).replace('.', ',') : v); }).join(';')); });
    download('veri-koprusu-' + VK.byKod[x.plaka].slug + '-' + x.slug + '-koyler.csv', lines.join('\n'));
  }

  /* ------------------------------------------------------------------
     KARŞILAŞTIR (en fazla 4 il ya da ilçe)
     ------------------------------------------------------------------ */
  var KMAX = 4;
  function kPal() { return isDark() ? ['#d9506f', '#4a8ad9', '#d9773f', '#1fa383'] : ['#c23b5a', '#2a78d6', '#d9682f', '#14967a']; }
  function isGrp(id) { return typeof id === 'string' && id.indexOf('g:') === 0; }
  function kGrpParts(id) { var r = id.slice(2), c = r.indexOf(':'); return { key: r.slice(0, c), val: r.slice(c + 1) }; }
  function kAllIds(lvl) { return lvl === 'il' ? VK.iller.map(function (_, i) { return i; }) : [].concat.apply([], Object.keys(ST.kdets || {}).map(function (p) { return (VK.ilceByPlaka[p] || []).map(function (x) { return x.kod; }); })); }
  function kMembers(id) {
    var pr = kGrpParts(id), k = VK.kategoriler(ST.ds, ST.K.lvl, ST.kdets).filter(function (x) { return x.key === pr.key; })[0];
    return k ? kAllIds(ST.K.lvl).filter(function (i) { return k.deger(i) === pr.val; }) : [];
  }
  function kName(lvl, id) { if (isGrp(id)) return kGrpParts(id).val + ' ortalaması'; if (lvl === 'il') return VK.iller[id].ad; var x = VK.ilceByKod[id]; return x ? (x.merkez ? VK.byKod[x.plaka].ad + ' Merkez' : x.ad + ' (' + VK.byKod[x.plaka].ad + ')') : String(id); }
  function kShort(lvl, id) { if (isGrp(id)) return kGrpParts(id).val + ' ort.'; if (lvl === 'il') return VK.iller[id].ad; var x = VK.ilceByKod[id]; return x ? (x.merkez ? VK.byKod[x.plaka].ad + ' Mrk.' : x.ad) : String(id); }
  function kDetIller() { return Object.keys(ST.ds.detay).map(Number).filter(function (k) { return VK.byKod[k]; }); }
  function kHash(replace) {
    var K = ST.K, s = K.items.map(function (x) { return isGrp(x.id) ? x.id : K.lvl === 'il' ? VK.iller[x.id].slug : x.id; }).join(',');
    var h = s ? { d: K.lvl, s: s } : { d: K.lvl }; if (K.tema) h.t = K.tema;
    setHash('karsilastir', h, replace);
  }
  function kFromRoute(q) {
    var lvl = q.d === 'ilce' ? 'ilce' : 'il', items = [];
    (q.s || '').split(',').filter(Boolean).forEach(function (t) {
      var id = t.indexOf('g:') === 0 ? t : lvl === 'il' ? (VK.bySlug[t] ? VK.bySlug[t].kod - 1 : null) : (VK.ilceByKod[+t] ? +t : null);
      if (id != null && items.length < KMAX && !items.some(function (x) { return x.id === id; })) items.push({ id: id });
    });
    var prev = ST.K && ST.K.lvl === lvl ? ST.K.items : [];
    items.forEach(function (x) { var p = prev.filter(function (y) { return y.id === x.id; })[0]; x.slot = p ? p.slot : null; });
    items.forEach(function (x) { if (x.slot == null) { for (var k = 0; k < KMAX; k++) if (!items.some(function (y) { return y.slot === k; })) { x.slot = k; break; } } });
    ST.K = { lvl: lvl, items: items, oto: q.oto === '1', tema: q.t || '' };
  }
  function kAdd(id) {
    var K = ST.K; if (K.items.some(function (x) { return x.id === id; })) return;
    if (K.items.length >= KMAX) { $('k-note').hidden = false; $('k-note').textContent = 'En fazla ' + KMAX + ' seçim yapılabilir. Önce birini çıkarın.'; return; }
    K.items.push({ id: id, slot: null }); kHash(false);
  }
  /* Düzeye göre gösterge, yıl ve değer erişimi */
  function kGs() {
    if (ST.K.lvl === 'il') return ST.ds.gostergeler.filter(function (g) { return VK.years(ST.ds, g.kod).length; });
    return ST.ds.ilce_gostergeler.filter(function (g) { return kYears(g).length; });
  }
  // Karşılaştırmada konu (tema) seçimi
  function kTemalar() {
    var o = {}, ord = [];
    kGs().forEach(function (g) { var ad = g.kategori || 'Genel'; if (!o[ad]) { o[ad] = []; ord.push(ad); } o[ad].push(g); });
    var sira = ST.temalar.map(function (t) { return t.ad; });
    ord.sort(function (a, b) { var i = sira.indexOf(a), j = sira.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
    return ord.map(function (ad) { var t = ST.temalar.filter(function (x) { return x.ad === ad; })[0] || {}; return { ad: ad, slug: slug(ad), renk: t.renk, gs: o[ad] }; });
  }
  function kTema() { var t = ST.K.tema; return t ? kTemalar().filter(function (x) { return x.slug === t; })[0] || null : null; }
  function kGsF() { var t = kTema(); return t ? t.gs : kGs(); }
  function kYears(g) {
    if (ST.K.lvl === 'il') return VK.years(ST.ds, g.kod);
    var ys = {}; Object.keys(ST.kdets || {}).forEach(function (p) { VK.ilceYears(ST.kdets[p], g.kod).forEach(function (y) { ys[y] = 1; }); });
    return Object.keys(ys).map(Number).sort(function (a, b) { return a - b; });
  }
  function kVal(id, g, y) {
    if (isGrp(id)) { var mm = kMembers(id).map(function (m) { return kVal(m, g, y); }).filter(function (v) { return v != null; }); return mm.length ? mm.reduce(function (a, b) { return a + b; }, 0) / mm.length : null; }
    if (ST.K.lvl === 'il') { var a = VK.values(ST.ds, g.kod, y); return a ? a[id] : null; }
    var x = VK.ilceByKod[id], d = x && ST.kdets[x.plaka]; var m = d ? VK.ilceVals(d, g.kod, y) : null; return m && m[id] != null ? m[id] : null;
  }
  function kRank(id, g, y) {
    if (isGrp(id)) return null;
    if (ST.K.lvl === 'il') { var rk = VK.ranks(VK.values(ST.ds, g.kod, y), g.yon); return rk.r[id] ? { r: rk.r[id], n: rk.n, of: '81 il' } : null; }
    var x = VK.ilceByKod[id], d = x && ST.kdets[x.plaka], m = d ? VK.ilceVals(d, g.kod, y) : null; if (!m) return null;
    var r = VK.ilceRanks(m, g.yon); return r.r[id] ? { r: r.r[id], n: r.n, of: VK.byKod[x.plaka].ad + ' ilçeleri' } : null;
  }
  function kLast(id, g) { var ys = kYears(g); for (var i = ys.length - 1; i >= 0; i--) { var v = kVal(id, g, ys[i]); if (v != null) return { v: v, y: ys[i] }; } return null; }

  /* ------------------------------------------------------------------
     Haritada karşılaştırma: seçilen illerin ilçe değerleri, ortak renk ölçeğinde yan yana
     (Karşılaştır sayfası, Hazır raporlar > Karşılaştırma raporu ve PDF ortak kullanır)
     ------------------------------------------------------------------ */
  var KH_ACIK = ['#E3F1EE', '#A9D6CB', '#67B3A0', '#2E8C77', '#0E5A4A'], KH_KOYU = ['#20403a', '#25604f', '#2f8270', '#53ab94', '#9edccb'];
  var KH_SANAL = { kod: 'v_merkez_oran', ad: 'İl ve ilçe merkezlerinde yaşayan nüfus oranı', birim: '%', ondalik: 1, toplanabilir: false, yon: 'notr', kaynak: 'TÜİK' };
  var KH_TERCIH = ['oran_merkez_nufus', 'v_merkez_oran'];
  function khRenk() { return isDark() ? KH_KOYU : KH_ACIK; }
  function khYillar(det, g) { return g.kod === 'v_merkez_oran' ? VK.ilceYears(det, 'tuik_ilce_nufus_t22_toplam') : VK.ilceYears(det, g.kod); }
  function khDeger(det, g, y) {
    if (g.kod !== 'v_merkez_oran') return VK.ilceVals(det, g.kod, y);
    var m = VK.ilceVals(det, 'tuik_ilce_nufus_t22_il_ve_ilce', y), t = VK.ilceVals(det, 'tuik_ilce_nufus_t22_toplam', y), o = {};
    if (!m || !t) return null;
    Object.keys(t).forEach(function (k) { if (t[k] && m[k] != null) o[k] = 100 * m[k] / t[k]; });
    return o;
  }
  // Seçilen illerin hepsinde ilçe verisi olan göstergeler (merkez nüfus oranı yayımlanmamışsa hesaplanan hâli başa eklenir)
  function khGostergeler(dets) {
    var l = (ST.ds.ilce_gostergeler || []).filter(function (g) { return dets.every(function (d) { return VK.ilceYears(d, g.kod).length; }); });
    if (!l.some(function (g) { return g.kod === 'oran_merkez_nufus'; }) && dets.every(function (d) { return khYillar(d, KH_SANAL).length && VK.ilceYears(d, 'tuik_ilce_nufus_t22_il_ve_ilce').length; })) l.unshift(KH_SANAL);
    return l;
  }
  function khSec(gs, kod) {
    var g = gs.filter(function (x) { return x.kod === kod; })[0];
    for (var i = 0; !g && i < KH_TERCIH.length; i++) g = gs.filter(function (x) { return x.kod === KH_TERCIH[i]; })[0];
    return g || ilceNufusG(gs) || gs[0] || null;
  }
  // Ortak ölçek: bütün ilçe değerlerinden beşte birlik dilimler (aynı değerler birleşir)
  function khKirilim(vs) {
    vs = vs.slice().sort(function (a, b) { return a - b; }); if (!vs.length) return [];
    var k = []; [0.2, 0.4, 0.6, 0.8].forEach(function (q) { var v = vs[Math.min(vs.length - 1, Math.floor(q * vs.length))]; if (!k.length || v > k[k.length - 1]) k.push(v); });
    return k.filter(function (v) { return v > vs[0]; });
  }
  function khSinif(v, k) { var i = 0; while (i < k.length && v >= k[i]) i++; return Math.round(i * 4 / Math.max(1, k.length)); }
  /* Veriyi hazırlar: {g, gs, iller: [{plaka, ad, renk, geo, y, vals, max, min, ozet}], kirilim} */
  function khHazirla(plakalar, renkler, kod) {
    return Promise.all(plakalar.map(function (p) { return Promise.all([loadDetay(p), ilceGeo(p)]); })).then(function (rr) {
      var ok = rr.map(function (r, i) { return { p: plakalar[i], det: r[0], geo: r[1], renk: renkler[i] }; }).filter(function (x) { return x.det && x.geo; });
      if (!ok.length) return null;
      var gs = khGostergeler(ok.map(function (x) { return x.det; })), g = khSec(gs, kod); if (!g) return null;
      var tum = [];
      var iller = ok.map(function (x) {
        var ys = khYillar(x.det, g), y = ys[ys.length - 1], vals = y ? khDeger(x.det, g, y) || {} : {}, adlar = {};
        (VK.ilceByPlaka[x.p] || []).forEach(function (z) { adlar[z.kod] = ilceAdi(z); });
        var ks = Object.keys(vals).filter(function (k) { return vals[k] != null; }); ks.forEach(function (k) { tum.push(vals[k]); });
        var srt = ks.slice().sort(function (a, b) { return vals[b] - vals[a]; });
        var top = ks.reduce(function (a, k) { return a + vals[k]; }, 0), genel = null;
        if (g.kod === 'v_merkez_oran' || g.kod === 'oran_merkez_nufus') {   // il geneli: ilçe nüfuslarıyla ağırlıklı
          var mm = VK.ilceVals(x.det, 'tuik_ilce_nufus_t22_il_ve_ilce', y), tt = VK.ilceVals(x.det, 'tuik_ilce_nufus_t22_toplam', y), sm = 0, st = 0;
          if (mm && tt) Object.keys(tt).forEach(function (k) { if (mm[k] != null && tt[k]) { sm += mm[k]; st += tt[k]; } });
          if (st) genel = 100 * sm / st;
        }
        return { plaka: x.p, ad: VK.byKod[x.p].ad, renk: x.renk, geo: x.geo, y: y, vals: vals, adlar: adlar, n: ks.length,
          max: srt.length ? { ad: adlar[srt[0]], v: vals[srt[0]] } : null, min: srt.length ? { ad: adlar[srt[srt.length - 1]], v: vals[srt[srt.length - 1]] } : null,
          ozet: !ks.length ? null : genel != null ? { e: 'İl geneli', v: genel } : g.toplanabilir ? { e: 'İlçeler toplamı', v: top } : { e: 'İlçe ortalaması', v: top / ks.length } };
      });
      return { g: g, gs: gs, iller: iller, eksik: plakalar.filter(function (p) { return !ok.some(function (x) { return x.p === p; }); }), kirilim: khKirilim(tum) };
    });
  }
  function khLejant(H, renk) {
    var k = H.kirilim, g = H.g, f = function (v) { return VK.fmt(v, g, true); }, out = [];
    for (var i = 0; i <= k.length; i++) out.push({ renk: renk[Math.round(i * 4 / Math.max(1, k.length))], t: i === 0 ? f(k[0]) + '\'den az' : i === k.length ? f(k[i - 1]) + ' ve üstü' : f(k[i - 1]) + ' – ' + f(k[i]) });
    if (!k.length) out = [{ renk: renk[0], t: 'Tek değer' }];
    return out;
  }
  /* Karşılaştırma haritası kartı: kok içine çizer. o: {plakalar, renkler, kod, onKod(kod)} */
  function khCiz(kok, o) {
    if (!kok) return Promise.resolve();
    kok.hidden = false;
    var tur = (kok._khTur = (kok._khTur || 0) + 1);
    if (!kok.querySelector('.vk-kh__grid')) kok.innerHTML = '<p class="vk-meta">Harita hazırlanıyor…</p>';
    return khHazirla(o.plakalar, o.renkler, o.kod).then(function (H) {
      if (tur !== kok._khTur) return;
      if (!H) { kok.innerHTML = '<h2 class="vk-h3">Haritada karşılaştır</h2><p class="vk-meta">Seçilen iller için ilçe verisi henüz yayımlanmadı.</p>'; return; }
      var renk = khRenk(), g = H.g, f = function (v) { return VK.fmt(v, g, true) + (g.birim && g.birim !== '%' ? ' ' + g.birim : ''); }, fy = function (v) { return g.birim === '%' ? '%' + VK.fmt(v, g, true) : f(v); };
      var sec = '<label class="vk-kh__sec"><span>Gösterge</span><select>' + H.gs.map(function (x) { return '<option value="' + esc(x.kod) + '"' + (x.kod === g.kod ? ' selected' : '') + '>' + esc(x.ad) + '</option>'; }).join('') + '</select></label>';
      var h = '<div class="vk-kh__bas"><div><h2 class="vk-h3">Haritada karşılaştır</h2><p class="vk-meta">Seçilen göstergenin ilçe değerleri, bütün iller için aynı renk ölçeğinde. Bir ilçenin üzerine gelince değeri görünür.</p></div>' + sec + '</div>';
      h += '<div class="vk-kh__grid" style="--n:' + H.iller.length + '">' + H.iller.map(function (il) {
        var svg = '<svg viewBox="' + il.geo.viewBox + '" role="img" aria-label="' + esc(il.ad + ' ilçeleri: ' + g.ad) + '">' + il.geo.ilceler.map(function (z) {
          var v = il.vals[z.kod]; return '<path d="' + z.d + '" style="fill:' + (v == null ? 'var(--soft)' : renk[khSinif(v, H.kirilim)]) + '"><title>' + esc((il.adlar[z.kod] || z.ad) + ': ' + (v == null ? 'veri yok' : fy(v))) + '</title></path>';
        }).join('') + '</svg>';
        return '<div class="vk-kh__il"><div class="vk-kh__ilbas"><b><i style="background:' + il.renk + '"></i>' + esc(il.ad) + '</b><span>' + il.n + ' ilçe' + (il.y ? ', ' + il.y : '') + '</span></div>' + svg +
          '<dl class="vk-kh__oz">' + (il.ozet ? '<div><dt>' + il.ozet.e + '</dt><dd class="b">' + esc(fy(il.ozet.v)) + '</dd></div>' : '') +
          (il.max ? '<div><dt>En yüksek</dt><dd>' + esc(il.max.ad + ' ' + fy(il.max.v)) + '</dd></div>' : '') + (il.min && il.n > 1 ? '<div><dt>En düşük</dt><dd>' + esc(il.min.ad + ' ' + fy(il.min.v)) + '</dd></div>' : '') + '</dl></div>';
      }).join('') + '</div>';
      h += '<div class="vk-kh__lej"><b>Ortak ölçek' + (g.birim ? ' (' + esc(g.birim) + ')' : '') + '</b>' + khLejant(H, renk).map(function (l) { return '<span><i style="background:' + l.renk + '"></i>' + esc(l.t) + '</span>'; }).join('') +
        '<span class="vk-kh__kay">' + (g.kod === 'v_merkez_oran' ? 'Kaynak: TÜİK ADNKS (hesaplanmış)' : kaynakLink(g)) + '</span></div>';
      if (H.eksik.length) h += '<p class="vk-meta">' + esc(H.eksik.map(function (p) { return VK.byKod[p].ad; }).join(', ')) + ' için ilçe verisi yok.</p>';
      kok.innerHTML = h;
      kok.querySelector('select').onchange = function () { if (o.onKod) o.onKod(this.value); khCiz(kok, Object.assign({}, o, { kod: this.value })); };
    });
  }
  /* PDF için aynı haritanın PNG hâli: {src, w, h, baslik, aciklama} */
  function khPng(plakalar, renkler, kod) {
    return khHazirla(plakalar, renkler, kod).then(function (H) {
      if (!H) return null;
      var renk = KH_ACIK, g = H.g, n = H.iller.length, pw = 600, ph = 420, gap = 30, W = n * pw + (n - 1) * gap, Hh = ph + 120;
      var fy = function (v) { return g.birim === '%' ? '%' + VK.fmt(v, g, true) : VK.fmt(v, g, true); };
      var parca = H.iller.map(function (il, i) {
        var vb = il.geo.viewBox.split(/[\s,]+/).map(Number), sc = Math.min(pw / vb[2], (ph - 40) / vb[3]), ox = i * (pw + gap) + (pw - vb[2] * sc) / 2, oy = 40 + (ph - 40 - vb[3] * sc) / 2;
        return '<text x="' + (i * (pw + gap)) + '" y="26" font-family="Helvetica,Arial,sans-serif" font-size="24" font-weight="700" fill="' + il.renk + '">' + esc(il.ad) + '</text>' +
          '<g transform="translate(' + ox + ',' + oy + ') scale(' + sc + ')">' + il.geo.ilceler.map(function (z) { var v = il.vals[z.kod]; return '<path d="' + z.d + '" fill="' + (v == null ? '#EEF0F4' : renk[khSinif(v, H.kirilim)]) + '" stroke="#ffffff" stroke-width="' + (1.4 / sc) + '"/>'; }).join('') + '</g>' +
          (il.max ? '<text x="' + (i * (pw + gap)) + '" y="' + (ph + 30) + '" font-family="Helvetica,Arial,sans-serif" font-size="17" fill="#3b4352">En yüksek: ' + esc(il.max.ad + ' ' + fy(il.max.v)) + (il.min && il.n > 1 ? '   En düşük: ' + esc(il.min.ad + ' ' + fy(il.min.v)) : '') + '</text>' : '');
      }).join('');
      var lx = 0, lej = khLejant(H, renk).map(function (l) { var t = '<rect x="' + lx + '" y="' + (ph + 62) + '" width="26" height="14" rx="3" fill="' + l.renk + '"/><text x="' + (lx + 32) + '" y="' + (ph + 74) + '" font-family="Helvetica,Arial,sans-serif" font-size="16" fill="#3b4352">' + esc(l.t) + '</text>'; lx += 40 + l.t.length * 8.5; return t; }).join('');
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + Hh + '" width="' + W + '" height="' + Hh + '">' + parca + lej + '</svg>';
      var kat = 2;
      return pngYap('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), W * kat, Hh * kat, '#ffffff').then(function (src) {
        return src ? { src: src, w: W * kat, h: Hh * kat, baslik: 'Haritada karşılaştırma', aciklama: g.ad + ', ilçelere göre. Renkler bütün iller için ortak ölçektedir; yıllar: ' + H.iller.map(function (il) { return il.ad + ' ' + il.y; }).join(', ') + '.' } : null;
      });
    });
  }
  /* Temel göstergeler (karşılaştırma raporunun ilk tablosu): adla bulunur, bulunamayan atlanır */
  var TEMEL = [{ k: 'oran_kutuk_nufus' }, { k: 'oran_kent_nufus' }, { k: 'sege_il_skor', rx: /^SEGE gelişmişlik skoru$/ }, { k: 'dhmi_yolcu', rx: /^Havalimanı yolcu trafiği$/ },
    { k: 'tuik_o_uh_bh_kisi_basi_ibbs_3_8', ad: 'Kişi başı GSYH' }, { rx: /^İşsizlik oranı$/i }, { rx: /^İhracat$/ }, { rx: /^Net göç hızı$/i }, { k: 'oran_yuksekogretim_mezun' },
    { k: 'ktb_gelis', rx: /^Konaklama tesislerine geliş$/ }, { rx: /^10 bin kişiye uzman hekim$/ }];
  function temelGs() {
    var gs = ST.ds.gostergeler.filter(function (g) { return VK.years(ST.ds, g.kod).length; }), out = [], ng = nufusG(ST.ds.gostergeler);
    if (ng) out.push({ g: ng, ad: 'Nüfus' });
    TEMEL.forEach(function (t) {
      var g = (t.k && ST.ds.byKod[t.k] && VK.years(ST.ds, t.k).length ? ST.ds.byKod[t.k] : null) || (t.rx ? gs.filter(function (x) { return t.rx.test(x.ad); })[0] : null);
      if (g && !out.some(function (o) { return o.g === g; })) out.push({ g: g, ad: t.ad || g.ad });
    });
    return out;
  }
  // Son yılı ortak olan değerler; yönlü göstergede öndeki sütun(lar)
  function temelSatir(ids, tg) {
    var g = tg.g;
    var ys = VK.years(ST.ds, g.kod), y = null, vals = null;
    for (var i = ys.length - 1; i >= 0; i--) { var a = VK.values(ST.ds, g.kod, ys[i]); if (a && ids.every(function (id) { return a[id] != null; })) { y = ys[i]; vals = ids.map(function (id) { return a[id]; }); break; } }
    if (!vals) return null;
    var dir = g.yon === 'dusuk_iyi' ? -1 : g.yon === 'yuksek_iyi' ? 1 : 0, best = dir ? (dir > 0 ? Math.max : Math.min).apply(null, vals) : null;
    var onde = best == null || vals.every(function (v) { return v === best; }) ? [] : vals.map(function (v, i) { return v === best ? i : -1; }).filter(function (i) { return i >= 0; });
    return { g: g, ad: tg.ad, y: y, vals: vals, onde: onde, yonlu: !!dir };
  }
  function temelTablo(ids) { return temelGs().map(function (t) { return temelSatir(ids, t); }).filter(Boolean); }
  function karsGecici(ids, fn) { var eski = ST.K; ST.K = { lvl: 'il', items: ids.map(function (id, i) { return { id: id, slot: i }; }), tema: '', oto: false }; try { return fn(); } finally { ST.K = eski; } }
  function karsPdf(ids, btn) { pdfIndir(btn, function () { return karsGecici(ids, raporKars); }); }
  function benzerIller(id) { return karsGecici([id], function () { return kBenzer().map(function (b) { return b.id; }); }); }
  function temelSkor(rows, n) { var s = []; for (var i = 0; i < n; i++) s.push(0); rows.forEach(function (r) { if (r.onde.length === 1) s[r.onde[0]]++; }); return { s: s, yonlu: rows.filter(function (r) { return r.yonlu; }).length }; }

  function renderKars() {
    var K = ST.K, lvl = K.lvl, dk = kDetIller();
    $('k-level').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.l === lvl)); b.disabled = b.dataset.l === 'ilce' && !dk.length; });
    $('k-note').hidden = true;
    if (lvl === 'ilce' && !dk.length) { K.lvl = 'il'; K.items = []; kHash(true); return route(); }
    var need = lvl === 'ilce' ? dk : [];
    Promise.all(need.map(loadDetay)).then(function (dets) {
      ST.kdets = {}; need.forEach(function (p, i) { if (dets[i]) ST.kdets[p] = dets[i]; });
      // Varsayılan seçim: bulunduğunuz il/ilçe ve en benzer iki tane
      if (!K.items.length) {
        var first = lvl === 'il' ? (dk[0] ? dk[0] - 1 : ST.il) : (ST.ilce && ST.kdets[ST.ilce.plaka] ? ST.ilce.kod : (VK.ilceByPlaka[dk[0]] || [])[0].kod);
        K.items = [{ id: first, slot: 0 }]; K.oto = true;
      }
      if (K.oto && K.items.length === 1) { kBenzer().slice(0, 2).forEach(function (b, i) { K.items.push({ id: b.id, slot: i + 1 }); }); }
      if (K.oto) { K.oto = false; kHash(true); }
      drawKars();
    });
  }
  function kBenzer() {
    var K = ST.K, gs = kGs().filter(function (g) { return !g.toplanabilir; }), t = K.items.filter(function (x) { return !isGrp(x.id); })[0]; if (!t) return [];
    if (gs.length < 3) gs = kGs();
    var ids = K.lvl === 'il' ? VK.iller.map(function (_, i) { return i; }) : [].concat.apply([], Object.keys(ST.kdets).map(function (p) { return (VK.ilceByPlaka[p] || []).map(function (x) { return x.kod; }); }));
    var rows = ids.map(function (id) { return { id: id, v: gs.map(function (g) { var l = kLast(id, g); return l ? l.v : null; }) }; });
    var sel = K.items.map(function (x) { return x.id; });
    return VK.benzerlik(rows, t.id).filter(function (b) { return sel.indexOf(b.id) < 0; });
  }
  function drawKars() {
    var K = ST.K, lvl = K.lvl, pal = kPal(), items = K.items;
    var col = function (x) { return pal[x.slot]; };
    var temalar = kTemalar(), tema = kTema(); if (K.tema && !tema) K.tema = '';
    var gs = tema ? tema.gs : kGs();
    $('k-temalar').innerHTML = '<button type="button" data-t="" aria-pressed="' + !tema + '">Tüm konular <small>' + kGs().length + '</small></button>' +
      temalar.map(function (t) { return '<button type="button" data-t="' + t.slug + '" aria-pressed="' + (!!tema && tema.slug === t.slug) + '"' + (t.renk ? ' style="--c:' + t.renk + '"' : '') + ' data-track="Karşılaştır konu: ' + esc(t.ad) + '">' + esc(t.ad) + ' <small>' + t.gs.length + '</small></button>'; }).join('');
    var adlar = items.map(function (x) { return '<span class="vk-kname" style="--c:' + col(x) + '"><i></i>' + esc(kShort(lvl, x.id)) + '</span>'; });
    var adStr = adlar.length > 1 ? adlar.slice(0, -1).join(', ') + ' ve ' + adlar[adlar.length - 1] : adlar[0] || '';
    $('k-ozet').innerHTML = items.length < 2 ? 'Karşılaştırma için en az iki ' + (lvl === 'il' ? 'il' : 'ilçe') + ' seçin.' + (items.length ? ' Şu an yalnızca ' + adStr + ' seçili; aşağıdaki benzer önerilerden ekleyebilirsiniz.' : '')
      : adStr + ', ' + (tema ? '<b>' + esc(tema.ad) + '</b> konusundaki ' + gs.length + ' göstergede' : '<b>tüm konulardaki</b> ' + gs.length + ' göstergede') + ' karşılaştırılıyor. ' + (tema ? 'Grafik, tablo ve bulgular yalnızca bu konuyu gösterir.' : 'Bir konu seçerek daraltabilirsiniz.');
    // Seçim çipleri
    $('k-sel').innerHTML = items.map(function (x) { return '<span class="vk-kchip' + (isGrp(x.id) ? ' is-grp' : '') + '" style="--c:' + col(x) + '"><i></i>' + esc(kName(lvl, x.id)) + '<button type="button" data-id="' + esc(x.id) + '" aria-label="' + esc(kName(lvl, x.id)) + ' çıkar" data-track="Karşılaştır: çıkar">×</button></span>'; }).join('') || '<span class="vk-meta">Karşılaştırmak için ekleyin.</span>';
    $('k-q').placeholder = lvl === 'il' ? 'İl adı yazın' : 'İlçe adı yazın';
    $('k-list').innerHTML = lvl === 'il' ? VK.iller.map(function (il) { return '<option value="' + esc(il.ad) + '">'; }).join('')
      : [].concat.apply([], Object.keys(ST.kdets).map(function (p) { return (VK.ilceByPlaka[p] || []).map(function (x) { return '<option value="' + esc(kName('ilce', x.kod)) + '">'; }); })).join('');
    $('k-add').disabled = items.length >= KMAX;
    $('k-grp').disabled = items.length >= KMAX;
    $('k-grp').innerHTML = '<option value="">Grup seçin (ör. bölge)</option>' + VK.kategoriler(ST.ds, lvl, ST.kdets).map(function (k) {
      return '<optgroup label="' + esc(k.ad) + '">' + VK.kategoriGruplari(k, kAllIds(lvl)).map(function (gr) { var id = 'g:' + k.key + ':' + gr.deger; return '<option value="' + esc(id) + '"' + (items.some(function (x) { return x.id === id; }) ? ' disabled' : '') + '>' + esc(gr.deger) + ' (' + gr.ids.length + ')</option>'; }).join('') + '</optgroup>';
    }).join('');
    // Harita
    var plakas = lvl === 'ilce' ? items.filter(function (x) { return !isGrp(x.id); }).map(function (x) { return VK.ilceByKod[x.id].plaka; }).filter(function (p, i, a) { return a.indexOf(p) === i; }) : [];
    if (lvl === 'ilce' && plakas.length === 1) {
      $('k-map-title').textContent = VK.byKod[plakas[0]].ad + ' ilçeleri';
      ilceGeo(plakas[0]).then(function (geo) {
        if (!geo || ST.view !== 'kars') return;
        $('k-map').innerHTML = ilceSvg(geo, function (z) { var it = items.filter(function (x) { return x.id === z.kod; })[0]; return it ? ' style="fill:' + col(it) + '"' : ''; });
      });
    } else {
      $('k-map-title').textContent = lvl === 'il' ? 'Seçilen iller' : 'Seçilen ilçelerin illeri';
      $('k-map').innerHTML = '<svg viewBox="' + ST.map.viewBox + '">' + ST.map.iller.map(function (il, i) {
        var it = items.filter(function (x) { return !isGrp(x.id) && (lvl === 'il' ? x.id === i : VK.ilceByKod[x.id].plaka === il.kod); })[0];
        return '<path d="' + il.d + '"' + (it ? ' style="fill:' + col(it) + '"' : '') + '/>';
      }).join('') + '</svg>';
    }
    // Haritada karşılaştırma (il düzeyi): ilçe değerleri ortak ölçekte
    var khIl = lvl === 'il' ? items.filter(function (x) { return !isGrp(x.id) && ST.ds.detay[x.id + 1]; }) : [];
    if (khIl.length) khCiz($('k-harita'), { plakalar: khIl.map(function (x) { return x.id + 1; }), renkler: khIl.map(col), kod: ST.khKod, onKod: function (k) { ST.khKod = k; } });
    else if ($('k-harita')) $('k-harita').hidden = true;
    // Benzerleri
    var t = items.filter(function (x) { return !isGrp(x.id); })[0], bz = t ? kBenzer().slice(0, 6) : [];
    $('k-benzer-title').textContent = t ? 'En çok benzeyenler: ' + kShort(lvl, t.id) : 'Benzerleri';
    $('k-benzer-meta').textContent = t ? (lvl === 'il' ? '81 il' : 'Verisi olan ilçeler') + ' arasında, oran ve ortalama göstergelerin son değerlerine göre. Skor 100\'e yaklaştıkça benzerlik artar.' : '';
    $('k-benzer').innerHTML = bz.length ? bz.map(function (b) {
      return '<li><span class="a">' + esc(kName(lvl, b.id)) + '</span><span class="s"><i style="width:' + b.skor + '%"></i></span><b>' + b.skor + '</b><button type="button" class="btn btn--sm" data-id="' + b.id + '"' + (items.length >= KMAX ? ' disabled' : '') + ' data-track="Karşılaştır: benzer ekle">Ekle</button></li>';
    }).join('') : '<li class="vk-none">Benzerlik için en az üç ortak gösterge gerekir.</li>';

    // Zaman grafiği
    var prevG = ST.kg;
    $('k-g').innerHTML = tema ? VK.gGrupla(gs).map(function (gr) {
        return gr.tek ? '<option value="' + gr.gs[0].g.kod + '">' + esc(gr.gs[0].g.ad) + '</option>' : '<optgroup label="' + esc(gr.ad) + '">' + gr.gs.map(function (x) { return '<option value="' + x.g.kod + '">' + esc(x.g.ad) + '</option>'; }).join('') + '</optgroup>';
      }).join('') : gOpts(gs);
    var g = gs.filter(function (x) { return x.kod === prevG; })[0] || gs.filter(function (x) { return !x.toplanabilir && x.yon && x.yon !== 'notr'; })[0] || gs[0];
    if (g) { ST.kg = g.kod; $('k-g').value = g.kod; drawKLine(g); }
    // Tema karnesi (il)
    $('k-tema-card').hidden = lvl !== 'il'; if (lvl !== 'il') $('k-line').closest('.vk-card').style.gridColumn = '1 / -1';
    if (lvl === 'il') {
      var tsc = function (tm, id) { if (!isGrp(id)) return themeScore(tm, id); var v = kMembers(id).map(function (m) { return themeScore(tm, m); }).filter(function (z) { return z != null; }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; };
      var rowsT = ST.temalar.map(function (tm) { return { t: tm, v: items.map(function (x) { return tsc(tm, x.id); }) }; }).filter(function (r) { return r.v.some(function (v) { return v != null; }); });
      var W = 520, rh = 40, m = { l: 96, r: 16, t: 20, b: 26 }, H = m.t + m.b + rowsT.length * rh, X = function (v) { return m.l + v / 100 * (W - m.l - m.r); };
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tema karnesi karşılaştırması">';
      [0, 25, 50, 75, 100].forEach(function (v) { s += '<line class="vk-ax" x1="' + X(v) + '" x2="' + X(v) + '" y1="' + (m.t - 6) + '" y2="' + (H - m.b) + '" stroke-dasharray="' + (v === 50 ? '0' : '2 3') + '"/><text class="vk-tick" x="' + X(v) + '" y="' + (H - 8) + '" text-anchor="middle">' + v + '</text>'; });
      rowsT.forEach(function (r, k) {
        var y = m.t + k * rh + rh / 2;
        s += '<text class="vk-lab" x="' + (m.l - 10) + '" y="' + (y + 4) + '" text-anchor="end"' + (tema && tema.ad === r.t.ad ? ' style="font-weight:800;fill:' + (tema.renk || 'currentColor') + '"' : '') + '>' + esc(r.t.ad) + '</text>';
        var vs = r.v.filter(function (v) { return v != null; });
        if (vs.length > 1) s += '<line x1="' + X(Math.min.apply(null, vs)) + '" x2="' + X(Math.max.apply(null, vs)) + '" y1="' + y + '" y2="' + y + '" stroke="' + cssv('--rule') + '" stroke-width="4" stroke-linecap="round"/>';
        r.v.forEach(function (v, i) { if (v == null) return; s += '<circle cx="' + X(v).toFixed(1) + '" cy="' + y + '" r="7.5" fill="' + col(items[i]) + '" stroke="' + cssv('--surface') + '" stroke-width="2" data-tip="' + esc('<b>' + kName('il', items[i].id) + '</b><span>' + r.t.ad + ': ' + Math.round(v) + '</span>') + '"/>'; });
      });
      $('k-tema').innerHTML = rowsT.length ? s + '</svg>' : '';
      $('k-tema-card').hidden = !rowsT.length;
      $('k-line').closest('.vk-card').style.gridColumn = rowsT.length ? '' : '1 / -1';
    }
    // Tablo
    drawKTable(gs);
    // Bulgular
    $('k-ins').innerHTML = kInsights(gs).map(function (x) { return '<article class="vk-ins" style="--c:' + (x.c || 'var(--acc)') + '"><span class="vk-ins__tag">' + esc(x.tag) + '</span><h3>' + esc(x.baslik) + '</h3><p>' + esc(x.metin) + '</p></article>'; }).join('');
  }
  function drawKLine(g) {
    var K = ST.K, pal = kPal(), ys = kYears(g);
    var series = K.items.map(function (x) { return { ad: kShort(K.lvl, x.id), renk: pal[x.slot], dash: isGrp(x.id), vals: ys.map(function (y) { return kVal(x.id, g, y); }) }; });
    if (K.lvl === 'il' && !g.toplanabilir) series.push({ ad: 'Türkiye', renk: cssv('--ink'), dash: true, vals: ys.map(function (y) { var t = VK.turkiye(ST.ds, g, y); return t ? t.v : null; }) });
    $('k-line-title').textContent = g.ad + (g.birim ? ', ' + g.birim : '') + (K.lvl === 'il' && !g.toplanabilir ? '. Kesikli çizgi Türkiye değeridir.' : '.');
    lineChart($('k-line'), $('k-line-keys'), ys, series, g);
  }
  function drawKTable(gs) {
    var K = ST.K, pal = kPal(), items = K.items, lvl = K.lvl;
    if (!items.length) { $('k-table').innerHTML = ''; return; }
    var ncol = items.length + (lvl === 'il' ? 2 : 1);
    var h = '<thead><tr><th class="vk-kt__g">Gösterge</th>' + items.map(function (x) { return '<th class="vk-kt__v" style="--c:' + pal[x.slot] + '"><span class="vk-kt__ad"><span class="vk-kdot" style="background:' + pal[x.slot] + '"></span>' + esc(kShort(lvl, x.id)) + '</span></th>'; }).join('') + (lvl === 'il' ? '<th class="vk-kt__v vk-kt__tr">Türkiye</th>' : '') + '</tr></thead><tbody>';
    if (lvl === 'ilce') {
      h += '<tr class="vk-kth"><th colspan="' + ncol + '" style="--c:var(--ink-2)">Genel</th></tr>';
      h += '<tr><td class="vk-kt__g">Yüzölçümü <small>km²</small></td>' + items.map(function (x) { if (isGrp(x.id)) return '<td class="vk-kt__v">—</td>'; var a = VK.ilceAlan(ST.kdets[VK.ilceByKod[x.id].plaka], x.id); return '<td class="vk-kt__v"><b>' + (a ? nf(a.v, 0) : '—') + '</b></td>'; }).join('') + '</tr>';
      var koyN = items.map(function (x) { if (isGrp(x.id)) return 0; var d = ST.kdets[VK.ilceByKod[x.id].plaka]; return d ? d.koyler.filter(function (k) { return k.ilce === x.id; }).length : 0; });
      if (koyN.some(function (n) { return n; })) h += '<tr><td class="vk-kt__g">Köy sayısı</td>' + koyN.map(function (n) { return '<td class="vk-kt__v"><b>' + (n || '—') + '</b></td>'; }).join('') + '</tr>';
    }
    var bos = 0;
    hiyerarsi(gs).forEach(function (t) {
      var tHtml = '';
      t.altlar.forEach(function (al) {
        var aHtml = '';
        al.gs.forEach(function (g) {
          var ys = kYears(g), y = ys[ys.length - 1], vals = items.map(function (x) { return kVal(x.id, g, y); });
          var nn = vals.filter(function (v) { return v != null; });
          if (!nn.length) { bos++; return; } // seçilenlerin hiçbirinde verisi olmayan gösterge gösterilmez
          var dir = g.yon === 'dusuk_iyi' ? -1 : g.yon === 'yuksek_iyi' ? 1 : 0;
          var best = dir && nn.length > 1 ? (dir > 0 ? Math.max : Math.min).apply(null, nn) : null;
          aHtml += '<tr><td class="vk-kt__g">' + esc(g.ad) + ' <small>' + y + (g.birim ? ' · ' + esc(g.birim) : '') + '</small><span class="vk-kt__kay">' + kaynakLink(g, false) + '</span></td>' + items.map(function (x, i) {
            var v = vals[i], rk = v != null ? kRank(x.id, g, y) : null, tr = null;
            if (v != null && lvl === 'ilce' && !isGrp(x.id)) { var t2 = VK.ilceTrSira(ST.kdets[VK.ilceByKod[x.id].plaka], g.kod, x.id); if (t2 && t2.y === +y) tr = t2; }
            var sira = (rk ? '<span title="' + esc(rk.of) + ' içinde sıra">' + (lvl === 'ilce' ? 'İl ' : '') + rk.r + '/' + rk.n + '</span>' : '') + (tr ? '<span title="Türkiye\'deki ' + tr.n + ' ilçe içinde sıra">TR ' + tr.r + '/' + tr.n + '</span>' : '');
            return '<td class="vk-kt__v' + (best != null && v === best ? ' is-best' : '') + '"><b>' + VK.fmt(v, g, true) + '</b>' + (sira ? '<span class="vk-krk">' + sira + '</span>' : '') + '</td>';
          }).join('') + (lvl === 'il' ? '<td class="vk-kt__v vk-kt__tr">' + (function () { var tr = VK.turkiye(ST.ds, g, y); return tr ? '<b>' + VK.fmt(tr.v, g, true) + '</b>' : '—'; })() + '</td>' : '') + '</tr>';
        });
        if (aHtml && t.altlar.length > 1) aHtml = '<tr class="vk-kta"><td colspan="' + ncol + '">' + esc(al.ad) + '</td></tr>' + aHtml;
        tHtml += aHtml;
      });
      if (tHtml) h += '<tr class="vk-kth"><th colspan="' + ncol + '" style="--c:' + t.renk + '">' + esc(t.ad) + '</th></tr>' + tHtml;
    });
    ST.kBos = bos;
    $('k-table').innerHTML = h + '</tbody>';
    var tm = kTema(); $('k-table-title').textContent = tm ? tm.ad + ' göstergeleri' : 'Tüm göstergeler';
    $('k-table-meta').textContent = 'Göstergeler tema ve alt başlığa göre gruplu, her biri son yılıyla. Değerin altındaki ' + (lvl === 'il' ? 'sayı 81 il içindeki sıradır' : '"İl" kendi ilinin ilçeleri, "TR" Türkiye\'deki bütün ilçeler içindeki sıradır') + '; ● yönü tanımlı göstergelerde seçilenler arasında sıralamanın ilk sırasındaki değeri gösterir.' + (ST.kBos ? ' Seçilenlerin hiçbirinde verisi olmayan ' + ST.kBos + ' gösterge gizlendi.' : '');
  }
  function kInsights(gs) {
    var K = ST.K, items = K.items, pal = kPal(), out = [];
    if (items.length < 2) return out;
    // Kim kaç göstergede önde
    var wins = items.map(function () { return 0; }), tot = 0, gaps = [], trends = [];
    gs.forEach(function (g) {
      var ys = kYears(g), y = ys[ys.length - 1], vals = items.map(function (x) { return kVal(x.id, g, y); });
      if (vals.some(function (v) { return v == null; })) return;
      if (g.yon && g.yon !== 'notr') {
        tot++; var b = (g.yon === 'yuksek_iyi' ? Math.max : Math.min).apply(null, vals);
        vals.forEach(function (v, i) { if (v === b) wins[i]++; });
      }
      // kat farkı yalnızca hiçbir ilde eksi değer almayan göstergelerde anlamlıdır (büyümeye katkı, net göç gibi serilerde sıfıra yakın değerler dev oranlar üretir)
      if (!g.toplanabilir) { var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), tum = (VK.values(ST.ds, g.kod, y) || []).filter(function (v) { return v != null; }); if (mn > 0 && tum.every(function (v) { return v >= 0; }) && mx / mn <= 50) gaps.push({ g: g, k: mx / mn, y: y, vals: vals }); }
      if (ys.length >= 2) {
        var ch = items.map(function (x) { var a = kVal(x.id, g, ys[0]), c = kVal(x.id, g, y); return yuzdeAnlamli(c, a) ? (c - a) / a * 100 : null; });
        if (ch.some(function (v) { return v != null && v > 1; }) && ch.some(function (v) { return v != null && v < -1; })) trends.push({ g: g, ch: ch, y0: ys[0], y1: y, sp: Math.max.apply(null, ch.filter(function (v) { return v != null; })) - Math.min.apply(null, ch.filter(function (v) { return v != null; })) });
      }
    });
    if (tot) {
      var bi = wins.indexOf(Math.max.apply(null, wins));
      out.push({ tag: 'Genel tablo', c: pal[items[bi].slot], baslik: kShort(K.lvl, items[bi].id) + ', ' + tot + ' göstergenin ' + VK.ek3(wins[bi]) + ' sıralamada ilk sırada', metin: 'Yönü tanımlı ' + tot + ' göstergede seçilenler arasında ilk sırada olma sayısı: ' + items.map(function (x, i) { return kShort(K.lvl, x.id) + ' ' + wins[i]; }).join(', ') + '.' });
    }
    gaps.sort(function (a, b) { return b.k - a.k; });
    if (gaps[0] && gaps[0].k >= 1.3) {
      var gp = gaps[0], iM = gp.vals.indexOf(Math.max.apply(null, gp.vals)), im = gp.vals.indexOf(Math.min.apply(null, gp.vals));
      out.push({ tag: 'En büyük fark', baslik: gp.g.ad + ': ' + nf(gp.k, 1) + ' kat', metin: gp.y + ' yılında ' + kShort(K.lvl, items[iM].id) + ' ' + VK.fmt(gp.vals[iM], gp.g) + unit(gp.g) + ', ' + kShort(K.lvl, items[im].id) + ' ' + VK.fmt(gp.vals[im], gp.g) + unit(gp.g) + '.' });
    }
    trends.sort(function (a, b) { return b.sp - a.sp; });
    if (trends[0]) {
      var tr = trends[0];
      out.push({ tag: 'Ters yönlü hareket', baslik: tr.g.ad + ' farklı yönlerde', metin: tr.y0 + '–' + tr.y1 + ' döneminde ' + items.map(function (x, i) { return tr.ch[i] == null ? null : kShort(K.lvl, x.id) + ' ' + pctf(tr.ch[i]); }).filter(Boolean).join(', ') + '.' });
    }
    return out;
  }
  function kSetup() {
    $('k-level').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || b.disabled || b.dataset.l === ST.K.lvl) return; ST.K = { lvl: b.dataset.l, items: [], tema: ST.K.tema }; kHash(false); });
    $('k-sel').addEventListener('click', function (e) { var b = e.target.closest('button[data-id]'); if (!b) return; var id = b.dataset.id; ST.K.items = ST.K.items.filter(function (x) { return String(x.id) !== id; }); kHash(false); });
    $('k-grp').onchange = function () { var v = this.value; this.value = ''; if (v) kAdd(v); };
    $('k-benzer').addEventListener('click', function (e) { var b = e.target.closest('button[data-id]'); if (b) kAdd(+b.dataset.id); });
    var addQ = function () {
      var v = $('k-q').value.trim(); if (!v) return; var id = null;
      if (ST.K.lvl === 'il') { var m = VK.matchIl('', v); if (m.il) id = m.il.kod - 1; }
      else {
        var mm = /^(.*)\((.*)\)\s*$/.exec(v), ad = mm ? mm[1] : v, ilAd = mm ? mm[2] : null;
        Object.keys(ST.kdets).forEach(function (p) {
          if (id != null) return; p = +p;
          if (ilAd && VK.matchIl('', ilAd).il !== VK.byKod[p]) return;
          if (!ilAd && /merkez$/i.test(VK.norm(ad)) && VK.norm(ad).indexOf(VK.norm(VK.byKod[p].ad)) !== 0) return;
          var r = VK.matchIlce(p, ad.replace(/\s*(mrk\.?|merkez)\s*$/i, '') || 'Merkez'); if (r.ilce) id = r.ilce.kod;
        });
      }
      if (id == null) { $('k-q').setCustomValidity('Bulunamadı'); $('k-q').reportValidity(); setTimeout(function () { $('k-q').setCustomValidity(''); }, 1500); return; }
      $('k-q').value = ''; kAdd(id);
    };
    $('k-add').onclick = addQ;
    $('k-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') addQ(); });
    $('k-q').addEventListener('change', addQ);
    $('k-temalar').addEventListener('click', function (e) { var b = e.target.closest('button[data-t]'); if (!b || b.dataset.t === (ST.K.tema || '')) return; ST.K.tema = b.dataset.t; kHash(true); ST.kg = null; drawKars(); });
    $('k-g').onchange = function () { ST.kg = this.value; var g = kGs().filter(function (x) { return x.kod === ST.kg; })[0]; if (g) drawKLine(g); };
    $('k-csv').onclick = function () { pdfIndir(this, raporKars); };
  }

  /* ------------------------------------------------------------------
     ANALİZLER
     ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------
     BÖLGESEL ANALİZ: gruplara (bölge, büyükşehir, nüfus sınıfı…) göre zaman serisi,
     Türkiye payı / endeksi, karne, uçurum ve tema karnesi
     ------------------------------------------------------------------ */
  function bPal() { return isDark() ? ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#0ca30c', '#9085e9', '#e66767'] : ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']; }
  /* Bir grubun yıl değeri: toplanabilirse toplam, değilse nüfus ağırlıklı (yoksa basit) il ortalaması.
     Grubun illerinin en az %80'inde veri yoksa (eksik_sifir göstergeler hariç) değer üretilmez. */
  function grupDeger(g, ids, y, w) {
    var arr = VK.values(ST.ds, g.kod, y); if (!arr) return null;
    var v = [], ww = [];
    ids.forEach(function (i) { if (arr[i] != null) { v.push(arr[i]); ww.push(w ? w[i] : null); } });
    if (!v.length || (!g.eksik_sifir && v.length < ids.length * 0.8)) return null;
    if (g.toplanabilir) return v.reduce(function (a, b) { return a + b; }, 0);
    if (w && ww.every(function (x) { return x > 0; })) { var sw = ww.reduce(function (a, b) { return a + b; }, 0); return v.reduce(function (a, b, k) { return a + b * ww[k]; }, 0) / sw; }
    return v.reduce(function (a, b) { return a + b; }, 0) / v.length;
  }
  // il nüfus göstergesinin kodu veri seti başına bir kez bulunur (analizde nüfus ağırlığı için her grafikte çağrılıyordu)
  function ilNufusKod() { if (ST._nkDs === ST.ds) return ST._nk; var g = nufusG(ST.ds.gostergeler.filter(function (x) { return VK.years(ST.ds, x.kod).length; })); ST._nkDs = ST.ds; ST._nk = g ? g.kod : null; return ST._nk; }
  function nufusAgirlik(y) {
    var nk = ilNufusKod(), ys = nk ? VK.years(ST.ds, nk) : []; if (!ys.length) return null;
    var yy = ys.reduce(function (a, b) { return Math.abs(b - y) < Math.abs(a - y) ? b : a; });
    return VK.values(ST.ds, nk, yy);
  }
  function renderBolge(g) {
    var ds = ST.ds, kats = VK.kategoriler(ds, 'il'), kat = kats.filter(function (k) { return k.key === ST.bgrp; })[0] || kats[0]; ST.bgrp = kat.key;
    $('b-grp').innerHTML = kats.map(function (k) { return '<option value="' + k.key + '"' + (k === kat ? ' selected' : '') + '>' + esc(k.ad) + '</option>'; }).join('');
    var bolgeMi = kat.key === 'bolge', GR = bolgeMi ? 'bölge' : 'grup', GRn = bolgeMi ? 'bölgenin' : 'grubun', GRlar = bolgeMi ? 'bölgeler' : 'gruplar', GRlarin = bolgeMi ? 'bölgelerin' : 'grupların', GRun = bolgeMi ? 'bölgenin' : 'grubun';
    var gruplar = VK.kategoriGruplari(kat, VK.iller.map(function (_, i) { return i; }));
    var fazla = gruplar.length > 8; if (fazla) gruplar = gruplar.slice().sort(function (a, b) { return b.ids.length - a.ids.length; }).slice(0, 8);
    var pal = bPal(), ys = VK.years(ds, g.kod), agirlikli = !g.toplanabilir && g.kod !== ilNufusKod() && !!ilNufusKod();
    var seri = gruplar.map(function (gr, k) {
      return { ad: String(gr.deger).replace(/ Bölgesi$/, ''), tam: gr.deger, ids: gr.ids, renk: pal[k], vals: ys.map(function (y) { return grupDeger(g, gr.ids, y, agirlikli ? nufusAgirlik(y) : null); }) };
    });
    var tr = ys.map(function (y) { var t = VK.turkiye(ds, g, y); return t ? t.v : null; });
    var nasil = g.toplanabilir ? GR + ' toplamı' : (agirlikli ? 'nüfus ağırlıklı il ortalaması' : 'il ortalaması');
    $('b-sub').textContent = g.ad + (g.birim ? ' (' + g.birim + ')' : '') + ', ' + kat.ad.toLocaleLowerCase('tr') + ' gruplamasıyla. Her ' + GR + ' için değer ' + nasil + ' olarak hesaplanır; illerin en az %80\'inde verisi olmayan yıllar boş bırakılır.' + (fazla ? ' En kalabalık 8 grup gösteriliyor.' : '');
    $('b-line-title').textContent = (bolgeMi ? 'Bölgeler' : 'Gruplar') + ' zaman içinde nasıl değişti?';
    $('b-line-meta').textContent = 'Değerler ' + nasil + '.' + (g.toplanabilir ? '' : ' Kesikli çizgi Türkiye.');
    lineChart($('b-line'), $('b-line-keys'), ys, seri.concat(g.toplanabilir ? [] : [{ ad: 'Türkiye', renk: cssv('--ink'), dash: true, vals: tr }]), g);

    // Pay (toplanabilir) ya da Türkiye = 100 endeksi
    var payG, paySeri;
    if (g.toplanabilir) {
      paySeri = seri.map(function (s) { return { ad: s.ad, renk: s.renk, vals: s.vals.map(function (v, i) { var t = seri.reduce(function (a, x) { return x.vals[i] == null ? a : a + x.vals[i]; }, 0); return v == null || !t ? null : v / t * 100; }) }; });
      payG = { ad: 'Pay', birim: '%', ondalik: 1 };
      $('b-pay-title').textContent = 'Türkiye içindeki paylar nasıl değişti?';
      $('b-pay-meta').textContent = 'Her ' + GRn + ' Türkiye toplamındaki payı (%).';
    } else {
      paySeri = seri.map(function (s) { return { ad: s.ad, renk: s.renk, vals: s.vals.map(function (v, i) { return v == null || !tr[i] ? null : v / tr[i] * 100; }) }; });
      paySeri.push({ ad: 'Türkiye = 100', renk: cssv('--ink'), dash: true, vals: ys.map(function () { return 100; }) });
      payG = { ad: 'Endeks', birim: '', ondalik: 0 };
      $('b-pay-title').textContent = 'Türkiye ortalamasına göre nerede duruyorlar? (Türkiye = 100)';
      $('b-pay-meta').textContent = '100\'ün üstü Türkiye değerinin üzerinde demektir. Farkın zamanla açılıp kapandığını gösterir.';
    }
    lineChart($('b-pay'), $('b-pay-keys'), ys, paySeri, payG);

    // Karşılaştırma yılları: bütün grupların değeri olan ilk ve son yıl
    var tam = ys.map(function (y, i) { return seri.every(function (s) { return s.vals[i] != null; }) ? i : -1; }).filter(function (i) { return i >= 0; });
    var ins = [];
    if (!tam.length) {
      $('b-karne').innerHTML = ''; $('b-karne-meta').textContent = 'Bu göstergede bütün ' + GRlarin + ' değeri olan bir yıl yok.';
      $('b-fark').innerHTML = ''; $('b-fark-keys').innerHTML = ''; $('b-fark-meta').textContent = '';
    } else {
      var i0 = tam[0], i1 = tam[tam.length - 1], y0 = ys[i0], y1 = ys[i1], yil = y1 - y0;
      var iyiYuksek = g.yon !== 'dusuk_iyi';
      var sira = function (i) { var o = seri.slice().sort(function (a, b) { return iyiYuksek ? b.vals[i] - a.vals[i] : a.vals[i] - b.vals[i]; }); var r = {}; o.forEach(function (s, k) { r[s.ad] = k + 1; }); return r; };
      var r0 = sira(i0), r1 = sira(i1), payI = function (s, i) { return paySeri[seri.indexOf(s)].vals[i]; };
      var satir = seri.slice().sort(function (a, b) { return r1[a.ad] - r1[b.ad]; }).map(function (s) {
        var v0 = s.vals[i0], v1 = s.vals[i1], ch = yuzdeAnlamli(v1, v0) ? (v1 - v0) / v0 * 100 : null, cagr = yil > 0 && v0 > 0 && v1 > 0 ? (Math.pow(v1 / v0, 1 / yil) - 1) * 100 : null;
        var arr = VK.values(ds, g.kod, y1) || [], ic = s.ids.filter(function (i) { return arr[i] != null; }).sort(function (a, b) { return iyiYuksek ? arr[b] - arr[a] : arr[a] - arr[b]; });
        return { s: s, v0: v0, v1: v1, ch: ch, cagr: cagr, pay0: payI(s, i0), pay1: payI(s, i1), d: r0[s.ad] - r1[s.ad], ust: ic[0], alt: ic[ic.length - 1], arr: arr };
      });
      var ilLink = function (i, arr) { return i == null ? '—' : '<a href="#/il/' + VK.iller[i].slug + '">' + esc(VK.iller[i].ad) + '</a> <small>' + VK.fmt(arr[i], g, true) + '</small>'; };
      var hdrPay = g.toplanabilir ? 'Pay ' + y1 : 'Türkiye = 100';
      $('b-karne').innerHTML = '<thead><tr><th>Sıra</th><th>' + (bolgeMi ? 'Bölge' : 'Grup') + '</th><th class="num">İl</th><th class="num">' + y0 + '</th><th class="num">' + y1 + '</th><th class="num">Değişim</th>' + (yil > 1 ? '<th class="num">Yıllık ort.</th>' : '') + '<th class="num">' + hdrPay + '</th><th>' + (g.yon === 'dusuk_iyi' ? 'En düşük il' : 'En yüksek il') + '</th><th>' + (g.yon === 'dusuk_iyi' ? 'En yüksek il' : 'En düşük il') + '</th></tr></thead><tbody>' +
        satir.map(function (r) {
          var tone = r.ch == null || !g.yon || g.yon === 'notr' ? '' : ((g.yon === 'yuksek_iyi') === (r.ch > 0) ? ' vk-pos' : ' vk-neg');
          return '<tr><td>' + r1[r.s.ad] + (r.d ? ' <small class="' + (r.d > 0 ? 'vk-pos' : 'vk-neg') + '">' + (r.d > 0 ? '▲' : '▼') + Math.abs(r.d) + '</small>' : '') + '</td><td><span class="vk-kname"><i style="background:' + r.s.renk + '"></i>' + esc(r.s.tam) + '</span></td><td class="num">' + r.s.ids.length + '</td>' +
            '<td class="num">' + VK.fmt(r.v0, g, true) + '</td><td class="num"><b>' + VK.fmt(r.v1, g, true) + '</b></td><td class="num' + tone + '">' + (r.ch == null ? '—' : pctf(r.ch)) + '</td>' + (yil > 1 ? '<td class="num">' + (r.cagr == null ? '—' : pctf(r.cagr)) + '</td>' : '') +
            '<td class="num">' + (r.pay1 == null ? '—' : g.toplanabilir ? '%' + nf(r.pay1, 1) : nf(r.pay1, 0)) + '</td><td>' + ilLink(r.ust, r.arr) + '</td><td>' + ilLink(r.alt, r.arr) + '</td></tr>';
        }).join('') + '</tbody>';
      $('b-karne-meta').textContent = y0 + ' ile ' + y1 + ' karşılaştırması (bütün ' + GRlarin + ' verisi olan ilk ve son yıl). ' + (g.yon === 'dusuk_iyi' ? 'Düşük değer 1. sırada.' : g.yon === 'yuksek_iyi' ? 'Yüksek değer 1. sırada.' : 'Büyükten küçüğe sıralı.') + ' Oklar ' + y0 + '\'e göre sıra değişimini gösterir.';

      // Uçurum: en yüksek / en düşük grup oranı
      var pozitif = seri.every(function (s) { return tam.every(function (i) { return s.vals[i] > 0; }); });
      var fark = ys.map(function (y, i) {
        if (tam.indexOf(i) < 0) return null;
        var v = seri.map(function (s) { return s.vals[i]; }), mx = Math.max.apply(null, v), mn = Math.min.apply(null, v);
        return pozitif ? mx / mn : mx - mn;
      });
      lineChart($('b-fark'), $('b-fark-keys'), ys, [{ ad: pozitif ? 'En yüksek / en düşük ' + GR : 'En yüksek − en düşük ' + GR, renk: (ST.temaOf[g.kod] || {}).renk || '#2a78d6', vals: fark }], pozitif ? { ad: 'Kat', birim: 'kat', ondalik: 2 } : g);
      $('b-fark-meta').textContent = pozitif ? 'En yüksek değerli ' + GR + ', en düşük değerli ' + GRun + ' kaç katı? Çizginin düşmesi farkın kapandığını gösterir.' : 'En yüksek ve en düşük ' + GR + ' arasındaki fark.';

      // Sonuçlar
      var bas = satir[0], son = satir[satir.length - 1], iyiAd = g.yon === 'notr' || !g.yon;
      ins.push({ tag: 'Durum', baslik: bas.s.tam + (g.yon === 'dusuk_iyi' ? ' en düşük' : ' en yüksek'), metin: y1 + ' yılında ' + D(g.ad) + ' bakımından ' + bas.s.tam + ' ' + VK.fmt(bas.v1, g) + unit(g) + ' ile ' + (g.yon === 'dusuk_iyi' ? 'en düşük' : 'en yüksek') + ' ' + GR + '; ' + son.s.tam + ' ' + VK.fmt(son.v1, g) + unit(g) + ' ile ' + (g.yon === 'dusuk_iyi' ? 'en yüksek' : 'en düşük') + '.' + (g.toplanabilir && bas.pay1 != null ? ' ' + bas.s.ad + ' tek başına toplamın %' + nf(bas.pay1, 1) + '\'ini oluşturuyor.' : '') });
      if (yil > 0) {
        var art = satir.filter(function (r) { return r.ch != null; }).sort(function (a, b) { return b.ch - a.ch; });
        if (art.length > 1) ins.push({ tag: 'Değişim', baslik: 'En hızlı değişen: ' + art[0].s.tam, metin: y0 + '–' + y1 + ' arasında ' + art[0].s.tam + ' ' + pctf(art[0].ch) + (art[0].cagr != null && yil > 1 ? ' (yılda ortalama ' + pctf(art[0].cagr) + ')' : '') + ', ' + art[art.length - 1].s.tam + ' ' + pctf(art[art.length - 1].ch) + ' değişti.' });
        var f0 = fark[i0], f1 = fark[i1];
        if (f0 && f1) { var rel = (f1 - f0) / Math.abs(f0) * 100; ins.push({ tag: 'Bölgesel fark', baslik: (bolgeMi ? 'Bölgeler' : 'Gruplar') + ' arası fark ' + (Math.abs(rel) < 3 ? 'yerinde sayıyor' : rel < 0 ? 'kapanıyor' : 'açılıyor'), metin: pozitif ? 'En yüksek ' + GR + ', en düşük ' + GRun + ' ' + y0 + ' yılında ' + nf(f0, 2) + ' katıydı; ' + y1 + ' yılında ' + nf(f1, 2) + ' katı.' : 'En yüksek ile en düşük ' + GR + ' arasındaki fark ' + y0 + ' yılında ' + VK.fmt(f0, g) + unit(g) + ', ' + y1 + ' yılında ' + VK.fmt(f1, g) + unit(g) + '.' }); }
        var hareket = satir.filter(function (r) { return r.d; }).sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); })[0];
        if (hareket) ins.push({ tag: 'Sıralama', baslik: hareket.s.tam + ' ' + Math.abs(hareket.d) + ' basamak ' + (hareket.d > 0 ? 'yükseldi' : 'düştü'), metin: y0 + ' yılında ' + (r0[hareket.s.ad]) + '. sıradaydı, ' + y1 + ' yılında ' + r1[hareket.s.ad] + '. sırada.' });
      }
      // Grup içi en büyük açıklık
      var ici = satir.filter(function (r) { return r.ust != null && r.alt != null && r.arr[r.alt] > 0; }).map(function (r) { return { r: r, k: r.arr[r.ust] / r.arr[r.alt] }; }).sort(function (a, b) { return b.k - a.k; })[0];
      if (!g.toplanabilir && ici && ici.k > 1.2 && seri.length > 2) ins.push({ tag: 'Grup içi', baslik: ici.r.s.tam + ' kendi içinde en dağınık ' + GR, metin: y1 + ' yılında ' + ici.r.s.tam + ' içinde ' + VK.iller[ici.r.ust].ad + ' (' + VK.fmt(ici.r.arr[ici.r.ust], g) + unit(g) + ') ile ' + VK.iller[ici.r.alt].ad + ' (' + VK.fmt(ici.r.arr[ici.r.alt], g) + unit(g) + ') arasında ' + nf(ici.k, 1) + ' kat fark var.' });
    }
    $('ins-bolge').innerHTML = ins.map(function (x) { return '<article class="vk-ins" style="--c:' + ((ST.temaOf[g.kod] || {}).renk || '#2a78d6') + '"><span class="vk-ins__tag">' + esc(x.tag) + '</span><h3>' + esc(x.baslik) + '</h3><p>' + esc(x.metin) + '</p></article>'; }).join('');
    bolgeTemaKarnesi(kat, gruplar);
  }
  /* Bölgelerin uzmanlaştığı alanlar: konum katsayısı = grubun gösterge payı / grubun nüfus payı.
     1'in üstü, grubun o alanda nüfusuna göre daha fazla pay aldığını gösterir. */
  function bolgeTemaKarnesi(kat, gruplar) {
    var anahtar = kat.key + '|' + gruplar.length + '|' + isDark(); if (ST.bheat === anahtar) return; ST.bheat = anahtar;
    var ds = ST.ds, el = $('b-heat'), son = $('b-heat-sonuc');
    var nk = ilNufusKod(), nys = nk ? VK.years(ds, nk) : [];
    if (!nys.length || gruplar.length < 2) { el.innerHTML = '<p class="vk-none">Uzmanlaşma hesabı için il nüfusu verisi gerekir.</p>'; son.innerHTML = ''; return; }
    var tumIds = VK.iller.map(function (_, i) { return i; });
    // Satırlar: her alt başlıktan bir toplanabilir gösterge (çeşitli olanlarda "Toplam" çeşidi)
    var aday = ds.gostergeler.filter(function (g) {
      if (!g.toplanabilir || g.kategori === 'Nüfus' || g.kod === nk || /^afad/.test(g.kod)) return false;
      var ys = VK.years(ds, g.kod); if (!ys.length) return false;
      var a = VK.values(ds, g.kod, ys[ys.length - 1]) || [];
      return g.eksik_sifir || a.filter(function (v) { return v != null; }).length >= 75;
    });
    var satir = [];
    hiyerarsi(aday).forEach(function (t) {
      t.altlar.forEach(function (a) {
        var gr = a.gruplar[0], x = gr.gs.filter(function (z) { return /toplam/i.test(z.etiket); })[0] || gr.gs[0];
        satir.push({ t: t, a: a, g: x.g });
        // kalabalık alt başlıklarda (ör. ürünler) ilk üç gösterge
        if (a.gruplar.length >= 6) a.gruplar.slice(1, 3).forEach(function (gg) { satir.push({ t: t, a: a, g: gg.gs[0].g }); });
      });
    });
    satir = satir.slice(0, 48);
    satir.forEach(function (r) {
      var ys = VK.years(ds, r.g.kod), y = ys[ys.length - 1], arr = VK.values(ds, r.g.kod, y) || [];
      var ny = nys.reduce(function (p, q) { return Math.abs(q - y) < Math.abs(p - y) ? q : p; }), nArr = VK.values(ds, nk, ny) || [];
      var top = tumIds.reduce(function (s, i) { return s + (arr[i] || 0); }, 0), ntop = tumIds.reduce(function (s, i) { return s + (nArr[i] || 0); }, 0);
      r.y = y;
      r.lq = gruplar.map(function (gr) {
        var v = gr.ids.reduce(function (s, i) { return s + (arr[i] || 0); }, 0), n = gr.ids.reduce(function (s, i) { return s + (nArr[i] || 0); }, 0);
        return top > 0 && ntop > 0 && n > 0 ? (v / top) / (n / ntop) : null;
      });
    });
    satir = satir.filter(function (r) { return r.lq.some(function (v) { return v != null; }); });
    if (!satir.length) { el.innerHTML = '<p class="vk-none">Uzmanlaşma için toplanabilir gösterge yok.</p>'; son.innerHTML = ''; return; }
    var dk = isDark(), R = dk ? ['#7a3418', '#4a2a1e', 'transparent', '#1c3a5e', '#1c5cab'] : ['#f4b393', '#fbdcc9', 'transparent', '#cde2fb', '#86b6ef'];
    var renk = function (v) { return v == null ? 'transparent' : R[v < 0.5 ? 0 : v < 0.8 ? 1 : v <= 1.25 ? 2 : v <= 2 ? 3 : 4]; };
    var kisa = function (x) { return String(x).replace(/ Bölgesi$/, ''); };
    var onceki = '';
    el.innerHTML = '<div class="vk-heatkey"><span><i style="background:' + R[0] + '"></i>0,5 altı</span><span><i style="background:' + R[1] + '"></i>0,5–0,8</span><span><i class="bos"></i>0,8–1,25 (nüfusuyla orantılı)</span><span><i style="background:' + R[3] + '"></i>1,25–2</span><span><i style="background:' + R[4] + '"></i>2 kat ve üstü</span></div>' +
      '<div class="vk-tablewrap vk-tablewrap--tall"><table class="vk-table vk-heattab"><thead><tr><th>Gösterge</th>' + gruplar.map(function (gr) { return '<th class="num">' + esc(kisa(gr.deger)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      satir.map(function (r) {
        var bas = r.t.ad + ' › ' + r.a.ad, h = bas !== onceki ? '<tr class="vk-heatgrp"><th colspan="' + (gruplar.length + 1) + '">' + esc(r.t.ad) + (r.t.altlar.length > 1 ? ' › ' + esc(r.a.ad) : '') + '</th></tr>' : ''; onceki = bas;
        return h + '<tr><th scope="row">' + esc(r.g.ad) + ' <small>' + r.y + '</small></th>' + r.lq.map(function (v, k) { return '<td class="num" style="background:' + renk(v) + '" data-tip="' + esc('<b>' + gruplar[k].deger + '</b><span>' + r.g.ad + ', ' + r.y + '</span><br><span>Nüfus payına göre ' + (v == null ? '—' : nf(v, 2) + ' kat') + '</span>') + '">' + (v == null ? '—' : nf(v, 2)) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
    // Sonuç: her grubun en belirgin üç uzmanlığı
    son.innerHTML = '<h4>Her ' + (kat.key === 'bolge' ? 'bölgenin' : 'grubun') + ' Türkiye ortalamasının en çok üzerinde olduğu alanlar</h4><ul>' + gruplar.map(function (gr, k) {
      var o = satir.filter(function (r) { return r.lq[k] != null; }).sort(function (a, b) { return b.lq[k] - a.lq[k]; }).slice(0, 3).filter(function (r) { return r.lq[k] > 1.25; });
      return '<li><b>' + esc(kisa(gr.deger)) + ':</b> ' + (o.length ? o.map(function (r) { return esc(VK.lc ? r.g.ad : r.g.ad) + ' (' + nf(r.lq[k], 1) + ' kat)'; }).join(', ') : 'nüfusuna göre Türkiye ortalamasından belirgin biçimde ayrıştığı alan yok') + '</li>';
    }).join('') + '</ul>';
  }
  /* Analizler sayfası sekmeleri: yalnızca açık sekme hesaplanır; diğerleri açıldığında çizilir */
  var ATABS = ['bolge', 'esit', 'mekan', 'zaman', 'iliski', 'endeks'];
  function analizHash() { var q = { g: ST.ag, t: ST.at }; if (ST.aq && ST.aq.y2) q.y2 = ST.aq.y2; setHash('analizler', q, true); }
  function sekmeGoster(t) {
    ATABS.forEach(function (k) {
      var b = $('at-' + k), p = $('ap-' + k), on = k === t;
      b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; p.hidden = !on;
    });
  }
  function sekmeKur() {
    if (ST.atKur) return; ST.atKur = true;
    var liste = document.querySelector('.vk-atabs__list');
    var sec = function (t, odak) {
      ST.at = t; analizHash(); sekmeGoster(t);
      if (odak) $('at-' + t).focus();
      if ((ST.atKey || {})[t] !== analizAnahtar()) renderAnaliz(true);
    };
    ST.atSec = sec;
    liste.addEventListener('click', function (e) { var b = e.target.closest('[data-at]'); if (b) sec(b.dataset.at); });
    liste.addEventListener('keydown', function (e) {
      var i = ATABS.indexOf(ST.at), k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); sec(ATABS[(i + (k === 'ArrowRight' ? 1 : ATABS.length - 1)) % ATABS.length], true); }
      else if (k === 'Home') { e.preventDefault(); sec(ATABS[0], true); } else if (k === 'End') { e.preventDefault(); sec(ATABS[ATABS.length - 1], true); }
    });
    $('x-paylas').onclick = function () {
      analizHash();
      var b = this, ok = function () { b.textContent = 'Kopyalandı'; b.dataset.k = 'Kopyalandı'; setTimeout(function () { b.textContent = 'Bağlantıyı kopyala'; b.dataset.k = 'Bağlantı'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(ok, function () { prompt('Bağlantı:', location.href); });
      else prompt('Bağlantı:', location.href);
      olay('paylas', 'analiz-' + ST.at);
    };
  }
  function analizAnahtar() { return ST.ag + '|' + isDark() + '|' + (ST.bgrp || '') + '|' + (ST.agrp || ''); }
  function renderAnaliz(sekmeDegisti) {
    var ds = ST.ds, gs = ds.gostergeler.filter(function (g) { return VK.years(ds, g.kod).length >= 2; });
    if (!gs.length) { $('x-ozet').innerHTML = '<p class="vk-none">Analizler için en az iki yıllık veri gerekir.</p>'; return; }
    var g = ds.byKod[ST.ag] || gs.filter(function (x) { return !x.toplanabilir && x.yon && x.yon !== 'notr'; })[0] || gs[0];
    if (gs.indexOf(g) < 0) g = gs[0];
    ST.ag = g.kod;
    if (ATABS.indexOf(ST.at) < 0) ST.at = 'bolge';
    sekmeKur(); sekmeGoster(ST.at);
    if (!sekmeDegisti) secici($('ag-sec'), gs, g.kod, function (k) { ST.ag = k; analizHash(); renderAnaliz(); }, 'Analiz göstergesi');
    var col = (ST.temaOf[g.kod] || {}).renk || '#2a78d6'; setAccent(col);
    $('ag-kaynak').innerHTML = kaynakLink(g);
    $('at-g').textContent = g.ad; $('at-g').title = g.ad;
    ST.atKey = ST.atKey || {}; ST.atKey[ST.at] = analizAnahtar();
    var t = ST.at;
    if (t === 'bolge') renderBolge(g);
    else if (t === 'esit') renderEsit(g, col);
    else if (t === 'zaman') renderSira(g);
    analiz2Yukle().then(function () { if (window.VKAnaliz) window.VKAnaliz.ciz(g, col, t); }).catch(function () { /* ek analizler yüklenemedi */ });
  }
  function renderEsit(g, col) {
    var ds = ST.ds, ins = [];

    // σ
    var sg = VK.sigma(ds, g.kod), ys = sg.map(function (x) { return x.y; });
    var cvG = { ad: 'Değişim katsayısı', birim: '%', ondalik: 1 };
    lineChart($('a-sigma'), $('a-sigma-keys'), ys, [{ ad: 'İller arası değişim katsayısı', renk: col, vals: sg.map(function (x) { return x.cv; }) }], cvG);
    if (sg.length >= 2) {
      var c0 = sg[0].cv, c1 = sg[sg.length - 1].cv, d = c1 - c0, rel = Math.abs(d) / c0 * 100;
      var yon = rel < 3 ? 'değişmedi' : d < 0 ? 'daraldı' : 'açıldı';
      ins.push({ baslik: 'İller arasındaki fark ' + yon, metin: g.ad + ' için iller arası değişim katsayısı ' + sg[0].y + ' yılında %' + nf(c0, 1) + ', ' + sg[sg.length - 1].y + ' yılında %' + nf(c1, 1) + '. ' + (rel < 3 ? 'İllerin birbirine uzaklığı belirgin biçimde değişmedi.' : d < 0 ? 'İller birbirine yaklaştı.' : 'İller birbirinden uzaklaştı.') + (sg[sg.length - 1].gini != null ? ' Son yılda Gini katsayısı ' + nf(sg[sg.length - 1].gini, 2) + '.' : ''), tag: 'İller arası fark' });
    }

    // β
    var b = VK.beta(ds, g.kod), el = $('a-beta');
    if (!b || b.pts.length < 5) { el.innerHTML = '<p class="vk-none">Bu gösterge için hesaplanamadı (pozitif değer ve en az iki yıl gerekir).</p>'; $('a-beta-meta').textContent = ''; }
    else {
      var W = 560, H = 360, m = { l: 60, r: 16, t: 16, b: 44 };
      var xv = b.pts.map(function (p) { return p.x; }), yv = b.pts.map(function (p) { return p.y; });
      var lg = shouldLog(xv), tx = function (v) { return lg ? Math.log10(v) : v; };
      var xmn = Math.min.apply(null, xv.map(tx)), xmx = Math.max.apply(null, xv.map(tx)), ymn = Math.min.apply(null, yv), ymx = Math.max.apply(null, yv);
      var xp = (xmx - xmn) * 0.06 || 1, yp = (ymx - ymn) * 0.1 || 1;
      var xt = lg ? logTicks(xmn - xp, xmx + xp) : niceTicks(xmn - xp, xmx + xp, 5), yt = niceTicks(ymn - yp, ymx + yp, 5);
      var x0 = Math.min(xt[0], xmn - xp), x1 = Math.max(xt[xt.length - 1], xmx + xp), y0 = Math.min(yt[0], ymn - yp), y1 = Math.max(yt[yt.length - 1], ymx + yp);
      var PX = function (v) { return m.l + (tx(v) - x0) / (x1 - x0) * (W - m.l - m.r); }, PXt = function (t) { return m.l + (t - x0) / (x1 - x0) * (W - m.l - m.r); }, PY = function (v) { return m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b); };
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Başlangıç düzeyi ve yıllık değişim">';
      s += '<g class="vk-grid">' + xt.filter(function (t) { return t >= x0 && t <= x1; }).map(function (t) { return '<line x1="' + PXt(t) + '" x2="' + PXt(t) + '" y1="' + m.t + '" y2="' + (H - m.b) + '"/>'; }).join('') + yt.filter(function (t) { return t >= y0 && t <= y1; }).map(function (t) { return '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + PY(t) + '" y2="' + PY(t) + '"/>'; }).join('') + '</g>';
      if (y0 < 0 && y1 > 0) s += '<line class="vk-ax" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + PY(0) + '" y2="' + PY(0) + '"/>';
      s += xt.filter(function (t) { return t >= x0 && t <= x1; }).map(function (t) { return '<text class="vk-tick" x="' + PXt(t) + '" y="' + (H - m.b + 16) + '" text-anchor="middle">' + VK.fmt(lg ? Math.pow(10, t) : t, g, true) + '</text>'; }).join('');
      s += yt.filter(function (t) { return t >= y0 && t <= y1; }).map(function (t) { return '<text class="vk-tick" x="' + (m.l - 8) + '" y="' + (PY(t) + 4) + '" text-anchor="end">' + (t < 0 ? '−%' + nf(-t, 1) : '%' + nf(t, 1)) + '</text>'; }).join('');
      s += '<text class="vk-lab" x="' + (W - m.r) + '" y="' + (H - 6) + '" text-anchor="end">' + esc(g.ad) + ', ' + b.y0 + (lg ? ' (log)' : '') + '</text><text class="vk-lab" x="' + m.l + '" y="' + (m.t - 4) + '">Yıllık ortalama değişim, ' + b.y0 + '–' + b.y1 + '</text>';
      // Eğri: y = a + b ln(x)
      var path = '', N = 40, lx0 = lg ? Math.pow(10, x0) : x0, lx1 = lg ? Math.pow(10, x1) : x1;
      for (var k = 0; k <= N; k++) { var xx = lg ? Math.pow(10, x0 + (x1 - x0) * k / N) : lx0 + (lx1 - lx0) * k / N; if (xx <= 0) continue; var yy = b.a + b.b * Math.log(xx); if (yy < y0 || yy > y1) continue; path += (path ? 'L' : 'M') + PX(xx).toFixed(1) + ',' + PY(yy).toFixed(1); }
      s += '<path d="' + path + '" fill="none" stroke="' + cssv('--ink') + '" stroke-width="2" stroke-dasharray="6 5" opacity=".55"/>';
      b.pts.forEach(function (p) { s += '<circle class="vk-dotp" style="--acc:' + col + '" cx="' + PX(p.x).toFixed(1) + '" cy="' + PY(p.y).toFixed(1) + '" r="5.5" data-tip="' + esc('<b>' + VK.iller[p.i].ad + '</b><span>' + b.y0 + ': ' + VK.fmt(p.x, g) + esc(unit(g)) + '</span><br><span>Yıllık değişim: ' + pctf(p.y) + '</span>') + '"/>'; });
      el.innerHTML = s + '</svg>';
      var a = Math.abs(b.r), sonuc;
      if (a < 0.2) sonuc = 'Başlangıç düzeyi ile sonraki değişim arasında belirgin bir ilişki yok; başlangıç değeri düşük illerin daha hızlı değiştiğine dair işaret görülmüyor.';
      else if (b.b < 0) sonuc = 'Başlangıçta düşük değerli iller daha hızlı arttı (ya da yüksek olanlar daha hızlı düştü): iller birbirine yaklaşma eğiliminde.';
      else sonuc = 'Başlangıçta yüksek değerli iller daha hızlı arttı: aradaki mesafe açılma eğiliminde.';
      $('a-beta-meta').textContent = 'Her nokta bir il. Kesikli eğri eğilimi gösterir (korelasyon ' + (b.r < 0 ? '−' : '') + nf(Math.abs(b.r), 2) + ', ' + b.n + ' il).';
      ins.push({ baslik: a < 0.2 ? 'Başlangıç düzeyi ile değişim arasında belirgin ilişki yok' : b.b < 0 ? 'Başlangıç değeri düşük illerde değişim daha hızlı' : 'Başlangıç değeri yüksek illerde değişim daha hızlı', metin: b.y0 + '–' + b.y1 + ': ' + sonuc, tag: 'Yakınsama' });
    }

    // Theil
    var kats = VK.kategoriler(ds, 'il'), ak = kats.filter(function (k) { return k.key === ST.agrp; })[0] || kats[0]; ST.agrp = ak.key;
    $('a-grp').innerHTML = kats.map(function (k) { return '<option value="' + k.key + '"' + (k === ak ? ' selected' : '') + '>' + esc(k.ad) + '</option>'; }).join('');
    $('a-grp').onchange = function () { ST.agrp = this.value; renderAnaliz(); };
    var bolgeMi = ak.key === 'bolge', AR = bolgeMi ? 'Bölgeler arası' : 'Gruplar arası', IC = bolgeMi ? 'Bölge içi' : 'Grup içi';
    var yL = ys[ys.length - 1], arr = VK.values(ds, g.kod, yL), th = VK.theil(arr, VK.iller.map(function (il, i) { return ak.deger(i); }));
    if (!th) { $('a-theil').innerHTML = '<p class="vk-none">Bu gösterge için hesaplanamadı (pozitif değer gerekir).</p>'; }
    else {
      var pay = th.pay || 0, W3 = 560, cB = col, cI = cssv('--soft');
      var gr = th.gruplar.sort(function (p, q) { return q.ort - p.ort; }), gmx = Math.max.apply(null, gr.map(function (x) { return x.ort; })), allMean = VK.stats(arr).mean;
      var s3 = '<svg viewBox="0 0 ' + W3 + ' ' + (62 + gr.length * 26) + '" role="img" aria-label="Bölgesel ayrışma">';
      var bx = Math.max(4, (W3 - 4) * pay / 100);
      s3 += '<rect x="0" y="6" width="' + bx + '" height="22" rx="4" fill="' + cB + '" data-tip="' + esc('<b>' + AR + '</b><span>%' + nf(pay, 0) + '</span>') + '"/>';
      s3 += '<rect x="' + (bx + 2) + '" y="6" width="' + Math.max(0, W3 - bx - 2) + '" height="22" rx="4" fill="' + cI + '" stroke="' + cssv('--rule') + '" data-tip="' + esc('<b>' + IC + '</b><span>%' + nf(100 - pay, 0) + '</span>') + '"/>';
      s3 += '<text class="vk-lab" x="0" y="46">' + AR + ' %' + nf(pay, 0) + '</text><text class="vk-tick" x="' + W3 + '" y="46" text-anchor="end">' + IC + ' %' + nf(100 - pay, 0) + '</text>';
      var L = 150;
      gr.forEach(function (x, k) {
        var yy = 62 + k * 26, w = (W3 - L - 70) * x.ort / gmx;
        s3 += '<text class="vk-tick" x="' + (L - 8) + '" y="' + (yy + 13) + '" text-anchor="end">' + esc(x.ad) + '</text>';
        s3 += '<rect x="' + L + '" y="' + (yy + 2) + '" width="' + Math.max(2, w).toFixed(1) + '" height="16" rx="4" fill="' + cB + '" opacity=".8" data-tip="' + esc('<b>' + x.ad + '</b><span>' + x.n + ' il, ortalama ' + VK.fmt(x.ort, g) + esc(unit(g)) + '</span>') + '"/>';
        s3 += '<text class="vk-tick" x="' + (L + w + 6) + '" y="' + (yy + 13) + '">' + VK.fmt(x.ort, g, true) + '</text>';
      });
      var mxl = L + (W3 - L - 70) * allMean / gmx;
      s3 += '<line x1="' + mxl + '" x2="' + mxl + '" y1="56" y2="' + (62 + gr.length * 26) + '" stroke="' + cssv('--ink') + '" stroke-dasharray="4 4" opacity=".6"/>';
      $('a-theil').innerHTML = s3 + '</svg>';
      $('a-theil-meta').textContent = yL + ' yılı, gruplama: ' + ak.ad + '. Üstteki çubuk iller arası eşitsizliğin (Theil) kaynağını, alttakiler grup ortalamalarını gösterir; kesikli çizgi 81 il ortalaması.';
      ins.push({ baslik: pay >= 50 ? 'Fark daha çok ' + (bolgeMi ? 'bölgeler' : 'gruplar') + ' arasından geliyor' : 'Fark daha çok ' + (bolgeMi ? 'bölgelerin' : 'grupların') + ' içinden geliyor', metin: yL + ' yılında ' + D(g.ad) + ' bakımından iller arası eşitsizliğin %' + VK.ek3(pay) + ' ' + VK.lc(ak.ad) + ' gruplarının ortalamaları arasındaki farktan kaynaklanıyor; geri kalanı aynı gruptaki iller arasındaki fark. En yüksek ortalama: ' + gr[0].ad + '; en düşük: ' + gr[gr.length - 1].ad + '.', tag: bolgeMi ? 'Bölgesel ayrışma' : 'Grup ayrışması' });
    }

    // En büyük illerin payı
    $('a-top-card').hidden = !g.toplanabilir;
    if (g.toplanabilir) {
      var t5 = ys.map(function (y) { return VK.topShare(VK.values(ds, g.kod, y), 5); }), t10 = ys.map(function (y) { return VK.topShare(VK.values(ds, g.kod, y), 10); });
      lineChart($('a-top'), $('a-top-keys'), ys, [{ ad: 'En büyük 10 il', renk: col, vals: t10 }, { ad: 'En büyük 5 il', renk: cssv('--ink'), dash: true, vals: t5 }], { ad: 'Pay', birim: '%', ondalik: 1 });
    }

    // İl içi fark (ilçe verisi olan iller)
    var dk = Object.keys(ds.detay).map(Number).filter(function (k) { return VK.byKod[k]; });
    $('a-ilce-card').hidden = !dk.length || !ds.ilce_gostergeler.length;
    if (dk.length && ds.ilce_gostergeler.length) {
      var tok = ST.aTok = {};
      Promise.all(dk.map(loadDetay)).then(function (dets) {
        if (ST.aTok !== tok) return;
        var ig = ds.ilce_gostergeler.filter(function (x) { return x.kod === g.kod; })[0] || ilceNufusG(ds.ilce_gostergeler) || ds.ilce_gostergeler[0];
        var rows = dk.map(function (pl, i) {
          var det = dets[i]; if (!det) return null;
          var yy = VK.ilceYears(det, ig.kod); if (!yy.length) return null;
          var m = VK.ilceVals(det, ig.kod, yy[yy.length - 1]), v = Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return x != null; });
          var st = VK.stats(v), cv = VK.cv(v), sum = v.reduce(function (a, c) { return a + c; }, 0);
          return { il: VK.byKod[pl], n: v.length, cv: cv, kat: st && st.min > 0 ? st.max / st.min : null, pay: ig.toplanabilir && sum ? st.max / sum * 100 : null, y: yy[yy.length - 1] };
        }).filter(Boolean);
        $('a-ilce').innerHTML = rows.length ? '<p class="vk-meta" style="margin-bottom:.6rem">Gösterge: <strong>' + esc(ig.ad) + '</strong>' + (ig.kod !== g.kod ? ' (seçili gösterge ilçe düzeyinde yok)' : '') + '.</p><div class="vk-tablewrap"><table class="vk-table"><thead><tr><th>İl</th><th class="num">Yıl</th><th class="num">İlçe</th><th class="num">Değişim katsayısı</th><th class="num">En yüksek / en düşük</th>' + (ig.toplanabilir ? '<th class="num">En büyük ilçenin payı</th>' : '') + '</tr></thead><tbody>' +
          rows.map(function (r) { return '<tr><td><a href="#/il/' + r.il.slug + '?ilce=1">' + esc(r.il.ad) + '</a></td><td class="num">' + r.y + '</td><td class="num">' + r.n + '</td><td class="num">' + (r.cv == null ? '—' : '%' + nf(r.cv, 1)) + '</td><td class="num">' + (r.kat == null ? '—' : nf(r.kat, 1) + ' kat') + '</td>' + (ig.toplanabilir ? '<td class="num">' + (r.pay == null ? '—' : '%' + nf(r.pay, 1)) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>' : '<p class="vk-none">İlçe verisi bulunamadı.</p>';
      });
    }

    $('ins-analiz').innerHTML = ins.map(function (x) { return '<article class="vk-ins" style="--c:' + col + '"><span class="vk-ins__tag">' + esc(x.tag) + '</span><h3>' + esc(x.baslik) + '</h3><p>' + esc(x.metin) + '</p></article>'; }).join('');
  }
  function renderSira(g) {
    var ds = ST.ds;
    // Sıralama hareketleri
    var mv = VK.rankMoves(ds, g);
    if (mv) {
      var up = mv.list.slice().sort(function (p, q) { return q.d - p.d; }).filter(function (x) { return x.d > 0; }).slice(0, 6);
      var dn = mv.list.slice().sort(function (p, q) { return p.d - q.d; }).filter(function (x) { return x.d < 0; }).slice(0, 6);
      var li = function (x) { return '<li><a href="#/il/' + VK.iller[x.i].slug + '">' + esc(VK.iller[x.i].ad) + '</a><span>' + x.r0 + ' → ' + x.r1 + '</span><b class="' + (x.d > 0 ? 'vk-pos' : 'vk-neg') + '">' + (x.d > 0 ? '+' : '−') + Math.abs(x.d) + '</b></li>'; };
      $('a-rank').innerHTML = '<div><h3>Sırası yükselenler</h3><ol>' + (up.map(li).join('') || '<li class="vk-none">Yok</li>') + '</ol></div><div><h3>Sırası düşenler</h3><ol>' + (dn.map(li).join('') || '<li class="vk-none">Yok</li>') + '</ol></div>';
      $('a-rank-meta').textContent = mv.y0 + ' ve ' + mv.y1 + ' sıralamaları. ' + (g.yon === 'dusuk_iyi' ? 'Düşük değer 1. sıradadır.' : g.yon === 'yuksek_iyi' ? 'Yüksek değer 1. sıradadır.' : 'Büyükten küçüğe sıralanmıştır.');
    }

  }
  var analiz2P = null;
  var kentP = null;
  function kentYukle() { if (!kentP) kentP = new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'assets/vk-kent.js?v=' + VKSURUM; sc.onload = ok; sc.onerror = function () { kentP = null; no(new Error('kent')); }; document.head.appendChild(sc); }); return kentP; }
  var hemsehriP = null;
  function hemsehriYukle() { if (!hemsehriP) hemsehriP = new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'assets/vk-hemsehri.js?v=' + VKSURUM; sc.onload = ok; sc.onerror = function () { hemsehriP = null; no(new Error('hemsehri')); }; document.head.appendChild(sc); }); return hemsehriP; }
  var urunP = null;
  var siraP = null;
  function siraYukle() { if (!siraP) siraP = new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'assets/vk-sira.js?v=' + VKSURUM; sc.onload = ok; sc.onerror = function () { siraP = null; no(); }; document.head.appendChild(sc); }); return siraP; }
  function urunYukle() { if (!urunP) urunP = new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'assets/vk-urun.js?v=' + VKSURUM; sc.onload = ok; sc.onerror = function () { urunP = null; no(new Error('urun')); }; document.head.appendChild(sc); }); return urunP; }
  function analiz2Yukle() { if (!analiz2P) analiz2P = new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'assets/vk-analiz.js?v=' + VKSURUM; sc.onload = ok; sc.onerror = function () { analiz2P = null; no(new Error('analiz')); }; document.head.appendChild(sc); }); return analiz2P; }
  function mixHex(a, b, t) { var A = toOklab(a), B = toOklab(b); return fromOklab(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
  /* ------------------------------------------------------------------
     İLİŞKİLER
     ------------------------------------------------------------------ */
  function renderIliski(changed) {
    var ds = ST.ds, gs = ds.gostergeler.filter(function (g) { return VK.years(ds, g.kod).length; });
    if (!ST.sxInit) {
      var rel = (ds.iliskiler || [])[0], pick = function (k) { return ds.byKod[k]; };
      var der = gs.filter(function (g) { return g.turetilmis; });
      var x = der[0] || gs.filter(function (g) { return !g.toplanabilir; })[0] || gs[0];
      var y = der.filter(function (g) { return g !== x && ST.temaOf[g.kod] !== ST.temaOf[x.kod]; })[0] || gs.filter(function (g) { return g !== x; })[0];
      $('sx').value = x.kod; $('sy').value = y.kod;
      var size = nufusG(gs) || gs.filter(function (g) { return g.toplanabilir; })[0];
      if (size) $('ss').value = size.kod;
      ST.sxInit = true;
    }
    var gx = ds.byKod[$('sx').value], gy = ds.byKod[$('sy').value], gsz = $('ss').value ? ds.byKod[$('ss').value] : null;
    var ys = VK.years(ds, gx.kod).filter(function (y) { return VK.years(ds, gy.kod).indexOf(y) >= 0; });
    var prevY = $('syear').value;
    $('syear').innerHTML = ys.map(function (y) { return '<option>' + y + '</option>'; }).join('') || '<option value="">Ortak yıl yok</option>';
    $('syear').value = changed === 'syear' && ys.indexOf(+prevY) >= 0 ? prevY : (ys.indexOf(+prevY) >= 0 && changed !== 'sx' && changed !== 'sy' ? prevY : ys[ys.length - 1]);
    var yr = +$('syear').value, el = $('scatter');
    if (!yr) { el.innerHTML = '<p class="vk-none">Bu iki göstergenin ortak yılı yok.</p>'; $('corr').innerHTML = ''; return; }
    var X = VK.values(ds, gx.kod, yr), Y = VK.values(ds, gy.kod, yr);
    var szY = gsz ? (VK.years(ds, gsz.kod).filter(function (y) { return y <= yr; }).pop() || VK.years(ds, gsz.kod)[0]) : null, S = gsz ? VK.values(ds, gsz.kod, szY) : null;
    var reg = $('sb').value;
    var pts = []; for (var i = 0; i < 81; i++) if (X[i] != null && Y[i] != null) pts.push(i);
    var pos = function (a) { return a.every(function (i) { return true; }); };
    var logX = shouldLog(pts.map(function (i) { return X[i]; })), logY = shouldLog(pts.map(function (i) { return Y[i]; }));
    var tx = function (v) { return logX ? Math.log10(v) : v; }, ty = function (v) { return logY ? Math.log10(v) : v; };
    var W = 640, H = 440, m = { l: 64, r: 20, t: 16, b: 48 };
    var xs = pts.map(function (i) { return tx(X[i]); }), yv = pts.map(function (i) { return ty(Y[i]); });
    var xmn = Math.min.apply(null, xs), xmx = Math.max.apply(null, xs), ymn = Math.min.apply(null, yv), ymx = Math.max.apply(null, yv);
    var xp = (xmx - xmn) * 0.06 || 1, yp = (ymx - ymn) * 0.08 || 1;
    var xt = logX ? logTicks(xmn - xp, xmx + xp) : niceTicks(xmn - xp, xmx + xp, 5), yt = logY ? logTicks(ymn - yp, ymx + yp) : niceTicks(ymn - yp, ymx + yp, 5);
    var x0 = Math.min(xt[0], xmn - xp), x1 = Math.max(xt[xt.length - 1], xmx + xp), y0 = Math.min(yt[0], ymn - yp), y1 = Math.max(yt[yt.length - 1], ymx + yp);
    var PX = function (v) { return m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r); }, PY = function (v) { return m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b); };
    var smax = S ? Math.max.apply(null, pts.map(function (i) { return S[i] || 0; })) : 0;
    var rad = function (i) { return S && S[i] != null && smax ? 4 + Math.sqrt(S[i] / smax) * 22 : 6.5; };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(gx.ad + ' ve ' + gy.ad) + ' dağılım grafiği">';
    s += '<g class="vk-grid">' + xt.filter(function (t) { return t >= x0 && t <= x1; }).map(function (t) { return '<line x1="' + PX(t) + '" x2="' + PX(t) + '" y1="' + m.t + '" y2="' + (H - m.b) + '"/>'; }).join('') +
      yt.filter(function (t) { return t >= y0 && t <= y1; }).map(function (t) { return '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + PY(t) + '" y2="' + PY(t) + '"/>'; }).join('') + '</g>';
    s += xt.filter(function (t) { return t >= x0 && t <= x1; }).map(function (t) { return '<text class="vk-tick" x="' + PX(t) + '" y="' + (H - m.b + 16) + '" text-anchor="middle">' + VK.fmt(logX ? Math.pow(10, t) : t, gx, true) + '</text>'; }).join('');
    s += yt.filter(function (t) { return t >= y0 && t <= y1; }).map(function (t) { return '<text class="vk-tick" x="' + (m.l - 8) + '" y="' + (PY(t) + 4) + '" text-anchor="end">' + VK.fmt(logY ? Math.pow(10, t) : t, gy, true) + '</text>'; }).join('');
    s += '<text class="vk-lab" x="' + (W - m.r) + '" y="' + (H - 8) + '" text-anchor="end">' + esc(gx.ad) + (gx.birim ? ' (' + esc(gx.birim) + ')' : '') + (logX ? ', log' : '') + '</text>';
    s += '<text class="vk-lab" x="' + m.l + '" y="' + (m.t - 2) + '">' + esc(gy.ad) + (gy.birim ? ' (' + esc(gy.birim) + ')' : '') + (logY ? ', log' : '') + '</text>';
    var pr = VK.pearson(X.map(function (v) { return v == null ? null : tx(v); }), Y.map(function (v) { return v == null ? null : ty(v); }));
    if (pr) s += '<line x1="' + PX(x0) + '" y1="' + PY(pr.a + pr.b * x0) + '" x2="' + PX(x1) + '" y2="' + PY(pr.a + pr.b * x1) + '" stroke="' + cssv('--ink') + '" stroke-width="2" stroke-dasharray="6 5" opacity=".55"/>';
    var order = pts.slice().sort(function (a, b) { return rad(b) - rad(a); });
    order.forEach(function (i) {
      var dim = reg && VK.iller[i].bolge !== reg, sel = i === ST.il;
      var tipH = '<b>' + esc(VK.iller[i].ad) + '</b><span>' + esc(gx.ad) + ': ' + VK.fmt(X[i], gx) + esc(unit(gx)) + '</span><br><span>' + esc(gy.ad) + ': ' + VK.fmt(Y[i], gy) + esc(unit(gy)) + '</span>' + (S && S[i] != null ? '<br><span>' + esc(gsz.ad) + ': ' + VK.fmt(S[i], gsz, true) + '</span>' : '');
      s += '<circle class="vk-dotp' + (sel ? ' is-sel' : '') + (dim ? ' is-dim' : '') + '" cx="' + PX(tx(X[i])).toFixed(1) + '" cy="' + PY(ty(Y[i])).toFixed(1) + '" r="' + rad(i).toFixed(1) + '" data-i="' + i + '" data-tip="' + esc(tipH) + '"/>';
    });
    // Seçili il ve bölge filtresindeki illerin etiketi
    pts.forEach(function (i) {
      if (i === ST.il || (reg && VK.iller[i].bolge === reg && pts.length)) {
        if (reg && i !== ST.il && VK.iller.filter(function (x) { return x.bolge === reg; }).length > 14) return;
        s += '<text class="vk-lab" x="' + (PX(tx(X[i])) + rad(i) + 4) + '" y="' + (PY(ty(Y[i])) + 4) + '" style="paint-order:stroke;stroke:' + cssv('--surface') + ';stroke-width:3px">' + esc(VK.iller[i].ad) + '</text>';
      }
    });
    el.innerHTML = s + '</svg>';
    el.firstChild.onclick = function (e) { var c = e.target.closest('[data-i]'); if (c) { ST.il = +c.dataset.i; renderIliski('syear'); } };

    // Korelasyon paneli
    var c = $('corr');
    if (!pr) { c.innerHTML = '<p class="vk-none">Korelasyon için yeterli veri yok.</p>'; }
    else {
      var a = Math.abs(pr.r), guc = a < 0.2 ? 'ilişki yok denecek kadar zayıf' : a < 0.4 ? 'zayıf' : a < 0.6 ? 'orta düzeyde' : a < 0.8 ? 'güçlü' : 'çok güçlü';
      var yon = pr.r > 0 ? 'pozitif' : 'negatif';
      var cumle = a < 0.2 ? yr + ' yılında illerde ' + D(gx.ad) + ' ile ' + D(gy.ad) + ' arasında belirgin bir doğrusal ilişki görülmüyor.'
        : yr + ' yılında ' + D(gx.ad) + ' daha yüksek olan illerde ' + D(gy.ad) + ' de ' + (pr.r > 0 ? 'daha yüksek' : 'daha düşük') + ' olma eğiliminde (' + guc + ' ' + yon + ' ilişki).';
      c.innerHTML = '<h2 class="vk-h3">Korelasyon</h2><p class="vk-corr__r">' + (pr.r < 0 ? '−' : '') + nf(Math.abs(pr.r), 2) + '</p>' +
        '<div class="vk-corr__bar"><i style="left:' + ((pr.r + 1) / 2 * 100) + '%"></i></div><div class="vk-corr__ax"><span>−1</span><span>0</span><span>+1</span></div>' +
        '<p>' + esc(cumle) + '</p><p class="vk-meta">Pearson r, ' + pr.n + ' il' + (logX || logY ? ', logaritmik ölçekte' : '') + '. Açıklayıcılık (R²): %' + nf(pr.r * pr.r * 100, 0) + '. İlişki nedensellik göstermez.</p>' +
        (ST.il != null && X[ST.il] != null ? '<p class="vk-meta">Seçili il: <strong>' + esc(VK.iller[ST.il].ad) + '</strong>. Başka bir ili seçmek için noktasına tıklayın.</p>' : '');
    }
    renderInsights($('ins-iliski'), VK.insights(ds, null).filter(function (x) { return x.tur === 'ayrisma' || x.tur === 'iliski'; }), null);
  }
  function D(s) { return VK.lc(s); }
  function shouldLog(v) { var p = v.filter(function (x) { return x > 0; }); if (p.length !== v.length || p.length < 5) return false; return Math.max.apply(null, p) / Math.min.apply(null, p) > 60; }
  function logTicks(a, b) { var t = []; for (var e = Math.floor(a); e <= Math.ceil(b); e++) t.push(e); return t; }

  /* ------------------------------------------------------------------
     DÜNYA
     ------------------------------------------------------------------ */
  var GROUPS = [
    ['tum', 'Tüm ülkeler', null],
    ['oecd', 'OECD', 'AUS AUT BEL CAN CHL COL CRI CZE DNK EST FIN FRA DEU GRC HUN ISL IRL ISR ITA JPN KOR LVA LTU LUX MEX NLD NZL NOR POL PRT SVK SVN ESP SWE CHE TUR GBR USA'],
    ['ab', 'Avrupa Birliği', 'AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE'],
    ['g20', 'G20', 'ARG AUS BRA CAN CHN FRA DEU IND IDN ITA JPN KOR MEX RUS SAU ZAF TUR GBR USA'],
    ['komsu', 'Komşular', 'GRC BGR GEO ARM AZE IRN IRQ SYR'],
    ['turk', 'Türk Devletleri Teşkilatı', 'AZE KAZ KGZ UZB TKM HUN']
  ];
  function renderDunya(changed) {
    var w = ST.ds.dunya;
    var has = w && w.gostergeler && w.gostergeler.length;
    $('dunya-empty').hidden = !!has; $('dunya-body').hidden = !has; $('dunya-ctrl').hidden = !has;
    if (!has) return;
    var names = {}; w.ulkeler.forEach(function (u) { names[u.iso3] = u.ad; });
    if (!ST.wInit) {
      $('wg').innerHTML = w.gostergeler.map(function (g) { return '<option value="' + esc(g.kod) + '">' + esc(g.ad) + '</option>'; }).join('');
      $('wgr').innerHTML = GROUPS.filter(function (gr) { return !gr[2] || gr[2].split(' ').filter(function (c) { return names[c] && c !== 'TUR'; }).length >= 2; })
        .map(function (gr) { return '<option value="' + gr[0] + '">' + gr[1] + '</option>'; }).join('');
      if ([].some.call($('wgr').options, function (o) { return o.value === 'oecd'; })) $('wgr').value = 'oecd';
      ST.wInit = true;
    }
    var g = w.gostergeler.filter(function (x) { return x.kod === $('wg').value; })[0], gr = GROUPS.filter(function (x) { return x[0] === $('wgr').value; })[0];
    var vals = w.degerler[g.kod] || {}, members = (gr[2] ? gr[2].split(' ') : Object.keys(names)).filter(function (c) { return names[c] && vals[c]; });
    if (members.indexOf('TUR') < 0 && vals.TUR) members.push('TUR');
    var prevC = $('wc').value;
    $('wc').innerHTML = '<option value="">Yok</option>' + members.filter(function (c) { return c !== 'TUR'; }).sort(function (a, b) { return names[a].localeCompare(names[b], 'tr'); }).map(function (c) { return '<option value="' + c + '">' + esc(names[c]) + '</option>'; }).join('');
    if (members.indexOf(prevC) >= 0) $('wc').value = prevC;
    var cmpC = $('wc').value;

    // Son yıl: Türkiye'nin verisi olan en son yıl
    var trYears = Object.keys(vals.TUR || {}).filter(function (y) { return vals.TUR[y] != null; }).map(Number).sort();
    var yr = trYears[trYears.length - 1];
    var rows = members.map(function (c) {
      var v = (vals[c] || {})[yr];
      if (v == null) { var ys = Object.keys(vals[c] || {}).map(Number).filter(function (y) { return y <= yr && vals[c][y] != null; }).sort(); if (ys.length && yr - ys[ys.length - 1] <= 2) return { c: c, v: vals[c][ys[ys.length - 1]], y: ys[ys.length - 1] }; return null; }
      return { c: c, v: v, y: yr };
    }).filter(Boolean);
    var desc = g.yon !== 'dusuk_iyi';
    rows.sort(function (a, b) { return desc ? b.v - a.v : a.v - b.v; });
    var rankTR = rows.map(function (r) { return r.c; }).indexOf('TUR') + 1;
    var med = VK.stats(rows.filter(function (r) { return r.c !== 'TUR'; }).map(function (r) { return r.v; }));
    $('wbar-title').textContent = g.ad + (g.birim ? ' (' + g.birim + ')' : '');
    $('wbar-meta').textContent = yr + ' ya da en yakın yıl. ' + (rankTR ? 'Türkiye ' + gr[1] + ' içinde ' + rows.length + ' ülke arasında ' + rankTR + '. sırada' + (g.yon === 'dusuk_iyi' ? ' (en düşük değer 1. sırada)' : ' (en yüksek değer 1. sırada)') + '.' : '');

    var W = 560, rowH = 22, m = { l: 150, r: 64, t: 8, b: 8 }, H = m.t + m.b + rows.length * rowH;
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v); })) || 1, BX = function (v) { return Math.abs(v) / mx * (W - m.l - m.r); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(g.ad) + ' ülke karşılaştırması">';
    rows.forEach(function (r, k) {
      var y = m.t + k * rowH, tr = r.c === 'TUR', cm = r.c === cmpC;
      s += '<text class="' + (tr ? 'vk-lab' : 'vk-tick') + '" x="' + (m.l - 8) + '" y="' + (y + 15) + '" text-anchor="end">' + esc(names[r.c]) + (r.y !== yr ? ' (' + r.y + ')' : '') + '</text>';
      s += '<rect class="' + (tr ? 'bar-tr' : 'bar') + '" x="' + m.l + '" y="' + (y + 3) + '" width="' + Math.max(2, BX(r.v)).toFixed(1) + '" height="' + (rowH - 7) + '" rx="4"' + (cm ? ' stroke="' + cssv('--ink') + '" stroke-width="2"' : '') + ' data-tip="' + esc('<b>' + names[r.c] + '</b><span>' + g.ad + ': ' + VK.fmt(r.v, g) + ' ' + (g.birim || '') + ' (' + r.y + ')</span>') + '"/>';
      s += '<text class="vk-tick" x="' + (m.l + BX(r.v) + 6) + '" y="' + (y + 15) + '">' + VK.fmt(r.v, g, true) + '</text>';
    });
    if (med) s += '<line x1="' + (m.l + BX(med.median)) + '" x2="' + (m.l + BX(med.median)) + '" y1="0" y2="' + H + '" stroke="' + cssv('--ink') + '" stroke-dasharray="4 4" opacity=".6"/>';
    $('wbar').innerHTML = s + '</svg>';

    // Zaman serisi: Türkiye, grup medyanı, kıyas ülkesi
    var allY = {}; members.forEach(function (c) { Object.keys(vals[c] || {}).forEach(function (y) { allY[y] = 1; }); });
    var ys = Object.keys(allY).map(Number).sort();
    var medS = ys.map(function (y) { var st = VK.stats(members.filter(function (c) { return c !== 'TUR'; }).map(function (c) { return (vals[c] || {})[y]; })); return st && st.n >= 3 ? st.median : null; });
    var series = [{ ad: 'Türkiye', renk: cssv('--wine'), vals: ys.map(function (y) { return (vals.TUR || {})[y]; }) }, { ad: gr[1] + ' medyanı', renk: cssv('--ink'), dash: true, vals: medS }];
    if (cmpC) series.push({ ad: names[cmpC], renk: '#2a78d6', vals: ys.map(function (y) { return (vals[cmpC] || {})[y]; }) });
    lineChart($('wline'), $('wline-keys'), ys, series, g);

    // Yorum
    var ins = [], trv = series[0].vals, fi = trv.findIndex(function (v, i) { return v != null && medS[i] != null; }), li = -1;
    trv.forEach(function (v, i) { if (v != null && medS[i] != null) li = i; });
    if (fi >= 0 && li > fi) {
      var d0 = trv[fi] - medS[fi], d1 = trv[li] - medS[li], pT = (trv[li] - trv[fi]) / Math.abs(trv[fi]) * 100, pM = (medS[li] - medS[fi]) / Math.abs(medS[fi]) * 100;
      var gap = Math.abs(d1) < Math.abs(d0) ? 'daraldı' : 'açıldı';
      ins.push({ tur: 'degisim', baslik: 'Türkiye ile ' + gr[1] + ' arasındaki fark ' + gap, metin: ys[fi] + '–' + ys[li] + ' döneminde ' + VK.lc(g.ad) + ' Türkiye\'de ' + pctf(pT) + ', ' + gr[1] + ' medyanında ' + pctf(pM) + ' değişti. Türkiye ' + ys[li] + ' itibarıyla medyanın ' + (d1 > 0 ? 'üzerinde' : 'altında') + '.', kodlar: [] });
    }
    $('ins-dunya').innerHTML = ins.map(function (x) { return '<article class="vk-ins"><span class="vk-ins__tag">Dünya kıyası</span><h3>' + esc(x.baslik) + '</h3><p>' + esc(x.metin) + '</p></article>'; }).join('');
    $('dunya-sub').textContent = 'Kaynak: ' + (w.kaynak || 'Dünya Bankası Açık Veri') + (w.guncelleme ? ', ' + new Date(w.guncelleme).toLocaleDateString('tr-TR') + ' tarihinde alındı' : '') + '.';
  }

  /* ------------------------------------------------------------------
     KAYNAKLAR
     ------------------------------------------------------------------ */
  /* ---------- Veri kaynakları ---------- */
  var KAYIT = [
    { id: 'tuik_sdmx', ad: 'TÜİK Veri Portalı', kurum: 'Türkiye İstatistik Kurumu', url: 'https://veriportali.tuik.gov.tr', yontem: 'oto', es: /^tuik( veri portali)?$/, kapsam: 'Nüfus, doğum, evlenme, göç, eğitim, konut, ulaşım, gelir. İl ve ilçe düzeyi.' },
    { id: 'tuik_cip', ad: 'TÜİK Coğrafi İstatistik Portalı', kurum: 'Türkiye İstatistik Kurumu', url: 'https://cip.tuik.gov.tr', yontem: 'oto', es: /\bcip\b|cografi/, kapsam: 'Tematik il ve ilçe göstergeleri: tarım, enerji, çevre, sağlık, kültür.' },
    { id: 'sgk', ad: 'SGK Veri Uygulaması', kurum: 'Sosyal Güvenlik Kurumu', url: 'https://veri.sgk.gov.tr', yontem: 'oto', es: /^sgk/, kapsam: 'Sigortalılar (4a, 4b, 4c), işyerleri, aylık ve gelir alanlar. İl düzeyi.' },
    { id: 'bddk', ad: 'BDDK FinTürk', kurum: 'Bankacılık Düzenleme ve Denetleme Kurumu', url: 'https://www.bddk.org.tr/BultenFinturk', yontem: 'oto', es: /bddk|finturk/, kapsam: 'Krediler, mevduat, şube ve personel sayıları. İl düzeyi.' },
    { id: 'yok', ad: 'YÖK Yükseköğretim İstatistikleri', kurum: 'Yükseköğretim Kurulu', url: 'https://istatistik.yok.gov.tr', yontem: 'oto', es: /^yok$/, kapsam: 'Öğrenci, yeni kayıt, mezun (il ve ilçe), öğretim elemanı (il); ilçelerdeki üniversite birimleri ve meslek yüksekokulları.' },
    { id: 'tim', ad: 'TİM İhracat Rakamları', kurum: 'Türkiye İhracatçılar Meclisi', url: 'https://tim.org.tr/tr/ihracat-rakamlari', yontem: 'oto', es: /^tim$/, kapsam: 'İl bazında yıllık ihracat (bin $). İhracatçının kayıtlı olduğu ile yazılır.' },
    { id: 'iskur', ad: 'İŞKUR İstatistik Yıllıkları', kurum: 'Türkiye İş Kurumu', url: 'https://www.iskur.gov.tr/kurumsal/istatistikler/istatistik-yilliklari/', yontem: 'oto', es: /^iskur$/, kapsam: 'İl bazında kayıtlı iş arayan, açık iş, işe yerleştirme, işsizlik ödeneği başvurusu.' },
    { id: 'ktb', ad: 'Kültür ve Turizm Bakanlığı', kurum: 'Yatırım ve İşletmeler Genel Müdürlüğü', url: 'https://yigm.ktb.gov.tr/TR-201120/konaklama-istatistikleri.html', yontem: 'oto', es: /kultur ve turizm/, kapsam: 'Konaklama tesislerine geliş, geceleme, doluluk (il ve ilçe); belgeli tesis ve yatak sayısı (il).' },
    { id: 'tobb', ad: 'TOBB Şirket İstatistikleri', kurum: 'Türkiye Odalar ve Borsalar Birliği', url: 'https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/KurulanKapananSirketistatistikleri.php', yontem: 'oto', es: /^tobb$/, kapsam: 'İl bazında yıllık kurulan, kapanan ve tasfiyeye giren şirket; gerçek kişi ticari işletme ve kooperatif.' },
    { id: 'meb', ad: 'MEB Milli Eğitim İstatistikleri', kurum: 'Milli Eğitim Bakanlığı', url: 'https://istatistik.meb.gov.tr', yontem: 'oto', es: /^meb$/, kapsam: 'İl bazında okul, derslik, öğrenci ve öğretmen sayıları.' },
    { id: 'afad', ad: 'AFAD Deprem Kataloğu', kurum: 'Afet ve Acil Durum Yönetimi Başkanlığı', url: 'https://deprem.afad.gov.tr/event-instrumental', yontem: 'oto', es: /^afad$/, kapsam: 'Büyüklüğü 4 ve üzeri depremlerin il ve ilçelere göre yıllık sayısı, yılın en büyük depremi.' },
    { id: 'derbis', ad: 'DERBİS Dernek İstatistikleri', kurum: 'İçişleri Bakanlığı Sivil Toplumla İlişkiler Genel Müdürlüğü', url: 'https://derbis.dernekler.gov.tr', yontem: 'yerel', es: /derbis/, kapsam: 'İl ve ilçe bazında faal dernek, fesih, üye sayısı, kamu yararına dernekler ve faaliyet alanları.' },
    { id: 'sanayi', ad: 'Yatırım Teşvik Belgeleri', kurum: 'Sanayi ve Teknoloji Bakanlığı', url: 'https://www.sanayi.gov.tr/istatistikler/yatirim-istatistikleri', yontem: 'yerel', es: /sanayi ve teknoloji/, kapsam: '2019–2023 düzenlenen, tamamlanan ve iptal edilen teşvik belgeleri; il ve ilçe bazında belge sayısı, yatırım tutarı, öngörülen istihdam.' },
    { id: 'tuik_db', ad: 'TÜİK Veri Portalı tabloları', kurum: 'Türkiye İstatistik Kurumu', url: 'https://veriportali.tuik.gov.tr', yontem: 'oto', es: /dagitim yonetim/, kapsam: 'Veri portalındaki il tabloları: eğitim durumu, sağlık, adalet, kültür.' },
    { id: 'tuik_medas', ad: 'TÜİK Tarım İstatistikleri (MEDAS)', kurum: 'Türkiye İstatistik Kurumu', url: 'https://biruni.tuik.gov.tr/medas/', yontem: 'oto', es: /medas|tarim istatistik/, kapsam: 'Bitkisel üretim, hayvancılık, tarımsal alet ve makine; il ve ilçe.' },
    { id: 'tuik_bulten', ad: 'TÜİK Haber Bültenleri', kurum: 'Türkiye İstatistik Kurumu', url: 'https://veriportali.tuik.gov.tr', yontem: 'oto', es: /haber bulten/, kapsam: 'Bültenlerin il tabloları: iç göç, sinema, tiyatro, kütüphane, müze, ceza infaz.' },
    { id: 'vgm', ad: 'Vakıflar Genel Müdürlüğü', kurum: 'Vakıflar Genel Müdürlüğü', url: 'https://www.vgm.gov.tr/vakif-islemleri/vakif-istatistikleri/yeni-vakiflar', yontem: 'oto', es: /vakif/, kapsam: 'Yeni vakıf istatistikleri, il düzeyi.' },
    { id: 'muhasebat', ad: 'Mahalli İdareler Mali İstatistikleri', kurum: 'Hazine ve Maliye Bakanlığı Muhasebat Genel Müdürlüğü', url: 'https://muhasebat.hmb.gov.tr/mahalli-idareler-alt-sektoru-mali-istatistikleri', yontem: 'oto', es: /muhasebat|mahalli idare/, kapsam: 'Belediye ve il özel idaresi bütçe gelir ve giderleri.' },
    { id: 'mgm', ad: 'MGM İl İklim İstatistikleri', kurum: 'Meteoroloji Genel Müdürlüğü', url: 'https://www.mgm.gov.tr/veridegerlendirme/il-ve-ilceler-istatistik.aspx', yontem: 'oto', es: /^mgm|meteoroloji/, kapsam: 'Uzun dönem sıcaklık, yağış, güneşlenme.' },
    { id: 'tobb_kapasite', ad: 'TOBB Sanayi Kapasite Raporu İstatistikleri', kurum: 'Türkiye Odalar ve Borsalar Birliği', url: 'https://www.tobb.org.tr/BilgiErisimMudurlugu/Sayfalar/sanayi-kapasite-raporu-istatistikleri.php', yontem: 'oto', es: /kapasite/, kapsam: 'Kapasite raporlu sanayi işletmeleri ve çalışanları.' },
    { id: 'ogm', ad: 'Ormancılık İstatistikleri', kurum: 'Tarım ve Orman Bakanlığı', url: 'https://istatistik.tarimorman.gov.tr/Sayfa/Detay/2363', yontem: 'oto', es: /orman/, kapsam: 'Orman alanı, serveti, yangınlar, ağaçlandırma, orman köyleri.' },
    { id: 'sege', ad: 'SEGE', kurum: 'Sanayi ve Teknoloji Bakanlığı', url: 'https://www.sanayi.gov.tr/merkez-birimi/b94224510b7b/sege', yontem: 'oto', es: /sege|gelismislik/, kapsam: 'İl ve ilçelerin sosyo-ekonomik gelişmişlik sıralaması.' },
    { id: 'epdk', ad: 'EPDK Piyasa Gelişim Raporları', kurum: 'Enerji Piyasası Düzenleme Kurumu', url: 'https://www.epdk.gov.tr/Detay/Icerik/3-0-24-3/elektrikyillik-sektor-raporu', yontem: 'oto', es: /^epdk/, kapsam: 'Elektrik, doğal gaz, akaryakıt ve LPG; il düzeyi.' },
    { id: 'dhmi', ad: 'DHMİ Havalimanı İstatistikleri', kurum: 'Devlet Hava Meydanları İşletmesi', url: 'https://www.dhmi.gov.tr/Sayfalar/Istatistikler.aspx', yontem: 'oto', es: /dhmi/, kapsam: 'Havalimanı yolcu ve yük trafiği.' },
    { id: 'turkpatent', ad: 'TÜRKPATENT İstatistikleri', kurum: 'Türk Patent ve Marka Kurumu', url: 'https://www.turkpatent.gov.tr/istatistikler', yontem: 'oto', es: /turkpatent/, kapsam: 'İllere göre patent, faydalı model, marka ve tasarım başvuru ve tescilleri.' },
    { id: 'ticaret', ad: 'Ticaret Bakanlığı Faaliyet İllerine Göre İhracat', kurum: 'Ticaret Bakanlığı', url: 'https://ticaret.gov.tr/istatistikler/bakanlik-istatistikleri/dis-ticaret-istatistikleri/faaliyet-illerine-gore-istatistikler', yontem: 'oto', es: /ticaret bakanligi/, kapsam: 'Üretimin yapıldığı (faaliyet) iline göre yıllık ihracat.' },
    { id: 'saglik', ad: 'Sağlık İstatistikleri Yıllığı', kurum: 'Sağlık Bakanlığı', url: 'https://sbsgm.saglik.gov.tr/TR-93566/saglik-istatistikleri-yilligi.html', yontem: 'oto', es: /saglik istatistikleri yilligi|^saglik bakanligi$/, kapsam: 'Yıllık PDF\'teki il tabloları: nitelikli ve yoğun bakım yatağı, aile hekimliği birimi, müracaat, yatış ve ameliyat, uzman/pratisyen hekim, hemşire, ebe, eczacı, diş hekimi, 112 istasyon ve ambulans (2017–).' },
    { id: 'trafik_kaza', ad: 'Trafik İstatistik Bültenleri', kurum: 'Emniyet Genel Müdürlüğü ve Jandarma Genel Komutanlığı', url: 'https://www.trafik.gov.tr/istatistikler37', yontem: 'oto', es: /emniyet|jandarma/, kapsam: 'Polis ve jandarma bölgelerinde kayda geçen ölümlü-yaralanmalı ve maddi hasarlı trafik kazaları, il düzeyi.' },
    { id: 'dask', ad: 'DASK Zorunlu Deprem Sigortası', kurum: 'Doğal Afet Sigortaları Kurumu', url: 'https://www.dask.gov.tr/tr/faaliyet-raporlari', yontem: 'oto', es: /^dask$/, kapsam: 'İllere göre sigortalı konut sayısı, sigortalılık oranı ve ortalama prim.' },
    { id: 'deprem2023', ad: '6 Şubat 2023 depremleri hasar tespiti', kurum: 'Strateji ve Bütçe Başkanlığı (ÇŞİDB, AFAD)', url: 'https://www.sbb.gov.tr/kahramanmaras-ve-hatay-depremleri-yeniden-imar-ve-gelisme-raporu-06022024/', yontem: 'oto', es: /strateji ve bütçe/, kapsam: 'Depremden etkilenen 11 ilde yıkık, acil yıkılacak, ağır ve orta hasarlı bina; hasarlı konut, işyeri ve ahır sayıları.' },
    { id: 'ysk', ad: 'YSK Açık Veri Portalı', kurum: 'Yüksek Seçim Kurulu', url: 'https://acikveri.ysk.gov.tr', yontem: 'oto', es: /se[cç]im kurulu/i, kapsam: 'Milletvekili, cumhurbaşkanı, yerel seçim (belediye meclisi) ve halkoylamalarında illere göre kayıtlı seçmen, katılım, geçersiz oy ve parti/aday oy oranları (2009–2024, yurt içi).' },
    { id: 'oranlar', ad: 'Nüfusa oranlanmış göstergeler', kurum: 'Veri Köprüsü hesaplaması (TÜİK nüfusu ile)', url: 'https://veriportali.tuik.gov.tr', yontem: 'oto', es: /^turetilmis/, kapsam: 'Kaynak göstergenin il nüfusuna bölünmesiyle elde edilen oranlar.' },
    { id: 'dunya', ad: 'Dünya Bankası Açık Veri', kurum: 'World Bank', url: 'https://data.worldbank.org', yontem: 'panel', lisans: 'CC BY 4.0', kapsam: 'Türkiye ile diğer ülkelerin karşılaştırması.' },
    { id: 'wiki', ad: 'Wikidata ve Wikipedia', kurum: 'Wikimedia Vakfı', url: 'https://www.wikidata.org', yontem: 'canli', lisans: 'CC0 / CC BY-SA', kapsam: 'İl ve ilçe tanıtım metinleri, kuruluş yılı, fotoğraflar.' },
    { id: 'sinir', ad: 'İdari sınırlar', kurum: 'OCHA HDX (COD-AB), alpers/Turkey-Maps-GeoJSON', url: 'https://data.humdata.org/dataset/cod-ab-tur', yontem: 'sabit', lisans: 'CC BY-IGO / Apache 2.0', kapsam: 'İl ve ilçe harita sınırları, yaklaşık yüzölçümleri.' }
  ];
  var YONTEM = { oto: ['Otomatik', 'Her ay sistem toplar'], yerel: ['Bilgisayar toplayıcısı', 'Yönetici bilgisayarından çekilir'], panel: ['Yönetim paneli', 'Panelden çekilip yayınlanır'], canli: ['Canlı', 'Sayfa açılırken okunur'], sabit: ['Sabit dosya', 'Sitede saklanır'] };
  function kNorm(x) { return String(x || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim(); }
  function kaynakId(ad, kod) {
    var oto = (ST.ds && ST.ds.otomatik) || {};
    if (kod != null) for (var id in oto) { var k = oto[id].kodlar || {}; if ((k.il || []).indexOf(kod) >= 0 || (k.ilce || []).indexOf(kod) >= 0) return id; }
    var a = kNorm(ad);
    for (var i = 0; i < KAYIT.length; i++) if (KAYIT[i].es && KAYIT[i].es.test(a)) return KAYIT[i].id;
    return 'elle';
  }
  /* Her göstergenin kaynağı ve bağlantısı: göstergede kayıtlı adres, yoksa kaynak kaydındaki adres */
  function kaynakBilgi(g) {
    if (!g) return null;
    if (g.formul) return { ad: 'Veri Köprüsü hesaplaması: ' + g.formul, url: '' };
    var id = kaynakId(g.kaynak, g.kod), k = KAYIT.filter(function (x) { return x.id === id; })[0];
    var url = /^https?:\/\//.test(g.kaynak_url || '') ? g.kaynak_url : (k && k.url) || '';
    return { ad: g.kaynak || (k && k.ad) || 'Belirtilmemiş', url: url };
  }
  function sabitKaynak(id, ad) { var k = KAYIT.filter(function (x) { return x.id === id; })[0]; return 'Kaynak: ' + (k ? '<a class="vk-kaynak-a" href="' + esc(k.url) + '" target="_blank" rel="noopener">' + esc(ad || k.ad) + '</a>' : esc(ad || id)); }
  function kaynakLink(g, onEk) {
    var b = kaynakBilgi(g); if (!b) return '';
    return (onEk === false ? '' : 'Kaynak: ') + (b.url ? '<a class="vk-kaynak-a" href="' + esc(b.url) + '" target="_blank" rel="noopener" data-track="Kaynak bağlantısı">' + esc(b.ad) + '</a>' : esc(b.ad));
  }
  function tarihTR(s) { if (!s) return '—'; var d = new Date(s); return isNaN(d) ? String(s) : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function fmtN(n) { return Number(n || 0).toLocaleString('tr-TR'); }
  function renderKaynaklar() {
    var ds = ST.ds, du = (ST.durum && ST.durum.kaynaklar) || {}, oto = ds.otomatik || {};
    var say = {}, ilceSay = {}, yil = {}, elleAd = {};
    ds.gostergeler.forEach(function (g) {
      var id = kaynakId(g.kaynak, g.kod); say[id] = (say[id] || 0) + 1;
      if (id === 'elle' && !g.formul) elleAd[g.kaynak || 'Belirtilmemiş'] = (elleAd[g.kaynak || 'Belirtilmemiş'] || 0) + 1;
      var ys = VK.years(ds, g.kod); if (ys.length) { var y = yil[id] || (yil[id] = [9999, 0]); y[0] = Math.min(y[0], +ys[0]); y[1] = Math.max(y[1], +ys[ys.length - 1]); }
    });
    (ds.ilce_gostergeler || []).forEach(function (g) { var id = kaynakId(g.kaynak, g.kod); ilceSay[id] = (ilceSay[id] || 0) + 1; });
    var wb = ds.dunya && ds.dunya.gostergeler ? ds.dunya.gostergeler.length : 0;
    var kart = function (k) {
      var d = du[k.id], o = oto[k.id], ym = YONTEM[k.yontem], n = k.id === 'dunya' ? wb : (say[k.id] || 0), ni = ilceSay[k.id] || 0;
      var durum = '';
      if (false && d) {
        var cls = d.durum === 'tamam' ? 'ok' : d.durum === 'kismi' ? 'warn' : 'err';
        var txt = d.durum === 'tamam' ? 'Son toplama başarılı' : d.durum === 'kismi' ? 'Son toplama kısmi' : 'Son denemede hata';
        durum = '<span class="vk-kdur ' + cls + '"></span>' + txt + ', ' + tarihTR(d.son_deneme || d.alindi);
        if (o && d.alindi && new Date(d.alindi) > new Date(o.alindi || 0)) durum += '. <strong>Yeni veri yayın bekliyor.</strong>';
      }
      var satir = [];
      if (k.yontem !== 'canli' && k.yontem !== 'sabit') satir.push('<div><dt>' + (k.id === 'dunya' ? 'Gösterge (ülke)' : 'İl göstergesi') + '</dt><dd>' + fmtN(n) + '</dd></div>');
      if (ni) satir.push('<div><dt>İlçe göstergesi</dt><dd>' + fmtN(ni) + '</dd></div>');
      if (yil[k.id]) satir.push('<div><dt>Yıllar</dt><dd>' + yil[k.id][0] + (yil[k.id][1] !== yil[k.id][0] ? '–' + yil[k.id][1] : '') + '</dd></div>');
      if (o && o.alindi) satir.push('<div><dt>Yayındaki veri</dt><dd>' + tarihTR(o.alindi) + '</dd></div>');
      else if (k.id === 'dunya' && ds.dunya && ds.dunya.guncelleme) satir.push('<div><dt>Yayındaki veri</dt><dd>' + tarihTR(ds.dunya.guncelleme) + '</dd></div>');
      return '<article class="vk-kkart">' +
        '<header><h3>' + esc(k.ad) + '</h3></header>' +
        '<p class="vk-kkurum">' + esc(k.kurum) + (k.lisans ? ' · ' + esc(k.lisans) : '') + '</p><p class="vk-kkapsam">' + esc(k.kapsam) + '</p>' +
        (satir.length ? '<dl class="vk-kdl">' + satir.join('') + '</dl>' : '') +
        (durum ? '<p class="vk-kdurum">' + durum + '</p>' : '') +
        '<footer>' + (n && k.id !== 'dunya' ? '<button type="button" class="link" data-kz="' + k.id + '">Göstergeleri listele</button>' : k.id === 'dunya' && n ? '<a class="link" href="#/dunya">Dünya sayfası</a>' : '<span></span>') +
        '<a class="link" href="' + k.url + '" target="_blank" rel="noopener">Kaynağa git ↗</a></footer></article>';
    };
    var elle = Object.keys(elleAd).sort(function (a, b) { return elleAd[b] - elleAd[a]; });
    var html = KAYIT.map(kart).join('');
    if (say.elle) html += '<article class="vk-kkart"><header><h3>Diğer kaynaklar ve hesaplanan göstergeler</h3></header>' +
      '<p class="vk-kkurum">Diğer kamu kurumlarının yayınları ve Veri Köprüsü\'nde hesaplanan oranlar</p>' +
      '<p class="vk-kkapsam">' + esc(elle.slice(0, 6).map(function (a) { return a + ' (' + elleAd[a] + ')'; }).join(', ') || 'Türetilmiş oranlar') + (elle.length > 6 ? ' ve ' + (elle.length - 6) + ' kaynak daha' : '') + '.</p>' +
      '<dl class="vk-kdl"><div><dt>İl göstergesi</dt><dd>' + fmtN(say.elle) + '</dd></div>' + (yil.elle ? '<div><dt>Yıllar</dt><dd>' + yil.elle[0] + '–' + yil.elle[1] + '</dd></div>' : '') + '</dl>' +
      '<footer><button type="button" class="link" data-kz="elle">Göstergeleri listele</button><span></span></footer></article>';
    $('kz-kartlar').innerHTML = html;
    var otoN = KAYIT.filter(function (k) { return k.yontem === 'oto'; }).reduce(function (s, k) { return s + (say[k.id] || 0) + (ilceSay[k.id] || 0); }, 0);
    var topN = ds.gostergeler.length + (ds.ilce_gostergeler || []).length;
    $('kz-ozet').innerHTML = '<div><b>' + fmtN(KAYIT.length + (say.elle ? 1 : 0)) + '</b><span>kaynak</span></div><div><b>' + fmtN(topN) + '</b><span>gösterge (il + ilçe)</span></div>' +
      '<div><b>' + fmtN(ds.gostergeler.length) + '</b><span>il göstergesi</span></div><div><b>' + (ds.guncelleme ? tarihTR(ds.guncelleme) : '—') + '</b><span>son güncelleme</span></div>';
    var sel = $('meta-kaynak'), mevcut = sel.value;
    sel.innerHTML = '<option value="">Tüm kaynaklar</option>' + KAYIT.filter(function (k) { return say[k.id] && k.id !== 'dunya'; }).map(function (k) { return '<option value="' + k.id + '">' + esc(k.ad) + ' (' + say[k.id] + ')</option>'; }).join('') + (say.elle ? '<option value="elle">Diğer kaynaklar (' + say.elle + ')</option>' : '');
    sel.value = mevcut;
    $('kz-kartlar').onclick = function (e) {
      var b = e.target.closest('[data-kz]'); if (!b) return;
      sel.value = b.dataset.kz; renderMeta();
      $('gostergeler').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    sel.onchange = renderMeta;
  }
  function renderKaynak() {
    renderKaynaklar();
    renderMeta();
    $('il-links').innerHTML = VK.iller.map(function (il) { return '<a href="#/il/' + il.slug + '">' + esc(il.ad) + '</a>'; }).join('');
  }
  function renderMeta() {
    var ds = ST.ds, f = $('meta-kaynak').value;
    var liste = f ? ds.gostergeler.filter(function (g) { return kaynakId(g.kaynak, g.kod) === f; }) : ds.gostergeler;
    $('meta-say').textContent = ds.gostergeler.length ? liste.length + ' gösterge' : '';
    var yon = { yuksek_iyi: 'Yüksek değer olumlu', dusuk_iyi: 'Düşük değer olumlu', notr: '—' };
    $('meta-table').innerHTML = ds.gostergeler.length ? '<thead><tr><th>Tema</th><th>Gösterge</th><th>Birim</th><th>Yıllar</th><th>Yorum</th><th>Kaynak / formül</th></tr></thead><tbody>' +
      liste.map(function (g) {
        var ys = VK.years(ds, g.kod);
        return '<tr><td>' + esc(g.kategori) + '</td><td><a href="#/tema/' + slug(g.kategori) + '?g=' + g.kod + '">' + esc(g.ad) + '</a>' + (g.aciklama ? '<div class="vk-meta">' + esc(g.aciklama) + '</div>' : '') + '</td><td>' + esc(g.birim || '') + '</td><td>' + (ys.length ? ys[0] + (ys.length > 1 ? '–' + ys[ys.length - 1] : '') : '—') + '</td><td>' + (yon[g.yon] || '—') + '</td><td>' + kaynakLink(g, false) + '</td></tr>';
      }).join('') + '</tbody>' : '<tbody><tr><td>Henüz gösterge yüklenmedi.</td></tr></tbody>';
    $('csv-all').hidden = !ds.gostergeler.length;
  }
  // Çok göstergeli analiz modülü (vk-analiz.js) için iç yardımcılar

  /* ------------------------------------------------------------------
     Rapor kapakları (ön ve arka): bütün PDF raporlarında ortak.
     Gece mavisi zemin, raporun konusuna göre boyanmış Türkiye haritası, raporun renginde ince şerit.
     o: { tur: 'Kent Raporu', baslik, alt, renk, donem, yil, harita: { sec: [il sırası], a: [81 değer] }, adres }
     ------------------------------------------------------------------ */
  function kapakHarita(h, renk) {
    var m = ST.map; if (!m) return '';
    h = h || {};
    var sec = {}; (h.sec || []).forEach(function (i) { sec[i] = 1; });
    var a = h.a, br = [];
    if (a) { var v = a.filter(function (x) { return x != null && x > 0; }).sort(function (p, q) { return p - q; }); for (var k = 1; k < 5; k++) { var j = (v.length - 1) * k / 5, lo = Math.floor(j); if (v.length) br.push(v[lo] + (v[Math.ceil(j)] - v[lo]) * (j - lo)); } }
    var ton = function (x) { if (x == null || !(x > 0)) return null; var c = 0; while (c < br.length && x > br[c]) c++; return mixHex('#2a3463', renk, 0.25 + c * 0.17); };
    var yol = m.iller.map(function (x, i) {
      var f = h.sec && h.sec.length ? (sec[i] ? renk : '#262f5a') : a ? (ton(a[i]) || '#222a52') : '#28315c';
      return '<path d="' + x.d + '" fill="' + f + '"' + (sec[i] ? ' class="sec"' : '') + '/>';
    }).join('');
    return '<svg class="vk-kapak__svg" viewBox="' + m.viewBox + '" aria-hidden="true">' + yol + '</svg>';
  }
  function tarihUzun(d) { return (d || new Date()).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function kapak(o) {
    var renk = o.renk || '#9E1F3B';
    return '<section class="vk-kapak" style="--kc:' + renk + '">' +
      '<div class="vk-kapak__serit" aria-hidden="true"></div>' +
      '<header class="vk-kapak__bas"><img src="assets/img/amblem-beyaz.webp" alt="" width="54" height="54"><div><b>Veri Köprüsü</b><span>Türkiye\'nin 81 ili için açık veri</span></div><span class="vk-kapak__tur">' + esc(o.tur) + '</span></header>' +
      '<div class="vk-kapak__harita">' + kapakHarita(o.harita, renk) + '</div>' +
      '<div class="vk-kapak__metin"><p class="vk-kapak__etiket">' + esc(o.etiket || o.tur) + '</p><h1>' + esc(o.baslik) + '</h1>' + (o.alt ? '<p class="vk-kapak__alt">' + esc(o.alt) + '</p>' : '') + '</div>' +
      '<dl class="vk-kapak__bilgi">' + [['Dönem', o.donem], ['Esas yıl', o.yil], ['Hazırlanma tarihi', tarihUzun()], ['Hazırlayan', 'Mustafa Sabri Doğruyol']].filter(function (x) { return x[1]; }).map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(String(x[1])) + '</dd></div>'; }).join('') + '</dl>' +
      '<footer class="vk-kapak__alt2">msabridogruyol.com/veri-koprusu</footer></section>';
  }
  function arkaKapak(o) {
    var renk = o.renk || '#9E1F3B', yil = new Date().getFullYear();
    return '<section class="vk-kapak vk-kapak--arka" style="--kc:' + renk + '">' +
      '<div class="vk-kapak__serit" aria-hidden="true"></div>' +
      '<div class="vk-kapak__arka-ic">' +
      '<img src="assets/img/amblem-beyaz.webp" alt="" width="96" height="96">' +
      '<h2>Veri Köprüsü</h2><p class="vk-kapak__slogan">Türkiye\'nin 81 ili, 973 ilçesi ve 7 bölgesi için açık kamu verilerini tek panelde buluşturan bağımsız veri platformu.</p>' +
      '<div class="vk-kapak__hakkinda"><h3>Bu rapor hakkında</h3><p>' + esc(o.hakkinda || '') + '</p>' +
      '<p>Veriler TÜİK, SGK, BDDK, YÖK, MEB, Sağlık Bakanlığı ve diğer kamu kurumlarının yayımladığı istatistiklerden derlenmiştir; her tablonun altında kaynağı yer alır. Yorumlar verinin söylediğiyle sınırlıdır ve otomatik üretilmiştir.</p></div>' +
      '<dl class="vk-kapak__bilgi vk-kapak__bilgi--arka"><div><dt>Rapor</dt><dd>' + esc(o.baslik + ' · ' + o.tur) + '</dd></div><div><dt>Hazırlanma tarihi</dt><dd>' + tarihUzun() + '</dd></div><div><dt>Çevrim içi sürüm</dt><dd>msabridogruyol.com/veri-koprusu/' + esc(o.adres || '') + '</dd></div></dl>' +
      '</div><footer class="vk-kapak__alt2">© ' + yil + ' Mustafa Sabri Doğruyol · Tüm hakları saklıdır · msabridogruyol.com</footer></section>';
  }
  /* İçindekiler: belgedeki bölüm (h2) ve iç başlıklardan (h3) kurulur; sayfa numaraları yazdırmadan hemen önce hesaplanır. */
  function icindekilerKur(kok) {
    var ol = kok.querySelector('.kent-ic'); if (!ol) return;
    var n = 0, satir = function (el, cls) {
      if (!el.id || /^kb-b\d/.test(el.id)) el.id = 'kb-b' + (++n);
      return '<li class="' + cls + '"><a href="#' + el.id + '"><span class="kent-ic__ad">' + esc(el.textContent.trim()) + '</span><span class="kent-ic__no" data-no="' + el.id + '"></span></a></li>';
    };
    ol.innerHTML = Array.prototype.map.call(kok.querySelectorAll('.kent-belge section.kent-bolum:not(.vk-ekran)'), function (sec) {
      var h2 = sec.querySelector(':scope > h2'); if (!h2) return '';
      var alt = sec.querySelectorAll(':scope > h3, :scope > section > h3');
      return satir(h2, 'kent-ic__b') + Array.prototype.map.call(alt, function (h) { return satir(h, 'kent-ic__a'); }).join('');
    }).join('');
  }
  // Basılı sayfaları Chrome'un yerleşimine göre benzetir: baskı kuralları geçici olarak ekrana uygulanır, öğeler ölçülür, sayfalara bölünür.
  // Hepsi tek eşzamanlı adımda yapıldığı için ekranda görünmez.
  // Sayfa numarası benzetimi ve sayfa kenarındaki bant/numara (@page kenar kutuları) Chromium tabanlı tarayıcılarda (Chrome, Edge,
  // Opera, Brave) çalışır. Firefox ve Safari'de yanlış numara basmamak için içindekiler numarasız kalır ve kullanıcı bilgilendirilir.
  function chromiumMu() { var b = navigator.userAgentData && navigator.userAgentData.brands; return b ? b.some(function (x) { return /Chromium/.test(x.brand); }) : !!window.chrome; }
  function baskiNotu() {
    if (chromiumMu() || document.getElementById('vk-baski-notu')) return;
    var el = document.createElement('p'); el.id = 'vk-baski-notu'; el.className = 'vk-bulunamadi vk-baski-notu'; el.setAttribute('role', 'status');
    el.textContent = 'Bu tarayıcıda PDF, sayfa numaraları ve sayfa başı bandı olmadan oluşturulur; içindekiler sayfa numarasız gelir. Tam düzen için raporu Chrome ya da Edge ile kaydedin.';
    var mn = document.querySelector('main'); mn.insertBefore(el, mn.firstChild);
  }
  function sayfaNumarala(kok) {
    var belge = kok.querySelector('.kent-belge'); if (!belge) return;
    if (!chromiumMu()) { belge.classList.add('vk-numarasiz'); kok.querySelectorAll('.kent-ic__no').forEach(function (s) { s.textContent = ''; }); baskiNotu(); return; }
    var css = [];
    Array.prototype.forEach.call(document.styleSheets, function (ss) {
      var r; try { r = ss.cssRules; } catch (e) { return; }
      Array.prototype.forEach.call(r || [], function (k) {
        if (k.media && /print/.test(k.media.mediaText)) Array.prototype.forEach.call(k.cssRules, function (x) { if (x.type === 1 || x.type === 4) css.push(x.cssText); });
      });
    });
    var MM = 96 / 25.4;
    var st = document.createElement('style');
    st.textContent = css.join('\n') + '\nbody.vk-kent-baski .kent-belge{width:' + (184 * MM) + 'px!important;box-sizing:border-box}';
    document.head.appendChild(st);
    try {
      // H: sayfa içerik yüksekliği (297 − 20 − 17 mm), 5 mm güvenlik payıyla. Benzetimin koyduğu her sayfa sonu belgeye zorunlu kesme olarak
      // yazılır; böylece Chrome sayfayı kendisi bölmek zorunda kalmaz ve hesaplanan sayfa numaraları basılı sayfalarla birebir örtüşür.
      var H = 255 * MM, at = [];
      belge.querySelectorAll('.vk-sb').forEach(function (e) { e.classList.remove('vk-sb'); });
      // zorunlu kesmede üst kenar boşluğu korunur: öğenin (ilk çocuğu olduğu atalarıyla birlikte) kenar boşluğu dahil üst sınırı
      var ustBas = function (el) {
        var t = el.getBoundingClientRect().top - (parseFloat(getComputedStyle(el).marginTop) || 0);
        while (el.parentElement && el.parentElement !== belge && el.parentElement.firstElementChild === el) {
          el = el.parentElement; var cs = getComputedStyle(el);
          t = Math.min(t, el.getBoundingClientRect().top - (parseFloat(cs.marginTop) || 0));
        }
        return t;
      };
      var gez = function (el) {
        var cs = getComputedStyle(el); if (cs.display === 'none') return;
        var r = el.getBoundingClientRect(); if (!r.height && !el.id) return;
        if (el.classList.contains('vk-kapak')) { at.push({ k: 1 }); return; }
        if (cs.breakBefore === 'page') at.push({ kir: 1, t: ustBas(el) });
        var cocuk = Array.prototype.filter.call(el.children, function (c) { var d = getComputedStyle(c).display; return d !== 'none' && d !== 'inline' && d !== 'inline-block' && d !== 'contents'; });
        var metin = Array.prototype.some.call(el.childNodes, function (c) { return c.nodeType === 3 && c.textContent.trim(); });
        var lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        if (el.tagName === 'TABLE' && cs.breakInside !== 'avoid') {
          var th = el.tHead ? el.tHead.getBoundingClientRect().height : 0;
          Array.prototype.forEach.call(el.tBodies, function (tb) { Array.prototype.forEach.call(tb.rows, function (tr) { var q = tr.getBoundingClientRect(); at.push({ t: q.top, b: q.bottom, th: th, el: tr, tb: el }); }); });
        } else if (cs.breakInside === 'avoid' || !cocuk.length || metin || !/^(block|list-item|flow-root)$/.test(cs.display) || /^(FIGURE|SVG|IMG)$/i.test(el.tagName)) {
          at.push({ t: r.top, b: r.bottom, el: el, lh: lh, yap: /^H[1-6]$/.test(el.tagName) || el.classList.contains('kent-bolum__serit') });
        } else cocuk.forEach(gez);
        if (cs.breakAfter === 'page') at.push({ kir: 1 });
      };
      Array.prototype.forEach.call(belge.children, gez);
      var p = 0, y0 = null, dolu = false, no = {}, kirT = null;
      at.forEach(function (x, i) {
        if (x.k) { if (dolu) p++; p++; y0 = null; dolu = false; return; }
        if (x.kir) { if (dolu) { p++; y0 = null; dolu = false; } if (x.t != null && y0 === null) kirT = x.t; return; }
        if (y0 === null) { y0 = kirT != null ? Math.min(kirT, x.t) : x.t; kirT = null; }
        var alt = x.b;
        if (x.yap) { var s = at[i + 1]; if (s && s.t != null) alt = s.b - s.t > H / 2 ? s.t + 3 * s.lh : s.b; }
        if (dolu && alt - y0 > H) {
          // kesmenin önünde aynı sayfada kalan başlık(lar) varsa onlar da yeni sayfaya geçsin (başlık sayfa sonunda yalnız kalmasın)
          var bas = x, j = i - 1;
          // tablonun ilk 3 satırından azı bu sayfada kalacaksa tablo bütünüyle yeni sayfaya geçer (sayfa sonunda tek satır kalmasın)
          if (x.tb) { var k0 = i; while (k0 > 0 && at[k0 - 1].tb === x.tb) k0--; if (i - k0 < 3 && k0 < i) { bas = { el: x.tb, t: x.tb.getBoundingClientRect().top }; j = k0 - 1; for (var q2 = k0; q2 < i; q2++) at[q2].p = p + 1; } }
          while (j >= 0 && at[j].yap && at[j].p === p && at[j].el !== belge) { bas = at[j]; j--; }
          p++; y0 = (bas.th && bas === x ? bas.t - bas.th : ustBas(bas.el)); bas.el.classList.add('vk-sb');
          for (var m = j + 1; m < i; m++) { at[m].p = p; if (at[m].el.id && no[at[m].el.id]) no[at[m].el.id] = p + 1; }
        }
        while (x.b - y0 > H * 1.04) { y0 += H; p++; }   // bir sayfadan uzun öğe: Chrome kendisi böler
        dolu = true; x.p = p;
        if (x.yap && x.el.id) no[x.el.id] = p + 1;
        if (!x.yap) x.el.querySelectorAll('h2[id],h3[id]').forEach(function (h) { if (!no[h.id]) no[h.id] = p + 1; });
      });
      kok.querySelectorAll('.kent-ic__no').forEach(function (s) { s.textContent = no[s.getAttribute('data-no')] || ''; });
    } finally { st.remove(); }
  }

  // Ctrl+P ile yazdırmada da sayfa numaraları hesaplansın: görünen rapor belgesi (kent ya da ürün) bulunur
  window.addEventListener('beforeprint', function () {
    if (!document.body.classList.contains('vk-kent-baski')) return;
    Array.prototype.forEach.call(document.querySelectorAll('.vk-view .kent-belge'), function (b) { if (b.querySelector('.kent-ic') && b.closest('.vk-view').offsetParent !== null) sayfaNumarala(b.parentNode); });
  });
  // Yapışkan üst çubuğun yüksekliği (mobilde Analizler sekmeleri bunun altında durur)
  (function () { var b = document.querySelector('.bar'); if (!b) return; var f = function () { document.documentElement.style.setProperty('--vk-bar-h', b.offsetHeight + 'px'); }; f(); addEventListener('resize', f, { passive: true }); })();
  window.VKI = { khCiz: khCiz, karsPdf: karsPdf, benzerIller: benzerIller, temelTablo: temelTablo, temelSkor: temelSkor, kPal: kPal, KMAX: KMAX, icindekilerKur: icindekilerKur, sayfaNumarala: sayfaNumarala, kapak: kapak, arkaKapak: arkaKapak, tarihUzun: tarihUzun, kaynakBilgi: kaynakBilgi, kaynakLink: kaynakLink, kirilmaNotu: kirilmaNotu, IMZA: IMZA, analizHash: analizHash, analizSekme: function (t) { if (ST.atSec && ATABS.indexOf(t) >= 0) ST.atSec(t); }, yenidenCiz: function () { ST.atKey = {}; renderAnaliz(true); }, logTicks: logTicks, niceTicksF: niceTicks, ST: ST, esc: esc, nf: nf, pctf: pctf, cssv: cssv, ramp: ramp, isDark: isDark, mixHex: mixHex, unit: unit, lineChart: lineChart,
    niceTicks: niceTicks, download: download, csvCell: csvCell, ilNufusKod: ilNufusKod, bPal: bPal, setHash: setHash, shouldLog: shouldLog, olay: olay,
    hiyerarsi: hiyerarsi, ilSayilar: ilSayilar, loadDetay: loadDetay, loadTarimKat: loadTarimKat, loadTarim: loadTarim, ilceAdi: ilceAdi,
    ilceGeo: ilceGeo, loadPiramit: loadPiramit, piramitSvg: piramitSvg, piramitOzet: piramitOzet };
})();
