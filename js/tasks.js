'use strict';
/* ---------- Tareas con espacios ---------- */
const generalName = () => (data.settings.generalName || '').trim() || 'General';
function spaceCard(sp) {
  const id = sp ? sp.id : '';
  const list = data.tasks
    .filter(t => sp ? same(t.spaceId, sp.id) : !t.spaceId || !byId(data.spaces, t.spaceId))
    .sort((a, b) => (a.done - b.done) || (PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]) || (a.date || '9999').localeCompare(b.date || '9999'));
  const pend = list.filter(t => !t.done).length;
  const name = sp ? sp.name : generalName();
  const color = sp ? sp.color : '#e6eee6';
  return `<article class="stack-card space-card"${sp ? ` data-ro-item="${esc(sp.id)}"` : ''}>
    <div class="space-top">${sp ? '<span class="grip" data-ro-grip title="Arrastra para ordenar" aria-label="Arrastrar para ordenar">⋮⋮</span>' + moveBtns() : ''}<span class="pill" style="background:${color}">${esc(name)}</span><small>${pend} pendiente${pend === 1 ? '' : 's'}</small></div>
    <h3>${esc(name)}</h3>
    <div class="space-tasks">${list.filter(t => !t.done).map(t => taskRow(t, false)).join('') || '<p class="empty small">Sin tareas pendientes</p>'}</div>
    ${list.some(t => t.done) ? `<details class="sugg-more done-fold"><summary>Completadas (${list.filter(t => t.done).length})</summary>${list.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).map(t => taskRow(t, false)).join('')}</details>` : ''}
    <form class="form-row mini" data-form="task-form">
      <input type="hidden" name="space" value="${esc(id)}">
      <input class="field" name="name" placeholder="Nueva tarea…" required aria-label="Nueva tarea">
      <div class="mini-row">
        <input class="field date" name="date" type="date" value="" aria-label="Fecha (opcional)">
        ${minutesSelect(0)}${prioritySelect('Media')}
        <button class="primary" aria-label="Añadir tarea">+</button>
      </div>
    </form>
    ${!sp ? '<div class="card-actions"><button class="text-button" data-act="rename-general">Renombrar</button></div>' : ''}
    ${sp ? `<div class="card-actions"><button class="text-button" data-act="toggle-work" data-id="${esc(sp.id)}">${isWorkSpace(sp) ? 'Espacio de trabajo ✓' : 'Marcar como trabajo'}</button><button class="text-button" data-act="rename-space" data-id="${esc(sp.id)}">Renombrar</button><button class="text-button danger" data-act="del-space" data-id="${esc(sp.id)}">Eliminar</button></div>` : ''}
  </article>`;
}
const addDaysYmd = n => { const x = new Date(); x.setDate(x.getDate() + n); return ymd(x); };
function renderTaskDays() {
  const ts = today(), tom = addDaysYmd(1), wk = addDaysYmd(7);
  const pend = data.tasks.filter(t => !t.done).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]);
  const groups = [['Atrasadas', t => t.date && t.date < ts, 'late'], ['Hoy', t => t.date === ts], ['Mañana', t => t.date === tom], ['Esta semana', t => t.date > tom && t.date <= wk], ['Más adelante', t => t.date > wk], ['Sin fecha', t => !t.date]];
  const done = data.tasks.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const html = groups.map(([name, fn, cls]) => { const l = pend.filter(fn); return l.length ? `<section class="panel day-group ${cls || ''}"><div class="section-head"><div><h2>${name}</h2></div><small class="muted">${l.length}</small></div>${l.map(t => taskRow(t)).join('')}</section>` : ''; }).join('');
  return `<section class="panel"><h2>Nueva tarea</h2>
      <form class="form-row mini" data-form="task-form">
        <input class="field" name="name" placeholder="Nueva tarea…" required aria-label="Nueva tarea">
        <div class="mini-row"><select name="space" aria-label="Espacio"><option value="">${esc(generalName())}</option>${data.spaces.map(sp => `<option value="${esc(sp.id)}">${esc(sp.name)}</option>`).join('')}</select>
          <input class="field date" name="date" type="date" value="" aria-label="Fecha (opcional)">${minutesSelect(0)}${prioritySelect('Media')}${repeatSelect('')}<button class="primary" aria-label="Añadir tarea">+</button></div>
      </form></section>
    ${html || '<section class="panel"><p class="empty">Sin tareas pendientes. ¡Disfruta del día! ✦ <button class="text-button" data-act="capture-open">¿Apuntas algo?</button></p></section>'}
    ${done.length ? `<section class="panel"><details class="sugg-more"><summary>Completadas (${done.length})</summary>${done.map(t => taskRow(t)).join('')}</details></section>` : ''}`;
}
function renderTasks() {
  const seg = `<div class="seg" role="tablist" aria-label="Cómo ver tus tareas"><button type="button" role="tab" class="${ui.taskView === 'spaces' ? 'on' : ''}" data-act="task-view" data-id="spaces">Por espacio</button><button type="button" role="tab" class="${ui.taskView === 'days' ? 'on' : ''}" data-act="task-view" data-id="days">Por día</button></div>`;
  if (ui.taskView === 'days') { $('#app').innerHTML = head('Mis tareas', 'Saca las ideas de tu cabeza y dales un lugar.') + seg + renderTaskDays(); return; }
  const loose = data.tasks.some(t => !t.spaceId || !byId(data.spaces, t.spaceId));
  $('#app').innerHTML = head('Mis tareas', 'Saca las ideas de tu cabeza y dales un lugar.') + seg + `
    <section class="panel">
      <h2>Crea un espacio</h2>
      <form id="space-form" class="form-row"><input class="field" name="name" placeholder="Ej. Trabajo, Máster, Boda…" required maxlength="40"><button class="primary">Guardar</button>
        <label class="check span-all"><input type="checkbox" name="work"> Es un espacio de trabajo ${ask('Los días largos no verás sus tareas como sugerencia, salvo las prioritarias.')}</label></form>
    </section>
    <div class="section-head"><div><h2>Tus espacios</h2></div></div>
    ${data.spaces.length > 1 ? `<p class="muted tiny sort-note">${data.settings.spaceCustom ? 'Los has ordenado a tu gusto. <button class="text-button" data-act="space-az">Volver al orden A–Z</button>' : 'Van por orden alfabético. Arrastra ⋮⋮ para ordenarlos a tu gusto.'}</p>` : ''}
    <div class="stack-grid" data-ro="spaces">${orderedSpaces().map(spaceCard).join('')}${loose || !data.spaces.length ? spaceCard(null) : ''}</div>`;
}
