// Personal cottage: a local-only furnishing draft. No credentials or network.
(function(root){
 'use strict';
 const W=6,H=5,KEY='abbey.steward-home.v1';
 const KINDS=['hearth','armchair','bookshelf','rug','lamp','table','stove','pantry','kettle','bed','chest','tub','mirror','shelf','plant'];
 const ROOMS=[
  {id:'living',name:'Living Room',desc:'A warm hearth, books and a place to settle after travelling.',items:[['hearth',2,0],['armchair',0,1],['bookshelf',5,0],['rug',2,2]]},
  {id:'kitchen',name:'Kitchen',desc:'Make a cosy kitchen around the stove and pantry.',items:[['stove',0,0],['pantry',5,0],['table',2,2],['kettle',1,0]]},
  {id:'bedroom',name:'Bedroom',desc:'A quiet corner to rest, read and keep your treasures.',items:[['bed',1,0],['chest',5,0],['lamp',3,0],['rug',2,2]]},
  {id:'bathroom',name:'Bathroom',desc:'Clean stone tiles, brass fixtures and a little space for plants.',items:[['tub',0,0],['mirror',3,0],['shelf',5,0],['plant',5,2]]}
 ];
 const item=(kind,x,y)=>({kind,x,y});
 const ENTRY={x:2,y:4}, STEPS=[[1,0],[-1,0],[0,1],[0,-1]];
 const defaultState=()=>({schema_version:1,rooms:Object.fromEntries(ROOMS.map(r=>[r.id,r.items.map(([kind,x,y])=>item(kind,x,y))]))});
 function validCell(x,y){return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<W&&y>=0&&y<H;}
 function validate(data){
  if(!data||data.schema_version!==1||!data.rooms||Array.isArray(data.rooms)||typeof data.rooms!=='object')return null;
  if(Object.keys(data.rooms).length!==ROOMS.length)return null;
  const result={schema_version:1,rooms:{}};
  for(const {id} of ROOMS){
   const values=data.rooms[id];if(!Array.isArray(values)||values.length>W*H)return null;
   const positions=new Set();result.rooms[id]=[];
   for(const p of values){
    if(!p||!KINDS.includes(p.kind)||!validCell(p.x,p.y)||positions.has(p.x+','+p.y))return null;
    positions.add(p.x+','+p.y);result.rooms[id].push(item(p.kind,p.x,p.y));
   }
  }
  return result;
 }
 function change(data,id,x,y,kind){
  if(!validCell(x,y)||!ROOMS.some(r=>r.id===id)||(kind!==null&&!KINDS.includes(kind)))return false;
  data.rooms[id]=data.rooms[id].filter(p=>p.x!==x||p.y!==y);
  if(kind)data.rooms[id].push(item(kind,x,y));return true;
 }
 function walkable(data,id,x,y){return validCell(x,y)&&Array.isArray(data.rooms[id])&&!data.rooms[id].some(p=>p.x===x&&p.y===y&&p.kind!=='rug');}
 function spawn(data,id){
  if(walkable(data,id,ENTRY.x,ENTRY.y))return {...ENTRY};
  const candidates=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(walkable(data,id,x,y))candidates.push({x,y});
  return candidates.sort((a,b)=>Math.abs(a.x-ENTRY.x)+Math.abs(a.y-ENTRY.y)-Math.abs(b.x-ENTRY.x)-Math.abs(b.y-ENTRY.y))[0]||null;
 }
 function pathTo(data,id,from,to){
  if(!from||!walkable(data,id,from.x,from.y)||!walkable(data,id,to.x,to.y))return null;
  const queue=[{pos:from,path:[]}],seen=new Set([from.x+','+from.y]);
  for(let i=0;i<queue.length;i++){const {pos,path}=queue[i];if(pos.x===to.x&&pos.y===to.y)return path;
   for(const [dx,dy] of STEPS){const n={x:pos.x+dx,y:pos.y+dy},key=n.x+','+n.y;if(!seen.has(key)&&walkable(data,id,n.x,n.y)){seen.add(key);queue.push({pos:n,path:[...path,n]});}}
  }return null;
 }
 function pixelIcon(kind,doc){
  const canvas=doc.createElement('canvas');canvas.width=24;canvas.height=24;canvas.className='home-furniture-icon';canvas.setAttribute('aria-hidden','true');
  const c=canvas.getContext('2d');const px=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const ink='#221812', wood='#96643c', light='#d3a573',gold='#edbd63',blue='#3b5d82',cream='#eae1ce',green='#4e6b47',stone='#82786a';
  const box=(x,y,w,h,fill)=>{px(x,y,w,h,ink);px(x+1,y+1,w-2,h-2,fill);};
  switch(kind){
   case 'hearth':box(3,3,18,19,stone);box(7,9,10,11,ink);px(9,14,6,5,'#e27235');px(11,12,3,7,gold);break;
   case 'armchair':box(5,3,14,15,blue);box(2,8,5,12,blue);box(17,8,5,12,blue);box(5,13,14,8,blue);px(6,21,3,2,wood);px(15,21,3,2,wood);break;
   case 'bookshelf':case 'pantry':case 'shelf':box(4,2,16,20,wood);for(let y=6;y<19;y+=6){px(6,y,12,2,light);if(kind==='bookshelf'){px(7,y-3,3,3,blue);px(11,y-4,3,4,green);px(15,y-2,2,2,gold);}}break;
   case 'rug':box(2,7,20,12,blue);box(5,9,14,8,cream);px(8,11,8,4,'#9e2f1e');break;
   case 'lamp':px(11,12,2,9,wood);box(5,3,14,10,gold);px(8,5,8,3,cream);px(7,21,10,2,ink);break;
   case 'table':box(2,7,20,8,wood);px(4,9,15,2,light);px(4,15,3,7,ink);px(17,15,3,7,ink);break;
   case 'stove':box(3,5,18,17,stone);box(6,12,12,8,ink);px(7,6,3,3,ink);px(14,6,3,3,ink);break;
   case 'kettle':box(6,8,12,10,stone);px(10,4,6,2,wood);px(8,6,2,2,ink);px(17,10,5,3,stone);px(3,10,3,5,ink);break;
   case 'bed':box(4,2,16,20,wood);box(6,4,12,5,cream);box(6,9,12,11,blue);px(7,11,10,1,gold);break;
   case 'chest':box(3,8,18,13,wood);px(5,9,14,3,light);px(11,12,3,5,gold);break;
   case 'tub':box(2,7,20,12,cream);px(5,9,14,7,'#81b1c2');px(16,4,3,4,gold);px(5,20,2,2,wood);px(17,20,2,2,wood);break;
   case 'mirror':box(5,2,14,20,gold);box(8,4,8,14,'#9bb9c4');px(9,6,2,5,cream);break;
   case 'plant':box(7,13,10,9,wood);px(11,4,2,10,green);box(4,3,8,7,green);box(13,5,8,7,green);break;
  }
  return canvas;
 }
 function mount(container,{onClose=()=>{},storage}={}){
  if(storage===undefined){try{storage=root.localStorage;}catch{storage=null;}}
  const doc=container.ownerDocument;
  const node=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const button=(text,click,cls='commons-btn commons-btn--quiet')=>{const n=node('button',cls,text);n.type='button';n.addEventListener('click',click);return n;};
  let state=defaultState(), room='living', cursor={x:2,y:3}, palette='plant',lastPad=0,live=true;
  let mode='walk', player=null, dir='down', stride=0, routeToken=0,timer=null;
  const frames=root.AbbeyPixelAtlas?.createStewardFrames?.();
  try { const saved=validate(JSON.parse(storage?.getItem(KEY)));if(saved)state=saved; } catch {/* default on invalid/blocked storage */}
  player=spawn(state,room);if(!player)mode='decorate';
  const wrap=node('section','steward-home');wrap.setAttribute('aria-label','Steward cottage');
  const head=node('div','steward-home-head');const title=node('h3','shelf-title',"The Steward's Cottage");const exit=button('Return to island',()=>{stopRoute();live=false;onClose();});head.append(title,exit);
  const intro=node('p','shelf-bio','Walk around your cottage, or switch to Decorate to arrange furniture. Room changes stay in this browser until you export them. Controller: stick moves, Y switches mode, A places, X removes, bumpers change room and triggers change furniture.');
  const tabs=node('div','room-tabs');tabs.setAttribute('aria-label','Select room');
  const modes=node('div','room-tabs');modes.setAttribute('aria-label','Cottage mode');
  const walkBtn=button('Walk',()=>setMode('walk'),'room-tab');const editBtn=button('Decorate',()=>setMode('decorate'),'room-tab');modes.append(walkBtn,editBtn);
  const roomHeading=node('h4','shelf-items-head'); const roomDesc=node('p','courtyard-hint');
  const layout=node('div','steward-home-layout');const grid=node('div','steward-room-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','Room furnishing grid');
  const tools=node('div','steward-room-tools');const select=node('select','steward-furniture-select');select.setAttribute('aria-label','Furniture type');
  for(const kind of KINDS){const opt=node('option','',kind.charAt(0).toUpperCase()+kind.slice(1));opt.value=kind;select.append(opt);}select.value=palette;
  select.addEventListener('change',()=>{palette=select.value;});
  const status=node('p','courtyard-hint');status.setAttribute('role','status');
  function save(){
    try {if(!storage)throw new Error('unavailable');storage.setItem(KEY,JSON.stringify(state));status.textContent='Room draft saved in this browser.';}
    catch {status.textContent='Browser storage unavailable; export your draft to retain it.';}
  }
  function stopRoute(){routeToken++;if(timer!==null){clearTimeout(timer);timer=null;}}
  function setMode(value){stopRoute();if(value==='walk'&&!player)player=spawn(state,room);if(value==='walk'&&!player){status.textContent='Clear a tile in Decorate mode before walking.';return;}mode=value;render(true);}
  function go(x,y){
   stopRoute();const route=pathTo(state,room,player,{x,y});if(!route){status.textContent='That tile is blocked or unreachable.';return;}
   const token=routeToken;function step(){if(!live||token!==routeToken||mode!=='walk')return;const n=route.shift();if(!n){stride=0;render(true);return;}
    if(!walkable(state,room,n.x,n.y))return;const dx=n.x-player.x,dy=n.y-player.y;dir=dx<0?'left':dx>0?'right':dy<0?'up':'down';player=n;stride=stride%2+1;render(true);timer=setTimeout(step,125);}
   step();
  }
  function render(focus=false){
    const current=ROOMS.find(r=>r.id===room);roomHeading.textContent=current.name;roomDesc.textContent=current.desc;
    walkBtn.setAttribute('aria-pressed',String(mode==='walk'));editBtn.setAttribute('aria-pressed',String(mode==='decorate'));
    for(const t of tabs.children)t.setAttribute('aria-pressed',String(t.dataset.roomId===room));
    grid.className='steward-room-grid steward-room-grid--'+room;grid.replaceChildren();
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const furniture=state.rooms[room].find(p=>p.x===x&&p.y===y);
      const cell=button('',()=>{if(mode==='walk')go(x,y);else{cursor={x,y};render(true);}},'steward-room-cell');
      cell.dataset.x=String(x);cell.dataset.y=String(y);
      cell.setAttribute('aria-label',`Tile ${x+1}, ${y+1}${furniture?' — '+furniture.kind:' — empty'}`);
      const atPlayer=player?.x===x&&player?.y===y;const selected=mode==='walk'?atPlayer:cursor.x===x&&cursor.y===y;cell.setAttribute('aria-pressed',String(selected));
      cell.tabIndex=selected?0:-1;
      if(furniture){cell.append(pixelIcon(furniture.kind,doc),node('span','steward-furniture-name',furniture.kind));}
      if(atPlayer){cell.setAttribute('aria-label',`Tile ${x+1}, ${y+1}${furniture?' — '+furniture.kind:' — empty'} — Steward`);const marker=node('span','steward-player-marker');marker.setAttribute('aria-hidden','true');if(frames){const avatar=node('canvas','steward-room-avatar');avatar.width=20;avatar.height=28;avatar.getContext('2d').drawImage(frames[dir][stride],0,0);marker.append(avatar);}else marker.textContent='♟';cell.append(marker);}
      grid.append(cell);if(selected&&focus)cell.focus();
    }
  }
  function pickRoom(id){stopRoute();room=id;cursor={x:2,y:3};player=spawn(state,room);stride=0;if(!player)mode='decorate';render(false);}
  for(const r of ROOMS){const b=button(r.name,()=>pickRoom(r.id),'room-tab');b.dataset.roomId=r.id;tabs.append(b);}
  function move(dx,dy){if(mode==='walk'){if(player)go(player.x+dx,player.y+dy);return;}cursor={x:Math.max(0,Math.min(W-1,cursor.x+dx)),y:Math.max(0,Math.min(H-1,cursor.y+dy))};render(true);}
  function place(kind){if(mode!=='decorate'){status.textContent='Switch to Decorate to place or remove furniture.';return;}if(kind&&kind!=='rug'&&((player?.x===cursor.x&&player?.y===cursor.y)||(cursor.x===ENTRY.x&&cursor.y===ENTRY.y))){status.textContent='Keep the Steward and doorway clear.';return;}if(change(state,room,cursor.x,cursor.y,kind)){if(!player)player=spawn(state,room);save();render(true);}}
  grid.addEventListener('keydown',e=>{
    let dx=0,dy=0;
    if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a')dx=-1;else if(e.key==='ArrowRight'||e.key.toLowerCase()==='d')dx=1;else if(e.key==='ArrowUp'||e.key.toLowerCase()==='w')dy=-1;else if(e.key==='ArrowDown'||e.key.toLowerCase()==='s')dy=1;else return;
    e.preventDefault();e.stopPropagation();move(dx,dy);
  });
  const file=node('input','');file.type='file';file.accept='application/json,.json';file.hidden=true;
  file.addEventListener('change',async()=>{
    try{const selected=file.files[0];if(!selected||selected.size>16384)throw new Error('too large');const candidate=validate(JSON.parse(await selected.text()));if(!candidate)throw new Error('invalid');stopRoute();state=candidate;player=spawn(state,room);if(!player)mode='decorate';save();render();}
    catch{status.textContent='Import rejected. Your existing room draft is unchanged.';}
    finally{file.value='';}
  });
  tools.append(node('label','courtyard-hint','Furniture'),select,button('Place on selected tile',()=>place(palette),'commons-btn commons-btn--primary'),button('Remove from selected tile',()=>place(null)),button('Export cottage JSON',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)+'\n'],{type:'application/json'}));const a=node('a');a.href=url;a.download='abbey-steward-cottage.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }),button('Import cottage JSON',()=>file.click()),file,status);
  layout.append(grid,tools);wrap.append(head,intro,tabs,modes,roomHeading,roomDesc,layout);container.replaceChildren(wrap);render();
  return {close(){stopRoute();live=false;},isOpen:()=>live,pad(input){
    if(!live)return;if(input.cancel){stopRoute();live=false;onClose();return;}
    if(input.prev||input.next){const i=ROOMS.findIndex(r=>r.id===room);pickRoom(ROOMS[(i+(input.next?1:-1)+ROOMS.length)%ROOMS.length].id);}
    if(input.toggle)setMode(mode==='walk'?'decorate':'walk');
    if(input.palettePrev||input.paletteNext){const i=KINDS.indexOf(palette);palette=KINDS[(i+(input.paletteNext?1:-1)+KINDS.length)%KINDS.length];select.value=palette;}
    if(input.accept&&mode==='decorate')place(palette);if(input.remove&&mode==='decorate')place(null);
    if(Date.now()-lastPad>150&&(Math.abs(input.sx)>.5||Math.abs(input.sy)>.5)){lastPad=Date.now();if(Math.abs(input.sx)>Math.abs(input.sy))move(Math.sign(input.sx),0);else move(0,Math.sign(input.sy));}
  }};
 }
 const api={W,H,KINDS,ROOMS,defaultState,validate,change,walkable,spawn,pathTo,mount};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AbbeyStewardHome=api;
})(globalThis);
