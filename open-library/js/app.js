import { ABBEY_READING_LISTS, ALL_ABBEY_BOOKS, resolveAbbeyShelfId } from './abbey-lists.js?v=13';
import {
  CURATED_SUBJECTS,
  fetchSubject,
  fetchWorkDetails,
  getCoverUrl,
  getLibbySearchUrl,
  getOpenLibraryWorkUrl,
  getWorldCatSearchUrl,
  isSafeExternalUrl,
  sanitizeLibbySlug,
  searchBooks
} from './api.js?v=13';
import { canBookBeReadInApp, loadBookForReader, paginateChapterIntoBookPages } from './reader.js?v=14';
import {
  exportLibraryJson,
  getPrefs,
  getReadingProgress,
  getSavedCount,
  getShelfBooks,
  getShelfEntry,
  importLibraryJson,
  recordRecent,
  saveReadingProgress,
  setBookShelf,
  updateBookMeta,
  updatePrefs
} from './storage.js?v=13';
import { initTvNavigation } from './tv-nav.js?v=13';
import {
  ChapterTtsController,
  TTS_RATE_OPTIONS,
  formatTtsRate,
  formatVoiceOptionLabel
} from './tts.js?v=1';

const SEARCH_DEBOUNCE_MS = 450;
const MAX_SEARCH_QUERY_LEN = 100;
let searchDebounceTimer = null;

const state = {
  view: 'abbey',
  abbeyListId: 'all',
  subject: 'starter_classics',
  discoverLoaded: false,
  shelfFilter: 'all',
  searchQuery: '',
  searchPage: 1,
  searchTotal: 0,
  searchResults: [],
  activeBook: null,
  lastFocusedBeforeModal: null,
  lastFocusedBeforeLibby: null,
  deferredInstallPrompt: null,
  readerBook: null,
  readerData: null,
  readerChapterIndex: 0,
  readerPages: [],
  readerPageIndex: 0,
  readerPageMetrics: null,
  readerLoadToken: 0
};

const el = {
  navButtons: () => document.querySelectorAll('[data-view]'),
  views: () => document.querySelectorAll('.view'),
  sidebarSubjects: document.getElementById('sidebarSubjects'),
  sidebarShelfCount: document.getElementById('sidebarShelfCount'),
  sidebarLibbyStatus: document.getElementById('sidebarLibbyStatus'),
  btnLibbySettings: document.getElementById('btnLibbySettings'),
  btnLibbyMobile: document.getElementById('btnLibbyMobile'),
  btnHeroLibby: document.getElementById('btnHeroLibby'),
  btnHeroDiscover: document.getElementById('btnHeroDiscover'),
  btnInstallPwa: document.getElementById('btnInstallPwa'),
  btnTvMode: document.getElementById('btnTvMode'),
  btnTvModeMobile: document.getElementById('btnTvModeMobile'),
  tvModeLabel: document.getElementById('tvModeLabel'),
  btnTheme: document.getElementById('btnTheme'),
  btnThemeMobile: document.getElementById('btnThemeMobile'),
  themeLabel: document.getElementById('themeLabel'),
  globalSearchForm: document.getElementById('globalSearchForm'),
  searchInput: document.getElementById('searchInput'),
  accessButtons: () => document.querySelectorAll('#accessFilterGroup [data-access]'),
  abbeyListTabs: document.getElementById('abbeyListTabs'),
  abbeyListTitle: document.getElementById('abbeyListTitle'),
  abbeyListSubtitle: document.getElementById('abbeyListSubtitle'),
  abbeyListMeta: document.getElementById('abbeyListMeta'),
  abbeyGrid: document.getElementById('abbeyGrid'),
  subjectChips: document.getElementById('subjectChips'),
  discoverGridTitle: document.getElementById('discoverGridTitle'),
  discoverMeta: document.getElementById('discoverMeta'),
  discoverGrid: document.getElementById('discoverGrid'),
  searchHeading: document.getElementById('searchHeading'),
  searchMeta: document.getElementById('searchMeta'),
  searchGrid: document.getElementById('searchGrid'),
  searchLoadMoreWrap: document.getElementById('searchLoadMoreWrap'),
  btnLoadMoreSearch: document.getElementById('btnLoadMoreSearch'),
  shelfTabs: () => document.querySelectorAll('.shelf-tabs [data-shelf]'),
  shelfGrid: document.getElementById('shelfGrid'),
  btnExportShelf: document.getElementById('btnExportShelf'),
  importShelfInput: document.getElementById('importShelfInput'),
  bookModal: document.getElementById('bookModal'),
  btnCloseModal: document.getElementById('btnCloseModal'),
  modalBody: document.getElementById('modalBody'),
  libbyModal: document.getElementById('libbyModal'),
  btnCloseLibbyModal: document.getElementById('btnCloseLibbyModal'),
  libbySlugForm: document.getElementById('libbySlugForm'),
  libbySlugInput: document.getElementById('libbySlugInput'),
  btnClearLibbySlug: document.getElementById('btnClearLibbySlug'),
  readerOverlay: document.getElementById('readerOverlay'),
  btnCloseReader: document.getElementById('btnCloseReader'),
  readerTitle: document.getElementById('readerTitle'),
  btnReaderTextLittle: document.getElementById('btnReaderTextLittle'),
  btnReaderTextBig: document.getElementById('btnReaderTextBig'),
  readerFontSelect: document.getElementById('readerFontSelect'),
  btnReaderTts: document.getElementById('btnReaderTts'),
  btnReaderToc: document.getElementById('btnReaderToc'),
  readerProgressFill: document.getElementById('readerProgressFill'),
  readerTtsBar: document.getElementById('readerTtsBar'),
  btnTtsPlayPause: document.getElementById('btnTtsPlayPause'),
  btnTtsStop: document.getElementById('btnTtsStop'),
  ttsStatusText: document.getElementById('ttsStatusText'),
  ttsRateSelect: document.getElementById('ttsRateSelect'),
  ttsVoiceSelect: document.getElementById('ttsVoiceSelect'),
  btnCloseReaderTts: document.getElementById('btnCloseReaderTts'),
  readerTocDrawer: document.getElementById('readerTocDrawer'),
  btnCloseReaderToc: document.getElementById('btnCloseReaderToc'),
  readerTocList: document.getElementById('readerTocList'),
  readerPageStage: document.getElementById('readerPageStage'),
  readerStateContainer: document.getElementById('readerStateContainer'),
  bookBindingFrame: document.getElementById('bookBindingFrame'),
  bookSpread: document.getElementById('bookSpread'),
  bookPageLeft: document.getElementById('bookPageLeft'),
  bookPageLeftHeader: document.getElementById('bookPageLeftHeader'),
  bookPageLeftBody: document.getElementById('bookPageLeftBody'),
  bookPageLeftFooter: document.getElementById('bookPageLeftFooter'),
  bookPageRight: document.getElementById('bookPageRight'),
  bookPageRightHeader: document.getElementById('bookPageRightHeader'),
  bookPageRightBody: document.getElementById('bookPageRightBody'),
  bookPageRightFooter: document.getElementById('bookPageRightFooter'),
  readerBottomBar: document.getElementById('readerBottomBar'),
  btnReaderPrev: document.getElementById('btnReaderPrev'),
  readerPageStatus: document.getElementById('readerPageStatus'),
  btnReaderNext: document.getElementById('btnReaderNext'),
  toast: document.getElementById('toast')
};

function createEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function sanitizeSearchQuery(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SEARCH_QUERY_LEN);
}

function syncUrlState() {
  try {
    const url = new URL(window.location.href);
    if (state.view === 'abbey') {
      url.searchParams.delete('q');
      if (state.abbeyListId && state.abbeyListId !== 'all') {
        url.searchParams.set('shelf', state.abbeyListId);
      } else {
        url.searchParams.delete('shelf');
      }
    } else if (state.view === 'search') {
      url.searchParams.delete('shelf');
      const cleanQuery = sanitizeSearchQuery(state.searchQuery);
      if (cleanQuery) {
        url.searchParams.set('q', cleanQuery);
      } else {
        url.searchParams.delete('q');
      }
    } else {
      url.searchParams.delete('shelf');
      url.searchParams.delete('q');
    }

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore history API restrictions in opaque origins
  }
}

function createCoverFallback(title, authorText, year) {
  const fallback = createEl('div', 'cover-fallback');
  const frame = createEl('div', 'cover-fallback-frame');
  frame.appendChild(createEl('span', 'cover-fallback-title', title));

  const meta = createEl('div', 'cover-fallback-meta');
  meta.appendChild(createEl('span', 'cover-fallback-author', authorText));
  if (year) {
    meta.appendChild(createEl('span', 'cover-fallback-year', year < 0 ? `${Math.abs(year)} BCE` : String(year)));
  }
  frame.appendChild(meta);
  fallback.appendChild(frame);
  return fallback;
}

function createSafeExternalLink(href, label, className, expectedHost = null) {
  const safeHref = isSafeExternalUrl(href, expectedHost) ? href : 'https://openlibrary.org';
  const link = createEl('a', className, label);
  link.href = safeHref;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.dataset.focusable = 'true';
  return link;
}

function renderEmptyState(container, message) {
  container.replaceChildren(createEl('div', 'empty-state', message));
}

let toastTimer = null;
function showToast(message) {
  el.toast.textContent = message;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, 2800);
}

function shelfLabel(shelf) {
  if (shelf === 'reading') return 'Reading';
  if (shelf === 'want') return 'Want';
  if (shelf === 'finished') return 'Finished';
  return '';
}

function syncBodyScrollLock() {
  const anyOpen = !el.bookModal.hidden || !el.libbyModal.hidden || !el.readerOverlay.hidden;
  document.body.classList.toggle('modal-open', anyOpen);
}

function applyPrefs() {
  const prefs = getPrefs();
  const isCandlelight = prefs.theme === 'candlelight';
  document.body.classList.toggle('theme-candlelight', isCandlelight);
  document.body.classList.toggle('tv-mode', Boolean(prefs.tvMode));

  el.themeLabel.textContent = isCandlelight ? 'Candlelight' : 'Parchment';
  el.btnTheme.setAttribute('aria-pressed', String(isCandlelight));

  el.tvModeLabel.textContent = prefs.tvMode ? 'On' : 'Off';
  el.btnTvMode.setAttribute('aria-pressed', String(Boolean(prefs.tvMode)));

  el.sidebarLibbyStatus.textContent = prefs.libbySlug
    ? `Saved: ${prefs.libbySlug}`
    : 'Not set · Global locator';

  const currentAccess = prefs.accessFilter || 'all';
  el.accessButtons().forEach((btn) => {
    const isActive = btn.dataset.access === currentAccess;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  const textMode = prefs.readerTextMode === 'big' ? 'big' : 'little';
  el.readerOverlay.classList.toggle('reader-text-big', textMode === 'big');
  el.readerOverlay.classList.toggle('reader-text-little', textMode === 'little');
  el.btnReaderTextLittle.classList.toggle('active', textMode === 'little');
  el.btnReaderTextLittle.setAttribute('aria-pressed', String(textMode === 'little'));
  el.btnReaderTextBig.classList.toggle('active', textMode === 'big');
  el.btnReaderTextBig.setAttribute('aria-pressed', String(textMode === 'big'));

  const fontFamily = prefs.readerFontFamily === 'sans' ? 'sans' : 'serif';
  el.readerOverlay.classList.toggle('reader-font-sans', fontFamily === 'sans');
  el.readerOverlay.classList.toggle('reader-font-serif', fontFamily === 'serif');
  if (el.readerFontSelect) {
    el.readerFontSelect.value = fontFamily;
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isCandlelight ? '#141816' : '#F8F5EE');
  }
}

function toggleTheme() {
  const prefs = getPrefs();
  const next = prefs.theme === 'candlelight' ? 'parchment' : 'candlelight';
  updatePrefs({ theme: next });
  applyPrefs();
  showToast(next === 'candlelight' ? 'Candlelight Mode enabled' : 'Parchment Reading Room theme enabled');
}

function toggleTvMode() {
  const prefs = getPrefs();
  const next = !prefs.tvMode;
  updatePrefs({ tvMode: next });
  applyPrefs();
  clearReaderPageCaches();
  if (!el.readerOverlay.hidden && state.readerData) {
    const wasSpeaking = readerTtsState.status === 'speaking';
    if (wasSpeaking || readerTtsState.status === 'paused') {
      chapterTts.stop({ silent: true });
      readerTtsState = { status: 'idle', pageIndex: state.readerPageIndex };
    }
    const prog = computeReaderProgress();
    requestAnimationFrame(() => {
      if (!el.readerOverlay.hidden && state.readerData) {
        goToReaderChapter(state.readerChapterIndex, { ratio: prog.scrollRatio }, { persist: false });
        if (wasSpeaking) {
          const ch = state.readerData.chapters[state.readerChapterIndex];
          chapterTts.startChapter(ch, state.readerPages, state.readerPageIndex);
        } else {
          updateReaderTtsUi();
        }
      }
    });
  }
  showToast(next ? 'TV / Remote Mode enabled — use Arrow keys & Enter' : 'TV Mode turned off');
}

function setReaderTextMode(mode) {
  const clean = mode === 'big' ? 'big' : 'little';
  const prev = getPrefs().readerTextMode;
  updatePrefs({ readerTextMode: clean });
  applyPrefs();
  if (prev !== clean && !el.readerOverlay.hidden && state.readerData) {
    const wasSpeaking = readerTtsState.status === 'speaking';
    if (wasSpeaking || readerTtsState.status === 'paused') {
      chapterTts.stop({ silent: true });
      readerTtsState = { status: 'idle', pageIndex: state.readerPageIndex };
    }
    clearReaderPageCaches();
    const prog = computeReaderProgress();
    requestAnimationFrame(() => {
      if (!el.readerOverlay.hidden && state.readerData) {
        goToReaderChapter(state.readerChapterIndex, { ratio: prog.scrollRatio }, { persist: true });
        if (wasSpeaking) {
          const ch = state.readerData.chapters[state.readerChapterIndex];
          chapterTts.startChapter(ch, state.readerPages, state.readerPageIndex);
        } else {
          updateReaderTtsUi();
        }
      }
    });
  }
  showToast(clean === 'big' ? 'Big Text Mode' : 'Little Text Mode');
}

function setReaderFontFamily(family) {
  const clean = family === 'sans' ? 'sans' : 'serif';
  const prev = getPrefs().readerFontFamily === 'sans' ? 'sans' : 'serif';
  updatePrefs({ readerFontFamily: clean });
  applyPrefs();
  if (prev !== clean && !el.readerOverlay.hidden && state.readerData) {
    const wasSpeaking = readerTtsState.status === 'speaking';
    if (wasSpeaking || readerTtsState.status === 'paused') {
      chapterTts.stop({ silent: true });
      readerTtsState = { status: 'idle', pageIndex: state.readerPageIndex };
    }
    clearReaderPageCaches();
    const prog = computeReaderProgress();
    requestAnimationFrame(() => {
      if (!el.readerOverlay.hidden && state.readerData) {
        goToReaderChapter(state.readerChapterIndex, { ratio: prog.scrollRatio }, { persist: true });
        if (wasSpeaking) {
          const ch = state.readerData.chapters[state.readerChapterIndex];
          chapterTts.startChapter(ch, state.readerPages, state.readerPageIndex);
        } else {
          updateReaderTtsUi();
        }
      }
    });
  }
  showToast(clean === 'sans' ? 'Sans-Serif reading font' : 'Serif reading font');
}

function setAccessFilter(nextAccess, { targetSubject = null } = {}) {
  const clean = ['all', 'public', 'borrow'].includes(nextAccess) ? nextAccess : 'all';
  updatePrefs({ accessFilter: clean });
  applyPrefs();

  if (targetSubject) {
    switchView('discover');
    loadSubject(targetSubject);
    return;
  }

  if (state.view === 'search' && state.searchQuery) {
    runSearch(state.searchQuery);
  } else if (state.view === 'discover') {
    loadSubject(state.subject);
  } else if (state.view === 'abbey') {
    renderAbbeyView();
  }
}

function updateShelfBadge() {
  el.sidebarShelfCount.textContent = String(getSavedCount());
}

function switchView(viewName, { syncUrl = true } = {}) {
  if (viewName !== 'search') {
    clearTimeout(searchDebounceTimer);
  }
  state.view = viewName;
  el.views().forEach((section) => {
    section.classList.toggle('active', section.id === `view-${viewName}`);
  });
  el.navButtons().forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  if (viewName === 'abbey') {
    renderAbbeyView();
  } else if (viewName === 'discover' && !state.discoverLoaded) {
    loadSubject(state.subject);
  } else if (viewName === 'shelf') {
    renderShelf();
  }
  if (syncUrl) {
    syncUrlState();
  }
}

function renderSkeletons(container, count = 12) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const card = createEl('div', 'skeleton-card');
    card.setAttribute('aria-hidden', 'true');
    card.append(
      createEl('div', 'skeleton-cover'),
      createEl('div', 'skeleton-line'),
      createEl('div', 'skeleton-line short')
    );
    frag.appendChild(card);
  }
  container.replaceChildren(frag);
}

function createBookCard(book) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'book-card';
  card.dataset.focusable = 'true';

  const coverUrl = getCoverUrl(book.coverId, 'M');
  const saved = getShelfEntry(book.key);
  const authors = Array.isArray(book.authors) && book.authors.length ? book.authors : ['Unknown Author'];
  const authorText = authors.join(', ');

  const coverWrap = createEl('div', 'cover-wrap');
  if (coverUrl) {
    const img = createEl('img', 'cover-img');
    img.src = coverUrl;
    img.alt = `${book.title} cover`;
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      img.remove();
      coverWrap.prepend(createCoverFallback(book.title, authorText, book.year));
    });
    coverWrap.appendChild(img);
  } else {
    coverWrap.appendChild(createCoverFallback(book.title, authorText, book.year));
  }

  if (saved && shelfLabel(saved.shelf)) {
    coverWrap.appendChild(createEl('span', 'shelf-corner-label', shelfLabel(saved.shelf)));
  }

  const cardInfo = createEl('div', 'card-info');
  cardInfo.append(
    createEl('h4', 'card-title', book.title),
    createEl(
      'p',
      'card-author',
      book.year ? `${authorText} · ${book.year < 0 ? `${Math.abs(book.year)} BCE` : book.year}` : authorText
    )
  );

  const formatsRow = createEl('div', 'card-formats');
  const progress = getReadingProgress(book.key);
  if (canBookBeReadInApp(book)) {
    const label = progress && progress.percent > 0 ? `Read Free · ${progress.percent}%` : 'Read Free in App';
    formatsRow.appendChild(createEl('span', 'format-badge archive', label));
  }
  formatsRow.appendChild(createEl('span', 'format-badge libby', 'Local Library (Libby)'));
  cardInfo.appendChild(formatsRow);

  card.append(coverWrap, cardInfo);
  card.addEventListener('click', () => openBookModal(book));
  return card;
}

function renderBookGrid(container, books, emptyMessage, { groupByAccess = false } = {}) {
  if (!books.length) {
    renderEmptyState(container, emptyMessage);
    return;
  }

  const frag = document.createDocumentFragment();

  if (groupByAccess) {
    const groups = [
      {
        key: 'public',
        title: 'Read in App — Open-Access Full Text',
        subtitle: 'Public-domain editions ready to read directly inside the Abbey Reading Room.',
        items: books.filter((b) => b.access === 'public')
      },
      {
        key: 'borrow',
        title: 'Borrowable Editions — Check Libby or Open Library',
        subtitle: 'Available to borrow with a free public library or Open Library account.',
        items: books.filter((b) => b.access === 'borrow')
      },
      {
        key: 'info',
        title: 'Catalog Records — Search in Libby or WorldCat',
        subtitle: 'Find digital copies in Libby or print editions via WorldCat.',
        items: books.filter((b) => b.access !== 'public' && b.access !== 'borrow')
      }
    ].filter((g) => g.items.length > 0);

    for (const group of groups) {
      const header = createEl('div', 'grid-group-header');
      const titleWrap = createEl('div', 'grid-group-title-wrap');
      titleWrap.append(
        createEl('h4', 'grid-group-title', group.title),
        createEl('p', 'grid-group-subtitle', group.subtitle)
      );
      header.append(
        titleWrap,
        createEl(
          'span',
          'grid-group-count',
          `${group.items.length} ${group.items.length === 1 ? 'book' : 'books'}`
        )
      );
      frag.appendChild(header);
      for (const book of group.items) {
        frag.appendChild(createBookCard(book));
      }
    }
  } else {
    for (const book of books) {
      frag.appendChild(createBookCard(book));
    }
  }

  container.replaceChildren(frag);
}

function renderAbbeyTabs() {
  const frag = document.createDocumentFragment();
  const options = [
    { id: 'all', title: 'All Abbey Lists' },
    ...ABBEY_READING_LISTS.map((list) => ({ id: list.id, title: list.title }))
  ];

  for (const opt of options) {
    const btn = createEl('button', `tab-btn${state.abbeyListId === opt.id ? ' active' : ''}`, opt.title);
    btn.type = 'button';
    btn.dataset.abbeyList = opt.id;
    btn.dataset.focusable = 'true';
    btn.addEventListener('click', () => {
      state.abbeyListId = opt.id;
      renderAbbeyView();
      syncUrlState();
    });
    frag.appendChild(btn);
  }
  el.abbeyListTabs.replaceChildren(frag);
}

function renderAbbeyView() {
  renderAbbeyTabs();
  const accessFilter = getPrefs().accessFilter || 'all';
  const filterBook = (b) => {
    if (accessFilter === 'public') return b.access === 'public';
    if (accessFilter === 'borrow') return b.access === 'borrow';
    return true;
  };

  if (state.abbeyListId === 'all') {
    const totalBooks = ALL_ABBEY_BOOKS.filter(filterBook).length;
    el.abbeyListTitle.textContent = 'All Abbey Reading Lists';
    el.abbeyListSubtitle.textContent = 'Pre-cached starter shelves ready immediately — zero API calls required.';
    el.abbeyListMeta.textContent = `${totalBooks} curated ${totalBooks === 1 ? 'book' : 'books'}`;

    if (totalBooks === 0) {
      renderEmptyState(
        el.abbeyGrid,
        'All curated Abbey starter titles are open-access reads. Switch the filter to All or Read Free to view them.'
      );
      return;
    }

    const frag = document.createDocumentFragment();
    for (const list of ABBEY_READING_LISTS) {
      const items = list.books.filter(filterBook);
      if (!items.length) continue;

      const header = createEl('div', 'grid-group-header');
      const titleWrap = createEl('div', 'grid-group-title-wrap');
      titleWrap.append(
        createEl('h4', 'grid-group-title', list.title),
        createEl('p', 'grid-group-subtitle', list.subtitle)
      );
      header.append(
        titleWrap,
        createEl('span', 'grid-group-count', `${items.length} ${items.length === 1 ? 'book' : 'books'}`)
      );
      frag.appendChild(header);

      for (const book of items) {
        frag.appendChild(createBookCard(book));
      }
    }
    el.abbeyGrid.replaceChildren(frag);
    return;
  }

  const chosen = ABBEY_READING_LISTS.find((l) => l.id === state.abbeyListId) || ABBEY_READING_LISTS[0];
  const filtered = chosen.books.filter(filterBook);
  el.abbeyListTitle.textContent = chosen.title;
  el.abbeyListSubtitle.textContent = chosen.subtitle;
  el.abbeyListMeta.textContent = `${filtered.length} ${filtered.length === 1 ? 'book' : 'books'} · Instant local shelf`;

  renderBookGrid(
    el.abbeyGrid,
    filtered,
    'All titles on this Abbey list are open-access classics. Switch the access filter to All or Read Free to browse them.'
  );
}

function renderSubjectControls() {
  el.subjectChips.replaceChildren();
  el.sidebarSubjects.replaceChildren();

  CURATED_SUBJECTS.forEach((subj) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `tab-btn${state.subject === subj.slug ? ' active' : ''}`;
    chip.textContent = subj.label;
    chip.dataset.subject = subj.slug;
    chip.dataset.focusable = 'true';
    chip.addEventListener('click', () => loadSubject(subj.slug));
    el.subjectChips.appendChild(chip);

    if (!subj.staticOnly) {
      const sideBtn = document.createElement('button');
      sideBtn.type = 'button';
      sideBtn.className = `subject-link-btn${state.subject === subj.slug ? ' active' : ''}`;
      sideBtn.textContent = subj.label;
      sideBtn.dataset.subject = subj.slug;
      sideBtn.dataset.focusable = 'true';
      sideBtn.addEventListener('click', () => {
        switchView('discover');
        loadSubject(subj.slug);
      });
      el.sidebarSubjects.appendChild(sideBtn);
    }
  });
}

async function loadSubject(slug) {
  state.subject = slug;
  state.discoverLoaded = true;
  const subj = CURATED_SUBJECTS.find((s) => s.slug === slug) || CURATED_SUBJECTS[0];
  const accessFilter = getPrefs().accessFilter || 'all';
  const filterLabel =
    accessFilter === 'public'
      ? ' · Read Free Only'
      : accessFilter === 'borrow'
        ? ' · Borrowable Only'
        : '';

  el.discoverGridTitle.textContent = `${subj.label}${filterLabel}`;

  document.querySelectorAll('[data-subject]').forEach((node) => {
    node.classList.toggle('active', node.dataset.subject === slug);
  });

  if (subj.staticOnly) {
    const books = ALL_ABBEY_BOOKS.slice(0, 12).filter((b) => {
      if (accessFilter === 'public') return b.access === 'public';
      if (accessFilter === 'borrow') return b.access === 'borrow';
      return true;
    });
    el.discoverMeta.textContent = `${books.length} pre-cached books · Zero API calls`;
    renderBookGrid(
      el.discoverGrid,
      books,
      'Switch the access filter to All or Read Free to view the pre-cached Abbey Classics.'
    );
    return;
  }

  el.discoverMeta.textContent = 'Loading from Open Library…';
  renderSkeletons(el.discoverGrid, 12);

  try {
    let books;
    if (accessFilter === 'public') {
      if (slug === 'trending') {
        books = (await fetchSubject(slug, 24)).filter((b) => b.access === 'public');
      } else {
        const res = await searchBooks(`subject:${slug.replace(/_/g, ' ')}`, {
          limit: 24,
          accessFilter: 'public'
        });
        books = res.books.filter((b) => b.access === 'public');
      }
    } else if (accessFilter === 'borrow') {
      if (slug === 'trending') {
        books = (await fetchSubject(slug, 24)).filter((b) => b.access === 'borrow');
      } else {
        const res = await searchBooks(`subject:${slug.replace(/_/g, ' ')}`, {
          limit: 24,
          accessFilter: 'borrow'
        });
        books = res.books.filter((b) => b.access === 'borrow');
      }
    } else {
      books = await fetchSubject(slug, 24);
    }

    const freeCount = books.filter((b) => b.access === 'public').length;
    const borrowCount = books.filter((b) => b.access === 'borrow').length;
    el.discoverMeta.textContent =
      accessFilter === 'all'
        ? `${books.length} books (${freeCount} Read Free · ${borrowCount} Borrow)`
        : `${books.length} ${accessFilter === 'public' ? 'Read Free' : 'Borrowable'} books`;

    renderBookGrid(
      el.discoverGrid,
      books,
      'No books matched this filter. Try switching between All, Read Free, and Borrow.',
      { groupByAccess: accessFilter === 'all' }
    );
  } catch (err) {
    el.discoverMeta.textContent = 'Could not reach Open Library';
    renderEmptyState(
      el.discoverGrid,
      `Unable to load books right now (${err?.message || 'Network error'}). Check your internet connection or browse Abbey Reading Lists offline.`
    );
  }
}

let activeSearchToken = 0;

async function runSearch(query, { append = false } = {}) {
  const clean = sanitizeSearchQuery(query);
  if (!clean) return;

  const token = ++activeSearchToken;
  state.searchQuery = clean;
  switchView('search');
  if (!append) {
    state.searchPage = 1;
    state.searchResults = [];
    renderSkeletons(el.searchGrid, 12);
  } else {
    state.searchPage += 1;
  }

  const accessFilter = getPrefs().accessFilter || 'all';
  el.searchHeading.textContent = `Results for “${clean}”`;
  el.searchMeta.textContent = append ? 'Loading more…' : 'Searching Open Library…';
  el.searchLoadMoreWrap.hidden = true;

  try {
    const { books, total } = await searchBooks(clean, {
      page: state.searchPage,
      limit: 24,
      accessFilter
    });
    if (token !== activeSearchToken) return;

    const filtered =
      accessFilter === 'public'
        ? books.filter((b) => b.access === 'public')
        : accessFilter === 'borrow'
          ? books.filter((b) => b.access === 'borrow')
          : books;

    state.searchTotal = total;
    state.searchResults = append ? [...state.searchResults, ...filtered] : filtered;

    const filterNote =
      accessFilter === 'public'
        ? ' (Read Free)'
        : accessFilter === 'borrow'
          ? ' (Borrowable)'
          : '';
    el.searchMeta.textContent = `${state.searchResults.length} of ${total.toLocaleString()} matches${filterNote}`;
    renderBookGrid(
      el.searchGrid,
      state.searchResults,
      'No books found for that query under this filter. Try switching to All, Read Free, or Borrow.',
      { groupByAccess: accessFilter === 'all' }
    );
    el.searchLoadMoreWrap.hidden = state.searchResults.length >= total || books.length === 0;
  } catch (err) {
    if (token !== activeSearchToken) return;
    el.searchMeta.textContent = 'Search error';
    renderEmptyState(
      el.searchGrid,
      `Search failed (${err?.message || 'Network error'}). Please try again.`
    );
  }
}

function renderShelf() {
  el.shelfTabs().forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.shelf === state.shelfFilter);
  });
  const books = getShelfBooks(state.shelfFilter);
  const emptyMsg =
    state.shelfFilter === 'recent'
      ? 'Books you open will appear here automatically.'
      : 'Your shelf is empty. Select any book to add it to Want to Read, Currently Reading, or Finished.';
  renderBookGrid(el.shelfGrid, books, emptyMsg);
}

async function openBookModal(book, { preserveFocus = false } = {}) {
  state.activeBook = book;
  if (!preserveFocus) {
    state.lastFocusedBeforeModal = document.activeElement;
    recordRecent(book);
  }

  const prefs = getPrefs();
  const entry = getShelfEntry(book.key);
  const progress = getReadingProgress(book.key);
  const coverUrl = getCoverUrl(book.coverId, 'L');
  const olUrl = getOpenLibraryWorkUrl(book.key);
  const libbyUrl = getLibbySearchUrl(book.title, prefs.libbySlug);
  const worldCatUrl = getWorldCatSearchUrl(book.isbn, book.title);
  const authors = Array.isArray(book.authors) && book.authors.length ? book.authors : ['Unknown Author'];
  const authorText = authors.join(', ');

  const currentShelf = entry?.shelf || '';
  const currentRating = entry?.rating || 0;
  const currentNote = entry?.note || '';

  const detailLayout = createEl('div', 'detail-layout');

  const detailCover = createEl('div', 'detail-cover');
  if (coverUrl) {
    const img = createEl('img', 'cover-img');
    img.src = coverUrl;
    img.alt = `${book.title} cover`;
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      img.remove();
      detailCover.replaceChildren(createCoverFallback(book.title, authorText, book.year));
    });
    detailCover.appendChild(img);
  } else {
    detailCover.appendChild(createCoverFallback(book.title, authorText, book.year));
  }

  const detailMeta = createEl('div', 'detail-meta');
  const titleEl = createEl('h2', '', book.title);
  titleEl.id = 'modalTitle';

  const yearLabel = book.year
    ? book.year < 0
      ? `${Math.abs(book.year)} BCE`
      : String(book.year)
    : '';
  const authorEl = createEl(
    'p',
    'detail-author',
    yearLabel ? `${authorText} · First published ${yearLabel}` : authorText
  );

  // Strict legal gate: only offer in-app reading when the edition is a verified public-domain text
  const canReadInApp = canBookBeReadInApp(book);
  const metaLine = createEl('div', 'detail-meta-line');
  const accessText = canReadInApp
    ? 'Free Public Domain Edition (Read in App)'
    : book.access === 'borrow'
      ? 'Local Public Library / Open Library Lending'
      : 'External Library Catalog Record';
  metaLine.appendChild(createEl('span', 'detail-meta-strong', accessText));
  if (progress && progress.percent > 0) {
    metaLine.appendChild(createEl('span', '', '·'));
    metaLine.appendChild(createEl('span', 'tabular-nums', `${progress.percent}% read`));
  }
  if (book.editionCount) {
    metaLine.appendChild(createEl('span', '', '·'));
    metaLine.appendChild(createEl('span', 'tabular-nums', `${book.editionCount} editions`));
  }
  if (book.isbn) {
    metaLine.appendChild(createEl('span', '', '·'));
    metaLine.appendChild(createEl('span', 'tabular-nums', `ISBN ${book.isbn}`));
  }

  const actionsEl = createEl('div', 'detail-actions');
  const extLinksEl = createEl('p', 'detail-external-links');

  if (canReadInApp) {
    const readLabel =
      progress && progress.percent > 0 && progress.percent < 100
        ? `Continue Reading (${progress.percent}%)`
        : 'Read Book Free';
    const btnOpenReader = createEl('button', 'btn-primary', readLabel);
    btnOpenReader.type = 'button';
    btnOpenReader.id = 'btnOpenReader';
    btnOpenReader.dataset.focusable = 'true';
    btnOpenReader.addEventListener('click', () => openReader(book));
    actionsEl.appendChild(btnOpenReader);

    extLinksEl.append(
      createEl('span', '', 'Or read outside the app:'),
      createSafeExternalLink(libbyUrl, 'Libby ↗', '', 'libbyapp.com'),
      createEl('span', '', '·'),
      createSafeExternalLink(olUrl, 'Open Library ↗', '', 'openlibrary.org'),
      createEl('span', '', '·'),
      createSafeExternalLink(worldCatUrl, 'Local Library (WorldCat) ↗', '', 'search.worldcat.org')
    );
  } else {
    actionsEl.appendChild(
      createSafeExternalLink(libbyUrl, 'Borrow Free in Libby ↗', 'btn-gold', 'libbyapp.com')
    );
    if (!prefs.libbySlug) {
      const btnSetLocal = createEl('button', 'btn-secondary btn-compact', 'Set My Local Library');
      btnSetLocal.type = 'button';
      btnSetLocal.dataset.focusable = 'true';
      btnSetLocal.addEventListener('click', openLibbyModal);
      actionsEl.appendChild(btnSetLocal);
    }
    extLinksEl.append(
      createEl('span', '', 'Also find it free at:'),
      createSafeExternalLink(olUrl, 'Open Library ↗', '', 'openlibrary.org'),
      createEl('span', '', '·'),
      createSafeExternalLink(worldCatUrl, 'Local Library Copy (WorldCat) ↗', '', 'search.worldcat.org')
    );
  }

  const descEl = createEl('p', 'detail-description', 'Loading synopsis…');
  descEl.id = 'modalDescription';

  const shelfControls = createEl('div', 'shelf-controls');

  const shelfRow = createEl('div', 'shelf-row');
  shelfRow.appendChild(createEl('span', 'sidebar-label sidebar-label-inline', 'Shelf:'));

  const shelfOptions = [
    { id: 'want', label: 'Want to Read' },
    { id: 'reading', label: 'Reading' },
    { id: 'finished', label: 'Finished' }
  ];
  if (currentShelf) {
    shelfOptions.push({ id: '', label: 'Remove' });
  }

  for (const opt of shelfOptions) {
    const btn = createEl(
      'button',
      `shelf-btn${opt.id && currentShelf === opt.id ? ' active' : ''}`,
      opt.label
    );
    btn.type = 'button';
    btn.dataset.setShelf = opt.id;
    btn.dataset.focusable = 'true';
    btn.addEventListener('click', () => {
      setBookShelf(book, opt.id || null);
      updateShelfBadge();
      if (state.view === 'shelf') renderShelf();
      if (state.view === 'abbey') renderAbbeyView();
      showToast(opt.id ? `Saved to “${shelfLabel(opt.id)}”` : 'Removed from shelf');
      openBookModal(book, { preserveFocus: true });
    });
    shelfRow.appendChild(btn);
  }

  // Keep optional rating & personal notes tucked neatly out of the way so the modal fits cleanly
  const extras = document.createElement('details');
  extras.className = 'modal-extras';
  if (currentRating > 0 || currentNote) {
    extras.open = true;
  }
  extras.appendChild(createEl('summary', '', 'Rating & Notes'));

  const extrasBody = createEl('div', 'modal-extras-body');
  const ratingRow = createEl('div', 'shelf-row');
  ratingRow.appendChild(createEl('span', 'sidebar-label sidebar-label-inline', 'Rating:'));
  const starRow = createEl('div', 'star-row');
  starRow.id = 'modalStars';

  const starButtons = [];
  for (let n = 1; n <= 5; n++) {
    const starBtn = createEl('button', `star-btn${n <= currentRating ? ' filled' : ''}`, '★');
    starBtn.type = 'button';
    starBtn.dataset.star = String(n);
    starBtn.setAttribute('aria-label', `Rate ${n} out of 5`);
    starBtn.dataset.focusable = 'true';
    starBtn.addEventListener('click', () => {
      updateBookMeta(book, { rating: n });
      updateShelfBadge();
      starButtons.forEach((sBtn, idx) => {
        sBtn.classList.toggle('filled', idx + 1 <= n);
      });
      showToast(`Rated ${n}/5`);
    });
    starButtons.push(starBtn);
    starRow.appendChild(starBtn);
  }
  ratingRow.appendChild(starRow);

  const noteLabel = createEl('label', 'sr-only', 'Personal notes');
  noteLabel.htmlFor = 'modalNote';

  const noteField = createEl('textarea', 'note-input');
  noteField.id = 'modalNote';
  noteField.placeholder = 'Personal reading notes (saved locally)…';
  noteField.dataset.focusable = 'true';
  noteField.value = currentNote;

  let noteTimer = null;
  noteField.addEventListener('input', () => {
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      updateBookMeta(book, { note: noteField.value });
      updateShelfBadge();
    }, 350);
  });

  extrasBody.append(ratingRow, noteLabel, noteField);
  extras.appendChild(extrasBody);

  shelfControls.append(shelfRow, extras);
  if (!canReadInApp) {
    const notice = createEl(
      'p',
      'detail-not-allowed',
      'In-app reading is only enabled for verified public-domain editions (such as Project Gutenberg). To respect copyright and support local libraries, borrow this book free through Libby, Open Library, or your local library below.'
    );
    detailMeta.append(titleEl, authorEl, metaLine, notice, actionsEl, extLinksEl, descEl, shelfControls);
  } else {
    detailMeta.append(titleEl, authorEl, metaLine, actionsEl, extLinksEl, descEl, shelfControls);
  }
  detailLayout.append(detailCover, detailMeta);
  el.modalBody.replaceChildren(detailLayout);

  el.bookModal.hidden = false;
  syncBodyScrollLock();
  if (!preserveFocus) {
    el.btnCloseModal.focus();
  }

  // Load rich synopsis lazily (cached in localStorage for 12 hours)
  try {
    const details = await fetchWorkDetails(book.key);
    const liveDesc = document.getElementById('modalDescription');
    if (liveDesc && state.activeBook?.key === book.key) {
      liveDesc.textContent =
        details.description || 'No synopsis available in Open Library for this edition.';
    }
  } catch {
    const liveDesc = document.getElementById('modalDescription');
    if (liveDesc && state.activeBook?.key === book.key) {
      liveDesc.textContent = 'Synopsis unavailable right now.';
    }
  }
}

function closeBookModal() {
  if (el.bookModal.hidden) return false;
  el.bookModal.hidden = true;
  state.activeBook = null;
  syncBodyScrollLock();
  state.lastFocusedBeforeModal?.focus?.();
  return true;
}

function openLibbyModal() {
  state.lastFocusedBeforeLibby = document.activeElement;
  const prefs = getPrefs();
  el.libbySlugInput.value = prefs.libbySlug || '';
  el.libbyModal.hidden = false;
  syncBodyScrollLock();
  el.libbySlugInput.focus();
}

function closeLibbyModal() {
  if (el.libbyModal.hidden) return false;
  el.libbyModal.hidden = true;
  syncBodyScrollLock();
  state.lastFocusedBeforeLibby?.focus?.();
  return true;
}

function toggleReaderToc(forceState) {
  const nextHidden =
    typeof forceState === 'boolean' ? !forceState : !el.readerTocDrawer.hidden;
  el.readerTocDrawer.hidden = nextHidden;
  el.btnReaderToc.setAttribute('aria-expanded', String(!nextHidden));
  if (!nextHidden) {
    const activeItem = el.readerTocList.querySelector('.reader-toc-item.active');
    activeItem?.scrollIntoView?.({ block: 'center' });
    activeItem?.focus?.();
  }
}

function isTwoPageSpread() {
  const isBig = getPrefs().readerTextMode === 'big';
  return window.innerWidth >= (isBig ? 1040 : 940);
}

function computeReaderProgress() {
  const data = state.readerData;
  if (!data || !data.chapters.length) {
    return { chapterIndex: 0, scrollRatio: 0, percent: 0, totalChapters: 1 };
  }
  const totalChapters = data.chapters.length;
  const chIdx = Math.min(Math.max(0, state.readerChapterIndex), totalChapters - 1);
  const totalPages = Math.max(1, state.readerPages.length);
  const pgIdx = Math.min(Math.max(0, state.readerPageIndex), totalPages - 1);
  const spreadSpan = isTwoPageSpread() ? 2 : 1;
  const rightmostShown = Math.min(totalPages, pgIdx + spreadSpan);
  const pageRatio = totalPages > 1 ? pgIdx / (totalPages - 1) : 1;

  const overall = (chIdx + rightmostShown / totalPages) / totalChapters;
  const percent = Math.min(100, Math.max(1, Math.round(overall * 100)));
  return { chapterIndex: chIdx, scrollRatio: pageRatio, percent, totalChapters };
}

function updateReaderProgressUi({ persist = false } = {}) {
  const data = state.readerData;
  if (!data || !data.chapters.length) {
    el.readerProgressFill.style.width = '0%';
    el.readerPageStatus.textContent = '';
    return;
  }
  const prog = computeReaderProgress();
  const totalPages = Math.max(1, state.readerPages.length);
  const twoPage = isTwoPageSpread();
  const leftNum = Math.min(state.readerPageIndex + 1, totalPages);
  const rightNum = twoPage && leftNum < totalPages ? leftNum + 1 : null;

  const pageLabel = rightNum
    ? `Pages ${leftNum}–${rightNum} of ${totalPages}`
    : `Page ${leftNum} of ${totalPages}`;

  el.readerProgressFill.style.width = `${prog.percent}%`;
  el.readerPageStatus.textContent =
    prog.totalChapters > 1
      ? `${pageLabel} · Chapter ${prog.chapterIndex + 1} of ${prog.totalChapters} · ${prog.percent}%`
      : `${pageLabel} · ${prog.percent}%`;

  const isFirstSpreadOfBook = prog.chapterIndex === 0 && state.readerPageIndex === 0;
  const step = twoPage ? 2 : 1;
  const isLastSpreadOfBook =
    prog.chapterIndex === prog.totalChapters - 1 && state.readerPageIndex + step >= totalPages;

  el.btnReaderPrev.disabled = isFirstSpreadOfBook;
  el.btnReaderNext.textContent = isLastSpreadOfBook ? 'Finish Book' : 'Next →';

  if (persist && state.readerBook?.key) {
    saveReadingProgress(state.readerBook.key, prog);
  }
}

function renderReaderToc() {
  const data = state.readerData;
  if (!data || data.chapters.length <= 1) {
    el.btnReaderToc.hidden = true;
    el.readerTocList.replaceChildren();
    return;
  }
  el.btnReaderToc.hidden = false;
  const frag = document.createDocumentFragment();
  data.chapters.forEach((chapter, idx) => {
    const btn = createEl(
      'button',
      `reader-toc-item${idx === state.readerChapterIndex ? ' active' : ''}`
    );
    btn.type = 'button';
    btn.dataset.focusable = 'true';
    btn.append(
      createEl('span', 'reader-toc-num', String(idx + 1).padStart(2, '0')),
      createEl('span', '', chapter.title)
    );
    btn.addEventListener('click', () => {
      stopReaderTts({ closeBar: false });
      goToReaderChapter(idx, 0, { persist: true, animate: 'neutral' });
      toggleReaderToc(false);
      el.readerPageStage.focus();
    });
    frag.appendChild(btn);
  });
  el.readerTocList.replaceChildren(frag);
}

/* =========================================================
   Chapter Text-to-Speech (Browser Web Speech API)
   ========================================================= */
let readerTtsState = { status: 'idle', pageIndex: 0 };

function populateTtsRateOptions(selectedRate) {
  const frag = document.createDocumentFragment();
  const rates = TTS_RATE_OPTIONS.includes(selectedRate)
    ? TTS_RATE_OPTIONS
    : [...TTS_RATE_OPTIONS, selectedRate].sort((a, b) => a - b);
  for (const r of rates) {
    const opt = document.createElement('option');
    opt.value = String(r);
    opt.textContent = formatTtsRate(r);
    if (r === selectedRate) opt.selected = true;
    frag.appendChild(opt);
  }
  el.ttsRateSelect.replaceChildren(frag);
}

function populateTtsVoiceOptions(voices) {
  const prefs = getPrefs();
  const savedUri = prefs.readerTtsVoiceUri || '';
  const frag = document.createDocumentFragment();

  if (!voices.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Default Browser Voice';
    frag.appendChild(opt);
    el.ttsVoiceSelect.replaceChildren(frag);
    el.ttsVoiceSelect.disabled = true;
    return;
  }

  el.ttsVoiceSelect.disabled = false;
  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = 'Default System Voice';
  frag.appendChild(defaultOpt);

  let matchedSaved = false;
  for (const voice of voices) {
    const opt = document.createElement('option');
    const id = voice.voiceURI || voice.name;
    opt.value = id;
    opt.textContent = formatVoiceOptionLabel(voice);
    if (savedUri && (id === savedUri || voice.name === savedUri)) {
      opt.selected = true;
      matchedSaved = true;
    }
    frag.appendChild(opt);
  }

  if (!matchedSaved) {
    defaultOpt.selected = true;
  }
  el.ttsVoiceSelect.replaceChildren(frag);
}

function updateReaderTtsUi() {
  const supported = chapterTts.supported;
  const hasBook = Boolean(state.readerData && state.readerData.chapters?.length && !el.readerOverlay.hidden);
  el.btnReaderTts.hidden = !supported || !hasBook;
  if (!supported) {
    el.readerTtsBar.hidden = true;
    return;
  }

  const barOpen = !el.readerTtsBar.hidden;
  const status = readerTtsState.status;
  const isActive = status === 'speaking' || status === 'paused';

  el.btnReaderTts.classList.toggle('is-active', isActive || barOpen);
  el.btnReaderTts.setAttribute('aria-pressed', String(isActive));
  el.btnReaderTts.setAttribute('aria-expanded', String(barOpen));
  el.btnReaderTts.textContent =
    status === 'speaking' ? 'Listening' : status === 'paused' ? 'Audio Paused' : 'Read Aloud';

  if (status === 'speaking') {
    el.btnTtsPlayPause.textContent = 'Pause';
    el.btnTtsStop.disabled = false;
  } else if (status === 'paused') {
    el.btnTtsPlayPause.textContent = 'Resume';
    el.btnTtsStop.disabled = false;
  } else if (status === 'ended') {
    el.btnTtsPlayPause.textContent = 'Replay';
    el.btnTtsStop.disabled = true;
  } else {
    el.btnTtsPlayPause.textContent = 'Play';
    el.btnTtsStop.disabled = true;
  }

  const totalPages = Math.max(1, state.readerPages.length);
  const currentPageNum = Math.min(
    totalPages,
    Math.max(1, (isActive ? readerTtsState.pageIndex : state.readerPageIndex) + 1)
  );
  const chapterNum = state.readerChapterIndex + 1;
  const totalChapters = state.readerData?.chapters?.length || 1;
  const chapterTag = totalChapters > 1 ? `Chapter ${chapterNum} · ` : '';

  if (status === 'speaking') {
    el.ttsStatusText.textContent = `Reading ${chapterTag}Page ${currentPageNum} of ${totalPages}`;
  } else if (status === 'paused') {
    el.ttsStatusText.textContent = `Paused · ${chapterTag}Page ${currentPageNum} of ${totalPages}`;
  } else if (status === 'ended') {
    el.ttsStatusText.textContent =
      totalChapters > 1 ? `Finished Chapter ${chapterNum}` : 'Finished reading';
  } else {
    el.ttsStatusText.textContent = `Ready · ${chapterTag}Page ${currentPageNum} of ${totalPages}`;
  }
}

function relayoutReaderForTtsBarChange() {
  if (el.readerOverlay.hidden || !state.readerData || el.bookSpread.hidden) return;
  const prog = computeReaderProgress();
  clearReaderPageCaches();
  // Synchronously re-measure book-page-body height after showing/hiding the TTS bar
  if (prepareReaderChapter(state.readerChapterIndex, { ratio: prog.scrollRatio })) {
    renderCurrentReaderSpread({ persist: false });
  }
}

function setReaderTtsBarVisible(visible) {
  const nextHidden = !visible;
  if (el.readerTtsBar.hidden === nextHidden) return;
  el.readerTtsBar.hidden = nextHidden;
  relayoutReaderForTtsBarChange();
  updateReaderTtsUi();
}

function startReaderTtsFromCurrentPage() {
  if (!chapterTts.supported) {
    showToast('Text-to-speech is not supported in this browser');
    return false;
  }
  if (!state.readerData || !state.readerData.chapters.length) return false;

  const prefs = getPrefs();
  chapterTts.setRate(prefs.readerTtsRate || 1.0);
  chapterTts.setVoiceUri(prefs.readerTtsVoiceUri || '');

  setReaderTtsBarVisible(true);
  const chapter = state.readerData.chapters[state.readerChapterIndex];
  const started = chapterTts.startChapter(chapter, state.readerPages, state.readerPageIndex);
  updateReaderTtsUi();
  return started;
}

function stopReaderTts({ closeBar = false } = {}) {
  chapterTts.stop();
  readerTtsState = { status: 'idle', pageIndex: state.readerPageIndex };
  if (closeBar) {
    setReaderTtsBarVisible(false);
  } else {
    updateReaderTtsUi();
  }
}

function toggleReaderTtsBarAndPlayback() {
  if (!chapterTts.supported) {
    showToast('Text-to-speech is not supported in this browser');
    return;
  }
  if (!state.readerData || !state.readerData.chapters.length) return;

  if (!el.readerTtsBar.hidden) {
    stopReaderTts({ closeBar: true });
    el.readerPageStage.focus();
    showToast('Audio narration stopped');
    return;
  }

  if (startReaderTtsFromCurrentPage()) {
    showToast('Reading chapter aloud');
  }
}

function handleTtsPlayPauseClick() {
  if (!state.readerData || !state.readerData.chapters.length) return;
  if (readerTtsState.status === 'speaking') {
    chapterTts.pause();
  } else if (readerTtsState.status === 'paused') {
    chapterTts.resume();
  } else {
    const startPage = readerTtsState.status === 'ended' ? 0 : state.readerPageIndex;
    if (readerTtsState.status === 'ended' && state.readerPageIndex !== 0) {
      state.readerPageIndex = 0;
      renderCurrentReaderSpread({ persist: true });
    }
    const chapter = state.readerData.chapters[state.readerChapterIndex];
    chapterTts.startChapter(chapter, state.readerPages, startPage);
  }
  updateReaderTtsUi();
}

const chapterTts = new ChapterTtsController({
  onStateChange: (next) => {
    readerTtsState = next;
    updateReaderTtsUi();
  },
  onVoicesChange: (voices) => {
    populateTtsVoiceOptions(voices);
  },
  onPageChange: (targetPageIndex) => {
    if (el.readerOverlay.hidden || !state.readerData || !state.readerPages.length) return;
    const twoPage = isTwoPageSpread();
    const visibleStart = state.readerPageIndex;
    const visibleEnd = twoPage ? visibleStart + 1 : visibleStart;
    if (targetPageIndex >= visibleStart && targetPageIndex <= visibleEnd) {
      updateReaderTtsUi();
      return;
    }
    let aligned = Math.min(Math.max(0, targetPageIndex), state.readerPages.length - 1);
    if (twoPage && aligned % 2 !== 0) aligned -= 1;
    const direction = aligned >= state.readerPageIndex ? 'next' : 'prev';
    state.readerPageIndex = aligned;
    scheduleSpreadTransition(direction, () => {
      renderCurrentReaderSpread({ persist: true });
      updateReaderTtsUi();
    });
  },
  onError: (message) => {
    showToast(message);
    updateReaderTtsUi();
  }
});

class LruCache {
  constructor(maxEntries = 24) {
    this.maxEntries = Math.max(1, maxEntries);
    this.map = new Map();
  }

  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key, value) {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      this.map.delete(oldestKey);
    }
    this.map.set(key, value);
    return value;
  }

  has(key) {
    return this.map.has(key);
  }

  clear() {
    this.map.clear();
  }
}

const MAX_CACHED_READER_PAGES = 24;
const MAX_CACHED_CHAPTER_LAYOUTS = 8;
const readerPageDomCache = new LruCache(MAX_CACHED_READER_PAGES);
const readerChapterPagesCache = new LruCache(MAX_CACHED_CHAPTER_LAYOUTS);
const readerPageMetricsCache = new LruCache(8);
let readerPrewarmHandle = null;
let readerMeasureProbeEl = null;
let readerOverflowRepaginatedSig = '';

const READER_CALIBRATION_PROSE =
  'The quiet lantern cast a warm amber glow across the open pages of the old leather volume resting on the oak table beside the garden window while the evening breeze stirred the ivy along the stone wall.';

function getOrCreateReaderMeasureProbe() {
  if (readerMeasureProbeEl && readerMeasureProbeEl.isConnected) {
    return readerMeasureProbeEl;
  }
  const probe = document.createElement('div');
  probe.className = 'book-page-body reader-measure-probe';
  probe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(probe);
  readerMeasureProbeEl = probe;
  return probe;
}

function destroyReaderMeasureProbe() {
  if (readerMeasureProbeEl) {
    readerMeasureProbeEl.replaceChildren();
    readerMeasureProbeEl.remove();
    readerMeasureProbeEl = null;
  }
}

function syncProbeWithPageBody(probe, pageBodyEl, availWidth) {
  const bodyStyle = getComputedStyle(pageBodyEl);
  probe.className = 'book-page-body reader-measure-probe';
  probe.style.width = `${availWidth}px`;
  probe.style.fontFamily = bodyStyle.fontFamily;
  probe.style.fontSize = bodyStyle.fontSize;
  probe.style.lineHeight = bodyStyle.lineHeight;
  probe.style.letterSpacing = bodyStyle.letterSpacing;
  probe.style.wordSpacing = bodyStyle.wordSpacing;
  probe.style.fontWeight = bodyStyle.fontWeight;
  probe.style.fontStyle = bodyStyle.fontStyle;
  probe.style.boxSizing = bodyStyle.boxSizing;
  return bodyStyle;
}

/**
 * Uses the offscreen 'reader-measure-probe' twin of book-page-body to measure the exact
 * rendered line height, optimal characters-per-line, and integer lines-per-page that fit
 * cleanly inside the container without clipping or overflow.
 */
function measureBookPageCapacity(pageBodyEl, { forceFresh = false } = {}) {
  // Prefer untransformed layout dimensions (clientWidth/clientHeight) so page-turn scale transforms never skew metrics
  const rect = pageBodyEl.getBoundingClientRect();
  const availWidth = Math.max(200, Math.floor(pageBodyEl.clientWidth || rect.width || 460));
  const availHeight = Math.max(180, Math.floor(pageBodyEl.clientHeight || rect.height || 520));
  const textMode = getPrefs().readerTextMode === 'big' ? 'big' : 'little';
  const fontFamily = getPrefs().readerFontFamily === 'sans' ? 'sans' : 'serif';
  const tvMode = document.body.classList.contains('tv-mode') ? 'tv' : 'std';
  const metricsKey = `${textMode}|${fontFamily}|${tvMode}|${availWidth}x${availHeight}`;

  const probe = getOrCreateReaderMeasureProbe();
  const bodyStyle = syncProbeWithPageBody(probe, pageBodyEl, availWidth);

  if (!forceFresh) {
    const cached = readerPageMetricsCache.get(metricsKey);
    if (cached) {
      state.readerPageMetrics = cached;
      return cached;
    }
  }

  const fontSizePx = parseFloat(bodyStyle.fontSize) || 19;
  const parsedLineHeight = parseFloat(bodyStyle.lineHeight);
  const fallbackLineHeight =
    Number.isFinite(parsedLineHeight) && parsedLineHeight > 0 ? parsedLineHeight : fontSizePx * 1.7;

  // 1. Measure actual rendered single-line height and multi-line line step inside reader-measure-probe
  probe.replaceChildren();
  const lineProbe = document.createElement('p');
  lineProbe.className = 'reader-paragraph is-no-indent';
  lineProbe.style.marginBottom = '0';
  lineProbe.textContent = 'Hg';
  probe.appendChild(lineProbe);
  const singleLineHeight = lineProbe.getBoundingClientRect().height || fallbackLineHeight;

  lineProbe.style.whiteSpace = 'pre-line';
  lineProbe.textContent = 'Hg\nHg';
  const twoLineHeight = lineProbe.getBoundingClientRect().height || singleLineHeight * 2;
  const measuredStep = twoLineHeight - singleLineHeight;
  const lineHeightPx =
    Number.isFinite(measuredStep) && measuredStep >= fontSizePx * 1.1 && measuredStep <= fontSizePx * 2.6
      ? measuredStep
      : fallbackLineHeight;

  // 2. Binary-search exact optimal characters-per-line inside reader-measure-probe before wrapping to line 2
  lineProbe.style.whiteSpace = '';
  let lo = 16;
  let hi = READER_CALIBRATION_PROSE.length;
  let bestCharsPerLine = Math.max(24, Math.round(availWidth / Math.max(7, fontSizePx * 0.52)));
  const oneLineTolerance = singleLineHeight + Math.max(2, lineHeightPx * 0.28);

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    lineProbe.textContent = READER_CALIBRATION_PROSE.slice(0, mid);
    if (lineProbe.getBoundingClientRect().height <= oneLineTolerance) {
      bestCharsPerLine = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  // 3. Measure actual paragraph-bottom spacing
  probe.replaceChildren();
  const p1 = document.createElement('p');
  p1.className = 'reader-paragraph is-no-indent';
  p1.textContent = 'Hg';
  const p2 = document.createElement('p');
  p2.className = 'reader-paragraph is-no-indent';
  p2.textContent = 'Hg';
  probe.append(p1, p2);
  const twoParaHeight = probe.scrollHeight;
  const paragraphGapPx = Math.max(0, Math.round(twoParaHeight - singleLineHeight * 2));
  probe.replaceChildren();

  // 4. Compute integer lines-per-page, exact line-aligned safeHeight, and optimal character budget
  const bottomReserve = Math.max(4, Math.round(lineHeightPx * 0.25));
  const maxLines = Math.max(4, Math.floor((availHeight - bottomReserve) / lineHeightPx));
  const safeHeight = Math.max(150, Math.min(availHeight - 2, Math.floor(maxLines * lineHeightPx + 1)));
  const charsPerLine = Math.max(24, bestCharsPerLine);
  const maxCharsPerPage = charsPerLine * maxLines;

  const metrics = {
    availWidth,
    availHeight,
    safeHeight,
    lineHeightPx,
    paragraphGapPx,
    charsPerLine,
    maxLines,
    maxCharsPerPage
  };

  readerPageMetricsCache.set(metricsKey, metrics);
  state.readerPageMetrics = metrics;
  return metrics;
}

function cancelReaderPrewarm() {
  if (readerPrewarmHandle === null) return;
  if (typeof window.cancelIdleCallback === 'function' && readerPrewarmHandle.type === 'idle') {
    window.cancelIdleCallback(readerPrewarmHandle.id);
  } else {
    clearTimeout(readerPrewarmHandle.id);
  }
  readerPrewarmHandle = null;
}

function clearReaderPageCaches() {
  cancelReaderPrewarm();
  readerPageDomCache.clear();
  readerChapterPagesCache.clear();
  readerPageMetricsCache.clear();
  readerOverflowRepaginatedSig = '';
  state.readerPageMetrics = null;
  delete el.bookPageLeftBody.dataset.renderedPageKey;
  delete el.bookPageRightBody.dataset.renderedPageKey;
}

function getReaderLayoutSignature(metrics = null) {
  const bookKey = state.readerBook?.key || '';
  const prefs = getPrefs();
  const textMode = prefs.readerTextMode === 'big' ? 'big' : 'little';
  const fontFamily = prefs.readerFontFamily === 'sans' ? 'sans' : 'serif';
  const tvMode = document.body.classList.contains('tv-mode') ? 'tv' : 'std';
  const twoPage = isTwoPageSpread() ? '2p' : '1p';
  const w = metrics?.availWidth || Math.round(el.bookPageLeftBody.clientWidth || 0);
  const h = metrics?.availHeight || Math.round(el.bookPageLeftBody.clientHeight || 0);
  const cap = metrics ? `|${metrics.charsPerLine}c${metrics.maxLines}l` : '';
  return `${bookKey}|${textMode}|${fontFamily}|${tvMode}|${twoPage}|${w}x${h}${cap}`;
}

function getReaderPageCacheKey(layoutSig, chapterIndex, pageNumber, side, isBlankEnd = false) {
  return `${layoutSig}|ch${chapterIndex}|${isBlankEnd ? 'end' : `p${pageNumber}`}|${side}`;
}

function buildBookPageCacheEntry(page, { side, pageNumber, book, chapter, chapterIndex, totalChapters }) {
  if (!page) {
    const isFinalChapter = chapterIndex >= totalChapters - 1;
    const ornament = createEl('div', 'book-page-end-ornament');
    ornament.append(
      createEl('span', 'book-page-end-fleuron', '❦'),
      createEl(
        'span',
        'book-page-end-label',
        isFinalChapter ? 'The End' : 'End of Chapter'
      )
    );
    if (isFinalChapter) {
      ornament.appendChild(
        createEl(
          'span',
          'book-page-end-colophon',
          'Public Domain Edition · Free to read via Open Library Lounge & Project Gutenberg / Internet Archive.'
        )
      );
    }
    return {
      headerText: '',
      footerText: '',
      nodes: [ornament]
    };
  }

  // Real book convention: omit running header on chapter-opening pages
  let headerText = '';
  if (!page.hasOpener) {
    if (side === 'left') {
      headerText = book.title;
    } else {
      headerText = totalChapters > 1 ? chapter.title : book.title;
    }
  }

  const authors = Array.isArray(book.authors) && book.authors.length ? book.authors.join(', ') : '';
  const nodes = [];

  if (page.hasOpener && chapter) {
    const opener = createEl('header', 'reader-chapter-opener');
    if (totalChapters > 1) {
      opener.appendChild(
        createEl('p', 'reader-chapter-kicker', `Chapter ${chapterIndex + 1} of ${totalChapters}`)
      );
    } else if (authors) {
      opener.appendChild(createEl('p', 'reader-chapter-kicker', authors));
    }
    opener.append(
      createEl('h3', 'reader-chapter-title', chapter.title || book.title),
      createEl('div', 'reader-chapter-ornament', '— ❖ —')
    );
    nodes.push(opener);
  }

  for (const block of page.blocks) {
    if (block.type === 'subhead') {
      nodes.push(createEl('h4', 'reader-subhead', block.text));
    } else if (block.type === 'verse') {
      nodes.push(createEl('blockquote', 'reader-verse', block.text));
    } else if (block.type === 'break') {
      nodes.push(createEl('div', 'reader-break', block.text));
    } else {
      const classes = ['reader-paragraph'];
      if (block.continued) classes.push('is-continued');
      if (block.noIndent) classes.push('is-no-indent');
      nodes.push(createEl('p', classes.join(' '), block.text));
    }
  }

  return {
    headerText,
    footerText: `— ${pageNumber} —`,
    nodes
  };
}

function getOrBuildCachedBookPage(cacheKey, page, ctx) {
  const cached = readerPageDomCache.get(cacheKey);
  if (cached) return cached;
  const built = buildBookPageCacheEntry(page, ctx);
  readerPageDomCache.set(cacheKey, built);
  return built;
}

function renderSingleBookPage(headerEl, bodyEl, footerEl, page, ctx) {
  const cacheKey = getReaderPageCacheKey(ctx.layoutSig, ctx.chapterIndex, ctx.pageNumber, ctx.side, !page);
  const entry = getOrBuildCachedBookPage(cacheKey, page, ctx);

  if (bodyEl.dataset.renderedPageKey === cacheKey && bodyEl.childNodes.length === entry.nodes.length) {
    return;
  }

  headerEl.textContent = entry.headerText;
  footerEl.textContent = entry.footerText;
  bodyEl.replaceChildren(...entry.nodes);
  bodyEl.dataset.renderedPageKey = cacheKey;

  // Live zero-overflow guard: if late font metrics or rounding ever overflow book-page-body,
  // re-measure once via reader-measure-probe with a tighter safety margin and re-paginate cleanly.
  if (
    page &&
    bodyEl.clientHeight > 0 &&
    bodyEl.scrollHeight > bodyEl.clientHeight + 1 &&
    readerOverflowRepaginatedSig !== ctx.layoutSig
  ) {
    readerOverflowRepaginatedSig = ctx.layoutSig;
    const prog = computeReaderProgress();
    requestAnimationFrame(() => {
      if (el.readerOverlay.hidden || !state.readerData) return;
      readerPageDomCache.clear();
      readerChapterPagesCache.clear();
      readerPageMetricsCache.clear();
      const freshMetrics = measureBookPageCapacity(el.bookPageLeftBody, { forceFresh: true });
      const tightened = {
        ...freshMetrics,
        maxLines: Math.max(4, freshMetrics.maxLines - 1),
        safeHeight: Math.max(150, Math.floor(Math.max(4, freshMetrics.maxLines - 1) * freshMetrics.lineHeightPx)),
        maxCharsPerPage: freshMetrics.charsPerLine * Math.max(4, freshMetrics.maxLines - 1)
      };
      state.readerPageMetrics = tightened;
      const clampedIdx = state.readerChapterIndex;
      const chapter = state.readerData.chapters[clampedIdx];
      const authors = Array.isArray(state.readerBook?.authors) ? state.readerBook.authors.join(', ') : '';
      state.readerPages = paginateChapterIntoBookPages(chapter, el.bookPageLeftBody, {
        bookTitle: state.readerBook?.title || '',
        authorText: authors,
        chapterNum: clampedIdx + 1,
        totalChapters: state.readerData.chapters.length,
        metrics: tightened,
        probeEl: getOrCreateReaderMeasureProbe()
      });
      const sig = getReaderLayoutSignature(tightened);
      readerChapterPagesCache.set(`${sig}|ch${clampedIdx}`, state.readerPages);
      const totalPages = Math.max(1, state.readerPages.length);
      let target = Math.round(prog.scrollRatio * Math.max(0, totalPages - 1));
      if (isTwoPageSpread() && target % 2 !== 0) target -= 1;
      state.readerPageIndex = Math.max(0, target);
      renderCurrentReaderSpread({ persist: false });
    });
  }
}

function prewarmAdjacentReaderSpreads(leftIdx, twoPage, ctx) {
  cancelReaderPrewarm();
  const totalPages = state.readerPages.length;
  if (!totalPages) return;

  const step = twoPage ? 2 : 1;
  const targets = [];
  const nextLeft = leftIdx + step;
  const prevLeft = leftIdx - step;

  if (nextLeft < totalPages) {
    targets.push({ idx: nextLeft, side: 'left' });
    if (twoPage) targets.push({ idx: nextLeft + 1, side: 'right' });
  }
  if (prevLeft >= 0) {
    targets.push({ idx: prevLeft, side: 'left' });
    if (twoPage) targets.push({ idx: prevLeft + 1, side: 'right' });
  }

  if (!targets.length) return;

  const expectedSig = ctx.layoutSig;
  const expectedChapter = ctx.chapterIndex;
  const runPrewarm = () => {
    readerPrewarmHandle = null;
    if (el.readerOverlay.hidden || !state.readerData || state.readerChapterIndex !== expectedChapter) return;
    for (const target of targets) {
      const page = target.idx < totalPages ? state.readerPages[target.idx] : null;
      const pageNumber = target.idx + 1;
      const key = getReaderPageCacheKey(expectedSig, expectedChapter, pageNumber, target.side, !page);
      if (!readerPageDomCache.has(key)) {
        readerPageDomCache.set(
          key,
          buildBookPageCacheEntry(page, { ...ctx, side: target.side, pageNumber })
        );
      }
    }
  };

  if (typeof window.requestIdleCallback === 'function') {
    readerPrewarmHandle = {
      type: 'idle',
      id: window.requestIdleCallback(runPrewarm, { timeout: 220 })
    };
  } else {
    readerPrewarmHandle = {
      type: 'timeout',
      id: setTimeout(runPrewarm, 50)
    };
  }
}

const READER_TURN_CLASSES = [
  'is-turning-out',
  'is-turning-prep',
  'is-turning-in',
  'turn-next',
  'turn-prev',
  'turn-neutral'
];

let readerTurnToken = 0;
let readerTurnOutTimer = null;
let readerTurnInTimer = null;
let readerIsFadingOut = false;

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

function getPageTurnTimings() {
  const isTv = document.body.classList.contains('tv-mode');
  return isTv
    ? { outMs: 155, inMs: 280, staggerMs: 46 }
    : { outMs: 115, inMs: 210, staggerMs: 30 };
}

function clearReaderTurnTransition() {
  readerTurnToken += 1;
  clearTimeout(readerTurnOutTimer);
  clearTimeout(readerTurnInTimer);
  readerTurnOutTimer = null;
  readerTurnInTimer = null;
  readerIsFadingOut = false;
  el.bookSpread.classList.remove(...READER_TURN_CLASSES);
}

function triggerSpreadFadeIn(dirClass, token) {
  const { inMs, staggerMs } = getPageTurnTimings();
  el.bookSpread.classList.remove('is-turning-out', 'is-turning-in', 'turn-next', 'turn-prev', 'turn-neutral');
  el.bookSpread.classList.add('is-turning-prep', dirClass);
  // Commit staged opacity: 0 + incoming offset before starting GPU transition
  void el.bookSpread.offsetWidth;

  requestAnimationFrame(() => {
    if (token !== readerTurnToken || el.readerOverlay.hidden) return;
    el.bookSpread.classList.remove('is-turning-prep');
    el.bookSpread.classList.add('is-turning-in', dirClass);

    readerTurnInTimer = setTimeout(() => {
      if (token !== readerTurnToken) return;
      el.bookSpread.classList.remove(...READER_TURN_CLASSES);
    }, inMs + staggerMs + 40);
  });
}

function scheduleSpreadTransition(direction, applySwapFn) {
  if (prefersReducedMotion() || el.readerOverlay.hidden || el.bookSpread.hidden) {
    clearReaderTurnTransition();
    applySwapFn();
    return;
  }

  const dirClass =
    direction === 'next' ? 'turn-next' : direction === 'prev' ? 'turn-prev' : 'turn-neutral';
  const { outMs, staggerMs } = getPageTurnTimings();
  const wasFadingOut = readerIsFadingOut;
  const token = ++readerTurnToken;

  clearTimeout(readerTurnOutTimer);
  clearTimeout(readerTurnInTimer);
  readerTurnInTimer = null;
  readerIsFadingOut = true;

  el.bookSpread.classList.remove('is-turning-prep', 'is-turning-in', 'turn-next', 'turn-prev', 'turn-neutral');
  el.bookSpread.classList.add('is-turning-out', dirClass);

  // Coalesce rapid TV remote presses so flipping multiple spreads stays crisp and responsive
  const waitMs = wasFadingOut ? Math.min(outMs, 95) : outMs + (isTwoPageSpread() ? Math.round(staggerMs * 0.5) : 0);

  readerTurnOutTimer = setTimeout(() => {
    if (token !== readerTurnToken || el.readerOverlay.hidden) return;
    readerIsFadingOut = false;
    el.bookSpread.classList.remove('is-turning-out', 'is-turning-in', 'turn-next', 'turn-prev', 'turn-neutral');
    el.bookSpread.classList.add('is-turning-prep', dirClass);
    applySwapFn();
    triggerSpreadFadeIn(dirClass, token);
  }, waitMs);
}

function renderCurrentReaderSpread({ persist = true } = {}) {
  const book = state.readerBook;
  const data = state.readerData;
  if (!book || !data || !state.readerPages.length) return;

  const twoPage = isTwoPageSpread();
  el.bookBindingFrame.classList.toggle('is-single-page', !twoPage);
  el.bookSpread.classList.toggle('is-single-page', !twoPage);
  el.readerStateContainer.hidden = true;
  el.bookBindingFrame.hidden = false;
  el.bookSpread.hidden = false;

  const totalPages = state.readerPages.length;
  let leftIdx = Math.min(Math.max(0, state.readerPageIndex), totalPages - 1);
  if (twoPage && leftIdx % 2 !== 0) {
    leftIdx -= 1;
  }
  state.readerPageIndex = leftIdx;

  const chapter = data.chapters[state.readerChapterIndex];
  const metrics = state.readerPageMetrics || measureBookPageCapacity(el.bookPageLeftBody);
  const layoutSig = getReaderLayoutSignature(metrics);
  const ctx = {
    book,
    chapter,
    chapterIndex: state.readerChapterIndex,
    totalChapters: data.chapters.length,
    layoutSig
  };

  renderSingleBookPage(
    el.bookPageLeftHeader,
    el.bookPageLeftBody,
    el.bookPageLeftFooter,
    state.readerPages[leftIdx],
    { ...ctx, side: 'left', pageNumber: leftIdx + 1 }
  );

  if (twoPage) {
    const rightIdx = leftIdx + 1;
    renderSingleBookPage(
      el.bookPageRightHeader,
      el.bookPageRightBody,
      el.bookPageRightFooter,
      rightIdx < totalPages ? state.readerPages[rightIdx] : null,
      { ...ctx, side: 'right', pageNumber: rightIdx + 1 }
    );
  }

  el.readerBottomBar.hidden = false;
  updateReaderProgressUi({ persist });
  updateReaderTtsUi();
  prewarmAdjacentReaderSpreads(leftIdx, twoPage, ctx);
}

function prepareReaderChapter(chapterIndex, pageTarget = 0) {
  const book = state.readerBook;
  const data = state.readerData;
  if (!book || !data || !data.chapters.length) return false;

  const clampedIdx = Math.min(Math.max(0, chapterIndex), data.chapters.length - 1);
  state.readerChapterIndex = clampedIdx;
  const chapter = data.chapters[clampedIdx];
  const authors = Array.isArray(book.authors) && book.authors.length ? book.authors.join(', ') : '';

  // Ensure the book spread layout matches the active spread mode BEFORE measuring page dimensions
  const twoPage = isTwoPageSpread();
  el.readerStateContainer.hidden = true;
  el.bookBindingFrame.hidden = false;
  el.bookSpread.hidden = false;
  el.bookBindingFrame.classList.toggle('is-single-page', !twoPage);
  el.bookSpread.classList.toggle('is-single-page', !twoPage);
  el.readerBottomBar.hidden = false;

  // Measure exact character & line capacity of book-page-body using reader-measure-probe
  const metrics = measureBookPageCapacity(el.bookPageLeftBody);
  const chapterCacheKey = `${getReaderLayoutSignature(metrics)}|ch${clampedIdx}`;
  const cachedPages = readerChapterPagesCache.get(chapterCacheKey);
  if (cachedPages) {
    state.readerPages = cachedPages;
  } else {
    state.readerPages = paginateChapterIntoBookPages(chapter, el.bookPageLeftBody, {
      bookTitle: book.title,
      authorText: authors,
      chapterNum: clampedIdx + 1,
      totalChapters: data.chapters.length,
      metrics,
      probeEl: getOrCreateReaderMeasureProbe()
    });
    readerChapterPagesCache.set(chapterCacheKey, state.readerPages);
  }

  const totalPages = Math.max(1, state.readerPages.length);
  if (pageTarget === 'end') {
    state.readerPageIndex = twoPage
      ? totalPages % 2 === 0
        ? Math.max(0, totalPages - 2)
        : Math.max(0, totalPages - 1)
      : Math.max(0, totalPages - 1);
  } else if (typeof pageTarget === 'object' && pageTarget && typeof pageTarget.ratio === 'number') {
    let target = Math.round(pageTarget.ratio * Math.max(0, totalPages - 1));
    if (twoPage && target % 2 !== 0) target -= 1;
    state.readerPageIndex = Math.max(0, target);
  } else {
    let target = Math.min(Math.max(0, Number(pageTarget) || 0), totalPages - 1);
    if (twoPage && target % 2 !== 0) target -= 1;
    state.readerPageIndex = Math.max(0, target);
  }

  renderReaderToc();
  return true;
}

function goToReaderChapter(chapterIndex, pageTarget = 0, { persist = true, animate = false } = {}) {
  if (!state.readerBook || !state.readerData || !state.readerData.chapters.length) return;

  if (animate === 'reveal' && !prefersReducedMotion()) {
    clearReaderTurnTransition();
    const token = ++readerTurnToken;
    el.bookSpread.classList.add('is-turning-prep', 'turn-neutral');
    if (!prepareReaderChapter(chapterIndex, pageTarget)) return;
    renderCurrentReaderSpread({ persist });
    triggerSpreadFadeIn('turn-neutral', token);
    return;
  }

  if (animate && !prefersReducedMotion() && !el.bookSpread.hidden) {
    if (!prepareReaderChapter(chapterIndex, pageTarget)) return;
    const dir = animate === 'next' || animate === 'prev' ? animate : 'neutral';
    scheduleSpreadTransition(dir, () => renderCurrentReaderSpread({ persist }));
    return;
  }

  clearReaderTurnTransition();
  if (!prepareReaderChapter(chapterIndex, pageTarget)) return;
  renderCurrentReaderSpread({ persist });
}

function turnReaderPage(delta) {
  const data = state.readerData;
  const book = state.readerBook;
  if (!data || !book || !state.readerPages.length) return;

  const wasSpeaking = readerTtsState.status === 'speaking';
  const wasPaused = readerTtsState.status === 'paused';
  if (wasSpeaking || wasPaused) {
    chapterTts.stop({ silent: true });
    readerTtsState = { status: 'idle', pageIndex: state.readerPageIndex };
  }

  const resumeIfSpeaking = () => {
    if (wasSpeaking && !el.readerOverlay.hidden && state.readerData) {
      const ch = state.readerData.chapters[state.readerChapterIndex];
      chapterTts.startChapter(ch, state.readerPages, state.readerPageIndex);
    } else {
      updateReaderTtsUi();
    }
  };

  const direction = delta > 0 ? 'next' : 'prev';
  const step = isTwoPageSpread() ? 2 : 1;
  const nextPage = state.readerPageIndex + delta * step;
  if (nextPage >= 0 && nextPage < state.readerPages.length) {
    state.readerPageIndex = nextPage;
    scheduleSpreadTransition(direction, () => {
      renderCurrentReaderSpread({ persist: true });
      resumeIfSpeaking();
    });
    return;
  }

  if (delta > 0) {
    if (state.readerChapterIndex < data.chapters.length - 1) {
      if (prepareReaderChapter(state.readerChapterIndex + 1, 0)) {
        scheduleSpreadTransition('next', () => {
          renderCurrentReaderSpread({ persist: true });
          resumeIfSpeaking();
        });
      }
    } else {
      clearReaderTurnTransition();
      stopReaderTts({ closeBar: true });
      setBookShelf(book, 'finished');
      saveReadingProgress(book.key, {
        chapterIndex: state.readerChapterIndex,
        scrollRatio: 1,
        percent: 100,
        totalChapters: data.chapters.length
      });
      updateShelfBadge();
      showToast(`Finished “${book.title}”`);
      closeReader();
    }
  } else if (delta < 0 && state.readerChapterIndex > 0) {
    if (prepareReaderChapter(state.readerChapterIndex - 1, 'end')) {
      scheduleSpreadTransition('prev', () => {
        renderCurrentReaderSpread({ persist: true });
        resumeIfSpeaking();
      });
    }
  }
}

function renderReaderLoading(book) {
  clearReaderTurnTransition();
  stopReaderTts({ closeBar: true });
  el.readerBottomBar.hidden = true;
  el.btnReaderToc.hidden = true;
  el.btnReaderTts.hidden = true;
  el.bookBindingFrame.hidden = true;
  el.bookSpread.hidden = true;
  el.readerStateContainer.hidden = false;
  const box = createEl('div', 'reader-state-box');
  box.append(
    createEl('h3', '', `Opening “${book.title}”…`),
    createEl('p', '', 'Typesetting pages to fit your screen.')
  );
  const lines = createEl('div', 'reader-loading-lines');
  lines.append(
    createEl('div', 'reader-loading-line w-95'),
    createEl('div', 'reader-loading-line w-80'),
    createEl('div', 'reader-loading-line w-95'),
    createEl('div', 'reader-loading-line w-65')
  );
  box.appendChild(lines);
  el.readerStateContainer.replaceChildren(box);
}

function renderReaderUnavailable(book) {
  clearReaderTurnTransition();
  stopReaderTts({ closeBar: true });
  el.readerBottomBar.hidden = true;
  el.btnReaderToc.hidden = true;
  el.btnReaderTts.hidden = true;
  el.bookBindingFrame.hidden = true;
  el.bookSpread.hidden = true;
  el.readerStateContainer.hidden = false;
  const prefs = getPrefs();
  const libbyUrl = getLibbySearchUrl(book.title, prefs.libbySlug);
  const olUrl = getOpenLibraryWorkUrl(book.key);
  const worldCatUrl = getWorldCatSearchUrl(book.isbn, book.title);

  const box = createEl('div', 'reader-state-box');
  box.append(
    createEl('h3', '', 'Available Free Through Your Local Library'),
    createEl(
      'p',
      '',
      'A verified public-domain edition (such as Project Gutenberg) was not found for this book, so it cannot be opened directly in this app. Use any link below to borrow it free from your local public library.'
    )
  );
  const actions = createEl('div', 'reader-state-actions');
  actions.append(
    createSafeExternalLink(libbyUrl, 'Borrow Free in Libby ↗', 'btn-gold', 'libbyapp.com'),
    createSafeExternalLink(olUrl, 'Open Library ↗', 'btn-secondary', 'openlibrary.org'),
    createSafeExternalLink(worldCatUrl, 'Local Library (WorldCat) ↗', 'btn-secondary', 'search.worldcat.org')
  );
  box.appendChild(actions);
  el.readerStateContainer.replaceChildren(box);
  el.readerProgressFill.style.width = '0%';
}

async function openReader(book) {
  const token = ++state.readerLoadToken;
  clearReaderTurnTransition();
  clearReaderPageCaches();
  state.readerBook = book;
  state.readerData = null;
  state.readerChapterIndex = 0;
  state.readerPages = [];
  state.readerPageIndex = 0;

  toggleReaderToc(false);
  el.readerTitle.textContent = book.title;
  el.readerProgressFill.style.width = '0%';
  el.readerTocList.replaceChildren();
  renderReaderLoading(book);

  el.readerOverlay.classList.remove('is-entering');
  el.readerOverlay.hidden = false;
  if (!prefersReducedMotion()) {
    void el.readerOverlay.offsetWidth;
    el.readerOverlay.classList.add('is-entering');
  }
  syncBodyScrollLock();
  el.btnCloseReader.focus();

  try {
    const data = await loadBookForReader(book);
    if (token !== state.readerLoadToken || el.readerOverlay.hidden) return;

    state.readerData = data;
    const saved = getReadingProgress(book.key);
    const startChapter = saved && saved.chapterIndex < data.chapters.length ? saved.chapterIndex : 0;
    const startRatio = saved && saved.chapterIndex === startChapter ? saved.scrollRatio : 0;

    requestAnimationFrame(() => {
      if (token !== state.readerLoadToken || el.readerOverlay.hidden) return;
      goToReaderChapter(startChapter, { ratio: startRatio }, { persist: true, animate: 'reveal' });
      el.readerPageStage.focus();

      // If fonts finish loading after initial open and alter measured capacity, re-calibrate cleanly once
      if (document.fonts?.ready && document.fonts.status !== 'loaded') {
        document.fonts.ready.then(() => {
          if (token !== state.readerLoadToken || el.readerOverlay.hidden || !state.readerData) return;
          const prev = state.readerPageMetrics;
          const next = measureBookPageCapacity(el.bookPageLeftBody, { forceFresh: true });
          if (prev && (prev.charsPerLine !== next.charsPerLine || prev.maxLines !== next.maxLines)) {
            const prog = computeReaderProgress();
            clearReaderPageCaches();
            goToReaderChapter(prog.chapterIndex, { ratio: prog.scrollRatio }, { persist: false });
          }
        });
      }
    });
  } catch {
    if (token !== state.readerLoadToken || el.readerOverlay.hidden) return;
    renderReaderUnavailable(book);
  }
}

function closeReader() {
  if (el.readerOverlay.hidden) return false;
  if (!el.readerTocDrawer.hidden) {
    toggleReaderToc(false);
    return true;
  }
  stopReaderTts({ closeBar: true });
  clearReaderTurnTransition();
  clearReaderPageCaches();
  destroyReaderMeasureProbe();
  if (state.readerBook && state.readerData) {
    updateReaderProgressUi({ persist: true });
  }
  state.readerLoadToken += 1;
  el.readerOverlay.classList.remove('is-entering');
  el.readerOverlay.hidden = true;
  el.bookPageLeftBody.replaceChildren();
  el.bookPageRightBody.replaceChildren();
  el.readerStateContainer.replaceChildren();
  syncBodyScrollLock();
  if (state.view === 'abbey') renderAbbeyView();
  if (state.view === 'shelf') renderShelf();
  if (state.activeBook && !el.bookModal.hidden) {
    openBookModal(state.activeBook, { preserveFocus: true });
  }
  el.btnCloseModal.focus();
  return true;
}

function setupExportImport() {
  el.btnExportShelf.addEventListener('click', () => {
    const json = exportLibraryJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `open-library-shelf-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Bookshelf exported to JSON');
  });

  el.importShelfInput.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = importLibraryJson(text);
      updateShelfBadge();
      applyPrefs();
      const importedPrefs = getPrefs();
      populateTtsRateOptions(importedPrefs.readerTtsRate || 1.0);
      chapterTts.setRate(importedPrefs.readerTtsRate || 1.0);
      chapterTts.setVoiceUri(importedPrefs.readerTtsVoiceUri || '');
      populateTtsVoiceOptions(chapterTts.refreshVoices());
      renderShelf();
      showToast(`Imported bookshelf (${count} saved books)`);
    } catch (err) {
      showToast(err.message || 'Could not import file');
    } finally {
      event.target.value = '';
    }
  });
}

function setupPwa() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.deferredInstallPrompt = event;
    el.btnInstallPwa.hidden = false;
  });

  el.btnInstallPwa.addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    el.btnInstallPwa.hidden = true;
  });
}

function bindEvents() {
  el.navButtons().forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  el.btnTheme.addEventListener('click', toggleTheme);
  el.btnThemeMobile.addEventListener('click', toggleTheme);
  el.btnTvMode.addEventListener('click', toggleTvMode);
  el.btnTvModeMobile.addEventListener('click', toggleTvMode);

  el.btnLibbySettings.addEventListener('click', openLibbyModal);
  el.btnLibbyMobile.addEventListener('click', openLibbyModal);
  el.btnHeroLibby.addEventListener('click', openLibbyModal);
  el.btnHeroDiscover.addEventListener('click', () => switchView('discover'));

  el.btnCloseLibbyModal.addEventListener('click', closeLibbyModal);
  el.libbyModal.addEventListener('click', (event) => {
    if (event.target === el.libbyModal) closeLibbyModal();
  });

  el.libbySlugForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = el.libbySlugInput.value.trim();
    if (!raw) {
      updatePrefs({ libbySlug: '' });
      applyPrefs();
      closeLibbyModal();
      if (state.activeBook && !el.bookModal.hidden) {
        openBookModal(state.activeBook, { preserveFocus: true });
      }
      showToast('Using Libby global library locator');
      return;
    }
    const clean = sanitizeLibbySlug(raw);
    if (!clean) {
      showToast('Enter a valid library slug (letters, numbers, hyphens — e.g. aacpl)');
      return;
    }
    updatePrefs({ libbySlug: clean });
    applyPrefs();
    closeLibbyModal();
    if (state.activeBook && !el.bookModal.hidden) {
      openBookModal(state.activeBook, { preserveFocus: true });
    }
    showToast(`Saved local Libby library: ${clean}`);
  });

  el.btnClearLibbySlug.addEventListener('click', () => {
    el.libbySlugInput.value = '';
    updatePrefs({ libbySlug: '' });
    applyPrefs();
    closeLibbyModal();
    if (state.activeBook && !el.bookModal.hidden) {
      openBookModal(state.activeBook, { preserveFocus: true });
    }
    showToast('Cleared saved library — using Libby global locator');
  });

  el.accessButtons().forEach((btn) => {
    btn.addEventListener('click', () => {
      setAccessFilter(btn.dataset.access);
    });
  });

  // Debounced live search (450ms) + immediate submit to respect Open Library rate limits
  el.searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounceTimer);
    const value = sanitizeSearchQuery(el.searchInput.value);
    if (value.length < 3 || value === state.searchQuery) return;
    searchDebounceTimer = setTimeout(() => {
      runSearch(value);
    }, SEARCH_DEBOUNCE_MS);
  });

  el.globalSearchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(searchDebounceTimer);
    const clean = sanitizeSearchQuery(el.searchInput.value);
    if (!clean) return;
    el.searchInput.value = clean;
    runSearch(clean);
  });

  el.btnLoadMoreSearch.addEventListener('click', () => {
    runSearch(state.searchQuery, { append: true });
  });

  el.shelfTabs().forEach((tab) => {
    tab.addEventListener('click', () => {
      state.shelfFilter = tab.dataset.shelf;
      renderShelf();
    });
  });

  el.btnCloseModal.addEventListener('click', closeBookModal);
  el.bookModal.addEventListener('click', (event) => {
    if (event.target === el.bookModal) closeBookModal();
  });

  el.btnCloseReader.addEventListener('click', closeReader);
  el.btnReaderTextLittle.addEventListener('click', () => setReaderTextMode('little'));
  el.btnReaderTextBig.addEventListener('click', () => setReaderTextMode('big'));
  el.readerFontSelect.addEventListener('change', () => setReaderFontFamily(el.readerFontSelect.value));
  el.btnReaderTts.addEventListener('click', toggleReaderTtsBarAndPlayback);
  el.btnTtsPlayPause.addEventListener('click', handleTtsPlayPauseClick);
  el.btnTtsStop.addEventListener('click', () => {
    stopReaderTts({ closeBar: false });
    showToast('Audio narration stopped');
  });
  el.btnCloseReaderTts.addEventListener('click', () => {
    stopReaderTts({ closeBar: true });
    el.readerPageStage.focus();
  });
  el.ttsRateSelect.addEventListener('change', () => {
    const nextRate = Number(el.ttsRateSelect.value) || 1.0;
    const saved = updatePrefs({ readerTtsRate: nextRate });
    chapterTts.setRate(saved.readerTtsRate);
    showToast(`Narration speed ${formatTtsRate(saved.readerTtsRate)}`);
  });
  el.ttsVoiceSelect.addEventListener('change', () => {
    const nextUri = el.ttsVoiceSelect.value || '';
    const saved = updatePrefs({ readerTtsVoiceUri: nextUri });
    chapterTts.setVoiceUri(saved.readerTtsVoiceUri);
    const chosen = chapterTts.getSelectedVoice();
    showToast(chosen ? `Voice: ${chosen.name}` : 'Using default browser voice');
  });
  window.addEventListener('pagehide', () => chapterTts.stop({ silent: true }));
  window.addEventListener('beforeunload', () => chapterTts.stop({ silent: true }));

  el.btnReaderToc.addEventListener('click', () => toggleReaderToc());
  el.btnCloseReaderToc.addEventListener('click', () => toggleReaderToc(false));
  el.btnReaderPrev.addEventListener('click', () => turnReaderPage(-1));
  el.btnReaderNext.addEventListener('click', () => turnReaderPage(1));

  el.bookPageLeft.addEventListener('click', (event) => {
    if (!el.readerTocDrawer.hidden) {
      toggleReaderToc(false);
      return;
    }
    if (window.getSelection?.()?.toString()?.trim()) return;
    if (!isTwoPageSpread()) {
      const rect = el.bookPageLeft.getBoundingClientRect();
      const relX = (event.clientX - rect.left) / Math.max(1, rect.width);
      turnReaderPage(relX < 0.35 ? -1 : 1);
      return;
    }
    turnReaderPage(-1);
  });

  el.bookPageRight.addEventListener('click', () => {
    if (!el.readerTocDrawer.hidden) {
      toggleReaderToc(false);
      return;
    }
    if (window.getSelection?.()?.toString()?.trim()) return;
    turnReaderPage(1);
  });

  el.readerPageStage.addEventListener('click', (event) => {
    if (event.target === el.readerPageStage && !el.readerTocDrawer.hidden) {
      toggleReaderToc(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (el.readerOverlay.hidden || !state.readerData || !el.readerTocDrawer.hidden) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (event.key === 'PageDown' || (event.key === ' ' && tag !== 'BUTTON')) {
      event.preventDefault();
      turnReaderPage(1);
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      turnReaderPage(-1);
    } else if (event.key === 'b' || event.key === 'B') {
      event.preventDefault();
      setReaderTextMode(getPrefs().readerTextMode === 'big' ? 'little' : 'big');
    } else if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      toggleReaderTtsBarAndPlayback();
    }
  });

  let readerResizeTimer = null;
  window.addEventListener('resize', () => {
    if (el.readerOverlay.hidden || !state.readerData) return;
    clearTimeout(readerResizeTimer);
    readerResizeTimer = setTimeout(() => {
      if (el.readerOverlay.hidden || !state.readerData) return;
      clearReaderPageCaches();
      const prog = computeReaderProgress();
      goToReaderChapter(state.readerChapterIndex, { ratio: prog.scrollRatio }, { persist: false });
    }, 150);
  });

  initTvNavigation({
    onEscape: () => closeReader() || closeLibbyModal() || closeBookModal(),
    onToggleTvMode: toggleTvMode,
    onFocusSearch: () => {
      el.searchInput.focus();
      el.searchInput.select();
    }
  });
}

function isTvUserAgent() {
  const ua = navigator.userAgent || '';
  return /\bAFT[A-Z0-9]{1,6}\b|Silk\/|Android TV|SmartTV|SMART-TV|GoogleTV|Web0S|Tizen/i.test(ua);
}

function init() {
  const params = new URLSearchParams(window.location.search);
  const hasSavedState = Boolean(localStorage.getItem('open_library_lounge_v1'));
  if (params.get('tv') === '1') {
    updatePrefs({ tvMode: true, readerTextMode: 'big' });
  } else if (!hasSavedState && isTvUserAgent()) {
    // Automatically prepare 10-foot TV mode and Big Text on Amazon Fire TV / Android TV
    updatePrefs({ tvMode: true, readerTextMode: 'big' });
  }
  applyPrefs();
  const initialPrefs = getPrefs();
  populateTtsRateOptions(initialPrefs.readerTtsRate || 1.0);
  chapterTts.setRate(initialPrefs.readerTtsRate || 1.0);
  chapterTts.setVoiceUri(initialPrefs.readerTtsVoiceUri || '');
  populateTtsVoiceOptions(chapterTts.refreshVoices());
  updateShelfBadge();
  renderSubjectControls();
  bindEvents();
  setupExportImport();
  setupPwa();

  const matchedShelf = resolveAbbeyShelfId(params.get('shelf'));
  const initialQuery = sanitizeSearchQuery(params.get('q'));

  if (matchedShelf) {
    // Deep-link directly to a pre-cached Abbey shelf with zero external API calls
    state.abbeyListId = matchedShelf;
    state.view = 'abbey';
    renderAbbeyView();
    syncUrlState();
    return;
  }

  if (initialQuery) {
    // Deep-link to a sanitized search query with a single debounced Open Library request
    el.searchInput.value = initialQuery;
    state.searchQuery = initialQuery;
    switchView('search');
    el.searchHeading.textContent = `Results for “${initialQuery}”`;
    el.searchMeta.textContent = 'Preparing Open Library search…';
    el.searchLoadMoreWrap.hidden = true;
    renderSkeletons(el.searchGrid, 12);
    searchDebounceTimer = setTimeout(() => {
      runSearch(initialQuery);
    }, SEARCH_DEBOUNCE_MS);
    return;
  }

  // Home screen renders pre-cached Abbey Reading Lists with zero API calls
  renderAbbeyView();
  syncUrlState();
}

init();
