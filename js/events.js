'use strict';
app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && actions[b.dataset.act]) actions[b.dataset.act](b.dataset.id, b);
});
app.addEventListener('submit', e => {
  e.preventDefault();
  const fn = forms[e.target.dataset.form || e.target.id];
  if (e.target.closest('#add-panel')) ui.addOpen = null;
  if (fn) fn(e.target);
});
app.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'tk-file') { tkPicked(t.files[0]); return; }
  if (t.dataset.tr) { trChange(t); return; }
  if (t.dataset.task !== undefined) {
    const task = byId(data.tasks, t.dataset.task);
    if (task) { const r = t.getBoundingClientRect(), n0 = skyList().length; task.done = t.checked; task.doneAt = t.checked ? today() : ''; if (t.checked) { const sm = sessMin(task); if (sm > 0) { task.actual = sm; ui.askTime = null; } else if (!(+task.actual > 0)) ui.askTime = task.id; spawnRepeat(task); } else { unspawnRepeat(task); if ((task.sessions || []).length) task.actual = 0; else delete task.actual; if (same(ui.askTime, task.id)) ui.askTime = null; } save(); render(); if (t.checked) cheer('task', r, skyList().length > n0); }
  } else if (t.dataset.plan !== undefined) {
    const pl = byId(data.plan, t.dataset.plan);
    if (pl) {
      const r = t.getBoundingClientRect(), n0 = skyList().length;
      pl.done = t.checked;
      if (pl.kind === 'task') { const tk = byId(data.tasks, pl.refId); if (tk) { tk.done = t.checked; tk.doneAt = t.checked ? pl.date : ''; if (t.checked) spawnRepeat(tk); else unspawnRepeat(tk); } }
      if (t.checked) completeItem(pl);
      syncPlanLog(pl); // hacerlo en tu día cuenta como sesión en el tracker (con el tiempo real si lo indicas)
      if (t.checked && pl.kind !== 'custom' && pl.kind !== 'task' && pl.date === today()) ui.editPlan = pl.id; // para ajustar cuánto tiempo le has dedicado
      else if (!t.checked && same(ui.editPlan, pl.id)) ui.editPlan = null;
      save(); render();
      if (t.checked && pl.kind !== 'custom') cheer(pl.kind, r, skyList().length > n0);
    }
  } else if (t.dataset.sub !== undefined) {
    const [tid, sid] = t.dataset.sub.split('|'), tk = byId(data.tasks, tid), s0 = tk && (tk.subs || []).find(x => same(x.id, sid));
    if (s0) { s0.done = t.checked; save(); render(); }
  } else if (t.closest && t.closest('.hab-emos,.hab-days')) {
    const grp = t.closest('.hab-emos,.hab-days');
    grp.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', !!c.querySelector('input').checked));
  } else if (t.dataset.habmode !== undefined) {
    const f = t.closest('form'); ui.habMode = t.value; ui.habName = f.name.value; render();
  } else if (t.dataset.listlink !== undefined) {
    data.activities.forEach(a => { if (same(a.listId, t.dataset.listlink)) delete a.listId; });
    const a = t.value && byId(data.activities, t.value); if (a) a.listId = t.dataset.listlink;
    save(); render();
  } else if (t.dataset.listitem !== undefined) {
    const [lid, iid] = t.dataset.listitem.split('|'), l = byId(data.lists, lid), i = l && l.items.find(x => same(x.id, iid));
    if (i) { i.done = t.checked; save(); render(); }
  } else if (t.dataset.catcolor !== undefined) {
    data.settings.catColors = { ...(data.settings.catColors || {}), [t.dataset.catcolor]: t.value };
    save(); render();
  } else if (t.dataset.cat !== undefined) {
    const h = new Set(data.settings.hideCats || []);
    t.checked ? h.delete(t.dataset.cat) : h.add(t.dataset.cat);
    data.settings.hideCats = [...h]; save(); render();
  } else if (t.dataset.logdate !== undefined) {
    const l = byId(data.log, t.dataset.logdate);
    if (l && t.value && t.value <= today()) { l.date = t.value; save(); }
    render();
  } else if (t.closest && t.closest('#theme-form')) {
    data.settings.mode = t.form.mode.value; data.settings.season = 'auto'; data.settings.phase = 'auto';
    save(); applyTheme(); render();
  } else if (t.id === 'import-ics' && t.files[0]) {
    try {
      const n = importICS(await t.files[0].text());
      save(); render(); alert(n ? `Se han importado ${n} eventos.` : 'No se ha encontrado ningún evento nuevo.');
    } catch { alert('No se ha podido leer ese archivo.'); }
  } else if (t.id === 'import' && t.files[0]) {
    try { data = normalize(JSON.parse(await t.files[0].text())); save(); render(); alert('Copia importada.'); }
    catch { alert('No se ha podido leer ese archivo.'); }
  }
});

app.addEventListener('input', e => { // al escribir una tarea: «sueles tardar…»
  const t = e.target, f = t.form;
  if (f && t.name === 'name' && f.elements.minutes && f.id !== 'activity-form' && !f.querySelector('[name=kind]')) {
    const own = f.dataset.id || ui.editTask, h = t.value.trim().length > 2 ? taskHistory(t.value, own) : null;
    let el = f.querySelector('.est-hint');
    if (!h) { if (el) el.remove(); }
    else {
      if (!el) { el = document.createElement('p'); el.className = 'est-hint span-all'; f.appendChild(el); }
      const opt = [...f.elements.minutes.options].map(o => +o.value).filter(Boolean).reduce((a, b) => Math.abs(b - h.med) < Math.abs(a - h.med) ? b : a, 15);
      el.innerHTML = `${esc(histText(h))}. <button type="button" class="text-button" data-act="use-est" data-min="${opt}">Usar ${dur(opt)}</button>`;
    }
  }
  if (f && t.name === 'name' && (f.id === 'event-form' || f.dataset.form === 'slot-form')) { // «Fi…» → «Fisio»: se completa solo y recuerda duración, precio y categoría
    const typed = t.value;
    if (typed.length >= 2 && !/^delete/.test(e.inputType || '') && t.selectionStart === typed.length) {
      const k = typed.toLowerCase(), cand = planNames().find(n => n.length > typed.length && n.toLowerCase().startsWith(k));
      if (cand) { t.value = typed + cand.slice(typed.length); try { t.setSelectionRange(typed.length, cand.length); } catch { /* ignorar */ } }
    }
    const m = planMemory(t.value), old = f.querySelector('.mem-hint'); if (old) old.remove();
    if (m) {
      const st = f.start || f.time, HM = /^\d\d:\d\d$/;
      if (m.len > 0 && st && HM.test(st.value) && !f.dataset.manual) { const e2 = toMin(st.value) + m.len; if (e2 <= 1439) { f.end.value = fmtMin(e2); f.dataset.len = m.len; } }
      if (f.cost && !f.cost.dataset.touched && m.cost) { f.cost.value = String(m.cost).replace('.', ','); f.cost.dataset.auto = '1'; }
      if (f.cat && !f.cat.dataset.touched && m.cat) { f.cat.value = m.cat; f.cat.dataset.auto = '1'; }
      const h = document.createElement('p'); h.className = 'mem-hint span-all muted tiny';
      h.innerHTML = `<span>Como la última vez:</span> <b>${dur(m.len)}</b>${m.cost ? ` · <b>${eur(m.cost)}</b>` : ''}${m.cat ? ` · <b>${esc(m.cat)}</b>` : ''}`;
      f.appendChild(h);
    } else {
      if (f.cost && f.cost.dataset.auto) { f.cost.value = ''; delete f.cost.dataset.auto; }
      if (f.cat && f.cat.dataset.auto) { f.cat.value = ''; delete f.cat.dataset.auto; }
    }
  }
  if (f && (t.name === 'cost' || t.name === 'cat') && (f.id === 'event-form' || f.dataset.form === 'slot-form')) t.dataset.touched = '1'; delete t.dataset.auto;
  if (!f || f.id !== 'activity-form') return;
  if (t.name === 'name' && !ui.editActivity) applyHobbyHint(f);
  else if (['minutes', 'energy', 'stack', 'tags', 'goal'].includes(t.name)) f.dataset['t' + t.name] = '1';
});

$$('.nav').forEach(b => b.onclick = () => {
  page(b.dataset.view);
});
const moreSheet = $('#more-sheet');
if (moreSheet) moreSheet.addEventListener('click', e => { if (e.target === moreSheet) moreSheet.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && moreSheet) moreSheet.hidden = true; });
$('#mode-toggle').addEventListener('click', () => {
  data.settings.mode = themeNow().phase === 'noche' ? 'light' : 'dark';
  save(); applyTheme(); render();
});
function openCapture() {
  closeCapture();
  const el = document.createElement('div'); el.id = 'capture'; el.className = 'capture';
  el.innerHTML = `<div class="capture-card" role="dialog" aria-modal="true" aria-label="Apuntar"><form id="capture-form">
    <h2>Apuntar</h2>
    <textarea class="field" name="text" rows="4" placeholder="Una cosa por línea" required aria-label="Qué quieres apuntar"></textarea>
    <div class="cap-kind" role="radiogroup" aria-label="Qué es"><label class="chip active"><input type="radio" name="kind" value="task" checked> Tarea</label><label class="chip"><input type="radio" name="kind" value="note"> Post-it</label><label class="chip"><input type="radio" name="kind" value="list"> Lista</label><label class="chip"><input type="radio" name="kind" value="exp"> Gasto</label></div>
    <div class="cap-space"><label class="fld"><span>Categoría</span><select name="space" aria-label="Categoría de la tarea">${taskSpaceOptions()}</select></label></div>
    <div class="cap-cat" hidden><label class="fld"><span>Categoría</span>${catSelect('')}</label><small class="muted">Una línea por gasto, con el importe al final: «café 2,50».</small></div>
    <div class="cap-color" hidden><label class="fld"><span>Color</span><select name="ncolor" aria-label="Color del post-it">${NOTE_COLORS.map(c => `<option value="${c}">${NOTE_NAMES[c]}</option>`).join('')}</select></label><label class="fld"><span>Categoría</span><input class="field" name="ncat" list="cap-note-cats" maxlength="30" placeholder="Opcional" autocomplete="off"><datalist id="cap-note-cats">${noteCats().map(c => `<option value="${esc(c)}">`).join('')}</datalist></label></div>
    <div class="cap-list" hidden><label class="fld"><span>Lista</span><select name="lst" aria-label="Lista donde añadir">${data.lists.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}<option value="">＋ Nueva lista…</option></select></label><input class="field" name="lname" placeholder="Nombre de la nueva lista" aria-label="Nombre de la nueva lista"${data.lists.length ? ' hidden' : ''}></div>
    <div class="form-actions"><button class="primary">Guardar</button><button type="button" class="text-button" data-cap-close>Cancelar</button></div></form></div>`;
  document.body.appendChild(el);
  el.addEventListener('click', e => { if (e.target === el || e.target.matches('[data-cap-close]')) closeCapture(); });
  const syncKind = () => { const k = el.querySelector('[name=kind]:checked').value; el.querySelectorAll('.cap-kind .chip').forEach(c => c.classList.toggle('active', c.querySelector('input').checked)); el.querySelector('.cap-cat').hidden = k !== 'exp'; el.querySelector('.cap-space').hidden = k !== 'task'; el.querySelector('.cap-color').hidden = k !== 'note'; el.querySelector('.cap-list').hidden = k !== 'list'; el.querySelector('textarea').placeholder = { exp: 'Ej. café 2,50', note: 'Escribe tu post-it…', list: 'Una cosa por línea' }[k] || 'Una cosa por línea'; };
  const lsel = el.querySelector('[name=lst]'); lsel.addEventListener('change', () => { el.querySelector('[name=lname]').hidden = lsel.value !== ''; });
  el.querySelectorAll('[name=kind]').forEach(r => r.addEventListener('change', syncKind));
  el.querySelector('#capture-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    if (f.kind.value === 'note') {
      const text = f.text.value.trim(); if (!text) return;
      data.notes.push({ id: uid(), text: text.slice(0, NOTE_MAX), color: f.ncolor.value, cat: (f.ncat.value || '').trim(), pinned: false, created: Date.now() });
      save(); closeCapture(); render(); toast('Post-it pegado ✓'); return;
    }
    const lines = f.text.value.split(/\r?\n/).map(l => l.replace(/^[\s\-•*]+/, '').trim()).filter(Boolean);
    if (!lines.length) return;
    if (f.kind.value === 'list') {
      let l = byId(data.lists, f.lst.value);
      if (!l) { const nm = f.lname.value.trim(); if (!nm) { f.lname.focus(); return; } l = { id: uid(), name: nm, items: [] }; data.lists.push(l); }
      lines.forEach(t => l.items.push({ id: uid(), text: t, done: false }));
      save(); closeCapture(); render(); toast(`${lines.length === 1 ? 'Añadido' : lines.length + ' añadidos'} a «${l.name}» ✓`); return;
    }
    if (f.kind.value === 'exp') {
      const ok = [], bad = [];
      lines.forEach(l => { const m = l.match(/^(.*?)[\s:]*(\d+(?:[.,]\d{1,2})?)\s*(?:€|eur|euros?)?$/i), a = m ? parseAmount(m[2]) : 0; if (a) ok.push({ id: uid(), date: today(), amount: a, cat: f.cat.value, note: m[1].trim() }); else bad.push(l); });
      if (!ok.length) { alert('Escribe el importe al final de cada línea, por ejemplo: café 2,50'); return; }
      data.expenses.push(...ok); save(); closeCapture(); ui.expMonth = 0; page('expenses');
      toast(`${ok.length === 1 ? 'Gasto apuntado' : ok.length + ' gastos apuntados'} (${eur(ok.reduce((t, x) => t + x.amount, 0))}) ✓${bad.length ? ' · sin importe: ' + bad.length : ''}`); return;
    }
    const n = new Date(), created = `${ymd(n)}T${hm(n)}`, task = f.kind.value === 'task';
    lines.forEach(text => data.tasks.push({ id: uid(), name: text, date: '', spaceId: f.space.value, minutes: 0, priority: 'Media', done: false }));
    save(); closeCapture(); render();
    toast(`${lines.length === 1 ? 'Apuntado' : lines.length + ' apuntadas'} en Mis tareas ✓`);
  });
  setTimeout(() => { const t = el.querySelector('textarea'); if (t) t.focus(); }, 30);
}
function closeCapture() { const el = $('#capture'); if (el) el.remove(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCapture(); });
const fab = $('#fab'); if (fab) fab.addEventListener('click', () => openCapture());
function trChange(t) { // cambio en los desplegables de «Tu semana»
  const k = t.dataset.k, meta = typeMeta(k); if (!meta) return;
  const map = typeMap(k), f = t.dataset.tr, snap = JSON.stringify(data);
  let nk = k;
  if (f === 'start' || f === 'end') {
    const x = map[+t.dataset.dow][+t.dataset.i]; if (!x) return;
    x[f] = t.value;
    if (toMin(x.end) <= toMin(x.start)) { if (f === 'start') x.end = fmtMin(Math.min(toMin(x.start) + 60, 1439)); else x.start = fmtMin(Math.max(toMin(x.end) - 60, 0)); }
  } else if (f === 'name') { const n = t.value.trim(); if (!n) { render(); return; } meta.name = n; nk = norm(n); }
  else if (f === 'cat') { meta.cat = t.value; const sp = catOfSpace(t.value); if (sp) { meta.color = spaceColor(sp); if (isWorkSpace(sp)) meta.work = true; } }
  else if (f === 'color') meta.color = t.value;
  else if (f === 'work') meta.work = t.checked;
  typeSave(k, map, meta);
  if (ui.rtOpen === k) ui.rtOpen = nk;
  save(); render();
}
(function calGrid() {
  const minAt = (col, y) => { const lo = +col.closest('.gweek').dataset.lo, hi = +col.closest('.gweek').dataset.hi; return Math.max(lo * 60, Math.min(hi * 60, lo * 60 + (y - col.getBoundingClientRect().top) / GRID_PX)); };
  app.addEventListener('click', e => { // tocar un hueco vacío para añadir algo
    const col = e.target.closest('.gweek .gcol'); if (!col || e.target.closest('.slot')) return;
    const m = minAt(col, e.clientY), s = Math.floor(m / PAINT_STEP) * PAINT_STEP, ds = col.dataset.ds, lo = +col.closest('.gweek').dataset.lo, hi = +col.closest('.gweek').dataset.hi;
    const next = dayInfo(ds).blocks.filter(b => b.s >= s).map(b => b.s).sort((a, b) => a - b)[0];
    if (dayInfo(ds).blocks.some(b => b.s <= s && b.e > s)) return;
    actions['slot-add'](null, { dataset: { ds, s: String(s), e: String(Math.min(s + 60, next ?? hi * 60, hi * 60)) } });
  });
  let tx = null;
  app.addEventListener('touchstart', e => { tx = e.target.closest('.gweek') ? e.touches[0].clientX : null; }, { passive: true });
  app.addEventListener('touchend', e => {
    if (tx == null || !window.matchMedia('(max-width:760px)').matches) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) < 70) return;
    const cur = ui.calDay != null ? ui.calDay : Math.max(0, $$('.gweek .day').findIndex(d => d.classList.contains('sel')));
    let n = cur + (dx < 0 ? 1 : -1);
    if (n > 6) { ui.weekOffset++; n = 0; } else if (n < 0) { ui.weekOffset--; n = 6; }
    ui.calDay = n; render();
  }, { passive: true });
})();
function openSettings() { if (ui.view !== 'settings') ui.prev = ui.view; ui.settingsSec = null; page('settings'); }
$('#settings-btn').addEventListener('click', () => openSettings());
/* Todo lo que se elimina se puede deshacer unos segundos */
['del-task', 'del-plan', 'del-event', 'del-routine', 'del-activity', 'del-space', 'plan-tomorrow', 'plan-hobby-auto', 'plan-all-auto', 'wd-tomorrow', 'del-brush', 'tr-del', 'day-off', 'list-del', 'ltpl-del', 'list-item-del', 'routine-skip', 'del-exp', 'hab-del', 'plan-del-series', 'hab-move-del', 'hcat-del', 'note-del', 'sub-del', 'del-log', 'dayoff-del', 'tpl-del', 'exp-clear-plan', 'fix-del'].forEach(k => {
  const fn = actions[k]; if (!fn) return;
  actions[k] = (id, b) => {
    const snap = JSON.stringify(data); fn(id, b);
    if (JSON.stringify(data) !== snap) toast(k === 'routine-skip' ? 'Rutina quitada solo ese día' : 'Eliminado', () => { data = normalize(JSON.parse(snap)); save(); render(); });
  };
});
$('.brand').addEventListener('click', e => { e.preventDefault(); page('today'); });
$('#top-account').addEventListener('click', () => {
  const S = window.LifeSync && window.LifeSync.state;
  if (!S) return;
  if (!S.user) { openSettings(); ui.settingsSec = 'account'; render(); const p0 = $('#account-panel'); if (p0) p0.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  openSettings(); ui.settingsSec = 'account'; render();
  const p = $('#account-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
if (data.settings.onboarded && !data.settings.firstSeen) { data.settings.firstSeen = today(); save(); } // solo usuarios ya existentes: no marcar como «usada» la app de quien llega por primera vez
extendSeries();
applyTheme();
render();
try { if (!snapList().some(x => x.why === 'Copia diaria' && x.day === ymd(new Date()))) takeSnap('Copia diaria'); } catch { /* ignorar */ }
document.documentElement.classList.remove('boot');
setInterval(applyTheme, 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) applyTheme(); });

if ('serviceWorker' in navigator) { // al salir una versión nueva, avisa con un botón (nunca recarga sola mientras escribes)
  let hadSW = !!navigator.serviceWorker.controller;
  const showUpdate = () => { if ($('#upd-bar')) return; const d = document.createElement('div'); d.id = 'upd-bar'; d.className = 'upd-bar'; d.setAttribute('role', 'status'); d.innerHTML = '<span>Hay una versión nueva de Planet Me</span><button type="button" class="primary small" id="upd-go">Actualizar</button><button type="button" class="text-button" id="upd-no" aria-label="Más tarde">✕</button>'; document.body.appendChild(d); $('#upd-go').onclick = () => location.reload(); $('#upd-no').onclick = () => d.remove(); if (window.i18nApply) i18nApply(d); };
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); setInterval(check, 3600000);
  }).catch(() => {}));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW) showUpdate(); hadSW = true; });
}

/* ---------- Selector de color: primero opciones, luego «Otro color…» (RGB) ---------- */
const COLOR_CHOICES = ['#e5484d', '#e0527e', '#c24fb0', '#7b5cd6', '#3b82d6', '#1fa6b8', '#2fa87a', '#7fb12e', '#f2b01e', '#f2762e', '#8a6f4e', '#343044'];
const PASTEL_CHOICES = ['#E7C99F', '#DDBBD3', '#B9D7C8', '#B9CBE5', '#E8C1B5', '#CEC2E4', '#E3D9A6', '#C8D3B3', '#F0B8C4', '#A9D6D9', '#D6C3A5', '#BDBBD6'];
let colorPop = null;
function closeColorPop() { if (colorPop) { colorPop.remove(); colorPop = null; } }
function setColorInput(inp, v) {
  inp.value = v; const sw = inp.nextElementSibling; if (sw && sw.tagName === 'SPAN') sw.style.background = v;
  inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
}
document.addEventListener('click', e => {
  const inp = e.target.closest && e.target.closest('input[type=color]');
  if (inp && !inp.dataset.native) {
    e.preventDefault(); closeColorPop();
    const cur = inp.value.toLowerCase(), r = inp.getBoundingClientRect();
    colorPop = document.createElement('div'); colorPop.className = 'color-pop'; colorPop.setAttribute('role', 'dialog'); colorPop.setAttribute('aria-label', 'Elige un color');
    colorPop.innerHTML = (inp.dataset.pal === 'pastel' ? PASTEL_CHOICES : COLOR_CHOICES).map(c => `<button type="button" class="cp-sw${c === cur ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('') + '<button type="button" class="cp-other">Otro color…</button>';
    document.body.appendChild(colorPop);
    const w = colorPop.offsetWidth, h = colorPop.offsetHeight;
    colorPop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    colorPop.style.top = (r.bottom + h + 12 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
    colorPop.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.c) { setColorInput(inp, b.dataset.c); closeColorPop(); }
      else { closeColorPop(); inp.dataset.native = '1'; try { inp.showPicker ? inp.showPicker() : inp.click(); } catch { inp.click(); } setTimeout(() => delete inp.dataset.native, 400); }
    });
    return;
  }
  if (colorPop && !e.target.closest('.color-pop')) closeColorPop();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeColorPop(); });

/* ---------- Buscador y filtro de Mis tareas / Mis hobbies ---------- */
function refilter(key, el) {
  const pos = el.selectionStart; ui[key] = el.value; render();
  const n = document.getElementById(el.id); if (n && n.tagName === 'INPUT') { n.focus(); try { n.setSelectionRange(pos, pos); } catch { /* sin selección */ } }
}
document.addEventListener('input', e => { const t = e.target; if (t.id === 'task-q') refilter('tq', t); else if (t.id === 'hobby-q') refilter('hq', t); });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'task-f') refilter('tf', t); else if (t.id === 'hobby-f') refilter('hf', t); });

/* Hora de fin automática: al cambiar «Desde», «Hasta» se calcula con la duración (la de la tarea/hobby, o la que ya tenía el plan) */
(function autoEnd() {
  const OK = new Set(['hobby-plan-form', 'task-plan-form', 'slot-form', 'cal-plan-form', 'plan-form', 'event-form']);
  const HM = /^\d\d:\d\d$/;
  const upd = e => {
    const el = e.target; if (!el || !el.matches || !el.matches('input[type=time]')) return;
    const f = el.form; if (!f || !f.end || !OK.has(f.dataset.form || f.id)) return;
    if (el === f.end) { f.dataset.manual = '1'; return; }
    const s = f.start || f.time; if (el !== s || !HM.test(s.value)) return;
    const prev = s.dataset.prev || s.defaultValue, st = toMin(s.value);
    let len = +f.dataset.len || 0;
    if (!len || f.dataset.manual) { const d = HM.test(f.end.value) && HM.test(prev) ? toMin(f.end.value) - toMin(prev) : 0; len = d > 0 ? d : (+f.dataset.len || 60); }
    s.dataset.prev = s.value;
    f.end.value = fmtMin(Math.min(st + len, 1439));
  };
  document.addEventListener('input', upd); document.addEventListener('change', upd);
})();

/* Contador de caracteres de las notas */
document.addEventListener('input', e => {
  const t = e.target; if (!t || !t.matches || !t.matches('textarea[data-max]')) return;
  const c = t.parentNode.querySelector('.chars'); if (c) { const left = (+t.dataset.max) - t.value.length; c.textContent = left; c.classList.toggle('low', left < 50); }
});

document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('more-stats')) ui.moreOpen = e.target.open; }, true);
