import { useEffect, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
import RegionsPlugin from 'wavesurfer.js/dist/plugins/regions.esm.js';
import { Scissors, Volume2, VolumeX, Music2, RotateCcw } from 'lucide-react';
import { mediaUrl } from '../api.js';

const REGION_COLORS = [
  'rgba(245, 158, 11, 0.28)',
  'rgba(56, 189, 248, 0.28)',
  'rgba(168, 85, 247, 0.28)',
  'rgba(34, 197, 94, 0.28)',
];

export default function WaveformTimeline({
  audioPath,
  audioBust,
  bgmPath,
  bgmVol,
  bgmStart,
  fadeOut,
  padEnd,
  useVideoAudio,
  replaces,
  sfxCues,
  sfxList,
  isDailyPsych,
  currentTime,
  duration,
  isPlaying,
  disabled,
  masterVolume = 1,
  onReadyDuration,
  onTimeUpdate,
  onFinish,
  onSeekExternalRef,
  onUpdateReplaceRange,
  onAddReplaceAtPlayhead,
  onUpdateSfxTime,
  onChangeBgmVol,
  onChangeBgmStart,
}) {
  const containerRef = useRef(null);
  const sfxTrackRef = useRef(null);
  const wsRef = useRef(null);
  const regionsRef = useRef(null);
  const syncingRegionsRef = useRef(false);
  const [voDuration, setVoDuration] = useState(0);
  const [draggingSfx, setDraggingSfx] = useState(null); // { idx, time }
  const latestCallbacks = useRef({
    onReadyDuration,
    onTimeUpdate,
    onFinish,
    onUpdateReplaceRange,
    onUpdateSfxTime,
    onChangeBgmStart,
  });
  latestCallbacks.current = {
    onReadyDuration,
    onTimeUpdate,
    onFinish,
    onUpdateReplaceRange,
    onUpdateSfxTime,
    onChangeBgmStart,
  };

  // BGM Waveform & Live Audio Player refs
  const bgmContainerRef = useRef(null);
  const bgmWsRef = useRef(null);
  const bgmRegionsRef = useRef(null);
  const bgmSyncingRef = useRef(false);
  const bgmAudioRef = useRef(null);
  const [bgmDuration, setBgmDuration] = useState(0);
  const [bgmMuted, setBgmMuted] = useState(false);

  // Live SFX playback refs
  const sfxPrevTimeRef = useRef(0);
  const sfxWasPlayingRef = useRef(false);
  const sfxFiredRef = useRef(new Set());
  const sfxActiveAudiosRef = useRef([]);

  const activeBgmPath = !useVideoAudio && bgmPath ? bgmPath : '';
  const safeMasterVol = Math.max(0, Math.min(1, Number(masterVolume ?? 1)));
  const safeBgmVol = Math.max(0, Math.min(1, Number(bgmVol ?? 0.2)));
  const safeBgmStart = Math.max(0, Number(bgmStart ?? 0));
  const safeFadeOut = Math.max(0, Number(fadeOut ?? 2.0));
  const targetDur = Math.max(1, Number(duration || 20) + Math.max(0, Number(padEnd ?? 0.4)));

  // =========================================================================
  // 1. VO WAVEFORM (WaveSurfer)
  // =========================================================================
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !audioPath) {
      wsRef.current?.destroy();
      wsRef.current = null;
      regionsRef.current = null;
      return;
    }

    const regions = RegionsPlugin.create();
    const ws = WaveSurfer.create({
      container: el,
      height: activeBgmPath ? 44 : 52,
      waveColor: '#334155',
      progressColor: '#38bdf8',
      cursorColor: '#fde047',
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1.5,
      barRadius: 1,
      normalize: true,
      url: mediaUrl(audioPath, audioBust),
      plugins: [regions],
    });

    wsRef.current = ws;
    regionsRef.current = regions;

    ws.on('ready', (dur) => {
      if (dur > 0) setVoDuration(dur);
      ws.setVolume(safeMasterVol);
      latestCallbacks.current.onReadyDuration?.(dur);
    });
    ws.on('timeupdate', (t) => {
      latestCallbacks.current.onTimeUpdate?.(t);
    });
    ws.on('interaction', (t) => {
      latestCallbacks.current.onTimeUpdate?.(t);
    });
    ws.on('finish', () => {
      latestCallbacks.current.onFinish?.();
    });

    regions.on('region-updated', (region) => {
      if (syncingRegionsRef.current) return;
      const idx = Number(region.id.replace('rep-', ''));
      if (!Number.isNaN(idx)) {
        latestCallbacks.current.onUpdateReplaceRange?.(
          idx,
          Number(region.start.toFixed(2)),
          Number(region.end.toFixed(2))
        );
      }
    });

    if (onSeekExternalRef) {
      onSeekExternalRef.current = (sec) => {
        if (!wsRef.current) return;
        const d = wsRef.current.getDuration();
        if (d > 0) wsRef.current.setTime(Math.max(0, Math.min(sec, d)));
      };
    }

    return () => {
      ws.destroy();
      wsRef.current = null;
      regionsRef.current = null;
    };
  }, [audioPath, audioBust]);

  // Resize VO waveform slightly when BGM track toggles so stage keeps generous vertical space
  useEffect(() => {
    if (wsRef.current) {
      wsRef.current.setOptions({ height: activeBgmPath ? 44 : 52 });
    }
  }, [activeBgmPath]);

  // Sync play/pause to VO WaveSurfer
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || disabled) {
      ws?.pause();
      return;
    }
    if (isPlaying && !ws.isPlaying()) {
      ws.play().catch(() => {});
    } else if (!isPlaying && ws.isPlaying()) {
      ws.pause();
    }
  }, [isPlaying, disabled]);

  // Sync Master Preview Volume (Panel 4) to VO WaveSurfer & currently playing SFX
  useEffect(() => {
    if (wsRef.current) {
      try {
        wsRef.current.setVolume(safeMasterVol);
      } catch {
        // ignore
      }
    }
    sfxActiveAudiosRef.current.forEach((a) => {
      try {
        const base = Number(a.__baseVol ?? 0.55);
        a.volume = Math.max(0, Math.min(1, base * safeMasterVol));
      } catch {
        // ignore
      }
    });
  }, [safeMasterVol]);

  // Sync Google Flow Replace regions onto the VO waveform
  useEffect(() => {
    const regions = regionsRef.current;
    if (!regions) return;
    syncingRegionsRef.current = true;
    regions.clearRegions();
    (replaces || []).forEach((rep, idx) => {
      const s = Number(rep.start || 0);
      const e = Math.max(s + 0.3, Number(rep.end || s + 3));
      regions.addRegion({
        id: `rep-${idx}`,
        start: s,
        end: e,
        content: `Replace #${idx + 1}`,
        color: REGION_COLORS[idx % REGION_COLORS.length],
        drag: true,
        resize: true,
      });
    });
    syncingRegionsRef.current = false;
  }, [replaces, audioPath]);

  // =========================================================================
  // 2. BGM WAVEFORM (Visual + Draggable Start-Offset Window)
  // =========================================================================
  useEffect(() => {
    const el = bgmContainerRef.current;
    if (!el || !activeBgmPath) {
      bgmWsRef.current?.destroy();
      bgmWsRef.current = null;
      bgmRegionsRef.current = null;
      setBgmDuration(0);
      return;
    }

    const regions = RegionsPlugin.create();
    const ws = WaveSurfer.create({
      container: el,
      height: 36,
      waveColor: '#1e3a34',
      progressColor: '#10b981',
      cursorColor: '#34d399',
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1.5,
      barRadius: 1,
      normalize: true,
      url: mediaUrl(activeBgmPath),
      plugins: [regions],
    });

    // Visual waveform only — live mixed audio is played by <audio ref={bgmAudioRef} loop />
    ws.setVolume(0);
    bgmWsRef.current = ws;
    bgmRegionsRef.current = regions;

    ws.on('ready', (dur) => {
      setBgmDuration(dur || 0);
    });

    // Click anywhere on BGM waveform to set BGM start offset (skip silent intro!)
    ws.on('click', (relativeX) => {
      const dur = ws.getDuration();
      if (!dur || dur <= 0) return;
      const maxStart = Math.max(0, dur - 0.5);
      const nextStart = Number(Math.max(0, Math.min(maxStart, relativeX * dur)).toFixed(2));
      latestCallbacks.current.onChangeBgmStart?.(nextStart);
    });

    // Drag the highlighted green window horizontally to shift bgmStart smoothly
    regions.on('region-updated', (region) => {
      if (bgmSyncingRef.current || region.id !== 'bgm-window') return;
      const dur = ws.getDuration();
      const maxStart = Math.max(0, dur - 0.5);
      const nextStart = Number(Math.max(0, Math.min(maxStart, region.start)).toFixed(2));
      latestCallbacks.current.onChangeBgmStart?.(nextStart);
    });

    return () => {
      ws.destroy();
      bgmWsRef.current = null;
      bgmRegionsRef.current = null;
    };
  }, [activeBgmPath]);

  // Draw/update the draggable emerald window showing [bgmStart .. bgmStart + targetDur]
  useEffect(() => {
    const regions = bgmRegionsRef.current;
    if (!regions || bgmDuration <= 0) return;
    bgmSyncingRef.current = true;
    regions.clearRegions();
    const clampedStart = Math.max(0, Math.min(safeBgmStart, Math.max(0, bgmDuration - 0.5)));
    const winLen = Math.min(targetDur, bgmDuration);
    const winEnd = Math.min(bgmDuration, clampedStart + winLen);
    regions.addRegion({
      id: 'bgm-window',
      start: clampedStart,
      end: Math.max(clampedStart + 0.4, winEnd),
      color: 'rgba(16, 185, 129, 0.32)',
      drag: true,
      resize: false,
    });
    bgmSyncingRef.current = false;
  }, [safeBgmStart, bgmDuration, targetDur, activeBgmPath]);

  // =========================================================================
  // 3. LIVE SYNCHRONIZED BGM AUDIO PLAYBACK (Play/Pause, Offset, Vol, FadeOut)
  // =========================================================================
  useEffect(() => {
    const aud = bgmAudioRef.current;
    if (!aud || !activeBgmPath) return;

    const fadeStart = Math.max(0, targetDur - safeFadeOut);
    let fadeGain = 1.0;
    if (safeFadeOut > 0 && currentTime > fadeStart) {
      fadeGain = Math.max(0, Math.min(1, (targetDur - currentTime) / safeFadeOut));
    }
    aud.volume = bgmMuted ? 0 : Math.max(0, Math.min(1, safeBgmVol * fadeGain * safeMasterVol));

    const dur = aud.duration && Number.isFinite(aud.duration) ? aud.duration : bgmDuration;
    const expectedBgmT = dur > 0 ? (safeBgmStart + currentTime) % dur : safeBgmStart + currentTime;

    // Update visual playhead on the BGM waveform
    if (bgmWsRef.current && dur > 0) {
      try {
        bgmWsRef.current.setTime(expectedBgmT);
      } catch {
        // ignore
      }
    }

    if (disabled || !isPlaying) {
      if (!aud.paused) aud.pause();
      if (Number.isFinite(expectedBgmT) && Math.abs(aud.currentTime - expectedBgmT) > 0.15) {
        try {
          aud.currentTime = expectedBgmT;
        } catch {
          // ignore
        }
      }
      return;
    }

    // Playing in Live Edit
    if (Number.isFinite(expectedBgmT) && Math.abs(aud.currentTime - expectedBgmT) > 0.3) {
      try {
        aud.currentTime = expectedBgmT;
      } catch {
        // ignore
      }
    }
    if (aud.paused) {
      aud.play().catch(() => {});
    }
  }, [activeBgmPath, isPlaying, disabled, currentTime, safeBgmStart, safeBgmVol, bgmMuted, safeFadeOut, targetDur, bgmDuration, safeMasterVol]);

  // Snap BGM audio immediately whenever user drags/nudges bgmStart
  useEffect(() => {
    const aud = bgmAudioRef.current;
    if (!aud || !activeBgmPath) return;
    const dur = aud.duration && Number.isFinite(aud.duration) ? aud.duration : bgmDuration;
    const expectedBgmT = dur > 0 ? (safeBgmStart + currentTime) % dur : safeBgmStart + currentTime;
    try {
      aud.currentTime = expectedBgmT;
    } catch {
      // ignore
    }
  }, [safeBgmStart, activeBgmPath]);

  // =========================================================================
  // 4. LIVE SYNCHRONIZED SFX CUE PLAYBACK (Preview SFX right in Live Edit!)
  // =========================================================================
  useEffect(() => {
    const cues = Array.isArray(sfxCues) ? sfxCues : [];
    const catalog = Array.isArray(sfxList) ? sfxList : [];

    if (disabled || !isPlaying || cues.length === 0 || catalog.length === 0) {
      if (sfxActiveAudiosRef.current.length > 0) {
        sfxActiveAudiosRef.current.forEach((a) => {
          try {
            a.pause();
            a.currentTime = 0;
          } catch {
            // ignore
          }
        });
        sfxActiveAudiosRef.current = [];
      }
      sfxFiredRef.current.clear();
      sfxWasPlayingRef.current = false;
      sfxPrevTimeRef.current = currentTime;
      return;
    }

    const justStarted = !sfxWasPlayingRef.current;
    const jumpedBack = currentTime + 0.12 < sfxPrevTimeRef.current;
    if (justStarted || jumpedBack) {
      sfxFiredRef.current.clear();
    }

    const prevT = justStarted ? currentTime - 0.06 : jumpedBack ? currentTime - 0.06 : sfxPrevTimeRef.current;
    const delta = currentTime - prevT;

    // Only trigger cues during continuous forward playback (ignore big manual timeline jumps)
    if (delta >= -0.02 && delta <= 0.75) {
      cues.forEach((cue, idx) => {
        if (!cue?.name) return;
        const cueT = Math.max(0, Number(cue.time || 0));
        const key = `${idx}:${cueT.toFixed(2)}:${cue.name}`;
        if (sfxFiredRef.current.has(key)) return;
        if (cueT >= prevT - 0.01 && cueT <= currentTime + 0.04) {
          const found = catalog.find((s) => s.name === cue.name);
          if (!found?.path) return;
          sfxFiredRef.current.add(key);
          try {
            const aud = new Audio(mediaUrl(found.path));
            const baseVol = Math.max(0.05, Math.min(1, Number(cue.vol ?? 0.55)));
            aud.__baseVol = baseVol;
            aud.volume = Math.max(0, Math.min(1, baseVol * safeMasterVol));
            sfxActiveAudiosRef.current.push(aud);
            aud.addEventListener('ended', () => {
              sfxActiveAudiosRef.current = sfxActiveAudiosRef.current.filter((x) => x !== aud);
            });
            aud.play().catch(() => {});
          } catch {
            // ignore
          }
        }
      });
    }

    sfxWasPlayingRef.current = true;
    sfxPrevTimeRef.current = currentTime;
  }, [isPlaying, disabled, currentTime, sfxCues, sfxList]);

  const waveDur = voDuration > 0 ? voDuration : Math.max(1, Number(duration || 20));
  const safeSfxCues = Array.isArray(sfxCues) ? sfxCues : [];

  const previewSfxOnce = (cue) => {
    const catalog = Array.isArray(sfxList) ? sfxList : [];
    const found = catalog.find((s) => s.name === cue?.name);
    if (!found?.path) return;
    try {
      const aud = new Audio(mediaUrl(found.path));
      aud.volume = Math.max(0.1, Math.min(1, Number(cue?.vol ?? 0.6)));
      aud.play().catch(() => {});
    } catch {
      // ignore
    }
  };

  const handleSfxPointerDown = (e, idx, cue) => {
    e.preventDefault();
    e.stopPropagation();
    const trackEl = sfxTrackRef.current;
    if (!trackEl) return;
    const rect = trackEl.getBoundingClientRect();
    const startX = e.clientX;
    let moved = false;
    let latestT = Math.max(0, Math.min(waveDur, Number(cue.time || 0)));

    setDraggingSfx({ idx, time: latestT });

    const onMove = (ev) => {
      if (Math.abs(ev.clientX - startX) > 3) moved = true;
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
      latestT = Number((ratio * waveDur).toFixed(2));
      setDraggingSfx({ idx, time: latestT });
      // Live scrub VO waveform & caption preview to the exact dragged timestamp
      if (wsRef.current && voDuration > 0) {
        try {
          wsRef.current.setTime(Math.max(0, Math.min(latestT, voDuration)));
        } catch {
          // ignore
        }
      }
      latestCallbacks.current.onTimeUpdate?.(latestT);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDraggingSfx(null);
      if (moved) {
        latestCallbacks.current.onUpdateSfxTime?.(idx, latestT);
      } else {
        if (wsRef.current && voDuration > 0) {
          try {
            wsRef.current.setTime(Math.max(0, Math.min(latestT, voDuration)));
          } catch {
            // ignore
          }
        }
        latestCallbacks.current.onTimeUpdate?.(latestT);
      }
      previewSfxOnce(cue);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const nudgeBgmStart = (delta) => {
    const maxStart = bgmDuration > 0 ? Math.max(0, bgmDuration - 0.5) : 300;
    const next = Number(Math.max(0, Math.min(maxStart, safeBgmStart + delta)).toFixed(2));
    onChangeBgmStart?.(next);
  };

  const bgmFileName = activeBgmPath ? activeBgmPath.split(/[\\/]/).pop() : '';

  return (
    <div className="px-3 py-2 bg-[#0b101b] shrink-0 space-y-1.5">
      {/* Hidden synced BGM player for Live Edit */}
      {activeBgmPath && (
        <audio
          ref={bgmAudioRef}
          key={activeBgmPath}
          src={mediaUrl(activeBgmPath)}
          loop
          preload="auto"
          onLoadedMetadata={(e) => {
            if (!bgmDuration && e.currentTarget.duration) {
              setBgmDuration(e.currentTarget.duration);
            }
          }}
        />
      )}

      {/* Track 1: VO Waveform (Ultra-Compact) */}
      <div>
        <div className="flex items-center justify-between mb-0.5 leading-none">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <Volume2 className="w-3 h-3 text-sky-400" />
            <span>VO</span>
            {Array.isArray(sfxCues) && sfxCues.length > 0 && (
              <span
                className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/35 normal-case font-bold text-[9px]"
                title="SFX Mikro aktif & terdengar otomatis saat Live Preview diputar"
              >
                SFX Live: {sfxCues.length}
              </span>
            )}
            {replaces?.length > 0 && (
              <span className="text-amber-400/90 normal-case font-normal">
                (Drag/resize blok Replace)
              </span>
            )}
          </div>
          <button
            onClick={() => onAddReplaceAtPlayhead?.(currentTime)}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 transition cursor-pointer"
          >
            <Scissors className="w-2.5 h-2.5" /> {isDailyPsych ? '+ Replace' : '+ B-Roll'} {currentTime.toFixed(1)}s
          </button>
        </div>

        {audioPath ? (
          <div className="w-full rounded bg-[#0d1422] border border-slate-800/90 px-1 py-0.5">
            {/* Draggable SFX Marker Rail (aligned 1:1 with VO waveform width) */}
            {safeSfxCues.length > 0 && (
              <div
                ref={sfxTrackRef}
                className="relative h-5 mb-0.5 border-b border-slate-800/70 select-none"
                title="Drag pin ungu kiri/kanan untuk menggeser posisi SFX tepat di atas gelombang VO (klik untuk dengar & lompat)"
              >
                {safeSfxCues.map((cue, idx) => {
                  const isDragging = draggingSfx?.idx === idx;
                  const cueTime = isDragging ? draggingSfx.time : Math.max(0, Number(cue.time || 0));
                  const pct = Math.max(0, Math.min(100, (cueTime / waveDur) * 100));
                  const shift = pct < 9 ? '0%' : pct > 91 ? '-100%' : '-50%';
                  const shortName = String(cue.name || 'sfx').replace(/-(short|soft|fast|success|warn)$/i, '');
                  return (
                    <button
                      key={`${idx}-${cue.name}`}
                      type="button"
                      onPointerDown={(e) => handleSfxPointerDown(e, idx, cue)}
                      style={{
                        left: `${pct}%`,
                        transform: `translateX(${shift})`,
                      }}
                      className={`absolute top-0 h-4.5 px-1.5 rounded-full text-[9px] font-bold flex items-center gap-1 whitespace-nowrap cursor-ew-resize transition-colors border shadow-sm ${
                        isDragging
                          ? 'z-30 bg-amber-400 text-slate-950 border-amber-200 ring-2 ring-amber-400/50'
                          : 'z-20 bg-violet-600/85 hover:bg-violet-500 text-white border-violet-300/60'
                      }`}
                      title={`${cue.name} @ ${cueTime.toFixed(2)}s — Drag kiri/kanan untuk geser, klik untuk tes bunyi`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-white/90 shrink-0" />
                      <span>{shortName}</span>
                      <span className={`font-mono-num text-[8px] ${isDragging ? 'text-slate-900' : 'text-violet-100/90'}`}>
                        {cueTime.toFixed(1)}s
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* VO WaveSurfer + Vertical SFX Alignment Lines */}
            <div className="relative">
              <div ref={containerRef} className="w-full" />
              {safeSfxCues.length > 0 && (
                <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                  {safeSfxCues.map((cue, idx) => {
                    const isDragging = draggingSfx?.idx === idx;
                    const cueTime = isDragging ? draggingSfx.time : Math.max(0, Number(cue.time || 0));
                    const pct = Math.max(0, Math.min(100, (cueTime / waveDur) * 100));
                    return (
                      <div
                        key={`line-${idx}`}
                        style={{ left: `${pct}%` }}
                        className={`absolute top-0 bottom-0 ${
                          isDragging
                            ? 'w-0.5 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                            : 'w-[1.5px] bg-violet-400/80'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 h-7 px-2 rounded bg-[#0d1422] border border-slate-800/90">
            <input
              type="range"
              min={0}
              max={Math.max(1, duration || 23)}
              step={0.05}
              value={currentTime}
              onChange={(e) => onTimeUpdate?.(Number(e.target.value))}
              className="flex-1 accent-sky-400"
            />
            <span className="text-[10px] text-slate-500 whitespace-nowrap">
              Upload VO untuk waveform
            </span>
          </div>
        )}
      </div>

      {/* Track 2: Live BGM Waveform (Ultra-Compact) */}
      {activeBgmPath && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-0.5 leading-none">
            <div className="flex items-center gap-1.5 min-w-0">
              <Music2 className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300 shrink-0">
                BGM
              </span>
              <span className="text-[10px] text-slate-400 truncate max-w-36" title={bgmFileName}>
                {bgmFileName}
              </span>
              <span className="text-[10px] text-slate-500 hidden xl:inline">
                (geser blok hijau / klik waveform)
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* BGM Start Offset Controls */}
              <div className="flex items-center gap-1 bg-[#111827] border border-slate-800 rounded px-1.5 py-0.5">
                <span className="text-[10px] text-slate-400">Mulai:</span>
                <button
                  onClick={() => nudgeBgmStart(-0.5)}
                  className="px-0.5 text-[10px] font-bold text-slate-300 hover:text-emerald-300 cursor-pointer"
                  title="Mundur 0.5 detik"
                >
                  -0.5s
                </button>
                <span className="font-mono-num text-[10px] font-bold text-emerald-300 min-w-8 text-center">
                  {safeBgmStart.toFixed(1)}s
                </span>
                <button
                  onClick={() => nudgeBgmStart(0.5)}
                  className="px-0.5 text-[10px] font-bold text-slate-300 hover:text-emerald-300 cursor-pointer"
                  title="Maju 0.5 detik"
                >
                  +0.5s
                </button>
                {safeBgmStart > 0 && (
                  <button
                    onClick={() => onChangeBgmStart?.(0)}
                    className="text-slate-400 hover:text-amber-300 cursor-pointer"
                    title="Reset ke 0.0s"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>

              {/* Live Volume BGM Control (0% - 100%) */}
              <div className="flex items-center gap-1 bg-[#111827] border border-slate-800 rounded px-1.5 py-0.5">
                <button
                  onClick={() => setBgmMuted((m) => !m)}
                  className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  title={bgmMuted ? 'Unmute preview BGM' : 'Mute preview BGM'}
                >
                  {bgmMuted || safeBgmVol === 0 ? (
                    <VolumeX className="w-3 h-3 text-rose-400" />
                  ) : (
                    <Volume2 className="w-3 h-3" />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={safeBgmVol}
                  onChange={(e) => {
                    if (bgmMuted) setBgmMuted(false);
                    onChangeBgmVol?.(Number(e.target.value));
                  }}
                  className="w-20 h-2 accent-emerald-400 cursor-pointer"
                  title="Atur Volume BGM (0% - 100%)"
                />
                <span className="font-mono-num text-[10px] font-bold text-emerald-300 w-7 text-right">
                  {Math.round(safeBgmVol * 100)}%
                </span>
              </div>
            </div>
          </div>

          <div
            ref={bgmContainerRef}
            className="w-full rounded bg-[#091513] border border-emerald-500/25 px-1 py-0.5 cursor-pointer"
          />
        </div>
      )}
    </div>
  );
}
