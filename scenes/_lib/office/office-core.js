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

  /**
   * Computes camera translation (x, y) so canvas point (focusX, focusY)
   * appears cleanly at viewport center (targetX, targetY) at a given `scale`.
   */
  function computeFocusCamera(focusX, focusY, scale = 1.45, targetX = 540, targetY = 760) {
    const rawX = targetX - focusX * scale;
    const rawY = targetY - focusY * scale;
    // Clamp so Full-Screen canvas never exposes blank borders outside 1080x1920
    const minX = 1080 - 1080 * scale;
    const minY = 1920 - 1920 * scale;
    const x = Math.max(minX, Math.min(0, rawX));
    const y = Math.max(minY, Math.min(0, rawY));
    return { x, y, scale };
  }

  const CURSOR_SVGS = {
    cross: `<svg viewBox="0 0 44 44" width="44" height="44" xmlns="http://www.w3.org/2000/svg"><path d="M17 4 H27 V17 H40 V27 H27 V40 H17 V27 H4 V17 H17 Z" fill="#FFFFFF" stroke="#1B1A19" stroke-width="3.2" stroke-linejoin="round" /></svg>`,
    arrow: `<svg viewBox="0 0 44 44" width="44" height="44" xmlns="http://www.w3.org/2000/svg"><path d="M10 6 L10 34 L17.5 27 L23 38 L28 35.5 L22.5 24.5 L33 24.5 Z" fill="#FFFFFF" stroke="#1B1A19" stroke-width="3" stroke-linejoin="round" /></svg>`,
  };

  function createDirector({
    duration = 26.0,
    defaultCursorMode = 'cross',
    autoArrowAboveY = 272, // Auto-switch to Arrow pointer when cursor enters Office Ribbon/Menus!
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

    const camKeyframes = [];
    const cursorSegments = []; // { start, end, fromX, fromY, toX, toY }
    const cursorModeRanges = []; // { start, end, mode: 'cross' | 'arrow' }
    const clickPulses = [];    // { at, x, y, color }
    const banners = [];        // { start, end, html }
    const sfxCues = [];        // { time, name, vol }
    let lastBannerHtml = null;
    let lastCursorMode = null;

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

    function addCameraFocus(t, focusX, focusY, scale = 1.45, targetX = 540, targetY = 760) {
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
    function addClick(at, x, y, { sfx = 'real/mouse-click', vol = 0.55, color = '#FACC15' } = {}) {
      clickPulses.push({ at: Number(at), x: Number(x), y: Number(y), color });
      if (sfx) addSfx(at, sfx, vol);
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

      // 3. Click Highlight Ring (0.42s burst)
      if (elRing) {
        let ringActive = null;
        for (const cp of clickPulses) {
          if (t >= cp.at && t <= cp.at + 0.44) {
            ringActive = cp;
            break;
          }
        }
        if (ringActive) {
          const p = E.prog(t, ringActive.at, ringActive.at + 0.44);
          const sc = E.lerp(0.65, 1.35, E.easeOutCubic(p));
          const op = p < 0.25 ? E.prog(p, 0, 0.25) : 1 - E.prog(p, 0.25, 1);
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
  };
})(window);
