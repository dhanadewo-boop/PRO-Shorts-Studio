#!/usr/bin/env node
/**
 * Global SFX Calibration & Peak Indexer for PRO-Shorts-Studio (All 3 Channels)
 *
 * 1. Normalizes all sounds in `sfx/doc-kit/`, `sfx/psy-kit/`, `sfx/office-kit/` (and boosts overly quiet
 *    files in `sfx/real/` where mean < -26 dB) to a consistent, punchy broadcast level (`max_volume = -1.0 dB`
 *    or `-14 LUFS` ceiling) so NO SFX ever gets buried under -15 LUFS VO + -23 dB BGM.
 * 2. Measures exact duration, onset, peak timestamp (`peakSec`), mean dB, and max dB for every sound across
 *    all core SFX folders and saves `sfx/_sfx-peaks.json` for ±0.03s Peak Pre-Roll Triple-Sync!
 *
 * Usage:
 *   node tools/calibrate-sfx-kit.mjs [--index-only]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');
const FFMPEG = path.join(__dirname, 'ffmpeg.exe');
const SFX_ROOT = path.join(STUDIO_ROOT, 'sfx');
const INDEX_OUT = path.join(SFX_ROOT, '_sfx-peaks.json');

const KIT_DIRS = ['doc-kit', 'psy-kit', 'office-kit'];
const SCAN_DIRS = ['doc-kit', 'psy-kit', 'office-kit', 'real', 'earshot', 'archival', ''];
const indexOnly = process.argv.includes('--index-only');

function analyzeAudio(fullPath) {
  const v = spawnSync(FFMPEG, ['-i', fullPath, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const meanMatch = String(v.stderr || '').match(/mean_volume:\s*([-\d.]+)/);
  const maxMatch = String(v.stderr || '').match(/max_volume:\s*([-\d.]+)/);
  const meanDb = meanMatch ? Number(meanMatch[1]) : -24;
  const maxDb = maxMatch ? Number(maxMatch[1]) : -6;

  const r = spawnSync(FFMPEG, ['-i', fullPath, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], {
    maxBuffer: 50 * 1024 * 1024,
  });
  const buf = r.stdout;
  const n = Math.floor((buf?.length || 0) / 2);
  let maxVal = 0;
  let peakIdx = 0;
  for (let i = 0; i < n; i++) {
    const val = Math.abs(buf.readInt16LE(i * 2));
    if (val > maxVal) {
      maxVal = val;
      peakIdx = i;
    }
  }
  let onsetIdx = 0;
  const thresh = maxVal * 0.15;
  for (let i = 0; i < n; i++) {
    if (Math.abs(buf.readInt16LE(i * 2)) >= thresh) {
      onsetIdx = i;
      break;
    }
  }
  const isSwell = /(?:whoosh|swish|riser|rise|swell)/i.test(path.basename(fullPath));
  const onsetSec = Number((onsetIdx / 16000).toFixed(3));
  const peakSec = Number((peakIdx / 16000).toFixed(3));
  // syncOffsetSec: exact pre-roll delay index!
  // - Swells/whooshes/risers: align their apex (peakSec) onto the visual cut/hit.
  // - Instant hits & foley (paper, drawer, stamp, click, typewriter): align their immediate attack (onset + <=30ms) so they NEVER fire 0.5-1.1s early!
  const syncOffsetSec = isSwell ? peakSec : Number(Math.min(peakSec, onsetSec + 0.03).toFixed(3));
  return {
    dur: Number((n / 16000).toFixed(3)),
    onsetSec,
    peakSec,
    syncOffsetSec,
    kind: isSwell ? 'swell' : 'hit',
    meanDb: Number(meanDb.toFixed(1)),
    maxDb: Number(maxDb.toFixed(1)),
  };
}

function calibrateFile(fullPath, { targetMean = -14.5 } = {}) {
  const before = analyzeAudio(fullPath);
  const isSwell = /(?:whoosh|swish|riser|rise|swell)/i.test(path.basename(fullPath));
  const needsTrim = !isSwell && before.onsetSec > 0.012;
  const needsGain = !(before.meanDb >= -16.5 && before.maxDb >= -3.5 && before.maxDb <= -0.5);
  if (!needsTrim && !needsGain) {
    return { changed: false, before, after: before };
  }
  const desiredGain = needsGain ? Math.min(18, Math.max(-3, targetMean - before.meanDb)) : 0;
  const ext = path.extname(fullPath).toLowerCase();
  const tmp = fullPath.slice(0, -ext.length) + '.__cal_tmp' + ext;
  const trimPrefix = needsTrim ? `atrim=start=${Math.max(0, before.onsetSec - 0.004).toFixed(4)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.004,` : '';
  const af = `${trimPrefix}highpass=f=35,volume=${desiredGain.toFixed(1)}dB,alimiter=limit=0.891:attack=2:release=40:level=false`;
  const args = ['-y', '-v', 'error', '-i', fullPath, '-af', af, '-ar', '44100', '-ac', '2'];
  if (ext === '.wav') args.push('-c:a', 'pcm_s16le', tmp);
  else args.push('-c:a', 'libmp3lame', '-b:a', '192k', tmp);

  const res = spawnSync(FFMPEG, args, { encoding: 'utf8' });
  if (res.status !== 0 || !fs.existsSync(tmp)) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
    throw new Error(`Calibration failed on ${path.basename(fullPath)}: ${res.stderr}`);
  }
  fs.renameSync(tmp, fullPath);
  const after = analyzeAudio(fullPath);
  return { changed: true, before, after };
}

function main() {
  if (!indexOnly) {
    // 1. Calibrate all 3 new channel kits to punchy uniform broadcast loudness
    for (const dir of KIT_DIRS) {
      const fullDir = path.join(SFX_ROOT, dir);
      if (!fs.existsSync(fullDir)) continue;
      const files = fs.readdirSync(fullDir).filter((f) => /\.(wav|mp3)$/i.test(f)).sort();
      let calCount = 0;
      for (const f of files) {
        const res = calibrateFile(path.join(fullDir, f), { targetMean: -14.0 });
        if (res.changed) {
          calCount++;
          console.log(`[CAL] ${dir}/${f.padEnd(22)} ${res.before.meanDb}dB -> ${res.after.meanDb}dB (max ${res.after.maxDb}dB, peak @ ${res.after.peakSec}s)`);
        }
      }
      console.log(`[Kit] ${dir}: ${files.length} files (${calCount} calibrated)`);
    }

    // 2. Boost overly quiet files in sfx/real/ (e.g. newspaper-flip -32.9dB, shutter-click -29.2dB)
    const realDir = path.join(SFX_ROOT, 'real');
    if (fs.existsSync(realDir)) {
      const files = fs.readdirSync(realDir).filter((f) => /\.wav$/i.test(f)).sort();
      for (const f of files) {
        const fp = path.join(realDir, f);
        const st = analyzeAudio(fp);
        if (st.meanDb < -20.5) {
          const res = calibrateFile(fp, { targetMean: -15.5 });
          if (res.changed) {
            console.log(`[BOOST real/] ${f.padEnd(22)} ${res.before.meanDb}dB -> ${res.after.meanDb}dB (peak @ ${res.after.peakSec}s)`);
          }
        }
      }
    }
  }

  // 3. Build unified peak & loudness index for all 3 channels
  const index = { updatedAt: new Date().toISOString(), sounds: {} };
  for (const dir of SCAN_DIRS) {
    const fullDir = dir ? path.join(SFX_ROOT, dir) : SFX_ROOT;
    if (!fs.existsSync(fullDir)) continue;
    const files = fs.readdirSync(fullDir).filter((f) => /\.(wav|mp3)$/i.test(f)).sort();
    for (const f of files) {
      const rel = dir ? `${dir}/${f}` : f;
      index.sounds[rel] = analyzeAudio(path.join(fullDir, f));
    }
  }
  fs.writeFileSync(INDEX_OUT, JSON.stringify(index, null, 2) + '\n', 'utf8');
  console.log(`\n[Index] Wrote ${Object.keys(index.sounds).length} calibrated SFX entries -> ${INDEX_OUT}`);
}

main();
