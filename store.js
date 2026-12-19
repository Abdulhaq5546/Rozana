/* Storage for Rozana. Everything lives in this browser (IndexedDB) and works offline.
   If Google Drive is connected, changes are merged with a copy in the person's own Drive.
   Each field remembers when it was changed, so edits made on two devices are combined and
   only the same field changed twice is decided by time: the newest wins. */
(() => {
/* Rozana's Google Client ID. It is public and not a secret. It only works at the web address registered with Google. */
const ID = '146987887648-bomakagdct5di9215kq8va12759vae83.apps.googleusercontent.com';
const T = '\t', mem = new Map(), cache = new Map(), subs = new Set();
const isO = x => x && typeof x == 'object' && !Array.isArray(x);
let idb, last = 0, meta = {};
const tick = () => last = Math.max(Date.now(), last + 1);
const bad = code => Object.assign(new Error(code), { code });

/* ---------- IndexedDB ---------- */
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
const opened = (async () => {
  const r = indexedDB.open('my-planner', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('docs', { keyPath: 'path' }); r.result.createObjectStore('files', { keyPath: 'id' }); r.result.createObjectStore('meta', { keyPath: 'k' }) };
  idb = await wait(r); await load();
  navigator.storage?.persist?.().catch(() => {});
})();
const tx = (s, m, f) => new Promise((ok, no) => { const t = idb.transaction(s, m), r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error?.name == 'QuotaExceededError' ? bad('quota_exceeded') : t.error) });
async function load() { for (const d of await tx('docs', 'readonly', s => s.getAll())) { mem.set(d.path, d); cache.delete(d.path); last = Math.max(last, newest(d), d.del || 0) } for (const m of await tx('meta', 'readonly', s => s.getAll())) meta[m.k] = m.v }
const setMeta = (k, v) => { meta[k] = v; return tx('meta', 'readwrite', s => s.put({ k, v })) };
const chan = self.BroadcastChannel ? new BroadcastChannel('my-planner') : null;
if (chan) chan.onmessage = async () => { await load(); tell() };

/* ---------- documents as timed fields ---------- */
const flat = (o, p = '', out = {}) => { for (const k in o) { const v = o[k]; if (isO(v)) flat(v, p + k + T, out); else if (v !== undefined) out[p + k] = v } return out };
const newest = d => { let n = 0; for (const k in d.l) if (d.l[k][1] > n) n = d.l[k][1]; return n };
const alive = d => !!d && newest(d) > (d.del || 0);
/* applying the fields oldest first gives the right answer even when an object was replaced by a value or back */
function build(d) { const o = {}; for (const [p, [v]] of Object.entries(d.l).sort((a, b) => a[1][1] - b[1][1])) { const ks = p.split(T); let x = o; for (const k of ks.slice(0, -1)) { if (!Object.hasOwn(x, k) || !isO(x[k])) Object.defineProperty(x, k, { value: {}, writable: true, enumerable: true, configurable: true }); x = x[k] } Object.defineProperty(x, ks.at(-1), { value: v, writable: true, enumerable: true, configurable: true }) } return o }
const data = p => { const d = mem.get(p); if (!alive(d)) return; if (!cache.has(p)) cache.set(p, build(d)); return cache.get(p) };
const tell = () => subs.forEach(f => f());
async function write(list) { list.forEach(d => { mem.set(d.path, d); cache.delete(d.path) }); tell(); await tx('docs', 'readwrite', s => { list.forEach(d => s.put(d)) }); chan?.postMessage(1) }
const put = (path, x, whole) => { const o = mem.get(path), l = { ...(o?.l || {}) }, t = tick(), f = flat(x); if (whole) for (const k in l) if (!(k in f) && !Object.keys(f).some(j => k.startsWith(j + T) || j.startsWith(k + T))) l[k] = [null, t]; /* only fields that really changed get a new time, so an edit here cannot undo another device's change to a different field */ const cur = alive(o) ? flat(build(o)) : null; for (const k in f) if (!cur || !l[k] || JSON.stringify(cur[k]) !== JSON.stringify(f[k])) l[k] = [f[k], t]; return { path, l, del: o?.del || 0 } };
const local = async d => { await write(Array.isArray(d) ? d : [d]); later() };
const snap = p => ({ id: p.slice(p.indexOf('/') + 1), exists: data(p) !== undefined, data: () => data(p), metadata: { fromCache: false, hasPendingWrites: false } });
const listen = (f, get) => { const g = () => f(get()); subs.add(g); g(); return () => subs.delete(g) };
const doc = p => ({ get: async () => snap(p), set: x => local(put(p, x, true)), update: async x => { if (data(p) === undefined) throw bad('invalid_argument'); return local(put(p, x)) }, delete: async () => { const d = mem.get(p); if (d) await local({ ...d, del: tick() }) }, onSnapshot: f => listen(f, () => snap(p)) });
const db = { doc, collection: c => ({ onSnapshot: f => listen(f, () => ({ docs: [...mem.keys()].filter(p => p.startsWith(c + '/') && data(p) !== undefined).map(snap), metadata: { fromCache: false } })) }) };

/* ---------- recently deleted ---------- */
const DAY = 864e5;
const bin = () => [...mem.values()].filter(d => d.path.startsWith('items/') && d.del && !alive(d) && Object.keys(d.l).length && Date.now() - d.del < 30 * DAY).sort((a, b) => b.del - a.del).map(d => ({ id: d.path.slice(6), when: d.del, x: build(d) }));
const restore = ids => local(ids.map(i => mem.get('items/' + i)).filter(Boolean).map(d => { const x = build(d); return put(d.path, x, true) }));

/* ---------- attached files ---------- */
const addFile = async (owner, f) => { const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); await tx('files', 'readwrite', s => s.put({ id, blob: f })); await local(put('items/' + id, { k: 'file', owner, name: f.name || 'Photo.jpg', type: f.type || '', size: f.size, drive: '', at: Date.now() }, true)); return id };
const blobOf = async id => (await tx('files', 'readonly', s => s.get(id)))?.blob;
async function getFile(id) { let b = await blobOf(id); if (b) return b; const m = data('items/' + id); if (!m?.drive) throw bad('elsewhere'); if (!navigator.onLine) throw bad('offline'); b = await (await api('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(m.drive) + '?alt=media')).blob(); b = new Blob([b], { type: m.type }); await tx('files', 'readwrite', s => s.put({ id, blob: b })).catch(() => {}); return b }

/* ---------- Google sign-in (redirect; the access lasts about an hour) ---------- */
const LS = { get: k => { try { return localStorage.getItem('planner-' + k) } catch { return null } }, set: (k, v) => { try { v == null ? localStorage.removeItem('planner-' + k) : localStorage.setItem('planner-' + k, v) } catch {} } };
const home = () => location.origin + location.pathname.replace(/index\.html$/, '');
const token = () => +LS.get('until') > Date.now() ? LS.get('token') : null;
let signErr = '', idle = () => true;
(() => { const h = new URLSearchParams(location.hash.slice(1)); const quiet = LS.get('auto') == 'pending', back = LS.get('back') || ''; LS.set('back', null); if (!h.has('state') || !(h.has('access_token') || h.has('error'))) { if (quiet) LS.set('auto', 'off'); return } const good = h.get('state') == LS.get('state'); LS.set('state', null); history.replaceState(null, '', location.pathname + (/^#[a-z]+$/.test(back) ? back : ''));
  if (good && h.get('access_token')) { if ((h.get('scope') || '').includes('drive.file')) { LS.set('on', '1'); LS.set('auto', null); LS.set('token', h.get('access_token')); LS.set('scope', h.get('scope')); LS.set('until', Date.now() + (+h.get('expires_in') || 3600) * 1000 - 60000) } else signErr = 'Google Drive access was not ticked. Sign in again and allow it.' } else signErr = h.get('error') == 'access_denied' ? 'Sign-in was cancelled.' : 'Google sign-in did not finish. Try again.';
  if (quiet && !token()) { LS.set('auto', 'off'); signErr = '' } })();
const DS = 'https://www.googleapis.com/auth/drive.file', CS = 'https://www.googleapis.com/auth/calendar.app.created';
const signIn = quiet => { LS.set('back', location.hash); const st = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); LS.set('state', st); location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: ID, redirect_uri: home(), response_type: 'token', scope: DS + (LS.get('cal') ? ' ' + CS : ''), include_granted_scopes: 'true', state: st, ...(quiet === true ? { prompt: 'none' } : {}), ...(LS.get('mail') ? { login_hint: LS.get('mail') } : {}) }) };
/* Google's access lasts about an hour and a site without a server cannot extend it in the background. So when the app is opened
   with old access, it goes to Google and straight back without showing anything. It first checks that Google can be reached, so
   an offline app is never left, and it stops trying on this device if Google wants the person to sign in. */
let trying = false;
async function renew(spare = 0) {
  if (trying || !LS.get('on') || LS.get('auto') || !navigator.onLine || +LS.get('until') - spare > Date.now() || document.visibilityState != 'visible' || !idle()) return false;
  trying = true; const c = new AbortController(), t = setTimeout(() => c.abort(), 4000);
  try { await fetch('https://accounts.google.com/generate_204', { mode: 'no-cors', cache: 'no-store', signal: c.signal }) } catch { trying = false; return false } finally { clearTimeout(t) }
  if (!idle() || busy) { trying = false; return false }
  LS.set('auto', 'pending'); signIn(true); return true;
}
const signOut = () => { for (const k of ['auto', 'token', 'until', 'mail', 'on', 'cal', 'scope', 'calok', 'calerr']) LS.set(k, null); show('local') };

/* ---------- Google Drive ---------- */
const G = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
async function api(u, o = {}) { const t = token(); if (!t) throw bad('auth'); const r = await fetch(u, { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + t } }); if (r.status == 401) { LS.set('token', null); LS.set('until', null); throw bad('auth') } if (!r.ok) { let m = ''; try { m = (await r.json()).error?.errors?.[0]?.reason || '' } catch {} throw bad(m == 'storageQuotaExceeded' ? 'full' : 'http' + r.status) } return r }
const find = async v => (await (await api(G + '?' + new URLSearchParams({ q: `appProperties has { key='planner' and value='${v}' } and trashed=false`, fields: 'files(id,name,md5Checksum,createdTime)', orderBy: 'createdTime', pageSize: '100' }))).json()).files || [];
async function send(id, info, body, type) { const r = await api((id ? UP + '/' + id : UP) + '?uploadType=resumable&fields=id,md5Checksum', { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type || 'application/octet-stream' }, body: JSON.stringify(info) }); const to = r.headers.get('Location'); if (!to) throw bad('upload'); return (await api(to, { method: 'PUT', headers: { 'Content-Type': type || 'application/octet-stream' }, body })).json() }
const trash = id => api(G + '/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"trashed":true}' }).catch(e => { if (e.code == 'auth') throw e });

const join = (a, b) => { const l = { ...(a?.l || {}) }; for (const k in b.l) { const x = l[k], y = b.l[k]; if (!x || y[1] > x[1] || y[1] == x[1] && JSON.stringify(y[0]) > JSON.stringify(x[0])) l[k] = y } return { path: b.path, l, del: Math.max(a?.del || 0, b.del || 0) } };
const tidy = d => { const l = {}; Object.keys(d.l).sort().forEach(k => l[k] = d.l[k]); return { l, del: d.del || 0 } };
const pack = m => JSON.stringify({ app: 'my-planner-sync', v: 1, docs: Object.fromEntries([...m.keys()].sort().map(p => [p, tidy(m.get(p))])) });
const unpack = j => { if (j?.app != 'my-planner-sync' || !isO(j.docs)) throw bad('damaged'); const m = new Map(); for (const [path, d] of Object.entries(j.docs)) if (/^(items|days|settings)\/[\w-]{1,80}$/.test(path) && isO(d?.l)) { const l = {}; for (const k in d.l) if (Array.isArray(d.l[k]) && typeof d.l[k][1] == 'number') l[k] = d.l[k]; m.set(path, { path, l, del: +d.del || 0 }) } return m };

let status = { s: 'local' }, seen = [], busy = false, more = false, timer;
const show = (s, x = {}) => { status = { s, at: +LS.get('synced') || 0, cal: LS.get('calerr'), calAt: +LS.get('calok') || 0, ...x }; seen.forEach(f => f(status)) };
const later = (ms = 3500) => { if (!LS.get('on')) return; clearTimeout(timer); timer = setTimeout(sync, ms) };
async function sync() {
  if (!LS.get('on')) return show('local', { err: signErr }); if (busy) { more = true; return }
  if (!navigator.onLine) return show('offline'); if (!token()) return show('signin', { err: signErr });
  busy = true; more = false; show('busy');
  try { const run = async () => { await round() }; navigator.locks ? await navigator.locks.request('planner-sync', run) : await run(); signErr = ''; LS.set('synced', Date.now()); show('ok') }
  catch (e) { show(e.code == 'auth' ? 'signin' : !navigator.onLine || e instanceof TypeError ? 'offline' : 'error', { err: e.code == 'auth' ? '' : e.code == 'full' ? 'Your Google Drive is full.' : e.code == 'damaged' ? 'The planner file in your Drive could not be read. Nothing was overwritten.' : 'Google Drive did not answer properly. It will try again.' }) }
  busy = false; if (more) later(500);
}
async function round() {
  await opened;
  if (!LS.get('mail')) try { LS.set('mail', (await (await api('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).json()).user.emailAddress) } catch (e) { if (e.code == 'auth') throw e }
  let folder = (await find('folder'))[0]?.id; if (!folder) folder = (await (await api(G + '?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Rozana', mimeType: 'application/vnd.google-apps.folder', appProperties: { planner: 'folder' } }) })).json()).id;
  /* send waiting files first, so their Drive ids travel with the same sync */
  for (const p of [...mem.keys()]) { const m = p.startsWith('items/') && data(p); if (m?.k != 'file' || m.drive) continue; const b = await blobOf(p.slice(6)); if (!b) continue; const r = await send(null, { name: m.name, parents: [folder], appProperties: { planner: 'file' } }, b, m.type); await write([put(p, { drive: r.id })]) }
  await exchange(folder); if (LS.get('cal')) await calendar(); await purge(); await backup(folder);
}
async function exchange(folder) {
  const st = await find('state'), same = st.length == 1 && st[0].md5Checksum == meta.md5;
  if (!same) { const remote = new Map(); for (const f of st) for (const [p, d] of unpack(await (await api(G + '/' + f.id + '?alt=media')).json())) remote.set(p, remote.has(p) ? join(remote.get(p), d) : d);
    const ch = []; for (const [p, d] of remote) { const a = mem.get(p), n = join(a, d); if (!a || JSON.stringify(tidy(a)) != JSON.stringify(tidy(n))) ch.push(n); last = Math.max(last, newest(d), d.del) } if (ch.length) await write(ch) ; if (st.length == 1) meta.txt = pack(remote) }
  const now = pack(mem); if (st.length != 1 || now != meta.txt) { const r = await send(st[0]?.id, st.length ? {} : { name: 'rozana-sync.json', parents: [folder], appProperties: { planner: 'state' } }, now, 'application/json'); for (const f of st.slice(1)) await trash(f.id); st[0] = r; meta.txt = now }
  await setMeta('md5', st[0].md5Checksum); await setMeta('txt', meta.txt);
}
/* Google Calendar: entries have fixed ids, so two devices never make the same one twice. Only what changed is sent.
   A problem here never stops the Drive sync. */
let events = () => null; const CAL = 'https://www.googleapis.com/calendar/v3/calendars';
const key = id => 'r' + [...new TextEncoder().encode(id)].map(b => b.toString(16).padStart(2, '0')).join('');
const hash = async x => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
async function calendar() {
  if (!(LS.get('scope') || '').includes(CS)) return LS.set('calerr', 'scope');
  const list = events(); if (!list) return;
  const js = (u, m, b) => api(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) });
  try {
    const all = await hash(JSON.stringify(list)); let id = data('settings/google')?.cal; if (id && meta.calh == id + all) { LS.set('calerr', null); return }
    const have = new Map(); const read = async () => { let p = ''; do { const j = await (await api(CAL + '/' + encodeURIComponent(id) + '/events?' + new URLSearchParams({ maxResults: '2500', fields: 'nextPageToken,items(id,start,recurrence,extendedProperties)', ...(p ? { pageToken: p } : {}) }))).json(); (j.items || []).forEach(e => have.set(e.id, e)); p = j.nextPageToken } while (p) };
    if (id) try { await read() } catch (e) { if (!/http(404|410)/.test(e.code)) throw e; id = null }
    if (!id) { have.clear(); id = (await (await js(CAL, 'POST', { summary: 'Rozana', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })).json()).id; await write([put('settings/google', { cal: id })]); more = true }
    const base = CAL + '/' + encodeURIComponent(id) + '/events', want = new Set(), cut = new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10);
    for (const x of list) { const k = key(x.id), h = await hash(JSON.stringify(x.g)); want.add(k); if (have.get(k)?.extendedProperties?.private?.h == h) continue; const b = { ...x.g, status: 'confirmed', extendedProperties: { private: { h } } };
      if (have.has(k)) await js(base + '/' + k, 'PUT', b); else try { await js(base, 'POST', { id: k, ...b }) } catch (e) { if (e.code != 'http409') throw e; await js(base + '/' + k, 'PUT', b) } }
    /* remove what is gone from the planner, but leave older entries as a record, and never touch anything added by hand */
    for (const [k, e] of have) if (!want.has(k) && e.extendedProperties?.private?.h && (e.recurrence || (e.start?.date || e.start?.dateTime || '').slice(0, 10) >= cut)) await js(base + '/' + k, 'DELETE').catch(x => { if (!/http(404|410)/.test(x.code)) throw x });
    await setMeta('calh', id + all); LS.set('calok', Date.now()); LS.set('calerr', null);
  } catch (e) { if (e.code == 'auth' || e instanceof TypeError) throw e; LS.set('calerr', 'error') }
}
/* after 30 days a deleted item keeps only a small marker, and its file goes to the Drive bin */
async function purge() { const old = [...mem.values()].filter(d => d.del && !alive(d) && Object.keys(d.l).length && Date.now() - d.del > 30 * DAY); for (const d of old) { const x = build(d); if (x.k == 'file') { if (x.drive) await trash(x.drive); await tx('files', 'readwrite', s => s.delete(d.path.slice(6))) } } if (old.length) await local(old.map(d => ({ path: d.path, l: {}, del: d.del }))) }
async function backup(folder) { const d = new Date(), n = 'rozana-backup-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json'; if (meta.backup == n || ![...mem.keys()].some(p => data(p))) return; const all = (await find('backup')).sort((a, b) => b.name.localeCompare(a.name)); if (!all.some(f => f.name == n)) { const g = c => Object.fromEntries([...mem.keys()].filter(p => p.startsWith(c + '/') && data(p)).map(p => [p.slice(c.length + 1), data(p)])); await send(null, { name: n, parents: [folder], appProperties: { planner: 'backup' } }, JSON.stringify({ app: 'my-daily-planner', version: 1, saved: d.toISOString(), items: g('items'), days: g('days'), settings: data('settings/main') || {} }), 'application/json'); for (const f of all.slice(6)) await trash(f.id) } await setMeta('backup', n) }

addEventListener('online', () => later(300)); addEventListener('offline', () => LS.get('on') && show('offline'));
document.addEventListener('visibilitychange', async () => { if (!await renew()) later(300) }); setInterval(() => document.visibilityState == 'visible' && later(0), 60000);
opened.then(async () => { await new Promise(r => setTimeout(r, 400)); if (!await renew(15 * 60000)) sync() }).catch(() => {});

self.planner = { idle: f => { idle = f }, events: f => { events = f }, calendar: v => v === undefined ? !!LS.get('cal') : (LS.set('cal', v ? '1' : null), setMeta('calh', '')), open: async () => { await opened; return db }, addFile, getFile, has: async id => !!(await blobOf(id)), bin, restore, sync, signIn, signOut, home, client: () => !!LS.get('on'), mail: () => LS.get('mail'), status: f => { seen.push(f); f(status) },
  save: async (name, text, type) => { const f = new File([text], name, { type }); if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return } catch (e) { if (e.name == 'AbortError') throw bad('declined') } } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) } };
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
