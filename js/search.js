/* Búsqueda global: tareas, agenda, notas, listas, hobbies, hábitos y cuentas */
function searchAll(q) {
  const n = norm(q.trim()); if (n.length < 2) return [];
  const has = (...v) => v.some(x => norm(x).includes(n)), out = [];
  const add = (g, label, sub, go) => out.push({ g, label, sub, go });
  data.tasks.forEach(t => { if (has(t.name, t.notes)) add('Tareas', t.name, t.date ? fmtDate(t.date) : '', () => page('tasks')); });
  data.plan.forEach(p => { const nm = p.text || (p.refId ? ((byId(data.tasks, p.refId) || byId(data.activities, p.refId) || {}).name || '') : ''); if (nm && has(nm, p.cat)) add('Agenda', nm, fmtDate(p.date), () => { ui.calTab = 'semana'; page('calendar'); }); });
  data.events.forEach(e => { if (has(e.name || e.text)) add('Agenda', e.name || e.text, e.date ? fmtDate(e.date) : '', () => { ui.calTab = 'semana'; page('calendar'); }); });
  data.notes.forEach(x => { if (has(x.text, x.cat)) add('Notas', x.text.slice(0, 60), '', () => page('space')); });
  data.lists.forEach(l => { if (has(l.name)) add('Listas', l.name, '', () => page('lists')); l.items.forEach(i => { if (has(i.text)) add('Listas', i.text, l.name, () => page('lists')); }); });
  data.activities.forEach(a => { if (has(a.name, a.stack)) add('Hobbies', a.name, a.stack || '', () => page('brain')); });
  data.habits.forEach(h => { if (has(h.name)) add('Hábitos', h.name, '', () => actions['hab-go']()); });
  data.expenses.forEach(x => { if (has(x.note, x.cat) || String(x.amount).replace('.', ',').includes(q.trim())) add('Cuentas', (x.note || x.cat) + ' · ' + (x.inc ? '+' : '−') + eur(x.amount), fmtDate(x.date), () => { const d = new Date(), m = parseYmd(x.date); ui.expMonth = (m.getFullYear() - d.getFullYear()) * 12 + m.getMonth() - d.getMonth(); page('expenses'); }); });
  return out.slice(0, 40);
}
function searchOpen() {
  if ($('#gsearch')) return;
  const ov = document.createElement('div'); ov.id = 'gsearch'; ov.className = 'gsearch'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Buscar');
  ov.innerHTML = `<div class="gs-box"><div class="gs-row"><input id="gs-in" class="field" type="search" placeholder="Buscar en todo…" aria-label="Buscar en todo" autocomplete="off"><button type="button" class="text-button" data-gs="close">Cerrar</button></div><div id="gs-res" class="gs-res" aria-live="polite"></div></div>`;
  document.body.appendChild(ov); const inp = $('#gs-in'); let cur = [];
  const close = () => { ov.remove(); document.removeEventListener('keydown', esc_); };
  const esc_ = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', esc_);
  const draw = () => {
    cur = searchAll(inp.value); const box = $('#gs-res');
    if (inp.value.trim().length < 2) { box.innerHTML = '<p class="muted">Escribe al menos dos letras.</p>'; return; }
    if (!cur.length) { box.innerHTML = '<p class="muted">Sin resultados</p>'; return; }
    let g = '', h = ''; cur.forEach((r, i) => { if (r.g !== g) { g = r.g; h += `<h4 class="gs-g">${esc(g)}</h4>`; } h += `<button type="button" class="gs-item" data-gs="${i}"><b>${esc(r.label)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</button>`; });
    box.innerHTML = h;
  };
  inp.addEventListener('input', draw);
  ov.addEventListener('click', e => { const b = e.target.closest('[data-gs]'); if (e.target === ov) return close(); if (!b) return; if (b.dataset.gs === 'close') return close(); const r = cur[+b.dataset.gs]; close(); if (r) r.go(); });
  draw(); inp.focus();
}
document.getElementById('search-btn').addEventListener('click', searchOpen);
