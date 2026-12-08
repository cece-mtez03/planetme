'use strict';
/* ---------- Tareas con espacios ---------- */
const generalName = () => (data.settings.generalName || '').trim() || 'General';
function renameSpace(sp, n) { // el nombre también vive en los planes y gastos que la usan
  const old = sp.name; data.plan.forEach(p => { if (p.cat && norm(p.cat) === norm(old)) p.cat = n; }); data.expenses.forEach(x => { if (x.cat && norm(x.cat) === norm(old)) x.cat = n; }); sp.name = n;
}
function deleteSpace(sp) {
  data.tasks.forEach(t => { if (same(t.spaceId, sp.id)) t.spaceId = ''; });
  data.plan.forEach(p => { if (p.cat && norm(p.cat) === norm(sp.name)) delete p.cat; }); data.expenses.forEach(x => { if (x.cat && norm(x.cat) === norm(sp.name)) x.cat = 'Otros'; });
  data.spaces = data.spaces.filter(x => !same(x.id, sp.id));
}
function mergeSpaces(fromId, toId) {
  const a = byId(data.spaces, fromId), b = byId(data.spaces, toId); if (!a || !b || a === b) return;
  data.tasks.forEach(t => { if (same(t.spaceId, a.id)) t.spaceId = b.id; });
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
  if (!sp) return `<form class="space-edit" data-form="space-edit-form" data-id="general"><input class="field" name="name" value="${esc(generalName())}" required maxlength="40" aria-label="Nombre"><div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="space-edit" data-id="general">Cancelar</button></div></form>`;
  return `<form class="space-edit" data-form="space-edit-form" data-id="${esc(id)}">
    <input class="field" name="name" value="${esc(sp.name)}" required maxlength="40" aria-label="Nombre de la categoría">
    <div class="edit-line"><label class="cat-color" title="Color de la categoría"><input type="color" name="color" value="${spaceColor(sp)}" aria-label="Color de la categoría"><span style="background:${spaceColor(sp)}"></span></label>
      <label class="check"><input type="checkbox" name="work"${isWorkSpace(sp) ? ' checked' : ''}> Cuenta como trabajo</label></div>
    <div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="space-edit" data-id="${esc(id)}">Cancelar</button><span class="grow"></span><button type="button" class="text-button danger" data-act="del-space" data-id="${esc(id)}">Eliminar categoría</button></div></form>`;
}
function spaceCard(sp) {
  const id = sp ? sp.id : '';
  const list = data.tasks
    .filter(t => sp ? same(t.spaceId, sp.id) : !t.spaceId || !byId(data.spaces, t.spaceId))
    .sort((a, b) => (a.done - b.done) || (PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]) || (a.date || '9999').localeCompare(b.date || '9999'));
  const pend = list.filter(t => !t.done).length;
  const name = sp ? sp.name : generalName(), color = spaceColor(sp), eid = sp ? sp.id : 'general';
  return `<article class="stack-card space-card" style="--cc:${color}"${sp ? ` data-ro-item="${esc(sp.id)}"` : ''}>
    <div class="stack-head">${sp ? '<span class="grip" data-ro-grip title="Arrastra para ordenar" aria-label="Arrastrar para ordenar">⋮⋮</span>' + moveBtns() : ''}<h3>${esc(name)}</h3><button class="icon-btn" data-act="space-edit" data-id="${esc(eid)}" aria-label="Editar ${esc(name)}" title="Editar">✎</button><small class="muted">${pend} pendiente${pend === 1 ? '' : 's'}</small><button class="icon-btn add-btn" data-act="add-to-space" data-id="${esc(id)}" aria-label="Añadir una tarea a ${esc(name)}" title="Añadir una tarea">＋</button></div>
    ${same(ui.editSpace, eid) ? spaceEdit(sp) : ''}
    <div class="space-tasks">${list.filter(t => !t.done).map(t => taskRow(t, false)).join('') || '<p class="empty small">Sin tareas pendientes</p>'}</div>
    ${list.some(t => t.done) ? `<details class="sugg-more done-fold"><summary>Completadas (${list.filter(t => t.done).length})</summary>${list.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).map(t => taskRow(t, false)).join('')}</details>` : ''}
  </article>`;
}
const taskAddForm = sel => `<form class="form-row mini" data-form="task-form">
        <div class="add-line"><input class="field" name="name" placeholder="Nueva tarea…" required aria-label="Nueva tarea"><button class="primary" aria-label="Añadir tarea">+</button></div>
        <details class="more-opts"${sel === undefined ? '' : ' open'}><summary>Categoría, fecha, duración y repetición</summary><div class="mini-row"><select name="space" aria-label="Categoría"><option value=""${!sel ? ' selected' : ''}>${esc(generalName())}</option>${data.spaces.map(sp => `<option value="${esc(sp.id)}"${same(sel, sp.id) ? ' selected' : ''}>${esc(sp.name)}</option>`).join('')}</select>
          <input class="field date" name="date" type="date" value="" aria-label="Fecha (opcional)">${minutesSelect(0)}${prioritySelect('Media')}${repeatSelect('')}</div></details>
      </form>`;
const addDaysYmd = n => { const x = new Date(); x.setDate(x.getDate() + n); return ymd(x); };
function renderTaskDays() {
  const ts = today(), tom = addDaysYmd(1), wk = addDaysYmd(7);
  const pend = data.tasks.filter(t => !t.done).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]);
  const groups = [['Atrasadas', t => t.date && t.date < ts, 'late'], ['Hoy', t => t.date === ts], ['Mañana', t => t.date === tom], ['Esta semana', t => t.date > tom && t.date <= wk], ['Más adelante', t => t.date > wk], ['Sin fecha', t => !t.date]];
  const done = data.tasks.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const html = groups.map(([name, fn, cls]) => { const l = pend.filter(fn); return l.length ? `<section class="panel day-group ${cls || ''}"><div class="section-head"><div><h2>${name}</h2></div><small class="muted">${l.length}</small></div>${l.map(t => taskRow(t)).join('')}</section>` : ''; }).join('');
  return `<section class="panel">${taskAddForm()}</section>
    ${html || '<section class="panel"><p class="empty">Sin tareas pendientes. ¡Disfruta del día! ✦ <button class="text-button" data-act="capture-open">¿Apuntas algo?</button></p></section>'}
    ${done.length ? `<section class="panel"><details class="sugg-more"><summary>Completadas (${done.length})</summary>${done.map(t => taskRow(t)).join('')}</details></section>` : ''}`;
}
function renderTasks() {
  const seg = `<div class="seg" role="tablist" aria-label="Cómo ver tus tareas"><button type="button" role="tab" class="${ui.taskView === 'spaces' ? 'on' : ''}" data-act="task-view" data-id="spaces">Por espacio</button><button type="button" role="tab" class="${ui.taskView === 'days' ? 'on' : ''}" data-act="task-view" data-id="days">Por día</button></div>`;
  if (ui.taskView === 'days') { $('#app').innerHTML = head('Mis tareas') + seg + renderTaskDays(); return; }
  const loose = data.tasks.some(t => !t.spaceId || !byId(data.spaces, t.spaceId));
  $('#app').innerHTML = head('Mis tareas') + seg + `
    <div class="new-space">${ui.newSpace ? `<form id="space-form" class="form-row"><input class="field" name="name" placeholder="Ej. Trabajo, Máster, Belleza…" required maxlength="40" aria-label="Nombre de la categoría"><label class="cat-color" title="Color"><input type="color" name="color" value="${SPACE_COLORS[data.spaces.length % SPACE_COLORS.length]}" aria-label="Color"><span style="background:${SPACE_COLORS[data.spaces.length % SPACE_COLORS.length]}"></span></label><label class="check"><input type="checkbox" name="work"> Cuenta como trabajo</label><button class="primary">Crear</button><button type="button" class="text-button" data-act="new-space">Cancelar</button></form>` : '<button class="primary small" data-act="new-space">＋ Nueva categoría</button>'}</div>
        ${data.settings.spaceCustom ? '<p class="muted tiny sort-note"><button class="text-button" data-act="space-az">Volver al orden A–Z</button></p>' : ''}
    <div class="stack-grid" data-ro="spaces">${orderedSpaces().map(spaceCard).join('')}${loose || !data.spaces.length ? spaceCard(null) : ''}</div>
    <section class="panel" id="task-form-panel"><h2>Añade una tarea</h2>${taskAddForm(ui.newTaskSpace === undefined ? undefined : ui.newTaskSpace)}</section>`;
}
