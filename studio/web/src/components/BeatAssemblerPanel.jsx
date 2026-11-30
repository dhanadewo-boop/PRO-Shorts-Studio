import { useMemo, useState } from 'react';
import {
  Clapperboard,
  Wand2,
  Plus,
  Trash2,
  Clock,
  Play,
  Loader2,
  Film,
  Sparkles,
  Scale,
  Shuffle,
  AlertTriangle,
  ArrowDownToLine,
  Scissors,
  ArrowUp,
  ArrowDown,
  X,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import { mediaUrl } from '../api.js';

const TRANSITIONS = [
  { id: 'random', label: 'Random (Acak ala MPT)' },
  { id: 'none', label: 'None (Hard Cut)' },
  { id: 'fade', label: 'Fade / Crossfade' },
  { id: 'fadeblack', label: 'Fade Black' },
  { id: 'smoothleft', label: 'Smooth Left' },
  { id: 'smoothright', label: 'Smooth Right' },
  { id: 'smoothup', label: 'Smooth Up' },
  { id: 'slideleft', label: 'Slide Left' },
  { id: 'slideup', label: 'Slide Up' },
  { id: 'wipeleft', label: 'Wipe Left' },
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'circleopen', label: 'Circle Open' },
];

function round2(n) {
  return Number(Number(n || 0).toFixed(2));
}

function normWord(w) {
  return String(w || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function buildCuratedMetaMap(curated) {
  const map = new Map();
  for (const b of curated?.beats || []) {
    for (const it of b.items || []) {
      const key = `${String(it.source || '').toLowerCase()}_${String(it.id || '')}`;
      if (!map.has(key)) {
        map.set(key, {
          title: it.title || it.reason || '',
          thumbnail: it.thumbnail || '',
          source: it.source || '',
        });
      }
    }
  }
  return map;
}

function getClipMeta(clipPath, curatedMap) {
  const filename = String(clipPath || '').split(/[\\/]/).pop() || '';
  const m = filename.match(/(?:shot|beat)\d+_([a-z0-9]+)_([a-z0-9_-]+)\./i);
  if (m) {
    const found = curatedMap.get(`${m[1].toLowerCase()}_${m[2]}`);
    if (found) return { filename, ...found };
  }
  // Friendly readable name for Google Flow / custom files (e.g., Person_listening_to_voice_message_637cfe36.mp4)
  const pretty = filename
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/_[a-f0-9]{6,}$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return { filename, title: pretty || filename, thumbnail: '', source: '' };
}

function VideoThumb({ clipPath, poster, className = '', previewOffset = 0.4 }) {
  const src = clipPath ? `${mediaUrl(clipPath)}#t=${previewOffset}` : '';
  if (!clipPath) {
    return (
      <div className={`flex flex-col items-center justify-center bg-[#070b14] text-slate-600 ${className}`}>
        <ImageIcon className="w-4 h-4 opacity-60" />
      </div>
    );
  }
  return (
    <video
      key={src}
      src={src}
      poster={poster || undefined}
      muted
      loop
      playsInline
      preload="metadata"
      onMouseEnter={(e) => {
        e.currentTarget.play().catch(() => {});
      }}
      onMouseLeave={(e) => {
        e.currentTarget.pause();
      }}
      className={`object-cover bg-black ${className}`}
    />
  );
}

const FLOW_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'their', 'they',
  'your', 'you', 'his', 'her', 'own', 'out', 'off', 'over', 'under', 'shot',
  'clip', 'video', 'mp4', 'mov', 'webm', 'flow', 'person', 'people', 'young',
  'man', 'woman', 'close', 'dark', 'cinematic', 'vertical', 'continuous',
]);

function extractClipKeywords(filename) {
  const stem = String(filename || '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/_[a-f0-9]{6,}$/i, '')
    .replace(/^flow_s\d+(?:-\d+)?_/i, '');
  return stem
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !FLOW_STOP_WORDS.has(w));
}

function scoreFlowPairMatch(clip, pairText) {
  const kws = extractClipKeywords(clip?.name || '');
  if (!kws.length || !pairText) return 0;
  const targetTokens = new Set(
    String(pairText)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3)
  );
  let score = 0;
  for (const kw of kws) {
    if (targetTokens.has(kw)) {
      score += 3;
    } else if (kw.length >= 4) {
      const root = kw.slice(0, 4);
      for (const tt of targetTokens) {
        if (tt.startsWith(root)) {
          score += 1.5;
          break;
        }
      }
    }
  }
  return score;
}

/**
 * Aligns curated script shots to exact spoken word timestamps from words.json.
 * Automatically detects Google Flow 6s pair clips (both explicit `flow_s01-02_*`
 * uploads and raw Flow filenames matched by keywords against `flowPrompt`),
 * places them on the right pair, and auto-merges the pair into a single 6s row.
 */
function buildScriptSyncedTimeline(curatedShots, words, targetDur, clipFiles) {
  const used = new Set();
  const isStockTagged = (name) => /^(shot|beat)\d+_/i.test(String(name || ''));
  const isFlowTagged = (name) => /^flow_s0?\d+(?:-0?\d+)?_/i.test(String(name || ''));

  const findClipForShot = (shotNum) => {
    const pad = String(shotNum).padStart(2, '0');
    const patterns = [
      new RegExp(`^shot${pad}_`, 'i'),
      new RegExp(`^shot${shotNum}_`, 'i'),
      new RegExp(`^beat${pad}_`, 'i'),
      new RegExp(`^beat${shotNum}_`, 'i'),
    ];
    for (const re of patterns) {
      const hit = clipFiles.find((c) => re.test(c.name) && !used.has(c.path));
      if (hit) {
        used.add(hit.path);
        return hit.path;
      }
    }
    const fallback = clipFiles.find((c) => !used.has(c.path));
    if (fallback) {
      used.add(fallback.path);
      return fallback.path;
    }
    return '';
  };

  if (!curatedShots?.length) {
    const count = Math.max(4, Math.min(14, Math.round(targetDur / 1.9)));
    const slice = targetDur / count;
    return Array.from({ length: count }, (_, idx) => ({
      start: round2(idx * slice),
      end: idx === count - 1 ? targetDur : round2((idx + 1) * slice),
      clip: findClipForShot(idx + 1),
      trimStart: 0,
      label: `Shot ${idx + 1}`,
      scriptPhrase: '',
    }));
  }

  const hasWords = Array.isArray(words) && words.length >= curatedShots.length;
  const startTimes = new Array(curatedShots.length).fill(null);
  startTimes[0] = 0;

  if (hasWords) {
    let searchIdx = 0;
    for (let i = 1; i < curatedShots.length; i++) {
      const s = curatedShots[i];
      const phraseTokens = String(s.startWord || s.scriptPhrase || '')
        .split(/\s+/)
        .map(normWord)
        .filter((t) => t.length >= 2);
      const primary = phraseTokens[0] || '';
      const secondary = phraseTokens[1] || '';

      let foundIdx = -1;
      if (primary) {
        for (let wi = Math.max(searchIdx + 1, 1); wi < words.length; wi++) {
          const w0 = normWord(words[wi].word);
          if (w0 === primary || (primary.length >= 4 && w0.startsWith(primary.slice(0, 4)))) {
            if (!secondary || wi + 1 >= words.length) {
              foundIdx = wi;
              break;
            }
            const w1 = normWord(words[wi + 1].word);
            if (w1 === secondary || (secondary.length >= 4 && w1.startsWith(secondary.slice(0, 4)))) {
              foundIdx = wi;
              break;
            }
            if (foundIdx === -1) foundIdx = wi;
          }
        }
      }
      if (foundIdx > searchIdx) {
        searchIdx = foundIdx;
        startTimes[i] = round2(Math.max(0.4, Number(words[foundIdx].start || 0)));
      }
    }
  }

  const weights = curatedShots.map((s) => {
    if (Number(s.targetDur) > 0) return Number(s.targetDur);
    const wc = String(s.scriptPhrase || '').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(2, wc);
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || curatedShots.length;

  const anchors = [0];
  for (let i = 1; i < startTimes.length; i++) {
    if (startTimes[i] !== null) anchors.push(i);
  }
  anchors.push(curatedShots.length);

  for (let a = 0; a < anchors.length - 1; a++) {
    const lo = anchors[a];
    const hi = anchors[a + 1];
    if (hi - lo <= 1) continue;
    const tLo = lo === 0 ? 0 : startTimes[lo];
    const tHi = hi === curatedShots.length ? targetDur : startTimes[hi];
    const segW = weights.slice(lo, hi).reduce((x, y) => x + y, 0) || (hi - lo);
    let acc = 0;
    for (let k = lo + 1; k < hi; k++) {
      acc += weights[k - 1];
      startTimes[k] = round2(tLo + ((tHi - tLo) * acc) / segW);
    }
  }

  // Step 1: Match Google Flow pair clips (explicit `flow_s01-02_*` first, then raw Flow keyword match)
  const pairFlowMap = new Map(); // pairStartIdx -> { clip, span }
  const pairs = [];
  for (let i = 0; i < curatedShots.length; i += 2) {
    const s1 = curatedShots[i];
    const s2 = curatedShots[i + 1] || null;
    const s1Num = Number(s1.shot || s1.beat || i + 1);
    const s2Num = s2 ? Number(s2.shot || s2.beat || i + 2) : s1Num;
    const pairText = [
      s1.flowPrompt,
      s2?.flowPrompt,
      s1.label,
      s2?.label,
      s1.scriptPhrase,
      s2?.scriptPhrase,
    ]
      .filter(Boolean)
      .join(' ');
    pairs.push({ idx: i, s1Num, s2Num, span: s2 ? 2 : 1, pairText });
  }

  // 1a. Explicit `flow_s01-02_*` or `flow_s01_*`
  for (const p of pairs) {
    const explicit = clipFiles.find((c) => {
      if (used.has(c.path)) return false;
      const m = c.name.match(/^flow_s0?(\d+)(?:-0?(\d+))?_/i);
      if (!m) return false;
      const a = Number(m[1]);
      const b = m[2] ? Number(m[2]) : a;
      return a === p.s1Num || (p.s1Num >= a && p.s1Num <= b);
    });
    if (explicit) {
      used.add(explicit.path);
      pairFlowMap.set(p.idx, { clip: explicit.path, span: p.span });
    }
  }

  // 1b. Smart keyword fallback for raw manually-dropped Flow files (not `shotXX_` and not `flow_sXX_`)
  const rawFlowClips = clipFiles.filter(
    (c) => !used.has(c.path) && !isStockTagged(c.name) && !isFlowTagged(c.name)
  );
  if (rawFlowClips.length > 0) {
    const scoredEdges = [];
    for (const c of rawFlowClips) {
      for (const p of pairs) {
        if (pairFlowMap.has(p.idx)) continue;
        const score = scoreFlowPairMatch(c, p.pairText);
        if (score >= 2.5) scoredEdges.push({ c, p, score });
      }
    }
    scoredEdges.sort((a, b) => b.score - a.score);
    for (const edge of scoredEdges) {
      if (used.has(edge.c.path) || pairFlowMap.has(edge.p.idx)) continue;
      used.add(edge.c.path);
      pairFlowMap.set(edge.p.idx, { clip: edge.c.path, span: edge.p.span });
    }
  }

  const findStockOnlyForShot = (shotNum) => {
    const pad = String(shotNum).padStart(2, '0');
    const re = new RegExp(`^(shot|beat)0?${shotNum}_|^shot${pad}_`, 'i');
    return clipFiles.find((c) => re.test(c.name) && !used.has(c.path)) || null;
  };

  // Step 2: Build timeline rows — smart partial split when 1 shot in a Flow pair has its own stock clip!
  const result = [];
  for (let idx = 0; idx < curatedShots.length; ) {
    const flowHit = pairFlowMap.get(idx);
    if (flowHit && flowHit.span === 2 && idx + 1 < curatedShots.length) {
      const s1 = curatedShots[idx];
      const s2 = curatedShots[idx + 1];
      const s1Num = Number(s1.shot || s1.beat || idx + 1);
      const s2Num = Number(s2.shot || s2.beat || idx + 2);
      const s1Stock = findStockOnlyForShot(s1Num);
      const s2Stock = findStockOnlyForShot(s2Num);

      const st1 = idx === 0 ? 0 : round2(startTimes[idx] ?? (targetDur * idx) / curatedShots.length);
      const st2 = round2(Math.max(st1 + 0.8, startTimes[idx + 1] ?? (targetDur * (idx + 1)) / curatedShots.length));
      const nextIdx = idx + 2;
      const en2 =
        nextIdx >= curatedShots.length
          ? targetDur
          : round2(Math.max(st2 + 0.8, startTimes[nextIdx] ?? (targetDur * nextIdx) / curatedShots.length));

      // Case A: User downloaded S1 stock and generated Flow to cover S2 -> keep S1 stock + S2 Flow (trimStart 2.0s)
      if (s1Stock && !s2Stock) {
        used.add(s1Stock.path);
        result.push({
          start: st1,
          end: st2,
          clip: s1Stock.path,
          trimStart: 0,
          label: s1.label || `Shot ${s1Num}`,
          scriptPhrase: s1.scriptPhrase || '',
        });
        result.push({
          start: st2,
          end: en2,
          clip: flowHit.clip,
          trimStart: 2,
          label: `${s2.label || `Shot ${s2Num}`} (Flow)`,
          scriptPhrase: s2.scriptPhrase || '',
        });
        idx += 2;
        continue;
      }

      // Case B: User downloaded S2 stock and generated Flow to cover S1 -> S1 Flow (trimStart 0) + keep S2 stock
      if (!s1Stock && s2Stock) {
        used.add(s2Stock.path);
        result.push({
          start: st1,
          end: st2,
          clip: flowHit.clip,
          trimStart: 0,
          label: `${s1.label || `Shot ${s1Num}`} (Flow)`,
          scriptPhrase: s1.scriptPhrase || '',
        });
        result.push({
          start: st2,
          end: en2,
          clip: s2Stock.path,
          trimStart: 0,
          label: s2.label || `Shot ${s2Num}`,
          scriptPhrase: s2.scriptPhrase || '',
        });
        idx += 2;
        continue;
      }

      // Case C: Neither S1 nor S2 has partial stock (full Flow pair) -> auto-merge cleanly into 1 row
      if (s1Stock) used.add(s1Stock.path);
      if (s2Stock) used.add(s2Stock.path);
      result.push({
        start: st1,
        end: en2,
        clip: flowHit.clip,
        trimStart: 0,
        label: `${s1.flowPair || `S${s1Num}+S${s2Num}`} (Flow)`,
        scriptPhrase: [s1.scriptPhrase, s2.scriptPhrase].filter(Boolean).join(' '),
      });
      idx += 2;
      continue;
    }

    const s = curatedShots[idx];
    const sNum = s.shot || s.beat || idx + 1;
    const st = idx === 0 ? 0 : round2(startTimes[idx] ?? (targetDur * idx) / curatedShots.length);
    const en =
      idx === curatedShots.length - 1
        ? targetDur
        : round2(Math.max(st + 0.8, startTimes[idx + 1] ?? (targetDur * (idx + 1)) / curatedShots.length));
    result.push({
      start: st,
      end: en,
      clip: flowHit ? flowHit.clip : findClipForShot(sNum),
      trimStart: 0,
      label: flowHit ? `${s.flowPair || `S${sNum}`} (Flow)` : s.label || `Shot ${sNum}`,
      scriptPhrase: s.scriptPhrase || '',
    });
    idx += 1;
  }

  for (let i = 1; i < result.length; i++) {
    result[i].start = result[i - 1].end;
    if (i < result.length - 1 && result[i].end <= result[i].start + 0.5) {
      result[i].end = round2(Math.min(targetDur - 0.5, result[i].start + (targetDur * weights[Math.min(i, weights.length - 1)]) / totalWeight));
    }
  }
  if (result.length > 0) result[result.length - 1].end = targetDur;
  return result;
}

export default function BeatAssemblerPanel({
  project,
  clips,
  assets,
  brollClips,
  curated,
  words,
  audioDuration,
  currentTime,
  isBusy,
  onChangeProject,
  onSeek,
  onOpenStockPicker,
  onAssemble,
}) {
  const [pickingIdx, setPickingIdx] = useState(null);

  const curatedMap = useMemo(() => buildCuratedMetaMap(curated), [curated]);

  if (!project) return null;

  const isDailyPsych = project.channel === 'daily-psychology';
  const shotClips = clips || [];
  const sharedBrolls = !isDailyPsych ? brollClips || [] : [];
  const curatedShots = curated?.beats || [];
  const videoAssets = (assets || []).filter(
    (a) => /\.(mp4|mov|webm|mkv)$/i.test(a.name) && !/_Assembled_Raw\.mp4$/i.test(a.name)
  );
  const allPickerOptions = [
    ...sharedBrolls.map((b) => ({
      path: b.path,
      name: b.name,
      sizeMb: b.sizeMb || '',
      group: '_broll/',
      meta: getClipMeta(b.path, curatedMap),
    })),
    ...shotClips.map((c) => ({
      path: c.path,
      name: c.name,
      sizeMb: c.sizeMb,
      group: 'clips/',
      meta: getClipMeta(c.path, curatedMap),
    })),
    ...videoAssets.map((a) => ({
      path: a.path,
      name: a.name,
      sizeMb: a.size ? (a.size / (1024 * 1024)).toFixed(1) : '',
      group: 'assets/',
      meta: getClipMeta(a.path, curatedMap),
    })),
  ];

  const targetDur = round2(audioDuration || project.renderDuration || 20.0);
  const beats = Array.isArray(project.beats) ? project.beats : [];
  const punchZoom = project.assemblePunchZoom !== false;
  const transition = project.assembleTransition || 'random';
  const transitionDur = Number(project.assembleTransitionDur ?? 0.25);

  const updateBeats = (nextBeats) => {
    onChangeProject({ ...project, beats: nextBeats });
  };

  const handleAutoSyncScript = () => {
    const next = buildScriptSyncedTimeline(curatedShots, words || [], targetDur, shotClips);
    updateBeats(next);
  };

  const handleDistributeEvenly = () => {
    const count = Math.max(1, beats.length || curatedShots.length || 8);
    const slice = targetDur / count;
    const base = beats.length ? beats : Array.from({ length: count }, () => ({ clip: '', trimStart: 0 }));
    const next = base.map((b, idx) => ({
      ...b,
      start: round2(idx * slice),
      end: idx === count - 1 ? targetDur : round2((idx + 1) * slice),
    }));
    updateBeats(next);
  };

  const handleAddShot = () => {
    const lastEnd = beats.length ? Number(beats[beats.length - 1].end || 0) : 0;
    const newStart = round2(lastEnd);
    const newEnd = round2(newStart + 2.5);
    updateBeats([
      ...beats,
      { start: newStart, end: newEnd, clip: '', trimStart: 0, label: `Shot ${beats.length + 1}`, scriptPhrase: '' },
    ]);
  };

  const handleUpdateShot = (idx, patch, chainNext = false) => {
    const next = beats.map((b, i) => (i === idx ? { ...b, ...patch } : { ...b }));
    if (chainNext && patch.end !== undefined && idx + 1 < next.length) {
      next[idx + 1].start = round2(patch.end);
      if (next[idx + 1].end <= next[idx + 1].start + 0.3) {
        next[idx + 1].end = round2(next[idx + 1].start + 2.5);
      }
    }
    updateBeats(next);
  };

  const handleSetEndFromPlayhead = (idx) => {
    const curStart = Number(beats[idx]?.start || 0);
    const t = round2(Math.max(curStart + 0.5, currentTime));
    handleUpdateShot(idx, { end: t }, true);
  };

  const handleRemoveShot = (idx) => {
    updateBeats(beats.filter((_, i) => i !== idx));
  };

  // Swap ONLY clip & trimStart between idx and targetIdx so script timestamps remain untouched
  const handleSwapClips = (idx, targetIdx) => {
    if (targetIdx < 0 || targetIdx >= beats.length) return;
    const next = beats.map((b) => ({ ...b }));
    const tmpClip = next[idx].clip;
    const tmpTrim = next[idx].trimStart;
    next[idx].clip = next[targetIdx].clip;
    next[idx].trimStart = next[targetIdx].trimStart;
    next[targetIdx].clip = tmpClip;
    next[targetIdx].trimStart = tmpTrim;
    updateBeats(next);
  };

  // Merge Shot idx with Shot idx + 1 into a single Flow-sized slot (~4.5–6s)
  const handleMergeWithNext = (idx) => {
    if (idx < 0 || idx + 1 >= beats.length) return;
    const cur = beats[idx];
    const nxt = beats[idx + 1];
    const mergedLabel =
      cur.label && nxt.label
        ? `${cur.label.split(':')[0]}+${nxt.label.split(':')[0]}`
        : `S${idx + 1}+S${idx + 2}`;
    const mergedPhrase = [cur.scriptPhrase, nxt.scriptPhrase].filter(Boolean).join(' ').trim();
    const merged = {
      ...cur,
      end: nxt.end,
      clip: cur.clip || nxt.clip || '',
      label: mergedLabel,
      scriptPhrase: mergedPhrase,
    };
    const nextList = [...beats.slice(0, idx), merged, ...beats.slice(idx + 2)];
    updateBeats(nextList);
  };

  // Split 1 shot/pair row into 2 independent rows (e.g. S1 stock + S2 partial Flow clip)
  const handleSplitShot = (idx) => {
    const cur = beats[idx];
    if (!cur) return;
    const st = Number(cur.start || 0);
    const en = Number(cur.end || 0);
    const dur = en - st;
    if (dur < 1.0) return;

    // Prefer exact word boundary near midpoint when words.json is available
    let mid = round2(st + dur / 2);
    if (Array.isArray(words) && words.length > 0) {
      let bestW = null;
      let bestDist = Infinity;
      for (const w of words) {
        const ws = Number(w.start || 0);
        if (ws >= st + 0.5 && ws <= en - 0.5) {
          const d = Math.abs(ws - mid);
          if (d < bestDist) {
            bestDist = d;
            bestW = ws;
          }
        }
      }
      if (bestW !== null) mid = round2(bestW);
    }

    const pairMatch = String(cur.label || '').match(/S(\d+)\s*\+\s*S(\d+)/i);
    const label1 = pairMatch ? `S${pairMatch[1]}` : `${cur.label || `Shot ${idx + 1}`} (A)`;
    const label2 = pairMatch ? `S${pairMatch[2]}` : `${cur.label || `Shot ${idx + 1}`} (B)`;
    const baseTrim = Number(cur.trimStart || 0);

    const firstHalf = {
      ...cur,
      start: round2(st),
      end: mid,
      label: label1,
    };
    const secondHalf = {
      ...cur,
      start: mid,
      end: round2(en),
      trimStart: round2(baseTrim + (mid - st)),
      label: label2,
    };
    const nextList = [...beats.slice(0, idx), firstHalf, secondHalf, ...beats.slice(idx + 1)];
    updateBeats(nextList);
  };

  const totalShotDur = round2(
    beats.reduce((sum, b) => sum + Math.max(0, Number(b.end || 0) - Number(b.start || 0)), 0)
  );
  const validShotCount = beats.filter((b) => b.clip && Number(b.end) > Number(b.start) + 0.25).length;
  const durDiff = Math.abs(totalShotDur - targetDur);
  const hasWords = Array.isArray(words) && words.length > 0;
  const activePickingBeat = pickingIdx !== null ? beats[pickingIdx] : null;

  return (
    <div className="h-full flex flex-col bg-[#080c16] min-h-0 relative">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800/80 bg-[#0d1220] flex-wrap shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={handleAutoSyncScript}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-violet-600/30 hover:bg-violet-600/45 text-violet-100 border border-violet-400/50 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
            title={
              hasWords
                ? 'Cocokkan urutan Shot & klip clips/ langsung ke timestamp kata di words.json (hasil Align VO)!'
                : 'Susun urutan Shot dari kurasi AI & pasangkan klip dari clips/'
            }
          >
            <Wand2 className="w-3.5 h-3.5" />
            {hasWords ? 'Auto-Sync Urutan Skrip' : 'Auto-Isi Shot'} ({shotClips.length})
          </button>
          <button
            onClick={handleDistributeEvenly}
            disabled={isBusy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-bold cursor-pointer disabled:opacity-50"
            title="Bagi rata durasi shot agar total persis sama dengan durasi VO"
          >
            <Scale className="w-3 h-3" /> Pas VO ({targetDur}s)
          </button>
          <button
            onClick={handleAddShot}
            disabled={isBusy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-bold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3 h-3" /> Shot
          </button>
          <button
            onClick={onOpenStockPicker}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-sky-300 border border-slate-700 text-[11px] font-bold cursor-pointer"
          >
            <Film className="w-3 h-3" /> Stock Picker
          </button>
        </div>

        {/* Transition Controls + Render CTA */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1 bg-[#111827] border border-slate-700 rounded-md px-2 py-0.5">
            <Shuffle className="w-3 h-3 text-amber-400 shrink-0" />
            <select
              value={transition}
              onChange={(e) => onChangeProject({ ...project, assembleTransition: e.target.value })}
              className="bg-transparent text-[11px] font-bold text-slate-100 focus:outline-none cursor-pointer"
              title="Mode Transisi Video antar-shot (FFmpeg xfade, persis gaya MPT)"
            >
              {TRANSITIONS.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#111827] text-slate-100">
                  {t.label}
                </option>
              ))}
            </select>
            {transition !== 'none' && (
              <select
                value={transitionDur}
                onChange={(e) => onChangeProject({ ...project, assembleTransitionDur: Number(e.target.value) })}
                className="bg-transparent border-l border-slate-700 pl-1.5 text-[11px] font-mono-num text-amber-300 focus:outline-none cursor-pointer"
                title="Durasi transisi antar-shot"
              >
                <option value={0.2} className="bg-[#111827]">0.20s</option>
                <option value={0.25} className="bg-[#111827]">0.25s</option>
                <option value={0.35} className="bg-[#111827]">0.35s</option>
              </select>
            )}
          </div>

          <label
            className="inline-flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer select-none"
            title="Auto punch-zoom 113% di tengah shot khusus untuk klip panjang (>= 3.8s, mis. klip Google Flow)"
          >
            <input
              type="checkbox"
              checked={punchZoom}
              onChange={(e) => onChangeProject({ ...project, assemblePunchZoom: e.target.checked })}
              className="accent-amber-400"
            />
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span>Zoom ≥3.8s</span>
          </label>

          <span
            className={`text-[11px] font-mono-num px-2 py-0.5 rounded border ${
              durDiff <= 0.6 && validShotCount > 0
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            {totalShotDur}s / {targetDur}s
          </span>
        </div>
      </div>

      {/* Visual Storyboard Shot List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {beats.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-xs text-slate-400 px-6">
            <p>
              Klik <b className="text-violet-300">{hasWords ? 'Auto-Sync Urutan Skrip' : 'Auto-Isi Shot'}</b> untuk langsung menyusun <b>{curatedShots.length || 8} micro-shot (~2.5 dtk/shot)</b> lengkap dengan thumbnail visual dari <code>clips/</code>.
            </p>
            <p className="text-[11px] text-slate-500">
              Hover thumbnail untuk preview gerak • Klik thumbnail untuk memilih klip dari grid visual • Gunakan <b>↑/↓</b> untuk tukar posisi klip.
            </p>
          </div>
        ) : (
          beats.map((b, idx) => {
            const dur = round2(Math.max(0, Number(b.end || 0) - Number(b.start || 0)));
            const isLongForStock = dur > 3.5;
            const meta = getClipMeta(b.clip, curatedMap);
            return (
              <div
                key={idx}
                className="flex items-stretch gap-2.5 rounded-xl bg-[#111827] border border-slate-800 hover:border-slate-700 p-2 transition"
              >
                {/* Left: 9:16 Live Video Thumbnail (hover = play, click = visual picker) */}
                <button
                  type="button"
                  onClick={() => setPickingIdx(idx)}
                  className="relative w-12 h-20 rounded-lg overflow-hidden border border-slate-700 hover:border-amber-400 shrink-0 group cursor-pointer bg-black"
                  title="Hover untuk preview gerak • Klik untuk ganti klip dari Grid Visual"
                >
                  <VideoThumb
                    clipPath={b.clip}
                    poster={meta.thumbnail}
                    previewOffset={Math.max(0.3, Number(b.trimStart || 0) + 0.3)}
                    className="w-full h-full"
                  />
                  <div className="absolute top-0.5 left-0.5 px-1 py-0.2 rounded bg-black/80 text-[9px] font-black text-amber-300 pointer-events-none">
                    S{idx + 1}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-black/75 text-[9px] font-bold text-slate-200 text-center py-0.5 opacity-0 group-hover:opacity-100 transition pointer-events-none">
                    Ganti
                  </div>
                </button>

                {/* Right: Script Phrase + Clip Selector Button + Timing Controls */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                  {/* Top Line: Shot label + Script Phrase + Duration / Swap */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        onClick={() => onSeek?.(Number(b.start || 0))}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-violet-500/20 hover:bg-violet-500/35 text-violet-200 border border-violet-500/35 text-[10px] font-extrabold shrink-0 cursor-pointer"
                        title={`Lompat playhead VO ke ${b.start}s`}
                      >
                        <Play className="w-2.5 h-2.5" /> {b.label || `Shot ${idx + 1}`}
                      </button>
                      {b.scriptPhrase && (
                        <span className="text-[11px] italic text-slate-200 truncate" title={b.scriptPhrase}>
                          &ldquo;{b.scriptPhrase}&rdquo;
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isLongForStock && (
                        <span
                          className="inline-flex items-center gap-0.5 text-[10px] text-amber-300 font-bold"
                          title="Durasi > 3.5s cocok untuk Google Flow; untuk stok biasa disarankan <= 3.0s"
                        >
                          <AlertTriangle className="w-3 h-3" /> Flow
                        </span>
                      )}
                      <span
                        className={`font-mono-num text-[11px] font-extrabold px-1.5 py-0.5 rounded ${
                          isLongForStock
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {dur}s
                      </span>
                      <button
                        onClick={() => handleSwapClips(idx, idx - 1)}
                        disabled={idx === 0}
                        className="p-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                        title="Tukar klip ini ke atas (waktu tidak berubah)"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleSwapClips(idx, idx + 1)}
                        disabled={idx === beats.length - 1}
                        className="p-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                        title="Tukar klip ini ke bawah (waktu tidak berubah)"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      {dur >= 1.2 && (
                        <button
                          onClick={() => handleSplitShot(idx)}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-sky-500/25 text-slate-300 hover:text-sky-200 border border-slate-700 hover:border-sky-500/40 text-[10px] font-bold cursor-pointer"
                          title="Pisah baris ini jadi 2 Shot terpisah (mis. S1 pakai stok + S2 pakai sebagian klip Flow)"
                        >
                          <Scissors className="w-3 h-3" /> Pisah
                        </button>
                      )}
                      {idx + 1 < beats.length && (
                        <button
                          onClick={() => handleMergeWithNext(idx)}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-amber-500/25 text-slate-300 hover:text-amber-200 border border-slate-700 hover:border-amber-500/40 text-[10px] font-bold cursor-pointer"
                          title="Gabungkan Shot ini dengan Shot berikutnya (1 klip Flow 6 dtk = 2 Shot)"
                        >
                          <ArrowDownToLine className="w-3 h-3" /> Gabung
                        </button>
                      )}
                      <button
                        onClick={() => handleRemoveShot(idx)}
                        className="p-1 rounded text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Hapus Shot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Line: Clickable Clip Pill + Start / End / Clock / Offset */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPickingIdx(idx)}
                      className="flex-1 min-w-44 flex items-center justify-between gap-2 rounded-lg bg-[#0a0f1a] hover:bg-[#131b2e] border border-slate-700/90 hover:border-amber-400/70 px-2.5 py-1.5 text-left transition cursor-pointer"
                      title={b.clip ? `${meta.filename} — Klik untuk pilih visual klip lain` : 'Klik untuk memilih klip dari Grid Visual'}
                    >
                      <div className="min-w-0">
                        <div className={`text-xs font-bold truncate ${b.clip ? 'text-slate-100' : 'text-amber-300'}`}>
                          {b.clip ? meta.title : '-- Klik untuk Pilih Klip Visual --'}
                        </div>
                        {b.clip && (
                          <div className="text-[10px] font-mono-num text-slate-500 truncate">
                            {meta.filename}
                          </div>
                        )}
                      </div>
                      <span className="text-[10px] font-bold text-sky-300 shrink-0 px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/25">
                        Ganti
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5 text-[11px] shrink-0">
                      <label className="flex items-center gap-1 text-slate-400">
                        <span>Start</span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={b.start ?? 0}
                          onChange={(e) => handleUpdateShot(idx, { start: Number(e.target.value) })}
                          className="w-15 font-mono-num rounded bg-[#0a0f1a] border border-slate-700 px-1.5 py-1 text-xs text-white"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-slate-400">
                        <span>End</span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={b.end ?? 0}
                          onChange={(e) => handleUpdateShot(idx, { end: Number(e.target.value) }, true)}
                          className="w-15 font-mono-num rounded bg-[#0a0f1a] border border-slate-700 px-1.5 py-1 text-xs text-white"
                        />
                      </label>
                      <button
                        onClick={() => handleSetEndFromPlayhead(idx)}
                        className="p-1 rounded bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 border border-amber-500/35 cursor-pointer"
                        title={`Kunci End Shot ${idx + 1} ke posisi playhead saat ini (${round2(currentTime)}s)`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                      </button>
                      <label
                        className="flex items-center gap-1 text-slate-400"
                        title="Mulai ambil klip dari detik ke-berapa"
                      >
                        <span>Offset</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={b.trimStart ?? 0}
                          onChange={(e) => handleUpdateShot(idx, { trimStart: Math.max(0, Number(e.target.value)) })}
                          className="w-13 font-mono-num rounded bg-[#0a0f1a] border border-slate-700 px-1.5 py-1 text-xs text-white"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Visual Clip Picker Modal (Grid of 9:16 Video Thumbnails from clips/ & assets/) */}
      {pickingIdx !== null && activePickingBeat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPickingIdx(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0b101b] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0d1220] shrink-0">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-100 truncate">
                  Pilih Klip Visual untuk {activePickingBeat.label || `Shot ${pickingIdx + 1}`}
                </div>
                {activePickingBeat.scriptPhrase && (
                  <div className="text-xs italic text-violet-300 truncate">
                    &ldquo;{activePickingBeat.scriptPhrase}&rdquo;
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    setPickingIdx(null);
                    onOpenStockPicker?.();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 text-violet-200 border border-violet-500/40 text-xs font-bold cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" /> Cari di Stock Picker
                </button>
                <button
                  onClick={() => setPickingIdx(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {allPickerOptions.length === 0 ? (
                <div className="h-48 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <div>Belum ada file video di folder <code>clips/</code>.</div>
                  <button
                    onClick={() => {
                      setPickingIdx(null);
                      onOpenStockPicker?.();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-extrabold cursor-pointer"
                  >
                    Buka Stock Picker
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {allPickerOptions.map((opt) => {
                    const isSelected = activePickingBeat.clip === opt.path;
                    return (
                      <button
                        key={opt.path}
                        type="button"
                        onClick={() => {
                          handleUpdateShot(pickingIdx, { clip: opt.path });
                          setPickingIdx(null);
                        }}
                        className={`rounded-xl overflow-hidden bg-[#111827] border text-left flex flex-col transition cursor-pointer group ${
                          isSelected
                            ? 'border-emerald-400 ring-2 ring-emerald-400/50'
                            : 'border-slate-800 hover:border-amber-400'
                        }`}
                      >
                        <div className="relative aspect-[9/14] w-full bg-black overflow-hidden">
                          <VideoThumb
                            clipPath={opt.path}
                            poster={opt.meta.thumbnail}
                            className="w-full h-full"
                          />
                          <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between text-[9px] font-extrabold pointer-events-none">
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                opt.group === '_broll/'
                                  ? 'bg-emerald-600/90 text-white'
                                  : opt.group === 'clips/'
                                  ? 'bg-violet-600/90 text-white'
                                  : 'bg-sky-600/90 text-white'
                              }`}
                            >
                              {opt.group}
                            </span>
                            {opt.sizeMb && (
                              <span className="px-1.5 py-0.5 rounded bg-black/75 text-slate-200 font-mono-num">
                                {opt.sizeMb} MB
                              </span>
                            )}
                          </div>
                          {isSelected && (
                            <div className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black">
                              <Check className="w-3 h-3" /> Dipakai
                            </div>
                          )}
                        </div>
                        <div className="p-2 space-y-0.5">
                          <div className="text-[11px] font-bold text-slate-100 line-clamp-2 leading-snug">
                            {opt.meta.title}
                          </div>
                          <div className="text-[10px] font-mono-num text-slate-500 truncate" title={opt.name}>
                            {opt.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
