const KEY = 'fake-auth-user'; const cbs = [];
const cur = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const getAuth = () => ({});
export class GoogleAuthProvider {}
export const onAuthStateChanged = (a, cb) => { cbs.push(cb); setTimeout(() => cb(cur()), 20); return () => {}; };
export const signInWithPopup = async () => { const u = window.__fakeUser; if (!u) { const e = new Error('x'); e.code = 'auth/popup-closed-by-user'; throw e; } localStorage.setItem(KEY, JSON.stringify(u)); cbs.forEach(cb => cb(u)); return { user: u }; };
export const signInWithRedirect = signInWithPopup;
export const getRedirectResult = async () => null;
export const signOut = async () => { localStorage.removeItem(KEY); cbs.forEach(cb => cb(null)); };
