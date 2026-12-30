// Deterministic, bounded-cache terrain beyond the original Abbey settlement.
// This is a local world generator, not a multiplayer or network server.
(function(root) {
  'use strict';
  const CHUNK = 32, MIN = -32768, MAX = 32767;
  const HUB_W = 240, HUB_H = 180;
  const LANDING = Object.freeze({tx: 320, ty: 90});
  // Authored far-off island; all other chunks keep their established seed.
  const CAY=Object.freeze({tx:1640,ty:824,label:'Sunpetal Cay'});
  const CAY_LANDMARKS=Object.freeze([
    Object.freeze({id:'sunpetal-pier',tx:1640,ty:821,label:'Sunpetal Ferry Landing',lines:['Welcome to Sunpetal Cay, a distant warm-water retreat. Return to Town Square using the ferry travel stop.']}),
    Object.freeze({id:'sunpetal-grove',tx:1658,ty:811,label:'Coconut Grove',lines:['A quiet tropical grove for gathering inspiration. No private plot has been claimed.']}),
    Object.freeze({id:'sunpetal-lagoon',tx:1621,ty:803,label:'Glasswater Lagoon',lines:['Turquoise water and sand. Take your time; this is a peaceful public beach.']})
  ]);
  // A new authored coast. Everything outside this envelope retains its seed.
  const REACH=Object.freeze([
    {id:'reach',tx:-8210,ty:6160,label:'Tideglass Reach',lines:['Walk up the stone path. Light the two coastal lenses, then return here to align the beacon.']},
    {id:'reach-west',tx:-8221,ty:6153,label:'Amber Lens',lines:['Amber light crosses the tidal flats.']},
    {id:'reach-east',tx:-8199,ty:6153,label:'Jade Lens',lines:['A green beam catches in the mist.']}
  ].map(Object.freeze));
  const inReach=(x,y)=>Math.abs(x+8210)<62&&Math.abs(y-6153)<55;
  function reachTile(x,y){
    const u=x+8210,v=y-6153;
    const distance=Math.min(Math.hypot(u*.95,(v-7)*1.25)/7.5,
      Math.hypot((Math.abs(u)-12)*.9,v)/8,Math.hypot(u,v+10)/7)+.08*Math.sin(x*.7+y*.5);
    if((Math.abs(u)<=1&&v>=-10&&v<=10)||(Math.abs(v)<=1&&Math.abs(u)<=12))return [ROAD,1];
    if(distance>1.4)return [DEEP,0];
    if(distance>1.02)return [WATER,0];
    if(distance>.83)return [SAND,1];
    return [hash(x,y,83)<.35?FOREST:MEADOW,1];
  }
  const loop=[[1640,824],[1631,820],[1623,814],[1621,803],[1633,795],[1649,797],[1658,811],[1652,819],[1640,824]];
  const inCay=(x,y)=>Math.abs(x-1640)<94&&Math.abs(y-805)<80;
  const WATER = 1, DEEP = 0, SAND = 2, GRASS = 3, MEADOW = 4, FOREST = 5, ROAD = 6;
  // The practice camp is a small authored clearing, not a resident plot or grant.
  // Its perimeter and central aisle are always a public walking route.
  const BUILD_CLEARING=Object.freeze({id:'lantern-rest-practice-camp',label:'Lantern Rest Practice Camp',
    minX:386,maxX:396,minY:139,maxY:145,aisleY:142,entry:Object.freeze({tx:395,ty:142})});
  const inBuildClearing=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=BUILD_CLEARING.minX&&x<=BUILD_CLEARING.maxX&&y>=BUILD_CLEARING.minY&&y<=BUILD_CLEARING.maxY;
  const isBuildCell=(x,y)=>inBuildClearing(x,y)&&x>=387&&x<=393&&y>139&&y<145&&y!==142&&trailDistance(x,y)>1.8;
  // Deliberate original local route, not a change to the entire procedural domain.
  const LANDMARKS=Object.freeze([
    Object.freeze({id:'copperbloom',tx:361,ty:102,label:'Copperbloom Meadow',lines:['Wild grasses frame a sheltered resting place. Follow the stone causeway east to Bramblewatch Rise.']}),
    Object.freeze({id:'bramblewatch',tx:410,ty:114,label:'Bramblewatch Rise',lines:['A wind-brushed overlook above the bramble woods. Keep south along the trail for Lantern Rest.']}),
    Object.freeze({id:'lantern-rest',tx:397,ty:142,label:'Lantern Rest',lines:['The marked trail ends in a quiet clearing. A gold-marked local practice camp lies to the west; no resident plot or shared land may be claimed here.']})
  ]);
  const TRAIL=Object.freeze([[320,90],[344,85],[361,102],[388,92],[410,114],[412,130],[397,142]].map(p=>Object.freeze(p)));
  function segmentDist(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);}
  function trailDistance(x,y){
    if(x<315||x>417||y<80||y>147)return Infinity;
    let d=Infinity;for(let i=1;i<TRAIL.length;i++)d=Math.min(d,segmentDist(x,y,TRAIL[i-1],TRAIL[i]));return d;
  }
  function nearbyLandmark(x,y,radius=9){if(x<361-radius||x>410+radius||y<102-radius||y>142+radius)return null;return LANDMARKS.find(l=>Math.hypot(x-l.tx,y-l.ty)<=radius)||null;}
  const inBounds = (x,y) => Number.isInteger(x) && Number.isInteger(y) && x >= MIN && x <= MAX && y >= MIN && y <= MAX;
  const inHub = (x,y) => x>=0 && x<HUB_W && y>=0 && y<HUB_H;
  function hash(x,y,seed) {
    let n = Math.imul(x ^ seed, 374761393) ^ Math.imul(y + 0x9e3779b9, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  const fade = t=>t*t*(3-2*t);
  const lerp = (a,b,t)=>a+(b-a)*t;
  function noise(x,y,scale,seed) {
    const ix=Math.floor(x/scale), iy=Math.floor(y/scale);
    const fx=fade(x/scale-ix), fy=fade(y/scale-iy);
    return lerp(lerp(hash(ix,iy,seed),hash(ix+1,iy,seed),fx),
      lerp(hash(ix,iy+1,seed),hash(ix+1,iy+1,seed),fx),fy);
  }
  function createFrontier({seed=20261225,maxChunks=64}={}) {
    const capacity=Math.max(4, Math.min(128, Number.isInteger(maxChunks)?maxChunks:64));
    const cache=new Map();
    function sampleTerrain(x,y) {
      if (!inBounds(x,y)) return [DEEP,0];
      if(inReach(x,y))return reachTile(x,y);
      if(inCay(x,y)){
        const dx=(x-1640)/38,dy=(y-805)/30;
        const shape=dx*dx+dy*dy+.10*Math.sin(y*.28)*Math.cos(x*.23);
        if(shape>1.35)return [DEEP,0];
        if(shape>1.0)return [WATER,0];
        if(shape>.69)return [SAND,1];
        for(let i=1;i<loop.length;i++)if(segmentDist(x,y,loop[i-1],loop[i])<1.25)return [ROAD,2];
        // Guaranteed walking route from arrival to both scenic destinations.
        if((Math.abs(x-1640)<=1&&y>=803&&y<=824)||(Math.abs(y-803)<=1&&x>=1620&&x<=1640)||(Math.abs(y-811)<=1&&x>=1640&&x<=1659))return [ROAD,2];
        return [hash(x,y,seed)<.45?MEADOW:GRASS,2];
      }
      // The Abbey stays a real island. A protected sea buffer makes the original
      // shoreline independent of generated frontier terrain.
      const gap=Math.max(0,-x,x-(HUB_W-1),-y,y-(HUB_H-1));
      if(gap<=20) return [DEEP,0];
      // A bounded causeway is guaranteed walkable; nearby clearings have
      // native meadow tiles and do not distort the original starter island.
      if(trailDistance(x,y)<=1.8)return [ROAD,2];
      if(inBuildClearing(x,y))return [y===BUILD_CLEARING.aisleY?ROAD:MEADOW,2];
      if(nearbyLandmark(x,y,5))return [MEADOW,2];
      const arrival=Math.hypot(x-LANDING.tx,y-LANDING.ty);
      const broad=noise(x,y,176,seed);
      const hills=noise(x,y,38,seed^0x82f7);
      const fine=noise(x,y,9,seed^0x43be);
      const v=broad*.54+hills*.34+fine*.12;
      const coastal=Math.min(1,(gap-20)/36);
      const height=arrival<14 ? .56 : v*.75+.19-(1-coastal)*.4;
      if(height<.24) return [DEEP,0];
      if(height<.31) return [WATER,0];
      if(height<.35) return [SAND,1];
      const climate=noise(x,y,84,seed^0xde6e);
      const tile=arrival<10?MEADOW:climate>.58?FOREST:climate<.39?MEADOW:GRASS;
      return [tile,height>.68?3:2];
    }
    function getChunk(cx,cy) {
      const key=cx+','+cy;
      let c=cache.get(key);
      if(c){cache.delete(key);cache.set(key,c);return c;}
      c={tiles:new Uint8Array(CHUNK*CHUNK),elev:new Uint8Array(CHUNK*CHUNK)};
      for(let y=0;y<CHUNK;y++)for(let x=0;x<CHUNK;x++){
        const [t,h]=sampleTerrain(cx*CHUNK+x,cy*CHUNK+y), i=y*CHUNK+x;
        c.tiles[i]=t;c.elev[i]=h;
      }
      cache.set(key,c);
      while(cache.size>capacity)cache.delete(cache.keys().next().value);
      return c;
    }
    function sample(x,y) {
      if(!inBounds(x,y))return {tile:DEEP,elev:0};
      const cx=Math.floor(x/CHUNK),cy=Math.floor(y/CHUNK);
      const i=(y-cy*CHUNK)*CHUNK+(x-cx*CHUNK), c=getChunk(cx,cy);
      return {tile:c.tiles[i],elev:c.elev[i]};
    }
    function treeAt(x,y,tile=sample(x,y).tile) {
      if(inReach(x,y))return REACH.every(l=>Math.hypot(x-l.tx,y-l.ty)>5)&&tile===FOREST&&hash(x,y,42)<.23?'pine':null;
      if(inCay(x,y)){
        if(tile!==GRASS||Math.hypot(x-CAY.tx,y-CAY.ty)<5||CAY_LANDMARKS.some(l=>Math.hypot(x-l.tx,y-l.ty)<4))return null;
        return hash(x,y,seed^0x11ca)<.065?'palm':null;
      }
      if(inHub(x,y)||!inBounds(x,y)||tile!==FOREST||Math.hypot(x-LANDING.tx,y-LANDING.ty)<12)return null;
      const chance=hash(x,y,seed^0xdaf1);
      return chance<.085 ? (hash(x,y,seed^0xabe2)<.45?'pine':'oak') : null;
    }
    return {sample,treeAt,stats:()=>({chunks:cache.size,capacity,bytes:cache.size*CHUNK*CHUNK*2})};
  }
  const api=Object.freeze({CHUNK,MIN,MAX,HUB_W,HUB_H,REACH,inReach,LANDING,LANDMARKS,CAY,CAY_LANDMARKS,inCay,TRAIL,BUILD_CLEARING,inBuildClearing,isBuildCell,trailDistance,nearbyLandmark,inBounds,inHub,createFrontier});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AbbeyFrontier=api;
})(globalThis);
