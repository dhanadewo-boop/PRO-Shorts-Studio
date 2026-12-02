import { Brain, Terminal, Landmark, ArrowRight, Film, Clock, Sparkles, BarChart3, ShieldCheck, Settings, Plus } from 'lucide-react';
import { decorateChannel } from '../channelUtils.js';

export const CHANNEL_PROFILES = {
  'daily-psychology': {
    id: 'daily-psychology',
    label: 'Daily Psychology',
    tagline: 'Psikologi Harian & Fenomena Otak',
    format: 'SHORTS 9:16',
    duration: '18–24 dtk',
    platforms: 'YouTube Shorts • FB Reels',
    desc: 'Format padat 4 beat + seamless loop, visual terkontrol (Google Flow / Stock kurasi), finishing lokal + Thumbnail 9:16.',
    icon: Brain,
    accentText: 'text-amber-300',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    cardBorder: 'border-amber-500/30 hover:border-amber-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(245,158,11,0.35)]',
    buttonBg: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    stepsCount: 6,
  },
  'solo-builder': {
    id: 'solo-builder',
    label: 'Solo Builder',
    tagline: 'Automasi UMKM & Demo HTML Deterministik',
    format: 'SHORTS 9:16',
    duration: '21–24 dtk',
    platforms: 'FB Pribadi • TikTok',
    desc: 'Mode B: 3 detik Face-Hook masalah admin tanpa jargon + 18–20 detik demo HTML interaktif + Pinned Comment Jasa Setup.',
    icon: Terminal,
    accentText: 'text-sky-300',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    cardBorder: 'border-sky-500/30 hover:border-sky-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(56,189,248,0.35)]',
    buttonBg: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
    stepsCount: 6,
  },
  'reel-economy': {
    id: 'reel-economy',
    label: 'Reel Economy',
    tagline: 'Sejarah Ekonomi • Archival Noir × Modern Ledger',
    format: 'LONG-FORM 16:9',
    duration: '10–16 mnt',
    platforms: 'YouTube Global (Tier-1)',
    desc: 'Dokumenter 70% footage arsip domain publik + 30% animasi 2D editorial ala Depth Theory, VO Alistair, BGM Scott Buckley.',
    icon: Landmark,
    accentText: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    cardBorder: 'border-emerald-500/30 hover:border-emerald-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(16,185,129,0.35)]',
    buttonBg: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    stepsCount: 6,
  },
};

export default function ChannelLauncher({
  channels = [],
  workspaceName = 'PRO VIDEO STUDIO',
  projects = [],
  analyticsSummary = {},
  onSelectChannel,
  onOpenAnalytics,
  onOpenSettings,
}) {
  const countsByChannel = projects.reduce((acc, p) => {
    acc[p.channel] = (acc[p.channel] || 0) + 1;
    return acc;
  }, {});

  const latestByChannel = {};
  for (const p of projects) {
    if (!latestByChannel[p.channel]) latestByChannel[p.channel] = p;
  }

  const displayChannels = (Array.isArray(channels) && channels.length > 0)
    ? channels.map((c) => {
        if (typeof c === 'string') {
          return CHANNEL_PROFILES[c] || {
            ...decorateChannel({ id: c, label: c, format: 'SHORTS 9:16', duration: '18–24 dtk' }),
            icon: decorateChannel({ id: c }).iconComponent,
          };
        }
        const dec = decorateChannel(c);
        return {
          ...dec,
          icon: dec.iconComponent,
        };
      })
    : Object.values(CHANNEL_PROFILES);

  return (
    <div className="min-h-screen w-screen overflow-y-auto bg-[#060a12] text-slate-100 flex flex-col items-center justify-center px-6 py-10 relative">
      {/* Subtle ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-blue-600/10 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full bg-emerald-600/10 blur-3xl" />
      </div>

      {/* Top-right Settings Shortcut */}
      {onOpenSettings && (
        <div className="fixed top-4 right-5 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSettings('channels')}
            title="Tambah atau edit Channel & Niche"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0c1220]/95 hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-slate-300 hover:text-white shadow-lg transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
            Kelola Niche
          </button>
          <button
            type="button"
            onClick={() => onOpenSettings('keys')}
            title="Buka Pengaturan API Keys, Preferensi Hook/Caption/CTA, Niche & Engine"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-xs font-extrabold text-sky-200 shadow-lg transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-sky-400" />
            Settings
          </button>
        </div>
      )}

      <div className="relative z-10 w-full max-w-5xl space-y-8">
        {/* Welcome Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-700/80 text-[11px] font-bold text-slate-300 tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            {workspaceName || 'PRO VIDEO STUDIO'} • LOCAL PRODUCTION WORKSPACE
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
            Selamat Datang! Mau Produksi Channel Apa Hari Ini?
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl mx-auto">
            Pilih channel untuk masuk ke ruang kerjanya — panduan workflow lengkap dari ide, aset, render, hingga publish akan langsung muncul sebagai pengingat.
          </p>
        </div>

        {/* Channel Cards Grid */}
        <div className={`grid grid-cols-1 ${displayChannels.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-5`}>
          {displayChannels.map((ch) => {
            const Icon = ch.icon;
            const epCount = countsByChannel[ch.id] || 0;
            const latest = latestByChannel[ch.id];
            const stat = analyticsSummary?.[ch.id] || null;

            return (
              <div
                key={ch.id}
                onClick={() => onSelectChannel(ch.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectChannel(ch.id);
                  }
                }}
                className={`group flex flex-col justify-between rounded-2xl bg-[#0c1220]/95 border p-5 transition-all duration-200 cursor-pointer ${ch.cardBorder} ${ch.cardGlow} hover:-translate-y-1`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${ch.badgeClass}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border tracking-wider ${ch.badgeClass}`}>
                        {ch.format}
                      </span>
                      {stat?.connected && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-300">
                          <ShieldCheck className="w-3 h-3" />
                          OAuth {stat.hasUploadScope ? '• Upload Ready' : 'Aktif'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-xl font-extrabold text-white tracking-tight">{ch.label}</h2>
                    <div className={`text-xs font-semibold mt-0.5 ${ch.accentText}`}>{ch.tagline}</div>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">{ch.desc}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1 bg-slate-900/90 border border-slate-800 px-2 py-0.5 rounded-md">
                      <Clock className="w-3 h-3 text-slate-500" />
                      {ch.duration}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-slate-900/90 border border-slate-800 px-2 py-0.5 rounded-md">
                      <Film className="w-3 h-3 text-slate-500" />
                      {epCount} episode
                    </span>
                  </div>

                  {stat?.hasData && (
                    <div className="rounded-lg bg-[#091121] border border-sky-500/25 px-2.5 py-2 text-[11px] space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase tracking-wider text-sky-400 font-extrabold inline-flex items-center gap-1">
                          <BarChart3 className="w-3 h-3" /> Snapshot Performa
                        </span>
                        <span className="font-mono-num text-[10px] text-slate-300 font-bold">
                          {stat.headlineKpi} views
                        </span>
                      </div>
                      {stat.retentionKpi && (
                        <div className="font-mono-num text-[11px] text-slate-300 truncate">
                          AVD/Ret: <strong className="text-white">{stat.retentionKpi}</strong>
                        </div>
                      )}
                    </div>
                  )}

                  {latest && (
                    <div className="rounded-lg bg-[#080c16] border border-slate-800/90 px-2.5 py-2 text-[11px]">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Terakhir dikerjakan</div>
                      <div className="text-slate-200 font-semibold truncate mt-0.5">{latest.title}</div>
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-slate-800/80 space-y-2.5">
                  <div className="text-[11px] text-slate-400">{ch.platforms}</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAnalytics?.(ch.id);
                      }}
                      title={`Buka Analytics & arahan perbaikan untuk ${ch.label}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#111827] hover:bg-slate-800 text-sky-300 border border-slate-700/90 transition cursor-pointer"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      Analytics
                    </button>
                    <span
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${ch.buttonBg}`}
                    >
                      Studio
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer note */}
        <div className="text-center text-[11px] text-slate-500">
          269+ SFX CC0 aktif lintas channel • Whisper lokal offline • Kamu bisa kembali ke halaman ini kapan saja lewat tombol <span className="text-slate-300 font-semibold">Ganti Channel</span>.
        </div>
      </div>
    </div>
  );
}
