import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Play, Square, Check, X, Volume2, FolderOpen, Sparkles } from 'lucide-react';
import { mediaUrl } from '../api.js';

const PACK_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'earshot', label: 'Earshot', matchCat: 'Earshot Procedural', badgeClass: 'bg-violet-500/20 text-violet-300 border-violet-500/40' },
  { id: 'cinematic', label: 'Cinematic', matchCat: 'Clipwing Cinematic', badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { id: 'archival', label: 'Archival', matchCat: 'Archival & Dokumenter', badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { id: 'studio', label: 'Studio UI', matchCat: 'Clipwing Studio UI', badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  { id: 'mechanical', label: 'Mechanical', matchCat: 'Clipwing Mechanical', badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
  { id: 'root', label: 'Dasar', matchCat: null, badgeClass: 'bg-slate-700/60 text-slate-300 border-slate-600/60' },
];

const PACK_PRIORITY = {
  'Earshot Procedural': 1,
  'Clipwing Cinematic': 2,
  'Archival & Dokumenter': 3,
  'Clipwing Studio UI': 4,
  'Clipwing Mechanical': 5,
};

function getPackMeta(item) {
  const byCat = PACK_TABS.find((t) => t.matchCat && t.matchCat === item.category);
  if (byCat) return byCat;
  return PACK_TABS[PACK_TABS.length - 1];
}

function shortSfxName(name) {
  const s = String(name || '');
  return s.includes('/') ? s.split('/').slice(1).join('/') : s;
}

export default function SfxPickerModal({
  open,
  sfxList,
  selectedName,
  cueTime,
  sfxDir,
  onSelect,
  onClose,
  onOpenFolder,
}) {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [playingName, setPlayingName] = useState('');
  const audioRef = useRef(null);
  const inputRef = useRef(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlayingName('');
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
      return;
    }
    setQuery('');
    if (selectedName) {
      const found = (sfxList || []).find((s) => s.name === selectedName);
      if (found) {
        const pack = getPackMeta(found);
        setActiveTab(pack.id);
      } else {
        setActiveTab('earshot');
      }
    } else {
      setActiveTab('earshot');
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      stopPreview();
    };
  }, [open]);

  const sortedAll = useMemo(() => {
    return [...(sfxList || [])].sort((a, b) => {
      const pa = PACK_PRIORITY[a.category] || 99;
      const pb = PACK_PRIORITY[b.category] || 99;
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });
  }, [sfxList]);

  const tabCounts = useMemo(() => {
    const counts = { all: sortedAll.length };
    for (const tab of PACK_TABS) {
      if (tab.id === 'all') continue;
      counts[tab.id] = sortedAll.filter((it) => getPackMeta(it).id === tab.id).length;
    }
    return counts;
  }, [sortedAll]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedAll.filter((item) => {
      if (!q && activeTab !== 'all' && getPackMeta(item).id !== activeTab) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        String(item.category || '').toLowerCase().includes(q)
      );
    });
  }, [sortedAll, activeTab, query]);

  const togglePreview = (item, e) => {
    e?.stopPropagation();
    if (playingName === item.name) {
      stopPreview();
      return;
    }
    stopPreview();
    try {
      const audio = new Audio(mediaUrl(item.path));
      audio.volume = 0.72;
      audio.onended = () => setPlayingName('');
      audio.onerror = () => setPlayingName('');
      audioRef.current = audio;
      setPlayingName(item.name);
      audio.play().catch(() => setPlayingName(''));
    } catch {
      setPlayingName('');
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[82vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0b101b] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0d1220] shrink-0">
          <div className="min-w-0 flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-violet-500/20 border border-violet-500/40 flex items-center justify-center shrink-0">
              <Volume2 className="w-4 h-4 text-violet-300" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-100 truncate">
                Pilih SFX Pro {typeof cueTime === 'number' ? `(@${cueTime.toFixed(2)}s)` : ''}
              </div>
              <div className="text-[11px] text-slate-400">
                {sortedAll.length} SFX CC0 siap pakai • Klik ikon Play untuk dengar, klik baris untuk langsung pasang
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {sfxDir && (
              <button
                type="button"
                onClick={() => onOpenFolder?.(sfxDir)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-bold cursor-pointer"
                title="Buka folder sfx/ untuk melihat atau menambah file .wav/.mp3"
              >
                <FolderOpen className="w-3.5 h-3.5" /> Folder sfx/
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search + Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#0c111d] space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari suara (mis. boom, whoosh, riser, glitch, bell, shutter, click, scan)..."
              className="w-full rounded-lg bg-[#111827] border border-slate-700 pl-8 pr-8 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-violet-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {PACK_TABS.map((tab) => {
              const count = tabCounts[tab.id] || 0;
              if (tab.id !== 'all' && count === 0) return null;
              const isActive = !query.trim() && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveTab(tab.id);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-violet-500/25 text-violet-100 border-violet-400/60'
                      : 'bg-[#111827] text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {tab.id === 'earshot' && <Sparkles className="w-3 h-3 text-violet-300" />}
                  <span>{tab.label}</span>
                  <span className="font-mono-num text-[10px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3">
          {filtered.length === 0 ? (
            <div className="h-40 flex flex-col items-center justify-center text-xs text-slate-500 gap-1.5">
              <Volume2 className="w-7 h-7 opacity-40" />
              <span>Tidak ada SFX cocok dengan &ldquo;{query}&rdquo;.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {filtered.map((item) => {
                const isSelected = selectedName === item.name;
                const isPlaying = playingName === item.name;
                const pack = getPackMeta(item);
                return (
                  <div
                    key={item.name}
                    onClick={() => {
                      stopPreview();
                      onSelect?.(item.name);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/12 border-emerald-400/60'
                        : isPlaying
                        ? 'bg-violet-500/15 border-violet-400/60'
                        : 'bg-[#111827]/85 border-slate-800 hover:border-violet-400/50 hover:bg-[#151e31]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => togglePreview(item, e)}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition cursor-pointer ${
                        isPlaying
                          ? 'bg-violet-500 text-white'
                          : 'bg-violet-500/20 hover:bg-violet-500/40 text-violet-200'
                      }`}
                      title={isPlaying ? 'Stop preview' : `Putar ${item.name}`}
                    >
                      {isPlaying ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-100 truncate" title={item.name}>
                        {shortSfxName(item.name)}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${pack.badgeClass}`}>
                          {pack.id === 'root' ? item.category : pack.label}
                        </span>
                      </div>
                    </div>

                    {isSelected && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black shrink-0">
                        <Check className="w-3 h-3" /> Dipakai
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
