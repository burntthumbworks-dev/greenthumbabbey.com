'use strict';
// Owner-hosted Abbey prototype. Loopback only; not integrated with the static site.
// Dependency-free native HTTP, one local file; only the fixed Lantern Rest camp is writable.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const F=require('../abbey-commons/frontier-world.js'),D=require('../abbey-commons/frontier-draft.js');
const SEED=20261225, COOKIE='abbey_steward_session', BODY_MAX=8192, FILE_MAX=16384;
const digest=s=>crypto.createHash('sha256').update(s).digest();
const exact=(obj,keys)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const fail=(status,message)=>Object.assign(new Error(message),{status});
const safeRevision=n=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER;
function normalizeDraft(value){
  const draft=D.createDraft();
  const result=draft.replace(JSON.stringify(value));
  if(!result.ok)throw fail(400,result.message);
  return draft.snapshot();
}
function validateState(value){
  if(!exact(value,['schema_version','world_seed','revision','camp'])||value.schema_version!==1||
     value.world_seed!==SEED||!safeRevision(value.revision))throw Error('Unsupported saved Abbey world state.');
  return {schema_version:1,world_seed:SEED,revision:value.revision,camp:normalizeDraft(value.camp)};
}
function writeAtomic(filename,value){
  const tmp=filename+'.tmp-'+crypto.randomBytes(12).toString('hex');
  let fd;
  try{
    fd=fs.openSync(tmp,'wx',0o600);
    fs.writeFileSync(fd,JSON.stringify(value,null,2)+'\n','utf8');
    fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
    fs.renameSync(tmp,filename); // publish complete new bytes atomically, same directory
    // Directory fsync isn't available everywhere (notably Windows). Best effort;
    // normal process restart tested, not a crash/power-loss durability guarantee.
    try {const d=fs.openSync(path.dirname(filename),'r');try{fs.fsyncSync(d);}finally{fs.closeSync(d)}}catch{}
  }catch(error){if(fd!==undefined)try{fs.closeSync(fd)}catch{};try{fs.unlinkSync(tmp)}catch{};throw error}
}
function loadState(filename){
  try{
    const st=fs.lstatSync(filename);if(!st.isFile()||st.size>FILE_MAX)throw Error('Unsupported saved Abbey world file.');
    return validateState(JSON.parse(fs.readFileSync(filename,'utf8')));
  }catch(error){
    if(error.code!=='ENOENT')throw Error('Existing Abbey state is invalid; preserve it and inspect the backup.');
    const fresh={schema_version:1,world_seed:SEED,revision:0,camp:D.createDraft().snapshot()};
    writeAtomic(filename,fresh);return fresh;
  }
}
function readJson(req){
  if((req.headers['content-type']||'').split(';')[0].trim().toLowerCase()!=='application/json'){
    req.resume();return Promise.reject(fail(415,'Use application/json.'));
  }
  if(Number(req.headers['content-length'])>BODY_MAX){req.resume();return Promise.reject(fail(413,'Request exceeds 8 KiB.'))}
  return new Promise((resolve,reject)=>{
    let size=0,chunks=[],finished=false;
    req.on('data',ch=>{
      if(finished)return;
      size+=ch.length;
      if(size>BODY_MAX){finished=true;chunks=[];reject(fail(413,'Request exceeds 8 KiB.'));return}
      chunks.push(ch);
    });
    req.on('end',()=>{if(finished)return;finished=true;try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch{reject(fail(400,'Invalid JSON.'))}});
    req.on('error',()=>{if(!finished){finished=true;reject(fail(400,'Could not read request.'))}});
    req.on('aborted',()=>{if(!finished){finished=true;reject(fail(400,'Incomplete request.'))}});
  });
}
function createOwnerService({stateFile,stewardSecret,clock=Date.now}={}){
  if(typeof stateFile!=='string'||!path.isAbsolute(stateFile))throw Error('Provide an absolute Abbey state-file path outside the website.');
  stateFile=path.resolve(stateFile);
  const relative=path.relative(path.resolve(__dirname,'..'),stateFile);
  if(relative===''||(!path.isAbsolute(relative)&&relative!=='..'&&!relative.startsWith('..'+path.sep)))throw Error('Keep the local Abbey state outside the website checkout.');
  if(typeof stewardSecret!=='string'||stewardSecret.length<32||stewardSecret.length>256||
     !/^[!-~]+$/.test(stewardSecret))throw Error('Provide a privately generated local Steward secret of at least 32 characters.');
  if(typeof clock!=='function')throw Error('Invalid clock.');
  const secretHash=digest(stewardSecret),lockFile=stateFile+'.lock';
  fs.mkdirSync(path.dirname(stateFile),{recursive:true,mode:0o700});
  // Single-writer file ownership. Refuse a second process, including a stale lock.
  let lockFd;try{lockFd=fs.openSync(lockFile,'wx',0o600);fs.closeSync(lockFd)}catch{throw Error('Abbey state is locked or inaccessible; do not start two writers.')}
  let state;try{state=loadState(stateFile)}catch(error){fs.unlinkSync(lockFile);throw error}
  const frontier=F.createFrontier({seed:SEED,maxChunks:64}),sessions=new Map();
  const TTL=15*60*1000,MAX_SESSIONS=8,LOGIN_LIMIT=8,WINDOW=60000;
  let failed=[],origin=null,closed=false;
  function prune(){const now=clock();for(const [k,v] of sessions)if(v<=now)sessions.delete(k);failed=failed.filter(t=>t>now-WINDOW)}
  function sessionKey(req){
    const parts=(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
    if(parts.length!==1)return null;
    const token=parts[0].slice(COOKIE.length+1);
    if(!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
    return digest(token).toString('hex');
  }
  function role(req){prune();return sessions.has(sessionKey(req))?'steward':'visitor'}
  function send(res,status,body,headers={}){
    const bytes=Buffer.from(JSON.stringify(body)+'\n');
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':bytes.length,
      'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Cross-Origin-Resource-Policy':'same-origin',...headers});res.end(bytes);
  }
  function requireOrigin(req){if(req.headers.origin!==origin)throw fail(403,'Origin is not the local Abbey service.')}
  function world(){return {...state,frontier_bounds:[F.MIN,F.MAX],chunk_size:F.CHUNK,permission:'steward-only-camp'}}
  function chunk(url){
    const keys=[...url.searchParams.keys()];
    if(keys.length!==2||!keys.includes('cx')||!keys.includes('cy'))throw fail(400,'Specify one cx and one cy.');
    function coordinate(name){
      const raw=url.searchParams.get(name);
      if(!/^-?(?:0|[1-9]\d{0,3})$/.test(raw))throw fail(400,'Invalid chunk coordinate.');
      const n=Number(raw);
      if(n<F.MIN/F.CHUNK||n>Math.floor(F.MAX/F.CHUNK))throw fail(400,'Chunk outside the world.');
      return n;
    }
    const cx=coordinate('cx'),cy=coordinate('cy'),x0=cx*F.CHUNK,y0=cy*F.CHUNK;
    // The authored starter island belongs to the existing client, not this service.
    if(x0<F.HUB_W&&y0<F.HUB_H&&x0+F.CHUNK>0&&y0+F.CHUNK>0)throw fail(400,'Starter island chunks use the authored client map.');
    const tiles=[],elevations=[];
    for(let y=0;y<F.CHUNK;y++)for(let x=0;x<F.CHUNK;x++){const p=frontier.sample(x0+x,y0+y);tiles.push(p.tile);elevations.push(p.elev)}
    return {world_seed:SEED,revision:state.revision,cx,cy,chunk_size:F.CHUNK,tiles,elevations,
      placements:state.camp.placements.filter(p=>p.tx>=x0&&p.tx<x0+F.CHUNK&&p.ty>=y0&&p.ty<y0+F.CHUNK)};
  }
  const server=http.createServer(async(req,res)=>{
    try{
      if(!origin||req.headers.host!==new URL(origin).host)throw fail(403,'Only the loopback Abbey origin is supported.');
      const url=new URL(req.url,origin);
      if(url.origin!==origin)throw fail(403,'Invalid request origin.');
      const route=url.pathname;
      if(!['GET','POST','PUT'].includes(req.method))throw fail(405,'Method not allowed.');
      if(route!=='/api/chunk'&&url.search)throw fail(400,'Unexpected query.');
      if(req.method==='GET'){
        if(route==='/health'){send(res,200,{ok:true,prototype:'loopback-only'});return}
        if(route==='/api/world'){send(res,200,world());return}
        if(route==='/api/chunk'){send(res,200,chunk(url));return}
        if(route==='/api/session'){send(res,200,{role:role(req)});return}
        throw fail(404,'Unknown route.');
      }
      // No cross-origin mutation, no CORS permission, no role accepted from JSON.
      requireOrigin(req);
      if(req.method==='POST'&&route==='/api/session'){
        prune();if(failed.length>=LOGIN_LIMIT)throw fail(429,'Try local sign-in again later.');
        const body=await readJson(req);
        prune();if(failed.length>=LOGIN_LIMIT)throw fail(429,'Try local sign-in again later.');
        if(!exact(body,['secret'])||typeof body.secret!=='string'||body.secret.length>256||
           !crypto.timingSafeEqual(digest(body.secret),secretHash)){
          failed.push(clock());throw fail(401,'Steward sign-in failed.');
        }
        const prior=sessionKey(req);if(prior)sessions.delete(prior);
        prune();if(sessions.size>=MAX_SESSIONS)sessions.delete(sessions.keys().next().value);
        const token=crypto.randomBytes(32).toString('base64url');sessions.set(digest(token).toString('hex'),clock()+TTL);failed=[];
        // Plain HTTP on literal loopback only; do not use this login over LAN/public
        // networks. Secure/TLS cookies and real identity integration precede deployment.
        send(res,200,{role:'steward'},{'Set-Cookie':COOKIE+'='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=900'});return;
      }
      if(req.method==='POST'&&route==='/api/logout'){
        req.resume();const k=sessionKey(req);if(k)sessions.delete(k);
        send(res,200,{role:'visitor'},{'Set-Cookie':COOKIE+'=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});return;
      }
      if(req.method==='PUT'&&route==='/api/camp'){
        if(role(req)!=='steward'){req.resume();throw fail(401,'Steward session required.')}
        const body=await readJson(req);
        // Recheck session and revision after asynchronous body read.
        if(role(req)!=='steward')throw fail(401,'Steward session expired.');
        if(!exact(body,['revision','draft'])||!safeRevision(body.revision))throw fail(400,'Specify the current revision and a camp draft.');
        if(body.revision!==state.revision){send(res,409,{error:'Revision conflict; refresh the world before retrying.',revision:state.revision});return}
        const camp=normalizeDraft(body.draft);
        if(JSON.stringify(camp)===JSON.stringify(state.camp)){send(res,200,{changed:false,revision:state.revision,camp:state.camp});return}
        if(!safeRevision(state.revision+1))throw fail(409,'Revision limit reached.');
        const next={...state,revision:state.revision+1,camp};
        // Synchronous bounded write serializes the compare-and-swap in this one
        // process. State advances only after the file rename succeeds.
        writeAtomic(stateFile,next);state=next;
        send(res,200,{changed:true,revision:state.revision,camp:state.camp});return;
      }
      req.resume();throw fail(404,'Unknown route.');
    }catch(error){if(!res.headersSent){req.resume();send(res,error.status||500,{error:error.status?error.message:'Local Abbey service could not complete that operation.'})}}
  });
  server.requestTimeout=10000;server.headersTimeout=5000;server.keepAliveTimeout=1000;server.maxHeadersCount=32;server.maxRequestsPerSocket=100;
  async function start(port=0){
    if(closed||origin||!Number.isInteger(port)||port<0||port>65535)throw Error('Invalid local listener request.');
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen({host:'127.0.0.1',port},()=>{server.removeListener('error',reject);resolve()})});
    origin='http://127.0.0.1:'+server.address().port;return origin;
  }
  async function close(){
    if(closed)return;closed=true;sessions.clear();
    try{if(server.listening)await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))}
    finally{fs.unlinkSync(lockFile)}
  }
  return {start,close};
}
module.exports={createOwnerService};
if(require.main===module){
  let app;
  (async()=>{
    try{
      app=createOwnerService({stateFile:process.env.ABBEY_STATE_FILE,stewardSecret:process.env.ABBEY_STEWARD_SECRET});
      const url=await app.start(process.env.ABBEY_PORT===undefined?8787:Number(process.env.ABBEY_PORT));
      console.log('Abbey local prototype listening at '+url+' (not a public service).');
      for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close().then(()=>process.exit(0),()=>process.exit(1)));
    }catch{console.error('Could not start the Abbey prototype. Verify local configuration, saved state and writer lock.');if(app)await app.close();process.exitCode=1}
  })();
}
