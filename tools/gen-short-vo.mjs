#!/usr/bin/env node
/**
 * Short-Form VO Generator via ElevenLabs API (Daily Psychology & Solo Builder)
 *
 * Features:
 * 1. Uses local `elevenlabs-key.local.json` with automatic multi-account routing per channel (`channelAccounts`)
 *    or manual `--account el1|el2` override (`voices.mahaputra` by default).
 * 2. DRY-RUN by default (0 credits): shows exact character count, account, voice, speed, and target output.
 *    Pass `--run` to actually call ElevenLabs API.
 * 3. Automatically skips existing VO unless `--force` is passed.
 * 4. Automatically trims dead silence at start (0.00s instant voice) & end (tight for seamless loop).
 * 5. Automatically runs `engine/align.py --lang id` -> `words.json` and links `audioPath` in `project.json`.
 *
 * Usage:
 *   node tools/gen-short-vo.mjs --ep channels/daily-psychology/video-47-swearing-hypoalgesia
 *   node tools/gen-short-vo.mjs --ep channels/daily-psychology/video-47-swearing-hypoalgesia --speed 1.09 --run
 *   node tools/gen-short-vo.mjs --ep channels/solo-builder/video-36-auto-tagih-jatuh-tempo --speed 1.03 --run
 *   node tools/gen-short-vo.mjs --ep channels/solo-builder/video-36-auto-tagih-jatuh-tempo --account el1 --run
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadConfig, STUDIO_ROOT } from '../engine/config.mjs';

const CONFIG = loadConfig();
const FFMPEG = CONFIG.paths.ffmpeg || path.join(STUDIO_ROOT, 'tools', 'ffmpeg.exe');
const PYTHON = CONFIG.paths.python || 'python';
const KEY_FILE = path.join(STUDIO_ROOT, 'elevenlabs-key.local.json');

function parseArgs(argv) {
  const opts = {
    eps: [],
    run: false,
    force: false,
    voice: 'mahaputra',
    account: '',
    lang: 'id',
    speed: null,
    skipAlign: false,
    trimOnly: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ep') opts.eps.push(path.resolve(argv[++i] || ''));
    else if (a === '--run') opts.run = true;
    else if (a === '--force') opts.force = true;
    else if (a === '--voice') opts.voice = String(argv[++i] || 'mahaputra').trim().toLowerCase();
    else if (a === '--account') opts.account = String(argv[++i] || '').trim().toLowerCase();
    else if (a === '--lang') opts.lang = String(argv[++i] || 'id').trim().toLowerCase();
    else if (a === '--speed') opts.speed = Number(argv[++i]);
    else if (a === '--skip-align') opts.skipAlign = true;
    else if (a === '--trim-only') opts.trimOnly = true;
  }
  return opts;
}

function resolveApiKey(fileCfg, epDir = '', accountOverride = '') {
  if (process.env.ELEVENLABS_API_KEY) {
    return {
      accountName: 'env',
      apiKey: String(process.env.ELEVENLABS_API_KEY).trim(),
    };
  }

  const accounts = fileCfg.accounts && typeof fileCfg.accounts === 'object' ? fileCfg.accounts : {};

  // Prioritas 1: Override manual via --account el1 / --account el2
  if (accountOverride) {
    if (!accounts[accountOverride]) {
      throw new Error(`Account "${accountOverride}" not found in elevenlabs-key.local.json -> accounts`);
    }
    return {
      accountName: accountOverride,
      apiKey: String(accounts[accountOverride]).trim(),
    };
  }

  // Prioritas 2: Auto-detect dari path folder --ep berdasarkan channelAccounts
  const normPath = String(epDir || '').toLowerCase().replace(/\\/g, '/');
  const routing = fileCfg.channelAccounts && typeof fileCfg.channelAccounts === 'object' ? fileCfg.channelAccounts : {};
  for (const [channelSlug, accName] of Object.entries(routing)) {
    if (normPath.includes(channelSlug.toLowerCase()) && accounts[accName]) {
      return {
        accountName: accName,
        apiKey: String(accounts[accName]).trim(),
      };
    }
  }

  // Fallback ke apiKey utama
  return {
    accountName: 'default',
    apiKey: String(fileCfg.apiKey || '').trim(),
  };
}

function loadVoiceConfig(voiceProfile, speedOverride, epDir = '', accountOverride = '') {
  if (!fs.existsSync(KEY_FILE)) {
    throw new Error(`Missing ${KEY_FILE}`);
  }
  const fileCfg = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8').replace(/^\uFEFF/, ''));
  const voices = fileCfg.voices || {};
  const profile = voices[voiceProfile] || {};
  const { accountName, apiKey } = resolveApiKey(fileCfg, epDir, accountOverride);
  const voiceId = String(profile.voiceId || fileCfg.voiceId || '').trim();
  const modelId = String(profile.modelId || fileCfg.modelId || 'eleven_multilingual_v2').trim();
  const voiceSettings = {
    stability: Number(profile.stability ?? 0.5),
    similarity_boost: Number(profile.similarity_boost ?? 0.75),
    style: Number(profile.style ?? 0.0),
    use_speaker_boost: true,
  };
  if (Number.isFinite(speedOverride) && speedOverride >= 0.7 && speedOverride <= 1.2) {
    voiceSettings.speed = Number(speedOverride.toFixed(2));
  }
  return { accountName, apiKey, voiceProfile, voiceId, modelId, voiceSettings };
}

function probeDuration(filePath) {
  const r = spawnSync(FFMPEG, ['-i', filePath], { encoding: 'utf8' });
  const m = String(r.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  return Number((Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])).toFixed(3));
}

function trimSilence(audioPath, { keepLead = 0.01, keepTrail = 0.04, noiseDb = '-42dB' } = {}) {
  const totalDur = probeDuration(audioPath);
  if (totalDur <= 0.6) return { changed: false, oldDur: totalDur, newDur: totalDur };

  const det = spawnSync(FFMPEG, ['-i', audioPath, '-af', `silencedetect=noise=${noiseDb}:d=0.03`, '-f', 'null', '-'], { encoding: 'utf8' });
  const stderr = String(det.stderr || '');
  const starts = [...stderr.matchAll(/silence_start:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
  const ends = [...stderr.matchAll(/silence_end:\s*([0-9.]+)/g)].map((m) => Number(m[1]));

  const lead = starts.length && ends.length && starts[0] <= 0.04 ? ends[0] : 0;
  let trail = 0;
  if (starts.length) {
    if (starts.length > ends.length) trail = Math.max(0, totalDur - starts[starts.length - 1]);
    else if (ends.length && ends[ends.length - 1] >= totalDur - 0.08) trail = Math.max(0, totalDur - starts[starts.length - 1]);
  }

  const cutStart = lead > 0.04 ? Math.max(0, Number((lead - keepLead).toFixed(3))) : 0;
  const cutEnd = trail > 0.06 ? Math.max(0, Number((trail - keepTrail).toFixed(3))) : 0;
  const trimEnd = Number((totalDur - cutEnd).toFixed(3));
  if ((cutStart <= 0 && cutEnd <= 0) || trimEnd - cutStart < 0.5) {
    return { changed: false, oldDur: totalDur, newDur: totalDur };
  }

  const outDur = Number((trimEnd - cutStart).toFixed(3));
  const fadeOutSt = Math.max(0, Number((outDur - 0.015).toFixed(3)));
  const tmpOut = audioPath.replace(/\.mp3$/i, '.__trim.mp3');
  const af = `afade=t=in:st=0:d=0.008,afade=t=out:st=${fadeOutSt.toFixed(3)}:d=0.015`;
  const res = spawnSync(FFMPEG, ['-y', '-v', 'error', '-i', audioPath, '-ss', cutStart.toFixed(3), '-to', trimEnd.toFixed(3), '-af', af, '-c:a', 'libmp3lame', '-b:a', '192k', tmpOut], { encoding: 'utf8' });
  if (res.status !== 0 || !fs.existsSync(tmpOut)) {
    try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch { }
    throw new Error(`Silence trim failed: ${(res.stderr || '').slice(-300)}`);
  }
  fs.renameSync(tmpOut, audioPath);
  const newDur = probeDuration(audioPath) || outDur;
  return { changed: true, oldDur: totalDur, newDur, cutStart, cutEnd };
}

async function callElevenLabs(text, outMp3, cfg) {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(cfg.voiceId)}?output_format=mp3_44100_128`;
  const payload = {
    text,
    model_id: cfg.modelId,
    voice_settings: cfg.voiceSettings,
  };
  let res = await fetch(url, {
    method: 'POST',
    headers: { 'xi-api-key': cfg.apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify(payload),
  });
  // Fallback to eleven_multilingual_v2 if model_id is unsupported by API endpoint
  if (!res.ok && cfg.modelId !== 'eleven_multilingual_v2') {
    const errText = await res.text().catch(() => '');
    if (res.status === 400 || res.status === 422) {
      console.warn(`  [WARN] model_id "${cfg.modelId}" returned ${res.status} (${errText.slice(0, 120)}), retrying with eleven_multilingual_v2...`);
      payload.model_id = 'eleven_multilingual_v2';
      res = await fetch(url, {
        method: 'POST',
        headers: { 'xi-api-key': cfg.apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify(payload),
      });
    } else {
      throw new Error(`ElevenLabs HTTP ${res.status}: ${errText.slice(0, 400)}`);
    }
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`ElevenLabs HTTP ${res.status}: ${body.slice(0, 400)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outMp3, buf);
}

function alignVo(mp3Path, scriptPath, outJson, lang, keepPunct = false) {
  const args = [path.join(STUDIO_ROOT, 'engine', 'align.py'), '--audio', mp3Path, '--script', scriptPath, '--model', 'base', '--lang', lang, '--out', outJson];
  if (keepPunct) args.push('--keep-punct');
  const r = spawnSync(PYTHON, args, { encoding: 'utf8', cwd: STUDIO_ROOT });
  if (r.status !== 0) {
    throw new Error(`align.py failed:\n${(r.stderr || r.stdout || '').slice(-600)}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.eps.length) {
    console.error('Usage: node tools/gen-short-vo.mjs --ep <dir> [--ep <dir2> ...] [--voice mahaputra] [--account el1|el2] [--speed 1.09] [--run] [--force]');
    process.exit(1);
  }

  let totalChars = 0;
  let totalGen = 0;

  for (const epDir of opts.eps) {
    const slug = path.basename(epDir);
    const scriptPath = path.join(epDir, 'script.txt');
    if (!fs.existsSync(scriptPath)) {
      console.error(`[SKIP] Missing script.txt in ${epDir}`);
      continue;
    }
    const text = fs.readFileSync(scriptPath, 'utf8').replace(/\s+/g, ' ').trim();
    const isDp = epDir.toLowerCase().includes('daily-psychology');
    const defaultSpeed = isDp ? 1.09 : 1.04;
    const speed = opts.speed ?? defaultSpeed;
    const cfg = loadVoiceConfig(opts.voice, speed, epDir, opts.account);
    const keyHint = cfg.apiKey ? `...${cfg.apiKey.slice(-4)}` : 'MISSING';

    const assetsDir = path.join(epDir, 'assets');
    fs.mkdirSync(assetsDir, { recursive: true });
    const outMp3 = path.join(assetsDir, `${slug}_VO_${cfg.voiceProfile}.mp3`);
    const exists = fs.existsSync(outMp3);
    const words = text.split(/\s+/).filter(Boolean).length;

    console.log(`\n[${slug}] ${words} words | ${text.length} chars | account=${cfg.accountName} (${keyHint}) | voice=${cfg.voiceProfile} (${cfg.voiceId}) | model=${cfg.modelId} | speed=${cfg.voiceSettings.speed ?? 1.0}x`);
    console.log(`  Output: ${outMp3} ${exists ? '(EXISTS)' : '(NEW)'}`);

    if (!opts.run) {
      if (!exists || opts.force) {
        totalChars += text.length;
        totalGen += 1;
      }
      continue;
    }

    if (opts.trimOnly) {
      if (!exists) {
        const rawMp3 = fs.readdirSync(assetsDir)
          .filter((n) => /\.mp3$/i.test(n) && !/^_/.test(n) && !/_VO_/i.test(n))
          .map((n) => path.join(assetsDir, n))
          .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
        if (!rawMp3) throw new Error(`--trim-only: tidak ada file MP3 di ${assetsDir}`);
        fs.copyFileSync(rawMp3, outMp3);
        console.log(`  -> Copied manual MP3: ${path.basename(rawMp3)} -> ${path.basename(outMp3)}`);
      }
      const trim = trimSilence(outMp3, { keepLead: 0.01, keepTrail: isDp ? 0.02 : 0.06 });
      console.log(`  -> Trimmed existing: ${trim.oldDur.toFixed(2)}s -> ${trim.newDur.toFixed(2)}s`);
    } else if (!exists || opts.force) {
      if (!cfg.apiKey) throw new Error(`API key missing for account "${cfg.accountName}" in elevenlabs-key.local.json`);
      console.log(`  -> Calling ElevenLabs API [account=${cfg.accountName} (${keyHint})]...`);
      await callElevenLabs(text, outMp3, cfg);
      const trim = trimSilence(outMp3, { keepLead: 0.01, keepTrail: isDp ? 0.02 : 0.06 });
      console.log(`  -> Saved & trimmed: ${trim.oldDur.toFixed(2)}s -> ${trim.newDur.toFixed(2)}s`);
      totalChars += text.length;
      totalGen += 1;
    } else {
      console.log('  -> Already exists (use --force to regenerate)');
    }

    if (!opts.skipAlign) {
      const wordsOut = path.join(epDir, 'words.json');
      const normEp = String(epDir || '').toLowerCase().replace(/\\/g, '/');
      const keepPunct = normEp.includes('daily-psychology') || normEp.includes('solo-builder');
      console.log(`  -> Running Whisper forced alignment (align.py${keepPunct ? ' --keep-punct' : ''})...`);
      alignVo(outMp3, scriptPath, wordsOut, opts.lang, keepPunct);
      const dur = probeDuration(outMp3);
      console.log(`  -> Aligned words.json OK (VO dur=${dur.toFixed(2)}s)`);
      if (fs.existsSync(wordsOut)) {
        try {
          const wj = JSON.parse(fs.readFileSync(wordsOut, 'utf8'));
          const wList = Array.isArray(wj.words) ? wj.words : [];
          const speechDur = wList.reduce((acc, w) => acc + Math.max(0, Number(w.end) - Number(w.start)), 0);
          const totalDur = Number(wj.audio_duration || dur || 0);
          if (wList.length > 0 && speechDur > 0 && totalDur > 0) {
            const speechWps = wList.length / speechDur;
            const totalWps = wList.length / totalDur;
            const pausePct = Math.round(((totalDur - speechDur) / totalDur) * 100);
            console.log(`  -> [PACE] words=${wList.length} | dur=${totalDur.toFixed(2)}s | speech_wps=${speechWps.toFixed(2)} w/s | total_wps=${totalWps.toFixed(2)} w/s | pause=${pausePct}%`);
            if (!isDp && normEp.includes('solo-builder')) {
              if (speechWps < 3.25) {
                console.warn(`  [GUARD - PACE PELAN] speech_wps=${speechWps.toFixed(2)} < 3.25 (benchmark V49 = 3.42 w/s). Pertimbangkan percepat tempo MP3 (ffmpeg atempo ~1.07-1.10) + re-align sebelum menyusun scene!`);
              }
              if (totalDur < 28.0 || totalDur > 33.0) {
                console.warn(`  [GUARD - DURASI] durasi VO ${totalDur.toFixed(2)}s di luar target 28.0–32.5s (cek kelengkapan Hook + Solusi + Live Proof + CTA).`);
              }
            }
          }
        } catch { /* ignore pace metric parse error */ }
      }
    }

    // Update project.json audioPath
    const projPath = path.join(epDir, 'project.json');
    if (fs.existsSync(projPath)) {
      const proj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
      proj.audioPath = outMp3;
      const dur = probeDuration(outMp3);
      if (dur > 0) proj.renderDuration = Math.ceil(dur);
      proj.updatedAt = new Date().toISOString();
      fs.writeFileSync(projPath, JSON.stringify(proj, null, 2));
      console.log('  -> Updated project.json audioPath');
    }
  }

  console.log(`\n=== SUMMARY (${opts.run ? 'EXECUTED' : 'DRY-RUN — 0 CREDITS'}) ===`);
  console.log(`Episodes to generate: ${totalGen} | Total characters: ${totalChars}`);
  if (!opts.run) console.log('Add `--run` to execute ElevenLabs API generation.');
}

main().catch((err) => {
  console.error('[ERROR]', err.message);
  if (/ElevenLabs HTTP/i.test(String(err.message || ''))) {
    console.error('[GUARD] Generate VO API gagal pada akun default channel. DILARANG pindah ke --account lain tanpa izin user — STOP dan tanyakan apakah user ingin generate VO secara manual!');
  }
  process.exit(1);
});