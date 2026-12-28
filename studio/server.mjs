import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig, STUDIO_ROOT } from '../engine/config.mjs';
import { syncEpisodeExportToDrive } from '../engine/export-sync.mjs';
import {
  BLUEPRINT_TEMPLATES,
  loadStudioSettings,
  saveStudioSettings,
  getChannelsList,
  getChannelConfig,
  readEnvMap,
  updateEnvKeys,
  maskSecret,
  readElevenLabsConfigRaw,
  getElevenLabsConfigSafe,
  updateElevenLabsConfig,
  getYouTubeOAuthSafe,
  saveYouTubeOAuthJson,
  exportShareableTemplate,
  importShareableTemplate,
} from '../engine/studio-settings.mjs';
import {
  loadStockApiKeys,
  getProviderKeysStatus,
  searchAllStock,
  searchPexelsStock,
  searchPixabayStock,
  searchCoverrStock,
} from '../engine/stock-providers.mjs';
import { auditZeroReuse } from '../tools/stitch-reel.mjs';
import {
  buildChannelDashboard,
  getAllChannelsAnalyticsSummary,
  syncYouTubeChannel,
  getVideoRetention,
  importReportBuffer,
  importReportFromDisk,
  createOAuthSession,
  completeOAuthCallback,
  getAccountSummary,
} from './lib/analytics-service.mjs';
import {
  listUploadableAssets,
  getEpisodePublishHistory,
  uploadYouTubeDraft,
  listYouTubePlaylists,
  saveChannelDefaultPlaylist,
} from './lib/youtube-uploader.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function getLiveConfig() {
  return loadConfig();
}
const CONFIG = getLiveConfig();
const PORT = Number(process.env.STUDIO_PORT || 4321);

function getActiveChannels() {
  return getChannelsList();
}
function getActiveChannelIds() {
  return getActiveChannels().map((c) => c.id);
}
function isValidChannel(channel) {
  return getActiveChannelIds().includes(channel);
}
const NON_EPISODE_DIRS = new Set(['audio-ref', 'bgm', 'branding', 'vo-test', 'assets', 'output', 'previews']);
const CHANNELS_ROOT = path.join(STUDIO_ROOT, 'channels');
const DIST_DIR = path.join(__dirname, 'web', 'dist');

// Ensure base channel directories, shared Solo Builder B-roll bank & SFX dir exist
const SOLO_BROLL_DIR = path.join(CHANNELS_ROOT, 'solo-builder', '_broll');
const SFX_DIR = CONFIG.paths.sfxDir || path.join(STUDIO_ROOT, 'sfx');
function ensureBaseChannelDirs() {
  for (const ch of getActiveChannelIds()) {
    fs.mkdirSync(path.join(CHANNELS_ROOT, ch), { recursive: true });
  }
}
ensureBaseChannelDirs();
fs.mkdirSync(SOLO_BROLL_DIR, { recursive: true });
fs.mkdirSync(SFX_DIR, { recursive: true });

const SFX_CATEGORIES = {
  'whoosh-soft': 'Transisi & Impact',
  'whoosh-fast': 'Transisi & Impact',
  'riser-short': 'Transisi & Impact',
  'boom-sub': 'Transisi & Impact',
  'pop': 'UI, Chat & Kantor',
  'pop-wa': 'UI, Chat & Kantor',
  'click': 'UI, Chat & Kantor',
  'key-type': 'UI, Chat & Kantor',
  'scan-beep': 'UI, Chat & Kantor',
  'shutter': 'UI, Chat & Kantor',
  'ding': 'Status & Angka',
  'chime-success': 'Status & Angka',
  'coin-sparkle': 'Status & Angka',
  'alert-warn': 'Status & Angka',
  'error-buzz': 'Status & Angka',
  'tick': 'Psikologi & Tempo',
  'heartbeat': 'Psikologi & Tempo',
  'glitch-short': 'Psikologi & Tempo',
};

const SFX_SUBDIR_LABELS = {
  horror: 'Horror & Spooky',
  archival: 'Archival & Dokumenter',
  cinematic: 'Clipwing Cinematic',
  mechanical: 'Clipwing Mechanical',
  studio: 'Clipwing Studio UI',
  earshot: 'Earshot Procedural',
  real: 'Real Recorded (CC0)',
};

function listSfxCatalog() {
  if (!fs.existsSync(SFX_DIR)) return [];
  const items = [];
  const walk = (dir, prefix = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith('_') && !entry.name.startsWith('.')) {
          walk(full, prefix ? `${prefix}/${entry.name}` : entry.name);
        }
      } else if (/\.(wav|mp3|ogg)$/i.test(entry.name)) {
        const base = entry.name.replace(/\.[^.]+$/, '');
        const relName = prefix ? `${prefix}/${base}` : base;
        const topDir = prefix.split('/')[0];
        const category = prefix
          ? (SFX_SUBDIR_LABELS[topDir] || `Pack: ${topDir}`)
          : (SFX_CATEGORIES[base] || 'Custom SFX');
        items.push({
          name: relName,
          filename: prefix ? `${prefix}/${entry.name}` : entry.name,
          path: full,
          category,
        });
      }
    }
  };
  walk(SFX_DIR);
  return items.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

const MIME_MAP = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
};

function sanitizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function getEpisodeDir(channel, slug) {
  if (!isValidChannel(channel)) throw new Error(`Unknown channel: ${channel}`);
  const safeSlug = sanitizeSlug(slug);
  if (!safeSlug) throw new Error('Invalid episode slug');
  return path.join(CHANNELS_ROOT, channel, safeSlug);
}

function isAllowedPath(targetPath) {
  if (!targetPath) return false;
  const liveCfg = getLiveConfig();
  const resolved = path.resolve(targetPath);
  const allowedRoots = [
    path.resolve(STUDIO_ROOT),
    liveCfg.paths.mptTasksDir ? path.resolve(liveCfg.paths.mptTasksDir) : '',
    liveCfg.paths.fontsDir ? path.resolve(liveCfg.paths.fontsDir) : '',
    liveCfg.paths.sfxDir ? path.resolve(liveCfg.paths.sfxDir) : '',
    liveCfg.paths.finalExportsDriveDir ? path.resolve(liveCfg.paths.finalExportsDriveDir) : '',
  ].filter(Boolean);
  // Also allow MPT resource/songs folder for BGM playback
  if (liveCfg.paths.mptTasksDir) {
    allowedRoots.push(path.resolve(liveCfg.paths.mptTasksDir, '..', '..', 'resource'));
  }
  return allowedRoots.some((root) => resolved.toLowerCase().startsWith(root.toLowerCase()));
}

function resolveCapScope(proj) {
  const s = String(proj?.capScope || '').trim().toLowerCase();
  if (['all', 'broll', 'hook', 'cta', 'hook-cta'].includes(s)) return s;
  return proj?.capBrollOnly ? 'broll' : 'all';
}

function buildFinishSignature(project, wordsData) {
  if (!project) return '';
  const capScope = resolveCapScope(project);
  const payload = {
    videoPath: project.videoPath || '',
    useVideoAudio: Boolean(project.useVideoAudio),
    audioPath: project.useVideoAudio ? '' : (project.audioPath || ''),
    bgmPath: project.useVideoAudio ? '' : (project.bgmPath || ''),
    hook: (project.hook || '').trim(),
    hookStyle: project.hookStyle || 'brush',
    hookAnim: project.hookAnim || 'pop',
    hookBadge: (project.hookBadge || '').trim(),
    hookDur: Number(project.hookDur ?? 3.0),
    hookY: Number(project.hookY ?? 250),
    hookFont: project.hookFont || 'Be Vietnam Pro Bold',
    hookSize: Number(project.hookSize ?? 66),
    capEnabled: project.capEnabled !== false && project.capMode !== 'off' && project.capMode !== 'none',
    capMode: project.capMode || 'single',
    capScope,
    capHookSec: Number(project.capHookSec ?? 3.0),
    capCtaSec: Number(project.capCtaSec ?? 4.0),
    capPos: project.capPos || 'lower-mid',
    capFont: project.capFont || 'Be Vietnam Pro Bold',
    capSize: Number(project.capSize ?? (project.capMode === 'group' ? 62 : 78)),
    capOpacity: Number(project.capOpacity ?? 100),
    capGlow: project.capGlow !== false,
    capBox: Boolean(project.capBox),
    capBrollOnly: capScope === 'broll',
    bgmVol: project.useVideoAudio ? 0 : Number(project.bgmVol ?? 0.2),
    bgmStart: project.useVideoAudio ? 0 : Number(Number(project.bgmStart ?? 0).toFixed(2)),
    bgmDuck: project.bgmDuck !== false,
    loudnorm: project.loudnorm !== false,
    autoSfx: project.autoSfx !== false,
    replaceFade: Number(Number(project.replaceFade ?? 0.15).toFixed(2)),
    fadeOut: project.useVideoAudio ? 0 : Number(project.fadeOut ?? 2.0),
    padEnd: project.useVideoAudio ? 0 : Number(project.padEnd ?? 0.4),
    replaces: (Array.isArray(project.replaces) ? project.replaces : []).map((r) => ({
      start: Number(Number(r.start || 0).toFixed(2)),
      end: Number(Number(r.end || 0).toFixed(2)),
      zoom: Number(Number(r.zoom || 1.0).toFixed(2)),
      offsetY: Math.round(Number(r.offsetY || 0)),
      clipStart: Number(Math.max(0, Number(r.clipStart || 0)).toFixed(2)),
      clip: r.clip || '',
    })),
    overlays: (Array.isArray(project.overlays) ? project.overlays : []).map((o) => ({
      start: Number(Number(o.start || 0).toFixed(2)),
      end: Number(Number(o.end || 0).toFixed(2)),
      x: Math.round(Number(o.x || 0)),
      y: Math.round(Number(o.y || 0)),
      file: o.file || '',
    })),
    sfxCues: (Array.isArray(project.sfxCues) ? project.sfxCues : []).map((s) => ({
      time: Number(Number(s.time || 0).toFixed(2)),
      name: String(s.name || ''),
      vol: Number(Number(s.vol ?? 0.45).toFixed(2)),
    })),
    words: (wordsData?.words || []).map((w) => [
      String(w.word || ''),
      Number(Number(w.start || 0).toFixed(3)),
      Number(Number(w.end || 0).toFixed(3)),
    ]),
  };
  return JSON.stringify(payload);
}

const CHANNEL_PREF_KEYS = [
  // 1. Teks Hook Besar (Awal Video)
  'hookStyle', 'hookAnim', 'hookBadge', 'hookDur', 'hookY', 'hookFont', 'hookSize',
  // 2. Auto-Caption (termasuk cakupan Full / B-Roll / Hook / CTA / Hook+CTA)
  'capEnabled', 'capMode', 'capScope', 'capHookSec', 'capCtaSec', 'capPos', 'capFont', 'capSize', 'capOpacity', 'capGlow', 'capBox', 'capBrollOnly',
  // 3. BGM & Audio Mixing (termasuk file BGM & detik mulai)
  'bgmPath', 'bgmVol', 'bgmStart', 'bgmDuck', 'loudnorm', 'autoSfx', 'replaceFade', 'fadeOut', 'padEnd',
];

const BGM_PREF_KEYS = new Set(['bgmPath', 'bgmVol', 'bgmStart', 'bgmDuck', 'fadeOut', 'padEnd']);

function getChannelDefaultsPath(channel) {
  return path.join(CHANNELS_ROOT, channel, '_channel-defaults.json');
}

function readChannelDefaults(channel) {
  if (!isValidChannel(channel)) return null;
  const fp = getChannelDefaultsPath(channel);
  if (!fs.existsSync(fp)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(fp, 'utf8'));
    const prefs = {};
    for (const k of CHANNEL_PREF_KEYS) {
      if (raw[k] !== undefined) prefs[k] = raw[k];
    }
    if (prefs.capScope === undefined && prefs.capBrollOnly !== undefined) {
      prefs.capScope = prefs.capBrollOnly ? 'broll' : 'all';
    }
    // Only inherit bgmPath if the file still exists on disk
    if (prefs.bgmPath && !fs.existsSync(prefs.bgmPath)) {
      delete prefs.bgmPath;
      delete prefs.bgmStart;
    }
    return {
      prefs,
      updatedFromSlug: raw.updatedFromSlug || '',
      updatedAt: raw.updatedAt || '',
    };
  } catch {
    return null;
  }
}

function writeChannelDefaults(channel, proj, sourceSlug = '') {
  if (!isValidChannel(channel) || !proj) return;
  try {
    fs.mkdirSync(path.join(CHANNELS_ROOT, channel), { recursive: true });
    const existing = readChannelDefaults(channel)?.prefs || {};
    const next = { ...existing };
    for (const k of CHANNEL_PREF_KEYS) {
      if (proj[k] === undefined) continue;
      // Preserve saved BGM prefs if this episode uses Mode Video Jadi (embedded audio)
      if (proj.useVideoAudio && BGM_PREF_KEYS.has(k)) continue;
      next[k] = proj[k];
    }
    next.capScope = resolveCapScope(next);
    next.capBrollOnly = next.capScope === 'broll';
    const payload = {
      ...next,
      updatedFromSlug: sourceSlug || proj.slug || '',
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(getChannelDefaultsPath(channel), JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // ignore preference write failure
  }
}

function defaultProject(channel, slug, epDir) {
  const chCfg = getChannelConfig(channel);
  const chPrefs = chCfg?.preferences || {};
  const isPsych = chCfg ? chCfg.blueprint === 'shorts-stock' : channel === 'daily-psychology';
  const savedDefaults = readChannelDefaults(channel)?.prefs || {};
  const baseCapScope = resolveCapScope({ ...chPrefs, ...savedDefaults });
  const proj = {
    channel,
    slug,
    title: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    scenePath: '',
    bannerTheme: '',
    bannerShape: '',
    renderDuration: 23.0,
    videoPath: '',
    useVideoAudio: false,
    audioPath: '',
    bgmPath: chPrefs.bgmPath && fs.existsSync(chPrefs.bgmPath) ? chPrefs.bgmPath : '',
    hook: '',
    hookStyle: chPrefs.hookStyle || (isPsych ? 'brush' : 'glass-card'),
    hookAnim: chPrefs.hookAnim || 'pop',
    hookBadge: chPrefs.hookBadge || '',
    hookDur: Number(chPrefs.hookDur ?? 3.0),
    hookY: Number(chPrefs.hookY ?? 250),
    hookFont: chPrefs.hookFont || 'Be Vietnam Pro Bold',
    hookSize: Number(chPrefs.hookSize ?? 66),
    capEnabled: chPrefs.capEnabled !== false,
    capMode: chPrefs.capMode || 'single',
    capScope: baseCapScope,
    capHookSec: Number(chPrefs.capHookSec ?? 3.0),
    capCtaSec: Number(chPrefs.capCtaSec ?? 4.0),
    capPos: chPrefs.capPos || (isPsych ? 'lower-mid' : 'bottom'),
    capFont: chPrefs.capFont || 'Be Vietnam Pro Bold',
    capSize: Number(chPrefs.capSize ?? 78),
    capOpacity: Number(chPrefs.capOpacity ?? 100),
    capGlow: chPrefs.capGlow !== false,
    capBox: Boolean(chPrefs.capBox),
    capBrollOnly: baseCapScope === 'broll',
    bgmVol: Number(chPrefs.bgmVol ?? 0.2),
    bgmStart: Number(chPrefs.bgmStart ?? 0),
    bgmDuck: chPrefs.bgmDuck !== false,
    loudnorm: chPrefs.loudnorm !== false,
    autoSfx: chPrefs.autoSfx !== false,
    replaceFade: Number(chPrefs.replaceFade ?? 0.15),
    fadeOut: Number(chPrefs.fadeOut ?? 2.0),
    padEnd: Number(chPrefs.padEnd ?? 0.4),
    ...savedDefaults,
    capScope: baseCapScope,
    capBrollOnly: baseCapScope === 'broll',
    replaces: [],
    overlays: [],
    sfxCues: [],
    beats: [],
    assemblePunchZoom: true,
    assembleTransition: 'random',
    assembleTransitionDur: 0.25,
    thumbnail: {
      bgPath: '',
      frameTime: 4.0,
      bgPos: '50% 42%',
      zoom: 1.0,
      line1: '',
      line2: '',
      line3: '',
      badge: '',
      align: 'left',
      noBrain: false,
    },
    updatedAt: new Date().toISOString(),
  };

  // Auto-hydrate from existing words.json / MPT folder if present (e.g., Video 40)
  const wordsFile = path.join(epDir, 'words.json');
  if (fs.existsSync(wordsFile)) {
    try {
      const wData = JSON.parse(fs.readFileSync(wordsFile, 'utf8'));
      if (wData.audio && fs.existsSync(wData.audio)) {
        proj.audioPath = wData.audio;
        const mptDir = path.dirname(wData.audio);
        const combined = path.join(mptDir, 'combined-1.mp4');
        if (fs.existsSync(combined)) proj.videoPath = combined;
        const mp3s = fs.readdirSync(mptDir).filter((f) => f.toLowerCase().endsWith('.mp3'));
        const bgmCandidate = mp3s.find((f) => path.join(mptDir, f).toLowerCase() !== wData.audio.toLowerCase());
        if (bgmCandidate) proj.bgmPath = path.join(mptDir, bgmCandidate);
        const scriptJsonPath = path.join(mptDir, 'script.json');
        const scriptTxtPath = path.join(epDir, 'script.txt');
        if (fs.existsSync(scriptJsonPath) && !fs.existsSync(scriptTxtPath)) {
          const sj = JSON.parse(fs.readFileSync(scriptJsonPath, 'utf8'));
          const text = sj.script || sj.params?.video_script || '';
          if (text) fs.writeFileSync(scriptTxtPath, text, 'utf8');
        }
      }
      if (wData.audio_duration) {
        proj.renderDuration = Number((wData.audio_duration + 0.4).toFixed(2));
      }
    } catch {
      // ignore hydration error
    }
  }

  // Hydrate hook from existing .ass file if present
  const outDir = path.join(epDir, 'output');
  if (fs.existsSync(outDir)) {
    const assFiles = fs.readdirSync(outDir).filter((f) => f.endsWith('.ass'));
    if (assFiles.length > 0) {
      try {
        const assContent = fs.readFileSync(path.join(outDir, assFiles[0]), 'utf8');
        const m = assContent.match(/HookMain,,0,0,0,,\{[^}]*\}(.+)/);
        if (m) proj.hook = m[1].replace(/\\N/g, ' ').trim();
      } catch {
        // ignore
      }
    }
  }

  return proj;
}

function readProjectState(channel, slug) {
  const epDir = getEpisodeDir(channel, slug);
  if (!fs.existsSync(epDir)) return null;

  const projPath = path.join(epDir, 'project.json');
  let project;
  if (fs.existsSync(projPath)) {
    const saved = JSON.parse(fs.readFileSync(projPath, 'utf8'));
    const base = defaultProject(channel, slug, epDir);
    project = { ...base, ...saved };
    project.capScope = resolveCapScope(saved.capScope !== undefined || saved.capBrollOnly !== undefined ? saved : project);
    project.capBrollOnly = project.capScope === 'broll';
    project.thumbnail = { ...base.thumbnail, ...(saved.thumbnail || {}) };
  } else {
    project = defaultProject(channel, slug, epDir);
    fs.writeFileSync(projPath, JSON.stringify(project, null, 2), 'utf8');
  }

  const scriptPath = path.join(epDir, 'script.txt');
  const script = fs.existsSync(scriptPath) ? fs.readFileSync(scriptPath, 'utf8') : '';

  const wordsPath = path.join(epDir, 'words.json');
  let wordsData = null;
  if (fs.existsSync(wordsPath)) {
    try {
      wordsData = JSON.parse(fs.readFileSync(wordsPath, 'utf8'));
    } catch {
      wordsData = null;
    }
  }

  const assetsDir = path.join(epDir, 'assets');
  const assets = fs.existsSync(assetsDir)
    ? fs.readdirSync(assetsDir)
        .filter((f) => fs.statSync(path.join(assetsDir, f)).isFile())
        .map((f) => {
          const full = path.join(assetsDir, f);
          const st = fs.statSync(full);
          return { name: f, path: full, size: st.size, mtime: st.mtimeMs };
        })
    : [];

  const outDir = path.join(epDir, 'output');
  const outputs = fs.existsSync(outDir)
    ? fs.readdirSync(outDir)
        .filter((f) => f.toLowerCase().endsWith('.mp4'))
        .map((f) => {
          const full = path.join(outDir, f);
          const st = fs.statSync(full);
          return { name: f, path: full, size: st.size, mtime: st.mtimeMs };
        })
        .sort((a, b) => b.mtime - a.mtime)
    : [];

  const thumbPath = path.join(epDir, 'thumbnail_9x16.png');
  const thumbnailFile = fs.existsSync(thumbPath)
    ? { path: thumbPath, mtime: fs.statSync(thumbPath).mtimeMs }
    : null;

  const publishPackPath = path.join(epDir, 'publish-pack.md');
  const publishPack = fs.existsSync(publishPackPath)
    ? {
        path: publishPackPath,
        content: fs.readFileSync(publishPackPath, 'utf8'),
        mtime: fs.statSync(publishPackPath).mtimeMs,
      }
    : null;

  const preProdPath = path.join(epDir, 'pre-production.md');
  const preProdHeader = fs.existsSync(preProdPath)
    ? fs.readFileSync(preProdPath, 'utf8').split(/\r?\n/).slice(0, 18).join('\n')
    : '';

  const curatedPath = path.join(epDir, 'stock-curated.json');
  let curated = null;
  if (fs.existsSync(curatedPath)) {
    try {
      curated = JSON.parse(fs.readFileSync(curatedPath, 'utf8'));
    } catch {
      curated = null;
    }
  }

  // Backfill lastFinishSignature for episodes already rendered before signature tracking existed
  const latestFinal = outputs.find((o) => /final/i.test(o.name));
  if (latestFinal && !project.lastFinishSignature) {
    const updatedMs = project.updatedAt ? new Date(project.updatedAt).getTime() : 0;
    if (latestFinal.mtime >= updatedMs - 5000) {
      project.lastFinishSignature = buildFinishSignature(project, wordsData);
      project.lastFinishFile = latestFinal.path;
    }
  }

  const mainVideoReady = Boolean(
    project.videoPath &&
      fs.existsSync(project.videoPath) &&
      (() => {
        try {
          return fs.statSync(project.videoPath).size > 1024;
        } catch {
          return false;
        }
      })()
  );

  return {
    project,
    script,
    wordsData,
    assets,
    clips: listEpisodeStockClips(epDir),
    curated,
    outputs,
    mainVideoReady,
    thumbnailFile,
    publishPack,
    preProdHeader,
    epDir,
  };
}

// === JOB RUNNER WITH SSE ===
const jobs = new Map();
let jobSeq = 1;

function createJob(type, channel, slug, cmd, args, onComplete) {
  const id = `job-${Date.now()}-${jobSeq++}`;
  const job = {
    id,
    type,
    channel,
    slug,
    status: 'running',
    logs: [],
    clients: new Set(),
    result: null,
    startedAt: Date.now(),
  };
  jobs.set(id, job);

  const pushLog = (line, stream = 'stdout') => {
    const entry = { ts: Date.now(), stream, text: line };
    job.logs.push(entry);
    const payload = `event: log\ndata: ${JSON.stringify(entry)}\n\n`;
    for (const res of job.clients) {
      res.write(payload);
    }
  };

  pushLog(`$ ${path.basename(cmd)} ${args.join(' ')}`, 'cmd');

  const child = spawn(cmd, args, { cwd: STUDIO_ROOT, env: process.env });

  const handleChunk = (stream) => (chunk) => {
    const lines = chunk.toString('utf8').split(/\r?\n/);
    for (const ln of lines) {
      if (ln.trim().length > 0) pushLog(ln, stream);
    }
  };

  child.stdout.on('data', handleChunk('stdout'));
  child.stderr.on('data', handleChunk('stderr'));

  child.on('error', (err) => {
    pushLog(`Process error: ${err.message}`, 'stderr');
  });

  child.on('close', (code) => {
    job.status = code === 0 ? 'done' : 'error';
    job.exitCode = code;
    if (onComplete) {
      try {
        job.result = onComplete(code);
      } catch (err) {
        pushLog(`Post-process error: ${err.message}`, 'stderr');
      }
    }
    const payload = `event: done\ndata: ${JSON.stringify({ status: job.status, exitCode: code, result: job.result })}\n\n`;
    for (const res of job.clients) {
      res.write(payload);
      res.end();
    }
    job.clients.clear();
  });

  return job;
}

function createJobSequence(type, channel, slug, steps, onComplete) {
  const id = `job-${Date.now()}-${jobSeq++}`;
  const job = {
    id,
    type,
    channel,
    slug,
    status: 'running',
    logs: [],
    clients: new Set(),
    result: null,
    startedAt: Date.now(),
  };
  jobs.set(id, job);

  const pushLog = (line, stream = 'stdout') => {
    const entry = { ts: Date.now(), stream, text: line };
    job.logs.push(entry);
    const payload = `event: log\ndata: ${JSON.stringify(entry)}\n\n`;
    for (const res of job.clients) {
      res.write(payload);
    }
  };

  const finishJob = (code) => {
    job.status = code === 0 ? 'done' : 'error';
    job.exitCode = code;
    if (onComplete) {
      try {
        job.result = onComplete(code);
      } catch (err) {
        pushLog(`Post-process error: ${err.message}`, 'stderr');
      }
    }
    const payload = `event: done\ndata: ${JSON.stringify({ status: job.status, exitCode: code, result: job.result })}\n\n`;
    for (const res of job.clients) {
      res.write(payload);
      res.end();
    }
    job.clients.clear();
  };

  const runStep = (idx) => {
    if (idx >= steps.length) {
      finishJob(0);
      return;
    }
    const step = steps[idx];
    if (step.label) pushLog(`=== [${idx + 1}/${steps.length}] ${step.label} ===`, 'info');
    pushLog(`$ ${path.basename(step.cmd)} ${step.args.join(' ')}`, 'cmd');

    const child = spawn(step.cmd, step.args, { cwd: STUDIO_ROOT, env: process.env });
    const handleChunk = (stream) => (chunk) => {
      for (const ln of chunk.toString('utf8').split(/\r?\n/)) {
        if (ln.trim().length > 0) pushLog(ln, stream);
      }
    };
    child.stdout.on('data', handleChunk('stdout'));
    child.stderr.on('data', handleChunk('stderr'));
    child.on('error', (err) => pushLog(`Process error: ${err.message}`, 'stderr'));
    child.on('close', (code) => {
      if (code !== 0) {
        finishJob(code ?? 1);
      } else {
        runStep(idx + 1);
      }
    });
  };

  runStep(0);
  return job;
}

function getReelSegmentOutPath(epDir, timelineFile) {
  if (timelineFile === 'timeline-cold-open-opt1.json') {
    return path.join(epDir, 'output', 'cold-open-opt1-archival.mp4');
  }
  if (timelineFile === 'timeline-cold-open-opt2.json') {
    return path.join(epDir, 'output', 'cold-open-opt2-vector.mp4');
  }
  const m = timelineFile.match(/^timeline-(ch\d+)/i);
  if (m) {
    return path.join(epDir, 'output', 'segments', `${m[1].toLowerCase()}.mp4`);
  }
  const base = timelineFile.replace(/^timeline-/, '').replace(/\.json$/, '');
  return path.join(epDir, 'output', 'segments', `${base}.mp4`);
}

function readReelEconomyState(epDir) {
  const files = fs.existsSync(epDir)
    ? fs.readdirSync(epDir).filter((f) => /^timeline-.*\.json$/i.test(f)).sort()
    : [];

  const hasOpt = files.includes('timeline-cold-open-opt1.json') || files.includes('timeline-cold-open-opt2.json');
  const ordered = [];
  if (files.includes('timeline-cold-open-opt1.json')) ordered.push('timeline-cold-open-opt1.json');
  if (files.includes('timeline-cold-open-opt2.json')) ordered.push('timeline-cold-open-opt2.json');
  for (const f of files) {
    if (f === 'timeline-cold-open-opt1.json' || f === 'timeline-cold-open-opt2.json') continue;
    if (hasOpt && f === 'timeline-cold-open.json') continue;
    ordered.push(f);
  }

  const chapters = ordered.map((file) => {
    const timelinePath = path.join(epDir, file);
    let data = {};
    try {
      data = JSON.parse(fs.readFileSync(timelinePath, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      data = {};
    }
    const shots = Array.isArray(data.shots) ? data.shots : [];
    const animCount = shots.filter((s) => Boolean(s.anim)).length;
    const overlayCount = shots.reduce((acc, s) => acc + (Array.isArray(s.emphasis) ? s.emphasis.length : 0), 0);
    const sfxCount = Array.isArray(data.sfx) ? data.sfx.length : 0;
    const segPath = getReelSegmentOutPath(epDir, file);
    const segExists = fs.existsSync(segPath);
    const segStat = segExists ? fs.statSync(segPath) : null;
    const isColdOpen = file.startsWith('timeline-cold-open');
    const chMatch = file.match(/^timeline-ch(\d+)-(.+)\.json$/i);
    const label =
      file === 'timeline-cold-open-opt1.json'
        ? 'Cold Open — Opt 1 (Archival)'
        : file === 'timeline-cold-open-opt2.json'
        ? 'Cold Open — Opt 2 (Vector)'
        : chMatch
        ? `Ch ${chMatch[1]} — ${data.chapterTitle || chMatch[2].replace(/-/g, ' ')}`
        : data.chapterTitle || file;

    return {
      file,
      id: file.replace(/^timeline-/, '').replace(/\.json$/, ''),
      label,
      isColdOpen,
      timelinePath,
      segmentPath: segPath,
      segmentExists: segExists,
      segmentSizeMb: segStat ? Number((segStat.size / (1024 * 1024)).toFixed(1)) : 0,
      segmentMtime: segStat ? segStat.mtimeMs : 0,
      shotCount: shots.length,
      animCount,
      overlayCount,
      sfxCount,
      bgmFile: data.bgm ? path.basename(String(data.bgm)) : '',
    };
  });

  const outDir = path.join(epDir, 'output');
  const masters = [];
  const masterCandidates = [
    { id: 'opt2-youtube', opening: 'opt2', label: 'Final Opt 2 — YouTube Ready (Hemat)', file: 'ep01-final-opt2-1080p-youtube.mp4', recommended: true },
    { id: 'opt2-master', opening: 'opt2', label: 'Final Opt 2 — Vector Opening (Master)', file: 'ep01-final-opt2-1080p.mp4', recommended: false },
    { id: 'opt1-youtube', opening: 'opt1', label: 'Final Opt 1 — YouTube Ready (Hemat)', file: 'ep01-final-opt1-1080p-youtube.mp4', recommended: false },
    { id: 'opt1-master', opening: 'opt1', label: 'Final Opt 1 — Archival Opening (Master)', file: 'ep01-final-opt1-1080p.mp4', recommended: false },
  ];
  for (const cand of masterCandidates) {
    const p = path.join(outDir, cand.file);
    if (fs.existsSync(p)) {
      const st = fs.statSync(p);
      masters.push({
        id: cand.id,
        opening: cand.opening,
        label: cand.label,
        name: cand.file,
        path: p,
        exists: true,
        recommended: cand.recommended,
        sizeMb: Number((st.size / (1024 * 1024)).toFixed(1)),
        mtime: st.mtimeMs,
      });
    }
  }
  // Fallback for future episodes with different slug prefix (*-final-*.mp4)
  if (masters.length === 0 && fs.existsSync(outDir)) {
    for (const f of fs.readdirSync(outDir).filter((x) => /-final-.*\.mp4$/i.test(x)).sort()) {
      const p = path.join(outDir, f);
      const st = fs.statSync(p);
      masters.push({
        id: f,
        opening: f.includes('opt1') ? 'opt1' : 'opt2',
        label: f,
        name: f,
        path: p,
        exists: true,
        recommended: f.includes('youtube'),
        sizeMb: Number((st.size / (1024 * 1024)).toFixed(1)),
        mtime: st.mtimeMs,
      });
    }
  }

  let auditOpt1 = { totalShots: 0, uniqueAssets: 0, duplicates: [] };
  let auditOpt2 = { totalShots: 0, uniqueAssets: 0, duplicates: [] };
  try {
    auditOpt1 = auditZeroReuse(epDir, 'opt1');
    auditOpt2 = auditZeroReuse(epDir, 'opt2');
  } catch {
    // episode may not have timelines yet
  }

  const chaptersTxtPath = path.join(outDir, 'chapters.txt');
  const subtitlesSrtPath = path.join(outDir, 'subtitles-en.srt');
  const review = readReelReview(epDir);

  return {
    epDir,
    chapters,
    masters,
    metaFiles: {
      chaptersTxt: fs.existsSync(chaptersTxtPath) ? chaptersTxtPath : '',
      subtitlesSrt: fs.existsSync(subtitlesSrtPath) ? subtitlesSrtPath : '',
    },
    review,
    audit: {
      opt1: auditOpt1,
      opt2: auditOpt2,
    },
  };
}

function readReelReview(epDir) {
  const jsonPath = path.join(epDir, 'review-notes.json');
  if (!fs.existsSync(jsonPath)) {
    return { updatedAt: '', statuses: {}, notes: [] };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8').replace(/^\uFEFF/, ''));
    return {
      updatedAt: raw.updatedAt || '',
      statuses: raw.statuses && typeof raw.statuses === 'object' ? raw.statuses : {},
      notes: Array.isArray(raw.notes) ? raw.notes : [],
    };
  } catch {
    return { updatedAt: '', statuses: {}, notes: [] };
  }
}

function writeReelReview(epDir, body) {
  const payload = {
    updatedAt: new Date().toISOString(),
    statuses: body?.statuses && typeof body.statuses === 'object' ? body.statuses : {},
    notes: Array.isArray(body?.notes)
      ? body.notes.map((n) => ({
          id: String(n.id || `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
          targetId: String(n.targetId || 'general'),
          targetLabel: String(n.targetLabel || 'General'),
          timeSec: n.timeSec !== null && n.timeSec !== undefined && n.timeSec !== '' ? Number(Number(n.timeSec).toFixed(2)) : null,
          timeLabel: String(n.timeLabel || ''),
          text: String(n.text || '').trim(),
          done: Boolean(n.done),
          createdAt: n.createdAt || new Date().toISOString(),
        })).filter((n) => n.text.length > 0)
      : [],
  };
  fs.writeFileSync(path.join(epDir, 'review-notes.json'), JSON.stringify(payload, null, 2), 'utf8');

  // Also write human/agent-readable review-notes.md in the Shared Workspace!
  const openNotes = payload.notes.filter((n) => !n.done);
  const doneNotes = payload.notes.filter((n) => n.done);
  const md = [
    `# Review & Catatan Revisi (${path.basename(epDir)})`,
    `Updated: ${payload.updatedAt}`,
    '',
    '## Status Approval Bab',
    ...Object.entries(payload.statuses).map(([k, v]) => `- **${k}**: ${v}`),
    '',
    `## Catatan Revisi Aktif (${openNotes.length})`,
    ...(openNotes.length
      ? openNotes.map((n) => `- [ ] **[${n.targetLabel}${n.timeLabel ? ` @ ${n.timeLabel}` : ''}]** ${n.text}`)
      : ['- *(Tidak ada revisi terbuka)*']),
    '',
    ...(doneNotes.length
      ? [
          `## Sudah Selesai (${doneNotes.length})`,
          ...doneNotes.map((n) => `- [x] **[${n.targetLabel}${n.timeLabel ? ` @ ${n.timeLabel}` : ''}]** ${n.text}`),
        ]
      : []),
  ].join('\n');
  fs.writeFileSync(path.join(epDir, 'review-notes.md'), md + '\n', 'utf8');
  return payload;
}

const app = express();
app.use(express.json({ limit: '10mb' }));

// Serve local fonts directory (e.g., BeVietnamPro-Bold.ttf) & Windows system fonts for 1:1 preview
if (CONFIG.paths.fontsDir && fs.existsSync(CONFIG.paths.fontsDir)) {
  app.use('/fonts', express.static(CONFIG.paths.fontsDir));
}
const WIN_FONTS_DIR = 'C:\\Windows\\Fonts';
if (fs.existsSync(WIN_FONTS_DIR)) {
  app.use('/fonts-win', express.static(WIN_FONTS_DIR));
}

const FONT_CATALOG = [
  // Signature & Modern Sans
  { id: 'Be Vietnam Pro Bold', label: 'Be Vietnam Pro Bold', tag: 'Signature', cssFamily: 'Be Vietnam Pro Bold', url: '/fonts/BeVietnamPro-Bold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'BeVietnamPro-Bold.ttf') },
  { id: 'Montserrat Black', label: 'Montserrat Black', tag: 'Viral #1', cssFamily: 'Montserrat Black', url: '/fonts/Montserrat-Black.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Montserrat-Black.ttf') },
  { id: 'Montserrat ExtraBold', label: 'Montserrat ExtraBold', tag: 'Modern', cssFamily: 'Montserrat ExtraBold', url: '/fonts/Montserrat-ExtraBold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Montserrat-ExtraBold.ttf') },
  { id: 'Poppins Black', label: 'Poppins Black', tag: 'Viral', cssFamily: 'Poppins Black', url: '/fonts/Poppins-Black.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Poppins-Black.ttf') },
  { id: 'Poppins ExtraBold', label: 'Poppins ExtraBold', tag: 'Modern', cssFamily: 'Poppins ExtraBold', url: '/fonts/Poppins-ExtraBold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Poppins-ExtraBold.ttf') },
  { id: 'Plus Jakarta Sans ExtraBold', label: 'Plus Jakarta Sans ExtraBold', tag: 'Modern', cssFamily: 'Plus Jakarta Sans ExtraBold', url: '/fonts/PlusJakartaSans-ExtraBold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'PlusJakartaSans-ExtraBold.ttf') },
  { id: 'Outfit ExtraBold', label: 'Outfit ExtraBold', tag: 'Tech', cssFamily: 'Outfit ExtraBold', url: '/fonts/Outfit-ExtraBold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Outfit-ExtraBold.ttf') },
  { id: 'Rubik ExtraBold', label: 'Rubik ExtraBold', tag: 'Rounded', cssFamily: 'Rubik ExtraBold', url: '/fonts/Rubik-ExtraBold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Rubik-ExtraBold.ttf') },
  { id: 'Kanit ExtraBold', label: 'Kanit ExtraBold', tag: 'Energetic', cssFamily: 'Kanit ExtraBold', url: '/fonts/Kanit-ExtraBold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Kanit-ExtraBold.ttf') },
  { id: 'Be Vietnam Pro Medium', label: 'Be Vietnam Pro Medium', tag: 'Clean', cssFamily: 'Be Vietnam Pro Medium', url: '/fonts/BeVietnamPro-Medium.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'BeVietnamPro-Medium.ttf') },

  // Viral Impact & Tall Condensed
  { id: 'Anton', label: 'Anton', tag: 'Viral Tall', cssFamily: 'Anton Local', url: '/fonts/Anton-Regular.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Anton-Regular.ttf') },
  { id: 'Bebas Neue', label: 'Bebas Neue', tag: 'Cinematic', cssFamily: 'Bebas Neue Local', url: '/fonts/BebasNeue-Regular.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'BebasNeue-Regular.ttf') },
  { id: 'Oswald', label: 'Oswald Bold', tag: 'Editorial', cssFamily: 'Oswald Bold Local', url: '/fonts/Oswald-Bold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Oswald-Bold.ttf') },
  { id: 'Impact', label: 'Impact', tag: 'Classic Viral', cssFamily: 'Impact Local', url: '/fonts-win/impact.ttf', file: path.join(WIN_FONTS_DIR, 'impact.ttf') },
  { id: 'Bahnschrift', label: 'Bahnschrift', tag: 'Condensed', cssFamily: 'Bahnschrift Local', url: '/fonts-win/bahnschrift.ttf', file: path.join(WIN_FONTS_DIR, 'bahnschrift.ttf') },

  // Playful, Rounded & Comic Pop
  { id: 'Fredoka', label: 'Fredoka Bold', tag: 'Playful', cssFamily: 'Fredoka Bold Local', url: '/fonts/Fredoka-Bold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Fredoka-Bold.ttf') },
  { id: 'Lilita One', label: 'Lilita One', tag: 'Chunky Pop', cssFamily: 'Lilita One Local', url: '/fonts/LilitaOne-Regular.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'LilitaOne-Regular.ttf') },
  { id: 'Luckiest Guy', label: 'Luckiest Guy', tag: 'Fun Bold', cssFamily: 'Luckiest Guy Local', url: '/fonts/LuckiestGuy-Regular.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'LuckiestGuy-Regular.ttf') },
  { id: 'Bangers', label: 'Bangers', tag: 'Comic', cssFamily: 'Bangers Local', url: '/fonts/Bangers-Regular.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Bangers-Regular.ttf') },
  { id: 'Bungee', label: 'Bungee', tag: 'Blocky', cssFamily: 'Bungee Local', url: '/fonts/Bungee-Regular.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Bungee-Regular.ttf') },

  // Editorial, Script & Coding Tech
  { id: 'Playfair Display Black', label: 'Playfair Display Black', tag: 'Luxury Serif', cssFamily: 'Playfair Display Black', url: '/fonts/PlayfairDisplay-Black.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'PlayfairDisplay-Black.ttf') },
  { id: 'Permanent Marker', label: 'Permanent Marker', tag: 'Marker', cssFamily: 'Permanent Marker Local', url: '/fonts/PermanentMarker-Regular.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'PermanentMarker-Regular.ttf') },
  { id: 'Charm', label: 'Charm Bold', tag: 'Script', cssFamily: 'Charm Bold Local', url: '/fonts/Charm-Bold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'Charm-Bold.ttf') },
  { id: 'UTM Kabel KT', label: 'UTM Kabel KT', tag: 'Geometric', cssFamily: 'UTM Kabel KT', url: '/fonts/UTM Kabel KT.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'UTM Kabel KT.ttf') },
  { id: 'JetBrains Mono', label: 'JetBrains Mono Bold', tag: 'Coding', cssFamily: 'JetBrains Mono Bold Local', url: '/fonts/JetBrainsMono-Bold.ttf', file: path.join(CONFIG.paths.fontsDir || '', 'JetBrainsMono-Bold.ttf') },

  // Windows System Classics
  { id: 'Arial Black', label: 'Arial Black', tag: 'Heavy', cssFamily: 'Arial Black Local', url: '/fonts-win/ariblk.ttf', file: path.join(WIN_FONTS_DIR, 'ariblk.ttf') },
  { id: 'Segoe UI Black', label: 'Segoe UI Black', tag: 'Heavy', cssFamily: 'Segoe UI Black Local', url: '/fonts-win/seguibl.ttf', file: path.join(WIN_FONTS_DIR, 'seguibl.ttf') },
  { id: 'Trebuchet MS', label: 'Trebuchet MS Bold', tag: 'Classic', cssFamily: 'Trebuchet Bold Local', url: '/fonts-win/trebucbd.ttf', file: path.join(WIN_FONTS_DIR, 'trebucbd.ttf') },
  { id: 'Verdana', label: 'Verdana Bold', tag: 'Classic', cssFamily: 'Verdana Bold Local', url: '/fonts-win/verdanab.ttf', file: path.join(WIN_FONTS_DIR, 'verdanab.ttf') },
  { id: 'Georgia', label: 'Georgia Bold', tag: 'Serif', cssFamily: 'Georgia Bold Local', url: '/fonts-win/georgiab.ttf', file: path.join(WIN_FONTS_DIR, 'georgiab.ttf') },
];

// Serve scenes directory for live HTML scene preview iframe
app.use('/scene-preview', express.static(path.join(STUDIO_ROOT, 'scenes')));

// === API: CONFIG & LOCAL RESOURCES ===
app.get('/api/config', (_req, res) => {
  const liveCfg = getLiveConfig();
  const studioSettings = loadStudioSettings();
  const activeChannels = studioSettings.channels;
  const channelIds = activeChannels.map((c) => c.id);

  const scenesDir = path.join(STUDIO_ROOT, 'scenes');
  const scenes = fs.existsSync(scenesDir)
    ? fs.readdirSync(scenesDir)
        .filter((f) => f.endsWith('.html'))
        .map((f) => ({ name: f, path: path.join(scenesDir, f) }))
    : [];

  const rootOutDir = path.join(STUDIO_ROOT, 'output');
  const sharedVideos = [];
  const sharedAudios = [];
  if (fs.existsSync(rootOutDir)) {
    for (const f of fs.readdirSync(rootOutDir)) {
      const full = path.join(rootOutDir, f);
      if (!fs.statSync(full).isFile()) continue;
      const lower = f.toLowerCase();
      if (lower.endsWith('.mp4')) sharedVideos.push({ name: f, path: full });
      if (lower.endsWith('.mp3') || lower.endsWith('.wav')) sharedAudios.push({ name: f, path: full });
    }
  }

  let mptSongs = [];
  if (liveCfg.paths.mptTasksDir) {
    const songsDir = path.resolve(liveCfg.paths.mptTasksDir, '..', '..', 'resource', 'songs');
    if (fs.existsSync(songsDir)) {
      mptSongs = fs.readdirSync(songsDir)
        .filter((f) => f.toLowerCase().endsWith('.mp3') || f.toLowerCase().endsWith('.wav'))
        .map((f) => ({ name: f, path: path.join(songsDir, f) }));
    }
  }

  const fonts = FONT_CATALOG.filter((f) => f.file && fs.existsSync(f.file)).map(({ id, label, tag, cssFamily, url }) => ({
    id,
    label,
    tag,
    cssFamily,
    url,
  }));

  const brollClips = [];
  const brollScanDirs = [
    { dir: SOLO_BROLL_DIR, prefix: '' },
    { dir: path.join(SOLO_BROLL_DIR, 'clips'), prefix: 'clips/' },
  ];
  for (const { dir, prefix } of brollScanDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).sort()) {
      if (!/\.(mp4|mov|webm|mkv)$/i.test(f)) continue;
      const full = path.join(dir, f);
      if (!fs.statSync(full).isFile()) continue;
      const st = fs.statSync(full);
      brollClips.push({
        name: prefix ? `${prefix}${f}` : f,
        path: full,
        size: st.size,
        sizeMb: (st.size / (1024 * 1024)).toFixed(1),
      });
    }
  }

  const channelAudios = {};
  for (const ch of activeChannels) {
    const list = [];
    const scanDirs = [
      path.join(CHANNELS_ROOT, ch.id),
      path.join(CHANNELS_ROOT, ch.id, '_bgm'),
      path.join(CHANNELS_ROOT, ch.id, 'bgm'),
    ];
    for (const d of scanDirs) {
      if (!fs.existsSync(d)) continue;
      for (const f of fs.readdirSync(d)) {
        const full = path.join(d, f);
        if (!fs.statSync(full).isFile()) continue;
        if (/\.(mp3|wav|m4a|ogg)$/i.test(f)) {
          list.push({ name: f, path: full });
        }
      }
    }
    channelAudios[ch.id] = list;
  }

  res.json({
    workspaceName: studioSettings.workspaceName,
    channels: activeChannels,
    channelIds,
    blueprints: Object.values(BLUEPRINT_TEMPLATES).map(({ id, label, format, duration, analyticsMode }) => ({
      id,
      label,
      format,
      duration,
      analyticsMode,
    })),
    safeZone: liveCfg.safeZone,
    video: liveCfg.video,
    whisper: liveCfg.whisper,
    fonts,
    scenes,
    sharedVideos,
    sharedAudios,
    channelAudios,
    brollDir: SOLO_BROLL_DIR,
    brollClips,
    sfxDir: liveCfg.paths.sfxDir || SFX_DIR,
    sfxList: listSfxCatalog(),
    mptSongs,
    channelDefaults: Object.fromEntries(channelIds.map((ch) => [ch, readChannelDefaults(ch)])),
  });
});

// === API: CENTRALIZED SETTINGS (API KEYS, CHANNELS/NICHES, PREFS, ENGINE) ===
function buildSettingsResponse() {
  const liveCfg = getLiveConfig();
  const studioSettings = loadStudioSettings();
  const envMap = readEnvMap();
  const effectiveStockKeys = loadStockApiKeys(liveCfg);

  const stockKeyInfo = (envName, providerId) => {
    const direct = String(envMap[envName] || '').trim();
    const effectiveCount = (effectiveStockKeys[providerId] || []).length;
    return {
      envName,
      hasDirectKey: Boolean(direct),
      masked: maskSecret(direct),
      effectiveConfigured: effectiveCount > 0,
      source: direct ? 'env' : effectiveCount > 0 ? 'mpt-fallback' : 'none',
    };
  };

  const pathChecks = {};
  for (const [k, resolved] of Object.entries(liveCfg.paths || {})) {
    pathChecks[k] = {
      raw: liveCfg.rawPaths?.[k] ?? '',
      resolved: resolved || '',
      exists: Boolean(resolved && fs.existsSync(resolved)),
    };
  }

  return {
    ok: true,
    workspaceName: studioSettings.workspaceName,
    updatedAt: studioSettings.updatedAt,
    stockProviders: {
      useMptFallback: studioSettings.stockProviders.useMptFallback,
      pexels: stockKeyInfo('PEXELS_API_KEY', 'pexels'),
      pixabay: stockKeyInfo('PIXABAY_API_KEY', 'pixabay'),
      coverr: stockKeyInfo('COVERR_API_KEY', 'coverr'),
      status: getProviderKeysStatus(effectiveStockKeys),
    },
    elevenlabs: getElevenLabsConfigSafe(),
    youtubeOAuth: getYouTubeOAuthSafe(),
    engine: {
      paths: liveCfg.rawPaths,
      pathChecks,
      whisper: liveCfg.whisper,
      video: liveCfg.video,
      safeZone: liveCfg.safeZone,
    },
    channels: studioSettings.channels,
    blueprints: BLUEPRINT_TEMPLATES,
  };
}

app.get('/api/settings', (_req, res) => {
  try {
    res.json(buildSettingsResponse());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/settings/api-keys', (req, res) => {
  try {
    const { stock, elevenlabs, youtubeOAuthJson } = req.body || {};

    if (stock && typeof stock === 'object') {
      const envUpdates = {};
      if (stock.pexelsApiKey !== undefined) envUpdates.PEXELS_API_KEY = stock.pexelsApiKey;
      if (stock.pixabayApiKey !== undefined) envUpdates.PIXABAY_API_KEY = stock.pixabayApiKey;
      if (stock.coverrApiKey !== undefined) envUpdates.COVERR_API_KEY = stock.coverrApiKey;
      if (Object.keys(envUpdates).length > 0) {
        updateEnvKeys(envUpdates);
      }
      if (stock.useMptFallback !== undefined) {
        saveStudioSettings({
          stockProviders: { useMptFallback: Boolean(stock.useMptFallback) },
        });
      }
    }

    if (elevenlabs && typeof elevenlabs === 'object') {
      updateElevenLabsConfig(elevenlabs);
    }

    if (youtubeOAuthJson !== undefined && String(youtubeOAuthJson).trim() !== '') {
      saveYouTubeOAuthJson(youtubeOAuthJson);
    }

    res.json(buildSettingsResponse());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/settings/test-key', async (req, res) => {
  try {
    const { provider, accountName = '' } = req.body || {};
    const liveCfg = getLiveConfig();

    if (provider === 'pexels') {
      const keys = loadStockApiKeys(liveCfg);
      if (!keys.pexels.length) return res.status(400).json({ ok: false, error: 'Pexels API key belum diatur.' });
      const items = await searchPexelsStock('city', { perPage: 1, keys });
      return res.json({ ok: true, message: `Pexels aktif (${items.length > 0 ? 'hasil ditemukan' : 'terhubung'}).` });
    }
    if (provider === 'pixabay') {
      const keys = loadStockApiKeys(liveCfg);
      if (!keys.pixabay.length) return res.status(400).json({ ok: false, error: 'Pixabay API key belum diatur.' });
      const items = await searchPixabayStock('nature', { perPage: 3, keys });
      return res.json({ ok: true, message: `Pixabay aktif (${items.length} sampel video).` });
    }
    if (provider === 'coverr') {
      const keys = loadStockApiKeys(liveCfg);
      if (!keys.coverr.length) return res.status(400).json({ ok: false, error: 'Coverr API key belum diatur.' });
      const items = await searchCoverrStock('city', { perPage: 2, keys });
      return res.json({ ok: true, message: `Coverr aktif (${items.length} sampel video).` });
    }
    if (provider === 'elevenlabs') {
      const elRaw = readElevenLabsConfigRaw();
      const apiKey = accountName && accountName !== 'default'
        ? String(elRaw.accounts?.[accountName] || '').trim()
        : String(elRaw.apiKey || '').trim();
      if (!apiKey) {
        return res.status(400).json({ ok: false, error: `API key ElevenLabs (${accountName || 'default'}) belum diisi.` });
      }
      const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
        headers: { 'xi-api-key': apiKey },
      });
      if (!r.ok) {
        const txt = await r.text().catch(() => '');
        return res.status(400).json({ ok: false, error: `ElevenLabs HTTP ${r.status}: ${txt.slice(0, 140)}` });
      }
      const data = await r.json();
      const used = Number(data.character_count || 0);
      const limit = Number(data.character_limit || 0);
      const remaining = Math.max(0, limit - used);
      return res.json({
        ok: true,
        tier: data.tier || 'unknown',
        used,
        limit,
        remaining,
        message: `Aktif (${data.tier || 'tier'}) — Sisa ${remaining.toLocaleString('id-ID')} / ${limit.toLocaleString('id-ID')} karakter`,
      });
    }

    return res.status(400).json({ ok: false, error: `Provider test tidak dikenal: ${provider}` });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.put('/api/settings/engine', (req, res) => {
  try {
    const { workspaceName, paths, whisper, video, safeZone } = req.body || {};
    const patch = {};
    if (workspaceName !== undefined) patch.workspaceName = String(workspaceName).trim() || 'PRO VIDEO STUDIO';
    patch.engineOverrides = {};
    if (paths && typeof paths === 'object') patch.engineOverrides.paths = paths;
    if (whisper && typeof whisper === 'object') patch.engineOverrides.whisper = whisper;
    if (video && typeof video === 'object') patch.engineOverrides.video = video;
    if (safeZone && typeof safeZone === 'object') patch.engineOverrides.safeZone = safeZone;

    saveStudioSettings(patch);
    res.json(buildSettingsResponse());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/settings/channels', (req, res) => {
  try {
    const { channels, syncDefaults = true } = req.body || {};
    if (!Array.isArray(channels) || channels.length === 0) {
      return res.status(400).json({ error: 'Minimal harus ada 1 channel aktif.' });
    }
    const saved = saveStudioSettings({ channels });
    ensureBaseChannelDirs();

    // Sync channelAccounts routing in elevenlabs-key.local.json if file exists or any elAccount set
    const routing = {};
    for (const ch of saved.channels) {
      if (ch.preferences?.elAccount) {
        routing[ch.id] = ch.preferences.elAccount;
      }
    }
    if (Object.keys(routing).length > 0) {
      try {
        updateElevenLabsConfig({ channelAccounts: routing });
      } catch {
        // non-fatal
      }
    }

    // Also mirror preferences to _channel-defaults.json so new episodes & "Preset Terakhir" match Settings immediately
    if (syncDefaults) {
      for (const ch of saved.channels) {
        if (ch.preferences) {
          writeChannelDefaults(ch.id, ch.preferences, 'settings');
        }
      }
    }

    res.json(buildSettingsResponse());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/settings/template/export', (_req, res) => {
  try {
    res.json(exportShareableTemplate());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/settings/template/import', (req, res) => {
  try {
    const { template, mode = 'merge' } = req.body || {};
    importShareableTemplate(template || req.body, { mode });
    ensureBaseChannelDirs();
    res.json(buildSettingsResponse());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: UPLOAD TO SHARED SOLO BUILDER B-ROLL BANK ===
const brollUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(SOLO_BROLL_DIR, { recursive: true });
      cb(null, SOLO_BROLL_DIR);
    },
    filename: (_req, file, cb) => {
      const safe = file.originalname.replace(/[^\w.\-()]+/g, '_');
      cb(null, safe);
    },
  }),
  limits: { fileSize: 500 * 1024 * 1024 },
});

app.post('/api/broll/upload', brollUpload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Tidak ada file B-roll diupload' });
    const brollClips = fs.readdirSync(SOLO_BROLL_DIR)
      .filter((f) => /\.(mp4|mov|webm|mkv)$/i.test(f))
      .sort()
      .map((f) => ({ name: f, path: path.join(SOLO_BROLL_DIR, f) }));
    res.json({
      ok: true,
      uploaded: { name: req.file.filename, path: req.file.path },
      brollClips,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

function extractEpisodeNumber(slug) {
  const m = String(slug || '').match(/^(?:video|ep|part)-?(\d+)(?:[-_]|$)/i) || String(slug || '').match(/^(\d+)-/);
  return m ? Number(m[1]) : null;
}

function getNextEpisodeNumber(channel) {
  const chDir = path.join(CHANNELS_ROOT, channel);
  if (!fs.existsSync(chDir)) return 1;
  let maxNum = 0;
  let dirCount = 0;
  for (const name of fs.readdirSync(chDir)) {
    if (name.startsWith('_') || NON_EPISODE_DIRS.has(name)) continue;
    const full = path.join(chDir, name);
    if (!fs.statSync(full).isDirectory()) continue;
    dirCount++;
    const num = extractEpisodeNumber(name);
    if (num !== null && num > maxNum) maxNum = num;
  }
  return maxNum > 0 ? maxNum + 1 : dirCount + 1;
}

// === API: LIST PROJECTS ===
app.get('/api/projects', (_req, res) => {
  const channelIds = getActiveChannelIds();
  const list = [];
  for (const channel of channelIds) {
    const chDir = path.join(CHANNELS_ROOT, channel);
    if (!fs.existsSync(chDir)) continue;
    for (const slug of fs.readdirSync(chDir)) {
      if (slug.startsWith('_') || NON_EPISODE_DIRS.has(slug)) continue;
      const epDir = path.join(chDir, slug);
      if (!fs.statSync(epDir).isDirectory()) continue;
      const state = readProjectState(channel, slug);
      if (!state) continue;
      list.push({
        channel,
        slug,
        episodeNum: extractEpisodeNumber(slug),
        title: state.project.title,
        hasWords: Boolean(state.wordsData?.words?.length),
        wordCount: state.wordsData?.word_count || 0,
        audioDuration: state.wordsData?.audio_duration || 0,
        hasFinal: state.outputs.length > 0,
        hasThumbnail: Boolean(state.thumbnailFile),
        hasPublishPack: Boolean(state.publishPack?.content?.trim()),
        updatedAt: state.project.updatedAt,
      });
    }
  }
  // Sort newest sequence number first; fallback to updatedAt descending
  list.sort((a, b) => {
    const aHas = typeof a.episodeNum === 'number';
    const bHas = typeof b.episodeNum === 'number';
    if (aHas && bHas && a.episodeNum !== b.episodeNum) return b.episodeNum - a.episodeNum;
    if (aHas !== bHas) return aHas ? -1 : 1;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
  res.json({
    projects: list,
    nextNumbers: Object.fromEntries(channelIds.map((ch) => [ch, getNextEpisodeNumber(ch)])),
  });
});

// === API: CREATE PROJECT ===
app.post('/api/projects', (req, res) => {
  try {
    const { channel, title, slug: rawSlug } = req.body || {};
    const channelIds = getActiveChannelIds();
    if (!channelIds.includes(channel)) {
      return res.status(400).json({ error: `Channel harus salah satu dari: ${channelIds.join(', ')}` });
    }
    const chCfg = getChannelConfig(channel);
    const baseSlug = sanitizeSlug(rawSlug || title);
    if (!baseSlug) return res.status(400).json({ error: 'Judul atau slug tidak valid' });

    const existingNum = extractEpisodeNumber(baseSlug);
    let slug = baseSlug;
    let displayTitle = (title || baseSlug).trim();
    if (existingNum === null) {
      const nextNum = getNextEpisodeNumber(channel);
      const padNum = String(nextNum).padStart(2, '0');
      if (channel === 'daily-psychology' || chCfg?.blueprint === 'shorts-stock') {
        slug = `video-${padNum}-${baseSlug}`;
        if (!/^video\s+\d+/i.test(displayTitle)) {
          displayTitle = `Video ${nextNum} — ${displayTitle}`;
        }
      } else {
        slug = `ep-${padNum}-${baseSlug}`;
        if (!/^(ep|video|#)\s*\d+/i.test(displayTitle)) {
          displayTitle = `Ep ${padNum} — ${displayTitle}`;
        }
      }
    }

    const epDir = getEpisodeDir(channel, slug);
    fs.mkdirSync(path.join(epDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(epDir, 'output'), { recursive: true });
    fs.mkdirSync(path.join(epDir, 'previews'), { recursive: true });

    const projPath = path.join(epDir, 'project.json');
    if (!fs.existsSync(projPath)) {
      const proj = defaultProject(channel, slug, epDir);
      proj.title = displayTitle;
      fs.writeFileSync(projPath, JSON.stringify(proj, null, 2), 'utf8');
    }
    const scriptPath = path.join(epDir, 'script.txt');
    if (!fs.existsSync(scriptPath)) {
      fs.writeFileSync(scriptPath, '', 'utf8');
    }

    res.status(201).json(readProjectState(channel, slug));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: GET PROJECT ===
app.get('/api/projects/:channel/:slug', (req, res) => {
  try {
    const state = readProjectState(req.params.channel, req.params.slug);
    if (!state) return res.status(404).json({ error: 'Episode tidak ditemukan' });
    res.json(state);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: UPDATE PROJECT & SCRIPT ===
app.put('/api/projects/:channel/:slug', (req, res) => {
  try {
    const { channel, slug } = req.params;
    const epDir = getEpisodeDir(channel, slug);
    if (!fs.existsSync(epDir)) return res.status(404).json({ error: 'Episode tidak ditemukan' });

    const { project, script } = req.body || {};
    if (project) {
      const merged = {
        ...readProjectState(channel, slug).project,
        ...project,
        channel,
        slug,
        updatedAt: new Date().toISOString(),
      };
      fs.writeFileSync(path.join(epDir, 'project.json'), JSON.stringify(merged, null, 2), 'utf8');
      writeChannelDefaults(channel, merged, slug);
    }
    if (typeof script === 'string') {
      fs.writeFileSync(path.join(epDir, 'script.txt'), script, 'utf8');
    }
    res.json(readProjectState(channel, slug));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: APPLY LAST SAVED CHANNEL DEFAULTS TO CURRENT EPISODE ===
app.post('/api/projects/:channel/:slug/apply-channel-defaults', (req, res) => {
  try {
    const { channel, slug } = req.params;
    const state = readProjectState(channel, slug);
    if (!state) return res.status(404).json({ error: 'Episode tidak ditemukan' });
    const saved = readChannelDefaults(channel);
    if (!saved || !Object.keys(saved.prefs || {}).length) {
      return res.status(404).json({ error: `Belum ada preferensi tersimpan untuk channel ${channel}.` });
    }
    const merged = {
      ...state.project,
      ...saved.prefs,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(state.epDir, 'project.json'), JSON.stringify(merged, null, 2), 'utf8');
    res.json({
      appliedFrom: saved.updatedFromSlug,
      state: readProjectState(channel, slug),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: UPDATE WORDS.JSON ===
app.put('/api/projects/:channel/:slug/words', (req, res) => {
  try {
    const { channel, slug } = req.params;
    const epDir = getEpisodeDir(channel, slug);
    const wordsPath = path.join(epDir, 'words.json');
    const existing = fs.existsSync(wordsPath) ? JSON.parse(fs.readFileSync(wordsPath, 'utf8')) : {};
    const { words } = req.body || {};
    if (!Array.isArray(words)) return res.status(400).json({ error: 'words must be an array' });

    const cleaned = words
      .map((w) => ({
        word: String(w.word || '').trim(),
        start: Number(Number(w.start || 0).toFixed(3)),
        end: Number(Number(w.end || 0).toFixed(3)),
      }))
      .filter((w) => w.word.length > 0);

    const payload = {
      ...existing,
      word_count: cleaned.length,
      words: cleaned,
    };
    fs.writeFileSync(wordsPath, JSON.stringify(payload, null, 2), 'utf8');
    res.json({ wordsData: payload });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: UPDATE PUBLISH-PACK.MD ===
app.put('/api/projects/:channel/:slug/publish-pack', (req, res) => {
  try {
    const { channel, slug } = req.params;
    const epDir = getEpisodeDir(channel, slug);
    if (!fs.existsSync(epDir)) return res.status(404).json({ error: 'Episode tidak ditemukan' });

    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const publishPackPath = path.join(epDir, 'publish-pack.md');
    fs.writeFileSync(publishPackPath, content, 'utf8');
    res.json({
      publishPack: {
        path: publishPackPath,
        content,
        mtime: fs.statSync(publishPackPath).mtimeMs,
      },
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: UPLOAD ASSET (MULTER) ===
const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    try {
      const epDir = getEpisodeDir(req.params.channel, req.params.slug);
      const assetsDir = path.join(epDir, 'assets');
      fs.mkdirSync(assetsDir, { recursive: true });
      cb(null, assetsDir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]+/g, '_');
    cb(null, safeName);
  },
});
const upload = multer({ storage, limits: { fileSize: 512 * 1024 * 1024 } });

app.post('/api/projects/:channel/:slug/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Tidak ada file yang diupload' });
    const { channel, slug } = req.params;
    const kind = String(req.query.kind || req.body?.kind || 'asset');
    const state = readProjectState(channel, slug);
    const proj = state.project;
    const filePath = req.file.path;

    if (kind === 'video') proj.videoPath = filePath;
    else if (kind === 'audio') proj.audioPath = filePath;
    else if (kind === 'bgm') {
      proj.bgmPath = filePath;
      proj.bgmStart = 0;
    }
    else if (kind === 'thumbBg') proj.thumbnail.bgPath = filePath;

    proj.updatedAt = new Date().toISOString();
    fs.writeFileSync(path.join(state.epDir, 'project.json'), JSON.stringify(proj, null, 2), 'utf8');
    if (kind === 'bgm') {
      writeChannelDefaults(channel, proj, slug);
    }
    res.json({
      uploaded: { name: req.file.filename, path: filePath, size: req.file.size, kind },
      state: readProjectState(channel, slug),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: TRIM LEADING & TRAILING SILENCE ON VO AUDIO (SEAMLESS LOOP) ===
function probeAudioDuration(filePath) {
  const res = spawnSync(CONFIG.paths.ffmpeg, ['-i', filePath], { encoding: 'utf8' });
  const m = String(res.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  return Number((Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])).toFixed(3));
}

app.post('/api/projects/:channel/:slug/trim-audio-silence', (req, res) => {
  try {
    const { channel, slug } = req.params;
    const state = readProjectState(channel, slug);
    if (!state) return res.status(404).json({ error: 'Episode tidak ditemukan' });

    const { project, epDir } = state;
    if (project.useVideoAudio) {
      return res.status(400).json({ error: 'Mode Video Jadi aktif — trim hening hanya untuk file Audio VO (.mp3/.wav).' });
    }
    const audioPath = project.audioPath;
    if (!audioPath || !fs.existsSync(audioPath)) {
      return res.status(400).json({ error: 'Pilih atau upload file Audio VO (.mp3/.wav) terlebih dahulu.' });
    }
    const ext = path.extname(audioPath).toLowerCase();
    if (!['.mp3', '.wav', '.m4a', '.ogg'].includes(ext)) {
      return res.status(400).json({ error: `Format audio ${ext} tidak didukung untuk trim hening.` });
    }

    const noiseDb = String(req.body?.noiseDb || '-42dB');
    const keepLead = Math.max(0, Math.min(0.1, Number(req.body?.keepLead ?? 0.01)));
    const keepTrail = Math.max(0, Math.min(0.15, Number(req.body?.keepTrail ?? 0.03)));

    const totalDur = probeAudioDuration(audioPath);
    if (totalDur <= 0.6) {
      return res.status(400).json({ error: 'Durasi audio terlalu pendek atau tidak terbaca.' });
    }

    const det = spawnSync(
      CONFIG.paths.ffmpeg,
      ['-i', audioPath, '-af', `silencedetect=noise=${noiseDb}:d=0.03`, '-f', 'null', '-'],
      { encoding: 'utf8' }
    );
    const stderr = String(det.stderr || '');
    const starts = [...stderr.matchAll(/silence_start:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
    const ends = [...stderr.matchAll(/silence_end:\s*([0-9.]+)/g)].map((m) => Number(m[1]));

    const lead = starts.length && ends.length && starts[0] <= 0.03 ? ends[0] : 0;
    let trail = 0;
    if (starts.length) {
      if (starts.length > ends.length) {
        trail = Math.max(0, totalDur - starts[starts.length - 1]);
      } else if (ends.length && ends[ends.length - 1] >= totalDur - 0.06) {
        trail = Math.max(0, totalDur - starts[starts.length - 1]);
      }
    }

    const cutStart = lead > 0.04 ? Math.max(0, Number((lead - keepLead).toFixed(3))) : 0;
    const cutEnd = trail > 0.06 ? Math.max(0, Number((trail - keepTrail).toFixed(3))) : 0;
    const trimEnd = Number((totalDur - cutEnd).toFixed(3));

    if ((cutStart <= 0 && cutEnd <= 0) || trimEnd - cutStart < 0.5) {
      return res.json({
        trimmed: {
          changed: false,
          oldDuration: totalDur,
          newDuration: totalDur,
          trimmedStart: 0,
          trimmedEnd: 0,
        },
        state,
      });
    }

    const outDur = Number((trimEnd - cutStart).toFixed(3));
    const fadeOutSt = Math.max(0, Number((outDur - 0.015).toFixed(3)));
    const af = `afade=t=in:st=0:d=0.008,afade=t=out:st=${fadeOutSt.toFixed(3)}:d=0.015`;
    const tmpOut = `${audioPath.slice(0, -ext.length)}.__trim_tmp${ext}`;

    const ffArgs = ['-y', '-i', audioPath, '-ss', cutStart.toFixed(3), '-to', trimEnd.toFixed(3), '-af', af];
    if (ext === '.mp3') ffArgs.push('-c:a', 'libmp3lame', '-b:a', '192k', tmpOut);
    else ffArgs.push(tmpOut);

    const cutRes = spawnSync(CONFIG.paths.ffmpeg, ffArgs, { encoding: 'utf8' });
    if (cutRes.status !== 0 || !fs.existsSync(tmpOut) || fs.statSync(tmpOut).size < 1000) {
      try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
      return res.status(500).json({ error: `FFmpeg gagal memangkas audio: ${String(cutRes.stderr || '').slice(-300)}` });
    }

    fs.renameSync(tmpOut, audioPath);
    const newDur = probeAudioDuration(audioPath) || outDur;

    // Keep existing words.json in sync if user already ran Align earlier
    const wordsPath = path.join(epDir, 'words.json');
    if (fs.existsSync(wordsPath)) {
      try {
        const wData = JSON.parse(fs.readFileSync(wordsPath, 'utf8'));
        if (Array.isArray(wData.words)) {
          wData.words = wData.words.map((w) => {
            const s = Math.max(0, Math.min(newDur, Number((Number(w.start || 0) - cutStart).toFixed(3))));
            const e = Math.max(s + 0.05, Math.min(newDur, Number((Number(w.end || 0) - cutStart).toFixed(3))));
            return { ...w, start: s, end: Number(Math.min(newDur, e).toFixed(3)) };
          });
          wData.audio_duration = newDur;
          fs.writeFileSync(wordsPath, JSON.stringify(wData, null, 2), 'utf8');
        }
      } catch {
        // ignore words sync error
      }
    }

    res.json({
      trimmed: {
        changed: true,
        oldDuration: totalDur,
        newDuration: newDur,
        trimmedStart: cutStart,
        trimmedEnd: cutEnd,
      },
      state: readProjectState(channel, slug),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: RUN CLI JOBS (align | render-clean | finish | thumbnail) ===
app.post('/api/projects/:channel/:slug/jobs/:type', (req, res) => {
  try {
    const { channel, slug, type } = req.params;
    const state = readProjectState(channel, slug);
    if (!state) return res.status(404).json({ error: 'Episode tidak ditemukan' });

    const { project, epDir } = state;
    const outDir = path.join(epDir, 'output');
    fs.mkdirSync(outDir, { recursive: true });

    if (type === 'align') {
      const alignAudioSrc = project.useVideoAudio ? project.videoPath : project.audioPath;
      if (!alignAudioSrc || !fs.existsSync(alignAudioSrc)) {
        return res.status(400).json({
          error: project.useVideoAudio
            ? 'Pilih atau upload Video Jadi (.mp4) terlebih dahulu.'
            : 'Pilih atau upload file Audio VO (.mp3/.wav) terlebih dahulu.',
        });
      }
      const liveCfg = getLiveConfig();
      const chCfg = getChannelConfig(channel);
      const scriptPath = path.join(epDir, 'script.txt');
      const wordsOut = path.join(epDir, 'words.json');
      const args = [
        path.join(STUDIO_ROOT, 'engine', 'align.py'),
        '--audio', alignAudioSrc,
        '--out', wordsOut,
        '--model', liveCfg.whisper.defaultModel || 'base',
        '--lang', chCfg?.language || liveCfg.whisper.defaultLang || 'id',
      ];
      if (fs.existsSync(scriptPath) && fs.readFileSync(scriptPath, 'utf8').trim()) {
        args.push('--script', scriptPath);
      }
      if (!project.useVideoAudio) {
        args.push('--trim-silence');
      }
      if (channel === 'daily-psychology' || channel === 'solo-builder') {
        args.push('--keep-punct');
      }
      const job = createJob('align', channel, slug, liveCfg.paths.python, args, (code) => {
        if (code === 0 && fs.existsSync(wordsOut)) {
          const wData = JSON.parse(fs.readFileSync(wordsOut, 'utf8'));
          return { wordsData: wData };
        }
        return null;
      });
      return res.json({ jobId: job.id });
    }

    if (type === 'render-clean') {
      if (!project.scenePath || !fs.existsSync(project.scenePath)) {
        return res.status(400).json({ error: 'Pilih file HTML Scene terlebih dahulu.' });
      }
      const dur = Number(req.body?.duration || project.renderDuration || state.wordsData?.audio_duration || 23.0);
      const bannerTheme = String(req.body?.bannerTheme ?? project.bannerTheme ?? '').trim();
      const bannerShape = String(req.body?.bannerShape ?? project.bannerShape ?? '').trim();
      const outFile = path.join(outDir, `${slug}_Clean_9x16.mp4`);
      const args = [
        path.join(STUDIO_ROOT, 'render.mjs'),
        '--scene', project.scenePath,
        '--fps', String(CONFIG.video.fps || 30),
        '--duration', String(dur),
        '--out', outFile,
      ];
      if (bannerTheme) {
        args.push('--banner-theme', bannerTheme);
      }
      if (bannerShape) {
        args.push('--banner-shape', bannerShape);
      }
      const job = createJob('render-clean', channel, slug, process.execPath, args, (code) => {
        if (code === 0 && fs.existsSync(outFile)) {
          const fresh = readProjectState(channel, slug);
          fresh.project.videoPath = outFile;
          fresh.project.updatedAt = new Date().toISOString();
          fs.writeFileSync(path.join(epDir, 'project.json'), JSON.stringify(fresh.project, null, 2), 'utf8');
          try {
            syncEpisodeExportToDrive({ channel, slug, epDir, outFile });
          } catch (err) {
            console.warn('[Studio] GDrive export sync skipped:', err.message);
          }
          return { outFile };
        }
        return null;
      });
      return res.json({ jobId: job.id });
    }

    if (type === 'assemble') {
      const reqBeats = Array.isArray(req.body?.beats) ? req.body.beats : project.beats || [];
      const punchZoom = req.body?.punchZoom !== undefined ? Boolean(req.body.punchZoom) : project.assemblePunchZoom !== false;
      const transition = String(req.body?.transition ?? project.assembleTransition ?? 'random');
      const transitionDur = Number(req.body?.transitionDur ?? project.assembleTransitionDur ?? 0.25);
      const normalized = [];
      for (const b of reqBeats) {
        if (!b?.clip || !fs.existsSync(b.clip)) continue;
        const start = Number(b.start || 0);
        const end = Number(b.end || 0);
        const duration = end > start ? Number((end - start).toFixed(3)) : Number(b.duration || 0);
        if (duration <= 0.25) continue;
        normalized.push({
          clip: b.clip,
          duration,
          trimStart: Math.max(0, Number(b.trimStart || 0)),
          punchZoom: b.punchZoom !== undefined ? Boolean(b.punchZoom) : punchZoom,
        });
      }
      if (normalized.length === 0) {
        return res.status(400).json({ error: 'Pilih minimal 1 klip Shot dengan durasi valid sebelum merakit.' });
      }
      const assetsDir = path.join(epDir, 'assets');
      fs.mkdirSync(assetsDir, { recursive: true });
      const specPath = path.join(epDir, '_assemble_spec.json');
      const outFile = path.join(assetsDir, `${slug}_Assembled_Raw.mp4`);
      fs.writeFileSync(
        specPath,
        JSON.stringify(
          {
            width: CONFIG.video.width || 1080,
            height: CONFIG.video.height || 1920,
            fps: CONFIG.video.fps || 30,
            punchZoom,
            zoomFactor: 1.13,
            transition,
            transitionDur,
            beats: normalized,
          },
          null,
          2
        ),
        'utf8'
      );
      const args = [path.join(STUDIO_ROOT, 'engine', 'assemble.mjs'), '--spec', specPath, '--out', outFile];
      const job = createJob('assemble', channel, slug, process.execPath, args, (code) => {
        if (code === 0 && fs.existsSync(outFile)) {
          const fresh = readProjectState(channel, slug);
          fresh.project.videoPath = outFile;
          if (fresh.project.audioPath && fs.existsSync(fresh.project.audioPath)) {
            fresh.project.useVideoAudio = false;
          }
          fresh.project.beats = reqBeats;
          fresh.project.assemblePunchZoom = punchZoom;
          fresh.project.assembleTransition = transition;
          fresh.project.assembleTransitionDur = transitionDur;
          fresh.project.updatedAt = new Date().toISOString();
          fs.writeFileSync(path.join(epDir, 'project.json'), JSON.stringify(fresh.project, null, 2), 'utf8');
          try {
            syncEpisodeExportToDrive({ channel, slug, epDir, outFile });
          } catch (err) {
            console.warn('[Studio] GDrive export sync skipped:', err.message);
          }
          return { outFile };
        }
        return null;
      });
      return res.json({ jobId: job.id });
    }

    if (type === 'finish') {
      if (!project.videoPath || !fs.existsSync(project.videoPath)) {
        return res.status(400).json({ error: 'Video sumber belum dipilih atau belum dirender.' });
      }
      const useVideoAudio = Boolean(project.useVideoAudio || !project.audioPath);
      if (!useVideoAudio && !fs.existsSync(project.audioPath)) {
        return res.status(400).json({ error: 'Audio VO belum dipilih.' });
      }
      const wordsPath = path.join(epDir, 'words.json');
      const hasBgm = Boolean(!project.useVideoAudio && project.bgmPath && fs.existsSync(project.bgmPath));
      const outName = hasBgm ? `${slug}_Final_WithBGM_9x16.mp4` : `${slug}_Final_9x16.mp4`;
      const outFile = path.join(outDir, outName);

      const capScope = resolveCapScope(project);
      const capOn =
        project.capEnabled !== false &&
        project.capMode !== 'off' &&
        project.capMode !== 'none';
      const args = [
        path.join(STUDIO_ROOT, 'engine', 'finish.mjs'),
        '--video', project.videoPath,
        '--out', outFile,
        '--hook-dur', String(project.hookDur ?? 3.0),
        '--hook-y', String(project.hookY ?? 250),
        '--hook-font', project.hookFont || 'Be Vietnam Pro Bold',
        '--hook-size', String(project.hookSize ?? 66),
        '--cap-mode', capOn ? (project.capMode || 'single') : 'off',
        '--cap-scope', capScope,
        '--cap-hook-sec', String(project.capHookSec ?? 3.0),
        '--cap-cta-sec', String(project.capCtaSec ?? 4.0),
        '--cap-pos', project.capPos || 'lower-mid',
        '--cap-font', project.capFont || 'Be Vietnam Pro Bold',
        '--cap-size', String(project.capSize ?? (project.capMode === 'group' ? 62 : 78)),
        '--cap-opacity', String(project.capOpacity ?? 100),
        '--cap-glow', project.capGlow === false ? 'off' : 'on',
        '--cap-box', project.capBox ? 'on' : 'off',
        '--cap-broll-only', capScope === 'broll' ? 'on' : 'off',
        '--bgm-vol', String(project.bgmVol ?? 0.2),
        '--bgm-start', String(project.bgmStart ?? 0),
        '--bgm-duck', project.bgmDuck === false ? 'off' : 'on',
        '--loudnorm', project.loudnorm === false ? 'off' : 'on',
        '--auto-sfx', project.autoSfx === false ? 'off' : 'on',
        '--replace-fade', String(project.replaceFade ?? 0.15),
        '--fade-out', String(project.fadeOut ?? 2.0),
        '--pad-end', String(project.padEnd ?? 0.4),
      ];
      if (useVideoAudio) {
        args.push('--use-video-audio');
      } else {
        args.push('--audio', project.audioPath);
      }
      if (project.hook && project.hook.trim()) {
        args.push('--hook', project.hook.trim());
        args.push('--hook-style', project.hookStyle || 'brush');
        args.push('--hook-anim', project.hookAnim || 'pop');
        args.push('--channel', channel);
        if (project.hookBadge && project.hookBadge.trim()) {
          args.push('--hook-badge', project.hookBadge.trim());
        }
      }
      if (capOn && fs.existsSync(wordsPath)) {
        args.push('--words', wordsPath);
      }
      if (hasBgm) {
        args.push('--bgm', project.bgmPath);
      }
      if (Array.isArray(project.replaces)) {
        for (const rep of project.replaces) {
          if (rep.clip && fs.existsSync(rep.clip) && Number(rep.end) > Number(rep.start)) {
            const z = Number(rep.zoom || 1.0);
            const oy = Math.round(Number(rep.offsetY || 0));
            const ss = Math.max(0, Number(rep.clipStart || 0));
            const parts = [];
            if (z !== 1.0) parts.push(`zoom:${z.toFixed(2)}`);
            if (oy !== 0) parts.push(`y:${oy}`);
            if (ss > 0) parts.push(`ss:${ss.toFixed(2)}`);
            const meta = parts.length ? `;${parts.join(';')}` : '';
            args.push('--replace', `${Number(rep.start).toFixed(2)}-${Number(rep.end).toFixed(2)}${meta}=${rep.clip}`);
          }
        }
      }
      if (Array.isArray(project.overlays)) {
        for (const ov of project.overlays) {
          if (ov.file && fs.existsSync(ov.file) && Number(ov.end) > Number(ov.start)) {
            const x = Math.round(Number(ov.x || 0));
            const y = Math.round(Number(ov.y || 0));
            const parts = [];
            if (x !== 0) parts.push(`x:${x}`);
            if (y !== 0) parts.push(`y:${y}`);
            const meta = parts.length ? `;${parts.join(';')}` : '';
            args.push('--overlay', `${Number(ov.start).toFixed(2)}-${Number(ov.end).toFixed(2)}${meta}=${ov.file}`);
          }
        }
      }
      if (Array.isArray(project.sfxCues)) {
        for (const cue of project.sfxCues) {
          if (cue?.name) {
            args.push('--sfx', `${Number(cue.time || 0).toFixed(2)}:${cue.name}:${Number(cue.vol ?? 0.45).toFixed(2)}`);
          }
        }
      }

      const renderSig = buildFinishSignature(project, state.wordsData);
      const job = createJob('finish', channel, slug, process.execPath, args, (code) => {
        if (code === 0 && fs.existsSync(outFile)) {
          const fresh = readProjectState(channel, slug);
          fresh.project.lastFinishSignature = renderSig;
          fresh.project.lastFinishFile = outFile;
          fresh.project.lastFinishAt = new Date().toISOString();
          fs.writeFileSync(path.join(epDir, 'project.json'), JSON.stringify(fresh.project, null, 2), 'utf8');
          try {
            syncEpisodeExportToDrive({ channel, slug, epDir, outFile });
          } catch (err) {
            console.warn('[Studio] GDrive export sync skipped:', err.message);
          }
          return { outFile };
        }
        return null;
      });
      return res.json({ jobId: job.id });
    }

    if (type === 'thumbnail') {
      const t = project.thumbnail || {};
      const outFile = path.join(epDir, 'thumbnail_9x16.png');
      const reqFrameTime = Number(t.frameTime ?? 4.0);
      let bgSrc = t.bgPath || '';
      let effFrameTime = reqFrameTime;

      if (!bgSrc) {
        // 1) If frameTime falls inside an active B-Roll / Flow Replace slot, extract cleanly from that clip!
        const hitRep = Array.isArray(project.replaces)
          ? project.replaces.find(
              (r) =>
                r?.clip &&
                fs.existsSync(r.clip) &&
                reqFrameTime >= Number(r.start || 0) &&
                reqFrameTime <= Number(r.end || 0)
            )
          : null;
        if (hitRep) {
          bgSrc = hitRep.clip;
          const ss = Math.max(0, Number(hitRep.clipStart || 0));
          effFrameTime = Math.max(0, Number((ss + (reqFrameTime - Number(hitRep.start || 0))).toFixed(3)));
        } else {
          // 2) Else if frameTime falls inside a Rakit Shot beat, extract directly from that shot clip!
          const hitBeat = Array.isArray(project.beats)
            ? project.beats.find(
                (b) =>
                  b?.clip &&
                  fs.existsSync(b.clip) &&
                  reqFrameTime >= Number(b.start || 0) &&
                  reqFrameTime <= Number(b.end || 0)
              )
            : null;
          if (hitBeat) {
            bgSrc = hitBeat.clip;
            effFrameTime = Math.max(
              0,
              Number((Number(hitBeat.trimStart || 0) + (reqFrameTime - Number(hitBeat.start || 0))).toFixed(3))
            );
          } else {
            bgSrc = project.videoPath || '';
          }
        }
      }

      const hasValidBg = Boolean(
        bgSrc &&
          fs.existsSync(bgSrc) &&
          (() => {
            try {
              return fs.statSync(bgSrc).size > 1024;
            } catch {
              return false;
            }
          })()
      );
      if (!hasValidBg) {
        return res.status(400).json({
          error:
            'Video utama (Clean MP4) belum selesai dirender sehingga frame tidak bisa diambil. Jalankan "Render HTML" terlebih dahulu atau upload foto background manual.',
        });
      }

      const args = [
        path.join(STUDIO_ROOT, 'engine', 'thumbnail.mjs'),
        '--out', outFile,
        '--frame-time', String(effFrameTime),
        '--bg-pos', t.bgPos || '50% 42%',
        '--zoom', String(t.zoom ?? 1.0),
        '--align', t.align || 'left',
      ];
      args.push('--bg', bgSrc);
      if (t.line1) args.push('--line1', t.line1);
      if (t.line2) args.push('--line2', t.line2);
      if (t.line3) args.push('--line3', t.line3);
      if (t.badge) args.push('--badge', t.badge);
      if (t.noBrain) args.push('--no-brain');

      const job = createJob('thumbnail', channel, slug, process.execPath, args, (code) => {
        if (code === 0 && fs.existsSync(outFile)) {
          try {
            syncEpisodeExportToDrive({ channel, slug, epDir, outFile });
          } catch (err) {
            console.warn('[Studio] GDrive thumbnail sync skipped:', err.message);
          }
          return { outFile, mtime: Date.now() };
        }
        return null;
      });
      return res.json({ jobId: job.id });
    }

    if (type === 'reel-overlays' || type === 'reel-anim' || type === 'reel-assemble' || type === 'reel-build-chapter') {
      const timelineFile = path.basename(String(req.body?.timelineFile || ''));
      if (!/^timeline-.*\.json$/i.test(timelineFile)) {
        return res.status(400).json({ error: 'timelineFile tidak valid (harus timeline-*.json)' });
      }
      const timelinePath = path.join(epDir, timelineFile);
      if (!fs.existsSync(timelinePath)) {
        return res.status(404).json({ error: `Timeline tidak ditemukan: ${timelineFile}` });
      }
      const segOut = getReelSegmentOutPath(epDir, timelineFile);
      fs.mkdirSync(path.dirname(segOut), { recursive: true });

      if (type === 'reel-overlays') {
        const args = [path.join(STUDIO_ROOT, 'tools', 'render-reel-overlays.mjs'), '--timeline', timelinePath];
        const job = createJob(type, channel, slug, process.execPath, args, (code) => (code === 0 ? { timelineFile } : null));
        return res.json({ jobId: job.id });
      }
      if (type === 'reel-anim') {
        const args = [path.join(STUDIO_ROOT, 'tools', 'render-reel-anim.mjs'), '--spec', timelinePath];
        if (req.body?.skipExisting !== false) args.push('--skip-existing');
        const job = createJob(type, channel, slug, process.execPath, args, (code) => (code === 0 ? { timelineFile } : null));
        return res.json({ jobId: job.id });
      }
      if (type === 'reel-assemble') {
        const args = [path.join(STUDIO_ROOT, 'tools', 'assemble-reel.mjs'), '--timeline', timelinePath, '--out', segOut];
        const job = createJob(type, channel, slug, process.execPath, args, (code) =>
          code === 0 && fs.existsSync(segOut) ? { outFile: segOut, timelineFile } : null
        );
        return res.json({ jobId: job.id });
      }
      // reel-build-chapter: overlays -> anim (--skip-existing) -> assemble
      const steps = [
        {
          label: `Render Overlays (${timelineFile})`,
          cmd: process.execPath,
          args: [path.join(STUDIO_ROOT, 'tools', 'render-reel-overlays.mjs'), '--timeline', timelinePath],
        },
        {
          label: `Render Animasi 2D (${timelineFile})`,
          cmd: process.execPath,
          args: [
            path.join(STUDIO_ROOT, 'tools', 'render-reel-anim.mjs'),
            '--spec',
            timelinePath,
            ...(req.body?.forceAnim ? [] : ['--skip-existing']),
          ],
        },
        {
          label: `Assemble Segmen (${path.basename(segOut)})`,
          cmd: process.execPath,
          args: [path.join(STUDIO_ROOT, 'tools', 'assemble-reel.mjs'), '--timeline', timelinePath, '--out', segOut],
        },
      ];
      const job = createJobSequence(type, channel, slug, steps, (code) =>
        code === 0 && fs.existsSync(segOut) ? { outFile: segOut, timelineFile } : null
      );
      return res.json({ jobId: job.id });
    }

    if (type === 'reel-stitch') {
      const opening = req.body?.opening === 'opt1' ? 'opt1' : 'opt2';
      const mode = req.body?.mode === 'youtube' ? 'youtube' : 'copy';
      const args = [
        path.join(STUDIO_ROOT, 'tools', 'stitch-reel.mjs'),
        '--ep', epDir,
        '--opening', opening,
        '--mode', mode,
      ];
      const job = createJob(type, channel, slug, process.execPath, args, (code) => {
        if (code !== 0) return null;
        const st = readReelEconomyState(epDir);
        const m = st.masters.find((x) => x.opening === opening && (mode === 'youtube' ? x.name.includes('youtube') : !x.name.includes('youtube'))) || st.masters[0];
        return m?.exists ? { outFile: m.path, opening, mode } : { opening, mode };
      });
      return res.json({ jobId: job.id });
    }

    return res.status(400).json({ error: `Unknown job type: ${type}` });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: REEL ECONOMY LONG-FORM STATE, ZERO-REUSE AUDIT & REVIEW NOTES ===
app.get('/api/projects/:channel/:slug/reel-economy', (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    if (!fs.existsSync(epDir)) return res.status(404).json({ error: 'Episode tidak ditemukan' });
    res.json(readReelEconomyState(epDir));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:channel/:slug/reel-review', (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    if (!fs.existsSync(epDir)) return res.status(404).json({ error: 'Episode tidak ditemukan' });
    res.json(readReelReview(epDir));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/projects/:channel/:slug/reel-review', (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    if (!fs.existsSync(epDir)) return res.status(404).json({ error: 'Episode tidak ditemukan' });
    const saved = writeReelReview(epDir, req.body || {});
    res.json(saved);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: REEL ECONOMY LIVE AUDIO STEM MIXER (READ STEMS + FAST --AUDIO-ONLY REMUX) ===
function resolveSafeTimelineFile(epDir, timelineFile) {
  const clean = path.basename(String(timelineFile || ''));
  if (!/^timeline-[a-z0-9._-]+\.json$/i.test(clean)) {
    throw new Error('Nama file timeline tidak valid');
  }
  const full = path.join(epDir, clean);
  if (!fs.existsSync(full)) {
    throw new Error(`Timeline tidak ditemukan: ${clean}`);
  }
  return { clean, full };
}

app.get('/api/projects/:channel/:slug/reel-audio/:timelineFile', (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    if (!fs.existsSync(epDir)) return res.status(404).json({ error: 'Episode tidak ditemukan' });
    const { clean, full } = resolveSafeTimelineFile(epDir, req.params.timelineFile);
    const tl = JSON.parse(fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, ''));

    const resolveRel = (rel) => {
      if (!rel) return '';
      const p = path.resolve(epDir, String(rel));
      return fs.existsSync(p) ? p : '';
    };

    const sfxList = (Array.isArray(tl.sfx) ? tl.sfx : []).map((cue, idx) => {
      const resolvedPath = resolveRel(cue.file);
      return {
        index: idx,
        time: Number(cue.time || 0),
        db: Number(cue.db ?? -12),
        file: String(cue.file || ''),
        resolvedPath,
        name: cue.file ? path.basename(String(cue.file)) : '',
        note: String(cue.note || ''),
      };
    });

    res.json({
      timelineFile: clean,
      chapterTitle: tl.chapterTitle || clean,
      segmentPath: getReelSegmentOutPath(epDir, clean),
      voPath: resolveRel(tl.vo),
      bgmPath: resolveRel(tl.bgm),
      bgmName: tl.bgm ? path.basename(String(tl.bgm)) : '',
      bgmStart: Number(tl.bgmStart || 0),
      bgmDb: Number(tl.bgmDb ?? -22),
      bgmFadeIn: Number(tl.bgmFadeIn ?? 1.4),
      bgmFadeOut: Number(tl.bgmFadeOut ?? 1.6),
      vinylPath: resolveRel(tl.vinylBed),
      vinylDb: Number(tl.vinylDb ?? -40),
      silenceDrops: Array.isArray(tl.silenceDrops) ? tl.silenceDrops : [],
      sfx: sfxList,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:channel/:slug/reel-audio/:timelineFile/apply', (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    if (!fs.existsSync(epDir)) return res.status(404).json({ error: 'Episode tidak ditemukan' });
    const { clean, full } = resolveSafeTimelineFile(epDir, req.params.timelineFile);
    const body = req.body || {};
    const bgmDb = Number(body.bgmDb);
    const bgmStart = Math.max(0, Number(body.bgmStart ?? 0));
    const vinylDb = Number(body.vinylDb ?? -41);
    const sfxDbOffset = Number(body.sfxDbOffset || 0);
    const applySfxToAll = Boolean(body.applySfxToAll);

    if (!Number.isFinite(bgmDb) || bgmDb < -50 || bgmDb > 6) {
      return res.status(400).json({ error: 'Nilai bgmDb tidak valid (-50..+6 dB)' });
    }
    if (!Number.isFinite(sfxDbOffset) || sfxDbOffset < -24 || sfxDbOffset > 24) {
      return res.status(400).json({ error: 'Nilai sfxDbOffset tidak valid (-24..+24 dB)' });
    }

    const assembleScript = path.join(STUDIO_ROOT, 'tools', 'assemble-reel.mjs');
    const remuxed = [];
    const t0 = Date.now();

    const updateAndRemux = (tlFile, isPrimary) => {
      const tlPath = path.join(epDir, tlFile);
      const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8').replace(/^\uFEFF/, ''));
      if (isPrimary) {
        tl.bgmDb = Number(bgmDb.toFixed(1));
        tl.bgmStart = Number(bgmStart.toFixed(1));
        if (Number.isFinite(vinylDb)) tl.vinylDb = Number(vinylDb.toFixed(1));
        if (Array.isArray(tl.silenceDrops) && tl.silenceDrops.length > 0) {
          const gentleDrop = Number((tl.bgmDb - 6).toFixed(1));
          tl.silenceDrops = tl.silenceDrops.map((d) => ({ ...d, db: gentleDrop }));
        }
      }
      if (Math.abs(sfxDbOffset) >= 0.05 && Array.isArray(tl.sfx)) {
        tl.sfx = tl.sfx.map((cue) => {
          const prev = Number(cue.db ?? -12);
          const next = Math.max(-36, Math.min(6, Number((prev + sfxDbOffset).toFixed(1))));
          return { ...cue, db: next };
        });
      }
      fs.writeFileSync(tlPath, JSON.stringify(tl, null, 2) + '\n', 'utf8');

      const segPath = getReelSegmentOutPath(epDir, tlFile);
      if (fs.existsSync(segPath)) {
        const r = spawnSync(
          process.execPath,
          [assembleScript, '--timeline', tlPath, '--out', segPath, '--audio-only'],
          { cwd: STUDIO_ROOT, encoding: 'utf8', windowsHide: true }
        );
        if (r.status !== 0) {
          throw new Error(`Remux --audio-only gagal untuk ${tlFile}: ${(r.stderr || r.stdout || '').slice(-300)}`);
        }
        remuxed.push(path.basename(segPath));
      }
    };

    updateAndRemux(clean, true);
    if (applySfxToAll && Math.abs(sfxDbOffset) >= 0.05) {
      const allTl = fs
        .readdirSync(epDir)
        .filter((f) => /^timeline-.*\.json$/i.test(f) && f !== clean)
        .sort();
      for (const other of allTl) {
        updateAndRemux(other, false);
      }
    }

    res.json({
      ok: true,
      timelineFile: clean,
      bgmDb: Number(bgmDb.toFixed(1)),
      bgmStart: Number(bgmStart.toFixed(1)),
      vinylDb: Number(vinylDb.toFixed(1)),
      sfxDbOffset: Number(sfxDbOffset.toFixed(1)),
      remuxed,
      elapsedSec: Number(((Date.now() - t0) / 1000).toFixed(1)),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: JOB LOG STREAM (SSE) ===
app.get('/api/jobs/:jobId/stream', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job tidak ditemukan' });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  // Replay buffered logs
  for (const entry of job.logs) {
    res.write(`event: log\ndata: ${JSON.stringify(entry)}\n\n`);
  }

  if (job.status !== 'running') {
    res.write(`event: done\ndata: ${JSON.stringify({ status: job.status, exitCode: job.exitCode, result: job.result })}\n\n`);
    res.end();
    return;
  }

  job.clients.add(res);
  req.on('close', () => {
    job.clients.delete(res);
  });
});

// === API: STOCK PICKER (5 PROVIDERS + AGENT-CURATED PER BEAT) ===
function getLiveStockApiKeys() {
  return loadStockApiKeys(getLiveConfig());
}

function listEpisodeStockClips(epDir) {
  const clipsDir = path.join(epDir, 'clips');
  if (!fs.existsSync(clipsDir)) return [];
  return fs
    .readdirSync(clipsDir)
    .filter((f) => /\.(mp4|mov|webm)$/i.test(f))
    .sort()
    .map((name) => {
      const fullPath = path.join(clipsDir, name);
      const st = fs.statSync(fullPath);
      return { name, path: fullPath, sizeMb: (st.size / (1024 * 1024)).toFixed(1) };
    });
}

app.get('/api/stock/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const source = String(req.query.source || 'all');
    const orientation = String(req.query.orientation || 'portrait');
    const page = Math.max(1, Number(req.query.page || 1));
    if (!q) return res.status(400).json({ error: 'Kata kunci pencarian kosong' });

    const liveKeys = getLiveStockApiKeys();
    const items = await searchAllStock(q, {
      source,
      orientation,
      page,
      perPage: 8,
      keys: liveKeys,
    });
    res.json({ items, keys: getProviderKeysStatus(liveKeys) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:channel/:slug/stock', (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    const clipsDir = path.join(epDir, 'clips');
    fs.mkdirSync(clipsDir, { recursive: true });
    const qFile = path.join(epDir, 'stock-queries.json');
    let presets = [];
    if (fs.existsSync(qFile)) {
      try {
        presets = JSON.parse(fs.readFileSync(qFile, 'utf-8'));
      } catch {
        presets = [];
      }
    }
    const curatedFile = path.join(epDir, 'stock-curated.json');
    let curated = null;
    if (fs.existsSync(curatedFile)) {
      try {
        curated = JSON.parse(fs.readFileSync(curatedFile, 'utf-8'));
      } catch {
        curated = null;
      }
    }
    res.json({
      clipsDir,
      clips: listEpisodeStockClips(epDir),
      presets,
      curated,
      keys: getProviderKeysStatus(getLiveStockApiKeys()),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

const ALLOWED_STOCK_HOST_RE =
  /^https:\/\/(player\.vimeo\.com|videos\.pexels\.com|cdn\.pixabay\.com|pixabay\.com|.+pexels\.com|cdn\.coverr\.co|coverr\.co|upload\.wikimedia\.org|archive\.org|.+\.archive\.org)\//i;

app.post('/api/projects/:channel/:slug/stock/download', async (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    const clipsDir = path.join(epDir, 'clips');
    fs.mkdirSync(clipsDir, { recursive: true });
    const beat = Math.max(1, Math.min(20, Number(req.body?.shot || req.body?.beat || 1)));
    const src = String(req.body?.source || 'stock').replace(/[^a-z0-9]/gi, '');
    const id = String(req.body?.id || Date.now()).replace(/[^a-z0-9_-]/gi, '').slice(0, 48);
    const fileUrl = String(req.body?.url || '');
    if (!ALLOWED_STOCK_HOST_RE.test(fileUrl)) {
      return res.status(400).json({ error: 'URL sumber stok tidak diizinkan' });
    }
    const dlRes = await fetch(fileUrl, {
      headers: { 'User-Agent': 'PRO-Shorts-Studio/1.0 (local-video-studio)' },
      redirect: 'follow',
    });
    if (!dlRes.ok) throw new Error(`Gagal download stok HTTP ${dlRes.status}`);
    const contentType = String(dlRes.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await dlRes.arrayBuffer());
    const shotTag = String(beat).padStart(2, '0');
    const filename = `shot${shotTag}_${src}_${id}.mp4`;
    const outPath = path.join(clipsDir, filename);

    const needsConvert =
      /\.(webm|ogv|ogg|mkv)(\?|$)/i.test(fileUrl) ||
      contentType.includes('webm') ||
      contentType.includes('ogg');

    if (needsConvert && CONFIG.paths.ffmpeg && fs.existsSync(CONFIG.paths.ffmpeg)) {
      const tmpPath = path.join(clipsDir, `_tmp_${Date.now()}_${id}.webm`);
      fs.writeFileSync(tmpPath, buf);
      try {
        const conv = spawnSync(
          CONFIG.paths.ffmpeg,
          [
            '-y',
            '-i', tmpPath,
            '-c:v', 'libx264',
            '-pix_fmt', 'yuv420p',
            '-crf', '19',
            '-preset', 'veryfast',
            '-movflags', '+faststart',
            '-c:a', 'aac',
            '-b:a', '128k',
            outPath,
          ],
          { encoding: 'utf8', timeout: 120000 }
        );
        if (conv.status !== 0 || !fs.existsSync(outPath)) {
          throw new Error(`Konversi WebM→MP4 gagal: ${(conv.stderr || '').slice(-200)}`);
        }
      } finally {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      }
    } else {
      fs.writeFileSync(outPath, buf);
    }

    res.json({ ok: true, filename, converted: needsConvert, clipsDir, clips: listEpisodeStockClips(epDir) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/projects/:channel/:slug/stock/clip', (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    const name = path.basename(String(req.body?.name || ''));
    const target = path.join(epDir, 'clips', name);
    if (name && fs.existsSync(target)) fs.unlinkSync(target);
    res.json({ ok: true, clips: listEpisodeStockClips(epDir) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

const flowClipUpload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      try {
        const epDir = getEpisodeDir(req.params.channel, req.params.slug);
        const clipsDir = path.join(epDir, 'clips');
        fs.mkdirSync(clipsDir, { recursive: true });
        cb(null, clipsDir);
      } catch (err) {
        cb(err);
      }
    },
    filename: (req, file, cb) => {
      const s1 = Math.max(1, Number(req.query.s1 || 1));
      const s2Raw = Number(req.query.s2 || 0);
      const s1Tag = String(s1).padStart(2, '0');
      const pairTag = s2Raw > s1 ? `flow_s${s1Tag}-${String(s2Raw).padStart(2, '0')}` : `flow_s${s1Tag}`;
      const ext = (path.extname(file.originalname || '') || '.mp4').toLowerCase();
      const rawBase = path
        .basename(file.originalname || 'flow', ext)
        .replace(/^flow_s\d+(?:-\d+)?_/i, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40) || 'clip';
      cb(null, `${pairTag}_${rawBase}${ext}`);
    },
  }),
  limits: { fileSize: 512 * 1024 * 1024 },
});

app.post('/api/projects/:channel/:slug/stock/upload-flow', flowClipUpload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Tidak ada file klip Google Flow yang diupload' });
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    res.json({
      ok: true,
      filename: req.file.filename,
      path: req.file.path,
      clips: listEpisodeStockClips(epDir),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: CHANNEL ANALYTICS, RETENTION, CSV/ZIP IMPORT & OAUTH ===
const analyticsReportUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

app.get('/api/analytics/summary', (_req, res) => {
  try {
    res.json({ ok: true, summary: getAllChannelsAnalyticsSummary() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/analytics/:channel', (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    if (!isValidChannel(ch)) return res.status(400).json({ error: `Unknown channel: ${ch}` });
    res.json(buildChannelDashboard(ch));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/analytics/:channel/sync', async (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    if (!isValidChannel(ch)) return res.status(400).json({ error: `Unknown channel: ${ch}` });
    const chCfg = getChannelConfig(ch);
    if (chCfg?.analyticsMode === 'csv') {
      return res.status(400).json({ error: `${chCfg.label || ch} memakai mode import CSV Meta/TikTok.` });
    }
    const days = Number(req.body?.days || 28);
    await syncYouTubeChannel(ch, days);
    res.json({ ok: true, dashboard: buildChannelDashboard(ch) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/analytics/:channel/videos/:videoId/retention', async (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    const videoId = String(req.params.videoId || '').trim();
    if (!isValidChannel(ch)) return res.status(400).json({ error: `Unknown channel: ${ch}` });
    if (!videoId) return res.status(400).json({ error: 'videoId kosong' });
    const force = req.query.force === '1' || req.query.force === 'true';
    const retention = await getVideoRetention(ch, videoId, { force });
    res.json({ ok: true, retention });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/analytics/:channel/import-csv', analyticsReportUpload.single('file'), (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    if (!isValidChannel(ch)) return res.status(400).json({ error: `Unknown channel: ${ch}` });
    if (!req.file?.buffer) return res.status(400).json({ error: 'Tidak ada file CSV/ZIP yang diupload.' });
    const imported = importReportBuffer(ch, req.file.buffer, req.file.originalname || 'report.csv');
    res.json({ ok: true, imported, dashboard: buildChannelDashboard(ch) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/analytics/:channel/import-from-reports', (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    if (!isValidChannel(ch)) return res.status(400).json({ error: `Unknown channel: ${ch}` });
    const relPath = String(req.body?.relPath || '');
    const imported = importReportFromDisk(ch, relPath);
    res.json({ ok: true, imported, dashboard: buildChannelDashboard(ch) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/youtube/oauth/start', (req, res) => {
  try {
    const account = String(req.query.account || '');
    const chCfg = getChannelConfig(account);
    if (!chCfg || chCfg.analyticsMode === 'csv') {
      return res.status(400).json({ error: 'Pilih channel YouTube yang valid untuk OAuth.' });
    }
    const session = createOAuthSession(account);
    if (req.query.json === '1') {
      return res.json({ ok: true, authUrl: session.authUrl });
    }
    res.redirect(session.authUrl);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/youtube/oauth/callback', async (req, res) => {
  try {
    const result = await completeOAuthCallback({
      code: String(req.query.code || ''),
      state: String(req.query.state || ''),
      error: req.query.error ? String(req.query.error) : '',
    });
    res.status(200).send(`<!doctype html>
<html><body style="font-family:system-ui,sans-serif;max-width:520px;margin:60px auto;padding:24px;background:#0a0f1c;color:#f8fafc;border-radius:14px;border:1px solid #1e293b;">
  <h2 style="color:#4ade80;margin-top:0;">YouTube Berhasil Terhubung!</h2>
  <p>Channel Studio: <strong>${result.accountId}</strong></p>
  <p>YouTube: <strong>${result.channelTitle}</strong> (${result.customUrl || '-'})</p>
  <p>Subscribers: <strong>${result.subscribers.toLocaleString('id-ID')}</strong></p>
  <p style="color:#94a3b8;font-size:13px;">Scope aktif: ${result.scopes.length} izin. Tab ini bisa ditutup — Studio akan otomatis menyegarkan status koneksi.</p>
  <script>try{window.opener&&window.opener.postMessage({type:'pss_oauth_done',accountId:${JSON.stringify(result.accountId)}},'*');}catch{}</script>
</body></html>`);
  } catch (err) {
    res.status(400).send(`<!doctype html>
<html><body style="font-family:system-ui,sans-serif;max-width:520px;margin:60px auto;padding:24px;background:#0a0f1c;color:#f8fafc;border-radius:14px;border:1px solid #7f1d1d;">
  <h2 style="color:#f87171;margin-top:0;">Gagal Menghubungkan YouTube</h2>
  <pre style="white-space:pre-wrap;color:#fecaca;">${String(err.message || err)}</pre>
  <p style="color:#94a3b8;font-size:13px;">Silakan tutup tab ini dan coba lagi dari halaman Analytics Studio.</p>
</body></html>`);
  }
});

// === API: YOUTUBE DRAFT UPLOAD (RESUMABLE + THUMBNAIL + PUBLISH LOG) ===
const ytUploadJobs = new Map();

app.get('/api/projects/:channel/:slug/youtube-upload/ready', async (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    const slug = String(req.params.slug || '');
    const forceRefresh = req.query.refreshPlaylists === '1';
    const epDir = getEpisodeDir(ch, slug);
    const account = getAccountSummary(ch);
    const assets = listUploadableAssets(epDir);
    const history = getEpisodePublishHistory(ch, slug);
    const plInfo = account.connected
      ? await listYouTubePlaylists(ch, { forceRefresh })
      : { playlists: [], defaultPlaylistId: '', error: '' };
    res.json({
      ok: true,
      account,
      assets,
      history,
      playlists: plInfo.playlists,
      defaultPlaylistId: plInfo.defaultPlaylistId,
      playlistError: plInfo.error || '',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/youtube/playlists/:channel/default', (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    const playlistId = String(req.body?.playlistId || '');
    saveChannelDefaultPlaylist(ch, playlistId);
    res.json({ ok: true, channel: ch, defaultPlaylistId: playlistId });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

const customThumbUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

app.post('/api/projects/:channel/:slug/youtube-upload/thumbnail', customThumbUpload.single('file'), (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    const slug = String(req.params.slug || '');
    const epDir = getEpisodeDir(ch, slug);
    if (!req.file?.buffer) {
      return res.status(400).json({ error: 'Tidak ada file gambar thumbnail yang diupload.' });
    }
    const origExt = path.extname(req.file.originalname || '').toLowerCase();
    const ext = ['.png', '.jpg', '.jpeg', '.webp'].includes(origExt) ? origExt : '.png';
    const baseClean = path
      .basename(req.file.originalname || 'custom', origExt)
      .replace(/[^a-zA-Z0-9-_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'gpt';
    const fileName = `thumbnail_custom_${baseClean}${ext}`;
    const targetPath = path.join(epDir, fileName);
    fs.mkdirSync(epDir, { recursive: true });
    fs.writeFileSync(targetPath, req.file.buffer);

    const assets = listUploadableAssets(epDir);
    res.json({
      ok: true,
      uploaded: { name: fileName, path: targetPath, sizeKB: Math.round(req.file.buffer.length / 1024) },
      assets,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:channel/:slug/youtube-upload', (req, res) => {
  try {
    const ch = String(req.params.channel || '');
    const slug = String(req.params.slug || '');
    const chCfg = getChannelConfig(ch);
    if (!chCfg || chCfg.analyticsMode === 'csv') {
      return res.status(400).json({ error: `Channel ${chCfg?.label || ch} tidak memakai YouTube Upload API.` });
    }
    const epDir = getEpisodeDir(ch, slug);
    const {
      videoPath = '',
      thumbnailPath = '',
      title = '',
      description = '',
      tags = '',
      categoryId = '27',
      publishAt = null,
      playlistId = '',
      playlistTitle = '',
    } = req.body || {};

    if (!videoPath || !isAllowedPath(videoPath) || !fs.existsSync(videoPath)) {
      return res.status(400).json({ error: 'File video MP4 tidak ditemukan atau path tidak valid.' });
    }
    if (thumbnailPath && (!isAllowedPath(thumbnailPath) || !fs.existsSync(thumbnailPath))) {
      return res.status(400).json({ error: 'File thumbnail tidak ditemukan atau path tidak valid.' });
    }
    if (!String(title).trim()) {
      return res.status(400).json({ error: 'Judul video wajib diisi sebelum upload.' });
    }

    const jobId = `ytup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const job = {
      jobId,
      channel: ch,
      slug,
      epDir,
      status: 'running',
      stage: 'init',
      pct: 1,
      uploadedBytes: 0,
      totalBytes: fs.statSync(videoPath).size,
      message: 'Menyiapkan upload YouTube...',
      result: null,
      error: null,
      startedAt: new Date().toISOString(),
    };
    ytUploadJobs.set(jobId, job);

    // Keep last 40 jobs in memory
    if (ytUploadJobs.size > 40) {
      const oldestKey = ytUploadJobs.keys().next().value;
      if (oldestKey) ytUploadJobs.delete(oldestKey);
    }

    uploadYouTubeDraft({
      channel: ch,
      slug,
      videoPath,
      thumbnailPath,
      title,
      description,
      tags,
      categoryId,
      publishAt,
      playlistId,
      playlistTitle,
      onProgress: (p) => {
        job.stage = p.stage || job.stage;
        job.pct = p.pct ?? job.pct;
        job.uploadedBytes = p.uploadedBytes ?? job.uploadedBytes;
        job.totalBytes = p.totalBytes ?? job.totalBytes;
        job.message = p.message || job.message;
      },
    })
      .then((result) => {
        job.status = 'done';
        job.stage = 'done';
        job.pct = 100;
        job.result = result;
        job.message = `Berhasil diupload sebagai ${result.privacyStatus.toUpperCase()} (${result.videoId})`;
      })
      .catch((err) => {
        job.status = 'error';
        job.error = err.message || String(err);
        job.message = `Gagal: ${job.error}`;
      });

    res.json({ ok: true, jobId });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/youtube-upload/:jobId/status', (req, res) => {
  const job = ytUploadJobs.get(String(req.params.jobId || ''));
  if (!job) return res.status(404).json({ error: 'Upload job tidak ditemukan.' });
  res.json({
    ok: true,
    jobId: job.jobId,
    status: job.status,
    stage: job.stage,
    pct: job.pct,
    uploadedBytes: job.uploadedBytes,
    totalBytes: job.totalBytes,
    message: job.message,
    result: job.result,
    error: job.error,
  });
});

// === API: OPEN FOLDER / REVEAL FILE IN OS FILE EXPLORER ===
app.post('/api/open-folder', (req, res) => {
  try {
    const rawPath = String(req.body?.path || '');
    if (!rawPath || !isAllowedPath(rawPath) || !fs.existsSync(rawPath)) {
      return res.status(404).json({ error: 'File atau folder tidak ditemukan' });
    }
    const resolved = path.resolve(rawPath);
    const stat = fs.statSync(resolved);
    if (process.platform === 'win32') {
      if (stat.isFile()) {
        const child = spawn('explorer.exe', [`/select,"${resolved}"`], {
          detached: true,
          stdio: 'ignore',
          windowsVerbatimArguments: true,
        });
        child.unref();
      } else {
        const child = spawn('explorer.exe', [resolved], {
          detached: true,
          stdio: 'ignore',
        });
        child.unref();
      }
    } else {
      const targetDir = stat.isFile() ? path.dirname(resolved) : resolved;
      const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
      const child = spawn(opener, [targetDir], { detached: true, stdio: 'ignore' });
      child.unref();
    }
    res.json({ ok: true, opened: resolved });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: LOCAL MEDIA STREAMING WITH HTTP RANGE (206) ===
app.get('/api/media', (req, res) => {
  const rawPath = String(req.query.path || '');
  if (!rawPath || !isAllowedPath(rawPath) || !fs.existsSync(rawPath)) {
    return res.status(404).send('Media tidak ditemukan');
  }
  const stat = fs.statSync(rawPath);
  if (!stat.isFile()) return res.status(400).send('Bukan file');

  const ext = path.extname(rawPath).toLowerCase();
  const contentType = MIME_MAP[ext] || 'application/octet-stream';
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : Math.min(start + 2 * 1024 * 1024 - 1, fileSize - 1);
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(rawPath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(rawPath).pipe(res);
  }
});

// Serve built React app in production mode (`npm run studio`)
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/fonts/') || req.path.startsWith('/scene-preview/')) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[PRO-Shorts-Studio] Local Server ready at http://127.0.0.1:${PORT}`);
  console.log(`[PRO-Shorts-Studio] Shared Channels Root: ${CHANNELS_ROOT}`);
});

