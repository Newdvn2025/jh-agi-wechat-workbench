const inlineImage = /data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+/gi;
const localImage = /about:blank#paperroom-image-[a-z0-9-]+/g;
const SYNC_KEYS = ['drafts', 'topics', 'customIps', 'writingStyles', 'columns', 'templates', 'favorites', 'plans'];

function normalizePayload(data) {
  const src = data && typeof data === 'object' ? data : {};
  const out = {};
  for (const key of SYNC_KEYS) {
    if (Array.isArray(src[key])) out[key] = src[key];
  }
  if (!out.drafts) out.drafts = [];
  if (!out.topics) out.topics = [];
  if (!out.customIps) out.customIps = [];
  return out;
}

function itemTimestamp(item) {
  if (!item || typeof item !== 'object') return 0;
  return Number(item.updatedAt || item.lastPushedAt || item.publishedAt || item.createdAt || 0) || 0;
}

function mergeById(localList = [], remoteList = [], { sortByTime = false } = {}) {
  const byId = new Map();
  const order = [];
  const addItem = (item, fromLocal) => {
    if (!item || typeof item !== 'object') return;
    const id = item.id;
    if (!id) {
      order.push({ key: Symbol('anon'), item });
      return;
    }
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, { item, fromLocal });
      order.push({ key: id });
      return;
    }
    const nextTs = itemTimestamp(item);
    const prevTs = itemTimestamp(existing.item);
    if (nextTs > prevTs) {
      byId.set(id, { item, fromLocal });
    } else if (nextTs === prevTs && fromLocal && !existing.fromLocal) {
      byId.set(id, { item, fromLocal });
    }
  };
  for (const item of localList) addItem(item, true);
  for (const item of remoteList) addItem(item, false);
  const merged = order.map(entry => (typeof entry.key === 'symbol' ? entry.item : byId.get(entry.key).item));
  if (sortByTime) {
    merged.sort((a, b) => itemTimestamp(b) - itemTimestamp(a));
  }
  return merged;
}

export function mergeWorkspaceContents(localRaw, remoteRaw) {
  const local = normalizePayload(localRaw);
  const remote = normalizePayload(remoteRaw);
  const merged = {
    drafts: mergeById(local.drafts, remote.drafts, { sortByTime: true }),
    topics: mergeById(local.topics, remote.topics, { sortByTime: true }),
    customIps: mergeById(local.customIps, remote.customIps),
  };
  for (const key of ['writingStyles', 'columns', 'templates', 'plans']) {
    if (local[key] || remote[key]) {
      merged[key] = mergeById(local[key] || [], remote[key] || []);
    }
  }
  if (local.favorites || remote.favorites) {
    merged.favorites = [...new Set([...(local.favorites || []), ...(remote.favorites || [])])];
  }
  return merged;
}

function imageKey(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  }
  return 'about:blank#paperroom-image-' + value.length + '-' + (hash >>> 0).toString(36);
}

function snapshot(data, images = new Map()) {
  return JSON.stringify(normalizePayload(data), (_key, value) => {
    if (typeof value === 'string') return value.replace(inlineImage, image => {
      const marker = imageKey(image);
      images.set(marker, image);
      return marker;
    });
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
    }
    return value;
  });
}

export function restoreLocalImages(content, local) {
  const images = new Map();
  snapshot(local, images);
  return JSON.parse(JSON.stringify(normalizePayload(content)), (_key, value) => typeof value === 'string'
    ? value.replace(localImage, marker => images.get(marker) || marker)
    : value);
}

const idle = '尚无云端改动';
const pending = '已保存在本机，待同步';
const saved = '已同步到云端';
const conflict = '检测到云端新版，本机草稿已保留';

export function createWorkspaceSync({ workspaceId, checkpoint, contents, apply, persist, status }) {
  let last = snapshot(contents());
  let busy = false;
  let hasConflict = false;
  let timer;

  async function request(payload) {
    const response = await fetch('/api/workspace', {
      method: payload ? 'PUT' : 'GET',
      cache: 'no-store',
      headers: { 'X-Paperroom-Workspace': workspaceId, ...(payload ? { 'Content-Type': 'application/json' } : {}) },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.error);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function applyCloud(remoteContent) {
    if (!remoteContent) return;
    apply(restoreLocalImages(remoteContent, contents()));
  }

  function accept(remote) {
    checkpoint.revision = remote.revision;
    checkpoint.pending = false;
    if (remote.content) applyCloud(remote.content);
    last = snapshot(contents());
    persist();
    status(remote.revision ? saved : idle);
  }

  function acknowledge(revision, sent) {
    checkpoint.revision = revision;
    checkpoint.pending = last !== sent;
    persist();
    status(checkpoint.pending ? pending : saved);
  }

  async function refresh() {
    if (busy || hasConflict) return;
    busy = true;
    try {
      if (!checkpoint.pending || checkpoint.revision === null) {
        const remote = await request();
        if (!checkpoint.pending) {
          if (remote.revision !== checkpoint.revision) accept(remote);
          else status(remote.revision ? saved : idle);
          return;
        }
        if (checkpoint.revision === null && remote.revision > 0) {
          hasConflict = true;
          status(conflict, true);
          return;
        }
        checkpoint.revision = remote.revision;
        persist();
      }

      const sent = last;
      try {
        const result = await request({ revision: checkpoint.revision, ...JSON.parse(sent) });
        acknowledge(result.revision, sent);
      } catch (error) {
        if (error.status !== 409) throw error;
        const remote = await request();
        if (remote.content && snapshot(remote.content) === sent) {
          acknowledge(remote.revision, sent);
        } else {
          hasConflict = true;
          status(conflict, true);
        }
      }
      if (checkpoint.pending && !hasConflict) schedule();
    } catch (error) {
      status(error.status === 413 ? error.message
        : error.status === 401 || error.status === 403 ? '请重新登录后同步，本机改动已保留。'
        : checkpoint.pending ? '已保存在本机，连接恢复后会重试。' : '暂时无法读取云端工作区。');
    } finally {
      busy = false;
    }
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => { void refresh(); }, 850);
  }

  function changed() {
    const next = snapshot(contents());
    if (next === last) return;
    last = next;
    checkpoint.pending = true;
    status(hasConflict ? conflict : pending, hasConflict);
    if (!hasConflict) schedule();
  }

  async function useCloud(backup) {
    if (busy || !hasConflict) return;
    busy = true;
    try {
      const remote = await request();
      backup?.(contents());
      hasConflict = false;
      accept(remote);
    } catch {
      status('暂时无法载入云端版本，本机草稿已保留。', true);
    } finally {
      busy = false;
    }
  }

  async function mergeWithCloud(backup) {
    if (busy || !hasConflict) return;
    busy = true;
    try {
      const remote = await request();
      const localContents = contents();
      backup?.(localContents);
      const restoredRemote = remote.content ? restoreLocalImages(remote.content, localContents) : {};
      const merged = mergeWorkspaceContents(localContents, restoredRemote);
      hasConflict = false;
      checkpoint.revision = remote.revision;
      apply(merged);
      last = snapshot(contents());
      checkpoint.pending = true;
      persist();
      const sent = last;
      const result = await request({ revision: checkpoint.revision, ...JSON.parse(sent) });
      acknowledge(result.revision, sent);
      if (checkpoint.pending) schedule();
    } catch {
      hasConflict = true;
      status('合并云端版本失败，本机草稿已保留。', true);
    } finally {
      busy = false;
    }
  }

  return { changed, refresh, useCloud, mergeWithCloud };
}
