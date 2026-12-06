// Native In-App Abbey Book Reader — open-access text loader, clean book text editor,
// TOC-guided chapter parser, natural sentence-aware book paginator, and IndexedDB offline cache.
// Renders strictly as plain text (zero HTML injection / zero iframes).

import { sanitizeIaId } from './api.js?v=13';

const SAFE_TEXT_FILE_PATTERN = /^[A-Za-z0-9._-]{1,180}\.txt$/i;
const MAX_TEXT_BYTES = 5 * 1024 * 1024; // 5 MB safety cap
const IDB_NAME = 'open_library_lounge_books_v4';
const IDB_STORE = 'texts';
const MAX_CACHED_BOOKS = 24;

const memoryTextCache = new Map();

export function sanitizeTextFilename(file) {
  if (typeof file !== 'string') return null;
  const trimmed = file.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
    return null;
  }
  return SAFE_TEXT_FILE_PATTERN.test(trimmed) ? trimmed : null;
}

function openBookDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch {
      resolve(null);
    }
  });
}

async function readBookFromDb(cacheKey) {
  try {
    const db = await openBookDb();
    if (!db) return null;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(cacheKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeBookToDb(record) {
  try {
    const db = await openBookDb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(record);
      const allReq = store.getAll();
      allReq.onsuccess = () => {
        const rows = Array.isArray(allReq.result) ? allReq.result : [];
        if (rows.length > MAX_CACHED_BOOKS) {
          rows.sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0));
          const excess = rows.length - MAX_CACHED_BOOKS;
          for (let i = 0; i < excess; i++) {
            store.delete(rows[i].id);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IndexedDB quota or private-browsing errors gracefully
  }
}

function pickBestTextFile(files) {
  if (!Array.isArray(files)) return null;
  const candidates = files
    .filter((f) => {
      const name = typeof f?.name === 'string' ? f.name : '';
      const lower = name.toLowerCase();
      if (!lower.endsWith('.txt')) return false;
      if (lower.endsWith('_meta.txt') || lower.includes('readme') || lower.includes('_files.xml')) {
        return false;
      }
      if (!sanitizeTextFilename(name)) return false;
      const size = Number(f.size);
      if (Number.isFinite(size) && size > MAX_TEXT_BYTES) return false;
      return true;
    })
    .map((f) => f.name);

  if (!candidates.length) return null;

  return (
    candidates.find((n) => /^pg\d+\.txt$/i.test(n)) ||
    candidates.find((n) => /^\d+(-0|-8)?\.txt$/i.test(n)) ||
    candidates.find((n) => !n.toLowerCase().endsWith('_djvu.txt')) ||
    candidates.find((n) => n.toLowerCase().endsWith('_djvu.txt')) ||
    null
  );
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

const PUBLIC_DOMAIN_YEAR_CUTOFF = 1928;

/**
 * Strict legal/copyright gate: only allow in-app full-text reading for books that are
 * pre-verified public-domain classics or clearly pre-1929 open-access public-domain works.
 * All copyrighted, modern, or lending-restricted editions must link out to local libraries.
 */
export function canBookBeReadInApp(book) {
  if (!book) return false;
  if (book.textSource && sanitizeIaId(book.textSource.iaId) && sanitizeTextFilename(book.textSource.file)) {
    return true;
  }
  if (book.access !== 'public') return false;
  if (typeof book.year === 'number' && Number.isFinite(book.year) && book.year > PUBLIC_DOMAIN_YEAR_CUTOFF) {
    return false;
  }
  return true;
}

function normalizeCollectionList(collection) {
  if (Array.isArray(collection)) return collection.map((c) => String(c).toLowerCase());
  if (typeof collection === 'string') return [collection.toLowerCase()];
  return [];
}

function isVerifiedPublicDomainMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object') return false;

  // Hard reject any lending, access-restricted, or print-disabled item
  if (String(metadata['access-restricted-item'] || '').toLowerCase() === 'true') return false;
  if (metadata.lending___status || metadata.lending___is_readable) return false;

  const collections = normalizeCollectionList(metadata.collection);
  if (
    collections.some((c) =>
      c === 'inlibrary' || c === 'printdisabled' || c === 'lending' || c.includes('lending')
    )
  ) {
    return false;
  }

  // Require positive verification that the text is public domain or Project Gutenberg
  if (collections.includes('gutenberg') || collections.includes('standardebooks')) {
    return true;
  }

  const licenseUrl = String(metadata.licenseurl || '').toLowerCase();
  if (licenseUrl.includes('publicdomain') || licenseUrl.includes('cc0')) {
    return true;
  }

  const copyrightStatus = String(metadata['possible-copyright-status'] || '').toLowerCase();
  if (
    copyrightStatus.includes('not_in_copyright') ||
    copyrightStatus.includes('not in copyright') ||
    copyrightStatus.includes('no known copyright') ||
    copyrightStatus.includes('unaware of any copyright')
  ) {
    return true;
  }

  const rights = String(metadata.rights || '').toLowerCase();
  if (rights.includes('public domain')) {
    return true;
  }

  return false;
}

function titlesReasonablyMatch(requestedTitle, candidateTitle) {
  const toWords = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'from', 'that'].includes(w));
  const reqWords = toWords(requestedTitle);
  const candSet = new Set(toWords(candidateTitle));
  if (!reqWords.length) return true;
  const overlap = reqWords.filter((w) => candSet.has(w)).length;
  return overlap / reqWords.length >= 0.5;
}

async function inspectArchiveItemForText(iaId, expectedTitle = '') {
  const safeId = sanitizeIaId(iaId);
  if (!safeId) return null;
  try {
    const res = await fetchWithTimeout(
      `https://archive.org/metadata/${encodeURIComponent(safeId)}`,
      { headers: { Accept: 'application/json' } },
      8000
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!isVerifiedPublicDomainMetadata(data?.metadata)) {
      return null;
    }
    if (expectedTitle && data?.metadata?.title && !titlesReasonablyMatch(expectedTitle, data.metadata.title)) {
      return null;
    }
    const file = pickBestTextFile(data?.files);
    if (!file) return null;
    return { iaId: safeId, file };
  } catch {
    return null;
  }
}

async function searchOpenAccessTextSource(book) {
  const title = typeof book?.title === 'string' ? book.title : '';
  const cleanTitle = title
    .replace(/["'?:()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  if (!cleanTitle) return null;

  const firstAuthor = Array.isArray(book?.authors) && book.authors[0] ? book.authors[0] : '';
  const authorLast = firstAuthor
    .split(/\s+/)
    .pop()
    ?.replace(/[^A-Za-z]/g, '')
    .slice(0, 32);

  // Strictly restrict automatic open-text lookup to verified Project Gutenberg public-domain editions
  const queries = [];
  if (authorLast && authorLast.toLowerCase() !== 'author') {
    queries.push(
      `title:("${cleanTitle}") AND creator:(${authorLast}) AND collection:gutenberg AND mediatype:texts`
    );
  }
  queries.push(`title:("${cleanTitle}") AND collection:gutenberg AND mediatype:texts`);

  for (const q of queries) {
    try {
      const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier,title&sort[]=downloads+desc&rows=4&output=json`;
      const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 8500);
      if (!res.ok) continue;
      const data = await res.json();
      const docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
      for (const doc of docs) {
        if (doc?.title && !titlesReasonablyMatch(cleanTitle, doc.title)) continue;
        const found = await inspectArchiveItemForText(doc?.identifier, cleanTitle);
        if (found) return found;
      }
    } catch {
      // Try next query
    }
  }
  return null;
}

async function downloadPlainText(iaId, file) {
  const safeId = sanitizeIaId(iaId);
  const safeFile = sanitizeTextFilename(file);
  if (!safeId || !safeFile) {
    throw new Error('Invalid open-access text identifier.');
  }

  const url = `https://archive.org/download/${encodeURIComponent(safeId)}/${encodeURIComponent(safeFile)}`;
  let res = await fetchWithTimeout(url, { headers: { Accept: 'text/plain,*/*' } }, 18000);
  if (res.status >= 500 && res.status < 600) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    res = await fetchWithTimeout(url, { headers: { Accept: 'text/plain,*/*' } }, 18000);
  }
  if (!res.ok) {
    throw new Error(`Text source returned HTTP ${res.status}`);
  }

  const contentLength = Number(res.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_TEXT_BYTES) {
    throw new Error('Book text file exceeds the in-app reader size limit.');
  }

  const buffer = await res.arrayBuffer();
  if (buffer.byteLength > MAX_TEXT_BYTES) {
    throw new Error('Book text file exceeds the in-app reader size limit.');
  }

  let text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  const replacementCount = (text.match(/\uFFFD/g) || []).length;
  if (replacementCount > 25) {
    try {
      text = new TextDecoder('windows-1252').decode(buffer);
    } catch {
      // Keep UTF-8 decoded text
    }
  }

  if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(text)) {
    throw new Error('Text source returned an unexpected HTML page.');
  }

  return text;
}

function stripGutenbergBoilerplate(raw) {
  let text = raw.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');

  // Only inspect the opening 32KB for start markers so we NEVER match legal small-print at the end of the file
  const HEAD_LIMIT = Math.min(32000, Math.floor(text.length * 0.45));
  const headSlice = text.slice(0, HEAD_LIMIT);

  const startPatterns = [
    /^[ \t]*\*{3}\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*{3}[ \t]*$/im,
    /^[ \t]*\*END\*?[ \t]*THE SMALL PRINT![^\n]*$/im,
    /^[ \t]*\*END\*?[ \t]*THE SMALL PRINT[^\n]*$/im,
    /^[ \t]*End of (?:the )?Project Gutenberg(?:'s)? Small Print[^\n]*$/im
  ];

  let cutAt = 0;
  for (const re of startPatterns) {
    const match = headSlice.match(re);
    if (match && typeof match.index === 'number') {
      const endPos = match.index + match[0].length;
      if (endPos > cutAt) {
        cutAt = endPos;
      }
    }
  }

  if (cutAt > 0) {
    text = text.slice(cutAt);
  }

  // Handle legacy 1990s Gutenberg files whose preamble still contains legal small print
  const checkHead = text.slice(0, Math.min(20000, Math.floor(text.length * 0.35)));
  if (/(?:Project Gutenberg Etext|Plain Vanilla Electronic Texts|\*BEFORE!\* YOU USE OR READ|THE SMALL PRINT!)/i.test(checkHead)) {
    const endSmallPrint = checkHead.match(/\*END\*?[^\n]*THE SMALL PRINT[^\n]*\n/i) || checkHead.match(/\*END\*[^\n]*\n/i);
    if (endSmallPrint && typeof endSmallPrint.index === 'number') {
      text = text.slice(endSmallPrint.index + endSmallPrint[0].length);
    } else {
      const lastGutenbergMarker = Math.max(
        checkHead.lastIndexOf('gutenberg.net'),
        checkHead.lastIndexOf('gutenberg.org'),
        checkHead.lastIndexOf('promo.net/pg'),
        checkHead.lastIndexOf('SMALL PRINT!')
      );
      if (lastGutenbergMarker > 180) {
        const afterMarker = text.indexOf('\n\n', lastGutenbergMarker);
        if (afterMarker > 0 && afterMarker < 20000) {
          text = text.slice(afterMarker + 2);
        }
      }
    }
  }

  // Strip Project Gutenberg footers / bottom legal small-print (only after 45% of text)
  const tailStart = Math.floor(text.length * 0.45);
  const tailSlice = text.slice(tailStart);
  const endPatterns = [
    /^[ \t]*\*{3}\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*{3}[ \t]*$/im,
    /^[ \t]*\*{2,3}\s*START\s*\*{2,3}\s*THE SMALL PRINT![^\n]*$/im,
    /^[ \t]*\*{2}The Legal Small Print\*{2}[ \t]*$/im,
    /^[ \t]*End of (?:the )?Project Gutenberg(?:'s)? [^\n]*$/im,
    /^[ \t]*This file should be named[^\n]*$/im
  ];
  let earliestEnd = tailSlice.length;
  for (const re of endPatterns) {
    const match = tailSlice.match(re);
    if (match && typeof match.index === 'number' && match.index < earliestEnd) {
      earliestEnd = match.index;
    }
  }
  if (earliestEnd < tailSlice.length) {
    text = text.slice(0, tailStart + earliestEnd);
  }

  return text.trim();
}

function preprocessBookText(text) {
  let out = text;

  // Strip inline scanned page markers like "\n\n[page 2]\n\n" cleanly without breaking mid-sentence paragraphs
  out = out.replace(/[ \t]*\n{1,2}[ \t]*\[page\s+[0-9ivxlcdm.\s-]{1,12}\][ \t]*\n{1,2}[ \t]*/gi, (match, offset, full) => {
    const before = full.slice(Math.max(0, offset - 2), offset).trim();
    const after = full.slice(offset + match.length, offset + match.length + 2).trim();
    // If the text before doesn't end a sentence and the text after starts lowercase, rejoin smoothly into one paragraph
    if (before && !/[.!?:;"'”’)\]]$/.test(before) && after && /^[a-z]/.test(after)) {
      return ' ';
    }
    return '\n\n';
  });

  // Strip multiline bracketed editorial / illustration / page-number tags
  out = out.replace(
    /\[\[(?:musical notes|[^\]]{1,80})\]\]/gi,
    ''
  );
  out = out.replace(
    /\[(?:Illustration|Footnote|Transcriber'?s?\s+Note|Redactor'?s?\s+Note|Editor'?s?\s+Note|Note\s*:|page\s+[0-9ivxlcdm.\s-]+)[^\]]*\]/gi,
    ''
  );

  // Strip standalone Gutenberg transcriber/preparer introductions before a major divider (e.g. Elizabeth & Her German Garden)
  const introCheck = out.slice(0, Math.min(18000, Math.floor(out.length * 0.3)));
  if (/Introduction to the Project Gutenberg Edition/i.test(introCheck)) {
    const ruleIdx = introCheck.search(/\n-{20,}\n(?:-{20,}\n)?/);
    if (ruleIdx > 200) {
      const afterRule = introCheck.indexOf('\n\n', ruleIdx + 20);
      if (afterRule > 0) {
        out = out.slice(afterRule + 2);
      }
    }
  }

  return out.trim();
}

function isAsciiArtOrBoxBlock(rawBlock) {
  const lines = rawBlock.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 3) return false;
  const boxedLines = lines.filter((l) => /^\s*\|.*\|\s*$/.test(l)).length;
  if (boxedLines >= 3) return true;
  const nonSpace = rawBlock.replace(/\s+/g, '');
  if (nonSpace.length < 24) return false;
  const artChars = (nonSpace.match(/[|/\\_=+*~<>^]/g) || []).length;
  const letters = (nonSpace.match(/[A-Za-z0-9]/g) || []).length;
  return artChars >= 18 && artChars > letters * 0.45;
}

function isPlateOrIllustrationListBlock(rawBlock) {
  const lines = rawBlock
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return false;
  if (/^PLATE\s+\d+\.?$/i.test(lines[0])) return true;
  if (/^LIST OF (?:ILLUSTRATIONS|PLATES|FIGURES)\b/i.test(lines[0])) return true;
  return false;
}

function isTocEntryLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // Dotted leaders ending in page number: "In the garden at Easter........ 224"
  if (/\.{3,}\s*(?:page\s*)?\d{1,4}(?:\s*[-–]\s*\d{1,4})?\.?$/i.test(trimmed)) return true;
  // Column-spaced trailing page number: "Foreword            33" or "January 7-18"
  if (/\s{2,}(?:page\s*)?\d{1,4}(?:\s*[-–]\s*\d{1,4})?\.?$/i.test(trimmed) && trimmed.length <= 95) return true;
  // Short title ending directly with page range or standalone page number like "Foreword 33", "January 7-18", "XLVI. The Tail 217"
  if (
    trimmed.length <= 82 &&
    /[A-Za-z]\s+\d{1,4}\s*[-–]\s*\d{1,4}\.?$/.test(trimmed) &&
    !/\b(?:1[4-9]\d{2}|20\d{2})\b/.test(trimmed)
  ) {
    return true;
  }
  if (
    trimmed.length <= 72 &&
    /^(?:(?:CHAPTER|BOOK|PART|STORY|TALE|ADVENTURE|[IVXLCDM]{1,7}\.?)\s+)?[A-Za-z][^.!?;]{2,56}\s+\d{1,4}$/i.test(trimmed) &&
    !/\b(?:1[4-9]\d{2}|20\d{2}|No\.|Part|Book|Chapter|Vol\.|Act)\s+\d{1,4}$/i.test(trimmed)
  ) {
    return true;
  }
  return false;
}

function isBoilerplateOrNoiseBlock(text) {
  const trimmed = text.trim();
  if (!trimmed) return true;

  if (/^\[(?:Illustration|Footnote|Transcriber|Editor|Redactor|Note|page)[^\]]*\]$/i.test(trimmed)) return true;
  if (
    /^(?:Produced by|Transcribed by|E-?text prepared by|Prepared by|Updated editions will replace|Transcriber'?s?\s+note|Preparer'?s?\s+note|This eBook is for the use of|This eBook was produced by|Project Gutenberg|Distributed Proofreaders|Digitized by Google|THE MILLENNIUM FULCRUM EDITION)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (/(?:gutenberg\.org|gutenberg\.net|pgdp\.net|@[a-z0-9.-]+\.[a-z]{2,})/i.test(trimmed) && trimmed.length < 420) {
    return true;
  }
  // OCR library barcode / stamp lines
  if (/(?:NY PUBLIC LIBRARY|THE BRANCH LIBRARIES|REFERENCE\s+°|\b3\s+3333\s+\d{4,}\b)/i.test(trimmed)) {
    return true;
  }
  // Table of contents column headers like "CHAPTER  TITLE"
  if (/^(?:CHAPTER|SECTION|BOOK|PART|STORY|TALE)\s+(?:TITLE|PAGE|NUMBER)S?$/i.test(trimmed)) {
    return true;
  }
  // Isolated page numbers like "14", "- 14 -", "Page 14"
  if (/^(?:page\s+)?[—–\-.\s]*\d{1,4}[—–\-.\s]*$/i.test(trimmed)) {
    return true;
  }
  // Publisher / copyright / imprint lines (short blocks only)
  if (
    trimmed.length < 220 &&
    /^(?:Copyright,?\s+\d{4}|All rights reserved\.?|Printed by\s+|Press of\s+|Second Edition|Third Edition|Revised by\s+|London:|New York:|Chicago\s*\n)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

function normalizeTitleKey(raw) {
  return String(raw || '')
    .replace(/\.{2,}\s*(?:page\s*)?\d[\d\s\-–.]*$/i, '')
    .replace(/\s+(?:page\s*)?\d{1,4}(?:\s*[-–]\s*\d{1,4})?\.?$/i, '')
    .replace(/^(?:(?:CHAPTER|BOOK|PART|STORY|TALE|ADVENTURE|SECTION)\s+)?(?:[IVXLCDM]{1,7}|\d{1,3})[.\s:—–-]+/i, '')
    .replace(/[_\[\]()"'“”‘’*—–-]+/g, ' ')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isAsciiContentsBlock(rawBlock) {
  const lines = rawBlock
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return false;
  if (/^(?:TABLE OF\s+)?CONTENTS\.?:?$/i.test(lines[0])) return true;

  const listLikeCount = lines.filter(
    (line) =>
      /^(?:(?:CHAPTER|BOOK|PART|STORY|TALE|ADVENTURE)\s+)?(?:[IVXLCDM]{1,7}|\d{1,3})[.\s:—–-]+\S+/i.test(line) ||
      isTocEntryLine(line)
  ).length;
  return lines.length >= 4 && listLikeCount >= 4 && listLikeCount / lines.length >= 0.6;
}

function harvestTocTitlesFromBlock(rawBlock, tocTitles) {
  const lines = rawBlock
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    if (/^(?:TABLE OF\s+)?CONTENTS\.?:?$/i.test(line)) continue;
    if (/^[-=_*—–.\s]{4,}$/.test(line)) continue;
    const key = normalizeTitleKey(line);
    if (key.length >= 4 && key.length <= 68 && !/^(?:contents|index|notes|illustrations|plates|preface|introduction)$/.test(key)) {
      tocTitles.add(key);
    }
  }
}

/**
 * Split long blocks whose source text uses indented single-newline paragraphs
 * (e.g. Project Gutenberg's Walden: "\n    Next paragraph...") instead of blank lines.
 */
function splitIndentedParagraphBlock(rawBlock) {
  if (rawBlock.length < 700) return [rawBlock];
  const lines = rawBlock.split('\n');
  if (lines.length < 10) return [rawBlock];

  let flushLeftCount = 0;
  let indentedStartCount = 0;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^[^\s]/.test(line)) {
      flushLeftCount += 1;
    } else if (/^[ ]{3,8}(?:[A-Z"“‘'(]|--)/.test(line)) {
      indentedStartCount += 1;
    }
  }

  // Only split if the block clearly mixes flush-left wrapped prose lines with indented paragraph starts
  if (indentedStartCount >= 2 && flushLeftCount >= indentedStartCount * 2) {
    const parts = [];
    let buf = [lines[0]];
    for (let i = 1; i < lines.length; i++) {
      if (/^[ ]{3,8}(?:[A-Z"“‘'(]|--)/.test(lines[i])) {
        parts.push(buf.join('\n'));
        buf = [lines[i]];
      } else {
        buf.push(lines[i]);
      }
    }
    if (buf.length) parts.push(buf.join('\n'));
    return parts;
  }

  return [rawBlock];
}

const CHAPTER_HEADING_RE =
  /^(?:CHAPTER|BOOK|PART|ACT|CANTO|LETTER|STAVE|STORY|TALE|ADVENTURE|SECTION|VOLUME|PROLOGUE|EPILOGUE|PREFACE|INTRODUCTION|FOREWORD)\b[\s.:—–-]*[0-9IVXLCDM]*[\s.:—–-]*[^\n]{0,80}$/i;
const ROMAN_HEADING_RE = /^(?:[IVXLCDM]{1,7}|[0-9]{1,3})\.?\s+[A-Z][^\n]{2,72}$/;
const PURE_ROMAN_RE = /^(?:M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3}))\.?$/;
const STRICT_ROMAN_WORD_RE = /^(?:M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3}))$/;
const NON_ROMAN_ENGLISH_WORDS = new Set(['DIM', 'LID', 'MID', 'MIX', 'MILL', 'MILD', 'CIVIL', 'ILL', 'DI', 'MI', 'LI']);

function isLikelyHeading(block, tocTitles = null) {
  const lines = block
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0 || lines.length > 3) return false;
  const first = lines[0];
  if (first.length > 88) return false;

  // Never treat TOC entries with trailing page numbers as real chapter headings
  if (lines.some((l) => isTocEntryLine(l))) return false;
  if (/^(?:CONTENTS|TABLE OF CONTENTS|ILLUSTRATIONS|LIST OF ILLUSTRATIONS|PREPARER'?S?\s+NOTE)$/i.test(first)) {
    return false;
  }
  if (/^(?:CHAPTER|SECTION|BOOK|PART|STORY|TALE)\s+(?:TITLE|PAGE|NUMBER)S?$/i.test(first)) {
    return false;
  }
  if (/Introduction to the Project Gutenberg/i.test(first)) return false;

  if (CHAPTER_HEADING_RE.test(first)) {
    // Reject full prose sentences that happen to start with "Part of the..." or "Book of..."
    const wordCount = first.split(/\s+/).filter(Boolean).length;
    if (/^(?:PART|BOOK|LETTER|STORY|TALE|ACT|SECTION)\s+(?:of|in|was|is|were|are|that|which)\b/i.test(first) && wordCount > 6) {
      return false;
    }
    return true;
  }

  if (PURE_ROMAN_RE.test(first) && first.replace(/\./g, '').length > 0 && !NON_ROMAN_ENGLISH_WORDS.has(first.replace(/\./g, '')) && lines.length <= 2) {
    return true;
  }

  if (lines.length === 1 && ROMAN_HEADING_RE.test(first) && !/[.!?;,]$/.test(first)) {
    return true;
  }

  // TOC-guided story/chapter title detection (solves Walden, Father Brown, Grimm, Celtic Fairy Tales!)
  if (tocTitles && tocTitles.size > 0 && lines.length <= 2) {
    const joined = lines.join(' ');
    if (joined.length <= 84 && !/[,;]$/.test(joined)) {
      const key = normalizeTitleKey(joined);
      if (key.length >= 4 && tocTitles.has(key)) {
        return true;
      }
    }
  }

  return false;
}

function isLikelyChapterSubtitle(block) {
  const lines = block
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0 || lines.length > 2) return false;
  const joined = lines.join(' ');
  if (joined.length < 3 || joined.length > 68) return false;
  if (isTocEntryLine(joined)) return false;
  if (/[.;!?]$/.test(joined)) return false;
  const words = joined.split(/\s+/).filter(Boolean);
  if (words.length > 10) return false;

  const letters = joined.replace(/[^A-Za-z]/g, '');
  if (!letters.length) return false;
  const upperRatio = joined.replace(/[^A-Z]/g, '').length / letters.length;
  if (upperRatio > 0.72) return true;

  // Also recognize Title-Case subtitles like "Down the Rabbit-Hole" or "A Scandal in Bohemia"
  const smallWords = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'from', 'into']);
  const titledCount = words.filter((w, i) => {
    const clean = w.replace(/^[^A-Za-z]+/, '');
    if (!clean) return true;
    if (i > 0 && smallWords.has(clean.toLowerCase())) return true;
    return /^[A-Z]/.test(clean);
  }).length;
  return words.length >= 2 && titledCount / words.length >= 0.85;
}

function formatHeadingText(rawBlock) {
  const raw = rawBlock
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' — ')
    .replace(/_/g, '')
    .replace(/\s*--\s*/g, ' — ')
    .replace(/\s+/g, ' ')
    .replace(/\.$/, '')
    .trim()
    .slice(0, 110);

  // Convert loud ALL-CAPS headings into clean book Title Case while preserving Roman numerals and ordinals
  const letters = raw.replace(/[^A-Za-z]/g, '');
  const upperRatio = letters.length ? raw.replace(/[^A-Z]/g, '').length / letters.length : 0;
  if (upperRatio > 0.78 && raw.length > 3) {
    const smallWords = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'nor', 'but']);
    const tokens = raw.split(' ');
    return tokens
      .map((word, idx) => {
        const bare = word.replace(/[^A-Za-z]/g, '');
        const prev = idx > 0 ? tokens[idx - 1] : '';
        const prevLower = prev.toLowerCase().replace(/[^a-z]/g, '');
        const afterMajorBreak = idx === 0 || /[.:\u2014—-]$/.test(prev);

        // Preserve genuine Roman numerals (e.g., I, II, IV, XIV, XLVI)
        if (
          bare.length > 0 &&
          bare.length <= 6 &&
          STRICT_ROMAN_WORD_RE.test(bare) &&
          !NON_ROMAN_ENGLISH_WORDS.has(bare) &&
          (idx === 0 || /^(?:chapter|book|part|act|canto|letter|stave|section|volume)$/.test(prevLower))
        ) {
          return word;
        }

        // Preserve lowercase ordinals like 16th, 1st, 2nd, 3rd (never "16Th")
        if (/^\d+(?:st|nd|rd|th)[.,;:!?]?$/i.test(word)) {
          return word.toLowerCase();
        }

        const lower = word.toLowerCase();
        if (!afterMajorBreak && smallWords.has(lower)) {
          return lower;
        }
        return lower.replace(/^([^a-z]*)([a-z])/, (_, p, c) => p + c.toUpperCase());
      })
      .join(' ');
  }

  return raw;
}

function cleanProseString(str) {
  return str
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    // Fix OCR soft hyphens broken across spaces like "abridg- ment"
    .replace(/([a-z]{2,})-\s+([a-z]{2,})/g, '$1$2')
    // Convert legacy Gutenberg backtick quotation marks (`hello,' -> ‘hello,’)
    .replace(/``/g, '“')
    .replace(/''/g, '”')
    .replace(/`([A-Za-z0-9“"‘'])/g, '‘$1')
    // Replace raw Gutenberg -- with clean typographic em-dash
    .replace(/\s*--\s*/g, ' — ')
    // Remove raw plain-text underscore italics (_word_ -> word)
    .replace(/_([^_]{1,80})_/g, '$1')
    // Clean stray bracketed labels like "_Descript._]" -> "Description:"
    .replace(/\b(Descript|Place|Time|Government and Virtues)\.\]/gi, '$1.:')
    .replace(/\s+/g, ' ')
    .trim();
}

function isVerseBlock(lines) {
  if (lines.length < 3 || lines.length > 40) return false;
  const avgLen = lines.reduce((sum, l) => sum + l.length, 0) / lines.length;
  const shortRatio = lines.filter((l) => l.length <= 54).length / lines.length;
  // Exclude prose lists or TOC-like lines
  const tocLines = lines.filter((l) => isTocEntryLine(l)).length;
  if (tocLines >= 2) return false;
  return avgLen < 46 && shortRatio >= 0.8;
}

function reflowParagraph(block) {
  const lines = block
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return null;

  if (isVerseBlock(lines)) {
    const verseText = lines.map(cleanProseString).filter(Boolean).join('\n');
    if (!verseText || isBoilerplateOrNoiseBlock(verseText)) return null;
    return { type: 'verse', text: verseText };
  }

  let joined = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0) {
      joined = line;
    } else if (/[A-Za-z]-$/.test(joined) && /^[a-z]/.test(line)) {
      joined = joined.slice(0, -1) + line;
    } else {
      joined += ' ' + line;
    }
  }

  const cleaned = cleanProseString(joined);
  if (!cleaned || isBoilerplateOrNoiseBlock(cleaned)) return null;

  if (/^[*~•—–_\-=.\s]{3,35}$/.test(cleaned) && !/[A-Za-z0-9]/.test(cleaned)) {
    return { type: 'break', text: '·  ·  ·' };
  }

  return { type: 'p', text: cleaned };
}

function countWords(text) {
  return text ? text.trim().split(/\s+/).filter(Boolean).length : 0;
}

const DIARY_DATE_START_RE =
  /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?\.?(?:\s*[—–-]+\s*|\s*$)/;

function splitSingleChapterByDiaryMonths(chapter) {
  const dateBlocks = chapter.blocks.filter((b) => b.type === 'p' && DIARY_DATE_START_RE.test(b.text));
  if (dateBlocks.length < 6) return null;

  const sections = [];
  let active = null;
  let currentMonth = '';

  for (const block of chapter.blocks) {
    const match = block.type === 'p' ? block.text.match(DIARY_DATE_START_RE) : null;
    if (match) {
      const month = match[1];
      if (!active || month !== currentMonth) {
        if (active && active.blocks.length) sections.push(active);
        currentMonth = month;
        active = { title: month, blocks: [], words: 0 };
      }
      // Format the diary date cleanly as a small subheading above the entry prose
      const dateLabel = match[0].replace(/\s*[—–-]+\s*$/, '').replace(/\.$/, '');
      const rest = block.text.slice(match[0].length).trim();
      active.blocks.push({ type: 'subhead', text: dateLabel });
      if (rest) {
        active.blocks.push({ type: 'p', text: rest });
        active.words += countWords(rest);
      }
      continue;
    }

    if (!active) {
      // Discard any stray title/front-matter line before the first diary entry
      if (countWords(block.text) < 20) continue;
      active = { title: 'Opening', blocks: [], words: 0 };
    }
    active.blocks.push(block);
    active.words += countWords(block.text);
  }

  if (active && active.blocks.length) sections.push(active);
  // Drop pre-diary publisher/edition/transcriber note stubs (e.g. "NOTES: ... First Edition, 1898")
  while (sections.length > 1 && sections[0].title === 'Opening' && sections[0].words < 300) {
    sections.shift();
  }
  return sections.length >= 2 ? sections : null;
}

function isAllCapsReferenceEntry(text) {
  if (!text || text.length < 3 || text.length > 56) return false;
  if (/[;!?]/.test(text)) return false;
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > 7) return false;
  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length < 3) return false;
  const upperRatio = text.replace(/[^A-Z]/g, '').length / letters.length;
  return upperRatio > 0.85;
}

function splitSingleChapterByAlphabeticalEntries(chapter) {
  const entryCount = chapter.blocks.filter((b) => b.type === 'p' && isAllCapsReferenceEntry(b.text)).length;
  if (entryCount < 35) return null;

  const sections = [];
  let active = { title: 'Epistle to the Reader', blocks: [], words: 0 };
  let activeLetter = '';
  let inReferenceBody = false;
  let seenEpistle = false;

  for (const block of chapter.blocks) {
    if (block.type === 'p' && /ORIGINAL EPISTLE TO THE READER/i.test(block.text)) {
      seenEpistle = true;
      active = { title: 'Epistle to the Reader', blocks: [], words: 0 };
      continue;
    }

    if (block.type === 'p' && isAllCapsReferenceEntry(block.text)) {
      const formatted = formatHeadingText(block.text);
      if (/^(?:The\s+)?English Physician\b/i.test(formatted) || /^Enlarged$/i.test(formatted)) {
        inReferenceBody = true;
        continue;
      }
      if (/^Amara Dulcis\b/i.test(formatted)) {
        inReferenceBody = true;
      }
      if (/^Directions for Making/i.test(formatted)) {
        if (active.blocks.length) sections.push(active);
        active = { title: 'Syrups, Conserves & Remedies', blocks: [], words: 0 };
        activeLetter = 'ZZ';
        continue;
      }
      if (inReferenceBody) {
        const cleanStart = formatted.replace(/^(?:The|Garden|Wild|Common|Water|White|Black|Red|Yellow|Great|Small|Sweet|Prickly)\s+/i, '');
        const letter = (cleanStart.match(/[A-Z]/i)?.[0] || formatted.match(/[A-Z]/i)?.[0] || '').toUpperCase();
        if (letter && letter !== activeLetter && letter >= (activeLetter || 'A')) {
          if (active.blocks.length) sections.push(active);
          activeLetter = letter;
          active = { title: `Herbs — ${letter}`, blocks: [], words: 0 };
        }
        active.blocks.push({ type: 'subhead', text: formatted });
        continue;
      }
    }

    // Discard title-page / engraving blurb lines before Culpeper's Epistle begins
    if (!seenEpistle && !inReferenceBody && active.words < 220 && countWords(block.text) < 40) {
      continue;
    }

    active.blocks.push(block);
    active.words += countWords(block.text);
  }

  if (active.blocks.length) sections.push(active);
  const cleaned = sections.filter((s) => s.blocks.length >= 2 && s.words >= 40);
  return cleaned.length >= 3 ? cleaned : null;
}

function isVerticalTitleListBlock(lines) {
  if (lines.length < 4) return false;
  const avgLen = lines.reduce((sum, l) => sum + l.length, 0) / lines.length;
  const shortLines = lines.filter((l) => l.length <= 64).length;
  const sentenceLines = lines.filter((l) => /[.!?]$/.test(l) && l.length > 42).length;
  return avgLen <= 48 && shortLines / lines.length >= 0.85 && sentenceLines / lines.length < 0.2;
}

function isTocSummaryBlock(joined, lines) {
  // Never confuse a vertical list of chapter/story titles with a prose summary paragraph
  if (isVerticalTitleListBlock(lines)) return false;
  if (/\.\.\.\s*(?:page\s*)?\d{1,4}/i.test(joined)) return true;
  if (/\bSummary of chapter\b/i.test(joined)) return true;
  const dashCount = (joined.match(/--/g) || []).length;
  if (dashCount >= 3 && joined.length < 900) return true;
  // Bulfinch-style multi-space topic list ("Origin of Greeks.   The Aryan Family.   The Divinities...")
  const tripleSpaces = (joined.match(/\.\s{2,}[A-Z]/g) || []).length;
  if (tripleSpaces >= 3 && joined.length < 900) return true;
  return false;
}

export function parsePlainTextBook(rawText, fallbackTitle = 'Book') {
  const stripped = preprocessBookText(stripGutenbergBoilerplate(rawText));

  // Split by blank lines, then recover indented single-newline paragraphs (e.g. Walden)
  const initialBlocks = stripped
    .split(/\n{2,}/)
    .map((b) => b.replace(/^\n+|\n+$/g, ''))
    .filter((b) => b.trim().length > 0);

  const rawBlocks = [];
  for (const blk of initialBlocks) {
    const expanded = splitIndentedParagraphBlock(blk);
    for (const part of expanded) {
      if (part.trim()) rawBlocks.push(part);
    }
  }

  // Pass 1: Detect & skip Table of Contents sections in the opening portion of the book,
  // while harvesting all listed story/chapter titles for TOC-guided chapter detection.
  const tocTitles = new Set();
  const tocBlockIndices = new Set();
  const frontScanLimit = Math.min(rawBlocks.length, Math.max(80, Math.floor(rawBlocks.length * 0.22)));

  let inToc = false;
  let tocBlocksSeen = 0;

  for (let i = 0; i < frontScanLimit; i++) {
    const raw = rawBlocks[i];
    const trimmed = raw.trim();
    const lines = trimmed
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const firstLine = lines[0] || '';

    if (!inToc) {
      if (/^(?:TABLE OF\s+)?CONTENTS\.?:?$/i.test(firstLine) || isAsciiContentsBlock(raw)) {
        inToc = true;
        tocBlocksSeen = 1;
        tocBlockIndices.add(i);
        harvestTocTitlesFromBlock(raw, tocTitles);
      }
      continue;
    }

    // Check if the real book has begun (either a TOC title repeats after harvesting titles, or real prose starts)
    const joined = lines.join(' ');
    const normKey = normalizeTitleKey(joined);
    const words = countWords(joined);
    const hasTocLine = lines.some((l) => isTocEntryLine(l));
    const isChapterHeader = CHAPTER_HEADING_RE.test(firstLine) && !hasTocLine;
    const isListBlock = isVerticalTitleListBlock(lines) || isAsciiContentsBlock(raw);
    const isSummaryBlock = isTocSummaryBlock(joined, lines);

    // Double horizontal rule ends front-matter TOC (e.g. Elizabeth and Her German Garden)
    if (/^[-=_*]{10,}$/.test(firstLine)) {
      tocBlockIndices.add(i);
      inToc = false;
      continue;
    }

    // A repeated title from our harvested TOC marks the real start of the book!
    if (
      tocTitles.size >= 3 &&
      lines.length <= 2 &&
      !hasTocLine &&
      !isListBlock &&
      normKey.length >= 4 &&
      tocTitles.has(normKey)
    ) {
      inToc = false;
      continue;
    }

    // Also end TOC if "INTRODUCTION." / "PREFACE" / "CHAPTER I" appears right before genuine prose
    // (looking 1 or 2 blocks ahead in case a short subtitle sits between CHAPTER I and the first paragraph)
    if (
      tocBlocksSeen >= 1 &&
      isChapterHeader &&
      lines.length <= 2
    ) {
      let proseAhead = false;
      for (let look = 1; look <= 2 && i + look < rawBlocks.length; look++) {
        const nextRaw = rawBlocks[i + look].trim();
        const nextLines = nextRaw.split('\n').map((l) => l.trim()).filter(Boolean);
        const nextJoined = nextLines.join(' ');
        if (
          countWords(nextJoined) >= 28 &&
          !nextLines.some((l) => isTocEntryLine(l)) &&
          !isVerticalTitleListBlock(nextLines) &&
          !isTocSummaryBlock(nextJoined, nextLines)
        ) {
          proseAhead = true;
          break;
        }
      }
      if (proseAhead) {
        inToc = false;
        continue;
      }
    }

    // A genuine long prose paragraph with no page-number leaders and not a vertical title list/summary ends the TOC
    if (
      words >= 36 &&
      !hasTocLine &&
      !isListBlock &&
      !isSummaryBlock &&
      !/^(?:CHAPTER|BOOK|PART)\b/i.test(firstLine)
    ) {
      inToc = false;
      continue;
    }

    // Otherwise, this block is part of the TOC
    if (hasTocLine || isChapterHeader || isListBlock || isSummaryBlock || words <= 35) {
      tocBlockIndices.add(i);
      tocBlocksSeen += 1;
      if (!isSummaryBlock) {
        harvestTocTitlesFromBlock(raw, tocTitles);
      }
      if (tocBlocksSeen > 140) {
        inToc = false;
      }
    } else {
      inToc = false;
    }
  }

  // Pass 2: Build clean chapters and prose blocks
  const chapters = [];
  let current = {
    title: 'Opening',
    blocks: [],
    words: 0
  };
  let justStartedChapter = false;

  for (let i = 0; i < rawBlocks.length; i++) {
    if (tocBlockIndices.has(i)) continue;
    const rawBlock = rawBlocks[i];
    const trimmed = rawBlock.trim();

    if (isAsciiContentsBlock(trimmed)) continue;
    if (isAsciiArtOrBoxBlock(rawBlock)) continue;
    if (isPlateOrIllustrationListBlock(trimmed)) continue;
    if (isBoilerplateOrNoiseBlock(trimmed)) continue;

    // Skip isolated TOC-like lines with page numbers anywhere in early front matter
    if (chapters.length === 0 && current.words < 200) {
      const blockLines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
      if (blockLines.length <= 3 && blockLines.every((l) => isTocEntryLine(l) || /^[-=_*.]{3,}$/.test(l))) {
        continue;
      }
    }

    // Merge a chapter subtitle immediately following a bare numbered header ("Chapter I" + "There Is No One Left")
    // before checking isLikelyHeading, so TOC-matched subtitles enrich rather than overwrite "Chapter I"
    if (
      justStartedChapter &&
      current.blocks.length === 0 &&
      !current.title.includes('—') &&
      /^(?:Chapter|Book|Part|Act|Canto|Letter|Stave|Section|Volume|Adventure)\s+[0-9IVXLCDM]+$/i.test(current.title) &&
      !CHAPTER_HEADING_RE.test(trimmed) &&
      !PURE_ROMAN_RE.test(trimmed) &&
      (isLikelyChapterSubtitle(trimmed) || isLikelyHeading(trimmed, tocTitles))
    ) {
      current.title = `${current.title} — ${formatHeadingText(trimmed)}`;
      justStartedChapter = false;
      continue;
    }

    if (isLikelyHeading(trimmed, tocTitles)) {
      const headingText = formatHeadingText(trimmed);
      const isBareRoman = PURE_ROMAN_RE.test(trimmed);
      if (current.blocks.length >= 2 && current.words >= 80) {
        chapters.push(current);
        current = { title: headingText, blocks: [], words: 0 };
        justStartedChapter = true;
        continue;
      } else if (current.blocks.length === 0) {
        // Don't overwrite a descriptive story/chapter heading (e.g. "Adventure I. A Scandal in Bohemia")
        // with an immediately following bare Roman sub-section marker ("I.")
        if (isBareRoman && current.title !== 'Opening' && current.title.length > 6) {
          continue;
        }
        current.title = headingText;
        justStartedChapter = true;
        continue;
      } else if (
        (current.title === 'Opening' && current.words < 260) ||
        (chapters.length === 0 && current.words < 70)
      ) {
        // Discard short title-page / copyright / dedication stubs before Chapter 1
        current = { title: headingText, blocks: [], words: 0 };
        justStartedChapter = true;
        continue;
      }
    }

    // Merge a short chapter subtitle immediately following any other heading into the chapter heading
    if (
      justStartedChapter &&
      current.blocks.length === 0 &&
      !current.title.includes('—') &&
      isLikelyChapterSubtitle(trimmed)
    ) {
      current.title = `${current.title} — ${formatHeadingText(trimmed)}`;
      justStartedChapter = false;
      continue;
    }

    justStartedChapter = false;
    const parsed = reflowParagraph(trimmed);
    if (!parsed) continue;

    // Discard short front-matter title/author/biographical stubs before real prose starts
    if (chapters.length === 0 && current.title === 'Opening' && current.words < 120) {
      const words = countWords(parsed.text);
      if (
        parsed.type === 'break' ||
        (words <= 14 && (/\(\d{4}[-–]\d{4}/.test(parsed.text) || /^By\s+[A-Z]/i.test(parsed.text) || parsed.text === parsed.text.toUpperCase()))
      ) {
        continue;
      }
    }

    current.blocks.push(parsed);
    current.words += countWords(parsed.text);
  }

  if (current.blocks.length) {
    chapters.push(current);
  }

  // Drop short front-matter stub chapter (title page / copyright / dedication) if Chapter 1 follows
  while (
    chapters.length > 1 &&
    (chapters[0].title === 'Opening' || chapters[0].words < 90) &&
    chapters[0].words < 320
  ) {
    chapters.shift();
  }

  // Secondary structure pass for diary books or large alphabetical reference chapters
  if (chapters.length === 1 && chapters[0].words > 18000) {
    const diarySplit = splitSingleChapterByDiaryMonths(chapters[0]);
    if (diarySplit) {
      chapters.splice(0, 1, ...diarySplit);
    }
  }

  for (let c = 0; c < chapters.length; c++) {
    if (chapters[c].words > 12000) {
      const alphaSplit = splitSingleChapterByAlphabeticalEntries(chapters[c]);
      if (alphaSplit) {
        chapters.splice(c, 1, ...alphaSplit);
        c += alphaSplit.length - 1;
      }
    }
  }

  if (!chapters.length) {
    chapters.push({
      title: fallbackTitle,
      blocks: [{ type: 'p', text: cleanProseString(stripped.slice(0, 50000)) || 'No readable text found.' }],
      words: countWords(stripped.slice(0, 50000))
    });
  }

  if (chapters.length === 1 && chapters[0].title === 'Opening') {
    chapters[0].title = fallbackTitle;
  }

  const totalWords = chapters.reduce((sum, ch) => sum + ch.words, 0);
  return {
    chapters,
    totalWords
  };
}

const SENTENCE_END_RE = /[.!?]["'”’)\]]*$/;
const STRONG_CLAUSE_RE = /[;:—]["'”’)\]]*$/;
const SOFT_CLAUSE_RE = /[,]["'”’)\]]*$/;
const ABBREV_WORD_RE =
  /^(?:Mr|Mrs|Ms|Miss|Dr|St|Sr|Jr|Prof|Rev|Capt|Col|Gen|Lt|Sgt|Maj|Hon|No|Vol|Ch|Fig|Pp|Est|etc|e\.g|i\.e|vs|viz|a\.m|p\.m|[A-Z])\.$/i;

function isTrueSentenceEnd(word, nextWord) {
  if (!word || !SENTENCE_END_RE.test(word)) return false;
  const bare = word.replace(/^["'“‘(\[]+/, '').replace(/["'”’)\]]+$/, '');
  if (ABBREV_WORD_RE.test(bare)) return false;
  if (nextWord && !/^["'“‘(\[]?[A-Z0-9]/.test(nextWord)) {
    return false;
  }
  return true;
}

/**
 * Authentic book typesetter & paginator:
 * Measures blocks inside an offscreen twin of a single book page body so EVERY page
 * has generous bottom breathing room, prefers clean whole-paragraph breaks, snaps
 * split paragraphs to genuine sentence endings (abbreviation-safe), protects against
 * orphans/widows and dangling subheadings, and produces calm, uncrowded book spreads.
 */
export function paginateChapterIntoBookPages(
  chapter,
  pageBodyEl,
  { bookTitle = '', authorText = '', chapterNum = 1, totalChapters = 1, metrics = null, probeEl = null } = {}
) {
  const bodyStyle = getComputedStyle(pageBodyEl);
  const rect = pageBodyEl.getBoundingClientRect();
  const availWidth =
    metrics?.availWidth ||
    Math.max(200, Math.floor(pageBodyEl.clientWidth || rect.width || 460));
  const availHeight =
    metrics?.availHeight ||
    Math.max(180, Math.floor(pageBodyEl.clientHeight || rect.height || 520));

  const fontSizePx = parseFloat(bodyStyle.fontSize) || 19;
  const parsedLineHeight = parseFloat(bodyStyle.lineHeight);
  const lineHeightPx =
    metrics?.lineHeightPx ||
    (Number.isFinite(parsedLineHeight) && parsedLineHeight > 0 ? parsedLineHeight : fontSizePx * 1.7);

  // Align page height budget to an integer number of full lines so bottom lines are never clipped
  const maxLines =
    metrics?.maxLines ||
    Math.max(4, Math.floor((availHeight - Math.max(4, Math.round(lineHeightPx * 0.25))) / lineHeightPx));
  const safeHeight =
    metrics?.safeHeight ||
    Math.max(150, Math.min(availHeight - 2, Math.floor(maxLines * lineHeightPx + 1)));
  const charsPerLine =
    metrics?.charsPerLine ||
    Math.max(24, Math.round(availWidth / Math.max(7, fontSizePx * 0.52)));

  const ownsProbe = !probeEl;
  const probe = probeEl || document.createElement('div');
  probe.className = 'book-page-body reader-measure-probe';
  probe.style.width = `${availWidth}px`;
  probe.style.fontFamily = bodyStyle.fontFamily;
  probe.style.fontSize = bodyStyle.fontSize;
  probe.style.lineHeight = bodyStyle.lineHeight;
  probe.style.letterSpacing = bodyStyle.letterSpacing;
  probe.style.wordSpacing = bodyStyle.wordSpacing;
  if (ownsProbe) {
    document.body.appendChild(probe);
  }

  const makeOpenerNode = () => {
    const head = document.createElement('header');
    head.className = 'reader-chapter-opener';
    if (totalChapters > 1) {
      const kicker = document.createElement('p');
      kicker.className = 'reader-chapter-kicker';
      kicker.textContent = `Chapter ${chapterNum} of ${totalChapters}`;
      head.appendChild(kicker);
    } else if (authorText) {
      const kicker = document.createElement('p');
      kicker.className = 'reader-chapter-kicker';
      kicker.textContent = authorText;
      head.appendChild(kicker);
    }
    const h3 = document.createElement('h3');
    h3.className = 'reader-chapter-title';
    h3.textContent = chapter.title || bookTitle;
    head.appendChild(h3);
    const ornament = document.createElement('div');
    ornament.className = 'reader-chapter-ornament';
    ornament.textContent = '— ❖ —';
    head.appendChild(ornament);
    return head;
  };

  const makeBlockNode = (block) => {
    if (block.type === 'subhead') {
      const el = document.createElement('h4');
      el.className = 'reader-subhead';
      el.textContent = block.text;
      return el;
    }
    if (block.type === 'verse') {
      const el = document.createElement('blockquote');
      el.className = 'reader-verse';
      el.textContent = block.text;
      return el;
    }
    if (block.type === 'break') {
      const el = document.createElement('div');
      el.className = 'reader-break';
      el.textContent = block.text;
      return el;
    }
    const el = document.createElement('p');
    const classes = ['reader-paragraph'];
    if (block.continued) classes.push('is-continued');
    if (block.noIndent) classes.push('is-no-indent');
    el.className = classes.join(' ');
    el.textContent = block.text;
    return el;
  };

  const pages = [];
  let currentItems = [];
  let hasOpenerOnPage = true;

  const resetProbe = (includeOpener) => {
    probe.replaceChildren();
    if (includeOpener) {
      probe.appendChild(makeOpenerNode());
    }
  };

  const commitPage = () => {
    // Never leave a dangling scene-break ornament at the very bottom of a page
    while (currentItems.length > 0 && currentItems[currentItems.length - 1].type === 'break') {
      currentItems.pop();
    }
    pages.push({
      hasOpener: hasOpenerOnPage,
      blocks: currentItems
    });
    currentItems = [];
    hasOpenerOnPage = false;
    resetProbe(false);
  };

  resetProbe(true);

  // Mark paragraphs immediately following chapter opener, subheading, or scene break as unindented
  let nextNoIndent = true;
  const queue = chapter.blocks.map((b) => {
    if (b.type === 'break' || b.type === 'verse' || b.type === 'subhead') {
      nextNoIndent = true;
      return { ...b };
    }
    const item = { ...b, noIndent: nextNoIndent, continued: false };
    nextNoIndent = false;
    return item;
  });

  // Character- and line-calibrated pagination guardrails derived from reader-measure-probe
  const minPrefixLines = maxLines >= 14 ? 2 : 2;
  const keepWholeLineThreshold = Math.max(3, Math.min(5, Math.round(maxLines * 0.25)));
  const mediumParaCharLimit = Math.round(charsPerLine * 5.2);
  const minCarryChars = Math.max(42, Math.round(charsPerLine * 1.4));
  const minPrefixChars = Math.max(38, Math.round(charsPerLine * 1.35));

  let safety = 0;

  while (queue.length > 0 && safety < 25000) {
    safety += 1;
    const block = queue.shift();

    // Never place an orphaned scene-break ornament at the very top of a fresh page
    if (block.type === 'break' && currentItems.length === 0) {
      continue;
    }

    // Keep subheadings paired with at least ~3 full lines of following text (never orphan a heading!)
    if (block.type === 'subhead' && (currentItems.length > 0 || hasOpenerOnPage)) {
      const subNode = makeBlockNode(block);
      probe.appendChild(subNode);
      const afterSub = probe.scrollHeight;
      probe.removeChild(subNode);
      if (afterSub + lineHeightPx * 3.1 > safeHeight) {
        commitPage();
        queue.unshift(block);
        continue;
      }
    }

    const node = makeBlockNode(block);
    probe.appendChild(node);

    if (probe.scrollHeight <= safeHeight) {
      currentItems.push(block);
      continue;
    }

    probe.removeChild(node);
    const usedBefore = probe.scrollHeight;
    const remainingHeight = Math.max(0, safeHeight - usedBefore);
    const remainingLines = Math.floor(remainingHeight / lineHeightPx);
    const isFreshPage = currentItems.length === 0 && !hasOpenerOnPage;

    // Prefer keeping whole paragraphs together based on measured line & character capacity!
    if (block.type === 'p') {
      const words = block.text.split(' ');
      const shouldKeepWhole =
        !isFreshPage &&
        (remainingLines < 3 ||
          (block.text.length <= mediumParaCharLimit && remainingLines <= keepWholeLineThreshold));

      if (!shouldKeepWhole && (remainingLines >= 2 || isFreshPage) && words.length >= 16) {
        const testNode = document.createElement('p');
        const cls = ['reader-paragraph'];
        if (block.continued) cls.push('is-continued');
        if (block.noIndent) cls.push('is-no-indent');
        testNode.className = cls.join(' ');
        probe.appendChild(testNode);

        // Use measured charsPerLine & remainingLines to tighten initial binary-search upper bound
        // while keeping a generous safety factor so real DOM measurement is always authoritative
        const estCharsBudget = Math.max(charsPerLine * 2, Math.ceil((remainingLines + 2) * charsPerLine * 1.45));
        let hi = words.length - 1;
        if (block.text.length > estCharsBudget * 1.35) {
          let charAcc = 0;
          for (let w = 0; w < words.length - 1; w++) {
            charAcc += words[w].length + 1;
            if (charAcc >= estCharsBudget) {
              hi = Math.min(words.length - 1, w + 16);
              break;
            }
          }
          // Safety check: if our tight upper bound still fits inside probe, expand to full paragraph
          testNode.textContent = words.slice(0, hi).join(' ');
          if (probe.scrollHeight <= safeHeight) {
            hi = words.length - 1;
          }
        }

        // Exact DOM binary search inside reader-measure-probe for maximum words fitting <= safeHeight
        let lo = 1;
        let maxFit = 0;

        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          testNode.textContent = words.slice(0, mid).join(' ');
          if (probe.scrollHeight <= safeHeight) {
            maxFit = mid;
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }

        let splitAt = maxFit;
        if (splitAt > 0) {
          testNode.textContent = words.slice(0, splitAt).join(' ');
          const addedHeight = probe.scrollHeight - usedBefore;
          const prefixLines = Math.round(addedHeight / lineHeightPx);

          // Require at least minPrefixLines full lines on current page (unless fresh page)
          if (!isFreshPage && prefixLines < minPrefixLines) {
            splitAt = 0;
          } else {
            // Character-calibrated anti-widow protection: pull split back if tail is too short (< ~1.4 lines)
            let tailText = words.slice(splitAt).join(' ');
            while (tailText.length < minCarryChars && splitAt > 14 && words.length - splitAt < 18) {
              splitAt -= 1;
              tailText = words.slice(splitAt).join(' ');
            }

            // Priority 1: Snap cleanly to a TRUE sentence ending within the optimal line/character fill band
            let snapped = false;
            const minSentenceIdx = isFreshPage
              ? Math.max(8, Math.floor(splitAt * 0.35))
              : Math.max(8, Math.floor(splitAt * 0.32));
            for (let i = splitAt; i >= minSentenceIdx; i--) {
              if (isTrueSentenceEnd(words[i - 1], words[i])) {
                const candidatePrefix = words.slice(0, i).join(' ');
                const candidateTail = words.slice(i).join(' ');
                if (candidatePrefix.length < minPrefixChars || candidateTail.length < minCarryChars * 0.8) {
                  continue;
                }
                testNode.textContent = candidatePrefix;
                const hAtSnap = probe.scrollHeight;
                const snapLines = Math.round((hAtSnap - usedBefore) / lineHeightPx);
                const pageFillRatio = hAtSnap / safeHeight;
                if (
                  hAtSnap <= safeHeight &&
                  ((isFreshPage && pageFillRatio >= 0.5) || (!isFreshPage && snapLines >= minPrefixLines && pageFillRatio >= 0.55))
                ) {
                  splitAt = i;
                  snapped = true;
                  break;
                }
              }
            }

            // Priority 2: If a single long sentence spans the bottom, snap to a strong clause boundary (;, :, —)
            if (!snapped) {
              const minStrong = Math.max(8, splitAt - Math.max(14, Math.round(charsPerLine * 0.5)));
              for (let i = splitAt; i >= minStrong; i--) {
                if (STRONG_CLAUSE_RE.test(words[i - 1])) {
                  const candidatePrefix = words.slice(0, i).join(' ');
                  testNode.textContent = candidatePrefix;
                  const hAtSnap = probe.scrollHeight;
                  const slack = safeHeight - hAtSnap;
                  const snapLines = Math.round((hAtSnap - usedBefore) / lineHeightPx);
                  if (hAtSnap <= safeHeight && slack <= lineHeightPx * 2.4 && (isFreshPage || snapLines >= minPrefixLines)) {
                    splitAt = i;
                    snapped = true;
                    break;
                  }
                }
              }
            }

            // Priority 3: Soft comma boundary near the bottom so we don't sever a short phrase mid-breath
            if (!snapped) {
              const minSoft = Math.max(8, splitAt - Math.max(8, Math.round(charsPerLine * 0.28)));
              for (let i = splitAt; i >= minSoft; i--) {
                if (SOFT_CLAUSE_RE.test(words[i - 1])) {
                  const candidatePrefix = words.slice(0, i).join(' ');
                  testNode.textContent = candidatePrefix;
                  const hAtSnap = probe.scrollHeight;
                  const slack = safeHeight - hAtSnap;
                  if (hAtSnap <= safeHeight && slack <= lineHeightPx * 1.35) {
                    splitAt = i;
                    break;
                  }
                }
              }
            }

            // Never break right after an opening quote or 1-word dialogue lead-in
            if (splitAt > 3 && /^["'“‘]/.test(words[splitAt - 1]) && !SENTENCE_END_RE.test(words[splitAt - 1])) {
              splitAt -= 1;
            }

            // Final authoritative DOM height verification inside reader-measure-probe (guarantees zero overflow!)
            while (splitAt > 1) {
              testNode.textContent = words.slice(0, splitAt).join(' ');
              if (probe.scrollHeight <= safeHeight) break;
              splitAt -= 1;
            }

            probe.removeChild(testNode);

            // If no clean sentence/clause break fit AND the page is already comfortably filled (>= 62%),
            // move the whole paragraph cleanly to the next page instead of cutting mid-sentence!
            if (!snapped && !isFreshPage && usedBefore >= safeHeight * 0.62) {
              commitPage();
              queue.unshift(block);
              continue;
            }

            const finalPrefix = words.slice(0, splitAt).join(' ');
            const finalTail = words.slice(splitAt).join(' ');
            if (
              splitAt >= 6 &&
              words.length - splitAt >= 6 &&
              (isFreshPage || (finalPrefix.length >= minPrefixChars && finalTail.length >= minCarryChars * 0.7))
            ) {
              currentItems.push({
                type: 'p',
                text: finalPrefix,
                continued: Boolean(block.continued),
                noIndent: Boolean(block.noIndent)
              });
              queue.unshift({
                type: 'p',
                text: finalTail,
                continued: true,
                noIndent: true
              });
              commitPage();
              continue;
            }
          }
        }

        if (testNode.parentNode === probe) {
          probe.removeChild(testNode);
        }
      }
    }

    // Turn to a fresh page and place the block intact
    if (currentItems.length > 0 || hasOpenerOnPage) {
      commitPage();
      queue.unshift(block);
    } else {
      // Indivisible tall verse or edge block on an empty page: split cleanly at stanza midpoint
      if (block.type === 'verse') {
        const lines = block.text.split('\n');
        if (lines.length > 8) {
          const half = Math.ceil(lines.length / 2);
          queue.unshift({ type: 'verse', text: lines.slice(half).join('\n') });
          queue.unshift({ type: 'verse', text: lines.slice(0, half).join('\n') });
          continue;
        }
      }
      currentItems.push(block);
      commitPage();
    }
  }

  if (currentItems.length > 0 || pages.length === 0) {
    while (currentItems.length > 0 && currentItems[currentItems.length - 1].type === 'break') {
      currentItems.pop();
    }
    pages.push({
      hasOpener: hasOpenerOnPage,
      blocks: currentItems
    });
  }

  probe.replaceChildren();
  if (ownsProbe) {
    probe.remove();
  }
  return pages;
}

export async function loadBookForReader(book) {
  if (!canBookBeReadInApp(book)) {
    throw new Error('NO_OPEN_TEXT');
  }

  const cacheKey = book?.key || `${book?.title || 'book'}::${book?.iaId || ''}`;
  if (memoryTextCache.has(cacheKey)) {
    return memoryTextCache.get(cacheKey);
  }

  const cachedDb = await readBookFromDb(cacheKey);
  if (cachedDb && typeof cachedDb.rawText === 'string' && cachedDb.rawText.length > 200) {
    const parsed = parsePlainTextBook(cachedDb.rawText, book?.title);
    const payload = {
      ...parsed,
      sourceIaId: cachedDb.sourceIaId,
      sourceFile: cachedDb.sourceFile,
      fromCache: true
    };
    memoryTextCache.set(cacheKey, payload);
    return payload;
  }

  let source = null;

  // 1. Fast path: pre-verified open-access public-domain textSource (all 24 Abbey Reading Lists books)
  if (book?.textSource?.iaId && book?.textSource?.file) {
    const safeId = sanitizeIaId(book.textSource.iaId);
    const safeFile = sanitizeTextFilename(book.textSource.file);
    if (safeId && safeFile) {
      source = { iaId: safeId, file: safeFile };
    }
  }

  // 2. Check book's own iaId on Archive.org ONLY if verified public domain / Project Gutenberg
  if (!source && book?.iaId) {
    source = await inspectArchiveItemForText(book.iaId, book.title);
  }

  // 3. Search ONLY verified Project Gutenberg public-domain editions by title + author
  if (!source) {
    source = await searchOpenAccessTextSource(book);
  }

  if (!source) {
    throw new Error('NO_OPEN_TEXT');
  }

  const rawText = await downloadPlainText(source.iaId, source.file);
  if (!rawText || rawText.trim().length < 200) {
    throw new Error('NO_OPEN_TEXT');
  }

  await writeBookToDb({
    id: cacheKey,
    sourceIaId: source.iaId,
    sourceFile: source.file,
    rawText,
    savedAt: Date.now()
  });

  const parsed = parsePlainTextBook(rawText, book?.title);
  const payload = {
    ...parsed,
    sourceIaId: source.iaId,
    sourceFile: source.file,
    fromCache: false
  };
  memoryTextCache.set(cacheKey, payload);
  return payload;
}
