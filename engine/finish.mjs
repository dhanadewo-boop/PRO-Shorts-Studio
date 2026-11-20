import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FFMPEG_PATH = 'D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\.venv\\Lib\\site-packages\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v7.1.exe';
const FONTS_DIR = 'D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\resource\\fonts';

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    video: '',
    audio: '',
    words: '',
    out: '',
    hook: '',
    hookDur: 3.0,
    hookY: 250,
    capMode: 'single',      // 'single' (1-word yellow glow like Video 39/Part 1) | 'group' (3-word active highlight)
    capPos: 'lower-mid',    // 'top' | 'upper-mid' | 'lower-mid' | 'bottom'
    capSize: 0,             // auto based on mode
    capOpacity: 100,        // 0-100
    bgm: '',
    bgmVol: 0.14,
    fadeOut: 2.0,
    padEnd: 0.4,
    replaces: [],           // { start, end, clip }
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--video') opts.video = path.resolve(args[++i]);
    else if (a === '--audio') opts.audio = path.resolve(args[++i]);
    else if (a === '--words') opts.words = path.resolve(args[++i]);
    else if (a === '--out') opts.out = path.resolve(args[++i]);
    else if (a === '--hook') opts.hook = args[++i];
    else if (a === '--hook-dur') opts.hookDur = Number(args[++i]);
    else if (a === '--hook-y') opts.hookY = Number(args[++i]);
    else if (a === '--cap-mode') opts.capMode = args[++i];
    else if (a === '--cap-pos') opts.capPos = args[++i];
    else if (a === '--cap-size') opts.capSize = Number(args[++i]);
    else if (a === '--cap-opacity') opts.capOpacity = Number(args[++i]);
    else if (a === '--bgm') opts.bgm = args[++i] ? path.resolve(args[i]) : '';
    else if (a === '--bgm-vol') opts.bgmVol = Number(args[++i]);
    else if (a === '--fade-out') opts.fadeOut = Number(args[++i]);
    else if (a === '--pad-end') opts.padEnd = Number(args[++i]);
    else if (a === '--replace') {
      // format: start-end=clipPath
      const spec = args[++i];
      const eq = spec.indexOf('=');
      const [s, e] = spec.slice(0, eq).split('-').map(Number);
      opts.replaces.push({ start: s, end: e, clip: path.resolve(spec.slice(eq + 1)) });
    }
  }
  if (!opts.video || !opts.audio || !opts.out) {
    throw new Error('Required: --video <mp4> --audio <mp3> --out <mp4> [--words <words.json>]');
  }
  return opts;
}

function probeDuration(mediaPath) {
  const res = spawnSync(FFMPEG_PATH, ['-i', mediaPath], { encoding: 'utf8' });
  const m = (res.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function fmtAssTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const whole = Math.floor(rem);
  const cs = Math.min(99, Math.round((rem - whole) * 100));
  return `${h}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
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
  // ASS alpha: 00 = opaque, FF = transparent
  const clamped = Math.max(0, Math.min(100, pct));
  const a = Math.round(((100 - clamped) / 100) * 255);
  return a.toString(16).toUpperCase().padStart(2, '0');
}

function buildAssContent(opts, words) {
  const posYMap = {
    'top': 340,
    'upper-mid': 640,
    'lower-mid': 1330,  // Matches Video 39 Daily Psychology exact visual sweet spot
    'bottom': 1580,     // Matches Part 1 Solo Builder exact clean bottom zone
  };
  const capY = posYMap[opts.capPos] ?? 1330;
  const alphaHex = opacityToAssAlpha(opts.capOpacity);
  const capSize = opts.capSize || (opts.capMode === 'single' ? 78 : 62);

  // ASS colors are &HAABBGGRR&
  // Yellow #FDE047 -> BGR = 47E0FD
  // Warm yellow glow #FACC15 -> BGR = 15CCFA
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: HookGlow,Be Vietnam Pro Bold,66,&H00FFFFFF,&H00FFFFFF,&H55000000,&H00000000,1,0,0,0,100,100,0,0,1,12,0,5,70,70,40,1
Style: HookMain,Be Vietnam Pro Bold,66,&H00FFFFFF,&H00FFFFFF,&H00000000,&H66000000,1,0,0,0,100,100,0,0,1,4.5,2,5,70,70,40,1
Style: CapGlow,Be Vietnam Pro Bold,${capSize},&HFF47E0FD,&HFF47E0FD,&H5815CCFA,&H00000000,1,0,0,0,100,100,0,0,1,11,0,5,70,70,40,1
Style: CapMain,Be Vietnam Pro Bold,${capSize},&H${alphaHex}47E0FD,&H${alphaHex}FFFFFF,&H${alphaHex}000000,&H80000000,1,0,0,0,100,100,0,0,1,4.5,1.5,5,70,70,40,1
Style: CapGroupMain,Be Vietnam Pro Bold,${capSize},&H${alphaHex}FFFFFF,&H${alphaHex}FFFFFF,&H${alphaHex}000000,&H80000000,1,0,0,0,100,100,0,0,1,4.5,1.5,5,70,70,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = [];

  // 1) Teks Hook Besar (2-3s awal, smooth fade in/out)
  if (opts.hook && opts.hook.trim()) {
    const hookText = wrapHookLines(escAssText(opts.hook), 24);
    const tEnd = fmtAssTime(opts.hookDur);
    events.push(`Dialogue: 0,0:00:00.00,${tEnd},HookGlow,,0,0,0,,{\\an5\\pos(540,${opts.hookY})\\blur14\\fad(150,280)}${hookText}`);
    events.push(`Dialogue: 1,0:00:00.00,${tEnd},HookMain,,0,0,0,,{\\an5\\pos(540,${opts.hookY})\\fad(150,280)}${hookText}`);
  }

  // 2) Auto-Caption from words.json
  if (words && words.length > 0) {
    if (opts.capMode === 'single') {
      // Exact Video 39 / Part 1 signature: 1 bold yellow glowing word at a time with subtle pop
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const nextStart = i + 1 < words.length ? words[i + 1].start : w.end + 0.15;
        // Bridge tiny pauses (<0.22s) smoothly so caption never flickers
        const endT = Math.min(nextStart, Math.max(w.end, w.start + 0.12) + 0.12);
        const sStr = fmtAssTime(w.start);
        const eStr = fmtAssTime(endT);
        const txt = escAssText(w.word);
        const pop = `\\t(0,65,\\fscx106\\fscy106)\\t(65,140,\\fscx100\\fscy100)`;
        events.push(`Dialogue: 0,${sStr},${eStr},CapGlow,,0,0,0,,{\\an5\\pos(540,${capY})\\blur14${pop}}${txt}`);
        events.push(`Dialogue: 1,${sStr},${eStr},CapMain,,0,0,0,,{\\an5\\pos(540,${capY})${pop}}${txt}`);
      }
    } else {
      // Group mode: 3 words displayed, active word highlighted yellow
      const groupSize = 3;
      for (let g = 0; g < words.length; g += groupSize) {
        const chunk = words.slice(g, g + groupSize);
        for (let k = 0; k < chunk.length; k++) {
          const w = chunk[k];
          const nextW = chunk[k + 1] || words[g + groupSize];
          const endT = nextW ? Math.min(nextW.start, w.end + 0.15) : w.end + 0.2;
          const sStr = fmtAssTime(w.start);
          const eStr = fmtAssTime(Math.max(endT, w.start + 0.1));
          const line = chunk.map((cw, idx) => {
            const t = escAssText(cw.word);
            if (idx === k) return `{\\1c&H${alphaHex}47E0FD&\\fscx106\\fscy106}${t}{\\1c&H${alphaHex}FFFFFF&\\fscx100\\fscy100}`;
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
  // Windows path inside FFmpeg filter: forward slashes + escape colon
  return p.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function main() {
  const opts = parseArgs();
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });

  const vidDur = probeDuration(opts.video);
  const audDur = probeDuration(opts.audio);
  const targetDur = Number((audDur + opts.padEnd).toFixed(3));

  console.log(`[Finish] Video: ${path.basename(opts.video)} (${vidDur.toFixed(2)}s)`);
  console.log(`[Finish] Audio: ${path.basename(opts.audio)} (${audDur.toFixed(2)}s) -> Target: ${targetDur.toFixed(2)}s`);

  let words = [];
  if (opts.words && fs.existsSync(opts.words)) {
    const data = JSON.parse(fs.readFileSync(opts.words, 'utf8'));
    words = data.words || [];
    console.log(`[Finish] Loaded ${words.length} aligned words (${opts.capMode} @ ${opts.capPos})`);
  }

  // Generate ASS subtitle + hook file
  const assPath = opts.out.replace(/\.mp4$/i, '.ass');
  fs.writeFileSync(assPath, buildAssContent(opts, words), 'utf8');

  // Build FFmpeg command
  const inputs = [];
  const filterParts = [];

  // Input 0: Main video (loop if significantly shorter than target)
  const needsLoop = vidDur > 0 && targetDur > vidDur * 1.18;
  const stretchFactor = (!needsLoop && vidDur > 0 && targetDur > vidDur) ? (targetDur / vidDur) : 1.0;

  if (needsLoop) inputs.push('-stream_loop', '-1');
  inputs.push('-i', opts.video);

  // Input 1: Voiceover audio
  inputs.push('-i', opts.audio);

  // Optional Input 2: BGM audio
  let bgmInputIdx = -1;
  if (opts.bgm && fs.existsSync(opts.bgm)) {
    bgmInputIdx = 2;
    inputs.push('-stream_loop', '-1', '-i', opts.bgm);
  }

  // Optional Replacement clips (e.g. Google Flow clips)
  const replaceBaseIdx = bgmInputIdx >= 0 ? 3 : 2;
  opts.replaces.forEach((rep) => {
    inputs.push('-stream_loop', '-1', '-i', rep.clip);
  });

  // Video filter chain: normalize 1080x1920 30fps SAR 1:1 + gentle stretch if needed
  let vChain = `[0:v]`;
  if (stretchFactor > 1.001) {
    vChain += `setpts=${stretchFactor.toFixed(5)}*PTS,`;
  }
  vChain += `fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,trim=duration=${targetDur.toFixed(3)},setpts=PTS-STARTPTS[vbase]`;
  filterParts.push(vChain);

  let curV = 'vbase';
  // Splice Google Flow replacement clips cleanly onto time windows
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

  // Burn ASS Hook + Auto-Caption using bundled BeVietnamPro-Bold font
  const escAss = escapeFfmpegFilterPath(assPath);
  const escFonts = escapeFfmpegFilterPath(FONTS_DIR);
  filterParts.push(`[${curV}]ass='${escAss}':fontsdir='${escFonts}',format=yuv420p[vout]`);

  // Audio filter chain: VO + optional BGM with smooth fade-out
  if (bgmInputIdx >= 0) {
    const fadeStart = Math.max(0, targetDur - opts.fadeOut);
    filterParts.push(
      `[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${targetDur.toFixed(3)}[vo]`
    );
    filterParts.push(
      `[${bgmInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,atrim=duration=${targetDur.toFixed(3)},volume=${opts.bgmVol.toFixed(3)},afade=t=out:st=${fadeStart.toFixed(3)}:d=${opts.fadeOut.toFixed(3)}[bgm]`
    );
    filterParts.push(`[vo][bgm]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]`);
  } else {
    filterParts.push(
      `[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${targetDur.toFixed(3)}[aout]`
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

