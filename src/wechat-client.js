export function requestWechat(path, { data, signal } = {}) {
  const workspace = document.querySelector('meta[name="paperroom-workspace"]')?.content;
  const headers = new Headers();
  if (workspace) headers.set('X-Paperroom-Workspace', workspace);
  if (data !== undefined) headers.set('Content-Type', 'application/json');
  return fetch('/api/wechat/' + path, {
    headers, signal,
    ...(data === undefined ? {} : { method: 'POST', body: JSON.stringify(data) }),
  });
}
