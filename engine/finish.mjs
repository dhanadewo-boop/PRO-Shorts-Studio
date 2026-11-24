import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = loadConfig();
const FFMPEG_PATH = CONFIG.paths.ffmpeg;
const FONTS_DIR = CONFIG.paths.fontsDir;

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
    bgm: '',
    bgmVol: 0.14,
    bgmStart: 0,
    fadeOut: 2.0,
    padEnd: 0.4,
    replaces: [],           // { start, end, clip }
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
    else if (a === '--bgm') opts.bgm = args[++i] ? path.resolve(args[i]) : '';
    else if (a === '--bgm-vol') opts.bgmVol = Number(args[++i]);
    else if (a === '--bgm-start') opts.bgmStart = Math.max(0, Number(args[++i]) || 0);
    else if (a === '--fade-out') opts.fadeOut = Number(args[++i]);
    else if (a === '--pad-end') opts.padEnd = Number(args[++i]);
    else if (a === '--replace') {
      const spec = args[++i];
      const eq = spec.indexOf('=');
      const [s, e] = spec.slice(0, eq).split('-').map(Number);
      opts.replaces.push({ start: s, end: e, clip: path.resolve(spec.slice(eq + 1)) });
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
  // Scale glow alpha slightly with caption opacity so glow never overpowers translucent text
  const glowAlphaVal = Math.min(255, Math.round(0x58 + ((100 - Math.max(0, Math.min(100, opts.capOpacity))) / 100) * 165));
  const glowAlphaHex = glowAlphaVal.toString(16).toUpperCase().padStart(2, '0');

  // Scale outline slightly with font size for consistent crispness
  const capOutline = Number((capSize * 0.056).toFixed(1));
  const hookOutline = Number((hookSize * 0.068).toFixed(1));
  // Disable drop-shadow offset when glow is enabled so text never looks doubled/stacked
  const capShadow = opts.capGlow ? 0 : 2.5;

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: HookGlow,${hookFont},${hookSize},&HFF000000,&HFF000000,&H55000000,&H00000000,1,0,0,0,100,100,0,0,1,12,0,5,70,70,40,1
Style: HookMain,${hookFont},${hookSize},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,${hookOutline},0,5,70,70,40,1
Style: CapGlow,${capFont},${capSize},&HFF47E0FD,&HFF47E0FD,&H${glowAlphaHex}15CCFA,&H00000000,1,0,0,0,100,100,0,0,1,11,0,5,70,70,40,1
Style: CapMain,${capFont},${capSize},&H${alphaHex}47E0FD,&H${alphaHex}FFFFFF,&H${alphaHex}000000,&H80000000,1,0,0,0,100,100,0,0,1,${capOutline},${capShadow},5,70,70,40,1
Style: CapGroupMain,${capFont},${capSize},&H${alphaHex}FFFFFF,&H${alphaHex}FFFFFF,&H${alphaHex}000000,&H80000000,1,0,0,0,100,100,0,0,1,${capOutline},2,5,70,70,40,1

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
  if (words && words.length > 0) {
    // Normalize monotonic centisecond boundaries so NO two events can ever overlap on the same frame
    const slots = [];
    for (let i = 0; i < words.length; i++) {
      const prevEnd = i > 0 ? slots[i - 1].endCs : 0;
      const startCs = Math.max(prevEnd, toCs(words[i].start));
      const rawEndCs = Math.max(startCs + 4, toCs(words[i].end));
      slots.push({ word: words[i].word, startCs, endCs: rawEndCs });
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
        if (opts.capGlow) {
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

  let hookPngInputIdx = -1;
  if (hookPngPath && fs.existsSync(hookPngPath)) {
    hookPngInputIdx = nextIdx++;
    inputs.push('-loop', '1', '-t', (opts.hookDur + 0.3).toFixed(3), '-i', hookPngPath);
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
    filterParts.push(
      `[${inIdx}:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS+${rep.start.toFixed(3)}/TB[${repLabel}]`
    );
    filterParts.push(
      `[${curV}][${repLabel}]overlay=0:0:enable='between(t,${rep.start.toFixed(3)},${rep.end.toFixed(3)})':eof_action=pass[${nextLabel}]`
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

  // Audio filter chain
  if (bgmInputIdx >= 0) {
    const fadeStart = Math.max(0, targetDur - opts.fadeOut);
    const bgmStart = Math.max(0, Number(opts.bgmStart) || 0);
    const fadeFilter = opts.fadeOut > 0 ? `,afade=t=out:st=${fadeStart.toFixed(3)}:d=${opts.fadeOut.toFixed(3)}` : '';
    filterParts.push(
      `[${voInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${targetDur.toFixed(3)}[vo]`
    );
    filterParts.push(
      `[${bgmInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,atrim=start=${bgmStart.toFixed(3)}:duration=${targetDur.toFixed(3)},asetpts=PTS-STARTPTS,volume=${opts.bgmVol.toFixed(3)}${fadeFilter}[bgm]`
    );
    filterParts.push(`[vo][bgm]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]`);
  } else {
    filterParts.push(
      `[${voInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${targetDur.toFixed(3)}[aout]`
    );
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
}

main();
