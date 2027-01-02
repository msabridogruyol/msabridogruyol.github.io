/*
  Yayın derlemesi: depodaki okunabilir kaynaktan GitHub Pages'e çıkacak _site klasörünü üretir.
  - İç dosyalar (veri toplayıcılar, araçlar, kurulum notları, iş akışları) yayına girmez.
  - JavaScript, CSS, HTML ve JSON küçültülür; açıklamalar ve iç notlar silinir.
  - Her dosyanın başına telif notu, her sayfaya konsol telif hatırlatması eklenir.
  Çalıştırma: node tools/yayin.mjs  (terser, html-minifier-terser, lightningcss gerekir)
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify as jsMin } from 'terser';
import { minify as htmlMin } from 'html-minifier-terser';
import { transform as cssMin } from 'lightningcss';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = path.join(KOK, '_site');
const YIL = new Date().getFullYear();
const TELIF = `© ${YIL === 2026 ? '2026' : '2026–' + YIL} Mustafa Sabri Doğruyol · msabridogruyol.com — Tüm hakları saklıdır. ` +
  'Bu dosya 5846 sayılı Fikir ve Sanat Eserleri Kanunu kapsamında korunur; izinsiz kopyalanamaz, çoğaltılamaz, ' +
  'benzer bir üründe ya da yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html · İzin: info@msabridogruyol.com';
const KONSOL = '<script>try{console.log("%cmsabridogruyol.com","font:700 15px system-ui,sans-serif;color:#7a1c34");' +
  'console.log(' + JSON.stringify('© ' + YIL + ' Mustafa Sabri Doğruyol. Tüm hakları saklıdır. Bu sitenin kodu, tasarımı ve derlenmiş veri tabanı telif hakkıyla korunur; ' +
  'izinsiz kopyalanamaz, çoğaltılamaz ve yapay zekâ eğitiminde kullanılamaz. Kullanım koşulları: https://msabridogruyol.com/kullanim.html · İş birliği ve izin: info@msabridogruyol.com') + ')}catch(e){}</script>';

// Yayına girmeyenler (depo köküne göre)
const DISLA_KLASOR = new Set(['.git', '.github', 'tools', 'supabase', 'node_modules', '_site',
  'veri-koprusu/araclar', 'veri-koprusu/src', 'hak-pusulasi/araclar']);
const DISLA_AD = /^(README\.md|LICENSE|_config\.yml|package(-lock)?\.json|\.gitignore|\.DS_Store)$|\.(py|pyc|md|sql|sh|bat|ps1)$/i;
// Tarayıcıda çalışan araçların Python kaynağı yayında kalmalı (stlite bu dosyaları indirip çalıştırır)
const YAYINDA_PY = /^araclar\/[^/]+\/app\/[^/]+\.py$/;
// Zaten küçültülmüş ya da dokunulmaması gereken üçüncü taraf dosyalar
const DOKUNMA = /(^|\/)(vendor|lib)\/|\.min\.(js|css)$/;

function gez(d, out = []) {
  for (const e of fs.readdirSync(path.join(KOK, d), { withFileTypes: true })) {
    const r = d ? d + '/' + e.name : e.name;
    if (DISLA_KLASOR.has(r) || e.isSymbolicLink()) continue;
    if (e.isDirectory()) { if (e.name !== '__pycache__') gez(r, out); }
    else if (!DISLA_AD.test(e.name) || YAYINDA_PY.test(r)) out.push(r);
  }
  return out;
}

const say = { js: 0, css: 0, html: 0, json: 0, kopya: 0 }, hata = [];
fs.rmSync(CIKTI, { recursive: true, force: true });
const dosyalar = gez('');
for (const r of dosyalar) {
  const kay = path.join(KOK, r), hed = path.join(CIKTI, r);
  fs.mkdirSync(path.dirname(hed), { recursive: true });
  const uz = path.extname(r).toLowerCase();
  try {
    if (uz === '.js' && !DOKUNMA.test(r)) {
      const sonuc = await jsMin(fs.readFileSync(kay, 'utf8'), {
        compress: { passes: 2 }, mangle: true, ecma: 2017,
        format: { comments: false, preamble: '/*! ' + TELIF + ' */' }
      });
      fs.writeFileSync(hed, sonuc.code); say.js++;
    } else if (uz === '.css' && !DOKUNMA.test(r)) {
      const { code } = cssMin({ filename: r, code: fs.readFileSync(kay), minify: true });
      fs.writeFileSync(hed, '/*! ' + TELIF + ' */\n' + code.toString()); say.css++;
    } else if (uz === '.html') {
      let h = fs.readFileSync(kay, 'utf8');
      h = await htmlMin(h, {
        collapseWhitespace: true, conservativeCollapse: true, removeComments: true,
        minifyCSS: true, minifyJS: { format: { comments: false } }, keepClosingSlash: true,
        removeRedundantAttributes: false, removeScriptTypeAttributes: false
      });
      h = h.replace(/^<!DOCTYPE html>/i, m => m + '<!-- ' + TELIF + ' -->');
      if (!/^<!DOCTYPE/i.test(h)) h = '<!-- ' + TELIF + ' -->' + h;
      h = h.includes('</body>') ? h.replace('</body>', KONSOL + '</body>') : h;
      fs.writeFileSync(hed, h); say.html++;
    } else if (uz === '.json' && !DOKUNMA.test(r)) {
      fs.writeFileSync(hed, JSON.stringify(JSON.parse(fs.readFileSync(kay, 'utf8')))); say.json++;
    } else { fs.copyFileSync(kay, hed); say.kopya++; }
  } catch (e) {
    hata.push(r + ': ' + e.message); fs.copyFileSync(kay, hed); say.kopya++;
  }
}
// robots.txt: yayında olmayan iç klasörlerin adları listelenmez
const rb = path.join(CIKTI, 'robots.txt');
if (fs.existsSync(rb)) fs.writeFileSync(rb, fs.readFileSync(rb, 'utf8').split('\n').filter(l => !/^Disallow: \/(supabase|veri-koprusu\/(araclar|src))\//.test(l)).join('\n'));
fs.writeFileSync(path.join(CIKTI, '.nojekyll'), '');
console.log(`_site: ${dosyalar.length} dosya · JS ${say.js}, CSS ${say.css}, HTML ${say.html}, JSON ${say.json}, olduğu gibi ${say.kopya}`);
if (hata.length) { console.log('Küçültülemeyen dosyalar (olduğu gibi kopyalandı):\n  ' + hata.join('\n  ')); }
