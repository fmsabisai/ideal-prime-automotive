// Talks to the Android app (android/.../LauncherActivity.java). In a normal browser there is no app, and nothing here runs.
const app = window.IdealApp, waiting = new Map();
const ownWindow = () => matchMedia('(display-mode: standalone)').matches, android = /Android/.test(navigator.userAgent);
/** True for version 1 of the Android app, which cannot block screenshots (and for the site on an Android home screen). */
export const oldApp = () => !app && android && ownWindow();
/** True when there is no app to offer: inside our app, or on an iPhone or computer that has the site in its own window. */
export const inApp = () => !!app || (!android && ownWindow());
export const hasApp = !!app;
if (app) app.onmessage = e => { const m = JSON.parse(e.data), w = waiting.get(m.id); waiting.delete(m.id); if (w) 'error' in m ? w[1](new Error(m.error)) : w[0](m.ok); };
export const ask = (what, more) => new Promise((ok, no) => { const id = String(Math.random()); waiting.set(id, [ok, no]); app.postMessage(JSON.stringify({ id, do: what, ...more })); });
/** what: 'share', 'save' or 'open' */
export async function sendFile(what, blob, name, text = '') {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  return ask(what, { name, type: blob.type, data: url.split(',')[1], text });
}
