'use strict';
{
const $=i=>document.getElementById(i),all$=q=>document.querySelectorAll(q);
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const T=window.WORDS,ART='https://fr.wikipedia.org/wiki/';
const RAP=window.RAP.map(c=>({...c,rap:1,d:`${c.from} · ${c.shot}`,url:ART+encodeURIComponent(c.t.replace(/ /g,'_'))}));
const RID=Object.fromEntries(RAP.map(c=>[c.id,c])),SHOWN=window.SAMPLES.map(c=>RID[c]||c);
const POOL=Object.fromEntries(Object.entries(window.POOL).map(([r,v])=>[r,v.split('|')]));

/* ---------- rules ---------- */
const EVERY=600000,CAP=10,PRICE=150,HP=20000;
const W1=[52,28,13,5,1.7,.3],W5=[0,0,72,20,6.5,1.5];      /* % for each rarity: four cards, then the last one */
const RAPS=.15;      /* share of the cards that come from the French rap set */
const SCRAP=[0,1,3,10,35,110,320],WORTH=[0,8,20,60,180,550,1600];
const COL=['','#d5d7dc','#5fe39b','#5b8cff','#b06bff','#ff5a36','#ffe08a'];
const GOALS={pack1:[()=>s.opened,1,20],pack50:[()=>s.opened,50,150],pack300:[()=>s.opened,300,600],c50:[()=>owned().length,50,100],c250:[()=>owned().length,250,400],leg:[()=>owned().filter(c=>c.r===6).length,1,150],win5:[()=>s.wins,5,100],win25:[()=>s.wins,25,300],bid:[()=>s.bids,1,50],rap:[()=>RAP.filter(c=>s.own[c.id]).length,RAP.length,1000]};

/* ---------- saved game ---------- */
const KEY='solvn-wiki-v1';
const fresh=()=>({v:2,packs:CAP,last:Date.now(),louiz:0,opened:0,wins:0,bids:0,own:{},cards:{},lots:[],sales:[],day:'',duels:0,goals:[],codes:[],lang:'',mute:false});
let s=fresh();
try{const o=JSON.parse(localStorage.getItem(KEY));
  if(o&&o.v===2)Object.assign(s,o);
  else{const p=JSON.parse(localStorage.getItem('solvn-rap-v1'));if(p&&p.own){for(const [k,n] of Object.entries(p.own))if(RID[k])s.own[k]={n,at:Date.now()};s.louiz=p.louiz||0;s.opened=p.opened||0;s.lang=p.lang||'';s.mute=!!p.mute}}
}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch{}};
const get=id=>RID[id]||s.cards[id];
const owned=()=>Object.keys(s.own).map(get).filter(Boolean);
const add=c=>{const o=s.own[c.id];if(!c.rap)s.cards[c.id]=c;if(o){o.n++;return o.n}s.own[c.id]={n:1,at:Date.now(),new:1};return 1};
const drop=(id,k=1)=>{const o=s.own[id];if(!o)return;o.n-=k;if(o.n<=0){delete s.own[id];delete s.cards[id]}};
let lang=T[s.lang]?s.lang:(T[(navigator.language||'').slice(0,2)]?navigator.language.slice(0,2):'fr');
const t=(k,...a)=>{const v=T[lang][k];return typeof v==='function'?v(...a):v};
const R=r=>T[lang].R[r-1];
const num=n=>Math.round(n).toLocaleString(lang==='en'?'en':'fr').replace(/\u202f/g,'\u00a0');
const ltr=x=>`<bdi dir="ltr">${x}</bdi>`;
const mmss=ms=>{const x=Math.max(0,Math.ceil(ms/1000));return Math.floor(x/60)+':'+String(x%60).padStart(2,'0')};
function regen(){const n=Date.now();if(s.packs>=CAP||s.last>n){s.last=n;return}
  const k=Math.floor((n-s.last)/EVERY);if(k>0){s.packs=Math.min(CAP,s.packs+k);s.last=s.packs>=CAP?n:s.last+k*EVERY;save()}}

/* ---------- chance ---------- */
const rnd=()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/4294967296};
const any=a=>a[Math.floor(rnd()*a.length)];
const pick=w=>{let x=rnd()*w.reduce((a,b)=>a+b,0);for(let i=0;i<w.length;i++){x-=w[i];if(x<0)return i+1}return w.length-w.slice().reverse().findIndex(v=>v>0)};
const some=(a,n)=>{const o=new Set;while(o.size<Math.min(n,a.length))o.add(any(a));return [...o]};
const mixed=a=>a.map(v=>[rnd(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);

/* ---------- Wikipedia ---------- */
const BAD=/porno|\bsexe|sexuel|érotique|hentai|pénis|vagin|vulve|clitoris|fellation|sodomi|masturb|éjacul|orgasm|prostitu|pédoph|pédocrim|\bviol(eur|s)?\b|tueu(r|se)|meurtri|assassin|terroris|nazi|génocid|shoah|holocaust|cannibal|suicid|esclavag|criminel/i;
const DULL=/^page d'homonymie|homonymie de Wikim/i,MAP=/\.svg|\.gif|\.pdf|\.tiff?|\bmap\b|location|locator|carte_|karte|blason|coat|flag|drapeau|logo|icon/i;
const wiki=async p=>{const c=new AbortController,k=setTimeout(()=>c.abort(),15000);
  try{const r=await fetch('https://fr.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...p}),{signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(j.error)throw Error(j.error.code);return j.query||{}}finally{clearTimeout(k)}};
const readers=p=>p.pageviews?Object.values(p.pageviews).reduce((a,b)=>a+(b||0),0):null;
async function details(titles){
  const j=await wiki({titles:titles.join('|'),redirects:'1',prop:'info|description|pageimages|extracts|langlinkscount|categories|pageviews',piprop:'thumbnail|name',pithumbsize:'500',pilicense:'free',pilimit:'50',exintro:'1',explaintext:'1',exsentences:'2',exlimit:'20',clcategories:'Catégorie:Article de qualité|Catégorie:Bon article',cllimit:'50',pvipdays:'30'});
  const to={},by={};for(const m of [...(j.normalized||[]),...(j.redirects||[])])to[m.from]=m.to;
  for(const p of j.pages||[])by[p.title]=p;
  return {pages:j.pages||[],find:x=>{for(let i=0;to[x]&&i<4;i++)x=to[x];return by[x]}};
}
const fine=p=>p&&!p.missing&&p.thumbnail&&!/^(Listes? |\d+$)/.test(p.title)&&!DULL.test(p.description||'')&&!BAD.test(p.title+' '+(p.description||'')+' '+(p.extract||''));
function toCard(p,r){
  const q=(p.categories||[]).map(c=>c.title).join(),w=p.thumbnail,L=Math.log;
  return {id:'w'+p.pageid,name:p.title.replace(/ \([^)]*\)$/,''),t:p.title,r,d:p.description||'',x:(p.extract||'').replace(/\s+/g,' ').replace(/ ?\[[^\]]*\]/g,'').replace(/^(.{0,280}\S)\s.*$/,(m,a)=>m.length>300?a+'…':m),v:readers(p),
    atk:1000+Math.round(850*clamp(L(p.length/1500)/L(200)))*10,def:2000+Math.round(600*clamp(L(1+(p.langlinkscount||0))/L(200)))*10+(/qualité/.test(q)?1500:/Bon/.test(q)?900:0),
    img:w.source.split('?')[0],fit:/\.svg|logo|wordmark/i.test(p.pageimage)?1:0,tall:w.height>w.width*1.15?1:0,file:p.pageimage,url:ART+encodeURIComponent(p.title.replace(/ /g,'_'))};
}
async function credits(list){
  const j=await wiki({titles:list.map(c=>'Fichier:'+c.file).join('|'),prop:'imageinfo',iiprop:'extmetadata|url',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl'}),by={};
  for(const p of j.pages||[])by[p.title.replace(/^[^:]+:/,'').replace(/_/g,' ')]=p.imageinfo?.[0];
  for(const c of list){const i=by[c.file.replace(/_/g,' ')],m=i?.extmetadata||{};
    c.by=(new DOMParser().parseFromString(m.Artist?.value||'','text/html').body.textContent||'').replace(/\s+/g,' ').trim().slice(0,70);
    c.lic=m.LicenseShortName?.value||'';c.licUrl=/^https?:/.test(m.LicenseUrl?.value||'')?m.LicenseUrl.value:'';c.src=i?.descriptionurl||'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(c.file);delete c.file}
  return list;
}
/* Articles drawn at random: few readers makes a common card, a few more an uncommon one. */
const bin={1:[],2:[],3:[]};
async function drawRandom(){
  const j=await wiki({generator:'random',grnnamespace:'0',grnlimit:'50',prop:'info|description|pageimages',piprop:'thumbnail|name',pithumbsize:'500',pilicense:'free',pilimit:'50'});
  const ok=(j.pages||[]).filter(p=>fine(p)&&!MAP.test(p.pageimage)&&p.length>1800).slice(0,7);if(!ok.length)return;
  for(const p of (await details(ok.map(p=>p.title))).pages){const v=readers(p);if(v!==null&&fine(p)){const r=v>=1000?3:v>=60?2:1;bin[r].push(toCard(p,r))}}
}
async function wikiCards(rs){
  if(!rs.length)return[];
  let big=rs.filter(r=>r>=3);const out=[];
  const seen=c=>out.some(o=>o.id===c.id);
  /* some articles have no free photo: ask again, always at the same rarity */
  for(let k=0;k<5&&big.length;k++){const tries=big.map(r=>({r,t:some(POOL[r],big.length>3?3:4)})),d=await details(tries.flatMap(b=>b.t)),left=[];
    for(const b of tries){const p=b.t.map(d.find).find(p=>fine(p)&&!seen({id:'w'+p.pageid}));if(p)out.push(toCard(p,b.r));else left.push(b.r)}big=left}
  const need=[1,2].map(r=>rs.filter(x=>x===r).length);
  for(let k=0;k<5&&(bin[1].length<need[0]||bin[2].length<need[1]);k++)await drawRandom();
  for(const r of [1,2])for(let k=0;k<need[r-1];k++){const c=bin[r].shift()||bin[3-r].shift();if(c)out.push(c)}
  while(out.length<rs.length){const c=bin[3].shift()||bin[2].shift()||bin[1].shift();if(c)out.push(c);else await drawRandom()}
  return (await credits(out.slice(0,rs.length))).sort((a,b)=>a.r-b.r);
}
const rolls=(n=5)=>Array.from({length:n},(_,i)=>pick(i<n-1?W1:W5));
const rapCards=rs=>{const out=[];for(const r of rs){const q=RAP.filter(c=>c.r===r&&!out.includes(c));out.push(any(q.length?q:RAP.filter(c=>!out.includes(c))))}return out.sort((a,b)=>a.r-b.r)};
const mixedCards=async rs=>{const rap=[],rest=[];for(const r of rs)(rnd()<RAPS?rap:rest).push(r);return [...await wikiCards(rest),...rapCards(rap)].sort((a,b)=>a.r-b.r)};
/* Two boosters are always prepared ahead, so opening feels instant. */
let ready=[],offline=false,again=0;
const prepare=()=>{while(ready.length<2){const p=(ready[ready.length-1]||Promise.resolve()).then(()=>mixedCards(rolls())).then(c=>{if(offline){offline=false;hero()}c.forEach(x=>{new Image().src=x.img});return c});
    p.catch(()=>{ready=ready.filter(x=>x!==p);if(!offline){offline=true;hero()}clearTimeout(again);again=setTimeout(prepare,20000)});ready.push(p)}
  return ready[0]};

/* ---------- sound: low kick and short keys ---------- */
let ac;
const audio=()=>{if(s.mute)return null;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();return ac}catch{return null}};
const note=(f,at,v,len=.5,type='triangle',to=f)=>{const a=audio();if(!a)return;const o=a.createOscillator(),g=a.createGain(),w=a.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,w);if(to!==f)o.frequency.exponentialRampToValueAtTime(to,w+len*.5);g.gain.setValueAtTime(0,w);g.gain.linearRampToValueAtTime(v,w+.008);g.gain.exponentialRampToValueAtTime(.0008,w+len);o.connect(g).connect(a.destination);o.start(w);o.stop(w+len+.05)};
const kick=at=>note(130,at,.5,.34,'sine',42);
const rip=()=>{const a=audio();if(!a)return;const n=a.sampleRate*.45|0,b=a.createBuffer(1,n,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)*(i%900<520?1:.35);const q=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();q.buffer=b;f.type='bandpass';f.frequency.setValueAtTime(1400,a.currentTime);f.frequency.linearRampToValueAtTime(5200,a.currentTime+.4);g.gain.value=.3;q.connect(f).connect(g).connect(a.destination);q.start()};
const KEYS=[220,261.6,329.6,392,440,523.3,659.3];
const chime=r=>{kick(0);if(r>=4)kick(.18);for(let i=0;i<=r;i++)note(KEYS[i],.04+i*.08,.09+r*.012,.6)};

/* ---------- drawings ---------- */
const N=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
/* line engraving, as on a banknote: three patterns, in the colour of each rarity */
const INK=['','#747986','#168048','#2450d8','#6a22d6','#b81c08','#9a5f05'],SEAL=['','#4b4f5a','#0d6639','#1a3fb4','#5a1bb0','#a80f19','#17130a'];
const trace=(n,f)=>{let d='';for(let i=0;i<=n;i++){const [x,y]=f(i/n);d+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}return `<path d="${d}"/>`};
const TAU=Math.PI*2,rose=(cx,cy,r0,r1,k,p,amp,tw)=>N(k,i=>{const R=r0+(r1-r0)*i/(k-1);return trace(p*9,u=>{const a=u*TAU,q=R*(1+amp*Math.sin(p*a+i*tw));return [cx+q*Math.cos(a),cy+q*Math.sin(a)]})});
const ENGRAVE=[()=>rose(150,232,8,118,13,9,.13,.55),()=>N(17,i=>trace(34,u=>[u*200,176+i*6.4+13*Math.sin(u*TAU*1.4+i*.32)*Math.cos(u*TAU*.5+i*.1)])),()=>rose(38,262,10,150,14,7,.16,.42)];
document.head.append(Object.assign(document.createElement('style'),{textContent:N(3,g=>{const d=ENGRAVE[g]();return N(6,i=>`.r${i+1}.g${g} .in::before{background-image:url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 280" fill="none" stroke="${INK[i+1]}" stroke-width=".9">${d}</svg>`)}")}`)})}));
/* a seal that gains points with the rarity */
const seal=r=>{const n=[0,0,8,10,12,14,18][r],m=[0,0,.05,.07,.09,.11,.15][r];let d='';for(let i=0;i<=120;i++){const a=i/120*TAU,q=44*(1-m+m*Math.cos(n*a));d+=(i?'L':'M')+(50+q*Math.sin(a)).toFixed(1)+' '+(50-q*Math.cos(a)).toFixed(1)}
  const f=r===6?'#ffd76a':'#fff';return `<svg class="seal" viewBox="0 0 100 100" aria-hidden="true"><path d="${d}Z" fill="${SEAL[r]}" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="50" r="31" fill="none" stroke="${f}" stroke-width="1.6" opacity=".75"/><text x="50" y="${T[lang].S[r-1].length>1?60:63}" text-anchor="middle" font-family="Readex Pro,Arial" font-weight="700" font-size="${T[lang].S[r-1].length>1?28:36}" fill="${f}">${T[lang].S[r-1]}</text></svg>`};
/* six small cards fanned out, one per rarity */
const fan=(x,y,k)=>N(6,i=>`<g transform="translate(${x} ${y}) rotate(${(i-2.5)*18}) scale(${k})"><rect x="-22" y="-112" width="44" height="62" rx="5" fill="${COL[i+1]}" stroke="#0c0b0d" stroke-width="2.6"/><rect x="-18" y="-108" width="36" height="33" rx="2.5" fill="#0c0b0d"/><circle cx="0" cy="-94" r="6.500" fill="${COL[i+1]}"/><path d="M-12 -75Q-12 -86 0 -86T12 -75Z" fill="${COL[i+1]}"/><path d="M-15 -67H8M-15 -60H-1" stroke="#0c0b0d" stroke-width="3.4"/></g>`);
const zig=(y,h,back)=>Array.from({length:45},(_,i)=>{const k=back?44-i:i;return `L${k*5} ${k%2?y:y+h}`}).join('');
const txt=(x,y,z,f,s2)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="League Gothic,Impact" font-size="${z}" fill="${f}">${s2}</text>`;
const packSVG=()=>`<svg viewBox="0 0 220 330" aria-hidden="true"><defs><clipPath id="bagc"><path d="M0 46H220V324H0Z"/></clipPath></defs><g class="bag"><path d="M0 46H220V326${zig(330,-4,1)}Z" fill="url(#foilW)"/><g clip-path="url(#bagc)"><g fill="none" stroke="#c1121f" stroke-width=".8" opacity=".42">${rose(110,212,24,168,15,12,.09,.4)}</g></g><path d="M34 46H50V326H34Z" fill="#fff" opacity=".6"/>${fan(110,202,1.06)}${txt(110,272,84,'#c1121f','SOLVN')}${txt(110,303,25,'#0c0b0d','5 CARTES')}</g><g class="strip"><path d="M0 4${zig(0,4)}L220 47H0Z" fill="url(#foilW)"/>${N(43,i=>`<path d="M${5+i*5} 9V34" stroke="#0c0b0d" stroke-width="1" opacity=".2"/>`)}<path d="M4 41H216" stroke="#0c0b0d" stroke-width="1.5" stroke-dasharray="4 5" opacity=".8"/></g></svg>`;
const back=()=>`<div class="card back"><div class="in"><svg viewBox="0 0 200 280" preserveAspectRatio="none" aria-hidden="true"><rect width="200" height="280" fill="#c1121f"/><g fill="none" stroke="#fff" stroke-width=".9" opacity=".38">${rose(100,140,30,176,17,12,.09,.4)}</g>${fan(100,190,1.12)}${txt(100,250,66,'#fff','SOLVN')}</svg></div></div>`;
const ico=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const size=n=>n.length>17?'l':n.length>12?'m':'';
const kin=id=>{let h=7;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return h%3};
const cardHTML=(c,o={})=>`<div class="card r${c.r} g${kin(c.id)}${o.lock?' lock':''}"><div class="in"><div class="pic">${o.lock?'<span>?</span>':`<img src="${esc(c.img)}" alt="" class="${c.fit?'fit':c.rap?'rap':c.tall?'tall':''}"${o.lazy?' loading="lazy"':''}>`}${s.own[c.id]?.f?'<em>★</em>':''}</div>${seal(c.r)}<div class="plate"><b lang="fr" class="${size(o.noName?'?':c.name)}">${o.noName?'?':esc(c.name)}</b><span class="de" lang="fr">${o.lock?t('lock'):o.noDesc?'&nbsp;':esc(c.d)}</span><div class="st"><i>${ico('atk')}${num(c.atk)}</i><i>${ico('def')}${num(c.def)}</i></div></div><i class="foil"></i></div></div>`;
const label=c=>`${esc(c.name)}, ${R(c.r)}, ${t('atk')} ${c.atk}, ${t('def')} ${c.def}`;
const slot=(c,o={})=>{const n=s.own[c.id]?.n||0;return `<button class="slot" data-id="${esc(c.id)}" aria-label="${label(c)}${o.lock?', '+t('lock'):''}">${cardHTML(c,{lazy:1,...o})}${n>1&&!o.bare?`<em>${ltr('×'+n)}</em>`:''}${s.own[c.id]?.new&&!o.bare?`<em class="new">${t('news')}</em>`:''}</button>`};
let tk;const toast=m=>{$('toast').textContent=m;$('toast').classList.add('on');clearTimeout(tk);tk=setTimeout(()=>$('toast').classList.remove('on'),4200)};
const reward=()=>{for(const [k,[f,n,g]] of Object.entries(GOALS))if(!s.goals.includes(k)&&f()>=n){s.goals.push(k);s.louiz+=g;save();toast(t('goalOk',T[lang].goal[k],g))}};

/* ---------- boosters ---------- */
const canOpen=()=>s.packs>0||s.louiz>=PRICE;
function hero(){
  regen();$('lz').textContent=num(s.louiz);
  const wait=s.packs<CAP?mmss(s.last+EVERY-Date.now()):'';
  $('left').innerHTML=s.packs?t('left',s.packs,wait):t('none',wait);
  const p=s.packs<CAP?(Date.now()-s.last)/EVERY*100:0;
  $('meter').innerHTML=N(CAP,i=>`<i style="--p:${i<s.packs?100:i===s.packs?p.toFixed(1):0}%"></i>`);
  $('ow').textContent=s.packs?t('open'):t('buy',PRICE);
  $('ow').disabled=$('pw').disabled=!canOpen();
  $('note').textContent=offline?t('off'):t('note');
}
function odds(){
  $('rates').innerHTML=`<div class="rate h"><span></span><span>${t('c14')}</span><span>${t('c5')}</span></div>`+[1,2,3,4,5,6].map(r=>`<div class="rate"><span>${R(r)} (${T[lang].S[r-1]})</span>${[W1,W5].map(w=>`<div>${ltr(w[r-1]+'%')}<div class="bar"><i style="width:${w[r-1]}%"></i></div></div>`).join('')}</div>`).join('');
  $('facts').innerHTML=t('facts').map(([a,b],i)=>`<div class="fact"><b>${['L',`<svg width="52" height="52" aria-hidden="true"><use href="#i-atk"/></svg>`,`<svg width="52" height="52" aria-hidden="true"><use href="#i-def"/></svg>`][i]}</b><p><strong>${a}.</strong> ${b}</p></div>`).join('');
}
let pull=[],at=0,ph='',run=0;
const say=(a,b='')=>{$('say').innerHTML=(a?`<b lang="fr">${a}</b>`:'')+`<span>${b}</span>`};
const hot=r=>{$('stage').style.setProperty('--rc',COL[r]||COL[1]);$('stage').classList.toggle('hot',r>=4)};
async function start(){
  regen();if(!canOpen())return;const id=++run,w=!offline;audio();
  hot(0);$('spot').className='';$('spot').innerHTML=`<button class="pack" id="tear" tabindex="-1" aria-label="${t('tear')}">${packSVG()}</button><div class="flash"></div>`;
  $('tear').onclick=main;$('skip').textContent=t('skip');$('skip').hidden=true;ph='wait';pull=[];let take;$('go').disabled=true;$('go').textContent=t('tear');say('',w?t('finding'):'');
  if(!$('stage').open)$('stage').showModal();
  if(w){$('tear').classList.add('wait');
    try{take=await prepare()}catch{if(id!==run||!$('stage').open)return;$('tear').classList.remove('wait');say('',t('fail'));$('go').textContent=t('retry');$('go').disabled=false;ph='fail';return}
    if(id!==run||!$('stage').open)return;ready.shift();$('tear').classList.remove('wait');
  }else take=rapCards(rolls());
  if(!s.packs){s.louiz-=PRICE;s.packs++}
  if(s.packs>=CAP)s.last=Date.now();
  s.packs--;s.opened++;pull=take.map(c=>({c,n:add(c)}));save();pull.forEach(o=>{new Image().src=o.c.img});
  ph='pack';$('go').disabled=false;$('skip').hidden=false;say('',t('tearHint'));$('go').focus({preventScroll:true});
  prepare();
}
function show(){
  ph='card';hot(0);const left=pull.length-at-1;
  $('spot').innerHTML=N(left,i=>`<div class="under" style="transform:translate(${(left-i)*3}px,${(left-i)*-4}px) rotate(${(left-i)*1.1}deg)">${back()}</div>`)+`<button class="flip" id="cd" tabindex="-1" aria-label="${t('turn')}"><div class="turn"><div class="face">${back()}</div><div class="face front">${cardHTML(pull[at].c)}</div></div></button>`;
  $('cd').onclick=main;say('',at?ltr(`${at+1} / 5`):t('turnHint'));$('go').textContent=t('turn');
}
const got=o=>o.n>1?t('dup',o.n):t('news');
function main(){
  if(ph==='fail')start();
  else if(ph==='pack'){ph='busy';rip();$('tear').classList.add('torn');navigator.vibrate?.(30);at=0;const id=run;setTimeout(()=>{if(ph==='busy'&&id===run)show()},RM?0:760)}
  else if(ph==='card'){ph='up';const o=pull[at];$('cd').firstElementChild.classList.add('up');chime(o.c.r);hot(o.c.r);navigator.vibrate?.(o.c.r>=4?[30,40,60]:15);
    say(esc(o.c.name),`${R(o.c.r)} · ${got(o)}`);$('go').textContent=at<4?t('next'):t('sum')}
  else if(ph==='up'){ph='busy';const id=run,go=()=>{if(ph!=='busy'||id!==run)return;at++;at<5?show():sum()};
    if(RM)go();else $('cd').animate([{transform:'none',opacity:1},{transform:'translate(-70%,-10%) rotate(-12deg)',opacity:0}],{duration:240,easing:'ease-in'}).onfinish=go}
  else if(ph==='sum')start();
}
function sum(){
  ph='sum';hot(Math.max(...pull.map(o=>o.c.r)));$('spot').className='sum';
  $('spot').innerHTML=pull.map(o=>`<figure>${cardHTML(o.c)}<figcaption>${got(o)}</figcaption></figure>`).join('');
  hero();$('say').innerHTML=`<span>${$('left').innerHTML}</span>`;$('go').textContent=s.packs||!canOpen()?t('again'):t('buy',PRICE);$('go').disabled=!canOpen();$('skip').textContent=t('mine');reward();
}
$('ow').onclick=$('pw').onclick=start;$('go').onclick=main;
$('skip').onclick=()=>{if(ph==='sum'){$('stage').close();location.hash='album'}else if(pull.length)sum()};
$('sx').onclick=()=>$('stage').close();
$('stage').addEventListener('close',()=>{if($('stage').open)return;ph='';run++;pull=[];draw();reward()});

/* ---------- album ---------- */
const view={k:'all',r:0,q:'',sort:'new',n:48};
const plain=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function album(){
  const mine=owned();$('have').textContent=t('have',num(mine.length),num(mine.reduce((a,c)=>a+s.own[c.id].n,0)));
  $('bars').className=view.r?'':'none';
  $('bars').innerHTML=[6,5,4,3,2,1].map(r=>`<button class="r${r}" data-r="${r}" aria-pressed="${view.r===r}"><b>${num(mine.filter(c=>c.r===r).length)}</b>${R(r)}</button>`).join('');
  all$('[data-k]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===view.k));
  let l=view.k==='rap'?RAP.slice():mine.filter(c=>view.k==='all'||view.k==='wiki'&&!c.rap||view.k==='fav'&&s.own[c.id].f);
  if(view.r)l=l.filter(c=>c.r===view.r);
  if(view.q){const w=plain(view.q);l=l.filter(c=>plain(c.name+' '+c.d).includes(w))}
  const o=c=>s.own[c.id],f={new:(a,b)=>(o(b)?.at||0)-(o(a)?.at||0)||b.r-a.r,rare:(a,b)=>b.r-a.r||a.name.localeCompare(b.name),atk:(a,b)=>b.atk-a.atk,def:(a,b)=>b.def-a.def,name:(a,b)=>a.name.localeCompare(b.name,'fr')}[view.sort];
  l.sort((a,b)=>(!!o(b)-!!o(a))||f(a,b));
  $('grid').innerHTML=l.slice(0,view.n).map(c=>slot(c,{lock:!o(c)})).join('')||`<p class="none">${mine.length?t('nofind'):t('empty')}</p>`;
  $('more').hidden=l.length<=view.n;
  const d=mine.reduce((a,c)=>a+(s.own[c.id].n-1)*SCRAP[c.r],0);$('dups').hidden=!d;$('dups').textContent=t('dups',num(d));
  $('goals').innerHTML=Object.entries(GOALS).map(([k,[g,n,w]])=>{const v=s.goals.includes(k);return `<li><span>${T[lang].goal[k]}</span><span${v?' class="ok"':''}>${v?t('done'):ltr('+'+w)}</span><small>${ltr(`${num(Math.min(v?n:g(),n))} / ${n}`)}</small></li>`}).join('');
}
$('bars').onclick=e=>{const b=e.target.closest('[data-r]');if(b){view.r=view.r===+b.dataset.r?0:+b.dataset.r;view.n=48;album()}};
all$('[data-k]').forEach(b=>b.onclick=()=>{view.k=b.dataset.k;view.n=48;album()});
$('q').oninput=()=>{view.q=$('q').value.trim();view.n=48;album()};
$('sort').onchange=()=>{view.sort=$('sort').value;album()};
$('more').onclick=()=>{view.n+=48;album()};
$('dups').onclick=()=>{let g=0;for(const c of owned()){const o=s.own[c.id];g+=(o.n-1)*SCRAP[c.r];o.n=1}s.louiz+=g;save();draw();toast(t('dupsOk',num(g)))};

/* ---------- one card, large ---------- */
const link=(u,x)=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(x)}</a>`;
const credit=c=>`${esc(c.by)||t('by')}, ${c.lic?link(c.licUrl||c.src,c.lic)+', ':''}${link(c.src,'Wikimedia Commons')} (${t('crop')})`;
let zid='';
function zoom(c,lock){
  zid=c.id;const o=s.own[c.id];if(o?.new){delete o.new;save()}
  const row=(a,b)=>`<dt>${a}</dt><dd>${b}</dd>`;
  $('zc').innerHTML=cardHTML(c,{lock});$('zoom').setAttribute('aria-label',c.name);
  $('zi').innerHTML=`<h3 lang="fr" dir="ltr">${esc(c.name)}</h3>${c.x?`<p class="ex" lang="fr" dir="ltr">${esc(c.x)}</p>`:''}<dl>${row(t('rare'),R(c.r))}${row(t('views'),`<span id="zv">${c.v===null?'…':num(c.v)}</span>`)}${row(t('atk'),ltr(num(c.atk)))}${row(t('def'),ltr(num(c.def)))}${c.rap?row(t('hear'),`<bdi lang="fr">${esc(c.album)} (${c.year})</bdi>`)+row(t('shot'),c.shot):''}${o?row(t('copies'),o.n):''}</dl>
    ${lock?'':`<p class="cr">${t('photo')}: <bdi>${credit(c)}</bdi></p>`}<p class="cr">${link(c.url,t('read'))}</p>
    <div class="zn">${o?`<button class="btn2" id="zf">${o.f?t('unfav'):t('fav')}</button><button class="btn2" id="zs">${t('sell')}</button><button class="btn2" id="zg">${t('gift')}</button><button class="btn2" id="zd">${t('discard',SCRAP[c.r])}</button>`:''}<button class="btn" id="zx" autofocus>${t('close')}</button></div>`;
  $('zx').onclick=()=>$('zoom').close();
  if(o){let sure='';const last=(b,f)=>{if(s.own[c.id]?.n===1&&sure!==b.id){sure=b.id;b.textContent=t('sureOne');return}f()};
    $('zf').onclick=()=>{o.f=o.f?0:1;save();zoom(c)};
    $('zd').onclick=()=>last($('zd'),()=>{drop(c.id);s.louiz+=SCRAP[c.r];save();hero();s.own[c.id]?zoom(c):$('zoom').close()});
    $('zs').onclick=()=>last($('zs'),()=>{if(s.sales.length>=3){toast(t('max'));return}drop(c.id);s.sales.push(lotOf(c,1));save();$('zoom').close();location.hash='encheres'});
    $('zg').onclick=()=>last($('zg'),()=>gift(c))}
  if(c.v===null)wiki({titles:c.t,prop:'pageviews',pvipdays:'30'}).then(j=>{c.v=readers(j.pages[0])??0;if(s.cards[c.id])save();if(zid===c.id&&$('zv'))$('zv').textContent=num(c.v)}).catch(()=>{});
  if(!$('zoom').open)$('zoom').showModal();$('zoom').scrollTop=0;
}
document.addEventListener('click',e=>{const b=e.target.closest('.slot[data-id]');if(!b)return;const id=b.dataset.id,c=get(id)||[...s.lots,...s.sales].map(l=>l.c).find(c=>c.id===id);
  if(!c)return;zoom(c,!s.own[id]&&!!b.closest('#grid'))});
$('zoom').addEventListener('close',()=>{zid='';draw();reward()});
$('zoom').addEventListener('click',e=>{if(e.target===$('zoom'))$('zoom').close()});
$('zc').addEventListener('pointermove',e=>{if(RM)return;const b=$('zc').getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5,z=$('zc').style;z.transform=`perspective(1000px) rotateY(${x*18}deg) rotateX(${-y*15}deg)`;z.setProperty('--fx',50+x*110+'%')});
$('zc').addEventListener('pointerleave',()=>{const z=$('zc').style;z.transform='';z.removeProperty('--fx')});

/* ---------- swapping by code ---------- */
const enc=o=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const dec=x=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
function gift(c){
  const code='SOLVN.'+enc({k:Math.floor(rnd()*4294967296).toString(36),r:c.r,...(c.rap?{i:c.id}:{t:c.t})});
  drop(c.id);save();$('zc').innerHTML=cardHTML(c);
  $('zi').innerHTML=`<h3 lang="fr" dir="ltr">${esc(c.name)}</h3><p class="ex">${t('giftOk')}</p><textarea id="zt" rows="4" readonly dir="ltr">${code}</textarea><div class="zn"><button class="btn" id="zy">${t('copy')}</button><button class="btn2" id="zx">${t('close')}</button></div>`;
  $('zx').onclick=()=>$('zoom').close();$('zy').onclick=async()=>{$('zt').select();try{await navigator.clipboard.writeText(code)}catch{document.execCommand('copy')}$('zy').textContent=t('copied')};
}
$('redeem').onsubmit=async e=>{e.preventDefault();const b=e.submitter||$('redeem').querySelector('button');let g;
  try{g=dec($('code').value.trim().match(/SOLVN\.([\w-]+)/)[1]);if(!g.k||!(g.r>=1&&g.r<=6))throw 0}catch{toast(t('badCode'));return}
  if(s.codes.includes(g.k)){toast(t('usedCode'));return}
  b.disabled=true;
  try{let c=RID[g.i];if(!c){const p=(await details([String(g.t)])).find(String(g.t));if(!fine(p))throw 0;[c]=await credits([toCard(p,Math.round(g.r))])}
    s.codes.push(g.k);add(c);save();$('code').value='';draw();toast(t('took',c.name));chime(c.r)}catch{toast(t('badCode'))}
  b.disabled=false};
const giving=()=>{const l=owned().sort((a,b)=>(s.own[b.id].n>1)-(s.own[a.id].n>1)||a.r-b.r).slice(0,20);$('give').innerHTML=l.map(c=>slot(c)).join('')||`<p class="none">${t('empty')}</p>`};

/* ---------- auctions, against the computer ---------- */
const BOTS=['Nadia','Yanis','Samir','Inès','Lucas','Meriem','Hugo','Lina','Karim','Sofia'];
const lotOf=(c,mine)=>{const cap=Math.round(WORTH[c.r]*(.5+rnd()*1.1));return {k:rnd().toString(36).slice(2),c,cap,price:Math.max(1,Math.round(WORTH[c.r]*.2)),n:0,lead:'',end:Date.now()+(mine?180000:90000+rnd()*420000)}};
const step=l=>l.n?l.price+Math.max(1,Math.round(l.price*.08)):l.price;
let filling=false;
async function fill(){
  if(filling||s.lots.length>=6)return;filling=true;const n=6-s.lots.length;
  try{const w=offline?[]:await wikiCards(Array.from({length:Math.ceil(n*.6)},()=>pick([20,25,28,17,8,2])));s.lots.push(...w.map(c=>lotOf(c)))}catch{}
  while(s.lots.length<6)s.lots.push(lotOf(any(RAP.filter(c=>!s.lots.some(l=>l.c.id===c.id)))));
  save();filling=false;if(tab==='encheres')market();
}
function settle(){
  const now=Date.now();let ch=false;
  for(const l of [...s.lots,...s.sales]){const mine=s.sales.includes(l);if(l.end>now){
      const nx=step(l);if(nx<=l.cap&&rnd()<(l.lead==='me'?.16:mine?.12:.05)){if(l.lead==='me'){s.louiz+=l.price;toast(t('out',l.c.name))}l.price=nx;l.n++;let b;do b=any(BOTS);while(b===l.lead);l.lead=b;if(l.end-now<10000)l.end=now+10000;ch=true}
      continue}
    ch=true;
    if(mine){/* the page may have been closed while it ran */if(!l.lead&&l.cap>=l.price&&now-l.end>5000&&rnd()<.8){l.lead='x';l.price=Math.round(l.price+(l.cap-l.price)*rnd())}
      if(l.lead){s.louiz+=l.price;toast(t('sold',l.c.name,num(l.price)))}else{add(l.c);delete s.own[l.c.id].new;toast(t('unsold',l.c.name))}s.sales=s.sales.filter(x=>x!==l)}
    else{if(l.lead==='me'){if(now-l.end>5000&&step(l)<=l.cap&&rnd()<.5){s.louiz+=l.price;toast(t('lost',l.c.name))}else{add(l.c);s.bids++;toast(t('won',l.c.name));chime(l.c.r)}}s.lots=s.lots.filter(x=>x!==l)}
  }
  if(ch){save();$('lz').textContent=num(s.louiz);if(tab==='encheres')market();reward()}
  if(s.lots.length<6&&tab==='encheres')fill();
}
const lotHTML=(l,mine)=>`<div class="lot"><div>${slot(l.c,{bare:1})}</div><div><p class="tm" data-end="${l.end}">${mmss(l.end-Date.now())}</p><dl><dt>${t('price')}</dt><dd class="pr">${ltr(num(l.price))}</dd></dl><p${l.lead==='me'?' class="me"':''}>${l.n?t('lead',l.lead==='me'?t('you'):l.lead):t('nobody')}</p>${mine?'':`<button class="btn2" data-bid="${l.k}"${l.lead==='me'||s.louiz<step(l)?' disabled':''}>${s.louiz<step(l)&&l.lead!=='me'?t('poor')+` (${num(step(l))})`:t('bid',num(step(l)))}</button>`}</div></div>`;
function market(){
  const f=document.activeElement?.dataset?.bid;
  $('lots').innerHTML=s.lots.slice().sort((a,b)=>a.end-b.end).map(l=>lotHTML(l)).join('')||`<p class="none">${t('loading')}</p>`;
  $('sales').innerHTML=s.sales.map(l=>lotHTML(l,1)).join('')||`<p class="none">${t('noSales')}</p>`;
  if(f)document.querySelector(`[data-bid="${f}"]`)?.focus();
}
$('lots').addEventListener('click',e=>{const b=e.target.closest('[data-bid]');if(!b)return;const l=s.lots.find(l=>l.k===b.dataset.bid);if(!l||l.lead==='me'||l.end<Date.now())return;const p=step(l);if(s.louiz<p)return;
  s.louiz-=p;l.price=p;l.n++;l.lead='me';if(l.end-Date.now()<10000)l.end=Date.now()+10000;save();note(440,0,.12,.25);$('lz').textContent=num(s.louiz);market()});

/* ---------- duel ---------- */
let deck=[],g=null,clock;
const power=c=>c.atk+c.def*.6,best=()=>owned().sort((a,b)=>power(b)-power(a)).slice(0,5);
const today=()=>new Date().toDateString();
function lobby(){
  clearTimeout(clock);g=null;const o=owned();
  if(o.length<5){$('duel').innerHTML=`<div class="hd"><h2>${t('duel')}</h2><p>${t('duelNote')}</p></div><p class="none">${t('need')}</p>`;return}
  deck=deck.map(c=>get(c.id)).filter(c=>c&&s.own[c.id]);if(deck.length<5)deck=best();
  $('duel').innerHTML=`<div class="hd"><h2>${t('duel')}</h2><p>${t('duelNote')}</p></div><div class="deck">${deck.map(c=>slot(c,{bare:1})).join('')}</div><div class="mid" style="margin-top:0"><button class="btn" id="df">${t('fight')}</button><button class="btn2" id="dm">${t('mix')}</button><button class="btn2" id="db">${t('best')}</button></div>`;
  $('df').onclick=()=>{const pow=deck.reduce((a,c)=>a+power(c),0)/5,pool=[...RAP,...s.lots.map(l=>l.c),...o].filter(c=>!deck.includes(c)),foes=mixed(pool).sort((a,b)=>Math.abs(power(a)-pow)-Math.abs(power(b)-pow)).slice(0,14);
    g={i:0,me:HP,foe:HP,right:0,mine:mixed(deck),his:mixed(foes).slice(0,5)};round()};
  $('dm').onclick=()=>{deck=mixed(o).slice(0,5);lobby();$('dm').focus()};$('db').onclick=()=>{deck=best();lobby();$('db').focus()};
}
/* A question about your own card. Wrong answers come from cards that look alike. */
function ask(c){
  const pool=[...new Map([...owned(),...s.lots.map(l=>l.c),...RAP].map(x=>[x.id,x])).values()].filter(x=>x.name!==c.name),words=x=>plain(x).split(/[^a-z0-9]+/).filter(w=>w.length>3);
  const near=(f,from=pool)=>{const mine=words(c.d),out=[];for(const x of from.map(x=>[words(x.d).filter(w=>mine.includes(w)).length+(x.rap===c.rap?1.5:0)+rnd(),f(x)]).sort((a,b)=>b[0]-a[0])){if(x[1]&&x[1]!==f(c)&&!out.includes(x[1]))out.push(x[1]);if(out.length===3)break}return out};
  const Q=T[lang].q,made=[];
  if(c.rap){made.push([Q.city(c.name),c.from,near(x=>x.from,RAP),{}],[Q.album(c.name),c.album,near(x=>x.album,RAP),{}],[Q.year(c.album,c.name),String(c.year),some([1,2,3,4,5].flatMap(k=>[c.year-k,c.year+k]).filter(y=>y<=2026),3).map(String),{}]);made[0][3].noDesc=1}
  else if(c.d){const w=pool.filter(x=>!x.rap&&x.d);if(w.length>=3)made.push([Q.desc(c.name),c.d,near(x=>x.d,w),{noDesc:1}]);
    if(!words(c.name).some(w=>words(c.d).includes(w)))made.push([`${Q.who} « ${c.d} »`,c.name,near(x=>x.name,pool.filter(x=>x.d!==c.d)),{noName:1}])}
  if(!c.fit)made.push([Q.photo,c.name,near(x=>x.name),{noName:1,noDesc:1}]);
  const [q,a,no,hide]=any(made.filter(m=>m[2].length===3));
  return {q,a,o:mixed([a,...no]),hide};
}
const sides=(o={})=>{const m=g.mine[g.i],h=g.his[g.i],bar=v=>`<div class="hp"><i style="width:${v/HP*100}%"></i></div>`;return [`<div class="side"><p><span>${t('you2')}</span>${ltr(num(g.me))}</p>${bar(g.me)}${cardHTML(m,o)}</div>`,`<div class="side foe"><p><span>${t('foe')}</span>${ltr(num(g.foe))}</p>${bar(g.foe)}${cardHTML(h)}</div>`]};
function round(){
  const k=g.k=ask(g.mine[g.i]),[a,b]=sides(k.hide);g.open=true;
  $('duel').innerHTML=`<div class="hd"><h2>${t('round',g.i+1)}</h2></div><div class="arena">${a}<div class="ask"><div class="time"><i style="animation:drain 15s linear forwards"></i></div><h3 tabindex="-1" id="dq">${esc(k.q)}</h3><div class="opts">${k.o.map((x,i)=>`<button data-o="${i}" lang="fr" dir="ltr">${esc(x)}</button>`).join('')}</div><div class="res" id="dr" aria-live="polite"></div></div>${b}</div>`;
  $('dq').focus({preventScroll:true});all$('[data-o]').forEach(x=>x.onclick=()=>answer(+x.dataset.o));clearTimeout(clock);clock=setTimeout(()=>answer(-1),15000);
}
function answer(i){
  if(!g?.open)return;g.open=false;clearTimeout(clock);const m=g.mine[g.i],h=g.his[g.i],k=g.k,ok=k.o[i]===k.a,foeOk=rnd()<.6,hit=(a,d)=>Math.max(400,Math.round((a.atk-d.def*.4)/10)*10),x=hit(m,h),y=hit(h,m);
  if(ok){g.foe=Math.max(0,g.foe-x);g.right++;chime(3)}else note(110,0,.25,.4,'sawtooth',70);
  if(foeOk)g.me=Math.max(0,g.me-y);
  const [a,b]=sides();all$('.arena .side').forEach((e,n)=>{e.outerHTML=n?b:a});
  all$('[data-o]').forEach((e,n)=>{e.disabled=true;if(k.o[n]===k.a)e.className='good';else if(n===i)e.className='bad'});
  document.querySelector('.time i').style.animationPlayState='paused';
  const last=g.i===4||!g.me||!g.foe;
  $('dr').innerHTML=`<p>${ok?t('right',num(x)):i<0?t('late'):t('wrong')} ${foeOk?t('foeHit',num(y)):t('foeMiss')}</p><button class="btn" id="dn" style="margin-top:10px">${last?t('end'):t('nextR')}</button>`;
  $('dn').onclick=()=>{if(last)finish();else{g.i++;round()}};$('dn').focus({preventScroll:true});
}
function finish(){
  if(s.day!==today()){s.day=today();s.duels=0}
  const w=g.me>g.foe,paid=s.duels<10,n=paid?(w?50:0)+g.right*8:0;s.duels++;if(w)s.wins++;s.louiz+=n;save();hero();
  $('duel').innerHTML=`<div class="hd"><h2>${w?t('win'):g.me===g.foe?t('draw'):t('lose')}</h2><p>${t('you2')} ${ltr(num(g.me))} · ${t('foe')} ${ltr(num(g.foe))}</p></div><p class="none" style="color:#fff">${paid?ltr(t('gain',n)):t('noGain')}</p><button class="btn" id="da">${t('re')}</button>`;
  if(w)chime(5);$('da').onclick=lobby;$('da').focus({preventScroll:true});g=null;reward();
}

/* ---------- page ---------- */
const TABS=['boosters','album','duel','encheres','echange'];let tab='';
const draw=()=>{hero();if(tab==='album')album();else if(tab==='encheres')market();else if(tab==='echange')giving();else if(tab==='duel'&&!g)lobby()};
function route(){
  const h=location.hash.slice(1),n=TABS.includes(h)?h:'boosters';if(n===tab)return;tab=n;if(n!=='duel'){clearTimeout(clock);g=null}
  TABS.forEach(x=>$('v-'+x).classList.toggle('on',x===n));all$('#tabs a').forEach(a=>a.hash==='#'+n?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  window.scrollTo(0,0);draw();if(n==='encheres')fill();
}
addEventListener('hashchange',route);
function words(){
  document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  all$('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  all$('[data-l]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===lang));
  $('q').placeholder=t('find');$('q').setAttribute('aria-label',t('find'));$('sort').setAttribute('aria-label',t('sorts').new);
  $('sort').innerHTML=Object.entries(t('sorts')).map(([k,v])=>`<option value="${k}"${k===view.sort?' selected':''}>${v}</option>`).join('');
  $('snd').setAttribute('aria-pressed',s.mute);$('snd').setAttribute('aria-label',t('snd'));$('snd').title=t('snd');$('sx').setAttribute('aria-label',t('close'));
  $('pw').setAttribute('aria-label',t('open'));
  $('credits').innerHTML=[...SHOWN.filter(c=>!c.rap),...RAP].map(c=>`<li><b>${esc(c.name)} ${c.shot||''}</b>: ${credit(c)}</li>`).join('');
  odds();if(tab==='duel'&&g)lobby();draw();
}
all$('[data-l]').forEach(b=>b.onclick=()=>{lang=s.lang=b.dataset.l;save();words()});
$('snd').onclick=()=>{s.mute=!s.mute;save();$('snd').setAttribute('aria-pressed',s.mute);if(!s.mute)chime(1)};
let sure=0;
$('reset').onclick=()=>{if(!sure){$('reset').textContent=t('sure');sure=setTimeout(()=>{sure=0;$('reset').textContent=t('reset')},4000);return}clearTimeout(sure);sure=0;s=Object.assign(fresh(),{packs:s.packs,last:s.last,lang:s.lang,mute:s.mute});deck=[];save();words();location.hash='boosters'};
$('pw').innerHTML=packSVG();$('fan').innerHTML=SHOWN.map((c,i)=>`<div style="--i:${i<3?i-3:i-2};--d:${i<3?-1:1}">${cardHTML(c)}</div>`).join('');
route();words();prepare();
setInterval(()=>{if(!$('stage').open)hero();const n=Date.now();all$('[data-end]').forEach(e=>e.textContent=mmss(e.dataset.end-n))},1000);
setInterval(settle,3000);settle();
addEventListener('online',()=>{offline=false;prepare();hero()});
window.claude?.hot?.snapshot?.(()=>s);
window.claude?.hot?.ready?.(d=>{if(d&&d.v===2&&d.opened>s.opened){s=Object.assign(fresh(),d);save();words()}});
}
