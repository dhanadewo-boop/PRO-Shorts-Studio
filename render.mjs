import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const FFMPEG_PATH = 'D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\.venv\\Lib\\site-packages\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v7.1.exe';

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    scene: path.join(__dirname, 'scenes', 'part1-adminpro.html'),
    out: path.join(__dirname, 'output', 'Part1_AdminPRO_Clean_9x16.mp4'),
    fps: 60,
    duration: 23.0,
    width: 1080,
    height: 1920,
    previewOnly: false,
    previewTimes: [0.7, 2.4, 6.2, 8.9, 12.6, 16.4, 18.8, 22.0],
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--scene') opts.scene = path.resolve(args[++i]);
    else if (a === '--out') opts.out = path.resolve(args[++i]);
    else if (a === '--fps') opts.fps = Number(args[++i]);
    else if (a === '--duration') opts.duration = Number(args[++i]);
    else if (a === '--preview') opts.previewOnly = true;
    else if (a === '--preview-times') opts.previewTimes = args[++i].split(',').map(Number);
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
  const userDataDir = path.join(__dirname, '.chrome-profile');
  fs.mkdirSync(userDataDir, { recursive: true });
  const port = 9222 + Math.floor(Math.random() * 500);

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
      '--autoplay-policy=no-user-gesture-required',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  // Wait for debugging endpoint to respond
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

function startStaticServer(filePath) {
  const dir = path.dirname(filePath);
  const fileName = path.basename(filePath);
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const target = path.join(dir, req.url === '/' ? fileName : req.url.split('?')[0]);
      if (fs.existsSync(target) && fs.statSync(target).isFile()) {
        const ext = path.extname(target).toLowerCase();
        const mime =
          ext === '.html' ? 'text/html; charset=utf-8' :
          ext === '.js' ? 'application/javascript' :
          ext === '.css' ? 'text/css' :
          ext === '.svg' ? 'image/svg+xml' :
          'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime });
        fs.createReadStream(target).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/${fileName}` });
    });
  });
}

async function main() {
  const opts = parseArgs();
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  const previewDir = path.join(path.dirname(opts.out), 'previews');
  fs.mkdirSync(previewDir, { recursive: true });

  console.log(`[Render] Scene: ${opts.scene}`);
  console.log(`[Render] Resolution: ${opts.width}x${opts.height} | Mode: ${opts.previewOnly ? 'PREVIEW' : `${opts.fps}fps MP4 (${opts.duration}s)`}`);

  const { server, url } = await startStaticServer(opts.scene);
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
    // Wait for page load + fonts (max 3s)
    await new Promise((r) => setTimeout(r, 800));
    await cdp.send('Runtime.evaluate', {
      expression: `Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))])`,
      awaitPromise: true,
    });
    await new Promise((r) => setTimeout(r, 250));

    if (opts.previewOnly) {
      for (const t of opts.previewTimes) {
        await cdp.send('Runtime.evaluate', {
          expression: `window.renderFrame(${t.toFixed(4)}); void document.body.offsetHeight;`,
        });
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'png',
          fromSurface: true,
        });
        const fileOut = path.join(previewDir, `frame_${t.toFixed(1).replace('.', '_')}s.png`);
        fs.writeFileSync(fileOut, Buffer.from(data, 'base64'));
        console.log(`[Preview] Saved ${path.basename(fileOut)}`);
      }
      return;
    }

    const totalFrames = Math.round(opts.duration * opts.fps);
    const ffmpeg = spawn(
      FFMPEG_PATH,
      [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-framerate', String(opts.fps),
        '-i', '-',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '16',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        opts.out,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] }
    );

    let ffmpegErr = '';
    ffmpeg.stderr.on('data', (chunk) => {
      ffmpegErr += chunk.toString();
    });

    const startTime = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      const t = f / opts.fps;
      await cdp.send('Runtime.evaluate', {
        expression: `window.renderFrame(${t.toFixed(5)});`,
      });
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
      });
      const buf = Buffer.from(data, 'base64');
      if (!ffmpeg.stdin.write(buf)) {
        await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
      }

      if ((f + 1) % 60 === 0 || f === totalFrames - 1) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        const pct = (((f + 1) / totalFrames) * 100).toFixed(1);
        console.log(`[Render] Frame ${f + 1}/${totalFrames} (${pct}%) — ${elapsed}s elapsed`);
      }
    }

    ffmpeg.stdin.end();
    await new Promise((resolve, reject) => {
      ffmpeg.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg exited with code ${code}:\n${ffmpegErr.slice(-1000)}`));
      });
    });

    const stat = fs.statSync(opts.out);
    console.log(`[Render] SUCCESS! Saved ${opts.out} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
  } finally {
    cdp.close();
    chrome.kill();
    server.close();
  }
}

main().catch((err) => {
  console.error('[Render] ERROR:', err);
  process.exit(1);
});

