import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';
import { syncEpisodeExportToDrive } from './export-sync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = loadConfig();
const FFMPEG_PATH = CONFIG.paths.ffmpeg;
const FONTS_DIR = CONFIG.paths.fontsDir;
const SFX_DIR = CONFIG.paths.sfxDir || path.join(__dirname, '..', 'sfx');

function resolveSfxPath(nameOrPath) {
  if (!nameOrPath) return '';
  if (fs.existsSync(nameOrPath)) return path.resolve(nameOrPath);
  const direct = [
    path.join(SFX_DIR, nameOrPath),
    path.join(SFX_DIR, `${nameOrPath}.wav`),
    path.join(SFX_DIR, `${nameOrPath}.mp3`),
    path.join(SFX_DIR, `${nameOrPath}.ogg`),
  ];
  const hit = direct.find((p) => fs.existsSync(p));
  if (hit) return hit;

  // Search 1-level subfolders (e.g. archival/, clipwing/, earshot/)
  if (fs.existsSync(SFX_DIR)) {
    const subdirs = fs.readdirSync(SFX_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const d of subdirs) {
      const sub = [
        path.join(SFX_DIR, d.name, nameOrPath),
        path.join(SFX_DIR, d.name, `${nameOrPath}.wav`),
        path.join(SFX_DIR, d.name, `${nameOrPath}.mp3`),
        path.join(SFX_DIR, d.name, `${nameOrPath}.ogg`),
      ];
      const subHit = sub.find((p) => fs.existsSync(p));
      if (subHit) return subHit;
    }
  }
  return '';
}

function parseReplaceSpec(spec) {
  // Format: start-end=clipPath OR start-end;zoom:1.15;y:80;ss:2.5=clipPath
  const eq = spec.indexOf('=');
  if (eq < 0) return null;
  const metaPart = spec.slice(0, eq);
  const clip = path.resolve(spec.slice(eq + 1));
  const tokens = metaPart.split(';');
  const [s, e] = tokens[0].split('-').map(Number);
  let zoom = 1.0;
  let offsetY = 0;
  let clipStart = 0;
  for (let i = 1; i < tokens.length; i++) {
    const kv = tokens[i];
    const colon = kv.indexOf(':');
    const sep = colon >= 0 ? colon : kv.indexOf('~');
    if (sep < 0) continue;
    const k = kv.slice(0, sep).trim().toLowerCase();
    const v = Number(kv.slice(sep + 1));
    if (!Number.isFinite(v)) continue;
    if (k === 'zoom') zoom = Math.max(1.0, Math.min(2.0, v));
    if (k === 'y' || k === 'offsety') offsetY = Math.max(-420, Math.min(420, v));
    if (k === 'ss' || k === 'clipstart') clipStart = Math.max(0, v);
  }
  return { start: s, end: e, zoom, offsetY, clipStart, clip };
}

function parseOverlaySpec(spec) {
  // Format: start-end=pngPath OR start-end;x:0;y:0=pngPath
  const eq = spec.indexOf('=');
  if (eq < 0) return null;
  const metaPart = spec.slice(0, eq);
  const file = path.resolve(spec.slice(eq + 1));
  if (!fs.existsSync(file)) return null;
  const tokens = metaPart.split(';');
  const [s, e] = tokens[0].split('-').map(Number);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return null;
  let x = 0;
  let y = 0;
  for (let i = 1; i < tokens.length; i++) {
    const kv = tokens[i];
    const colon = kv.indexOf(':');
    const sep = colon >= 0 ? colon : kv.indexOf('~');
    if (sep < 0) continue;
    const k = kv.slice(0, sep).trim().toLowerCase();
    const v = Number(kv.slice(sep + 1));
    if (!Number.isFinite(v)) continue;
    if (k === 'x') x = Math.round(v);
    if (k === 'y') y = Math.round(v);
  }
  return { start: s, end: e, x, y, file };
}

function parseSfxSpec(spec) {
  // Format: time:name[:vol]
  const parts = String(spec || '').split(':');
  if (parts.length < 2) return null;
  const time = Math.max(0, Number(parts[0]) || 0);
  const name = parts[1].trim();
  const vol = parts.length >= 3 ? Math.max(0.05, Math.min(1.5, Number(parts[2]) || 0.45)) : 0.45;
  const file = resolveSfxPath(name);
  if (!file) return null;
  return { time, name, vol, file };
}

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    video: '',
    audio: '',
    useVideoAudio: false,   // Keep embedded audio from --video (for ready-made MP4: Hook + Caption only)
    words: '',
    out: '',
    hook: '',
    hookStyle: 'classic',   // 'brush' | 'split-pop' | 'alert-pill' | 'highlighter' | 'glass-card' | 'classic'
    hookAnim: 'pop',        // 'pop' | 'slide' | 'fade'
    hookBadge: '',
    channel: 'daily-psychology',
    hookDur: 3.0,
    hookY: 250,
    hookFont: 'Be Vietnam Pro Bold',
    hookSize: 66,
    capMode: 'single',      // 'single' (1-word yellow) | 'group' (3-word active highlight)
    capPos: 'lower-mid',    // 'top' | 'upper-mid' | 'lower-mid' | 'bottom'
    capFont: 'Be Vietnam Pro Bold',
    capSize: 0,             // auto based on mode (78 single / 62 group)
    capOpacity: 100,        // 0-100
    capGlow: true,          // yellow halo glow behind caption
    capBox: false,          // semi-transparent dark pill/box behind caption for high contrast on bright B-Roll
    capScope: 'all',        // 'all' | 'broll' | 'hook' | 'cta' | 'hook-cta'
    capHookSec: 3.0,        // hook caption window fallback (s)
    capCtaSec: 4.0,         // cta caption window fallback from end (s)
    capBrollOnly: false,    // legacy alias for --cap-scope broll
    bgm: '',
    bgmVol: 0.14,
    bgmStart: 0,
    bgmDuck: true,          // auto sidechain ducking on BGM while VO speaks
    loudnorm: true,         // broadcast -14 LUFS loudness mastering
    fadeOut: 2.0,
    padEnd: 0.4,
    replaceFade: 0.15,      // smooth micro-crossfade (s) at B-Roll / Replace boundaries
    autoSfx: true,          // auto soft whoosh at B-Roll -> HTML transition
    replaces: [],           // { start, end, zoom, offsetY, clip }
    overlays: [],           // { start, end, x, y, file } — transparent PNG overlays (float over B-Roll!)
    sfx: [],                // { time, name, vol, file }
    sfxFile: '',            // optional JSON array of [{ time, name, vol }] exported by render.mjs
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--video') opts.video = path.resolve(args[++i]);
    else if (a === '--audio') opts.audio = args[++i] ? path.resolve(args[i]) : '';
    else if (a === '--use-video-audio') opts.useVideoAudio = true;
    else if (a === '--words') opts.words = path.resolve(args[++i]);
    else if (a === '--out') opts.out = path.resolve(args[++i]);
    else if (a === '--hook') opts.hook = args[++i];
    else if (a === '--hook-style') opts.hookStyle = args[++i];
    else if (a === '--hook-anim') opts.hookAnim = args[++i];
    else if (a === '--hook-badge') opts.hookBadge = args[++i];
    else if (a === '--channel') opts.channel = args[++i];
    else if (a === '--hook-dur') opts.hookDur = Number(args[++i]);
    else if (a === '--hook-y') opts.hookY = Number(args[++i]);
    else if (a === '--hook-font') opts.hookFont = args[++i];
    else if (a === '--hook-size') opts.hookSize = Number(args[++i]);
    else if (a === '--cap-mode') opts.capMode = args[++i];
    else if (a === '--cap-pos') opts.capPos = args[++i];
    else if (a === '--cap-font') opts.capFont = args[++i];
    else if (a === '--cap-size') opts.capSize = Number(args[++i]);
    else if (a === '--cap-opacity') opts.capOpacity = Number(args[++i]);
    else if (a === '--cap-glow') opts.capGlow = args[++i] !== 'off' && args[i] !== 'false' && args[i] !== '0';
    else if (a === '--no-cap-glow') opts.capGlow = false;
    else if (a === '--cap-box') opts.capBox = args[++i] !== 'off' && args[i] !== 'false' && args[i] !== '0';
    else if (a === '--cap-scope') opts.capScope = String(args[++i] || 'all').trim().toLowerCase();
    else if (a === '--cap-hook-sec') opts.capHookSec = Math.max(0.5, Number(args[++i]) || 3.0);
    else if (a === '--cap-cta-sec') opts.capCtaSec = Math.max(0.5, Number(args[++i]) || 4.0);
    else if (a === '--cap-broll-only') {
      opts.capBrollOnly = args[++i] !== 'off' && args[i] !== 'false' && args[i] !== '0';
      if (opts.capBrollOnly && opts.capScope === 'all') opts.capScope = 'broll';
    }
    else if (a === '--bgm') opts.bgm = args[++i] ? path.resolve(args[i]) : '';
    else if (a === '--bgm-vol') opts.bgmVol = Number(args[++i]);
    else if (a === '--bgm-start') opts.bgmStart = Math.max(0, Number(args[++i]) || 0);
    else if (a === '--bgm-duck') opts.bgmDuck = args[++i] !== 'off' && args[i] !== 'false' && args[i] !== '0';
    else if (a === '--loudnorm') opts.loudnorm = args[++i] !== 'off' && args[i] !== 'false' && args[i] !== '0';
    else if (a === '--fade-out') opts.fadeOut = Number(args[++i]);
    else if (a === '--pad-end') opts.padEnd = Number(args[++i]);
    else if (a === '--replace-fade') opts.replaceFade = Math.max(0, Math.min(0.6, Number(args[++i]) || 0));
    else if (a === '--auto-sfx') opts.autoSfx = args[++i] !== 'off' && args[i] !== 'false' && args[i] !== '0';
    else if (a === '--replace') {
      const rep = parseReplaceSpec(args[++i]);
      if (rep) opts.replaces.push(rep);
    } else if (a === '--overlay') {
      const ov = parseOverlaySpec(args[++i]);
      if (ov) opts.overlays.push(ov);
    } else if (a === '--sfx') {
      const fx = parseSfxSpec(args[++i]);
      if (fx) opts.sfx.push(fx);
    } else if (a === '--sfx-file') {
      opts.sfxFile = args[++i] ? path.resolve(args[i]) : '';
    }
  }

  // Load visual-synced SFX cues from --sfx-file OR auto-sidecar <video>.sfx.json (when no manual --sfx given)
  const autoSidecar = opts.video ? opts.video.replace(/\.mp4$/i, '.sfx.json') : '';
  const sfxJsonPath = opts.sfxFile || (opts.sfx.length === 0 && autoSidecar && fs.existsSync(autoSidecar) ? autoSidecar : '');
  if (sfxJsonPath && fs.existsSync(sfxJsonPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(sfxJsonPath, 'utf8').replace(/^\uFEFF/, ''));
      const list = Array.isArray(raw) ? raw : [];
      let loaded = 0;
      for (const item of list) {
        const time = Math.max(0, Number(item.time) || 0);
        const name = String(item.name || '').trim();
        const vol = Math.max(0.05, Math.min(1.5, Number(item.vol ?? 0.45)));
        const file = resolveSfxPath(name);
        if (file) {
          opts.sfx.push({ time, name, vol, file });
          loaded++;
        }
      }
      if (loaded > 0) {
        console.log(`[Finish] Loaded ${loaded} visual-synced SFX cue(s) from ${path.basename(sfxJsonPath)}`);
      }
    } catch (e) {
      console.warn(`[Finish] Failed reading sfx file ${sfxJsonPath}:`, e.message);
    }
  }

  // Auto-enable useVideoAudio when --audio is omitted or points to the same file as --video
  if (!opts.audio || (opts.video && opts.audio.toLowerCase() === opts.video.toLowerCase())) {
    opts.useVideoAudio = true;
  }

  if (!opts.video || !opts.out) {
    throw new Error('Required: --video <mp4> --out <mp4> [--audio <mp3> | --use-video-audio] [--words <words.json>]');
  }
  return opts;
}

function probeMedia(mediaPath) {
  const res = spawnSync(FFMPEG_PATH, ['-i', mediaPath], { encoding: 'utf8' });
  const stderr = res.stderr || '';
  const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const duration = m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
  const hasAudio = /Stream #\d+:\d+.*Audio:/.test(stderr);
  return { duration, hasAudio };
}

function toCs(sec) {
  return Math.max(0, Math.round(Number(sec || 0) * 100));
}

function fmtCsTime(totalCs) {
  const cs = Math.max(0, Math.round(totalCs));
  const totalSec = Math.floor(cs / 100);
  const remCs = cs % 100;
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(remCs).padStart(2, '0')}`;
}

function escAssText(t) {
  return String(t).replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}');
}

function wrapHookLines(text, maxChars = 24) {
  const words = text.trim().split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines.join('\\N');
}

function opacityToAssAlpha(pct) {
  const clamped = Math.max(0, Math.min(100, pct));
  const a = Math.round(((100 - clamped) / 100) * 255);
  return a.toString(16).toUpperCase().padStart(2, '0');
}

// Calibrate CSS pixel font size -> libass Fontsize (1:1 visual match with Live Preview).
// Browser CSS scales by `unitsPerEm`, while libass scales by `OS/2 (usWinAscent + usWinDescent)`.
let _fontRatioCache = null;
function loadFontLibassRatios() {
  if (_fontRatioCache) return _fontRatioCache;
  _fontRatioCache = new Map();
  if (!FONTS_DIR || !fs.existsSync(FONTS_DIR)) return _fontRatioCache;
  for (const f of fs.readdirSync(FONTS_DIR).filter((x) => /\.(ttf|otf)$/i.test(x))) {
    try {
      const buf = fs.readFileSync(path.join(FONTS_DIR, f));
      const numTables = buf.readUInt16BE(4);
      const tables = {};
      for (let i = 0; i < numTables; i++) {
        const off = 12 + i * 16;
        tables[buf.toString('ascii', off, off + 4)] = {
          offset: buf.readUInt32BE(off + 8),
          length: buf.readUInt32BE(off + 12),
        };
      }
      if (!tables.head) continue;
      const upm = buf.readUInt16BE(tables.head.offset + 18) || 1000;
      let winSum = 0;
      if (tables['OS/2'] && tables['OS/2'].length >= 78) {
        winSum = buf.readUInt16BE(tables['OS/2'].offset + 74) + buf.readUInt16BE(tables['OS/2'].offset + 76);
      }
      let hheaSum = 0;
      if (tables.hhea) {
        hheaSum = buf.readInt16BE(tables.hhea.offset + 4) - buf.readInt16BE(tables.hhea.offset + 6);
      }
      const metricH = winSum > 0 ? winSum : (hheaSum > 0 ? hheaSum : upm);
      const ratio = Math.max(1.0, Math.min(2.8, metricH / upm));
      const names = new Set([f.replace(/\.(ttf|otf)$/i, '').replace(/[-_]/g, ' ')]);
      if (tables.name) {
        const base = tables.name.offset;
        const count = buf.readUInt16BE(base + 2);
        const strOff = base + buf.readUInt16BE(base + 4);
        for (let i = 0; i < count; i++) {
          const rec = base + 6 + i * 12;
          const plat = buf.readUInt16BE(rec);
          const nameId = buf.readUInt16BE(rec + 6);
          const len = buf.readUInt16BE(rec + 8);
          const off = strOff + buf.readUInt16BE(rec + 10);
          if ((nameId === 1 || nameId === 4 || nameId === 16) && plat === 3 && off + len <= buf.length) {
            let s = '';
            for (let j = 0; j < len; j += 2) s += String.fromCharCode(buf.readUInt16BE(off + j));
            if (s.trim()) names.add(s.trim());
          }
        }
      }
      for (const n of names) {
        const key = n.toLowerCase().replace(/\s+/g, ' ').trim();
        if (key && !_fontRatioCache.has(key)) _fontRatioCache.set(key, ratio);
      }
    } catch {}
  }
  return _fontRatioCache;
}

function cssPxToAssSize(fontName, cssPx) {
  const map = loadFontLibassRatios();
  const key = String(fontName || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const ratio = map.get(key) ?? map.get(key.replace(/\s+(bold|extrabold|black|regular|medium)$/i, '')) ?? 1.28;
  return Math.round(cssPx * ratio);
}

function buildAssContent(opts, words) {
  const posYMap = {
    'top': 340,
    'upper-mid': 640,
    'lower-mid': 1330,
    'bottom': 1580,
  };
  const capY = posYMap[opts.capPos] ?? 1330;
  const alphaHex = opacityToAssAlpha(opts.capOpacity);
  const capSize = opts.capSize > 0 ? opts.capSize : (opts.capMode === 'single' ? 78 : 62);
  const hookSize = opts.hookSize > 0 ? opts.hookSize : 66;
  const hookFont = opts.hookFont || 'Be Vietnam Pro Bold';
  const capFont = opts.capFont || 'Be Vietnam Pro Bold';
  const assCapSize = cssPxToAssSize(capFont, capSize);
  const assHookSize = cssPxToAssSize(hookFont, hookSize);
  // Scale glow alpha slightly with caption opacity so glow never overpowers translucent text
  const glowAlphaVal = Math.min(255, Math.round(0x58 + ((100 - Math.max(0, Math.min(100, opts.capOpacity))) / 100) * 165));
  const glowAlphaHex = glowAlphaVal.toString(16).toUpperCase().padStart(2, '0');

  // Scale outline slightly with visual CSS font size (ASS Outline is directly in PlayRes px)
  const capOutline = Number((capSize * 0.056).toFixed(1));
  const hookOutline = Number((hookSize * 0.068).toFixed(1));
  // Disable drop-shadow offset when glow or dark pill box is enabled
  const useBox = Boolean(opts.capBox);
  const capBorderStyle = useBox ? 3 : 1;
  const capStyleOutline = useBox ? Math.round(capSize * 0.22) : capOutline;
  const capOutlineColor = useBox ? `&H45070B14` : `&H${alphaHex}000000`;
  const capShadow = useBox || opts.capGlow ? 0 : 2.5;
  const effectiveGlow = Boolean(opts.capGlow && !useBox);

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: HookGlow,${hookFont},${assHookSize},&HFF000000,&HFF000000,&H55000000,&H00000000,1,0,0,0,100,100,0,0,1,12,0,5,70,70,40,1
Style: HookMain,${hookFont},${assHookSize},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,${hookOutline},0,5,70,70,40,1
Style: CapGlow,${capFont},${assCapSize},&HFF47E0FD,&HFF47E0FD,&H${glowAlphaHex}15CCFA,&H00000000,1,0,0,0,100,100,0,0,1,11,0,5,70,70,40,1
Style: CapMain,${capFont},${assCapSize},&H${alphaHex}47E0FD,&H${alphaHex}FFFFFF,${capOutlineColor},&H80000000,1,0,0,0,100,100,0,0,${capBorderStyle},${capStyleOutline},${capShadow},5,70,70,40,1
Style: CapGroupMain,${capFont},${assCapSize},&H${alphaHex}FFFFFF,&H${alphaHex}FFFFFF,${capOutlineColor},&H80000000,1,0,0,0,100,100,0,0,${capBorderStyle},${capStyleOutline},${useBox ? 0 : 2},5,70,70,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = [];

  // 1) Teks Hook Besar (only draw in ASS when using classic style; graphic styles use Chrome RGBA PNG overlay)
  if (opts.hook && opts.hook.trim() && (opts.hookStyle || 'classic') === 'classic') {
    const hookText = wrapHookLines(escAssText(opts.hook), Math.max(16, Math.round(24 * (66 / hookSize))));
    const tEnd = fmtCsTime(toCs(opts.hookDur));
    events.push(`Dialogue: 0,0:00:00.00,${tEnd},HookGlow,,0,0,0,,{\\an5\\pos(540,${opts.hookY})\\blur14\\fad(150,280)}${hookText}`);
    events.push(`Dialogue: 1,0:00:00.00,${tEnd},HookMain,,0,0,0,,{\\an5\\pos(540,${opts.hookY})\\fad(150,280)}${hookText}`);
  }

  // 2) Auto-Caption from words.json — strictly non-overlapping in integer centiseconds!
  // Respects --cap-scope: 'all' | 'broll' | 'hook' | 'cta' | 'hook-cta'
  const activeWords = (() => {
    if (!words || words.length === 0) return [];
    const scope = ['all', 'broll', 'hook', 'cta', 'hook-cta'].includes(opts.capScope)
      ? opts.capScope
      : (opts.capBrollOnly ? 'broll' : 'all');
    if (scope === 'all') return words;

    const windows = Array.isArray(opts.replaces)
      ? opts.replaces.filter((r) => Number(r.end) > Number(r.start)).sort((a, b) => a.start - b.start)
      : [];
    const totalEnd = words.reduce((mx, w) => Math.max(mx, Number(w.end || w.start || 0)), 0);

    const openingRep = windows.find((r) => Number(r.start) <= 0.5);
    const hookEnd = openingRep ? Number(openingRep.end) : Number(opts.capHookSec ?? opts.hookDur ?? 3.0);

    const closingRep = [...windows].reverse().find((r) => Number(r.start) > 3.0 && Number(r.end) >= totalEnd - 2.0);
    const ctaStart = closingRep
      ? Number(closingRep.start)
      : Math.max(0, totalEnd - Number(opts.capCtaSec ?? 4.0));

    return words.filter((w) => {
      const ws = Number(w.start || 0);
      const we = Number(w.end || ws);
      const mid = (ws + we) / 2;
      if (scope === 'broll') {
        if (windows.length === 0) return false;
        return windows.some((r) => mid >= r.start - 0.04 && mid <= r.end + 0.04);
      }
      if (scope === 'hook') {
        return mid <= hookEnd + 0.04;
      }
      if (scope === 'cta') {
        return mid >= ctaStart - 0.04;
      }
      if (scope === 'hook-cta') {
        return mid <= hookEnd + 0.04 || mid >= ctaStart - 0.04;
      }
      return true;
    });
  })();

  if (activeWords.length > 0 && opts.capMode !== 'off' && opts.capMode !== 'none') {
    // Normalize monotonic centisecond boundaries so NO two events can ever overlap on the same frame
    const slots = [];
    for (let i = 0; i < activeWords.length; i++) {
      const prevEnd = i > 0 ? slots[i - 1].endCs : 0;
      const startCs = Math.max(prevEnd, toCs(activeWords[i].start));
      const rawEndCs = Math.max(startCs + 4, toCs(activeWords[i].end));
      slots.push({ word: activeWords[i].word, startCs, endCs: rawEndCs });
    }
    // Second pass: clamp each slot's end strictly <= next slot's start
    for (let i = 0; i < slots.length - 1; i++) {
      const nextStart = slots[i + 1].startCs;
      if (slots[i].endCs > nextStart) {
        slots[i].endCs = nextStart;
      }
    }

    if (opts.capMode === 'single') {
      for (let i = 0; i < slots.length; i++) {
        const cur = slots[i];
        const nextStart = i + 1 < slots.length ? slots[i + 1].startCs : cur.endCs + 15;
        // Bridge tiny pauses (<12cs) smoothly without ever exceeding nextStart
        const endCs = Math.min(nextStart, cur.endCs + 12);
        if (endCs <= cur.startCs) continue;
        const sStr = fmtCsTime(cur.startCs);
        const eStr = fmtCsTime(endCs);
        const txt = escAssText(cur.word);
        const pop = `\\t(0,60,\\fscx106\\fscy106)\\t(60,130,\\fscx100\\fscy100)`;
        if (effectiveGlow) {
          events.push(`Dialogue: 0,${sStr},${eStr},CapGlow,,0,0,0,,{\\an5\\q2\\pos(540,${capY})\\blur14${pop}}${txt}`);
        }
        events.push(`Dialogue: 1,${sStr},${eStr},CapMain,,0,0,0,,{\\an5\\q2\\pos(540,${capY})${pop}}${txt}`);
      }
    } else {
      // Group mode: 3 words displayed, active word highlighted yellow — strictly clamped <= nextStart
      const groupSize = 3;
      for (let g = 0; g < slots.length; g += groupSize) {
        const chunk = slots.slice(g, g + groupSize);
        for (let k = 0; k < chunk.length; k++) {
          const cur = chunk[k];
          const nextSlot = chunk[k + 1] || slots[g + groupSize];
          const endCs = nextSlot ? Math.min(nextSlot.startCs, cur.endCs + 15) : cur.endCs + 20;
          if (endCs <= cur.startCs) continue;
          const sStr = fmtCsTime(cur.startCs);
          const eStr = fmtCsTime(endCs);
          const line = chunk.map((cw, idx) => {
            const t = escAssText(cw.word);
            if (idx === k) return `{\\1c&H${alphaHex}47E0FD&\\fscx105\\fscy105}${t}{\\1c&H${alphaHex}FFFFFF&\\fscx100\\fscy100}`;
            return t;
          }).join(' ');
          events.push(`Dialogue: 1,${sStr},${eStr},CapGroupMain,,0,0,0,,{\\an5\\pos(540,${capY})}${line}`);
        }
      }
    }
  }

  return header + events.join('\n') + '\n';
}

function escapeFfmpegFilterPath(p) {
  return p.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function main() {
  const opts = parseArgs();
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });

  const vidInfo = probeMedia(opts.video);
  const vidDur = vidInfo.duration;

  let audDur = vidDur;
  let targetDur = vidDur;
  if (!opts.useVideoAudio) {
    audDur = probeMedia(opts.audio).duration;
    targetDur = Number((audDur + opts.padEnd).toFixed(3));
  } else {
    targetDur = Number(vidDur.toFixed(3));
  }

  console.log(`[Finish] Video: ${path.basename(opts.video)} (${vidDur.toFixed(2)}s, audio=${vidInfo.hasAudio})`);
  if (opts.useVideoAudio) {
    console.log(`[Finish] Mode: VIDEO-JADI (keep embedded audio) -> Target: ${targetDur.toFixed(2)}s`);
  } else {
    console.log(`[Finish] Audio: ${path.basename(opts.audio)} (${audDur.toFixed(2)}s) -> Target: ${targetDur.toFixed(2)}s`);
  }

  let words = [];
  if (opts.words && fs.existsSync(opts.words)) {
    const data = JSON.parse(fs.readFileSync(opts.words, 'utf8'));
    words = data.words || [];
    console.log(`[Finish] Loaded ${words.length} aligned words (${opts.capMode} @ ${opts.capPos}, font="${opts.capFont}", size=${opts.capSize || 'auto'}, glow=${opts.capGlow})`);
  }

  // Save audit .ass in a dedicated _ass/ subfolder so media players (VLC, PotPlayer, MPC-HC, MPV)
  // NEVER auto-load it as a sidecar subtitle on top of the burned-in MP4!
  const assDir = path.join(path.dirname(opts.out), '_ass');
  fs.mkdirSync(assDir, { recursive: true });
  const assPath = path.join(assDir, path.basename(opts.out).replace(/\.mp4$/i, '.ass'));
  fs.writeFileSync(assPath, buildAssContent(opts, words), 'utf8');

  // Render graphic Hook overlay PNG when using a stylized preset (non-classic)
  let hookPngPath = '';
  const useGraphicHook = Boolean(opts.hook && opts.hook.trim() && opts.hookStyle && opts.hookStyle !== 'classic');
  if (useGraphicHook) {
    hookPngPath = path.join(assDir, path.basename(opts.out).replace(/\.mp4$/i, '_hook.png'));
    const hookArgs = [
      path.join(__dirname, 'render-hook.mjs'),
      '--text', opts.hook.trim(),
      '--style', opts.hookStyle,
      '--channel', opts.channel || 'daily-psychology',
      '--font', opts.hookFont || 'Be Vietnam Pro Bold',
      '--size', String(opts.hookSize || 66),
      '--y', String(opts.hookY || 250),
      '--out', hookPngPath,
    ];
    if (opts.hookBadge && opts.hookBadge.trim()) {
      hookArgs.push('--badge', opts.hookBadge.trim());
    }
    console.log(`[Finish] Rendering graphic Hook (${opts.hookStyle} / ${opts.hookAnim})...`);
    const hr = spawnSync(process.execPath, hookArgs, { encoding: 'utf8' });
    if (hr.status !== 0 || !fs.existsSync(hookPngPath)) {
      console.error('[Finish] Graphic Hook render failed:\n', (hr.stderr || hr.stdout || '').slice(-800));
      hookPngPath = '';
    }
  }

  const inputs = [];
  const filterParts = [];

  // Input 0: Main video
  const needsLoop = !opts.useVideoAudio && vidDur > 0 && targetDur > vidDur * 1.18;
  const stretchFactor = (!opts.useVideoAudio && !needsLoop && vidDur > 0 && targetDur > vidDur) ? (targetDur / vidDur) : 1.0;

  if (needsLoop) inputs.push('-stream_loop', '-1');
  inputs.push('-i', opts.video);

  let nextIdx = 1;
  let voInputIdx = 0; // default to embedded audio in input 0 when useVideoAudio
  if (!opts.useVideoAudio) {
    voInputIdx = nextIdx++;
    inputs.push('-i', opts.audio);
  } else if (!vidInfo.hasAudio) {
    // Fallback silent audio if ready-made video has no audio track
    voInputIdx = nextIdx++;
    inputs.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
  }

  let bgmInputIdx = -1;
  if (opts.bgm && fs.existsSync(opts.bgm)) {
    bgmInputIdx = nextIdx++;
    inputs.push('-stream_loop', '-1', '-i', opts.bgm);
  }

  const replaceBaseIdx = nextIdx;
  opts.replaces.forEach((rep) => {
    inputs.push('-stream_loop', '-1', '-i', rep.clip);
    nextIdx++;
  });

  const overlayBaseIdx = nextIdx;
  opts.overlays.forEach((ov) => {
    const dur = Math.max(0.2, ov.end - ov.start);
    inputs.push('-loop', '1', '-t', (dur + 0.3).toFixed(3), '-i', ov.file);
    nextIdx++;
  });

  let hookPngInputIdx = -1;
  if (hookPngPath && fs.existsSync(hookPngPath)) {
    hookPngInputIdx = nextIdx++;
    inputs.push('-loop', '1', '-t', (opts.hookDur + 0.3).toFixed(3), '-i', hookPngPath);
  }

  // Collect SFX events (+ optional auto real whoosh at B-Roll entry & exit boundaries)
  const sfxList = [...opts.sfx];
  if (opts.autoSfx && opts.replaces.length > 0) {
    const whooshFile = resolveSfxPath('real/whoosh-fast') || resolveSfxPath('whoosh-soft');
    const whooshName = whooshFile.includes('real') ? 'real/whoosh-fast' : 'whoosh-soft';
    if (whooshFile) {
      for (const rep of opts.replaces) {
        // 1. Entry boundary (HTML -> B-Roll, e.g. B-Roll Akhir at 23.75s)
        if (rep.start > 0.35) {
          const tIn = Math.max(0, Number((rep.start - 0.14).toFixed(3)));
          const nearIn = sfxList.some((s) => Math.abs(s.time - tIn) < 0.35);
          if (!nearIn) {
            sfxList.push({ time: tIn, name: whooshName, vol: 0.45, file: whooshFile });
          }
        }
        // 2. Exit boundary (B-Roll -> HTML, e.g. B-Roll Awal at 3.8s)
        if (rep.end < targetDur - 0.35) {
          const tOut = Math.max(0, Number((rep.end - 0.16).toFixed(3)));
          const nearOut = sfxList.some((s) => Math.abs(s.time - tOut) < 0.35);
          if (!nearOut) {
            sfxList.push({ time: tOut, name: whooshName, vol: 0.45, file: whooshFile });
          }
        }
      }
    }
  }
  const sfxBaseIdx = nextIdx;
  sfxList.forEach((fx) => {
    inputs.push('-i', fx.file);
    nextIdx++;
  });
  if (sfxList.length > 0) {
    console.log(`[Finish] Mixing ${sfxList.length} SFX cue(s): ${sfxList.map((s) => `${s.name}@${s.time}s`).join(', ')}`);
  }

  // Video filter chain
  let vChain = `[0:v]`;
  if (stretchFactor > 1.001) {
    vChain += `setpts=${stretchFactor.toFixed(5)}*PTS,`;
  }
  vChain += `fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,trim=duration=${targetDur.toFixed(3)},setpts=PTS-STARTPTS[vbase]`;
  filterParts.push(vChain);

  let curV = 'vbase';
  opts.replaces.forEach((rep, idx) => {
    const inIdx = replaceBaseIdx + idx;
    const dur = Math.max(0.2, rep.end - rep.start);
    const repLabel = `vrep${idx}`;
    const nextLabel = `vsplice${idx}`;
    const offsetY = Number(rep.offsetY || 0);
    // Auto-boost zoom slightly when offsetY != 0 so exact 9:16 B-roll has vertical headroom without black bars
    const effZoom = Math.max(Number(rep.zoom || 1.0), offsetY !== 0 ? 1 + (Math.abs(offsetY) * 2) / 1920 : 1.0);
    const scaleW = Math.round(1080 * effZoom);
    const scaleH = Math.round(1920 * effZoom);
    const cropYExpr = `max(0\\,min(ih-1920\\,(ih-1920)/2-(${offsetY.toFixed(1)})))`;
    const fadeD = Math.min(opts.replaceFade, dur * 0.3);
    let fadeChain = '';
    if (fadeD > 0.02) {
      const fadeOutSt = Math.max(0, dur - fadeD);
      const fadeInPart = rep.start > 0.05 ? `,fade=t=in:st=0:d=${fadeD.toFixed(3)}:alpha=1` : '';
      fadeChain = `,format=rgba${fadeInPart},fade=t=out:st=${fadeOutSt.toFixed(3)}:d=${fadeD.toFixed(3)}:alpha=1`;
    }
    const clipStart = Math.max(0, Number(rep.clipStart || 0));
    const trimExpr = clipStart > 0
      ? `trim=start=${clipStart.toFixed(3)}:duration=${dur.toFixed(3)}`
      : `trim=duration=${dur.toFixed(3)}`;
    filterParts.push(
      `[${inIdx}:v]fps=30,scale=${scaleW}:${scaleH}:force_original_aspect_ratio=increase,crop=1080:1920:(iw-1080)/2:${cropYExpr},setsar=1,${trimExpr},setpts=PTS-STARTPTS${fadeChain},setpts=PTS+${rep.start.toFixed(3)}/TB[${repLabel}]`
    );
    filterParts.push(
      `[${curV}][${repLabel}]overlay=0:0:enable='between(t,${rep.start.toFixed(3)},${rep.end.toFixed(3)})':eof_action=pass[${nextLabel}]`
    );
    curV = nextLabel;
  });

  // Transparent PNG Overlays (e.g., floating Bonus Template Card on top of B-Roll!)
  opts.overlays.forEach((ov, idx) => {
    const inIdx = overlayBaseIdx + idx;
    const dur = Math.max(0.2, ov.end - ov.start);
    const fadeInD = Math.min(0.22, dur * 0.25);
    const fadeOutD = Math.min(0.20, dur * 0.25);
    const fadeOutSt = Math.max(fadeInD, dur - fadeOutD);
    const ovLabel = `vov${idx}`;
    const nextLabel = `vovout${idx}`;
    filterParts.push(
      `[${inIdx}:v]fps=30,format=rgba,fade=t=in:st=0:d=${fadeInD.toFixed(3)}:alpha=1,fade=t=out:st=${fadeOutSt.toFixed(3)}:d=${fadeOutD.toFixed(3)}:alpha=1,setpts=PTS+${ov.start.toFixed(3)}/TB[${ovLabel}]`
    );
    const xPos = Math.round(Number(ov.x || 0));
    const yBase = Math.round(Number(ov.y || 0));
    const yExpr = `${yBase}+if(lt(t-${ov.start.toFixed(3)},0.22),28*(1-(t-${ov.start.toFixed(3)})/0.22)*(1-(t-${ov.start.toFixed(3)})/0.22),0)`;
    filterParts.push(
      `[${curV}][${ovLabel}]overlay=x=${xPos}:y='${yExpr}':enable='between(t,${ov.start.toFixed(3)},${ov.end.toFixed(3)})':eof_action=pass[${nextLabel}]`
    );
    curV = nextLabel;
  });

  // Burn ASS Auto-Caption (+ Classic Hook if selected)
  const escAss = escapeFfmpegFilterPath(assPath);
  const escFonts = escapeFfmpegFilterPath(FONTS_DIR);
  if (hookPngInputIdx >= 0) {
    filterParts.push(`[${curV}]ass='${escAss}':fontsdir='${escFonts}'[vass]`);
    const fadeInD = Math.min(0.14, opts.hookDur * 0.25);
    const fadeOutD = Math.min(0.24, opts.hookDur * 0.3);
    const fadeOutSt = Math.max(fadeInD, opts.hookDur - fadeOutD);
    filterParts.push(
      `[${hookPngInputIdx}:v]fps=30,format=rgba,fade=t=in:st=0:d=${fadeInD.toFixed(3)}:alpha=1,fade=t=out:st=${fadeOutSt.toFixed(3)}:d=${fadeOutD.toFixed(3)}:alpha=1[vhook]`
    );
    let yExpr = '0';
    if (opts.hookAnim === 'slide') {
      yExpr = 'if(lt(t,0.22),-68*(1-t/0.22)*(1-t/0.22),0)';
    } else if (opts.hookAnim !== 'fade') {
      // Snappy spring pop-up entrance
      yExpr = 'if(lt(t,0.16),36*(1-t/0.16)*(1-t/0.16),if(lt(t,0.26),-8*sin((t-0.16)/0.10*PI),0))';
    }
    filterParts.push(
      `[vass][vhook]overlay=x=0:y='${yExpr}':enable='between(t,0,${opts.hookDur.toFixed(3)})':eof_action=pass,format=yuv420p[vout]`
    );
  } else {
    filterParts.push(`[${curV}]ass='${escAss}':fontsdir='${escFonts}',format=yuv420p[vout]`);
  }

  // Audio filter chain (VO + optional Sidechain-Ducked BGM + SFX cues + optional Broadcast -14 LUFS Loudnorm)
  const mixInputs = [];
  const needSidechain = bgmInputIdx >= 0 && opts.bgmDuck && !opts.useVideoAudio;
  const voCleanFilter = !opts.useVideoAudio ? ',highpass=f=65' : '';
  if (needSidechain) {
    filterParts.push(
      `[${voInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo${voCleanFilter},apad=whole_dur=${targetDur.toFixed(3)},asplit=2[vo_main][vo_sc]`
    );
    mixInputs.push('[vo_main]');
  } else {
    filterParts.push(
      `[${voInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo${voCleanFilter},apad=whole_dur=${targetDur.toFixed(3)}[vo_main]`
    );
    mixInputs.push('[vo_main]');
  }

  if (bgmInputIdx >= 0) {
    const fadeStart = Math.max(0, targetDur - opts.fadeOut);
    const bgmStart = Math.max(0, Number(opts.bgmStart) || 0);
    const fadeFilter = opts.fadeOut > 0 ? `,afade=t=out:st=${fadeStart.toFixed(3)}:d=${opts.fadeOut.toFixed(3)}` : '';
    if (needSidechain) {
      filterParts.push(
        `[${bgmInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,atrim=start=${bgmStart.toFixed(3)}:duration=${targetDur.toFixed(3)},asetpts=PTS-STARTPTS,volume=${opts.bgmVol.toFixed(3)}${fadeFilter}[bgm_raw]`
      );
      filterParts.push(
        `[bgm_raw][vo_sc]sidechaincompress=threshold=0.03:ratio=4.5:attack=25:release=260:makeup=1[bgm]`
      );
    } else {
      filterParts.push(
        `[${bgmInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,atrim=start=${bgmStart.toFixed(3)}:duration=${targetDur.toFixed(3)},asetpts=PTS-STARTPTS,volume=${opts.bgmVol.toFixed(3)}${fadeFilter}[bgm]`
      );
    }
    mixInputs.push('[bgm]');
  }

  sfxList.forEach((fx, idx) => {
    const sIdx = sfxBaseIdx + idx;
    const delayMs = Math.max(0, Math.round(fx.time * 1000));
    filterParts.push(
      `[${sIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=${fx.vol.toFixed(3)},adelay=${delayMs}|${delayMs},apad=whole_dur=${targetDur.toFixed(3)}[sfx${idx}]`
    );
    mixInputs.push(`[sfx${idx}]`);
  });

  const masterTail = opts.loudnorm ? ',loudnorm=I=-14:TP=-1.5:LRA=11' : '';
  if (mixInputs.length > 1) {
    filterParts.push(
      `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0${masterTail}[aout]`
    );
  } else {
    filterParts.push(`[vo_main]anull${masterTail}[aout]`);
  }

  const ffArgs = [
    '-y',
    ...inputs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[vout]',
    '-map', '[aout]',
    '-c:v', 'libx264',
    '-profile:v', 'main',
    '-level:v', '4.1',
    '-preset', 'medium',
    '-crf', '17',
    '-g', '30',
    '-keyint_min', '30',
    '-sc_threshold', '0',
    '-bf', '2',
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-color_range', 'tv',
    '-r', '30',
    '-c:a', 'aac',
    '-profile:a', 'aac_low',
    '-ar', '44100',
    '-ac', '2',
    '-b:a', '192k',
    '-t', targetDur.toFixed(3),
    '-movflags', '+faststart',
    opts.out,
  ];

  console.log('[Finish] Rendering final MP4 via FFmpeg...');
  const t0 = Date.now();
  const res = spawnSync(FFMPEG_PATH, ffArgs, { encoding: 'utf8' });
  if (res.status !== 0) {
    console.error('[Finish] FFmpeg ERROR:\n', (res.stderr || '').slice(-1500));
    process.exit(1);
  }

  const stat = fs.statSync(opts.out);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`[Finish] SUCCESS in ${elapsed}s! Saved ${opts.out} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
  try {
    syncEpisodeExportToDrive({ outFile: opts.out });
  } catch (err) {
    console.warn('[Finish] GDrive export sync skipped:', err.message);
  }
}

main();
