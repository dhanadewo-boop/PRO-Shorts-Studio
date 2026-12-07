import fs from 'node:fs';
import path from 'node:path';
import { getChannelConfig } from '../../engine/studio-settings.mjs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import {
  STUDIO_ROOT,
  DATA_DIR,
  readJson,
  writeJsonAtomic,
  getAccountSummary,
  getValidAccessToken,
} from './analytics-service.mjs';

export const PUBLISH_LOG_FILE = path.join(DATA_DIR, 'publish-log.json');
export const PUBLISH_PREFS_FILE = path.join(DATA_DIR, 'youtube-publish-prefs.json');
const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB (multiple of 256 KB required by Google Resumable Upload)
const MAX_THUMB_BYTES = 1.95 * 1024 * 1024; // YouTube hard limit is 2 MB
const PLAYLIST_CACHE_TTL_MS = 60_000;
const playlistCache = new Map();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Publish Preferences Store (.studio-data/youtube-publish-prefs.json)
// ---------------------------------------------------------------------------
export function loadPublishPrefs() {
  return readJson(PUBLISH_PREFS_FILE, { version: 1, defaultPlaylistByChannel: {} });
}

export function getChannelDefaultPlaylist(channel) {
  const prefs = loadPublishPrefs();
  return String(prefs?.defaultPlaylistByChannel?.[channel] || '');
}

export function saveChannelDefaultPlaylist(channel, playlistId) {
  const prefs = loadPublishPrefs();
  const map = { ...(prefs?.defaultPlaylistByChannel || {}) };
  if (playlistId === null || playlistId === undefined) {
    delete map[channel];
  } else {
    // Empty string '' means user explicitly chose "(Tanpa Playlist)"
    map[channel] = String(playlistId);
  }
  const next = { version: 1, defaultPlaylistByChannel: map, updatedAt: new Date().toISOString() };
  writeJsonAtomic(PUBLISH_PREFS_FILE, next);
  return next;
}

export async function listYouTubePlaylists(channel, { forceRefresh = false } = {}) {
  const prefs = loadPublishPrefs();
  const hasSavedPref = Object.prototype.hasOwnProperty.call(
    prefs?.defaultPlaylistByChannel || {},
    channel
  );
  const savedPlaylistId = hasSavedPref ? String(prefs.defaultPlaylistByChannel[channel] || '') : null;

  const account = getAccountSummary(channel);
  if (!account.connected) {
    return { playlists: [], defaultPlaylistId: savedPlaylistId || '', error: '' };
  }

  const cached = playlistCache.get(channel);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < PLAYLIST_CACHE_TTL_MS) {
    const resolvedDefault =
      savedPlaylistId !== null ? savedPlaylistId : (cached.playlists[0]?.id || '');
    return { playlists: cached.playlists, defaultPlaylistId: resolvedDefault, error: '' };
  }

  try {
    const accessToken = await getValidAccessToken(channel);
    const res = await fetch(
      'https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return {
        playlists: cached?.playlists || [],
        defaultPlaylistId: savedPlaylistId !== null ? savedPlaylistId : (cached?.playlists?.[0]?.id || ''),
        error: `Gagal memuat playlist (${res.status}): ${txt.slice(0, 140)}`,
      };
    }
    const data = await res.json();
    const playlists = (data.items || []).map((p) => ({
      id: p.id,
      title: p.snippet?.title || p.id,
      itemCount: Number(p.contentDetails?.itemCount || 0),
    }));
    playlistCache.set(channel, { playlists, fetchedAt: Date.now() });
    const resolvedDefault = savedPlaylistId !== null ? savedPlaylistId : (playlists[0]?.id || '');
    return { playlists, defaultPlaylistId: resolvedDefault, error: '' };
  } catch (err) {
    return {
      playlists: cached?.playlists || [],
      defaultPlaylistId: savedPlaylistId !== null ? savedPlaylistId : (cached?.playlists?.[0]?.id || ''),
      error: err.message || String(err),
    };
  }
}

async function waitForVideoProcessing({
  accessToken,
  videoId,
  totalBytes,
  onProgress,
  timeoutMs = 90_000,
  pollIntervalMs = 3_000,
}) {
  const started = Date.now();
  let lastStatus = 'unknown';

  while (Date.now() - started < timeoutMs) {
    const waitedSec = Math.round((Date.now() - started) / 1000);
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=processingDetails&id=${encodeURIComponent(videoId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.ok) {
        const data = await res.json();
        const pd = data.items?.[0]?.processingDetails;
        lastStatus = pd?.processingStatus || 'processing';
        if (lastStatus === 'succeeded') {
          onProgress({
            stage: 'processing',
            pct: 94,
            uploadedBytes: totalBytes,
            totalBytes,
            message: 'Video selesai diproses YouTube, mengunci thumbnail kustom...',
          });
          // Give YouTube Shorts transcoder 2s to finalize its auto-generated frame before overriding
          await sleep(2_000);
          return { status: 'succeeded', waitedSec: waitedSec + 2 };
        }
        if (lastStatus === 'failed' || lastStatus === 'terminated') {
          return { status: lastStatus, waitedSec };
        }
      }
    } catch {
      // transient network hiccup — keep polling until timeout
    }

    const pct = Math.min(93, 91 + Math.floor(waitedSec / 15));
    onProgress({
      stage: 'processing',
      pct,
      uploadedBytes: totalBytes,
      totalBytes,
      message: `Menunggu YouTube memproses video Shorts (${waitedSec}s) agar thumbnail tidak tertimpa...`,
    });
    await sleep(pollIntervalMs);
  }

  return { status: lastStatus, waitedSec: Math.round((Date.now() - started) / 1000), timedOut: true };
}

async function setThumbnailWithRetry({ accessToken, videoId, prep }) {
  let lastErrMsg = '';
  for (let attempt = 1; attempt <= 2; attempt++) {
    const thumbRes = await fetch(
      `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': prep.contentType,
          'Content-Length': String(prep.buffer.length),
        },
        body: prep.buffer,
      }
    );
    if (thumbRes.ok) {
      return { ok: true, attempt };
    }
    const errJson = await thumbRes.json().catch(() => ({}));
    lastErrMsg = errJson?.error?.message || `HTTP ${thumbRes.status}`;
    if (attempt < 2) {
      await sleep(3_000);
    }
  }
  return { ok: false, error: lastErrMsg };
}

async function addVideoToPlaylist({ accessToken, playlistId, videoId }) {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/playlistItems?part=snippet',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({
        snippet: {
          playlistId,
          resourceId: {
            kind: 'youtube#video',
            videoId,
          },
        },
      }),
    }
  );
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = errJson?.error?.message || `HTTP ${res.status}`;
    return { ok: false, error: msg };
  }
  const data = await res.json().catch(() => ({}));
  return { ok: true, itemId: data?.id || '' };
}

// ---------------------------------------------------------------------------
// Publish Log Store (.studio-data/publish-log.json)
// ---------------------------------------------------------------------------
export function loadPublishLog() {
  return readJson(PUBLISH_LOG_FILE, { version: 1, uploads: [] });
}

export function appendPublishLog(entry) {
  const store = loadPublishLog();
  store.uploads = [entry, ...(store.uploads || [])].slice(0, 300);
  writeJsonAtomic(PUBLISH_LOG_FILE, store);
  return entry;
}

export function getEpisodePublishHistory(channel, slug) {
  const store = loadPublishLog();
  return (store.uploads || []).filter((u) => u.channel === channel && u.slug === slug);
}

// ---------------------------------------------------------------------------
// Scan Uploadable Video & Thumbnail Assets for an Episode
// ---------------------------------------------------------------------------
function scoreVideoFile(name) {
  const n = name.toLowerCase();
  if (n.includes('youtube')) return 100;
  if (n.includes('final_withbgm')) return 95;
  if (n.includes('final')) return 85;
  if (n.includes('master')) return 80;
  if (n.includes('clean')) return 50;
  if (n.includes('assembled_raw') || n.includes('cold-open') || n.includes('preview')) return 20;
  return 40;
}

function scoreThumbFile(name) {
  const n = name.toLowerCase();
  if (n.includes('thumbnail_custom')) return 110;
  if (n.includes('16x9_main')) return 100;
  if (n.includes('9x16') && n.includes('thumb')) return 95;
  if (n.includes('main')) return 90;
  if (n.includes('thumb')) return 80;
  return 60;
}

export function listUploadableAssets(epDir) {
  const videos = [];
  const thumbnails = [];
  const searchDirs = [
    { dir: path.join(epDir, 'output'), relPrefix: 'output/' },
    { dir: epDir, relPrefix: '' },
  ];

  const seen = new Set();
  for (const { dir, relPrefix } of searchDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (entry.name.startsWith('_')) continue;
      const fullPath = path.join(dir, entry.name);
      const key = fullPath.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const ext = path.extname(entry.name).toLowerCase();
      const stat = fs.statSync(fullPath);

      if ((ext === '.mp4' || ext === '.mov') && stat.size > 10_000) {
        videos.push({
          name: entry.name,
          label: `${relPrefix}${entry.name}`,
          path: fullPath,
          sizeBytes: stat.size,
          sizeMB: Number((stat.size / (1024 * 1024)).toFixed(1)),
          mtimeMs: stat.mtimeMs,
          score: scoreVideoFile(entry.name),
        });
      } else if (
        (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp') &&
        !/^(qa_|contact_)/i.test(entry.name)
      ) {
        thumbnails.push({
          name: entry.name,
          label: `${relPrefix}${entry.name}`,
          path: fullPath,
          sizeBytes: stat.size,
          sizeKB: Math.round(stat.size / 1024),
          mtimeMs: stat.mtimeMs,
          score: scoreThumbFile(entry.name),
        });
      }
    }
  }

  videos.sort((a, b) => b.score - a.score || b.mtimeMs - a.mtimeMs);
  thumbnails.sort((a, b) => b.score - a.score || b.mtimeMs - a.mtimeMs);

  return { videos, thumbnails };
}

// ---------------------------------------------------------------------------
// Thumbnail Size Guard (< 2 MB JPEG auto-compression via ffmpeg if needed)
// ---------------------------------------------------------------------------
function prepareThumbnailBuffer(thumbPath) {
  const ext = path.extname(thumbPath).toLowerCase();
  const rawBuf = fs.readFileSync(thumbPath);
  if (rawBuf.length <= MAX_THUMB_BYTES && (ext === '.jpg' || ext === '.jpeg' || ext === '.png')) {
    return {
      buffer: rawBuf,
      contentType: ext === '.png' ? 'image/png' : 'image/jpeg',
      compressed: false,
    };
  }

  // Compress to JPEG under 2 MB using local ffmpeg
  const ffmpegBin = fs.existsSync(path.join(STUDIO_ROOT, 'tools', 'ffmpeg.exe'))
    ? path.join(STUDIO_ROOT, 'tools', 'ffmpeg.exe')
    : 'ffmpeg';
  const tmpOut = path.join(os.tmpdir(), `pss-thumb-${process.pid}-${Date.now()}.jpg`);
  try {
    const r = spawnSync(
      ffmpegBin,
      ['-y', '-i', thumbPath, '-vf', 'scale=min(1920\\,iw):-2', '-q:v', '3', tmpOut],
      { windowsHide: true, timeout: 30_000 }
    );
    if (r.status === 0 && fs.existsSync(tmpOut)) {
      const jpgBuf = fs.readFileSync(tmpOut);
      if (jpgBuf.length <= MAX_THUMB_BYTES) {
        return { buffer: jpgBuf, contentType: 'image/jpeg', compressed: true };
      }
      // Second pass slightly stronger compression
      spawnSync(
        ffmpegBin,
        ['-y', '-i', thumbPath, '-vf', 'scale=min(1280\\,iw):-2', '-q:v', '6', tmpOut],
        { windowsHide: true, timeout: 30_000 }
      );
      const jpgBuf2 = fs.readFileSync(tmpOut);
      return { buffer: jpgBuf2, contentType: 'image/jpeg', compressed: true };
    }
  } finally {
    try {
      if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    } catch {
      // ignore
    }
  }

  if (rawBuf.length > MAX_THUMB_BYTES) {
    throw new Error(
      `Ukuran thumbnail ${(rawBuf.length / (1024 * 1024)).toFixed(2)} MB melebihi batas 2 MB YouTube dan gagal dikompres.`
    );
  }
  return { buffer: rawBuf, contentType: 'image/jpeg', compressed: false };
}

// ---------------------------------------------------------------------------
// Helpers: Tags & Schedule Normalization
// ---------------------------------------------------------------------------
function normalizeTags(rawTags) {
  const list = Array.isArray(rawTags)
    ? rawTags
    : String(rawTags || '')
        .split(/[,\n]+/)
        .map((t) => t.replace(/^#+/, '').trim());

  const out = [];
  let totalChars = 0;
  for (const tag of list) {
    const clean = String(tag || '')
      .replace(/[<>]/g, '')
      .trim();
    if (!clean) continue;
    // YouTube max total tags length is ~500 chars
    if (totalChars + clean.length + 2 > 460) break;
    out.push(clean);
    totalChars += clean.length + 2;
  }
  return out;
}

function buildValidPublishAt(publishAtRaw) {
  if (!publishAtRaw) return null;
  const ms = Date.parse(publishAtRaw);
  if (Number.isNaN(ms)) return null;
  // Must be at least 5 minutes in the future
  if (ms < Date.now() + 5 * 60_000) return null;
  return new Date(ms).toISOString();
}

// ---------------------------------------------------------------------------
// Core Resumable Upload to YouTube Data API v3
// ---------------------------------------------------------------------------
async function initiateResumableSession({ accessToken, fileSize, mimeType, metadata }) {
  const res = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(fileSize),
        'X-Upload-Content-Type': mimeType,
      },
      body: JSON.stringify(metadata),
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let msg = text;
    try {
      const j = JSON.parse(text);
      msg = j?.error?.message || text;
    } catch {
      // keep raw
    }
    const err = new Error(`Gagal memulai sesi upload YouTube (${res.status}): ${msg}`);
    err.status = res.status;
    throw err;
  }

  const uploadUrl = res.headers.get('location');
  if (!uploadUrl) {
    throw new Error('YouTube API tidak mengembalikan URL upload resumable (header Location kosong).');
  }
  return uploadUrl;
}

export async function uploadYouTubeDraft({
  channel,
  slug,
  videoPath,
  thumbnailPath = '',
  title,
  description = '',
  tags = [],
  categoryId = '27', // 27 = Education
  defaultLanguage = '',
  publishAt = null,
  playlistId = '',
  playlistTitle = '',
  onProgress = () => {},
}) {
  const account = getAccountSummary(channel);
  if (!account.connected) {
    throw new Error(`Akun YouTube '${channel}' belum terhubung. Hubungkan OAuth dulu di halaman Analytics.`);
  }
  if (!account.hasUploadScope) {
    throw new Error(
      `Token OAuth '${channel}' belum memiliki scope youtube.upload. Re-auth dulu untuk memberi izin upload.`
    );
  }
  if (!videoPath || !fs.existsSync(videoPath)) {
    throw new Error('File video MP4 tidak ditemukan. Pastikan video final sudah di-render.');
  }

  const cleanTitle = String(title || '').trim().slice(0, 100);
  if (!cleanTitle) {
    throw new Error('Judul video tidak boleh kosong.');
  }

  const cleanDesc = String(description || '').trim().slice(0, 4950);
  const cleanTags = normalizeTags(tags);
  const chCfg = getChannelConfig(channel);
  const lang = defaultLanguage || chCfg?.language || (channel === 'reel-economy' ? 'en' : 'id');
  const validPublishAt = buildValidPublishAt(publishAt);

  const stat = fs.statSync(videoPath);
  const totalBytes = stat.size;
  const mimeType = videoPath.toLowerCase().endsWith('.mov') ? 'video/quicktime' : 'video/mp4';
  const accessToken = await getValidAccessToken(channel);

  onProgress({
    stage: 'init',
    pct: 2,
    uploadedBytes: 0,
    totalBytes,
    message: 'Memulai sesi upload resumable ke YouTube...',
  });

  const baseMetadata = {
    snippet: {
      title: cleanTitle,
      description: cleanDesc,
      tags: cleanTags,
      categoryId: String(categoryId || '27'),
      defaultLanguage: lang,
      defaultAudioLanguage: lang,
    },
    status: {
      privacyStatus: 'private',
      selfDeclaredMadeForKids: false,
      ...(validPublishAt ? { publishAt: validPublishAt } : {}),
    },
  };

  let uploadUrl = '';
  let appliedPublishAt = validPublishAt;
  let scheduleNote = '';

  try {
    uploadUrl = await initiateResumableSession({
      accessToken,
      fileSize: totalBytes,
      mimeType,
      metadata: baseMetadata,
    });
  } catch (err) {
    // If publishAt caused a 400/403 (e.g., unverified app or schedule constraint), retry as plain private draft
    if (validPublishAt) {
      appliedPublishAt = null;
      scheduleNote = `Jadwal otomatis dilewati (${err.message}); video diupload sebagai Private Draft.`;
      const fallbackMeta = {
        ...baseMetadata,
        status: { privacyStatus: 'private', selfDeclaredMadeForKids: false },
      };
      uploadUrl = await initiateResumableSession({
        accessToken,
        fileSize: totalBytes,
        mimeType,
        metadata: fallbackMeta,
      });
    } else {
      throw err;
    }
  }

  // Stream video file in 8 MB chunks
  const fd = fs.openSync(videoPath, 'r');
  let offset = 0;
  let createdVideo = null;

  try {
    while (offset < totalBytes) {
      const remaining = totalBytes - offset;
      const chunkLen = Math.min(CHUNK_SIZE, remaining);
      const buf = Buffer.allocUnsafe(chunkLen);
      const bytesRead = fs.readSync(fd, buf, 0, chunkLen, offset);
      const slice = bytesRead === chunkLen ? buf : buf.subarray(0, bytesRead);
      const endByte = offset + bytesRead - 1;

      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': mimeType,
          'Content-Length': String(bytesRead),
          'Content-Range': `bytes ${offset}-${endByte}/${totalBytes}`,
        },
        body: slice,
      });

      if (putRes.status === 308) {
        offset += bytesRead;
        const pct = Math.min(92, Math.max(5, Math.round((offset / totalBytes) * 90)));
        onProgress({
          stage: 'uploading',
          pct,
          uploadedBytes: offset,
          totalBytes,
          message: `Mengupload video... ${(offset / (1024 * 1024)).toFixed(1)} / ${(totalBytes / (1024 * 1024)).toFixed(1)} MB (${pct}%)`,
        });
        continue;
      }

      if (putRes.status === 200 || putRes.status === 201) {
        createdVideo = await putRes.json();
        offset = totalBytes;
        break;
      }

      const errText = await putRes.text().catch(() => '');
      throw new Error(`Upload chunk gagal (${putRes.status}): ${errText.slice(0, 300)}`);
    }
  } finally {
    fs.closeSync(fd);
  }

  const videoId = createdVideo?.id;
  if (!videoId) {
    throw new Error('Upload selesai tetapi YouTube tidak mengembalikan video ID.');
  }

  // Step 3: Wait for YouTube video processing (fixes Shorts custom thumbnail race condition)
  //         then upload custom thumbnail (auto-compress if > 2 MB)
  let thumbnailUploaded = false;
  let thumbnailNote = '';
  let processingResult = null;
  if (thumbnailPath && fs.existsSync(thumbnailPath)) {
    processingResult = await waitForVideoProcessing({
      accessToken,
      videoId,
      totalBytes,
      onProgress,
    });
    onProgress({
      stage: 'thumbnail',
      pct: 95,
      uploadedBytes: totalBytes,
      totalBytes,
      message: 'Mengupload thumbnail kustom ke YouTube...',
    });
    try {
      const prep = prepareThumbnailBuffer(thumbnailPath);
      const setRes = await setThumbnailWithRetry({ accessToken, videoId, prep });
      if (setRes.ok) {
        thumbnailUploaded = true;
        const procTag = processingResult?.status === 'succeeded'
          ? `setelah proses selesai (${processingResult.waitedSec}s)`
          : `status proses: ${processingResult?.status || 'timeout'}`;
        thumbnailNote = prep.compressed
          ? `Thumbnail terpasang (${procTag}, auto-kompres JPEG <2 MB).`
          : `Thumbnail kustom terpasang (${procTag}).`;
      } else {
        thumbnailNote = `Video sukses, tetapi thumbnail dilewati YouTube (${setRes.error}).`;
      }
    } catch (err) {
      thumbnailNote = `Video sukses, tetapi thumbnail gagal (${err.message}).`;
    }
  }

  // Step 4: Auto-add video to selected playlist (if any) & persist default playlist preference
  const cleanPlaylistId = String(playlistId || '').trim();
  let playlistAdded = false;
  let playlistNote = '';
  try {
    saveChannelDefaultPlaylist(channel, cleanPlaylistId);
  } catch {
    // non-fatal
  }

  if (cleanPlaylistId) {
    onProgress({
      stage: 'playlist',
      pct: 98,
      uploadedBytes: totalBytes,
      totalBytes,
      message: `Memasukkan video ke playlist ${playlistTitle || cleanPlaylistId}...`,
    });
    try {
      const plRes = await addVideoToPlaylist({
        accessToken,
        playlistId: cleanPlaylistId,
        videoId,
      });
      if (plRes.ok) {
        playlistAdded = true;
        playlistCache.delete(channel);
        playlistNote = `Masuk playlist "${playlistTitle || cleanPlaylistId}".`;
      } else {
        playlistNote = `Gagal masuk playlist (${plRes.error}).`;
      }
    } catch (err) {
      playlistNote = `Gagal masuk playlist (${err.message}).`;
    }
  }

  const record = {
    id: `yt-${Date.now()}`,
    platform: 'youtube',
    channel,
    slug,
    videoId,
    studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
    watchUrl: `https://youtu.be/${videoId}`,
    title: cleanTitle,
    privacyStatus: createdVideo?.status?.privacyStatus || 'private',
    publishAt: createdVideo?.status?.publishAt || appliedPublishAt || null,
    scheduleNote,
    fileName: path.basename(videoPath),
    fileSizeBytes: totalBytes,
    thumbnailName: thumbnailPath ? path.basename(thumbnailPath) : '',
    thumbnailUploaded,
    thumbnailNote,
    playlistId: cleanPlaylistId,
    playlistTitle: playlistTitle || '',
    playlistAdded,
    playlistNote,
    uploadedAt: new Date().toISOString(),
  };

  appendPublishLog(record);

  onProgress({
    stage: 'done',
    pct: 100,
    uploadedBytes: totalBytes,
    totalBytes,
    message: 'Upload draft YouTube selesai!',
  });

  return record;
}
