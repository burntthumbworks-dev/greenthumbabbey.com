// Deterministic, bounded-cache terrain beyond the original Abbey settlement.
// This is a local world generator, not a multiplayer or network server.
(function(root) {
  'use strict';
  const CHUNK = 32, MIN = -32768, MAX = 32767;
  const HUB_W = 240, HUB_H = 180;
  const LANDING = Object.freeze({tx: 320, ty: 90});
  const WATER = 1, DEEP = 0, SAND = 2, GRASS = 3, MEADOW = 4, FOREST = 5;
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
      // The Abbey stays a real island. A protected sea buffer makes the original
      // shoreline independent of generated frontier terrain.
      const gap=Math.max(0,-x,x-(HUB_W-1),-y,y-(HUB_H-1));
      if(gap<=20) return [DEEP,0];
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
      if(inHub(x,y)||!inBounds(x,y)||tile!==FOREST||Math.hypot(x-LANDING.tx,y-LANDING.ty)<12)return null;
      const chance=hash(x,y,seed^0xdaf1);
      return chance<.085 ? (hash(x,y,seed^0xabe2)<.45?'pine':'oak') : null;
    }
    return {sample,treeAt,stats:()=>({chunks:cache.size,capacity,bytes:cache.size*CHUNK*CHUNK*2})};
  }
  const api=Object.freeze({CHUNK,MIN,MAX,HUB_W,HUB_H,LANDING,inBounds,inHub,createFrontier});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AbbeyFrontier=api;
})(globalThis);
