// Spatial D-pad / Arrow-key navigation for Smart TVs, remotes, and keyboards

function getVisibleFocusables(root = document) {
  const nodes = Array.from(root.querySelectorAll('[data-focusable="true"]'));
  return nodes.filter((el) => {
    if (el.disabled || el.hidden) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  });
}

function getActiveScope() {
  const reader = document.getElementById('readerOverlay');
  if (reader && !reader.hidden) return reader;
  const libbyModal = document.getElementById('libbyModal');
  if (libbyModal && !libbyModal.hidden) return libbyModal;
  const modal = document.getElementById('bookModal');
  if (modal && !modal.hidden) return modal;
  return document;
}

function findNextInDirection(current, direction, candidates) {
  const from = current.getBoundingClientRect();
  const fx = from.left + from.width / 2;
  const fy = from.top + from.height / 2;

  let best = null;
  let bestScore = Infinity;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const tx = r.left + r.width / 2;
    const ty = r.top + r.height / 2;
    const dx = tx - fx;
    const dy = ty - fy;

    let primary = 0;
    let secondary = 0;

    if (direction === 'ArrowRight') {
      if (dx <= 8) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === 'ArrowLeft') {
      if (dx >= -8) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === 'ArrowDown') {
      if (dy <= 8) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (direction === 'ArrowUp') {
      if (dy >= -8) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    // Strongly favor elements aligned along the travel axis
    const score = primary + secondary * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

export function initTvNavigation({ onEscape, onToggleTvMode, onFocusSearch }) {
  document.addEventListener('keydown', (event) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

    if (event.key === 'Escape' || event.key === 'BrowserBack' || (event.key === 'Backspace' && !isTyping)) {
      if (onEscape && onEscape()) {
        event.preventDefault();
      }
      return;
    }

    const scope = getActiveScope();

    // Amazon Fire TV & Smart TV remote media keys turn pages directly while reading
    if (scope.id === 'readerOverlay') {
      const tocDrawer = document.getElementById('readerTocDrawer');
      const tocOpen = tocDrawer && !tocDrawer.hidden;
      if (!tocOpen) {
        if (
          event.key === 'MediaTrackNext' ||
          event.key === 'MediaFastForward' ||
          event.key === 'ChannelUp'
        ) {
          event.preventDefault();
          document.getElementById('btnReaderNext')?.click();
          return;
        }
        if (
          event.key === 'MediaTrackPrevious' ||
          event.key === 'MediaRewind' ||
          event.key === 'ChannelDown'
        ) {
          event.preventDefault();
          document.getElementById('btnReaderPrev')?.click();
          return;
        }
        if (
          event.key === 'MediaPlayPause' ||
          event.key === 'MediaPlay' ||
          event.key === 'MediaPause'
        ) {
          event.preventDefault();
          const playPauseBtn = document.getElementById('btnTtsPlayPause');
          const ttsBar = document.getElementById('readerTtsBar');
          if (ttsBar && !ttsBar.hidden && playPauseBtn) {
            playPauseBtn.click();
          } else {
            document.getElementById('btnReaderTts')?.click();
          }
          return;
        }
        if (
          event.key === 'Enter' &&
          document.activeElement === document.getElementById('readerPageStage')
        ) {
          event.preventDefault();
          document.getElementById('btnReaderNext')?.click();
          return;
        }
      }
    }

    if (!isTyping && event.key === '/') {
      event.preventDefault();
      onFocusSearch?.();
      return;
    }

    if (!isTyping && (event.key === 't' || event.key === 'T')) {
      event.preventDefault();
      onToggleTvMode?.();
      return;
    }

    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      return;
    }

    // Allow normal cursor movement inside text inputs or native option selection inside <select>
    if (isTyping && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      return;
    }
    if (tag === 'SELECT' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      return;
    }

    // Inside the open-book reader, make Fire TV D-pad effortless:
    // Left/Right on the book spread or bottom bar flips spreads immediately;
    // Up jumps to the TTS bar (if open) or topbar; Down steps back down to the book.
    if (scope.id === 'readerOverlay') {
      const tocDrawer = document.getElementById('readerTocDrawer');
      const stage = document.getElementById('readerPageStage');
      const topbar = scope.querySelector('.reader-topbar');
      const ttsBar = document.getElementById('readerTtsBar');
      const ttsBarOpen = Boolean(ttsBar && !ttsBar.hidden);
      const bottombar = document.getElementById('readerBottomBar');
      const tocOpen = tocDrawer && !tocDrawer.hidden;
      const active = document.activeElement;

      if (!tocOpen && stage) {
        const inTopbar = Boolean(topbar && active && topbar.contains(active));
        const inTtsBar = Boolean(ttsBarOpen && active && ttsBar.contains(active));
        const onStageOrBottom =
          active === stage ||
          active === document.body ||
          Boolean(bottombar && active && bottombar.contains(active));

        if (onStageOrBottom) {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            document.getElementById('btnReaderNext')?.click();
            stage.focus();
            return;
          }
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            document.getElementById('btnReaderPrev')?.click();
            stage.focus();
            return;
          }
          if (event.key === 'ArrowUp') {
            const targetBar = ttsBarOpen ? ttsBar : topbar;
            const barControls = targetBar ? getVisibleFocusables(targetBar) : [];
            if (barControls.length) {
              event.preventDefault();
              barControls[0].focus();
              return;
            }
          }
        } else if (inTtsBar && event.key === 'ArrowUp' && topbar) {
          const topControls = getVisibleFocusables(topbar);
          if (topControls.length) {
            event.preventDefault();
            topControls[0].focus();
            return;
          }
        } else if (inTtsBar && event.key === 'ArrowDown') {
          event.preventDefault();
          stage.focus();
          return;
        } else if (inTopbar && event.key === 'ArrowDown') {
          event.preventDefault();
          if (ttsBarOpen) {
            const ttsControls = getVisibleFocusables(ttsBar);
            if (ttsControls.length) {
              ttsControls[0].focus();
              return;
            }
          }
          stage.focus();
          return;
        }
      }
    }

    const candidates = getVisibleFocusables(scope);
    if (!candidates.length) return;

    const current = document.activeElement;
    if (!current || !scope.contains(current) || !current.matches('[data-focusable="true"]')) {
      event.preventDefault();
      candidates[0].focus();
      candidates[0].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }

    const next = findNextInDirection(current, event.key, candidates);
    if (next) {
      event.preventDefault();
      next.focus();
      next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}
