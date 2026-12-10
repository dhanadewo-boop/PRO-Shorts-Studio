import { useRef, useState } from 'react';
import {
  Type,
  Subtitles,
  Music2,
  Rocket,
  Save,
  CheckCircle2,
  Volume2,
  Play,
  Plus,
  Trash2,
  FolderOpen,
  History,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import FontPicker from './FontPicker.jsx';
import SfxPickerModal from './SfxPickerModal.jsx';
import { HOOK_STYLES, HOOK_ANIMS, defaultHookBadge } from '../hookStyles.js';
import { CAP_SCOPE_OPTIONS, resolveCapScope } from '../channelUtils.js';
import { mediaUrl } from '../api.js';

const CAP_POSITIONS = [
  { id: 'top', label: 'Top', y: 340 },
  { id: 'upper-mid', label: 'Upper-Mid', y: 640 },
  { id: 'lower-mid', label: 'Lower-Mid', y: 1330 },
  { id: 'bottom', label: 'Bottom', y: 1580 },
];

export default function InspectorPanel({
  project,
  channelConfig = null,
  assets,
  clips,
  brollClips,
  brollDir,
  sfxList,
  sfxDir,
  currentTime,
  fonts,
  isDirty,
  isBusy,
  busyLabel,
  hasFinalOutput,
  isFinalUpToDate,
  onChangeProject,
  onSaveProject,
  channelDefaults,
  onApplyChannelDefaults,
  onUploadClipForSlot,
  onUploadBroll,
  onOpenFolder,
  onRenderClean,
  onRenderFinal,
}) {
  const previewAudioRef = useRef(null);
  const [pickingSfxIdx, setPickingSfxIdx] = useState(null);
  const [hookExpandedSolo, setHookExpandedSolo] = useState(false);
  if (!project) return null;

  const isDailyPsych = channelConfig
    ? channelConfig.blueprint === 'shorts-stock'
    : project.channel === 'daily-psychology';
  const isSolo = channelConfig
    ? channelConfig.blueprint === 'shorts-html'
    : project.channel === 'solo-builder';
  const hookCollapsedByDefault = channelConfig
    ? channelConfig.preferences?.hookEnabled === false
    : isSolo;
  const showHookBody = !hookCollapsedByDefault || hookExpandedSolo || Boolean(project.hook?.trim());
  const hookBadgePresets =
    Array.isArray(channelConfig?.preferences?.hookBadgePresets) && channelConfig.preferences.hookBadgePresets.length > 0
      ? channelConfig.preferences.hookBadgePresets
      : isDailyPsych
        ? ['FAKTA OTAK', 'PSIKOLOGI', 'TAHUKAH KAMU']
        : ['SOLO BUILDER', 'TANPA RIBET', 'OTOMASI UMKM'];
  const defaultBadgeForChannel =
    channelConfig?.preferences?.hookBadge || defaultHookBadge(project.channel);
  const hookPlaceholder =
    channelConfig?.preferences?.hookPlaceholder ||
    (isDailyPsych
      ? 'mis. OTAKMU MENOLAK SUARAMU (pakai Enter untuk atur baris)'
      : 'mis. STOP REKAP MANUAL DI WA (pakai Enter untuk atur baris)');
  const fontList = fonts?.length
    ? fonts
    : [{ id: 'Be Vietnam Pro Bold', label: 'Be Vietnam Pro Bold (Signature)' }];
  const availableSfx = sfxList || [];

  const updateField = (key, value) => {
    onChangeProject({ ...project, [key]: value });
  };

  const playSfxPreview = (sfxName, vol = 0.65) => {
    const found = availableSfx.find((s) => s.name === sfxName);
    if (!found) return;
    try {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
      const audio = new Audio(mediaUrl(found.path));
      audio.volume = Math.max(0.05, Math.min(1, Number(vol ?? 0.65)));
      previewAudioRef.current = audio;
      audio.play().catch(() => {});
    } catch {
      // ignore playback error
    }
  };

  const sfxCues = Array.isArray(project.sfxCues) ? project.sfxCues : [];
  const addSfxAtPlayhead = () => {
    const preferred =
      availableSfx.find((s) => s.name === 'earshot/whoosh-cinematic')?.name ||
      availableSfx.find((s) => s.name.startsWith('earshot/'))?.name ||
      availableSfx[0]?.name ||
      'pop';
    const newTime = Number((currentTime || 0).toFixed(2));
    const newCue = { time: newTime, name: preferred, vol: 0.45 };
    const next = [...sfxCues, newCue].sort((a, b) => a.time - b.time);
    const insertedIdx = next.indexOf(newCue);
    updateField('sfxCues', next);
    setPickingSfxIdx(insertedIdx >= 0 ? insertedIdx : next.length - 1);
  };
  const updateSfxCue = (idx, patch) => {
    updateField(
      'sfxCues',
      sfxCues.map((c, i) => (i === idx ? { ...c, ...patch } : c))
    );
  };
  const removeSfxCue = (idx) => {
    updateField(
      'sfxCues',
      sfxCues.filter((_, i) => i !== idx)
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#0b101b] border-l border-slate-800/80">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-800/80 bg-[#0d1117] shrink-0 gap-1.5">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-300 truncate">
          Inspector
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {channelDefaults?.updatedFromSlug && channelDefaults.updatedFromSlug !== project.slug && (
            <button
              type="button"
              onClick={onApplyChannelDefaults}
              disabled={isBusy}
              title={`Salin preferensi Hook, Auto-Caption & BGM (termasuk detik mulai) dari episode terakhir: ${channelDefaults.updatedFromSlug}`}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold bg-violet-500/15 hover:bg-violet-500/30 text-violet-300 border border-violet-500/35 transition cursor-pointer disabled:opacity-45"
            >
              <History className="w-3 h-3" />
              Preset Terakhir
            </button>
          )}
          <button
            onClick={onSaveProject}
            disabled={!isDirty || isBusy}
            title="Simpan perubahan episode & otomatis jadikan preferensi default untuk project baru di channel ini"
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
      </div>

      {/* Scrollable Settings */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* 1. Teks Hook Besar (default terlipat 1 baris di Solo Builder jika kosong) */}
        <section className="rounded-xl bg-[#111827]/90 border border-slate-800 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-200">
            <div className="flex items-center gap-2 min-w-0">
              <Type className={`w-4 h-4 shrink-0 ${showHookBody ? 'text-sky-400' : 'text-slate-500'}`} />
              <span className="truncate">
                {hookCollapsedByDefault && !showHookBody ? 'Teks Hook Besar (Opsional — B-Roll Awal)' : 'Teks Hook Besar (Awal Video)'}
              </span>
            </div>
            {hookCollapsedByDefault && (
              <button
                type="button"
                onClick={() => setHookExpandedSolo((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 border border-slate-700 cursor-pointer shrink-0"
              >
                {showHookBody ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {showHookBody ? 'Lipat' : 'Buka'}
              </button>
            )}
          </div>
          {showHookBody && (
            <>
          <textarea
            rows={2}
            value={project.hook || ''}
            onChange={(e) => updateField('hook', e.target.value)}
            placeholder={hookPlaceholder}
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
                    placeholder={`Label Badge (default: ${defaultBadgeForChannel})`}
                    className="w-full rounded-lg bg-[#0a0f1a] border border-slate-700/80 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <div className="flex flex-wrap gap-1">
                    {hookBadgePresets.map((preset) => (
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
            </>
          )}
        </section>

        {/* 2. Auto-Caption */}
        {(() => {
          const capEnabled =
            project.capEnabled !== false &&
            project.capMode !== 'off' &&
            project.capMode !== 'none';
          const toggleCap = () => {
            if (capEnabled) {
              onChangeProject({ ...project, capEnabled: false });
            } else {
              const nextMode =
                project.capMode === 'off' || project.capMode === 'none'
                  ? 'single'
                  : (project.capMode || 'single');
              onChangeProject({ ...project, capEnabled: true, capMode: nextMode });
            }
          };
          return (
        <section className="rounded-xl bg-[#111827]/90 border border-slate-800 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-200">
            <div className="flex items-center gap-2">
              <Subtitles className={`w-4 h-4 ${capEnabled ? 'text-yellow-400' : 'text-slate-500'}`} />
              <span>Auto-Caption (words.json)</span>
            </div>
            <div className="flex items-center gap-1.5">
              {capEnabled && resolveCapScope(project) !== 'all' && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  {CAP_SCOPE_OPTIONS.find((o) => o.id === resolveCapScope(project))?.shortLabel || 'CUSTOM'}
                </span>
              )}
              <button
                type="button"
                onClick={toggleCap}
                title={capEnabled ? 'Matikan Auto-Caption (mis. saat video sudah punya Banner Instruksi)' : 'Nyalakan Auto-Caption'}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide border transition ${
                  capEnabled
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
                }`}
              >
                {capEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {!capEnabled ? (
            <div className="rounded-lg bg-[#0a0f1a] border border-slate-800/90 px-2.5 py-2 text-[11px] text-slate-400 leading-relaxed">
              Auto-Caption dimatikan — tidak ada subtitle yang dibakar ke video (cocok untuk tutorial Full-Screen Office yang sudah memakai <span className="text-yellow-300 font-semibold">Banner Instruksi</span>).
            </div>
          ) : (
            <>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => onChangeProject({ ...project, capEnabled: true, capMode: 'single', capSize: project.capSize === 62 ? 78 : (project.capSize ?? 78) })}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                (project.capMode || 'single') === 'single'
                  ? 'bg-yellow-400/20 text-yellow-300 border-yellow-400/50'
                  : 'bg-[#0a0f1a] text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              1 Kata Kuning
            </button>
            <button
              onClick={() => onChangeProject({ ...project, capEnabled: true, capMode: 'group', capSize: project.capSize === 78 ? 62 : (project.capSize ?? 62) })}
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
            <span className="text-[11px] font-semibold text-slate-300">Efek Glow Kuning (Outline bersih jika mati)</span>
            <input
              type="checkbox"
              checked={project.capGlow !== false}
              onChange={(e) => updateField('capGlow', e.target.checked)}
              className="accent-yellow-400 ml-2"
            />
          </label>

          <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0a0f1a] border border-slate-800 cursor-pointer">
            <span className="text-[11px] font-semibold text-sky-200">Latar Pill Gelap (Kontras tinggi di B-Roll)</span>
            <input
              type="checkbox"
              checked={Boolean(project.capBox)}
              onChange={(e) => updateField('capBox', e.target.checked)}
              className="accent-sky-400 ml-2"
            />
          </label>

          {/* 5 Opsi Cakupan Auto-Caption (Full / B-Roll / Hook / CTA / Hook+CTA) */}
          {(() => {
            const curScope = resolveCapScope(project);
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Cakupan Caption</span>
                  <span className="text-[10px] text-amber-300 font-semibold">
                    {CAP_SCOPE_OPTIONS.find((o) => o.id === curScope)?.label || 'Semua Video'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {CAP_SCOPE_OPTIONS.map((opt) => {
                    const active = curScope === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onChangeProject({
                            ...project,
                            capScope: opt.id,
                            capBrollOnly: opt.id === 'broll',
                          })
                        }
                        title={opt.desc}
                        className={`px-1.5 py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer truncate ${
                          active
                            ? 'bg-amber-500/20 text-amber-200 border-amber-400/70'
                            : 'bg-[#0a0f1a] text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {['hook', 'cta', 'hook-cta'].includes(curScope) && (
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    {['hook', 'hook-cta'].includes(curScope) && (
                      <label className="space-y-0.5">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>Hook awal</span>
                          <span className="font-mono-num text-amber-300">{Number(project.capHookSec ?? 3.0).toFixed(1)}s</span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="8"
                          step="0.5"
                          value={project.capHookSec ?? 3.0}
                          onChange={(e) => updateField('capHookSec', Number(e.target.value))}
                          className="w-full accent-amber-400"
                        />
                      </label>
                    )}
                    {['cta', 'hook-cta'].includes(curScope) && (
                      <label className="space-y-0.5">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>CTA akhir</span>
                          <span className="font-mono-num text-amber-300">{Number(project.capCtaSec ?? 4.0).toFixed(1)}s</span>
                        </div>
                        <input
                          type="range"
                          min="1.5"
                          max="10"
                          step="0.5"
                          value={project.capCtaSec ?? 4.0}
                          onChange={(e) => updateField('capCtaSec', Number(e.target.value))}
                          className="w-full accent-amber-400"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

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
            </>
          )}
        </section>
          );
        })()}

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

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[#0a0f1a] border border-slate-800 cursor-pointer">
                  <span className="text-[10px] font-bold text-emerald-300">-14 LUFS</span>
                  <input
                    type="checkbox"
                    checked={project.loudnorm !== false}
                    onChange={(e) => updateField('loudnorm', e.target.checked)}
                    className="accent-emerald-400"
                    title="Broadcast Loudness Normalization (-14 LUFS standar Reels/TikTok/Shorts)"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[#0a0f1a] border border-slate-800 cursor-pointer">
                  <span className="text-[10px] font-bold text-emerald-300">Auto-Duck</span>
                  <input
                    type="checkbox"
                    checked={project.bgmDuck !== false}
                    onChange={(e) => updateField('bgmDuck', e.target.checked)}
                    className="accent-emerald-400"
                    title="BGM otomatis mengecil saat suara VO bicara (sidechain ducking)"
                  />
                </label>
              </div>
            </>
          )}
        </section>

        {/* 3B. SFX Mikro & Transisi B-Roll */}
        <section className="rounded-xl bg-[#111827]/90 border border-slate-800 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200 min-w-0">
              <Volume2 className="w-4 h-4 text-violet-400 shrink-0" />
              <span className="truncate">SFX Mikro ({availableSfx.length})</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={addSfxAtPlayhead}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-violet-500/20 hover:bg-violet-500/35 text-violet-200 border border-violet-500/40 cursor-pointer"
                title="Tambah SFX tepat di posisi playhead saat ini"
              >
                <Plus className="w-3 h-3" /> @{Number(currentTime || 0).toFixed(1)}s
              </button>
              {sfxDir && (
                <button
                  type="button"
                  onClick={() => onOpenFolder?.(sfxDir)}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                  title="Buka folder sfx/ untuk tambah file .wav/.mp3 custom"
                >
                  <FolderOpen className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {!isDailyPsych && (
            <div className="grid grid-cols-2 gap-1.5 items-center">
              <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[#0a0f1a] border border-slate-800 cursor-pointer">
                <span className="text-[10px] font-semibold text-violet-200">Auto-Whoosh</span>
                <input
                  type="checkbox"
                  checked={project.autoSfx !== false}
                  onChange={(e) => updateField('autoSfx', e.target.checked)}
                  className="accent-violet-400"
                  title="Otomatis tambahkan whoosh lembut di perpindahan B-Roll → Demo HTML"
                />
              </label>
              <label className="flex items-center justify-between px-2 py-1 rounded-lg bg-[#0a0f1a] border border-slate-800 text-[10px] text-slate-400">
                <span>Fade B-Roll</span>
                <input
                  type="number"
                  min="0"
                  max="0.5"
                  step="0.05"
                  value={Number(project.replaceFade ?? 0.15)}
                  onChange={(e) => updateField('replaceFade', Math.max(0, Math.min(0.5, Number(e.target.value) || 0)))}
                  className="w-11 font-mono-num text-right bg-transparent text-violet-300 font-bold focus:outline-none"
                />
              </label>
            </div>
          )}

          {sfxCues.length === 0 ? (
            <p className="text-[10px] text-slate-500 leading-snug">
              Klik <b>+ @playhead</b> untuk membuka SFX Browser ({availableSfx.length} suara <i>Earshot, Cinematic, Archival, Studio UI</i>) dengan preview 1-klik.
            </p>
          ) : (
            <div className="space-y-1.5">
              {/* Bulk Master Volume Control for ALL SFX cues at once */}
              {(() => {
                const avgVol =
                  sfxCues.reduce((acc, c) => acc + Number(c.vol ?? 0.45), 0) / Math.max(1, sfxCues.length);
                const scaleAllSfx = (delta) => {
                  updateField(
                    'sfxCues',
                    sfxCues.map((c) => ({
                      ...c,
                      vol: Number(Math.max(0.05, Math.min(1, Number(c.vol ?? 0.45) + delta)).toFixed(2)),
                    }))
                  );
                };
                const setAllSfxVol = (targetVol) => {
                  const v = Number(Math.max(0.05, Math.min(1, targetVol)).toFixed(2));
                  updateField(
                    'sfxCues',
                    sfxCues.map((c) => ({ ...c, vol: v }))
                  );
                };
                return (
                  <div className="rounded-lg bg-[#0a0f1a] border border-violet-500/30 p-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="font-bold text-violet-300">
                        Semua SFX ({sfxCues.length}) • Avg {Math.round(avgVol * 100)}%
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => scaleAllSfx(-0.1)}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold border border-slate-700 cursor-pointer"
                          title="Turunkan semua SFX -10% (jaga rasio antar suara)"
                        >
                          -10%
                        </button>
                        <button
                          type="button"
                          onClick={() => scaleAllSfx(0.1)}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold border border-slate-700 cursor-pointer"
                          title="Naikkan semua SFX +10% (jaga rasio antar suara)"
                        >
                          +10%
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="1"
                      step="0.05"
                      value={Number(avgVol.toFixed(2))}
                      onChange={(e) => setAllSfxVol(Number(e.target.value))}
                      className="w-full accent-violet-400"
                      title="Atur volume seluruh SFX sekaligus"
                    />
                  </div>
                );
              })()}
              {sfxCues.map((cue, idx) => {
                const sfxMeta = availableSfx.find((s) => s.name === cue.name);
                const shortName = String(cue.name || '').includes('/')
                  ? String(cue.name).split('/').slice(1).join('/')
                  : cue.name || 'Pilih SFX';
                const packTag = String(cue.name || '').includes('/')
                  ? String(cue.name).split('/')[0]
                  : '';
                return (
                  <div key={idx} className="rounded-lg bg-[#0a0f1a] border border-slate-800 p-1.5 flex items-center gap-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={cue.time}
                      onChange={(e) => updateSfxCue(idx, { time: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-12 font-mono-num rounded bg-[#161b22] border border-slate-700 px-1 py-1 text-[10px] text-amber-300 text-center shrink-0"
                      title="Detik muncul SFX"
                    />
                    <button
                      type="button"
                      onClick={() => setPickingSfxIdx(idx)}
                      title={`${cue.name || 'Pilih SFX'}${sfxMeta?.category ? ` (${sfxMeta.category})` : ''} — klik untuk buka SFX Browser`}
                      className="flex-1 min-w-0 flex items-center gap-1.5 rounded bg-[#161b22] hover:bg-[#1e2636] border border-slate-700 hover:border-violet-400/60 px-1.5 py-1 text-left transition cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3 text-violet-400 shrink-0" />
                      <span className="text-[10px] text-slate-200 font-semibold truncate flex-1">{shortName}</span>
                      {packTag && (
                        <span className="text-[8px] uppercase font-extrabold px-1 py-0.2 rounded bg-violet-500/20 text-violet-300 shrink-0">
                          {packTag}
                        </span>
                      )}
                    </button>
                    <input
                      type="number"
                      min="10"
                      max="150"
                      step="5"
                      value={Math.round(Number(cue.vol ?? 0.5) * 100)}
                      onChange={(e) => {
                        const pct = Math.max(10, Math.min(150, Number(e.target.value) || 50));
                        updateSfxCue(idx, { vol: Number((pct / 100).toFixed(2)) });
                      }}
                      className="w-10 font-mono-num rounded bg-[#161b22] border border-slate-700 px-1 py-1 text-[10px] text-violet-300 text-center shrink-0"
                      title="Volume SFX (%)"
                    />
                    <button
                      type="button"
                      onClick={() => playSfxPreview(cue.name, cue.vol)}
                      className="p-1 rounded bg-violet-500/20 hover:bg-violet-500/40 text-violet-200 shrink-0 cursor-pointer"
                      title="Dengarkan preview suara SFX"
                    >
                      <Play className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSfxCue(idx)}
                      className="p-1 rounded text-slate-500 hover:text-rose-400 shrink-0 cursor-pointer"
                      title="Hapus SFX"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <SfxPickerModal
        open={pickingSfxIdx !== null && Boolean(sfxCues[pickingSfxIdx])}
        sfxList={availableSfx}
        selectedName={pickingSfxIdx !== null ? sfxCues[pickingSfxIdx]?.name : ''}
        cueTime={pickingSfxIdx !== null ? Number(sfxCues[pickingSfxIdx]?.time) : undefined}
        sfxDir={sfxDir}
        onSelect={(name) => {
          if (pickingSfxIdx !== null) updateSfxCue(pickingSfxIdx, { name });
          setPickingSfxIdx(null);
        }}
        onClose={() => setPickingSfxIdx(null)}
        onOpenFolder={onOpenFolder}
      />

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

