import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sliders,
  Volume2,
  VolumeX,
  RotateCcw,
  Save,
  Loader2,
  Music,
  Sparkles,
  Mic,
  Disc,
} from 'lucide-react';
import { api, mediaUrl } from '../api.js';

function dbToGain(db) {
  return Math.pow(10, Number(db || 0) / 20);
}

function computeBgmEnvelope(t, totalDur, baseDb, fadeIn, fadeOut, silenceDrops) {
  let mult = 1;
  for (const drop of silenceDrops || []) {
    const s = Number(drop.start);
    const e = Number(drop.end);
    const rDown = 0.35;
    const rUp = 0.45;
    const effDropDb = Math.max(baseDb - 8, Number(drop.db ?? (baseDb - 6)));
    const dropLin = Math.pow(10, (effDropDb - baseDb) / 20);
    const minG = Math.max(0.08, Math.min(1, dropLin));
    if (t >= s - rDown && t < s) {
      mult *= 1 - (1 - minG) * ((t - (s - rDown)) / rDown);
    } else if (t >= s && t <= e) {
      mult *= minG;
    } else if (t > e && t <= e + rUp) {
      mult *= minG + (1 - minG) * ((t - e) / rUp);
    }
  }
  if (fadeIn > 0.02 && t < fadeIn) {
    mult *= Math.sin((Math.max(0, t) / fadeIn) * (Math.PI / 2));
  }
  if (fadeOut > 0.02 && totalDur > 0 && t > totalDur - fadeOut) {
    const rem = Math.max(0, totalDur - t);
    mult *= Math.sin((rem / fadeOut) * (Math.PI / 2));
  }
  return Math.max(0, mult);
}

export default function ReelLiveAudioMixer({
  channel,
  activeSlug,
  timelineFile,
  videoRef,
  videoKey,
  onApplied,
  notify,
}) {
  const [enabled, setEnabled] = useState(false);
  const [loadingStems, setLoadingStems] = useState(false);
  const [stems, setStems] = useState(null);
  const [sfxLoadedCount, setSfxLoadedCount] = useState(0);

  // Live mixer controls
  const [bgmDb, setBgmDb] = useState(-14);
  const [bgmStart, setBgmStart] = useState(0);
  const [sfxOffsetDb, setSfxOffsetDb] = useState(0);
  const [vinylDb, setVinylDb] = useState(-41);

  const [muteVo, setMuteVo] = useState(false);
  const [muteBgm, setMuteBgm] = useState(false);
  const [muteSfx, setMuteSfx] = useState(false);
  const [muteVinyl, setMuteVinyl] = useState(false);

  const [applySfxToAll, setApplySfxToAll] = useState(false);
  const [saving, setSaving] = useState(false);

  // Web Audio refs
  const ctxRef = useRef(null);
  const voElRef = useRef(null);
  const bgmElRef = useRef(null);
  const vinylElRef = useRef(null);
  const voGainRef = useRef(null);
  const bgmGainRef = useRef(null);
  const vinylGainRef = useRef(null);
  const sfxMasterGainRef = useRef(null);
  const sfxBuffersRef = useRef(new Map());
  const activeSfxNodesRef = useRef([]);
  const rafRef = useRef(0);

  // Live parameter ref for rAF loop without re-binding events
  const paramsRef = useRef({
    bgmDb: -14,
    bgmStart: 0,
    sfxOffsetDb: 0,
    vinylDb: -41,
    muteVo: false,
    muteBgm: false,
    muteSfx: false,
    muteVinyl: false,
    stems: null,
  });

  useEffect(() => {
    paramsRef.current = {
      bgmDb,
      bgmStart,
      sfxOffsetDb,
      vinylDb,
      muteVo,
      muteBgm,
      muteSfx,
      muteVinyl,
      stems,
    };
    const ctx = ctxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (voGainRef.current) {
      voGainRef.current.gain.setTargetAtTime(muteVo ? 0 : 1, now, 0.015);
    }
    if (sfxMasterGainRef.current) {
      sfxMasterGainRef.current.gain.setTargetAtTime(
        muteSfx ? 0 : dbToGain(sfxOffsetDb),
        now,
        0.015
      );
    }
    if (vinylGainRef.current) {
      vinylGainRef.current.gain.setTargetAtTime(
        muteVinyl ? 0 : dbToGain(vinylDb),
        now,
        0.015
      );
    }
    if (bgmGainRef.current) {
      const vid = videoRef?.current;
      const t = vid ? vid.currentTime || 0 : 0;
      const dur = vid ? vid.duration || 0 : 0;
      const env = computeBgmEnvelope(
        t,
        dur,
        bgmDb,
        stems?.bgmFadeIn ?? 1.2,
        stems?.bgmFadeOut ?? 2.0,
        stems?.silenceDrops || []
      );
      bgmGainRef.current.gain.setTargetAtTime(
        muteBgm ? 0 : dbToGain(bgmDb) * env,
        now,
        0.015
      );
    }
  }, [bgmDb, bgmStart, sfxOffsetDb, vinylDb, muteVo, muteBgm, muteSfx, muteVinyl, stems, videoRef]);

  // Live seek BGM immediately when user adjusts bgmStart while playing
  useEffect(() => {
    if (!enabled) return;
    const bgmEl = bgmElRef.current;
    const vid = videoRef?.current;
    if (!bgmEl || !vid || !Number.isFinite(bgmEl.duration) || bgmEl.duration <= 0) return;
    const target = (Math.max(0, bgmStart) + (vid.currentTime || 0)) % bgmEl.duration;
    if (Math.abs((bgmEl.currentTime || 0) - target) > 0.25) {
      try {
        bgmEl.currentTime = target;
      } catch {
        // ignore
      }
    }
  }, [bgmStart, enabled, videoRef]);

  const stopAllSfxNodes = useCallback(() => {
    for (const node of activeSfxNodesRef.current) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // ignore
      }
    }
    activeSfxNodesRef.current = [];
  }, []);

  const teardownAudio = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    stopAllSfxNodes();
    for (const r of [voElRef, bgmElRef, vinylElRef]) {
      if (r.current) {
        try {
          r.current.pause();
          r.current.src = '';
        } catch {
          // ignore
        }
        r.current = null;
      }
    }
    if (ctxRef.current) {
      try {
        ctxRef.current.close();
      } catch {
        // ignore
      }
      ctxRef.current = null;
    }
    voGainRef.current = null;
    bgmGainRef.current = null;
    vinylGainRef.current = null;
    sfxMasterGainRef.current = null;
    sfxBuffersRef.current = new Map();
    if (videoRef?.current) {
      videoRef.current.muted = false;
    }
  }, [stopAllSfxNodes, videoRef]);

  // Turn off cleanly if chapter has no timelineFile (e.g. Master MP4 selected)
  useEffect(() => {
    if (!timelineFile && enabled) {
      setEnabled(false);
    }
  }, [timelineFile, enabled]);

  // Fetch stems metadata whenever chapter changes (so we can show current saved dB even when OFF!)
  useEffect(() => {
    let cancelled = false;
    if (!channel || !activeSlug || !timelineFile) {
      setStems(null);
      return;
    }
    api
      .getReelAudioStems(channel, activeSlug, timelineFile)
      .then((res) => {
        if (cancelled) return;
        setStems(res);
        setBgmDb(Number(res.bgmDb ?? -14));
        setBgmStart(Number(res.bgmStart ?? 0));
        setVinylDb(Number(res.vinylDb ?? -41));
        setSfxOffsetDb(0);
      })
      .catch(() => {
        if (!cancelled) setStems(null);
      });
    return () => {
      cancelled = true;
    };
  }, [channel, activeSlug, timelineFile]);

  const scheduleSfxFrom = useCallback(
    (vidTime) => {
      stopAllSfxNodes();
      const ctx = ctxRef.current;
      const masterGain = sfxMasterGainRef.current;
      const st = paramsRef.current.stems;
      if (!ctx || !masterGain || !st || !Array.isArray(st.sfx)) return;
      const now = ctx.currentTime;
      const nodes = [];
      for (const cue of st.sfx) {
        if (!cue.resolvedPath) continue;
        const buf = sfxBuffersRef.current.get(cue.resolvedPath);
        if (!buf) continue;
        const delta = Number(cue.time || 0) - vidTime;
        if (delta < -buf.duration) continue;

        const src = ctx.createBufferSource();
        src.buffer = buf;
        const cueGain = ctx.createGain();
        cueGain.gain.value = dbToGain(cue.db ?? -12);
        src.connect(cueGain);
        cueGain.connect(masterGain);

        try {
          if (delta >= 0) {
            src.start(now + delta, 0);
          } else {
            const offset = Math.max(0, -delta);
            if (offset < buf.duration - 0.02) {
              src.start(now, offset);
            } else {
              continue;
            }
          }
          nodes.push(src);
        } catch {
          // ignore
        }
      }
      activeSfxNodesRef.current = nodes;
    },
    [stopAllSfxNodes]
  );

  // Build Web Audio graph + bind to <video> when enabled & stems loaded
  useEffect(() => {
    if (!enabled || !stems || !timelineFile) {
      teardownAudio();
      return;
    }

    let cancelled = false;
    setLoadingStems(true);
    setSfxLoadedCount(0);

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    ctxRef.current = ctx;

    const makeMediaStem = (filePath, { loop = false } = {}) => {
      if (!filePath) return { el: null, gain: null };
      const el = new Audio(mediaUrl(filePath));
      el.crossOrigin = 'anonymous';
      el.preload = 'auto';
      el.loop = loop;
      const source = ctx.createMediaElementSource(el);
      const gain = ctx.createGain();
      source.connect(gain);
      gain.connect(ctx.destination);
      return { el, gain };
    };

    const vo = makeMediaStem(stems.voPath, { loop: false });
    const bgm = makeMediaStem(stems.bgmPath, { loop: true });
    const vinyl = makeMediaStem(stems.vinylPath, { loop: true });
    voElRef.current = vo.el;
    voGainRef.current = vo.gain;
    bgmElRef.current = bgm.el;
    bgmGainRef.current = bgm.gain;
    vinylElRef.current = vinyl.el;
    vinylGainRef.current = vinyl.gain;

    const sfxMaster = ctx.createGain();
    sfxMaster.gain.value = paramsRef.current.muteSfx ? 0 : dbToGain(paramsRef.current.sfxOffsetDb);
    sfxMaster.connect(ctx.destination);
    sfxMasterGainRef.current = sfxMaster;

    // Initial gains
    if (vo.gain) vo.gain.gain.value = paramsRef.current.muteVo ? 0 : 1;
    if (vinyl.gain) vinyl.gain.gain.value = paramsRef.current.muteVinyl ? 0 : dbToGain(paramsRef.current.vinylDb);
    if (bgm.gain) bgm.gain.gain.value = paramsRef.current.muteBgm ? 0 : dbToGain(paramsRef.current.bgmDb);

    // Pre-decode all unique SFX WAV buffers in parallel
    const uniqueSfxPaths = [...new Set((stems.sfx || []).map((c) => c.resolvedPath).filter(Boolean))];
    Promise.all(
      uniqueSfxPaths.map(async (p) => {
        try {
          const resp = await fetch(mediaUrl(p));
          if (!resp.ok) return;
          const arr = await resp.arrayBuffer();
          if (cancelled) return;
          const decoded = await ctx.decodeAudioData(arr);
          if (!cancelled) {
            sfxBuffersRef.current.set(p, decoded);
            setSfxLoadedCount(sfxBuffersRef.current.size);
          }
        } catch {
          // skip unreadable sfx
        }
      })
    ).finally(() => {
      if (!cancelled) {
        setLoadingStems(false);
        const vid = videoRef?.current;
        if (vid && !vid.paused) {
          scheduleSfxFrom(vid.currentTime || 0);
        }
      }
    });

    const syncAndPlay = async () => {
      const vid = videoRef?.current;
      if (!vid) return;
      vid.muted = true;
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // ignore
        }
      }
      const t = vid.currentTime || 0;
      const p = paramsRef.current;

      if (voElRef.current) {
        try {
          voElRef.current.currentTime = t;
          voElRef.current.playbackRate = vid.playbackRate || 1;
          await voElRef.current.play();
        } catch {
          // ignore
        }
      }
      if (bgmElRef.current) {
        try {
          const d = bgmElRef.current.duration;
          bgmElRef.current.currentTime = Number.isFinite(d) && d > 0 ? (p.bgmStart + t) % d : p.bgmStart + t;
          bgmElRef.current.playbackRate = vid.playbackRate || 1;
          await bgmElRef.current.play();
        } catch {
          // ignore
        }
      }
      if (vinylElRef.current) {
        try {
          const d = vinylElRef.current.duration;
          vinylElRef.current.currentTime = Number.isFinite(d) && d > 0 ? t % d : 0;
          await vinylElRef.current.play();
        } catch {
          // ignore
        }
      }
      scheduleSfxFrom(t);
    };

    const syncPause = () => {
      stopAllSfxNodes();
      voElRef.current?.pause();
      bgmElRef.current?.pause();
      vinylElRef.current?.pause();
    };

    const onSeeked = () => {
      const vid = videoRef?.current;
      if (!vid) return;
      if (!vid.paused) {
        syncAndPlay();
      } else {
        const t = vid.currentTime || 0;
        if (voElRef.current) {
          try { voElRef.current.currentTime = t; } catch { /* ignore */ }
        }
        if (bgmElRef.current && Number.isFinite(bgmElRef.current.duration) && bgmElRef.current.duration > 0) {
          try { bgmElRef.current.currentTime = (paramsRef.current.bgmStart + t) % bgmElRef.current.duration; } catch { /* ignore */ }
        }
      }
    };

    // rAF loop: keeps BGM envelope (silenceDrops + fades) smooth & eliminates drift
    const tick = () => {
      const vid = videoRef?.current;
      if (vid && !vid.paused && ctxRef.current) {
        const t = vid.currentTime || 0;
        const dur = vid.duration || 0;
        const p = paramsRef.current;

        if (bgmGainRef.current) {
          const env = computeBgmEnvelope(
            t,
            dur,
            p.bgmDb,
            p.stems?.bgmFadeIn ?? 1.2,
            p.stems?.bgmFadeOut ?? 2.0,
            p.stems?.silenceDrops || []
          );
          bgmGainRef.current.gain.setTargetAtTime(
            p.muteBgm ? 0 : dbToGain(p.bgmDb) * env,
            ctxRef.current.currentTime,
            0.02
          );
        }
        if (voElRef.current && Math.abs((voElRef.current.currentTime || 0) - t) > 0.14) {
          try { voElRef.current.currentTime = t; } catch { /* ignore */ }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    const vid = videoRef?.current;
    if (vid) {
      vid.muted = true;
      vid.addEventListener('play', syncAndPlay);
      vid.addEventListener('pause', syncPause);
      vid.addEventListener('ended', syncPause);
      vid.addEventListener('seeked', onSeeked);
      if (!vid.paused) {
        syncAndPlay();
      }
    }

    return () => {
      cancelled = true;
      if (vid) {
        vid.removeEventListener('play', syncAndPlay);
        vid.removeEventListener('pause', syncPause);
        vid.removeEventListener('ended', syncPause);
        vid.removeEventListener('seeked', onSeeked);
      }
      teardownAudio();
    };
  }, [enabled, stems, timelineFile, videoKey, videoRef, scheduleSfxFrom, stopAllSfxNodes, teardownAudio]);

  if (!timelineFile) return null;

  const isDirty =
    stems &&
    (Math.abs(bgmDb - Number(stems.bgmDb ?? -22)) >= 0.05 ||
      Math.abs(bgmStart - Number(stems.bgmStart ?? 0)) >= 0.05 ||
      Math.abs(vinylDb - Number(stems.vinylDb ?? -41)) >= 0.05 ||
      Math.abs(sfxOffsetDb) >= 0.05);

  const handleReset = () => {
    if (!stems) return;
    setBgmDb(Number(stems.bgmDb ?? -14));
    setBgmStart(Number(stems.bgmStart ?? 0));
    setVinylDb(Number(stems.vinylDb ?? -41));
    setSfxOffsetDb(0);
    setMuteVo(false);
    setMuteBgm(false);
    setMuteSfx(false);
    setMuteVinyl(false);
  };

  const handleApply = async () => {
    if (!channel || !activeSlug || !timelineFile) return;
    setSaving(true);
    try {
      const res = await api.applyReelAudioMix(channel, activeSlug, timelineFile, {
        bgmDb,
        bgmStart,
        vinylDb,
        sfxDbOffset: sfxOffsetDb,
        applySfxToAll,
      });
      notify?.(
        `Audio tersimpan & remux selesai (${res.remuxed?.length || 1} MP4 dalam ${res.elapsedSec}s)!`
      );
      // Reload saved stems cleanly & reset offset back to 0
      const fresh = await api.getReelAudioStems(channel, activeSlug, timelineFile);
      setStems(fresh);
      setBgmDb(Number(fresh.bgmDb));
      setBgmStart(Number(fresh.bgmStart));
      setVinylDb(Number(fresh.vinylDb));
      setSfxOffsetDb(0);
      setApplySfxToAll(false);
      onApplied?.(res);
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="shrink-0 border-t border-slate-800/90 bg-[#0b1120] px-4 py-2.5">
      {/* Top Row: Toggle + Status + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
              enabled
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm shadow-emerald-500/30'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title="Aktifkan Live Stem Mixer agar bisa geser volume BGM & SFX secara real-time saat video diputar"
          >
            <Sliders className="w-3.5 h-3.5" />
            Live Audio Mixer: {enabled ? 'ON' : 'OFF'}
          </button>

          {enabled ? (
            <span className="text-[10px] font-mono-num text-emerald-300/90 flex items-center gap-1.5">
              {loadingStems ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" /> Memuat stem audio...
                </>
              ) : (
                <>
                  ● Real-Time ({stems?.bgmName || 'no BGM'} • {sfxLoadedCount} SFX siap)
                </>
              )}
            </span>
          ) : (
            <span className="text-[10px] text-slate-400 truncate">
              Klik <strong className="text-slate-200">ON</strong> untuk atur volume BGM &amp; SFX secara live sambil memutar bab ini.
              {stems ? ` (Tersimpan: BGM ${stems.bgmDb} dB @ ${stems.bgmStart}s)` : ''}
            </span>
          )}
        </div>

        {enabled && (
          <div className="flex items-center gap-2">
            {Math.abs(sfxOffsetDb) >= 0.05 && (
              <label className="inline-flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={applySfxToAll}
                  onChange={(e) => setApplySfxToAll(e.target.checked)}
                  className="accent-amber-400"
                />
                Samakan offset SFX ke semua bab
              </label>
            )}
            <button
              type="button"
              onClick={handleReset}
              disabled={!isDirty || saving}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[10px] font-bold disabled:opacity-40 cursor-pointer"
              title="Kembalikan slider ke nilai tersimpan di timeline JSON"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={saving || !isDirty}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] shadow transition disabled:opacity-40 cursor-pointer"
              title="Simpan ke timeline JSON & remux ulang MP4 dengan --audio-only (~10 detik, tanpa re-encode video)"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Meremux MP4...
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" /> Simpan &amp; Remux MP4 (~10 dtk)
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Live Sliders Grid (shown when ON) */}
      {enabled && (
        <div className="mt-2.5 grid grid-cols-1 md:grid-cols-4 gap-2.5">
          {/* 1. BGM Gain + Offset */}
          <div className="md:col-span-2 rounded-lg bg-[#080d18] border border-slate-800/90 px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300 min-w-0">
                <Music className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">BGM ({stems?.bgmName || '—'})</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono-num text-[11px] font-extrabold text-white w-14 text-right">
                  {bgmDb > 0 ? `+${bgmDb.toFixed(1)}` : bgmDb.toFixed(1)} dB
                </span>
                <button
                  type="button"
                  onClick={() => setMuteBgm((m) => !m)}
                  className={`p-1 rounded border text-[10px] cursor-pointer ${
                    muteBgm
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                  title={muteBgm ? 'Unmute BGM' : 'Mute BGM'}
                >
                  {muteBgm ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <input
                type="range"
                min={-30}
                max={0}
                step={0.5}
                value={bgmDb}
                onChange={(e) => setBgmDb(Number(e.target.value))}
                className="flex-1 accent-sky-400 cursor-pointer"
              />
              <div className="flex items-center gap-1 shrink-0 text-[10px] text-slate-400">
                <span>Start:</span>
                <input
                  type="number"
                  min={0}
                  max={600}
                  step={5}
                  value={bgmStart}
                  onChange={(e) => setBgmStart(Math.max(0, Number(e.target.value) || 0))}
                  className="w-14 rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[11px] font-mono-num text-white text-right focus:outline-none focus:border-sky-500"
                  title="Geser detik mulai lagu BGM (mis. 35s / 75s / 115s untuk melewati intro sunyi)"
                />
                <span>s</span>
              </div>
            </div>
          </div>

          {/* 2. SFX Master Offset */}
          <div className="rounded-lg bg-[#080d18] border border-slate-800/90 px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>SFX ({stems?.sfx?.length || 0})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono-num text-[11px] font-extrabold text-white">
                  {sfxOffsetDb >= 0 ? `+${sfxOffsetDb.toFixed(1)}` : sfxOffsetDb.toFixed(1)} dB
                </span>
                <button
                  type="button"
                  onClick={() => setMuteSfx((m) => !m)}
                  className={`p-1 rounded border text-[10px] cursor-pointer ${
                    muteSfx
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                  title={muteSfx ? 'Unmute SFX' : 'Mute SFX'}
                >
                  {muteSfx ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                </button>
              </div>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={sfxOffsetDb}
              onChange={(e) => setSfxOffsetDb(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          {/* 3. VO Mute + Vinyl Bed */}
          <div className="rounded-lg bg-[#080d18] border border-slate-800/90 px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => setMuteVo((m) => !m)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                  muteVo
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                }`}
                title="Mute VO sementara jika ingin fokus mengecek BGM & SFX saja"
              >
                <Mic className="w-3 h-3" /> VO {muteVo ? 'MUTED' : 'ON'}
              </button>
              <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono-num">
                <Disc className="w-3 h-3 text-slate-500" />
                <span>{vinylDb} dB</span>
                <button
                  type="button"
                  onClick={() => setMuteVinyl((m) => !m)}
                  className={`p-0.5 rounded border cursor-pointer ${
                    muteVinyl
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                  title={muteVinyl ? 'Unmute Vinyl Bed' : 'Mute Vinyl Bed'}
                >
                  {muteVinyl ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                </button>
              </div>
            </div>
            <input
              type="range"
              min={-50}
              max={-28}
              step={1}
              value={vinylDb}
              onChange={(e) => setVinylDb(Number(e.target.value))}
              className="w-full accent-slate-400 cursor-pointer"
              title="Volume Vinyl Room Tone Bed (default -41 dB)"
            />
          </div>
        </div>
      )}
    </div>
  );
}
