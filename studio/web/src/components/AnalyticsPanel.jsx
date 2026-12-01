import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Flame,
  FolderInput,
  Globe,
  Info,
  Link2,
  Monitor,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Tv,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../api.js';
import { CHANNEL_PROFILES } from './ChannelLauncher.jsx';

function formatNum(n) {
  return Number(n || 0).toLocaleString('id-ID');
}

function formatSec(sec) {
  const n = Math.max(0, Math.round(Number(sec || 0)));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatRelTime(iso) {
  if (!iso) return 'Belum pernah sync';
  const diffMs = Date.now() - Date.parse(iso);
  if (Number.isNaN(diffMs)) return iso;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  const days = Math.floor(hrs / 24);
  return `${days} hari lalu`;
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
}

const SEVERITY_STYLES = {
  critical: {
    wrap: 'border-rose-500/40 bg-rose-500/[0.07]',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    icon: AlertTriangle,
    iconColor: 'text-rose-400',
    actionBox: 'bg-rose-950/40 border-rose-500/30 text-rose-100',
  },
  warning: {
    wrap: 'border-amber-500/40 bg-amber-500/[0.07]',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    icon: Flame,
    iconColor: 'text-amber-400',
    actionBox: 'bg-amber-950/35 border-amber-500/30 text-amber-100',
  },
  win: {
    wrap: 'border-emerald-500/40 bg-emerald-500/[0.07]',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400',
    actionBox: 'bg-emerald-950/35 border-emerald-500/30 text-emerald-100',
  },
  tip: {
    wrap: 'border-sky-500/35 bg-sky-500/[0.06]',
    badge: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    icon: Sparkles,
    iconColor: 'text-sky-400',
    actionBox: 'bg-sky-950/35 border-sky-500/30 text-sky-100',
  },
};

const TAG_BADGE_STYLES = {
  WINNER: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  'RETENSI KUAT': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  'CTR KUAT': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  'ADA SHARE': 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  'DROP CEPAT': 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  'HOOK LEMAH': 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  'CTR RENDAH': 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  'LOW REACH': 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  'TERLALU PANJANG': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  'DURASI PANJANG': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  '2x/HARI': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  'BARU (<72J)': 'bg-slate-700/60 text-slate-300 border-slate-600/60',
};

const TONE_DOT = {
  good: 'bg-emerald-400',
  warn: 'bg-amber-400',
  bad: 'bg-rose-400',
  neutral: 'bg-sky-400',
};

// ---------------------------------------------------------------------------
// Lightweight Interactive SVG: Daily Views & AVD Trend
// ---------------------------------------------------------------------------
function DailyTrendChart({ data = [], accentHex = '#38bdf8' }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!data.length) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-500">
        Belum ada data tren harian pada rentang ini.
      </div>
    );
  }
  const W = 560;
  const H = 175;
  const padL = 36;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const maxViews = Math.max(1, ...data.map((d) => d.views || 0));
  const barW = Math.max(4, Math.min(22, (innerW / data.length) * 0.65));
  const stepX = innerW / data.length;
  const active = hoverIdx != null ? data[hoverIdx] : data[data.length - 1];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#080d19] border border-slate-800/80 rounded-lg px-3 py-1.5">
        <span className="font-mono-num text-slate-300 font-semibold">{active?.day || '—'}</span>
        <div className="flex items-center gap-3 font-mono-num">
          <span className="text-sky-300 font-bold">{formatNum(active?.views || 0)} views</span>
          {active?.avdSec > 0 && <span className="text-emerald-300">AVD {formatSec(active.avdSec)}</span>}
          {active?.retentionPct > 0 && <span className="text-amber-300">{active.retentionPct}% ret</span>}
          {active?.uploads > 1 && (
            <span className="text-rose-300 font-bold">{active.uploads}x upload!</span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-44 select-none">
        {[0, 0.5, 1].map((frac) => {
          const y = padT + innerH * (1 - frac);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1e293b" strokeDasharray="3 3" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fill="#64748b" fontSize="9">
                {Math.round(maxViews * frac)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const h = Math.max(2, ((d.views || 0) / maxViews) * innerH);
          const x = padL + i * stepX + (stepX - barW) / 2;
          const y = padT + innerH - h;
          const isHovered = hoverIdx === i;
          const fill = d.uploads > 1 ? '#f59e0b' : accentHex;
          return (
            <g
              key={d.day}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={padL + i * stepX}
                y={padT}
                width={stepX}
                height={innerH}
                fill={isHovered ? 'rgba(148,163,184,0.08)' : 'transparent'}
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx="3"
                fill={fill}
                fillOpacity={isHovered ? 1 : 0.78}
              />
              {(i === 0 || i === data.length - 1 || i === Math.floor(data.length / 2)) && (
                <text
                  x={x + barW / 2}
                  y={H - 7}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="9"
                >
                  {d.day.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lightweight Interactive SVG: Audience Retention Curve per Video
// ---------------------------------------------------------------------------
function RetentionCurveChart({ retention }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const points = retention?.points || [];
  const diag = retention?.diagnosis;

  if (!points.length) {
    return (
      <div className="rounded-xl bg-[#080c17] border border-slate-800 p-4 text-xs text-slate-400">
        {diag?.summary || 'Data kurva retensi belum tersedia dari YouTube Analytics untuk video ini.'}
      </div>
    );
  }

  const W = 640;
  const H = 190;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const maxY = Math.max(100, ...points.map((p) => p.watchRatioPct || 0));

  const toX = (ratio) => padL + Math.max(0, Math.min(1, ratio)) * innerW;
  const toY = (pct) => padT + innerH - (Math.max(0, Math.min(maxY, pct)) / maxY) * innerH;

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.ratio).toFixed(1)} ${toY(p.watchRatioPct).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${toX(points[points.length - 1].ratio).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${toX(points[0].ratio).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const drop = diag?.biggestDrop;
  const activePt = hoverIdx != null ? points[hoverIdx] : null;

  return (
    <div className="space-y-3">
      {/* Summary pills */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-lg bg-[#0a1020] border border-slate-800 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
            Hook ({diag?.hookCheckpointLabel || 'Awal'})
          </div>
          <div className="font-mono-num text-base font-extrabold text-sky-300 mt-0.5">
            {diag?.hookHoldPct != null ? `${diag.hookHoldPct}%` : '—'}
          </div>
        </div>
        <div className="rounded-lg bg-[#0a1020] border border-slate-800 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Pertengahan (50%)</div>
          <div className="font-mono-num text-base font-extrabold text-amber-300 mt-0.5">
            {diag?.midPct != null ? `${diag.midPct}%` : '—'}
          </div>
        </div>
        <div className="rounded-lg bg-[#0a1020] border border-slate-800 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Akhir (95%)</div>
          <div className="font-mono-num text-base font-extrabold text-emerald-300 mt-0.5">
            {diag?.endPct != null ? `${diag.endPct}%` : '—'}
          </div>
        </div>
      </div>

      {/* Curve SVG */}
      <div className="rounded-xl bg-[#070b15] border border-slate-800/90 p-3">
        <div className="flex items-center justify-between text-[11px] mb-1.5">
          <span className="text-slate-400 font-semibold">Kurva Retensi Penonton (0% → 100%)</span>
          {activePt ? (
            <span className="font-mono-num text-sky-300 font-bold">
              {activePt.sec != null ? `${formatSec(activePt.sec)} (${Math.round(activePt.ratio * 100)}%)` : `${Math.round(activePt.ratio * 100)}%`}
              {' • '}
              {activePt.watchRatioPct}% bertahan
            </span>
          ) : drop ? (
            <span className="font-mono-num text-rose-300 font-semibold">
              Drop terbesar: -{drop.dropPct}% ({drop.fromSec != null ? `${formatSec(drop.fromSec)}–${formatSec(drop.toSec)}` : `${Math.round(drop.fromRatio * 100)}%–${Math.round(drop.toRatio * 100)}%`})
            </span>
          ) : null}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-44 select-none">
          <defs>
            <linearGradient id="retGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 25, 50, 75, 100].map((v) => {
            const y = toY(v);
            return (
              <g key={v}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1e293b" strokeDasharray="3 3" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fill="#64748b" fontSize="9">
                  {v}%
                </text>
              </g>
            );
          })}

          {/* Highlight steepest drop zone */}
          {drop && (
            <rect
              x={toX(drop.fromRatio)}
              y={padT}
              width={Math.max(8, toX(drop.toRatio) - toX(drop.fromRatio))}
              height={innerH}
              fill="rgba(244,63,94,0.16)"
              stroke="rgba(244,63,94,0.45)"
              strokeDasharray="2 2"
            />
          )}

          <path d={areaPath} fill="url(#retGrad)" />
          <path d={linePath} fill="none" stroke="#38bdf8" strokeWidth="2.2" />

          {/* Interactive hit slices */}
          {points.map((p, i) => {
            const cx = toX(p.ratio);
            const cy = toY(p.watchRatioPct);
            const sliceW = innerW / points.length;
            return (
              <g key={i}>
                <rect
                  x={cx - sliceW / 2}
                  y={padT}
                  width={Math.max(4, sliceW)}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="cursor-crosshair"
                />
                {hoverIdx === i && (
                  <>
                    <line x1={cx} y1={padT} x2={cx} y2={padT + innerH} stroke="#94a3b8" strokeDasharray="2 2" />
                    <circle cx={cx} cy={cy} r="4" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
                  </>
                )}
              </g>
            );
          })}

          {[0, 0.25, 0.5, 0.75, 1].map((r) => (
            <text key={r} x={toX(r)} y={H - 7} textAnchor="middle" fill="#64748b" fontSize="9">
              {retention.durationSeconds > 0 ? formatSec(r * retention.durationSeconds) : `${Math.round(r * 100)}%`}
            </text>
          ))}
        </svg>
      </div>

      {/* Automatic diagnosis box */}
      {diag?.summary && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-amber-300">Diagnosa Perbaikan: </span>
            {diag.summary}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Solo Builder Per-Reel Visual Breakdown & Diagnosis (from Meta Insights CSV)
// ---------------------------------------------------------------------------
function buildSoloReelDiagnosis(video, channelAvgViews) {
  const notes = [];
  const ratioVsAvg = channelAvgViews > 0 ? video.views / channelAvgViews : 1;

  if (ratioVsAvg >= 2) {
    notes.push({
      tone: 'good',
      text: `Performa luar biasa: ${ratioVsAvg.toFixed(1)}× di atas rata-rata channel (${formatNum(channelAvgViews)} views). Jadikan pola hook & topik ini template episode berikutnya.`,
    });
  } else if (ratioVsAvg < 0.5) {
    notes.push({
      tone: 'bad',
      text: `Views jauh di bawah rata-rata channel (${formatNum(video.views)} vs avg ${formatNum(channelAvgViews)}). Cek apakah hook 3 detik pertama cukup tajam atau topiknya terlalu sempit.`,
    });
  }

  if (video.avdSec > 0) {
    if (video.avdSec < 4.5) {
      notes.push({
        tone: 'bad',
        text: `AVD hanya ${video.avdSec} detik — mayoritas penonton keluar saat fase Face-Hook (0–3s) sebelum sempat melihat demo HTML. Upgrade ekspresi/visual B-Roll 0–3 detik.`,
      });
    } else if (video.avdSec >= 6) {
      notes.push({
        tone: 'good',
        text: `AVD kuat (${video.avdSec} detik / ${video.retentionPct}%) — Face-Hook berhasil mengantar penonton masuk ke bagian demo HTML.`,
      });
    } else {
      notes.push({
        tone: 'warn',
        text: `AVD sedang (${video.avdSec} detik / ${video.retentionPct}%). Percepat transisi dari Face-Hook ke momen "wow" demo agar naik di atas 6–8 detik.`,
      });
    }
  } else {
    notes.push({
      tone: 'neutral',
      text: 'Meta CSV tidak menyertakan angka "Detik dilihat rata-rata" untuk reel periode lama ini.',
    });
  }

  if (video.durationSeconds >= 33) {
    notes.push({
      tone: 'warn',
      text: `Durasi ${video.durationSeconds} detik melewati zona emas Solo Builder (21–28 detik). Padatkan demo agar selesai di bawah 26 detik.`,
    });
  } else if (video.durationSeconds >= 21 && video.durationSeconds <= 28) {
    notes.push({
      tone: 'good',
      text: `Durasi (${video.durationSeconds} detik) tepat berada di zona emas 21–28 detik.`,
    });
  }

  if (video.sameDayMultiUpload) {
    notes.push({
      tone: 'warn',
      text: 'Reel ini di-upload di tanggal yang sama dengan reel lain (≥2×/hari) — berisiko terkena kanibalisasi distribusi algoritma Reels.',
    });
  }

  if (video.shares > 0 || video.saves > 0) {
    notes.push({
      tone: 'good',
      text: `Sinyal minat nyata: ${video.saves || 0} save & ${video.shares || 0} share. Topik ini punya nilai praktis yang ingin disimpan/dibagikan penonton.`,
    });
  } else {
    notes.push({
      tone: 'warn',
      text: 'Belum ada Share maupun Save — pastikan penutup video memuat pemicu kirim ("Kirim ke admin/bos yang masih lembur ini!") dan Pinned Comment aktif.',
    });
  }

  return notes;
}

function SoloReelDetailPanel({ video, allVideos = [], notify }) {
  const [copiedCap, setCopiedCap] = useState(false);
  const channelAvgViews = useMemo(() => {
    if (!allVideos.length) return 0;
    return Math.round(allVideos.reduce((s, v) => s + (v.views || 0), 0) / allVideos.length);
  }, [allVideos]);

  const ratioVsAvg = channelAvgViews > 0 ? video.views / channelAvgViews : 0;
  const replayRatio = video.reach > 0 ? video.views / video.reach : 0;
  const hookPct = video.durationSeconds > 0 ? Math.min(35, (3 / video.durationSeconds) * 100) : 15;
  const avdPct =
    video.durationSeconds > 0 && video.avdSec > 0
      ? Math.min(100, (video.avdSec / video.durationSeconds) * 100)
      : 0;
  const notes = useMemo(() => buildSoloReelDiagnosis(video, channelAvgViews), [video, channelAvgViews]);

  const handleCopyCaption = async () => {
    const text = video.fullCaption || video.title || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCap(true);
      notify?.('Caption & hook reel disalin!');
      setTimeout(() => setCopiedCap(false), 1800);
    } catch {
      notify?.('Gagal menyalin caption', 'err');
    }
  };

  return (
    <div className="space-y-4">
      {/* 5 Metric Comparison Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="rounded-xl bg-[#080d19] border border-slate-800 px-3 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Views vs Avg</div>
          <div className="font-mono-num text-base font-black text-white mt-0.5">{formatNum(video.views)}</div>
          <div className={`text-[10px] font-mono-num font-bold ${ratioVsAvg >= 1.5 ? 'text-emerald-400' : ratioVsAvg < 0.5 ? 'text-rose-400' : 'text-slate-400'}`}>
            {ratioVsAvg > 0 ? `${ratioVsAvg.toFixed(1)}× avg (${formatNum(channelAvgViews)})` : '—'}
          </div>
        </div>

        <div className="rounded-xl bg-[#080d19] border border-slate-800 px-3 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Reach & Replay</div>
          <div className="font-mono-num text-base font-black text-sky-300 mt-0.5">{formatNum(video.reach)}</div>
          <div className="text-[10px] font-mono-num text-slate-400">
            {replayRatio > 0 ? `${replayRatio.toFixed(2)}× views/reach` : '—'}
          </div>
        </div>

        <div className="rounded-xl bg-[#080d19] border border-slate-800 px-3 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">AVD / Retensi</div>
          <div className={`font-mono-num text-base font-black mt-0.5 ${video.avdSec >= 6 ? 'text-emerald-300' : video.avdSec > 0 ? 'text-amber-300' : 'text-slate-500'}`}>
            {video.avdSec > 0 ? `${video.avdSec}s` : 'N/A'}
          </div>
          <div className="text-[10px] font-mono-num text-slate-400">
            {video.avdSec > 0 ? `${video.retentionPct}% dari ${video.durationSeconds}s` : `Durasi ${video.durationSeconds}s`}
          </div>
        </div>

        <div className="rounded-xl bg-[#080d19] border border-slate-800 px-3 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Saves & Shares</div>
          <div className="font-mono-num text-base font-black text-amber-300 mt-0.5">
            {video.saves || 0} / {video.shares || 0}
          </div>
          <div className="text-[10px] font-mono-num text-slate-400">
            {video.likes || 0} suka • {video.comments || 0} komen
          </div>
        </div>

        <div className="rounded-xl bg-[#080d19] border border-slate-800 px-3 py-2.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Watch & ER</div>
          <div className="font-mono-num text-base font-black text-violet-300 mt-0.5">
            {video.watchMinutes > 0 ? `${video.watchMinutes}m` : '—'}
          </div>
          <div className="text-[10px] font-mono-num text-slate-400">
            ER {video.engagementRate}% • {video.interactions || 0} inter
          </div>
        </div>
      </div>

      {/* Visual Timeline Retention Bar: 0-3s Face-Hook vs Demo HTML */}
      <div className="rounded-xl bg-[#080d19] border border-slate-800 p-3.5 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-slate-300">Posisi Rata-Rata Penonton Berhenti di Timeline Reel</span>
          <span className="font-mono-num text-slate-400">
            {video.avdSec > 0
              ? `Berhenti rata-rata di ${video.avdSec}s / ${video.durationSeconds}s`
              : `Total durasi ${video.durationSeconds}s (AVD tidak tersedia di CSV)`}
          </span>
        </div>
        <div className="relative h-7 rounded-lg bg-slate-900 border border-slate-800 overflow-hidden flex text-[10px] font-bold">
          <div
            className="h-full bg-amber-500/20 border-r border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0"
            style={{ width: `${hookPct}%` }}
          >
            0–3s Hook
          </div>
          <div className="flex-1 h-full bg-sky-500/10 flex items-center justify-center text-sky-300/80">
            3s – {video.durationSeconds}s Demo HTML & CTA
          </div>
          {avdPct > 0 && (
            <>
              <div
                className="absolute inset-y-0 left-0 bg-emerald-400/25 pointer-events-none"
                style={{ width: `${avdPct}%` }}
              />
              <div
                className="absolute inset-y-0 w-0.5 bg-emerald-400 shadow-[0_0_8px_#34d399]"
                style={{ left: `${avdPct}%` }}
              />
            </>
          )}
        </div>
      </div>

      {/* Auto Diagnosis for this specific Reel */}
      <div className="rounded-xl bg-[#080d19] border border-slate-800 p-3.5 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          Diagnosa Spesifik Reel Ini (Untuk Perbaikan Episode Berikutnya)
        </div>
        <div className="space-y-1.5">
          {notes.map((n, i) => (
            <div
              key={i}
              className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                n.tone === 'good'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                  : n.tone === 'bad'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-100'
                    : n.tone === 'warn'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {n.text}
            </div>
          ))}
        </div>
      </div>

      {/* Caption & Hook Copy */}
      <div className="rounded-xl bg-[#080d19] border border-slate-800 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-400">Caption & Hook Asli Reel</span>
          <button
            type="button"
            onClick={handleCopyCaption}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
          >
            {copiedCap ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copiedCap ? 'Disalin' : 'Copy Caption'}
          </button>
        </div>
        <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
          {video.fullCaption || video.title || '(Tidak ada caption di CSV)'}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Analytics Panel (Channel-Aware)
// ---------------------------------------------------------------------------
export default function AnalyticsPanel({ channel, onBackToStudio, notify }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [days, setDays] = useState(28);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);

  // Table state
  const [searchQ, setSearchQ] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // all | winners | issues
  const [sortBy, setSortBy] = useState('date'); // date | views | avd | duration | engagement

  // Selected video retention drawer
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [retentionData, setRetentionData] = useState(null);
  const [loadingRetention, setLoadingRetention] = useState(false);
  const [retentionError, setRetentionError] = useState('');

  const fileInputRef = useRef(null);
  const profile = CHANNEL_PROFILES[channel] || {};
  const accentHex =
    channel === 'daily-psychology'
      ? '#f59e0b'
      : channel === 'reel-economy'
        ? '#10b981'
        : '#38bdf8';

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getChannelAnalytics(channel);
      setData(res);
      if (res.rangeDays && [7, 28, 90].includes(res.rangeDays)) {
        setDays(res.rangeDays);
      }
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setLoading(false);
    }
  }, [channel, notify]);

  useEffect(() => {
    setSelectedVideo(null);
    setRetentionData(null);
    setRetentionError('');
    setSearchQ('');
    setFilterMode('all');
    loadAnalytics();
  }, [loadAnalytics]);

  // Listen for OAuth popup completion
  useEffect(() => {
    const onMsg = (ev) => {
      if (ev.data?.type === 'pss_oauth_done' && ev.data?.accountId === channel) {
        notify?.(`Akun YouTube '${channel}' berhasil terhubung!`);
        loadAnalytics();
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [channel, loadAnalytics, notify]);

  // Close video detail modal on Escape key
  useEffect(() => {
    if (!selectedVideo) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelectedVideo(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedVideo]);

  const handleSyncYouTube = async (overrideDays = days) => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await api.syncChannelAnalytics(channel, overrideDays);
      setData(res.dashboard);
      notify?.(`Sync YouTube (${overrideDays} hari) berhasil! Digest AI diperbarui.`);
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setSyncing(false);
    }
  };

  const handleImportFile = async (file) => {
    if (!file || importing) return;
    setImporting(true);
    try {
      const res = await api.importAnalyticsCsv(channel, file);
      setData(res.dashboard);
      notify?.(
        `Berhasil import ${res.imported?.importedVideos || 0} video dari ${file.name}!`
      );
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setImporting(false);
    }
  };

  const handleImportFromReports = async (relPath = '') => {
    if (importing) return;
    setImporting(true);
    try {
      const res = await api.importAnalyticsFromReports(channel, relPath);
      setData(res.dashboard);
      notify?.(
        `Berhasil memuat ${res.imported?.importedVideos || 0} video dari ${res.imported?.sourceFile || 'reports/'}!`
      );
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setImporting(false);
    }
  };

  const handleOpenRetention = async (video, force = false) => {
    setSelectedVideo(video);
    setRetentionError('');
    if (data?.mode !== 'youtube') {
      setRetentionData(null);
      return;
    }
    setLoadingRetention(true);
    try {
      const res = await api.getVideoRetention(channel, video.id, force);
      setRetentionData(res.retention);
    } catch (err) {
      setRetentionError(err.message);
      setRetentionData(null);
    } finally {
      setLoadingRetention(false);
    }
  };

  const handleCopyBrief = async () => {
    if (!data?.copyablePromptText) return;
    try {
      await navigator.clipboard.writeText(data.copyablePromptText);
      setCopiedBrief(true);
      notify?.('Brief perbaikan produksi disalin — siap ditempel saat brainstorm script!');
      setTimeout(() => setCopiedBrief(false), 2200);
    } catch {
      notify?.('Gagal menyalin ke clipboard', 'err');
    }
  };

  const filteredVideos = useMemo(() => {
    const list = data?.videos || [];
    const q = searchQ.trim().toLowerCase();
    let out = list.filter((v) => {
      if (q && !String(v.title || '').toLowerCase().includes(q)) return false;
      if (filterMode === 'winners') {
        return v.statusTags?.some((t) => ['WINNER', 'RETENSI KUAT', 'CTR KUAT', 'ADA SHARE'].includes(t));
      }
      if (filterMode === 'issues') {
        return v.statusTags?.some((t) =>
          ['DROP CEPAT', 'HOOK LEMAH', 'CTR RENDAH', 'TERLALU PANJANG', 'DURASI PANJANG', '2x/HARI', 'LOW REACH'].includes(t)
        );
      }
      return true;
    });

    out = [...out].sort((a, b) => {
      if (sortBy === 'views') return (b.views || 0) - (a.views || 0);
      if (sortBy === 'avd') return (b.retentionPct || b.avdSec || 0) - (a.retentionPct || a.avdSec || 0);
      if (sortBy === 'duration') return (b.durationSeconds || 0) - (a.durationSeconds || 0);
      if (sortBy === 'engagement') return (b.engagementRate || 0) - (a.engagementRate || 0);
      return String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''));
    });
    return out;
  }, [data?.videos, searchQ, filterMode, sortBy]);

  const maxBucketViews = Math.max(1, ...(data?.charts?.durationBuckets || []).map((b) => b.avgViews || 0));
  const maxWeekdayViews = Math.max(1, ...(data?.charts?.weekdayPerf || []).map((b) => b.avgViews || 0));

  return (
    <div
      className="flex-1 overflow-y-auto bg-[#070b14] text-slate-100"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingCsv(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingCsv(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingCsv(false);
        const f = e.dataTransfer?.files?.[0];
        if (f) handleImportFile(f);
      }}
    >
      {/* Hidden file input for CSV/ZIP */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.zip"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportFile(f);
          e.target.value = '';
        }}
      />

      {/* Drag overlay */}
      {isDraggingCsv && (
        <div className="fixed inset-0 z-50 bg-sky-950/75 backdrop-blur-xs flex items-center justify-center pointer-events-none">
          <div className="rounded-2xl border-2 border-dashed border-sky-400 bg-[#0b1324] px-10 py-8 text-center space-y-2 shadow-2xl">
            <Upload className="w-10 h-10 text-sky-400 mx-auto" />
            <div className="text-lg font-extrabold text-white">Lepas file CSV / ZIP di sini</div>
            <div className="text-xs text-slate-300">
              {channel === 'solo-builder'
                ? 'Meta Insights CSV (Dhana FB Reels)'
                : 'YouTube Studio Export ZIP / Table data.csv (untuk lengkapi CTR & Impressions)'}
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-5 py-5 space-y-5">
        {/* === TOP CONTROL BAR === */}
        <div className="rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-base font-black tracking-tight text-white">
                <BarChart3 className="w-4 h-4 text-sky-400" />
                Analytics Produksi — {data?.channelTitle || profile.label || channel}
              </span>
              {data?.mode === 'youtube' ? (
                data?.account?.connected ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                    <ShieldCheck className="w-3 h-3" />
                    OAuth Aktif {data.account.hasUploadScope ? '• Siap Upload' : '• Read-Only'}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => window.open(api.getYouTubeOAuthStartUrl(channel), '_blank', 'width=560,height=680')}
                    className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 cursor-pointer"
                  >
                    <Link2 className="w-3 h-3" /> Hubungkan YouTube OAuth
                  </button>
                )
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/35">
                  <FileSpreadsheet className="w-3 h-3" /> Mode Hybrid CSV Meta Insights
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
              <span>{data?.customUrl || profile.platforms}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-500" />
                Update terakhir: <strong className="text-slate-200">{formatRelTime(data?.syncedAt)}</strong>
              </span>
              {data?.csvEnrichment?.sourceFile && data?.mode === 'youtube' && (
                <>
                  <span>•</span>
                  <span className="text-emerald-300">
                    CTR CSV aktif ({data.csvEnrichment.videoCount} video)
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* YouTube range & sync controls */}
            {data?.mode === 'youtube' && (
              <>
                <div className="inline-flex items-center rounded-lg bg-[#080c17] border border-slate-800 p-0.5 text-[11px] font-bold">
                  {[7, 28, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDays(d);
                        handleSyncYouTube(d);
                      }}
                      disabled={syncing}
                      className={`px-2 py-1 rounded-md transition cursor-pointer ${
                        days === d ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {d}H
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleSyncYouTube(days)}
                  disabled={syncing || !data?.account?.connected}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Menyinkronkan...' : 'Sync YouTube'}
                </button>
              </>
            )}

            {/* Quick import from reports/ */}
            {data?.availableReports?.length > 0 && (
              <button
                type="button"
                onClick={() => handleImportFromReports(data.availableReports[0].relPath)}
                disabled={importing}
                title={`Muat cepat: ${data.availableReports[0].relPath}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition cursor-pointer"
              >
                <FolderInput className="w-3.5 h-3.5" />
                {importing ? 'Memuat...' : 'Muat Terbaru reports/'}
              </button>
            )}

            {/* Upload CSV/ZIP */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              title="Upload atau Drag-Drop file CSV/ZIP export Meta atau YouTube Studio"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              Import CSV/ZIP
            </button>

            {/* Copy Brief for AI */}
            {data?.hasData && (
              <button
                type="button"
                onClick={handleCopyBrief}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/40 text-violet-200 text-xs font-bold transition cursor-pointer"
              >
                {copiedBrief ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedBrief ? 'Brief Disalin!' : 'Copy Brief AI'}
              </button>
            )}

            {/* Go to production studio */}
            <button
              type="button"
              onClick={onBackToStudio}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-white text-slate-950 text-xs font-extrabold transition cursor-pointer"
            >
              Ke Studio
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="rounded-2xl bg-[#0c1220] border border-slate-800 p-12 text-center text-sm text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-sky-400" />
            Memuat data analitik channel...
          </div>
        ) : (
          <>
            {/* === SECTION 1: PRE-PRODUCTION ACTION BRIEF & KILL GATE === */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Action Brief (8 cols) */}
              <div className="lg:col-span-8 rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <h2 className="text-sm font-extrabold text-white tracking-tight">
                      Arah Perbaikan untuk Video Berikutnya
                    </h2>
                  </div>
                  <span className="text-[10px] font-mono-num text-slate-500">
                    Auto-saved → .studio-data/agent-digest.md
                  </span>
                </div>

                <div className="space-y-2.5">
                  {(data?.actionBrief || []).map((item, idx) => {
                    const st = SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.tip;
                    const Icon = st.icon;
                    return (
                      <div key={idx} className={`rounded-xl border p-3.5 space-y-2 ${st.wrap}`}>
                        <div className="flex items-start gap-2.5">
                          <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${st.iconColor}`} />
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border ${st.badge}`}>
                                {item.category}
                              </span>
                              <span className="text-xs font-extrabold text-white">{item.title}</span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">{item.evidence}</p>
                            <div className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-relaxed ${st.actionBox}`}>
                              <strong className="font-extrabold">Aksi Episode Berikutnya: </strong>
                              {item.actionForNextVideo}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kill Gate & Hybrid Enrichment Card (4 cols) */}
              <div className="lg:col-span-4 flex flex-col gap-4">
                {data?.killGate && (
                  <div className="rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Target className="w-4 h-4 text-emerald-400" />
                        <h3 className="text-xs font-extrabold text-white leading-snug">
                          {data.killGate.title}
                        </h3>
                      </div>
                    </div>
                    <div className="inline-block text-[10px] font-extrabold px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-amber-300 tracking-wide">
                      {data.killGate.status}
                    </div>

                    <div className="space-y-3 pt-1">
                      {data.killGate.targets.map((t, i) => (
                        <div key={i} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] gap-2">
                            <span className="text-slate-300 font-semibold">{t.label}</span>
                            <span className="font-mono-num text-slate-100 font-bold shrink-0">{t.current}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                t.pct >= 100
                                  ? 'bg-emerald-400'
                                  : t.pct >= 60
                                    ? 'bg-amber-400'
                                    : 'bg-rose-400'
                              }`}
                              style={{ width: `${Math.max(4, Math.min(100, t.pct))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Reports / Hybrid CSV helper box */}
                <div className="rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-2.5 flex-1">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                    <FileSpreadsheet className="w-4 h-4 text-sky-400" />
                    {data?.mode === 'youtube' ? 'Hybrid CTR Enrichment (ZIP/CSV)' : 'File CSV di Folder reports/'}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {data?.mode === 'youtube'
                      ? 'YouTube API tidak mengirim CTR/Impressions. Drop file ZIP export YouTube Studio ke halaman ini untuk melengkapi data CTR tiap video.'
                      : 'Drag & drop CSV export terbaru Meta Insights kapan saja, atau klik file yang terdeteksi di folder reports/ di bawah.'}
                  </p>
                  {data?.availableReports?.length > 0 ? (
                    <div className="space-y-1.5 pt-1">
                      {data.availableReports.slice(0, 3).map((rep) => (
                        <button
                          key={rep.relPath}
                          type="button"
                          onClick={() => handleImportFromReports(rep.relPath)}
                          disabled={importing}
                          className="w-full text-left rounded-lg bg-[#080c17] hover:bg-slate-800/80 border border-slate-800 px-2.5 py-2 transition flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-slate-200 truncate">{rep.name}</div>
                            <div className="text-[10px] text-slate-500 font-mono-num">
                              {rep.relPath} • {(rep.size / 1024).toFixed(1)} KB
                            </div>
                          </div>
                          <span className="text-[10px] font-extrabold text-emerald-300 shrink-0">Muat</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 italic">
                      Belum ada file cocok di folder reports/.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* === SECTION 2: KPI CARDS === */}
            {data?.kpis?.length > 0 && (
              <div
                className={`grid grid-cols-2 gap-3.5 ${
                  data.kpis.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
                }`}
              >
                {data.kpis.map((k) => (
                  <div
                    key={k.id}
                    className="rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-400">{k.label}</span>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${TONE_DOT[k.tone] || TONE_DOT.neutral}`} />
                    </div>
                    <div className="font-mono-num text-xl sm:text-2xl font-black text-white tracking-tight">
                      {k.value}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug">{k.sub}</div>
                  </div>
                ))}
              </div>
            )}

            {/* === SECTION 3: VISUAL ANALYTICS CHARTS === */}
            {data?.hasData && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Daily Trend (7 cols) */}
                <div className="lg:col-span-7 rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-sky-400" />
                      <h3 className="text-xs font-extrabold text-white">
                        Tren Views Harian {data.mode === 'csv' ? '(Kuning = hari upload ≥2×)' : '(YouTube Analytics)'}
                      </h3>
                    </div>
                    <span className="text-[10px] text-slate-500">Arahkan kursor ke batang untuk detail</span>
                  </div>
                  <DailyTrendChart data={data.charts?.dailyTrend || []} accentHex={accentHex} />
                </div>

                {/* Duration Sweet Spot (5 cols) */}
                <div className="lg:col-span-5 rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <h3 className="text-xs font-extrabold text-white">Sweet Spot Durasi vs Rata-Rata Views</h3>
                  </div>
                  <div className="space-y-3 pt-1">
                    {(data.charts?.durationBuckets || []).map((b) => {
                      const pct = b.count > 0 ? Math.max(5, Math.round((b.avgViews / maxBucketViews) * 100)) : 0;
                      const isBest = b.count > 0 && b.avgViews === maxBucketViews;
                      return (
                        <div key={b.label} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className={`font-bold ${isBest ? 'text-emerald-300' : 'text-slate-300'}`}>
                              {b.label} <span className="text-slate-500 font-normal">({b.count} vid)</span>
                            </span>
                            <span className="font-mono-num text-slate-200 font-bold">
                              {b.count > 0 ? `${formatNum(b.avgViews)} avg` : '—'}
                              {b.avgAvdSec > 0 ? ` • ${b.avgAvdSec}s` : ''}
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-[#080d19] border border-slate-800/80 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${isBest ? 'bg-emerald-400' : 'bg-sky-500/75'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* === SECTION 3B: CHANNEL-SPECIFIC DEEP BREAKDOWNS === */}
            {data?.hasData && data.mode === 'youtube' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Traffic Sources */}
                <div className="rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                    <Activity className="w-4 h-4 text-violet-400" />
                    Sumber Traffic (Discovery)
                  </div>
                  {(data.charts?.trafficSources || []).length === 0 ? (
                    <div className="text-xs text-slate-500">Belum ada data sumber traffic.</div>
                  ) : (
                    <div className="space-y-2.5">
                      {data.charts.trafficSources.slice(0, 6).map((t) => (
                        <div key={t.source} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-300 truncate">{t.label}</span>
                            <span className="font-mono-num text-slate-200 font-bold shrink-0">
                              {t.pct}% ({formatNum(t.views)})
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                            <div className="h-full bg-violet-400 rounded-full" style={{ width: `${Math.max(3, t.pct)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Device Breakdown (TV vs Mobile vs Desktop) */}
                <div className="rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                    <Tv className="w-4 h-4 text-emerald-400" />
                    Perangkat Penonton (TV vs HP)
                  </div>
                  {(data.charts?.deviceTypes || []).length === 0 ? (
                    <div className="text-xs text-slate-500">
                      Klik <strong>Sync YouTube</strong> untuk menarik data perangkat (TV/Mobile/Desktop).
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {data.charts.deviceTypes.map((d) => {
                        const DevIcon = d.device === 'TV' ? Tv : d.device === 'MOBILE' ? Smartphone : Monitor;
                        return (
                          <div key={d.device} className="rounded-lg bg-[#080d19] border border-slate-800/80 px-2.5 py-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="inline-flex items-center gap-1.5 font-bold text-slate-200">
                                <DevIcon className="w-3.5 h-3.5 text-emerald-400" />
                                {d.label}
                              </span>
                              <span className="font-mono-num font-extrabold text-white">{d.pct}%</span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-num mt-1">
                              <span>{formatNum(d.views)} views</span>
                              <span>AVD {formatSec(d.avdSec)} ({d.retentionPct}%)</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Top Countries (Tier-1 Check) */}
                <div className="rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                    <Globe className="w-4 h-4 text-sky-400" />
                    Geografi Audiens (Cek Tier-1)
                  </div>
                  {(data.charts?.countries || []).length === 0 ? (
                    <div className="text-xs text-slate-500">
                      Klik <strong>Sync YouTube</strong> untuk menarik sebaran negara penonton.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {data.charts.countries.slice(0, 6).map((c) => (
                        <div key={c.code} className="flex items-center justify-between text-[11px] bg-[#080d19] border border-slate-800/80 rounded-lg px-2.5 py-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-extrabold text-white w-6">{c.code}</span>
                            {c.isTier1 && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                                TIER-1
                              </span>
                            )}
                          </div>
                          <div className="font-mono-num text-slate-300">
                            <strong className="text-white">{c.pct}%</strong> ({formatNum(c.views)})
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Solo Builder Weekday Breakdown */}
            {data?.hasData && data.mode === 'csv' && (
              <div className="rounded-2xl bg-[#0c1220] border border-slate-800/90 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                    <Flame className="w-4 h-4 text-amber-400" />
                    Performa per Hari Tayang (Senin – Minggu)
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Gunakan untuk menempatkan topik terkuat di hari dengan rata-rata views tertinggi
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2.5">
                  {(data.charts?.weekdayPerf || []).map((d) => {
                    const pct = d.count > 0 ? Math.max(8, Math.round((d.avgViews / maxWeekdayViews) * 100)) : 4;
                    return (
                      <div
                        key={d.label}
                        className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 ${
                          d.isWeekend
                            ? 'bg-amber-500/[0.07] border-amber-500/35'
                            : 'bg-[#080d19] border-slate-800/90'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-extrabold ${d.isWeekend ? 'text-amber-300' : 'text-slate-200'}`}>
                            {d.label}
                          </span>
                          <span className="text-[10px] font-mono-num text-slate-500">{d.count}x</span>
                        </div>
                        <div className="h-16 flex items-end">
                          <div
                            className={`w-full rounded-md ${d.isWeekend ? 'bg-amber-400/85' : 'bg-sky-500/75'}`}
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <div className="font-mono-num text-[11px] font-bold text-white text-center">
                          {formatNum(d.avgViews)}
                          <div className="text-[9px] font-normal text-slate-500">max {formatNum(d.maxViews)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* === SECTION 4: VIDEO PERFORMANCE TABLE === */}
            {data?.hasData && (
              <div className="rounded-2xl bg-[#0c1220] border border-slate-800/90 overflow-hidden">
                <div className="p-4 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      Performa Per Video ({filteredVideos.length} dari {data.videos?.length || 0})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {data.mode === 'youtube'
                        ? 'Klik baris video untuk membedah kurva retensi detik-per-detik & titik drop-off.'
                        : 'Klik baris reel untuk melihat caption penuh & detail performa Meta Insights.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQ}
                        onChange={(e) => setSearchQ(e.target.value)}
                        placeholder="Cari judul..."
                        className="pl-8 pr-3 py-1.5 rounded-lg bg-[#080c17] border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60 w-44"
                      />
                    </div>

                    <div className="inline-flex rounded-lg bg-[#080c17] border border-slate-800 p-0.5 text-[11px] font-bold">
                      {[
                        ['all', 'Semua'],
                        ['winners', 'Winner'],
                        ['issues', 'Perlu Evaluasi'],
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setFilterMode(id)}
                          className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                            filterMode === id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#080c17] border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none cursor-pointer"
                    >
                      <option value="date">Urut: Terbaru</option>
                      <option value="views">Urut: Views Tertinggi</option>
                      <option value="avd">Urut: Retensi / AVD</option>
                      <option value="duration">Urut: Durasi</option>
                      <option value="engagement">Urut: Engagement %</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#090e1a] border-b border-slate-800/90 text-[10px] uppercase tracking-wider text-slate-400 font-extrabold">
                        <th className="py-2.5 px-4">Video & Status Diagnosa</th>
                        <th className="py-2.5 px-3 text-right">Durasi</th>
                        <th className="py-2.5 px-3 text-right">Views</th>
                        <th className="py-2.5 px-3 text-right">AVD / Retensi</th>
                        {data.mode === 'youtube' && <th className="py-2.5 px-3 text-right">CTR (CSV)</th>}
                        <th className="py-2.5 px-3 text-right">
                          {data.mode === 'youtube' ? 'Likes / Komen' : 'Interaksi / Share'}
                        </th>
                        <th className="py-2.5 px-4 text-right">Bedah</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-xs">
                      {filteredVideos.map((v) => {
                        const isSelected = selectedVideo?.id === v.id;
                        return (
                          <tr
                            key={v.id}
                            onClick={() => handleOpenRetention(v, false)}
                            className={`transition cursor-pointer ${
                              isSelected ? 'bg-sky-500/10' : 'hover:bg-slate-800/35'
                            }`}
                          >
                            <td className="py-2.5 px-4 max-w-md">
                              <div className="font-semibold text-slate-100 line-clamp-1">{v.title}</div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className="font-mono-num text-[10px] text-slate-500">
                                  {formatShortDate(v.publishedAt)}
                                </span>
                                {(v.statusTags || []).map((tag) => (
                                  <span
                                    key={tag}
                                    className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded border ${
                                      TAG_BADGE_STYLES[tag] || 'bg-slate-800 text-slate-300 border-slate-700'
                                    }`}
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-num text-slate-300 whitespace-nowrap">
                              {v.durationLabel}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                              <div className="font-extrabold text-white">{formatNum(v.views)}</div>
                              {v.deltaViews != null && v.deltaViews !== 0 && (
                                <div className={`text-[10px] ${v.deltaViews > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  {v.deltaViews > 0 ? '+' : ''}
                                  {formatNum(v.deltaViews)}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                              {v.avdSec > 0 ? (
                                <div>
                                  <div className="font-bold text-slate-100">
                                    {formatSec(v.avdSec)}{' '}
                                    <span className="text-slate-400 font-normal">({v.retentionPct}%)</span>
                                  </div>
                                  <div className="w-20 h-1 rounded-full bg-slate-800 ml-auto mt-1 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        v.retentionPct >= 65
                                          ? 'bg-emerald-400'
                                          : v.retentionPct >= 40
                                            ? 'bg-amber-400'
                                            : 'bg-rose-400'
                                      }`}
                                      style={{ width: `${Math.min(100, v.retentionPct)}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </td>
                            {data.mode === 'youtube' && (
                              <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                                {v.ctrPct != null ? (
                                  <div>
                                    <span
                                      className={`font-bold ${
                                        v.ctrPct >= 4.5
                                          ? 'text-emerald-300'
                                          : v.ctrPct >= 2.5
                                            ? 'text-amber-300'
                                            : 'text-rose-300'
                                      }`}
                                    >
                                      {v.ctrPct}%
                                    </span>
                                    <div className="text-[10px] text-slate-500">{formatNum(v.impressions)} impr</div>
                                  </div>
                                ) : (
                                  <span className="text-slate-600">—</span>
                                )}
                              </td>
                            )}
                            <td className="py-2.5 px-3 text-right font-mono-num text-slate-300 whitespace-nowrap">
                              {data.mode === 'youtube' ? (
                                <span>
                                  {formatNum(v.likes)} / {formatNum(v.comments)}
                                </span>
                              ) : (
                                <span>
                                  {formatNum(v.interactions)} / <strong className="text-sky-300">{v.shares} sh</strong>
                                </span>
                              )}
                              <div className="text-[10px] text-slate-500">{v.engagementRate}% ER</div>
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800/90 hover:bg-sky-500/20 text-[10px] font-bold text-sky-300 border border-slate-700/80">
                                {data.mode === 'youtube' ? 'Kurva' : 'Detail'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredVideos.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                            Tidak ada video yang cocok dengan filter saat ini.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Info footer */}
            <div className="flex items-center gap-2 text-[11px] text-slate-500 pb-4">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>
                Data YouTube Data API v3 bersifat near real-time; YouTube Analytics API (AVD, retensi, kurva, perangkat, negara) memiliki jeda pemrosesan resmi Google 24–72 jam.
              </span>
            </div>
          </>
        )}
      </div>

      {/* === MODAL: BEDAH VIDEO (Kurva Retensi YouTube / Diagnosa Reel Solo Builder) === */}
      {selectedVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedVideo(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#0c1426] border border-sky-500/45 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                    {data?.mode === 'youtube' ? 'Bedah Kurva Retensi Video' : 'Bedah Performa Reel (Solo Builder)'}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {formatShortDate(selectedVideo.publishedAt)} • Durasi {selectedVideo.durationLabel} •{' '}
                    {formatNum(selectedVideo.views)} views
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-white leading-snug">{selectedVideo.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {data?.mode === 'youtube' && (
                  <button
                    type="button"
                    onClick={() => handleOpenRetention(selectedVideo, true)}
                    disabled={loadingRetention}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingRetention ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                )}
                {selectedVideo.studioUrl && (
                  <a
                    href={selectedVideo.studioUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-sky-300"
                  >
                    {data?.mode === 'youtube' ? 'YT Studio' : 'Buka Reel'} <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedVideo(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {data?.mode === 'youtube' ? (
              loadingRetention ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-400" />
                  Menarik kurva retensi detik-per-detik dari YouTube Analytics API...
                </div>
              ) : retentionError ? (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-3 text-xs text-rose-200">
                  {retentionError}
                </div>
              ) : (
                <RetentionCurveChart retention={retentionData} />
              )
            ) : (
              <SoloReelDetailPanel
                video={selectedVideo}
                allVideos={data?.videos || []}
                notify={notify}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
