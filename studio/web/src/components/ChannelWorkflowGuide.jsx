import { CheckCircle2, Circle, ListChecks, X, RotateCcw, Sparkles } from 'lucide-react';
import { CHANNEL_PROFILES } from './ChannelLauncher.jsx';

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
    subtitle: 'Alur Dokumenter 16:9 (70% Footage Arsip + 30% Animasi 2D ala Depth Theory) — YouTube Tier-1',
    steps: [
      {
        id: 'script-vo',
        title: 'Script 15 Menit & VO per Section',
        detail: 'Tulis naskah ±15.000 kar → generate 11 section VO ElevenLabs (Alistair 1.00 / 50% / 75% / 0%) ke folder vo/.',
      },
      {
        id: 'whisper',
        title: 'Auto-Merge VO & Whisper Transcript',
        detail: 'Jalankan: node tools/prep-longform-vo.mjs <epDir> → otomatis dapat vo-master.wav, chapters.txt, words.json & subtitles.srt.',
      },
      {
        id: 'timeline',
        title: 'Susun Timeline EDL (70/30 + SFX)',
        detail: 'Petakan beat 4–7 detik dari transcript-timed.txt: 70% footage arsip, 30% animasi 2D editorial, + cue SFX selektif.',
      },
      {
        id: 'assets',
        title: 'Kurasi Footage Arsip & Render Animasi 16:9',
        detail: 'Ambil klip/foto domain publik (Prelinger/NARA/LoC) + render klip animasi 2D 1920×1080 + cek Contact Sheet QA.',
      },
      {
        id: 'assemble',
        title: 'Uji Cold Open 60 dtk → Render Full 1080p',
        detail: 'Mix visual + BGM Scott Buckley (-24 dB ducking, -15 LUFS) + SFX. Validasi 60 detik pertama dulu, baru render penuh.',
      },
      {
        id: 'publish',
        title: 'Thumbnail 16:9 & Publish YouTube',
        detail: 'Buat Thumbnail B/W + 1 aksen merah, upload Unlisted → tempel chapters.txt + kredit CC-BY 4.0 Scott Buckley → Publish.',
      },
    ],
  },
};

export default function ChannelWorkflowGuide({
  channel,
  slug,
  checkedMap = {},
  onToggleStep,
  onResetSteps,
  onClose,
}) {
  const wf = CHANNEL_WORKFLOWS[channel];
  const profile = CHANNEL_PROFILES[channel];
  if (!wf || !profile) return null;

  const total = wf.steps.length;
  const doneCount = wf.steps.filter((s) => Boolean(checkedMap[s.id])).length;
  const pct = Math.round((doneCount / total) * 100);

  return (
    <div className="shrink-0 border-b border-slate-800/90 bg-linear-to-r from-[#0b1324] via-[#0d1629] to-[#0b1324] px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${profile.badgeClass}`}>
            <ListChecks className="w-3.5 h-3.5" />
            WORKFLOW {profile.label.toUpperCase()}
          </span>
          <span className="text-xs text-slate-300 truncate hidden md:inline">{wf.subtitle}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 text-[11px] font-mono-num text-slate-300">
            <span className="text-slate-400">Progress{slug ? ` (${slug})` : ''}:</span>
            <span className="font-extrabold text-emerald-300">{doneCount}/{total}</span>
            <div className="w-20 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {doneCount > 0 && (
            <button
              type="button"
              onClick={onResetSteps}
              title="Reset centang workflow episode ini"
              className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Sembunyikan Workflow Guide (bisa dibuka lagi di header)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Sembunyikan
          </button>
        </div>
      </div>

      {/* Horizontal 6-step cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        {wf.steps.map((step, idx) => {
          const done = Boolean(checkedMap[step.id]);
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onToggleStep(step.id)}
              className={`text-left rounded-xl p-2.5 border transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                done
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : 'bg-[#080d18]/90 border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <span
                  className={`text-[10px] font-mono-num font-extrabold px-1.5 py-0.5 rounded ${
                    done
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {idx + 1}
                </span>
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-600 shrink-0" />
                )}
              </div>
              <div>
                <div className={`text-[11px] font-bold leading-snug ${done ? 'text-emerald-200 line-through decoration-emerald-500/60' : 'text-slate-100'}`}>
                  {step.title}
                </div>
                <div className="text-[10px] text-slate-400 leading-snug mt-0.5 line-clamp-3">
                  {step.detail}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {doneCount === total && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
          <Sparkles className="w-3.5 h-3.5" />
          Semua langkah selesai! Episode siap publish.
        </div>
      )}
    </div>
  );
}
