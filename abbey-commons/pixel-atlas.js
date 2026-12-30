// Greenthumb Abbey Isle — Scarward-Grade Isometric Pixel-Art Atlas Bakery
// Pre-bakes crisp nearest-neighbor pixel-art isometric terrain blocks (masonry/earth cliffs,
// carved flagstones, animated water ripples, seasonal snow/autumn/spring grass),
// dithered pixel trees, shingled 3D cottages, and chibi sprites onto offscreen canvases.

(function () {
  const INK = '#161114';

  function makeCanvas(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    drawFn(ctx, w, h);
    return c;
  }

  function px(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function hash(x, y, s = 0) {
    let n = Math.imul(x + 17, 374761393) + Math.imul(y + 31, 668265263) + Math.imul(s + 1, 1442695041);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Paint a Scarward-style 32x16 isometric pixel diamond + optional 3D textured cliff walls (height = cliffH)
  function bakeIsoBlock(opts) {
    const W = 32;
    const H = 16;
    const cliffH = opts.cliffH || 10;
    const totalH = H + cliffH + 2;

    return makeCanvas(W, totalH, (ctx) => {
      const hw = W / 2;
      const hh = H / 2;
      const seed = opts.seed || 0;

      // 1. Textured 3D Left & Right Cliff / Masonry Faces
      if (cliffH > 0 && opts.cliff) {
        const { leftBase, leftDark, leftHi, rightBase, rightDark, rightHi, mortar, moss } = opts.cliff;
        for (let x = 0; x < hw; x++) {
          const topY = hh + Math.floor((x / hw) * hh);
          for (let dy = 0; dy < cliffH; dy++) {
            const y = topY + dy;
            const isEdge = x === 0 || dy === cliffH - 1;
            const row = Math.floor(dy / 4);
            const brickX = (x + row * 4) % 7;
            let col = leftBase;
            if (isEdge) col = INK;
            else if (dy === 0) col = mortar || leftDark;
            else if (dy % 4 === 3 || brickX === 0) col = mortar || leftDark;
            else if (dy % 4 === 1 && brickX < 5) col = leftHi;
            else if (moss && dy <= 2 && hash(x, dy, seed) > 0.62) col = moss;
            else if (hash(x, y, seed + 3) < 0.25) col = leftDark;
            px(ctx, x, y, 1, 1, col);
          }
        }
        for (let x = hw; x < W; x++) {
          const rx = x - hw;
          const topY = H - 1 - Math.floor((rx / hw) * hh);
          for (let dy = 0; dy < cliffH; dy++) {
            const y = topY + dy;
            const isEdge = x === W - 1 || dy === cliffH - 1 || rx === 0;
            const row = Math.floor(dy / 4);
            const brickX = (rx + row * 3) % 7;
            let col = rightBase;
            if (isEdge) col = INK;
            else if (dy === 0) col = mortar || rightDark;
            else if (dy % 4 === 3 || brickX === 0) col = mortar || rightDark;
            else if (dy % 4 === 1 && brickX > 1) col = rightHi;
            else if (moss && dy <= 2 && hash(x, dy, seed + 5) > 0.72) col = moss;
            else if (hash(x, y, seed + 7) < 0.3) col = rightDark;
            px(ctx, x, y, 1, 1, col);
          }
        }
      }

      // 2. Crisp Pixel-Dithered Isometric Top Diamond
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const dx = Math.abs(x + 0.5 - hw) / hw;
          const dy = Math.abs(y + 0.5 - hh) / hh;
          if (dx + dy > 1.0) continue;

          let col = opts.base;
          const n = hash(x, y, seed);
          const edge = dx + dy;

          if (opts.style === 'stone') {
            // Larger, low contrast paving stones. Keep the brightest values for actors.
            const u=(x+2*y+32)%16,v=(32-x+2*y)%16;
            if(u===0||v===0)col=opts.shade;
            else if((u===1||v===1)&&n>.28)col=opts.hi;
            else if(n<.025)col=opts.shade;
          } else if (opts.style === 'water') {
            // Seamless rippling Scarward canal/ocean pixel water with gentle horizontal glints
            const f = opts.frame || 0;
            if ((y + f) % 5 === 1 && ((x + f * 4 + y * 3) % 11) < 3) col = opts.hi;
            else if ((x + y * 2 + f * 2) % 7 === 0) col = opts.shade;
            else if (opts.accent && (x + y * 3 + f) % 11 === 0) col = opts.accent;
          } else if (opts.style === 'wood') {
            // Oak bridge / pier planks with 1px seams
            const plank = Math.floor((x + y * 2) / 5);
            const seam = ((x + y * 2) % 5 + 5) % 5;
            if (edge > 0.95 && y >= hh) col = opts.shade;
            else if (seam === 0) col = opts.shade;
            else if (seam === 1) col = opts.hi;
            else if (plank % 2 === 0 && n < 0.25) col = opts.shade;
          } else {
            // Seamless hand-dithered Scarward grass / winter snow / autumn meadow / sand
            if ((x + y * 2) % 6 === 0 && n < 0.16) col = opts.shade;
            else if (n > 0.976) col = opts.hi;
            else if (opts.accent && n < 0.022) col = opts.accent;
            else if (edge > 0.95 && y >= hh && n < 0.15) col = opts.shade;
          }
          px(ctx, x, y, 1, 1, col);
        }
      }

      // Optional tiny pixel grass tufts / pebbles on top
      if (opts.tufts && opts.tuftCol) {
        const spots = [[10, 6], [20, 8], [15, 10]];
        for (const [tx, ty] of spots) {
          if (hash(tx, ty, seed) > 0.45) {
            px(ctx, tx, ty - 1, 1, 2, opts.tuftCol);
            px(ctx, tx + 1, ty, 1, 1, opts.hi);
          }
        }
      }
    });
  }

  // Bake Scarward-grade crisp pixel-art trees (Oak, Apple, Pine, Winter Pine, Christmas Pine)
  function bakePixelTree(kind, season) {
    const isWinter = season === 'winter';
    const isAutumn = season === 'autumn';
    const isSpring = season === 'spring';

    if(['pine','apple','oak'].includes(kind))return makeCanvas(76,92,ctx=>{
      const r=(x,y,w,h,c)=>px(ctx,Math.round(x+38),Math.round(y+87),w,h,c);
      for(let j=-5;j<=5;j++)r(-17+2*Math.abs(j),j,38-4*Math.abs(j),1,'#29213944');
      for(let j=0;j<=38;j++){
        const w=j<7?11-j:5;
        r(-w,-j,2*w+1,1,INK);r(-w+1,-j,2*w-1,1,'#714334');r(-w+2,-j,w-2,1,j%9?'#ae7041':'#965033');
      }
      const pal=isAutumn?['#55303a','#954133','#c86a34','#eda645','#ffda74']:['#172e36','#1d4642','#29624d','#568653','#98b856'];
      if(kind==='pine'){
        for(let l=0;l<5;l++){
          const w=28-4*l,y=-19-l*12;
          for(let x=-w;x<=w;x++){
            const d=Math.abs(x)/w,tip=y-28+Math.round(d*24),edge=y+Math.round(3*Math.sin(x*.6+l)-d*4);
            for(let j=tip;j<=edge;j++){
              const noise=hash(x,j,l),v=j-tip+Math.sin(x*.45)*3;
              let col=pal[x>0?1:2];
              if(j===edge||j===tip)col=pal[0];
              else if(v<8+noise*3)col=isWinter?(x>0?'#afc9da':'#eaf6f5'):pal[x>0?3:4];
              else if(v<14+noise*4)col=pal[x>0?2:3];
              r(x,j,1,1,col);
            }
          }
        }
      }else{
        for(const [cx,cy,w] of [[-14,-33,16],[12,-33,18],[0,-29,14],[-18,-48,15],[15,-49,16],[0,-49,17],[-10,-61,13],[9,-62,13],[0,-68,12]]){
          for(let x=-w;x<=w;x++){
            const h=Math.round(Math.sqrt(w*w-x*x)*.87+Math.sin(x*.8)*1.3);
            for(let j=-h;j<=h;j++){
              const t=hash(x+cx,j+cy,2),v=j+x*.4+Math.sin(x*.68)*2+t*4;
              let col=pal[v<-6?4:v<0?3:v<7?2:1];
              if(isWinter&&v<-1)col=v<-6?'#f3faf9':'#abcadd';
              if(Math.abs(j)===h)col=pal[0];
              r(cx+x,cy+j,1,1,col);
            }
          }
          if(kind==='apple'&&!isWinter){r(cx-3,cy,6,6,INK);r(cx-2,cy,4,5,'#dc4431');r(cx-2,cy+1,2,1,'#ffd59e')}
        }
      }
    });
    if(kind==='palm')return makeCanvas(80,94,ctx=>{
      const r=(x,y,w,h,c)=>px(ctx,Math.round(x),Math.round(y),w,h,c);
      for(let j=-5;j<=5;j++)r(27+Math.abs(j)*2,87+j,35-4*Math.abs(j),1,'#13304550');
      for(let j=0;j<56;j++){
        const t=j/55,x=36+5*t-6*Math.sin(t*3),w=3+Math.floor(3*t);
        r(x-w,34+j,w*2+1,1,'#302231');r(x-w+1,34+j,w*2-1,1,j%6===1?'#644333':'#a56237');
        r(x-w+2,34+j,w-1,1,j%6?'#d58c50':'#f6bf67');
      }
      for(const [dx,dy,h] of [[-14,-14,13],[19,-12,17],[-32,2,19],[36,0,16],[-31,15,15],[27,18,17],[-12,23,12],[11,19,9]]){
        for(let layer=0;layer<2;layer++)for(let i=1;i<=32;i++){
          const t=i/32,x=36+dx*t,y=33+dy*t-h*4*t*(1-t),w=Math.round(8*Math.sin(t*Math.PI));
          if(!layer)r(x-2,y-2,5,w+5,'#153436');
          else{
            r(x-1,y,3,w+2,'#1a5847');r(x-1,y,3,Math.max(1,w-1),i%5<2?'#347b4b':'#509348');
            r(x-1,y-1,3,2,i<22?'#aaca55':'#7bad4f');
            if(i%4===0)r(x+Math.sign(dx)*2,y+w,1,3,'#1d6047');
          }
        }
      }
      for(const [x,y] of [[27,34],[38,33],[32,37]]){
        r(x,y,8,8,INK);r(x+1,y+1,6,6,'#83442c');r(x+2,y+1,4,4,'#cb7f38');r(x+2,y+2,2,1,'#ffcb66');
      }
    });
    if (kind === 'christmas') {
      return makeCanvas(36, 46, (ctx) => {
        // Shadow
        for (let y = 39; y <= 44; y++) {
          for (let x = 8; x <= 27; x++) {
            if (Math.hypot((x - 18) * 0.7, (y - 41.5) * 1.5) < 7) px(ctx, x, y, 1, 1, 'rgba(14,10,16,0.45)');
          }
        }
        // Trunk
        px(ctx, 15, 34, 6, 8, INK);
        px(ctx, 16, 35, 2, 6, '#7a4d2c');
        px(ctx, 18, 35, 2, 6, '#52321b');
        // 3 lush tiered evergreen pixel boughs
        const tiers = [
          { y0: 21, h: 14, halfW: 13 },
          { y0: 13, h: 12, halfW: 10 },
          { y0: 6, h: 10, halfW: 7 },
        ];
        for (const t of tiers) {
          for (let dy = 0; dy < t.h; dy++) {
            const w = Math.max(1, Math.round(((dy + 1) / t.h) * t.halfW));
            for (let dx = -w; dx <= w; dx++) {
              const x = 18 + dx;
              const y = t.y0 + dy;
              const isOut = Math.abs(dx) === w || dy === t.h - 1 || dy === 0;
              let col = '#2c6b3f';
              if (isOut) col = INK;
              else if (dx < -w * 0.25 && dy < t.h - 2) col = '#4a995b';
              else if (dx > w * 0.35) col = '#1d472a';
              else if ((x + y) % 4 === 0) col = '#3a824e';
              px(ctx, x, y, 1, 1, col);
            }
          }
        }
        // Golden pixel star
        px(ctx, 17, 1, 3, 5, '#f5d26b');
        px(ctx, 16, 2, 5, 3, '#fff0b3');
        px(ctx, 18, 3, 1, 1, '#ffffff');
        // Ornaments
        const bulbs = [[13, 29, '#e84a3c'], [22, 30, '#f5d26b'], [18, 26, '#5cd1f5'], [15, 19, '#f5d26b'], [21, 20, '#e84a3c'], [17, 13, '#5cd1f5'], [19, 12, '#e84a3c']];
        for (const [bx, by, bc] of bulbs) {
          px(ctx, bx, by, 2, 2, bc);
          px(ctx, bx, by, 1, 1, '#fff7de');
        }
      });
    }

    if (kind === 'pine') {
      return makeCanvas(28, 38, (ctx) => {
        for (let y = 32; y <= 36; y++) {
          for (let x = 7; x <= 20; x++) {
            if (Math.hypot((x - 14) * 0.8, (y - 34) * 1.6) < 5.5) px(ctx, x, y, 1, 1, 'rgba(14,10,16,0.42)');
          }
        }
        px(ctx, 12, 27, 4, 7, INK);
        px(ctx, 13, 28, 1, 5, '#6e4529');
        px(ctx, 14, 28, 1, 5, '#472c19');
        const tiers = [
          { y0: 16, h: 12, halfW: 10 },
          { y0: 9, h: 10, halfW: 8 },
          { y0: 3, h: 8, halfW: 5 },
        ];
        for (const t of tiers) {
          for (let dy = 0; dy < t.h; dy++) {
            const w = Math.max(1, Math.round(((dy + 1) / t.h) * t.halfW));
            for (let dx = -w; dx <= w; dx++) {
              const x = 14 + dx;
              const y = t.y0 + dy;
              const isOut = Math.abs(dx) === w || dy === t.h - 1 || dy === 0;
              let col = '#2a593a';
              if (isOut) col = INK;
              else if (isWinter && dy <= 2 && dx <= w * 0.4) col = '#eef6fc';
              else if (isWinter && dy === 3 && (x + y) % 2 === 0) col = '#c6dbe8';
              else if (dx < -w * 0.2) col = '#448252';
              else if (dx > w * 0.35) col = '#1b3b27';
              else if ((x + y) % 3 === 0) col = '#356e46';
              px(ctx, x, y, 1, 1, col);
            }
          }
        }
      });
    }

    // Oak / Apple / Seasonal Blossom Pixel Tree (32x38)
    let cDark = '#244a2a';
    let cMid = '#3d7841';
    let cHi = '#68ab57';
    let cTip = '#96cf74';
    if (isAutumn) {
      cDark = '#78321b'; cMid = '#b85425'; cHi = '#e08334'; cTip = '#f5ba58';
    } else if (isSpring) {
      cDark = '#8c445c'; cMid = '#c76d89'; cHi = '#eb9cb4'; cTip = '#ffd4e1';
    } else if (isWinter) {
      cDark = '#2f523a'; cMid = '#487352'; cHi = '#d6e7f2'; cTip = '#f5fbff';
    }

    return makeCanvas(32, 38, (ctx) => {
      // Shadow
      for (let y = 32; y <= 36; y++) {
        for (let x = 7; x <= 24; x++) {
          if (Math.hypot((x - 16) * 0.7, (y - 34) * 1.6) < 6.2) px(ctx, x, y, 1, 1, 'rgba(14,10,16,0.42)');
        }
      }
      // Bark-textured pixel trunk
      px(ctx, 13, 22, 6, 12, INK);
      px(ctx, 14, 23, 2, 10, '#7d5030');
      px(ctx, 16, 23, 2, 10, '#52331d');
      px(ctx, 14, 26, 1, 2, '#996741');

      // Multi-lobe pixel canopy with crisp 1px dark ink outline & dithered leaf clusters
      const lobes = [[11, 16, 7.2], [21, 16, 7.0], [16, 11, 8.2], [16, 18, 6.8]];
      const inside = (x, y) => lobes.some(([lx, ly, lr]) => Math.hypot(x - lx, y - ly) <= lr);

      for (let y = 2; y <= 26; y++) {
        for (let x = 2; x <= 29; x++) {
          if (!inside(x, y)) continue;
          const border = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
          if (border) {
            px(ctx, x, y, 1, 1, INK);
            continue;
          }
          const n = hash(x, y, kind === 'apple' ? 9 : 4);
          let col = cMid;
          if (y < 10 && x < 19) col = n > 0.35 ? cTip : cHi;
          else if (y < 15 && x < 21) col = n > 0.45 ? cHi : cMid;
          else if (y > 19 || x > 21) col = n > 0.3 ? cDark : cMid;
          else if ((x + y * 2) % 4 === 0) col = cDark;
          else if (n > 0.8) col = cHi;
          px(ctx, x, y, 1, 1, col);
        }
      }
      if (kind === 'apple' && !isWinter) {
        for (const [ax, ay] of [[10, 14], [19, 12], [15, 18], [22, 17]]) {
          px(ctx, ax, ay, 2, 2, '#d93d2e');
          px(ctx, ax, ay, 1, 1, '#ff9c8a');
        }
      }
    });
  }

  // Bake crisp pixel-art chibi Steward (20x28, Scarward DS/GBA proportions)
  function bakeStewardFrames() {
    const makeFrame = (dir, step) => makeCanvas(20, 28, (ctx) => {
      // Shadow
      px(ctx, 5, 24, 10, 3, 'rgba(14,10,16,0.42)');
      // Boots
      const lOff = step === 1 ? -1 : 0;
      const rOff = step === 2 ? -1 : 0;
      px(ctx, 6, 21 + lOff, 3, 4, INK);
      px(ctx, 7, 22 + lOff, 1, 2, '#7d4d2c');
      px(ctx, 11, 21 + rOff, 3, 4, INK);
      px(ctx, 12, 22 + rOff, 1, 2, '#7d4d2c');
      // Cloak & torso
      px(ctx, 5, 13, 10, 9, INK);
      px(ctx, 6, 14, 8, 7, '#2f6346');
      px(ctx, 6, 14, 3, 7, '#43855d'); // sunlit left shoulder
      px(ctx, 9, 14, 2, 7, '#e8d7b7'); // linen tunic strip
      px(ctx, 9, 14, 2, 2, '#f2c96b'); // brass knot clasp
      // Chibi head & hood
      px(ctx, 5, 4, 10, 10, INK);
      px(ctx, 6, 5, 8, 8, '#2f6346');
      px(ctx, 6, 5, 4, 3, '#43855d');
      if (dir !== 'up') {
        const ex = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
        px(ctx, 7, 7, 6, 5, '#f2d6b6');
        px(ctx, 8 + ex, 9, 1, 2, INK);
        px(ctx, 11 + ex, 9, 1, 2, INK);
        px(ctx, 8 + ex, 9, 1, 1, '#ffffff');
      }
      // Brass pocket lantern in hand
      const lx = dir === 'left' ? 3 : 14;
      px(ctx, lx, 15, 3, 5, INK);
      px(ctx, lx + 1, 16, 1, 3, '#ffe999');
    });

    const dirs = ['down', 'up', 'left', 'right'];
    const frames = {};
    for (const d of dirs) {
      frames[d] = [makeFrame(d, 0), makeFrame(d, 1), makeFrame(d, 2)];
    }
    return frames;
  }

  function createSeasonAtlas(season, mood) {
    const isNight = mood === 'night';
    const isDusk = mood === 'dusk';
    const isWinter = season === 'winter';
    const isAutumn = season === 'autumn';

    const earthCliff = {
      leftBase: isNight ? '#3f3329' : '#634d3b',
      leftDark: isNight ? '#29201a' : '#453528',
      leftHi: isNight ? '#524336' : '#7d634d',
      rightBase: isNight ? '#2b221c' : '#47372a',
      rightDark: isNight ? '#1b1511' : '#30251c',
      rightHi: isNight ? '#3a2f27' : '#5c4838',
      mortar: '#1f1714',
      moss: isWinter ? '#cfe0eb' : '#46693a',
    };

    const stoneCliff = {
      leftBase: isNight ? '#44464d' : '#6c6f73',
      leftDark: isNight ? '#2c2d33' : '#4d5054',
      leftHi: isNight ? '#5c5e66' : '#8e9194',
      rightBase: isNight ? '#303138' : '#505357',
      rightDark: isNight ? '#1f2026' : '#36383b',
      rightHi: isNight ? '#42444c' : '#686b70',
      mortar: '#1d1a1f',
      moss: isWinter ? '#d4e4ed' : '#4a6e3e',
    };

    const grassPal = isWinter
      ? {
          base: isNight ? '#7c93a6' : isDusk ? '#b4c9d9' : '#e2eef7',
          shade: isNight ? '#64798c' : isDusk ? '#95adc2' : '#c0d5e6',
          hi: isNight ? '#9ab2c4' : isDusk ? '#d4e4f0' : '#f7fbff',
          rim: isNight ? '#455563' : '#7a92a6',
          tuftCol: '#9eb6c7',
        }
      : isAutumn
        ? {
            base: isNight ? '#574e2d' : isDusk ? '#85733b' : '#b39846',
            shade: isNight ? '#423a21' : isDusk ? '#69592b' : '#8f7734',
            hi: isNight ? '#73673d' : isDusk ? '#a6914c' : '#cfb55d',
            rim: '#362d1a',
            tuftCol: '#c46c2b',
          }
        : {
            base: isNight ? '#2b472b' : isDusk ? '#466e40' : '#5c914b',
            shade: isNight ? '#1f3620' : isDusk ? '#355731' : '#467339',
            hi: isNight ? '#3d633b' : isDusk ? '#5f8f54' : '#7cb564',
            rim: '#20331e',
            tuftCol: '#3d6934',
          };

    const meadowPal = isWinter
      ? {
          base: isNight ? '#849cb0' : isDusk ? '#bfd4e3' : '#ebf4fa',
          shade: isNight ? '#6d8396' : isDusk ? '#a2b9cc' : '#cce0ee',
          hi: isNight ? '#a3bacc' : isDusk ? '#deecf5' : '#ffffff',
          rim: '#7a92a6',
          tuftCol: '#a9c1d1',
        }
      : {
          base: isNight ? '#335231' : isDusk ? '#517d48' : '#6ca355',
          shade: isNight ? '#263e25' : isDusk ? '#3f6338' : '#548542',
          hi: isNight ? '#476e43' : isDusk ? '#6e9e60' : '#8ec46e',
          rim: '#263b22',
          tuftCol: '#4c7a3d',
        };

    const forestPal = isWinter
      ? {
          base: isNight ? '#5f7485' : isDusk ? '#8da3b5' : '#bdd1e0',
          shade: isNight ? '#4a5c6b' : isDusk ? '#73899c' : '#9bb3c7',
          hi: isNight ? '#7c93a6' : isDusk ? '#b0c5d6' : '#dcebf5',
          rim: '#485a69',
          tuftCol: '#55755e',
        }
      : {
          base: isNight ? '#203824' : isDusk ? '#325736' : '#437345',
          shade: isNight ? '#16291a' : isDusk ? '#244028' : '#315734',
          hi: isNight ? '#2e4f33' : isDusk ? '#457349' : '#5a9159',
          rim: '#18291b',
          tuftCol: '#2b4f2e',
        };

    const tiles = {
      grass: [0, 1, 2].map((s) => bakeIsoBlock({ ...grassPal, cliff: earthCliff, tufts: true, seed: s + 1 })),
      meadow: [0, 1].map((s) => bakeIsoBlock({ ...meadowPal, cliff: earthCliff, tufts: true, seed: s + 11 })),
      forest: [0, 1].map((s) => bakeIsoBlock({ ...forestPal, cliff: earthCliff, tufts: true, seed: s + 21 })),
      yard: [0, 1].map((s) => bakeIsoBlock({
        base: isWinter ? meadowPal.base : (isNight ? '#375934' : isDusk ? '#58874c' : '#75ad5a'),
        shade: isWinter ? meadowPal.shade : (isNight ? '#2a4528' : isDusk ? '#466e3c' : '#5d8f46'),
        hi: isWinter ? meadowPal.hi : (isNight ? '#4c7547' : isDusk ? '#73a663' : '#96cc74'),
        rim: isWinter ? '#7a92a6' : '#2a4225',
        cliff: stoneCliff,
        seed: s + 31,
      })),
      sand: bakeIsoBlock({
        base: isNight ? '#7d6e52' : isDusk ? '#b59d72' : (isWinter ? '#dfd6c3' : '#e0c790'),
        shade: isNight ? '#63563e' : isDusk ? '#96805a' : (isWinter ? '#c4baaa' : '#c2a76f'),
        hi: isNight ? '#998868' : isDusk ? '#d1ba8e' : '#f5e4bc',
        rim: '#594b36',
        cliff: earthCliff,
        cliffH: 6,
        seed: 41,
      }),
      road: [0, 1].map((s) => bakeIsoBlock({
        style: 'stone',
        base: isNight ? '#594e40' : isDusk ? '#8a7860' : '#b8a282',
        shade: isNight ? '#453c31' : isDusk ? '#6e5f4b' : '#998468',
        hi: isNight ? '#736554' : isDusk ? '#a89478' : '#d6c1a1',
        mortar: isNight ? '#2b251e' : '#4a3f32',
        accent: isWinter ? '#d6e7f2' : '#537345',
        cliff: earthCliff,
        seed: s + 51,
      })),
      plaza: [0, 1].map((s) => bakeIsoBlock({
        style: 'stone',
        base: isNight ? '#635c52' : isDusk ? '#948979' : '#b5a38e',
        shade: isNight ? '#4d473f' : isDusk ? '#786e60' : '#978372',
        hi: isNight ? '#7d7568' : isDusk ? '#b3a796' : '#cab59d',
        mortar: isNight ? '#2b2723' : '#524b42',
        accent: isWinter ? '#d8e9f5' : '#5a7d4a',
        cliff: stoneCliff,
        seed: s + 61,
      })),
      bridge: bakeIsoBlock({
        style: 'wood',
        base: isNight ? '#634328' : isDusk ? '#8c5e36' : '#ad7644',
        shade: isNight ? '#3d2817' : '#5c3b1f',
        hi: isNight ? '#805937' : '#cc945c',
        cliff: {
          leftBase: '#5c3b1f', leftDark: '#3d2613', leftHi: '#7a502c',
          rightBase: '#422a15', rightDark: '#291a0d', rightHi: '#59391e',
          mortar: INK,
        },
        cliffH: 6,
        seed: 71,
      }),
      water: [0, 1, 2].map((f) => bakeIsoBlock({
        style: 'water',
        frame: f,
        base: isNight ? '#19354d' : isDusk ? '#265373' : '#317294',
        shade: isNight ? '#122638' : isDusk ? '#1b3e57' : '#235875',
        hi: isNight ? '#4a7fa3' : isDusk ? '#7bb8db' : '#a6e0f7',
        accent: isNight ? '#224763' : '#4085a8',
        rim: isNight ? '#112233' : '#204b63',
        cliffH: 0,
        seed: 81 + f,
      })),
      deepWater: [0, 1, 2].map((f) => bakeIsoBlock({
        style: 'water',
        frame: f,
        base: isNight ? '#112338' : isDusk ? '#1a3a57' : '#215375',
        shade: isNight ? '#0b1726' : isDusk ? '#122940' : '#183f5c',
        hi: isNight ? '#305978' : isDusk ? '#4a7ea3' : '#65a8cf',
        rim: isNight ? '#0c1826' : '#163a54',
        cliffH: 0,
        seed: 91 + f,
      })),
    };

    const trees = {
      oak: bakePixelTree('oak', season),
      apple: bakePixelTree('apple', season),
      pine: bakePixelTree('pine', season),
      palm: bakePixelTree('palm', 'summer'),
      christmas: bakePixelTree('christmas', season),
    };

    const steward = bakeStewardFrames();
    return { tiles, trees, steward };
  }

  window.AbbeyPixelAtlas = { createSeasonAtlas, createStewardFrames: bakeStewardFrames };
})();
