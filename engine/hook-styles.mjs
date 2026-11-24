// Shared Hook Text Style catalog & line-splitting logic
// Imported by both engine/render-hook.mjs (Node) and Studio Web UI (React) for 1:1 parity

export const HOOK_STYLES = [
  {
    id: 'brush',
    label: 'Brush Viral',
    tag: 'Signature',
    desc: 'Banner kuas kuning + putih/koral (DNA Thumbnail)',
  },
  {
    id: 'split-pop',
    label: '2-Color Pop',
    tag: 'Viral',
    desc: 'Putih + baris klimaks kuning/merah neon miring',
  },
  {
    id: 'alert-pill',
    label: 'Alert Badge',
    tag: 'High CTR',
    desc: 'Pill label atas (FAKTA OTAK / SOLO BUILDER) + headline',
  },
  {
    id: 'highlighter',
    label: 'Highlighter',
    tag: 'Vox Style',
    desc: 'Kotak stabilo kuning miring + hard shadow tegas',
  },
  {
    id: 'glass-card',
    label: 'Glass Card',
    tag: 'Modern',
    desc: 'Kartu frosted dark glass + aksen glow modern',
  },
  {
    id: 'classic',
    label: 'Classic Clean',
    tag: 'Minimal',
    desc: 'Teks putih polos outline hitam (gaya awal)',
  },
];

export const HOOK_ANIMS = [
  { id: 'pop', label: 'Pop-In' },
  { id: 'slide', label: 'Slide Down' },
  { id: 'fade', label: 'Fade' },
];

export function splitHookLines(text, maxChars = 18) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  // Respect explicit user line breaks if present
  if (raw.includes('\n')) {
    return raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }
  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length <= 2) return [words.join(' ')];

  // For short hooks (3–5 words), split nicely into 2 balanced punchy lines for graphic styles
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
