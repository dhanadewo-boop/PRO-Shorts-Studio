export const HOOK_STYLES = [
  { id: 'brush', label: 'Brush Viral', swatch: 'bg-yellow-400 text-slate-950', desc: 'Banner kuas kuning + putih/koral' },
  { id: 'split-pop', label: '2-Color Pop', swatch: 'bg-amber-400/20 text-yellow-300 border-yellow-400/50', desc: 'Putih + baris klimaks neon miring' },
  { id: 'alert-pill', label: 'Alert Badge', swatch: 'bg-rose-500 text-white', desc: 'Pill label atas + box gelap' },
  { id: 'highlighter', label: 'Highlighter', swatch: 'bg-yellow-300 text-slate-950', desc: 'Kotak stabilo miring + hard shadow' },
  { id: 'glass-card', label: 'Glass Card', swatch: 'bg-slate-800 text-sky-300 border-sky-400/50', desc: 'Kartu dark glass modern' },
  { id: 'classic', label: 'Classic Clean', swatch: 'bg-slate-900 text-slate-200', desc: 'Teks putih polos outline hitam' },
];

export const HOOK_ANIMS = [
  { id: 'pop', label: 'Pop-In' },
  { id: 'slide', label: 'Slide Down' },
  { id: 'fade', label: 'Fade' },
];

export function splitHookLines(text, maxChars = 18) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  if (raw.includes('\n')) {
    return raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }
  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length <= 2) return [words.join(' ')];
  if (words.length <= 5 && raw.length <= maxChars * 2) {
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
  }
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function defaultHookBadge(channel) {
  return channel === 'solo-builder' ? 'SOLO BUILDER' : 'FAKTA OTAK';
}
