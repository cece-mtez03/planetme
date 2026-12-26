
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
function reviewCard() {
  if (!(reviewDue() || ui.revOpen)) return '';
  const wk = reviewWeek() || weekStartYmd(), next = addToYmd(wk, 7), pr = weekProgress(wk);
  const open = data.tasks.filter(t => !t.done && t.date && t.date < next);
  const hab = data.habits.length ? habWeekGood(wk) : null;
  return `<section class="panel review-card" id="review-card"><div class="section-head"><div><p class="eyebrow">DOS MINUTOS</p><h2>Revisión de la semana</h2></div><button class="text-button" data-act="rev-close">Ahora no</button></div>
    <p><b>${pr.done}</b> <span>de</span> <b>${pr.total}</b> <span>tareas hechas esta semana.</span>${hab === null ? '' : hab ? ' <span>Y tus hábitos, bien cumplidos 🌱</span>' : ''}</p>
    ${open.length ? `<h3>Se quedó sin hacer</h3><div class="rev-list">${open.map(t => `<div class="rev-row"><span>${esc(t.name)}</span><span class="rev-acts"><button type="button" class="text-button" data-act="rev-move" data-id="${esc(t.id)}">Pasar a la próxima semana</button><button type="button" class="text-button" data-act="rev-nodate" data-id="${esc(t.id)}">Sin fecha</button></span></div>`).join('')}</div><div class="card-actions"><button type="button" class="primary small" data-act="rev-move-all">Pasarlas todas a la próxima semana</button></div>` : '<p class="muted">No dejaste nada pendiente. ¡Qué semana!</p>'}
    <div class="card-actions"><button type="button" class="primary small" data-act="rev-done">Terminar revisión</button></div></section>`;
}
Object.assign(actions, {
  'rev-open': () => { ui.revOpen = true; render(); const el = $('#review-card'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'rev-close': () => { ui.revOpen = false; render(); },
  'rev-move': id => { const t = byId(data.tasks, id), wk = reviewWeek() || weekStartYmd(); if (t) { t.date = addToYmd(wk, 7); save(); render(); } },
  'rev-nodate': id => { const t = byId(data.tasks, id); if (t) { t.date = ''; save(); render(); } },
  'rev-done': () => { const wk = reviewWeek() || weekStartYmd(); data.settings.revDone = wk; ui.revOpen = false; save(); render(); toast('Revisión hecha ✓ Buena semana'); },
  'rev-move-all': () => { const wk = reviewWeek() || weekStartYmd(), next = addToYmd(wk, 7); data.tasks.filter(t => !t.done && t.date && t.date < next).forEach(t => { t.date = next; }); save(); render(); }
});
