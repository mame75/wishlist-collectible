import re,colorsys,sys
R='/home/claude/wishlist-collectible/'
src=open(R+'index.html').read(); css=src[src.index('<style>')+7:src.index('</style>')]
css=re.sub(r'/\*.*?\*/','',css,flags=re.S)
NEU=[.045,.066,.10,.135,.21,.29,.37,.47,.66,.80,2]   # bornes : bg inset panneau surface btn btn-h ligne faible doux doux+ encre
T={
1:dict(ramp='#050505 #0a0a0a #101010 #191918 #262624 #363632 #4a4943 #77756b #a5a297 #cbc8bc #f8f6ee'.split(),acc='#ffd21e',acc2='#ffe26a',ai='#141200',vio='#f8f6ee',viobg='#33322d',vioi='#141200',g='#5fd38a',r='#ff7a66',light=0,
  disp="'DA Anybody',Manrope,sans-serif",body="Manrope,system-ui,sans-serif"),
2:dict(ramp='#071712 #0a1f18 #0e281f #143328 #1e4637 #2a5a47 #3b6f5a #6f9786 #a3c1b4 #c6dbd0 #f6f8f0'.split(),acc='#ff9dbd',acc2='#ffb7cf',ai='#3a0a1d',vio='#efdcb2',viobg='#4a4a35',vioi='#2d2410',g='#8be3a8',r='#ff8f7d',light=0,
  disp="'DA Gabarito',Manrope,sans-serif",body="'DA Onest',Manrope,sans-serif"),
3:dict(ramp='#dfe2e4 #eceeef #f5f6f6 #ffffff #e6e9ea #d8dcde #c3c9cc #8a9296 #596165 #41484b #101314'.split(),acc='#101314',acc2='#343b3e',ai='#ffffff',vio='#596165',viobg='#d8dcde',vioi='#ffffff',g='#0c7a4d',r='#c2331f',light=1,
  disp="'DA Schibsted',Manrope,sans-serif",body="'DA Schibsted',Manrope,sans-serif"),
}
def h2(c):
    c=c.lstrip('#'); c=''.join(x*2 for x in c) if len(c) in(3,4) else c
    return [int(c[i:i+2],16) for i in(0,2,4)]
def mp(rgb,t,prop):
    """couleur d'origine -> (r,g,b) du thème, ou None pour garder"""
    r,g,b=[x/255 for x in rgb]; h,l,s=colorsys.rgb_to_hls(r,g,b); h*=360; c=max(r,g,b)-min(r,g,b)
    if rgb==[0,0,0]: return None
    if c<.13 or (c<.17 and 200<h<260):   # neutre
        if l>=.80: return h2(t['ramp'][10])
        for i,k in enumerate(NEU):
            if l<k: return h2(t['ramp'][i])
    if 40<=h<=55: return h2(t['ai'] if l<.2 else t['acc'] if l<.66 else t['acc2'])
    if 235<=h<=275 and rgb!=h2('#141567'):
        return h2(t['vioi'] if l<.2 and not prop.startswith('background') else t['viobg'] if l<.4 else t['vio'])
    if 120<=h<=165: return h2(t['g'])
    if h<=20 or h>=340: return h2(t['r']) if l>.45 else None
    return None
def conv(t):
    def one(prop,val):
        sh=prop in('box-shadow','filter','text-shadow') or prop in('--shadow','--btn-sh') or 'drop-shadow' in val
        def f(m):
            a=m.group(0)
            if a[0]=='#':
                n=mp(h2(a),t,prop)
                return a if n is None else '#%02x%02x%02x'%tuple(n)
            p=[x.strip() for x in a[a.index('(')+1:-1].split(',')]
            if len(p)<3: return a
            rgb=[int(float(x)) for x in p[:3]]; al=float(p[3]) if len(p)>3 else 1
            if t['light'] and (sh or rgb==[0,0,0]) and max(rgb)<60: return 'rgba(16,24,28,%.3g)'%(al*(.26 if sh else .55))
            if max(rgb)<60 and sh: return a
            n=mp(rgb,t,prop); 
            if n is None: return a
            if t['light'] and min(rgb)>240: al=min(1,al*1.15)
            return 'rgba(%d,%d,%d,%.3g)'%(*n,al)
        return prop+':'+re.sub(r'#[0-9a-fA-F]{3,8}\b(?!\))|rgba?\([^()]*\)',f,val)
    o=re.sub(r'([\w-]+)\s*:\s*([^;{}]+)(?=[;}])',lambda m:one(m.group(1),m.group(2)) if 'url(' not in m.group(2) else m.group(0),css)
    o=o.replace("--disp:Poppins,Manrope,system-ui,sans-serif","--disp:"+t['disp'])
    o=re.sub(r"(?<!')\bManrope,system-ui,(?:-apple-system,Segoe UI,Roboto,)?sans-serif",t['body'],o)
    return o
F='''@font-face{font-family:'DA %s';src:url(%s) format('woff2');font-weight:%s;font-stretch:50%% 150%%;font-display:swap}\n'''
fonts={1:F%('Anybody','anybody.woff2','100 900'),2:F%('Gabarito','gabarito.woff2','400 900')+F%('Onest','onest.woff2','100 900'),3:F%('Schibsted','schibsted.woff2','400 900')}
for k,t in T.items():
    ex=open('/home/claude/wishlist-collectible/.github/da-src/x%d.css'%k).read()
    open(R+'da/%d.css'%k,'w').write('/* Essai de direction artistique %d : généré depuis index.html */\n'%k+fonts[k]+conv(t)+'\n/* ---- propre à la direction ---- */\n'+ex)
