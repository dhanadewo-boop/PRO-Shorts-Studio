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
} from 'lucide-react';
import { mediaUrl } from '../api.js';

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
  words,
  outputs,
  safeZone,
  fonts,
  currentTime,
  duration,
  isPlaying,
  hasAudioMaster,
  onTogglePlay,
  onSeek,
  onVideoTimeUpdate,
  onVideoDuration,
  previewSource,
  onChangePreviewSource,
  outputBust,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const repVideoRef = useRef(null);
  const iframeRef = useRef(null);
  const [scale, setScale] = useState(0.32);
  const [showGuides, setShowGuides] = useState(true);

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

  // Responsive scaling of the exact 1080x1920 virtual stage
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const sx = (rect.width - 10) / 1080;
      const sy = (rect.height - 10) / 1920;
      setScale(Math.max(0.12, Math.min(sx, sy)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const latestOutput = outputs?.[0] || null;
  const activeVideoSrc =
    previewSource === 'final' && latestOutput
      ? mediaUrl(latestOutput.path, outputBust)
      : project?.videoPath
      ? mediaUrl(project.videoPath, outputBust)
      : '';

  const sceneName = project?.scenePath ? project.scenePath.split(/[\\/]/).pop() : '';

  // Active Google Flow replacement slot at currentTime
  const activeReplace = useMemo(() => {
    if (previewSource !== 'edit' || !Array.isArray(project?.replaces)) return null;
    const idx = project.replaces.findIndex(
      (r) => r.clip && currentTime >= Number(r.start) && currentTime <= Number(r.end)
    );
    return idx >= 0 ? { ...project.replaces[idx], index: idx } : null;
  }, [project?.replaces, currentTime, previewSource]);

  // Sync main <video> to master clock when VO audio drives playback (or final mode)
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !activeVideoSrc) return;
    if (previewSource === 'final') {
      if (isPlaying && v.paused) v.play().catch(() => {});
      if (!isPlaying && !v.paused) v.pause();
      if (!v.seeking && v.readyState >= 1 && Math.abs(v.currentTime - currentTime) > 0.45) {
        try {
          v.currentTime = Math.min(currentTime, v.duration || currentTime);
        } catch {
          // ignore
        }
      }
      return;
    }

    if (hasAudioMaster) {
      if (isPlaying && v.paused) v.play().catch(() => {});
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
      if (isPlaying && v.paused) v.play().catch(() => {});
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

  // Sync Google Flow replacement preview video when inside activeReplace window
  useEffect(() => {
    const rv = repVideoRef.current;
    if (!rv || !activeReplace) return;
    const localT = Math.max(0, currentTime - Number(activeReplace.start));
    if (isPlaying && rv.paused) rv.play().catch(() => {});
    if (!isPlaying && !rv.paused) rv.pause();
    if (rv.duration && Number.isFinite(rv.duration)) {
      const target = localT % rv.duration;
      if (Math.abs(rv.currentTime - target) > 0.3) {
        try {
          rv.currentTime = target;
        } catch {
          // ignore
        }
      }
    }
  }, [activeReplace, currentTime, isPlaying]);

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

  const showOverlayText = previewSource !== 'final';
  const hookVisible =
    showOverlayText &&
    project?.hook?.trim() &&
    currentTime >= 0 &&
    currentTime <= Number(project.hookDur ?? 3.0);

  const activeCap = useMemo(
    () => (showOverlayText ? getActiveCaption(words, currentTime, project?.capMode || 'single') : null),
    [showOverlayText, words, currentTime, project?.capMode]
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
  const hookWrapChars = Math.max(16, Math.round(24 * (66 / Math.max(32, hookSize))));
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Preview Toolbar (compact for dedicated Panel 4) */}
      <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 border-b border-slate-800/80 bg-[#0d1117]/90 shrink-0">
        <div className="flex items-center gap-0.5 bg-[#161b22] p-0.5 rounded-lg border border-slate-800">
          <button
            onClick={() => onChangePreviewSource('edit')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
              previewSource === 'edit'
                ? 'bg-blue-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3 h-3" /> Live
          </button>
          {project?.channel === 'solo-builder' && sceneName && (
            <button
              onClick={() => onChangePreviewSource('scene')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                previewSource === 'scene'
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
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
              previewSource === 'final'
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
          {activeReplace && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Rep #{activeReplace.index + 1}
            </span>
          )}
          <button
            onClick={() => setShowGuides((g) => !g)}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
              showGuides
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                : 'bg-[#161b22] text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
            title="Toggle Safe-Zone Guides"
          >
            <Grid className="w-3 h-3" /> Guides
          </button>
        </div>
      </div>

      {/* 9:16 Virtual Canvas Stage */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#10192b_0%,#060911_78%)] overflow-hidden relative"
      >
        <div
          style={{
            width: `${1080 * scale}px`,
            height: `${1920 * scale}px`,
          }}
          className="relative rounded-xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.75)] ring-1 ring-slate-700/70 bg-black"
        >
          {/* Exact 1080x1920 coordinate system scaled down smoothly */}
          <div
            style={{
              width: '1080px',
              height: '1920px',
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
                className="w-270 h-480 border-0 pointer-events-none"
                onLoad={() => {
                  const win = iframeRef.current?.contentWindow;
                  if (win && typeof win.renderFrame === 'function') {
                    win.renderFrame(currentTime);
                  }
                }}
              />
            ) : activeVideoSrc ? (
              <video
                key={activeVideoSrc}
                ref={videoRef}
                src={activeVideoSrc}
                muted={previewSource === 'edit' && hasAudioMaster}
                loop={previewSource === 'edit'}
                playsInline
                preload="auto"
                onCanPlay={(e) => {
                  if (isPlaying && e.currentTarget.paused) {
                    e.currentTarget.play().catch(() => {});
                  }
                }}
                onLoadedMetadata={(e) => {
                  if (!hasAudioMaster || previewSource === 'final') {
                    onVideoDuration?.(e.currentTarget.duration || 0);
                  }
                }}
                onTimeUpdate={(e) => {
                  if (!hasAudioMaster || previewSource === 'final') {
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

            {/* Layer 1B: Live Google Flow Replace Clip Preview */}
            {activeReplace && (
              <video
                ref={repVideoRef}
                key={activeReplace.clip}
                src={mediaUrl(activeReplace.clip)}
                muted
                loop
                playsInline
                className="absolute inset-0 w-full h-full object-cover z-10"
              />
            )}

            {/* Layer 2: Hook Besar (2-3s awal, matches finish.mjs HookGlow + HookMain) */}
            {hookVisible && (
              <div
                style={{
                  top: `${Number(project.hookY ?? 250)}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute left-1/2 z-20 w-235 text-center pointer-events-none"
              >
                <div
                  className="font-bold text-white whitespace-pre-line leading-[1.15]"
                  style={{
                    fontFamily: hookFontFamily,
                    fontSize: `${hookSize}px`,
                    WebkitTextStroke: `${Math.max(2.5, hookSize * 0.068).toFixed(1)}px #000000`,
                    paintOrder: 'stroke fill',
                    textShadow: '0 0 28px rgba(0,0,0,0.88)',
                  }}
                >
                  {wrapHook(project.hook, hookWrapChars)}
                </div>
              </div>
            )}

            {/* Layer 3: Auto-Caption Preview (matches finish.mjs CapGlow + CapMain / CapGroupMain) */}
            {activeCap && (
              <div
                style={{
                  top: `${capY}px`,
                  transform: 'translate(-50%, -50%)',
                  opacity: capOpacity,
                }}
                className="absolute left-1/2 z-20 w-235 text-center pointer-events-none"
              >
                {activeCap.mode === 'single' ? (
                  <span
                    className="font-bold inline-block whitespace-nowrap"
                    style={{
                      fontFamily: capFontFamily,
                      fontSize: `${capSize}px`,
                      color: '#FDE047',
                      WebkitTextStroke: `${Math.max(2.5, capSize * 0.056).toFixed(1)}px #000000`,
                      paintOrder: 'stroke fill',
                      textShadow: capGlow
                        ? '0 0 26px rgba(250,204,21,0.82), 0 0 48px rgba(250,204,21,0.45)'
                        : '0 4px 10px rgba(0,0,0,0.85)',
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
                      WebkitTextStroke: `${Math.max(2.5, capSize * 0.056).toFixed(1)}px #000000`,
                      paintOrder: 'stroke fill',
                      textShadow: '0 4px 12px rgba(0,0,0,0.88)',
                    }}
                  >
                    {activeCap.chunk.map((cw, idx) => (
                      <span
                        key={`${cw.word}-${idx}`}
                        style={{
                          color: idx === activeCap.activeIdx ? '#FDE047' : '#FFFFFF',
                          transform: idx === activeCap.activeIdx ? 'scale(1.06)' : 'scale(1)',
                          textShadow:
                            idx === activeCap.activeIdx && capGlow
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

            {/* Layer 4: Safe-Zone & Right-UI Overlay (matches render.mjs --guides 1:1) */}
            {showGuides && (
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

      {/* Transport Controls */}
      <div className="flex items-center justify-between gap-3 px-4 py-2 border-t border-slate-800/80 bg-[#0d1117] shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onSeek(Math.max(0, currentTime - 1))}
            className="p-1.5 rounded-lg bg-[#161b22] hover:bg-slate-800 text-slate-300 border border-slate-800"
            title="Mundur 1 detik"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={onTogglePlay}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            onClick={() => onSeek(Math.min(duration || 35, currentTime + 1))}
            className="p-1.5 rounded-lg bg-[#161b22] hover:bg-slate-800 text-slate-300 border border-slate-800"
            title="Maju 1 detik"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="font-mono-num text-xs text-slate-300">
          <span className="text-sky-400 font-bold">{fmtTime(currentTime)}</span>
          <span className="text-slate-600 mx-1.5">/</span>
          <span className="text-slate-400">{fmtTime(duration || 0)}</span>
        </div>
      </div>
    </div>
  );
}

