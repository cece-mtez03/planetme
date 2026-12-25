/* Pagos fijos (suscripciones, alquiler, nómina…), comparación con el mes anterior y exportación a CSV */
const fixList = () => Array.isArray(data.settings.fixed) ? data.settings.fixed : (data.settings.fixed = []);
const nextYm = ym => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const fixDay = (ym, d) => String(Math.min(+d || 1, new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate())).padStart(2, '0');
function applyFixed() { // apunta cada mes el pago fijo que toca; el id es fijo, así que nunca se duplica
  if (!data.settings.fixed) return; let ch = false; const nowYm = today().slice(0, 7);
  fixList().forEach(s => {
    if (s.off || !s.start) return; let ym = s.start.slice(0, 7), n = 0;
    while (ym <= nowYm && n++ < 240) {
      const id = 'fx-' + s.id + '-' + ym;
      if (!(s.skip || []).includes(ym) && !data.expenses.some(x => same(x.id, id))) {
        const x = { id, date: ym + '-' + fixDay(ym, s.day), amount: s.amount, cat: s.inc ? 'Ingresos' : s.cat, note: s.note, fix: s.id }; if (s.inc) x.inc = true; data.expenses.push(x); ch = true;
      }
      ym = nextYm(ym);
    }
  });
  if (ch) save();
}
const fixEditing = () => ui.editFix ? fixList().find(s => same(s.id, ui.editFix)) : null;
function fixFormHtml(s) {
  return `<form data-form="fixed-form"${s ? ` data-id="${esc(s.id)}"` : ''} class="exp-form"><input class="field" name="note" placeholder="Qué es (Netflix, alquiler, nómina…)" required aria-label="Concepto" value="${s ? esc(s.note || '') : ''}"><input class="field exp-amt" name="amount" type="text" inputmode="decimal" placeholder="0,00 €" required aria-label="Importe al mes en euros" value="${s ? String(s.amount).replace('.', ',') : ''}">${catSelect(s && !s.inc ? s.cat : '')}<label class="fld"><span>Primer cargo</span><input class="field" name="start" type="date" value="${s ? esc(s.start) : today()}" required aria-label="Día del primer cargo"></label><label class="fld inline"><input type="checkbox" name="inc"${s && s.inc ? ' checked' : ''}> <span>Es un ingreso fijo</span></label><button class="primary small">${s ? 'Guardar cambios' : '＋ Guardar pago fijo'}</button></form>`;
}
function fixedCard() {
  const l = fixList(), out = l.filter(s => !s.off && !s.inc).reduce((a, s) => a + s.amount, 0), inc = l.filter(s => !s.off && s.inc).reduce((a, s) => a + s.amount, 0);
  const rows = l.map(s => `<div class="exp-row mv-row fix-row${s.off ? ' planned' : ''}${s.inc ? ' inc' : ''}" style="--bc:${s.inc ? '#8fd0a0' : expColor(s.cat)}"><i class="mv-dot"></i><span class="exp-note mv-main"><b>${esc(s.note)}</b><small>${s.inc ? '<span>Ingreso</span>' : esc(s.cat)}<span> · el día </span>${+s.start.slice(8, 10)}<span> de cada mes</span>${s.off ? '<span> · en pausa</span>' : ''}</small></span><b class="exp-amt mv-amt">${s.inc ? '+' : '−'}${eur(s.amount)}</b><span class="mv-act"><button class="icon-btn" data-act="fix-toggle" data-id="${esc(s.id)}" aria-label="${s.off ? 'Reanudar' : 'Pausar'}" title="${s.off ? 'Reanudar' : 'Pausar'}">${s.off ? '▶' : '⏸'}</button><button class="icon-btn" data-act="fix-edit" data-id="${esc(s.id)}" aria-label="Editar pago fijo" title="Editar">✎</button><button class="icon-btn" data-act="fix-del" data-id="${esc(s.id)}" aria-label="Borrar pago fijo" title="Borrar">×</button></span></div>`).join('');
  return `<section class="panel fix-card" id="fix-card"><div class="section-head"><div><h2>Pagos fijos</h2><p class="muted tiny">${l.length ? `<span>Cada mes salen</span> ${eur(out)}${inc ? ` <span>y entran</span> ${eur(inc)}` : ''}` : '<span>Suscripciones, alquiler, nómina… se apuntan solos cada mes.</span>'}</p></div><button type="button" class="text-button" data-act="fix-new">＋ Pago fijo</button></div>${rows ? `<div class="exp-list">${rows}</div>` : ''}</section>`;
}
function cmpDelta(cur, prev) { // flecha pequeña con la diferencia respecto al mes anterior
  const d = Math.round((cur - prev) * 100) / 100; if (!d) return '';
  return `<em class="dl ${d > 0 ? 'up' : 'down'}" title="Respecto al mes anterior">${d > 0 ? '▲' : '▼'} ${eur(Math.abs(d))}</em>`;
}
function cmpLine(total, prevTotal, prevName) {
  if (!prevTotal) return ''; const d = Math.round((total - prevTotal) * 100) / 100;
  return `<p class="cmp-line"><span>Gastos del mes:</span> <b>${eur(total)}</b> · ${d === 0 ? '<span>igual que en</span>' : `<b class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${eur(Math.abs(d))}</b> ${d > 0 ? '<span>más que en</span>' : '<span>menos que en</span>'}`} ${esc(prevName)}</p>`;
}
const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
function csvBuild() {
  const rows = [];
  data.expenses.forEach(x => rows.push([x.date, x.inc ? 'Ingreso' : 'Gasto', x.inc ? 'Ingresos' : (x.cat || 'Otros'), x.note || '', x.inc ? x.amount : -x.amount]));
  data.plan.forEach(p => { if (p.cost > 0) rows.push([p.date, 'Gasto', p.cat || 'Otros', p.text || '', -p.cost]); });
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  return '\ufeff' + [['Fecha', 'Tipo', 'Categoría', 'Concepto', 'Importe (€)'], ...rows.map(r => [...r.slice(0, 4), String(r[4]).replace('.', ',')])].map(r => r.map(csvCell).join(';')).join('\r\n');
}
Object.assign(actions, {
  'fix-new': () => { ui.editFix = null; ui.addOpen = 'fixed'; render(); const p = $('#add-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  'fix-edit': id => { ui.editFix = id; ui.addOpen = 'fixed'; render(); const p = $('#add-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  'fix-toggle': id => { const s = fixList().find(x => same(x.id, id)); if (s) { s.off = !s.off; if (!s.off) applyFixed(); save(); render(); } },
  'fix-del': id => { data.settings.fixed = fixList().filter(s => !same(s.id, id)); const ts = today(); data.expenses = data.expenses.filter(x => !(same(x.fix, id) && x.date > ts)); save(); render(); },
  'exp-csv': () => {
    const blob = new Blob([csvBuild()], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'planet-me-cuentas.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Archivo descargado ✓');
  },
});
{ const close = actions['add-close']; actions['add-close'] = (id, b) => { ui.editFix = null; close(id, b); }; }
Object.assign(forms, {
  'fixed-form': f => {
    const amount = parseAmount(f.amount.value); if (!amount) { alert('Escribe un importe mayor que 0, por ejemplo 9,99.'); return; }
    const start = f.start.value || today(), inc = !!f.inc.checked, vals = { note: f.note.value.trim(), amount, cat: inc ? 'Ingresos' : f.cat.value, start, day: +start.slice(8, 10), inc };
    if (f.dataset.id) {
      const s = fixList().find(x => same(x.id, f.dataset.id));
      if (s) { Object.assign(s, vals); const ts = today(); data.expenses.forEach(x => { if (same(x.fix, s.id) && x.date > ts) { x.amount = amount; x.note = s.note; x.cat = s.cat; x.date = x.date.slice(0, 8) + fixDay(x.date.slice(0, 7), s.day); } }); }
    } else fixList().push({ id: uid(), ...vals });
    ui.editFix = null; ui.addOpen = null; applyFixed(); save(); render(); toast('Pago fijo guardado ✓');
  },
});
applyFixed();
