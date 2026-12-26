const test=require('node:test');const assert=require('node:assert/strict');
const {CHUNK,MIN,MAX,HUB_W,HUB_H,LANDING,LANDMARKS,TRAIL,inBuildClearing,BUILD_CLEARING,trailDistance,nearbyLandmark,inBounds,inHub,createFrontier}=require('../abbey-commons/frontier-world.js');
test('large coordinate domain remains sparse and original island is protected',()=>{
 const f=createFrontier({maxChunks:8});assert.equal(MAX-MIN+1,65536);assert.equal(f.stats().chunks,0);
 assert.equal(inHub(239,179),true);assert.equal(inHub(240,179),false);assert.equal(f.sample(HUB_W+1,90).tile,0);assert.equal(f.sample(100,HUB_H+1).tile,0);
 assert.equal(inBounds(MIN,MIN),true);assert.equal(inBounds(MAX,MAX),true);assert.equal(inBounds(MAX+1,0),false);assert.equal(f.sample(MAX+1,0).tile,0);
 for(let i=0;i<1000;i++)f.sample(MIN+(i*61)%65000,MIN+(i*97)%65000);
 assert.equal(f.stats().chunks,8);assert.equal(f.stats().bytes,8*CHUNK*CHUNK*2);
});
test('frontier landing is walkable and deterministic across seams and cache eviction',()=>{
 const a=createFrontier({seed:20261225,maxChunks:4}),b=createFrontier({seed:20261225,maxChunks:64});
 for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
  const p=a.sample(LANDING.tx+x,LANDING.ty+y);assert.ok(p.tile>=2);assert.equal(a.treeAt(LANDING.tx+x,LANDING.ty+y),null);
 }
 for(let i=-130;i<130;i++)for(let j=30;j<40;j++){
  const x=384+i,y=32*j+1;assert.deepEqual(a.sample(x,y),b.sample(x,y));
 }
 assert.ok(a.stats().chunks<=4);assert.ok(b.stats().chunks<=64);
 const seed2=createFrontier({seed:19});assert.ok(Array.from({length:50},(_,i)=>a.sample(600+i*8,300).tile!==seed2.sample(600+i*8,300).tile).some(Boolean));
});
test('frontier has multiple terrain types and elevation, not a flat empty courtyard',()=>{
 const f=createFrontier();const types=new Set(),elev=new Set();
 for(let x=-1024;x<=1024;x+=19)for(let y=-1024;y<=1024;y+=19){const p=f.sample(x,y);types.add(p.tile);elev.add(p.elev);}
 assert.ok(types.size>=5);assert.ok(elev.size>=3);assert.ok(f.stats().bytes<=64*32*32*2);
});

test('island controller travels to frontier, draws tiles, and returns to original town in a canvas fixture',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const root=path.join(__dirname,'../abbey-commons');
 const frames=[];
 let draws=0;
 const makeCanvas=()=>({width:480,height:300,addEventListener(){},getContext(){
   return {fillRect(){},fillText(){},measureText(s){return {width:s.length*5}},createImageData(w,h){return {data:new Uint8Array(w*h*4)}},putImageData(){},drawImage(img){assert.ok(img,'undefined or missing terrain sprite');draws++;}};
 }});
 const realm=vm.createContext({console,structuredClone,document:{createElement:makeCanvas,activeElement:null},
 navigator:{getGamepads:()=>[]},Image:class{constructor(){this.complete=false;}},
 addEventListener(){},matchMedia:()=>({matches:true}),requestAnimationFrame:fn=>frames.push(fn),
 fetch:async()=>({ok:false})});
 realm.window=realm;
 for(const file of ['frontier-world.js','pixel-atlas.js','island-world.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),realm,{filename:file});
 const hud={textContent:''};const dialogueBox={hidden:true},dialogueSpeaker={textContent:''},dialogueText={textContent:''};let homeOpened=false;const interactBtn={addEventListener(type,fn){this[type]=fn;}};
 const ctl=realm.AbbeyIslandWorld.createIslandWorld({canvas:makeCanvas(),hudRegion:hud,hudPrompt:{textContent:''},interactBtn,dialogueBox,dialogueSpeaker,dialogueText,initialMood:'morning',onOpenStewardHome:()=>{homeOpened=true;}});
 const world=JSON.parse(fs.readFileSync(path.join(root,'data/world-state.json'),'utf8'));
 ctl.init(world,{});
 assert.match(hud.textContent,/Town Square/);
 const estateCount=ctl.getEstates().length;
 assert.equal(estateCount,world.residents.length);
 ctl.fastTravelTo('frontier');
 for(let i=0;i<6;i++)frames.shift()();
 assert.match(hud.textContent,/Frontier · 320, 90/);
 const saved=ctl.getPosition();assert.equal(Math.floor(saved.tx),320);
 assert.equal(ctl.restorePosition({tx:Infinity,ty:2}),false);
 assert.equal(ctl.restorePosition({tx:32768,ty:90}),false);
 ctl.fastTravelTo('town-square');assert.equal(ctl.restorePosition(saved),true);
 assert.equal(Math.floor(ctl.getPosition().tx),320);

 assert.ok(draws>0);
 const landmark=LANDMARKS[0];assert.equal(ctl.restorePosition({tx:landmark.tx+.5,ty:landmark.ty-1+.5}),true);
 for(let i=0;i<2;i++)frames.shift()();
 assert.match(hud.textContent,/Copperbloom Meadow/);
 assert.match(interactBtn.textContent,/Read Copperbloom Meadow/);
 interactBtn.click();assert.equal(dialogueBox.hidden,false);assert.match(dialogueText.textContent,/Bramblewatch Rise/);
 ctl.fastTravelTo('town-square');
 for(let i=0;i<6;i++)frames.shift()();
 assert.match(hud.textContent,/Town Square/);
 assert.equal(ctl.getEstates().length,estateCount);
 ctl.fastTravelTo('steward-estate');for(let i=0;i<6;i++)frames.shift()();
 assert.match(hud.textContent,/Steward's Estate/);
 assert.match(interactBtn.textContent,/Enter the Steward's Cottage/);
 interactBtn.click();assert.equal(homeOpened,true);
 assert.equal(ctl.getEstates().length,estateCount);

});

test('authored trail connects all three landmark clearings across chunks without trees or water',()=>{
 const f=createFrontier(),blocked=new Set(LANDMARKS.map(l=>l.tx+','+l.ty));let todo=[LANDING],seen=new Set([LANDING.tx+','+LANDING.ty]);
 for(let i=0;i<todo.length;i++){const p=todo[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const tx=p.tx+dx,ty=p.ty+dy,key=tx+','+ty;if(!seen.has(key)&&!blocked.has(key)&&f.sample(tx,ty).tile===6){seen.add(key);todo.push({tx,ty});}}}
 for(const l of LANDMARKS){assert.equal(nearbyLandmark(l.tx,l.ty).id,l.id);assert.equal(f.treeAt(l.tx,l.ty),null);assert.ok([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>seen.has((l.tx+dx)+','+(l.ty+dy))),l.label+' not reachable');}
 assert.ok(seen.size>150);for(const p of todo){assert.ok(trailDistance(p.tx,p.ty)<=1.8||(inBuildClearing(p.tx,p.ty)&&p.ty===BUILD_CLEARING.aisleY));assert.equal(f.treeAt(p.tx,p.ty),null);}
 assert.ok(f.stats().chunks<=64);
});
