import {
  Brain,
  Terminal,
  Landmark,
  Sparkles,
  Flame,
  BookOpen,
  TrendingUp,
  Film,
  Heart,
  Briefcase,
} from 'lucide-react';

export const CHANNEL_ICON_MAP = {
  brain: { label: 'Otak / Psikologi', Icon: Brain },
  terminal: { label: 'Teknis / Demo', Icon: Terminal },
  landmark: { label: 'Ekonomi / Sejarah', Icon: Landmark },
  sparkles: { label: 'Umum / Kreatif', Icon: Sparkles },
  flame: { label: 'Viral / Fakta', Icon: Flame },
  book: { label: 'Edukasi / Buku', Icon: BookOpen },
  trending: { label: 'Bisnis / Finansial', Icon: TrendingUp },
  film: { label: 'Video / Cerita', Icon: Film },
  heart: { label: 'Kesehatan / Relasi', Icon: Heart },
  briefcase: { label: 'Karir / Kantor', Icon: Briefcase },
};

export const CHANNEL_ACCENT_MAP = {
  amber: {
    label: 'Amber',
    swatch: 'bg-amber-400',
    accentText: 'text-amber-300',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    cardBorder: 'border-amber-500/30 hover:border-amber-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(245,158,11,0.35)]',
    buttonBg: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    scheduleCardAccent: 'border-amber-500/35 bg-amber-500/[0.06]',
  },
  sky: {
    label: 'Sky Blue',
    swatch: 'bg-sky-400',
    accentText: 'text-sky-300',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    cardBorder: 'border-sky-500/30 hover:border-sky-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(56,189,248,0.35)]',
    buttonBg: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
    scheduleCardAccent: 'border-sky-500/35 bg-sky-500/[0.06]',
  },
  emerald: {
    label: 'Emerald',
    swatch: 'bg-emerald-400',
    accentText: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    cardBorder: 'border-emerald-500/30 hover:border-emerald-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(16,185,129,0.35)]',
    buttonBg: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    scheduleCardAccent: 'border-emerald-500/35 bg-emerald-500/[0.06]',
  },
  violet: {
    label: 'Violet',
    swatch: 'bg-violet-400',
    accentText: 'text-violet-300',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/40',
    cardBorder: 'border-violet-500/30 hover:border-violet-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(139,92,246,0.35)]',
    buttonBg: 'bg-violet-500 hover:bg-violet-400 text-white',
    scheduleCardAccent: 'border-violet-500/35 bg-violet-500/[0.06]',
  },
  rose: {
    label: 'Rose',
    swatch: 'bg-rose-400',
    accentText: 'text-rose-300',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    cardBorder: 'border-rose-500/30 hover:border-rose-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(244,63,94,0.35)]',
    buttonBg: 'bg-rose-500 hover:bg-rose-400 text-white',
    scheduleCardAccent: 'border-rose-500/35 bg-rose-500/[0.06]',
  },
  cyan: {
    label: 'Cyan',
    swatch: 'bg-cyan-400',
    accentText: 'text-cyan-300',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
    cardBorder: 'border-cyan-500/30 hover:border-cyan-400/80',
    cardGlow: 'hover:shadow-[0_0_32px_-8px_rgba(6,182,212,0.35)]',
    buttonBg: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
    scheduleCardAccent: 'border-cyan-500/35 bg-cyan-500/[0.06]',
  },
};

export const CAP_SCOPE_OPTIONS = [
  {
    id: 'all',
    label: 'Semua Video',
    shortLabel: 'FULL',
    desc: 'Tampil di seluruh durasi video dari awal sampai akhir',
  },
  {
    id: 'broll',
    label: 'Hanya B-Roll',
    shortLabel: 'B-ROLL',
    desc: 'Hanya muncul di slot Replace B-Roll (bagian demo HTML tetap bersih)',
  },
  {
    id: 'hook',
    label: 'Hanya Hook',
    shortLabel: 'HOOK',
    desc: 'Hanya di segmen Hook pembuka (slot B-Roll awal / N detik pertama)',
  },
  {
    id: 'cta',
    label: 'Hanya CTA',
    shortLabel: 'CTA',
    desc: 'Hanya di segmen CTA penutup (slot B-Roll akhir / N detik terakhir)',
  },
  {
    id: 'hook-cta',
    label: 'Hook + CTA',
    shortLabel: 'HOOK+CTA',
    desc: 'Muncul di Hook awal & CTA akhir saja, bagian tengah/demo tetap bersih',
  },
];

export function resolveCapScope(obj) {
  const s = String(obj?.capScope || '').trim().toLowerCase();
  if (['all', 'broll', 'hook', 'cta', 'hook-cta'].includes(s)) return s;
  return obj?.capBrollOnly ? 'broll' : 'all';
}

export function decorateChannel(ch) {
  if (!ch) return null;
  const accentDef = CHANNEL_ACCENT_MAP[ch.accent] || CHANNEL_ACCENT_MAP.sky;
  const iconDef = CHANNEL_ICON_MAP[ch.icon] || CHANNEL_ICON_MAP.sparkles;
  return {
    ...ch,
    iconComponent: iconDef.Icon,
    accentText: accentDef.accentText,
    badgeClass: accentDef.badgeClass,
    cardBorder: accentDef.cardBorder,
    cardGlow: accentDef.cardGlow,
    buttonBg: accentDef.buttonBg,
    scheduleCardAccent: accentDef.scheduleCardAccent,
  };
}

export function getBlueprintFlags(chObj, channelId = '') {
  const bp = chObj?.blueprint || (
    channelId === 'reel-economy'
      ? 'longform-doc'
      : channelId === 'solo-builder'
        ? 'shorts-html'
        : 'shorts-stock'
  );
  return {
    blueprint: bp,
    isShortsStock: bp === 'shorts-stock',
    isShortsHtml: bp === 'shorts-html',
    isLongform: bp === 'longform-doc',
  };
}
