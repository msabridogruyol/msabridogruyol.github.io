import re, json
KOK='/mnt/project-files/hukuk-sade'
RANK={'KİTAP':0,'KISIM':1,'BÖLÜM':2,'BAP':2,'AYIRIM':3,'KESİM':3,'FASIL':3}
HP=re.compile(r'^([A-ZÇĞİÖŞÜÂÎÛ]+(?: [A-ZÇĞİÖŞÜÂÎÛ]+)*) (KİTAP|KISIM|BÖLÜM|BAP|AYIRIM|KESİM|FASIL)$')
MP=re.compile(r'^(?:Madde|MADDE) ?(\d+(?:/[A-Za-zÇĞİÖŞÜ])?) ?[-–—]')
KUCUK={'ve','ile','veya','ya','da','de','ki','için','olan','ilişkin','dair','gibi','bir'}
def tr_low(s): return s.replace('I','ı').replace('İ','i').lower()
def tr_title(s, kucuk=True):
    w=tr_low(s).split(' ')
    o=[]
    for i,x in enumerate(w):
        if i and kucuk and x in KUCUK: o.append(x)
        else: o.append((x[:1].replace('i','İ').replace('ı','I').upper() if x[:1] in 'iı' else x[:1].upper())+x[1:])
    return ' '.join(o)
def baslik_temiz(t):
    t=re.sub(r'\[\d+\]','',t).strip().rstrip(':')
    if t and t==t.upper() and any(c.isalpha() for c in t): t=tr_title(t)
    return t
DUZ={('iik','BEŞİNCİ BAP'):'Rehnin paraya çevrilmesi yoluyla takip'}
def yapilar(kid, M):
    try: L=[l.strip() for l in open(f'{KOK}/icerik/{kid}/kaynak/ham.txt',encoding='utf-8')]
    except FileNotFoundError: return None
    stk=[]; harita={}; nh=0
    for i,l in enumerate(L):
        h=HP.match(l)
        if h:
            r=RANK[h.group(2)]
            sonr=[(j,x) for j,x in enumerate(L[i+1:i+12],i+1) if x]
            t=sonr[0][1] if sonr else ''
            if MP.match(t) or HP.match(t): t=''
            if t and re.search(r'\b(ile|ve|veya|ilişkin|dair|Yüzünden|[A-Za-zÇĞİÖŞÜçğıöşü]+(?:in|ın|un|ün|nin|nın|nun|nün))$',t) and not sonr[1][1].endswith(':') and not re.match(r'^[IVX]+\\s*[.–-]',sonr[1][1]) and len(sonr)>1: t=t+' '+sonr[1][1]
            t=re.sub(r'^[IVX]+\s*[.–-]\s*','',t)
            t=baslik_temiz(DUZ.get((kid,l),t))
            l=re.sub(r'^ON(BİR|İKİ|ÜÇ|DÖRT|BEŞ|ALTI|YEDİ|SEKİZ|DOKUZ)',r'ON \1',l)
            stk=[s for s in stk if s[0]<r]+[(r, tr_title(l,False)+(' · '+t if t else ''))]; nh+=1; continue
        if l in ('BAŞLANGIÇ','Başlangıç') and not harita:
            stk=[(0,'Başlangıç')]; nh+=1; continue
        m=MP.match(l)
        if m and m.group(1) not in harita: harita[m.group(1).upper()]=[s[1] for s in stk]
    if nh==0: return None
    out=[]; son=[]
    for m in M:
        y=harita.get(m['no'].upper()) if m['tur']=='madde' else None
        if y is None: y=son
        out.append(y); son=y
    return out
