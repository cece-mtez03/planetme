'use strict';
/* ---------- Gastos ---------- */
const EXP_COLORS = ['#e8b64a', '#c98bb9', '#7fb6e6', '#e58f8f', '#9bc59b', '#f0a56b', '#a99be0', '#6fc3b3'];
const expColor = c => { const sp = data.spaces.find(x => norm(x.name) === norm(c)); return sp ? spaceColor(sp) : '#a9a3c4'; };
const planColor = pl => { if (!pl) return ''; if (pl.cat) return expColor(pl.cat); if (pl.kind === 'task') { const t = byId(data.tasks, pl.refId), sp = t && byId(data.spaces, t.spaceId); return sp ? spaceColor(sp) : ''; } if ((pl.kind === 'hobby' || pl.kind === 'rest') && pl.refId) { const a = byId(data.activities, pl.refId); return a ? catColor(a.stack) : ''; } return ''; };
const showPrice = () => data.settings.showPrices === true;
const expCats = () => { const l = data.spaces.map(sp => sp.name); if (!l.some(c => norm(c) === 'otros')) l.push('Otros'); return l; }; // gastos: las categorías generales + «Otros»
const eur = n => (+n || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const parseAmount = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; };
const planCats = () => data.spaces.map(sp => sp.name);
const catSelect = (cur, blank, plan) => { const l = plan ? planCats() : expCats(), all = cur && !l.includes(cur) ? [...l, cur] : l; return `<select name="cat" aria-label="Categoría">${blank ? `<option value="">${blank}</option>` : ''}${all.map(c => `<option${c === cur ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`; };
const costFields = pl => `<label class="fld"><span>Categoría</span>${catSelect(pl.cat, 'Sin categoría', true)}</label>
  <label class="fld"><span>Cuánto cuesta (€)</span><input class="field" name="cost" type="text" inputmode="decimal" placeholder="0,00" value="${pl.cost ? String(pl.cost).replace('.', ',') : ''}"></label>`;
function applyCost(pl, f) {
  if (!f.cost) return;
  const c = parseAmount(f.cost.value);
  if (c) { pl.cost = c; pl.cat = f.cat.value || expCats()[expCats().length - 1]; } else { delete pl.cost; if (f.cat.value) pl.cat = f.cat.value; else delete pl.cat; }
}
const isSpent = r => r.src === 'manual' ? r.date <= today() : (r.done || r.date < today());
function expRows(ym) {
  const rows = [];
  data.plan.forEach(p => { if (p.cost > 0 && String(p.date).startsWith(ym)) rows.push({ src: 'plan', id: p.id, date: p.date, amount: p.cost, cat: p.cat || 'Otros', note: p.text, done: !!p.done }); });
  data.expenses.forEach(x => { if (String(x.date).startsWith(ym)) rows.push({ src: 'manual', id: x.id, date: x.date, amount: x.amount, cat: x.inc ? 'Ingresos' : (x.cat || 'Otros'), note: x.note || '', inc: !!x.inc, ticket: !!x.ticket }); });
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}
function expRow(r) {
  if (r.src === 'plan' && same(ui.editExp, r.id)) return `<form class="exp-edit" data-form="exp-edit-form" data-id="${esc(r.id)}" data-src="plan">
    <b class="exp-note">${esc(r.note)}</b>${catSelect(r.cat)}<input class="field exp-amt" name="amount" type="text" inputmode="decimal" value="${String(r.amount).replace('.', ',')}" required aria-label="Importe en euros">
    <button class="primary small">Guardar</button><button type="button" class="text-button" data-act="exp-cancel">Cancelar</button></form>`;
  const sp = isSpent(r), col = r.inc ? '#8fd0a0' : expColor(r.cat);
  return `<div class="exp-row mv-row${sp ? '' : ' planned'}${r.inc ? ' inc' : ''}" style="--bc:${col}"><i class="mv-dot"></i>
    <span class="exp-note mv-main"><b>${esc(r.note || r.cat)}</b><small>${r.inc ? '<span>Ingreso</span>' : esc(r.cat)}${r.src === 'plan' ? '<span> · de tu agenda</span>' : ''}${sp ? '' : '<span> · previsto</span>'}</small></span>
    <b class="exp-amt mv-amt">${r.inc ? '+' : '−'}${eur(r.amount)}</b>
    <span class="mv-act">${r.ticket ? `<button class="icon-btn" data-act="ticket-view" data-id="${esc(r.id)}" aria-label="Ver ticket" title="Ver ticket">🧾</button>` : ''}<button class="icon-btn" data-act="edit-exp" data-id="${esc(r.id)}" aria-label="${r.inc ? 'Editar ingreso' : 'Editar gasto'}" title="Editar">✎</button><button class="icon-btn" data-act="${r.src === 'manual' ? 'del-exp' : 'exp-clear-plan'}" data-id="${esc(r.id)}" aria-label="${r.src === 'manual' ? 'Borrar' : 'Quitar el gasto de este plan'}" title="Borrar">×</button></span></div>`;
}
const editing = () => ui.editExp ? byId(data.expenses, ui.editExp) : null;
const expFormHtml = x => `<form id="exp-form" class="exp-form"${x ? ` data-id="${esc(x.id)}"` : ''}>${x ? '' : '<div class="ticket-box"><label class="text-button file-btn tk-btn">📷 Foto o PDF del ticket<input type="file" id="tk-file" accept="image/*,application/pdf" hidden></label><span id="tk-prev"></span><span class="tk-status" id="tk-status"></span></div>'}<input class="field" name="note" placeholder="En qué (café, taxi…)" aria-label="Concepto" value="${x ? esc(x.note || '') : ''}"><input class="field exp-amt" name="amount" type="text" inputmode="decimal" placeholder="0,00 €" required aria-label="Importe en euros" value="${x ? String(x.amount).replace('.', ',') : ''}">${catSelect(x ? x.cat : '')}<input class="field" name="date" type="date" value="${x ? esc(x.date) : today()}" required aria-label="Día"><button class="primary small">${x ? 'Guardar cambios' : '＋ Apuntar gasto'}</button></form>`;
const incFormHtml = x => `<form id="inc-form" class="exp-form"${x ? ` data-id="${esc(x.id)}"` : ''}><input class="field" name="note" placeholder="De dónde (nómina, regalo…)" aria-label="Concepto" value="${x ? esc(x.note || '') : ''}"><input class="field exp-amt" name="amount" type="text" inputmode="decimal" placeholder="0,00 €" required aria-label="Importe en euros" value="${x ? String(x.amount).replace('.', ',') : ''}"><input class="field" name="date" type="date" value="${x ? esc(x.date) : today()}" required aria-label="Día"><button class="primary small">${x ? 'Guardar cambios' : '＋ Apuntar ingreso'}</button></form>`;
/* Objetivo de ahorro mensual */
const saveGoal = () => +data.settings.saveGoal || 0;
function incomeOf(ym) { return data.expenses.filter(x => x.inc && String(x.date).startsWith(ym)).reduce((a, x) => a + x.amount, 0); }
function suggestGoal() { // el 10 % de tus ingresos medios de los últimos meses con ingresos
  const m = new Date(); m.setDate(1); const v = [];
  for (let i = 0; i < 3; i++) { const ym = ymd(m).slice(0, 7), n = incomeOf(ym); if (n > 0) v.push(n); m.setMonth(m.getMonth() - 1); }
  return v.length ? Math.max(5, Math.round(v.reduce((a, b) => a + b, 0) / v.length * 0.1 / 5) * 5) : 0;
}
function saveCard(income, spent, isNow, planned, title) {
  const saved = income - spent, goal = saveGoal(), sug = suggestGoal();
  const pct = goal ? Math.max(0, Math.min(100, Math.round(saved / goal * 100))) : 0;
  const msg = !goal ? '' : saved >= goal ? '¡Objetivo cumplido este mes! 🎉' : saved > 0 ? (isNow ? `<span>Te faltan</span> ${eur(goal - saved)} <span>para tu objetivo.</span>` : `<span>Te faltaron</span> ${eur(goal - saved)} <span>para el objetivo.</span>`) : (isNow ? 'Aún no has ahorrado este mes. Cada euro cuenta.' : 'Este mes no llegaste a ahorrar.');
  const editing = ui.goalEdit || !goal, spPct = income > 0 ? Math.min(100, Math.round(spent / income * 100)) : (spent > 0 ? 100 : 0);
  return `<div class="bal-card save-card" id="save-card">
    <div class="week-nav hab-nav"><button class="icon-btn" data-act="exp-prev" aria-label="Mes anterior">‹</button><strong class="hab-month">${esc(title)}</strong><button class="icon-btn" data-act="exp-next" aria-label="Mes siguiente">›</button></div>
    <div class="bal-top"><div><small class="muted">Lo que ahorras</small><div class="sv-big" style="color:${saved < 0 ? 'var(--danger)' : '#3f8a5a'}">${saved < 0 ? '−' : ''}${eur(Math.abs(saved))}</div></div>
      <div class="recap-grid exp-totals"><div class="stat"><b class="pos">+${eur(income)}</b><span>ingresado</span></div><div class="stat"><b>−${eur(spent)}</b><span>gastado</span></div>${planned ? `<div class="stat"><b>${eur(planned)}</b><span>previsto</span></div>` : ''}</div></div>
    <div class="bal-bar" title="Parte de tus ingresos que has gastado"><i class="${spPct >= 100 ? 'over' : ''}" style="width:${spPct}%"></i></div>
    <small class="muted">${income > 0 ? `<span>Has gastado el</span> ${spPct} % <span>de lo que ingresaste</span>` : `<span>Apunta un ingreso para ver cuánto te queda</span>`}</small>
    ${goal ? `<div class="goal-line"><div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><small>${pct}% de tu objetivo de ${eur(goal)}${msg ? ' · ' + msg : ''}</small></div>` : '<small class="muted">Pon un objetivo de ahorro al mes y verás cuánto te falta.</small>'}
    ${editing ? `<form data-form="goal-form"><input class="field exp-amt" name="goal" type="text" inputmode="decimal" placeholder="Objetivo al mes (€)" value="${goal ? String(goal).replace('.', ',') : ''}" aria-label="Objetivo de ahorro mensual"><button class="primary small">Guardar objetivo</button>${goal ? '<button type="button" class="text-button" data-act="goal-edit">Cancelar</button>' : ''}${sug && sug !== goal ? `<button type="button" class="sv-sug" data-act="goal-sug" data-id="${sug}"><span>Propuesta:</span> ${eur(sug)} <span>al mes (10 % de tus ingresos)</span></button>` : (!sug && !goal ? '<small class="muted">Apunta tus ingresos y te propongo una meta.</small>' : '')}</form>` : `<div class="card-actions"><button type="button" class="text-button" data-act="goal-edit">Cambiar objetivo</button></div>`}
  </div>`;
}
function expensesPanel() {
  const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() + (ui.expMonth || 0));
  const ym = ymd(m).slice(0, 7), rows = expRows(ym);
  const outs = rows.filter(r => !r.inc), spent = outs.filter(isSpent).reduce((a, r) => a + r.amount, 0), planned = outs.filter(r => !isSpent(r)).reduce((a, r) => a + r.amount, 0);
  const income = rows.filter(r => r.inc && isSpent(r)).reduce((a, r) => a + r.amount, 0);
  const by = {}; outs.forEach(r => { by[r.cat] = (by[r.cat] || 0) + r.amount; });
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]), mx = cats.length ? cats[0][1] : 1;
  const title = m.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const pm = new Date(m); pm.setMonth(pm.getMonth() - 1); const pOuts = expRows(ymd(pm).slice(0, 7)).filter(r => !r.inc), pBy = {}; pOuts.forEach(r => { pBy[r.cat] = (pBy[r.cat] || 0) + r.amount; });
  const total = outs.reduce((a, r) => a + r.amount, 0), pTotal = pOuts.reduce((a, r) => a + r.amount, 0), pName = pm.toLocaleDateString('es-ES', { month: 'long' });
  let last = '', list = '';
  rows.forEach(r => { if (r.date !== last) { last = r.date; const d = parseYmd(r.date); list += `<h4 class="mv-day">${esc(d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }))}</h4>`; } list += expRow(r); });
  return `<section class="panel exp-panel" id="exp-panel">
    ${saveCard(income, spent, (ui.expMonth || 0) >= 0, planned, title)}
    <div class="acc-grid">
      <div class="acc-col"><h3>Dónde se va</h3>${cats.length ? `<div class="exp-bars">${cats.map(([c, v]) => `<div class="exp-bar"><span>${esc(c)}</span><i style="--w:${Math.max(4, Math.round(v / mx * 100))}%;--bc:${expColor(c)}"></i><b>${eur(v)}${pTotal ? cmpDelta(v, pBy[c] || 0) : ''}</b></div>`).join('')}</div>${cmpLine(total, pTotal, pName)}` : '<p class="empty">Aún no hay gastos este mes.</p>'}
        <p class="muted tiny">Las categorías se gestionan en Ajustes → Categorías.</p><div class="card-actions"><button type="button" class="text-button" data-act="exp-csv">⇩ Exportar a CSV (Excel)</button></div></div>
      <div class="acc-col"><h3>Movimientos</h3><div class="exp-list">${list || '<p class="empty">Todavía no has apuntado nada este mes. Pulsa ＋ Nuevo gasto o ＋ Nuevo ingreso, o añade un precio a un plan de tu agenda.</p>'}</div></div>
    </div></section>`;
}
const PLAN_ICON = { task: '☷', hobby: '✧', rest: '☾' };
function tlRow(x, nowMin) {
  const cls = `tl k-${x.kind}${x.done ? ' done-slot' : ''}${x.e <= nowMin ? ' past' : ''}${x.s <= nowMin && nowMin < x.e ? ' now' : ''}`;
  const time = `<time><b>${fmtMin(x.s)}</b><small>${fmtMin(x.e)}</small></time>`;
  const now = x.s <= nowMin && nowMin < x.e ? '<em class="now-tag">ahora</em>' : '';
  const attrs = `data-s="${x.s}" data-e="${x.e}" data-k="${x.kind}"`;
  if (x.kind === 'free') return `<li class="${cls}" ${attrs}>${time}<div class="tl-body"><span class="tl-free">Libre · ${dur(x.e - x.s)}</span>${now}${x.e > nowMin && x.e - Math.max(x.s, nowMin) >= MIN_GAP ? `<button class="icon-btn tl-plus" data-act="sugg-go" data-id="${x.s}" aria-label="Ver ideas para este hueco" title="Ver ideas para este hueco">＋</button>` : ''}</div></li>`;
  if (x.kind === 'plan') {
    const pl = byId(data.plan, x.id), real = pl && pl.cost > 0 && showPrice() ? ` <small class="tl-real">${eur(pl.cost)}</small>` : '';
    const row = `<li class="${cls}${same(ui.editPlan, x.id) ? ' editing' : ''}" ${attrs} data-id="${esc(x.id)}"${planColor(pl) ? ` style="--pc:${planColor(pl)}"` : ''}>${time}<div class="tl-body"><span class="tl-grip" title="Arrastra para recolocar" aria-label="Arrastrar para recolocar">⋮⋮</span>${x.pkind === 'task' ? `<input type="checkbox" data-plan="${esc(x.id)}" ${x.done ? 'checked' : ''} aria-label="Hecho">` : ''}<span class="tl-name">${PLAN_ICON[x.pkind] ? PLAN_ICON[x.pkind] + ' ' : ''}${esc(x.name)}</span>${real}${now}${!x.done && x.e > nowMin ? `<button class="icon-btn tl-edit" data-act="plan-tomorrow" data-id="${esc(x.id)}" aria-label="Pasar a mañana" title="Pasar a mañana">→<span class="tl-tm"> mañana</span></button>` : ''}<button class="icon-btn tl-edit" data-act="edit-plan" data-id="${esc(x.id)}" aria-label="Editar plan" title="Editar plan">✎</button><button class="icon-btn" data-act="del-plan" data-id="${esc(x.id)}" aria-label="Quitar de mi día">×</button></div></li>`;
    return row + (same(ui.editPlan, x.id) ? planEditHtml(pl, x) : '');
  }
  const del = x.kind === 'event' ? `<button class="icon-btn" data-act="del-event" data-id="${esc(x.id)}" aria-label="Eliminar plan">×</button>` : '';
  const rc = x.kind === 'routine' ? ` style="--rc:${x.color}"` : '';
  const edit = x.kind === 'routine' ? `<button class="icon-btn" data-act="edit-routine" data-id="${esc(x.id)}" data-ds="${today()}" aria-label="Cambiar este horario" title="Cambiar este horario">✎</button>` : '';
  return `<li class="${cls}" ${attrs}${rc}>${time}<div class="tl-body"><span class="tl-name">${x.kind === 'routine' ? '◷' : '▦'} ${esc(x.name)}${x.moved ? ' <small class="tl-real">solo hoy</small>' : ''}</span>${now}${edit}${del}</div></li>`;
}
function planEditHtml(pl, x) {
  if (!pl) return '';
  return `<li class="tl-editor"><form data-form="plan-form" data-id="${esc(pl.id)}" class="plan-form">
    ${pl.kind === 'custom' ? `<label class="fld span2"><span>Nombre</span><input class="field" name="name" value="${esc(pl.text)}" required></label>` : ''}
    <label class="fld"><span>Empecé / empiezo a las</span><input class="field" name="start" type="time" value="${fmtMin(x.s)}" required></label>
    <label class="fld"><span>Terminé / termino a las</span><input class="field" name="end" type="time" value="${fmtMin(x.e)}" required></label>
    ${costFields(pl)}
    <div class="form-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="close-plan-edit">Cerrar</button></div>
    <small class="muted">Ocupa justo ese rato. Cuenta en tu Tracker y lo que viene después se desplaza para no pisarse.</small></form></li>`;
}
/* Primera hora en que cabe algo de `len` minutos desde `from` sin pisar trabajo, franjas ni eventos */
function nextFree(ds, from, len) {
  const fixed = dayInfo(ds).blocks.filter(b => b.kind !== 'plan');
  let c = from;
  for (let i = 0; i < 40; i++) { const hit = fixed.find(b => c < b.e && c + len > b.s); if (!hit) return c; c = hit.e; }
  return c;
}
/* Calcula cómo se mueven los demás planes del día si `pl` ocupa [st, end). Devuelve { moves } o { error } */
function cascadePlans(pl, st, end) {
  const others = data.plan.filter(p => p.date === pl.date && !same(p.id, pl.id) && toMin(p.start) >= st).sort((a, b) => toMin(a.start) - toMin(b.start));
  let cursor = end; const moves = [];
  for (const p of others) {
    const ps = toMin(p.start), pe = toMin(p.end), len = pe - ps;
    if (p.done || ps >= cursor) { cursor = Math.max(cursor, pe); continue; }
    const ns = Math.ceil(nextFree(pl.date, cursor, len) / 5) * 5;
    if (ns + len > 1439) return { error: `No cabe «${p.text}» después: se saldría del día.` };
    moves.push({ p, s: ns, e: ns + len }); cursor = ns + len;
  }
  return { moves };
}
/* ¿Cabe un plan de s a e sin pisar nada más (trabajo, franjas, eventos u otros planes)? */
function planConflict(ds, id, s, e) {
  if (s < 0 || e > 1439 || e <= s) return 'Esa hora se sale del día.';
  const hit = dayInfo(ds).blocks.find(b => !(b.kind === 'plan' && same(b.id, id)) && s < b.e && e > b.s);
  return hit ? `Se solapa con «${hit.name}» (${fmtMin(hit.s)}–${fmtMin(hit.e)}).` : '';
}
function autoDonePlans() { // los hobbies y descansos de la agenda cuentan solos cuando termina su hora; solo las tareas se marcan a mano
  const ds = today(), n = new Date(), nowM = n.getHours() * 60 + n.getMinutes(); let ch = false;
  data.plan.forEach(pl => { if (!pl.done && (pl.kind === 'hobby' || (pl.kind === 'rest' && pl.refId)) && (pl.date < ds || (pl.date === ds && toMin(pl.end) <= nowM))) { pl.done = true; syncPlanLog(pl); completeItem(pl); ch = true; } });
  return ch;
}
function completeItem(pl) { // al terminar el plan, se tacha lo que tocaba de la lista (p. ej. la peli)
  if (!pl.itemRef) return;
  const [lid, iid] = String(pl.itemRef).split('|'), l = byId(data.lists, lid), it = l && l.items.find(x => same(x.id, iid));
  if (it && !it.done) it.done = true;
}
function syncPlanLog(pl) {
  if (!(pl.kind === 'hobby' || (pl.kind === 'rest' && pl.refId))) return;
  data.log = data.log.filter(l => !same(l.planId, pl.id));
  const a = byId(data.activities, pl.refId);
  if (pl.done && a) data.log.push({ id: uid(), date: pl.date, activityId: a.id, minutes: pl.realMin || Math.max(5, toMin(pl.end) - toMin(pl.start)), planId: pl.id });
}
function catCard(c, g) {
  const lab = c.kind === 'hobby' ? esc(c.cat).toUpperCase() : c.kind === 'task' ? 'TAREA' : 'DESCANSO';
  const open = (c.more || c.item) && ui.catMenu === c.key;
  const swap = (c.more || c.item) ? `<button type="button" class="cc-swap" data-act="cat-menu" data-id="${esc(c.key)}" aria-expanded="${open}" aria-label="Ver todas las opciones de ${esc(c.cat)}" title="Ver todas las opciones">${open ? '▴' : '↻'}</button>` : '';
  const menu = open ? `<div class="cc-menu" role="menu">${c.item ? `<button type="button" class="cc-opt cc-other" data-act="item-swap" data-id="${esc(c.ikey)}">🎲 Otra de «${esc(c.item.l.name)}»</button>` : ''}${c.more ? `<button type="button" class="cc-opt cc-other" data-act="cat-swap" data-id="${esc(c.key)}">↻ Otra distinta</button>` : ''}${(c.all || []).map((o, i) => `<button type="button" class="cc-opt${o.ref === c.ref ? ' on' : ''}" role="menuitem" data-act="cat-sel" data-id="${esc(c.key)}" data-i="${i}"><span>${esc(o.title)}</span><small>${o.min} min</small></button>`).join('')}</div>` : '';
  return `<div class="cat-card k-${c.kind}" style="--cc:${catColor(c.cat)}"><button type="button" class="sugg-opt cc-main" data-act="plan-add" data-kind="${c.kind}" data-ref="${esc(c.ref)}"${c.item ? ` data-item="${esc(c.item.l.id + '|' + c.item.i.id)}"` : ''} data-start="${g.s}" data-min="${c.min}"><small>${lab}</small><b>${esc(c.title)}</b>${c.item ? `<span class="cc-item">☰ ${esc(c.item.i.text)}</span>` : ''}<span>${esc(c.sub)}</span><em>＋</em></button>${swap}${menu}</div>`;
}
function todayTaskCards(list) { // una tarea por categoría; primero la de más prioridad; ↻ para cambiar
  const groups = new Map();
  list.filter(t => !t.done).forEach(t => { const k = byId(data.spaces, t.spaceId) ? String(t.spaceId) : 'general'; (groups.get(k) || groups.set(k, []).get(k)).push(t); });
  const cards = [...groups.entries()].map(([k, l]) => { l.sort((a, b) => PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)] || (a.date || '9999').localeCompare(b.date || '9999')); const key = 'tt|' + k, t = l[(ui.shuffle[key] || 0) % l.length], sp = byId(data.spaces, k); return { t, sp, key, n: l.length }; });
  cards.sort((a, b) => PRIO_RANK[prioOf(a.t)] - PRIO_RANK[prioOf(b.t)]);
  return cards.map(({ t, sp, key, n }) => `<div class="cat-card k-task" style="--cc:${spaceColor(sp)}"><button type="button" class="sugg-opt cc-main" data-act="task-plan" data-id="${esc(t.id)}"><small>${esc((sp ? sp.name : generalName()).toUpperCase())}</small><b>${esc(t.name)}</b><span>${prioOf(t)}${minOf(t) ? ' · ' + dur(minOf(t)) : ''}${t.date ? ' · ' + fmtDate(t.date) : ''}</span><em>▦</em></button><label class="cc-done" title="Marcar como hecha"><input type="checkbox" data-task="${esc(t.id)}" aria-label="Hecha"></label>${n > 1 ? `<button type="button" class="cc-swap" data-act="cat-swap" data-id="${esc(key)}" aria-label="Otra tarea de ${esc(sp ? sp.name : generalName())}" title="Otra tarea">↻</button>` : ''}</div>${same(ui.taskPlan, t.id) ? `<div class="cc-form">${taskPlanForm(t)}</div>` : ''}`).join('');
}
function catPicker() {
  const cats = orderedCats();
  if (cats.length < 2) return '';
  const hid = data.settings.hideCats || [];
  return `<div class="cat-pick"><button type="button" class="text-button" data-act="cat-pick">${ui.catOpen ? '▾' : '▸'} Elegir categorías${hid.length ? ` (${hid.length} oculta${hid.length > 1 ? 's' : ''})` : ''}</button>
    ${ui.catOpen ? `<p class="tiny">Máximo ${MAX_CARDS} a la vez.</p><div class="chips">${cats.map(c => `<label class="chip${hid.includes(c) ? '' : ' active'}"><input type="checkbox" data-cat="${esc(c)}" ${hid.includes(c) ? '' : 'checked'} hidden>${esc(c)}</label>`).join('')}</div>` : ''}</div>`;
}
function gapHtml(g) {
  return `<div class="sugg" data-fs="${g.fs}"><div class="sugg-head"><b>${fmtMin(g.s)}–${fmtMin(g.e)}</b><span>${dur(g.len)} libres.</span></div>
    <div class="cat-grid">${g.cards.main.map(c => catCard(c, g)).join('')}</div>
    </div>`;
}

/* ---------- Tickets: foto guardada en este dispositivo (IndexedDB) + lectura del importe (OCR) ---------- */
let pendingTicket = null; // { blob, url }
const tkDB = () => new Promise((res, rej) => { const q = indexedDB.open('planetme-tickets', 1); q.onupgradeneeded = () => q.result.createObjectStore('img'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
const tkPut = (id, blob) => tkDB().then(db => new Promise((res, rej) => { const t = db.transaction('img', 'readwrite'); t.objectStore('img').put(blob, String(id)); t.oncomplete = res; t.onerror = () => rej(t.error); }));
const tkGet = id => tkDB().then(db => new Promise(res => { const q = db.transaction('img').objectStore('img').get(String(id)); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); })).catch(() => null);
const tkDel = id => tkDB().then(db => { db.transaction('img', 'readwrite').objectStore('img').delete(String(id)); }).catch(() => {});
const tkCloud = () => window.LifeSync && window.LifeSync.state && window.LifeSync.state.user ? window.LifeSync : null;
const blobToUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const urlToBlob = u => fetch(u).then(r => r.blob());
let tkBusy = false;
async function tkSyncUp() { // sube a la nube los tickets guardados en este dispositivo que aún no están
  const L = tkCloud(); if (!L || tkBusy || !data.settings.tkCloud) return; tkBusy = true;
  try { for (const x of data.expenses.filter(e => e.ticket && !e.tkCloud)) { const b = await tkGet(x.id); if (!b) continue; if (await L.putTicket(x.id, await blobToUrl(b))) { x.tkCloud = true; save(); } } } finally { tkBusy = false; }
}
window.addEventListener('lifesync', () => { setTimeout(tkSyncUp, 600); });
function tkShrink(file, max = 1100) { // reduce la foto para que ocupe poco (≈150–300 KB)
  return new Promise((res, rej) => { const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/jpeg', .72); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); }; img.src = u; });
}
function parseTicket(text) { // importe total, fecha y comercio a partir del texto leído
  const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean), amt = l => { const m = [...l.matchAll(/(\d{1,5}(?:[.,]\s?\d{2}))(?!\d)/g)].map(x => parseFloat(x[1].replace(/\s/g, '').replace(',', '.'))).filter(n => n > 0); return m; };
  let total = 0;
  lines.forEach((l, i) => { if (/total|a pagar|importe|suma/i.test(l) && !/subtotal|base|iva|cambio|entregado/i.test(l)) { const v = amt(l).length ? amt(l) : amt(lines[i + 1] || ''); if (v.length) total = Math.max(total, ...v); } });
  if (!total) { const all = lines.flatMap(amt); if (all.length) total = Math.max(...all); }
  let date = ''; const dm = text.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
  if (dm) { let y = +dm[3]; if (y < 100) y += 2000; const mo = +dm[2], d = +dm[1]; if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100) date = `${y}-${pad(mo)}-${pad(d)}`; }
  const shop = (lines.find(l => /[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/.test(l) && !/ticket|factura|cif|nif|tel|fecha|www/i.test(l)) || '').replace(/[^\p{L}\p{N} &'.-]/gu, '').trim().slice(0, 40);
  return { total, date, shop };
}
let tkOcr = null;
function tkLoadOcr() {
  if (tkOcr) return tkOcr;
  tkOcr = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'lib/tesseract/tesseract.min.js'; sc.onload = () => res(window.Tesseract); sc.onerror = () => { tkOcr = null; rej(new Error('lib')); }; document.head.appendChild(sc); });
  return tkOcr;
}
async function tkRead(blob) {
  const T = await tkLoadOcr(), w = await T.createWorker('spa', 1, { workerPath: 'lib/tesseract/worker.min.js', corePath: 'lib/tesseract/', langPath: 'lib/tesseract/', gzip: true, workerBlobURL: false });
  try { const r = await w.recognize(blob); return parseTicket(r.data.text || ''); } finally { await w.terminate(); }
}
async function tkPdf(file) { // primera página como imagen + texto del PDF (si es digital)
  const url = n => new URL('lib/pdfjs/' + n, document.baseURI).href, P = await import(url('pdf.min.mjs'));
  P.GlobalWorkerOptions.workerSrc = url('pdf.worker.min.mjs');
  const doc = await P.getDocument({ data: await file.arrayBuffer() }).promise;
  let text = ''; for (let i = 1; i <= Math.min(3, doc.numPages); i++) { const tc = await (await doc.getPage(i)).getTextContent(); text += tc.items.map(t => t.str + (t.hasEOL ? '\n' : ' ')).join('') + '\n'; }
  const pg = await doc.getPage(1), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(3, 1400 / Math.max(v0.width, v0.height)) });
  const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await pg.render({ canvasContext: g, viewport: v }).promise;
  const blob = await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/jpeg', .72));
  return { blob, text, pages: doc.numPages };
}
async function tkPicked(file) {
  const st = $('#tk-status'), pv = $('#tk-prev'); if (!file || !st) return;
  st.textContent = 'Preparando foto…';
  try {
    let blob, txt = null, isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (isPdf) { const r = await tkPdf(file); blob = r.blob; txt = r.text; } else blob = await tkShrink(file);
    if (pendingTicket) URL.revokeObjectURL(pendingTicket.url);
    pendingTicket = { blob, url: URL.createObjectURL(blob) };
    pv.innerHTML = `<img src="${pendingTicket.url}" alt="Ticket"><label class="check"><input type="checkbox" id="tk-keep" checked> Guardar el ticket</label>`;
    st.textContent = 'Leyendo el importe…';
    let r = txt && txt.trim() ? parseTicket(txt) : { total: 0 }; if (!r.total) r = await tkRead(blob);
    const f = $('#exp-form'); if (!f) return;
    if (r.total && !f.amount.value) f.amount.value = String(r.total).replace('.', ',');
    if (r.date && r.date <= today()) f.date.value = r.date;
    if (r.shop && !f.note.value) f.note.value = r.shop;
    st.textContent = r.total ? 'Revisa los datos antes de apuntar.' : 'No pude leer el importe: escríbelo tú.';
  } catch (e) { st.textContent = pendingTicket ? 'No pude leer el ticket: escribe el importe.' : 'No se pudo usar esa foto.'; }
}
async function tkView(id) {
  let blob = await tkGet(id); const L = tkCloud(), ov = document.createElement('div'); ov.id = 'ticket-view';
  if (!blob && L) { const u = await L.getTicket(id); if (u) { blob = await urlToBlob(u); tkPut(id, blob).catch(() => {}); } }
  if (!blob) { ov.innerHTML = '<div class="tk-in"><p>No encuentro la foto de este ticket en este dispositivo. Entra con tu cuenta (con internet) para descargarla de la nube.</p><div class="tk-acts"><button class="primary small" data-tk="close">Cerrar</button></div></div>'; }
  else { const u = URL.createObjectURL(blob); ov.dataset.url = u; ov.innerHTML = `<div class="tk-in"><img src="${u}" alt="Ticket"><div class="tk-acts"><a class="text-button" href="${u}" download="ticket.jpg">Descargar</a><button type="button" class="text-button" data-tk="del">Quitar foto</button><button class="primary small" data-tk="close">Cerrar</button></div></div>`; }
  ov.addEventListener('click', e => { const k = e.target.closest('[data-tk]'); if (!k && e.target !== ov) return; if (k && k.dataset.tk === 'del') { if (!confirm('¿Quitar la foto de este ticket?')) return; tkDel(id); if (tkCloud()) tkCloud().delTicket(id); const x = byId(data.expenses, id); if (x) { delete x.ticket; delete x.tkCloud; } save(); render(); } if (ov.dataset.url) URL.revokeObjectURL(ov.dataset.url); ov.remove(); });
  document.body.appendChild(ov);
}
