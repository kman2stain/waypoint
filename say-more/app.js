{
const $=s=>document.querySelector(s), app=$('#app'), dlg=$('#dlg');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ---------- saved on this device only ---------- */
const KEY='say-more-v1';
let S={names:['',''],seen:{},saved:[],deck:{},adult:0};
try{const o=JSON.parse(localStorage.getItem(KEY));if(o)S={...S,...o}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};

/* ---------- drawing ---------- */
const INK='#2a0818';
const eye=(x,y,r,dx=0,dy=0)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x+dx*r*.42}" cy="${y+dy*r*.42}" r="${r*.52}" fill="${INK}"/><circle cx="${x+dx*r*.42+r*.17}" cy="${y+dy*r*.42-r*.2}" r="${r*.15}" fill="#fff"/>`;
const shut=(x,y,r)=>`<path d="M${x-r} ${y}q${r} ${r*1.1} ${r*2} 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
const grin=(x,y,w,d=.7)=>`<path d="M${x-w} ${y}q${w} ${w*d*1.6} ${w*2} 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
const arch=(x,w,y,c)=>`<path d="M${x} 210V${y+w/2}a${w/2} ${w/2} 0 0 1 ${w} 0V210z" fill="${c}"/>`;
const ball=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const heart=(x,y,s,c)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 8C-14-2-10-14-2-12c2 .5 2 3 2 3s0-2.500 2-3c8-2 12 10-2 20z" fill="${c}"/>`;
const svg=(b,box='0 0 180 200',cls='')=>`<svg class="${cls}" viewBox="${box}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${b}</svg>`;
const ART={
 warm:ball(118,150,72,'#ff705c')+eye(92,128,15,1,-.4)+eye(130,128,15,1,-.4)+grin(112,160,20)+ball(150,42,24,'#fff4e6'),
 know:arch(20,96,70,'#3b0d24')+eye(48,116,14,1,0)+eye(82,116,14,1,0)+arch(108,92,104,'#ffd45e')+eye(130,146,13,-1,-.3)+eye(162,146,13,-1,-.3),
 us:ball(62,150,58,'#ff705c')+ball(140,138,62,'#3b6fe0')+shut(44,146,10)+shut(76,146,10)+shut(118,132,10)+shut(152,132,10)+grin(62,164,9)+grin(134,152,9)+heart(98,50,2,'#d21f4b'),
 dark:arch(12,84,96,'#3b6fe0')+eye(40,136,12,1,-.4)+shut(68,136,11)+arch(92,100,48,'#ffa9c6')+eye(120,98,13,-1,.6)+eye(154,98,13,-1,.6)+grin(134,124,11),
 bare:`<rect x="-20" y="70" width="240" height="140" rx="60" fill="#2a0818"/>`+eye(38,116,14,1,0)+eye(72,116,14,1,0)+eye(120,140,14,-1,-.5)+shut(154,140,12).replace(INK,'#fff')+heart(96,44,1.3,'#fff4e6'),
 guess:arch(48,120,60,'#3b6fe0')+eye(86,112,17,-.7,-.8)+eye(130,112,17,-.7,-.8)+ball(108,150,8,INK)+`<path d="M16 62c0-26 38-26 36-2-1 14-18 14-18 28" fill="none" stroke="#fff4e6" stroke-width="11" stroke-linecap="round"/>`+ball(34,108,7,'#fff4e6'),
 ahead:ball(136,62,34,'#fff4e6')+`<path d="M-10 210Q40 110 110 150T200 130V210z" fill="#2f8f5b"/>`+arch(38,46,104,'#ff705c')+arch(80,46,116,'#ffa9c6')+eye(56,128,7,1,-.8)+eye(70,128,7,1,-.8)+eye(98,140,7,1,-.8)+eye(112,140,7,1,-.8),
 mend:arch(4,88,84,'#3b6fe0')+eye(38,128,12,1,.4)+eye(68,128,12,1,.4)+arch(96,88,84,'#ff705c')+eye(120,128,12,-1,.4)+eye(150,128,12,-1,.4)+`<path d="M48 168q46 32 92 0" fill="none" stroke="#fff4e6" stroke-width="15" stroke-linecap="round"/>`,
 saved:heart(90,115,7,'#ff705c')+eye(66,86,13,.6,0)+eye(114,86,13,-.6,0)+grin(90,112,12)
};
ART.mix=ART.warm;
const GAZE=(lids)=>svg(`<path d="M-10 230V110a105 105 0 0 1 195 0V230z" fill="#ffd45e"/><path d="M415 230V96a105 105 0 0 0-195 0V230z" fill="#3b6fe0"/>${lids?shut(100,112,20)+shut(156,112,18)+shut(250,104,18)+shut(306,104,20):eye(98,112,27,1,0)+eye(156,112,23,1,0)+eye(250,104,23,-1,0)+eye(308,104,27,-1,0)}${grin(134,160,14)}${grin(272,154,14)}`,'0 0 400 225');
const I={
 back:'<path d="M15 5l-7 7 7 7"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.800v.1"/>',
 heart:'<path d="M12 20C2 13 4 5 8.500 5 11 5 12 7.500 12 7.500S13 5 15.500 5C20 5 22 13 12 20z"/>',
 undo:'<path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 0"/>',again:'<path d="M19 12a7 7 0 1 1-2-5M17.500 3v4.500H13"/>',
 mix:'<path d="M4 7h3l9 10h4M4 17h3l3-3.500M13 10l3-3h4M18 4.500L20.500 7 18 9.500M18 14.500l2.500 2.500-2.500 2.500"/>',
 eye:'<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- decks ---------- */
const byId=Object.fromEntries(PACKS.map(p=>[p.id,p]));
const card=id=>{const[p,n]=id.split('.');const c=byId[p]?.cards.find(c=>c[0]===+n);return{pack:byId[p],q:c?.[1],f:c?.[2]}};
const idsOf=p=>p.cards.map(c=>p.id+'.'+c[0]);
/* questions get cut over time: forget hearts and half-played decks that point at missing or re-cut cards */
const MOVED={'dark.5':'bare.5','dark.6':'bare.6','dark.7':'bare.7','dark.9':'bare.9','dark.18':'bare.18','dark.23':'bare.23'};
S.saved=S.saved.map(i=>MOVED[i]||i).filter(i=>card(i).q);
for(const i in MOVED)if(S.seen[i]){S.seen[MOVED[i]]=1;delete S.seen[i]}
if(!(S.cut>=2))S.deck=S.deck.love?{love:S.deck.love}:{};
if(S.cut!==3){S.cut=3;delete S.deck.dark}
save();
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const LOVE=[];SETS.forEach((s,i)=>{LOVE.push('set'+i);s.forEach((_,n)=>LOVE.push('q'+(i*12+n)))});
const DECKS={mix:{name:'Surprise us',color:'#ffd45e'},saved:{name:'Saved',color:'#ffa9c6'},love:{name:'36 questions',color:'#ff705c'}};
const info=d=>byId[d]||DECKS[d];
function build(d){
 let o;
 if(d==='love')o=LOVE.slice();
 else if(byId[d]?.ordered)o=idsOf(byId[d]);
 else if(d==='saved')o=S.saved.filter(i=>card(i).q);
 else{
  const all=d==='mix'?PACKS.filter(p=>!p.adult&&p.id!=='mend').flatMap(idsOf):idsOf(byId[d]);
  o=[...shuffle(all.filter(i=>!S.seen[i])),...shuffle(all.filter(i=>S.seen[i]))];
  if(d==='mix')o=o.slice(0,20);
 }
 S.deck[d]={o,p:0};save();
}
let cur='',open=false,tick=0;
const D=()=>S.deck[cur];
const who=n=>{const[a,b]=S.names.map(s=>s.trim());return a&&b?`${esc(n%2?b:a)} answers first`:n%2?'Whoever isn\u2019t holding the phone answers first':'Whoever\u2019s holding the phone answers first'};

const SETINTRO=[
 ['Set one','Sit facing each other. Take turns reading a question aloud, and both answer every one. Spend about 15 minutes per set.'],
 ['Set two','These go a little deeper. Take the time you need, and don\u2019t rush each other\u2019s silences.'],
 ['Set three','The most personal set. You can pass on any card. Say \u201cpass\u201d and move on.']];

function face(){
 const d=D(),id=d.o[d.p];
 if(id===undefined){
  if(cur==='love')return{cls:'face',html:`${GAZE(0).replace('class=""','class="art"')}<h2>One last thing</h2><p>Put the questions away and look into each other\u2019s eyes for four minutes. No talking.</p><a class="btn" href="#gaze">Start the eye contact</a><button class="btn line" data-a="again">Start over</button>`,end:1};
  return{cls:'face',html:`${svg(ART[cur],undefined,'art')}<h2>${d.o.length?'That\u2019s the deck':'Nothing saved yet'}</h2><p>${d.o.length?'Which answer surprised you most?':'Tap the heart on a card you want to come back to.'}</p>${d.o.length?'<button class="btn" data-a="again">'+(cur==='mix'?'Deal twenty more':'Go again')+'</button>':''}<a class="btn line" href="#">All packs</a>`,end:1};
 }
 if(id.startsWith('set')){const i=+id[3];return{cls:'face',html:`${svg(ART[['know','mend','us'][i]],undefined,'art')}<h2>${SETINTRO[i][0]}</h2><p>${SETINTRO[i][1]}</p>`,intro:1}}
 if(cur==='love'){const n=+id.slice(1),q=SETS[n/12|0][n%12];return{cls:q.length>105?'long':'',html:`<p class="who">${who(n)}</p><h2>${esc(q)}</h2><p class="how">Both answer before you move on</p>`}}
 const c=card(id),how=c.pack.how;
 return{cls:c.q.length>95?'long':'',id,html:`<p class="who">${c.pack.id==='guess'?who(d.p).replace('answers','guesses'):who(d.p)}</p><h2>${esc(c.q)}</h2>${how&&(d.p===0||c.pack.id==='guess')?`<p class="how">${how}</p>`:''}<button class="more" data-a="more" aria-expanded="${open}">${open?esc(c.f):'Ask a follow-up'}</button>`};
}
function count(){
 const d=D();if(cur!=='love')return d.p<d.o.length?`${d.p+1} of ${d.o.length}`:'';
 const id=d.o[d.p];if(!id)return'All 36 done';if(id[0]==='s')return'12 questions';
 const left=Math.ceil(15-(Date.now()-(d.t||Date.now()))/6e4);
 return`${+id.slice(1)+1} of 36, ${left>0?left+' min left in this set':'time to move on when you\u2019re ready'}`;
}
function drawDeck(anim){
 const p=info(cur),f=face(),d=D();
 const c=f.id&&(cur==='mix'||cur==='saved')?card(f.id).pack.color:p.color;
 app.innerHTML=`<div class="play" style="--c:${c}"><div class="bar"><a class="ic" href="#" aria-label="Back to packs" style="color:inherit">${ic('back')}</a><div><b>${p.name}</b><span id="cnt">${count()}</span></div><button class="ic" data-a="ask" aria-label="Start this deck over">${ic('again')}</button></div>
 <div class="stack">${f.end?'':'<div class="under"></div>'}<article class="card ${f.cls} ${anim?'in':''}" aria-live="polite">${f.html}</article></div>
 <div class="ctl"><button class="ic" data-a="prev" aria-label="Previous card" ${d.p?'':'disabled'}>${ic('undo')}</button><button class="btn" data-a="next" ${f.end?'disabled':''}>${f.intro?'Begin':'Next card'}</button>${cur==='love'?'':`<button class="ic ${S.saved.includes(f.id)?'on':''}" data-a="save" aria-label="Save this card" aria-pressed="${S.saved.includes(f.id)}" ${f.id?'':'disabled'}>${ic('heart')}</button>`}</div></div>`;
}
function step(n){
 const d=D(),id=d.o[d.p];
 if(n>0&&id===undefined||n<0&&!d.p)return;
 if(n>0&&id.includes('.'))S.seen[id]=1;
 if(n>0&&id.startsWith('set'))d.t=Date.now();
 d.p+=n;open=false;save();drawDeck(1);
}
function fling(n){
 const d=D(),el=$('.card');if(!el||el.classList.contains('fling'))return;
 if(n>0&&d.o[d.p]===undefined||n<0&&!d.p){el.classList.add('settle');el.style.transform='';return}
 el.classList.add('fling');el.style.transform=`translateX(${n>0?-130:130}%) rotate(${n>0?-14:14}deg)`;el.style.opacity=0;
 const at=cur;setTimeout(()=>{if(cur===at&&el.isConnected)step(n)},200);
}
/* swipe left for next, right to go back */
let drag=null;
app.addEventListener('pointerdown',e=>{const el=e.target.closest('.card');if(el&&!e.target.closest('a,button')&&!el.classList.contains('fling'))drag={el,x:e.clientX,id:e.pointerId}});
addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x;drag.el.classList.remove('settle','in');drag.el.style.transform=`translateX(${dx}px) rotate(${dx/22}deg)`});
const drop=e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,el=drag.el;drag=null;if(e.type==='pointerup'&&Math.abs(dx)>70)fling(dx<0?1:-1);else{el.classList.add('settle');el.style.transform=''}};
addEventListener('pointerup',drop);addEventListener('pointercancel',drop);
addEventListener('keydown',e=>{if(!$('.stack')||dlg.open||e.target.closest('input'))return;if(e.key==='ArrowRight')fling(1);if(e.key==='ArrowLeft')fling(-1)});

/* ---------- eye contact ---------- */
let G={min:4,phase:'idle'},audio,lock;
function chime(){try{[523,659,784].forEach((f,i)=>{const t=audio.currentTime+i*.35,o=audio.createOscillator(),g=audio.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.22,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+2.2);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+2.3)})}catch{}try{navigator.vibrate?.([200,120,200])}catch{}}
function stopGaze(){clearInterval(tick);try{lock?.release()}catch{}lock=null}
async function startGaze(){
 try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}
 G.phase='live';G.go=Date.now()+1e4;G.end=G.go+G.min*6e4;drawGaze();
 clearInterval(tick);tick=setInterval(()=>{const n=Date.now(),t=$('#gt');if(n>=G.end){stopGaze();G.phase='done';chime();drawGaze();return}
  if(t){const s=Math.ceil(((n<G.go?G.go:G.end)-n)/1e3);t.textContent=n<G.go?s:`${s/60|0}:${String(s%60).padStart(2,'0')}`;$('#gs').textContent=n<G.go?'Put the phone down and find their eyes':'Just look. Breathe. Laughing is fine'}},250);
 try{lock=await navigator.wakeLock?.request('screen')}catch{}
}
function drawGaze(){
 const bar=`<div class="bar"><a class="ic" href="#" aria-label="Back to packs" style="color:inherit">${ic('back')}</a><div><b>Eye contact</b></div><span class="ic"></span></div>`;
 app.innerHTML=`<div class="play gaze ${G.phase==='live'?'live':''}" style="--c:#ffd45e">${bar}<div class="mid">${
 G.phase==='idle'?`${GAZE(0)}<h2>Look at each other. Say nothing.</h2><p>Sit close, knees almost touching. The first minute usually feels silly. Stay with it. A chime tells you when to stop, so turn your sound on and leave this screen open.</p><div class="row" role="group" aria-label="Length">${[1,2,4].map(m=>`<button class="pick" data-a="min" data-m="${m}" aria-pressed="${G.min===m}">${m} min</button>`).join('')}</div><button class="btn" data-a="gaze">Start</button>`
 :G.phase==='live'?`<div class="glow" id="gt">10</div><p id="gs">Put the phone down and find their eyes</p><button class="pick" data-a="stop">Stop early</button>`
 :`${GAZE(1)}<h2>Welcome back</h2><p>Before you say anything else, each answer this: what did you see that you hadn\u2019t noticed before?</p><div class="row"><button class="btn" data-a="stop">Go again</button><a class="btn line" href="#">All packs</a></div>`}</div></div>`;
}

/* ---------- home and about ---------- */
function drawHome(){
 const L=S.deck.love,on=L&&L.p>0&&L.p<LOVE.length,qn=on?LOVE.slice(0,L.p+1).filter(i=>i[0]==='q').length:0;
 app.innerHTML=`<div class="home"><div class="bar"><h1>Say More</h1><a class="ic" href="#about" aria-label="Names and how it works" style="color:inherit">${ic('info')}</a></div>
 <div class="packs"><a class="pack hero" href="#deck-love">${GAZE(0)}<div class="t"><h2>36 questions to fall in love</h2><p>Three sets that get more personal, then four minutes of eye contact. Allow about an hour.</p><span class="btn">${on?`Carry on from question ${Math.max(1,qn)}`:'Sit down together'}</span></div></a>
 <nav class="quick" aria-label="Shortcuts"><a href="#deck-mix">${ic('mix')}Surprise us</a><a href="#gaze">${ic('eye')}Eye contact</a><a href="#deck-saved">${ic('heart')}Saved (${S.saved.length})</a></nav>
 ${PACKS.map(p=>{const n=idsOf(p).filter(i=>S.seen[i]).length;return`<a class="pack" style="--c:${p.color}" href="#deck-${p.id}"><div class="t"><h2>${p.name}</h2><p>${p.blurb}</p><small>${n?`${n} of ${p.cards.length} asked`:p.cards.length+' cards'}</small></div>${svg(ART[p.id])}</a>`}).join('')}</div></div>`;
}
function drawAbout(){
 app.innerHTML=`<div class="about"><div class="bar"><a class="ic" href="#" aria-label="Back to packs" style="color:inherit">${ic('back')}</a></div><h1 style="font-size:36px">How to play</h1>
 <section><p>Pick a pack and read a card aloud. Both of you answer. Then ask the follow-up, or a better one of your own. Swipe left for the next card and right to go back.</p><p>Anyone can pass on any card. Phones that aren\u2019t this one go in another room.</p></section>
 <section><h2>Your names</h2><p style="margin-bottom:12px">Used to say whose turn it is. Saved on this device only.</p><div class="names">${[0,1].map(i=>`<label>${i?'And you':'You'}<input id="name${i}" maxlength="20" autocomplete="off" value="${esc(S.names[i])}"></label>`).join('')}</div></section>
 <section><h2>Does it really work?</h2><p>The 36 questions come from a 1997 study led by psychologist Arthur Aron. Pairs who worked through them felt closer afterwards than pairs who made small talk. The aim was closeness, not romance, so there\u2019s no guarantee of love. The wording here is ours; the order and the sets follow the original.</p>
 <p>The four minutes of eye contact weren\u2019t part of that published procedure. Mandy Len Catron\u2019s 2015 New York Times essay made the pairing famous. Separately, a 1989 study found that two minutes of unbroken gaze raised feelings of passionate love between strangers, though only for some people.</p>
 <p>The follow-ups are there because people who ask them tend to be better liked. And ten experiments found deep talks with strangers were less awkward than people expected.</p>
 <ul><li><a href="https://doi.org/10.1177/0146167297234003">Aron and others, 1997</a></li><li><a href="https://stafforini.com/works/kellerman-1989-looking-loving-effects/">Kellerman, Lewis and Laird, 1989</a></li><li><a href="https://www.hks.harvard.edu/centers/cpl/publications/it-doesnt-hurt-ask-question-asking-increases-liking">Huang and others, 2017</a></li><li><a href="https://www.apa.org/news/press/releases/2021/09/deep-conversations-strangers">Kardas, Kumar and Epley, 2021</a></li></ul></section>
 <section><h2>A note on hard conversations</h2><p>These cards are for two people who feel safe with each other. They aren\u2019t therapy. If you\u2019re ever afraid of your partner\u2019s reaction, talk to someone you trust or a local support service instead.</p></section>
 <section><button class="btn line" data-a="wipe">Clear progress and saved cards</button></section></div>`;
 [0,1].forEach(i=>$('#name'+i).addEventListener('input',e=>{S.names[i]=e.target.value;save()}));
}
function drawGate(){
 app.innerHTML=`<div class="play gaze" style="--c:#ff705c"><div class="bar"><a class="ic" href="#" aria-label="Back to packs" style="color:inherit">${ic('back')}</a></div><div class="mid">${svg(ART[location.hash.slice(6)])}<h2>For two adults</h2><p>These cards talk about sex and desire, some of them bluntly. Play only if you\u2019re both 18 or over and both in the mood. Either of you can pass on any card or stop at any time.</p><button class="btn" data-a="adult">We\u2019re both in</button><a class="btn line" href="#">Not tonight</a></div></div>`;
}
let yes=null;
function confirmBox(title,text,label,fn){yes=fn;dlg.innerHTML=`<h2>${title}</h2><p>${text}</p><div class="row"><button class="btn line" data-a="no">Cancel</button><button class="btn" data-a="yes">${label}</button></div>`;dlg.showModal()}

/* ---------- wiring ---------- */
const ACT={
 next:()=>fling(1),prev:()=>fling(-1),
 more:()=>{open=!open;drawDeck()},
 save:()=>{const id=D().o[D().p],i=S.saved.indexOf(id);i<0?S.saved.push(id):S.saved.splice(i,1);save();drawDeck()},
 again:()=>{build(cur);open=false;drawDeck(1)},
 ask:()=>confirmBox('Start over?',cur==='love'?'You\u2019ll go back to the first set.':byId[cur]?.ordered?'You\u2019ll go back to the first card.':'The deck gets reshuffled, new cards first.','Start over',ACT.again),
 adult:()=>{S.adult=1;save();route()},
 min:b=>{G.min=+b.dataset.m;drawGaze()},gaze:startGaze,stop:()=>{stopGaze();G.phase='idle';drawGaze()},
 wipe:()=>confirmBox('Clear everything?','Progress and saved cards on this device will be gone. Your names stay.','Clear',()=>{S.seen={};S.saved=[];S.deck={};save();location.hash=''}),
 yes:()=>{dlg.close();yes?.()},no:()=>dlg.close()
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(b){ACT[b.dataset.a]?.(b);return}
 if(e.target.closest('a[href="#"]')){e.preventDefault();location.hash=''}
});
function route(){
 stopGaze();drag=null;if(dlg.open)dlg.close();
 const h=location.hash.slice(1);cur='';open=false;
 if(h==='gaze'){G.phase='idle';drawGaze()}
 else if(h==='about')drawAbout();
 else if(h.startsWith('deck-')&&info(h.slice(5))){
  const d=h.slice(5);if(byId[d]?.adult&&!S.adult){drawGate();return}
  cur=d;if(!S.deck[d]||d==='saved'||S.deck[d].p>=S.deck[d].o.length)build(d);
  if(d==='love'){if(D().t&&Date.now()-D().t>18e5)D().t=Date.now();save();tick=setInterval(()=>{const c=$('#cnt');if(c)c.textContent=count()},5e3)}
  drawDeck();
 }else drawHome();
 scrollTo(0,0);
}
addEventListener('hashchange',route);
route();
}
