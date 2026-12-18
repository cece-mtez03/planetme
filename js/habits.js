'use strict';
/* ---------- Hábitos: casillas como en una agenda a mano ---------- */
const HAB_COLORS = ['#E8C9BB', '#9289B5', '#A8C8B4', '#9BB8D6', '#EBD9A0', '#D9A0B4', '#F0A98C', '#7FA8A0'];
const HAB_EMOJIS = [['🏋️', 'Gym'],['🧘', 'Yoga'],['🏃', 'Correr'],['🚶', 'Caminar'],['🚴', 'Bici'],['🏊', 'Natación'],['🤸', 'Pilates'],['💃', 'Baile'],['🥊', 'Boxeo'],['⚽', 'Fútbol'],['🎾', 'Pádel'],['🧗', 'Escalada'],['💧', 'Beber agua'],['🥗', 'Comer sano'],['🍎', 'Fruta'],['💊', 'Vitaminas'],['🦷', 'Dientes'],['🧴', 'Cuidado de la piel'],['🛏️', 'Dormir'],['☀️', 'Madrugar'],['📖', 'Leer'],['✍️', 'Escribir'],['📓', 'Diario'],['🧠', 'Estudiar'],['🌐', 'Idiomas'],['🎸', 'Guitarra'],['🎹', 'Piano'],['🎨', 'Pintar'],['🧶', 'Tejer'],['🧹', 'Limpiar'],['🧺', 'Colada'],['🌿', 'Plantas'],['🐕', 'Pasear al perro'],['🪷', 'Meditar'],['🙏', 'Gratitud'],['💰', 'Ahorrar'],['📵', 'Sin móvil'],['📞', 'Llamar a alguien'],['🎯', 'Objetivo'],['✨', 'Autocuidado']];
const HAB_DOW = [[1, 'L'], [2, 'M'], [3, 'X'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
const habById = id => data.habits.find(h => same(h.id, id));
const habDow = ds => parseYmd(ds).getDay();
const habBase = (h, ds) => h.mode === 'auto' && h.days.includes(habDow(ds)) && ds >= h.created;
const habDue = (h, ds) => h.mode === 'auto' && ((habBase(h, ds) && (!h.moves[ds] || h.moves[ds].to === ds)) || Object.values(h.moves).some(m => m.to === ds));
const habTime = (h, ds) => { const m = Object.values(h.moves).find(x => x.to === ds); return m && m.start ? [m.start, m.end] : [h.start, h.end]; };
/* estado de una casilla: done | skip | plan | none */
function habState(h, ds) {
  const t = today();
  if (h.ticks[ds]) return 'done';
  if (h.moves[ds] && h.moves[ds].to !== ds) return 'moved';
  if (habDue(h, ds)) return h.skips[ds] ? 'skip' : ds < t ? 'done' : 'plan';
  return 'none';
}
function habToggle(h, ds) {
  const t = today(); if (ds > t) return;
  if (habDue(h, ds)) {
    if (ds < t) { if (h.skips[ds]) delete h.skips[ds]; else { h.skips[ds] = true; delete h.ticks[ds]; } }
    else if (h.skips[ds]) { delete h.skips[ds]; h.ticks[ds] = true; }
    else if (h.ticks[ds]) delete h.ticks[ds];
    else h.skips[ds] = true;
  } else if (h.ticks[ds]) delete h.ticks[ds]; else h.ticks[ds] = true;
}
const habMonthDays = (y, m) => Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => ymd(new Date(y, m, i + 1)));
const habWeekDays = mon => Array.from({ length: 7 }, (_, i) => { const x = parseYmd(mon); x.setDate(x.getDate() + i); return ymd(x); });
function habStats(h, y, m) {
  const days = habMonthDays(y, m), t = today();
  const done = days.filter(d => d <= t && habState(h, d) === 'done').length;
  const planned = h.mode === 'auto' ? days.filter(d => habDue(h, d)).length : 0;
  const wk = habWeekDays(ymd(mondayOf(new Date()))), week = wk.filter(d => habState(h, d) === 'done').length;
  return { done, planned, week, streak: habStreak(h) };
}
function habStreak(h) {
  const t = today(); let n = 0;
  if (h.mode === 'auto') {
    const d = parseYmd(t); if (habState(h, t) === 'done') n++;
    for (let i = 0; i < 400; i++) {
      d.setDate(d.getDate() - 1); const ds = ymd(d); if (ds < h.created) break;
      if (!habDue(h, ds) && !h.ticks[ds]) continue;
      if (habState(h, ds) === 'done') n++; else break;
    }
    return n;
  }
  let mon = mondayOf(new Date());
  for (let i = 0; i < 60; i++) {
    const c = habWeekDays(ymd(mon)).filter(d => h.ticks[d]).length;
    if (c >= h.target) n++; else if (i > 0) break;
    mon.setDate(mon.getDate() - 7);
  }
  return n;
}
/* repaso: domingo (esta semana) o lunes (la semana pasada) si aún no se ha confirmado */
function habReviewWeek() {
  if (!data.habits.length) return null;
  const now = new Date(), dow = now.getDay(); if (dow !== 0 && dow !== 1) return null;
  const mon = mondayOf(now); if (dow === 1) mon.setDate(mon.getDate() - 7);
  const ms = ymd(mon); return data.habits.some(h => h.reviewed !== ms && ms >= mondayStr(h.created)) ? ms : null;
}
const mondayStr = ds => ymd(mondayOf(parseYmd(ds)));
const HAB_MARK = {
  done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5q2.2 1.2 5 5.6Q12.5 9.5 20.5 4.2"/></svg>',
  skip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 5q6.5 6.5 13 14M18.5 5.2Q12 11.7 5.3 18.8"/></svg>',
  moved: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5q7-1 13 0M13 6.5l5.5 6-5.5 5.5"/></svg>', plan: '', none: ''
};
const HAB_LABEL = { done: 'Hecho', skip: 'No lo hice', plan: 'Previsto', none: 'Sin marcar', moved: 'Movido' };
function habCell(h, ds, { num = true } = {}) {
  const st = habState(h, ds), fut = ds > today();
  const due = habDue(h, ds), mv = Object.entries(h.moves).some(([f, m]) => m.to === ds && f !== ds);
  return `<button type="button" class="hcell st-${st}${due ? ' due' : ''}${mv ? ' moved-in' : ''}${ds === today() ? ' now' : ''}${fut ? ' fut' : ''}" data-act="hab-cell" data-id="${esc(h.id)}|${ds}" aria-label="${HAB_LABEL[st]}" aria-pressed="${st === 'done'}"${fut ? ' disabled' : ''}>${num ? `<small>${+ds.slice(8)}</small>` : ''}${HAB_MARK[st]}</button>`;
}
function habCard(h, y, m) {
  const s = habStats(h, y, m), first = new Date(y, m, 1), lead = (first.getDay() + 6) % 7, days = habMonthDays(y, m);
  const sched = h.mode === 'auto' ? HAB_DOW.filter(([d]) => h.days.includes(d)).map(([, l]) => l).join(' ') + (h.start ? ` · ${h.start}` : '') : '';
  return `<article class="hab-card" style="--hc:${h.color}">
    <header><span class="hab-emo" aria-hidden="true">${esc(h.emoji)}</span><div class="hab-title"><h3>${esc(h.name)}</h3><p class="tiny">${h.mode === 'auto' ? `Automático · ${esc(sched)}` : `Manual · ${h.target} a la semana`}</p></div>
      <button type="button" class="icon-btn" data-act="hab-edit" data-id="${esc(h.id)}" aria-label="Editar hábito">✎</button></header>
    <div class="hab-stats"><div class="hab-big"><b>${s.done}</b><small>${h.mode === 'auto' ? `de ${s.planned} este mes` : 'este mes'}</small></div>
      ${h.mode === 'manual' ? `<div class="hab-big"><b>${s.week}</b><small>de ${h.target} esta semana</small></div>` : ''}
      ${s.streak > 1 ? `<div class="hab-big streak"><b>${s.streak}</b><small>${h.mode === 'auto' ? 'seguidas' : 'semanas seguidas'}</small></div>` : ''}</div>
    <div class="hab-grid" role="group" aria-label="Casillas del mes">${HAB_DOW.map(([, l]) => `<span class="hdow">${l}</span>`).join('')}${'<i></i>'.repeat(lead)}${days.map(d => habCell(h, d)).join('')}</div>
    ${habMovesList(h, y, m)}
    <p class="hab-legend tiny"><span class="lg st-done">${HAB_MARK.done}</span> Hecho <span class="lg st-skip">${HAB_MARK.skip}</span> No lo hice <span class="lg st-plan"></span> Previsto</p>
  </article>`;
}
const habShort = ds => parseYmd(ds).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
function habMovesList(h, y, mo) {
  const pre = `${y}-${pad(mo + 1)}`, ms = Object.entries(h.moves).filter(([f, m]) => f.startsWith(pre) || m.to.startsWith(pre)).sort();
  return h.mode !== 'auto' ? '' : `<div class="hab-moves">${ms.map(([f, m]) => `<span class="hab-mv">${esc(habShort(f))} → ${esc(habShort(m.to))}${m.start ? ' ' + esc(m.start) : ''}<button type="button" class="icon-btn" data-act="hab-move-del" data-id="${esc(h.id)}|${f}" aria-label="Volver al día original">×</button></span>`).join('')}<button type="button" class="text-button" data-act="hab-move" data-id="${esc(h.id)}">↔ Cambiar un día</button></div>`;
}
function habMoveForm(h) {
  const t = today(), opts = [], d = parseYmd(t); d.setDate(d.getDate() - 60);
  for (let i = 0; i < 102; i++) { const ds = ymd(d); if (habBase(h, ds)) opts.push(ds); d.setDate(d.getDate() + 1); }
  const first = opts.find(o => o >= t) || opts[opts.length - 1] || t;
  return `<form data-form="hab-move-form" data-id="${esc(h.id)}" class="hab-form panel"><h3>Cambiar un día</h3><p class="hab-who">${esc(h.emoji)} ${esc(h.name)}</p><p class="tiny">Solo cambia esa vez. El resto del hábito sigue igual.</p>
    <label class="fld"><span>¿Qué día toca?</span><select class="field" name="from">${opts.map(o => `<option value="${o}"${o === first ? ' selected' : ''}>${esc(habShort(o))}</option>`).join('')}</select></label>
    <label class="fld"><span>Pasarlo al día</span><input class="field" type="date" name="to" value="${first}" required></label>
    <div class="form-row"><label class="fld"><span>Hora de inicio</span><input class="field" type="time" name="start" value="${esc(h.start || '')}"></label><label class="fld"><span>Hora de fin</span><input class="field" type="time" name="end" value="${esc(h.end || '')}"></label></div>
    <div class="form-actions"><button class="primary">Guardar</button><button type="button" class="text-button" data-act="hab-cancel">Cancelar</button></div></form>`;
}
function habForm(h) {
  const n = h || { name: '', emoji: HAB_EMOJIS[0][0], color: HAB_COLORS[2], mode: 'auto', days: [1, 3, 5], start: '', end: '', target: 3 };
  const mode = ui.habMode || n.mode; if (ui.habName != null) n.name = ui.habName;
  return `<form data-form="hab-form" data-id="${esc(n.id || '')}" class="hab-form panel">
    <h3>${h ? 'Editar hábito' : 'Nuevo hábito'}</h3>
    <div class="form-row"><input class="field" name="name" value="${esc(n.name)}" placeholder="Nombre (Ej. Gym)" maxlength="40" required aria-label="Nombre del hábito"></div>
    <div class="hab-emos" role="radiogroup" aria-label="Icono">${HAB_EMOJIS.map(([e, nm]) => `<label class="chip${e === n.emoji ? ' active' : ''}" title="${esc(nm)}"><input type="radio" name="emoji" value="${e}"${e === n.emoji ? ' checked' : ''} aria-label="${esc(nm)}"><span aria-hidden="true">${e}</span></label>`).join('')}</div>
    <div class="hab-colors" role="radiogroup" aria-label="Color">${HAB_COLORS.map(c => `<label class="nc" style="background:${c}"><input type="radio" name="color" value="${c}"${c === n.color ? ' checked' : ''} aria-label="${esc((OBJ_COLORS.find(o => o[0] === c) || [0, 'Color'])[1])}"></label>`).join('')}</div>
    <div class="hab-modes" role="radiogroup" aria-label="Modo"><label class="chip${mode === 'auto' ? ' active' : ''}"><input type="radio" name="mode" value="auto"${mode === 'auto' ? ' checked' : ''} data-habmode> Automático: días fijos</label><label class="chip${mode === 'manual' ? ' active' : ''}"><input type="radio" name="mode" value="manual"${mode === 'manual' ? ' checked' : ''} data-habmode> Manual: veces por semana</label></div>
    ${mode === 'auto' ? `<p class="tiny">Cada día previsto cuenta como hecho. Solo marca ✕ los que no hagas.</p>
      <div class="hab-days" role="group" aria-label="Días">${HAB_DOW.map(([d, l]) => `<label class="chip${n.days.includes(d) ? ' active' : ''}"><input type="checkbox" name="d${d}"${n.days.includes(d) ? ' checked' : ''}> ${l}</label>`).join('')}</div>
      <div class="form-row"><label class="fld"><span>Desde</span><input class="field" type="time" name="start" value="${esc(n.start || '')}"></label><label class="fld"><span>Hasta</span><input class="field" type="time" name="end" value="${esc(n.end || '')}"></label></div><p class="tiny">Con hora, aparece en tu calendario.</p>`
    : `<p class="tiny">Tú marcas cada día que lo haces.</p><label class="fld"><span>Veces por semana</span><input class="field" type="number" name="target" min="1" max="7" value="${n.target}"></label>`}
    <div class="form-actions"><button class="primary">Guardar</button><button type="button" class="text-button" data-act="hab-cancel">Cancelar</button>${h ? '<button type="button" class="text-button danger" data-act="hab-del" data-id="' + esc(h.id) + '">× Eliminar</button>' : ''}</div></form>`;
}
function habReviewCard(ms) {
  const wk = habWeekDays(ms), lbl = HAB_DOW.map(([, l]) => l), pend = data.habits.filter(h => h.reviewed !== ms && ms >= mondayStr(h.created));
  const rng = `${parseYmd(wk[0]).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} – ${parseYmd(wk[6]).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`;
  return `<section class="panel hab-review"><h2>Repasa tu semana</h2><p class="muted">¿Fue así? Toca un día para corregirlo. ${esc(rng)}</p>
    ${pend.map(h => `<div class="hr-row" style="--hc:${h.color}"><span class="hr-name">${esc(h.emoji)} ${esc(h.name)}</span><div class="hr-days">${wk.map((d, i) => `<div class="hr-d"><span>${lbl[i]}</span>${habCell(h, d, { num: false })}</div>`).join('')}</div></div>`).join('')}
    <button type="button" class="primary" data-act="hab-review-ok" data-id="${ms}">Todo correcto ✓</button></section>`;
}
function habitsView() {
  const off = ui.habMonth || 0, base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + off);
  const y = base.getFullYear(), m = base.getMonth(), ms = habReviewWeek();
  const title = base.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  if (ui.habMove) { const hm = habById(ui.habMove); if (hm) return habMoveForm(hm); }
  if (ui.habForm != null) return habForm(ui.habForm === 'new' ? null : habById(ui.habForm));
  return `${ms ? habReviewCard(ms) : ''}
    <section class="panel hab-head"><div class="section-head"><div><h2>Mis hábitos</h2></div><button type="button" class="primary small" data-act="hab-add">＋ Nuevo hábito</button></div>
      <div class="week-nav hab-nav"><button class="icon-btn" data-act="hab-prev" aria-label="Mes anterior">‹</button><strong class="hab-month">${esc(title)}</strong><button class="icon-btn" data-act="hab-next" aria-label="Mes siguiente">›</button></div></section>
    ${data.habits.length ? `<div class="hab-list">${data.habits.map(h => habCard(h, y, m)).join('')}</div>` : '<section class="panel"><p class="empty">Aún no tienes hábitos. Crea el primero: gym, leer, beber agua… y se irá rellenando solo.</p></section>'}`;
}
/* aviso en Mi día cuando toca repasar */
function habReviewNudge() {
  return habReviewWeek() ? `<section class="panel hab-nudge"><span aria-hidden="true">📒</span><div><b>Toca repasar tus hábitos</b><p class="tiny">Confirma cómo fue tu semana en un momento.</p></div><button type="button" class="primary small" data-act="hab-go">Repasar</button></section>` : '';
}
