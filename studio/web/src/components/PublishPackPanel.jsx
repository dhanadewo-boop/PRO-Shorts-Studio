import { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Copy,
  Check,
  RefreshCw,
  FolderOpen,
  Edit3,
  LayoutGrid,
  Save,
  X,
} from 'lucide-react';

function extractSection(md, headingRegex) {
  const lines = String(md || '').split(/\r?\n/);
  let capturing = false;
  let captureLevel = 0;
  const buf = [];

  for (const line of lines) {
    const hMatch = line.match(/^(#{2,3})\s+(.+?)\s*$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const title = hMatch[2];
      if (!capturing && headingRegex.test(title)) {
        capturing = true;
        captureLevel = level;
        continue;
      }
      if (capturing && level <= captureLevel) {
        break;
      }
    }
    if (capturing) {
      if (/^---\s*$/.test(line)) break;
      buf.push(line);
    }
  }
  return buf.join('\n').trim();
}

function extractNestedSection(md, parentRegex, childRegex) {
  const parentBlock = extractSection(md, parentRegex);
  if (!parentBlock) return '';
  if (!childRegex) return parentBlock;
  return extractSection(parentBlock, childRegex) || parentBlock;
}

function cleanPublishBlock(raw) {
  if (!raw) return '';
  let s = String(raw).trim();
  // Remove fenced code block markers (```text, ```markdown, ```) anywhere in block
  s = s.replace(/^```[a-zA-Z0-9_-]*\s*$/gm, '').trim();
  // Strip single-line wrapping backticks
  if (s.startsWith('`') && s.endsWith('`') && !s.slice(1, -1).includes('`')) {
    s = s.slice(1, -1).trim();
  }
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

function cleanTitleLine(raw) {
  let s = String(raw || '')
    .replace(/^\s*(?:\d+[.)]|[-*])\s+/, '')
    .replace(/^`+|`+$/g, '')
    .replace(/^\*\*(.+?)\*\*$/, '$1')
    .trim();
  return s;
}

function parsePublishPack(md) {
  if (!md || !md.trim()) return null;

  const schedule = cleanPublishBlock(extractSection(md, /jadwal publish|schedule/i));
  const titlesRaw = cleanPublishBlock(extractSection(md, /opsi judul/i));
  const titles = titlesRaw
    ? titlesRaw
        .split(/\r?\n/)
        .map(cleanTitleLine)
        .filter((ln) => ln && !ln.startsWith('(') && !ln.startsWith('*'))
    : [];

  const ytDesc = cleanPublishBlock(extractSection(md, /deskripsi youtube/i));
  const fbCaption = cleanPublishBlock(
    extractSection(md, /caption.*facebook|deskripsi facebook/i) ||
      extractNestedSection(md, /^facebook reels/i, /caption|deskripsi/i)
  );
  const tiktokCaption = cleanPublishBlock(
    extractSection(md, /caption.*tiktok/i) ||
      extractNestedSection(md, /^tiktok/i, /caption/i)
  );
  const pinned = cleanPublishBlock(extractSection(md, /pinned comment/i));
  const tags = cleanPublishBlock(extractSection(md, /tags?\s*(youtube)?/i));

  const isLongForm = Boolean(ytDesc && !fbCaption && !tiktokCaption);
  const hasStructured =
    Boolean(schedule) || titles.length > 0 || Boolean(ytDesc || fbCaption || tiktokCaption || pinned || tags);
  return { hasStructured, isLongForm, schedule, titles, ytDesc, fbCaption, tiktokCaption, pinned, tags };
}

export default function PublishPackPanel({
  open,
  episodeTitle,
  publishPack,
  onClose,
  onRefresh,
  onSave,
  onOpenFolder,
  onNotify,
}) {
  const [mode, setMode] = useState('cards'); // 'cards' | 'raw'
  const [draft, setDraft] = useState(publishPack?.content || '');
  const [copiedKey, setCopiedKey] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(publishPack?.content || '');
  }, [publishPack?.content, publishPack?.mtime]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const parsed = useMemo(() => parsePublishPack(publishPack?.content || ''), [publishPack?.content]);
  const effectiveMode = parsed?.hasStructured ? mode : 'raw';
  const isModified = draft !== (publishPack?.content || '');

  if (!open) return null;

  const copyText = async (key, text, label = 'Teks') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify?.(`${label} disalin ke clipboard`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
    } catch {
      onNotify?.('Gagal menyalin ke clipboard', 'err');
    }
  };

  const handleSaveRaw = async () => {
    setSaving(true);
    try {
      await onSave?.(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-5xl h-[86vh] flex flex-col rounded-2xl bg-[#0b101b] border border-slate-700/80 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-[#0d1117] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-300 shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-white truncate">
                Publish Pack — {episodeTitle || 'Episode'}
              </h2>
              <div className="text-[11px] font-mono-num text-slate-400">
                publish-pack.md • Siap 1-klik Copy ke YouTube Shorts, Facebook Reels &amp; TikTok
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {publishPack?.content?.trim() && parsed?.hasStructured && (
              <div className="flex items-center bg-[#111827] rounded-lg p-0.5 border border-slate-800">
                <button
                  onClick={() => setMode('cards')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition ${
                    effectiveMode === 'cards'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> Siap Copy
                </button>
                <button
                  onClick={() => setMode('raw')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition ${
                    effectiveMode === 'raw'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Markdown
                </button>
              </div>
            )}

            {publishPack?.content?.trim() && effectiveMode === 'raw' && isModified && (
              <button
                onClick={handleSaveRaw}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            )}

            {publishPack?.content?.trim() && (
              <button
                onClick={() => copyText('all', publishPack.content, 'Seluruh publish-pack.md')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer"
                title="Copy seluruh isi publish-pack.md"
              >
                {copiedKey === 'all' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copy Semua
              </button>
            )}

            <button
              onClick={onRefresh}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 cursor-pointer"
              title="Muat ulang publish-pack.md dari disk"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            {publishPack?.path && (
              <button
                onClick={() => onOpenFolder?.(publishPack.path)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold border border-emerald-500/30 cursor-pointer"
                title="Buka lokasi publish-pack.md di File Explorer"
              >
                <FolderOpen className="w-3.5 h-3.5" /> Folder
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-slate-700/80 cursor-pointer transition"
              title="Tutup (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        {!publishPack?.content?.trim() ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
            <FileText className="w-12 h-12 text-slate-600" />
            <div className="text-base font-bold text-slate-200">
              Belum ada publish-pack.md di episode ini
            </div>
            <div className="max-w-lg text-sm text-slate-400 leading-relaxed">
              Antigravity otomatis menulis <code>publish-pack.md</code> di folder episode. Setelah tersedia, klik <b>Refresh</b> untuk langsung membaca &amp; menyalin di sini.
            </div>
            <button
              onClick={onRefresh}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs border border-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> Refresh File
            </button>
          </div>
        ) : effectiveMode === 'cards' ? (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Row 0: Jadwal Publish Terbaik (Full Width) */}
            {parsed.schedule && (
              <section className="rounded-xl bg-emerald-500/8 border border-emerald-500/35 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    Jadwal Publish Rekomendasi
                  </span>
                  <button
                    onClick={() => copyText('schedule', parsed.schedule, 'Jadwal Publish')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-xs font-bold cursor-pointer border border-emerald-500/35"
                  >
                    {copiedKey === 'schedule' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy Jadwal
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-100 bg-[#0a0f1a] border border-emerald-500/20 rounded-xl p-3.5 leading-relaxed">
                  {parsed.schedule}
                </pre>
              </section>
            )}

            {/* Row 1: Opsi Judul (Full Width, Big & Clear) */}
            {parsed.titles.length > 0 && (
              <section className="rounded-xl bg-[#111827] border border-slate-800 p-4 space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                  {parsed.isLongForm ? 'YouTube — Opsi Judul' : 'YouTube Shorts — Opsi Judul (< 65 Karakter)'}
                </div>
                <div className="space-y-2">
                  {parsed.titles.map((title, idx) => {
                    const key = `title-${idx}`;
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[#0a0f1a] border border-slate-800 px-3.5 py-2.5"
                      >
                        <div className="text-sm font-medium text-slate-100 leading-snug">
                          <span className="text-slate-500 font-mono-num mr-2">{idx + 1}.</span>
                          {title}
                          <span className="ml-2 text-[11px] font-mono-num text-slate-500">
                            ({title.length} kar)
                          </span>
                        </div>
                        <button
                          onClick={() => copyText(key, title, `Judul #${idx + 1}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold shrink-0 cursor-pointer border border-slate-700"
                        >
                          {copiedKey === key ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          Copy
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Row 2: Deskripsi YouTube (FULL WIDTH utuh jika Long-Form, atau 2 kolom jika ada FB/TikTok) */}
            <div className={`grid grid-cols-1 ${parsed.fbCaption || parsed.tiktokCaption ? 'lg:grid-cols-2' : ''} gap-4`}>
              {parsed.ytDesc && (
                <section className="rounded-xl bg-[#111827] border border-slate-800 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-red-300">
                      {parsed.isLongForm ? 'Deskripsi YouTube (Utuh — Siap Copy)' : 'Deskripsi YouTube Shorts'}
                    </span>
                    <button
                      onClick={() => copyText('yt', parsed.ytDesc, 'Deskripsi YouTube')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 text-red-200 text-xs font-bold cursor-pointer border border-red-500/30"
                    >
                      {copiedKey === 'yt' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copy Deskripsi YT
                    </button>
                  </div>
                  <pre className="flex-1 whitespace-pre-wrap font-sans text-sm text-slate-100 bg-[#0a0f1a] border border-slate-800 rounded-xl p-4 leading-relaxed select-all">
                    {parsed.ytDesc}
                  </pre>
                </section>
              )}

              {parsed.fbCaption && (
                <section className="rounded-xl bg-[#111827] border border-slate-800 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-blue-300">
                      Caption Facebook Reels
                    </span>
                    <button
                      onClick={() => copyText('fb', parsed.fbCaption, 'Caption FB Reels')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/35 text-blue-200 text-xs font-bold cursor-pointer border border-blue-500/30"
                    >
                      {copiedKey === 'fb' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copy Caption FB
                    </button>
                  </div>
                  <pre className="flex-1 whitespace-pre-wrap font-sans text-sm text-slate-100 bg-[#0a0f1a] border border-slate-800 rounded-xl p-4 leading-relaxed select-all">
                    {parsed.fbCaption}
                  </pre>
                </section>
              )}

              {parsed.tiktokCaption && (
                <section className="rounded-xl bg-[#111827] border border-slate-800 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                      Caption TikTok
                    </span>
                    <button
                      onClick={() => copyText('tiktok', parsed.tiktokCaption, 'Caption TikTok')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 text-xs font-bold cursor-pointer border border-cyan-500/30"
                    >
                      {copiedKey === 'tiktok' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copy Caption TikTok
                    </button>
                  </div>
                  <pre className="flex-1 whitespace-pre-wrap font-sans text-sm text-slate-100 bg-[#0a0f1a] border border-slate-800 rounded-xl p-4 leading-relaxed select-all">
                    {parsed.tiktokCaption}
                  </pre>
                </section>
              )}
            </div>

            {/* Row 3: Pinned Comment */}
            {parsed.pinned && (
              <section className="rounded-xl bg-[#111827] border border-slate-800 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    Pinned Comment
                  </span>
                  <button
                    onClick={() => copyText('pinned', parsed.pinned, 'Pinned Comment')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-xs font-bold cursor-pointer border border-amber-500/30"
                  >
                    {copiedKey === 'pinned' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy Pinned Comment
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-100 bg-[#0a0f1a] border border-slate-800 rounded-xl p-4 leading-relaxed select-all">
                  {parsed.pinned}
                </pre>
              </section>
            )}

            {/* Row 4: Tags YouTube */}
            {parsed.tags && (
              <section className="rounded-xl bg-[#111827] border border-slate-800 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-violet-300">
                    Tags YouTube
                  </span>
                  <button
                    onClick={() => copyText('tags', parsed.tags, 'Tags YouTube')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/35 text-violet-200 text-xs font-bold cursor-pointer border border-violet-500/30"
                  >
                    {copiedKey === 'tags' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy Tags
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-100 bg-[#0a0f1a] border border-slate-800 rounded-xl p-4 leading-relaxed select-all">
                  {parsed.tags}
                </pre>
              </section>
            )}
          </div>
        ) : (
          <div className="flex-1 p-4 min-h-0">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full h-full rounded-xl bg-[#0a0f1a] border border-slate-800 p-4 font-mono-num text-sm text-slate-100 leading-relaxed focus:outline-none focus:border-sky-400 resize-none"
            />
          </div>
        )}
      </div>
    </div>
  );
}
