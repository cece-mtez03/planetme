'use strict';
/* ---------- Formularios ---------- */
/* memoria de planes: lo último que pusiste con ese nombre (duración, precio, categoría) */
const planNames = () => [...new Set(data.plan.filter(p => p.kind === 'custom' && p.text).map(p => p.text.trim()))].sort((a, b) => a.localeCompare(b, 'es'));
function planMemory(name) {
  const k = String(name || '').trim().toLowerCase(); if (k.length < 2) return null;
  const hit = data.plan.filter(p => p.kind === 'custom' && String(p.text || '').trim().toLowerCase() === k && p.start && p.end).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))[0];
  if (!hit) return null;
  return { name: hit.text.trim(), len: toMin(hit.end) - toMin(hit.start), cost: hit.cost || 0, cat: hit.cat || '' };
}
const forms = {
  'email-auth-form': async f => {
    const L = window.LifeSync; if (!L) return;
    ui.authEmail = f.email.value.trim();
    if (!ui.authEmail || !f.pw.value) { L.state.error = !ui.authEmail ? 'Escribe tu correo.' : 'Escribe tu contraseña.'; window.dispatchEvent(new Event('lifesync')); return; }
    const ok = await L.signInEmail(ui.authEmail, f.pw.value, ui.authMode === 'up');
    if (ok) { ui.emailForm = false; ui.authMode = 'in'; ui.authEmail = ''; }
  },
  'work-form': f => addSession(f.dataset.id, +new FormData(f).get('min')),
  'actual-form': f => setActual(f.dataset.id, +new FormData(f).get('min')),
  'onb-form': f => {
    const o = ui.onb; if (!o) return;
    const addRoutine = (name, days, start, end, work) => {
      const ex = data.routines.find(r => norm(r.name) === norm(name));
      if (ex) Object.assign(ex, { days, start, end, work });
      else data.routines.push({ id: uid(), name, days, start, end, work, color: ROUTINE_COLORS[data.routines.length % ROUTINE_COLORS.length], over: {} });
    };
    if (o.step === 0) { o.profile = f.profile.value; }
    else if (o.step === 1) {
      const rows = f.querySelectorAll('.onb-row'), out = [];
      for (let i = 0; i < rows.length; i++) {
        const days = [...f.querySelectorAll(`input[name=day${i}]:checked`)].map(c => +c.value), start = f[`start${i}`].value, end = f[`end${i}`].value;
        if (!days.length) { alert('Elige al menos un día.'); return; }
        if (toMin(end) <= toMin(start)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
        out.push([f[`name${i}`].value.trim() || 'Trabajo', days, start, end, i === 0 && o.profile !== 'estudio']);
      }
      out.forEach(r => addRoutine(...r));
    } else if (o.step === 2) {
      if (toMin(f.dayEnd.value) <= toMin(f.dayStart.value)) { alert('Tu día debe terminar después de empezar.'); return; }
      data.settings.dayStart = f.dayStart.value; data.settings.dayEnd = f.dayEnd.value;
      if (f.meal.checked && toMin(f.mealEnd.value) > toMin(f.mealStart.value)) addRoutine('Comida', [0, 1, 2, 3, 4, 5, 6], f.mealStart.value, f.mealEnd.value, false);
      data.settings.windDown = { on: !!f.wd.checked, time: f.wdTime.value || '20:00' };
    } else if (o.step === 3) {
      const has = n => data.activities.some(a => norm(a.name) === norm(n));
      [...f.querySelectorAll('input[name=hobby]:checked')].forEach(c => {
        const [cat, name] = c.value.split('|'); if (has(name)) return;
        if (cat === REST_CAT) { const r = REST_STARTERS.find(x => x[0] === name); data.activities.push({ id: uid(), name, stack: REST_CAT, minutes: r ? r[1] : 20, energy: 'Baja', tags: '', goal: 0 }); return; }
        const h = suggestHobby(name); data.activities.push({ id: uid(), name, stack: h.known ? h.stack : cat, minutes: h.minutes, energy: h.energy, tags: h.tags, goal: h.goal });
      });
      f.extra.value.split(',').map(x => x.trim()).filter(x => x.length >= 2 && !has(x)).forEach(name => {
        const h = suggestHobby(name), known = data.activities.map(a => a.stack).find(c => norm(c) === norm(h.stack));
        data.activities.push({ id: uid(), name: name[0].toUpperCase() + name.slice(1), stack: known || h.stack || 'Otros', minutes: h.minutes, energy: h.energy, tags: h.tags, goal: h.goal });
      });
    } else if (o.step === 4) {
      const names = [...f.querySelectorAll('input[name=space]:checked')].map(c => c.value).concat(f.extra.value.split(',').map(x => x.trim()).filter(x => x.length >= 2));
      names.forEach(name => { if (data.spaces.some(x => norm(x.name) === norm(name))) return; data.spaces.push({ id: uid(), name: name[0].toUpperCase() + name.slice(1), work: WORK_RE.test(name) }); });
    }
    o.step = o.step === 0 && o.profile === 'otra' ? 2 : Math.min(ONB_LAST, o.step + 1);
    save(); render(); window.scrollTo({ top: 0 });
  },
  'task-form': f => {
    const sn = f.space.value.trim(); let sp = sn && data.spaces.find(x => norm(x.name) === norm(sn));
    if ((sp && taskCatHidden(sp.id)) || (!sp && (!sn || norm(sn) === norm(generalName())) && taskCatHidden(''))) { alert('Esa categoría está oculta en Mis tareas. Elige otra, o vuelve a mostrarla en Ajustes → Categorías.'); return; }
    if (sn && !sp && norm(sn) !== norm(generalName())) { sp = { id: uid(), name: sn, work: WORK_RE.test(sn) }; data.spaces.push(sp); }
    const nt = { id: uid(), name: f.name.value.trim(), date: f.date.value, spaceId: sp ? sp.id : '', minutes: +f.minutes.value || 0, priority: f.priority.value, done: false, repeat: f.repeat ? f.repeat.value : '' };
    if (f.withsubs && f.withsubs.checked) { nt.withSubs = true; ui.taskSubs = nt.id; }
    data.tasks.push(nt); save(); render();
  },
  'purge-form': f => { data.settings.purgeDays = +f.days.value || 0; ui.purged = ''; save(); render(); toast(data.settings.purgeDays ? 'Las completadas antiguas se borrarán solas ✓' : 'No se borrará nada ✓'); },
  'dayoff-form': f => {
    const from = f.from.value, to = f.to.value || from; if (!from || to < from) { alert('Revisa las fechas.'); return; }
    const l = data.settings.daysOff || (data.settings.daysOff = []); let d = from, n = 0;
    while (d <= to && n++ < 120) { if (!l.includes(d)) l.push(d); d = addToYmd(d, 1); }
    save(); render(); toast('Días libres marcados ✓');
  },
  'brush-form': f => {
    const name = f.name.value.trim(), k = norm(name); if (!k) return;
    const bsp = catOfSpace(f.cat.value);
    if (!typeRoutines(k).length) data.routines.push({ id: uid(), name, color: f.color.value, work: !!f.work.checked || !!(bsp && isWorkSpace(bsp)), ...(bsp ? { cat: bsp.name } : {}), days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', over: {} });
    ui.rtOpen = k; save(); render();
  },
  'exp-form': f => {
    const amount = parseAmount(f.amount.value); if (!amount) { alert('Escribe un importe mayor que 0, por ejemplo 2,50.'); return; }
    if (f.dataset.id) { const o = byId(data.expenses, f.dataset.id); if (o) Object.assign(o, { amount, cat: f.cat.value, note: f.note.value.trim(), date: f.date.value || o.date }); ui.editExp = null; save(); render(); toast('Cambios guardados ✓'); return; }
    const x = { id: uid(), date: f.date.value || today(), amount, cat: f.cat.value, note: f.note.value.trim() }, keep = $('#tk-keep');
    if (pendingTicket && keep && keep.checked) { x.ticket = true; tkPut(x.id, pendingTicket.blob).catch(() => {}); }
    if (pendingTicket) { URL.revokeObjectURL(pendingTicket.url); pendingTicket = null; }
    data.expenses.push(x); save(); render(); toast(`Apuntado: ${eur(amount)} ✓`);
  },
  'inc-form': f => {
    const amount = parseAmount(f.amount.value); if (!amount) { alert('Escribe un importe mayor que 0, por ejemplo 1200.'); return; }
    if (f.dataset.id) { const o = byId(data.expenses, f.dataset.id); if (o) Object.assign(o, { amount, note: f.note.value.trim(), date: f.date.value || o.date }); ui.editExp = null; save(); render(); toast('Cambios guardados ✓'); return; }
    data.expenses.push({ id: uid(), date: f.date.value || today(), amount, cat: 'Ingresos', inc: true, note: f.note.value.trim() });
    save(); render(); toast(`Ingreso apuntado: ${eur(amount)} ✓`);
  },
  'goal-form': f => { const g = parseAmount(f.goal.value); data.settings.saveGoal = g; ui.goalEdit = false; save(); render(); },
  'exp-edit-form': f => {
    const amount = parseAmount(f.amount.value); if (!amount) { alert('Escribe un importe mayor que 0, por ejemplo 2,50.'); return; }
    if (f.dataset.src === 'plan') { const p = byId(data.plan, f.dataset.id); if (p) { p.cost = amount; p.cat = f.cat.value; } }
    else { const x = byId(data.expenses, f.dataset.id); if (x) Object.assign(x, { amount, cat: x.inc ? 'Ingresos' : f.cat.value, note: f.note.value.trim(), date: f.date.value || x.date }); }
    ui.editExp = null; save(); render();
  },
  'cat-new-form': f => {
    const n = f.name.value.trim(); if (!n || data.spaces.some(x => norm(x.name) === norm(n)) || norm(n) === 'otros') { toast('Ya existe una categoría con ese nombre'); return; }
    data.spaces.push({ id: uid(), name: n, color: f.color.value, work: f.work.checked }); save(); render();
  },
  'cat-edit-form': f => { // categoría general: nombre, color, trabajo
    if (f.dataset.id === 'general') { const n0 = f.name.value.trim(); if (!n0) return; if (data.spaces.some(x => norm(x.name) === norm(n0))) { toast('Ya existe una categoría con ese nombre'); return; } data.settings.generalName = n0; data.settings.generalColor = f.color.value; ui.catEdit = null; save(); render(); return; }
    const sp = byId(data.spaces, f.dataset.id), n = f.name.value.trim(); if (!sp || !n) return;
    if (data.spaces.some(x => x !== sp && norm(x.name) === norm(n))) { toast('Ya existe una categoría con ese nombre. Usa «Unir con…»'); return; }
    renameSpace(sp, n); sp.color = f.color.value; sp.work = f.work.checked; ui.catEdit = null; save(); render();
  },
  'hcat-edit-form': f => { // categoría de hobbies: nombre y color (si el nombre ya existe, se unen)
    const old = f.dataset.id, n = f.name.value.trim(); if (!n) return;
    const st = data.settings; st.catColors = { ...(st.catColors || {}), [old]: f.color.value };
    if (n !== old && old !== REST_CAT) { mergeHobbyCat(old, n); st.catColors[n] = f.color.value; }
    ui.catEdit = null; save(); render();
  },
  'exp-settings-form': f => { data.settings.showPrices = !!f.prices.checked; save(); render(); toast('Guardado ✓'); },
  'tpl-form': f => {
    const name = f.name.value.trim(); if (!name || !data.routines.length) return;
    const routines = data.routines.map(r => ({ name: r.name, color: routineColor(r), work: isWorkRoutine(r), days: [...r.days], start: r.start, end: r.end }));
    data.settings.weekTemplates = [...userTpls().filter(t => norm(t.name) !== norm(name)), { id: uid(), name, routines }];
    save(); render(); toast(`Plantilla «${name}» guardada ✓`);
  },
  'wd-form': f => { data.settings.windDown = { on: f.on.checked, time: f.time.value || '20:00' }; data.settings.windDownSeen = ''; save(); toast('Guardado ✓'); },
  'hab-form': f => {
    const fd = new FormData(f), mode = fd.get('mode') === 'manual' ? 'manual' : 'auto', name = String(fd.get('name') || '').trim(); if (!name) return;
    const days = HAB_DOW.map(([d]) => d).filter(d => fd.get('d' + d)); if (mode === 'auto' && !days.length) { toast('Elige al menos un día'); return; }
    const start = String(fd.get('start') || ''), end = String(fd.get('end') || '');
    const vals = { name, emoji: fd.get('emoji') || '🌿', color: fd.get('color') || HAB_COLORS[2], mode, days: mode === 'auto' ? days : [], start: mode === 'auto' ? start : '', end: mode === 'auto' && start ? end : '', target: Math.min(7, Math.max(1, +fd.get('target') || 3)) };
    const h = f.dataset.id ? habById(f.dataset.id) : null;
    if (h) Object.assign(h, vals); else data.habits.push({ id: uid(), ...vals, created: today(), skips: {}, ticks: {}, reviewed: '', moves: {} });
    ui.habForm = null; ui.habMode = null; ui.habName = null; save(); render();
  },
  'hab-move-form': f => {
    const h = habById(f.dataset.id); if (!h) return; const fd = new FormData(f), from = String(fd.get('from') || ''), to = String(fd.get('to') || '');
    if (!from || !to) { toast('Elige un día'); return; }
    const start = String(fd.get('start') || ''), end = String(fd.get('end') || ''), same0 = start === (h.start || '') && end === (h.end || '');
    if (to === from && same0) delete h.moves[from]; else h.moves[from] = { to, start: same0 ? '' : start, end: same0 ? '' : (end > start ? end : '') };
    ui.habMove = null; save(); render(); toast('Cambio guardado ✓');
  },
  'note-form': f => { const text = f.text.value.trim(); if (!text) return; ui.noteColor = f.color.value; data.notes.push({ id: uid(), text, color: f.color.value, cat: (f.cat.value || '').trim(), pinned: false, created: Date.now() }); save(); render(); },
  'note-edit-form': f => { const n = byId(data.notes, f.dataset.id); if (n && f.text.value.trim()) { n.text = f.text.value.trim(); n.cat = (f.cat.value || '').trim(); } ui.editNote = null; save(); render(); },
  'sub-form': f => { const t = byId(data.tasks, f.dataset.id), text = f.text.value.trim(); if (!t || !text) return; (t.subs = t.subs || []).push({ id: uid(), text, done: false }); ui.taskSubs = t.id; save(); render(); const i = $(`[data-form="sub-form"][data-id="${CSS.escape(String(t.id))}"] [name=text]`); if (i) i.focus(); },
  'list-form': f => { const l = { id: uid(), name: f.name.value.trim(), items: [] }, c = f.cat ? f.cat.value.trim() : ''; if (c) l.cat = (data.lists.map(x => x.cat).find(x => x && norm(x) === norm(c))) || c; data.lists.push(l); save(); render(); },
  'list-edit-form': f => { const l = byId(data.lists, f.dataset.id); if (!l) return; l.name = f.name.value.trim() || l.name; const c = f.cat.value.trim(); if (c) l.cat = (data.lists.map(x => x.cat).find(x => x && norm(x) === norm(c))) || c; else delete l.cat; if (f.lcolor && f.lcolor.value) l.color = f.lcolor.value; ui.editList = null; save(); render(); },
  'list-item-form': f => { const l = byId(data.lists, f.dataset.id); if (!l) return; l.items.push({ id: uid(), text: f.text.value.trim(), done: false }); listRemember(l, f.text.value); save(); render(); const i = $(`[data-form=list-item-form][data-id="${f.dataset.id}"] input`); if (i) i.focus(); },
  'task-edit-form': f => {
    const t = byId(data.tasks, f.dataset.id); if (!t) return;
    Object.assign(t, { name: f.name.value.trim(), date: f.nodate.checked ? '' : f.date.value, spaceId: f.space.value, minutes: +f.minutes.value || 0, priority: f.priority.value, repeat: f.repeat ? f.repeat.value : '' });
    if (f.withsubs && f.withsubs.checked) { if (!t.withSubs && !(t.subs || []).length) ui.taskSubs = t.id; t.withSubs = true; }
    else if (f.withsubs) { if ((t.subs || []).length && !confirm('Se borrarán las subtareas de esta tarea. ¿Seguir?')) return; delete t.withSubs; t.subs = []; if (same(ui.taskSubs, t.id)) ui.taskSubs = null; }
    ui.editTask = null; save(); render();
  },
  'space-edit-form': f => {
    const n = f.name.value.trim(); if (!n) return;
    if (f.dataset.id === 'general') { data.settings.generalName = n; if (f.color) data.settings.generalColor = f.color.value; } else {
      const sp = byId(data.spaces, f.dataset.id); if (!sp) return;
      if (data.spaces.some(x => x !== sp && norm(x.name) === norm(n))) { toast('Ya existe una categoría con ese nombre'); return; }
      renameSpace(sp, n); sp.color = f.color.value; sp.work = f.work.checked;
    }
    ui.editSpace = null; save(); render();
  },
  'log-form': f => {
    const a = byId(data.activities, f.hobby.value), date = f.date.value;
    if (!a || !date) return;
    if (date > today()) { alert('Esa fecha todavía no ha llegado.'); return; }
    data.log.push({ id: uid(), date, activityId: a.id, minutes: +a.minutes || 0 });
    save(); render();
  },
  'activity-form': f => {
    const stk = f.stack.value.trim(), known = data.activities.map(a => a.stack).find(c => norm(c) === norm(stk));
    const item = { name: f.name.value.trim(), stack: known || stk, minutes: +f.minutes.value || 20, energy: f.energy.value, tags: '', goal: Math.max(0, Math.min(14, Math.round(+f.goal.value || 0))) };
    data.activities.push({ id: uid(), ...item });
    ui.newStack = null; save(); render();
  },
  'activity-edit-form': f => {
    const a = byId(data.activities, f.dataset.id); if (!a) return;
    const stk = f.stack.value.trim(), known = data.activities.map(x => x.stack).find(c => norm(c) === norm(stk));
    Object.assign(a, { name: f.name.value.trim(), stack: known || stk, minutes: +f.minutes.value || 20, energy: f.energy.value, goal: Math.max(0, Math.min(14, Math.round(+f.goal.value || 0))) });
    let lid = f.list ? f.list.value : '';
    if (lid === '__new') { const nl = { id: uid(), name: a.name + ' · lista', items: [] }; data.lists.push(nl); lid = nl.id; }
    if (lid) a.listId = lid; else delete a.listId;
    if (f.obj && f.obj.value) a.obj = f.obj.value;
    if (f.ocolor && f.ocolor.value) a.ocolor = f.ocolor.value; else delete a.ocolor;
    ui.editActivity = null; save(); render();
  },
  'event-form': f => {
    if (toMin(f.end.value) <= toMin(f.time.value)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const np = { id: uid(), date: f.date.value, start: f.time.value, end: f.end.value, kind: 'custom', refId: '', text: f.name.value.trim(), done: false };
    applyCost(np, f);
    const rep = f.rep && f.rep.value;
    if (rep) {
      const sid = uid(), until = f.until && f.until.value || '', horizon = until && until < addToYmd(np.date, 365) ? until : addToYmd(np.date, 365);
      Object.assign(np, { series: sid, rep }); if (until) np.repEnd = until;
      repDates(np.date, rep, until, horizon).forEach((d, i) => { data.plan.push(i ? { ...np, id: uid(), date: d } : np); });
    } else data.plan.push(np);
    ui.addOpen = null; save(); render();
  },
  'routine-form': f => {
    const days = [...f.querySelectorAll('input[name=day]:checked')].map(c => +c.value);
    if (!days.length) { alert('Elige al menos un día.'); return; }
    if (toMin(f.end.value) <= toMin(f.start.value)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const rsp = catOfSpace(f.cat.value), r = { name: f.name.value.trim(), days, start: f.start.value, end: f.end.value, work: !!f.work.checked || !!(rsp && isWorkSpace(rsp)), color: f.color.value };
    if (rsp) r.cat = rsp.name;
    const edit = byId(data.routines, ui.editRoutine);
    if (edit) { if (!rsp) delete edit.cat; Object.assign(edit, r); } else data.routines.push({ id: uid(), over: {}, ...r });
    ui.editRoutine = null; ui.routineDay = null; save(); render();
  },
  'hobby-plan-form': f => {
    const a = byId(data.activities, f.dataset.id); if (!a) return;
    const st = toMin(f.start.value), en = toMin(f.end.value);
    if (en <= st) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const bad = planConflict(f.date.value, '', st, en);
    if (bad) { alert(bad); return; }
    const iv = f.item ? f.item.value : '', [lid, iid] = iv.split('|'), l = iv && byId(data.lists, lid), it = l && l.items.find(x => same(x.id, iid));
    const pl = { id: uid(), date: f.date.value, start: f.start.value, end: f.end.value, kind: 'hobby', refId: a.id, text: it ? a.name + ': ' + it.text : a.name, done: false };
    if (it) pl.itemRef = iv;
    data.plan.push(pl);
    ui.hobbyPlan = null; save(); render();
    toast(`«${a.name}» está en tu agenda de ${f.date.value === today() ? 'hoy' : fmtDate(f.date.value)} de ${f.start.value} a ${f.end.value}.`);
  },
  'task-plan-form': f => {
    const t = byId(data.tasks, f.dataset.id); if (!t) return;
    const st = toMin(f.start.value), en = toMin(f.end.value);
    if (en <= st) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const bad = planConflict(f.date.value, '', st, en);
    if (bad) { alert(bad); return; }
    data.plan.push({ id: uid(), date: f.date.value, start: f.start.value, end: f.end.value, kind: 'task', refId: t.id, text: t.name, done: false });
    ui.taskPlan = null; save(); render();
    toast(`«${t.name}» está en tu agenda de ${f.date.value === today() ? 'hoy' : fmtDate(f.date.value)} de ${f.start.value} a ${f.end.value}.`);
  },
  'plan-form': f => {
    const pl = byId(data.plan, f.dataset.id); if (!pl) return;
    const st = toMin(f.start.value), end = toMin(f.end.value);
    if (!(end > st)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    if (end > 1439) { alert('Esa hora se sale del día.'); return; }
    const fixed = dayInfo(pl.date).blocks.find(b => b.kind !== 'plan' && st < b.e && end > b.s);
    if (fixed) { alert(`Se solapa con «${fixed.name}» (${fmtMin(fixed.s)}–${fmtMin(fixed.e)}).`); return; }
    const before = data.plan.find(p => p.date === pl.date && !same(p.id, pl.id) && toMin(p.start) < st && toMin(p.end) > st);
    if (before) { alert(`Se solapa con «${before.text}» (${before.start}–${before.end}).`); return; }
    const c = cascadePlans(pl, st, end);
    if (c.error) { alert(c.error); return; }
    pl.start = fmtMin(st); pl.end = fmtMin(end); delete pl.realMin; delete pl.planMin;
    if (pl.kind === 'custom' && f.name && f.name.value.trim()) pl.text = f.name.value.trim();
    applyCost(pl, f);
    c.moves.forEach(x => { x.p.start = fmtMin(x.s); x.p.end = fmtMin(x.e); });
    if (c.moves.length) toast(`Se han movido ${c.moves.length} plan${c.moves.length > 1 ? 'es' : ''} más abajo para que no se pisen.`);
    syncPlanLog(pl); ui.editPlan = null; save(); render();
  },
  'slot-form': f => {
    if (!ui.slot) return;
    const st = toMin(f.start.value), en = toMin(f.end.value), name = f.name.value.trim(), kind = f.kind.value;
    if (en <= st) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    if (kind === 'plan') {
      const bad = planConflict(ui.slot.ds, '', st, en);
      if (bad) { alert(bad); return; }
      const np = { id: uid(), date: ui.slot.ds, start: f.start.value, end: f.end.value, kind: 'custom', refId: '', text: name, done: false };
      applyCost(np, f); data.plan.push(np);
    } else {
      const days = [...f.querySelectorAll('input[name=day]:checked')].map(c => +c.value);
      if (!days.length) { alert('Elige al menos un día.'); return; }
      data.routines.push({ id: uid(), name, days, start: f.start.value, end: f.end.value, work: kind === 'work' || !!(f.cat && f.cat.value && isWorkSpace(catOfSpace(f.cat.value))), color: ROUTINE_COLORS[data.routines.length % ROUTINE_COLORS.length], over: {}, ...(f.cat && f.cat.value ? { cat: f.cat.value } : {}) });
    }
    ui.slot = null; save(); render();
  },
  'cal-plan-form': f => {
    const pl = byId(data.plan, f.dataset.id); if (!pl) return;
    const st = toMin(f.start.value), en = toMin(f.end.value);
    if (en <= st) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const bad = planConflict(f.date.value, pl.id, st, en);
    if (bad) { alert(bad); return; }
    if (pl.kind === 'custom') pl.text = f.name.value.trim() || pl.text;
    const oldDate = pl.date;
    pl.date = f.date.value; pl.start = f.start.value; pl.end = f.end.value; applyCost(pl, f);
    delete pl.realMin; delete pl.planMin;
    if (pl.series && f.all && f.all.checked) data.plan.filter(q => q.series === pl.series && q.id !== pl.id && q.date > oldDate).forEach(q => { q.text = pl.text; q.start = pl.start; q.end = pl.end; if (pl.cost) q.cost = pl.cost; else delete q.cost; if (pl.cat) q.cat = pl.cat; else delete q.cat; });
    syncPlanLog(pl); ui.calEdit = null; save(); render();
  },
  'routine-over-form': f => {
    const r = byId(data.routines, f.dataset.id); if (!r) return;
    if (toMin(f.end.value) <= toMin(f.start.value)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    r.over = { ...(r.over || {}), [f.dataset.ds]: { start: f.start.value, end: f.end.value } };
    ui.calRoutine = null; ui.editRoutine = null; ui.routineDay = null; ui.hours = false; save(); render();
  },
  'settings-form': f => {
    if (toMin(f.dayEnd.value) <= toMin(f.dayStart.value)) { alert('El final de la jornada debe ser posterior al inicio.'); return; }
    Object.assign(data.settings, { dayStart: f.dayStart.value, dayEnd: f.dayEnd.value, workLimit: Math.max(1, Math.min(16, +f.workLimit.value || 6)) });
    save(); render();
  }
};

const app = $('#app');
