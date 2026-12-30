// Private island life prototype. All progress is local and fictional.
(function(root){
'use strict';
const KEY='abbey.life.v1',VENUES=['town-hall','arcade','riffbox','has-hall','garden','kitchen','workshop'];
const fresh=()=>({version:1,plots:[0,0,0,0],herbs:0,tea:0,visits:{},journal:[],best:0});
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0;
function load(raw){try{
 const v=JSON.parse(raw),s=fresh();if(v?.version!==1)return s;
 if(Array.isArray(v.plots)&&v.plots.length===4)s.plots=v.plots.map(x=>integer(x,3));
 s.herbs=integer(v.herbs,99);s.tea=integer(v.tea,999);s.best=integer(v.best,16);
 for(const k of VENUES)s.visits[k]=integer(v.visits?.[k],999);
 if(Array.isArray(v.journal))s.journal=v.journal.filter(x=>typeof x==='string'&&x.length<=320).slice(-40);
 return s;
}catch{return fresh()}}
function game(s,action,index){
 if(action==='plot'&&Number.isInteger(index)&&index>=0&&index<4){
  const p=s.plots[index];if(p===3&&s.herbs===99)return 'The pantry is full. Brew a cup first.';
  s.plots[index]=(p+1)%4;if(p===3){s.herbs++;return 'Harvested one bundle of lemon balm.'}
  return ['Planted lemon balm.','Watered the seedling.','The plant is ready for harvest.'][p];
 }
 if(action==='tea'){if(!s.herbs)return 'Harvest lemon balm in Copperleaf Garden first.';if(s.tea>=999)return 'Your tea tally is full.';s.herbs--;s.tea++;return 'Brewed a fresh cup of lemon balm tea.'}
 return 'No change.';
}
function plan(title,seconds,clip){const n=Number(seconds),c=Number(clip);if(!Number.isFinite(n)||!Number.isFinite(c)||n<1||n>3600||c<1||c>60||!title.trim()||title.length>100)return null;
 const lines=['# '+title.trim(),'','Target runtime: '+n+' seconds','Maximum shot length: '+c+' seconds','Estimated shots: '+Math.ceil(n/c),'','| Shot | Start | Duration | Description |','|---|---:|---:|---|'];
 for(let start=0,i=1;start<n;start+=c,i++)lines.push('| '+i+' | '+start+'s | '+Math.min(c,n-start)+'s | Draft visual / action |');
 return lines.join('\n')+'\n';
}
const api={fresh,load,game,plan};if(typeof module==='object'&&module.exports){module.exports=api;return;}
let s;try{s=load(localStorage.getItem(KEY))}catch{s=fresh()}
let dlg,main,feedback,scene,stats,heading,notes,returnFocus,current,padLatch=false,arcade=null;
const el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e};
function save(){try{localStorage.setItem(KEY,JSON.stringify(s));return true}catch{return false}}
function notify(t){feedback.textContent=t+(save()?'':' (Browser storage unavailable; this session only.)');drawStats()}
function journal(t){s.journal.push(t.slice(0,320));s.journal=s.journal.slice(-40);save()}
function button(txt,fn,disabled=false){const b=el('button',txt,'commons-btn commons-btn--quiet');b.type='button';b.disabled=disabled;b.addEventListener('click',fn);return b}
function addButton(txt,fn,disabled){main.append(button(txt,fn,disabled))}
function labelInput(label,placeholder='',type='text'){const l=el('label',label,'life-field'),i=document.createElement('input');i.type=type;i.placeholder=placeholder;i.maxLength=100;l.append(i);main.append(l);return i}
function download(name,text){const u=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function drawStats(){stats.textContent='Lemon balm: '+s.herbs+'  ·  Tea brewed: '+s.tea+'  ·  Journal entries: '+s.journal.length}
function create(){
 dlg=document.createElement('dialog');dlg.className='abbey-life-dialog';dlg.setAttribute('aria-labelledby','life-title');
 const header=el('header',undefined,'life-head');heading=el('h2');heading.id='life-title';header.append(heading,button('Back to room',()=>dlg.close()));dlg.append(header);
 const interior=el('div',undefined,'life-interior');scene=document.createElement('canvas');scene.width=320;scene.height=144;scene.className='life-scene';scene.setAttribute('aria-label','Illustrated pixel-art venue interior');interior.append(scene);
 notes=el('p',undefined,'life-notes');interior.append(notes);dlg.append(interior);
 stats=el('p',undefined,'life-stats');dlg.append(stats);main=el('div',undefined,'life-actions');dlg.append(main);
 feedback=el('p','', 'life-feedback');feedback.setAttribute('role','status');dlg.append(feedback);
 dlg.addEventListener('keydown',e=>e.stopPropagation());
 dlg.addEventListener('close',()=>{arcade=null;padLatch=false;returnFocus?.focus()});
 document.body.append(dlg);
}
function drawScene(id){
 const c=scene.getContext('2d');c.imageSmoothingEnabled=false;
 const pal={garden:['#7eaf9b','#bed8ab','#806045'],kitchen:['#8a5c42','#e1bf90','#663d2d'],workshop:['#444e65','#b3a58d','#674a33'],arcade:['#293e53','#688ca1','#514259'],riffbox:['#622c43','#d6a971','#472938'],'town-hall':['#3b5360','#dfc9a8','#674b32'],'has-hall':['#283751','#879ca5','#4e4b56']};
 const [wall,trim,floor]=pal[id]||pal['town-hall'];
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const frame=(x,y,w,h,color)=>{rect(x,y,w,h,'#171318');rect(x+2,y+2,w-4,h-4,color);rect(x+3,y+3,w-6,2,trim)};
 rect(0,0,320,144,wall);
 for(let y=0;y<88;y+=12)for(let x=0;x<320;x+=24)rect(x+(y%24?12:0),y,22,1,trim+'44');
 rect(0,83,320,2,trim);rect(0,85,320,4,'#21191a');rect(0,89,320,55,floor);
 for(let y=90;y<144;y+=10)for(let x=0;x<320;x+=28)rect(x+(y%20?14:0),y,26,1,'#21191a55');
 for(const x of [20,268]){frame(x,14,32,44,'#27445a');rect(x+15,16,2,40,trim);rect(x+3,35,26,2,trim);rect(x+5,19,7,2,'#bdd9cd');rect(x+20,43,4,5,'#f2c96b')}
 const table=(x,y,w)=>{rect(x-5,y+24,w+10,5,'#17131855');frame(x,y,w,12,'#976c43');rect(x+3,y+5,w-6,2,'#c3945b');rect(x+4,y+12,5,15,'#2c201d');rect(x+5,y+13,2,13,'#94663d');rect(x+w-8,y+12,5,15,'#2c201d');rect(x+w-7,y+13,2,13,'#94663d')};
 if(id==='garden'){rect(0,0,320,88,'#879f71');for(let i=0;i<4;i++){
  const x=40+i*65,y=91;frame(x,y,45,26,'#795535');for(let k=0;k<3;k++){const z=x+9+11*k,p=s.plots[i];if(p===0){rect(z,y+10,2,2,'#a2784c');continue}const h=[0,4,8,14][p];rect(z,y-h+6,3,h,'#365c42');rect(z-3,y-h+3,5,3,'#a9c76e');rect(z+2,y-h+5,5,3,'#719854');if(p===3){rect(z-5,y-h+9,8,5,'#90b565');rect(z,y-h-1,4,4,'#d7d880')}}
 }for(let i=0;i<7;i++){const x=22+i*45;rect(x,20,3,65,'#6a543a');rect(x-6,20,15,6,'#baad7d')}rect(0,20,320,3,'#e3d4aa')}
 else if(id==='kitchen'){table(65,96,190);frame(79,31,70,54,'#ad8d62');for(let x=86;x<144;x+=18){frame(x,38,12,15,'#694735');frame(x,58,12,18,'#694735')}frame(185,32,57,54,'#6e605d');for(let k=0;k<3;k++)rect(191+k*15,40,8,6,'#c87454');rect(190,37,47,2,'#ac9991');frame(193,51,40,26,'#302b29');rect(197,55,32,14,'#754737');rect(202,72,18,2,'#bf9270');rect(195,80,5,6,'#292020');rect(227,80,5,6,'#292020');
  // A kettle, stacks of pottery, fresh herbs and a woven tabletop runner.
  rect(104,96,70,8,'#be9f6c');for(let i=0;i<7;i++)rect(107+i*9,98,4,4,'#884c40');
  frame(199,86,21,11,'#9b7146');rect(197,89,4,4,'#25221f');rect(218,88,7,3,'#b98c52');rect(206,83,7,3,'#453629');
  for(let i=0;i<2;i++){rect(149+i*13,90,9,7,'#e8d6b3');rect(151+i*13,91,5,3,'#644a35');rect(158+i*13,92,3,3,'#c1a582')}
  for(let i=0;i<3;i++){rect(73+i*12,88,9,8,'#8b6041');rect(75+i*12,84,5,5,'#67985f');rect(77+i*12,82,3,4,'#a3bc73')}
  frame(91,124,138,15,'#804b40');for(let i=0;i<12;i++)rect(98+i*10,129,5,3,'#d9b179');rect(93,126,134,1,'#e0c6a0');
  rect(159,18,21,17,'#524431');rect(161,20,17,13,'#d9c7a4');rect(168,21,2,10,'#9b8257');
  for(const x of [23,272]){rect(x,58,25,3,'#ba8955');rect(x+8,50,9,8,'#6b4d32');rect(x+11,45,3,7,'#759c5c');rect(x+7,46,6,3,'#98af73')}}
 else if(id==='arcade'){for(let i=0;i<4;i++){const x=62+i*49;frame(x,20,39,78,['#a06e37','#537e80','#88596d','#607e4a'][i]);frame(x+5,29,29,25,'#132929');rect(x+9,34,21,2,'#81cfaa');rect(x+14,41,12,3,'#f9c467');frame(x+4,60,31,10,'#594f4b');rect(x+10,62,4,4,'#f08175');rect(x+22,63,3,3,'#e5be6c')}}
 else if(id==='riffbox'){frame(86,9,148,67,'#1b202d');rect(92,15,136,55,'#9aa89e');rect(94,46,132,24,'#394d56');for(let x=96;x<228;x+=28)rect(x,32,16,13,'#61786c');for(let i=0;i<6;i++)for(let j=0;j<2;j++)frame(49+i*37,89+j*23,27,17,'#9b3946')}
 else if(id==='workshop'){table(62,95,196);for(let i=0;i<5;i++){frame(74+i*33,35,23,32,'#806b48');rect(83+i*33,42,6,16,'#d9b16a')}rect(125,84,65,7,'#e6d5b7');for(let x=130;x<185;x+=8)rect(x,86,4,1,'#855f4e')}
 else if(id==='has-hall'){frame(60,20,58,62,'#635b56');for(let i=0;i<9;i++)rect(65+i*5,26+(i%3)*3,3,20,['#b09168','#8a655e','#a2a27f'][i%3]);table(115,92,128);c.strokeStyle='#d1a65d';c.lineWidth=3;c.beginPath();c.arc(181,49,26,0,Math.PI*2);c.stroke();rect(179,24,3,51,'#b78e4d');rect(156,47,51,3,'#b78e4d')}
 else{table(65,92,190);frame(93,17,134,44,'#d8c7a8');for(let i=0;i<4;i++)rect(105,28+i*6,90-i*7,2,'#765c41');for(let i=0;i<4;i++)frame(72+i*48,111,27,20,'#76503b')}
}
function render(){
 main.replaceChildren();drawStats();drawScene(current.id);
 if(current.id==='garden'){
  main.append(el('p','Tend four private plots at your own pace. Plant → water → grow → harvest.'));
  const grid=el('div',undefined,'life-grid');s.plots.forEach((p,i)=>grid.append(button('Plot '+(i+1)+' · '+['Plant seed','Water seedling','Tend plant','Harvest'][p],()=>{const t=game(s,'plot',i);if(p===3&&s.plots[i]===0)journal('Harvested lemon balm at Copperleaf Garden.');render();notify(t)})));main.append(grid);
 }else if(current.id==='kitchen'){
  main.append(el('p','Make a real in-game cup from the herbs in your private garden inventory.'));
  addButton('Brew lemon balm tea',()=>{const before=s.tea,t=game(s,'tea');if(s.tea>before)journal('Brewed tea at Hearth & Kettle.');render();notify(t)});
 }else if(current.id==='town-hall'){
  main.append(el('p','Read the existing village dispatch above. Add a private note; it does not publish or assign real work.'));
  const input=labelInput('Your note','A thought about the island…');addButton('Pin to my journal',()=>{const t=input.value.trim();if(!t)return notify('Write a short note first.');journal('Town Hall: '+t);input.value='';notify('Pinned to your private journal.')});
  addButton('Export my island journal',()=>download('abbey-journal.txt',s.journal.join('\n')+'\n'));
  const journalList=el('ul',undefined,'life-journal');s.journal.slice(-6).forEach(t=>journalList.append(el('li',t)));main.append(journalList);
 }else if(current.id==='arcade'){
  main.append(el('p','Lantern Match · find the eight matching pairs. No timers; take your time.'));
  if(!arcade){const deck=[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7];for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}arcade={deck,matched:new Set(),open:[],moves:0}}
  const a=arcade,icons=['✿','☀','✦','♜','◆','☾','♧','♫'],grid=el('div',undefined,'life-match');a.deck.forEach((v,i)=>grid.append(button(a.matched.has(i)||a.open.includes(i)?icons[v]:'?',()=>{
   if(a.matched.has(i)||a.open.includes(i))return;
   if(a.open.length===2)a.open=[];a.open.push(i);
   if(a.open.length===2){a.moves++;if(a.deck[a.open[0]]===a.deck[a.open[1]]){a.open.forEach(x=>a.matched.add(x));a.open=[];if(a.matched.size===16){s.best=16;journal('Completed Lantern Match in '+a.moves+' moves.')}}}
   render();notify(a.matched.size===16?'All eight pairs matched! '+a.moves+' moves.':a.open.length===2?'Not a match. Choose a new lantern.':a.matched.size/2+' / 8 matches. '+a.moves+' moves.');
  },a.matched.has(i))));main.append(grid);addButton('New game',()=>{arcade=null;render();notify('New lantern puzzle.')});
 }else if(current.id==='riffbox'){
  main.append(el('p','Choose a fictional Abbey short for tonight’s program. Your selection is a journal entry, not actual film playback.'));
  for(const [title,synopsis] of [['The Last Lantern','A fox carries a single lantern through a fogbound village, discovering that every neighbor has a different story about the light.'],['Copperleaf Courier','A windstorm strands a tiny delivery boat and a gardener improvises a new route home.'],['Moon over the Observatory','An apprentice charts a rare comet, then invites the whole island to see it.']]){
   const card=el('article',undefined,'life-card');card.append(el('h3',title),el('p',synopsis),button('Choose for tonight',()=>{journal('Front Row selection: '+title);notify('Added '+title+' to your journal.')}));main.append(card)
  }
 }else if(current.id==='has-hall'){
  main.append(el('p','Keep your own exploration notebook. This does not add to established HAS canon.'));
  for(const t of ['Sketch the brass astrolabe','Study a star chart','Record an island route'])addButton(t,()=>{journal('Observatory: '+t);notify('Recorded in your private notebook.')});
 }else if(current.id==='workshop'){
  main.append(el('p','Shot Planner · turn a target video duration into a reusable shot-list draft. No Google Flow account, network requests or generation credits.'));
  const title=labelInput('Project title','Island travelogue'),secs=labelInput('Target seconds','60','number'),clip=labelInput('Maximum shot seconds','8','number');
  secs.value='60';clip.value='8';
  addButton('Export shot-list Markdown',()=>{const p=plan(title.value,secs.value,clip.value);if(!p)return notify('Enter a title, 1–3600 total seconds and 1–60 seconds per shot.');download('abbey-shot-list.md',p);journal('Workshop: exported a shot-list draft.');notify('Shot list exported. Nothing uploaded.');});
 }
}
function open(venue,lines,focus){if(!VENUES.includes(venue.id))return;if(!dlg)create();current=venue;returnFocus=focus;heading.textContent=venue.name;notes.textContent=lines.join(' · ');s.visits[venue.id]=Math.min(999,(s.visits[venue.id]||0)+1);feedback.textContent='Private island activity · no shared world changes.';save();render();if(!dlg.open)dlg.showModal()}
function pad(i){if(!dlg?.open)return;if(i.cancel){dlg.close();return}const items=[...dlg.querySelectorAll('button:not(:disabled),input')],idx=items.indexOf(document.activeElement),dir=Math.abs(i.sy)>.5?Math.sign(i.sy):Math.abs(i.sx)>.5?Math.sign(i.sx):0;if(dir&&!padLatch)items[(idx+dir+items.length)%items.length]?.focus();padLatch=Boolean(dir);if(i.accept&&document.activeElement?.tagName==='BUTTON')document.activeElement.click()}
root.AbbeyLife={open,pad,journal,entries:()=>s.journal.slice(),isOpen:()=>Boolean(dlg?.open)};
})(globalThis);
