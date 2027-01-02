/* ==========================================================================
   SİTE İÇERİĞİ — Tüm metinler ve linkler burada.
   Bir linki ya da bilgiyi güncellemek için yalnızca bu dosyayı düzenleyin.
   Her metin { tr: "...", en: "..." } biçimindedir.
   ========================================================================== */

window.SITE = {
  /* İçerik sürümü: data.js, yönetici panelinden yayınlanan eski içerikten yeniyse sitede bu dosya kullanılır.
     İçeriği bu dosyadan güncellediğinizde bu sayıyı bir artırın. */
  surum: 7,

  email: "info@msabridogruyol.com",

  links: {
    linkedin: "https://www.linkedin.com/in/mustafa-sabri-dogruyol",
    github: "https://github.com/msabridogruyol",
    scholar: "https://scholar.google.com/citations?user=fi-3L8cAAAAJ",
    orcid: "https://orcid.org/0000-0002-9382-1689",
    arkhedemia: "https://arkhedemia-dergisi.vercel.app/",
    arkhedemiaAuthor: "https://arkhedemia-dergisi.vercel.app/yazarlar/mustafa-sabri-dogruyol",
    arkhebookPlay: "https://play.google.com/store/apps/details?id=com.arkhebook.app",
    arkhebookInfo: "https://arkhedemia-dergisi.vercel.app/uygulama",
    arkhebookApp: "https://apps.apple.com/tr/app/arkhebook-okuma-g%C3%BCnl%C3%BC%C4%9F%C3%BC/id6848018672?l=tr",
    boldav: "https://www.boldav.org.tr/",
    kart: "kart/",
    cv: "cv.pdf"
  },

  hero: {
    status: { tr: "Kiğılı'da organizasyonel gelişim", en: "Organisational development at Kiğılı" },
    role: { tr: "İK ve veri analitiği, ekonometri, karar destek sistemleri", en: "HR and data analytics, econometrics, decision support" },
    lead: {
      tr: "Kurumların dağınık verisini, yönetimin her hafta kullandığı karar sistemlerine dönüştürüyorum.",
      en: "I turn scattered organisational data into decision systems that management uses every week."
    },
    detail: {
      tr: "Ölçme ve değerlendirme sistemlerinden yönetim panellerine, ekonometrik tahminden açık veri platformlarına kadar sahada kurduğum sistemleri akademik yöntemle destekliyorum.",
      en: "From assessment and evaluation systems to management dashboards, from econometric forecasting to open-data platforms, I back the systems I build in the field with academic method."
    }
  },

  about: {
    paragraphs: [
      {
        tr: "Ekonometri lisansımı Gazi Üniversitesi'nde, yüksek lisansımı Sakarya Üniversitesi'nde tamamladım. Yüksek lisans tezimde Osmanlı tahvil piyasalarında reformların yatırımcı risk algısına etkisini ARCH/GARCH modelleriyle inceledim.",
        en: "I studied Econometrics at Gazi University (BSc) and Sakarya University (MSc). My master's thesis used ARCH/GARCH models to study how reforms shaped investor risk perception in Ottoman bond markets."
      },
      {
        tr: "Kiğılı İnsan Kaynakları'nda performans ve yetenek yönetimi, ölçme ve değerlendirme, işgücü planlama ve İK raporlama sistemleri üzerinde çalışıyorum. Öncesinde SAUTEK'te Sakarya Üniversitesi'nin akademik performans ve sıralama süreçlerinde analiz desteği verdim; iki TÜBİTAK projesinde bursiyer olarak yer aldım.",
        en: "At Kiğılı HR I work on performance and talent management, assessment and evaluation, workforce planning and HR reporting systems. Before that, at SAUTEK, I supported Sakarya University's academic performance and ranking work with analysis, and I was a scholar on two TÜBİTAK projects."
      },
      {
        tr: "İşimin dışında kamu yararına açık veri ve eğitim projeleri geliştiriyorum; kurucu ortağı olduğum Arkhedemia Dergisi'nde genç araştırmacıların yayın sürecine destek oluyorum.",
        en: "Outside work I build open-data and public education projects, and at Arkhedemia, the journal I co-founded, I support young researchers through the publishing process."
      }
    ],
    toolGroups: [
      { label: { tr: "Modelleme", en: "Modelling" }, items: ["Python", "R", "Stata", "E-Views", "SPSS", "Gretl", "MATLAB"] },
      { label: { tr: "İş zekası", en: "Business intelligence" }, items: ["Power BI (DAX)", "Excel / VBA", "SQL", "Tableau", "Qlik"] },
      { label: { tr: "Yapay zekâ destekli geliştirme", en: "AI-assisted development" }, items: ["Python / PyQt5", "Next.js", "PHP", "Supabase", "GitHub Actions", "Streamlit"] },
      { label: { tr: "Akademik veri", en: "Research data" }, items: ["Web of Science / InCites", "Scopus / SciVal", "MAXQDA"] }
    ],
    areas: [
      { label: { tr: "Ekonometri", en: "Econometrics" }, n: { tr: "Tez ve yayınlar", en: "Thesis & papers" }, desc: { tr: "Panel veri, zaman serisi, eşbütünleşme ve nedensellik analizleri.", en: "Panel data, time series, cointegration and causality." } },
      { label: { tr: "İK analitiği", en: "HR analytics" }, n: { tr: "Kiğılı", en: "Kiğılı" }, desc: { tr: "Performans ölçümü, nine-box, işten çıkış ve norm analizleri.", en: "Performance measurement, nine-box, attrition and headcount models." } },
      { label: { tr: "Karar modelleri", en: "Decision models" }, n: { tr: "ÇKKV", en: "MCDM" }, desc: { tr: "Fuzzy AHP ve çok kriterli karar verme ile aday değerlendirme.", en: "Fuzzy AHP and multi-criteria decision making for candidate evaluation." } },
      { label: { tr: "İş zekası", en: "Business intelligence" }, n: { tr: "Power BI", en: "Power BI" }, desc: { tr: "DAX ile veri modelleme, yönetim panelleri ve otomatik raporlar.", en: "DAX data models, management dashboards and automated reports." } },
      { label: { tr: "Bilimetri", en: "Scientometrics" }, n: { tr: "SAUTEK", en: "SAUTEK" }, desc: { tr: "Web of Science, InCites ve SciVal ile yayın ve atıf analizi.", en: "Publication and citation analysis with Web of Science, InCites and SciVal." } },
      { label: { tr: "Uygulama geliştirme", en: "App development" }, n: { tr: "Arkhebook", en: "Arkhebook" }, desc: { tr: "Android ve iOS okuma uygulaması, web platformları ve analiz araçları.", en: "An Android and iOS reading app, web platforms and analysis tools." } }
    ],
    methods: {
      tr: ["Panel veri", "Zaman serisi (ARIMA, VAR, GARCH)", "Eşbütünleşme ve nedensellik", "ÇKKV, Fuzzy AHP", "KPI mimarisi", "İK analitiği"],
      en: ["Panel data", "Time series (ARIMA, VAR, GARCH)", "Cointegration and causality", "MCDM, Fuzzy AHP", "KPI architecture", "HR analytics"]
    }
  },

  education: [
    { years: "2024", degree: { tr: "Yüksek lisans, Ekonometri", en: "MSc, Econometrics" }, school: { tr: "Sakarya Üniversitesi", en: "Sakarya University" } },
    { years: "2022", degree: { tr: "Lisans, Ekonometri", en: "BSc, Econometrics" }, school: { tr: "Gazi Üniversitesi (fakülte öğrenim süresince AHBVÜ'ye devredildi)", en: "Gazi University (faculty later transferred to AHBVU)" } }
  ],

  experience: [
    {
      start: { tr: "Eyl 2025", en: "Sep 2025" }, end: { tr: "Bugün", en: "Present" },
      logo: "img/logo-kigili.png",
      title: { tr: "Organizasyonel Gelişim ve Veri Analitiği Uzmanı", en: "Organisational Development & Data Analytics Specialist" },
      org: { tr: "Kiğılı, İnsan Kaynakları, İstanbul", en: "Kiğılı, Human Resources, Istanbul" },
      desc: {
        tr: "İK ekibinin ihtiyaçlarına göre 5'ten fazla kurumsal sistemi tasarlayıp geliştirdim. Bunlar arasında nine-box, performans değerlendirme ve mağaza karnesi sistemleri; değerlendirme ve mülakat puanlama ölçekleri var. İşe alım, eğitim, İSG, kalite, bordro ve personel süreçlerinin veri girişini, onayını ve raporlamasını tek bir yazılımda topladım; birçok kurumsal kaynaktan veriyi otomatik çeken raporlama akışları geliştirdim.",
        en: "Based on the HR team's needs, I designed and developed more than five enterprise systems, including the nine-box, performance appraisal and store scorecard systems, and evaluation and interview scoring scales. I brought data entry, approval and reporting for recruitment, training, OHS, quality, payroll and personnel into a single application, with reporting flows that pull data automatically from many enterprise sources."
      }
    },
    {
      start: { tr: "Kas 2022", en: "Nov 2022" }, end: { tr: "Eyl 2025", en: "Sep 2025" },
      logo: "img/logo-sautek.png",
      title: { tr: "Uzman Veri Analisti", en: "Senior Data Analyst" },
      org: { tr: "SAUTEK, Sakarya Üniversitesi Kurumsal Veri Yönetimi Ofisi", en: "SAUTEK, Sakarya University Institutional Data Office" },
      desc: {
        tr: "Uluslararası sıralamalar ve YÖK Araştırma Üniversitesi hedefi için rakip üniversite analizleri ve regresyon tahminleri hazırladım; hedeflerin belirlendiği üst yönetim toplantılarına analiz desteği verdim. Tüm fakültelerde akademisyenlere veri yönetimi eğitimleri verdim.",
        en: "Prepared peer-university analyses and regression forecasts for international rankings and the national Research University goal, supporting senior management target-setting meetings with analysis. Trained faculty across all faculties on research data management."
      }
    },
    {
      start: { tr: "Ağu 2019", en: "Aug 2019" }, end: { tr: "Haz 2021", en: "Jun 2021" },
      logo: "img/logo-kuveytturk.png",
      title: { tr: "Müşteri Temsilcisi Yetkilisi", en: "Customer Relations Officer" },
      org: { tr: "Kuveyt Türk Katılım Bankası, Ankara", en: "Kuveyt Türk Participation Bank, Ankara" },
      desc: {
        tr: "Çağrı merkezinde bireysel müşteri ilişkileri; lisans eğitimiyle birlikte.",
        en: "Retail customer relations at the call centre, alongside my undergraduate studies."
      }
    }
  ],

  ventures: [
    {
      key: "arkhedemia",
      logo: "img/logo-arkhedemia.png",
      name: "Arkhedemia Dergisi",
      role: { tr: "Kurucu ortak, iş geliştirme · Şubat 2025'ten beri", en: "Co-founder, business development · since February 2025" },
      desc: {
        tr: "Genç araştırmacıların makale, deneme ve edebi metinlerini yayımlayan bağımsız, disiplinler arası dergi. Yayın süreçlerini ve dijital platformu yönetiyorum: yazım, hakem değerlendirmesi ve yayın aşamaları Next.js ve Supabase üzerinde kurduğumuz tek bir platformda yürüyor.",
        en: "An independent, interdisciplinary journal publishing research articles, essays and literary work by young researchers. I run its publishing workflow and digital platform: writing, peer review and publication all run on a single platform we built on Next.js and Supabase."
      },
      actions: [
        { label: { tr: "Dergiyi aç", en: "Open the journal" }, href: "arkhedemia", primary: true },
        { label: { tr: "Yazar sayfam", en: "My author page" }, href: "arkhedemiaAuthor" }
      ]
    },
    {
      key: "arkhebook",
      logo: "img/arkhebook.png",
      name: "Arkhebook",
      role: { tr: "Tasarım ve geliştirme · Android ve iOS", en: "Design and development · Android and iOS" },
      desc: {
        tr: "Okuma günlüğü ve kitap takip uygulaması: okuma süresi ve planı, istatistikler, PDF/EPUB okuyucu, alıntı notları ve arkadaş ligleri. Google Play ve App Store'da yayında.",
        en: "A reading journal and book tracker: reading time and plans, statistics, a PDF/EPUB reader, quote notes and friend leagues. Live on Google Play and the App Store."
      },
      actions: [
        { label: { tr: "Google Play'den indir", en: "Get it on Google Play" }, href: "arkhebookPlay", primary: true },
        { label: { tr: "App Store'dan indir", en: "Get it on the App Store" }, href: "arkhebookApp" },
        { label: { tr: "Uygulama sayfası", en: "App page" }, href: "arkhebookInfo" }
      ]
    },
    {
      key: "boldav",
      logo: "img/logo-boldav.png",
      name: "Bol-Dav web sitesi ve vakıf sistemi",
      role: { tr: "Tasarım, yazılım ve veritabanı · Ocak 2027'den beri yayında", en: "Design, software and database · live since January 2027" },
      desc: {
        tr: "Bolvadinliler Dayanışma Vakfı'nın web sitesini ve arkasındaki sistemi baştan sona tasarlayıp geliştirdim; veritabanı bağlantıları dahil. Bursiyerler ve vakıf üyeleri sistemi kendi profilleriyle aktif olarak kullanıyor.",
        en: "I designed and built the website of the Bolvadin Solidarity Foundation and the system behind it end to end, including the database connections. Scholarship holders and foundation members actively use it through their own profiles."
      },
      actions: [
        { label: { tr: "Siteyi aç", en: "Open the site" }, href: "boldav", primary: true }
      ],
      ozellikler: [
        { tr: "Bursiyer ve üye profilleri", en: "Scholarship holder and member profiles" },
        { tr: "Burs başvurusu ve takip kodlu sorgulama", en: "Scholarship applications with tracking codes" },
        { tr: "Veritabanından anlık burs rakamları ve bursiyer haritası", en: "Live scholarship figures and map from the database" },
        { tr: "Haberler, etkinlikler, e-bülten ve galeri", en: "News, events, newsletter and gallery" },
        { tr: "Mentorluk, mezunlar kürsüsü ve tercih rehberliği", en: "Mentoring, alumni profiles and university guidance" },
        { tr: "Yönetim paneli ve güvenlik başlıkları", en: "Admin panel and security headers" }
      ]
    }
  ],

  /* type: article | paper | thesis */
  publications: [
    {
      year: 2026, type: "article",
      title: "Halk Algısı ve Ticari Kopukluk: Güney Kore-Japonya Üzerine Bir Ekonometrik Analiz",
      venue: { tr: "Arkhedemia Dergisi, Sayı 007, Temmuz 2026", en: "Arkhedemia Journal, Issue 007, July 2026" },
      href: "https://arkhedemia-dergisi.vercel.app/yazi/halk-algisi-ve-ticari-kopukluk-guney-kore-japonya-uzerine-bir-ekonometrik-analiz"
    },
    {
      year: 2026, type: "article",
      title: "İK Yönetiminde Pozisyon Bazlı Aday Değerlendirme: Fuzzy AHP ve ÇKKV Yöntemleri ile Bootstrap Destekli Bir Model Önerisi",
      venue: { tr: "Arkhedemia Dergisi, Sayı 006, Mayıs 2026", en: "Arkhedemia Journal, Issue 006, May 2026" },
      href: "https://arkhedemia-dergisi.vercel.app/yazi/ik-yonetiminde-pozisyon-bazli-aday-degerlendirme"
    },
    {
      year: 2025, type: "paper",
      title: "How Did Foreign and Domestic Institutional Changes Impact Investor Risk Perception in the Late Ottoman Period?",
      venue: { tr: "SSRN (Elsevier), çalışma makalesi, 2025", en: "SSRN (Elsevier), working paper, 2025" },
      href: "https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5272905"
    },
    {
      year: 2025, type: "article",
      title: "Ekonomik Büyümenin Yoksulluk Üzerine Etkisi",
      venue: { tr: "Arkhedemia Dergisi, Sayı 002, Nisan 2025", en: "Arkhedemia Journal, Issue 002, April 2025" },
      href: "https://arkhedemia-dergisi.vercel.app/yazi/ekonomik-buyumenin-yoksulluk-uzerine-etkisi"
    },
    {
      year: 2025, type: "article",
      title: "Mülkiyet Hakları ile Ekonomik Büyümenin Ampirik İlişkisi",
      venue: { tr: "Arkhedemia Dergisi, Sayı 001, Mart 2025", en: "Arkhedemia Journal, Issue 001, March 2025" },
      href: "https://arkhedemia-dergisi.vercel.app/yazi/mulkiyet-haklari-ile-ekonomik-buyumenin-ampirik-iliskisi"
    },
    {
      year: 2024, type: "thesis",
      title: "Kurumsal Değişimlerin ve Politik Sorunların Yansımaları: Osmanlı Tahvilleri ile Ekonometrik Uygulamalı Tarihsel Değerlendirme (1903–1914)",
      venue: { tr: "Yüksek lisans tezi, Sakarya Üniversitesi, Ağustos 2024 · Danışman: Avni Önder Hanedar", en: "MSc thesis, Sakarya University, August 2024 · Advisor: Avni Önder Hanedar" },
      href: "https://tez.yok.gov.tr/UlusalTezMerkezi/TezGoster?key=usXiZIM9Lp0wk-YzRoaT-zrgAe9BlOk2l7jsGC409JooRd0c7vX7vCJbhmPRO4ME"
    },
    {
      year: 2023, type: "article",
      title: "Sakarya Üniversitesinde Öğrenim Gören Balkan Ülkeleri Uyruklu Öğrencilerin Sosyo-Kültürel ve Ekonomik Durumu",
      venue: { tr: "Hakan Demir ile · Sakarya İktisat Dergisi, Cilt 12, Sayı 2, 2023, ss. 253–271", en: "With Hakan Demir · Sakarya Journal of Economics, Vol. 12, No. 2, 2023, pp. 253–271" },
      href: "https://dergipark.org.tr/tr/pub/sid/article/1319217"
    }
  ],

  /* Çalışan uygulamalar ve açık projeler */
  projects: [
    {
      featured: true, key: "hp", durum: "pasif", /* Hukukçu onayına kadar pasif. Yönetici panelindeki anahtar canlı sitede bunu ezer; yayına alınınca burayı da "aktif" yapıp tools/statik.js'i yeniden çalıştırın. */
      title: { tr: "Hak Pusulası", en: "Hak Pusulası (Rights Compass)" },
      desc: { tr: "Anayasa, Türk Medeni Kanunu, Türk Ceza Kanunu, İş Kanunu ve KVKK dahil 14 temel kanunu çocuk, genç ve yetişkin için sade bir dille, örneklerle ve resmî metniyle anlatan eğitim sitesi.", en: "An education site explaining 14 core Turkish laws in plain language for children, teens and adults, with examples and the official text." },
      facts: [
        { v: "14", l: { tr: "kanun", en: "laws" } },
        { v: "5.723", l: { tr: "madde", en: "articles" } },
        { v: "3", l: { tr: "okuma seviyesi", en: "reading levels" } }
      ],
      logo: "hak-pusulasi/assets/img/amblem.webp", logoDark: "hak-pusulasi/assets/img/amblem-beyaz.webp",
      href: "hak-pusulasi/",
      cta: { tr: "Siteyi aç", en: "Open the site" }
    },
    {
      featured: true, key: "vk",
      title: { tr: "Veri Köprüsü", en: "Veri Köprüsü (Data Bridge)" },
      desc: { tr: "81 il için açık kamu verilerini temalara ayrılmış haritalar, il ve ilçe profilleri, göstergeler arası ilişkiler ve dünya karşılaştırmasıyla sunan veri paneli.", en: "An open-data panel for Turkey's 81 provinces: themed maps, province and district profiles, indicator relationships and world comparisons." },
      facts: [
        { v: "81", l: { tr: "il profili", en: "province profiles" } },
        { v: "3B", l: { tr: "harita", en: "map" } },
        { v: "PDF", l: { tr: "il raporu", en: "province reports" } }
      ],
      logo: "veri-koprusu/assets/img/amblem.webp", logoDark: "veri-koprusu/assets/img/amblem-beyaz.webp",
      href: "veri-koprusu/",
      cta: { tr: "Paneli aç", en: "Open the dashboard" }
    },
    {
      icon: "zaman",
      title: { tr: "Ekonometrik Test Paketi", en: "Econometric Test Suite" },
      desc: { tr: "Durağanlık, nedensellik, eşbütünleşme, tahmin ve panel veri testlerinden oluşan 25 analizi tarayıcıda çalıştıran, sonuçları otomatik yorumlayan araç. Veriler cihazdan çıkmaz.", en: "Runs 25 stationarity, causality, cointegration, forecasting and panel tests in the browser and interprets the results automatically. Data never leaves your device." },
      tags: ["Python", "Tarayıcıda çalışır", "25 test"],
      href: "araclar/ekonometrik-test-paketi/",
      cta: { tr: "Aracı aç", en: "Open the tool" }
    },
    {
      icon: "dagilim",
      title: { tr: "İstatistik Analiz Paketi", en: "Statistics Toolkit" },
      desc: { tr: "Tanımlayıcı istatistik, hipotez testleri, regresyon ve dağılım tanılarından oluşan 24 analizi tarayıcıda çalıştıran, sonuçları otomatik yorumlayan araç.", en: "Runs 24 descriptive, hypothesis-testing, regression and distribution analyses in the browser and interprets the results automatically." },
      tags: ["Python", "Tarayıcıda çalışır", "24 analiz"],
      href: "araclar/istatistik-analiz-paketi/",
      cta: { tr: "Aracı aç", en: "Open the tool" }
    },
    {
      key: "donusturucu", icon: "donustur",
      title: { tr: "Dosya Dönüştürücü", en: "File Converter" },
      desc: { tr: "PDF birleştirme, sıkıştırma, sıralama ve imza ekleme; Excel ve Word'ü PDF'e, PDF'i Word'e çevirme; Excel birleştirip bölme; görsel kırpma ve birleştirme; MP4'ten MP3'e ses. Dosyalar sunucuya yüklenmez; işlemler tarayıcıda yapılır.", en: "Merge, compress, reorder and sign PDFs; convert Excel and Word to PDF and PDF to Word; merge and split Excel files; crop and combine images; extract MP3 from MP4. Files are never uploaded; everything runs in the browser." },
      tags: ["PDF sıkıştır", "Excel birleştir", "MP4 → MP3", "24 işlem"],
      href: "araclar/dosya-donusturucu/",
      cta: { tr: "Aracı aç", en: "Open the tool" }
    }
  ],

  research: [
    {
      code: "TÜBİTAK 1001",
      title: { tr: "Sürdürülebilir Afet Yönetimi Planlamasında İnsani Güvenliğin İnşası: Kahramanmaraş Konteyner Kentleri Örneği", en: "Building Human Security in Sustainable Disaster Management Planning: The Case of Kahramanmaraş Container Cities" },
      meta: { tr: "Bursiyer, Mayıs 2024 – Mayıs 2025, saha araştırması", en: "Scholar, May 2024 – May 2025, field research" }
    },
    {
      code: "TÜBİTAK 3005",
      title: { tr: "Politik Risklerin Türkiye Ekonomisine Yansımaları: Reel ve Finansal Piyasalara Etkileri, 1925–1980", en: "Political Risk and the Turkish Economy: Effects on Real and Financial Markets, 1925–1980" },
      meta: { tr: "Bursiyer, Kasım 2022 – Eylül 2023, ekonometrik modelleme ve tarihsel veri analizi", en: "Scholar, Nov 2022 – Sep 2023, econometric modelling and historical data analysis" }
    },
    {
      code: "Rapor",
      title: { tr: "Kahramanmaraş İli Demografik Özellikler Raporu, 2020–2024", en: "Kahramanmaraş Province Demographic Report, 2020–2024" },
      meta: { tr: "145 sayfa; veri derleme, analiz ve yazım", en: "145 pages; data compilation, analysis and writing" }
    }
  ],

  /* Kurumsal sistemler (Kiğılı) — kısa liste */
  corporate: [
    { tr: "Performans ve yetenek yönetimi: nine-box, performans değerlendirme, mağaza karnesi", en: "Performance and talent: nine-box, appraisal, store scorecards" },
    { tr: "Ölçme ve değerlendirme: potansiyel, yetkinlik, performans ve mülakat puanlama ölçekleri", en: "Assessment and evaluation: scoring scales for potential, competency, performance and interviews" },
    { tr: "Norm kadro, iş yükü ve vardiya planlama", en: "Headcount norms, workload and shift planning" },
    { tr: "Uçtan uca aday takibi ve mülakat süreci tasarımı", en: "End-to-end candidate tracking and interview process design" },
    { tr: "İK raporlama sistemi: veri girişi, onay ve otomatik raporlar", en: "HR reporting system: data entry, approval and automated reports" },
    { tr: "İşten çıkış, satış gücü ve çalışma düzeni analizleri", en: "Attrition, sales force and working-pattern analyses" }
  ],

  community: [
    { years: "2022 – 2023", logo: "img/logo-vebet.png", role: { tr: "Kurucu başkan yardımcısı", en: "Founding vice-president" }, org: { tr: "Veri Bilimi ve Ekonometri Topluluğu (VEBET), AHBVÜ", en: "Data Science & Econometrics Society (VEBET), AHBVU" }, href: "https://veribilimveekonometri.com" },
    { years: "2019 – 2021", logo: "img/logo-riders.png", role: { tr: "Kurucu başkan", en: "Founding president" }, org: { tr: "AHBVÜ Riders Motosiklet Topluluğu", en: "AHBVU Riders Motorcycle Club" }, href: "" },
    { years: { tr: "2019 – devam ediyor", en: "2019 – present" }, logo: "img/logo-boldav.png", role: { tr: "Gönüllü · web sitesi ve burs yönetim sistemi", en: "Volunteer · website and scholarship management system" }, org: { tr: "Bolvadinliler Dayanışma Vakfı (Bol-Dav)", en: "Bolvadin Solidarity Foundation (Bol-Dav)" }, href: "https://www.boldav.org.tr/" }
  ]
};
