import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { loadConfig } from './config.mjs';
import { loadStockApiKeys, searchAllStock } from './stock-providers.mjs';

const CONFIG = loadConfig();

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    episode: '',
    sources: 'all', // 'all' | 'core' | comma-separated list
    perQuery: 6,
    maxPerBeat: 12,
    sheets: true,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--episode') opts.episode = path.resolve(args[++i]);
    else if (a === '--sources') opts.sources = args[++i];
    else if (a === '--per-query') opts.perQuery = Number(args[++i] || 6);
    else if (a === '--max-per-beat') opts.maxPerBeat = Number(args[++i] || 12);
    else if (a === '--no-sheets') opts.sheets = false;
  }
  if (!opts.episode || !fs.existsSync(opts.episode)) {
    throw new Error('Usage: node engine/gather-stock.mjs --episode <episode_dir> [--sources all|core] [--no-sheets]');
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

async function fetchImageDataUrl(url) {
  if (!url) return '';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(url, {
      headers: { 'User-Agent': 'PRO-Shorts-Studio/1.0 (local-video-studio)' },
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return '';
    const ct = res.headers.get('content-type') || 'image/jpeg';
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${ct};base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
}

async function renderContactSheet(beatObj, outPngPath) {
  const chrome = CONFIG.paths.chrome;
  if (!chrome || !fs.existsSync(chrome)) {
    console.warn('[gather-stock] Chrome not found, skipping contact sheet PNG');
    return false;
  }
  const items = beatObj.candidates;
  if (!items.length) return false;

  // Fetch thumbnails in parallel and embed as data URLs so headless Chrome renders 100% deterministically
  const dataUrls = await Promise.all(items.map((it) => fetchImageDataUrl(it.thumbnail)));

  const cols = 4;
  const rows = Math.ceil(items.length / cols);
  const width = 1280;
  const height = Math.max(460, 88 + rows * 310);

  const cardsHtml = items
    .map((it, idx) => {
      const num = idx + 1;
      const img = dataUrls[idx]
        ? `<img src="${dataUrls[idx]}" />`
        : `<div class="noimg">No Thumb</div>`;
      const ratio = it.isPortrait ? '9:16' : '16:9';
      const title = escapeHtml((it.title || it.author || '').slice(0, 44));
      return `
        <div class="card">
          <div class="thumb">
            ${img}
            <div class="num">#${num}</div>
            <div class="src src-${escapeHtml(it.source)}">${escapeHtml(it.source.toUpperCase())}</div>
            <div class="meta">${ratio} · ${it.duration || '?'}s</div>
          </div>
          <div class="caption">${title || `${it.width}x${it.height}`}</div>
        </div>
      `;
    })
    .join('\n');

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: "Segoe UI", Arial, sans-serif; }
  body { background: #0b101b; color: #f8fafc; width: ${width}px; padding: 18px; }
  h1 { font-size: 20px; font-weight: 800; margin-bottom: 14px; color: #fde047; }
  .grid { display: grid; grid-template-columns: repeat(${cols}, 1fr); gap: 14px; }
  .card { background: #111827; border: 1px solid #334155; border-radius: 10px; overflow: hidden; }
  .thumb { position: relative; height: 245px; background: #000; overflow: hidden; }
  .thumb img { width: 100%; height: 100%; object-fit: cover; }
  .noimg { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 13px; }
  .num { position: absolute; top: 8px; left: 8px; background: #fde047; color: #020617; font-weight: 900; font-size: 16px; padding: 2px 8px; border-radius: 6px; }
  .src { position: absolute; top: 8px; right: 8px; font-size: 11px; font-weight: 800; padding: 3px 7px; border-radius: 5px; color: #fff; background: #475569; }
  .src-pexels { background: #059669; }
  .src-pixabay { background: #2563eb; }
  .src-coverr { background: #c026d3; }
  .src-wikimedia { background: #d97706; }
  .src-archive { background: #ea580c; }
  .meta { position: absolute; bottom: 8px; left: 8px; background: rgba(0,0,0,0.78); color: #f1f5f9; font-size: 12px; font-weight: 700; padding: 2px 7px; border-radius: 5px; }
  .caption { padding: 7px 9px; font-size: 12px; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
</head>
<body>
  <h1>Beat ${beatObj.beat} — ${escapeHtml(beatObj.label)} (${items.length} kandidat)</h1>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`;

  const tmpHtml = path.join(path.dirname(outPngPath), `_tmp_sheet_b${beatObj.beat}.html`);
  fs.writeFileSync(tmpHtml, html, 'utf8');
  try {
    const res = spawnSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        `--window-size=${width},${height}`,
        `--screenshot=${outPngPath}`,
        pathToFileURL(tmpHtml).href,
      ],
      { encoding: 'utf8', timeout: 30000 }
    );
    return res.status === 0 && fs.existsSync(outPngPath);
  } finally {
    if (fs.existsSync(tmpHtml)) fs.unlinkSync(tmpHtml);
  }
}

async function main() {
  const opts = parseArgs();
  const qFile = path.join(opts.episode, 'stock-queries.json');
  if (!fs.existsSync(qFile)) {
    throw new Error(`stock-queries.json tidak ditemukan di ${opts.episode}`);
  }
  const queries = JSON.parse(fs.readFileSync(qFile, 'utf8'));
  const keys = loadStockApiKeys(CONFIG);

  // Group queries by beat number
  const beatMap = new Map();
  for (const q of queries) {
    const b = Number(q.beat || 1);
    if (!beatMap.has(b)) {
      beatMap.set(b, {
        beat: b,
        label: q.label || `Beat ${b}`,
        note: q.note || '',
        queries: [],
      });
    }
    beatMap.get(b).queries.push(q);
  }

  const beatsOut = [];
  for (const [, beatGroup] of [...beatMap.entries()].sort((a, b) => a[0] - b[0])) {
    const seen = new Set();
    const collected = [];
    for (const qObj of beatGroup.queries) {
      const src = qObj.source || opts.sources;
      const ori = qObj.orientation || 'portrait';
      console.log(`[Beat ${beatGroup.beat}] Searching (${src}): "${qObj.query}"`);
      const items = await searchAllStock(qObj.query, {
        source: src,
        orientation: ori,
        page: 1,
        perPage: opts.perQuery,
        keys,
      });
      for (const it of items) {
        const uid = `${it.source}_${it.id}`;
        if (seen.has(uid)) continue;
        seen.add(uid);
        collected.push({ ...it, matchedQuery: qObj.query });
      }
    }

    // Balance portrait priority with provider diversity so Coverr/Wikimedia/Archive aren't drowned out by Pexels
    const portraits = collected.filter((c) => c.isPortrait);
    const landscapes = collected.filter((c) => !c.isPortrait);
    const picked = [];
    const pickedIds = new Set();
    const take = (arr, limit) => {
      for (const item of arr) {
        if (picked.length >= limit) break;
        const uid = `${item.source}_${item.id}`;
        if (pickedIds.has(uid)) continue;
        pickedIds.add(uid);
        picked.push(item);
      }
    };
    // Take up to (maxPerBeat - 3) portrait items first, then up to 3 diverse non-Pexels items (Coverr/Wikimedia/Archive/Pixabay), then fill remaining
    take(portraits, Math.max(1, opts.maxPerBeat - 3));
    const nonPexels = collected.filter((c) => c.source !== 'pexels' && c.source !== 'archive');
    take(nonPexels, opts.maxPerBeat);
    take([...portraits, ...landscapes], opts.maxPerBeat);
    const candidates = picked.map((c, idx) => ({ idx: idx + 1, ...c }));

    const beatRecord = {
      beat: beatGroup.beat,
      label: beatGroup.label,
      note: beatGroup.note,
      candidates,
    };

    if (opts.sheets && candidates.length) {
      const sheetPath = path.join(opts.episode, `_contact_beat${beatGroup.beat}.png`);
      const ok = await renderContactSheet(beatRecord, sheetPath);
      if (ok) {
        beatRecord.contactSheet = sheetPath;
        console.log(`  -> Contact sheet: ${sheetPath}`);
      }
    }

    beatsOut.push(beatRecord);
  }

  const outJson = path.join(opts.episode, '_stock_candidates.json');
  fs.writeFileSync(
    outJson,
    JSON.stringify({ generatedAt: new Date().toISOString(), episode: opts.episode, beats: beatsOut }, null, 2),
    'utf8'
  );
  console.log(`[gather-stock] Done -> ${outJson}`);
}

main().catch((err) => {
  console.error('[gather-stock] Error:', err.message);
  process.exit(1);
});
