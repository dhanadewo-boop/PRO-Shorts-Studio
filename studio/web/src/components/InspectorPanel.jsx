import {
  Type,
  Subtitles,
  Music2,
  Rocket,
  Save,
  CheckCircle2,
} from 'lucide-react';
import FontPicker from './FontPicker.jsx';
import ReplaceSlotSection from './ReplaceSlotSection.jsx';
import { HOOK_STYLES, HOOK_ANIMS, defaultHookBadge } from '../hookStyles.js';

const CAP_POSITIONS = [
  { id: 'top', label: 'Top', y: 340 },
  { id: 'upper-mid', label: 'Upper-Mid', y: 640 },
  { id: 'lower-mid', label: 'Lower-Mid', y: 1330 },
  { id: 'bottom', label: 'Bottom', y: 1580 },
];

export default function InspectorPanel({
  project,
  assets,
  clips,
  brollClips,
  brollDir,
  fonts,
  isDirty,
  isBusy,
  busyLabel,
  hasFinalOutput,
  isFinalUpToDate,
  onChangeProject,
  onSaveProject,
  onUploadClipForSlot,
  onUploadBroll,
  onOpenFolder,
  onRenderClean,
  onRenderFinal,
}) {
  if (!project) return null;

  const isDailyPsych = project.channel === 'daily-psychology';
  const fontList = fonts?.length
    ? fonts
    : [{ id: 'Be Vietnam Pro Bold', label: 'Be Vietnam Pro Bold (Signature)' }];

  const updateField = (key, value) => {
    onChangeProject({ ...project, [key]: value });
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#0b101b] border-l border-slate-800/80">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800/80 bg-[#0d1117] shrink-0">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
          Finishing Inspector
        </span>
        <button
          onClick={onSaveProject}
          disabled={!isDirty || isBusy}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition ${
            isDirty
              ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
              : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Save className="w-3.5 h-3.5" />
          {isDirty ? 'Simpan' : 'Tersimpan'}
        </button>
      </div>

      {/* Scrollable Settings */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* 1. Teks Hook Besar */}
        <section className="rounded-xl bg-[#111827]/90 border border-slate-800 p-3 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
            <Type className="w-4 h-4 text-sky-400" />
            <span>Teks Hook Besar (Awal Video)</span>
          </div>
          <textarea
            rows={2}
            value={project.hook || ''}
            onChange={(e) => updateField('hook', e.target.value)}
            placeholder={
              isDailyPsych
                ? 'mis. OTAKMU MENOLAK SUARAMU (pakai Enter untuk atur baris)'
                : 'mis. STOP REKAP MANUAL DI WA (pakai Enter untuk atur baris)'
            }
            className="w-full rounded-lg bg-[#0a0f1a] border border-slate-700/80 px-2.5 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-400 resize-none"
          />

          {/* 6 Variasi Gaya Hook Viral (Daily Psych & Solo Builder) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Gaya Hook Viral</span>
              <span className="text-[10px] text-sky-300 font-semibold">
                {HOOK_STYLES.find((s) => s.id === (project.hookStyle || 'brush'))?.label || 'Brush Viral'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {HOOK_STYLES.map((st) => {
                const active = (project.hookStyle || 'brush') === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => updateField('hookStyle', st.id)}
                    title={st.desc}
                    className={`px-1.5 py-1.5 rounded-lg text-[10px] font-extrabold border transition cursor-pointer truncate ${
                      active
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400 ring-1 ring-sky-400/40'
                        : 'bg-[#0a0f1a] text-slate-400 border-slate-800 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Animasi Masuk + Badge Tag (bila Alert Badge / Glass Card) */}
          {(project.hookStyle || 'brush') !== 'classic' && (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1">
                {HOOK_ANIMS.map((an) => {
                  const active = (project.hookAnim || 'pop') === an.id;
                  return (
                    <button
                      key={an.id}
                      type="button"
                      onClick={() => updateField('hookAnim', an.id)}
                      className={`px-1.5 py-1 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-amber-400/20 text-amber-200 border-amber-400/60'
                          : 'bg-[#0a0f1a] text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {an.label}
                    </button>
                  );
                })}
              </div>

              {['alert-pill', 'glass-card'].includes(project.hookStyle || 'brush') && (
                <div className="space-y-1">
                  <input
                    type="text"
                    value={project.hookBadge || ''}
                    onChange={(e) => updateField('hookBadge', e.target.value)}
                    placeholder={`Label Badge (default: ${defaultHookBadge(project.channel)})`}
                    className="w-full rounded-lg bg-[#0a0f1a] border border-slate-700/80 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <div className="flex flex-wrap gap-1">
                    {(isDailyPsych
                      ? ['FAKTA OTAK', 'PSIKOLOGI', 'TAHUKAH KAMU']
                      : ['SOLO BUILDER', 'TANPA RIBET', 'OTOMASI UMKM']
                    ).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => updateField('hookBadge', preset)}
                        className="px-1.5 py-0.5 rounded bg-slate-800/90 hover:bg-slate-700 text-[9px] font-bold text-slate-300 border border-slate-700 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-7">
              <FontPicker
                label="Font Hook"
                value={project.hookFont || 'Be Vietnam Pro Bold'}
                fonts={fontList}
                sampleText={project.hook?.trim() ? project.hook.trim().slice(0, 22) : 'Kenapa Kita Menunda?'}
                sampleClassName="text-white"
                onChange={(id) => updateField('hookFont', id)}
              />
            </div>
            <label className="col-span-5 space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Ukuran</span>
                <span className="font-mono-num text-sky-300">{project.hookSize ?? 66}px</span>
              </div>
              <input
                type="range"
                min="36"
                max="96"
                step="2"
                value={project.hookSize ?? 66}
                onChange={(e) => updateField('hookSize', Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Durasi Hook</span>
                <span className="font-mono-num text-sky-300">{Number(project.hookDur ?? 3).toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="6.0"
                step="0.1"
                value={project.hookDur ?? 3.0}
                onChange={(e) => updateField('hookDur', Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Posisi Y</span>
                <span className="font-mono-num text-sky-300">{project.hookY ?? 250}px</span>
              </div>
              <input
                type="range"
                min="160"
                max="420"
                step="5"
                value={project.hookY ?? 250}
                onChange={(e) => updateField('hookY', Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </label>
          </div>
        </section>

        {/* 2. Auto-Caption */}
        <section className="rounded-xl bg-[#111827]/90 border border-slate-800 p-3 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
            <Subtitles className="w-4 h-4 text-yellow-400" />
            <span>Auto-Caption (words.json)</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => onChangeProject({ ...project, capMode: 'single', capSize: project.capSize === 62 ? 78 : (project.capSize ?? 78) })}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                (project.capMode || 'single') === 'single'
                  ? 'bg-yellow-400/20 text-yellow-300 border-yellow-400/50'
                  : 'bg-[#0a0f1a] text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              1 Kata Kuning
            </button>
            <button
              onClick={() => onChangeProject({ ...project, capMode: 'group', capSize: project.capSize === 78 ? 62 : (project.capSize ?? 62) })}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                project.capMode === 'group'
                  ? 'bg-yellow-400/20 text-yellow-300 border-yellow-400/50'
                  : 'bg-[#0a0f1a] text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              3 Kata Group
            </button>
          </div>

          <div className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-7">
              <FontPicker
                label="Font Caption"
                value={project.capFont || 'Be Vietnam Pro Bold'}
                fonts={fontList}
                sampleText="Avoidance Behavior"
                sampleClassName="text-yellow-300"
                onChange={(id) => updateField('capFont', id)}
              />
            </div>
            <label className="col-span-5 space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Ukuran</span>
                <span className="font-mono-num text-yellow-300">{project.capSize ?? 78}px</span>
              </div>
              <input
                type="range"
                min="40"
                max="116"
                step="2"
                value={project.capSize ?? 78}
                onChange={(e) => updateField('capSize', Number(e.target.value))}
                className="w-full accent-yellow-400"
              />
            </label>
          </div>

          <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0a0f1a] border border-slate-800 cursor-pointer">
            <span className="text-[11px] font-semibold text-slate-300">Efek Glow Kuning (Matikan jika ingin outline bersih)</span>
            <input
              type="checkbox"
              checked={project.capGlow !== false}
              onChange={(e) => updateField('capGlow', e.target.checked)}
              className="accent-yellow-400 ml-2"
            />
          </label>

          <div>
            <div className="text-[11px] text-slate-400 mb-1">Posisi Caption</div>
            <div className="grid grid-cols-2 gap-1.5">
              {CAP_POSITIONS.map((pos) => (
                <button
                  key={pos.id}
                  onClick={() => updateField('capPos', pos.id)}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                    (project.capPos || 'lower-mid') === pos.id
                      ? 'bg-blue-600/25 text-blue-200 border-blue-500/60'
                      : 'bg-[#0a0f1a] text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span>{pos.label}</span>
                  <span className="font-mono-num text-[10px] opacity-70">y{pos.y}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Opacity Caption</span>
              <span className="font-mono-num text-yellow-300">{project.capOpacity ?? 100}%</span>
            </div>
            <input
              type="range"
              min="25"
              max="100"
              step="5"
              value={project.capOpacity ?? 100}
              onChange={(e) => updateField('capOpacity', Number(e.target.value))}
              className="w-full accent-yellow-400"
            />
          </label>
        </section>

        {/* 3. BGM & Audio Mix */}
        <section className="rounded-xl bg-[#111827]/90 border border-slate-800 p-3 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
            <Music2 className="w-4 h-4 text-emerald-400" />
            <span>BGM &amp; Audio Mixing</span>
          </div>

          {project.useVideoAudio ? (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2.5 text-[11px] text-emerald-200 leading-relaxed">
              Mode <b>Video Jadi</b> aktif — audio VO &amp; BGM yang sudah ada di dalam file MP4 dipertahankan utuh (hanya menambahkan Hook &amp; Auto-Caption).
            </div>
          ) : !project.bgmPath ? (
            <div className="rounded-lg bg-[#0a0f1a] border border-slate-800 p-2.5 text-[11px] text-slate-400 leading-relaxed">
              Belum ada BGM dipilih. Upload atau pilih file <b>Backsound / BGM</b> di panel kiri untuk memunculkan waveform BGM, penggeser awalan, dan pengaturan volume di Live Edit.
            </div>
          ) : (
            <>
              <label className="block space-y-1">
                <div className="flex justify-between items-center text-[11px] text-slate-400">
                  <span>Volume BGM (0–100%)</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={Math.round(Number(project.bgmVol ?? 0.2) * 100)}
                      onChange={(e) => {
                        const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                        updateField('bgmVol', Number((pct / 100).toFixed(2)));
                      }}
                      className="w-14 font-mono-num text-right rounded bg-[#0a0f1a] border border-slate-700 px-1.5 py-0.5 text-[11px] text-emerald-300"
                    />
                    <span className="font-mono-num text-emerald-300">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={Number(project.bgmVol ?? 0.2)}
                  onChange={(e) => updateField('bgmVol', Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between items-center text-[11px] text-slate-400">
                  <span>Mulai BGM (Skip Awalan)</span>
                  <span className="font-mono-num text-emerald-300">
                    {Number(project.bgmStart ?? 0).toFixed(1)}s
                  </span>
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={Number(project.bgmStart ?? 0)}
                  onChange={(e) => updateField('bgmStart', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full font-mono-num rounded-lg bg-[#0a0f1a] border border-slate-700 px-2.5 py-1.5 text-xs text-emerald-200"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Fade Out</span>
                    <span className="font-mono-num text-emerald-300">{Number(project.fadeOut ?? 2).toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="5"
                    step="0.2"
                    value={project.fadeOut ?? 2.0}
                    onChange={(e) => updateField('fadeOut', Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Pad Akhir</span>
                    <span className="font-mono-num text-emerald-300">{Number(project.padEnd ?? 0.4).toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1.5"
                    step="0.1"
                    value={project.padEnd ?? 0.4}
                    onChange={(e) => updateField('padEnd', Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </label>
              </div>
            </>
          )}
        </section>

        {/* 4. Slot Replace Klip khusus Daily Psychology (Solo Builder B-Roll Wajah ada di Panel 1 kiri) */}
        {isDailyPsych && (
          <ReplaceSlotSection
            project={project}
            assets={assets}
            clips={clips}
            brollClips={brollClips}
            brollDir={brollDir}
            onChangeProject={onChangeProject}
            onUploadClipForSlot={onUploadClipForSlot}
            onUploadBroll={onUploadBroll}
            onOpenFolder={onOpenFolder}
          />
        )}
      </div>

      {/* Primary Action Footer */}
      <div className="p-3.5 border-t border-slate-800/80 bg-[#0d1117] shrink-0 space-y-1.5">
        <button
          onClick={onRenderFinal}
          disabled={isBusy || isFinalUpToDate}
          title={
            isFinalUpToDate
              ? 'Video final sudah sesuai dengan parameter saat ini. Ubah parameter untuk render ulang.'
              : 'Render Final MP4'
          }
          className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl font-extrabold text-sm transition ${
            isFinalUpToDate
              ? 'bg-slate-800/90 text-emerald-300/85 border border-emerald-500/30 cursor-not-allowed'
              : 'bg-linear-to-r from-blue-600 via-sky-500 to-emerald-500 hover:brightness-110 text-white shadow-[0_8px_28px_rgba(37,99,235,0.45)] disabled:opacity-50 cursor-pointer'
          }`}
        >
          {isFinalUpToDate ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Rocket className="w-4 h-4" />}
          {isBusy && busyLabel === 'finish'
            ? 'Sedang Render Final MP4...'
            : isFinalUpToDate
            ? 'Sudah Dirender Final'
            : hasFinalOutput
            ? 'Render Ulang Final MP4'
            : 'Render Final MP4'}
        </button>
        {isFinalUpToDate && (
          <div className="text-[10px] text-center text-slate-500">
            Ubah parameter atau caption untuk mengaktifkan render ulang.
          </div>
        )}
      </div>
    </div>
  );
}

