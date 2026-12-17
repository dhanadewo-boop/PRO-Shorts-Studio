#!/usr/bin/env node
/**
 * PRO-Shorts-Studio — Local YouTube Packaging & Readability Simulator (tools/ctr-sim.mjs)
 *
 * Renders a 1:1 pixel diagnostic board for a YouTube 16:9 thumbnail candidate:
 *  - YouTube Home Feed cards (360x202px) on Dark & Light backgrounds
 *  - YouTube Suggested Sidebar rows (168x94px) on Dark & Light backgrounds
 *  - Squint Tests (Color Blur & Grayscale Blur at 360x202px)
 *  - Bottom-Right Duration Badge Safe-Zone overlay (640x360px)
 *  - Optional Local Comparison Grid if --refs <dir> contains local images
 *    (strictly offline: NEVER downloads or scrapes competitor thumbnails!)
 *
 * Usage:
 *   node .agents/skills/reel-economy-packaging/references/optional/ctr-sim.mjs --in path/to/thumb.jpg [--title "Title"] [--duration "8:45"]
 *                          [--channel "Reel Economy"] [--refs path/to/local-refs]
 *                          [--out path/to/output.png]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { loadConfig } from '../../../../../engine/config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '../../../../..');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        out[k] = true;
      } else {
        out[k] = next;
        i++;
      }
    }
  }
  return out;
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Reads image dimensions from PNG / JPEG / WebP binary headers without external dependencies.
 */
function readImageInfo(filePath) {
  const buf = fs.readFileSync(filePath);
  const bytes = buf.length;
  const ext = path.extname(filePath).toLowerCase().replace('.', '');
  let width = null;
  let height = null;
  let format = ext.toUpperCase();

  // PNG: 8-byte signature + IHDR chunk (width at 16..19, height at 20..23)
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    format = 'PNG';
    width = buf.readUInt32BE(16);
    height = buf.readUInt32BE(20);
  }
  // JPEG: scan SOF0..SOF3 / SOF5..SOF7 / SOF9..SOF11 / SOF13..SOF15 markers
  else if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    format = 'JPG';
    let offset = 2;
    while (offset + 8 < buf.length) {
      if (buf[offset] !== 0xff) { offset++; continue; }
      while (offset < buf.length && buf[offset] === 0xff) offset++;
      if (offset >= buf.length) break;
      const marker = buf[offset++];
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 1 >= buf.length) break;
      const segLen = buf.readUInt16BE(offset);
      const isSof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
                    (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 6 < buf.length) {
        height = buf.readUInt16BE(offset + 3);
        width = buf.readUInt16BE(offset + 5);
        break;
      }
      if (segLen < 2) break;
      offset += segLen;
    }
  }
  // WebP: RIFF....WEBP (VP8 / VP8L / VP8X)
  else if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    format = 'WEBP';
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      width = 1 + buf.readUIntLE(24, 3);
      height = 1 + buf.readUIntLE(27, 3);
    } else if (chunk === 'VP8 ' && buf.length >= 30) {
      width = buf.readUInt16LE(26) & 0x3fff;
      height = buf.readUInt16LE(28) & 0x3fff;
    } else if (chunk === 'VP8L' && buf.length >= 25) {
      const bits = buf.readUInt32LE(21);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
    }
  }

  return { width, height, format, bytes };
}

function listLocalRefs(refsDir, excludeAbsPath) {
  if (!refsDir) return [];
  const absDir = path.resolve(refsDir);
  if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) return [];
  const allowed = new Set(['.jpg', '.jpeg', '.png', '.webp']);
  return fs.readdirSync(absDir)
    .filter((name) => allowed.has(path.extname(name).toLowerCase()))
    .map((name) => path.join(absDir, name))
    .filter((p) => path.resolve(p).toLowerCase() !== excludeAbsPath.toLowerCase())
    .sort()
    .slice(0, 5);
}

function buildHtml({ candidateUrl, title, duration, channel, info, refItems }) {
  const safeTitle = escapeHtml(title);
  const safeDur = escapeHtml(duration);
  const safeCh = escapeHtml(channel);
  const titleLen = title.length;
  const aspectOk = info.width && info.height ? Math.abs(info.width / info.height - 16 / 9) < 0.02 : false;
  const resOk = info.width >= 640 && info.height >= 360;
  const desktopSizeOk = info.bytes <= 50 * 1024 * 1024;
  const mobileApiSafe = info.bytes <= 2 * 1024 * 1024;
  const formatOk = info.format === 'JPG' || info.format === 'PNG' || info.format === 'GIF';

  const sizeLabel = info.bytes >= 1024 * 1024
    ? `${(info.bytes / (1024 * 1024)).toFixed(2)} MB`
    : `${(info.bytes / 1024).toFixed(1)} KB`;

  const hasRefs = refItems.length > 0;

  // Build optional local comparison feed (candidate placed in slot #2 for realistic glance test)
  const feedCards = [];
  if (hasRefs) {
    const all = [...refItems.map((r) => ({ ...r, isCandidate: false }))];
    const insertIdx = Math.min(1, all.length);
    all.splice(insertIdx, 0, {
      url: candidateUrl,
      label: title,
      channel,
      duration,
      isCandidate: true,
    });
    for (const item of all.slice(0, 6)) {
      feedCards.push(item);
    }
  }

  const refsSectionHtml = hasRefs
    ? `
    <div class="section">
      <div class="sec-hdr">
        <span class="sec-num">5</span>
        <span class="sec-title">Local Reference Comparison — Dark Home (360×202px) &amp; Suggested (168×94px)</span>
        <span class="sec-sub">${refItems.length} file lokal dari --refs (kandidat ditandai garis tipis cyan)</span>
      </div>
      <div class="ref-split">
        <div class="yt-surface dark" style="padding:16px;">
          <div class="surface-lbl">HOME FEED DARK (360×202px)</div>
          <div class="home-grid-2">
            ${feedCards.slice(0, 4).map((c) => `
              <div class="yt-home-card${c.isCandidate ? ' cand-mark' : ''}">
                <div class="thumb-360">
                  <img src="${c.url}" alt="" />
                  <span class="dur-badge">${escapeHtml(c.duration)}</span>
                </div>
                <div class="yt-meta">
                  <div class="yt-av${c.isCandidate ? ' cand' : ''}"></div>
                  <div class="yt-text">
                    <div class="yt-t-home">${escapeHtml(c.label)}</div>
                    <div class="yt-sub">${escapeHtml(c.channel)} · 1.2K views</div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="yt-surface dark" style="padding:16px;">
          <div class="surface-lbl">SUGGESTED SIDEBAR DARK (168×94px)</div>
          <div class="sug-col">
            ${feedCards.map((c) => `
              <div class="yt-sug-row${c.isCandidate ? ' cand-mark' : ''}">
                <div class="thumb-168">
                  <img src="${c.url}" alt="" />
                  <span class="dur-badge sm">${escapeHtml(c.duration)}</span>
                </div>
                <div class="yt-sug-text">
                  <div class="yt-t-sug">${escapeHtml(c.label)}</div>
                  <div class="yt-sub sm">${escapeHtml(c.channel)}</div>
                  <div class="yt-sub sm">New</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>`
    : `
    <div class="note-bar">
      <b>Mode Standalone (tanpa folder referensi lokal):</b> Untuk membandingkan dengan thumbnail referensi lokal, isi gambar ke folder lokal (mis. <code>tools/ctr-sim-refs/</code>) lalu jalankan ulang dengan <code>--refs tools/ctr-sim-refs</code>. Skrip ini 100% lokal &amp; tidak pernah mengunduh gambar dari internet.
    </div>`;

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1240px;
    background: #111827;
    color: #F8FAFC;
    font-family: "Segoe UI", Roboto, system-ui, -apple-system, sans-serif;
    padding: 24px 28px 30px;
  }
  .header {
    background: #1E293B;
    border: 1px solid #334155;
    border-radius: 14px;
    padding: 16px 20px;
    margin-bottom: 18px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }
  .h-title { font-size: 20px; font-weight: 800; color: #FFFFFF; }
  .h-meta { font-size: 13px; color: #CBD5E1; margin-top: 4px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
  .chip {
    font-size: 12px; font-weight: 700; padding: 5px 10px; border-radius: 8px;
    background: #0F172A; border: 1px solid #475569; color: #E2E8F0; white-space: nowrap;
  }
  .chip.ok { border-color: #22C55E; color: #86EFAC; background: rgba(22,163,74,0.14); }
  .chip.warn { border-color: #F59E0B; color: #FDE047; background: rgba(245,158,11,0.14); }
  .chip.bad { border-color: #EF4444; color: #FCA5A5; background: rgba(239,68,68,0.16); }

  .section {
    background: #1E293B;
    border: 1px solid #334155;
    border-radius: 14px;
    padding: 16px 18px 18px;
    margin-bottom: 16px;
  }
  .sec-hdr {
    display: flex; align-items: center; gap: 10px; margin-bottom: 14px;
  }
  .sec-num {
    width: 24px; height: 24px; border-radius: 7px;
    background: #2563EB; color: #FFFFFF; font-size: 13px; font-weight: 800;
    display: inline-flex; align-items: center; justify-content: center;
  }
  .sec-title { font-size: 15px; font-weight: 800; color: #F8FAFC; }
  .sec-sub { font-size: 12.5px; color: #94A3B8; margin-left: auto; }

  .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .yt-surface {
    border-radius: 12px; padding: 14px 16px 16px; border: 1px solid #334155;
  }
  .yt-surface.dark { background: #0F0F0F; color: #F1F1F1; }
  .yt-surface.light { background: #FFFFFF; color: #0F0F0F; border-color: #CBD5E1; }
  .surface-lbl {
    font-size: 11px; font-weight: 800; letter-spacing: 0.7px; margin-bottom: 10px;
    opacity: 0.65;
  }

  /* Exact 1:1 360x202px YouTube Home Card */
  .yt-home-card { width: 360px; }
  .thumb-360 {
    position: relative; width: 360px; height: 202px; border-radius: 12px;
    overflow: hidden; background: #000000;
  }
  .thumb-360 img { width: 360px; height: 202px; object-fit: cover; display: block; }
  .dur-badge {
    position: absolute; right: 8px; bottom: 8px;
    background: rgba(0, 0, 0, 0.84); color: #FFFFFF;
    font-size: 12px; font-weight: 700; line-height: 1;
    padding: 3px 5px; border-radius: 4px; letter-spacing: 0.2px;
  }
  .dur-badge.sm { right: 4px; bottom: 4px; font-size: 11px; padding: 2px 4px; }
  .yt-meta { display: flex; gap: 11px; margin-top: 10px; }
  .yt-av {
    width: 36px; height: 36px; border-radius: 50%; background: #475569; flex-shrink: 0;
  }
  .yt-av.cand { background: #DC2626; }
  .yt-text { flex: 1; min-width: 0; }
  .yt-t-home {
    font-size: 15px; font-weight: 600; line-height: 1.32;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .yt-sub { font-size: 12.5px; opacity: 0.68; margin-top: 4px; }
  .yt-sub.sm { font-size: 11.5px; margin-top: 2px; }

  /* Exact 1:1 168x94px YouTube Suggested Sidebar Row */
  .yt-sug-row { display: flex; gap: 10px; width: 390px; align-items: flex-start; }
  .thumb-168 {
    position: relative; width: 168px; height: 94px; border-radius: 8px;
    overflow: hidden; background: #000000; flex-shrink: 0;
  }
  .thumb-168 img { width: 168px; height: 94px; object-fit: cover; display: block; }
  .yt-sug-text { flex: 1; min-width: 0; }
  .yt-t-sug {
    font-size: 13.5px; font-weight: 600; line-height: 1.3;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }

  /* Squint Test + Safe Zone layout */
  .diag-grid { display: grid; grid-template-columns: 390px 1fr; gap: 18px; align-items: start; }
  .squint-stack { display: flex; flex-direction: column; gap: 12px; }
  .sq-box {
    background: #0F0F0F; border: 1px solid #334155; border-radius: 12px; padding: 12px;
  }
  .sq-img-wrap { width: 360px; height: 202px; border-radius: 10px; overflow: hidden; background: #000; }
  .sq-img-wrap img { width: 360px; height: 202px; object-fit: cover; display: block; }
  .blur-color img { filter: blur(5px); transform: scale(1.04); }
  .blur-gray img { filter: grayscale(100%) blur(4px); transform: scale(1.04); }

  /* Safe-Zone Duration Badge Overlay (exact 50% scale of 1280x720 = 640x360px) */
  .safe-wrap {
    background: #0F0F0F; border: 1px solid #334155; border-radius: 12px; padding: 14px;
    display: flex; flex-direction: column; align-items: center;
  }
  .safe-stage {
    position: relative; width: 640px; height: 360px; border-radius: 8px; overflow: hidden; background: #000;
  }
  .safe-stage img { width: 640px; height: 360px; object-fit: cover; display: block; }
  .thirds-v1, .thirds-v2, .thirds-h1, .thirds-h2 {
    position: absolute; pointer-events: none; background: rgba(255,255,255,0.22);
  }
  .thirds-v1 { left: 33.33%; top: 0; bottom: 0; width: 1px; }
  .thirds-v2 { left: 66.66%; top: 0; bottom: 0; width: 1px; }
  .thirds-h1 { top: 33.33%; left: 0; right: 0; height: 1px; }
  .thirds-h2 { top: 66.66%; left: 0; right: 0; height: 1px; }
  /* Bottom-right YouTube duration badge no-go zone: right 16% x bottom 17% */
  .dur-zone {
    position: absolute; right: 0; bottom: 0; width: 104px; height: 62px;
    background: repeating-linear-gradient(
      -45deg,
      rgba(239, 68, 68, 0.36),
      rgba(239, 68, 68, 0.36) 6px,
      rgba(239, 68, 68, 0.14) 6px,
      rgba(239, 68, 68, 0.14) 12px
    );
    border-top: 2px dashed #F87171;
    border-left: 2px dashed #F87171;
  }
  .dur-zone-lbl {
    position: absolute; right: 6px; top: 4px;
    font-size: 9.5px; font-weight: 800; color: #FECACA;
    text-shadow: 0 1px 3px #000;
  }
  .safe-legend {
    margin-top: 10px; font-size: 12px; color: #94A3B8; width: 640px;
    display: flex; justify-content: space-between;
  }

  .ref-split { display: grid; grid-template-columns: 760px 1fr; gap: 14px; }
  .home-grid-2 { display: grid; grid-template-columns: 360px 360px; gap: 12px; }
  .sug-col { display: flex; flex-direction: column; gap: 10px; }
  .cand-mark { outline: 2px solid #38BDF8; outline-offset: 4px; border-radius: 10px; }

  .note-bar {
    background: #0F172A; border: 1px dashed #475569; border-radius: 10px;
    padding: 11px 16px; font-size: 12.5px; color: #94A3B8; line-height: 1.45;
  }
  .note-bar b { color: #E2E8F0; }
  .note-bar code { background: #1E293B; color: #93C5FD; padding: 1px 5px; border-radius: 4px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="h-title">CTR Packaging Simulator (1:1 CSS Pixel Check)</div>
      <div class="h-meta">Judul (${titleLen} karakter): <b>${safeTitle}</b></div>
    </div>
    <div class="chips">
      <span class="chip ${resOk && aspectOk ? 'ok' : 'bad'}">${info.width || '?'}×${info.height || '?'} (${aspectOk ? '16:9 OK' : 'Cek Rasio'})</span>
      <span class="chip ${formatOk ? 'ok' : 'warn'}">${escapeHtml(info.format)}</span>
      <span class="chip ${desktopSizeOk ? (mobileApiSafe ? 'ok' : 'warn') : 'bad'}">${sizeLabel} ${mobileApiSafe ? '(≤2MB API/HP OK)' : '(≤50MB Desktop)'}</span>
      <span class="chip">Badge: ${safeDur}</span>
    </div>
  </div>

  <div class="section">
    <div class="sec-hdr">
      <span class="sec-num">1</span>
      <span class="sec-title">YouTube Home Feed — Ukuran Asli 360×202px (Latar Gelap &amp; Terang)</span>
      <span class="sec-sub">Cek keterbacaan sekilas &amp; kontras pinggiran</span>
    </div>
    <div class="row-2">
      <div class="yt-surface dark">
        <div class="surface-lbl">HOME FEED — DARK MODE (#0F0F0F)</div>
        <div class="yt-home-card">
          <div class="thumb-360">
            <img src="${candidateUrl}" alt="" />
            <span class="dur-badge">${safeDur}</span>
          </div>
          <div class="yt-meta">
            <div class="yt-av cand"></div>
            <div class="yt-text">
              <div class="yt-t-home">${safeTitle}</div>
              <div class="yt-sub">${safeCh} · 2 views · 2 days ago</div>
            </div>
          </div>
        </div>
      </div>
      <div class="yt-surface light">
        <div class="surface-lbl">HOME FEED — LIGHT MODE (#FFFFFF)</div>
        <div class="yt-home-card">
          <div class="thumb-360">
            <img src="${candidateUrl}" alt="" />
            <span class="dur-badge">${safeDur}</span>
          </div>
          <div class="yt-meta">
            <div class="yt-av cand"></div>
            <div class="yt-text">
              <div class="yt-t-home">${safeTitle}</div>
              <div class="yt-sub">${safeCh} · 2 views · 2 days ago</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="sec-hdr">
      <span class="sec-num">2</span>
      <span class="sec-title">YouTube Suggested Sidebar — Ukuran Asli 168×94px (Latar Gelap &amp; Terang)</span>
      <span class="sec-sub">Uji keterbacaan terketat (aturan praktis kreator)</span>
    </div>
    <div class="row-2">
      <div class="yt-surface dark">
        <div class="surface-lbl">SUGGESTED SIDEBAR — DARK MODE (#0F0F0F)</div>
        <div class="yt-sug-row">
          <div class="thumb-168">
            <img src="${candidateUrl}" alt="" />
            <span class="dur-badge sm">${safeDur}</span>
          </div>
          <div class="yt-sug-text">
            <div class="yt-t-sug">${safeTitle}</div>
            <div class="yt-sub sm">${safeCh}</div>
            <div class="yt-sub sm">2 views · 2 days ago</div>
          </div>
        </div>
      </div>
      <div class="yt-surface light">
        <div class="surface-lbl">SUGGESTED SIDEBAR — LIGHT MODE (#FFFFFF)</div>
        <div class="yt-sug-row">
          <div class="thumb-168">
            <img src="${candidateUrl}" alt="" />
            <span class="dur-badge sm">${safeDur}</span>
          </div>
          <div class="yt-sug-text">
            <div class="yt-t-sug">${safeTitle}</div>
            <div class="yt-sub sm">${safeCh}</div>
            <div class="yt-sub sm">2 views · 2 days ago</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="sec-hdr">
      <span class="sec-num">3</span>
      <span class="sec-title">Squint Test (Blur + Grayscale) &amp; Zona Aman Badge Durasi Kanan Bawah</span>
      <span class="sec-sub">Pastikan 1 titik fokus jelas &amp; pojok kanan bawah bebas elemen penting</span>
    </div>
    <div class="diag-grid">
      <div class="squint-stack">
        <div class="sq-box">
          <div class="surface-lbl">SQUINT TEST A — COLOR BLUR (5px) · 360×202px</div>
          <div class="sq-img-wrap blur-color"><img src="${candidateUrl}" alt="" /></div>
        </div>
        <div class="sq-box">
          <div class="surface-lbl">SQUINT TEST B — GRAYSCALE + BLUR (4px) · KONTRAST NILAI</div>
          <div class="sq-img-wrap blur-gray"><img src="${candidateUrl}" alt="" /></div>
        </div>
      </div>
      <div class="safe-wrap">
        <div class="surface-lbl" style="align-self:flex-start;">DURATION BADGE SAFE-ZONE OVERLAY (640×360px = 50% DARI 1280×720)</div>
        <div class="safe-stage">
          <img src="${candidateUrl}" alt="" />
          <div class="thirds-v1"></div><div class="thirds-v2"></div>
          <div class="thirds-h1"></div><div class="thirds-h2"></div>
          <div class="dur-zone">
            <span class="dur-zone-lbl">NO-GO ZONE</span>
            <span class="dur-badge">${safeDur}</span>
          </div>
        </div>
        <div class="safe-legend">
          <span>Arsir merah kanan bawah = zona badge durasi (~16% × 17%)</span>
          <span>Garis putih = Rule of Thirds</span>
        </div>
      </div>
    </div>
  </div>

  ${refsSectionHtml}
</body>
</html>`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.in || args.help) {
    console.log(
      'Usage:\n  node .agents/skills/reel-economy-packaging/references/optional/ctr-sim.mjs --in <thumbnail.jpg|png> [--title "Video Title"] [--duration "8:45"] [--channel "Reel Economy"] [--refs <local-dir>] [--out <output.png>]'
    );
    process.exit(args.help ? 0 : 1);
  }

  const inPath = path.resolve(String(args.in));
  if (!fs.existsSync(inPath)) {
    console.error(`[ctr-sim] Input file not found: ${inPath}`);
    process.exit(1);
  }

  const inParsed = path.parse(inPath);
  const outPath = args.out
    ? path.resolve(String(args.out))
    : path.join(inParsed.dir, `${inParsed.name}_ctr-sim.png`);

  const title = args.title ? String(args.title) : inParsed.name.replace(/[_-]+/g, ' ');
  const duration = args.duration ? String(args.duration) : '10:00';
  const channel = args.channel ? String(args.channel) : 'Reel Economy';

  const info = readImageInfo(inPath);
  const refPaths = listLocalRefs(args.refs, inPath);
  const refItems = refPaths.map((p) => ({
    url: pathToFileURL(p).href,
    label: path.parse(p).name.replace(/[_-]+/g, ' '),
    channel: 'Local Ref',
    duration: '12:34',
  }));

  const html = buildHtml({
    candidateUrl: pathToFileURL(inPath).href,
    title,
    duration,
    channel,
    info,
    refItems,
  });

  const boardW = 1240;
  const boardH = refItems.length > 0 ? 1960 : 1480;

  const tmpHtml = path.join(os.tmpdir(), `ctr-sim-${process.pid}-${Date.now()}.html`);
  fs.writeFileSync(tmpHtml, html, 'utf8');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.rmSync(outPath, { force: true });

  const CONFIG = loadConfig();
  const profile = path.join(STUDIO_ROOT, '.chrome-profile-shot');
  fs.mkdirSync(profile, { recursive: true });

  try {
    const res = spawnSync(CONFIG.paths.chrome, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      `--user-data-dir=${profile}`, '--force-device-scale-factor=1',
      '--allow-file-access-from-files', `--window-size=${boardW},${boardH}`,
      '--virtual-time-budget=2500', `--screenshot=${outPath}`,
      pathToFileURL(tmpHtml).href,
    ], { encoding: 'utf8', timeout: 60000 });

    if (!fs.existsSync(outPath)) {
      console.error('[ctr-sim] Render FAILED', res.status, (res.stderr || '').slice(-800));
      process.exit(1);
    }
  } finally {
    fs.rmSync(tmpHtml, { force: true });
  }

  const outKb = (fs.statSync(outPath).size / 1024).toFixed(1);
  const inKb = (info.bytes / 1024).toFixed(1);
  const ratio = info.width && info.height ? (info.width / info.height).toFixed(3) : '?';
  console.log(`[ctr-sim] Input  : ${inPath}`);
  console.log(`[ctr-sim] Spec   : ${info.width}x${info.height} (ratio ${ratio}) | ${info.format} | ${inKb} KB`);
  console.log(`[ctr-sim] Refs   : ${refItems.length} local file(s)${refItems.length === 0 ? ' (standalone mode)' : ''}`);
  console.log(`[ctr-sim] Output : ${outPath} (${outKb} KB)`);
}

main();
