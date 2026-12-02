import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, STUDIO_ROOT } from './config.mjs';
import { loadStudioSettings } from './studio-settings.mjs';

const USER_AGENT = 'PRO-Shorts-Studio/1.0 (https://localhost; local-video-studio)';

function loadDotEnv(envPath) {
  const vars = {};
  if (!fs.existsSync(envPath)) return vars;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (k && v) vars[k] = v;
  }
  return vars;
}

function findMptConfigToml(config) {
  const candidates = [];
  if (config?.paths?.mptTasksDir) {
    candidates.push(path.resolve(config.paths.mptTasksDir, '..', '..', 'config.toml'));
  }
  candidates.push('D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\config.toml');
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function loadStockApiKeys(config = loadConfig()) {
  const dotenvVars = {
    ...loadDotEnv(path.join(STUDIO_ROOT, '.env')),
    ...loadDotEnv(path.join(STUDIO_ROOT, '.env.local')),
  };
  const getEnv = (name) => process.env[name] || dotenvVars[name] || '';

  const keys = { pexels: [], pixabay: [], coverr: [] };
  if (getEnv('PEXELS_API_KEY')) keys.pexels.push(getEnv('PEXELS_API_KEY'));
  if (getEnv('PIXABAY_API_KEY')) keys.pixabay.push(getEnv('PIXABAY_API_KEY'));
  if (getEnv('COVERR_API_KEY')) keys.coverr.push(getEnv('COVERR_API_KEY'));

  const useMptFallback = (() => {
    try {
      return loadStudioSettings()?.stockProviders?.useMptFallback !== false;
    } catch {
      return true;
    }
  })();

  const tomlPath = useMptFallback ? findMptConfigToml(config) : null;
  if (tomlPath) {
    try {
      const raw = fs.readFileSync(tomlPath, 'utf-8');
      const parseArr = (name) => {
        const m = raw.match(new RegExp(`${name}\\s*=\\s*\\[([\\s\\S]*?)\\]`));
        if (!m) return [];
        return m[1]
          .split(',')
          .map((s) => s.trim().replace(/^["']|["']$/g, ''))
          .filter(Boolean);
      };
      keys.pexels.push(...parseArr('pexels_api_keys'));
      keys.pixabay.push(...parseArr('pixabay_api_keys'));
    } catch {
      // ignore parse errors
    }
  }

  keys.pexels = [...new Set(keys.pexels)];
  keys.pixabay = [...new Set(keys.pixabay)];
  keys.coverr = [...new Set(keys.coverr)];
  return keys;
}

export function getProviderKeysStatus(keys = loadStockApiKeys()) {
  return {
    pexels: keys.pexels.length > 0,
    pixabay: keys.pixabay.length > 0,
    coverr: keys.coverr.length > 0,
    wikimedia: true,
    archive: true,
  };
}

async function fetchWithTimeout(url, opts = {}, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function searchPexelsStock(query, { orientation = 'portrait', perPage = 10, page = 1, keys } = {}) {
  const apiKeys = keys || loadStockApiKeys();
  if (!apiKeys.pexels.length) return [];
  const params = new URLSearchParams({
    query,
    per_page: String(perPage),
    page: String(page),
  });
  if (orientation && orientation !== 'all') params.set('orientation', orientation);
  const res = await fetchWithTimeout(`https://api.pexels.com/videos/search?${params.toString()}`, {
    headers: { Authorization: apiKeys.pexels[0] },
  });
  if (!res.ok) throw new Error(`Pexels HTTP ${res.status}`);
  const data = await res.json();
  return (data.videos || [])
    .map((v) => {
      const files = (v.video_files || []).filter((f) => f.file_type === 'video/mp4' && f.link);
      const sorted = [...files].sort((a, b) => (a.width || 0) - (b.width || 0));
      const preview = sorted.find((f) => (f.width || 0) >= 360) || sorted[0];
      const hdCandidates = [...files]
        .filter((f) => Math.max(f.width || 0, f.height || 0) <= 2160)
        .sort((a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0));
      const best = hdCandidates[0] || sorted[sorted.length - 1];
      return {
        id: String(v.id),
        source: 'pexels',
        title: v.url ? v.url.split('/video/')[1]?.replace(/-\d+\/?$/, '').replace(/-/g, ' ') || '' : '',
        width: best?.width || v.width || 0,
        height: best?.height || v.height || 0,
        duration: Math.round(Number(v.duration || 0)),
        isPortrait: (v.height || 0) >= (v.width || 0),
        thumbnail: v.image || v.video_pictures?.[0]?.picture || '',
        previewUrl: preview?.link || best?.link || '',
        downloadUrl: best?.link || preview?.link || '',
        author: v.user?.name || 'Pexels',
      };
    })
    .filter((i) => i.downloadUrl);
}

export async function searchPixabayStock(query, { orientation = 'portrait', perPage = 10, page = 1, keys } = {}) {
  const apiKeys = keys || loadStockApiKeys();
  if (!apiKeys.pixabay.length) return [];
  const params = new URLSearchParams({
    key: apiKeys.pixabay[0],
    q: query,
    per_page: String(Math.min(Math.max(perPage, 3), 20)),
    page: String(page),
    safesearch: 'true',
  });
  const res = await fetchWithTimeout(`https://pixabay.com/api/videos/?${params.toString()}`);
  if (!res.ok) throw new Error(`Pixabay HTTP ${res.status}`);
  const data = await res.json();
  let items = (data.hits || [])
    .map((v) => {
      const vids = v.videos || {};
      const best = vids.large?.url ? vids.large : vids.medium?.url ? vids.medium : vids.small || vids.tiny;
      const preview = vids.tiny?.url ? vids.tiny : vids.small?.url ? vids.small : best;
      const w = best?.width || 0;
      const h = best?.height || 0;
      const thumb =
        best?.thumbnail ||
        preview?.thumbnail ||
        (v.picture_id ? `https://i.vimeocdn.com/video/${v.picture_id}_640x360.jpg` : '');
      return {
        id: String(v.id),
        source: 'pixabay',
        title: v.tags || '',
        width: w,
        height: h,
        duration: Math.round(Number(v.duration || 0)),
        isPortrait: h > w && w > 0,
        thumbnail: thumb,
        previewUrl: preview?.url || best?.url || '',
        downloadUrl: best?.url || preview?.url || '',
        author: v.user || 'Pixabay',
      };
    })
    .filter((i) => i.downloadUrl);
  if (orientation === 'portrait') {
    items = [...items.filter((i) => i.isPortrait), ...items.filter((i) => !i.isPortrait)];
  }
  return items;
}

export async function searchCoverrStock(query, { orientation = 'portrait', perPage = 10, page = 1, keys } = {}) {
  const apiKeys = keys || loadStockApiKeys();
  if (!apiKeys.coverr.length) return [];

  const fetchCoverr = async (qStr) => {
    const params = new URLSearchParams({
      query: qStr,
      page_size: String(Math.min(Math.max(perPage, 1), 20)),
      page: String(Math.max(0, page - 1)),
      urls: 'true',
      api_key: apiKeys.coverr[0],
    });
    const res = await fetchWithTimeout(`https://api.coverr.co/videos?${params.toString()}`);
    if (!res.ok) throw new Error(`Coverr HTTP ${res.status}`);
    const data = await res.json();
    return data.hits || [];
  };

  let hits = await fetchCoverr(query);
  // Coverr uses strict multi-word matching; if a 3+ word query returns 0 hits, retry with first 2 keywords
  if (hits.length === 0) {
    const words = String(query || '').trim().split(/\s+/).filter((w) => w.length > 2);
    if (words.length >= 3) {
      hits = await fetchCoverr(words.slice(0, 2).join(' ')).catch(() => []);
    }
  }

  let items = hits
    .map((v) => {
      const urls = v.urls || {};
      const downloadUrl = urls.mp4 || urls.mp4_download || urls.mp4_preview || '';
      const previewUrl = urls.mp4_preview || urls.mp4 || '';
      const w = Number(v.max_width || (v.is_vertical ? 1080 : 1920));
      const h = Number(v.max_height || (v.is_vertical ? 1920 : 1080));
      const isPortrait = Boolean(v.is_vertical) || h > w;
      return {
        id: String(v.id || v.objectID || v.video_id),
        source: 'coverr',
        title: v.title || v.description || '',
        width: w,
        height: h,
        duration: Math.round(Number(v.duration || 0)),
        isPortrait,
        thumbnail: v.thumbnail || v.poster || '',
        previewUrl,
        downloadUrl,
        author: v.is_ai_generated ? 'Coverr AI' : 'Coverr',
      };
    })
    .filter((i) => i.downloadUrl);
  if (orientation === 'portrait') {
    items = [...items.filter((i) => i.isPortrait), ...items.filter((i) => !i.isPortrait)];
  }
  return items;
}

export async function searchWikimediaStock(query, { perPage = 8, page = 1 } = {}) {
  const offset = Math.max(0, (page - 1) * perPage);
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:video`,
    gsrlimit: String(Math.min(Math.max(perPage, 1), 15)),
    gsroffset: String(offset),
    prop: 'imageinfo',
    iiprop: 'url|size|mime|user',
    iiurlwidth: '480',
    format: 'json',
  });
  const res = await fetchWithTimeout(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) throw new Error(`Wikimedia HTTP ${res.status}`);
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  return pages
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map((p) => {
      const info = p.imageinfo?.[0];
      if (!info || !info.url) return null;
      const mime = String(info.mime || '');
      if (!mime.startsWith('video/')) return null;
      // Skip gigantic archival dumps (>150MB) to keep previews/downloads responsive
      if (info.size && info.size > 150 * 1024 * 1024) return null;
      const w = Number(info.width || 0);
      const h = Number(info.height || 0);
      const cleanTitle = String(p.title || '')
        .replace(/^File:/i, '')
        .replace(/\.[a-z0-9]+$/i, '')
        .replace(/_/g, ' ');
      return {
        id: String(p.pageid),
        source: 'wikimedia',
        title: cleanTitle,
        width: w,
        height: h,
        duration: Math.round(Number(info.duration || 0)),
        isPortrait: h > w && w > 0,
        thumbnail: info.thumburl || '',
        previewUrl: info.url,
        downloadUrl: info.url,
        mime,
        author: info.user || 'Wikimedia',
      };
    })
    .filter(Boolean);
}

function parseArchiveRuntime(raw) {
  if (!raw) return 0;
  const s = String(raw).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  const parts = s.split(':').map((n) => Number(n) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export async function searchArchiveStock(query, { perPage = 6, page = 1 } = {}) {
  const cleanQ = String(query || '').replace(/[()":]/g, ' ').trim();
  if (!cleanQ) return [];
  const lucene = `mediatype:movies AND (${cleanQ}) AND (collection:stock_footage OR collection:prelinger OR collection:opensource_movies)`;
  const params = new URLSearchParams({
    q: lucene,
    rows: String(Math.min(Math.max(perPage, 1), 8)),
    page: String(Math.max(1, page)),
    output: 'json',
  });
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'runtime');
  params.append('fl[]', 'creator');

  const res = await fetchWithTimeout(`https://archive.org/advancedsearch.php?${params.toString()}`, {
    headers: { 'User-Agent': USER_AGENT },
  }, 7000);
  if (!res.ok) throw new Error(`Archive HTTP ${res.status}`);
  const data = await res.json();
  const docs = data.response?.docs || [];

  const resolved = await Promise.all(
    docs.map(async (doc) => {
      try {
        const id = doc.identifier;
        if (!id) return null;
        const metaRes = await fetchWithTimeout(
          `https://archive.org/metadata/${encodeURIComponent(id)}/files`,
          { headers: { 'User-Agent': USER_AGENT } },
          5500
        );
        if (!metaRes.ok) return null;
        const meta = await metaRes.json();
        const mp4s = (meta.result || [])
          .filter((f) => /\.mp4$/i.test(f.name || '') && (!f.size || Number(f.size) < 160 * 1024 * 1024))
          .sort((a, b) => (Number(b.width) || 0) - (Number(a.width) || 0));
        const best = mp4s[0];
        if (!best) return null;
        const preview = mp4s[mp4s.length - 1] || best;
        const w = Number(best.width || 640);
        const h = Number(best.height || 360);
        const base = `https://archive.org/download/${encodeURIComponent(id)}/`;
        return {
          id: String(id),
          source: 'archive',
          title: String(doc.title || id),
          width: w,
          height: h,
          duration: Math.round(Number(best.length || parseArchiveRuntime(doc.runtime) || 0)),
          isPortrait: h > w,
          thumbnail: `https://archive.org/services/img/${encodeURIComponent(id)}`,
          previewUrl: base + encodeURIComponent(preview.name),
          downloadUrl: base + encodeURIComponent(best.name),
          author: Array.isArray(doc.creator) ? doc.creator[0] : (doc.creator || 'Internet Archive'),
        };
      } catch {
        return null;
      }
    })
  );

  return resolved.filter(Boolean);
}

/**
 * Multi-provider unified search.
 * source:
 *  - 'core' | 'both' : pexels + pixabay + coverr (fast, cinematic)
 *  - 'all'           : pexels + pixabay + coverr + wikimedia + archive (all 5)
 *  - 'science'       : wikimedia + archive
 *  - 'pexels' | 'pixabay' | 'coverr' | 'wikimedia' | 'archive'
 */
export async function searchAllStock(query, { source = 'all', orientation = 'portrait', page = 1, perPage = 8, keys } = {}) {
  const apiKeys = keys || loadStockApiKeys();
  const srcList =
    source === 'all'
      ? ['pexels', 'pixabay', 'coverr', 'wikimedia', 'archive']
      : source === 'core' || source === 'both'
      ? ['pexels', 'pixabay', 'coverr']
      : source === 'science'
      ? ['wikimedia', 'archive']
      : String(source)
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);

  const tasks = [];
  for (const s of srcList) {
    if (s === 'pexels') {
      tasks.push(searchPexelsStock(query, { orientation, perPage, page, keys: apiKeys }).catch(() => []));
    } else if (s === 'pixabay') {
      tasks.push(searchPixabayStock(query, { orientation, perPage, page, keys: apiKeys }).catch(() => []));
    } else if (s === 'coverr') {
      tasks.push(searchCoverrStock(query, { orientation, perPage, page, keys: apiKeys }).catch(() => []));
    } else if (s === 'wikimedia') {
      tasks.push(searchWikimediaStock(query, { perPage: Math.min(perPage, 6), page }).catch(() => []));
    } else if (s === 'archive') {
      tasks.push(searchArchiveStock(query, { perPage: Math.min(perPage, 5), page }).catch(() => []));
    }
  }

  const buckets = await Promise.all(tasks);
  // Interleave results across providers so top rows show diverse sources instead of all Pexels first
  const interleaved = [];
  const maxLen = Math.max(0, ...buckets.map((b) => b.length));
  for (let i = 0; i < maxLen; i++) {
    for (const b of buckets) {
      if (b[i]) interleaved.push(b[i]);
    }
  }

  if (orientation === 'portrait') {
    return [
      ...interleaved.filter((i) => i.isPortrait),
      ...interleaved.filter((i) => !i.isPortrait),
    ];
  }
  return interleaved;
}
