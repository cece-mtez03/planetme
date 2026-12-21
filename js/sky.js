'use strict';
/* ---------- Pequeñas celebraciones ---------- */
const CHEERS = {
  task: ['¡Hecho! Una cosa menos en tu lista ✓', '¡Bien! Cada pequeño avance cuenta ✓', 'Esto ya está. Respira un poco ✓', 'Un pasito más ✓', 'Tachada. ¡Qué gusto! ✓', 'Una menos. La siguiente puede esperar ✓', 'Hecho es mejor que perfecto ✓', '¡Listo! Ya puedes olvidarte de esto ✓', 'Una preocupación menos por hoy ✓', '¡Objetivo cumplido! ✓'],
  hobby: ['Un ratito dedicado a lo que te gusta ✧', 'Eso también forma parte de tus planes ✧', 'Tiempo para ti: siempre bien invertido ✧', 'Esto es lo que da sentido al día ✧', 'Los pequeños placeres también llenan los días ✧', 'Disfrútalo: es parte del plan ✧', 'Qué bien sienta hacer algo porque sí ✧', 'Lo que te gusta también merece un hueco ✧', 'Un ratito solo para disfrutar ✧', 'Qué bien sienta, ¿verdad? ✧'],
  rest: ['Descansar también forma parte del plan ☾', 'Parar también es avanzar ☾', 'Tu mente necesitaba este respiro ☾', 'Un descanso más que merecido ☾', 'Sin culpa. No tienes que estar siempre haciendo algo ☾', 'Recarga energía, lo demás puede esperar ☾', 'Un momento de calma para ti ☾', 'Cuidarte también es dedicarte tiempo ☾', 'No todo lo importante se puede tachar de una lista ☾', 'A veces, el mejor plan es no tener ninguno ☾']
};
const STREAK_CHEERS = n => [`${n} días seguidos dedicándote tiempo ✦`, `Tu racha ya va por ${n} días. ¡Qué bien! ✦`, `${n} días creando pequeños hábitos. ¡Sigue a tu ritmo! ✦`];
function burst(r) {
  if (!r || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, cols = ['#e8b64a', '#c58ad8', '#7fb6e6', '#f3c969'];
  for (let i = 0; i < 12; i++) {
    const el = document.createElement('span'), a = (i / 12) * Math.PI * 2 + Math.random() * .5, d = 34 + Math.random() * 34;
    el.className = 'spark'; el.textContent = '✦'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `left:${cx}px;top:${cy}px;color:${cols[i % 4]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 900);
  }
}
const STAMPS = ['¡Hecho!', '¡Bien!', '¡Genial!', '¡Lo logré!'];
function stamp(text) {
  const el = document.createElement('div'); el.className = 'stamp'; el.setAttribute('aria-hidden', 'true'); el.textContent = text || STAMPS[Math.floor(Math.random() * STAMPS.length)];
  document.body.appendChild(el); setTimeout(() => el.remove(), 1600);
}
function cheer(kind, rect, newStar) {
  burst(rect); stamp();
  if (!newStar) {
    const sk = streak(), l = sk >= 3 && Math.random() < .3 ? STREAK_CHEERS(sk) : (CHEERS[kind] || CHEERS.task);
    toast(l[Math.floor(Math.random() * l.length)]);
  }
}

/* ---------- Mi cielo: estrellas, niveles y planetas ---------- */
const STARS_PER_LEVEL = 15;
const LEVELS = ['Soñadora', 'Exploradora', 'Navegante', 'Astrónoma', 'Cartógrafa del cielo', 'Guardiana de estrellas', 'Viajera cósmica', 'Maestra de constelaciones', 'Leyenda del cielo'];
const PLANETS = [['Luna', '#f1eee4', '#b4ad9b'], ['Mercurio', '#d8cdbd', '#8c7e6c'], ['Venus', '#f8dcae', '#cf9455'], ['Marte', '#eba384', '#a84b33'], ['Júpiter', '#efcfa6', '#b0764a'], ['Saturno', '#f4e0a4', '#c49a45'], ['Urano', '#c0e8ea', '#68acb5'], ['Neptuno', '#a2bff5', '#4561c2']];
const STAR_ORDER = ['t', 'h', 'r', 'b', 'u'];
const STAR_KINDS = { u: { name: 'hábitos', color: '#8fd0a0' }, t: { name: 'tarea', color: '#e8b64a' }, h: { name: 'hobby', color: '#c58ad8' }, r: { name: 'descanso', color: '#7fb6e6' }, b: { name: 'equilibrio', color: '#fff3c4' } };
const levelOf = n => 1 + Math.floor(n / STARS_PER_LEVEL);
const weekKey = ds => ymd(mondayOf(parseYmd(ds)));
function purgeDone() { // borra las completadas antiguas, guardando su peso en estrellas aparte
  const days = +data.settings.purgeDays || 0; if (!days) return false;
  const lim = new Date(); lim.setDate(lim.getDate() - days); const cut = ymd(lim);
  const old = data.tasks.filter(t => t.done && t.doneAt && t.doneAt < cut); if (!old.length) return false;
  old.forEach(t => { const k = weekKey(t.doneAt), a = data.taskArchive[k] || (data.taskArchive[k] = { tp: 0, n: 0 }); a.tp += prioOf(t) === 'Alta' ? 2 : 1; a.n++; });
  data.tasks = data.tasks.filter(t => !old.includes(t));
  return true;
}
function weekStats() { // puntos de cada semana: tareas (la prioridad alta vale doble), sesiones de hobby y descansos hechos
  const w = {}, g = k => w[k] || (w[k] = { tp: 0, h: 0, r: 0 });
  data.tasks.forEach(t => { if (t.done && t.doneAt) g(weekKey(t.doneAt)).tp += prioOf(t) === 'Alta' ? 2 : 1; });
  Object.entries(data.taskArchive).forEach(([k, a]) => { g(k).tp += +a.tp || 0; }); // tareas ya limpiadas: siguen contando
  data.log.forEach(l => {
    if (!l.date) return;
    const a = byId(data.activities, l.activityId);
    if (a && a.stack === REST_CAT) { if (!l.planId) g(weekKey(l.date)).r++; } // los de un plan de descanso ya cuentan por el plan
    else g(weekKey(l.date)).h++;
  });
  data.plan.forEach(p => { if (p.kind === 'rest' && p.done && p.date) g(weekKey(p.date)).r++; });
  return w;
}
const starsOfWeek = c => ({ t: Math.floor(c.tp / 3), h: Math.floor(c.h / 5), r: Math.floor(c.r / 3), b: c.tp >= 1 && c.h >= 1 && c.r >= 1 ? 1 : 0 });
/* Hábitos: una estrella cada dos semanas bien hechas (≥ todos sus hábitos cumplidos; solo semanas ya terminadas) */
function habWeekGood(wk) {
  const days = habWeekDays(wk), end = days[6], ap = data.habits.filter(h => h.created <= end);
  const oks = [];
  ap.forEach(h => {
    if (h.mode === 'auto') { const due = days.filter(d => d >= h.created && habDue(h, d)); if (due.length) oks.push(due.filter(d => habState(h, d) === 'done').length / due.length >= .8); }
    else if (+h.target > 0) oks.push(days.filter(d => h.ticks[d]).length >= +h.target);
  });
  return oks.length > 0 && oks.every(Boolean);
}
function habStarWeeks() {
  const out = { stars: {}, good: 0 };
  if (!data.habits.length) return out;
  const first = data.habits.map(h => h.created).sort()[0], cur = weekStartYmd();
  let wk = ymd(mondayOf(parseYmd(first))), n = 0, guard = 0;
  while (wk < cur && guard++ < 520) { if (habWeekGood(wk)) { n++; if (n % 2 === 0) out.stars[wk] = 1; } wk = addToYmd(wk, 7); }
  out.good = n; return out;
}
function updateSky() { // las estrellas ganadas no se pierden aunque luego desmarques algo
  const st = weekStats(), best = data.sky.best;
  for (const k in st) {
    const c = starsOfWeek(st[k]);
    if (!best[k] && !(c.t || c.h || c.r || c.b)) continue;
    const b = best[k] || (best[k] = { t: 0, h: 0, r: 0, b: 0 });
    for (const x in c) b[x] = Math.max(+b[x] || 0, c[x]);
  }
  const hs = habStarWeeks().stars;
  for (const k in hs) { const b = best[k] || (best[k] = { t: 0, h: 0, r: 0, b: 0 }); b.u = Math.max(+b.u || 0, 1); }
}
function skyList() {
  const out = [];
  Object.keys(data.sky.best).sort().forEach(k => { const b = data.sky.best[k]; for (const x of STAR_ORDER) for (let i = 0; i < (+b[x] || 0); i++) out.push({ k, x }); });
  return out;
}
function toast(msg, undo) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('show'); el.classList.toggle('has-undo', !!undo);
  if (undo) { const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-undo'; b.textContent = 'Deshacer'; b.onclick = () => { el.classList.remove('show'); undo(); }; el.appendChild(b); }
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), undo ? 7000 : 4500);
}
function celebrate(b, a) {
  const lb = levelOf(b), la = levelOf(a);
  toast(la > lb ? `🪐 ¡Subes al nivel ${la}!${PLANETS[la - 2] ? ' Nuevo planeta: ' + PLANETS[la - 2][0] : ''}` : '✦ ¡Has ganado una estrella para tu cielo!');
}
function rnd(str) { // hash con buena dispersión (0–1) para colocar las estrellas
  let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function skySvg(stars, base, seen, mini) {
  const W = 400, H = 260, N = STARS_PER_LEVEL;
  const pts = stars.map((s, j) => ({ k: s.k, kind: s.x, x: 28 + j * (W - 56) / (N - 1) + (rnd('x' + (base + j)) - .5) * 24, y: 36 + rnd('y' + (base + j)) * (H - 72), isNew: base + j >= seen }));
  const pos = j => ({ x: 28 + j * (W - 56) / (N - 1) + (rnd('x' + (base + j)) - .5) * 24, y: 36 + rnd('y' + (base + j)) * (H - 72) });
  const ghosts = mini ? [] : Array.from({ length: Math.max(0, N - pts.length) }, (_, i) => pos(pts.length + i));
  const ghostLine = ghosts.length > 1 || (ghosts.length && pts.length) ? `<polyline class="c-line ghost" points="${[...pts.slice(-1), ...ghosts].map(q => q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' ')}"/>` : '';
  const ghostDots = ghosts.map(q => `<circle class="c-ghost" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3"/>`).join('');
  const line = pts.length > 1 ? `<polyline class="c-line" points="${pts.map(q => q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' ')}"/>` : '';
  const dots = pts.map((q, j) => `<circle class="c-star${q.isNew && !mini ? ' new' : ''}" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="${mini ? 3 : 4}" fill="${STAR_KINDS[q.kind].color}" style="--d:${(j % 5) * .5}s;color:${STAR_KINDS[q.kind].color}"><title>Semana del ${fmtDate(q.k)} · estrella de ${STAR_KINDS[q.kind].name}</title></circle>`).join('');
  return `<svg class="${mini ? 'sky-mini' : 'sky-svg'}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Constelación">${ghostLine}${ghostDots}${line}${dots}</svg>`;
}
function weekRecap(wk) { // resumen de una semana (lunes = wk)
  const e = new Date(parseYmd(wk)); e.setDate(e.getDate() + 6); const end = ymd(e);
  const inW = d => d && d >= wk && d <= end;
  const tasks = data.tasks.filter(t => t.done && inW(t.doneAt)).length + ((data.taskArchive[wk] || {}).n || 0);
  const logs = data.log.filter(l => inW(l.date)), rests = data.plan.filter(p => p.kind === 'rest' && p.done && inW(p.date)).length;
  const mins = logs.reduce((t, l) => t + (+l.minutes || 0), 0);
  const cnt = {}; logs.forEach(l => { cnt[l.activityId] = (cnt[l.activityId] || 0) + 1; });
  const topId = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0], top = topId ? byId(data.activities, topId) : null;
  const b = data.sky.best[wk] || {}, stars = STAR_ORDER.reduce((t, x) => t + (+b[x] || 0), 0);
  return { wk, tasks, sessions: logs.length, mins, rests, top, topN: top ? cnt[topId] : 0, b, stars, any: tasks || logs.length || rests };
}
function recapMsg(r) {
  if (!r.any) return 'Semana tranquila. A veces el cielo también descansa; cuando quieras, aquí seguimos.';
  if (r.b.b) return 'Semana equilibrada: trabajaste, disfrutaste y descansaste. Eso es vivir bien.';
  if (r.stars) return '¡Qué semana! Tu cielo tiene luz nueva.';
  return 'Buen avance. Un poco más y aparece tu próxima estrella.';
}
function recapBody(r) {
  const starRow = STAR_ORDER.map(x => +r.b[x] ? `<i style="color:${STAR_KINDS[x].color}">${'★'.repeat(+r.b[x])}</i>` : '').join('');
  return `<div class="recap-grid"><div><strong>${r.tasks}</strong><small>${r.tasks === 1 ? 'tarea hecha' : 'tareas hechas'}</small></div>
      <div><strong>${r.sessions}</strong><small>${r.sessions === 1 ? 'sesión de hobby' : 'sesiones de hobby'}</small></div>
      <div><strong>${r.rests}</strong><small>${r.rests === 1 ? 'descanso' : 'descansos'}</small></div>
      <div><strong>${r.stars}</strong><small>${r.stars === 1 ? 'estrella' : 'estrellas'} ${starRow}</small></div></div>
    <p class="muted">${r.mins ? `Dedicaste ${dur(r.mins)} a tus hobbies${r.top ? `; el que más repetiste fue «${esc(r.top.name)}» (${r.topN} ${r.topN === 1 ? 'vez' : 'veces'})` : ''}. ` : ''}${recapMsg(r)}</p>`;
}
const recapHtml = (r, title) => `<h2>${esc(title)}</h2>` + recapBody(r);
function weeklyPanel() { // resumen de cualquier semana, con flechas
  const off = Math.min(0, ui.recapOff || 0), m = mondayOf(new Date()); m.setDate(m.getDate() + off * 7);
  const wk = ymd(m), p = new Date(m); p.setDate(p.getDate() - 7);
  const r = weekRecap(wk), q = weekRecap(ymd(p)), e = new Date(m); e.setDate(e.getDate() + 6);
  const title = off === 0 ? 'Esta semana' : off === -1 ? 'La semana pasada' : 'Semana del ' + fmtDate(wk);
  const diff = (a, b, one, many) => a === b ? '' : `${a > b ? '+' : '−'}${Math.abs(a - b)} ${Math.abs(a - b) === 1 ? one : many}`;
  const parts = [diff(r.tasks, q.tasks, 'tarea', 'tareas'), diff(r.sessions, q.sessions, 'sesión', 'sesiones'), diff(r.rests, q.rests, 'descanso', 'descansos')].filter(Boolean);
  const cmp = q.any ? `<p class="tiny muted">Frente a la semana anterior: ${parts.length ? parts.join(', ') : 'igual'}.</p>` : '';
  return `<section class="panel recap-card" id="recap-panel"><div class="section-head"><div><h2>Resumen semanal</h2><p class="muted tiny">${esc(title)} · ${esc(fmtDate(wk))} – ${esc(fmtDate(ymd(e)))}</p></div>
    <div class="week-nav"><button class="icon-btn" data-act="recap-prev" aria-label="Semana anterior">‹</button><button class="text-button" data-act="recap-now">Esta</button><button class="icon-btn" data-act="recap-next" aria-label="Semana siguiente"${off === 0 ? ' disabled' : ''}>›</button></div></div>
    ${recapBody(r)}${cmp}</section>`;
}
function recapCard() { // toda la semana en curso, día a día, con enlace al tracker
  const wk = weekStartYmd(), r = weekRecap(wk), ts = today();
  const days = Array.from({ length: 7 }, (_, i) => { const d = addToYmd(wk, i);
    const n = data.tasks.filter(t => t.done && t.doneAt === d).length + data.log.filter(l => l.date === d).length + data.plan.filter(p => p.kind === 'rest' && p.done && p.date === d).length;
    return { d, n, l: ['L', 'M', 'X', 'J', 'V', 'S', 'D'][i] }; });
  const mx = Math.max(1, ...days.map(x => x.n));
  const strip = `<div class="wk-days">${days.map(x => `<div class="wk-day${x.d === ts ? ' today' : ''}${x.d > ts ? ' future' : ''}"><i style="height:${x.n ? 8 + Math.round(x.n / mx * 34) : 4}px"></i><b>${x.n || ''}</b><span>${x.l}</span></div>`).join('')}</div>`;
  return `<section class="panel recap-card week-card"><div class="section-head"><div><h2>Tu semana</h2><p class="muted tiny">${esc(fmtDate(wk))} – ${esc(fmtDate(addToYmd(wk, 6)))}</p></div><button class="text-button" data-act="go" data-id="tracker">Ver tracker →</button></div>
    ${strip}${recapBody(r)}</section>`;
}
function skyHtml() {
  const list = skyList(), total = list.length, level = levelOf(total), seen = data.sky.seen || 0;
  const into = total % STARS_PER_LEVEL, pct = Math.round(into / STARS_PER_LEVEL * 100);
  const cur = weekStats()[weekStartYmd()] || { tp: 0, h: 0, r: 0 };
  const done = Math.floor(total / STARS_PER_LEVEL);
  const chunk = list.slice(done * STARS_PER_LEVEL);
  const minis = Array.from({ length: done }, (_, i) => `<div class="mini-wrap">${skySvg(list.slice(i * STARS_PER_LEVEL, (i + 1) * STARS_PER_LEVEL), i * STARS_PER_LEVEL, seen, true)}<small>Constelación ${i + 1}</small></div>`).join('');
  const planets = PLANETS.slice(0, Math.max(0, level - 1)), next = PLANETS[level - 1];
  const weeks = Object.keys(data.sky.best).sort().reverse().slice(0, 6).map(k => {
    const b = data.sky.best[k], n = STAR_ORDER.reduce((t, x) => t + (+b[x] || 0), 0);
    return `<div class="wk"><span>Semana del ${fmtDate(k)}</span><span class="wk-stars">${STAR_ORDER.map(x => `<i style="color:${STAR_KINDS[x].color}">${'★'.repeat(+b[x] || 0)}</i>`).join('')}</span><small>${n}</small></div>`;
  }).join('');
  const nextTxt = (v, n, noun) => `${v % n} de ${n} ${noun}`;
  const bal = [['tarea', cur.tp >= 1], ['hobby', cur.h >= 1], ['descanso', cur.r >= 1]];
  return `
    <section class="panel sky-hero">
      <div class="sky-top"><div><p class="eyebrow">NIVEL ${level}</p><h2>${esc(LEVELS[Math.min(level - 1, LEVELS.length - 1)])}</h2></div><div class="sky-total"><strong>${total}</strong><small>${total === 1 ? 'estrella' : 'estrellas'}</small></div></div>
      <div class="sky-stage">${skySvg(chunk, done * STARS_PER_LEVEL, seen, false)}${total ? '' : '<p class="sky-empty">✦ Tu cielo está esperando su primera estrella ✦</p>'}</div>
      <div class="bar" role="progressbar" aria-valuenow="${into}" aria-valuemin="0" aria-valuemax="${STARS_PER_LEVEL}"><i style="width:${pct}%"></i></div>
      <p class="muted">${into} de ${STARS_PER_LEVEL} estrellas para el nivel ${level + 1}${next ? ' y desbloquear a ' + next[0] : ''}.</p>
    </section>
    <section class="panel">
      <p class="eyebrow">ESTA SEMANA</p><h2>Tu próxima estrella</h2>
      <div class="trk-row"><div class="trk-top"><b><i style="color:${STAR_KINDS.t.color}">★</i> Tareas</b><small>${nextTxt(cur.tp, 3, 'puntos')} · las de prioridad alta valen doble</small></div><div class="bar"><i style="width:${(cur.tp % 3) / 3 * 100}%"></i></div></div>
      <div class="trk-row"><div class="trk-top"><b><i style="color:${STAR_KINDS.h.color}">★</i> Hobbies</b><small>${nextTxt(cur.h, 5, 'sesiones')}</small></div><div class="bar"><i style="width:${(cur.h % 5) / 5 * 100}%"></i></div></div>
      <div class="trk-row"><div class="trk-top"><b><i style="color:${STAR_KINDS.r.color}">★</i> Descansos</b><small>${nextTxt(cur.r, 3, 'descansos de tu día')}</small></div><div class="bar"><i style="width:${(cur.r % 3) / 3 * 100}%"></i></div></div>
      ${data.habits.length ? `<div class="trk-row"><div class="trk-top"><b><i style="color:${STAR_KINDS.u.color}">★</i> Hábitos</b><small>${nextTxt(habStarWeeks().good, 2, 'semanas bien hechas')}</small></div><div class="bar"><i style="width:${(habStarWeeks().good % 2) / 2 * 100}%"></i></div></div>` : ''}
      <div class="trk-row"><div class="trk-top"><b><i style="color:${STAR_KINDS.b.color}">★</i> Equilibrio</b><small>${bal.map(([n, ok]) => (ok ? '✓ ' : '○ ') + n).join(' · ')}</small></div></div>
      <details class="sugg-more"><summary>¿Cómo se ganan las estrellas?</summary>
        <p class="muted">★ Una por cada 3 puntos de tareas (1 punto por tarea, 2 si es de prioridad alta).<br>★ Una por cada 5 sesiones de hobby.<br>★ Una por cada 2 semanas en las que cumples tus hábitos (al menos el 80 %).<br>★ Una por cada 3 descansos que añadas a tu día y marques como hechos.<br>★ Una extra si en la misma semana haces una tarea, un hobby y un descanso.<br>Las semanas empiezan el lunes. Las estrellas ganadas nunca se pierden.</p></details>
    </section>
    <section class="panel recap-card">${recapHtml(weekRecap(weekStartYmd()), 'Resumen de esta semana')}</section>
    ${(() => { const x = mondayOf(new Date()); x.setDate(x.getDate() - 7); const r = weekRecap(ymd(x)); return r.any ? `<section class="panel recap-card">${recapHtml(r, 'Semana pasada')}</section>` : ''; })()}
    <section class="panel">
      <p class="eyebrow">TUS PLANETAS</p><h2>Planetas desbloqueados</h2>
      <div class="planets">${planets.map(([n, a, b]) => `<div class="planet${n === 'Saturno' ? ' ringed' : ''}" style="--a:${a};--b:${b}"><i></i><span>${n}</span></div>`).join('')}
        ${next ? `<div class="planet locked"><i></i><span>Nivel ${level + 1}</span></div>` : ''}</div>
      ${planets.length ? '' : '<p class="muted">Llega al nivel 2 (15 estrellas) y aparecerá tu primer planeta.</p>'}
    </section>
    ${done ? `<section class="panel"><p class="eyebrow">CONSTELACIONES COMPLETADAS</p><h2>Tu mapa del cielo</h2><div class="minis">${minis}</div></section>` : ''}
    ${weeks ? `<section class="panel"><p class="eyebrow">HISTORIAL</p><h2>Últimas semanas</h2>${weeks}</section>` : ''}`;
}


function weekMatrix() { // semana en curso: una fila por tipo, una columna por día
  const wk = weekStartYmd(), ts = today(), days = habWeekDays(wk);
  const rows = [
    ['Tareas', 'var(--accent)', d => data.tasks.filter(t => t.done && t.doneAt === d).length],
    ['Hobbies', '#9289B5', d => data.log.filter(l => l.date === d).length],
    ['Hábitos', '#A8C8B4', d => data.habits.filter(h => habState(h, d) === 'done').length],
    ['Descansos', '#9BB8D6', d => data.plan.filter(p => p.kind === 'rest' && p.done && p.date === d).length]];
  const head = `<span></span>${days.map((d, i) => `<b class="${d === ts ? 'today' : ''}">${['L', 'M', 'X', 'J', 'V', 'S', 'D'][i]}</b>`).join('')}`;
  const body = rows.map(([n, c, f]) => `<span class="pm-name">${n}</span>${days.map(d => { const v = d > ts ? 0 : f(d); return `<i class="pm-dot${v ? ' on' : ''}${d > ts ? ' fut' : ''}" style="--pc:${c}">${v || ''}</i>`; }).join('')}`).join('');
  return `<section class="panel"><div class="section-head"><div><h2>Tu semana de un vistazo</h2><p class="muted tiny">${esc(fmtDate(wk))} – ${esc(fmtDate(addToYmd(wk, 6)))}</p></div></div><div class="pm-grid">${head}${body}</div></section>`;
}
const PROG_SECS = [['sky', 'Mi cielo y nivel', true], ['week', 'Tu semana de un vistazo', true], ['next', 'Tu próxima estrella', true], ['chart', 'Últimas 8 semanas', true], ['per', 'Tus hobbies en números', false]];
const progTop = k => { const o = data.settings.progTop || {}; return k in o ? !!o[k] : PROG_SECS.find(x => x[0] === k)[2]; };
function renderProgress() {
  const sk = skyHtml().split(/(?=<section)/).filter(x => x.trim()), tr = trackerHtml().split(/(?=<section)/).filter(x => x.trim());
  const pick = (arr, key) => arr.find(x => x.includes(key)) || '';
  const parts = { sky: pick(sk, 'sky-hero'), week: weekMatrix(), next: pick(sk, 'Tu próxima estrella'), chart: pick(tr, 'Últimas 8 semanas'), per: pick(tr, 'Tus hobbies en números') };
  const top = PROG_SECS.filter(([k]) => progTop(k)).map(([k]) => parts[k]).join(''), low = PROG_SECS.filter(([k]) => !progTop(k)).map(([k]) => parts[k]).join('');
  const more = [low, weeklyPanel(), pick(tr, 'stats4'), pick(tr, 'class="panel tracker"'), pick(tr, 'Dónde pones tu tiempo'), pick(tr, 'Tus sesiones'), pick(sk, 'Planetas desbloqueados'), pick(sk, 'Tu mapa del cielo'), pick(sk, 'Últimas semanas')].join('');
  $('#app').innerHTML = headBar('Mi progreso', '', '', 'progress') + top + `<details class="more-stats"${ui.moreOpen ? ' open' : ''}><summary>Más estadísticas y registro</summary>${more}</details>`;
  const total = skyList().length;
  if (data.sky.seen !== total) { data.sky.seen = total; save(); }
}
