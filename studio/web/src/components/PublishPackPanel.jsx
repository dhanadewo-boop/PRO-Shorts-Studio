import { useEffect, useMemo, useRef, useState } from 'react';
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
  Upload,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Film,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  Link2,
  ListVideo,
} from 'lucide-react';
import { api, mediaUrl } from '../api.js';
import { decorateChannel } from '../channelUtils.js';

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

function parseScheduleMetadata({ scheduleText, md, preProdText, channel, channelConfig = null, savedSchedule }) {
  const dec = channelConfig ? decorateChannel(channelConfig) : null;
  const fallbackMeta = CHANNEL_SCHEDULE_DEFAULTS[channel] || CHANNEL_SCHEDULE_DEFAULTS['daily-psychology'];
  const chMeta = dec
    ? {
        label: dec.label || fallbackMeta.label,
        badgeClass: dec.badgeClass || fallbackMeta.badgeClass,
        cardAccent: dec.scheduleCardAccent || fallbackMeta.cardAccent,
        defaultTime: dec.schedule?.defaultTime || fallbackMeta.defaultTime,
        platforms: dec.schedule?.platforms || dec.platforms || fallbackMeta.platforms,
        slotHint: dec.schedule?.slotHint || fallbackMeta.slotHint,
      }
    : fallbackMeta;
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
  const publicReply = cleanPublishBlock(extractSection(md, /balasan publik/i));
  const dmMessage = cleanPublishBlock(extractSection(md, /pesan dm/i));
  const tags = cleanPublishBlock(extractSection(md, /tags?\s*(youtube)?/i));
  const h1Match = String(md || '').match(/^#\s+(?:Paket Publikasi\s*[—–-]\s*)?(.+)$/im);
  const packTitle = h1Match ? h1Match[1].trim() : '';

  const isLongForm = Boolean(ytDesc && !fbCaption && !tiktokCaption);
  const hasStructured =
    Boolean(schedule) ||
    titles.length > 0 ||
    Boolean(ytDesc || fbCaption || tiktokCaption || pinned || dmMessage || tags);
  return {
    hasStructured,
    isLongForm,
    packTitle,
    schedule,
    titles,
    ytDesc,
    fbCaption,
    tiktokCaption,
    pinned,
    publicReply,
    dmMessage,
    tags,
  };
}

function withTitleFirstLine(text, title) {
  const body = String(text || '').trim();
  const cleanTitle = String(title || '').trim();
  if (!body || !cleanTitle) return body;
  const firstLine = body.split(/\r?\n/)[0].trim();
  if (firstLine.startsWith('📄') || firstLine.toLowerCase().includes(cleanTitle.toLowerCase().slice(0, 20))) {
    return body;
  }
  return `📄 ${cleanTitle}\n\n${body}`;
}

function extractGDriveFileId(input) {
  const s = String(input || '').trim();
  if (!s) return '';
  const m1 = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
  if (m1) return m1[1];
  const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (m2) return m2[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  return '';
}

function toGDriveDirectUrl(input) {
  const s = String(input || '').trim();
  if (!s) return '';
  const folderM = s.match(/\/folders\/([a-zA-Z0-9_-]{15,})/);
  if (folderM) {
    return `https://drive.google.com/drive/folders/${folderM[1]}?usp=sharing`;
  }
  const id = extractGDriveFileId(s);
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : '';
}

function parseSoloLynkPack(md) {
  const text = String(md || '');
  const gdriveMatch = text.match(/Link Direct Download GDrive:\*\*\s*(.+)$/im);
  const lynkMatch = text.match(/Link Produk Lynk\.id Final:\*\*\s*(.+)$/im);
  const titleMatch = text.match(/Judul Produk:\*\*\s*(.+)$/im);
  const coverMatch = text.match(/Cover Produk[^:]*:\*\*\s*(.+)$/im);
  const descMatch = text.match(/Deskripsi Produk:\*\*\s*\r?\n\s*```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/i);

  const cleanVal = (m) => {
    const v = m ? m[1].trim().replace(/^`|`$/g, '') : '';
    return /MENUNGGU/i.test(v) ? '' : v;
  };
  return {
    gdriveUrl: cleanVal(gdriveMatch),
    lynkUrl: cleanVal(lynkMatch),
    productTitle: cleanVal(titleMatch),
    coverPath: cleanVal(coverMatch),
    productDesc: descMatch ? descMatch[1].trim() : '',
  };
}

function patchSoloLinksInMarkdown(md, { gdriveDirect, lynkUrl }) {
  let out = String(md || '');
  if (gdriveDirect) {
    out = out.replace(
      /(-\s*\*\*Link Direct Download GDrive:\*\*\s*).+$/im,
      `$1${gdriveDirect}`
    );
  }
  if (lynkUrl) {
    const cleanLynk = lynkUrl.trim();
    out = out.replace(
      /(-\s*\*\*Link Produk Lynk\.id Final:\*\*\s*).+$/im,
      `$1${cleanLynk}`
    );
    out = out.replace(/\[MENUNGGU LINK LYNK\.ID\]/gi, cleanLynk);
    // Also update any existing lynk.id product URL inside ## Pesan DM section
    out = out.replace(
      /(##\s*Pesan DM[\s\S]*?)https:\/\/lynk\.id\/dhana_mulya\/[a-zA-Z0-9_-]+/i,
      `$1${cleanLynk}`
    );
  }
  return out;
}

export default function PublishPackPanel({
  open,
  channel = 'daily-psychology',
  channelConfig = null,
  slug = '',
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

  // Phase 2: YouTube Auto-Upload (Private Draft) state
  const isYouTubeChannel = channelConfig
    ? channelConfig.analyticsMode !== 'csv'
    : (channel === 'daily-psychology' || channel === 'reel-economy');
  const isSoloChannel = channelConfig
    ? channelConfig.blueprint === 'shorts-html'
    : channel === 'solo-builder';
  const [gdriveInput, setGdriveInput] = useState('');
  const [lynkInput, setLynkInput] = useState('');
  const [savingLinks, setSavingLinks] = useState(false);
  const [ytPanelOpen, setYtPanelOpen] = useState(true);
  const [ytReady, setYtReady] = useState(null);
  const [ytLoadingReady, setYtLoadingReady] = useState(false);
  const [ytTitle, setYtTitle] = useState('');
  const [ytVideoPath, setYtVideoPath] = useState('');
  const [ytThumbPath, setYtThumbPath] = useState('');
  const [ytPlaylistId, setYtPlaylistId] = useState('');
  const [ytRefreshingPlaylists, setYtRefreshingPlaylists] = useState(false);
  const [ytIncludeSchedule, setYtIncludeSchedule] = useState(false);
  const [ytUploadJob, setYtUploadJob] = useState(null);
  const [ytUploading, setYtUploading] = useState(false);
  const [ytUploadingThumb, setYtUploadingThumb] = useState(false);
  const [thumbBust, setThumbBust] = useState(Date.now());
  const customThumbInputRef = useRef(null);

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
  const soloPack = useMemo(() => parseSoloLynkPack(publishPack?.content || ''), [publishPack?.content]);
  const clipboardTitle = soloPack.productTitle || parsed?.packTitle || episodeTitle || slug || '';
  const dmWithTitle = useMemo(
    () => withTitleFirstLine(parsed?.dmMessage || '', clipboardTitle),
    [parsed?.dmMessage, clipboardTitle]
  );
  const convertedGdrive = useMemo(() => toGDriveDirectUrl(gdriveInput), [gdriveInput]);

  useEffect(() => {
    if (!open || !isSoloChannel) return;
    setGdriveInput(soloPack.gdriveUrl || '');
    setLynkInput(soloPack.lynkUrl || '');
  }, [open, isSoloChannel, soloPack.gdriveUrl, soloPack.lynkUrl]);

  const handleSaveSoloLinks = async () => {
    if (!onSave || savingLinks) return;
    const direct = convertedGdrive || soloPack.gdriveUrl;
    const lynk = lynkInput.trim();
    if (!direct && !lynk) {
      onNotify?.('Paste link GDrive atau link Lynk.id dulu sebelum menyimpan.', 'err');
      return;
    }
    setSavingLinks(true);
    try {
      const updated = patchSoloLinksInMarkdown(publishPack?.content || draft, {
        gdriveDirect: direct,
        lynkUrl: lynk,
      });
      await onSave(updated);
      setDraft(updated);
      onNotify?.(
        lynk
          ? 'Link GDrive & Lynk.id tersimpan ke publish-pack.md! Tinggal bilang "push notion" ke Antigravity.'
          : 'Link Direct Download GDrive tersimpan ke publish-pack.md!'
      );
    } finally {
      setSavingLinks(false);
    }
  };
  const schedMeta = useMemo(
    () =>
      parseScheduleMetadata({
        scheduleText: parsed?.schedule || '',
        md: publishPack?.content || '',
        preProdText: preProdHeader,
        channel,
        channelConfig,
        savedSchedule,
      }),
    [parsed?.schedule, publishPack?.content, preProdHeader, channel, channelConfig, savedSchedule]
  );

  useEffect(() => {
    setSchedDate(savedSchedule?.date || schedMeta.isoDate || '');
    const firstTimeMatch = String(savedSchedule?.time || schedMeta.timeLabel || '').match(/(\d{1,2}:\d{2})/);
    setSchedTime(firstTimeMatch ? firstTimeMatch[1].padStart(5, '0') : '');
  }, [savedSchedule, schedMeta.isoDate, schedMeta.timeLabel, open]);

  // Load uploadable MP4 / Thumbnail assets + YouTube account status when Publish Pack opens
  useEffect(() => {
    if (!open || !isYouTubeChannel || !slug) return;
    let cancelled = false;
    setYtLoadingReady(true);
    setYtUploadJob(null);
    setYtUploading(false);
    api
      .getYouTubeUploadReady(channel, slug)
      .then((res) => {
        if (cancelled) return;
        setYtReady(res);
        setYtVideoPath(res.assets?.videos?.[0]?.path || '');
        setYtThumbPath(res.assets?.thumbnails?.[0]?.path || '');
        setYtPlaylistId(res.defaultPlaylistId || '');
      })
      .catch((err) => {
        if (!cancelled) onNotify?.(err.message, 'err');
      })
      .finally(() => {
        if (!cancelled) setYtLoadingReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isYouTubeChannel, channel, slug, onNotify]);

  // Default YouTube title from parsed publish-pack titles
  useEffect(() => {
    if (!open) return;
    const firstTitle = parsed?.titles?.[0] || episodeTitle || '';
    setYtTitle(firstTitle.slice(0, 100));
  }, [open, parsed?.titles, episodeTitle]);

  const computedPublishAtIso = useMemo(() => {
    if (!schedDate || !/^\d{4}-\d{2}-\d{2}$/.test(schedDate)) return null;
    const hhmm = /^\d{2}:\d{2}$/.test(schedTime) ? schedTime : channel === 'reel-economy' ? '21:00' : '14:00';
    const candidate = `${schedDate}T${hhmm}:00+07:00`;
    const ms = Date.parse(candidate);
    if (Number.isNaN(ms) || ms < Date.now() + 5 * 60_000) return null;
    return candidate;
  }, [schedDate, schedTime, channel]);

  const handlePickCustomThumb = async (file) => {
    if (!file || ytUploadingThumb || !slug) return;
    setYtUploadingThumb(true);
    try {
      const res = await api.uploadCustomThumbnail(channel, slug, file);
      setYtReady((prev) => (prev ? { ...prev, assets: res.assets } : prev));
      if (res.uploaded?.path) {
        setYtThumbPath(res.uploaded.path);
        setThumbBust(Date.now());
      }
      onNotify?.(`Thumbnail "${res.uploaded?.name}" tersimpan di episode & siap upload!`);
    } catch (err) {
      onNotify?.(err.message, 'err');
    } finally {
      setYtUploadingThumb(false);
    }
  };

  const handleChangeYouTubePlaylist = async (nextId) => {
    setYtPlaylistId(nextId);
    try {
      await api.saveDefaultYouTubePlaylist(channel, nextId);
    } catch {
      // non-fatal preference save
    }
  };

  const handleRefreshPlaylists = async () => {
    if (ytRefreshingPlaylists || !slug) return;
    setYtRefreshingPlaylists(true);
    try {
      const fresh = await api.getYouTubeUploadReady(channel, slug, true);
      setYtReady(fresh);
      if (fresh.defaultPlaylistId !== undefined) {
        setYtPlaylistId(fresh.defaultPlaylistId || '');
      }
      onNotify?.(`Daftar playlist diperbarui (${(fresh.playlists || []).length} playlist).`);
    } catch (err) {
      onNotify?.(err.message, 'err');
    } finally {
      setYtRefreshingPlaylists(false);
    }
  };

  const handleStartYouTubeUpload = async () => {
    if (ytUploading || !ytVideoPath || !ytTitle.trim()) return;
    const selectedPlaylist = (ytReady?.playlists || []).find((p) => p.id === ytPlaylistId);
    setYtUploading(true);
    setYtUploadJob({ status: 'running', pct: 2, message: 'Memulai upload ke YouTube...' });
    try {
      const { jobId } = await api.startYouTubeUpload(channel, slug, {
        videoPath: ytVideoPath,
        thumbnailPath: ytThumbPath || '',
        title: ytTitle.trim(),
        description: parsed?.ytDesc || '',
        tags: parsed?.tags || '',
        categoryId: '27',
        publishAt: ytIncludeSchedule && computedPublishAtIso ? computedPublishAtIso : null,
        playlistId: ytPlaylistId || '',
        playlistTitle: selectedPlaylist?.title || '',
      });

      const poll = async () => {
        try {
          const st = await api.getYouTubeUploadStatus(jobId);
          setYtUploadJob(st);
          if (st.status === 'running') {
            setTimeout(poll, 700);
          } else {
            setYtUploading(false);
            if (st.status === 'done') {
              onNotify?.(`Video berhasil di-upload ke YouTube (${st.result?.videoId})!`);
              api
                .getYouTubeUploadReady(channel, slug)
                .then((fresh) => setYtReady(fresh))
                .catch(() => { });
            } else {
              onNotify?.(st.error || 'Upload YouTube gagal', 'err');
            }
          }
        } catch (err) {
          setYtUploading(false);
          setYtUploadJob({ status: 'error', error: err.message, message: err.message });
          onNotify?.(err.message, 'err');
        }
      };
      setTimeout(poll, 600);
    } catch (err) {
      setYtUploading(false);
      setYtUploadJob({ status: 'error', error: err.message, message: err.message });
      onNotify?.(err.message, 'err');
    }
  };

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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition ${effectiveMode === 'cards'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                    }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> Siap Copy
                </button>
                <button
                  onClick={() => setMode('raw')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition ${effectiveMode === 'raw'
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
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer border transition ${editingSched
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
                  <div className="text-xs text-slate-400 pb-1.5 flex-1 min-w-35">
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

            {/* Row 0.5 (Solo Builder): 1-Stop GDrive Direct Download Converter + Lynk.id Saver */}
            {isSoloChannel && (
              <section className="rounded-xl bg-[#0f172a] border border-sky-500/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-sky-400" />
                    <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                      Paket GDrive &amp; Lynk.id (0× Bolak-Balik)
                    </span>
                    {soloPack.gdriveUrl && soloPack.lynkUrl ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                        <CheckCircle2 className="w-3 h-3" /> Lengkap • Siap &quot;push notion&quot;
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                        Menunggu Link
                      </span>
                    )}
                  </div>
                  <a
                    href="https://lynk.id/admin/my-lynks/home"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 text-[11px] font-bold border border-sky-500/35"
                  >
                    Buka Lynk.id Admin <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {/* Step 1: Paste GDrive Share Link -> Instant Direct Download */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-300 block">
                    1. Paste Link Share GDrive (File atau Folder `/folders/...`) → Auto Siap Pakai
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={gdriveInput}
                      onChange={(e) => setGdriveInput(e.target.value)}
                      placeholder="https://drive.google.com/drive/folders/... atau .../file/d/..."
                      className="flex-1 rounded-lg bg-[#080d19] border border-slate-700 px-3 py-2 text-xs font-mono-num text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      disabled={!convertedGdrive}
                      onClick={() => copyText('gdrive-direct', convertedGdrive, 'Link Direct Download GDrive')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold text-xs shrink-0 cursor-pointer"
                    >
                      {copiedKey === 'gdrive-direct' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy Direct Link
                    </button>
                  </div>
                  {convertedGdrive && (
                    <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1.5 text-[11px] font-mono-num text-emerald-200 truncate">
                      ✓ Direct: {convertedGdrive}
                    </div>
                  )}
                </div>

                {/* Step 2: Quick 1-Click Copy Judul, Deskripsi & Cover for Lynk.id Block */}
                {(soloPack.productTitle || soloPack.productDesc || soloPack.coverPath) && (
                  <div className="rounded-lg bg-[#080d19] border border-slate-800 p-2.5 space-y-2">
                    <div className="text-[11px] font-bold text-slate-300">
                      2. Bahan Add Block Lynk.id (1-Klik Copy)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {soloPack.productTitle && (
                        <button
                          type="button"
                          onClick={() => copyText('lynk-title', soloPack.productTitle, 'Judul Produk Lynk.id')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-bold border border-slate-700 cursor-pointer"
                        >
                          {copiedKey === 'lynk-title' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5 text-sky-300" />}
                          Copy Judul Produk
                        </button>
                      )}
                      {soloPack.productDesc && (
                        <button
                          type="button"
                          onClick={() => copyText('lynk-desc', soloPack.productDesc, 'Deskripsi Produk Lynk.id')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-bold border border-slate-700 cursor-pointer"
                        >
                          {copiedKey === 'lynk-desc' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5 text-sky-300" />}
                          Copy Deskripsi Produk
                        </button>
                      )}
                      {soloPack.coverPath && (
                        <button
                          type="button"
                          onClick={() => copyText('lynk-cover', soloPack.coverPath, 'Path Cover Lynk.id')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-bold border border-slate-700 cursor-pointer"
                          title={soloPack.coverPath}
                        >
                          {copiedKey === 'lynk-cover' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <ImageIcon className="w-3.5 h-3.5 text-amber-300" />}
                          Copy Path Cover
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Step 3: Paste Final Lynk.id Product URL & Save into publish-pack.md */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-300 block">
                    3. Paste Link Produk Lynk.id Final → Simpan ke <code>publish-pack.md</code> (lalu bilang &quot;push notion&quot;)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={lynkInput}
                      onChange={(e) => setLynkInput(e.target.value)}
                      placeholder="https://lynk.id/dhana_mulya/xxxxxxxxxxxx"
                      className="flex-1 rounded-lg bg-[#080d19] border border-slate-700 px-3 py-2 text-xs font-mono-num text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      disabled={savingLinks || (!convertedGdrive && !lynkInput.trim())}
                      onClick={handleSaveSoloLinks}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold text-xs shrink-0 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingLinks ? 'Menyimpan...' : 'Simpan ke Publish Pack'}
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Row 0.5: YouTube Auto-Upload Private Draft (OAuth2) — Daily Psychology & Reel Economy */}
            {isYouTubeChannel && (
              <section className="rounded-xl bg-[#101626] border border-rose-500/35 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Upload className="w-4 h-4 text-rose-400" />
                    <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                      Upload Draft ke YouTube (OAuth2)
                    </span>
                    {ytReady?.account?.connected ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                        <ShieldCheck className="w-3 h-3" />
                        {ytReady.account.customUrl || ytReady.account.channelTitle}
                        {ytReady.account.hasUploadScope ? ' • Upload Ready' : ' • Perlu Re-Auth'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                        Belum Terhubung
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setYtPanelOpen((v) => !v)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-slate-300 border border-slate-700 cursor-pointer"
                  >
                    {ytPanelOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {ytPanelOpen ? 'Sembunyikan' : 'Buka Panel Upload'}
                  </button>
                </div>

                {/* Previous upload history for this episode */}
                {ytReady?.history?.length > 0 && (
                  <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-extrabold text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        Episode ini sudah pernah di-upload ({ytReady.history[0].videoId})
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Status: <strong className="uppercase">{ytReady.history[0].privacyStatus}</strong>
                        {ytReady.history[0].publishAt ? ` • Jadwal: ${new Date(ytReady.history[0].publishAt).toLocaleString('id-ID')}` : ''}
                        {' • '}
                        {new Date(ytReady.history[0].uploadedAt).toLocaleString('id-ID')}
                        {ytReady.history[0].thumbnailNote ? ` • ${ytReady.history[0].thumbnailNote}` : ''}
                        {ytReady.history[0].playlistNote ? ` • ${ytReady.history[0].playlistNote}` : ''}
                      </div>
                    </div>
                    <a
                      href={ytReady.history[0].studioUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shrink-0"
                    >
                      Buka di YT Studio <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {ytPanelOpen && (
                  <div className="space-y-3 pt-1">
                    {ytLoadingReady ? (
                      <div className="text-xs text-slate-400 flex items-center gap-2 py-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-400" />
                        Memindai file MP4 final & thumbnail episode...
                      </div>
                    ) : !ytReady?.account?.connected || !ytReady?.account?.hasUploadScope ? (
                      <div className="rounded-lg bg-amber-500/10 border border-amber-500/35 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
                        <span className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          Akun YouTube belum terhubung atau belum punya scope <code>youtube.upload</code>.
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            window.open(api.getYouTubeOAuthStartUrl(channel), '_blank', 'width=560,height=680')
                          }
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold cursor-pointer"
                        >
                          Hubungkan OAuth
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Title Selector & Editor */}
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-slate-300">Judul Video YouTube</span>
                            <div className="flex items-center gap-1.5">
                              {(parsed?.titles || []).slice(0, 3).map((t, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => setYtTitle(t.slice(0, 100))}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition ${ytTitle === t.slice(0, 100)
                                    ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                                    }`}
                                >
                                  Opsi {i + 1}
                                </button>
                              ))}
                              <span
                                className={`font-mono-num text-[10px] ${ytTitle.length > 95 ? 'text-amber-300' : 'text-slate-500'
                                  }`}
                              >
                                {ytTitle.length}/100
                              </span>
                            </div>
                          </div>
                          <input
                            type="text"
                            maxLength={100}
                            value={ytTitle}
                            onChange={(e) => setYtTitle(e.target.value)}
                            placeholder="Masukkan judul video YouTube..."
                            className="w-full rounded-lg bg-[#080d19] border border-slate-700 px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-rose-400"
                          />
                        </div>

                        {/* File Pickers: Video MP4 + Thumbnail */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <label className="space-y-1 text-[11px] block">
                            <span className="font-bold text-slate-300 flex items-center gap-1.5">
                              <Film className="w-3.5 h-3.5 text-sky-400" /> File Video Final (MP4)
                            </span>
                            {ytReady?.assets?.videos?.length > 0 ? (
                              <select
                                value={ytVideoPath}
                                onChange={(e) => setYtVideoPath(e.target.value)}
                                disabled={ytUploading}
                                className="w-full rounded-lg bg-[#080d19] border border-slate-700 px-2.5 py-2 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-sky-400"
                              >
                                {ytReady.assets.videos.map((v) => (
                                  <option key={v.path} value={v.path}>
                                    {v.label} ({v.sizeMB} MB)
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-2.5 py-2 text-rose-200">
                                Belum ada file MP4 di folder episode/output. Render final dulu.
                              </div>
                            )}
                          </label>

                          <div
                            className="space-y-1.5 text-[11px]"
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              const f = e.dataTransfer?.files?.[0];
                              if (f && f.type.startsWith('image/')) handlePickCustomThumb(f);
                            }}
                          >
                            <input
                              ref={customThumbInputRef}
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handlePickCustomThumb(f);
                                e.target.value = '';
                              }}
                            />
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                <ImageIcon className="w-3.5 h-3.5 text-amber-400" /> Thumbnail (Web App / GPT)
                              </span>
                              <button
                                type="button"
                                disabled={ytUploading || ytUploadingThumb}
                                onClick={() => customThumbInputRef.current?.click()}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-[10px] font-extrabold cursor-pointer disabled:opacity-50"
                                title="Pilih gambar PNG/JPG hasil GPT dari komputer Anda (atau drag-drop ke sini)"
                              >
                                <Upload className="w-3 h-3" />
                                {ytUploadingThumb ? 'Menyimpan...' : 'Pilih File / GPT'}
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <select
                                value={ytThumbPath}
                                onChange={(e) => setYtThumbPath(e.target.value)}
                                disabled={ytUploading}
                                className="flex-1 min-w-0 rounded-lg bg-[#080d19] border border-slate-700 px-2.5 py-2 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-400"
                              >
                                <option value="">(Tanpa Thumbnail Kustom)</option>
                                {(ytReady?.assets?.thumbnails || []).map((t) => (
                                  <option key={t.path} value={t.path}>
                                    {t.label} ({t.sizeKB} KB)
                                  </option>
                                ))}
                              </select>
                              {ytThumbPath && (
                                <img
                                  src={mediaUrl(ytThumbPath, thumbBust)}
                                  alt="Preview thumbnail"
                                  className="h-10 w-10 rounded-md object-cover border border-amber-500/40 bg-slate-900 shrink-0"
                                  title="Preview thumbnail terpilih (auto-kompres <2 MB saat upload)"
                                />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Auto-Add Playlist Selector */}
                        <div className="space-y-1 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-300 flex items-center gap-1.5">
                              <ListVideo className="w-3.5 h-3.5 text-violet-400" /> Auto-Masuk Playlist YouTube
                              <span className="text-[10px] font-normal text-slate-500">(tersimpan otomatis sebagai default channel)</span>
                            </span>
                            <button
                              type="button"
                              disabled={ytUploading || ytRefreshingPlaylists}
                              onClick={handleRefreshPlaylists}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                              title="Muat ulang daftar playlist dari YouTube"
                            >
                              <RefreshCw className={`w-3 h-3 ${ytRefreshingPlaylists ? 'animate-spin' : ''}`} />
                              Refresh
                            </button>
                          </div>
                          <select
                            value={ytPlaylistId}
                            onChange={(e) => handleChangeYouTubePlaylist(e.target.value)}
                            disabled={ytUploading}
                            className="w-full rounded-lg bg-[#080d19] border border-slate-700 px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-violet-400"
                          >
                            <option value="">(Tanpa Playlist)</option>
                            {(ytReady?.playlists || []).map((pl) => (
                              <option key={pl.id} value={pl.id}>
                                {pl.title} ({pl.itemCount} video)
                              </option>
                            ))}
                          </select>
                          {ytReady?.playlistError && (
                            <div className="text-[10px] text-amber-300">{ytReady.playlistError}</div>
                          )}
                        </div>

                        {/* Metadata summary + optional publishAt + Upload button */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="space-y-1">
                            <div className="text-[11px] text-slate-400">
                              Ikut ter-upload: <strong className="text-slate-200">Deskripsi YT</strong> ({(parsed?.ytDesc || '').length} kar) •{' '}
                              <strong className="text-slate-200">Tags</strong> ({parsed?.tags ? parsed.tags.split(/[,\n]+/).filter(Boolean).length : 0} tag) •{' '}
                              <strong className="text-emerald-300">Private Draft</strong>
                            </div>
                            <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={ytIncludeSchedule && Boolean(computedPublishAtIso)}
                                disabled={!computedPublishAtIso || ytUploading}
                                onChange={(e) => setYtIncludeSchedule(e.target.checked)}
                                className="rounded border-slate-600 bg-slate-900 text-rose-500"
                              />
                              {computedPublishAtIso ? (
                                <span>
                                  Sertakan jadwal tayang (<code className="text-emerald-300">{schedDate} {schedTime || '14:00'} WIB</code>)
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  (Atur tanggal & jam di masa depan pada Jadwal Publish di atas jika ingin sertakan jadwal)
                                </span>
                              )}
                            </label>
                          </div>

                          <button
                            type="button"
                            onClick={handleStartYouTubeUpload}
                            disabled={ytUploading || !ytVideoPath || !ytTitle.trim()}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-45 text-white font-extrabold text-xs shadow-lg transition cursor-pointer shrink-0"
                          >
                            {ytUploading ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            {ytUploading
                              ? `Mengupload (${ytUploadJob?.pct || 0}%)...`
                              : 'Upload Draft ke YouTube'}
                          </button>
                        </div>

                        {/* Live Upload Progress Bar & Result */}
                        {ytUploadJob && (
                          <div
                            className={`rounded-lg border p-3 space-y-2 text-xs ${ytUploadJob.status === 'done'
                              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-100'
                              : ytUploadJob.status === 'error'
                                ? 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                                : 'bg-[#080d19] border-sky-500/40 text-sky-100'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold">{ytUploadJob.message}</span>
                              <span className="font-mono-num font-extrabold">{ytUploadJob.pct || 0}%</span>
                            </div>
                            {ytUploadJob.status === 'running' && (
                              <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                                <div
                                  className="h-full bg-rose-400 transition-all duration-300"
                                  style={{ width: `${Math.max(3, ytUploadJob.pct || 0)}%` }}
                                />
                              </div>
                            )}
                            {ytUploadJob.status === 'done' && ytUploadJob.result && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                                <div className="text-slate-300">
                                  {ytUploadJob.result.thumbnailNote || 'Draft siap dicek di YouTube Studio.'}{' '}
                                  {ytUploadJob.result.playlistNote ? `• ${ytUploadJob.result.playlistNote} ` : ''}
                                  {ytUploadJob.result.scheduleNote ? `• ${ytUploadJob.result.scheduleNote}` : ''}
                                </div>
                                <a
                                  href={ytUploadJob.result.studioUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold"
                                >
                                  1-Klik Publish di YT Studio <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="text-[10px] text-slate-500 leading-relaxed">
                          Catatan: Upload menunggu YouTube selesai memproses video sebelum mengunci thumbnail kustom agar tidak tertimpa. <b>Auto-Playlist</b> berjalan otomatis via API, sedangkan <b>Related Video (Shorts)</b> belum tersedia di YouTube Data API v3 sehingga tetap dipilih manual 1-klik di YT Studio.
                        </div>
                      </>
                    )}
                  </div>
                )}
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

            {/* Row 2: Deskripsi/Caption (FULL WIDTH single card jika cuma 1 platform, 2 kolom hanya jika ≥2 platform) */}
            <div className={`grid grid-cols-1 ${[parsed.ytDesc, parsed.fbCaption, parsed.tiktokCaption].filter(Boolean).length > 1 ? 'lg:grid-cols-2' : ''} gap-4`}>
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

            {/* Row 3.5: Pesan DM (Solo Builder — Link Lynk.id dengan Judul di Baris 1) */}
            {dmWithTitle && (
              <section className="rounded-xl bg-[#111827] border border-emerald-500/35 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    Pesan DM Kirim Link (Judul di Baris 1 — Anti Tertukar di Clipboard)
                  </span>
                  <button
                    onClick={() => copyText('dm', dmWithTitle, 'Pesan DM (+ Judul)')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-xs font-bold cursor-pointer border border-emerald-500/35 shrink-0"
                  >
                    {copiedKey === 'dm' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy Pesan DM
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-100 bg-[#0a0f1a] border border-slate-800 rounded-xl p-4 leading-relaxed select-all">
                  {dmWithTitle}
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
