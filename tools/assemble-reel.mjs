#!/usr/bin/env node
/**
 * 16:9 Documentary Assembler & Audio Mixer for Reel Economy (PRO-Shorts-Studio)
 *
 * Combines curated archival video clips + Ken Burns animated photos (consistent archival B/W contrast
 * & soft dark vignette) + rendered 2D animations + VO + BGM (with silence drops) + subtle vinyl bed
 * + selective frame-accurate SFX cues -> normalized 1920x1080 30fps MP4 (-15 LUFS).
 *
 * Usage:
 *   node tools/assemble-reel.mjs --timeline channels/reel-economy/ep01-1929-crash/timeline-cold-open.json --out channels/reel-economy/ep01-1929-crash/output/cold-open-preview.mp4
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = path.join(__dirname, 'ffmpeg.exe');
// Cap FFmpeg threads to half CPU cores (2..4) to prevent overheating/PC crashes on long 1080p renders
const SAFE_THREADS = String(Math.max(2, Math.min(4, Math.floor((os.cpus()?.length || 4) / 2))));

function parseArgs(argv) {
  const opts = { timeline: '', out: '', animDir: '', overlaysDir: '', audioOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--timeline') opts.timeline = path.resolve(argv[++i] || '');
    else if (a === '--out') opts.out = path.resolve(argv[++i] || '');
    else if (a === '--anim-dir') opts.animDir = path.resolve(argv[++i] || '');
    else if (a === '--overlays-dir') opts.overlaysDir = path.resolve(argv[++i] || '');
    else if (a === '--audio-only') opts.audioOnly = true;
  }
  return opts;
}

function probeDuration(filePath) {
  const res = spawnSync(FFMPEG, ['-i', filePath], { encoding: 'utf8' });
  const m = (res.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function runFfmpeg(args, label) {
  const res = spawnSync(FFMPEG, args, { encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed (${label}):\n${(res.stderr || '').slice(-1200)}`);
  }
}

function buildArchivalGradeFilter(dateStamp = '', gradeMode = 'archival') {
  const parts = ['format=yuv420p'];
  if (gradeMode === 'modern') {
    // Cinematic modern color grade for "Why It Matters Today" segments
    parts.push(
      'eq=saturation=0.92:contrast=1.08:brightness=-0.02',
      'vignette=angle=PI/4.5'
    );
  } else {
    // Authentic Archival Noir documentary look: desaturated B/W with subtle warm sepia tint,
    // punchy film contrast, soft dark edge vignette, and fine grain.
    parts.push(
      'eq=saturation=0.14:contrast=1.14:brightness=-0.03',
      'colorbalance=rs=0.03:gs=0.01:bs=-0.03',
      'vignette=angle=PI/3.8',
      'noise=alls=2:allf=t'
    );
  }
  if (dateStamp) {
    const escaped = dateStamp.replace(/•/g, '|').replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'");
    parts.push(
      `drawbox=x=72:y=958:w=760:h=54:color=#0D1514@0.78:t=fill`,
      `drawbox=x=72:y=958:w=6:h=54:color=#C83E32@1.0:t=fill`,
      `drawtext=text='${escaped}':x=96:y=975:fontsize=24:fontcolor=#F2E8D5`
    );
  }
  return parts.join(',');
}

// Compact YouTube-ready 1080p preset (~180-250 MB for 15-16 min) + thermal-safe CPU threads
const UNIFORM_ENC = (fps) => [
  '-an',
  '-c:v', 'libx264',
  '-profile:v', 'high',
  '-level:v', '4.1',
  '-preset', 'veryfast',
  '-crf', '23',
  '-maxrate', '2400k',
  '-bufsize', '4800k',
  '-r', String(fps),
  '-video_track_timescale', '30000',
  '-g', String(fps * 4),
  '-threads', SAFE_THREADS,
  '-pix_fmt', 'yuv420p',
  '-color_range', 'tv',
];

function buildOverlayFilterAndInputs(baseLabel, shot, overlaysDir, dur, fps, args) {
  const cues = Array.isArray(shot.emphasis) ? shot.emphasis : [];
  const valid = [];
  cues.forEach((cue, idx) => {
    const pngPath = path.join(overlaysDir, `${shot.id}_e${idx}.png`);
    if (fs.existsSync(pngPath)) valid.push({ cue, pngPath });
  });
  if (valid.length === 0) return { filters: [], outLabel: baseLabel };

  const filters = [];
  let prevLabel = baseLabel;
  valid.forEach((item, k) => {
    const inIdx = k + 1;
    const rawIn = Number(item.cue.in ?? 0.2);
    const rawOut = Number(item.cue.out ?? Math.max(0.4, dur - 0.15));
    const localIn = Math.max(0, rawIn >= shot.start - 0.5 ? rawIn - shot.start : rawIn);
    const localOut = Math.min(dur, rawOut > shot.start ? rawOut - shot.start : rawOut);
    const span = Math.max(0.25, localOut - localIn);
    const fadeD = Math.min(0.22, span * 0.3);
    const fadeOutSt = Math.max(0, localOut - fadeD);

    args.push('-loop', '1', '-t', dur.toFixed(3), '-i', item.pngPath);
    filters.push(
      `[${inIdx}:v]fps=${fps},format=rgba,` +
      `fade=t=in:st=${localIn.toFixed(3)}:d=${fadeD.toFixed(3)}:alpha=1,` +
      `fade=t=out:st=${fadeOutSt.toFixed(3)}:d=${fadeD.toFixed(3)}:alpha=1[ov${k}]`
    );
    const nextLabel = k === valid.length - 1 ? '[vout]' : `[v${k}]`;
    const yExpr = `'if(lt(t,${localIn.toFixed(3)}),14,if(lt(t,${(localIn + fadeD).toFixed(3)}),14*(1-(t-${localIn.toFixed(3)})/${fadeD.toFixed(3)}),0))'`;
    filters.push(
      `${prevLabel}[ov${k}]overlay=x=0:y=${yExpr}:enable='between(t,${localIn.toFixed(3)},${localOut.toFixed(3)})':shortest=1${nextLabel}`
    );
    prevLabel = nextLabel;
  });
  return { filters, outLabel: prevLabel };
}

function renderShotClip(shot, baseDir, animDir, overlaysDir, tmpDir, W, H, fps) {
  const dur = Number((shot.end - shot.start).toFixed(3));
  const outClip = path.join(tmpDir, `${shot.id}.mp4`);

  let baseVf = '';
  let inputArgs = [];

  if (shot.kind === 'anim') {
    const animKey = shot.animFile || `${shot.id}.mp4`;
    const src = path.join(animDir, animKey);
    if (!fs.existsSync(src)) throw new Error(`Missing rendered animation clip: ${src}`);
    inputArgs = ['-i', src];
    baseVf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${fps},tpad=stop_mode=clone:stop_duration=6,format=yuv420p`;
  } else {
    let kind = shot.kind;
    let srcPath = path.resolve(baseDir, shot.src);
    if (kind === 'video' && (!fs.existsSync(srcPath) || fs.statSync(srcPath).size < 20000)) {
      if (shot.fallbackPhoto) {
        kind = 'photo';
        srcPath = path.resolve(baseDir, shot.fallbackPhoto);
        console.log(`[Assemble] Video missing for ${shot.id}, falling back to photo ${shot.fallbackPhoto}`);
      }
    }
    if (!fs.existsSync(srcPath)) throw new Error(`Missing media for ${shot.id}: ${srcPath}`);
    const grade = buildArchivalGradeFilter(shot.dateStamp || '', shot.grade || 'archival');

    if (kind === 'video') {
      const inSec = Number(shot.inSec || 0);
      inputArgs = ['-stream_loop', '-1', '-ss', inSec.toFixed(2), '-i', srcPath];
      baseVf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${fps},${grade}`;
    } else {
      // kind === 'photo': crisp Ken Burns motion (or Netflix-style portrait-frame for vertical historic portraits!)
      const frames = Math.max(1, Math.round(dur * fps));
      const motion = shot.motion || 'zoom-in';
      inputArgs = ['-i', srcPath];
      if (shot.portrait) {
        // Blurred darkened archival backdrop + intact centered framed portrait (ZERO cropped foreheads!)
        const bgFilter = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},gblur=sigma=28,eq=saturation=0.10:brightness=-0.20:contrast=1.08`;
        const fgScaleH = Math.round(H * 0.90);
        const zpFg = `zoompan=z='1.0+0.07*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1280x${fgScaleH}:fps=${fps}`;
        const fgFilter = `scale=-2:${fgScaleH}:force_original_aspect_ratio=decrease,pad=1280:${fgScaleH}:(ow-iw)/2:(oh-ih)/2:color=#000000@0,format=rgba`;
        // Build clean split-and-overlay graph inside baseVf? Use a dedicated pre-composed portrait filter graph!
        const ffPortrait = ['-y', '-v', 'error', '-loop', '1', '-t', dur.toFixed(3), ...inputArgs];
        const fgW = 1040;
        const portraitGraph = [
          `[0:v]split=2[pbg][pfg]`,
          `[pbg]${bgFilter},fps=${fps}[bg_ready]`,
          `[pfg]scale=${fgW}:${fgScaleH}:force_original_aspect_ratio=decrease,pad=iw+10:ih+10:5:5:color=#D4A63A@0.55,format=yuv420p,fps=${fps}[fg_ready]`,
          `[bg_ready][fg_ready]overlay=(W-w)/2:(H-h)/2:shortest=1,${grade}[base]`,
        ];
        const ov = buildOverlayFilterAndInputs('[base]', shot, overlaysDir, dur, fps, ffPortrait);
        const fullGraph = [...portraitGraph, ...ov.filters].join(';');
        ffPortrait.push('-filter_complex', fullGraph, '-map', ov.outLabel, ...UNIFORM_ENC(fps), '-t', dur.toFixed(3), outClip);
        runFfmpeg(ffPortrait, shot.id);
        return outClip;
      }
      let zp = `zoompan=z='1.0+0.12*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
      if (motion === 'zoom-out') {
        zp = `zoompan=z='1.14-0.12*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
      } else if (motion === 'pan-right') {
        zp = `zoompan=z='1.12':x='(iw-iw/zoom)*on/${frames}':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
      } else if (motion === 'pan-left') {
        zp = `zoompan=z='1.12':x='(iw-iw/zoom)*(1-on/${frames})':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
      }
      baseVf = `scale=2200:1238:force_original_aspect_ratio=increase,crop=2200:1238,${zp},${grade}`;
    }
  }

  // Single-pass render: grade + Ken Burns + all emphasis PNG overlays in ONE FFmpeg invocation!
  const ffArgs = ['-y', '-v', 'error', ...inputArgs];
  const ov = buildOverlayFilterAndInputs('[base]', shot, overlaysDir, dur, fps, ffArgs);
  if (ov.filters.length > 0) {
    const graph = [`[0:v]${baseVf}[base]`, ...ov.filters].join(';');
    ffArgs.push('-filter_complex', graph, '-map', ov.outLabel, ...UNIFORM_ENC(fps), '-t', dur.toFixed(3), outClip);
  } else {
    ffArgs.push('-vf', baseVf, ...UNIFORM_ENC(fps), '-t', dur.toFixed(3), outClip);
  }
  runFfmpeg(ffArgs, shot.id);
  return outClip;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.timeline || !opts.out) {
    console.error('Usage: node tools/assemble-reel.mjs --timeline <timeline.json> --out <output.mp4>');
    process.exit(1);
  }

  const baseDir = path.dirname(opts.timeline);
  const animDir = opts.animDir || path.join(baseDir, 'anim');
  const overlaysDir = opts.overlaysDir || path.join(baseDir, 'overlays');
  const tl = JSON.parse(fs.readFileSync(opts.timeline, 'utf8'));
  const W = tl.resolution?.width || 1920;
  const H = tl.resolution?.height || 1080;
  const fps = tl.resolution?.fps || 30;

  const safeTag = path.basename(opts.out, path.extname(opts.out)).replace(/[^a-z0-9_-]+/gi, '_');
  const tmpDir = path.join(baseDir, `.tmp-assemble-${safeTag}-${process.pid}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });

  const voPath = path.resolve(baseDir, tl.vo);
  const voDur = probeDuration(voPath);
  const lastShot = tl.shots[tl.shots.length - 1];
  const padEnd = Number(tl.padEnd ?? 0.4);
  // Match final shot end exactly to VO duration (+padEnd breath/chapter gap)
  const totalDur = Number(Math.max(voDur + padEnd, lastShot.end).toFixed(3));
  lastShot.end = totalDur;

  const videoOnly = path.join(tmpDir, 'video-only.mp4');
  if (opts.audioOnly && fs.existsSync(opts.out)) {
    console.log(`[Assemble] Fast --audio-only remux: reusing video track from ${path.basename(opts.out)} (-c:v copy)...`);
    runFfmpeg(['-y', '-v', 'error', '-i', opts.out, '-an', '-c:v', 'copy', videoOnly], 'strip-video');
  } else {
    // Auto-overlay guard: if any shot defines emphasis cues whose PNG is missing, render overlays automatically!
    const missingOverlays = [];
    for (const shot of tl.shots) {
      const cues = Array.isArray(shot.emphasis) ? shot.emphasis : [];
      cues.forEach((_, idx) => {
        const pngPath = path.join(overlaysDir, `${shot.id}_e${idx}.png`);
        if (!fs.existsSync(pngPath)) missingOverlays.push(path.basename(pngPath));
      });
    }
    if (missingOverlays.length > 0) {
      console.log(`[Assemble] Auto-rendering ${missingOverlays.length} missing overlay PNG(s) via render-reel-overlays.mjs...`);
      const ovScript = path.join(__dirname, 'render-reel-overlays.mjs');
      const ovRes = spawnSync(process.execPath, [ovScript, '--timeline', opts.timeline, '--out', overlaysDir], {
        stdio: 'inherit',
        windowsHide: true,
      });
      if (ovRes.status !== 0) {
        throw new Error(`Auto render-reel-overlays.mjs failed (exit ${ovRes.status})`);
      }
    }

    console.log(`[Assemble] Rendering ${tl.shots.length} shot clips (${W}x${H} @ ${fps}fps, total ${totalDur.toFixed(2)}s)...`);
    const clipPaths = [];
    for (const shot of tl.shots) {
      process.stdout.write(`  - ${shot.id} (${shot.kind}, ${(shot.end - shot.start).toFixed(1)}s)... `);
      const cp = renderShotClip(shot, baseDir, animDir, overlaysDir, tmpDir, W, H, fps);
      clipPaths.push(cp);
      console.log('OK');
    }

    // Concatenate video track cleanly
    const listFile = path.join(tmpDir, 'concat.txt');
    fs.writeFileSync(
      listFile,
      clipPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n') + '\n',
      'utf8'
    );
    console.log('[Assemble] Concatenating video track (zero-reencode stream copy)...');
    runFfmpeg([
      '-y', '-v', 'error',
      '-f', 'concat', '-safe', '0', '-i', listFile,
      '-c:v', 'copy',
      videoOnly,
    ], 'concat');
  }

  // Build layered audio mix:
  // Normalize VO ONLY (-15 LUFS) BEFORE mixing so BGM/vinyl stay rock-solid constant dB with ZERO AGC pumping!
  console.log('[Assemble] Mixing audio (VO -15 LUFS + smooth continuous BGM + vinyl + selective SFX)...');
  const ffArgs = ['-y', '-v', 'error', '-i', videoOnly, '-i', voPath];
  const filterParts = [];
  const mixLabels = ['[vo]'];
  let inputIdx = 2;

  filterParts.push(
    `[1:a]aformat=sample_rates=44100:channel_layouts=stereo,highpass=f=80,equalizer=f=130:t=q:w=1.2:g=1.5,` +
    `loudnorm=I=-15:TP=-1.5:LRA=7,apad=whole_dur=${totalDur.toFixed(3)}[vo]`
  );

  if (tl.bgm) {
    const bgmPath = path.resolve(baseDir, tl.bgm);
    if (fs.existsSync(bgmPath)) {
      const bgmStart = Number(tl.bgmStart || 0);
      const baseDb = Number(tl.bgmDb ?? -22);
      const fadeIn = Number(tl.bgmFadeIn ?? 1.4);
      const fadeOut = Number(tl.bgmFadeOut ?? 1.6);
      ffArgs.push('-stream_loop', '-1', '-ss', String(bgmStart), '-i', bgmPath);

      // Smooth ramped micro-silence drops (0.35s fade-down + 0.45s fade-up, zero hard step jumps!)
      let bgmChain = `[${inputIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:${totalDur.toFixed(3)},asetpts=PTS-STARTPTS,volume=${baseDb}dB`;
      for (const drop of (tl.silenceDrops || [])) {
        const s = Number(drop.start);
        const e = Number(drop.end);
        const rDown = 0.35;
        const rUp = 0.45;
        const effDropDb = Math.max(baseDb - 8, Number(drop.db ?? (baseDb - 6)));
        const dropLin = Math.pow(10, (effDropDb - baseDb) / 20);
        const minG = Math.max(0.08, Math.min(1, dropLin)).toFixed(4);
        const delta = (1 - Number(minG)).toFixed(4);
        const expr =
          `if(lt(t,${(s - rDown).toFixed(2)}),1,` +
          `if(lt(t,${s.toFixed(2)}),1-${delta}*(t-${(s - rDown).toFixed(2)})/${rDown},` +
          `if(lt(t,${e.toFixed(2)}),${minG},` +
          `if(lt(t,${(e + rUp).toFixed(2)}),${minG}+${delta}*(t-${e.toFixed(2)})/${rUp},1))))`;
        bgmChain += `,volume='${expr}':eval=frame`;
      }
      if (fadeIn > 0.02) {
        bgmChain += `,afade=t=in:st=0:d=${fadeIn.toFixed(2)}:curve=qsin`;
      }
      if (fadeOut > 0.02) {
        bgmChain += `,afade=t=out:st=${Math.max(0, totalDur - fadeOut).toFixed(2)}:d=${fadeOut.toFixed(2)}:curve=qsin`;
      }
      bgmChain += `[bgm]`;
      filterParts.push(bgmChain);
      mixLabels.push('[bgm]');
      inputIdx++;
    }
  }

  if (tl.vinylBed) {
    const vPath = path.resolve(baseDir, tl.vinylBed);
    if (fs.existsSync(vPath)) {
      ffArgs.push('-stream_loop', '-1', '-i', vPath);
      filterParts.push(
        `[${inputIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:${totalDur.toFixed(3)},asetpts=PTS-STARTPTS,` +
        `volume=${Number(tl.vinylDb ?? -40)}dB,afade=t=in:st=0:d=0.4,afade=t=out:st=${Math.max(0, totalDur - 0.4).toFixed(2)}:d=0.4[vin]`
      );
      mixLabels.push('[vin]');
      inputIdx++;
    }
  }

  for (let i = 0; i < (tl.sfx || []).length; i++) {
    const cue = tl.sfx[i];
    const sPath = path.resolve(baseDir, cue.file);
    if (!fs.existsSync(sPath)) {
      console.warn(`[Assemble] Skip missing SFX: ${sPath}`);
      continue;
    }
    ffArgs.push('-i', sPath);
    const delayMs = Math.max(0, Math.round(Number(cue.time || 0) * 1000));
    const db = Number(cue.db ?? -12);
    filterParts.push(`[${inputIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=${db}dB,adelay=${delayMs}|${delayMs}[sfx${i}]`);
    mixLabels.push(`[sfx${i}]`);
    inputIdx++;
  }

  // Constant-level mix + gentle brickwall limiter (ZERO loudnorm pumping on BGM!)
  filterParts.push(
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0:normalize=0,` +
    `alimiter=limit=0.95:attack=5:release=50[aout]`
  );

  const tmpOut = path.join(path.dirname(opts.out), `.tmp-mux-${path.basename(opts.out)}-${process.pid}.mp4`);
  ffArgs.push(
    '-filter_complex', filterParts.join(';'),
    '-map', '0:v', '-map', '[aout]',
    '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
    '-movflags', '+faststart',
    '-t', totalDur.toFixed(3),
    tmpOut
  );

  runFfmpeg(ffArgs, 'final-mux');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  // Atomic replace (prevents truncated/partial MP4 if Chrome or another player reads during remux)
  if (fs.existsSync(opts.out)) {
    try { fs.unlinkSync(opts.out); } catch { /* Windows fallback: rename over */ }
  }
  fs.renameSync(tmpOut, opts.out);
  const mb = (fs.statSync(opts.out).size / (1024 * 1024)).toFixed(2);
  console.log(`[Assemble] DONE! ${opts.out} (${mb} MB, ${totalDur.toFixed(2)}s)`);
}

try {
  main();
} catch (err) {
  console.error('[Assemble] ERROR:', err.message);
  process.exit(1);
}
