import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Grid,
  Film,
  Code2,
  CheckCircle2,
  Layers,
  Volume2,
  Volume1,
  VolumeX,
} from 'lucide-react';
import { mediaUrl } from '../api.js';
import { splitHookLines, defaultHookBadge } from '../hookStyles.js';
import { resolveCapScope } from '../channelUtils.js';

const CAP_Y_MAP = {
  top: 340,
  'upper-mid': 640,
  'lower-mid': 1330,
  bottom: 1580,
};

function wrapHook(text, maxChars = 24) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.join('\n');
}

function getActiveCaption(words, t, mode) {
  if (!words || words.length === 0) return null;
  if (mode === 'single') {
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const nextStart = i + 1 < words.length ? words[i + 1].start : w.end + 0.15;
      const endT = Math.min(nextStart, Math.max(w.end, w.start + 0.06) + 0.12);
      if (t >= w.start && t < endT) {
        return { mode: 'single', text: w.word };
      }
    }
    return null;
  }
  const groupSize = 3;
  for (let g = 0; g < words.length; g += groupSize) {
    const chunk = words.slice(g, g + groupSize);
    for (let k = 0; k < chunk.length; k++) {
      const w = chunk[k];
      const nextW = chunk[k + 1] || words[g + groupSize];
      const endT = nextW ? Math.min(nextW.start, w.end + 0.15) : w.end + 0.2;
      if (t >= w.start && t < endT) {
        return { mode: 'group', chunk, activeIdx: k };
      }
    }
  }
  return null;
}

export default function PreviewStage({
  project,
  channelConfig = null,
  words,
  outputs,
  safeZone,
  fonts,
  currentTime,
  duration,
  isPlaying,
  volume = 1,
  muted = false,
  onChangeVolume,
  onToggleMute,
  hasAudioMaster,
  onTogglePlay,
  onSeek,
  onVideoTimeUpdate,
  onVideoDuration,
  previewSource,
  onChangePreviewSource,
  outputBust,
  overrideVideo = null,
  onClearOverride = null,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const repVideoRef = useRef(null);
  const beatVideoRefs = useRef({});
  const iframeRef = useRef(null);
  const scrubBarRef = useRef(null);
  const [scale, setScale] = useState(0.32);
  const [showGuides, setShowGuides] = useState(true);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverInfo, setHoverInfo] = useState(null); // { pct, time }

  const sz = safeZone || {
    top: 250,
    bottom: 1520,
    left: 70,
    right: 1010,
    heroTop: 270,
    heroBottom: 1510,
    rightUiStartY: 1000,
    rightUiSafeX: 930,
  };

  const isLandscape = channelConfig
    ? channelConfig.blueprint === 'longform-doc'
    : project?.channel === 'reel-economy';
  const stageW = isLandscape ? 1920 : 1080;
  const stageH = isLandscape ? 1080 : 1920;

  // Responsive scaling of the exact virtual stage (1080x1920 Shorts or 1920x1080 Long-Form)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const sx = (rect.width - 16) / stageW;
      const sy = (rect.height - 16) / stageH;
      setScale(Math.max(0.12, Math.min(sx, sy)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [stageW, stageH]);

  const latestOutput = outputs?.[0] || null;
  const activeVideoSrc = overrideVideo?.path
    ? mediaUrl(overrideVideo.path, outputBust)
    : previewSource === 'final' && latestOutput
      ? mediaUrl(latestOutput.path, outputBust)
      : project?.videoPath
        ? mediaUrl(project.videoPath, outputBust)
        : '';

  const sceneName = project?.scenePath ? project.scenePath.split(/[\\/]/).pop() : '';

  // Live Multi-Shot Preview directly from Rakit Shot (`project.beats`) without needing to Assemble first!
  const liveBeats = useMemo(() => {
    if (previewSource !== 'edit' || overrideVideo?.path || !Array.isArray(project?.beats)) return [];
    const valid = project.beats.filter((b) => b.clip && Number(b.end) > Number(b.start) + 0.1);
    return valid.length > 0 ? project.beats : [];
  }, [previewSource, overrideVideo?.path, project?.beats]);

  const activeBeatIdx = useMemo(() => {
    if (!liveBeats.length) return -1;
    for (let i = 0; i < liveBeats.length; i++) {
      const b = liveBeats[i];
      const st = Number(b.start || 0);
      const en = Number(b.end || 0);
      if (currentTime >= st && currentTime < en) return i;
    }
    // Clamp to last valid beat at very end of timeline
    for (let i = liveBeats.length - 1; i >= 0; i--) {
      if (liveBeats[i]?.clip) return i;
    }
    return 0;
  }, [liveBeats, currentTime]);

  const activeBeat = activeBeatIdx >= 0 ? liveBeats[activeBeatIdx] : null;
  const useLiveBeats = liveBeats.length > 0 && Boolean(activeBeat?.clip);

  // Sync preloaded beat <video> layers (active plays smoothly; next beat pre-parks at trimStart for zero-flash cuts)
  useEffect(() => {
    if (!useLiveBeats) return;
    liveBeats.forEach((b, idx) => {
      const el = beatVideoRefs.current[idx];
      if (!el || !b.clip) return;
      const trimStart = Math.max(0, Number(b.trimStart || 0));
      if (idx === activeBeatIdx) {
        const localT = trimStart + Math.max(0, currentTime - Number(b.start || 0));
        if (isPlaying && el.paused) el.play().catch(() => { });
        if (!isPlaying && !el.paused) el.pause();
        if (!el.seeking && el.readyState >= 1) {
          const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
          const targetT = dur > 0 ? (localT < dur ? localT : localT % dur) : localT;
          const threshold = isPlaying ? 0.45 : 0.1;
          if (Math.abs(el.currentTime - targetT) > threshold) {
            try {
              el.currentTime = targetT;
            } catch {
              // ignore
            }
          }
        }
      } else {
        if (!el.paused) el.pause();
        // Pre-park the upcoming shot right at its trimStart so the transition frame is instant
        if (idx === activeBeatIdx + 1 && !el.seeking && el.readyState >= 1) {
          const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
          const parkT = dur > 0 ? Math.min(trimStart, Math.max(0, dur - 0.1)) : trimStart;
          if (Math.abs(el.currentTime - parkT) > 0.15) {
            try {
              el.currentTime = parkT;
            } catch {
              // ignore
            }
          }
        }
      }
    });
  }, [useLiveBeats, liveBeats, activeBeatIdx, currentTime, isPlaying]);

  // Active Google Flow replacement slot at currentTime
  const activeReplace = useMemo(() => {
    if (previewSource !== 'edit' || !Array.isArray(project?.replaces)) return null;
    const idx = project.replaces.findIndex(
      (r) => r.clip && currentTime >= Number(r.start) && currentTime <= Number(r.end)
    );
    return idx >= 0 ? { ...project.replaces[idx], index: idx } : null;
  }, [project?.replaces, currentTime, previewSource]);

  // Sync main <video> to master clock when VO audio drives playback (or final/override mode)
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !activeVideoSrc) return;
    if (previewSource === 'final' || overrideVideo?.path) {
      if (isPlaying && v.paused) v.play().catch(() => { });
      if (!isPlaying && !v.paused) v.pause();
      const threshold = isPlaying ? 0.45 : 0.06;
      if (!v.seeking && v.readyState >= 1 && Math.abs(v.currentTime - currentTime) > threshold) {
        try {
          v.currentTime = Math.min(currentTime, v.duration || currentTime);
        } catch {
          // ignore
        }
      }
      return;
    }

    if (hasAudioMaster) {
      if (isPlaying && v.paused) v.play().catch(() => { });
      if (!isPlaying && !v.paused) v.pause();
      if (!v.seeking && v.readyState >= 1 && v.duration && Number.isFinite(v.duration)) {
        const targetT = currentTime % v.duration;
        // Avoid fighting the decoder with tiny seek corrections while actively playing
        const threshold = isPlaying ? 0.55 : 0.15;
        if (Math.abs(v.currentTime - targetT) > threshold) {
          try {
            v.currentTime = targetT;
          } catch {
            // ignore
          }
        }
      }
    } else {
      if (isPlaying && v.paused) v.play().catch(() => { });
      if (!isPlaying && !v.paused) v.pause();
      if (!v.seeking && v.readyState >= 1 && Math.abs(v.currentTime - currentTime) > 0.45) {
        try {
          v.currentTime = Math.min(currentTime, v.duration || currentTime);
        } catch {
          // ignore
        }
      }
    }
  }, [currentTime, isPlaying, hasAudioMaster, activeVideoSrc, previewSource]);

  // Sync Google Flow / B-Roll replacement preview video when inside activeReplace window (respecting clipStart trim!)
  useEffect(() => {
    const rv = repVideoRef.current;
    if (!rv || !activeReplace) return;
    const clipStart = Math.max(0, Number(activeReplace.clipStart || 0));
    const localT = Math.max(0, currentTime - Number(activeReplace.start));
    if (isPlaying && rv.paused) rv.play().catch(() => { });
    if (!isPlaying && !rv.paused) rv.pause();
    if (rv.duration && Number.isFinite(rv.duration)) {
      const target = (clipStart + localT) % rv.duration;
      const threshold = isPlaying ? 0.35 : 0.08;
      if (Math.abs(rv.currentTime - target) > threshold) {
        try {
          rv.currentTime = target;
        } catch {
          // ignore
        }
      }
    }
  }, [activeReplace, currentTime, isPlaying]);

  // Sync volume & mute to Panel 4 <video> (Final / Override / video-only modes)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const effVol = muted ? 0 : Math.max(0, Math.min(1, Number(volume ?? 1)));
    try {
      v.volume = effVol;
    } catch {
      // ignore
    }
  }, [volume, muted, activeVideoSrc, previewSource]);

  // Live 0ms Guide Color & Guide Shape swap directly inside HTML Scene iframe — zero reload flicker!
  const applyBannerThemeToIframe = (win, themeId, shapeId) => {
    if (!win?.document) return;
    const box = win.document.getElementById('office-banner-box') || win.document.getElementById('wn-banner-box');
    if (!box) return;
    if (box.dataset.defaultBannerClasses === undefined) {
      box.dataset.defaultBannerClasses = Array.from(box.classList)
        .filter((c) => c.startsWith('banner-theme-') || c.startsWith('banner-shape-'))
        .join(' ');
    }
    Array.from(box.classList)
      .filter((c) => c.startsWith('banner-theme-') || c.startsWith('banner-shape-'))
      .forEach((c) => box.classList.remove(c));
    const tId = String(themeId || '').trim();
    const sId = String(shapeId || '').trim();
    if (!tId) {
      const def = (box.dataset.defaultBannerClasses || '').split(/\s+/).filter((c) => c.startsWith('banner-theme-'));
      def.forEach((c) => box.classList.add(c));
    } else if (tId !== 'classic-navy') {
      box.classList.add(`banner-theme-${tId}`);
    }
    if (!sId) {
      const def = (box.dataset.defaultBannerClasses || '').split(/\s+/).filter((c) => c.startsWith('banner-shape-'));
      def.forEach((c) => box.classList.add(c));
    } else if (sId !== 'default-card') {
      box.classList.add(`banner-shape-${sId}`);
    }
  };

  useEffect(() => {
    if (previewSource !== 'scene') return;
    const win = iframeRef.current?.contentWindow;
    if (win) applyBannerThemeToIframe(win, project?.bannerTheme, project?.bannerShape);
  }, [project?.bannerTheme, project?.bannerShape, previewSource]);

  // Sync HTML Scene iframe renderFrame(t) for Solo Builder live scrub
  useEffect(() => {
    if (previewSource !== 'scene') return;
    const win = iframeRef.current?.contentWindow;
    if (win && typeof win.renderFrame === 'function') {
      try {
        win.renderFrame(currentTime);
      } catch {
        // ignore
      }
    }
  }, [currentTime, previewSource]);

  const showOverlayText = previewSource !== 'final' && !overrideVideo?.path;
  const hookVisible =
    showOverlayText &&
    project?.hook?.trim() &&
    currentTime >= 0 &&
    currentTime <= Number(project.hookDur ?? 3.0);

  const capEnabled =
    project?.capEnabled !== false &&
    project?.capMode !== 'off' &&
    project?.capMode !== 'none';

  const capScope = resolveCapScope(project);

  const capWindowMeta = useMemo(() => {
    const windows = Array.isArray(project?.replaces)
      ? project.replaces
          .filter((r) => r.clip && Number(r.end) > Number(r.start))
          .sort((a, b) => Number(a.start) - Number(b.start))
      : [];
    const totalEnd = (words || []).reduce((mx, w) => Math.max(mx, Number(w.end || w.start || 0)), 0) || Number(duration || 0);
    const openingRep = windows.find((r) => Number(r.start) <= 0.5);
    const hookEnd = openingRep ? Number(openingRep.end) : Number(project?.capHookSec ?? project?.hookDur ?? 3.0);
    const closingRep = [...windows].reverse().find((r) => Number(r.start) > 3.0 && Number(r.end) >= totalEnd - 2.0);
    const ctaStart = closingRep
      ? Number(closingRep.start)
      : Math.max(0, totalEnd - Number(project?.capCtaSec ?? 4.0));
    return { windows, hookEnd, ctaStart };
  }, [words, duration, project?.replaces, project?.capHookSec, project?.capCtaSec, project?.hookDur]);

  const capWords = useMemo(() => {
    if (!words || words.length === 0) return [];
    if (capScope === 'all') return words;
    const { windows, hookEnd, ctaStart } = capWindowMeta;
    return words.filter((w) => {
      const ws = Number(w.start || 0);
      const we = Number(w.end || ws);
      const mid = (ws + we) / 2;
      if (capScope === 'broll') {
        if (windows.length === 0) return false;
        return windows.some((r) => mid >= Number(r.start) - 0.04 && mid <= Number(r.end) + 0.04);
      }
      if (capScope === 'hook') return mid <= hookEnd + 0.04;
      if (capScope === 'cta') return mid >= ctaStart - 0.04;
      if (capScope === 'hook-cta') return mid <= hookEnd + 0.04 || mid >= ctaStart - 0.04;
      return true;
    });
  }, [words, capScope, capWindowMeta]);

  const allowCapAtTime = (() => {
    if (capScope === 'all') return true;
    if (capScope === 'broll') return Boolean(activeReplace);
    if (capScope === 'hook') return currentTime <= capWindowMeta.hookEnd + 0.05;
    if (capScope === 'cta') return currentTime >= capWindowMeta.ctaStart - 0.05;
    if (capScope === 'hook-cta') {
      return currentTime <= capWindowMeta.hookEnd + 0.05 || currentTime >= capWindowMeta.ctaStart - 0.05;
    }
    return true;
  })();

  const activeCap = useMemo(
    () =>
      showOverlayText && capEnabled && allowCapAtTime
        ? getActiveCaption(capWords, currentTime, project?.capMode || 'single')
        : null,
    [showOverlayText, capEnabled, allowCapAtTime, capWords, currentTime, project?.capMode]
  );

  const capY = CAP_Y_MAP[project?.capPos || 'lower-mid'] ?? 1330;
  const capOpacity = (Number(project?.capOpacity ?? 100) / 100).toFixed(2);
  const hookSize = Number(project?.hookSize ?? 66);
  const capSize = Number(project?.capSize ?? (project?.capMode === 'group' ? 62 : 78));
  const capGlow = project?.capGlow !== false;

  const resolveFontFamily = (fontId) => {
    const found = (fonts || []).find((f) => f.id === fontId);
    const fam = found?.cssFamily || fontId || 'Be Vietnam Pro Bold';
    return `'${fam}', 'Be Vietnam Pro', 'Inter', 'Segoe UI', sans-serif`;
  };
  const hookFontFamily = resolveFontFamily(project?.hookFont || 'Be Vietnam Pro Bold');
  const capFontFamily = resolveFontFamily(project?.capFont || 'Be Vietnam Pro Bold');
  const hookWrapChars = Math.max(14, Math.round(20 * (66 / Math.max(32, hookSize))));
  const hookLines = splitHookLines(project?.hook || '', hookWrapChars);
  const hookStyle = project?.hookStyle || 'brush';
  const isSolo = channelConfig ? channelConfig.blueprint === 'shorts-html' : project?.channel === 'solo-builder';
  const hookBadgeText =
    (project?.hookBadge || '').trim() ||
    channelConfig?.preferences?.hookBadge ||
    defaultHookBadge(project?.channel);
  const hookStrokePx = Math.max(3, Number((hookSize * 0.068).toFixed(1)));
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;

  const safeDuration = Math.max(0.01, Number(duration || 0));
  const progressPct = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));

  const calcScrubFromClientX = (clientX) => {
    const el = scrubBarRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return null;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return { pct: ratio * 100, time: ratio * safeDuration };
  };

  const applyPanelSeek = (targetSec) => {
    const clamped = Math.max(0, Math.min(targetSec, safeDuration));
    onSeek(clamped);
    // Snap Final / Override / video-only preview immediately on click or drag
    if (previewSource === 'final' || overrideVideo?.path || !hasAudioMaster) {
      const v = videoRef.current;
      if (v && v.readyState >= 1) {
        try {
          v.currentTime = Math.min(clamped, Number.isFinite(v.duration) ? v.duration : clamped);
        } catch {
          // ignore
        }
      }
    }
  };

  const handleScrubPointerDown = (e) => {
    if (!duration || duration <= 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setIsScrubbing(true);
    const info = calcScrubFromClientX(e.clientX);
    if (info) {
      setHoverInfo(info);
      applyPanelSeek(info.time);
    }
  };

  const handleScrubPointerMove = (e) => {
    if (!duration || duration <= 0) return;
    const info = calcScrubFromClientX(e.clientX);
    if (!info) return;
    setHoverInfo(info);
    if (isScrubbing) {
      applyPanelSeek(info.time);
    }
  };

  const handleScrubPointerUp = (e) => {
    if (isScrubbing) {
      setIsScrubbing(false);
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Preview Toolbar (compact for dedicated Panel 4) */}
      <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 border-b border-slate-800/80 bg-[#0d1117]/90 shrink-0">
        <div className="flex items-center gap-0.5 bg-[#161b22] p-0.5 rounded-lg border border-slate-800">
          <button
            onClick={() => onChangePreviewSource('edit')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${previewSource === 'edit'
                ? 'bg-blue-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
              }`}
          >
            <Layers className="w-3 h-3" /> Live
          </button>
          {project?.channel === 'solo-builder' && sceneName && (
            <button
              onClick={() => onChangePreviewSource('scene')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${previewSource === 'scene'
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              <Code2 className="w-3 h-3" /> Scene
            </button>
          )}
          <button
            onClick={() => onChangePreviewSource('final')}
            disabled={!latestOutput}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${previewSource === 'final'
                ? 'bg-emerald-600 text-white shadow'
                : latestOutput
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 cursor-not-allowed'
              }`}
            title={latestOutput ? latestOutput.name : 'Belum ada MP4 Final'}
          >
            <CheckCircle2 className="w-3 h-3" /> Final
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {overrideVideo?.path && (
            <button
              type="button"
              onClick={() => onClearOverride?.()}
              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 truncate max-w-44 cursor-pointer"
              title={`Sedang memutar: ${overrideVideo.label || overrideVideo.path} (klik untuk kembali)`}
            >
              ▶ {overrideVideo.label || 'Bab'} ×
            </button>
          )}
          {useLiveBeats && activeBeat && (
            <span
              className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/20 text-violet-200 border border-violet-500/40 truncate max-w-36"
              title={`Live Preview langsung dari tab Rakit Shot: ${activeBeat.label || `S${activeBeatIdx + 1}`}`}
            >
              Live {activeBeat.label ? activeBeat.label.split(':')[0] : `S${activeBeatIdx + 1}`}
            </span>
          )}
          {activeReplace && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Rep #{activeReplace.index + 1}
            </span>
          )}
          <button
            onClick={() => setShowGuides((g) => !g)}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${showGuides
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                : 'bg-[#161b22] text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            title="Toggle Safe-Zone Guides"
          >
            <Grid className="w-3 h-3" /> Guides
          </button>
        </div>
      </div>

      {/* Virtual Canvas Stage (9:16 Shorts or 16:9 Long-Form) */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#10192b_0%,#060911_78%)] overflow-hidden relative"
      >
        <div
          style={{
            width: `${stageW * scale}px`,
            height: `${stageH * scale}px`,
          }}
          className="relative rounded-xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.75)] ring-1 ring-slate-700/70 bg-black"
        >
          {/* Exact coordinate system scaled down smoothly */}
          <div
            style={{
              width: `${stageW}px`,
              height: `${stageH}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="relative bg-[#070b14] overflow-hidden select-none"
          >
            {/* Layer 1: Visual Source */}
            {previewSource === 'scene' && sceneName ? (
              <iframe
                ref={iframeRef}
                src={`/scene-preview/${encodeURIComponent(sceneName)}`}
                title="HTML Scene Preview"
                style={{ width: `${stageW}px`, height: `${stageH}px` }}
                className="border-0 pointer-events-none"
                onLoad={() => {
                  const win = iframeRef.current?.contentWindow;
                  if (win) {
                    applyBannerThemeToIframe(win, project?.bannerTheme, project?.bannerShape);
                    if (typeof win.renderFrame === 'function') {
                      win.renderFrame(currentTime);
                    }
                  }
                }}
              />
            ) : useLiveBeats ? (
              <div className="relative w-full h-full bg-black">
                {liveBeats.map((b, idx) => {
                  if (!b.clip) return null;
                  const isAct = idx === activeBeatIdx;
                  return (
                    <video
                      key={`${idx}-${b.clip}`}
                      ref={(node) => {
                        if (node) beatVideoRefs.current[idx] = node;
                        else delete beatVideoRefs.current[idx];
                      }}
                      src={mediaUrl(b.clip)}
                      muted
                      loop
                      playsInline
                      preload="auto"
                      onLoadedMetadata={(e) => {
                        const trimStart = Math.max(0, Number(b.trimStart || 0));
                        const dur = e.currentTarget.duration || 0;
                        const initT = isAct
                          ? trimStart + Math.max(0, currentTime - Number(b.start || 0))
                          : trimStart;
                        if (dur > 0) {
                          try {
                            e.currentTarget.currentTime = initT < dur ? initT : initT % dur;
                          } catch {
                            // ignore
                          }
                        }
                        if (isAct && isPlaying) e.currentTarget.play().catch(() => { });
                      }}
                      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-75 ${isAct ? 'opacity-100 z-2' : 'opacity-0 z-1 pointer-events-none'
                        }`}
                    />
                  );
                })}
              </div>
            ) : activeVideoSrc ? (
              <video
                key={activeVideoSrc}
                ref={videoRef}
                src={activeVideoSrc}
                muted={muted || (!overrideVideo?.path && previewSource === 'edit' && hasAudioMaster)}
                loop={!overrideVideo?.path && previewSource === 'edit'}
                playsInline
                preload="auto"
                onCanPlay={(e) => {
                  try {
                    e.currentTarget.volume = muted ? 0 : Math.max(0, Math.min(1, Number(volume ?? 1)));
                  } catch {
                    // ignore
                  }
                  if (isPlaying && e.currentTarget.paused) {
                    e.currentTarget.play().catch(() => { });
                  }
                }}
                onLoadedMetadata={(e) => {
                  if (overrideVideo?.path || !hasAudioMaster || previewSource === 'final') {
                    onVideoDuration?.(e.currentTarget.duration || 0);
                  }
                }}
                onTimeUpdate={(e) => {
                  if (overrideVideo?.path || !hasAudioMaster || previewSource === 'final') {
                    onVideoTimeUpdate?.(e.currentTarget.currentTime);
                  }
                }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 gap-6">
                <Film className="w-28 h-28 opacity-40" />
                <div className="text-4xl font-semibold text-slate-400">Belum ada Video / Scene</div>
                <div className="text-2xl text-slate-500">Pilih atau upload aset di panel kiri</div>
              </div>
            )}

            {/* Layer 1B: Live Google Flow / B-Roll Replace Clip Preview (with live zoom & offsetY framing) */}
            {activeReplace && (() => {
              const offsetY = Number(activeReplace.offsetY || 0);
              const effZoom = Math.max(
                Number(activeReplace.zoom || 1.0),
                offsetY !== 0 ? 1 + (Math.abs(offsetY) * 2) / 1920 : 1.0
              );
              return (
                <video
                  ref={repVideoRef}
                  key={activeReplace.clip}
                  src={mediaUrl(activeReplace.clip)}
                  muted
                  loop
                  playsInline
                  style={{
                    transform: `translateY(${offsetY}px) scale(${effZoom.toFixed(3)})`,
                    transformOrigin: 'center center',
                  }}
                  className="absolute inset-0 w-full h-full object-cover z-10"
                />
              );
            })()}

            {/* Layer 1C: Transparent PNG Overlays (e.g., floating Bonus Template Card over B-Roll!) */}
            {previewSource === 'edit' && Array.isArray(project?.overlays) && project.overlays
              .filter((ov) => ov?.file && currentTime >= Number(ov.start || 0) && currentTime <= Number(ov.end || 0))
              .map((ov, idx) => (
                <img
                  key={`${ov.file}-${idx}`}
                  src={mediaUrl(ov.file)}
                  alt=""
                  style={{
                    left: `${Number(ov.x || 0)}px`,
                    top: `${Number(ov.y || 0)}px`,
                    zIndex: 15,
                  }}
                  className="absolute w-full h-full object-contain pointer-events-none"
                />
              ))}

            {/* Layer 2: Hook Besar (khusus Shorts 9:16) */}
            {!isLandscape && hookVisible && (
              <div
                style={{
                  top: `${Number(project.hookY ?? 250)}px`,
                  transform: 'translate(-50%, -50%)',
                  fontFamily: hookFontFamily,
                }}
                className="absolute left-1/2 z-20 w-235 flex justify-center items-center text-center pointer-events-none"
              >
                {hookStyle === 'brush' ? (
                  <div className="flex flex-col items-center gap-2.5">
                    {hookLines.map((ln, i) => {
                      if (i === 0) {
                        return (
                          <span
                            key={i}
                            style={{
                              fontSize: `${hookSize}px`,
                              background: isSolo ? '#38BDF8' : '#FDE047',
                              color: '#090D16',
                              padding: '10px 30px 12px',
                              borderRadius: '14px 22px 12px 20px',
                              transform: 'rotate(-1.6deg)',
                              boxShadow: '0 12px 28px rgba(0,0,0,0.58)',
                            }}
                            className="inline-block font-black leading-[1.08]"
                          >
                            {ln}
                          </span>
                        );
                      }
                      if (i === hookLines.length - 1 && hookLines.length >= 3) {
                        return (
                          <span
                            key={i}
                            style={{
                              fontSize: `${hookSize}px`,
                              background: isSolo ? '#2563EB' : '#F43F5E',
                              color: '#FFFFFF',
                              padding: '10px 30px 12px',
                              borderRadius: '14px 22px 12px 20px',
                              transform: 'rotate(1.2deg)',
                              boxShadow: '0 12px 28px rgba(0,0,0,0.58)',
                            }}
                            className="inline-block font-black leading-[1.08]"
                          >
                            {ln}
                          </span>
                        );
                      }
                      return (
                        <span
                          key={i}
                          style={{
                            fontSize: `${Math.round(hookSize * 1.06)}px`,
                            color: '#FFFFFF',
                            WebkitTextStroke: `${hookStrokePx}px #000000`,
                            paintOrder: 'stroke fill',
                            textShadow: '0 8px 26px rgba(0,0,0,0.9)',
                          }}
                          className="inline-block font-black leading-[1.1]"
                        >
                          {ln}
                        </span>
                      );
                    })}
                  </div>
                ) : hookStyle === 'split-pop' ? (
                  <div className="flex flex-col items-center gap-1.5">
                    {hookLines.map((ln, i) => {
                      const isAccent = hookLines.length === 1 || i === hookLines.length - 1;
                      const popCol = isSolo ? '#38BDF8' : '#FDE047';
                      const popGlow = isSolo ? 'rgba(56,189,248,0.75)' : 'rgba(250,204,21,0.78)';
                      return isAccent ? (
                        <div
                          key={i}
                          style={{
                            fontSize: `${Math.round(hookSize * 1.14)}px`,
                            color: popCol,
                            transform: 'rotate(-1.8deg)',
                            WebkitTextStroke: `${Math.max(3.5, hookStrokePx)}px #000000`,
                            paintOrder: 'stroke fill',
                            textShadow: `0 6px 26px ${popGlow}, 0 4px 12px rgba(0,0,0,0.92)`,
                          }}
                          className="font-black leading-[1.08]"
                        >
                          {ln}
                        </div>
                      ) : (
                        <div
                          key={i}
                          style={{
                            fontSize: `${hookSize}px`,
                            color: '#FFFFFF',
                            WebkitTextStroke: `${hookStrokePx}px #000000`,
                            paintOrder: 'stroke fill',
                            textShadow: '0 8px 24px rgba(0,0,0,0.92)',
                          }}
                          className="font-black leading-[1.1]"
                        >
                          {ln}
                        </div>
                      );
                    })}
                  </div>
                ) : hookStyle === 'alert-pill' ? (
                  <div className="flex flex-col items-center gap-2.5">
                    <div
                      style={{
                        background: isSolo
                          ? 'linear-gradient(135deg,#0284C7,#2563EB)'
                          : 'linear-gradient(135deg,#EF4444,#DC2626)',
                        fontSize: `${Math.max(24, Math.round(hookSize * 0.42))}px`,
                        padding: '7px 24px',
                        borderRadius: '999px',
                        boxShadow: '0 8px 22px rgba(0,0,0,0.55)',
                        border: '2px solid rgba(255,255,255,0.35)',
                      }}
                      className="text-white font-black uppercase tracking-[0.12em]"
                    >
                      {hookBadgeText}
                    </div>
                    <div
                      style={{
                        background: 'rgba(7,11,20,0.84)',
                        border: '3px solid rgba(255,255,255,0.18)',
                        borderRadius: '22px',
                        padding: '16px 32px',
                        boxShadow: '0 14px 36px rgba(0,0,0,0.65)',
                      }}
                    >
                      {hookLines.map((ln, i) => (
                        <div
                          key={i}
                          style={{ fontSize: `${hookSize}px`, textShadow: '0 4px 14px rgba(0,0,0,0.75)' }}
                          className="font-black leading-[1.14] text-white"
                        >
                          {ln}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : hookStyle === 'highlighter' ? (
                  <div className="flex flex-col items-center gap-2.5" style={{ transform: 'rotate(-1.4deg)' }}>
                    {hookLines.map((ln, i) => (
                      <span
                        key={i}
                        style={{
                          fontSize: `${hookSize}px`,
                          background: i % 2 === 1 ? '#FFFFFF' : isSolo ? '#38BDF8' : '#FDE047',
                          color: '#090D16',
                          padding: '8px 26px 10px',
                          borderRadius: '8px',
                          border: '4px solid #090D16',
                          boxShadow: '8px 8px 0 #090D16',
                        }}
                        className="inline-block font-black leading-[1.08]"
                      >
                        {ln}
                      </span>
                    ))}
                  </div>
                ) : hookStyle === 'glass-card' ? (
                  <div
                    style={{
                      background: 'rgba(8,13,25,0.84)',
                      border: `2.5px solid ${isSolo ? 'rgba(56,189,248,0.55)' : 'rgba(253,224,71,0.55)'}`,
                      borderRadius: '26px',
                      padding: '22px 38px 24px',
                      boxShadow: '0 18px 44px rgba(0,0,0,0.72)',
                      maxWidth: '920px',
                    }}
                    className="relative overflow-hidden"
                  >
                    <div
                      style={{ background: isSolo ? '#38BDF8' : '#FDE047' }}
                      className="absolute top-0 left-0 right-0 h-1.5"
                    />
                    {project.hookBadge?.trim() && (
                      <div
                        style={{
                          color: isSolo ? '#38BDF8' : '#FDE047',
                          fontSize: `${Math.max(22, Math.round(hookSize * 0.38))}px`,
                        }}
                        className="font-extrabold uppercase tracking-[0.14em] mb-2"
                      >
                        {project.hookBadge.trim()}
                      </div>
                    )}
                    <div className="flex flex-col gap-1">
                      {hookLines.map((ln, i) => (
                        <div
                          key={i}
                          style={{
                            fontSize: `${hookSize}px`,
                            color: i === hookLines.length - 1 && hookLines.length > 1 ? (isSolo ? '#38BDF8' : '#FDE047') : '#FFFFFF',
                            textShadow: '0 3px 12px rgba(0,0,0,0.65)',
                          }}
                          className="font-black leading-[1.12]"
                        >
                          {ln}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div
                    className="font-bold text-white whitespace-pre-line leading-[1.15]"
                    style={{
                      fontSize: `${hookSize}px`,
                      WebkitTextStroke: `${hookStrokePx}px #000000`,
                      paintOrder: 'stroke fill',
                      textShadow: '0 0 28px rgba(0,0,0,0.88)',
                    }}
                  >
                    {wrapHook(project.hook, hookWrapChars)}
                  </div>
                )}
              </div>
            )}

            {/* Layer 3: Auto-Caption Preview (matches finish.mjs CapGlow + CapMain / CapGroupMain + CapBox) */}
            {activeCap && (
              <div
                style={{
                  top: `${isLandscape ? 940 : capY}px`,
                  width: isLandscape ? '1600px' : '940px',
                  transform: 'translate(-50%, -50%)',
                  opacity: capOpacity,
                }}
                className="absolute left-1/2 z-20 text-center pointer-events-none"
              >
                {activeCap.mode === 'single' ? (
                  <span
                    className="font-bold inline-block whitespace-nowrap"
                    style={{
                      fontFamily: capFontFamily,
                      fontSize: `${capSize}px`,
                      color: '#FDE047',
                      ...(project.capBox
                        ? {
                          background: 'rgba(7,11,20,0.74)',
                          padding: `${Math.round(capSize * 0.14)}px ${Math.round(capSize * 0.34)}px`,
                          borderRadius: `${Math.round(capSize * 0.24)}px`,
                          border: '2px solid rgba(255,255,255,0.14)',
                          boxShadow: '0 10px 28px rgba(0,0,0,0.65)',
                        }
                        : {
                          WebkitTextStroke: `${Math.max(2.5, capSize * 0.056).toFixed(1)}px #000000`,
                          paintOrder: 'stroke fill',
                          textShadow: capGlow
                            ? '0 0 26px rgba(250,204,21,0.82), 0 0 48px rgba(250,204,21,0.45)'
                            : '0 4px 10px rgba(0,0,0,0.85)',
                        }),
                    }}
                  >
                    {activeCap.text}
                  </span>
                ) : (
                  <span
                    className="font-bold inline-flex items-center justify-center gap-4 flex-wrap"
                    style={{
                      fontFamily: capFontFamily,
                      fontSize: `${capSize}px`,
                      ...(project.capBox
                        ? {
                          background: 'rgba(7,11,20,0.74)',
                          padding: `${Math.round(capSize * 0.14)}px ${Math.round(capSize * 0.34)}px`,
                          borderRadius: `${Math.round(capSize * 0.24)}px`,
                          border: '2px solid rgba(255,255,255,0.14)',
                          boxShadow: '0 10px 28px rgba(0,0,0,0.65)',
                        }
                        : {
                          WebkitTextStroke: `${Math.max(2.5, capSize * 0.056).toFixed(1)}px #000000`,
                          paintOrder: 'stroke fill',
                          textShadow: '0 4px 12px rgba(0,0,0,0.88)',
                        }),
                    }}
                  >
                    {activeCap.chunk.map((cw, idx) => (
                      <span
                        key={`${cw.word}-${idx}`}
                        style={{
                          color: idx === activeCap.activeIdx ? '#FDE047' : '#FFFFFF',
                          transform: idx === activeCap.activeIdx ? 'scale(1.06)' : 'scale(1)',
                          textShadow:
                            !project.capBox && idx === activeCap.activeIdx && capGlow
                              ? '0 0 24px rgba(250,204,21,0.75)'
                              : undefined,
                        }}
                      >
                        {cw.word}
                      </span>
                    ))}
                  </span>
                )}
              </div>
            )}

            {/* Layer 4: Safe-Zone Overlay (16:9 Title/Action Safe for Long-Form, or 9:16 Shorts Guides) */}
            {showGuides && isLandscape && (
              <svg
                width="1920"
                height="1080"
                viewBox="0 0 1920 1080"
                className="absolute inset-0 z-30 pointer-events-none font-mono-num"
              >
                {/* Action-Safe 95% */}
                <rect x="48" y="27" width="1824" height="1026" fill="none" stroke="rgba(56,189,248,0.45)" strokeWidth="2" strokeDasharray="10,8" />
                {/* Title-Safe 90% */}
                <rect x="96" y="54" width="1728" height="972" fill="none" stroke="#34d399" strokeWidth="2.5" strokeDasharray="12,8" />
                <text x="114" y="88" fill="#34d399" fontSize="22" fontWeight="700">
                  16:9 TITLE SAFE (1920×1080 LONG-FORM)
                </text>
                {/* Rule of Thirds & Center Crosshair */}
                <line x1="640" y1="0" x2="640" y2="1080" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                <line x1="1280" y1="0" x2="1280" y2="1080" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                <line x1="0" y1="360" x2="1920" y2="360" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                <line x1="0" y1="720" x2="1920" y2="720" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                <line x1="960" y1="0" x2="960" y2="1080" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="8,8" />
              </svg>
            )}
            {showGuides && !isLandscape && (
              <svg
                width="1080"
                height="1920"
                viewBox="0 0 1080 1920"
                className="absolute inset-0 z-30 pointer-events-none font-mono-num"
              >
                <defs>
                  <pattern
                    id="uiHatch"
                    width="16"
                    height="16"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <line x1="0" y1="0" x2="0" y2="16" stroke="rgba(244,63,94,0.45)" strokeWidth="3" />
                  </pattern>
                </defs>
                <rect x="0" y="0" width="1080" height={sz.top} fill="rgba(239,68,68,0.16)" />
                <line x1="0" y1={sz.top} x2="1080" y2={sz.top} stroke="#f87171" strokeWidth="2" strokeDasharray="10,6" />
                <text x="24" y={sz.top - 14} fill="#fca5a5" fontSize="22" fontWeight="700">
                  TOP BAR / HOOK (y 0–{sz.top})
                </text>

                <rect x="0" y={sz.bottom} width="1080" height={1920 - sz.bottom} fill="rgba(239,68,68,0.16)" />
                <line x1="0" y1={sz.bottom} x2="1080" y2={sz.bottom} stroke="#f87171" strokeWidth="2" strokeDasharray="10,6" />
                <text x="24" y={sz.bottom + 34} fill="#fca5a5" fontSize="22" fontWeight="700">
                  BOTTOM BAR / DESC (y {sz.bottom}–1920)
                </text>

                <rect
                  x={sz.left}
                  y={sz.top}
                  width={sz.right - sz.left}
                  height={sz.bottom - sz.top}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeDasharray="12,8"
                />
                <text x={sz.left + 12} y={sz.top + 28} fill="#38bdf8" fontSize="20" fontWeight="700">
                  SAFE ZONE
                </text>

                <rect
                  x={sz.left}
                  y={sz.heroTop}
                  width={sz.right - sz.left}
                  height={sz.heroBottom - sz.heroTop}
                  fill="none"
                  stroke="#4ade80"
                  strokeWidth="2"
                  strokeDasharray="6,6"
                  opacity="0.8"
                />

                <rect
                  x={sz.rightUiSafeX}
                  y={sz.rightUiStartY}
                  width={1080 - sz.rightUiSafeX}
                  height={sz.bottom - sz.rightUiStartY}
                  fill="url(#uiHatch)"
                  stroke="#fb7185"
                  strokeWidth="2"
                />
                <text
                  x={sz.rightUiSafeX - 10}
                  y={sz.rightUiStartY + 28}
                  textAnchor="end"
                  fill="#fda4af"
                  fontSize="20"
                  fontWeight="700"
                >
                  RIGHT UI (x&gt;{sz.rightUiSafeX})
                </text>

                <line x1="540" y1="0" x2="540" y2="1920" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="8,8" />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Timeline Scrubber directly inside Panel 4 (works in Live, Scene & Final modes) */}
      <div className="px-3.5 pt-2.5 pb-1 border-t border-slate-800/80 bg-[#0b1019] shrink-0 select-none">
        <div
          ref={scrubBarRef}
          role="slider"
          aria-label="Timeline Preview Panel 4"
          aria-valuemin={0}
          aria-valuemax={Number(duration || 0)}
          aria-valuenow={Number(currentTime || 0)}
          tabIndex={0}
          onPointerDown={handleScrubPointerDown}
          onPointerMove={handleScrubPointerMove}
          onPointerUp={handleScrubPointerUp}
          onPointerCancel={handleScrubPointerUp}
          onPointerLeave={() => {
            if (!isScrubbing) setHoverInfo(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              applyPanelSeek(currentTime - 0.5);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              applyPanelSeek(currentTime + 0.5);
            }
          }}
          className="relative py-2 cursor-pointer group touch-none"
          title="Klik atau geser untuk langsung lompat ke detik mana saja"
        >
          {/* Floating Hover Time Tooltip */}
          {hoverInfo && duration > 0 && (
            <div
              style={{ left: `${Math.max(8, Math.min(92, hoverInfo.pct))}%` }}
              className="absolute -top-6 -translate-x-1/2 px-1.5 py-0.5 rounded bg-slate-900/95 border border-sky-500/50 text-[10px] font-mono-num font-bold text-sky-300 shadow-lg pointer-events-none whitespace-nowrap z-20"
            >
              {fmtTime(hoverInfo.time)}
            </div>
          )}

          {/* Track Background */}
          <div className="relative h-2 rounded-full bg-slate-800/95 overflow-visible ring-1 ring-slate-700/60 group-hover:h-2.5 transition-all">
            {/* Beat Cut Markers (subtle vertical ticks from project.beats) */}
            {Array.isArray(project?.beats) &&
              duration > 0 &&
              project.beats.map((b, i) => {
                const st = Number(b.start || 0);
                if (st <= 0.05 || st >= duration - 0.05) return null;
                const leftPct = (st / safeDuration) * 100;
                return (
                  <span
                    key={`beat-tick-${i}`}
                    style={{ left: `${leftPct}%` }}
                    className="absolute top-0 bottom-0 w-[1.5px] bg-slate-400/45 pointer-events-none z-10"
                  />
                );
              })}

            {/* SFX Cue Dots (amber markers from project.sfxCues) */}
            {Array.isArray(project?.sfxCues) &&
              duration > 0 &&
              project.sfxCues.map((c, i) => {
                const ct = Number(c.time || 0);
                if (ct < 0 || ct > duration) return null;
                const leftPct = (ct / safeDuration) * 100;
                return (
                  <span
                    key={`sfx-dot-${i}`}
                    style={{ left: `${leftPct}%` }}
                    className="absolute -top-1 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-amber-400/90 pointer-events-none z-10"
                  />
                );
              })}

            {/* Progress Fill */}
            <div
              style={{ width: `${progressPct}%` }}
              className={`h-full rounded-full transition-[width] duration-75 ${previewSource === 'final'
                  ? 'bg-linear-to-r from-emerald-500 to-teal-300'
                  : 'bg-linear-to-r from-blue-600 to-sky-400'
                }`}
            />

            {/* Draggable Playhead Thumb */}
            <div
              style={{ left: `${progressPct}%` }}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950 shadow-md transition-transform z-20 ${previewSource === 'final' ? 'bg-emerald-300' : 'bg-sky-300'
                } ${isScrubbing ? 'w-4 h-4 scale-110' : 'w-3.5 h-3.5 group-hover:scale-115'}`}
            />
          </div>
        </div>
      </div>

      {/* Transport Controls + Volume Control */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#0d1117] shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onSeek(Math.max(0, currentTime - 1))}
            className="p-1.5 rounded-lg bg-[#161b22] hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
            title="Mundur 1 detik"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onTogglePlay}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            onClick={() => onSeek(Math.min(duration || 35, currentTime + 1))}
            className="p-1.5 rounded-lg bg-[#161b22] hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
            title="Maju 1 detik"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Master Preview Volume (controls Live VO+BGM+SFX and Final MP4) */}
        <div
          className="flex items-center gap-1.5 bg-[#161b22] px-2 py-1 rounded-lg border border-slate-800"
          title={`Volume Preview: ${muted ? 0 : Math.round(volume * 100)}%`}
        >
          <button
            type="button"
            onClick={() => onToggleMute?.()}
            className={`transition cursor-pointer ${muted || volume === 0 ? 'text-rose-400 hover:text-rose-300' : 'text-slate-300 hover:text-sky-300'
              }`}
            title={muted || volume === 0 ? 'Unmute Preview' : 'Mute Preview'}
          >
            {muted || volume === 0 ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : volume < 0.5 ? (
              <Volume1 className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={muted ? 0 : volume}
            onChange={(e) => onChangeVolume?.(parseFloat(e.target.value))}
            aria-label="Volume Preview"
            className="w-16 xl:w-20 h-1 accent-sky-400 cursor-pointer"
          />
          <span className="font-mono-num text-[10px] text-slate-400 w-7 text-right">
            {muted ? '0%' : `${Math.round(volume * 100)}%`}
          </span>
        </div>

        <div className="font-mono-num text-[11px] text-slate-300 shrink-0">
          <span className="text-sky-400 font-bold">{fmtTime(currentTime)}</span>
          <span className="text-slate-600 mx-1">/</span>
          <span className="text-slate-400">{fmtTime(duration || 0)}</span>
        </div>
      </div>
    </div>
  );
}

