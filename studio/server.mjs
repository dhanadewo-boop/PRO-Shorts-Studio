import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig, STUDIO_ROOT } from '../engine/config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = loadConfig();
const PORT = Number(process.env.STUDIO_PORT || 4321);

const CHANNELS = ['solo-builder', 'daily-psychology'];
const CHANNELS_ROOT = path.join(STUDIO_ROOT, 'channels');
const DIST_DIR = path.join(__dirname, 'web', 'dist');

// Ensure base channel directories & shared Solo Builder B-roll bank exist
const SOLO_BROLL_DIR = path.join(CHANNELS_ROOT, 'solo-builder', '_broll');
for (const ch of CHANNELS) {
  fs.mkdirSync(path.join(CHANNELS_ROOT, ch), { recursive: true });
}
fs.mkdirSync(SOLO_BROLL_DIR, { recursive: true });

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
  if (!CHANNELS.includes(channel)) throw new Error(`Unknown channel: ${channel}`);
  const safeSlug = sanitizeSlug(slug);
  if (!safeSlug) throw new Error('Invalid episode slug');
  return path.join(CHANNELS_ROOT, channel, safeSlug);
}

function isAllowedPath(targetPath) {
  if (!targetPath) return false;
  const resolved = path.resolve(targetPath);
  const allowedRoots = [
    path.resolve(STUDIO_ROOT),
    CONFIG.paths.mptTasksDir ? path.resolve(CONFIG.paths.mptTasksDir) : '',
    CONFIG.paths.fontsDir ? path.resolve(CONFIG.paths.fontsDir) : '',
  ].filter(Boolean);
  // Also allow MPT resource/songs folder for BGM playback
  if (CONFIG.paths.mptTasksDir) {
    allowedRoots.push(path.resolve(CONFIG.paths.mptTasksDir, '..', '..', 'resource'));
  }
  return allowedRoots.some((root) => resolved.toLowerCase().startsWith(root.toLowerCase()));
}

function buildFinishSignature(project, wordsData) {
  if (!project) return '';
  const payload = {
    videoPath: project.videoPath || '',
    useVideoAudio: Boolean(project.useVideoAudio),
    audioPath: project.useVideoAudio ? '' : (project.audioPath || ''),
    bgmPath: project.useVideoAudio ? '' : (project.bgmPath || ''),
    hook: (project.hook || '').trim(),
    hookDur: Number(project.hookDur ?? 3.0),
    hookY: Number(project.hookY ?? 250),
    hookFont: project.hookFont || 'Be Vietnam Pro Bold',
    hookSize: Number(project.hookSize ?? 66),
    capMode: project.capMode || 'single',
    capPos: project.capPos || 'lower-mid',
    capFont: project.capFont || 'Be Vietnam Pro Bold',
    capSize: Number(project.capSize ?? (project.capMode === 'group' ? 62 : 78)),
    capOpacity: Number(project.capOpacity ?? 100),
    capGlow: project.capGlow !== false,
    bgmVol: project.useVideoAudio ? 0 : Number(project.bgmVol ?? 0.2),
    bgmStart: project.useVideoAudio ? 0 : Number(Number(project.bgmStart ?? 0).toFixed(2)),
    fadeOut: project.useVideoAudio ? 0 : Number(project.fadeOut ?? 2.0),
    padEnd: project.useVideoAudio ? 0 : Number(project.padEnd ?? 0.4),
    replaces: (Array.isArray(project.replaces) ? project.replaces : []).map((r) => ({
      start: Number(Number(r.start || 0).toFixed(2)),
      end: Number(Number(r.end || 0).toFixed(2)),
      clip: r.clip || '',
    })),
    words: (wordsData?.words || []).map((w) => [
      String(w.word || ''),
      Number(Number(w.start || 0).toFixed(3)),
      Number(Number(w.end || 0).toFixed(3)),
    ]),
  };
  return JSON.stringify(payload);
}

function defaultProject(channel, slug, epDir) {
  const isPsych = channel === 'daily-psychology';
  const proj = {
    channel,
    slug,
    title: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    scenePath: '',
    renderDuration: 23.0,
    videoPath: '',
    useVideoAudio: false,
    audioPath: '',
    bgmPath: '',
    hook: '',
    hookDur: 3.0,
    hookY: 250,
    hookFont: 'Be Vietnam Pro Bold',
    hookSize: 66,
    capMode: 'single',
    capPos: isPsych ? 'lower-mid' : 'bottom',
    capFont: 'Be Vietnam Pro Bold',
    capSize: 78,
    capOpacity: 100,
    capGlow: true,
    bgmVol: 0.2,
    bgmStart: 0,
    fadeOut: 2.0,
    padEnd: 0.4,
    replaces: [],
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
    project = { ...defaultProject(channel, slug, epDir), ...saved };
    project.thumbnail = { ...defaultProject(channel, slug, epDir).thumbnail, ...(saved.thumbnail || {}) };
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

  // Backfill lastFinishSignature for episodes already rendered before signature tracking existed
  const latestFinal = outputs.find((o) => /final/i.test(o.name));
  if (latestFinal && !project.lastFinishSignature) {
    const updatedMs = project.updatedAt ? new Date(project.updatedAt).getTime() : 0;
    if (latestFinal.mtime >= updatedMs - 5000) {
      project.lastFinishSignature = buildFinishSignature(project, wordsData);
      project.lastFinishFile = latestFinal.path;
    }
  }

  return {
    project,
    script,
    wordsData,
    assets,
    outputs,
    thumbnailFile,
    publishPack,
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

  let mptTasks = [];
  if (CONFIG.paths.mptTasksDir && fs.existsSync(CONFIG.paths.mptTasksDir)) {
    mptTasks = fs.readdirSync(CONFIG.paths.mptTasksDir)
      .map((name) => {
        const full = path.join(CONFIG.paths.mptTasksDir, name);
        const st = fs.statSync(full);
        return { name, path: full, isDir: st.isDirectory(), mtime: st.mtimeMs };
      })
      .filter((x) => x.isDir)
      .sort((a, b) => b.mtime - a.mtime)
      .slice(0, 30)
      .map(({ name, path: p }) => ({ name, path: p }));
  }

  let mptSongs = [];
  if (CONFIG.paths.mptTasksDir) {
    const songsDir = path.resolve(CONFIG.paths.mptTasksDir, '..', '..', 'resource', 'songs');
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

  const brollClips = fs.existsSync(SOLO_BROLL_DIR)
    ? fs.readdirSync(SOLO_BROLL_DIR)
        .filter((f) => /\.(mp4|mov|webm|mkv)$/i.test(f))
        .sort()
        .map((f) => ({ name: f, path: path.join(SOLO_BROLL_DIR, f) }))
    : [];

  res.json({
    channels: CHANNELS,
    safeZone: CONFIG.safeZone,
    video: CONFIG.video,
    fonts,
    scenes,
    sharedVideos,
    sharedAudios,
    brollDir: SOLO_BROLL_DIR,
    brollClips,
    mptTasks,
    mptSongs,
  });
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

// === API: LIST PROJECTS ===
app.get('/api/projects', (_req, res) => {
  const list = [];
  for (const channel of CHANNELS) {
    const chDir = path.join(CHANNELS_ROOT, channel);
    if (!fs.existsSync(chDir)) continue;
    for (const slug of fs.readdirSync(chDir)) {
      if (slug.startsWith('_')) continue;
      const epDir = path.join(chDir, slug);
      if (!fs.statSync(epDir).isDirectory()) continue;
      const state = readProjectState(channel, slug);
      if (!state) continue;
      list.push({
        channel,
        slug,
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
  list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  res.json({ projects: list });
});

// === API: CREATE PROJECT ===
app.post('/api/projects', (req, res) => {
  try {
    const { channel, title, slug: rawSlug } = req.body || {};
    if (!CHANNELS.includes(channel)) {
      return res.status(400).json({ error: 'Channel harus solo-builder atau daily-psychology' });
    }
    const slug = sanitizeSlug(rawSlug || title);
    if (!slug) return res.status(400).json({ error: 'Judul atau slug tidak valid' });

    const epDir = getEpisodeDir(channel, slug);
    fs.mkdirSync(path.join(epDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(epDir, 'output'), { recursive: true });
    fs.mkdirSync(path.join(epDir, 'previews'), { recursive: true });

    const projPath = path.join(epDir, 'project.json');
    if (!fs.existsSync(projPath)) {
      const proj = defaultProject(channel, slug, epDir);
      if (title) proj.title = title.trim();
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
    }
    if (typeof script === 'string') {
      fs.writeFileSync(path.join(epDir, 'script.txt'), script, 'utf8');
    }
    res.json(readProjectState(channel, slug));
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
    res.json({
      uploaded: { name: req.file.filename, path: filePath, size: req.file.size, kind },
      state: readProjectState(channel, slug),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// === API: IMPORT FROM MPT TASK FOLDER ===
app.post('/api/projects/:channel/:slug/import-mpt', (req, res) => {
  try {
    const { channel, slug } = req.params;
    const { taskName } = req.body || {};
    if (!taskName) return res.status(400).json({ error: 'taskName diperlukan' });

    const taskDir = path.join(CONFIG.paths.mptTasksDir, path.basename(taskName));
    if (!fs.existsSync(taskDir)) return res.status(404).json({ error: 'Folder MPT tidak ditemukan' });

    const state = readProjectState(channel, slug);
    const proj = state.project;
    const files = fs.readdirSync(taskDir);

    const combined = path.join(taskDir, 'combined-1.mp4');
    if (fs.existsSync(combined)) proj.videoPath = combined;

    const mp3s = files.filter((f) => f.toLowerCase().endsWith('.mp3'));
    const voFile = mp3s.find((f) => /elevenlabs|voice|vo|audio/i.test(f)) || mp3s[0];
    if (voFile) proj.audioPath = path.join(taskDir, voFile);

    const bgmFile = mp3s.find((f) => f !== voFile);
    if (bgmFile) proj.bgmPath = path.join(taskDir, bgmFile);

    const scriptJson = path.join(taskDir, 'script.json');
    if (fs.existsSync(scriptJson)) {
      const sj = JSON.parse(fs.readFileSync(scriptJson, 'utf8'));
      const text = sj.script || sj.params?.video_script || '';
      if (text) fs.writeFileSync(path.join(state.epDir, 'script.txt'), text, 'utf8');
    }

    // Grab any extra Google Flow mp4 clips in the MPT task folder
    const extraClips = files
      .filter((f) => f.toLowerCase().endsWith('.mp4') && f !== 'combined-1.mp4' && !/final/i.test(f))
      .map((f) => path.join(taskDir, f));

    proj.updatedAt = new Date().toISOString();
    fs.writeFileSync(path.join(state.epDir, 'project.json'), JSON.stringify(proj, null, 2), 'utf8');
    res.json({
      imported: { taskDir, extraClips },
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
      const scriptPath = path.join(epDir, 'script.txt');
      const wordsOut = path.join(epDir, 'words.json');
      const args = [
        path.join(STUDIO_ROOT, 'engine', 'align.py'),
        '--audio', alignAudioSrc,
        '--out', wordsOut,
        '--model', CONFIG.whisper.defaultModel || 'base',
        '--lang', CONFIG.whisper.defaultLang || 'id',
      ];
      if (fs.existsSync(scriptPath) && fs.readFileSync(scriptPath, 'utf8').trim()) {
        args.push('--script', scriptPath);
      }
      const job = createJob('align', channel, slug, CONFIG.paths.python, args, (code) => {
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
      const outFile = path.join(outDir, `${slug}_Clean_9x16.mp4`);
      const args = [
        path.join(STUDIO_ROOT, 'render.mjs'),
        '--scene', project.scenePath,
        '--fps', String(CONFIG.video.fps || 30),
        '--duration', String(dur),
        '--out', outFile,
      ];
      const job = createJob('render-clean', channel, slug, process.execPath, args, (code) => {
        if (code === 0 && fs.existsSync(outFile)) {
          const fresh = readProjectState(channel, slug);
          fresh.project.videoPath = outFile;
          fresh.project.updatedAt = new Date().toISOString();
          fs.writeFileSync(path.join(epDir, 'project.json'), JSON.stringify(fresh.project, null, 2), 'utf8');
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

      const args = [
        path.join(STUDIO_ROOT, 'engine', 'finish.mjs'),
        '--video', project.videoPath,
        '--out', outFile,
        '--hook-dur', String(project.hookDur ?? 3.0),
        '--hook-y', String(project.hookY ?? 250),
        '--hook-font', project.hookFont || 'Be Vietnam Pro Bold',
        '--hook-size', String(project.hookSize ?? 66),
        '--cap-mode', project.capMode || 'single',
        '--cap-pos', project.capPos || 'lower-mid',
        '--cap-font', project.capFont || 'Be Vietnam Pro Bold',
        '--cap-size', String(project.capSize ?? (project.capMode === 'group' ? 62 : 78)),
        '--cap-opacity', String(project.capOpacity ?? 100),
        '--cap-glow', project.capGlow === false ? 'off' : 'on',
        '--bgm-vol', String(project.bgmVol ?? 0.2),
        '--bgm-start', String(project.bgmStart ?? 0),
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
      }
      if (fs.existsSync(wordsPath)) {
        args.push('--words', wordsPath);
      }
      if (hasBgm) {
        args.push('--bgm', project.bgmPath);
      }
      if (Array.isArray(project.replaces)) {
        for (const rep of project.replaces) {
          if (rep.clip && fs.existsSync(rep.clip) && Number(rep.end) > Number(rep.start)) {
            args.push('--replace', `${Number(rep.start).toFixed(2)}-${Number(rep.end).toFixed(2)}=${rep.clip}`);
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
          return { outFile };
        }
        return null;
      });
      return res.json({ jobId: job.id });
    }

    if (type === 'thumbnail') {
      const t = project.thumbnail || {};
      const outFile = path.join(epDir, 'thumbnail_9x16.png');
      const bgSrc = t.bgPath || project.videoPath || '';
      const args = [
        path.join(STUDIO_ROOT, 'engine', 'thumbnail.mjs'),
        '--out', outFile,
        '--frame-time', String(t.frameTime ?? 4.0),
        '--bg-pos', t.bgPos || '50% 42%',
        '--zoom', String(t.zoom ?? 1.0),
        '--align', t.align || 'left',
      ];
      if (bgSrc && fs.existsSync(bgSrc)) args.push('--bg', bgSrc);
      if (t.line1) args.push('--line1', t.line1);
      if (t.line2) args.push('--line2', t.line2);
      if (t.line3) args.push('--line3', t.line3);
      if (t.badge) args.push('--badge', t.badge);
      if (t.noBrain) args.push('--no-brain');

      const job = createJob('thumbnail', channel, slug, process.execPath, args, (code) => {
        if (code === 0 && fs.existsSync(outFile)) {
          return { outFile, mtime: Date.now() };
        }
        return null;
      });
      return res.json({ jobId: job.id });
    }

    return res.status(400).json({ error: `Unknown job type: ${type}` });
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

// === API: STOCK PICKER (PEXELS + PIXABAY CURATED THUMBNAIL SEARCH) ===
function findMptConfigToml() {
  const candidates = [];
  if (CONFIG?.paths?.mptTasksDir) {
    candidates.push(path.resolve(CONFIG.paths.mptTasksDir, '..', '..', 'config.toml'));
  }
  candidates.push('D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\config.toml');
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function loadStockApiKeys() {
  const keys = { pexels: [], pixabay: [] };
  if (process.env.PEXELS_API_KEY) keys.pexels.push(process.env.PEXELS_API_KEY);
  if (process.env.PIXABAY_API_KEY) keys.pixabay.push(process.env.PIXABAY_API_KEY);
  const tomlPath = findMptConfigToml();
  if (tomlPath) {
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
  }
  keys.pexels = [...new Set(keys.pexels)];
  keys.pixabay = [...new Set(keys.pixabay)];
  return keys;
}

const STOCK_API_KEYS = loadStockApiKeys();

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

async function searchPexelsStock(query, orientation = 'portrait', perPage = 10, page = 1) {
  if (!STOCK_API_KEYS.pexels.length) return [];
  const params = new URLSearchParams({
    query,
    per_page: String(perPage),
    page: String(page),
  });
  if (orientation && orientation !== 'all') params.set('orientation', orientation);
  const res = await fetch(`https://api.pexels.com/videos/search?${params.toString()}`, {
    headers: { Authorization: STOCK_API_KEYS.pexels[0] },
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
        width: best?.width || v.width || 0,
        height: best?.height || v.height || 0,
        duration: v.duration || 0,
        isPortrait: (v.height || 0) >= (v.width || 0),
        thumbnail: v.image || v.video_pictures?.[0]?.picture || '',
        previewUrl: preview?.link || best?.link || '',
        downloadUrl: best?.link || preview?.link || '',
        author: v.user?.name || 'Pexels',
      };
    })
    .filter((i) => i.downloadUrl);
}

async function searchPixabayStock(query, orientation = 'portrait', perPage = 10, page = 1) {
  if (!STOCK_API_KEYS.pixabay.length) return [];
  const params = new URLSearchParams({
    key: STOCK_API_KEYS.pixabay[0],
    q: query,
    per_page: String(Math.min(Math.max(perPage, 3), 20)),
    page: String(page),
    safesearch: 'true',
  });
  const res = await fetch(`https://pixabay.com/api/videos/?${params.toString()}`);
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
        width: w,
        height: h,
        duration: v.duration || 0,
        isPortrait: h >= w,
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

app.get('/api/stock/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const source = String(req.query.source || 'both');
    const orientation = String(req.query.orientation || 'portrait');
    const page = Math.max(1, Number(req.query.page || 1));
    if (!q) return res.status(400).json({ error: 'Kata kunci pencarian kosong' });

    const tasks = [];
    if (source === 'both' || source === 'pexels') {
      tasks.push(searchPexelsStock(q, orientation, 10, page).catch(() => []));
    }
    if (source === 'both' || source === 'pixabay') {
      tasks.push(searchPixabayStock(q, orientation, 10, page).catch(() => []));
    }
    const items = (await Promise.all(tasks)).flat();
    items.sort((a, b) => Number(b.isPortrait) - Number(a.isPortrait));
    res.json({ items, keys: { pexels: STOCK_API_KEYS.pexels.length > 0, pixabay: STOCK_API_KEYS.pixabay.length > 0 } });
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
    res.json({
      clipsDir,
      clips: listEpisodeStockClips(epDir),
      presets,
      keys: { pexels: STOCK_API_KEYS.pexels.length > 0, pixabay: STOCK_API_KEYS.pixabay.length > 0 },
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:channel/:slug/stock/download', async (req, res) => {
  try {
    const epDir = getEpisodeDir(req.params.channel, req.params.slug);
    const clipsDir = path.join(epDir, 'clips');
    fs.mkdirSync(clipsDir, { recursive: true });
    const beat = Math.max(1, Math.min(9, Number(req.body?.beat || 1)));
    const src = String(req.body?.source || 'stock').replace(/[^a-z0-9]/gi, '');
    const id = String(req.body?.id || Date.now()).replace(/[^a-z0-9_-]/gi, '');
    const fileUrl = String(req.body?.url || '');
    if (!/^https:\/\/(player\.vimeo\.com|videos\.pexels\.com|cdn\.pixabay\.com|pixabay\.com|.+pexels\.com)/i.test(fileUrl)) {
      return res.status(400).json({ error: 'URL sumber stok tidak diizinkan' });
    }
    const dlRes = await fetch(fileUrl);
    if (!dlRes.ok) throw new Error(`Gagal download stok HTTP ${dlRes.status}`);
    const buf = Buffer.from(await dlRes.arrayBuffer());
    const filename = `beat${beat}_${src}_${id}.mp4`;
    fs.writeFileSync(path.join(clipsDir, filename), buf);
    res.json({ ok: true, filename, clipsDir, clips: listEpisodeStockClips(epDir) });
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
    });
    fs.createReadStream(rawPath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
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

