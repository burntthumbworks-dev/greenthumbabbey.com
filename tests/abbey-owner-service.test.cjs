'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),http=require('node:http');
const {createOwnerService}=require('../tools/abbey-owner-service.cjs');
const F=require('../abbey-commons/frontier-world.js'),D=require('../abbey-commons/frontier-draft.js');
const draft=(placements=[])=>({schema_version:1,plot_id:D.PLOT_ID,placements});
const lamp={kind:'lantern',tx:391,ty:141},pathTile={kind:'path',tx:392,ty:143};
async function fixture(t,options={}){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'abbey-owner-')),file=path.join(dir,'state.json');
  const secret=crypto.randomBytes(32).toString('hex');
  let app=createOwnerService({stateFile:file,stewardSecret:secret,...options}),origin=await app.start();
  t.after(async()=>{await app.close();fs.rmSync(dir,{recursive:true,force:true})});
  async function request(route,{method='GET',body,cookie,originHeader=true,headers={}}={}){
    const h={...headers};if(cookie)h.Cookie=cookie;if(method!=='GET'&&originHeader)h.Origin=originHeader===true?origin:originHeader;
    if(body!==undefined){if(!h['Content-Type'])h['Content-Type']='application/json';body=typeof body==='string'?body:JSON.stringify(body)}
    const response=await fetch(origin+route,{method,headers:h,body});
    return {status:response.status,body:await response.json(),headers:response.headers};
  }
  async function login(secretValue=secret,cookie){
    const r=await request('/api/session',{method:'POST',body:{secret:secretValue},cookie});
    return {...r,cookie:r.headers.get('set-cookie')?.split(';')[0]};
  }
  async function put(cookie,revision,data,extra={}){return request('/api/camp',{method:'PUT',cookie,body:{revision,draft:data},...extra})}
  async function restart(){
    await app.close();app=createOwnerService({stateFile:file,stewardSecret:secret,...options});origin=await app.start();return origin;
  }
  return {file,secret,dir,get origin(){return origin},request,login,put,restart};
}
test('actual loopback endpoints: visitor reads bounded deterministic terrain and cannot mutate',async t=>{
  const f=await fixture(t),health=await f.request('/health');assert.equal(health.status,200);assert.equal(health.body.prototype,'loopback-only');
  assert.equal(health.headers.get('cache-control'),'no-store');assert.equal(health.headers.get('access-control-allow-origin'),null);
  assert.equal((await f.request('/api/session')).body.role,'visitor');
  const world=(await f.request('/api/world')).body;
  assert.equal(world.world_seed,20261225);assert.deepEqual(world.frontier_bounds,[-32768,32767]);assert.equal(world.revision,0);assert.deepEqual(world.camp,draft());
  const result=await f.request('/api/chunk?cx=-2&cy=-1');
  assert.equal(result.status,200);assert.equal(result.body.tiles.length,1024);assert.equal(result.body.elevations.length,1024);
  const terrain=F.createFrontier();for(let i=0;i<1024;i++){const p=terrain.sample(-64+i%32,-32+Math.floor(i/32));assert.equal(result.body.tiles[i],p.tile);assert.equal(result.body.elevations[i],p.elev)}
  for(const bad of ['/api/chunk?cx=0&cy=0','/api/chunk?cx=1024&cy=0','/api/chunk?cx=-1025&cy=0','/api/chunk?cx=1.3&cy=2','/api/chunk?cx=1&cx=2&cy=4','/api/chunk?cx=1&cy=2&extra=1']){
    assert.equal((await f.request(bad)).status,400,bad);
  }
  assert.equal((await f.request('/api/world?secret=no')).status,400);
  assert.equal((await f.request('/unknown')).status,404);
  // Fetch normalizes Host; send an actual raw HTTP Host header to exercise the guard.
  const forgedHost=await new Promise((resolve,reject)=>{
    const req=http.request(f.origin+'/health',{headers:{Host:'untrusted.example'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode))});
    req.on('error',reject);req.end();
  });
  assert.equal(forgedHost,403);
  assert.equal((await f.put(null,0,draft([lamp]))).status,401);
  assert.equal((await f.put('abbey_steward_session='+'a'.repeat(43),0,draft([lamp]))).status,401);
  assert.equal((await f.request('/api/world')).body.revision,0);
});
test('short-lived session issued only after secret; host/origin and role forged inputs rejected; logout revokes',async t=>{
  let now=1000000;const f=await fixture(t,{clock:()=>now});
  assert.equal((await f.login('not the local secret')).status,401);
  assert.equal((await f.request('/api/session',{method:'POST',body:{secret:f.secret,role:'steward'}})).status,401);
  assert.equal((await f.request('/api/session',{method:'POST',body:{secret:f.secret},originHeader:false})).status,403);
  const signed=await f.login();assert.equal(signed.status,200);assert.deepEqual(signed.body,{role:'steward'});assert.ok(signed.cookie);
  const h=signed.headers.get('set-cookie');assert.match(h,/HttpOnly/);assert.match(h,/SameSite=Strict/);assert.match(h,/Max-Age=900/);
  assert.equal((await f.request('/api/session',{cookie:signed.cookie})).body.role,'steward');
  assert.equal((await f.put(signed.cookie,0,draft([lamp]),{originHeader:'https://wrong.example'})).status,403);
  assert.equal((await f.put(signed.cookie,0,draft([lamp]),{originHeader:false})).status,403);
  assert.equal((await f.request('/api/camp',{method:'OPTIONS',headers:{Origin:'https://wrong.example'}})).status,405);
  now+=15*60*1000+1;assert.equal((await f.request('/api/session',{cookie:signed.cookie})).body.role,'visitor');
  assert.equal((await f.put(signed.cookie,0,draft([lamp]))).status,401);
  const newer=await f.login();assert.equal(newer.status,200);
  const logged=await f.request('/api/logout',{method:'POST',cookie:newer.cookie});assert.equal(logged.status,200);assert.match(logged.headers.get('set-cookie'),/Max-Age=0/);
  assert.equal((await f.put(newer.cookie,0,draft([lamp]))).status,401);
});
test('login failures rate-limited and bounded session registry evicts old session',async t=>{
  let now=2000000;const f=await fixture(t,{clock:()=>now});
  for(let n=0;n<8;n++)assert.equal((await f.login('wrong')).status,401);
  assert.equal((await f.login()).status,429);
  now+=60001;
  const logins=[];for(let n=0;n<9;n++)logins.push(await f.login());
  assert.ok(logins.every(l=>l.status===200));assert.equal((await f.request('/api/session',{cookie:logins[0].cookie})).body.role,'visitor');
  assert.equal((await f.request('/api/session',{cookie:logins[8].cookie})).body.role,'steward');
});
test('authorized immutable save, strict validation, stable sorted no-op, and matching sparse chunk overlay',async t=>{
  const f=await fixture(t),auth=await f.login(),cookie=auth.cookie;
  const written=await f.put(cookie,0,draft([pathTile,lamp]));assert.equal(written.status,200);assert.equal(written.body.changed,true);assert.equal(written.body.revision,1);
  assert.deepEqual(written.body.camp.placements,[lamp,pathTile]);
  const overlay=(await f.request('/api/chunk?cx=12&cy=4')).body;assert.equal(overlay.revision,1);assert.deepEqual(overlay.placements,[lamp,pathTile]);
  const neighbor=(await f.request('/api/chunk?cx=13&cy=4')).body;assert.deepEqual(neighbor.placements,[]);
  assert.equal((await f.put(cookie,1,draft([pathTile,lamp]))).body.changed,false);
  const snapshot=fs.readFileSync(f.file,'utf8');
  const invalid=[{...draft([lamp]),plot_id:'steward-estate'},draft([{kind:'oak',tx:120,ty:124}]),draft([{kind:'oak',tx:96,ty:46}]),draft([{kind:'oak',tx:391,ty:142}]),
    draft([lamp,lamp]),draft([{kind:'cabin',tx:391,ty:141}]),draft([{...lamp,owner:'maeve'}]),{...draft([lamp]),schema_version:7},draft([{...lamp,tx:'391'}])];
  for(const bad of invalid){assert.equal((await f.put(cookie,1,bad)).status,400);assert.equal(fs.readFileSync(f.file,'utf8'),snapshot);}
  assert.equal((await f.request('/api/camp',{method:'PUT',cookie,body:{revision:1,draft:draft(),role:'steward'}})).status,400);
  assert.equal((await f.request('/api/camp',{method:'PUT',cookie,body:'{'})).status,400);
  assert.equal((await f.request('/api/camp',{method:'PUT',cookie,body:'x',headers:{'Content-Type':'text/plain'}})).status,415);
  assert.equal((await f.request('/api/camp',{method:'PUT',cookie,body:' '.repeat(8193)})).status,413);
  const stale=await f.put(cookie,0,draft());assert.equal(stale.status,409);assert.equal(stale.body.revision,1);
  assert.equal(fs.readFileSync(f.file,'utf8'),snapshot);assert.equal((await f.request('/api/world')).body.revision,1);
  assert.equal(JSON.parse(snapshot).revision,1);assert.equal(snapshot.includes(f.secret),false);
  if(process.platform!=='win32')assert.equal(fs.statSync(f.file).mode&0o777,0o600);
});
test('chunked request oversize rejected even without Content-Length; no mutation',async t=>{
  const f=await fixture(t),auth=await f.login();
  const status=await new Promise((resolve,reject)=>{
    const req=http.request(f.origin+'/api/camp',{method:'PUT',headers:{Origin:f.origin,Cookie:auth.cookie,'Content-Type':'application/json','Transfer-Encoding':'chunked'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode))});
    req.on('error',reject);req.write(' '.repeat(5000));req.end(' '.repeat(5000));
  });
  assert.equal(status,413);assert.equal((await f.request('/api/world')).body.revision,0);
});
test('simultaneous revisions conflict, restart preserves winner, old sessions invalid, one writer only',async t=>{
 const f=await fixture(t),auth=await f.login(),credentials=auth.cookie;
 assert.throws(()=>createOwnerService({stateFile:f.file,stewardSecret:f.secret}),/locked/);
 const writes=await Promise.all([f.put(credentials,0,draft([lamp])),f.put(credentials,0,draft([pathTile]))]);
 assert.deepEqual(writes.map(w=>w.status).sort(),[200,409]);
 const winner=writes.find(w=>w.status===200).body.camp;
 assert.equal((await f.request('/api/world')).body.revision,1);assert.deepEqual(JSON.parse(fs.readFileSync(f.file,'utf8')).camp,winner);
 assert.equal(fs.readdirSync(f.dir).some(n=>n.includes('.tmp-')),false);
 await f.restart();
 const persisted=(await f.request('/api/world')).body;assert.equal(persisted.revision,1);assert.deepEqual(persisted.camp,winner);
 assert.equal((await f.request('/api/session',{cookie:credentials})).body.role,'visitor');assert.equal((await f.put(credentials,1,draft())).status,401);
 const newAuth=await f.login(),erase=await f.put(newAuth.cookie,1,draft());assert.equal(erase.status,200);assert.equal(erase.body.revision,2);assert.deepEqual(erase.body.camp,draft());
});
test('invalid persisted data never overwritten; missing secret/config fails before creating storage',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'abbey-owner-invalid-')),file=path.join(dir,'state.json'),secret=crypto.randomBytes(32).toString('hex');
 try{
  assert.throws(()=>createOwnerService({stateFile:path.resolve(__dirname,'../must-not-create.json'),stewardSecret:secret}),/outside/);
  assert.throws(()=>createOwnerService({stateFile:file,stewardSecret:'short'}),/secret/);assert.equal(fs.existsSync(file),false);
  for(const bad of ['not-json',JSON.stringify({schema_version:1,world_seed:20261225,revision:1,camp:draft([{kind:'oak',tx:120,ty:124}])})]){
    fs.writeFileSync(file,bad);assert.throws(()=>createOwnerService({stateFile:file,stewardSecret:secret}),/invalid/);
    assert.equal(fs.readFileSync(file,'utf8'),bad);assert.equal(fs.existsSync(file+'.lock'),false);
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('failed atomic write leaves in-memory revision and original backup unchanged',async t=>{
 const f=await fixture(t),auth=await f.login(),old=fs.readFileSync(f.file,'utf8'),backup=f.file+'.test-backup';
 // Fictitious disposable directory: force rename failure without touching any owner data.
 fs.renameSync(f.file,backup);fs.mkdirSync(f.file);
 try{
   const failed=await f.put(auth.cookie,0,draft([lamp]));assert.equal(failed.status,500);assert.equal(failed.body.error,'Local Abbey service could not complete that operation.');
   assert.equal((await f.request('/api/world')).body.revision,0);assert.equal(fs.readFileSync(backup,'utf8'),old);
   assert.equal(fs.readdirSync(f.dir).some(n=>n.includes('.tmp-')),false);
 }finally{fs.rmdirSync(f.file);fs.renameSync(backup,f.file)}
 assert.equal((await f.put(auth.cookie,0,draft([lamp]))).status,200);
});
test('actual CLI entry point binds only loopback and cleans writer lock on stop',async t=>{
 if(process.platform==='win32'){t.skip('Unix signal cleanup fixture; owner Windows acceptance remains open.');return}
 const {spawn}=require('node:child_process');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'abbey-cli-')),file=path.join(dir,'state.json'),secret=crypto.randomBytes(32).toString('hex');
 const child=spawn(process.execPath,[path.join(__dirname,'../tools/abbey-owner-service.cjs')],{
    env:{...process.env,ABBEY_STATE_FILE:file,ABBEY_STEWARD_SECRET:secret,ABBEY_PORT:'0'},stdio:['ignore','pipe','pipe']
 });
 let output='',errors='',done=false;
 const exited=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>{done=true;resolve({code,signal})})});
 try{
   const origin=await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('CLI startup timed out')),5000);
     child.stdout.on('data',d=>{output+=d;const m=output.match(/http:\/\/127\.0\.0\.1:\d+/);if(m){clearTimeout(timer);resolve(m[0])}});
     child.stderr.on('data',d=>{errors+=d;});
     exited.then(()=>{clearTimeout(timer);reject(Error('CLI exited before startup'))},reject);
   });
   const health=await fetch(origin+'/health');assert.equal(health.status,200);assert.equal((await health.json()).prototype,'loopback-only');
   assert.equal(fs.existsSync(file+'.lock'),true);
   child.kill('SIGTERM');const stop=await exited;assert.equal(stop.code,0);
   assert.equal(fs.existsSync(file+'.lock'),false);assert.equal(output.includes(secret)||errors.includes(secret),false);
 }finally{if(!done){child.kill('SIGTERM');await exited.catch(()=>{})}fs.rmSync(dir,{recursive:true,force:true})}
});
