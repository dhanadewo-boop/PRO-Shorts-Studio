import { useRef } from 'react';
import { Image, Upload, Sparkles, Crosshair, AlertTriangle, Play } from 'lucide-react';
import { mediaUrl } from '../api.js';

export default function ThumbnailPanel({
  project,
  thumbnailFile,
  outputs = [],
  mainVideoReady,
  currentTime,
  isBusy,
  onChangeProject,
  onUploadThumbBg,
  onGenerateThumbnail,
  onRenderScene,
}) {
  const fileRef = useRef(null);
  const t = project?.thumbnail || {};
  const isDailyPsych = project?.channel === 'daily-psychology';
  const reqFrameTime = Number(t.frameTime ?? 4.0);

  const hasCustomBg = Boolean(t.bgPath);
  const hitsClipSlot =
    (Array.isArray(project?.replaces) &&
      project.replaces.some(
        (r) => r?.clip && reqFrameTime >= Number(r.start || 0) && reqFrameTime <= Number(r.end || 0)
      )) ||
    (Array.isArray(project?.beats) &&
      project.beats.some(
        (b) => b?.clip && reqFrameTime >= Number(b.start || 0) && reqFrameTime <= Number(b.end || 0)
      ));
  const hasMainVideo =
    typeof mainVideoReady === 'boolean'
      ? mainVideoReady
      : Boolean(
          project?.videoPath &&
            Array.isArray(outputs) &&
            outputs.some(
              (o) =>
                o?.path &&
                o.path.toLowerCase() === String(project.videoPath).toLowerCase() &&
                Number(o.size || 0) > 1024
            )
        );
  const missingVideoBg = !hasCustomBg && !hitsClipSlot && !hasMainVideo;
  const blockedTooltip =
    'Video HTML (Clean MP4) belum dirender — klik "Render HTML" dulu agar frame video bisa diambil, atau Upload Foto manual.';

  const updateThumb = (patch) => {
    onChangeProject({
      ...project,
      thumbnail: { ...t, ...patch },
    });
  };

  return (
    <div className="grid grid-cols-12 gap-4 p-4 h-full min-h-0 overflow-y-auto">
      {/* Form Controls */}
      <div className="col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
            <Image className="w-4 h-4 text-yellow-400" />
            <span>
              {isDailyPsych
                ? 'Generator Thumbnail 9:16 Bahasa Indonesia (Chrome CDP)'
                : 'Generator Thumbnail 9:16 — Solo Builder (Chrome CDP)'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 rounded-xl bg-[#111827] border border-slate-800 p-3">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-yellow-300">Baris 1 (Banner Kuning)</span>
            <input
              type="text"
              value={t.line1 || ''}
              onChange={(e) => updateThumb({ line1: e.target.value })}
              placeholder={isDailyPsych ? 'mis. Kenapa Kita' : 'mis. JAM 08:00 PAS'}
              className="w-full rounded-lg bg-[#0a0f1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-white">Baris 2 (Teks Putih Besar)</span>
            <input
              type="text"
              value={t.line2 || ''}
              onChange={(e) => updateThumb({ line2: e.target.value })}
              placeholder={isDailyPsych ? 'mis. Menunda Balas' : 'mis. BOT WA KIRIM'}
              className="w-full rounded-lg bg-[#0a0f1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-rose-300">Baris 3 (Banner Merah-Koral)</span>
            <input
              type="text"
              value={t.line3 || ''}
              onChange={(e) => updateThumb({ line3: e.target.value })}
              placeholder={isDailyPsych ? 'mis. Pesan Seseorang?' : 'mis. LAPORAN KE BOS'}
              className="w-full rounded-lg bg-[#0a0f1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-sky-300">
              {isDailyPsych
                ? 'Badge Fenomena Psikologi (Kanan Bawah)'
                : 'Badge Utama / Highlight (Kanan Bawah)'}
            </span>
            <input
              type="text"
              value={t.badge || ''}
              onChange={(e) => updateThumb({ badge: e.target.value })}
              placeholder={
                isDailyPsych ? 'mis. Ini karena Avoidance Behavior!' : 'mis. 0 KETIKAN ADMIN'
              }
              className="w-full rounded-lg bg-[#0a0f1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
        </div>

        <div className="rounded-xl bg-[#111827] border border-slate-800 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-300">
              Background: {t.bgPath ? t.bgPath.split(/[\\/]/).pop() : 'Frame dari Video Utama'}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) await onUploadThumbBg(f);
                  e.target.value = '';
                }}
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 border border-slate-700"
              >
                <Upload className="w-3 h-3" /> Upload Foto
              </button>
              {t.bgPath && (
                <button
                  onClick={() => updateThumb({ bgPath: '' })}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-400"
                >
                  Pakai Video
                </button>
              )}
            </div>
          </div>

          {missingVideoBg && (
            <div className="flex items-start justify-between gap-2.5 rounded-lg bg-amber-500/10 border border-amber-500/35 px-2.5 py-2 text-[11px] text-amber-200">
              <div className="flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-300">Belum bisa ambil frame video:</span>{' '}
                  Clean MP4 belum dirender. Jalankan <span className="font-semibold text-white">Render HTML</span> dulu{' '}
                  <span className="text-amber-300/80">(atau klik Upload Foto di atas untuk pakai gambar manual)</span>.
                </div>
              </div>
              {project?.scenePath && onRenderScene && (
                <button
                  onClick={onRenderScene}
                  disabled={isBusy}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] disabled:opacity-50"
                >
                  <Play className="w-3 h-3 fill-current" /> Render HTML
                </button>
              )}
            </div>
          )}

          {!t.bgPath && (
            <div className="flex items-center gap-2">
              <label className="flex-1 text-[11px] text-slate-400">
                Detik Frame Video
                <input
                  type="number"
                  step="0.2"
                  min="0"
                  value={t.frameTime ?? 4.0}
                  onChange={(e) => updateThumb({ frameTime: Number(e.target.value) })}
                  className="mt-0.5 w-full font-mono-num rounded bg-[#0a0f1a] border border-slate-700 px-2 py-1 text-xs text-white"
                />
              </label>
              <button
                onClick={() => updateThumb({ frameTime: Number(currentTime.toFixed(1)) })}
                disabled={missingVideoBg}
                title={missingVideoBg ? blockedTooltip : `Set frame thumbnail ke detik ${currentTime.toFixed(1)}s`}
                className="mt-4 flex items-center gap-1 px-2.5 py-1.5 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-[11px] font-semibold border border-sky-500/35 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Crosshair className="w-3.5 h-3.5" /> Ambil {currentTime.toFixed(1)}s
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!t.noBrain}
                onChange={(e) => updateThumb({ noBrain: !e.target.checked })}
                className="accent-sky-400"
              />
              Tampilkan Ilustrasi Otak Neural + Panah
            </label>

            <div className="relative group" title={missingVideoBg ? blockedTooltip : ''}>
              <button
                onClick={onGenerateThumbnail}
                disabled={isBusy || missingVideoBg}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-extrabold text-xs shadow disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isBusy ? 'Merender...' : 'Generate Thumbnail 9:16'}
              </button>
              {missingVideoBg && !isBusy && (
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full right-0 mb-2 w-64 rounded-lg bg-slate-950 border border-amber-400/50 px-3 py-2 text-[11px] leading-snug text-amber-200 shadow-2xl z-30">
                  {blockedTooltip}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Preview Result */}
      <div className="col-span-5 flex flex-col items-center justify-center rounded-xl bg-[#0a0f1a] border border-slate-800 p-3">
        {thumbnailFile ? (
          <img
            src={mediaUrl(thumbnailFile.path, thumbnailFile.mtime)}
            alt="Thumbnail 9:16"
            className="max-h-105 w-auto rounded-lg shadow-2xl ring-1 ring-slate-700 object-contain"
          />
        ) : (
          <div className="text-center text-slate-500 text-xs space-y-2">
            <Image className="w-10 h-10 mx-auto opacity-40" />
            <div>Belum ada thumbnail_9x16.png</div>
          </div>
        )}
      </div>
    </div>
  );
}

