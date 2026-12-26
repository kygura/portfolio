# Regenerates the six drawn pages. Run from the repo root; needs node.
import json,re,html,sys
H=open('ink-design/tools/head.txt').read()
O='ink-design/'
def page(name,ink,title,css,body,js=''):
    t=H.replace('INK',ink).replace('TITLE',title)
    open(O+name+'.html','w').write(t+f'<style>{css}</style></head>\n<body data-page="{ {"essay":"writings"}.get(name,name)}">\n{body}\n<script src="shell.js"></script>\n'+(f'<script>{{{js}}}</script>\n' if js else '')+'</body></html>\n')
e=html.escape
arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h15v15h-5V11.600L6.500 21 3 17.500 12.400 8H6z" fill="currentColor"/></svg>'

# ---------- home
page('home','red','nca.ink, home','''
.hero{position:relative;height:calc(100svh - 69px);min-height:560px;overflow:hidden;--x:36%;--lean:15vh}
.hero .side{position:absolute;inset:0}
.hero .pic{position:absolute;inset:0;clip-path:polygon(calc(var(--x) + var(--lean)) 0,100% 0,100% 100%,var(--x) 100%)}
.hero .slit{position:absolute;inset:0;background:var(--ground);clip-path:polygon(calc(var(--x) + var(--lean) - var(--gap)) 0,100% 0,100% 100%,calc(var(--x) - var(--gap)) 100%)}
.hero .pic img{left:24%;width:76%;object-position:var(--pos,50% 50%)}
.name{position:absolute;left:calc(var(--gutter) - .04em);bottom:.02em;font:400 15.9vw/.92 var(--display);letter-spacing:-.05em;white-space:nowrap}
.pic .name{color:var(--white)}
.hero .say{position:absolute;left:var(--gutter);top:clamp(28px,5vh,60px);width:min(27vw,390px)}
.hero .ca{position:absolute;right:var(--gutter);top:clamp(18px,3vh,40px);font:400 clamp(70px,10vw,160px)/.8 var(--tall);color:var(--white)}
.scene{position:absolute;left:var(--gutter);top:calc(clamp(28px,5vh,60px) + clamp(170px,22vh,220px));display:flex;gap:6px;align-items:center;font-weight:900}.scene span{padding-left:12px;line-height:1.25}.scene small{display:block;font-size:15px;font-weight:700}
.intro{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:28px 6vw;align-items:end;padding-block:clamp(64px,9vw,140px) clamp(40px,5vw,76px)}
.routes{padding-bottom:var(--gap)}.routes .panel{height:clamp(340px,42vw,620px)}.routes .panel:nth-child(1){flex-grow:1.35}.routes .panel:nth-child(3){flex-grow:.72}
.routes b{display:block;font:400 clamp(26px,3vw,46px)/1 var(--display);letter-spacing:-.02em}.routes small{display:block;font-size:16px;font-weight:700;margin-top:6px}
@media(max-width:760px){
.hero{height:calc(100svh - 106px);min-height:520px}
.hero .side{bottom:auto;height:47%}
.hero .pic{clip-path:polygon(0 calc(34% + 60px),100% 34%,100% 100%,0 100%)}.hero .slit{clip-path:polygon(0 calc(34% + 60px - var(--gap)),100% calc(34% - var(--gap)),100% 100%,0 100%)}
.hero .say{width:auto;right:18px;top:22px}.hero .say p{font-size:20px}
.scene{top:auto;bottom:calc(15.500vw + 14px);z-index:2;color:var(--white)}:root[data-theme=night] .scene .sq{background:var(--black);color:var(--spot)}.hero .ca{top:calc(34% + 26px);right:18px;font-size:64px}
.name{bottom:.06em;left:14px;font-size:16.2vw}.hero .pic img{left:0;width:100%;top:34%;height:66%}.side .name{display:none}
.intro{grid-template-columns:1fr}
.routes .panels{flex-direction:column}.routes .panel{height:270px;flex:none!important;margin:calc(var(--gap) - 44px) 0 0;clip-path:polygon(0 44px,100% 0,100% calc(100% - 44px),0 100%)}.routes .panel:first-child{margin-top:0;clip-path:polygon(0 0,100% 0,100% calc(100% - 44px),0 100%)}.routes .panel:last-child{clip-path:polygon(0 44px,100% 0,100% 100%,0 100%)}
.routes .panel .tag{padding:14px 26px 16px 18px;margin-bottom:22px}
}
''','''<main>
<header class="hero" id="hero">
  <div class="side field"><p class="name" aria-hidden="true">NICOLAS</p></div>
  <div class="slit"></div>
  <div class="pic print wipe" id="pic"><img id="art" src="img/orb.webp" alt=""><p class="ca" aria-hidden="true">C.A</p><p class="name" aria-hidden="true"><span class="slam" style="display:inline-block">NICOLAS</span></p></div>
  <h1 class="sr">Nicolas</h1>
  <div class="say" id="say"><p class="t-lede">Software ventures &amp; craft: agentic systems, markets and the open web.</p></div>
  <div class="scene field-c"><button class="sq" type="button" id="prev" aria-label="Previous scene"></button><button class="sq" type="button" id="next" aria-label="Next scene"></button><span><small id="no">10/11</small><i id="nm" style="font-style:normal">Orb</i></span></div>
</header>
<section class="wrap intro"><h2 class="t-card" style="font-size:clamp(38px,6vw,96px)">Things I build and things I think about.</h2>
<p class="t-lede">I'm Nicolás. I build software, trade markets and write essays, in Spanish, German and English. Start with whichever you came for.</p></section>
<nav class="routes" aria-label="Start here"><div class="panels">
<a class="panel" data-ink="sky" href="software.html"><img src="img/sea.webp" alt="" style="object-position:62% 50%"><span class="tag"><b>Software</b><small>projects</small></span></a>
<a class="panel" data-ink="marigold" href="writings.html"><img src="img/room.webp" alt="" style="object-position:58% 50%"><span class="tag"><b>Writings</b><small>essays</small></span></a>
<a class="panel" data-ink="paper" href="cv.html"><img src="img/drift.webp" alt="" style="object-position:66% 50%"><span class="tag"><b>CV</b><small>the formal version</small></span></a>
</div></nav></main>''','''
const S=[['orb',10,'Orb','red','44% 50%'],['room',11,'Room','marigold','50% 60%'],['sea',2,'Sea','sea','50% 40%'],['astral',3,'Astral','rose','50% 30%'],['drift',5,'Drift','sky','60% 50%'],['field',7,'Field','marigold','40% 50%'],['beach',8,'Beach','red','60% 50%'],['cliff',9,'Cliffs','sea','40% 40%']];
let i=0;const $=x=>document.getElementById(x),h=$('hero'),pic=$('pic');
$('prev').innerHTML=ICON.l;$('next').innerHTML=ICON.r;
const go=d=>{i=(i+d+S.length)%S.length;const [f,n,t,c,p]=S[i];$('art').src='img/'+f+'.webp';$('art').style.objectPosition=p;$('no').textContent=String(n).padStart(2,'0')+'/11';$('nm').textContent=t;document.documentElement.dataset.ink=c;if(d){pic.classList.remove('wipe');void pic.offsetWidth;pic.classList.add('wipe')}};
$('prev').onclick=()=>go(-1);$('next').onclick=()=>go(1);go(0);
''')

# ---------- writings
C=json.load(open('ink-design/tools/writings.json'))
INK=['red','marigold','sky','rose','sea']
def size(m): return 'a' if m>=10 else 'b' if m>=5 else 'c'
def row(c,x):
    t,m,ex=x; ex=re.sub(r'\s+',' ',ex); ex=ex if len(ex)<150 else ex[:ex.rfind(' ',0,130)].rstrip('.,:; ')+'…'
    href='essay.html' if t=='To Seek Higher Things' else '#'
    idx=' <small>Index of the cluster</small>' if t.lower().replace(' ','-')==c['i'] else ''
    return f'<li><a class="{size(m)}" href="{href}"><h3>{e(t)}</h3><span class="m"><i style="width:{m*5}px"></i>{m} min</span><p>{idx}{e(ex)}</p></a></li>'
bands=''.join(f'''<section class="cl field" data-ink="{INK[k]}"><div class="wrap in"><header><span class="num t-tall" aria-hidden="true">{c['r']}</span><h2 class="t-head">{e(c['n'])}</h2><p class="t-fact">{len(c['e'])} essays, {sum(x[1] for x in c['e'])} min</p><p class="th">{e(c['h'])}</p></header><ol>{''.join(row(c,x) for x in c['e'])}</ol></div></section>''' for k,c in enumerate(C))
page('writings','marigold','nca.ink, writings','''
.top{position:relative;padding-block:clamp(40px,7vw,110px) clamp(30px,4vw,56px)}
.top .t-lede{margin-top:clamp(18px,2.400vw,34px);max-width:26em}.fa{display:flex;flex-wrap:wrap;gap:6px 32px;margin-top:22px}
.note{display:flex;gap:24px 60px;align-items:center;justify-content:space-between;padding-block:0 clamp(34px,4vw,56px)}.note p{max-width:46em;color:var(--quiet);font-size:16px}
.cl{position:relative;margin-top:calc(var(--gap) - var(--cut));clip-path:polygon(0 var(--cut),100% 0,100% calc(100% - var(--cut)),0 100%);padding-block:calc(var(--cut) + clamp(36px,5vw,72px)) calc(var(--cut) + clamp(36px,5vw,72px))}
.cl:first-of-type{margin-top:0}
.in{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.5fr);gap:36px 6vw}
.num{display:block;font-size:clamp(150px,21vw,340px);margin-bottom:.12em}.cl header p{margin-top:12px}.cl .th{font:400 18px/1.55 var(--read);max-width:28em}
.cl li a{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 24px;align-items:baseline;padding:18px 16px 20px;margin-inline:-16px;border-top:var(--line) solid;text-decoration:none}
.cl li a:hover{background:var(--black);color:var(--spot)}:root[data-theme=night] .cl li a:hover{background:var(--spot);color:var(--black)}
.cl h3{font:400 24px/1.1 var(--display);letter-spacing:-.02em;text-wrap:balance}.cl .a h3{font-size:clamp(34px,4.300vw,64px)}.cl .b h3{font-size:clamp(27px,2.900vw,42px)}
.cl li p{grid-column:1/-1;max-width:40em;font-size:16.5px;line-height:1.5}.cl li small{font-size:inherit;font-weight:900;margin-right:.4em}.cl li small::after{content:"."}
.m{display:flex;align-items:center;gap:10px;font-weight:900;font-size:15px;white-space:nowrap}.m i{height:12px;background:currentColor}
:root[data-theme=night] .cl li p,:root[data-theme=night] .cl .th{color:var(--ink)}:root[data-theme=night] .cl li a:hover p{color:var(--black)}
@media(max-width:760px){.in{grid-template-columns:1fr}.num{font-size:170px}.note{flex-direction:column;align-items:flex-start}.cl li p{display:none}.cl li p:has(small){display:none}.m i{display:none}}
''',f'''<main><header class="wrap top"><h1 class="t-title">Writings</h1><p class="t-lede">Thoughts on the arts, engineering, the esoteric and the existential.</p><p class="fa t-fact"><span>31 entries</span><span>5 clusters</span><span>189 min of reading</span></p></header>
<div class="wrap note"><p>Clusters and topics are assigned by a language model. Keywords set on an essay in Notion count as topics too. The essays are written by the author.</p><button class="btn" type="button">Open map</button></div>
{bands}</main>''')

# ---------- essay
md=open('content/writings/to-seek-higher-things.md').read().split('---\n',2)[2]
def inl(t): return re.sub(r'_(.+?)_',r'<em>\1</em>',e(t,quote=False))
art=''.join('<hr class="bar">' if b.strip()=='---' else f'<p>{inl(b.strip())}</p>' for b in md.strip().split('\n\n') if b.strip())
link=[('Outsmarting the Collective Greed of Humanity','mastery, leverage','red'),('On the Ego','agency, mastery','red'),('The Design Question','leverage, agency','sky'),('Add What Is Specifically Your Own','agency, mastery','rose')]
page('essay','marigold','To Seek Higher Things','''
.card{position:relative;overflow:hidden;display:flex;flex-direction:column;min-height:min(74vh,760px);padding-block:26px calc(var(--cut) + clamp(24px,4vw,56px));clip-path:polygon(0 0,100% 0,100% calc(100% - var(--cut)),0 100%)}
.card .row{display:flex;gap:26px;align-items:center;position:relative}
.back{font-weight:900;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:5px;min-height:44px;display:flex;align-items:center}
.card .n{position:absolute;right:calc(var(--gutter)*.6);top:-.06em;font-size:min(92vh,68vw);line-height:.86;color:var(--on-field)}
.card h1{position:relative;margin-top:14px;max-width:7.200em}
.card .eb{position:relative;margin-top:auto;padding-top:60px;font-weight:900;font-size:17px;display:flex;gap:22px}
.card .two{position:absolute;inset:0;display:flex;justify-content:flex-end;gap:clamp(14px,3vw,46px);padding-right:var(--gutter)}.card .two i{width:clamp(34px,8.500vw,130px);background:var(--on-field);height:62%}
article{padding:clamp(40px,5vw,72px) var(--gutter) clamp(60px,8vw,120px)}
.more{padding-block:clamp(48px,6vw,90px)}.more h2{margin-bottom:10px}.more p{max-width:44em;color:var(--quiet)}
.more ul{margin-top:28px;border-bottom:var(--line) solid}.more a{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:20px;align-items:center;padding:18px 0;border-top:var(--line) solid var(--ink);text-decoration:none}.more a:hover{background:var(--spot);color:var(--black)}.more i{width:34px;height:34px;background:var(--spot)}.more a span:last-child{font-weight:700;font-size:15px}
@media(max-width:600px){.card{min-height:470px}.more a span:last-child{grid-column:2}.more a{gap:4px 16px}}
''',f'''<main><header class="card field wrap"><div class="two" aria-hidden="true"><i></i><i></i></div>
<div class="row"><a class="back" href="writings.html">Writings</a><button class="back" type="button">Translate</button></div>
<p class="eb"><a href="writings.html" style="text-decoration-thickness:3px;text-underline-offset:5px">Faith Without Altars</a><span>3 min read</span></p><h1 class="t-card">To Seek Higher Things</h1></header>
<article><div class="read">{art}</div></article>
<nav class="more wrap" aria-label="Linked essays"><h2 class="t-head">Linked essays</h2><p>Essays that share a topic with this one. Topics come from the Notion keywords and from a language model.</p><ul>{''.join(f'<li><a href="#" data-ink="{c}"><i></i><span class="t-item">{e(t)}</span><span>{w}</span></a></li>' for t,w,c in link)}</ul></nav></main>''')

# ---------- software
def tree(rows): return '<ul class="tree">'+''.join(f'<li{" class=in" if n.startswith(" ") else ""}><span>{e(n.strip())}</span><span>{s}</span></li>' for n,s in rows)+'</ul>'
R=[('lexis-editorial','0 stars','TypeScript','pushed last month','Lexis is a full-stack editorial rewriting app for prose. You paste text, choose a model, and receive a streamed rewrite designed to preserve meaning while improving rhythm, imagery, and style.','lexis',1),
('iceberg','0 stars','JavaScript','pushed last month','Name a research topic and get an iceberg chart: seven levels from common knowledge down to contested claims, with 60 to 80 entries in a full dive, built from live web search, with every entry citing its sources. Images and video live with the entries they show:','iceberg',1),
('vessel','0 stars','TypeScript','pushed 2 months ago','A terminal coding agent that carries your existing coding agents and routes each task to the best CLI/model combo.',[('src/','244 KB'),(' adapters/','87 KB'),(' tui/','62 KB'),(' routing/','30 KB'),(' core/','19 KB'),(' run.ts','15 KB'),(' run.test.ts','14 KB'),('SPEC.md','11 KB'),('DESIGN.md','10 KB')],0),
('atlas','0 stars','TypeScript','pushed last month','',[('data/','193 KB'),(' trips/','55 KB'),('src/','95 KB'),(' cli/','43 KB'),(' ingestion/','11 KB'),(' dashboard/','9.3 KB'),(' scoring/','7.4 KB'),('tests/','58 KB'),('CLAUDE.md','40 KB')],0),
('hyperion','2 stars','Go','pushed 3 months ago','Autonomous trading operator on Hyperliquid. Agents state a mandate in plain language — "reach 60/40 ETH–stablecoin, 90 days, max 8% drawdown" — and the system watches, reasons, and executes.',[('dashboard/','845 KB'),(' src/','606 KB'),(' public/','231 KB'),('backend/','839 KB'),(' internal/','714 KB'),(' src/','78 KB'),('tui/','297 KB'),('docs/','285 KB'),('README.md','12 KB')],0)]
def repo(r,i):
    n,s,l,p,d,v,live=r
    pic=f'<div class="print photo pv"><img src="img/{v}.jpg" alt="Preview of {n}"></div>' if live else f'<div class="pv tr">{tree(v)}</div>'
    b=(f'<a class="btn" href="#">Visit site {arrow}</a>' if live else '<a class="btn" href="#">Talk to the codebase</a>')+'<a class="btn line" href="#">Source</a>'
    return f'<article class="rp">{pic}<div class="tx"><h2>{n}</h2><p class="fa t-fact"><span>{s}</span><span>{l}</span><span>{p}</span></p>'+(f'<p class="d">{e(d)}</p>' if d else '')+f'<p class="bs">{b}</p></div></article>'
page('software','sky','nca.ink, software','''
.top{padding-block:clamp(40px,7vw,110px) clamp(26px,3vw,44px)}.top .t-lede{margin-top:clamp(16px,2vw,30px)}.fa{display:flex;flex-wrap:wrap;gap:6px 26px;margin-top:14px}
.lead{position:relative;padding-top:0}
.lead .print{height:clamp(300px,54vw,820px);clip-path:polygon(0 var(--cut),100% 0,100% calc(100% - var(--cut)),0 100%)}.lead .print img{object-position:50% 34%}
.lead h2{position:relative;z-index:1;margin-top:-.12em;font-size:clamp(54px,16.200vw,260px);line-height:.86;letter-spacing:-.045em;color:var(--on-field);padding-left:calc(var(--gutter) - .04em)}
.lead .tx{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px 6vw;padding-block:clamp(26px,3vw,44px) clamp(48px,6vw,90px);align-items:end}.lead .d{font:700 clamp(18px,1.600vw,23px)/1.45 var(--ui)}
.bs{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}
.rp{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);margin-top:var(--gap);min-height:clamp(360px,36vw,560px)}
.rp .pv{position:relative;min-height:320px;clip-path:polygon(0 0,100% 0,calc(100% - var(--cut)) 100%,0 100%)}.rp .pv img{object-position:0 0}
.rp:nth-of-type(odd) .pv{order:2;clip-path:polygon(var(--cut) 0,100% 0,100% 100%,0 100%)}
.rp .tr{background:var(--black);padding:clamp(24px,3.400vw,54px) calc(var(--cut) + 24px) 30px var(--gutter);display:flex;align-items:center}.rp:nth-of-type(odd) .tr{padding:30px var(--gutter) 30px calc(var(--cut) + 30px)}.rp .tr ul{width:100%}
:root[data-theme=night] .rp .tr{background:#1b1b18}:root[data-theme=night] .tree{background:none}
.rp .tx{padding:clamp(28px,3.400vw,56px) var(--gutter);display:flex;flex-direction:column;justify-content:center}.rp h2{font:400 clamp(34px,4.400vw,70px)/.98 var(--display);letter-spacing:-.035em;overflow-wrap:anywhere}.rp .d{margin-top:16px;max-width:36em}
.end{height:clamp(40px,5vw,80px)}
@media(max-width:760px){.lead .tx,.rp{grid-template-columns:1fr}.rp .pv,.rp:nth-of-type(odd) .pv{order:0;min-height:0;height:270px;clip-path:polygon(0 0,100% 0,100% calc(100% - 34px),0 100%)}.rp .pv.tr,.rp:nth-of-type(odd) .pv.tr{height:auto;padding:26px 18px 60px}.rp .tx{padding-block:20px 44px}.lead h2{margin-top:-.1em}}
''',f'''<main><header class="field wrap top"><h1 class="t-title">Software</h1><p class="t-lede">Things I've built, live from GitHub.</p><p class="fa t-fact"><a href="https://github.com/kygura">github.com/kygura</a><span>synced just now</span></p></header>
<article class="lead field"><div class="print"><img src="img/meridian.webp" alt="Preview of meridian: a globe"></div><h2 class="t-title">meridian</h2><div class="tx wrap"><p class="d">A personal travel planner on a world map. Plan trips as routes between cities, see when each place is at its best, book test flights, keep a journal of past travel, and find new places that match trips you liked.</p><div><p class="fa t-fact" style="margin-top:0"><span>1 star</span><span>TypeScript</span><span>pushed 2 weeks ago</span></p><p class="bs"><a class="btn" href="#">Visit site {arrow}</a><a class="btn line" href="#">Source</a></p></div></div></article>
{''.join(repo(r,i) for i,r in enumerate(R))}<div class="end"></div></main>''')

# ---------- artifacts
sl=''.join(f'<i class="wipe b{min(i,4)}" style="background-image:url(img/w{i}.webp)"></i>' for i in range(7))
page('artifacts','rose','nca.ink, artifacts','''
.top{padding-block:clamp(40px,7vw,110px) clamp(60px,8vw,130px)}.top .t-lede{margin-top:clamp(16px,2vw,30px)}
.wall{position:relative;overflow:hidden;display:flex;height:clamp(330px,56vw,800px);margin-top:calc(var(--cut)*-.9);text-decoration:none;background:var(--ground)}
.wall i{position:relative;flex:1 1 0;background:50% 50%/cover;margin-left:calc(var(--gap) - var(--cut));clip-path:polygon(var(--cut) 0,100% 0,calc(100% - var(--cut)) 100%,0 100%)}
.wall i:first-child{margin-left:calc(var(--cut)*-1)}.wall i:last-child{margin-right:calc(var(--cut)*-1)}
.wall:hover i{flex-grow:1}.wall i:hover{flex-grow:1.900}
.about{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:22px 6vw;padding-block:clamp(34px,4.500vw,70px) clamp(56px,8vw,120px);align-items:end}.fa{display:flex;flex-wrap:wrap;gap:6px 26px;margin:0 0 14px}.about .btn{margin-top:22px}
@media(max-width:760px){.about{grid-template-columns:1fr}.wall{height:300px}}
''',f'''<main><header class="field wrap top"><h1 class="t-title">Artifacts</h1><p class="t-lede">A collection of digital objects and experiments.</p></header>
<article><a class="wall" href="https://www.nca.ink/artifacts/earths-beautiful-places/" aria-label="Open Earth's beautiful places">{sl}</a>
<div class="wrap about"><h2 class="t-card">Earth's beautiful places</h2><div><p class="fa t-fact"><span>Atlas</span><span>36 places</span><span>Proof of concept</span></p><p>Thirty wild places and six cities, each with its own printed poster. Move around a relief map of the world and turn the dial to see what is in season.</p><a class="btn" href="https://www.nca.ink/artifacts/earths-beautiful-places/">Open {arrow}</a></div></div></article></main>''')

# ---------- cv
ts=open('content/cv.ts').read()
obj=ts[ts.index('export const cv: Cv = ')+22:].rstrip().rstrip(';')
cvjs='const cv='+obj+';process.stdout.write(JSON.stringify(cv))'
import subprocess
cv=json.loads(subprocess.run(['node','-e',cvjs],capture_output=True,text=True,check=True).stdout); k=cv['contact']
sec=lambda t,b:f'<section><h2>{t}</h2><div>{b}</div></section>'
page('cv','paper','nca.ink, CV','''
main{max-width:1180px;margin:0 auto;padding:clamp(36px,5vw,76px) var(--gutter) clamp(56px,7vw,110px)}
h1{font:400 clamp(38px,6.200vw,88px)/1 var(--display);letter-spacing:-.035em}.hl{margin-top:16px;font-weight:700;font-size:clamp(18px,1.500vw,21px)}
.ct{display:flex;flex-wrap:wrap;gap:12px 30px;align-items:center;margin-top:24px}.ct .btn{margin-left:auto}.ct a:not(.btn){text-underline-offset:4px}
section{display:grid;grid-template-columns:minmax(0,220px) minmax(0,1fr);gap:14px 40px;border-top:var(--line) solid;padding:22px 0 44px}section:first-of-type{margin-top:36px}
section h2{font:400 22px/1.200 var(--display);letter-spacing:-.01em}section>div>p,.it p{max-width:42em}.it+.it{margin-top:28px}.it h3{font:900 20px/1.300 var(--ui)}.it .w{font-weight:700;color:var(--quiet);font-size:16px}.it p+p{margin-top:8px}
.kv{display:grid;grid-template-columns:minmax(0,150px) minmax(0,1fr);gap:8px 24px}.kv dt{font-weight:900}
:root[data-theme=night]{--spot:var(--white)}
@media(max-width:760px){section{grid-template-columns:1fr}.ct .btn{margin-left:0}.kv{grid-template-columns:1fr;gap:0}.kv dd{margin-bottom:12px}}
''',f'''<main><h1>Curriculum Vitae</h1><p class="hl">{k['name']}. {k['headline']}</p>
<div class="ct"><span>{k['location']}</span><a href="mailto:{k['email']}">{k['email']}</a><a href="https://nca.ink">{k['website']}</a><a href="https://github.com/kygura">{k['github']}</a><a class="btn" href="#">Download PDF</a></div>
{sec('About',f"<p>{e(cv['summary'])}</p>")}
{sec('Projects',''.join(f"<div class=it><h3>{e(p['title'])}</h3><p class=w>{e(p['tech'])}</p><p>{e(p['description'])}</p></div>" for p in cv['projects']))}
{sec('Skills','<dl class=kv>'+''.join(f"<dt>{e(a)}</dt><dd>{e(', '.join(b))}</dd>" for a,b in cv['skills'].items())+'</dl>')}
{sec('Experience',''.join(f"<div class=it><h3>{e(p['role'])}</h3><p class=w>{e(p['period'])}, {e(p['place'])}</p>{''.join(f'<p>{e(q)}</p>' for q in p['points'])}</div>" for p in cv['experience']))}
{sec('Languages','<dl class=kv>'+''.join(f"<dt>{e(a['name'])}</dt><dd>{e(a['proficiency'])}</dd>" for a in cv['languages'])+'</dl>')}
{sec('Education',''.join(f"<div class=it><h3>{e(p['degree'])}</h3><p class=w>{e(p['period'])}, {e(p['institution'])}</p>{'<p>'+e(p['description'])+'</p>' if p['description'] else ''}</div>" for p in cv['education']))}
</main>''')
