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
  data.expenses.forEach(x => { if (String(x.date).startsWith(ym)) rows.push({ src: 'manual', id: x.id, date: x.date, amount: x.amount, cat: x.cat || 'Otros', note: x.note || '' }); });
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}
function expRow(r) {
  if (same(ui.editExp, r.id)) return `<form class="exp-edit" data-form="exp-edit-form" data-id="${esc(r.id)}" data-src="${r.src}">
    ${r.src === 'manual' ? `<input class="field" name="note" value="${esc(r.note)}" placeholder="En qué" aria-label="Concepto"><input class="field" name="date" type="date" value="${esc(r.date)}" required aria-label="Día">` : `<b class="exp-note">${esc(r.note)}</b>`}
    ${catSelect(r.cat)}<input class="field exp-amt" name="amount" type="text" inputmode="decimal" value="${String(r.amount).replace('.', ',')}" required aria-label="Importe en euros">
    <button class="primary small">Guardar</button><button type="button" class="text-button" data-act="exp-cancel">Cancelar</button></form>`;
  const sp = isSpent(r);
  return `<div class="exp-row${sp ? '' : ' planned'}"><time>${esc(fmtDate(r.date))}</time><span class="exp-note">${esc(r.note || r.cat)}${r.src === 'plan' ? ' <small class="muted">· de tu agenda</small>' : ''}${sp ? '' : ' <small class="muted">· previsto</small>'}</span><span class="chip exp-cat" style="--bc:${expColor(r.cat)}">${esc(r.cat)}</span><b class="exp-amt">${eur(r.amount)}</b>
    <button class="icon-btn" data-act="edit-exp" data-id="${esc(r.id)}" aria-label="Editar gasto">✎</button><button class="icon-btn" data-act="${r.src === 'manual' ? 'del-exp' : 'exp-clear-plan'}" data-id="${esc(r.id)}" aria-label="${r.src === 'manual' ? 'Borrar gasto' : 'Quitar el gasto de este plan'}">×</button></div>`;
}
function expensesPanel() {
  const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() + Math.min(0, ui.expMonth || 0));
  const ym = ymd(m).slice(0, 7), rows = expRows(ym);
  const spent = rows.filter(isSpent).reduce((a, r) => a + r.amount, 0), planned = rows.filter(r => !isSpent(r)).reduce((a, r) => a + r.amount, 0);
  const by = {}; rows.forEach(r => { by[r.cat] = (by[r.cat] || 0) + r.amount; });
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]), mx = cats.length ? cats[0][1] : 1;
  const title = m.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return `<section class="panel exp-panel" id="exp-panel"><div class="section-head"><div><h2>Gastos</h2><p class="muted tiny">${esc(title)}</p></div>
      <div class="week-nav"><button class="icon-btn" data-act="exp-prev" aria-label="Mes anterior">‹</button><button class="text-button" data-act="exp-now">Este mes</button><button class="icon-btn" data-act="exp-next" aria-label="Mes siguiente"${(ui.expMonth || 0) >= 0 ? ' disabled' : ''}>›</button></div></div>
    <div class="recap-grid exp-totals"><div class="stat"><b>${eur(spent)}</b><span>gastado</span></div>${planned ? `<div class="stat"><b>${eur(planned)}</b><span>previsto</span></div>` : ''}</div>
    ${cats.length ? `<div class="exp-bars">${cats.map(([c, v]) => `<div class="exp-bar"><span>${esc(c)}</span><i style="--w:${Math.max(4, Math.round(v / mx * 100))}%;--bc:${expColor(c)}"></i><b>${eur(v)}</b></div>`).join('')}</div>` : ''}
    <form id="exp-form" class="exp-form"><input class="field" name="note" placeholder="En qué (café, taxi…)" aria-label="Concepto"><input class="field exp-amt" name="amount" type="text" inputmode="decimal" placeholder="0,00 €" required aria-label="Importe en euros">${catSelect('')}<input class="field" name="date" type="date" value="${today()}" required aria-label="Día"><button class="primary small">＋ Apuntar gasto</button></form>
    <div class="exp-list">${rows.map(expRow).join('') || '<p class="empty">Todavía no has apuntado nada este mes. Apunta un gasto aquí, con ＋, o añade un precio a un plan de tu agenda.</p>'}</div>
    <p class="muted tiny">Las categorías se gestionan en Ajustes → Categorías.</p></section>`;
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
