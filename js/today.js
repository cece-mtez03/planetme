'use strict';
const PRIOS = ['Alta', 'Media', 'Baja'];
const PRIO_RANK = { Alta: 0, Media: 1, Baja: 2 };
const TASK_MINUTES = [0, 15, 30, 45, 60, 90, 120, 180, 240];
const prioOf = t => PRIOS.includes(t.priority) ? t.priority : 'Media';
const minOf = t => +t.minutes > 0 ? +t.minutes : 0;
const minutesSelect = (sel, name = 'minutes') => `<select name="${name}" aria-label="Duración estimada">${TASK_MINUTES.map(m => `<option value="${m}"${m === sel ? ' selected' : ''}>${m ? '⏱ ' + dur(m) : '⏱ Sin estimar'}</option>`).join('')}</select>`;
const prioritySelect = (sel, name = 'priority') => `<select name="${name}" aria-label="Prioridad">${PRIOS.map(p => `<option value="${p}"${p === sel ? ' selected' : ''}>Prioridad ${p.toLowerCase()}</option>`).join('')}</select>`;

const taskSpaceOptions = keep => {
  const gen = !taskCatHidden('') || (keep !== undefined && (!keep || !byId(data.spaces, keep)));
  return (gen ? `<option value=""${keep !== undefined && (!keep || !byId(data.spaces, keep)) ? ' selected' : ''}>${esc(generalName())}</option>` : '')
    + data.spaces.filter(s => !taskCatHidden(s.id) || (keep !== undefined && same(s.id, keep))).map(s => `<option value="${esc(s.id)}"${keep !== undefined && same(s.id, keep) ? ' selected' : ''}>${esc(s.name)}</option>`).join('');
};
function taskEditForm(t) {
  return `<div class="item editing"><form class="task-edit" data-form="task-edit-form" data-id="${esc(t.id)}" autocomplete="off">
    <input class="field" name="name" value="${esc(t.name)}" required aria-label="Nombre de la tarea">
    <div class="edit-grid">
      <label class="fld"><span>Categoría</span><select name="space">${taskSpaceOptions(t.spaceId || '')}</select></label>
      <label class="fld"><span>Fecha</span><input class="field date" name="date" type="date" value="${esc(t.date || '')}" oninput="this.form.nodate.checked=!this.value"></label>
      <label class="fld"><span>Duración</span>${minutesSelect(minOf(t))}</label>
      <label class="fld"><span>Prioridad</span>${prioritySelect(prioOf(t))}</label>
      <label class="fld"><span>Repetir</span>${repeatSelect(t.repeat)}</label>
      <label class="fld check-fld"><span>Opciones</span><span class="checks"><label class="check"><input type="checkbox" name="nodate"${t.date ? '' : ' checked'} onchange="if(this.checked)this.form.date.value=''"> Sin fecha</label><label class="check"><input type="checkbox" name="withsubs"${(t.subs || []).length || t.withSubs ? ' checked' : ''}> Con subtareas</label></span></label>
    </div>
    <div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="cancel-task-edit">Cancelar</button></div>
  </form></div>`;
}
function hobbyPlanForm(a) {
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), len = +a.minutes || 30;
  const gap = dayInfo(today()).slots.find(x => x.kind === 'free' && x.e - Math.max(x.s, nowMin) >= Math.min(len, MIN_GAP));
  const st = gap ? Math.ceil(Math.max(gap.s, nowMin) / 5) * 5 : 17 * 60, en = Math.min(gap ? gap.e : 1439, st + len);
  return `<form data-form="hobby-plan-form" data-id="${esc(a.id)}" data-len="${len}" class="plan-form tp-form">
    <label class="fld"><span>Día</span><input class="field" name="date" type="date" value="${today()}" required></label>
    <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${fmtMin(st)}" required></label>
    <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${fmtMin(Math.max(en, st + 5))}" required></label>
    ${(() => { const lp = listPending(a), pk = pickItem(a, 'f'); return lp.length ? `<label class="fld"><span>De tu lista «${esc(lp[0].l.name)}»</span><select name="item"><option value="">Ninguno</option>${lp.map(x => `<option value="${esc(x.l.id + '|' + x.i.id)}"${pk && pk.i === x.i ? ' selected' : ''}>${esc(x.i.text)}</option>`).join('')}</select></label>` : ''; })()}
    <div class="form-actions"><button class="primary small">Ponerlo en mi agenda</button><button type="button" class="text-button" data-act="hobby-plan-close">Cancelar</button></div>
    <small class="muted">«${esc(a.name)}»: aparecerá en tu agenda y en tu calendario a esa hora.</small></form>`;
}
function taskPlanForm(t) {
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), len = minOf(t) || (taskHistory(t.name, t.id) || {}).med || 45;
  const gap = dayInfo(today()).slots.find(x => x.kind === 'free' && x.e - Math.max(x.s, nowMin) >= Math.min(len, MIN_GAP));
  const st = gap ? Math.ceil(Math.max(gap.s, nowMin) / 5) * 5 : 17 * 60, en = Math.min(gap ? gap.e : 1439, st + len);
  return `<div class="item tp-form"><form data-form="task-plan-form" data-id="${esc(t.id)}" data-len="${len}" class="plan-form">
    <label class="fld"><span>Día</span><input class="field" name="date" type="date" value="${today()}" required></label>
    <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${fmtMin(st)}" required></label>
    <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${fmtMin(Math.max(en, st + 5))}" required></label>
    <div class="form-actions"><button class="primary small">Ponerla en mi agenda</button><button type="button" class="text-button" data-act="task-plan-close">Cancelar</button></div>
    <small class="muted">«${esc(t.name)}»: aparecerá en tu agenda y en tu calendario a esa hora.</small></form></div>`;
}
const sessMin = t => (t.sessions || []).reduce((a, x) => a + (+x.min || 0), 0);
const normWords = name => String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !/^\d+$/.test(w)).map(w => w.replace(/(es|s)$/, ''));
function similarName(a, b) {
  const A = new Set(normWords(a)), B = new Set(normWords(b));
  if (!A.size || !B.size) return false;
  let c = 0; A.forEach(w => { if (B.has(w)) c++; });
  return c / Math.min(A.size, B.size) >= .67 && c / Math.max(A.size, B.size) >= .5;
}
function taskHistory(name, selfId) {
  const v = data.tasks.filter(t => t.done && +t.actual > 0 && !same(t.id, selfId) && similarName(t.name, name)).map(t => +t.actual).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2);
  return { n: v.length, med: Math.round(mid / 5) * 5 || mid, min: v[0], max: v[v.length - 1] };
}
const histText = h => `Sueles tardar ${h.n > 1 ? 'unas ' : ''}${dur(h.med)}${h.n > 1 ? ` (${h.n} veces${h.min !== h.max ? `, entre ${dur(h.min)} y ${dur(h.max)}` : ''})` : ' (la última vez)'}`;
const WORK_CHIPS = [15, 30, 60, 120];
function taskWorkForm(t) {
  return `<div class="item tp-form work-form"><p class="muted tiny">¿Cuánto has avanzado en «${esc(t.name)}»? Seguirá pendiente.</p>
    <div class="chips">${WORK_CHIPS.map(m => `<button type="button" class="chip" data-act="work-add" data-id="${esc(t.id)}" data-min="${m}">${dur(m)}</button>`).join('')}
    <form data-form="work-form" data-id="${esc(t.id)}" class="inline-min"><input class="field" name="min" type="number" min="1" max="1440" inputmode="numeric" placeholder="otro, en min" aria-label="Minutos"><button class="text-button">Añadir</button></form>
    <button type="button" class="text-button" data-act="work-close">Cerrar</button></div></div>`;
}
function askTimeForm(t) {
  return `<div class="item tp-form work-form"><p class="muted tiny">¿Cuánto has tardado en «${esc(t.name)}»? Así te diré cuánto sueles tardar.</p>
    <div class="chips">${WORK_CHIPS.concat([180]).map(m => `<button type="button" class="chip" data-act="actual-set" data-id="${esc(t.id)}" data-min="${m}">${dur(m)}</button>`).join('')}
    <form data-form="actual-form" data-id="${esc(t.id)}" class="inline-min"><input class="field" name="min" type="number" min="1" max="1440" inputmode="numeric" placeholder="otro, en min" aria-label="Minutos"><button class="text-button">Guardar</button></form>
    <button type="button" class="text-button" data-act="actual-skip">Omitir</button></div></div>`;
}
function taskRow(t, showSpace = true, mv = false) {
  if (same(ui.editTask, t.id)) return taskEditForm(t);
  const sp = byId(data.spaces, t.spaceId);
  const meta = `<span class="chip-p p-${prioOf(t).toLowerCase()}">${prioOf(t)}</span>`
    + (minOf(t) ? `<span class="meta-t">⏱ ${dur(minOf(t))}</span>` : (!t.done && taskHistory(t.name, t.id) ? `<span class="meta-t est" title="${esc(histText(taskHistory(t.name, t.id)))}">≈ ${dur(taskHistory(t.name, t.id).med)}</span>` : ''))
    + ((t.sessions || []).length && !t.done ? `<span class="meta-t work">✎ ${t.sessions.length === 1 ? 'Trabajada 1 vez' : 'Trabajada ' + t.sessions.length + ' veces'} · ${dur(sessMin(t))}</span>` : '')
    + (t.done && +t.actual > 0 ? `<span class="meta-t work">Tardaste ${dur(t.actual)}</span>` : '')
    + (sp && showSpace ? `<span class="pill" style="background:${spaceColor(sp)}">${esc(sp.name)}</span>` : '')
    + (t.date ? `<span class="meta-t">${fmtDate(t.date)}</span>` : '')
    + ((t.subs || []).length || t.withSubs ? `<button type="button" class="meta-t sub-chip" data-act="task-subs" data-id="${esc(t.id)}" aria-expanded="${same(ui.taskSubs, t.id)}" aria-label="Subtareas">☑ ${(t.subs || []).filter(x => x.done).length}/${(t.subs || []).length}</button>` : '')
    + (t.repeat ? `<span class="meta-t" title="Se repite">↻ ${(REPEATS.find(r => r[0] === t.repeat) || [0, ''])[1].toLowerCase()}</span>` : '');
  const canPlan = !t.done && (ui.view === 'today' || ui.view === 'tasks'), open = same(ui.taskMenu, t.id);
  return `${taskRowMain(t, sp, meta, canPlan, open, mv)}${same(ui.taskSubs, t.id) ? subsPanel(t) : ''}`;
}
function subsPanel(t) {
  return `<div class="subs-panel">${(t.subs || []).map(s => `<div class="sub-item"><input type="checkbox" data-sub="${esc(t.id)}|${esc(s.id)}" ${s.done ? 'checked' : ''} aria-label="${esc(s.text)}"><span class="${s.done ? 'done' : ''}">${esc(s.text)}</span><button type="button" class="icon-btn" data-act="sub-del" data-id="${esc(t.id)}|${esc(s.id)}" aria-label="Quitar subtarea">×</button></div>`).join('')}
    <form data-form="sub-form" data-id="${esc(t.id)}" class="form-row"><input class="field" name="text" placeholder="Añadir subtarea…" required autocomplete="off" aria-label="Nueva subtarea"><button class="primary small" aria-label="Añadir subtarea">+</button></form></div>`;
}
function taskSlot(t) {
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), len = minOf(t) || (taskHistory(t.name, t.id) || {}).med || 45;
  const gap = dayInfo(today()).slots.find(x => x.kind === 'free' && x.e - Math.max(x.s, nowMin) >= Math.min(len, MIN_GAP));
  if (!gap) return null;
  const st = Math.ceil(Math.max(gap.s, nowMin) / 5) * 5;
  return { st, en: Math.min(gap.e, st + len) };
}
function taskPanel(t) {
  const slot = t.done ? null : taskSlot(t), open = !t.done && (ui.view === 'today' || ui.view === 'tasks');
  return `<div class="item task-panel" role="group" aria-label="Acciones de la tarea">
    ${open && slot ? `<button type="button" class="primary small" data-act="task-plan-now" data-id="${esc(t.id)}"><span>▦ Agendar hoy</span> ${fmtMin(slot.st)}–${fmtMin(slot.en)}</button>` : ''}
    <button type="button" class="text-button" data-act="task-check" data-id="${esc(t.id)}">${t.done ? '↺ Marcar pendiente' : '✓ Hecha'}</button>
    ${open ? `<button type="button" class="text-button" data-act="task-plan" data-id="${esc(t.id)}">${slot ? '🕒 Elegir otra hora' : '▦ Agendar'}</button>` : ''}
    <button type="button" class="text-button" data-act="edit-task" data-id="${esc(t.id)}">✎ Editar</button>
    ${t.date ? `<button type="button" class="text-button" data-act="ics-task" data-id="${esc(t.id)}">${calApp() === 'google' ? '📅 Añadir a Google Calendar' : '📅 Añadir a Calendario de Apple'}</button><button type="button" class="text-button" data-act="cd-from-task" data-id="${esc(t.id)}">⏳ Cuenta atrás</button>` : ''}
    <button type="button" class="text-button danger" data-act="del-task" data-id="${esc(t.id)}">× Eliminar</button></div>`;
}
function taskRowMain(t, sp, meta, canPlan, open, mv) {
  return `<div class="item task-item"${mv ? ` data-ro-item="${esc(t.id)}"` : ''}>${mv ? '<span class="grip" data-ro-grip title="Arrastra para ordenar" aria-label="Arrastrar para ordenar">⋮⋮</span>' : ''}<input type="checkbox" data-task="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Hecha">
    <div class="task-main tap" role="button" tabindex="0" data-act="task-menu" data-id="${esc(t.id)}" aria-expanded="${open}"><span class="${t.done ? (ui.view === 'today' ? 'done-soft' : 'done') : ''}">${esc(t.name)}</span><div class="meta">${meta}</div></div></div>${open ? taskPanel(t) : ''}${same(ui.taskPlan, t.id) ? taskPlanForm(t) : ''}${same(ui.taskWork, t.id) && !t.done ? taskWorkForm(t) : ''}${same(ui.askTime, t.id) && t.done ? askTimeForm(t) : ''}`;
}
const REPEATS = [['', 'No se repite'], ['daily', 'Cada día'], ['weekly', 'Cada semana'], ['monthly', 'Cada mes']];
const repeatSelect = v => `<select name="repeat" aria-label="Repetir">${REPEATS.map(([k, n]) => `<option value="${k}"${(v || '') === k ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
function nextRepeatDate(ds, rep) {
  const d = parseYmd(ds);
  if (rep === 'daily') d.setDate(d.getDate() + 1);
  else if (rep === 'weekly') d.setDate(d.getDate() + 7);
  else { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
  return ymd(d);
}
function spawnRepeat(t) {
  if (!t.repeat || t.nextId) return;
  let nd = nextRepeatDate(t.date || today(), t.repeat), guard = 0;
  while (nd <= today() && guard++ < 400) nd = nextRepeatDate(nd, t.repeat);
  const n = { ...t, id: uid(), date: nd, done: false, doneAt: '' }; delete n.nextId; delete n.sessions; delete n.actual; if (n.subs) n.subs = n.subs.map(s => ({ ...s, id: uid(), done: false }));
  t.nextId = n.id; data.tasks.push(n);
}
function unspawnRepeat(t) {
  if (!t.nextId) return;
  const n = byId(data.tasks, t.nextId);
  if (n && !n.done) data.tasks = data.tasks.filter(x => !same(x.id, t.nextId));
  delete t.nextId;
}
const REST_STARTERS = [['Dar un paseo', 30], ['Escuchar música', 20], ['Ver una serie sin pensar', 45], ['Tomar un té con calma', 15], ['Siesta corta', 20]];
const reorderApply = {
  cats: ids => { data.settings.catOrder = ids; data.settings.catCustom = true; },
  spaces: ids => { data.settings.spaceOrder = ids; data.settings.spaceCustom = true; },
  tasks: ids => { ids.forEach((id, i) => { const t = byId(data.tasks, id); if (t) t.ord = i; }); }
};
const moveBtns = () => '<span class="ro-btns"><button type="button" class="ro-btn" data-act="ro-move" data-dir="-1" aria-label="Subir">▲</button><button type="button" class="ro-btn" data-act="ro-move" data-dir="1" aria-label="Bajar">▼</button></span>';
const MAX_CARDS = 6;
const REST_CAT = 'Descanso';
const byAZ = (a, b) => String(a).localeCompare(String(b), 'es', { sensitivity: 'base' });
function orderedCats() {
  const names = [...new Set(data.activities.map(a => a.stack).filter(x => x && x !== REST_CAT))].sort(byAZ);
  if (data.settings.catCustom) {
    const ord = data.settings.catOrder || [], ix = n => { const i = ord.indexOf(n); return i < 0 ? 1e6 : i; };
    names.sort((a, b) => ix(a) - ix(b) || byAZ(a, b));
  }
  return [...names, REST_CAT];
}
const CAT_COLORS = ['#E7C99F', '#DDBBD3', '#B9D7C8', '#B9CBE5', '#E8C1B5', '#CEC2E4', '#E3D9A6', '#C8D3B3'];
function catColor(cat) {
  const c = (data.settings.catColors || {})[cat];
  if (/^#[0-9a-f]{6}$/i.test(c || '')) return c;
  if (cat === REST_CAT) return '#B9CBE5';
  const i = orderedCats().filter(x => x !== REST_CAT).indexOf(cat);
  return CAT_COLORS[(i < 0 ? 0 : i) % CAT_COLORS.length];
}
function orderedSpaces() {
  const l = [...data.spaces].sort((a, b) => byAZ(a.name, b.name));
  if (!data.settings.spaceCustom) return l;
  const ord = (data.settings.spaceOrder || []).map(String), ix = x => { const i = ord.indexOf(String(x.id)); return i < 0 ? 1e6 : i; };
  return l.sort((a, b) => ix(a) - ix(b) || byAZ(a.name, b.name));
}
function suggestionsForToday(info, nowMin) {
  const ts = today();
  const d3 = new Date(); d3.setDate(d3.getDate() + 3);
  const soon = ymd(d3);
  const urgency = t => !t.date ? 2 : t.date <= ts ? 0 : t.date <= soon ? 1 : 2;
  const score = t => PRIO_RANK[prioOf(t)] + urgency(t);
  const heavy = workMinutes(ts) >= workLimitMin();
  const planned = kind => new Set(data.plan.filter(p => p.date === ts && p.kind === kind).map(p => String(p.refId)));
  const plannedTasks = planned('task'), plannedActs = new Set([...planned('hobby'), ...planned('rest')].filter(x => x !== ''));
  const pending = data.tasks
    .filter(t => !t.done && !plannedTasks.has(String(t.id)) && !(heavy && isWorkSpace(byId(data.spaces, t.spaceId)) && prioOf(t) !== 'Alta'))
    .sort((a, b) => score(a) - score(b) || (a.date || '9999').localeCompare(b.date || '9999') || minOf(b) - minOf(a));
  const usedTasks = new Set(), usedActs = new Set(plannedActs);
  const planUsed = { tasks: new Set(), acts: new Set(plannedActs) };
  const out = [];
  for (const f of info.slots.filter(x => x.kind === 'free')) {
    const start = Math.ceil(Math.max(f.s, nowMin) / 5) * 5;
    const len = f.e - start;
    if (len < MIN_GAP) continue;
    const options = [];
    const evening0 = start >= 20 * 60;
    const hidden = data.settings.hideCats || [];
    const fitC = data.activities.filter(a => a.minutes <= len);
    const rankedC = rankActs(fitC, ts + '|' + f.s).map((a, i) => ({ a, i, p: (evening0 && a.energy !== 'Baja' ? 1 : 0) + (plannedActs.has(String(a.id)) ? 1 : 0) })).sort((x, y) => x.p - y.p || x.i - y.i).map(x => x.a);
    const genericRest = { kind: 'rest', ref: '', cat: REST_CAT, title: len >= 90 ? 'Descansar o pasear' : 'Descansar un rato', min: Math.min(30, len), sub: `${Math.min(30, len)} min` };
    const catCards = orderedCats().filter(c => !hidden.includes(c)).map(cat => {
      const list = rankedC.filter(a => a.stack === cat);
      if (!list.length) return cat === REST_CAT ? genericRest : null;
      const key = f.s + '|' + cat, a = list[(ui.shuffle[key] || 0) % list.length];
      const g = goalOf(a), wk = weekCount(a.id);
      const item = pickItem(a, key);
      return { kind: cat === REST_CAT ? 'rest' : 'hobby', ref: a.id, cat, key, item, ikey: 'i|' + key, more: list.length > 1, all: list.map(x => ({ ref: x.id, title: x.name, min: x.minutes })), title: a.name, min: a.minutes, sub: `${a.minutes} min${g && wk < g ? ' · ' + wk + '/' + g + ' esta semana' : ''}` };
    }).filter(Boolean);
    const task = pending.find(t => !usedTasks.has(String(t.id)) && (!minOf(t) || minOf(t) <= len));
    if (task) {
      usedTasks.add(String(task.id));
      const sp = byId(data.spaces, task.spaceId);
      const late = task.date && task.date < ts ? ' (atrasada)' : task.date === ts ? ' (para hoy)' : '';
      options.push({ icon: '☷', kind: 'task', ref: task.id, min: Math.min(minOf(task) || 45, len),
        text: `Avanzar con «${esc(task.name)}»${sp ? ' · ' + esc(sp.name) : ''}${minOf(task) ? ' · ⏱ ' + dur(minOf(task)) : ''}${prioOf(task) === 'Alta' ? ' · prioridad alta' : ''}${late}` });
    }
    const evening = start >= 20 * 60;
    const fit = data.activities.filter(a => a.minutes <= len && !usedActs.has(String(a.id)) && (!evening || a.energy === 'Baja'));
    for (const a of pickAlternatives(fit, ts + '|' + f.s, 2)) {
      usedActs.add(String(a.id));
      const g = goalOf(a), wk = weekCount(a.id);
      options.push({ icon: '✧', kind: 'hobby', ref: a.id, min: a.minutes,
        text: `${esc(a.name)} <small>(${a.minutes} min · ${esc(a.stack)}${g && wk < g ? ` · ${wk}/${g} esta semana` : ''})</small>` });
    }
    options.push({ icon: '☾', kind: 'rest', ref: '', min: Math.min(30, len), text: len >= 90 ? 'Descansar un rato, un paseo o no hacer nada' : 'Descansar un rato' });
    const restC = catCards.filter(c => c.cat === REST_CAT), othersC = catCards.filter(c => c.cat !== REST_CAT);
    const cards = { main: [...othersC.slice(0, MAX_CARDS - restC.length), ...restC], more: [] };
    out.push({ s: start, fs: f.s, e: f.e, len, options, cards, plan: [] });
  }
  return out;
}
const HIDE_SIGNIN_KEY = 'planetme-hide-signin';
function showSignin() {
  const S = window.LifeSync && window.LifeSync.state;
  if (!S || !S.configured || !S.ready || S.user) return false;
  try { return !localStorage.getItem(HIDE_SIGNIN_KEY); } catch { return true; }
}
function renderTopAccount() {
  const el = $('#top-account'); if (!el) return;
  const S = window.LifeSync && window.LifeSync.state;
  if (!S || S.loading || !S.configured || !S.ready) { el.hidden = true; return; }
  el.hidden = false;
  if (!S.user) { el.className = 'top-account'; el.title = 'Iniciar sesión (Google o correo)'; el.innerHTML = '<span>Entrar</span>'; return; }
  const name = (S.user.name || S.user.email || '').split(' ')[0];
  const stat = S.status === 'syncing' ? 'Sincronizando…' : S.status === 'offline' ? 'Sin conexión' : S.status === 'error' ? 'Error al sincronizar' : 'Sincronizado';
  el.className = 'top-account signed' + (S.status === 'error' || S.status === 'offline' ? ' warn' : '');
  el.title = `${S.user.email} · ${stat}`;
  el.innerHTML = (S.user.photo ? `<img src="${esc(S.user.photo)}" alt="" referrerpolicy="no-referrer">` : `<i>${esc((name[0] || '?').toUpperCase())}</i>`) + `<span>${esc(name)}</span>`;
}
function trackerCard() {
  const wk = weekStartYmd(), e = new Date(parseYmd(wk)); e.setDate(e.getDate() + 6);
  const logs = data.log.filter(l => l.date >= wk && l.date <= ymd(e)), mins = logs.reduce((t, l) => t + (+l.minutes || 0), 0), sk = streak();
  return `<button type="button" class="sky-card tracker-card" data-act="go" data-id="tracker" aria-label="Abrir el Tracker">
    <span class="sc-icon" aria-hidden="true">◔</span>
    <span class="sc-main"><small>TRACKER · ESTA SEMANA</small><b>${logs.length ? `${logs.length} ${logs.length === 1 ? 'sesión' : 'sesiones'} · ${dur(mins)}` : 'Aún sin sesiones'}</b>
      <small>${sk > 1 ? `Racha: ${sk} días seguidos` : 'Cada rato para ti cuenta'}</small></span>
    <span class="sc-go" aria-hidden="true">→</span></button>`;
}
function skyCard() {
  const total = skyList().length, level = levelOf(total), into = total % STARS_PER_LEVEL;
  const cur = weekStats()[weekStartYmd()] || { tp: 0, h: 0, r: 0 };
  const next = PLANETS[level - 1];
  return `<button type="button" class="sky-card" data-act="go" data-id="sky" aria-label="Abrir Mi cielo">
    <span class="sc-icon" aria-hidden="true">✦</span>
    <span class="sc-main"><small>MI CIELO · NIVEL ${level}</small><b>${esc(LEVELS[Math.min(level - 1, LEVELS.length - 1)])}</b>
      <span class="bar"><i style="width:${Math.round(into / STARS_PER_LEVEL * 100)}%"></i></span>
      <small>${total} ${total === 1 ? 'estrella' : 'estrellas'} · faltan ${STARS_PER_LEVEL - into} para el nivel ${level + 1}${next ? ' (' + next[0] + ')' : ''}</small></span>
    <span class="sc-go" aria-hidden="true">→</span></button>`;
}
