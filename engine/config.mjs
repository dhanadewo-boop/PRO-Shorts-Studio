import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStudioSettings } from './studio-settings.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STUDIO_ROOT = path.resolve(__dirname, '..');

const DEFAULTS = {
  paths: {
    chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ffmpeg: 'tools/ffmpeg.exe',
    fontsDir: 'fonts',
    sfxDir: 'sfx',
    python: '.venv/Scripts/python.exe',
    whisperModelsDir: 'models',
    mptTasksDir: '',
    soloBuilderSharedDriveDir: '',
    finalExportsDriveDir: '',
  },
  whisper: {
    defaultModel: 'base',
    defaultLang: 'id',
    computeType: 'int8',
    device: 'cpu',
  },
  video: {
    width: 1080,
    height: 1920,
    fps: 30,
    crf: 17,
    preset: 'medium',
    audioBitrate: '192k',
    silentAudioBitrate: '128k',
    audioSampleRate: 44100,
  },
  safeZone: {
    top: 250,
    bottom: 1520,
    left: 70,
    right: 1010,
    heroTop: 270,
    heroBottom: 1510,
    rightUiStartY: 1000,
    rightUiSafeX: 930,
  },
};

function resolveStudioPath(p) {
  if (!p) return '';
  return path.isAbsolute(p) ? p : path.resolve(STUDIO_ROOT, p);
}

export function loadConfig() {
  const cfgPath = path.join(STUDIO_ROOT, 'config.json');
  let raw = {};
  if (fs.existsSync(cfgPath)) {
    raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  }

  let overrides = { paths: {}, whisper: {}, video: {}, safeZone: {} };
  try {
    const studioSettings = loadStudioSettings();
    if (studioSettings?.engineOverrides) {
      overrides = studioSettings.engineOverrides;
    }
  } catch {
    // ignore if studio-settings unavailable
  }

  const cleanOverrides = (obj) => {
    const out = {};
    for (const [k, v] of Object.entries(obj || {})) {
      if (v !== undefined && v !== null) out[k] = v;
    }
    return out;
  };

  const rawPaths = {
    ...DEFAULTS.paths,
    ...(raw.paths || {}),
    ...cleanOverrides(overrides.paths),
  };

  return {
    studioRoot: STUDIO_ROOT,
    configPath: cfgPath,
    rawPaths,
    paths: {
      chrome: resolveStudioPath(rawPaths.chrome),
      ffmpeg: resolveStudioPath(rawPaths.ffmpeg),
      fontsDir: resolveStudioPath(rawPaths.fontsDir),
      sfxDir: resolveStudioPath(rawPaths.sfxDir || 'sfx'),
      python: resolveStudioPath(rawPaths.python),
      whisperModelsDir: resolveStudioPath(rawPaths.whisperModelsDir),
      mptTasksDir: resolveStudioPath(rawPaths.mptTasksDir),
      soloBuilderSharedDriveDir: resolveStudioPath(rawPaths.soloBuilderSharedDriveDir),
      finalExportsDriveDir: resolveStudioPath(rawPaths.finalExportsDriveDir),
    },
    whisper: { ...DEFAULTS.whisper, ...(raw.whisper || {}), ...cleanOverrides(overrides.whisper) },
    video: { ...DEFAULTS.video, ...(raw.video || {}), ...cleanOverrides(overrides.video) },
    safeZone: { ...DEFAULTS.safeZone, ...(raw.safeZone || {}), ...cleanOverrides(overrides.safeZone) },
  };
}

