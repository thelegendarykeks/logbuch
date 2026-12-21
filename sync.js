/* Abgleich über Google Drive (versteckter App-Ordner). Läuft komplett im Browser, die Daten gehen nur an dein Drive. */
const GD_CLIENT_ID = '658052435100-n1dnrd4c79pokbm9ks1nshelh96au1qb.apps.googleusercontent.com';
const GD_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const GD_FILE = 'logbuch-sync.json';
const GD_KEY = 'logbuch.gd.v1';
const TOMB_MAX_AGE = 180 * 864e5;

/* Reine Zusammenführung zweier Stände, getrennt testbar.
   Jeder Eintrag hat _u (Zeitstempel der letzten Änderung). Gelöscht wird über „Grabsteine“ (tombs: id → Zeitpunkt). Der Neuere gewinnt. */
function mergeStores(local, remote, now = Date.now()) {
  const docs = {}, tombs = {}, ts = d => (d && d._u) || 0;
  const ids = new Set([...Object.keys(local.docs), ...Object.keys(remote.docs), ...Object.keys(local.tombs), ...Object.keys(remote.tombs)]);
  const state = (D, T, id) => D[id] ? 'd' + ts(D[id]) : T[id] ? 't' + T[id] : '';
  let changedLocal = false, changedRemote = false;
  for (const id of ids) {
    const ld = local.docs[id], rd = remote.docs[id], tt = Math.max(local.tombs[id] || 0, remote.tombs[id] || 0);
    const best = ld && rd ? (ts(rd) > ts(ld) ? rd : ld) : (ld || rd);
    if (best && ts(best) > tt) docs[id] = best;
    else if (tt > 0 && now - tt < TOMB_MAX_AGE) tombs[id] = tt;
    if (state(docs, tombs, id) !== state(local.docs, local.tombs, id)) changedLocal = true;
    if (state(docs, tombs, id) !== state(remote.docs, remote.tombs, id)) changedRemote = true;
  }
  return { docs, tombs, changedLocal, changedRemote };
}
if (typeof module !== 'undefined') module.exports = { mergeStores };

/* ---- Zustand ---- */
const GD = { on: false, state: 'aus', last: null, msg: '', token: null, exp: 0, fileId: null, busy: false, timer: null, again: false };
const gdUi = () => { try { if (typeof tab !== 'undefined' && tab === 'daten' && typeof render === 'function') render(); } catch {} gdIndicator(); };
function gdIndicator() {
  const el = document.getElementById('sync'); if (!el || (typeof col !== 'undefined' && col)) return;
  const ok = GD.on && GD.state === 'ok';
  el.classList.toggle('on', ok);
  el.lastChild.textContent = !GD.on ? 'Nur lokal' : GD.state === 'ok' ? 'Drive synchronisiert' : GD.state === 'sync' ? 'Gleiche ab …' : GD.state === 'login' ? 'Drive: Anmeldung nötig' : 'Drive: Fehler';
}
function gdSet(state, msg = '') { GD.state = state; GD.msg = msg; if (state === 'ok') GD.last = new Date(); gdUi(); }

/* ---- Anmeldung (Google Identity Services) ---- */
function gdLoadGsi() {
  return new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) return res();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('Google-Anmeldung konnte nicht geladen werden (Internet?).'));
    document.head.append(s);
  });
}
let gdClient = null, gdWait = null;
function gdToken(interactive) {
  if (GD.token && Date.now() < GD.exp - 60000) return Promise.resolve(GD.token);
  return gdLoadGsi().then(() => new Promise((resolve, reject) => {
    gdWait = { resolve, reject };
    if (!gdClient) gdClient = google.accounts.oauth2.initTokenClient({
      client_id: GD_CLIENT_ID, scope: GD_SCOPE,
      callback: r => { if (r && r.access_token) { GD.token = r.access_token; GD.exp = Date.now() + (Number(r.expires_in) || 3600) * 1000; gdWait && gdWait.resolve(GD.token); } else gdWait && gdWait.reject(new Error((r && r.error) || 'Anmeldung fehlgeschlagen')); },
      error_callback: e => gdWait && gdWait.reject(new Error((e && e.type) || 'Anmeldung abgebrochen'))
    });
    const to = setTimeout(() => reject(new Error('Zeitüberschreitung bei der Anmeldung')), interactive ? 120000 : 15000);
    const w = gdWait, r0 = w.resolve, j0 = w.reject; w.resolve = v => { clearTimeout(to); r0(v); }; w.reject = e => { clearTimeout(to); j0(e); };
    gdClient.requestAccessToken({ prompt: interactive ? 'consent' : '' });
  }));
}

/* ---- Drive-Zugriff ---- */
async function gdApi(url, opt = {}) {
  const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + GD.token }, opt.headers || {}) }));
  if (r.status === 401) { GD.token = null; throw new Error('401'); }
  if (!r.ok) throw new Error('Drive ' + r.status);
  return r;
}
async function gdFind() {
  const q = encodeURIComponent("name='" + GD_FILE + "'");
  const r = await (await gdApi('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=' + q + '&fields=files(id,modifiedTime)')).json();
  const f = (r.files || [])[0]; return f ? { id: f.id, mod: f.modifiedTime } : null;
}
async function gdRead(id) {
  const t = await (await gdApi('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media')).text();
  try { const o = JSON.parse(t); return { docs: sanitizeStore(isObj(o.docs) ? o.docs : {}), tombs: isObj(o.tombs) ? o.tombs : {} }; } catch { throw new Error('Die Drive-Datei ist beschädigt.'); }
}
async function gdWrite(file, payload) {
  const body = JSON.stringify(payload);
  if (file) { await gdApi('https://www.googleapis.com/upload/drive/v3/files/' + file.id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body }); return file.id; }
  const b = '-----logbuch' + Math.random().toString(36).slice(2);
  const multi = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: GD_FILE, parents: ['appDataFolder'] }) + '\r\n--' + b + '\r\nContent-Type: application/json\r\n\r\n' + body + '\r\n--' + b + '--';
  const r = await (await gdApi('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: multi })).json();
  return r.id;
}

/* ---- Abgleich ---- */
function gdStampLegacy() {
  let n = 0; for (const id in S) { const d = S[id]; if (d && !d._u) { d._u = d.updated || Date.parse(d.date || '') || 1; n++; } }
  if (n) lsSet(LS, S);
}
async function gdSync(interactive = false) {
  if (!GD.on) return;
  if (GD.busy) { GD.again = true; return; }
  GD.busy = true; gdSet('sync');
  try {
    await gdToken(interactive);
    gdStampLegacy();
    let done = false;
    for (let round = 0; round < 3; round++) {
      const file = await gdFind();
      const remote = file ? await gdRead(file.id) : { docs: {}, tombs: {} };
      const m = mergeStores({ docs: S, tombs: TOMB }, remote);
      if (m.changedLocal) { S = m.docs; TOMB = m.tombs; lsSet(LS, S); lsSet(TB, TOMB); }
      if (m.changedRemote || !file) {
        if (file) { const again = await gdFind(); if (again && again.mod !== file.mod) continue; }
        GD.fileId = await gdWrite(file, { v: 1, app: 'logbuch', saved: new Date().toISOString(), docs: m.docs, tombs: m.tombs });
      }
      if (m.changedLocal && typeof softRender === 'function') softRender();
      done = true; break;
    }
    if (!done) throw new Error('Drive wurde gleichzeitig geändert, neuer Versuch folgt.');
    gdSet('ok');
  } catch (e) {
    const m = String(e && e.message || e);
    if (/gleichzeitig/.test(m)) gdSoon(3000);
    gdSet(/401|Anmeldung|popup|access_denied|immediate|interaction|abgebrochen|login|Zeitüber/i.test(m) ? 'login' : 'fehler', /401/.test(m) ? '' : m);
  } finally {
    GD.busy = false;
    if (GD.again) { GD.again = false; gdSoon(); }
  }
}
function gdSoon(ms = 4000) { if (!GD.on) return; clearTimeout(GD.timer); GD.timer = setTimeout(() => gdSync(false), ms); }
let gdListening = false;
function gdListen() {
  if (gdListening) return; gdListening = true;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') gdSoon(500); });
  addEventListener('online', () => gdSoon(500));
  setInterval(() => { if (document.visibilityState === 'visible') gdSoon(100); }, 120000);
}
function gdAvailable() { return !(window.claude && claude.use) && /^https?:$/.test(location.protocol); }
function gdConnect() { GD.on = true; lsSet(GD_KEY, { on: true }); gdListen(); gdSync(true); }
function gdDisconnect() { try { if (window.google && google.accounts && GD.token) google.accounts.oauth2.revoke(GD.token); } catch {} GD.on = false; GD.token = null; GD.state = 'aus'; lsSet(GD_KEY, { on: false }); gdUi(); }
function gdInit() {
  if (!gdAvailable() || !lsGet(GD_KEY, {}).on) return;
  GD.on = true; gdListen(); gdSync(false);
}
