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
  Calendar,
  CalendarDays,
  Clock,
  Globe,
  SlidersHorizontal,
} from 'lucide-react';

const CHANNEL_SCHEDULE_DEFAULTS = {
  'daily-psychology': {
    label: 'Daily Psychology',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/35',
    cardAccent: 'border-violet-500/35 bg-violet-500/[0.06]',
    defaultTime: '14:00 WIB',
    platforms: 'YouTube Shorts (Utama) + Facebook Reels (<2 mnt)',
    slotHint: 'Target rutin 14:00 WIB (Tes 14 Hari)',
  },
  'solo-builder': {
    label: 'Solo Builder',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    cardAccent: 'border-sky-500/35 bg-sky-500/[0.06]',
    defaultTime: '19:00 WIB',
    platforms: 'Facebook Pribadi + TikTok (Tanpa Watermark)',
    slotHint: 'Hari kerja 19:00 WIB • Sabtu 08:30 & 19:00 WIB • Minggu 10:00/19:00 WIB',
  },
  'reel-economy': {
    label: 'Reel Economy',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    cardAccent: 'border-emerald-500/35 bg-emerald-500/[0.06]',
    defaultTime: '21:00 – 22:00 WIB',
    platforms: 'YouTube 16:9 Long-Form (Tier-1 US + UK)',
    slotHint: 'Utama: Minggu 21:00 WIB (09:00 EST / 14:00 UTC) • Hindari Jum/Sab malam',
  },
};

const ID_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const ID_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTH_NAME_MAP = {
  jan: 0, januari: 0, january: 0,
  feb: 1, februari: 1, february: 1,
  mar: 2, maret: 2, march: 2,
  apr: 3, april: 3,
  mei: 4, may: 4,
  jun: 5, juni: 5, june: 5,
  jul: 6, juli: 6, july: 6,
  agu: 7, agt: 7, agustus: 7, aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9, oct: 9, october: 9,
  nov: 10, november: 10,
  des: 11, desember: 11, dec: 11, december: 11,
};

function formatIsoDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return null;
  return {
    day: ID_DAYS[dt.getDay()],
    dateLabel: `${d} ${ID_MONTHS[m - 1]} ${y}`,
    isWeekend: dt.getDay() === 0 || dt.getDay() === 6,
  };
}

function toIsoDate(d, monthIdx, year) {
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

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
  s = s.replace(/^```[a-zA-Z0-9_-]*\s*$/gm, '').trim();
  if (s.startsWith('`') && s.endsWith('`') && !s.slice(1, -1).includes('`')) {
    s = s.slice(1, -1).trim();
  }
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

function cleanTitleLine(raw) {
  return String(raw || '')
    .replace(/^\s*(?:\d+[.)]|[-*])\s+/, '')
    .replace(/^`+|`+$/g, '')
    .replace(/^\*\*(.+?)\*\*$/, '$1')
    .trim();
}

function parseScheduleMetadata({ scheduleText, md, preProdText, channel, savedSchedule }) {
  const chMeta = CHANNEL_SCHEDULE_DEFAULTS[channel] || CHANNEL_SCHEDULE_DEFAULTS['daily-psychology'];
  const combinedSource = [scheduleText || '', preProdText || '', (md || '').split(/\r?\n/).slice(0, 15).join('\n')]
    .filter(Boolean)
    .join('\n');

  let day = '';
  let dateLabel = '';
  let isoDate = '';
  let timeLabel = '';
  let subTimeNote = '';
  let isWeekend = false;
  let sourceTag = 'Default Channel';

  // 1) Explicit saved schedule in project.json wins
  if (savedSchedule?.date || savedSchedule?.time) {
    sourceTag = 'Disimpan di Episode';
    if (savedSchedule.date) {
      const f = formatIsoDate(savedSchedule.date);
      if (f) {
        isoDate = savedSchedule.date;
        day = f.day;
        dateLabel = f.dateLabel;
        isWeekend = f.isWeekend;
      }
    }
    if (savedSchedule.time) {
      timeLabel = /wib|est|utc/i.test(savedSchedule.time) ? savedSchedule.time : `${savedSchedule.time} WIB`;
    }
  }

  // 2) Parse date from scheduleText / preProdText (e.g. "Jumat, 27 Nov 2026" or "27 Nov 2026")
  if (!dateLabel) {
    const dateRe = /(?:(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu)[,\s]+)?(\d{1,2})\s+(Jan(?:uari)?|Feb(?:ruari)?|Mar(?:et)?|Apr(?:il)?|Mei|May|Jun(?:i)?|Jul(?:i)?|Agu(?:stus)?|Agt|Aug|Sep(?:t(?:ember)?)?|Okt(?:ober)?|Oct|Nov(?:ember)?|Des(?:ember)?|Dec)\s+(\d{4})/i;
    const dm = combinedSource.match(dateRe);
    if (dm) {
      const dNum = Number(dm[2]);
      const mKey = dm[3].toLowerCase();
      const yNum = Number(dm[4]);
      const mIdx = MONTH_NAME_MAP[mKey];
      if (mIdx !== undefined) {
        isoDate = toIsoDate(dNum, mIdx, yNum);
        const f = formatIsoDate(isoDate);
        if (f) {
          day = f.day;
          dateLabel = f.dateLabel;
          isWeekend = f.isWeekend;
          sourceTag = scheduleText ? 'publish-pack.md' : 'pre-production.md';
        }
      }
    }
  }

  // 3) Parse standalone day name if date wasn't specified (e.g. Reel Economy "Slot Utama: Minggu, 21:00 - 22:00 WIB")
  if (!day) {
    const dayMatch = combinedSource.match(/\b(Minggu|Senin|Selasa|Rabu|Kamis|Jumat|Sabtu)\b/i);
    if (dayMatch) {
      day = dayMatch[1].charAt(0).toUpperCase() + dayMatch[1].slice(1).toLowerCase();
      isWeekend = day === 'Sabtu' || day === 'Minggu';
      if (sourceTag === 'Default Channel') sourceTag = scheduleText ? 'publish-pack.md' : 'pre-production.md';
    }
  }

  // 4) Parse publish time (e.g. "21:00 - 22:00 WIB", "08.00–08.30 WIB", "19.00 WIB", "14:00 WIB")
  if (!timeLabel) {
    const timeRe = /(\d{1,2}[:.]\d{2}(?:\s*[-–/]\s*\d{1,2}[:.]\d{2})?)\s*(WIB|WITA|WIT|EST|UTC)?/i;
    const targetLines = combinedSource
      .split(/\r?\n/)
      .filter((ln) => /jadwal|target tayang|slot utama|wib|pukul|jam/i.test(ln));
    const searchPool = targetLines.length ? targetLines.join('\n') : combinedSource;
    const tm = searchPool.match(timeRe);
    if (tm) {
      const cleanT = tm[1].replace(/\./g, ':').replace(/\s*[-–]\s*/g, ' – ');
      const tz = (tm[2] || 'WIB').toUpperCase();
      timeLabel = `${cleanT} ${tz}`;
      if (sourceTag === 'Default Channel') sourceTag = scheduleText ? 'publish-pack.md' : 'pre-production.md';
    }
  }

  // Extract EST/UTC sub-note if present (Reel Economy)
  const tzParen = combinedSource.match(/\(([^)]*(?:EST|UTC)[^)]*)\)/i);
  if (tzParen) subTimeNote = tzParen[1].trim();

  // Extract extra structured lines from ## Jadwal Publish (Slot Alternatif, Hindari, Prosedur)
  const extraNotes = [];
  if (scheduleText) {
    for (const rawLine of scheduleText.split(/\r?\n/)) {
      const ln = rawLine.trim().replace(/^[-*]\s*/, '');
      if (!ln) continue;
      if (/^(Slot Alternatif|Hindari|Prosedur|Category|Video Siap Upload)/i.test(ln)) {
        const idx = ln.indexOf(':');
        if (idx > 0) {
          extraNotes.push({ label: ln.slice(0, idx).trim(), value: ln.slice(idx + 1).trim() });
        }
      }
    }
  }

  // Extract platform line from Ringkasan Output if present
  const platMatch = String(md || '').match(/Platform:\*\*\s*(.+)$/im);
  const platforms = platMatch ? platMatch[1].replace(/`/g, '').trim() : chMeta.platforms;

  // Defaults for missing fields
  if (!day) day = channel === 'reel-economy' ? 'Minggu' : 'Belum diatur';
  if (!dateLabel) dateLabel = channel === 'reel-economy' ? 'Pilih Minggu Terdekat' : 'Belum diatur';
  if (!timeLabel) timeLabel = chMeta.defaultTime;

  const daySub =
    channel === 'reel-economy'
      ? 'Prime Time US + UK'
      : isWeekend
        ? channel === 'solo-builder'
          ? 'Weekend • Efek 6× Reach'
          : 'Slot Akhir Pekan'
        : day !== 'Belum diatur'
          ? 'Slot Hari Kerja'
          : 'Klik Atur Jadwal';

  const copySummary = `Channel: ${chMeta.label}\nHari: ${day}\nTanggal: ${dateLabel}\nJam Publish: ${timeLabel}${subTimeNote ? ` (${subTimeNote})` : ''}\nPlatform: ${platforms}`;

  return {
    chMeta,
    day,
    daySub,
    dateLabel,
    isoDate,
    timeLabel,
    subTimeNote: subTimeNote || chMeta.slotHint,
    platforms,
    sourceTag,
    isWeekend,
    extraNotes,
    copySummary,
  };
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
  channel = 'daily-psychology',
  episodeTitle,
  publishPack,
  preProdHeader = '',
  savedSchedule = null,
  onSaveSchedule,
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

  // Inline schedule editor
  const [editingSched, setEditingSched] = useState(false);
  const [schedDate, setSchedDate] = useState('');
  const [schedTime, setSchedTime] = useState('');
  const [savingSched, setSavingSched] = useState(false);

  useEffect(() => {
    setDraft(publishPack?.content || '');
  }, [publishPack?.content, publishPack?.mtime]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const parsed = useMemo(() => parsePublishPack(publishPack?.content || ''), [publishPack?.content]);
  const schedMeta = useMemo(
    () =>
      parseScheduleMetadata({
        scheduleText: parsed?.schedule || '',
        md: publishPack?.content || '',
        preProdText: preProdHeader,
        channel,
        savedSchedule,
      }),
    [parsed?.schedule, publishPack?.content, preProdHeader, channel, savedSchedule]
  );

  useEffect(() => {
    setSchedDate(savedSchedule?.date || schedMeta.isoDate || '');
    const firstTimeMatch = String(savedSchedule?.time || schedMeta.timeLabel || '').match(/(\d{1,2}:\d{2})/);
    setSchedTime(firstTimeMatch ? firstTimeMatch[1].padStart(5, '0') : '');
  }, [savedSchedule, schedMeta.isoDate, schedMeta.timeLabel, open]);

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

  const handleCommitSchedule = async () => {
    if (!onSaveSchedule) return;
    setSavingSched(true);
    try {
      await onSaveSchedule({
        date: schedDate || '',
        time: schedTime ? `${schedTime} WIB` : '',
      });
      setEditingSched(false);
    } finally {
      setSavingSched(false);
    }
  };

  const previewEditDay = schedDate ? formatIsoDate(schedDate) : null;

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
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-white truncate">
                  Publish Pack — {episodeTitle || 'Episode'}
                </h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${schedMeta.chMeta.badgeClass}`}>
                  {schedMeta.chMeta.label}
                </span>
              </div>
              <div className="text-[11px] font-mono-num text-slate-400">
                publish-pack.md • {schedMeta.platforms}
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
            {/* Row 0: Unified 3-Column Schedule Grid (Hari • Tanggal • Jam Publish) for ALL 3 Channels */}
            <section className={`rounded-xl border p-4 space-y-3 ${schedMeta.chMeta.cardAccent}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-300" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-100">
                    Jadwal Publish
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-900/80 border border-slate-700/80 text-[10px] font-mono-num text-slate-400">
                    Sumber: {schedMeta.sourceTag}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {onSaveSchedule && (
                    <button
                      type="button"
                      onClick={() => setEditingSched((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer border transition ${
                        editingSched
                          ? 'bg-sky-500/25 text-sky-200 border-sky-400/50'
                          : 'bg-slate-900/70 hover:bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      {editingSched ? 'Batal' : 'Atur Jadwal'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        'schedule',
                        parsed.schedule || schedMeta.copySummary,
                        'Jadwal Publish'
                      )
                    }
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
              </div>

              {/* Primary 3-Column Metric Grid: Hari | Tanggal | Jam Publish */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Col 1: Hari */}
                <div className="rounded-xl bg-[#0a0f1a]/95 border border-slate-800/90 px-4 py-3 flex flex-col justify-between gap-1">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-400" /> Hari
                    </span>
                    {schedMeta.isWeekend && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[9px]">
                        WEEKEND
                      </span>
                    )}
                  </div>
                  <div className="text-xl font-black text-white tracking-tight leading-tight mt-0.5">
                    {schedMeta.day}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{schedMeta.daySub}</div>
                </div>

                {/* Col 2: Tanggal */}
                <div className="rounded-xl bg-[#0a0f1a]/95 border border-slate-800/90 px-4 py-3 flex flex-col justify-between gap-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <CalendarDays className="w-3.5 h-3.5 text-sky-400" /> Tanggal
                  </div>
                  <div className="text-xl font-black font-mono-num text-sky-200 tracking-tight leading-tight mt-0.5">
                    {schedMeta.dateLabel}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {schedMeta.isoDate || 'Target kalender tayang'}
                  </div>
                </div>

                {/* Col 3: Jam Publish */}
                <div className="rounded-xl bg-[#0a0f1a]/95 border border-slate-800/90 px-4 py-3 flex flex-col justify-between gap-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" /> Jam Publish
                  </div>
                  <div className="text-xl font-black font-mono-num text-emerald-300 tracking-tight leading-tight mt-0.5">
                    {schedMeta.timeLabel}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate" title={schedMeta.subTimeNote}>
                    {schedMeta.subTimeNote}
                  </div>
                </div>
              </div>

              {/* Inline Schedule Quick-Edit Drawer */}
              {editingSched && (
                <div className="rounded-xl bg-[#0a0f1a] border border-sky-500/40 p-3 flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-300">
                    <span>Pilih Tanggal</span>
                    <input
                      type="date"
                      value={schedDate}
                      onChange={(e) => setSchedDate(e.target.value)}
                      className="rounded-lg bg-[#111827] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-white focus:outline-none focus:border-sky-400"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-300">
                    <span>Jam Publish (WIB)</span>
                    <input
                      type="time"
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                      className="rounded-lg bg-[#111827] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-white focus:outline-none focus:border-sky-400"
                    />
                  </label>
                  <div className="text-xs text-slate-400 pb-1.5 flex-1 min-w-[140px]">
                    {previewEditDay ? (
                      <span>
                        Hari otomatis: <b className="text-amber-300">{previewEditDay.day}</b>, {previewEditDay.dateLabel}
                      </span>
                    ) : (
                      <span>Hari otomatis dihitung dari tanggal</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleCommitSchedule}
                    disabled={savingSched}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" /> {savingSched ? 'Menyimpan...' : 'Simpan Jadwal'}
                  </button>
                </div>
              )}

              {/* Platform Strip + Optional Extra Notes (e.g. Reel Economy Slot Alternatif / Hindari / Prosedur) */}
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300 bg-[#0a0f1a]/75 border border-slate-800/80 rounded-lg px-3 py-2">
                <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-bold text-slate-400">Platform:</span>
                <span className="text-slate-100 font-semibold">{schedMeta.platforms}</span>
              </div>

              {schedMeta.extraNotes.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {schedMeta.extraNotes.map((note, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-[#0a0f1a]/80 border border-slate-800/80 px-3 py-2 text-xs leading-relaxed"
                    >
                      <span className="font-extrabold text-emerald-300 mr-1.5">{note.label}:</span>
                      <span className="text-slate-300">{note.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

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
