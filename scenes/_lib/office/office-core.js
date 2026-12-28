/**
 * PRO-Shorts-Studio — Office Director Core (scenes/_lib/office/office-core.js)
 *
 * Unifies:
 * 1. Deterministic Virtual Camera Zoom/Pan (`focusPoint` / `cameraRig`)
 * 2. Authentic Excel Cross / Arrow Cursor + Yellow Click Ring
 * 3. Safe-Zone Instruction Step Banner (stays rock-solid outside camera zoom!)
 * 4. AUTOMATIC VISUAL-SYNCED SFX REGISTRY (`window.__sfx` -> exported by `render.mjs` -> loaded by `finish.mjs`)
 *
 * Rules: 100% deterministic pure function of `t` (no rAF, no Math.random, no CSS @keyframes).
 */
(function initOfficeDirector(global) {
  'use strict';

  function getEngine() {
    if (!global.StudioEngine) {
      throw new Error('OfficeDirector requires scenes/_lib/engine.js to be loaded first.');
    }
    return global.StudioEngine;
  }

  const SAFE_ZONE = {
    xMin: 70,
    xMax: 930, // Strictly clear of FB Reels right-side action buttons (x > 930)
    yMin: 250,
    yMax: 1660, // Calibrated on real FB Reels Android app SS (v0.6.13: profile+caption starts y~1680)
    targetX: 490, // Safe camera focus center slightly left of 540
    targetY: 820,
  };

  /**
   * Computes camera translation (x, y) so canvas point (focusX, focusY)
   * appears cleanly at safe viewport center (targetX, targetY) at a given `scale`.
   */
  function computeFocusCamera(focusX, focusY, scale = 1.85, targetX = SAFE_ZONE.targetX, targetY = SAFE_ZONE.targetY) {
    const rawX = targetX - focusX * scale;
    const rawY = targetY - focusY * scale;
    // Clamp so Full-Screen canvas never exposes blank borders outside 1080x1920
    const minX = 1080 - 1080 * scale;
    const minY = 1920 - 1920 * scale;
    const x = Math.max(minX, Math.min(0, rawX));
    const y = Math.max(minY, Math.min(0, rawY));
    return { x, y, scale };
  }

  /**
   * Deterministic seeded PRNG (Mulberry32) — zero Math.random()!
   */
  function createPrng(seed = 1337) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Deterministic bulk dummy data generator (`PT. ONE PIECE INDONESIA`)
   * so VO claims ("ratusan baris", "200 data") match actual rendered rows & row numbers.
   */
  function generateRows(count = 150, { seed = 2026, factory = null } = {}) {
    const rand = createPrng(seed);
    const customers = [
      'CV. Grand Line Jaya',
      'UD. Alabasta Makmur',
      'PT. Wano Sejahtera',
      'Toko Water Seven',
      'CV. Dressrosa Sentosa',
      'PT. Egghead Teknologi',
      'UD. East Blue Mandiri',
      'CV. Skypiea Niaga',
    ];
    const staffs = [
      'Monkey D. Luffy',
      'Nami',
      'Roronoa Zoro',
      'Vinsmoke Sanji',
      'Usopp',
      'Nico Robin',
      'Franky',
      'Tony Chopper',
    ];
    const areas = ['EBL', 'GRL', 'ALB', 'WNO', 'W7N'];
    const statuses = ['Lunas', 'Proses', 'Pending'];
    const rows = [];
    for (let i = 0; i < count; i++) {
      const rowNum = i + 1;
      if (typeof factory === 'function') {
        rows.push(factory(rowNum, rand));
        continue;
      }
      const area = areas[Math.floor(rand() * areas.length)];
      const customer = customers[Math.floor(rand() * customers.length)];
      const staff = staffs[Math.floor(rand() * staffs.length)];
      const status = statuses[Math.floor(rand() * statuses.length)];
      const nominal = (Math.floor(rand() * 48) + 2) * 250000;
      rows.push({
        rowNum,
        id: `INV-${String(rowNum).padStart(3, '0')}/${area}`,
        customer,
        staff,
        area,
        status,
        nominal,
      });
    }
    return rows;
  }

  /**
   * Deterministic bulk-data scroll curve (v0.6.5):
   * Fast in the middle, decelerates smoothly at the end, and freezes rock-solid
   * outside [start, end] or during important instructions [freezeStart, freezeEnd].
   */
  function scrollShowcase(t, {
    start = 0,
    end = 3.0,
    startRow = 1,
    endRow = 150,
    totalRows = null,
    rowHeight = 52,
    freezeStart = null,
    freezeEnd = null,
  } = {}) {
    const total = totalRows != null ? totalRows : Math.max(startRow, endRow);
    const dur = Math.max(0.001, end - start);
    let raw = Math.max(0, Math.min(1, (t - start) / dur));

    // Freeze at current position during critical instruction window if specified
    let isFrozen = t < start || t >= end;
    if (freezeStart != null && freezeEnd != null && freezeEnd > freezeStart) {
      if (t >= freezeStart && t <= freezeEnd) {
        raw = Math.max(0, Math.min(1, (freezeStart - start) / dur));
        isFrozen = true;
      } else if (t > freezeEnd && t < end) {
        const activeDur = Math.max(0.001, dur - (freezeEnd - freezeStart));
        raw = Math.max(0, Math.min(1, ((t - start) - (freezeEnd - freezeStart)) / activeDur));
      }
    }

    // Asymmetric S-curve: clear start -> fast middle -> gentle slow landing at end
    let eased;
    if (raw < 0.18) {
      const k = raw / 0.18;
      eased = 0.08 * (k * k);
    } else if (raw < 0.72) {
      const k = (raw - 0.18) / 0.54;
      eased = 0.08 + 0.76 * k;
    } else {
      const k = (raw - 0.72) / 0.28;
      eased = 0.84 + 0.16 * (1 - Math.pow(1 - k, 3));
    }

    const exactRow = startRow + (endRow - startRow) * eased;
    const currentRow = Math.round(exactRow);
    const offsetPx = (exactRow - 1) * rowHeight;

    return {
      progress: eased,
      currentRow,
      totalRows: total,
      offsetPx,
      isScrolling: !isFrozen && raw > 0 && raw < 1,
      isFrozen,
    };
  }

  const CURSOR_SVGS = {
    cross: `<svg viewBox="0 0 44 44" width="44" height="44" xmlns="http://www.w3.org/2000/svg"><path d="M17 4 H27 V17 H40 V27 H27 V40 H17 V27 H4 V17 H17 Z" fill="#FFFFFF" stroke="#1B1A19" stroke-width="3.2" stroke-linejoin="round" /></svg>`,
    arrow: `<svg viewBox="0 0 44 44" width="44" height="44" xmlns="http://www.w3.org/2000/svg"><path d="M10 6 L10 34 L17.5 27 L23 38 L28 35.5 L22.5 24.5 L33 24.5 Z" fill="#FFFFFF" stroke="#1B1A19" stroke-width="3" stroke-linejoin="round" /></svg>`,
  };

  const BANNER_THEMES = [
    'clean-white-accent',
    'amber-bold-card',
    'dark-slate-neon',
    'word-ribbon-glass',
    'emerald-pro',
    'coral-studio',
    'classic-navy',
  ];

  function pickBannerTheme(seed = 0) {
    const pool = BANNER_THEMES.slice(0, 6);
    const idx = Math.abs(Math.floor(Number(seed) || 0)) % pool.length;
    return pool[idx];
  }

  function createDirector({
    duration = 26.0,
    defaultCursorMode = 'cross',
    autoArrowAboveY = 272, // Auto-switch to Arrow pointer when cursor enters Office Ribbon/Menus!
    bannerTheme = '',      // Optional: 'clean-white-accent' | 'amber-bold-card' | ...
    bannerShape = '',      // Optional: 'split-duo' | 'bevel-cut' | 'pointer-up' | 'stacked-3d' | 'floating-chip' | 'bracket-hud' | 'pill'
    cameraEl = '#office-camera',
    cursorEl = '#office-cursor',
    clickRingEl = '#office-click-ring',
    bannerBoxEl = '#office-banner-box',
    bannerTextEl = '#office-banner-text',
  } = {}) {
    const E = getEngine();
    const resolveEl = (ref) => (typeof ref === 'string' ? document.querySelector(ref) : ref);

    const elCam = resolveEl(cameraEl);
    const elCur = resolveEl(cursorEl);
    const elRing = resolveEl(clickRingEl);
    const elBannerBox = resolveEl(bannerBoxEl);
    const elBannerText = resolveEl(bannerTextEl);
    let elRowCounter = document.getElementById('office-row-counter');

    let urlBannerTheme = '';
    let urlBannerShape = '';
    try {
      if (typeof window !== 'undefined' && window.location && window.location.search) {
        const qs = new URLSearchParams(window.location.search);
        urlBannerTheme = qs.get('bannerTheme') || '';
        urlBannerShape = qs.get('bannerShape') || '';
      }
    } catch {
      // ignore invalid URL search
    }
    const resolvedTheme = String(urlBannerTheme || global.__bannerThemeOverride || bannerTheme || '').trim();
    const resolvedShape = String(urlBannerShape || global.__bannerShapeOverride || bannerShape || '').trim();
    if (elBannerBox && resolvedTheme && resolvedTheme !== 'classic-navy') {
      elBannerBox.classList.add(`banner-theme-${resolvedTheme}`);
    }
    if (elBannerBox && resolvedShape && resolvedShape !== 'default-card') {
      elBannerBox.classList.add(`banner-shape-${resolvedShape}`);
    }
    let elBannerBadge = elBannerBox ? elBannerBox.querySelector('.wn-banner-badge') : null;
    let elBannerChip = elBannerBox ? elBannerBox.querySelector('.wn-banner-chip') : null;
    if (elBannerBox && !elBannerChip) {
      elBannerChip = document.createElement('div');
      elBannerChip.className = 'wn-banner-chip';
      elBannerChip.textContent = 'TIPS OFFICE';
      elBannerBox.insertBefore(elBannerChip, elBannerBox.firstChild);
    }
    if (elBannerBox && !elBannerBadge) {
      elBannerBadge = document.createElement('div');
      elBannerBadge.className = 'wn-banner-badge';
      elBannerBadge.innerHTML = '<span>TIP</span><b>★</b>';
      elBannerBox.insertBefore(elBannerBadge, elBannerText);
    }

    const camKeyframes = [];
    const cursorSegments = []; // { start, end, fromX, fromY, toX, toY }
    const cursorModeRanges = []; // { start, end, mode: 'cross' | 'arrow' }
    const clickPulses = [];    // { at, x, y, color, dur }
    const banners = [];        // { start, end, html }
    const sfxCues = [];        // { time, name, vol }
    let lastBannerHtml = null;
    let lastCursorMode = null;
    let lastRowCounterText = null;

    function ensureRowCounterEl() {
      if (elRowCounter) return elRowCounter;
      const stage = document.getElementById('office-stage') || document.body;
      const el = document.createElement('div');
      el.id = 'office-row-counter';
      el.className = 'office-row-counter';
      el.setAttribute('data-qa-ignore', '1');
      el.innerHTML = '<span class="rc-dot"></span><span class="rc-text"></span>';
      stage.appendChild(el);
      elRowCounter = el;
      return elRowCounter;
    }

    /**
     * Updates the Safe-Zone Row Counter badge (outside camera zoom).
     */
    function setRowCounter({
      visible = true,
      current = 1,
      total = 100,
      label = 'Baris',
      done = false,
      customText = null,
    } = {}) {
      const el = ensureRowCounterEl();
      el.style.opacity = visible ? '1' : '0';
      el.classList.toggle('done', Boolean(done));
      const text = customText != null ? String(customText) : `${label} ${current} / ${total}`;
      if (lastRowCounterText !== text) {
        const span = el.querySelector('.rc-text');
        if (span) span.textContent = text;
        lastRowCounterText = text;
      }
    }

    function addCursorMode(start, end, mode = 'arrow') {
      cursorModeRanges.push({ start: Number(start), end: Number(end), mode: mode === 'arrow' ? 'arrow' : 'cross' });
    }

    function addSfx(time, name, vol = 0.45) {
      if (!name) return;
      sfxCues.push({
        time: Number(Math.max(0, time).toFixed(3)),
        name: String(name),
        vol: Number(vol),
      });
    }

    function addCamera(t, { x = 0, y = 0, scale = 1.0 } = {}) {
      camKeyframes.push({ t: Number(t), x, y, scale });
    }

    function addCameraReset(t) {
      camKeyframes.push({ t: Number(t), x: 0, y: 0, scale: 1.0 });
    }

    function addCameraFocus(t, focusX, focusY, scale = 1.80, targetX = SAFE_ZONE.targetX, targetY = SAFE_ZONE.targetY) {
      const f = computeFocusCamera(focusX, focusY, scale, targetX, targetY);
      camKeyframes.push({ t: Number(t), x: f.x, y: f.y, scale: f.scale });
    }

    function addBanner(start, end, html) {
      banners.push({ start: Number(start), end: Number(end), html: String(html) });
    }

    function addCursorMove(start, end, fromX, fromY, toX, toY) {
      cursorSegments.push({
        start: Number(start),
        end: Number(end),
        fromX: Number(fromX),
        fromY: Number(fromY),
        toX: Number(toX),
        toY: Number(toY),
      });
    }

    /**
     * Registers a visual click ripple AND an exact visual-synced REAL studio click SFX!
     */
    function addClick(at, x, y, { sfx = 'real/mouse-click', vol = 0.55, color = '#FACC15', dur = 0.72 } = {}) {
      clickPulses.push({ at: Number(at), x: Number(x), y: Number(y), color, dur: Number(dur) });
      if (sfx) addSfx(at, sfx, vol);
    }

    /**
     * v0.6.5 Anti-Drop Helper (detik 3–6):
     * Zooms strongly onto the click target BEFORE click lands, holds the zoomed frame
     * for `hold` seconds (0.9–1.0s for critical clicks, 0.5–0.6s for secondary),
     * displays a high-visibility yellow click ring, and fires synced real mouse-click SFX.
     */
    function addClickZoomHold(at, x, y, {
      scale = 1.85,
      hold = 0.95,
      targetX = SAFE_ZONE.targetX,
      targetY = SAFE_ZONE.targetY,
      sfx = 'real/mouse-click',
      vol = 0.85,
      color = '#FACC15',
      ringDur = 0.78,
      fromX = null,
      fromY = null,
      moveDur = 0.28,
      resetAfter = false,
      resetDur = 0.26,
    } = {}) {
      const clickAt = Number(at);
      if (fromX != null && fromY != null) {
        addCursorMove(Math.max(0, clickAt - moveDur), clickAt, fromX, fromY, x, y);
      }
      // Arrive at strong zoom slightly before click lands, then hold rock-solid
      addCameraFocus(Math.max(0, clickAt - 0.04), x, y, scale, targetX, targetY);
      addCameraFocus(clickAt + hold, x, y, scale, targetX, targetY);
      if (resetAfter) {
        addCameraReset(clickAt + hold + resetDur);
      }
      addClick(clickAt, x, y, { sfx, vol, color, dur: ringDur });
    }

    /**
     * Registers rhythmic REAL mechanical keyboard typing SFX synced directly to a visual typing window [start..end].
     */
    function addTypingSfx(start, end, { step = 0.22, sfx = 'real/key-press', vol = 0.42 } = {}) {
      const s = Number(start);
      const e = Number(end);
      if (e <= s) return;
      for (let t = s; t < e - 0.06; t += step) {
        addSfx(t, sfx, vol);
      }
    }

    function addKeyPress(at, { sfx = 'real/key-press', vol = 0.55 } = {}) {
      addSfx(at, sfx, vol);
    }

    function addDragSfx(at, { sfx = 'real/page-swipe', vol = 0.36 } = {}) {
      addSfx(at, sfx, vol);
    }

    function addSuccessSfx(at, { sfx = 'real/soft-confirm', vol = 0.45 } = {}) {
      addSfx(at, sfx, vol);
    }

    /**
     * Sorts & registers all auto-generated visual SFX cues to `window.__sfx`
     * so `render.mjs` automatically exports `<video>.sfx.json` for `finish.mjs`.
     */
    function commitSfx() {
      camKeyframes.sort((a, b) => a.t - b.t);
      cursorSegments.sort((a, b) => a.start - b.start);
      sfxCues.sort((a, b) => a.time - b.time);
      // Deduplicate identical cues within 30ms
      const dedup = [];
      for (const c of sfxCues) {
        const prev = dedup[dedup.length - 1];
        if (prev && prev.name === c.name && Math.abs(prev.time - c.time) < 0.03) continue;
        dedup.push(c);
      }
      E.defineSfx(dedup);
      return dedup;
    }

    function update(t) {
      // 1. Virtual Camera Rig
      if (elCam && camKeyframes.length > 0) {
        const cam = E.cameraRig(t, camKeyframes);
        elCam.style.transform = cam.css;
      }

      // 2. Cursor Position
      if (elCur && cursorSegments.length > 0) {
        let cx = cursorSegments[0].fromX;
        let cy = cursorSegments[0].fromY;
        let visible = t >= cursorSegments[0].start - 0.1;

        for (const seg of cursorSegments) {
          if (t >= seg.start && t <= seg.end) {
            const p = E.easeInOutCubic(E.prog(t, seg.start, seg.end));
            cx = E.lerp(seg.fromX, seg.toX, p);
            cy = E.lerp(seg.fromY, seg.toY, p);
            visible = true;
            break;
          } else if (t > seg.end) {
            cx = seg.toX;
            cy = seg.toY;
            visible = true;
          }
        }
        elCur.style.opacity = visible ? '1' : '0';
        elCur.style.left = `${cx.toFixed(1)}px`;
        elCur.style.top = `${cy.toFixed(1)}px`;

        // Authentic Office Cursor Switching: Cross inside Excel grid <-> Arrow on Ribbon/Menus/Dialogs!
        let mode = defaultCursorMode;
        if (autoArrowAboveY > 0 && cy < autoArrowAboveY) {
          mode = 'arrow';
        }
        for (const r of cursorModeRanges) {
          if (t >= r.start && t < r.end) {
            mode = r.mode;
            break;
          }
        }
        if (lastCursorMode !== mode) {
          elCur.innerHTML = CURSOR_SVGS[mode];
          // Arrow tip is near (10, 6) inside 44x44 SVG; Cross center is (22, 22)
          elCur.style.marginLeft = mode === 'arrow' ? '-10px' : '-22px';
          elCur.style.marginTop = mode === 'arrow' ? '-6px' : '-22px';
          lastCursorMode = mode;
        }
      }

      // 3. Click Highlight Ring (customizable dur, default 0.72s for high-clarity hold)
      if (elRing) {
        let ringActive = null;
        for (const cp of clickPulses) {
          const d = cp.dur || 0.72;
          if (t >= cp.at && t <= cp.at + d) {
            ringActive = cp;
            break;
          }
        }
        if (ringActive) {
          const d = ringActive.dur || 0.72;
          const p = E.prog(t, ringActive.at, ringActive.at + d);
          const sc = E.lerp(0.68, 1.32, E.easeOutCubic(Math.min(1, p * 1.45)));
          const op = p < 0.16 ? E.prog(p, 0, 0.16) : (p < 0.72 ? 1.0 : 1 - E.prog(p, 0.72, 1));
          elRing.style.left = `${ringActive.x.toFixed(1)}px`;
          elRing.style.top = `${ringActive.y.toFixed(1)}px`;
          elRing.style.borderColor = ringActive.color;
          elRing.style.opacity = op.toFixed(3);
          elRing.style.transform = `scale(${sc.toFixed(3)})`;
        } else {
          elRing.style.opacity = '0';
        }
      }

      // 4. Instruction Step Banner (outside camera zoom!)
      if (elBannerBox && elBannerText) {
        let activeBanner = null;
        for (const b of banners) {
          if (t >= b.start && t < b.end) {
            activeBanner = b;
            break;
          }
        }
        if (activeBanner) {
          const pIn = E.easeOutCubic(E.prog(t, activeBanner.start, activeBanner.start + 0.22));
          const pOut = 1 - E.prog(t, activeBanner.end - 0.16, activeBanner.end);
          const op = Math.min(pIn, pOut);
          const ty = E.lerp(18, 0, pIn);
          elBannerBox.style.opacity = op.toFixed(3);
          elBannerBox.style.transform = `translateY(${ty.toFixed(1)}px)`;
          if (lastBannerHtml !== activeBanner.html) {
            elBannerText.innerHTML = activeBanner.html;
            const plain = String(activeBanner.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            const numM = plain.match(/^(\d{1,2})\.\s+/);
            let meta = { tag: 'TIP OFFICE', num: '★', chip: 'TIPS OFFICE' };
            if (numM) {
              const n = numM[1].padStart(2, '0');
              meta = { tag: 'LANGKAH', num: n, chip: `LANGKAH ${n}` };
            } else if (/^masalah\b/i.test(plain)) meta = { tag: 'MASALAH', num: '✕', chip: 'MASALAH UTAMA' };
            else if (/^stop\b|bubar|gagal/i.test(plain)) meta = { tag: 'STOP', num: '!', chip: 'STOP MANUAL' };
            else if (/^live\s*proof\b/i.test(plain)) meta = { tag: 'LIVE', num: '✓', chip: 'LIVE PROOF' };
            else if (/^hasil\b|selesai|rapi|bersih/i.test(plain)) meta = { tag: 'HASIL', num: '✓', chip: 'HASIL RAPI' };
            if (elBannerBadge) elBannerBadge.innerHTML = `<span>${meta.tag}</span><b>${meta.num}</b>`;
            if (elBannerChip) elBannerChip.textContent = meta.chip;
            lastBannerHtml = activeBanner.html;
          }
        } else {
          elBannerBox.style.opacity = '0';
        }
      }
    }

    return {
      duration,
      addSfx,
      addCamera,
      addCameraReset,
      addCameraFocus,
      addClickZoomHold,
      setRowCounter,
      addBanner,
      addCursorMove,
      addCursorMode,
      addClick,
      addTypingSfx,
      addKeyPress,
      addDragSfx,
      addSuccessSfx,
      commitSfx,
      update,
    };
  }

  global.OfficeDirector = {
    createDirector,
    computeFocusCamera,
    scrollShowcase,
    generateRows,
    createPrng,
    pickBannerTheme,
    BANNER_THEMES,
    SAFE_ZONE,
  };
})(window);
