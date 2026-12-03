#!/usr/bin/env node
/**
 * Reel Economy VO Generator + Credit-Saving Sanitizer + Auto Silence Trim + Per-Chapter Whisper Align
 *
 * Features:
 * 1. Cleans script markdown/stage directions ([PAUSE], [SFX: ...], # Headers, > quotes, extra spaces)
 *    to avoid burning ElevenLabs credits on non-spoken characters.
 * 2. DRY-RUN by default: prints exact raw vs cleaned chars, saved credits, and chapters to generate vs skip.
 *    Pass `--run` to actually call ElevenLabs API.
 * 3. Per-chapter generation with `--skip-existing` (default ON) so re-runs never double-charge completed chapters.
 * 4. Automatically trims leading & trailing ElevenLabs dead silence using FFmpeg silencedetect
 *    (keeping crisp 0.02s lead & 0.06s trail).
 * 5. Automatically runs `engine/align.py` per chapter into `vo-align/<chapter>.json`
 *    (used for frame-accurate SFX & selective editorial emphasis + Soft-CC .srt — NO burned auto-captions!).
 *
 * Setup API key locally (gitignored):
 *   Create `d:\PROYEK\PRO-Shorts-Studio\elevenlabs-key.local.json`:
 *   {
 *     "apiKey": "sk_...",
 *     "voiceId": "YOUR_VOICE_ID",
 *     "modelId": "eleven_multilingual_v2",
 *     "voiceSettings": { "stability": 0.50, "similarity_boost": 0.75, "style": 0.0, "use_speaker_boost": true }
 *   }
 *
 * Usage:
 *   node tools/gen-reel-vo.mjs --ep channels/reel-economy/ep02-xxx              # Dry-run report (0 credits!)
 *   node tools/gen-reel-vo.mjs --ep channels/reel-economy/ep02-xxx --run        # Generate missing chapters + trim + align
 *   node tools/gen-reel-vo.mjs --ep channels/reel-economy/ep02-xxx --run --only 03_warnings --force
 *   node tools/gen-reel-vo.mjs --ep channels/reel-economy/ep02-xxx --trim-only  # Only trim silence + align existing vo/*.mp3
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig, STUDIO_ROOT } from '../engine/config.mjs';
import { generateEdgeTtsMp3, resolveEdgeProfile } from '../engine/edge-tts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG = loadConfig();
const FFMPEG = CONFIG.paths.ffmpeg || path.join(STUDIO_ROOT, 'tools', 'ffmpeg.exe');
const PYTHON = CONFIG.paths.python || 'python';
const KEY_FILE = path.join(STUDIO_ROOT, 'elevenlabs-key.local.json');

function parseArgs(argv) {
  const opts = {
    ep: '',
    engine: 'elevenlabs',
    run: false,
    force: false,
    only: '',
    skipAlign: false,
    trimOnly: false,
    voice: '',
    voiceId: '',
    modelId: '',
    rate: '',
    studioEq: true,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ep') opts.ep = path.resolve(argv[++i] || '');
    else if (a === '--engine') opts.engine = String(argv[++i] || 'elevenlabs').trim().toLowerCase();
    else if (a === '--run') opts.run = true;
    else if (a === '--force') opts.force = true;
    else if (a === '--only') opts.only = String(argv[++i] || '').trim();
    else if (a === '--skip-align') opts.skipAlign = true;
    else if (a === '--trim-only') opts.trimOnly = true;
    else if (a === '--voice') opts.voice = String(argv[++i] || '').trim();
    else if (a === '--voice-id') opts.voiceId = String(argv[++i] || '').trim();
    else if (a === '--model-id') opts.modelId = String(argv[++i] || '').trim();
    else if (a === '--rate') opts.rate = String(argv[++i] || '').trim();
    else if (a === '--no-studio-eq') opts.studioEq = false;
  }
  return opts;
}

function loadElevenLabsConfig(voiceProfile = '') {
  let fileCfg = {};
  if (fs.existsSync(KEY_FILE)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8').replace(/^\uFEFF/, ''));
    } catch (err) {
      throw new Error(`Invalid JSON in ${KEY_FILE}: ${err.message}`);
    }
  }
  const voices = fileCfg.voices && typeof fileCfg.voices === 'object' ? fileCfg.voices : {};
  const pickedKey = voiceProfile || String(fileCfg.defaultVoice || 'alistair').toLowerCase();
  const profile = voices[pickedKey] || {};

  return {
    apiKey: String(process.env.ELEVENLABS_API_KEY || fileCfg.apiKey || '').trim(),
    voiceProfile: pickedKey,
    voiceId: String(process.env.ELEVENLABS_VOICE_ID || profile.voiceId || fileCfg.voiceId || '').trim(),
    modelId: String(profile.modelId || fileCfg.modelId || 'eleven_multilingual_v2').trim(),
    voiceSettings: profile.voiceSettings || fileCfg.voiceSettings || {
      stability: Number(profile.stability ?? 0.5),
      similarity_boost: Number(profile.similarity_boost ?? 0.75),
      style: Number(profile.style ?? 0.0),
      use_speaker_boost: true,
    },
  };
}

/**
 * Strip non-spoken characters/markup so we NEVER waste ElevenLabs credits on formatting/stage notes.
 */
export function sanitizeScriptForTts(raw) {
  let text = String(raw || '').replace(/\r\n/g, '\n');
  // Remove markdown headings (# Title, ## Chapter 1 ...)
  text = text.replace(/^\s*#{1,6}\s+.*$/gm, '');
  // Remove horizontal rules (---, ***)
  text = text.replace(/^\s*[-*_]{3,}\s*$/gm, '');
  // Remove bracketed stage directions / SFX cues: [PAUSE], [BEAT 1s], [SFX: gavel], [VISUAL: ...]
  text = text.replace(/\[[^\]\n]{1,120}\]/g, '');
  // Remove parenthetical cues like (pause), (beat), (whisper)
  text = text.replace(/\((?:pause|beat|sfx|music|bgm|visual|cut|note)[^)\n]{0,80}\)/gi, '');
  // Strip markdown emphasis (**bold**, *italic*, __u__, `code`, > quote prefix)
  text = text.replace(/^\s*>\s*/gm, '');
  text = text.replace(/\*\*(.*?)\*\*/g, '$1');
  text = text.replace(/\*(.*?)\*/g, '$1');
  text = text.replace(/__(.*?)__/g, '$1');
  text = text.replace(/`([^`]+)`/g, '$1');
  // Normalize fancy dashes/ellipses/quotes cleanly for natural speech pacing
  text = text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  text = text.replace(/\u2014|\u2013/g, ' — ');
  text = text.replace(/[ \t]+/g, ' ');
  text = text.replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

function probeDuration(filePath) {
  const r = spawnSync(FFMPEG, ['-i', filePath], { encoding: 'utf8' });
  const m = String(r.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  return Number((Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])).toFixed(3));
}

export function trimAudioSilence(audioPath, { noiseDb = '-42dB', keepLead = 0.02, keepTrail = 0.06 } = {}) {
  const totalDur = probeDuration(audioPath);
  if (totalDur <= 0.6) return { changed: false, oldDur: totalDur, newDur: totalDur };

  const det = spawnSync(
    FFMPEG,
    ['-i', audioPath, '-af', `silencedetect=noise=${noiseDb}:d=0.03`, '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  const stderr = String(det.stderr || '');
  const starts = [...stderr.matchAll(/silence_start:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
  const ends = [...stderr.matchAll(/silence_end:\s*([0-9.]+)/g)].map((m) => Number(m[1]));

  const lead = starts.length && ends.length && starts[0] <= 0.04 ? ends[0] : 0;
  let trail = 0;
  if (starts.length) {
    if (starts.length > ends.length) {
      trail = Math.max(0, totalDur - starts[starts.length - 1]);
    } else if (ends.length && ends[ends.length - 1] >= totalDur - 0.08) {
      trail = Math.max(0, totalDur - starts[starts.length - 1]);
    }
  }

  const cutStart = lead > 0.05 ? Math.max(0, Number((lead - keepLead).toFixed(3))) : 0;
  const cutEnd = trail > 0.08 ? Math.max(0, Number((trail - keepTrail).toFixed(3))) : 0;
  const trimEnd = Number((totalDur - cutEnd).toFixed(3));

  if ((cutStart <= 0 && cutEnd <= 0) || trimEnd - cutStart < 0.5) {
    return { changed: false, oldDur: totalDur, newDur: totalDur };
  }

  const outDur = Number((trimEnd - cutStart).toFixed(3));
  const fadeOutSt = Math.max(0, Number((outDur - 0.02).toFixed(3)));
  const ext = path.extname(audioPath).toLowerCase();
  const tmpOut = `${audioPath.slice(0, -ext.length)}.__trim_tmp${ext}`;
  const af = `afade=t=in:st=0:d=0.01,afade=t=out:st=${fadeOutSt.toFixed(3)}:d=0.02`;
  const ffArgs = ['-y', '-v', 'error', '-i', audioPath, '-ss', cutStart.toFixed(3), '-to', trimEnd.toFixed(3), '-af', af];
  if (ext === '.mp3') ffArgs.push('-c:a', 'libmp3lame', '-b:a', '192k', tmpOut);
  else ffArgs.push(tmpOut);

  const res = spawnSync(FFMPEG, ffArgs, { encoding: 'utf8' });
  if (res.status !== 0 || !fs.existsSync(tmpOut)) {
    try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
    throw new Error(`Silence trim failed on ${path.basename(audioPath)}: ${(res.stderr || '').slice(-300)}`);
  }
  fs.renameSync(tmpOut, audioPath);
  const newDur = probeDuration(audioPath) || outDur;
  return { changed: true, oldDur: totalDur, newDur, cutStart, cutEnd };
}

function alignChapter(mp3Path, scriptTextPath, alignOutPath) {
  const args = [
    path.join(STUDIO_ROOT, 'engine', 'align.py'),
    '--audio', mp3Path,
    '--out', alignOutPath,
    '--model', 'base',
    '--lang', 'en',
  ];
  if (scriptTextPath && fs.existsSync(scriptTextPath)) {
    args.push('--script', scriptTextPath);
  }
  const r = spawnSync(PYTHON, args, { encoding: 'utf8', cwd: STUDIO_ROOT });
  if (r.status !== 0) {
    throw new Error(`align.py failed for ${path.basename(mp3Path)}:\n${(r.stderr || r.stdout || '').slice(-600)}`);
  }
}

async function generateElevenLabsMp3(text, outMp3, cfg) {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(cfg.voiceId)}?output_format=mp3_44100_192`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': cfg.apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: cfg.modelId,
      voice_settings: cfg.voiceSettings,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`ElevenLabs HTTP ${res.status}: ${body.slice(0, 400)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outMp3, buf);
}

function collectChapterScripts(epDir) {
  const scriptsDir = path.join(epDir, 'vo-scripts');
  if (fs.existsSync(scriptsDir)) {
    const files = fs.readdirSync(scriptsDir).filter((f) => /\.(txt|md)$/i.test(f)).sort();
    return files.map((f) => {
      const id = f.replace(/\.(txt|md)$/i, '');
      const raw = fs.readFileSync(path.join(scriptsDir, f), 'utf8');
      return { id, sourcePath: path.join(scriptsDir, f), raw, clean: sanitizeScriptForTts(raw) };
    });
  }
  return [];
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.ep) {
    console.error('Usage: node tools/gen-reel-vo.mjs --ep <episode-dir> [--engine edge|elevenlabs] [--voice ryan-uk|alistair] [--rate +12%] [--run] [--only <id>] [--force] [--trim-only]');
    process.exit(1);
  }

  const voDir = path.join(opts.ep, 'vo');
  const alignDir = path.join(opts.ep, 'vo-align');
  fs.mkdirSync(voDir, { recursive: true });
  fs.mkdirSync(alignDir, { recursive: true });

  // Mode 1: Trim silence + align existing MP3s (0 API credits!)
  if (opts.trimOnly) {
    const mp3s = fs.readdirSync(voDir).filter((f) => /\.mp3$/i.test(f)).sort();
    console.log(`[GenVO] Trim-only mode on ${mp3s.length} file(s) in ${voDir}`);
    for (const f of mp3s) {
      const id = f.replace(/\.mp3$/i, '');
      if (opts.only && !id.includes(opts.only)) continue;
      const mp3Path = path.join(voDir, f);
      const tr = trimAudioSilence(mp3Path);
      console.log(
        tr.changed
          ? `  [TRIM] ${f}: ${tr.oldDur.toFixed(2)}s -> ${tr.newDur.toFixed(2)}s (lead -${tr.cutStart}s, trail -${tr.cutEnd}s)`
          : `  [OK]   ${f}: already tight (${tr.oldDur.toFixed(2)}s)`
      );
      if (!opts.skipAlign) {
        const alignOut = path.join(alignDir, `${id}.json`);
        const cleanTxt = path.join(opts.ep, 'vo-scripts', `${id}.txt`);
        alignChapter(mp3Path, fs.existsSync(cleanTxt) ? cleanTxt : '', alignOut);
        console.log(`  [ALIGN] -> vo-align/${id}.json`);
      }
    }
    return;
  }

  // Mode 2: TTS generation from vo-scripts/*.txt (ElevenLabs OR standalone Edge TTS)
  const useEdge = opts.engine === 'edge' || opts.engine === 'edge-tts' || opts.engine === 'msedge';
  const edgeProfile = useEdge ? resolveEdgeProfile(opts.voice || 'ryan-uk', { rate: opts.rate, studioEq: opts.studioEq }) : null;

  let chapters = collectChapterScripts(opts.ep);
  if (opts.only) {
    chapters = chapters.filter((c) => c.id.includes(opts.only));
  }
  if (chapters.length === 0) {
    console.error(`[GenVO] No chapter scripts found in ${path.join(opts.ep, 'vo-scripts')}`);
    process.exit(1);
  }

  let totalRaw = 0;
  let totalClean = 0;
  let billableClean = 0;
  const engineBanner = useEdge
    ? `STANDALONE EDGE TTS (${edgeProfile.voice} · rate=${edgeProfile.rate}${edgeProfile.atempo !== 1 ? ` · atempo=${edgeProfile.atempo}x` : ''} · StudioEQ=${edgeProfile.studioEq ? 'ON' : 'OFF'} · Rp 0)`
    : 'ELEVENLABS CREDIT & SANITIZER REPORT';
  console.log(`\n=== ${engineBanner} (${opts.run ? 'LIVE RUN' : 'DRY-RUN'}) ===`);
  for (const ch of chapters) {
    const mp3Path = path.join(voDir, `${ch.id}.mp3`);
    const exists = fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 4000;
    const willRun = !exists || opts.force;
    const saved = Math.max(0, ch.raw.length - ch.clean.length);
    totalRaw += ch.raw.length;
    totalClean += ch.clean.length;
    if (willRun) billableClean += ch.clean.length;
    console.log(
      `  ${willRun ? '[GEN] ' : '[SKIP]'} ${ch.id.padEnd(28)} | clean: ${String(ch.clean.length).padStart(5)} chars (saved ${saved} non-spoken chars)`
    );
  }
  console.log(`--------------------------------------------------------------------------`);
  console.log(`  Total raw: ${totalRaw} | Cleaned: ${totalClean} | Saved by sanitizer: ${totalRaw - totalClean} chars`);
  console.log(
    useEdge
      ? `  Characters to synthesize via Standalone Edge TTS NOW: ${billableClean} chars (0 ElevenLabs credits)\n`
      : `  Estimated ElevenLabs credits to spend NOW: ${billableClean} chars\n`
  );

  if (!opts.run) {
    console.log(`[GenVO] Dry-run complete. Review the count above, then re-run with --run to generate.`);
    return;
  }

  let cfg = null;
  if (!useEdge) {
    cfg = loadElevenLabsConfig(opts.voice.toLowerCase());
    if (opts.voiceId) cfg.voiceId = opts.voiceId;
    if (opts.modelId) cfg.modelId = opts.modelId;
    if (!cfg.apiKey) {
      throw new Error(`Missing ElevenLabs API key. Create ${KEY_FILE} with {"apiKey":"sk_...","voices":{"alistair":{"voiceId":"..."},"mahaputra":{"voiceId":"..."}}} or set ELEVENLABS_API_KEY.`);
    }
    if (!cfg.voiceId) {
      throw new Error(`Missing ElevenLabs voiceId for profile "${cfg.voiceProfile}" in ${KEY_FILE} (or pass --voice-id).`);
    }
  }

  for (const ch of chapters) {
    const mp3Path = path.join(voDir, `${ch.id}.mp3`);
    const exists = fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 4000;
    if (exists && !opts.force) {
      console.log(`[GenVO] Skip existing ${ch.id}.mp3`);
    } else {
      console.log(`[GenVO] Generating ${ch.id}.mp3 (${ch.clean.length} chars) via ${useEdge ? `Edge TTS (${edgeProfile.voice})` : 'ElevenLabs'}...`);
      if (useEdge) {
        const res = await generateEdgeTtsMp3(ch.clean, mp3Path, edgeProfile);
        console.log(`  [EDGE] ${ch.id}.mp3 synthesized (${res.chunks} chunk${res.chunks > 1 ? 's' : ''}, StudioEQ=${res.studioEq ? 'ON' : 'OFF'})`);
      } else {
        await generateElevenLabsMp3(ch.clean, mp3Path, cfg);
      }
      const tr = trimAudioSilence(mp3Path);
      console.log(
        tr.changed
          ? `  [TRIM] ${ch.id}.mp3: ${tr.oldDur.toFixed(2)}s -> ${tr.newDur.toFixed(2)}s (lead -${tr.cutStart}s, trail -${tr.cutEnd}s)`
          : `  [TRIM] ${ch.id}.mp3: tight (${tr.oldDur.toFixed(2)}s)`
      );
    }

    if (!opts.skipAlign) {
      const alignOut = path.join(alignDir, `${ch.id}.json`);
      const tmpClean = path.join(alignDir, `._clean_${ch.id}.txt`);
      fs.writeFileSync(tmpClean, ch.clean, 'utf8');
      try {
        alignChapter(mp3Path, tmpClean, alignOut);
        console.log(`  [ALIGN] -> vo-align/${ch.id}.json`);
      } finally {
        fs.rmSync(tmpClean, { force: true });
      }
    }
  }
  console.log(`[GenVO] ALL DONE!`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[GenVO] ERROR:', err.message);
    process.exit(1);
  });
}
