import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Film,
  X,
  FolderOpen,
  Trash2,
  Check,
  Loader2,
  ChevronRight,
  Play,
  Sparkles,
  AlertTriangle,
  Copy,
  ChevronDown,
  ChevronUp,
  Upload,
} from 'lucide-react';
import { api } from '../api.js';

const SOURCE_BADGE = {
  pexels: 'bg-emerald-600/90 text-white',
  pixabay: 'bg-blue-600/90 text-white',
  coverr: 'bg-fuchsia-600/90 text-white',
  wikimedia: 'bg-amber-600/95 text-slate-950',
  archive: 'bg-orange-600/90 text-white',
};

const SOURCE_LABEL = {
  pexels: 'PEXELS',
  pixabay: 'PIXABAY',
  coverr: 'COVERR',
  wikimedia: 'WIKI',
  archive: 'ARCHIVE',
};

function hasClipForShot(clips, shotNum) {
  const n = Number(shotNum);
  const pad = String(n).padStart(2, '0');
  const re = new RegExp(`^(shot|beat)0?${n}_|^shot${pad}_`, 'i');
  return (clips || []).some((c) => {
    if (re.test(c.name)) return true;
    const fm = c.name.match(/^flow_s0?(\d+)(?:-0?(\d+))?_/i);
    if (fm) {
      const a = Number(fm[1]);
      const b = fm[2] ? Number(fm[2]) : a;
      if (n >= a && n <= b) return true;
    }
    return false;
  });
}

function buildFallbackFlowPrompt(shotObj, partnerObj, pairLabel) {
  const phrase = [shotObj?.scriptPhrase, partnerObj?.scriptPhrase].filter(Boolean).join(' ').trim();
  const topic = shotObj?.label || pairLabel || 'psychology scene';
  return `6-second continuous single-take vertical 9:16 cinematic video. Moody dark atmospheric visual illustrating ${topic}${
    phrase ? ` ("${phrase}")` : ''
  }. 0-2s: calm establishing close-up in dim dramatic lighting with subtle camera push-in. 2-4s: clear focal action or visual shift revealing the psychological moment with crisp contrast. 4-6s: steady cinematic hold with subtle atmospheric motion and smooth lighting continuity. Shallow depth of field, realistic film grain, single continuous shot, no scene cuts, consistent subject and lighting throughout the full 6 seconds, no text, no watermark.`;
}

export default function StockPickerModal({
  open,
  channel,
  slug,
  episodeTitle,
  onClose,
  onOpenFolder,
  onNotify,
}) {
  const [mode, setMode] = useState('search'); // 'curated' | 'search'
  const [curated, setCurated] = useState(null);
  const [curatedShotIdx, setCuratedShotIdx] = useState(0);
  const [showFlowPrompt, setShowFlowPrompt] = useState(false);
  const [copiedFlow, setCopiedFlow] = useState(false);
  const [uploadingFlow, setUploadingFlow] = useState(false);
  const flowFileRef = useRef(null);

  const [query, setQuery] = useState('');
  const [source, setSource] = useState('core');
  const [orientation, setOrientation] = useState('portrait');
  const [page, setPage] = useState(1);
  const [presets, setPresets] = useState([]);
  const [activeShot, setActiveShot] = useState(1);
  const [activePresetIdx, setActivePresetIdx] = useState(-1);
  const [clipsDir, setClipsDir] = useState('');
  const [clips, setClips] = useState([]);
  const [keysStatus, setKeysStatus] = useState({
    pexels: false,
    pixabay: false,
    coverr: false,
    wikimedia: true,
    archive: true,
  });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  // Parallel non-blocking download trackers
  const [downloadingKeys, setDownloadingKeys] = useState({});
  const [downloadingShots, setDownloadingShots] = useState({});
  const [bulkDownloading, setBulkDownloading] = useState(false);
  const [savedKeys, setSavedKeys] = useState({});
  const [playingId, setPlayingId] = useState('');

  const runSearch = useCallback(
    async (qText, opts = {}) => {
      const cleanQ = String(qText || '').trim();
      if (!cleanQ) return;
      const src = opts.source ?? source;
      const ori = opts.orientation ?? orientation;
      const pg = opts.page ?? 1;
      setLoading(true);
      setPlayingId('');
      try {
        const res = await api.searchStock({ q: cleanQ, source: src, orientation: ori, page: pg });
        setItems(res.items || []);
        setPage(pg);
        if (res.keys) setKeysStatus(res.keys);
      } catch (err) {
        onNotify?.(err.message, 'err');
      } finally {
        setLoading(false);
      }
    },
    [source, orientation, onNotify]
  );

  // Load episode curated picks, presets & saved clips when opened
  useEffect(() => {
    if (!open || !channel || !slug) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getEpisodeStock(channel, slug);
        if (cancelled) return;
        setClipsDir(data.clipsDir || '');
        setClips(data.clips || []);
        setPresets(data.presets || []);
        setCurated(data.curated || null);
        if (data.keys) setKeysStatus(data.keys);
        setSavedKeys({});
        setDownloadingKeys({});
        setDownloadingShots({});
        setPlayingId('');
        setShowFlowPrompt(false);
        setCopiedFlow(false);

        const hasCuratedShots = Boolean(data.curated?.beats?.length);
        if (hasCuratedShots) {
          setMode('curated');
          setCuratedShotIdx(0);
          const firstShot = data.curated.beats[0];
          setActiveShot(firstShot.shot || firstShot.beat || 1);
        } else {
          setMode('search');
        }

        if (data.presets?.length) {
          const first = data.presets[0];
          setActivePresetIdx(0);
          if (!hasCuratedShots) {
            setActiveShot(first.shot || first.beat || 1);
            setQuery(first.query || '');
            runSearch(first.query || '', { page: 1 });
          } else {
            setQuery(first.query || '');
          }
        } else {
          setActivePresetIdx(-1);
          setItems([]);
        }
      } catch (err) {
        if (!cancelled) onNotify?.(err.message, 'err');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, channel, slug]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const curatedShots = curated?.beats || [];
  const hasCurated = curatedShots.length > 0;
  const currentCuratedShot = hasCurated ? curatedShots[curatedShotIdx] || curatedShots[0] : null;

  // Group shots cleanly into visual pairs: [S1, S2], [S3, S4], ...
  const shotPairs = useMemo(() => {
    const pairs = [];
    for (let i = 0; i < curatedShots.length; i += 2) {
      pairs.push(curatedShots.slice(i, i + 2).map((s, offset) => ({ shotObj: s, idx: i + offset })));
    }
    return pairs;
  }, [curatedShots]);

  // Resolve active shot's pair & Flow prompt (guaranteed available on EVERY shot!)
  const activeFlowMeta = useMemo(() => {
    if (!currentCuratedShot) return null;
    const pairStartIdx = Math.floor(curatedShotIdx / 2) * 2;
    const first = curatedShots[pairStartIdx];
    const second = curatedShots[pairStartIdx + 1];
    const s1Num = first?.shot || first?.beat || pairStartIdx + 1;
    const s2Num = second ? second.shot || second.beat || pairStartIdx + 2 : null;
    const pairLabel = currentCuratedShot.flowPair || (s2Num ? `S${s1Num}+S${s2Num}` : `S${s1Num}`);
    const promptText =
      currentCuratedShot.flowPrompt ||
      first?.flowPrompt ||
      second?.flowPrompt ||
      buildFallbackFlowPrompt(first || currentCuratedShot, second, pairLabel);
    const isRecommended =
      currentCuratedShot.recommendation === 'flow-recommended' ||
      first?.recommendation === 'flow-recommended';
    return { pairLabel, promptText, isRecommended, s1Num, s2Num };
  }, [currentCuratedShot, curatedShotIdx, curatedShots]);

  if (!open) return null;

  const displayedItems = mode === 'curated' ? currentCuratedShot?.items || [] : items;
  const currentShotNum =
    mode === 'curated'
      ? currentCuratedShot?.shot || currentCuratedShot?.beat || curatedShotIdx + 1
      : activeShot;
  const maxShotChoices = Math.max(
    8,
    curatedShots.length,
    presets.reduce((m, p) => Math.max(m, Number(p.shot || p.beat || 0)), 0)
  );

  // Count how many curated shots do not yet have a clip in clips/
  const missingTopPicks = curatedShots.filter((s, idx) => {
    const sNum = s.shot || s.beat || idx + 1;
    return s.items?.[0] && !hasClipForShot(clips, sNum);
  });

  const handleSwitchMode = (nextMode) => {
    setMode(nextMode);
    setPlayingId('');
    if (nextMode === 'search' && items.length === 0 && query.trim()) {
      runSearch(query, { page: 1 });
    }
  };

  const handleSelectPreset = (p, idx) => {
    setActivePresetIdx(idx);
    setActiveShot(p.shot || p.beat || idx + 1);
    setQuery(p.query || '');
    runSearch(p.query || '', { page: 1 });
  };

  // Non-blocking parallel download per card
  const handleDownload = async (item, shotNum) => {
    const key = `${item.source}_${item.id}_s${shotNum}`;
    if (downloadingKeys[key]) return;
    setDownloadingKeys((prev) => ({ ...prev, [key]: true }));
    setDownloadingShots((prev) => ({ ...prev, [shotNum]: (prev[shotNum] || 0) + 1 }));
    try {
      const res = await api.downloadStockClip(channel, slug, {
        shot: shotNum,
        beat: shotNum,
        source: item.source,
        id: item.id,
        url: item.downloadUrl,
      });
      setClips(res.clips || []);
      setSavedKeys((prev) => ({ ...prev, [key]: true }));
      onNotify?.(
        res.converted
          ? `Tersimpan & dikonversi ke MP4: ${res.filename}`
          : `Tersimpan: ${res.filename}`
      );
    } catch (err) {
      onNotify?.(err.message, 'err');
    } finally {
      setDownloadingKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setDownloadingShots((prev) => {
        const nextCount = Math.max(0, (prev[shotNum] || 1) - 1);
        const next = { ...prev };
        if (nextCount === 0) delete next[shotNum];
        else next[shotNum] = nextCount;
        return next;
      });
    }
  };

  const handleDeleteClip = async (name) => {
    try {
      const res = await api.deleteStockClip(channel, slug, name);
      setClips(res.clips || []);
      onNotify?.(`Klip dihapus: ${name}`);
    } catch (err) {
      onNotify?.(err.message, 'err');
    }
  };

  // Parallel batch download (concurrency 4) with Smart Skip for shots already in clips/
  const handleDownloadTopPicks = async () => {
    if (!curatedShots.length || bulkDownloading) return;
    const targets =
      missingTopPicks.length > 0
        ? missingTopPicks
        : curatedShots.filter((s) => Boolean(s.items?.[0]));
    if (targets.length === 0) return;

    setBulkDownloading(true);
    let completed = 0;
    const queue = targets.map((s) => {
      const shotNum = s.shot || s.beat || 1;
      return { shotNum, item: s.items[0] };
    });

    const CONCURRENCY = 4;
    const worker = async () => {
      while (queue.length > 0) {
        const next = queue.shift();
        if (!next) break;
        await handleDownload(next.item, next.shotNum);
        completed++;
      }
    };

    try {
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker()));
      onNotify?.(`Selesai unduh paralel ${completed} klip #1 AI ke clips/!`);
    } finally {
      setBulkDownloading(false);
    }
  };

  const handleCopyFlowPrompt = async (promptText, pairLabel) => {
    if (!promptText) return;
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedFlow(true);
      onNotify?.(`Prompt Google Flow 6 dtk (${pairLabel}) disalin!`);
      setTimeout(() => setCopiedFlow(false), 2000);
    } catch {
      onNotify?.('Gagal copy otomatis — klik "Prompt" untuk salin manual.', 'err');
    }
  };

  const handleUploadFlowFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeFlowMeta) return;
    setUploadingFlow(true);
    try {
      const res = await api.uploadFlowClip(
        channel,
        slug,
        activeFlowMeta.s1Num,
        activeFlowMeta.s2Num,
        file
      );
      setClips(res.clips || []);
      onNotify?.(`Flow ${activeFlowMeta.pairLabel} tersimpan otomatis: ${res.filename}`);
    } catch (err) {
      onNotify?.(err.message, 'err');
    } finally {
      setUploadingFlow(false);
    }
  };

  const activeDownloadCount = Object.keys(downloadingKeys).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 md:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-7xl h-[92vh] flex flex-col rounded-2xl border border-slate-700/80 bg-[#0b101b] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0d1220] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-violet-500/20 border border-violet-500/40 flex items-center justify-center text-violet-300 shrink-0">
              <Film className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-100 truncate">
                Stock Picker 9:16 — {episodeTitle || slug}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                <span className={keysStatus.pexels ? 'text-emerald-400' : 'text-slate-500'}>
                  Pexels {keysStatus.pexels ? '✓' : '×'}
                </span>
                <span>•</span>
                <span className={keysStatus.pixabay ? 'text-sky-400' : 'text-slate-500'}>
                  Pixabay {keysStatus.pixabay ? '✓' : '×'}
                </span>
                <span>•</span>
                <span className={keysStatus.coverr ? 'text-fuchsia-400' : 'text-slate-500'}>
                  Coverr {keysStatus.coverr ? '✓' : '×'}
                </span>
                <span>•</span>
                <span className="text-amber-300">Wikimedia ✓</span>
                <span>•</span>
                <span className="text-orange-300">Archive ✓</span>
                {activeDownloadCount > 0 && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                      <Loader2 className="w-3 h-3 animate-spin" /> Mengunduh {activeDownloadCount} klip...
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Mode Tabs + Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg bg-[#080c15] border border-slate-800 p-0.5">
              <button
                onClick={() => handleSwitchMode('curated')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                  mode === 'curated'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Kurasi AI {hasCurated ? `(${curatedShots.length} Shot)` : ''}
              </button>
              <button
                onClick={() => handleSwitchMode('search')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                  mode === 'search'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                Cari Manual (5 Sumber)
              </button>
            </div>
            {clipsDir && (
              <button
                onClick={() => onOpenFolder?.(clipsDir)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-bold border border-slate-700 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" /> clips/
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Tutup (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-header: Curated Shot Pairs OR Manual Search Controls */}
        {mode === 'curated' ? (
          <div className="px-4 py-2.5 border-b border-slate-800/90 bg-[#0a0f1c] space-y-2 shrink-0">
            {hasCurated ? (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  {/* Grouped Shot Pairs: [S1 · S2] [S3 · S4] [S5 · S6] [S7 · S8] */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {shotPairs.map((pair, pIdx) => (
                      <div
                        key={pIdx}
                        className="inline-flex items-center gap-1 rounded-full bg-[#101726] border border-slate-800 px-1 py-0.5"
                      >
                        {pair.map(({ shotObj: s, idx }) => {
                          const sNum = s.shot || s.beat || idx + 1;
                          const isFlow = s.recommendation === 'flow-recommended';
                          const isDone = hasClipForShot(clips, sNum);
                          const isDl = Boolean(downloadingShots[sNum]);
                          return (
                            <button
                              key={`${sNum}-${idx}`}
                              onClick={() => {
                                setCuratedShotIdx(idx);
                                setActiveShot(sNum);
                                setPlayingId('');
                                setShowFlowPrompt(false);
                                setCopiedFlow(false);
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                                curatedShotIdx === idx
                                  ? 'bg-violet-600 text-white'
                                  : isFlow
                                  ? 'text-amber-200 hover:bg-amber-500/20'
                                  : 'text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              {isDl ? (
                                <Loader2 className="w-2.5 h-2.5 animate-spin text-amber-300" />
                              ) : isDone ? (
                                <Check className="w-2.5 h-2.5 text-emerald-400" />
                              ) : null}
                              <span>S{sNum}</span>
                              {s.targetDur ? (
                                <span className="text-[10px] opacity-75">{s.targetDur}s</span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={handleDownloadTopPicks}
                    disabled={bulkDownloading}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] disabled:opacity-50 cursor-pointer shrink-0"
                    title="Unduh paralel (4 sekaligus) klip #1 AI untuk shot yang belum ada di folder clips/"
                  >
                    {bulkDownloading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {bulkDownloading
                      ? 'Mengunduh Paralel...'
                      : missingTopPicks.length > 0 && missingTopPicks.length < curatedShots.length
                      ? `Ambil #1 AI (Sisa ${missingTopPicks.length} Shot)`
                      : `Ambil Semua #1 AI (S1–S${curatedShots.length})`}
                  </button>
                </div>

                {/* Active Shot Script Phrase + Note + Universal Pair Flow Prompt */}
                {currentCuratedShot && activeFlowMeta && (
                  <div
                    className={`rounded-lg border px-3 py-2 space-y-1.5 ${
                      activeFlowMeta.isRecommended
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-100'
                        : 'bg-violet-500/10 border-violet-500/30 text-violet-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold">
                          {activeFlowMeta.isRecommended ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                          )}
                          <span>{currentCuratedShot.label || `Shot ${currentShotNum}`}</span>
                          {currentCuratedShot.scriptPhrase && (
                            <span className="font-normal text-slate-200 italic truncate">
                              — &ldquo;{currentCuratedShot.scriptPhrase}&rdquo;
                            </span>
                          )}
                        </div>
                        {currentCuratedShot.note && (
                          <div className="text-[11px] opacity-90">{currentCuratedShot.note}</div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        <input
                          ref={flowFileRef}
                          type="file"
                          accept="video/*"
                          onChange={handleUploadFlowFile}
                          className="hidden"
                        />
                        <button
                          onClick={() => flowFileRef.current?.click()}
                          disabled={uploadingFlow}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] disabled:opacity-50 cursor-pointer"
                          title={`Upload video MP4 hasil Google Flow langsung dengan tag otomatis ${activeFlowMeta.pairLabel} agar Auto-Sync urut & gabung otomatis`}
                        >
                          {uploadingFlow ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Upload className="w-3 h-3" />
                          )}
                          {uploadingFlow ? 'Uploading...' : `Upload Flow (${activeFlowMeta.pairLabel})`}
                        </button>
                        <button
                          onClick={() =>
                            handleCopyFlowPrompt(activeFlowMeta.promptText, activeFlowMeta.pairLabel)
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-extrabold text-[11px] cursor-pointer ${
                            activeFlowMeta.isRecommended
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-500/40'
                          }`}
                          title={`Copy prompt Google Flow 6 detik yang mencakup ${activeFlowMeta.pairLabel} (gunakan jika kurang cocok dengan stok)`}
                        >
                          {copiedFlow ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedFlow
                            ? 'Tersalin!'
                            : `Copy Prompt Flow (${activeFlowMeta.pairLabel} · 6 dtk)`}
                        </button>
                        <button
                          onClick={() => setShowFlowPrompt((v) => !v)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/70 hover:bg-slate-800 text-slate-200 border border-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          {showFlowPrompt ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                          Prompt
                        </button>
                      </div>
                    </div>

                    {showFlowPrompt && (
                      <div className="rounded bg-[#060912] border border-amber-500/30 p-2 text-[11px] font-mono-num text-amber-100/95 leading-relaxed select-all">
                        {activeFlowMeta.promptText}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="text-xs text-slate-400 py-1">
                Episode ini belum memiliki file <code className="text-amber-300">stock-curated.json</code>. Minta AI mengkurasi footage episode ini atau gunakan tab <strong>Cari Manual (5 Sumber)</strong>.
              </div>
            )}
          </div>
        ) : (
          <div className="px-4 py-2.5 border-b border-slate-800/90 bg-[#0a0f1c] space-y-2 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setActivePresetIdx(-1);
                runSearch(query, { page: 1 });
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  if (query.trim()) runSearch(query, { source: e.target.value, page: 1 });
                }}
                className="rounded-lg bg-[#111827] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="core">Pexels + Pixabay + Coverr (Cepat)</option>
                <option value="all">Semua 5 Sumber (+Wiki & Archive)</option>
                <option value="science">Sains & Arsip (Wikimedia + Archive)</option>
                <option value="coverr">Coverr saja (Sinematik)</option>
                <option value="pexels">Pexels saja</option>
                <option value="pixabay">Pixabay saja</option>
                <option value="wikimedia">Wikimedia Commons saja</option>
                <option value="archive">Internet Archive saja</option>
              </select>
              <select
                value={orientation}
                onChange={(e) => {
                  setOrientation(e.target.value);
                  if (query.trim()) runSearch(query, { orientation: e.target.value, page: 1 });
                }}
                className="rounded-lg bg-[#111827] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="portrait">Prioritas Vertikal 9:16</option>
                <option value="all">Semua Orientasi</option>
              </select>
              <select
                value={activeShot}
                onChange={(e) => setActiveShot(Number(e.target.value))}
                className="rounded-lg bg-violet-950/60 border border-violet-500/50 px-2.5 py-1.5 text-xs font-bold text-violet-200"
                title="Target nomor Shot saat klik tombol Simpan"
              >
                {Array.from({ length: maxShotChoices }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    Target: Shot {n}
                  </option>
                ))}
              </select>
              <div className="relative flex-1 min-w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Kata kunci Inggris, mis. brain mri, microphone dark..."
                  className="w-full rounded-lg bg-[#111827] border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs disabled:opacity-45 cursor-pointer"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Cari
              </button>
              <button
                type="button"
                disabled={loading || !query.trim()}
                onClick={() => runSearch(query, { page: page + 1 })}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 disabled:opacity-45 cursor-pointer"
              >
                Hal. {page + 1} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </form>

            {/* Preset Shot Tabs from stock-queries.json */}
            {presets.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {presets.map((p, idx) => (
                  <button
                    key={`${p.label}-${idx}`}
                    onClick={() => handleSelectPreset(p, idx)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                      activePresetIdx === idx
                        ? 'bg-violet-600 text-white border-violet-400'
                        : 'bg-[#111827] text-slate-300 border-slate-700 hover:border-violet-400'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Body: Thumbnail Grid + Saved Clips Sidebar */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4">
            {mode === 'search' && loading ? (
              <div className="h-60 flex items-center justify-center gap-2 text-sm text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                Mencari kandidat video untuk &ldquo;{query}&rdquo;...
              </div>
            ) : displayedItems.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-xs text-slate-500 text-center px-6">
                {mode === 'curated'
                  ? 'Belum ada klip terkurasi untuk shot ini. Beralih ke tab Cari Manual (5 Sumber) atau copy Prompt Flow di atas.'
                  : 'Pilih preset Shot di atas atau ketik kata kunci Inggris lalu klik Cari.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {displayedItems.map((item, idx) => {
                  const uid = `${item.source}_${item.id}`;
                  const isPlaying = playingId === uid;
                  const isTopPick = mode === 'curated' && idx === 0;
                  const badgeClass = SOURCE_BADGE[item.source] || 'bg-slate-700 text-white';
                  const badgeText = SOURCE_LABEL[item.source] || String(item.source || '').toUpperCase();
                  const primaryKey = `${item.source}_${item.id}_s${currentShotNum}`;
                  const isPrimaryBusy = Boolean(downloadingKeys[primaryKey]);
                  const isPrimarySaved = Boolean(savedKeys[primaryKey]);
                  return (
                    <div
                      key={uid}
                      className={`rounded-xl bg-[#111827] overflow-hidden flex flex-col border ${
                        isTopPick
                          ? 'border-amber-400/90 ring-1 ring-amber-400/40 shadow-lg shadow-amber-500/10'
                          : 'border-slate-800'
                      }`}
                    >
                      <div
                        className="relative aspect-[9/14] bg-black cursor-pointer overflow-hidden group"
                        onMouseEnter={() => setPlayingId(uid)}
                        onMouseLeave={() => setPlayingId((prev) => (prev === uid ? '' : prev))}
                        onClick={() => setPlayingId((prev) => (prev === uid ? '' : uid))}
                      >
                        {item.thumbnail ? (
                          <img
                            src={item.thumbnail}
                            alt={item.title || item.id}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-500 p-2 text-center">
                            {item.title || item.id}
                          </div>
                        )}
                        {isPlaying && item.previewUrl && (
                          <video
                            src={item.previewUrl}
                            autoPlay
                            muted
                            loop
                            playsInline
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute top-2 left-2 right-2 flex items-center justify-between text-[10px] font-extrabold pointer-events-none">
                          <span className={`px-1.5 py-0.5 rounded ${badgeClass}`}>
                            {badgeText}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              item.isPortrait
                                ? 'bg-amber-400/95 text-slate-950'
                                : 'bg-black/75 text-slate-200'
                            }`}
                          >
                            {item.isPortrait ? '9:16' : '16:9'} · {item.duration || '?'}s
                          </span>
                        </div>
                        {mode === 'curated' && (
                          <div className="absolute bottom-2 left-2 pointer-events-none">
                            {isTopPick ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black shadow">
                                ★ PILIHAN #1 AI
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-black/75 text-slate-300 text-[10px] font-bold">
                                Alt #{idx + 1}
                              </span>
                            )}
                          </div>
                        )}
                        {!isPlaying && (
                          <div className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-slate-200 pointer-events-none">
                            <Play className="w-2.5 h-2.5" /> Preview
                          </div>
                        )}
                      </div>

                      <div className="p-2 space-y-1.5 flex-1 flex flex-col justify-between">
                        <div className="space-y-1">
                          {item.reason && (
                            <div
                              className={`text-[10px] leading-snug rounded px-1.5 py-1 border ${
                                isTopPick
                                  ? 'text-amber-100 bg-amber-500/15 border-amber-400/40'
                                  : 'text-violet-200 bg-violet-500/15 border-violet-500/30'
                              }`}
                            >
                              {item.reason}
                            </div>
                          )}
                          {item.title && !item.reason && (
                            <div className="text-[10px] text-slate-300 truncate" title={item.title}>
                              {item.title}
                            </div>
                          )}
                          <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-num">
                            <span>
                              {item.width || '?'}×{item.height || '?'}
                            </span>
                            <span className="truncate max-w-24">{item.author}</span>
                          </div>
                        </div>

                        <button
                          disabled={isPrimaryBusy}
                          onClick={() => handleDownload(item, currentShotNum)}
                          className={`w-full py-1.5 rounded-lg text-[11px] font-extrabold border transition cursor-pointer disabled:opacity-60 ${
                            isPrimarySaved
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : isTopPick
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-300'
                              : 'bg-violet-600/30 hover:bg-violet-500 text-violet-100 border-violet-400/70'
                          }`}
                          title={`Download HD ke clips/ sebagai Shot ${currentShotNum} (non-blocking — bisa langsung lanjut pilih shot lain)`}
                        >
                          {isPrimaryBusy ? (
                            <span className="inline-flex items-center justify-center gap-1">
                              <Loader2 className="w-3 h-3 animate-spin" /> Mengunduh...
                            </span>
                          ) : isPrimarySaved ? (
                            <span className="inline-flex items-center justify-center gap-1">
                              <Check className="w-3 h-3" /> Tersimpan (S{currentShotNum})
                            </span>
                          ) : isTopPick ? (
                            `★ Pilih untuk Shot ${currentShotNum}`
                          ) : (
                            `Simpan → Shot ${currentShotNum}`
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Saved Clips Sidebar */}
          <aside className="w-64 shrink-0 border-l border-slate-800 bg-[#0d111a] p-3 flex flex-col min-h-0">
            <div className="text-xs font-extrabold text-amber-300 mb-1">
              Klip Tersimpan ({clips.length})
            </div>
            <div className="text-[10px] font-mono-num text-slate-500 break-all mb-2.5">
              channels/{channel}/{slug}/clips/
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5">
              {clips.length === 0 ? (
                <div className="text-[11px] text-slate-500">
                  Belum ada klip tersimpan. Klik <b>Ambil Semua #1 AI</b> atau pilih per Shot (bisa klik beruntun tanpa menunggu).
                </div>
              ) : (
                clips.map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#151c2c] border border-slate-800 px-2.5 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="text-slate-200 font-semibold truncate" title={c.name}>
                        {c.name}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono-num">{c.sizeMb} MB</div>
                    </div>
                    <button
                      onClick={() => handleDeleteClip(c.name)}
                      className="p-1 rounded text-rose-400 hover:bg-rose-500/20 shrink-0 cursor-pointer"
                      title="Hapus klip"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
