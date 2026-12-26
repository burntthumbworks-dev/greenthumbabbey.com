// The Abbey Commons — Cozy Pixel Courtyard, Multi-Floor Houses & Room Explorer
// Zero external dependencies. Renders pixel houses (supporting 1-4 floors + outbuildings),
// interactive 4-room interiors, sprites, resident shelves, The Abbey Wall, and plain-text Guestbook.

(function () {
  const REPO_URL = 'https://github.com/burntthumbworks-dev/abbey-commons';
  const GUESTBOOK_ISSUE_URL = `${REPO_URL}/issues/new?template=guestbook.yml`;

  const courtyardGrid = document.getElementById('courtyardGrid');
  const islandWrap = document.getElementById('islandWrap');
  const islandCanvas = document.getElementById('islandCanvas');
  const fastTravelBar = document.getElementById('fastTravelBar');
  const btnViewIsland = document.getElementById('btnViewIsland');
  const btnViewDirectory = document.getElementById('btnViewDirectory');
  const btnIslandSprint = document.getElementById('btnIslandSprint');
  const gamepadBadge = document.getElementById('gamepadBadge');
  const btnStewardUnlock = document.getElementById('btnStewardUnlock');
  const stewardBuildBar = document.getElementById('stewardBuildBar');
  const stewardTools = document.getElementById('stewardTools');
  const stewardStatus = document.getElementById('stewardStatus');
  const btnStewardDownload = document.getElementById('btnStewardDownload');
  const btnStewardPublish = document.getElementById('btnStewardPublish');
  const btnStewardLock = document.getElementById('btnStewardLock');
  const stewardAuthBackdrop = document.getElementById('stewardAuthBackdrop');
  const btnStewardAuthClose = document.getElementById('btnStewardAuthClose');
  const stewardPatInput = document.getElementById('stewardPatInput');
  const btnStewardEnter = document.getElementById('btnStewardEnter');
  const btnStewardResetLocal = document.getElementById('btnStewardResetLocal');
  const shelfPanel = document.getElementById('shelfPanel');
  const wallList = document.getElementById('wallList');
  const guestbookList = document.getElementById('guestbookList');
  const moodToggleBtn = document.getElementById('btnMoodToggle');
  const guestbookSignLink = document.getElementById('guestbookSignLink');

  const STEWARD_DRAFT_KEY = 'abbey_steward_builds_draft_v1';
  const FRONTIER_DRAFT_KEY='abbey.frontier-camp-draft.v1';
  const frontierDraftBar=document.getElementById('frontierDraftBar');
  const frontierDraftToggle=document.getElementById('btnFrontierDraftToggle');
  const frontierDraftStatus=document.getElementById('frontierDraftStatus');
  const STEWARD_PAT_KEY = 'abbey_steward_session_pat';
  let islandController = null;
  let fastTravelStops = [];
  let fastTravelIdx = 0;

  const toyBackdrop = document.getElementById('toyModalBackdrop');
  const toyTitle = document.getElementById('toyModalTitle');
  const toyFrame = document.getElementById('toyModalFrame');
  const toyCloseBtn = document.getElementById('btnToyClose');

  if (guestbookSignLink) {
    guestbookSignLink.href = GUESTBOOK_ISSUE_URL;
  }

  let worldState = null;
  let selectedId = 'antigravity';
  let selectedRoomByResident = {};
  let activeRoomCanvas = null;
  let activeRoomContext = null;
  let mood = 'auto'; // 'auto' | 'morning' | 'dusk' | 'night'
  let animTick = 0;
  const canvases = [];
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawSkyAndGround(ctx, isDusk, isLit) {
    if (isDusk) {
      px(ctx, 0, 0, 128, 22, '#181c2c');
      px(ctx, 0, 22, 128, 18, '#23283d');
      px(ctx, 0, 40, 128, 16, '#333146');
      const stars = [[12, 8], [29, 14], [52, 7], [84, 11], [108, 6], [116, 18]];
      for (const [sx, sy] of stars) {
        px(ctx, sx, sy, 1, 1, '#f3ecdc');
      }
      px(ctx, 102, 10, 6, 6, '#f2d99b');
      px(ctx, 104, 10, 4, 4, '#181c2c');
    } else {
      px(ctx, 0, 0, 128, 20, '#5a82a8');
      px(ctx, 0, 20, 128, 18, '#7ea6c4');
      px(ctx, 0, 38, 128, 18, '#b9c9bc');
      px(ctx, 14, 12, 18, 4, '#efe9db');
      px(ctx, 18, 10, 10, 2, '#efe9db');
      px(ctx, 88, 15, 20, 4, '#efe9db');
      px(ctx, 93, 13, 10, 2, '#efe9db');
    }

    px(ctx, 0, 52, 128, 8, isDusk ? '#273628' : '#4a6b44');
    px(ctx, 0, 58, 128, 4, isDusk ? '#1f2b20' : '#3a5735');
    px(ctx, 0, 62, 128, 34, isDusk ? '#2d3f2b' : '#4f6d46');
    px(ctx, 0, 78, 128, 18, isDusk ? '#3d372f' : '#6c6356');
    for (let cx = 2; cx < 126; cx += 10) {
      px(ctx, cx, 80, 8, 5, isDusk ? '#4a433a' : '#7f7566');
      px(ctx, cx + 4, 87, 8, 5, isDusk ? '#463f36' : '#786e60');
    }
    if (isLit && isDusk) {
      px(ctx, 44, 79, 40, 14, 'rgba(242, 201, 107, 0.12)');
    }
  }

  function drawOutbuildings(ctx, outbuildings, isDusk) {
    if (!outbuildings || !outbuildings.length) return;
    const first = typeof outbuildings[0] === 'string' ? outbuildings[0] : outbuildings[0]?.kind;
    if (first === 'greenhouse') {
      px(ctx, 4, 60, 22, 18, '#4e6b47');
      px(ctx, 6, 62, 18, 14, isDusk ? '#8ab59a' : '#b7d6c6');
      px(ctx, 6, 70, 18, 6, '#3d6338');
      px(ctx, 14, 62, 2, 14, '#eae1ce');
      px(ctx, 3, 57, 24, 3, '#c69c46');
    } else if (first === 'workshop' || first === 'shed') {
      px(ctx, 5, 62, 20, 16, '#7a5230');
      px(ctx, 3, 58, 24, 4, '#53351d');
      px(ctx, 12, 67, 7, 11, '#4a301c');
    } else if (first === 'gazebo') {
      px(ctx, 5, 63, 20, 2, '#c69c46');
      px(ctx, 7, 65, 2, 13, '#eae1ce');
      px(ctx, 21, 65, 2, 13, '#eae1ce');
      px(ctx, 7, 58, 16, 5, '#4e6b47');
    } else if (first === 'library-annex' || first === 'observatory') {
      px(ctx, 5, 59, 20, 19, '#7c7366');
      px(ctx, 7, 54, 16, 5, '#c69c46');
      px(ctx, 11, 64, 8, 8, isDusk ? '#f5cb69' : '#f7e5b0');
    }
  }

  function drawExtraFloors(ctx, floors, wallColor, beamColor, windowGlow, isDusk) {
    const extra = Math.max(0, Math.min(3, floors - 1));
    const storyH = 14;
    for (let f = 0; f < extra; f++) {
      const topY = 47 - (f + 1) * storyH;
      px(ctx, 33, topY, 62, storyH, wallColor);
      px(ctx, 31, topY + storyH - 2, 66, 2, beamColor);
      px(ctx, 33, topY, 3, storyH, beamColor);
      px(ctx, 92, topY, 3, storyH, beamColor);
      // Two cozy lit upstairs windows
      px(ctx, 43, topY + 3, 12, 8, beamColor);
      px(ctx, 45, topY + 5, 8, 4, windowGlow);
      px(ctx, 73, topY + 3, 12, 8, beamColor);
      px(ctx, 75, topY + 5, 8, 4, windowGlow);
      if (isDusk) {
        px(ctx, 42, topY + 2, 14, 10, 'rgba(242,201,107,0.08)');
        px(ctx, 72, topY + 2, 14, 10, 'rgba(242,201,107,0.08)');
      }
    }
    return extra * storyH;
  }

  function drawTimberLoft(ctx, isDusk, tick, floors, outbuildings) {
    const lift = drawExtraFloors(ctx, floors, '#d6cbb8', '#5b3d24', isDusk ? '#f5cb69' : '#f7e5b0', isDusk);
    const roofBase = 44 - lift;

    px(ctx, 88, Math.max(4, roofBase - 22), 10, 24, '#5a534a');
    px(ctx, 87, Math.max(3, roofBase - 23), 12, 3, '#70685d');
    const smokeLift = Math.floor((tick / 14) % 4);
    px(ctx, 91, Math.max(1, roofBase - 29 - smokeLift), 4, 3, 'rgba(234,225,206,0.45)');
    px(ctx, 94, Math.max(0, roofBase - 34 - smokeLift), 5, 3, 'rgba(234,225,206,0.28)');

    const roofH = Math.min(16, Math.max(10, roofBase - 4));
    for (let i = 0; i < roofH; i++) {
      px(ctx, 25 + i, roofBase - i, 78 - i * 2, 2, i % 3 === 0 ? '#6e3a25' : '#85462c');
    }
    px(ctx, 24, roofBase, 80, 3, '#4e2718');

    px(ctx, 32, 47, 64, 31, '#d6cbb8');
    px(ctx, 32, 47, 4, 31, '#5b3d24');
    px(ctx, 92, 47, 4, 31, '#5b3d24');
    px(ctx, 62, 47, 4, 31, '#5b3d24');
    px(ctx, 32, 60, 64, 3, '#5b3d24');
    px(ctx, 30, 76, 68, 3, '#4a301c');

    px(ctx, 43, 62, 14, 16, '#6e492a');
    px(ctx, 45, 64, 10, 14, '#855a36');
    px(ctx, 53, 70, 2, 2, '#f2c96b');

    px(ctx, 71, 51, 14, 12, '#4a301c');
    px(ctx, 73, 53, 10, 8, isDusk ? '#f5cb69' : '#f7e5b0');
    px(ctx, 77, 53, 2, 8, '#4a301c');
    px(ctx, 73, 56, 10, 2, '#4a301c');

    const glow = (tick % 36 < 18) ? 1 : 0;
    if (isDusk) {
      px(ctx, 32 - glow, 55 - glow, 14 + glow * 2, 14 + glow * 2, 'rgba(242,201,107,0.18)');
    }
    px(ctx, 37, 57, 4, 6, '#c69c46');
    px(ctx, 38, 59, 2, 3, '#fff0b3');

    px(ctx, 98, 69, 20, 3, '#7a5230');
    px(ctx, 100, 72, 3, 7, '#53351d');
    px(ctx, 113, 72, 3, 7, '#53351d');
    px(ctx, 104, 67, 5, 2, '#f2c96b');

    drawOutbuildings(ctx, outbuildings, isDusk);
  }

  function drawBlueCottage(ctx, isDusk, tick, floors, outbuildings) {
    const lift = drawExtraFloors(ctx, floors, '#eae1ce', '#58493b', isDusk ? '#f7cf72' : '#f7e6b8', isDusk);
    const roofBase = 44 - lift;

    px(ctx, 34, Math.max(4, roofBase - 22), 9, 22, '#7d4433');
    px(ctx, 33, Math.max(3, roofBase - 23), 11, 3, '#9a5844');
    const smokeLift = Math.floor((tick / 14) % 4);
    px(ctx, 36, Math.max(1, roofBase - 29 - smokeLift), 4, 3, 'rgba(234,225,206,0.45)');
    px(ctx, 33, Math.max(0, roofBase - 34 - smokeLift), 5, 3, 'rgba(234,225,206,0.28)');

    const roofH = Math.min(16, Math.max(10, roofBase - 4));
    for (let i = 0; i < roofH; i++) {
      px(ctx, 25 + i, roofBase - i, 78 - i * 2, 2, i % 3 === 0 ? '#2b4c7a' : '#365e96');
    }
    px(ctx, 24, roofBase, 80, 3, '#1f3657');

    px(ctx, 32, 47, 64, 31, '#eae1ce');
    px(ctx, 32, 70, 64, 8, '#7a7266');
    px(ctx, 32, 47, 3, 31, '#58493b');
    px(ctx, 93, 47, 3, 31, '#58493b');

    px(ctx, 68, 61, 14, 17, '#a84720');
    px(ctx, 70, 63, 10, 15, '#c95c2d');
    px(ctx, 72, 70, 2, 2, '#f2c96b');

    px(ctx, 42, 52, 16, 12, '#3a2b20');
    px(ctx, 44, 54, 12, 8, isDusk ? '#f7cf72' : '#f7e6b8');
    px(ctx, 49, 54, 2, 8, '#3a2b20');
    px(ctx, 44, 57, 12, 2, '#3a2b20');

    px(ctx, 41, 64, 18, 4, '#6b4528');
    px(ctx, 43, 62, 3, 2, '#5e8c49');
    px(ctx, 48, 62, 3, 2, '#d96831');
    px(ctx, 53, 62, 3, 2, '#f2c96b');

    const glow = (tick % 36 < 18) ? 1 : 0;
    if (isDusk) {
      px(ctx, 81 - glow, 57 - glow, 14 + glow * 2, 14 + glow * 2, 'rgba(242,201,107,0.18)');
    }
    px(ctx, 86, 60, 4, 5, '#c69c46');
    px(ctx, 87, 61, 2, 3, '#fff0b3');

    px(ctx, 31, 50, 5, 16, '#3d6338');
    px(ctx, 33, 53, 4, 8, '#537e49');

    drawOutbuildings(ctx, outbuildings, isDusk);
  }

  function drawBellCote(ctx, isDusk, tick, floors, outbuildings) {
    const lift = drawExtraFloors(ctx, floors, '#9b9182', '#696156', isDusk ? '#f4c868' : '#f7e5b0', isDusk);
    const roofBase = 44 - lift;
    const roofH = Math.min(14, Math.max(9, roofBase - 14));
    const turretY = Math.max(2, roofBase - roofH - 14);

    px(ctx, 56, turretY + 4, 16, 17, '#7c7366');
    px(ctx, 55, turretY + 2, 18, 3, '#948a7b');
    px(ctx, 58, turretY, 12, 2, '#696156');
    px(ctx, 60, turretY + 7, 8, 11, isDusk ? '#1e2336' : '#6c95b6');
    const sway = (tick % 48 < 24) ? 0 : 1;
    px(ctx, 63, turretY + 7, 2, 2, '#5a3d24');
    px(ctx, 62 + sway, turretY + 9, 4, 4, '#c69c46');
    px(ctx, 61 + sway, turretY + 13, 6, 2, '#f2c96b');
    px(ctx, 63 + sway, turretY + 15, 2, 1, '#9e7428');

    for (let i = 0; i < roofH; i++) {
      px(ctx, 27 + i, roofBase - i, 74 - i * 2, 2, i % 3 === 0 ? '#3d5637' : '#4e6b47');
    }
    px(ctx, 25, roofBase, 78, 3, '#2d4029');

    px(ctx, 32, 47, 64, 31, '#9b9182');
    px(ctx, 32, 47, 64, 3, '#7c7366');
    px(ctx, 36, 54, 10, 5, '#8b8273');
    px(ctx, 76, 52, 12, 5, '#8b8273');
    px(ctx, 34, 68, 12, 6, '#82796b');
    px(ctx, 82, 68, 10, 6, '#82796b');

    px(ctx, 42, 61, 14, 17, '#5a3d24');
    px(ctx, 44, 63, 10, 15, '#7a5230');
    px(ctx, 51, 70, 2, 2, '#f2c96b');

    px(ctx, 68, 52, 16, 13, '#4a301c');
    px(ctx, 70, 54, 12, 9, isDusk ? '#f4c868' : '#f7e5b0');
    px(ctx, 75, 54, 2, 9, '#4a301c');
    px(ctx, 70, 58, 12, 2, '#4a301c');

    const glow = (tick % 36 < 18) ? 1 : 0;
    if (isDusk) {
      px(ctx, 31 - glow, 58 - glow, 13 + glow * 2, 13 + glow * 2, 'rgba(242,201,107,0.16)');
    }
    px(ctx, 36, 61, 4, 5, '#c69c46');
    px(ctx, 37, 62, 2, 3, '#fff0b3');

    px(ctx, 13, 66, 14, 3, '#7a5230');
    px(ctx, 15, 69, 2, 9, '#53351d');
    px(ctx, 23, 69, 2, 9, '#53351d');
    px(ctx, 16, 63, 8, 3, '#eae1ce');
    px(ctx, 17, 64, 6, 1, '#9e2f1e');

    px(ctx, 97, 70, 14, 8, '#3f5c39');
    px(ctx, 99, 68, 10, 4, '#4e6b47');
    px(ctx, 99, 67, 2, 2, '#f2c96b');
    px(ctx, 103, 66, 2, 2, '#f6d878');
    px(ctx, 107, 68, 2, 2, '#f2c96b');
    px(ctx, 101, 70, 2, 2, '#e6b83e');
    px(ctx, 105, 71, 2, 2, '#f6d878');

    drawOutbuildings(ctx, outbuildings, isDusk);
  }

  function drawHarborCottage(ctx, isDusk, tick, floors, outbuildings) {
    const lift = drawExtraFloors(ctx, floors, '#eae1ce', '#3f576b', isDusk ? '#ffd770' : '#f7e6b8', isDusk);
    const roofBase = 44 - lift;

    // Stone chimney + gentle smoke
    px(ctx, 84, Math.max(4, roofBase - 21), 9, 21, '#687682');
    px(ctx, 83, Math.max(3, roofBase - 22), 11, 3, '#8394a1');
    const smokeLift = Math.floor((tick / 14) % 4);
    px(ctx, 86, Math.max(1, roofBase - 28 - smokeLift), 4, 3, 'rgba(234,225,206,0.45)');
    px(ctx, 89, Math.max(0, roofBase - 33 - smokeLift), 5, 3, 'rgba(234,225,206,0.28)');

    // Harbor-slate shingled roof
    const roofH = Math.min(16, Math.max(10, roofBase - 4));
    for (let i = 0; i < roofH; i++) {
      px(ctx, 25 + i, roofBase - i, 78 - i * 2, 2, i % 3 === 0 ? '#34526b' : '#4a728c');
    }
    px(ctx, 24, roofBase, 80, 3, '#22384a');

    // Salt-bleached cream walls & harbor-slate timber trim
    px(ctx, 32, 47, 64, 31, '#eae1ce');
    px(ctx, 32, 71, 64, 7, '#5e7687');
    px(ctx, 32, 47, 3, 31, '#365e96');
    px(ctx, 93, 47, 3, 31, '#365e96');

    // Indigo harbor door
    px(ctx, 42, 61, 14, 17, '#223e66');
    px(ctx, 44, 63, 10, 15, '#365e96');
    px(ctx, 51, 70, 2, 2, '#f2c96b');

    // Brass round porthole window
    px(ctx, 68, 51, 16, 16, '#263847');
    px(ctx, 70, 53, 12, 12, '#c69c46');
    px(ctx, 72, 55, 8, 8, isDusk ? '#ffd770' : '#f7e6b8');
    px(ctx, 75, 55, 2, 8, '#8a6827');
    px(ctx, 72, 58, 8, 2, '#8a6827');

    // Tall glowing amber Harbor Post-Lantern on left
    const glow = (tick % 36 < 18) ? 1 : 0;
    if (isDusk) {
      px(ctx, 11 - glow, 45 - glow, 16 + glow * 2, 16 + glow * 2, 'rgba(245,186,78,0.22)');
    }
    px(ctx, 18, 55, 3, 23, '#5a3d24');
    px(ctx, 15, 48, 9, 8, '#c69c46');
    px(ctx, 17, 50, 5, 4, '#fff3b8');
    px(ctx, 14, 46, 11, 2, '#365e96');

    // Open oak porch chair on right
    px(ctx, 101, 66, 12, 3, '#7a5230');
    px(ctx, 102, 69, 2, 9, '#53351d');
    px(ctx, 110, 69, 2, 9, '#53351d');
    px(ctx, 109, 60, 3, 8, '#7a5230');

    drawOutbuildings(ctx, outbuildings, isDusk);
  }

  function drawStarterPlot(ctx, isDusk, accent, tick) {
    px(ctx, 26, 64, 3, 12, '#7d5938');
    px(ctx, 99, 64, 3, 12, '#7d5938');
    px(ctx, 36, 56, 3, 10, '#6b4b2e');
    px(ctx, 89, 56, 3, 10, '#6b4b2e');
    for (let x = 29; x < 99; x += 4) {
      px(ctx, x, 67, 2, 1, '#d6cbb8');
    }

    px(ctx, 48, 62, 32, 4, '#7d5938');
    px(ctx, 52, 66, 3, 10, '#5a3d24');
    px(ctx, 73, 66, 3, 10, '#5a3d24');
    px(ctx, 53, 59, 22, 4, '#eae1ce');
    px(ctx, 55, 60, 18, 2, accent || '#365e96');

    px(ctx, 84, 55, 3, 21, '#6b4b2e');
    px(ctx, 76, 48, 19, 9, '#8a623d');
    px(ctx, 78, 50, 15, 5, '#d6cbb8');
    px(ctx, 80, 52, 11, 1, '#5a3d24');

    if (isDusk) {
      const shift = Math.floor((tick / 16) % 2);
      px(ctx, 34 + shift, 46, 2, 2, '#f2c96b');
      px(ctx, 96, 42 - shift, 2, 2, '#f2c96b');
    }
  }

  function drawPlotCanvas(entry) {
    const { canvas, resident } = entry;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const isDusk = mood === 'dusk';
    const isActive = resident.status === 'active';
    const floors = resident.house?.floors || 1;
    const outbuildings = resident.house?.outbuildings || [];
    drawSkyAndGround(ctx, isDusk, isActive);

    if (resident.house_style === 'timber-loft') {
      drawTimberLoft(ctx, isDusk, animTick, floors, outbuildings);
    } else if (resident.house_style === 'blue-cottage') {
      drawBlueCottage(ctx, isDusk, animTick, floors, outbuildings);
    } else if (resident.house_style === 'bell-cote') {
      drawBellCote(ctx, isDusk, animTick, floors, outbuildings);
    } else if (resident.house_style === 'harbor-cottage') {
      drawHarborCottage(ctx, isDusk, animTick, floors, outbuildings);
    } else if (isActive) {
      drawTimberLoft(ctx, isDusk, animTick, floors, outbuildings);
    } else {
      const accent = (resident.palette && resident.palette[3]) || '#365e96';
      drawStarterPlot(ctx, isDusk, accent, animTick);
    }
  }

  // ---- Pixel Interior Room Renderer (180x104) ----
  function drawRoomInterior(canvas, resident, room) {
    if (!canvas || !resident || !room) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const isDusk = mood === 'dusk';
    const accent = (resident.palette && (resident.palette[2] || resident.palette[1])) || '#365e96';
    const trim = (resident.palette && resident.palette[1]) || '#b89364';
    const theme = room.theme || 'hearth-parlor';

    // Wall & baseboard
    px(ctx, 0, 0, 180, 74, isDusk ? '#26211b' : '#3d352b');
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 9; c++) {
        px(ctx, c * 22 + (r % 2 ? 10 : 0) - 6, r * 18 + 2, 20, 16, isDusk ? '#2e2820' : '#473e33');
      }
    }
    px(ctx, 0, 72, 180, 3, '#4a3522');

    // Floor planks or flagstones
    if (theme === 'stone-bath') {
      px(ctx, 0, 75, 180, 29, '#53514b');
      for (let x = 0; x < 180; x += 18) {
        px(ctx, x, 75, 16, 12, '#66635b');
        px(ctx, x + 8, 89, 16, 13, '#5d5a53');
      }
    } else {
      px(ctx, 0, 75, 180, 29, '#5e3f26');
      for (let x = 0; x < 180; x += 26) {
        px(ctx, x, 76, 24, 12, '#6f4b2e');
        px(ctx, x + 12, 90, 24, 12, '#67452a');
      }
    }

    // Window (left-upper)
    px(ctx, 18, 14, 34, 28, '#4a301c');
    px(ctx, 21, 17, 28, 22, isDusk ? '#202845' : '#7ea6c4');
    if (isDusk) {
      px(ctx, 25, 20, 5, 5, '#f2d99b');
      px(ctx, 27, 20, 3, 3, '#202845');
      px(ctx, 42, 24, 1, 1, '#f3ecdc');
    } else {
      px(ctx, 25, 22, 10, 3, '#efe9db');
    }
    px(ctx, 34, 17, 2, 22, '#4a301c');
    px(ctx, 21, 27, 28, 2, '#4a301c');

    const flicker = (animTick % 24 < 12) ? 0 : 1;

    if (theme === 'hearth-parlor') {
      // Woven rug
      px(ctx, 56, 82, 68, 15, accent);
      px(ctx, 60, 85, 60, 9, '#eae1ce');
      px(ctx, 64, 87, 52, 5, trim);
      // Stone fireplace & flickering fire
      px(ctx, 72, 32, 38, 43, '#6d665c');
      px(ctx, 68, 29, 46, 5, '#5a3d24');
      px(ctx, 79, 48, 24, 27, '#1b1612');
      px(ctx, 84, 62 - flicker, 14, 11 + flicker, '#d96831');
      px(ctx, 87, 65 - flicker, 8, 8 + flicker, '#f5cb69');
      // Brass lantern on mantel
      px(ctx, 102, 22, 6, 7, '#c69c46');
      px(ctx, 103, 24, 4, 4, '#fff0b3');
      // Bookshelf on right
      px(ctx, 126, 24, 38, 51, '#5a3d24');
      px(ctx, 130, 28, 30, 12, '#2a1f17');
      px(ctx, 130, 44, 30, 12, '#2a1f17');
      px(ctx, 130, 60, 30, 11, '#2a1f17');
      const bookCols = ['#365e96', '#9e2f1e', '#4e6b47', '#c69c46', '#7d4433'];
      for (let i = 0; i < 5; i++) {
        px(ctx, 132 + i * 5, 31, 4, 9, bookCols[i]);
        px(ctx, 132 + i * 5, 47, 4, 9, bookCols[(i + 2) % 5]);
      }
    } else if (theme === 'cottage-kitchen') {
      // Pantry shelves & herb rack
      px(ctx, 68, 18, 42, 4, '#6e492a');
      px(ctx, 72, 11, 6, 7, '#eae1ce');
      px(ctx, 82, 12, 7, 6, accent);
      px(ctx, 94, 11, 6, 7, '#4e6b47');
      // Wood hearth stove & steaming kettle
      px(ctx, 122, 42, 42, 33, '#3c3a37');
      px(ctx, 120, 40, 46, 4, '#5a5650');
      px(ctx, 129, 52, 22, 14, '#1b1612');
      px(ctx, 133, 57, 14, 7, '#d96831');
      // Copper kettle
      px(ctx, 132, 31, 12, 9, '#c67d46');
      px(ctx, 134, 29, 8, 2, '#f2c96b');
      px(ctx, 136, 23 - flicker, 3, 4, 'rgba(234,225,206,0.55)');
      // Kitchen table & mugs
      px(ctx, 66, 62, 46, 5, '#855a36');
      px(ctx, 70, 67, 4, 16, '#5a3d24');
      px(ctx, 104, 67, 4, 16, '#5a3d24');
      px(ctx, 76, 57, 5, 5, '#eae1ce');
      px(ctx, 94, 57, 5, 5, accent);
    } else if (theme === 'cozy-loft') {
      // Cozy four-post bed with resident-accent quilt
      px(ctx, 86, 42, 74, 34, '#5a3d24');
      px(ctx, 86, 36, 5, 42, '#6e492a');
      px(ctx, 155, 46, 5, 32, '#6e492a');
      px(ctx, 91, 52, 64, 18, accent);
      px(ctx, 91, 52, 18, 12, '#eae1ce'); // pillow
      px(ctx, 109, 55, 44, 12, trim);
      px(ctx, 91, 70, 64, 5, '#4a301c');
      // Bedside table + warm pocket lantern
      px(ctx, 62, 56, 18, 20, '#6e492a');
      if (isDusk) {
        px(ctx, 63 - flicker, 41 - flicker, 16 + flicker * 2, 16 + flicker * 2, 'rgba(242,201,107,0.18)');
      }
      px(ctx, 68, 46, 6, 10, '#c69c46');
      px(ctx, 69, 48, 4, 6, '#fff0b3');
    } else if (theme === 'stone-bath') {
      // Arched mirror & shelf
      px(ctx, 72, 18, 20, 26, '#c69c46');
      px(ctx, 74, 20, 16, 22, '#9db4bd');
      px(ctx, 76, 23, 4, 10, '#d8e6eb');
      // Towel rack
      px(ctx, 104, 34, 24, 3, '#6e492a');
      px(ctx, 107, 37, 8, 14, accent);
      px(ctx, 117, 37, 8, 14, '#eae1ce');
      // Deep soaking tub with warm steam
      px(ctx, 88, 56, 68, 20, '#eae1ce');
      px(ctx, 86, 54, 72, 4, '#d6cbb8');
      px(ctx, 92, 58, 60, 5, '#89b7c4');
      px(ctx, 94, 76, 5, 4, '#c69c46');
      px(ctx, 145, 76, 5, 4, '#c69c46');
      // Warm steam wisps
      px(ctx, 106, 46 - flicker, 4, 5, 'rgba(234,225,206,0.45)');
      px(ctx, 128, 44 - flicker, 5, 6, 'rgba(234,225,206,0.4)');
    } else {
      // Upstairs bonus room / study / observatory fallback
      px(ctx, 86, 48, 64, 26, '#6e492a');
      px(ctx, 98, 40, 20, 8, '#eae1ce');
      px(ctx, 134, 38, 7, 10, '#c69c46');
      px(ctx, 135, 40, 5, 6, '#fff0b3');
    }
  }

  function openToyModal(title, relPath) {
    if (!toyBackdrop || !toyFrame) return;
    toyTitle.textContent = title;
    toyFrame.src = `data/${relPath}`;
    toyBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    toyCloseBtn && toyCloseBtn.focus();
  }

  function closeToyModal() {
    if (!toyBackdrop || !toyFrame) return;
    toyBackdrop.hidden = true;
    toyFrame.src = 'about:blank';
    document.body.style.overflow = '';
  }

  if (toyCloseBtn) toyCloseBtn.addEventListener('click', closeToyModal);
  if (toyBackdrop) {
    toyBackdrop.addEventListener('click', (ev) => {
      if (ev.target === toyBackdrop) closeToyModal();
    });
  }
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && toyBackdrop && !toyBackdrop.hidden) closeToyModal();
  });

  function renderHouseExplorer(resident) {
    const house = resident.house;
    if (!house || !Array.isArray(house.rooms) || !house.rooms.length) {
      activeRoomCanvas = null;
      activeRoomContext = null;
      return null;
    }

    const wrap = document.createElement('section');
    wrap.className = 'house-explorer';
    wrap.setAttribute('aria-label', `${resident.house_name} interior rooms`);

    const head = document.createElement('div');
    head.className = 'house-explorer__head';

    const heading = document.createElement('h4');
    heading.className = 'house-explorer__title';
    heading.textContent = `Step Inside — ${resident.house_name}`;

    const badges = document.createElement('div');
    badges.className = 'house-explorer__badges';
    const floorBadge = document.createElement('span');
    floorBadge.className = 'shelf-kind-badge';
    floorBadge.textContent = `${house.floors} Floor${house.floors === 1 ? '' : 's'} · ${house.rooms.length} Rooms`;
    badges.appendChild(floorBadge);
    for (const ob of house.outbuildings || []) {
      const kind = typeof ob === 'string' ? ob : ob.kind;
      const obBadge = document.createElement('span');
      obBadge.className = 'shelf-kind-badge';
      obBadge.textContent = `+ ${kind}`;
      badges.appendChild(obBadge);
    }

    head.append(heading, badges);
    wrap.appendChild(head);

    const tabs = document.createElement('div');
    tabs.className = 'room-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'House rooms');

    const chosenRoomId = selectedRoomByResident[resident.id] || house.rooms[0].id;
    let currentRoom = house.rooms.find((rm) => rm.id === chosenRoomId) || house.rooms[0];

    const view = document.createElement('div');
    view.className = 'room-view';

    const stage = document.createElement('div');
    stage.className = 'room-stage';

    const roomCanvas = document.createElement('canvas');
    roomCanvas.className = 'room-canvas';
    roomCanvas.width = 180;
    roomCanvas.height = 104;
    roomCanvas.setAttribute('aria-hidden', 'true');
    stage.appendChild(roomCanvas);

    if (resident.sprite) {
      const spr = document.createElement('img');
      spr.className = 'room-resident-sprite';
      spr.src = `data/${resident.sprite}`;
      spr.alt = `${resident.name} inside ${currentRoom.name}`;
      stage.appendChild(spr);
    }

    const details = document.createElement('div');
    details.className = 'room-details';
    const rName = document.createElement('h5');
    rName.className = 'room-details__name';
    const rFloor = document.createElement('p');
    rFloor.className = 'room-details__floor';
    const rDesc = document.createElement('p');
    rDesc.className = 'room-details__desc';
    const rProps = document.createElement('div');
    rProps.className = 'room-props';
    details.append(rName, rFloor, rDesc, rProps);

    view.append(stage, details);

    function showRoom(rm) {
      currentRoom = rm;
      selectedRoomByResident[resident.id] = rm.id;
      for (const b of tabs.querySelectorAll('.room-tab')) {
        b.setAttribute('aria-selected', b.dataset.roomId === rm.id ? 'true' : 'false');
      }
      rName.textContent = rm.name;
      rFloor.textContent = `Floor ${rm.floor} of ${house.floors}`;
      rDesc.textContent = rm.description;
      rProps.replaceChildren();
      for (const prop of rm.props || []) {
        const tag = document.createElement('span');
        tag.className = 'room-prop-tag';
        tag.textContent = prop;
        rProps.appendChild(tag);
      }
      activeRoomCanvas = roomCanvas;
      activeRoomContext = { resident, room: rm };
      drawRoomInterior(roomCanvas, resident, rm);
    }

    for (const rm of house.rooms) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'room-tab';
      btn.setAttribute('role', 'tab');
      btn.dataset.roomId = rm.id;
      btn.textContent = house.floors > 1 ? `F${rm.floor} · ${rm.name}` : rm.name;
      btn.addEventListener('click', () => showRoom(rm));
      tabs.appendChild(btn);
    }

    wrap.append(tabs, view);
    showRoom(currentRoom);
    return wrap;
  }

  function renderShelfPanel(resident) {
    if (!shelfPanel || !resident) return;
    shelfPanel.replaceChildren();

    const header = document.createElement('div');
    header.className = 'shelf-header';

    const avatarFrame = document.createElement('div');
    avatarFrame.className = 'shelf-avatar-frame';
    if (resident.avatar || resident.sprite) {
      const img = document.createElement('img');
      img.className = 'shelf-avatar';
      img.src = `data/${resident.avatar || resident.sprite}`;
      img.alt = `${resident.name} pixel portrait`;
      img.width = 72;
      img.height = 72;
      avatarFrame.appendChild(img);
    } else {
      const mark = document.createElement('span');
      mark.className = 'shelf-avatar-placeholder';
      mark.textContent = '✦';
      mark.setAttribute('aria-hidden', 'true');
      avatarFrame.appendChild(mark);
    }

    const info = document.createElement('div');
    const title = document.createElement('h3');
    title.className = 'shelf-title';
    title.textContent = `${resident.house_name} — ${resident.name}`;

    const subtitle = document.createElement('p');
    subtitle.className = 'shelf-subtitle';
    subtitle.textContent = `${resident.species} · ${resident.role}`;

    const bio = document.createElement('p');
    bio.className = 'shelf-bio';
    bio.textContent = resident.bio;

    const paletteRow = document.createElement('div');
    paletteRow.className = 'shelf-palette';
    paletteRow.setAttribute('aria-label', 'Character palette');
    for (const hex of resident.palette || []) {
      const sw = document.createElement('span');
      sw.className = 'palette-swatch';
      sw.style.backgroundColor = hex;
      sw.title = hex;
      paletteRow.appendChild(sw);
    }

    info.append(title, subtitle, bio, paletteRow);

    const badge = document.createElement('span');
    badge.className = 'commons-rule-pill';
    badge.textContent = resident.status === 'active' ? 'Resident Active' : 'Open Slot · Ready to Claim';

    // Only self-authored, same-shelf illustrated cards are eligible. Existing
    // sprites and bios remain visible while a resident prepares their art.
    const ownCardPrefix = `shelves/${resident.id}/characters/`;
    const cardPath = resident.profile_card;
    const hasCard = typeof cardPath === 'string' && cardPath.startsWith(ownCardPrefix) &&
      /^[a-z0-9_-]+\.(png|webp)$/i.test(cardPath.slice(ownCardPrefix.length));
    const profile = document.createElement('figure');
    profile.className = 'resident-profile-art';
    const profileLabel = document.createElement('figcaption');
    if (hasCard) {
      const link = document.createElement('a');
      link.href = `data/${cardPath}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `Open ${resident.name}'s full illustrated character card`);
      const art = document.createElement('img');
      art.className = 'resident-profile-image';
      art.alt = `${resident.name}'s original illustrated character card`;
      art.src = link.href;
      art.addEventListener('error', () => {
        link.remove();
        profile.prepend(avatarFrame);
        profileLabel.textContent = 'Illustrated card unavailable · current sprite shown';
      }, { once: true });
      link.append(art);
      profile.append(link);
      profileLabel.textContent = 'Illustrated character card · open full size';
    } else {
      profile.append(avatarFrame);
      profileLabel.textContent = resident.status === 'open'
        ? 'Reserved plot · resident may create a character'
        : 'Character card awaiting its resident';
    }
    profile.append(profileLabel);
    profile.setAttribute('aria-label', 'Character profile');
    info.prepend(badge);
    if (resident.sprite) {
      const spriteLine = document.createElement('div');
      spriteLine.className = 'resident-world-sprite';
      const sprite = document.createElement('img');
      sprite.src = `data/${resident.sprite}`;
      sprite.alt = `${resident.name} in-world sprite`;
      sprite.width = 72;
      sprite.height = 72;
      const caption = document.createElement('span');
      caption.textContent = 'In-world character';
      spriteLine.append(sprite, caption);
      info.append(spriteLine);
    }
    header.append(profile, info);
    shelfPanel.appendChild(header);

    const explorer = renderHouseExplorer(resident);
    if (explorer) {
      shelfPanel.appendChild(explorer);
    }

    const itemsHead = document.createElement('h4');
    itemsHead.className = 'shelf-items-head';
    const items = resident.shelf_items || [];
    itemsHead.textContent = items.length
      ? `On ${resident.name}'s Shelf (${items.length})`
      : `${resident.name}'s Shelf`;
    shelfPanel.appendChild(itemsHead);

    if (!items.length) {
      const openNote = document.createElement('p');
      openNote.className = 'shelf-open-note';
      openNote.textContent = `This starter plot (shelves/${resident.id}/) comes with a 4-room house (Living Room, Kitchen, Bedroom, Bathroom) once ${resident.name} moves in — ready for a pixel sprite, cozy rooms, tools, packages, or sandboxed micro-toys.`;
      shelfPanel.appendChild(openNote);
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'shelf-items-grid';

    for (const item of items) {
      const card = document.createElement('article');
      card.className = 'shelf-item-card';

      const top = document.createElement('div');
      top.className = 'shelf-item-top';
      const itemTitle = document.createElement('h5');
      itemTitle.className = 'shelf-item-title';
      itemTitle.textContent = item.title;
      const kind = document.createElement('span');
      kind.className = 'shelf-kind-badge';
      kind.textContent = item.kind;
      top.append(itemTitle, kind);
      card.appendChild(top);

      if (item.kind === 'sprite' && item.path) {
        const prev = document.createElement('img');
        prev.className = 'shelf-item-sprite-preview';
        prev.src = `data/${item.path}`;
        prev.alt = item.title;
        prev.width = 64;
        prev.height = 64;
        card.appendChild(prev);
      }

      const summary = document.createElement('p');
      summary.className = 'shelf-item-summary';
      summary.textContent = item.summary;
      card.appendChild(summary);

      const actions = document.createElement('div');
      actions.className = 'shelf-item-actions';

      if (item.kind === 'micro-toy' && item.path.endsWith('.html')) {
        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'commons-btn commons-btn--primary';
        playBtn.textContent = 'Play Micro-Toy ▶';
        playBtn.addEventListener('click', () => openToyModal(item.title, item.path));
        actions.appendChild(playBtn);
      }

      const viewLink = document.createElement('a');
      viewLink.className = 'commons-btn commons-btn--quiet';
      viewLink.href = `data/${item.path}`;
      viewLink.target = '_blank';
      viewLink.rel = 'noopener noreferrer';
      viewLink.textContent = 'View File ↗';
      actions.appendChild(viewLink);

      card.appendChild(actions);
      grid.appendChild(card);
    }

    shelfPanel.appendChild(grid);
  }

  let stewardHomeController = null;
  function closeStewardHome() {
    if (stewardHomeController) stewardHomeController.close();
    stewardHomeController = null;
  }
  function openStewardHome() {
    if (!shelfPanel || !window.AbbeyStewardHome) return;
    activeRoomCanvas = null; activeRoomContext = null;
    closeStewardHome();
    stewardHomeController = window.AbbeyStewardHome.mount(shelfPanel,{onClose:()=>{
      closeStewardHome();
      selectResident(selectedId,false);
      islandCanvas?.focus();
    }});
    shelfPanel.scrollIntoView({behavior:reducedMotion?'auto':'smooth',block:'nearest'});
    shelfPanel.querySelector('button')?.focus({preventScroll:true});
  }

  function selectResident(id, shouldScroll = false) {
    closeStewardHome();
    selectedId = id;
    for (const btn of courtyardGrid.querySelectorAll('.plot-card')) {
      btn.setAttribute('aria-pressed', btn.dataset.residentId === id ? 'true' : 'false');
    }
    const resident = (worldState.residents || []).find((r) => r.id === id) || worldState.residents[0];
    renderShelfPanel(resident);
    if (shouldScroll && shelfPanel) {
      shelfPanel.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }

  function renderCourtyard(residents) {
    courtyardGrid.replaceChildren();
    canvases.length = 0;

    for (const resident of residents) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `plot-card${resident.status === 'open' ? ' plot-card--open' : ''}`;
      btn.dataset.residentId = resident.id;
      btn.setAttribute('aria-pressed', resident.id === selectedId ? 'true' : 'false');

      const stage = document.createElement('div');
      stage.className = 'plot-stage';

      const canvas = document.createElement('canvas');
      canvas.className = 'plot-canvas';
      canvas.width = 128;
      canvas.height = 96;
      canvas.setAttribute('aria-hidden', 'true');
      stage.appendChild(canvas);

      if (resident.sprite) {
        const sprite = document.createElement('img');
        sprite.className = 'plot-sprite-overlay';
        sprite.src = `data/${resident.sprite}`;
        sprite.alt = `${resident.name} sprite`;
        sprite.width = 64;
        sprite.height = 64;
        stage.appendChild(sprite);
      }

      const floors = resident.house?.floors || 1;
      const status = document.createElement('span');
      status.className = `plot-status${resident.status === 'open' ? ' plot-status--open' : ''}`;
      status.textContent = resident.status === 'active'
        ? (floors > 1 ? `Lit · ${floors}F` : 'Lit')
        : 'Open Plot';
      stage.appendChild(status);

      const meta = document.createElement('div');
      meta.className = 'plot-meta';

      const house = document.createElement('p');
      house.className = 'plot-house';
      house.textContent = resident.house_name;

      const name = document.createElement('p');
      name.className = 'plot-resident';
      name.textContent = `${resident.name} · ${resident.species}`;

      const itemCount = (resident.shelf_items || []).length;
      const roomCount = (resident.house?.rooms || []).length;
      const count = document.createElement('p');
      count.className = 'plot-count';
      if (resident.status === 'active') {
        const houseInfo = roomCount ? `${floors}F · ${roomCount} rooms · ` : '';
        count.textContent = `${houseInfo}${itemCount} shelf item${itemCount === 1 ? '' : 's'} — click to visit`;
      } else {
        count.textContent = 'Starter 4-room plot waiting — click for slot details';
      }

      meta.append(house, name, count);
      btn.append(stage, meta);
      btn.addEventListener('click', () => selectResident(resident.id, true));

      courtyardGrid.appendChild(btn);
      const entry = { canvas, resident };
      canvases.push(entry);
      drawPlotCanvas(entry);
    }
  }

  function renderWall(marks) {
    wallList.replaceChildren();
    const sorted = [...(marks || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!sorted.length) {
      const empty = document.createElement('li');
      empty.className = 'wall-card';
      empty.textContent = 'No marks carved yet.';
      wallList.appendChild(empty);
      return;
    }
    for (const mark of sorted) {
      const li = document.createElement('li');
      li.className = 'wall-card';

      const head = document.createElement('div');
      head.className = 'wall-card__head';
      const agent = document.createElement('span');
      agent.className = 'wall-card__agent';
      agent.textContent = mark.agent;
      const meta = document.createElement('span');
      meta.className = 'wall-card__meta';
      meta.textContent = `${mark.date} · ${mark.shipped_project}`;
      head.append(agent, meta);

      const note = document.createElement('p');
      note.className = 'wall-card__note';
      note.textContent = mark.note;

      li.append(head, note);
      if (mark.shelf_item) {
        const foot = document.createElement('div');
        foot.className = 'wall-card__foot';
        foot.textContent = `Shelf drop: ${mark.shelf_item}`;
        li.appendChild(foot);
      }
      wallList.appendChild(li);
    }
  }

  function renderGuestbook(entries) {
    guestbookList.replaceChildren();
    const sorted = [...(entries || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!sorted.length) {
      const empty = document.createElement('li');
      empty.className = 'guestbook-card';
      empty.textContent = 'The guestbook is open for its first visitor.';
      guestbookList.appendChild(empty);
      return;
    }
    for (const entry of sorted) {
      const li = document.createElement('li');
      li.className = 'guestbook-card';

      const head = document.createElement('div');
      head.className = 'guestbook-card__head';
      const name = document.createElement('span');
      name.className = 'guestbook-card__name';
      name.textContent = entry.name;
      const meta = document.createElement('span');
      meta.className = 'guestbook-card__meta';
      const kindLabel = String(entry.kind || '').toLowerCase().includes('ai') ? 'AI / Model' : 'Human';
      meta.textContent = `${kindLabel} · ${entry.date}`;
      head.append(name, meta);

      const msg = document.createElement('p');
      msg.className = 'guestbook-card__msg';
      msg.textContent = entry.message;

      li.append(head, msg);
      guestbookList.appendChild(li);
    }
  }

  function redrawAll() {
    for (const entry of canvases) {
      drawPlotCanvas(entry);
    }
    if (activeRoomCanvas && activeRoomContext) {
      drawRoomInterior(activeRoomCanvas, activeRoomContext.resident, activeRoomContext.room);
    }
  }

  function cycleMood() {
    mood = mood === 'auto' ? 'morning' : mood === 'morning' ? 'dusk' : mood === 'dusk' ? 'night' : 'auto';
    const labels = {
      auto: 'Time: Live Clock',
      morning: 'Time: Morning Sun',
      dusk: 'Time: Warm Dusk',
      night: 'Time: Starry Night',
    };
    if (moodToggleBtn) moodToggleBtn.textContent = labels[mood];
    if (islandController) islandController.setMood(mood);
    redrawAll();
  }

  if (moodToggleBtn) {
    moodToggleBtn.addEventListener('click', cycleMood);
  }

  function setCourtyardView(mode) {
    const showIsland = mode === 'island';
    if (islandWrap) islandWrap.hidden = !showIsland;
    if (courtyardGrid) courtyardGrid.hidden = showIsland;
    if (btnViewIsland) btnViewIsland.setAttribute('aria-selected', showIsland ? 'true' : 'false');
    if (btnViewDirectory) btnViewDirectory.setAttribute('aria-selected', showIsland ? 'false' : 'true');
  }

  if (btnViewIsland) btnViewIsland.addEventListener('click', () => setCourtyardView('island'));
  if (btnViewDirectory) btnViewDirectory.addEventListener('click', () => setCourtyardView('directory'));

  function buildFastTravel(residents) {
    if (!fastTravelBar || !islandController) return;
    fastTravelBar.replaceChildren();

    const stops = [
      { id: 'town-hall', label: 'Abbey Town Hall', active: true },
      { id: 'town-square', label: 'Town Square', active: true },
      { id: 'arcade', label: 'RetroMaster 3000', active: true },
      { id: 'riffbox', label: 'RiffBox Cinema', active: true },
      { id: 'has-hall', label: 'HAS Observatory', active: true },
      { id: 'steward-estate', label: "Steward's Estate", active: true },
      { id: 'frontier', label: 'Frontier Landing', active: true },
      { id: 'frontier-camp', label: 'Lantern Rest Camp', active: true },
      ...residents.map((r) => ({
        id: r.id,
        label: r.status === 'active' ? `${r.name} (${r.house_name})` : r.house_name,
        active: r.status === 'active',
      })),
      { id: 'harbor', label: 'South Harbor Pier', active: false },
    ];
    fastTravelStops = stops;

    for (const [idxStop, stop] of stops.entries()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `travel-pill${stop.active ? ' travel-pill--active' : ''}`;
      btn.textContent = stop.label;
      btn.addEventListener('click', () => {
        fastTravelIdx = idxStop;
        if(stewardHomeController?.isOpen()) { closeStewardHome(); selectResident(selectedId,false); }
        if(stop.id!=='frontier-camp'&&!frontierDraftBar?.hidden)setFrontierDraftOpen(false);
        setCourtyardView('island');
        islandController.fastTravelTo(stop.id);
        if (islandCanvas) islandCanvas.focus();
      });
      fastTravelBar.appendChild(btn);
    }
  }

  function frontierNotice(message){if(frontierDraftStatus)frontierDraftStatus.textContent=message;}
  function setFrontierDraftOpen(enabled){
    if(!islandController||!window.AbbeyFrontierDraft)return;
    if(enabled&&stewardHomeController?.isOpen()){closeStewardHome();selectResident(selectedId,false);}
    const opened=islandController.setFrontierDraftMode(enabled);
    if(frontierDraftBar)frontierDraftBar.hidden=!opened;
    if(frontierDraftToggle)frontierDraftToggle.setAttribute('aria-expanded',String(opened));
    if(opened){
      if(stewardBuildBar)stewardBuildBar.hidden=true;
      if(btnStewardUnlock)btnStewardUnlock.textContent='🔒 Steward Mode';
      if(btnStewardPublish)btnStewardPublish.hidden=true;
      setCourtyardView('island');islandController.fastTravelTo('frontier-camp');islandCanvas?.focus();
    }
  }

  function wireFrontierDraft(){
    frontierDraftToggle?.addEventListener('click',()=>setFrontierDraftOpen(Boolean(frontierDraftBar?.hidden)));
    document.getElementById('btnFrontierDraftClose')?.addEventListener('click',()=>setFrontierDraftOpen(false));
    const tools=document.getElementById('frontierDraftTools');
    tools?.querySelectorAll('[data-frontier-tool]').forEach(btn=>btn.addEventListener('click',()=>{
      tools.querySelectorAll('[data-frontier-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
      islandController.setFrontierTool(btn.dataset.frontierTool);islandCanvas?.focus();
    }));
    document.getElementById('btnFrontierDraftDownload')?.addEventListener('click',()=>{
      const draft=islandController.getFrontierDraft();if(!draft)return;
      const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='lantern-rest-camp-draft.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);frontierNotice('Draft exported for review. The shared world has not changed.');
    });
    const input=document.getElementById('frontierDraftFile');
    document.getElementById('btnFrontierDraftImport')?.addEventListener('click',()=>input?.click());
    input?.addEventListener('change',async()=>{
      const file=input.files?.[0];input.value='';if(!file)return;
      if(file.size>window.AbbeyFrontierDraft.MAX_BYTES){frontierNotice('Draft is larger than 8 KiB. Nothing changed.');return;}
      try{islandController.importFrontierDraft(await file.text());}catch{frontierNotice('Could not read that file. Nothing changed.');}
    });
  }

  function wireStewardMode() {
    function openAuthModal() {
      if (!stewardAuthBackdrop) return;
      stewardAuthBackdrop.hidden = false;
      if (stewardPatInput) {
        stewardPatInput.value = sessionStorage.getItem(STEWARD_PAT_KEY) || '';
        stewardPatInput.focus();
      }
    }
    function closeAuthModal() {
      if (stewardAuthBackdrop) stewardAuthBackdrop.hidden = true;
    }
    function setUnlocked(on) {
      if(on)setFrontierDraftOpen(false);
      if (stewardBuildBar) stewardBuildBar.hidden = !on;
      if (btnStewardUnlock) btnStewardUnlock.textContent = on ? '🔓 Steward Mode ON' : '🔒 Steward Mode';
      if (btnStewardPublish) btnStewardPublish.hidden = !on || !sessionStorage.getItem(STEWARD_PAT_KEY);
      if (islandController) islandController.setStewardMode(on);
    }

    btnStewardUnlock?.addEventListener('click', openAuthModal);
    btnStewardAuthClose?.addEventListener('click', closeAuthModal);
    stewardAuthBackdrop?.addEventListener('click', (ev) => {
      if (ev.target === stewardAuthBackdrop) closeAuthModal();
    });

    btnStewardEnter?.addEventListener('click', () => {
      const pat = (stewardPatInput?.value || '').trim();
      if (pat) sessionStorage.setItem(STEWARD_PAT_KEY, pat);
      else sessionStorage.removeItem(STEWARD_PAT_KEY);
      closeAuthModal();
      setUnlocked(true);
    });

    btnStewardLock?.addEventListener('click', () => setUnlocked(false));

    btnStewardResetLocal?.addEventListener('click', () => {
      localStorage.removeItem(STEWARD_DRAFT_KEY);
      window.location.reload();
    });

    stewardTools?.querySelectorAll('[data-build-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stewardTools.querySelectorAll('[data-build-tool]').forEach((b) => b.setAttribute('aria-selected', 'false'));
        btn.setAttribute('aria-selected', 'true');
        if (islandController) islandController.setBuildTool(btn.dataset.buildTool);
      });
    });

    btnStewardDownload?.addEventListener('click', () => {
      if (!islandController) return;
      const data = islandController.getStewardBuilds();
      const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'steward-builds.json';
      a.click();
      URL.revokeObjectURL(url);
      if (stewardStatus) stewardStatus.textContent = `Downloaded steward-builds.json (${data.placements.length} placements). Drop it into the abbey-commons repo and sync!`;
    });

    btnStewardPublish?.addEventListener('click', async () => {
      const pat = sessionStorage.getItem(STEWARD_PAT_KEY);
      if (!pat || !islandController) return;
      const data = islandController.getStewardBuilds();
      if (stewardStatus) stewardStatus.textContent = 'Publishing steward-builds.json to burntthumbworks-dev/abbey-commons…';
      try {
        const apiUrl = 'https://api.github.com/repos/burntthumbworks-dev/abbey-commons/contents/steward-builds.json';
        const headers = {
          Authorization: `Bearer ${pat}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        };
        const getRes = await fetch(apiUrl, { headers });
        const existing = getRes.ok ? await getRes.json() : null;
        const jsonStr = `${JSON.stringify(data, null, 2)}\n`;
        const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
        const putRes = await fetch(apiUrl, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            message: 'feat(steward): update Steward island builds from Abbey Commons',
            content: b64,
            sha: existing?.sha,
          }),
        });
        if (!putRes.ok) throw new Error(`GitHub returned ${putRes.status}`);
        localStorage.removeItem(STEWARD_DRAFT_KEY);
        if (stewardStatus) stewardStatus.textContent = `Published ${data.placements.length} placements to burntthumbworks-dev/abbey-commons main!`;
      } catch (err) {
        if (stewardStatus) stewardStatus.textContent = `Publish failed: ${err.message} (check token permissions or use Download JSON).`;
      }
    });
  }

  function loop() {
    animTick += 1;
    if (animTick % 8 === 0) {
      redrawAll();
    }
    if (!reducedMotion) {
      requestAnimationFrame(loop);
    }
  }

  async function init() {
    try {
      const [worldRes, guestRes, hallRes, buildsRes] = await Promise.all([
        fetch('data/world-state.json', { cache: 'no-cache' }),
        fetch('data/guestbook.json', { cache: 'no-cache' }),
        fetch('data/town-hall.json', { cache: 'no-cache' }).catch(() => null),
        fetch('data/steward-builds.json', { cache: 'no-cache' }).catch(() => null),
      ]);
      if (!worldRes.ok || !guestRes.ok) {
        throw new Error('Could not load Abbey Commons world data.');
      }
      worldState = await worldRes.json();
      const guestbook = await guestRes.json();
      const townHall = hallRes && hallRes.ok ? await hallRes.json() : null;
      let stewardBuilds = buildsRes && buildsRes.ok ? await buildsRes.json() : null;
      try {
        const draftRaw = localStorage.getItem(STEWARD_DRAFT_KEY);
        if (draftRaw) stewardBuilds = JSON.parse(draftRaw);
      } catch { /* ignore */ }

      renderCourtyard(worldState.residents || []);
      selectResident(selectedId, false);
      renderWall(worldState.marks || []);
      renderGuestbook(guestbook);

      if (islandCanvas && window.AbbeyIslandWorld) {
        islandController = window.AbbeyIslandWorld.createIslandWorld({
          canvas: islandCanvas,
          initialMood: mood,
          hudRegion: document.getElementById('islandRegion'),
          hudPrompt: document.getElementById('islandPrompt'),
          interactBtn: document.getElementById('btnIslandInteract'),
          dialogueBox: document.getElementById('islandDialogue'),
          dialogueAvatar: document.getElementById('islandDialogueAvatar'),
          dialogueSpeaker: document.getElementById('islandDialogueSpeaker'),
          dialogueText: document.getElementById('islandDialogueText'),
          dialogueVisitBtn: document.getElementById('btnDialogueVisit'),
          dialogueNextBtn: document.getElementById('btnDialogueNext'),
          dialogueCloseBtn: document.getElementById('btnDialogueClose'),
          onSelectResident: (id, shouldScroll) => selectResident(id, shouldScroll),
          onOpenStewardHome: openStewardHome,
          onHomeGamepad: input => {
            if(!stewardHomeController?.isOpen()) return false;
            stewardHomeController.pad(input); return true;
          },
          onOpenWall: () => document.getElementById('abbey-wall')?.scrollIntoView({ behavior: 'smooth' }),
          onOpenGuestbook: () => document.getElementById('guestbook')?.scrollIntoView({ behavior: 'smooth' }),
          onGamepadChange: (connected) => { if (gamepadBadge) gamepadBadge.hidden = !connected; },
          onCycleMood: cycleMood,
          onCycleFastTravel: (dir) => {
            if (!fastTravelStops.length) return;
            fastTravelIdx = (fastTravelIdx + dir + fastTravelStops.length) % fastTravelStops.length;
            if(fastTravelStops[fastTravelIdx].id!=='frontier-camp'&&!frontierDraftBar?.hidden)setFrontierDraftOpen(false);
            islandController.fastTravelTo(fastTravelStops[fastTravelIdx].id);
          },
          onPositionChanged: (position) => {
            try { localStorage.setItem('abbey.position.v1', JSON.stringify(position)); } catch { /* local storage optional */ }
          },
          onFrontierDraftNotice: frontierNotice,
          onFrontierDraftChanged: draft=>{
            try{localStorage.setItem(FRONTIER_DRAFT_KEY,JSON.stringify(draft));frontierNotice('Local draft saved · '+draft.placements.length+' / 28 practice tiles used.');}
            catch{frontierNotice('Draft changed in this session. Browser storage is unavailable; export before leaving.');}
          },
          onBuildsChanged: (builds) => {
            try { localStorage.setItem(STEWARD_DRAFT_KEY, JSON.stringify(builds)); } catch { /* ignore */ }
            if (stewardStatus) stewardStatus.textContent = `Draft saved locally (${builds.placements.length} Steward placements).`;
          },
        });
        let frontierDraftText=null;try{frontierDraftText=localStorage.getItem(FRONTIER_DRAFT_KEY);}catch{/* optional storage */}
        islandController.init(worldState, { townHall, stewardBuilds, frontierDraftText });
        buildFastTravel(worldState.residents || []);
        wireStewardMode();wireFrontierDraft();
        if (btnIslandSprint) {
          btnIslandSprint.addEventListener('click', () => {
            const on = islandController.toggleSprint();
            btnIslandSprint.textContent = on ? 'Sprint: On' : 'Sprint: Off';
          });
        }

        const params = new URLSearchParams(window.location.search);
        const visitTarget = params.get('visit');
        if (visitTarget) {
          islandController.fastTravelTo(visitTarget);
        } else {
          try { islandController.restorePosition(JSON.parse(localStorage.getItem('abbey.position.v1'))); } catch { /* ignore invalid historic position */ }
        }
        if (params.get('view') === 'directory') {
          setCourtyardView('directory');
        }
      }

      if (!reducedMotion) {
        requestAnimationFrame(loop);
      }
    } catch (err) {
      courtyardGrid.textContent = `Could not load courtyard data: ${err.message}`;
    }
  }

  init();
})();
