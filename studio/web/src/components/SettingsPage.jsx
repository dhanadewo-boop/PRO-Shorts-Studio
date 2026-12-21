import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  Layers,
  SlidersHorizontal,
  Cpu,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Download,
  Upload,
  ShieldCheck,
  Sparkles,
  Type,
  Subtitles,
  MessageSquareText,
  Music2,
  Mic,
  Check,
  FolderCheck,
  FolderX,
  FlaskConical,
  CalendarClock,
  ListChecks,
} from 'lucide-react';
import { api } from '../api.js';
import FontPicker from './FontPicker.jsx';
import { HOOK_STYLES, HOOK_ANIMS } from '../hookStyles.js';
import {
  CHANNEL_ACCENT_MAP,
  CHANNEL_ICON_MAP,
  CAP_SCOPE_OPTIONS,
  decorateChannel,
  resolveCapScope,
} from '../channelUtils.js';

const CAP_POSITIONS = [
  { id: 'top', label: 'Top (y340)' },
  { id: 'upper-mid', label: 'Upper-Mid (y640)' },
  { id: 'lower-mid', label: 'Lower-Mid (y1330)' },
  { id: 'bottom', label: 'Bottom (y1580)' },
];

const NAV_TABS = [
  { id: 'keys', label: 'API Keys & Integrasi', desc: 'Pexels, Pixabay, Coverr, ElevenLabs, YouTube OAuth', icon: KeyRound },
  { id: 'channels', label: 'Channel & Niche', desc: 'Kelola channel, blueprint, jadwal, & template teman', icon: Layers },
  { id: 'prefs', label: 'Hook, Caption & CTA', desc: 'Preferensi default per channel (5 opsi Hook/CTA)', icon: SlidersHorizontal },
  { id: 'engine', label: 'Engine & Path Lokal', desc: 'FFmpeg, Chrome, Python, Whisper, & kualitas video', icon: Cpu },
];

const PATH_FIELDS = [
  { key: 'chrome', label: 'Google Chrome (.exe)', hint: 'Untuk render HTML scene, Hook grafis, & Thumbnail' },
  { key: 'ffmpeg', label: 'FFmpeg (.exe)', hint: 'Bisa relatif seperti tools/ffmpeg.exe atau path absolut' },
  { key: 'python', label: 'Python (.venv)', hint: 'Environment Python yang sudah terinstal faster-whisper' },
  { key: 'fontsDir', label: 'Folder Fonts', hint: 'Default: fonts' },
  { key: 'sfxDir', label: 'Folder SFX', hint: 'Default: sfx' },
  { key: 'whisperModelsDir', label: 'Folder Model Whisper', hint: 'Default: models' },
  { key: 'mptTasksDir', label: 'Folder Tasks MPT (Opsional)', hint: 'Kosongkan jika tidak memakai MoneyPrinterTurbo' },
  { key: 'soloBuilderSharedDriveDir', label: 'Folder Shared Drive (Opsional)', hint: 'Mis. G:\\My Drive\\File Latihan Admin' },
  { key: 'finalExportsDriveDir', label: 'Folder Backup Final & Thumbnail GDrive (Opsional)', hint: 'Mis. G:\\My Drive\\PRO-Shorts-Studio-Exports' },
];

function sanitizeId(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export default function SettingsPage({
  initialTab = 'keys',
  initialChannel = '',
  config = null,
  onBack,
  onSettingsChanged,
  notify,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState(null);

  // --- Tab 1: API Keys state ---
  const [stockDraft, setStockDraft] = useState({
    pexelsApiKey: '',
    pixabayApiKey: '',
    coverrApiKey: '',
    clearPexels: false,
    clearPixabay: false,
    clearCoverr: false,
    useMptFallback: true,
  });
  const [revealMap, setRevealMap] = useState({});
  const [testResults, setTestResults] = useState({});
  const [testingKey, setTestingKey] = useState('');

  // ElevenLabs draft
  const [elDefaultKey, setElDefaultKey] = useState('');
  const [elClearDefault, setElClearDefault] = useState(false);
  const [elDefaultVoice, setElDefaultVoice] = useState('alistair');
  const [elAccounts, setElAccounts] = useState([]); // [{ name, masked, hasKey, newKey, isNew }]
  const [elVoices, setElVoices] = useState([]); // [{ key, voiceId, modelId, stability, similarity_boost, style }]
  const [newAccName, setNewAccName] = useState('');
  const [newAccKey, setNewAccKey] = useState('');
  const [newVoiceName, setNewVoiceName] = useState('');
  const [newVoiceId, setNewVoiceId] = useState('');
  const [ytOAuthPaste, setYtOAuthPaste] = useState('');
  const ytFileRef = useRef(null);

  // --- Tab 2 & 3: Channels & Preferences state ---
  const [channelsDraft, setChannelsDraft] = useState([]);
  const [selectedChId, setSelectedChId] = useState(initialChannel || '');
  const [showAddChannel, setShowAddChannel] = useState(false);
  const [newChLabel, setNewChLabel] = useState('');
  const [newChId, setNewChId] = useState('');
  const [newChBlueprint, setNewChBlueprint] = useState('shorts-stock');
  const [newChNiche, setNewChNiche] = useState('');
  const [newBadgeInput, setNewBadgeInput] = useState('');
  const importTemplateRef = useRef(null);

  // --- Tab 4: Engine & Paths state ---
  const [workspaceName, setWorkspaceName] = useState('PRO VIDEO STUDIO');
  const [pathsDraft, setPathsDraft] = useState({});
  const [whisperDraft, setWhisperDraft] = useState({});
  const [videoDraft, setVideoDraft] = useState({});

  const hydrateFromServer = (res) => {
    setData(res);
    setStockDraft({
      pexelsApiKey: '',
      pixabayApiKey: '',
      coverrApiKey: '',
      clearPexels: false,
      clearPixabay: false,
      clearCoverr: false,
      useMptFallback: res.stockProviders?.useMptFallback !== false,
    });
    setElDefaultKey('');
    setElClearDefault(false);
    setElDefaultVoice(res.elevenlabs?.defaultVoice || 'alistair');
    setElAccounts(
      (res.elevenlabs?.accounts || []).map((a) => ({
        name: a.name,
        masked: a.masked,
        hasKey: a.hasKey,
        newKey: '',
      }))
    );
    setElVoices(
      Object.entries(res.elevenlabs?.voices || {}).map(([key, v]) => ({
        key,
        voiceId: v.voiceId || '',
        modelId: v.modelId || 'eleven_multilingual_v2',
        stability: Number(v.stability ?? 0.5),
        similarity_boost: Number(v.similarity_boost ?? 0.75),
        style: Number(v.style ?? 0),
      }))
    );
    setYtOAuthPaste('');

    const chList = Array.isArray(res.channels) ? res.channels : [];
    setChannelsDraft(chList);
    setSelectedChId((prev) => {
      if (prev && chList.some((c) => c.id === prev)) return prev;
      if (initialChannel && chList.some((c) => c.id === initialChannel)) return initialChannel;
      return chList[0]?.id || '';
    });

    setWorkspaceName(res.workspaceName || 'PRO VIDEO STUDIO');
    setPathsDraft({ ...(res.engine?.paths || {}) });
    setWhisperDraft({ ...(res.engine?.whisper || {}) });
    setVideoDraft({ ...(res.engine?.video || {}) });
  };

  const loadSettings = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.getSettings();
      hydrateFromServer(res);
    } catch (err) {
      setLoadError(err.message || 'Gagal memuat Settings');
      notify?.(`Gagal memuat Settings: ${err.message}`, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCh = useMemo(
    () => channelsDraft.find((c) => c.id === selectedChId) || channelsDraft[0] || null,
    [channelsDraft, selectedChId]
  );

  const fontList = config?.fonts?.length
    ? config.fonts
    : [{ id: 'Be Vietnam Pro Bold', label: 'Be Vietnam Pro Bold (Signature)' }];

  const bgmOptions = useMemo(() => {
    const out = [];
    const seen = new Set();
    const pushUnique = (label, p) => {
      if (!p || seen.has(p)) return;
      seen.add(p);
      out.push({ label, path: p });
    };
    if (selectedCh?.id && Array.isArray(config?.channelAudios?.[selectedCh.id])) {
      for (const a of config.channelAudios[selectedCh.id]) {
        pushUnique(`[${selectedCh.id}] ${a.name}`, a.path);
      }
    }
    for (const a of config?.sharedAudios || []) pushUnique(`[output] ${a.name}`, a.path);
    for (const s of config?.mptSongs || []) pushUnique(`[MPT] ${s.name}`, s.path);
    return out;
  }, [config, selectedCh?.id]);

  const elAccountNames = useMemo(
    () => elAccounts.map((a) => a.name).filter(Boolean),
    [elAccounts]
  );

  const updateSelectedChannel = (updater) => {
    if (!selectedCh) return;
    setChannelsDraft((prev) =>
      prev.map((ch) => (ch.id === selectedCh.id ? updater(ch) : ch))
    );
  };

  const updateSelectedPref = (patch) => {
    updateSelectedChannel((ch) => {
      const nextPrefs = { ...(ch.preferences || {}), ...patch };
      if (patch.capScope !== undefined) {
        nextPrefs.capBrollOnly = patch.capScope === 'broll';
      }
      return { ...ch, preferences: nextPrefs };
    });
  };

  // --- Save Handlers ---
  const handleSaveApiKeys = async () => {
    setSaving(true);
    try {
      const stock = { useMptFallback: stockDraft.useMptFallback };
      if (stockDraft.clearPexels) stock.pexelsApiKey = '';
      else if (stockDraft.pexelsApiKey.trim()) stock.pexelsApiKey = stockDraft.pexelsApiKey.trim();

      if (stockDraft.clearPixabay) stock.pixabayApiKey = '';
      else if (stockDraft.pixabayApiKey.trim()) stock.pixabayApiKey = stockDraft.pixabayApiKey.trim();

      if (stockDraft.clearCoverr) stock.coverrApiKey = '';
      else if (stockDraft.coverrApiKey.trim()) stock.coverrApiKey = stockDraft.coverrApiKey.trim();

      const voicesObj = {};
      for (const v of elVoices) {
        if (!v.key.trim()) continue;
        voicesObj[v.key.trim()] = {
          voiceId: v.voiceId.trim(),
          modelId: v.modelId.trim() || 'eleven_multilingual_v2',
          stability: Number(v.stability ?? 0.5),
          similarity_boost: Number(v.similarity_boost ?? 0.75),
          style: Number(v.style ?? 0),
        };
      }

      const elevenlabs = {
        defaultVoice: elDefaultVoice,
        accounts: elAccounts.map((a) => ({
          name: a.name,
          ...(a.newKey.trim() ? { apiKey: a.newKey.trim() } : {}),
        })),
        voices: voicesObj,
      };
      if (elClearDefault) elevenlabs.apiKey = '';
      else if (elDefaultKey.trim()) elevenlabs.apiKey = elDefaultKey.trim();

      const payload = { stock, elevenlabs };
      if (ytOAuthPaste.trim()) {
        payload.youtubeOAuthJson = ytOAuthPaste.trim();
      }

      const res = await api.saveApiKeysSettings(payload);
      hydrateFromServer(res);
      await onSettingsChanged?.();
      notify?.('API Keys & integrasi berhasil disimpan ke file lokal (gitignored)!');
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleTestKey = async (provider, accountName = '') => {
    const keyId = accountName ? `${provider}:${accountName}` : provider;
    setTestingKey(keyId);
    try {
      const res = await api.testApiKey(provider, accountName);
      setTestResults((prev) => ({ ...prev, [keyId]: { ok: true, msg: res.message } }));
      notify?.(res.message);
    } catch (err) {
      setTestResults((prev) => ({ ...prev, [keyId]: { ok: false, msg: err.message } }));
      notify?.(err.message, 'err');
    } finally {
      setTestingKey('');
    }
  };

  const handleAddElAccount = () => {
    const clean = sanitizeId(newAccName);
    if (!clean) return notify?.('Nama akun tidak valid (gunakan huruf/angka, mis. el3)', 'err');
    if (elAccounts.some((a) => a.name === clean)) {
      return notify?.(`Akun "${clean}" sudah ada.`, 'err');
    }
    if (!newAccKey.trim()) {
      return notify?.('Masukkan API key ElevenLabs untuk akun baru.', 'err');
    }
    setElAccounts((prev) => [
      ...prev,
      { name: clean, masked: 'Baru (belum disimpan)', hasKey: true, newKey: newAccKey.trim() },
    ]);
    setNewAccName('');
    setNewAccKey('');
  };

  const handleAddElVoice = () => {
    const clean = sanitizeId(newVoiceName);
    if (!clean || !newVoiceId.trim()) {
      return notify?.('Isi nama profil dan Voice ID ElevenLabs.', 'err');
    }
    if (elVoices.some((v) => v.key === clean)) {
      return notify?.(`Profil voice "${clean}" sudah ada.`, 'err');
    }
    setElVoices((prev) => [
      ...prev,
      {
        key: clean,
        voiceId: newVoiceId.trim(),
        modelId: 'eleven_multilingual_v2',
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0,
      },
    ]);
    setNewVoiceName('');
    setNewVoiceId('');
  };

  const handleAddChannel = (e) => {
    e.preventDefault();
    const label = newChLabel.trim();
    const id = sanitizeId(newChId || label);
    if (!label || !id) return notify?.('Nama & ID channel wajib diisi.', 'err');
    if (channelsDraft.some((c) => c.id === id)) {
      return notify?.(`Channel dengan ID "${id}" sudah ada.`, 'err');
    }
    const bp = data?.blueprints?.[newChBlueprint] || {};
    const newCh = {
      id,
      builtIn: false,
      blueprint: newChBlueprint,
      label,
      tagline: newChNiche.trim() || 'Channel Custom',
      niche: newChNiche.trim(),
      audience: '',
      language: newChBlueprint === 'longform-doc' ? 'en' : 'id',
      format: bp.format || 'SHORTS 9:16',
      duration: bp.duration || '18–24 dtk',
      platforms: newChBlueprint === 'shorts-html' ? 'FB Reels • TikTok' : 'YouTube Shorts',
      desc: `Channel berbasis blueprint ${bp.label || newChBlueprint}.`,
      icon: newChBlueprint === 'shorts-html' ? 'terminal' : newChBlueprint === 'longform-doc' ? 'landmark' : 'sparkles',
      accent: 'violet',
      analyticsMode: bp.analyticsMode || 'youtube',
      schedule: {
        defaultTime: '19:00 WIB',
        platforms: newChBlueprint === 'longform-doc' ? 'YouTube 16:9' : 'YouTube Shorts / Reels',
        slotHint: '',
      },
      workflow: JSON.parse(JSON.stringify(bp.defaultWorkflow || { subtitle: '', steps: [] })),
      preferences: JSON.parse(JSON.stringify(bp.defaultPreferences || {})),
    };
    setChannelsDraft((prev) => [...prev, newCh]);
    setSelectedChId(id);
    setShowAddChannel(false);
    setNewChLabel('');
    setNewChId('');
    setNewChNiche('');
    notify?.(`Channel "${label}" ditambahkan ke draft — klik Simpan Perubahan untuk mengaktifkan.`);
  };

  const handleDeleteCustomChannel = (chId) => {
    const target = channelsDraft.find((c) => c.id === chId);
    if (!target) return;
    if (channelsDraft.length <= 1) {
      return notify?.('Minimal harus menyisakan 1 channel aktif.', 'err');
    }
    if (!window.confirm(`Hapus channel "${target.label}" dari daftar Studio?\n(Folder episode di channels/${chId}/ di harddisk TIDAK dihapus.)`)) {
      return;
    }
    const next = channelsDraft.filter((c) => c.id !== chId);
    setChannelsDraft(next);
    setSelectedChId(next[0]?.id || '');
  };

  const handleSaveChannels = async () => {
    setSaving(true);
    try {
      const res = await api.saveChannelsSettings(channelsDraft, true);
      hydrateFromServer(res);
      await onSettingsChanged?.();
      notify?.('Konfigurasi Channel, Niche & Preferensi Produksi tersimpan dan aktif!');
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEngine = async () => {
    setSaving(true);
    try {
      const res = await api.saveEngineSettings({
        workspaceName,
        paths: pathsDraft,
        whisper: whisperDraft,
        video: {
          ...videoDraft,
          width: Number(videoDraft.width || 1080),
          height: Number(videoDraft.height || 1920),
          fps: Number(videoDraft.fps || 30),
          crf: Number(videoDraft.crf || 17),
        },
      });
      hydrateFromServer(res);
      await onSettingsChanged?.();
      notify?.('Pengaturan Engine & Path lokal berhasil disimpan!');
    } catch (err) {
      notify?.(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleExportTemplate = async () => {
    try {
      const tpl = await api.exportSettingsTemplate();
      const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pss-niche-template-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify?.('Template Niche berhasil diekspor (100% tanpa API key — aman dikirim ke teman!).');
    } catch (err) {
      notify?.(err.message, 'err');
    }
  };

  const handleImportTemplateFile = async (file) => {
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      const res = await api.importSettingsTemplate(parsed, 'merge');
      hydrateFromServer(res);
      await onSettingsChanged?.();
      notify?.('Template Niche berhasil diimpor & digabung ke daftar channel!');
    } catch (err) {
      notify?.(`Gagal impor template: ${err.message}`, 'err');
    }
  };

  const handleYtOAuthFile = async (file) => {
    if (!file) return;
    try {
      const txt = await file.text();
      JSON.parse(txt); // quick syntax check
      setYtOAuthPaste(txt);
      notify?.(`File "${file.name}" dimuat — klik Simpan API Keys untuk mengaktifkan.`);
    } catch {
      notify?.('File bukan JSON yang valid.', 'err');
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#060a12] text-slate-100">
      {/* Top Bar */}
      <header className="h-13 px-5 flex items-center justify-between border-b border-slate-800/90 bg-[#0a0f1c] shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-slate-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
            Kembali
          </button>
          <div className="h-5 w-px bg-slate-800" />
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-linear-to-br from-sky-500 to-violet-500 flex items-center justify-center shadow">
              <SlidersHorizontal className="w-3.5 h-3.5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-white leading-none">Pengaturan Studio Terpusat</h1>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Semua API key, channel/niche, preferensi Hook/Caption/CTA, & path lokal — aman di .gitignore
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            Lokal & Git-Safe
          </span>
          <button
            type="button"
            onClick={loadSettings}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      {/* Body: Sidebar + Content */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Navigation */}
        <aside className="w-64 shrink-0 border-r border-slate-800/90 bg-[#090e1a] p-3 flex flex-col justify-between">
          <nav className="space-y-1.5">
            {NAV_TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition cursor-pointer flex items-start gap-2.5 ${active
                      ? 'bg-sky-500/15 border-sky-400/50 text-white shadow-sm'
                      : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                    }`}
                >
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-sky-400' : 'text-slate-500'}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-tight">{t.label}</div>
                    <div className="text-[10px] text-slate-500 leading-snug mt-0.5">{t.desc}</div>
                  </div>
                </button>
              );
            })}
          </nav>

          <div className="rounded-xl bg-[#0d1424] border border-slate-800/90 p-3 space-y-1.5 text-[11px] text-slate-400">
            <div className="font-bold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Siap Dipakai Teman
            </div>
            <p className="leading-relaxed text-[10px]">
              API key tersimpan di <code className="text-sky-300">.env</code> &amp; <code className="text-sky-300">elevenlabs-key.local.json</code>. Niche &amp; preferensi di <code className="text-sky-300">.studio-data/</code> — tidak pernah bentrok saat <code className="text-emerald-300">git pull</code>.
            </p>
          </div>
        </aside>

        {/* Right Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-6">
          {loading && !data ? (
            <div className="flex items-center justify-center h-64 text-sm text-slate-400 gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-sky-400" />
              Memuat pengaturan studio...
            </div>
          ) : loadError && !data ? (
            <div className="max-w-xl mx-auto mt-10 rounded-2xl bg-rose-950/40 border border-rose-500/40 p-6 space-y-3 text-center">
              <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
              <div className="text-base font-extrabold text-white">Gagal Memuat Settings ({loadError})</div>
              <p className="text-xs text-rose-200/90 leading-relaxed">
                Kemungkinan server Studio yang berjalan di port 4321 masih versi lama. Tutup jendela terminal <b>PSS-start.bat</b> yang lama, jalankan ulang <b>PSS-start.bat</b>, lalu klik tombol coba lagi.
              </p>
              <button
                type="button"
                onClick={loadSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Coba Muat Ulang
              </button>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-6 pb-16">
              {/* ============================================================ */}
              {/* TAB 1: API KEYS & INTEGRASI                                  */}
              {/* ============================================================ */}
              {activeTab === 'keys' && (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-extrabold text-white">API Keys &amp; Integrasi</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Atur kunci Stock Video, ElevenLabs multi-account &amp; voice profile, serta YouTube OAuth tanpa edit file manual.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveApiKeys}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold shadow transition cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? 'Menyimpan...' : 'Simpan API Keys'}
                    </button>
                  </div>

                  {/* 1A. Stock Video Providers */}
                  <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-extrabold text-white">Stock Video Providers (.env)</h3>
                        <p className="text-[11px] text-slate-400">
                          Digunakan oleh Stock Picker &amp; kurasi klip otomatis. Wikimedia &amp; Internet Archive selalu gratis tanpa key.
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-300 bg-[#080d18] border border-slate-800 px-3 py-1.5 rounded-lg cursor-pointer">
                        <input
                          type="checkbox"
                          checked={stockDraft.useMptFallback}
                          onChange={(e) => setStockDraft((s) => ({ ...s, useMptFallback: e.target.checked }))}
                          className="accent-sky-400"
                        />
                        <span>Fallback ke MPT config.toml</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {[
                        {
                          id: 'pexels',
                          label: 'Pexels API Key',
                          envKey: 'PEXELS_API_KEY',
                          draftKey: 'pexelsApiKey',
                          clearKey: 'clearPexels',
                          info: data?.stockProviders?.pexels,
                        },
                        {
                          id: 'pixabay',
                          label: 'Pixabay API Key',
                          envKey: 'PIXABAY_API_KEY',
                          draftKey: 'pixabayApiKey',
                          clearKey: 'clearPixabay',
                          info: data?.stockProviders?.pixabay,
                        },
                        {
                          id: 'coverr',
                          label: 'Coverr API Key',
                          envKey: 'COVERR_API_KEY',
                          draftKey: 'coverrApiKey',
                          clearKey: 'clearCoverr',
                          info: data?.stockProviders?.coverr,
                        },
                      ].map((p) => {
                        const revealed = Boolean(revealMap[p.id]);
                        const testRes = testResults[p.id];
                        return (
                          <div
                            key={p.id}
                            className="rounded-xl bg-[#080c16] border border-slate-800/90 p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-white">{p.label}</span>
                                <code className="text-[10px] text-slate-500">{p.envKey}</code>
                                {p.info?.effectiveConfigured ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                                    {p.info.source === 'env'
                                      ? `Aktif (.env: ${p.info.masked})`
                                      : 'Aktif (via Fallback MPT)'}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                                    Belum diatur
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                {p.info?.hasDirectKey && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStockDraft((s) => ({
                                        ...s,
                                        [p.clearKey]: !s[p.clearKey],
                                        [p.draftKey]: '',
                                      }))
                                    }
                                    className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer ${stockDraft[p.clearKey]
                                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-rose-300'
                                      }`}
                                  >
                                    {stockDraft[p.clearKey] ? 'Akan Dihapus' : 'Hapus Key'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleTestKey(p.id)}
                                  disabled={testingKey === p.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-sky-300 border border-slate-700 cursor-pointer disabled:opacity-50"
                                >
                                  <FlaskConical className="w-3 h-3" />
                                  {testingKey === p.id ? 'Testing...' : 'Test'}
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <input
                                type={revealed ? 'text' : 'password'}
                                value={stockDraft[p.draftKey]}
                                disabled={stockDraft[p.clearKey]}
                                onChange={(e) =>
                                  setStockDraft((s) => ({ ...s, [p.draftKey]: e.target.value, [p.clearKey]: false }))
                                }
                                placeholder={
                                  p.info?.hasDirectKey
                                    ? 'Kosongkan untuk mempertahankan key saat ini, atau ketik key baru...'
                                    : `Tempel ${p.label} di sini...`
                                }
                                className="flex-1 rounded-lg bg-[#0d1424] border border-slate-700/80 px-3 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-400 disabled:opacity-40"
                              />
                              <button
                                type="button"
                                onClick={() => setRevealMap((m) => ({ ...m, [p.id]: !m[p.id] }))}
                                className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-400 cursor-pointer"
                                title={revealed ? 'Sembunyikan' : 'Tampilkan'}
                              >
                                {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>

                            {testRes && (
                              <div
                                className={`text-[11px] flex items-center gap-1.5 ${testRes.ok ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                              >
                                {testRes.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                                <span>{testRes.msg}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* 1B. ElevenLabs Multi-Account & Voices */}
                  <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                          <Mic className="w-4 h-4 text-amber-400" />
                          ElevenLabs API (elevenlabs-key.local.json)
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Mendukung multi-account (`el1`, `el2`, dst.) dan profil suara. Routing akun per channel diatur di tab <b>Hook, Caption &amp; CTA</b>.
                        </p>
                      </div>
                    </div>

                    {/* Default API Key */}
                    <div className="rounded-xl bg-[#080c16] border border-slate-800/90 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white">Default API Key (Fallback)</span>
                          {data?.elevenlabs?.hasDefaultApiKey ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                              Aktif ({data.elevenlabs.defaultApiKeyMasked})
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                              Belum diatur
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {data?.elevenlabs?.hasDefaultApiKey && (
                            <button
                              type="button"
                              onClick={() => {
                                setElClearDefault((v) => !v);
                                setElDefaultKey('');
                              }}
                              className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer ${elClearDefault
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                  : 'bg-slate-900 text-slate-400 border-slate-700'
                                }`}
                            >
                              {elClearDefault ? 'Akan Dihapus' : 'Hapus'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleTestKey('elevenlabs', 'default')}
                            disabled={testingKey === 'elevenlabs:default'}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 border border-slate-700 cursor-pointer"
                          >
                            <FlaskConical className="w-3 h-3" />
                            {testingKey === 'elevenlabs:default' ? 'Cek...' : 'Cek Kuota'}
                          </button>
                        </div>
                      </div>
                      <input
                        type={revealMap.elDefault ? 'text' : 'password'}
                        value={elDefaultKey}
                        disabled={elClearDefault}
                        onChange={(e) => setElDefaultKey(e.target.value)}
                        placeholder="Kosongkan jika tetap, atau tempel sk_... baru"
                        className="w-full rounded-lg bg-[#0d1424] border border-slate-700/80 px-3 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-400"
                      />
                      {testResults['elevenlabs:default'] && (
                        <div className={`text-[11px] ${testResults['elevenlabs:default'].ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {testResults['elevenlabs:default'].msg}
                        </div>
                      )}
                    </div>

                    {/* Multi-Accounts */}
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-300">Multi-Account ElevenLabs</div>
                      {elAccounts.map((acc, idx) => {
                        const tKey = `elevenlabs:${acc.name}`;
                        return (
                          <div key={acc.name} className="rounded-xl bg-[#080c16] border border-slate-800/90 p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35 font-mono-num text-[11px] font-bold">
                                  {acc.name}
                                </span>
                                <span className="text-[11px] text-slate-400">{acc.masked}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleTestKey('elevenlabs', acc.name)}
                                  disabled={testingKey === tKey}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 border border-slate-700 cursor-pointer"
                                >
                                  <FlaskConical className="w-3 h-3" />
                                  {testingKey === tKey ? 'Cek...' : 'Cek Kuota'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setElAccounts((prev) => prev.filter((_, i) => i !== idx))}
                                  className="p-1 rounded-md bg-slate-900 hover:bg-rose-500/20 text-slate-500 hover:text-rose-300 border border-slate-800 cursor-pointer"
                                  title="Hapus akun ini"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <input
                              type="password"
                              value={acc.newKey}
                              onChange={(e) =>
                                setElAccounts((prev) =>
                                  prev.map((a, i) => (i === idx ? { ...a, newKey: e.target.value } : a))
                                )
                              }
                              placeholder="Kosongkan jika tetap, atau ketik API key baru untuk mengganti..."
                              className="w-full rounded-lg bg-[#0d1424] border border-slate-700/80 px-3 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-400"
                            />
                            {testResults[tKey] && (
                              <div className={`text-[11px] ${testResults[tKey].ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                                {testResults[tKey].msg}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Add new account */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={newAccName}
                          onChange={(e) => setNewAccName(e.target.value)}
                          placeholder="Nama akun (mis. el3)"
                          className="w-40 rounded-lg bg-[#080c16] border border-slate-700/80 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-600"
                        />
                        <input
                          type="password"
                          value={newAccKey}
                          onChange={(e) => setNewAccKey(e.target.value)}
                          placeholder="sk_... API key ElevenLabs"
                          className="flex-1 min-w-52 rounded-lg bg-[#080c16] border border-slate-700/80 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={handleAddElAccount}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Tambah Akun
                        </button>
                      </div>
                    </div>

                    {/* Voice Profiles */}
                    <div className="space-y-2 pt-2 border-t border-slate-800/80">
                      <div className="text-xs font-bold text-slate-300">Profil Suara (Voice Profiles)</div>
                      <div className="space-y-2">
                        {elVoices.map((v, idx) => (
                          <div key={v.key} className="rounded-xl bg-[#080c16] border border-slate-800/90 p-3 grid grid-cols-12 gap-2 items-end">
                            <div className="col-span-12 sm:col-span-3">
                              <div className="text-[10px] text-slate-500 mb-1">Nama Profil</div>
                              <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-bold text-amber-300 font-mono-num">
                                {v.key}
                              </div>
                            </div>
                            <label className="col-span-12 sm:col-span-4">
                              <div className="text-[10px] text-slate-500 mb-1">Voice ID</div>
                              <input
                                type="text"
                                value={v.voiceId}
                                onChange={(e) =>
                                  setElVoices((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, voiceId: e.target.value } : item))
                                  )
                                }
                                className="w-full rounded-lg bg-[#0d1424] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-white"
                              />
                            </label>
                            <label className="col-span-10 sm:col-span-4">
                              <div className="text-[10px] text-slate-500 mb-1">Model ID</div>
                              <input
                                type="text"
                                value={v.modelId}
                                onChange={(e) =>
                                  setElVoices((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, modelId: e.target.value } : item))
                                  )
                                }
                                className="w-full rounded-lg bg-[#0d1424] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-white"
                              />
                            </label>
                            <div className="col-span-2 sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => setElVoices((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-500 hover:text-rose-300 border border-slate-800 cursor-pointer"
                                title="Hapus profil suara"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={newVoiceName}
                          onChange={(e) => setNewVoiceName(e.target.value)}
                          placeholder="Nama profil (mis. narator-id)"
                          className="w-44 rounded-lg bg-[#080c16] border border-slate-700/80 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-600"
                        />
                        <input
                          type="text"
                          value={newVoiceId}
                          onChange={(e) => setNewVoiceId(e.target.value)}
                          placeholder="ElevenLabs Voice ID"
                          className="flex-1 min-w-52 rounded-lg bg-[#080c16] border border-slate-700/80 px-2.5 py-1.5 text-xs font-mono-num text-white placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={handleAddElVoice}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Tambah Voice
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* 1C. YouTube OAuth Client */}
                  <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h3 className="text-sm font-extrabold text-white">YouTube OAuth Client JSON</h3>
                        <p className="text-[11px] text-slate-400">
                          Untuk Analytics YouTube &amp; Draft Uploader. Disimpan di <code className="text-sky-300">.studio-data/youtube-oauth-client.json</code>.
                        </p>
                      </div>
                      {data?.youtubeOAuth?.configured ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                          Terpasang ({data.youtubeOAuth.clientIdMasked})
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                          Belum Terpasang
                        </span>
                      )}
                    </div>

                    {data?.youtubeOAuth?.configured && (
                      <div className="text-[11px] text-slate-400 font-mono-num">
                        Redirect URI: <span className="text-slate-200">{data.youtubeOAuth.redirectUri}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        ref={ytFileRef}
                        type="file"
                        accept=".json,application/json"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) handleYtOAuthFile(e.target.files[0]);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => ytFileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-sky-300 border border-slate-700 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" /> Upload client_secret.json
                      </button>
                      <span className="text-[11px] text-slate-500">atau paste JSON langsung di bawah:</span>
                    </div>

                    <textarea
                      rows={3}
                      value={ytOAuthPaste}
                      onChange={(e) => setYtOAuthPaste(e.target.value)}
                      placeholder='{"web":{"client_id":"...","client_secret":"...","redirect_uris":["http://localhost:4321/api/youtube/oauth/callback"]}}'
                      className="w-full rounded-xl bg-[#080c16] border border-slate-700/80 px-3 py-2 text-[11px] font-mono-num text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                    />
                  </section>
                </>
              )}

              {/* ============================================================ */}
              {/* TAB 2: CHANNEL & NICHE                                       */}
              {/* ============================================================ */}
              {activeTab === 'channels' && (
                <>
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <h2 className="text-lg font-extrabold text-white">Manajemen Channel &amp; Niche</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Ubah identitas channel atau tambah niche baru tanpa edit kode — lengkap dengan Export/Import template untuk teman.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        ref={importTemplateRef}
                        type="file"
                        accept=".json,application/json"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) handleImportTemplateFile(e.target.files[0]);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleExportTemplate}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111827] hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer"
                        title="Ekspor profil channel, niche & preferensi (tanpa API key) agar bisa diimpor teman"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-400" />
                        Export Template
                      </button>
                      <button
                        type="button"
                        onClick={() => importTemplateRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111827] hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-sky-400" />
                        Import Template
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveChannels}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold shadow transition cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        {saving ? 'Menyimpan...' : 'Simpan Channel'}
                      </button>
                    </div>
                  </div>

                  {/* Channel Selector Pills + Add New */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {channelsDraft.map((ch) => {
                      const dec = decorateChannel(ch);
                      const Icon = dec.iconComponent;
                      const active = selectedCh?.id === ch.id;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => setSelectedChId(ch.id)}
                          className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${active
                              ? `${dec.badgeClass} ring-1 ring-white/20`
                              : 'bg-[#0c1220] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                            }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{ch.label}</span>
                          <span className="text-[10px] opacity-70 font-mono-num">({ch.id})</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setShowAddChannel((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-sky-500/50 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Channel / Niche
                    </button>
                  </div>

                  {/* Add Channel Form */}
                  {showAddChannel && (
                    <form
                      onSubmit={handleAddChannel}
                      className="rounded-2xl bg-[#0e1628] border border-sky-500/40 p-4 space-y-3"
                    >
                      <div className="text-xs font-extrabold text-sky-300">Buat Channel / Niche Baru</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Nama Channel</span>
                          <input
                            type="text"
                            value={newChLabel}
                            onChange={(e) => {
                              setNewChLabel(e.target.value);
                              if (!newChId) setNewChId(sanitizeId(e.target.value));
                            }}
                            placeholder="mis. Sejarah Singkat / Finansial Gen-Z"
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            required
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">ID Folder (channels/&lt;id&gt;/)</span>
                          <input
                            type="text"
                            value={newChId}
                            onChange={(e) => setNewChId(sanitizeId(e.target.value))}
                            placeholder="mis. sejarah-singkat"
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs font-mono-num text-sky-300"
                            required
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Blueprint Mesin Produksi</span>
                          <select
                            value={newChBlueprint}
                            onChange={(e) => setNewChBlueprint(e.target.value)}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                          >
                            {Object.values(data?.blueprints || {}).map((bp) => (
                              <option key={bp.id} value={bp.id}>
                                {bp.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Fokus Niche (Singkat)</span>
                          <input
                            type="text"
                            value={newChNiche}
                            onChange={(e) => setNewChNiche(e.target.value)}
                            placeholder="mis. Fakta sejarah dunia & perang kuno"
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddChannel(false)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-bold text-slate-300 cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          Tambahkan ke Daftar
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Selected Channel Editor */}
                  {selectedCh && (
                    <div className="space-y-4">
                      <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-extrabold text-white">
                              Identitas &amp; Niche — {selectedCh.label}
                            </h3>
                            <p className="text-[11px] text-slate-400 font-mono-num">
                              Folder: channels/{selectedCh.id}/
                            </p>
                          </div>
                          {!selectedCh.builtIn && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomChannel(selectedCh.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 text-[11px] font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Hapus Channel
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="space-y-1">
                            <span className="text-[11px] text-slate-400">Nama Tampilan Channel</span>
                            <input
                              type="text"
                              value={selectedCh.label}
                              onChange={(e) => updateSelectedChannel((c) => ({ ...c, label: e.target.value }))}
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] text-slate-400">Tagline</span>
                            <input
                              type="text"
                              value={selectedCh.tagline}
                              onChange={(e) => updateSelectedChannel((c) => ({ ...c, tagline: e.target.value }))}
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                          <label className="space-y-1 sm:col-span-2">
                            <span className="text-[11px] text-slate-400">Niche &amp; Pilar Topik</span>
                            <input
                              type="text"
                              value={selectedCh.niche || ''}
                              onChange={(e) => updateSelectedChannel((c) => ({ ...c, niche: e.target.value }))}
                              placeholder="mis. Psikologi perilaku harian, tips Excel admin kantor, sejarah finansial..."
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                          <label className="space-y-1 sm:col-span-2">
                            <span className="text-[11px] text-slate-400">Target Audiens &amp; Gaya Bahasa</span>
                            <input
                              type="text"
                              value={selectedCh.audience || ''}
                              onChange={(e) => updateSelectedChannel((c) => ({ ...c, audience: e.target.value }))}
                              placeholder="mis. Indonesia 18–35 tahun, lugas, penasaran, tanpa intro basa-basi"
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                          <label className="space-y-1 sm:col-span-2">
                            <span className="text-[11px] text-slate-400">Deskripsi Kartu Launcher</span>
                            <textarea
                              rows={2}
                              value={selectedCh.desc || ''}
                              onChange={(e) => updateSelectedChannel((c) => ({ ...c, desc: e.target.value }))}
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white resize-none"
                            />
                          </label>

                          <label className="space-y-1">
                            <span className="text-[11px] text-slate-400">Blueprint Mesin</span>
                            <select
                              value={selectedCh.blueprint}
                              onChange={(e) => {
                                const bpId = e.target.value;
                                const bp = data?.blueprints?.[bpId];
                                updateSelectedChannel((c) => ({
                                  ...c,
                                  blueprint: bpId,
                                  format: bp?.format || c.format,
                                }));
                              }}
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            >
                              {Object.values(data?.blueprints || {}).map((bp) => (
                                <option key={bp.id} value={bp.id}>
                                  {bp.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <div className="grid grid-cols-2 gap-2">
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-400">Bahasa Utama</span>
                              <select
                                value={selectedCh.language || 'id'}
                                onChange={(e) => updateSelectedChannel((c) => ({ ...c, language: e.target.value }))}
                                className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                              >
                                <option value="id">Indonesia (id)</option>
                                <option value="en">English (en)</option>
                              </select>
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-400">Mode Analytics</span>
                              <select
                                value={selectedCh.analyticsMode || 'youtube'}
                                onChange={(e) => updateSelectedChannel((c) => ({ ...c, analyticsMode: e.target.value }))}
                                className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                              >
                                <option value="youtube">YouTube API</option>
                                <option value="csv">CSV Meta / TikTok</option>
                              </select>
                            </label>
                          </div>

                          <label className="space-y-1">
                            <span className="text-[11px] text-slate-400">Durasi Target</span>
                            <input
                              type="text"
                              value={selectedCh.duration || ''}
                              onChange={(e) => updateSelectedChannel((c) => ({ ...c, duration: e.target.value }))}
                              placeholder="mis. 18–24 dtk"
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] text-slate-400">Platform</span>
                            <input
                              type="text"
                              value={selectedCh.platforms || ''}
                              onChange={(e) => updateSelectedChannel((c) => ({ ...c, platforms: e.target.value }))}
                              placeholder="mis. YouTube Shorts • FB Reels"
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                        </div>

                        {/* Theme Accent & Icon Picker */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80">
                          <div className="space-y-1.5">
                            <div className="text-[11px] text-slate-400">Warna Tema Kartu</div>
                            <div className="flex flex-wrap gap-1.5">
                              {Object.entries(CHANNEL_ACCENT_MAP).map(([id, def]) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => updateSelectedChannel((c) => ({ ...c, accent: id }))}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${selectedCh.accent === id
                                      ? 'bg-slate-800 border-white/40 text-white'
                                      : 'bg-[#080c16] border-slate-800 text-slate-400'
                                    }`}
                                >
                                  <span className={`w-2.5 h-2.5 rounded-full ${def.swatch}`} />
                                  {def.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="text-[11px] text-slate-400">Ikon Channel</div>
                            <div className="flex flex-wrap gap-1.5">
                              {Object.entries(CHANNEL_ICON_MAP).map(([id, def]) => {
                                const Ic = def.Icon;
                                return (
                                  <button
                                    key={id}
                                    type="button"
                                    onClick={() => updateSelectedChannel((c) => ({ ...c, icon: id }))}
                                    title={def.label}
                                    className={`p-2 rounded-lg border cursor-pointer ${selectedCh.icon === id
                                        ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                                        : 'bg-[#080c16] border-slate-800 text-slate-400 hover:text-slate-200'
                                      }`}
                                  >
                                    <Ic className="w-3.5 h-3.5" />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </section>

                      {/* Schedule Defaults */}
                      <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-3">
                        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                          <CalendarClock className="w-4 h-4 text-sky-400" />
                          Jadwal Publish Default (Publish Pack)
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <label className="space-y-1">
                            <span className="text-[11px] text-slate-400">Jam Tayang Default</span>
                            <input
                              type="text"
                              value={selectedCh.schedule?.defaultTime || ''}
                              onChange={(e) =>
                                updateSelectedChannel((c) => ({
                                  ...c,
                                  schedule: { ...(c.schedule || {}), defaultTime: e.target.value },
                                }))
                              }
                              placeholder="mis. 19:00 WIB"
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                          <label className="space-y-1 sm:col-span-2">
                            <span className="text-[11px] text-slate-400">Platform Publish Detail</span>
                            <input
                              type="text"
                              value={selectedCh.schedule?.platforms || ''}
                              onChange={(e) =>
                                updateSelectedChannel((c) => ({
                                  ...c,
                                  schedule: { ...(c.schedule || {}), platforms: e.target.value },
                                }))
                              }
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                          <label className="space-y-1 sm:col-span-3">
                            <span className="text-[11px] text-slate-400">Catatan Slot Jadwal</span>
                            <input
                              type="text"
                              value={selectedCh.schedule?.slotHint || ''}
                              onChange={(e) =>
                                updateSelectedChannel((c) => ({
                                  ...c,
                                  schedule: { ...(c.schedule || {}), slotHint: e.target.value },
                                }))
                              }
                              placeholder="mis. Rutin jam 14:00 WIB tiap hari"
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                            />
                          </label>
                        </div>
                      </section>

                      {/* Workflow Checklist Editor */}
                      <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                            <ListChecks className="w-4 h-4 text-emerald-400" />
                            Panduan Workflow Checklist ({selectedCh.workflow?.steps?.length || 0} Langkah)
                          </h3>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedChannel((c) => ({
                                ...c,
                                workflow: {
                                  ...(c.workflow || {}),
                                  steps: [
                                    ...(c.workflow?.steps || []),
                                    { id: `step-${Date.now()}`, title: 'Langkah Baru', detail: '' },
                                  ],
                                },
                              }))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-emerald-300 border border-slate-700 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> Tambah Langkah
                          </button>
                        </div>
                        <input
                          type="text"
                          value={selectedCh.workflow?.subtitle || ''}
                          onChange={(e) =>
                            updateSelectedChannel((c) => ({
                              ...c,
                              workflow: { ...(c.workflow || {}), subtitle: e.target.value },
                            }))
                          }
                          placeholder="Subjudul alur produksi channel ini..."
                          className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-slate-200"
                        />
                        <div className="space-y-2">
                          {(selectedCh.workflow?.steps || []).map((st, idx) => (
                            <div key={st.id || idx} className="rounded-xl bg-[#080c16] border border-slate-800/90 p-2.5 flex items-start gap-2">
                              <span className="font-mono-num text-[11px] font-bold text-slate-500 mt-1.5 w-5 text-center">
                                {idx + 1}.
                              </span>
                              <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                                <input
                                  type="text"
                                  value={st.title}
                                  onChange={(e) =>
                                    updateSelectedChannel((c) => ({
                                      ...c,
                                      workflow: {
                                        ...c.workflow,
                                        steps: c.workflow.steps.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                                      },
                                    }))
                                  }
                                  placeholder="Judul langkah"
                                  className="sm:col-span-4 rounded-lg bg-[#0d1424] border border-slate-700 px-2.5 py-1 text-xs font-bold text-white"
                                />
                                <input
                                  type="text"
                                  value={st.detail}
                                  onChange={(e) =>
                                    updateSelectedChannel((c) => ({
                                      ...c,
                                      workflow: {
                                        ...c.workflow,
                                        steps: c.workflow.steps.map((x, i) => (i === idx ? { ...x, detail: e.target.value } : x)),
                                      },
                                    }))
                                  }
                                  placeholder="Penjelasan singkat langkah..."
                                  className="sm:col-span-8 rounded-lg bg-[#0d1424] border border-slate-700 px-2.5 py-1 text-xs text-slate-300"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedChannel((c) => ({
                                    ...c,
                                    workflow: {
                                      ...c.workflow,
                                      steps: c.workflow.steps.filter((_, i) => i !== idx),
                                    },
                                  }))
                                }
                                className="p-1.5 text-slate-500 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>
                  )}
                </>
              )}

              {/* ============================================================ */}
              {/* TAB 3: PREFERENSI HOOK, AUTO-CAPTION (HOOK/CTA), CTA & AUDIO */}
              {/* ============================================================ */}
              {activeTab === 'prefs' && selectedCh && (() => {
                const p = selectedCh.preferences || {};
                const capScope = resolveCapScope(p);
                const badgePresets = Array.isArray(p.hookBadgePresets) ? p.hookBadgePresets : [];
                return (
                  <>
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <h2 className="text-lg font-extrabold text-white">Preferensi Hook, Auto-Caption &amp; CTA</h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Nilai default ini otomatis diterapkan ke setiap episode baru dan tombol <b>Preset Terakhir</b> di Inspector.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveChannels}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold shadow transition cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        {saving ? 'Menyimpan...' : 'Simpan Preferensi'}
                      </button>
                    </div>

                    {/* Channel Switcher */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {channelsDraft.map((ch) => {
                        const dec = decorateChannel(ch);
                        const Icon = dec.iconComponent;
                        const active = selectedCh.id === ch.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setSelectedChId(ch.id)}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${active
                                ? `${dec.badgeClass} ring-1 ring-white/20`
                                : 'bg-[#0c1220] border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            {ch.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* 3A. Preferensi Hook */}
                    <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                          <Type className="w-4 h-4 text-sky-400" />
                          1. Preferensi Teks Hook Besar (Awal Video)
                        </h3>
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 bg-[#080c16] border border-slate-800 px-3 py-1 rounded-lg cursor-pointer">
                          <input
                            type="checkbox"
                            checked={p.hookEnabled !== false}
                            onChange={(e) => updateSelectedPref({ hookEnabled: e.target.checked })}
                            className="accent-sky-400"
                          />
                          <span>Default Terbuka di Inspector</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <div className="text-[11px] text-slate-400">Gaya Hook Default</div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {HOOK_STYLES.map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => updateSelectedPref({ hookStyle: st.id })}
                                className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer truncate ${(p.hookStyle || 'brush') === st.id
                                    ? 'bg-sky-500/20 text-sky-200 border-sky-400'
                                    : 'bg-[#080c16] text-slate-400 border-slate-800 hover:text-slate-200'
                                  }`}
                              >
                                {st.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-[11px] text-slate-400">Animasi Masuk Default</div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {HOOK_ANIMS.map((an) => (
                              <button
                                key={an.id}
                                type="button"
                                onClick={() => updateSelectedPref({ hookAnim: an.id })}
                                className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${(p.hookAnim || 'pop') === an.id
                                    ? 'bg-amber-400/20 text-amber-200 border-amber-400/60'
                                    : 'bg-[#080c16] text-slate-400 border-slate-800 hover:text-slate-200'
                                  }`}
                              >
                                {an.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <FontPicker
                            label="Font Hook Default"
                            value={p.hookFont || 'Be Vietnam Pro Bold'}
                            fonts={fontList}
                            sampleText="Contoh Hook"
                            sampleClassName="text-white"
                            onChange={(id) => updateSelectedPref({ hookFont: id })}
                          />
                        </div>
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>Ukuran Font</span>
                            <span className="font-mono-num text-sky-300">{p.hookSize ?? 66}px</span>
                          </div>
                          <input
                            type="range"
                            min="36"
                            max="96"
                            step="2"
                            value={p.hookSize ?? 66}
                            onChange={(e) => updateSelectedPref({ hookSize: Number(e.target.value) })}
                            className="w-full accent-sky-400"
                          />
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="space-y-1">
                            <span className="text-[11px] text-slate-400">Durasi (s)</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0.5"
                              max="8"
                              value={p.hookDur ?? 3.0}
                              onChange={(e) => updateSelectedPref({ hookDur: Number(e.target.value) })}
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2 py-1 text-xs font-mono-num text-sky-300"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] text-slate-400">Posisi Y</span>
                            <input
                              type="number"
                              step="5"
                              min="120"
                              max="500"
                              value={p.hookY ?? 250}
                              onChange={(e) => updateSelectedPref({ hookY: Number(e.target.value) })}
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2 py-1 text-xs font-mono-num text-sky-300"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Label Badge Default (Alert Badge / Glass Card)</span>
                          <input
                            type="text"
                            value={p.hookBadge || ''}
                            onChange={(e) => updateSelectedPref({ hookBadge: e.target.value })}
                            placeholder="mis. FAKTA OTAK / SOLO BUILDER"
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Placeholder Input Hook</span>
                          <input
                            type="text"
                            value={p.hookPlaceholder || ''}
                            onChange={(e) => updateSelectedPref({ hookPlaceholder: e.target.value })}
                            placeholder="mis. STOP REKAP MANUAL DI WA"
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                          />
                        </label>
                      </div>

                      {/* Custom Preset Badges */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-slate-400">Daftar Preset Badge Cepat (tampil di Inspector)</div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {badgePresets.map((b, idx) => (
                            <span
                              key={`${b}-${idx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200"
                            >
                              {b}
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedPref({
                                    hookBadgePresets: badgePresets.filter((_, i) => i !== idx),
                                  })
                                }
                                className="text-slate-500 hover:text-rose-300 cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="text"
                              value={newBadgeInput}
                              onChange={(e) => setNewBadgeInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  const v = newBadgeInput.trim().toUpperCase();
                                  if (v && !badgePresets.includes(v)) {
                                    updateSelectedPref({ hookBadgePresets: [...badgePresets, v] });
                                    setNewBadgeInput('');
                                  }
                                }
                              }}
                              placeholder="+ Tambah badge..."
                              className="w-36 rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1 text-[11px] text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const v = newBadgeInput.trim().toUpperCase();
                                if (v && !badgePresets.includes(v)) {
                                  updateSelectedPref({ hookBadgePresets: [...badgePresets, v] });
                                  setNewBadgeInput('');
                                }
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-sky-300 border border-slate-700 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* 3B. Preferensi Auto-Caption & Cakupan (Full / B-Roll / Hook / CTA / Hook+CTA) */}
                    <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                          <Subtitles className="w-4 h-4 text-yellow-400" />
                          2. Preferensi Auto-Caption &amp; Cakupan Hook / CTA
                        </h3>
                        <button
                          type="button"
                          onClick={() => updateSelectedPref({ capEnabled: p.capEnabled === false })}
                          className={`px-3 py-1 rounded-full text-xs font-extrabold border transition cursor-pointer ${p.capEnabled !== false
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                        >
                          Default: {p.capEnabled !== false ? 'ON' : 'OFF'}
                        </button>
                      </div>

                      {/* 5 Opsi Cakupan Auto-Caption */}
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold text-amber-300">
                          Cakupan Tampil Auto-Caption (5 Pilihan)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                          {CAP_SCOPE_OPTIONS.map((opt) => {
                            const active = capScope === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => updateSelectedPref({ capScope: opt.id })}
                                title={opt.desc}
                                className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${active
                                    ? 'bg-amber-500/15 border-amber-400 text-white ring-1 ring-amber-400/30'
                                    : 'bg-[#080c16] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                                  }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-extrabold">{opt.label}</span>
                                  {active && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                                </div>
                                <div className="text-[10px] text-slate-400 leading-snug mt-1">{opt.desc}</div>
                              </button>
                            );
                          })}
                        </div>

                        {['hook', 'cta', 'hook-cta'].includes(capScope) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            {['hook', 'hook-cta'].includes(capScope) && (
                              <label className="rounded-xl bg-[#080c16] border border-slate-800 p-3 space-y-1">
                                <div className="flex justify-between text-[11px] text-slate-300">
                                  <span>Durasi Jendela Hook (jika tanpa B-Roll awal)</span>
                                  <span className="font-mono-num text-amber-300 font-bold">
                                    {Number(p.capHookSec ?? 3.0).toFixed(1)}s
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min="1.0"
                                  max="8.0"
                                  step="0.5"
                                  value={p.capHookSec ?? 3.0}
                                  onChange={(e) => updateSelectedPref({ capHookSec: Number(e.target.value) })}
                                  className="w-full accent-amber-400"
                                />
                              </label>
                            )}
                            {['cta', 'hook-cta'].includes(capScope) && (
                              <label className="rounded-xl bg-[#080c16] border border-slate-800 p-3 space-y-1">
                                <div className="flex justify-between text-[11px] text-slate-300">
                                  <span>Durasi Jendela CTA Akhir (jika tanpa B-Roll akhir)</span>
                                  <span className="font-mono-num text-amber-300 font-bold">
                                    {Number(p.capCtaSec ?? 4.0).toFixed(1)}s
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min="1.5"
                                  max="10.0"
                                  step="0.5"
                                  value={p.capCtaSec ?? 4.0}
                                  onChange={(e) => updateSelectedPref({ capCtaSec: Number(e.target.value) })}
                                  className="w-full accent-amber-400"
                                />
                              </label>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div className="space-y-1.5">
                          <div className="text-[11px] text-slate-400">Mode Caption</div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {[
                              { id: 'single', label: '1 Kata Kuning' },
                              { id: 'group', label: '3 Kata Group' },
                            ].map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => updateSelectedPref({ capMode: m.id })}
                                className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${(p.capMode || 'single') === m.id
                                    ? 'bg-yellow-400/20 text-yellow-300 border-yellow-400/50'
                                    : 'bg-[#080c16] text-slate-400 border-slate-800'
                                  }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <FontPicker
                            label="Font Caption Default"
                            value={p.capFont || 'Be Vietnam Pro Bold'}
                            fonts={fontList}
                            sampleText="Contoh Caption"
                            sampleClassName="text-yellow-300"
                            onChange={(id) => updateSelectedPref({ capFont: id })}
                          />
                        </div>

                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Posisi Default</span>
                          <select
                            value={p.capPos || 'lower-mid'}
                            onChange={(e) => updateSelectedPref({ capPos: e.target.value })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          >
                            {CAP_POSITIONS.map((pos) => (
                              <option key={pos.id} value={pos.id}>
                                {pos.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>Ukuran</span>
                            <span className="font-mono-num text-yellow-300">{p.capSize ?? 78}px</span>
                          </div>
                          <input
                            type="range"
                            min="40"
                            max="116"
                            step="2"
                            value={p.capSize ?? 78}
                            onChange={(e) => updateSelectedPref({ capSize: Number(e.target.value) })}
                            className="w-full accent-yellow-400"
                          />
                        </label>
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>Opacity</span>
                            <span className="font-mono-num text-yellow-300">{p.capOpacity ?? 100}%</span>
                          </div>
                          <input
                            type="range"
                            min="25"
                            max="100"
                            step="5"
                            value={p.capOpacity ?? 100}
                            onChange={(e) => updateSelectedPref({ capOpacity: Number(e.target.value) })}
                            className="w-full accent-yellow-400"
                          />
                        </label>
                        <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#080c16] border border-slate-800 cursor-pointer">
                          <span className="text-[11px] font-semibold text-slate-300">Glow Kuning</span>
                          <input
                            type="checkbox"
                            checked={p.capGlow !== false}
                            onChange={(e) => updateSelectedPref({ capGlow: e.target.checked })}
                            className="accent-yellow-400"
                          />
                        </label>
                        <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#080c16] border border-slate-800 cursor-pointer">
                          <span className="text-[11px] font-semibold text-sky-200">Latar Pill Gelap</span>
                          <input
                            type="checkbox"
                            checked={Boolean(p.capBox)}
                            onChange={(e) => updateSelectedPref({ capBox: e.target.checked })}
                            className="accent-sky-400"
                          />
                        </label>
                      </div>
                    </section>

                    {/* 3C. Template CTA & Publish */}
                    <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-3">
                      <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                        <MessageSquareText className="w-4 h-4 text-violet-400" />
                        3. Preferensi CTA, Pinned Comment &amp; Hashtag Default
                      </h3>
                      <div className="grid grid-cols-1 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Teks CTA Penutup Default (Referensi Script/Closing)</span>
                          <input
                            type="text"
                            value={p.defaultCtaText || ''}
                            onChange={(e) => updateSelectedPref({ defaultCtaText: e.target.value })}
                            placeholder='mis. Simpan video ini atau komen "MAU" untuk file latihannya!'
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Template Pinned Comment Default</span>
                          <textarea
                            rows={2}
                            value={p.defaultPinnedComment || ''}
                            onChange={(e) => updateSelectedPref({ defaultPinnedComment: e.target.value })}
                            placeholder="mis. File latihan gratisnya bisa diunduh lewat link di bio..."
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white resize-none"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Hashtag Default Channel</span>
                          <input
                            type="text"
                            value={p.defaultHashtags || ''}
                            onChange={(e) => updateSelectedPref({ defaultHashtags: e.target.value })}
                            placeholder="#psikologi #faktaotak #shorts"
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-sky-300"
                          />
                        </label>
                      </div>
                    </section>

                    {/* 3D. BGM, Audio & Routing ElevenLabs */}
                    <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-4">
                      <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                        <Music2 className="w-4 h-4 text-emerald-400" />
                        4. BGM, Audio Mixing &amp; Routing Voice ElevenLabs
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-[11px] text-slate-400">File BGM Default</span>
                          <select
                            value={p.bgmPath || ''}
                            onChange={(e) => updateSelectedPref({ bgmPath: e.target.value })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="">-- Tidak ada BGM default --</option>
                            {p.bgmPath && !bgmOptions.some((b) => b.path === p.bgmPath) && (
                              <option value={p.bgmPath}>{p.bgmPath.split(/[\\/]/).pop()}</option>
                            )}
                            {bgmOptions.map((b) => (
                              <option key={b.path} value={b.path}>
                                {b.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>Volume BGM</span>
                            <span className="font-mono-num text-emerald-300">
                              {Math.round(Number(p.bgmVol ?? 0.2) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.02"
                            value={p.bgmVol ?? 0.2}
                            onChange={(e) => updateSelectedPref({ bgmVol: Number(e.target.value) })}
                            className="w-full accent-emerald-400"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Mulai BGM (dtk)</span>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={p.bgmStart ?? 0}
                            onChange={(e) => updateSelectedPref({ bgmStart: Number(e.target.value) })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-emerald-300"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Fade Out (dtk)</span>
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            max="8"
                            value={p.fadeOut ?? 2.0}
                            onChange={(e) => updateSelectedPref({ fadeOut: Number(e.target.value) })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-emerald-300"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Pad End (dtk)</span>
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            max="3"
                            value={p.padEnd ?? 0.4}
                            onChange={(e) => updateSelectedPref({ padEnd: Number(e.target.value) })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-emerald-300"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Crossfade B-Roll (dtk)</span>
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            max="1"
                            value={p.replaceFade ?? 0.15}
                            onChange={(e) => updateSelectedPref({ replaceFade: Number(e.target.value) })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-emerald-300"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {[
                          { key: 'bgmDuck', label: 'Auto-Ducking BGM' },
                          { key: 'loudnorm', label: 'Loudnorm -14 LUFS' },
                          { key: 'autoSfx', label: 'Auto-SFX Transisi' },
                        ].map((opt) => (
                          <label
                            key={opt.key}
                            className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#080c16] border border-slate-800 cursor-pointer"
                          >
                            <span className="text-[11px] font-semibold text-slate-300">{opt.label}</span>
                            <input
                              type="checkbox"
                              checked={p[opt.key] !== false}
                              onChange={(e) => updateSelectedPref({ [opt.key]: e.target.checked })}
                              className="accent-emerald-400"
                            />
                          </label>
                        ))}
                      </div>

                      {/* ElevenLabs per-channel routing */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-800/80">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Akun ElevenLabs Channel Ini</span>
                          <select
                            value={p.elAccount || ''}
                            onChange={(e) => updateSelectedPref({ elAccount: e.target.value })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="">Default API Key</option>
                            {elAccountNames.map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Profil Suara Default</span>
                          <select
                            value={p.elVoice || ''}
                            onChange={(e) => updateSelectedPref({ elVoice: e.target.value })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="">-- Pilih Voice --</option>
                            {elVoices.map((v) => (
                              <option key={v.key} value={v.key}>
                                {v.key} ({v.modelId})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Kecepatan VO Default (0.7–1.2)</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.7"
                            max="1.2"
                            value={p.elSpeed ?? 1.05}
                            onChange={(e) => updateSelectedPref({ elSpeed: Number(e.target.value) })}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-amber-300"
                          />
                        </label>
                      </div>
                    </section>
                  </>
                );
              })()}

              {/* ============================================================ */}
              {/* TAB 4: ENGINE, PATH LOKAL & KUALITAS                         */}
              {/* ============================================================ */}
              {activeTab === 'engine' && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-white">Engine, Path Lokal &amp; Kualitas</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Override lokal atas <code className="text-sky-300">config.json</code> (tersimpan di <code className="text-sky-300">.studio-data/studio-settings.json</code> agar repo Git tetap bersih).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveEngine}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold shadow transition cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? 'Menyimpan...' : 'Simpan Engine & Path'}
                    </button>
                  </div>

                  {/* Workspace Branding */}
                  <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-white">Identitas Workspace</h3>
                    <label className="block space-y-1 max-w-md">
                      <span className="text-[11px] text-slate-400">Nama Workspace (tampil di Welcome Launcher)</span>
                      <input
                        type="text"
                        value={workspaceName}
                        onChange={(e) => setWorkspaceName(e.target.value)}
                        className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-3 py-1.5 text-xs text-white"
                      />
                    </label>
                  </section>

                  {/* Local Paths with live existence badges */}
                  <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-white">Path Software &amp; Folder Lokal</h3>
                    <div className="space-y-2.5">
                      {PATH_FIELDS.map((pf) => {
                        const chk = data?.engine?.pathChecks?.[pf.key];
                        const val = pathsDraft[pf.key] ?? '';
                        const isOptionalEmpty = !val && (pf.key === 'mptTasksDir' || pf.key === 'soloBuilderSharedDriveDir' || pf.key === 'finalExportsDriveDir');
                        return (
                          <div key={pf.key} className="rounded-xl bg-[#080c16] border border-slate-800/90 p-3 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div>
                                <span className="text-xs font-bold text-white">{pf.label}</span>
                                <span className="text-[10px] text-slate-500 ml-2">{pf.hint}</span>
                              </div>
                              {isOptionalEmpty ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400">
                                  Opsional (Kosong)
                                </span>
                              ) : chk?.exists ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                                  <FolderCheck className="w-3 h-3" /> Ditemukan
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/35">
                                  <FolderX className="w-3 h-3" /> Tidak Ditemukan
                                </span>
                              )}
                            </div>
                            <input
                              type="text"
                              value={val}
                              onChange={(e) => setPathsDraft((prev) => ({ ...prev, [pf.key]: e.target.value }))}
                              className="w-full rounded-lg bg-[#0d1424] border border-slate-700/80 px-3 py-1.5 text-xs font-mono-num text-slate-200 focus:outline-none focus:border-sky-400"
                            />
                            {chk?.resolved && chk.resolved !== val && (
                              <div className="text-[10px] font-mono-num text-slate-500 truncate">
                                Resolved: {chk.resolved}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Whisper & Video Output */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-3">
                      <h3 className="text-sm font-extrabold text-white">Whisper Alignment</h3>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Model Default</span>
                          <select
                            value={whisperDraft.defaultModel || 'base'}
                            onChange={(e) => setWhisperDraft((w) => ({ ...w, defaultModel: e.target.value }))}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          >
                            {['tiny', 'base', 'small', 'medium', 'large-v3'].map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Bahasa Default</span>
                          <input
                            type="text"
                            value={whisperDraft.defaultLang || 'id'}
                            onChange={(e) => setWhisperDraft((w) => ({ ...w, defaultLang: e.target.value }))}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Device</span>
                          <select
                            value={whisperDraft.device || 'cpu'}
                            onChange={(e) => setWhisperDraft((w) => ({ ...w, device: e.target.value }))}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="cpu">cpu</option>
                            <option value="cuda">cuda (GPU)</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Compute Type</span>
                          <select
                            value={whisperDraft.computeType || 'int8'}
                            onChange={(e) => setWhisperDraft((w) => ({ ...w, computeType: e.target.value }))}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="int8">int8</option>
                            <option value="float16">float16</option>
                            <option value="float32">float32</option>
                          </select>
                        </label>
                      </div>
                    </section>

                    <section className="rounded-2xl bg-[#0c1220] border border-slate-800 p-5 space-y-3">
                      <h3 className="text-sm font-extrabold text-white">Kualitas Video Shorts (9:16)</h3>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Width × Height</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              value={videoDraft.width ?? 1080}
                              onChange={(e) => setVideoDraft((v) => ({ ...v, width: Number(e.target.value) }))}
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2 py-1.5 text-xs font-mono-num text-white"
                            />
                            <span className="text-slate-500">×</span>
                            <input
                              type="number"
                              value={videoDraft.height ?? 1920}
                              onChange={(e) => setVideoDraft((v) => ({ ...v, height: Number(e.target.value) }))}
                              className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2 py-1.5 text-xs font-mono-num text-white"
                            />
                          </div>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">FPS</span>
                          <input
                            type="number"
                            value={videoDraft.fps ?? 30}
                            onChange={(e) => setVideoDraft((v) => ({ ...v, fps: Number(e.target.value) }))}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">CRF (14=Tajam, 23=Kecil)</span>
                          <input
                            type="number"
                            min="12"
                            max="28"
                            value={videoDraft.crf ?? 17}
                            onChange={(e) => setVideoDraft((v) => ({ ...v, crf: Number(e.target.value) }))}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs font-mono-num text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">Preset FFmpeg</span>
                          <select
                            value={videoDraft.preset || 'medium'}
                            onChange={(e) => setVideoDraft((v) => ({ ...v, preset: e.target.value }))}
                            className="w-full rounded-lg bg-[#080c16] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                          >
                            {['ultrafast', 'veryfast', 'fast', 'medium', 'slow'].map((pr) => (
                              <option key={pr} value={pr}>
                                {pr}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </section>
                  </div>
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
