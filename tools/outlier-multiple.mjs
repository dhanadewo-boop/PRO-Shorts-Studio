#!/usr/bin/env node
/**
 * PRO-Shorts-Studio — Outlier Multiple Calculator (tools/outlier-multiple.mjs)
 *
 * Pure offline Node.js tool (zero external dependencies, zero network access).
 * Computes each channel's median views from a local JSON listing and calculates
 * multiple = views / median for channels with sample size n >= 4.
 *
 * Always displays multiple side-by-side with absolute views, channel median,
 * and sample count n, because high multiples on channels with sub-1,000 medians
 * can look misleading without absolute view context.
 *
 * Usage:
 *   node tools/outlier-multiple.mjs --in <videos.json> [--min 1.5] [--max 999] [--json] [--out <result.txt|json>]
 */

import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const out = { positional: [] };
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
    } else {
      out.positional.push(a);
    }
  }
  return out;
}

function parseViews(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return raw;
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[,_\s]/g, '');
    if (/^\d+(\.\d+)?$/.test(cleaned)) {
      const n = Number(cleaned);
      if (Number.isFinite(n) && n >= 0) return n;
    }
  }
  return null;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function fmtNum(n) {
  if (n === null || n === undefined) return 'n/a';
  return Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || (!args.in && args.positional.length === 0)) {
    console.log(
      'Usage:\n  node tools/outlier-multiple.mjs --in <videos.json> [--min 0] [--max <num>] [--json] [--out <file>]'
    );
    process.exit(args.help ? 0 : 1);
  }

  const inFile = path.resolve(String(args.in || args.positional[0]));
  if (!fs.existsSync(inFile)) {
    console.error(`[outlier-multiple] Input file not found: ${inFile}`);
    process.exit(1);
  }

  const rawText = fs.readFileSync(inFile, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(rawText);
  const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.videos) ? parsed.videos : null;
  if (!rows) {
    console.error('[outlier-multiple] Input JSON must be an array of {channel, title, views, url, publishDate} objects.');
    process.exit(1);
  }

  const minMult = args.min !== undefined ? Number(args.min) : 0;
  const maxMult = args.max !== undefined ? Number(args.max) : Infinity;
  if (!Number.isFinite(minMult) || (args.max !== undefined && !Number.isFinite(maxMult))) {
    console.error('[outlier-multiple] --min and --max must be finite numbers.');
    process.exit(1);
  }

  const byChannel = new Map();
  let skippedInvalid = 0;

  for (const row of rows) {
    if (!row || typeof row !== 'object') {
      skippedInvalid++;
      continue;
    }
    const channel = String(row.channel || '').trim();
    const title = String(row.title || '').trim();
    const views = parseViews(row.views);
    if (!channel || !title || views === null) {
      skippedInvalid++;
      continue;
    }
    if (!byChannel.has(channel)) byChannel.set(channel, []);
    byChannel.get(channel).push({
      channel,
      title,
      views,
      url: row.url ? String(row.url) : '',
      publishDate: row.publishDate ? String(row.publishDate) : '',
    });
  }

  const thinChannels = [];
  const validResults = [];
  let validChannelCount = 0;

  for (const [channel, vids] of byChannel.entries()) {
    const n = vids.length;
    if (n < 4) {
      thinChannels.push({
        channel,
        status: 'thin',
        sampleN: n,
        videos: vids.map((v) => ({
          title: v.title,
          views: v.views,
          url: v.url,
          publishDate: v.publishDate,
        })),
      });
      continue;
    }

    const med = median(vids.map((v) => v.views));
    if (med === null || med <= 0) {
      thinChannels.push({
        channel,
        status: 'zero_median',
        sampleN: n,
        videos: vids.map((v) => ({
          title: v.title,
          views: v.views,
          url: v.url,
          publishDate: v.publishDate,
        })),
      });
      continue;
    }

    validChannelCount++;
    const lowMedianNote = med < 1000;

    for (const v of vids) {
      const mult = v.views / med;
      if (mult >= minMult && mult <= maxMult) {
        validResults.push({
          channel: v.channel,
          title: v.title,
          views: v.views,
          median: med,
          sampleN: n,
          multiple: Number(mult.toFixed(2)),
          lowMedianFlag: lowMedianNote,
          url: v.url,
          publishDate: v.publishDate,
        });
      }
    }
  }

  validResults.sort((a, b) => b.multiple - a.multiple || b.views - a.views);

  let rendered;
  if (args.json) {
    rendered = JSON.stringify(
      {
        meta: {
          input: inFile,
          totalInputRows: rows.length,
          skippedInvalidRows: skippedInvalid,
          validChannels: validChannelCount,
          thinChannelsCount: thinChannels.length,
          minMultiple: minMult,
          maxMultiple: Number.isFinite(maxMult) ? maxMult : null,
          returnedRows: validResults.length,
        },
        thinChannels,
        results: validResults,
      },
      null,
      2
    );
  } else {
    const lines = [];
    lines.push(
      `Outlier Multiple Report | input=${path.basename(inFile)} | rows=${rows.length} | valid_channels=${validChannelCount} | thin(<4)=${thinChannels.length} | filter=[>=${minMult}x${Number.isFinite(maxMult) ? `, <=${maxMult}x` : ''}] | matched=${validResults.length}`
    );
    if (skippedInvalid > 0) {
      lines.push(`Skipped invalid rows: ${skippedInvalid}`);
    }
    if (thinChannels.length > 0) {
      lines.push('');
      lines.push('--- THIN CHANNELS (n < 4 atau median=0, dilewati) ---');
      for (const tc of thinChannels) {
        lines.push(`[thin] ${tc.channel} (n=${tc.sampleN}, status=${tc.status})`);
        for (const tv of tc.videos) {
          lines.push(`       views=${fmtNum(tv.views)} | ${tv.publishDate || 'n/a'} | ${tv.title} (${tv.url})`);
        }
      }
    }
    lines.push('');
    lines.push('--- RESULTS (Selalu tampilkan kelipatan + views absolut + median + jumlah sampel n) ---');
    for (const r of validResults) {
      const flag = r.lowMedianFlag ? ' [low-median <1k]' : '';
      lines.push(
        `${r.multiple.toFixed(2).padStart(7)}x | views=${fmtNum(r.views).padStart(10)} | med=${fmtNum(r.median).padStart(9)} | n=${String(r.sampleN).padStart(2)}${flag} | ${r.channel} | ${r.publishDate || 'n/a'} | ${r.title} (${r.url})`
      );
    }
    rendered = lines.join('\n');
  }

  if (args.out && typeof args.out === 'string') {
    const outPath = path.resolve(args.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, rendered + '\n', 'utf8');
    console.log(`[outlier-multiple] Wrote output to ${outPath} (${validResults.length} rows, ${thinChannels.length} thin channel(s))`);
  } else {
    console.log(rendered);
  }
}

main();
