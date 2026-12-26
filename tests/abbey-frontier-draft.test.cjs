const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const F=require('../abbey-commons/frontier-world.js'),D=require('../abbey-commons/frontier-draft.js');
const plot=F.BUILD_CLEARING;
const cells=[];
for(let y=plot.minY;y<=plot.maxY;y++)for(let x=plot.minX;x<=plot.maxX;x++)if(F.isBuildCell(x,y))cells.push({tx:x,ty:y});
const empty={schema_version:1,plot_id:D.PLOT_ID,placements:[]};
test('camp has exactly 28 separate editable tiles; every filled camp keeps trail, aisle and perimeter walkable',()=>{
  assert.equal(cells.length,D.MAX_PLACEMENTS);
  const model=D.createDraft(),terrain=F.createFrontier();
  for(const p of cells){assert.equal(terrain.sample(p.tx,p.ty).tile,4);assert.equal(terrain.treeAt(p.tx,p.ty),null);
    assert.equal(model.apply('fence',p.tx,p.ty).ok,true);}
  const unavailable=[{tx:120,ty:124},{tx:96,ty:46},{tx:320,ty:90},{tx:397,ty:142},{tx:391,ty:142},{tx:386,ty:140},{tx:393,ty:145},{tx:-32768,ty:32767}];
  for(const p of unavailable)assert.equal(model.apply('gazebo',p.tx,p.ty).ok,false);
  for(const c of cells)assert.ok([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>F.inBuildClearing(c.tx+dx,c.ty+dy)&&!F.isBuildCell(c.tx+dx,c.ty+dy)), 'never trap an unfilled cell');
  const todo=[F.LANDING],seen=new Set([F.LANDING.tx+','+F.LANDING.ty]),signs=new Set(F.LANDMARKS.map(l=>l.tx+','+l.ty));
  for(let i=0;i<todo.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const tx=todo[i].tx+dx,ty=todo[i].ty+dy,key=tx+','+ty;
    if(seen.has(key)||signs.has(key)||model.isSolidAt(tx,ty)||terrain.sample(tx,ty).tile!==6)continue;
    seen.add(key);todo.push({tx,ty});
  }
  assert.ok(seen.has(plot.entry.tx+','+plot.entry.ty));
  for(let x=plot.minX;x<=plot.maxX;x++)assert.ok(seen.has(x+','+plot.aisleY),'public aisle disconnected');
});
test('placements, erase, replacement and stable export are bounded with walkable flowers and path',()=>{
  const draft=D.createDraft(),p=cells[0],q=cells[1];
  for(const [kind,solid] of [['flower',false],['path',false],['lantern',true],['gazebo',true]]){
    assert.equal(draft.apply(kind,p.tx,p.ty).changed,true);assert.equal(draft.isSolidAt(p.tx,p.ty),solid);
  }
  assert.equal(draft.apply('oak',q.tx,q.ty,{tx:q.tx+.2,ty:q.ty+.8}).ok,false);
  assert.equal(draft.apply('oak',q.tx,q.ty).ok,true);
  assert.equal(draft.apply('oak',q.tx,q.ty).changed,false);
  const snap=draft.snapshot();snap.placements[0].kind='evil';assert.equal(draft.at(p.tx,p.ty),'gazebo');
  const saved=JSON.stringify(draft.snapshot()),other=D.createDraft();assert.equal(other.replace(saved).ok,true);assert.equal(JSON.stringify(other.snapshot()),saved);
  assert.equal(other.apply('erase',p.tx,p.ty).ok,true);assert.equal(other.at(p.tx,p.ty),null);assert.equal(other.isSolidAt(p.tx,p.ty),false);
});
test('import rejects invalid, oversized, duplicates, numeric coercions, extra keys, wrong plot or occupied tile atomically',()=>{
  const draft=D.createDraft(),p=cells[0];draft.apply('flower',p.tx,p.ty);
  const baseline=JSON.stringify(draft.snapshot());const valid={...empty,placements:[{kind:'bench',...p}]};
  const invalid=[null,[],{}, {...valid,plot_id:'steward-estate'},{...valid,schema_version:2},{...valid,token:'must not be accepted'},
    {...valid,placements:[{kind:'bench',...p},{kind:'path',...p}]},{...valid,placements:[{kind:'cabin',...p}]},
    {...valid,placements:[{kind:'bench',tx:String(p.tx),ty:p.ty}]},{...valid,placements:[{kind:'bench',tx:p.tx,ty:142}]},
    {...valid,placements:[{kind:'bench',...p,owner:'someone'}]},{...valid,placements:Array.from({length:29},()=>({kind:'bench',...p}))}];
  for(const bad of invalid){assert.equal(draft.replace(JSON.stringify(bad)).ok,false);assert.equal(JSON.stringify(draft.snapshot()),baseline);}
  assert.equal(draft.replace(' '.repeat(8193)).ok,false);assert.equal(draft.replace('{').ok,false);
  assert.equal(draft.replace(JSON.stringify(valid),{tx:p.tx+.5,ty:p.ty+.5}).ok,false);assert.equal(JSON.stringify(draft.snapshot()),baseline);
  assert.equal(draft.replace(JSON.stringify(valid),{tx:395.5,ty:142.5}).ok,true);
});
test('actual island engine canvas fixture: user click applies prop, blocks walk, erases, saves and restores, separate from the estate',()=>{
 const root=path.join(__dirname,'../abbey-commons');const frames=[],inputs={};let draws=0,changed=[],notices=[],home=false,gamepad=null;
 function canvas(){return {width:480,height:300,focus(){},getBoundingClientRect(){return{left:0,top:0,width:480,height:300}},addEventListener(t,fn){this[t]=fn;},getContext(){return{
  fillRect(){},fillText(){},measureText(s){return{width:s.length*5}},createImageData(w,h){return{data:new Uint8Array(w*h*4)}},putImageData(){},drawImage(i){assert.ok(i);draws++;}
 };}};}
 const realm=vm.createContext({console,structuredClone,document:{createElement:canvas,activeElement:null},navigator:{getGamepads:()=>gamepad?[gamepad]:[]},
   Image:class{constructor(){this.complete=false}},addEventListener(t,fn){inputs[t]=fn;},matchMedia:()=>({matches:true}),
   requestAnimationFrame:fn=>frames.push(fn),fetch:async()=>({ok:false})});realm.window=realm;
 for(const f of ['frontier-world.js','frontier-draft.js','pixel-atlas.js','island-world.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),realm,{filename:f});
 const c=canvas(),hud={textContent:''},prompt={textContent:''},btn={addEventListener(t,fn){this[t]=fn;}};
 const world=JSON.parse(fs.readFileSync(path.join(root,'data/world-state.json'),'utf8')),estate=JSON.parse(fs.readFileSync(path.join(root,'data/steward-builds.json'),'utf8'));
 const opts={canvas:c,hudRegion:hud,hudPrompt:prompt,interactBtn:btn,initialMood:'morning',onFrontierDraftNotice:m=>notices.push(m),onFrontierDraftChanged:d=>changed.push(JSON.stringify(d)),onOpenStewardHome:()=>{home=true}};
 const ctl=realm.AbbeyIslandWorld.createIslandWorld(opts);ctl.init(world,{stewardBuilds:estate});
 assert.equal(ctl.setFrontierDraftMode(true),true);ctl.fastTravelTo('frontier-camp');for(let i=0;i<6;i++)frames.shift()();
 assert.match(hud.textContent,/Lantern Rest Practice Camp/);assert.match(prompt.textContent,/LOCAL CAMP DRAFT/);
 assert.equal(ctl.restorePosition({tx:391.5,ty:142.5}),true);
 function clickTile(tx,ty){const p=ctl.getPosition();
  const wx=Math.round((tx-ty)*16),wy=Math.round((tx+ty)*8-16);
  const px=Math.round((p.tx-p.ty)*16),py=Math.round((p.tx+p.ty)*8-16);
  c.click({clientX:wx-px+240,clientY:wy-py+158});
 }
 ctl.setFrontierTool('bench');clickTile(391,141);
 assert.equal(ctl.getFrontierDraft().placements.length,1);assert.equal(ctl.restorePosition({tx:391.5,ty:141.5}),false);
 ctl.setFrontierTool('erase');clickTile(391,141);assert.equal(ctl.getFrontierDraft().placements.length,0);
 assert.equal(ctl.restorePosition({tx:391.5,ty:141.5}),true);
 ctl.setFrontierTool('oak');clickTile(391,141);assert.equal(ctl.getFrontierDraft().placements.length,0);assert.match(notices.at(-1),/Move off/);
 assert.equal(ctl.restorePosition({tx:391.5,ty:142.5}),true);
 ctl.setFrontierTool('path');clickTile(391,141);assert.equal(ctl.getFrontierDraft().placements[0].kind,'path');
 const saved=changed.at(-1),previous=JSON.stringify(ctl.getStewardBuilds());
 assert.equal(ctl.importFrontierDraft(JSON.stringify({...empty,placements:[{kind:'oak',tx:120,ty:124}]})).ok,false);
 assert.equal(JSON.stringify(ctl.getFrontierDraft()),saved);
 ctl.setFrontierTool('lantern');btn.click();assert.equal(ctl.getFrontierDraft().placements.length,2); // default facing down, adjacent
 assert.equal(ctl.restorePosition({tx:392.5,ty:142.5}),true);
 ctl.setFrontierTool('fence');
 gamepad={connected:true,id:'fixture',axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:i===0}))};
 frames.shift()();assert.equal(ctl.getFrontierDraft().placements.length,3);
 frames.shift()();assert.equal(ctl.getFrontierDraft().placements.length,3);gamepad=null;
 assert.equal(ctl.setFrontierDraftMode(false),false);ctl.fastTravelTo('steward-estate');
 for(let i=0;i<6;i++)frames.shift()();assert.match(hud.textContent,/Steward's Estate/);btn.click();assert.equal(home,true);
 assert.equal(JSON.stringify(ctl.getStewardBuilds()),previous);assert.equal(ctl.getEstates().length,6);assert.ok(draws>0);
 const c2=canvas(),again=realm.AbbeyIslandWorld.createIslandWorld({...opts,canvas:c2});again.init(world,{stewardBuilds:estate,frontierDraftText:saved});
 assert.equal(JSON.stringify(again.getFrontierDraft()),saved);
});
test('website loads local-only draft module and separate controls without shared publish route',()=>{
 const base=path.join(__dirname,'../abbey-commons'),html=fs.readFileSync(path.join(base,'index.html'),'utf8'),js=fs.readFileSync(path.join(base,'commons.js'),'utf8');
 assert.ok(html.indexOf('src="frontier-draft.js')<html.indexOf('src="island-world.js'));
 const panel=html.split('id="frontierDraftBar"')[1].split('id="stewardBuildBar"')[0];
 assert.match(panel,/Private to this browser/);assert.match(panel,/No login, no publication/);assert.match(panel,/Export draft JSON/);assert.match(panel,/Import draft JSON/);
 assert.doesNotMatch(panel,/btnStewardPublish|stewardPatInput/);assert.match(js,/abbey\.frontier-camp-draft\.v1/);
 const wiring=js.slice(js.indexOf('function wireFrontierDraft()'),js.indexOf('function wireStewardMode()'));
 assert.doesNotMatch(wiring,/fetch\(|sessionStorage|PAT|Authorization/);
});

test('real page draft wiring exports parseable JSON and imports only bounded files',async()=>{
 const base=path.join(__dirname,'../abbey-commons'),js=fs.readFileSync(path.join(base,'commons.js'),'utf8');
 const wiring=js.slice(js.indexOf('function wireFrontierDraft()'),js.indexOf('function wireStewardMode()'));
 const elements={};function element(id){return elements[id]||(elements[id]={addEventListener(t,fn){this[t]=fn;},querySelectorAll(){return[];}});}
 let exported=null,imported=null,notices=[];
 const payload={...empty,placements:[{kind:'lantern',tx:391,ty:141}]};
 const context=vm.createContext({document:{getElementById:element,createElement:()=>({click(){assert.equal(this.download,'lantern-rest-camp-draft.json');}})},
 frontierDraftToggle:element('toggle'),frontierDraftBar:{hidden:true},setFrontierDraftOpen(){},islandController:{getFrontierDraft:()=>payload,importFrontierDraft:s=>{imported=s;}},
 islandCanvas:{focus(){}},window:{AbbeyFrontierDraft:D},frontierNotice:s=>notices.push(s),setTimeout:fn=>fn(),
 Blob:class{constructor(parts,opts){assert.equal(opts.type,'application/json');exported=parts.join('');}},URL:{createObjectURL:()=> 'blob:fixture',revokeObjectURL(){}}});
 vm.runInContext(wiring+'\nwireFrontierDraft();',context);
 element('btnFrontierDraftDownload').click();
 assert.deepEqual(JSON.parse(exported),payload);assert.match(notices.at(-1),/shared world has not changed/);
 const input=element('frontierDraftFile');
 input.files=[{size:9000,text:async()=>{throw Error('oversized file must not read');}}];
 await input.change();assert.equal(imported,null);assert.match(notices.at(-1),/8 KiB/);
 input.files=[{size:exported.length,text:async()=>exported}];await input.change();assert.equal(imported,exported);
});

