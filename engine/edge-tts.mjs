import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { loadConfig, STUDIO_ROOT } from './config.mjs';

const CONFIG = loadConfig();
const FFMPEG = CONFIG.paths.ffmpeg || path.join(STUDIO_ROOT, 'tools', 'ffmpeg.exe');

export const EDGE_VOICE_PROFILES = {
  'ryan-uk': {
    voice: 'en-GB-RyanNeural',
    rate: '+12%',
    atempo: 1.0,
    studioEq: true,
    label: 'Ryan UK 1.12x (Documentary British — Default)',
  },
  'ryan-uk-fast': {
    voice: 'en-GB-RyanNeural',
    rate: '+18%',
    atempo: 1.0,
    studioEq: true,
    label: 'Ryan UK 1.18x (Punchy Documentary British)',
  },
  'andrew-us': {
    voice: 'en-US-AndrewMultilingualNeural',
    rate: '+0%',
    atempo: 1.08,
    studioEq: true,
    label: 'Andrew US 1.08x (Warm American Documentary)',
  },
  'brian-us': {
    voice: 'en-US-BrianMultilingualNeural',
    rate: '+0%',
    atempo: 1.08,
    studioEq: true,
    label: 'Brian US 1.08x (Calm American Storyteller)',
  },
  'christopher-us': {
    voice: 'en-US-ChristopherNeural',
    rate: '+8%',
    atempo: 1.0,
    studioEq: true,
    label: 'Christopher US 1.08x (Authoritative Baritone)',
  },
};

export const DEFAULT_STUDIO_EQ_FILTER = [
  'highpass=f=75',
  'equalizer=f=140:t=q:w=1.0:g=2.5',
  'equalizer=f=3200:t=q:w=1.2:g=1.2',
  'acompressor=threshold=-18dB:ratio=2.5:attack=10:release=120',
  'loudnorm=I=-15:TP=-1.0:LRA=9',
].join(',');

export function resolveEdgeProfile(voiceOrProfile = 'ryan-uk', overrides = {}) {
  const key = String(voiceOrProfile || 'ryan-uk').trim().toLowerCase();
  const preset = EDGE_VOICE_PROFILES[key];
  const base = preset
    ? { ...preset, profile: key }
    : {
        profile: voiceOrProfile,
        voice: String(voiceOrProfile || 'en-GB-RyanNeural').trim(),
        rate: '+12%',
        atempo: 1.0,
        studioEq: true,
        label: String(voiceOrProfile || 'en-GB-RyanNeural').trim(),
      };

  if (overrides.rate) base.rate = normalizeRate(overrides.rate);
  if (overrides.atempo != null && Number.isFinite(Number(overrides.atempo))) {
    base.atempo = Number(overrides.atempo);
  }
  if (typeof overrides.studioEq === 'boolean') {
    base.studioEq = overrides.studioEq;
  }
  return base;
}

export function normalizeRate(rate) {
  if (rate == null || rate === '') return '+0%';
  const str = String(rate).trim();
  if (/^[+-]\d+%$/.test(str)) return str;
  const num = Number(str.replace(/x$/i, ''));
  if (Number.isFinite(num) && num > 0 && num < 5) {
    const pct = Math.round((num - 1.0) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}%`;
  }
  return str;
}

function escapeXmlText(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Split long chapter text into reliable chunks (~850 chars) at paragraph / sentence boundaries
 * so 15-20 minute documentaries never hit Microsoft Edge WebSocket timeouts.
 */
export function chunkTextForEdge(text, maxChars = 850) {
  const paragraphs = String(text || '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const chunks = [];
  let current = '';

  const flush = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      if (!current) {
        current = para;
      } else if (current.length + 2 + para.length <= maxChars) {
        current += '\n\n' + para;
      } else {
        flush();
        current = para;
      }
      continue;
    }

    // Long paragraph: split by sentence boundary
    flush();
    const sentences = para.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [para];
    for (const s of sentences) {
      const sent = s.trim();
      if (!sent) continue;
      if (!current) {
        current = sent;
      } else if (current.length + 1 + sent.length <= maxChars) {
        current += ' ' + sent;
      } else {
        flush();
        current = sent;
      }
    }
    flush();
  }
  flush();
  return chunks;
}

async function synthesizeChunkBuffer(chunkText, { voice, rate, retries = 3, timeoutMs = 45000 }) {
  const safeText = escapeXmlText(chunkText);
  const prosody = {};
  if (rate && rate !== '+0%' && rate !== '0%') {
    prosody.rate = rate;
  }

  let lastErr = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    const tts = new MsEdgeTTS({
      enableLogger: false,
      connectionTimeoutMs: 15000,
      synthesisTimeoutMs: timeoutMs,
    });
    try {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(safeText, prosody);
      const buf = await new Promise((resolve, reject) => {
        const parts = [];
        const timer = setTimeout(() => reject(new Error(`Edge TTS chunk timed out after ${timeoutMs}ms`)), timeoutMs + 5000);
        audioStream.on('data', (d) => parts.push(Buffer.isBuffer(d) ? d : Buffer.from(d)));
        audioStream.on('end', () => {
          clearTimeout(timer);
          resolve(Buffer.concat(parts));
        });
        audioStream.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
      });

      if (!buf || buf.length < 512) {
        throw new Error(`Empty audio returned by Edge TTS (${buf ? buf.length : 0} bytes)`);
      }
      return buf;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        const delayMs = attempt * 1500;
        await new Promise((r) => setTimeout(r, delayMs));
      }
    } finally {
      try {
        tts.close();
      } catch {}
    }
  }
  throw new Error(`Edge TTS failed after ${retries} attempts (${voice} ${rate}): ${lastErr?.message || lastErr}`);
}

/**
 * Generate a broadcast-ready MP3 directly in PRO-Shorts-Studio using standalone msedge-tts + FFmpeg.
 */
export async function generateEdgeTtsMp3(text, outMp3, options = {}) {
  const profile = resolveEdgeProfile(options.voice || options.profile || 'ryan-uk', {
    rate: options.rate,
    atempo: options.atempo,
    studioEq: options.studioEq,
  });
  const maxChars = Number(options.maxChars || 850);
  const retries = Number(options.retries || 3);
  const chunks = chunkTextForEdge(text, maxChars);
  if (!chunks.length) {
    throw new Error('Cannot synthesize empty text with Edge TTS.');
  }

  fs.mkdirSync(path.dirname(path.resolve(outMp3)), { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pss-edge-tts-'));

  try {
    const chunkFiles = [];
    for (let i = 0; i < chunks.length; i++) {
      const buf = await synthesizeChunkBuffer(chunks[i], {
        voice: profile.voice,
        rate: profile.rate,
        retries,
      });
      const chunkPath = path.join(tmpDir, `chunk_${String(i).padStart(3, '0')}.mp3`);
      fs.writeFileSync(chunkPath, buf);
      chunkFiles.push(chunkPath);
    }

    // Build FFmpeg input (single chunk or concat list)
    let ffInputArgs;
    if (chunkFiles.length === 1) {
      ffInputArgs = ['-i', chunkFiles[0]];
    } else {
      const listFile = path.join(tmpDir, 'concat.txt');
      const lines = chunkFiles.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`);
      fs.writeFileSync(listFile, lines.join('\n'), 'utf8');
      ffInputArgs = ['-f', 'concat', '-safe', '0', '-i', listFile];
    }

    const filters = [];
    if (profile.atempo && Math.abs(profile.atempo - 1.0) > 0.005) {
      filters.push(`atempo=${profile.atempo.toFixed(3)}`);
    }
    if (profile.studioEq) {
      filters.push(DEFAULT_STUDIO_EQ_FILTER);
    }

    const ffArgs = ['-y', '-v', 'error', ...ffInputArgs];
    if (filters.length) ffArgs.push('-af', filters.join(','));
    ffArgs.push('-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '192k', outMp3);

    const res = spawnSync(FFMPEG, ffArgs, { encoding: 'utf8' });
    if (res.status !== 0 || !fs.existsSync(outMp3)) {
      throw new Error(`FFmpeg post-process failed: ${(res.stderr || '').slice(-400)}`);
    }

    return {
      outMp3,
      chunks: chunks.length,
      voice: profile.voice,
      rate: profile.rate,
      atempo: profile.atempo,
      studioEq: profile.studioEq,
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}
