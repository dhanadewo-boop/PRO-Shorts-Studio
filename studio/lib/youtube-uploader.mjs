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
const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB (multiple of 256 KB required by Google Resumable Upload)
const MAX_THUMB_BYTES = 1.95 * 1024 * 1024; // YouTube hard limit is 2 MB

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

  // Step 3: Upload custom thumbnail (best-effort, auto-compress if > 2 MB)
  let thumbnailUploaded = false;
  let thumbnailNote = '';
  if (thumbnailPath && fs.existsSync(thumbnailPath)) {
    onProgress({
      stage: 'thumbnail',
      pct: 94,
      uploadedBytes: totalBytes,
      totalBytes,
      message: 'Mengupload thumbnail kustom...',
    });
    try {
      const prep = prepareThumbnailBuffer(thumbnailPath);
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
        thumbnailUploaded = true;
        thumbnailNote = prep.compressed
          ? 'Thumbnail berhasil diupload (otomatis dikompres ke JPEG <2 MB).'
          : 'Thumbnail kustom berhasil diupload.';
      } else {
        const errJson = await thumbRes.json().catch(() => ({}));
        const msg = errJson?.error?.message || `HTTP ${thumbRes.status}`;
        thumbnailNote = `Video sukses, tetapi thumbnail dilewati YouTube (${msg}).`;
      }
    } catch (err) {
      thumbnailNote = `Video sukses, tetapi thumbnail gagal (${err.message}).`;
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
