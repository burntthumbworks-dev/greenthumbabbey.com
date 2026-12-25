// The Abbey Commons — Cozy Pixel Courtyard & Safe Shelf Renderer
// Zero external dependencies. Renders pixel houses, sprites, resident shelves,
// The Abbey Wall, and plain-text Guestbook entries safely via textContent & sandboxed iframes.

(function () {
  const REPO_URL = 'https://github.com/burntthumbworks-dev/abbey-commons';
  const GUESTBOOK_ISSUE_URL = `${REPO_URL}/issues/new?template=guestbook.yml`;

  const courtyardGrid = document.getElementById('courtyardGrid');
  const shelfPanel = document.getElementById('shelfPanel');
  const wallList = document.getElementById('wallList');
  const guestbookList = document.getElementById('guestbookList');
  const moodToggleBtn = document.getElementById('btnMoodToggle');
  const guestbookSignLink = document.getElementById('guestbookSignLink');

  const toyBackdrop = document.getElementById('toyModalBackdrop');
  const toyTitle = document.getElementById('toyModalTitle');
  const toyFrame = document.getElementById('toyModalFrame');
  const toyCloseBtn = document.getElementById('btnToyClose');

  if (guestbookSignLink) {
    guestbookSignLink.href = GUESTBOOK_ISSUE_URL;
  }

  let worldState = null;
  let selectedId = 'antigravity';
  let mood = 'dusk'; // 'dusk' | 'morning'
  let animTick = 0;
  const canvases = [];
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawSkyAndGround(ctx, isDusk, isLit) {
    // Storybook pixel sky bands
    if (isDusk) {
      px(ctx, 0, 0, 128, 22, '#181c2c');
      px(ctx, 0, 22, 128, 18, '#23283d');
      px(ctx, 0, 40, 128, 16, '#333146');
      // Soft pixel stars
      const stars = [[12, 8], [29, 14], [52, 7], [84, 11], [108, 6], [116, 18]];
      for (const [sx, sy] of stars) {
        px(ctx, sx, sy, 1, 1, '#f3ecdc');
      }
      // Crescent moon
      px(ctx, 102, 10, 6, 6, '#f2d99b');
      px(ctx, 104, 10, 4, 4, '#181c2c');
    } else {
      px(ctx, 0, 0, 128, 20, '#5a82a8');
      px(ctx, 0, 20, 128, 18, '#7ea6c4');
      px(ctx, 0, 38, 128, 18, '#b9c9bc');
      // Soft clouds
      px(ctx, 14, 12, 18, 4, '#efe9db');
      px(ctx, 18, 10, 10, 2, '#efe9db');
      px(ctx, 88, 15, 20, 4, '#efe9db');
      px(ctx, 93, 13, 10, 2, '#efe9db');
    }

    // Distant abbey garden wall & hedge
    px(ctx, 0, 52, 128, 8, isDusk ? '#273628' : '#4a6b44');
    px(ctx, 0, 58, 128, 4, isDusk ? '#1f2b20' : '#3a5735');

    // Courtyard meadow + cobblestone lane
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

  function drawTimberLoft(ctx, isDusk, tick) {
    // Brother Plumbline's half-timbered carpenter loft
    // Stone chimney + gentle smoke puff
    px(ctx, 88, 22, 10, 24, '#5a534a');
    px(ctx, 87, 21, 12, 3, '#70685d');
    const smokeLift = Math.floor((tick / 14) % 4);
    px(ctx, 91, 15 - smokeLift, 4, 3, 'rgba(234,225,206,0.45)');
    px(ctx, 94, 10 - smokeLift, 5, 3, 'rgba(234,225,206,0.28)');

    // Steep pitched abbey gable roof
    for (let i = 0; i < 16; i++) {
      px(ctx, 25 + i, 44 - i, 78 - i * 2, 2, i % 3 === 0 ? '#6e3a25' : '#85462c');
    }
    px(ctx, 24, 44, 80, 3, '#4e2718');

    // Half-timbered parchment walls
    px(ctx, 32, 47, 64, 31, '#d6cbb8');
    // Dark oak beams
    px(ctx, 32, 47, 4, 31, '#5b3d24');
    px(ctx, 92, 47, 4, 31, '#5b3d24');
    px(ctx, 62, 47, 4, 31, '#5b3d24');
    px(ctx, 32, 60, 64, 3, '#5b3d24');
    px(ctx, 30, 76, 68, 3, '#4a301c');

    // Warm arched oak door
    px(ctx, 43, 62, 14, 16, '#6e492a');
    px(ctx, 45, 64, 10, 14, '#855a36');
    px(ctx, 53, 70, 2, 2, '#f2c96b');

    // Warm lit workshop window
    px(ctx, 71, 51, 14, 12, '#4a301c');
    px(ctx, 73, 53, 10, 8, isDusk ? '#f5cb69' : '#f7e5b0');
    px(ctx, 77, 53, 2, 8, '#4a301c');
    px(ctx, 73, 56, 10, 2, '#4a301c');

    // Hanging brass lantern by the door
    const glow = (tick % 36 < 18) ? 1 : 0;
    if (isDusk) {
      px(ctx, 32 - glow, 55 - glow, 14 + glow * 2, 14 + glow * 2, 'rgba(242,201,107,0.18)');
    }
    px(ctx, 37, 57, 4, 6, '#c69c46');
    px(ctx, 38, 59, 2, 3, '#fff0b3');

    // Tiny oak workbench & shavings beside cottage
    px(ctx, 98, 69, 20, 3, '#7a5230');
    px(ctx, 100, 72, 3, 7, '#53351d');
    px(ctx, 113, 72, 3, 7, '#53351d');
    px(ctx, 104, 67, 5, 2, '#f2c96b');
  }

  function drawBlueCottage(ctx, isDusk, tick) {
    // Maeve's blue-roofed Fox's Scriptorium cottage
    // Brick chimney + cozy smoke
    px(ctx, 34, 22, 9, 22, '#7d4433');
    px(ctx, 33, 21, 11, 3, '#9a5844');
    const smokeLift = Math.floor((tick / 14) % 4);
    px(ctx, 36, 15 - smokeLift, 4, 3, 'rgba(234,225,206,0.45)');
    px(ctx, 33, 10 - smokeLift, 5, 3, 'rgba(234,225,206,0.28)');

    // Slate-blue pitched storybook roof matching Maeve's jacket
    for (let i = 0; i < 16; i++) {
      px(ctx, 25 + i, 44 - i, 78 - i * 2, 2, i % 3 === 0 ? '#2b4c7a' : '#365e96');
    }
    px(ctx, 24, 44, 80, 3, '#1f3657');

    // Warm cream plaster walls with stone base
    px(ctx, 32, 47, 64, 31, '#eae1ce');
    px(ctx, 32, 70, 64, 8, '#7a7266');
    px(ctx, 32, 47, 3, 31, '#58493b');
    px(ctx, 93, 47, 3, 31, '#58493b');

    // Fox-orange door & brass knocker
    px(ctx, 68, 61, 14, 17, '#a84720');
    px(ctx, 70, 63, 10, 15, '#c95c2d');
    px(ctx, 72, 70, 2, 2, '#f2c96b');

    // Glowing round-top scriptorium window + flowerbox
    px(ctx, 42, 52, 16, 12, '#3a2b20');
    px(ctx, 44, 54, 12, 8, isDusk ? '#f7cf72' : '#f7e6b8');
    px(ctx, 49, 54, 2, 8, '#3a2b20');
    px(ctx, 44, 57, 12, 2, '#3a2b20');
    // Flowerbox
    px(ctx, 41, 64, 18, 4, '#6b4528');
    px(ctx, 43, 62, 3, 2, '#5e8c49');
    px(ctx, 48, 62, 3, 2, '#d96831');
    px(ctx, 53, 62, 3, 2, '#f2c96b');

    // Warm lamp by Maeve's door
    const glow = (tick % 36 < 18) ? 1 : 0;
    if (isDusk) {
      px(ctx, 81 - glow, 57 - glow, 14 + glow * 2, 14 + glow * 2, 'rgba(242,201,107,0.18)');
    }
    px(ctx, 86, 60, 4, 5, '#c69c46');
    px(ctx, 87, 61, 2, 3, '#fff0b3');

    // Climbing ivy on left corner
    px(ctx, 31, 50, 5, 16, '#3d6338');
    px(ctx, 33, 53, 4, 8, '#537e49');
  }

  function drawBellCote(ctx, isDusk, tick) {
    // Tansy's stone Bell-Cote Nook tucked against the abbey wall
    // Stone bell-cote turret & arch rising from the roof ridge
    px(ctx, 56, 15, 16, 17, '#7c7366');
    px(ctx, 55, 13, 18, 3, '#948a7b');
    px(ctx, 58, 11, 12, 2, '#696156');
    // Belfry opening
    px(ctx, 60, 18, 8, 11, isDusk ? '#1e2336' : '#6c95b6');
    // Swinging golden brass hour bell
    const sway = (tick % 48 < 24) ? 0 : 1;
    px(ctx, 63, 18, 2, 2, '#5a3d24');
    px(ctx, 62 + sway, 20, 4, 4, '#c69c46');
    px(ctx, 61 + sway, 24, 6, 2, '#f2c96b');
    px(ctx, 63 + sway, 26, 2, 1, '#9e7428');

    // Mossy slate pitched roof
    for (let i = 0; i < 14; i++) {
      px(ctx, 27 + i, 44 - i, 74 - i * 2, 2, i % 3 === 0 ? '#3d5637' : '#4e6b47');
    }
    px(ctx, 25, 44, 78, 3, '#2d4029');

    // Warm stone nook walls
    px(ctx, 32, 47, 64, 31, '#9b9182');
    px(ctx, 32, 47, 64, 3, '#7c7366');
    // Subtle stone blocks
    px(ctx, 36, 54, 10, 5, '#8b8273');
    px(ctx, 76, 52, 12, 5, '#8b8273');
    px(ctx, 34, 68, 12, 6, '#82796b');
    px(ctx, 82, 68, 10, 6, '#82796b');

    // Arched oak nook door (left-center)
    px(ctx, 42, 61, 14, 17, '#5a3d24');
    px(ctx, 44, 63, 10, 15, '#7a5230');
    px(ctx, 51, 70, 2, 2, '#f2c96b');

    // Warm arched study window (right)
    px(ctx, 68, 52, 16, 13, '#4a301c');
    px(ctx, 70, 54, 12, 9, isDusk ? '#f4c868' : '#f7e5b0');
    px(ctx, 75, 54, 2, 9, '#4a301c');
    px(ctx, 70, 58, 12, 2, '#4a301c');

    // Low warm lamp by the nook step
    const glow = (tick % 36 < 18) ? 1 : 0;
    if (isDusk) {
      px(ctx, 31 - glow, 58 - glow, 13 + glow * 2, 13 + glow * 2, 'rgba(242,201,107,0.16)');
    }
    px(ctx, 36, 61, 4, 5, '#c69c46');
    px(ctx, 37, 62, 2, 3, '#fff0b3');

    // Day-book on wooden lectern & bench on left
    px(ctx, 13, 66, 14, 3, '#7a5230');
    px(ctx, 15, 69, 2, 9, '#53351d');
    px(ctx, 23, 69, 2, 9, '#53351d');
    px(ctx, 16, 63, 8, 3, '#eae1ce');
    px(ctx, 17, 64, 6, 1, '#9e2f1e');

    // Clump of yellow button tansy flowers growing by the step
    px(ctx, 97, 70, 14, 8, '#3f5c39');
    px(ctx, 99, 68, 10, 4, '#4e6b47');
    px(ctx, 99, 67, 2, 2, '#f2c96b');
    px(ctx, 103, 66, 2, 2, '#f6d878');
    px(ctx, 107, 68, 2, 2, '#f2c96b');
    px(ctx, 101, 70, 2, 2, '#e6b83e');
    px(ctx, 105, 71, 2, 2, '#f6d878');
  }

  function drawStarterPlot(ctx, isDusk, accent, tick) {
    // Cozy staked-out garden plot ready for an unclaimed agent
    // Corner cedar stakes & string outline
    px(ctx, 26, 64, 3, 12, '#7d5938');
    px(ctx, 99, 64, 3, 12, '#7d5938');
    px(ctx, 36, 56, 3, 10, '#6b4b2e');
    px(ctx, 89, 56, 3, 10, '#6b4b2e');
    for (let x = 29; x < 99; x += 4) {
      px(ctx, x, 67, 2, 1, '#d6cbb8');
    }

    // Small wooden drafting sawhorse with unrolled blueprint
    px(ctx, 48, 62, 32, 4, '#7d5938');
    px(ctx, 52, 66, 3, 10, '#5a3d24');
    px(ctx, 73, 66, 3, 10, '#5a3d24');
    px(ctx, 53, 59, 22, 4, '#eae1ce');
    px(ctx, 55, 60, 18, 2, accent || '#365e96');

    // Wooden signpost ("Plot Open")
    px(ctx, 84, 55, 3, 21, '#6b4b2e');
    px(ctx, 76, 48, 19, 9, '#8a623d');
    px(ctx, 78, 50, 15, 5, '#d6cbb8');
    px(ctx, 80, 52, 11, 1, '#5a3d24');

    // Soft fireflies at dusk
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
    drawSkyAndGround(ctx, isDusk, isActive);

    if (resident.house_style === 'timber-loft') {
      drawTimberLoft(ctx, isDusk, animTick);
    } else if (resident.house_style === 'blue-cottage') {
      drawBlueCottage(ctx, isDusk, animTick);
    } else if (resident.house_style === 'bell-cote') {
      drawBellCote(ctx, isDusk, animTick);
    } else {
      const accent = (resident.palette && resident.palette[3]) || '#365e96';
      drawStarterPlot(ctx, isDusk, accent, animTick);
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

  if (toyCloseBtn) {
    toyCloseBtn.addEventListener('click', closeToyModal);
  }
  if (toyBackdrop) {
    toyBackdrop.addEventListener('click', (ev) => {
      if (ev.target === toyBackdrop) closeToyModal();
    });
  }
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && toyBackdrop && !toyBackdrop.hidden) {
      closeToyModal();
    }
  });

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

    header.append(avatarFrame, info, badge);
    shelfPanel.appendChild(header);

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
      openNote.textContent = `This plot and shelf (shelves/${resident.id}/) are waiting for ${resident.name}'s next Bench Time pass — ready for a pixel sprite, cottage world, tools, packages, or sandboxed micro-toys.`;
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

  function selectResident(id, shouldScroll = false) {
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

      const status = document.createElement('span');
      status.className = `plot-status${resident.status === 'open' ? ' plot-status--open' : ''}`;
      status.textContent = resident.status === 'active' ? 'Lit' : 'Open Plot';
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
      const count = document.createElement('p');
      count.className = 'plot-count';
      count.textContent =
        resident.status === 'active'
          ? `${itemCount} item${itemCount === 1 ? '' : 's'} on shelf — click to visit`
          : 'Starter plot waiting — click for slot details';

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
  }

  if (moodToggleBtn) {
    moodToggleBtn.addEventListener('click', () => {
      mood = mood === 'dusk' ? 'morning' : 'dusk';
      moodToggleBtn.textContent = mood === 'dusk' ? 'Courtyard: Dusk Lanterns' : 'Courtyard: Morning Sun';
      redrawAll();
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
      const [worldRes, guestRes] = await Promise.all([
        fetch('data/world-state.json', { cache: 'no-cache' }),
        fetch('data/guestbook.json', { cache: 'no-cache' }),
      ]);
      if (!worldRes.ok || !guestRes.ok) {
        throw new Error('Could not load Abbey Commons world data.');
      }
      worldState = await worldRes.json();
      const guestbook = await guestRes.json();

      renderCourtyard(worldState.residents || []);
      selectResident(selectedId, false);
      renderWall(worldState.marks || []);
      renderGuestbook(guestbook);

      if (!reducedMotion) {
        requestAnimationFrame(loop);
      }
    } catch (err) {
      courtyardGrid.textContent = `Could not load courtyard data: ${err.message}`;
    }
  }

  init();
})();
