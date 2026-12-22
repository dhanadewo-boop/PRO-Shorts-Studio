#!/usr/bin/env node
/**
 * 16:9 Animation Engine for Reel Economy (PRO-Shorts-Studio)
 *
 * Generates deterministic 1920x1080 30fps HTML/Canvas/SVG animation clips using the existing
 * local Chrome CDP renderer (`render.mjs`) + produces 2x2 Contact Sheet JPGs for visual QA.
 *
 * Supported styles (spec.type):
 *   1. "stickman-sketch"  — Warm textured archival paper + wobbly hand-drawn stickman & icons (8fps ink boil)
 *   2. "boom-bust-chart"  — Dark obsidian ledger grid + glowing white climb -> crimson crash + gold badge
 *   3. "stat-counter"     — Dark obsidian grid + yellow/gold badge + huge rolling stat + golden italic subtitle
 *   4. "title-card"       — Archival Noir editorial title card + crimson accent bar + mono date stamp
 *
 * Usage:
 *   node tools/render-reel-anim.mjs --spec channels/reel-economy/ep01-1929-crash/timeline-cold-open.json --out channels/reel-economy/ep01-1929-crash/anim
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../engine/config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');
const CONFIG = loadConfig();
const CHROME_PATH = CONFIG.paths.chrome;
const FFMPEG = path.join(__dirname, 'ffmpeg.exe');

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function parseArgs(argv) {
  const opts = { spec: '', out: '', only: '', width: 1920, height: 1080, fps: 30, skipExisting: false, png: false, quality: 94 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--spec') opts.spec = path.resolve(argv[++i] || '');
    else if (a === '--out') opts.out = path.resolve(argv[++i] || '');
    else if (a === '--only') opts.only = argv[++i] || '';
    else if (a === '--fps') opts.fps = Number(argv[++i]) || 30;
    else if (a === '--skip-existing') opts.skipExisting = true;
    else if (a === '--png') opts.png = true;
    else if (a === '--quality') opts.quality = Number(argv[++i]) || 94;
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
  const userDataDir = path.join(STUDIO_ROOT, '.chrome-profile-anim');
  fs.mkdirSync(userDataDir, { recursive: true });
  const port = 9522 + Math.floor(Math.random() * 350);
  const chrome = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      `--window-size=${width},${height}`,
      '--force-device-scale-factor=1',
      '--hide-scrollbars',
      '--disable-gpu-vsync',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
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
  throw new Error('Failed to connect to headless Chrome CDP for ReelAnim.');
}

function startHostServer(hostHtml) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      if (cleanUrl === '/' || cleanUrl === '/index.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(hostHtml);
        return;
      }
      const rel = cleanUrl.replace(/^\/+/, '');
      const target = path.resolve(STUDIO_ROOT, rel);
      if (target.startsWith(STUDIO_ROOT) && fs.existsSync(target) && fs.statSync(target).isFile()) {
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
        fs.createReadStream(target).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

function buildHtml(scene) {
  const safeJson = JSON.stringify(scene).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=IBM+Plex+Mono:wght@500;700&family=Inter:wght@500;700;900&family=Permanent+Marker&family=Playfair+Display:ital,wght@0,700;0,900;1,700&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1920px; height: 1080px; overflow: hidden; background: #0a0e17; }
  canvas { display: block; width: 1920px; height: 1080px; }
</style>
</head>
<body>
<canvas id="c" width="1920" height="1080"></canvas>
<script>
let SPEC = ${safeJson};
const W = 1920, H = 1080;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

// Pre-bake subtle noise textures once for authentic paper/film grain
const paperGrain = document.createElement('canvas');
paperGrain.width = 480; paperGrain.height = 270;
{
  const gctx = paperGrain.getContext('2d');
  const img = gctx.createImageData(480, 270);
  let seed = 1337;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 228 + Math.floor((rand() - 0.5) * 28);
    img.data[i] = v;
    img.data[i+1] = v - 4;
    img.data[i+2] = v - 14;
    img.data[i+3] = 255;
  }
  gctx.putImageData(img, 0, 0);
}

const darkGrain = document.createElement('canvas');
darkGrain.width = 480; darkGrain.height = 270;
{
  const gctx = darkGrain.getContext('2d');
  const img = gctx.createImageData(480, 270);
  let seed = 9001;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    img.data[i] = v; img.data[i+1] = v; img.data[i+2] = v; img.data[i+3] = 15;
  }
  gctx.putImageData(img, 0, 0);
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeOutBack = (x) => { const c = 1.70158; const t = clamp(x) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const easeInOut = (x) => { const t = clamp(x); return t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2)/2; };

function seededRand(seed) {
  let s = Math.abs(Math.floor(seed)) || 1;
  return () => { s = (s * 48271) % 2147483647; return (s - 1) / 2147483646; };
}

// Hand-drawn wobbly line helper (supports progress 0..1 and 8fps ink boil)
function drawHandLine(x1, y1, x2, y2, prog, color, width, boilSeed, wobble = 2.6) {
  const p = clamp(prog);
  if (p <= 0) return;
  const ex = x1 + (x2 - x1) * p;
  const ey = y1 + (y2 - y1) * p;
  const dist = Math.hypot(ex - x1, ey - y1);
  const steps = Math.max(4, Math.ceil(dist / 22));
  const rnd = seededRand(boilSeed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1 + (rnd() - 0.5) * wobble, y1 + (rnd() - 0.5) * wobble);
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const bx = x1 + (ex - x1) * u;
    const by = y1 + (ey - y1) * u;
    ctx.lineTo(bx + (rnd() - 0.5) * wobble, by + (rnd() - 0.5) * wobble);
  }
  ctx.stroke();
  ctx.restore();
}

function drawHandCircle(cx, cy, r, prog, color, width, boilSeed, wobble = 2.4) {
  const p = clamp(prog);
  if (p <= 0) return;
  const steps = 28;
  const maxStep = Math.ceil(steps * p);
  const rnd = seededRand(boilSeed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= maxStep; i++) {
    const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
    const rr = r + (rnd() - 0.5) * wobble * 1.5;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawHandRect(x, y, w, h, prog, color, width, boilSeed, fill = null) {
  const p = clamp(prog);
  if (p <= 0) return;
  if (fill && p > 0.35) {
    ctx.save();
    ctx.globalAlpha = clamp((p - 0.35) / 0.4);
    ctx.fillStyle = fill;
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    ctx.restore();
  }
  drawHandLine(x, y, x + w, y, p * 4, color, width, boilSeed + 1, 2.0);
  drawHandLine(x + w, y, x + w, y + h, p * 4 - 1, color, width, boilSeed + 2, 2.0);
  drawHandLine(x + w, y + h, x, y + h, p * 4 - 2, color, width, boilSeed + 3, 2.0);
  drawHandLine(x, y + h, x, y, p * 4 - 3, color, width, boilSeed + 4, 2.0);
}

function drawHat(cx, headY, scale, hatType, boilSeed) {
  if (!hatType) return;
  const col = '#141414';
  const topY = headY - 54 * scale;
  ctx.save();
  if (hatType === 'tophat') {
    // Wealthy 1929 Banker / Insider Top Hat
    drawHandLine(cx - 58 * scale, topY + 6 * scale, cx + 58 * scale, topY + 6 * scale, 1, col, 9 * scale, boilSeed + 1, 1.8);
    drawHandRect(cx - 36 * scale, topY - 62 * scale, 72 * scale, 66 * scale, 1, col, 7 * scale, boilSeed + 2, '#1A1A1A');
    ctx.fillStyle = '#D4A63A';
    ctx.fillRect(cx - 34 * scale, topY - 12 * scale, 68 * scale, 10 * scale);
  } else if (hatType === 'fedora') {
    // Classic 1929 Wall Street Fedora
    drawHandLine(cx - 64 * scale, topY + 8 * scale, cx + 64 * scale, topY + 8 * scale, 1, col, 9 * scale, boilSeed + 3, 2.0);
    drawHandRect(cx - 38 * scale, topY - 30 * scale, 76 * scale, 36 * scale, 1, col, 7 * scale, boilSeed + 4, '#27272A');
  } else if (hatType === 'cap') {
    // 1920s Flat Cap / Newsboy Cap
    drawHandLine(cx - 48 * scale, topY + 8 * scale, cx + 64 * scale, topY + 6 * scale, 1, col, 8 * scale, boilSeed + 5, 1.6);
    drawHandRect(cx - 44 * scale, topY - 22 * scale, 82 * scale, 28 * scale, 1, col, 6 * scale, boilSeed + 6, '#374151');
  }
  ctx.restore();
}

function drawStickman(cx, cy, scale, pose, prog, boilSeed, hatType = null) {
  const p = clamp(prog);
  if (p <= 0) return;
  const col = '#141414';
  const lw = 11 * scale;
  const headR = 54 * scale;
  const headY = cy - 150 * scale;
  const neckY = headY + headR;
  const hipY = cy + 35 * scale;

  // Head + optional 1929 hat prop
  drawHandCircle(cx, headY, headR, p * 3.0, col, lw, boilSeed + 10, 2.6);
  if (hatType && p > 0.35) drawHat(cx, headY, scale, hatType, boilSeed + 90);
  // Face expression
  if (p > 0.32) {
    const fp = clamp((p - 0.32) / 0.25);
    if (pose === 'happy' || pose === 'celebrate') {
      // Cheerful V-smile like reference SS #1
      drawHandLine(cx - 18*scale, headY - 4*scale, cx, headY + 14*scale, fp, col, lw * 0.85, boilSeed + 11, 1.5);
      drawHandLine(cx, headY + 14*scale, cx + 18*scale, headY - 4*scale, fp, col, lw * 0.85, boilSeed + 12, 1.5);
    } else if (pose === 'smug') {
      drawHandLine(cx - 16*scale, headY + 8*scale, cx + 18*scale, headY + 2*scale, fp, col, lw * 0.8, boilSeed + 11, 1.4);
      drawHandCircle(cx - 16*scale, headY - 12*scale, 4*scale, fp, col, lw * 0.7, boilSeed + 12, 0.5);
      drawHandCircle(cx + 16*scale, headY - 12*scale, 4*scale, fp, col, lw * 0.7, boilSeed + 13, 0.5);
    } else if (pose === 'shocked') {
      drawHandCircle(cx, headY + 12*scale, 13*scale, fp, col, lw * 0.75, boilSeed + 14, 1.2);
    }
  }
  // Torso
  drawHandLine(cx, neckY, cx, hipY, (p - 0.15) * 3.2, col, lw, boilSeed + 20, 2.2);
  // Arms
  const armY = neckY + 42 * scale;
  const armP = (p - 0.35) * 3.2;
  if (pose === 'celebrate' || pose === 'happy') {
    drawHandLine(cx, armY, cx - 92*scale, armY - 95*scale, armP, col, lw, boilSeed + 30, 2.2);
    drawHandLine(cx, armY, cx + 92*scale, armY - 95*scale, armP, col, lw, boilSeed + 31, 2.2);
  } else if (pose === 'offer') {
    drawHandLine(cx, armY, cx - 72*scale, armY + 52*scale, armP, col, lw, boilSeed + 30, 2.2);
    drawHandLine(cx, armY, cx + 115*scale, armY - 22*scale, armP, col, lw, boilSeed + 31, 2.2);
  } else {
    drawHandLine(cx, armY, cx - 80*scale, armY + 55*scale, armP, col, lw, boilSeed + 30, 2.2);
    drawHandLine(cx, armY, cx + 80*scale, armY + 55*scale, armP, col, lw, boilSeed + 31, 2.2);
  }
  // Legs
  const legP = (p - 0.55) * 3.0;
  drawHandLine(cx, hipY, cx - 64*scale, hipY + 135*scale, legP, col, lw, boilSeed + 40, 2.2);
  drawHandLine(cx, hipY, cx + 64*scale, hipY + 135*scale, legP, col, lw, boilSeed + 41, 2.2);
}

function drawMoneyStack(x, y, count, prog, boilSeed) {
  const green = '#197A42';
  const w = 270, h = 42, gap = 6;
  for (let i = 0; i < count; i++) {
    const sp = clamp((prog - i * 0.12) / 0.28);
    if (sp <= 0) continue;
    const dropY = (1 - easeOutBack(sp)) * -55;
    const by = y - i * (h + gap) + dropY;
    const bx = x + ((i % 2 === 0 ? -1 : 1) * 4);
    drawHandRect(bx, by, w, h, sp, green, 7.5, boilSeed + i * 7, 'rgba(25,122,66,0.08)');
  }
}

function drawDarkGridBackground(t) {
  // Deep dark obsidian-navy gradient matching SS #3 & #4 + Reel Economy palette
  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 100, W * 0.5, H * 0.5, W * 0.72);
  g.addColorStop(0, '#131926');
  g.addColorStop(0.6, '#0B0F18');
  g.addColorStop(1, '#06080E');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle financial ledger grid
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 198, 220, 0.055)';
  ctx.lineWidth = 1.5;
  const cell = 96;
  for (let x = 0; x <= W; x += cell) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y <= H; y += cell) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.restore();

  // Gentle drifting film dust bokeh (Depth Theory touch)
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const px = ((i * 197 + t * (12 + (i % 5) * 4)) % (W + 100)) - 50;
    const py = ((i * 131 + Math.sin(t * 0.7 + i) * 30) % H + H) % H;
    const r = 3 + (i % 4) * 2.5;
    ctx.fillStyle = 'rgba(242, 232, 213, 0.05)';
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Film grain overlay
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function drawPaperBackground() {
  ctx.drawImage(paperGrain, 0, 0, W, H);
  // Subtle warm archival floor/edge shading like SS #1 & #2
  const bot = ctx.createLinearGradient(0, H * 0.65, 0, H);
  bot.addColorStop(0, 'rgba(0,0,0,0)');
  bot.addColorStop(1, 'rgba(70,60,45,0.22)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, 0, W, H);

  const vig = ctx.createRadialGradient(W/2, H/2, W*0.28, W/2, H/2, W*0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(40,34,24,0.18)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function renderStickmanSketch(t) {
  drawPaperBackground();
  const dur = SPEC.duration || 5;
  const boil = Math.floor(t * 8) * 101 + 7; // 8fps subtle hand-drawn ink boil

  // Headline at top (Permanent Marker / Handwritten bold)
  const titleP = easeOutCubic(t / 0.55);
  if (SPEC.headline) {
    ctx.save();
    ctx.globalAlpha = titleP;
    ctx.translate(W / 2, 165 + (1 - titleP) * 24);
    ctx.font = '700 84px "Permanent Marker", "Inter", sans-serif';
    ctx.fillStyle = SPEC.headlineColor || '#197A42';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPEC.headline, 0, 0);
    ctx.restore();
  }

  if (SPEC.variant === 'messenger-one-dollar') {
    // Beat A (0..1.8s): Stickman messenger + "$48" stock tag
    // Beat B (1.8..3.8s): Red X crosses out "$48"
    // Beat C (3.8..end): "$1" appears in bold green + stickman celebrates + stamp "HE GOT THEM"
    const celebrate = t >= 4.2;
    drawStickman(540, 620, 1.05, celebrate ? 'celebrate' : 'offer', t / 1.0, boil);

    // Old Price Card ($48)
    const oldP = easeOutCubic((t - 0.4) / 0.6);
    if (oldP > 0) {
      ctx.save();
      ctx.globalAlpha = oldP;
      drawHandRect(920, 390, 340, 210, oldP, '#1A1A1A', 8, boil + 50, 'rgba(255,255,255,0.45)');
      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#4B5563';
      ctx.textAlign = 'center';
      ctx.fillText(SPEC.stockLabel || 'WHITE SEWING CO.', 1090, 442);
      ctx.font = '900 108px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText(SPEC.oldPrice || '$48', 1090, 545);
      ctx.restore();
    }

    // Bold Red X over $48 (like SS #2 "NO ADS")
    const xP = clamp((t - 2.0) / 0.65);
    if (xP > 0) {
      drawHandLine(900, 370, 1280, 620, xP * 2, '#C83E32', 14, boil + 70, 2.8);
      drawHandLine(1280, 370, 900, 620, xP * 2 - 1, '#C83E32', 14, boil + 71, 2.8);
    }

    // Arrow -> New Price $1
    const arrP = clamp((t - 2.9) / 0.45);
    if (arrP > 0) {
      drawHandLine(1310, 495, 1425, 495, arrP, '#141414', 9, boil + 80, 1.8);
      drawHandLine(1400, 470, 1428, 495, arrP * 2 - 1, '#141414', 9, boil + 81, 1.5);
      drawHandLine(1400, 520, 1428, 495, arrP * 2 - 1, '#141414', 9, boil + 82, 1.5);
    }

    const newP = easeOutBack((t - 3.3) / 0.55);
    if (newP > 0) {
      ctx.save();
      ctx.translate(1590, 495);
      ctx.scale(newP, newP);
      drawHandRect(-130, -105, 260, 210, 1, '#197A42', 9, boil + 90, 'rgba(25,122,66,0.10)');
      ctx.font = '900 124px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SPEC.newPrice || '$1', 0, 10);
      ctx.restore();
    }

    // Stamp "DEAL!" / "HE GOT THEM"
    const stampP = easeOutBack((t - 4.4) / 0.35);
    if (stampP > 0) {
      ctx.save();
      ctx.translate(1340, 775);
      ctx.rotate(-0.08);
      ctx.scale(stampP, stampP);
      ctx.strokeStyle = '#197A42';
      ctx.lineWidth = 8;
      ctx.strokeRect(-220, -52, 440, 104);
      ctx.font = '700 58px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SPEC.stamp || 'SOLD FOR $1', 0, 4);
      ctx.restore();
    }
  } else if (SPEC.variant === 'buy-on-credit') {
    // Ch 1: Stickman wearing 1920s cap + detailed Model T with animated spinning spoke wheels
    const happy = t >= 6.5;
    drawStickman(390, 650, 1.05, happy ? 'celebrate' : 'offer', t / 1.0, boil, 'cap');

    const carP = clamp((t - 0.6) / 1.1);
    if (carP > 0) {
      const cx = 1320, cy = 580;
      const bounce = happy ? Math.sin(t * 14) * 3.5 : 0;
      ctx.save();
      ctx.translate(0, bounce);
      drawHandRect(cx - 210, cy - 35, 420, 95, carP, '#141414', 9, boil + 31, 'rgba(30,41,59,0.10)');
      drawHandRect(cx - 125, cy - 135, 235, 102, carP - 0.15, '#141414', 9, boil + 35, 'rgba(255,255,255,0.52)');
      // Headlight beam when happy
      if (happy) {
        ctx.fillStyle = 'rgba(245, 200, 49, 0.25)';
        ctx.beginPath(); ctx.moveTo(cx + 215, cy - 12); ctx.lineTo(cx + 340, cy - 58); ctx.lineTo(cx + 340, cy + 36); ctx.closePath(); ctx.fill();
      }
      // Spinning wheels
      [-125, 125].forEach((wx, wi) => {
        drawHandCircle(cx + wx, cy + 72, 46, carP - 0.25, '#141414', 10, boil + 41 + wi, 2.0);
        if (carP > 0.6) {
          const rot = happy ? t * 7 : 0;
          for (let sp = 0; sp < 4; sp++) {
            const a = rot + (sp * Math.PI) / 2;
            drawHandLine(cx + wx, cy + 72, cx + wx + Math.cos(a) * 34, cy + 72 + Math.sin(a) * 34, 1, '#374151', 4, boil + 50 + sp, 0.8);
          }
        }
      });
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = clamp((t - 1.2) / 0.5);
      ctx.font = '700 30px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.fillText('1920s MODEL T', cx, cy + 160);
      ctx.restore();
    }

    // Little money down + monthly payment boxes
    const downP = easeOutBack((t - 2.6) / 0.55);
    if (downP > 0) {
      ctx.save();
      ctx.translate(770, 445);
      ctx.scale(downP, downP);
      drawHandRect(-135, -58, 270, 116, 1, '#197A42', 8, boil + 55, 'rgba(25,122,66,0.12)');
      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.fillText('$ DOWN', 0, -4);
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.fillText('LITTLE UP FRONT', 0, 34);
      ctx.restore();
    }
    const moP = easeOutBack((t - 4.4) / 0.55);
    if (moP > 0) {
      ctx.save();
      ctx.translate(770, 610);
      ctx.scale(moP, moP);
      drawHandRect(-135, -58, 270, 116, 1, '#B45309', 8, boil + 65, 'rgba(217,119,6,0.12)');
      ctx.font = '900 42px "Inter", sans-serif';
      ctx.fillStyle = '#B45309';
      ctx.textAlign = 'center';
      ctx.fillText('+ MONTHLY', 0, -4);
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.fillText('PAYMENTS LATER', 0, 34);
      ctx.restore();
    }
    const stP = easeOutBack((t - 7.5) / 0.45);
    if (stP > 0) {
      ctx.save();
      ctx.translate(1280, 860);
      ctx.rotate(-0.05);
      ctx.scale(stP, stP);
      ctx.strokeStyle = '#197A42';
      ctx.lineWidth = 8;
      ctx.strokeRect(-320, -48, 640, 96);
      ctx.font = '700 54px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DRIVE IT HOME TODAY!', 0, 4);
      ctx.restore();
    }
  } else if (SPEC.variant === 'margin-magic') {
    // Ch 2: TWO stickmen — Investor (left) + Top-Hat Broker (right) handing over $900 loan!
    const celebrate = t >= 17.0;
    drawStickman(270, 680, 0.92, celebrate ? 'celebrate' : 'offer', t / 1.0, boil, 'cap');
    // Broker in Top Hat appears at t=5.2s on far right!
    if (t >= 5.0) {
      drawStickman(1740, 680, 0.88, 'smug', (t - 5.0) / 0.8, boil + 200, 'tophat');
      ctx.save();
      ctx.globalAlpha = clamp((t - 5.4) / 0.5);
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#78350F';
      ctx.textAlign = 'center';
      ctx.fillText('BROKER', 1740, 880);
      ctx.restore();
    }

    // Box 1: $100 YOUR CASH
    const b1 = easeOutBack((t - 0.8) / 0.6);
    if (b1 > 0) {
      ctx.save();
      ctx.translate(650, 430);
      ctx.scale(b1, b1);
      drawHandRect(-130, -90, 260, 180, 1, '#197A42', 8, boil + 11, 'rgba(25,122,66,0.12)');
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.fillText('YOUR CASH', 0, -42);
      ctx.font = '900 84px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.fillText('$100', 0, 44);
      ctx.restore();
    }

    // Plus sign + Box 2: $900 BROKER LOAN
    const b2 = easeOutBack((t - 5.4) / 0.6);
    if (b2 > 0) {
      ctx.save();
      ctx.font = '900 72px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.textAlign = 'center';
      ctx.fillText('+', 835, 452);
      ctx.translate(1035, 430);
      ctx.scale(b2, b2);
      drawHandRect(-145, -90, 290, 180, 1, '#B45309', 8, boil + 21, 'rgba(217,119,6,0.12)');
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#78350F';
      ctx.textAlign = 'center';
      ctx.fillText('BROKER LOAN (90%)', 0, -42);
      ctx.font = '900 84px "Inter", sans-serif';
      ctx.fillStyle = '#B45309';
      ctx.fillText('$900', 0, 44);
      ctx.restore();
    }

    // Equals -> $1,000 STOCK
    const b3 = easeOutBack((t - 7.4) / 0.6);
    if (b3 > 0) {
      ctx.save();
      ctx.font = '900 72px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.textAlign = 'center';
      ctx.fillText('=', 1240, 452);
      ctx.translate(1485, 430);
      ctx.scale(b3, b3);
      drawHandRect(-175, -90, 350, 180, 1, '#141414', 9, boil + 31, 'rgba(255,255,255,0.55)');
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.fillText('STOCK COLLATERAL', 0, -42);
      ctx.font = '900 82px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('$1,000', 0, 44);
      ctx.restore();
    }

    // Beat 2 (11.2s): Stock rises +20% -> $1,200
    const riseP = easeOutCubic((t - 11.2) / 0.7);
    if (riseP > 0) {
      drawHandLine(1485, 535, 1485, 625, riseP, '#197A42', 9, boil + 45, 2.0);
      ctx.save();
      ctx.globalAlpha = riseP;
      ctx.font = '900 36px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'right';
      ctx.fillText('STOCK RISES +20%', 1455, 595);
      drawHandRect(1310, 640, 350, 145, riseP, '#197A42', 9, boil + 52, 'rgba(25,122,66,0.14)');
      ctx.font = '900 80px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.fillText('$1,200', 1485, 738);
      ctx.restore();
    }

    // Beat 3 (15.5s): Repay $900 -> $100 TRIPLED TO $300!
    const repP = easeOutBack((t - 15.5) / 0.65);
    if (repP > 0) {
      drawHandLine(1290, 715, 1145, 715, clamp((t - 15.3) / 0.45), '#141414', 8, boil + 60, 1.8);
      ctx.save();
      ctx.translate(840, 725);
      ctx.scale(repP, repP);
      drawHandRect(-280, -95, 560, 190, 1, '#197A42', 10, boil + 70, 'rgba(25,122,66,0.16)');
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.fillText('REPAY $900 LOAN → YOU KEEP:', 0, -44);
      ctx.font = '900 78px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.fillText('$300  (3×!)', 0, 42);
      ctx.restore();
    }

    // Final stamp: IT FELT LIKE MAGIC
    const magP = easeOutBack((t - 19.8) / 0.45);
    if (magP > 0) {
      ctx.save();
      ctx.translate(1120, 935);
      ctx.rotate(-0.04);
      ctx.scale(magP, magP);
      ctx.strokeStyle = '#197A42';
      ctx.lineWidth = 8;
      ctx.strokeRect(-330, -46, 660, 92);
      ctx.font = '700 54px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IT FELT LIKE MAGIC', 0, 4);
      ctx.restore();
    }
  } else if (SPEC.variant === 'margin-call-bomb') {
    // Ch 2: Margin cuts both ways — shocked stickman + ringing 1929 rotary phone + bomb with lit fuse!
    const shocked = t >= 2.8;
    drawStickman(290, 675, 0.96, shocked ? 'shocked' : 'neutral', t / 0.9, boil, 'fedora');
    // Ringing 1929 candlestick telephone icon when margin call hits (t >= 6.4)
    if (t >= 6.4) {
      const shake = Math.sin(t * 48) * 5;
      ctx.save();
      ctx.translate(455 + shake, 650);
      drawHandRect(-28, 12, 56, 44, 1, '#141414', 6, boil + 111, '#27272A');
      drawHandLine(0, 12, 0, -44, 1, '#141414', 8, boil + 112, 1.2);
      drawHandCircle(0, -52, 18, 1, '#C83E32', 6, boil + 113, 1.4);
      ctx.font = '700 22px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('RING!!', 0, -82);
      ctx.restore();
    }

    // Beat 1 (0..6s): Stock falls -10% -> $100 WIPED OUT with giant red X
    const d1 = easeOutCubic((t - 0.8) / 0.6);
    if (d1 > 0) {
      ctx.save();
      ctx.globalAlpha = d1;
      drawHandRect(560, 330, 360, 210, d1, '#141414', 8, boil + 15, 'rgba(255,255,255,0.5)');
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('STOCK FALLS -10%', 740, 385);
      ctx.font = '900 94px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('$100', 740, 488);
      ctx.restore();
    }
    const xP = clamp((t - 3.0) / 0.55);
    if (xP > 0) {
      drawHandLine(540, 315, 940, 555, xP * 2, '#C83E32', 16, boil + 22, 2.8);
      drawHandLine(940, 315, 540, 555, xP * 2 - 1, '#C83E32', 16, boil + 23, 2.8);
      ctx.save();
      ctx.globalAlpha = clamp((t - 3.4) / 0.35);
      ctx.font = '700 44px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('WIPED OUT!', 740, 610);
      ctx.restore();
    }

    // Beat 2 (6.5..12.5s): MARGIN CALL stamp + forced selling
    const mcP = easeOutBack((t - 6.5) / 0.5);
    if (mcP > 0) {
      ctx.save();
      ctx.translate(740, 785);
      ctx.rotate(-0.05);
      ctx.scale(mcP, mcP);
      drawHandRect(-245, -80, 490, 160, 1, '#C83E32', 10, boil + 40, 'rgba(200,62,50,0.12)');
      ctx.font = '700 58px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('MARGIN CALL!', 0, -4);
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#141414';
      ctx.fillText('PAY MORE CASH OR FORCED SALE', 0, 46);
      ctx.restore();
    }

    // Beat 3 (12.5..18s): Hand-drawn round bomb with sputtering spark fuse!
    const bmP = easeOutBack((t - 12.2) / 0.6);
    if (bmP > 0) {
      const bx = 1430, by = 620;
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(bmP, bmP);
      // Round black bomb body
      ctx.fillStyle = '#181A1B';
      ctx.beginPath(); ctx.arc(0, 0, 145, 0, Math.PI * 2); ctx.fill();
      // Highlight arc
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 110, -2.5, -1.8); ctx.stroke();
      // Cap
      ctx.fillStyle = '#2B2E30';
      ctx.fillRect(-34, -172, 68, 36);
      // Curved fuse
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, -172);
      ctx.quadraticCurveTo(55, -245, 130, -225);
      ctx.stroke();
      // Animated sputtering spark at fuse tip!
      const spX = 130, spY = -225;
      for (let s = 0; s < 8; s++) {
        const ang = (s / 8) * Math.PI * 2 + t * 14;
        const len = 18 + Math.abs(Math.sin(t * 24 + s * 2)) * 26;
        ctx.strokeStyle = s % 2 === 0 ? '#F5C831' : '#EF4444';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(spX, spY);
        ctx.lineTo(spX + Math.cos(ang) * len, spY + Math.sin(ang) * len);
        ctx.stroke();
      }
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath(); ctx.arc(spX, spY, 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      const lblP = easeOutCubic((t - 14.5) / 0.5);
      ctx.save();
      ctx.globalAlpha = lblP;
      ctx.font = '700 46px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('THE FUSE ON THE BOMB', bx, 845);
      ctx.restore();
    }
  } else if (SPEC.variant === 'stock-pool-rigged') {
    // Ch 2: 4-step Wealthy Traders Stock Pool diagram on archival paper
    const steps = [
      { t: 1.5, num: '1', title: 'BUY QUIETLY', sub: 'Wealthy pool loads up', col: '#141414' },
      { t: 5.0, num: '2', title: 'FAKE HYPE', sub: 'Trade among themselves + press', col: '#B45309' },
      { t: 9.2, num: '3', title: 'PUBLIC RUSHES IN', sub: 'Everyday buyers pile in', col: '#197A42' },
      { t: 12.6, num: '4', title: 'SELL AT THE TOP', sub: 'Everyone else holds the bag', col: '#C83E32' },
    ];
    // Cluster of 3 Top-Hat Wealthy Traders forming a secret pool!
    drawStickman(165, 690, 0.72, 'smug', t / 0.9, boil + 1, 'tophat');
    drawStickman(295, 675, 0.78, t >= 12.6 ? 'celebrate' : 'smug', (t - 0.25) / 0.9, boil + 2, 'tophat');
    drawStickman(420, 695, 0.70, 'smug', (t - 0.5) / 0.9, boil + 3, 'tophat');
    ctx.save();
    ctx.globalAlpha = clamp(t / 0.8);
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('INSIDER POOL', 295, 895);
    ctx.restore();
    steps.forEach((st, idx) => {
      const p = easeOutBack((t - st.t) / 0.55);
      if (p <= 0) return;
      const colIdx = idx % 2;
      const rowIdx = Math.floor(idx / 2);
      const bx = 760 + colIdx * 620;
      const by = 430 + rowIdx * 285;
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(p, p);
      drawHandRect(-250, -98, 500, 196, 1, st.col, 8.5, boil + idx * 17, 'rgba(255,255,255,0.52)');
      ctx.font = '900 32px "IBM Plex Mono", monospace';
      ctx.fillStyle = st.col;
      ctx.textAlign = 'left';
      ctx.fillText('STEP 0' + st.num, -218, -42);
      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = st.col;
      ctx.fillText(st.title, -218, 16);
      ctx.font = '700 32px "Caveat", cursive';
      ctx.fillStyle = '#374151';
      ctx.fillText(st.sub, -218, 66);
      ctx.restore();
    });
  } else if (SPEC.variant === 'whitney-205') {
    // Ch 4: Tall Fedora Richard Whitney standing on NYSE trading post podium!
    const win = t >= 12.2;
    drawHandRect(245, 795, 230, 62, clamp(t / 0.5), '#141414', 8, boil + 150, 'rgba(30,41,59,0.14)');
    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#141414';
    ctx.textAlign = 'center';
    ctx.fillText('NYSE POST #2', 360, 834);
    drawStickman(360, 625, 1.02, win ? 'celebrate' : 'offer', t / 0.9, boil, 'fedora');

    const cardP = easeOutBack((t - 1.2) / 0.6);
    if (cardP > 0) {
      ctx.save();
      ctx.translate(980, 460);
      ctx.scale(cardP, cardP);
      drawHandRect(-310, -125, 620, 250, 1, '#197A42', 9, boil + 31, 'rgba(25,122,66,0.12)');
      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.fillText('U.S. STEEL  •  BID ABOVE MARKET', 0, -64);
      ctx.font = '900 104px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.fillText('$205 / SH', 0, 28);
      ctx.font = '700 34px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#141414';
      ctx.fillText('× 10,000 SHARES', 0, 88);
      ctx.restore();
    }

    const r2P = easeOutCubic((t - 7.8) / 0.65);
    if (r2P > 0) {
      ctx.save();
      ctx.globalAlpha = r2P;
      drawHandRect(1380, 355, 390, 210, r2P, '#141414', 8, boil + 45, 'rgba(255,255,255,0.5)');
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.fillText('CLOSING BELL', 1575, 415);
      ctx.font = '900 76px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.fillText('ONLY -2%', 1575, 505);
      ctx.restore();
    }

    const stP = easeOutBack((t - 12.0) / 0.45);
    if (stP > 0) {
      ctx.save();
      ctx.translate(1060, 790);
      ctx.rotate(-0.05);
      ctx.scale(stP, stP);
      ctx.strokeStyle = '#197A42';
      ctx.lineWidth = 9;
      ctx.strokeRect(-330, -52, 660, 104);
      ctx.font = '700 60px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('THE PANIC BROKE!', 0, 4);
      ctx.restore();
    }
  } else if (SPEC.variant === 'bank-run-domino') {
    // Ch 8: Why non-investors lost everything — Depositor -> Bank -> Speculator -> Crash -> Bank Run!
    const nodes = [
      { t: 0.6, x: 350, title: '1. FAMILIES', sub: 'Deposit savings', col: '#197A42' },
      { t: 3.4, x: 760, title: '2. BANKS LENT', sub: 'To speculators', col: '#B45309' },
      { t: 7.2, x: 1170, title: '3. NO INSURANCE', sub: 'Bets went bad', col: '#C83E32' },
      { t: 11.4, x: 1580, title: '4. BANK RUNS', sub: 'Savings GONE!', col: '#C83E32' },
    ];
    nodes.forEach((nd, idx) => {
      const p = easeOutBack((t - nd.t) / 0.55);
      if (p <= 0) return;
      if (idx > 0) {
        drawHandLine(nodes[idx - 1].x + 150, 520, nd.x - 150, 520, clamp((t - nd.t + 0.35) / 0.4), '#141414', 8, boil + idx * 9, 1.8);
      }
      ctx.save();
      ctx.translate(nd.x, 520);
      ctx.scale(p, p);
      drawHandRect(-148, -110, 296, 220, 1, nd.col, 8.5, boil + idx * 19, 'rgba(255,255,255,0.52)');
      ctx.font = '900 32px "Inter", sans-serif';
      ctx.fillStyle = nd.col;
      ctx.textAlign = 'center';
      ctx.fillText(nd.title, 0, -24);
      ctx.font = '700 34px "Caveat", cursive';
      ctx.fillStyle = '#1F2937';
      ctx.fillText(nd.sub, 0, 44);
      ctx.restore();
    });
    const stP = easeOutBack((t - 13.5) / 0.45);
    if (stP > 0) {
      // Hand-drawn tiny Bank Facade + CLOSED stamp next to banner!
      drawHandRect(220, 745, 220, 145, stP, '#141414', 7, boil + 180, 'rgba(255,255,255,0.5)');
      drawHandLine(205, 745, 330, 685, stP, '#141414', 7, boil + 181, 1.8);
      drawHandLine(330, 685, 455, 745, stP, '#141414', 7, boil + 182, 1.8);
      ctx.font = '900 32px "Inter", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('CLOSED', 330, 832);
      ctx.save();
      ctx.translate(1080, 820);
      ctx.rotate(-0.025);
      ctx.scale(stP, stP);
      ctx.strokeStyle = '#C83E32';
      ctx.lineWidth = 8;
      ctx.strokeRect(-450, -48, 900, 96);
      ctx.font = '700 48px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ZERO DEPOSIT INSURANCE IN 1929', 0, 4);
      ctx.restore();
    }
  } else if (SPEC.variant === 'fico-800-apartment') {
    // Ep 02 Cold Open: Two researchers (Bill Fair + Earl Isaac) in a San Rafael studio apartment pooling $400 + $400 = $800
    // Faint studio apartment frame lines
    drawHandRect(160, 175, 1600, 770, clamp(t / 0.6), 'rgba(20,20,20,0.22)', 4, boil + 11);
    // Window sketch top-right
    drawHandRect(1450, 225, 220, 195, clamp((t - 0.15) / 0.55), 'rgba(20,20,20,0.45)', 5, boil + 19, 'rgba(245,200,49,0.10)');
    drawHandLine(1560, 225, 1560, 420, clamp((t - 0.25) / 0.45), 'rgba(20,20,20,0.45)', 4, boil + 21);
    drawHandLine(1450, 322, 1670, 322, clamp((t - 0.30) / 0.45), 'rgba(20,20,20,0.45)', 4, boil + 23);

    // Left Researcher: Bill Fair (Engineer, fedora)
    drawStickman(410, 665, 1.0, 'offer', t / 0.85, boil + 10, 'fedora');
    ctx.save();
    ctx.globalAlpha = clamp((t - 0.35) / 0.4);
    ctx.font = '700 24px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'center';
    ctx.fillText('BILL FAIR  •  ENGINEER', 410, 888);
    ctx.restore();

    // Right Researcher: Earl Isaac (Mathematician, cap)
    drawStickman(1510, 665, 1.0, 'think', (t - 0.2) / 0.85, boil + 120, 'cap');
    ctx.save();
    ctx.globalAlpha = clamp((t - 0.5) / 0.4);
    ctx.font = '700 24px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'center';
    ctx.fillText('EARL ISAAC  •  MATHEMATICIAN', 1510, 888);
    ctx.restore();

    // Two $400 contribution boxes sliding in
    const b1P = easeOutBack((t - 0.9) / 0.55);
    if (b1P > 0) {
      ctx.save();
      ctx.translate(710, 430);
      ctx.scale(b1P, b1P);
      drawHandRect(-115, -54, 230, 108, 1, '#197A42', 7, boil + 45, 'rgba(25,122,66,0.12)');
      ctx.font = '900 54px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$400', 0, 2);
      ctx.restore();
    }
    const b2P = easeOutBack((t - 1.35) / 0.55);
    if (b2P > 0) {
      ctx.save();
      ctx.translate(1210, 430);
      ctx.scale(b2P, b2P);
      drawHandRect(-115, -54, 230, 108, 1, '#197A42', 7, boil + 55, 'rgba(25,122,66,0.12)');
      ctx.font = '900 54px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$400', 0, 2);
      ctx.restore();
    }
    if (t > 1.2) {
      ctx.save();
      ctx.globalAlpha = clamp((t - 1.2) / 0.35);
      ctx.font = '900 62px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.textAlign = 'center';
      ctx.fillText('+', 960, 448);
      ctx.restore();
    }

    // Center $800 TOTAL stamp slams right around t=2.7s ("eight hundred dollars")
    const totAt = Number(SPEC.totalAt ?? 2.65);
    const totP = easeOutBack((t - totAt) / 0.45);
    if (totP > 0) {
      ctx.save();
      ctx.translate(960, 675);
      ctx.rotate(-0.03);
      ctx.scale(totP, totP);
      drawHandRect(-265, -86, 530, 172, 1, '#B91C1C', 9, boil + 88, 'rgba(245,200,49,0.22)');
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#78350F';
      ctx.textAlign = 'center';
      ctx.fillText('SAN RAFAEL, CA  •  1956', 0, -40);
      ctx.font = '900 84px "Inter", sans-serif';
      ctx.fillStyle = '#B91C1C';
      ctx.textBaseline = 'middle';
      ctx.fillText('$800 TOTAL', 0, 26);
      ctx.restore();
    }
  } else if (SPEC.variant === 'dossier-gossip') {
    // Ch 1: Warm archival paper stickman sketch — Neighbor whispering gossip to RCC Field Investigator + ACCESS DENIED stamp
    // Subtle header rule
    ctx.save();
    ctx.globalAlpha = clamp(t / 0.45);
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('RETAIL CREDIT COMPANY  •  FIELD INVESTIGATION FILE', W / 2, 130);
    drawHandLine(320, 152, 1600, 152, clamp(t / 0.5), 'rgba(20,20,20,0.28)', 3, boil + 7);
    ctx.restore();

    // Left stickman: Neighbor gossiping
    drawStickman(310, 610, 0.98, 'offer', t / 0.8, boil + 15, 'cap');
    ctx.save();
    ctx.globalAlpha = clamp((t - 0.3) / 0.4);
    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'center';
    ctx.fillText('NEIGHBOR / BOSS', 310, 825);
    ctx.restore();

    // Right stickman: Field Investigator in fedora taking notes
    drawStickman(1610, 610, 0.98, 'think', (t - 0.2) / 0.8, boil + 95, 'fedora');
    ctx.save();
    ctx.globalAlpha = clamp((t - 0.45) / 0.4);
    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'center';
    ctx.fillText('FIELD INVESTIGATOR', 1610, 825);
    ctx.restore();

    // Center sketched Manila Dossier Card
    const cardP = clamp((t - 0.4) / 0.65);
    if (cardP > 0) {
      drawHandRect(560, 210, 800, 500, cardP, '#1A1A1A', 6, boil + 33, 'rgba(245, 222, 179, 0.32)');
      ctx.save();
      ctx.globalAlpha = cardP;
      ctx.font = '900 32px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#1A1A1A';
      ctx.textAlign = 'left';
      ctx.fillText('CONFIDENTIAL CHARACTER REPORT', 610, 272);
      drawHandLine(610, 292, 1310, 292, cardP, '#1A1A1A', 3, boil + 39);
      ctx.restore();
    }

    // 4 Gossip items popping in synced to exact VO words
    const items = SPEC.items || [
      { at: 5.2, text: '• Drinking Habits' },
      { at: 6.35, text: '• Marital Fights' },
      { at: 7.45, text: '• Political Views' },
      { at: 8.40, text: '• Lifestyle Gossip' }
    ];
    items.forEach((it, idx) => {
      const p = easeOutBack((t - it.at) / 0.35);
      if (p <= 0) return;
      const y = 365 + idx * 82;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p);
      ctx.translate(625, y);
      ctx.scale(0.85 + 0.15 * Math.min(1, p), 0.85 + 0.15 * Math.min(1, p));
      ctx.font = '700 48px "Caveat", cursive';
      ctx.fillStyle = '#991B1B';
      ctx.textAlign = 'left';
      ctx.fillText(it.text, 0, 0);
      ctx.restore();
    });

    // Crimson stamp slam: SECRET FILE • ACCESS DENIED
    const stampAt = Number(SPEC.stampAt ?? 10.0);
    const stP = easeOutBack((t - stampAt) / 0.32);
    if (stP > 0) {
      ctx.save();
      ctx.translate(960, 865);
      ctx.rotate(-0.035);
      ctx.scale(stP, stP);
      drawHandRect(-430, -54, 860, 108, 1, '#B91C1C', 9, boil + 120, 'rgba(185, 28, 28, 0.14)');
      ctx.font = '900 48px "Inter", sans-serif';
      ctx.fillStyle = '#B91C1C';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SECRET FILE  •  NO ACCESS', 0, 3);
      ctx.restore();
    }
  } else if (SPEC.variant === 'fico-50-letters') {
    // Ch 2: Warm archival paper stickman sketch — 50 Pitch Letters -> 49 Slashed Crimson X -> 1 Gold Survivor (American Investment Co.)
    const lettersAt = Number(SPEC.lettersAt ?? 3.5);
    const rejectAt = Number(SPEC.rejectAt ?? 8.0);
    const oneReplyAt = Number(SPEC.oneReplyAt ?? 10.65);

    ctx.save();
    ctx.globalAlpha = clamp(t / 0.45);
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText("1958  •  THE PITCH TO AMERICA'S LENDERS", W / 2, 118);
    drawHandLine(320, 140, 1600, 140, clamp(t / 0.5), 'rgba(20,20,20,0.28)', 3, boil + 13);
    ctx.restore();

    // Left & right researchers
    drawStickman(230, 620, 0.92, t >= oneReplyAt ? 'celebrate' : 'offer', t / 0.8, boil + 21, 'fedora');
    drawStickman(1690, 620, 0.92, t >= oneReplyAt ? 'celebrate' : 'think', (t - 0.15) / 0.8, boil + 81, 'cap');
    ctx.save();
    ctx.globalAlpha = clamp((t - 0.35) / 0.4);
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'center';
    ctx.fillText('BILL FAIR', 230, 825);
    ctx.fillText('EARL ISAAC', 1690, 825);
    ctx.restore();

    // 50 Envelopes Grid (5 rows x 10 cols) in center (x: 410..1510, y: 205..670)
    const cols = 10, rows = 5;
    const cellW = 106, cellH = 84;
    const gridX = 435, gridY = 210;
    const envBuildP = clamp((t - 0.4) / Math.max(1.2, lettersAt - 0.4));
    const rejP = clamp((t - rejectAt) / 1.35);
    const winP = easeOutBack((t - oneReplyAt) / 0.45);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c; // 0..49; index 49 (bottom-right) or 24 (center) is the 1 survivor! Let's make idx=24 (row 2 col 4) the 1 survivor!
        const isWinner = idx === 24;
        const showThr = idx / 50;
        if (envBuildP <= showThr) continue;
        const ex = gridX + c * cellW;
        const ey = gridY + r * cellH;
        const ew = 82, eh = 56;
        const localP = clamp((envBuildP - showThr) * 14);

        ctx.save();
        ctx.translate(ex + ew / 2, ey + eh / 2);
        const sc = isWinner && winP > 0 ? (1 + 0.38 * winP) : (0.7 + 0.3 * localP);
        ctx.scale(sc, sc);
        const bg = isWinner && winP > 0 ? 'rgba(245, 200, 49, 0.55)' : 'rgba(255, 250, 235, 0.82)';
        const strokeCol = isWinner && winP > 0 ? '#B45309' : '#262626';
        drawHandRect(-ew / 2, -eh / 2, ew, eh, 1, strokeCol, isWinner && winP > 0 ? 5 : 3.2, boil + idx * 3, bg);
        // Envelope V-flap
        drawHandLine(-ew / 2, -eh / 2, 0, 4, 1, strokeCol, 2.5, boil + idx * 5, 0.9);
        drawHandLine(ew / 2, -eh / 2, 0, 4, 1, strokeCol, 2.5, boil + idx * 7, 0.9);

        // Slash the other 49 with bold crimson X!
        if (!isWinner && rejP > 0) {
          const rOrder = idx < 24 ? idx / 49 : (idx - 1) / 49;
          if (rejP > rOrder) {
            ctx.strokeStyle = '#C81E1E';
            ctx.lineWidth = 6.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-ew / 2 + 10, -eh / 2 + 8); ctx.lineTo(ew / 2 - 10, eh / 2 - 8);
            ctx.moveTo(ew / 2 - 10, -eh / 2 + 8); ctx.lineTo(-ew / 2 + 10, eh / 2 - 8);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // Counter badge bottom-left / center-bottom
    if (t >= lettersAt - 0.2 && t < rejectAt) {
      const p = easeOutBack((t - (lettersAt - 0.2)) / 0.35);
      ctx.save();
      ctx.translate(W / 2, 765);
      ctx.scale(p, p);
      drawHandRect(-290, -48, 580, 96, 1, '#1A1A1A', 6, boil + 200, 'rgba(245,200,49,0.22)');
      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = '#1A1A1A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('50 MAJOR U.S. LENDERS', 0, 3);
      ctx.restore();
    } else if (t >= rejectAt && t < oneReplyAt) {
      const p = easeOutBack((t - rejectAt) / 0.3);
      ctx.save();
      ctx.translate(W / 2, 765);
      ctx.rotate(-0.025);
      ctx.scale(p, p);
      drawHandRect(-330, -52, 660, 104, 1, '#B91C1C', 8, boil + 210, 'rgba(185,28,28,0.14)');
      ctx.font = '900 50px "Inter", sans-serif';
      ctx.fillStyle = '#B91C1C';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('49 IGNORED OR SAID NO', 0, 3);
      ctx.restore();
    } else if (t >= oneReplyAt) {
      ctx.save();
      ctx.translate(W / 2, 790);
      ctx.scale(Math.min(1, winP), Math.min(1, winP));
      drawHandRect(-470, -64, 940, 128, 1, '#197A42', 8, boil + 220, 'rgba(25,122,66,0.14)');
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#78350F';
      ctx.textAlign = 'center';
      ctx.fillText('ONLY 1 COMPANY WROTE BACK  •  ST. LOUIS, MO', 0, -24);
      ctx.font = '900 48px "Inter", sans-serif';
      ctx.fillStyle = '#14532D';
      ctx.textBaseline = 'middle';
      ctx.fillText('AMERICAN INVESTMENT COMPANY', 0, 22);
      ctx.restore();
    }
  } else if (SPEC.variant === 'fico-debt-paradox') {
    // Ep 02 Ch 4: Warm archival paper stickman sketch — Cash-only debt-free person invisible to FICO black box
    const cashAt = SPEC.cashAt ?? 3.7;
    const blindAt = SPEC.blindAt ?? 6.9;
    const nudgeAt = SPEC.nudgeAt ?? 11.9;

    // Header kicker
    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.4);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('THE PARADOX AT THE CENTER OF THE SYSTEM', W / 2, 108);
    ctx.font = '900 62px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText('PAY CASH  •  OWE NOTHING  •  GO INVISIBLE', W / 2, 178);
    ctx.restore();

    // Left: Debt-free cash stickman (becomes semi-ghosted when algorithm goes blind!)
    const ghostAlpha = t >= blindAt ? Math.max(0.28, 1 - easeOutCubic((t - blindAt) / 0.8) * 0.72) : 1;
    ctx.save();
    ctx.globalAlpha = ghostAlpha;
    drawStickman(410, 565, 1.05, t >= blindAt ? 'worried' : 'happy', t / 0.7, boil + 10, 'fedora');
    drawMoneyStack(225, 650, 4, (t - 0.6) / 1.0, boil + 30);
    ctx.restore();

    // Dashed "invisible" halo around stickman once blind
    if (t >= blindAt) {
      const bp = easeOutCubic((t - blindAt) / 0.5);
      ctx.save();
      ctx.globalAlpha = bp;
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = '#B91C1C';
      ctx.lineWidth = 4;
      ctx.strokeRect(145, 315, 455, 435);
      ctx.setLineDash([]);
      ctx.font = '900 30px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#B91C1C';
      ctx.textAlign = 'center';
      ctx.fillText('INVISIBLE TO ALGORITHM', 372, 292);
      ctx.restore();
    }

    // Cash / Debt-Free badge under stickman
    if (t >= cashAt) {
      const cp = easeOutBack((t - cashAt) / 0.35);
      ctx.save();
      ctx.translate(372, 795);
      ctx.scale(Math.min(1, cp), Math.min(1, cp));
      drawHandRect(-220, -36, 440, 72, 1, '#15803D', 5, boil + 60, 'rgba(21,128,61,0.12)');
      ctx.font = '900 30px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#14532D';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$0 DEBT  •  100% CASH', 0, 2);
      ctx.restore();
    }

    // Right: Giant hand-drawn FICO Black Box scanner
    const boxP = easeOutCubic((t - 1.2) / 0.7);
    if (boxP > 0) {
      ctx.save();
      ctx.globalAlpha = boxP;
      drawHandRect(1080, 310, 640, 410, 1, '#111827', 8, boil + 90, '#121820');
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F5C831';
      ctx.textAlign = 'center';
      ctx.fillText('FICO BLACK BOX', 1400, 378);
      if (t < blindAt) {
        ctx.font = '700 42px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('SCANNING DEBT...', 1400, 520);
        const sweep = 0.5 + 0.5 * Math.sin(t * 4.5);
        ctx.strokeStyle = 'rgba(245, 200, 49, 0.55)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(1080, 440 + sweep * 140);
        ctx.lineTo(610, 440 + sweep * 140);
        ctx.stroke();
      } else {
        const erP = easeOutBack((t - blindAt) / 0.35);
        ctx.save();
        ctx.translate(1400, 525);
        ctx.scale(Math.min(1, erP), Math.min(1, erP));
        ctx.font = '900 66px "Inter", sans-serif';
        ctx.fillStyle = '#FF6B5B';
        ctx.fillText('NO SCORE', 0, -18);
        ctx.font = '700 28px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#F5F0E4';
        ctx.fillText('ERROR: ZERO DEBT HISTORY', 0, 44);
        ctx.restore();
        ctx.strokeStyle = '#B91C1C';
        ctx.lineWidth = 6;
        ctx.setLineDash([14, 12]);
        ctx.beginPath(); ctx.moveTo(625, 515); ctx.lineTo(1065, 515); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '900 72px "Inter", sans-serif';
        ctx.fillStyle = '#B91C1C';
        ctx.fillText('✕', 845, 538);
      }
      ctx.restore();
    }

    // Bottom paradox punchline stamp
    if (t >= nudgeAt) {
      const np = easeOutBack((t - nudgeAt) / 0.35);
      ctx.save();
      ctx.translate(W / 2, 935);
      ctx.rotate(-0.015);
      ctx.scale(Math.min(1, np), Math.min(1, np));
      drawHandRect(-660, -52, 1320, 104, 1, '#B91C1C', 7, boil + 150, 'rgba(185,28,28,0.13)');
      ctx.font = '900 40px "Inter", sans-serif';
      ctx.fillStyle = '#B91C1C';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NUDGED INTO DEBT JUST TO PROVE YOU CAN HANDLE IT', 0, 2);
      ctx.restore();
    }
  } else if (SPEC.variant === 'eo6102-exemptions') {
    // Ep 03 Cold Open: Warm archival paper stickman sketch — 3 Official Exemptions of EO 6102 Section 2
    const ex1At = Number(SPEC.ex1At ?? 1.15);
    const ex2At = Number(SPEC.ex2At ?? 4.15);
    const ex3At = Number(SPEC.ex3At ?? 5.75);
    const dentistAt = Number(SPEC.dentistAt ?? 8.35);

    // Header
    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.4);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('EXECUTIVE ORDER 6102  •  SECTION 2', W / 2, 102);
    ctx.font = '900 66px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText('OFFICIAL EXEMPTIONS BUILT INTO THE RULE', W / 2, 174);
    ctx.restore();

    // Left: Stickman in 1930s fedora pointing toward exemption ledger
    const pose = t >= dentistAt ? 'celebrate' : 'offer';
    drawStickman(310, 610, 1.08, pose, t / 0.85, boil + 12, 'fedora');

    // Hand-drawn Rulebook / Section 2 stamp under stickman
    const rbP = easeOutBack((t - 0.35) / 0.4);
    if (rbP > 0) {
      ctx.save();
      ctx.translate(310, 820);
      ctx.scale(Math.min(1, rbP), Math.min(1, rbP));
      drawHandRect(-185, -40, 370, 80, 1, '#1E293B', 5, boil + 40, 'rgba(212,166,58,0.16)');
      ctx.font = '900 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#78350F';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAID EQUAL CURRENCY', 0, 2);
      ctx.restore();
    }

    // 3 Sequential Hand-Drawn Exemption Cards on Right
    const cards = [
      {
        at: ex1At, y: 315, title: 'UP TO $100 PER PERSON',
        sub: 'GOLD COIN OR CERTIFICATES (~5 TROY OZ)',
        color: '#197A42', icon: 'coins',
      },
      {
        at: ex2At, y: 550, title: 'RARE COLLECTOR COINS',
        sub: 'RECOGNIZED SPECIAL NUMISMATIC VALUE',
        color: '#92400E', icon: 'collector',
      },
      {
        at: ex3At, y: 785, title: 'INDUSTRY, DENTISTS & JEWELERS',
        sub: 'LEGITIMATE PROFESSIONAL, INDUSTRIAL & ART USE',
        color: '#B91C1C', icon: 'ring',
      },
    ];

    cards.forEach((c, idx) => {
      const p = easeOutBack((t - c.at) / 0.42);
      if (p <= 0) return;
      ctx.save();
      ctx.translate(1155, c.y);
      ctx.scale(Math.min(1, p), Math.min(1, p));
      drawHandRect(-520, -86, 1040, 172, 1, '#18181B', 6, boil + 70 + idx * 31, 'rgba(255,255,255,0.62)');

      // Left green check badge
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(-445, 0, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-460, 2); ctx.lineTo(-449, 14); ctx.lineTo(-428, -12); ctx.stroke();

      // Text
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText(c.title, -385, -4);
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = c.color;
      ctx.fillText(c.sub, -385, 38);

      // Right hand-drawn mini prop icon
      ctx.save();
      ctx.translate(425, 0);
      ctx.strokeStyle = '#18181B';
      ctx.fillStyle = 'rgba(245, 200, 49, 0.35)';
      ctx.lineWidth = 4;
      if (c.icon === 'coins') {
        for (let k = 0; k < 3; k++) {
          ctx.beginPath(); ctx.ellipse(0, 20 - k * 16, 36, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      } else if (c.icon === 'collector') {
        ctx.beginPath(); ctx.arc(-8, -8, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(36, 36); ctx.stroke();
      } else {
        // Stacked gold bars (replaced hollow ring icon)
        const bars = [
          { x: -16, y: 18 },
          { x: 18, y: 18 },
          { x: 1, y: -4 },
        ];
        bars.forEach((b) => {
          ctx.fillStyle = '#F5C831';
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(b.x - 16, b.y - 9);
          ctx.lineTo(b.x + 16, b.y - 9);
          ctx.lineTo(b.x + 22, b.y + 9);
          ctx.lineTo(b.x - 22, b.y + 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
        if (t >= dentistAt) {
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.moveTo(1, -24); ctx.lineTo(1, -36); ctx.moveTo(-14, -20); ctx.lineTo(-22, -30); ctx.moveTo(16, -20); ctx.lineTo(24, -30); ctx.stroke();
        }
      }
      ctx.restore();
      ctx.restore();
    });
  } else if (SPEC.variant === '1933-money-trap') {
    // Ep 03 Ch 1: "In 1933, it was something stranger. It was a trap, built directly into the rules of American money."
    const yearAt = Number(SPEC.yearAt ?? 0.25);
    const trapAt = Number(SPEC.trapAt ?? 2.85);
    const isTrapped = t >= trapAt;

    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.35);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('NOT A CASH SHORTAGE  •  1933', W / 2, 108);
    ctx.font = '900 66px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText('SOMETHING STRANGER IN 1933', W / 2, 178);
    ctx.restore();

    // Left: Citizen stickman holding dollar note
    drawStickman(390, 620, 1.05, isTrapped ? 'shocked' : 'offer', t / 0.85, boil + 11, 'fedora');
    const billP = easeOutBack((t - 0.35) / 0.45);
    if (billP > 0) {
      ctx.save();
      ctx.translate(585, 520);
      ctx.scale(Math.min(1, billP), Math.min(1, billP));
      drawHandRect(-90, -45, 180, 90, 1, '#197A42', 6, boil + 33, 'rgba(25,122,66,0.14)');
      ctx.font = '900 42px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$1', 0, 2);
      ctx.restore();
    }

    // Center-Right: Big 1933 Year Card -> Transforms into Caged Rulebook Trap!
    const yP = easeOutBack((t - yearAt) / 0.42);
    if (yP > 0) {
      ctx.save();
      ctx.translate(1240, 495);
      ctx.scale(Math.min(1, yP), Math.min(1, yP));
      drawHandRect(-420, -185, 840, 370, 1, isTrapped ? '#B91C1C' : '#18181B', 7, boil + 55, 'rgba(255,255,255,0.60)');
      ctx.font = '900 132px "Playfair Display", Georgia, serif';
      ctx.fillStyle = isTrapped ? '#991B1B' : '#141414';
      ctx.textAlign = 'center';
      ctx.fillText('1933', 0, -42);
      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.fillText('RULES OF AMERICAN MONEY', 0, 32);

      // Vertical gold/iron cage bars drop over 1933 when "trap" hits!
      if (isTrapped) {
        const barDrop = clamp((t - trapAt) / 0.35);
        for (let bx = -320; bx <= 320; bx += 128) {
          drawHandLine(bx, -175, bx, -175 + 350 * barDrop, 1, '#92400E', 8, boil + 80 + bx, 1.8);
        }
      }
      ctx.restore();
    }

    // Crimson "A TRAP" Stamp
    if (isTrapped) {
      const stP = easeOutBack((t - (trapAt + 0.15)) / 0.32);
      if (stP > 0) {
        ctx.save();
        ctx.translate(1240, 770);
        ctx.rotate(-0.04);
        ctx.scale(Math.min(1, stP), Math.min(1, stP));
        ctx.fillStyle = 'rgba(200, 62, 50, 0.14)';
        ctx.strokeStyle = '#C83E32';
        ctx.lineWidth = 8;
        ctx.strokeRect(-280, -48, 560, 96);
        ctx.fillRect(-280, -48, 560, 96);
        ctx.font = '700 54px "Permanent Marker", sans-serif';
        ctx.fillStyle = '#C83E32';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BUILT-IN TRAP', 0, 4);
        ctx.restore();
      }
    }
  } else if (SPEC.variant === 'safety-valve-1933') {
    // Ep 03 Ch 1: Raise interest rates -> pull gold back in -> Early 1933: THAT SAFETY VALVE FAILED!
    const failAt = Number(SPEC.failAt ?? 4.8);
    const failed = t >= failAt;

    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.35);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('THE FED SAFETY VALVE  •  1913–1933', W / 2, 108);
    ctx.font = '900 64px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText(failed ? 'EARLY 1933: THE VALVE FAILED' : 'RAISE RATES TO PULL GOLD BACK', W / 2, 178);
    ctx.restore();

    // Left: Stickman turning hand-drawn pressure valve wheel
    drawStickman(340, 635, 1.0, failed ? 'shocked' : 'offer', t / 0.8, boil + 17, 'tophat');
    const vx = 720, vy = 520;
    const spin = failed ? 0.35 * Math.sin(t * 28) : t * 1.4;
    ctx.save();
    ctx.translate(vx, vy);
    ctx.rotate(spin);
    drawHandCircle(0, 0, 115, 1, failed ? '#C83E32' : '#197A42', 12, boil + 44, 2.2);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      drawHandLine(0, 0, Math.cos(a) * 110, Math.sin(a) * 110, 1, failed ? '#C83E32' : '#141414', 8, boil + 50 + k, 1.6);
    }
    ctx.restore();
    ctx.save();
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = failed ? '#C83E32' : '#197A42';
    ctx.textAlign = 'center';
    ctx.fillText('INTEREST RATE VALVE', vx, vy + 170);
    ctx.restore();

    // Right: Pressure gauge / Reserve box
    const boxP = easeOutBack((t - 0.5) / 0.45);
    if (boxP > 0) {
      ctx.save();
      ctx.translate(1350, 520);
      ctx.scale(Math.min(1, boxP), Math.min(1, boxP));
      drawHandRect(-320, -175, 640, 350, 1, failed ? '#C83E32' : '#18181B', 7, boil + 77, 'rgba(255,255,255,0.62)');
      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.fillText('NORMAL MECHANISM', 0, -110);
      ctx.font = '900 46px "Inter", sans-serif';
      ctx.fillStyle = '#197A42';
      ctx.fillText('HIGHER RATES ↑', 0, -32);
      ctx.font = '700 38px "Caveat", cursive';
      ctx.fillStyle = '#141414';
      ctx.fillText('Pulls gold & capital back in', 0, 30);

      if (failed) {
        drawHandLine(-290, -155, 290, 155, clamp((t - failAt) / 0.35), '#C83E32', 14, boil + 91, 2.8);
        drawHandLine(290, -155, -290, 155, clamp((t - failAt - 0.15) / 0.35), '#C83E32', 14, boil + 92, 2.8);
      }
      ctx.restore();
    }

    if (failed) {
      const stP = easeOutBack((t - (failAt + 0.35)) / 0.35);
      if (stP > 0) {
        ctx.save();
        ctx.translate(1350, 810);
        ctx.rotate(-0.04);
        ctx.scale(Math.min(1, stP), Math.min(1, stP));
        ctx.fillStyle = 'rgba(200, 62, 50, 0.16)';
        ctx.strokeStyle = '#C83E32';
        ctx.lineWidth = 8;
        ctx.strokeRect(-330, -46, 660, 92);
        ctx.fillRect(-330, -46, 660, 92);
        ctx.font = '700 50px "Permanent Marker", sans-serif';
        ctx.fillStyle = '#C83E32';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('EARLY 1933: FAILED!', 0, 4);
        ctx.restore();
      }
    }
  } else if (SPEC.variant === 'proclamation-2039') {
    // Ep 03 Ch 2: March 6, 1933 Proclamation 2039 — All banking halted + Gold & silver exports blocked
    const haltedAt = Number(SPEC.haltedAt ?? 0.3);
    const blockedAt = Number(SPEC.blockedAt ?? 2.74);

    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.35);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('PROCLAMATION 2039  •  MARCH 6, 1933 (1:00 A.M.)', W / 2, 108);
    ctx.font = '900 66px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText('THE NATIONWIDE BANK FREEZE', W / 2, 178);
    ctx.restore();

    // Left: Stickman outside locked bank window
    drawStickman(310, 635, 1.0, t >= blockedAt ? 'shocked' : 'neutral', t / 0.75, boil + 13, 'fedora');

    // Card 1: ALL BANKING TRANSACTIONS HALTED
    const c1P = easeOutBack((t - haltedAt) / 0.38);
    if (c1P > 0) {
      ctx.save();
      ctx.translate(1150, 395);
      ctx.scale(Math.min(1, c1P), Math.min(1, c1P));
      drawHandRect(-510, -105, 1020, 210, 1, '#C83E32', 7, boil + 31, 'rgba(255,255,255,0.65)');
      // Lock icon left
      ctx.fillStyle = '#C83E32';
      ctx.beginPath(); ctx.arc(-410, 0, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFF7ED';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(-410, -8, 13, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#FFF7ED';
      ctx.fillRect(-426, -6, 32, 26);

      ctx.textAlign = 'left';
      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('ALL BANKING TRANSACTIONS', -335, -14);
      ctx.font = '700 44px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.fillText('HALTED', -335, 48);
      ctx.restore();
    }

    // Card 2: GOLD & SILVER WITHDRAWALS & EXPORTS BLOCKED
    const c2P = easeOutBack((t - blockedAt) / 0.38);
    if (c2P > 0) {
      ctx.save();
      ctx.translate(1150, 700);
      ctx.scale(Math.min(1, c2P), Math.min(1, c2P));
      drawHandRect(-510, -105, 1020, 210, 1, '#92400E', 7, boil + 61, 'rgba(255,255,255,0.65)');

      // Hand-drawn gold bar with bold crimson X over it
      ctx.fillStyle = '#F5C831';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-442, -16); ctx.lineTo(-378, -16); ctx.lineTo(-368, 20); ctx.lineTo(-452, 20); ctx.closePath();
      ctx.fill(); ctx.stroke();
      const xProg = clamp((t - (blockedAt + 0.18)) / 0.3);
      if (xProg > 0) {
        drawHandLine(-458, -34, -362, 34, xProg * 2, '#C83E32', 9, boil + 81, 1.8);
        drawHandLine(-362, -34, -458, 34, xProg * 2 - 1, '#C83E32', 9, boil + 82, 1.8);
      }

      ctx.textAlign = 'left';
      ctx.font = '900 40px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('GOLD & SILVER WITHDRAWALS', -335, -14);
      ctx.font = '700 42px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.fillText('EXPORTS BLOCKED', -335, 48);
      ctx.restore();
    }
  } else if (SPEC.variant === 'eo6102-myth') {
    // Ep 03 Ch 3: Myth ("Federal agents seizing gold from every home") -> Crimson X + "NOT WHAT THE ORDER SAYS"
    const strikeAt = Number(SPEC.strikeAt ?? 6.25);
    const struck = t >= strikeAt;

    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.35);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('EXECUTIVE ORDER 6102  •  THE POPULAR MYTH', W / 2, 108);
    ctx.font = '900 66px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText(struck ? 'THAT IS NOT WHAT IT SAID' : 'WHAT MOST PEOPLE PICTURE', W / 2, 178);
    ctx.restore();

    // Left: Stickman inside hand-drawn home (ample headroom above hat)
    drawHandLine(155, 435, 340, 305, 1, '#141414', 8, boil + 11, 2.0);
    drawHandLine(340, 305, 525, 435, 1, '#141414', 8, boil + 12, 2.0);
    drawHandRect(185, 435, 310, 305, 1, '#141414', 7, boil + 13, 'rgba(255,255,255,0.45)');
    drawStickman(340, 650, 0.72, struck ? 'offer' : 'shocked', t / 0.75, boil + 14, 'cap');

    // Right: Myth Card crossed out at strikeAt!
    const boxP = easeOutBack((t - 0.35) / 0.42);
    if (boxP > 0) {
      ctx.save();
      ctx.translate(1190, 520);
      ctx.scale(Math.min(1, boxP), Math.min(1, boxP));
      drawHandRect(-490, -175, 980, 350, 1, struck ? '#9CA3AF' : '#C83E32', 7, boil + 31, 'rgba(255,255,255,0.68)');

      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = struck ? '#6B7280' : '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('POPULAR RUMOR', 0, -96);

      ctx.font = '900 48px "Inter", sans-serif';
      ctx.fillStyle = struck ? '#6B7280' : '#141414';
      ctx.fillText('FEDERAL AGENTS SEIZING GOLD', 0, -16);
      ctx.fillText('FROM EVERY HOME IN AMERICA', 0, 50);

      if (struck) {
        const xp = clamp((t - strikeAt) / 0.35);
        drawHandLine(-450, -145, 450, 145, xp * 2, '#C83E32', 14, boil + 51, 2.5);
        drawHandLine(450, -145, -450, 145, xp * 2 - 1, '#C83E32', 14, boil + 52, 2.5);
      }
      ctx.restore();
    }

    if (struck) {
      const stP = easeOutBack((t - (strikeAt + 0.25)) / 0.32);
      if (stP > 0) {
        ctx.save();
        ctx.translate(1190, 815);
        ctx.rotate(-0.035);
        ctx.scale(Math.min(1, stP), Math.min(1, stP));
        ctx.fillStyle = 'rgba(200, 62, 50, 0.16)';
        ctx.strokeStyle = '#C83E32';
        ctx.lineWidth = 8;
        ctx.strokeRect(-420, -48, 840, 96);
        ctx.fillRect(-420, -48, 840, 96);
        ctx.font = '700 48px "Permanent Marker", sans-serif';
        ctx.fillStyle = '#C83E32';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('NOT WHAT THE ORDER SAYS', 0, 4);
        ctx.restore();
      }
    }
  } else if (SPEC.variant === 'dental-vs-citizen') {
    // Ep 03 Ch 3: Columbus Dental (29 Gold Bars SHIPPED) vs Ordinary Citizen (NO Gold Coin Exchange)
    const citizenAt = Number(SPEC.citizenAt ?? 3.7);
    const showCit = t >= citizenAt;

    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.35);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('JULY 27, 1933  •  THE DOUBLE STANDARD', W / 2, 108);
    ctx.font = '900 66px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText('ONE RULE FOR DENTISTS, ONE FOR CITIZENS', W / 2, 178);
    ctx.restore();

    // Left Card: COLUMBUS DENTAL CO. -> 29 GOLD BARS
    const lP = easeOutBack((t - 0.25) / 0.42);
    if (lP > 0) {
      ctx.save();
      ctx.translate(520, 560);
      ctx.scale(Math.min(1, lP), Math.min(1, lP));
      drawHandRect(-370, -250, 740, 500, 1, '#92400E', 7, boil + 21, 'rgba(255,255,255,0.68)');
      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#92400E';
      ctx.textAlign = 'center';
      ctx.fillText('COLUMBUS DENTAL MFG. CO.', 0, -178);

      // Stack of 3 visible shiny gold bars
      for (let b = 0; b < 3; b++) {
        const bx = (b - 1) * 95;
        ctx.fillStyle = '#F5C831';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx - 34, -85); ctx.lineTo(bx + 34, -85); ctx.lineTo(bx + 44, -45); ctx.lineTo(bx - 44, -45); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.font = '900 54px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('29 GOLD BARS', 0, 26);
      ctx.font = '700 32px "Caveat", cursive';
      ctx.fillStyle = '#374151';
      ctx.fillText('Shipped by Cleveland Fed for false teeth', 0, 82);

      // Green APPROVED badge
      ctx.fillStyle = '#197A42';
      ctx.fillRect(-165, 132, 330, 62);
      ctx.font = '700 34px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#FFF7ED';
      ctx.textBaseline = 'middle';
      ctx.fillText('APPROVED ✓', 0, 165);
      ctx.restore();
    }

    // Right Card: ORDINARY CITIZENS -> NO GOLD COINS
    if (showCit) {
      const rP = easeOutBack((t - citizenAt) / 0.42);
      ctx.save();
      ctx.translate(1400, 560);
      ctx.scale(Math.min(1, rP), Math.min(1, rP));
      drawHandRect(-370, -250, 740, 500, 1, '#C83E32', 7, boil + 61, 'rgba(255,255,255,0.68)');
      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('ORDINARY CITIZENS', 0, -178);

      // Stickman cleanly on left + crossed-out gold coin & label cleanly on right
      drawStickman(-225, 42, 0.68, 'shocked', t / 0.8, boil + 63, 'fedora');
      ctx.fillStyle = '#F5C831';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(105, -55, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '900 34px "Inter", sans-serif';
      ctx.fillStyle = '#78350F';
      ctx.fillText('$20', 105, -44);
      const cxp = clamp((t - (citizenAt + 0.35)) / 0.3);
      if (cxp > 0) {
        drawHandLine(52, -102, 158, -8, cxp * 2, '#C83E32', 10, boil + 71, 2);
        drawHandLine(158, -102, 52, -8, cxp * 2 - 1, '#C83E32', 10, boil + 72, 2);
      }

      ctx.font = '900 38px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('NO GOLD EXCHANGE', 105, 58);
      ctx.fillStyle = '#C83E32';
      ctx.fillRect(-180, 132, 360, 62);
      ctx.font = '700 34px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#FFF7ED';
      ctx.textBaseline = 'middle';
      ctx.fillText('BLOCKED ✕', 0, 165);
      ctx.restore();
    }
    // Right Card: ORDINARY CITIZENS -> NO GOLD COINS (handled above)
  } else if (SPEC.variant === 'two-phases-1933') {
    // Ep 03 Ch 4: Nine months in limbo (May 1933 -> Jan 1934) in Two Deliberate Phases
    const p1At = Number(SPEC.phase1At ?? 2.6);
    const p2At = Number(SPEC.phase2At ?? 4.6);

    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.35);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('MAY 1, 1933  →  JANUARY 1934', W / 2, 108);
    ctx.font = '900 66px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText('NINE MONTHS IN TWO PHASES', W / 2, 178);
    ctx.restore();

    // Left stickman pondering waiting calendar
    drawStickman(270, 645, 0.92, t >= p1At ? 'offer' : 'neutral', t / 0.85, boil + 11, 'fedora');

    // Timeline arrow linking Phase 1 -> Phase 2
    drawHandLine(520, 560, 1690, 560, clamp((t - 0.5) / 0.8), '#78350F', 6, boil + 22, 1.5);

    // Phase 1 Box (APR - JUN 1933)
    const p1 = easeOutBack((t - p1At) / 0.42);
    if (p1 > 0) {
      ctx.save();
      ctx.translate(820, 560);
      ctx.scale(Math.min(1, p1), Math.min(1, p1));
      drawHandRect(-260, -165, 520, 330, 1, '#C83E32', 7, boil + 31, 'rgba(255,255,255,0.68)');
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.fillText('PHASE 01  •  APR–JUN', 0, -92);
      ctx.font = '900 40px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('CUT DOLLAR LOOSE', 0, -10);
      ctx.font = '700 34px "Caveat", cursive';
      ctx.fillStyle = '#374151';
      ctx.fillText('Suspend gold & erase clauses', 0, 68);
      ctx.restore();
    }

    // Phase 2 Box (OCT 1933 - JAN 1934)
    const p2 = easeOutBack((t - p2At) / 0.42);
    if (p2 > 0) {
      ctx.save();
      ctx.translate(1430, 560);
      ctx.scale(Math.min(1, p2), Math.min(1, p2));
      drawHandRect(-260, -165, 520, 330, 1, '#92400E', 7, boil + 61, 'rgba(255,255,255,0.68)');
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#92400E';
      ctx.textAlign = 'center';
      ctx.fillText('PHASE 02  •  OCT–JAN', 0, -92);
      ctx.font = '900 40px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('STEP GOLD HIGHER', 0, -10);
      ctx.font = '700 34px "Caveat", cursive';
      ctx.fillStyle = '#374151';
      ctx.fillText('Reflate & lock new dollar price', 0, 68);
      ctx.restore();
    }
  } else if (SPEC.variant === 'fed-to-treasury') {
    // Ep 03 Ch 5: 12 Federal Reserve Banks -> Ownership transferred to U.S. Treasury Vault
    const trAt = Number(SPEC.transferAt ?? 3.05);
    const transferred = t >= trAt;

    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.35);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('GOLD RESERVE ACT  •  SECTION TWO', W / 2, 108);
    ctx.font = '900 66px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText(transferred ? 'THE TREASURY OWNED THE GOLD' : '12 FEDERAL RESERVE BANKS', W / 2, 178);
    ctx.restore();

    // Left Box: 12 FEDERAL RESERVE BANKS
    const lP = easeOutBack((t - 0.15) / 0.4);
    if (lP > 0) {
      ctx.save();
      ctx.translate(450, 540);
      ctx.scale(Math.min(1, lP), Math.min(1, lP));
      drawHandRect(-290, -185, 580, 370, 1, transferred ? '#9CA3AF' : '#92400E', 7, boil + 21, 'rgba(255,255,255,0.65)');
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = transferred ? '#6B7280' : '#92400E';
      ctx.textAlign = 'center';
      ctx.fillText('12 FEDERAL RESERVE BANKS', 0, -110);
      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = transferred ? '#6B7280' : '#141414';
      ctx.fillText('MONETARY GOLD', 0, -32);
      ctx.font = '700 34px "Caveat", cursive';
      ctx.fillStyle = transferred ? '#C83E32' : '#374151';
      ctx.fillText(transferred ? 'Fed no longer owned it' : 'Held across 12 district vaults', 0, 34);
      if (transferred) {
        const xp = clamp((t - trAt) / 0.35);
        drawHandLine(-245, -145, 245, 145, xp * 2, '#C83E32', 12, boil + 31, 2.2);
        drawHandLine(245, -145, -245, 145, xp * 2 - 1, '#C83E32', 12, boil + 32, 2.2);
      }
      ctx.restore();
    }

    // Transfer arrow
    const arrP = clamp((t - 0.8) / 0.9);
    if (arrP > 0) {
      drawHandLine(775, 540, 1115, 540, arrP, '#92400E', 10, boil + 41, 1.8);
      if (arrP > 0.85) {
        drawHandLine(1080, 512, 1118, 540, 1, '#92400E', 10, boil + 42, 1.4);
        drawHandLine(1080, 568, 1118, 540, 1, '#92400E', 10, boil + 43, 1.4);
      }
    }

    // Right Box: U.S. TREASURY
    const rP = easeOutBack((t - Math.max(0.5, trAt - 0.4)) / 0.42);
    if (rP > 0) {
      ctx.save();
      ctx.translate(1450, 540);
      ctx.scale(Math.min(1, rP), Math.min(1, rP));
      drawHandRect(-295, -195, 590, 390, 1, '#92400E', 8, boil + 61, 'rgba(255,255,255,0.72)');
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#92400E';
      ctx.textAlign = 'center';
      ctx.fillText('UNITED STATES GOVERNMENT', 0, -118);

      ctx.fillStyle = '#F5C831';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-80, -70); ctx.lineTo(80, -70); ctx.lineTo(98, -28); ctx.lineTo(-98, -28); ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.font = '900 48px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('U.S. TREASURY', 0, 34);
      if (transferred) {
        ctx.fillStyle = '#197A42';
        ctx.fillRect(-195, 86, 390, 58);
        ctx.font = '700 32px "Permanent Marker", sans-serif';
        ctx.fillStyle = '#FFF7ED';
        ctx.textBaseline = 'middle';
        ctx.fillText('SOLE OWNER ✓', 0, 117);
      }
      ctx.restore();
    }
  } else if (SPEC.variant === 'bars-not-coins') {
    // Ep 03 Ch 5: Sections 5 & 6 — No Gold Redemption + Held as Bars, Not Coins
    const barsAt = Number(SPEC.barsAt ?? 3.4);
    const showBars = t >= barsAt;

    ctx.save();
    ctx.globalAlpha = easeOutCubic(t / 0.35);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'center';
    ctx.fillText('SECTIONS FIVE & SIX  •  NEW GOLD RULE', W / 2, 108);
    ctx.font = '900 66px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#18181B';
    ctx.fillText('BARRED REDEMPTION & HELD AS BARS', W / 2, 178);
    ctx.restore();

    // Left Card: GOLD COINS & REDEMPTION -> BARRED X
    const c1P = easeOutBack((t - 0.18) / 0.38);
    if (c1P > 0) {
      ctx.save();
      ctx.translate(520, 555);
      ctx.scale(Math.min(1, c1P), Math.min(1, c1P));
      drawHandRect(-350, -240, 700, 480, 1, '#C83E32', 7, boil + 11, 'rgba(255,255,255,0.68)');
      ctx.fillStyle = '#F5C831';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -88, 56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '900 40px "Inter", sans-serif';
      ctx.fillStyle = '#78350F';
      ctx.textAlign = 'center';
      ctx.fillText('$20', 0, -75);

      const xp = clamp((t - 0.55) / 0.35);
      if (xp > 0) {
        drawHandLine(-72, -155, 72, -20, xp * 2, '#C83E32', 11, boil + 21, 2);
        drawHandLine(72, -155, -72, -20, xp * 2 - 1, '#C83E32', 11, boil + 22, 2);
      }

      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.fillText('NOT COINS', 0, 40);
      ctx.font = '700 32px "Caveat", cursive';
      ctx.fillStyle = '#C83E32';
      ctx.fillText('No dollar-to-gold redemption', 0, 96);
      ctx.fillStyle = '#C83E32';
      ctx.fillRect(-170, 138, 340, 58);
      ctx.font = '700 32px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#FFF7ED';
      ctx.textBaseline = 'middle';
      ctx.fillText('BARRED ✕', 0, 169);
      ctx.restore();
    }

    // Right Card: MONETARY GOLD BARS -> HELD AS BARS ✓
    if (showBars) {
      const c2P = easeOutBack((t - barsAt) / 0.4);
      ctx.save();
      ctx.translate(1400, 555);
      ctx.scale(Math.min(1, c2P), Math.min(1, c2P));
      drawHandRect(-350, -240, 700, 480, 1, '#92400E', 7, boil + 51, 'rgba(255,255,255,0.68)');
      for (let b = 0; b < 3; b++) {
        const bx = (b - 1) * 100;
        ctx.fillStyle = '#F5C831';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx - 36, -108); ctx.lineTo(bx + 36, -108); ctx.lineTo(bx + 46, -64); ctx.lineTo(bx - 46, -64); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = '#141414';
      ctx.textAlign = 'center';
      ctx.fillText('HELD AS BARS', 0, 40);
      ctx.font = '700 32px "Caveat", cursive';
      ctx.fillStyle = '#374151';
      ctx.fillText('Stored inside Treasury bullion vaults', 0, 96);
      ctx.fillStyle = '#197A42';
      ctx.fillRect(-170, 138, 340, 58);
      ctx.font = '700 32px "Permanent Marker", sans-serif';
      ctx.fillStyle = '#FFF7ED';
      ctx.textBaseline = 'middle';
      ctx.fillText('REQUIRED ✓', 0, 169);
      ctx.restore();
    }
  } else {
    drawStickman(760, 620, 1.15, 'celebrate', t / 0.9, boil);
    drawMoneyStack(1160, 760, SPEC.stacks || 6, (t - 0.5) / 1.4, boil + 60);
    if (SPEC.subtitle) {
      const sp = easeOutCubic((t - 1.2) / 0.6);
      ctx.save();
      ctx.globalAlpha = sp;
      ctx.font = '700 44px "Caveat", cursive';
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.fillText(SPEC.subtitle, W / 2, 935);
      ctx.restore();
    }
  }
}

function renderChapterCard(t) {
  // Compact 2.5-4s Archival Noir Chapter Opener Card
  const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 60, W * 0.5, H * 0.5, W * 0.72);
  g.addColorStop(0, '#142422');
  g.addColorStop(0.65, '#0B1312');
  g.addColorStop(1, '#050808');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Faint ledger lines & editorial border
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.045)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 120) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 120) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(212, 166, 58, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 46, W - 112, H - 92);
  ctx.restore();

  const z = 1 + t * 0.015;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -H / 2);

  const kP = easeOutCubic(t / 0.45);
  ctx.save();
  ctx.globalAlpha = kP;
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#F5C831';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.chapter || SPEC.chapterNum || 'CHAPTER 01', W / 2, 410);
  ctx.restore();

  const hP = easeOutCubic((t - 0.18) / 0.55);
  const titleTxt = SPEC.title || 'THE PARTY';
  const titleFontSize = titleTxt.length > 18 ? 88 : (titleTxt.length > 13 ? 102 : 116);
  ctx.save();
  ctx.globalAlpha = hP;
  ctx.font = '900 ' + titleFontSize + 'px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#F5F0E4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleTxt, W / 2, 535 + (1 - hP) * 24);
  ctx.restore();

  const barP = easeOutCubic((t - 0.45) / 0.45);
  ctx.fillStyle = '#C83E32';
  ctx.fillRect(W / 2 - 210 * barP, 628, 420 * barP, 6);

  if (SPEC.subtitle) {
    const sP = easeOutCubic((t - 0.65) / 0.45);
    ctx.save();
    ctx.globalAlpha = sP * 0.88;
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#B8C4BE';
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.subtitle, W / 2, 686);
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.48;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderDataClimbChart(t) {
  // Reusable Dark Obsidian Ledger Chart: mode="climb" (Dow 64->381 6x) OR mode="peak-25yr" (Peak 381 -> 25 years to recover!)
  drawDarkGridBackground(t);
  const dur = SPEC.duration || 12;
  const isPeak25 = SPEC.mode === 'peak-25yr';

  // Kicker
  ctx.save();
  ctx.globalAlpha = easeOutCubic(t / 0.45);
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4A63A';
  ctx.textAlign = 'left';
  ctx.fillText(SPEC.kicker || 'DOW JONES INDUSTRIAL AVERAGE', 140, 125);
  ctx.restore();

  // Axes
  const axL = 170, axR = 1740, axT = 230, axB = 860;
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(axL, axT); ctx.lineTo(axL, axB); ctx.lineTo(axR, axB); ctx.stroke();
  ctx.restore();

  if (!isPeak25) {
    // Exponential climb 1921 (64 pts) -> Sep 1929 (381 pts)
    const pts = [
      [0.00, 0.14], [0.14, 0.20], [0.28, 0.22], [0.42, 0.28], [0.56, 0.36],
      [0.70, 0.49], [0.82, 0.67], [0.92, 0.86], [1.00, 0.96],
    ];
    const prog = easeInOut((t - 0.6) / Math.max(3.5, dur * 0.62));
    const maxSeg = prog * (pts.length - 1);

    const toXY = (u, v) => [axL + u * (axR - axL), axB - v * (axB - axT)];
    ctx.save();
    ctx.strokeStyle = '#34B371';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(52, 179, 113, 0.55)';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    let lastX = axL, lastY = axB;
    for (let i = 0; i < pts.length; i++) {
      if (i <= maxSeg) {
        const [x, y] = toXY(pts[i][0], pts[i][1]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        lastX = x; lastY = y;
      } else {
        const f = maxSeg - (i - 1);
        if (f > 0) {
          const u = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f;
          const v = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
          const [x, y] = toXY(u, v);
          ctx.lineTo(x, y);
          lastX = x; lastY = y;
        }
        break;
      }
    }
    ctx.stroke();
    ctx.fillStyle = '#F5C831';
    ctx.beginPath(); ctx.arc(lastX, lastY, 13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Rolling counter top-left (supports custom prefix/startVal/endVal/decimals/unit, defaults to Ep 01 64..381 PTS)
    const sVal = Number(SPEC.startVal ?? 64);
    const eVal = Number(SPEC.endVal ?? 381);
    const dec = Number(SPEC.decimals ?? 0);
    const rawVal = sVal + (eVal - sVal) * prog;
    const valStr = dec > 0 ? rawVal.toFixed(dec) : String(Math.round(rawVal));
    ctx.save();
    ctx.font = '900 128px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.textAlign = 'left';
    ctx.fillText((SPEC.prefix || '') + valStr + (SPEC.unit !== undefined ? SPEC.unit : ' PTS'), 230, 340);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#9CA3AF';
    ctx.fillText(SPEC.startLabel || 'SUMMER 1921: 64 PTS', axL, axB + 58);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#F5C831';
    ctx.fillText(SPEC.endLabel || 'SEP 1929: 381 PTS', axR, axB + 58);
    ctx.restore();

    // Gold badge near end ("6× HIGHER IN 8 YEARS")
    const bp = easeOutBack((t - dur * 0.68) / 0.5);
    if (bp > 0) {
      ctx.save();
      ctx.translate(640, 480);
      ctx.scale(bp, bp);
      ctx.fillStyle = '#F5C831';
      ctx.beginPath(); ctx.roundRect(-290, -46, 580, 92, 10); ctx.fill();
      ctx.font = '900 42px "Inter", sans-serif';
      ctx.fillStyle = '#0D1316';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SPEC.badge || '6× HIGHER IN 8 YEARS', 0, 2);
      ctx.restore();
    }
  } else {
    // Peak Sep 3, 1929 (381.17) -> Crash -> 25 YEARS TO RECOVER (1954)!
    const pts = [
      [0.00, 0.55], [0.16, 0.94], // Peak 1929
      [0.24, 0.42], [0.30, 0.14], // 1932 bottom (-89%)
      [0.48, 0.35], [0.64, 0.32], [0.82, 0.58], [1.00, 0.94], // 1954 recovery!
    ];
    const toXY = (u, v) => [axL + u * (axR - axL), axB - v * (axB - axT)];
    const [pkX, pkY] = toXY(0.16, 0.94);

    // Phase 1 (0..5.5s): Hit Peak 381.17 | Phase 2 (5.5..end): Crash & 25-year horizontal dashed bridge to 1954
    const p1 = easeOutCubic(t / 3.2);
    const p2 = easeInOut((t - 5.5) / 4.2);
    const segLimit = p1 * 1.0 + p2 * (pts.length - 2);

    // Horizontal dashed "381.17" ceiling line across 25 years
    if (p2 > 0.05) {
      ctx.save();
      ctx.setLineDash([14, 10]);
      ctx.strokeStyle = 'rgba(245, 200, 49, 0.72)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pkX, pkY);
      ctx.lineTo(pkX + (axR - pkX) * p2, pkY);
      ctx.stroke();
      ctx.restore();
    }

    // Draw line (gold up to peak, crimson crash, muted slate climb back)
    ctx.save();
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let i = 0; i < pts.length - 1; i++) {
      if (segLimit <= i) break;
      const f = Math.min(1, segLimit - i);
      const [x1, y1] = toXY(pts[i][0], pts[i][1]);
      const [x2, y2] = toXY(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f);
      ctx.strokeStyle = i === 0 ? '#F5C831' : (i <= 2 ? '#E0483B' : '#94A3B8');
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.restore();

    // Peak Callout
    const pkP = easeOutBack((t - 2.0) / 0.45);
    if (pkP > 0) {
      ctx.save();
      ctx.translate(pkX, pkY);
      ctx.fillStyle = '#F5C831';
      ctx.beginPath(); ctx.arc(0, 0, 12 * pkP, 0, Math.PI * 2); ctx.fill();
      ctx.font = '900 42px "Inter", sans-serif';
      ctx.fillStyle = '#F5C831';
      ctx.textAlign = 'left';
      ctx.fillText(SPEC.peakLabel || '381.17 PTS (SEP 3, 1929)', 22, -16);
      ctx.restore();
    }

    // Big 25 YEARS badge in middle of gap
    const y25 = easeOutBack((t - 7.0) / 0.55);
    if (y25 > 0) {
      ctx.save();
      ctx.translate(1100, 420);
      ctx.scale(y25, y25);
      ctx.fillStyle = '#C83E32';
      ctx.beginPath(); ctx.roundRect(-295, -56, 590, 112, 10); ctx.fill();
      ctx.font = '900 50px "Inter", sans-serif';
      ctx.fillStyle = '#FFF7ED';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SPEC.badge || '25 YEARS TO RECOVER', 0, 2);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = y25;
      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#D4A63A';
      ctx.textAlign = 'right';
      ctx.fillText(SPEC.endLabel || 'NOV 1954: BACK TO 381', axR, axB + 58);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9CA3AF';
      ctx.fillText('1929', pkX - 30, axB + 58);
      ctx.restore();
    }
  }
}

function renderIconRatio(t) {
  // Dark obsidian 20-person silhouette grid where ONLY 1 lights up gold ("Fewer than 1 in 20 Americans owned stock")
  drawDarkGridBackground(t);
  const total = SPEC.total || 20;
  const lit = SPEC.lit || 1;

  // Badge top (auto-sized pill width so text never clips!)
  const bP = easeOutCubic(t / 0.45);
  ctx.save();
  ctx.globalAlpha = bP;
  const badgeText = SPEC.badge || 'STRANGE FACT • 1929';
  ctx.font = '900 28px "IBM Plex Mono", monospace';
  const bw = Math.max(440, ctx.measureText(badgeText).width + 72);
  ctx.fillStyle = '#F5C831';
  ctx.beginPath(); ctx.roundRect(W / 2 - bw / 2, 110, bw, 58, 8); ctx.fill();
  ctx.fillStyle = '#0D1316';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, W / 2, 140);
  ctx.restore();

  // Draw centered vector person silhouettes (supports 1-row 8-icon or 2-row 20-icon ratios cleanly!)
  const cols = total <= 10 ? total : 10;
  const rows = Math.ceil(total / cols);
  const gapX = total <= 8 ? 168 : 140;
  const startX = W / 2 - ((cols - 1) * gapX) / 2;
  const startY = rows === 1 ? 470 : 360;
  const gapY = 210;
  for (let i = 0; i < total; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const px = startX + c * gapX;
    const py = startY + r * gapY;
    const pop = easeOutBack((t - 0.35 - i * 0.055) / 0.35);
    if (pop <= 0) continue;
    const isLit = i < lit && t >= 2.2;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(pop, pop);
    if (isLit) {
      ctx.shadowColor = 'rgba(245, 200, 49, 0.7)';
      ctx.shadowBlur = 28;
    }
    ctx.fillStyle = isLit ? '#F5C831' : 'rgba(203, 213, 225, 0.24)';
    // Head
    ctx.beginPath(); ctx.arc(0, -48, 22, 0, Math.PI * 2); ctx.fill();
    // Shoulders/Torso
    ctx.beginPath(); ctx.roundRect(-30, -20, 60, 74, [24, 24, 8, 8]); ctx.fill();
    ctx.restore();
  }

  // Headline + Subtitle bottom
  const hP = easeOutCubic((t - 2.3) / 0.6);
  if (hP > 0) {
    ctx.save();
    ctx.globalAlpha = hP;
    ctx.font = '900 92px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.headline || 'FEWER THAN 1 IN 20', W / 2, 825 + (1 - hP) * 18);
    ctx.font = '700 54px "Caveat", cursive';
    ctx.fillStyle = '#D4A63A';
    ctx.fillText(SPEC.subtitle || 'Americans actually owned stock in 1929', W / 2, 915);
    ctx.restore();
  }
}

function renderCompareBars(t) {
  // Reusable Dark Obsidian Side-by-Side Dramatic Bar Comparison ($15->$80k, $8B loans vs US cash, 6% vs 50%)
  drawDarkGridBackground(t);
  const kP = easeOutCubic(t / 0.45);
  ctx.save();
  ctx.globalAlpha = kP;
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4A63A';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.kicker || '1929 COMPARISON', W / 2, 130);
  ctx.restore();

  const baseY = 790;
  const maxH = 440;
  const leftP = easeOutCubic((t - 0.5) / 0.9);
  const rightP = easeOutCubic((t - 1.5) / 1.1);

  const lH = Math.max(40, maxH * (SPEC.leftPct ?? 0.25) * leftP);
  const rH = Math.max(40, maxH * (SPEC.rightPct ?? 0.95) * rightP);

  // Baseline
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(310, baseY); ctx.lineTo(1610, baseY); ctx.stroke();

  // Left Bar
  const lx = 630;
  ctx.save();
  ctx.fillStyle = SPEC.leftColor || '#64748B';
  ctx.beginPath(); ctx.roundRect(lx - 150, baseY - lH, 300, lH, [12, 12, 0, 0]); ctx.fill();
  ctx.globalAlpha = leftP;
  ctx.font = '900 74px "Inter", sans-serif';
  ctx.fillStyle = '#F5F0E4';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.leftVal || '$15', lx, baseY - lH - 34);
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(SPEC.leftLabel || 'LEFT', lx, baseY + 52);
  ctx.restore();

  // Right Bar
  const rx = 1290;
  ctx.save();
  ctx.fillStyle = SPEC.rightColor || '#F5C831';
  ctx.shadowColor = 'rgba(245, 200, 49, 0.28)';
  ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.roundRect(rx - 150, baseY - rH, 300, rH, [12, 12, 0, 0]); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = rightP;
  ctx.font = '900 84px "Inter", sans-serif';
  ctx.fillStyle = SPEC.rightColor || '#F5C831';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.rightVal || '$80,000', rx, baseY - rH - 34);
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#F2E8D5';
  ctx.fillText(SPEC.rightLabel || 'RIGHT', rx, baseY + 52);
  ctx.restore();

  // Verdict Banner bottom
  if (SPEC.verdict) {
    const vP = easeOutCubic((t - 2.9) / 0.55);
    if (vP > 0) {
      ctx.save();
      ctx.globalAlpha = vP;
      ctx.font = '700 54px "Caveat", cursive';
      ctx.fillStyle = '#F5C831';
      ctx.textAlign = 'center';
      ctx.fillText(SPEC.verdict, W / 2, 955 + (1 - vP) * 16);
      ctx.restore();
    }
  }
}

function renderBoomBustChart(t) {
  drawDarkGridBackground(t);
  const dur = SPEC.duration || 5;

  // Top-left label ("THE ECONOMY" / "NEW YORK STOCK EXCHANGE")
  const lblP = easeOutCubic(t / 0.45);
  ctx.save();
  ctx.globalAlpha = lblP * 0.78;
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(SPEC.kicker || 'NEW YORK STOCK EXCHANGE', 170, 195);
  ctx.restore();

  // Yellow highlight badge top-right/center (matches SS #3 "BOOM OR BUST")
  const badgeP = easeOutBack((t - 0.25) / 0.45);
  if (SPEC.badge && badgeP > 0) {
    ctx.save();
    ctx.translate(W * 0.62, 175);
    ctx.scale(badgeP, badgeP);
    ctx.font = '900 42px "Inter", sans-serif';
    const tw = ctx.measureText(SPEC.badge).width;
    const bw = tw + 56, bh = 74;
    ctx.fillStyle = SPEC.badgeBg || '#F5C831';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = '#0B0F18';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPEC.badge, 0, 2);
    ctx.restore();
  }

  // Baseline axis
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(170, 910); ctx.lineTo(1750, 910); ctx.stroke();
  ctx.restore();

  // Horizontal golden threshold line (like SS #3!)
  const goldY = 610;
  const goldP = easeOutCubic((t - 0.15) / 0.7);
  ctx.save();
  ctx.strokeStyle = '#F5C831';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(170, goldY);
  ctx.lineTo(170 + (1240 - 170) * goldP, goldY);
  ctx.stroke();
  ctx.restore();

  // Build smooth climb points (white) + dramatic crash points (crimson red)
  const climbPts = [
    [170, 740], [270, 705], [370, 725], [470, 650], [570, 665],
    [680, 560], [780, 490], [880, 420], [990, 395], [1090, 355], [1190, 325]
  ];
  const crashPts = [
    [1190, 325], [1255, 445], [1310, 520], [1370, 625], [1445, 700],
    [1510, 775], [1595, 815], [1685, 875]
  ];

  const drawSmoothPolyline = (pts, prog, color, glow, width) => {
    const p = clamp(prog);
    if (p <= 0) return null;
    const totalSegs = pts.length - 1;
    const exact = p * totalSegs;
    const full = Math.floor(exact);
    const frac = exact - full;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 22;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    let tipX = pts[0][0], tipY = pts[0][1];
    for (let i = 1; i <= full && i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
      tipX = pts[i][0]; tipY = pts[i][1];
    }
    if (full < totalSegs && frac > 0) {
      tipX = pts[full][0] + (pts[full + 1][0] - pts[full][0]) * frac;
      tipY = pts[full][1] + (pts[full + 1][1] - pts[full][1]) * frac;
      ctx.lineTo(tipX, tipY);
    }
    ctx.stroke();
    ctx.restore();
    return { x: tipX, y: tipY };
  };

  const climbDur = dur * 0.42;
  const crashStart = dur * 0.36;
  const crashDur = dur * 0.48;

  drawSmoothPolyline(climbPts, easeInOut(t / climbDur), '#F8FAFC', 'rgba(255,255,255,0.35)', 10);
  const tip = drawSmoothPolyline(crashPts, easeOutCubic((t - crashStart) / crashDur), '#E03E32', 'rgba(224,62,50,0.65)', 12);

  // Pulsing tip dot + red callout pill near crash
  if (tip && t > crashStart + 0.1) {
    ctx.save();
    ctx.fillStyle = '#E03E32';
    ctx.shadowColor = '#E03E32';
    ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Right callout badge (like SS #3 yellow tag on the right!)
  const rP = easeOutBack((t - (crashStart + crashDur * 0.45)) / 0.45);
  if (SPEC.crashTag && rP > 0) {
    ctx.save();
    ctx.translate(1545, 535);
    ctx.scale(rP, rP);
    ctx.font = '900 36px "Inter", sans-serif';
    const tw = ctx.measureText(SPEC.crashTag).width;
    const bw = tw + 46, bh = 66;
    ctx.fillStyle = SPEC.crashTagBg || '#C83E32';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPEC.crashTag, 0, 2);
    ctx.restore();
  }

  // Bottom year / caption markers
  ctx.save();
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(203,213,225,0.65)';
  if (SPEC.startLabel) ctx.fillText(SPEC.startLabel, 170, 960);
  if (SPEC.peakLabel) {
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.peakLabel, 1190, 960);
  }
  if (SPEC.endLabel) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#F87171';
    ctx.fillText(SPEC.endLabel, 1750, 960);
  }
  ctx.restore();
}

function renderStatCounter(t) {
  const theme = SPEC.theme || 'obsidian';
  if (theme === 'newspaper') {
    // Archival Newspaper Front-Page Flash + Tally Counter (Ch 8: ~9,000 Banks Failed)
    drawPaperBackground();
    ctx.save();
    ctx.strokeStyle = '#1A1A1A';
    ctx.lineWidth = 6;
    ctx.strokeRect(110, 88, W - 220, H - 176);
    ctx.lineWidth = 2;
    ctx.strokeRect(126, 104, W - 252, H - 208);
    ctx.font = '900 40px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#1A1A1A';
    ctx.textAlign = 'center';
    ctx.fillText('THE FINANCIAL CHRONICLE  •  SPECIAL EDITION', W / 2, 175);
    ctx.fillRect(160, 198, W - 320, 4);
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#C83E32';
    ctx.fillText(SPEC.badge || '1930 – 1933', W / 2, 275);
    const numP = easeOutCubic((t - 0.35) / 1.5);
    const curVal = Math.round((SPEC.startVal ?? 0) + ((SPEC.endVal ?? 9000) - (SPEC.startVal ?? 0)) * numP);
    ctx.font = '900 220px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#141414';
    ctx.fillText((SPEC.prefix || '') + curVal.toLocaleString('en-US') + (SPEC.suffix || ''), W / 2, 545);
    ctx.fillStyle = '#C83E32';
    ctx.fillRect(W / 2 - 280, 610, 560, 8);
    ctx.font = '900 58px "Inter", sans-serif';
    ctx.fillStyle = '#C83E32';
    ctx.fillText((SPEC.subtitle || 'AMERICAN BANKS FAILED').toUpperCase(), W / 2, 715);
    ctx.restore();
    return;
  }

  if (theme === 'ticker') {
    // Vintage Brass/Cream Wall Street Ticker Tape Rolling Counter (Ch 6: 16M+ Shares)
    drawDarkGridBackground(t);
    ctx.save();
    // Scrolling ticker tape strip across middle-top
    const tapeY = 235;
    ctx.fillStyle = '#E8DFC5';
    ctx.fillRect(0, tapeY - 46, W, 92);
    ctx.fillStyle = '#B45309';
    ctx.fillRect(0, tapeY - 46, W, 5);
    ctx.fillRect(0, tapeY + 41, W, 5);
    ctx.font = '700 32px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#1A1A1A';
    ctx.textAlign = 'left';
    const tickerStr = 'US STEEL 167 ▼   RCA 26 ▼   GM 36 ▼   GE 210 ▼   WHITE SEW $1 ▼   VOLUME RECORD 16,410,030   ';
    const shift = (t * 210) % 1480;
    ctx.fillText(tickerStr + tickerStr, -shift, tapeY + 12);

    const numP = easeOutCubic((t - 0.3) / 1.5);
    const curVal = Math.round((SPEC.startVal ?? 0) + ((SPEC.endVal ?? 16) - (SPEC.startVal ?? 0)) * numP);
    ctx.textAlign = 'center';
    ctx.font = '900 220px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F5C831';
    ctx.shadowColor = 'rgba(245, 200, 49, 0.35)';
    ctx.shadowBlur = 32;
    ctx.fillText((SPEC.prefix || '') + curVal.toLocaleString('en-US') + (SPEC.suffix || ''), W / 2, 575);
    ctx.shadowBlur = 0;
    ctx.font = '900 44px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.fillText((SPEC.subtitle || 'SHARES TRADED IN ONE DAY').toUpperCase(), W / 2, 720);
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#D4A63A';
    ctx.fillText(SPEC.badge || 'A RECORD THAT STOOD FOR 40 YEARS', W / 2, 790);
    ctx.restore();
    return;
  }

  if (theme === 'crimson-alert') {
    // High-tension Crimson Market Alert (Ch 5: Black Monday -13%)
    const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, '#2B0D10');
    g.addColorStop(0.6, '#140709');
    g.addColorStop(1, '#070304');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 72, 59, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(72, 64, W - 144, H - 128);
    const pulse = 0.75 + 0.25 * Math.sin(t * 7);
    ctx.fillStyle = 'rgba(224, 72, 59, ' + pulse.toFixed(2) + ')';
    ctx.fillRect(W / 2 - 340, 220, 680, 68);
    ctx.font = '900 32px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#FFF7ED';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPEC.badge || 'BLACK MONDAY  •  OCT 28, 1929', W / 2, 255);
    const numP = easeOutCubic((t - 0.35) / 1.3);
    const curVal = Math.round((SPEC.startVal ?? 0) + ((SPEC.endVal ?? 13) - (SPEC.startVal ?? 0)) * numP);
    const dispVal = (SPEC.prefix ?? '-') + curVal.toLocaleString('en-US') + (SPEC.suffix ?? '%');
    ctx.font = '900 ' + (dispVal.length >= 8 ? 196 : 245) + 'px "Inter", sans-serif';
    ctx.fillStyle = '#FF5B4D';
    ctx.shadowColor = 'rgba(255, 91, 77, 0.45)';
    ctx.shadowBlur = 40;
    ctx.fillText(dispVal, W / 2, 530);
    ctx.shadowBlur = 0;
    ctx.font = '700 54px "Caveat", cursive';
    ctx.fillStyle = '#F2E8D5';
    ctx.fillText(SPEC.subtitle || 'in a single day', W / 2, 745);
    ctx.restore();
    return;
  }

  drawDarkGridBackground(t);

  // Subtle slow zoom-in
  ctx.save();
  const z = 1 + t * 0.012;
  ctx.translate(W / 2, H / 2);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -H / 2);

  // Top yellow/gold pill badge (exact SS #4 vibe!)
  const badgeP = easeOutBack((t - 0.1) / 0.45);
  if (SPEC.badge && badgeP > 0) {
    ctx.save();
    ctx.translate(W / 2, 335);
    ctx.scale(badgeP, badgeP);
    ctx.font = '900 42px "Inter", sans-serif';
    const tw = ctx.measureText(SPEC.badge).width;
    const bw = tw + 64, bh = 74;
    ctx.fillStyle = SPEC.badgeBg || '#F5C831';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = '#0B0F18';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPEC.badge, 0, 2);
    ctx.restore();
  }

  // Huge rolling chunky white number (exact SS #4!)
  const numP = easeOutCubic((t - 0.35) / 1.45);
  const scaleP = easeOutBack((t - 0.3) / 0.55);
  const startVal = Number(SPEC.startVal ?? 0);
  const endVal = Number(SPEC.endVal ?? 89);
  const curVal = Math.round(startVal + (endVal - startVal) * numP);
  const formatted = curVal.toLocaleString('en-US');
  const display = (SPEC.prefix || '') + formatted + (SPEC.suffix || '');

  ctx.save();
  ctx.translate(W / 2, 540);
  ctx.scale(Math.max(0.01, scaleP), Math.max(0.01, scaleP));
  ctx.font = '900 208px "Inter", sans-serif';
  ctx.fillStyle = SPEC.valueColor || '#F5F2EB';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 30;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(display, 0, 0);
  ctx.restore();

  // Golden handwritten/italic subtitle underneath (exact SS #4!)
  const subP = easeOutCubic((t - 0.85) / 0.6);
  if (SPEC.subtitle && subP > 0) {
    ctx.save();
    ctx.globalAlpha = subP;
    ctx.font = '700 66px "Caveat", cursive';
    ctx.fillStyle = '#D4A63A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPEC.subtitle, W / 2, 740 + (1 - subP) * 18);
    ctx.restore();
  }

  ctx.restore();
}

function renderTitleCard(t) {
  // Archival Noir dark emerald-obsidian card matching Reel Economy banner!
  const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 80, W * 0.5, H * 0.5, W * 0.7);
  g.addColorStop(0, '#13201E');
  g.addColorStop(0.65, '#0D1514');
  g.addColorStop(1, '#060A09');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Faint ledger grid + compass circle
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.05)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 120) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 120) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(212, 166, 58, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 420, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // Gentle camera drift
  ctx.save();
  const z = 1 + t * 0.014;
  ctx.translate(W / 2, H / 2);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -H / 2);

  // Date kicker
  const kP = easeOutCubic(t / 0.6);
  ctx.save();
  ctx.globalAlpha = kP;
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4A63A';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.kicker || 'OCTOBER 29, 1929  •  WALL STREET', W / 2, 340);
  ctx.restore();

  // Main headline lines
  const lines = Array.isArray(SPEC.lines) ? SPEC.lines : [SPEC.title || 'THE WEEK AMERICA', 'LOST EVERYTHING'];
  lines.forEach((ln, idx) => {
    const p = easeOutCubic((t - 0.25 - idx * 0.25) / 0.65);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.font = '900 104px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F2E8D5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ln, W / 2, 470 + idx * 122 + (1 - p) * 24);
    ctx.restore();
  });

  // Crimson accent bar wiping across
  const barP = easeOutCubic((t - 0.85) / 0.55);
  ctx.fillStyle = '#C83E32';
  ctx.fillRect(W / 2 - 220 * barP, 680, 440 * barP, 8);

  // Channel / Subtitle footer
  const fP = easeOutCubic((t - 1.1) / 0.6);
  ctx.save();
  ctx.globalAlpha = fP * 0.85;
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#A8B5AE';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.subtitle || 'REEL ECONOMY  •  REAL HISTORY. REAL MONEY.', W / 2, 745);
  ctx.restore();

  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderArchivalOpening(t) {
  // OPTION 1: Real 1929 Wall Street archival photos + Editorial Typography + Ringing SVG Bell
  const bellAt = Number(SPEC.bellAt ?? 4.15);

  // Dark archival base
  ctx.fillStyle = '#090C0C';
  ctx.fillRect(0, 0, W, H);

  // Helper: draw pre-graded offscreen archival canvas (baked ONCE on load -> ~100x faster than per-frame CSS filter!)
  function drawArchivalImg(srcCanvasOrImg, zoom, panX, panY, alpha) {
    if (!srcCanvasOrImg || alpha <= 0) return;
    const iw = srcCanvasOrImg.naturalWidth || srcCanvasOrImg.width || 0;
    const ih = srcCanvasOrImg.naturalHeight || srcCanvasOrImg.height || 0;
    if (!iw || !ih) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    const scale = Math.max(W / iw, H / ih) * zoom;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (W - dw) / 2 + panX;
    const dy = (H - dh) / 2 + panY;
    ctx.drawImage(srcCanvasOrImg, dx, dy, dw, dh);
    ctx.restore();
  }

  // Smooth crossfade from Wall Street Pillars Crowd (bg1) -> Wall Street Canyon/NYSE (bg2) right at bellAt
  const fadeP = easeInOut((t - (bellAt - 0.35)) / 0.55);
  const bg1 = window.__REEL_IMAGES__ && window.__REEL_IMAGES__.bg1;
  const bg2 = window.__REEL_IMAGES__ && window.__REEL_IMAGES__.bg2;

  drawArchivalImg(bg1, 1.04 + t * 0.018, 0, -18 + t * 4, 1 - fadeP);
  drawArchivalImg(bg2, 1.08 + Math.max(0, t - bellAt) * 0.022, -Math.max(0, t - bellAt) * 8, 0, fadeP);

  // Atmospheric vignette + warm film edge + soft center legibility scrim
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.16, W * 0.5, H * 0.5, W * 0.68);
  vig.addColorStop(0, 'rgba(6, 9, 10, 0.38)');
  vig.addColorStop(0.65, 'rgba(6, 9, 10, 0.56)');
  vig.addColorStop(1, 'rgba(4, 6, 7, 0.90)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Subtle projector light flicker + drifting archival dust motes
  const flick = 0.03 * Math.sin(t * 27.3) + 0.02 * Math.sin(t * 13.7);
  if (flick > 0) {
    ctx.fillStyle = 'rgba(242, 232, 213, ' + flick.toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.save();
  const rnd = seededRand(1929);
  for (let i = 0; i < 36; i++) {
    const px = ((rnd() * W + t * (10 + rnd() * 18)) % W);
    const py = ((rnd() * H - t * (6 + rnd() * 14)) % H + H) % H;
    const r = 1.2 + rnd() * 2.4;
    ctx.fillStyle = 'rgba(242, 232, 213, ' + (0.08 + rnd() * 0.16).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Thin editorial archival frame border
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 166, 58, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 38, W - 88, H - 76);
  ctx.restore();

  // --- BEAT 1 (0.0s .. bellAt): Editorial Wall Street 1929 Date & Live 10:00 Clock ---
  const b1Out = 1 - easeInOut((t - (bellAt - 0.45)) / 0.40);
  if (b1Out > 0.01) {
    ctx.save();
    ctx.globalAlpha = b1Out;

    // Small crisp animated brass analog clock above kicker (sweeps 9:58 -> 10:00)
    const clkP = easeOutCubic(t / 0.65);
    const cx = W / 2, cy = 345;
    ctx.save();
    ctx.globalAlpha = b1Out * clkP;
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 14, 15, 0.78)';
    ctx.fill();
    ctx.strokeStyle = '#D4A63A';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    // 12 hour ticks
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.strokeStyle = k % 3 === 0 ? '#F2E8D5' : 'rgba(242,232,213,0.45)';
      ctx.lineWidth = k % 3 === 0 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 31, Math.sin(a) * 31);
      ctx.lineTo(Math.cos(a) * 37, Math.sin(a) * 37);
      ctx.stroke();
    }
    // Hour hand at 10 o'clock (-150 deg from 3 o'clock = -5*PI/6)
    const hAng = -Math.PI / 2 - (2 / 12) * Math.PI * 2;
    ctx.strokeStyle = '#F2E8D5';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hAng) * 20, Math.sin(hAng) * 20); ctx.stroke();
    // Minute hand sweeps from 9:56 -> 10:00 cleanly
    const mProg = easeOutCubic((t - 0.1) / 1.1);
    const mAng = -Math.PI / 2 - (1 - mProg) * 0.42;
    ctx.strokeStyle = '#F5C831';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(mAng) * 29, Math.sin(mAng) * 29); ctx.stroke();
    ctx.fillStyle = '#F5C831';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Kicker: TUESDAY • 10:00 AM
    const kP = easeOutCubic((t - 0.15) / 0.55);
    ctx.save();
    ctx.globalAlpha = b1Out * kP;
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F5C831';
    ctx.textAlign = 'center';
    ctx.fillText('TUESDAY   •   10:00 AM', W / 2, 434 + (1 - kP) * 14);
    ctx.restore();

    // Main Editorial Date: OCTOBER 29, 1929 (right on "October 29th 1929")
    const dP = easeOutCubic((t - 1.25) / 0.72);
    if (dP > 0) {
      ctx.save();
      ctx.globalAlpha = b1Out * dP;
      ctx.font = '900 124px "Playfair Display", Georgia, serif';
      ctx.fillStyle = '#F5F0E4';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 32;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OCTOBER 29, 1929', W / 2, 535 + (1 - dP) * 24);
      ctx.restore();

      // Crimson editorial rule wiping outward
      const rP = easeOutCubic((t - 1.55) / 0.55);
      ctx.fillStyle = '#C83E32';
      ctx.fillRect(W / 2 - 210 * rP, 622, 420 * rP, 5);

      // Subtitle: WALL STREET • NEW YORK
      const sP = easeOutCubic((t - 1.75) / 0.55);
      ctx.save();
      ctx.globalAlpha = b1Out * sP * 0.92;
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F2E8D5';
      ctx.textAlign = 'center';
      ctx.fillText('WALL STREET   •   NEW YORK', W / 2, 668);
      ctx.restore();
    }
    ctx.restore();
  }

  // --- BEAT 2 (bellAt .. end): Ringing Brass SVG Bell + Acoustic Waves + NEW YORK STOCK EXCHANGE ---
  const bt = t - bellAt;
  if (bt > -0.1) {
    const inP = easeOutCubic((bt + 0.1) / 0.35);
    const ringDecay = Math.exp(-Math.max(0, bt) * 1.15);
    const swing = bt > 0 ? Math.sin(bt * 34) * 0.24 * ringDecay : 0;

    // 3 concentric sound-wave ripples radiating from bell
    const bx = W / 2, by = 410;
    for (let w = 0; w < 3; w++) {
      const wt = bt - w * 0.28;
      if (wt > 0 && wt < 2.2) {
        const rp = wt / 2.2;
        const rad = 75 + rp * 340;
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 200, 49, ' + ((1 - rp) * 0.55).toFixed(3) + ')';
        ctx.lineWidth = Math.max(1.5, (1 - rp) * 5);
        ctx.beginPath();
        ctx.arc(bx, by, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Glowing brass bell icon (crisp flat-vector silhouette)
    ctx.save();
    ctx.globalAlpha = inP;
    ctx.translate(bx, by - 36);
    ctx.rotate(swing);
    ctx.shadowColor = 'rgba(245, 200, 49, 0.45)';
    ctx.shadowBlur = 28;
    // Crown ring
    ctx.strokeStyle = '#F5C831';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, -8, 12, 0, Math.PI * 2); ctx.stroke();
    // Bell body
    ctx.fillStyle = '#F5C831';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.bezierCurveTo(44, 4, 52, 44, 60, 74);
    ctx.lineTo(74, 92);
    ctx.lineTo(-74, 92);
    ctx.lineTo(-60, 74);
    ctx.bezierCurveTo(-52, 44, -44, 4, 0, 4);
    ctx.closePath();
    ctx.fill();
    // Subtle inner highlight
    ctx.fillStyle = 'rgba(255, 248, 214, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-14, 18);
    ctx.bezierCurveTo(-30, 32, -36, 56, -44, 78);
    ctx.lineTo(-28, 78);
    ctx.bezierCurveTo(-22, 56, -18, 34, -8, 18);
    ctx.closePath();
    ctx.fill();
    // Clapper
    ctx.fillStyle = '#C83E32';
    ctx.beginPath();
    ctx.arc(Math.sin(bt * 34) * 14 * ringDecay, 102, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Editorial typography under bell
    const h2P = easeOutCubic((bt - 0.12) / 0.48);
    ctx.save();
    ctx.globalAlpha = h2P;
    ctx.font = '900 84px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 24;
    ctx.textAlign = 'center';
    ctx.fillText('THE OPENING BELL', W / 2, 610 + (1 - h2P) * 18);
    ctx.restore();

    const sub2P = easeOutCubic((bt - 0.55) / 0.50);
    if (sub2P > 0) {
      ctx.save();
      ctx.globalAlpha = sub2P;
      ctx.fillStyle = '#C83E32';
      ctx.fillRect(W / 2 - 190 * sub2P, 650, 380 * sub2P, 5);
      ctx.font = '700 30px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F5C831';
      ctx.textAlign = 'center';
      ctx.fillText('NEW YORK STOCK EXCHANGE', W / 2, 704);
      ctx.restore();
    }
  }

  // Subtle film grain finish
  ctx.save();
  ctx.globalAlpha = 0.48;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderVectorWallStreetOpening(t) {
  // OPTION 2: Full Cinematic SVG/Canvas Flat-Vector Wall Street 1929 (Depth Theory atmosphere x Archival Noir)
  const bellAt = Number(SPEC.bellAt ?? 4.15);
  const bt = t - bellAt;
  const phase2 = easeInOut((t - (bellAt - 0.35)) / 0.65);

  // 1. Deep nocturnal-emerald & slate-blue atmospheric sky gradient
  const sky = ctx.createRadialGradient(W * 0.5, H * (0.28 - phase2 * 0.06), 40, W * 0.5, H * 0.45, W * 0.78);
  sky.addColorStop(0, '#1B383B');
  sky.addColorStop(0.45, '#102124');
  sky.addColorStop(1, '#050A0C');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // 2. Diagonal morning light beams / god rays (Depth Theory signature lighting!)
  ctx.save();
  const rays = [
    { x: 260, w: 170, a: 0.055 },
    { x: 640, w: 230, a: 0.08 },
    { x: 980, w: 260, a: 0.095 },
    { x: 1360, w: 190, a: 0.06 },
  ];
  for (let i = 0; i < rays.length; i++) {
    const r = rays[i];
    const drift = Math.sin(t * 0.55 + i * 1.4) * 26;
    const rg = ctx.createLinearGradient(r.x + drift, 0, r.x + drift + 220, H);
    rg.addColorStop(0, 'rgba(218, 238, 232, ' + (r.a * (1 + phase2 * 0.3)).toFixed(3) + ')');
    rg.addColorStop(0.75, 'rgba(218, 238, 232, ' + (r.a * 0.25).toFixed(3) + ')');
    rg.addColorStop(1, 'rgba(218, 238, 232, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(r.x + drift, 0);
    ctx.lineTo(r.x + r.w + drift, 0);
    ctx.lineTo(r.x + r.w + 260 + drift, H);
    ctx.lineTo(r.x + 190 + drift, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Camera subtle push-in + slight vertical lift when opening bell rings
  ctx.save();
  const camZ = 1.0 + t * 0.015 + phase2 * 0.04;
  const camY = phase2 * 45;
  ctx.translate(W / 2, H / 2 + camY);
  ctx.scale(camZ, camZ);
  ctx.translate(-W / 2, -H / 2);

  // 3. Distant 1929 Wall Street Art Deco Skyscraper Silhouettes (Parallax layer)
  ctx.save();
  const bldgs = [
    [0, 210, 190, 870], [170, 140, 175, 940], [330, 260, 150, 820],
    [1440, 230, 165, 850], [1585, 130, 175, 950], [1740, 200, 190, 880],
  ];
  bldgs.forEach(([x, y, w, h], idx) => {
    ctx.fillStyle = idx % 2 === 0 ? '#0B171A' : '#0E1C20';
    ctx.fillRect(x, y, w, h);
    // Art Deco stepped spire
    ctx.fillRect(x + w * 0.18, y - 48, w * 0.64, 48);
    ctx.fillRect(x + w * 0.36, y - 88, w * 0.28, 40);
    // Subtle warm lit office windows
    const wrnd = seededRand(400 + idx * 71);
    for (let wy = y + 36; wy < 820; wy += 34) {
      for (let wx = x + 22; wx < x + w - 28; wx += 28) {
        if (wrnd() > 0.68) {
          ctx.fillStyle = 'rgba(245, 200, 49, ' + (0.08 + wrnd() * 0.14).toFixed(2) + ')';
          ctx.fillRect(wx, wy, 12, 18);
        }
      }
    }
  });
  ctx.restore();

  // 4. Spotlight halo behind NYSE / Opening Bell (dramatic contrast like Depth Theory SS #4)
  if (phase2 > 0.01) {
    const sp = ctx.createRadialGradient(W / 2, 315, 24, W / 2, 315, 340);
    sp.addColorStop(0, 'rgba(245, 215, 110, ' + (0.28 * phase2).toFixed(3) + ')');
    sp.addColorStop(0.45, 'rgba(130, 210, 200, ' + (0.14 * phase2).toFixed(3) + ')');
    sp.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sp;
    ctx.fillRect(0, 0, W, H);
  }

  // 5. Hero Centerpiece: New York Stock Exchange Neoclassical Facade (SVG-style clean vector!)
  ctx.save();
  const nx = W / 2;
  const baseY = 930;

  // Pediment roof (iconic triangular facade)
  ctx.fillStyle = '#0D191C';
  ctx.strokeStyle = 'rgba(212, 166, 58, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(nx - 460, 470);
  ctx.lineTo(nx, 330);
  ctx.lineTo(nx + 460, 470);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner pediment triangle + subtle sculpted frieze bars
  ctx.fillStyle = '#122226';
  ctx.beginPath();
  ctx.moveTo(nx - 395, 456);
  ctx.lineTo(nx, 354);
  ctx.lineTo(nx + 395, 456);
  ctx.closePath();
  ctx.fill();

  // Entablature frieze beam
  ctx.fillStyle = '#101F23';
  ctx.fillRect(nx - 450, 470, 900, 46);
  ctx.fillStyle = 'rgba(212, 166, 58, 0.42)';
  ctx.fillRect(nx - 450, 470, 900, 3);
  ctx.fillRect(nx - 450, 513, 900, 3);

  // Engraved subtle header on frieze
  ctx.font = '700 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(242, 232, 213, 0.55)';
  ctx.textAlign = 'center';
  ctx.fillText('NEW  YORK  STOCK  EXCHANGE', nx, 500);

  // Dark recess behind columns (deep architectural shadow)
  ctx.fillStyle = '#060C0E';
  ctx.fillRect(nx - 425, 516, 850, 350);

  // Warm interior glow spilling from trading floor behind pillars
  const floorGlow = ctx.createLinearGradient(0, 560, 0, 866);
  floorGlow.addColorStop(0, 'rgba(212, 166, 58, 0.04)');
  floorGlow.addColorStop(1, 'rgba(212, 166, 58, 0.22)');
  ctx.fillStyle = floorGlow;
  ctx.fillRect(nx - 410, 560, 820, 306);

  // 6 Monumental Fluted Corinthian Columns
  const colPositions = [-365, -219, -73, 73, 219, 365];
  colPositions.forEach((ox) => {
    const cx = nx + ox;
    // Column shaft gradient (rim-lit!)
    const cg = ctx.createLinearGradient(cx - 26, 0, cx + 26, 0);
    cg.addColorStop(0, '#0D191C');
    cg.addColorStop(0.32, '#1D3338');
    cg.addColorStop(0.55, '#132428');
    cg.addColorStop(1, '#081012');
    ctx.fillStyle = cg;
    ctx.fillRect(cx - 25, 526, 50, 326);
    // Subtle gold rim highlight on left edge
    ctx.fillStyle = 'rgba(245, 200, 49, 0.24)';
    ctx.fillRect(cx - 25, 526, 3, 326);
    // Capital & base plinth
    ctx.fillStyle = '#182C30';
    ctx.fillRect(cx - 34, 516, 68, 14);
    ctx.fillRect(cx - 32, 850, 64, 16);
  });

  // Grand stone steps
  for (let s = 0; s < 4; s++) {
    ctx.fillStyle = s % 2 === 0 ? '#0E1B1E' : '#132428';
    ctx.fillRect(nx - 470 - s * 18, 866 + s * 18, 940 + s * 36, 18);
  }
  ctx.fillStyle = '#060B0D';
  ctx.fillRect(0, baseY, W, H - baseY + 120);
  ctx.restore(); // end step 5 NYSE facade

  // 6. 1929 Fedora-Hatted Crowd Silhouettes gathering along Wall Street steps
  const crnd = seededRand(19291029);
  for (let i = 0; i < 44; i++) {
    const px = 210 + (i / 43) * 1500 + (crnd() - 0.5) * 24;
    const py = 918 + (crnd() - 0.5) * 26;
    const sc = 0.78 + crnd() * 0.34;
    const bob = Math.sin(t * 2.2 + i * 1.7) * 1.8;
    ctx.save();
    ctx.translate(px, py + bob);
    ctx.scale(sc, sc);
    ctx.fillStyle = i % 3 === 0 ? '#05090A' : '#091214';
    // Coat torso
    ctx.beginPath();
    ctx.roundRect(-14, -22, 28, 48, 8);
    ctx.fill();
    // Head
    ctx.beginPath();
    ctx.arc(0, -34, 10, 0, Math.PI * 2);
    ctx.fill();
    // Classic 1929 Fedora hat (brim + crown)
    ctx.fillRect(-16, -42, 32, 4);
    ctx.beginPath();
    ctx.roundRect(-10, -51, 20, 10, 3);
    ctx.fill();
    ctx.restore();
  }

  // 7. BEAT 1 Hero Element (0.0s .. bellAt): Antique Brass Vector Clock above pediment ticking to 10:00 AM
  const clkFadeOut = 1 - easeInOut((t - (bellAt - 0.4)) / 0.35);
  if (clkFadeOut > 0.01) {
    const clkIn = easeOutBack(t / 0.65);
    ctx.save();
    ctx.globalAlpha = clkFadeOut;
    ctx.translate(nx, 205);
    ctx.scale(clkIn, clkIn);
    // Soft luminous halo behind clock
    const ch = ctx.createRadialGradient(0, 0, 10, 0, 0, 130);
    ch.addColorStop(0, 'rgba(245, 200, 49, 0.25)');
    ch.addColorStop(1, 'rgba(245, 200, 49, 0)');
    ctx.fillStyle = ch;
    ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2); ctx.fill();
    // Clock body
    ctx.fillStyle = '#0A1315';
    ctx.strokeStyle = '#F5C831';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(242, 232, 213, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.strokeStyle = k % 3 === 0 ? '#F2E8D5' : 'rgba(242,232,213,0.45)';
      ctx.lineWidth = k % 3 === 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 51, Math.sin(a) * 51);
      ctx.lineTo(Math.cos(a) * 60, Math.sin(a) * 60);
      ctx.stroke();
    }
    // Hour hand at 10:00
    const hA = -Math.PI / 2 - (2 / 12) * Math.PI * 2;
    ctx.strokeStyle = '#F2E8D5';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hA) * 34, Math.sin(hA) * 34); ctx.stroke();
    // Minute hand sweeping crisply to 12 (10:00 AM)
    const mP = easeOutCubic((t - 0.1) / 1.15);
    const mA = -Math.PI / 2 - (1 - mP) * 0.45;
    ctx.strokeStyle = '#F5C831';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(mA) * 50, Math.sin(mA) * 50); ctx.stroke();
    ctx.fillStyle = '#F5C831';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 8. BEAT 2 Hero Element (bellAt .. end): Ringing Brass Vector Bell + Soundwaves + Falling Stock Papers
  if (bt > -0.15) {
    const bIn = easeOutBack((bt + 0.15) / 0.45);
    const decay = Math.exp(-Math.max(0, bt) * 1.05);
    const swing = bt > 0 ? Math.sin(bt * 34) * 0.28 * decay : 0;
    const bx = nx, by = 225;

    // Expanding concentric sound-wave ripples
    for (let w = 0; w < 3; w++) {
      const wt = bt - w * 0.30;
      if (wt > 0 && wt < 2.4) {
        const rp = wt / 2.4;
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 200, 49, ' + ((1 - rp) * 0.62).toFixed(3) + ')';
        ctx.lineWidth = Math.max(1.5, (1 - rp) * 5.5);
        ctx.beginPath();
        ctx.arc(bx, by, 72 + rp * 380, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Ringing brass bell silhouette
    ctx.save();
    ctx.translate(bx, by - 44);
    ctx.scale(bIn, bIn);
    ctx.rotate(swing);
    ctx.shadowColor = 'rgba(245, 200, 49, 0.55)';
    ctx.shadowBlur = 32;
    ctx.strokeStyle = '#F5C831';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, -10, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#F5C831';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.bezierCurveTo(48, 4, 56, 48, 66, 82);
    ctx.lineTo(82, 102);
    ctx.lineTo(-82, 102);
    ctx.lineTo(-66, 82);
    ctx.bezierCurveTo(-56, 48, -48, 4, 0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#D9453A';
    ctx.beginPath();
    ctx.arc(Math.sin(bt * 34) * 16 * decay, 114, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Fluttering paper stock certificates & ticker tape falling across the scene
    const prnd = seededRand(8829);
    for (let i = 0; i < 22; i++) {
      const startX = 240 + prnd() * 1440;
      const delay = prnd() * 1.4;
      const pt = bt - delay;
      if (pt <= 0) continue;
      const py = -40 + pt * (170 + prnd() * 110);
      if (py > H + 60) continue;
      const px = startX + Math.sin(pt * 3.2 + i) * 48;
      const rot = pt * (1.8 + prnd() * 2.2) * (i % 2 === 0 ? 1 : -1);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = clamp(pt / 0.35) * 0.72;
      ctx.fillStyle = i % 4 === 0 ? '#F5C831' : '#EFE7D4';
      ctx.fillRect(-14, -9, 28, 18);
      ctx.fillStyle = 'rgba(20,25,25,0.35)';
      ctx.fillRect(-10, -4, 16, 2.5);
      ctx.fillRect(-10, 1, 20, 2.5);
      ctx.restore();
    }
  }

  ctx.restore(); // end camera transform

  // Floating atmospheric dust particles (always alive, Depth Theory texture)
  ctx.save();
  const drnd = seededRand(2910);
  for (let i = 0; i < 42; i++) {
    const px = ((drnd() * W + t * (8 + drnd() * 14)) % W);
    const py = ((drnd() * H - t * (5 + drnd() * 12)) % H + H) % H;
    const r = 1.4 + drnd() * 3.0;
    ctx.fillStyle = 'rgba(230, 240, 236, ' + (0.06 + drnd() * 0.14).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // 9. Editorial Typography & Depth Theory-style In-Scene Stamp + Lower-Left Pill
  // Beat 1 Center-Lower Editorial Date ("OCTOBER 29, 1929") over pillars
  const dIn = easeOutCubic((t - 1.35) / 0.65);
  const dOut = 1 - easeInOut((t - (bellAt - 0.3)) / 0.35);
  if (dIn > 0 && dOut > 0.01) {
    ctx.save();
    ctx.globalAlpha = dIn * dOut;
    ctx.font = '900 106px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.shadowColor = 'rgba(0,0,0,0.92)';
    ctx.shadowBlur = 28;
    ctx.textAlign = 'center';
    ctx.fillText('OCTOBER 29, 1929', W / 2, 685 + (1 - dIn) * 20);
    ctx.fillStyle = '#C83E32';
    ctx.fillRect(W / 2 - 190 * dIn, 718, 380 * dIn, 5);
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F5C831';
    ctx.fillText('TUESDAY  •  10:00 AM', W / 2, 764);
    ctx.restore();
  }

  // Beat 2 In-Scene Angled Framed Stamp ("THE OPENING BELL" — Depth Theory SS #5!)
  if (bt > 0.12) {
    const stP = easeOutBack((bt - 0.12) / 0.42);
    ctx.save();
    ctx.translate(W * 0.72, 290);
    ctx.rotate(-0.048);
    ctx.scale(stP, stP);
    ctx.fillStyle = 'rgba(7, 13, 15, 0.86)';
    ctx.strokeStyle = '#F5C831';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-245, -48, 490, 96, 6);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 44px "Inter", sans-serif';
    ctx.fillStyle = '#F5C831';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('THE OPENING BELL', 0, 2);
    ctx.restore();
  }

  // Lower-Left Verdict/Location Pill (Depth Theory SS #2-4!)
  const pillIn = easeOutCubic((t - 0.35) / 0.45);
  if (pillIn > 0) {
    const isBell = bt > 0.35;
    const label = isBell ? 'NEW YORK STOCK EXCHANGE' : 'WALL STREET  •  10:00 AM';
    ctx.save();
    ctx.globalAlpha = pillIn;
    ctx.translate(72, 956 + (1 - pillIn) * 18);
    ctx.font = '900 30px "Inter", sans-serif';
    const tw = ctx.measureText(label).width;
    const pw = tw + 96;
    ctx.fillStyle = 'rgba(8, 13, 15, 0.88)';
    ctx.strokeStyle = 'rgba(242, 232, 213, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(0, 0, pw, 68, 14); ctx.fill(); ctx.stroke();
    // Accent circle indicator
    ctx.fillStyle = isBell ? '#D9453A' : '#F5C831';
    ctx.beginPath(); ctx.arc(pw - 34, 34, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F2E8D5';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 28, 35);
    ctx.restore();
  }

  // Edge vignette & fine grain
  const ev = ctx.createRadialGradient(W / 2, H / 2, H * 0.38, W / 2, H / 2, W * 0.7);
  ev.addColorStop(0, 'rgba(0,0,0,0)');
  ev.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = ev;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderDominoChain(t) {
  // High-tension cascading 4-step domino reaction on dark obsidian grid (e.g. Ch 4 Margin Call Cascade)
  drawDarkGridBackground(t);
  const dur = SPEC.duration || 14;
  ctx.save();
  ctx.globalAlpha = easeOutCubic(t / 0.45);
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#F5C831';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.kicker || 'CHAIN REACTION', W / 2, 125);
  ctx.restore();

  const items = SPEC.items || [
    { num: '01', title: 'PRICES DROP -11%', sub: 'Sell orders bury the floor', col: '#F5C831' },
    { num: '02', title: 'MARGIN CALLS', sub: 'Telegrams & phones ring', col: '#F97316' },
    { num: '03', title: 'FORCED SELLING', sub: 'Brokers dump shares', col: '#E0483B' },
    { num: '04', title: 'PRICES COLLAPSE', sub: 'Triggers more margin calls', col: '#DC2626' },
  ];
  const stepGap = Math.max(1.2, (dur * 0.62) / items.length);
  const startX = 270, dx = 460;

  items.forEach((it, i) => {
    const showAt = Number.isFinite(it.at) ? it.at : (0.5 + i * stepGap);
    const p = easeOutBack((t - showAt) / 0.55);
    if (p <= 0) return;
    const cx = startX + i * dx, cy = 480;
    // Connecting arrow
    if (i > 0) {
      ctx.save();
      ctx.globalAlpha = clamp((t - (showAt - 0.2)) / 0.35);
      ctx.strokeStyle = '#E0483B';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(cx - dx + 185, cy); ctx.lineTo(cx - 185, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 205, cy - 16); ctx.lineTo(cx - 185, cy); ctx.lineTo(cx - 205, cy + 16); ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(i * 0.025 * clamp((t - (showAt + 0.3)) / 0.6)); // subtle domino lean!
    ctx.scale(p, p);
    ctx.fillStyle = 'rgba(15, 23, 34, 0.92)';
    ctx.strokeStyle = it.col || '#E0483B';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-175, -160, 350, 320, 14); ctx.fill(); ctx.stroke();
    ctx.font = '900 32px "IBM Plex Mono", monospace';
    ctx.fillStyle = it.col || '#E0483B';
    ctx.textAlign = 'center';
    ctx.fillText(it.num || ('0' + (i + 1)), 0, -90);
    const titleSize = (it.title || '').length > 14 ? 28 : 34;
    ctx.font = '900 ' + titleSize + 'px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.fillText(it.title, 0, -10);
    const subSize = (it.sub || '').length > 24 ? 21 : 24;
    ctx.font = '600 ' + subSize + 'px "Inter", sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(it.sub || '', 0, 56);
    ctx.restore();
  });

  if (SPEC.verdict) {
    const vAt = Number.isFinite(SPEC.verdictAt) ? SPEC.verdictAt : (dur * 0.72);
    const vp = easeOutBack((t - vAt) / 0.45);
    if (vp > 0) {
      ctx.save();
      ctx.translate(W / 2, 855);
      ctx.rotate(-0.025);
      ctx.scale(vp, vp);
      ctx.fillStyle = 'rgba(200, 62, 50, 0.16)';
      ctx.strokeStyle = '#E0483B';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(-380, -52, 760, 104, 8); ctx.fill(); ctx.stroke();
      const vSize = (SPEC.verdict || '').length > 20 ? 44 : 54;
      ctx.font = '900 ' + vSize + 'px "Inter", sans-serif';
      ctx.fillStyle = '#FF6B5B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SPEC.verdict, 0, 2);
      ctx.restore();
    }
  }
}

function renderSuckerRallyChart(t) {
  // Ch 8: 1929 Peak (381) -> 1930 Sucker's Rally Bounce -> July 1932 Bottom (41 pts, -89%!) + $10,000 -> $1,100
  drawDarkGridBackground(t);
  const dur = SPEC.duration || 28;
  const axL = 160, axR = 1750, axT = 210, axB = 820;

  ctx.save();
  ctx.globalAlpha = easeOutCubic(t / 0.45);
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4A63A';
  ctx.textAlign = 'left';
  ctx.fillText(SPEC.kicker || 'DOW JONES  •  1929–1932: THE LONG FALL', 160, 120);
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(axL, axT); ctx.lineTo(axL, axB); ctx.lineTo(axR, axB); ctx.stroke();
  ctx.restore();

  const pts = [
    [0.00, 0.94], // Sep 1929: 381
    [0.14, 0.50], // Nov 1929: 198
    [0.32, 0.74], // Apr 1930: 294 (SUCKER'S RALLY!)
    [0.52, 0.44], // Dec 1930
    [0.74, 0.22], // Dec 1931
    [1.00, 0.08], // Jul 1932: 41 (-89%!)
  ];
  const toXY = (u, v) => [axL + u * (axR - axL), axB - v * (axB - axT)];
  const p = easeInOut((t - 0.8) / Math.max(8, dur * 0.65));
  const segLim = p * (pts.length - 1);

  ctx.save();
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    if (segLim <= i) break;
    const f = Math.min(1, segLim - i);
    const [x1, y1] = toXY(pts[i][0], pts[i][1]);
    const [x2, y2] = toXY(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f);
    ctx.strokeStyle = i === 1 ? '#F5C831' : '#E0483B';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.restore();

  // Peak label
  const [p0x, p0y] = toXY(0, 0.94);
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#F2E8D5';
  ctx.textAlign = 'left';
  ctx.fillText('SEP 1929: 381 PTS', p0x + 18, p0y + 6);

  // Sucker's Rally callout (around t = 6s..13s)
  const srP = easeOutBack((t - 5.2) / 0.5);
  if (srP > 0) {
    const [rx, ry] = toXY(0.32, 0.74);
    ctx.save();
    ctx.translate(rx, ry - 68);
    ctx.scale(srP, srP);
    ctx.fillStyle = '#F5C831';
    ctx.beginPath(); ctx.roundRect(-210, -36, 420, 72, 8); ctx.fill();
    ctx.font = '900 32px "Inter", sans-serif';
    ctx.fillStyle = '#0D1316';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("1930 SUCKER'S RALLY", 0, 2);
    ctx.restore();
  }

  // Bottom callout: JULY 1932: 41 PTS (-89%)
  const botP = easeOutBack((t - dur * 0.62) / 0.55);
  if (botP > 0) {
    const [bx, by] = toXY(1.0, 0.08);
    ctx.save();
    ctx.translate(1320, 440);
    ctx.scale(botP, botP);
    ctx.fillStyle = 'rgba(200, 62, 50, 0.18)';
    ctx.strokeStyle = '#E0483B';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-300, -100, 600, 200, 12); ctx.fill(); ctx.stroke();
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F5C831';
    ctx.textAlign = 'center';
    ctx.fillText('JULY 1932 BOTTOM: 41 PTS', 0, -48);
    ctx.font = '900 92px "Inter", sans-serif';
    ctx.fillStyle = '#FF5B4D';
    ctx.fillText('-89%', 0, 44);
    ctx.restore();
    // Glowing dot on bottom
    ctx.fillStyle = '#FF5B4D';
    ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
  }

  // Bottom bar: $10,000 -> $1,100 + RCA -97%
  const shP = easeOutCubic((t - dur * 0.78) / 0.6);
  if (shP > 0) {
    ctx.save();
    ctx.globalAlpha = shP;
    ctx.font = '900 44px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F2E8D5';
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.bottomStat || '$10,000 AT PEAK  →  $1,100   •   RCA: -97%', W / 2, 940);
    ctx.restore();
  }
}

function renderChecklistCard(t) {
  // Versatile Archival Noir Checklist / Verdict Card (Ch 7 Myth, Ch 9 Reforms, Ch 10 Ingredients & 3 Lessons)
  drawDarkGridBackground(t);
  const dur = SPEC.duration || 12;
  const items = SPEC.items || [];

  const hP = easeOutCubic(t / 0.5);
  ctx.save();
  ctx.globalAlpha = hP;
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#F5C831';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.kicker || 'REEL ECONOMY', W / 2, 130);
  ctx.font = '900 76px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#F5F0E4';
  ctx.fillText(SPEC.title || 'KEY TAKEAWAYS', W / 2, 222);
  ctx.fillStyle = '#C83E32';
  ctx.fillRect(W / 2 - 180 * hP, 265, 360 * hP, 5);
  ctx.restore();

  const rowH = items.length <= 3 ? 165 : 132;
  const startY = items.length <= 3 ? 390 : 355;
  const defaultStep = Math.max(0.9, (dur * 0.65) / Math.max(1, items.length));

  items.forEach((it, idx) => {
    const showAt = Number.isFinite(it.at) ? it.at : (0.7 + idx * defaultStep);
    const p = easeOutCubic((t - showAt) / 0.5);
    if (p <= 0) return;
    const y = startY + idx * rowH;
    const isCross = it.icon === 'cross';
    const isWarn = it.icon === 'warn';
    const acc = isCross ? '#E0483B' : (isWarn ? '#F5C831' : '#34B371');

    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, (1 - p) * 20);
    ctx.fillStyle = 'rgba(13, 21, 26, 0.88)';
    ctx.strokeStyle = 'rgba(242, 232, 213, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(240, y - 48, W - 480, rowH - 28, 14); ctx.fill(); ctx.stroke();
    // Left color bar
    ctx.fillStyle = acc;
    ctx.fillRect(240, y - 48, 10, rowH - 28);

    // Icon badge
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(312, y - 48 + (rowH - 28) / 2, 26, 0, Math.PI * 2); ctx.fill();
    ctx.font = '900 30px "Inter", sans-serif';
    ctx.fillStyle = '#0A0E12';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sym = isCross ? '✕' : (isWarn ? '!' : (it.num || '✓'));
    ctx.fillText(sym, 312, y - 46 + (rowH - 28) / 2);

    // Title & optional sub
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '900 40px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    const cy = y - 48 + (rowH - 28) / 2;
    if (it.sub) {
      ctx.fillText(it.title, 372, cy - 4);
      ctx.font = '600 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(it.sub, 372, cy + 32);
    } else {
      ctx.fillText(it.title, 372, cy + 14);
    }
    ctx.restore();
  });
}

function renderBubbleTimeline(t) {
  // Configurable Historical Timeline (default Ch 10 Echoes; also supports custom stops e.g. 1830s -> 1900 -> 1913)
  drawDarkGridBackground(t);
  ctx.save();
  ctx.globalAlpha = easeOutCubic(t / 0.45);
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4A63A';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.kicker || 'HUMAN NATURE NEVER CHANGES', W / 2, 165);
  ctx.font = '900 72px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#F5F0E4';
  ctx.fillText(SPEC.headline || 'THE SAME PATTERN REPEATS', W / 2, 255);
  ctx.restore();

  const lineSpan = Number(SPEC.lineSpanSec ?? 3.8);
  const lineP = easeInOut((t - 0.4) / lineSpan);
  const y = 570, x0 = 240, x1 = 1680;
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 200, 49, 0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + (x1 - x0) * lineP, y); ctx.stroke();
  ctx.restore();

  const stops = Array.isArray(SPEC.stops) && SPEC.stops.length > 0 ? SPEC.stops : [
    { at: 0.6, x: 300, yr: '1929', lbl: 'WALL STREET CRASH', sub: 'Radio & Margin Debt', col: '#F5C831' },
    { at: 2.0, x: 760, yr: '2000', lbl: 'DOT-COM BUBBLE', sub: 'Internet Frenzy', col: '#F97316' },
    { at: 4.2, x: 1220, yr: '2008', lbl: 'HOUSING CRASH', sub: 'Subprime Leverage', col: '#E0483B' },
    { at: 6.8, x: 1620, yr: 'TODAY', lbl: 'NEXT FRENZY?', sub: '"Only Goes Up"', col: '#34B371' },
  ];
  stops.forEach((s) => {
    const p = easeOutBack((t - s.at) / 0.5);
    if (p <= 0) return;
    ctx.save();
    ctx.translate(s.x, y);
    ctx.scale(p, p);
    ctx.shadowColor = s.col;
    ctx.shadowBlur = 22;
    ctx.fillStyle = s.col;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = '900 58px "Inter", sans-serif';
    ctx.fillStyle = s.col;
    ctx.textAlign = 'center';
    ctx.fillText(s.yr, 0, -56);
    ctx.font = '900 28px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.fillText(s.lbl, 0, 74);
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(s.sub, 0, 112);
    ctx.restore();
  });
}

function renderOutroTeaser(t) {
  const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 60, W * 0.5, H * 0.5, W * 0.72);
  g.addColorStop(0, '#152523');
  g.addColorStop(0.65, '#0B1312');
  g.addColorStop(1, '#040707');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle ledger grid + brass frame
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.04)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 120) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 120) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(212, 166, 58, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 46, W - 112, H - 92);
  ctx.restore();

  if (SPEC.mode === 'end-screen') {
    // Reusable YouTube 5-6s End Screen Layout (zero speech, clean Video + Subscribe safe zones!)
    const hP = easeOutCubic(t / 0.5);
    ctx.save();
    ctx.globalAlpha = hP;
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F5C831';
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.kicker || 'REEL ECONOMY  •  REAL HISTORY. REAL MONEY.', W / 2, 138);
    ctx.font = '900 72px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.fillText(SPEC.headline || 'CONTINUE THE STORY', W / 2, 224);
    ctx.fillStyle = '#C83E32';
    ctx.fillRect(W / 2 - 170 * hP, 258, 340 * hP, 5);
    ctx.restore();

    // Left Video End Screen Safe Frame (16:9 box: x=170, y=335, w=820, h=462)
    const vP = easeOutCubic((t - 0.25) / 0.55);
    if (vP > 0) {
      ctx.save();
      ctx.globalAlpha = vP;
      ctx.fillStyle = 'rgba(8, 14, 15, 0.72)';
      ctx.strokeStyle = 'rgba(245, 200, 49, 0.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.roundRect(170, 335, 820, 462, 14);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F5C831';
      ctx.textAlign = 'center';
      ctx.fillText(SPEC.nextBadge || 'WATCH NEXT', 580, 520);
      ctx.font = '900 36px "Playfair Display", Georgia, serif';
      ctx.fillStyle = '#F5F0E4';
      ctx.fillText(SPEC.nextTitle || 'NEXT DOCUMENTARY', 580, 578);
      if (SPEC.nextSub) {
        ctx.font = '600 22px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(SPEC.nextSub, 580, 626);
      }
      ctx.restore();
    }

    // Right Subscribe Circle Safe Frame (cx=1425, cy=545, r=155)
    const sP = easeOutCubic((t - 0.45) / 0.55);
    if (sP > 0) {
      ctx.save();
      ctx.globalAlpha = sP;
      ctx.strokeStyle = 'rgba(212, 166, 58, 0.55)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(1425, 545, 155, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '900 34px "Playfair Display", Georgia, serif';
      ctx.fillStyle = '#F5F0E4';
      ctx.textAlign = 'center';
      ctx.fillText('REEL', 1425, 535);
      ctx.fillStyle = '#F5C831';
      ctx.fillText('ECONOMY', 1425, 578);
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#B8C4BE';
      ctx.fillText(SPEC.subLabel || 'SUBSCRIBE FOR MORE', 1425, 765);
      ctx.restore();
    }

    // Bottom subtle footer
    const fP = easeOutCubic((t - 0.65) / 0.5);
    if (fP > 0 && SPEC.footer) {
      ctx.save();
      ctx.globalAlpha = fP * 0.72;
      ctx.font = '600 22px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';
      ctx.fillText(SPEC.footer, W / 2, 945);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.drawImage(darkGrain, 0, 0, W, H);
    ctx.restore();
    return;
  }

  // Legacy Ep 01 Ch 10 End Screen: "REMEMBER THE PLATEAU" -> Subscribe + Next Episode: March 1933 Bank Holiday

  // Beat 1 (0..4.5s): REMEMBER THE PLATEAU
  const p1Out = 1 - easeInOut((t - 4.0) / 0.45);
  if (p1Out > 0.01) {
    const p1In = easeOutCubic(t / 0.55);
    ctx.save();
    ctx.globalAlpha = p1In * p1Out;
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F5C831';
    ctx.textAlign = 'center';
    ctx.fillText('THE NEXT TIME SOMEONE SAYS "THIS TIME IS DIFFERENT"', W / 2, 435);
    ctx.font = '900 104px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.fillText('REMEMBER THE PLATEAU', W / 2, 555);
    ctx.fillStyle = '#C83E32';
    ctx.fillRect(W / 2 - 220 * p1In, 600, 440 * p1In, 6);
    ctx.restore();
  }

  // Beat 2 (4.4s..end): NEXT EPISODE TEASER — MARCH 1933 BANK HOLIDAY
  const p2 = easeOutCubic((t - 4.4) / 0.6);
  if (p2 > 0) {
    ctx.save();
    ctx.globalAlpha = p2;
    ctx.fillStyle = '#F5C831';
    ctx.beginPath(); ctx.roundRect(W / 2 - 210, 260, 420, 56, 8); ctx.fill();
    ctx.font = '900 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#0A1012';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEXT ON REEL ECONOMY', W / 2, 289);

    ctx.textBaseline = 'alphabetic';
    ctx.font = '900 94px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.fillText('MARCH 1933', W / 2, 460);
    ctx.font = '700 44px "Inter", sans-serif';
    ctx.fillStyle = '#D4A63A';
    ctx.fillText('THE WEEK EVERY BANK IN AMERICA CLOSED', W / 2, 545);

    ctx.fillStyle = '#C83E32';
    ctx.fillRect(W / 2 - 190 * p2, 595, 380 * p2, 5);

    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#B8C4BE';
    ctx.fillText('SUBSCRIBE  •  REAL HISTORY. REAL MONEY.', W / 2, 680);
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderGrowthCurve(t) {
  // Ch 1 Unique Chart: Warm Archival Ledger Compounding Curve ($15/MO -> $80,000 IN 20 YEARS)
  drawPaperBackground();
  const dur = SPEC.duration || 10.6;
  ctx.save();
  // Vintage ledger ruled lines
  ctx.strokeStyle = 'rgba(120, 100, 72, 0.14)';
  ctx.lineWidth = 1.5;
  for (let y = 180; y <= 880; y += 70) { ctx.beginPath(); ctx.moveTo(150, y); ctx.lineTo(1770, y); ctx.stroke(); }

  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#78350F';
  ctx.textAlign = 'left';
  ctx.fillText(SPEC.kicker || "JOHN J. RASKOB'S 1929 COMPOUNDING PITCH", 160, 125);

  // Exponential curve from Year 0 ($15/mo) -> Year 20 ($80,000)
  const x0 = 210, x1 = 1660, y0 = 830, y1 = 250;
  ctx.strokeStyle = '#1A1A1A';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x0, y1 - 20); ctx.lineTo(x0, y0); ctx.lineTo(x1 + 30, y0); ctx.stroke();

  const prog = easeInOut((t - 0.5) / Math.min(5.5, dur * 0.58));
  const steps = 60;
  const maxS = Math.floor(prog * steps);
  ctx.save();
  ctx.strokeStyle = '#197A42';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let lx = x0, ly = y0;
  for (let i = 0; i <= maxS; i++) {
    const u = i / steps;
    const x = x0 + u * (x1 - x0);
    const y = y0 - Math.pow(u, 2.55) * (y0 - y1);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    lx = x; ly = y;
  }
  ctx.stroke();
  ctx.fillStyle = '#197A42';
  ctx.beginPath(); ctx.arc(lx, ly, 14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Dynamic compounding dollar readout
  const curDollar = Math.round(15 + Math.pow(prog, 2.55) * (80000 - 15));
  ctx.font = '900 118px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#141414';
  ctx.textAlign = 'left';
  ctx.fillText('$' + curDollar.toLocaleString('en-US'), 260, 390);
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#197A42';
  ctx.fillText('START: $15 / MONTH', 260, 455);

  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#4B5563';
  ctx.fillText('YEAR 0', x0, y0 + 48);
  ctx.textAlign = 'right';
  ctx.fillText('YEAR 20  →  $80,000', x1, y0 + 48);

  const vP = easeOutCubic((t - dur * 0.62) / 0.6);
  if (vP > 0) {
    ctx.globalAlpha = vP;
    ctx.font = '700 56px "Caveat", cursive';
    ctx.fillStyle = '#B45309';
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.verdict || '"It sounded like a law of nature..."', W / 2, 955);
  }
  ctx.restore();
}

function renderScaleBalance(t) {
  // Ch 2 Unique Chart: Dramatic Tilting Balance Scale ($8B+ Brokers' Loans outweighs ALL U.S. Cash!)
  drawDarkGridBackground(t);
  ctx.save();
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4A63A';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.kicker || 'WALL STREET DEBT BY 1929', W / 2, 125);

  // Fulcrum triangle
  const cx = W / 2, fy = 735;
  ctx.fillStyle = '#D4A63A';
  ctx.beginPath(); ctx.moveTo(cx, fy - 125); ctx.lineTo(cx - 72, fy); ctx.lineTo(cx + 72, fy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - 210, fy, 420, 18);

  // Tilting beam (tilts heavily right unless SPEC.balanced === true!)
  const tiltP = easeOutBack((t - 1.2) / 1.4);
  const angle = SPEC.balanced ? 0 : (0.21 * clamp(tiltP, 0, 1.15));
  const arm = 480;
  const lx = cx - Math.cos(angle) * arm, ly = (fy - 125) - Math.sin(angle) * arm;
  const rx = cx + Math.cos(angle) * arm, ry = (fy - 125) + Math.sin(angle) * arm;

  ctx.strokeStyle = '#F2E8D5';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(rx, ry); ctx.stroke();
  ctx.fillStyle = '#F5C831';
  ctx.beginPath(); ctx.arc(cx, fy - 125, 16, 0, Math.PI * 2); ctx.fill();

  // Left Pan
  const lVal = SPEC.leftVal || '~$4.8B';
  const lStroke = SPEC.leftColor || '#94A3B8';
  ctx.fillStyle = SPEC.balanced ? 'rgba(245, 200, 49, 0.16)' : 'rgba(100, 116, 139, 0.25)';
  ctx.strokeStyle = lStroke;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(lx - 185, ly - 175, 370, 165, 12); ctx.fill(); ctx.stroke();
  ctx.font = '900 ' + (lVal.length > 7 ? 42 : 72) + 'px "Inter", sans-serif';
  ctx.fillStyle = SPEC.balanced ? '#F5C831' : '#E2E8F0';
  ctx.textAlign = 'center';
  ctx.fillText(lVal, lx, ly - 92);
  ctx.font = '700 24px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(SPEC.leftLabel || 'ALL U.S. CASH & COINS', lx, ly - 34);

  // Right Pan
  const rVal = SPEC.rightVal || '$8B+';
  const rStroke = SPEC.rightColor || '#E0483B';
  ctx.fillStyle = SPEC.balanced ? 'rgba(52, 179, 113, 0.18)' : 'rgba(200, 62, 50, 0.26)';
  ctx.strokeStyle = rStroke;
  ctx.lineWidth = 5;
  ctx.shadowColor = SPEC.balanced ? 'rgba(52, 179, 113, 0.28)' : 'rgba(224, 72, 59, 0.35)';
  ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.roundRect(rx - 200, ry - 210, 400, 200, 12); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.font = '900 ' + (rVal.length > 7 ? 48 : 94) + 'px "Inter", sans-serif';
  ctx.fillStyle = SPEC.rightColor || '#FF5B4D';
  ctx.fillText(rVal, rx, ry - 108);
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#FFF7ED';
  ctx.fillText(SPEC.rightLabel || "BROKERS' LOANS", rx, ry - 40);

  const vP = easeOutCubic((t - Number(SPEC.verdictAt ?? 2.8)) / 0.6);
  if (vP > 0) {
    ctx.globalAlpha = vP;
    ctx.font = '700 54px "Caveat", cursive';
    ctx.fillStyle = '#F5C831';
    ctx.fillText(SPEC.verdict || 'More than all paper money & coins in America', W / 2, 925);
  }
  ctx.restore();
}

function renderGaugeCompare(t) {
  // Ch 3 Unique Chart: Side-by-Side Circular Financial Dials (6% Fed Rate vs 50% Expected Return)
  drawDarkGridBackground(t);
  ctx.save();
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4A63A';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.kicker || '1929 INVESTOR MATH', W / 2, 130);

  function drawDial(cx, cy, pct, valText, label, col, animP) {
    const r = 195;
    const startA = Math.PI * 0.75;
    const spanA = Math.PI * 1.5;
    // Track arc
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, startA, startA + spanA); ctx.stroke();
    // Active arc
    ctx.save();
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(cx, cy, r, startA, startA + spanA * pct * clamp(animP)); ctx.stroke();
    ctx.restore();
    // Center text
    const fs = String(valText).length >= 6 ? 68 : 84;
    ctx.font = '900 ' + fs + 'px "Inter", sans-serif';
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(valText, cx, cy - 8);
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(label, cx, cy + 165);
  }

  drawDial(580, 540, SPEC.leftPct ?? 0.14, SPEC.leftVal || '6%', SPEC.leftLabel || 'FED BORROWING RATE', SPEC.leftColor || '#E0483B', easeOutCubic((t - 0.3) / 0.9));
  drawDial(1340, 540, SPEC.rightPct ?? 0.92, SPEC.rightVal || '50%', SPEC.rightLabel || 'EXPECTED RETURN / YR', SPEC.rightColor || '#34B371', easeOutCubic((t - 1.2) / 1.1));

  // VS badge center
  ctx.font = '900 44px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#F5C831';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.centerLabel || 'VS', W / 2, 535);

  const vP = easeOutCubic((t - Number(SPEC.verdictAt ?? 2.6)) / 0.6);
  if (vP > 0) {
    ctx.globalAlpha = vP;
    ctx.font = '700 56px "Caveat", cursive';
    ctx.fillStyle = '#F5C831';
    ctx.fillText(SPEC.verdict || 'Borrowing at 6% sounded like a bargain', W / 2, 920);
  }
  ctx.restore();
}

function renderOrderSlipChaos(t) {
  // Ch 6 Brand-New Callback (replaces reused s05!): Flying NYSE paper order slips -> Zoomed Floor Ticket ($1 BID EXECUTED!)
  drawDarkGridBackground(t);
  const rnd = seededRand(19291029);
  // Falling / racing yellow & cream floor order slips in background
  for (let i = 0; i < 28; i++) {
    const bx = rnd() * W;
    const by = ((rnd() * H + t * (130 + rnd() * 140)) % (H + 140)) - 70;
    const rot = (rnd() - 0.5) * 1.4 + Math.sin(t * 2.5 + i) * 0.25;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.28 + rnd() * 0.25;
    ctx.fillStyle = i % 3 === 0 ? '#F3E5AB' : '#E5DEC9';
    ctx.fillRect(-52, -30, 104, 60);
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(-40, -14, 52, 6);
    ctx.fillStyle = '#374151';
    ctx.fillRect(-40, 2, 76, 4);
    ctx.fillRect(-40, 12, 62, 4);
    ctx.restore();
  }

  // Hero Zoomed NYSE Floor Order Ticket sliding onto desk!
  const cardP = easeOutBack((t - 0.6) / 0.7);
  if (cardP > 0) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.025);
    ctx.scale(cardP, cardP);
    // Paper ticket
    ctx.fillStyle = '#F4ECD8';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 45;
    ctx.beginPath(); ctx.roundRect(-470, -270, 940, 540, 8); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 4;
    ctx.strokeRect(-445, -245, 890, 490);

    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#78350F';
    ctx.textAlign = 'left';
    ctx.fillText('NEW YORK STOCK EXCHANGE  •  FLOOR ORDER TICKET', -410, -190);
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(-410, -170, 820, 3);

    ctx.font = '700 24px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#4B5563';
    ctx.fillText('SECURITY:', -410, -110);
    ctx.font = '900 48px "Inter", sans-serif';
    ctx.fillStyle = '#111827';
    ctx.fillText('WHITE SEWING MACHINE CO.', -410, -52);

    ctx.font = '700 24px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#4B5563';
    ctx.fillText('PRIOR HIGH: $48.00', -410, 28);
    ctx.fillText('MESSENGER BID:', -410, 96);
    ctx.font = '900 108px "Inter", sans-serif';
    ctx.fillStyle = '#197A42';
    ctx.fillText('$1.00 / SHARE', -410, 198);

    // Big crimson ink stamp: EXECUTED! (appears at t >= 3.6)
    const stP = easeOutBack((t - 3.6) / 0.35);
    if (stP > 0) {
      ctx.save();
      ctx.translate(230, 80);
      ctx.rotate(-0.18);
      ctx.scale(stP, stP);
      ctx.strokeStyle = '#C83E32';
      ctx.lineWidth = 10;
      ctx.strokeRect(-175, -54, 350, 108);
      ctx.font = '900 54px "Inter", sans-serif';
      ctx.fillStyle = '#C83E32';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXECUTED', 0, 3);
      ctx.restore();
    }
    ctx.restore();
  }
}

function renderBeliefDissolve(t) {
  // Ch 10 Brand-New Philosophical Callback (replaces reused s05!): Luminous $48 dissolving into golden dust -> $1
  const g = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.7);
  g.addColorStop(0, '#172426');
  g.addColorStop(0.6, '#0B1214');
  g.addColorStop(1, '#040708');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const disP = easeInOut((t - 3.4) / 2.4);
  // $48 fading & dissolving upward into particles
  if (disP < 0.98) {
    ctx.save();
    ctx.globalAlpha = 1 - disP;
    ctx.font = '900 240px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F5C831';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$48', W / 2, 470 - disP * 40);
    ctx.restore();
  }
  // Dissolving golden dust cloud bursting from $48
  if (t >= 3.2) {
    const dt = t - 3.2;
    const rnd = seededRand(4801);
    for (let i = 0; i < 95; i++) {
      const sx = W / 2 + (rnd() - 0.5) * 420;
      const sy = 470 + (rnd() - 0.5) * 160;
      const vx = (rnd() - 0.35) * 190;
      const vy = -(30 + rnd() * 140);
      const px = sx + vx * dt;
      const py = sy + vy * dt;
      const a = Math.max(0, 1 - dt / (2.5 + rnd() * 2.5));
      ctx.fillStyle = 'rgba(245, 200, 49, ' + (a * 0.78).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(px, py, 2 + rnd() * 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Stark $1 emerging from the dust!
  const oneP = easeOutCubic((t - 4.8) / 1.1);
  if (oneP > 0) {
    ctx.save();
    ctx.globalAlpha = oneP;
    ctx.font = '900 250px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.shadowColor = 'rgba(255,255,255,0.22)';
    ctx.shadowBlur = 30;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$1', W / 2, 475);
    ctx.restore();
  }

  // Editorial truth line at bottom
  const trP = easeOutCubic((t - 6.4) / 0.8);
  if (trP > 0) {
    ctx.save();
    ctx.globalAlpha = trP;
    ctx.fillStyle = '#C83E32';
    ctx.fillRect(W / 2 - 210 * trP, 675, 420 * trP, 5);
    ctx.font = '700 32px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F5C831';
    ctx.textAlign = 'center';
    ctx.fillText('THE TRUTH OF EVERY FINANCIAL PANIC', W / 2, 745);
    ctx.font = '700 58px "Caveat", cursive';
    ctx.fillStyle = '#F5F0E4';
    ctx.fillText('Prices are built on belief...', W / 2, 835);
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.44;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderVectorCreditOpening(t) {
  // Ep 02 Signature Vector Opening: 3-Digit Counter + House/Car/Keys Cards -> 300-850 Gauge + APPROVED / DENIED Stamp
  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 90, W * 0.5, H * 0.5, W * 0.72);
  g.addColorStop(0, '#142320');
  g.addColorStop(0.55, '#0D1514');
  g.addColorStop(1, '#060A09');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Crisp subtle archival ledger grid
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.055)';
  ctx.lineWidth = 1.5;
  const shiftX = (t * 8) % 96;
  for (let x = -96 + shiftX; x <= W + 96; x += 96) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 96) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();

  const houseAt = Number(SPEC.houseAt ?? 1.65);
  const carAt = Number(SPEC.carAt ?? 3.55);
  const keysAt = Number(SPEC.keysAt ?? 5.35);
  const gaugeAt = Number(SPEC.gaugeAt ?? 7.55);
  const approvedAt = Number(SPEC.approvedAt ?? 12.55);
  const deniedAt = Number(SPEC.deniedAt ?? 13.22);

  // --- BEAT 1 (0.0s .. gaugeAt): Rolling 3-Digit Aperture + 3 Flat-Vector Life Gatekeeper Cards ---
  const b1Out = 1 - easeInOut((t - (gaugeAt - 0.40)) / 0.38);
  if (b1Out > 0.01) {
    ctx.save();
    ctx.globalAlpha = b1Out;
    const z1 = 1 + t * 0.008;
    ctx.translate(W / 2, H / 2);
    ctx.scale(z1, z1);
    ctx.translate(-W / 2, -H / 2);

    // Kicker
    const kP = easeOutCubic(t / 0.45);
    ctx.save();
    ctx.globalAlpha = b1Out * kP;
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#D4A63A';
    ctx.textAlign = 'center';
    ctx.fillText('ONE THREE-DIGIT NUMBER', W / 2, 165);
    ctx.restore();

    // Brass-framed 3-digit counter aperture
    const boxP = easeOutBack((t - 0.12) / 0.5);
    if (boxP > 0) {
      ctx.save();
      ctx.translate(W / 2, 315);
      ctx.scale(boxP, boxP);
      ctx.fillStyle = 'rgba(10, 16, 15, 0.92)';
      ctx.strokeStyle = '#D4A63A';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-270, -108, 540, 216, 16); ctx.fill(); ctx.stroke();
      // Subtle inner brass hairline
      ctx.strokeStyle = 'rgba(212, 166, 58, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(-256, -94, 512, 188, 10); ctx.stroke();

      // Dynamic rolling 3-digit score (cycles smoothly between 540 and 820)
      const osc = Math.round(680 + Math.sin(t * 2.4) * 145 + Math.cos(t * 5.1) * 22);
      const val = Math.max(300, Math.min(850, osc));
      const str = String(val);
      // 3 mechanical digit slots
      [-155, 0, 155].forEach((dx, di) => {
        ctx.fillStyle = 'rgba(242, 232, 213, 0.06)';
        ctx.beginPath(); ctx.roundRect(dx - 64, -76, 128, 152, 10); ctx.fill();
        ctx.font = '900 132px "IBM Plex Mono", monospace';
        ctx.fillStyle = val >= 700 ? '#F5C831' : (val < 600 ? '#FF5B4D' : '#F2E8D5');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(str[di], dx, 4);
      });
      ctx.restore();
    }

    // Connecting gold lines from counter down to 3 cards
    const drawCard = (cx, cy, showAt, title, sub, iconKind) => {
      const p = easeOutBack((t - showAt) / 0.45);
      if (p <= 0) return;
      // Connector line
      ctx.save();
      ctx.strokeStyle = 'rgba(212, 166, 58, 0.42)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(W / 2, 424);
      ctx.lineTo(W / 2, 495);
      ctx.lineTo(cx, 495);
      ctx.lineTo(cx, cy - 135);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(p, p);
      ctx.fillStyle = 'rgba(15, 25, 23, 0.94)';
      ctx.strokeStyle = '#D4A63A';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-215, -135, 430, 270, 16); ctx.fill(); ctx.stroke();

      // Flat-vector crisp icon
      ctx.strokeStyle = '#F5C831';
      ctx.fillStyle = 'rgba(245, 200, 49, 0.14)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (iconKind === 'house') {
        ctx.beginPath(); ctx.moveTo(-58, -18); ctx.lineTo(0, -72); ctx.lineTo(58, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.rect(-42, -18, 84, 56); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.rect(-13, 6, 26, 32); ctx.stroke();
      } else if (iconKind === 'car') {
        ctx.beginPath(); ctx.roundRect(-64, -18, 128, 38, 10); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-42, -18); ctx.lineTo(-24, -52); ctx.lineTo(26, -52); ctx.lineTo(44, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0D1514';
        ctx.beginPath(); ctx.arc(-36, 24, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(36, 24, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        // Key icon
        ctx.beginPath(); ctx.arc(-28, -22, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-28, -22, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-2, -22); ctx.lineTo(62, -22); ctx.lineTo(62, -2); ctx.moveTo(42, -22); ctx.lineTo(42, -6); ctx.stroke();
      }

      ctx.font = '900 34px "Inter", sans-serif';
      ctx.fillStyle = '#F2E8D5';
      ctx.textAlign = 'center';
      ctx.fillText(title, 0, 82);
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#A8B5AE';
      ctx.fillText(sub, 0, 114);
      ctx.restore();
    };

    drawCard(430, 710, houseAt, 'YOUR HOUSE', 'MORTGAGE RATE', 'house');
    drawCard(960, 710, carAt, 'YOUR CAR', 'AUTO FINANCING', 'car');
    drawCard(1490, 710, keysAt, 'YOUR LEASE', 'LANDLORD APPROVAL', 'keys');
    ctx.restore();
  }

  // --- BEAT 2 (gaugeAt .. end): Giant TV-First 300 -> 850 Gauge + APPROVED -> DENIED Slam ---
  const gt = t - gaugeAt;
  if (gt > -0.1) {
    const inP = easeOutCubic((gt + 0.1) / 0.45);
    const sweepP = easeOutCubic((gt - 0.55) / 1.55);

    ctx.save();
    ctx.globalAlpha = inP;

    // Top kicker
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#D4A63A';
    ctx.textAlign = 'center';
    ctx.fillText('THE CREDIT SCORE SCALE', W / 2, 130);

    const cx = W / 2, cy = 675, R = 395;

    // Background track arc (PI -> 2*PI)
    ctx.strokeStyle = 'rgba(242, 232, 213, 0.12)';
    ctx.lineWidth = 46;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Colored arc sweep (Crimson -> Gold -> Emerald)
    const arcGrad = ctx.createLinearGradient(cx - R, cy, cx + R, cy);
    arcGrad.addColorStop(0.0, '#E03E32');
    arcGrad.addColorStop(0.45, '#F5C831');
    arcGrad.addColorStop(1.0, '#2EB872');
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 46;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * sweepP);
    ctx.stroke();

    // Big TV-first endpoints: 300 (left) and 850 (right)
    ctx.font = '900 84px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FF5B4D';
    ctx.fillText('300', cx - R - 115, cy + 20);
    ctx.fillStyle = '#F5C831';
    ctx.fillText('850', cx + R + 115, cy + 20);

    // Needle calculation: sweeps up toward 812 on APPROVED, then slams hard to 518 on DENIED
    let score = 300 + 550 * Math.min(1, sweepP) * 0.65; // climbs to ~658 while explaining scale
    if (t >= approvedAt - 0.35 && t < deniedAt) {
      const ap = easeOutCubic((t - (approvedAt - 0.35)) / 0.45);
      score = 658 + (812 - 658) * ap;
    } else if (t >= deniedAt) {
      const dp = easeOutCubic((t - deniedAt) / 0.28);
      score = 812 - (812 - 518) * dp;
    }
    const norm = clamp((score - 300) / 550);
    const nAng = Math.PI + norm * Math.PI;

    // Clean precision rim-indicator marker riding along the gauge arc (zero overlap with center digits!)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(nAng);
    // Glowing dot on the gauge track
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(R, 0, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0D1514';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Crisp inward brass pointer triangle
    ctx.fillStyle = '#F5C831';
    ctx.beginPath();
    ctx.moveTo(R - 42, 0);
    ctx.lineTo(R - 72, -16);
    ctx.lineTo(R - 72, 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Live numeric readout center (100% unobstructed!)
    const isDenied = t >= deniedAt;
    const isApproved = t >= approvedAt && !isDenied;
    ctx.font = '900 176px "IBM Plex Mono", monospace';
    ctx.fillStyle = isDenied ? '#FF5B4D' : (isApproved ? '#34D399' : '#F2E8D5');
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(score)), cx, cy - 65);

    // APPROVED emerald badge (briefly glows before DENIED slams over!)
    if (isApproved) {
      const ap = easeOutBack((t - approvedAt) / 0.25);
      ctx.save();
      ctx.translate(cx, 835);
      ctx.scale(ap, ap);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(-240, -54, 480, 108, 12); ctx.fill(); ctx.stroke();
      ctx.font = '900 64px "Inter", sans-serif';
      ctx.fillStyle = '#34D399';
      ctx.textBaseline = 'middle';
      ctx.fillText('APPROVED', 0, 4);
      ctx.restore();
    }

    // DENIED crimson ink stamp slam (matches thumbnail payoff!)
    if (isDenied) {
      const dp = easeOutBack((t - deniedAt) / 0.24);
      // Crimson vignette pulse on impact
      const flash = Math.max(0, 1 - (t - deniedAt) / 0.65);
      if (flash > 0) {
        ctx.fillStyle = 'rgba(200, 62, 50, ' + (flash * 0.22).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      ctx.save();
      ctx.translate(cx, 835);
      ctx.rotate(-0.06);
      ctx.scale(1 + (1 - Math.min(1, dp)) * 0.65, 1 + (1 - Math.min(1, dp)) * 0.65);
      ctx.globalAlpha = clamp((t - deniedAt) / 0.12);
      ctx.fillStyle = 'rgba(200, 62, 50, 0.18)';
      ctx.strokeStyle = '#FF4D3F';
      ctx.lineWidth = 10;
      ctx.strokeRect(-275, -62, 550, 124);
      ctx.fillRect(-275, -62, 550, 124);
      ctx.font = '900 84px "Inter", sans-serif';
      ctx.fillStyle = '#FF4D3F';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DENIED', 0, 4);
      ctx.restore();
    }

    ctx.restore();
  }

  // Subtle archival film grain overlay
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderVectorGoldOpening(t) {
  // Ep 03 Signature Vector Opening: April 1933 EO 6102 -> $20.67/oz vs $20 Coin -> 9 Months Later $35/oz
  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 90, W * 0.5, H * 0.5, W * 0.72);
  g.addColorStop(0, '#17221E');
  g.addColorStop(0.55, '#0C1312');
  g.addColorStop(1, '#060909');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Crisp subtle archival ledger grid
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.05)';
  ctx.lineWidth = 1.5;
  const shiftX = (t * 7) % 96;
  for (let x = -96 + shiftX; x <= W + 96; x += 96) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 96) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(212, 166, 58, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 38, W - 88, H - 76);
  ctx.restore();

  const mode = SPEC.mode || 'full';
  const orderAt = Number(SPEC.orderAt ?? 1.85);
  const coinAt = Number(SPEC.coinAt ?? (mode === 'opening-only' ? 999 : 5.15));
  const diffAt = Number(SPEC.diffAt ?? 7.75);
  const resetAt = Number(SPEC.resetAt ?? 11.15);
  const thirtyFiveAt = Number(SPEC.thirtyFiveAt ?? 13.85);

  // --- BEAT 1 (0.0s .. coinAt): APRIL 1933 • GOLD SURRENDER ORDER ---
  const b1Out = (mode === 'price-reset' || mode === 'proclamation-2072')
    ? 0
    : (mode === 'opening-only' ? 1 : (1 - easeInOut((t - (coinAt - 0.35)) / 0.32)));
  if (b1Out > 0.01) {
    ctx.save();
    ctx.globalAlpha = b1Out;
    const z1 = 1 + t * 0.01;
    ctx.translate(W / 2, H / 2);
    ctx.scale(z1, z1);
    ctx.translate(-W / 2, -H / 2);

    // Kicker
    const kP = easeOutCubic(t / 0.45);
    ctx.save();
    ctx.globalAlpha = b1Out * kP;
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#F5C831';
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.kicker || 'APRIL 1933  •  WASHINGTON, D.C.', W / 2, 240);
    ctx.restore();

    // Flat-vector glowing gold ingot emblem
    const barP = easeOutBack((t - 0.2) / 0.55);
    if (barP > 0) {
      ctx.save();
      ctx.translate(W / 2, 375);
      ctx.scale(barP, barP);
      ctx.shadowColor = 'rgba(245, 200, 49, 0.35)';
      ctx.shadowBlur = 30;
      ctx.fillStyle = '#D4A63A';
      ctx.strokeStyle = '#FCE38A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-168, -36); ctx.lineTo(168, -36); ctx.lineTo(205, 36); ctx.lineTo(-205, 36); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0B1110';
      ctx.font = '900 26px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('U.S. MONETARY GOLD', 0, 2);
      ctx.restore();
    }

    // Main Headline
    const hP = easeOutCubic((t - 0.35) / 0.6);
    ctx.save();
    ctx.globalAlpha = b1Out * hP;
    ctx.font = '900 96px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.headline || 'TURN IN YOUR GOLD', W / 2, 540 + (1 - hP) * 20);
    ctx.restore();

    // Crimson Executive Order Stamp
    if (t >= orderAt) {
      const sp = easeOutBack((t - orderAt) / 0.3);
      ctx.save();
      ctx.translate(W / 2, 685);
      ctx.rotate(-0.03);
      ctx.scale(Math.min(1, sp), Math.min(1, sp));
      ctx.fillStyle = 'rgba(200, 62, 50, 0.18)';
      ctx.strokeStyle = '#FF5B4D';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(-300, -48, 600, 96, 8); ctx.fill(); ctx.stroke();
      ctx.font = '900 44px "Inter", sans-serif';
      ctx.fillStyle = '#FF5B4D';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SPEC.stamp || 'EXECUTIVE ORDER 6102', 0, 3);
      ctx.restore();
    }
    ctx.restore();
  }

  // --- BEAT 2 (coinAt .. resetAt): $20.67 PER OZ PURE GOLD vs $20.00 COIN (0.9675 OZ) ---
  const b2In = mode === 'price-reset' ? 1 : (mode === 'proclamation-2072' ? 0 : easeOutCubic((t - (coinAt - 0.1)) / 0.35));
  const b2Out = 1 - easeInOut((t - (resetAt - 0.35)) / 0.32);
  const b2Alpha = b2In * b2Out;
  if ((mode === 'price-reset' || (mode !== 'proclamation-2072' && t >= coinAt - 0.15)) && b2Alpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = b2Alpha;

    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#D4A63A';
    ctx.textAlign = 'center';
    ctx.fillText('LEGAL CONVERSION RATE  •  1900–1933', W / 2, 165);

    // Left Card: $20.67 per 1.000 troy oz pure gold
    const lp = easeOutBack((t - coinAt) / 0.4);
    if (lp > 0) {
      ctx.save();
      ctx.translate(550, 500);
      ctx.scale(Math.min(1, lp), Math.min(1, lp));
      ctx.fillStyle = 'rgba(15, 25, 23, 0.94)';
      ctx.strokeStyle = '#F5C831';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-310, -220, 620, 440, 18); ctx.fill(); ctx.stroke();

      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F5C831';
      ctx.textAlign = 'center';
      ctx.fillText('1.000 TROY OZ PURE GOLD', 0, -135);

      ctx.font = '900 144px "Inter", sans-serif';
      ctx.fillStyle = '#F5C831';
      ctx.fillText('$20.67', 0, 20);

      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F2E8D5';
      ctx.fillText('OFFICIAL GOLD PRICE', 0, 130);
      ctx.restore();
    }

    // Right Card: $20.00 Double Eagle Coin (0.9675 oz)
    if (t >= diffAt - 0.1) {
      const rp = easeOutBack((t - diffAt) / 0.4);
      ctx.save();
      ctx.translate(1370, 500);
      ctx.scale(Math.min(1, rp), Math.min(1, rp));
      ctx.fillStyle = 'rgba(15, 25, 23, 0.94)';
      ctx.strokeStyle = 'rgba(242, 232, 213, 0.55)';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(-310, -220, 620, 440, 18); ctx.fill(); ctx.stroke();

      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#CBD5E1';
      ctx.textAlign = 'center';
      ctx.fillText('$20 DOUBLE EAGLE COIN', 0, -135);

      ctx.font = '900 144px "Inter", sans-serif';
      ctx.fillStyle = '#F5F0E4';
      ctx.fillText('$20.00', 0, 20);

      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#D4A63A';
      ctx.fillText('CONTAINS 0.9675 OZ GOLD', 0, 130);
      ctx.restore();

      // Center vs divider
      ctx.font = '900 40px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';
      ctx.fillText('≠', W / 2, 515);
    }

    ctx.restore();
  }

  // --- BEAT 3 (resetAt .. end): 9 MONTHS LATER -> $20.67 -> $35 ---
  const rt = t - resetAt;
  if (rt > -0.1) {
    const inP = easeOutCubic((rt + 0.1) / 0.35);
    ctx.save();
    ctx.globalAlpha = inP;

    ctx.font = '700 32px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#D4A63A';
    ctx.textAlign = 'center';
    ctx.fillText(mode === 'proclamation-2072' ? 'PROCLAMATION 2072  •  JANUARY 31, 1934' : 'ROUGHLY NINE MONTHS LATER  •  JANUARY 31, 1934', W / 2, 215);

    // Left: $20.67
    ctx.font = '900 164px "Inter", sans-serif';
    ctx.fillStyle = '#F4EFE4';
    ctx.textAlign = 'center';
    ctx.fillText('$20.67', 500, 560);

    // Animated thick gold arrow
    const arrP = easeOutCubic((t - (resetAt + 0.45)) / 0.7);
    if (arrP > 0) {
      ctx.save();
      ctx.strokeStyle = '#F5C831';
      ctx.fillStyle = '#F5C831';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      const ax1 = 835, ax2 = 835 + 225 * arrP, ay = 505;
      ctx.beginPath(); ctx.moveTo(ax1, ay); ctx.lineTo(ax2, ay); ctx.stroke();
      if (arrP > 0.75) {
        ctx.beginPath();
        ctx.moveTo(ax2 + 34, ay);
        ctx.lineTo(ax2 - 18, ay - 36);
        ctx.lineTo(ax2 - 18, ay + 36);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Right: $35 (impacts hard on thirtyFiveAt!)
    const isHit = t >= thirtyFiveAt;
    const hitP = isHit ? easeOutBack((t - thirtyFiveAt) / 0.28) : 0;
    const scale35 = isHit ? (1 + (1 - Math.min(1, hitP)) * 0.25) : 0.92;
    ctx.save();
    ctx.translate(1410, 560);
    ctx.scale(scale35, scale35);
    ctx.globalAlpha = isHit ? 1 : 0.28;
    if (isHit) {
      ctx.shadowColor = 'rgba(245, 200, 49, 0.42)';
      ctx.shadowBlur = 36;
    }
    ctx.font = '900 205px "Inter", sans-serif';
    ctx.fillStyle = isHit ? '#F5C831' : '#94A3B8';
    ctx.textAlign = 'center';
    ctx.fillText('$35', 0, 0);
    ctx.restore();

    // Crimson/Gold bottom payoff pill
    if (isHit) {
      const subP = easeOutCubic((t - thirtyFiveAt) / 0.35);
      ctx.save();
      ctx.globalAlpha = subP;
      ctx.fillStyle = '#C83E32';
      ctx.fillRect(W / 2 - 220 * subP, 700, 440 * subP, 6);
      ctx.font = '700 32px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F2E8D5';
      ctx.textAlign = 'center';
      ctx.fillText('PER TROY OUNCE OF PURE GOLD  (+69%)', W / 2, 775);
      ctx.restore();
    }

    ctx.restore();
  }

  // Subtle archival film grain overlay
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderRebrandCard(t) {
  // Dramatic Archival Noir Corporate Rebrand Reveal (Ch 1: Retail Credit Company -> EQUIFAX 1975)
  drawDarkGridBackground(t);
  const strikeAt = Number(SPEC.strikeAt ?? 5.05);
  const revealAt = Number(SPEC.revealAt ?? 7.50);
  const tag1At = Number(SPEC.tag1At ?? 2.35);
  const tag2At = Number(SPEC.tag2At ?? 3.05);

  if (t < revealAt) {
    // Phase 1: Old name + Distrust & FTC Complaint stamps + red strikethrough
    const inP = easeOutCubic(t / 0.45);
    ctx.save();
    ctx.globalAlpha = inP;
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#D4A63A';
    ctx.textAlign = 'center';
    ctx.fillText(SPEC.kicker || 'LATE 1975  •  CORPORATE REBRAND', W / 2, 265);

    ctx.font = '900 92px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#F2E8D5';
    ctx.fillText(SPEC.oldName || 'RETAIL CREDIT COMPANY', W / 2, 465);

    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#A8B5AE';
    ctx.fillText(SPEC.oldSub || 'FOUNDED 1899  •  ATLANTA, GEORGIA', W / 2, 540);
    ctx.restore();

    // Two pressure tags popping below
    const drawTag = (cx, cy, at, txt) => {
      const p = easeOutBack((t - at) / 0.35);
      if (p <= 0) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(p, p);
      ctx.fillStyle = 'rgba(200, 62, 50, 0.16)';
      ctx.strokeStyle = '#FF5B4D';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-245, -42, 490, 84, 10); ctx.fill(); ctx.stroke();
      ctx.font = '900 32px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#FF5B4D';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, 0, 2);
      ctx.restore();
    };
    drawTag(660, 685, tag1At, 'PUBLIC DISTRUST');
    drawTag(1260, 685, tag2At, '1975 FTC COMPLAINT');

    // Bold crimson strikethrough across old name
    if (t >= strikeAt) {
      const sp = easeOutCubic((t - strikeAt) / 0.5);
      ctx.save();
      ctx.strokeStyle = '#E03E32';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(290, 442);
      ctx.lineTo(290 + (1630 - 290) * sp, 442);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Phase 2: Hard reveal of new name (EQUIFAX) on beat!
    const rt = t - revealAt;
    const p = easeOutBack(rt / 0.35);
    const flash = Math.max(0, 1 - rt / 0.55);
    if (flash > 0) {
      ctx.fillStyle = 'rgba(245, 200, 49, ' + (flash * 0.14).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.save();
    ctx.translate(W / 2, H / 2 - 20);
    ctx.scale(0.88 + 0.12 * Math.min(1, p), 0.88 + 0.12 * Math.min(1, p));
    ctx.font = '900 184px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.shadowColor = 'rgba(245, 200, 49, 0.32)';
    ctx.shadowBlur = 40;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPEC.newName || 'EQUIFAX', 0, 0);
    ctx.shadowBlur = 0;

    const barP = easeOutCubic((rt - 0.12) / 0.4);
    ctx.fillStyle = '#C83E32';
    ctx.fillRect(-260 * barP, 115, 520 * barP, 8);

    ctx.globalAlpha = easeOutCubic((rt - 0.25) / 0.45);
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#D4A63A';
    ctx.fillText(SPEC.newSub || 'REBRANDED LATE 1975  •  SAME SURVEILLANCE DATA', 0, 182);
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

function renderFicoWeights(t) {
  // Ep 02 Ch 4: TV-First 35-30-15-10-10 FICO Formula Donut + 5 Glowing Horizontal Bar Cards
  drawDarkGridBackground(t);
  const items = SPEC.items || [
    { at: 0.28, pct: 35, label: 'PAYMENT HISTORY', sub: 'Whether you pay on time', col: '#34B371' },
    { at: 4.28, pct: 30, label: 'AMOUNTS OWED', sub: 'How much of your credit limit you use', col: '#F5C831' },
    { at: 8.96, pct: 15, label: 'LENGTH OF HISTORY', sub: 'Age of your credit accounts', col: '#38BDF8' },
    { at: 12.02, pct: 10, label: 'NEW CREDIT', sub: 'Recent applications & inquiries', col: '#F97316' },
    { at: 15.72, pct: 10, label: 'CREDIT MIX', sub: 'Cards, car loans, or a mortgage', col: '#A78BFA' },
  ];

  // Header
  const hP = easeOutCubic(t / 0.45);
  ctx.save();
  ctx.globalAlpha = hP;
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#F5C831';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.kicker || 'PUBLISHED FICO FORMULA  •  5 OFFICIAL INGREDIENTS', W / 2, 92);
  ctx.font = '900 66px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#F5F0E4';
  ctx.fillText(SPEC.title || 'WHAT DRIVES YOUR CREDIT SCORE', W / 2, 168);
  ctx.restore();

  // Left: Giant Glowing Donut Chart (cx=475, cy=605, r=255)
  const cx = 475, cy = 605, R = 255;
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.08)';
  ctx.lineWidth = 76;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  let startAng = -Math.PI / 2;
  let activeIdx = -1;
  items.forEach((it, idx) => {
    const p = easeOutCubic((t - it.at) / 0.75);
    const fullSweep = (it.pct / 100) * Math.PI * 2;
    if (p > 0) {
      activeIdx = idx;
      const sweep = Math.max(0.01, fullSweep * p - 0.025);
      ctx.save();
      ctx.strokeStyle = it.col;
      ctx.lineWidth = 76;
      ctx.shadowColor = it.col;
      ctx.shadowBlur = (idx === activeIdx && t - it.at < 3.5) ? 24 : 6;
      ctx.beginPath();
      ctx.arc(cx, cy, R, startAng, startAng + sweep);
      ctx.stroke();
      ctx.restore();
    }
    startAng += fullSweep;
  });

  // Center readout inside donut
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const curItem = activeIdx >= 0 ? items[activeIdx] : null;
  const showTotal = t > (items[items.length - 1].at + 3.2);
  ctx.font = '900 128px "Inter", sans-serif';
  ctx.fillStyle = showTotal ? '#F5F0E4' : (curItem ? curItem.col : '#F5F0E4');
  ctx.fillText(showTotal ? '100%' : (curItem ? (curItem.pct + '%') : '0%'), cx, cy - 16);
  ctx.font = '700 24px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#B8C4BE';
  ctx.fillText(showTotal ? 'ALL 5 WEIGHTS' : (curItem ? curItem.label : 'SCORE WEIGHTS'), cx, cy + 70);
  ctx.restore();

  // Right: 5 Large TV-First Horizontal Bar Cards
  const cardX = 870, cardW = 920, cardH = 134, gap = 22, startY = 235;
  items.forEach((it, idx) => {
    const p = easeOutCubic((t - it.at) / 0.55);
    const y = startY + idx * (cardH + gap);
    const isActive = idx === activeIdx && !showTotal;

    ctx.save();
    ctx.globalAlpha = p > 0 ? (0.35 + 0.65 * p) : 0.16;
    ctx.fillStyle = isActive ? 'rgba(22, 34, 46, 0.96)' : 'rgba(13, 21, 26, 0.88)';
    ctx.strokeStyle = isActive ? it.col : 'rgba(242, 232, 213, 0.14)';
    ctx.lineWidth = isActive ? 4 : 2;
    ctx.beginPath();
    ctx.roundRect(cardX, y, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = it.col;
    ctx.fillRect(cardX, y, 12, cardH);

    ctx.font = '900 54px "Inter", sans-serif';
    ctx.fillStyle = it.col;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.pct + '%', cardX + 36, y + 54);

    ctx.font = '900 34px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.fillText(it.label, cardX + 185, y + 46);
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(it.sub, cardX + 185, y + 84);

    const barX = cardX + 36, barY = y + 108, barMaxW = cardW - 72;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(barX, barY, barMaxW, 10);
    if (p > 0) {
      ctx.fillStyle = it.col;
      ctx.fillRect(barX, barY, barMaxW * (it.pct / 40) * p, 10);
    }
    ctx.restore();
  });
}

function renderTrapClosed(t) {
  // Ep 03 Ch 1 Cliffhanger Closer: Date header -> interlocking vault jaws snapping shut -> THE TRAP CLOSED
  const snapAt = Number(SPEC.snapAt ?? 2.95);
  const snapped = t >= snapAt;
  const g = ctx.createRadialGradient(W / 2, H / 2, 90, W / 2, H / 2, W * 0.72);
  g.addColorStop(0, snapped ? '#290E11' : '#141A24');
  g.addColorStop(0.62, '#0B0F16');
  g.addColorStop(1, '#05070B');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.strokeStyle = 'rgba(242, 232, 213, 0.05)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 96) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 96) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();

  // Heavy mechanical jaws closing inward from left & right, snapping at snapAt!
  const closeP = t < snapAt
    ? 0.45 * easeInOut(t / snapAt)
    : 0.45 + 0.55 * easeOutCubic((t - snapAt) / 0.22);
  const jawGap = (1 - closeP) * 520;

  ctx.save();
  ctx.fillStyle = 'rgba(24, 32, 44, 0.92)';
  ctx.strokeStyle = snapped ? '#E0483B' : '#D4A63A';
  ctx.lineWidth = 5;
  // Left jaw
  ctx.beginPath();
  ctx.roundRect(-20, 310, (W / 2 - jawGap / 2) + 20, 460, 14);
  ctx.fill(); ctx.stroke();
  // Right jaw
  ctx.beginPath();
  ctx.roundRect(W / 2 + jawGap / 2, 310, (W / 2 - jawGap / 2) + 20, 460, 14);
  ctx.fill(); ctx.stroke();
  ctx.restore();

  // Date header ("MARCH 1st, 1933")
  const dP = easeOutCubic(t / 0.45);
  ctx.save();
  ctx.globalAlpha = dP;
  ctx.font = '700 34px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#F5C831';
  ctx.textAlign = 'center';
  ctx.fillText(SPEC.dateText || 'MARCH 1, 1933', W / 2, 225);
  ctx.restore();

  // Pre-snap center label ("40% GOLD FLOOR")
  if (!snapped) {
    ctx.save();
    ctx.globalAlpha = clamp(1 - closeP * 1.4) * dP;
    ctx.font = '900 44px "Inter", sans-serif';
    ctx.fillStyle = '#F5F0E4';
    ctx.textAlign = 'center';
    ctx.fillText('NO ESCAPE', W / 2, 545);
    ctx.restore();
  }

  // Impact headline & crimson stamp right at snapAt!
  if (snapped) {
    const sP = easeOutBack((t - snapAt) / 0.25);
    ctx.save();
    ctx.translate(W / 2, 540);
    ctx.scale(Math.min(1.06, sP), Math.min(1.06, sP));
    ctx.fillStyle = 'rgba(200, 62, 50, 0.24)';
    ctx.strokeStyle = '#FF5B4D';
    ctx.lineWidth = 8;
    ctx.shadowColor = 'rgba(255, 91, 77, 0.48)';
    ctx.shadowBlur = 42;
    ctx.beginPath(); ctx.roundRect(-580, -108, 1160, 216, 12); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = '900 92px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#FFF7ED';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SPEC.headline || 'THE TRAP CLOSED', 0, -6);
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.drawImage(darkGrain, 0, 0, W, H);
  ctx.restore();
}

window.renderFrame = function(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.clearRect(0, 0, W, H);
  if (SPEC.type === 'archival-opening') renderArchivalOpening(t);
  else if (SPEC.type === 'vector-wallstreet-opening') renderVectorWallStreetOpening(t);
  else if (SPEC.type === 'vector-credit-opening') renderVectorCreditOpening(t);
  else if (SPEC.type === 'vector-gold-opening') renderVectorGoldOpening(t);
  else if (SPEC.type === 'fico-weights') renderFicoWeights(t);
  else if (SPEC.type === 'rebrand-card') renderRebrandCard(t);
  else if (SPEC.type === 'chapter-card') renderChapterCard(t);
  else if (SPEC.type === 'data-climb-chart') renderDataClimbChart(t);
  else if (SPEC.type === 'icon-ratio') renderIconRatio(t);
  else if (SPEC.type === 'compare-bars') renderCompareBars(t);
  else if (SPEC.type === 'growth-curve') renderGrowthCurve(t);
  else if (SPEC.type === 'scale-balance') renderScaleBalance(t);
  else if (SPEC.type === 'gauge-compare') renderGaugeCompare(t);
  else if (SPEC.type === 'order-slip-chaos') renderOrderSlipChaos(t);
  else if (SPEC.type === 'belief-dissolve') renderBeliefDissolve(t);
  else if (SPEC.type === 'domino-chain') renderDominoChain(t);
  else if (SPEC.type === 'sucker-rally-chart') renderSuckerRallyChart(t);
  else if (SPEC.type === 'checklist-card') renderChecklistCard(t);
  else if (SPEC.type === 'bubble-timeline') renderBubbleTimeline(t);
  else if (SPEC.type === 'outro-teaser') renderOutroTeaser(t);
  else if (SPEC.type === 'stickman-sketch') renderStickmanSketch(t);
  else if (SPEC.type === 'trap-closed') renderTrapClosed(t);
  else if (SPEC.type === 'boom-bust-chart') renderBoomBustChart(t);
  else if (SPEC.type === 'stat-counter') renderStatCounter(t);
  else renderTitleCard(t);
};

// Preload & pre-grade optional archival background images ONCE onto offscreen 2200x1240 canvas
window.__REEL_IMAGES__ = {};
window.__REEL_IMAGE_CACHE__ = window.__REEL_IMAGE_CACHE__ || {};

function bakeGradedCanvas(img) {
  const maxW = 2200, maxH = 1240;
  const sc = Math.min(1, Math.max(maxW / img.naturalWidth, maxH / img.naturalHeight));
  const cw = Math.max(1, Math.round(img.naturalWidth * sc));
  const ch = Math.max(1, Math.round(img.naturalHeight * sc));
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const octx = off.getContext('2d');
  octx.filter = 'grayscale(88%) sepia(24%) contrast(118%) brightness(62%)';
  octx.drawImage(img, 0, 0, cw, ch);
  octx.filter = 'none';
  return off;
}

window.loadScene = async function(nextSpec) {
  SPEC = nextSpec || {};
  window.__REEL_IMAGES__ = {};
  const keys = ['bg1', 'bg2'].filter((k) => SPEC[k]);
  await Promise.all(keys.map((k) => new Promise((resolve) => {
    const src = SPEC[k];
    if (window.__REEL_IMAGE_CACHE__[src]) {
      window.__REEL_IMAGES__[k] = window.__REEL_IMAGE_CACHE__[src];
      resolve();
      return;
    }
    const im = new Image();
    im.onload = () => {
      const baked = bakeGradedCanvas(im);
      window.__REEL_IMAGE_CACHE__[src] = baked;
      window.__REEL_IMAGES__[k] = baked;
      resolve();
    };
    im.onerror = () => resolve();
    im.src = src;
  })));
  window.renderFrame(0);
  return true;
};

if (SPEC.bg1 || SPEC.bg2) {
  window.loadScene(SPEC);
} else {
  window.renderFrame(0);
}
</script>
</body>
</html>`;
}

function makeContactSheet(mp4Path, sheetPath, dur) {
  const times = [dur * 0.15, dur * 0.42, dur * 0.68, Math.max(0.1, dur - 0.35)];
  const tmpFrames = [];
  for (let i = 0; i < times.length; i++) {
    const fp = `${sheetPath}.f${i}.jpg`;
    spawnSync(FFMPEG, ['-y', '-v', 'error', '-ss', times[i].toFixed(2), '-i', mp4Path, '-frames:v', '1', '-vf', 'scale=640:360', fp]);
    if (fs.existsSync(fp)) tmpFrames.push(fp);
  }
  if (tmpFrames.length === 4) {
    spawnSync(FFMPEG, [
      '-y', '-v', 'error',
      '-i', tmpFrames[0], '-i', tmpFrames[1], '-i', tmpFrames[2], '-i', tmpFrames[3],
      '-filter_complex', '[0:v][1:v]hstack=inputs=2[top];[2:v][3:v]hstack=inputs=2[bot];[top][bot]vstack=inputs=2[out]',
      '-map', '[out]', '-q:v', '3', sheetPath,
    ]);
  }
  tmpFrames.forEach((f) => fs.rmSync(f, { force: true }));
}

async function renderClipWithCdp(cdp, sceneSpec, mp4Path, opts, dur) {
  const loadRes = await cdp.send('Runtime.evaluate', {
    expression: `window.loadScene(${JSON.stringify(sceneSpec)})`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (loadRes?.exceptionDetails) {
    throw new Error(`loadScene JS error: ${JSON.stringify(loadRes.exceptionDetails)}`);
  }

  const totalFrames = Math.max(1, Math.round(dur * opts.fps));
  const usePng = Boolean(opts.png);
  const ff = spawn(
    FFMPEG,
    [
      '-y', '-v', 'error',
      '-f', 'image2pipe',
      '-vcodec', usePng ? 'png' : 'mjpeg',
      '-framerate', String(opts.fps),
      '-i', '-',
      '-f', 'lavfi',
      '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264',
      '-profile:v', 'main',
      '-level:v', '4.1',
      '-preset', 'veryfast',
      '-crf', '18',
      '-r', String(opts.fps),
      '-video_track_timescale', '30000',
      '-g', String(opts.fps),
      '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709',
      '-color_primaries', 'bt709',
      '-color_trc', 'bt709',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
      '-shortest',
      '-t', dur.toFixed(3),
      '-movflags', '+faststart',
      mp4Path,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  );

  let ffErr = '';
  ff.stderr.on('data', (c) => { ffErr += c.toString(); });

  const t0 = Date.now();
  const capParams = usePng
    ? { format: 'png', fromSurface: true }
    : { format: 'jpeg', quality: opts.quality, fromSurface: true };

  for (let f = 0; f < totalFrames; f++) {
    const t = f / opts.fps;
    await cdp.send('Runtime.evaluate', {
      expression: `window.renderFrame(${t.toFixed(5)});`,
    });
    const { data } = await cdp.send('Page.captureScreenshot', capParams);
    const buf = Buffer.from(data, 'base64');
    if (!ff.stdin.write(buf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
    if ((f + 1) % 60 === 0 || f === totalFrames - 1) {
      const el = ((Date.now() - t0) / 1000).toFixed(1);
      const fpsEff = ((f + 1) / Math.max(0.01, (Date.now() - t0) / 1000)).toFixed(1);
      console.log(`    [FastRender] ${f + 1}/${totalFrames} (${el}s, ${fpsEff} fps)`);
    }
  }

  ff.stdin.end();
  await new Promise((resolve, reject) => {
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg failed (${code}): ${ffErr.slice(-800)}`));
    });
  });
  return ((Date.now() - t0) / 1000).toFixed(1);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.spec) {
    console.error('Usage: node tools/render-reel-anim.mjs --spec <timeline.json> [--out <anim-dir>] [--only id] [--skip-existing] [--png]');
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(opts.spec, 'utf8'));
  const shots = Array.isArray(data) ? data : (data.shots || []);
  const outDir = opts.out || path.join(path.dirname(opts.spec), 'anim');
  fs.mkdirSync(outDir, { recursive: true });

  const animShots = shots.filter((s) => {
    if (s.kind !== 'anim') return false;
    if (opts.only && s.id !== opts.only) return false;
    if (!s.anim && s.animFile && fs.existsSync(path.join(outDir, s.animFile))) return false;
    if (opts.skipExisting && fs.existsSync(path.join(outDir, `${s.id}.mp4`))) return false;
    return true;
  });

  if (animShots.length === 0) {
    console.log('[ReelAnim] Nothing to render (all clips up-to-date or skipped).');
    return;
  }

  const modeLabel = opts.png ? 'PNG lossless' : `JPEG q${opts.quality} FAST`;
  console.log(`[ReelAnim] Rendering ${animShots.length} clip(s) at ${opts.width}x${opts.height} ${opts.fps}fps (${modeLabel}, single persistent Chrome) -> ${outDir}`);

  const totalStart = Date.now();
  const { server, url } = await startHostServer(buildHtml({ type: 'title-card', duration: 1 }));
  const { chrome, wsUrl } = await launchChrome(opts.width, opts.height);
  const cdp = new CDPClient(wsUrl);

  try {
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: opts.width,
      height: opts.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send('Page.navigate', { url });
    // Wait until <link> stylesheets & <body> <script> finish parsing so window.loadScene is guaranteed ready
    for (let w = 0; w < 80; w++) {
      const chk = await cdp.send('Runtime.evaluate', {
        expression: `typeof window.loadScene === 'function' && document.readyState === 'complete'`,
        returnByValue: true,
      });
      if (chk?.result?.value === true) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    await cdp.send('Runtime.evaluate', {
      expression: `Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))])`,
      awaitPromise: true,
    });

    for (const shot of animShots) {
      const dur = Number((shot.end - shot.start).toFixed(3));
      const sceneSpec = { ...(shot.anim || {}), duration: dur };
      const htmlPath = path.join(outDir, `${shot.id}.html`);
      const mp4Path = path.join(outDir, `${shot.id}.mp4`);
      const sheetPath = path.join(outDir, `${shot.id}.sheet.jpg`);
      fs.writeFileSync(htmlPath, buildHtml(sceneSpec), 'utf8');

      console.log(`[ReelAnim] -> ${shot.id} (${sceneSpec.type}, ${dur}s)...`);
      const sec = await renderClipWithCdp(cdp, sceneSpec, mp4Path, opts, dur);
      makeContactSheet(mp4Path, sheetPath, dur);
      const mb = (fs.statSync(mp4Path).size / (1024 * 1024)).toFixed(2);
      console.log(`[ReelAnim] Saved ${path.basename(mp4Path)} (${mb} MB in ${sec}s) + ${path.basename(sheetPath)}`);
    }
    const allSec = ((Date.now() - totalStart) / 1000).toFixed(1);
    console.log(`[ReelAnim] All ${animShots.length} animation clip(s) complete in ${allSec}s!`);
  } finally {
    cdp.close();
    chrome.kill();
    server.close();
  }
}

main().catch((err) => {
  console.error('[ReelAnim] ERROR:', err.message);
  process.exit(1);
});
