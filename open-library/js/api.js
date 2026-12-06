// Open Library & Internet Archive public API client + ToS-compliant Libby & WorldCat URL builders

import { ALL_ABBEY_BOOKS } from './abbey-lists.js?v=13';

const OL_BASE = 'https://openlibrary.org';
const COVERS_BASE = 'https://covers.openlibrary.org/b/id';
const ALLOWED_EXTERNAL_HOSTS = new Set([
  'openlibrary.org',
  'archive.org',
  'libbyapp.com',
  'search.worldcat.org'
]);
const WORK_KEY_PATTERN = /^\/(?:works|books|edition|authors)\/[A-Za-z0-9_-]{1,64}$/;
const IA_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const COVER_ID_PATTERN = /^\d{1,12}$/;
const LIBBY_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;
const ISBN_PATTERN = /^[0-9Xx-]{10,17}$/;
const VALID_COVER_SIZES = new Set(['S', 'M', 'L']);

const cache = new Map();
const MAX_MEMORY_CACHE = 80;
const LS_PREFIX = 'ol_cache_v2_';
const LS_TTL_MS = 1000 * 60 * 60 * 12; // 12-hour persistent cache to respect Open Library rate limits
const MAX_LS_CACHE_ENTRIES = 36;

export const CURATED_SUBJECTS = [
  { slug: 'starter_classics', label: 'Abbey Classics (Cached)', staticOnly: true },
  { slug: 'trending', label: 'Trending Today' },
  { slug: 'classic_literature', label: 'Classics' },
  { slug: 'science_fiction', label: 'Sci-Fi' },
  { slug: 'fantasy', label: 'Fantasy' },
  { slug: 'mystery_and_detective_stories', label: 'Mystery' },
  { slug: 'history', label: 'History' },
  { slug: 'science', label: 'Science' },
  { slug: 'philosophy', label: 'Philosophy' },
  { slug: 'biography', label: 'Biography' },
  { slug: 'poetry', label: 'Poetry' }
];

function setMemoryCache(url, data) {
  if (cache.size >= MAX_MEMORY_CACHE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(url, data);
}

function prunePersistentCache() {
  try {
    const entries = [];
    const now = Date.now();
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || (!k.startsWith(LS_PREFIX) && !k.startsWith('ol_cache_v1_'))) continue;
      if (k.startsWith('ol_cache_v1_')) {
        entries.push({ key: k, ts: 0, expired: true });
        continue;
      }
      let ts = 0;
      try {
        const parsed = JSON.parse(localStorage.getItem(k) || '');
        ts = typeof parsed?.ts === 'number' ? parsed.ts : 0;
      } catch {
        ts = 0;
      }
      if (!ts || now - ts >= LS_TTL_MS) {
        entries.push({ key: k, ts: 0, expired: true });
      } else {
        entries.push({ key: k, ts, expired: false });
      }
    }
    for (const item of entries) {
      if (item.expired) localStorage.removeItem(item.key);
    }
    const active = entries.filter((e) => !e.expired).sort((a, b) => a.ts - b.ts);
    while (active.length >= MAX_LS_CACHE_ENTRIES) {
      const victim = active.shift();
      if (victim) localStorage.removeItem(victim.key);
    }
  } catch {}
}

function readPersistentCache(url) {
  try {
    const raw = localStorage.getItem(LS_PREFIX + url);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.ts === 'number' && Date.now() - parsed.ts < LS_TTL_MS) {
      return parsed.data;
    }
    localStorage.removeItem(LS_PREFIX + url);
  } catch {}
  return null;
}

function writePersistentCache(url, data) {
  try {
    prunePersistentCache();
    localStorage.setItem(LS_PREFIX + url, JSON.stringify({ ts: Date.now(), data }));
  } catch {}
}

async function fetchJson(url, timeoutMs = 6500) {
  if (cache.has(url)) return cache.get(url);
  const persisted = readPersistentCache(url);
  if (persisted) {
    setMemoryCache(url, persisted);
    return persisted;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error(`Open Library returned HTTP ${res.status}`);
    const data = await res.json();
    setMemoryCache(url, data);
    writePersistentCache(url, data);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export function sanitizeWorkKey(workKey) {
  if (typeof workKey !== 'string') return '';
  const trimmed = workKey.trim();
  const clean = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return WORK_KEY_PATTERN.test(clean) ? clean : '';
}

export function sanitizeIaId(iaId) {
  if (typeof iaId !== 'string') return null;
  const trimmed = iaId.trim();
  if (!trimmed || trimmed === '.' || trimmed === '..' || trimmed.includes('..')) return null;
  return IA_ID_PATTERN.test(trimmed) ? trimmed : null;
}

export function sanitizeCoverId(coverId) {
  if (coverId === null || coverId === undefined) return null;
  const str = String(coverId).trim();
  if (!COVER_ID_PATTERN.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function sanitizeIsbn(isbn) {
  if (typeof isbn !== 'string') return null;
  const trimmed = isbn.trim();
  if (!ISBN_PATTERN.test(trimmed)) return null;
  const digits = trimmed.replace(/-/g, '').toUpperCase();
  return digits.length === 10 || digits.length === 13 ? digits : null;
}

export function sanitizeLibbySlug(rawInput) {
  if (typeof rawInput !== 'string') return '';
  let candidate = rawInput.trim().toLowerCase();
  if (!candidate) return '';
  // Allow users to paste a full libbyapp.com/library/<slug> URL cleanly
  const match = candidate.match(/libbyapp\.com\/library\/([a-z0-9][a-z0-9-]{0,62})/);
  if (match) {
    candidate = match[1];
  }
  candidate = candidate.replace(/^\/+|\/+$/g, '');
  return LIBBY_SLUG_PATTERN.test(candidate) ? candidate : '';
}

export function isSafeExternalUrl(urlString, expectedHost = null) {
  if (typeof urlString !== 'string' || !urlString) return false;
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (expectedHost) {
      return host === expectedHost;
    }
    return ALLOWED_EXTERNAL_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function getCoverUrl(coverId, size = 'M') {
  const safeId = sanitizeCoverId(coverId);
  if (!safeId) return null;
  const safeSize = VALID_COVER_SIZES.has(size) ? size : 'M';
  return `${COVERS_BASE}/${safeId}-${safeSize}.jpg`;
}

export function getArchiveDetailsUrl(iaId) {
  const safeId = sanitizeIaId(iaId);
  if (!safeId) return null;
  return `https://archive.org/details/${encodeURIComponent(safeId)}`;
}

export function getOpenLibraryWorkUrl(workKey) {
  const clean = sanitizeWorkKey(workKey);
  if (!clean) return OL_BASE;
  return `${OL_BASE}${clean}`;
}

export function getLibbySearchUrl(title, savedSlug = '') {
  const cleanTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 180) : '';
  const encodedTitle = encodeURIComponent(cleanTitle || 'books');
  const slug = sanitizeLibbySlug(savedSlug);
  if (slug) {
    return `https://libbyapp.com/library/${encodeURIComponent(slug)}/search/query-${encodedTitle}/page-1`;
  }
  return `https://libbyapp.com/search/locate/search/query-${encodedTitle}/page-1`;
}

export function getWorldCatSearchUrl(isbn, title) {
  const safeIsbn = sanitizeIsbn(isbn);
  const query = safeIsbn || (typeof title === 'string' && title.trim() ? title.trim().slice(0, 180) : 'books');
  return `https://search.worldcat.org/search?q=${encodeURIComponent(query)}`;
}

function normalizeBook(raw) {
  const workKey = sanitizeWorkKey(raw.key || '');
  const rawCoverId = raw.cover_i || raw.cover_id || (Array.isArray(raw.covers) ? raw.covers[0] : null) || null;
  const coverId = sanitizeCoverId(rawCoverId);
  const authors = Array.isArray(raw.author_name)
    ? raw.author_name.filter((a) => typeof a === 'string' && a.trim())
    : Array.isArray(raw.authors)
      ? raw.authors.map((a) => a?.name).filter((n) => typeof n === 'string' && n.trim())
      : [];

  let rawIaId = null;
  if (Array.isArray(raw.ia) && raw.ia.length > 0) {
    rawIaId = raw.ia[0];
  } else if (typeof raw.ia === 'string') {
    rawIaId = raw.ia;
  } else if (raw.availability?.identifier) {
    rawIaId = raw.availability.identifier;
  } else if (raw.ia_collection_s && raw.lending_identifier_s) {
    rawIaId = raw.lending_identifier_s;
  }
  const iaId = sanitizeIaId(rawIaId);

  let isbn = null;
  if (Array.isArray(raw.isbn) && raw.isbn.length > 0) {
    for (const candidate of raw.isbn) {
      const valid = sanitizeIsbn(candidate);
      if (valid) {
        isbn = valid;
        break;
      }
    }
  } else if (typeof raw.isbn === 'string') {
    isbn = sanitizeIsbn(raw.isbn);
  }

  let access = 'info';
  if (
    raw.ebook_access === 'public' ||
    raw.public_scan_b === true ||
    raw.availability?.status === 'open' ||
    (raw.availability?.is_readable && !raw.availability?.is_borrowable && !raw.availability?.available_to_borrow)
  ) {
    access = 'public';
  } else if (
    raw.ebook_access === 'borrowable' ||
    raw.availability?.is_borrowable ||
    raw.availability?.available_to_borrow ||
    raw.lending_edition_s ||
    raw.lending_identifier_s
  ) {
    access = 'borrow';
  }

  return {
    key: workKey,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Untitled Book',
    authors: authors.length ? authors : ['Unknown Author'],
    year: typeof raw.first_publish_year === 'number' && Number.isFinite(raw.first_publish_year) ? raw.first_publish_year : null,
    isbn,
    coverId,
    iaId,
    access,
    editionCount: typeof raw.edition_count === 'number' && Number.isFinite(raw.edition_count) ? raw.edition_count : null,
    subjects: Array.isArray(raw.subject) ? raw.subject.filter((s) => typeof s === 'string').slice(0, 8) : []
  };
}

export async function fetchTrending(limit = 18) {
  const url = `${OL_BASE}/trending/daily.json?limit=${limit}`;
  try {
    const data = await fetchJson(url, 4500);
    const works = Array.isArray(data.works) ? data.works : [];
    return works.length ? works.map(normalizeBook) : ALL_ABBEY_BOOKS.slice(0, 12);
  } catch {
    return ALL_ABBEY_BOOKS.slice(0, 12);
  }
}

export async function fetchSubject(slug, limit = 18) {
  if (slug === 'starter_classics') {
    return ALL_ABBEY_BOOKS.slice(0, 12);
  }
  if (slug === 'trending') return fetchTrending(limit);
  const url = `${OL_BASE}/subjects/${encodeURIComponent(slug)}.json?limit=${limit}`;
  try {
    const data = await fetchJson(url, 6000);
    const works = Array.isArray(data.works) ? data.works : [];
    return works.length ? works.map(normalizeBook) : ALL_ABBEY_BOOKS.slice(0, 12);
  } catch {
    return ALL_ABBEY_BOOKS.slice(0, 12);
  }
}

export async function searchBooks(query, { page = 1, limit = 24, accessFilter = 'all', sort = '' } = {}) {
  const trimmed = query.trim();
  if (!trimmed) return { books: [], total: 0 };

  let fullQuery = trimmed;
  if (accessFilter === 'public') {
    fullQuery = `${trimmed} ebook_access:public`;
  } else if (accessFilter === 'borrow') {
    fullQuery = `${trimmed} ebook_access:borrowable`;
  }

  const params = new URLSearchParams({
    q: fullQuery,
    page: String(page),
    limit: String(limit),
    fields: 'key,title,author_name,first_publish_year,isbn,cover_i,ia,ebook_access,public_scan_b,lending_edition_s,lending_identifier_s,edition_count,subject'
  });
  if (sort) params.set('sort', sort);

  const url = `${OL_BASE}/search.json?${params.toString()}`;
  const data = await fetchJson(url);
  const docs = Array.isArray(data.docs) ? data.docs : [];
  return {
    books: docs.map(normalizeBook),
    total: data.numFound || docs.length
  };
}

export async function fetchWorkDetails(workKey) {
  const clean = sanitizeWorkKey(workKey);
  if (!clean) {
    throw new Error('Invalid Open Library work key');
  }
  const url = `${OL_BASE}${clean}.json`;
  const data = await fetchJson(url);

  let description = '';
  if (typeof data.description === 'string') {
    description = data.description;
  } else if (data.description && typeof data.description.value === 'string') {
    description = data.description.value;
  }

  return {
    description: description.trim(),
    subjects: Array.isArray(data.subjects) ? data.subjects.slice(0, 10) : [],
    firstPublishDate: data.first_publish_date || null
  };
}
