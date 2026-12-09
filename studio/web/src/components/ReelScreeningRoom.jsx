import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Film,
  FolderOpen,
  FolderPlus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MessageSquarePlus,
  Trash2,
  Check,
  FileText,
  Terminal,
  AudioWaveform,
  Subtitles,
  Sparkles,
  X,
} from 'lucide-react';
import { api, mediaUrl } from '../api.js';
import ReelLiveAudioMixer from './ReelLiveAudioMixer.jsx';

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec || 0)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function ReelScreeningRoom({
  channel,
  activeSlug,
  channelProjects,
  nextNumber,
  showNewForm,
  newTitle,
  onToggleNewForm,
  onChangeNewTitle,
  onCreateEpisode,
  onSelectEpisode,
  hasPublishPack,
  onOpenPublishPack,
  onOpenFolder,
  onRunJob,
  isBusy,
  busyJob,
  logs,
  refreshToken,
  notify,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState('opt2');
  const [exportMode, setExportMode] = useState('youtube');
  const [selectedItem, setSelectedItem] = useState(null); // { id, label, path, kind: 'master'|'chapter', sizeMb }
  const [review, setReview] = useState({ updatedAt: '', statuses: {}, notes: [] });
  const [noteText, setNoteText] = useState('');
  const [pinnedTime, setPinnedTime] = useState(null); // number | null
  const [filterScope, setFilterScope] = useState('current'); // 'current' | 'all'
  const [showConsole, setShowConsole] = useState(false);
  const [curTime, setCurTime] = useState(0);
  const [mediaBump, setMediaBump] = useState(0);
  const videoRef = useRef(null);
  const logEndRef = useRef(null);

  const loadState = useCallback(async () => {
    if (!channel || !activeSlug) {
      setData(null);
      setSelectedItem(null);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getReelEconomy(channel, activeSlug);
      setData(res);
      setReview(res.review || { updatedAt: '', statuses: {}, notes: [] });
      setSelectedItem((prev) => {
        if (prev && prev.path) return prev;
        // Default to recommended YouTube-ready master, otherwise first rendered chapter
        const bestMaster = (res.masters || []).find((m) => m.recommended) || (res.masters || [])[0];
        if (bestMaster) {
          return { id: bestMaster.id, label: bestMaster.label, path: bestMaster.path, kind: 'master', sizeMb: bestMaster.sizeMb };
        }
        const firstCh = (res.chapters || []).find((c) => c.segmentExists);
        if (firstCh) {
          return {
            id: firstCh.id,
            label: firstCh.label,
            path: firstCh.segmentPath,
            kind: 'chapter',
            sizeMb: firstCh.segmentSizeMb,
            timelineFile: firstCh.file,
          };
        }
        return null;
      });
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setLoading(false);
    }
  }, [channel, activeSlug, notify]);

  useEffect(() => {
    setSelectedItem(null);
    setPinnedTime(null);
    loadState();
  }, [loadState, refreshToken]);

  useEffect(() => {
    if (isBusy) setShowConsole(true);
  }, [isBusy]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const persistReview = async (nextReview, toastMsg = '') => {
    setReview(nextReview);
    try {
      const saved = await api.saveReelReview(channel, activeSlug, nextReview);
      setReview(saved);
      if (toastMsg) notify?.(toastMsg);
    } catch (err) {
      notify?.(err.message, 'err');
    }
  };

  const handleSetStatus = (targetId, status) => {
    const next = {
      ...review,
      statuses: {
        ...(review.statuses || {}),
        [targetId]: status,
      },
    };
    persistReview(next, status === 'approved' ? 'Bab ditandai Approved ✓' : 'Status bab diperbarui');
  };

  const handleAddNote = (e) => {
    e?.preventDefault();
    const text = noteText.trim();
    if (!text) return;
    const targetId = selectedItem?.id || 'general';
    const targetLabel = selectedItem?.label || 'General';
    const note = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      targetId,
      targetLabel,
      timeSec: pinnedTime !== null ? Number(pinnedTime.toFixed(2)) : null,
      timeLabel: pinnedTime !== null ? fmtTime(pinnedTime) : '',
      text,
      done: false,
      createdAt: new Date().toISOString(),
    };
    const nextStatuses = { ...(review.statuses || {}) };
    if (targetId !== 'general' && nextStatuses[targetId] !== 'needs_revision') {
      nextStatuses[targetId] = 'needs_revision';
    }
    const next = {
      ...review,
      statuses: nextStatuses,
      notes: [note, ...(review.notes || [])],
    };
    setNoteText('');
    setPinnedTime(null);
    persistReview(next, 'Catatan tersimpan ke review-notes.json');
  };

  const handleToggleNoteDone = (id) => {
    const next = {
      ...review,
      notes: (review.notes || []).map((n) => (n.id === id ? { ...n, done: !n.done } : n)),
    };
    persistReview(next);
  };

  const handleDeleteNote = (id) => {
    const next = {
      ...review,
      notes: (review.notes || []).filter((n) => n.id !== id),
    };
    persistReview(next);
  };

  const handlePinCurrentTime = () => {
    const t = videoRef.current ? videoRef.current.currentTime : curTime;
    setPinnedTime(Number((t || 0).toFixed(2)));
  };

  const handleJumpToTime = (sec) => {
    if (videoRef.current && sec !== null && sec !== undefined) {
      videoRef.current.currentTime = Number(sec);
      videoRef.current.play().catch(() => {});
    }
  };

  const audit = opening === 'opt1' ? data?.audit?.opt1 : data?.audit?.opt2;
  const dupCount = audit?.duplicates?.length || 0;
  const totalShots = audit?.totalShots || 0;
  const uniqueAssets = audit?.uniqueAssets || 0;
  const zeroReusePass = totalShots > 0 && dupCount === 0;

  const chapters = data?.chapters || [];
  const masters = data?.masters || [];
  const statuses = review?.statuses || {};

  const openCountByTarget = useMemo(() => {
    const map = {};
    for (const n of review?.notes || []) {
      if (!n.done) map[n.targetId] = (map[n.targetId] || 0) + 1;
    }
    return map;
  }, [review?.notes]);

  const visibleNotes = useMemo(() => {
    const all = review?.notes || [];
    if (filterScope === 'all' || !selectedItem) return all;
    return all.filter((n) => n.targetId === selectedItem.id || n.targetId === 'general');
  }, [review?.notes, filterScope, selectedItem]);

  const totalOpenNotes = (review?.notes || []).filter((n) => !n.done).length;
  const approvedCount = chapters.filter((c) => statuses[c.id] === 'approved').length;

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[#070b14] text-slate-200">
      {/* LEFT SIDEBAR: Episodes + Audit + Masters + Chapters + Render Final */}
      <aside className="w-76 xl:w-82 shrink-0 flex flex-col border-r border-slate-800/90 bg-[#0b101b] min-h-0">
        {/* Episodes Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800/80 bg-[#0d1117] shrink-0">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
            Episodes ({channelProjects.length})
          </span>
          <button
            type="button"
            onClick={onToggleNewForm}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/40 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" /> Baru
          </button>
        </div>

        {showNewForm && (
          <form onSubmit={onCreateEpisode} className="p-2.5 border-b border-slate-800 bg-[#111827] flex gap-1.5 shrink-0">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => onChangeNewTitle(e.target.value)}
              placeholder={`Auto #${String(nextNumber || 2).padStart(2, '0')}: mis. 1933-bank-holiday`}
              autoFocus
              className="flex-1 min-w-0 rounded-md bg-[#0a0f1a] border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
            >
              Buat
            </button>
          </form>
        )}

        {/* Episode Selector */}
        <div className="max-h-28 overflow-y-auto border-b border-slate-800/80 divide-y divide-slate-800/50 shrink-0">
          {channelProjects.map((ep) => (
            <button
              key={ep.slug}
              type="button"
              onClick={() => onSelectEpisode(ep.channel, ep.slug)}
              className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition cursor-pointer ${
                ep.slug === activeSlug
                  ? 'bg-emerald-500/12 border-l-2 border-l-emerald-400'
                  : 'hover:bg-slate-800/40'
              }`}
            >
              <div className="min-w-0 flex items-center gap-1.5">
                {typeof ep.episodeNum === 'number' && (
                  <span className="font-mono-num text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 shrink-0">
                    #{String(ep.episodeNum).padStart(2, '0')}
                  </span>
                )}
                <span className="text-xs font-semibold truncate text-slate-100">{ep.slug}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Audit + Screening List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
          {/* Zero-Reuse Audit Badge */}
          <div
            className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 ${
              zeroReusePass
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                : totalShots === 0
                ? 'bg-slate-800/60 border-slate-700 text-slate-400'
                : 'bg-rose-500/12 border-rose-500/40 text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {zeroReusePass ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold truncate">
                  {totalShots === 0
                    ? 'Belum ada timeline'
                    : zeroReusePass
                    ? `0% Visual Reuse (${uniqueAssets}/${totalShots})`
                    : `${dupCount} Aset Duplikat!`}
                </div>
                <div className="text-[10px] opacity-80">
                  Approved: {approvedCount}/{chapters.length} bab • Revisi aktif: {totalOpenNotes}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={loadState}
              disabled={loading}
              className="p-1 rounded-md hover:bg-white/10 transition cursor-pointer shrink-0"
              title="Refresh daftar video & audit"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Final / Master Videos */}
          {masters.length > 0 && (
            <div className="space-y-1.5">
              <div className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center justify-between">
                <span>Hasil Gabungan (Final)</span>
                <span className="font-mono-num text-slate-500">{masters.length} file</span>
              </div>
              {masters.map((m) => {
                const active = selectedItem?.path === m.path;
                const openNotes = openCountByTarget[m.id] || 0;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedItem({ id: m.id, label: m.label, path: m.path, kind: 'master', sizeMb: m.sizeMb });
                      setPinnedTime(null);
                    }}
                    className={`w-full text-left rounded-lg px-2.5 py-2 border transition cursor-pointer ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-white shadow'
                        : 'bg-[#0f1729] border-slate-800 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-bold truncate flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        {m.label}
                      </span>
                      <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-slate-900/80 text-emerald-300 shrink-0">
                        {m.sizeMb} MB
                      </span>
                    </div>
                    {(m.recommended || openNotes > 0) && (
                      <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                        {m.recommended && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-500/25 text-emerald-200 font-bold">
                            Siap Upload YT
                          </span>
                        )}
                        {openNotes > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/25 text-amber-200 font-bold">
                            {openNotes} catatan
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Per-Chapter Review List */}
          <div className="space-y-1">
            <div className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center justify-between">
              <span>Preview per Bab</span>
              <span className="font-mono-num text-slate-500">{chapters.length} bab</span>
            </div>
            {chapters.map((ch) => {
              const active = selectedItem?.path === ch.segmentPath;
              const st = statuses[ch.id] || 'pending';
              const openNotes = openCountByTarget[ch.id] || 0;
              return (
                <button
                  key={ch.file}
                  type="button"
                  disabled={!ch.segmentExists}
                  onClick={() => {
                    setSelectedItem({
                      id: ch.id,
                      label: ch.label,
                      path: ch.segmentPath,
                      kind: 'chapter',
                      sizeMb: ch.segmentSizeMb,
                      timelineFile: ch.file,
                    });
                    setPinnedTime(null);
                  }}
                  className={`w-full text-left rounded-lg px-2.5 py-2 border transition cursor-pointer disabled:opacity-40 ${
                    active
                      ? 'bg-sky-500/18 border-sky-400/60 text-white'
                      : 'bg-[#0e1526] border-slate-800/80 hover:border-slate-700 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          st === 'approved'
                            ? 'bg-emerald-400'
                            : st === 'needs_revision' || openNotes > 0
                            ? 'bg-amber-400'
                            : ch.segmentExists
                            ? 'bg-slate-500'
                            : 'bg-slate-700'
                        }`}
                      />
                      <span className="text-[11px] font-semibold truncate">{ch.label}</span>
                    </div>
                    {ch.segmentExists && (
                      <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                        {ch.segmentSizeMb} MB
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-500 font-mono-num">
                    <span>
                      {ch.shotCount} shot • {ch.animCount} anim • {ch.sfxCount} SFX
                    </span>
                    {st === 'approved' ? (
                      <span className="text-emerald-400 font-bold">✓ OK</span>
                    ) : openNotes > 0 ? (
                      <span className="text-amber-300 font-bold">{openNotes} revisi</span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Render Final + Publish Pack Actions (familiar from Daily Psych & Solo Builder!) */}
        <div className="shrink-0 p-2.5 border-t border-slate-800/90 bg-[#0d1322] space-y-2">
          <div className="flex items-center gap-1.5 text-[10px]">
            {chapters.some((c) => c.file === 'timeline-cold-open-opt1.json') &&
              chapters.some((c) => c.file === 'timeline-cold-open-opt2.json') && (
                <select
                  value={opening}
                  onChange={(e) => setOpening(e.target.value)}
                  className="flex-1 rounded-md bg-[#090e1a] border border-slate-700 px-2 py-1 text-slate-200 font-semibold focus:outline-none"
                >
                  <option value="opt2">Opening: Vector (Default)</option>
                  <option value="opt1">Opening: Archival</option>
                </select>
              )}
            <select
              value={exportMode}
              onChange={(e) => setExportMode(e.target.value)}
              className="flex-1 rounded-md bg-[#090e1a] border border-slate-700 px-2 py-1 text-slate-200 font-semibold focus:outline-none"
            >
              <option value="youtube">Profil: YouTube (~200 MB)</option>
              <option value="copy">Profil: Stream Copy (Cepat)</option>
            </select>
          </div>

          <button
            type="button"
            disabled={isBusy || chapters.length === 0}
            onClick={() => onRunJob('reel-stitch', { opening, mode: exportMode })}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow transition disabled:opacity-45 cursor-pointer"
            title="Gabungkan semua bab + Master Audio Crossfade 3.0 dtk + ekspor chapters.txt & subtitles-en.srt"
          >
            <AudioWaveform className="w-4 h-4" />
            {busyJob === 'reel-stitch' ? 'Merender Final...' : 'Render Final (Master 1080p)'}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenPublishPack}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 text-[11px] font-bold transition cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Publish Pack
              {hasPublishPack && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={() => setShowConsole((s) => !s)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                showConsole
                  ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
              title="Tampilkan / sembunyikan Live Console"
            >
              <Terminal className="w-3.5 h-3.5" /> {logs.length}
            </button>
          </div>
        </div>
      </aside>

      {/* CENTER: Full-Screen 16:9 Cinema Screening Stage + Collapsible Console */}
      <main className="flex-1 min-w-0 flex flex-col bg-[#060912] overflow-hidden">
        {/* Top Screening Bar */}
        <div className="shrink-0 px-4 py-2 border-b border-slate-800/80 bg-[#0c1220] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-[10px] font-extrabold uppercase shrink-0">
              Screening 16:9
            </span>
            <span className="text-xs font-bold text-white truncate">
              {selectedItem ? selectedItem.label : 'Pilih Master atau Bab di kiri untuk diputar'}
            </span>
            {selectedItem?.sizeMb ? (
              <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                ({selectedItem.sizeMb} MB)
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            {selectedItem && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleSetStatus(
                      selectedItem.id,
                      statuses[selectedItem.id] === 'approved' ? 'pending' : 'approved'
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    statuses[selectedItem.id] === 'approved'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-800 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {statuses[selectedItem.id] === 'approved' ? 'Approved ✓' : 'Approve'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenFolder(selectedItem.path)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px] font-semibold transition cursor-pointer"
                  title="Buka file MP4 di Explorer (untuk putar di VLC / upload)"
                >
                  <FolderOpen className="w-3.5 h-3.5" /> Folder
                </button>
              </>
            )}

            {data?.metaFiles?.subtitlesSrt && (
              <button
                type="button"
                onClick={() => onOpenFolder(data.metaFiles.subtitlesSrt)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-sky-300 border border-slate-700 text-[11px] font-semibold transition cursor-pointer"
                title="Buka file Soft-CC subtitles-en.srt untuk di-upload ke YouTube CC"
              >
                <Subtitles className="w-3.5 h-3.5" /> .SRT
              </button>
            )}
          </div>
        </div>

        {/* Huge Clean 16:9 Video Stage (NO Auto-Caption Overlay!) */}
        <div className="flex-1 min-h-0 flex items-center justify-center p-4 bg-black/70 overflow-hidden">
          {selectedItem?.path ? (
            <video
              key={`${selectedItem.path}-${refreshToken}-${mediaBump}`}
              ref={videoRef}
              src={mediaUrl(selectedItem.path, `${refreshToken}-${mediaBump}`)}
              controls
              playsInline
              onTimeUpdate={(e) => setCurTime(e.currentTarget.currentTime || 0)}
              className="max-w-full max-h-full aspect-video rounded-xl shadow-2xl border border-slate-800 bg-black"
            />
          ) : (
            <div className="text-center text-slate-500 space-y-2">
              <Play className="w-12 h-12 mx-auto opacity-30" />
              <div className="text-sm font-semibold text-slate-400">Screening Room Siap</div>
              <div className="text-xs">Pilih Master Final atau salah satu Bab di sebelah kiri.</div>
            </div>
          )}
        </div>

        {/* Live Real-Time BGM & SFX Stem Mixer (for chapter previews) */}
        {selectedItem?.kind === 'chapter' && selectedItem?.timelineFile && (
          <ReelLiveAudioMixer
            channel={channel}
            activeSlug={activeSlug}
            timelineFile={selectedItem.timelineFile}
            videoRef={videoRef}
            videoKey={`${selectedItem.path}-${refreshToken}-${mediaBump}`}
            notify={notify}
            onApplied={() => {
              setMediaBump((n) => n + 1);
              loadState();
            }}
          />
        )}

        {/* Collapsible Live Console (when rendering) */}
        {showConsole && (
          <div className="h-44 shrink-0 border-t border-slate-800 bg-[#050810] flex flex-col">
            <div className="px-3 py-1 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-bold flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-sky-400" /> Live Console ({logs.length})
              </span>
              <button
                type="button"
                onClick={() => setShowConsole(false)}
                className="p-0.5 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 font-mono-num text-[11px] space-y-0.5">
              {logs.length === 0 ? (
                <div className="text-slate-600">Log live Render Final akan tampil di sini...</div>
              ) : (
                logs.map((ln, idx) => (
                  <div
                    key={idx}
                    className={
                      ln.stream === 'stderr'
                        ? 'text-rose-300'
                        : ln.stream === 'cmd'
                        ? 'text-sky-400'
                        : ln.stream === 'info'
                        ? 'text-amber-300 font-bold'
                        : 'text-slate-300'
                    }
                  >
                    {ln.text}
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>
        )}
      </main>

      {/* RIGHT PANEL: Catatan Revisi & Audit -> Shared Workspace (review-notes.json) */}
      <aside className="w-80 xl:w-88 shrink-0 flex flex-col border-l border-slate-800/90 bg-[#0b101b] min-h-0">
        <div className="px-3 py-2.5 border-b border-slate-800/80 bg-[#0d1117] shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MessageSquarePlus className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-extrabold text-slate-100">Catatan Revisi</span>
            <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
              {totalOpenNotes} aktif
            </span>
          </div>
          <div className="inline-flex bg-[#080d18] p-0.5 rounded-md border border-slate-800 text-[10px]">
            <button
              type="button"
              onClick={() => setFilterScope('current')}
              className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                filterScope === 'current' ? 'bg-slate-700 text-white' : 'text-slate-400'
              }`}
            >
              Video Ini
            </button>
            <button
              type="button"
              onClick={() => setFilterScope('all')}
              className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                filterScope === 'all' ? 'bg-slate-700 text-white' : 'text-slate-400'
              }`}
            >
              Semua
            </button>
          </div>
        </div>

        {/* Add Note Form (supports General OR optional 1-click Timestamp!) */}
        <form onSubmit={handleAddNote} className="p-3 border-b border-slate-800/80 bg-[#0d1424] space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] text-slate-400 truncate">
              Target: <b className="text-slate-200">{selectedItem ? selectedItem.label : 'General'}</b>
            </span>
            <button
              type="button"
              onClick={() => (pinnedTime !== null ? setPinnedTime(null) : handlePinCurrentTime())}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold border transition cursor-pointer shrink-0 ${
                pinnedTime !== null
                  ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-amber-400/50'
              }`}
              title="Opsional: klik untuk menyematkan detik video saat ini (klik lagi untuk catatan umum tanpa detik)"
            >
              <Clock className="w-3 h-3" />
              {pinnedTime !== null ? `@ ${fmtTime(pinnedTime)} ×` : `+ Pin ${fmtTime(curTime)}`}
            </button>
          </div>

          <textarea
            rows={3}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleAddNote(e);
            }}
            placeholder="Tulis catatan umum atau klik '+ Pin' untuk detik tertentu (mis: 'ganti foto ini, terlalu gelap' / 'SFX terlalu keras')..."
            className="w-full rounded-lg bg-[#070b14] border border-slate-700 px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
          />
          <button
            type="submit"
            disabled={!noteText.trim()}
            className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition disabled:opacity-40 cursor-pointer"
          >
            Simpan Catatan (Ctrl+Enter)
          </button>
        </form>

        {/* Notes List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
          {visibleNotes.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500 space-y-1.5">
              <Sparkles className="w-6 h-6 mx-auto text-slate-700" />
              <p className="font-semibold text-slate-400">Belum ada catatan revisi</p>
              <p className="text-[11px]">
                Tulis catatan umum atau sematkan detik video saat screening. Semuanya otomatis tersimpan ke{' '}
                <code className="text-emerald-400">review-notes.json</code> agar langsung bisa dikerjakan Antigravity.
              </p>
            </div>
          ) : (
            visibleNotes.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl p-2.5 border text-xs space-y-1.5 transition ${
                  n.done
                    ? 'bg-slate-900/40 border-slate-800/60 opacity-60'
                    : 'bg-[#10182b] border-slate-700/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[10px] font-bold text-slate-400 truncate">{n.targetLabel}</span>
                    {n.timeLabel && (
                      <button
                        type="button"
                        onClick={() => handleJumpToTime(n.timeSec)}
                        className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 font-mono-num text-[10px] font-bold cursor-pointer shrink-0"
                        title="Lompat ke detik ini"
                      >
                        {n.timeLabel}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleNoteDone(n.id)}
                      className={`p-1 rounded transition cursor-pointer ${
                        n.done
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : 'text-slate-400 hover:bg-emerald-500/20 hover:text-emerald-300'
                      }`}
                      title={n.done ? 'Tandai belum selesai' : 'Tandai selesai'}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(n.id)}
                      className="p-1 rounded text-slate-500 hover:bg-rose-500/20 hover:text-rose-300 transition cursor-pointer"
                      title="Hapus catatan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className={`text-slate-200 leading-relaxed whitespace-pre-wrap ${n.done ? 'line-through' : ''}`}>
                  {n.text}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Shared Workspace Hint */}
        <div className="shrink-0 px-3 py-2 border-t border-slate-800/80 bg-[#080d18] text-[10px] text-slate-400 leading-snug">
          Tersimpan ke <code className="text-emerald-400">review-notes.json</code> &{' '}
          <code className="text-emerald-400">review-notes.md</code>. Tinggal bilang ke Antigravity:{' '}
          <span className="text-slate-200 font-semibold">"kerjakan catatan revisi dari web app"</span>.
        </div>
      </aside>
    </div>
  );
}
