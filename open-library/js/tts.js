// Browser Web Speech API Text-to-Speech controller for chapter narration ($0, client-side only)

export const TTS_RATE_OPTIONS = [0.75, 0.9, 1.0, 1.15, 1.25, 1.5, 1.75, 2.0];
const MAX_UTTERANCE_CHARS = 220;

export function isTtsSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.speechSynthesis?.speak === 'function' &&
    typeof SpeechSynthesisUtterance === 'function'
  );
}

export function clampTtsRate(rawRate) {
  const num = Number(rawRate);
  if (!Number.isFinite(num)) return 1.0;
  return Math.min(2.0, Math.max(0.5, Math.round(num * 100) / 100));
}

export function formatTtsRate(rate) {
  const clean = clampTtsRate(rate);
  return `${Number.isInteger(clean) ? clean.toFixed(1) : clean}×`;
}

/**
 * Splits a paragraph or heading into short, natural utterances (<= ~220 chars)
 * so Chromium/WebView SpeechSynthesis never hits its ~15-second silent cutoff.
 */
export function splitTextIntoSpeechChunks(rawText, maxChars = MAX_UTTERANCE_CHARS) {
  const text = String(rawText || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return [];
  if (text.length <= maxChars) return [text];

  // Break at sentence boundaries first
  const sentences = text.match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g) || [text];
  const chunks = [];
  let buffer = '';

  const flushBuffer = () => {
    const trimmed = buffer.trim();
    if (trimmed) chunks.push(trimmed);
    buffer = '';
  };

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (sentence.length <= maxChars) {
      if (!buffer) {
        buffer = sentence;
      } else if (buffer.length + 1 + sentence.length <= maxChars) {
        buffer = `${buffer} ${sentence}`;
      } else {
        flushBuffer();
        buffer = sentence;
      }
      continue;
    }

    // Sentence itself exceeds maxChars: flush current buffer, then split on clauses/words
    flushBuffer();
    const clauses = sentence.split(/(?<=[,;:\u2014])\s+/);
    let clauseBuf = '';

    for (const rawClause of clauses) {
      const clause = rawClause.trim();
      if (!clause) continue;

      if (clause.length <= maxChars) {
        if (!clauseBuf) {
          clauseBuf = clause;
        } else if (clauseBuf.length + 1 + clause.length <= maxChars) {
          clauseBuf = `${clauseBuf} ${clause}`;
        } else {
          chunks.push(clauseBuf);
          clauseBuf = clause;
        }
        continue;
      }

      if (clauseBuf) {
        chunks.push(clauseBuf);
        clauseBuf = '';
      }

      const words = clause.split(/\s+/);
      let wordBuf = '';
      for (const word of words) {
        if (!wordBuf) {
          wordBuf = word;
        } else if (wordBuf.length + 1 + word.length <= maxChars) {
          wordBuf = `${wordBuf} ${word}`;
        } else {
          chunks.push(wordBuf);
          wordBuf = word;
        }
      }
      if (wordBuf) chunks.push(wordBuf);
    }

    if (clauseBuf) chunks.push(clauseBuf);
  }

  flushBuffer();
  return chunks;
}

/**
 * Builds an ordered narration queue for the current chapter starting from startPageIndex.
 * Each entry tracks its pageIndex so the reader can smoothly turn pages in sync with narration.
 */
export function buildChapterSpeechQueue(chapter, pages, startPageIndex = 0) {
  if (!chapter) return [];
  const queue = [];

  if (Array.isArray(pages) && pages.length > 0) {
    const safeStart = Math.min(Math.max(0, startPageIndex), pages.length - 1);
    for (let pIdx = safeStart; pIdx < pages.length; pIdx++) {
      const page = pages[pIdx];
      if (!page) continue;

      if (page.hasOpener && chapter.title) {
        for (const chunk of splitTextIntoSpeechChunks(chapter.title)) {
          queue.push({ text: chunk, pageIndex: pIdx });
        }
      }

      const blocks = Array.isArray(page.blocks) ? page.blocks : [];
      for (const block of blocks) {
        if (!block || block.type === 'break') continue;
        const text = typeof block.text === 'string' ? block.text.trim() : '';
        if (!text) continue;
        for (const chunk of splitTextIntoSpeechChunks(text)) {
          queue.push({ text: chunk, pageIndex: pIdx });
        }
      }
    }
    return queue;
  }

  // Fallback directly from raw chapter blocks if pages are unavailable
  if (chapter.title) {
    for (const chunk of splitTextIntoSpeechChunks(chapter.title)) {
      queue.push({ text: chunk, pageIndex: 0 });
    }
  }
  const blocks = Array.isArray(chapter.blocks) ? chapter.blocks : [];
  for (const block of blocks) {
    if (!block || block.type === 'break') continue;
    for (const chunk of splitTextIntoSpeechChunks(block.text || '')) {
      queue.push({ text: chunk, pageIndex: 0 });
    }
  }
  return queue;
}

export function sortAndDedupeVoices(rawVoices) {
  if (!Array.isArray(rawVoices)) return [];
  const seen = new Set();
  const unique = [];

  for (const v of rawVoices) {
    if (!v || typeof v.name !== 'string') continue;
    const id = v.voiceURI || `${v.name}|${v.lang || ''}`;
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(v);
  }

  const navLang =
    typeof navigator !== 'undefined' && typeof navigator.language === 'string'
      ? navigator.language.toLowerCase()
      : 'en';
  const navBase = navLang.split('-')[0];

  const rankVoice = (v) => {
    const lang = (v.lang || '').toLowerCase();
    let score = 0;
    if (lang === navLang) score += 40;
    else if (lang.startsWith(`${navBase}-`) || lang === navBase) score += 30;
    else if (lang.startsWith('en')) score += 20;
    if (v.default) score += 10;
    if (v.localService) score += 5;
    return score;
  };

  unique.sort((a, b) => {
    const diff = rankVoice(b) - rankVoice(a);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });

  return unique;
}

export function formatVoiceOptionLabel(voice) {
  if (!voice) return 'Default System Voice';
  const name = (voice.name || 'Voice').trim();
  const lang = (voice.lang || '').trim();
  if (!lang || name.toLowerCase().includes(lang.toLowerCase())) {
    return name;
  }
  return `${name} (${lang})`;
}

export class ChapterTtsController {
  constructor({ onStateChange, onVoicesChange, onPageChange, onError } = {}) {
    this.onStateChange = onStateChange || (() => {});
    this.onVoicesChange = onVoicesChange || (() => {});
    this.onPageChange = onPageChange || (() => {});
    this.onError = onError || (() => {});

    this.supported = isTtsSupported();
    this.status = 'idle'; // 'idle' | 'speaking' | 'paused' | 'ended'
    this.rate = 1.0;
    this.voiceUri = '';
    this.voices = [];
    this.queue = [];
    this.chunkIndex = 0;
    this.activePageIndex = 0;
    this.sessionToken = 0;
    this.currentUtterance = null;

    this._handleVoicesChanged = () => {
      this.refreshVoices();
    };

    if (this.supported) {
      this.refreshVoices();
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', this._handleVoicesChanged);
      } catch {
        // Fallback for older browsers using onvoiceschanged
        window.speechSynthesis.onvoiceschanged = this._handleVoicesChanged;
      }
    }
  }

  refreshVoices() {
    if (!this.supported) return [];
    try {
      const list = window.speechSynthesis.getVoices?.() || [];
      this.voices = sortAndDedupeVoices(list);
    } catch {
      this.voices = [];
    }
    this.onVoicesChange(this.voices);
    return this.voices;
  }

  getSelectedVoice() {
    if (!this.voices.length) {
      this.refreshVoices();
    }
    if (!this.voices.length) return null;
    if (this.voiceUri) {
      const exact = this.voices.find((v) => v.voiceURI === this.voiceUri || v.name === this.voiceUri);
      if (exact) return exact;
    }
    return this.voices.find((v) => v.default) || this.voices[0] || null;
  }

  setRate(rate) {
    this.rate = clampTtsRate(rate);
    if (this.status === 'speaking' && this.queue.length > 0) {
      // Restart the current chunk cleanly so the new speed takes effect immediately
      this._speakCurrentChunk();
    }
  }

  setVoiceUri(voiceUri) {
    this.voiceUri = typeof voiceUri === 'string' ? voiceUri.trim().slice(0, 200) : '';
    if (this.status === 'speaking' && this.queue.length > 0) {
      this._speakCurrentChunk();
    }
  }

  startChapter(chapter, pages, startPageIndex = 0) {
    if (!this.supported) {
      this.onError('Text-to-speech is not supported in this browser.');
      return false;
    }
    const queue = buildChapterSpeechQueue(chapter, pages, startPageIndex);
    if (!queue.length) {
      this.onError('No readable text found in this chapter.');
      return false;
    }

    this.sessionToken += 1;
    this._cancelSynth();
    this.queue = queue;
    this.chunkIndex = 0;
    this.activePageIndex = queue[0].pageIndex;
    this.status = 'speaking';
    this._emitState();
    this._speakCurrentChunk();
    return true;
  }

  pause() {
    if (!this.supported || this.status !== 'speaking') return;
    try {
      window.speechSynthesis.pause();
      this.status = 'paused';
      this._emitState();
    } catch {
      // Some WebViews lack pause(); fall back to clean stop at current chunk index
      this.sessionToken += 1;
      this._cancelSynth();
      this.status = 'paused';
      this._emitState();
    }
  }

  resume() {
    if (!this.supported || this.status !== 'paused') return;
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        this.status = 'speaking';
        this._emitState();
        return;
      }
    } catch {
      // Fall through and re-speak current chunk
    }
    if (this.queue.length > 0 && this.chunkIndex < this.queue.length) {
      this.status = 'speaking';
      this._emitState();
      this._speakCurrentChunk();
    }
  }

  stop({ silent = false } = {}) {
    this.sessionToken += 1;
    this._cancelSynth();
    this.currentUtterance = null;
    this.queue = [];
    this.chunkIndex = 0;
    this.status = 'idle';
    if (!silent) {
      this._emitState();
    }
  }

  _cancelSynth() {
    if (!this.supported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }

  _emitState() {
    this.onStateChange({
      status: this.status,
      rate: this.rate,
      voiceUri: this.voiceUri,
      chunkIndex: this.chunkIndex,
      totalChunks: this.queue.length,
      pageIndex: this.activePageIndex
    });
  }

  _speakCurrentChunk() {
    if (!this.supported) return;
    if (this.chunkIndex >= this.queue.length) {
      this.status = 'ended';
      this.currentUtterance = null;
      this._emitState();
      return;
    }

    const token = ++this.sessionToken;
    this._cancelSynth();

    const item = this.queue[this.chunkIndex];
    if (item.pageIndex !== this.activePageIndex) {
      this.activePageIndex = item.pageIndex;
      this.onPageChange(item.pageIndex);
    } else {
      this.activePageIndex = item.pageIndex;
    }

    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.rate = this.rate;
    const voice = this.getSelectedVoice();
    if (voice) {
      utterance.voice = voice;
      if (voice.lang) utterance.lang = voice.lang;
    }

    utterance.onstart = () => {
      if (token !== this.sessionToken) return;
      this.status = 'speaking';
      this._emitState();
    };

    utterance.onend = () => {
      if (token !== this.sessionToken) return;
      if (this.status !== 'speaking') return;
      this.chunkIndex += 1;
      if (this.chunkIndex < this.queue.length) {
        this._speakCurrentChunk();
      } else {
        this.status = 'ended';
        this.currentUtterance = null;
        this._emitState();
      }
    };

    utterance.onerror = (event) => {
      if (token !== this.sessionToken) return;
      const errCode = event?.error || '';
      if (errCode === 'canceled' || errCode === 'interrupted') return;
      this.status = 'idle';
      this.currentUtterance = null;
      this._emitState();
      this.onError(
        errCode === 'not-allowed'
          ? 'Audio narration was blocked by the browser. Click Play to allow speech.'
          : 'Unable to play speech audio on this device.'
      );
    };

    this.currentUtterance = utterance;
    this._emitState();
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      this.status = 'idle';
      this.currentUtterance = null;
      this._emitState();
      this.onError('Speech playback could not start in this browser.');
    }
  }
}
