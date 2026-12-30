# Offres France Travail autour du Mans, de Sillé, de Conlie et de Longny (relayées par la-mairie.com). Usage : python sarthe.py docs/sarthe [plein]
import json,re,time,sys,math,html,unicodedata,datetime,collections,os
from concurrent.futures import ThreadPoolExecutor
import requests
A=sys.argv[1].rstrip('/')+'/'; T0=time.time()
lit=lambda f,d=None:json.load(open(A+f)) if os.path.exists(A+f) else d
com=lit('communes.json');nom=lit('noms.json');E=lit('etat.json',{'plein':'','le':'','vus':{},'doubles':[]});O=lit('offres.json')
V=[(48.006,.199),(48.183,-.127),(48.112,-.017),(48.529,.752)]
maint=datetime.datetime.now(datetime.timezone.utc);auj=maint.date().isoformat()
PLEIN='plein' in sys.argv or E['plein']!=auj
def km(a,b):
    r=math.pi/180;x=math.sin((a[0]-b[0])*r/2)**2+math.cos(a[0]*r)*math.cos(b[0]*r)*math.sin((a[1]-b[1])*r/2)**2;return 12742*math.asin(math.sqrt(x))
P=lambda t:re.sub(r'[ \t]+',' ',html.unescape(re.sub(r'<[^>]+>','',re.sub(r'<br\s*/?>','\n',t or '')))).strip()
def norm(s):
    s=''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn').replace('œ','oe');return re.sub(r'[^a-z0-9]+',' ',s).strip()
sans={}
for k in com:sans.setdefault(re.sub(r'^(le|la|les|l) ','',k),k)
ALIAS={'longny au perche':'longny les villages','remalard':'remalard en perche','tourouvre':'tourouvre au perche'}
def situer(l):
    d=l[:2]
    for p in [l[5:]]+re.split(r' - |\(|,|/| cedex',l[5:],flags=re.I):
        n=re.sub(r' cedex$','',re.sub(r'\bste\b','sainte',re.sub(r'\bst\b','saint',norm(re.sub(r'\d+','',p)))));c=ALIAS.get(n,n)+' '+d
        c=c if c in com else sans.get(c) or sans.get(re.sub(r'^(le|la|les|l) ','',c))
        if c:return c
pres={k for k,p in com.items() if min(km(p,v) for v in V)<=20}
s=requests.Session();rate=[0]
def get(u):
    for i in range(3):
        try:
            r=s.get(u,timeout=25)
            if r.status_code==200:time.sleep(.12);return r.text
            if r.status_code==404:return ''
        except Exception:pass
        time.sleep(2)
    rate[0]+=1;return ''
avant=(datetime.date.fromisoformat(E['le'][:10])-datetime.timedelta(days=1)).isoformat() if E['le'] else ''
def lire(slug):
    res={}
    for p in range(1,260):
        n=0;vieux=auj
        for c in get(f'https://www.la-mairie.com/{slug}/emploi?p={p}').split('<div class="job-card">')[1:]:
            u=lambda m:P((re.search(m,c,re.S) or [0,''])[1])
            i=u(r'data-offre-id="(\w+)"');d=re.search(r'(\d\d)/(\d\d)/(\d{4})',u(r'class="job-date">(.*?)<'));d='-'.join(reversed(d.groups())) if d else auj
            if not i or i in res:continue
            n+=1;vieux=min(vieux,d);res[i]=dict(t=u(r'class="job-title">(.*?)</h3>'),e=u(r'class="job-company-name">(.*?)</span>'),b=u(r'class="job-badge[^>]*>(.*?)</span>'),l=u(r'</svg>\s*(\d\d - [^<]*)'),d=d,r=u(r'class="job-description">(.*?)</p>'))
        if not n or (not PLEIN and vieux<avant):break
    return res
slugs={re.sub(r"[^a-z0-9]+",'-',norm(nom[k])) for k in pres if k in nom}|{'longny-au-perche','mortagne-au-perche','le-mans'}
slugs=sorted(slugs)+[] ; T={}
with ThreadPoolExecutor(6) as g:
    for r in g.map(lire,sorted(slugs,key=lambda x:x!='le-mans')):T.update(r)
if PLEIN and len(T)<900 or not T:sys.exit(f'ECHEC : seulement {len(T)} offres lues, rien de change')
def sal(t):
    u={'annuel':'an','mensuel':'mois','horaire':'h'}.get(norm(t).split(' ')[0] if t else '');n=[float(x) for x in re.findall(r'(\d+(?:\.\d+)?) ?Euros',t or '')][:2]
    if not u or not n:return ''
    if u=='mois' and n[0]>9000:u='an'
    return ' à '.join(dict.fromkeys(f'{x:,.2f}'.replace(',',' ').replace('.',',').removesuffix(',00') for x in n))+' € / '+u
ft={j['f']:j for j in O['jobs'] if 'f' in j};autres=[j for j in O['jobs'] if 'f' not in j];doubles=set(E['doubles'])
for i in list(ft):E['vus'].setdefault(i,auj)
for i in T:
    if i in ft or i in doubles:E['vus'][i]=auj
nouv={i:o for i,o in T.items() if i not in ft and i not in doubles and (situer(o['l']) in pres)}
def det(i):
    h=get('https://www.la-mairie.com/offre-detail.php?id='+i)
    f={P(a):P(b) for a,b in re.findall(r'<div><strong>(.*?)</strong><br\s*/?>(.*?)</div>',h,re.S)};d=re.search(r'class="offre-desc">(.*?)</div>',h,re.S);u=re.search(r'href="(https://candidat\.francetravail\.fr/[^"]+)"',h)
    return i,f,P(d[1])[:3500] if d else '',u[1] if u else '',P((re.search(r'offre-entreprise-nom">(.*?)</div>',h,re.S) or [0,''])[1])
def paquet(i):return int(re.sub(r'\W','',i),36)%40
D={g:lit(f'annonces-{g}.json',{}) for g in range(40)}
for j in ft.values(): # ancien rangement -> nouveau
    g=paquet(j['f'])
    if j['g']!=g:D[g][j['f']]=D[j['g']].pop(j['f'],'');j['g']=g
cle=lambda j,x:(norm(j['t']),norm(j.get('e','')),j['l'],x[:200]);C={cle(j,D[j['g']].get(j['f'],'')) for j in ft.values()};aj=0
with ThreadPoolExecutor(8) as g:
    for i,f,x,u,e in g.map(det,nouv):
        o=nouv[i];k=situer(o['l']);x=re.sub(r'\n\s*\n\s*','\n\n',x or o['r'])
        j=dict(t=o['t'],e=o['e'] or e,l=f"{nom.get(k,k[:-3].title())} ({k[-2:]})",d=o['d'],k=o['b'] if o['b']=='Alternance' else f.get('Contrat') or o['b'],s=sal(f.get('Salaire','')),u=u or f'https://candidat.francetravail.fr/offres/recherche/detail/{i}',f=i,g=paquet(i),x=f.get('Expérience',''),h=re.sub(r'\s+',' ',f.get('Durée',''))[:60],m=f.get('Métier (ROME)','')[:60])
        E['vus'][i]=auj;c=cle(j,x)
        if c in C:doubles.add(i);continue
        C.add(c);ft[i]={a:b for a,b in j.items() if b not in('',None)};D[j['g']][i]=x;aj+=1
# retirees : absentes depuis deux jours pleins de releves complets
lim=(maint.date()-datetime.timedelta(days=2)).isoformat();part=[i for i in E['vus'] if E['vus'][i]<lim]
if PLEIN and len(part)<.5*max(1,len(ft)):
    for i in part:
        E['vus'].pop(i);doubles.discard(i);j=ft.pop(i,None)
        if j:D[j['g']].pop(i,None)
else:part=[]
E.update(le=maint.isoformat(timespec='seconds'),doubles=sorted(doubles))
if PLEIN and rate[0]<10:E['plein']=auj
# ce que le texte de l'annonce exige : d = un diplôme, e = de l'expérience (ou un diplôme), c = un permis lourd ou un CACES
NON=re.compile(r"\b(aucune?|sans|ni|pas (?:de|besoin|n[ée]cessaire|obligatoire|exig[ée])|souhait|appr[ée]ci|id[ée]al|serait|serai[st]|un plus|atout|bienvenu|pr[ée]par(?:er|ez|ant)|valider|obtenir|obtention|d[ée]livr|passer|financ|form(?:ons|er|[ée]s?) |diplomantes?|dipl[oô]mantes?|quel(?:le)?s? que soi|d[ée]butant|optionnel|facultati|pr[ée]f[ée]r|en fonction|selon|bas[ée]e? sur|int[ée]gr[ée]|prime|plus qu)",re.I)
BAC=re.compile(r"\bbac ?\+ ?[2-8]|\b(?:licence|master|mast[èe]re|bachelor|bts|dut|but) (?:en|de|dans|minimum|exig|requis)|dipl[oô]m\w*(?:\(e\)|·e)? d.[ée]cole|[ée]cole (?:d.ing[ée]nieur|de commerce)",re.I)
DIP=re.compile(r"dipl[oô]m\w*(?:\(e\)|·e|-e)?s? (?:d.[ée]tat|DE\b|AES|aide)|\bD\.?E\.?(?:AES|AS|AVS)\b|(?:titulaire|dipl[oô]m[ée]\w*|d[ée]tenteur|poss[ée]de[rz]|justifie[rz]?)[^.\n]{0,45}\b(?:CAP|BEP|BP|BTS|DUT|BPJEPS|BAFA|DES|doctorat|dipl[oô]me|bac pro\w*|titre pro\w*)\b|\b(?:CAP|BEP|BP|BPJEPS|BAFA|dipl[oô]me|bac pro\w*|titre pro\w*|certification|carte pro\w*)\b[^.\n]{0,40}(?:exig|requis|obligatoire|imp[ée]rati|indispensable|n[ée]cessaire)|(?:dipl[oô]mes? requis|obligatoire) ?:|inscrit\S* [àa] l.ordre|inscrit\S* au conseil de l.ordre",re.I)
EXP=re.compile(r"exp[ée]riences?[^.\n]{0,45}(?:exig|requis|indispensable|obligatoire|imp[ée]rati|significative|confirm|solide|r[ée]ussie|minimum|n[ée]cessaire)|(?:solide|significative|minimum|au moins|justifie\w*|poss[ée]de\w*|disposez|dot[ée]\w*|fort\w*|avez)[^.\n]{0,40} exp[ée]rience|\b(?:[1-9]|une?|deux|trois|cinq) (?:ann[ée]es?|ans?)[^.\n]{0,20} d.exp[ée]rience|justificatif d.exp[ée]rience|exp[ée]rience ou/et dipl",re.I)
PER=re.compile(r"(?:titulaire|d[ée]tent|poss[ée]d|dispos|avez)[^.\n]{0,40}(?:CACES|permis (?:C|CE|D|EC|poids)\b|FIMO|FCO|SST-R)|(?:CACES|permis (?:C|CE|D|EC)\b|FIMO|FCO)[^.\n]{0,40}(?:exig|requis|obligatoire|imp[ée]rati|indispensable|n[ée]cessaire|valide|[àa] jour)",re.I)
def exige(t):
    q=set()
    for l in re.split(r"[\n!?;]|\. ",t or ''):
        if NON.search(l):continue
        e=EXP.search(l)
        if BAC.search(l) and not re.search(r"\bbac (?:[àa]|ou|/) ?bac",l,re.I):q.add('e' if re.search(r"ou[^.]{0,20}exp[ée]rience",l,re.I) else 'd')
        elif DIP.search(l):q.add('e' if e or re.search(r"\bou\b[^.]{0,30}exp[ée]rience",l,re.I) else 'd')
        elif e:q.add('e')
        if PER.search(l):q.add('c')
    return ''.join(sorted(q))
for j in ft.values():
    j.pop('q',None);q=exige(D[j['g']].get(j['f'],''))
    if q:j['q']=q
ch=[]
def ecrire(f,t):
    if not os.path.exists(A+f) or open(A+f).read()!=t:open(A+f,'w').write(t);ch.append(f)
J=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
jobs=sorted([*ft.values(),*autres],key=lambda j:(j.get('d',''),j.get('f','')),reverse=True)
ecrire('offres.json','{"le":"%s","jobs":[\n'%E['le']+',\n'.join(map(J,jobs))+'\n]}');ecrire('etat.json',J(E))
for g,d in D.items():ecrire(f'annonces-{g}.json',J(d))
print(('releve complet' if PLEIN else 'releve rapide')+f' : {len(T)} lues, {aj} nouvelles, {len([i for i in part])} retirees, {len(ft)} France Travail + {len(autres)} Indeed, {rate[0]} pages ratees, {time.time()-T0:.0f} s')
print('A PUBLIER : '+' '.join(ch))
