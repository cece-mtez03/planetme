'use strict';
/* ---------- Calendario: cálculo de bloques y huecos ---------- */
function dayInfo(ds) {
  const dow = parseYmd(ds).getDay();
  const blocks = [], allDay = [];
  data.routines.forEach(r => {
    const w = routineOn(r, ds);
    if (w) blocks.push({ s: toMin(w.start), e: toMin(w.end), name: r.name, kind: 'routine', id: r.id, color: routineColor(r), moved: w.moved });
  });
  data.habits.forEach(h => { if (habDue(h, ds) && !h.skips[ds]) { const [hs, he] = habTime(h, ds); if (hs && he && toMin(he) > toMin(hs)) blocks.push({ s: toMin(hs), e: toMin(he), name: h.emoji + ' ' + h.name, kind: 'habit', id: h.id, color: h.color }); } });
  data.events.forEach(ev => {
    if (ev.date !== ds) return;
    if (ev.allDay) { allDay.push(ev); return; }
    const s = toMin(ev.time);
    const e = ev.end && toMin(ev.end) > s ? toMin(ev.end) : Math.min(s + 60, 1439);
    blocks.push({ s, e, name: ev.name, kind: 'event', id: ev.id });
  });
  data.plan.forEach(p => {
    if (p.date === ds) blocks.push({ s: toMin(p.start), e: toMin(p.end), name: p.text, kind: 'plan', pkind: p.kind, id: p.id, done: !!p.done });
  });
  blocks.sort((a, b) => a.s - b.s);
  const ws = toMin(data.settings.dayStart), we = toMin(data.settings.dayEnd);
  const free = [];
  let cursor = ws;
  for (const b of blocks) {
    if (b.s - cursor >= MIN_GAP) free.push({ s: cursor, e: Math.min(b.s, we) });
    cursor = Math.max(cursor, b.e);
  }
  if (we - cursor >= MIN_GAP) free.push({ s: cursor, e: we });
  const freeClean = free.filter(f => f.e - f.s >= MIN_GAP);
  const slots = [...blocks.filter(b => b.kind !== 'off'), ...freeClean.map(f => ({ ...f, kind: 'free' }))].sort((a, b) => a.s - b.s || (a.kind === 'free') - (b.kind === 'free'));
  return { slots, blocks, allDay, freeTotal: freeClean.reduce((t, f) => t + f.e - f.s, 0) };
}
const GRID_PX = 0.8, PAINT_STEP = 30; // 48 px por hora
function laneLayout(blocks) { // bloques que se solapan van en carriles lado a lado
  const out = []; let group = [], gEnd = 0;
  const flush = () => { const lanes = []; group.forEach(b => { let i = lanes.findIndex(e => e <= b.s); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = b.e; b.lane = i; }); group.forEach(b => { b.lanes = lanes.length; }); out.push(...group); group = []; };
  blocks.slice().sort((a, b) => a.s - b.s || b.e - a.e).forEach(b => { if (group.length && b.s >= gEnd) flush(); group.push({ ...b }); gEnd = group.length === 1 ? b.e : Math.max(gEnd, b.e); });
  flush(); return out;
}
function gridBlock(x, ds, lo) {
  const top = (x.s - lo * 60) * GRID_PX, h = Math.max(16, (x.e - x.s) * GRID_PX), w = 100 / x.lanes;
  const pp = x.kind === 'plan' ? byId(data.plan, x.id) : null;
  const st = `top:${top}px;height:${h}px;left:calc(${x.lane * w}% + 1px);width:calc(${w}% - 2px)${x.kind === 'routine' || x.kind === 'habit' ? ';--rc:' + x.color : ''}${planColor(pp) ? ';--pc:' + planColor(pp) : ''}`;
  const act = x.kind === 'plan' ? ` data-act="cal-edit" data-id="${esc(x.id)}" role="button" tabindex="0"` : x.kind === 'habit' ? ` data-act="hab-go" role="button" tabindex="0"` : x.kind === 'routine' ? ` data-act="cal-routine" data-id="${esc(x.id)}" data-ds="${ds}" role="button" tabindex="0"` : '';
  const del = x.kind === 'event' ? `<button class="icon-btn" data-act="del-event" data-id="${esc(x.id)}" aria-label="Eliminar plan">×</button>` : '';
  return `<div class="slot gb ${x.kind}${x.done ? ' done-slot' : ''}${act ? ' tap' : ''}" style="${st}"${act} title="${esc(x.name)} · ${fmtMin(x.s)}–${fmtMin(x.e)}"><span>${x.done ? '✓ ' : ''}${esc(x.name)}</span>${act && h >= 34 ? '<i class="gb-pen" aria-hidden="true">✎</i>' : ''}${h >= 34 ? `<small>${fmtMin(x.s)}–${fmtMin(x.e)}</small>` : ''}${del}</div>`;
}
