import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { getChannelsList, getChannelConfig } from '../../engine/studio-settings.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STUDIO_ROOT = path.resolve(__dirname, '..', '..');
export const DATA_DIR = path.join(STUDIO_ROOT, '.studio-data');
export const METRICS_DIR = path.join(DATA_DIR, 'metrics');
export const REPORTS_DIR = path.join(STUDIO_ROOT, 'reports');
export const CLIENT_FILE = path.join(DATA_DIR, 'youtube-oauth-client.json');
export const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
export const DIGEST_FILE = path.join(DATA_DIR, 'agent-digest.md');

export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
];

const TIER1_COUNTRIES = new Set(['US', 'GB', 'UK', 'CA', 'AU', 'NZ', 'IE', 'DE', 'NL', 'CH', 'NO', 'SE', 'DK', 'SG']);

const TRAFFIC_LABELS = {
  SHORTS: 'Shorts Feed',
  YT_SEARCH: 'YouTube Search',
  RELATED_VIDEO: 'Suggested Videos',
  SUBSCRIBER: 'Browse / Home & Subs',
  YT_CHANNEL: 'Channel Page',
  EXT_URL: 'External Link',
  NOTIFICATION: 'Notifications',
  NO_LINK_OTHER: 'Direct / Other',
  PLAYLIST: 'Playlists',
  YT_OTHER_PAGE: 'Other YT Features',
  END_SCREEN: 'End Screens',
};

const DEVICE_LABELS = {
  MOBILE: 'Ponsel (Mobile)',
  TV: 'Smart TV',
  DESKTOP: 'Desktop / Laptop',
  TABLET: 'Tablet',
  GAME_CONSOLE: 'Konsol Game',
  UNKNOWN_PLATFORM: 'Lainnya',
};

const ID_DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

// In-memory OAuth CSRF state store (for in-server Express callback)
const oauthStates = new Map();

// ---------------------------------------------------------------------------
// Atomic JSON Store Helpers
// ---------------------------------------------------------------------------
export function ensureDataDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(METRICS_DIR, { recursive: true });
}

export function readJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonAtomic(filePath, data) {
  ensureDataDirs();
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function loadOAuthClient() {
  if (!fs.existsSync(CLIENT_FILE)) {
    throw new Error(
      `File OAuth client tidak ditemukan di ${CLIENT_FILE}. Simpan JSON dari Google Cloud Console di path tersebut.`
    );
  }
  const raw = readJson(CLIENT_FILE);
  const cfg = raw?.web || raw?.installed;
  if (!cfg?.client_id || !cfg?.client_secret) {
    throw new Error(`Format ${CLIENT_FILE} tidak valid (harus berisi client_id & client_secret).`);
  }
  const redirectUri =
    (Array.isArray(cfg.redirect_uris) &&
      cfg.redirect_uris.find((u) => u.includes('localhost:4321'))) ||
    cfg.redirect_uris?.[0] ||
    'http://localhost:4321/api/youtube/oauth/callback';

  return {
    clientId: cfg.client_id,
    clientSecret: cfg.client_secret,
    authUri: cfg.auth_uri || 'https://accounts.google.com/o/oauth2/auth',
    tokenUri: cfg.token_uri || 'https://oauth2.googleapis.com/token',
    redirectUri,
  };
}

export function loadAccounts() {
  return readJson(ACCOUNTS_FILE, { version: 1, accounts: {} });
}

export function saveAccounts(store) {
  writeJsonAtomic(ACCOUNTS_FILE, store);
}

export function getAccountSummary(accountId) {
  const store = loadAccounts();
  const acc = store.accounts?.[accountId];
  const chCfg = getChannelConfig(accountId);
  const isCsvChannel = chCfg ? chCfg.analyticsMode === 'csv' : accountId === 'solo-builder';
  if (!acc) {
    return {
      id: accountId,
      connected: false,
      provider: isCsvChannel ? 'csv_meta' : 'youtube_api',
      hasRefreshToken: false,
      hasUploadScope: false,
      hasManageScope: false,
      scopes: [],
    };
  }
  const scopes = Array.isArray(acc.scopes) ? acc.scopes : [];
  return {
    id: acc.id,
    connected: true,
    provider: acc.provider || 'youtube_api',
    channelId: acc.channelId || '',
    channelTitle: acc.channelTitle || accountId,
    customUrl: acc.customUrl || '',
    hasRefreshToken: Boolean(acc.tokens?.refresh_token),
    hasUploadScope: scopes.some((s) => s.includes('youtube.upload')),
    hasManageScope: scopes.some((s) => s.includes('youtube.force-ssl') || s.endsWith('/auth/youtube')),
    scopes,
    connectedAt: acc.connectedAt || null,
    updatedAt: acc.updatedAt || null,
  };
}

// ---------------------------------------------------------------------------
// OAuth2 Token & In-Server Auth Flow
// ---------------------------------------------------------------------------
export async function exchangeCodeForTokens(client, code) {
  const body = new URLSearchParams({
    code,
    client_id: client.clientId,
    client_secret: client.clientSecret,
    redirect_uri: client.redirectUri,
    grant_type: 'authorization_code',
  });
  const res = await fetch(client.tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Gagal tukar OAuth code (${res.status}): ${json.error_description || json.error}`);
  }
  return json;
}

export async function refreshAccessToken(client, refreshToken) {
  const body = new URLSearchParams({
    client_id: client.clientId,
    client_secret: client.clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });
  const res = await fetch(client.tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(
      `Gagal refresh token (${res.status}): ${json.error_description || json.error}. Silakan reconnect akun YouTube.`
    );
  }
  return json;
}

export async function getValidAccessToken(accountId) {
  const client = loadOAuthClient();
  const store = loadAccounts();
  const acc = store.accounts?.[accountId];
  if (!acc || acc.provider !== 'youtube_api') {
    throw new Error(`Akun YouTube '${accountId}' belum terhubung. Hubungkan dulu lewat tombol Connect YouTube.`);
  }
  const now = Date.now();
  if (acc.tokens?.access_token && acc.tokens.expires_at && acc.tokens.expires_at > now + 60_000) {
    return acc.tokens.access_token;
  }
  if (!acc.tokens?.refresh_token) {
    throw new Error(`Akun '${accountId}' tidak memiliki refresh_token. Silakan hubungkan ulang OAuth.`);
  }
  const refreshed = await refreshAccessToken(client, acc.tokens.refresh_token);
  acc.tokens.access_token = refreshed.access_token;
  acc.tokens.expires_at = now + Number(refreshed.expires_in || 3600) * 1000;
  if (refreshed.refresh_token) acc.tokens.refresh_token = refreshed.refresh_token;
  acc.updatedAt = new Date().toISOString();
  saveAccounts(store);
  return acc.tokens.access_token;
}

export async function ytFetch(url, accessToken) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || JSON.stringify(json);
    const err = new Error(`YouTube API error (${res.status}): ${msg}`);
    err.status = res.status;
    err.details = json;
    throw err;
  }
  return json;
}

export function createOAuthSession(accountId) {
  const client = loadOAuthClient();
  const state = crypto.randomBytes(16).toString('hex');
  // Cleanup stale states > 15 min
  const now = Date.now();
  for (const [k, v] of oauthStates.entries()) {
    if (now - v.createdAt > 15 * 60_000) oauthStates.delete(k);
  }
  oauthStates.set(state, { accountId, createdAt: now });

  const params = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    response_type: 'code',
    scope: YOUTUBE_SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent select_account',
    state,
  });
  return {
    authUrl: `${client.authUri}?${params.toString()}`,
    state,
    redirectUri: client.redirectUri,
  };
}

export async function completeOAuthCallback({ code, state, error }) {
  if (error) throw new Error(`OAuth ditolak oleh Google: ${error}`);
  const session = oauthStates.get(state);
  if (!code || !session) {
    throw new Error('State OAuth tidak valid atau sudah kedaluwarsa. Klik ulang tombol Connect dari Studio.');
  }
  oauthStates.delete(state);

  const accountId = session.accountId;
  const client = loadOAuthClient();
  const tokenData = await exchangeCodeForTokens(client, code);
  const accessToken = tokenData.access_token;

  const chData = await ytFetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true',
    accessToken
  );
  const channel = chData.items?.[0];
  if (!channel) {
    throw new Error('Akun Google ini tidak memiliki channel YouTube aktif.');
  }

  const store = loadAccounts();
  const existingRefresh = store.accounts?.[accountId]?.tokens?.refresh_token;
  const grantedScopes = tokenData.scope
    ? String(tokenData.scope).trim().split(/\s+/).filter(Boolean)
    : YOUTUBE_SCOPES;

  store.accounts[accountId] = {
    id: accountId,
    provider: 'youtube_api',
    channelId: channel.id,
    channelTitle: channel.snippet?.title || accountId,
    customUrl: channel.snippet?.customUrl || '',
    uploadsPlaylistId: channel.contentDetails?.relatedPlaylists?.uploads || '',
    scopes: grantedScopes,
    tokens: {
      access_token: accessToken,
      refresh_token: tokenData.refresh_token || existingRefresh || '',
      expires_at: Date.now() + Number(tokenData.expires_in || 3600) * 1000,
    },
    connectedAt: store.accounts?.[accountId]?.connectedAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  saveAccounts(store);
  return {
    accountId,
    channelTitle: channel.snippet?.title || accountId,
    customUrl: channel.snippet?.customUrl || '',
    subscribers: Number(channel.statistics?.subscriberCount || 0),
    scopes: grantedScopes,
  };
}

// ---------------------------------------------------------------------------
// Formatting Helpers
// ---------------------------------------------------------------------------
export function parseIsoDuration(iso = '') {
  const m = String(iso).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return { seconds: 0, label: '0:00' };
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const s = Number(m[3] || 0);
  const total = h * 3600 + min * 60 + s;
  const label =
    h > 0
      ? `${h}:${String(min).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${min}:${String(s).padStart(2, '0')}`;
  return { seconds: total, label };
}

export function formatSeconds(sec) {
  const n = Math.max(0, Math.round(Number(sec || 0)));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function dateOffsetUtc(daysAgo) {
  const d = new Date(Date.now() - daysAgo * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// YouTube Sync (Data API v3 + Analytics API v2: Totals, Daily, Video, Traffic, Device, Country)
// ---------------------------------------------------------------------------
export async function syncYouTubeChannel(accountId, days = 28) {
  const safeDays = Math.max(7, Math.min(365, Number(days || 28)));
  const accessToken = await getValidAccessToken(accountId);
  const store = loadAccounts();
  const acc = store.accounts[accountId];

  const chResp = await ytFetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true',
    accessToken
  );
  const ch = chResp.items?.[0];
  if (!ch) throw new Error('Channel tidak ditemukan untuk token ini.');

  const uploadsId = ch.contentDetails?.relatedPlaylists?.uploads;
  let videoIds = [];
  if (uploadsId) {
    const plResp = await ytFetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&playlistId=${encodeURIComponent(
        uploadsId
      )}&maxResults=50`,
      accessToken
    );
    videoIds = (plResp.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
  }

  let videos = [];
  if (videoIds.length > 0) {
    const vResp = await ytFetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails,status&id=${videoIds.join(
        ','
      )}`,
      accessToken
    );
    videos = (vResp.items || []).map((v) => {
      const dur = parseIsoDuration(v.contentDetails?.duration);
      return {
        id: v.id,
        title: v.snippet?.title || '(Tanpa judul)',
        publishedAt: v.snippet?.publishedAt || '',
        thumbnail:
          v.snippet?.thumbnails?.medium?.url ||
          v.snippet?.thumbnails?.high?.url ||
          v.snippet?.thumbnails?.default?.url ||
          '',
        privacyStatus: v.status?.privacyStatus || 'unknown',
        publishAt: v.status?.publishAt || null,
        durationSeconds: dur.seconds,
        durationLabel: dur.label,
        views: Number(v.statistics?.viewCount || 0),
        likes: Number(v.statistics?.likeCount || 0),
        comments: Number(v.statistics?.commentCount || 0),
      };
    });
  }

  const startDate = dateOffsetUtc(safeDays);
  const endDate = dateOffsetUtc(0);
  const analytics = {
    range: { startDate, endDate, days: safeDays },
    totals: null,
    daily: [],
    byVideo: {},
    trafficSources: [],
    deviceTypes: [],
    countries: [],
    error: null,
  };

  const baseAnalytics = 'https://youtubeanalytics.googleapis.com/v2/reports';
  const results = await Promise.allSettled([
    ytFetch(
      `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
        `&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost,likes,comments,shares`,
      accessToken
    ),
    ytFetch(
      `${baseAnalytics}?ids=channel==MINE&startDate=${dateOffsetUtc(Math.min(safeDays, 30))}&endDate=${endDate}` +
        `&dimensions=day&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained&sort=day`,
      accessToken
    ),
    ytFetch(
      `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
        `&dimensions=video&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,shares&sort=-views&maxResults=50`,
      accessToken
    ),
    ytFetch(
      `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
        `&dimensions=insightTrafficSourceType&metrics=views,estimatedMinutesWatched&sort=-views`,
      accessToken
    ),
    ytFetch(
      `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
        `&dimensions=deviceType&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage&sort=-views`,
      accessToken
    ),
    ytFetch(
      `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
        `&dimensions=country&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage&sort=-views&maxResults=12`,
      accessToken
    ),
  ]);

  const [totalsR, dailyR, byVideoR, trafficR, deviceR, countryR] = results;

  if (totalsR.status === 'fulfilled' && totalsR.value.rows?.[0]) {
    const r = totalsR.value.rows[0];
    analytics.totals = {
      views: Number(r[0] || 0),
      estimatedMinutesWatched: Number(r[1] || 0),
      averageViewDurationSec: Number(r[2] || 0),
      averageViewPercentage: Number(r[3] || 0),
      subscribersGained: Number(r[4] || 0),
      subscribersLost: Number(r[5] || 0),
      likes: Number(r[6] || 0),
      comments: Number(r[7] || 0),
      shares: Number(r[8] || 0),
    };
  } else if (totalsR.status === 'rejected') {
    analytics.error = totalsR.reason?.message || 'Gagal menarik totals YouTube Analytics';
  }

  if (dailyR.status === 'fulfilled') {
    analytics.daily = (dailyR.value.rows || []).map((r) => ({
      day: r[0],
      views: Number(r[1] || 0),
      estimatedMinutesWatched: Number(r[2] || 0),
      averageViewDurationSec: Number(r[3] || 0),
      averageViewPercentage: Number(r[4] || 0),
      subscribersGained: Number(r[5] || 0),
    }));
  }

  if (byVideoR.status === 'fulfilled') {
    for (const r of byVideoR.value.rows || []) {
      analytics.byVideo[r[0]] = {
        views: Number(r[1] || 0),
        estimatedMinutesWatched: Number(r[2] || 0),
        averageViewDurationSec: Number(r[3] || 0),
        averageViewPercentage: Number(r[4] || 0),
        subscribersGained: Number(r[5] || 0),
        likes: Number(r[6] || 0),
        shares: Number(r[7] || 0),
      };
    }
  }

  if (trafficR.status === 'fulfilled') {
    analytics.trafficSources = (trafficR.value.rows || []).map((r) => ({
      source: r[0],
      views: Number(r[1] || 0),
      estimatedMinutesWatched: Number(r[2] || 0),
    }));
  }

  if (deviceR.status === 'fulfilled') {
    analytics.deviceTypes = (deviceR.value.rows || []).map((r) => ({
      device: r[0],
      views: Number(r[1] || 0),
      estimatedMinutesWatched: Number(r[2] || 0),
      averageViewDurationSec: Number(r[3] || 0),
      averageViewPercentage: Number(r[4] || 0),
    }));
  }

  if (countryR.status === 'fulfilled') {
    analytics.countries = (countryR.value.rows || []).map((r) => ({
      code: r[0],
      views: Number(r[1] || 0),
      estimatedMinutesWatched: Number(r[2] || 0),
      averageViewDurationSec: Number(r[3] || 0),
      averageViewPercentage: Number(r[4] || 0),
    }));
  }

  const metricsPath = path.join(METRICS_DIR, `${accountId}.json`);
  const prevData = readJson(metricsPath, { snapshots: [] });

  const nowIso = new Date().toISOString();
  const channelStats = {
    subscribers: Number(ch.statistics?.subscriberCount || 0),
    hiddenSubscriberCount: Boolean(ch.statistics?.hiddenSubscriberCount),
    totalViews: Number(ch.statistics?.viewCount || 0),
    videoCount: Number(ch.statistics?.videoCount || 0),
  };

  const newSnap = {
    timestamp: nowIso,
    channelStats,
    videos: Object.fromEntries(
      videos.map((v) => [v.id, { views: v.views, likes: v.likes, comments: v.comments }])
    ),
  };

  const snapshots = [...(prevData.snapshots || []), newSnap].slice(-100);
  const payload = {
    accountId,
    channelId: ch.id,
    channelTitle: ch.snippet?.title || acc.channelTitle,
    customUrl: ch.snippet?.customUrl || '',
    syncedAt: nowIso,
    channelStats,
    videos,
    analytics,
    csvEnrichment: prevData.csvEnrichment || null,
    snapshots,
  };
  writeJsonAtomic(metricsPath, payload);
  writeAgentDigest();
  return payload;
}

// ---------------------------------------------------------------------------
// Per-Video Audience Retention Curve (YouTube Analytics API v2)
// ---------------------------------------------------------------------------
export async function getVideoRetention(accountId, videoId, { force = false } = {}) {
  const cachePath = path.join(METRICS_DIR, `${accountId}-retention.json`);
  const cache = readJson(cachePath, { version: 1, videos: {} });
  const existing = cache.videos?.[videoId];
  if (!force && existing && Date.now() - Date.parse(existing.fetchedAt || 0) < 12 * 3600_000) {
    return existing;
  }

  const metricsPath = path.join(METRICS_DIR, `${accountId}.json`);
  const metrics = readJson(metricsPath, null);
  const videoMeta = metrics?.videos?.find((v) => v.id === videoId);
  const durationSec = Number(videoMeta?.durationSeconds || 0);
  const startDate = videoMeta?.publishedAt
    ? videoMeta.publishedAt.slice(0, 10)
    : dateOffsetUtc(180);
  const endDate = dateOffsetUtc(0);

  const accessToken = await getValidAccessToken(accountId);
  const baseAnalytics = 'https://youtubeanalytics.googleapis.com/v2/reports';
  const url =
    `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
    `&dimensions=elapsedVideoTimeRatio&filters=video==${encodeURIComponent(videoId)}` +
    `&metrics=audienceWatchRatio,relativeRetentionPerformance&sort=elapsedVideoTimeRatio`;

  const resp = await ytFetch(url, accessToken);
  const points = (resp.rows || []).map((r) => ({
    ratio: Number(r[0] || 0),
    sec: durationSec > 0 ? Number((Number(r[0] || 0) * durationSec).toFixed(1)) : null,
    watchRatioPct: Number((Number(r[1] || 0) * 100).toFixed(1)),
    relativePerf: r[2] != null ? Number((Number(r[2]) * 100).toFixed(1)) : null,
  }));

  const diagnosis = diagnoseRetentionCurve(points, durationSec, accountId);

  const entry = {
    videoId,
    title: videoMeta?.title || videoId,
    durationSeconds: durationSec,
    fetchedAt: new Date().toISOString(),
    points,
    diagnosis,
  };
  cache.videos = cache.videos || {};
  cache.videos[videoId] = entry;
  writeJsonAtomic(cachePath, cache);
  return entry;
}

function diagnoseRetentionCurve(points, durationSec, channel) {
  if (!points || points.length < 5) {
    return {
      available: false,
      summary: 'Kurva retensi belum tersedia dari YouTube Analytics (biasanya butuh 48–72 jam atau jumlah views cukup).',
      hookHoldPct: null,
      midPct: null,
      endPct: null,
      biggestDrop: null,
    };
  }
  const isShorts = channel === 'daily-psychology' || (durationSec > 0 && durationSec <= 65);
  const findAtRatio = (target) => {
    let best = points[0];
    let diff = Math.abs(points[0].ratio - target);
    for (const p of points) {
      const d = Math.abs(p.ratio - target);
      if (d < diff) {
        best = p;
        diff = d;
      }
    }
    return best;
  };

  // Hook checkpoint: ~3s for Shorts (or ratio 0.12), ~30s for Long-Form (or ratio 0.05)
  const hookTargetRatio =
    durationSec > 0
      ? Math.min(0.25, Math.max(0.03, (isShorts ? 3 : 30) / durationSec))
      : isShorts
        ? 0.12
        : 0.05;
  const hookPt = findAtRatio(hookTargetRatio);
  const midPt = findAtRatio(0.5);
  const endPt = findAtRatio(0.95);

  // Find steepest drop across a 5-point (~5% duration) rolling window
  // Prefer drops where retention is <= 105% so Shorts replay decay (>100%) isn't misread as a weak hook
  const findSteepestDrop = (onlyBelowReplay) => {
    let maxDrop = 0;
    let from = points[0];
    let to = points[Math.min(5, points.length - 1)];
    const step = Math.min(5, Math.max(2, Math.floor(points.length / 20)));
    for (let i = 0; i < points.length - step; i++) {
      const a = points[i];
      const b = points[i + step];
      if (onlyBelowReplay && a.watchRatioPct > 105) continue;
      const drop = a.watchRatioPct - b.watchRatioPct;
      if (drop > maxDrop) {
        maxDrop = drop;
        from = a;
        to = b;
      }
    }
    return { maxDrop, from, to };
  };

  let bestDrop = findSteepestDrop(true);
  if (bestDrop.maxDrop <= 0) bestDrop = findSteepestDrop(false);
  const { maxDrop, from: dropFrom, to: dropTo } = bestDrop;

  let takeaway = '';
  const dropCenterRatio = (dropFrom.ratio + dropTo.ratio) / 2;
  if (isShorts) {
    if (hookPt.watchRatioPct >= 95 && midPt.watchRatioPct >= 75) {
      takeaway = `Hook sangat kuat dengan efek replay/loop (${hookPt.watchRatioPct.toFixed(0)}% di detik ke-3, ${midPt.watchRatioPct.toFixed(0)}% di tengah, ${endPt.watchRatioPct.toFixed(0)}% di akhir). Pertahankan struktur pembuka & seamless loop video ini sebagai template!`;
    } else if (hookPt.watchRatioPct < 65 || dropCenterRatio < 0.18) {
      takeaway = `Drop tajam di awal (${dropFrom.sec ?? '0'}s–${dropTo.sec ?? '3'}s, turun ${maxDrop.toFixed(1)}%). Perkuat pattern interrupt visual & klaim di 0–2 detik pertama.`;
    } else if (dropCenterRatio < 0.55) {
      takeaway = `Penonton mulai kabur di tengah (${dropFrom.sec ?? '?'}s–${dropTo.sec ?? '?'}s, turun ${maxDrop.toFixed(1)}%). Kemungkinan jawaban/payoff sudah ketebak terlalu cepat — tahan twist sampai paruh akhir.`;
    } else {
      takeaway = `Retensi awal cukup stabil (Hook ${hookPt.watchRatioPct.toFixed(0)}%, Tengah ${midPt.watchRatioPct.toFixed(0)}%). Drop terbesar terjadi di ${dropFrom.sec ?? '?'}s–${dropTo.sec ?? '?'}s (-${maxDrop.toFixed(1)}%) — rapatkan akhir video ke seamless loop.`;
    }
  } else {
    if (hookPt.watchRatioPct < 55 || dropCenterRatio < 0.1) {
      takeaway = `Cold Open kehilangan penonton terlalu cepat (di 30s tersisa ${hookPt.watchRatioPct.toFixed(0)}%). Padatkan hook pembuka dan segera tampilkan taruhan utama cerita.`;
    } else if (dropCenterRatio < 0.6) {
      takeaway = `Drop paling curam di sekitar ${formatSeconds(dropFrom.sec || 0)}–${formatSeconds(dropTo.sec || 0)} (-${maxDrop.toFixed(1)}%). Evaluasi pacing visual / panjang eksposisi di bab tersebut.`;
    } else {
      takeaway = `Alur cerita menahan penonton sangat baik sampai paruh akhir (Tengah ${midPt.watchRatioPct.toFixed(0)}%, Akhir ${endPt.watchRatioPct.toFixed(0)}%).`;
    }
  }

  return {
    available: true,
    summary: takeaway,
    hookCheckpointLabel: isShorts ? 'Detik ke-3' : 'Detik ke-30',
    hookHoldPct: hookPt.watchRatioPct,
    midPct: midPt.watchRatioPct,
    endPct: endPt.watchRatioPct,
    biggestDrop: {
      fromRatio: dropFrom.ratio,
      toRatio: dropTo.ratio,
      fromSec: dropFrom.sec,
      toSec: dropTo.sec,
      dropPct: Number(maxDrop.toFixed(1)),
    },
  };
}

// ---------------------------------------------------------------------------
// RFC-4180 CSV Parser & Pure-JS ZIP Extractor (Zero Dependencies)
// ---------------------------------------------------------------------------
export function parseCsvText(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return { headers: [], records: [] };
  const headers = rows[0].map((h) => h.trim());
  const records = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.every((cell) => !String(cell || '').trim())) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = r[j] ?? '';
    }
    records.push(obj);
  }
  return { headers, records };
}

export function extractFileFromZipBuffer(zipBuf, targetNameRegex = /table data\.csv$/i) {
  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('File ZIP tidak valid (EOCD tidak ditemukan).');

  const cdCount = zipBuf.readUInt16LE(eocdOffset + 10);
  let cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);

  for (let i = 0; i < cdCount; i++) {
    if (zipBuf.readUInt32LE(cdOffset) !== 0x02014b50) break;
    const compression = zipBuf.readUInt16LE(cdOffset + 10);
    const compSize = zipBuf.readUInt32LE(cdOffset + 20);
    const nameLen = zipBuf.readUInt16LE(cdOffset + 28);
    const extraLen = zipBuf.readUInt16LE(cdOffset + 30);
    const commentLen = zipBuf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(cdOffset + 42);
    const fileName = zipBuf.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');

    if (targetNameRegex.test(fileName)) {
      const lhNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
      const lhExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compData = zipBuf.subarray(dataStart, dataStart + compSize);
      if (compression === 0) return { fileName, text: compData.toString('utf8') };
      if (compression === 8) return { fileName, text: zlib.inflateRawSync(compData).toString('utf8') };
      throw new Error(`Metode kompresi ZIP tidak didukung (${compression}).`);
    }
    cdOffset += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error('File "Table data.csv" tidak ditemukan di dalam arsip ZIP YouTube Studio.');
}

function parseMetaPublishTime(raw) {
  // Expected: "11/29/2026 04:00" (MM/DD/YYYY HH:mm) or ISO
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) {
    const mm = Number(m[1]);
    const dd = Number(m[2]);
    const yyyy = Number(m[3]);
    const hh = Number(m[4] || 0);
    const min = Number(m[5] || 0);
    const dt = new Date(yyyy, mm - 1, dd, hh, min);
    const isoDate = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    return {
      iso: `${isoDate}T${String(hh).padStart(2, '0')}:${String(min).padStart(2, '0')}:00`,
      dateKey: isoDate,
      dayOfWeek: dt.getDay(),
    };
  }
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    const dt = new Date(parsed);
    return {
      iso: dt.toISOString(),
      dateKey: dt.toISOString().slice(0, 10),
      dayOfWeek: dt.getDay(),
    };
  }
  return { iso: '', dateKey: '', dayOfWeek: -1 };
}

function numVal(v) {
  if (v == null || v === '') return 0;
  const cleaned = String(v).replace(/,/g, '').replace(/%/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

// ---------------------------------------------------------------------------
// Import CSV / ZIP into .studio-data/metrics/<channel>.json
// ---------------------------------------------------------------------------
export function importReportBuffer(channel, buffer, fileName = 'upload.csv') {
  const isZip = /\.zip$/i.test(fileName) || (buffer[0] === 0x50 && buffer[1] === 0x4b);
  let csvText = '';
  let innerName = fileName;
  if (isZip) {
    const extracted = extractFileFromZipBuffer(buffer, /table data\.csv$/i);
    csvText = extracted.text;
    innerName = `${fileName} -> ${extracted.fileName}`;
  } else {
    csvText = buffer.toString('utf8');
  }

  const { headers, records } = parseCsvText(csvText);
  if (records.length === 0) {
    throw new Error('File CSV kosong atau tidak memiliki baris data.');
  }

  const lowerHeaders = headers.map((h) => h.toLowerCase());
  const isMetaCsv =
    lowerHeaders.some((h) => h.includes('id postingan') || h.includes('post id')) &&
    lowerHeaders.some((h) => h.includes('waktu penerbitan') || h.includes('publish time'));
  const isYtTableCsv =
    lowerHeaders.includes('content') &&
    lowerHeaders.some((h) => h.includes('video title') || h.includes('views'));

  if (channel === 'solo-builder' || (isMetaCsv && !isYtTableCsv)) {
    return importMetaCsvRecords(channel, records, innerName);
  }
  if (isYtTableCsv) {
    return importYouTubeCsvEnrichment(channel, records, innerName);
  }
  throw new Error(
    `Format CSV tidak dikenali (${headers.slice(0, 5).join(', ')}). Gunakan export Meta Insights CSV atau YouTube Studio Content ZIP / Table data.csv.`
  );
}

function importMetaCsvRecords(channel, records, sourceFile) {
  const pick = (r, keys) => {
    for (const k of keys) {
      if (r[k] !== undefined && r[k] !== '') return r[k];
    }
    return '';
  };

  const allPosts = records.map((r, idx) => {
    const id = String(pick(r, ['ID Postingan', 'Post ID']) || `post-${idx}`);
    const pageName = String(pick(r, ['Nama halaman', 'Page name']) || 'Dhana');
    const rawTitle = String(pick(r, ['Judul', 'Title', 'Description']) || '').trim();
    const firstLine = rawTitle.split(/\r?\n/).find((l) => l.trim()) || '(Tanpa caption)';
    const postType = String(pick(r, ['Jenis postingan', 'Post type']) || 'Reel').trim();
    const durationSeconds = Math.round(numVal(pick(r, ['Durasi (detik)', 'Duration (sec)'])));
    const pub = parseMetaPublishTime(pick(r, ['Waktu penerbitan', 'Publish time']));
    const permalink = String(pick(r, ['Permalink']) || '');
    const views = Math.round(numVal(pick(r, ['Tayangan', 'Views', 'Plays'])));
    const reach = Math.round(numVal(pick(r, ['Pemirsa', 'Reach', 'Viewers'])));
    const impressions = Math.round(numVal(pick(r, ['Impresi', 'Impressions'])));
    const avdSec = Number(numVal(pick(r, ['Detik dilihat rata-rata', 'Average seconds viewed'])).toFixed(2));
    const totalSecondsViewed = Number(numVal(pick(r, ['Detik dilihat', 'Seconds viewed'])).toFixed(1));
    const interactions = Math.round(numVal(pick(r, ['Interaksi', 'Engagement', 'Interactions'])));
    const reactions = Math.round(numVal(pick(r, ['Tanggapan', 'Reactions', 'Likes'])));
    const comments = Math.round(numVal(pick(r, ['Komentar', 'Comments'])));
    const shares = Math.round(numVal(pick(r, ['Frekuensi dibagikan', 'Shares'])));
    const saves = Math.round(numVal(pick(r, ['Penyimpanan', 'Saves'])));

    return {
      id,
      pageName,
      title: firstLine.slice(0, 140),
      fullCaption: rawTitle,
      postType,
      isReel: /reel|video/i.test(postType) || durationSeconds > 0,
      durationSeconds,
      durationLabel: formatSeconds(durationSeconds),
      publishedAt: pub.iso,
      dateKey: pub.dateKey,
      dayOfWeek: pub.dayOfWeek,
      permalink,
      views,
      reach,
      impressions,
      avdSec,
      retentionPct: durationSeconds > 0 && avdSec > 0 ? Number(((avdSec / durationSeconds) * 100).toFixed(1)) : 0,
      totalSecondsViewed,
      interactions,
      likes: reactions,
      comments,
      shares,
      saves,
    };
  });

  // Sort newest first
  allPosts.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

  const reels = allPosts.filter((p) => p.isReel);
  const nonReelCount = allPosts.length - reels.length;
  const pageName = reels[0]?.pageName || allPosts[0]?.pageName || 'Dhana';

  // Build daily map & detect multi-upload cannibalization days
  const byDay = new Map();
  for (const r of reels) {
    if (!r.dateKey) continue;
    const cur = byDay.get(r.dateKey) || {
      day: r.dateKey,
      count: 0,
      views: 0,
      reach: 0,
      avdSum: 0,
      avdCount: 0,
      retSum: 0,
      retCount: 0,
      watchMinutes: 0,
    };
    cur.count += 1;
    cur.views += r.views;
    cur.reach += r.reach;
    cur.watchMinutes += r.totalSecondsViewed / 60;
    if (r.avdSec > 0) {
      cur.avdSum += r.avdSec;
      cur.avdCount += 1;
    }
    if (r.retentionPct > 0) {
      cur.retSum += r.retentionPct;
      cur.retCount += 1;
    }
    byDay.set(r.dateKey, cur);
  }

  const daily = Array.from(byDay.values())
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((d) => ({
      day: d.day,
      uploads: d.count,
      views: d.views,
      reach: d.reach,
      estimatedMinutesWatched: Number(d.watchMinutes.toFixed(1)),
      averageViewDurationSec: d.avdCount > 0 ? Number((d.avdSum / d.avdCount).toFixed(2)) : 0,
      averageViewPercentage: d.retCount > 0 ? Number((d.retSum / d.retCount).toFixed(1)) : 0,
      subscribersGained: 0,
    }));

  const multiUploadDates = new Set(daily.filter((d) => d.uploads >= 2).map((d) => d.day));
  for (const r of reels) {
    r.sameDayMultiUpload = multiUploadDates.has(r.dateKey);
  }

  const nowIso = new Date().toISOString();
  const payload = {
    accountId: channel,
    provider: 'csv_meta',
    channelTitle: `${pageName} (FB Reels)`,
    customUrl: 'Facebook Profile',
    syncedAt: nowIso,
    sourceFile,
    nonReelCount,
    channelStats: {
      totalViews: reels.reduce((s, r) => s + r.views, 0),
      totalReach: reels.reduce((s, r) => s + r.reach, 0),
      videoCount: reels.length,
      totalShares: reels.reduce((s, r) => s + r.shares, 0),
      totalSaves: reels.reduce((s, r) => s + r.saves, 0),
      totalInteractions: reels.reduce((s, r) => s + r.interactions, 0),
    },
    videos: reels,
    daily,
  };

  writeJsonAtomic(path.join(METRICS_DIR, `${channel}.json`), payload);
  writeAgentDigest();
  return {
    kind: 'meta_csv',
    sourceFile,
    importedVideos: reels.length,
    skippedNonReels: nonReelCount,
    syncedAt: nowIso,
  };
}

function importYouTubeCsvEnrichment(channel, records, sourceFile) {
  const metricsPath = path.join(METRICS_DIR, `${channel}.json`);
  const existing = readJson(metricsPath, {
    accountId: channel,
    videos: [],
    analytics: {},
    snapshots: [],
  });

  const byVideo = { ...(existing.csvEnrichment?.byVideo || {}) };
  let overallImpressions = 0;
  let overallCtrPct = 0;
  let matchedCount = 0;

  for (const r of records) {
    const contentId = String(r['Content'] || r['Konten'] || '').trim();
    const impressions = Math.round(
      numVal(r['Thumbnail impressions'] ?? r['Impressions'] ?? r['Tayangan'])
    );
    const ctrPct = Number(
      numVal(
        r['Thumbnail click-through rate (%)'] ??
          r['Impressions click-through rate (%)'] ??
          r['Rasio klik-tayang (CTR) tayangan (%)']
      ).toFixed(2)
    );
    const views = Math.round(numVal(r['Views'] ?? r['Penayangan']));
    const watchHours = Number(numVal(r['Watch time (hours)'] ?? r['Waktu tonton (jam)']).toFixed(2));
    const subs = Math.round(numVal(r['Subscribers'] ?? r['Subscriber']));

    if (/^total$/i.test(contentId)) {
      overallImpressions = impressions;
      overallCtrPct = ctrPct;
      continue;
    }
    if (!contentId) continue;

    byVideo[contentId] = {
      impressions,
      ctrPct,
      csvViews: views,
      csvWatchHours: watchHours,
      csvSubs: subs,
    };
    matchedCount++;
  }

  if (matchedCount === 0 && overallImpressions === 0) {
    throw new Error(
      `File "${sourceFile}" tidak berisi data video/impressions (kemungkinan export masih kosong karena video baru tayang).`
    );
  }

  existing.csvEnrichment = {
    sourceFile,
    importedAt: new Date().toISOString(),
    overallImpressions,
    overallCtrPct,
    videoCount: Object.keys(byVideo).length,
    byVideo,
  };

  writeJsonAtomic(metricsPath, existing);
  writeAgentDigest();
  return {
    kind: 'youtube_csv',
    sourceFile,
    importedVideos: matchedCount,
    overallImpressions,
    overallCtrPct,
    importedAt: existing.csvEnrichment.importedAt,
  };
}

// ---------------------------------------------------------------------------
// Auto-Scan reports/ Folder for Quick Import
// ---------------------------------------------------------------------------
export function scanReportsForChannel(channel) {
  if (!fs.existsSync(REPORTS_DIR)) return [];
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(csv|zip)$/i.test(entry.name)) {
        const st = fs.statSync(full);
        files.push({
          name: entry.name,
          relPath: path.relative(STUDIO_ROOT, full).replace(/\\/g, '/'),
          fullPath: full,
          size: st.size,
          mtimeMs: st.mtimeMs,
          mtimeIso: st.mtime.toISOString(),
          ext: path.extname(entry.name).toLowerCase(),
        });
      }
    }
  };
  walk(REPORTS_DIR);
  files.sort((a, b) => b.mtimeMs - a.mtimeMs);

  return files.filter((f) => {
    const n = f.name.toLowerCase();
    if (channel === 'solo-builder') {
      if (f.ext !== '.csv') return false;
      // Exclude Psikologi Harianmu FB CSV by peeking header/first 2KB if possible
      try {
        const head = fs.readFileSync(f.fullPath, 'utf8').slice(0, 2000);
        if (/Psikologi Harianmu/i.test(head)) return false;
        return /Dhana|ID Postingan|Post ID/i.test(head);
      } catch {
        return true;
      }
    }
    if (channel === 'daily-psychology') {
      return f.ext === '.zip' ? /psikologi|daily/i.test(n) : /table data|psikologi/i.test(n);
    }
    if (channel === 'reel-economy') {
      return f.ext === '.zip'
        ? /reel|economy|1929|trade|bank/i.test(n)
        : /table data|reel|economy/i.test(n);
    }
    return true;
  });
}

export function importReportFromDisk(channel, relOrFullPath = '') {
  const candidates = scanReportsForChannel(channel);
  let target = null;
  if (relOrFullPath) {
    const resolved = path.resolve(STUDIO_ROOT, relOrFullPath);
    if (!resolved.toLowerCase().startsWith(REPORTS_DIR.toLowerCase())) {
      throw new Error('Path laporan harus berada di dalam folder reports/.');
    }
    if (!fs.existsSync(resolved)) throw new Error('File laporan tidak ditemukan.');
    target = { fullPath: resolved, name: path.basename(resolved) };
  } else {
    target = candidates[0] || null;
  }
  if (!target) {
    throw new Error(`Tidak ditemukan file CSV/ZIP untuk channel '${channel}' di folder reports/.`);
  }
  const buf = fs.readFileSync(target.fullPath);
  return importReportBuffer(channel, buf, target.name);
}

// ---------------------------------------------------------------------------
// Actionable Production Dashboard & Diagnostic Rules Engine
// ---------------------------------------------------------------------------
function median(nums) {
  if (!nums.length) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildDurationBuckets(videos, ranges) {
  return ranges.map((r) => {
    const list = videos.filter((v) => v.durationSeconds >= r.min && v.durationSeconds <= r.max);
    const avgViews = list.length ? Math.round(list.reduce((s, v) => s + v.views, 0) / list.length) : 0;
    const withAvd = list.filter((v) => v.avdSec > 0);
    const avgAvdSec = withAvd.length
      ? Number((withAvd.reduce((s, v) => s + v.avdSec, 0) / withAvd.length).toFixed(1))
      : 0;
    const withRet = list.filter((v) => v.retentionPct > 0);
    const avgRetentionPct = withRet.length
      ? Number((withRet.reduce((s, v) => s + v.retentionPct, 0) / withRet.length).toFixed(1))
      : 0;
    const maxViews = list.length ? Math.max(...list.map((v) => v.views)) : 0;
    return {
      label: r.label,
      count: list.length,
      avgViews,
      avgAvdSec,
      avgRetentionPct,
      maxViews,
    };
  });
}

function buildWeekdayPerf(videos) {
  const buckets = Array.from({ length: 7 }, (_, i) => ({
    dayIndex: i,
    label: ID_DAYS_SHORT[i],
    count: 0,
    totalViews: 0,
    maxViews: 0,
  }));
  for (const v of videos) {
    let dow = v.dayOfWeek;
    if (dow == null || dow < 0) {
      if (v.publishedAt) {
        const dt = new Date(v.publishedAt);
        if (!Number.isNaN(dt.getTime())) dow = dt.getDay();
      }
    }
    if (dow >= 0 && dow <= 6) {
      buckets[dow].count += 1;
      buckets[dow].totalViews += v.views;
      if (v.views > buckets[dow].maxViews) buckets[dow].maxViews = v.views;
    }
  }
  // Order Mon..Sun
  const ordered = [1, 2, 3, 4, 5, 6, 0].map((idx) => {
    const b = buckets[idx];
    return {
      dayIndex: idx,
      label: b.label,
      isWeekend: idx === 0 || idx === 6,
      count: b.count,
      avgViews: b.count > 0 ? Math.round(b.totalViews / b.count) : 0,
      maxViews: b.maxViews,
    };
  });
  return ordered;
}

export function buildChannelDashboard(channel) {
  const metricsPath = path.join(METRICS_DIR, `${channel}.json`);
  let raw = readJson(metricsPath, null);
  const availableReports = scanReportsForChannel(channel);

  // Auto-bootstrap Solo Builder from newest CSV in reports/ if metrics file doesn't exist yet
  if (!raw && channel === 'solo-builder' && availableReports.length > 0) {
    try {
      importReportFromDisk('solo-builder', availableReports[0].relPath);
      raw = readJson(metricsPath, null);
    } catch {
      // leave raw null if parse fails
    }
  }

  const account = getAccountSummary(channel);
  const chCfg = getChannelConfig(channel);
  const mode = (chCfg ? chCfg.analyticsMode === 'csv' : channel === 'solo-builder') ? 'csv' : 'youtube';

  if (!raw) {
    return {
      channel,
      mode,
      hasData: false,
      account,
      syncedAt: null,
      availableReports,
      channelTitle: account.channelTitle || channel,
      customUrl: account.customUrl || '',
      kpis: [],
      killGate: null,
      actionBrief: [
        {
          severity: 'tip',
          category: 'Setup Awal',
          title:
            mode === 'youtube'
              ? 'Belum ada snapshot data YouTube tersimpan'
              : 'Belum ada file CSV Meta Insights yang diimpor',
          evidence:
            mode === 'youtube'
              ? 'Klik tombol "Sync YouTube" di pojok kanan atas untuk menarik metrik & retensi terbaru.'
              : 'Drop file CSV dari Meta Business Suite atau klik "Muat CSV Terbaru dari reports/".',
          actionForNextVideo: 'Tarik data terlebih dahulu agar rekomendasi perbaikan video berikutnya muncul otomatis.',
        },
      ],
      copyablePromptText: '',
      charts: {
        dailyTrend: [],
        durationBuckets: [],
        weekdayPerf: [],
        trafficSources: [],
        deviceTypes: [],
        countries: [],
      },
      videos: [],
      topWinners: [],
      bottomEvaluations: [],
      csvEnrichment: null,
    };
  }

  if (mode === 'csv') {
    return buildSoloBuilderDashboard(channel, raw, account, availableReports);
  }
  return buildYouTubeDashboard(channel, raw, account, availableReports);
}

function buildYouTubeDashboard(channel, raw, account, availableReports) {
  const isDailyPsych = channel === 'daily-psychology';
  const isReelEcon = channel === 'reel-economy';
  const stats = raw.channelStats || {};
  const analytics = raw.analytics || {};
  const totals = analytics.totals || {};
  const byVideo = analytics.byVideo || {};
  const csvEnrich = raw.csvEnrichment || null;
  const csvByVideo = csvEnrich?.byVideo || {};

  // Previous snapshot (second-to-last if >= 2 snapshots)
  const snaps = Array.isArray(raw.snapshots) ? raw.snapshots : [];
  const prevSnap = snaps.length >= 2 ? snaps[snaps.length - 2] : null;
  const dSubs = prevSnap ? (stats.subscribers || 0) - (prevSnap.channelStats?.subscribers || 0) : null;
  const dTotalViews = prevSnap ? (stats.totalViews || 0) - (prevSnap.channelStats?.totalViews || 0) : null;

  const nowMs = Date.now();
  const retentionCache = readJson(path.join(METRICS_DIR, `${channel}-retention.json`), { videos: {} });

  const videos = (raw.videos || []).map((v) => {
    const a = byVideo[v.id] || null;
    const c = csvByVideo[v.id] || null;
    const prevV = prevSnap?.videos?.[v.id] || null;
    const ageHours = v.publishedAt ? (nowMs - Date.parse(v.publishedAt)) / 3600_000 : 999;
    const avdSec = a ? Number(a.averageViewDurationSec || 0) : 0;
    const retentionPct = a ? Number(a.averageViewPercentage || 0) : 0;
    const shares = a ? Number(a.shares || 0) : 0;
    const subsGained = a ? Number(a.subscribersGained || 0) : 0;
    const watchMinutes = a ? Number(a.estimatedMinutesWatched || 0) : 0;
    const engagementRate = v.views > 0 ? Number((((v.likes + v.comments + shares) / v.views) * 100).toFixed(2)) : 0;

    const statusTags = [];
    if (ageHours < 72) statusTags.push('BARU (<72J)');
    if (isDailyPsych) {
      if (v.views >= 1500) statusTags.push('WINNER');
      if (retentionPct > 0 && retentionPct >= 70) statusTags.push('RETENSI KUAT');
      else if (avdSec > 0 && avdSec < 10) statusTags.push('DROP CEPAT');
      if (v.durationSeconds >= 28) statusTags.push('DURASI PANJANG');
      if (ageHours >= 72 && v.views < 400) statusTags.push('HOOK LEMAH');
    } else if (isReelEcon) {
      if (retentionPct >= 40) statusTags.push('RETENSI KUAT');
      if (c && c.ctrPct > 0 && c.ctrPct < 3) statusTags.push('CTR RENDAH');
      if (c && c.ctrPct >= 5) statusTags.push('CTR KUAT');
    }

    return {
      id: v.id,
      title: v.title,
      publishedAt: v.publishedAt,
      ageHours: Math.round(ageHours),
      privacyStatus: v.privacyStatus,
      durationSeconds: v.durationSeconds,
      durationLabel: v.durationLabel,
      views: v.views,
      deltaViews: prevV ? v.views - prevV.views : null,
      likes: v.likes,
      comments: v.comments,
      shares,
      saves: 0,
      subsGained,
      watchMinutes,
      avdSec: Number(avdSec.toFixed(1)),
      retentionPct: Number(retentionPct.toFixed(1)),
      impressions: c?.impressions ?? null,
      ctrPct: c?.ctrPct ?? null,
      engagementRate,
      permalink: `https://www.youtube.com/watch?v=${v.id}`,
      studioUrl: `https://studio.youtube.com/video/${v.id}/analytics/tab-overview`,
      hasRetentionCache: Boolean(retentionCache.videos?.[v.id]?.points?.length),
      statusTags,
    };
  });

  // Recent batch analysis (last 14 videos for Shorts, all for Long-Form)
  const recentVideos = isDailyPsych ? videos.slice(0, 14) : videos;
  const recentWithAvd = recentVideos.filter((v) => v.avdSec > 0);
  const avgAvdRecent = recentWithAvd.length
    ? Number((recentWithAvd.reduce((s, v) => s + v.avdSec, 0) / recentWithAvd.length).toFixed(1))
    : Number((totals.averageViewDurationSec || 0).toFixed(1));
  const avgRetRecent = recentWithAvd.length
    ? Number((recentWithAvd.reduce((s, v) => s + v.retentionPct, 0) / recentWithAvd.length).toFixed(1))
    : Number((totals.averageViewPercentage || 0).toFixed(1));
  const maxViewsAll = videos.length ? Math.max(...videos.map((v) => v.views)) : 0;
  const medViewsRecent = Math.round(median(recentVideos.map((v) => v.views)));

  const totalTrafficViews = (analytics.trafficSources || []).reduce((s, t) => s + t.views, 0);
  const trafficSources = (analytics.trafficSources || []).map((t) => ({
    source: t.source,
    label: TRAFFIC_LABELS[t.source] || t.source,
    views: t.views,
    watchMinutes: t.estimatedMinutesWatched,
    pct: totalTrafficViews > 0 ? Number(((t.views / totalTrafficViews) * 100).toFixed(1)) : 0,
  }));

  const totalDeviceViews = (analytics.deviceTypes || []).reduce((s, d) => s + d.views, 0);
  const deviceTypes = (analytics.deviceTypes || []).map((d) => ({
    device: d.device,
    label: DEVICE_LABELS[d.device] || d.device,
    views: d.views,
    pct: totalDeviceViews > 0 ? Number(((d.views / totalDeviceViews) * 100).toFixed(1)) : 0,
    avdSec: Number((d.averageViewDurationSec || 0).toFixed(1)),
    retentionPct: Number((d.averageViewPercentage || 0).toFixed(1)),
  }));

  const totalCountryViews = (analytics.countries || []).reduce((s, c) => s + c.views, 0);
  const countries = (analytics.countries || []).map((c) => ({
    code: c.code,
    views: c.views,
    pct: totalCountryViews > 0 ? Number(((c.views / totalCountryViews) * 100).toFixed(1)) : 0,
    avdSec: Number((c.averageViewDurationSec || 0).toFixed(1)),
    retentionPct: Number((c.averageViewPercentage || 0).toFixed(1)),
    isTier1: TIER1_COUNTRIES.has(c.code),
  }));

  const durationBuckets = isDailyPsych
    ? buildDurationBuckets(videos, [
        { label: '≤ 20 dtk', min: 1, max: 20 },
        { label: '21–24 dtk', min: 21, max: 24 },
        { label: '25–28 dtk', min: 25, max: 28 },
        { label: '≥ 29 dtk', min: 29, max: 180 },
      ])
    : buildDurationBuckets(videos, [
        { label: '< 8 mnt', min: 1, max: 479 },
        { label: '8–14 mnt', min: 480, max: 840 },
        { label: '14–20 mnt', min: 841, max: 1200 },
        { label: '> 20 mnt', min: 1201, max: 99999 },
      ]);

  const weekdayPerf = buildWeekdayPerf(videos);

  // KPIs
  const watchHours = Number(((totals.estimatedMinutesWatched || 0) / 60).toFixed(1));
  const netSubsRange = (totals.subscribersGained || 0) - (totals.subscribersLost || 0);
  // For Shorts, YouTube Analytics API's averageViewDuration reflects engaged views; effective sec/start = watchMin*60/views
  const effectiveSecPerStart =
    totals.views > 0 && totals.estimatedMinutesWatched > 0
      ? Number(((totals.estimatedMinutesWatched * 60) / totals.views).toFixed(1))
      : 0;
  const kpis = [
    {
      id: 'views',
      label: `Views (${analytics.range?.days || 28}h / Total)`,
      value: (totals.views || stats.totalViews || 0).toLocaleString('id-ID'),
      sub: `Total channel: ${(stats.totalViews || 0).toLocaleString('id-ID')}${dTotalViews ? ` (${dTotalViews > 0 ? '+' : ''}${dTotalViews})` : ''}`,
      tone: 'neutral',
    },
    {
      id: 'retention',
      label: isDailyPsych ? 'AVD Engaged / Efektif (Shorts)' : 'AVD & Retensi Rata-rata',
      value: `${formatSeconds(avgAvdRecent)} (${avgRetRecent.toFixed(1)}%)`,
      sub: isDailyPsych
        ? effectiveSecPerStart > 0
          ? `Efektif/start (incl. swipe): ${effectiveSecPerStart}s • Target ≥ 15s`
          : 'Target Sprint: ≥ 0:15 (≥ 70%)'
        : 'Target Long-Form: ≥ 40%',
      tone: isDailyPsych
        ? (effectiveSecPerStart > 0 ? effectiveSecPerStart : avgAvdRecent) >= 15
          ? 'good'
          : (effectiveSecPerStart > 0 ? effectiveSecPerStart : avgAvdRecent) >= 10.5
            ? 'warn'
            : 'bad'
        : avgRetRecent >= 40
          ? 'good'
          : avgRetRecent >= 25
            ? 'warn'
            : 'bad',
    },
    {
      id: 'subs',
      label: 'Subscribers',
      value: (stats.subscribers || 0).toLocaleString('id-ID'),
      sub: `${netSubsRange >= 0 ? '+' : ''}${netSubsRange} dalam ${analytics.range?.days || 28}h${dSubs ? ` • Δ ${dSubs > 0 ? '+' : ''}${dSubs}` : ''}`,
      tone: netSubsRange > 0 ? 'good' : 'neutral',
    },
    {
      id: 'watch',
      label: 'Watch Time & Engagement',
      value: `${watchHours} jam`,
      sub: `${(totals.likes || 0).toLocaleString('id-ID')} likes • ${(totals.shares || 0).toLocaleString('id-ID')} shares`,
      tone: 'neutral',
    },
  ];

  if (csvEnrich && (csvEnrich.overallImpressions > 0 || csvEnrich.overallCtrPct > 0)) {
    kpis.push({
      id: 'ctr',
      label: 'CTR & Impressions (CSV YT)',
      value: `${csvEnrich.overallCtrPct}%`,
      sub: `${csvEnrich.overallImpressions.toLocaleString('id-ID')} tayangan`,
      tone: csvEnrich.overallCtrPct >= 4.5 ? 'good' : csvEnrich.overallCtrPct >= 2.5 ? 'warn' : 'bad',
    });
  }

  // Kill Gate + Actionable Insights
  const actionBrief = [];
  let killGate = null;

  if (isDailyPsych) {
    const metricAvdForGate = effectiveSecPerStart > 0 ? effectiveSecPerStart : avgAvdRecent;
    const avdProgress = Math.min(100, Math.round((metricAvdForGate / 15) * 100));
    const peakProgress = Math.min(100, Math.round((maxViewsAll / 10000) * 100));
    killGate = {
      title: 'Sprint Retensi & Kill Gate (14 Des 2026)',
      status: metricAvdForGate >= 15 || maxViewsAll >= 10000 ? 'ON TRACK' : 'PERLU PERBAIKAN HOOK & SWIPE-AWAY',
      targets: [
        {
          label: 'Watch Efektif ≥ 15 dtk (incl. swipe-away)',
          current: `${metricAvdForGate} dtk (Engaged ${avgAvdRecent}s / ${avgRetRecent}%)`,
          pct: avdProgress,
        },
        { label: 'Minimal 1 Video Tembus 10.000 Views', current: `Rekor ${maxViewsAll.toLocaleString('id-ID')} views`, pct: peakProgress },
      ],
    };

    if (metricAvdForGate > 0 && metricAvdForGate < 15) {
      actionBrief.push({
        severity: 'critical',
        category: 'Hook 0–2 Detik & Swipe-Away',
        title: `Watch efektif baru ${metricAvdForGate} detik/start (Engaged AVD ${avgAvdRecent}s / ${avgRetRecent}%)`,
        evidence: `Penonton yang bertahan sudah menonton ${avgRetRecent}%, tapi masih banyak yang swipe-away di 0–2 detik pertama (median views tertahan di ${medViewsRecent.toLocaleString('id-ID')}).`,
        actionForNextVideo:
          'Buka detik 0.00 dengan tes fisik instan / klaim ekstrem (pattern interrupt), pakai Shot 1 paling tajam/unik (Google Flow jika stok terasa generik), percepat cut 1,5–2 dtk, dan tahan twist sampai detik 14–19.',
      });
    } else if (metricAvdForGate >= 15) {
      actionBrief.push({
        severity: 'win',
        category: 'Retensi Kuat',
        title: `Target Retensi tercapai! Watch efektif ${metricAvdForGate} detik (${avgRetRecent}%)`,
        evidence: 'Struktur 4 beat + pacing visual terbaru sudah efektif menahan penonton hingga akhir.',
        actionForNextVideo: 'Pertahankan formula hook & pacing ini, lalu uji variasi topik dengan rasa penasaran lebih universal agar tembus 10K+ views.',
      });
    }

    // Sweet-spot duration finding
    const populatedBuckets = durationBuckets.filter((b) => b.count >= 2);
    if (populatedBuckets.length >= 2) {
      const bestBucket = [...populatedBuckets].sort((a, b) => b.avgViews - a.avgViews)[0];
      const worstBucket = [...populatedBuckets].sort((a, b) => a.avgViews - b.avgViews)[0];
      actionBrief.push({
        severity: 'win',
        category: 'Durasi Optimal',
        title: `Zona emas durasi ada di ${bestBucket.label} (avg ${bestBucket.avgViews.toLocaleString('id-ID')} views)`,
        evidence: `Dibanding durasi ${worstBucket.label} (avg ${worstBucket.avgViews.toLocaleString('id-ID')} views), video di kisaran ${bestBucket.label} tampil lebih stabil.`,
        actionForNextVideo: `Kunci naskah episode berikutnya di kisaran 40–50 kata agar durasi akhir jatuh tepat di ${bestBucket.label}.`,
      });
    }

    // Top winner pattern
    const topV = [...videos].sort((a, b) => b.views - a.views)[0];
    if (topV) {
      actionBrief.push({
        severity: 'tip',
        category: 'Pola Video Terlaris',
        title: `Tiru pola hook video teratas: "${topV.title.slice(0, 62)}${topV.title.length > 62 ? '...' : ''}"`,
        evidence: `${topV.views.toLocaleString('id-ID')} views • durasi ${topV.durationLabel}${topV.avdSec ? ` • AVD ${topV.avdSec}s (${topV.retentionPct}%)` : ''}.`,
        actionForNextVideo:
          'Klik video ini di tabel bawah untuk melihat kurva retensi detik-per-detik, lalu tiru gaya judul + premis fisiknya di episode berikutnya.',
      });
    }

    if (!csvEnrich) {
      actionBrief.push({
        severity: 'warning',
        category: 'Data Pelengkap (Hybrid)',
        title: 'CTR & Impressions belum terisi (tidak diekspos YouTube API)',
        evidence: 'YouTube Analytics API tidak menyediakan data CTR/Impressions secara resmi.',
        actionForNextVideo:
          'Opsional: klik "Import CSV/ZIP" (atau muat ZIP dari reports/) untuk melengkapi CTR thumbnail di tabel video.',
      });
    }
  } else if (isReelEcon) {
    const tvDev = deviceTypes.find((d) => d.device === 'TV');
    const tier1Views = countries.filter((c) => c.isTier1).reduce((s, c) => s + c.views, 0);
    const tier1Pct = totalCountryViews > 0 ? Number(((tier1Views / totalCountryViews) * 100).toFixed(1)) : null;
    const ctrVal = csvEnrich?.overallCtrPct || 0;

    killGate = {
      title: 'Evaluasi Organik & Kill Gate (25 Des 2026)',
      status: ctrVal >= 4 && avgRetRecent >= 40 ? 'ON TRACK' : 'TAHAP OBSERVASI & OPTIMASI KEMASAN',
      targets: [
        { label: 'CTR Organik ≥ 4.0%', current: ctrVal > 0 ? `${ctrVal}%` : 'Import ZIP YT Studio', pct: Math.min(100, Math.round((ctrVal / 4) * 100)) },
        { label: 'Retensi Long-Form ≥ 40%', current: `${avgRetRecent}% (${formatSeconds(avgAvdRecent)})`, pct: Math.min(100, Math.round((avgRetRecent / 40) * 100)) },
        { label: 'Audiens Tier-1 (US/UK/CA/AU) ≥ 60%', current: tier1Pct != null ? `${tier1Pct}%` : 'Menunggu data negara', pct: tier1Pct != null ? Math.min(100, Math.round((tier1Pct / 60) * 100)) : 0 },
      ],
    };

    if (ctrVal > 0 && ctrVal < 4) {
      actionBrief.push({
        severity: 'critical',
        category: 'CTR & Kemasan (Thumbnail + Judul)',
        title: `CTR masih ${ctrVal}% (target ≥ 4–5%) — kemasan belum cukup memicu klik`,
        evidence: `Dari ${(csvEnrich?.overallImpressions || 0).toLocaleString('id-ID')} tayangan, baru ${ctrVal}% yang mengeklik meskipun penonton yang masuk bertahan cukup lama.`,
        actionForNextVideo:
          'Perbesar kontras visual Thumbnail 16:9 (maks 2–4 kata tegas) dan tajamkan konflik/angka pada judul agar langsung mencolok di samping video kompetitor.',
      });
    } else if (!csvEnrich) {
      actionBrief.push({
        severity: 'warning',
        category: 'CTR Belum Masuk',
        title: 'Import ZIP YouTube Studio untuk pantau CTR Suggested vs Browse',
        evidence: 'YouTube API tidak mengirim angka Impressions & CTR — padahal CTR adalah penentu utama distribusi Long-Form.',
        actionForNextVideo: 'Klik "Muat dari reports/" atau drop file ZIP export YouTube Studio di halaman ini.',
      });
    }

    if (tvDev && tvDev.pct >= 15) {
      actionBrief.push({
        severity: 'win',
        category: 'Performa Layar TV',
        title: `Penonton Smart TV menyumbang ${tvDev.pct}% views (AVD ${formatSeconds(tvDev.avdSec)} / ${tvDev.retentionPct}%)`,
        evidence: 'Dokumenter ekonomi Anda sangat cocok dinikmati di layar besar ruang keluarga.',
        actionForNextVideo:
          'Di episode berikutnya, pastikan ukuran font grafik, peta, dan teks editorial minimal besar & kontras tinggi agar tajam dibaca dari jarak sofa.',
      });
    }

    if (tier1Pct != null) {
      actionBrief.push({
        severity: tier1Pct >= 60 ? 'win' : 'warning',
        category: 'Kualitas Audiens (Tier-1)',
        title:
          tier1Pct >= 60
            ? `Profil audiens sehat: ${tier1Pct}% berasal dari negara Tier-1`
            : `Proporsi audiens Tier-1 baru ${tier1Pct}% — jaga kemurnian sinyal organik`,
        evidence: `Top negara: ${countries.slice(0, 4).map((c) => `${c.code} (${c.pct}%)`).join(', ') || 'belum tersedia'}.`,
        actionForNextVideo:
          'Pertahankan aturan 100% organik bersih: jangan tonton/like dari akun sendiri dan jangan share link ke grup Indonesia agar algoritma fokus ke penonton US/UK.',
      });
    }

    if (videos.length > 0 && videos[0].ageHours < 96) {
      actionBrief.push({
        severity: 'tip',
        category: 'Delay Resmi Analytics',
        title: `Episode terbaru baru berumur ${videos[0].ageHours} jam — data retensi & kurva masih berjalan`,
        evidence: 'YouTube Analytics API punya delay resmi 24–72 jam untuk metrik mendalam per video.',
        actionForNextVideo: 'Amati performa organik 5–7 hari sambil menguji kemasan judul/thumbnail, lalu terapkan perbaikan isi/pacing di Episode berikutnya.',
      });
    }
  }

  const topWinners = [...videos].sort((a, b) => b.views - a.views).slice(0, 3);
  const eligibleBottom = videos.filter((v) => v.ageHours >= 72);
  const bottomEvaluations = (eligibleBottom.length >= 3 ? eligibleBottom : videos)
    .slice()
    .sort((a, b) => a.views - b.views)
    .slice(0, 3);

  const copyablePromptText = buildCopyableBrief(channel, raw.channelTitle, kpis, actionBrief, topWinners);

  return {
    channel,
    mode: 'youtube',
    hasData: true,
    account,
    channelTitle: raw.channelTitle || account.channelTitle || channel,
    customUrl: raw.customUrl || account.customUrl || '',
    syncedAt: raw.syncedAt,
    rangeDays: analytics.range?.days || 28,
    analyticsError: analytics.error || null,
    availableReports,
    csvEnrichment: csvEnrich
      ? {
          sourceFile: csvEnrich.sourceFile,
          importedAt: csvEnrich.importedAt,
          overallImpressions: csvEnrich.overallImpressions,
          overallCtrPct: csvEnrich.overallCtrPct,
          videoCount: csvEnrich.videoCount,
        }
      : null,
    kpis,
    killGate,
    actionBrief,
    copyablePromptText,
    charts: {
      dailyTrend: (analytics.daily || []).map((d) => ({
        day: d.day,
        views: d.views,
        avdSec: Number((d.averageViewDurationSec || 0).toFixed(1)),
        retentionPct: Number((d.averageViewPercentage || 0).toFixed(1)),
        watchMinutes: Number((d.estimatedMinutesWatched || 0).toFixed(1)),
        subs: d.subscribersGained || 0,
      })),
      durationBuckets,
      weekdayPerf,
      trafficSources,
      deviceTypes,
      countries,
    },
    videos,
    topWinners,
    bottomEvaluations,
  };
}

function buildSoloBuilderDashboard(channel, raw, account, availableReports) {
  const videos = (raw.videos || []).map((v) => {
    const engagementRate = v.views > 0 ? Number((((v.interactions || 0) / v.views) * 100).toFixed(2)) : 0;
    const statusTags = [];
    if (v.views >= 2000) statusTags.push('WINNER');
    else if (v.views < 250) statusTags.push('LOW REACH');
    if (v.durationSeconds >= 33) statusTags.push('TERLALU PANJANG');
    if (v.avdSec > 0 && v.avdSec < 5) statusTags.push('HOOK LEMAH');
    if (v.sameDayMultiUpload) statusTags.push('2x/HARI');
    if (v.shares > 0) statusTags.push('ADA SHARE');

    return {
      ...v,
      deltaViews: null,
      subsGained: 0,
      watchMinutes: Number(((v.totalSecondsViewed || 0) / 60).toFixed(1)),
      ctrPct: null,
      engagementRate,
      studioUrl: v.permalink,
      hasRetentionCache: false,
      statusTags,
    };
  });

  const totalViews = videos.reduce((s, v) => s + v.views, 0);
  const avgViews = videos.length ? Math.round(totalViews / videos.length) : 0;
  const medViews = Math.round(median(videos.map((v) => v.views)));
  const maxViews = videos.length ? Math.max(...videos.map((v) => v.views)) : 0;

  const withAvd = videos.filter((v) => v.avdSec > 0);
  const avgAvd = withAvd.length
    ? Number((withAvd.reduce((s, v) => s + v.avdSec, 0) / withAvd.length).toFixed(2))
    : 0;
  const recent10 = videos.slice(0, 10);
  const recentWithAvd = recent10.filter((v) => v.avdSec > 0);
  const recentAvgAvd = recentWithAvd.length
    ? Number((recentWithAvd.reduce((s, v) => s + v.avdSec, 0) / recentWithAvd.length).toFixed(2))
    : avgAvd;
  const totalShares = videos.reduce((s, v) => s + (v.shares || 0), 0);
  const totalSaves = videos.reduce((s, v) => s + (v.saves || 0), 0);
  const totalInteractions = videos.reduce((s, v) => s + (v.interactions || 0), 0);

  const durationBuckets = buildDurationBuckets(videos, [
    { label: '≤ 20 dtk', min: 1, max: 20 },
    { label: '21–28 dtk', min: 21, max: 28 },
    { label: '29–35 dtk', min: 29, max: 35 },
    { label: '≥ 36 dtk', min: 36, max: 300 },
  ]);
  const weekdayPerf = buildWeekdayPerf(videos);

  const multiUploadVids = videos.filter((v) => v.sameDayMultiUpload);
  const singleUploadVids = videos.filter((v) => !v.sameDayMultiUpload);
  const avgMulti = multiUploadVids.length
    ? Math.round(multiUploadVids.reduce((s, v) => s + v.views, 0) / multiUploadVids.length)
    : 0;
  const avgSingle = singleUploadVids.length
    ? Math.round(singleUploadVids.reduce((s, v) => s + v.views, 0) / singleUploadVids.length)
    : 0;

  const kpis = [
    {
      id: 'views',
      label: `Total Views (${videos.length} Reels)`,
      value: totalViews.toLocaleString('id-ID'),
      sub: `Avg ${avgViews.toLocaleString('id-ID')} • Median ${medViews.toLocaleString('id-ID')} • Max ${maxViews.toLocaleString('id-ID')}`,
      tone: 'neutral',
    },
    {
      id: 'avd',
      label: 'AVD Terbaru (10 Reels)',
      value: `${recentAvgAvd} detik`,
      sub: `Keseluruhan: ${avgAvd} dtk • Target: ≥ 6–8 dtk`,
      tone: recentAvgAvd >= 6 ? 'good' : recentAvgAvd >= 4.5 ? 'warn' : 'bad',
    },
    {
      id: 'shares',
      label: 'Shares & Saves (Pemicu Viral)',
      value: `${totalShares} share • ${totalSaves} save`,
      sub: `Total interaksi: ${totalInteractions.toLocaleString('id-ID')}`,
      tone: totalShares > 0 ? 'good' : 'bad',
    },
    {
      id: 'cadence',
      label: 'Disiplin 1×/Hari',
      value: multiUploadVids.length === 0 ? '100% Rapi' : `${multiUploadVids.length} reel dobel/hari`,
      sub:
        multiUploadVids.length > 0
          ? `1×/hari avg ${avgSingle.toLocaleString('id-ID')} vs ≥2×/hari avg ${avgMulti.toLocaleString('id-ID')}`
          : 'Tidak ada kanibalisasi distribusi',
      tone: multiUploadVids.length === 0 ? 'good' : 'warn',
    },
  ];

  const killGate = {
    title: 'Uji Perbaikan 14 Hari & Kill Gate (14 Des 2026)',
    status: recentAvgAvd >= 6 && maxViews >= 3000 ? 'MEMULIH' : 'FOKUS UPGRADE B-ROLL 0–3 DETIK & SHARE',
    targets: [
      { label: 'AVD Kembali ≥ 6.0 detik', current: `${recentAvgAvd} detik`, pct: Math.min(100, Math.round((recentAvgAvd / 6) * 100)) },
      { label: 'Tembus ≥ 3.000 Views / Reel', current: `Rekor ${maxViews.toLocaleString('id-ID')} views`, pct: Math.min(100, Math.round((maxViews / 3000) * 100)) },
      { label: 'Ada Share Organik (Minimal ≥ 5)', current: `${totalShares} share`, pct: Math.min(100, Math.round((totalShares / 5) * 100)) },
    ],
  };

  const actionBrief = [];

  if (recentAvgAvd > 0 && recentAvgAvd < 6) {
    actionBrief.push({
      severity: 'critical',
      category: 'Face-Hook 0–3 Detik',
      title: `AVD 10 reel terakhir baru ${recentAvgAvd} detik — penonton berhenti sebelum demo muncul`,
      evidence: `Target sehat Solo Builder adalah ≥ 6–8 detik agar demo HTML sempat terlihat penuh.`,
      actionForNextVideo:
        'Rekam ulang stok B-roll wajah/meja kerja 0–3 detik yang ekspresif & tajam (tunjukkan langsung rasa sakit admin/bos), lalu langsung potong ke demo HTML di detik 3.0.',
    });
  }

  const sweet = durationBuckets.find((b) => b.label === '21–28 dtk');
  const longB = durationBuckets.find((b) => b.label === '≥ 36 dtk');
  if (sweet && sweet.count > 0) {
    actionBrief.push({
      severity: 'win',
      category: 'Disiplin Durasi',
      title: `Zona emas 21–28 detik mencetak rata-rata ${sweet.avgViews.toLocaleString('id-ID')} views (max ${sweet.maxViews.toLocaleString('id-ID')})`,
      evidence:
        longB && longB.count > 0
          ? `Bandingkan dengan video ≥36 detik (${longB.count} reel) yang rata-ratanya hanya ${longB.avgViews.toLocaleString('id-ID')} views.`
          : `Dari ${sweet.count} reel di durasi 21–28 detik, performanya paling konsisten.`,
      actionForNextVideo: 'Kunci total durasi episode berikutnya ketat di 21–26 detik. Jangan melar di atas 30 detik.',
    });
  }

  if (multiUploadVids.length > 0 && avgMulti < avgSingle) {
    actionBrief.push({
      severity: 'warning',
      category: 'Anti-Kanibalisasi Jadwal',
      title: `Upload ≥2× dalam 1 hari menurunkan rata-rata views (${avgMulti.toLocaleString('id-ID')} vs ${avgSingle.toLocaleString('id-ID')})`,
      evidence: `Terdeteksi ${multiUploadVids.length} reel di-upload di tanggal yang sama dengan reel lain.`,
      actionForNextVideo: 'Patuhi keras aturan maksimal 1× upload per hari (hari kerja 19:00 WIB).',
    });
  }

  const weekendDays = weekdayPerf.filter((d) => d.isWeekend && d.count > 0);
  const weekdayDays = weekdayPerf.filter((d) => !d.isWeekend && d.count > 0);
  if (weekendDays.length > 0 && weekdayDays.length > 0) {
    const wkndAvg = Math.round(weekendDays.reduce((s, d) => s + d.avgViews, 0) / weekendDays.length);
    const wkdyAvg = Math.round(weekdayDays.reduce((s, d) => s + d.avgViews, 0) / weekdayDays.length);
    const bestDay = [...weekdayPerf].filter((d) => d.count > 0).sort((a, b) => b.avgViews - a.avgViews)[0];
    actionBrief.push({
      severity: 'tip',
      category: 'Slot Emas Hari Tayang',
      title: `Hari terbaik: ${bestDay.label} (avg ${bestDay.avgViews.toLocaleString('id-ID')} views${wkndAvg > wkdyAvg ? ` • Weekend ${wkndAvg.toLocaleString('id-ID')} vs Weekday ${wkdyAvg.toLocaleString('id-ID')}` : ''})`,
      evidence: `Total ${videos.length} reel teranalisis dari CSV Meta Insights (${raw.sourceFile || 'reports/'}).`,
      actionForNextVideo: `Cadangkan topik paling "wow" secara visual (bot WA, slip gaji, surat jalan, approval bos) untuk slot ${bestDay.label} & akhir pekan.`,
    });
  }

  if (totalShares === 0) {
    actionBrief.push({
      severity: 'warning',
      category: 'Pemicu Share & Side Income',
      title: 'Share masih 0 — tambahkan kalimat pemicu kirim ke admin/bos',
      evidence: 'Tanpa share, distribusi Reels cenderung mentok di lingkaran pertemanan awal.',
      actionForNextVideo:
        'Wajib selipkan 1 kalimat penutup ("Kirim ke admin/bos yang masih lembur rekap ini!") + Pinned Comment jasa setup UMKM.',
    });
  }

  const topWinners = [...videos].sort((a, b) => b.views - a.views).slice(0, 3);
  const bottomEvaluations = [...videos].sort((a, b) => a.views - b.views).slice(0, 3);
  const copyablePromptText = buildCopyableBrief(channel, raw.channelTitle, kpis, actionBrief, topWinners);

  return {
    channel,
    mode: 'csv',
    hasData: true,
    account,
    channelTitle: raw.channelTitle || 'Dhana (FB Reels)',
    customUrl: raw.sourceFile || 'CSV Meta Insights',
    syncedAt: raw.syncedAt,
    rangeDays: 90,
    analyticsError: null,
    availableReports,
    csvEnrichment: {
      sourceFile: raw.sourceFile,
      importedAt: raw.syncedAt,
      videoCount: videos.length,
      nonReelCount: raw.nonReelCount || 0,
    },
    kpis,
    killGate,
    actionBrief,
    copyablePromptText,
    charts: {
      dailyTrend: (raw.daily || []).slice(-30).map((d) => ({
        day: d.day,
        views: d.views,
        avdSec: d.averageViewDurationSec,
        retentionPct: d.averageViewPercentage,
        watchMinutes: d.estimatedMinutesWatched,
        subs: 0,
        uploads: d.uploads,
      })),
      durationBuckets,
      weekdayPerf,
      trafficSources: [],
      deviceTypes: [],
      countries: [],
    },
    videos,
    topWinners,
    bottomEvaluations,
  };
}

function buildCopyableBrief(channel, title, kpis, actionBrief, topWinners) {
  const lines = [
    `=== ANALYTICS BRIEF PRODUKSI: ${title} (${channel}) ===`,
    `Tanggal: ${new Date().toLocaleDateString('id-ID')}`,
    '',
    'RINGKASAN METRIK:',
    ...kpis.map((k) => `- ${k.label}: ${k.value} (${k.sub})`),
    '',
    'ARAH PERBAIKAN UNTUK VIDEO BERIKUTNYA:',
    ...actionBrief.map((a, i) => `${i + 1}. [${a.category}] ${a.title}\n   -> Aksi: ${a.actionForNextVideo}`),
    '',
    'TOP 3 VIDEO TERBAIK (POLA UNTUK DITIRU):',
    ...topWinners.map(
      (v, i) =>
        `${i + 1}. "${v.title}" — ${v.views.toLocaleString('id-ID')} views | Dur ${v.durationLabel}${v.avdSec ? ` | AVD ${v.avdSec}s` : ''}`
    ),
  ];
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Summary for Welcome Page (ChannelLauncher cards)
// ---------------------------------------------------------------------------
export function getAllChannelsAnalyticsSummary() {
  const channels = getChannelsList().map((c) => c.id);
  const summary = {};
  for (const ch of channels) {
    const d = buildChannelDashboard(ch);
    summary[ch] = {
      hasData: d.hasData,
      mode: d.mode,
      syncedAt: d.syncedAt,
      connected: d.account?.connected || false,
      hasUploadScope: d.account?.hasUploadScope || false,
      videoCount: d.videos?.length || 0,
      headlineKpi: d.kpis?.[0] ? `${d.kpis[0].value}` : null,
      retentionKpi: d.kpis?.[1] ? `${d.kpis[1].value}` : null,
      topAlert: d.actionBrief?.find((a) => a.severity === 'critical')?.title || d.actionBrief?.[0]?.title || null,
    };
  }
  return summary;
}

// ---------------------------------------------------------------------------
// Auto-Generate .studio-data/agent-digest.md (AI-Readable Performance Context)
// ---------------------------------------------------------------------------
export function writeAgentDigest() {
  try {
    ensureDataDirs();
    const channels = getChannelsList().map((c) => c.id);
    const sections = [
      `# PRO Shorts Studio — Agent Analytics Digest`,
      `> Auto-generated: ${new Date().toISOString()}`,
      `> Baca file ini sebelum brainstorm topik/hook/skrip episode baru.`,
      '',
    ];
    for (const ch of channels) {
      const d = buildChannelDashboard(ch);
      sections.push(`## ${d.channelTitle || ch} (\`${ch}\`)`);
      if (!d.hasData) {
        sections.push(`- Belum ada data tersimpan.\n`);
        continue;
      }
      sections.push(`- Synced: ${d.syncedAt}`);
      for (const k of d.kpis) {
        sections.push(`- **${k.label}:** ${k.value} *(${k.sub})*`);
      }
      if (d.actionBrief?.length) {
        sections.push(`- **Perbaikan Episode Berikutnya:**`);
        for (const a of d.actionBrief.slice(0, 4)) {
          sections.push(`  - [${a.severity.toUpperCase()} / ${a.category}] ${a.title} — Aksi: ${a.actionForNextVideo}`);
        }
      }
      if (d.topWinners?.length) {
        sections.push(`- **Top 3 Winners:**`);
        for (const v of d.topWinners) {
          sections.push(`  - "${v.title}" (${v.views} views, ${v.durationLabel}, AVD ${v.avdSec || 0}s)`);
        }
      }
      sections.push('');
    }
    const tmpPath = `${DIGEST_FILE}.tmp.${process.pid}.${Date.now()}`;
    fs.writeFileSync(tmpPath, sections.join('\n'), 'utf8');
    fs.renameSync(tmpPath, DIGEST_FILE);
  } catch {
    // non-fatal
  }
}
