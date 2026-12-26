'use strict';
function addSession(id, min) {
  const t = byId(data.tasks, id); if (!t || !(min > 0)) return;
  (t.sessions = t.sessions || []).push({ date: today(), min: Math.round(min) }); ui.taskWork = null; save(); render(); toast(`Apuntado: ${dur(Math.round(min))} en «${t.name}». Sigue pendiente.`);
}
function setActual(id, min) {
  const t = byId(data.tasks, id); if (!t || !(min > 0)) return;
  t.actual = Math.round(min); ui.askTime = null; save(); render();
  const h = taskHistory(t.name, t.id); toast(h ? `Apuntado. ${histText(h)}.` : 'Apuntado. La próxima vez te diré cuánto sueles tardar.');
}
const actions = {
  go: id => page(id),
  'settings-sec': id => { ui.settingsSec = id || null; render(); window.scrollTo({ top: 0 }); },
  'settings-back': () => page(ui.prev && ui.prev !== 'settings' ? ui.prev : 'today'),
  'onb-back': () => { onbPrev(); render(); window.scrollTo({ top: 0 }); },
  'onb-restart': () => { ui.onb = { step: 0, rerun: true }; page('today'); window.scrollTo({ top: 0 }); },
  'onb-finish': () => finishOnboarding(),
  'task-view': id => { ui.taskView = id === 'days' ? 'days' : 'spaces'; try { localStorage.setItem('planetme-tview', ui.taskView); } catch (e) {} render(); },
  'capture-open': () => openCapture(),
  'add-open': id => { ui.addOpen = same(ui.addOpen, id) ? null : id; if (ui.addOpen === 'tasks' && !ui.keepNewSpace) ui.newTaskSpace = ''; ui.keepNewSpace = false; render(); const p = $('#add-panel'); if (p) { p.scrollIntoView({ behavior: 'smooth', block: 'center' }); const i = p.querySelector('input:not([type=hidden])'); if (i) i.focus({ preventScroll: true }); } },
  'plan-dup': id => { const p = byId(data.plan, id); if (!p) return; const c = { ...p, id: uid(), done: false }; delete c.series; delete c.rep; delete c.repEnd; delete c.realMin; delete c.planMin; data.plan.push(c); ui.calEdit = c.id; ui.calRoutine = null; ui.slot = null; ui.editRoutine = null; save(); render(); toast('Plan duplicado: cambia la fecha y guarda'); const q = $('#cal-panel'); if (q) q.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'add-close': () => { ui.addOpen = null; ui.editExp = null; if (typeof pendingTicket !== 'undefined' && pendingTicket) { URL.revokeObjectURL(pendingTicket.url); pendingTicket = null; } render(); },
  'tab-settings': id => { ui.prev = ui.view; page('settings'); ui.settingsSec = id; render(); window.scrollTo({ top: 0 }); },
  'cal-day': id => { ui.calDay = +id; render(); },
  'day-off': (id, b) => { const l = data.settings.daysOff || (data.settings.daysOff = []), d = b.dataset.ds, i = l.indexOf(d); if (i >= 0) l.splice(i, 1); else l.push(d); save(); render(); toast(i >= 0 ? 'Día normal otra vez' : 'Día libre: ese día no cuenta tu trabajo ✓'); },
  'dayoff-del': (id, b) => { const f = b.dataset.from, t = b.dataset.to; data.settings.daysOff = (data.settings.daysOff || []).filter(d => d < f || d > t); save(); render(); },
  'del-brush': id => { const r = byId(data.routines, id); if (!r) return; const k = norm(r.name); data.routines = data.routines.filter(x => norm(x.name) !== k); ui.editRoutine = null; ui.rtOpen = null; save(); render(); },
  'rt-toggle': (id, b) => { ui.rtOpen = ui.rtOpen === b.dataset.k ? null : b.dataset.k; render(); },
  'tr-add': (id, b) => {
    const k = b.dataset.k, d = +b.dataset.dow, meta = typeMeta(k), map = typeMap(k); if (!meta) return;
    const last = map[d][map[d].length - 1], s0 = last ? Math.min(toMin(last.end), 1320) : 540;
    map[d].push({ start: fmtMin(s0), end: fmtMin(Math.min(s0 + (last ? 60 : 480), 1439)) });
    typeSave(k, map, meta); save(); render();
  },
  'tr-del': (id, b) => { const k = b.dataset.k, map = typeMap(k), meta = typeMeta(k); if (!meta) return; map[+b.dataset.dow].splice(+b.dataset.i, 1); typeSave(k, map, meta); if (!typeRoutines(k).length) ui.rtOpen = null; save(); render(); },
  'tr-copy': (id, b) => { const k = b.dataset.k, d = +b.dataset.dow, map = typeMap(k), meta = typeMeta(k); if (!meta) return; [1, 2, 3, 4, 5].forEach(x => { map[x] = map[d].map(r => ({ ...r })); }); typeSave(k, map, meta); save(); render(); toast('Copiado de lunes a viernes ✓'); },
  'exp-prev': () => { ui.expMonth = (ui.expMonth || 0) - 1; render(); },
  'exp-next': () => { ui.expMonth = (ui.expMonth || 0) + 1; render(); },
  'exp-now': () => { ui.expMonth = 0; render(); },
  'edit-exp': id => { const x = byId(data.expenses, id); if (!x) { ui.editExp = same(ui.editExp, id) ? null : id; render(); return; } ui.editExp = id; ui.addOpen = x.inc ? 'income' : 'expenses'; render(); const el = $('#add-panel'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  'exp-cancel': () => { ui.editExp = null; render(); },
  'del-exp': id => { const fx = byId(data.expenses, id); if (fx && fx.fix) { const fs = fixList().find(s => same(s.id, fx.fix)); if (fs) (fs.skip = fs.skip || []).push(String(fx.date).slice(0, 7)); } setTimeout(() => { if (!byId(data.expenses, id)) { tkDel(id); if (tkCloud()) tkCloud().delTicket(id); } }, 9000); data.expenses = data.expenses.filter(x => !same(x.id, id)); ui.editExp = null; save(); render(); },
  'exp-clear-plan': id => { const p = byId(data.plan, id); if (p) { delete p.cost; delete p.cat; } ui.editExp = null; save(); render(); },
  'recap-prev': () => { ui.recapOff = Math.min(0, ui.recapOff || 0) - 1; render(); },
  'recap-next': () => { ui.recapOff = Math.min(0, (ui.recapOff || 0) + 1); render(); },
  'recap-now': () => { ui.recapOff = 0; render(); },
  'tpl-apply': id => {
    const t = allTpls().find(x => String(x.id) === String(id)); if (!t) return;
    const snap = JSON.stringify(data);
    data.routines = t.routines.map(r => ({ id: uid(), name: r.name, color: r.color, work: !!r.work, days: [...r.days], start: r.start, end: r.end, over: {} }));
    ui.rtOpen = null; ui.editRoutine = null; save(); render();
    toast(`Horario «${t.name}» puesto ✓`, () => { data = normalize(JSON.parse(snap)); save(); render(); });
  },
  'tpl-del': id => { data.settings.weekTemplates = userTpls().filter(t => String(t.id) !== String(id)); save(); render(); },
  'wipe-all': async () => {
    const L = window.LifeSync, signed = !!(L && L.state.user);
    const t = prompt(`Vas a borrar TODOS tus datos de ${signed ? 'este dispositivo y de la nube' : 'este dispositivo'}. No se puede deshacer.\n\nSi quieres conservar una copia, cancela y usa «Exportar mis datos» antes.\n\nPara confirmar, escribe BORRAR:`);
    if (!t || !['BORRAR', 'DELETE'].includes(t.trim().toUpperCase())) return;
    if (signed) {
      L.state.error = ''; await L.deleteCloud();
      if (L.state.error) { alert('No se han podido borrar los datos de la nube: ' + L.state.error + '\nNo se ha borrado nada de este dispositivo. Inténtalo de nuevo con conexión.'); return; }
    }
    try { ['lifeos-sync-uid', 'lifeos-backup-before-sync', HIDE_SIGNIN_KEY].forEach(k => localStorage.removeItem(k)); } catch {}
    window.LifeApp.reset(); toast('Todos tus datos se han borrado.');
  },
  'wd-dismiss': () => { data.settings.windDownSeen = today(); save(); render(); },
  'wd-tomorrow': () => { const tm = addDaysYmd(1); data.tasks.forEach(t => { if (!t.done && t.date === today()) t.date = tm; }); data.settings.windDownSeen = today(); save(); render(); toast('Lo pendiente pasa a mañana. Hasta ahí llegaba hoy ☾'); },
  'wd-pick': () => { ui.wdPick = true; render(); },
  'wd-pick-cancel': () => { ui.wdPick = false; render(); },
  'wd-rest': id => {
    const a = id ? byId(data.activities, id) : null, len = a ? Math.max(5, +a.minutes || 20) : 30;
    const n = new Date(), now = Math.ceil((n.getHours() * 60 + n.getMinutes()) / 5) * 5, st = Math.ceil(nextFree(today(), now, len) / 5) * 5, en = Math.min(st + len, 1439);
    ui.wdPick = false;
    if (planConflict(today(), '', st, en)) { save(); render(); toast('No hay hueco para eso ahora. Prueba con algo más corto.'); return; }
    data.plan.push({ id: uid(), date: today(), start: fmtMin(st), end: fmtMin(en), kind: 'rest', refId: a ? a.id : '', text: a ? a.name : 'Descansar un rato', done: false });
    data.settings.windDownSeen = today(); save(); render(); toast('Descanso en tu agenda. Sin pantallas, si puedes ☾');
  },
  'plan-tomorrow': id => {
    const pl = byId(data.plan, id); if (!pl) return;
    const len = toMin(pl.end) - toMin(pl.start), d = parseYmd(pl.date); d.setDate(d.getDate() + 1);
    const nd = ymd(d); let st = toMin(pl.start);
    if (planConflict(nd, pl.id, st, st + len)) st = Math.ceil(nextFree(nd, st, len) / 5) * 5;
    const bad = planConflict(nd, pl.id, st, st + len);
    if (bad) { toast('Mañana no cabe: ' + bad); return; }
    pl.date = nd; pl.start = fmtMin(st); pl.end = fmtMin(st + len); pl.done = false;
    save(); render(); toast(`Pasado a mañana a las ${pl.start}`);
  },
  'rest-starters': () => {
    REST_STARTERS.forEach(([name, minutes]) => { if (!data.activities.some(a => a.name.toLowerCase() === name.toLowerCase())) data.activities.push({ id: uid(), name, stack: REST_CAT, minutes, energy: 'Baja', tags: '', goal: 0 }); });
    save(); render();
  },
  'ro-move': (id, b) => {
    const it = b.closest('[data-ro-item]'), box = it && it.closest('[data-ro]'); if (!box) return;
    const ids = [...box.querySelectorAll('[data-ro-item]')].map(n => n.dataset.roItem), k = ids.indexOf(it.dataset.roItem), j = k + (+b.dataset.dir);
    const fixed = ids.filter(x => x === REST_CAT).length;
    if (k < 0 || j < 0 || j >= ids.length - fixed) return;
    [ids[k], ids[j]] = [ids[j], ids[k]];
    (reorderApply[box.dataset.ro] || (() => {}))(ids); save(); render();
    const nb = $(`[data-ro="${box.dataset.ro}"] [data-ro-item="${CSS.escape(it.dataset.roItem)}"] [data-dir="${b.dataset.dir}"]`); if (nb) nb.focus();
  },
  'task-move': (id, b) => {
    const t = byId(data.tasks, id); if (!t || t.done) return;
    const pend = spaceList(byId(data.spaces, t.spaceId) || null).filter(x => !x.done), k = pend.indexOf(t), j = k + (+b.dataset.dir);
    if (k < 0 || j < 0 || j >= pend.length) return;
    pend.forEach((x, i) => { x.ord = i; }); [pend[k].ord, pend[j].ord] = [pend[j].ord, pend[k].ord];
    save(); render();
    const nb = $(`[data-act="task-move"][data-id="${CSS.escape(String(id))}"][data-dir="${b.dataset.dir}"]`); if (nb) nb.focus();
  },
  'task-auto': id => { spaceList(byId(data.spaces, id) || null).forEach(t => { delete t.ord; }); save(); render(); },
  'task-check': id => { ui.taskMenu = null; const c = document.querySelector(`input[data-task="${CSS.escape(String(id))}"]`); if (c) c.click(); },
  'task-plan-now': id => {
    const t = byId(data.tasks, id), sl = t && taskSlot(t); if (!sl) return;
    data.plan.push({ id: uid(), date: today(), start: fmtMin(sl.st), end: fmtMin(sl.en), kind: 'task', refId: t.id, text: t.name, done: false });
    ui.taskMenu = null; save(); render(); toast(`«${t.name}» está en tu agenda de hoy de ${fmtMin(sl.st)} a ${fmtMin(sl.en)}.`);
  },
  'task-menu': id => { ui.taskMenu = same(ui.taskMenu, id) ? null : id; ui.taskPlan = null; render(); },
  'hobby-menu': id => { ui.hobbyMenu = same(ui.hobbyMenu, id) ? null : id; render(); },
  'del-task': id => { ui.taskMenu = null; data.tasks = data.tasks.filter(t => !same(t.id, id)); save(); render(); },
  'open-cats': () => { ui.prev = ui.view; page('settings'); ui.settingsSec = 'cats'; render(); },
  'cat-vis': id => { const l = data.settings.hideTaskCats || []; data.settings.hideTaskCats = l.some(x => same(x, id)) ? l.filter(x => !same(x, id)) : [...l, id]; save(); render(); },
  'cat-edit': id => { ui.catEdit = same(ui.catEdit, id) ? null : id; render(); },
  'cat-merge': id => { const to = $('#cat-merge-to'); if (!to || !to.value) return; const a = byId(data.spaces, id), b = byId(data.spaces, to.value); if (!a || !b) return; if (!confirm(`¿Unir «${a.name}» con «${b.name}»? Sus tareas, planes y gastos pasarán a «${b.name}».`)) return; mergeSpaces(a.id, b.id); ui.catEdit = null; save(); render(); },
  'hcat-merge': name => { const to = $('#cat-merge-to'); if (!to || !to.value) return; if (!confirm(`¿Unir «${name}» con «${to.value}»? Sus hobbies pasarán a «${to.value}».`)) return; mergeHobbyCat(name, to.value); ui.catEdit = null; save(); render(); },
  'hcat-del': name => { const n = data.activities.filter(a => a.stack === name).length; if (!confirm(`¿Eliminar la categoría «${name}»${n ? ` y sus ${n} hobbies` : ''}? Para conservar los hobbies, únela antes con otra.`)) return; const ids = data.activities.filter(a => a.stack === name).map(a => a.id); data.activities = data.activities.filter(a => a.stack !== name); data.plan = data.plan.filter(p => !(p.kind === 'hobby' && ids.some(i => same(i, p.refId)))); const st = data.settings; st.catOrder = (st.catOrder || []).filter(x => x !== name); st.hideCats = (st.hideCats || []).filter(x => x !== name); if (st.catColors) delete st.catColors[name]; ui.catEdit = null; save(); render(); },
  'space-edit': id => { ui.editSpace = same(ui.editSpace, id) ? null : id; render(); },
  'add-to-space': id => { ui.newTaskSpace = id; ui.addOpen = 'tasks'; render(); const p = $('#add-panel'); if (p) { p.scrollIntoView({ behavior: 'smooth', block: 'center' }); const i = p.querySelector('[name=name]'); if (i) i.focus({ preventScroll: true }); } },
  'del-space': id => {
    const s = byId(data.spaces, id); if (!s) return;
    if (!confirm(`¿Eliminar la categoría «${s.name}»? Sus tareas se mantienen, pero sin categoría.`)) return;
    ui.editSpace = null; ui.catEdit = null; deleteSpace(s);
    save(); render();
  },
  'edit-activity': id => { ui.hobbyMenu = null; ui.editActivity = id; render(); },
  'cancel-edit': () => { ui.editActivity = null; ui.newStack = null; render(); },
  'onb-lang': id => { const l = id === 'en' ? 'en' : 'es'; setLang(l); if (l !== LANG) { location.reload(); return; } if (ui.onb) ui.onb.step = 0; render(); window.scrollTo({ top: 0 }); },
  'auth-verified': () => window.LifeSync && window.LifeSync.checkVerified(),
  'auth-resend': () => window.LifeSync && window.LifeSync.resendVerification(),
  'auth-email-open': () => { ui.emailForm = true; render(); },
  'onb-email': () => { ui.emailForm = true; if (ui.onb) { ui.onb.step = ONB_LAST; } render(); },
  'auth-mode': () => { ui.authMode = ui.authMode === 'up' ? 'in' : 'up'; if (window.LifeSync) { window.LifeSync.state.error = ''; window.LifeSync.state.info = ''; } render(); },
  'auth-reset': () => { const f = document.querySelector('.email-auth'); ui.authEmail = f ? f.email.value : ''; window.LifeSync && window.LifeSync.resetPassword(ui.authEmail); },
  'sync-signin': () => window.LifeSync && window.LifeSync.signIn(),
  'signin-dismiss': () => { try { localStorage.setItem(HIDE_SIGNIN_KEY, '1'); } catch {} render(); },
  'sync-signout': () => {
    if (!window.LifeSync) return;
    const clear = confirm('¿Quieres borrar también los datos de este dispositivo? Seguirán guardados en tu cuenta.\n\nAceptar: borrarlos de aquí.\nCancelar: conservarlos en este dispositivo.');
    window.LifeSync.signOut(clear);
  },
  'sync-guard': id => { if (window.LifeSync) window.LifeSync.resolveGuard(id); },
  'sync-backups': () => { ui.bkOpen = true; if (window.LifeSync) window.LifeSync.listBackups(); },
  'sync-restore': id => { if (confirm('Vas a restaurar esta copia de la nube en todos tus dispositivos. Lo que hay ahora se guarda antes como copia.') && window.LifeSync) window.LifeSync.restoreBackup(id); },
  'sync-resolve': id => window.LifeSync && window.LifeSync.resolve(id),
  'sync-delete': () => {
    if (window.LifeSync && confirm('¿Borrar tus datos de la nube y cerrar sesión? Los datos de este dispositivo no se tocan.')) window.LifeSync.deleteCloud();
  },
  'list-menu': id => { ui.listMenu = same(ui.listMenu, id) ? null : id; render(); },
  'list-edit': id => { ui.listMenu = null; ui.editList = id; render(); },
  'list-edit-cancel': () => { ui.editList = null; render(); },
  'list-ideas': id => { ui.listMenu = null; ui.listIdeas = ui.listIdeas || {}; ui.listIdeas[id] = !ui.listIdeas[id]; render(); },
  'list-idea': (id, b) => { const l = byId(data.lists, id); if (!l) return; l.items.push({ id: uid(), text: b.dataset.text, done: false }); listRemember(l, b.dataset.text); save(); render(); },
  'list-tpl-save': id => {
    ui.listMenu = null;
    const l = byId(data.lists, id); if (!l || !l.items.length) return;
    const nm = l.name.trim(), items = [...new Map(l.items.map(i => i.text.trim()).filter(Boolean).map(t => [t.toLowerCase(), t])).values()];
    data.settings.listTemplates = [...userListTpls().filter(t => t.name.trim().toLowerCase() !== nm.toLowerCase()), { id: uid(), name: nm, items }];
    save(); render(); toast(`Plantilla «${nm}» guardada con ${items.length} cosas. La verás al crear una lista.`);
  },
  'list-tpl-use': id => {
    const t = userListTpls().find(x => same(x.id, id)); if (!t) return;
    let nm = t.name, n = 2; while (data.lists.some(l => l.name.trim().toLowerCase() === nm.toLowerCase())) nm = `${t.name} (${n++})`;
    data.lists.push({ id: uid(), name: nm, items: t.items.map(x => ({ id: uid(), text: x, done: false })) }); save(); render();
  },
  'ltpl-del': id => { data.settings.listTemplates = userListTpls().filter(t => !same(t.id, id)); save(); render(); },
  'hobby-list': id => { ui.hobbyList = same(ui.hobbyList, id) ? null : id; render(); },
  'go-lists': () => page('lists'),
  'hview': id => { try { localStorage.setItem('planetme-hview', id === 'list' ? 'list' : 'shelf'); } catch (e) {} ui.shelfSel = null; render(); },
  'shelf-pick': id => { const same_ = same(ui.shelfSel, id); ui.shelfSel = same_ ? null : id; ui.hobbyPlan = null; ui.editActivity = null; ui.hobbyList = null; render(); },
  'shelf-close': () => { ui.shelfSel = null; ui.hobbyPlan = null; ui.editActivity = null; render(); },
  'item-swap': id => { ui.catMenu = null; ui.shuffle[id] = (ui.shuffle[id] || 0) + 1; render(); },
  'note-pin': id => { const n = byId(data.notes, id); if (n) { n.pinned = !n.pinned; save(); render(); } },
  'snap-restore': id => {
    const s = snapList().find(x => String(x.t) === String(id)); if (!s || !confirm('Vas a restaurar esta copia. Lo que tienes ahora se guardará antes como copia, por si quieres volver.')) return;
    takeSnap('Antes de restaurar'); data = normalize(JSON.parse(s.json)); save(); render(); toast('Copia restaurada ✓');
  },
  'hab-add': () => { ui.habForm = 'new'; ui.habMode = null; ui.habName = null; render(); },
  'hab-edit': id => { ui.habForm = id; ui.habMode = null; ui.habName = null; render(); },
  'hab-move': id => { ui.habMove = id; render(); },
  'hab-move-del': id => { const [hid, from] = String(id).split('|'), h = habById(hid); if (h) { delete h.moves[from]; save(); render(); } },
  'hab-cancel': () => { ui.habMove = null; ui.habForm = null; ui.habMode = null; ui.habName = null; render(); },
  'hab-del': id => { const h = habById(id); if (!h) return; data.habits = data.habits.filter(x => x !== h); ui.habForm = null; save(); render(); },
  'plan-prev': () => { ui.planMonth = (ui.planMonth || 0) - 1; render(); },
  'plan-next': () => { ui.planMonth = (ui.planMonth || 0) + 1; render(); },
  'hab-prev': () => { ui.habMonth = (ui.habMonth || 0) - 1; render(); },
  'hab-next': () => { ui.habMonth = Math.min(0, (ui.habMonth || 0) + 1); render(); },
  'hab-cell': id => { const [hid, ds] = String(id).split('|'), h = habById(hid); if (!h) return; habToggle(h, ds); save(); render(); },
  'hab-review-ok': ms => { data.habits.forEach(h => { if (ms >= mondayStr(h.created)) h.reviewed = ms; }); save(); render(); toast('Semana repasada ✓'); stamp('¡Repasado!'); },
  'hab-go': () => { ui.calTab = 'habitos'; ui.habForm = null; ui.habMove = null; page('calendar'); },
  'note-cat': id => { ui.noteCat = id || ''; render(); },
  'note-color': id => { const n = byId(data.notes, id); if (n) { n.color = NOTE_COLORS[(NOTE_COLORS.indexOf(n.color) + 1) % NOTE_COLORS.length]; save(); render(); } },
  'note-edit': id => { ui.editNote = id; render(); },
  'note-cancel': () => { ui.editNote = null; render(); },
  'note-del': id => { data.notes = data.notes.filter(n => !same(n.id, id)); save(); render(); },
  'task-subs': id => { ui.taskMenu = null; ui.taskSubs = same(ui.taskSubs, id) ? null : id; render(); },
  'sub-del': id => { const [tid, sid] = String(id).split('|'), t = byId(data.tasks, tid); if (!t) return; t.subs = (t.subs || []).filter(s => !same(s.id, sid)); if (!t.subs.length) delete t.subs; save(); render(); },
  'list-del': id => { data.activities.forEach(a => { if (same(a.listId, id)) delete a.listId; }); data.lists = data.lists.filter(l => !same(l.id, id)); save(); render(); },
  'list-item-del': id => { const [lid, iid] = String(id).split('|'), l = byId(data.lists, lid); if (!l) return; l.items = l.items.filter(i => !same(i.id, iid)); save(); render(); },
  'edit-task': id => { ui.taskMenu = null; ui.editTask = id; render(); },
  'cancel-task-edit': () => { ui.editTask = null; render(); },
  'del-activity': id => {
    ui.hobbyMenu = null;
    const a = byId(data.activities, id);
    if (!a || !confirm(`¿Eliminar «${a.name}»?`)) return;
    data.activities = data.activities.filter(x => !same(x.id, id));
    data.log = data.log.filter(l => !same(l.activityId, id));
    if (same(ui.editActivity, id)) ui.editActivity = null;
    save(); render();
  },
  'rename-stack': name => {
    const n = prompt('Nuevo nombre de la categoría', name);
    if (n && n.trim()) {
      const nn = n.trim(), st = data.settings, sw = l => (l || []).map(x => x === name ? nn : x);
      data.activities.forEach(a => { if (a.stack === name) a.stack = nn; });
      st.catOrder = sw(st.catOrder); st.hideCats = sw(st.hideCats);
      if (st.catColors && st.catColors[name]) { st.catColors[nn] = st.catColors[name]; delete st.catColors[name]; }
      save(); render();
    }
  },
  'add-to-cat': name => { ui.newStack = name; ui.editActivity = null; ui.addOpen = 'hobbies'; render(); const p = $('#add-panel'); if (p) { p.scrollIntoView({ behavior: 'smooth', block: 'center' }); const i = p.querySelector('[name=name]'); if (i) i.focus({ preventScroll: true }); } },
  'cat-az': () => { data.settings.catCustom = false; data.settings.catOrder = []; save(); render(); },
  'ticket-view': id => { tkView(id); },
  'goal-edit': () => { ui.goalEdit = !ui.goalEdit; render(); },
  'goal-sug': id => { data.settings.saveGoal = +id; ui.goalEdit = false; save(); render(); },
  'set-font': id => { data.settings.font = ['nunito', 'lora', 'caveat'].includes(id) ? id : 'patrick'; save(); applyTheme(); render(); },
  'snap-now': () => { takeSnap('Copia manual'); toast('Copia guardada'); render(); },
  'prog-top': id => { const o = data.settings.progTop = data.settings.progTop || {}; o[id] = !progTop(id); save(); render(); },
  'space-az': () => { data.settings.spaceCustom = false; data.settings.spaceOrder = []; save(); render(); },
  'slot-add': (id, b) => { ui.slot = { ds: b.dataset.ds, s: +b.dataset.s, e: +b.dataset.e }; ui.calEdit = null; ui.editRoutine = null; render(); const p = $('#cal-panel'); if (p) { p.scrollIntoView({ behavior: 'smooth', block: 'center' }); const i = p.querySelector('[name=name]'); if (i) i.focus({ preventScroll: true }); } },
  'cal-routine': (id, b) => { ui.calRoutine = { id, ds: b.dataset.ds }; ui.calEdit = null; ui.slot = null; ui.editRoutine = null; render(); const p = $('#cal-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'cal-edit': id => { ui.calEdit = id; ui.calRoutine = null; ui.slot = null; ui.editRoutine = null; render(); const p = $('#cal-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'cal-tab': id => { ui.habMove = null; ui.calTab = id === 'planes' || id === 'habitos' ? id : 'semana'; ui.habForm = null; ui.slot = null; ui.calEdit = null; ui.calRoutine = null; render(); },
  'cal-close': () => { ui.slot = null; ui.calEdit = null; ui.calRoutine = null; ui.editRoutine = null; render(); },
  'week-prev': () => { ui.weekOffset--; ui.calDay = null; render(); },
  'week-next': () => { ui.weekOffset++; ui.calDay = null; render(); },
  'week-today': () => { ui.weekOffset = 0; ui.calDay = null; render(); },
  'del-event': id => { data.events = data.events.filter(e => !same(e.id, id)); save(); render(); },
  'del-routine': id => { data.routines = data.routines.filter(r => !same(r.id, id)); if (same(ui.editRoutine, id)) ui.editRoutine = null; save(); render(); },
  'edit-routine': (id, b) => {
    ui.editRoutine = id; ui.routineDay = (b && b.dataset.ds) || null; ui.hours = true; ui.slot = null; ui.calEdit = null; ui.calRoutine = null;
    if (ui.view !== 'calendar') page('calendar'); else render();
    const p = $('#hours-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  'cancel-routine-edit': () => { ui.editRoutine = null; ui.routineDay = null; render(); },
  'hours-toggle': () => { ui.hours = !ui.hours; if (!ui.hours) { ui.editRoutine = null; ui.routineDay = null; } render(); if (ui.hours) { const p = $('#hours-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
  'hours-close': () => { ui.hours = false; ui.editRoutine = null; ui.routineDay = null; render(); },
  'routine-skip': (id, b) => { ui.calRoutine = null; const r = byId(data.routines, id); if (!r) return; r.over = { ...(r.over || {}), [b.dataset.ds]: { skip: true } }; ui.calRoutine = null; ui.editRoutine = null; ui.routineDay = null; ui.hours = false; save(); render(); },
  'routine-unover': (id, b) => { ui.calRoutine = null; const r = byId(data.routines, id); if (!r) return; delete (r.over || {})[b.dataset.ds]; ui.editRoutine = null; ui.routineDay = null; ui.hours = false; save(); render(); },
  'pick-color': (id, b) => { const f = b.closest('form'); if (f && f.color) f.color.value = b.dataset.color; },
  'toggle-work': id => { const sp = byId(data.spaces, id); if (!sp) return; sp.work = !isWorkSpace(sp); save(); render(); },
  'log-hobby': id => {
    const a = byId(data.activities, id); if (!a) return;
    data.log.push({ id: uid(), date: today(), activityId: a.id, minutes: +a.minutes || 0 });
    save(); render();
  },
  'task-plan': id => { ui.taskMenu = null; ui.taskPlan = same(ui.taskPlan, id) ? null : id; render(); },
  'hobby-plan': id => { ui.hobbyMenu = null; ui.hobbyPlan = same(ui.hobbyPlan, id) ? null : id; render(); },
  'hobby-plan-close': () => { ui.hobbyPlan = null; render(); },
  'task-plan-close': () => { ui.taskPlan = null; render(); },
  'task-work': id => { ui.taskMenu = null; ui.taskWork = same(ui.taskWork, id) ? null : id; ui.taskPlan = null; render(); },
  'use-est': (id, b) => { const f = b.closest('form'); if (f && f.elements.minutes) f.elements.minutes.value = b.dataset.min; b.closest('.est-hint').remove(); },
  'work-close': () => { ui.taskWork = null; render(); },
  'work-add': (id, b) => addSession(id, +b.dataset.min),
  'actual-set': (id, b) => setActual(id, +b.dataset.min),
  'actual-skip': () => { ui.askTime = null; render(); },
  'cat-pick': () => { ui.catOpen = !ui.catOpen; render(); },
  'sugg-go': id => {
    const el = $(`.sugg[data-fs="${id}"]`) || $('.now-panel'); if (!el) return;
    const d = el.closest('details'); if (d) d.open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  'edit-plan': id => { ui.editPlan = same(ui.editPlan, id) ? null : id; render(); },
  'close-plan-edit': () => { ui.editPlan = null; render(); },
  'plan-hobby-auto': (id, b) => {
    const a = byId(data.activities, id); if (!a) return;
    const st = addActivityToday(a); if (st == null) { toast('Hoy ya no queda un hueco para eso. Prueba mañana.'); return; }
    const [lid, iid] = String(b && b.dataset.item || '').split('|'), l = lid && byId(data.lists, lid), it = l && l.items.find(x => same(x.id, iid));
    if (it) { const pl = data.plan[data.plan.length - 1]; pl.text = a.name + ': ' + it.text; pl.itemRef = lid + '|' + iid; }
    save(); if (b) { b.textContent = '✓ En tu agenda'; b.disabled = true; } toast(`«${a.name}» está en tu agenda a las ${fmtMin(st)}`);
  },
  'plan-all-auto': (id, b) => {
    const ids = String(b.dataset.ids || '').split(','), done = [];
    ids.forEach(i => { const a = byId(data.activities, i); if (a && addActivityToday(a) != null) done.push(a); });
    if (!done.length) { toast('Hoy ya no queda un hueco para eso. Prueba mañana.'); return; }
    save(); $$('[data-act=plan-hobby-auto]').forEach(x => { x.textContent = '✓ En tu agenda'; x.disabled = true; }); b.disabled = true;
    toast(done.length === ids.length ? 'Todo el plan está en tu agenda' : `${done.length} de ${ids.length} caben hoy; el resto, otro día`);
  },
  'cat-menu': id => { ui.catMenu = ui.catMenu === id ? null : id; render(); },
  'cat-sel': (id, b) => { ui.catMenu = null; ui.shuffle[id] = +b.dataset.i || 0; render(); },
  'cat-swap': (id, b) => { ui.catMenu = null; ui.shuffle[id] = (ui.shuffle[id] || 0) + 1; ui.moreOpen = b && b.closest('details') ? +String(id).split('|')[0] : null; render(); },
  'del-log': id => { data.log = data.log.filter(l => !same(l.id, id)); save(); render(); },
  'plan-add': (id, b) => {
    ui.catMenu = null;
    const d = b.dataset, st = +d.start, m = Math.max(5, Math.min(+d.min || 30, 1439 - st));
    let text = 'Descansar un rato';
    if (d.kind === 'task') { const t = byId(data.tasks, d.ref); if (!t) return; text = t.name; }
    else if (d.kind === 'hobby' || (d.kind === 'rest' && d.ref)) { const a = byId(data.activities, d.ref); if (!a) return; text = a.name; }
    const [lid, iid] = String(d.item || '').split('|'), l = d.item && byId(data.lists, lid), it = l && l.items.find(x => same(x.id, iid));
    const pl = { id: uid(), date: today(), start: fmtMin(st), end: fmtMin(st + m), kind: d.kind, refId: d.ref || '', text: it ? text + ': ' + it.text : text, done: false };
    if (it) pl.itemRef = d.item;
    data.plan.push(pl);
    save(); render();
  },
  'ics-one': id => { const p = byId(data.plan, id); if (p) return calSend(planIcs(p), 'plan.ics'); const e = byId(data.events, String(id).replace(/^ev:/, '')); if (e) calSend({ id: e.id, name: e.name, date: e.date, time: e.time || '09:00', end: e.end, allDay: !!e.allDay }, 'evento.ics'); },
  'ics-task': id => { const t = byId(data.tasks, id); if (t && t.date) calSend(taskIcs(t), 'tarea.ics'); },
  'ics-all': () => { const ts = today(), evs = data.plan.filter(p => p.date >= ts).map(planIcs); if (data.settings.icsTasks !== false) data.tasks.filter(t => t.date && t.date >= ts && !t.done).forEach(t => evs.push(taskIcs(t))); if (!evs.length) { toast('No hay planes ni tareas con fecha por delante'); return; } icsDownload(evs, 'planet-me.ics'); toast('Listo: abre el archivo y pulsa «Añadir todos»'); },
  'set-calapp': id => { data.settings.calApp = id; save(); render(); },
  'menu-toggle': id => { ui.menu = same(ui.menu, id) ? null : id; render(); },
  'set-alarm': id => { data.settings.alarm = id; save(); render(); },
  'tk-cloud-toggle': () => { data.settings.tkCloud = !data.settings.tkCloud; save(); render(); if (data.settings.tkCloud) setTimeout(tkSyncUp, 300); },
  'ics-tasks-toggle': () => { data.settings.icsTasks = data.settings.icsTasks === false; save(); render(); },
  'plan-del-series': id => { const p = byId(data.plan, id); if (!p) return; const ids = data.plan.filter(q => q.series === p.series && q.date >= p.date).map(q => q.id); data.plan = data.plan.filter(q => !ids.includes(q.id)); data.log = data.log.filter(l => !ids.some(i => same(i, l.planId))); ui.calEdit = null; save(); render(); },
  'del-plan': id => {
    if (same(ui.calEdit, id)) ui.calEdit = null;
    data.plan = data.plan.filter(p => !same(p.id, id));
    data.log = data.log.filter(l => !same(l.planId, id));
    if (same(ui.editPlan, id)) ui.editPlan = null;
    save(); render();
  },
  'clear-ics': () => {
    if (!confirm('¿Quitar todos los eventos importados desde .ics?')) return;
    data.events = data.events.filter(e => e.src !== 'ics'); save(); render();
  },
  'set-lang': id => { if ((id === 'en' ? 'en' : 'es') === LANG) return; data.settings.lang = id === 'en' ? 'en' : 'es'; save(); setLang(id); location.reload(); },
  'set-theme': id => { data.settings.theme = (THEMES[id] || id === 'auto') ? id : 'galaxia'; data.settings.season = 'auto'; save(); applyTheme(); render(); },
  export: () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'planet-me-backup.json'; a.click();
    URL.revokeObjectURL(a.href);
    data.settings.lastExport = today(); save(); if (ui.view === 'today') render();
  },
  'backup-later': () => { const d = new Date(); d.setDate(d.getDate() + 7); data.settings.backupSnooze = ymd(d); save(); render(); },
  'backup-settings': (id, b) => { if (b && b.dataset && b.dataset.email) ui.emailForm = true; page('settings'); const p = $('#account-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
};
