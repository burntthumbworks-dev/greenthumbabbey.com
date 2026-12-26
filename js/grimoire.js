/* ==========================================================================
   BURNT THUMB WORKS — DIGITAL GRIMOIRE INTERACTIVE ENGINE
   Vanilla JavaScript · Zero dependencies
   - Interactive Folio / Chapter switching (tabs, prev/next, keyboard, hash)
   - Bound Table of Contents (Folio Index drawer)
   - Interactive Marginalia / Scholia annotation highlighting
   - Mobile navigation & dynamic copyright year
   ========================================================================== */
(function () {
  "use strict";

  var BOOKMARK_KEY = "btw_grimoire_folio_v1";

  // --------------------------------------------------------------------------
  // 1. Dynamic copyright year
  // --------------------------------------------------------------------------
  var yearNodes = document.querySelectorAll("[data-year]");
  var currentYear = String(new Date().getFullYear());
  for (var y = 0; y < yearNodes.length; y++) {
    yearNodes[y].textContent = currentYear;
  }

  // --------------------------------------------------------------------------
  // 2. Mobile Navigation Toggle
  // --------------------------------------------------------------------------
  var navBtn = document.querySelector("[data-mobile-nav-toggle]");
  var navEl = document.getElementById("grimoire-nav");

  function closeMobileNav() {
    if (!navBtn || !navEl) return;
    navEl.classList.remove("is-open");
    navBtn.setAttribute("aria-expanded", "false");
    navBtn.setAttribute("aria-label", "Open navigation");
  }

  if (navBtn && navEl) {
    navBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = navEl.classList.toggle("is-open");
      navBtn.setAttribute("aria-expanded", open ? "true" : "false");
      navBtn.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    });

    navEl.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMobileNav();
    });

    document.addEventListener("click", function (e) {
      if (navEl.classList.contains("is-open") && !navEl.contains(e.target) && !navBtn.contains(e.target)) {
        closeMobileNav();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 720) closeMobileNav();
    });
  }

  // --------------------------------------------------------------------------
  // 3. Bound Folio Index Drawer (Table of Contents)
  // --------------------------------------------------------------------------
  var tocBackdrop = document.getElementById("folio-index-drawer");
  var tocOpenBtns = document.querySelectorAll("[data-toc-open]");
  var tocCloseBtn = tocBackdrop ? tocBackdrop.querySelector("[data-toc-close]") : null;
  var lastFocusedEl = null;

  function openToc() {
    if (!tocBackdrop) return;
    closeMobileNav();
    lastFocusedEl = document.activeElement;
    tocBackdrop.hidden = false;
    // Allow layout before transitioning opacity
    window.requestAnimationFrame(function () {
      tocBackdrop.setAttribute("data-open", "true");
    });
    for (var i = 0; i < tocOpenBtns.length; i++) {
      tocOpenBtns[i].setAttribute("aria-expanded", "true");
    }
    if (tocCloseBtn) tocCloseBtn.focus();
  }

  function closeToc() {
    if (!tocBackdrop || tocBackdrop.getAttribute("data-open") !== "true") return;
    tocBackdrop.setAttribute("data-open", "false");
    for (var i = 0; i < tocOpenBtns.length; i++) {
      tocOpenBtns[i].setAttribute("aria-expanded", "false");
    }
    window.setTimeout(function () {
      if (tocBackdrop.getAttribute("data-open") !== "true") {
        tocBackdrop.hidden = true;
      }
    }, 200);
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  for (var b = 0; b < tocOpenBtns.length; b++) {
    tocOpenBtns[b].addEventListener("click", function () {
      if (tocBackdrop && tocBackdrop.getAttribute("data-open") === "true") {
        closeToc();
      } else {
        openToc();
      }
    });
  }

  if (tocCloseBtn) {
    tocCloseBtn.addEventListener("click", closeToc);
  }

  if (tocBackdrop) {
    tocBackdrop.addEventListener("click", function (e) {
      if (e.target === tocBackdrop) closeToc();
      var tocLink = e.target.closest && e.target.closest("a.toc-link");
      if (tocLink) closeToc();
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeToc();
      closeMobileNav();
    }
  });

  // --------------------------------------------------------------------------
  // 4. Interactive Folio Reader (Grimoire Home Chapter Switcher)
  // --------------------------------------------------------------------------
  var readers = Array.prototype.slice.call(document.querySelectorAll("[data-folio-reader]"));
  readers.forEach(function (reader, readerIndex) {
    var isMainReader = readerIndex === 0;
    var readerKey = isMainReader ? BOOKMARK_KEY : BOOKMARK_KEY + "_" + (reader.id || readerIndex);
    var tabs = Array.prototype.slice.call(reader.querySelectorAll("[data-folio-tab]"));
    var panels = Array.prototype.slice.call(reader.querySelectorAll("[data-folio-panel]"));
    var prevBtn = reader.querySelector("[data-folio-prev]");
    var nextBtn = reader.querySelector("[data-folio-next]");
    var counterEl = reader.querySelector("[data-folio-counter]");
        var currentIndex = 0;

    function activateFolio(idx, options) {
      options = options || {};
      if (!tabs.length || !panels.length) return;
      var safeIdx = ((idx % panels.length) + panels.length) % panels.length;
      currentIndex = safeIdx;

      for (var i = 0; i < tabs.length; i++) {
        var isActive = i === safeIdx;
        tabs[i].setAttribute("aria-selected", isActive ? "true" : "false");
        tabs[i].setAttribute("tabindex", isActive ? "0" : "-1");
      }

      for (var p = 0; p < panels.length; p++) {
        var panel = panels[p];
        if (p === safeIdx) {
          panel.hidden = false;
          panel.classList.remove("is-turning");
          if (options.animate !== false) {
            void panel.offsetWidth;
            panel.classList.add("is-turning");
          }
        } else {
          panel.hidden = true;
          panel.classList.remove("is-turning");
        }
      }

      // Play only the active tab's build clip; pause the rest
      for (var c = 0; c < panels.length; c++) {
        var clip = panels[c].querySelector("[data-folio-clip]");
        if (!clip) continue;
        if (c === safeIdx && options.play !== false) {
          if (clip.preload === "none") clip.preload = "auto";
          var playing = clip.play();
          if (playing && playing.catch) playing.catch(function () {});
        } else {
          clip.pause();
        }
      }

      if (counterEl) {
        var tabLabel = (tabs[safeIdx].textContent || "").replace(/\s+/g, " ").trim();
        counterEl.textContent = tabLabel + " (" + (safeIdx + 1) + " of " + panels.length + ")";
      }

      if (options.save !== false) {
        try {
          window.localStorage.setItem(readerKey, String(safeIdx));
        } catch (err) {
          /* localStorage may be unavailable */
        }
      }

      if (options.updateHash) {
        var id = panels[safeIdx].getAttribute("data-folio-slug");
        if (id && window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#" + id);
        }
      }

      if (options.scrollIntoView) {
        reader.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        activateFolio(index, { animate: true, updateHash: true });
      });

      tab.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          var next = (index + 1) % tabs.length;
          activateFolio(next, { animate: true, updateHash: true });
          tabs[next].focus();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          var prev = (index - 1 + tabs.length) % tabs.length;
          activateFolio(prev, { animate: true, updateHash: true });
          tabs[prev].focus();
        }
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        activateFolio(currentIndex - 1, { animate: true, updateHash: true });
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        activateFolio(currentIndex + 1, { animate: true, updateHash: true });
      });
    }

    // Allow jump triggers anywhere on the page (frontispiece or register)
    var jumpBtns = document.querySelectorAll("[data-folio-jump]");
    for (var j = 0; j < jumpBtns.length; j++) {
      jumpBtns[j].addEventListener("click", function (e) {
        var targetSlug = this.getAttribute("data-folio-jump");
        for (var k = 0; k < panels.length; k++) {
          if (panels[k].getAttribute("data-folio-slug") === targetSlug) {
            e.preventDefault();
            activateFolio(k, { animate: true, updateHash: true, scrollIntoView: true });
            break;
          }
        }
      });
    }

    // Bracket keyboard navigation when not typing in an input
    if (isMainReader) document.addEventListener("keydown", function (e) {
      var tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (tocBackdrop && tocBackdrop.getAttribute("data-open") === "true") return;
      if (e.key === "]") {
        activateFolio(currentIndex + 1, { animate: true, updateHash: true });
      } else if (e.key === "[") {
        activateFolio(currentIndex - 1, { animate: true, updateHash: true });
      }
    });

    // Initial folio from URL hash or saved ribbon bookmark
    var initialIdx = 0;
    var hash = (window.location.hash || "").replace(/^#/, "");
    var hashMatched = false;
    if (hash) {
      for (var h = 0; h < panels.length; h++) {
        if (panels[h].getAttribute("data-folio-slug") === hash) {
          initialIdx = h;
          hashMatched = true;
          break;
        }
      }
    }
    if (!hashMatched) {
      try {
        var saved = window.localStorage.getItem(readerKey);
        if (saved !== null) {
          var parsed = parseInt(saved, 10);
          if (!isNaN(parsed) && parsed >= 0 && parsed < panels.length) {
            initialIdx = parsed;
          }
        }
      } catch (err) {
        /* ignore */
      }
    }
    activateFolio(initialIdx, { animate: false, save: false, play: isMainReader || hashMatched });

    window.addEventListener("hashchange", function () {
      var nextHash = (window.location.hash || "").replace(/^#/, "");
      if (!nextHash) return;
      for (var h = 0; h < panels.length; h++) {
        if (panels[h].getAttribute("data-folio-slug") === nextHash) {
          activateFolio(h, { animate: true, save: true, scrollIntoView: true });
          closeToc();
          break;
        }
      }
    });

    // Lower readers start their clip only once they scroll into view
    if (!isMainReader && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var active = panels[currentIndex] && panels[currentIndex].querySelector("[data-folio-clip]");
          if (!active) return;
          if (entry.isIntersecting) {
            if (active.preload === "none") active.preload = "auto";
            var pl = active.play();
            if (pl && pl.catch) pl.catch(function () {});
          } else {
            active.pause();
          }
        });
      }, { threshold: 0.25 }).observe(reader);
    }
  });

  // --------------------------------------------------------------------------
  // 5. Interactive Marginalia / Scholia Callouts
  // --------------------------------------------------------------------------
  var noteRefs = document.querySelectorAll("[data-note-target]");
  for (var n = 0; n < noteRefs.length; n++) {
    noteRefs[n].addEventListener("click", function () {
      var targetId = this.getAttribute("data-note-target");
      var noteEl = document.getElementById(targetId);
      if (!noteEl) return;

      var alreadyLit = noteEl.classList.contains("scholia-note--lit");
      var scope = noteEl.closest(".folio-frame") || document;
      var allLit = scope.querySelectorAll(".scholia-note--lit");
      for (var a = 0; a < allLit.length; a++) {
        allLit[a].classList.remove("scholia-note--lit");
      }
      var allRefs = scope.querySelectorAll("[data-note-target]");
      for (var r = 0; r < allRefs.length; r++) {
        allRefs[r].setAttribute("aria-expanded", "false");
      }

      if (!alreadyLit) {
        noteEl.classList.add("scholia-note--lit");
        this.setAttribute("aria-expanded", "true");
        if (window.innerWidth <= 880) {
          noteEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    });
  }

  // --------------------------------------------------------------------------
  // 6. Assembled studio correspondence links (if present)
  // --------------------------------------------------------------------------
  var addr = ["burntthumbworks", "gmail.com"].join("@");
  var mailEls = document.querySelectorAll("[data-email]");
  for (var m = 0; m < mailEls.length; m++) {
    var el = mailEls[m];
    var subj = el.getAttribute("data-subject") || "Studio correspondence — Burnt Thumb Works";
    el.setAttribute("href", "mailto:" + addr + "?subject=" + encodeURIComponent(subj));
    if (el.hasAttribute("data-email-label")) {
      el.textContent = addr;
    }
  }

  // --------------------------------------------------------------------------
  // 7. Automated Project Ledger & Media Hydration (/data/projects.json)
  //    Reads static local JSON synced by GitHub Actions (zero external calls).
  // --------------------------------------------------------------------------
  var hasSyncTargets = document.querySelector(
    "[data-project-stage], [data-project-stage-detail], [data-project-updated], [data-project-note], [data-project-slice-link], [data-project-video], [data-project-updates]"
  );

  if (hasSyncTargets && typeof window.fetch === "function") {
    window.fetch("/data/projects.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (ledger) {
        if (!ledger || !ledger.projects) return;
        var projects = ledger.projects;

        // Hydrate stage labels
        var stageNodes = document.querySelectorAll("[data-project-stage]");
        for (var s = 0; s < stageNodes.length; s++) {
          var slugS = stageNodes[s].getAttribute("data-project-stage");
          if (projects[slugS] && projects[slugS].stage) {
            stageNodes[s].textContent = projects[slugS].stage;
          }
        }

        // Hydrate detailed stage ledger rows
        var detailNodes = document.querySelectorAll("[data-project-stage-detail]");
        for (var d = 0; d < detailNodes.length; d++) {
          var slugD = detailNodes[d].getAttribute("data-project-stage-detail");
          if (projects[slugD] && projects[slugD].stageDetail) {
            detailNodes[d].textContent = projects[slugD].stageDetail;
          }
        }

        // Hydrate last-updated dates
        var dateNodes = document.querySelectorAll("[data-project-updated]");
        for (var dt = 0; dt < dateNodes.length; dt++) {
          var slugDt = dateNodes[dt].getAttribute("data-project-updated");
          if (projects[slugDt] && projects[slugDt].updatedAt) {
            dateNodes[dt].textContent = projects[slugDt].updatedAt;
          }
        }

        // Hydrate latest note text
        var noteNodes = document.querySelectorAll("[data-project-note]");
        for (var nt = 0; nt < noteNodes.length; nt++) {
          var slugNt = noteNodes[nt].getAttribute("data-project-note");
          if (projects[slugNt] && projects[slugNt].latestNote) {
            noteNodes[nt].textContent = projects[slugNt].latestNote;
          }
        }

        // Hydrate allowed live slice / demo links (respecting no-free-software policy)
        var sliceLinks = document.querySelectorAll("[data-project-slice-link]");
        for (var sl = 0; sl < sliceLinks.length; sl++) {
          var link = sliceLinks[sl];
          var slugSl = link.getAttribute("data-project-slice-link");
          var projSl = projects[slugSl];
          if (!projSl) continue;

          if (!projSl.liveSliceUrl || projSl.distribution === "video-preview") {
            link.hidden = true;
            continue;
          }

          link.hidden = false;
          link.setAttribute("href", projSl.liveSliceUrl);
          if (/^https:\/\//i.test(projSl.liveSliceUrl)) {
            link.setAttribute("target", "_blank");
            link.setAttribute("rel", "noopener");
          }
          if (projSl.liveSliceLabel && link.getAttribute("data-sync-label") !== "keep") {
            link.textContent = projSl.liveSliceLabel;
          }
        }

        // Hydrate engraved Video Preview plates when an .mp4/.webm has been synced
        var videoHosts = document.querySelectorAll("[data-project-video]");
        for (var v = 0; v < videoHosts.length; v++) {
          var host = videoHosts[v];
          var slugV = host.getAttribute("data-project-video");
          var projV = projects[slugV];
          if (!projV || !projV.videoPreview) continue;

          var vp = projV.videoPreview;
          var capEl = host.querySelector("[data-video-caption]");
          if (capEl && vp.caption) {
            capEl.textContent = vp.caption;
          }

          if (vp.available && vp.src) {
            var stageEl = host.querySelector(".preview-plate__stage");
            if (stageEl) {
              while (stageEl.firstChild) stageEl.removeChild(stageEl.firstChild);
              var video = document.createElement("video");
              video.className = "preview-plate__video";
              video.controls = true;
              video.playsInline = true;
              video.preload = "metadata";
              if (vp.poster) video.poster = vp.poster;
              var source = document.createElement("source");
              source.src = vp.src;
              source.type = /\.webm$/i.test(vp.src) ? "video/webm" : "video/mp4";
              video.appendChild(source);
              stageEl.appendChild(video);
            }
          }
        }

        // Hydrate Recent Developments chronicle lists safely via DOM nodes
        var updateLists = document.querySelectorAll("[data-project-updates]");
        for (var u = 0; u < updateLists.length; u++) {
          var list = updateLists[u];
          var slugU = list.getAttribute("data-project-updates");
          var projU = projects[slugU];
          if (!projU || !Array.isArray(projU.recentUpdates) || projU.recentUpdates.length === 0) continue;

          while (list.firstChild) list.removeChild(list.firstChild);
          for (var idx = 0; idx < projU.recentUpdates.length; idx++) {
            var entry = projU.recentUpdates[idx];
            var li = document.createElement("li");
            li.className = "dev-chronicle__item";

            var dateSpan = document.createElement("span");
            dateSpan.className = "dev-chronicle__date";
            dateSpan.textContent = entry.date || "";

            var textP = document.createElement("p");
            textP.className = "dev-chronicle__text";
            textP.textContent = entry.summary || "";

            li.appendChild(dateSpan);
            li.appendChild(textP);
            list.appendChild(li);
          }
        }
      })
      .catch(function () {
        /* Static HTML fallback remains intact */
      });
  }
})();

/* Greenthumb Abbey: copy a Steam Workshop ID to the clipboard. */
(function () {
  "use strict";
  document.querySelectorAll("[data-copy-id]").forEach(function (btn) {
    var origLabel = btn.textContent;
    var timer = null;
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-copy-id");
      var done = function () {
        if (timer) window.clearTimeout(timer);
        btn.textContent = "Copied #" + id;
        btn.classList.add("is-copied");
        timer = window.setTimeout(function () {
          btn.textContent = origLabel;
          btn.classList.remove("is-copied");
          timer = null;
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(id).then(done, done);
      } else {
        var area = document.createElement("textarea");
        area.value = id; area.style.position = "fixed"; area.style.opacity = "0";
        document.body.appendChild(area); area.select();
        try { document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(area); done();
      }
    });
  });
})();
