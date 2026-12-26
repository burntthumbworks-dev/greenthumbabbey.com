// Bounded local-only construction draft, not a grant or authentication mechanism.
(function(root){
  'use strict';
  const F=typeof module==='object'&&module.exports?require('./frontier-world.js'):root.AbbeyFrontier;
  const PLOT_ID='lantern-rest-practice-camp', MAX_PLACEMENTS=28, MAX_BYTES=8192;
  const KINDS=Object.freeze(['flower','path','lantern','bench','campfire','fence','gazebo','oak']);
  const SOLID=new Set(KINDS.filter(k=>k!=='flower'&&k!=='path'));
  const key=(tx,ty)=>tx+','+ty;
  const object=v=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
  const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));
  function validate(raw) {
    if(!exact(raw,['schema_version','plot_id','placements'])||raw.schema_version!==1||raw.plot_id!==PLOT_ID||
      !Array.isArray(raw.placements)||raw.placements.length>MAX_PLACEMENTS)throw new Error('Not a supported Lantern Rest draft.');
    const entries=new Map();
    for(const p of raw.placements){
      if(!exact(p,['kind','tx','ty'])||!KINDS.includes(p.kind)||!F.isBuildCell(p.tx,p.ty))throw new Error('Draft contains a protected or invalid tile.');
      const k=key(p.tx,p.ty);
      if(entries.has(k))throw new Error('Draft contains duplicate tiles.');
      entries.set(k,{kind:p.kind,tx:p.tx,ty:p.ty});
    }
    return entries;
  }
  function parse(text){
    if(typeof text!=='string'||text.length>MAX_BYTES)throw new Error('Draft is larger than 8 KiB.');
    let raw;try{raw=JSON.parse(text)}catch{throw new Error('Draft is not valid JSON.')}
    return validate(raw);
  }
  const fail=message=>({ok:false,changed:false,message});
  function createDraft(){
    let entries=new Map();
    function replace(text,occupied){
      let next;try{next=parse(text)}catch(e){return fail(e.message)}
      const occupiedKey=occupied&&key(Math.floor(occupied.tx),Math.floor(occupied.ty));
      if(SOLID.has(next.get(occupiedKey)?.kind))return fail('Move away before importing a solid prop onto your tile.');
      entries=next;return {ok:true,changed:true,message:'Draft imported.'};
    }
    function apply(kind,tx,ty,occupied){
      if(!F.isBuildCell(tx,ty))return fail('Only the gold-marked practice tiles are editable; the trail, aisle, sign, shoreline and resident plots are protected.');
      if(kind!=='erase'&&!KINDS.includes(kind))return fail('Unknown build tool.');
      if(SOLID.has(kind)&&occupied&&Math.floor(occupied.tx)===tx&&Math.floor(occupied.ty)===ty)return fail('Move off that tile before placing a solid prop.');
      const k=key(tx,ty),old=entries.get(k);
      if(kind==='erase'){
        if(!old)return {ok:true,changed:false,message:'Nothing to erase here.'};
        entries.delete(k);
      }else{
        if(old?.kind===kind)return {ok:true,changed:false,message:'That prop is already here.'};
        if(!old&&entries.size>=MAX_PLACEMENTS)return fail('The camp is full; erase a prop first.');
        entries.set(k,{kind,tx,ty});
      }
      return {ok:true,changed:true,message:kind==='erase'?'Prop erased.':'Prop placed.'};
    }
    function snapshot(){return {schema_version:1,plot_id:PLOT_ID,placements:[...entries.values()].map(p=>({...p})).sort((a,b)=>a.ty-b.ty||a.tx-b.tx)};}
    return {replace,apply,snapshot,at:(tx,ty)=>entries.get(key(tx,ty))?.kind||null,
      isSolidAt:(tx,ty)=>SOLID.has(entries.get(key(tx,ty))?.kind)};
  }
  const api=Object.freeze({PLOT_ID,KINDS,MAX_PLACEMENTS,MAX_BYTES,createDraft});
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AbbeyFrontierDraft=api;
})(globalThis);
