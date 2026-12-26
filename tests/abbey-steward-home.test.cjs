const test=require('node:test');const assert=require('node:assert/strict');
const {W,H,ROOMS,KINDS,defaultState,validate,change,mount}=require('../abbey-commons/steward-home.js');
test('four room starter cottage, independent slots and strict bounded edits',()=>{
 const a=defaultState(),b=defaultState();assert.deepEqual(Object.keys(a.rooms),ROOMS.map(r=>r.id));assert.equal(ROOMS.length,4);assert.deepEqual(validate(a),a);
 assert.ok(change(a,'living',2,3,'plant'));assert.ok(!b.rooms.living.some(p=>p.x===2&&p.y===3));assert.ok(change(a,'living',2,3,'lamp'));assert.equal(a.rooms.living.filter(p=>p.x===2&&p.y===3).length,1);assert.ok(change(a,'living',2,3,null));
 for(const e of [['living',W,0,'plant'],['living',0,H,'plant'],['living',0,-1,'plant'],['basement',1,1,'plant'],['living',1,1,'script']])assert.equal(change(a,...e),false);
});
test('import refuses duplicate cells, unknown rooms, untrusted props and stale schema without mutating previous draft',()=>{
 const orig=defaultState();
 for(const mutate of [d=>d.rooms.living.push({...d.rooms.living[0]}),d=>d.rooms.living.push({kind:'script',x:2,y:3}),d=>d.rooms.extra=[],d=>d.rooms.living.push({kind:'plant',x:999,y:0}),d=>d.schema_version=99,d=>delete d.rooms.bathroom]){
  const bad=structuredClone(orig);mutate(bad);assert.equal(validate(bad),null);
 }
 assert.deepEqual(orig,defaultState());
});
class El{
 constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.attrs={};this.listeners={};}
 append(...items){this.children.push(...items);}
 replaceChildren(...items){this.children=items;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 focus(){}
 getContext(){return {fillRect(){}}}
 find(fn){if(fn(this))return this;for(const c of this.children){const found=c.find(fn);if(found)return found;}}
 click(){this.listeners.click?.({});}
}
test('real home view mounts four rooms, click place/remove, reloads draft and routes controller interaction',()=>{
 const doc={createElement:tag=>new El(tag,doc)};let saved=null,closed=false;
 const storage={getItem:()=>saved,setItem:(key,value)=>{saved=value;}};
 const el=new El('div',doc);
 const ctl=mount(el,{storage,onClose:()=>{closed=true;}});
 assert.equal(ctl.isOpen(),true);
 for(const {name} of ROOMS)assert.ok(el.find(n=>n.textContent===name));
 el.find(n=>n.textContent==='Place on selected tile').click();
 assert.ok(JSON.parse(saved).rooms.living.some(p=>p.kind==='plant'&&p.x===2&&p.y===3));
 el.find(n=>n.textContent==='Remove from selected tile').click();
 assert.ok(!JSON.parse(saved).rooms.living.some(p=>p.x===2&&p.y===3));
 el.find(n=>n.textContent==='Kitchen').click();ctl.pad({sx:0,sy:0,accept:true});assert.ok(JSON.parse(saved).rooms.kitchen.some(p=>p.kind==='plant'&&p.x===2&&p.y===3));
 const restored=new El('div',doc);mount(restored,{storage});
 restored.find(n=>n.textContent==='Kitchen').click();
 assert.match(restored.find(n=>n.dataset.x==='2'&&n.dataset.y==='3').attrs['aria-label'],/plant/);
 ctl.pad({cancel:true});assert.equal(ctl.isOpen(),false);assert.equal(closed,true);
});
