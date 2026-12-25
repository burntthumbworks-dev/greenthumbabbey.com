// Greenthumb Abbey Isle — Walkable 240x180 Pixel Island Engine
// Cozy Animal Crossing / Stardew-inspired open island with distinct districts,
// river & bridges, coastal beaches, central Abbey Square, spacious resident estates,
// wandering pixel sprites, speech bubbles, minimap fast-travel, and walk-in front doors.

(function () {
  const WORLD_W = 240;
  const WORLD_H = 180;
  const TILE = 16;
  const VIEW_W = 480;
  const VIEW_H = 300;

  // Tile codes
  const T_DEEP_WATER = 0;
  const T_WATER = 1;
  const T_SAND = 2;
  const T_GRASS = 3;
  const T_MEADOW = 4;
  const T_FOREST_FLOOR = 5;
  const T_ROAD = 6;
  const T_PLAZA = 7;
  const T_BRIDGE = 8;
  const T_PIER = 9;
  const T_YARD = 10;
  const T_CLIFF = 11;

  // Default fallback plots + 6 expansion frontier clearings for future residents
  const DEFAULT_PLOTS = [
    { x: 64, y: 78, region: 'West Timber Ridge' },
    { x: 96, y: 46, region: 'North-West Lantern Bluff' },
    { x: 184, y: 102, region: 'East Orchard Hollow' },
    { x: 162, y: 54, region: 'North-East Bell Meadow' },
    { x: 156, y: 136, region: 'South-East Quarry Terrace' },
    { x: 74, y: 132, region: 'South-West Harbor Point' },
  ];

  const FRONTIER_CLEARINGS = [
    { x: 46, y: 106, region: 'Far West Pine Clearing' },
    { x: 126, y: 34, region: 'North Highland Overlook' },
    { x: 196, y: 66, region: 'East Sunrise Peninsula' },
    { x: 196, y: 130, region: 'South-East Cove Bluff' },
    { x: 52, y: 52, region: 'Misty Cedar Glade' },
    { x: 122, y: 146, region: 'South Meadow Terrace' },
  ];

  const TOWN_SQUARE = { x: 120, y: 90, region: 'Abbey Town Square' };
  const SOUTH_HARBOR = { x: 118, y: 164, region: 'South Harbor Pier' };

  function hash2(x, y) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + 1442695041;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function smoothNoise(x, y, scale) {
    const sx = x / scale;
    const sy = y / scale;
    const x0 = Math.floor(sx);
    const y0 = Math.floor(sy);
    const fx = sx - x0;
    const fy = sy - y0;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(x0, y0);
    const b = hash2(x0 + 1, y0);
    const c = hash2(x0, y0 + 1);
    const d = hash2(x0 + 1, y0 + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function createIslandWorld(options) {
    const canvas = options.canvas;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const hudRegion = options.hudRegion;
    const hudPrompt = options.hudPrompt;
    const interactBtn = options.interactBtn;
    const dialogueBox = options.dialogueBox;
    const dialogueAvatar = options.dialogueAvatar;
    const dialogueSpeaker = options.dialogueSpeaker;
    const dialogueText = options.dialogueText;
    const dialogueVisitBtn = options.dialogueVisitBtn;
    const dialogueNextBtn = options.dialogueNextBtn;
    const dialogueCloseBtn = options.dialogueCloseBtn;
    const onSelectResident = options.onSelectResident || (() => {});
    const onOpenWall = options.onOpenWall || (() => {});
    const onOpenGuestbook = options.onOpenGuestbook || (() => {});

    let mood = options.initialMood || 'dusk'; // 'dusk' | 'morning' | 'night'
    let residents = [];
    let marks = [];
    let estates = [];
    let npcs = [];
    let trees = [];
    let flowers = [];
    let lanterns = [];
    let signposts = [];
    let fireflies = [];
    let blockedSet = new Set();

    const tiles = new Uint8Array(WORLD_W * WORLD_H);
    const spriteCache = new Map();
    const minimapCanvas = document.createElement('canvas');
    minimapCanvas.width = 120;
    minimapCanvas.height = 90;
    const minimapRect = { x: VIEW_W - 128, y: 8, w: 120, h: 90 };

    const player = {
      x: (TOWN_SQUARE.x) * TILE + 8,
      y: (TOWN_SQUARE.y + 5) * TILE + 8,
      dir: 'down',
      walkTick: 0,
      moving: false,
      target: null,
      pendingAction: null,
    };

    const keys = Object.create(null);
    let sprintToggle = false;
    let tick = 0;
    let activeDialogue = null;
    let running = false;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function idx(tx, ty) {
      return ty * WORLD_W + tx;
    }

    function setTile(tx, ty, val) {
      if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
      tiles[idx(tx, ty)] = val;
    }

    function getTile(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return T_DEEP_WATER;
      return tiles[idx(tx, ty)];
    }

    function isRiverTile(tx, ty) {
      // Gentle meandering river running north-to-south slightly east of center
      const riverCenter = 136 + Math.sin(ty * 0.065) * 14 + Math.cos(ty * 0.025) * 7;
      return ty > 12 && ty < 170 && Math.abs(tx - riverCenter) < 2.6;
    }

    function buildTerrain(worldData) {
      residents = worldData.residents || [];
      marks = worldData.marks || [];
      estates = [];
      npcs = [];
      trees = [];
      flowers = [];
      lanterns = [];
      signposts = [];
      blockedSet = new Set();

      // 1. Base island landmass + coves + beaches + biomes
      for (let ty = 0; ty < WORLD_H; ty++) {
        for (let tx = 0; tx < WORLD_W; tx++) {
          const nx = (tx - WORLD_W / 2) / (WORLD_W * 0.44);
          const ny = (ty - WORLD_H / 2) / (WORLD_H * 0.43);
          const dist = Math.hypot(nx, ny);
          const n1 = smoothNoise(tx, ty, 22) * 0.34;
          const n2 = smoothNoise(tx + 90, ty + 40, 9) * 0.14;
          const elev = 1.08 - dist + n1 + n2 - 0.22;

          let t = T_DEEP_WATER;
          if (elev > 0.24) t = T_GRASS;
          else if (elev > 0.16) t = T_SAND;
          else if (elev > 0.08) t = T_WATER;

          if (t === T_GRASS) {
            const biome = smoothNoise(tx + 200, ty + 150, 18);
            if (biome > 0.62) t = T_FOREST_FLOOR;
            else if (biome < 0.36) t = T_MEADOW;
          }

          // Winding river
          if (t >= T_SAND && isRiverTile(tx, ty)) {
            t = T_WATER;
          }
          setTile(tx, ty, t);
        }
      }

      // 2. Central Abbey Town Square (120, 90)
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -7; dx <= 7; dx++) {
          setTile(TOWN_SQUARE.x + dx, TOWN_SQUARE.y + dy, T_PLAZA);
        }
      }
      // Corner brass lanterns at Town Square
      for (const [lx, ly] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) {
        lanterns.push({ tx: TOWN_SQUARE.x + lx, ty: TOWN_SQUARE.y + ly });
      }
      // Fountain collision in center
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          blockedSet.add(`${TOWN_SQUARE.x + dx},${TOWN_SQUARE.y + dy}`);
        }
      }

      // Town Square interactive boards
      signposts.push({
        id: 'abbey-wall-board',
        tx: TOWN_SQUARE.x - 4,
        ty: TOWN_SQUARE.y - 4,
        label: 'The Abbey Wall',
        kind: 'wall',
      });
      blockedSet.add(`${TOWN_SQUARE.x - 4},${TOWN_SQUARE.y - 4}`);

      signposts.push({
        id: 'guestbook-stand',
        tx: TOWN_SQUARE.x + 4,
        ty: TOWN_SQUARE.y - 4,
        label: 'Island Guestbook',
        kind: 'guestbook',
      });
      blockedSet.add(`${TOWN_SQUARE.x + 4},${TOWN_SQUARE.y - 4}`);

      // Helper to carve a meandering road + bridges over river
      function carveRoad(x0, y0, x1, y1) {
        let cx = x0;
        let cy = y0;
        let safety = 0;
        while ((cx !== x1 || cy !== y1) && safety < 600) {
          safety++;
          for (let ox = -1; ox <= 0; ox++) {
            for (let oy = -1; oy <= 0; oy++) {
              const tx = cx + ox;
              const ty = cy + oy;
              const cur = getTile(tx, ty);
              if (cur === T_WATER || cur === T_DEEP_WATER) {
                setTile(tx, ty, T_BRIDGE);
              } else if (cur !== T_PLAZA && cur !== T_YARD && cur !== T_BRIDGE) {
                setTile(tx, ty, T_ROAD);
              }
            }
          }
          if (safety % 18 === 0 && getTile(cx + 2, cy) === T_GRASS) {
            lanterns.push({ tx: cx + 2, ty: cy });
          }
          const dx = x1 - cx;
          const dy = y1 - cy;
          if (Math.abs(dx) > Math.abs(dy)) cx += Math.sign(dx);
          else if (dy !== 0) cy += Math.sign(dy);
          else cx += Math.sign(dx);
        }
      }

      // 3. South Harbor Pier
      carveRoad(TOWN_SQUARE.x, TOWN_SQUARE.y + 6, SOUTH_HARBOR.x, SOUTH_HARBOR.y - 8);
      for (let py = SOUTH_HARBOR.y - 8; py <= SOUTH_HARBOR.y + 6; py++) {
        for (let px = SOUTH_HARBOR.x - 1; px <= SOUTH_HARBOR.x + 2; px++) {
          setTile(px, py, T_PIER);
        }
      }
      lanterns.push({ tx: SOUTH_HARBOR.x - 1, ty: SOUTH_HARBOR.y + 5 });
      lanterns.push({ tx: SOUTH_HARBOR.x + 2, ty: SOUTH_HARBOR.y + 5 });

      // 4. Resident Estates (spacious yards!)
      residents.forEach((resident, i) => {
        const fallback = DEFAULT_PLOTS[i] || FRONTIER_CLEARINGS[i % FRONTIER_CLEARINGS.length];
        const plot = resident.plot || fallback;
        const ex = plot.x;
        const ey = plot.y;

        // Clear generous 16x12 homestead yard
        for (let dy = -6; dy <= 6; dy++) {
          for (let dx = -8; dx <= 8; dx++) {
            setTile(ex + dx, ey + dy, T_YARD);
          }
        }
        // Walkway out to road
        for (let dy = 3; dy <= 7; dy++) {
          setTile(ex, ey + dy, T_ROAD);
          setTile(ex - 1, ey + dy, T_ROAD);
        }
        // Connect road to Abbey Town Square
        carveRoad(ex, ey + 7, TOWN_SQUARE.x, TOWN_SQUARE.y);

        // Gate lantern
        lanterns.push({ tx: ex - 3, ty: ey + 5 });

        // House collision footprint (6x4 tiles centered above door)
        const houseLeft = ex - 3;
        const houseTop = ey - 4;
        for (let hy = houseTop; hy <= ey - 1; hy++) {
          for (let hx = houseLeft; hx <= ex + 2; hx++) {
            blockedSet.add(`${hx},${hy}`);
          }
        }

        const estate = {
          resident,
          tx: ex,
          ty: ey,
          doorTx: ex,
          doorTy: ey,
          region: plot.region || resident.house_name,
        };
        estates.push(estate);

        // Load sprite & create gently wandering NPC for active residents
        if (resident.sprite) {
          loadSprite(resident.sprite);
        }
        if (resident.status === 'active') {
          const homeX = (ex + 2) * TILE + 8;
          const homeY = (ey + 2) * TILE + 8;
          npcs.push({
            resident,
            estate,
            x: homeX,
            y: homeY,
            homeX,
            homeY,
            txTarget: homeX,
            tyTarget: homeY,
            wait: 40 + (i * 37) % 90,
            bob: i * 19,
          });
        }
      });

      // 5. Frontier Expansion Clearings (Room to Grow!)
      for (const clearing of FRONTIER_CLEARINGS) {
        for (let dy = -4; dy <= 4; dy++) {
          for (let dx = -5; dx <= 5; dx++) {
            const cur = getTile(clearing.x + dx, clearing.y + dy);
            if (cur >= T_GRASS) setTile(clearing.x + dx, clearing.y + dy, T_MEADOW);
          }
        }
        signposts.push({
          id: `frontier-${clearing.x}-${clearing.y}`,
          tx: clearing.x,
          ty: clearing.y,
          label: `${clearing.region} (Open Frontier)`,
          kind: 'frontier',
        });
        blockedSet.add(`${clearing.x},${clearing.y}`);
      }

      // 6. Scatter trees & wildflowers outside roads/yards/plazas
      for (let ty = 12; ty < WORLD_H - 12; ty++) {
        for (let tx = 12; tx < WORLD_W - 12; tx++) {
          const t = getTile(tx, ty);
          if (t !== T_GRASS && t !== T_MEADOW && t !== T_FOREST_FLOOR) continue;
          if (blockedSet.has(`${tx},${ty}`)) continue;
          // Keep clear buffer around roads/yards/plazas
          let nearPath = false;
          for (let dy = -1; dy <= 1 && !nearPath; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nt = getTile(tx + dx, ty + dy);
              if (nt === T_ROAD || nt === T_PLAZA || nt === T_YARD || nt === T_BRIDGE) {
                nearPath = true;
                break;
              }
            }
          }
          if (nearPath) continue;

          const r = hash2(tx * 3 + 7, ty * 5 + 11);
          const treeChance = t === T_FOREST_FLOOR ? 0.16 : t === T_GRASS ? 0.055 : 0.015;
          if (r < treeChance) {
            const kind = t === T_FOREST_FLOOR ? 'pine' : (r < treeChance * 0.35 ? 'apple' : 'oak');
            trees.push({ tx, ty, kind });
            blockedSet.add(`${tx},${ty}`);
          } else if (r > 0.91 && (t === T_MEADOW || t === T_GRASS)) {
            const palette = ['#f2c96b', '#eae1ce', '#d96831', '#6b9ed9'];
            flowers.push({ tx, ty, color: palette[Math.floor(hash2(tx, ty) * palette.length)] });
          }
        }
      }

      // 7. Ambient fireflies scattered around the island
      fireflies = [];
      for (let i = 0; i < 65; i++) {
        fireflies.push({
          x: (32 + hash2(i, 1) * (WORLD_W - 64)) * TILE,
          y: (24 + hash2(i, 2) * (WORLD_H - 48)) * TILE,
          phase: hash2(i, 3) * Math.PI * 2,
        });
      }

      renderMinimapBase();
    }

    function loadSprite(relPath) {
      if (spriteCache.has(relPath)) return spriteCache.get(relPath);
      const img = new Image();
      img.src = `data/${relPath}`;
      spriteCache.set(relPath, img);
      return img;
    }

    function renderMinimapBase() {
      const mctx = minimapCanvas.getContext('2d');
      const img = mctx.createImageData(120, 90);
      const colors = {
        [T_DEEP_WATER]: [22, 34, 54],
        [T_WATER]: [36, 62, 92],
        [T_SAND]: [198, 178, 134],
        [T_GRASS]: [66, 98, 60],
        [T_MEADOW]: [82, 118, 70],
        [T_FOREST_FLOOR]: [46, 74, 46],
        [T_ROAD]: [148, 132, 108],
        [T_PLAZA]: [172, 156, 130],
        [T_BRIDGE]: [142, 102, 62],
        [T_PIER]: [132, 94, 58],
        [T_YARD]: [96, 124, 78],
        [T_CLIFF]: [94, 88, 80],
      };
      for (let my = 0; my < 90; my++) {
        for (let mx = 0; mx < 120; mx++) {
          const t = getTile(mx * 2, my * 2);
          const [r, g, b] = colors[t] || [30, 40, 50];
          const p = (my * 120 + mx) * 4;
          img.data[p] = r;
          img.data[p + 1] = g;
          img.data[p + 2] = b;
          img.data[p + 3] = 240;
        }
      }
      mctx.putImageData(img, 0, 0);
    }

    function canWalkPixel(wx, wy) {
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      const t = getTile(tx, ty);
      if (t === T_DEEP_WATER || t === T_WATER || t === T_CLIFF) return false;
      if (blockedSet.has(`${tx},${ty}`)) return false;
      return true;
    }

    function getCurrentRegion() {
      const ptx = player.x / TILE;
      const pty = player.y / TILE;
      if (Math.hypot(ptx - TOWN_SQUARE.x, pty - TOWN_SQUARE.y) < 12) {
        return 'Abbey Town Square';
      }
      if (Math.hypot(ptx - SOUTH_HARBOR.x, pty - SOUTH_HARBOR.y) < 12) {
        return 'South Harbor Pier';
      }
      for (const est of estates) {
        if (Math.hypot(ptx - est.tx, pty - est.ty) < 15) {
          return `${est.region} · ${est.resident.house_name}`;
        }
      }
      for (const fc of FRONTIER_CLEARINGS) {
        if (Math.hypot(ptx - fc.x, pty - fc.y) < 12) {
          return `${fc.region} (Frontier)`;
        }
      }
      if (pty < 58) return 'Northern Highlands';
      if (pty > 136) return 'Southern Coast';
      if (ptx < 78) return 'Western Timberlands';
      if (ptx > 164) return 'Eastern Orchards';
      return 'Greenthumb Abbey Isle';
    }

    function getNearestInteractable() {
      const px0 = player.x;
      const py0 = player.y;
      let best = null;
      let bestDist = 42;

      for (const npc of npcs) {
        const d = Math.hypot(px0 - npc.x, py0 - npc.y);
        if (d < bestDist) {
          bestDist = d;
          best = { type: 'npc', npc, label: `Chat with ${npc.resident.name}` };
        }
      }
      for (const est of estates) {
        const dx = est.doorTx * TILE + 8;
        const dy = est.doorTy * TILE + 8;
        const d = Math.hypot(px0 - dx, py0 - dy);
        if (d < bestDist) {
          bestDist = d;
          best = {
            type: 'house',
            estate: est,
            label: est.resident.status === 'active'
              ? `Enter ${est.resident.house_name}`
              : `Inspect ${est.resident.house_name}`,
          };
        }
      }
      for (const sign of signposts) {
        const sx = sign.tx * TILE + 8;
        const sy = sign.ty * TILE + 8;
        const d = Math.hypot(px0 - sx, py0 - sy);
        if (d < bestDist) {
          bestDist = d;
          best = { type: 'sign', sign, label: `Read ${sign.label}` };
        }
      }
      return best;
    }

    function buildDialogueLines(resident) {
      const lines = [];
      lines.push(resident.bio);
      const residentMarks = marks.filter((m) => String(m.agent).toLowerCase().includes(resident.name.toLowerCase()));
      if (residentMarks.length) {
        const latest = residentMarks[residentMarks.length - 1];
        lines.push(`Latest Abbey Wall mark (${latest.shipped_project}): "${latest.note}"`);
      }
      const rooms = resident.house?.rooms || [];
      if (rooms.length) {
        const pick = rooms[Math.floor((tick / 120) % rooms.length)] || rooms[0];
        lines.push(`My ${pick.name}: ${pick.description}`);
      }
      lines.push(`Step inside ${resident.house_name} any time to browse my ${(resident.shelf_items || []).length} shelf items!`);
      return lines;
    }

    function openDialogue(speaker, avatarPath, lines, residentForVisit = null) {
      activeDialogue = { speaker, avatarPath, lines, index: 0, residentForVisit };
      renderDialogue();
    }

    function renderDialogue() {
      if (!dialogueBox) return;
      if (!activeDialogue) {
        dialogueBox.hidden = true;
        return;
      }
      dialogueBox.hidden = false;
      dialogueSpeaker.textContent = activeDialogue.speaker;
      dialogueText.textContent = activeDialogue.lines[activeDialogue.index] || '';
      if (dialogueAvatar) {
        if (activeDialogue.avatarPath) {
          dialogueAvatar.src = `data/${activeDialogue.avatarPath}`;
          dialogueAvatar.hidden = false;
        } else {
          dialogueAvatar.hidden = true;
        }
      }
      if (dialogueNextBtn) {
        dialogueNextBtn.hidden = activeDialogue.lines.length <= 1;
      }
      if (dialogueVisitBtn) {
        dialogueVisitBtn.hidden = !activeDialogue.residentForVisit;
      }
    }

    function closeDialogue() {
      activeDialogue = null;
      renderDialogue();
    }

    function triggerInteract(target = null) {
      const hit = target || getNearestInteractable();
      if (!hit) return;
      if (hit.type === 'npc') {
        const r = hit.npc.resident;
        openDialogue(r.name, r.avatar || r.sprite, buildDialogueLines(r), r);
      } else if (hit.type === 'house') {
        closeDialogue();
        onSelectResident(hit.estate.resident.id, true);
      } else if (hit.type === 'sign') {
        if (hit.sign.kind === 'wall') {
          closeDialogue();
          onOpenWall();
        } else if (hit.sign.kind === 'guestbook') {
          closeDialogue();
          onOpenGuestbook();
        } else {
          openDialogue(
            hit.sign.label,
            '',
            ['A quiet cleared meadow on Greenthumb Abbey Isle — reserved for future residents, workshops, and big milestone builds!'],
            null,
          );
        }
      }
    }

    if (interactBtn) interactBtn.addEventListener('click', () => triggerInteract());
    if (dialogueCloseBtn) dialogueCloseBtn.addEventListener('click', closeDialogue);
    if (dialogueNextBtn) {
      dialogueNextBtn.addEventListener('click', () => {
        if (!activeDialogue) return;
        activeDialogue.index = (activeDialogue.index + 1) % activeDialogue.lines.length;
        renderDialogue();
      });
    }
    if (dialogueVisitBtn) {
      dialogueVisitBtn.addEventListener('click', () => {
        if (!activeDialogue || !activeDialogue.residentForVisit) return;
        const id = activeDialogue.residentForVisit.id;
        closeDialogue();
        onSelectResident(id, true);
      });
    }

    // Keyboard movement (only when not typing in an input)
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        keys[k] = true;
        player.target = null;
        if (k.startsWith('arrow')) e.preventDefault();
      } else if (k === 'shift') {
        keys.shift = true;
      } else if (k === 'e' || k === 'enter' || k === ' ') {
        if (activeDialogue && k !== ' ') {
          closeDialogue();
        } else if (getNearestInteractable() && document.activeElement === canvas) {
          e.preventDefault();
          triggerInteract();
        } else if (k === 'e' && getNearestInteractable()) {
          e.preventDefault();
          triggerInteract();
        }
      } else if (k === 'escape' && activeDialogue) {
        closeDialogue();
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      keys[k] = false;
      if (k === 'shift') keys.shift = false;
    });

    // Click / Tap on island canvas (walk to spot OR click minimap to fast-travel!)
    canvas.addEventListener('click', (ev) => {
      canvas.focus();
      const rect = canvas.getBoundingClientRect();
      const vx = ((ev.clientX - rect.left) / rect.width) * VIEW_W;
      const vy = ((ev.clientY - rect.top) / rect.height) * VIEW_H;

      // Minimap click -> instant fast travel!
      if (
        vx >= minimapRect.x && vx <= minimapRect.x + minimapRect.w &&
        vy >= minimapRect.y && vy <= minimapRect.y + minimapRect.h
      ) {
        const tx = Math.round(((vx - minimapRect.x) / minimapRect.w) * WORLD_W);
        const ty = Math.round(((vy - minimapRect.y) / minimapRect.h) * WORLD_H);
        teleportNear(tx, ty);
        return;
      }

      const cam = getCamera();
      const wx = cam.x + vx;
      const wy = cam.y + vy;

      // Check direct click on a resident NPC or house door
      for (const npc of npcs) {
        if (Math.hypot(wx - npc.x, wy - npc.y) < 18) {
          if (Math.hypot(player.x - npc.x, player.y - npc.y) < 48) {
            triggerInteract({ type: 'npc', npc });
          } else {
            player.target = { x: npc.x, y: npc.y + 14 };
            player.pendingAction = { type: 'npc', npc };
          }
          return;
        }
      }
      for (const est of estates) {
        const hx = est.tx * TILE;
        const hy = (est.ty - 2) * TILE;
        if (Math.abs(wx - hx) < 42 && Math.abs(wy - hy) < 34) {
          const doorX = est.doorTx * TILE + 8;
          const doorY = (est.doorTy + 1) * TILE + 6;
          if (Math.hypot(player.x - doorX, player.y - doorY) < 48) {
            triggerInteract({ type: 'house', estate: est });
          } else {
            player.target = { x: doorX, y: doorY };
            player.pendingAction = { type: 'house', estate: est };
          }
          return;
        }
      }

      player.target = { x: wx, y: wy };
      player.pendingAction = null;
    });

    function teleportNear(tx, ty) {
      closeDialogue();
      player.target = null;
      player.pendingAction = null;
      // Spiral search for nearest walkable tile
      for (let rad = 0; rad <= 14; rad++) {
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            const wx = (tx + dx) * TILE + 8;
            const wy = (ty + dy) * TILE + 8;
            if (canWalkPixel(wx, wy)) {
              player.x = wx;
              player.y = wy;
              return;
            }
          }
        }
      }
    }

    function fastTravelTo(placeId) {
      if (placeId === 'town-square') {
        teleportNear(TOWN_SQUARE.x, TOWN_SQUARE.y + 4);
        return;
      }
      if (placeId === 'harbor') {
        teleportNear(SOUTH_HARBOR.x, SOUTH_HARBOR.y);
        return;
      }
      const est = estates.find((e) => e.resident.id === placeId);
      if (est) {
        teleportNear(est.doorTx, est.doorTy + 2);
        onSelectResident(est.resident.id, false);
      }
    }

    function getCamera() {
      const cx = Math.max(0, Math.min(WORLD_W * TILE - VIEW_W, Math.round(player.x - VIEW_W / 2)));
      const cy = Math.max(0, Math.min(WORLD_H * TILE - VIEW_H, Math.round(player.y - VIEW_H / 2)));
      return { x: cx, y: cy };
    }

    function updateEntities() {
      let mx = 0;
      let my = 0;
      if (keys.arrowleft || keys.a) mx -= 1;
      if (keys.arrowright || keys.d) mx += 1;
      if (keys.arrowup || keys.w) my -= 1;
      if (keys.arrowdown || keys.s) my += 1;

      const speed = (keys.shift || sprintToggle) ? 3.2 : 1.95;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx = (mx / len) * speed;
        my = (my / len) * speed;
        player.pendingAction = null;
      } else if (player.target) {
        const dx = player.target.x - player.x;
        const dy = player.target.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d < 4) {
          player.target = null;
          if (player.pendingAction) {
            const act = player.pendingAction;
            player.pendingAction = null;
            triggerInteract(act);
          }
        } else {
          mx = (dx / d) * speed;
          my = (dy / d) * speed;
        }
      }

      player.moving = mx !== 0 || my !== 0;
      if (player.moving) {
        if (Math.abs(mx) > Math.abs(my)) player.dir = mx > 0 ? 'right' : 'left';
        else player.dir = my > 0 ? 'down' : 'up';

        const nx = player.x + mx;
        const ny = player.y + my;
        let moved = false;
        if (canWalkPixel(nx, player.y)) { player.x = nx; moved = true; }
        if (canWalkPixel(player.x, ny)) { player.y = ny; moved = true; }
        if (!moved) {
          player.target = null;
          if (player.pendingAction && Math.hypot(player.x - (player.pendingAction.npc?.x || player.pendingAction.estate.doorTx * TILE), player.y - (player.pendingAction.npc?.y || player.pendingAction.estate.doorTy * TILE)) < 52) {
            const act = player.pendingAction;
            player.pendingAction = null;
            triggerInteract(act);
          }
        }
        player.walkTick += 1;
      }

      // Gently stroll active residents around their homestead yard
      if (!reducedMotion) {
        for (const npc of npcs) {
          npc.bob += 1;
          if (npc.wait > 0) {
            npc.wait -= 1;
            if (npc.wait === 0) {
              const angle = hash2(Math.floor(tick / 17), npc.bob) * Math.PI * 2;
              const rad = 12 + hash2(npc.bob, tick) * 34;
              const candX = npc.homeX + Math.cos(angle) * rad;
              const candY = npc.homeY + Math.sin(angle) * rad;
              if (canWalkPixel(candX, candY)) {
                npc.txTarget = candX;
                npc.tyTarget = candY;
              } else {
                npc.wait = 45;
              }
            }
          } else {
            const dx = npc.txTarget - npc.x;
            const dy = npc.tyTarget - npc.y;
            const d = Math.hypot(dx, dy);
            if (d < 2) {
              npc.wait = 70 + Math.floor(hash2(npc.bob, 99) * 110);
            } else {
              const step = 0.45;
              const nx = npc.x + (dx / d) * step;
              const ny = npc.y + (dy / d) * step;
              if (canWalkPixel(nx, ny)) {
                npc.x = nx;
                npc.y = ny;
              } else {
                npc.wait = 60;
              }
            }
          }
        }
      }
    }

    function px(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }

    function drawTile(t, sx, sy, tx, ty) {
      const isNight = mood === 'night';
      const isDusk = mood === 'dusk';
      const shimmer = ((tick >> 4) + tx + ty) % 3 === 0;

      if (t === T_DEEP_WATER) {
        px(sx, sy, TILE, TILE, isNight ? '#101b2e' : isDusk ? '#192a42' : '#26537c');
        if (shimmer) px(sx + 3, sy + 6, 6, 2, isNight ? '#1b2d4a' : isDusk ? '#263f61' : '#3a72a3');
      } else if (t === T_WATER) {
        px(sx, sy, TILE, TILE, isNight ? '#172a42' : isDusk ? '#23405c' : '#3d7ba8');
        if (shimmer) px(sx + 4, sy + 9, 7, 2, isNight ? '#264266' : isDusk ? '#395f85' : '#65a2cf');
      } else if (t === T_SAND) {
        px(sx, sy, TILE, TILE, isNight ? '#7c7054' : isDusk ? '#a8956e' : '#d8c394');
        if ((tx + ty) % 4 === 0) px(sx + 5, sy + 4, 2, 2, isNight ? '#685d44' : '#c0ab7c');
      } else if (t === T_GRASS) {
        px(sx, sy, TILE, TILE, isNight ? '#213322' : isDusk ? '#31492f' : '#53784a');
        if ((tx * 7 + ty * 3) % 5 === 0) px(sx + 4, sy + 5, 2, 2, isNight ? '#2a402b' : isDusk ? '#3c5839' : '#648d58');
      } else if (t === T_MEADOW) {
        px(sx, sy, TILE, TILE, isNight ? '#283d27' : isDusk ? '#3b5637' : '#668c54');
        if ((tx * 3 + ty * 11) % 4 === 0) px(sx + 9, sy + 9, 2, 2, isNight ? '#324d31' : '#78a363');
      } else if (t === T_FOREST_FLOOR) {
        px(sx, sy, TILE, TILE, isNight ? '#19271b' : isDusk ? '#253925' : '#3f5e3a');
      } else if (t === T_YARD) {
        px(sx, sy, TILE, TILE, isNight ? '#2c402a' : isDusk ? '#3f5939' : '#698f58');
      } else if (t === T_ROAD) {
        px(sx, sy, TILE, TILE, isNight ? '#4a4236' : isDusk ? '#695e4c' : '#968870');
        px(sx + 2, sy + 2, 5, 4, isNight ? '#574e40' : isDusk ? '#786b57' : '#a89a81');
        px(sx + 9, sy + 9, 5, 4, isNight ? '#423a2f' : isDusk ? '#5e5343' : '#897b64');
      } else if (t === T_PLAZA) {
        px(sx, sy, TILE, TILE, isNight ? '#524b41' : isDusk ? '#736a5c' : '#a49987');
        px(sx + 1, sy + 1, 6, 6, isNight ? '#5f574b' : isDusk ? '#827868' : '#b5aa97');
        px(sx + 8, sy + 8, 6, 6, isNight ? '#494239' : isDusk ? '#685f52' : '#978c7a');
      } else if (t === T_BRIDGE || t === T_PIER) {
        px(sx, sy, TILE, TILE, isNight ? '#593e25' : isDusk ? '#785432' : '#9c6e42');
        px(sx, sy + 4, TILE, 1, '#3d2817');
        px(sx, sy + 10, TILE, 1, '#3d2817');
      }
    }

    function drawEstateHouse(est, cam) {
      const r = est.resident;
      const sx = Math.round(est.tx * TILE - cam.x);
      const sy = Math.round(est.ty * TILE - cam.y);
      if (sx < -120 || sx > VIEW_W + 120 || sy < -120 || sy > VIEW_H + 120) return;

      const isNight = mood === 'night';
      const isDusk = mood === 'dusk' || isNight;
      const winCol = isDusk ? '#f6cf6e' : '#f7e6b8';
      const floors = r.house?.floors || 1;
      const outbuildings = r.house?.outbuildings || [];

      if (r.status !== 'active') {
        // Cozy staked starter plot with wooden blueprint sawhorse
        px(sx - 34, sy - 24, 3, 12, '#7a5433');
        px(sx + 34, sy - 24, 3, 12, '#7a5433');
        px(sx - 34, sy - 4, 3, 10, '#7a5433');
        px(sx + 34, sy - 4, 3, 10, '#7a5433');
        for (let x = -30; x <= 32; x += 6) px(sx + x, sy - 20, 3, 1, '#d6cbb8');
        px(sx - 18, sy - 22, 36, 5, '#7a5433');
        px(sx - 14, sy - 17, 4, 10, '#53351d');
        px(sx + 10, sy - 17, 4, 10, '#53351d');
        px(sx - 13, sy - 26, 26, 5, '#eae1ce');
        px(sx - 10, sy - 25, 20, 3, (r.palette && r.palette[3]) || '#365e96');
        return;
      }

      // Ground shadow
      px(sx - 44, sy - 4, 88, 8, 'rgba(0,0,0,0.28)');

      // Determine house palette by style
      let wall = '#d6cbb8';
      let beam = '#5b3d24';
      let roof1 = '#85462c';
      let roof2 = '#6e3a25';
      let door = '#7a5230';
      if (r.house_style === 'blue-cottage') {
        wall = '#eae1ce'; beam = '#58493b'; roof1 = '#365e96'; roof2 = '#2b4c7a'; door = '#c95c2d';
      } else if (r.house_style === 'bell-cote') {
        wall = '#9b9182'; beam = '#696156'; roof1 = '#4e6b47'; roof2 = '#3d5637'; door = '#7a5230';
      }

      const extra = Math.max(0, Math.min(3, floors - 1));
      const storyH = 18;
      const totalLift = extra * storyH;

      // Ground floor
      px(sx - 40, sy - 38, 80, 38, wall);
      px(sx - 40, sy - 38, 4, 38, beam);
      px(sx + 36, sy - 38, 4, 38, beam);
      px(sx - 42, sy - 3, 84, 3, beam);

      // Door & warm ground window
      px(sx - 8, sy - 22, 16, 22, beam);
      px(sx - 6, sy - 20, 12, 20, door);
      px(sx + 2, sy - 10, 2, 2, '#f2c96b');

      px(sx - 31, sy - 28, 16, 14, beam);
      px(sx - 29, sy - 26, 12, 10, winCol);
      px(sx - 24, sy - 26, 2, 10, beam);
      px(sx + 15, sy - 28, 16, 14, beam);
      px(sx + 17, sy - 26, 12, 10, winCol);
      px(sx + 22, sy - 26, 2, 10, beam);

      if (isDusk) {
        px(sx - 35, sy - 32, 24, 22, 'rgba(242,201,107,0.12)');
        px(sx + 11, sy - 32, 24, 22, 'rgba(242,201,107,0.12)');
      }

      // Extra floors (Big Reward +1 Floor!)
      for (let f = 0; f < extra; f++) {
        const fy = sy - 38 - (f + 1) * storyH;
        px(sx - 38, fy, 76, storyH, wall);
        px(sx - 40, fy + storyH - 2, 80, 2, beam);
        px(sx - 38, fy, 4, storyH, beam);
        px(sx + 34, fy, 4, storyH, beam);
        px(sx - 26, fy + 4, 14, 10, beam);
        px(sx - 24, fy + 6, 10, 6, winCol);
        px(sx + 12, fy + 4, 14, 10, beam);
        px(sx + 14, fy + 6, 10, 6, winCol);
      }

      // Pitched roof
      const roofBase = sy - 40 - totalLift;
      for (let i = 0; i < 18; i++) {
        px(sx - 46 + i, roofBase - i, 92 - i * 2, 2, i % 3 === 0 ? roof2 : roof1);
      }
      px(sx - 48, roofBase, 96, 3, beam);

      // Chimney or Bell-Cote turret
      if (r.house_style === 'bell-cote') {
        const ty = roofBase - 32;
        px(sx - 9, ty, 18, 18, '#7c7366');
        px(sx - 10, ty - 2, 20, 3, '#948a7b');
        px(sx - 5, ty + 4, 10, 12, isDusk ? '#1e2336' : '#6c95b6');
        const sway = (tick % 48 < 24) ? 0 : 1;
        px(sx - 3 + sway, ty + 6, 6, 6, '#c69c46');
        px(sx - 4 + sway, ty + 11, 8, 2, '#f2c96b');
        // Clump of yellow button tansy flowers
        px(sx + 42, sy - 10, 14, 9, '#3f5c39');
        px(sx + 44, sy - 12, 3, 3, '#f2c96b');
        px(sx + 50, sy - 11, 3, 3, '#f6d878');
      } else {
        const cx = sx + 22;
        const cy = roofBase - 24;
        px(cx, cy, 10, 20, '#6d6459');
        const lift = Math.floor((tick / 14) % 5);
        px(cx + 2, cy - 6 - lift, 5, 4, 'rgba(234,225,206,0.42)');
        px(cx + 5, cy - 12 - lift, 6, 4, 'rgba(234,225,206,0.24)');
      }

      // Optional Outbuilding on left side of yard
      if (outbuildings.length) {
        const first = typeof outbuildings[0] === 'string' ? outbuildings[0] : outbuildings[0]?.kind;
        if (first === 'greenhouse') {
          px(sx - 76, sy - 24, 28, 22, '#4e6b47');
          px(sx - 73, sy - 21, 22, 16, '#8ec2a8');
          px(sx - 78, sy - 27, 32, 3, '#c69c46');
        } else {
          px(sx - 74, sy - 22, 26, 20, '#7a5230');
          px(sx - 77, sy - 26, 32, 4, '#53351d');
          px(sx - 65, sy - 14, 8, 12, '#3d2817');
        }
      }
    }

    function drawTownFountain(cam) {
      const fx = Math.round(TOWN_SQUARE.x * TILE - cam.x);
      const fy = Math.round(TOWN_SQUARE.y * TILE - cam.y);
      if (fx < -60 || fx > VIEW_W + 60 || fy < -60 || fy > VIEW_H + 60) return;
      px(fx - 14, fy - 8, 44, 28, '#6e665c');
      px(fx - 10, fy - 4, 36, 20, '#3d7ba8');
      const sp = (tick % 20 < 10) ? 0 : 1;
      px(fx + 4, fy - 12 - sp, 8, 16 + sp, '#91c6e8');
      px(fx + 2, fy - 14 - sp, 12, 3, '#eae1ce');
      px(fx + 4, fy - 6, 8, 8, '#c69c46');
    }

    function drawSignpost(sign, cam) {
      const sx = Math.round(sign.tx * TILE - cam.x);
      const sy = Math.round(sign.ty * TILE - cam.y);
      if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) return;
      if (sign.kind === 'wall') {
        // Large timber Abbey Wall bulletin board
        px(sx - 6, sy - 16, 28, 20, '#5a3d24');
        px(sx - 4, sy - 14, 24, 14, '#8c653e');
        px(sx - 1, sy - 11, 7, 8, '#eae1ce');
        px(sx + 8, sy - 12, 8, 6, '#f2c96b');
        px(sx + 8, sy - 4, 7, 3, '#d6cbb8');
        px(sx - 3, sy + 4, 4, 8, '#4a301c');
        px(sx + 15, sy + 4, 4, 8, '#4a301c');
      } else if (sign.kind === 'guestbook') {
        // Brass-rimmed guestbook lectern
        px(sx + 2, sy - 8, 12, 16, '#5a3d24');
        px(sx, sy - 12, 16, 7, '#7a5230');
        px(sx + 2, sy - 11, 12, 5, '#eae1ce');
        px(sx + 7, sy - 11, 2, 5, '#9e2f1e');
      } else {
        // Wooden frontier signpost
        px(sx + 6, sy - 4, 4, 14, '#5a3d24');
        px(sx, sy - 10, 16, 7, '#8c653e');
        px(sx + 2, sy - 8, 12, 3, '#eae1ce');
      }
    }

    function drawTree(tree, cam) {
      const sx = Math.round(tree.tx * TILE - cam.x);
      const sy = Math.round(tree.ty * TILE - cam.y);
      if (sx < -32 || sx > VIEW_W + 32 || sy < -40 || sy > VIEW_H + 32) return;
      const isNight = mood === 'night';
      px(sx + 2, sy + 10, 12, 4, 'rgba(0,0,0,0.24)');
      px(sx + 6, sy + 2, 4, 11, '#5a3d24');
      if (tree.kind === 'pine') {
        px(sx, sy - 4, 16, 8, isNight ? '#1b3022' : '#2c4c34');
        px(sx + 2, sy - 11, 12, 8, isNight ? '#213b29' : '#365c3e');
        px(sx + 5, sy - 17, 6, 7, isNight ? '#2a4a33' : '#44704c');
      } else {
        px(sx - 2, sy - 10, 20, 14, isNight ? '#233b24' : '#3e6639');
        px(sx + 1, sy - 14, 14, 10, isNight ? '#2c4a2d' : '#507d47');
        if (tree.kind === 'apple') {
          px(sx + 3, sy - 6, 2, 2, '#c94b34');
          px(sx + 11, sy - 9, 2, 2, '#c94b34');
          px(sx + 8, sy - 3, 2, 2, '#c94b34');
        }
      }
    }

    function drawLantern(l, cam) {
      const sx = Math.round(l.tx * TILE - cam.x);
      const sy = Math.round(l.ty * TILE - cam.y);
      if (sx < -24 || sx > VIEW_W + 24 || sy < -24 || sy > VIEW_H + 24) return;
      const isDusk = mood === 'dusk' || mood === 'night';
      px(sx + 7, sy - 8, 2, 18, '#3d362d');
      px(sx + 5, sy - 12, 6, 6, '#c69c46');
      px(sx + 6, sy - 11, 4, 4, isDusk ? '#fff0b3' : '#eae1ce');
      if (isDusk) {
        const pulse = (tick % 32 < 16) ? 1 : 0;
        px(sx - 4 - pulse, sy - 20 - pulse, 24 + pulse * 2, 24 + pulse * 2, 'rgba(242,201,107,0.14)');
      }
    }

    function drawSteward(cam) {
      const sx = Math.round(player.x - cam.x);
      const sy = Math.round(player.y - cam.y);
      const step = player.moving ? ((Math.floor(player.walkTick / 6) % 2) ? 1 : -1) : 0;
      const isDusk = mood === 'dusk' || mood === 'night';

      if (isDusk) {
        px(sx - 18, sy - 22, 36, 36, 'rgba(242,201,107,0.12)');
      }
      // Shadow
      px(sx - 6, sy + 2, 12, 4, 'rgba(0,0,0,0.34)');
      // Boots
      px(sx - 4, sy - 1 + (step > 0 ? -1 : 0), 3, 4, '#2a1e17');
      px(sx + 1, sy - 1 + (step < 0 ? -1 : 0), 3, 4, '#2a1e17');
      // Abbey green hooded cloak
      px(sx - 6, sy - 12, 12, 11, '#3b613c');
      px(sx - 5, sy - 11, 10, 9, '#4e7d4f');
      px(sx - 1, sy - 11, 2, 9, '#c69c46'); // brass clasp/trim
      // Head & hood
      px(sx - 5, sy - 20, 10, 9, '#3b613c');
      px(sx - 4, sy - 18, 8, 6, '#f2dcc2');
      // Eyes based on facing
      if (player.dir !== 'up') {
        const ex = player.dir === 'left' ? -1 : player.dir === 'right' ? 1 : 0;
        px(sx - 3 + ex, sy - 16, 2, 2, '#161311');
        px(sx + 1 + ex, sy - 16, 2, 2, '#161311');
      }
      // Pocket brass lantern in hand
      const lx = player.dir === 'left' ? sx - 9 : sx + 6;
      px(lx, sy - 8, 3, 5, '#c69c46');
      px(lx + 1, sy - 7, 1, 3, '#fff3b8');
    }

    function drawNpc(npc, cam) {
      const sx = Math.round(npc.x - cam.x);
      const sy = Math.round(npc.y - cam.y);
      if (sx < -36 || sx > VIEW_W + 36 || sy < -36 || sy > VIEW_H + 36) return;
      const bob = (!reducedMotion && (npc.bob % 44 < 22)) ? 0 : -1;
      px(sx - 8, sy + 2, 16, 4, 'rgba(0,0,0,0.3)');
      const img = spriteCache.get(npc.resident.sprite);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, sx - 14, sy - 24 + bob, 28, 28);
      } else {
        px(sx - 6, sy - 14, 12, 14, '#c69c46');
      }
      // Floating name pill when Steward is reasonably nearby
      if (Math.hypot(player.x - npc.x, player.y - npc.y) < 110) {
        ctx.font = 'bold 8px Georgia, serif';
        const label = npc.resident.name;
        const tw = ctx.measureText(label).width;
        px(sx - tw / 2 - 4, sy - 35, tw + 8, 11, 'rgba(20,18,14,0.86)');
        ctx.fillStyle = '#f2c96b';
        ctx.fillText(label, Math.round(sx - tw / 2), Math.round(sy - 27));
      }
    }

    function drawMinimap() {
      const { x, y, w, h } = minimapRect;
      px(x - 2, y - 2, w + 4, h + 4, '#c69c46');
      px(x - 1, y - 1, w + 2, h + 2, '#14120e');
      ctx.drawImage(minimapCanvas, x, y, w, h);

      // Town square dot
      px(x + (TOWN_SQUARE.x / WORLD_W) * w - 2, y + (TOWN_SQUARE.y / WORLD_H) * h - 2, 4, 4, '#eae1ce');

      // Resident plots
      for (const est of estates) {
        const mx = x + (est.tx / WORLD_W) * w;
        const my = y + (est.ty / WORLD_H) * h;
        px(mx - 2, my - 2, 4, 4, est.resident.status === 'active' ? '#f2c96b' : '#9c9282');
      }

      // Steward live marker
      const pxm = x + (player.x / (WORLD_W * TILE)) * w;
      const pym = y + (player.y / (WORLD_H * TILE)) * h;
      const blink = (tick % 30 < 15);
      px(pxm - 2, pym - 2, 5, 5, '#161311');
      px(pxm - 1, pym - 1, 3, 3, blink ? '#ffffff' : '#79e08a');
    }

    function renderFrame() {
      const cam = getCamera();
      const startTx = Math.max(0, Math.floor(cam.x / TILE) - 1);
      const endTx = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE) + 1);
      const startTy = Math.max(0, Math.floor(cam.y / TILE) - 1);
      const endTy = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE) + 1);

      for (let ty = startTy; ty <= endTy; ty++) {
        for (let tx = startTx; tx <= endTx; tx++) {
          drawTile(getTile(tx, ty), tx * TILE - cam.x, ty * TILE - cam.y, tx, ty);
        }
      }

      // Wildflowers
      for (const fl of flowers) {
        const sx = fl.tx * TILE - cam.x;
        const sy = fl.ty * TILE - cam.y;
        if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
        px(sx + 5, sy + 6, 2, 2, fl.color);
        px(sx + 10, sy + 10, 2, 2, fl.color);
      }

      // Depth-sorted world objects (houses, trees, signposts, lanterns, NPCs, Steward)
      const drawables = [];
      drawables.push({ y: TOWN_SQUARE.y * TILE + 12, fn: () => drawTownFountain(cam) });
      for (const est of estates) drawables.push({ y: est.ty * TILE, fn: () => drawEstateHouse(est, cam) });
      for (const sign of signposts) drawables.push({ y: sign.ty * TILE + 8, fn: () => drawSignpost(sign, cam) });
      for (const l of lanterns) drawables.push({ y: l.ty * TILE + 10, fn: () => drawLantern(l, cam) });
      for (const tr of trees) {
        const sx = tr.tx * TILE - cam.x;
        const sy = tr.ty * TILE - cam.y;
        if (sx > -32 && sx < VIEW_W + 32 && sy > -40 && sy < VIEW_H + 32) {
          drawables.push({ y: tr.ty * TILE + 12, fn: () => drawTree(tr, cam) });
        }
      }
      for (const npc of npcs) drawables.push({ y: npc.y, fn: () => drawNpc(npc, cam) });
      drawables.push({ y: player.y, fn: () => drawSteward(cam) });

      drawables.sort((a, b) => a.y - b.y);
      for (const d of drawables) d.fn();

      // Target click marker
      if (player.target) {
        const tx = player.target.x - cam.x;
        const ty = player.target.y - cam.y;
        px(tx - 3, ty - 1, 6, 2, '#f2c96b');
        px(tx - 1, ty - 3, 2, 6, '#f2c96b');
      }

      // Dusk / Night fireflies
      if (mood === 'dusk' || mood === 'night') {
        for (const f of fireflies) {
          const fx = f.x + Math.sin(tick * 0.03 + f.phase) * 10 - cam.x;
          const fy = f.y + Math.cos(tick * 0.025 + f.phase) * 8 - cam.y;
          if (fx > 0 && fx < VIEW_W && fy > 0 && fy < VIEW_H) {
            px(fx, fy, 2, 2, '#f6d878');
          }
        }
      }

      drawMinimap();

      // Update HUD
      if (hudRegion && tick % 6 === 0) {
        hudRegion.textContent = `${getCurrentRegion()} · (${Math.floor(player.x / TILE)}, ${Math.floor(player.y / TILE)})`;
      }
      const near = getNearestInteractable();
      if (hudPrompt && interactBtn) {
        if (near) {
          hudPrompt.textContent = `[E] ${near.label}`;
          interactBtn.textContent = near.label;
          interactBtn.disabled = false;
        } else {
          hudPrompt.textContent = 'WASD / Arrows or click anywhere to explore · Click minimap to fast-travel';
          interactBtn.textContent = 'Explore';
          interactBtn.disabled = true;
        }
      }
    }

    function stepLoop() {
      if (!running) return;
      tick += 1;
      updateEntities();
      renderFrame();
      requestAnimationFrame(stepLoop);
    }

    return {
      init(worldData) {
        buildTerrain(worldData);
        renderFrame();
        if (!running) {
          running = true;
          requestAnimationFrame(stepLoop);
        }
      },
      setMood(nextMood) {
        mood = nextMood;
        renderFrame();
      },
      toggleSprint() {
        sprintToggle = !sprintToggle;
        return sprintToggle;
      },
      fastTravelTo,
      getEstates() {
        return estates;
      },
    };
  }

  window.AbbeyIslandWorld = { createIslandWorld };
})();
