#!/usr/bin/env node
/**
 * Transparent 16:9 Selective Text Emphasis Overlay Renderer for Reel Economy
 *
 * Renders all `shot.emphasis` cues in a timeline JSON into crisp 1920x1080 transparent RGBA PNGs
 * using a SINGLE headless Chrome CDP session (takes ~3 seconds total for a full 15-minute video).
 *
 * Supported styles (cue.style):
 *   - "pill"      : Depth Theory-inspired lower-left dark obsidian pill + status icon (check/cross/warn/dot/clock)
 *   - "stamp"     : In-scene angled framed keyword callout ("THE RULE"-style punch text, zero auto-caption)
 *   - "editorial" : Archival Noir serif/mono headline with crimson accent rule & subtle legibility scrim
 *
 * Usage:
 *   node tools/render-reel-overlays.mjs --timeline <timeline.json> [--out <overlays-dir>]
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../engine/config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');
const CONFIG = loadConfig();
const CHROME_PATH = CONFIG.paths.chrome;

function parseArgs(argv) {
  const opts = { timeline: '', out: '', width: 1920, height: 1080 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--timeline') opts.timeline = path.resolve(argv[++i] || '');
    else if (a === '--out') opts.out = path.resolve(argv[++i] || '');
    else if (a === '--width') opts.width = Number(argv[++i]) || 1920;
    else if (a === '--height') opts.height = Number(argv[++i]) || 1080;
  }
  return opts;
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
  }
  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
      this.ws.addEventListener('message', (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { res, rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(JSON.stringify(msg.error)));
          else res(msg.result);
        }
      });
    });
  }
  send(method, params = {}) {
    return new Promise((res, rej) => {
      const id = this.nextId++;
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    if (this.ws) this.ws.close();
  }
}

async function launchChrome(width, height) {
  const userDataDir = path.join(STUDIO_ROOT, '.chrome-profile-overlays');
  fs.mkdirSync(userDataDir, { recursive: true });
  const port = 9422 + Math.floor(Math.random() * 400);
  const chrome = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      `--window-size=${width},${height}`,
      '--force-device-scale-factor=1',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );
  const endpoint = `http://127.0.0.1:${port}/json`;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const resp = await fetch(endpoint);
      if (resp.ok) {
        const pages = await resp.json();
        const page = pages.find((p) => p.type === 'page') || pages[0];
        if (page && page.webSocketDebuggerUrl) return { chrome, wsUrl: page.webSocketDebuggerUrl };
      }
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  chrome.kill();
  throw new Error('Failed to connect to headless Chrome CDP for overlays.');
}

function buildOverlayPageHtml(W, H) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@600;700&family=Inter:wght@700;800;900&family=Playfair+Display:ital,wght@0,700;0,900;1,700&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${W}px;
    height: ${H}px;
    overflow: hidden;
    background: transparent !important;
  }
  #stage {
    position: relative;
    width: ${W}px;
    height: ${H}px;
    background: transparent;
  }

  /* Style 1: Depth Theory-inspired Lower-Left Verdict / Fact Pill */
  .pill-wrap {
    position: absolute;
    left: 72px;
    bottom: 74px;
    display: inline-flex;
    align-items: center;
    gap: 18px;
    padding: 18px 28px;
    border-radius: 14px;
    background: rgba(10, 15, 16, 0.88);
    border: 1.5px solid rgba(242, 232, 213, 0.18);
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  }
  .pill-wrap.pos-top-left {
    bottom: auto;
    top: 68px;
  }
  .pill-text {
    font-family: 'Inter', system-ui, sans-serif;
    font-weight: 900;
    font-size: 32px;
    letter-spacing: 0.06em;
    color: #F2E8D5;
    text-transform: uppercase;
    line-height: 1;
    white-space: nowrap;
  }
  .pill-text .accent-gold { color: #F5C831; }
  .pill-text .accent-red  { color: #EF5347; }
  .pill-text .accent-green{ color: #4ADE80; }
  .pill-sub {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 700;
    font-size: 20px;
    letter-spacing: 0.12em;
    color: #D4A63A;
    margin-bottom: 6px;
    text-transform: uppercase;
  }
  .pill-icon {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Style 2: In-Scene Angled Keyword Stamp (Depth Theory "THE RULE" punch) */
  .stamp-wrap {
    position: absolute;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 18px 36px;
    border: 5px solid #F5C831;
    border-radius: 6px;
    background: rgba(8, 12, 14, 0.82);
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.72), 0 0 28px rgba(0, 0, 0, 0.45);
  }
  .stamp-wrap.tone-crimson {
    border-color: #E0483B;
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.78), 0 0 32px rgba(224, 72, 59, 0.25);
  }
  .stamp-wrap.tone-gold {
    border-color: #F5C831;
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.78), 0 0 32px rgba(245, 200, 49, 0.22);
  }
  .stamp-wrap.tone-cream {
    border-color: #F2E8D5;
  }
  .stamp-kicker {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 700;
    font-size: 20px;
    letter-spacing: 0.22em;
    color: #F2E8D5;
    opacity: 0.85;
    margin-bottom: 6px;
    text-transform: uppercase;
  }
  .stamp-text {
    font-family: 'Inter', system-ui, sans-serif;
    font-weight: 900;
    font-size: 62px;
    letter-spacing: 0.06em;
    color: #F5C831;
    text-transform: uppercase;
    line-height: 1.02;
    white-space: nowrap;
    text-shadow: 0 4px 18px rgba(0, 0, 0, 0.65);
  }
  .stamp-wrap.tone-crimson .stamp-text { color: #FF5B4D; }
  .stamp-wrap.tone-cream .stamp-text   { color: #F2E8D5; }

  /* Style 3: Editorial Archival Headline (major historical beats) */
  .editorial-wrap {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 28px 56px;
    border-radius: 12px;
    background: radial-gradient(ellipse at center, rgba(7, 11, 12, 0.86) 0%, rgba(7, 11, 12, 0.68) 70%, rgba(7, 11, 12, 0) 100%);
  }
  .editorial-kicker {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 700;
    font-size: 24px;
    letter-spacing: 0.22em;
    color: #D4A63A;
    text-transform: uppercase;
    margin-bottom: 10px;
  }
  .editorial-title {
    font-family: 'Playfair Display', Georgia, serif;
    font-weight: 900;
    font-size: 86px;
    letter-spacing: 0.02em;
    color: #F2E8D5;
    line-height: 1.05;
    white-space: nowrap;
    text-shadow: 0 8px 28px rgba(0, 0, 0, 0.85);
  }
  .editorial-rule {
    width: 180px;
    height: 5px;
    background: #C83E32;
    margin-top: 16px;
    border-radius: 2px;
  }
  .editorial-sub {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 600;
    font-size: 22px;
    letter-spacing: 0.16em;
    color: rgba(242, 232, 213, 0.88);
    margin-top: 14px;
    text-transform: uppercase;
  }

  /* Style 4: Editorial Pull-Quote Card (historical quotes by Lamont, Babson, Fisher, FDR, Cantor) */
  .quote-wrap {
    position: absolute;
    max-width: 920px;
    padding: 26px 40px 26px 36px;
    border-left: 7px solid #F5C831;
    border-radius: 0 14px 14px 0;
    background: linear-gradient(100deg, rgba(8, 13, 15, 0.92) 0%, rgba(12, 20, 22, 0.82) 100%);
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.72);
  }
  .quote-wrap.tone-crimson { border-left-color: #E0483B; }
  .quote-mark {
    font-family: 'Playfair Display', Georgia, serif;
    font-weight: 900;
    font-size: 74px;
    line-height: 0.5;
    color: #F5C831;
    opacity: 0.85;
    margin-bottom: 10px;
  }
  .quote-wrap.tone-crimson .quote-mark { color: #FF5B4D; }
  .quote-text {
    font-family: 'Playfair Display', Georgia, serif;
    font-style: italic;
    font-weight: 700;
    font-size: 46px;
    line-height: 1.18;
    color: #F5F0E4;
    text-shadow: 0 4px 18px rgba(0, 0, 0, 0.7);
  }
  .quote-attr {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 700;
    font-size: 20px;
    letter-spacing: 0.16em;
    color: #D4A63A;
    margin-top: 14px;
    text-transform: uppercase;
  }

  /* Style 5: Archival Highlighter Swipe (Johnny Harris / Vox marker emphasis) */
  .highlight-wrap {
    position: absolute;
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .highlight-kicker {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 700;
    font-size: 21px;
    letter-spacing: 0.18em;
    color: #F5F0E4;
    background: rgba(8, 12, 14, 0.86);
    padding: 6px 14px;
    border-radius: 4px;
    text-transform: uppercase;
  }
  .highlight-bar {
    font-family: 'Inter', system-ui, sans-serif;
    font-weight: 900;
    font-size: 56px;
    letter-spacing: 0.03em;
    color: #0B1113;
    background: #F5C831;
    padding: 10px 26px;
    border-radius: 4px;
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65);
    text-transform: uppercase;
    white-space: nowrap;
  }
  .highlight-bar.tone-crimson { background: #E0483B; color: #FFF7ED; }
  .highlight-bar.tone-green   { background: #34B371; color: #091310; }

  /* Style 6: Vintage Wall Street Ticker Tape Lower-Third Strip */
  .ticker-wrap {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 64px;
    height: 76px;
    background: linear-gradient(90deg, rgba(10, 15, 16, 0.94) 0%, rgba(16, 25, 24, 0.90) 85%, rgba(10, 15, 16, 0) 100%);
    border-top: 2px solid rgba(212, 166, 58, 0.65);
    border-bottom: 2px solid rgba(212, 166, 58, 0.35);
    display: flex;
    align-items: center;
    padding-left: 72px;
    gap: 24px;
  }
  .ticker-tag {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 700;
    font-size: 22px;
    letter-spacing: 0.14em;
    background: #C83E32;
    color: #FFF7ED;
    padding: 8px 16px;
    border-radius: 4px;
    text-transform: uppercase;
  }
  .ticker-tag.tone-gold { background: #F5C831; color: #0B1113; }
  .ticker-text {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 700;
    font-size: 32px;
    letter-spacing: 0.08em;
    color: #F5F0E4;
    text-transform: uppercase;
  }

  /* Style 7: Minimal Netflix Documentary Lower-Third Callout (sleek vertical bar, no box!) */
  .callout-wrap {
    position: absolute;
    left: 78px;
    bottom: 84px;
    padding: 10px 26px 10px 24px;
    border-left: 6px solid #D4A63A;
    background: linear-gradient(90deg, rgba(6, 10, 12, 0.78) 0%, rgba(6, 10, 12, 0.38) 78%, rgba(6, 10, 12, 0) 100%);
  }
  .callout-wrap.tone-crimson { border-left-color: #E0483B; }
  .callout-name {
    font-family: 'Playfair Display', Georgia, serif;
    font-weight: 900;
    font-size: 52px;
    color: #F5F0E4;
    line-height: 1.05;
    text-shadow: 0 4px 18px rgba(0, 0, 0, 0.9);
  }
  .callout-role {
    font-family: 'IBM Plex Mono', monospace;
    font-weight: 700;
    font-size: 22px;
    letter-spacing: 0.16em;
    color: #F5C831;
    margin-top: 6px;
    text-transform: uppercase;
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.9);
  }
</style>
</head>
<body>
<div id="stage"></div>
<script>
function iconSvg(kind) {
  if (kind === 'check') {
    return '<svg width="38" height="38" viewBox="0 0 38 38"><circle cx="19" cy="19" r="17" fill="#34B371"/><path d="M11 19.5 L16.5 25 L27.5 13.5" fill="none" stroke="#0B1312" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  if (kind === 'cross') {
    return '<svg width="38" height="38" viewBox="0 0 38 38"><circle cx="19" cy="19" r="17" fill="#D9453A"/><path d="M13 13 L25 25 M25 13 L13 25" fill="none" stroke="#FFF7ED" stroke-width="3.8" stroke-linecap="round"/></svg>';
  }
  if (kind === 'warn') {
    return '<svg width="38" height="38" viewBox="0 0 38 38"><circle cx="19" cy="19" r="17" fill="#F5C831"/><rect x="17" y="9" width="4" height="12.5" rx="2" fill="#121414"/><circle cx="19" cy="26.5" r="2.4" fill="#121414"/></svg>';
  }
  if (kind === 'clock') {
    return '<svg width="38" height="38" viewBox="0 0 38 38"><circle cx="19" cy="19" r="16" fill="none" stroke="#F5C831" stroke-width="3.2"/><path d="M19 10 L19 19 L25 22" fill="none" stroke="#F5C831" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  if (kind === 'dot') {
    return '<svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#D4A63A"/></svg>';
  }
  return '';
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatPillText(text, highlight, highlightClass) {
  const safe = escapeHtml(text);
  if (!highlight) return safe;
  const safeHi = escapeHtml(highlight);
  return safe.replace(safeHi, '<span class="' + (highlightClass || 'accent-red') + '">' + safeHi + '</span>');
}

window.renderOverlay = function(cue) {
  const stage = document.getElementById('stage');
  stage.innerHTML = '';

  if (cue.style === 'pill') {
    const el = document.createElement('div');
    el.className = 'pill-wrap' + (cue.position === 'top-left' ? ' pos-top-left' : '');
    const leftBar = cue.barColor ? ('border-left: 6px solid ' + cue.barColor + ';') : '';
    if (leftBar) el.setAttribute('style', leftBar);
    const iconHtml = cue.icon ? ('<div class="pill-icon">' + iconSvg(cue.icon) + '</div>') : '';
    const subHtml = cue.kicker ? ('<div class="pill-sub">' + escapeHtml(cue.kicker) + '</div>') : '';
    const txtHtml = '<div class="pill-text">' + formatPillText(cue.text, cue.highlight, cue.highlightClass) + '</div>';
    if (cue.iconSide === 'left') {
      el.innerHTML = iconHtml + '<div>' + subHtml + txtHtml + '</div>';
    } else {
      el.innerHTML = '<div>' + subHtml + txtHtml + '</div>' + iconHtml;
    }
    stage.appendChild(el);
    return;
  }

  if (cue.style === 'stamp') {
    const el = document.createElement('div');
    const tone = cue.tone || 'gold';
    el.className = 'stamp-wrap tone-' + tone;
    const rot = Number.isFinite(cue.rotate) ? cue.rotate : -3;
    const pos = cue.position || 'center';
    if (pos === 'center') {
      el.style.left = '50%';
      el.style.top = '50%';
      el.style.transform = 'translate(-50%, -50%) rotate(' + rot + 'deg)';
    } else if (pos === 'upper-center') {
      el.style.left = '50%';
      el.style.top = '28%';
      el.style.transform = 'translate(-50%, -50%) rotate(' + rot + 'deg)';
    } else if (pos === 'top-right') {
      el.style.right = '96px';
      el.style.top = '110px';
      el.style.transform = 'rotate(' + rot + 'deg)';
    } else if (pos === 'mid-right') {
      el.style.right = '104px';
      el.style.top = '44%';
      el.style.transform = 'translateY(-50%) rotate(' + rot + 'deg)';
    } else if (pos === 'lower-center') {
      el.style.left = '50%';
      el.style.bottom = '130px';
      el.style.transform = 'translateX(-50%) rotate(' + rot + 'deg)';
    }
    if (cue.fontSize) {
      el.innerHTML = (cue.kicker ? '<div class="stamp-kicker">' + escapeHtml(cue.kicker) + '</div>' : '') +
        '<div class="stamp-text" style="font-size:' + Number(cue.fontSize) + 'px">' + escapeHtml(cue.text) + '</div>';
    } else {
      el.innerHTML = (cue.kicker ? '<div class="stamp-kicker">' + escapeHtml(cue.kicker) + '</div>' : '') +
        '<div class="stamp-text">' + escapeHtml(cue.text) + '</div>';
    }
    stage.appendChild(el);
    return;
  }

  if (cue.style === 'editorial') {
    const el = document.createElement('div');
    el.className = 'editorial-wrap';
    el.style.top = cue.position === 'lower' ? '66%' : '50%';
    el.style.transform = 'translate(-50%, -50%)';
    el.innerHTML =
      (cue.kicker ? '<div class="editorial-kicker">' + escapeHtml(cue.kicker) + '</div>' : '') +
      '<div class="editorial-title">' + escapeHtml(cue.text) + '</div>' +
      '<div class="editorial-rule"></div>' +
      (cue.subtitle ? '<div class="editorial-sub">' + escapeHtml(cue.subtitle) + '</div>' : '');
    stage.appendChild(el);
    return;
  }

  if (cue.style === 'quote') {
    const el = document.createElement('div');
    el.className = 'quote-wrap' + (cue.tone === 'crimson' ? ' tone-crimson' : '');
    const pos = cue.position || 'top-right';
    if (pos === 'top-right') { el.style.right = '76px'; el.style.top = '96px'; }
    else if (pos === 'lower-left') { el.style.left = '76px'; el.style.bottom = '86px'; }
    else { el.style.left = '50%'; el.style.top = '50%'; el.style.transform = 'translate(-50%, -50%)'; }
    el.innerHTML =
      '<div class="quote-mark">“</div>' +
      '<div class="quote-text">' + escapeHtml(cue.text) + '</div>' +
      (cue.kicker ? '<div class="quote-attr">— ' + escapeHtml(cue.kicker) + '</div>' : '');
    stage.appendChild(el);
    return;
  }

  if (cue.style === 'highlight') {
    const el = document.createElement('div');
    el.className = 'highlight-wrap';
    const pos = cue.position || 'top-right';
    if (pos === 'top-right') { el.style.right = '84px'; el.style.top = '104px'; el.style.alignItems = 'flex-end'; }
    else if (pos === 'lower-left') { el.style.left = '76px'; el.style.bottom = '84px'; }
    else if (pos === 'center') { el.style.left = '50%'; el.style.top = '50%'; el.style.transform = 'translate(-50%, -50%)'; el.style.alignItems = 'center'; }
    const toneCls = cue.tone === 'crimson' ? ' tone-crimson' : (cue.tone === 'green' ? ' tone-green' : '');
    const fs = cue.fontSize ? (' style="font-size:' + Number(cue.fontSize) + 'px"') : '';
    el.innerHTML =
      (cue.kicker ? '<div class="highlight-kicker">' + escapeHtml(cue.kicker) + '</div>' : '') +
      '<div class="highlight-bar' + toneCls + '"' + fs + '>' + escapeHtml(cue.text) + '</div>';
    stage.appendChild(el);
    return;
  }

  if (cue.style === 'ticker') {
    const el = document.createElement('div');
    el.className = 'ticker-wrap';
    const tagCls = cue.tone === 'gold' ? ' tone-gold' : '';
    el.innerHTML =
      '<div class="ticker-tag' + tagCls + '">' + escapeHtml(cue.kicker || 'NYSE TICKER') + '</div>' +
      '<div class="ticker-text">' + escapeHtml(cue.text) + '</div>';
    stage.appendChild(el);
    return;
  }

  if (cue.style === 'callout') {
    const el = document.createElement('div');
    el.className = 'callout-wrap' + (cue.tone === 'crimson' ? ' tone-crimson' : '');
    el.innerHTML =
      '<div class="callout-name">' + escapeHtml(cue.text) + '</div>' +
      (cue.kicker ? '<div class="callout-role">' + escapeHtml(cue.kicker) + '</div>' : '');
    stage.appendChild(el);
  }
};
</script>
</body>
</html>`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.timeline) {
    console.error('Usage: node tools/render-reel-overlays.mjs --timeline <timeline.json> [--out <overlays-dir>]');
    process.exit(1);
  }

  const tl = JSON.parse(fs.readFileSync(opts.timeline, 'utf8'));
  const W = tl.resolution?.width || opts.width;
  const H = tl.resolution?.height || opts.height;
  const outDir = opts.out || path.join(path.dirname(opts.timeline), 'overlays');
  fs.mkdirSync(outDir, { recursive: true });

  const jobs = [];
  for (const shot of (tl.shots || [])) {
    if (!Array.isArray(shot.emphasis) || shot.emphasis.length === 0) continue;
    shot.emphasis.forEach((cue, idx) => {
      jobs.push({
        id: `${shot.id}_e${idx}`,
        outPath: path.join(outDir, `${shot.id}_e${idx}.png`),
        cue,
      });
    });
  }

  if (jobs.length === 0) {
    console.log('[Overlays] No emphasis cues found in timeline.');
    return;
  }

  console.log(`[Overlays] Rendering ${jobs.length} transparent PNG overlay(s) (${W}x${H}) -> ${outDir}`);
  const html = buildOverlayPageHtml(W, H);
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();

  const { chrome, wsUrl } = await launchChrome(W, H);
  const cdp = new CDPClient(wsUrl);
  try {
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: W,
      height: H,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send('Emulation.setDefaultBackgroundColorOverride', {
      color: { r: 0, g: 0, b: 0, a: 0 },
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
    await new Promise((r) => setTimeout(r, 600));
    await cdp.send('Runtime.evaluate', {
      expression: `Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))])`,
      awaitPromise: true,
    });
    await new Promise((r) => setTimeout(r, 150));

    for (const job of jobs) {
      const safeCue = JSON.stringify(job.cue);
      await cdp.send('Runtime.evaluate', {
        expression: `window.renderOverlay(${safeCue}); void document.body.offsetHeight;`,
      });
      await new Promise((r) => setTimeout(r, 30));
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        omitBackground: true,
      });
      fs.writeFileSync(job.outPath, Buffer.from(data, 'base64'));
      console.log(`  - ${path.basename(job.outPath)} (${job.cue.style}: "${job.cue.text}")`);
    }
    console.log(`[Overlays] Done! ${jobs.length} overlays saved.`);
  } finally {
    cdp.close();
    chrome.kill();
    server.close();
  }
}

main().catch((err) => {
  console.error('[Overlays] ERROR:', err.message);
  process.exit(1);
});
