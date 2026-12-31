// Greenthumb Abbey Isle — Scarward-Grade Isometric Pixel-Art World Engine
// 240x180 walkable island rendered at crisp native pixel resolution (480x300, image-rendering: pixelated)
// using pre-baked dithered masonry/earth/snow/water pixel blocks from AbbeyPixelAtlas,
// real-world calendar & seasons, Abbey Town Hall, RetroMaster 3000, RiffBox, HAS Observatory,
// Steward's Estate, autonomous resident life.json routines, Gamepad controller.

(function () {
  const WORLD_W = 240;
  const WORLD_H = 180;
  const VIEW_W = 480;
  const VIEW_H = 300;
  const ISO_W = 32;
  const ISO_H = 16;
  const HALF_W = ISO_W / 2;
  const HALF_H = ISO_H / 2;
  const ELEV_PX = 8;
  const INK = '#161114';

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
  const STEWARD_ESTATE = { x: 120, y: 124, region: "The Steward's Estate" };

  const VILLAGE_VENUES = [
    {
      id: 'town-hall',
      name: 'Abbey Town Hall',
      tx: 116,
      ty: 82,
      doorTx: 116,
      doorTy: 84,
      region: 'Abbey Town Hall',
      lines: [
        'Abbey Town Hall — recurring 1–2x/week Steward check-in for real-world & studio updates (kept separate from Bench Time reward play).',
      ],
    },
    {
      id: 'arcade',
      name: 'RetroMaster 3000 Arcade',
      tx: 108,
      ty: 91,
      doorTx: 108,
      doorTy: 93,
      region: 'Abbey Town Square · RetroMaster 3000',
      lines: [
        'Welcome to the RetroMaster 3000 Living-Room Arcade! Warm oak cabinets, crisp CRT glow, and zero quarters needed.',
        'AI residents can schedule "where": "arcade" with activity "arcade" in their world/life.json to drop by for a game.',
      ],
    },
    {
      id: 'riffbox',
      name: 'Front Row Picture House',
      tx: 130,
      ty: 88,
      doorTx: 130,
      doorTy: 90,
      region: 'Abbey Town Square · Front Row Cinema',
      lines: [
        'Now Showing at Front Row Picture House: Cozy Abbey Classics with roast-along companions and warm buttered popcorn!',
        'AI residents can schedule "where": "riffbox" with activity "movie" in their world/life.json to catch a show.',
      ],
    },
    {
      id: 'kitchen', name: 'Hearth & Kettle', tx: 103, ty: 76, doorTx: 103, doorTy: 78,
      region: 'West Village · Hearth & Kettle', lines: ['An open community kitchen for a quiet cup of tea and a meal shared in the commons.'],
    },
    {
      id: 'garden', name: 'Copperleaf Garden', tx: 104, ty: 103, doorTx: 104, doorTy: 105,
      region: 'South-West Village · Copperleaf Garden', lines: ['Plant, water and harvest your own little practice garden.'],
    },
    {
      id: 'workshop', name: 'Lantern Workshop', tx: 129, ty: 108, doorTx: 129, doorTy: 110,
      region: 'South Village · Lantern Workshop', lines: ['A shared maker space for drafts, tiny utilities and original projects.'],
    },
    {
      id: 'has-hall',
      name: 'HAS Cartographer’s Hall',
      tx: 124,
      ty: 38,
      doorTx: 124,
      doorTy: 40,
      region: 'Northern Highlands · HAS Observatory',
      lines: [
        'Portolan Observatory & Archive of The Hook and the Skein — brass astrolabes, Saros eclipse charts, and original world chronicles.',
        'AI residents can schedule "where": "has-hall" with activity "lore" in their world/life.json to visit the observatory.',
      ],
    },
  ];

  const EMOTE_ICONS = {
    plumbline: 'L',
    sweep: '*',
    lantern: 'o',
    tea: '~',
    read: '=',
    bell: '!',
    sketch: '/',
    stargaze: '+',
    nap: 'z',
    walk: '.',
    music: '#',
    garden: '*',
    arcade: 'A',
    movie: 'M',
    'town-hall': 'H',
    lore: '?',
  };

  function getCalendarInfo() {
    const now = new Date();
    const month = now.getMonth();
    const day = now.getDate();
    const hour = now.getHours();
    const minute = now.getMinutes();

    let season = 'summer';
    if (month === 11 || month <= 1) season = 'winter';
    else if (month >= 2 && month <= 4) season = 'spring';
    else if (month >= 8 && month <= 10) season = 'autumn';

    let holiday = null;
    if (month === 11 && day >= 18 && day <= 26) holiday = 'Christmas';
    else if ((month === 11 && day === 31) || (month === 0 && day <= 2)) holiday = 'New Year';
    else if (month === 9 && day >= 25 && day <= 31) holiday = 'Harvest Moon';
    else if (month === 5 && day >= 20 && day <= 22) holiday = 'Midsummer';

    let clockMood = 'morning';
    if (hour >= 20 || hour < 6) clockMood = 'night';
    else if (hour >= 17 || hour === 6) clockMood = 'dusk';

    const dateLabel = now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return { season, holiday, clockMood, hour, minute, dateLabel };
  }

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
    const dialogueGestureBox = options.dialogueGestureBox;
    const dialogueNextBtn = options.dialogueNextBtn;
    const dialogueCloseBtn = options.dialogueCloseBtn;
    const onSelectResident = options.onSelectResident || (() => {});
    const onOpenStewardHome = options.onOpenStewardHome || (() => {});
    const onHomeGamepad = options.onHomeGamepad || (() => false);
    const stewardEstateVisual = {
      tx: STEWARD_ESTATE.x, ty: STEWARD_ESTATE.y, elev: 3,
      doorTx: STEWARD_ESTATE.x, doorTy: STEWARD_ESTATE.y + 1,
      resident: {status:'active',house_name:"The Steward's Cottage",house_style:'steward-cottage',house:{floors:1,outbuildings:[]}}
    };
    const onOpenVenue = options.onOpenVenue || null;
    const onOpenWall = options.onOpenWall || (() => {});
    const onOpenGuestbook = options.onOpenGuestbook || (() => {});
    const onGamepadChange = options.onGamepadChange || (() => {});
    const onCycleMood = options.onCycleMood || (() => {});
    const onCycleFastTravel = options.onCycleFastTravel || (() => {});
    const onFrontierDraftChanged = options.onFrontierDraftChanged || (() => {});
    const onFrontierDraftNotice = options.onFrontierDraftNotice || (() => {});
    const onPositionChanged = options.onPositionChanged || (() => {});

    let moodSetting = options.initialMood || 'auto';
    let calendar = getCalendarInfo();
    let mood = moodSetting === 'auto' ? calendar.clockMood : moodSetting;
    const atlasCache = new Map();
    let atlas = null;

    let townHallData = null;
    let stewardBuilds = {
      schema_version: 1,
      steward_estate: { name: "The Steward's Estate", tx: STEWARD_ESTATE.x, ty: STEWARD_ESTATE.y, region: STEWARD_ESTATE.region },
      placements: [],
    };
    const frontierDraft=window.AbbeyFrontierDraft?.createDraft();
    let frontierDraftMode=false, frontierTool='flower';
    let gamepadConnected = false;
    let prevPadButtons = [];
    let weatherParticles = [];
    let residents = [];
    let marks = [];
    let estates = [];
    let npcs = [];
    let treeMap = new Map();
    let flowerMap = new Map();
    let lanternMap = new Map();
    let signMap = new Map();
    let signposts = [];
    let fireflies = [];
    let blockedSet = new Set();

    const frontier = window.AbbeyFrontier?.createFrontier();
    const inHub = (tx, ty) => tx >= 0 && ty >= 0 && tx < WORLD_W && ty < WORLD_H;
    const tiles = new Uint8Array(WORLD_W * WORLD_H);
    const elevs = new Uint8Array(WORLD_W * WORLD_H);
    const spriteCache = new Map();

    const minimapCanvas = document.createElement('canvas');
    minimapCanvas.width = 96;
    minimapCanvas.height = 72;
    const minimapRect = { x: VIEW_W - 104, y: 8, w: 96, h: 72 };

    const player = {
      tx: TOWN_SQUARE.x + 1.5,
      ty: TOWN_SQUARE.y + 4.2,
      dir: 'down',
      walkTick: 0,
      moving: false,
      target: null,
      pendingAction: null,
    };

    const keys = Object.create(null);
    let sprintToggle = false;
    let tick = 0;
    let controlledResident=null;
    let positionDirty=false;
    let activeDialogue = null;
    let running = false;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function getAtlas() {
      const season=window.AbbeyFrontier?.inCay(player.tx,player.ty)?'summer':calendar.season;
      const key = `${season}:${mood}`;
      if (!atlasCache.has(key) && window.AbbeyPixelAtlas) {
        atlasCache.set(key, window.AbbeyPixelAtlas.createSeasonAtlas(season, mood));
      }
      atlas = atlasCache.get(key);
      return atlas;
    }

    const idx = (tx, ty) => ty * WORLD_W + tx;
    const getTile = (tx, ty) => inHub(tx,ty) ? tiles[idx(tx,ty)] :
      (frontierDraft?.at(tx,ty)==='path'?T_ROAD:(frontier?.sample(tx,ty).tile ?? T_DEEP_WATER));
    const setTile = (tx, ty, val) => { if (tx >= 0 && ty >= 0 && tx < WORLD_W && ty < WORLD_H) tiles[idx(tx, ty)] = val; };
    const getElev = (tx, ty) => inHub(tx,ty) ? elevs[idx(tx,ty)] : (frontier?.sample(tx,ty).elev ?? 0);
    const setElev = (tx, ty, val) => { if (tx >= 0 && ty >= 0 && tx < WORLD_W && ty < WORLD_H) elevs[idx(tx, ty)] = val; };
    const sampleElev = (fx, fy) => getElev(Math.floor(fx), Math.floor(fy));

    function toIso(tx, ty, h = 0) {
      return {
        x: Math.round((tx - ty) * HALF_W),
        y: Math.round((tx + ty) * HALF_H - h * ELEV_PX),
      };
    }

    function isRiverTile(tx, ty) {
      const riverCenter = 136 + Math.sin(ty * 0.065) * 14 + Math.cos(ty * 0.025) * 7;
      return ty > 12 && ty < 170 && Math.abs(tx - riverCenter) < 2.6;
    }

    function resolveWorldLocation(where, dx = 0, dy = 0, homeEstate = null) {
      if (where === 'town-square') return { tx: TOWN_SQUARE.x + dx + 0.5, ty: TOWN_SQUARE.y + dy + 0.5 };
      if (where === 'harbor') return { tx: SOUTH_HARBOR.x + dx + 0.5, ty: SOUTH_HARBOR.y + dy + 0.5 };
      const venue = VILLAGE_VENUES.find((v) => v.id === where);
      if (venue) return { tx: venue.doorTx + dx + 0.5, ty: venue.doorTy + dy + 0.5 };
      if (where && where.startsWith('visit:')) {
        const targetId = where.slice(6);
        const est = estates.find((e) => e.resident.id === targetId);
        if (est) return { tx: est.doorTx + dx + 0.5, ty: est.doorTy + 1.5 + dy };
      }
      if (homeEstate) return { tx: homeEstate.tx + dx + 0.5, ty: homeEstate.ty + dy + 0.5 };
      return { tx: TOWN_SQUARE.x + 0.5, ty: TOWN_SQUARE.y + 3.5 };
    }

    function loadLifeConfigs() {
      for (const npc of npcs) {
        const lifePath = npc.resident.life;
        if (!lifePath) continue;
        fetch(`data/${lifePath}`, { cache: 'no-cache' })
          .then((res) => (res.ok ? res.json() : null))
          .then((life) => {
            if (!life || !Array.isArray(life.schedule) || !life.schedule.length) return;
            npc.life = life;
            npc.scheduleIndex = 0;
            npc.state = 'moving';
            npc.dwellTimer = 0;
            const first = life.schedule[0];
            const dest = resolveWorldLocation(first.where, first.dx || 0, first.dy || 0, npc.estate);
            npc.targetTx = dest.tx;
            npc.targetTy = dest.ty;
          })
          .catch(() => {});
      }
    }

    function buildTerrain(worldData) {
      residents = worldData.residents || [];
      marks = worldData.marks || [];
      estates = [];
      npcs = [];
      spriteCache.clear(); // bounded to current world references, never per-frame loads
      treeMap = new Map();
      flowerMap = new Map();
      lanternMap = new Map();
      signMap = new Map();
      signposts = [];
      blockedSet = new Set();

      for (let ty = 0; ty < WORLD_H; ty++) {
        for (let tx = 0; tx < WORLD_W; tx++) {
          const nx = (tx - WORLD_W / 2) / (WORLD_W * 0.44);
          const ny = (ty - WORLD_H / 2) / (WORLD_H * 0.43);
          const dist = Math.hypot(nx, ny);
          const n1 = smoothNoise(tx, ty, 22) * 0.34;
          const n2 = smoothNoise(tx + 90, ty + 40, 9) * 0.14;
          const rawH = 1.08 - dist + n1 + n2 - 0.22;

          let t = T_DEEP_WATER;
          let h = 0;
          if (rawH > 0.24) {
            t = T_GRASS;
            h = rawH > 0.62 ? 3 : 2;
            const biome = smoothNoise(tx + 200, ty + 150, 18);
            if (biome > 0.62) t = T_FOREST_FLOOR;
            else if (biome < 0.36) t = T_MEADOW;
          } else if (rawH > 0.16) {
            t = T_SAND;
            h = 1;
          } else if (rawH > 0.08) {
            t = T_WATER;
            h = 0;
          }
          if (t >= T_SAND && isRiverTile(tx, ty)) {
            t = T_WATER;
            h = 0;
          }
          setTile(tx, ty, t);
          setElev(tx, ty, h);
        }
      }

      // Abbey Town Square
      for (let dy = -9; dy <= 7; dy++) {
        for (let dx = -15; dx <= 14; dx++) {
          if (getTile(TOWN_SQUARE.x + dx, TOWN_SQUARE.y + dy) !== T_WATER) {
            setTile(TOWN_SQUARE.x + dx, TOWN_SQUARE.y + dy, T_PLAZA);
            setElev(TOWN_SQUARE.x + dx, TOWN_SQUARE.y + dy, 2);
          }
        }
      }
      for (const [lx, ly] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) {
        lanternMap.set(`${TOWN_SQUARE.x + lx},${TOWN_SQUARE.y + ly}`, true);
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          blockedSet.add(`${TOWN_SQUARE.x + dx},${TOWN_SQUARE.y + dy}`);
        }
      }

      for (const venue of VILLAGE_VENUES) {
        const vh = venue.id === 'has-hall' ? 3 : 2;
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -4; dx <= 4; dx++) {
            setTile(venue.tx + dx, venue.ty + dy, T_PLAZA);
            setElev(venue.tx + dx, venue.ty + dy, vh);
          }
        }
        for (let hy = venue.ty - 2; hy <= venue.ty; hy++) {
          for (let hx = venue.tx - 2; hx <= venue.tx + 1; hx++) {
            blockedSet.add(`${hx},${hy}`);
          }
        }
      }

      const addSign = (sign) => {
        signposts.push(sign);
        signMap.set(`${sign.tx},${sign.ty}`, sign);
        blockedSet.add(`${sign.tx},${sign.ty}`);
      };
      addSign({ id: 'abbey-wall-board', tx: TOWN_SQUARE.x - 4, ty: TOWN_SQUARE.y - 4, label: 'The Abbey Wall', kind: 'wall' });
      addSign({ id: 'guestbook-stand', tx: TOWN_SQUARE.x + 4, ty: TOWN_SQUARE.y - 4, label: 'Island Guestbook', kind: 'guestbook' });

      function carveRoad(x0, y0, x1, y1) {
        let cx = x0;
        let cy = y0;
        let safety = 0;
        while ((cx !== x1 || cy !== y1) && safety < 650) {
          safety++;
          for (let ox = -1; ox <= 0; ox++) {
            for (let oy = -1; oy <= 0; oy++) {
              const tx = cx + ox;
              const ty = cy + oy;
              const cur = getTile(tx, ty);
              if (cur === T_WATER || cur === T_DEEP_WATER) {
                setTile(tx, ty, T_BRIDGE);
                setElev(tx, ty, 2);
              } else if (cur !== T_PLAZA && cur !== T_YARD && cur !== T_BRIDGE) {
                setTile(tx, ty, T_ROAD);
              }
            }
          }
          if (safety % 18 === 0 && getTile(cx + 2, cy) === T_GRASS) {
            lanternMap.set(`${cx + 2},${cy}`, true);
          }
          const dx = x1 - cx;
          const dy = y1 - cy;
          if (Math.abs(dx) > Math.abs(dy)) cx += Math.sign(dx);
          else if (dy !== 0) cy += Math.sign(dy);
          else cx += Math.sign(dx);
        }
      }

      carveRoad(TOWN_SQUARE.x, TOWN_SQUARE.y - 9, 124, 41);
      for(const id of ['garden','kitchen','workshop']){
        const v=VILLAGE_VENUES.find(p=>p.id===id);
        carveRoad(v.doorTx,v.doorTy+1,TOWN_SQUARE.x,TOWN_SQUARE.y+5);
      }

      // The Steward's Estate
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          setTile(STEWARD_ESTATE.x + dx, STEWARD_ESTATE.y + dy, T_YARD);
          setElev(STEWARD_ESTATE.x + dx, STEWARD_ESTATE.y + dy, 3);
        }
      }
      carveRoad(STEWARD_ESTATE.x, STEWARD_ESTATE.y - 6, TOWN_SQUARE.x, TOWN_SQUARE.y + 7);
      lanternMap.set(`${STEWARD_ESTATE.x - 4},${STEWARD_ESTATE.y - 5}`, true);
      lanternMap.set(`${STEWARD_ESTATE.x + 4},${STEWARD_ESTATE.y - 5}`, true);
      for(let hy=STEWARD_ESTATE.y-3;hy<=STEWARD_ESTATE.y-1;hy++)
        for(let hx=STEWARD_ESTATE.x-2;hx<=STEWARD_ESTATE.x+1;hx++)
          blockedSet.add(`${hx},${hy}`);

      if (calendar.holiday === 'Christmas') {
        blockedSet.add(`${TOWN_SQUARE.x - 3},${TOWN_SQUARE.y + 2}`);
      }

      // South Harbor Pier
      carveRoad(TOWN_SQUARE.x, TOWN_SQUARE.y + 6, SOUTH_HARBOR.x, SOUTH_HARBOR.y - 8);
      for (let py = SOUTH_HARBOR.y - 8; py <= SOUTH_HARBOR.y + 6; py++) {
        for (let px0 = SOUTH_HARBOR.x - 1; px0 <= SOUTH_HARBOR.x + 2; px0++) {
          setTile(px0, py, T_PIER);
          setElev(px0, py, 1);
        }
      }
      lanternMap.set(`${SOUTH_HARBOR.x - 1},${SOUTH_HARBOR.y + 5}`, true);
      lanternMap.set(`${SOUTH_HARBOR.x + 2},${SOUTH_HARBOR.y + 5}`, true);

      // Resident Estates
      residents.forEach((resident, i) => {
        const fallback = DEFAULT_PLOTS[i] || FRONTIER_CLEARINGS[i % FRONTIER_CLEARINGS.length];
        const plot = resident.plot || fallback;
        const ex = plot.x;
        const ey = plot.y;
        const terraceH = (i === 0 || i === 1 || i === 3) ? 3 : 2;

        for (let dy = -6; dy <= 6; dy++) {
          for (let dx = -7; dx <= 7; dx++) {
            setTile(ex + dx, ey + dy, T_YARD);
            setElev(ex + dx, ey + dy, terraceH);
          }
        }
        for (let dy = 3; dy <= 7; dy++) {
          setTile(ex, ey + dy, T_ROAD);
          setTile(ex - 1, ey + dy, T_ROAD);
        }
        carveRoad(ex, ey + 7, TOWN_SQUARE.x, TOWN_SQUARE.y);
        lanternMap.set(`${ex - 3},${ey + 4}`, true);

        for (let hy = resident.status==='active'?ey-3:ey-2; hy <= ey - 1; hy++) {
          for (let hx = ex - 2; hx <= ex + 1; hx++) {
            if(resident.status!=='active'&&(hy!==ey-2||hx!==ex-1))continue;
            blockedSet.add(`${hx},${hy}`);
          }
        }

        const estate = {
          resident,
          tx: ex,
          ty: ey,
          elev: terraceH,
          doorTx: ex,
          doorTy: ey + 1,
          region: plot.region || resident.house_name,
        };
        estates.push(estate);

        if (resident.sprite) loadSprite(resident.sprite);
        const animationPrefix = `shelves/${resident.id}/sprites/`;
        const animationPath = typeof resident.animation_sheet === 'string' &&
          resident.animation_sheet.startsWith(animationPrefix) &&
          /^[a-z0-9_-]+\.png$/i.test(resident.animation_sheet.slice(animationPrefix.length))
          ? resident.animation_sheet : null;
        if (animationPath) loadSprite(animationPath);
        const extendedPath = typeof resident.animation_sheet_extended === 'string' &&
          resident.animation_sheet_extended.startsWith(animationPrefix) &&
          /^[a-z0-9_-]+\.png$/i.test(resident.animation_sheet_extended.slice(animationPrefix.length))
          ? resident.animation_sheet_extended : null;
        if (extendedPath) loadSprite(extendedPath);
        if (resident.status === 'active') {
          const homeTx = ex + 2.4;
          const homeTy = ey + 2.3;
          npcs.push({
            resident,
            estate,
            visualPath: resident.sprite,
            animationPath,
            extendedPath,
            motion: extendedPath && window.AbbeyResidentAnimation ? window.AbbeyResidentAnimation.createMotion(homeTx,homeTy,tick) : null,
            tx: homeTx,
            ty: homeTy,
            homeTx,
            homeTy,
            targetTx: homeTx,
            targetTy: homeTy,
            wait: 50 + (i * 37) % 90,
            bob: i * 19,
            life: null,
            scheduleIndex: 0,
            state: 'idle',
            dwellTimer: 0,
            currentActivity: null,
          });
        }
      });

      for (const clearing of FRONTIER_CLEARINGS) {
        for (let dy = -4; dy <= 4; dy++) {
          for (let dx = -5; dx <= 5; dx++) {
            const cur = getTile(clearing.x + dx, clearing.y + dy);
            if (cur >= T_GRASS) setTile(clearing.x + dx, clearing.y + dy, T_MEADOW);
          }
        }
        addSign({
          id: `frontier-${clearing.x}-${clearing.y}`,
          tx: clearing.x,
          ty: clearing.y,
          label: `${clearing.region} (Open Frontier)`,
          kind: 'frontier',
        });
      }

      if(frontier)for(const lm of [...(window.AbbeyFrontier.LANDMARKS||[]),...(window.AbbeyFrontier.CAY_LANDMARKS||[]),...(window.AbbeyFrontier.REACH||[])])addSign({id:lm.id,tx:lm.tx,ty:lm.ty,label:lm.label,kind:'frontier-landmark',lines:[...lm.lines]});

      for (let ty = 12; ty < WORLD_H - 12; ty++) {
        for (let tx = 12; tx < WORLD_W - 12; tx++) {
          const t = getTile(tx, ty);
          if (t !== T_GRASS && t !== T_MEADOW && t !== T_FOREST_FLOOR) continue;
          const key = `${tx},${ty}`;
          if (blockedSet.has(key) || lanternMap.has(key)) continue;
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
          const treeChance = t === T_FOREST_FLOOR ? 0.13 : t === T_GRASS ? 0.042 : 0.014;
          if (r < treeChance) {
            const kind = t === T_FOREST_FLOOR ? 'pine' : (r < treeChance * 0.38 ? 'apple' : 'oak');
            treeMap.set(key, { tx, ty, kind });
            blockedSet.add(key);
          } else if (r > 0.89 && (t === T_MEADOW || t === T_GRASS)) {
            const palette = ['#f5d26b', '#fff5e0', '#e0663b', '#6cb2e6'];
            flowerMap.set(key, palette[Math.floor(hash2(tx, ty) * palette.length)]);
          }
        }
      }

      fireflies = [];
      for (let i = 0; i < 64; i++) {
        fireflies.push({
          tx: 32 + hash2(i, 1) * (WORLD_W - 64),
          ty: 24 + hash2(i, 2) * (WORLD_H - 48),
          phase: hash2(i, 3) * Math.PI * 2,
        });
      }

      weatherParticles = [];
      for (let i = 0; i < 58; i++) {
        weatherParticles.push({
          x: hash2(i, 17) * VIEW_W,
          y: hash2(i, 29) * VIEW_H,
          vx: (hash2(i, 41) - 0.35) * 0.4,
          vy: 0.35 + hash2(i, 53) * 0.45,
          size: hash2(i, 67) > 0.55 ? 2 : 1,
          phase: hash2(i, 71) * Math.PI * 2,
        });
      }

      renderMinimapBase();
      loadLifeConfigs();
    }

    function loadSprite(relPath) {
      if (spriteCache.has(relPath)) return spriteCache.get(relPath);
      if (spriteCache.size >= 64) return null; // deterministic fallback, no unbounded image loads
      const img = new Image();
      img.src = `data/${relPath}`;
      spriteCache.set(relPath, img);
      return img;
    }

    function renderMinimapBase() {
      const mctx = minimapCanvas.getContext('2d');
      const img = mctx.createImageData(96, 72);
      const isWinter = calendar.season === 'winter';
      const colors = {
        [T_DEEP_WATER]: [24, 58, 86],
        [T_WATER]: [46, 102, 134],
        [T_SAND]: isWinter ? [216, 206, 188] : [220, 194, 140],
        [T_GRASS]: isWinter ? [204, 222, 236] : [82, 136, 72],
        [T_MEADOW]: isWinter ? [224, 236, 246] : [102, 158, 84],
        [T_FOREST_FLOOR]: isWinter ? [164, 186, 202] : [54, 96, 58],
        [T_ROAD]: [180, 158, 124],
        [T_PLAZA]: [204, 190, 166],
        [T_BRIDGE]: [152, 104, 62],
        [T_PIER]: [142, 96, 56],
        [T_YARD]: isWinter ? [216, 232, 244] : [114, 168, 92],
      };
      for (let my = 0; my < 72; my++) {
        for (let mx = 0; mx < 96; mx++) {
          const tx = Math.floor((mx / 96) * WORLD_W);
          const ty = Math.floor((my / 72) * WORLD_H);
          const t = getTile(tx, ty);
          const base = colors[t] || [30, 60, 80];
          const p = (my * 96 + mx) * 4;
          img.data[p] = base[0];
          img.data[p + 1] = base[1];
          img.data[p + 2] = base[2];
          img.data[p + 3] = 248;
        }
      }
      mctx.putImageData(img, 0, 0);
    }

    function canWalkTile(fx, fy) {
      const tx = Math.floor(fx);
      const ty = Math.floor(fy);
      const t = getTile(tx, ty);
      if (t === T_DEEP_WATER || t === T_WATER) return false;
      if (blockedSet.has(`${tx},${ty}`)) return false;
      if(frontierDraft?.isSolidAt(tx,ty))return false;
      if (!inHub(tx,ty) && frontier?.treeAt(tx,ty,t)) return false;
      return true;
    }

    const lensKey='abbey.tideglass.v1';
    let lit=0;
    try{lit=Number(localStorage.getItem(lensKey))&7}catch{}
    function getCurrentRegion() {
      if(window.AbbeyFrontier?.inReach(player.tx,player.ty))return 'Tideglass Reach · '+(lit===7?'Beacon lit':((lit&1)+((lit&2)>>1))+' / 2 lenses');
      if (!inHub(Math.floor(player.tx),Math.floor(player.ty))) {
        if(window.AbbeyFrontier?.inCay(player.tx,player.ty))return 'Sunpetal Cay · Tropical Retreat';
        if(window.AbbeyFrontier?.inBuildClearing(Math.floor(player.tx),Math.floor(player.ty)))return 'Frontier · Lantern Rest Practice Camp';
        const landmark=window.AbbeyFrontier?.nearbyLandmark(player.tx,player.ty);return landmark?`Frontier · ${landmark.label}`:`Frontier · ${Math.floor(player.tx)}, ${Math.floor(player.ty)}`;
      }
      const nearestVenue=VILLAGE_VENUES.find(v=>Math.hypot(player.tx-v.tx,player.ty-v.ty)<5);
      if(nearestVenue)return nearestVenue.region;
      if (Math.hypot(player.tx - TOWN_SQUARE.x, player.ty - TOWN_SQUARE.y) < 15) return 'Abbey Town Square';
      if (Math.hypot(player.tx - STEWARD_ESTATE.x, player.ty - STEWARD_ESTATE.y) < 12) return "The Steward's Estate";
      if (Math.hypot(player.tx - 124, player.ty - 38) < 10) return 'HAS Observatory';
      if (Math.hypot(player.tx - SOUTH_HARBOR.x, player.ty - SOUTH_HARBOR.y) < 12) return 'South Harbor Pier';
      for (const est of estates) {
        if (Math.hypot(player.tx - est.tx, player.ty - est.ty) < 15) return `${est.region} · ${est.resident.house_name}`;
      }
      for (const fc of FRONTIER_CLEARINGS) {
        if (Math.hypot(player.tx - fc.x, player.ty - fc.y) < 12) return `${fc.region} (Frontier)`;
      }
      if (player.ty < 58) return 'Northern Highlands';
      if (player.ty > 136) return 'Southern Coast';
      if (player.tx < 78) return 'Western Timberlands';
      if (player.tx > 164) return 'Eastern Orchards';
      return 'Greenthumb Abbey Isle';
    }

    function getNearestInteractable() {
      let best = null;
      let bestDist = 3.5;
      const homeDist = Math.hypot(player.tx - (stewardEstateVisual.doorTx+.5), player.ty - (stewardEstateVisual.doorTy+.5));
      if(homeDist<bestDist){bestDist=homeDist;best={type:'steward-home',label:"Enter the Steward's Cottage"};}

      for (const npc of npcs) {
        if(npc.resident.id===controlledResident)continue;
        const d = Math.hypot(player.tx - npc.tx, player.ty - npc.ty);
        if (d < bestDist) { bestDist = d; best = { type: 'npc', npc, label: `Chat with ${npc.resident.name}` }; }
      }
      for (const est of estates) {
        const d = Math.hypot(player.tx - (est.doorTx + 0.5), player.ty - (est.doorTy + 0.5));
        if (d < bestDist) {
          bestDist = d;
          best = {
            type: 'house',
            estate: est,
            label: est.resident.status === 'active' ? `Enter ${est.resident.house_name}` : `Inspect ${est.resident.house_name}`,
          };
        }
      }
      for (const sign of signposts) {
        const d = Math.hypot(player.tx - (sign.tx + 0.5), player.ty - (sign.ty + 0.5));
        if (d < bestDist) { bestDist = d; best = { type: 'sign', sign, label: `Read ${sign.label}` }; }
      }
      for (const venue of VILLAGE_VENUES) {
        const d = Math.hypot(player.tx - (venue.doorTx + 0.5), player.ty - (venue.doorTy + 0.5));
        if (d < bestDist) { bestDist = d; best = { type: 'venue', venue, label: `Visit ${venue.name}` }; }
      }
      return best;
    }

    function buildDialogueLines(npc) {
      const resident = npc.resident;
      const lines = [];
      if (npc.life) {
        lines.push(npc.life.greeting);
        const stop = npc.life.schedule[npc.scheduleIndex];
        if (stop) lines.push(`[${stop.label}] "${stop.thought}"`);
        for (const note of npc.life.free_will_notes || []) lines.push(note);
      } else {
        lines.push(resident.bio);
        const residentMarks = marks.filter((m) => String(m.agent).toLowerCase().includes(resident.name.toLowerCase()));
        if (residentMarks.length) {
          const latest = residentMarks[residentMarks.length - 1];
          lines.push(`Latest Abbey Wall mark (${latest.shipped_project}): "${latest.note}"`);
        }
        lines.push(`(${resident.name} hasn't written a world/life.json free-will routine yet — waiting for their next Bench Time!)`);
      }
      const rooms = resident.house?.rooms || [];
      lines.push(`Step inside ${resident.house_name} any time to see my ${rooms.length || 4} rooms and ${(resident.shelf_items || []).length} shelf items!`);
      return lines;
    }

    function openDialogue(speaker, avatarPath, lines, residentForVisit = null, npc = null) {
      activeDialogue = { speaker, avatarPath, lines, index: 0, residentForVisit, npc };
      renderDialogue();
    }

    function renderDialogue() {
      if (!dialogueBox) return;
      if (dialogueGestureBox) dialogueGestureBox.hidden = !hasExtendedAnimation(activeDialogue?.npc);
      if (!activeDialogue) { dialogueBox.hidden = true; return; }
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
      if (dialogueNextBtn) dialogueNextBtn.hidden = activeDialogue.lines.length <= 1;
      if (dialogueVisitBtn) dialogueVisitBtn.hidden = !activeDialogue.residentForVisit;
    }

    function closeDialogue() {
      activeDialogue = null;
      renderDialogue();
    }

    function stopAtDoor(site){
      for(const key of Object.keys(keys))keys[key]=false;
      player.moving=false;
      teleportNear(site.doorTx,site.doorTy);
    }
    function triggerInteract(target = null) {
      if(options.inRoom?.())return;
      // A blocked click route must never open a distant door.
      const door=target?.estate||target?.venue||(target?.type==='steward-home'?stewardEstateVisual:null);
      if(door&&Math.hypot(player.tx-door.doorTx-.5,player.ty-door.doorTy-.5)>3.5)return;
      if(!target&&frontierDraftMode){const p=frontierTarget();applyFrontierAt(p.tx,p.ty);return;}
      const hit = target || getNearestInteractable();
      if (!hit) return;
      if (hit.type === 'npc') {
        const r = hit.npc.resident;
        const enhanced=hasExtendedAnimation(hit.npc);
        if(enhanced)window.AbbeyResidentAnimation.requestGesture(hit.npc.motion,'wave',tick);
        openDialogue(r.name, r.avatar || r.sprite, buildDialogueLines(hit.npc), r, enhanced?hit.npc:null);
      } else if (hit.type === 'steward-home') {
        closeDialogue();
        player.target=null;player.pendingAction=null;
        for(const key of Object.keys(keys)) keys[key]=false;
        onOpenStewardHome();
      } else if (hit.type === 'house') {
        closeDialogue();
        const resident=hit.estate.resident;
        if(resident.status==='active' && resident.house && options.onEnterHouse){
          stopAtDoor(hit.estate);
          options.onEnterHouse(resident,controlledResident);
        }else onSelectResident(resident.id, true);
      } else if (hit.type === 'venue') {
        const visitorsHere = npcs
          .filter((n) => Math.hypot(n.tx - hit.venue.doorTx, n.ty - hit.venue.doorTy) < 6)
          .map((n) => n.resident.name);
        let lines = [...hit.venue.lines];
        if (hit.venue.id === 'town-hall' && townHallData) {
          lines = [
            `${townHallData.current_event} — ${townHallData.bulletin}`,
            ...(townHallData.announcements || []).map((a) => `[${a.date}] ${a.title}: ${a.body}`),
          ];
        }
        if (visitorsHere.length) lines.unshift(`Hanging out right now: ${visitorsHere.join(', ')}!`);
        if (onOpenVenue) {
          closeDialogue();
          player.target=null;player.pendingAction=null;
          for(const key of Object.keys(keys)) keys[key]=false;
          stopAtDoor(hit.venue);
          onOpenVenue(hit.venue, lines, controlledResident);
        } else openDialogue(hit.venue.name, '', lines, null);
      } else if (hit.type === 'sign') {
        if (hit.sign.kind === 'wall') { closeDialogue(); onOpenWall(); }
        else if (hit.sign.kind === 'guestbook') { closeDialogue(); onOpenGuestbook(); }
        else if(hit.sign.id.startsWith('reach')){
          const l=hit.sign,was=lit;
          if(l.id==='reach-west')lit|=1;
          if(l.id==='reach-east')lit|=2;
          if(l.id==='reach'&&lit===3)lit=7;
          const msg=lit===7?'Light returns to the strait. The ferry can find its way through the fog.':lit===3?'Both lenses are lit. Return to the striped lighthouse.':l.lines[0]+' '+(!lit?'':lit===1?'Follow the crossroad east to Jade.':'Follow the crossroad west to Amber.');
          if(lit===7&&was!==7)window.AbbeyLife.journal('Tideglass Reach · Relit the lighthouse.');
          try{localStorage.setItem(lensKey,String(lit))}catch{}
          openDialogue(l.label,'',[msg],null);
        }
        else if(hit.sign.id.startsWith('sunpetal-')){
          const sign=hit.sign, activities={
            'sunpetal-pier':['Watch the tide','Three silver mullet leap through the shadow of the pier.'],
            'sunpetal-grove':['Listen in the palms','A green parakeet taps out the ferry bell’s rhythm on a hollow shell.'],
            'sunpetal-lagoon':['Explore the shallows','A blue starfish unfolds beneath a veil of glass shrimp.']
          };
          const [name,note]=activities[sign.id],stamp=name+' · '+note;
          const entries=window.AbbeyLife.entries();
          if(!entries.includes(stamp))window.AbbeyLife.journal(stamp);
          const count=Object.values(activities).filter(([a,b])=>window.AbbeyLife.entries().includes(a+' · '+b)).length;
          openDialogue(name,'',[note+'   •   Cay field notes '+count+'/3',...sign.lines],null);
        }
        else if(hit.sign.kind==='frontier-landmark')openDialogue(hit.sign.label,'',hit.sign.lines,null);
        else openDialogue(hit.sign.label, '', ['A sunlit open frontier clearing on Greenthumb Abbey Isle — ready for future residents and expansions!'], null);
      }
    }

    if (interactBtn) interactBtn.addEventListener('click', () => triggerInteract());
    if (dialogueCloseBtn) dialogueCloseBtn.addEventListener('click', closeDialogue);
    dialogueGestureBox?.querySelectorAll?.('[data-resident-gesture]').forEach(btn=>btn.addEventListener('click',()=>{
      const npc=activeDialogue?.npc;
      if(hasExtendedAnimation(npc))window.AbbeyResidentAnimation.requestGesture(npc.motion,btn.dataset.residentGesture,tick);
    }));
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

    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (e.target?.closest?.('.steward-home, .abbey-life-dialog')) return;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        keys[k] = true;
        player.target = null;
        if (k.startsWith('arrow')) e.preventDefault();
      } else if (k === 'shift') keys.shift = true;
      else if (k === 'e' || k === 'enter' || k === ' ') {
        if (activeDialogue && k !== ' ') closeDialogue();
        else if ((k === 'e' || document.activeElement === canvas) && (frontierDraftMode || getNearestInteractable())) {
          e.preventDefault();
          triggerInteract();
        }
      } else if (k === 'escape' && activeDialogue) closeDialogue();
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      keys[k] = false;
      if (k === 'shift') keys.shift = false;
    });

    // Use the same projection for pointer priority and roof transparency.
    // The two front walks remain on top of the hall in the normal depth sort.
    function behindHall(p,site) {
      if(player.ty>=site.ty+1 || player.tx>=site.tx+2)return false;
      const feet=toIso(player.tx-.5,player.ty-.5,sampleElev(player.tx,player.ty));
      const x=feet.x-p.x, y=feet.y-p.y;
      return y < 0 && ((Math.abs(x)<=72 && y>=-85) || (Math.abs(x)<=30 && y>=-126));
    }

    function getCamera() {
      const iso = toIso(player.tx-.5, player.ty-.5, sampleElev(player.tx, player.ty));
      return { x: Math.round(iso.x - VIEW_W / 2), y: Math.round(iso.y - VIEW_H / 2 - 8) };
    }

    function frontierTarget(){
      const delta={right:[1,-1],left:[-1,1],up:[-1,-1],down:[1,1]}[player.dir]||[1,1];
      return {tx:Math.floor(player.tx)+delta[0],ty:Math.floor(player.ty)+delta[1]};
    }

    function applyFrontierAt(tx,ty){
      if(!frontierDraftMode||!frontierDraft)return;
      if(Math.hypot(tx+.5-player.tx,ty+.5-player.ty)>8){onFrontierDraftNotice('Walk closer to the practice tile first.');return;}
      const result=frontierDraft.apply(frontierTool,tx,ty,player);
      if(result.changed)onFrontierDraftChanged(frontierDraft.snapshot());
      else onFrontierDraftNotice(result.message);
    }


    // A click searches a small neighbourhood only. Diagonal hops require
    // both orthogonal passages, so a corner never acts as a hidden doorway.
    function walkTo(tx,ty,action=null){
      const x=Math.floor(player.tx),y=Math.floor(player.ty);
      const goalX=Math.floor(tx),goalY=Math.floor(ty);
      player.pendingAction=null;player.target=null;
      const start={tx:x+.5,ty:y+.5}, queue=[start], seen=new Set([x+','+y]);
      let closest=start, best=Infinity;
      for(let i=0;i<queue.length&&i<2304;i++){
        const node=queue[i],u=node.tx,v=node.ty;
        const d=(u-goalX-.5)**2+(v-goalY-.5)**2;
        if(d<best){closest=node;best=d}
        if(!d)break;
        for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
          const a=u+dx,b=v+dy,k=Math.floor(a)+','+Math.floor(b);
          if(seen.has(k)||Math.abs(a-x)>32||Math.abs(b-y)>32)continue;
          if(dx&&dy&&(!canWalkTile(a,v)||!canWalkTile(u,b)))continue;
          seen.add(k);
          if(canWalkTile(a,b))queue.push({tx:a,ty:b,prev:node});
        }
      }
      if(best>4)return;
      let next=null;
      for(let n=closest;n;n=n.prev)next={tx:n.tx,ty:n.ty,next};
      player.target=next;player.pendingAction=action;
    }
    window.addEventListener('blur',()=>{
      for(const k of Object.keys(keys))keys[k]=false;
      player.target=null;player.pendingAction=null;
    });

    canvas.addEventListener('click', (ev) => {
      canvas.focus();
      const rect = canvas.getBoundingClientRect();
      const vx = ((ev.clientX - rect.left) / rect.width) * VIEW_W;
      const vy = ((ev.clientY - rect.top) / rect.height) * VIEW_H;

      if (vx >= minimapRect.x && vx <= minimapRect.x + minimapRect.w && vy >= minimapRect.y && vy <= minimapRect.y + minimapRect.h) {
        const outside = frontier && !inHub(Math.floor(player.tx),Math.floor(player.ty));
        const origin = outside ? frontierMapOrigin() : {tx:0,ty:0};
        const tx = origin.tx + Math.round(((vx - minimapRect.x) / minimapRect.w) * (outside ? 96 : WORLD_W));
        const ty = origin.ty + Math.round(((vy - minimapRect.y) / minimapRect.h) * (outside ? 72 : WORLD_H));
        teleportNear(tx, ty);
        return;
      }

      const cam = getCamera();
      const isoX = cam.x + vx;
      const isoY = cam.y + vy;

      if(!frontierDraftMode){
        for(const npc of npcs){
          if(npc.resident.id===controlledResident)continue;
          const p=toIso(npc.tx-.5,npc.ty-.5,sampleElev(npc.tx,npc.ty));
          if(Math.hypot(isoX-p.x,isoY-p.y+14)<14){
            walkTo(npc.tx,npc.ty,{type:'npc',npc});return;
          }
        }
        for(const [site,action] of [
          [stewardEstateVisual,{type:'steward-home'}],
          ...VILLAGE_VENUES.map(venue=>[venue,{type:'venue',venue}]),
          ...estates.map(estate=>[estate,{type:'house',estate}])
        ]){
          const p=toIso(site.tx-.5,site.ty-(action.venue?1:1.5),site.elev??(site.id==='has-hall'?3:2));
          // Let taps reach the paving behind the cutaway. The explicit
          // interaction button and the front entrance are still available.
          if((site.id==='town-hall'||site.id==='riffbox'||site.id==='arcade') && behindHall(p,site) && isoY<p.y)continue;
          const dx=isoX-p.x,dy=isoY-p.y;
          // Match the stepped eaves, cupola and the two sloping foundations.
          // Open paving on either side of the door must stay walkable.
          const hit=site.id==='arcade' ? onArcade(dx,dy) : site.id==='riffbox' ? onCinema(dx,dy) : site.id==='town-hall'
            ? (Math.abs(dx)<=16 && dy>=-116 && dy<=-59) ||
              (Math.abs(dx)<=59 && dy>=-77+Math.abs(dx+7)*.56 && dy<=20-Math.floor(Math.abs(dx-8)/2))
            : Math.abs(dx)<(action.estate?53:36)&&dy>=-(action.estate?90:54)&&dy<=9;
          if(hit){
            walkTo(site.doorTx,site.doorTy,action);return;
          }
        }
        for(const sign of signposts){
          const p=toIso(sign.tx,sign.ty,getElev(sign.tx,sign.ty));
          if(Math.abs(isoX-p.x)<12&&isoY<=p.y+1&&isoY>=p.y-(sign.id==='reach'?104:sign.id.startsWith('reach-')?55:25)){
            walkTo(sign.tx,sign.ty,{type:'sign',sign});return;
          }
        }
      }
      // Topmost painted diamond under the pointer, including changes in elevation.
      for(let h=6;h>=0;h--){
        const row=(isoY+h*ELEV_PX)/HALF_H,col=isoX/HALF_W;
        const tx=Math.round((row+col)/2),ty=Math.round((row-col)/2);
        if(getElev(tx,ty)!==h)continue;
        if(frontierDraftMode&&window.AbbeyFrontier.isBuildCell(tx,ty))applyFrontierAt(tx,ty);
        else walkTo(tx,ty);
        return;
      }
    });

    function teleportNear(tx, ty) {
      closeDialogue();
      player.target = null;
      player.pendingAction = null;
      for (let rad = 0; rad <= 14; rad++) {
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            if (canWalkTile(tx + dx + 0.5, ty + dy + 0.5)) {
              player.tx = tx + dx + 0.5;
              player.ty = ty + dy + 0.5;
              onPositionChanged({tx:player.tx,ty:player.ty});
              return;
            }
          }
        }
      }
    }

    function fastTravelTo(placeId) {
      const reach=window.AbbeyFrontier?.REACH?.find(l=>l.id===placeId);
      if(reach){teleportNear(reach.tx,reach.ty+(placeId==='reach'?3:1));return}
      const stop=window.AbbeyFrontier?.CAY_LANDMARKS?.find(l=>l.id===placeId);
      if(stop&&frontier){teleportNear(stop.tx,stop.ty+1);return;}
      if(placeId==='sunpetal-cay'&&frontier){const c=window.AbbeyFrontier.CAY;teleportNear(c.tx,c.ty);return;}
      if (placeId === 'town-square') { teleportNear(TOWN_SQUARE.x + 1, TOWN_SQUARE.y + 4); return; }
      if (placeId === 'harbor') { teleportNear(SOUTH_HARBOR.x, SOUTH_HARBOR.y); return; }
      if(placeId==='frontier-camp'&&frontier){
        const e=window.AbbeyFrontier.BUILD_CLEARING.entry;teleportNear(e.tx,e.ty);return;
      }
      if (placeId === 'frontier' && frontier) {
        const landing = window.AbbeyFrontier.LANDING;
        teleportNear(landing.tx, landing.ty);
        return;
      }
      if (placeId === 'steward-estate') { teleportNear(STEWARD_ESTATE.x, STEWARD_ESTATE.y + 3); return; }
      const venue = VILLAGE_VENUES.find((v) => v.id === placeId);
      if (venue) { teleportNear(venue.doorTx, venue.doorTy); return; }
      const est = estates.find((e) => e.resident.id === placeId);
      if (est) { teleportNear(est.doorTx, est.doorTy); onSelectResident(est.resident.id, false); }
    }

    function pollGamepad() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = Array.from(pads || []).find((p) => p && p.connected);
      if (Boolean(pad) !== gamepadConnected) {
        gamepadConnected = Boolean(pad);
        onGamepadChange(gamepadConnected, pad ? pad.id : '');
      }
      if (!pad) return { sx: 0, sy: 0, sprint: false };

      let sx = 0;
      let sy = 0;
      if (Math.abs(pad.axes[0] || 0) > 0.18) sx += pad.axes[0];
      if (Math.abs(pad.axes[1] || 0) > 0.18) sy += pad.axes[1];
      if (pad.buttons[14]?.pressed) sx = -1;
      if (pad.buttons[15]?.pressed) sx = 1;
      if (pad.buttons[12]?.pressed) sy = -1;
      if (pad.buttons[13]?.pressed) sy = 1;

      const pressed = (b) => Boolean(pad.buttons[b]?.pressed);
      const just = (b) => pressed(b) && !prevPadButtons[b];
      if(onHomeGamepad({sx,sy,accept:just(0),cancel:just(1),remove:just(2),toggle:just(3),prev:just(4),next:just(5),palettePrev:just(6),paletteNext:just(7)})){
        prevPadButtons=pad.buttons.map(b=>Boolean(b?.pressed));
        return {sx:0,sy:0,sprint:false};
      }

      if (just(0)) {
        if (activeDialogue) {
          if (activeDialogue.lines.length > 1) { activeDialogue.index = (activeDialogue.index + 1) % activeDialogue.lines.length; renderDialogue(); }
          else closeDialogue();
        } else if(frontierDraftMode){const p=frontierTarget();applyFrontierAt(p.tx,p.ty);}
        else triggerInteract();
      }
      if (just(1) && activeDialogue) closeDialogue();
      if (just(3)) onCycleMood();
      if (just(4)) onCycleFastTravel(-1);
      if (just(5)) onCycleFastTravel(1);

      prevPadButtons = pad.buttons.map((b) => Boolean(b?.pressed));
      return { sx, sy, sprint: pressed(2) || pressed(7) };
    }

    function updateNpcLife(npc) {
      npc.bob += 1;
      if (npc.life && Array.isArray(npc.life.schedule) && npc.life.schedule.length) {
        const stop = npc.life.schedule[npc.scheduleIndex];
        if (npc.state === 'dwell') {
          npc.currentActivity = stop.activity || 'walk';
          npc.dwellTimer -= 1;
          if (npc.dwellTimer <= 0) {
            npc.scheduleIndex = (npc.scheduleIndex + 1) % npc.life.schedule.length;
            const nextStop = npc.life.schedule[npc.scheduleIndex];
            const dest = resolveWorldLocation(nextStop.where, nextStop.dx || 0, nextStop.dy || 0, npc.estate);
            npc.targetTx = dest.tx;
            npc.targetTy = dest.ty;
            npc.state = 'moving';
            npc.currentActivity = 'walk';
          }
          return;
        }
        const dx = npc.targetTx - npc.tx;
        const dy = npc.targetTy - npc.ty;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.6) {
          npc.state = 'dwell';
          npc.dwellTimer = Math.max(180, Math.round((stop.duration_sec || 9) * 60));
          npc.currentActivity = stop.activity || 'lantern';
        } else {
          const step = dist > 18 ? 0.14 : 0.065;
          npc.tx += (dx / dist) * step;
          npc.ty += (dy / dist) * step;
        }
        return;
      }

      npc.currentActivity = null;
      if (npc.wait > 0) {
        npc.wait -= 1;
        if (npc.wait === 0) {
          const ang = hash2(Math.floor(tick / 17), npc.bob) * Math.PI * 2;
          const rad = 0.7 + hash2(npc.bob, tick) * 1.9;
          const candTx = npc.homeTx + Math.cos(ang) * rad;
          const candTy = npc.homeTy + Math.sin(ang) * rad;
          if (canWalkTile(candTx, candTy)) { npc.targetTx = candTx; npc.targetTy = candTy; }
          else npc.wait = 50;
        }
      } else {
        const dx = npc.targetTx - npc.tx;
        const dy = npc.targetTy - npc.ty;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.15) npc.wait = 80 + Math.floor(hash2(npc.bob, 99) * 120);
        else {
          const step = 0.03;
          const ntx = npc.tx + (dx / dist) * step;
          const nty = npc.ty + (dy / dist) * step;
          if (canWalkTile(ntx, nty)) { npc.tx = ntx; npc.ty = nty; }
          else npc.wait = 60;
        }
      }
    }

    function updateEntities() {
      const gp = pollGamepad();
      if(options.inRoom?.())return;
      let sx = gp.sx;
      let sy = gp.sy;
      if (keys.arrowleft || keys.a) sx -= 1;
      if (keys.arrowright || keys.d) sx += 1;
      if (keys.arrowup || keys.w) sy -= 1;
      if (keys.arrowdown || keys.s) sy += 1;

      const speed = (keys.shift || sprintToggle || gp.sprint) ? 0.25 : 0.15;
      let dtx = 0;
      let dty = 0;

      if (sx !== 0 || sy !== 0) {
        player.target=null;
        const rawTx = sx + sy;
        const rawTy = sy - sx;
        const len = Math.hypot(rawTx, rawTy) || 1;
        dtx = (rawTx / len) * speed;
        dty = (rawTy / len) * speed;
        player.pendingAction = null;
      } else if (player.target) {
        const dx = player.target.tx - player.tx;
        const dy = player.target.ty - player.ty;
        const dist = Math.hypot(dx, dy);
        if(dist<=speed&&canWalkTile(player.target.tx,player.target.ty)){
          player.tx=player.target.tx;player.ty=player.target.ty;positionDirty=true;
          player.target=player.target.next;
          if(!player.target&&player.pendingAction){
            const act=player.pendingAction;player.pendingAction=null;
            const n=act.npc||act.sign;
            if(!n||Math.hypot(player.tx-n.tx,player.ty-n.ty)<3.5)triggerInteract(act);
          }
        }else if(dist){dtx=dx/dist*speed;dty=dy/dist*speed}
      }

      player.moving = dtx !== 0 || dty !== 0;
      if (player.moving) {
        const visX = dtx - dty;
        const visY = dtx + dty;
        if (Math.abs(visX) > Math.abs(visY)) player.dir = visX > 0 ? 'right' : 'left';
        else player.dir = visY > 0 ? 'down' : 'up';
        const ntx = player.tx + dtx;
        const nty = player.ty + dty;
        let moved = false;
        if(dtx&&canWalkTile(ntx,player.ty)){player.tx=ntx;moved=true}
        if(dty&&canWalkTile(player.tx,nty)){player.ty=nty;moved=true}
        if(!moved){player.target=null;player.pendingAction=null;player.moving=false}
        else player.walkTick++;
        if(moved)positionDirty=true;
        if(tick%60===0&&positionDirty){onPositionChanged({tx:player.tx,ty:player.ty});positionDirty=false;}
      }

      if(!player.target&&!player.moving&&positionDirty){onPositionChanged({tx:player.tx,ty:player.ty});positionDirty=false;}
      if (!reducedMotion) {
        for (const npc of npcs) {
          if(hasExtendedAnimation(npc)){
            const chatting=activeDialogue?.npc===npc, animation=window.AbbeyResidentAnimation;
            // Gesture/attention pauses character movement, preventing a wave
            // or jump from sliding across the ground. Only this optional atlas.
            if(!chatting&&!animation.gestureActive(npc.motion,tick))updateNpcLife(npc);
            animation.advance(npc.motion,{tx:npc.tx,ty:npc.ty,tick,viewer:chatting?player:null});
          }else{
            updateNpcLife(npc);
            if(npc.motion){npc.motion.tx=npc.tx;npc.motion.ty=npc.ty;}
          }
        }
      }
    }

    // ---- Crisp Integer Pixel-Art Drawing Primitives (Scarward DS/GBA Style) ----
    function px(x, y, w, h, col) {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }

    // Pixel-stepped isometric parallelogram wall (left or right side) with masonry/timber texture!
    function drawPixelIsoWall(x0, y0, w, h, slopeDir, base, shade, hi, mortar, isStone = false) {
      for (let i = 0; i < w; i++) {
        const yTop = y0 + Math.floor((i * slopeDir) / 2);
        const x = x0 + i;
        for (let dy = 0; dy < h; dy++) {
          const y = yTop + dy;
          const isBorder = i === 0 || i === w - 1 || dy === 0 || dy === h - 1;
          let col = base;
          if (isBorder) col = INK;
          else if (isStone) {
            const row = Math.floor(dy / 4);
            const bx = (i + row * 4) % 7;
            if (dy % 4 === 3 || bx === 0) col = mortar;
            else if (dy % 4 === 1 && bx > 1 && bx < 6) col = hi;
            else if ((i + dy) % 5 === 0) col = shade;
          } else {
            // Timber-and-plaster pixel texture
            if (i === 2 || i === w - 3 || dy === 2 || dy === h - 3) col = mortar;
            else if ((i + dy * 2) % 7 === 0) col = shade;
            else if (dy === 3 && i > 2 && i < w - 3) col = hi;
          }
          px(x, y, 1, 1, col);
        }
      }
    }

    // True 2:1 isometric hipped pixel roof that hugs both isometric walls flush with textured shingles + snow dusting!
    function drawPixelIsoRoof(cx, peakY, hw, roofH, colL, colL2, colR, colR2, snowCap) {
      const sideEaveY = peakY + roofH;
      const frontEaveY = sideEaveY + Math.floor(hw / 2);
      for (let dx = -hw; dx <= hw; dx++) {
        const x = cx + dx;
        const dist = Math.abs(dx);
        const topY = peakY + Math.round((dist / hw) * roofH);
        const botY = frontEaveY - Math.floor(dist / 2);
        const isLeft = dx <= 0;
        for (let y = topY; y <= botY; y++) {
          const row = y - topY;
          const isEdge = dist === hw || y === topY || y === botY || (dx === 0 && y >= peakY);
          const shingleRow = (y - peakY) % 3 === 0;
          let col = isLeft
            ? (shingleRow && ((x + y) % 4 < 2) ? colL2 : colL)
            : (shingleRow && ((x + y) % 4 < 2) ? colR2 : colR);
          if (isEdge) col = INK;
          else if (snowCap && (row < 4 || (row < 7 && (x + y) % 2 === 0))) col = isLeft ? '#f2f8fc' : '#c8dce8';
          px(x, y, 1, 1, col);
        }
        // 1px dark eave drop shadow under overhang
        px(x, botY + 1, 1, 1, INK);
      }
    }

    function drawPixelLabel(cx, y, text, bg = '#1a1412', border = '#c69c46') {
      ctx.font = 'bold 7px monospace';
      const tw = ctx.measureText(text).width;
      const bx = Math.round(cx - tw / 2 - 4);
      const by = Math.round(y);
      px(bx - 1, by - 1, tw + 10, 11, INK);
      px(bx, by, tw + 8, 9, border);
      px(bx + 1, by + 1, tw + 6, 7, bg);
      ctx.fillStyle = '#f7e4b0';
      ctx.fillText(text, Math.round(cx - tw / 2), by + 7);
    }

    function drawIsoTile(tx, ty, cam) {
      const a = getAtlas();
      if (!a) return;
      const t = getTile(tx, ty);
      const h = getElev(tx, ty);
      const p = toIso(tx, ty, h);
      const sx = p.x - cam.x - HALF_W;
      const sy = p.y - cam.y - HALF_H;
      if (sx < -ISO_W || sx > VIEW_W + ISO_W || sy < -36 || sy > VIEW_H + 36) return;

      const v = (tx * 3 + ty * 7) & 1;
      const v3 = ((tx * 5 + ty * 3) % 3 + 3) % 3;
      const wf = ((Math.floor(tick / 18) + tx + ty) % 3 + 3) % 3;

      let sprite = a.tiles.grass[v3];
      if (t === T_DEEP_WATER) sprite = a.tiles.deepWater[wf];
      else if (t === T_WATER) sprite = a.tiles.water[wf];
      else if (t === T_SAND) sprite = a.tiles.sand;
      else if (t === T_MEADOW) sprite = a.tiles.meadow[v];
      else if (t === T_FOREST_FLOOR) sprite = a.tiles.forest[v];
      else if (t === T_YARD) sprite = a.tiles.yard[v];
      else if (t === T_ROAD) sprite = a.tiles.road[v];
      else if (t === T_PLAZA) sprite = a.tiles.plaza[v];
      else if (t === T_BRIDGE || t === T_PIER) sprite = a.tiles.bridge;

      // Stack extra cliff strata for tall elevated terraces (like Scarward!)
      if (h > 1 && t !== T_WATER && t !== T_DEEP_WATER && t !== T_BRIDGE && t !== T_PIER) {
        const minNeighbor = Math.min(getElev(tx + 1, ty), getElev(tx, ty + 1));
        if (h - minNeighbor > 1) {
          ctx.drawImage(sprite, sx, sy + ELEV_PX);
        }
      }
      ctx.drawImage(sprite, sx, sy);

      if(window.AbbeyFrontier?.inReach(tx,ty)&&t===T_ROAD){
        for(let i=-3;i<=3;i++){const width=14-3*Math.abs(i);px(sx+16-width,sy+8+i*2,width*2,2,i%2?'#805548':'#af7a52')}
        px(sx+12,sy+8,2,1,INK);px(sx+20,sy+8,2,1,INK);
      }
      if(window.AbbeyFrontier?.inCay(tx,ty)){
        const z=Math.abs(tx*1117+ty*617)%19;
        if(t===T_ROAD&&ty>815){
          for(let j=-2;j<3;j++)px(sx+11+Math.abs(j)*2,sy+7+j*2,11-4*Math.abs(j),2,j%2?'#a36544':'#cb905d');
        }else if(t===T_ROAD&&ty<803){
          px(sx+9,sy+6,8,3,'#94a793');px(sx+16,sy+9,6,2,'#d9d4ac');
        }else if(t===T_SAND&&z<3){
          px(sx+14,sy+8,5,3,'#ba7959');px(sx+15,sy+7,4,3,'#fff1c9');px(sx+17,sy+8,1,2,'#f79575');
        }else if(t===T_MEADOW&&z<4){
          for(let i=0;i<3;i++){const x=sx+9+i*5,y=sy+4+i%2*3;px(x,y,2,6,'#327355');px(x-2,y,6,3,'#ea604b');px(x,y-1,2,3,'#ffda70')}
        }
      }
      const fl = flowerMap.get(`${tx},${ty}`);
      if (fl && calendar.season !== 'winter') {
        px(sx + 12, sy + 6, 2, 2, fl);
        px(sx + 18, sy + 9, 2, 2, fl);
      }
    }

    // One-storey cottages use the same footprint as the blocked cells.
    const cottages=new Map();
    function cottage(x,y,r,winter){
      const key=r.id+':'+winter;
      if(!cottages.has(key)){
        const surface=document.createElement('canvas');surface.width=156;surface.height=152;
        bakeCottage(surface.getContext('2d'),r,winter);cottages.set(key,surface);
      }
      ctx.drawImage(cottages.get(key),x-78,y-118);
      if(!reducedMotion)for(let i=0;i<4;i++){const q=(Math.floor(tick/5)+i*8)%32;px(x+29+q*.32,y-112-q,4+q*.3,4+q*.2,'#7880995a')}
      drawPixelLabel(x,y-126,r.house_name.toUpperCase());
    }
    function bakeCottage(c,r,winter){
      const x=78,y=118;
      const paint=(a,b,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x+a),Math.round(y+b),w,h)};
      const box=(a,b,w,h,c)=>{paint(a,b,w,h,INK);paint(a+1,b+1,w-2,h-2,c)};
      const wood='#60332d', gold='#e9a64a',light='#fff1ae',slate='#24334d';
      const [tile,shadow,shine]=({
        'blue-cottage':['#385980','#223552','#6889ab'],
        'timber-loft':['#ad5030','#673238','#e08749'],
        'bell-cote':['#4e7b59','#204544','#86ab6c'],
        'harbor-cottage':['#29737e','#233759','#6eb9b3']
      })[r.house_style]||['#805142','#462937','#c17c46'];
      const base=a=>22-Math.floor(Math.abs(a)/2);
      for(let k=-56;k<=56;k++){
        const b=base(k);
        paint(k,b,1,6,'#35263844');
        paint(k,b-49,1,50,INK);
        if(Math.abs(k)===56)continue;
        paint(k,b-48,1,43,k<0?'#f2cc91':'#bd8456');
        paint(k,b-6,1,5,k<0?'#986454':'#68404a');
        for(let j=0;j<6;j++){
          const v=b-9-j*7;
          paint(k,v,1,1,k<0?'#db9d62':'#a16747');
          if((k+73*j)%17===0)paint(k,v-1,1,2,wood);
        }
        if(Math.abs(k)%27<3){paint(k,b-47,1,45,wood);if(k%3===0)paint(k,b-46,1,42,'#965039')}
        paint(k,b-48,1,6,wood);
      }
      for(const mid of [-41,14,41]){
        for(let j=-10;j<=10;j++){
          const u=mid+j,b=base(u);
          paint(u,b-36,1,23,wood);
          if(Math.abs(j)<=7){
            paint(u,b-34,1,18,INK);
            if(j%6){paint(u,b-33,1,15,gold);paint(u,b-32,1,9,light)}
            paint(u,b-26,1,2,wood);
          }
          paint(u,b-14,1,4,INK);paint(u,b-14,1,2,winter?'#f3f6f2':'#478353');
          if(j%3===0){paint(u,b-17,2,3,'#367452');paint(u,b-18,2,2,j%2?'#e96349':gold)}
        }
      }
      for(let u=-25;u<=-5;u++){
        const b=base(u),h=31+Math.round(Math.sqrt(100-(u+15)**2)*.7);
        paint(u,b-h,1,h,INK);
        if(u>-24&&u<-6){
          paint(u,b-h+2,1,h-3,u%4?'#915038':wood);
          paint(u,b-h+4,1,2,gold);
          for(let j=0;j<3;j++)paint(u-j,b+j*2,1,2,j%2?'#826254':'#c1976a');
        }
      }
      box(-20,-18,10,10,light);paint(-16,-17,1,8,wood);paint(-19,-14,8,1,wood);
      box(-12,-2,5,5,gold);
      for(let k=-62;k<=62;k++){
        const edge=Math.abs(k),eave=-24-Math.floor(edge/2);
        const height=28+Math.round(42*(1-edge/62));
        paint(k,eave-height,1,height+3,INK);
        if(edge>=61)continue;
        for(let j=2;j<height;j++){
          const row=Math.floor(j/6),col=(k+row*4+512)%9;
          let color=k>0?shadow:tile;
          if(j%6===0||col===0)color=k>0?slate:shadow;
          else if(j%6===1||col===1)color=k>0?tile:shine;
          if(winter&&(height-j<6+Math.round(2*Math.cos(k*.23))||j<2+edge%4))color=k<0?'#fff7e6':'#b6d2e3';
          paint(k,eave-j,1,1,color);
        }
        paint(k,eave,1,2,wood);
        if(winter&&k%7===0)paint(k,eave+2,1,3+edge%5,'#cae9fb');
      }
      box(25,-104,14,32,'#a04f39');for(let i=0;i<6;i++)paint(26,-101+i*5,12,1,wood);
      box(22,-107,20,6,'#cb895b');if(winter)paint(23,-108,16,2,'#effafa');
      box(-15,-67,29,27,wood);box(-11,-63,21,19,tile);
      for(let i=0;i<17;i++){paint(-18+i,-66-i,36-2*i,2,INK);paint(-16+i,-66-i,32-2*i,1,winter?'#ebf4fc':shine)}
      if(r.house_style==='bell-cote'){box(-4,-60,9,12,gold);paint(-7,-49,15,3,gold)}
      else if(r.house_style==='blue-cottage'){
        // Open ledger and quill over Maeve's door.
        for(let j=-8;j<=8;j++)paint(j,-58+Math.floor((8-Math.abs(j))/3),1,8,j===0?wood:light);
        for(let j=0;j<13;j++)paint(2+j*.55,-54-j,2,2,gold);
      }else{box(-7,-60,14,14,gold);paint(-1,-61,2,15,wood);paint(-6,-54,13,2,wood)}
      for(const side of [-1,1])for(let j=0;j<5;j++){
        const u=side*(53+j*3),v=base(u)+5-j%3*2;
        paint(u-4,v-8,8,9,'#244142');paint(u-3,v-10,6,6,'#487453');paint(u-2,v-11,4,3,winter?'#f4f7ed':'#aeba57');paint(u,v-6,2,2,'#ef763b');
      }
    }

    function drawPixelHouse(est, cam) {
      const r = est.resident;
      const center = toIso(est.tx - 0.5, est.ty - 1.5, est.elev);
      const sx = center.x - cam.x;
      const sy = center.y - cam.y;
      if (sx < -100 || sx > VIEW_W + 100 || sy < -120 || sy > VIEW_H + 80) return;

      const isDusk = mood === 'dusk' || mood === 'night';
      const isWinter = calendar.season === 'winter';
      const winCol = isDusk ? '#ffd770' : '#f7e5b0';
      const floors = r.house?.floors || 1;
      const outbuildings = r.house?.outbuildings || [];

      if (r.status !== 'active') {
        // Staked pixel starter plot
        px(sx - 20, sy - 6, 3, 10, '#6e472b');
        px(sx + 18, sy - 6, 3, 10, '#6e472b');
        px(sx - 12, sy - 8, 24, 5, INK);
        px(sx - 11, sy - 7, 22, 3, '#eae1ce');
        px(sx - 9, sy - 6, 18, 1, (r.palette && r.palette[3]) || '#365e96');
        px(sx - 9, sy - 3, 2, 6, '#5a3820');
        px(sx + 7, sy - 3, 2, 6, '#5a3820');
        return;
      }

      if(floors===1&&!outbuildings.length&&r.house_style!=='steward-cottage'){cottage(sx,sy,r,isWinter);return}
      let wallL = '#dfd4be'; let wallL2 = '#c9bca3'; let wallLHi = '#f2ead9';
      let wallR = '#b5a78f'; let wallR2 = '#998c76'; let wallRHi = '#c7ba9f';
      let mortar = '#593d26';
      let roofL = '#a84c2c'; let roofL2 = '#873a20';
      let roofR = '#7a331c'; let roofR2 = '#5e2513';
      let isStone = false;

      if (r.house_style === 'steward-cottage') {
        wallL='#b7ad9a';wallL2='#999080';wallLHi='#dad0bc';
        wallR='#928979';wallR2='#776f60';wallRHi='#afaa98';
        mortar='#4a3e32';roofL='#57774f';roofL2='#46623e';roofR='#3c5837';roofR2='#2a3f27';isStone=true;
      } else if (r.house_style === 'blue-cottage') {
        wallL = '#ede3cf'; wallL2 = '#d4c6ae'; wallLHi = '#faf3e4';
        wallR = '#c2b49d'; wallR2 = '#a3957f'; wallRHi = '#d6c8b0';
        mortar = '#453428';
        roofL = '#3b5d82'; roofL2 = '#2c4866';
        roofR = '#27405c'; roofR2 = '#1b2d42';
      } else if (r.house_style === 'bell-cote') {
        wallL = '#a69d8e'; wallL2 = '#8c8375'; wallLHi = '#bfb6a6';
        wallR = '#7d7569'; wallR2 = '#635c52'; wallRHi = '#91897b';
        mortar = '#3b3630';
        roofL = '#4d7849'; roofL2 = '#3b5e38';
        roofR = '#355732'; roofR2 = '#264024';
        isStone = true;
      } else if (r.house_style === 'harbor-cottage') {
        wallL = '#eae1ce'; wallL2 = '#d4c9b4'; wallLHi = '#f7f1e3';
        wallR = '#bdb29d'; wallR2 = '#a19682'; wallRHi = '#cfc4af';
        mortar = '#3f576b';
        roofL = '#4c7791'; roofL2 = '#395d75';
        roofR = '#314f66'; roofR2 = '#233a4d';
      }

      // Optional pixel Outbuilding on left
      if (outbuildings.length) {
        const first = typeof outbuildings[0] === 'string' ? outbuildings[0] : outbuildings[0]?.kind;
        const ox = sx - 38;
        const oy = sy + 2;
        if (first === 'greenhouse') {
          drawPixelIsoWall(ox - 12, oy - 12, 12, 12, 1, '#85c4a8', '#68a68b', '#b5e8d0', '#3d5948', false);
          drawPixelIsoWall(ox, oy - 6, 12, 12, -1, '#619980', '#4a7a64', '#85c4a8', '#2b4033', false);
          drawPixelIsoRoof(ox, oy - 21, 14, 9, '#c69c46', '#a88134', '#947028', '#78591d', isWinter);
        } else {
          drawPixelIsoWall(ox - 12, oy - 12, 12, 12, 1, '#8c5e3a', '#6e4729', '#a6734b', '#3d2614', false);
          drawPixelIsoWall(ox, oy - 6, 12, 12, -1, '#694326', '#4f311a', '#805432', '#2b1a0d', false);
          drawPixelIsoRoof(ox, oy - 21, 14, 9, '#633c24', '#4d2d19', '#452816', '#331c0e', isWinter);
        }
      }

      const hw = 26;
      const floorH = 18;
      const baseY = sy + 2;

      for (let f = 0; f < floors; f++) {
        const yTopLeft = baseY - (f + 1) * floorH - 13;
        const yTopRight = yTopLeft + Math.floor(hw / 2);
        drawPixelIsoWall(sx - hw, yTopLeft, hw, floorH, 1, wallL, wallL2, wallLHi, mortar, isStone);
        drawPixelIsoWall(sx, yTopRight, hw, floorH, -1, wallR, wallR2, wallRHi, mortar, isStone);

        if (f === 0) {
          // Arched pixel door on left face
          px(sx - 12, baseY - 12, 7, 11, INK);
          px(sx - 11, baseY - 11, 5, 10, '#7d4b2a');
          px(sx - 10, baseY - 10, 2, 8, '#99603a');
          px(sx - 8, baseY - 6, 1, 1, '#f5d26b');
          // Left glowing paned pixel window
          px(sx - 22, baseY - 16, 7, 7, INK);
          px(sx - 21, baseY - 15, 5, 5, winCol);
          px(sx - 19, baseY - 15, 1, 5, mortar);
          px(sx - 21, baseY - 13, 5, 1, mortar);
          // Right glowing paned pixel window
          px(sx + 8, baseY - 11, 9, 7, INK);
          px(sx + 9, baseY - 10, 7, 5, winCol);
          px(sx + 12, baseY - 10, 1, 5, mortar);
          px(sx + 9, baseY - 8, 7, 1, mortar);
          if (isDusk) {
            px(sx - 24, baseY - 18, 11, 11, 'rgba(255,215,112,0.14)');
            px(sx + 6, baseY - 13, 13, 11, 'rgba(255,215,112,0.14)');
          }
        } else {
          // Upstairs windows on both 3D pixel faces!
          const wy = baseY - f * floorH - 14;
          px(sx - 18, wy, 7, 6, INK);
          px(sx - 17, wy + 1, 5, 4, winCol);
          px(sx + 10, wy + 2, 7, 6, INK);
          px(sx + 11, wy + 3, 5, 4, winCol);
        }
      }

      const roofPeakY = baseY - floors * floorH - 29;
      drawPixelIsoRoof(sx, roofPeakY, hw + 3, 16, roofL, roofL2, roofR, roofR2, isWinter);

      // Chimney, Tansy's Bell-Cote turret, or Vesper's Harbor Post-Lantern & Brass Porthole
      if (r.house_style === 'bell-cote') {
        const ty = roofPeakY - 10;
        px(sx - 5, ty, 10, 12, INK);
        px(sx - 4, ty + 1, 4, 10, '#a69d8e');
        px(sx, ty + 1, 4, 10, '#7d7569');
        px(sx - 2, ty + 3, 4, 6, '#1f2838');
        const sway = (tick % 40 < 20) ? 0 : 1;
        px(sx - 1 + sway, ty + 5, 2, 3, '#f5d26b');
        px(sx - 6, ty - 2, 12, 3, '#4d7849');
        // Clump of yellow button tansy flowers
        px(sx + 24, baseY - 2, 7, 4, '#3d6938');
        px(sx + 25, baseY - 3, 2, 2, '#f5d26b');
        px(sx + 29, baseY - 2, 2, 2, '#ffe48f');
      } else {
        const cx = sx + 8;
        const cy = roofPeakY - 4;
        px(cx, cy, 6, 11, INK);
        px(cx + 1, cy + 1, 2, 9, '#8c5342');
        px(cx + 3, cy + 1, 2, 9, '#63372a');
        const lift = Math.floor((tick / 14) % 5);
        px(cx + 1, cy - 4 - lift, 3, 2, 'rgba(240,235,225,0.55)');
        px(cx + 3, cy - 8 - lift, 4, 2, 'rgba(240,235,225,0.32)');
        if (r.house_style === 'harbor-cottage') {
          // Brass porthole accent on right wall
          px(sx + 10, baseY - 12, 7, 7, INK);
          px(sx + 11, baseY - 11, 5, 5, '#c69c46');
          px(sx + 12, baseY - 10, 3, 3, winCol);
          // Tall amber Harbor Post-Lantern out front
          const lx = sx - 30;
          const ly = baseY - 16;
          px(lx + 1, ly + 5, 3, 14, INK);
          px(lx + 2, ly + 6, 1, 12, '#6b472b');
          px(lx, ly, 5, 6, INK);
          px(lx + 1, ly + 1, 3, 4, '#c69c46');
          px(lx + 2, ly + 2, 1, 2, '#fff3b8');
          if (isDusk) {
            px(lx - 4, ly - 3, 13, 12, 'rgba(245,186,78,0.22)');
          }
          // Open wooden porch chair beside the door
          px(sx + 23, baseY - 6, 6, 6, INK);
          px(sx + 24, baseY - 5, 4, 2, '#8f6039');
          px(sx + 24, baseY - 3, 1, 3, '#6b472b');
          px(sx + 27, baseY - 3, 1, 3, '#6b472b');
        }
      }

      if (Math.hypot(player.tx - est.tx, player.ty - est.ty) < 12) {
        drawPixelLabel(sx, roofPeakY - 18, floors > 1 ? `${r.house_name} (${floors}F)` : r.house_name);
      }
    }

    // The same stepped silhouette defines the roof pixels and pointer boundary.
    const cinemaRoof=x=>-78+Math.floor(Math.abs(x+8)/2);
    const cinemaFloor=x=>20-Math.floor(Math.abs(x-8)/2);
    function onCinema(x,y){
      return (Math.abs(x)<=56 && y>=cinemaRoof(x) && y<=cinemaFloor(x)) ||
        (x>=-31 && x<=-9 && y>=-90 && y<=-41);
    }

    let cinemaLayer, cinemaKey;
    function drawCinema(sx,sy,winter,dusk,behind){
      const key=Number(winter)*2+Number(dusk);
      if(!cinemaLayer || cinemaKey!==key){
        cinemaLayer=document.createElement('canvas');
        cinemaLayer.width=121;cinemaLayer.height=118;
        const c=cinemaLayer.getContext('2d');
        function rect(x,y,w,h,color){
          c.fillStyle=color;c.fillRect(x+60,y+94,w,h);
        }
        const wine='#531e36', red='#b53b41', coral='#ec6947', gold='#f2b64c';
        const cream='#ffedbb', dark='#1c1b32', teal='#236274', ice='#8fddcf';
        const lamp=dusk?'#fffad9':'#ffc663';
        // Terracotta brick, gilded belt courses and a snow-catching parapet.
        for(let x=-56;x<=56;x++){
          const lit=x<8, base=cinemaFloor(x), top=cinemaRoof(x), u=x+56;
          rect(x,top,1,base-top+1,INK);
          if(Math.abs(x)===56)continue;
          rect(x,top+2,1,base-top-3,lit?red:'#79263a');
          for(let h=5;h<41;h+=4){
            rect(x,base-h,1,1,lit?'#89303c':wine);
            if((u+h)%8===0)rect(x,base-h-3,1,3,lit?'#d85644':'#8e3341');
          }
          const eave=base-43;
          rect(x,top+1,1,eave-top-1,winter?'#adc9dc':'#404560');
          rect(x,top+1,1,Math.min(3,eave-top-1),winter?'#fff7ea':'#a87052');
          if(u%16<3){
            rect(x,eave,1,41,u%16===0?wine:lit?coral:'#ad473c');
            rect(x,eave+5,1,8,u%16===1?lamp:gold);
          }
          for(const h of [3,27,40,43]){
            rect(x,base-h,1,2,dark);
            rect(x,base-h,1,1,lit?gold:'#bc7642');
          }
          if(winter)rect(x,eave-2,1,2,'#f7fbff');
          rect(x,base-2,1,2,wine);
        }
        // Snow banks against the upwind rim, with a small louvred roof vent.
        for(let x=-45;x<=45;x++){
          const top=cinemaRoof(x),ledge=cinemaFloor(x)-46;
          const drift=3+Math.floor((x+45)%17/4);
          if(ledge-top>drift+2){
            rect(x,top+3,1,drift,winter?'#d9eafa':'#565776');
            rect(x,ledge-2,1,2,winter?'#8ca7c3':'#30324b');
          }
        }
        for(const [x,y] of [[-4,-58],[4,-60],[24,-48],[11,-40],[15,-37],[31,-44]]){
          rect(x,y,4,1,winter?'#e9f8ff':'#6a677e');
          rect(x+2,y-1,3,1,winter?'#c4daec':'#565776');
        }
        rect(1,-48,21,3,winter?'#8ca7c3':'#30324b');
        rect(1,-59,16,13,dark);rect(2,-58,9,11,'#98524b');
        rect(11,-58,5,11,wine);
        for(const y of [-55,-52,-49])rect(3,y,7,1,gold);
        rect(0,-60,18,4,dark);rect(1,-60,16,2,winter?'#fff7ea':coral);
        // Paired double doors with brass bars and a round ticket window.
        for(const x of [-33,-16]){
          const y=cinemaFloor(x);
          rect(x-7,y-21,15,22,dark);
          for(const k of [-6,1]){
            rect(x+k,y-20,6,19,gold);
            rect(x+k+1,y-19,4,17,teal);
            rect(x+k+1,y-18,4,9,dusk?lamp:ice);
            rect(x+k+2,y-18,1,7,cream);
            rect(x+k,y-9,6,2,coral);
          }
          rect(x-7,y,15,1,cream);
        }
        rect(-54,-29,11,15,dark);rect(-53,-28,9,12,gold);
        rect(-52,-27,7,10,teal);rect(-51,-26,5,6,lamp);
        rect(-54,-18,12,2,coral);
        // Three original one-sheet miniatures: comet, mountain and moon.
        for(const x of [16,32,48]){
          const y=cinemaFloor(x)-23;
          rect(x-6,y,13,18,dark);rect(x-5,y+1,11,16,gold);
          rect(x-4,y+2,9,14,x===32?teal:wine);
          rect(x-3,y+3,7,1,cream);
          if(x===16){
            for(let j=0;j<6;j++)rect(x-3+j,y+12-j,2,2,coral);
            rect(x+1,y+5,3,3,lamp);
          }else if(x===32){
            for(let j=0;j<5;j++)rect(x-j,y+7+j,j*2+1,1,j<2?cream:ice);
          }else{
            rect(x-3,y+6,6,6,cream);rect(x-1,y+5,5,5,wine);
            rect(x+2,y+10,1,1,lamp);
          }
          rect(x-3,y+14,7,1,gold);
        }
        // Stepped sunburst finial and a vertical blade above the marquee.
        for(let k=-3;k<=3;k++){
          const x=-21+3*k,y=-88+Math.abs(k)*5;
          rect(x,y,4,-40-y,dark);rect(x+1,y+1,2,-42-y,k%2?coral:gold);
        }
        rect(-27,-75,15,26,wine);rect(-26,-74,13,24,teal);
        for(let i=-5;i<=5;i++){
          const r=Math.floor(6/(Math.abs(i)+1));
          rect(-20-r,-63+i,2*r+1,1,Math.abs(i)<2?cream:gold);
        }
        // A readable hand-pixelled title at native resolution.
        rect(-49,-46,57,18,INK);rect(-48,-45,55,16,red);
        rect(-47,-42,53,10,cream);
        for(let x=-46;x<7;x+=4){
          rect(x,-45,2,2,lamp);rect(x,-31,2,2,lamp);
        }
        const glyphs={F:[7,4,6,4,4],R:[6,5,6,5,5],O:[7,5,5,5,7],
          N:[9,13,11,9,9],T:[7,2,2,2,2],W:[17,17,21,21,10]};
        let pen=-39;
        for(const ch of 'FRONT ROW'){
          if(ch===' '){pen+=3;continue}
          const w=ch==='N'?4:ch==='W'?5:3;
          glyphs[ch].forEach((bits,row)=>{
            for(let i=0;i<w;i++)if(bits&(1<<(w-i-1)))rect(pen+i,-40+row,1,1,wine);
          });
          pen+=w+1;
        }
        cinemaKey=key;
      }
      const alpha=ctx.globalAlpha;
      if(behind)ctx.globalAlpha=.22;
      ctx.drawImage(cinemaLayer,Math.round(sx)-60,Math.round(sy)-94);
      ctx.globalAlpha=alpha;
      if(!behind && sy>=107)drawPixelLabel(sx,sy-103,'FRONT ROW CINEMA');
    }

    // Four by three tiles, using the same foundation corners as Front Row.
    const arcadePeak=x=>-87+Math.floor(Math.abs(x+7)*.68);
    function onArcade(x,y){
      return (Math.abs(x)<=56 && y>=arcadePeak(x) && y<=cinemaFloor(x)) ||
        (Math.abs(x+13)<=10 && y>=-99 && y<=-65);
    }

    let arcadeLayer, arcadePalette;
    function drawArcade(sx,sy,winter,dusk,behind){
      const key=Number(winter)*2+Number(dusk);
      if(!arcadeLayer || arcadePalette!==key){
        const layer=document.createElement('canvas');
        layer.width=121;layer.height=126;
        const brush=layer.getContext('2d');
        const box=(x,y,w,h,color)=>{
          brush.fillStyle=color;
          brush.fillRect(x+60,y+102,w,h);
        };
        const navy='#171831', blue='#384c74', gold='#e9a441', honey='#ffda79';
        const mint=dusk?'#83ffe0':'#55c9c1', ice='#defff4', plum='#53243b';
        const oak='#ad5732', red='#ef4345', amber=dusk?'#fff1ae':'#ffd079';
        for(let x=-56;x<=56;x++){
          const front=x<8, floor=cinemaFloor(x), rim=floor-40, peak=arcadePeak(x);
          box(x,peak,1,floor-peak+1,INK);
          if(Math.abs(x)===56)continue;
          const col=(x+56)%16;
          box(x,rim,1,39,front?blue:'#273254');
          for(let y=6;y<38;y+=4)box(x,floor-y,1,1,front?'#304166':'#1e2645');
          if(col<3)box(x,rim,1,38,col===1?gold:navy);
          for(const h of [4,30,37]){
            box(x,floor-h,1,3,navy);
            box(x,floor-h+1,1,1,front?honey:gold);
          }
          // Brass roof tiles with staggered seams and snow on the ridge.
          for(let y=peak+1;y<rim-1;y++){
            const row=rim-y, seam=(x+63+Math.floor(row/5)*3)%7;
            let color=front?'#c5772d':'#99502f';
            if(row%5===0 || seam===0)color=front?'#955031':'#6a3837';
            else if(row%5===4)color=front?honey:gold;
            if(winter && y-peak<5+(x*x%5))color=y-peak<4?'#fffaf0':'#bdd7e6';
            box(x,y,1,1,color);
          }
          box(x,rim-1,1,2,navy);
          if(col%4===0)box(x,rim,1,1,mint);
        }
        // Lit cabinet bays. Each miniature screen has its own game motif.
        for(const [i,x] of [-47,-31,0,16,32,48].entries()){
          const y=cinemaFloor(x)-26;
          box(x-6,y-2,13,23,navy);
          box(x-5,y-1,11,20,oak);
          box(x-4,y,9,2,i%2?mint:amber);
          box(x-4,y+3,9,9,INK);
          box(x-3,y+4,7,7,'#174454');
          if(i%3===0){
            box(x-3,y+5,1,4,mint);box(x+3,y+7,1,3,ice);box(x,y+6,1,1,amber);
          }else if(i%3===1){
            for(let k=0;k<3;k++)box(x-k,y+6+k,1+2*k,1,mint);
            box(x,y+9,1,1,red);box(x,y+4,1,1,ice);
          }else{
            for(let j=0;j<3;j++)box(x-3+2*j,y+8-j,3,1,amber);
            box(x-2,y+6,1,1,mint);
          }
          box(x-5,y+12,11,3,plum);box(x-4,y+12,3,1,red);
          box(x+2,y+12,2,1,amber);box(x-2,y+16,4,1,gold);
          box(x-6,y+20,13,1,i<3?honey:gold);
        }
        // Recessed oak doors and a curved illuminated transom.
        box(-23,-16,15,25,navy);box(-22,-15,13,22,oak);
        for(const x of [-21,-15]){
          box(x,-14,5,18,plum);box(x+1,-13,3,11,mint);
          box(x+1,-12,1,6,ice);box(x+1,0,3,1,amber);
        }
        box(-23,7,15,1,honey);
        for(let i=-6;i<=6;i++){
          const h=Math.floor(Math.sqrt(36-i*i));
          box(-16+i,-17-h,1,h+1,navy);
          if(h>1)box(-16+i,-16-h,1,h-1,i%3?amber:gold);
        }
        // Original joystick crest with a turned metal shaft and cherry ball.
        box(-29,-71,32,9,navy);box(-27,-70,28,5,blue);
        box(-25,-71,23,2,mint);box(-20,-75,14,5,INK);
        box(-16,-88,7,15,navy);box(-15,-86,4,12,'#839abb');
        box(-15,-86,2,12,ice);box(-3,-74,5,3,red);
        for(let j=-9;j<=9;j++){
          const w=Math.floor(Math.sqrt(81-j*j));
          box(-13-w,-90+j,2*w+1,1,INK);
          if(w>0)box(-12-w,-90+j,2*w-1,1,j<4?red:'#a52546');
        }
        box(-18,-95,4,2,'#ffb770');box(-18,-94,2,3,ice);
        // Cabinet-style enamel sign, hand-lettered at game resolution.
        box(-42,-38,47,15,navy);box(-41,-37,45,13,gold);
        box(-40,-36,43,11,plum);box(-38,-35,39,1,mint);box(-38,-27,39,1,mint);
        const letters=[[2,5,7,5,5],[6,5,6,5,5],[7,4,4,4,7],[2,5,7,5,5],[6,5,5,5,6],[7,4,6,4,7]];
        letters.forEach((glyph,i)=>glyph.forEach((bits,row)=>{
          for(let j=0;j<3;j++)if(bits&(4>>j))box(-33+5*i+j,-33+row,1,1,amber);
        }));
        arcadeLayer=layer;arcadePalette=key;
      }
      const alpha=ctx.globalAlpha;
      if(behind)ctx.globalAlpha=.22;
      ctx.drawImage(arcadeLayer,Math.round(sx)-60,Math.round(sy)-102);
      ctx.globalAlpha=alpha;
      if(!behind && sy>=116)drawPixelLabel(sx,sy-113,'RETROMASTER 3000');
    }

    let hallLayer;
    let hallKey;
    function drawPixelVenue(venue, cam) {
      const vh = venue.id === 'has-hall' ? 3 : 2;
      const p = toIso(venue.tx - 0.5, venue.ty - 1, vh);
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (sx < -120 || sx > VIEW_W + 120 || sy < -130 || sy > VIEW_H + 90) return;

      const isWinter = calendar.season === 'winter';
      const isDusk = mood === 'dusk' || mood === 'night';
      const baseY = sy + 2;

      if (venue.id === 'town-hall') {
        // Composite once so overlapping stone, roof and window pixels
        // remain equally translucent. Repaint only when the clock or palette changes.
        const now=new Date();
        const key=[isWinter,isDusk,calendar.holiday,now.getHours(),now.getMinutes()].join('/');
        if(!hallLayer || hallKey!==key){
          if(!hallLayer){
            hallLayer=document.createElement('canvas');
            hallLayer.height=142;
          }
          hallLayer.width=121; // Reset pixels before repainting the minute hand.
          const brush=hallLayer.getContext('2d');
          // Four by three tile footprint, measured from the centres of the blocked cells.
          // The front corner is half a tile right and 2.5 half-tiles down.
          const at = (x,y,w,h,c) => {
            brush.fillStyle=c;
            brush.fillRect(Math.round(60+x),Math.round(118+y),w,h);
          };
          const gold = '#e4a746', brass = '#98502b', light = '#fff2ae';
          const timber = '#66382c', ivory = '#fff0cf', slate = '#213353';
          const glass = isDusk ? '#ffaf44' : '#83c9d0';
          for (let x=-56; x<56; x++) {
            const sun=x<8, d=Math.abs(x-8), floor=20-Math.floor(d/2);
            const u=sun?x+56:x-8;
            at(x,floor-35,1,36,INK);
            at(x,floor-33,1,32,sun?'#ebc993':'#ad8064');
            for(let h=4;h<31;h+=5){
              const joint=(u+h*4)%9;
              at(x,floor-h,1,1,sun?'#d5ac81':'#926756');
              if(joint===0) at(x,floor-h-4,1,4,sun?'#dbb586':'#996e5b');
              else if(joint<5) at(x,floor-h-4,1,1,sun?'#f7dca8':'#be9175');
            }
            if(u%16<3) at(x,floor-32,1,30,u%16===0?timber:sun?ivory:'#d7aa7e');
            at(x,floor-4,1,4,sun?'#876150':'#594450');
            at(x,floor-5,1,1,sun?ivory:'#c29a81');
            at(x,floor-33,1,3,timber);
            at(x,floor-30,1,1,gold);
          }
          // Leaded arched lights and recessed oak doors.
          for(const x of [-48,-32,-16,0,16,32,48]){
            const door=x===-16, r=door?7:5;
            const y=20-Math.abs(x-8)/2-(door?0:8);
            for(let k=-r;k<=r;k++){
              const h=(door?19:11)+Math.round(Math.sqrt(r*r-k*k));
              at(x+k,y-h,1,h,INK);
              if(Math.abs(k)<r) at(x+k,y-h+1,1,h-2,gold);
              if(Math.abs(k)<r-1) at(x+k,y-h+3,1,h-4,door?(k%3?'#a75331':timber):glass);
            }
            at(x,y-(door?22:14),1,door?22:14,INK);
            at(x-r+1,y-(door?17:9),r*2-1,1,timber);
            at(x-r-1,y,r*2+3,2,INK);
            at(x-r,y,2*r+1,1,isWinter?'#edfaff':ivory);
            for(const k of [-2,2]){
              if(door) at(x+k,y-8,2,2,light);
              else at(x+k,y-12,1,3,light);
            }
          }
          // Blue slate roof, copper trim and snow retained on individual courses.
          for(let x=-59;x<=59;x++){
            const d=Math.abs(x-8), edge=-15-Math.floor(d/2);
            const top=-77+Math.round(Math.abs(x+7)*(x<-7?29/52:37/66));
            const sun=x<8;
            at(x,top,1,edge-top+4,INK);
            at(x,edge+1,1,1,sun?gold:brass);
            at(x,edge,1,1,slate);
            for(let h=1;h<edge-top;h++){
              const row=(edge-top-h)%5, seam=(x+120+Math.floor(h/5)*3)%8;
              let c=sun?'#39658a':'#243f62';
              if(row===0||seam===0)c=sun?'#244463':'#172942';
              else if(row===1&&seam<6)c=sun?'#6794af':'#406582';
              if(isWinter && h<5+(x*x%7)/2)c=h<4?'#ffffff':'#bad8ed';
              at(x,top+h,1,1,c);
            }
          }
          // Clock cupola, gilded bell cap and a split pennant.
          at(-15,-91,30,31,INK);
          at(-14,-89,20,27,ivory);
          at(6,-89,8,27,'#bf8559');
          for(const x of [-13,4,12]) at(x,-89,2,27,timber);
          for(const y of [-90,-65]){
            at(-16,y,32,4,INK);at(-15,y+1,30,2,gold);at(-15,y+1,20,1,light);
          }
          for(let r=0;r<=15;r++){
            const w=Math.floor(r*r/17)+3;
            at(-w,-106+r,2*w+1,1,INK);
            at(-w+1,-106+r,w,1,gold);at(1,-106+r,w-1,1,brass);
            at(1-w,-106+r,2,1,light);
          }
          at(0,-115,1,9,INK);at(1,-114,10,5,'#aa3741');
          at(1,-114,11,1,'#ff7951');at(1,-110,11,1,timber);
          at(-1,-117,3,3,gold);
          for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++){
            const d=x*x+y*y;
            if(d<=68) at(x-4,y-77,1,1,d>51?INK:d>37?gold:isDusk?light:ivory);
          }
          for(const [x,y] of [[0,5],[0,-5],[5,0],[-5,0]])at(x-4,y-77,1,1,brass);
          for(const [t,len] of [[now.getMinutes()/60,5],[(now.getHours()+now.getMinutes()/60)/12,3]]){
            for(let i=0;i<=len;i++)at(-4+Math.sin(t*2*Math.PI)*i,-77-Math.cos(t*2*Math.PI)*i,1,1,INK);
          }
          at(-4,-77,1,1,gold);
          if(calendar.holiday==='Christmas'){
            at(-19,-10,7,5,'#276244');at(-17,-8,3,2,'#e84a3c');
          }
          hallKey=key;
        }
        const cutaway=behindHall(p,venue);
        const alpha=ctx.globalAlpha;
        if(cutaway)ctx.globalAlpha=.22;
        ctx.drawImage(hallLayer,Math.round(sx)-60,Math.round(sy)-118);
        ctx.globalAlpha=alpha;
        if(!cutaway && sy>=134)drawPixelLabel(sx,sy-130,'ABBEY TOWN HALL');
        return;
      }

      if (venue.id === 'has-hall') {
        const hw = 24;
        const bh = 20;
        drawPixelIsoWall(sx - hw, baseY - bh - 12, hw, bh, 1, '#7a756d', '#635f58', '#948f86', '#2e2b27', true);
        drawPixelIsoWall(sx, baseY - bh, hw, bh, -1, '#5c5852', '#47443f', '#736e66', '#211f1c', true);
        // Copper pixel dome
        for (let r = 0; r < 14; r++) {
          const w = Math.round(Math.sqrt(1 - Math.pow((14 - r) / 14, 2)) * 16);
          px(sx - w, baseY - bh - 26 + r, w * 2, 1, r < 4 ? '#72ada6' : '#407570');
        }
        px(sx - 1, baseY - bh - 30, 3, 4, '#f5d26b');
        px(sx - 10, baseY - 11, 6, 10, '#c69c46');
        drawPixelLabel(sx, baseY - bh - 42, 'HAS OBSERVATORY');
        return;
      }

      const lifeColors={kitchen:['#e8d4a9','#b5966b','#954b38'],garden:['#bdcda0','#83936c','#487855'],workshop:['#c6b5a0','#8a735e','#49637c']};
      if(lifeColors[venue.id]){
        const [wall,shade,roof]=lifeColors[venue.id];
        const hw=26,bh=19;
        drawPixelIsoWall(sx-hw,baseY-bh-13,hw,bh,1,wall,shade,'#f1e5ce',INK,true);
        drawPixelIsoWall(sx,baseY-bh,hw,bh,-1,shade,'#66574b',wall,INK,true);
        drawPixelIsoRoof(sx,baseY-bh-26,hw+3,13,roof,'#3a4c40',shade,INK,isWinter);
        px(sx-13,baseY-13,8,12,INK);px(sx-12,baseY-12,6,11,'#815b39');
        for(const x of [4,13]){px(sx+x,baseY-14,7,8,INK);px(sx+x+1,baseY-13,5,6,'#f2c96b');px(sx+x+3,baseY-13,1,6,wall)}
        if(venue.id==='kitchen'){px(sx+10,baseY-bh-35,7,13,INK);px(sx+11,baseY-bh-34,5,11,'#a85c46');px(sx+13,baseY-bh-40-(tick%20<10?1:0),3,4,'#b4b5a6')}
        if(venue.id==='garden'){for(let x=-22;x<=18;x+=8){px(sx+x,baseY+2,6,3,'#62492e');px(sx+x+2,baseY-2,2,4,'#3d754c');px(sx+x+1,baseY-3,4,2,'#aac963')}}
        if(venue.id==='workshop'){px(sx+15,baseY-25,3,12,'#a37340');px(sx+12,baseY-25,9,3,'#c69c46');px(sx+10,baseY-4,12,5,'#795339')}
        drawPixelLabel(sx,baseY-bh-45,venue.name.toUpperCase());return;
      }
      if(venue.id==='riffbox'){
        drawCinema(sx,sy,isWinter,isDusk,behindHall(p,venue));
        return;
      }
      if(venue.id==='arcade')drawArcade(sx,sy,isWinter,isDusk,behindHall(p,venue));
    }

    function drawTownFountain(cam) {
      const p = toIso(TOWN_SQUARE.x, TOWN_SQUARE.y, 2);
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) return;
      const r=(x,y,w,h,c)=>px(sx+x,sy+y,w,h,c);
      const oval=(x,y,w,h,c)=>{
        for(let i=-h;i<=h;i++){const a=Math.round(w*Math.sqrt(1-i*i/(h*h)));r(x-a,y+i,a*2+1,1,c)}
      };
      const phase=reducedMotion?0:Math.floor(tick/7);
      oval(3,5,47,18,'#39273756');
      for(const [y,w,h,col] of [[3,43,17,INK],[2,42,16,'#675969'],[-2,41,16,'#9c8e83'],[-6,43,16,INK],[-7,42,15,'#f3d49b'],[-7,37,13,'#604e56'],[-6,35,11,'#266074'],[-5,32,10,'#469aab']])oval(0,y,w,h,col);
      for(let i=0;i<19;i++){
        const x=Math.round(Math.cos(i*.172)*40),y=Math.round(Math.sin(i*.172)*15);
        r(x,y-5,1,8,'#504450');r(x-3,y-7,4,1,'#ffefb8');
        r(i*17%46-24,(i*7+phase)%9-9,5,1,'#95dada');
      }
      for(const [y,w] of [[-12,12],[-31,8]]){
        oval(0,y+6,w+2,4,INK);oval(0,y+5,w+1,3,'#ca9563');
        r(-w+3,y-12,2*w-6,17,'#4b3944');r(-w+5,y-11,w-3,16,'#dbb584');r(-w+6,y-11,2,16,'#ffdf99');
        oval(0,y-10,w+9,6,INK);oval(0,y-11,w+8,5,'#f0ba79');oval(0,y-12,w+6,4,'#4495ab');
        for(const d of [-1,1])for(let j=0;j<15;j++){
          const x=d*(w+5+Math.round(Math.sqrt(j)*1.4));
          r(x,y-11+j,2,2,(phase+j)%5?'#9bdedc':'#fff8db');
          if(j===14)r(x-2,y+3,6,1,'#d0fff3');
        }
      }
      r(-2,-57,5,16,INK);r(-1,-57,3,16,'#ffcb55');
      for(let i=-7;i<=7;i++){const w=7-Math.abs(i);r(-w,-54+i,w*2+1,1,INK);if(w>0)r(1-w,-54+i,2*w-1,1,i<0?'#fff1a3':'#e08832')}
      for(const d of [-1,1])for(let i=0;i<16;i++)r(d*(i+2),-46-Math.round(10*Math.sin(i*.21)),2,2,(i+phase)%4?'#74c9d0':'#ecfbff');
    }

    function drawPixelLantern(tx, ty, cam) {
      const p = toIso(tx, ty, getElev(tx, ty));
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (sx < -20 || sx > VIEW_W + 20 || sy < -24 || sy > VIEW_H + 20) return;
      const isDusk = mood === 'dusk' || mood === 'night';
      if (isDusk) {
        const pulse = (tick % 32 < 16) ? 1 : 0;
        px(sx - 9 - pulse, sy - 22 - pulse, 18 + pulse * 2, 18 + pulse * 2, 'rgba(255,220,120,0.16)');
      }
      const r=(x,y,w,h,c)=>px(sx+x,sy+y,w,h,c);
      r(-8,-2,18,4,'#34212a55');r(-5,-6,11,7,INK);r(-4,-5,8,4,'#846042');
      r(-2,-31,5,27,INK);r(-1,-30,2,25,'#9f673b');r(-3,-11,7,2,'#da9a51');
      r(-7,-38,15,15,INK);r(-5,-36,11,11,'#ef973d');r(-4,-35,8,8,'#ffdf77');
      r(-1,-33,3,5,'#fff9cf');r(-8,-39,17,3,INK);r(-5,-42,11,3,'#49303a');r(-2,-45,5,4,'#c8813b');
      if(calendar.season==='winter'&&!window.AbbeyFrontier?.inCay(tx,ty))r(-6,-42,12,2,'#f5f0dc');
    }

    function coastLight(sign,x,y){
      const r=(a,b,w,h,c)=>px(x+a,y+b,w,h,c);
      const tower=sign.id==='reach',h=tower?69:19;
      const bright=tower?lit===7:lit&(sign.id==='reach-west'?1:2);
      const lens=sign.id==='reach-east'?'#56dfad':'#ffc361';
      r(-16,-2,35,5,'#24213655');
      for(let j=0;j<h;j++){
        const w=tower?15-Math.floor(j/12):7,red=tower&&Math.floor(j/14)%2;
        r(-w,-j,2*w+1,1,INK);r(1-w,-j,2*w-1,1,red?'#963e38':'#947e78');
        r(2-w,-j,w+1,1,red?'#da5940':'#fae1ac');r(3-w,-j,2,1,red?'#f48b51':'#ffefce');
      }
      if(tower){
        for(const j of [22,44,61]){r(-4,-j,6,9,INK);r(-3,-j+1,3,5,'#ffcd71')}
        r(-7,-14,14,15,INK);r(-5,-12,10,13,'#734237');r(1,-7,2,2,lens);
        r(-18,-h-8,37,2,INK);for(let i=-18;i<19;i+=6)r(i,-h-8,1,9,INK);
      }
      r(-16,-h,33,4,INK);r(-15,-h+1,31,1,'#c07849');r(-10,-h-19,21,19,INK);
      r(-8,-h-17,17,15,bright?lens:'#334d64');r(-6,-h-16,3,12,bright?'#fff9bd':lens);
      for(let j=0;j<10;j++){r(j-13,-h-19-j,27-j*2,1,INK);r(j-11,-h-19-j,20-j*2,1,'#b45538')}
      r(-1,-h-35,3,8,INK);r(-1,-h-36,8,3,lens);
      if(bright)for(let j=1;j<=4;j++)r(-9-j*4,-h-19-j*3,19+j*8,17+j*6,lens+'18');
    }

    function drawPixelSign(sign, cam) {
      const p = toIso(sign.tx, sign.ty, getElev(sign.tx, sign.ty));
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (sx < -24 || sx > VIEW_W + 24 || sy < -28 || sy > VIEW_H + 110) return;
      if(sign.id.startsWith('reach'))return coastLight(sign,sx,sy);
      if (sign.kind === 'wall') {
        px(sx - 9, sy - 18, 18, 12, INK);
        px(sx - 8, sy - 17, 16, 10, '#8f623d');
        px(sx - 6, sy - 15, 5, 6, '#f2e8d5');
        px(sx + 1, sy - 15, 5, 4, '#f5d26b');
        px(sx - 6, sy - 6, 2, 6, '#4f321c');
        px(sx + 4, sy - 6, 2, 6, '#4f321c');
      } else if (sign.kind === 'guestbook') {
        px(sx - 4, sy - 10, 8, 10, INK);
        px(sx - 3, sy - 9, 6, 8, '#7a4d2c');
        px(sx - 5, sy - 12, 10, 4, '#f2e8d5');
      } else {
        px(sx - 1, sy - 10, 2, 10, '#5a3820');
        px(sx - 6, sy - 14, 12, 5, INK);
        px(sx - 5, sy - 13, 10, 3, '#c99359');
      }
    }

    function drawStewardPlacement(pl, cam) {
      const a = getAtlas();
      const p = toIso(pl.tx, pl.ty, getElev(pl.tx, pl.ty));
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (sx < -48 || sx > VIEW_W + 48 || sy < -54 || sy > VIEW_H + 48) return;

      if ((pl.kind === 'oak' || pl.kind === 'apple' || pl.kind === 'pine') && a?.trees[pl.kind]) {
        const img = a.trees[pl.kind];
        ctx.drawImage(img, sx - Math.floor(img.width / 2), sy - img.height + 4);
      } else if (pl.kind === 'lantern') {
        drawPixelLantern(pl.tx, pl.ty, cam);
      } else if (pl.kind === 'flower') {
        px(sx - 4, sy - 2, 2, 2, '#f5d26b');
        px(sx + 2, sy, 2, 2, '#e0663b');
        px(sx, sy - 3, 2, 2, '#fff5e0');
      } else if (pl.kind === 'bench') {
        px(sx - 8, sy - 6, 16, 6, INK);
        px(sx - 7, sy - 5, 14, 4, '#8f5d38');
        px(sx - 7, sy - 2, 14, 2, '#5e3b20');
      } else if (pl.kind === 'campfire') {
        const f = (tick % 16 < 8) ? 1 : 0;
        px(sx - 7, sy - 4, 14, 6, 'rgba(255,190,80,0.22)');
        px(sx - 5, sy - 2, 10, 4, '#595249');
        px(sx - 3, sy - 6 - f, 6, 5 + f, '#e0663b');
        px(sx - 1, sy - 4 - f, 2, 3 + f, '#ffe48f');
      } else if (pl.kind === 'fence') {
        px(sx - 8, sy - 8, 16, 7, INK);
        px(sx - 7, sy - 7, 14, 5, '#8f5d38');
      } else if (pl.kind === 'gazebo') {
        px(sx - 12, sy - 2, 24, 5, '#c7bba6');
        px(sx - 10, sy - 16, 2, 14, '#ebe0cc');
        px(sx + 8, sy - 16, 2, 14, '#ebe0cc');
        drawPixelIsoRoof(sx, sy - 26, 14, 10, '#4d7849', '#3b5e38', '#355732', '#264024', calendar.season === 'winter');
      } else if (pl.kind === 'cabin') {
        drawPixelIsoWall(sx - 16, sy - 22, 16, 14, 1, '#a66e44', '#855532', '#bf8558', '#3d2614', false);
        drawPixelIsoWall(sx, sy - 14, 16, 14, -1, '#7d502e', '#5e3a20', '#94623c', '#29180c', false);
        drawPixelIsoRoof(sx, sy - 33, 18, 11, '#5e3a24', '#472a19', '#422616', '#2e190d', calendar.season === 'winter');
        px(sx - 9, sy - 10, 4, 6, '#ffd770');
      }
    }

    function drawSteward(cam) {
      const a = getAtlas();
      if (!a) return;
      const p = toIso(player.tx-.5, player.ty-.5, sampleElev(player.tx, player.ty));
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (mood === 'dusk' || mood === 'night') {
        px(sx - 14, sy - 22, 28, 24, 'rgba(255,220,120,0.12)');
      }
      px(sx-12,sy-3,24,5,'#2c182957');px(sx-8,sy-4,16,7,'#341d2a42');
      const avatar=npcs.find(n=>n.resident.id===controlledResident);
      if(avatar){
        const sheet=spriteCache.get(avatar.animationPath),img=spriteCache.get(avatar.visualPath);
        if(!reducedMotion&&sheet?.complete&&sheet.naturalWidth===384&&sheet.naturalHeight===144){
          const row=player.moving&&player.dir==='right'?1:player.moving&&player.dir==='left'?2:0;
          const col=Math.floor((row?player.walkTick:tick)/(row?5:11))%(row?8:6);
          ctx.drawImage(sheet,col*48,row*48,48,48,sx-24,sy-46,48,48);return;
        }
        if(img?.complete&&img.naturalWidth>0){ctx.drawImage(img,sx-20,sy-38,40,40);return;}
      }
      const frameIdx = player.moving ? (1 + (Math.floor(player.walkTick / 6) % 2)) : 0;
      const spr = a.steward[player.dir][frameIdx];
      ctx.drawImage(spr, sx - 10, sy - 24);
    }

    // Atlas contract: 3 rows, each 48px tall, with 6 idle/8 right/8 left frames.
    // Horizontal screen direction follows the isometric projection, not raw tile X.
    function npcAnimationCell(npc, frameTick) {
      const dx = npc.targetTx - npc.tx;
      const dy = npc.targetTy - npc.ty;
      const moving = Math.hypot(dx, dy) > 0.15 &&
        (npc.life ? npc.state === 'moving' : npc.wait <= 0);
      const row = moving ? (dx - dy >= 0 ? 1 : 2) : 0;
      const count = row === 0 ? 6 : 8;
      const stride = row === 0 ? 11 : 5;
      return {row, column: Math.floor((frameTick + npc.bob) / stride) % count};
    }

    function hasExtendedAnimation(npc){
      return !reducedMotion && Boolean(npc?.motion && window.AbbeyResidentAnimation?.ready(spriteCache.get(npc.extendedPath)));
    }

    function drawNpc(npc, cam) {
      const p = toIso(npc.tx-.5, npc.ty-.5, sampleElev(npc.tx, npc.ty));
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (sx < -36 || sx > VIEW_W + 36 || sy < -42 || sy > VIEW_H + 36) return;
      const bob = (!reducedMotion && (npc.bob % 44 < 22)) ? 0 : -1;
      px(sx - 7, sy - 1, 14, 3, 'rgba(14,10,16,0.4)');
      const img = spriteCache.get(npc.visualPath);
      const animation = npc.animationPath && spriteCache.get(npc.animationPath);
      if(hasExtendedAnimation(npc)){
        const extended=spriteCache.get(npc.extendedPath),cell=npc.motion.cell;
        ctx.drawImage(extended,cell.column*48,cell.row*48,48,48,sx-24,sy-46,48,48);
      } else if (!reducedMotion && animation?.complete && animation.naturalWidth === 384 && animation.naturalHeight === 144) {
        const cell = npcAnimationCell(npc, tick);
        ctx.drawImage(animation, cell.column * 48, cell.row * 48, 48, 48, sx - 24, sy - 46, 48, 48);
      } else if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, sx - 20, sy - 38 + bob, 40, 40);
      } else {
        px(sx - 5, sy - 14, 10, 14, '#c69c46');
      }
      if (npc.life && npc.currentActivity && npc.state === 'dwell') {
        const icon = EMOTE_ICONS[npc.currentActivity] || '*';
        px(sx + 8, sy - 30 + bob, 9, 9, INK);
        px(sx + 9, sy - 29 + bob, 7, 7, '#f7ecd5');
        ctx.font = 'bold 7px monospace';
        ctx.fillStyle = INK;
        ctx.fillText(icon, sx + 10, sy - 23 + bob);
      }
      if (Math.hypot(player.tx - npc.tx, player.ty - npc.ty) < 10) {
        drawPixelLabel(sx, sy - 38, npc.resident.name);
      }
    }

    function frontierMapOrigin() {
      return {tx:Math.floor(player.tx/8)*8-48, ty:Math.floor(player.ty/8)*8-36};
    }
    function drawMinimap() {
      const { x, y, w, h } = minimapRect;
      px(x - 2, y - 2, w + 4, h + 4, INK);
      px(x - 1, y - 1, w + 2, h + 2, '#c69c46');
      if (frontier && !inHub(Math.floor(player.tx),Math.floor(player.ty))) {
        const origin=frontierMapOrigin();
        for(let my=0;my<18;my++) for(let mx=0;mx<24;mx++) {
          const tile=getTile(origin.tx+mx*4+2,origin.ty+my*4+2);
          const color=['#183a56','#2e6686','#d8c7a5','#548848','#669854','#365e36','#c2af85'][tile] || '#548848';
          px(x+mx*4,y+my*4,4,4,color);
        }
        for(const lm of [...(window.AbbeyFrontier.LANDMARKS||[]),...(window.AbbeyFrontier.CAY_LANDMARKS||[]),...(window.AbbeyFrontier.REACH||[])]){const mx=lm.tx-origin.tx,my=lm.ty-origin.ty;if(mx>=2&&mx<w-2&&my>=2&&my<h-2){px(x+mx-2,y+my-2,4,4,INK);px(x+mx-1,y+my-1,2,2,'#f5d26b');}}
        const pxm=x+player.tx-origin.tx,pym=y+player.ty-origin.ty;
        px(pxm-2,pym-2,4,4,INK);px(pxm-1,pym-1,2,2,'#ffffff');
        return;
      }
      ctx.drawImage(minimapCanvas, x, y, w, h);

      px(x + (TOWN_SQUARE.x / WORLD_W) * w - 1, y + (TOWN_SQUARE.y / WORLD_H) * h - 1, 3, 3, '#fff6e0');
      for (const est of estates) {
        px(x + (est.tx / WORLD_W) * w - 1, y + (est.ty / WORLD_H) * h - 1, 3, 3, est.resident.status === 'active' ? '#f5d26b' : '#b8ad99');
      }
      for (const npc of npcs) {
        if (!npc.life) continue;
        px(x + (npc.tx / WORLD_W) * w - 1, y + (npc.ty / WORLD_H) * h - 1, 2, 2, '#ed8048');
      }
      const pxm = x + (player.tx / WORLD_W) * w;
      const pym = y + (player.ty / WORLD_H) * h;
      px(pxm - 2, pym - 2, 4, 4, INK);
      px(pxm - 1, pym - 1, 2, 2, (tick % 30 < 15) ? '#ffffff' : '#7ae88a');
    }

    function renderFrame() {
      ctx.imageSmoothingEnabled = false;
      const a = getAtlas();
      px(0, 0, VIEW_W, VIEW_H, mood === 'night' ? '#0e1b2c' : mood === 'dusk' ? '#193552' : '#215375');

      const cam = getCamera();
      const centerTx = Math.floor(player.tx);
      const centerTy = Math.floor(player.ty);
      const rad = 20;

      const minTx = Math.max(frontier ? window.AbbeyFrontier.MIN : 0, centerTx - rad);
      const maxTx = Math.min(frontier ? window.AbbeyFrontier.MAX : WORLD_W - 1, centerTx + rad);
      const minTy = Math.max(frontier ? window.AbbeyFrontier.MIN : 0, centerTy - rad);
      const maxTy = Math.min(frontier ? window.AbbeyFrontier.MAX : WORLD_H - 1, centerTy + rad);

      for (let sum = minTx + minTy; sum <= maxTx + maxTy; sum++) {
        const txStart = Math.max(minTx, sum - maxTy);
        const txEnd = Math.min(maxTx, sum - minTy);
        for (let tx = txStart; tx <= txEnd; tx++) {
          const ty=sum-tx;
          drawIsoTile(tx,ty,cam);
          if(frontierDraftMode&&window.AbbeyFrontier.isBuildCell(tx,ty)){
            const p=toIso(tx,ty,getElev(tx,ty)),x=p.x-cam.x,y=p.y-cam.y;
            px(x-12,y-1,3,2,'#d8ad59');px(x+9,y-1,3,2,'#d8ad59');
            const target=frontierTarget();
            if(target.tx===tx&&target.ty===ty){px(x-2,y-2,4,4,'#fff1ae');}
          }
        }
      }

      const drawables = [];
      drawables.push({ depth: TOWN_SQUARE.x + TOWN_SQUARE.y + 0.5, fn: () => drawTownFountain(cam) });
      if (calendar.holiday === 'Christmas' && a?.trees.christmas) {
        drawables.push({
          depth: TOWN_SQUARE.x - 3 + TOWN_SQUARE.y + 2 + 0.4,
          fn: () => {
            const p = toIso(TOWN_SQUARE.x - 3, TOWN_SQUARE.y + 2, 2);
            ctx.drawImage(a.trees.christmas, p.x - cam.x - 18, p.y - cam.y - 40);
          },
        });
      }
      for (const venue of VILLAGE_VENUES) {
        if (Math.abs(venue.tx - centerTx) <= rad + 6 && Math.abs(venue.ty - centerTy) <= rad + 6) {
          drawables.push({ depth: venue.tx + venue.ty - 0.5, fn: () => drawPixelVenue(venue, cam) });
        }
      }
      if (Math.abs(stewardEstateVisual.tx-centerTx)<=rad+6 && Math.abs(stewardEstateVisual.ty-centerTy)<=rad+6) {
        drawables.push({depth:stewardEstateVisual.tx+stewardEstateVisual.ty-.8,fn:()=>drawPixelHouse(stewardEstateVisual,cam)});
      }
      for (const est of estates) {
        if (Math.abs(est.tx - centerTx) <= rad + 6 && Math.abs(est.ty - centerTy) <= rad + 6) {
          drawables.push({ depth: est.tx + est.ty - 0.8, fn: () => {
            const loc=toIso(est.tx-.5,est.ty-1.5,est.elev);
            const faded=Math.abs(loc.x-cam.x-VIEW_W/2)<64&&loc.y-cam.y>VIEW_H/2+2&&loc.y-cam.y<VIEW_H/2+120;
            if(faded)ctx.globalAlpha=.35;
            drawPixelHouse(est,cam);
            ctx.globalAlpha=1;
          } });
        }
      }
      const localFrontierProps=frontierDraft?.snapshot().placements||[];
      for (const pl of [...(stewardBuilds.placements||[]),...localFrontierProps]) {
        if (Math.abs(pl.tx - centerTx) <= rad + 4 && Math.abs(pl.ty - centerTy) <= rad + 4) {
          drawables.push({ depth: pl.tx + pl.ty + 0.32, fn: () => drawStewardPlacement(pl, cam) });
        }
      }
      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const key = `${tx},${ty}`;
          const frontierKind = !inHub(tx,ty) && frontier?.treeAt(tx,ty,getTile(tx,ty));
          const tr = treeMap.get(key) || (frontierKind ? {tx,ty,kind:frontierKind} : null);
          if (tr && a?.trees[tr.kind]) {
            const img = a.trees[tr.kind];
            drawables.push({
              depth: tx + ty + 0.3,
              fn: () => {
                const p = toIso(tr.tx, tr.ty, getElev(tr.tx, tr.ty));
                const dx=p.x-cam.x-VIEW_W/2,dy=p.y-cam.y-VIEW_H/2;
                if(Math.abs(dx)<img.width/2+4&&dy>-10&&dy<img.height)ctx.globalAlpha=.38;
                ctx.drawImage(img, p.x - cam.x - Math.floor(img.width / 2), p.y - cam.y - img.height + 4);
                ctx.globalAlpha=1;
              },
            });
          }
          if (lanternMap.has(key)) drawables.push({ depth: tx + ty + 0.4, fn: () => drawPixelLantern(tx, ty, cam) });
          const sg = signMap.get(key);
          if (sg) drawables.push({ depth: tx + ty + 0.35, fn: () => drawPixelSign(sg, cam) });
        }
      }
      for (const npc of npcs) {
        if(npc.resident.id===controlledResident)continue;
        if (Math.abs(npc.tx - centerTx) <= rad && Math.abs(npc.ty - centerTy) <= rad) {
          drawables.push({ depth: npc.tx + npc.ty + 0.45, fn: () => drawNpc(npc, cam) });
        }
      }
      drawables.push({ depth: player.tx + player.ty + 0.46, fn: () => drawSteward(cam) });

      drawables.sort((a0, b0) => a0.depth - b0.depth);
      for (const d of drawables) d.fn();

      if (player.target) {
        let end=player.target;
        while(end.next){
          const p=toIso(end.tx-.5,end.ty-.5,sampleElev(end.tx,end.ty));
          px(p.x-cam.x-1,p.y-cam.y-1,3,2,'#fff2bc');
          end=end.next;
        }
        const tp=toIso(end.tx-.5,end.ty-.5,sampleElev(end.tx,end.ty));
        px(tp.x - cam.x - 3, tp.y - cam.y - 1, 6, 2, '#f5d26b');
        px(tp.x - cam.x - 1, tp.y - cam.y - 3, 2, 6, '#f5d26b');
      }

      if (mood === 'dusk' || mood === 'night') {
        for (const f of fireflies) {
          if (Math.abs(f.tx - centerTx) > rad || Math.abs(f.ty - centerTy) > rad) continue;
          const p = toIso(f.tx, f.ty, sampleElev(f.tx, f.ty) + 1.2);
          const fx = p.x + Math.sin(tick * 0.03 + f.phase) * 8 - cam.x;
          const fy = p.y + Math.cos(tick * 0.025 + f.phase) * 6 - cam.y;
          if (fx > 0 && fx < VIEW_W && fy > 0 && fy < VIEW_H) px(fx, fy, 2, 2, '#ffe48f');
        }
      }

      if (!window.AbbeyFrontier?.inCay(player.tx,player.ty) && !reducedMotion && (calendar.season === 'winter' || calendar.season === 'spring' || calendar.season === 'autumn')) {
        const col = calendar.season === 'winter' ? '#f7fbff' : calendar.season === 'spring' ? '#ffc4d6' : '#e88238';
        for (const wp of weatherParticles) {
          wp.x = (wp.x + wp.vx + Math.sin(tick * 0.02 + wp.phase) * 0.25 + VIEW_W) % VIEW_W;
          wp.y = (wp.y + wp.vy) % VIEW_H;
          px(wp.x, wp.y, wp.size, wp.size, col);
        }
      }

      drawMinimap();

      if (tick % 120 === 0) {
        calendar = getCalendarInfo();
        if (moodSetting === 'auto') mood = calendar.clockMood;
      }
      if (hudRegion && tick % 6 === 0) {
        const holidayTag = calendar.holiday ? ` · ${calendar.holiday}` : '';
        const seasonCap = calendar.season.charAt(0).toUpperCase() + calendar.season.slice(1);
        hudRegion.textContent = window.AbbeyFrontier?.inReach(player.tx,player.ty)?getCurrentRegion():window.AbbeyFrontier?.inCay(player.tx,player.ty)?'Tropical · '+getCurrentRegion():`${seasonCap} (${calendar.dateLabel}${holidayTag}) · ${getCurrentRegion()}`;
      }
      const near = getNearestInteractable();
      if (hudPrompt && interactBtn) {
        if(frontierDraftMode){
          const p=frontierTarget();
          hudPrompt.textContent='LOCAL CAMP DRAFT · Gold-marked tiles only · Click to build or walk the aisle';
          interactBtn.textContent='Apply '+frontierTool+' at '+p.tx+', '+p.ty;
          interactBtn.disabled=!window.AbbeyFrontier.isBuildCell(p.tx,p.ty);
        } else if (near) {
          hudPrompt.textContent = `[E / Gamepad A] ${near.label}`;
          interactBtn.textContent = near.label;
          interactBtn.disabled = false;
        } else {
          hudPrompt.textContent = 'WASD / Arrows / Gamepad / Click to explore · Click minimap to fast-travel';
          interactBtn.textContent = 'Explore';
          interactBtn.disabled = true;
        }
      }
    }

    function stepLoop() {
      if (!running) return;
      if(options.inRoom?.()){pollGamepad();requestAnimationFrame(stepLoop);return;}
      tick += 1;
      updateEntities();
      renderFrame();
      requestAnimationFrame(stepLoop);
    }

    return {
      init(worldData, extra = {}) {
        if (extra.townHall) townHallData = extra.townHall;
        if(frontierDraft&&typeof extra.frontierDraftText==='string'){
          const result=frontierDraft.replace(extra.frontierDraftText);
          if(!result.ok)onFrontierDraftNotice('Saved camp draft was invalid and was not loaded: '+result.message);
        }
        if (extra.stewardBuilds && Array.isArray(extra.stewardBuilds.placements)) {
          stewardBuilds = structuredClone(extra.stewardBuilds);
        }
        getAtlas();
        buildTerrain(worldData);
        for (const pl of stewardBuilds.placements || []) {
          if (pl.kind === 'path') setTile(pl.tx, pl.ty, T_ROAD);
        }
        renderFrame();
        if (!running) { running = true; requestAnimationFrame(stepLoop); }
      },
      setMood(nextMood) {
        moodSetting = nextMood;
        calendar = getCalendarInfo();
        mood = moodSetting === 'auto' ? calendar.clockMood : moodSetting;
        getAtlas();
        renderFrame();
      },
      setFrontierDraftMode(enabled){
        frontierDraftMode=Boolean(enabled)&&Boolean(frontierDraft);
        if(frontierDraftMode){closeDialogue();player.target=null;player.pendingAction=null;}
        renderFrame();return frontierDraftMode;
      },
      setFrontierTool(tool){if(tool==='erase'||window.AbbeyFrontierDraft?.KINDS.includes(tool))frontierTool=tool;},
      getFrontierDraft(){return frontierDraft?.snapshot()||null;},
      importFrontierDraft(text){
        if(!frontierDraft||!frontierDraftMode)return {ok:false,message:'Open the local camp draft first.'};
        const result=frontierDraft.replace(text,player);
        if(result.ok){onFrontierDraftChanged(frontierDraft.snapshot());renderFrame();}
        else onFrontierDraftNotice(result.message);
        return result;
      },
      toggleSprint() { sprintToggle = !sprintToggle; return sprintToggle; },
      fastTravelTo,
      getPosition() { return {tx:player.tx,ty:player.ty}; },
      chartLanding(x,y){
        if(!window.AbbeyFrontier.inBounds(x,y)||Math.max(Math.abs(x),Math.abs(y))<500)return null;
        if(!canWalkTile(x+.5,y+.5))return null;
        const tile=getTile(x,y);
        return {tx:x,ty:y,terrain:tile===T_SAND?'Beach':tile===T_FOREST_FLOOR?'Forest':tile===T_MEADOW?'Meadow':'Grassland'};
      },
      sailTo(x,y){
        if(!this.chartLanding(x,y))return false;
        teleportNear(x,y);return true;
      },
      setAvatarPreview(id){controlledResident=npcs.some(n=>n.resident.id===id)?id:null;renderFrame();return controlledResident;},
      restorePosition(position) {
        if (!position || !Number.isFinite(position.tx) || !Number.isFinite(position.ty) ||
            !canWalkTile(position.tx,position.ty)) return false;
        player.tx=position.tx; player.ty=position.ty; player.target=null; player.pendingAction=null;
        renderFrame(); return true;
      },
      resumeRoom(id){
        if(!VILLAGE_VENUES.some(v=>v.id===id)&&!estates.some(e=>e.resident.id===id&&e.resident.status==='active'))return;
        fastTravelTo(id);
        const hit=getNearestInteractable();
        if((hit?.venue?.id||hit?.estate?.resident?.id)===id)triggerInteract(hit);
      },
      roomAvatar(){
        const npc=npcs.find(n=>n.resident.id===controlledResident);
        return npc?{image:spriteCache.get(npc.visualPath),sheet:spriteCache.get(npc.extendedPath),name:npc.resident.name}:{steward:getAtlas().steward,name:'Steward'};
      },
      getEstates() { return estates; },
    };
  }

  window.AbbeyIslandWorld = { createIslandWorld };
})();
