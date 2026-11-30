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

