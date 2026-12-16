const inlineImage = /data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+/gi;
const localImage = /about:blank#paperroom-image-[a-z0-9-]+/g;

function imageKey(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  }
  return 'about:blank#paperroom-image-' + value.length + '-' + (hash >>> 0).toString(36);
}

function snapshot(data, images = new Map()) {
  return JSON.stringify(data, (_key, value) => {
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
  return JSON.parse(JSON.stringify(content), (_key, value) => typeof value === 'string'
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

  function accept(remote) {
    checkpoint.revision = remote.revision;
    checkpoint.pending = false;
    if (remote.content) apply(restoreLocalImages(remote.content, contents()));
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
      backup(contents());
      hasConflict = false;
      accept(remote);
    } catch {
      status('暂时无法载入云端版本，本机草稿已保留。', true);
    } finally {
      busy = false;
    }
  }

  return { changed, refresh, useCloud };
}
