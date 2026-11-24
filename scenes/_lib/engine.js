/**
 * PRO-Shorts-Studio — Deterministic Animation Engine (scenes/_lib/engine.js)
 *
 * Rules (production-spec.md §4):
 * - No CSS @keyframes, no requestAnimationFrame, no Math.random(), no Date.now().
 * - Every frame state is a pure function of time `t` (seconds).
 *
 * Usage in standalone HTML scenes:
 *   <script src="_lib/engine.js"></script>
 *   <script>
 *     const { clamp, lerp, prog, easeOutCubic, seq, countTo, typewriter } = window.StudioEngine;
 *   </script>
 */
(function initStudioEngine(global) {
  'use strict';

  // --- Core Math ---
  function clamp(v, min = 0, max = 1) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function prog(t, start, end) {
    if (end <= start) return t >= start ? 1 : 0;
    return clamp((t - start) / (end - start), 0, 1);
  }

  // --- Easing Functions ---
  function easeLinear(x) {
    return clamp(x);
  }

  function easeInCubic(x) {
    const c = clamp(x);
    return c * c * c;
  }

  function easeOutCubic(x) {
    const c = clamp(x);
    return 1 - Math.pow(1 - c, 3);
  }

  function easeInOutCubic(x) {
    const c = clamp(x);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }

  function easeOutQuart(x) {
    const c = clamp(x);
    return 1 - Math.pow(1 - c, 4);
  }

  function easeOutExpo(x) {
    const c = clamp(x);
    return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
  }

  function easeOutBack(x, overshoot = 1.70158) {
    const c = clamp(x);
    const c3 = overshoot + 1;
    return 1 + c3 * Math.pow(c - 1, 3) + overshoot * Math.pow(c - 1, 2);
  }

  /** Smooth 0 -> 1 -> 0 sine pulse across [start, end] */
  function pulse(t, start, end) {
    if (t < start || t > end) return 0;
    return Math.sin(prog(t, start, end) * Math.PI);
  }

  // --- v2 Physics, Camera Rig, SVG Draw & Particles (0-dependency deterministic) ---
  /**
   * Analytical damped harmonic spring from 0 -> 1 starting at `start` (seconds).
   */
  function spring(t, start = 0, { stiffness = 180, damping = 16, mass = 1 } = {}) {
    const dt = t - start;
    if (dt <= 0) return 0;
    const w0 = Math.sqrt(stiffness / Math.max(0.01, mass));
    const zeta = damping / (2 * Math.sqrt(stiffness * Math.max(0.01, mass)));
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * w0 * dt);
      return 1 - decay * (Math.cos(wd * dt) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * dt));
    }
    const decay = Math.exp(-w0 * dt);
    return 1 - decay * (1 + w0 * dt);
  }

  /**
   * Multi-keyframe virtual camera rig: keyframes = [{ t, x=0, y=0, scale=1, rotate=0 }]
   * Returns { x, y, scale, rotate, css } for applying smooth zoom/pan to a wrapper stage.
   */
  function cameraRig(t, keyframes = []) {
    if (!keyframes.length) return { x: 0, y: 0, scale: 1, rotate: 0, css: 'translate3d(0px, 0px, 0) scale(1)' };
    const first = keyframes[0];
    const last = keyframes[keyframes.length - 1];
    let cur = { x: first.x || 0, y: first.y || 0, scale: first.scale ?? 1, rotate: first.rotate || 0 };
    if (t >= last.t) {
      cur = { x: last.x || 0, y: last.y || 0, scale: last.scale ?? 1, rotate: last.rotate || 0 };
    } else if (t > first.t) {
      for (let i = 0; i < keyframes.length - 1; i++) {
        const a = keyframes[i];
        const b = keyframes[i + 1];
        if (t >= a.t && t <= b.t) {
          const p = easeInOutCubic(prog(t, a.t, b.t));
          cur = {
            x: lerp(a.x || 0, b.x || 0, p),
            y: lerp(a.y || 0, b.y || 0, p),
            scale: lerp(a.scale ?? 1, b.scale ?? 1, p),
            rotate: lerp(a.rotate || 0, b.rotate || 0, p),
          };
          break;
        }
      }
    }
    const rotPart = Math.abs(cur.rotate) > 0.001 ? ` rotate(${cur.rotate.toFixed(2)}deg)` : '';
    return {
      ...cur,
      css: `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0) scale(${cur.scale.toFixed(4)})${rotPart}`,
    };
  }

  /** Deterministic decaying camera micro-shake for alert/error emphasis */
  function cameraShake(t, start, dur = 0.35, amp = 8, freq = 34) {
    if (t < start || t > start + dur) return { x: 0, y: 0 };
    const p = prog(t, start, start + dur);
    const env = Math.pow(1 - p, 2);
    const angle = (t - start) * freq * Math.PI * 2;
    return {
      x: Math.sin(angle) * amp * env,
      y: Math.cos(angle * 1.37) * amp * 0.6 * env,
    };
  }

  /** Deterministic SVG stroke reveal (0 -> 1) */
  function drawSvgPath(pathEl, progress) {
    if (!pathEl || typeof pathEl.getTotalLength !== 'function') return;
    const len = pathEl.getTotalLength();
    const p = clamp(progress);
    pathEl.style.strokeDasharray = `${len.toFixed(2)}`;
    pathEl.style.strokeDashoffset = `${(len * (1 - p)).toFixed(2)}`;
  }

  /** Returns staggered 0..1 eased progress array for kinetic words/cards */
  function staggerWords(count, t, start, step = 0.08, itemDur = 0.28) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const s = start + i * step;
      out.push(easeOutCubic(prog(t, s, s + itemDur)));
    }
    return out;
  }

  /** Deterministic celebratory radial burst particles */
  function renderBurst(t, start, dur = 0.7, count = 16, seed = 42, maxRadius = 210) {
    if (t < start || t > start + dur) return [];
    const p = prog(t, start, start + dur);
    const ep = easeOutQuart(p);
    const rng = createRng(seed);
    const particles = [];
    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.28;
      const dist = maxRadius * (0.55 + rng() * 0.55) * ep;
      const rot = (rng() - 0.5) * 360 * p;
      const scale = lerp(1.1, 0.2, p) * (0.7 + rng() * 0.5);
      particles.push({
        x: Math.cos(baseAngle) * dist,
        y: Math.sin(baseAngle) * dist + 28 * p * p,
        rot,
        scale,
        opacity: clamp(1 - Math.pow(p, 1.8)),
      });
    }
    return particles;
  }

  /** Registers declarative SFX cues on window.__sfx for finish.mjs/Studio sync */
  function defineSfx(cues = []) {
    global.__sfx = cues.map((c) => ({
      time: Number(c.time || 0),
      name: String(c.name || 'pop'),
      vol: Number(c.vol ?? 0.45),
    }));
    return global.__sfx;
  }

  // --- Seeded Deterministic PRNG (Mulberry32) ---
  function createRng(seed = 1337) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let r = Math.imul(a ^ (a >>> 15), 1 | a);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --- Loop-Friendly Periodic Motion ---
  /**
   * Returns { x, y } offset that loops seamlessly from t=0 to t=duration.
   */
  function periodicOrb(t, duration = 23.0, ampX = 44, ampY = 36, cyclesX = 1, cyclesY = 1) {
    const phase = (t / Math.max(0.001, duration)) * Math.PI * 2;
    return {
      x: Math.sin(phase * cyclesX) * ampX,
      y: Math.cos(phase * cyclesY) * ampY,
    };
  }

  // --- Timeline & Beats ---
  /**
   * Evaluates a beat array [{ id, start, end }] at time `t`.
   * Returns { active, progress, map } where map[id] gives { inBeat, p, fadeInOut }.
   */
  function seq(t, beats) {
    let active = null;
    const map = {};
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      const p = prog(t, b.start, b.end);
      const inBeat = t >= b.start && t < b.end;
      const entry = { id: b.id, start: b.start, end: b.end, inBeat, p };
      map[b.id] = entry;
      if (inBeat && !active) active = entry;
    }
    if (!active && beats.length > 0 && t >= beats[beats.length - 1].end) {
      const last = beats[beats.length - 1];
      active = map[last.id];
    }
    return {
      active,
      progress: active ? active.p : 0,
      map,
    };
  }

  /**
   * Registers scene beats on window.__beats so render.mjs can inspect them.
   */
  function defineBeats(beats) {
    global.__beats = beats.map((b) => ({
      id: String(b.id),
      start: Number(b.start),
      end: Number(b.end),
      label: b.label || String(b.id),
    }));
    return global.__beats;
  }

  /**
   * Captures bounding boxes of named target elements into window.__targets
   * for automated cursor-accuracy QA checks.
   */
  function registerTargets(selectorOrElMap) {
    const out = {};
    for (const [name, ref] of Object.entries(selectorOrElMap)) {
      const node = typeof ref === 'string' ? document.querySelector(ref) : ref;
      if (!node) continue;
      const r = node.getBoundingClientRect();
      out[name] = {
        x: Math.round(r.left),
        y: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height),
        cx: Math.round(r.left + r.width / 2),
        cy: Math.round(r.top + r.height / 2),
      };
    }
    global.__targets = out;
    return out;
  }

  // --- Text & Counter Helpers ---
  function countTo(t, start, end, from, to, easingFn = easeOutCubic) {
    return lerp(from, to, easingFn(prog(t, start, end)));
  }

  function formatIDR(amount, withPrefix = true) {
    const rounded = Math.round(amount);
    const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return withPrefix ? `Rp ${formatted}` : formatted;
  }

  function typewriter(text, t, start, end) {
    const p = prog(t, start, end);
    const count = Math.floor(p * text.length);
    return text.slice(0, count);
  }

  // --- Declarative Cursor Path & Click Ripple ---
  /**
   * Renders cursor movement + click press + ripple across a list of actions:
   * [{
   *   enterStart, arriveAt, clickAt, clickEnd, exitStart, exitEnd,
   *   fromX, fromY, toX, toY, rippleColor
   * }]
   */
  function renderCursorTimeline(t, actions, cursorEl, rippleEl) {
    if (!cursorEl) return;
    let cx = 820;
    let cy = 1220;
    let opacity = 0;
    let clickP = -1;
    let rippleColor = '#3B82F6';

    for (const act of actions) {
      if (t >= act.enterStart && t < act.exitEnd) {
        rippleColor = act.rippleColor || '#3B82F6';
        if (t < act.arriveAt) {
          const p = easeOutCubic(prog(t, act.enterStart, act.arriveAt));
          cx = lerp(act.fromX, act.toX, p);
          cy = lerp(act.fromY, act.toY, p);
          opacity = p;
        } else if (t < act.exitStart) {
          cx = act.toX;
          cy = act.toY;
          opacity = 1;
          if (act.clickAt != null && t >= act.clickAt && t <= (act.clickEnd ?? act.clickAt + 0.45)) {
            clickP = prog(t, act.clickAt, act.clickEnd ?? act.clickAt + 0.45);
          }
        } else {
          cx = act.toX;
          cy = act.toY;
          opacity = 1 - prog(t, act.exitStart, act.exitEnd);
        }
        break;
      }
    }

    const pressScale =
      clickP >= 0 && clickP < 0.25 ? lerp(1, 0.82, clickP / 0.25) :
      clickP >= 0.25 && clickP < 0.5 ? lerp(0.82, 1, (clickP - 0.25) / 0.25) : 1;

    cursorEl.style.opacity = opacity.toFixed(3);
    cursorEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) scale(${pressScale.toFixed(3)})`;

    if (rippleEl) {
      if (clickP >= 0 && clickP < 1) {
        const rp = easeOutCubic(clickP);
        rippleEl.style.opacity = (1 - rp).toFixed(3);
        rippleEl.style.transform = `scale(${lerp(0.35, 1.85, rp).toFixed(3)})`;
        rippleEl.style.borderColor = rippleColor;
      } else {
        rippleEl.style.opacity = '0';
      }
    }
  }

  function el(id) {
    return document.getElementById(id);
  }

  global.StudioEngine = {
    el,
    clamp,
    lerp,
    prog,
    easeLinear,
    easeInCubic,
    easeOutCubic,
    easeInOutCubic,
    easeOutQuart,
    easeOutExpo,
    easeOutBack,
    pulse,
    spring,
    cameraRig,
    cameraShake,
    drawSvgPath,
    staggerWords,
    renderBurst,
    defineSfx,
    createRng,
    periodicOrb,
    seq,
    defineBeats,
    registerTargets,
    countTo,
    formatIDR,
    typewriter,
    renderCursorTimeline,
  };
})(window);

