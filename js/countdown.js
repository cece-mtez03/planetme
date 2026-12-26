const CD_TYPES = { vacaciones: ['Vacaciones', '#7FB7C9'], cumple: ['Cumpleaños', '#E8C9BB'], boda: ['Boda', '#E8A0A0'], viaje: ['Viaje', '#9289B5'], examen: ['Examen', '#F6C177'], otro: ['Otro', '#B9A6D6'] };
const CD_ART = {
  vacaciones: '<circle class="cd-sun" cx="88" cy="26" r="13" fill="#F6C177"/><path class="cd-rays" d="M88 6v5M88 41v5M68 26h5M103 26h5M74 12l3.5 3.5M98.5 36.5l3.5 3.5M102 12l-3.5 3.5M77.5 36.5L74 40" stroke="#F6C177" stroke-width="3" stroke-linecap="round"/><g class="cd-float"><path d="M12 32L50 16 38 46 30 36z" fill="#fff" stroke="#9289B5" stroke-width="2" stroke-linejoin="round"/><path d="M30 36L50 16" stroke="#9289B5" stroke-width="2"/></g><path d="M0 62q15-9 30 0t30 0t30 0t30 0V90H0z" fill="#7FB7C9"/><path d="M0 73q15-8 30 0t30 0t30 0t30 0V90H0z" fill="#5B9FB5"/>',
  cumple: '<rect x="38" y="54" width="44" height="26" rx="5" fill="#E8C9BB"/><path d="M38 62q5.5 6 11 0t11 0t11 0t11 0V57H38z" fill="#fff"/><rect x="57" y="42" width="6" height="12" rx="2" fill="#9289B5"/><path class="cd-flame" d="M60 31q5 6 0 10q-5-4 0-10z" fill="#F6C177"/><g class="cd-float"><ellipse cx="18" cy="32" rx="9" ry="11" fill="#9289B5"/><path d="M18 43q-3 12 2 22" stroke="#9289B5" fill="none"/></g><g class="cd-float2"><ellipse cx="102" cy="28" rx="9" ry="11" fill="#E8A0A0"/><path d="M102 39q3 12-2 22" stroke="#E8A0A0" fill="none"/></g><circle cx="30" cy="70" r="2.5" fill="#F6C177"/><circle cx="92" cy="66" r="2.5" fill="#7FB7C9"/>',
  boda: '<circle cx="50" cy="52" r="18" fill="none" stroke="#F6C177" stroke-width="5"/><circle cx="72" cy="52" r="18" fill="none" stroke="#E8C9BB" stroke-width="5"/><path d="M61 22l6 7-6 7-6-7z" fill="#fff" stroke="#9289B5" stroke-width="2" stroke-linejoin="round"/><g class="cd-float"><path d="M98 20c-4-6-12 0-6 7l6 6 6-6c6-7-2-13-6-7z" fill="#E8A0A0"/></g><g class="cd-float2"><path d="M20 22c-3-4-9 0-4 5l4 4 4-4c4-5-1-9-4-5z" fill="#9289B5"/></g>',
  viaje: '<path d="M10 80q22-26 40-14" stroke="#9289B5" stroke-width="2" stroke-dasharray="3 5" fill="none"/><rect x="34" y="36" width="52" height="38" rx="7" fill="#9289B5"/><path d="M50 36v-6a4 4 0 014-4h12a4 4 0 014 4v6" fill="none" stroke="#6f6794" stroke-width="4"/><rect x="34" y="52" width="52" height="4" fill="#7b7299"/><rect x="56" y="49" width="8" height="10" rx="2" fill="#F6C177"/><g class="cd-float"><path d="M100 18a9 9 0 00-9 9c0 7 9 16 9 16s9-9 9-16a9 9 0 00-9-9z" fill="#E8A0A0"/><circle cx="100" cy="27" r="3.5" fill="#fff"/></g>',
  examen: '<path d="M16 34q22-9 44 2v40q-22-10-44-2z" fill="#E8C9BB"/><path d="M104 34q-22-9-44 2v40q22-10 44-2z" fill="#F7F3EF" stroke="#9289B5" stroke-width="2"/><path d="M26 46q12-4 26 1M26 56q12-4 26 1" stroke="#fff" stroke-width="2" fill="none"/><g class="cd-float"><path d="M86 10l12 12-32 32-14 2 2-14z" fill="#F6C177"/><path d="M86 10l12 12" stroke="#9289B5" stroke-width="3"/></g><path d="M22 18l2.5 5.5 6 .8-4.4 4.1 1.1 6-5.2-3-5.4 3 1.2-6-4.4-4.1 6-.8z" fill="#F6C177"/>',
  otro: '<path class="cd-float" d="M60 12l8 20 20 8-20 8-8 20-8-20-20-8 20-8z" fill="#F6C177"/><circle class="cd-float2" cx="22" cy="24" r="4" fill="#9289B5"/><circle class="cd-float2" cx="98" cy="62" r="5" fill="#E8C9BB"/><circle cx="26" cy="68" r="3" fill="#7FB7C9"/><circle cx="100" cy="22" r="3" fill="#E8A0A0"/><path d="M92 42l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#fff"/>'
};
const cdList = () => Array.isArray(data.settings.countdowns) ? data.settings.countdowns : (data.settings.countdowns = []);
const cdGuess = n => { const s = norm(n || ''); return /cumple|aniversar/.test(s) ? 'cumple' : /boda|casamiento|compromiso/.test(s) ? 'boda' : /vacaci|playa|verano|descanso/.test(s) ? 'vacaciones' : /viaje|vuelo|avion|tren|escapada/.test(s) ? 'viaje' : /examen|oposici|exam|entrega|test/.test(s) ? 'examen' : 'otro'; };
function cdRef(c) {
  if (!c.ref) return null;
  if (c.ref.k === 'plan') { const p = byId(data.plan, c.ref.id); return p ? { name: p.text || '', date: p.date } : null; }
  if (c.ref.k === 'task') { const t = byId(data.tasks, c.ref.id); return t && t.date ? { name: t.name, date: t.date } : null; }
  if (c.ref.k === 'event') { const e = byId(data.events, c.ref.id); return e ? { name: e.name, date: e.date } : null; }
  return null;
}
function cdInfo(c) {
  const r = cdRef(c), name = c.name || (r && r.name) || '', date = r ? r.date : c.date; if (!date) return null;
  let d = date;
  if (c.type === 'cumple' && d < today()) { const [, m, dd] = d.split('-'); let y = +today().slice(0, 4); let n = `${y}-${m}-${dd}`; if (n < today()) n = `${y + 1}-${m}-${dd}`; d = n; }
  const days = Math.round((parseYmd(d) - parseYmd(today())) / 86400000);
  return { c, name, date: d, days };
}
const cdUpcoming = () => cdList().map(cdInfo).filter(x => x && x.days >= 0).sort((a, b) => a.days - b.days).slice(0, 8);
function cdArt(type) { return `<svg viewBox="0 0 120 90" class="cd-art" aria-hidden="true" focusable="false">${CD_ART[type] || CD_ART.otro}</svg>`; }
function cdCard(x) {
  const [tn, col] = CD_TYPES[x.c.type] || CD_TYPES.otro, n = x.days;
  const big = n === 0 ? '<b class="cd-n cd-today">¡Hoy!</b>' : n === 1 ? '<b class="cd-n cd-today">Mañana</b>' : `<b class="cd-n">${n}</b><span class="cd-u">días</span>`;
  return `<article class="cd-card" style="--cd:${col}">${cdArt(x.c.type)}<div class="cd-txt"><div class="cd-count">${big}</div><h3>${esc(x.name)}</h3><p>${esc(parseYmd(x.date).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))}</p></div></article>`;
}
function cdCarousel() {
  if (data.settings.cdOn === false) return '';
  const l = cdUpcoming(); if (!l.length) return '';
  return `<section class="cd-wrap" aria-label="Cuenta atrás"><div class="cd-row" role="list">${l.map(x => `<div role="listitem" class="cd-li">${cdCard(x)}</div>`).join('')}</div></section>`;
}
function cdForm(c) {
  const now = today(), plans = data.plan.filter(p => p.date >= now && p.text).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 40), tasks = data.tasks.filter(t => !t.done && t.date && t.date >= now).slice(0, 40);
  const sel = c && c.ref ? c.ref.k + ':' + c.ref.id : '';
  return `<form data-form="cd-form"${c ? ` data-id="${esc(c.id)}"` : ''} class="exp-form cd-form" autocomplete="off">
    <label class="fld span2"><span>Usar algo de mi agenda</span><select name="ref"><option value="">No, escribo la fecha yo</option>${plans.map(p => `<option value="plan:${esc(p.id)}"${sel === 'plan:' + p.id ? ' selected' : ''}>${esc(p.text)} · ${fmtDate(p.date)}</option>`).join('')}${tasks.map(t => `<option value="task:${esc(t.id)}"${sel === 'task:' + t.id ? ' selected' : ''}>${esc(t.name)} · ${fmtDate(t.date)}</option>`).join('')}</select></label>
    <input class="field" name="name" placeholder="Nombre (Vacaciones en Lisboa, boda de Ana…)" value="${c ? esc(c.name || '') : ''}" aria-label="Nombre">
    <label class="fld"><span>Fecha</span><input class="field" name="date" type="date" value="${c && !c.ref ? esc(c.date || '') : ''}"></label>
    <label class="fld"><span>Tipo</span><select name="type">${Object.entries(CD_TYPES).map(([k, [n]]) => `<option value="${k}"${c && c.type === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="card-actions"><button class="primary small">${c ? 'Guardar cambios' : '＋ Crear cuenta atrás'}</button>${c ? '<button type="button" class="text-button" data-act="cd-cancel">Cancelar</button>' : ''}</div></form>`;
}
function cdSettings() {
  const l = cdList(), edit = ui.cdEdit && ui.cdEdit !== 'new' ? l.find(c => same(c.id, ui.cdEdit)) : null;
  return `<section class="panel"><h2>Cuenta atrás en Mi día</h2><p class="muted tiny">Muestra los días que faltan para tus fechas importantes. Si no hay ninguna próxima, no aparece.</p>
    <label class="check"><input type="checkbox" ${data.settings.cdOn !== false ? 'checked' : ''} data-act="cd-toggle"> Mostrar la cuenta atrás en Mi día</label></section>
    <section class="panel"><h2>Mis fechas</h2>${l.length ? `<div class="exp-list">${l.map(c => { const x = cdInfo(c); const [tn, col] = CD_TYPES[c.type] || CD_TYPES.otro; return `<div class="exp-row mv-row${x && x.days < 0 ? ' planned' : ''}" style="--bc:${col}"><i class="mv-dot"></i><span class="exp-note mv-main"><b>${esc(x ? x.name : c.name || 'Sin nombre')}</b><small>${tn}${x ? ` · ${esc(fmtDate(x.date))}` : ''}${x && x.days < 0 ? '<span> · pasada</span>' : ''}</small></span><span class="mv-act"><button class="icon-btn" data-act="cd-edit" data-id="${esc(c.id)}" aria-label="Editar" title="Editar">✎</button><button class="icon-btn" data-act="cd-del" data-id="${esc(c.id)}" aria-label="Borrar" title="Borrar">×</button></span></div>`; }).join('')}</div>` : '<p class="empty">Aún no tienes ninguna.</p>'}</section>
    <section class="panel"><h2>${edit ? 'Editar fecha' : 'Nueva cuenta atrás'}</h2>${cdForm(edit)}</section>`;
}
Object.assign(actions, {
  'cd-toggle': () => { data.settings.cdOn = data.settings.cdOn === false; save(); render(); },
  'cd-edit': id => { ui.cdEdit = id; render(); },
  'cd-cancel': () => { ui.cdEdit = null; render(); },
  'cd-del': id => { data.settings.countdowns = cdList().filter(c => !same(c.id, id)); ui.cdEdit = null; save(); render(); },
  'cd-from-plan': id => cdQuick(String(id).startsWith('ev:') ? { k: 'event', id: String(id).slice(3) } : { k: 'plan', id }),
  'cd-from-task': id => cdQuick({ k: 'task', id }),
});
function cdQuick(ref) {
  const x = { id: uid(), name: '', date: '', type: 'otro', ref }, r = cdRef(x); if (!r) return;
  x.type = cdGuess(r.name); cdList().push(x); data.settings.cdOn = true; ui.taskMenu = null; save(); render(); toast('Cuenta atrás creada ⏳ La verás en Mi día');
}
Object.assign(forms, {
  'cd-form': f => {
    const ref = f.ref.value ? { k: f.ref.value.split(':')[0], id: f.ref.value.split(':').slice(1).join(':') } : null, name = f.name.value.trim(), date = f.date.value;
    if (!ref && (!name || !date)) { alert('Escribe un nombre y una fecha, o elige algo de tu agenda.'); return; }
    const vals = { name, date: ref ? '' : date, type: f.type.value, ref };
    if (f.dataset.id) { const c = cdList().find(x => same(x.id, f.dataset.id)); if (c) Object.assign(c, vals); } else cdList().push({ id: uid(), ...vals });
    ui.cdEdit = null; data.settings.cdOn = true; save(); render(); toast('Cuenta atrás guardada ✓');
  }
});
