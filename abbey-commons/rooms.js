// Private walking layer. Only transient position, bookmarks and fictional activities live here.
(function(root){
'use strict';
const KEY='abbey.rooms.v22', W=15,H=8, start=112;
const xy=i=>[24+i%W*24,88+Math.floor(i/W)*16];
const delta={ArrowUp:-W,ArrowDown:W,ArrowLeft:-1,ArrowRight:1};
const routes=['living','kitchen','bathroom','bedroom'];
const titles={'town-hall':'Open journal',arcade:'Play Lantern Match',riffbox:'Choose a film',garden:'Tend garden',kitchen:'Brew tea',workshop:'Plan shots','has-hall':'Study charts'};
function layout(site,id,own){
 const house=site.house, index=routes.indexOf(id), items=[];
 function put(kind,label,x,y,w=1,h=1,action=kind,to){
   const cells=Array.from({length:w*h},(_,i)=>x+i%w+(y+Math.floor(i/w))*W);
   items.push({kind,label,cells,w,h,action,to,at:cells[cells.length-w]+Math.floor(w/2)+W});
 }
 if(house){
   for(const [x,dir] of [[4,-1],[10,1]]){
     const dest=site.house.rooms.find(r=>r.id===routes[(index+dir+4)%4]);
     if(dest)put('door',dest.name,x,0,1,1,'door',dest.id);
   }
 }
 const room=house?id:site.id;
 put('exit','Outside',7,7);items.at(-1).at=start-W;
 if(!house)put(site.id,titles[site.id],6,2,3,1,'venue');
 if(room==='bathroom'){
   put('mirror','Look in mirror',1,0,2,1);put('towels','Fold towels',12,0,2,1);
   put('tub','Wash paws',2,4,3,1);put('plant','Mist fern',11,4);
 }else{
   put(room==='kitchen'?'pantry':'shelf',room==='kitchen'?'Check pantry':'Read a book',0,0,3,1);
   put(house&&room==='living'?'fire':room==='kitchen'?'stove':'plant',house&&room==='living'?'Warm up':room==='kitchen'?'Warm kettle':'Mist fern',12,0,3,1);
   if(room==='bedroom')put('bed',own?'Rest in bed':'Admire quilt',1,3,4,2,own?'rest':'quilt');
   else put('chair','Sit down',2,4,2);
   if(house&&room==='living')put('desk',own?'Work at desk':'View ledger',10,4,3,1,own?'work':'guest');
   else if(house&&room==='bedroom')put('chest','Inspect keepsakes',10,4,3);
   else if(house)put('table','Set the table',10,4,3);
   else put('bench','Rest here',10,5,3,1,'rest');
 }
 return items;
}
function valid(items,i){return Number.isInteger(i)&&i>=0&&i<W*H&&!items.some(p=>p.cells.includes(i))}
function adjacent(i,j){return Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))===1}
function route(items,from,to){
 if(!valid(items,from)||!valid(items,to))return null;
 const q=[from],prev=new Map([[from,null]]);
 for(const i of q){
   if(i===to){const result=[];for(let n=i;n!==from;n=prev.get(n))result.unshift(n);return result}
   for(const d of Object.values(delta)){const j=i+d;if(adjacent(i,j)&&valid(items,j)&&!prev.has(j)){q.push(j);prev.set(j,i)}}
 }
 return null;
}
if(typeof module==='object'&&module.exports){module.exports={layout,route,valid,adjacent,xy,start,routes};return}
const stories=[
 ['The Salt Bell','At low tide a bell rang under the pier. The keeper took a bucket down to the flats and came back with a very cross crab wearing a brass thimble.'],
 ['A Lantern for Two','Each evening the ferryman lit the near lamp. Each evening a second flame answered from the water. One night he rowed out with two cups of tea.'],
 ['The Spare Key','A wren built her nest in the lock of the old library. For six weeks every reader came and went by the window. The librarian left a stool on either side.']
];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let dlg,canvas,title,sub,status,actions,prompt,extra,use,sprint,view,session,restore,frame,held,padHeld,shift=false,run=false;
const el=(tag,cls,t)=>{const n=document.createElement(tag);n.className=cls;if(t)n.textContent=t;return n};
function button(label,fn){const b=el('button','',label);b.type='button';b.addEventListener('click',fn);return b}
function read(){try{const x=JSON.parse(localStorage.getItem(KEY));if(x?.v===1)return x}catch{}return {}}
let bookmark=read().page;
if(!Number.isInteger(bookmark)||!stories[bookmark])bookmark=0;
function save(){
 const s=session;
 try{localStorage.setItem(KEY,JSON.stringify({v:1,page:bookmark,inside:s?{site:s.site.id,id:s.id,pos:s.pos,pose:s.pose,avatar:s.avatar.name}:null}))}
 catch{if(sub)sub.textContent='Storage unavailable · session only'}
}
function resetInput(){held=padHeld=null;shift=false}
function finish(){
 if(!session)return;
 const target=session.focus;session=null;resetInput();cancelAnimationFrame(frame);save();
 dlg.close();dlg.classList.remove('quiet');target?.focus({preventScroll:true});
}
function clearPose(){session.pose='';extra.replaceChildren();status.textContent=session.description}
function create(){
 dlg=el('dialog','walk-room');dlg.setAttribute('aria-labelledby','walk-title');
 const top=el('div','walk-head'),names=el('div','');title=el('h2','');title.id='walk-title';sub=el('div','walk-sub');
 names.append(sub,title);
 view=button('Scenic',()=>{const q=dlg.classList.toggle('quiet');view.textContent=q?'Controls':'Scenic';canvas.focus()});
 top.append(names,view,button('Leave',finish));
 canvas=el('canvas','walk-scene');canvas.width=384;canvas.height=224;canvas.tabIndex=0;
 canvas.setAttribute('aria-label','Walk with arrows or WASD. Hold Shift to run. Press E to use nearby furniture. Tab to choose a destination.');
 const bar=el('div','walk-bar'),arrows=el('div','walk-pad');
 for(const [k,label] of Object.entries({ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→'})){
   const b=button(label,e=>{if(!e.detail)step(k)});b.setAttribute('aria-label','Move '+k.slice(5).toLowerCase());
   b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held=k;step(k)};
   b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{held=null};arrows.append(b);
 }
 sprint=button('Run',()=>{run=!run;sprint.textContent=run?'Walk':'Run';sprint.setAttribute('aria-pressed',String(run))});
 use=button('Use',interact);use.className='walk-use';
 prompt=el('span','walk-prompt');bar.append(arrows,sprint,prompt,use);
 status=el('p','walk-status');status.setAttribute('role','status');extra=el('div','walk-extra');
 actions=el('div','walk-actions');actions.setAttribute('aria-label','Walk to and use');
 dlg.append(top,canvas,bar,actions,status,extra,el('div','walk-help','Tap the floor or a destination  ·  Arrows / WASD  ·  E to use  ·  Shift to run  ·  Esc to leave'));
 document.body.append(dlg);
 dlg.oncancel=e=>{e.preventDefault();cancel()};
 dlg.onkeydown=e=>{
   e.stopPropagation();
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   const k=key(e);
   if(k in delta){e.preventDefault();if(!e.repeat){held=k;step(k)}}
   else if(k==='Shift')shift=true;
   else if(k==='e'||((k==='Enter'||k===' ')&&e.target===canvas)){e.preventDefault();if(!e.repeat)interact()}
 };
 dlg.onkeyup=e=>{if(key(e)===held)held=null;if(e.key==='Shift')shift=false};
 window.addEventListener('blur',resetInput);
 canvas.onclick=e=>{
   const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*384/b.width,y=(e.clientY-b.top)*224/b.height;
   const p=session.items.slice().reverse().find(f=>{
     const [a,t]=xy(f.cells.at(-1));return x>=a-24*f.w+12&&x<=a+12&&y>=t-(f.cells[0]<15?68:38)&&y<t+10;
   });
   if(p)go(p);else if(y>=80&&y<208&&x>=12&&x<372)walk(Math.floor((x-12)/24)+W*Math.floor((y-80)/16));
 };
}
function key(e){return ({a:'ArrowLeft',s:'ArrowDown',d:'ArrowRight',w:'ArrowUp',e:'e'})[e.key.toLowerCase()]||e.key}
function cancel(){
 if(dlg.classList.contains('quiet'))view.click();
 else if(session.pose||session.path.length||session.target){session.path=[];session.target=null;clearPose();save()}
 else finish();
}
function enter(site,lines,avatar,focus){
 if(!dlg)create();
 const own=!!site.house&&site.name===avatar.name;
 session={site,avatar,own,focus,lines,last:performance.now(),distance:0,facing:1};
 view.textContent='Scenic';resetInput();
 const data=restore?.site===site.id&&restore.avatar===avatar.name?restore:null;
 loadRoom(site.house&&routes.includes(data?.id)?data.id:'living',null,data);
 dlg.showModal();canvas.focus({preventScroll:true});dlg.scrollTop=0;
 frame=requestAnimationFrame(loop);
}
function loadRoom(id,previous,data){
 const s=session,room=s.site.house?.rooms.find(r=>r.id===id);
 s.items=layout(s.site,id,s.own);s.id=id;s.pose='';s.target=null;s.path=[];s.move=null;s.opening=null;
 s.pos=s.items.find(i=>i.kind==='door'&&i.to===previous)?.at??start-W;
 if(valid(s.items,data?.pos))s.pos=data.pos;
 [s.x,s.y]=xy(s.pos);
 title.textContent=room?.name||s.site.name;
 sub.textContent=(room?s.site.house_name:'Abbey Commons')+'  /  '+s.avatar.name+(room&&!s.own?' · Guest':'');
 s.description=room?.description||'Walk up to the central station to '+titles[s.site.id].toLowerCase()+'.';
 clearPose();actions.replaceChildren();
 for(const p of s.items){
   const b=button(p.label,()=>go(p));b.dataset.kind=p.kind;b.title='Walk to · '+p.label;actions.append(b);
 }
 if(data?.pose){const item=s.items.find(p=>p.action===data.pose&&p.at===s.pos);if(item&&['rest','chair','shelf','work'].includes(item.action))act(item)}
 s.background=root.AbbeyRoomArt.backdrop(s);save();
}
function walk(i,target=null){
 const s=session, path=route(s.items,s.move?.to??s.pos,i);
 if(!path){status.textContent='That space is occupied.';return}
 clearPose();s.path=path;s.target=target;save();
}
function go(p){resetInput();if(!session.opening)walk(p.at,p)}
function nearest(){const s=session;return s.items.find(p=>p.at===s.pos)||s.items.find(p=>p.cells.some(c=>adjacent(c,s.pos)))}
function interact(){
 const s=session;if(s.opening)return;
 if(s.pose){clearPose();save();return}
 if(s.target)return;
 const p=nearest();
 if(p)go(p);else status.textContent='Move beside furniture or choose a destination.';
}
function step(k){
 const s=session;if(!s||s.opening)return;
 if(s.pose){clearPose();save()}
 s.path=[];s.target=null;
 if(s.move)return;
 const to=s.pos+delta[k];
 if(adjacent(s.pos,to)&&valid(s.items,to))s.path=[to];
 else status.textContent='Path blocked. '+(nearest()?.label||'Try another direction.') ;
}
function act(p){
 const s=session,a=p.action;
 if(a==='exit'){finish();return}
 if(a==='door'){s.opening={p,until:performance.now()+(motion.matches?0:320)};resetInput();return}
 if(a==='venue'){resetInput();root.AbbeyLife.open(s.site,s.lines,canvas);return}
 s.pose=a;
 const say=t=>status.textContent=t;
 if(a==='shelf'){
   const turn=()=>{say(stories[bookmark].join('  •  '));save()};
   turn();extra.append(button('Next story',()=>{bookmark=(bookmark+1)%stories.length;turn()}),
     button('My journal',()=>say(root.AbbeyLife.entries().slice(-3).join('  /  ')||'Your journal is empty. Write at your desk or Town Hall.')));
 }else if(a==='work'){
   say('The ledger is open. Choose a project to add to your island journal.');
   for(const job of ['Sketch the ferry','Map the lagoon','Draft a lantern pattern'])extra.append(button(job,()=>{
     root.AbbeyLife.journal(s.avatar.name+' · '+job);say('Journal entry added · '+job);
   }));
 }else say(({chair:'Settled into the cushions. Listen to the rafters creak.',rest:'Resting. Move or choose Get up when you are ready.',guest:'A private ledger. Only the resident preview can work here.',quilt:'The quilt is neatly tucked in. Guests leave the bed as they found it.',fire:'A sliver of pine catches. The room smells of resin.',plant:'Tiny beads of water settle on the fronds.',tub:'Warm water and a little lemon balm soap. All clean.',mirror:'A familiar face looks back. A good day for a walk.',towels:'Three towels folded and ready for the next visit.',pantry:'Tea tin, biscuit jar, two cups. Brew your harvest at Hearth & Kettle.',stove:'A thin curl of steam rises from the spout.',table:'Two plates and a jug of water, ready for supper.',chest:'Painted initials on the lid. The clasp stays closed.'})[a]);
 save();
}
function loop(now){
 const s=session;if(!s)return;
 frame=requestAnimationFrame(loop);
 const dt=Math.max(0,Math.min(60,now-s.last));s.last=now;
 if(root.AbbeyLife.isOpen())return;
 if(s.opening&&now>=s.opening.until)loadRoom(s.opening.p.to,s.id);
 if(!s.move&&!s.opening){
   if(!s.path.length&&s.target){const t=s.target;s.target=null;act(t);if(!session)return}
   if(!s.path.length&&(held||padHeld)&&!s.pose)step(held||padHeld);
   if(s.path.length){const to=s.path.shift(),[x,y]=xy(to);s.move={to,x,y,progress:0};if(x!==s.x)s.facing=Math.sign(x-s.x)}
 }
 if(s.move){
   const m=s.move,[x,y]=xy(s.pos),len=Math.hypot(x-m.x,y-m.y);
   const old=m.progress;
   m.progress=Math.min(1,old+dt*((shift||run) ? .185 : .103)/len);
   s.distance+=len*(m.progress-old);
   if(!motion.matches||m.progress===1){s.x=x+(m.x-x)*m.progress;s.y=y+(m.y-y)*m.progress}
   if(m.progress===1){s.pos=m.to;s.move=null;save()}
 }
 s.state=s.opening?'opening':s.move?(shift||run?'run':'walk'):s.pose||'idle';
 const near=nearest();
 const label=s.pose?'Get up':near?.label||'Use';
 if(use.textContent!==label)use.textContent=label;
 const line=s.target?'To '+s.target.label:({chair:'Seated',shelf:'Reading',work:'Writing',rest:'Resting',walk:'Walking',run:'Running',opening:'Opening door'})[s.state]||'Explore';
 if(prompt.textContent!==line)prompt.textContent=line;
 canvas.dataset.state=s.state;canvas.dataset.cell=String(s.pos);
 root.AbbeyRoomArt.paint(canvas,s,motion.matches?0:now,motion.matches);
}
function pad(i){
 if(i.cancel){cancel();return}
 if(i.toggle)sprint.click();
 padHeld=Math.max(Math.abs(i.sy),Math.abs(i.sx))<.45?null:Math.abs(i.sy)>Math.abs(i.sx)?(i.sy>0?'ArrowDown':'ArrowUp'):(i.sx>0?'ArrowRight':'ArrowLeft');
 if(padHeld){if(session.pose)clearPose();session.target=null;session.path=[];canvas.focus()}
 const choices=[...actions.children,...extra.children],index=choices.indexOf(document.activeElement);
 if(i.next||i.prev)choices[(index+(i.next?1:-1)+choices.length)%choices.length].focus();
 else if(i.accept){if(index>=0){choices[index].click();canvas.focus()}else interact()}
}
root.AbbeyRooms={enter,pad,isOpen:()=>!!session,resume(residents,controller){
 const data=read().inside;if(!data)return;
 restore=data;controller.resumeRoom(data.site);restore=null;
}};
})(globalThis);
