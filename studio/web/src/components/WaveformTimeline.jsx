import React, { useEffect, useRef } from 'react';
import WaveSurfer from 'wavesurfer.js';
import RegionsPlugin from 'wavesurfer.js/dist/plugins/regions.esm.js';
import { Scissors, Volume2 } from 'lucide-react';
import { mediaUrl } from '../api.js';

const REGION_COLORS = [
  'rgba(245, 158, 11, 0.28)',
  'rgba(56, 189, 248, 0.28)',
  'rgba(168, 85, 247, 0.28)',
  'rgba(34, 197, 94, 0.28)',
];

export default function WaveformTimeline({
  audioPath,
  replaces,
  isDailyPsych,
  currentTime,
  duration,
  isPlaying,
  disabled,
  onReadyDuration,
  onTimeUpdate,
  onFinish,
  onSeekExternalRef,
  onUpdateReplaceRange,
  onAddReplaceAtPlayhead,
}) {
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const regionsRef = useRef(null);
  const syncingRegionsRef = useRef(false);
  const latestCallbacks = useRef({ onReadyDuration, onTimeUpdate, onFinish, onUpdateReplaceRange });
  latestCallbacks.current = { onReadyDuration, onTimeUpdate, onFinish, onUpdateReplaceRange };

  // Initialize WaveSurfer when audioPath changes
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
      height: 62,
      waveColor: '#334155',
      progressColor: '#38bdf8',
      cursorColor: '#fde047',
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1.5,
      barRadius: 2,
      normalize: true,
      url: mediaUrl(audioPath),
      plugins: [regions],
    });

    wsRef.current = ws;
    regionsRef.current = regions;

    ws.on('ready', (dur) => {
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
  }, [audioPath]);

  // Sync play/pause to WaveSurfer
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

  // Sync Google Flow Replace regions onto the waveform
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

  return (
    <div className="px-3 py-2 border-t border-slate-800/80 bg-[#0b101b] shrink-0">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <Volume2 className="w-3.5 h-3.5 text-sky-400" />
          <span>Waveform VO &amp; Timeline</span>
          {replaces?.length > 0 && (
            <span className="text-amber-400/90 normal-case font-normal">
              (Drag / resize blok warna untuk atur waktu Replace Google Flow)
            </span>
          )}
        </div>
        {isDailyPsych && (
          <button
            onClick={() => onAddReplaceAtPlayhead?.(currentTime)}
            className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 transition"
          >
            <Scissors className="w-3 h-3" /> + Tandai Replace di {currentTime.toFixed(1)}s
          </button>
        )}
      </div>

      {audioPath ? (
        <div ref={containerRef} className="w-full rounded-lg bg-[#0d1422] border border-slate-800/90 px-1 py-1" />
      ) : (
        <div className="flex items-center gap-3 h-[68px] px-3 rounded-lg bg-[#0d1422] border border-slate-800/90">
          <input
            type="range"
            min={0}
            max={Math.max(1, duration || 23)}
            step={0.05}
            value={currentTime}
            onChange={(e) => onTimeUpdate?.(Number(e.target.value))}
            className="flex-1 accent-sky-400"
          />
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Upload Audio VO untuk waveform interaktif
          </span>
        </div>
      )}
    </div>
  );
}

