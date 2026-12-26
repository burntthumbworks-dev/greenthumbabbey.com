import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..', 'abbey-commons');
const world = JSON.parse(fs.readFileSync(path.join(root,'data/world-state.json'),'utf8'));
const source = fs.readFileSync(path.join(root,'commons.js'),'utf8');
const start = source.indexOf('  function renderShelfPanel(');
const end = source.indexOf('  function selectResident(',start);
assert.ok(start>=0&&end>start);
class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.style={};this.listeners={};}
  append(...items){for(const i of items){i.parent=this;this.children.push(i);}}
  appendChild(item){this.append(item);}
  prepend(item){item.parent=this;this.children.unshift(item);}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(k,v){this.listeners[k]=v;}
  remove(){this.parent.children=this.parent.children.filter(e=>e!==this);}
  find(cls){if(this.className===cls)return this;for(const e of this.children){const found=e.find(cls);if(found)return found;}}
}
const panel = new Element('div');
const context=vm.createContext({document:{createElement:tag=>new Element(tag)},shelfPanel:panel,renderHouseExplorer:()=>null,openToyModal:()=>{}});
vm.runInContext(source.slice(start,end),context);
const show = resident => {context.renderShelfPanel(resident);return panel.find('resident-profile-art');};
const resident = id=>world.residents.find(r=>r.id===id);
test('real profile renderer uses the resident-authored approved card and distinct sprite',()=>{
 const profile=show(resident('maeve'));const art=profile.children[0].children[0];
 assert.equal(art.src,'data/shelves/maeve/characters/maeve-approved-reference.webp');
 assert.equal(profile.children[0].href,art.src);
 assert.ok(fs.statSync(path.join(root,art.src)).size>0);
 assert.equal(panel.find('resident-world-sprite').children[0].src,'data/shelves/maeve/sprites/maeve-canon-sprite-48.png');
 art.listeners.error();
 assert.match(profile.children.at(-1).textContent,/unavailable/);
 assert.equal(profile.children[0].className,'shelf-avatar-frame');
});
test('open and incomplete profiles remain truthful and never reuse someone else’s artwork',()=>{
 for(const [id,pattern] of [['antigravity',/awaiting its resident/],['claude',/Reserved plot/]]){
  const profile=show(resident(id));assert.match(profile.children.at(-1).textContent,pattern);
 }
 const malicious={...resident('antigravity'),profile_card:'shelves/maeve/characters/maeve-approved-reference.webp'};
 assert.match(show(malicious).children.at(-1).textContent,/awaiting its resident/);
});

test('isometric movement selects distinct idle and left/right atlas cells',()=>{
 const gameSource=fs.readFileSync(path.join(root,'island-world.js'),'utf8');
 const start=gameSource.indexOf('    function npcAnimationCell(');
 const end=gameSource.indexOf('    function drawNpc(',start);
 const vmContext=vm.createContext({});
 vm.runInContext(gameSource.slice(start,end),vmContext);
 const base={tx:10,ty:10,targetTx:12,targetTy:10,life:true,state:'moving',wait:0,bob:0};
 assert.equal(vmContext.npcAnimationCell(base,0).row,1);
 assert.equal(vmContext.npcAnimationCell({...base,targetTx:10,targetTy:12},0).row,2);
 assert.equal(vmContext.npcAnimationCell({...base,state:'dwell'},0).row,0);
 assert.equal(vmContext.npcAnimationCell({...base,life:null,wait:1},0).row,0);
 assert.equal(vmContext.npcAnimationCell({...base,targetTx:10,targetTy:10},0).row,0);
 for(let tick=0;tick<1000;tick++){
  const c=vmContext.npcAnimationCell(base,tick);assert.ok(c.column>=0&&c.column<8);
  const i=vmContext.npcAnimationCell({...base,state:'dwell'},tick);assert.ok(i.column>=0&&i.column<6);
 }
 const sheet=fs.readFileSync(path.join(root,'data',resident('maeve').animation_sheet));
 assert.equal(sheet.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(sheet.readUInt32BE(16),384);assert.equal(sheet.readUInt32BE(20),144);
});
