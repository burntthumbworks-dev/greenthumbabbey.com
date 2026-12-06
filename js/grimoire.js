/* ==========================================================================
   GREENTHUMB ABBEY — DIGITAL GRIMOIRE INTERACTIVE ENGINE
   Pure vanilla JavaScript · Zero frameworks · Zero external dependencies
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- 1. Index Slide-Over Drawer ---------- */
  const indexOpenBtn = document.querySelector('[data-index-open]');
  const indexCloseBtn = document.querySelector('[data-index-close]');
  const indexDrawer = document.getElementById('indexDrawer');
  const indexBackdrop = document.getElementById('indexBackdrop');

  function openIndexDrawer() {
    if (!indexDrawer || !indexBackdrop) return;
    indexDrawer.hidden = false;
    indexBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    if (indexOpenBtn) indexOpenBtn.setAttribute('aria-expanded', 'true');
    if (indexCloseBtn) indexCloseBtn.focus();
  }

  function closeIndexDrawer(restoreFocus) {
    if (!indexDrawer || !indexBackdrop || indexDrawer.hidden) return;
    indexDrawer.hidden = true;
    indexBackdrop.hidden = true;
    document.body.style.overflow = '';
    if (indexOpenBtn) {
      indexOpenBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) indexOpenBtn.focus();
    }
  }

  if (indexOpenBtn) {
    indexOpenBtn.addEventListener('click', () => {
      if (indexDrawer && !indexDrawer.hidden) {
        closeIndexDrawer(true);
      } else {
        openIndexDrawer();
      }
    });
  }

  if (indexCloseBtn) {
    indexCloseBtn.addEventListener('click', () => closeIndexDrawer(true));
  }

  if (indexBackdrop) {
    indexBackdrop.addEventListener('click', () => closeIndexDrawer(true));
  }

  if (indexDrawer) {
    indexDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeIndexDrawer(false));
    });
  }

  /* ---------- 2. Reading Depth Brass Hairline ---------- */
  const readingFill = document.querySelector('[data-reading-fill]');
  function updateReadingDepth() {
    if (!readingFill) return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 1;
    readingFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }
  window.addEventListener('scroll', updateReadingDepth, { passive: true });
  window.addEventListener('resize', updateReadingDepth, { passive: true });
  updateReadingDepth();

  /* ---------- 3. Interactive Section Transitions & Tab Sync ---------- */
  const sections = Array.from(document.querySelectorAll('[data-tome-section]'));
  const sectionTabs = Array.from(document.querySelectorAll('[data-section-tab]'));
  const footerLatinEl = document.querySelector('[data-latin-section]');

  function setActiveSection(id, pulse) {
    sectionTabs.forEach((tab) => {
      const match = tab.getAttribute('data-section-tab') === id;
      tab.classList.toggle('is-active', match);
      tab.setAttribute('aria-selected', match ? 'true' : 'false');
    });

    document.querySelectorAll('.codex-nav a[href^="#"]').forEach((navLink) => {
      const target = navLink.getAttribute('href').slice(1);
      navLink.classList.toggle('is-active', target === id);
    });

    const matchedSection = sections.find((sec) => sec.id === id);
    if (matchedSection && footerLatinEl) {
      const latin = matchedSection.getAttribute('data-latin-name');
      if (latin) footerLatinEl.textContent = latin;
    }

    if (pulse && matchedSection) {
      matchedSection.classList.remove('is-pulsing');
      void matchedSection.offsetWidth;
      matchedSection.classList.add('is-pulsing');
    }
  }

  function jumpToSection(id, updateHash) {
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    setActiveSection(id, true);
    const top = target.getBoundingClientRect().top + window.scrollY - 82;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    if (updateHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', `#${id}`);
    }
  }

  sectionTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      jumpToSection(tab.getAttribute('data-section-tab'), true);
    });
  });

  document.querySelectorAll('.codex-nav a[href^="#"]').forEach((navLink) => {
    navLink.addEventListener('click', (e) => {
      const id = navLink.getAttribute('href').slice(1);
      if (id && document.getElementById(id)) {
        e.preventDefault();
        jumpToSection(id, true);
      }
    });
  });

  function syncFromHash() {
    const hashId = window.location.hash ? window.location.hash.slice(1) : '';
    if (hashId && sections.some((sec) => sec.id === hashId)) {
      setActiveSection(hashId, false);
    }
  }

  window.addEventListener('hashchange', syncFromHash);
  syncFromHash();

  if (sections.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.target.id) {
            setActiveSection(entry.target.id, false);
          }
        });
      },
      { rootMargin: '-20% 0px -60% 0px', threshold: 0 }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  /* ---------- 5. Copy Steam Workshop ID ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
    } catch {
      /* ignore */
    }
    document.body.removeChild(area);
    return Promise.resolve();
  }

  document.querySelectorAll('[data-copy-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-copy-id') || '';
      const original = btn.getAttribute('data-label-default') || btn.textContent;
      btn.setAttribute('data-label-default', original);
      copyText(id).then(() => {
        btn.classList.add('is-copied');
        btn.textContent = `Copied #${id}`;
        window.setTimeout(() => {
          btn.classList.remove('is-copied');
          btn.textContent = original;
        }, 1800);
      });
    });
  });

  /* ---------- 6. CK2 Randland Atlas Gazetteer Pins ---------- */
  const atlasPins = Array.from(document.querySelectorAll('[data-atlas-pin]'));
  const gazTitle = document.querySelector('[data-gaz-title]');
  const gazCoords = document.querySelector('[data-gaz-coords]');
  const gazDesc = document.querySelector('[data-gaz-desc]');

  function selectAtlasPin(pin) {
    atlasPins.forEach((p) => {
      const active = p === pin;
      p.classList.toggle('is-active', active);
      p.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (gazTitle) gazTitle.textContent = pin.getAttribute('data-region') || '';
    if (gazCoords) gazCoords.textContent = pin.getAttribute('data-coords') || '';
    if (gazDesc) gazDesc.textContent = pin.getAttribute('data-notes') || '';
  }

  atlasPins.forEach((pin) => {
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      selectAtlasPin(pin);
    });
  });

  /* ---------- 7. Archival Plate & Atlas Lightbox ---------- */
  const modal = document.getElementById('grimoireModal');
  const modalTitle = document.getElementById('grimoireModalTitle');
  const modalStage = document.getElementById('grimoireModalStage');
  const modalImg = document.getElementById('grimoireModalImg');
  const modalCaption = document.getElementById('grimoireModalCaption');
  const modalSpec = document.getElementById('grimoireModalSpec');
  const modalClose = document.querySelector('[data-modal-close]');
  const zoomBtn = document.querySelector('[data-modal-zoom]');
  const groundBtn = document.querySelector('[data-modal-ground]');

  let zoomLevel = 1;
  let lastTrigger = null;

  function applyZoom() {
    if (!modalImg) return;
    modalImg.style.transform = `scale(${zoomLevel})`;
    if (zoomBtn) zoomBtn.textContent = `Zoom ${zoomLevel}×`;
  }

  function openArchivalModal(trigger) {
    if (!modal || !modalImg) return;
    lastTrigger = trigger;
    modalImg.src = trigger.getAttribute('data-plate-src') || '';
    modalImg.alt = trigger.getAttribute('data-plate-alt') || '';
    if (modalTitle) modalTitle.textContent = trigger.getAttribute('data-plate-title') || 'Atlas Preview';
    if (modalCaption) modalCaption.textContent = trigger.getAttribute('data-plate-caption') || '';
    if (modalSpec) modalSpec.textContent = trigger.getAttribute('data-plate-spec') || '';

    zoomLevel = 1;
    applyZoom();

    const vellumDefault = trigger.getAttribute('data-plate-ground') === 'vellum';
    if (modalStage) modalStage.classList.toggle('is-vellum', vellumDefault);
    if (groundBtn) {
      groundBtn.hidden = trigger.getAttribute('data-plate-ground') === 'fixed';
      groundBtn.textContent = vellumDefault ? 'Obsidian Ground' : 'Vellum Ground';
    }

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (modalClose) modalClose.focus();
  }

  function closeArchivalModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  }

  document.querySelectorAll('[data-plate-src]').forEach((trigger) => {
    trigger.addEventListener('click', () => openArchivalModal(trigger));
    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openArchivalModal(trigger);
      }
    });
  });

  if (zoomBtn) {
    zoomBtn.addEventListener('click', () => {
      zoomLevel = zoomLevel === 1 ? 1.65 : zoomLevel === 1.65 ? 2.35 : 1;
      applyZoom();
    });
  }

  if (groundBtn && modalStage) {
    groundBtn.addEventListener('click', () => {
      const nextVellum = !modalStage.classList.contains('is-vellum');
      modalStage.classList.toggle('is-vellum', nextVellum);
      groundBtn.textContent = nextVellum ? 'Obsidian Ground' : 'Vellum Ground';
    });
  }

  if (modalClose) modalClose.addEventListener('click', closeArchivalModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeArchivalModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeArchivalModal();
      closeIndexDrawer(true);
    }
  });

  /* ---------- 8. Colophon Year ---------- */
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });
})();
