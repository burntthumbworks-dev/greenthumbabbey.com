// Original, hand-drawn pixel furniture and scenery. Coordinates share the walk grid.
(function(root){
'use strict';
const ink='#271d2b',dark='#482b31',oak='#8f4931',wood='#ba7042',gold='#eab55b',cream='#ffe3a0',sea='#42697b';
const themes={
 maeve:['#334563','#446da1','#819ebe'],gemini:['#254753','#257a80','#76bcad'],
 antigravity:['#54393b','#ae5532','#f1aa5d'],'claude-duet':['#364434','#507447','#afbd6a'],
 arcade:['#253049','#72467e','#f192bc'],riffbox:['#45283e','#982f46','#d27861'],
 kitchen:['#563931','#a94a36','#ec965b'],garden:['#2c5048','#538045','#c8ce79'],
 workshop:['#313b47','#366371','#69a59d'],'has-hall':['#262942','#3e498a','#829ee2']
};
function tools(c){
 c.imageSmoothingEnabled=false;
 const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)};
 const box=(x,y,w,h,col,edge=ink)=>{r(x,y,w,h,edge);r(x+1,y+1,w-2,h-2,col)};
 function beam(x,y,w,h){box(x,y,w,h,oak);r(x+2,y+1,w-4,1,wood);r(x+1,y+h-3,w-2,2,dark)}
 function glow(x,y,rad,color){
   const g=c.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,color);g.addColorStop(1,'#ffb74e00');r(x-rad,y-rad,2*rad,2*rad,g);
 }
 function leaf(x,y){r(x,y,2,7,'#40543b');r(x-4,y,5,3,'#66824b');r(x-3,y,3,1,'#a4b755');r(x+2,y+2,4,3,'#678f55');r(x+3,y+2,3,1,'#a8bd67')}
 function pot(x,y){box(x-6,y-9,12,9,'#ae5038');box(x-8,y-11,16,4,wood);r(x-4,y-6,2,4,'#fbac58');
   for(let i=-1;i<=1;i++){leaf(x+i*5,y-15-(i?0:6));r(x+i*5,y-17-(i?0:6),3,3,i?'#ea8053':cream)}}
 function lamp(x,y){
   glow(x,y-15,31,'#ffa12780');r(x-5,y-3,11,3,ink);r(x-3,y-4,7,2,gold);r(x-1,y-12,3,9,oak);
   box(x-6,y-20,13,10,gold);box(x-8,y-15,17,6,'#ffca65');r(x-5,y-15,11,3,cream);r(x-1,y-22,3,3,wood);glow(x,y-14,15,'#fff08a70');
 }
 function book(x,y){r(x-11,y-3,23,10,dark);for(const dx of [-10,1]){r(x+dx,y-5,10,10,cream);for(let i=0;i<3;i++)r(x+dx+2,y-3+i*2,6-i,1,'#ae8050')}r(x,y-4,1,10,oak);r(x+2,y+2,2,6,'#ca503c')}
 return {r,box,beam,leaf,pot,lamp,book,glow};
}
function backdrop(s){
 const a=document.createElement('canvas');a.width=384;a.height=224;
 const c=a.getContext('2d'),{r,box,beam,leaf,pot,glow}=tools(c);
 const [wall,fabric,light]=s.theme=themes[s.site.id]||['#33433f','#39635c','#93ad87'];
 r(0,0,384,224,ink);r(7,4,370,84,wall);
 for(let i=9;i<379;i+=12)for(let j=8;j<78;j+=12){r(i,j,1,4,'#ffeeaa20');r(i-1,j+1,3,1,'#ffeeaa20')}
 for(let i=5;i<375;i+=10){box(i,63,11,20,dark);r(i+1,64,1,15,oak)}
 beam(5,60,374,6);beam(5,78,374,6);
 for(let i=0;i<17;i++){
   const y=84+8*i;r(6,y,372,8,dark);
   for(let k=-48+(i*17)%47;k<378;k+=48){
     const j=(k+96+i*37)%5;
     r(k,y,47,7,['#965437','#a8603d','#a35a39','#995335','#ac6441'][j]);r(k+1,y,45,1,'#ffcc7b40');r(k+3,y+5,17+j*4,1,'#50263044');
     r(k+1,y+2,1,1,dark);r(k+43,y+5,1,1,dark);
   }
 }
 for(let i=0;i<8;i++)r(8,84+i*2,368,2,'#21152818');
 // Diamond medallion and embroidered border.
 box(104,116,176,71,dark);box(106,117,172,68,fabric,gold);box(113,122,158,58,fabric,light);
 for(let i=0;i<17;i++)for(const y of [119,182])r(110+10*i,y,4,1,cream);
 for(let i=0;i<23;i++)for(const x of [99,280])r(x,117+i*3,5,1,'#deb773');
 for(let i=-15;i<=15;i++){
   const d=15-Math.abs(i);
   for(const x of [140,192,244]){
     r(x-d,151+i,2*d+2,1,'#21142844');
     for(const m of [-1,1]){r(x+m*d,151+i,2,1,light);if(d>6)r(x+m*(d-7),151+i,2,1,gold)}
   }
 }
 for(const x of [0,370,82,288]){beam(x,0,14,x===0||x===370?224:88);r(x+3,7,2,72,wood);beam(x,74,14,12)}
 beam(0,0,384,10);beam(0,211,384,13);
 // Window over the tide, copper moon, distant hills, lit cottages and curtains.
 box(151,11,82,66,dark);box(155,14,74,58,'#233854',wood);
 for(let i=0;i<5;i++)r(157,16+i*10,70,10,['#243350','#384e79','#726b92','#c98179','#f5ad68'][i]);
 for(let i=0;i<25;i++)r(158+i*23%67,17+i*13%25,1,1,cream);
 r(202,21,10,12,cream);r(200,23,14,8,cream);r(204,20,6,14,cream);glow(207,26,18,'#ffe49966');
 for(let i=0;i<70;i++){const h=12+Math.round(6*Math.sin(i*.14)+4*Math.cos(i*.21));r(157+i,58-h,1,h,'#293859')}
 r(157,56,70,14,sea);
 for(let i=0;i<32;i++)r(158+i*19%64,56+i*7%13,3+i%3,1,i%4?light:gold);
 for(const x of [164,178,216]){r(x,49,9,7,dark);r(x-1,48,11,2,ink);r(x+1,46,7,2,ink);r(x+4,51,2,3,cream)}
 for(const x of [174,191,208])r(x,15,2,56,dark);
 r(156,39,72,3,dark);beam(148,71,88,6);
 for(const x of [150,221]){
   for(let i=0;i<58;i++){const w=5+Math.floor(Math.abs(i-36)*.31);r(x===150?x:x+12-w,13+i,w,1,fabric)}
   r(x+5,14,2,55,light);r(x,48,12,3,gold);
 }
 pot(169,71);
 for(const x of [95,287]){r(x,8,2,34,dark);box(x-5,35,12,16,wood);r(x-3,37,8,11,cream);r(x,36,1,14,gold);glow(x,43,28,'#ffbb4077')}
 for(const x of [11,61,138,241,309,356])for(let i=0;i<3+x%4;i++)leaf(x+i%2*3,8+i*4);
 if(!s.site.house)for(const x of [120,264]){
   box(x-16,15,32,45,dark,gold);box(x-13,18,26,39,fabric);
   for(let i=-9;i<=9;i++){let d=9-Math.abs(i);r(x-d,36+i,2*d+1,1,light)}
   r(x-1,22,3,29,gold);r(x-11,35,23,2,gold);r(x-2,34,5,5,cream);
 }
 for(const x of [18,365]){pot(x,208);leaf(x-2,184)}
 box(167,190,50,19,oak);box(169,192,46,15,dark,wood);
 for(let i=0;i<6;i++)r(182+i*2,196+i,21-4*i,1,cream);
 return a;
}
function paint(canvas,s,time,still){
 const c=canvas.getContext('2d'),{r,box,beam,pot,lamp,book,glow,leaf}=tools(c),[,fabric,light]=s.theme;
 c.drawImage(s.background,0,0);
 const pose=s.items.find(f=>f.action===s.pose&&f.at===s.pos);
 function piece(p){
   const i=p.cells[0],x=24+i%15*24+(p.w-1)*12,y=88+Math.floor(p.cells.at(-1)/15)*16;
   const k=p.kind;
   if(k==='exit')return;
   c.save();c.translate(x,y);
   r(-p.w*11,0,p.w*22,5,'#24152960');
   function table(){
     for(const dx of [-29,24]){beam(dx,-16,6,17);r(dx+2,-5,3,2,gold)}
     beam(-32,-18,64,9);box(-34,-26,68,11,wood);r(-32,-24,64,1,'#f6ae61');
   }
   if(k==='door'){
     box(-17,-61,34,63,oak);box(-14,-58,28,58,ink,wood);
     const w=s.opening?.p===p?6:26;
     r(-13,-56,w,54,dark);for(let j=0;j<w-3;j+=5)r(-13+j,-55,4,52,oak);
     for(const dy of [-49,-12]){r(-13,dy,w,3,ink);r(-11,dy+1,2,1,gold)}
     r(w-19,-29,4,4,gold);beam(-18,-3,36,5);
     if(w>10){box(-8,-46,16,13,dark,gold);r(-5,-41,10,2,cream);r(-1,-44,2,8,cream)}
   }else if(k==='shelf'||k==='pantry'||k==='towels'){
     box(-30,-62,60,64,oak);box(-27,-59,54,56,ink);
     for(let j=0;j<4;j++){
       for(let n=0;n<10;n++){
         let h=7+(n*7+j*2)%5;
         if(k==='shelf'){r(-24+5*n,-45+j*13-h,4,h,[fabric,'#b25238','#67834e','#c78742','#6b4971',sea][(j*3+n)%6]);r(-24+n*5,-47+j*13,4,1,gold)}
         else if(n%2===0){box(-24+n*5,-54+j*13,10,9,j%2?light:cream);r(-22+n*5,-52+j*13,6,2,wood)}
       }
       beam(-28,-46+13*j,56,4);
     }
     beam(-33,-64,66,6);pot(-14,-64);
   }else if(k==='fire'||k==='stove'){
     box(-26,-43,52,44,'#77605a');for(let j=0;j<5;j++)for(let n=0;n<4;n++)box(-25+n*13,-41+j*8,13,8,'#927668',dark);
     box(-17,-29,34,31,ink,dark);beam(-31,-45,62,7);
     for(let n=0;n<7;n++){const h=8+Math.round(5*Math.sin(n*4+time/230));r(-12+4*n,-5-h,4,h,'#ec6929');r(-12+4*n,-7-h/2,3,6,cream)}
     beam(-20,-5,40,6);glow(0,-11,37,'#ff8a207a');lamp(13,-45);pot(-16,-45);
   }else if(k==='chair'||k==='bench'){
     const w=k==='chair'?20:32;
     box(-w,-38,w*2,38,dark);box(3-w,-40,w*2-6,34,fabric);r(5-w,-38,2*w-10,2,light);
     for(let j=-w+9;j<w-4;j+=10)r(j,-28,2,2,gold);
     box(2-w,-14,w*2-4,12,light);r(4-w,-8,w*2-8,5,fabric);
     for(const dx of [-w,w-6]){box(dx,-20,7,22,oak);r(dx+1,-19,5,3,gold)}
   }else if(k==='bed'||k==='tub'){
     box(-42,-38,84,39,k==='bed'?oak:cream);box(-40,-34,80,27,cream);box(-37,-31,74,21,light);
     if(k==='bed'){box(-37,-32,23,22,'#fff2bc',gold);box(-12,-33,51,30,fabric);for(let n=0;n<6;n++)r(-10+n*8,-31,3,26,light)}
     else for(let n=0;n<10;n++)r(-33+n*7,-30+n%3*4,6,3,cream);
     beam(-43,-9,86,9);
   }else if(k==='plant'){for(let n=-1;n<=1;n++){pot(n*18,-4);for(let j=0;j<4;j++)leaf(n*18+j%2*4,-22-j*5)}}
   else if(k==='mirror'){box(-18,-61,36,49,light,gold);r(-12,-53,5,20,cream);beam(-24,-12,48,11)}
   else if(k==='chest'){box(-29,-24,58,24,oak);beam(-30,-25,60,10);box(-3,-17,7,8,gold)}
   else if(k==='arcade'){
     for(const dx of [-22,0,22]){box(dx-10,-55,21,55,fabric);box(dx-8,-45,17,18,ink,light);r(dx-5,-52,11,3,gold);r(dx-4,-37,8,3,'#72e7bb');r(dx-7,-23,14,5,light);r(dx+2,-24,3,3,'#ff5e58');glow(dx,-38,12,'#59ffd542')}
   }else if(k==='garden'){for(let j=-1;j<=1;j++){box(j*22-11,-14,22,15,oak);pot(j*22,-12)}}
   else if(k==='riffbox'){
     box(-36,-48,72,45,cream);box(-33,-45,66,37,sea);r(-31,-19,62,9,'#283350');r(13,-40,9,9,cream);
     for(let j=0;j<12;j++)r(-30+j*5,-16-j%4*2,4,7,ink);
     for(const dx of [-36,30])r(dx,-47,7,45,fabric);
   }else{
     table();lamp(21,-24);
     if(k==='kitchen'||k==='table'){box(-22,-39,17,16,sea);r(-27,-37,7,4,oak);r(-19,-42,11,3,gold);box(1,-31,9,8,cream)}
     else{book(-4,-24);if(k==='has-hall'){c.strokeStyle=gold;c.lineWidth=2;c.beginPath();c.arc(-15,-39,12,0,Math.PI*2);c.stroke();r(-16,-53,2,30,gold)}else pot(-24,-25)}
   }
   c.restore();
 }
 function person(){
   const sitting=pose&&['chair','rest'].includes(s.pose),work=s.pose==='work',bed=pose?.kind==='bed';
   const i=pose?.cells[0]||0;
   const x=Math.round(sitting||work?24+i%15*24+(pose.w-1)*12:s.x),y=Math.round(sitting?152:work?144:s.y);
   const {image,sheet,steward}=s.avatar,active=s.state==='walk'||s.state==='run';
   const phase=Math.floor(s.distance/6),tick=Math.floor(time/185);
   let row=active?(s.facing>0?1:2):work?8:s.pose==='shelf'?6:0;
   const col=still?0:active?phase%8:tick%6;
   c.save();c.translate(x,y);
   if(!sitting&&!work)r(-12,-3,24,4,'#301b2a66');
   if(bed){c.translate(-22,-15);c.rotate(-Math.PI/2);c.translate(0,39)}
   else if(sitting){c.beginPath();c.rect(-30,-50,60,39);c.clip();c.translate(0,2)}
   if(sheet?.naturalWidth===384&&sheet.naturalHeight===528)c.drawImage(sheet,col*48,row*48,48,48,-24,-46,48,48);
   else if(image?.naturalWidth)c.drawImage(image,-20,-39+(active&&!still?phase%2:0),40,40);
   else if(steward)c.drawImage(steward[active?(s.facing>0?'right':'left'):'down'][active&&!still?1+phase%2:0],-15,-36,30,36);
   c.restore();
   if(bed){box(x-9,y-32,48,28,fabric);for(let j=0;j<5;j++)r(x-5+j*9,y-31,3,25,light)}
   else if(sitting){box(x-13,y-15,26,13,fabric,dark);r(x-12,y-14,24,2,light);for(let j=-10;j<=10;j+=5)r(x+j,y-6,2,5,gold)}
   if(s.pose==='shelf')book(x,y-16);
   if(s.pose==='rest'){r(x+15,y-44,3,3,cream);r(x+20,y-50,4,4,cream)}
 }
 let drawn=false;
 for(const p of s.items.slice().sort((a,b)=>a.cells.at(-1)-b.cells.at(-1))){
   const y=88+16*Math.floor(p.cells.at(-1)/15);
   if(!drawn&&(y>s.y||p===pose&&s.pose==='work')){person();drawn=true}
   piece(p);
 }
 if(!drawn)person();
 if(s.target&&!still){
   const i=s.target.at,x=24+i%15*24,y=88+Math.floor(i/15)*16;
   r(x-6,y,12,2,cream);r(x-3,y+2,6,2,gold);
 }
 const g=c.createRadialGradient(192,116,92,192,116,220);g.addColorStop(0,'#210b1a00');g.addColorStop(1,'#150a2166');r(0,0,384,224,g);
}
root.AbbeyRoomArt={backdrop,paint};
})(globalThis);
