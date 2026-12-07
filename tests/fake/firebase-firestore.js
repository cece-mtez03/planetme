export const initializeFirestore = () => ({}); export const getFirestore = () => ({});
export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
export const doc = (db, ...p) => ({ path: p.join('/') });
const api = (path, opt) => fetch('/__fake/doc?path=' + encodeURIComponent(path), opt);
const mk = (exists, d) => ({ exists: () => exists, data: () => d, metadata: { hasPendingWrites: false } });
export const getDoc = async ref => { const r = await api(ref.path); return r.status === 404 ? mk(false) : mk(true, await r.json()); };
export const setDoc = async (ref, d) => { await api(ref.path, { method: 'PUT', body: JSON.stringify(d) }); };
export const deleteDoc = async ref => { await api(ref.path, { method: 'DELETE' }); };
export const onSnapshot = (ref, cb, err) => { let last; const tick = async () => { try { const s = await getDoc(ref); const k = JSON.stringify(s.data()); if (k !== last) { last = k; cb(s); } } catch (e) { err && err(e); } }; tick(); const id = setInterval(tick, 300); return () => clearInterval(id); };
