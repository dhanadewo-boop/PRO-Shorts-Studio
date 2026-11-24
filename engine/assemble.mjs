import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.mjs';

const CONFIG = loadConfig();
const FFMPEG_PATH = CONFIG.paths.ffmpeg;

const VALID_XFADES = [
  'fade',
  'fadeblack',
  'smoothleft',
  'smoothright',
  'smoothup',
  'smoothdown',
  'slideleft',
  'slideright',
  'slideup',
  'wipeleft',
  'wiperight',
  'dissolve',
  'circleopen',
];

const RANDOM_POOL = [
  'fade',
  'smoothleft',
  'smoothright',
  'smoothup',
  'slideleft',
  'slideup',
  'wipeleft',
  'dissolve',
  'fadeblack',
];

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = { spec: '', out: '' };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--spec') opts.spec = path.resolve(args[++i]);
    else if (args[i] === '--out') opts.out = path.resolve(args[++i]);
  }
  if (!opts.spec || !opts.out) {
    throw new Error('Usage: node engine/assemble.mjs --spec <spec.json> --out <output.mp4>');
  }
  return opts;
}

function probeDuration(mediaPath) {
  const res = spawnSync(FFMPEG_PATH, ['-i', mediaPath], { encoding: 'utf8' });
  const stderr = res.stderr || '';
  const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

function snapFrame(sec, fps) {
  return Math.max(1, Math.round(Number(sec || 0) * fps)) / fps;
}

function main() {
  const opts = parseArgs();
  if (!fs.existsSync(opts.spec)) throw new Error(`Spec file not found: ${opts.spec}`);
  const spec = JSON.parse(fs.readFileSync(opts.spec, 'utf8'));

  const W = Number(spec.width || CONFIG.video.width || 1080);
  const H = Number(spec.height || CONFIG.video.height || 1920);
  const FPS = Number(spec.fps || CONFIG.video.fps || 30);
  const defaultPunch = spec.punchZoom !== false;
  const zoomFactor = Number(spec.zoomFactor || 1.13);
  const ZW = Math.round(W * zoomFactor);
  const ZH = Math.round(H * zoomFactor);

  const rawTransition = String(spec.transition || 'random').toLowerCase().trim();
  const useXfade = rawTransition !== 'none' && rawTransition !== 'cut' && rawTransition !== 'off';

  const beats = (spec.beats || []).filter((b) => b.clip && fs.existsSync(b.clip) && Number(b.duration) > 0.25);
  if (beats.length === 0) {
    throw new Error('Tidak ada shot/beat valid yang memiliki file klip.');
  }

  // Clamp transition duration safely to <= 38% of the shortest shot
  const minShotDur = Math.min(...beats.map((b) => Number(b.duration)));
  const rawTransDur = Number(spec.transitionDur ?? 0.25);
  const T = useXfade && beats.length >= 2
    ? snapFrame(Math.max(0.1, Math.min(rawTransDur, minShotDur * 0.38, 0.5)), FPS)
    : 0;

  fs.mkdirSync(path.dirname(opts.out), { recursive: true });

  const inputArgs = [];
  const filterParts = [];
  const shotLabels = [];
  const shotTimelineDurs = [];
  let totalTargetDur = 0;

  beats.forEach((beat, idx) => {
    const isLast = idx === beats.length - 1;
    const timelineDur = snapFrame(Number(beat.duration), FPS);
    shotTimelineDurs.push(timelineDur);
    totalTargetDur += timelineDur;

    // Add +T buffer to every non-final shot so xfade overlap preserves exact total VO duration
    const renderDur = T > 0 && !isLast ? snapFrame(timelineDur + T, FPS) : timelineDur;

    const rawClipDur = probeDuration(beat.clip) || renderDur;
    let trimStart = Math.max(0, Number(beat.trimStart || 0));
    if (trimStart >= rawClipDur - 0.5) trimStart = 0;
    const avail = Math.max(0.4, rawClipDur - trimStart);

    // Smart Punch-Zoom: only auto-apply on longer shots (>= 3.8s, e.g. Flow 6s) so fast 2-3s stock cuts stay crisp
    const usePunch = beat.punchZoom !== undefined ? Boolean(beat.punchZoom) : defaultPunch;
    const doPunch = usePunch && timelineDur >= 3.8;

    let modeLabel = 'trim';
    let ptsExpr = 'PTS-STARTPTS';

    if (avail >= renderDur) {
      if (trimStart > 0) inputArgs.push('-ss', trimStart.toFixed(3));
      inputArgs.push('-t', (renderDur + 0.5).toFixed(3), '-i', beat.clip);
      modeLabel = `trim (${rawClipDur.toFixed(1)}s -> ${renderDur.toFixed(2)}s)`;
    } else if (renderDur / avail <= 1.25) {
      const slowFactor = (renderDur / avail).toFixed(4);
      if (trimStart > 0) inputArgs.push('-ss', trimStart.toFixed(3));
      inputArgs.push('-i', beat.clip);
      ptsExpr = `${slowFactor}*(PTS-STARTPTS)`;
      modeLabel = `slow-mo ${slowFactor}x (${avail.toFixed(1)}s -> ${renderDur.toFixed(2)}s)`;
    } else {
      inputArgs.push('-stream_loop', '-1');
      if (trimStart > 0 && trimStart < rawClipDur * 0.6) inputArgs.push('-ss', trimStart.toFixed(3));
      inputArgs.push('-t', (renderDur + 0.5).toFixed(3), '-i', beat.clip);
      modeLabel = `loop (${rawClipDur.toFixed(1)}s -> ${renderDur.toFixed(2)}s)`;
    }

    console.log(
      `[assemble] Shot ${idx + 1}: ${path.basename(beat.clip)} | slot=${timelineDur.toFixed(2)}s | ${modeLabel} | punch=${doPunch ? 'ON' : 'off'}`
    );

    const baseLabel = `s${idx}_base`;
    const outLabel = `shot_${idx}`;
    filterParts.push(
      `[${idx}:v]setpts=${ptsExpr},fps=${FPS},trim=start=0:duration=${renderDur.toFixed(4)},setpts=PTS-STARTPTS[${baseLabel}]`
    );

    if (doPunch) {
      const mid = snapFrame(renderDur / 2, FPS);
      const aIn = `s${idx}_a_in`;
      const bIn = `s${idx}_b_in`;
      const aOut = `s${idx}_a`;
      const bOut = `s${idx}_b`;
      filterParts.push(`[${baseLabel}]split=2[${aIn}][${bIn}]`);
      filterParts.push(
        `[${aIn}]trim=start=0:end=${mid.toFixed(4)},setpts=PTS-STARTPTS,scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1[${aOut}]`
      );
      filterParts.push(
        `[${bIn}]trim=start=${mid.toFixed(4)}:end=${renderDur.toFixed(4)},setpts=PTS-STARTPTS,scale=${ZW}:${ZH}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1[${bOut}]`
      );
      filterParts.push(
        `[${aOut}][${bOut}]concat=n=2:v=1:a=0,fps=${FPS},settb=1/${FPS},format=yuv420p,setsar=1[${outLabel}]`
      );
    } else {
      filterParts.push(
        `[${baseLabel}]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},settb=1/${FPS},format=yuv420p,setsar=1[${outLabel}]`
      );
    }

    shotLabels.push(outLabel);
  });

  // Chain shots with xfade transitions OR clean hard-cut concat
  if (shotLabels.length === 1) {
    filterParts.push(`[${shotLabels[0]}]null[vout]`);
  } else if (T > 0) {
    let prevLabel = shotLabels[0];
    let cumulativeOffset = 0;
    let lastPicked = '';

    for (let i = 1; i < shotLabels.length; i++) {
      cumulativeOffset += shotTimelineDurs[i - 1];
      const offset = snapFrame(cumulativeOffset, FPS);
      let trName = rawTransition;
      if (rawTransition === 'random') {
        const pool = RANDOM_POOL.filter((t) => t !== lastPicked);
        trName = pool[Math.floor(Math.random() * pool.length)];
        lastPicked = trName;
      } else if (!VALID_XFADES.includes(trName)) {
        trName = 'fade';
      }
      const nextOut = i === shotLabels.length - 1 ? 'vout' : `xf_${i}`;
      console.log(`[assemble] Transition ${i}->${i + 1}: xfade=${trName} (${T.toFixed(2)}s @ ${offset.toFixed(2)}s)`);
      filterParts.push(
        `[${prevLabel}][${shotLabels[i]}]xfade=transition=${trName}:duration=${T.toFixed(4)}:offset=${offset.toFixed(4)},settb=1/${FPS},format=yuv420p[${nextOut}]`
      );
      prevLabel = nextOut;
    }
  } else {
    const concatInputs = shotLabels.map((l) => `[${l}]`).join('');
    filterParts.push(
      `${concatInputs}concat=n=${shotLabels.length}:v=1:a=0,fps=${FPS},format=yuv420p[vout]`
    );
  }

  const filterComplex = filterParts.join(';\n');
  console.log(
    `[assemble] Rendering ${beats.length} shot (${totalTargetDur.toFixed(2)}s target, transisi=${T > 0 ? `${rawTransition} ${T.toFixed(2)}s` : 'none'}) -> ${opts.out}`
  );

  const ffArgs = [
    '-y',
    ...inputArgs,
    '-filter_complex', filterComplex,
    '-map', '[vout]',
    '-c:v', 'libx264',
    '-profile:v', 'main',
    '-level:v', '4.1',
    '-preset', 'fast',
    '-crf', '18',
    '-r', String(FPS),
    '-g', String(FPS),
    '-movflags', '+faststart',
    '-an',
    opts.out,
  ];

  const run = spawnSync(FFMPEG_PATH, ffArgs, { stdio: 'inherit' });
  if (run.status !== 0 || !fs.existsSync(opts.out)) {
    throw new Error(`FFmpeg assemble failed with code ${run.status}`);
  }
  const outDur = probeDuration(opts.out);
  console.log(`[assemble] Selesai! Durasi output: ${outDur.toFixed(2)}s (target ${totalTargetDur.toFixed(2)}s)`);
}

try {
  main();
} catch (err) {
  console.error('[assemble] Error:', err.message);
  process.exit(1);
}
