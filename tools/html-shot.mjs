#!/usr/bin/env node
/**
 * Render an HTML file to a PNG screenshot via headless Chrome (isolated profile).
 * Usage: node tools/html-shot.mjs --in page.html --out shot.png [--w 1280 --h 720]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { loadConfig } from '../engine/config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const inFile = path.resolve(get('--in', ''));
const outFile = path.resolve(get('--out', inFile.replace(/\.html?$/i, '.png')));
const w = Number(get('--w', 1280));
const h = Number(get('--h', 720));
if (!fs.existsSync(inFile)) { console.error('Missing --in'); process.exit(1); }

const CONFIG = loadConfig();
const profile = path.join(__dirname, '..', '.chrome-profile-shot');
fs.mkdirSync(profile, { recursive: true });
fs.rmSync(outFile, { force: true });
const res = spawnSync(CONFIG.paths.chrome, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  `--user-data-dir=${profile}`, '--force-device-scale-factor=1',
  '--allow-file-access-from-files', `--window-size=${w},${h}`,
  '--virtual-time-budget=2500', `--screenshot=${outFile}`,
  pathToFileURL(inFile).href,
], { encoding: 'utf8', timeout: 60000 });
if (!fs.existsSync(outFile)) {
  console.error('[html-shot] FAILED', res.status, (res.stderr || '').slice(-800));
  process.exit(1);
}
console.log(`[html-shot] ${outFile} (${(fs.statSync(outFile).size / 1024).toFixed(0)} KB)`);
