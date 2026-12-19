'use strict';
/* ---------- Tareas con espacios ---------- */
const generalName = () => (data.settings.generalName || '').trim() || 'General';
const TASK_FILTERS = [['', 'Todas'], ['alta', 'Prioridad alta'], ['hoy', 'Para hoy'], ['fecha', 'Con fecha'], ['sinfecha', 'Sin fecha'], ['rep', 'Que se repiten']];
const taskFiltering = () => !!(ui.tq || ui.tf);
function taskVisible(t) {
  if (taskCatHidden(t.spaceId)) return false;
  if (ui.tq && !norm(t.name).includes(norm(ui.tq))) return false;
  const f = ui.tf; if (!f) return true;
  return f === 'alta' ? prioOf(t) === 'Alta' : f === 'hoy' ? t.date === today() : f === 'fecha' ? !!t.date : f === 'sinfecha' ? !t.date : f === 'rep' ? !!t.repeat : true;
}
const filterBar = (id, ph, q, f, list) => `<div class="filter-bar"><input type="search" class="field" id="${id}-q" placeholder="${ph}" value="${esc(q || '')}" aria-label="${ph}" autocomplete="off"><select id="${id}-f" aria-label="Filtrar">${list.map(([v, n]) => `<option value="${esc(v)}"${(f || '') === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
function renameSpace(sp, n) { // el nombre también vive en los planes y gastos que la usan
  const old = sp.name; data.routines.forEach(r => { if (r.cat && norm(r.cat) === norm(old)) r.cat = n; }); data.plan.forEach(p => { if (p.cat && norm(p.cat) === norm(old)) p.cat = n; }); data.expenses.forEach(x => { if (x.cat && norm(x.cat) === norm(old)) x.cat = n; }); sp.name = n;
}
function deleteSpace(sp) {
  data.routines.forEach(r => { if (r.cat && norm(r.cat) === norm(sp.name)) delete r.cat; });
  data.tasks.forEach(t => { if (same(t.spaceId, sp.id)) t.spaceId = ''; });
  data.plan.forEach(p => { if (p.cat && norm(p.cat) === norm(sp.name)) delete p.cat; }); data.expenses.forEach(x => { if (x.cat && norm(x.cat) === norm(sp.name)) x.cat = 'Otros'; });
  data.spaces = data.spaces.filter(x => !same(x.id, sp.id));
}
function mergeSpaces(fromId, toId) {
  const a = byId(data.spaces, fromId), b = byId(data.spaces, toId); if (!a || !b || a === b) return;
  data.tasks.forEach(t => { if (same(t.spaceId, a.id)) t.spaceId = b.id; });
  data.routines.forEach(r => { if (r.cat && norm(r.cat) === norm(a.name)) r.cat = b.name; });
  data.plan.forEach(p => { if (p.cat && norm(p.cat) === norm(a.name)) p.cat = b.name; }); data.expenses.forEach(x => { if (x.cat && norm(x.cat) === norm(a.name)) x.cat = b.name; });
  if (isWorkSpace(a)) b.work = true;
  data.spaces = data.spaces.filter(x => x !== a);
}
function mergeHobbyCat(from, to) {
  const st = data.settings, sw = l => [...new Set((l || []).map(x => x === from ? to : x))];
  data.activities.forEach(a => { if (a.stack === from) a.stack = to; });
  st.catOrder = sw(st.catOrder); st.hideCats = sw(st.hideCats); if (st.catColors) delete st.catColors[from];
}
function spaceEdit(sp) {
  const id = sp ? sp.id : 'general';
  if (!sp) return `<form class="space-edit" data-form="space-edit-form" data-id="general"><input class="field" name="name" value="${esc(generalName())}" required maxlength="40" aria-label="Nombre"><div class="edit-line">${colorField('color', spaceColor(null))}</div><div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="space-edit" data-id="general">Cancelar</button></div></form>`;
  return `<form class="space-edit" data-form="space-edit-form" data-id="${esc(id)}">
    <input class="field" name="name" value="${esc(sp.name)}" required maxlength="40" aria-label="Nombre de la categoría">
    <div class="edit-line"><label class="cat-color" title="Color de la categoría"><input type="color" name="color" value="${spaceColor(sp)}" aria-label="Color de la categoría"><span style="background:${spaceColor(sp)}"></span></label>
      <label class="check"><input type="checkbox" name="work"${isWorkSpace(sp) ? ' checked' : ''}> Cuenta como trabajo</label></div>
    <div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="space-edit" data-id="${esc(id)}">Cancelar</button><span class="grow"></span><button type="button" class="text-button danger" data-act="del-space" data-id="${esc(id)}">Eliminar categoría</button></div></form>`;
}
const ordOf = t => typeof t.ord === 'number' ? t.ord : 1e9; // orden manual (▲▼); sin él, prioridad y fecha
const spaceList = sp => data.tasks
  .filter(t => (sp ? same(t.spaceId, sp.id) : !t.spaceId || !byId(data.spaces, t.spaceId)) && taskVisible(t))
  .sort((a, b) => (a.done - b.done) || (ordOf(a) - ordOf(b)) || (PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]) || (a.date || '9999').localeCompare(b.date || '9999'));
function spaceCard(sp) {
  const id = sp ? sp.id : '';
  const list = spaceList(sp);
  if (taskFiltering() && !list.length) return '';
  const pend = list.filter(t => !t.done).length;
  const name = sp ? sp.name : generalName(), color = spaceColor(sp), eid = sp ? sp.id : 'general';
  return `<article class="stack-card space-card" style="--cc:${color}"${sp ? ` data-ro-item="${esc(sp.id)}"` : ''}>
    <div class="stack-head">${sp ? '<span class="grip" data-ro-grip title="Arrastra para ordenar" aria-label="Arrastrar para ordenar">⋮⋮</span>' + moveBtns() : ''}<h3>${esc(name)}</h3><button class="icon-btn" data-act="space-edit" data-id="${esc(eid)}" aria-label="Editar ${esc(name)}" title="Editar">✎</button><small class="muted">${pend} pendiente${pend === 1 ? '' : 's'}</small><button class="icon-btn add-btn" data-act="add-to-space" data-id="${esc(id)}" aria-label="Añadir una tarea a ${esc(name)}" title="Añadir una tarea">＋</button></div>
    ${same(ui.editSpace, eid) ? spaceEdit(sp) : ''}
    <div class="space-tasks">${list.filter(t => !t.done).map(t => taskRow(t, false, !taskFiltering() && list.filter(x => !x.done).length > 1)).join('') || '<p class="empty small">Sin tareas pendientes</p>'}</div>
    ${list.some(t => !t.done && typeof t.ord === 'number') ? `<p class="muted tiny sort-note"><button class="text-button" data-act="task-auto" data-id="${esc(id)}">Volver al orden automático</button></p>` : ''}
    ${list.some(t => t.done) ? `<details class="sugg-more done-fold"><summary>Completadas (${list.filter(t => t.done).length})</summary>${list.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).map(t => taskRow(t, false)).join('')}</details>` : ''}
  </article>`;
}
const taskAddForm = sel => { let sp = sel ? byId(data.spaces, sel) : null; if (sp && taskCatHidden(sp.id)) sp = null;
  const vis = data.spaces.filter(x => !taskCatHidden(x.id)), first = !sp && taskCatHidden('') && vis[0]; if (first) sp = first;
  return `<form class="form-row mini task-add" data-form="task-form" autocomplete="off">
        <div class="add-line"><input class="field" name="name" placeholder="Nueva tarea…" required aria-label="Nueva tarea"><button class="primary" aria-label="Añadir tarea">+</button></div>
        <div class="mini-row"><input class="field cat-in" name="space" list="space-list" placeholder="Categoría" value="${esc(sp ? sp.name : '')}" aria-label="Categoría (escribe una nueva para crearla)" maxlength="40"><datalist id="space-list">${(taskCatHidden('') ? '' : `<option value="${esc(generalName())}">`) + vis.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
          <input class="field date" name="date" type="date" value="" aria-label="Fecha (opcional)">${minutesSelect(0)}${prioritySelect('Media')}${repeatSelect('')}</div>
      </form>`; };
const addDaysYmd = n => { const x = new Date(); x.setDate(x.getDate() + n); return ymd(x); };
function taskTools() {
  const hid = data.spaces.filter(sp => taskCatHidden(sp.id)).length + (taskCatHidden('') ? 1 : 0);
  return filterBar('task', 'Buscar tarea…', ui.tq, ui.tf, TASK_FILTERS) + (hid ? `<p class="muted tiny hid-note">${hid} categoría${hid === 1 ? '' : 's'} oculta${hid === 1 ? '' : 's'} en Mis tareas. <button class="text-button" data-act="open-cats">Gestionar</button></p>` : '');
}
function renderTaskDays() {
  const ts = today(), tom = addDaysYmd(1), wk = addDaysYmd(7);
  const pend = data.tasks.filter(t => !t.done && taskVisible(t)).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]);
  const groups = [['Atrasadas', t => t.date && t.date < ts, 'late'], ['Hoy', t => t.date === ts], ['Mañana', t => t.date === tom], ['Esta semana', t => t.date > tom && t.date <= wk], ['Más adelante', t => t.date > wk], ['Sin fecha', t => !t.date]];
  const done = data.tasks.filter(t => t.done && taskVisible(t)).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const html = groups.map(([name, fn, cls]) => { const l = pend.filter(fn); return l.length ? `<section class="panel day-group ${cls || ''}"><div class="section-head"><div><h2>${name}</h2></div><small class="muted">${l.length}</small></div>${l.map(t => taskRow(t)).join('')}</section>` : ''; }).join('');
  return `${taskTools()}
    ${html || '<section class="panel"><p class="empty">Sin tareas pendientes. ¡Disfruta del día! ✦ <button class="text-button" data-act="capture-open">¿Apuntas algo?</button></p></section>'}
    ${done.length ? `<section class="panel"><details class="sugg-more"><summary>Completadas (${done.length})</summary>${done.map(t => taskRow(t)).join('')}</details></section>` : ''}
    <section class="panel" id="task-form-panel">${taskAddForm()}</section>`;
}
function renderTasks() {
  const seg = `<div class="seg" role="tablist" aria-label="Cómo ver tus tareas"><button type="button" role="tab" class="${ui.taskView === 'spaces' ? 'on' : ''}" data-act="task-view" data-id="spaces">Ver por categoría</button><button type="button" role="tab" class="${ui.taskView === 'days' ? 'on' : ''}" data-act="task-view" data-id="days">Ver por día</button></div>`;
  if (ui.taskView === 'days') { $('#app').innerHTML = head('Mis tareas') + seg + renderTaskDays(); return; }
  const loose = data.tasks.some(t => !t.spaceId || !byId(data.spaces, t.spaceId));
  const cards = orderedSpaces().filter(sp => !taskCatHidden(sp.id)).map(spaceCard).join('') + ((loose || !data.spaces.length) && !taskCatHidden('') ? spaceCard(null) : '');
  $('#app').innerHTML = head('Mis tareas') + seg + taskTools() + `
    ${data.settings.spaceCustom ? '<p class="muted tiny sort-note"><button class="text-button" data-act="space-az">Volver al orden A–Z</button></p>' : ''}
    ${cards ? `<div class="stack-grid" data-ro="spaces">${cards}</div>` : '<section class="panel"><p class="empty">No hay tareas que coincidan.</p></section>'}
    <section class="panel" id="task-form-panel">${taskAddForm(ui.newTaskSpace)}</section>`;
}
