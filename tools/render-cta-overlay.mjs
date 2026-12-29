#!/usr/bin/env node
/**
 * Render reusable mid-screen Dual-CTA PNG overlay (1080x1920 transparent) for Solo Builder.
 * Usage: node tools/render-cta-overlay.mjs [--out channels/solo-builder/_brand/cta-reuse-opsi1-overlay.png]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { loadConfig, STUDIO_ROOT } from '../engine/config.mjs';

const CONFIG = loadConfig();
const CHROME_PATH = CONFIG.paths.chrome;
const FONTS_DIR = CONFIG.paths.fontsDir;

const args = process.argv.slice(2);
const getArg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const outPath = path.resolve(
  getArg('--out', path.join(STUDIO_ROOT, 'channels', 'solo-builder', '_brand', 'cta-reuse-opsi1-overlay.png'))
);
const isGuide = args.includes('--guide');

function buildGuideHtml() {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<style>
  @font-face { font-family: 'BVP'; src: url('/fonts/BeVietnamPro-Bold.ttf') format('truetype'); font-weight: 700; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1080px; height: 1920px; background: #0B1220; color: #F8FAFC; font-family: 'BVP', sans-serif; overflow: hidden; }
  .grid-line-h { position: absolute; left: 0; right: 0; height: 3px; background: rgba(255,255,255,0.45); }
  .grid-line-v { position: absolute; top: 0; bottom: 0; width: 3px; background: rgba(255,255,255,0.22); }
  .zone { position: absolute; left: 72px; width: 848px; border-radius: 22px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 18px; }
  .z-top { top: 220px; height: 400px; background: rgba(250, 204, 21, 0.14); border: 3px dashed #FACC15; }
  .z-face { top: 640px; height: 640px; background: rgba(34, 197, 94, 0.14); border: 4px solid #22C55E; }
  .z-cta { top: 1326px; height: 164px; background: rgba(56, 189, 248, 0.22); border: 3px solid #38BDF8; }
  .z-cap { top: 1525px; height: 120px; background: rgba(248, 113, 113, 0.20); border: 2.5px dashed #F87171; }
  .z-fb { top: 1660px; height: 260px; left: 0; width: 1080px; background: rgba(148, 163, 184, 0.15); border-top: 2px solid #94A3B8; border-radius: 0; }
  .z-right { position: absolute; left: 930px; top: 1000px; width: 150px; height: 660px; background: rgba(248, 113, 113, 0.16); border-left: 2px dashed #F87171; display:flex; align-items:center; justify-content:center; writing-mode:vertical-rl; font-size:22px; color:#FCA5A5; }
  h2 { font-size: 36px; margin-bottom: 10px; }
  p { font-size: 24px; opacity: 0.9; line-height: 1.35; }
  .tag { position: absolute; right: 20px; top: 14px; font-size: 20px; padding: 6px 14px; border-radius: 999px; background: rgba(15,23,42,0.85); }
</style>
</head>
<body>
  <div class="grid-line-h" style="top:640px;"></div>
  <div class="grid-line-h" style="top:1280px;"></div>
  <div class="grid-line-v" style="left:360px;"></div>
  <div class="grid-line-v" style="left:720px;"></div>

  <div class="zone z-top">
    <div class="tag">BARIS 1 GRID HP (y 0–640)</div>
    <h2 style="color:#FACC15;">KOSONGKAN (TEMBOK / ATAS KEPALA)</h2>
    <p>Zona Kartu Bonus Topik (bonus-card-overlay.png)<br/>Jangan posisikan kepala masuk ke kotak ini.</p>
  </div>
  <div class="zone z-face">
    <div class="tag">BARIS 2 GRID HP (y 640–1280)</div>
    <h2 style="color:#4ADE80;">ZONA AMAN WAJAH DHANA</h2>
    <p>Nyalakan Grid 3x3 di Kamera HP.<br/>Posisikan MATA & KEPALA di kotak tengah ini<br/>(sedikit ke kiri agar bebas tombol kanan FB).</p>
  </div>
  <div class="zone z-cta">
    <h2 style="color:#38BDF8; font-size:30px; margin-bottom:4px;">OVERLAY CTA REUSE (y 1326–1490)</h2>
    <p style="font-size:21px;">Area dada/bahu — tidak menutup wajah.</p>
  </div>
  <div class="zone z-cap">
    <h2 style="color:#FCA5A5; font-size:28px; margin-bottom:2px;">ZONA CAPTION (y 1525–1645)</h2>
  </div>
  <div class="zone z-fb">
    <p style="color:#CBD5E1;">AREA UI BAWAH FACEBOOK REELS (y 1660–1920)</p>
  </div>
  <div class="z-right">TOMBOL KANAN FB</div>
</body>
</html>`;
}

function buildHtml() {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<style>
  @font-face {
    font-family: 'BVP';
    src: url('/fonts/BeVietnamPro-Bold.ttf') format('truetype');
    font-weight: 700;
  }
  @font-face {
    font-family: 'BVP';
    src: url('/fonts/BeVietnamPro-Medium.ttf') format('truetype');
    font-weight: 500;
  }
  @font-face {
    font-family: 'PJS';
    src: url('/fonts/PlusJakartaSans-ExtraBold.ttf') format('truetype');
    font-weight: 800;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1080px;
    height: 1920px;
    background: transparent;
    overflow: hidden;
    font-family: 'BVP', 'Segoe UI', sans-serif;
  }
  /* Strict Safe Zone: x 70..930, y 250..1660.
     Placed at chest/mid-lower band (y 1320..1492) so Dhana's face (y ~680..1310)
     and bottom caption (y ~1525..1650) stay completely unobstructed. */
  .cta-wrap {
    position: absolute;
    left: 72px;
    top: 1326px;
    width: 848px;
    padding: 14px;
    border-radius: 26px;
    background: linear-gradient(135deg, rgba(11, 18, 34, 0.94), rgba(17, 29, 54, 0.94));
    border: 2.5px solid rgba(250, 204, 21, 0.85);
    box-shadow: 0 18px 42px rgba(2, 6, 23, 0.58), 0 0 0 1px rgba(255,255,255,0.08) inset;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .pill {
    border-radius: 18px;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 5px;
  }
  .pill-free {
    background: linear-gradient(135deg, #FACC15, #F59E0B);
    color: #0F172A;
    box-shadow: 0 6px 18px rgba(245, 158, 11, 0.35);
  }
  .pill-sub {
    background: linear-gradient(135deg, #1D4ED8, #2563EB);
    color: #FFFFFF;
    border: 1.5px solid rgba(147, 197, 253, 0.55);
    box-shadow: 0 6px 18px rgba(37, 99, 235, 0.40);
  }
  .eyebrow {
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.9;
  }
  .title {
    font-family: 'PJS', 'BVP', sans-serif;
    font-size: 31px;
    font-weight: 800;
    line-height: 1.12;
    letter-spacing: -0.01em;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .sub {
    font-size: 18px;
    font-weight: 500;
    line-height: 1.2;
    opacity: 0.92;
  }
  .pill-free .sub {
    color: #1E293B;
    font-weight: 700;
  }
  svg {
    width: 26px;
    height: 26px;
    flex-shrink: 0;
  }
</style>
</head>
<body>
  <div class="cta-wrap">
    <div class="pill pill-free">
      <div class="eyebrow">File Gratis Video Ini</div>
      <div class="title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        KOMEN "MAU"
      </div>
      <div class="sub">Link latihan dikirim ke DM</div>
    </div>
    <div class="pill pill-sub">
      <div class="eyebrow">Akses Semua Arsip</div>
      <div class="title">
        <svg viewBox="0 0 24 24" fill="#FACC15" stroke="#FACC15" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        BERLANGGANAN
      </div>
      <div class="sub">Semua template di profil</div>
    </div>
  </div>
</body>
</html>`;
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || 'CDP error'));
        else resolve(msg.result);
      }
    });
  }
  connect() {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function launchChrome() {
  const port = 9322 + Math.floor(Math.random() * 400);
  const profileDir = path.join(STUDIO_ROOT, '.chrome-profile-overlays');
  fs.mkdirSync(profileDir, { recursive: true });
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1080,1920',
    'about:blank',
  ], { stdio: 'ignore' });
  const endpoint = `http://127.0.0.1:${port}/json`;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(endpoint);
      if (r.ok) {
        const pages = await r.json();
        const page = pages.find((p) => p.type === 'page') || pages[0];
        if (page?.webSocketDebuggerUrl) return { chrome, wsUrl: page.webSocketDebuggerUrl };
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  chrome.kill();
  throw new Error('Failed to launch headless Chrome for CTA overlay');
}

async function main() {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const html = isGuide ? buildGuideHtml() : buildHtml();
  const server = http.createServer((req, res) => {
    if (req.url?.startsWith('/fonts/')) {
      const f = path.join(FONTS_DIR, path.basename(req.url));
      if (fs.existsSync(f)) {
        res.writeHead(200, { 'Content-Type': 'font/ttf' });
        fs.createReadStream(f).pipe(res);
        return;
      }
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();

  let chrome;
  let cdp;
  try {
    const launched = await launchChrome();
    chrome = launched.chrome;
    cdp = new CDPClient(launched.wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1080,
      height: 1920,
      deviceScaleFactor: 1,
      mobile: false,
    });
    if (!isGuide) {
      await cdp.send('Emulation.setDefaultBackgroundColorOverride', {
        color: { r: 0, g: 0, b: 0, a: 0 },
      });
    }
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
    await new Promise((r) => setTimeout(r, 350));
    await cdp.send('Runtime.evaluate', {
      expression: 'document.fonts ? document.fonts.ready : Promise.resolve()',
      awaitPromise: true,
    });
    await new Promise((r) => setTimeout(r, 120));
    const shot = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      omitBackground: !isGuide,
    });
    fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
    console.log(`[CTA-Overlay] Rendered transparent PNG -> ${outPath}`);
  } finally {
    if (cdp) cdp.close();
    if (chrome) chrome.kill();
    server.closeAllConnections?.();
    server.close();
  }
}

main().catch((err) => {
  console.error('[CTA-Overlay] Error:', err.message);
  process.exit(1);
});
