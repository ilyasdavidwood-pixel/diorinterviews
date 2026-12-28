'use strict';
/* Personal text and release mode are configured in content.js. */
const CONTENT=window.STAR_CALENDAR_CONTENT||{showDateTester:true,duas:{},specialDates:{},openingLetter:'',finalLetter:''};
const YEAR=2027, FIRST_STAR=4, LAST_STAR=364, STAR_COUNT=LAST_STAR-FIRST_STAR+1, FLIGHT_MS=1040;
const SKY_TITLE="May Allah write us together forever just as he wrote the stars together";
const PLACEHOLDER='Dua coming soon, inshaAllah';
let simulatedDate=null,gateVerified=0,gatePassed=false,openingInProgress=false,openingToken=0,lastCalendarKey='';
let palaceActive=false,palaceTransitioning=false,palaceToken=0,pendingGrandReveal=false,holdTimer=0,heldButton=null,holdTriggered=false,holdOrigin=null,treasureFocus=null;
const $ = id => document.getElementById(id);
const root = $('experience'), sky = $('sky'), world = $('world'), starLayer = $('stars'), moon = $('moon');
const dialog = $('reveal'), byDay = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dates=n=>new Date(YEAR,0,n,12);
const formatDate=n=>dates(n).toLocaleDateString('en-GB',{day:'numeric',month:'long'});
const dateKey=n=>{const d=dates(n);return [YEAR,String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const effectiveDate=()=>simulatedDate||new Date();
const ordinalDay=()=>{const now=effectiveDate();return Math.round((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.UTC(YEAR,0,1))/86400000)+1;};
const availableDay=()=>Math.max(0,Math.min(365,ordinalDay()));
const pastDay=()=>Math.max(0,Math.min(365,ordinalDay()-1));
const currentDay=()=>Math.max(FIRST_STAR,availableDay());
const effectiveKey=()=>{const d=effectiveDate();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const needsGate=()=>ordinalDay()<5&&!gatePassed;
function dayContent(day){
 const d=CONTENT.duas?.[dateKey(day)]||{},special=CONTENT.specialDates?.[dateKey(day)]||{};
 return {dua:typeof d==='string'?d:d.dua,arabic:d.arabic,translation:d.translation,note:d.note,specialTitle:special.title,specialMessage:special.message};
}
const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15,1|seed); t = t + Math.imul(t ^ t >>> 7,61|t)^t; return ((t ^ t >>> 14)>>>0)/4294967296; };
const rand = seeded(27012027);
const positions = [];
let selected=0,animTimer=0,lastFocus=null,highlighted=0,celebrating=false,finaleTimer=0;

function buildStars(){
 const fragment=document.createDocumentFragment();
 for(let day=FIRST_STAR;day<=LAST_STAR;day++){
  const el=document.createElement('button'); el.type='button';el.className='star celestial';
  el.dataset.day=day;el.setAttribute('aria-label',formatDate(day)+' 2027 — star');
  const sparkle=document.createElement('span');sparkle.className='spark';sparkle.setAttribute('aria-hidden','true');el.append(sparkle);
  const big=rand()<.10, size=big?2.5+rand()*1.6:1.0+rand()*1.75;
  if(big)el.classList.add('bright');
  el.style.setProperty('--size',size.toFixed(2)+'px');
  el.style.setProperty('--colour',['#f9ecd3','#e7efff','#d2dcff','#fff6e1'][Math.floor(rand()*4)]);
  el.style.setProperty('--alpha',(.56+rand()*.44).toFixed(2));
  el.style.setProperty('--duration',(2+rand()*5).toFixed(2)+'s');
  el.style.setProperty('--delay',(-rand()*7).toFixed(2)+'s');
  el.style.setProperty('--enter-delay',(rand()*1.6).toFixed(2)+'s');
  byDay.set(day,el);fragment.append(el);
 }
 starLayer.append(fragment);byDay.set(365,moon);
}
function placeStars(){
 const w=sky.clientWidth,h=sky.clientHeight;
 if(!w||!h)return;
 const moonSize=Math.min(235,Math.max(100,Math.min(w*.32,h*.35)));
 sky.style.setProperty('--moon-size',moonSize+'px');
 const hit=Math.max(12,Math.min(36,Math.sqrt(w*h/STAR_COUNT)*.86));
 sky.style.setProperty('--hit',hit+'px');
 // Use the full viewport and reserve only real UI rectangles and the lunar disc.
 const bounds=sky.getBoundingClientRect(),avoid=[];
 for(const id of ['intro','skyLeft','todayCluster','dateTester']){
  const el=$(id);if(!el||el.hidden)continue;
  const box=el.getBoundingClientRect();if(!box.width||!box.height)continue;
  const pad=hit*.48+4;
  avoid.push({left:box.left-bounds.left-pad,right:box.right-bounds.left+pad,top:box.top-bounds.top-pad,bottom:box.bottom-bounds.top+pad});
 }
 const clear=(x,y)=>Math.hypot(x-w*.5,y-h*.5)>moonSize*.5+hit*.6&&!avoid.some(b=>x>b.left&&x<b.right&&y>b.top&&y<b.bottom);
 const r=seeded(9182027),baseCols=Math.ceil(Math.sqrt(STAR_COUNT*w/h)*1.06);
 let pool=[];
 // Seeded jitter avoids straight rows; refine the candidate grid on narrow screens.
 for(let attempt=0;attempt<7;attempt++){
  pool=[];
  const cols=Math.max(4,Math.ceil(baseCols*(1+attempt*.15))),rows=Math.ceil(STAR_COUNT*(1.48+attempt*.24)/cols);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const px=7+(x+.08+r()*.84)*(w-14)/cols,py=7+(y+.08+r()*.84)*(h-14)/rows;
   if(clear(px,py))pool.push({x:px,y:py});
  }
  if(pool.length>=STAR_COUNT)break;
 }
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 // Extra candidates for extremely short or narrow viewports.
 let attempts=0;
 while(pool.length<STAR_COUNT&&attempts++<50000){const x=7+r()*(w-14),y=7+r()*(h-14);if(clear(x,y))pool.push({x,y});}
 while(pool.length<STAR_COUNT){const x=7+r()*(w-14),y=7+r()*(h-14);if(Math.hypot(x-w*.5,y-h*.5)>moonSize*.5)pool.push({x,y});}
 positions.length=0;
 for(let day=FIRST_STAR;day<=LAST_STAR;day++){
  const p=pool[day-FIRST_STAR];positions[day]=p;
  const el=byDay.get(day);el.style.left=p.x+'px';el.style.top=p.y+'px';
 }
 positions[365]={x:w*.5,y:h*.5};
 if(selected)applyZoom(selected);
}
function refreshToday(){
 const now=currentDay(),available=availableDay(),past=pastDay(),ord=ordinalDay();
 if(highlighted)byDay.get(highlighted).classList.remove('today');
 highlighted=ord>=FIRST_STAR&&ord<=365?now:0;
 if(highlighted)byDay.get(highlighted).classList.add('today');
 $('todayLabel').textContent=(ord>365?'Final moon':"Today’s dua")+' · '+formatDate(now);
 $('todayButton').disabled=available<FIRST_STAR;
 for(const [day,el] of byDay){
  const locked=day>available;el.disabled=locked;el.setAttribute('aria-disabled',String(locked));
  el.classList.toggle('opened',day<=past||(ord===4&&gatePassed&&day<=4));
  if(day===highlighted)el.setAttribute('aria-current','date');else el.removeAttribute('aria-current');
 }
 updateProgress();drawMoonPhase();
}
function updateProgress(){
 const available=availableDay(),past=pastDay();
 $('progressLabel').textContent=available+' of 365 days unlocked';
 $('memorySummary').textContent=past===0?'Previous days will appear here.':past+' previous '+(past===1?'day':'days')+' available';
 $('memoryFill').style.width=(past/365*100)+'%';
 $('memoryFill').parentElement.setAttribute('aria-valuenow',String(past));
}
function applyZoom(day){
 const p=positions[day];if(!p)return;
 const scale=day===365?1.18:Math.max(4.2,Math.min(8,sky.clientWidth/112));
 const tx=sky.clientWidth*.5-p.x*scale;
 const targetY=root.clientHeight*(day===365?.31:.34)-sky.offsetTop;
 const ty=targetY-p.y*scale;
 world.style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+')';
}
function setInert(value){$('controls').inert=value;world.inert=value;}
function showText(id,value){
 const el=$(id);el.textContent=typeof value==='string'?value:'';el.hidden=!el.textContent;
}
const memory=$('memory'),finale=$('finale');
function renderMemory(){
 const list=$('memoryList');list.replaceChildren();updateProgress();
 if(ordinalDay()>=4&&!needsGate()){
  const button=document.createElement('button');button.type='button';button.className='memory-entry';button.dataset.openingLetter='true';
  const icon=document.createElement('span');icon.className='memory-star';icon.textContent='✧';icon.setAttribute('aria-hidden','true');
  const wrap=document.createElement('span'),date=document.createElement('strong'),text=document.createElement('small');
  date.textContent='1–4 January · Opening letter';text.textContent=CONTENT.openingLetter||'Your opening letter is coming soon, inshaAllah.';
  wrap.append(date,text);button.append(icon,wrap);list.append(button);
 }
 if(!pastDay()){const empty=document.createElement('p');empty.className='memory-empty';empty.textContent='Previous days appear as the year unfolds.';list.append(empty);return;}
 for(let day=FIRST_STAR;day<=pastDay();day++){
  const button=document.createElement('button');button.type='button';button.className='memory-entry';button.dataset.day=day;
  const icon=document.createElement('span');icon.className='memory-star';icon.textContent=day===365?'☾':'✦';icon.setAttribute('aria-hidden','true');
  const wrap=document.createElement('span'),date=document.createElement('strong'),text=document.createElement('small');
  date.textContent=formatDate(day)+(day===365?' · The moon':'');const c=dayContent(day);
  text.textContent=day===365?(CONTENT.finalLetter||'Final letter coming soon, inshaAllah'):(c.dua||PLACEHOLDER);
  wrap.append(date,text);button.append(icon,wrap);list.append(button);
 }
}
function openMemory(){
 if(selected||celebrating||needsGate()||openingInProgress||palaceActive||palaceTransitioning)return;
 stopEffects();renderMemory();setInert(true);memory.hidden=false;$('closeMemory').focus({preventScroll:true});
}
function closeMemory(restore=true){
 memory.hidden=true;setInert(false);
 if(restore)$('memoryButton').focus({preventScroll:true});
}
function startFinale(){
 clearTimeout(animTimer);if(selected)byDay.get(selected).classList.remove('selected');
 selected=0;dialog.classList.remove('ready');dialog.hidden=true;root.classList.remove('zoomed');world.style.transform='';
 celebrating=true;stopEffects();root.classList.add('celebrating');setInert(true);finale.hidden=false;$('skipFinale').focus({preventScroll:true});
 if(reduced.matches){finaleTimer=setTimeout(finishFinale,600);return;}
 playFireworks(true);finaleTimer=setTimeout(finishFinale,4350);
}
function finishFinale(){
 if(!celebrating)return;
 clearTimeout(finaleTimer);celebrating=false;root.classList.remove('celebrating');finale.hidden=true;
 stopFireworks();showDay(365);
}
function openDay(day){
 if(!byDay.has(day)||day>availableDay()||celebrating||needsGate()||openingInProgress||palaceActive||palaceTransitioning)return;
 clearTimeout(animTimer);
 if(!memory.hidden){closeMemory(false);lastFocus=$('memoryButton');}
 else if(!selected)lastFocus=document.activeElement;
 if(day===365){startFinale();return;}
 showDay(day);
}
function showDay(day){
 if(selected)byDay.get(selected).classList.remove('selected');
 selected=day;byDay.get(day).classList.add('selected');
 dialog.classList.remove('ready');dialog.hidden=true;
 root.classList.add('zoomed');setInert(true);applyZoom(day);
 playFlight();
 const c=dayContent(day);
 $('duaDate').textContent=formatDate(day)+' 2027 · Day '+day+' of 365';
 $('duaText').textContent=day===365?(CONTENT.finalLetter?'The final day':'Final letter coming soon, inshaAllah'):(c.dua||PLACEHOLDER);
 showText('specialTitle',c.specialTitle);showText('specialMessage',c.specialMessage);
 showText('arabicDua',c.arabic);showText('translation',c.translation);
 showText('personalNote',day===365?(CONTENT.finalLetter||c.note):c.note);
 $('prevDay').disabled=day<=FIRST_STAR;
 $('nextDay').disabled=day>=365||day>=availableDay();
 animTimer=setTimeout(()=>{if(selected!==day)return;dialog.hidden=false;requestAnimationFrame(()=>{if(selected!==day)return;dialog.classList.add('ready');$('back').focus({preventScroll:true});});},reduced.matches?0:FLIGHT_MS+10);
}
function closeDay(){
 if(!selected&&!celebrating)return;
 clearTimeout(animTimer);clearTimeout(finaleTimer);
 if(celebrating){celebrating=false;root.classList.remove('celebrating');finale.hidden=true;stopFireworks();}
 dialog.classList.remove('ready');dialog.hidden=true;
 if(selected)byDay.get(selected).classList.remove('selected');selected=0;
 root.classList.remove('zoomed');world.style.transform='';stopEffects();setInert(false);
 if(lastFocus instanceof HTMLElement)lastFocus.focus({preventScroll:true});
}
world.addEventListener('click',e=>{const target=e.target.closest('[data-day]');if(target)openDay(Number(target.dataset.day));});
$('todayButton').addEventListener('click',()=>openDay(currentDay()));
$('memoryButton').addEventListener('click',openMemory);
$('closeMemory').addEventListener('click',()=>closeMemory());
memory.addEventListener('click',e=>{if(e.target===memory)closeMemory();else if(e.target.closest('[data-opening-letter]')){closeMemory(false);showOpeningLetter(false);}else{const button=e.target.closest('[data-day]');if(button)openDay(Number(button.dataset.day));}});
$('skipFinale').addEventListener('click',finishFinale);
$('back').addEventListener('click',closeDay);
$('prevDay').addEventListener('click',()=>openDay(selected-1));
$('nextDay').addEventListener('click',()=>openDay(selected+1));
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!$('treasureDialog').hidden)closeTreasure();else if(!$('openingLetter').hidden&&!openingInProgress)closeOpeningLetter();else if(!memory.hidden)closeMemory();else closeDay();}
 if(e.key!=='Tab')return;
 const region=!$('sunsetTransition').hidden&&!$('sunsetTransition').classList.contains('dissolve')?$('sunsetTransition'):!$('treasureDialog').hidden?$('treasureDialog'):!$('openingLetter').hidden?$('openingLetter'):!memory.hidden?memory:celebrating?finale:selected&&!dialog.hidden?dialog:null;
 if(!region)return;
 if(region.id==='sunsetTransition'&&region.classList.contains('finishing')){e.preventDefault();return;}
 const focusables=[...region.querySelectorAll('button:not([disabled]), [tabindex="0"]')];if(!focusables.length)return;const first=focusables[0],last=focusables.at(-1);
 if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkCalendarDate()});
setInterval(checkCalendarDate,30000);

// Procedural moon texture: soft maria, crater rims and fine lunar grain.
// The image is self-contained; no remote assets or extra decorative stars.
function hash(x,y){let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function smooth(t){return t*t*(3-2*t)}
function noise(x,y){
 const ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy);
 const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);
 return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
}
function fbm(x,y){let sum=0,amp=.55;for(let i=0;i<5;i++){sum+=noise(x,y)*amp;x=x*2.11+19;y=y*2.04+37;amp*=.47;}return sum;}
function drawMoon(){
 const canvas=$('moonTexture'),ctx=canvas.getContext('2d'),n=canvas.width,r=seeded(413);
 const img=ctx.createImageData(n,n),craters=[];
 for(let i=0;i<65;i++){const x=r()*1.7-.85,y=r()*1.7-.85;if(x*x+y*y<.88)craters.push([x,y,.012+Math.pow(r(),2.8)*.115,.09+r()*.16]);}
 const maria=[[-.37,-.25,.48,.34,.24],[.28,-.32,.30,.30,.20],[.38,.2,.25,.36,.17],[-.16,.06,.26,.23,.15]];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const nx=(x-n/2)/(n/2),ny=(y-n/2)/(n/2),rr=nx*nx+ny*ny,k=(y*n+x)*4;
  if(rr>1){img.data[k+3]=0;continue}
  const v=fbm(nx*6+12,ny*6+23),fine=hash(x,y);
  let shade=.81+(v-.5)*.28+(fine-.5)*.075;
  for(const [cx,cy,sx,sy,strength] of maria){const d=((nx-cx)/sx)**2+((ny-cy)/sy)**2;shade-=Math.exp(-d*1.4)*strength*(.65+.75*noise(nx*10+9,ny*10+3));}
  for(const [cx,cy,rad,strength] of craters){
   const dx=nx-cx,dy=ny-cy;if(Math.abs(dx)>rad*1.3||Math.abs(dy)>rad*1.3)continue;
   const t=Math.hypot(dx,dy)/rad;
   if(t<.8)shade-=strength*.24;
   const rim=Math.exp(-Math.pow((t-.94)/.13,2));shade+=rim*strength*(.35+.45*(dx-dy)/rad);
  }
  shade+=.105*Math.sqrt(1-rr)-.055*nx-.035*ny;
  shade-=Math.pow(rr,6)*.09;
  const light=Math.min(1,Math.max(.36,shade));
  img.data[k]=Math.min(255,light*255+17);img.data[k+1]=Math.min(255,light*247+12);img.data[k+2]=Math.min(255,light*235+8);img.data[k+3]=255;
 }
 ctx.putImageData(img,0,0);
}
// Mean astronomical lunar cycle; updates with the visitor's current date.
// Earthshine leaves the dedication legible even near the new moon.
let phaseDate='';
function drawMoonPhase(){
 const now=effectiveDate(),key=effectiveKey();if(phaseDate===key)return;phaseDate=key;
 const synodic=29.530588853,reference=Date.UTC(2000,0,6,18,14);
 const phase=((now.getTime()-reference)/86400000%synodic+synodic)%synodic/synodic,angle=phase*Math.PI*2;
 const sx=Math.sin(angle),sz=-Math.cos(angle),c=$('moonPhase'),ctx=c.getContext('2d'),n=c.width,img=ctx.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const nx=(x-n/2)/(n/2),ny=(y-n/2)/(n/2),rr=nx*nx+ny*ny,k=(y*n+x)*4;
  if(rr>1)continue;
  const dot=nx*sx+Math.sqrt(1-rr)*sz,lit=Math.max(0,Math.min(1,(dot+.03)/.14));
  img.data[k]=12;img.data[k+1]=17;img.data[k+2]=42;img.data[k+3]=Math.round(205*(1-lit));
 }
 ctx.putImageData(img,0,0);moon.classList.toggle('dark-phase',sz<.18);
}
function drawClouds(){
 const c=$('clouds'),w=360,h=Math.max(150,Math.min(450,Math.round(w*root.clientHeight/root.clientWidth)));c.width=w;c.height=h;
 const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,k=(y*w+x)*4;
  const n=fbm(u*6+10,v*5+20), cloud=Math.max(0,n-.36);
  const band=Math.exp(-Math.pow((v-(.78-.53*u+.10*Math.sin(u*5)))/.31,2));
  const den=cloud*band;
  const grain=hash(x+40,y+90);
  im.data[k]=Math.round(52+48*u+25*grain);im.data[k+1]=Math.round(62+15*(1-u)+12*grain);im.data[k+2]=Math.round(114+29*grain);im.data[k+3]=Math.min(125,Math.round(den*350));
 }
 ctx.putImageData(im,0,0);
}

// Opening fireworks and the final day's golden-sky celebration.
const fw=$('fireworks'),fc=fw.getContext('2d');let fireToken=0;
function stopFireworks(){fireToken++;fc.clearRect(0,0,fw.width,fw.height);}
function playFireworks(isFinale=false,isOpening=false){
 if(reduced.matches)return;
 const token=++fireToken,r=seeded(20271231),bursts=[
  {x:.17,y:.28,at:380,color:[244,193,141]},
  {x:.84,y:.68,at:730,color:[198,174,244]},
  {x:.79,y:.16,at:1120,color:[255,206,183]},
  {x:.10,y:.69,at:1490,color:[177,208,255]},
  {x:.94,y:.36,at:1860,color:[255,176,205]},
  {x:.35,y:.78,at:2250,color:[248,224,172]},
  {x:.28,y:.10,at:2640,color:[212,188,255]},
  {x:.67,y:.85,at:3020,color:[255,186,192]},
  {x:.13,y:.44,at:3420,color:[242,214,162]},
  {x:.84,y:.22,at:3820,color:[183,211,255]},
  {x:.82,y:.77,at:4250,color:[255,221,167]}
 ];
 if(isOpening){
  // More than twice the ordinary eleven, spread across the whole sky.
  for(let i=0;i<13;i++)bursts.push({x:.13+r()*.74,y:.16+r()*.64,at:480+i*325,color:[[255,207,150],[255,176,213],[207,181,255],[186,221,255]][i%4]});
  bursts.sort((a,b)=>a.at-b.at);
 }
 for(const b of bursts){
  if(isFinale){b.at=Math.round(b.at*.55)+350;b.color=[255,203+Math.floor(r()*39),131+Math.floor(r()*57)];}
  b.particles=Array.from({length:isOpening?96:isFinale?90:66},(_,i)=>({a:i/(isOpening?96:isFinale?90:66)*Math.PI*2+r()*.1,s:.56+r()*.44,life:.72+r()*.28}));
 }
 const start=performance.now(),duration=isFinale?1650:2000;
 function frame(now){
  if(token!==fireToken)return;
  const w=sky.clientWidth,h=sky.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(fw.width!==Math.round(w*dpr)||fw.height!==Math.round(h*dpr)){fw.width=Math.round(w*dpr);fw.height=Math.round(h*dpr);}
  fc.setTransform(dpr,0,0,dpr,0,0);fc.clearRect(0,0,w,h);const elapsed=now-start;
  for(const b of bursts){
   const t=(elapsed-b.at)/duration;if(t<0||t>1)continue;
   const radius=Math.min(w,h)*(isOpening?.33:isFinale?.30:.265)*(1-Math.exp(-t*3.7));
   for(const p of b.particles){const alpha=Math.max(0,(1-t/p.life))*.85;if(!alpha)continue;
    const x=b.x*w+Math.cos(p.a)*radius*p.s,y=b.y*h+Math.sin(p.a)*radius*p.s+t*t*32;
    const [red,green,blue]=b.color;fc.strokeStyle='rgba('+red+','+green+','+blue+','+alpha+')';fc.lineWidth=1;fc.beginPath();fc.moveTo(x,y);fc.lineTo(x-Math.cos(p.a)*8*(1-t),y-Math.sin(p.a)*8*(1-t));fc.stroke();
   }
  }
  if(elapsed<bursts.at(-1).at+duration+100)requestAnimationFrame(frame);else fc.clearRect(0,0,w,h);
 }
 requestAnimationFrame(frame);
}
// Delicate intermittent shooting stars, and a separate zoom-flight effect.
const fx=$('effects'),ec=fx.getContext('2d');let effectToken=0;
function fitEffects(){const w=root.clientWidth,h=root.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(fx.width!==Math.round(w*dpr)||fx.height!==Math.round(h*dpr)){fx.width=Math.round(w*dpr);fx.height=Math.round(h*dpr);}ec.setTransform(dpr,0,0,dpr,0,0);return {w,h};}
function stopEffects(){effectToken++;ec.clearRect(0,0,fx.width,fx.height);}
function playFlight(){
 if(reduced.matches)return;
 const token=++effectToken,r=seeded(130+selected),stars=Array.from({length:92},()=>({angle:r()*Math.PI*2,d:r()*.88+.06,speed:r()*.9+.5,alpha:r()*.58+.18})),start=performance.now();
 function frame(now){
  if(token!==effectToken)return;const {w,h}=fitEffects(),t=Math.min(1,(now-start)/FLIGHT_MS);ec.clearRect(0,0,w,h);
  const strength=Math.sin(Math.PI*t),cx=w*.5,cy=h*.34,extent=Math.hypot(w,h)*.75;
  for(const p of stars){
   const dist=p.d*extent*(.5+2*t*t*p.speed),len=(2+strength*(15+30*p.speed))*Math.min(1,dist/100),dx=Math.cos(p.angle),dy=Math.sin(p.angle),x=cx+dx*dist,y=cy+dy*dist;
   ec.beginPath();ec.moveTo(x,y);ec.lineTo(x-dx*len,y-dy*len);ec.strokeStyle='rgba(242,226,255,'+(p.alpha*strength)+')';ec.lineWidth=1;ec.stroke();
  }
  if(t<1)requestAnimationFrame(frame);else ec.clearRect(0,0,w,h);
 }
 requestAnimationFrame(frame);
}
function shootStar(){
 if(selected||celebrating||!memory.hidden||needsGate()||openingInProgress||palaceActive||palaceTransitioning||!$('openingLetter').hidden||document.hidden||reduced.matches)return;
 const token=++effectToken,start=performance.now(),dir=Math.random()>.5?1:-1,y0=.20+Math.random()*.38;
 function frame(now){
  if(token!==effectToken)return;const {w,h}=fitEffects(),t=Math.min(1,(now-start)/1250);ec.clearRect(0,0,w,h);
  const x=(dir===1?.12+.76*t:.88-.76*t)*w,y=(y0+.28*t)*h,alpha=Math.sin(t*Math.PI),tail=Math.min(100,w*.18);
  const grad=ec.createLinearGradient(x-dir*tail,y-tail*.45,x,y);grad.addColorStop(0,'rgba(243,223,255,0)');grad.addColorStop(1,'rgba(255,242,216,'+alpha+')');
  ec.strokeStyle=grad;ec.lineWidth=1.5;ec.beginPath();ec.moveTo(x-dir*tail,y-tail*.45);ec.lineTo(x,y);ec.stroke();
  if(t<1)requestAnimationFrame(frame);else ec.clearRect(0,0,w,h);
 }
 requestAnimationFrame(frame);
}
function scheduleShooting(){setTimeout(()=>{shootStar();scheduleShooting();},14000+Math.random()*13000);}
// The entirely fictional, front-end-only terminal surprise. No access to any real system.
const mainframe=$('mainframe'),letter=$('openingLetter'),verifyDays=$('verifyDays'),accessForm=$('accessForm'),tester=$('dateTester');
const commandForm=$('commandForm'),commandInput=$('commandInput'),terminalLog=$('terminalLog'),meter=$('verificationMeter');
const COMMANDS=['','SCAN 01','SYNC 02','VERIFY 03','UNLOCK 04'];
let chosenVerification=0,gateBusy=false,scanToken=0,rainToken=0;
function terminalLine(text,success=false){
 const line=document.createElement('p');line.textContent=text;if(success)line.className='success';
 terminalLog.append(line);while(terminalLog.children.length>12)terminalLog.firstElementChild.remove();
 terminalLog.scrollTop=terminalLog.scrollHeight;
}
function updateGate(){
 const ordinal=ordinalDay(),limit=Math.max(0,Math.min(4,ordinal));
 for(const btn of verifyDays.querySelectorAll('[data-verify]')){
  const day=Number(btn.dataset.verify),verified=day<=gateVerified,chosen=day===chosenVerification;
  btn.disabled=verified||day!==gateVerified+1||day>limit||gateBusy;
  btn.classList.toggle('verified',verified);btn.classList.toggle('selected',chosen);btn.classList.toggle('scanning',chosen&&gateBusy);
  btn.querySelector('.verify-state').textContent=verified?'[ ✓ VERIFIED ]':day>limit?'[ LOCKED ]':chosen&&gateBusy?'[ PROCESSING ]':chosen?'[ SELECTED ]':day===gateVerified+1?'[ VERIFY ]':'[ PENDING ]';
 }
 accessForm.hidden=!(gateVerified===4&&ordinal>=4);
 commandForm.hidden=!(chosenVerification&&!gateBusy);
 meter.style.width=(gateVerified*25)+'%';
 $('terminalFooter').textContent=gateVerified===4?'STATUS: AUTHENTICATION REQUIRED':'STATUS: '+gateVerified+'/4 VERIFIED';
 $('terminalOutput').textContent=gateVerified===4?'> Verification complete. Enter access key.':gateBusy?'> Processing verification…':chosenVerification?'> Command console ready.':gateVerified>=limit?'> Awaiting next scheduled verification.':'> Select the next sequence.';
}
function verifyDay(day){
 if(openingInProgress||gateBusy||!needsGate()||day!==gateVerified+1||day>Math.min(4,ordinalDay()))return;
 chosenVerification=day;commandInput.value='';$('commandStatus').textContent='';
 $('commandPrompt').textContent='> TYPE '+COMMANDS[day]+' AND PRESS RUN';
 commandInput.placeholder=COMMANDS[day];
 terminalLine('> SEQUENCE '+String(day).padStart(2,'0')+' SELECTED');
 updateGate();commandInput.focus({preventScroll:true});
}
function normaliseKey(s){return String(s).trim().replace(/\s+/g,' ').toLowerCase();}
function runCommand(){
 const day=chosenVerification;
 if(!day||gateBusy||day!==gateVerified+1||ordinalDay()<day)return;
 if(normaliseKey(commandInput.value)!==normaliseKey(COMMANDS[day])){
  $('commandStatus').textContent='> COMMAND NOT RECOGNISED. TYPE '+COMMANDS[day]+'.';commandInput.select();return;
 }
 gateBusy=true;const token=++scanToken;terminalLine('> '+COMMANDS[day]);updateGate();
 const logs=['[···] CHECKING SEQUENCE','[···] VALIDATING DATE BLOCK','[···] CONFIRMING CHECKSUM','[ OK ] SEQUENCE VERIFIED'];
 const delay=reduced.matches?25:385;
 logs.forEach((line,i)=>setTimeout(()=>{
  if(token!==scanToken)return;terminalLine(line,i===3);meter.style.width=(gateVerified*25+(i+1)*6.25)+'%';
  if(i===3){
   gateVerified++;chosenVerification=0;gateBusy=false;commandInput.value='';updateGate();
   if(gateVerified===4)$('accessKey').focus({preventScroll:true});
   else verifyDays.querySelector('[data-verify="'+(gateVerified+1)+'"]')?.focus({preventScroll:true});
  }
 },delay*(i+1)));
}
verifyDays.addEventListener('click',e=>{const b=e.target.closest('[data-verify]');if(b)verifyDay(Number(b.dataset.verify));});
commandForm.addEventListener('submit',e=>{e.preventDefault();runCommand();});
$('insertCommand').addEventListener('click',()=>{if(chosenVerification){commandInput.value=COMMANDS[chosenVerification];commandInput.focus({preventScroll:true});}});
accessForm.addEventListener('submit',e=>{
 e.preventDefault();
 if(gateVerified!==4||ordinalDay()<4||openingInProgress)return;
 // Migrate the original default without replacing her personal content.js.
 const configured=normaliseKey(CONTENT.openingPassword||'');
 const correct=(!configured||configured===normaliseKey('I love you for Allah Habibti'))?normaliseKey('I love you so much for Allah habibti'):configured;
 if(normaliseKey($('accessKey').value)!==correct){$('accessStatus').textContent='> ACCESS KEY NOT RECOGNISED. TRY AGAIN.';$('accessKey').select();return;}
 $('accessStatus').textContent='> ACCESS GRANTED.';$('terminalFooter').textContent='STATUS: ACCESS GRANTED';
 $('accessKey').value='';launchOpening();
});
function launchOpening(){
 if(openingInProgress||gateVerified!==4||ordinalDay()!==4)return;
 openingInProgress=true;gatePassed=true;const token=++openingToken;
 mainframe.classList.add('auth-burst');accessForm.inert=true;commandForm.inert=true;verifyDays.inert=true;
 function later(fn,ms){setTimeout(()=>{if(token===openingToken)fn();},ms);}
 const revealSky=()=>{
  rainToken++;mainframe.hidden=true;mainframe.classList.remove('auth-success','auth-burst');$('countdown').hidden=true;
  root.classList.remove('sealed');document.title=SKY_TITLE;refreshToday();
  openPalace(true);
 };
 if(reduced.matches){later(revealSky,50);return;}
 terminalLine('> ACCESS KEY ACCEPTED',true);
 later(()=>{terminalLine('[ OK ] IDENTITY VERIFIED',true);$('terminalOutput').textContent='> Initialising release sequence…';},380);
 later(()=>{terminalLine('[ OK ] SEQUENCE 04 / COMPLETE',true);$('terminalFooter').textContent='STATUS: RELEASE SEQUENCE ACTIVE';},780);
 later(()=>{terminalLine('[ OK ] ACCESS GRANTED',true);$('terminalOutput').textContent='> ACCESS GRANTED';$('terminalFooter').textContent='STATUS: ACCESS GRANTED';},1200);
 later(()=>{
  mainframe.classList.remove('auth-burst');mainframe.classList.add('auth-success');
  later(()=>{
   $('terminal').hidden=true;const countdown=$('countdown');countdown.hidden=false;
   let count=4;countdown.textContent=String(count);
   function step(){if(count<=1){revealSky();return;}count--;countdown.textContent=String(count);later(step,750);}
   later(step,750);
  },800);
 },1650);
}
function showOpeningLetter(first){
 $('openingText').textContent=CONTENT.openingLetter||'Your opening letter is coming soon, inshaAllah.';
 $('beginJourney').textContent=first?'Begin the journey':'Back to the sky';
 letter.hidden=false;setInert(true);$('beginJourney').focus({preventScroll:true});
}
function closeOpeningLetter(){
 letter.hidden=true;root.classList.remove('opening-reveal');openingInProgress=false;setInert(false);$('todayButton').focus({preventScroll:true});
}
$('beginJourney').addEventListener('click',closeOpeningLetter);
function resetGate(){
 openingToken++;scanToken++;rainToken++;openingInProgress=false;gateVerified=0;gatePassed=false;chosenVerification=0;gateBusy=false;letter.hidden=true;
 root.classList.remove('opening-reveal');mainframe.classList.remove('auth-success','auth-burst','booting');
 $('terminal').hidden=false;$('countdown').hidden=true;accessForm.inert=false;verifyDays.inert=false;commandForm.inert=false;commandForm.hidden=true;
 $('accessKey').value='';$('accessStatus').textContent='';commandInput.value='';$('commandStatus').textContent='';terminalLog.replaceChildren();
}
// Decorative fictional code rain; it has no network or system access.
function startTerminalRain(){
 if(reduced.matches)return;
 const token=++rainToken,canvas=$('terminalRain'),ctx=canvas.getContext('2d'),glyphs='0123456789ABCDEF<>/{}[]',r=seeded(4012027);let cols=[],last=0;
 function frame(now){
  if(token!==rainToken||mainframe.hidden)return;
  if(now-last<65||document.hidden){requestAnimationFrame(frame);return;}last=now;
  const w=root.clientWidth,h=root.clientHeight,dpr=Math.min(devicePixelRatio||1,1.5),size=17;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)||!cols.length){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
   cols=Array.from({length:Math.ceil(w/size)},()=>-r()*h/size);
  }
  ctx.fillStyle='rgba(2,4,3,.12)';ctx.fillRect(0,0,w,h);ctx.font='12px monospace';ctx.fillStyle='#275f38';
  for(let i=0;i<cols.length;i++){
   ctx.fillText(glyphs[Math.floor(r()*glyphs.length)],i*size,cols[i]*size);
   if(cols[i]*size>h&&r()>.92)cols[i]=-r()*20;else cols[i]+=.8;
  }
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
}
// Interactive palace. All messages are personal copy for the gift; overrides
// can be supplied through CONTENT.palaceMessages without changing animations.
const palace=$('palace'),palaceRoom=$('palaceRoom'),palaceMobile=$('palaceMobileActions'),treasureDialog=$('treasureDialog'),sunsetTransition=$('sunsetTransition');
const PALACE_MESSAGES={
 gold:{title:'Gold',message:'InshaAllah, one day I can buy a million pounds worth of gold for our wedding, habibti.'},
 diamonds:{title:'Diamonds',message:'I would love to shower you in diamonds, habibti, yet even the most precious diamonds could never compare to you. You are one of Allah’s most beautiful blessings in my life, may Allah guide me to become a better man, strengthen my deen, and help me become someone worthy of your beautiful diamond of a heart and the love you give me. May He always keep our hearts close to Him and fill our future with endless barakah.'},
 ring:{title:'A little promise',message:'May Allah one day let me have the most beautiful marriage with you, where I can place the most beautiful ring upon your finger, and may that marriage last forever with you.'},
 flowers:{title:'Flowers',message:'Every day, inshaAllah, I want you to have beautiful flowers. Flowers reflect the beauty of Allah’s perfection, and you reflect the beauty of Allah’s most perfect creation.'},
 prayer:{title:'Prayer mat',message:'I will always worship Allah and make dua for the most perfect love and marriage with you that Allah could will, one that lasts from now until forever, inshaAllah. May Allah bless us to be move together from this Dunya into Jannatul Firdaus forever, habibti.'},
 quran:{title:'Qur’an',message:'May our love always grow, habibti, and may our hearts always find their way back to Allah. May we grow closer to Him, and through our closeness to Him, grow closer to one another. May we always walk the right path together, strengthening our sabr, deepening our tawakkul, and placing our trust entirely in His beautiful plans for us. When tests come our way, may we turn to Allah and he grow our love together and our love with him our patience, kindness and understanding. May our love be a means of bringing us closer to Him, and may Allah bless our journey together, walking the path to him, from this dunya to the gardens of Jannah, together forever habibti. Ameen.'},
 house:{title:'House',message:'inshallah habibti, may Allah grant be the ability tobuild you a home, a perfect home to house the perfect person and me with you'},
 sunset:{title:'Sunset',message:'There are two beautiful things in my sight: you and the sunset. And you’re the most beautiful, habibti.'}
};
function cancelHold(showHint=false){
 if(holdTimer)clearTimeout(holdTimer);holdTimer=0;
 if(heldButton){heldButton.classList.remove('holding');if(!holdTriggered)$('palaceHint').textContent=showHint?'Press and hold a little longer to discover its message.':'';}
 heldButton=null;holdOrigin=null;holdTriggered=false;
}
function showTreasure(key,trigger){
 if(!palaceActive||palaceTransitioning||!treasureDialog.hidden||!PALACE_MESSAGES[key])return;
 const custom=CONTENT.palaceMessages?.[key],entry=PALACE_MESSAGES[key];
 $('treasureTitle').textContent=typeof custom==='object'&&custom?.title?custom.title:entry.title;
 $('treasureMessage').textContent=typeof custom==='string'?custom:custom?.message||entry.message;
 $('treasureMessage').classList.toggle('long-message',$('treasureMessage').textContent.length>290);
 treasureFocus=trigger||document.activeElement;treasureDialog.hidden=false;palaceRoom.inert=true;palaceMobile.inert=true;$('palaceHint').textContent='';
 $('closeTreasure').focus({preventScroll:true});
}
function closeTreasure(restore=true){
 const wasOpen=!treasureDialog.hidden;treasureDialog.hidden=true;palaceRoom.inert=palaceTransitioning;palaceMobile.inert=palaceTransitioning;
 if(wasOpen&&restore&&treasureFocus instanceof HTMLElement)treasureFocus.focus({preventScroll:true});
}
for(const button of palace.querySelectorAll('[data-treasure]')){
 button.addEventListener('pointerdown',e=>{
  if(e.button!==0||!palaceActive||palaceTransitioning||!treasureDialog.hidden)return;
  cancelHold();heldButton=button;holdOrigin={x:e.clientX,y:e.clientY};button.classList.add('holding');$('palaceHint').textContent='Keep holding…';
  try{button.setPointerCapture(e.pointerId);}catch{}
  holdTimer=setTimeout(()=>{holdTriggered=true;button.classList.remove('holding');showTreasure(button.dataset.treasure,button);},680);
 });
 button.addEventListener('pointermove',e=>{if(heldButton===button&&holdOrigin&&Math.hypot(e.clientX-holdOrigin.x,e.clientY-holdOrigin.y)>24)cancelHold(false);});
 button.addEventListener('pointerup',()=>{if(heldButton===button)cancelHold(true);});
 button.addEventListener('pointercancel',()=>{if(heldButton===button)cancelHold(false);});
 button.addEventListener('contextmenu',e=>e.preventDefault());
 button.addEventListener('click',e=>{if(e.detail===0)showTreasure(button.dataset.treasure,button);});
}
$('closeTreasure').addEventListener('click',()=>closeTreasure());
treasureDialog.addEventListener('click',e=>{if(e.target===treasureDialog)closeTreasure();});
const TRANSITION_MESSAGES={
 sunrise:'As the sun rises, habibti, I thank Allah for granting me another day of life and for blessing my life with you. May He grant us a beautiful future where every sunrise is one we share, where we begin our mornings with gratitude to Him and spend our years growing closer to Allah and each other. May every tomorrow bring us closer to the future we make dua for. Ameen. ❤️',
 sunset:'As the day comes to an end, habibti, I thank Allah for another day with you in my life. May He answer the duas we carry in our hearts and bless us with a future where I never have to wish you goodnight from afar. May we spend countless days together, finding the most perfect peace and love in eachother and worshiping Allah for bringing our hearts together. Ameen.❤️'
};
let transitionFinish=null,transitionRun=0,transitionFrame=0,transitionProgress=0,transitionSunrise=false;
const transitionContinue=$('transitionContinue'),transitionMessage=$('transitionMessage');
const transitionWarm=$('transitionWarm'),transitionSun=$('transitionSun'),transitionHorizon=$('transitionHorizon'),transitionNight=$('transitionNight');
const TRANSITION_READING_PROGRESS=.26,TRANSITION_READING_MS=26000,TRANSITION_FINISH_MS=3700;
function transitionEase(a,b,x){
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);
}
function renderSkyTransition(progress){
 transitionProgress=Math.max(0,Math.min(1,progress));
 const p=transitionSunrise?1-transitionProgress:transitionProgress;
 const compact=root.clientWidth<=600;
 // The moonless transition sky is decorative; the actual calendar is untouched.
 // Set the values from one timeline, rather than depending on CSS animation playback rates.
 transitionWarm.style.setProperty('filter','brightness('+(1-.33*p).toFixed(4)+')');
 transitionNight.style.setProperty('opacity',transitionEase(.035,.94,p).toFixed(4));
 transitionHorizon.style.setProperty('filter','brightness('+(1-.52*p).toFixed(4)+')');
 const sunTop=reduced.matches?52:(compact?22+62*p:31+53*p);
 const sunAlpha=reduced.matches?1-transitionEase(.16,.78,p):1-transitionEase(.72,.94,p);
 transitionSun.style.setProperty('top',sunTop.toFixed(3)+'%');
 transitionSun.style.setProperty('opacity',sunAlpha.toFixed(4));
}
function stopSkyTransitionFrames(){
 transitionRun++;
 if(transitionFrame)cancelAnimationFrame(transitionFrame);
 transitionFrame=0;
}
function animateSkyTransition(to,duration,token,finished,ease){
 stopSkyTransitionFrames();
 const run=transitionRun,from=transitionProgress;
 let elapsed=0,last=null;
 function frame(now){
  if(run!==transitionRun||token!==palaceToken||sunsetTransition.hidden)return;
  // Count visible frames, so returning from a background tab cannot skip the ending.
  if(last!==null)elapsed+=Math.max(0,Math.min(100,now-last));
  last=now;
  const t=Math.min(1,elapsed/duration);
  renderSkyTransition(from+(to-from)*(ease?transitionEase(0,1,t):t));
  if(t<1)transitionFrame=requestAnimationFrame(frame);
  else{transitionFrame=0;if(finished)finished();}
 }
 transitionFrame=requestAnimationFrame(frame);
}
function resetTransitionMessage(){
 transitionMessage.hidden=false;transitionMessage.inert=false;transitionMessage.removeAttribute('aria-hidden');
}
function hideSkyTransition(){
 stopSkyTransitionFrames();transitionFinish=null;
 sunsetTransition.hidden=true;sunsetTransition.classList.remove('running','dissolve','sunrise','finishing','reading-hold','fallback-fast');
 resetTransitionMessage();
}
function startSkyTransition(direction,finish,token){
 if(token!==palaceToken)return;
 stopSkyTransitionFrames();resetTransitionMessage();
 transitionSunrise=direction==='sunrise';
 sunsetTransition.classList.remove('running','dissolve','finishing','reading-hold','fallback-fast');
 sunsetTransition.classList.toggle('sunrise',transitionSunrise);
 $('transitionTitle').textContent=transitionSunrise?'Sunrise':'Sunset';
 $('transitionText').textContent=TRANSITION_MESSAGES[direction];
 $('transitionText').scrollTop=0;
 transitionContinue.textContent=transitionSunrise?'Continue to the palace ❤️':'Continue to the stars ❤️';
 transitionContinue.disabled=false;transitionFinish=finish;
 renderSkyTransition(0);sunsetTransition.hidden=false;
 requestAnimationFrame(()=>{
  if(token!==palaceToken||!transitionFinish)return;
  sunsetTransition.classList.add('running');$('transitionText').focus({preventScroll:true});
  // Only the first 26% can play during reading. The remainder is always saved.
  animateSkyTransition(TRANSITION_READING_PROGRESS,TRANSITION_READING_MS,token,null,false);
 });
}
transitionContinue.addEventListener('click',()=>{
 if(!transitionFinish||sunsetTransition.hidden)return;
 const finish=transitionFinish,token=palaceToken;transitionFinish=null;transitionContinue.disabled=true;
 stopSkyTransitionFrames();
 sunsetTransition.classList.add('running','finishing');
 sunsetTransition.focus({preventScroll:true});
 transitionMessage.inert=true;transitionMessage.setAttribute('aria-hidden','true');
 // Do not reveal the destination here: the card goes first, then the sky finishes.
 setTimeout(()=>{
  if(token!==palaceToken||sunsetTransition.hidden)return;
  transitionMessage.hidden=true;
  animateSkyTransition(1,TRANSITION_FINISH_MS,token,()=>{
   // A visible final frame and a brief hold come before the original scene fade.
   setTimeout(()=>{if(token===palaceToken&&!sunsetTransition.hidden)finish();},650);
  },true);
 },300);
});
function resetPalace(){
 palaceToken++;cancelHold();palaceActive=false;palaceTransitioning=false;pendingGrandReveal=false;palace.hidden=true;palace.classList.remove('walking-out');root.classList.remove('inside-palace');
 hideSkyTransition();closeTreasure(false);$('palaceHint').textContent='';
}
function openPalace(grand=false,preserveTransition=false){
 if(needsGate()||palaceTransitioning)return;
 palaceToken++;if(!preserveTransition)hideSkyTransition();palaceActive=true;pendingGrandReveal=grand;palace.hidden=false;palace.classList.remove('walking-out');root.classList.add('inside-palace');
 palaceRoom.inert=false;palaceMobile.inert=false;treasureDialog.hidden=true;$('palaceHint').textContent='';setInert(true);stopEffects();stopFireworks();palace.tabIndex=-1;palace.focus({preventScroll:true});
}
function leavePalace(){
 if(!palaceActive||palaceTransitioning||!treasureDialog.hidden)return;
 cancelHold();palaceTransitioning=true;palaceRoom.inert=true;palaceMobile.inert=true;palace.classList.add('walking-out');
 const token=++palaceToken,grand=pendingGrandReveal;
 function later(fn,ms){setTimeout(()=>{if(token===palaceToken)fn();},ms);}
 function showSky(){
  palace.hidden=true;palaceActive=false;palaceTransitioning=false;pendingGrandReveal=false;root.classList.remove('inside-palace');palace.classList.remove('walking-out');
  if(grand)root.classList.add('opening-reveal');
  refreshToday();placeStars();setInert(grand);
  sunsetTransition.classList.add('dissolve');
  later(hideSkyTransition,reduced.matches?0:800);
  if(grand){
   playFireworks(false,true);later(()=>showOpeningLetter(true),reduced.matches?50:5900);
  }else{
   playFireworks();$('todayButton').focus({preventScroll:true});
  }
 }
 if(reduced.matches)startSkyTransition('sunset',showSky,token);
 else later(()=>startSkyTransition('sunset',showSky,token),600);
}
function returnToPalace(){
 if(needsGate()||openingInProgress||selected||celebrating||palaceActive||palaceTransitioning||!memory.hidden)return;
 palaceTransitioning=true;setInert(true);stopEffects();stopFireworks();
 const token=++palaceToken;
 startSkyTransition('sunrise',()=>{
  palaceTransitioning=false;openPalace(false,true);
  const revealToken=palaceToken;sunsetTransition.classList.add('dissolve');
  setTimeout(()=>{if(revealToken===palaceToken)hideSkyTransition();},reduced.matches?0:800);
 },token);
}
$('palaceExit').addEventListener('click',leavePalace);
$('palaceExitMobile').addEventListener('click',leavePalace);
$('returnPalace').addEventListener('click',returnToPalace);
function applyCalendarDate(){
 closeDay();if(!memory.hidden)closeMemory(false);
 resetGate();resetPalace();stopEffects();stopFireworks();
 lastCalendarKey=effectiveKey();refreshToday();
 const showGate=needsGate();
 root.classList.toggle('sealed',showGate);mainframe.hidden=!showGate;setInert(showGate);placeStars();
 document.title=showGate?'System Verification':SKY_TITLE;
 tester.classList.toggle('testing',!!simulatedDate);$('realDate').disabled=!simulatedDate;
 $('testDate').value=effectiveKey();
 if(showGate){updateGate();terminalLine('[ OK ] LOCAL TERMINAL READY',true);terminalLine('> WAITING FOR SEQUENCE INPUT');startTerminalRain();}
 else openPalace(false);
}
function checkCalendarDate(){
 if(effectiveKey()!==lastCalendarKey)applyCalendarDate();
 else refreshToday();
}
$('testDate').addEventListener('change',e=>{
 if(!e.target.value)return;
 const [year,month,day]=e.target.value.split('-').map(Number);
 const d=new Date(year,month-1,day,12);if(Number.isNaN(d.getTime()))return;
 simulatedDate=d;applyCalendarDate();
});
$('realDate').addEventListener('click',()=>{simulatedDate=null;applyCalendarDate();});
tester.hidden=CONTENT.showDateTester===false;root.classList.toggle("test-enabled",!tester.hidden);
buildStars();drawMoon();drawClouds();applyCalendarDate();scheduleShooting();
if(document.fonts?.ready)document.fonts.ready.then(()=>placeStars());
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{placeStars();drawClouds();},80)});
