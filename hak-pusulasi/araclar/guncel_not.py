# Kullanım: hak-pusulasi klasöründe `python3 araclar/guncel_not.py` (veri/*.json içine guncel_not alanını yazar)
import json,re,glob
V='veri/'
NOT_CB_Y={'metin':"Bakanlar Kurulu, 6771 sayılı Kanunla 2017'de yapılan Anayasa değişikliği sonucunda kaldırılmıştır. 698 sayılı Kanun Hükmünde Kararname ile kanunların yürütme maddelerinde Bakanlar Kuruluna yapılmış atıflar Cumhurbaşkanına yapılmış sayılır.",'dayanak':'Anayasa m. 8; 698 sayılı KHK'}
NOT_CB={'metin':"Bakanlar Kurulu, 6771 sayılı Kanunla 2017'de yapılan Anayasa değişikliği sonucunda kaldırılmıştır; yürütme yetkisi ve görevi bugün Cumhurbaşkanına aittir. Bu maddede Bakanlar Kuruluna verilen yetkinin bugün hangi makamca kullanıldığı ayrı düzenlemelerle belirlenmiş olabilir.",'dayanak':'Anayasa m. 8 ve değişiklik notu'}
NOT_IPC={'metin':"Bu maddede yazan maktu idari para cezası tutarları, Kabahatler Kanununun 17. maddesinin 7. fıkrası uyarınca her takvim yılı başında yeniden değerleme oranında artırılarak uygulanır. Bu nedenle bugün uygulanan tutarlar, kanun metninde yazan tutarlardan farklıdır.",'dayanak':'Kabahatler Kanunu m. 17/7'}
NOT_HMK={'metin':"Bu maddedeki parasal sınır, HMK Ek Madde 1 uyarınca her takvim yılı başında yeniden değerleme oranında artırılarak uygulanır. Bu nedenle bugün uygulanan sınır, kanun metninde yazan tutardan farklıdır.",'dayanak':'HMK Ek m. 1'}
NOT_IIK={'metin':"Bu maddedeki parasal sınır, İcra ve İflas Kanunu Ek Madde 1 uyarınca her takvim yılı başında yeniden değerleme oranında artırılarak uygulanır. Bu nedenle bugün uygulanan sınır, kanun metninde yazan tutardan farklıdır.",'dayanak':'İİK Ek m. 1'}
NOT_2008={'metin':"5510 sayılı Kanunun hükümlerinin büyük bölümü 2008 yılı Ekim ayı başında yürürlüğe girmiştir. Metindeki \"bu Kanunun yürürlüğe girdiği tarih\" ifadesi çoğu hükümde bu tarihi gösterir.",'dayanak':'5510 sayılı Kanun m. 108'}
NOT_SSK={'metin':"Kanunun 4. maddesinin birinci fıkrasındaki (a), (b) ve (c) bentleri kapsamındaki sigortalılar halk arasında sırasıyla \"SSK'lı\", \"Bağ-Kur'lu\" ve \"Emekli Sandığı'na tabi\" olarak bilinir.",'dayanak':'5510 sayılı Kanun m. 4 (gündelik kullanım)'}
L=[x for x in json.load(open('araclar/anlatim_duzeltmeleri.json')) if x.get('kaynak')=='tam denetim']
def cikan(p): return {x['id'] for x in L if re.search(p,x['eski']) and not re.search(p,x['yeni'] or '')}
c2008=cikan(r'2008'); cssk=cikan(r'\bSSK|Bağ-?Kur|Emekli Sandığı')
IPCS={'cmk-m94','cmk-m128/A','is-m98','is-m99','is-m100','is-m101','is-m102','is-m103','is-m104','is-m107','kvkk-m18','tkhk-m77','ttk-m33','ttk-m38','ttk-m51','ttk-m562','ttk-m914'}|{'kabahatler-m'+x for x in '32 33 34 35 36 37 38 39 40 41 42 42/A 43 43/A 43/B 43/C'.split()}
HMKS={'hmk-m200','hmk-m201','hmk-m341','hmk-m362','hmk-m369'}; IIKS={'iik-m119','iik-m226','iik-m326','iik-m363','iik-m364'}
say={}
for f in sorted(glob.glob(V+'*.json')):
  d=json.load(open(f))
  if not isinstance(d,dict) or 'maddeler' not in d: continue
  kid=f.split('/')[-1][:-5]; deg=False
  for m in d['maddeler']:
    notlar=[]; t=' '.join(m.get('metin') or []); dur=(m.get('yururluk') or {}).get('durum')
    if dur in ('mulga','yururlukten_kalkti','iptal'): 
      if m.pop('guncel_not',None) is not None: deg=True
      continue
    if kid!='anayasa' and re.search(r'Bakanlar Kurulu',t): notlar.append(NOT_CB_Y if (m.get('baslik') or '').strip().lower()=='yürütme' else NOT_CB)
    if m['id'] in IPCS: notlar.append(NOT_IPC)
    if m['id'] in HMKS: notlar.append(NOT_HMK)
    if m['id'] in IIKS: notlar.append(NOT_IIK)
    if m['id'] in c2008: notlar.append(NOT_2008)
    if m['id'] in cssk: notlar.append(NOT_SSK)
    eski=m.get('guncel_not')
    if notlar: m['guncel_not']=notlar
    else: m.pop('guncel_not',None)
    if m.get('guncel_not')!=eski: deg=True
    for n in notlar: say[(kid,n['dayanak'])]=say.get((kid,n['dayanak']),0)+1
  if deg: json.dump(d,open(f,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
for k,v in sorted(say.items()): print(k,v)
