import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FolderPlus,
  FolderOpen,
  Film,
  Mic,
  Music,
  Code2,
  Upload,
  Sparkles,
  Terminal,
  Type,
  Image,
  FileText,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Scissors,
  Clapperboard,
  Cpu,
  ArrowLeft,
  ListChecks,
  BarChart3,
  Settings,
} from 'lucide-react';
import { api } from './api.js';
import { decorateChannel, getBlueprintFlags, resolveCapScope } from './channelUtils.js';
import AnalyticsPanel from './components/AnalyticsPanel.jsx';
import SettingsPage from './components/SettingsPage.jsx';
import PreviewStage from './components/PreviewStage.jsx';
import WaveformTimeline from './components/WaveformTimeline.jsx';
import WordEditor from './components/WordEditor.jsx';
import InspectorPanel from './components/InspectorPanel.jsx';
import ThumbnailPanel from './components/ThumbnailPanel.jsx';
import PublishPackPanel from './components/PublishPackPanel.jsx';
import StockPickerModal from './components/StockPickerModal.jsx';
import BeatAssemblerPanel from './components/BeatAssemblerPanel.jsx';
import ReelScreeningRoom from './components/ReelScreeningRoom.jsx';
import ReplaceSlotSection from './components/ReplaceSlotSection.jsx';
import ChannelLauncher, { CHANNEL_PROFILES } from './components/ChannelLauncher.jsx';
import ChannelWorkflowGuide, { CHANNEL_WORKFLOWS } from './components/ChannelWorkflowGuide.jsx';

const CHANNEL_META = {
  'solo-builder': {
    label: 'Solo Builder',
    desc: 'HTML Scene → Clean MP4 → Final',
    accent: 'text-blue-400',
    badge: 'bg-blue-500/15 text-blue-300 border-blue-500/35',
  },
  'daily-psychology': {
    label: 'Daily Psychology',
    desc: 'Stock Kurasi AI + Flow → Final + Thumb',
    accent: 'text-amber-400',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  },
  'reel-economy': {
    label: 'Reel Economy',
    desc: 'Long-Form 16:9 • 70% Arsip + 30% Animasi',
    accent: 'text-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
};

function buildFinishSignature(project, wordsData) {
  if (!project) return '';
  const capScope = resolveCapScope(project);
  const payload = {
    videoPath: project.videoPath || '',
    useVideoAudio: Boolean(project.useVideoAudio),
    audioPath: project.useVideoAudio ? '' : (project.audioPath || ''),
    bgmPath: project.useVideoAudio ? '' : (project.bgmPath || ''),
    hook: (project.hook || '').trim(),
    hookStyle: project.hookStyle || 'brush',
    hookAnim: project.hookAnim || 'pop',
    hookBadge: (project.hookBadge || '').trim(),
    hookDur: Number(project.hookDur ?? 3.0),
    hookY: Number(project.hookY ?? 250),
    hookFont: project.hookFont || 'Be Vietnam Pro Bold',
    hookSize: Number(project.hookSize ?? 66),
    capEnabled: project.capEnabled !== false && project.capMode !== 'off' && project.capMode !== 'none',
    capMode: project.capMode || 'single',
    capScope,
    capHookSec: Number(project.capHookSec ?? 3.0),
    capCtaSec: Number(project.capCtaSec ?? 4.0),
    capPos: project.capPos || 'lower-mid',
    capFont: project.capFont || 'Be Vietnam Pro Bold',
    capSize: Number(project.capSize ?? (project.capMode === 'group' ? 62 : 78)),
    capOpacity: Number(project.capOpacity ?? 100),
    capGlow: project.capGlow !== false,
    capBox: Boolean(project.capBox),
    capBrollOnly: capScope === 'broll',
    bgmVol: project.useVideoAudio ? 0 : Number(project.bgmVol ?? 0.2),
    bgmStart: project.useVideoAudio ? 0 : Number(Number(project.bgmStart ?? 0).toFixed(2)),
    bgmDuck: project.bgmDuck !== false,
    loudnorm: project.loudnorm !== false,
    autoSfx: project.autoSfx !== false,
    replaceFade: Number(Number(project.replaceFade ?? 0.15).toFixed(2)),
    fadeOut: project.useVideoAudio ? 0 : Number(project.fadeOut ?? 2.0),
    padEnd: project.useVideoAudio ? 0 : Number(project.padEnd ?? 0.4),
    replaces: (Array.isArray(project.replaces) ? project.replaces : []).map((r) => ({
      start: Number(Number(r.start || 0).toFixed(2)),
      end: Number(Number(r.end || 0).toFixed(2)),
      zoom: Number(Number(r.zoom || 1.0).toFixed(2)),
      offsetY: Math.round(Number(r.offsetY || 0)),
      clipStart: Number(Math.max(0, Number(r.clipStart || 0)).toFixed(2)),
      clip: r.clip || '',
    })),
    sfxCues: (Array.isArray(project.sfxCues) ? project.sfxCues : []).map((s) => ({
      time: Number(Number(s.time || 0).toFixed(2)),
      name: String(s.name || ''),
      vol: Number(Number(s.vol ?? 0.45).toFixed(2)),
    })),
    words: (wordsData?.words || []).map((w) => [
      String(w.word || ''),
      Number(Number(w.start || 0).toFixed(3)),
      Number(Number(w.end || 0).toFixed(3)),
    ]),
  };
  return JSON.stringify(payload);
}

const STORAGE_KEYS = {
  channel: 'pss_active_channel',
  bottomTab: 'pss_bottom_tab',
  slugFor: (ch) => `pss_active_slug_${ch}`,
  workflowFor: (ch, slug) => `pss_wf_${ch}_${slug || '_default'}`,
};

function readWorkflowChecks(ch, slug) {
  if (!ch) return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.workflowFor(ch, slug));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readSavedBottomTab() {
  try {
    const v = localStorage.getItem(STORAGE_KEYS.bottomTab);
    if (['words', 'assemble', 'longform', 'thumbnail', 'console'].includes(v)) return v;
  } catch {
    // ignore
  }
  return 'words';
}

export default function App() {
  const [config, setConfig] = useState(null);
  const [projects, setProjects] = useState([]);
  const [nextNumbers, setNextNumbers] = useState({});
  // Always start on the Welcome Channel Launcher screen whenever Pro Video opens
  const [channel, setChannel] = useState('');
  const [workspaceView, setWorkspaceView] = useState('studio'); // 'studio' | 'analytics'
  const [showSettings, setShowSettings] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState('keys');
  const [analyticsSummary, setAnalyticsSummary] = useState({});
  const [activeSlug, setActiveSlug] = useState('');
  const [episodeState, setEpisodeState] = useState(null);
  const [showWorkflow, setShowWorkflow] = useState(true);
  const [workflowChecks, setWorkflowChecks] = useState({});

  // Editable project + script state
  const [project, setProject] = useState(null);
  const [script, setScript] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  // New episode bar
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [trimmingAudio, setTrimmingAudio] = useState(false);

  // Playback & preview state
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(25);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewVolume, setPreviewVolume] = useState(() => {
    try {
      const v = Number(localStorage.getItem('pss_preview_volume'));
      return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 1;
    } catch {
      return 1;
    }
  });
  const [previewMuted, setPreviewMuted] = useState(false);
  const [previewSource, setPreviewSource] = useState('edit');
  const [overridePreview, setOverridePreview] = useState(null);
  const [outputBust, setOutputBust] = useState(Date.now());
  const [audioBust, setAudioBust] = useState(Date.now());
  const seekAudioRef = useRef(null);

  // Bottom dock & jobs
  const [bottomTab, setBottomTab] = useState(readSavedBottomTab);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false);
  const [logs, setLogs] = useState([]);
  const [busyJob, setBusyJob] = useState(null);
  const [toast, setToast] = useState(null);
  const logEndRef = useRef(null);

  // Hidden upload inputs
  const videoUploadRef = useRef(null);
  const audioUploadRef = useRef(null);
  const bgmUploadRef = useRef(null);

  const notify = useCallback((text, type = 'ok') => {
    setToast({ text, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3200 ? null : prev));
    }, 3500);
  }, []);

  const refreshList = useCallback(async () => {
    const [cfg, list, summaryRes] = await Promise.all([
      api.getConfig(),
      api.getProjects(),
      api.getAnalyticsSummary().catch(() => ({ summary: {} })),
    ]);
    setConfig(cfg);
    setProjects(list.projects || []);
    setNextNumbers(list.nextNumbers || {});
    if (summaryRes?.summary) setAnalyticsSummary(summaryRes.summary);
    return list.projects || [];
  }, []);

  const loadEpisode = useCallback(async (ch, slug) => {
    if (!ch || !slug) {
      setEpisodeState(null);
      setProject(null);
      setScript('');
      setIsDirty(false);
      return;
    }
    const st = await api.getProject(ch, slug);
    setEpisodeState(st);
    setProject(st.project);
    setScript(st.script || '');
    setIsDirty(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setPreviewSource('edit');
    setOverridePreview(null);
    if (ch === 'reel-economy') {
      setBottomTab('longform');
    }
    if (st.wordsData?.audio_duration) {
      setDuration(st.wordsData.audio_duration);
    } else {
      setDuration(st.project?.renderDuration || 25);
    }
  }, []);

  // Persist active channel, episode & bottom tab across page refreshes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.channel, channel);
    } catch {
      // ignore
    }
  }, [channel]);

  useEffect(() => {
    if (!channel || !activeSlug) return;
    try {
      localStorage.setItem(STORAGE_KEYS.slugFor(channel), activeSlug);
    } catch {
      // ignore
    }
  }, [channel, activeSlug]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.bottomTab, bottomTab);
    } catch {
      // ignore
    }
  }, [bottomTab]);

  // Load saved workflow checklist whenever active channel or episode changes
  useEffect(() => {
    if (!channel) return;
    setWorkflowChecks(readWorkflowChecks(channel, activeSlug));
  }, [channel, activeSlug]);

  // Initial load — fetch studio config & project list for the Welcome Launcher
  useEffect(() => {
    (async () => {
      try {
        await refreshList();
      } catch (err) {
        notify(err.message, 'err');
      }
    })();
  }, [refreshList, notify]);

  // Inject @font-face rules dynamically for all fonts returned by /api/config
  useEffect(() => {
    if (!config?.fonts?.length) return;
    let styleEl = document.getElementById('studio-dynamic-fonts');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'studio-dynamic-fonts';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = config.fonts
      .map(
        (f) => `@font-face { font-family: '${f.cssFamily}'; src: url('${f.url}') format('truetype'); font-weight: 100 900; font-style: normal; font-display: swap; }`
      )
      .join('\n');
  }, [config?.fonts]);

  // Auto-scroll live console
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const channelProjects = projects.filter((p) => p.channel === channel);

  const handleSwitchChannel = async (ch, initialView = 'studio') => {
    setChannel(ch);
    setWorkspaceView(initialView);
    setShowWorkflow(initialView === 'studio');
    setShowNewForm(false);
    const chObj = (config?.channels || []).find((c) => c && typeof c === 'object' && c.id === ch);
    const bp = getBlueprintFlags(chObj, ch);
    if (bp.isLongform) {
      setBottomTab('longform');
    } else if (!bp.isShortsStock && bottomTab === 'assemble') {
      setBottomTab('words');
    } else if (!bp.isLongform && bottomTab === 'longform') {
      setBottomTab('words');
    }
    const listForCh = projects.filter((p) => p.channel === ch);
    if (listForCh.length > 0) {
      let savedSlug = '';
      try {
        savedSlug = localStorage.getItem(STORAGE_KEYS.slugFor(ch)) || '';
      } catch {
        savedSlug = '';
      }
      const target = listForCh.find((p) => p.slug === savedSlug) || listForCh[0];
      setActiveSlug(target.slug);
      await loadEpisode(ch, target.slug);
    } else {
      setActiveSlug('');
      await loadEpisode(ch, '');
    }
  };

  const handleBackToWelcome = () => {
    setIsPlaying(false);
    setChannel('');
    setShowNewForm(false);
    refreshList().catch(() => {});
  };

  const handleToggleWorkflowStep = (stepId) => {
    setWorkflowChecks((prev) => {
      const next = { ...prev, [stepId]: !prev[stepId] };
      try {
        localStorage.setItem(STORAGE_KEYS.workflowFor(channel, activeSlug), JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleResetWorkflowSteps = () => {
    setWorkflowChecks({});
    try {
      localStorage.removeItem(STORAGE_KEYS.workflowFor(channel, activeSlug));
    } catch {
      // ignore
    }
  };

  const handleCreateEpisode = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const created = await api.createProject(channel, newTitle.trim());
      setNewTitle('');
      setShowNewForm(false);
      await refreshList();
      setActiveSlug(created.project.slug);
      await loadEpisode(channel, created.project.slug);
      notify(`Episode "${created.project.slug}" dibuat di channels/${channel}/`);
    } catch (err) {
      notify(err.message, 'err');
    }
  };

  const handleSave = useCallback(async () => {
    if (!project) return;
    try {
      const saved = await api.saveProject(project.channel, project.slug, { project, script });
      setEpisodeState(saved);
      setProject(saved.project);
      setIsDirty(false);
      await refreshList();
      notify('Tersimpan! Preferensi Hook, Caption & BGM otomatis jadi default episode berikutnya.');
      return saved;
    } catch (err) {
      notify(err.message, 'err');
      throw err;
    }
  }, [project, script, refreshList, notify]);

  // Ctrl+S shortcut
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (isDirty) handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDirty, handleSave]);

  const handleUpload = async (kind, file) => {
    if (!project || !file) return;
    try {
      const res = await api.uploadAsset(project.channel, project.slug, kind, file);
      setEpisodeState(res.state);
      // Preserve unsaved local edits (e.g. replaces/hook/caption) while applying only the uploaded field
      setProject((prev) => {
        if (!prev) return res.state.project;
        const uploadedPath = res.uploaded?.path || '';
        const next = { ...prev };
        if (kind === 'video' && uploadedPath) next.videoPath = uploadedPath;
        else if (kind === 'audio' && uploadedPath) next.audioPath = uploadedPath;
        else if (kind === 'bgm' && uploadedPath) {
          next.bgmPath = uploadedPath;
          next.bgmStart = 0;
        } else if (kind === 'thumbBg' && uploadedPath) {
          next.thumbnail = { ...(prev.thumbnail || {}), bgPath: uploadedPath };
        }
        return next;
      });
      if (kind === 'bgm' || kind === 'audio') {
        setPreviewSource('edit');
      }
      if (kind === 'audio') {
        setAudioBust(Date.now());
      }
      notify(`Uploaded ${res.uploaded.name}`);
      return res;
    } catch (err) {
      notify(err.message, 'err');
    }
  };

  const handleUploadBroll = async (file) => {
    if (!file) return null;
    try {
      const res = await api.uploadBroll(file);
      setConfig((prev) => (prev ? { ...prev, brollClips: res.brollClips } : prev));
      notify(`B-Roll ditambahkan ke _broll/: ${res.uploaded.name}`);
      return res;
    } catch (err) {
      notify(err.message, 'err');
      return null;
    }
  };

  const handleUploadClipForSlot = async (slotIdx, file) => {
    if (!project || !file) return;
    try {
      const res = await api.uploadAsset(project.channel, project.slug, 'clip', file);
      const nextReplaces = (project.replaces || []).map((r, i) =>
        i === slotIdx ? { ...r, clip: res.uploaded.path } : r
      );
      const nextProj = { ...res.state.project, replaces: nextReplaces };
      setEpisodeState(res.state);
      setProject(nextProj);
      setIsDirty(true);
      notify(`Klip Slot #${slotIdx + 1}: ${res.uploaded.name}`);
    } catch (err) {
      notify(err.message, 'err');
    }
  };

  const handleApplyChannelDefaults = async () => {
    if (!project || busyJob) return;
    try {
      const res = await api.applyChannelDefaults(project.channel, project.slug);
      setEpisodeState(res.state);
      setProject(res.state.project);
      setIsDirty(false);
      notify(`Preferensi terakhir dari "${res.appliedFrom}" diterapkan (Hook, Caption & BGM)!`);
    } catch (err) {
      notify(err.message, 'err');
    }
  };

  const handleTrimAudioSilence = async () => {
    if (!project || !project.audioPath || trimmingAudio || busyJob) return;
    setTrimmingAudio(true);
    try {
      if (isDirty) await handleSave();
      const res = await api.trimAudioSilence(project.channel, project.slug);
      setEpisodeState(res.state);
      setProject(res.state.project);
      setIsDirty(false);
      setAudioBust(Date.now());
      if (res.trimmed?.newDuration) setDuration(res.trimmed.newDuration);
      if (res.trimmed?.changed) {
        notify(
          `VO dipangkas (Loop): awal -${res.trimmed.trimmedStart.toFixed(2)}s, akhir -${res.trimmed.trimmedEnd.toFixed(2)}s (${res.trimmed.oldDuration.toFixed(2)}s → ${res.trimmed.newDuration.toFixed(2)}s)`
        );
      } else {
        notify(`VO sudah rapat di awal & akhir (${res.trimmed?.oldDuration?.toFixed(2) || '?'}s)`);
      }
    } catch (err) {
      notify(err.message, 'err');
    } finally {
      setTrimmingAudio(false);
    }
  };

  const runJob = async (type, extraBody = {}, { appendLogs = false, onSuccessChain = null } = {}) => {
    if (!project || (busyJob && !appendLogs)) return;
    try {
      if (isDirty && !appendLogs) await handleSave();
      setBusyJob(type);
      setBottomTab('console');
      if (appendLogs) {
        setLogs((prev) => [...prev, { ts: Date.now(), stream: 'info', text: `>>> Lanjut tahap: ${type} ...` }]);
      } else {
        setLogs([{ ts: Date.now(), stream: 'info', text: `>>> Memulai job: ${type} ...` }]);
      }

      const { jobId } = await api.startJob(project.channel, project.slug, type, extraBody);
      api.streamJob(jobId, {
        onLog: (entry) => setLogs((prev) => [...prev, entry]),
        onDone: async (info) => {
          const fresh = await api.getProject(project.channel, project.slug);
          setEpisodeState(fresh);
          setProject(fresh.project);
          setIsDirty(false);
          setOutputBust(Date.now());
          await refreshList();

          if (info.status === 'done') {
            if (typeof onSuccessChain === 'function') {
              await onSuccessChain(fresh.project);
              return;
            }
            setBusyJob(null);
            notify(`Job "${type}" selesai sukses!`);
            if (type === 'align') {
              setAudioBust(Date.now());
              setBottomTab('words');
            }
            if (type === 'assemble') {
              setPreviewSource('edit');
              setBottomTab('assemble');
            }
            if (type === 'finish') setPreviewSource('final');
            if (type === 'thumbnail') setBottomTab('thumbnail');
            if (type.startsWith('reel-')) {
              setBottomTab('longform');
              if (info.result?.outFile) {
                setOverridePreview({
                  path: info.result.outFile,
                  label: info.result.opening ? `Master ${info.result.opening.toUpperCase()}` : info.result.timelineFile || 'Segmen',
                });
              }
            }
          } else {
            setBusyJob(null);
            notify(`Job "${type}" gagal (exit ${info.exitCode}). Cek Console Log.`, 'err');
          }
        },
        onError: () => {
          setBusyJob(null);
          notify('Koneksi SSE terputus', 'err');
        },
      });
    } catch (err) {
      setBusyJob(null);
      notify(err.message, 'err');
    }
  };

  // Unified 1-click Render Final: if Rakit Shot beats exist, auto-assemble them first then immediately run finish!
  const runRenderFinalPipeline = async (overrideBeats = null, overrideOpts = null) => {
    if (!project || busyJob) return;
    const activeBeats = Array.isArray(overrideBeats) ? overrideBeats : project.beats || [];
    const hasValidBeats =
      project.channel === 'daily-psychology' &&
      activeBeats.some((b) => b?.clip && Number(b.end || 0) > Number(b.start || 0) + 0.25);

    if (hasValidBeats) {
      await runJob(
        'assemble',
        {
          beats: activeBeats,
          punchZoom: overrideOpts?.punchZoom ?? project.assemblePunchZoom !== false,
          transition: overrideOpts?.transition ?? project.assembleTransition ?? 'random',
          transitionDur: overrideOpts?.transitionDur ?? project.assembleTransitionDur ?? 0.25,
        },
        {
          onSuccessChain: async () => {
            await runJob('finish', {}, { appendLogs: true });
          },
        }
      );
    } else {
      await runJob('finish');
    }
  };

  const handleSaveWords = async (words) => {
    if (!project) return;
    const res = await api.saveWords(project.channel, project.slug, words);
    setEpisodeState((prev) => (prev ? { ...prev, wordsData: res.wordsData } : prev));
    notify('words.json berhasil diperbarui');
  };

  const handleSeek = (sec) => {
    const clamped = Math.max(0, Math.min(sec, duration || 60));
    setCurrentTime(clamped);
    const activeAudio = project?.useVideoAudio ? project?.videoPath : project?.audioPath;
    const isLiveAudioPreview = previewSource === 'edit' || previewSource === 'scene';
    if (isLiveAudioPreview && activeAudio) {
      seekAudioRef.current?.(clamped);
    }
  };

  const handleUpdateReplaceRange = (idx, start, end) => {
    setProject((prev) => {
      if (!prev) return prev;
      const next = (prev.replaces || []).map((r, i) => (i === idx ? { ...r, start, end } : r));
      return { ...prev, replaces: next };
    });
    setIsDirty(true);
  };

  const handleUpdateSfxTime = (idx, time) => {
    setProject((prev) => {
      if (!prev) return prev;
      const next = (prev.sfxCues || []).map((c, i) => (i === idx ? { ...c, time } : c));
      return { ...prev, sfxCues: next };
    });
    setIsDirty(true);
  };

  const handleAddReplaceAtPlayhead = (t) => {
    const start = Number(t.toFixed(2));
    const end = Number(Math.min(duration || 35, start + 3.0).toFixed(2));
    setProject((prev) =>
      prev ? { ...prev, replaces: [...(prev.replaces || []), { start, end, clip: '' }] } : prev
    );
    setIsDirty(true);
    notify(`Slot Replace ditambahkan (${start}s – ${end}s). Pilih klip .mp4 di Inspector.`);
  };

  const handleOpenFolder = async (targetPath) => {
    if (!targetPath) return;
    try {
      await api.openFolder(targetPath);
    } catch (err) {
      notify(err.message, 'err');
    }
  };

  const handleRefreshPublishPack = async () => {
    if (!project) return;
    try {
      const fresh = await api.getProject(project.channel, project.slug);
      setEpisodeState((prev) =>
        prev ? { ...prev, publishPack: fresh.publishPack } : fresh
      );
      notify(fresh.publishPack ? 'publish-pack.md dimuat ulang' : 'publish-pack.md belum ditemukan');
    } catch (err) {
      notify(err.message, 'err');
    }
  };

  const handleSavePublishPack = async (content) => {
    if (!project) return;
    try {
      const res = await api.savePublishPack(project.channel, project.slug, content);
      setEpisodeState((prev) => (prev ? { ...prev, publishPack: res.publishPack } : prev));
      notify('publish-pack.md disimpan');
    } catch (err) {
      notify(err.message, 'err');
    }
  };

  const activeChannelObj = (config?.channels || []).find((c) => c && typeof c === 'object' && c.id === channel) || null;
  const bpFlags = getBlueprintFlags(activeChannelObj, channel);
  const isDailyPsych = bpFlags.isShortsStock;
  const isSoloBuilder = bpFlags.isShortsHtml;
  const isReelEconomy = bpFlags.isLongform;
  const activeChannelProfile = activeChannelObj
    ? decorateChannel(activeChannelObj)
    : CHANNEL_PROFILES[channel] || null;
  const activeWfSteps =
    activeChannelObj?.workflow?.steps?.length
      ? activeChannelObj.workflow.steps
      : CHANNEL_WORKFLOWS[channel]?.steps || [];
  const wfDoneCount = activeWfSteps.filter((s) => Boolean(workflowChecks[s.id])).length;

  const handleOpenSettings = (tab = 'keys') => {
    setIsPlaying(false);
    setSettingsInitialTab(tab);
    setShowSettings(true);
  };

  if (showSettings) {
    return (
      <>
        <SettingsPage
          initialTab={settingsInitialTab}
          initialChannel={channel}
          config={config}
          onBack={() => setShowSettings(false)}
          onSettingsChanged={async () => {
            await refreshList();
            if (channel && activeSlug) {
              await loadEpisode(channel, activeSlug).catch(() => {});
            }
          }}
          notify={notify}
        />
        {toast && (
          <div
            className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shadow-2xl border ${
              toast.type === 'err'
                ? 'bg-rose-950/95 text-rose-200 border-rose-500/50'
                : 'bg-emerald-950/95 text-emerald-200 border-emerald-500/50'
            }`}
          >
            {toast.type === 'err' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{toast.text}</span>
          </div>
        )}
      </>
    );
  }

  // Show Welcome Channel Launcher first every time Pro Video opens
  if (!channel) {
    return (
      <>
        <ChannelLauncher
          channels={config?.channels || []}
          workspaceName={config?.workspaceName || 'PRO VIDEO STUDIO'}
          projects={projects}
          analyticsSummary={analyticsSummary}
          onSelectChannel={(ch) => handleSwitchChannel(ch, 'studio')}
          onOpenAnalytics={(ch) => handleSwitchChannel(ch, 'analytics')}
          onOpenSettings={handleOpenSettings}
        />
        {toast && (
          <div
            className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shadow-2xl border ${
              toast.type === 'err'
                ? 'bg-rose-950/95 text-rose-200 border-rose-500/50'
                : 'bg-emerald-950/95 text-emerald-200 border-emerald-500/50'
            }`}
          >
            {toast.type === 'err' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{toast.text}</span>
          </div>
        )}
      </>
    );
  }

  const activeAudioPath = project?.useVideoAudio ? project?.videoPath : project?.audioPath;
  const hasAudioMaster = Boolean(activeAudioPath && (previewSource === 'edit' || previewSource === 'scene'));
  const words = episodeState?.wordsData?.words || [];
  const hasFinalOutput = Boolean(
    (episodeState?.outputs || []).some((o) => /final/i.test(o.name))
  );
  const currentFinishSig = buildFinishSignature(project, episodeState?.wordsData);
  const isFinalUpToDate = Boolean(
    hasFinalOutput &&
      project?.lastFinishSignature &&
      project.lastFinishSignature === currentFinishSig
  );

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#070b14] text-slate-100">
      {/* === TOP HEADER === */}
      <header className="h-12 px-4 flex items-center justify-between border-b border-slate-800/90 bg-[#0a0f1c] shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBackToWelcome}
            title="Kembali ke Welcome Screen untuk ganti channel"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-slate-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
            Ganti Channel
          </button>

          <div className="h-5 w-px bg-slate-800" />

          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-linear-to-br from-blue-600 to-sky-400 flex items-center justify-center font-black text-xs text-white shadow">
              PV
            </div>
            <div className="flex items-center gap-2">
              <div className="text-sm font-extrabold tracking-tight leading-none">
                {activeChannelProfile?.label || channel}
              </div>
              {activeChannelProfile && (
                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${activeChannelProfile.badgeClass}`}>
                  {activeChannelProfile.format}
                </span>
              )}
            </div>
          </div>

          <div className="h-5 w-px bg-slate-800" />

          {/* Mode Switcher: Studio Produksi <-> Analytics */}
          <div className="inline-flex items-center rounded-lg bg-[#070b14] border border-slate-800 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setWorkspaceView('studio')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition cursor-pointer ${
                workspaceView === 'studio'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5 text-sky-400" />
              Studio
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setWorkspaceView('analytics');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition cursor-pointer ${
                workspaceView === 'analytics'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
              Analytics
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowWorkflow((s) => !s)}
            title="Tampilkan / sembunyikan panduan workflow channel ini"
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md border transition cursor-pointer ${
              showWorkflow
                ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                : 'bg-[#111827] hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5 text-sky-400" />
            Workflow
            <span className="font-mono-num text-[10px] px-1.5 py-0.2 rounded bg-slate-900/90 text-emerald-300">
              {wfDoneCount}/{activeWfSteps.length}
            </span>
          </button>
          {project && (
            <button
              onClick={() => setShowStockModal(true)}
              title="Cari & pilih klip stok vertikal 9:16 dari Pexels + Pixabay berdasarkan thumbnail"
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md border transition cursor-pointer bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border-violet-500/40"
            >
              <Film className="w-3.5 h-3.5" />
              Stock Picker
            </button>
          )}
          {project && (
            <button
              onClick={() => setShowPublishModal(true)}
              title="Buka Publish Pack (Judul, Deskripsi YT, Caption FB, Pinned Comment)"
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md border transition cursor-pointer ${
                episodeState?.publishPack?.content?.trim()
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#111827] hover:bg-slate-800 text-slate-400 border-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Publish Pack
              {episodeState?.publishPack?.content?.trim() && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              )}
            </button>
          )}
          {project && (
            <button
              onClick={() => handleOpenFolder(episodeState?.epDir)}
              title="Buka folder episode di File Explorer"
              className="hidden md:inline-flex items-center gap-1.5 font-mono-num text-[11px] text-slate-400 hover:text-sky-300 bg-[#111827] hover:bg-slate-800 px-2.5 py-1 rounded-md border border-slate-800 transition cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
              channels/{project.channel}/{project.slug}/
            </button>
          )}
          {busyJob && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 bg-amber-500/15 px-2.5 py-1 rounded-full border border-amber-500/40 animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Running: {busyJob}
            </span>
          )}
          <button
            type="button"
            onClick={() => handleOpenSettings('prefs')}
            title="Buka Pengaturan Studio (API Keys, Preferensi Hook/Caption/CTA, Niche & Path)"
            className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md border border-slate-700 bg-[#111827] hover:bg-slate-800 text-slate-300 hover:text-sky-300 transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden lg:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* === CHANNEL WORKFLOW REMINDER PANEL (auto-opens when selecting a channel) === */}
      {showWorkflow && workspaceView === 'studio' && (
        <ChannelWorkflowGuide
          channel={channel}
          channelConfig={activeChannelObj}
          slug={activeSlug}
          checkedMap={workflowChecks}
          onToggleStep={handleToggleWorkflowStep}
          onResetSteps={handleResetWorkflowSteps}
          onClose={() => setShowWorkflow(false)}
        />
      )}

      {/* === WORKSPACE: ANALYTICS vs REEL ECONOMY SCREENING ROOM (16:9) vs 4-PANEL SHORTS STUDIO (9:16) === */}
      {workspaceView === 'analytics' ? (
        <AnalyticsPanel
          channel={channel}
          onBackToStudio={() => setWorkspaceView('studio')}
          notify={notify}
        />
      ) : isReelEconomy ? (
        <ReelScreeningRoom
          channel={channel}
          activeSlug={activeSlug}
          channelProjects={channelProjects}
          nextNumber={nextNumbers[channel] || 2}
          showNewForm={showNewForm}
          newTitle={newTitle}
          onToggleNewForm={() => setShowNewForm((s) => !s)}
          onChangeNewTitle={setNewTitle}
          onCreateEpisode={handleCreateEpisode}
          onSelectEpisode={(ch, sl) => {
            setActiveSlug(sl);
            loadEpisode(ch, sl);
          }}
          hasPublishPack={Boolean(episodeState?.publishPack?.content?.trim())}
          onOpenPublishPack={() => setShowPublishModal(true)}
          onOpenFolder={handleOpenFolder}
          onRunJob={runJob}
          isBusy={Boolean(busyJob)}
          busyJob={busyJob}
          logs={logs}
          refreshToken={outputBust}
          notify={notify}
        />
      ) : (
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* PANEL 1: Episodes + Media + Script */}
        <aside className="w-64 xl:w-72 shrink-0 flex flex-col border-r border-slate-800/80 bg-[#0b101b] min-h-0">
          {/* Episode List Header */}
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-800/80 bg-[#0d1117]">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Episodes ({channelProjects.length})
            </span>
            <button
              onClick={() => setShowNewForm((s) => !s)}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/40"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Baru
            </button>
          </div>

          {showNewForm && (
            <form onSubmit={handleCreateEpisode} className="p-2.5 border-b border-slate-800 bg-[#111827] flex gap-1.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={
                  isDailyPsych
                    ? `Auto #${nextNumbers[channel] || 46}: mis. chronostasis`
                    : isReelEconomy
                      ? `Auto #${String(nextNumbers[channel] || 2).padStart(2, '0')}: mis. 1933-bank-holiday`
                      : `Auto #${String(nextNumbers[channel] || 4).padStart(2, '0')}: mis. cek-stok-wa`
                }
                autoFocus
                className="flex-1 min-w-0 rounded-md bg-[#0a0f1a] border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
              >
                Buat
              </button>
            </form>
          )}

          {/* Episode selector list */}
          <div className="max-h-36 overflow-y-auto border-b border-slate-800/80 divide-y divide-slate-800/50">
            {channelProjects.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                Belum ada episode di channel ini. Klik <b>+ Baru</b>.
              </div>
            ) : (
              channelProjects.map((ep) => (
                <button
                  key={ep.slug}
                  onClick={() => {
                    setActiveSlug(ep.slug);
                    loadEpisode(ep.channel, ep.slug);
                  }}
                  className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition cursor-pointer ${
                    ep.slug === activeSlug
                      ? 'bg-blue-600/15 border-l-2 border-l-sky-400'
                      : 'hover:bg-slate-800/40'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    {typeof ep.episodeNum === 'number' && (
                      <span
                        className={`font-mono-num text-[10px] font-extrabold px-1.5 py-0.5 rounded shrink-0 ${
                          ep.slug === activeSlug
                            ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        #{String(ep.episodeNum).padStart(2, '0')}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100 truncate">{ep.title}</div>
                      <div className="text-[10px] font-mono-num text-slate-500 truncate">{ep.slug}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {ep.hasWords && (
                      <span className="w-2 h-2 rounded-full bg-yellow-400" title={`${ep.wordCount} kata aligned`} />
                    )}
                    {ep.hasFinal && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400" title="Final MP4 tersedia" />
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Active Episode Assets & Script */}
          {project ? (
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {/* HTML Scene Picker + Render Clean MP4 (Solo Builder) */}
              {isSoloBuilder && (
                <div className="rounded-xl bg-[#111827]/90 border border-cyan-500/30 p-2.5 space-y-2">
                  <label className="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5" /> HTML Scene (scenes/*.html)
                  </label>
                  <select
                    value={project.scenePath || ''}
                    onChange={(e) => {
                      setProject({ ...project, scenePath: e.target.value });
                      setIsDirty(true);
                    }}
                    className="w-full rounded-lg bg-[#0a0f1a] border border-slate-700 px-2 py-1.5 text-xs text-slate-200"
                  >
                    <option value="">-- Tanpa HTML Scene --</option>
                    {(config?.scenes || []).map((s) => (
                      <option key={s.path} value={s.path}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {project.scenePath && (
                    <div className="space-y-2 pt-0.5">
                      {/* Guide Shape (Bentuk Box) Picker */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span className="font-semibold text-slate-300">Guide Shape (Bentuk Box)</span>
                          <span className="text-cyan-300 font-semibold">
                            {({
                              '': 'Default Card',
                              'default-card': 'Default Card',
                              'split-duo': 'Split Duo-Tone',
                              'bevel-cut': 'Bevel Cut',
                              'pointer-up': 'Speech Pointer',
                              'stacked-3d': 'Stacked 3D',
                              'floating-chip': 'Floating Chip',
                              'bracket-hud': 'Corner Bracket',
                              'pill': 'Floating Pill',
                            }[project.bannerShape || '']) || project.bannerShape}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {[
                            { id: '', label: 'Default (Card)' },
                            { id: 'split-duo', label: 'Split Duo-Tone' },
                            { id: 'bevel-cut', label: 'Bevel Cut' },
                            { id: 'pointer-up', label: 'Speech Pointer' },
                            { id: 'stacked-3d', label: 'Stacked 3D' },
                            { id: 'floating-chip', label: 'Floating Chip' },
                            { id: 'bracket-hud', label: 'Corner Bracket' },
                            { id: 'pill', label: 'Floating Pill' },
                          ].map((sh) => {
                            const active = (project.bannerShape || '') === sh.id;
                            return (
                              <button
                                key={sh.id || 'default-shape'}
                                type="button"
                                onClick={() => {
                                  setProject({ ...project, bannerShape: sh.id });
                                  setIsDirty(true);
                                  if (previewSource !== 'scene') setPreviewSource('scene');
                                }}
                                className={`flex items-center justify-between px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                  active
                                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400 ring-1 ring-cyan-400/50'
                                    : 'bg-[#0a0f1a] text-slate-300 border-slate-800 hover:border-slate-600'
                                }`}
                              >
                                <span className="truncate">{sh.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Guide Color (Warna Banner Langkah) Visual Picker */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span className="font-semibold text-slate-300">Guide Color (Warna)</span>
                          <span className="text-cyan-300 font-semibold">
                            {({
                              '': 'Default Scene',
                              'classic-navy': 'Classic Navy',
                              'clean-white-accent': 'Clean White',
                              'amber-bold-card': 'Amber Bold',
                              'dark-slate-neon': 'Dark Neon',
                              'word-ribbon-glass': 'Word Royal',
                              'emerald-pro': 'Emerald Pro',
                              'coral-studio': 'Coral Studio',
                              'midnight-gold': 'Midnight Gold',
                              'royal-indigo': 'Royal Indigo',
                              'teal-modern': 'Teal Modern',
                              'sunset-orange': 'Sunset Alert',
                            }[project.bannerTheme || '']) || project.bannerTheme}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {[
                            { id: '', label: 'Default Scene', bg: '#1e293b', border: '#475569', fg: '#cbd5e1', dot: '#38bdf8' },
                            { id: 'classic-navy', label: 'Classic Navy', bg: '#0f172a', border: '#facc15', fg: '#ffffff', dot: '#fde047' },
                            { id: 'clean-white-accent', label: 'Clean White', bg: '#ffffff', border: '#185abd', fg: '#0f172a', dot: '#185abd' },
                            { id: 'amber-bold-card', label: 'Amber Bold', bg: '#fde047', border: '#0f172a', fg: '#0f172a', dot: '#0f172a' },
                            { id: 'dark-slate-neon', label: 'Dark Neon', bg: '#0f172a', border: '#38bdf8', fg: '#f8fafc', dot: '#38bdf8' },
                            { id: 'word-ribbon-glass', label: 'Word Royal', bg: '#185abd', border: '#93c5fd', fg: '#ffffff', dot: '#fef08a' },
                            { id: 'emerald-pro', label: 'Emerald Pro', bg: '#107c41', border: '#86efac', fg: '#ffffff', dot: '#fef08a' },
                            { id: 'coral-studio', label: 'Coral Studio', bg: '#ffffff', border: '#dc2626', fg: '#1e293b', dot: '#dc2626' },
                            { id: 'midnight-gold', label: 'Midnight Gold', bg: '#0b1120', border: '#f59e0b', fg: '#f9fafb', dot: '#fbbf24' },
                            { id: 'royal-indigo', label: 'Royal Indigo', bg: '#312e81', border: '#818cf8', fg: '#eef2ff', dot: '#fde047' },
                            { id: 'teal-modern', label: 'Teal Modern', bg: '#ffffff', border: '#0d9488', fg: '#0f172a', dot: '#0d9488' },
                            { id: 'sunset-orange', label: 'Sunset Alert', bg: '#18181b', border: '#f97316', fg: '#fafafa', dot: '#ea580c' },
                          ].map((st) => {
                            const active = (project.bannerTheme || '') === st.id;
                            return (
                              <button
                                key={st.id || 'default'}
                                type="button"
                                onClick={() => {
                                  setProject({ ...project, bannerTheme: st.id });
                                  setIsDirty(true);
                                  if (previewSource !== 'scene') setPreviewSource('scene');
                                }}
                                className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                  active
                                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400 ring-1 ring-cyan-400/50'
                                    : 'bg-[#0a0f1a] text-slate-300 border-slate-800 hover:border-slate-600'
                                }`}
                              >
                                <span
                                  className="w-4 h-3 rounded-sm shrink-0 flex items-center justify-center"
                                  style={{ background: st.bg, border: `1.5px solid ${st.border}` }}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.dot }} />
                                </span>
                                <span className="truncate">{st.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <label className="flex items-center gap-1 bg-[#0a0f1a] border border-slate-700 rounded-lg px-2 py-1 text-[10px] text-slate-400 shrink-0">
                          <span>Durasi</span>
                          <input
                            type="number"
                            step="0.5"
                            min="3"
                            max="120"
                            value={project.renderDuration ?? 23.0}
                            onChange={(e) => {
                              setProject({ ...project, renderDuration: Number(e.target.value) });
                              setIsDirty(true);
                            }}
                            className="w-12 font-mono-num bg-transparent text-xs text-cyan-300 font-bold text-right focus:outline-none"
                          />
                          <span>s</span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            runJob('render-clean', {
                              duration: project?.renderDuration,
                              bannerTheme: project?.bannerTheme || '',
                              bannerShape: project?.bannerShape || '',
                            })
                          }
                          disabled={Boolean(busyJob)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold transition disabled:opacity-50 cursor-pointer"
                          title="Render HTML Scene ke Clean MP4 (disimpan di folder channel episode ini)"
                        >
                          <Cpu className="w-3.5 h-3.5" />
                          {busyJob === 'render-clean' ? 'Merender...' : 'Render HTML'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Video Source */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-blue-400" /> Video Sumber (.mp4)
                  </label>
                  <input
                    ref={videoUploadRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleUpload('video', e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    onClick={() => videoUploadRef.current?.click()}
                    className="flex items-center gap-1 text-[10px] font-bold text-sky-400 hover:text-sky-300"
                  >
                    <Upload className="w-3 h-3" /> Upload
                  </button>
                </div>
                <select
                  value={project.videoPath || ''}
                  onChange={(e) => {
                    setProject({ ...project, videoPath: e.target.value });
                    setIsDirty(true);
                  }}
                  className="w-full rounded-lg bg-[#111827] border border-slate-700 px-2 py-1.5 text-xs text-slate-200 truncate"
                >
                  <option value="">-- Pilih / Upload Video --</option>
                  {project.videoPath && (
                    <option value={project.videoPath}>{project.videoPath.split(/[\\/]/).pop()}</option>
                  )}
                  {(episodeState?.assets || [])
                    .filter((a) => /\.mp4$/i.test(a.name) && a.path !== project.videoPath)
                    .map((a) => (
                      <option key={a.path} value={a.path}>
                        [assets] {a.name}
                      </option>
                    ))}
                  {(episodeState?.outputs || [])
                    .filter((o) => /\.mp4$/i.test(o.name) && o.path !== project.videoPath)
                    .map((o) => (
                      <option key={o.path} value={o.path}>
                        [ep-output] {o.name}
                      </option>
                    ))}
                  {(config?.sharedVideos || [])
                    .filter((v) => v.path !== project.videoPath)
                    .map((v) => (
                      <option key={v.path} value={v.path}>
                        [output] {v.name}
                      </option>
                    ))}
                </select>
              </div>

              {/* Solo Builder: B-Roll Wajah (Slot 0-3s) tepat di bawah Video Sumber di Panel 1 */}
              {isSoloBuilder && (
                <ReplaceSlotSection
                  project={project}
                  assets={episodeState?.assets || []}
                  clips={episodeState?.clips || []}
                  brollClips={config?.brollClips || []}
                  brollDir={config?.brollDir || ''}
                  onChangeProject={(next) => {
                    setProject(next);
                    setIsDirty(true);
                  }}
                  onUploadClipForSlot={handleUploadClipForSlot}
                  onUploadBroll={handleUploadBroll}
                  onOpenFolder={handleOpenFolder}
                />
              )}

              {/* Mode Video Jadi (kompak 1 baris — aktifkan jika VO & BGM sudah ter-mix di dalam MP4) */}
              <label
                title="Centang hanya jika Audio VO, BGM & klip sudah jadi di 1 file MP4 (mis. hasil CapCut / rekam HP) — Studio hanya menambahkan Hook & Auto-Caption."
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 cursor-pointer transition ${
                  project.useVideoAudio
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                    : 'bg-[#0c111d] border-slate-800/90 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                }`}
              >
                <span className="text-[11px] font-semibold truncate">
                  Mode Video Jadi (Hook + Caption saja)
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(project.useVideoAudio)}
                  onChange={(e) => {
                    setProject({ ...project, useVideoAudio: e.target.checked });
                    setIsDirty(true);
                  }}
                  className="accent-emerald-400 shrink-0"
                />
              </label>

              {/* Audio VO ElevenLabs (sembunyikan saat Mode Video Jadi) */}
              {!project.useVideoAudio && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5 text-yellow-400" /> Audio VO ElevenLabs (.mp3)
                    </label>
                    <input
                      ref={audioUploadRef}
                      type="file"
                      accept="audio/mpeg,audio/wav,audio/mp4"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) handleUpload('audio', e.target.files[0]);
                        e.target.value = '';
                      }}
                    />
                    <button
                      onClick={() => audioUploadRef.current?.click()}
                      className="flex items-center gap-1 text-[10px] font-bold text-sky-400 hover:text-sky-300"
                    >
                      <Upload className="w-3 h-3" /> Upload
                    </button>
                  </div>
                  <select
                    value={project.audioPath || ''}
                    onChange={(e) => {
                      setProject({ ...project, audioPath: e.target.value });
                      setIsDirty(true);
                    }}
                    className="w-full rounded-lg bg-[#111827] border border-slate-700 px-2 py-1.5 text-xs text-slate-200 truncate"
                  >
                    <option value="">-- Pilih / Upload VO --</option>
                    {project.audioPath && (
                      <option value={project.audioPath}>{project.audioPath.split(/[\\/]/).pop()}</option>
                    )}
                    {(episodeState?.assets || [])
                      .filter((a) => /\.(mp3|wav)$/i.test(a.name) && a.path !== project.audioPath)
                      .map((a) => (
                        <option key={a.path} value={a.path}>
                          [assets] {a.name}
                        </option>
                      ))}
                    {(config?.sharedAudios || [])
                      .filter((a) => a.path !== project.audioPath)
                      .map((a) => (
                        <option key={a.path} value={a.path}>
                          [output] {a.name}
                        </option>
                      ))}
                  </select>
                  {project.audioPath && (
                    <button
                      type="button"
                      onClick={handleTrimAudioSilence}
                      disabled={trimmingAudio || Boolean(busyJob)}
                      title="Otomatis potong jeda hening di detik 0.00 dan ekor akhir agar langsung menyambung mulus (Seamless Loop). Juga berjalan otomatis saat Analyze Audio."
                      className="w-full inline-flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg bg-amber-500/12 hover:bg-amber-500/22 text-amber-300 border border-amber-500/35 text-[11px] font-bold transition disabled:opacity-45 cursor-pointer"
                    >
                      <Scissors className="w-3 h-3" />
                      {trimmingAudio ? 'Memangkas Hening...' : 'Potong Hening Awal/Akhir (Loop)'}
                    </button>
                  )}
                </div>
              )}

              {/* Backsound BGM (sembunyikan saat Mode Video Jadi) */}
              {!project.useVideoAudio && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-emerald-400" /> Backsound / BGM (.mp3)
                    </label>
                    <input
                      ref={bgmUploadRef}
                      type="file"
                      accept="audio/mpeg,audio/wav"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) handleUpload('bgm', e.target.files[0]);
                        e.target.value = '';
                      }}
                    />
                    <button
                      onClick={() => bgmUploadRef.current?.click()}
                      className="flex items-center gap-1 text-[10px] font-bold text-sky-400 hover:text-sky-300"
                    >
                      <Upload className="w-3 h-3" /> Upload
                    </button>
                  </div>
                  <select
                    value={project.bgmPath || ''}
                    onChange={(e) => {
                      setProject({ ...project, bgmPath: e.target.value, bgmStart: 0 });
                      setIsDirty(true);
                      if (e.target.value) setPreviewSource('edit');
                    }}
                    className="w-full rounded-lg bg-[#111827] border border-slate-700 px-2 py-1.5 text-xs text-slate-200 truncate"
                  >
                    <option value="">-- Tanpa BGM --</option>
                    {project.bgmPath && (
                      <option value={project.bgmPath}>{project.bgmPath.split(/[\\/]/).pop()}</option>
                    )}
                    {(episodeState?.assets || [])
                      .filter((a) => /\.(mp3|wav)$/i.test(a.name) && a.path !== project.bgmPath)
                      .map((a) => (
                        <option key={a.path} value={a.path}>
                          [assets] {a.name}
                        </option>
                      ))}
                    {(config?.mptSongs || [])
                      .filter((s) => s.path !== project.bgmPath)
                      .map((s) => (
                        <option key={s.path} value={s.path}>
                          [songs] {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Script VO + Analyze Audio CTA */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                  <span>Script VO (untuk Forced Alignment)</span>
                  <span className="font-mono-num text-[10px] text-slate-500">
                    {script.trim() ? script.trim().split(/\s+/).length : 0} kata
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={script}
                  onChange={(e) => {
                    setScript(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="Tempel script VO di sini agar align.py menyelaraskan istilah teknis & psikologi 100% akurat..."
                  className="w-full rounded-lg bg-[#111827] border border-slate-700 px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-yellow-400 resize-y"
                />
                <button
                  onClick={() => runJob('align')}
                  disabled={Boolean(busyJob) || !activeAudioPath}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow transition disabled:opacity-45 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {busyJob === 'align'
                    ? 'Menganalisis Audio...'
                    : project.useVideoAudio
                    ? 'Analyze Audio dari MP4 (align.py)'
                    : 'Analyze Audio (align.py)'}
                </button>
              </div>

              {/* Output MP4 list */}
              {episodeState?.outputs?.length > 0 && (
                <div className="rounded-xl bg-emerald-500/8 border border-emerald-500/25 p-2.5 space-y-1.5">
                  <div className="text-[11px] font-bold text-emerald-300">Output MP4 Tersedia</div>
                  {episodeState.outputs.map((out) => (
                    <div key={out.path} className="flex items-center justify-between gap-2 text-[11px]">
                      <button
                        onClick={() => setPreviewSource('final')}
                        className="text-left text-slate-200 hover:text-emerald-300 truncate"
                        title="Preview di stage"
                      >
                        {out.name} ({(out.size / 1024 / 1024).toFixed(1)} MB)
                      </button>
                      <button
                        onClick={() => handleOpenFolder(out.path)}
                        className="inline-flex items-center gap-1 px-1.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 text-[10px] font-bold shrink-0 cursor-pointer"
                        title="Buka Lokasi Folder (Open Folder Location)"
                      >
                        <FolderOpen className="w-3 h-3" />
                        <span>Folder</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-500">
              Pilih episode atau klik <b>+ Baru</b> di atas.
            </div>
          )}
        </aside>

        {/* PANEL 2: Waveform Timeline (VO + Live BGM) + Full-Height Editor Dock */}
        <main className="flex-1 flex flex-col min-w-72 min-h-0 bg-[#0a0f1c]">
          <WaveformTimeline
            audioPath={activeAudioPath}
            audioBust={audioBust}
            bgmPath={project?.bgmPath || ''}
            bgmVol={project?.bgmVol ?? 0.2}
            bgmStart={project?.bgmStart ?? 0}
            fadeOut={project?.fadeOut ?? 2.0}
            padEnd={project?.padEnd ?? 0.4}
            useVideoAudio={Boolean(project?.useVideoAudio)}
            replaces={project?.replaces || []}
            sfxCues={project?.sfxCues || []}
            sfxList={config?.sfxList || []}
            isDailyPsych={isDailyPsych}
            currentTime={currentTime}
            duration={duration}
            isPlaying={isPlaying && (previewSource === 'edit' || previewSource === 'scene')}
            disabled={previewSource !== 'edit' && previewSource !== 'scene'}
            masterVolume={previewMuted ? 0 : previewVolume}
            onReadyDuration={(d) => d && setDuration(d)}
            onTimeUpdate={(t) => setCurrentTime(t)}
            onFinish={() => setIsPlaying(false)}
            onSeekExternalRef={seekAudioRef}
            onUpdateReplaceRange={handleUpdateReplaceRange}
            onAddReplaceAtPlayhead={handleAddReplaceAtPlayhead}
            onUpdateSfxTime={handleUpdateSfxTime}
            onChangeBgmVol={(v) => {
              setProject((prev) => (prev ? { ...prev, bgmVol: v } : prev));
              setIsDirty(true);
            }}
            onChangeBgmStart={(s) => {
              setProject((prev) => (prev ? { ...prev, bgmStart: s } : prev));
              setIsDirty(true);
            }}
          />

          {/* Editor Tabs: Word Editor | Thumbnail 9:16 | Publish Pack | Live Console */}
          <div className="flex-1 min-h-0 flex flex-col border-t border-slate-800/90 bg-[#0a0f1c]">
            <div className="flex items-center gap-1 px-3 py-1.5 border-b border-slate-800/80 bg-[#0d1117] shrink-0 overflow-x-auto">
              <button
                onClick={() => setBottomTab('words')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition shrink-0 cursor-pointer ${
                  bottomTab === 'words'
                    ? 'bg-slate-800 text-yellow-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Type className="w-3.5 h-3.5" /> Word Editor ({words.length})
              </button>
              {isDailyPsych && (
                <button
                  onClick={() => setBottomTab('assemble')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition shrink-0 cursor-pointer ${
                    bottomTab === 'assemble'
                      ? 'bg-slate-800 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Rakit Micro-Shots (2-3 dtk/shot + Transisi + Auto-Sync Skrip) langsung menjadi Video Utama"
                >
                  <Clapperboard className="w-3.5 h-3.5" /> Rakit Shot ({episodeState?.clips?.length || 0})
                </button>
              )}
              <button
                onClick={() => setBottomTab('thumbnail')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition shrink-0 cursor-pointer ${
                  bottomTab === 'thumbnail'
                    ? 'bg-slate-800 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Image className="w-3.5 h-3.5" /> Thumbnail 9:16
              </button>
              <button
                onClick={() => setShowStockModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition shrink-0 cursor-pointer text-violet-300 hover:bg-violet-500/15"
                title="Cari & pilih video stok Pexels + Pixabay dari thumbnail"
              >
                <Film className="w-3.5 h-3.5" /> Stock Picker
              </button>
              <button
                onClick={() => setShowPublishModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition shrink-0 cursor-pointer text-emerald-300 hover:bg-emerald-500/15"
                title="Buka Publish Pack dalam modal layar penuh"
              >
                <FileText className="w-3.5 h-3.5" /> Publish Pack
                {episodeState?.publishPack?.content?.trim() && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="publish-pack.md tersedia" />
                )}
              </button>
              <button
                onClick={() => setBottomTab('console')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition shrink-0 cursor-pointer ${
                  bottomTab === 'console'
                    ? 'bg-slate-800 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" /> Console ({logs.length})
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
              {(bottomTab === 'words' || (!isDailyPsych && bottomTab === 'assemble')) && (
                <WordEditor
                  wordsData={episodeState?.wordsData}
                  currentTime={currentTime}
                  isDailyPsych={isDailyPsych}
                  onSeek={handleSeek}
                  onSaveWords={handleSaveWords}
                  onAnalyzeAudio={() => runJob('align')}
                  isBusy={Boolean(busyJob)}
                />
              )}

              {isDailyPsych && bottomTab === 'assemble' && project && (
                <BeatAssemblerPanel
                  project={project}
                  clips={episodeState?.clips || []}
                  assets={episodeState?.assets || []}
                  brollClips={config?.brollClips || []}
                  curated={episodeState?.curated || null}
                  words={words}
                  audioDuration={duration || episodeState?.wordsData?.audio_duration || 0}
                  currentTime={currentTime}
                  isBusy={Boolean(busyJob)}
                  onChangeProject={(next) => {
                    setProject(next);
                    setIsDirty(true);
                  }}
                  onSeek={handleSeek}
                  onOpenStockPicker={() => setShowStockModal(true)}
                  onAssemble={(beats, opts) => runRenderFinalPipeline(beats, opts)}
                />
              )}

              {bottomTab === 'thumbnail' && project && (
                <ThumbnailPanel
                  project={project}
                  thumbnailFile={episodeState?.thumbnailFile}
                  outputs={episodeState?.outputs}
                  mainVideoReady={episodeState?.mainVideoReady}
                  currentTime={currentTime}
                  isBusy={Boolean(busyJob)}
                  onChangeProject={(next) => {
                    setProject(next);
                    setIsDirty(true);
                  }}
                  onUploadThumbBg={(f) => handleUpload('thumbBg', f)}
                  onGenerateThumbnail={() => runJob('thumbnail')}
                  onRenderScene={() => runJob('render')}
                />
              )}

              {bottomTab === 'console' && (
                <div className="h-full overflow-y-auto p-3 font-mono-num text-[11px] bg-[#060911] space-y-1">
                  {logs.length === 0 ? (
                    <div className="text-slate-600">Log live dari align.py, render.mjs, finish.mjs, dan thumbnail.mjs akan muncul di sini...</div>
                  ) : (
                    logs.map((ln, idx) => (
                      <div
                        key={idx}
                        className={
                          ln.stream === 'stderr'
                            ? 'text-rose-300'
                            : ln.stream === 'cmd'
                            ? 'text-sky-400'
                            : ln.stream === 'info'
                            ? 'text-amber-300 font-bold'
                            : 'text-slate-300'
                        }
                      >
                        {ln.text}
                      </div>
                    ))
                  )}
                  <div ref={logEndRef} />
                </div>
              )}
            </div>
          </div>
        </main>

        {/* PANEL 3: Finishing Inspector */}
        <aside className="w-72 xl:w-76 shrink-0 min-h-0">
          <InspectorPanel
            project={project}
            channelConfig={activeChannelObj}
            assets={episodeState?.assets || []}
            clips={episodeState?.clips || []}
            brollClips={config?.brollClips || []}
            brollDir={config?.brollDir || ''}
            sfxList={config?.sfxList || []}
            sfxDir={config?.sfxDir || ''}
            currentTime={currentTime}
            fonts={config?.fonts || []}
            isDirty={isDirty}
            isBusy={Boolean(busyJob)}
            busyLabel={busyJob}
            hasFinalOutput={hasFinalOutput}
            isFinalUpToDate={isFinalUpToDate}
            onChangeProject={(next) => {
              setProject(next);
              setIsDirty(true);
            }}
            onSaveProject={handleSave}
            channelDefaults={config?.channelDefaults?.[channel] || null}
            onApplyChannelDefaults={handleApplyChannelDefaults}
            onUploadClipForSlot={handleUploadClipForSlot}
            onUploadBroll={handleUploadBroll}
            onOpenFolder={handleOpenFolder}
            onRenderClean={() =>
              runJob('render-clean', {
                duration: project?.renderDuration,
                bannerTheme: project?.bannerTheme || '',
                bannerShape: project?.bannerShape || '',
              })
            }
            onRenderFinal={() => runRenderFinalPipeline()}
          />
        </aside>

        {/* PANEL 4: Dedicated Full-Height Live Preview Stage (9:16 Shorts or 16:9 Long-Form) */}
        <section
          className={`${
            isReelEconomy
              ? 'w-120 lg:w-135 xl:w-155 2xl:w-175'
              : 'w-87.5 lg:w-97.5 xl:w-110 2xl:w-125'
          } shrink-0 min-h-0 border-l border-slate-800/90 bg-[#070b14]`}
        >
          <PreviewStage
            project={project}
            channelConfig={activeChannelObj}
            words={words}
            outputs={episodeState?.outputs || []}
            safeZone={config?.safeZone}
            fonts={config?.fonts || []}
            currentTime={currentTime}
            duration={duration}
            isPlaying={isPlaying}
            volume={previewVolume}
            muted={previewMuted}
            onChangeVolume={(v) => {
              const clamped = Math.max(0, Math.min(1, Number(v)));
              setPreviewVolume(clamped);
              if (clamped > 0 && previewMuted) setPreviewMuted(false);
              try {
                localStorage.setItem('pss_preview_volume', String(clamped));
              } catch {
                // ignore
              }
            }}
            onToggleMute={() => setPreviewMuted((m) => !m)}
            hasAudioMaster={hasAudioMaster}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onSeek={handleSeek}
            onVideoTimeUpdate={(t) => setCurrentTime(t)}
            onVideoDuration={(d) => d && setDuration(d)}
            previewSource={previewSource}
            onChangePreviewSource={(src) => {
              setIsPlaying(false);
              setOverridePreview(null);
              setPreviewSource(src);
            }}
            outputBust={outputBust}
            overrideVideo={overridePreview}
            onClearOverride={() => {
              setIsPlaying(false);
              setOverridePreview(null);
            }}
          />
        </section>
      </div>
      )}

      {/* Stock Picker Modal (Pexels + Pixabay) */}
      {project && (
        <StockPickerModal
          open={showStockModal}
          channel={project.channel}
          slug={project.slug}
          episodeTitle={project.title}
          onClose={async () => {
            setShowStockModal(false);
            if (project) {
              try {
                const fresh = await api.getProject(project.channel, project.slug);
                setEpisodeState(fresh);
              } catch {
                // ignore refresh error
              }
            }
          }}
          onOpenFolder={handleOpenFolder}
          onNotify={notify}
        />
      )}

      {/* Publish Pack Modal */}
      {project && (
        <PublishPackPanel
          open={showPublishModal}
          channel={project.channel}
          channelConfig={activeChannelObj}
          slug={project.slug}
          episodeTitle={project.title}
          publishPack={episodeState?.publishPack}
          preProdHeader={episodeState?.preProdHeader || ''}
          savedSchedule={project.publishSchedule || null}
          onSaveSchedule={async (publishSchedule) => {
            const nextProj = { ...project, publishSchedule };
            const saved = await api.saveProject(project.channel, project.slug, { project: nextProj, script });
            setEpisodeState(saved);
            setProject(saved.project);
            notify('Jadwal publish disimpan!');
          }}
          onClose={() => setShowPublishModal(false)}
          onRefresh={handleRefreshPublishPack}
          onSave={handleSavePublishPack}
          onOpenFolder={handleOpenFolder}
          onNotify={notify}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shadow-2xl border ${
            toast.type === 'err'
              ? 'bg-rose-950/95 text-rose-200 border-rose-500/50'
              : 'bg-emerald-950/95 text-emerald-200 border-emerald-500/50'
          }`}
        >
          {toast.type === 'err' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

