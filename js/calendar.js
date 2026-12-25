'use strict';
/* ---------- Calendario ---------- */
function gcalLink(ev) {
  const base = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(ev.name);
  const d = ev.date.replace(/-/g, '');
  if (ev.allDay) { const n = parseYmd(ev.date); n.setDate(n.getDate() + 1); return `${base}&dates=${d}/${ymd(n).replace(/-/g, '')}`; }
  const e = ev.end && toMin(ev.end) > toMin(ev.time) ? ev.end : fmtMin(Math.min(toMin(ev.time) + 60, 1439));
  return `${base}&dates=${d}T${ev.time.replace(':', '')}00/${d}T${e.replace(':', '')}00`;
}
/* ---------- Exportar a Calendario (.ics) con avisos ---------- */
const icsEsc = t => String(t || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const icsFold = l => { const o = []; while (l.length > 60) { o.push(l.slice(0, 60)); l = ' ' + l.slice(60); } o.push(l); return o.join('\r\n'); };
const icsAlarm = () => data.settings.alarm === undefined ? '30' : String(data.settings.alarm);
function icsEvent(ev) { // ev: { id, name, date, time, end, allDay }
  const d = ev.date.replace(/-/g, ''), al = icsAlarm(), L = ['BEGIN:VEVENT', `UID:${ev.id}@planetme`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `SUMMARY:${icsEsc(ev.name)}`];
  if (ev.allDay) { L.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addToYmd(ev.date, 1).replace(/-/g, '')}`); }
  else { const e = ev.end && toMin(ev.end) > toMin(ev.time) ? ev.end : fmtMin(Math.min(toMin(ev.time) + 60, 1439)); L.push(`DTSTART:${d}T${ev.time.replace(':', '')}00`, `DTEND:${d}T${e.replace(':', '')}00`); }
  if (al !== '') L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(ev.name)}`, `TRIGGER:${ev.allDay ? 'PT9H' : al === '0' ? 'PT0M' : al === '1440' ? '-P1D' : `-PT${+al}M`}`, 'END:VALARM');
  L.push('END:VEVENT'); return L;
}
function icsBuild(evs) { return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Planet Me//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Planet Me', ...evs.flatMap(icsEvent), 'END:VCALENDAR'].map(icsFold).join('\r\n') + '\r\n'; }
function icsDownload(evs, name) {
  const blob = new Blob([icsBuild(evs)], { type: 'text/calendar;charset=utf-8' }), u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const planIcs = p => ({ id: p.id, name: p.text, date: p.date, time: p.start, end: p.end });
const taskIcs = t => ({ id: t.id, name: t.name, date: t.date, allDay: true });
const TR_TIMES = (() => { const a = []; for (let m = 0; m <= 1410; m += 30) a.push(fmtMin(m)); a.push('23:59'); return a; })();
const typeRoutines = k => data.routines.filter(r => norm(r.name) === k);
function typeList() { // un «tipo» por cada nombre de rutina (Trabajo, Comida…)
  const m = new Map();
  data.routines.forEach(r => { const k = norm(r.name); if (!m.has(k)) m.set(k, { k, id: r.id, name: r.name, color: routineColor(r), work: isWorkRoutine(r), cat: r.cat || '' }); });
  return [...m.values()];
}
function typeMap(k) { // {día: [{start,end}]} ordenado
  const m = {}; WEEK_ORDER.forEach(d => { m[d] = []; });
  typeRoutines(k).forEach(r => r.days.forEach(d => m[d].push({ start: r.start, end: r.end })));
  WEEK_ORDER.forEach(d => m[d].sort((a, b) => toMin(a.start) - toMin(b.start)));
  return m;
}
function typeSave(k, map, meta) { // reconstruye las rutinas del tipo a partir del mapa por días
  const old = typeRoutines(k), over = {};
  old.forEach(r => { over[r.start + '|' + r.end] = { ...(over[r.start + '|' + r.end] || {}), ...(r.over || {}) }; });
  const g = new Map();
  WEEK_ORDER.forEach(d => map[d].forEach(x => { const key = x.start + '|' + x.end; if (!g.has(key)) g.set(key, { start: x.start, end: x.end, days: [] }); g.get(key).days.push(d); }));
  const pos = data.routines.findIndex(r => norm(r.name) === k);
  data.routines = data.routines.filter(r => norm(r.name) !== k);
  const nr = [...g.values()].map(x => ({ id: uid(), name: meta.name, color: meta.color, work: !!meta.work, ...(meta.cat ? { cat: meta.cat } : {}), days: x.days, start: x.start, end: x.end, over: over[x.start + '|' + x.end] || {} }));
  data.routines.splice(pos < 0 ? data.routines.length : pos, 0, ...nr);
}
const typeMeta = k => { const r = typeRoutines(k)[0]; return r ? { name: r.name, color: routineColor(r), work: isWorkRoutine(r), cat: r.cat || '' } : null; };
const catOpts = cur => `<option value="">Sin categoría (elegir color)</option>${[...planCats()].sort((a, b) => a.localeCompare(b, 'es')).map(c => `<option${cur && norm(c) === norm(cur) ? ' selected' : ''}>${esc(c)}</option>`).join('')}`;
function typeCard(t) {
  const map = typeMap(t.k), open = ui.rtOpen === t.k, tot = WEEK_ORDER.filter(d => map[d].length).length;
  const sel = (cur, f, d, i) => `<select class="rt-sel" data-tr="${f}" data-k="${esc(t.k)}" data-dow="${d}" data-i="${i}" aria-label="${f === 'start' ? 'Desde' : 'Hasta'}">${(TR_TIMES.includes(cur) ? TR_TIMES : [...TR_TIMES, cur].sort()).map(x => `<option${x === cur ? ' selected' : ''}>${x}</option>`).join('')}</select>`;
  const body = open ? `<div class="rt-body">
      <div class="rt-meta"><input class="field" data-tr="name" data-k="${esc(t.k)}" value="${esc(t.name)}" aria-label="Nombre"><select data-tr="cat" data-k="${esc(t.k)}" aria-label="Categoría (toma su color)">${catOpts(t.cat)}</select>${t.cat ? '' : `<input class="color-in" type="color" data-tr="color" data-k="${esc(t.k)}" value="${esc(t.color)}" aria-label="Color">`}<label class="check"><input type="checkbox" data-tr="work" data-k="${esc(t.k)}"${t.work ? ' checked' : ''}> Es trabajo</label></div>
      ${WEEK_ORDER.map(d => `<div class="rt-day"><b>${DAY_SHORT[d]}</b><div class="rt-ranges">${map[d].map((x, i) => `<span class="rt-range">${sel(x.start, 'start', d, i)}<span>–</span>${sel(x.end, 'end', d, i)}<button type="button" class="icon-btn" data-act="tr-del" data-k="${esc(t.k)}" data-dow="${d}" data-i="${i}" aria-label="Quitar este tramo">×</button></span>`).join('') || '<span class="muted tiny">Libre</span>'}<button type="button" class="text-button tp-btn" data-act="tr-add" data-k="${esc(t.k)}" data-dow="${d}">＋ ${map[d].length ? 'otro tramo' : 'poner horas'}</button>${map[d].length ? `<button type="button" class="text-button tp-btn" data-act="tr-copy" data-k="${esc(t.k)}" data-dow="${d}" title="Copiar este horario de lunes a viernes">⧉ L–V</button>` : ''}</div></div>`).join('')}
      <div class="card-actions"><button type="button" class="text-button danger" data-act="del-brush" data-id="${esc(t.id)}">Quitar «${esc(t.name)}» de toda la semana</button></div></div>` : '';
  return `<div class="rtype${open ? ' open' : ''}" style="--rc:${t.color}"><button type="button" class="rt-head" data-act="rt-toggle" data-k="${esc(t.k)}" aria-expanded="${open}"><i class="rdot"></i><b>${esc(t.name)}</b><small class="muted">${tot ? tot + (tot === 1 ? ' día' : ' días') : ''}</small><span class="grow"></span><span>${open ? '▴' : '▾'}</span></button>${body}</div>`;
}
function dayOffRanges() {
  const ds = [...(data.settings.daysOff || [])].filter(d => d >= today()).sort(), out = [];
  ds.forEach(d => { const l = out[out.length - 1]; if (l && addToYmd(l.to, 1) === d) l.to = d; else out.push({ from: d, to: d }); });
  return out;
}
const addToYmd = (ds, n) => { const x = parseYmd(ds); x.setDate(x.getDate() + n); return ymd(x); };
/* Planes que se repiten: se crean las citas de los próximos meses y se van renovando solas */
const addMonthsYmd = (ds, n) => { const x = parseYmd(ds), d = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(d, last)); return ymd(x); };
const repNext = (ds, rep, i, first) => rep === 'month' ? addMonthsYmd(first, i) : addToYmd(first, i * (rep === 'day' ? 1 : rep === 'fortnight' ? 14 : 7));
function repDates(first, rep, until, horizon, from = 0) {
  const out = []; for (let i = from; i < 400; i++) { const d = repNext(first, rep, i, first); if (d > horizon || (until && d > until)) break; out.push(d); } return out;
}
function extendSeries() {
  const by = {}; data.plan.forEach(p => { if (p.series && p.rep) (by[p.series] = by[p.series] || []).push(p); });
  const horizon = addToYmd(today(), 365); let ch = false;
  Object.values(by).forEach(list => {
    list.sort((a, b) => a.date < b.date ? -1 : 1); const f = list[0], l = list[list.length - 1];
    if (l.repEnd || l.date >= addToYmd(today(), 180)) return;
    const idx = list.length; // las citas se numeran desde la primera
    repDates(f.date, f.rep, '', horizon, idx).forEach(d => { if (d > l.date) { const c = { ...l, id: uid(), date: d, done: false }; delete c.realMin; delete c.planMin; data.plan.push(c); ch = true; } });
  });
  if (ch) save();
}

/* ---------- Plantillas de semana ---------- */
const TPL_BUILTIN = [
  { id: 'b-oficina', name: 'Oficina', desc: 'Trabajo de lunes a viernes (9–14 y 15–18) y comida de 14 a 15', routines: [
    { name: 'Trabajo', work: true, color: '#7fb6e6', days: [1, 2, 3, 4, 5], start: '09:00', end: '14:00' },
    { name: 'Trabajo', work: true, color: '#7fb6e6', days: [1, 2, 3, 4, 5], start: '15:00', end: '18:00' },
    { name: 'Comida', work: false, color: '#e8b64a', days: [1, 2, 3, 4, 5], start: '14:00', end: '15:00' }] },
  { id: 'b-media', name: 'Media jornada', desc: 'Trabajo de lunes a viernes de 9 a 14 y comida de 14 a 15', routines: [
    { name: 'Trabajo', work: true, color: '#7fb6e6', days: [1, 2, 3, 4, 5], start: '09:00', end: '14:00' },
    { name: 'Comida', work: false, color: '#e8b64a', days: [1, 2, 3, 4, 5], start: '14:00', end: '15:00' }] },
  { id: 'b-clases', name: 'Clases por la mañana', desc: 'Clases de lunes a viernes de 8:30 a 14:30 y comida de 14:30 a 15:30', routines: [
    { name: 'Clases', work: true, color: '#9bc59b', days: [1, 2, 3, 4, 5], start: '08:30', end: '14:30' },
    { name: 'Comida', work: false, color: '#e8b64a', days: [1, 2, 3, 4, 5], start: '14:30', end: '15:30' }] },
  { id: 'b-tarde', name: 'Turno de tarde', desc: 'Trabajo de lunes a viernes de 15 a 22 y comida de 13:30 a 14:30', routines: [
    { name: 'Trabajo', work: true, color: '#7fb6e6', days: [1, 2, 3, 4, 5], start: '15:00', end: '22:00' },
    { name: 'Comida', work: false, color: '#e8b64a', days: [1, 2, 3, 4, 5], start: '13:30', end: '14:30' }] }
];
const userTpls = () => Array.isArray(data.settings.weekTemplates) ? data.settings.weekTemplates : [];
const allTpls = () => [...TPL_BUILTIN.map(t => ({ ...t, builtin: true })), ...userTpls()];
function tplPanel() {
  const row = t => `<div class="tpl-row"><div><b>${esc(t.name)}</b><small class="muted">${esc(t.desc || ((t.routines || []).length + ' bloques de tu semana'))}</small></div><span class="grow"></span><button type="button" class="text-button" data-act="tpl-apply" data-id="${esc(t.id)}">Usar</button>${t.builtin ? '' : `<button type="button" class="icon-btn" data-act="tpl-del" data-id="${esc(t.id)}" aria-label="Borrar la plantilla ${esc(t.name)}">×</button>`}</div>`;
  return `<details class="sugg-more tpl-wrap"><summary>¿Prefieres partir de una plantilla de semana?</summary>
    <div class="tpl-list">${allTpls().map(row).join('')}</div>
    <form id="tpl-form" class="form-row"><input class="field" name="name" placeholder="Nombre: Semana de exámenes…" required aria-label="Nombre de la plantilla"${data.routines.length ? '' : ' disabled'}><button class="primary small"${data.routines.length ? '' : ' disabled'}>Guardar mi semana actual</button></form></details>`;
}

function hoursPanel() {
  const er = byId(data.routines, ui.editRoutine);
  const rv = er || { name: '', start: '09:00', end: '17:00', days: [1, 2, 3, 4, 5], work: false, color: ROUTINE_COLORS[data.routines.length % ROUTINE_COLORS.length] };
  const rd = er && ui.routineDay && routineOn(er, ui.routineDay) !== null ? ui.routineDay : null, on = rd ? routineOn(er, rd) : null;
  const importedCount = data.events.filter(e => e.src === 'ics').length;
  const fmtR = r => r.from === r.to ? fmtDate(r.from) : `${fmtDate(r.from)} – ${fmtDate(r.to)}`;
  return `<section class="panel hours-panel" id="hours-panel">
    <div class="section-head"><div><p class="eyebrow">AJUSTES DEL CALENDARIO</p><h2>Mi horario</h2></div><button class="text-button" data-act="hours-close">Cerrar ✕</button></div>
    <h3 class="sub-title">Tu semana</h3>
    <div class="rtypes">${typeList().map(typeCard).join('') || '<small class="muted">Aún no tienes nada en tu semana. Crea el primero aquí abajo.</small>'}</div>
    <form id="brush-form" class="form-row brush-form"><input class="field" name="name" placeholder="Nuevo: Trabajo, Comida, Gimnasio…" required aria-label="Nombre">
      <label class="fld"><span>Categoría</span><select name="cat" aria-label="Categoría (toma su color)">${catOpts('')}</select></label>
      <div class="swatches"><input class="color-in" type="color" name="color" value="${ROUTINE_COLORS[typeList().length % ROUTINE_COLORS.length]}" aria-label="Color (si no eliges categoría)">${ROUTINE_COLORS.map(c => `<button type="button" class="sw" data-act="pick-color" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
      <label class="check"><input type="checkbox" name="work"> Es trabajo</label><button class="primary small">Crear</button></form>
    ${tplPanel()}
    <h3 class="sub-title">Días libres</h3>
    <form data-form="dayoff-form" class="form-row"><input class="field" name="from" type="date" required aria-label="Desde"><input class="field" name="to" type="date" aria-label="Hasta (opcional)"><button class="primary small">Marcar libres</button></form>
    <div class="chips">${dayOffRanges().map(r => `<span class="chip on">${esc(fmtR(r))}<button type="button" class="icon-btn" data-act="dayoff-del" data-from="${r.from}" data-to="${r.to}" aria-label="Quitar">×</button></span>`).join('') || '<small class="muted">Ningún día libre próximo.</small>'}</div>
    <h3 class="sub-title">Tu jornada</h3>
    <form id="settings-form" class="form-grid">
      <label class="fld"><span>Empiezo a las</span><input class="field" name="dayStart" type="time" value="${esc(data.settings.dayStart)}" required></label>
      <label class="fld"><span>Termino a las</span><input class="field" name="dayEnd" type="time" value="${esc(data.settings.dayEnd)}" required></label>
      <label class="fld span2"><span>Límite de trabajo al día (horas)</span><input class="field" name="workLimit" type="number" min="1" max="16" step="0.5" value="${esc(data.settings.workLimit || 6)}"></label>
      <div class="form-actions span2"><button class="primary small">Guardar jornada</button></div>
    </form>
    <details class="sugg-more" id="routine-form-wrap"${er ? ' open' : ''}><summary>Poner horas exactas</summary>
    <h3 class="sub-title">${er ? 'Editar «' + esc(er.name) + '»' : 'Añadir una rutina'}</h3>
    <form id="routine-form" class="form-grid">
      <label class="fld span2"><span>Nombre</span><input class="field" name="name" placeholder="Ej. Trabajo, Comida, Gimnasio" value="${esc(rv.name)}" required></label>
      <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${esc(rv.start)}" required></label>
      <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${esc(rv.end)}" required></label>
      <div class="fld span2"><span>Días</span><div class="days">${WEEK_ORDER.map(d => `<label><input type="checkbox" name="day" value="${d}"${rv.days.includes(d) ? ' checked' : ''}><span>${DAY_SHORT[d]}</span></label>`).join('')}</div></div>
      <label class="fld span2"><span>Categoría (toma su color)</span><select name="cat" aria-label="Categoría">${catOpts(rv.cat)}</select></label>
      <div class="fld span2"><span>Color (si no eliges categoría)</span><div class="swatches"><input class="color-in" type="color" name="color" value="${esc(routineColor(rv))}" aria-label="Color de la rutina">${ROUTINE_COLORS.map(c => `<button type="button" class="sw" data-act="pick-color" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div></div>
      <label class="check span2"><input type="checkbox" name="work"${isWorkRoutine(rv) ? ' checked' : ''}> Cuenta como trabajo</label>
      <div class="form-actions span2"><button class="primary">${er ? 'Guardar cambios' : 'Añadir rutina'}</button>${er ? '<button type="button" class="text-button" data-act="cancel-routine-edit">Cancelar</button>' : ''}</div>
    </form>
    ${rd ? `<div class="over-box"><h3 class="sub-title">Solo el ${esc(parseYmd(rd).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }))}</h3>
      <form data-form="routine-over-form" data-id="${esc(er.id)}" data-ds="${rd}" class="form-row">
        <input class="field" name="start" type="time" value="${esc(on.start)}" required aria-label="Desde"><input class="field" name="end" type="time" value="${esc(on.end)}" required aria-label="Hasta"><button class="primary small">Mover solo este día</button></form>
      <div class="card-actions"><button class="text-button" data-act="routine-skip" data-id="${esc(er.id)}" data-ds="${rd}">No la hago este día</button>${on.moved ? `<button class="text-button" data-act="routine-unover" data-id="${esc(er.id)}" data-ds="${rd}">Volver al horario normal</button>` : ''}</div></div>` : ''}
    </details>
    <details class="sugg-more"><summary>Importar desde Google Calendar</summary>
      <p class="tiny">En calendar.google.com → Configuración → Importar y exportar → Exportar. Descomprime el .zip y sube aquí el .ics. Entran los eventos desde hace 60 días; los que se repiten, solo con su primera fecha.</p>
      <label class="primary file-btn">Importar archivo .ics<input type="file" id="import-ics" accept=".ics,text/calendar" hidden></label>
      ${importedCount ? `<button class="text-button danger" data-act="clear-ics">Quitar los ${importedCount} eventos importados</button>` : ''}</details>
  </section>`;
}
/* Panel de edición rápida del calendario: añadir en un hueco o editar un plan */
function calPanel() {
  if (ui.slot) {
    const { ds, s: ss, e: ee } = ui.slot, dow = parseYmd(ds).getDay(), end = Math.min(ee, ss + 60);
    return `<section class="panel cal-panel" id="cal-panel"><p class="eyebrow">AÑADIR EN ${esc(parseYmd(ds).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase())}</p>
      <h2>Hueco libre ${fmtMin(ss)}–${fmtMin(ee)}</h2>
      <form data-form="slot-form" class="form-grid">
        <label class="fld span2"><span>¿Qué quieres poner?</span><input class="field" name="name" placeholder="Ej. Dentista, comer con mamá…" autocomplete="off" required></label>
        <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${fmtMin(ss)}" required></label>
        <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${fmtMin(end)}" required></label>
        <label class="fld span2"><span>Tipo</span><select name="kind"><option value="plan">Plan solo este día</option><option value="routine">Rutina que se repite (comida, gimnasio…)</option><option value="work">Trabajo que se repite</option></select></label>
        <div class="fld span2"><span>Si se repite, estos días</span><div class="days">${WEEK_ORDER.map(d => `<label><input type="checkbox" name="day" value="${d}"${d === dow ? ' checked' : ''}><span>${DAY_SHORT[d]}</span></label>`).join('')}</div></div>
        ${costFields({})}
        <div class="form-actions span2"><button class="primary">Añadir</button><button type="button" class="text-button" data-act="cal-close">Cancelar</button></div>
      </form></section>`;
  }
  if (ui.calRoutine) {
    const { id, ds } = ui.calRoutine, r = byId(data.routines, id), on = r && routineOn(r, ds);
    if (r && on) {
      const dl = parseYmd(ds).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
      return `<section class="panel cal-panel" id="cal-panel"><p class="eyebrow">${esc(dl)}</p><h2>${esc(r.name)} · ${esc(on.start)}–${esc(on.end)}${on.moved ? ' <small class="tl-real">movida solo hoy</small>' : ''}</h2>
        <div class="card-actions"><button class="primary small" data-act="routine-skip" data-id="${esc(r.id)}" data-ds="${ds}">Quitar solo este día</button>${on.moved ? `<button class="text-button" data-act="routine-unover" data-id="${esc(r.id)}" data-ds="${ds}">Volver al horario normal</button>` : ''}<button class="text-button" data-act="edit-routine" data-id="${esc(r.id)}" data-ds="${ds}">Cambiar la rutina…</button><button class="text-button" data-act="cal-close">Cerrar</button></div>
        <form data-form="routine-over-form" data-id="${esc(r.id)}" data-ds="${ds}" class="form-row"><span class="muted tiny">Moverla solo este día:</span><input class="field" name="start" type="time" value="${esc(on.start)}" required aria-label="Desde"><input class="field" name="end" type="time" value="${esc(on.end)}" required aria-label="Hasta"><button class="primary small">Mover</button></form>
        <p class="tiny muted">El resto de la semana sigue igual.</p></section>`;
    }
  }
  const pl = ui.calEdit && byId(data.plan, ui.calEdit);
  if (pl) {
    const linked = pl.kind !== 'custom';
    return `<section class="panel cal-panel" id="cal-panel"><p class="eyebrow">Editar plan</p><h2>${esc(pl.text)}</h2>
      <form data-form="cal-plan-form" data-id="${esc(pl.id)}" class="form-grid">
        <label class="fld span2"><span>Nombre${linked ? ' (viene de tus ' + (pl.kind === 'task' ? 'tareas' : 'hobbies') + ')' : ''}</span><input class="field" name="name" value="${esc(pl.text)}" ${linked ? 'readonly' : 'required'}></label>
        <label class="fld"><span>Día</span><input class="field" name="date" type="date" value="${esc(pl.date)}" required></label>
        <span></span>
        <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${esc(pl.start)}" required></label>
        <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${esc(pl.end)}" required></label>
        ${costFields(pl)}
        ${pl.series ? '<label class="check span2"><input type="checkbox" name="all"> Aplicar también a las siguientes citas de esta serie</label>' : ''}
        <div class="form-actions span2"><button class="primary">Guardar</button>${pl.series ? `<button type="button" class="text-button danger" data-act="plan-del-series" data-id="${esc(pl.id)}">Eliminar esta y las siguientes</button>` : ''}<button type="button" class="text-button" data-act="cal-close">Cancelar</button><button type="button" class="text-button danger" data-act="del-plan" data-id="${esc(pl.id)}">Eliminar</button><a class="text-button" href="${esc(gcalLink({ name: pl.text, date: pl.date, time: pl.start, end: pl.end }))}" target="_blank" rel="noopener">Google Calendar</a></div>
      </form></section>`;
  }
  return '';
}
const PLAN_FORM = () => `
<form id="event-form" class="plan-add">
        <input class="field" name="name" placeholder="Nombre del plan" autocomplete="off" required>
        ${costFields({})}
        <input class="field" name="date" type="date" value="${today()}" required>
        <input class="field" name="time" type="time" value="17:00" required aria-label="Desde">
        <input class="field" name="end" type="time" value="18:00" required aria-label="Hasta">
        <select class="field" name="rep" aria-label="Repetir"><option value="">No se repite</option><option value="week">Cada semana</option><option value="fortnight">Cada 2 semanas</option><option value="month">Cada mes</option><option value="day">Cada día</option></select>
        <input class="field" name="until" type="date" aria-label="Repetir hasta (opcional)" title="Repetir hasta (opcional)">
        <button class="primary">Añadir</button>
      </form>`;
function renderCalendar() {
  const ts = today();
  const monday = mondayOf(new Date()); monday.setDate(monday.getDate() + ui.weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(monday); x.setDate(x.getDate() + i); return x; });
  const ds0 = ymd, infos = days.map(d => dayInfo(ymd(d))), nowD = new Date(), nowMin = nowD.getHours() * 60 + nowD.getMinutes();
  const allB = infos.flatMap(i => i.blocks), anyAll = infos.some(i => i.allDay.length);
  const lo = Math.max(0, Math.min(Math.floor(toMin(data.settings.dayStart) / 60), ...allB.map(b => Math.floor(b.s / 60)))), hi = Math.min(24, Math.max(Math.ceil(toMin(data.settings.dayEnd) / 60), ...allB.map(b => Math.ceil(b.e / 60))));
  const todayIdx = days.findIndex(d => ymd(d) === ts), sel = ui.calDay != null ? ui.calDay : (todayIdx >= 0 ? todayIdx : 0);
  const range = `${days[0].toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`;
  const pBase = new Date(); pBase.setDate(1); pBase.setMonth(pBase.getMonth() + (ui.planMonth || 0));
  const pMonth = ymd(pBase).slice(0, 7), pTitle = pBase.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const upcoming = [...data.events.filter(e => e.date.startsWith(pMonth)), ...data.plan.filter(p => p.kind === 'custom' && p.date.startsWith(pMonth)).map(p => ({ id: p.id, name: p.text, date: p.date, time: p.start, end: p.end, isPlan: true, cat: p.cat, cost: p.cost }))].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const weekHtml = `
    <section class="panel">
      <div class="section-head"><div><p class="eyebrow">SEMANA</p><h2>${esc(range)}</h2></div>
        <div class="week-nav"><button class="text-button${ui.hours ? ' on' : ''}" data-act="hours-toggle" aria-expanded="${ui.hours}">⚙ Mi horario</button><button class="icon-btn" data-act="week-prev" aria-label="Semana anterior">‹</button><button class="text-button" data-act="week-today">Hoy</button><button class="icon-btn" data-act="week-next" aria-label="Semana siguiente">›</button></div></div>
      <div class="gtabs" role="tablist" aria-label="Día de la semana">${days.map((d, i) => `<button type="button" role="tab" class="${i === sel ? 'on' : ''}${ds0(d) === ts ? ' is-today' : ''}" data-act="cal-day" data-id="${i}">${esc(d.toLocaleDateString('es-ES', { weekday: 'narrow' }))}<small>${d.getDate()}</small></button>`).join('')}</div>
      <div class="gridwrap">
        <div class="gaxis" aria-hidden="true"><div class="ghead"></div>${anyAll ? '<div class="gallday"></div>' : ''}<div class="gbody" style="height:${(hi - lo) * 48}px">${Array.from({ length: hi - lo }, (_, k) => `<span style="top:${k * 48}px">${lo + k}:00</span>`).join('')}</div></div>
        <div class="week gweek" data-lo="${lo}" data-hi="${hi}">${days.map((d, i) => {
          const ds = ymd(d), info = infos[i], off = isDayOff(ds);
          const bl = laneLayout(info.blocks.filter(x => x.kind !== 'off'));
          const nowLine = ds === ts && nowMin >= lo * 60 && nowMin <= hi * 60 ? `<i class="gnow" style="top:${(nowMin - lo * 60) * GRID_PX}px"></i>` : '';
          return `<article class="day ${ds === ts ? 'today' : ''}${off ? ' off' : ''}${i === sel ? ' sel' : ''}" data-dow="${d.getDay()}">
            <header class="ghead"><div><strong>${esc(d.toLocaleDateString('es-ES', { weekday: 'short' }))}</strong><span>${d.getDate()}</span></div><button type="button" class="dayoff-btn${off ? ' on' : ''}" data-act="day-off" data-ds="${ds}" aria-pressed="${off}" title="${off ? 'Quitar día libre' : 'Marcar como día libre (sin trabajo)'}">${off ? 'Libre ✓' : 'Libre'}</button><small class="free-total">Libre: ${dur(info.freeTotal)}</small></header>
            ${anyAll ? `<div class="gallday">${info.allDay.map(ev => `<span class="slot allday"><span>${esc(ev.name)}</span><button class="icon-btn" data-act="del-event" data-id="${esc(ev.id)}" aria-label="Eliminar plan">×</button></span>`).join('')}</div>` : ''}
            <div class="gcol" data-ds="${ds}" style="height:${(hi - lo) * 48}px">${bl.map(x => gridBlock(x, ds, lo)).join('')}${nowLine}</div>
          </article>`;
        }).join('')}</div>
      </div>
    </section>`;
  const plansHtml = `
    <section class="panel plans-head">
      <div class="section-head"><div><h2>Mis planes</h2></div><button type="button" class="primary small" data-act="add-open" data-id="plans">＋ Nuevo plan</button></div>
      <div class="week-nav hab-nav"><button class="icon-btn" data-act="plan-prev" aria-label="Mes anterior">‹</button><strong class="hab-month">${esc(pTitle)}</strong><button class="icon-btn" data-act="plan-next" aria-label="Mes siguiente">›</button></div>
      <div class="calendar-list">${upcoming.map(e => { const dt = parseYmd(e.date); return `<div class="calendar-event plan-card${e.date < ts ? ' past' : ''}${e.series ? ' rep' : ''}"${e.cat ? ` style="--pc:${expColor(e.cat)}"` : ''}>
        <div class="pc-when"><b>${dt.getDate()}</b><small>${esc(dt.toLocaleDateString('es-ES', { weekday: 'short' }))}</small><em>${e.allDay ? 'Todo el día' : esc(e.time) + (e.end ? '–' + esc(e.end) : '')}</em></div>
        <div class="pc-main"><strong>${esc(e.name)}</strong>${e.cat ? `<span class="chip exp-cat" style="--bc:${expColor(e.cat)}">${esc(e.cat)}</span>` : ''}${e.cost > 0 && showPrice() ? `<small class="tl-real">${eur(e.cost)}</small>` : ''}</div>
        <div class="pc-act"><button class="icon-btn" data-act="ics-one" data-id="${esc(e.isPlan ? e.id : 'ev:' + e.id)}" aria-label="Añadir al Calendario" title="Añadir al Calendario">📅</button>${e.isPlan ? `<button class="icon-btn" data-act="plan-dup" data-id="${esc(e.id)}" aria-label="Duplicar plan" title="Duplicar plan">⧉</button><button class="icon-btn" data-act="cal-edit" data-id="${esc(e.id)}" aria-label="Editar plan" title="Editar plan">✎</button>` : ''}<button class="icon-btn" data-act="${e.isPlan ? 'del-plan' : 'del-event'}" data-id="${esc(e.id)}" aria-label="Eliminar plan" title="Eliminar plan">×</button></div></div>`; }).join('') || '<p class="empty">No hay planes este mes. Añade uno arriba.</p>'}</div>
    </section>`;
  const tab = ['planes', 'habitos'].includes(ui.calTab) ? ui.calTab : 'semana';
  const seg = `<div class="seg hseg" role="tablist" aria-label="Agenda">${[['semana', 'Calendario'], ['planes', 'Planes'], ['habitos', 'Hábitos']].map(([v, n]) => `<button type="button" role="tab" class="${tab === v ? 'on' : ''}" data-act="cal-tab" data-id="${v}">${n}</button>`).join('')}</div>`;
  $('#app').innerHTML = head('Mi agenda') + seg + (tab === 'habitos' ? habitsView() : tab === 'planes' ? plansHtml + addPanel('plans', PLAN_FORM()) + calPanel() : weekHtml + (ui.hours ? hoursPanel() : '') + calPanel());
}

/* ---------- Importar .ics ---------- */
function parseICS(text) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const out = []; let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') { if (cur && cur.DTSTART) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const key = line.slice(0, i).split(';')[0].toUpperCase();
    if (['SUMMARY', 'DTSTART', 'DTEND', 'UID', 'STATUS'].includes(key)) cur[key] = line.slice(i + 1);
  }
  return out;
}
function parseDT(v) {
  const m = String(v).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2] - 1, +m[3]];
  if (m[4] === undefined) return { date: new Date(y, mo, d), allDay: true };
  return { date: m[7] ? new Date(Date.UTC(y, mo, d, +m[4], +m[5])) : new Date(y, mo, d, +m[4], +m[5]), allDay: false };
}
function importICS(text) {
  const limit = new Date(); limit.setDate(limit.getDate() - 60);
  const minDate = ymd(limit);
  let added = 0;
  const push = ev => { if (ev.date >= minDate && !data.events.some(x => x.uid === ev.uid)) { data.events.push({ id: uid(), src: 'ics', ...ev }); added++; } };
  for (const ev of parseICS(text)) {
    if (ev.STATUS === 'CANCELLED') continue;
    const s = parseDT(ev.DTSTART); if (!s) continue;
    const e = ev.DTEND ? parseDT(ev.DTEND) : null;
    const name = (ev.SUMMARY || 'Sin título').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
    const base = (ev.UID || name) + '|' + ev.DTSTART;
    if (s.allDay) {
      const end = e ? e.date : new Date(s.date.getTime() + 864e5);
      const d = new Date(s.date);
      for (let n = 0; d < end && n < 31; n++, d.setDate(d.getDate() + 1)) push({ name, date: ymd(d), time: '00:00', end: '', allDay: true, uid: base + '|' + ymd(d) });
    } else {
      const ds = ymd(s.date);
      push({ name, date: ds, time: hm(s.date), end: e ? (ymd(e.date) === ds ? hm(e.date) : '23:59') : '', allDay: false, uid: base });
    }
  }
  return added;
}
