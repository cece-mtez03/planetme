/* Mi día como eje de la semana: «Mis 3 de la semana» + revisión de 2 minutos al terminar la semana */
const weekFocus = () => { const f = data.settings.focus; return f && f.wk === weekStartYmd() ? f.items : []; };
function weekProgress(wk) {
  const end = addToYmd(wk, 6), inWk = d => d >= wk && d <= end;
  const ts = data.tasks.filter(t => (t.date && inWk(t.date)) || (!t.date && t.done && t.doneAt && inWk(t.doneAt)));
  const ps = data.plan.filter(p => p.kind === 'task' && inWk(p.date));
  return { done: ts.filter(t => t.done).length + ps.filter(p => p.done).length, total: ts.length + ps.length };
}
function reviewWeek() { // semana que toca revisar: la actual el domingo, la anterior el lunes
  const dow = new Date().getDay(), cur = weekStartYmd();
  return dow === 0 ? cur : dow === 1 ? addToYmd(cur, -7) : null;
}
const reviewDue = () => { const w = reviewWeek(); return !!w && data.settings.revDone !== w; };
function weekCard() {
  const wk = weekStartYmd(), items = weekFocus(), pr = weekProgress(wk), pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
  const rows = items.length ? items.map((it, i) => `<label class="focus-row${it.done ? ' done' : ''}"><input type="checkbox" data-act="focus-toggle" data-id="${i}" ${it.done ? 'checked' : ''}><span>${esc(it.text)}</span></label>`).join('')
    : `<form class="focus-form" data-form="focus-form">${[1, 2, 3].map(n => `<input class="field" name="f${n}" placeholder="Prioridad ${n}" aria-label="Prioridad ${n}">`).join('')}<button class="primary small">Guardar mis 3</button></form>`;
  return `<section class="panel focus-card" id="week-card"><div class="section-head"><div><h2>Mis 3 de la semana</h2></div>${items.length ? '<button class="text-button" data-act="focus-edit">Cambiar</button>' : ''}</div>
    ${ui.focusEdit && items.length ? `<form class="focus-form" data-form="focus-form">${[1, 2, 3].map(n => `<input class="field" name="f${n}" value="${esc((items[n - 1] || {}).text || '')}" aria-label="Prioridad ${n}">`).join('')}<button class="primary small">Guardar</button></form>` : `<div class="focus-list">${rows}</div>`}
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
    <form data-form="review-form"><h3>Mis 3 de la próxima semana</h3>${[1, 2, 3].map(n => `<input class="field" name="f${n}" placeholder="Prioridad ${n}" aria-label="Prioridad ${n}">`).join('')}<button class="primary small">Terminar revisión</button></form></section>`;
}
Object.assign(actions, {
  'focus-toggle': i => { const f = data.settings.focus; if (f && f.items[+i]) { f.items[+i].done = !f.items[+i].done; save(); render(); } },
  'focus-edit': () => { ui.focusEdit = !ui.focusEdit; render(); },
  'rev-open': () => { ui.revOpen = true; render(); const el = $('#review-card'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'rev-close': () => { ui.revOpen = false; render(); },
  'rev-move': id => { const t = byId(data.tasks, id), wk = reviewWeek() || weekStartYmd(); if (t) { t.date = addToYmd(wk, 7); save(); render(); } },
  'rev-nodate': id => { const t = byId(data.tasks, id); if (t) { t.date = ''; save(); render(); } },
  'rev-move-all': () => { const wk = reviewWeek() || weekStartYmd(), next = addToYmd(wk, 7); data.tasks.filter(t => !t.done && t.date && t.date < next).forEach(t => { t.date = next; }); save(); render(); }
});
const saveFocus = (f, wk) => { const items = [1, 2, 3].map(n => f['f' + n].value.trim()).filter(Boolean).map(text => ({ text, done: false })); data.settings.focus = { wk, items }; };
Object.assign(forms, {
  'focus-form': f => { const old = weekFocus(); saveFocus(f, weekStartYmd()); data.settings.focus.items.forEach(it => { const o = old.find(x => x.text === it.text); if (o) it.done = o.done; }); ui.focusEdit = false; save(); render(); },
  'review-form': f => { const wk = reviewWeek() || weekStartYmd(); if ([1, 2, 3].some(n => f['f' + n].value.trim())) saveFocus(f, addToYmd(wk, 7)); data.settings.revDone = wk; ui.revOpen = false; save(); render(); toast('Revisión hecha ✓ Buena semana'); }
});
