'use strict';
/* ---------- Arrastrar planes en Mi día ---------- */
(function dragPlans() {
  let d = null;
  const clear = () => $$('.tl.drop-up,.tl.drop-down').forEach(n => n.classList.remove('drop-up', 'drop-down'));
  app.addEventListener('pointerdown', e => {
    const g = e.target.closest('.tl-grip'); if (!g) return;
    const li = g.closest('li.tl'); if (!li) return;
    e.preventDefault();
    d = { li, g, y0: e.clientY, id: li.dataset.id, s: +li.dataset.s, e: +li.dataset.e, id_p: e.pointerId, target: null, up: false, moved: false };
    try { g.setPointerCapture(e.pointerId); } catch {}
  });
  app.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id_p) return;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dy) < 6) return;
    if (!d.moved) { d.moved = true; d.li.classList.add('dragging'); d.li.style.pointerEvents = 'none'; }
    d.li.style.transform = `translateY(${dy}px)`;
    clear(); d.target = null;
    const el = document.elementFromPoint(e.clientX, e.clientY), t = el && el.closest && el.closest('li.tl[data-s]');
    if (t && t !== d.li) {
      const r = t.getBoundingClientRect(); d.up = e.clientY < r.top + r.height / 2;
      d.target = t; t.classList.add(d.up ? 'drop-up' : 'drop-down');
    }
  });
  const finish = e => {
    if (!d || e.pointerId !== d.id_p) return;
    const cur = d; d = null; clear();
    cur.li.style.transform = ''; cur.li.style.pointerEvents = ''; cur.li.classList.remove('dragging');
    try { cur.g.releasePointerCapture(e.pointerId); } catch {}
    if (!cur.moved || e.type === 'pointercancel' || !cur.target) return;
    const pl = byId(data.plan, cur.id); if (!pl) return;
    const T = cur.target, ts = +T.dataset.s, te = +T.dataset.e, len = cur.e - cur.s, free = T.dataset.k === 'free';
    let st = cur.up ? (free ? ts : ts - len) : (free ? te - len : te);
    st = Math.round(st / 5) * 5;
    const bad = planConflict(pl.date, pl.id, st, st + len);
    if (bad) { toast(bad); return; }
    pl.start = fmtMin(st); pl.end = fmtMin(st + len);
    save(); render();
  };
  app.addEventListener('pointerup', finish);
  app.addEventListener('pointercancel', finish);
})();

/* ---------- Arrastrar para ordenar bloques (categorías, espacios) ---------- */
(function dragBlocks() {
  let d = null;
  const clear = () => $$('.ro-before,.ro-after').forEach(n => n.classList.remove('ro-before', 'ro-after'));
  const apply = reorderApply;
  app.addEventListener('pointerdown', e => {
    const g = e.target.closest('[data-ro-grip]'); if (!g) return;
    const item = g.closest('[data-ro-item]'), box = item && item.closest('[data-ro]'); if (!box) return;
    e.preventDefault();
    d = { g, item, box, y0: e.clientY, x0: e.clientX, pid: e.pointerId, target: null, before: true, moved: false };
    try { g.setPointerCapture(e.pointerId); } catch {}
  });
  app.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.pid) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) { d.moved = true; d.item.classList.add('ro-dragging'); d.item.style.pointerEvents = 'none'; }
    d.item.style.transform = `translate(${dx}px,${dy}px)`;
    clear(); d.target = null;
    const el = document.elementFromPoint(e.clientX, e.clientY), t = el && el.closest && el.closest('[data-ro-item]');
    if (t && t !== d.item && t.closest('[data-ro]') === d.box) {
      const r = t.getBoundingClientRect(), cx = r.left + r.width / 2;
      d.before = Math.abs(e.clientX - cx) > r.width * .25 ? e.clientX < cx : e.clientY < r.top + r.height / 2;
      d.target = t; t.classList.add(d.before ? 'ro-before' : 'ro-after');
    }
  });
  const finish = e => {
    if (!d || e.pointerId !== d.pid) return;
    const c = d; d = null; clear();
    c.item.style.transform = ''; c.item.style.pointerEvents = ''; c.item.classList.remove('ro-dragging');
    try { c.g.releasePointerCapture(e.pointerId); } catch {}
    if (!c.moved || e.type === 'pointercancel' || !c.target) return;
    const ids = [...c.box.querySelectorAll('[data-ro-item]')].map(n => n.dataset.roItem).filter(x => x !== c.item.dataset.roItem);
    const i = ids.indexOf(c.target.dataset.roItem);
    ids.splice(c.before ? i : i + 1, 0, c.item.dataset.roItem);
    (apply[c.box.dataset.ro] || (() => {}))(ids);
    save(); render();
  };
  app.addEventListener('pointerup', finish);
  app.addEventListener('pointercancel', finish);
})();

app.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.slot.tap')) { e.preventDefault(); e.target.click(); }
});
