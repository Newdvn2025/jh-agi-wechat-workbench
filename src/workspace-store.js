const DEBOUNCE_MS = 300;

export function createPersistence({ storageKey, priorStorageKey, workspaceId, createDraft }) {
  function load() {
    const first = createDraft('未命名文章');
    const initial = {
      drafts: [first],
      active: first.id,
      templates: [],
      favorites: [],
      recent: [],
      ipFavorites: [],
      plans: [],
      customIps: [],
      topics: [],
      columns: [],
      writingStyles: [],
    };
    try {
      const raw = localStorage.getItem(storageKey);
      const entry = raw ? JSON.parse(raw) : null;
      if (entry?.drafts?.some(d => d.id === entry.active)) return { ...initial, ...entry };
      if (workspaceId && priorStorageKey) {
        const priorRaw = localStorage.getItem(priorStorageKey);
        const prior = priorRaw ? JSON.parse(priorRaw) : null;
        for (const field of ['templates', 'favorites', 'recent', 'ipFavorites', 'plans', 'customIps', 'columns', 'writingStyles']) {
          if (Array.isArray(prior?.[field])) initial[field] = prior[field];
        }
      }
    } catch {
      /* Start with an empty workspace when local data is unavailable. */
    }
    return initial;
  }

  let hasStorage = true;
  let dirtyState = null;
  let timer = null;
  const listeners = new Set();

  function notifyStatus() {
    for (const fn of listeners) fn(hasStorage);
  }

  function writeNow(targetState) {
    const stateToWrite = targetState || dirtyState;
    if (!stateToWrite) return hasStorage;
    clearTimeout(timer);
    timer = null;
    dirtyState = null;
    try {
      localStorage.setItem(storageKey, JSON.stringify(stateToWrite));
      hasStorage = true;
    } catch {
      hasStorage = false;
    }
    notifyStatus();
    return hasStorage;
  }

  function scheduleSave(targetState, { immediate = false } = {}) {
    if (immediate) return writeNow(targetState);
    dirtyState = targetState;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => writeNow(), DEBOUNCE_MS);
    return hasStorage;
  }

  function flush() {
    if (dirtyState) writeNow();
  }

  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });

  return {
    load,
    writeNow,
    scheduleSave,
    flush,
    isHealthy: () => hasStorage,
    onStatus: fn => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export function createRafScheduler(callback) {
  let frameId = 0;
  let latestArgs = null;
  return (...args) => {
    latestArgs = args;
    if (frameId) return;
    frameId = requestAnimationFrame(() => {
      frameId = 0;
      const current = latestArgs;
      latestArgs = null;
      callback(...(current || []));
    });
  };
}

export async function fetchAccountOverview(workspaceId) {
  const result = {
    online: Boolean(workspaceId),
    email: '',
    isAdmin: false,
    balance: null,
    totalRecharged: 0,
    totalSpent: 0,
    ledger: [],
  };
  if (!workspaceId) return result;
  const headers = new Headers({ 'X-Paperroom-Workspace': workspaceId });
  const [authRes, creditsRes] = await Promise.allSettled([
    fetch('/api/auth/email', { cache: 'no-store', signal: AbortSignal.timeout(5000) }).then(r => r.ok ? r.json() : null),
    fetch('/api/credits', { cache: 'no-store', headers, signal: AbortSignal.timeout(6000) }).then(r => r.ok ? r.json() : null),
  ]);
  if (authRes.status === 'fulfilled' && authRes.value) {
    result.email = authRes.value.email || '';
    result.isAdmin = Boolean(authRes.value.isAdmin);
  }
  if (creditsRes.status === 'fulfilled' && creditsRes.value) {
    const w = creditsRes.value.wallet || {};
    result.balance = typeof w.balance === 'number' ? w.balance : 0;
    result.totalRecharged = w.total_recharged ?? 0;
    result.totalSpent = w.total_spent ?? 0;
    result.ledger = Array.isArray(creditsRes.value.ledger) ? creditsRes.value.ledger : [];
    if (creditsRes.value.isAdmin) result.isAdmin = true;
  }
  return result;
}
