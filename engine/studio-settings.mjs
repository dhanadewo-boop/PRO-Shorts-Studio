import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STUDIO_ROOT = path.resolve(__dirname, '..');
export const STUDIO_DATA_DIR = path.join(STUDIO_ROOT, '.studio-data');
export const SETTINGS_FILE = path.join(STUDIO_DATA_DIR, 'studio-settings.json');
export const ENV_FILE = path.join(STUDIO_ROOT, '.env');
export const ELEVENLABS_KEY_FILE = path.join(STUDIO_ROOT, 'elevenlabs-key.local.json');
export const YOUTUBE_OAUTH_FILE = path.join(STUDIO_DATA_DIR, 'youtube-oauth-client.json');

export const BLUEPRINT_TEMPLATES = {
  'shorts-stock': {
    id: 'shorts-stock',
    label: 'Shorts 9:16 (AI / Stock + Beat Assembler)',
    format: 'SHORTS 9:16',
    duration: '18–24 dtk',
    analyticsMode: 'youtube',
    defaultPreferences: {
      hookEnabled: true,
      hookStyle: 'brush',
      hookAnim: 'pop',
      hookBadge: 'FAKTA MENARIK',
      hookBadgePresets: ['FAKTA MENARIK', 'TAHUKAH KAMU', 'WAJIB TAHU'],
      hookFont: 'Be Vietnam Pro Bold',
      hookSize: 66,
      hookDur: 3.0,
      hookY: 250,
      hookPlaceholder: 'mis. KENAPA OTAK KITA SERING MENUNDA?',
      capEnabled: true,
      capMode: 'single',
      capScope: 'all',
      capHookSec: 3.0,
      capCtaSec: 4.0,
      capPos: 'lower-mid',
      capFont: 'Be Vietnam Pro Bold',
      capSize: 78,
      capOpacity: 100,
      capGlow: true,
      capBox: false,
      bgmPath: '',
      bgmVol: 0.2,
      bgmStart: 0,
      bgmDuck: true,
      loudnorm: true,
      autoSfx: true,
      replaceFade: 0.15,
      fadeOut: 2.0,
      padEnd: 0.4,
      defaultCtaText: '',
      defaultPinnedComment: '',
      defaultHashtags: '#shorts #edukasi',
      elAccount: '',
      elVoice: 'mahaputra',
      elSpeed: 1.08,
    },
    defaultWorkflow: {
      subtitle: 'Alur produksi cepat 18–24 detik (4 beat + seamless loop) — YouTube Shorts & Reels',
      steps: [
        { id: 'idea', title: 'Ide Anti-Duplikat & 4 Beat', detail: 'Tentukan topik menarik, susun 4 beat padat (Hook → Fakta → Mekanisme → Loop).' },
        { id: 'script-vo', title: 'Script 40–50 Kata & Voice Over', detail: 'Tulis naskah padat tanpa basa-basi, generate/upload file VO MP3.' },
        { id: 'align', title: 'Trim Hening & Whisper Align', detail: 'Jalankan Trim Hening + Align Whisper agar timing words.json akurat.' },
        { id: 'visual', title: 'Kurasi 3–4 Klip & Assemble', detail: 'Ambil 3–4 klip (AI Flow / Stock Picker), susun di Beat Assembler → Assemble.' },
        { id: 'finish', title: 'Finishing + Thumbnail 9:16', detail: 'Atur Hook, Caption, BGM, dan SFX di Inspector → Render Final MP4 + Thumbnail.' },
        { id: 'publish', title: 'Publish Pack & Upload', detail: 'Buka Publish Pack untuk copy Judul, Deskripsi, Hashtag & jadwal tayang.' },
      ],
    },
  },
  'shorts-html': {
    id: 'shorts-html',
    label: 'Shorts 9:16 (Demo HTML / Tutorial + B-Roll)',
    format: 'SHORTS 9:16',
    duration: '21–24 dtk',
    analyticsMode: 'csv',
    defaultPreferences: {
      hookEnabled: false,
      hookStyle: 'glass-card',
      hookAnim: 'pop',
      hookBadge: 'TIPS PRAKTIS',
      hookBadgePresets: ['TIPS PRAKTIS', 'TANPA RIBET', 'TUTORIAL CEPAT'],
      hookFont: 'Be Vietnam Pro Bold',
      hookSize: 66,
      hookDur: 3.0,
      hookY: 250,
      hookPlaceholder: 'mis. STOP REKAP MANUAL DI WA',
      capEnabled: true,
      capMode: 'single',
      capScope: 'hook-cta',
      capHookSec: 3.0,
      capCtaSec: 4.0,
      capPos: 'bottom',
      capFont: 'Be Vietnam Pro Bold',
      capSize: 78,
      capOpacity: 100,
      capGlow: true,
      capBox: true,
      bgmPath: '',
      bgmVol: 0.16,
      bgmStart: 0,
      bgmDuck: true,
      loudnorm: true,
      autoSfx: true,
      replaceFade: 0.15,
      fadeOut: 2.0,
      padEnd: 0.4,
      defaultCtaText: 'Komen "MAU" kalau butuh file latihannya gratis!',
      defaultPinnedComment: 'Mau file latihannya gratis? Cek link di bio atau komen di bawah!',
      defaultHashtags: '#tutorial #produktivitas #reels',
      elAccount: '',
      elVoice: 'mahaputra',
      elSpeed: 1.03,
    },
    defaultWorkflow: {
      subtitle: 'Alur 3 detik Face-Hook + 18–20 detik Demo HTML Interaktif + CTA Komentar',
      steps: [
        { id: 'idea', title: 'Pilih Masalah Nyata Audiens', detail: 'Tentukan 1 masalah konkret yang sering dialami audiens tanpa jargon rumit.' },
        { id: 'script-vo', title: 'Script ~50 Kata & Voice Over', detail: 'Tulis naskah (Hook 3 detik + Demo Solusi + CTA) dan siapkan file VO MP3.' },
        { id: 'scene', title: 'Render HTML Scene & B-Roll 0–3s', detail: 'Pilih scenes/*.html → Render HTML, lalu masukkan klip B-Roll di slot Hook/CTA.' },
        { id: 'align', title: 'Whisper Align & Cek Kata', detail: 'Jalankan Align Whisper untuk mengunci timing caption & efek suara.' },
        { id: 'finish', title: 'Finishing (Hook, Caption, BGM, SFX)', detail: 'Pasang BGM + SFX UI → klik Render Final MP4.' },
        { id: 'publish', title: 'Publish + Pinned Comment CTA', detail: 'Buka Publish Pack → upload ke platform target dan pasang Pinned Comment.' },
      ],
    },
  },
  'longform-doc': {
    id: 'longform-doc',
    label: 'Long-Form 16:9 (Dokumenter & Screening Room)',
    format: 'LONG-FORM 16:9',
    duration: '10–16 mnt',
    analyticsMode: 'youtube',
    defaultPreferences: {
      hookEnabled: false,
      hookStyle: 'classic',
      hookAnim: 'fade',
      hookBadge: '',
      hookBadgePresets: [],
      hookFont: 'Playfair Display Black',
      hookSize: 66,
      hookDur: 3.0,
      hookY: 250,
      hookPlaceholder: '',
      capEnabled: false,
      capMode: 'group',
      capScope: 'all',
      capHookSec: 3.0,
      capCtaSec: 5.0,
      capPos: 'bottom',
      capFont: 'Be Vietnam Pro Bold',
      capSize: 62,
      capOpacity: 100,
      capGlow: false,
      capBox: false,
      bgmPath: '',
      bgmVol: 0.14,
      bgmStart: 0,
      bgmDuck: true,
      loudnorm: true,
      autoSfx: false,
      replaceFade: 0.25,
      fadeOut: 3.0,
      padEnd: 0.6,
      defaultCtaText: '',
      defaultPinnedComment: '',
      defaultHashtags: '#documentary #history #economy',
      elAccount: '',
      elVoice: 'alistair',
      elSpeed: 1.0,
    },
    defaultWorkflow: {
      subtitle: 'Dokumenter 16:9 (0% Visual Reuse • Soft-CC .SRT • Screening Room & Revisi per Bab)',
      steps: [
        { id: 'script-vo', title: 'Ide, Script & Fact-Check', detail: 'Riset topik anti-duplikat, tulis naskah ±15 menit + Fact-Check angka & sumber.' },
        { id: 'whisper', title: 'Voice Over + Trim + Align per Bab', detail: 'Generate VO per bab, potong hening, dan align Whisper untuk sinkronisasi SFX & .SRT.' },
        { id: 'timeline', title: 'Produksi 0% Visual Reuse', detail: 'Susun EDL arsip + animasi 2D + emphasis + SFX + BGM dan render tiap bab.' },
        { id: 'assets', title: 'Screening per Bab & Revisi', detail: 'Tonton tiap bab di Screening Room 16:9 → tulis revisi ke review-notes.json → Approve.' },
        { id: 'assemble', title: 'Render Final + Chapters + .SRT', detail: 'Render Master YouTube + auto chapters.txt & Soft-CC subtitles.' },
        { id: 'publish', title: 'Thumbnail 16:9 & Publish Pack', detail: 'Buat Thumbnail 16:9 kontras tinggi, copy Publish Pack & jadwalkan tayang.' },
      ],
    },
  },
};

export const DEFAULT_CHANNELS = [
  {
    id: 'daily-psychology',
    builtIn: true,
    blueprint: 'shorts-stock',
    label: 'Daily Psychology',
    tagline: 'Psikologi Harian & Fenomena Otak',
    niche: 'Psikologi perilaku harian, bias kognitif, & fenomena otak manusia',
    audience: 'Audiens Indonesia 18–35 tahun, gaya bahasa padat, penasaran, tanpa intro basa-basi',
    language: 'id',
    format: 'SHORTS 9:16',
    duration: '18–24 dtk',
    platforms: 'YouTube Shorts • FB Reels',
    desc: 'Format padat 4 beat + seamless loop, visual terkontrol (Google Flow / Stock kurasi), finishing lokal + Thumbnail 9:16.',
    icon: 'brain',
    accent: 'amber',
    analyticsMode: 'youtube',
    schedule: {
      defaultTime: '14:00 WIB',
      platforms: 'YouTube Shorts (Utama) + Facebook Reels (<2 mnt)',
      slotHint: 'Target rutin 14:00 WIB (Tes 14 Hari)',
    },
    workflow: {
      subtitle: 'Alur produksi cepat 18–24 detik (4 beat + seamless loop) — YouTube Shorts & FB Reels',
      steps: [
        { id: 'idea', title: 'Ide Anti-Duplikat & 4 Beat', detail: 'Pilih fenomena psikologi nyata yang belum pernah dibahas, susun 4 beat (Hook → Fakta → Mekanisme → Loop).' },
        { id: 'script-vo', title: 'Script 40–50 Kata & VO ElevenLabs', detail: 'Tulis script padat tanpa intro santai, generate VO Mahaputra, lalu upload/pilih di Panel Kiri.' },
        { id: 'align', title: 'Trim Hening & Whisper Align', detail: 'Jalankan Trim Hening + Align Whisper agar words.json akurat untuk sinkronisasi caption & beat.' },
        { id: 'visual', title: 'Kurasi 3–4 Klip & Assemble', detail: 'Ambil 3–4 klip 6 detik (Google Flow / Stock Picker), susun di tab Beat Assembler → Assemble Raw MP4.' },
        { id: 'finish', title: 'Finishing + Thumbnail 9:16', detail: 'Atur Hook, Caption, BGM, dan SFX di Inspector → Render Final MP4 + generate Thumbnail 9:16.' },
        { id: 'publish', title: 'Publish Pack (YT Shorts & FB Reels)', detail: 'Buka Publish Pack untuk copy Judul, Deskripsi, Hashtag → Upload YT Shorts dulu, lalu re-upload FB Reels (<2 mnt).' },
      ],
    },
    preferences: {
      hookEnabled: true,
      hookStyle: 'brush',
      hookAnim: 'pop',
      hookBadge: 'FAKTA OTAK',
      hookBadgePresets: ['FAKTA OTAK', 'PSIKOLOGI', 'TAHUKAH KAMU'],
      hookFont: 'Be Vietnam Pro Bold',
      hookSize: 66,
      hookDur: 3.0,
      hookY: 250,
      hookPlaceholder: 'mis. OTAKMU MENOLAK SUARAMU (pakai Enter untuk atur baris)',
      capEnabled: true,
      capMode: 'single',
      capScope: 'all',
      capHookSec: 3.0,
      capCtaSec: 4.0,
      capPos: 'lower-mid',
      capFont: 'Be Vietnam Pro Bold',
      capSize: 78,
      capOpacity: 100,
      capGlow: true,
      capBox: false,
      bgmPath: '',
      bgmVol: 0.2,
      bgmStart: 0,
      bgmDuck: true,
      loudnorm: true,
      autoSfx: true,
      replaceFade: 0.15,
      fadeOut: 2.0,
      padEnd: 0.4,
      defaultCtaText: '',
      defaultPinnedComment: 'Pernah ngalamin efek ini juga? Tulis di komentar!',
      defaultHashtags: '#psikologi #faktaotak #dailypsychology #shorts',
      elAccount: 'el2',
      elVoice: 'mahaputra',
      elSpeed: 1.09,
    },
  },
  {
    id: 'solo-builder',
    builtIn: true,
    blueprint: 'shorts-html',
    label: 'Solo Builder',
    tagline: 'Tutorial Admin Kantor & Demo HTML Deterministik',
    niche: 'Tutorial praktis admin kantor (Excel, Word, PPT, PDF) & automasi UMKM tanpa jargon',
    audience: 'Admin kantor, staf operasional, & pemilik UMKM Indonesia — bahasa praktis langsung pakai',
    language: 'id',
    format: 'SHORTS 9:16',
    duration: '21–24 dtk',
    platforms: 'FB Pribadi • TikTok',
    desc: 'Mode B: 3 detik Face-Hook masalah admin tanpa jargon + 18–20 detik demo HTML interaktif + Pinned Comment File Latihan.',
    icon: 'terminal',
    accent: 'sky',
    analyticsMode: 'csv',
    schedule: {
      defaultTime: '19:00 WIB',
      platforms: 'Facebook Pribadi + TikTok (Tanpa Watermark)',
      slotHint: 'Hari kerja 19:00 WIB • Sabtu 08:30 & 19:00 WIB • Minggu 10:00/19:00 WIB',
    },
    workflow: {
      subtitle: 'Alur Mode B (3 detik Face-Hook tanpa jargon + 18–20 detik Demo HTML) — FB Pribadi & TikTok',
      steps: [
        { id: 'idea', title: 'Pilih Pilar Mingguan Admin/UMKM', detail: 'Tentukan masalah admin nyata (Excel, Word, PPT, PDF, rekap) tanpa istilah teknis rumit.' },
        { id: 'script-vo', title: 'Script Mode B & VO ElevenLabs', detail: 'Tulis naskah ~50 kata (hook 3 detik + demo solusi + CTA komentar) dan siapkan file VO MP3.' },
        { id: 'scene', title: 'Render HTML Scene & B-Roll Wajah 0–3s', detail: 'Pilih file scenes/*.html → klik Render HTML, lalu masukkan klip B-Roll wajah di slot 0–3 detik.' },
        { id: 'align', title: 'Whisper Align & Cek Kata', detail: 'Jalankan Align Whisper untuk mengunci timing caption dan penempatan efek suara.' },
        { id: 'finish', title: 'Finishing (Hook, Caption, BGM, SFX UI)', detail: 'Pasang BGM minimal tech + SFX UI (Clipwing Studio/Mechanical) → klik Render Final MP4.' },
        { id: 'publish', title: 'Publish + Pinned Comment File Latihan', detail: 'Buka Publish Pack → upload ke FB Pribadi & TikTok, pasang Pinned Comment link file latihan gratis.' },
      ],
    },
    preferences: {
      hookEnabled: false,
      hookStyle: 'glass-card',
      hookAnim: 'pop',
      hookBadge: 'SOLO BUILDER',
      hookBadgePresets: ['SOLO BUILDER', 'TANPA RIBET', 'ADMIN KANTOR'],
      hookFont: 'Be Vietnam Pro Bold',
      hookSize: 66,
      hookDur: 3.0,
      hookY: 250,
      hookPlaceholder: 'mis. STOP REKAP MANUAL DI EXCEL (pakai Enter untuk atur baris)',
      capEnabled: true,
      capMode: 'single',
      capScope: 'broll',
      capHookSec: 3.0,
      capCtaSec: 4.0,
      capPos: 'bottom',
      capFont: 'Be Vietnam Pro Bold',
      capSize: 78,
      capOpacity: 100,
      capGlow: true,
      capBox: true,
      bgmPath: '',
      bgmVol: 0.16,
      bgmStart: 0,
      bgmDuck: true,
      loudnorm: true,
      autoSfx: true,
      replaceFade: 0.15,
      fadeOut: 2.0,
      padEnd: 0.4,
      defaultCtaText: 'Simpan video ini biar nggak lupa pas butuh di kantor!',
      defaultPinnedComment: 'File latihan gratisnya bisa diunduh di link profil (Lynk.id) ya!',
      defaultHashtags: '#excel #adminkantor #tipsword #solobuilder #reels',
      elAccount: 'el2',
      elVoice: 'mahaputra',
      elSpeed: 1.03,
    },
  },
  {
    id: 'reel-economy',
    builtIn: true,
    blueprint: 'longform-doc',
    label: 'Reel Economy',
    tagline: 'Sejarah Ekonomi • Archival Noir × Modern Ledger',
    niche: 'Dokumenter sejarah ekonomi, finansial global, & krisis moneter bergaya Depth Theory',
    audience: 'Global Tier-1 (US, UK, CA, AU) berbahasa Inggris — editorial mendalam & terverifikasi',
    language: 'en',
    format: 'LONG-FORM 16:9',
    duration: '10–16 mnt',
    platforms: 'YouTube Global (Tier-1)',
    desc: 'Dokumenter 70% footage arsip domain publik + 30% animasi 2D editorial ala Depth Theory, VO Alistair, BGM Scott Buckley.',
    icon: 'landmark',
    accent: 'emerald',
    analyticsMode: 'youtube',
    schedule: {
      defaultTime: '21:00 – 22:00 WIB',
      platforms: 'YouTube 16:9 Long-Form (Tier-1 US + UK)',
      slotHint: 'Utama: Minggu 21:00 WIB (09:00 EST / 14:00 UTC) • Hindari Jum/Sab malam',
    },
    workflow: {
      subtitle: 'Dokumenter 16:9 YouTube Tier-1 (0% Reuse • NO Auto-Caption • Antigravity Produksi → Web App Screening & Revisi)',
      steps: [
        { id: 'script-vo', title: 'Ide, Script & Fact-Check', detail: 'Brainstorm topik anti-duplikat, tulis naskah ±15 menit + Fact-Check angka & kutipan bareng Antigravity.' },
        { id: 'whisper', title: 'ElevenLabs API + Trim + Align', detail: 'Jalankan tools/gen-reel-vo.mjs (Sanitizer hemat kredit + Dry-Run + potong hening awal/akhir + align.py per bab).' },
        { id: 'timeline', title: 'Produksi 0% Reuse (Antigravity)', detail: 'Susun EDL 0% visual reuse (foto + 35mm + animasi 2D variatif + 7 emphasis + SFX sinkron + 5 BGM Act) & render bab.' },
        { id: 'assets', title: 'Screening per Bab & Revisi', detail: 'Tonton tiap bab di Screening Room 16:9 → tulis catatan (umum / detik) ke review-notes.json → Approve ✓ semua bab.' },
        { id: 'assemble', title: 'Render Final (~200 MB) + .SRT', detail: 'Klik Render Final (crossfade BGM 3,0 dtk + vinyl bed menerus + auto chapters.txt & Soft-CC subtitles-en.srt).' },
        { id: 'publish', title: 'Thumbnail 16:9 & Publish Pack', detail: 'Buat Thumbnail 16:9 kontras tinggi, copy Publish Pack (Hook + Chapters + Sources + CC-BY 4.0) → jadwalkan Minggu 21 WIB.' },
      ],
    },
    preferences: {
      hookEnabled: false,
      hookStyle: 'classic',
      hookAnim: 'fade',
      hookBadge: '',
      hookBadgePresets: [],
      hookFont: 'Playfair Display Black',
      hookSize: 66,
      hookDur: 3.0,
      hookY: 250,
      hookPlaceholder: '',
      capEnabled: false,
      capMode: 'group',
      capScope: 'all',
      capHookSec: 3.0,
      capCtaSec: 5.0,
      capPos: 'bottom',
      capFont: 'Be Vietnam Pro Bold',
      capSize: 62,
      capOpacity: 100,
      capGlow: false,
      capBox: false,
      bgmPath: '',
      bgmVol: 0.14,
      bgmStart: 0,
      bgmDuck: true,
      loudnorm: true,
      autoSfx: false,
      replaceFade: 0.25,
      fadeOut: 3.0,
      padEnd: 0.6,
      defaultCtaText: '',
      defaultPinnedComment: '',
      defaultHashtags: '#economics #financialhistory #documentary',
      elAccount: 'el1',
      elVoice: 'alistair',
      elSpeed: 1.0,
    },
  },
];

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function sanitizeChannelId(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export function normalizeChannelConfig(input, fallbackBase = null) {
  const blueprintId = BLUEPRINT_TEMPLATES[input?.blueprint]
    ? input.blueprint
    : fallbackBase?.blueprint || 'shorts-stock';
  const bp = BLUEPRINT_TEMPLATES[blueprintId];
  const base = fallbackBase || {
    id: sanitizeChannelId(input?.id || input?.label || 'custom-channel'),
    builtIn: false,
    blueprint: blueprintId,
    label: input?.label || 'Channel Baru',
    tagline: '',
    niche: '',
    audience: '',
    language: blueprintId === 'longform-doc' ? 'en' : 'id',
    format: bp.format,
    duration: bp.duration,
    platforms: blueprintId === 'shorts-html' ? 'FB Reels • TikTok' : 'YouTube',
    desc: '',
    icon: blueprintId === 'shorts-html' ? 'terminal' : blueprintId === 'longform-doc' ? 'landmark' : 'sparkles',
    accent: 'violet',
    analyticsMode: bp.analyticsMode,
    schedule: {
      defaultTime: '19:00 WIB',
      platforms: blueprintId === 'longform-doc' ? 'YouTube 16:9' : 'YouTube Shorts / Reels',
      slotHint: '',
    },
    workflow: deepClone(bp.defaultWorkflow),
    preferences: deepClone(bp.defaultPreferences),
  };

  const prefs = {
    ...bp.defaultPreferences,
    ...(base.preferences || {}),
    ...(input?.preferences || {}),
  };
  // Backward-compat: if legacy capBrollOnly is true without explicit capScope
  if (input?.preferences?.capScope === undefined && input?.preferences?.capBrollOnly === true) {
    prefs.capScope = 'broll';
  }
  if (!['all', 'broll', 'hook', 'cta', 'hook-cta'].includes(prefs.capScope)) {
    prefs.capScope = 'all';
  }
  prefs.capBrollOnly = prefs.capScope === 'broll';
  if (!Array.isArray(prefs.hookBadgePresets)) {
    prefs.hookBadgePresets = String(prefs.hookBadgePresets || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const wfSteps = Array.isArray(input?.workflow?.steps) && input.workflow.steps.length > 0
    ? input.workflow.steps.map((s, idx) => ({
        id: sanitizeChannelId(s.id || `step-${idx + 1}`) || `step-${idx + 1}`,
        title: String(s.title || `Langkah ${idx + 1}`).trim(),
        detail: String(s.detail || '').trim(),
      }))
    : deepClone(base.workflow?.steps || bp.defaultWorkflow.steps);

  return {
    id: sanitizeChannelId(input?.id || base.id) || base.id,
    builtIn: Boolean(base.builtIn),
    blueprint: blueprintId,
    label: String(input?.label ?? base.label).trim() || base.label,
    tagline: String(input?.tagline ?? base.tagline ?? '').trim(),
    niche: String(input?.niche ?? base.niche ?? '').trim(),
    audience: String(input?.audience ?? base.audience ?? '').trim(),
    language: String(input?.language ?? base.language ?? 'id').trim() || 'id',
    format: String(input?.format ?? base.format ?? bp.format).trim() || bp.format,
    duration: String(input?.duration ?? base.duration ?? bp.duration).trim() || bp.duration,
    platforms: String(input?.platforms ?? base.platforms ?? '').trim(),
    desc: String(input?.desc ?? base.desc ?? '').trim(),
    icon: String(input?.icon ?? base.icon ?? 'sparkles').trim(),
    accent: String(input?.accent ?? base.accent ?? 'sky').trim(),
    analyticsMode: input?.analyticsMode === 'csv' || input?.analyticsMode === 'youtube'
      ? input.analyticsMode
      : base.analyticsMode || bp.analyticsMode,
    schedule: {
      defaultTime: String(input?.schedule?.defaultTime ?? base.schedule?.defaultTime ?? '19:00 WIB').trim(),
      platforms: String(input?.schedule?.platforms ?? base.schedule?.platforms ?? input?.platforms ?? base.platforms ?? '').trim(),
      slotHint: String(input?.schedule?.slotHint ?? base.schedule?.slotHint ?? '').trim(),
    },
    workflow: {
      subtitle: String(input?.workflow?.subtitle ?? base.workflow?.subtitle ?? bp.defaultWorkflow.subtitle).trim(),
      steps: wfSteps,
    },
    preferences: prefs,
  };
}

function readJsonSafe(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readLegacyChannelDefaults(channelId) {
  const fp = path.join(STUDIO_ROOT, 'channels', channelId, '_channel-defaults.json');
  const raw = readJsonSafe(fp, null);
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  const allowed = [
    'hookStyle', 'hookAnim', 'hookBadge', 'hookDur', 'hookY', 'hookFont', 'hookSize',
    'capEnabled', 'capMode', 'capScope', 'capHookSec', 'capCtaSec', 'capPos', 'capFont',
    'capSize', 'capOpacity', 'capGlow', 'capBox', 'capBrollOnly',
    'bgmPath', 'bgmVol', 'bgmStart', 'bgmDuck', 'loudnorm', 'autoSfx', 'replaceFade', 'fadeOut', 'padEnd',
  ];
  for (const k of allowed) {
    if (raw[k] !== undefined) out[k] = raw[k];
  }
  if (out.capScope === undefined && out.capBrollOnly !== undefined) {
    out.capScope = out.capBrollOnly ? 'broll' : 'all';
  }
  return { prefs: out, updatedAt: raw.updatedAt || '', updatedFromSlug: raw.updatedFromSlug || '' };
}

export function loadStudioSettings() {
  const saved = readJsonSafe(SETTINGS_FILE, {}) || {};
  const defaultById = Object.fromEntries(DEFAULT_CHANNELS.map((c) => [c.id, c]));
  const elRaw = readElevenLabsConfigRaw();
  const savedTime = saved.updatedAt ? new Date(saved.updatedAt).getTime() : 0;

  let channels;
  if (Array.isArray(saved.channels) && saved.channels.length > 0) {
    channels = saved.channels
      .filter((c) => c && c.id)
      .map((c) => normalizeChannelConfig(c, defaultById[c.id] || null));
  } else {
    channels = DEFAULT_CHANNELS.map((c) => normalizeChannelConfig(c, c));
  }

  // Auto-hydrate from each channel's _channel-defaults.json (when Settings hasn't been saved yet
  // OR when an episode updated _channel-defaults.json more recently than Settings)
  channels = channels.map((ch) => {
    const legacy = readLegacyChannelDefaults(ch.id);
    const legacyTime = legacy?.updatedAt ? new Date(legacy.updatedAt).getTime() : 0;
    const elAcc = elRaw.channelAccounts?.[ch.id];
    let nextPrefs = { ...(ch.preferences || {}) };
    if (legacy && (!savedTime || legacyTime > savedTime)) {
      nextPrefs = { ...nextPrefs, ...legacy.prefs };
      if (legacy.prefs.capScope === undefined && legacy.prefs.capBrollOnly !== undefined) {
        nextPrefs.capScope = legacy.prefs.capBrollOnly ? 'broll' : 'all';
      }
      nextPrefs.capBrollOnly = nextPrefs.capScope === 'broll';
    }
    if (!savedTime && elAcc) {
      nextPrefs.elAccount = elAcc;
    }
    return {
      ...ch,
      preferences: nextPrefs,
      lastDefaultsSource: legacy?.updatedFromSlug || '',
    };
  });

  return {
    version: 1,
    updatedAt: saved.updatedAt || '',
    workspaceName: String(saved.workspaceName || 'PRO VIDEO STUDIO').trim() || 'PRO VIDEO STUDIO',
    stockProviders: {
      useMptFallback: saved.stockProviders?.useMptFallback !== false,
    },
    engineOverrides: {
      paths: saved.engineOverrides?.paths && typeof saved.engineOverrides.paths === 'object'
        ? saved.engineOverrides.paths
        : {},
      whisper: saved.engineOverrides?.whisper && typeof saved.engineOverrides.whisper === 'object'
        ? saved.engineOverrides.whisper
        : {},
      video: saved.engineOverrides?.video && typeof saved.engineOverrides.video === 'object'
        ? saved.engineOverrides.video
        : {},
      safeZone: saved.engineOverrides?.safeZone && typeof saved.engineOverrides.safeZone === 'object'
        ? saved.engineOverrides.safeZone
        : {},
    },
    channels,
  };
}

export function saveStudioSettings(partial) {
  const current = loadStudioSettings();
  const next = {
    ...current,
    ...partial,
    stockProviders: {
      ...current.stockProviders,
      ...(partial.stockProviders || {}),
    },
    engineOverrides: {
      paths: { ...current.engineOverrides.paths, ...(partial.engineOverrides?.paths || {}) },
      whisper: { ...current.engineOverrides.whisper, ...(partial.engineOverrides?.whisper || {}) },
      video: { ...current.engineOverrides.video, ...(partial.engineOverrides?.video || {}) },
      safeZone: { ...current.engineOverrides.safeZone, ...(partial.engineOverrides?.safeZone || {}) },
    },
    channels: Array.isArray(partial.channels)
      ? partial.channels.map((c) => {
          const defaultBase = DEFAULT_CHANNELS.find((d) => d.id === c.id) || null;
          return normalizeChannelConfig(c, defaultBase);
        })
      : current.channels,
    updatedAt: new Date().toISOString(),
  };
  writeJsonAtomic(SETTINGS_FILE, next);
  return next;
}

export function getChannelsList() {
  return loadStudioSettings().channels;
}

export function getChannelConfig(channelId) {
  const list = getChannelsList();
  return list.find((c) => c.id === channelId) || null;
}

// =========================================================================
// Secret Masking & Local File Readers / Writers (.env, ElevenLabs, OAuth)
// =========================================================================

export function maskSecret(secret) {
  const s = String(secret || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

export function readEnvMap(envPath = ENV_FILE) {
  const map = {};
  if (!fs.existsSync(envPath)) return map;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (k) map[k] = v;
  }
  return map;
}

export function updateEnvKeys(updates = {}, envPath = ENV_FILE) {
  const existingLines = fs.existsSync(envPath)
    ? fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
    : [];

  const remaining = new Map();
  for (const [k, v] of Object.entries(updates)) {
    if (v === undefined) continue; // untouched
    remaining.set(k, String(v ?? '').trim());
  }

  const outLines = [];
  for (const line of existingLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      outLines.push(line);
      continue;
    }
    const eq = trimmed.indexOf('=');
    if (eq <= 0) {
      outLines.push(line);
      continue;
    }
    const key = trimmed.slice(0, eq).trim();
    if (remaining.has(key)) {
      const nextVal = remaining.get(key);
      remaining.delete(key);
      if (nextVal) {
        outLines.push(`${key}=${nextVal}`);
      }
      // if nextVal is empty string, remove the line cleanly
    } else {
      outLines.push(line);
    }
  }

  for (const [k, v] of remaining.entries()) {
    if (v) outLines.push(`${k}=${v}`);
  }

  // Trim trailing empty lines then add single newline
  while (outLines.length > 0 && outLines[outLines.length - 1] === '') {
    outLines.pop();
  }
  fs.writeFileSync(envPath, outLines.join('\n') + (outLines.length ? '\n' : ''), 'utf8');
}

export function readElevenLabsConfigRaw() {
  const raw = readJsonSafe(ELEVENLABS_KEY_FILE, {}) || {};
  return {
    apiKey: String(raw.apiKey || '').trim(),
    defaultVoice: String(raw.defaultVoice || 'alistair').trim(),
    accounts: raw.accounts && typeof raw.accounts === 'object' ? { ...raw.accounts } : {},
    channelAccounts: raw.channelAccounts && typeof raw.channelAccounts === 'object' ? { ...raw.channelAccounts } : {},
    voices: raw.voices && typeof raw.voices === 'object' ? deepClone(raw.voices) : {},
  };
}

export function getElevenLabsConfigSafe() {
  const raw = readElevenLabsConfigRaw();
  return {
    hasDefaultApiKey: Boolean(raw.apiKey),
    defaultApiKeyMasked: maskSecret(raw.apiKey),
    defaultVoice: raw.defaultVoice,
    accounts: Object.entries(raw.accounts).map(([name, key]) => ({
      name,
      hasKey: Boolean(String(key || '').trim()),
      masked: maskSecret(key),
    })),
    channelAccounts: raw.channelAccounts,
    voices: raw.voices,
  };
}

export function updateElevenLabsConfig(patch = {}) {
  const cur = readElevenLabsConfigRaw();

  // Default apiKey: undefined = keep, '' = clear, non-empty = set
  if (patch.apiKey !== undefined) {
    cur.apiKey = String(patch.apiKey || '').trim();
  }
  if (patch.defaultVoice !== undefined) {
    cur.defaultVoice = String(patch.defaultVoice || 'alistair').trim();
  }

  // Accounts: array of { name, apiKey? (only overwrite if provided), remove? } OR map
  if (Array.isArray(patch.accounts)) {
    const nextAccounts = {};
    for (const acc of patch.accounts) {
      const name = sanitizeChannelId(acc?.name || '');
      if (!name) continue;
      if (acc.remove) continue;
      if (acc.apiKey !== undefined && String(acc.apiKey).trim() !== '') {
        nextAccounts[name] = String(acc.apiKey).trim();
      } else if (cur.accounts[name]) {
        nextAccounts[name] = cur.accounts[name];
      }
    }
    cur.accounts = nextAccounts;
  }

  if (patch.channelAccounts && typeof patch.channelAccounts === 'object') {
    const nextRouting = {};
    for (const [ch, accName] of Object.entries(patch.channelAccounts)) {
      const cleanAcc = String(accName || '').trim();
      if (cleanAcc) nextRouting[ch] = cleanAcc;
    }
    cur.channelAccounts = nextRouting;
  }

  if (patch.voices && typeof patch.voices === 'object') {
    const nextVoices = {};
    for (const [vKey, vVal] of Object.entries(patch.voices)) {
      const cleanKey = sanitizeChannelId(vKey);
      if (!cleanKey || !vVal) continue;
      nextVoices[cleanKey] = {
        voiceId: String(vVal.voiceId || '').trim(),
        modelId: String(vVal.modelId || 'eleven_multilingual_v2').trim(),
        stability: Number.isFinite(Number(vVal.stability)) ? Number(vVal.stability) : 0.5,
        similarity_boost: Number.isFinite(Number(vVal.similarity_boost)) ? Number(vVal.similarity_boost) : 0.75,
        style: Number.isFinite(Number(vVal.style)) ? Number(vVal.style) : 0,
      };
    }
    cur.voices = nextVoices;
  }

  // Preserve extra fields if any existed
  const existingFull = readJsonSafe(ELEVENLABS_KEY_FILE, {}) || {};
  const merged = {
    ...existingFull,
    apiKey: cur.apiKey,
    defaultVoice: cur.defaultVoice,
    accounts: cur.accounts,
    channelAccounts: cur.channelAccounts,
    voices: cur.voices,
  };
  writeJsonAtomic(ELEVENLABS_KEY_FILE, merged);
  return getElevenLabsConfigSafe();
}

export function getYouTubeOAuthSafe() {
  const raw = readJsonSafe(YOUTUBE_OAUTH_FILE, null);
  const cfg = raw?.web || raw?.installed || null;
  if (!cfg?.client_id || !cfg?.client_secret) {
    return { configured: false, clientIdMasked: '', redirectUri: '', filePath: YOUTUBE_OAUTH_FILE };
  }
  const redirectUri =
    (Array.isArray(cfg.redirect_uris) && cfg.redirect_uris.find((u) => u.includes('localhost:4321'))) ||
    cfg.redirect_uris?.[0] ||
    'http://localhost:4321/api/youtube/oauth/callback';
  return {
    configured: true,
    clientIdMasked: maskSecret(cfg.client_id),
    redirectUri,
    filePath: YOUTUBE_OAUTH_FILE,
  };
}

export function saveYouTubeOAuthJson(rawTextOrObj) {
  const parsed = typeof rawTextOrObj === 'string'
    ? JSON.parse(rawTextOrObj.replace(/^\uFEFF/, ''))
    : rawTextOrObj;
  const cfg = parsed?.web || parsed?.installed;
  if (!cfg?.client_id || !cfg?.client_secret) {
    throw new Error('JSON OAuth tidak valid — harus berisi objek "web" atau "installed" dengan client_id dan client_secret.');
  }
  writeJsonAtomic(YOUTUBE_OAUTH_FILE, parsed);
  return getYouTubeOAuthSafe();
}

export function exportShareableTemplate() {
  const settings = loadStudioSettings();
  return {
    templateVersion: 1,
    exportedAt: new Date().toISOString(),
    workspaceName: settings.workspaceName,
    note: 'Template ini aman dibagikan ke teman — TIDAK mengandung API key atau path lokal PC.',
    channels: settings.channels.map((ch) => ({
      ...ch,
      preferences: {
        ...ch.preferences,
        bgmPath: '', // strip local machine BGM path
        elAccount: '', // strip local machine EL account binding
      },
    })),
  };
}

export function importShareableTemplate(payload, { mode = 'merge' } = {}) {
  if (!payload || !Array.isArray(payload.channels) || payload.channels.length === 0) {
    throw new Error('File template tidak valid — harus memiliki array "channels".');
  }
  const current = loadStudioSettings();
  const incoming = payload.channels
    .filter((c) => c && (c.id || c.label))
    .map((c) => {
      const id = sanitizeChannelId(c.id || c.label);
      const existing = current.channels.find((e) => e.id === id) || null;
      return normalizeChannelConfig({ ...c, id }, existing);
    });

  let nextChannels;
  if (mode === 'replace') {
    nextChannels = incoming;
  } else {
    const byId = new Map(current.channels.map((c) => [c.id, c]));
    for (const ch of incoming) {
      byId.set(ch.id, ch);
    }
    nextChannels = Array.from(byId.values());
  }

  return saveStudioSettings({
    workspaceName: payload.workspaceName || current.workspaceName,
    channels: nextChannels,
  });
}
