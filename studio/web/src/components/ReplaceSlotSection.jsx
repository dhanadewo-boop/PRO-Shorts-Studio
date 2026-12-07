import { useRef, useState } from 'react';
import {
  Scissors,
  Plus,
  Trash2,
  Upload,
  FolderOpen,
  Image as ImageIcon,
  X,
  Check,
  Film,
} from 'lucide-react';
import { mediaUrl } from '../api.js';

function ClipVideoThumb({ clipPath, className = '' }) {
  const src = clipPath ? `${mediaUrl(clipPath)}#t=0.3` : '';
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

function prettyClipName(clipPath) {
  const filename = String(clipPath || '').split(/[\\/]/).pop() || '';
  return (
    filename
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/_[a-f0-9]{6,}$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim() || filename
  );
}

export default function ReplaceSlotSection({
  project,
  assets,
  clips,
  brollClips,
  brollDir,
  onChangeProject,
  onUploadClipForSlot,
  onUploadBroll,
  onOpenFolder,
}) {
  const fileRefs = useRef({});
  const brollUploadRef = useRef(null);
  const [pickingSlotIdx, setPickingSlotIdx] = useState(null);
  if (!project) return null;

  const isDailyPsych = project.channel === 'daily-psychology';
  const videoAssets = (assets || []).filter((a) => /\.(mp4|mov|webm|mkv)$/i.test(a.name));
  const episodeClips = clips || [];
  const sharedBrolls = brollClips || [];

  const updateField = (key, value) => {
    onChangeProject({ ...project, [key]: value });
  };

  const updateReplace = (idx, patch) => {
    const next = (project.replaces || []).map((r, i) => (i === idx ? { ...r, ...patch } : r));
    updateField('replaces', next);
  };

  const addReplaceSlot = () => {
    const existing = project.replaces || [];
    if (!isDailyPsych && existing.length === 0) {
      updateField('replaces', [{ start: 0, end: 3.0, clip: sharedBrolls[0]?.path || '' }]);
      return;
    }
    const lastEnd = existing.length ? Number(existing[existing.length - 1].end || 10) + 2 : 12;
    updateField('replaces', [...existing, { start: lastEnd, end: lastEnd + 3.5, clip: '' }]);
  };

  const removeReplaceSlot = (idx) => {
    updateField(
      'replaces',
      (project.replaces || []).filter((_, i) => i !== idx)
    );
  };

  const galleryOptions = [
    ...(!isDailyPsych
      ? sharedBrolls.map((b) => ({
          path: b.path,
          name: b.name,
          sizeMb: b.sizeMb || '',
          group: '_broll/',
          badgeClass: 'bg-sky-600/90 text-white',
        }))
      : []),
    ...episodeClips.map((c) => ({
      path: c.path,
      name: c.name,
      sizeMb: c.sizeMb || '',
      group: 'clips/',
      badgeClass: 'bg-violet-600/90 text-white',
    })),
    ...videoAssets
      .filter((a) => a.path !== project.videoPath)
      .map((a) => ({
        path: a.path,
        name: a.name,
        sizeMb: a.size ? (a.size / (1024 * 1024)).toFixed(1) : '',
        group: 'assets/',
        badgeClass: 'bg-emerald-600/90 text-white',
      })),
  ];

  const activePickingSlot = pickingSlotIdx !== null ? (project.replaces || [])[pickingSlotIdx] : null;

  return (
    <>
      <section className="rounded-xl bg-[#111827]/90 border border-amber-500/30 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 min-w-0">
            <Scissors className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              {isDailyPsych ? 'Replace Klip Flow / Stok' : 'B-Roll Wajah (Timpa 0–3s)'}
            </span>
          </div>
          <button
            type="button"
            onClick={addReplaceSlot}
            className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 shrink-0 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> {!isDailyPsych && !(project.replaces?.length) ? '0–3s' : 'Slot'}
          </button>
        </div>

        {!isDailyPsych && (
          <div className="flex items-center justify-between gap-1.5 rounded-lg bg-[#0a0f1a] border border-slate-800 px-2 py-1.5 text-[10px]">
            <span className="text-slate-400 truncate" title={brollDir || 'channels/solo-builder/_broll/'}>
              Bank B-Roll: <b className="text-sky-300">{sharedBrolls.length} klip</b>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <input
                ref={brollUploadRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const res = await onUploadBroll?.(f);
                    if (res?.uploaded?.path && pickingSlotIdx !== null) {
                      updateReplace(pickingSlotIdx, { clip: res.uploaded.path });
                      setPickingSlotIdx(null);
                    }
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => brollUploadRef.current?.click()}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 font-bold border border-sky-500/30 cursor-pointer"
                title="Upload klip B-roll audioless ke folder bersama channels/solo-builder/_broll/"
              >
                <Upload className="w-2.5 h-2.5" /> Tambah
              </button>
              {brollDir && (
                <button
                  type="button"
                  onClick={() => onOpenFolder?.(brollDir)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold border border-slate-700 cursor-pointer"
                  title="Buka folder channels/solo-builder/_broll/"
                >
                  <FolderOpen className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {(!project.replaces || project.replaces.length === 0) && (
          <p className="text-[10px] text-slate-400 leading-snug">
            {isDailyPsych
              ? 'Tambahkan slot untuk mengganti segmen footage dengan klip Google Flow / stok.'
              : 'Klik "+ 0–3s" untuk menempel B-Roll wajah di awal video (menimpa detik 0–3, lalu lanjut ke Hasil HTML).'}
          </p>
        )}

        <div className="space-y-2">
          {(project.replaces || []).map((rep, idx) => (
            <div key={idx} className="rounded-lg bg-[#0a0f1a] border border-slate-800 p-2 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-amber-300">
                  {!isDailyPsych && idx === 0 ? 'B-Roll Hook #1' : `Slot #${idx + 1}`}
                </span>
                <button
                  type="button"
                  onClick={() => removeReplaceSlot(idx)}
                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  title="Hapus slot"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="text-[10px] text-slate-400">
                  Start (dtk)
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={rep.start}
                    onChange={(e) => updateReplace(idx, { start: Number(e.target.value) })}
                    className="mt-0.5 w-full font-mono-num rounded bg-[#161b22] border border-slate-700 px-2 py-1 text-[11px] text-white"
                  />
                </label>
                <label className="text-[10px] text-slate-400">
                  End (dtk)
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={rep.end}
                    onChange={(e) => updateReplace(idx, { end: Number(e.target.value) })}
                    className="mt-0.5 w-full font-mono-num rounded bg-[#161b22] border border-slate-700 px-2 py-1 text-[11px] text-white"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickingSlotIdx(idx)}
                  title={
                    rep.clip
                      ? 'Hover untuk preview • Klik untuk ganti klip dari Galeri Thumbnail'
                      : 'Klik untuk pilih klip dari Galeri Thumbnail'
                  }
                  className={`w-10 h-15 rounded-md overflow-hidden border shrink-0 transition cursor-pointer ${
                    rep.clip
                      ? 'border-amber-400/60 hover:border-amber-300'
                      : 'border-dashed border-slate-700 hover:border-sky-400'
                  }`}
                >
                  <ClipVideoThumb clipPath={rep.clip} className="w-full h-full" />
                </button>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div
                    className={`text-[10px] font-bold truncate ${
                      rep.clip ? 'text-slate-100' : 'text-slate-500 italic'
                    }`}
                    title={rep.clip || 'Belum ada klip dipilih'}
                  >
                    {rep.clip ? prettyClipName(rep.clip) : 'Belum ada klip dipilih'}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPickingSlotIdx(idx)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-500/35 text-[10px] font-extrabold cursor-pointer"
                    >
                      <Film className="w-3 h-3" />
                      {rep.clip ? 'Ganti' : 'Pilih Thumbnail'}
                    </button>
                    <input
                      ref={(el) => {
                        fileRefs.current[idx] = el;
                      }}
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        await onUploadClipForSlot(idx, f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileRefs.current[idx]?.click()}
                      className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 shrink-0 cursor-pointer"
                      title="Upload klip khusus untuk slot ini (.mp4)"
                    >
                      <Upload className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {rep.clip && (
                <div className="pt-1.5 border-t border-slate-800/80 space-y-2">
                  {/* B-Roll Clip In-Point Trim (Mulai dari detik ke-berapa di file klip asli) */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Potong Klip B-Roll (Mulai)</span>
                      <span className="font-mono-num text-emerald-300 font-bold">
                        {Number(rep.clipStart || 0).toFixed(1)}s →{' '}
                        {(Number(rep.clipStart || 0) + Math.max(0, Number(rep.end || 0) - Number(rep.start || 0))).toFixed(1)}s
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min="0"
                        max="30"
                        step="0.1"
                        value={Number(rep.clipStart || 0)}
                        onChange={(e) => updateReplace(idx, { clipStart: Math.max(0, Number(e.target.value)) })}
                        className="flex-1 accent-emerald-400"
                      />
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={Number(rep.clipStart || 0)}
                        onChange={(e) => updateReplace(idx, { clipStart: Math.max(0, Number(e.target.value)) })}
                        className="w-16 font-mono-num rounded bg-[#161b22] border border-slate-700 px-1.5 py-0.5 text-[10px] text-white text-right"
                        title="Detik mulai di dalam file video B-Roll asli"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Framing (agar wajah aman dari Hook)</span>
                    {(Number(rep.zoom || 1) !== 1 || Number(rep.offsetY || 0) !== 0 || Number(rep.clipStart || 0) !== 0) && (
                      <button
                        type="button"
                        onClick={() => updateReplace(idx, { zoom: 1.0, offsetY: 0, clipStart: 0 })}
                        className="text-[9px] text-sky-400 hover:text-sky-300 font-bold cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[9px] text-slate-400 space-y-0.5">
                      <div className="flex justify-between">
                        <span>Zoom</span>
                        <span className="font-mono-num text-amber-300">{Number(rep.zoom || 1).toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="1.6"
                        step="0.05"
                        value={Number(rep.zoom || 1)}
                        onChange={(e) => updateReplace(idx, { zoom: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </label>
                    <label className="text-[9px] text-slate-400 space-y-0.5">
                      <div className="flex justify-between">
                        <span>Geser Y</span>
                        <span className="font-mono-num text-amber-300">{Math.round(Number(rep.offsetY || 0))}px</span>
                      </div>
                      <input
                        type="range"
                        min="-240"
                        max="240"
                        step="10"
                        value={Math.round(Number(rep.offsetY || 0))}
                        onChange={(e) => updateReplace(idx, { offsetY: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Visual Thumbnail Gallery Modal */}
      {pickingSlotIdx !== null && activePickingSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPickingSlotIdx(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0b101b] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0d1220] shrink-0">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-100 truncate">
                  {!isDailyPsych && pickingSlotIdx === 0
                    ? `Pilih B-Roll Wajah (${activePickingSlot.start}s – ${activePickingSlot.end}s)`
                    : `Pilih Klip Visual Slot #${pickingSlotIdx + 1} (${activePickingSlot.start}s – ${activePickingSlot.end}s)`}
                </div>
                <div className="text-[11px] text-slate-400">
                  Arahkan kursor ke thumbnail untuk preview gerakan • Klik kartu untuk langsung memasang klip
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!isDailyPsych && (
                  <button
                    type="button"
                    onClick={() => brollUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 border border-sky-500/40 text-xs font-bold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" /> Upload ke Bank _broll/
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const slotToUpload = pickingSlotIdx;
                    setPickingSlotIdx(null);
                    fileRefs.current[slotToUpload]?.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Upload Khusus Slot Ini
                </button>
                <button
                  type="button"
                  onClick={() => setPickingSlotIdx(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {galleryOptions.length === 0 ? (
                <div className="h-52 flex flex-col items-center justify-center gap-3 text-center text-xs text-slate-400">
                  <Film className="w-9 h-9 text-slate-600" />
                  <div className="space-y-1">
                    <div className="font-bold text-slate-200">
                      {isDailyPsych
                        ? 'Belum ada klip video di folder clips/ atau assets/.'
                        : 'Belum ada klip B-Roll (.mp4) di folder channels/solo-builder/_broll/.'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Upload klip wajah 9:16 audioless (3–4 detik) sekarang — thumbnail otomatis muncul di galeri ini.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isDailyPsych && (
                      <button
                        type="button"
                        onClick={() => brollUploadRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" /> Upload B-Roll ke _broll/
                      </button>
                    )}
                    {brollDir && !isDailyPsych && (
                      <button
                        type="button"
                        onClick={() => onOpenFolder?.(brollDir)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" /> Buka Folder _broll/
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {galleryOptions.map((opt) => {
                    const isSelected = activePickingSlot.clip === opt.path;
                    return (
                      <button
                        key={opt.path}
                        type="button"
                        onClick={() => {
                          updateReplace(pickingSlotIdx, { clip: opt.path });
                          setPickingSlotIdx(null);
                        }}
                        className={`rounded-xl overflow-hidden bg-[#111827] border text-left flex flex-col transition cursor-pointer group ${
                          isSelected
                            ? 'border-emerald-400 ring-2 ring-emerald-400/50'
                            : 'border-slate-800 hover:border-amber-400'
                        }`}
                      >
                        <div className="relative aspect-[9/14] w-full bg-black overflow-hidden">
                          <ClipVideoThumb clipPath={opt.path} className="w-full h-full" />
                          <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between text-[9px] font-extrabold pointer-events-none">
                            <span className={`px-1.5 py-0.5 rounded ${opt.badgeClass}`}>{opt.group}</span>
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
                            {prettyClipName(opt.path)}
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
    </>
  );
}
