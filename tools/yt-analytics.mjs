#!/usr/bin/env node
/**
 * PRO Shorts Studio — Local YouTube OAuth 2.0 & Analytics Connector
 *
 * 100% lokal, JSON murni (atomic write di .studio-data/), niche-agnostic.
 * Menggabungkan:
 *  - YouTube Data API v3 (near real-time: views, likes, comments, subs + delta snapshot)
 *  - YouTube Analytics API (evaluasi mendalam: watch time, AVD, retention %, traffic source; delay 24-72 jam)
 *
 * Penggunaan:
 *   node tools/yt-analytics.mjs auth --account reel-economy
 *   node tools/yt-analytics.mjs sync --account reel-economy [--days 28]
 *   node tools/yt-analytics.mjs status
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(STUDIO_ROOT, '.studio-data');
const METRICS_DIR = path.join(DATA_DIR, 'metrics');
const CLIENT_FILE = path.join(DATA_DIR, 'youtube-oauth-client.json');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
];

// ---------------------------------------------------------------------------
// Helpers: Atomic JSON Store
// ---------------------------------------------------------------------------
function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(METRICS_DIR, { recursive: true });
}

function readJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJsonAtomic(filePath, data) {
  ensureDirs();
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function loadOAuthClient() {
  if (!fs.existsSync(CLIENT_FILE)) {
    throw new Error(
      `File OAuth client tidak ditemukan di:\n  ${CLIENT_FILE}\n` +
        `Download JSON dari Google Cloud Console -> Clients lalu simpan di path tersebut.`
    );
  }
  const raw = readJson(CLIENT_FILE);
  const cfg = raw.web || raw.installed;
  if (!cfg || !cfg.client_id || !cfg.client_secret) {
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

function loadAccounts() {
  return readJson(ACCOUNTS_FILE, { version: 1, accounts: {} });
}

function saveAccounts(store) {
  writeJsonAtomic(ACCOUNTS_FILE, store);
}

// ---------------------------------------------------------------------------
// Helpers: Formatting & Browser
// ---------------------------------------------------------------------------
function openInBrowser(url) {
  try {
    if (process.platform === 'win32') {
      const safe = url.replace(/'/g, "''");
      const child = spawn('powershell', ['-NoProfile', '-Command', `Start-Process '${safe}'`], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // Fallback: user can open URL printed in terminal
  }
}

function parseIsoDuration(iso = '') {
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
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

function formatSeconds(sec) {
  const n = Math.round(Number(sec || 0));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatNum(n) {
  return Number(n || 0).toLocaleString('id-ID');
}

function formatDelta(n) {
  const v = Number(n || 0);
  if (v === 0) return '0';
  return v > 0 ? `+${formatNum(v)}` : formatNum(v);
}

function formatElapsed(ms) {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${Math.max(1, mins)} menit lalu`;
  const hrs = (mins / 60).toFixed(1);
  return `${hrs} jam lalu`;
}

function dateOffsetUtc(daysAgo) {
  const d = new Date(Date.now() - daysAgo * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// OAuth Token Exchange & Refresh
// ---------------------------------------------------------------------------
async function exchangeCodeForTokens(client, code) {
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

async function refreshAccessToken(client, refreshToken) {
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
      `Gagal refresh token (${res.status}): ${json.error_description || json.error}\n` +
        `Jalankan ulang perintah 'auth' untuk login kembali.`
    );
  }
  return json;
}

async function getValidAccessToken(accountId) {
  const client = loadOAuthClient();
  const store = loadAccounts();
  const acc = store.accounts[accountId];
  if (!acc || acc.provider !== 'youtube_api') {
    throw new Error(
      `Akun '${accountId}' belum terhubung.\nJalankan dulu: node tools/yt-analytics.mjs auth --account ${accountId}`
    );
  }

  const now = Date.now();
  if (acc.tokens?.access_token && acc.tokens.expires_at && acc.tokens.expires_at > now + 60_000) {
    return acc.tokens.access_token;
  }

  if (!acc.tokens?.refresh_token) {
    throw new Error(
      `Akun '${accountId}' tidak memiliki refresh_token. Jalankan ulang: node tools/yt-analytics.mjs auth --account ${accountId}`
    );
  }

  const refreshed = await refreshAccessToken(client, acc.tokens.refresh_token);
  acc.tokens.access_token = refreshed.access_token;
  acc.tokens.expires_at = now + Number(refreshed.expires_in || 3600) * 1000;
  if (refreshed.refresh_token) {
    acc.tokens.refresh_token = refreshed.refresh_token;
  }
  acc.updatedAt = new Date().toISOString();
  saveAccounts(store);
  return acc.tokens.access_token;
}

async function ytFetch(url, accessToken) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  const json = await res.json();
  if (!res.ok) {
    const msg = json?.error?.message || JSON.stringify(json);
    const err = new Error(`YouTube API error (${res.status}): ${msg}`);
    err.status = res.status;
    err.details = json;
    throw err;
  }
  return json;
}

// ---------------------------------------------------------------------------
// Command: AUTH
// ---------------------------------------------------------------------------
async function cmdAuth(accountId) {
  const client = loadOAuthClient();
  const redirect = new URL(client.redirectUri);
  const port = Number(redirect.port || 4321);
  const callbackPath = redirect.pathname;
  const state = crypto.randomBytes(16).toString('hex');

  const authParams = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent select_account',
    state,
  });
  const authUrl = `${client.authUri}?${authParams.toString()}`;

  console.log(`\n=== OAuth Login YouTube (${accountId}) ===`);
  console.log(`Menunggu callback di ${client.redirectUri} ...`);
  console.log(`\nJika browser tidak terbuka otomatis, buka link ini:\n${authUrl}\n`);
  console.log(`Tips:`);
  console.log(`  1. Pilih akun Google / Brand Account untuk channel '${accountId}'.`);
  console.log(`  2. Jika muncul layar "Google hasn't verified this app", klik Advanced -> Go to app (unsafe).`);
  console.log(`  3. Centang SEMUA kotak izin (Analytics, Upload & Kelola Video) lalu klik Continue.\n`);

  await new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url, `http://localhost:${port}`);
        if (reqUrl.pathname !== callbackPath) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }

        const error = reqUrl.searchParams.get('error');
        const returnedState = reqUrl.searchParams.get('state');
        const code = reqUrl.searchParams.get('code');

        if (error) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(`<h2>Login dibatalkan / gagal</h2><p>Error: ${error}</p><p>Silakan tutup tab ini.</p>`);
          server.close();
          reject(new Error(`OAuth ditolak oleh Google: ${error}`));
          return;
        }

        if (!code || returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(`<h2>State/Code tidak valid</h2><p>Silakan coba lagi dari terminal.</p>`);
          server.close();
          reject(new Error('OAuth state mismatch atau code kosong.'));
          return;
        }

        const tokenData = await exchangeCodeForTokens(client, code);
        const accessToken = tokenData.access_token;

        // Verifikasi channel yang dipilih
        const chData = await ytFetch(
          'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true',
          accessToken
        );
        const channel = chData.items?.[0];
        if (!channel) {
          throw new Error(
            'Akun Google ini tidak memiliki channel YouTube aktif. Pastikan Anda memilih Brand Account / channel yang tepat.'
          );
        }

        const store = loadAccounts();
        const existingRefresh = store.accounts[accountId]?.tokens?.refresh_token;
        const grantedScopes = tokenData.scope
          ? String(tokenData.scope).trim().split(/\s+/).filter(Boolean)
          : SCOPES;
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
          connectedAt: store.accounts[accountId]?.connectedAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        saveAccounts(store);

        const title = channel.snippet?.title || accountId;
        const subs = formatNum(channel.statistics?.subscriberCount || 0);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html>
<html><body style="font-family:system-ui,sans-serif;max-width:520px;margin:60px auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:12px;">
  <h2 style="color:#4ade80;margin-top:0;">Berhasil Terhubung!</h2>
  <p>Akun lokal: <strong>${accountId}</strong></p>
  <p>Channel YouTube: <strong>${title}</strong> (${channel.snippet?.customUrl || channel.id})</p>
  <p>Subscribers: <strong>${subs}</strong></p>
  <p style="color:#94a3b8;font-size:14px;">Token tersimpan aman di <code>.studio-data/accounts.json</code>. Anda bisa menutup tab ini sekarang.</p>
</body></html>`);

        console.log(`BERHASIL! Terhubung ke channel: ${title} (${channel.id})`);
        console.log(`Refresh token tersimpan: ${Boolean(store.accounts[accountId].tokens.refresh_token)}`);
        console.log(`Data disimpan di: ${ACCOUNTS_FILE}\n`);
        server.close();
        resolve();
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<h2>Terjadi Error</h2><pre>${err.message}</pre>`);
        server.close();
        reject(err);
      }
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        reject(
          new Error(
            `Port ${port} sedang dipakai (kemungkinan studio/server.mjs sedang jalan).\n` +
              `Matikan server Studio sebentar selama proses login OAuth (5 detik), lalu jalankan ulang perintah ini.`
          )
        );
      } else {
        reject(err);
      }
    });

    server.listen(port, '127.0.0.1', () => {
      openInBrowser(authUrl);
    });
  });
}

// ---------------------------------------------------------------------------
// Command: SYNC (Data API v3 Near Real-Time + Analytics API)
// ---------------------------------------------------------------------------
async function cmdSync(accountId, days = 28) {
  const accessToken = await getValidAccessToken(accountId);
  const store = loadAccounts();
  const acc = store.accounts[accountId];

  // 1. YouTube Data API v3 — Channel & Latest Videos (Near Real-Time)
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

  // 2. YouTube Analytics API — Deep Metrics (Delay 24-72 jam)
  const startDate = dateOffsetUtc(days);
  const endDate = dateOffsetUtc(0);
  const analytics = {
    range: { startDate, endDate, days },
    totals: null,
    daily: [],
    byVideo: {},
    trafficSources: [],
    error: null,
  };

  try {
    const baseAnalytics = 'https://youtubeanalytics.googleapis.com/v2/reports';
    const [totalsRes, dailyRes, byVideoRes, trafficRes] = await Promise.all([
      ytFetch(
        `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
          `&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost,likes,comments,shares`,
        accessToken
      ),
      ytFetch(
        `${baseAnalytics}?ids=channel==MINE&startDate=${dateOffsetUtc(Math.min(days, 14))}&endDate=${endDate}` +
          `&dimensions=day&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained&sort=day`,
        accessToken
      ),
      ytFetch(
        `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
          `&dimensions=video&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,shares&sort=-views&maxResults=25`,
        accessToken
      ),
      ytFetch(
        `${baseAnalytics}?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}` +
          `&dimensions=insightTrafficSourceType&metrics=views,estimatedMinutesWatched&sort=-views`,
        accessToken
      ),
    ]);

    if (totalsRes.rows?.[0]) {
      const r = totalsRes.rows[0];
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
    }

    analytics.daily = (dailyRes.rows || []).map((r) => ({
      day: r[0],
      views: Number(r[1] || 0),
      estimatedMinutesWatched: Number(r[2] || 0),
      averageViewDurationSec: Number(r[3] || 0),
      averageViewPercentage: Number(r[4] || 0),
      subscribersGained: Number(r[5] || 0),
    }));

    for (const r of byVideoRes.rows || []) {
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

    analytics.trafficSources = (trafficRes.rows || []).map((r) => ({
      source: r[0],
      views: Number(r[1] || 0),
      estimatedMinutesWatched: Number(r[2] || 0),
    }));
  } catch (err) {
    analytics.error = err.message;
  }

  // 3. Load previous snapshot untuk hitung delta "semi-realtime"
  const metricsPath = path.join(METRICS_DIR, `${accountId}.json`);
  const prevData = readJson(metricsPath, { snapshots: [] });
  const prevSnap = prevData.snapshots?.at(-1) || null;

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
    snapshots,
  };
  writeJsonAtomic(metricsPath, payload);

  // 4. Cetak Ringkasan Rapi ke Terminal
  console.log(`\n==================================================================`);
  console.log(` YOUTUBE PERFORMANCE — ${payload.channelTitle} (${payload.customUrl || payload.channelId})`);
  console.log(` Synced: ${new Date(nowIso).toLocaleString('id-ID')}`);
  console.log(`==================================================================`);

  console.log(`\n[1] NEAR REAL-TIME (YouTube Data API v3)`);
  const elapsedLabel = prevSnap
    ? ` (delta sejak ${formatElapsed(Date.now() - Date.parse(prevSnap.timestamp))})`
    : ' (snapshot pertama — jalankan lagi nanti untuk melihat pertumbuhan!)';
  const dSubs = prevSnap ? channelStats.subscribers - prevSnap.channelStats.subscribers : null;
  const dViews = prevSnap ? channelStats.totalViews - prevSnap.channelStats.totalViews : null;

  console.log(
    `  Subscribers : ${formatNum(channelStats.subscribers)}` +
      (dSubs !== null ? `  [${formatDelta(dSubs)}]` : '')
  );
  console.log(
    `  Total Views : ${formatNum(channelStats.totalViews)}` +
      (dViews !== null ? `  [${formatDelta(dViews)}]` : '') +
      elapsedLabel
  );
  console.log(`  Total Video : ${formatNum(channelStats.videoCount)}`);

  if (videos.length === 0) {
    console.log(`\n  Belum ada video di playlist uploads.`);
  } else {
    console.log(`\n  Video Terbaru (${Math.min(videos.length, 15)} dari ${videos.length}):`);
    for (const v of videos.slice(0, 15)) {
      const prevV = prevSnap?.videos?.[v.id];
      const dv = prevV ? ` (${formatDelta(v.views - prevV.views)})` : '';
      const a = analytics.byVideo[v.id];
      const avdStr = a
        ? ` | AVD ${formatSeconds(a.averageViewDurationSec)} (${a.averageViewPercentage.toFixed(1)}%)`
        : '';
      const statusTag = v.privacyStatus !== 'public' ? `[${v.privacyStatus.toUpperCase()}] ` : '';
      const shortTitle = v.title.length > 56 ? v.title.slice(0, 53) + '...' : v.title;
      console.log(`  - ${statusTag}${shortTitle}`);
      console.log(
        `    ${v.publishedAt.slice(0, 10)} | Dur ${v.durationLabel} | Views ${formatNum(v.views)}${dv}` +
          ` | Likes ${formatNum(v.likes)} | Komen ${formatNum(v.comments)}${avdStr}`
      );
    }
  }

  console.log(`\n[2] ANALYTICS MENDALAM (${startDate} s/d ${endDate} — delay resmi Google 24-72 jam)`);
  if (analytics.error) {
    console.log(`  [!] YouTube Analytics API error: ${analytics.error}`);
  } else if (!analytics.totals) {
    console.log(`  Belum ada data final dari YouTube Analytics API pada rentang ini.`);
  } else {
    const t = analytics.totals;
    const watchHours = (t.estimatedMinutesWatched / 60).toFixed(1);
    const netSubs = t.subscribersGained - t.subscribersLost;
    console.log(`  Views (final)     : ${formatNum(t.views)}`);
    console.log(`  Watch Time        : ${formatNum(t.estimatedMinutesWatched)} menit (${watchHours} jam)`);
    console.log(
      `  Avg View Duration : ${formatSeconds(t.averageViewDurationSec)} (${t.averageViewPercentage.toFixed(1)}% retention)`
    );
    console.log(
      `  Subscribers       : +${formatNum(t.subscribersGained)} / -${formatNum(t.subscribersLost)} (Net ${formatDelta(netSubs)})`
    );
    console.log(
      `  Engagement        : ${formatNum(t.likes)} likes | ${formatNum(t.comments)} komen | ${formatNum(t.shares)} shares`
    );

    if (analytics.trafficSources.length > 0) {
      console.log(`\n  Top Traffic Sources:`);
      for (const s of analytics.trafficSources.slice(0, 6)) {
        const pct = t.views > 0 ? ((s.views / t.views) * 100).toFixed(1) : '0.0';
        console.log(`    - ${s.source.padEnd(28)} : ${formatNum(s.views)} views (${pct}%)`);
      }
    }

    if (analytics.daily.length > 0) {
      console.log(`\n  Tren Harian Terakhir (data final tersedia):`);
      for (const d of analytics.daily.slice(-7)) {
        console.log(
          `    ${d.day} | Views ${String(formatNum(d.views)).padStart(7)} | Watch ${String(
            formatNum(d.estimatedMinutesWatched)
          ).padStart(6)}m | AVD ${formatSeconds(d.averageViewDurationSec)} (${d.averageViewPercentage.toFixed(
            1
          )}%) | Subs +${d.subscribersGained}`
        );
      }
    }
  }

  console.log(`\nSnapshot tersimpan di: ${metricsPath}\n`);
}

// ---------------------------------------------------------------------------
// Command: STATUS
// ---------------------------------------------------------------------------
function cmdStatus() {
  const store = loadAccounts();
  const entries = Object.values(store.accounts || {});
  console.log(`\n=== Akun Terhubung (.studio-data/accounts.json) ===`);
  if (entries.length === 0) {
    console.log('Belum ada akun terhubung.');
    console.log('Jalankan: node tools/yt-analytics.mjs auth --account reel-economy\n');
    return;
  }
  for (const a of entries) {
    console.log(
      `- ${a.id} | ${a.channelTitle} (${a.customUrl || a.channelId}) | refresh_token: ${
        a.tokens?.refresh_token ? 'OK' : 'MISSING'
      } | updated: ${a.updatedAt}`
    );
  }
  console.log('');
}

// ---------------------------------------------------------------------------
// CLI Arg Parser
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const cmd = argv[2] || 'help';
  const flags = {};
  for (let i = 3; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
      flags[key] = val;
    }
  }
  return { cmd, flags };
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv);
  const accountId = String(flags.account || 'reel-economy');
  const days = Number(flags.days || 28);

  if (cmd === 'auth') {
    await cmdAuth(accountId);
  } else if (cmd === 'sync') {
    await cmdSync(accountId, days);
  } else if (cmd === 'status') {
    cmdStatus();
  } else {
    console.log(`
PRO Shorts Studio — YouTube OAuth & Analytics CLI
Perintah:
  node tools/yt-analytics.mjs auth --account <nama-channel>
  node tools/yt-analytics.mjs sync --account <nama-channel> [--days 28]
  node tools/yt-analytics.mjs status
`);
  }
}

main().catch((err) => {
  console.error(`\n[ERROR] ${err.message}\n`);
  process.exit(1);
});
