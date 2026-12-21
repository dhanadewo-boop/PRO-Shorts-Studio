import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, STUDIO_ROOT } from './config.mjs';

const CHANNELS_ROOT = path.resolve(STUDIO_ROOT, 'channels');

export function parseEpisodeFromPath(filePath) {
  if (!filePath) return null;
  const resolved = path.resolve(filePath);
  const rel = path.relative(CHANNELS_ROOT, resolved);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const parts = rel.split(path.sep).filter(Boolean);
  if (parts.length < 2) return null;
  const [channel, slug] = parts;
  if (!channel || !slug || slug.startsWith('_')) return null;
  return {
    channel,
    slug,
    epDir: path.join(CHANNELS_ROOT, channel, slug),
  };
}

function shouldCopy(src, dest) {
  if (!fs.existsSync(src)) return false;
  if (!fs.existsSync(dest)) return true;
  try {
    const sStat = fs.statSync(src);
    const dStat = fs.statSync(dest);
    if (sStat.size !== dStat.size) return true;
    return Math.abs(sStat.mtimeMs - dStat.mtimeMs) > 1500;
  } catch {
    return true;
  }
}

function collectEpisodeExportFiles(epDir, outFile = '') {
  const candidates = new Set();
  if (outFile && fs.existsSync(outFile)) {
    candidates.add(path.resolve(outFile));
  }
  if (!epDir || !fs.existsSync(epDir)) return [...candidates];

  const outDir = path.join(epDir, 'output');
  if (fs.existsSync(outDir)) {
    const outFiles = fs.readdirSync(outDir);
    const hasYtMaster = outFiles.some((n) => /-final-.*youtube\.mp4$/i.test(n));
    for (const name of outFiles) {
      const isShortFinal = /_Final.*\.mp4$/i.test(name);
      const isLongFinal = hasYtMaster
        ? /-final-.*youtube\.mp4$/i.test(name)
        : /-final-.*\.mp4$/i.test(name);
      const isThumb16x9 = /^thumbnail_16x9_(launch|backup|swap)\.png$/i.test(name);
      if (isShortFinal || isLongFinal || isThumb16x9) {
        candidates.add(path.join(outDir, name));
      }
    }
  }

  for (const relName of ['thumbnail_9x16.png', 'publish-pack.md']) {
    const p = path.join(epDir, relName);
    if (fs.existsSync(p)) candidates.add(p);
  }

  return [...candidates];
}

export function syncEpisodeExportToDrive({ channel = '', slug = '', epDir = '', outFile = '', quiet = false } = {}) {
  const cfg = loadConfig();
  const driveBase = cfg.paths?.finalExportsDriveDir;
  if (!driveBase) {
    return { synced: false, reason: 'finalExportsDriveDir not configured', copied: [], skipped: [] };
  }

  const parsed = (!channel || !slug || !epDir)
    ? (parseEpisodeFromPath(outFile) || parseEpisodeFromPath(epDir))
    : null;
  const effChannel = channel || parsed?.channel || '';
  const effSlug = slug || parsed?.slug || '';
  const effEpDir = epDir || parsed?.epDir || '';

  if (!effChannel || !effSlug || !effEpDir) {
    return { synced: false, reason: 'episode context not resolved', copied: [], skipped: [] };
  }

  const driveParent = path.dirname(path.resolve(driveBase));
  if (!fs.existsSync(driveBase) && !fs.existsSync(driveParent)) {
    if (!quiet) console.warn(`[ExportSync] Drive folder unavailable, skipped: ${driveBase}`);
    return { synced: false, reason: 'drive unavailable', copied: [], skipped: [] };
  }

  const sources = collectEpisodeExportFiles(effEpDir, outFile);
  if (sources.length === 0) {
    return { synced: true, targetDir: '', copied: [], skipped: [] };
  }

  const targetDir = path.join(driveBase, effChannel, effSlug);
  fs.mkdirSync(targetDir, { recursive: true });

  const copied = [];
  const skipped = [];

  for (const src of sources) {
    const dest = path.join(targetDir, path.basename(src));
    if (shouldCopy(src, dest)) {
      fs.copyFileSync(src, dest);
      try {
        const st = fs.statSync(src);
        fs.utimesSync(dest, st.atime, st.mtime);
      } catch {
        // ignore timestamp sync failures on virtual drives
      }
      copied.push(dest);
    } else {
      skipped.push(dest);
    }
  }

  if (!quiet && copied.length > 0) {
    console.log(`[ExportSync] Synced ${copied.length} file(s) to GDrive: ${targetDir}`);
  }

  return { synced: true, targetDir, copied, skipped };
}

export function syncAllEpisodesToDrive({ channelFilter = '', quiet = false } = {}) {
  const cfg = loadConfig();
  const driveBase = cfg.paths?.finalExportsDriveDir;
  if (!driveBase) {
    throw new Error('finalExportsDriveDir belum dikonfigurasi di config.json.');
  }
  if (!fs.existsSync(CHANNELS_ROOT)) {
    return { channels: 0, episodes: 0, copied: 0, skipped: 0 };
  }

  let episodes = 0;
  let totalCopied = 0;
  let totalSkipped = 0;
  const channels = fs.readdirSync(CHANNELS_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
    .map((d) => d.name)
    .filter((name) => !channelFilter || name === channelFilter);

  for (const ch of channels) {
    const chDir = path.join(CHANNELS_ROOT, ch);
    const slugs = fs.readdirSync(chDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
      .map((d) => d.name)
      .sort();

    for (const slug of slugs) {
      const epDir = path.join(chDir, slug);
      const res = syncEpisodeExportToDrive({ channel: ch, slug, epDir, quiet: true });
      if (res.copied.length > 0 || res.skipped.length > 0) {
        episodes++;
        totalCopied += res.copied.length;
        totalSkipped += res.skipped.length;
        if (!quiet && res.copied.length > 0) {
          console.log(`[ExportSync] ${ch}/${slug}: +${res.copied.length} copied (${res.skipped.length} up-to-date)`);
        }
      }
    }
  }

  if (!quiet) {
    console.log(`[ExportSync] DONE: ${episodes} episode(s) checked -> ${totalCopied} copied, ${totalSkipped} already up-to-date -> ${driveBase}`);
  }
  return { channels: channels.length, episodes, copied: totalCopied, skipped: totalSkipped, driveBase };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  const doAll = args.includes('--all');
  const chIdx = args.indexOf('--channel');
  const channelFilter = chIdx >= 0 ? String(args[chIdx + 1] || '').trim() : '';
  const epIdx = args.indexOf('--ep');
  const epPath = epIdx >= 0 ? String(args[epIdx + 1] || '').trim() : '';

  if (doAll) {
    syncAllEpisodesToDrive({ channelFilter });
  } else if (epPath) {
    syncEpisodeExportToDrive({ epDir: path.resolve(epPath) });
  } else {
    console.log('Usage:\n  node engine/export-sync.mjs --all [--channel <id>]\n  node engine/export-sync.mjs --ep <channels/channel/slug>');
  }
}
