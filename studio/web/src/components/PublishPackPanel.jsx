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

function parsePublishPack(md) {
  if (!md || !md.trim()) return null;

  const titlesRaw = extractSection(md, /opsi judul/i);
  const titles = titlesRaw
    ? titlesRaw
        .split(/\r?\n/)
        .map((ln) => ln.replace(/^\s*(?:\d+[.)]|[-*])\s+/, '').trim())
        .filter(Boolean)
    : [];

  const ytDesc = extractSection(md, /deskripsi youtube/i);
  const fbCaption = extractSection(md, /caption.*facebook|deskripsi facebook/i);
  const pinned = extractSection(md, /pinned comment/i);

  const hasStructured = titles.length > 0 || Boolean(ytDesc || fbCaption || pinned);
  return { hasStructured, titles, ytDesc, fbCaption, pinned };
}

export default function PublishPackPanel({
  publishPack,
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

  const parsed = useMemo(() => parsePublishPack(publishPack?.content || ''), [publishPack?.content]);
  const effectiveMode = parsed?.hasStructured ? mode : 'raw';
  const isModified = draft !== (publishPack?.content || '');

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

  if (!publishPack?.content?.trim()) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-2.5 text-xs text-slate-400">
        <FileText className="w-8 h-8 text-slate-600" />
        <div className="font-semibold text-slate-300">Belum ada publish-pack.md di episode ini</div>
        <div className="max-w-md text-[11px] text-slate-500">
          Antigravity otomatis menulis <code>publish-pack.md</code> di folder episode. Setelah tersedia, klik Refresh untuk membaca &amp; copy langsung di sini tanpa Alt+Tab.
        </div>
        <button
          onClick={onRefresh}
          className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] border border-slate-700 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh File
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col min-h-0 bg-[#080d17]">
      {/* Mini Toolbar */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800/80 bg-[#0d1117] shrink-0 gap-2">
        <div className="flex items-center gap-1.5">
          {parsed?.hasStructured && (
            <div className="flex items-center bg-[#111827] rounded-md p-0.5 border border-slate-800">
              <button
                onClick={() => setMode('cards')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                  effectiveMode === 'cards'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3 h-3" /> Siap Copy
              </button>
              <button
                onClick={() => setMode('raw')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                  effectiveMode === 'raw'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Edit3 className="w-3 h-3" /> Edit Markdown
              </button>
            </div>
          )}
          <span className="hidden sm:inline text-[10px] font-mono-num text-slate-500">
            publish-pack.md
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {effectiveMode === 'raw' && isModified && (
            <button
              onClick={handleSaveRaw}
              disabled={saving}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3 h-3" /> {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          )}
          <button
            onClick={() => copyText('all', publishPack.content, 'Seluruh publish-pack.md')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold border border-slate-700 cursor-pointer"
            title="Copy seluruh isi publish-pack.md"
          >
            {copiedKey === 'all' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            Copy Semua
          </button>
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold border border-slate-700 cursor-pointer"
            title="Muat ulang publish-pack.md dari disk"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
          <button
            onClick={() => onOpenFolder?.(publishPack.path)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30 cursor-pointer"
            title="Buka lokasi publish-pack.md di File Explorer"
          >
            <FolderOpen className="w-3 h-3" /> Folder
          </button>
        </div>
      </div>

      {/* Body */}
      {effectiveMode === 'cards' ? (
        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Card 1: Opsi Judul YouTube Shorts */}
          {parsed.titles.length > 0 && (
            <div className="rounded-xl bg-[#111827]/90 border border-slate-800 p-2.5 space-y-1.5">
              <div className="text-[11px] font-bold text-rose-300">YouTube Shorts — Opsi Judul</div>
              <div className="space-y-1.5">
                {parsed.titles.map((title, idx) => {
                  const key = `title-${idx}`;
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#0a0f1a] border border-slate-800/90 px-2.5 py-1.5"
                    >
                      <span className="text-xs text-slate-100 leading-snug">
                        <span className="text-slate-500 font-mono-num mr-1.5">{idx + 1}.</span>
                        {title}
                      </span>
                      <button
                        onClick={() => copyText(key, title, `Judul #${idx + 1}`)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold shrink-0 cursor-pointer"
                      >
                        {copiedKey === key ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        Copy
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Card 2: Pinned Comment */}
          {parsed.pinned && (
            <div className="rounded-xl bg-[#111827]/90 border border-slate-800 p-2.5 flex flex-col justify-between gap-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300">Pinned Comment (YT &amp; FB)</span>
                  <button
                    onClick={() => copyText('pinned', parsed.pinned, 'Pinned Comment')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-[10px] font-bold cursor-pointer"
                  >
                    {copiedKey === 'pinned' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    Copy
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-[#0a0f1a] border border-slate-800/90 rounded-lg p-2.5 leading-relaxed">
                  {parsed.pinned}
                </pre>
              </div>
            </div>
          )}

          {/* Card 3: Deskripsi YouTube Shorts */}
          {parsed.ytDesc && (
            <div className="rounded-xl bg-[#111827]/90 border border-slate-800 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-red-300">Deskripsi YouTube Shorts</span>
                <button
                  onClick={() => copyText('yt', parsed.ytDesc, 'Deskripsi YT Shorts')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 hover:bg-red-500/35 text-red-200 text-[10px] font-bold cursor-pointer"
                >
                  {copiedKey === 'yt' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  Copy
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-[#0a0f1a] border border-slate-800/90 rounded-lg p-2.5 leading-relaxed">
                {parsed.ytDesc}
              </pre>
            </div>
          )}

          {/* Card 4: Caption Facebook Reels */}
          {parsed.fbCaption && (
            <div className="rounded-xl bg-[#111827]/90 border border-slate-800 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-blue-300">Caption Facebook Reels</span>
                <button
                  onClick={() => copyText('fb', parsed.fbCaption, 'Caption FB Reels')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/20 hover:bg-blue-500/35 text-blue-200 text-[10px] font-bold cursor-pointer"
                >
                  {copiedKey === 'fb' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  Copy
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-[#0a0f1a] border border-slate-800/90 rounded-lg p-2.5 leading-relaxed">
                {parsed.fbCaption}
              </pre>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 p-2.5 min-h-0">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full h-full rounded-lg bg-[#0a0f1a] border border-slate-800 p-3 font-mono-num text-xs text-slate-200 focus:outline-none focus:border-sky-400 resize-none"
          />
        </div>
      )}
    </div>
  );
}
