/* Planet Me · inicio de sesión con Google y sincronización (Firebase)
   Si firebase-config.js vale null, no hace nada y la app funciona solo en este dispositivo. */
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const UID_KEY = 'lifeos-sync-uid';
const BACKUP_KEY = 'lifeos-backup-before-sync';
const LISTS = ['tasks', 'activities', 'events', 'spaces', 'routines', 'dump', 'plan', 'log', 'lists', 'notes', 'expenses', 'habits'];

const state = { guard: null, backups: null, backupsOk: true, configured: false, ready: false, loading: true, user: null, status: 'idle', lastSync: 0, error: '', info: '', conflict: false };
const emit = () => window.dispatchEvent(new Event('lifesync'));
const Sync = { state, push() {}, async putTicket() { return false; }, async getTicket() { return null; }, async delTicket() {}, async signIn() {}, async signInEmail() {}, async resetPassword() {}, async resendVerification() {}, async checkVerified() {}, async signOut() {}, async resolve() {}, async deleteCloud() {} };
window.LifeSync = Sync;

const app = () => window.LifeApp;
const stamp = d => (d && d.meta && d.meta.updatedAt) || 0;
const noMeta = d => JSON.stringify({ ...d, meta: 0 });

function friendlyAuth(e) {
  const c = (e && e.code) || '';
  if (c === 'auth/unauthorized-domain') return 'Este dominio no está autorizado en Firebase (Authentication → Configuración → Dominios autorizados).';
  if (c === 'auth/operation-not-allowed') return 'Este método de acceso no está activado en Firebase (Authentication → Método de acceso).';
  if (c === 'auth/invalid-email') return 'Ese correo no parece correcto.';
  if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found' || c === 'auth/invalid-login-credentials') return 'Correo o contraseña incorrectos.';
  if (c === 'auth/email-already-in-use') return 'Ya hay una cuenta con ese correo. Prueba a entrar, o a crear otra con un correo distinto.';
  if (c === 'auth/weak-password') return 'La contraseña es demasiado corta: usa al menos 6 caracteres.';
  if (c === 'auth/too-many-requests') return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
  if (c === 'auth/requires-recent-login') return 'Por seguridad, vuelve a entrar y repite la acción.';
  if (c === 'auth/missing-password') return 'Escribe tu contraseña.';
  if (c === 'auth/network-request-failed') return 'Sin conexión. Inténtalo de nuevo cuando vuelvas a tener internet.';
  return `No se ha podido iniciar sesión${c ? ' (' + c + ')' : ''}.`;
}
function friendlyDb(e) {
  const c = (e && e.code) || '';
  if (c === 'permission-denied') return 'Firebase ha rechazado el acceso: revisa las reglas de Firestore.';
  if (c === 'unavailable') return 'Sin conexión con el servidor de Google.';
  return `Error al sincronizar${c ? ' (' + c + ')' : ''}.`;
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const BASE_KEY = 'planetme-sync-base'; // copia de lo último que este dispositivo y la nube tenían en común
const readBase = () => { try { return JSON.parse(localStorage.getItem(BASE_KEY)) || null; } catch { return null; } };
const writeBase = d => { try { localStorage.setItem(BASE_KEY, JSON.stringify(d)); } catch { /* sin espacio */ } };
function mergeHabit(l, c, preferLocal) { // dos dispositivos marcaron días distintos: se suman
  const [win, other] = preferLocal ? [l, c] : [c, l];
  return { ...win, skips: { ...(other.skips || {}), ...(win.skips || {}) }, ticks: { ...(other.ticks || {}), ...(win.ticks || {}) }, moves: { ...(other.moves || {}), ...(win.moves || {}) } };
}
function pick(k, b, l, c, preferLocal) { // un mismo elemento en ambos lados
  if (eq(l, c)) return l;
  if (b && eq(l, b)) return c; // solo cambió en la nube
  if (b && eq(c, b)) return l; // solo cambió aquí
  if (k === 'habits') return mergeHabit(l, c, preferLocal);
  return preferLocal ? l : c;
}
/* Fusión de tres vías por elemento: base = último estado común. Nada añadido en ningún dispositivo se pierde. */
function merge3(base, local, cloud) {
  base = base || {};
  const preferLocal = stamp(local) >= stamp(cloud);
  const out = JSON.parse(JSON.stringify(cloud));
  for (const k of LISTS) {
    const mp = arr => new Map((Array.isArray(arr) ? arr : []).filter(x => x && x.id != null).map(x => [String(x.id), x]));
    const bl = mp(base[k]), ll = mp(local[k]), cl = mp(cloud[k]), res = [];
    for (const [id, c] of cl) {
      const l = ll.get(id), b = bl.get(id);
      if (l) res.push(pick(k, b, l, c, preferLocal));
      else if (!b || !eq(c, b)) res.push(c); // borrado aquí solo si la nube no lo había cambiado
    }
    for (const [id, l] of ll) if (!cl.has(id)) { const b = bl.get(id); if (!b || !eq(l, b)) res.push(l); } // borrado en la nube solo si aquí no lo habías cambiado
    out[k] = res;
  }
  for (const k of new Set([...Object.keys(local), ...Object.keys(cloud)])) {
    if (k === 'meta' || k === 'sky' || k === 'taskArchive' || LISTS.includes(k)) continue;
    const l = local[k], c = cloud[k], b = base[k];
    out[k] = eq(l, c) ? l : (b !== undefined && eq(l, b)) ? c : (b !== undefined && eq(c, b)) ? l : (preferLocal ? l : c);
    if (out[k] === undefined) delete out[k];
  }
  const best = { ...((local.sky && local.sky.best) || {}) }; // las estrellas ganadas se conservan: gana el máximo de cada tipo
  for (const [wk, b] of Object.entries((cloud.sky && cloud.sky.best) || {})) { const o = best[wk] || {}; best[wk] = {}; for (const x of ['t', 'h', 'r', 'b']) best[wk][x] = Math.max(+o[x] || 0, +b[x] || 0); }
  out.sky = { best, seen: 0 };
  const arch = { ...((local.taskArchive) || {}) }; // tareas limpiadas: gana el mayor de cada semana
  for (const [wk, a] of Object.entries(cloud.taskArchive || {})) { const o = arch[wk] || {}; arch[wk] = { tp: Math.max(+o.tp || 0, +a.tp || 0), n: Math.max(+o.n || 0, +a.n || 0) }; }
  out.taskArchive = arch;
  out.meta = { updatedAt: Math.max(stamp(local), stamp(cloud)) };
  return out;
}
window.__merge3 = merge3;
const weight = d => LISTS.reduce((n, k) => n + (Array.isArray(d && d[k]) ? d[k].length : 0), 0);
/* freno: una bajada grande de golpe (más del 40 % de los elementos) nunca se aplica ni se sube sin confirmar */
const shrinks = (next, ref) => { const w = weight(ref); return w >= 12 && weight(next) < w * 0.6; };
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

async function main() {
  let cfg = null;
  try { cfg = (await import('./firebase-config.js')).default; } catch { /* sin configuración */ }
  if (!cfg || !cfg.apiKey) { state.loading = false; emit(); return; }
  state.configured = true;

  let A, F, auth, db;
  try {
    [A, F] = await Promise.all([import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
    const { initializeApp } = await import(SDK + 'firebase-app.js');
    const fb = initializeApp(cfg);
    auth = A.getAuth(fb);
    try { db = F.initializeFirestore(fb, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
    catch { db = F.getFirestore(fb); }
  } catch {
    state.loading = false; state.error = 'No se ha podido cargar el servicio de Google (¿sin conexión?).'; emit(); return;
  }
  state.ready = true;

  let ref = null, unsub = null, timer = null, dirty = false, cloudStamp = 0; // cloudStamp: sello de la nube que este dispositivo vio por última vez
  const adopt = d => { cloudStamp = stamp(d); writeBase(d); };
  const bumped = (merged, cloud) => { const same = eq(noMeta(merged), noMeta(cloud)); merged.meta = { updatedAt: same ? stamp(cloud) : Math.max(Date.now(), stamp(cloud) + 1) }; return same; };
  const parse = d => {
    try { const o = JSON.parse(d.json); o.meta = { updatedAt: d.updatedAt || stamp(o) }; return o; } catch { return null; }
  };
  const stopListening = () => { if (unsub) { unsub(); unsub = null; } };

  let backupDay = '';
  async function cloudBackup(cur, tag) { // una copia por día de lo que había en la nube antes de tocarlo
    if (!cur || !ref || (tag ? false : backupDay === dayKey()) || weight(cur) < 1) return;
    try {
      await F.setDoc(F.doc(db, 'users', state.user.uid, 'backups', tag ? dayKey() + '-' + tag : dayKey()), { json: JSON.stringify(cur), updatedAt: stamp(cur), v: 1 });
      if (!tag) backupDay = dayKey();
      state.backupsOk = true;
      const all = await F.getDocs(F.collection(db, 'users', state.user.uid, 'backups'));
      const ids = all.docs.map(x => x.id).sort();
      for (const id of ids.slice(0, Math.max(0, ids.length - 14))) await F.deleteDoc(F.doc(db, 'users', state.user.uid, 'backups', id));
    } catch { state.backupsOk = false; /* sin reglas para copias: la sincronización sigue igual */ }
  }
  async function upload(force) {
    if (!ref || state.conflict || (state.guard && !force)) return;
    timer = null;
    if (!navigator.onLine) { dirty = true; state.status = 'offline'; emit(); return; }
    let d = app().get();
    try {
      let cur = null;
      if (!force) { // antes de subir, mira si otro dispositivo cambió la nube: se fusiona en vez de pisar
        const snap = await F.getDoc(ref); cur = snap.exists() ? parse(snap.data()) : null;
        if (cur && stamp(cur) > cloudStamp && !eq(noMeta(cur), noMeta(d))) {
          backupLocal('Antes de fusionar con la nube');
          const merged = merge3(readBase(), d, cur); bumped(merged, cur);
          if (shrinks(merged, cur)) { state.guard = { dir: 'up', local: weight(merged), cloud: weight(cur), doc: merged, cur }; state.status = 'guard'; await cloudBackup(cur, 'previo'); emit(); return; }
          app().apply(merged); d = app().get(); adopt(cur);
        } else if (cur && stamp(cur) >= stamp(d) && !eq(noMeta(cur), noMeta(d))) { // reloj atrasado: el cambio es nuestro y debe ser el más nuevo
          d.meta = { updatedAt: stamp(cur) + 1 }; app().apply(d); d = app().get();
        } else if (cur && eq(noMeta(cur), noMeta(d))) { adopt(cur); dirty = false; state.status = 'ok'; state.lastSync = Date.now(); state.error = ''; emit(); return; }
        if (cur && shrinks(d, cur)) { state.guard = { dir: 'up', local: weight(d), cloud: weight(cur), doc: d, cur }; state.status = 'guard'; await cloudBackup(cur, 'previo'); emit(); return; }
        await cloudBackup(cur);
      }
      const updatedAt = stamp(d) || Date.now();
      await F.setDoc(ref, { json: JSON.stringify(d), updatedAt, v: 1 });
      adopt(d); dirty = false; state.guard = null; state.status = 'ok'; state.lastSync = Date.now(); state.error = '';
    } catch (e) { state.status = 'error'; state.error = friendlyDb(e); }
    emit();
  }
  Sync.push = () => {
    if (!ref || state.conflict || state.guard) return;
    clearTimeout(timer); state.status = 'syncing'; emit();
    timer = setTimeout(upload, 800);
  };
  window.addEventListener('online', () => { if (dirty) upload(); });

  function listen() {
    stopListening();
    unsub = F.onSnapshot(ref, snap => {
      if (snap.metadata.hasPendingWrites || !snap.exists() || state.conflict) return;
      const cloud = parse(snap.data());
      if (!cloud || stamp(cloud) <= cloudStamp) return; // ya lo conocemos (también nuestras propias subidas)
      const local = app().get();
      if (eq(noMeta(local), noMeta(cloud))) { adopt(cloud); return; }
      const merged = merge3(readBase(), local, cloud), same = bumped(merged, cloud);
      if (shrinks(merged, local)) { state.guard = { dir: 'down', local: weight(local), cloud: weight(merged), doc: merged, cur: cloud }; state.status = 'guard'; cloudStamp = stamp(cloud); emit(); return; }
      adopt(cloud); app().apply(merged); state.lastSync = Date.now(); state.error = '';
      if (same) state.status = 'ok'; else { state.status = 'syncing'; clearTimeout(timer); timer = setTimeout(upload, 800); }
      emit();
    }, e => { state.status = 'error'; state.error = friendlyDb(e); emit(); });
  }

  const backupLocal = why => { try { localStorage.setItem(BACKUP_KEY, JSON.stringify(app().get())); } catch { /* sin espacio */ } if (app().snap) app().snap(why || 'Antes de sincronizar'); };

  async function start(uid) {
    state.status = 'syncing'; state.error = ''; state.conflict = false; emit();
    ref = F.doc(db, 'users', uid);
    let snap;
    try { snap = await F.getDoc(ref); } catch (e) { state.status = 'error'; state.error = friendlyDb(e); emit(); ref = null; return; }
    const local = app().get();
    const cloud = snap.exists() ? parse(snap.data()) : null;
    let knownDevice = false;
    try { knownDevice = localStorage.getItem(UID_KEY) === uid; } catch { /* ignorar */ }

    if (!snap.exists() || (snap.exists() && !cloud)) {
      await upload();
    } else if (app().pristine()) {
      app().apply(cloud); adopt(cloud); state.status = 'ok'; state.lastSync = Date.now();
    } else if (noMeta(local) === noMeta(cloud)) {
      adopt(cloud); state.status = 'ok'; state.lastSync = Date.now();
    } else if (knownDevice) { // este dispositivo ya estaba sincronizado con esta cuenta: se fusiona lo de ambos lados
      backupLocal('Antes de sincronizar');
      const merged = merge3(readBase(), local, cloud), same = bumped(merged, cloud);
      if (shrinks(merged, local)) { state.guard = { dir: 'down', local: weight(local), cloud: weight(merged), doc: merged, cur: cloud }; state.status = 'guard'; cloudStamp = stamp(cloud); }
      else { adopt(cloud); app().apply(merged);
      if (same) { state.status = 'ok'; state.lastSync = Date.now(); } else await upload(); }
    } else {
      state.conflict = true; state.status = 'idle';
    }
    try { localStorage.setItem(UID_KEY, uid); } catch { /* ignorar */ }
    listen(); emit();
  }

  Sync.signIn = async () => {
    state.error = ''; state.info = ''; emit();
    const provider = new A.GoogleAuthProvider();
    try { await A.signInWithPopup(auth, provider); }
    catch (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        try { await A.signInWithRedirect(auth, provider); return; } catch (e2) { e = e2; }
      }
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') state.error = friendlyAuth(e);
      emit();
    }
  };

  Sync.signInEmail = async (email, password, create) => { // acceso sin Google: correo y contraseña
    state.error = ''; state.info = ''; emit();
    try {
      const cred = await (create ? A.createUserWithEmailAndPassword : A.signInWithEmailAndPassword)(auth, String(email).trim(), password);
      const u = (cred && cred.user) || auth.currentUser;
      if (create && u) { try { await A.sendEmailVerification(u); state.info = 'Te hemos enviado un correo para verificar tu cuenta. Mira también el spam.'; emit(); } catch { /* se puede reenviar desde Ajustes */ } }
      return true;
    }
    catch (e) { state.error = friendlyAuth(e); emit(); return false; }
  };
  const SENT = 'Si hay una cuenta con ese correo, te hemos enviado un enlace para cambiar la contraseña. Mira también el spam.';
  Sync.resetPassword = async email => {
    state.error = ''; state.info = ''; emit();
    if (!String(email).trim()) { state.error = 'Escribe tu correo arriba y vuelve a pulsar.'; emit(); return; }
    try { await A.sendPasswordResetEmail(auth, String(email).trim()); state.info = SENT; }
    catch (e) { const c = e && e.code; if (c === 'auth/invalid-email' || c === 'auth/network-request-failed') state.error = friendlyAuth(e); else state.info = SENT; } // no se revela si el correo existe
    emit();
  };

  Sync.resolve = async choice => {
    if (!ref || !state.conflict) return;
    let cloud;
    try { cloud = parse((await F.getDoc(ref)).data()); } catch (e) { state.error = friendlyDb(e); emit(); return; }
    if (!cloud) { state.error = 'No se han podido leer los datos de la nube.'; emit(); return; }
    backupLocal('Antes de resolver el conflicto');
    const local = JSON.parse(JSON.stringify(app().get()));
    const next = choice === 'cloud' ? cloud : choice === 'local' ? local : merge3(null, local, cloud);
    if (choice !== 'cloud') next.meta = { updatedAt: Math.max(Date.now(), stamp(cloud) + 1) };
    state.conflict = false;
    app().apply(next);
    if (choice !== 'cloud') { cloudStamp = stamp(cloud); await upload(true); } else { adopt(cloud); state.status = 'ok'; state.lastSync = Date.now(); }
    emit();
  };

  Sync.resolveGuard = async choice => { // 'accept': se acepta el cambio grande · 'keep': se descarta
    const g = state.guard; if (!g || !ref) return;
    backupLocal('Antes de resolver el aviso de pérdida de datos');
    if (g.dir === 'up') {
      if (choice === 'accept') { state.guard = null; app().apply(g.doc); await upload(true); }
      else { state.guard = null; const c = JSON.parse(JSON.stringify(g.cur)); c.meta = { updatedAt: Math.max(Date.now(), stamp(g.cur) + 1) }; app().apply(c); adopt(g.cur); state.status = 'ok'; state.lastSync = Date.now(); }
    } else if (choice === 'accept') { state.guard = null; adopt(g.cur); app().apply(g.doc); state.status = 'ok'; state.lastSync = Date.now(); }
    else { state.guard = null; const l = JSON.parse(JSON.stringify(app().get())); l.meta = { updatedAt: Math.max(Date.now(), stamp(g.cur) + 1) }; app().apply(l); cloudStamp = stamp(g.cur); await cloudBackup(g.cur, 'previo'); await upload(true); }
    emit();
  };
  /* Fotos de tickets: un documento por foto (JPEG ya comprimido en base64) en users/{uid}/tickets */
  const tkRef = id => F.doc(db, 'users', state.user.uid, 'tickets', String(id));
  Sync.putTicket = async (id, img) => { if (!ref || !state.user) return false; try { await F.setDoc(tkRef(id), { img, v: 1, updatedAt: Date.now() }); return true; } catch { return false; } };
  Sync.getTicket = async id => { if (!ref || !state.user) return null; try { const s = await F.getDoc(tkRef(id)); return s.exists() ? (s.data().img || null) : null; } catch { return null; } };
  Sync.delTicket = async id => { if (!ref || !state.user) return; try { await F.deleteDoc(tkRef(id)); } catch { /* sin conexión: se queda en la nube */ } };
  Sync.listBackups = async () => {
    if (!ref) return; state.backups = null; emit();
    try { const all = await F.getDocs(F.collection(db, 'users', state.user.uid, 'backups')); state.backups = all.docs.map(x => ({ id: x.id, updatedAt: (x.data() || {}).updatedAt || 0 })).sort((a, b) => b.id.localeCompare(a.id)); state.backupsOk = true; }
    catch { state.backups = []; state.backupsOk = false; }
    emit();
  };
  Sync.restoreBackup = async id => {
    if (!ref) return;
    try {
      const snap = await F.getDoc(F.doc(db, 'users', state.user.uid, 'backups', id)), old = snap.exists() ? parse(snap.data()) : null;
      if (!old) { state.error = 'No se ha podido leer esa copia.'; emit(); return; }
      backupLocal('Antes de restaurar una copia de la nube');
      const cur = await F.getDoc(ref); const cd = cur.exists() ? parse(cur.data()) : null;
      if (cd) await cloudBackup(cd, 'previo');
      old.meta = { updatedAt: Math.max(Date.now(), stamp(cd) + 1) };
      state.guard = null; app().apply(old); cloudStamp = stamp(cd); await upload(true);
    } catch (e) { state.error = friendlyDb(e); emit(); }
  };
  Sync.signOut = async clearLocal => {
    if (ref && !state.conflict && timer) { clearTimeout(timer); await upload(); }
    if (clearLocal && (state.conflict || state.status !== 'ok')) {
      clearLocal = false; // quedan cambios sin subir: no se borra nada de este dispositivo
      state.error = 'No se han borrado los datos de este dispositivo porque tenían cambios sin subir a la nube.';
    }
    stopListening(); ref = null;
    await A.signOut(auth);
    if (clearLocal) { try { localStorage.removeItem(UID_KEY); } catch { /* ignorar */ } app().reset(); }
    emit();
  };

  Sync.deleteCloud = async () => {
    if (!ref) return;
    stopListening(); clearTimeout(timer);
    try { const ts = await F.getDocs(F.collection(db, 'users', state.user.uid, 'tickets')); for (const d of ts.docs) await F.deleteDoc(d.ref); } catch { /* sin fotos o sin reglas */ }
    try { const bs = await F.getDocs(F.collection(db, 'users', state.user.uid, 'backups')); for (const d of bs.docs) await F.deleteDoc(d.ref); } catch { /* sin copias o sin reglas */ }
    try { await F.deleteDoc(ref); } catch (e) { state.error = friendlyDb(e); emit(); listen(); return; }
    ref = null;
    try { localStorage.removeItem(UID_KEY); } catch { /* ignorar */ }
    try { if (auth.currentUser) await A.deleteUser(auth.currentUser); } catch { /* pide volver a entrar: se cierra sesión igualmente */ }
    try { await A.signOut(auth); } catch { /* ya cerrada */ }
    state.info = 'Se han borrado tus datos de la nube.'; emit();
  };

  A.getRedirectResult(auth).catch(e => { state.error = friendlyAuth(e); emit(); });
  const needsVerify = u => !!u && !u.emailVerified && (u.providerData || []).some(p => p.providerId === 'password'); // correo+contraseña sin verificar
  const onUser = async user => {
    state.loading = false;
    state.user = user ? { uid: user.uid, name: user.displayName || '', email: user.email || '', photo: user.photoURL || '', verified: !needsVerify(user) } : null;
    stopListening(); ref = null;
    if (user && !needsVerify(user)) await start(user.uid); // sin verificar el correo no se sincroniza nada
    else { state.status = 'idle'; state.conflict = false; }
    emit();
  };
  A.onAuthStateChanged(auth, onUser);
  Sync.resendVerification = async () => {
    state.error = ''; state.info = ''; emit();
    try { if (auth.currentUser) await A.sendEmailVerification(auth.currentUser); state.info = 'Te hemos enviado un correo para verificar tu cuenta. Mira también el spam.'; }
    catch (e) { state.error = e && e.code === 'auth/too-many-requests' ? friendlyAuth(e) : friendlyAuth(e); }
    emit();
  };
  Sync.checkVerified = async () => {
    state.error = ''; state.info = ''; emit();
    try { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); } catch (e) { state.error = friendlyAuth(e); emit(); return; }
    if (needsVerify(auth.currentUser)) { state.error = 'Todavía no está verificado. Abre el enlace del correo y vuelve a pulsar.'; emit(); return; }
    await onUser(auth.currentUser);
  };
}
main().catch(() => { state.loading = false; emit(); });
