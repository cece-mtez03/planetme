/* Planet Me · inicio de sesión con Google y sincronización (Firebase)
   Si firebase-config.js vale null, no hace nada y la app funciona solo en este dispositivo. */
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const UID_KEY = 'lifeos-sync-uid';
const BACKUP_KEY = 'lifeos-backup-before-sync';
const LISTS = ['tasks', 'activities', 'events', 'spaces', 'routines', 'dump', 'plan', 'log', 'lists', 'notes', 'expenses', 'habits'];

const state = { configured: false, ready: false, loading: true, user: null, status: 'idle', lastSync: 0, error: '', info: '', conflict: false };
const emit = () => window.dispatchEvent(new Event('lifesync'));
const Sync = { state, push() {}, async signIn() {}, async signInEmail() {}, async resetPassword() {}, async resendVerification() {}, async checkVerified() {}, async signOut() {}, async resolve() {}, async deleteCloud() {} };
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
function merge(local, cloud) { // une por id; si un elemento está en ambos, gana el de la nube
  const out = JSON.parse(JSON.stringify(cloud));
  for (const k of LISTS) {
    out[k] = Array.isArray(out[k]) ? out[k] : [];
    const seen = new Set(out[k].map(x => String(x.id)));
    for (const x of local[k] || []) if (!seen.has(String(x.id))) out[k].push(x);
  }
  const best = { ...((local.sky && local.sky.best) || {}) }; // las estrellas ganadas se conservan: gana el máximo de cada tipo
  for (const [wk, b] of Object.entries((cloud.sky && cloud.sky.best) || {})) { const o = best[wk] || {}; best[wk] = {}; for (const x of ['t', 'h', 'r', 'b']) best[wk][x] = Math.max(+o[x] || 0, +b[x] || 0); }
  out.sky = { best, seen: 0 };
  const arch = { ...((local.taskArchive) || {}) }; // tareas limpiadas: gana el mayor de cada semana
  for (const [wk, a] of Object.entries(cloud.taskArchive || {})) { const o = arch[wk] || {}; arch[wk] = { tp: Math.max(+o.tp || 0, +a.tp || 0), n: Math.max(+o.n || 0, +a.n || 0) }; }
  out.taskArchive = arch;
  return out;
}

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

  let ref = null, unsub = null, timer = null, dirty = false;
  const parse = d => {
    try { const o = JSON.parse(d.json); o.meta = { updatedAt: d.updatedAt || stamp(o) }; return o; } catch { return null; }
  };
  const stopListening = () => { if (unsub) { unsub(); unsub = null; } };

  async function upload() {
    if (!ref || state.conflict) return;
    timer = null;
    if (!navigator.onLine) { dirty = true; state.status = 'offline'; emit(); return; }
    const d = app().get();
    const updatedAt = stamp(d) || Date.now();
    try {
      await F.setDoc(ref, { json: JSON.stringify(d), updatedAt, v: 1 });
      dirty = false; state.status = 'ok'; state.lastSync = Date.now(); state.error = '';
    } catch (e) { state.status = 'error'; state.error = friendlyDb(e); }
    emit();
  }
  Sync.push = () => {
    if (!ref || state.conflict) return;
    clearTimeout(timer); state.status = 'syncing'; emit();
    timer = setTimeout(upload, 800);
  };
  window.addEventListener('online', () => { if (dirty) upload(); });

  function listen() {
    stopListening();
    unsub = F.onSnapshot(ref, snap => {
      if (snap.metadata.hasPendingWrites || !snap.exists() || state.conflict) return;
      const cloud = parse(snap.data());
      if (cloud && stamp(cloud) > stamp(app().get())) {
        app().apply(cloud); state.status = 'ok'; state.lastSync = Date.now(); state.error = ''; emit();
      }
    }, e => { state.status = 'error'; state.error = friendlyDb(e); emit(); });
  }

  const backupLocal = () => { try { localStorage.setItem(BACKUP_KEY, JSON.stringify(app().get())); } catch { /* sin espacio */ } };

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
      app().apply(cloud); state.status = 'ok'; state.lastSync = Date.now();
    } else if (noMeta(local) === noMeta(cloud)) {
      state.status = 'ok'; state.lastSync = Date.now();
    } else if (knownDevice) { // este dispositivo ya estaba sincronizado con esta cuenta: gana lo más reciente
      if (stamp(cloud) > stamp(local)) { backupLocal(); app().apply(cloud); state.status = 'ok'; state.lastSync = Date.now(); }
      else await upload();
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
    backupLocal();
    const local = JSON.parse(JSON.stringify(app().get()));
    const next = choice === 'cloud' ? cloud : choice === 'local' ? local : merge(local, cloud);
    if (choice !== 'cloud') next.meta = { updatedAt: Math.max(Date.now(), stamp(cloud) + 1) };
    state.conflict = false;
    app().apply(next);
    if (choice !== 'cloud') await upload(); else { state.status = 'ok'; state.lastSync = Date.now(); }
    emit();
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
