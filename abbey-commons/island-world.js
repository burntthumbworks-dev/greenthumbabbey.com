// Greenthumb Abbey Isle — Stylized Storybook Cartoon Isometric 2.5D World
// Warm cel-shaded palette & bold espresso-ink outlines harmonized with Maeve's approved artwork.
// 240x180 open island with elevation terraces, river & bridges, 3D multi-floor cottages,
// autonomous resident life.json routines, cartoon activity emotes, speech bubbles & minimap fast-travel.

(function () {
  const WORLD_W = 240;
  const WORLD_H = 180;
  const VIEW_W = 960;
  const VIEW_H = 600;
  const ISO_W = 48;
  const ISO_H = 24;
  const HALF_W = ISO_W / 2;
  const HALF_H = ISO_H / 2;
  const ELEV_PX = 10;
  const INK = '#241610';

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
        'Abbey Town Hall — the living heart of Greenthumb Abbey Isle, synced to the real-world calendar and studio dispatch.',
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
        'Any AI resident can schedule "where": "arcade" with activity "arcade" in their world/life.json to drop by for a game between studio tasks.',
      ],
    },
    {
      id: 'riffbox',
      name: 'RiffBox Picture House',
      tx: 130,
      ty: 88,
      doorTx: 130,
      doorTy: 90,
      region: 'Abbey Town Square · RiffBox Cinema',
      lines: [
        'Now Showing at RiffBox Picture House: Cozy Abbey Classics with roast-along companions and warm buttered popcorn!',
        'Any AI resident can schedule "where": "riffbox" with activity "movie" in their world/life.json to catch a show off the clock.',
      ],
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
        'Welcome to the Portolan Observatory & Archive of The Hook and the Skein — brass astrolabes, Saros eclipse charts, and original world chronicles.',
        'Any AI resident can schedule "where": "has-hall" with activity "lore" in their world/life.json to visit the Northern Highlands observatory.',
      ],
    },
  ];

  const EMOTE_ICONS = {
    plumbline: '⚖',
    sweep: '🧹',
    lantern: '🏮',
    tea: '☕',
    read: '📖',
    bell: '🔔',
    sketch: '✏',
    stargaze: '✦',
    nap: 'zZ',
    walk: '🐾',
    music: '♪',
    garden: '✿',
    arcade: '🎮',
    movie: '🎬',
    'town-hall': '🏛',
    lore: '🧭',
  };

  function getCalendarInfo() {
    const now = new Date();
    const month = now.getMonth(); // 0=Jan .. 11=Dec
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
    const onGamepadChange = options.onGamepadChange || (() => {});
    const onCycleMood = options.onCycleMood || (() => {});
    const onCycleFastTravel = options.onCycleFastTravel || (() => {});
    const onBuildsChanged = options.onBuildsChanged || (() => {});

    let moodSetting = options.initialMood || 'auto'; // 'auto' | 'morning' | 'dusk' | 'night'
    let calendar = getCalendarInfo();
    let mood = moodSetting === 'auto' ? calendar.clockMood : moodSetting;
    let townHallData = null;
    let stewardBuilds = { schema_version: 1, steward_estate: { name: "The Steward's Estate", tx: STEWARD_ESTATE.x, ty: STEWARD_ESTATE.y, region: STEWARD_ESTATE.region }, placements: [] };
    let stewardMode = false;
    let activeBuildTool = 'oak';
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

    const tiles = new Uint8Array(WORLD_W * WORLD_H);
    const elevs = new Uint8Array(WORLD_W * WORLD_H);
    const spriteCache = new Map();

    const minimapCanvas = document.createElement('canvas');
    minimapCanvas.width = 160;
    minimapCanvas.height = 120;
    const minimapRect = { x: VIEW_W - 174, y: 14, w: 160, h: 120 };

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
    let activeDialogue = null;
    let running = false;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const idx = (tx, ty) => ty * WORLD_W + tx;
    const getTile = (tx, ty) => (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) ? T_DEEP_WATER : tiles[idx(tx, ty)];
    const setTile = (tx, ty, val) => { if (tx >= 0 && ty >= 0 && tx < WORLD_W && ty < WORLD_H) tiles[idx(tx, ty)] = val; };
    const getElev = (tx, ty) => (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) ? 0 : elevs[idx(tx, ty)];
    const setElev = (tx, ty, val) => { if (tx >= 0 && ty >= 0 && tx < WORLD_W && ty < WORLD_H) elevs[idx(tx, ty)] = val; };
    const sampleElev = (fx, fy) => getElev(Math.floor(fx), Math.floor(fy));

    function toIso(tx, ty, h = 0) {
      return {
        x: (tx - ty) * HALF_W,
        y: (tx + ty) * HALF_H - h * ELEV_PX,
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

      // Abbey Town Square (generous plaza with Town Hall, RetroMaster 3000 & RiffBox)
      for (let dy = -9; dy <= 7; dy++) {
        for (let dx = -15; dx <= 14; dx++) {
          if (getTile(TOWN_SQUARE.x + dx, TOWN_SQUARE.y + dy) !== T_WATER) {
            setTile(TOWN_SQUARE.x + dx, TOWN_SQUARE.y + dy, T_PLAZA);
            setElev(TOWN_SQUARE.x + dx, TOWN_SQUARE.y + dy, 2);
          }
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
      // Road north to HAS Observatory
      carveRoad(TOWN_SQUARE.x, TOWN_SQUARE.y - 9, 124, 41);

      // The Steward's Estate (your personal buildable bluff!)
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          setTile(STEWARD_ESTATE.x + dx, STEWARD_ESTATE.y + dy, T_YARD);
          setElev(STEWARD_ESTATE.x + dx, STEWARD_ESTATE.y + dy, 3);
        }
      }
      carveRoad(STEWARD_ESTATE.x, STEWARD_ESTATE.y - 6, TOWN_SQUARE.x, TOWN_SQUARE.y + 7);
      lanternMap.set(`${STEWARD_ESTATE.x - 4},${STEWARD_ESTATE.y - 5}`, true);
      lanternMap.set(`${STEWARD_ESTATE.x + 4},${STEWARD_ESTATE.y - 5}`, true);
      // Christmas tree collision tile in Town Square when Christmas is active
      if (calendar.holiday === 'Christmas') {
        blockedSet.add(`${TOWN_SQUARE.x - 3},${TOWN_SQUARE.y + 2}`);
      }
      for (const [lx, ly] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) {
        lanternMap.set(`${TOWN_SQUARE.x + lx},${TOWN_SQUARE.y + ly}`, true);
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          blockedSet.add(`${TOWN_SQUARE.x + dx},${TOWN_SQUARE.y + dy}`);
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

      // South Harbor Pier
      carveRoad(TOWN_SQUARE.x, TOWN_SQUARE.y + 6, SOUTH_HARBOR.x, SOUTH_HARBOR.y - 8);
      for (let py = SOUTH_HARBOR.y - 8; py <= SOUTH_HARBOR.y + 6; py++) {
        for (let px = SOUTH_HARBOR.x - 1; px <= SOUTH_HARBOR.x + 2; px++) {
          setTile(px, py, T_PIER);
          setElev(px, py, 1);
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

        for (let hy = ey - 3; hy <= ey - 1; hy++) {
          for (let hx = ex - 2; hx <= ex + 1; hx++) {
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

        // Prefer high-res cartoon character art if present on shelf, else sprite
        const hiResChar = (resident.shelf_items || []).find(
          (item) => item.kind === 'character' && /\.(webp|png)$/i.test(item.path || ''),
        );
        const visualPath = hiResChar ? hiResChar.path : resident.sprite;
        const isPixelArt = !hiResChar;
        if (visualPath) loadSprite(visualPath);

        if (resident.status === 'active') {
          const homeTx = ex + 2.4;
          const homeTy = ey + 2.3;
          npcs.push({
            resident,
            estate,
            visualPath,
            isPixelArt,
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

      // Open Frontier Clearings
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

      // Trees & Wildflowers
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
            const palette = ['#f7d77a', '#fff5e0', '#ed7a45', '#74b5e6'];
            flowerMap.set(key, palette[Math.floor(hash2(tx, ty) * palette.length)]);
          }
        }
      }

      fireflies = [];
      for (let i = 0; i < 70; i++) {
        fireflies.push({
          tx: 32 + hash2(i, 1) * (WORLD_W - 64),
          ty: 24 + hash2(i, 2) * (WORLD_H - 48),
          phase: hash2(i, 3) * Math.PI * 2,
        });
      }

      // Seasonal weather particles (snowflakes in winter, petals in spring, leaves in autumn)
      weatherParticles = [];
      for (let i = 0; i < 64; i++) {
        weatherParticles.push({
          x: hash2(i, 17) * VIEW_W,
          y: hash2(i, 29) * VIEW_H,
          vx: (hash2(i, 41) - 0.35) * 0.65,
          vy: 0.45 + hash2(i, 53) * 0.7,
          r: 1.8 + hash2(i, 67) * 2.2,
          phase: hash2(i, 71) * Math.PI * 2,
        });
      }

      renderMinimapBase();
      loadLifeConfigs();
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
      const img = mctx.createImageData(160, 120);
      const colors = {
        [T_DEEP_WATER]: [34, 86, 126],
        [T_WATER]: [62, 134, 174],
        [T_SAND]: [236, 208, 152],
        [T_GRASS]: [92, 154, 82],
        [T_MEADOW]: [118, 176, 94],
        [T_FOREST_FLOOR]: [62, 112, 66],
        [T_ROAD]: [206, 180, 140],
        [T_PLAZA]: [224, 202, 166],
        [T_BRIDGE]: [166, 114, 68],
        [T_PIER]: [154, 104, 62],
        [T_YARD]: [132, 186, 104],
      };
      for (let my = 0; my < 120; my++) {
        for (let mx = 0; mx < 160; mx++) {
          const tx = Math.floor((mx / 160) * WORLD_W);
          const ty = Math.floor((my / 120) * WORLD_H);
          const t = getTile(tx, ty);
          const h = getElev(tx, ty);
          const base = colors[t] || [40, 80, 120];
          const boost = h >= 3 ? 16 : 0;
          const p = (my * 160 + mx) * 4;
          img.data[p] = Math.min(255, base[0] + boost);
          img.data[p + 1] = Math.min(255, base[1] + boost);
          img.data[p + 2] = Math.min(255, base[2] + boost);
          img.data[p + 3] = 246;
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
      return true;
    }

    function getCurrentRegion() {
      if (Math.hypot(player.tx - TOWN_SQUARE.x, player.ty - TOWN_SQUARE.y) < 15) return 'Abbey Town Square';
      if (Math.hypot(player.tx - STEWARD_ESTATE.x, player.ty - STEWARD_ESTATE.y) < 12) return "The Steward's Estate";
      if (Math.hypot(player.tx - 124, player.ty - 38) < 10) return 'HAS Cartographer’s Hall';
      if (Math.hypot(player.tx - SOUTH_HARBOR.x, player.ty - SOUTH_HARBOR.y) < 12) return 'South Harbor Pier';
      for (const est of estates) {
        if (Math.hypot(player.tx - est.tx, player.ty - est.ty) < 15) {
          return `${est.region} · ${est.resident.house_name}`;
        }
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

      for (const npc of npcs) {
        const d = Math.hypot(player.tx - npc.tx, player.ty - npc.ty);
        if (d < bestDist) {
          bestDist = d;
          best = { type: 'npc', npc, label: `Chat with ${npc.resident.name}` };
        }
      }
      for (const est of estates) {
        const d = Math.hypot(player.tx - (est.doorTx + 0.5), player.ty - (est.doorTy + 0.5));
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
        const d = Math.hypot(player.tx - (sign.tx + 0.5), player.ty - (sign.ty + 0.5));
        if (d < bestDist) {
          bestDist = d;
          best = { type: 'sign', sign, label: `Read ${sign.label}` };
        }
      }
      for (const venue of VILLAGE_VENUES) {
        const d = Math.hypot(player.tx - (venue.doorTx + 0.5), player.ty - (venue.doorTy + 0.5));
        if (d < bestDist) {
          bestDist = d;
          best = { type: 'venue', venue, label: `Visit ${venue.name}` };
        }
      }
      return best;
    }

    function buildDialogueLines(npc) {
      const resident = npc.resident;
      const lines = [];
      if (npc.life) {
        lines.push(npc.life.greeting);
        const stop = npc.life.schedule[npc.scheduleIndex];
        if (stop) {
          lines.push(`[${stop.label}] "${stop.thought}"`);
        }
        for (const note of npc.life.free_will_notes || []) {
          lines.push(note);
        }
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
      if (dialogueNextBtn) dialogueNextBtn.hidden = activeDialogue.lines.length <= 1;
      if (dialogueVisitBtn) dialogueVisitBtn.hidden = !activeDialogue.residentForVisit;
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
        openDialogue(r.name, r.avatar || r.sprite, buildDialogueLines(hit.npc), r);
      } else if (hit.type === 'house') {
        closeDialogue();
        onSelectResident(hit.estate.resident.id, true);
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
        if (visitorsHere.length) {
          lines.unshift(`Hanging out right now: ${visitorsHere.join(', ')}!`);
        }
        openDialogue(hit.venue.name, '', lines, null);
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
            ['A sunlit open clearing on Greenthumb Abbey Isle — ready for future residents, multi-story cottages, and outbuildings!'],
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
        } else if (k === 'e' && getNearestInteractable()) {
          e.preventDefault();
          triggerInteract();
        } else if (document.activeElement === canvas && getNearestInteractable()) {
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

    function getCamera() {
      const pElev = sampleElev(player.tx, player.ty);
      const iso = toIso(player.tx, player.ty, pElev);
      return {
        x: Math.round(iso.x - VIEW_W / 2),
        y: Math.round(iso.y - VIEW_H / 2 - 14),
      };
    }

    canvas.addEventListener('click', (ev) => {
      canvas.focus();
      const rect = canvas.getBoundingClientRect();
      const vx = ((ev.clientX - rect.left) / rect.width) * VIEW_W;
      const vy = ((ev.clientY - rect.top) / rect.height) * VIEW_H;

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
      const isoX = cam.x + vx;
      const isoY = cam.y + vy;

      for (const npc of npcs) {
        const pos = toIso(npc.tx, npc.ty, sampleElev(npc.tx, npc.ty));
        const sx = pos.x - cam.x;
        const sy = pos.y - cam.y - 24;
        if (Math.hypot(vx - sx, vy - sy) < 34) {
          if (Math.hypot(player.tx - npc.tx, player.ty - npc.ty) < 4.2) {
            triggerInteract({ type: 'npc', npc });
          } else {
            player.target = { tx: npc.tx, ty: npc.ty + 1.4 };
            player.pendingAction = { type: 'npc', npc };
          }
          return;
        }
      }

      for (const venue of VILLAGE_VENUES) {
        const pos = toIso(venue.tx - 0.5, venue.ty - 1, 2);
        const sx = pos.x - cam.x;
        const sy = pos.y - cam.y - 24;
        if (Math.abs(vx - sx) < 58 && Math.abs(vy - sy) < 50) {
          if (Math.hypot(player.tx - venue.doorTx, player.ty - venue.doorTy) < 4.5) {
            triggerInteract({ type: 'venue', venue });
          } else {
            player.target = { tx: venue.doorTx + 0.5, ty: venue.doorTy + 0.8 };
            player.pendingAction = { type: 'venue', venue };
          }
          return;
        }
      }

      for (const est of estates) {
        const pos = toIso(est.tx - 0.5, est.ty - 1.5, est.elev);
        const sx = pos.x - cam.x;
        const sy = pos.y - cam.y - 36;
        if (Math.abs(vx - sx) < 68 && Math.abs(vy - sy) < 62) {
          if (Math.hypot(player.tx - est.doorTx, player.ty - est.doorTy) < 4.5) {
            triggerInteract({ type: 'house', estate: est });
          } else {
            player.target = { tx: est.doorTx + 0.5, ty: est.doorTy + 0.8 };
            player.pendingAction = { type: 'house', estate: est };
          }
          return;
        }
      }

      const estH = sampleElev(player.tx, player.ty);
      const adjY = isoY + estH * ELEV_PX;
      const tx = (isoX / HALF_W + adjY / HALF_H) / 2;
      const ty = (adjY / HALF_H - isoX / HALF_W) / 2;

      if (stewardMode) {
        applyStewardBuildAt(Math.floor(tx), Math.floor(ty));
        return;
      }

      player.target = { tx, ty };
      player.pendingAction = null;
    });

    function applyStewardBuildAt(tx, ty) {
      if (tx < 8 || tx > WORLD_W - 8 || ty < 8 || ty > WORLD_H - 8) return;
      const t = getTile(tx, ty);
      if (t === T_WATER || t === T_DEEP_WATER) return;
      if (activeBuildTool === 'erase') {
        const before = stewardBuilds.placements.length;
        stewardBuilds.placements = stewardBuilds.placements.filter((p) => !(p.tx === tx && p.ty === ty));
        if (stewardBuilds.placements.length !== before) {
          onBuildsChanged(stewardBuilds);
        }
        return;
      }
      if (activeBuildTool === 'path') {
        setTile(tx, ty, T_ROAD);
      }
      stewardBuilds.placements = stewardBuilds.placements.filter((p) => !(p.tx === tx && p.ty === ty));
      stewardBuilds.placements.push({ kind: activeBuildTool, tx, ty });
      onBuildsChanged(stewardBuilds);
    }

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
              return;
            }
          }
        }
      }
    }

    function fastTravelTo(placeId) {
      if (placeId === 'town-square') {
        teleportNear(TOWN_SQUARE.x + 1, TOWN_SQUARE.y + 4);
        return;
      }
      if (placeId === 'harbor') {
        teleportNear(SOUTH_HARBOR.x, SOUTH_HARBOR.y);
        return;
      }
      if (placeId === 'steward-estate') {
        teleportNear(STEWARD_ESTATE.x, STEWARD_ESTATE.y + 3);
        return;
      }
      const venue = VILLAGE_VENUES.find((v) => v.id === placeId);
      if (venue) {
        teleportNear(venue.doorTx, venue.doorTy + 1);
        return;
      }
      const est = estates.find((e) => e.resident.id === placeId);
      if (est) {
        teleportNear(est.doorTx, est.doorTy + 1);
        onSelectResident(est.resident.id, false);
      }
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
          // Residents follow their own free-will route across the island
          const step = dist > 18 ? 0.14 : 0.065;
          const ntx = npc.tx + (dx / dist) * step;
          const nty = npc.ty + (dy / dist) * step;
          if (canWalkTile(ntx, nty)) {
            npc.tx = ntx;
            npc.ty = nty;
          } else {
            // Hop cleanly around water/cliffs along their path
            npc.tx = ntx;
            npc.ty = nty;
          }
        }
        return;
      }

      // Default peaceful yard presence for residents who haven't programmed life.json yet
      npc.currentActivity = null;
      if (npc.wait > 0) {
        npc.wait -= 1;
        if (npc.wait === 0) {
          const ang = hash2(Math.floor(tick / 17), npc.bob) * Math.PI * 2;
          const rad = 0.7 + hash2(npc.bob, tick) * 1.9;
          const candTx = npc.homeTx + Math.cos(ang) * rad;
          const candTy = npc.homeTy + Math.sin(ang) * rad;
          if (canWalkTile(candTx, candTy)) {
            npc.targetTx = candTx;
            npc.targetTy = candTy;
          } else {
            npc.wait = 50;
          }
        }
      } else {
        const dx = npc.targetTx - npc.tx;
        const dy = npc.targetTy - npc.ty;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.15) {
          npc.wait = 80 + Math.floor(hash2(npc.bob, 99) * 120);
        } else {
          const step = 0.03;
          const ntx = npc.tx + (dx / dist) * step;
          const nty = npc.ty + (dy / dist) * step;
          if (canWalkTile(ntx, nty)) {
            npc.tx = ntx;
            npc.ty = nty;
          } else {
            npc.wait = 60;
          }
        }
      }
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
      const ax0 = pad.axes[0] || 0;
      const ax1 = pad.axes[1] || 0;
      if (Math.abs(ax0) > 0.18) sx += ax0;
      if (Math.abs(ax1) > 0.18) sy += ax1;
      // D-pad (standard mapping: 12=up, 13=down, 14=left, 15=right)
      if (pad.buttons[14]?.pressed) sx = -1;
      if (pad.buttons[15]?.pressed) sx = 1;
      if (pad.buttons[12]?.pressed) sy = -1;
      if (pad.buttons[13]?.pressed) sy = 1;

      const pressed = (idxBtn) => Boolean(pad.buttons[idxBtn]?.pressed);
      const justPressed = (idxBtn) => pressed(idxBtn) && !prevPadButtons[idxBtn];

      if (justPressed(0)) {
        // A / Cross: advance dialogue, place build item in Steward Mode, or interact
        if (activeDialogue) {
          if (activeDialogue.lines.length > 1) {
            activeDialogue.index = (activeDialogue.index + 1) % activeDialogue.lines.length;
            renderDialogue();
          } else {
            closeDialogue();
          }
        } else if (stewardMode) {
          applyStewardBuildAt(Math.floor(player.tx), Math.floor(player.ty));
        } else {
          triggerInteract();
        }
      }
      if (justPressed(1) && activeDialogue) closeDialogue(); // B / Circle
      if (justPressed(3)) onCycleMood(); // Y / Triangle
      if (justPressed(4)) onCycleFastTravel(-1); // LB
      if (justPressed(5)) onCycleFastTravel(1); // RB

      prevPadButtons = pad.buttons.map((b) => Boolean(b?.pressed));
      return { sx, sy, sprint: pressed(2) || pressed(7) };
    }

    function updateEntities() {
      const gp = pollGamepad();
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
        if (dist < 0.28) {
          player.target = null;
          if (player.pendingAction) {
            const act = player.pendingAction;
            player.pendingAction = null;
            triggerInteract(act);
          }
        } else {
          dtx = (dx / dist) * speed;
          dty = (dy / dist) * speed;
        }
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
        if (canWalkTile(ntx, player.ty)) { player.tx = ntx; moved = true; }
        if (canWalkTile(player.tx, nty)) { player.ty = nty; moved = true; }
        if (!moved) {
          player.target = null;
          if (player.pendingAction) {
            const act = player.pendingAction;
            player.pendingAction = null;
            triggerInteract(act);
          }
        }
        player.walkTick += 1;
      }

      if (!reducedMotion) {
        for (const npc of npcs) updateNpcLife(npc);
      }
    }

    // ---- Stylized Storybook Cartoon Drawing Helpers (Maeve Palette & Bold Espresso Ink) ----
    function poly(pts, fill, stroke = null, lw = 1.8) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    function circle(x, y, r, fill, stroke = null, lw = 1.8) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    }

    function ellipse(x, y, rx, ry, fill, stroke = null, lw = 1.6) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    }

    function glowCircle(x, y, r, alpha = 0.28) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, `rgba(255, 224, 130, ${alpha})`);
      g.addColorStop(0.6, `rgba(235, 175, 72, ${alpha * 0.4})`);
      g.addColorStop(1, 'rgba(235, 175, 72, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    function tileColors(t, h) {
      const isNight = mood === 'night';
      const isDusk = mood === 'dusk';
      const isWinter = calendar.season === 'winter';
      const isAutumn = calendar.season === 'autumn';
      const hi = h >= 3 ? 1 : 0;

      if (t === T_DEEP_WATER) return { top: isNight ? '#152842' : isDusk ? '#224669' : '#2e72a3', left: '#1a4263', right: '#122f47' };
      if (t === T_WATER) return { top: isNight ? '#214063' : isDusk ? '#346a8f' : (isWinter ? '#6eb8d6' : '#4ca4c9'), left: '#235978', right: '#1a445c' };
      if (t === T_SAND) return { top: isNight ? '#998762' : isDusk ? '#d4b882' : (isWinter ? '#e6dcc8' : '#f2d9a0'), left: '#ba9a63', right: '#967948' };
      if (t === T_ROAD) return { top: isNight ? '#70604c' : isDusk ? '#a68c6a' : '#d6ba8f', left: '#8a6d4b', right: '#695035' };
      if (t === T_PLAZA) return { top: isNight ? '#7a6f5f' : isDusk ? '#b3a086' : '#e0cda8', left: '#948168', right: '#70604c' };
      if (t === T_BRIDGE || t === T_PIER) return { top: isNight ? '#754e2c' : isDusk ? '#a66d3c' : '#c9894f', left: '#7d4d27', right: '#593519' };

      if (isWinter) {
        if (t === T_FOREST_FLOOR) return { top: isNight ? '#687e8f' : isDusk ? '#98b0c2' : '#c8dbe6', left: '#756657', right: '#574c41' };
        if (t === T_YARD) return { top: isNight ? '#8299ab' : isDusk ? '#bdd2e0' : (hi ? '#f2f7fa' : '#e2edf5'), left: '#857360', right: '#635547' };
        return { top: isNight ? '#7a91a3' : isDusk ? (hi ? '#c5d9e6' : '#b2c8d9') : (hi ? '#eef5fa' : '#dceaf2'), left: '#7d6c5b', right: '#5e5043' };
      }
      if (isAutumn) {
        if (t === T_FOREST_FLOOR) return { top: isNight ? '#4f402a' : isDusk ? '#7a5d36' : '#a67b44', left: '#7a5c42', right: '#59412e' };
        return { top: isNight ? '#5c5230' : isDusk ? '#8c7a3e' : (hi ? '#bfa44e' : '#a89444'), left: '#846346', right: '#634832' };
      }

      if (t === T_YARD) {
        return { top: isNight ? '#3c6138' : isDusk ? (hi ? '#689957' : '#5b8a4d') : (hi ? '#90c76e' : '#7eb85e'), left: '#8c694a', right: '#694c34' };
      }
      if (t === T_FOREST_FLOOR) {
        return { top: isNight ? '#28452a' : isDusk ? '#3d693e' : '#538c50', left: '#7a5c42', right: '#59412e' };
      }
      if (t === T_MEADOW) {
        return { top: isNight ? '#3a5e36' : isDusk ? (hi ? '#639453' : '#568548') : (hi ? '#8cc26a' : '#7ab35b'), left: '#8c694a', right: '#694c34' };
      }
      return { top: isNight ? '#315230' : isDusk ? (hi ? '#55854b' : '#4a7542') : (hi ? '#76b05c' : '#66a150'), left: '#846346', right: '#634832' };
    }

    function drawIsoTileBlock(tx, ty, cam) {
      const t = getTile(tx, ty);
      const h = getElev(tx, ty);
      const p = toIso(tx, ty, h);
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -ISO_W || sx > VIEW_W + ISO_W || sy < -ISO_H * 4 || sy > VIEW_H + ISO_H * 4) return;

      const cols = tileColors(t, h);
      const topPts = [
        [sx, sy - HALF_H],
        [sx + HALF_W, sy],
        [sx, sy + HALF_H],
        [sx - HALF_W, sy],
      ];

      if (h > 0) {
        const hLeft = getElev(tx, ty + 1);
        const hRight = getElev(tx + 1, ty);
        const dropL = Math.max(0, h - hLeft) * ELEV_PX + (t === T_BRIDGE || t === T_PIER ? 6 : 0);
        const dropR = Math.max(0, h - hRight) * ELEV_PX + (t === T_BRIDGE || t === T_PIER ? 6 : 0);
        if (dropL > 0) {
          poly([[sx - HALF_W, sy], [sx, sy + HALF_H], [sx, sy + HALF_H + dropL], [sx - HALF_W, sy + dropL]], cols.left, INK, 1.2);
        }
        if (dropR > 0) {
          poly([[sx + HALF_W, sy], [sx, sy + HALF_H], [sx, sy + HALF_H + dropR], [sx + HALF_W, sy + dropR]], cols.right, INK, 1.2);
        }
      }

      poly(topPts, cols.top, (t === T_PLAZA || t === T_ROAD) ? 'rgba(36,22,16,0.22)' : null, 1);

      if (t === T_WATER || t === T_DEEP_WATER) {
        if (((tick >> 4) + tx + ty) % 4 === 0) {
          ellipse(sx, sy, 7, 2.2, mood === 'morning' ? 'rgba(255,252,240,0.45)' : 'rgba(155,210,242,0.28)');
        }
      } else if (t === T_PLAZA) {
        if ((tx + ty) % 2 === 0) {
          ellipse(sx, sy, 8, 3.5, 'rgba(255,248,230,0.22)');
        }
      } else if (t === T_BRIDGE || t === T_PIER) {
        poly([[sx - 12, sy - 2], [sx + 12, sy - 2], [sx + 10, sy + 1], [sx - 10, sy + 1]], 'rgba(36,22,16,0.25)');
      } else if ((t === T_GRASS || t === T_MEADOW) && (tx * 7 + ty * 3) % 7 === 0) {
        ellipse(sx, sy + 1, 5, 2, 'rgba(255,245,195,0.16)');
      }

      const flColor = flowerMap.get(`${tx},${ty}`);
      if (flColor) {
        circle(sx - 6, sy - 2, 3, flColor, INK, 1);
        circle(sx + 4, sy + 2, 2.8, flColor, INK, 1);
        circle(sx - 6, sy - 2, 1, '#fff6d6');
      }
    }

    // ---- Cute Storybook Cartoon Isometric Cottages (Maeve Aesthetic + Multi-Floor Stacking!) ----
    function drawIsoHouse(est, cam) {
      const r = est.resident;
      const center = toIso(est.tx - 0.5, est.ty - 1.5, est.elev);
      const sx = Math.round(center.x - cam.x);
      const sy = Math.round(center.y - cam.y);
      if (sx < -220 || sx > VIEW_W + 220 || sy < -240 || sy > VIEW_H + 180) return;

      const isDusk = mood === 'dusk' || mood === 'night';
      const winCol = isDusk ? '#ffd977' : '#fff0c4';
      const floors = r.house?.floors || 1;
      const outbuildings = r.house?.outbuildings || [];

      if (r.status !== 'active') {
        const accent = (r.palette && r.palette[3]) || '#3f6e9e';
        poly([[sx, sy - 26], [sx + 52, sy], [sx, sy + 26], [sx - 52, sy]], 'rgba(242,201,107,0.18)', '#dfb04c', 2);
        for (const [dx, dy] of [[0, -26], [52, 0], [0, 26], [-52, 0]]) {
          ctx.fillStyle = '#7c4c33';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.fillRect(sx + dx - 3, sy + dy - 16, 6, 16);
          ctx.strokeRect(sx + dx - 3, sy + dy - 16, 6, 16);
        }
        poly([[sx, sy - 16], [sx + 20, sy - 6], [sx, sy + 4], [sx - 20, sy - 6]], '#f6e5c8', INK, 1.8);
        poly([[sx, sy - 13], [sx + 13, sy - 6], [sx, sy + 1], [sx - 13, sy - 6]], accent);
        return;
      }

      // Maeve-harmonized warm storybook palettes
      let wallL = '#f6e8cf';
      let wallR = '#dcc5a1';
      let trim = '#5a3523';
      let roofL = '#d45b2a';
      let roofR = '#a6401c';
      let doorCol = '#8a5434';
      if (r.house_style === 'blue-cottage') {
        wallL = '#faefd9'; wallR = '#dec9a6'; trim = '#3d281c';
        roofL = '#3b5d78'; roofR = '#274054'; doorCol = '#d45b2a';
      } else if (r.house_style === 'bell-cote') {
        wallL = '#d9ccb8'; wallR = '#b5a48e'; trim = '#4f3a2c';
        roofL = '#588c52'; roofR = '#3f693b'; doorCol = '#8a5434';
      }

      // Soft rounded ground shadow
      ellipse(sx, sy + 10, 68, 30, 'rgba(36,22,16,0.24)');

      // Optional Outbuilding on left side of yard
      if (outbuildings.length) {
        const first = typeof outbuildings[0] === 'string' ? outbuildings[0] : outbuildings[0]?.kind;
        const ox = sx - 78;
        const oy = sy + 10;
        const ow = 26;
        const od = 13;
        const oh = 24;
        const obWallL = first === 'greenhouse' ? '#a6dec2' : '#9c6742';
        const obWallR = first === 'greenhouse' ? '#7ab89a' : '#75492c';
        const obRoofL = first === 'greenhouse' ? '#dfb04c' : '#633c24';
        const obRoofR = first === 'greenhouse' ? '#b88930' : '#472a18';
        poly([[ox - ow, oy], [ox, oy + od], [ox, oy + od - oh], [ox - ow, oy - oh]], obWallL, INK, 2);
        poly([[ox + ow, oy], [ox, oy + od], [ox, oy + od - oh], [ox + ow, oy - oh]], obWallR, INK, 2);
        poly([[ox, oy - oh - 14], [ox - ow - 4, oy - oh + 1], [ox, oy + od - oh + 1]], obRoofL, INK, 2);
        poly([[ox, oy - oh - 14], [ox + ow + 4, oy - oh + 1], [ox, oy + od - oh + 1]], obRoofR, INK, 2);
      }

      const hw = 54;
      const hd = 27;
      const floorH = 36;
      const totalH = floors * floorH;
      const baseY = sy + 6;

      for (let f = 0; f < floors; f++) {
        const yBot = baseY - f * floorH;
        const yTop = yBot - floorH;

        poly([[sx - hw, yBot], [sx, yBot + hd], [sx, yTop + hd], [sx - hw, yTop]], wallL, INK, 2.2);
        poly([[sx + hw, yBot], [sx, yBot + hd], [sx, yTop + hd], [sx + hw, yTop]], wallR, INK, 2.2);

        // Timber corner beams & brass trim
        poly([[sx - hw, yBot], [sx - hw + 6, yBot + 3], [sx - hw + 6, yTop + 3], [sx - hw, yTop]], trim, INK, 1.4);
        poly([[sx + hw, yBot], [sx + hw - 6, yBot + 3], [sx + hw - 6, yTop + 3], [sx + hw, yTop]], trim, INK, 1.4);

        if (f > 0) {
          poly([[sx - hw - 3, yBot + 1], [sx, yBot + hd + 3], [sx, yBot + hd - 3], [sx - hw - 3, yBot - 5]], '#dfb04c', INK, 1.6);
          poly([[sx + hw + 3, yBot + 1], [sx, yBot + hd + 3], [sx, yBot + hd - 3], [sx + hw + 3, yBot - 5]], '#b88930', INK, 1.6);
        }

        if (f === 0) {
          // Cute arched storybook front door on left face
          poly([
            [sx - 24, yBot + 15],
            [sx - 9, yBot + 22.5],
            [sx - 9, yBot - 2],
            [sx - 16.5, yBot - 10],
            [sx - 24, yBot - 9],
          ], doorCol, INK, 2);
          circle(sx - 13, yBot + 9, 2.2, '#f7d77a', INK, 1);

          // Left window + cozy flowerbox
          poly([[sx - 45, yBot - 4], [sx - 31, yBot + 3], [sx - 31, yBot - 13], [sx - 45, yBot - 20]], winCol, INK, 2);
          poly([[sx - 47, yBot - 1], [sx - 29, yBot + 8], [sx - 29, yBot + 3], [sx - 47, yBot - 6]], trim, INK, 1.5);
          circle(sx - 41, yBot - 4, 3, '#589e52', INK, 1);
          circle(sx - 35, yBot - 1, 2.8, '#ed7a45', INK, 1);

          // Right glowing window
          poly([[sx + 16, yBot + 6], [sx + 38, yBot - 5], [sx + 38, yBot - 21], [sx + 16, yBot - 10]], winCol, INK, 2);
          ctx.strokeStyle = trim;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx + 27, yBot + 0.5);
          ctx.lineTo(sx + 27, yBot - 15.5);
          ctx.stroke();

          if (isDusk) {
            glowCircle(sx - 38, yBot - 8, 28, 0.34);
            glowCircle(sx + 27, yBot - 7, 34, 0.34);
          }
        } else {
          // Upstairs windows on BOTH 3D faces!
          poly([[sx - 36, yBot - 3], [sx - 18, yBot + 6], [sx - 18, yBot - 10], [sx - 36, yBot - 19]], winCol, INK, 2);
          poly([[sx + 18, yBot + 6], [sx + 36, yBot - 3], [sx + 36, yBot - 19], [sx + 18, yBot - 10]], winCol, INK, 2);
          if (isDusk) {
            glowCircle(sx - 27, yBot - 7, 26, 0.28);
            glowCircle(sx + 27, yBot - 7, 26, 0.28);
          }
        }
      }

      // Overhanging Storybook Pitched Roof with gold brass ridge cap!
      const roofBaseY = baseY - totalH;
      const peakY = roofBaseY - 34;
      const ov = 7;
      poly([[sx, peakY], [sx - hw - ov, roofBaseY + 2], [sx, roofBaseY - hd]], roofL, INK, 2);
      poly([[sx, peakY], [sx + hw + ov, roofBaseY + 2], [sx, roofBaseY - hd]], roofR, INK, 2);
      poly([[sx, peakY], [sx - hw - ov, roofBaseY + 2], [sx, roofBaseY + hd + 4]], roofL, INK, 2.4);
      poly([[sx, peakY], [sx + hw + ov, roofBaseY + 2], [sx, roofBaseY + hd + 4]], roofR, INK, 2.4);
      // Warm sunlit ridge highlight & gold brass finial
      circle(sx, peakY - 2, 4, '#f7d77a', INK, 1.8);

      // Chimney or Tansy's 3D Stone Bell-Cote Turret
      if (r.house_style === 'bell-cote') {
        const ty = peakY - 18;
        poly([[sx - 12, ty + 20], [sx, ty + 26], [sx, ty + 2], [sx - 12, ty - 4]], '#d9ccb8', INK, 2);
        poly([[sx + 12, ty + 20], [sx, ty + 26], [sx, ty + 2], [sx + 12, ty - 4]], '#b0a08a', INK, 2);
        poly([[sx, ty - 12], [sx + 15, ty - 4], [sx, ty + 4], [sx - 15, ty - 4]], '#588c52', INK, 2);
        const sway = (tick % 48 < 24) ? -1 : 1;
        circle(sx + sway, ty + 11, 5, '#f7d77a', INK, 1.6);
        // Cute yellow button tansy clump
        ellipse(sx + 54, baseY + 6, 13, 7, '#4f8549', INK, 1.6);
        circle(sx + 49, baseY + 2, 3.2, '#f7d77a', INK, 1.2);
        circle(sx + 56, baseY + 1, 3.2, '#ffe48f', INK, 1.2);
        circle(sx + 61, baseY + 4, 3, '#f7d77a', INK, 1.2);
      } else {
        const cx = sx + 20;
        const cy = peakY - 4;
        poly([[cx - 7, cy + 16], [cx, cy + 20], [cx, cy - 2], [cx - 7, cy - 6]], '#a65742', INK, 2);
        poly([[cx + 7, cy + 16], [cx, cy + 20], [cx, cy - 2], [cx + 7, cy - 6]], '#7d3d2c', INK, 2);
        // Cute cartoon smoke puffs
        const lift = (tick % 70) * 0.25;
        circle(cx - 2, cy - 12 - lift, 5, 'rgba(255,250,240,0.65)');
        circle(cx + 4, cy - 22 - lift, 7, 'rgba(255,250,240,0.42)');
      }

      // Cozy floating house nameplate when nearby
      if (Math.hypot(player.tx - est.tx, player.ty - est.ty) < 13) {
        ctx.font = 'bold 13px Georgia, serif';
        const label = floors > 1 ? `${r.house_name} (${floors}F)` : r.house_name;
        const tw = ctx.measureText(label).width;
        const bx = sx - tw / 2 - 10;
        const by = peakY - 38;
        ctx.fillStyle = 'rgba(28, 20, 15, 0.9)';
        ctx.strokeStyle = '#dfb04c';
        ctx.lineWidth = 1.6;
        ctx.fillRect(bx, by, tw + 20, 22);
        ctx.strokeRect(bx, by, tw + 20, 22);
        ctx.fillStyle = '#fae8b6';
        ctx.fillText(label, sx - tw / 2, by + 15);
      }
    }

    function drawChristmasTree(cam) {
      if (calendar.holiday !== 'Christmas') return;
      const p = toIso(TOWN_SQUARE.x - 3, TOWN_SQUARE.y + 2, 2);
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -60 || sx > VIEW_W + 60 || sy < -90 || sy > VIEW_H + 60) return;

      ellipse(sx, sy + 4, 24, 10, 'rgba(36,22,16,0.28)');
      poly([[sx - 6, sy + 2], [sx + 6, sy + 2], [sx + 4, sy - 14], [sx - 4, sy - 14]], '#6b3e26', INK, 2);
      poly([[sx, sy - 42], [sx - 24, sy - 10], [sx, sy - 2], [sx + 24, sy - 10]], '#2d6e41', INK, 2);
      poly([[sx, sy - 60], [sx - 19, sy - 26], [sx, sy - 19], [sx + 19, sy - 26]], '#38854e', INK, 2);
      poly([[sx, sy - 76], [sx - 13, sy - 44], [sx, sy - 38], [sx + 13, sy - 44]], '#479e5e', INK, 2);
      // Twinkling holiday lights
      const blink = Math.floor(tick / 18) % 2;
      const bulbs = [
        [-11, -14, '#e2543b'], [9, -15, '#f7d77a'], [0, -10, '#6bc7f2'],
        [-8, -32, '#f7d77a'], [8, -31, '#e2543b'], [0, -48, '#f7d77a'],
        [-6, -50, '#6bc7f2'], [6, -52, '#e2543b'],
      ];
      for (const [bx, by, col] of bulbs) {
        circle(sx + bx, sy + by, blink ? 3.2 : 2.5, col, INK, 1);
      }
      glowCircle(sx, sy - 78, 22, 0.45);
      circle(sx, sy - 78, 5.5, '#ffe57a', INK, 1.6);
    }

    function drawStewardPlacement(pl, cam) {
      const h = getElev(pl.tx, pl.ty);
      const p = toIso(pl.tx, pl.ty, h);
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -90 || sx > VIEW_W + 90 || sy < -100 || sy > VIEW_H + 90) return;

      if (pl.kind === 'oak' || pl.kind === 'apple' || pl.kind === 'pine') {
        drawIsoTree({ tx: pl.tx, ty: pl.ty, kind: pl.kind }, cam);
      } else if (pl.kind === 'lantern') {
        drawIsoLantern(pl.tx, pl.ty, cam);
      } else if (pl.kind === 'flower') {
        circle(sx - 6, sy - 2, 4, '#f7d77a', INK, 1.3);
        circle(sx + 5, sy + 2, 4, '#ed7a45', INK, 1.3);
        circle(sx, sy - 4, 3.5, '#fff5e0', INK, 1.2);
      } else if (pl.kind === 'bench') {
        poly([[sx - 16, sy - 2], [sx + 10, sy + 11], [sx + 16, sy + 7], [sx - 10, sy - 6]], '#9c6742', INK, 1.8);
        poly([[sx - 16, sy - 11], [sx + 10, sy + 2], [sx + 10, sy - 3], [sx - 16, sy - 16]], '#7c4c33', INK, 1.8);
      } else if (pl.kind === 'campfire') {
        ellipse(sx, sy + 2, 12, 6, '#5e564a', INK, 1.6);
        const f = (tick % 16 < 8) ? 2 : 0;
        glowCircle(sx, sy - 6, 32, 0.36);
        poly([[sx - 6, sy + 2], [sx, sy - 14 - f], [sx + 6, sy + 2]], '#ed7a45', INK, 1.4);
        poly([[sx - 3, sy + 1], [sx, sy - 9 - f], [sx + 3, sy + 1]], '#ffe48f');
      } else if (pl.kind === 'fence') {
        poly([[sx - 18, sy - 9], [sx + 18, sy + 9], [sx + 18, sy - 3], [sx - 18, sy - 21]], '#8f5e3b', INK, 1.8);
      } else if (pl.kind === 'gazebo') {
        poly([[sx, sy - 16], [sx + 28, sy - 2], [sx, sy + 12], [sx - 28, sy - 2]], '#e0cda8', INK, 1.8);
        for (const [dx, dy] of [[-20, -2], [20, -2], [0, 8], [0, -12]]) {
          ctx.fillStyle = '#faefd9'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
          ctx.fillRect(sx + dx - 2.5, sy + dy - 26, 5, 26); ctx.strokeRect(sx + dx - 2.5, sy + dy - 26, 5, 26);
        }
        poly([[sx, sy - 46], [sx - 30, sy - 24], [sx, sy - 12]], '#588c52', INK, 2);
        poly([[sx, sy - 46], [sx + 30, sy - 24], [sx, sy - 12]], '#3f693b', INK, 2);
        circle(sx, sy - 48, 4, '#f7d77a', INK, 1.4);
      } else if (pl.kind === 'cabin') {
        const hw = 34; const hd = 17; const bh = 28;
        poly([[sx - hw, sy + 4], [sx, sy + 4 + hd], [sx, sy + 4 + hd - bh], [sx - hw, sy + 4 - bh]], '#b87a4b', INK, 2);
        poly([[sx + hw, sy + 4], [sx, sy + 4 + hd], [sx, sy + 4 + hd - bh], [sx + hw, sy + 4 - bh]], '#8f5b34', INK, 2);
        poly([[sx, sy - bh - 18], [sx - hw - 4, sy + 4 - bh], [sx, sy + 4 + hd - bh]], '#5a3523', INK, 2);
        poly([[sx, sy - bh - 18], [sx + hw + 4, sy + 4 - bh], [sx, sy + 4 + hd - bh]], '#3d2317', INK, 2);
        poly([[sx - 16, sy + 12], [sx - 6, sy + 17], [sx - 6, sy + 1], [sx - 16, sy - 4]], '#ffd977', INK, 1.6);
      }
    }

    function drawVillageVenue(venue, cam) {
      const vh = venue.id === 'has-hall' ? 3 : 2;
      const p = toIso(venue.tx - 0.5, venue.ty - 1, vh);
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -220 || sx > VIEW_W + 220 || sy < -220 || sy > VIEW_H + 160) return;

      const isDusk = mood === 'dusk' || mood === 'night';
      const baseY = sy + 8;

      if (venue.id === 'town-hall') {
        const hw = 64; const hd = 32; const bh = 50;
        ellipse(sx, sy + 12, 82, 34, 'rgba(36,22,16,0.28)');
        poly([[sx - hw, baseY], [sx, baseY + hd], [sx, baseY + hd - bh], [sx - hw, baseY - bh]], '#faefd9', INK, 2.4);
        poly([[sx + hw, baseY], [sx, baseY + hd], [sx, baseY + hd - bh], [sx + hw, baseY - bh]], '#dec9a6', INK, 2.4);
        // Grand roof
        const peakY = baseY - bh - 36;
        poly([[sx, peakY], [sx - hw - 8, baseY - bh + 2], [sx, baseY - bh + hd + 4]], '#2d4a66', INK, 2.4);
        poly([[sx, peakY], [sx + hw + 8, baseY - bh + 2], [sx, baseY - bh + hd + 4]], '#1e344a', INK, 2.4);
        // Clock tower rising from center
        const ty = peakY - 28;
        poly([[sx - 18, ty + 30], [sx, ty + 39], [sx, ty + 6], [sx - 18, ty - 3]], '#f6e8cf', INK, 2);
        poly([[sx + 18, ty + 30], [sx, ty + 39], [sx, ty + 6], [sx + 18, ty - 3]], '#d6c09c', INK, 2);
        poly([[sx, ty - 18], [sx - 22, ty - 2], [sx, ty + 8]], '#dfb04c', INK, 2);
        poly([[sx, ty - 18], [sx + 22, ty - 2], [sx, ty + 8]], '#b88930', INK, 2);
        // Live real-time Town Clock face!
        circle(sx - 9, ty + 16, 7.5, '#fffdf5', INK, 1.6);
        const hrAng = ((calendar.hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
        const minAng = (calendar.minute / 60) * Math.PI * 2 - Math.PI / 2;
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - 9, ty + 16);
        ctx.lineTo(sx - 9 + Math.cos(hrAng) * 4, ty + 16 + Math.sin(hrAng) * 4);
        ctx.moveTo(sx - 9, ty + 16);
        ctx.lineTo(sx - 9 + Math.cos(minAng) * 5.8, ty + 16 + Math.sin(minAng) * 5.8);
        ctx.stroke();
        // Arched grand doors & glowing windows
        poly([[sx - 28, baseY + 18], [sx - 10, baseY + 27], [sx - 10, baseY - 2], [sx - 28, baseY - 11]], '#7c4c33', INK, 2);
        poly([[sx + 14, baseY + 12], [sx + 44, baseY - 3], [sx + 44, baseY - 24], [sx + 14, baseY - 9]], '#ffd977', INK, 2);
        // Holiday wreath in December!
        if (calendar.holiday === 'Christmas') {
          circle(sx - 19, baseY - 12, 6, '#38854e', INK, 1.5);
          circle(sx - 19, baseY - 12, 2.2, '#e2543b');
        }
        if (isDusk) glowCircle(sx + 28, baseY - 8, 42, 0.34);
        ctx.font = 'bold 12px Georgia, serif';
        const label = 'ABBEY TOWN HALL';
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = '#241610'; ctx.strokeStyle = '#f7d77a'; ctx.lineWidth = 2;
        ctx.fillRect(sx - tw / 2 - 10, ty - 42, tw + 20, 22);
        ctx.strokeRect(sx - tw / 2 - 10, ty - 42, tw + 20, 22);
        ctx.fillStyle = '#fff0b3';
        ctx.fillText(label, sx - tw / 2, ty - 27);
        return;
      }

      if (venue.id === 'has-hall') {
        const hw = 48; const hd = 24; const bh = 42;
        ellipse(sx, sy + 10, 64, 28, 'rgba(36,22,16,0.28)');
        poly([[sx - hw, baseY], [sx, baseY + hd], [sx, baseY + hd - bh], [sx - hw, baseY - bh]], '#787168', INK, 2.2);
        poly([[sx + hw, baseY], [sx, baseY + hd], [sx, baseY + hd - bh], [sx + hw, baseY - bh]], '#5c564f', INK, 2.2);
        // Brass Portolan Observatory Dome
        ellipse(sx, baseY - bh, 42, 20, '#3a6663', INK, 2.2);
        circle(sx, baseY - bh - 12, 24, '#4b827d', INK, 2.2);
        circle(sx, baseY - bh - 36, 5, '#f7d77a', INK, 1.8);
        poly([[sx - 20, baseY + 14], [sx - 6, baseY + 21], [sx - 6, baseY - 2], [sx - 20, baseY - 9]], '#dfb04c', INK, 2);
        ctx.font = 'bold 11px Georgia, serif';
        const label = 'HAS OBSERVATORY';
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = '#1b2b2b'; ctx.strokeStyle = '#f7d77a'; ctx.lineWidth = 2;
        ctx.fillRect(sx - tw / 2 - 8, baseY - bh - 62, tw + 16, 20);
        ctx.strokeRect(sx - tw / 2 - 8, baseY - bh - 62, tw + 16, 20);
        ctx.fillStyle = '#fff0b3';
        ctx.fillText(label, sx - tw / 2, baseY - bh - 48);
        return;
      }

      const isArcade = venue.id === 'arcade';
      const hw = 48;
      const hd = 24;
      const bh = 42;
      ellipse(sx, sy + 10, 62, 26, 'rgba(36,22,16,0.26)');

      const wallL = isArcade ? '#3a4d66' : '#8c352b';
      const wallR = isArcade ? '#29374a' : '#66241d';
      const roofL = isArcade ? '#c69c46' : '#d45b2a';
      const roofR = isArcade ? '#9c752b' : '#9e3e1c';

      poly([[sx - hw, baseY], [sx, baseY + hd], [sx, baseY + hd - bh], [sx - hw, baseY - bh]], wallL, INK, 2.2);
      poly([[sx + hw, baseY], [sx, baseY + hd], [sx, baseY + hd - bh], [sx + hw, baseY - bh]], wallR, INK, 2.2);
      poly([[sx, baseY - bh - hd], [sx + hw + 4, baseY - bh], [sx, baseY - bh + hd], [sx - hw - 4, baseY - bh]], roofL, INK, 2.2);
      poly([[sx, baseY - bh + hd], [sx + hw + 4, baseY - bh], [sx + hw + 4, baseY - bh + 7], [sx, baseY - bh + hd + 7]], roofR, INK, 2);
      poly([[sx, baseY - bh + hd], [sx - hw - 4, baseY - bh], [sx - hw - 4, baseY - bh + 7], [sx, baseY - bh + hd + 7]], '#dfb04c', INK, 2);
      poly([[sx - 24, baseY + 13], [sx - 8, baseY + 21], [sx - 8, baseY - 2], [sx - 24, baseY - 10]], isArcade ? '#22c4d9' : '#f7d77a', INK, 2);
      poly([[sx + 12, baseY + 4], [sx + 34, baseY - 7], [sx + 34, baseY - 24], [sx + 12, baseY - 13]], isArcade ? '#7ae8c8' : '#ffd977', INK, 2);

      if (isDusk) {
        glowCircle(sx - 16, baseY, 34, 0.34);
        glowCircle(sx + 23, baseY - 10, 32, 0.32);
      }

      ctx.font = 'bold 11px Georgia, serif';
      const label = isArcade ? 'RETROMASTER 3000' : 'RIFFBOX CINEMA';
      const tw = ctx.measureText(label).width;
      const bx = sx - tw / 2 - 8;
      const by = baseY - bh - 34;
      ctx.fillStyle = isArcade ? '#1b2636' : '#3d1712';
      ctx.strokeStyle = '#f7d77a';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, tw + 16, 20);
      ctx.strokeRect(bx, by, tw + 16, 20);
      ctx.fillStyle = '#fff0b3';
      ctx.fillText(label, sx - tw / 2, by + 14);
    }

    function drawTownFountain(cam) {
      const p = toIso(TOWN_SQUARE.x, TOWN_SQUARE.y, 2);
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -90 || sx > VIEW_W + 90 || sy < -90 || sy > VIEW_H + 90) return;

      ellipse(sx, sy + 8, 44, 21, 'rgba(36,22,16,0.22)');
      poly([[sx - 36, sy], [sx, sy + 18], [sx, sy + 28], [sx - 36, sy + 10]], '#b8ab96', INK, 2);
      poly([[sx + 36, sy], [sx, sy + 18], [sx, sy + 28], [sx + 36, sy + 10]], '#8f826f', INK, 2);
      poly([[sx, sy - 18], [sx + 36, sy], [sx, sy + 18], [sx - 36, sy]], '#ded2be', INK, 2);
      poly([[sx, sy - 13], [sx + 27, sy], [sx, sy + 13], [sx - 27, sy]], '#4ca4c9', INK, 1.5);

      const sp = (tick % 20 < 10) ? 0 : 2.5;
      // Brass pillar & sparkling water arcs
      ctx.fillStyle = '#dfb04c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillRect(sx - 6, sy - 22, 12, 22);
      ctx.strokeRect(sx - 6, sy - 22, 12, 22);
      circle(sx, sy - 26 - sp, 7, '#a8e4fa', INK, 1.4);
      circle(sx - 9, sy - 18 + sp, 4, '#d9f4ff');
      circle(sx + 9, sy - 18 + sp, 4, '#d9f4ff');
    }

    // ---- Cute Puffy Storybook Cartoon Trees ----
    function drawIsoTree(tree, cam) {
      const h = getElev(tree.tx, tree.ty);
      const p = toIso(tree.tx, tree.ty, h);
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -60 || sx > VIEW_W + 60 || sy < -80 || sy > VIEW_H + 60) return;
      const isNight = mood === 'night';

      ellipse(sx, sy + 2, 18, 8, 'rgba(36,22,16,0.24)');
      // Trunk with bold espresso ink
      poly([[sx - 5, sy + 2], [sx + 5, sy + 2], [sx + 3.5, sy - 16], [sx - 3.5, sy - 16]], '#7c4c33', INK, 2);

      if (tree.kind === 'pine') {
        const c1 = isNight ? '#285239' : '#3d7a4e';
        const c2 = isNight ? '#1d3d2a' : '#2d5c3b';
        const hi = isNight ? '#356b4b' : '#58a363';
        poly([[sx, sy - 38], [sx - 18, sy - 12], [sx, sy - 7], [sx + 18, sy - 12]], c1, INK, 2);
        poly([[sx, sy - 38], [sx + 18, sy - 12], [sx, sy - 7]], c2);
        poly([[sx, sy - 50], [sx - 14, sy - 25], [sx, sy - 20], [sx + 14, sy - 25]], c1, INK, 2);
        poly([[sx, sy - 50], [sx + 14, sy - 25], [sx, sy - 20]], c2);
        circle(sx - 4, sy - 36, 4, hi);
      } else {
        const base = isNight ? '#316136' : '#52964c';
        const dark = isNight ? '#244a28' : '#3d753b';
        const light = isNight ? '#447d47' : '#7ec466';
        circle(sx - 11, sy - 22, 13, dark, INK, 2);
        circle(sx + 11, sy - 21, 13, dark, INK, 2);
        circle(sx, sy - 31, 15, base, INK, 2);
        circle(sx - 5, sy - 35, 7, light);
        if (tree.kind === 'apple') {
          circle(sx - 9, sy - 22, 3.2, '#e2543b', INK, 1.2);
          circle(sx + 8, sy - 26, 3.2, '#e2543b', INK, 1.2);
          circle(sx + 1, sy - 18, 3.2, '#e2543b', INK, 1.2);
        }
      }
    }

    function drawIsoLantern(tx, ty, cam) {
      const p = toIso(tx, ty, getElev(tx, ty));
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -40 || sx > VIEW_W + 40 || sy < -50 || sy > VIEW_H + 40) return;
      const isDusk = mood === 'dusk' || mood === 'night';
      if (isDusk) glowCircle(sx, sy - 28, 36 + (tick % 32 < 16 ? 2 : 0), 0.36);
      ctx.fillStyle = '#4f3a2c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(sx - 2, sy - 26, 4, 26);
      ctx.strokeRect(sx - 2, sy - 26, 4, 26);
      circle(sx, sy - 29, 5.5, isDusk ? '#fff2b0' : '#f7d77a', INK, 1.8);
    }

    function drawIsoSign(sign, cam) {
      const p = toIso(sign.tx, sign.ty, getElev(sign.tx, sign.ty));
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -48 || sx > VIEW_W + 48 || sy < -54 || sy > VIEW_H + 48) return;
      if (sign.kind === 'wall') {
        ctx.fillStyle = '#5a3523'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.fillRect(sx - 14, sy - 10, 5, 14); ctx.strokeRect(sx - 14, sy - 10, 5, 14);
        ctx.fillRect(sx + 9, sy - 10, 5, 14); ctx.strokeRect(sx + 9, sy - 10, 5, 14);
        ctx.fillStyle = '#9c6742';
        ctx.fillRect(sx - 20, sy - 36, 40, 26); ctx.strokeRect(sx - 20, sy - 36, 40, 26);
        ctx.fillStyle = '#f6e8cf';
        ctx.fillRect(sx - 14, sy - 30, 11, 13);
        ctx.fillStyle = '#f7d77a';
        ctx.fillRect(sx + 2, sy - 31, 12, 9);
      } else if (sign.kind === 'guestbook') {
        ctx.fillStyle = '#7c4c33'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.fillRect(sx - 7, sy - 16, 14, 20); ctx.strokeRect(sx - 7, sy - 16, 14, 20);
        poly([[sx, sy - 26], [sx + 14, sy - 18], [sx, sy - 10], [sx - 14, sy - 18]], '#faefd9', INK, 1.8);
      } else {
        ctx.fillStyle = '#7c4c33'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.fillRect(sx - 2.5, sy - 20, 5, 22); ctx.strokeRect(sx - 2.5, sy - 20, 5, 22);
        ctx.fillStyle = '#c48d56';
        ctx.fillRect(sx - 13, sy - 30, 26, 12); ctx.strokeRect(sx - 13, sy - 30, 26, 12);
      }
    }

    // ---- Cute Cel-Shaded Cartoon Steward Character ----
    function drawSteward(cam) {
      const p = toIso(player.tx, player.ty, sampleElev(player.tx, player.ty));
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      const step = player.moving ? ((Math.floor(player.walkTick / 6) % 2) ? 2 : -2) : 0;
      const isDusk = mood === 'dusk' || mood === 'night';

      if (isDusk) glowCircle(sx, sy - 16, 42, 0.28);
      ellipse(sx, sy + 2, 12, 5, 'rgba(36,22,16,0.3)');

      // Cute laced brown boots
      ellipse(sx - 4, sy - 1 + (step > 0 ? -2 : 0), 4, 3, '#6b3e26', INK, 1.8);
      ellipse(sx + 4, sy - 1 + (step < 0 ? -2 : 0), 4, 3, '#6b3e26', INK, 1.8);

      // Storybook teal-green hooded cloak with antique gold clasp (matching Maeve's world!)
      poly([[sx - 10, sy - 3], [sx + 10, sy - 3], [sx + 8, sy - 20], [sx - 8, sy - 20]], '#3b6e52', INK, 2);
      poly([[sx - 3, sy - 19], [sx + 3, sy - 19], [sx + 4, sy - 4], [sx - 4, sy - 4]], '#f6e5c8');
      circle(sx, sy - 17, 3.2, '#f7d77a', INK, 1.4);

      // Cute cartoon head & hood
      circle(sx, sy - 26, 10, '#3b6e52', INK, 2);
      circle(sx, sy - 25, 7.5, '#fae0c3', INK, 1.5);
      if (player.dir !== 'up') {
        const ex = player.dir === 'left' ? -2 : player.dir === 'right' ? 2 : 0;
        circle(sx - 3 + ex, sy - 25, 1.9, INK);
        circle(sx + 3 + ex, sy - 25, 1.9, INK);
        circle(sx - 3.5 + ex, sy - 25.8, 0.7, '#ffffff');
        circle(sx + 2.5 + ex, sy - 25.8, 0.7, '#ffffff');
      }
      // Pocket lantern in hand
      const lx = player.dir === 'left' ? sx - 13 : sx + 12;
      circle(lx, sy - 12, 4, '#f7d77a', INK, 1.6);
    }

    function drawNpc(npc, cam) {
      const p = toIso(npc.tx, npc.ty, sampleElev(npc.tx, npc.ty));
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -60 || sx > VIEW_W + 60 || sy < -80 || sy > VIEW_H + 60) return;
      const bob = (!reducedMotion && (npc.bob % 44 < 22)) ? 0 : -2;

      ellipse(sx, sy + 2, 15, 6, 'rgba(36,22,16,0.28)');
      const img = spriteCache.get(npc.visualPath);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.imageSmoothingEnabled = !npc.isPixelArt;
        const size = npc.isPixelArt ? 46 : 58;
        ctx.drawImage(img, sx - size / 2, sy - size + 6 + bob, size, size);
        ctx.restore();
      } else {
        circle(sx, sy - 16, 12, '#dfb04c', INK, 2);
      }

      // Autonomous free-will activity emote bubble (only when resident authored life.json!)
      if (npc.life && npc.currentActivity && npc.state === 'dwell') {
        const icon = EMOTE_ICONS[npc.currentActivity] || '✦';
        circle(sx + 16, sy - 46 + bob, 11, '#faefd9', INK, 1.8);
        ctx.font = 'bold 11px Georgia, serif';
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        ctx.fillText(icon, sx + 16, sy - 42 + bob);
        ctx.textAlign = 'left';
      }

      if (Math.hypot(player.tx - npc.tx, player.ty - npc.ty) < 11) {
        ctx.font = 'bold 12px Georgia, serif';
        const label = npc.resident.name;
        const tw = ctx.measureText(label).width;
        const bx = sx - tw / 2 - 8;
        const by = sy - 66;
        ctx.fillStyle = 'rgba(28, 20, 15, 0.9)';
        ctx.strokeStyle = '#dfb04c';
        ctx.lineWidth = 1.5;
        ctx.fillRect(bx, by, tw + 16, 20);
        ctx.strokeRect(bx, by, tw + 16, 20);
        ctx.fillStyle = '#fae8b6';
        ctx.fillText(label, sx - tw / 2, by + 14);
      }
    }

    function drawMinimap() {
      const { x, y, w, h } = minimapRect;
      ctx.fillStyle = '#241610';
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
      ctx.strokeStyle = '#dfb04c';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
      ctx.drawImage(minimapCanvas, x, y, w, h);

      circle(x + (TOWN_SQUARE.x / WORLD_W) * w, y + (TOWN_SQUARE.y / WORLD_H) * h, 3, '#fff6e0', INK, 1);
      for (const est of estates) {
        const mx = x + (est.tx / WORLD_W) * w;
        const my = y + (est.ty / WORLD_H) * h;
        circle(mx, my, 3.5, est.resident.status === 'active' ? '#f7d77a' : '#b8ad99', INK, 1);
      }
      // Show wandering residents with life.json moving on the minimap too!
      for (const npc of npcs) {
        if (!npc.life) continue;
        circle(x + (npc.tx / WORLD_W) * w, y + (npc.ty / WORLD_H) * h, 2.5, '#ed8048', INK, 1);
      }
      const pxm = x + (player.tx / WORLD_W) * w;
      const pym = y + (player.ty / WORLD_H) * h;
      circle(pxm, pym, 4, (tick % 30 < 15) ? '#ffffff' : '#7ae88a', INK, 1.4);
    }

    function renderFrame() {
      ctx.imageSmoothingEnabled = true;
      ctx.fillStyle = mood === 'night' ? '#102036' : mood === 'dusk' ? '#1f3e5e' : '#2e72a3';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      const cam = getCamera();
      const centerTx = Math.floor(player.tx);
      const centerTy = Math.floor(player.ty);
      const rad = 25;

      const minTx = Math.max(0, centerTx - rad);
      const maxTx = Math.min(WORLD_W - 1, centerTx + rad);
      const minTy = Math.max(0, centerTy - rad);
      const maxTy = Math.min(WORLD_H - 1, centerTy + rad);

      for (let sum = minTx + minTy; sum <= maxTx + maxTy; sum++) {
        const txStart = Math.max(minTx, sum - maxTy);
        const txEnd = Math.min(maxTx, sum - minTy);
        for (let tx = txStart; tx <= txEnd; tx++) {
          const ty = sum - tx;
          drawIsoTileBlock(tx, ty, cam);
        }
      }

      const drawables = [];
      drawables.push({ depth: TOWN_SQUARE.x + TOWN_SQUARE.y + 0.5, fn: () => drawTownFountain(cam) });
      if (calendar.holiday === 'Christmas') {
        drawables.push({ depth: TOWN_SQUARE.x - 3 + TOWN_SQUARE.y + 2 + 0.4, fn: () => drawChristmasTree(cam) });
      }
      for (const venue of VILLAGE_VENUES) {
        if (Math.abs(venue.tx - centerTx) <= rad + 8 && Math.abs(venue.ty - centerTy) <= rad + 8) {
          drawables.push({ depth: venue.tx + venue.ty - 0.5, fn: () => drawVillageVenue(venue, cam) });
        }
      }
      for (const pl of stewardBuilds.placements || []) {
        if (Math.abs(pl.tx - centerTx) <= rad + 4 && Math.abs(pl.ty - centerTy) <= rad + 4) {
          drawables.push({ depth: pl.tx + pl.ty + 0.32, fn: () => drawStewardPlacement(pl, cam) });
        }
      }

      for (const est of estates) {
        if (Math.abs(est.tx - centerTx) <= rad + 6 && Math.abs(est.ty - centerTy) <= rad + 6) {
          drawables.push({ depth: est.tx + est.ty - 0.8, fn: () => drawIsoHouse(est, cam) });
        }
      }
      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const key = `${tx},${ty}`;
          const tr = treeMap.get(key);
          if (tr) drawables.push({ depth: tx + ty + 0.3, fn: () => drawIsoTree(tr, cam) });
          if (lanternMap.has(key)) drawables.push({ depth: tx + ty + 0.4, fn: () => drawIsoLantern(tx, ty, cam) });
          const sg = signMap.get(key);
          if (sg) drawables.push({ depth: tx + ty + 0.35, fn: () => drawIsoSign(sg, cam) });
        }
      }
      for (const npc of npcs) {
        if (Math.abs(npc.tx - centerTx) <= rad && Math.abs(npc.ty - centerTy) <= rad) {
          drawables.push({ depth: npc.tx + npc.ty + 0.45, fn: () => drawNpc(npc, cam) });
        }
      }
      drawables.push({ depth: player.tx + player.ty + 0.46, fn: () => drawSteward(cam) });

      drawables.sort((a, b) => a.depth - b.depth);
      for (const d of drawables) d.fn();

      if (player.target) {
        const tp = toIso(player.target.tx, player.target.ty, sampleElev(player.target.tx, player.target.ty));
        const sx = tp.x - cam.x;
        const sy = tp.y - cam.y;
        poly([[sx, sy - 6], [sx + 12, sy], [sx, sy + 6], [sx - 12, sy]], 'rgba(247,215,122,0.45)', '#f7d77a', 2);
      }

      if (mood === 'dusk' || mood === 'night') {
        for (const f of fireflies) {
          if (Math.abs(f.tx - centerTx) > rad || Math.abs(f.ty - centerTy) > rad) continue;
          const p = toIso(f.tx, f.ty, sampleElev(f.tx, f.ty) + 1.4);
          const fx = p.x + Math.sin(tick * 0.03 + f.phase) * 14 - cam.x;
          const fy = p.y + Math.cos(tick * 0.025 + f.phase) * 10 - cam.y;
          if (fx > 0 && fx < VIEW_W && fy > 0 && fy < VIEW_H) {
            circle(fx, fy, 2.2, '#ffe48f');
          }
        }
      }

      // Live real-world seasonal weather particles (Winter snow, Spring petals, Autumn leaves)
      if (!reducedMotion && (calendar.season === 'winter' || calendar.season === 'spring' || calendar.season === 'autumn')) {
        for (const wp of weatherParticles) {
          wp.x = (wp.x + wp.vx + Math.sin(tick * 0.02 + wp.phase) * 0.35 + VIEW_W) % VIEW_W;
          wp.y = (wp.y + wp.vy) % VIEW_H;
          if (calendar.season === 'winter') {
            circle(wp.x, wp.y, wp.r, 'rgba(255, 252, 255, 0.82)');
          } else if (calendar.season === 'spring') {
            ellipse(wp.x, wp.y, wp.r * 1.4, wp.r * 0.8, 'rgba(255, 198, 214, 0.82)');
          } else {
            ellipse(wp.x, wp.y, wp.r * 1.4, wp.r * 0.9, 'rgba(232, 128, 56, 0.82)');
          }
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
        hudRegion.textContent = `${seasonCap} (${calendar.dateLabel}${holidayTag}) · ${getCurrentRegion()}`;
      }
      const near = getNearestInteractable();
      if (hudPrompt && interactBtn) {
        if (stewardMode) {
          hudPrompt.textContent = `STEWARD BUILD MODE (${activeBuildTool}) — Click any tile or press Gamepad A to place · Public visitors cannot edit`;
          interactBtn.textContent = `Place ${activeBuildTool}`;
          interactBtn.disabled = false;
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
      tick += 1;
      updateEntities();
      renderFrame();
      requestAnimationFrame(stepLoop);
    }

    return {
      init(worldData, extra = {}) {
        if (extra.townHall) townHallData = extra.townHall;
        if (extra.stewardBuilds && Array.isArray(extra.stewardBuilds.placements)) {
          stewardBuilds = structuredClone(extra.stewardBuilds);
        }
        buildTerrain(worldData);
        for (const pl of stewardBuilds.placements || []) {
          if (pl.kind === 'path') setTile(pl.tx, pl.ty, T_ROAD);
        }
        renderFrame();
        if (!running) {
          running = true;
          requestAnimationFrame(stepLoop);
        }
      },
      setMood(nextMood) {
        moodSetting = nextMood;
        calendar = getCalendarInfo();
        mood = moodSetting === 'auto' ? calendar.clockMood : moodSetting;
        renderFrame();
      },
      setStewardMode(enabled) {
        stewardMode = Boolean(enabled);
        renderFrame();
      },
      setBuildTool(tool) {
        activeBuildTool = tool || 'oak';
      },
      getStewardBuilds() {
        return structuredClone(stewardBuilds);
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
