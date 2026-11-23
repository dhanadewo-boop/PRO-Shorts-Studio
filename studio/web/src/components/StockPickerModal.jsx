import { useCallback, useEffect, useState } from 'react';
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
} from 'lucide-react';
import { api } from '../api.js';

export default function StockPickerModal({
  open,
  channel,
  slug,
  episodeTitle,
  onClose,
  onOpenFolder,
  onNotify,
}) {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('both');
  const [orientation, setOrientation] = useState('portrait');
  const [page, setPage] = useState(1);
  const [presets, setPresets] = useState([]);
  const [activeBeat, setActiveBeat] = useState(1);
  const [activePresetIdx, setActivePresetIdx] = useState(-1);
  const [clipsDir, setClipsDir] = useState('');
  const [clips, setClips] = useState([]);
  const [keysStatus, setKeysStatus] = useState({ pexels: false, pixabay: false });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState('');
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

  // Load episode presets & saved clips when opened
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
        if (data.keys) setKeysStatus(data.keys);
        setSavedKeys({});
        if (data.presets?.length) {
          const first = data.presets[0];
          setActivePresetIdx(0);
          setActiveBeat(first.beat || 1);
          setQuery(first.query || '');
          runSearch(first.query || '', { page: 1 });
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

  if (!open) return null;

  const handleSelectPreset = (p, idx) => {
    setActivePresetIdx(idx);
    setActiveBeat(p.beat || idx + 1);
    setQuery(p.query || '');
    runSearch(p.query || '', { page: 1 });
  };

  const handleDownload = async (item, beatNum) => {
    const key = `${item.source}_${item.id}_b${beatNum}`;
    setDownloadingKey(key);
    try {
      const res = await api.downloadStockClip(channel, slug, {
        beat: beatNum,
        source: item.source,
        id: item.id,
        url: item.downloadUrl,
      });
      setClips(res.clips || []);
      setSavedKeys((prev) => ({ ...prev, [key]: true }));
      onNotify?.(`Tersimpan ke clips/: ${res.filename}`);
    } catch (err) {
      onNotify?.(err.message, 'err');
    } finally {
      setDownloadingKey('');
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
              <div className="text-[11px] text-slate-400 flex items-center gap-2">
                <span>Pexels: {keysStatus.pexels ? 'Aktif' : 'Off'}</span>
                <span>•</span>
                <span>Pixabay: {keysStatus.pixabay ? 'Aktif' : 'Off'}</span>
                <span>•</span>
                <span>Hover/klik thumbnail untuk preview gerak</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {clipsDir && (
              <button
                onClick={() => onOpenFolder?.(clipsDir)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-bold border border-slate-700 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" /> Buka Folder clips/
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

        {/* Search & Filter Controls */}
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
              <option value="both">Pexels + Pixabay</option>
              <option value="pexels">Pexels saja</option>
              <option value="pixabay">Pixabay saja</option>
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
            <div className="relative flex-1 min-w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Kata kunci Inggris, mis. human brain neurons glow..."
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

          {/* Preset Beat Tabs from stock-queries.json */}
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

        {/* Body: Thumbnail Grid + Saved Clips Sidebar */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4">
            {loading ? (
              <div className="h-60 flex items-center justify-center gap-2 text-sm text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                Mencari kandidat video untuk &ldquo;{query}&rdquo;...
              </div>
            ) : items.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-xs text-slate-500">
                Pilih preset Beat di atas atau ketik kata kunci Inggris lalu klik Cari.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {items.map((item) => {
                  const uid = `${item.source}_${item.id}`;
                  const isPlaying = playingId === uid;
                  return (
                    <div
                      key={uid}
                      className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden flex flex-col"
                    >
                      <div
                        className="relative aspect-[9/14] bg-black cursor-pointer overflow-hidden group"
                        onMouseEnter={() => setPlayingId(uid)}
                        onMouseLeave={() => setPlayingId((prev) => (prev === uid ? '' : prev))}
                        onClick={() => setPlayingId((prev) => (prev === uid ? '' : uid))}
                      >
                        <img
                          src={item.thumbnail}
                          alt={item.id}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        {isPlaying && (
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
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              item.source === 'pexels'
                                ? 'bg-emerald-600/90 text-white'
                                : 'bg-blue-600/90 text-white'
                            }`}
                          >
                            {item.source.toUpperCase()}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              item.isPortrait
                                ? 'bg-amber-400/95 text-slate-950'
                                : 'bg-black/75 text-slate-200'
                            }`}
                          >
                            {item.isPortrait ? '9:16' : '16:9'} · {item.duration}s
                          </span>
                        </div>
                        {!isPlaying && (
                          <div className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-slate-200 pointer-events-none">
                            <Play className="w-2.5 h-2.5" /> Preview
                          </div>
                        )}
                      </div>

                      <div className="p-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-num">
                          <span>
                            {item.width}×{item.height}
                          </span>
                          <span className="truncate max-w-24">{item.author}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((b) => {
                            const key = `${item.source}_${item.id}_b${b}`;
                            const isBusy = downloadingKey === key;
                            const isSaved = Boolean(savedKeys[key]);
                            return (
                              <button
                                key={b}
                                disabled={Boolean(downloadingKey)}
                                onClick={() => handleDownload(item, b)}
                                className={`py-1 rounded text-[10px] font-extrabold border transition cursor-pointer ${
                                  isSaved
                                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                    : b === activeBeat
                                    ? 'bg-violet-600/30 hover:bg-violet-500 text-violet-100 border-violet-400/70'
                                    : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                                }`}
                                title={`Download HD ke clips/ sebagai Beat ${b}`}
                              >
                                {isBusy ? (
                                  '...'
                                ) : isSaved ? (
                                  <span className="inline-flex items-center justify-center gap-0.5">
                                    <Check className="w-2.5 h-2.5" /> B{b}
                                  </span>
                                ) : (
                                  `B${b}`
                                )}
                              </button>
                            );
                          })}
                        </div>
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
                  Belum ada klip tersimpan. Klik B1–B4 pada thumbnail untuk mengunduh.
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
