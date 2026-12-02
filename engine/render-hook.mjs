import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { loadConfig } from './config.mjs';
import { getChannelConfig } from './studio-settings.mjs';
import { splitHookLines, defaultHookBadge } from './hook-styles.mjs';

const CONFIG = loadConfig();
const CHROME_PATH = CONFIG.paths.chrome;
const FONTS_DIR = CONFIG.paths.fontsDir;
const WIN_FONTS_DIR = 'C:\\Windows\\Fonts';

// Map font display IDs (from server.mjs FONT_CATALOG) to actual TTF filenames
const FONT_FILE_MAP = {
  'Be Vietnam Pro Bold': ['BeVietnamPro-Bold.ttf'],
  'Montserrat Black': ['Montserrat-Black.ttf'],
  'Montserrat ExtraBold': ['Montserrat-ExtraBold.ttf'],
  'Poppins Black': ['Poppins-Black.ttf'],
  'Poppins ExtraBold': ['Poppins-ExtraBold.ttf'],
  'Plus Jakarta Sans ExtraBold': ['PlusJakartaSans-ExtraBold.ttf'],
  'Outfit ExtraBold': ['Outfit-ExtraBold.ttf'],
  'Rubik ExtraBold': ['Rubik-ExtraBold.ttf'],
  'Kanit ExtraBold': ['Kanit-ExtraBold.ttf'],
  'Be Vietnam Pro Medium': ['BeVietnamPro-Medium.ttf'],
  'Anton': ['Anton-Regular.ttf'],
  'Bebas Neue': ['BebasNeue-Regular.ttf'],
  'Oswald': ['Oswald-Bold.ttf'],
  'Impact': ['impact.ttf'],
  'Bahnschrift': ['bahnschrift.ttf'],
  'Fredoka': ['Fredoka-Bold.ttf'],
  'Lilita One': ['LilitaOne-Regular.ttf'],
  'Luckiest Guy': ['LuckiestGuy-Regular.ttf'],
  'Bangers': ['Bangers-Regular.ttf'],
  'Bungee': ['Bungee-Regular.ttf'],
  'Playfair Display Black': ['PlayfairDisplay-Black.ttf'],
  'Permanent Marker': ['PermanentMarker-Regular.ttf'],
  'Charm': ['Charm-Bold.ttf'],
  'UTM Kabel KT': ['UTM Kabel KT.ttf'],
  'JetBrains Mono': ['JetBrainsMono-Bold.ttf'],
  'Arial Black': ['ariblk.ttf'],
  'Segoe UI Black': ['seguibl.ttf'],
  'Trebuchet MS': ['trebucbd.ttf'],
  'Verdana': ['verdanab.ttf'],
  'Georgia': ['georgiab.ttf'],
};

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    text: '',
    style: 'brush',
    badge: '',
    channel: 'daily-psychology',
    font: 'Be Vietnam Pro Bold',
    size: 66,
    y: 250,
    width: 1080,
    height: 1920,
    out: '',
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--text') opts.text = args[++i];
    else if (a === '--style') opts.style = args[++i];
    else if (a === '--badge') opts.badge = args[++i];
    else if (a === '--channel') opts.channel = args[++i];
    else if (a === '--font') opts.font = args[++i];
    else if (a === '--size') opts.size = Number(args[++i] || 66);
    else if (a === '--y') opts.y = Number(args[++i] || 250);
    else if (a === '--out') opts.out = path.resolve(args[++i]);
  }
  if (!opts.text || !opts.out) {
    throw new Error('Usage: node engine/render-hook.mjs --text "<hook>" --out <hook.png> [--style brush|split-pop|alert-pill|highlighter|glass-card] [--badge "..."] [--channel daily-psychology|solo-builder] [--font "..."] [--size 66] [--y 250]');
  }
  return opts;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveFontFile(fontName) {
  const candidates = FONT_FILE_MAP[fontName] || ['BeVietnamPro-Bold.ttf'];
  for (const fn of candidates) {
    const p1 = path.join(FONTS_DIR, fn);
    if (fs.existsSync(p1)) return p1;
    const p2 = path.join(WIN_FONTS_DIR, fn);
    if (fs.existsSync(p2)) return p2;
  }
  const fallback = path.join(FONTS_DIR, 'BeVietnamPro-Bold.ttf');
  return fs.existsSync(fallback) ? fallback : '';
}

function buildHookHtml(opts, fontUrl) {
  const chCfg = getChannelConfig(opts.channel);
  const isSolo = chCfg ? chCfg.blueprint === 'shorts-html' : opts.channel === 'solo-builder';
  const size = Math.max(36, Math.min(96, Number(opts.size || 66)));
  const maxChars = Math.max(14, Math.round(20 * (66 / size)));
  const lines = splitHookLines(opts.text, maxChars);
  const badgeText = (opts.badge || '').trim() || chCfg?.preferences?.hookBadge || defaultHookBadge(opts.channel);
  const style = opts.style || 'brush';
  const strokePx = Math.max(3, Number((size * 0.068).toFixed(1)));

  let innerHtml = '';

  if (style === 'brush') {
    const accentBg1 = isSolo ? '#38BDF8' : '#FDE047';
    const accentBg3 = isSolo ? '#2563EB' : '#F43F5E';
    innerHtml = `<div class="brush-wrap">
      ${lines
        .map((ln, i) => {
          const safe = escapeHtml(ln);
          if (i === 0) {
            return `<div class="brush-row"><span class="brush-pill brush-1" style="background:${accentBg1}">${safe}</span></div>`;
          }
          if (i === lines.length - 1 && lines.length >= 3) {
            return `<div class="brush-row"><span class="brush-pill brush-3" style="background:${accentBg3}">${safe}</span></div>`;
          }
          return `<div class="brush-row"><span class="brush-white">${safe}</span></div>`;
        })
        .join('\n')}
    </div>`;
  } else if (style === 'split-pop') {
    const popColor = isSolo ? '#38BDF8' : '#FDE047';
    const popGlow = isSolo ? 'rgba(56,189,248,0.75)' : 'rgba(250,204,21,0.78)';
    innerHtml = `<div class="split-wrap">
      ${lines
        .map((ln, i) => {
          const safe = escapeHtml(ln);
          const isAccent = lines.length === 1 || i === lines.length - 1;
          return isAccent
            ? `<div class="split-accent" style="color:${popColor};text-shadow:0 6px 26px ${popGlow},0 4px 12px rgba(0,0,0,0.92)">${safe}</div>`
            : `<div class="split-white">${safe}</div>`;
        })
        .join('\n')}
    </div>`;
  } else if (style === 'alert-pill') {
    const pillBg = isSolo ? 'linear-gradient(135deg,#0284C7,#2563EB)' : 'linear-gradient(135deg,#EF4444,#DC2626)';
    innerHtml = `<div class="alert-wrap">
      <div class="alert-badge" style="background:${pillBg}">${escapeHtml(badgeText)}</div>
      <div class="alert-box">
        ${lines.map((ln) => `<div class="alert-line">${escapeHtml(ln)}</div>`).join('\n')}
      </div>
    </div>`;
  } else if (style === 'highlighter') {
    const boxBg = isSolo ? '#38BDF8' : '#FDE047';
    innerHtml = `<div class="hl-wrap">
      ${lines
        .map(
          (ln, i) =>
            `<div class="hl-row"><span class="hl-chip ${i % 2 === 1 ? 'hl-alt' : ''}" style="background:${
              i % 2 === 1 ? '#FFFFFF' : boxBg
            }">${escapeHtml(ln)}</span></div>`
        )
        .join('\n')}
    </div>`;
  } else if (style === 'glass-card') {
    const accent = isSolo ? '#38BDF8' : '#FDE047';
    const borderCol = isSolo ? 'rgba(56,189,248,0.55)' : 'rgba(253,224,71,0.55)';
    innerHtml = `<div class="glass-card" style="border-color:${borderCol}">
      <div class="glass-top-bar" style="background:${accent}"></div>
      ${opts.badge?.trim() ? `<div class="glass-badge" style="color:${accent}">${escapeHtml(opts.badge.trim())}</div>` : ''}
      <div class="glass-lines">
        ${lines
          .map((ln, i) =>
            i === lines.length - 1 && lines.length > 1
              ? `<div class="glass-line" style="color:${accent}">${escapeHtml(ln)}</div>`
              : `<div class="glass-line">${escapeHtml(ln)}</div>`
          )
          .join('\n')}
      </div>
    </div>`;
  } else {
    innerHtml = `<div class="classic-wrap">${lines.map((ln) => `<div>${escapeHtml(ln)}</div>`).join('')}</div>`;
  }

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${
    fontUrl
      ? `@font-face { font-family: 'HookCustomFont'; src: url('${fontUrl}'); font-weight: 100 900; font-style: normal; }`
      : ''
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${opts.width}px;
    height: ${opts.height}px;
    background: transparent !important;
    overflow: hidden;
    font-family: 'HookCustomFont', 'Be Vietnam Pro', 'Segoe UI', sans-serif;
  }
  .stage {
    position: relative;
    width: ${opts.width}px;
    height: ${opts.height}px;
  }
  .anchor {
    position: absolute;
    left: 540px;
    top: ${Number(opts.y || 250)}px;
    transform: translate(-50%, -50%);
    width: 940px;
    display: flex;
    justify-content: center;
    align-items: center;
    text-align: center;
  }

  /* 1. BRUSH VIRAL */
  .brush-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .brush-row { display: flex; justify-content: center; }
  .brush-pill {
    display: inline-block;
    font-size: ${size}px;
    font-weight: 900;
    line-height: 1.08;
    padding: 10px 30px 12px;
    border-radius: 14px 22px 12px 20px;
    box-shadow: 0 12px 28px rgba(0,0,0,0.58);
    letter-spacing: -0.01em;
  }
  .brush-1 {
    color: #090D16;
    transform: rotate(-1.6deg);
  }
  .brush-3 {
    color: #FFFFFF;
    transform: rotate(1.2deg);
  }
  .brush-white {
    display: inline-block;
    font-size: ${Math.round(size * 1.06)}px;
    font-weight: 900;
    line-height: 1.1;
    color: #FFFFFF;
    -webkit-text-stroke: ${strokePx}px #000000;
    paint-order: stroke fill;
    text-shadow: 0 8px 26px rgba(0,0,0,0.9);
  }

  /* 2. 2-COLOR SPLIT POP */
  .split-wrap { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .split-white {
    font-size: ${size}px;
    font-weight: 900;
    line-height: 1.1;
    color: #FFFFFF;
    -webkit-text-stroke: ${strokePx}px #000000;
    paint-order: stroke fill;
    text-shadow: 0 8px 24px rgba(0,0,0,0.92);
  }
  .split-accent {
    font-size: ${Math.round(size * 1.14)}px;
    font-weight: 900;
    line-height: 1.08;
    transform: rotate(-1.8deg);
    -webkit-text-stroke: ${Math.max(3.5, strokePx)}px #000000;
    paint-order: stroke fill;
  }

  /* 3. ALERT PILL + HEADLINE */
  .alert-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .alert-badge {
    display: inline-block;
    padding: 7px 24px;
    border-radius: 999px;
    color: #FFFFFF;
    font-size: ${Math.max(24, Math.round(size * 0.42))}px;
    font-weight: 900;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    box-shadow: 0 8px 22px rgba(0,0,0,0.55);
    border: 2px solid rgba(255,255,255,0.35);
  }
  .alert-box {
    background: rgba(7, 11, 20, 0.84);
    border: 3px solid rgba(255,255,255,0.18);
    border-radius: 22px;
    padding: 16px 32px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.65);
  }
  .alert-line {
    font-size: ${size}px;
    font-weight: 900;
    line-height: 1.14;
    color: #FFFFFF;
    text-shadow: 0 4px 14px rgba(0,0,0,0.75);
  }

  /* 4. HIGHLIGHTER BOX (VOX STYLE) */
  .hl-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; transform: rotate(-1.4deg); }
  .hl-row { display: flex; justify-content: center; }
  .hl-chip {
    display: inline-block;
    font-size: ${size}px;
    font-weight: 900;
    line-height: 1.08;
    color: #090D16;
    padding: 8px 26px 10px;
    border-radius: 8px;
    border: 4px solid #090D16;
    box-shadow: 8px 8px 0 #090D16;
  }

  /* 5. DARK GLASS CARD */
  .glass-card {
    position: relative;
    overflow: hidden;
    background: rgba(8, 13, 25, 0.84);
    border: 2.5px solid rgba(253,224,71,0.55);
    border-radius: 26px;
    padding: 22px 38px 24px;
    box-shadow: 0 18px 44px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.15);
    max-width: 920px;
  }
  .glass-top-bar {
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 6px;
  }
  .glass-badge {
    font-size: ${Math.max(22, Math.round(size * 0.38))}px;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    margin-bottom: 8px;
  }
  .glass-lines { display: flex; flex-direction: column; gap: 4px; }
  .glass-line {
    font-size: ${size}px;
    font-weight: 900;
    line-height: 1.12;
    color: #FFFFFF;
    text-shadow: 0 3px 12px rgba(0,0,0,0.65);
  }

  /* 6. CLASSIC CLEAN */
  .classic-wrap {
    font-size: ${size}px;
    font-weight: 900;
    line-height: 1.15;
    color: #FFFFFF;
    -webkit-text-stroke: ${strokePx}px #000000;
    paint-order: stroke fill;
    text-shadow: 0 0 28px rgba(0,0,0,0.88);
  }
</style>
</head>
<body>
  <div class="stage">
    <div class="anchor">${innerHtml}</div>
  </div>
</body>
</html>`;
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
  const userDataDir = path.join(CONFIG.studioRoot, '.chrome-profile-hook');
  fs.mkdirSync(userDataDir, { recursive: true });
  const port = 9600 + Math.floor(Math.random() * 300);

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
  throw new Error('Failed to connect to headless Chrome CDP for Hook render');
}

async function main() {
  const opts = parseArgs();
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });

  const fontFile = resolveFontFile(opts.font);
  const html = buildHookHtml(opts, fontFile ? '/hook-font.ttf' : '');

  // Tiny ephemeral HTTP server so Chrome loads custom TTF cleanly without CORS/file:// restrictions
  const server = http.createServer((req, res) => {
    if (req.url === '/hook-font.ttf' && fontFile && fs.existsSync(fontFile)) {
      res.writeHead(200, { 'Content-Type': 'font/ttf' });
      fs.createReadStream(fontFile).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const pageUrl = `http://127.0.0.1:${port}/`;

  let chrome;
  let cdp;
  try {
    const launched = await launchChrome(opts.width, opts.height);
    chrome = launched.chrome;
    cdp = new CDPClient(launched.wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: opts.width,
      height: opts.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send('Emulation.setDefaultBackgroundColorOverride', {
      color: { r: 0, g: 0, b: 0, a: 0 },
    });
    await cdp.send('Page.navigate', { url: pageUrl });
    await new Promise((r) => setTimeout(r, 350));
    await cdp.send('Runtime.evaluate', {
      expression: 'document.fonts ? document.fonts.ready : Promise.resolve()',
      awaitPromise: true,
    });
    await new Promise((r) => setTimeout(r, 120));

    const shot = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      omitBackground: true,
    });
    fs.writeFileSync(opts.out, Buffer.from(shot.data, 'base64'));
    console.log(`[Hook] Rendered ${opts.style} transparent PNG -> ${opts.out}`);
  } finally {
    if (cdp) cdp.close();
    if (chrome) chrome.kill();
    server.closeAllConnections?.();
    server.close();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[Hook] Error:', err.message);
  process.exit(1);
});
