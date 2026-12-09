export function mediaUrl(filePath, cacheBust = '') {
  if (!filePath) return '';
  const q = new URLSearchParams({ path: filePath });
  if (cacheBust) q.set('v', String(cacheBust));
  return `/api/media?${q.toString()}`;
}

async function reqJson(url, opts = {}) {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  getConfig: () => reqJson('/api/config'),
  getSettings: () => reqJson('/api/settings'),
  saveApiKeysSettings: (payload) =>
    reqJson('/api/settings/api-keys', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  testApiKey: (provider, accountName = '') =>
    reqJson('/api/settings/test-key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, accountName }),
    }),
  saveEngineSettings: (payload) =>
    reqJson('/api/settings/engine', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  saveChannelsSettings: (channels, syncDefaults = true) =>
    reqJson('/api/settings/channels', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channels, syncDefaults }),
    }),
  exportSettingsTemplate: () => reqJson('/api/settings/template/export'),
  importSettingsTemplate: (template, mode = 'merge') =>
    reqJson('/api/settings/template/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template, mode }),
    }),
  getProjects: () => reqJson('/api/projects'),
  createProject: (channel, title, slug = '') =>
    reqJson('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, title, slug }),
    }),
  getProject: (channel, slug) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}`),
  getReelEconomy: (channel, slug) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/reel-economy`),
  getReelReview: (channel, slug) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/reel-review`),
  saveReelReview: (channel, slug, review) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/reel-review`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(review),
    }),
  getReelAudioStems: (channel, slug, timelineFile) =>
    reqJson(
      `/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/reel-audio/${encodeURIComponent(timelineFile)}`
    ),
  applyReelAudioMix: (channel, slug, timelineFile, payload) =>
    reqJson(
      `/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/reel-audio/${encodeURIComponent(timelineFile)}/apply`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    ),
  saveProject: (channel, slug, { project, script }) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project, script }),
    }),
  saveWords: (channel, slug, words) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/words`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ words }),
    }),
  savePublishPack: (channel, slug, content) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/publish-pack`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    }),
  uploadAsset: async (channel, slug, kind, file) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(
      `/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/upload?kind=${encodeURIComponent(kind)}`,
      { method: 'POST', body: fd }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
    return data;
  },
  uploadBroll: async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/broll/upload', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Upload B-roll gagal (${res.status})`);
    return data;
  },
  trimAudioSilence: (channel, slug, opts = {}) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/trim-audio-silence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts),
    }),
  applyChannelDefaults: (channel, slug) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/apply-channel-defaults`, {
      method: 'POST',
    }),
  startJob: (channel, slug, type, body = {}) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(type)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  openFolder: (filePath) =>
    reqJson('/api/open-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: filePath }),
    }),
  getEpisodeStock: (channel, slug) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/stock`),
  searchStock: ({ q, source = 'all', orientation = 'portrait', page = 1 }) => {
    const qs = new URLSearchParams({ q, source, orientation, page: String(page) });
    return reqJson(`/api/stock/search?${qs.toString()}`);
  },
  downloadStockClip: (channel, slug, payload) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/stock/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteStockClip: (channel, slug, name) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/stock/clip`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),
  uploadFlowClip: async (channel, slug, s1, s2, file) => {
    const fd = new FormData();
    fd.append('file', file);
    const qs = new URLSearchParams({ s1: String(s1) });
    if (s2) qs.set('s2', String(s2));
    const res = await fetch(
      `/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/stock/upload-flow?${qs.toString()}`,
      { method: 'POST', body: fd }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Upload Flow gagal (${res.status})`);
    return data;
  },
  getAnalyticsSummary: () => reqJson('/api/analytics/summary'),
  getChannelAnalytics: (channel) =>
    reqJson(`/api/analytics/${encodeURIComponent(channel)}`),
  syncChannelAnalytics: (channel, days = 28) =>
    reqJson(`/api/analytics/${encodeURIComponent(channel)}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days }),
    }),
  getVideoRetention: (channel, videoId, force = false) =>
    reqJson(
      `/api/analytics/${encodeURIComponent(channel)}/videos/${encodeURIComponent(videoId)}/retention${
        force ? '?force=1' : ''
      }`
    ),
  importAnalyticsCsv: async (channel, file) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(`/api/analytics/${encodeURIComponent(channel)}/import-csv`, {
      method: 'POST',
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Import CSV/ZIP gagal (${res.status})`);
    return data;
  },
  importAnalyticsFromReports: (channel, relPath = '') =>
    reqJson(`/api/analytics/${encodeURIComponent(channel)}/import-from-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ relPath }),
    }),
  getYouTubeOAuthStartUrl: (channel) =>
    `/api/youtube/oauth/start?account=${encodeURIComponent(channel)}`,
  getYouTubeUploadReady: (channel, slug, refreshPlaylists = false) =>
    reqJson(
      `/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/youtube-upload/ready${
        refreshPlaylists ? '?refreshPlaylists=1' : ''
      }`
    ),
  saveDefaultYouTubePlaylist: (channel, playlistId) =>
    reqJson(`/api/youtube/playlists/${encodeURIComponent(channel)}/default`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playlistId }),
    }),
  uploadCustomThumbnail: async (channel, slug, file) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(
      `/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/youtube-upload/thumbnail`,
      { method: 'POST', body: fd }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Upload thumbnail gagal (${res.status})`);
    return data;
  },
  startYouTubeUpload: (channel, slug, payload) =>
    reqJson(`/api/projects/${encodeURIComponent(channel)}/${encodeURIComponent(slug)}/youtube-upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getYouTubeUploadStatus: (jobId) =>
    reqJson(`/api/youtube-upload/${encodeURIComponent(jobId)}/status`),
  streamJob: (jobId, { onLog, onDone, onError }) => {
    const es = new EventSource(`/api/jobs/${encodeURIComponent(jobId)}/stream`);
    es.addEventListener('log', (ev) => {
      try {
        onLog?.(JSON.parse(ev.data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('done', (ev) => {
      es.close();
      try {
        onDone?.(JSON.parse(ev.data));
      } catch {
        onDone?.({ status: 'done' });
      }
    });
    es.onerror = (err) => {
      es.close();
      onError?.(err);
    };
    return () => es.close();
  },
};

