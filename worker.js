/* Runs the project's own Python (server.py and the AI modules, unchanged) in the visitor's browser. */
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';
const PY = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const say = (text) => postMessage({ progress: text });
const ready = (async () => {
  say('Loading Python');
  const py = await loadPyodide({ indexURL: PY });
  say('Loading NumPy');
  await py.loadPackage(['numpy', 'jinja2', 'click', 'markupsafe'], { messageCallback() {} });
  say('Starting the AI modules');
  const res = await fetch('app.zip');
  if (!res.ok) throw new Error('app.zip: HTTP ' + res.status);
  py.unpackArchive(await res.arrayBuffer(), 'zip', { extractDir: '/app' });
  py.runPython(`
import sys
sys.path[:0] = ["/app", "/app/vendor"]
import main
main.LOG_ENABLED = False
import server
server.ann.load_models()
_client = server.app.test_client()
def handle(method, path, body):
    r = _client.open(path, method=method, data=body, content_type="application/json")
    return [r.status_code, r.get_data(as_text=True)]
`);
  return py.globals.get('handle');
})();
ready.then(() => postMessage({ ready: true }), (e) => postMessage({ failed: String(e && e.message || e) }));
onmessage = async ({ data: { id, method, path, body } }) => {
  try {
    const out = (await ready)(method, path, body);
    const [status, text] = out.toJs(); out.destroy();
    postMessage({ id, status, text });
  } catch (e) { postMessage({ id, error: String(e) }); }
};
