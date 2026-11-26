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

function drawStickman(cx, cy, scale, pose, prog, boilSeed) {
  const p = clamp(prog);
  if (p <= 0) return;
  const col = '#141414';
  const lw = 11 * scale;
  const headR = 54 * scale;
  const headY = cy - 150 * scale;
  const neckY = headY + headR;
  const hipY = cy + 35 * scale;

  // Head
  drawHandCircle(cx, headY, headR, p * 3.0, col, lw, boilSeed + 10, 2.6);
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
  } else {
    // Default "some-get-rich" variant (matches SS #1 directly!)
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

window.renderFrame = function(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.clearRect(0, 0, W, H);
  if (SPEC.type === 'archival-opening') renderArchivalOpening(t);
  else if (SPEC.type === 'vector-wallstreet-opening') renderVectorWallStreetOpening(t);
  else if (SPEC.type === 'stickman-sketch') renderStickmanSketch(t);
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
