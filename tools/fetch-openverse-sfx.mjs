#!/usr/bin/env node
/**
 * Fetch real CC0 (Public Domain) sound effects via Openverse API (no API key required).
 * Converts downloaded audio to clean 44.1kHz stereo WAV via tools/ffmpeg.exe and logs license metadata.
 *
 * Usage:
 *   node tools/fetch-openverse-sfx.mjs "brass bell ring" --save archival/stock-bell [--max-sec 8] [--pick 1]
 *   node tools/fetch-openverse-sfx.mjs "film projector" --search-only
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');
const SFX_DIR = path.join(STUDIO_ROOT, 'sfx');
const FFMPEG = path.join(__dirname, 'ffmpeg.exe');

function parseArgs(argv) {
  const opts = { query: '', save: '', searchOnly: false, maxSec: 15, pick: 1, trimSec: 0, limit: 12, source: 'wikimedia_audio' };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--save') opts.save = argv[++i] || '';
    else if (a === '--search-only') opts.searchOnly = true;
    else if (a === '--max-sec') opts.maxSec = Number(argv[++i]) || 15;
    else if (a === '--pick') opts.pick = Math.max(1, Number(argv[++i]) || 1);
    else if (a === '--trim') opts.trimSec = Number(argv[++i]) || 0;
    else if (a === '--limit') opts.limit = Number(argv[++i]) || 12;
    else if (a === '--source') opts.source = argv[++i] || '';
    else rest.push(a);
  }
  opts.query = rest.join(' ').trim();
  return opts;
}

async function fetchJsonWithRetry(url, retries = 4) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'PRO-Shorts-Studio/1.0 (CC0 SFX fetcher)' },
    });
    if (res.ok) return await res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      const waitMs = attempt * 1800;
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    throw new Error(`Openverse HTTP ${res.status}: ${await res.text().catch(() => '')}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.query) {
    console.error('Usage: node tools/fetch-openverse-sfx.mjs "<query>" --save <subpath/name> [--trim 4] [--pick 1] [--search-only]');
    process.exit(1);
  }

  const sourceParam = opts.source ? `&source=${encodeURIComponent(opts.source)}` : '';
  const url = `https://api.openverse.org/v1/audio/?q=${encodeURIComponent(opts.query)}&license=cc0${sourceParam}&page_size=${opts.limit}`;
  const data = await fetchJsonWithRetry(url);
  const results = (data.results || []).filter((r) => r.url && r.license === 'cc0' && !/^LL-Q\d+/i.test(r.title || ''));

  if (results.length === 0) {
    console.error(`[Openverse] No CC0 results found for: "${opts.query}" (source=${opts.source || 'all'})`);
    process.exit(2);
  }

  // Prefer clips <= maxSec unless none match
  const shortOnes = results.filter((r) => !r.duration || r.duration / 1000 <= opts.maxSec);
  const pool = shortOnes.length > 0 ? shortOnes : results;

  console.log(`[Openverse] "${opts.query}" -> ${data.result_count} CC0 matches (showing top ${pool.length}):`);
  pool.forEach((r, idx) => {
    const dur = r.duration ? `${(r.duration / 1000).toFixed(1)}s` : '?s';
    console.log(`  ${idx + 1}. [${r.source} ${dur}] ${r.title} (by ${r.creator || 'unknown'}) -> ${r.url}`);
  });

  if (opts.searchOnly || !opts.save) return;

  const rel = opts.save.replace(/\.(wav|mp3|ogg)$/i, '').replace(/^[\\/]+/, '');
  const outWav = path.join(SFX_DIR, `${rel}.wav`);
  fs.mkdirSync(path.dirname(outWav), { recursive: true });

  // Try starting from opts.pick, falling back if a host returns 403/404
  let chosen = null;
  let buf = null;
  const ordered = [...pool.slice(opts.pick - 1), ...pool.slice(0, opts.pick - 1)];
  for (const cand of ordered) {
    const audioRes = await fetch(cand.url, {
      headers: {
        'User-Agent': 'PRO-Shorts-Studio/1.0 (https://github.com/openverse)',
        'Accept': 'audio/*,*/*;q=0.8',
      },
    });
    if (audioRes.ok) {
      chosen = cand;
      buf = Buffer.from(await audioRes.arrayBuffer());
      break;
    }
    console.warn(`[Openverse] Skip HTTP ${audioRes.status}: ${cand.url}`);
  }
  if (!chosen || !buf) throw new Error('All candidate URLs failed to download');

  const tmpFile = `${outWav}.download`;
  fs.writeFileSync(tmpFile, buf);

  // Convert to clean 44.1kHz stereo WAV with loudness normalization & optional trim
  const ffArgs = ['-y', '-v', 'error', '-i', tmpFile];
  if (opts.trimSec > 0) ffArgs.push('-t', String(opts.trimSec));
  ffArgs.push(
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7,afade=t=out:st=0:d=0'.replace(',afade=t=out:st=0:d=0', ''),
    '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', outWav
  );
  const conv = spawnSync(FFMPEG, ffArgs, { encoding: 'utf8' });
  fs.rmSync(tmpFile, { force: true });
  if (conv.status !== 0) {
    throw new Error(`ffmpeg convert failed: ${conv.stderr}`);
  }

  // Record CC0 license provenance
  const logPath = path.join(SFX_DIR, '_openverse-licenses.json');
  let log = {};
  if (fs.existsSync(logPath)) {
    try { log = JSON.parse(fs.readFileSync(logPath, 'utf8')); } catch {}
  }
  log[rel.replace(/\\/g, '/')] = {
    query: opts.query,
    title: chosen.title,
    creator: chosen.creator || 'unknown',
    license: chosen.license,
    license_url: chosen.license_url || 'https://creativecommons.org/publicdomain/zero/1.0/',
    source: chosen.source || 'freesound',
    foreign_landing_url: chosen.foreign_landing_url || '',
    audio_url: chosen.url,
    fetchedAt: new Date().toISOString(),
  };
  fs.writeFileSync(logPath, JSON.stringify(log, null, 2), 'utf8');
  console.log(`[Openverse] Saved CC0 WAV -> ${outWav}`);
}

main().catch((err) => {
  console.error('[Openverse] Error:', err.message);
  process.exit(1);
});
