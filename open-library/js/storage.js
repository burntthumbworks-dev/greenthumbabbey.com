// Local-only bookshelf, history, notes, and UI preferences ($0 storage)
// Privacy guarantee: never stores library card numbers or PINs — only an optional public Libby library URL slug.

const STORAGE_KEY = 'open_library_lounge_v1';
const VALID_SHELVES = new Set(['want', 'reading', 'finished']);
const VALID_THEMES = new Set(['parchment', 'candlelight']);
const VALID_ACCESS_FILTERS = new Set(['all', 'public', 'borrow']);
const VALID_BOOK_ACCESS = new Set(['public', 'borrow', 'info']);
const VALID_READER_FONTS = new Set(['serif', 'sans']);
const VALID_READER_SURFACES = new Set(['theme', 'parchment', 'sepia', 'candlelight']);
const VALID_READER_TEXT_MODES = new Set(['little', 'big']);
const WORK_KEY_PATTERN = /^\/(?:works|books|edition|authors)\/[A-Za-z0-9_-]{1,64}$/;
const IA_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const TEXT_FILE_PATTERN = /^[A-Za-z0-9._-]{1,180}\.txt$/i;
const ISBN_PATTERN = /^[0-9Xx-]{10,17}$/;
const LIBBY_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;
const DISALLOWED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB cap
const MAX_SHELF_ENTRIES = 1000;
const MAX_PROGRESS_ENTRIES = 500;
const MAX_NOTE_LENGTH = 5000;

const DEFAULT_STATE = {
  shelves: {}, // workKey -> { book, shelf: 'want'|'reading'|'finished', rating: 0..5, note: '', updatedAt }
  progress: {}, // workKey -> { chapterIndex, scrollRatio, percent, totalChapters, updatedAt }
  recent: [],  // array of normalized books (max 24)
  prefs: {
    theme: 'parchment', // 'parchment' (Cozy Abbey Light) | 'candlelight' (Dark)
    tvMode: false,
    accessFilter: 'all', // 'all' | 'public' | 'borrow'
    libbySlug: '', // Optional public Libby URL slug only (e.g. "aacpl", "bcpl")
    readerFontSize: 19,
    readerFontFamily: 'serif',
    readerSurface: 'theme',
    readerTextMode: 'little', // 'little' | 'big'
    readerTtsRate: 1.0,
    readerTtsVoiceUri: ''
  }
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeWorkKey(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const clean = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (DISALLOWED_KEYS.has(clean) || !WORK_KEY_PATTERN.test(clean)) return null;
  return clean;
}

function sanitizeLibbySlug(raw) {
  if (typeof raw !== 'string') return '';
  let candidate = raw.trim().toLowerCase();
  if (!candidate) return '';
  const match = candidate.match(/libbyapp\.com\/library\/([a-z0-9][a-z0-9-]{0,62})/);
  if (match) candidate = match[1];
  candidate = candidate.replace(/^\/+|\/+$/g, '');
  return LIBBY_SLUG_PATTERN.test(candidate) ? candidate : '';
}

function normalizeTheme(rawTheme, fallback) {
  if (rawTheme === 'paper') return 'parchment';
  if (rawTheme === 'evening') return 'candlelight';
  return VALID_THEMES.has(rawTheme) ? rawTheme : fallback;
}

function sanitizeIsbn(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISBN_PATTERN.test(trimmed)) return null;
  const digits = trimmed.replace(/-/g, '').toUpperCase();
  return digits.length === 10 || digits.length === 13 ? digits : null;
}

function sanitizeBook(raw) {
  if (!isPlainObject(raw)) return null;
  const key = sanitizeWorkKey(raw.key);
  if (!key) return null;

  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 300)
      : 'Untitled Book';

  const authors = Array.isArray(raw.authors)
    ? raw.authors
        .filter((a) => typeof a === 'string' && a.trim())
        .map((a) => a.trim().slice(0, 120))
        .slice(0, 10)
    : [];

  const year =
    typeof raw.year === 'number' && Number.isFinite(raw.year) && raw.year >= -4000 && raw.year <= 3000
      ? Math.trunc(raw.year)
      : null;

  const isbn = sanitizeIsbn(raw.isbn);

  const coverIdNum =
    typeof raw.coverId === 'number'
      ? raw.coverId
      : typeof raw.coverId === 'string' && /^\d{1,12}$/.test(raw.coverId.trim())
        ? Number(raw.coverId.trim())
        : null;
  const coverId =
    coverIdNum !== null && Number.isSafeInteger(coverIdNum) && coverIdNum > 0 ? coverIdNum : null;

  let iaId = null;
  if (typeof raw.iaId === 'string') {
    const trimmedIa = raw.iaId.trim();
    if (
      trimmedIa &&
      trimmedIa !== '.' &&
      trimmedIa !== '..' &&
      !trimmedIa.includes('..') &&
      IA_ID_PATTERN.test(trimmedIa)
    ) {
      iaId = trimmedIa;
    }
  }

  const access = VALID_BOOK_ACCESS.has(raw.access) ? raw.access : 'info';
  const editionCount =
    typeof raw.editionCount === 'number' && Number.isFinite(raw.editionCount) && raw.editionCount >= 0
      ? Math.trunc(raw.editionCount)
      : null;

  const subjects = Array.isArray(raw.subjects)
    ? raw.subjects
        .filter((s) => typeof s === 'string' && s.trim())
        .map((s) => s.trim().slice(0, 80))
        .slice(0, 10)
    : [];

  let textSource = null;
  if (isPlainObject(raw.textSource)) {
    const tsIa = typeof raw.textSource.iaId === 'string' ? raw.textSource.iaId.trim() : '';
    const tsFile = typeof raw.textSource.file === 'string' ? raw.textSource.file.trim() : '';
    if (
      tsIa &&
      tsIa !== '.' &&
      tsIa !== '..' &&
      !tsIa.includes('..') &&
      IA_ID_PATTERN.test(tsIa) &&
      tsFile &&
      !tsFile.includes('..') &&
      !tsFile.includes('/') &&
      !tsFile.includes('\\') &&
      TEXT_FILE_PATTERN.test(tsFile)
    ) {
      textSource = { iaId: tsIa, file: tsFile };
    }
  }

  return {
    key,
    title,
    authors: authors.length ? authors : ['Unknown Author'],
    year,
    isbn,
    coverId,
    iaId,
    textSource,
    access,
    editionCount,
    subjects
  };
}

function sanitizePrefs(rawPrefs, basePrefs = DEFAULT_STATE.prefs) {
  if (!isPlainObject(rawPrefs)) return { ...basePrefs };
  const fontSizeNum =
    typeof rawPrefs.readerFontSize === 'number' && Number.isFinite(rawPrefs.readerFontSize)
      ? Math.min(26, Math.max(15, Math.round(rawPrefs.readerFontSize)))
      : basePrefs.readerFontSize;
  const ttsRateNum =
    typeof rawPrefs.readerTtsRate === 'number' && Number.isFinite(rawPrefs.readerTtsRate)
      ? Math.min(2.0, Math.max(0.5, Math.round(rawPrefs.readerTtsRate * 100) / 100))
      : basePrefs.readerTtsRate;
  const ttsVoiceUri =
    typeof rawPrefs.readerTtsVoiceUri === 'string'
      ? rawPrefs.readerTtsVoiceUri.trim().slice(0, 200)
      : basePrefs.readerTtsVoiceUri;
  return {
    theme: normalizeTheme(rawPrefs.theme, basePrefs.theme),
    tvMode: typeof rawPrefs.tvMode === 'boolean' ? rawPrefs.tvMode : basePrefs.tvMode,
    accessFilter: VALID_ACCESS_FILTERS.has(rawPrefs.accessFilter)
      ? rawPrefs.accessFilter
      : basePrefs.accessFilter,
    libbySlug:
      typeof rawPrefs.libbySlug === 'string'
        ? sanitizeLibbySlug(rawPrefs.libbySlug)
        : basePrefs.libbySlug,
    readerFontSize: fontSizeNum,
    readerFontFamily: VALID_READER_FONTS.has(rawPrefs.readerFontFamily)
      ? rawPrefs.readerFontFamily
      : basePrefs.readerFontFamily,
    readerSurface: VALID_READER_SURFACES.has(rawPrefs.readerSurface)
      ? rawPrefs.readerSurface
      : basePrefs.readerSurface,
    readerTextMode: VALID_READER_TEXT_MODES.has(rawPrefs.readerTextMode)
      ? rawPrefs.readerTextMode
      : basePrefs.readerTextMode,
    readerTtsRate: ttsRateNum,
    readerTtsVoiceUri: ttsVoiceUri
  };
}

function sanitizeProgressMap(rawProgress) {
  const clean = Object.create(null);
  if (!isPlainObject(rawProgress)) return clean;

  let count = 0;
  for (const [rawKey, entry] of Object.entries(rawProgress)) {
    if (count >= MAX_PROGRESS_ENTRIES) break;
    const key = sanitizeWorkKey(rawKey);
    if (!key || !isPlainObject(entry)) continue;

    const chapterIndex =
      typeof entry.chapterIndex === 'number' && Number.isFinite(entry.chapterIndex)
        ? Math.max(0, Math.trunc(entry.chapterIndex))
        : 0;
    const scrollRatio =
      typeof entry.scrollRatio === 'number' && Number.isFinite(entry.scrollRatio)
        ? Math.min(1, Math.max(0, entry.scrollRatio))
        : 0;
    const percent =
      typeof entry.percent === 'number' && Number.isFinite(entry.percent)
        ? Math.min(100, Math.max(0, Math.round(entry.percent)))
        : 0;
    const totalChapters =
      typeof entry.totalChapters === 'number' && Number.isFinite(entry.totalChapters)
        ? Math.max(1, Math.trunc(entry.totalChapters))
        : 1;
    const updatedAt =
      typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) && entry.updatedAt > 0
        ? entry.updatedAt
        : Date.now();

    clean[key] = { chapterIndex, scrollRatio, percent, totalChapters, updatedAt };
    count += 1;
  }

  return clean;
}

function sanitizeShelvesMap(rawShelves) {
  const clean = Object.create(null);
  if (!isPlainObject(rawShelves)) return clean;

  let count = 0;
  for (const [rawKey, entry] of Object.entries(rawShelves)) {
    if (count >= MAX_SHELF_ENTRIES) break;
    if (DISALLOWED_KEYS.has(rawKey) || !isPlainObject(entry)) continue;

    const book = sanitizeBook(entry.book);
    if (!book) continue;

    const shelf = VALID_SHELVES.has(entry.shelf) ? entry.shelf : 'want';
    const ratingRaw = typeof entry.rating === 'number' && Number.isFinite(entry.rating) ? Math.trunc(entry.rating) : 0;
    const rating = Math.min(5, Math.max(0, ratingRaw));
    const note = typeof entry.note === 'string' ? entry.note.slice(0, MAX_NOTE_LENGTH) : '';
    const updatedAt =
      typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) && entry.updatedAt > 0
        ? entry.updatedAt
        : Date.now();

    clean[book.key] = { book, shelf, rating, note, updatedAt };
    count += 1;
  }

  return clean;
}

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        shelves: Object.create(null),
        progress: Object.create(null),
        recent: [],
        prefs: { ...DEFAULT_STATE.prefs }
      };
    }
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return {
        shelves: Object.create(null),
        progress: Object.create(null),
        recent: [],
        prefs: { ...DEFAULT_STATE.prefs }
      };
    }
    return {
      shelves: sanitizeShelvesMap(parsed.shelves),
      progress: sanitizeProgressMap(parsed.progress),
      recent: Array.isArray(parsed.recent)
        ? parsed.recent.map(sanitizeBook).filter(Boolean).slice(0, 24)
        : [],
      prefs: sanitizePrefs(parsed.prefs, DEFAULT_STATE.prefs)
    };
  } catch {
    return {
      shelves: Object.create(null),
      progress: Object.create(null),
      recent: [],
      prefs: { ...DEFAULT_STATE.prefs }
    };
  }
}

function writeState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getPrefs() {
  return readState().prefs;
}

export function updatePrefs(patch) {
  const state = readState();
  state.prefs = sanitizePrefs(patch, state.prefs);
  writeState(state);
  return state.prefs;
}

export function getShelfEntry(workKey) {
  const cleanKey = sanitizeWorkKey(workKey);
  if (!cleanKey) return null;
  const state = readState();
  return Object.hasOwn(state.shelves, cleanKey) ? state.shelves[cleanKey] : null;
}

export function setBookShelf(book, shelf) {
  const cleanBook = sanitizeBook(book);
  if (!cleanBook) return null;
  const state = readState();
  if (!shelf) {
    delete state.shelves[cleanBook.key];
  } else {
    const validShelf = VALID_SHELVES.has(shelf) ? shelf : 'want';
    const existing = Object.hasOwn(state.shelves, cleanBook.key)
      ? state.shelves[cleanBook.key]
      : { rating: 0, note: '' };
    state.shelves[cleanBook.key] = {
      ...existing,
      book: cleanBook,
      shelf: validShelf,
      updatedAt: Date.now()
    };
  }
  writeState(state);
  return Object.hasOwn(state.shelves, cleanBook.key) ? state.shelves[cleanBook.key] : null;
}

export function updateBookMeta(book, { rating, note }) {
  const cleanBook = sanitizeBook(book);
  if (!cleanBook) return null;
  const state = readState();
  const existing = Object.hasOwn(state.shelves, cleanBook.key)
    ? state.shelves[cleanBook.key]
    : {
        book: cleanBook,
        shelf: 'want',
        rating: 0,
        note: ''
      };
  const safeRating =
    typeof rating === 'number' && Number.isFinite(rating)
      ? Math.min(5, Math.max(0, Math.trunc(rating)))
      : existing.rating;
  const safeNote = typeof note === 'string' ? note.slice(0, MAX_NOTE_LENGTH) : existing.note;

  state.shelves[cleanBook.key] = {
    ...existing,
    book: cleanBook,
    rating: safeRating,
    note: safeNote,
    updatedAt: Date.now()
  };
  writeState(state);
  return state.shelves[cleanBook.key];
}

export function recordRecent(book) {
  const cleanBook = sanitizeBook(book);
  if (!cleanBook) return;
  const state = readState();
  state.recent = [cleanBook, ...state.recent.filter((b) => b.key !== cleanBook.key)].slice(0, 24);
  writeState(state);
}

export function getShelfBooks(filter = 'all') {
  const state = readState();
  if (filter === 'recent') {
    return state.recent;
  }
  const entries = Object.values(state.shelves)
    .filter((entry) => filter === 'all' || entry.shelf === filter)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return entries.map((e) => e.book);
}

export function getSavedCount() {
  return Object.keys(readState().shelves).length;
}

export function getReadingProgress(workKey) {
  const cleanKey = sanitizeWorkKey(workKey);
  if (!cleanKey) return null;
  const state = readState();
  return Object.hasOwn(state.progress, cleanKey) ? state.progress[cleanKey] : null;
}

export function saveReadingProgress(workKey, { chapterIndex = 0, scrollRatio = 0, percent = 0, totalChapters = 1 } = {}) {
  const cleanKey = sanitizeWorkKey(workKey);
  if (!cleanKey) return null;
  const state = readState();
  state.progress[cleanKey] = {
    chapterIndex: Math.max(0, Math.trunc(chapterIndex)),
    scrollRatio: Math.min(1, Math.max(0, Number.isFinite(scrollRatio) ? scrollRatio : 0)),
    percent: Math.min(100, Math.max(0, Math.round(Number.isFinite(percent) ? percent : 0))),
    totalChapters: Math.max(1, Math.trunc(totalChapters)),
    updatedAt: Date.now()
  };
  writeState(state);
  return state.progress[cleanKey];
}

export function exportLibraryJson() {
  const state = readState();
  return JSON.stringify(
    {
      app: 'Open Library Lounge',
      exportedAt: new Date().toISOString(),
      ...state
    },
    null,
    2
  );
}

export function importLibraryJson(jsonText) {
  if (typeof jsonText !== 'string' || jsonText.length > MAX_IMPORT_BYTES) {
    throw new Error('Backup file is too large or unreadable (max 2 MB).');
  }
  const parsed = JSON.parse(jsonText);
  if (!isPlainObject(parsed) || !isPlainObject(parsed.shelves)) {
    throw new Error('Invalid Open Library Lounge backup file.');
  }

  const current = readState();
  const importedShelves = sanitizeShelvesMap(parsed.shelves);
  const mergedShelves = Object.create(null);

  for (const [k, v] of Object.entries(current.shelves)) {
    mergedShelves[k] = v;
  }
  for (const [k, v] of Object.entries(importedShelves)) {
    if (Object.keys(mergedShelves).length >= MAX_SHELF_ENTRIES && !Object.hasOwn(mergedShelves, k)) {
      break;
    }
    mergedShelves[k] = v;
  }

  const importedProgress = sanitizeProgressMap(parsed.progress);
  const mergedProgress = Object.create(null);
  for (const [k, v] of Object.entries(current.progress)) {
    mergedProgress[k] = v;
  }
  for (const [k, v] of Object.entries(importedProgress)) {
    if (Object.keys(mergedProgress).length >= MAX_PROGRESS_ENTRIES && !Object.hasOwn(mergedProgress, k)) {
      break;
    }
    mergedProgress[k] = v;
  }

  const importedRecent = Array.isArray(parsed.recent)
    ? parsed.recent.map(sanitizeBook).filter(Boolean).slice(0, 24)
    : current.recent;

  const merged = {
    shelves: mergedShelves,
    progress: mergedProgress,
    recent: importedRecent,
    prefs: sanitizePrefs(parsed.prefs, current.prefs)
  };
  writeState(merged);
  return Object.keys(merged.shelves).length;
}
