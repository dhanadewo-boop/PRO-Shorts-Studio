import { CheckCircle2, Circle, ListChecks, X, RotateCcw, Sparkles } from 'lucide-react';
import { CHANNEL_PROFILES } from './ChannelLauncher.jsx';
import { decorateChannel } from '../channelUtils.js';

export const CHANNEL_WORKFLOWS = {
  'daily-psychology': {
    subtitle: 'Alur produksi cepat 18–24 detik (4 beat + seamless loop) — YouTube Shorts & FB Reels',
    steps: [
      {
        id: 'idea',
        title: 'Ide Anti-Duplikat & 4 Beat',
        detail: 'Pilih fenomena psikologi nyata yang belum pernah dibahas, susun 4 beat (Hook → Fakta → Mekanisme → Loop).',
      },
      {
        id: 'script-vo',
        title: 'Script 40–50 Kata & VO ElevenLabs',
        detail: 'Tulis script padat tanpa intro santai, generate VO Mahaputra, lalu upload/pilih di Panel Kiri.',
      },
      {
        id: 'align',
        title: 'Trim Hening & Whisper Align',
        detail: 'Jalankan Trim Hening + Align Whisper agar words.json akurat untuk sinkronisasi caption & beat.',
      },
      {
        id: 'visual',
        title: 'Kurasi 3–4 Klip & Assemble',
        detail: 'Ambil 3–4 klip 6 detik (Google Flow / Stock Picker), susun di tab Beat Assembler → Assemble Raw MP4.',
      },
      {
        id: 'finish',
        title: 'Finishing + Thumbnail 9:16',
        detail: 'Atur Hook, Caption, BGM, dan SFX di Inspector → Render Final MP4 + generate Thumbnail 9:16.',
      },
      {
        id: 'publish',
        title: 'Publish Pack (YT Shorts & FB Reels)',
        detail: 'Buka Publish Pack untuk copy Judul, Deskripsi, Hashtag → Upload YT Shorts dulu, lalu re-upload FB Reels (<2 mnt).',
      },
    ],
  },
  'solo-builder': {
    subtitle: 'Alur Mode B (3 detik Face-Hook tanpa jargon + 18–20 detik Demo HTML) — FB Pribadi & TikTok',
    steps: [
      {
        id: 'idea',
        title: 'Pilih Pilar Mingguan UMKM',
        detail: 'Tentukan masalah admin nyata (rekap chat, faktur, stok) tanpa istilah teknis rumit.',
      },
      {
        id: 'script-vo',
        title: 'Script Mode B & VO ElevenLabs',
        detail: 'Tulis naskah ~50 kata (hook 3 detik + demo solusi + CTA komentar) dan siapkan file VO MP3.',
      },
      {
        id: 'scene',
        title: 'Render HTML Scene & B-Roll Wajah 0–3s',
        detail: 'Pilih file scenes/*.html → klik Render HTML, lalu masukkan klip B-Roll wajah di slot 0–3 detik.',
      },
      {
        id: 'align',
        title: 'Whisper Align & Cek Kata',
        detail: 'Jalankan Align Whisper untuk mengunci timing caption dan penempatan efek suara.',
      },
      {
        id: 'finish',
        title: 'Finishing (Hook, Caption, BGM, SFX UI)',
        detail: 'Pasang BGM minimal tech + SFX UI (Clipwing Studio/Mechanical) → klik Render Final MP4.',
      },
      {
        id: 'publish',
        title: 'Publish + Pinned Comment Jasa Setup',
        detail: 'Buka Publish Pack → upload ke FB Pribadi & TikTok, pasang Pinned Comment pemicu share & jasa setup UMKM.',
      },
    ],
  },
  'reel-economy': {
    subtitle: 'Dokumenter 16:9 YouTube Tier-1 (0% Reuse • NO Auto-Caption • Antigravity Produksi → Web App Screening & Revisi)',
    steps: [
      {
        id: 'script-vo',
        title: 'Ide, Script & Fact-Check',
        detail: 'Brainstorm topik anti-duplikat, tulis naskah ±15 menit + Fact-Check angka & kutipan bareng Antigravity.',
      },
      {
        id: 'whisper',
        title: 'ElevenLabs API + Trim + Align',
        detail: 'Jalankan tools/gen-reel-vo.mjs (Sanitizer hemat kredit + Dry-Run + potong hening awal/akhir + align.py per bab).',
      },
      {
        id: 'timeline',
        title: 'Produksi 0% Reuse (Antigravity)',
        detail: 'Susun EDL 0% visual reuse (foto + 35mm + animasi 2D variatif + 7 emphasis + SFX sinkron + 5 BGM Act) & render bab.',
      },
      {
        id: 'assets',
        title: 'Screening per Bab & Revisi',
        detail: 'Tonton tiap bab di Screening Room 16:9 → tulis catatan (umum / detik) ke review-notes.json → Approve ✓ semua bab.',
      },
      {
        id: 'assemble',
        title: 'Render Final (~200 MB) + .SRT',
        detail: 'Klik Render Final (crossfade BGM 3,0 dtk + vinyl bed menerus + auto chapters.txt & Soft-CC subtitles-en.srt).',
      },
      {
        id: 'publish',
        title: 'Thumbnail 16:9 & Publish Pack',
        detail: 'Buat Thumbnail 16:9 kontras tinggi, copy Publish Pack (Hook + Chapters + Sources + CC-BY 4.0) → jadwalkan Minggu 21 WIB.',
      },
    ],
  },
};

export default function ChannelWorkflowGuide({
  channel,
  channelConfig = null,
  slug,
  checkedMap = {},
  onToggleStep,
  onResetSteps,
  onClose,
}) {
  const wf = channelConfig?.workflow?.steps?.length ? channelConfig.workflow : CHANNEL_WORKFLOWS[channel];
  const profile = channelConfig ? decorateChannel(channelConfig) : CHANNEL_PROFILES[channel];
  if (!wf || !profile || !wf.steps?.length) return null;

  const total = wf.steps.length;
  const doneCount = wf.steps.filter((s) => Boolean(checkedMap[s.id])).length;
  const pct = Math.round((doneCount / total) * 100);

  return (
    <div className="shrink-0 border-b border-slate-800/90 bg-[#0b1324] px-3 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
      {/* Compact channel badge + 1-row clickable step pills */}
      <div className="flex items-center gap-1.5 min-w-0">
        <span
          title={wf.subtitle}
          className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${profile.badgeClass}`}
        >
          <ListChecks className="w-3 h-3" />
          {profile.label}
        </span>

        <div className="flex items-center gap-1 overflow-x-auto">
          {wf.steps.map((step, idx) => {
            const done = Boolean(checkedMap[step.id]);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onToggleStep(step.id)}
                title={`${idx + 1}. ${step.title} — ${step.detail}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold transition shrink-0 cursor-pointer ${
                  done
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 line-through decoration-emerald-500/60'
                    : 'bg-[#080d18] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                ) : (
                  <span className="font-mono-num text-[9px] text-slate-400 font-bold">{idx + 1}.</span>
                )}
                <span className="max-w-32 truncate">{step.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact right progress + controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {doneCount === total ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-300 px-1.5 py-0.5 rounded bg-emerald-500/15">
            <Sparkles className="w-3 h-3" /> Siap!
          </span>
        ) : (
          <div className="flex items-center gap-1.5 text-[10px] font-mono-num text-slate-400">
            <span className="font-extrabold text-emerald-300">{doneCount}/{total}</span>
            <div className="w-12 h-1 rounded-full bg-slate-800 overflow-hidden hidden sm:block">
              <div className="h-full bg-emerald-400 transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        {doneCount > 0 && (
          <button
            type="button"
            onClick={onResetSteps}
            title={`Reset centang workflow${slug ? ` (${slug})` : ''}`}
            className="p-1 rounded text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          title="Sembunyikan baris Workflow (bisa dibuka lagi di header)"
          className="p-1 rounded text-slate-500 hover:text-white hover:bg-slate-800 transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
