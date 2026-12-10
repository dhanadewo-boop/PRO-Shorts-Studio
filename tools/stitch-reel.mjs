#!/usr/bin/env node
/**
 * Master Stitcher + True Continuous Crossfade Audio Mixer + Zero-Reuse Auditor for Reel Economy
 *
 * 1. Audits all chapter timelines for ZERO visual reuse (photos, videos, animations).
 * 2. Concatenates Cold Open (opt1 or opt2) + segments/ch01..ch10.mp4 video tracks via `-c:v copy` (0% video re-encode!).
 * 3. Builds ONE seamless continuous 15:55 Master Audio Mix:
 *    - Continuous VO bus (all 11 chapter MP3s placed at exact segment starts, normalized to -15 LUFS)
 *    - All chapter SFX cues placed at exact global timestamps (segmentStart + cue.time)
 *    - 5 Continuous Scott Buckley BGM Acts joined with TRUE 3.0s overlap `acrossfade` (c1=qsin:c2=qsin) — ZERO dips/glitches!
 *    - 1 uninterrupted archival vinyl room-tone bed from 0:00 to end
 *
 * Usage:
 *   node tools/stitch-reel.mjs --ep channels/reel-economy/ep01-1929-crash [--opening opt1|opt2] [--audit-only]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = path.join(__dirname, 'ffmpeg.exe');
const SAFE_THREADS = String(Math.max(2, Math.min(4, Math.floor((os.cpus()?.length || 4) / 2))));

function parseArgs(argv) {
  const opts = { ep: '', opening: 'opt2', out: '', mode: 'copy', videoIn: '', auditOnly: false, exportMetaOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ep') opts.ep = path.resolve(argv[++i] || '');
    else if (a === '--opening') opts.opening = (argv[++i] || 'opt2').toLowerCase();
    else if (a === '--out') opts.out = path.resolve(argv[++i] || '');
    else if (a === '--mode') opts.mode = (argv[++i] || 'copy').toLowerCase();
    else if (a === '--video-in') opts.videoIn = path.resolve(argv[++i] || '');
    else if (a === '--audit-only') opts.auditOnly = true;
    else if (a === '--export-meta') opts.exportMetaOnly = true;
  }
  return opts;
}

function fmtSrtTime(sec) {
  const s = Math.max(0, Number(sec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(Math.min(999, ms)).padStart(3, '0')}`;
}

export function exportChaptersAndSrt(epDir, entries) {
  const outDir = path.join(epDir, 'output');
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Exact YouTube chapters.txt from actual segment durations
  const chapterLines = entries.map((e, idx) => {
    const title = idx === 0
      ? (e.tl.chapterTitle || 'Introduction')
      : (e.tl.chapterTitle || e.label.replace(/^ch\d+[-_]?/i, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
    return `${fmtTime(e.start)} ${title}`;
  });
  const chaptersPath = path.join(outDir, 'chapters.txt');
  fs.writeFileSync(chaptersPath, chapterLines.join('\n') + '\n', 'utf8');

  // 2. Clean English Soft-CC subtitles-en.srt (for YouTube CC tab, NOT burned into video!)
  const alignDir = path.join(epDir, 'vo-align');
  const alignFiles = fs.existsSync(alignDir) ? fs.readdirSync(alignDir).filter((f) => f.endsWith('.json')) : [];
  const cues = [];

  for (const e of entries) {
    const voBase = e.tl.vo ? path.basename(String(e.tl.vo), path.extname(String(e.tl.vo))) : '';
    let alignPath = voBase ? path.join(alignDir, `${voBase}.json`) : '';
    if (!alignPath || !fs.existsSync(alignPath)) {
      const chNum = e.label.match(/ch(\d+)/i)?.[1] || (e.label.toLowerCase().includes('cold') ? '00' : '');
      const matched = chNum ? alignFiles.find((f) => f.startsWith(`${chNum}_`) || f.startsWith(`${chNum}.`)) : '';
      if (matched) alignPath = path.join(alignDir, matched);
    }
    if (!alignPath || !fs.existsSync(alignPath)) continue;

    let words = [];
    try {
      const raw = JSON.parse(fs.readFileSync(alignPath, 'utf8'));
      words = Array.isArray(raw.words) ? raw.words : [];
    } catch {
      continue;
    }

    // Group words into clean readable 8-12 word / <=4.5s YouTube CC lines (split on sentence punctuation)
    let buf = [];
    const flush = () => {
      if (!buf.length) return;
      const start = e.start + Number(buf[0].start || 0);
      const end = e.start + Math.max(Number(buf[buf.length - 1].end || 0), Number(buf[0].start || 0) + 0.6);
      const text = buf.map((w) => String(w.word || '').trim()).filter(Boolean).join(' ').replace(/\s+([,.;:!?])/g, '$1');
      if (text) cues.push({ start, end, text });
      buf = [];
    };

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (!w?.word) continue;
      if (buf.length > 0) {
        const prevEnd = Number(buf[buf.length - 1].end || 0);
        const curStart = Number(w.start || prevEnd);
        const span = curStart - Number(buf[0].start || 0);
        const charLen = buf.map((x) => x.word).join(' ').length;
        if (curStart - prevEnd > 0.65 || span > 4.2 || charLen > 68 || buf.length >= 12) {
          flush();
        }
      }
      buf.push(w);
      if (/[.!?]["']?$/.test(String(w.word).trim()) && buf.length >= 4) {
        flush();
      }
    }
    flush();
  }

  let srtPath = '';
  if (cues.length > 0) {
    srtPath = path.join(outDir, 'subtitles-en.srt');
    const blocks = cues.map((c, idx) => {
      const nextStart = cues[idx + 1]?.start;
      const safeEnd = nextStart ? Math.min(c.end, Math.max(c.start + 0.3, nextStart - 0.04)) : c.end;
      return `${idx + 1}\n${fmtSrtTime(c.start)} --> ${fmtSrtTime(safeEnd)}\n${c.text}`;
    });
    fs.writeFileSync(srtPath, blocks.join('\n\n') + '\n', 'utf8');
  }
  return { chaptersPath, srtPath, cueCount: cues.length };
}

function probeDuration(filePath) {
  const res = spawnSync(FFMPEG, ['-i', filePath], { encoding: 'utf8' });
  const m = (res.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function fmtTime(sec) {
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function auditZeroReuse(epDir, opening = 'opt1') {
  const tlFiles = [];
  const openTl = opening === 'opt2' ? 'timeline-cold-open-opt2.json' : 'timeline-cold-open-opt1.json';
  if (fs.existsSync(path.join(epDir, openTl))) tlFiles.push(openTl);
  const chTls = fs.readdirSync(epDir)
    .filter((f) => /^timeline-ch\d+.*\.json$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  tlFiles.push(...chTls);

  const usage = {};
  let totalShots = 0;
  for (const f of tlFiles) {
    const tl = JSON.parse(fs.readFileSync(path.join(epDir, f), 'utf8'));
    for (const s of (tl.shots || [])) {
      totalShots++;
      const key = s.src || s.animFile || `anim:${s.id}`;
      if (!usage[key]) usage[key] = [];
      usage[key].push(`${f.replace(/^timeline-|\.json$/g, '')}:${s.id}`);
    }
  }
  const duplicates = Object.entries(usage)
    .filter(([, locs]) => locs.length > 1)
    .map(([asset, locs]) => ({ asset, count: locs.length, locations: locs }));
  return { totalShots, uniqueAssets: Object.keys(usage).length, duplicates };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.ep) {
    console.error('Usage: node tools/stitch-reel.mjs --ep <episode-dir> [--opening opt1|opt2] [--audit-only]');
    process.exit(1);
  }

  // 1. Zero-Reuse Audit
  const audit = auditZeroReuse(opts.ep, opts.opening);
  console.log(`[Audit] Shots: ${audit.totalShots} | Unique visuals: ${audit.uniqueAssets} | Reused assets: ${audit.duplicates.length}`);
  if (audit.duplicates.length > 0) {
    for (const d of audit.duplicates) {
      console.warn(`  [REUSE ${d.count}x] ${d.asset} -> ${d.locations.join(', ')}`);
    }
  } else {
    console.log('  [PASS] 0% visual reuse across the entire episode!');
  }
  if (opts.auditOnly) return;

  const outDir = path.join(opts.ep, 'output');
  const segDir = path.join(outDir, 'segments');
  const openTlName = opts.opening === 'opt2' ? 'timeline-cold-open-opt2.json' : 'timeline-cold-open-opt1.json';
  const openMp4Name = opts.opening === 'opt2' ? 'cold-open-opt2-vector.mp4' : 'cold-open-opt1-archival.mp4';

  // Match each rendered segment with its timeline JSON
  const entries = [];
  const openMp4 = path.join(outDir, openMp4Name);
  const openTlPath = path.join(opts.ep, openTlName);
  if (fs.existsSync(openMp4) && fs.existsSync(openTlPath)) {
    entries.push({ label: `Cold Open (${opts.opening})`, mp4: openMp4, tl: JSON.parse(fs.readFileSync(openTlPath, 'utf8')) });
  }

  // Match each chapter timeline (1 timeline -> 1 canonical segment; never duplicate chapters!)
  const chTimelines = fs.readdirSync(opts.ep)
    .filter((t) => /^timeline-ch\d+.*\.json$/i.test(t))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const segFiles = fs.existsSync(segDir)
    ? fs.readdirSync(segDir).filter((f) => /\.mp4$/i.test(f))
    : [];

  for (const tlName of chTimelines) {
    const numMatch = tlName.match(/^timeline-ch(\d+)/i);
    if (!numMatch) continue;
    const chTag = `ch${numMatch[1]}`;
    const canonical = `${chTag}.mp4`;
    const picked =
      segFiles.find((f) => f.toLowerCase() === canonical.toLowerCase()) ||
      segFiles.find((f) => new RegExp(`^ch0?${Number(numMatch[1])}(?:[-_.]|\\.mp4$)`, 'i').test(f));
    if (!picked) {
      throw new Error(`Missing rendered segment for ${tlName} (expected ${canonical} in ${segDir})`);
    }
    entries.push({
      label: tlName.replace(/^timeline-|\.json$/g, ''),
      mp4: path.join(segDir, picked),
      tl: JSON.parse(fs.readFileSync(path.join(opts.ep, tlName), 'utf8')),
    });
  }

  if (entries.length === 0) throw new Error('No chapter segments found to stitch.');

  // 2. Concatenate video-only via stream copy (0% video re-encode!)
  const listPath = path.join(outDir, '.stitch-list.txt');
  const tmpVid = path.join(outDir, '.stitch-video-only.mp4');
  fs.writeFileSync(
    listPath,
    entries.map((e) => `file '${e.mp4.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n') + '\n',
    'utf8'
  );

  let cursor = 0;
  console.log(`[Stitch] Computing exact chapter boundaries for ${entries.length} segment(s)...`);
  for (const e of entries) {
    e.start = cursor;
    e.dur = probeDuration(e.mp4);
    e.end = cursor + e.dur;
    console.log(`  [${fmtTime(e.start)}] ${e.label} (${e.dur.toFixed(2)}s)`);
    cursor = e.end;
  }
  const totalDur = cursor;

  // Always export accurate YouTube chapters.txt + clean English Soft-CC subtitles-en.srt (NOT burned into video!)
  const meta = exportChaptersAndSrt(opts.ep, entries);
  console.log(`[Meta] Exported chapters.txt (${entries.length} chapters)${meta.srtPath ? ` + subtitles-en.srt (${meta.cueCount} cues)` : ''}`);
  if (opts.exportMetaOnly) return;

  let videoSource = tmpVid;
  let useConcatInput = false;
  if (opts.videoIn && fs.existsSync(opts.videoIn)) {
    fs.rmSync(listPath, { force: true });
    videoSource = opts.videoIn;
    console.log(`[Stitch] Reusing existing video stream (-c:v copy, audio-only remux): ${path.basename(videoSource)}`);
  } else if (opts.mode === 'youtube') {
    useConcatInput = true;
    videoSource = listPath;
    console.log('[Stitch] Decoding concat segments directly for uniform YouTube-spec yuv420p(tv, bt709) encode...');
  } else {
    console.log('[Stitch] Concatenating 1080p video track (-c:v copy, zero re-encode)...');
    const vidRes = spawnSync(
      FFMPEG,
      ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listPath, '-an', '-c:v', 'copy', tmpVid],
      { encoding: 'utf8' }
    );
    fs.rmSync(listPath, { force: true });
    if (vidRes.status !== 0) throw new Error(`Video concat failed:\n${vidRes.stderr}`);
  }

  // 3. Group consecutive chapters sharing the SAME BGM file into Continuous Musical Acts!
  const acts = [];
  for (const e of entries) {
    const bgmFile = e.tl.bgm ? path.resolve(opts.ep, e.tl.bgm) : '';
    const prev = acts[acts.length - 1];
    if (prev && prev.bgmFile === bgmFile) {
      prev.end = e.end;
      prev.dur = prev.end - prev.start;
    } else {
      acts.push({
        bgmFile,
        bgmStart: Number(e.tl.bgmStart || 0),
        bgmDb: Number(e.tl.bgmDb ?? -22),
        start: e.start,
        end: e.end,
        dur: e.dur,
      });
    }
  }
  console.log(`[Stitch] Building ${acts.length} Continuous BGM Act(s) with TRUE 3.0s overlap crossfade...`);
  acts.forEach((a, i) => {
    console.log(`  Act ${i + 1}: [${fmtTime(a.start)}–${fmtTime(a.end)}] ${path.basename(a.bgmFile)} (offset ${a.bgmStart}s, dur ${a.dur.toFixed(1)}s)`);
  });

  // 4. Build single FFmpeg Master Audio Pass (VO bus + Continuous Crossfaded BGM + Continuous Vinyl + Global SFX)
  const ffArgs = ['-y', '-v', 'error', ...(useConcatInput ? ['-f', 'concat', '-safe', '0'] : []), '-i', videoSource];
  const filterParts = [];
  let inIdx = 1;

  // 4a. VO Bus: place each chapter's original VO MP3 at exact e.start ms -> sum -> normalize VO ONLY to -15 LUFS
  const voLabels = [];
  for (let i = 0; i < entries.length; i++) {
    const voFile = path.resolve(opts.ep, entries[i].tl.vo);
    ffArgs.push('-i', voFile);
    const delayMs = Math.max(0, Math.round(entries[i].start * 1000));
    filterParts.push(`[${inIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${delayMs}|${delayMs}[vop${i}]`);
    voLabels.push(`[vop${i}]`);
    inIdx++;
  }
  filterParts.push(
    `${voLabels.join('')}amix=inputs=${voLabels.length}:duration=longest:dropout_transition=0:normalize=0,` +
    `highpass=f=80,equalizer=f=130:t=q:w=1.2:g=1.5,loudnorm=I=-15:TP=-1.5:LRA=7,` +
    `apad=whole_dur=${totalDur.toFixed(3)},atrim=0:${totalDur.toFixed(3)}[vo_master]`
  );

  // 4b. Continuous BGM Acts with TRUE 3.0s overlap `acrossfade`!
  const xfade = 3.0;
  const actLabels = [];
  for (let i = 0; i < acts.length; i++) {
    const a = acts[i];
    // Add overlap tail/lead so acrossfade preserves exact total length!
    const needDur = a.dur + (i < acts.length - 1 ? xfade : 0);
    ffArgs.push('-stream_loop', '-1', '-ss', String(a.bgmStart), '-i', a.bgmFile);
    let chain = `[${inIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:${needDur.toFixed(3)},asetpts=PTS-STARTPTS,volume=${a.bgmDb}dB`;
    if (i === 0) chain += `,afade=t=in:st=0:d=1.2:curve=qsin`;
    if (i === acts.length - 1) chain += `,afade=t=out:st=${Math.max(0, needDur - 3.2).toFixed(2)}:d=3.2:curve=qsin`;
    chain += `[act${i}]`;
    filterParts.push(chain);
    actLabels.push(`[act${i}]`);
    inIdx++;
  }
  let bgmLabel = actLabels[0];
  for (let i = 1; i < actLabels.length; i++) {
    const nextLbl = i === actLabels.length - 1 ? '[bgm_raw]' : `[bgm_m${i}]`;
    filterParts.push(`${bgmLabel}${actLabels[i]}acrossfade=d=${xfade.toFixed(1)}:c1=qsin:c2=qsin${nextLbl}`);
    bgmLabel = nextLbl;
  }
  if (actLabels.length === 1) {
    filterParts.push(`${bgmLabel}acopy[bgm_raw]`);
  }
  // Apply smooth ramped silenceDrops from all chapters globally on [bgm_raw]
  let bgmDropChain = `[bgm_raw]atrim=0:${totalDur.toFixed(3)},asetpts=PTS-STARTPTS`;
  for (const e of entries) {
    const baseDb = Number(e.tl.bgmDb ?? -22);
    for (const drop of (e.tl.silenceDrops || [])) {
      const s = e.start + Number(drop.start);
      const en = e.start + Number(drop.end);
      const rDown = 0.35, rUp = 0.45;
      const dropLin = Math.pow(10, (Number(drop.db ?? -34) - baseDb) / 20);
      const minG = Math.max(0.10, Math.min(1, dropLin)).toFixed(4);
      const delta = (1 - Number(minG)).toFixed(4);
      const expr =
        `if(lt(t,${(s - rDown).toFixed(2)}),1,` +
        `if(lt(t,${s.toFixed(2)}),1-${delta}*(t-${(s - rDown).toFixed(2)})/${rDown},` +
        `if(lt(t,${en.toFixed(2)}),${minG},` +
        `if(lt(t,${(en + rUp).toFixed(2)}),${minG}+${delta}*(t-${en.toFixed(2)})/${rUp},1))))`;
      bgmDropChain += `,volume='${expr}':eval=frame`;
    }
  }
  bgmDropChain += `[bgm_master]`;
  filterParts.push(bgmDropChain);

  // 4c. Single continuous uninterrupted Vinyl Room Tone from 0:00 to end!
  const masterMix = ['[vo_master]', '[bgm_master]'];
  const firstVinyl = entries[0].tl.vinylBed ? path.resolve(opts.ep, entries[0].tl.vinylBed) : '';
  if (firstVinyl && fs.existsSync(firstVinyl)) {
    ffArgs.push('-stream_loop', '-1', '-i', firstVinyl);
    filterParts.push(
      `[${inIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:${totalDur.toFixed(3)},asetpts=PTS-STARTPTS,` +
      `volume=-41dB,afade=t=in:st=0:d=1.0,afade=t=out:st=${Math.max(0, totalDur - 2.5).toFixed(2)}:d=2.5[vin_master]`
    );
    masterMix.push('[vin_master]');
    inIdx++;
  }

  // 4d. All selective SFX cues placed at exact global timestamps (e.start + cue.time)
  let sfxCount = 0;
  for (const e of entries) {
    for (const cue of (e.tl.sfx || [])) {
      const sPath = path.resolve(opts.ep, cue.file);
      if (!fs.existsSync(sPath)) continue;
      ffArgs.push('-i', sPath);
      const delayMs = Math.max(0, Math.round((e.start + Number(cue.time || 0)) * 1000));
      const db = Number(cue.db ?? -14);
      filterParts.push(`[${inIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=${db}dB,adelay=${delayMs}|${delayMs}[sfx${sfxCount}]`);
      masterMix.push(`[sfx${sfxCount}]`);
      sfxCount++;
      inIdx++;
    }
  }

  filterParts.push(
    `${masterMix.join('')}amix=inputs=${masterMix.length}:duration=first:dropout_transition=0:normalize=0,` +
    `alimiter=limit=0.95:attack=5:release=50[aout]`
  );

  // Write complex filtergraph to temp script file (avoids Windows command-line length limits!)
  const fgPath = path.join(outDir, '.master-audio-filter.txt');
  fs.writeFileSync(fgPath, filterParts.join(';\n'), 'utf8');

  const epPrefix = path.basename(opts.ep).match(/^(ep\d+)/i)?.[1]?.toLowerCase() || 'ep01';
  const outPath = opts.out || path.join(
    outDir,
    opts.mode === 'youtube' ? `${epPrefix}-final-${opts.opening}-1080p-youtube.mp4` : `${epPrefix}-final-${opts.opening}-1080p.mp4`
  );
  const videoEncArgs = opts.mode === 'youtube'
    ? [
        '-vf', 'scale=in_range=auto:out_range=tv,format=yuv420p',
        '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.1',
        '-preset', 'veryfast', '-crf', '23', '-maxrate', '2400k', '-bufsize', '4800k',
        '-g', '120', '-threads', SAFE_THREADS,
        '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      ]
    : ['-c:v', 'copy'];

  ffArgs.push(
    '-filter_complex_script', fgPath,
    '-map', '0:v', '-map', '[aout]',
    ...videoEncArgs,
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
    '-movflags', '+faststart',
    '-t', totalDur.toFixed(3),
    outPath
  );

  console.log(`[Stitch] Mixing Continuous Master Audio (${entries.length} VO + ${acts.length} crossfaded BGM acts + ${sfxCount} global SFX)...`);
  const muxRes = spawnSync(FFMPEG, ffArgs, { encoding: 'utf8' });
  fs.rmSync(fgPath, { force: true });
  if (useConcatInput) fs.rmSync(listPath, { force: true });
  if (videoSource === tmpVid) fs.rmSync(tmpVid, { force: true });
  if (muxRes.status !== 0) {
    throw new Error(`Master audio stitch failed:\n${(muxRes.stderr || '').slice(-1400)}`);
  }

  const mb = (fs.statSync(outPath).size / 1024 / 1024).toFixed(2);
  console.log(`[Stitch] SUCCESS! ${outPath} (${mb} MB, ${fmtTime(totalDur)} / ${totalDur.toFixed(2)}s)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error('[Stitch] ERROR:', err.message);
    process.exit(1);
  }
}
