#!/usr/bin/env node
/**
 * Reusable Long-Form VO Preparation Pipeline for PRO-Shorts-Studio (e.g. Reel Economy).
 *
 * Given an episode folder containing `vo/00_*.mp3`, `vo/01_*.mp3`, ... (and optional `script.txt`),
 * this script automatically:
 *   1. Probes every section duration and merges them with clean silence gaps -> `vo-master.wav`
 *   2. Exports exact YouTube timestamps -> `chapters.txt` & `chapters.json`
 *   3. Runs local Whisper (`engine/align.py`) -> `words.json` (word-level timestamps)
 *   4. Generates `subtitles.srt` (clean captions) & `transcript-timed.txt` (for shot list & SFX sync)
 *
 * Usage:
 *   node tools/prep-longform-vo.mjs channels/reel-economy/ep01-1929-crash [--gap 1.0] [--lang en] [--model base] [--no-align]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');
const CONFIG = JSON.parse(fs.readFileSync(path.join(STUDIO_ROOT, 'config.json'), 'utf8'));

const resolveStudio = (p) => (path.isAbsolute(p) ? p : path.join(STUDIO_ROOT, p));
const FFMPEG = resolveStudio(CONFIG.paths?.ffmpeg || 'tools/ffmpeg.exe');
const PYTHON = resolveStudio(CONFIG.paths?.python || 'python');
const ALIGN_PY = path.join(STUDIO_ROOT, 'engine', 'align.py');

function parseArgs(argv) {
  const opts = { epDir: '', gap: 1.0, lang: 'en', model: CONFIG.whisper?.defaultModel || 'base', noAlign: false, keepWav: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--gap') opts.gap = Math.max(0, Number(argv[++i]) || 1.0);
    else if (a === '--lang') opts.lang = argv[++i] || 'en';
    else if (a === '--model') opts.model = argv[++i] || 'base';
    else if (a === '--no-align') opts.noAlign = true;
    else if (a === '--keep-wav') opts.keepWav = true;
    else if (!opts.epDir) opts.epDir = a;
  }
  return opts;
}

function probeDuration(filePath) {
  const res = spawnSync(FFMPEG, ['-i', filePath], { encoding: 'utf8' });
  const m = (res.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) throw new Error(`Could not read duration for ${filePath}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function fmtChapterTime(sec) {
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function fmtSrtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const rem = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(rem).padStart(3, '0')}`;
}

function humanizeSectionName(filename) {
  const stem = filename.replace(/\.[^.]+$/, '').replace(/^\d+[_-]+/, '');
  return stem
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function buildSrtAndTranscript(words, chapters) {
  // Group words into crisp subtitle cues (max 8 words, max ~42 chars, or break on pause >= 0.45s)
  const cues = [];
  let cur = [];
  let curLen = 0;

  const flush = () => {
    if (cur.length === 0) return;
    cues.push({
      start: cur[0].start,
      end: cur[cur.length - 1].end,
      text: cur.map((w) => w.word).join(' '),
    });
    cur = [];
    curLen = 0;
  };

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = cur.length > 0 ? cur[cur.length - 1] : null;
    const pause = prev ? w.start - prev.end : 0;
    const wouldLen = curLen + (curLen ? 1 : 0) + w.word.length;

    if (cur.length > 0 && (pause >= 0.45 || cur.length >= 8 || wouldLen > 42)) {
      flush();
    }
    cur.push(w);
    curLen = cur.map((x) => x.word).join(' ').length;
  }
  flush();

  const srtLines = cues.map((c, idx) => `${idx + 1}\n${fmtSrtTime(c.start)} --> ${fmtSrtTime(c.end)}\n${c.text}\n`);

  // Timed transcript grouped by chapter + ~10s / cue lines for easy shot-list & SFX mapping
  const trLines = [];
  let chIdx = 0;
  for (const c of cues) {
    while (chIdx < chapters.length && c.start >= chapters[chIdx].start - 0.15) {
      trLines.push(`\n=== [${chapters[chIdx].timestamp}] ${chapters[chIdx].title.toUpperCase()} ===`);
      chIdx++;
    }
    trLines.push(`[${fmtChapterTime(c.start)}] ${c.text}`);
  }

  return { srt: srtLines.join('\n'), transcript: trLines.join('\n').trim() + '\n', cueCount: cues.length };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.epDir) {
    console.error('Usage: node tools/prep-longform-vo.mjs <episode-dir> [--gap 1.0] [--lang en] [--model base]');
    process.exit(1);
  }

  const epDir = path.resolve(opts.epDir);
  const voDir = path.join(epDir, 'vo');
  if (!fs.existsSync(voDir)) {
    throw new Error(`VO folder not found: ${voDir}`);
  }

  const files = fs
    .readdirSync(voDir)
    .filter((f) => /\.(mp3|wav|m4a|ogg)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  if (files.length === 0) {
    throw new Error(`No audio files found in ${voDir}`);
  }

  console.log(`[VO Prep] Found ${files.length} section(s) in ${voDir} (gap=${opts.gap}s)`);

  // 1. Probe durations & compute exact chapter timestamps
  const chapters = [];
  let cursor = 0;
  for (let i = 0; i < files.length; i++) {
    const full = path.join(voDir, files[i]);
    const dur = probeDuration(full);
    chapters.push({
      index: i,
      file: files[i],
      title: humanizeSectionName(files[i]),
      start: Number(cursor.toFixed(3)),
      end: Number((cursor + dur).toFixed(3)),
      duration: Number(dur.toFixed(3)),
      timestamp: fmtChapterTime(cursor),
    });
    cursor += dur + (i < files.length - 1 ? opts.gap : 0);
  }
  const totalDur = Number(cursor.toFixed(3));

  // 2. Concatenate into compact 192kbps CBR MP3 (`vo-master.mp3`, ~22 MB vs 160 MB WAV) — or WAV with --keep-wav
  const voMasterMp3 = path.join(epDir, 'vo-master.mp3');
  const voMasterWav = path.join(epDir, 'vo-master.wav');
  const voMaster = opts.keepWav ? voMasterWav : voMasterMp3;
  const ffArgs = ['-y', '-v', 'error'];
  files.forEach((f) => ffArgs.push('-i', path.join(voDir, f)));
  const filterParts = [];
  const concatInputs = [];
  for (let i = 0; i < files.length; i++) {
    filterParts.push(`[${i}:a]aformat=sample_fmts=s16:sample_rates=44100:channel_layouts=stereo[a${i}]`);
    concatInputs.push(`[a${i}]`);
    if (i < files.length - 1 && opts.gap > 0) {
      filterParts.push(`anullsrc=r=44100:cl=stereo,atrim=0:${opts.gap.toFixed(3)}[g${i}]`);
      concatInputs.push(`[g${i}]`);
    }
  }
  filterParts.push(`${concatInputs.join('')}concat=n=${concatInputs.length}:v=0:a=1[out]`);
  if (opts.keepWav) {
    ffArgs.push('-filter_complex', filterParts.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', voMaster);
  } else {
    ffArgs.push('-filter_complex', filterParts.join(';'), '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '192k', voMaster);
  }

  console.log(`[VO Prep] Merging ${files.length} sections -> ${path.basename(voMaster)} (${fmtChapterTime(totalDur)})...`);
  const merge = spawnSync(FFMPEG, ffArgs, { encoding: 'utf8' });
  if (merge.status !== 0) {
    throw new Error(`ffmpeg merge failed:\n${merge.stderr}`);
  }

  // 3. Write chapters.txt & chapters.json
  const chaptersTxt = chapters.map((c) => `${c.timestamp} ${c.title}`).join('\n') + '\n';
  fs.writeFileSync(path.join(epDir, 'chapters.txt'), chaptersTxt, 'utf8');
  fs.writeFileSync(
    path.join(epDir, 'chapters.json'),
    JSON.stringify({ total_duration: totalDur, gap_sec: opts.gap, chapters }, null, 2),
    'utf8'
  );
  console.log(`[VO Prep] Saved chapters.txt & chapters.json (${chapters.length} chapters)`);

  if (opts.noAlign) {
    console.log('[VO Prep] Skipping Whisper alignment (--no-align). Done!');
    return;
  }

  // 4. Run local Whisper engine/align.py
  const wordsJson = path.join(epDir, 'words.json');
  const scriptTxt = path.join(epDir, 'script.txt');
  const pyArgs = [ALIGN_PY, '--audio', voMaster, '--out', wordsJson, '--lang', opts.lang, '--model', opts.model];
  if (fs.existsSync(scriptTxt)) {
    pyArgs.push('--script', scriptTxt);
    console.log(`[VO Prep] Aligning with reference script -> ${scriptTxt}`);
  }

  const pyBin = fs.existsSync(PYTHON) ? PYTHON : 'python';
  console.log(`[VO Prep] Running Whisper (${opts.model}, lang=${opts.lang}) via ${pyBin}...`);
  const align = spawnSync(pyBin, pyArgs, { stdio: 'inherit' });
  if (align.status !== 0) {
    throw new Error(`Whisper align.py exited with code ${align.status}`);
  }

  // 5. Generate subtitles.srt & transcript-timed.txt from words.json
  const data = JSON.parse(fs.readFileSync(wordsJson, 'utf8'));
  const { srt, transcript, cueCount } = buildSrtAndTranscript(data.words || [], chapters);
  fs.writeFileSync(path.join(epDir, 'subtitles.srt'), srt, 'utf8');
  fs.writeFileSync(path.join(epDir, 'transcript-timed.txt'), transcript, 'utf8');

  console.log(`[VO Prep] Done! Generated:`);
  console.log(`  - vo-master.wav (${fmtChapterTime(totalDur)})`);
  console.log(`  - chapters.txt & chapters.json`);
  console.log(`  - words.json (${data.word_count} words)`);
  console.log(`  - subtitles.srt (${cueCount} caption cues)`);
  console.log(`  - transcript-timed.txt`);
}

try {
  main();
} catch (err) {
  console.error('[VO Prep] ERROR:', err.message);
  process.exit(1);
}
