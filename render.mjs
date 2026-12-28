import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './engine/config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = loadConfig();

const CHROME_PATH = CONFIG.paths.chrome;
const FFMPEG_PATH = CONFIG.paths.ffmpeg;

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    scene: path.join(__dirname, 'scenes', 'part1-adminpro.html'),
    out: path.join(__dirname, 'output', 'Part1_AdminPRO_Clean_9x16.mp4'),
    previewDir: '',
    sfxOut: '',
    fps: CONFIG.video.fps || 30,
    duration: 23.0,
    width: CONFIG.video.width || 1080,
    height: CONFIG.video.height || 1920,
    previewOnly: false,
    guides: false,
    bannerTheme: '',
    bannerShape: '',
    previewTimes: [0.7, 2.4, 6.2, 8.9, 12.6, 16.4, 18.8, 22.0],
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--scene') opts.scene = path.resolve(args[++i]);
    else if (a === '--out') opts.out = path.resolve(args[++i]);
    else if (a === '--preview-dir') opts.previewDir = path.resolve(args[++i]);
    else if (a === '--sfx-out') opts.sfxOut = path.resolve(args[++i]);
    else if (a === '--fps') opts.fps = Number(args[++i]);
    else if (a === '--duration') opts.duration = Number(args[++i]);
    else if (a === '--width') opts.width = Number(args[++i]);
    else if (a === '--height') opts.height = Number(args[++i]);
    else if (a === '--preview') opts.previewOnly = true;
    else if (a === '--guides') opts.guides = true;
    else if (a === '--banner-theme') opts.bannerTheme = String(args[++i] || '').trim();
    else if (a === '--banner-shape') opts.bannerShape = String(args[++i] || '').trim();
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
  const sceneDir = path.dirname(filePath);
  const fileName = path.basename(filePath);
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = cleanUrl === '/' ? fileName : cleanUrl.replace(/^\/+/, '');
      let target = path.resolve(sceneDir, rel);
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
        // Fallback: allow resolving relative to studio root (e.g., scenes/_lib/...)
        const rootCandidate = path.resolve(__dirname, rel);
        if (rootCandidate.startsWith(__dirname) && fs.existsSync(rootCandidate) && fs.statSync(rootCandidate).isFile()) {
          target = rootCandidate;
        }
      }
      if (fs.existsSync(target) && fs.statSync(target).isFile()) {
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
      resolve({ server, url: `http://127.0.0.1:${port}/${encodeURIComponent(fileName)}` });
    });
  });
}

function buildGuidesScript(width, height, sz) {
  const safeW = sz.right - sz.left;
  const safeH = sz.bottom - sz.top;
  const heroH = sz.heroBottom - sz.heroTop;
  const rightUiW = width - sz.rightUiSafeX;
  const rightUiH = sz.bottom - sz.rightUiStartY;

  return `(() => {
    const prev = document.getElementById('__studio-guides');
    if (prev) prev.remove();
    const wrap = document.createElement('div');
    wrap.id = '__studio-guides';
    wrap.style.cssText = 'position:fixed;inset:0;width:${width}px;height:${height}px;pointer-events:none;z-index:2147483647;';
    wrap.innerHTML = \`
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="display:block;font-family:Consolas,monospace;">
        <defs>
          <pattern id="gHatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="16" stroke="rgba(244,63,94,0.45)" stroke-width="3" />
          </pattern>
        </defs>

        <!-- Top & Bottom platform bars -->
        <rect x="0" y="0" width="${width}" height="${sz.top}" fill="rgba(239,68,68,0.16)" />
        <line x1="0" y1="${sz.top}" x2="${width}" y2="${sz.top}" stroke="#f87171" stroke-width="2" stroke-dasharray="10,6" />
        <text x="24" y="${sz.top - 14}" fill="#fca5a5" font-size="20" font-weight="700">TOP BAR / HOOK ZONE (y 0–${sz.top})</text>

        <rect x="0" y="${sz.bottom}" width="${width}" height="${height - sz.bottom}" fill="rgba(239,68,68,0.16)" />
        <line x1="0" y1="${sz.bottom}" x2="${width}" y2="${sz.bottom}" stroke="#f87171" stroke-width="2" stroke-dasharray="10,6" />
        <text x="24" y="${sz.bottom + 30}" fill="#fca5a5" font-size="20" font-weight="700">BOTTOM BAR / PLATFORM DESC (y ${sz.bottom}–${height})</text>

        <!-- Safe Zone (x 70..1010, y 250..1520) -->
        <rect x="${sz.left}" y="${sz.top}" width="${safeW}" height="${safeH}" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="12,8" />
        <text x="${sz.left + 12}" y="${sz.top + 26}" fill="#38bdf8" font-size="18" font-weight="700">SAFE ZONE (x ${sz.left}–${sz.right}, y ${sz.top}–${sz.bottom})</text>

        <!-- Hero Zone (x 70..1010, y 270..1510) -->
        <rect x="${sz.left}" y="${sz.heroTop}" width="${safeW}" height="${heroH}" fill="none" stroke="#4ade80" stroke-width="2" stroke-dasharray="6,6" opacity="0.85" />
        <text x="${sz.right - 275}" y="${sz.heroTop + 26}" fill="#4ade80" font-size="18" font-weight="700">HERO ZONE (${safeW}×${heroH})</text>

        <!-- Right Platform UI Column (Like/Comment/Share) -->
        <rect x="${sz.rightUiSafeX}" y="${sz.rightUiStartY}" width="${rightUiW}" height="${rightUiH}" fill="url(#gHatch)" stroke="#fb7185" stroke-width="2" />
        <line x1="${sz.rightUiSafeX}" y1="${sz.rightUiStartY}" x2="${sz.rightUiSafeX}" y2="${sz.bottom}" stroke="#fb7185" stroke-width="2.5" />
        <text x="${sz.rightUiSafeX - 8}" y="${sz.rightUiStartY + 26}" text-anchor="end" fill="#fda4af" font-size="18" font-weight="700">RIGHT UI (x&gt;${sz.rightUiSafeX}, y≥${sz.rightUiStartY})</text>

        <!-- Center vertical guide -->
        <line x1="${width / 2}" y1="0" x2="${width / 2}" y2="${height}" stroke="rgba(255,255,255,0.22)" stroke-width="1.5" stroke-dasharray="8,8" />

        <!-- Caption anchor reference lines -->
        <line x1="${sz.left}" y1="340" x2="${sz.right}" y2="340" stroke="rgba(253,224,71,0.45)" stroke-width="1.5" stroke-dasharray="4,6" />
        <text x="${sz.right - 8}" y="334" text-anchor="end" fill="#fde047" font-size="15" opacity="0.8">cap:top (y=340)</text>

        <line x1="${sz.left}" y1="1330" x2="${sz.right}" y2="1330" stroke="rgba(253,224,71,0.55)" stroke-width="1.5" stroke-dasharray="4,6" />
        <text x="${sz.left + 8}" y="1324" fill="#fde047" font-size="15" opacity="0.85">cap:lower-mid (y=1330)</text>

        <line x1="${sz.left}" y1="1580" x2="${sz.right}" y2="1580" stroke="rgba(253,224,71,0.45)" stroke-width="1.5" stroke-dasharray="4,6" />
        <text x="${sz.left + 8}" y="1574" fill="#fde047" font-size="15" opacity="0.8">cap:bottom (y=1580)</text>

        <!-- Timestamp badge -->
        <rect x="20" y="20" width="210" height="44" rx="10" fill="rgba(15,23,42,0.88)" stroke="#38bdf8" stroke-width="1.5" />
        <text id="__guides-time" x="125" y="49" text-anchor="middle" fill="#f8fafc" font-size="22" font-weight="700">t = 0.00s</text>
      </svg>
    \`;
    document.body.appendChild(wrap);
  })();`;
}

function buildLayoutQaScript(sz) {
  return `(() => {
    const violations = [];
    // Word Native v1 layout guards (top flush & overview zoom)
    const wnApp = document.getElementById('wn-app');
    if (wnApp) {
      const appRect = wnApp.getBoundingClientRect();
      if (appRect.top > 2) {
        violations.push(\`WORD-NATIVE-TOP-GAP (top=\${Math.round(appRect.top)}px > 0 — keep panY <= 0)\`);
      }
      const ovTrack = document.querySelector('#wn-pages-track.overview');
      if (ovTrack) {
        const ovRect = ovTrack.getBoundingClientRect();
        if (ovRect.height > 10 && ovRect.height < 460) {
          violations.push(\`WORD-NATIVE-OVERVIEW-TOO-SMALL (height=\${Math.round(ovRect.height)}px < 460px — zoom >= 1.55x required)\`);
        }
      }
    }
    const nodes = document.querySelectorAll('body *');
    for (const el of nodes) {
      if (el.id === '__studio-guides' || el.closest('#__studio-guides')) continue;
      if (el.getAttribute('data-qa-ignore') === '1' || el.closest('[data-qa-ignore="1"]')) continue;
      // Only check leaf-like text elements to avoid flagging large background containers
      let hasDirectText = false;
      for (const ch of el.childNodes) {
        if (ch.nodeType === 3 && ch.textContent && ch.textContent.trim().length > 0) {
          hasDirectText = true;
          break;
        }
      }
      if (!hasDirectText) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) < 0.15) continue;
      // Check ancestor opacity/visibility too
      let hidden = false;
      let cur = el.parentElement;
      while (cur && cur !== document.body) {
        const pst = getComputedStyle(cur);
        if (pst.display === 'none' || pst.visibility === 'hidden' || parseFloat(pst.opacity) < 0.15) {
          hidden = true;
          break;
        }
        cur = cur.parentElement;
      }
      if (hidden) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const txt = el.textContent.trim().replace(/\\s+/g, ' ').slice(0, 32);
      if (r.right > ${sz.rightUiSafeX} + 6 && r.bottom > ${sz.rightUiStartY} + 4) {
        violations.push(\`RIGHT-UI (x=\${Math.round(r.right)}>${sz.rightUiSafeX}, y=\${Math.round(r.bottom)}): "\${txt}"\`);
      } else if (r.left < ${sz.left} - 6 || r.right > ${sz.right} + 6) {
        violations.push(\`SAFE-X (\${Math.round(r.left)}..\${Math.round(r.right)}): "\${txt}"\`);
      } else if (r.top < ${sz.top} - 6 || r.bottom > ${sz.bottom} + 6) {
        violations.push(\`SAFE-Y (\${Math.round(r.top)}..\${Math.round(r.bottom)}): "\${txt}"\`);
      }
    }
    return violations.slice(0, 8);
  })();`;
}

async function main() {
  const opts = parseArgs();
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  const previewDir = opts.previewDir || path.join(path.dirname(opts.out), 'previews');
  fs.mkdirSync(previewDir, { recursive: true });

  console.log(`[Render] Scene: ${opts.scene}`);
  console.log(
    `[Render] Resolution: ${opts.width}x${opts.height} | Mode: ${
      opts.previewOnly ? `PREVIEW${opts.guides ? ' + GUIDES' : ''}` : `${opts.fps}fps MP4 CapCut-Safe (${opts.duration}s)`
    }`
  );

  const { server, url: baseUrl } = await startStaticServer(opts.scene);
  const qs = [];
  if (opts.bannerTheme) qs.push(`bannerTheme=${encodeURIComponent(opts.bannerTheme)}`);
  if (opts.bannerShape) qs.push(`bannerShape=${encodeURIComponent(opts.bannerShape)}`);
  const url = qs.length ? `${baseUrl}?${qs.join('&')}` : baseUrl;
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
    await new Promise((r) => setTimeout(r, 800));
    await cdp.send('Runtime.evaluate', {
      expression: `Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))])`,
      awaitPromise: true,
    });
    await new Promise((r) => setTimeout(r, 250));

    // Export declarative visual SFX cues from window.__sfx (StudioEngine.defineSfx / OfficeDirector)
    const sfxRes = await cdp.send('Runtime.evaluate', {
      expression: `Array.isArray(window.__sfx) ? window.__sfx : []`,
      returnByValue: true,
    });
    const sceneSfx = Array.isArray(sfxRes?.result?.value) ? sfxRes.result.value : [];
    if (sceneSfx.length > 0) {
      const sfxTarget =
        opts.sfxOut ||
        (opts.previewOnly
          ? path.join(previewDir, 'sfx-cues.json')
          : opts.out.replace(/\.mp4$/i, '.sfx.json'));
      fs.mkdirSync(path.dirname(sfxTarget), { recursive: true });
      fs.writeFileSync(sfxTarget, JSON.stringify(sceneSfx, null, 2), 'utf8');
      console.log(`[Render] Exported ${sceneSfx.length} visual SFX cue(s) -> ${sfxTarget}`);
    }

    if (opts.previewOnly) {
      if (opts.guides) {
        await cdp.send('Runtime.evaluate', {
          expression: buildGuidesScript(opts.width, opts.height, CONFIG.safeZone),
        });
      }
      let totalQaWarnings = 0;
      const qaScript = buildLayoutQaScript(CONFIG.safeZone);
      for (const t of opts.previewTimes) {
        const updateGuide = opts.guides
          ? `{ const gt = document.getElementById('__guides-time'); if (gt) gt.textContent = 't = ${t.toFixed(2)}s'; }`
          : '';
        await cdp.send('Runtime.evaluate', {
          expression: `window.renderFrame(${t.toFixed(4)}); ${updateGuide} void document.body.offsetHeight;`,
        });
        const qaRes = await cdp.send('Runtime.evaluate', {
          expression: qaScript,
          returnByValue: true,
        });
        const issues = Array.isArray(qaRes?.result?.value) ? qaRes.result.value : [];
        totalQaWarnings += issues.length;
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'png',
          fromSurface: true,
        });
        const suffix = opts.guides ? '_guides' : '';
        const fileOut = path.join(previewDir, `frame_${t.toFixed(1).replace('.', '_')}s${suffix}.png`);
        fs.writeFileSync(fileOut, Buffer.from(data, 'base64'));
        if (issues.length > 0) {
          console.log(`[Preview] Saved ${path.basename(fileOut)} | QA WARN (${issues.length}): ${issues.join(' | ')}`);
        } else {
          console.log(`[Preview] Saved ${path.basename(fileOut)} | QA PASS (safe-zone & right-UI clean)`);
        }
      }
      console.log(`[QA Summary] Total layout warnings across ${opts.previewTimes.length} frames: ${totalQaWarnings}`);
      return;
    }

    if (opts.guides) {
      console.warn('[Render] Note: --guides is ignored during MP4 render to keep output clean.');
    }

    const totalFrames = Math.round(opts.duration * opts.fps);
    const sampleRate = CONFIG.video.audioSampleRate || 44100;
    const silentBitrate = CONFIG.video.silentAudioBitrate || '128k';
    const crf = String(CONFIG.video.crf ?? 17);
    const preset = CONFIG.video.preset || 'medium';

    // CapCut-safe encoding (production-spec.md §5):
    // H.264 Main L4.1, BT.709 TV range, closed GOP = fps, yuv420p + silent AAC stereo track
    const ffmpeg = spawn(
      FFMPEG_PATH,
      [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-framerate', String(opts.fps),
        '-i', '-',
        '-f', 'lavfi',
        '-i', `anullsrc=channel_layout=stereo:sample_rate=${sampleRate}`,
        '-map', '0:v:0',
        '-map', '1:a:0',
        '-vf', `setsar=1,scale=${opts.width}:${opts.height}:out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv`,
        '-c:v', 'libx264',
        '-profile:v', 'main',
        '-level:v', '4.1',
        '-preset', preset,
        '-crf', crf,
        '-g', String(opts.fps),
        '-keyint_min', String(opts.fps),
        '-sc_threshold', '0',
        '-bf', '2',
        '-pix_fmt', 'yuv420p',
        '-colorspace', 'bt709',
        '-color_primaries', 'bt709',
        '-color_trc', 'bt709',
        '-color_range', 'tv',
        '-c:a', 'aac',
        '-profile:a', 'aac_low',
        '-ar', String(sampleRate),
        '-ac', '2',
        '-b:a', silentBitrate,
        '-shortest',
        '-t', opts.duration.toFixed(3),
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
