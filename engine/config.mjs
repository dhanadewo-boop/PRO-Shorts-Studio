import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STUDIO_ROOT = path.resolve(__dirname, '..');

const DEFAULTS = {
  paths: {
    chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ffmpeg: 'D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\.venv\\Lib\\site-packages\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v7.1.exe',
    fontsDir: 'D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\resource\\fonts',
    python: 'D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\.venv\\Scripts\\python.exe',
    whisperModelsDir: 'models',
    mptTasksDir: 'D:\\PROYEK\\MoneyPrinterTurbo-Test\\MoneyPrinterTurbo\\storage\\tasks',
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

  const paths = { ...DEFAULTS.paths, ...(raw.paths || {}) };
  return {
    studioRoot: STUDIO_ROOT,
    configPath: cfgPath,
    paths: {
      chrome: resolveStudioPath(paths.chrome),
      ffmpeg: resolveStudioPath(paths.ffmpeg),
      fontsDir: resolveStudioPath(paths.fontsDir),
      python: resolveStudioPath(paths.python),
      whisperModelsDir: resolveStudioPath(paths.whisperModelsDir),
      mptTasksDir: resolveStudioPath(paths.mptTasksDir),
    },
    whisper: { ...DEFAULTS.whisper, ...(raw.whisper || {}) },
    video: { ...DEFAULTS.video, ...(raw.video || {}) },
    safeZone: { ...DEFAULTS.safeZone, ...(raw.safeZone || {}) },
  };
}

