
const weekFocus = () => data.tasks.filter(t => t.fw === weekStartYmd());
const openTasks = () => data.tasks.filter(t => !t.done).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
function weekProgress(wk) {
  const end = addToYmd(wk, 6), inWk = d => d >= wk && d <= end;
  const ts = data.tasks.filter(t => (t.date && inWk(t.date)) || (!t.date && t.done && t.doneAt && inWk(t.doneAt)));
  const ps = data.plan.filter(p => p.kind === 'task' && inWk(p.date));
  return { done: ts.filter(t => t.done).length + ps.filter(p => p.done).length, total: ts.length + ps.length };
}
function reviewWeek() {
  const dow = new Date().getDay(), cur = weekStartYmd();
  return dow === 0 ? cur : dow === 1 ? addToYmd(cur, -7) : null;
}
const reviewDue = () => { const w = reviewWeek(); return !!w && data.settings.revDone !== w; };
function weekCard() {
  const wk = weekStartYmd(), items = weekFocus(), pr = weekProgress(wk), pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
  const rows = items.map(t => `<div class="focus-row${t.done ? ' done' : ''}"><label><input type="checkbox" data-task="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Hecha"><span>${esc(t.name)}</span></label><button type="button" class="icon-btn" data-act="focus-off" data-id="${esc(t.id)}" aria-label="Quitar de mi foco" title="Quitar de mi foco">×</button></div>`).join('');
  const cand = openTasks().filter(t => t.fw !== wk).slice(0, 8);
  const pick = ui.focusPick && items.length < 3 ? (cand.length ? `<div class="focus-pick">${cand.map(t => `<button type="button" class="text-button" data-act="focus-add" data-id="${esc(t.id)}">☆ ${esc(t.name)}</button>`).join('')}</div>` : '<p class="muted tiny">No tienes tareas pendientes. Crea una en Mis tareas.</p>') : '';
  return `<section class="panel focus-card" id="week-card"><div class="section-head"><div><h2>Mi foco de la semana</h2>${items.length ? '' : '<p class="muted tiny">Elige hasta 3 tareas importantes de las que ya tienes.</p>'}</div>${items.length < 3 ? `<button type="button" class="text-button" data-act="focus-pick">${ui.focusPick ? 'Cerrar' : '＋ Elegir tarea'}</button>` : ''}</div>
    ${rows}${pick}
    <div class="week-prog"><div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <small>${pr.total ? `<span>Llevas</span> ${pr.done} <span>de</span> ${pr.total} <span>tareas de esta semana</span>` : '<span>Aún no tienes tareas con fecha esta semana</span>'}</small>
      <button class="text-button" data-act="rev-open">Revisar mi semana</button></div></section>`;
}
function reviewCard() {
  if (!(reviewDue() || ui.revOpen)) return '';
  const wk = reviewWeek() || weekStartYmd(), next = addToYmd(wk, 7), pr = weekProgress(wk);
  const open = data.tasks.filter(t => !t.done && t.date && t.date < next);
  const hab = data.habits.length ? habWeekGood(wk) : null;
  return `<section class="panel review-card" id="review-card"><div class="section-head"><div><p class="eyebrow">DOS MINUTOS</p><h2>Revisión de la semana</h2></div><button class="text-button" data-act="rev-close">Ahora no</button></div>
    <p><b>${pr.done}</b> <span>de</span> <b>${pr.total}</b> <span>tareas hechas esta semana.</span>${hab === null ? '' : hab ? ' <span>Y tus hábitos, bien cumplidos 🌱</span>' : ''}</p>
    ${open.length ? `<h3>Se quedó sin hacer</h3><div class="rev-list">${open.map(t => `<div class="rev-row"><span>${esc(t.name)}</span><span class="rev-acts"><button type="button" class="text-button" data-act="rev-move" data-id="${esc(t.id)}">Pasar a la próxima semana</button><button type="button" class="text-button" data-act="rev-nodate" data-id="${esc(t.id)}">Sin fecha</button></span></div>`).join('')}</div>${open.length > 1 ? '<div class="card-actions"><button type="button" class="text-button" data-act="rev-move-all">Pasar todas a la próxima semana</button></div>' : ''}` : '<p class="muted">No dejaste nada pendiente. ¡Qué semana!</p>'}
    <form data-form="review-form"><h3>Mi foco de la próxima semana</h3>${openTasks().length ? `<p class="muted tiny">Elige hasta 3 de tus tareas pendientes.</p><div class="rev-pick">${openTasks().slice(0, 12).map(t => `<label class="check"><input type="checkbox" name="pick" value="${esc(t.id)}"> ${esc(t.name)}</label>`).join('')}</div>` : ''}<button class="primary small">Terminar revisión</button></form></section>`;
}
Object.assign(actions, {
  'focus-pick': () => { ui.focusPick = !ui.focusPick; render(); },
  'focus-add': id => { const t = byId(data.tasks, id); if (t && weekFocus().length < 3) { t.fw = weekStartYmd(); save(); } if (weekFocus().length >= 3) ui.focusPick = false; render(); },
  'focus-off': id => { const t = byId(data.tasks, id); if (t) { delete t.fw; save(); render(); } },
  'task-focus': id => { const t = byId(data.tasks, id); if (!t) return; if (t.fw === weekStartYmd()) delete t.fw; else if (weekFocus().length >= 3) { toast('Ya tienes 3 tareas en tu foco. Quita una antes.'); return; } else t.fw = weekStartYmd(); save(); render(); },
  'rev-open': () => { ui.revOpen = true; render(); const el = $('#review-card'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'rev-close': () => { ui.revOpen = false; render(); },
  'rev-move': id => { const t = byId(data.tasks, id), wk = reviewWeek() || weekStartYmd(); if (t) { t.date = addToYmd(wk, 7); save(); render(); } },
  'rev-nodate': id => { const t = byId(data.tasks, id); if (t) { t.date = ''; save(); render(); } },
  'rev-move-all': () => { const wk = reviewWeek() || weekStartYmd(), next = addToYmd(wk, 7); data.tasks.filter(t => !t.done && t.date && t.date < next).forEach(t => { t.date = next; }); save(); render(); }
});
Object.assign(forms, {
  'review-form': f => { const wk = reviewWeek() || weekStartYmd(), next = addToYmd(wk, 7); [...f.querySelectorAll('input[name=pick]:checked')].slice(0, 3).forEach(c => { const t = byId(data.tasks, c.value); if (t) t.fw = next; }); data.settings.revDone = wk; ui.revOpen = false; save(); render(); toast('Revisión hecha ✓ Buena semana'); }
});
