/* Online demo: sends the UI's /api calls to worker.js instead of a Flask server. api.js and app.js are unchanged. */
'use strict';
(() => {
  const worker = new Worker('worker.js', { type: 'module' }); const waiting = new Map(); let next = 1; let failed = null;
  const bar = document.createElement('div');
  bar.setAttribute('role', 'status');
  bar.innerHTML = '<b></b><span></span>';
  bar.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:90;display:grid;gap:2px;width:min(420px,calc(100vw - 32px));padding:14px 18px;border-radius:12px;background:var(--surface-3);border:1px solid var(--border-strong);color:var(--text);box-shadow:var(--shadow);transition:opacity .3s';
  const show = (a, b) => { bar.children[0].textContent = a; bar.children[1].textContent = b; };
  show('Getting the demo ready', 'The first visit can take up to a minute. After that it is quicker.');
  document.body.append(bar);
  const fail = (msg) => {
    failed = msg; show('The demo could not start', 'Check your connection and reload the page. If it still fails, try another browser.');
    bar.style.borderColor = 'var(--bad)'; console.error(msg);
    waiting.forEach((w) => w.reject(new TypeError(msg))); waiting.clear();
  };
  worker.onerror = (e) => fail(e.message || 'worker error');
  worker.onmessage = ({ data }) => {
    if (data.progress) return show(data.progress + '…', 'The first visit can take up to a minute. After that it is quicker.');
    if (data.failed) return fail(data.failed);
    if (data.ready) { bar.style.opacity = 0; setTimeout(() => bar.remove(), 320); return; }
    const w = waiting.get(data.id); waiting.delete(data.id); if (!w) return;
    if (data.error) w.reject(new TypeError(data.error));
    else w.resolve(new Response(data.status === 204 ? null : data.text, { status: data.status, headers: { 'Content-Type': 'application/json' } }));
  };
  const realFetch = window.fetch.bind(window);
  window.fetch = (url, opt = {}) => {
    if (typeof url !== 'string' || !url.startsWith('/api/')) return realFetch(url, opt);
    if (failed) return Promise.reject(new TypeError(failed));
    return new Promise((resolve, reject) => { const id = next++; waiting.set(id, { resolve, reject }); worker.postMessage({ id, method: opt.method || 'GET', path: url, body: opt.body || '' }); });
  };
})();
