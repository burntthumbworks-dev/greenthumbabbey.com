// Optional 11-row web extension of the exact approved native fox artwork.
// Look directions are gaze poses, not directional body walk cycles.
// Use real travelled distance, not a target that may be blocked.
(function(root){
  'use strict';
  const COUNTS=Object.freeze([7,8,8,4,5,8,6,6,6,8,8]);
  const ACTIONS=Object.freeze({wave:Object.freeze({row:3,ticks:10}),hop:Object.freeze({row:4,ticks:7}),
    ponder:Object.freeze({row:6,ticks:11}),ledger:Object.freeze({row:8,ticks:10})});
  // Isometric projection (half-width 16, half-height 8). Native look angles
  // start screen-up at index 0, clockwise every 22.5 degrees.
  function heading(dx,dy){
    const sx=(dx-dy)*16,sy=(dx+dy)*8;
    if(!Number.isFinite(sx)||!Number.isFinite(sy)||Math.hypot(sx,sy)<1e-6)return null;
    return (Math.round(Math.atan2(sx,-sy)*8/Math.PI)+16)%16;
  }
  function lookCell(direction){
    if(!Number.isInteger(direction)||direction<0||direction>=16)return {row:0,column:6,state:'neutral'};
    return {row:9+Math.floor(direction/8),column:direction%8,state:'look',direction};
  }
  const ready=img=>Boolean(img?.complete&&img.naturalWidth===384&&img.naturalHeight===528);
  function createMotion(tx,ty,tick=0){
    return {tx,ty,heading:null,gaze:null,lastGazeTick:tick,moving:false,phase:0,row:0,idleStart:tick,
      stopTick:-Infinity,gesture:null,cell:{row:0,column:0,state:'idle'}};
  }
  function requestGesture(m,name,tick){
    if(!Object.hasOwn(ACTIONS,name)||!Number.isFinite(tick))return false;
    m.gesture={name,start:tick};return true;
  }
  function gestureActive(m,tick){
    if(!m.gesture)return false;
    const a=ACTIONS[m.gesture.name];return Boolean(a&&tick-m.gesture.start<COUNTS[a.row]*a.ticks);
  }
  function gazeToward(m,target,tick){
    if(target===null)return lookCell(null);
    if(m.gaze===null){m.gaze=target;m.lastGazeTick=tick;}
    if(m.gaze!==target&&tick-m.lastGazeTick>=3){
      const delta=(target-m.gaze+16)%16;m.gaze=(m.gaze+(delta<=8?1:15))%16;m.lastGazeTick=tick;
    }
    return lookCell(m.gaze);
  }
  function advance(m,{tx,ty,tick,viewer=null}){
    const dx=tx-m.tx,dy=ty-m.ty,distance=Math.hypot(dx,dy);
    m.tx=tx;m.ty=ty;
    let cell;
    if(gestureActive(m,tick)){
      const a=ACTIONS[m.gesture.name];m.moving=false;m.stopTick=-Infinity;
      cell={row:a.row,column:Math.max(0,Math.min(COUNTS[a.row]-1,Math.floor((tick-m.gesture.start)/a.ticks))),state:m.gesture.name};
    }else{
      if(m.gesture){m.gesture=null;m.idleStart=tick;m.gaze=null;}
      if(Number.isFinite(distance)&&distance>1e-6){
        const sx=(dx-dy)*16,sy=(dx+dy)*8,dir=heading(dx,dy);
        // The two actual locomotion strips are left/right running. On
        // near-vertical travel there is no approved leg cycle: use a gaze cue,
        // not a falsely labelled north/south walk or a mirrored body.
        const row=Math.abs(sx)<Math.abs(sy)*0.18?9:(sx>=0?1:2);
        if(!m.moving||m.row!==row)m.phase=0;
        else m.phase=(m.phase+Math.min(.30,distance/.25))%8;
        m.moving=true;m.row=row;m.heading=dir;m.stopTick=-Infinity;
        if(row===9)cell={...lookCell(dir),state:'vertical-gaze'};
        else{m.gaze=null;cell={row,column:Math.floor(m.phase)%8,state:row===1?'run-right':'run-left'};}
      }else{
        if(m.moving){m.moving=false;m.stopTick=tick;m.idleStart=tick+9;m.gaze=null;}
        if(viewer)cell=gazeToward(m,heading(viewer.tx-tx,viewer.ty-ty),tick);
        else if(tick-m.stopTick<9)cell=lookCell(m.heading);
        else{m.gaze=null;cell={row:0,column:Math.floor(Math.max(0,tick-m.idleStart)/11)%6,state:'idle'};}
      }
    }
    m.cell=cell;return cell;
  }
  const api=Object.freeze({COUNTS,ACTIONS,heading,lookCell,ready,createMotion,requestGesture,gestureActive,advance});
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AbbeyResidentAnimation=api;
})(globalThis);
