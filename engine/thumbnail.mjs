import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';
import { syncEpisodeExportToDrive } from './export-sync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = loadConfig();

const CHROME_PATH = CONFIG.paths.chrome;
const FFMPEG_PATH = CONFIG.paths.ffmpeg;
const FONTS_DIR = CONFIG.paths.fontsDir;
const TEMPLATE_PATH = path.join(__dirname, 'templates', 'daily-psychology-thumb.html');

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

function parseArgs() {
  const args = process.argv.slice(2);
  let opts = {
    bg: '',
    frameTime: 1.5,
    bgPos: '50% 42%',
    zoom: 1.0,
    line1: '',
    line2: '',
    line3: '',
    badge: '',
    align: 'left',
    noBrain: false,
    width: CONFIG.video.width || 1080,
    height: CONFIG.video.height || 1920,
    out: '',
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--json') {
      const jsonData = JSON.parse(fs.readFileSync(path.resolve(args[++i]), 'utf8'));
      opts = { ...opts, ...jsonData };
    } else if (a === '--bg') opts.bg = path.resolve(args[++i]);
    else if (a === '--frame-time') opts.frameTime = Number(args[++i]);
    else if (a === '--bg-pos') opts.bgPos = args[++i];
    else if (a === '--zoom') opts.zoom = Number(args[++i]);
    else if (a === '--line1') opts.line1 = args[++i];
    else if (a === '--line2') opts.line2 = args[++i];
    else if (a === '--line3') opts.line3 = args[++i];
    else if (a === '--badge') opts.badge = args[++i];
    else if (a === '--align') opts.align = args[++i];
    else if (a === '--no-brain') opts.noBrain = true;
    else if (a === '--out') opts.out = path.resolve(args[++i]);
  }

  if (!opts.out) {
    throw new Error(
      'Required: --out <path/thumbnail_9x16.png> --line1 "<teks>" [--line2 "<teks>"] [--line3 "<teks>"] [--badge "Ini karena ...!"] [--bg <image_or_mp4>] [--frame-time 1.5]'
    );
  }
  return opts;
}

function maybeExtractVideoFrame(bgPath, frameTime) {
  if (!bgPath) return { imagePath: '', tempFile: '' };
  if (!fs.existsSync(bgPath)) {
    throw new Error(`Background file not found: ${bgPath}`);
  }
  const ext = path.extname(bgPath).toLowerCase();
  if (['.mp4', '.mov', '.mkv', '.webm'].includes(ext)) {
    const tempFile = path.join(os.tmpdir(), `pro-shorts-thumb-bg-${Date.now()}.png`);
    const res = spawnSync(
      FFMPEG_PATH,
      ['-y', '-ss', String(frameTime), '-i', bgPath, '-frames:v', '1', '-q:v', '2', tempFile],
      { encoding: 'utf8' }
    );
    if (res.status !== 0 || !fs.existsSync(tempFile)) {
      throw new Error(`FFmpeg frame extract failed:\n${(res.stderr || '').slice(-800)}`);
    }
    console.log(`[Thumbnail] Extracted video frame @ ${frameTime}s from ${path.basename(bgPath)}`);
    return { imagePath: tempFile, tempFile };
  }
  return { imagePath: bgPath, tempFile: '' };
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
  const userDataDir = path.join(CONFIG.studioRoot, '.chrome-profile');
  fs.mkdirSync(userDataDir, { recursive: true });
  const port = 9400 + Math.floor(Math.random() * 400);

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
        if (page && page.webSocketDebuggerUrl) {
          return { chrome, wsUrl: page.webSocketDebuggerUrl };
        }
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  chrome.kill();
  throw new Error('Failed to connect to headless Chrome CDP.');
}

function startThumbServer(bgImagePath) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (reqPath === '/' || reqPath === '/index.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(TEMPLATE_PATH).pipe(res);
        return;
      }
      if (reqPath === '/bg' && bgImagePath && fs.existsSync(bgImagePath)) {
        const ext = path.extname(bgImagePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'image/png' });
        fs.createReadStream(bgImagePath).pipe(res);
        return;
      }
      if (reqPath.startsWith('/fonts/')) {
        const fontFile = path.basename(reqPath);
        const fullFont = path.join(FONTS_DIR, fontFile);
        if (fs.existsSync(fullFont)) {
          const ext = path.extname(fullFont).toLowerCase();
          res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'font/ttf' });
          fs.createReadStream(fullFont).pipe(res);
          return;
        }
      }
      res.writeHead(404);
      res.end('Not found');
    });

    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

async function main() {
  const opts = parseArgs();
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });

  const { imagePath, tempFile } = maybeExtractVideoFrame(opts.bg, opts.frameTime);
  const { server, url } = await startThumbServer(imagePath);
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
    await new Promise((r) => setTimeout(r, 700));

    const payload = {
      bgUrl: imagePath ? '/bg' : '',
      bgPos: opts.bgPos,
      zoom: opts.zoom,
      line1: opts.line1,
      line2: opts.line2,
      line3: opts.line3,
      badge: opts.badge,
      align: opts.align,
      noBrain: opts.noBrain,
    };

    await cdp.send('Runtime.evaluate', {
      expression: `window.applyThumbnailConfig(${JSON.stringify(payload)})`,
      awaitPromise: true,
    });

    await cdp.send('Runtime.evaluate', {
      expression: `Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))])`,
      awaitPromise: true,
    });
    await new Promise((r) => setTimeout(r, 250));

    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
    });

    fs.writeFileSync(opts.out, Buffer.from(data, 'base64'));
    const stat = fs.statSync(opts.out);
    console.log(`[Thumbnail] SUCCESS! Saved ${opts.out} (${(stat.size / 1024).toFixed(1)} KB, ${opts.width}x${opts.height})`);
    try {
      syncEpisodeExportToDrive({ outFile: opts.out });
    } catch (err) {
      console.warn('[Thumbnail] GDrive export sync skipped:', err.message);
    }
  } finally {
    cdp.close();
    chrome.kill();
    server.close();
    if (tempFile && fs.existsSync(tempFile)) {
      fs.unlinkSync(tempFile);
    }
  }
}

main().catch((err) => {
  console.error('[Thumbnail] ERROR:', err);
  process.exit(1);
});

