#!/usr/bin/env node
/**
 * Fast 2-Second 4x4 Visual QA Contact Sheet Generator
 *
 * Extracts N evenly-spaced keyframes via fast single-frame seeks (-ss before -i)
 * so mixed pixel-format / color-range streams (e.g. yuvj420p anim + yuv420p photo)
 * NEVER hang or reset FFmpeg's tile filtergraph.
 *
 * Usage:
 *   node tools/qa-grid.mjs --in channels/reel-economy/ep02-fico-credit-score/output/segments/ch04.mp4
 *   node tools/qa-grid.mjs --in <video.mp4> --out <grid.jpg> --cols 4 --rows 4
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = path.join(__dirname, 'ffmpeg.exe');

function parseArgs(argv) {
  const opts = { in: '', out: '', cols: 4, rows: 4, width: 480, height: 270 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--in') opts.in = path.resolve(argv[++i] || '');
    else if (a === '--out') opts.out = path.resolve(argv[++i] || '');
    else if (a === '--cols') opts.cols = Number(argv[++i]) || 4;
    else if (a === '--rows') opts.rows = Number(argv[++i]) || 4;
  }
  return opts;
}

function probeDuration(file) {
  const res = spawnSync(FFMPEG, ['-hide_banner', '-i', file], { encoding: 'utf8', windowsHide: true });
  const m = (res.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) throw new Error(`Could not probe duration for ${file}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.in || !fs.existsSync(opts.in)) {
    throw new Error('Usage: node tools/qa-grid.mjs --in <video.mp4> [--out <grid.jpg>] [--cols 4 --rows 4]');
  }
  const baseName = path.basename(opts.in, path.extname(opts.in));
  const outPath = opts.out || path.join(path.dirname(opts.in), `_qa_${baseName}_grid.jpg`);
  const totalFrames = opts.cols * opts.rows;
  const dur = probeDuration(opts.in);

  const tmpDir = path.join(path.dirname(outPath), `.tmp-qagrid-${process.pid}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const startPad = Math.min(1.2, dur * 0.03);
    const endPad = Math.min(1.2, dur * 0.03);
    const span = Math.max(0.5, dur - startPad - endPad);
    for (let i = 0; i < totalFrames; i++) {
      const t = startPad + (span * i) / Math.max(1, totalFrames - 1);
      const framePath = path.join(tmpDir, `f${String(i).padStart(2, '0')}.jpg`);
      const r = spawnSync(FFMPEG, [
        '-y', '-ss', t.toFixed(2), '-i', opts.in,
        '-frames:v', '1',
        '-vf', `scale=${opts.width}:${opts.height}:force_original_aspect_ratio=increase,crop=${opts.width}:${opts.height}`,
        '-q:v', '4', framePath, '-loglevel', 'error',
      ], { windowsHide: true });
      if (r.status !== 0) throw new Error(`Frame extract failed at ${t.toFixed(2)}s`);
    }
    const tileRes = spawnSync(FFMPEG, [
      '-y', '-i', path.join(tmpDir, 'f%02d.jpg'),
      '-vf', `tile=${opts.cols}x${opts.rows}`,
      '-frames:v', '1', '-q:v', '3', outPath, '-loglevel', 'error',
    ], { windowsHide: true });
    if (tileRes.status !== 0) throw new Error('Tile compose failed');
    const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`[QA-Grid] Saved ${outPath} (${totalFrames} frames from ${dur.toFixed(2)}s, ${kb} KB)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (err) {
  console.error('[QA-Grid] ERROR:', err.message);
  process.exit(1);
}
