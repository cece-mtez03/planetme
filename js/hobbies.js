'use strict';
/* ---------- Hobbies ---------- */
// [palabras clave, minutos, energía, categoría, etiquetas, veces por semana]
const HOBBY_DB = [
  [/leer|libro|lectura|capitulo|novela|comic|manga/, 30, 'Baja', 'Desconexión', 'tranquilo, sofá', 4],
  [/\btele\b|television|\btv\b|youtube|tiktok|redes sociales/, 45, 'Baja', 'Descanso', 'sofá, sin preparar', 3],
  [/pelicula|\bpeli\b|cine|documental/, 110, 'Baja', 'Sofá', 'sofá, sin preparar', 1],
  [/serie|netflix|anime/, 45, 'Baja', 'Sofá', 'sofá, sin preparar', 3],
  [/puzzle|rompecabezas|crucigrama|sudoku|murdoku|pasatiempo|sopa de letras/, 30, 'Baja', 'Sofá', 'sin preparar, sofá', 3],
  [/videojuego|consola|switch|playstation|ps5|xbox|gaming|partida/, 60, 'Baja', 'Sofá', 'sofá, entretenido', 2],
  [/juegos? de mesa|parchis|ajedrez|cartas|domino/, 60, 'Media', 'Juegos', 'en compañía', 1],
  [/colorear|dibujar|dibujo|pintar|pintura|acuarela|lettering|caligrafia|manualidad|collage|scrapbook|bullet/, 40, 'Media', 'Creatividad', 'creativo, sentado', 2],
  [/tejer|ganchillo|crochet|bordar|coser|costura|macrame|punto de cruz|calceta/, 45, 'Baja', 'Creatividad', 'creativo, manos', 2],
  [/escribir|diario|journaling|poesia|relato/, 25, 'Baja', 'Creatividad', 'creativo, tranquilo', 3],
  [/fotografia|fotos|\bfoto\b/, 45, 'Media', 'Creatividad', 'creativo, salir', 1],
  [/guitarra|piano|ukelele|cantar|violin|bateria|instrumento|musica/, 30, 'Media', 'Música', 'creativo', 3],
  [/senderismo|excursion|montana|\bruta\b|trekking/, 120, 'Media', 'Naturaleza', 'al aire libre', 1],
  [/correr|running|trotar|ciclismo|bici|nadar|natacion|gimnasio|\bgym\b|entrenar|pesas|crossfit|padel|tenis|futbol|baloncesto|escalada/, 45, 'Alta', 'Movimiento', 'ejercicio', 3],
  [/bailar|baile|zumba/, 30, 'Alta', 'Movimiento', 'ejercicio, música', 2],
  [/yoga|pilates|estiramiento|meditar|meditacion|mindfulness|respiracion/, 20, 'Baja', 'Bienestar', 'relajante', 3],
  [/pasear|paseo|caminar|\bandar\b/, 30, 'Baja', 'Naturaleza', 'al aire libre, tranquilo', 4],
  [/jardin|plantas|huerto|regar/, 30, 'Baja', 'Naturaleza', 'al aire libre', 2],
  [/cocinar|cocina|reposteria|hornear|receta|tarta/, 60, 'Media', 'Cocina', 'en casa', 2],
  [/idioma|ingles|frances|aleman|italiano|duolingo|curso|aprender|estudiar/, 25, 'Media', 'Aprender', 'mente activa', 4],
  [/podcast|audiolibro|escuchar/, 30, 'Baja', 'Desconexión', 'tranquilo', 3],
  [/\bspa\b|masaje|skincare|mascarilla|autocuidado|\bbano\b/, 30, 'Baja', 'Bienestar', 'relajante', 1],
  [/siesta|descansar/, 20, 'Baja', 'Descanso', 'relajante', 2],
  [/amigos|quedar|\bcafe\b|llamar/, 60, 'Media', 'Social', 'en compañía', 1]
];
const hash32 = s => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return Math.abs(h); };
function listPending(a) { // elementos sin hacer de la lista vinculada al hobby (y no puestos ya en la agenda)
  const l = a && a.listId && byId(data.lists, a.listId); if (!l) return [];
  const taken = new Set(data.plan.filter(p => !p.done && p.itemRef).map(p => String(p.itemRef)));
  return l.items.filter(i => !i.done && !taken.has(l.id + '|' + i.id)).map(i => ({ l, i }));
}
function pickItem(a, key) { // uno al azar, estable durante el día; «Otra» salta al siguiente
  const p = listPending(a); if (!p.length) return null;
  return p[(hash32(today() + '|' + key + '|' + a.id) + (ui.shuffle['i|' + key] || 0)) % p.length];
}
function suggestHobby(name) {
  const n = norm(name).trim();
  for (const [re, minutes, energy, stack, tags, goal] of HOBBY_DB) if (re.test(n)) return { known: true, minutes, energy, stack, tags, goal };
  return { known: false, minutes: 30, energy: 'Media', stack: '', tags: '', goal: 2 };
}
function applyHobbyHint(f) {
  const el = $('#hobby-hint'); if (!el) return;
  const name = f.name.value.trim();
  if (name.length < 3) { el.innerHTML = ''; return; }
  const s = suggestHobby(name);
  const stacks = [...new Set(data.activities.map(a => a.stack))];
  const stack = s.stack ? (stacks.find(x => norm(x) === norm(s.stack)) || s.stack) : '';
  if (!f.dataset.tminutes) f.minutes.value = s.minutes;
  if (!f.dataset.tenergy) f.energy.value = s.energy;
  if (stack && !f.dataset.tstack && !ui.newStack) f.stack.value = stack;
  if (!f.dataset.tgoal) f.goal.value = s.goal;
  const d = new Date(), nowM = d.getHours() * 60 + d.getMinutes();
  const gap = dayInfo(today()).slots.find(x => x.kind === 'free' && x.e - Math.max(x.s, nowM) >= s.minutes);
  const fit = gap ? ` Hoy te cabe a las ${fmtMin(Math.ceil(Math.max(gap.s, nowM) / 5) * 5)}.` : '';
  el.innerHTML = `💡 Para «${esc(name)}» te sugiero unos <b>${s.minutes} min</b>, energía ${s.energy.toLowerCase()}${s.goal ? `, ${s.goal} ${s.goal === 1 ? 'vez' : 'veces'} por semana` : ''}.${s.known ? '' : ' No lo conozco aún: es una primera idea, ajústala a tu gusto.'}${fit}`;
}

function bestStreak() {
  const days = [...new Set(data.log.map(l => l.date))].sort();
  let best = 0, run = 0, prev = null;
  for (const d of days) { run = prev && Math.round((parseYmd(d) - parseYmd(prev)) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
const bars = (rows, unit) => { const mx = Math.max(1, ...rows.map(r => r.v)); return rows.map(r => `<div class="hbar"><span class="hb-l">${esc(r.l)}</span><div class="hb-t"><i style="width:${Math.round(r.v / mx * 100)}%"></i></div><b>${r.v}${unit || ''}</b></div>`).join(''); };
function renderTracker() {
  const ws = weekStartYmd(), mon = mondayOf(new Date());
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(x.getDate() + i); return x; });
  const wl = data.log.filter(l => l.date >= ws && l.date <= ymd(days[6]));
  const mins = wl.reduce((t, l) => t + (+l.minutes || 0), 0);
  const st = streak(), best = bestStreak();
  const strip = days.map(d => {
    const ds = ymd(d), n = wl.filter(l => l.date === ds).length;
    return `<div class="wd${n ? ' on' : ''}${ds === today() ? ' today' : ''}"><span>${DAY_SHORT[d.getDay()]}</span><i>${n || ''}</i></div>`;
  }).join('');
  // últimas 8 semanas (minutos)
  const wk = Array.from({ length: 8 }, (_, i) => { const x = new Date(mon); x.setDate(x.getDate() - 7 * (7 - i)); return x; }).map(x => {
    const a = ymd(x), e = new Date(x); e.setDate(e.getDate() + 6);
    const ls = data.log.filter(l => l.date >= a && l.date <= ymd(e));
    return { l: fmtDate(a), v: ls.reduce((t, l) => t + (+l.minutes || 0), 0), n: ls.length };
  });
  const wmax = Math.max(1, ...wk.map(w => w.v));
  const chart = `<div class="wk-chart" role="img" aria-label="Minutos de hobbies por semana">${wk.map((w, i) => `<div class="wk-col${i === 7 ? ' cur' : ''}"><b>${w.v ? dur(w.v) : ''}</b><div class="wk-bar"><i style="height:${Math.round(w.v / wmax * 100)}%"></i></div><small>${esc(w.l)}</small></div>`).join('')}</div>`;
  // últimos 30 días: por categoría y por día de la semana
  const d30 = new Date(); d30.setDate(d30.getDate() - 29); const from = ymd(d30);
  const l30 = data.log.filter(l => l.date >= from && l.date <= today());
  const catMap = {}; l30.forEach(l => { const a = byId(data.activities, l.activityId); const c = a ? a.stack : 'Otros'; catMap[c] = (catMap[c] || 0) + (+l.minutes || 0); });
  const cats = Object.entries(catMap).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v }));
  const dow = [1, 2, 3, 4, 5, 6, 0].map(g => ({ l: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][g], v: l30.filter(l => parseYmd(l.date).getDay() === g).length }));
  const topDay = dow.slice().sort((a, b) => b.v - a.v)[0];
  // por hobby
  const per = data.activities.map(a => ({ a, n: logsOf(a.id).length, m: logsOf(a.id).reduce((t, l) => t + (+l.minutes || 0), 0), w: weekCount(a.id), g: goalOf(a) }))
    .filter(x => x.n || x.g).sort((x, y) => y.n - x.n);
  const rows = per.map(({ a, n, m, w, g }) => `<div class="trk-row"><div class="trk-top"><b>${esc(a.name)}</b><small>${n} ${n === 1 ? 'sesión' : 'sesiones'} · ${dur(m)} en total · última: ${ago(lastDone(a.id))}</small></div>
    ${g ? `<div class="bar" role="progressbar" aria-valuenow="${w}" aria-valuemin="0" aria-valuemax="${g}"><i style="width:${Math.min(100, Math.round(w / g * 100))}%"></i></div><small class="muted">Esta semana ${w} de ${g}</small>` : ''}</div>`).join('');
  const never = data.activities.filter(a => !logsOf(a.id).length && !goalOf(a));
  const recent = [...data.log].sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id)).slice(0, 10).map(l => {
    const a = byId(data.activities, l.activityId);
    return `<div class="item"><span>✓ ${esc(a ? a.name : 'Hobby eliminado')}</span><small>${+l.minutes ? l.minutes + ' min · ' : ''}<input type="date" class="date-edit" data-logdate="${esc(l.id)}" value="${esc(l.date)}" max="${today()}" aria-label="Fecha en la que lo hiciste"></small><button class="icon-btn" data-act="del-log" data-id="${esc(l.id)}" aria-label="Borrar sesión">×</button></div>`;
  }).join('');
  const empty = !data.log.length;
  $('#app').innerHTML = head('Tracker') + `
    <section class="stats stats4">
      <article class="stat"><span class="eyebrow">SESIONES ESTA SEMANA</span><strong>${wl.length}</strong><small>${dur(mins) === '0 min' ? ['Aún nada, y está bien', 'Todavía en blanco', 'Cuando te apetezca'][new Date().getDay() % 3] : dur(mins) + ' en total'}</small></article>
      <article class="stat"><span class="eyebrow">RACHA ACTUAL</span><strong>${st}</strong><small>${st === 1 ? 'día' : 'días'} seguidos</small></article>
      <article class="stat"><span class="eyebrow">MEJOR RACHA</span><strong>${best}</strong><small>${best === 1 ? 'día' : 'días'} seguidos</small></article>
      <article class="stat"><span class="eyebrow">SESIONES EN TOTAL</span><strong>${data.log.length}</strong><small>${new Set(data.log.map(l => l.activityId)).size} hobbies distintos</small></article>
    </section>
    ${weeklyPanel()}
    <section class="panel tracker"><p class="eyebrow">ESTA SEMANA</p><h2>Tus días</h2>
      <p class="muted">Cada 5 sesiones de hobby te dan una estrella. <button class="text-button" data-act="go" data-id="sky">Ver mi cielo ✦ →</button></p>
      <div class="week-strip" aria-label="Días de esta semana con algún hobby">${strip}</div>
      <p class="muted">${wl.length ? `${wl.length} ${wl.length === 1 ? 'sesión' : 'sesiones'} · ${dur(mins)}` : 'Todavía no has registrado nada esta semana.'}</p>
      ${empty ? '<p class="empty small">Pulsa «✓ Hecho hoy» en un hobby, o márcalo como hecho en tu día, y aquí empezarán a salir tus estadísticas.</p>' : ''}
    </section>
    <section class="panel"><p class="eyebrow">EVOLUCIÓN</p><h2>Últimas 8 semanas</h2>${chart}</section>
    ${l30.length ? `<section class="panel"><p class="eyebrow">ÚLTIMOS 30 DÍAS</p><h2>Dónde pones tu tiempo</h2>${bars(cats.map(c => ({ l: c.l, v: c.v })), ' min')}
      <p class="eyebrow sub">POR DÍA DE LA SEMANA</p>${bars(dow)}${topDay && topDay.v ? `<p class="muted">Tu día más hobbyista: ${topDay.l.toLowerCase()}.</p>` : ''}</section>` : ''}
    <section class="panel"><p class="eyebrow">POR HOBBY</p><h2>Tus hobbies en números</h2>
      ${rows || '<p class="empty small">Aquí verás cuántas veces haces cada hobby.</p>'}
      ${never.length ? `<p class="muted">Aún sin estrenar: ${never.map(a => esc(a.name)).join(', ')}.</p>` : ''}</section>
    <section class="panel"><p class="eyebrow">REGISTRO</p><h2>Tus sesiones</h2>
      ${data.activities.length ? `<p class="eyebrow sub">¿SE TE OLVIDÓ APUNTAR ALGO?</p>
      <form id="log-form" class="log-form"><select name="hobby" aria-label="Hobby">${data.activities.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select>
        <input type="date" name="date" value="${ymd(new Date(Date.now() - 864e5))}" max="${today()}" aria-label="Día en que lo hiciste" required>
        <button class="primary small">Registrar</button></form>` : ''}
      ${recent ? `<p class="eyebrow sub">ÚLTIMAS SESIONES <small>(toca la fecha para cambiarla)</small></p>${recent}` : ''}
    </section>`;
}

const HOBBY_FILTERS = [['', 'Todos'], ['Baja', 'Energía baja'], ['Media', 'Energía media'], ['Alta', 'Energía alta'], ['obj', 'Con objetivo semanal'], ['pend', 'Pendientes esta semana'], ['nunca', 'Aún sin hacer']];
const hobbyFiltering = () => !!(ui.hq || ui.hf);
function hobbyVisible(a) {
  if (ui.hq && !norm(a.name).includes(norm(ui.hq))) return false;
  const f = ui.hf; if (!f) return true;
  return ENERGY.includes(f) ? a.energy === f : f === 'obj' ? goalOf(a) > 0 : f === 'pend' ? goalOf(a) > 0 && weekCount(a.id) < goalOf(a) : f === 'nunca' ? !lastDone(a.id) : true;
}
function activityEditForm(a) {
  return `<form class="task-edit" data-form="activity-edit-form" data-id="${esc(a.id)}" autocomplete="off">
      <input class="field" name="name" value="${esc(a.name)}" required aria-label="Nombre del hobby">
      <div class="edit-grid">
        <label class="fld"><span>Categoría</span><input class="field" name="stack" list="stack-list-edit" value="${esc(a.stack)}" required></label><datalist id="stack-list-edit">${orderedCats().map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <label class="fld"><span>Minutos</span><input class="field" name="minutes" type="number" min="5" max="480" step="5" value="${esc(a.minutes)}"></label>
        <label class="fld"><span>Energía</span><select name="energy">${opts(ENERGY, a.energy)}</select></label>
        <label class="fld"><span>Veces/semana</span><input class="field" name="goal" type="number" min="0" max="14" placeholder="Opcional" value="${goalOf(a) || ''}"></label>
        <label class="fld span2"><span>Lista vinculada</span><select name="list"><option value="">Ninguna</option>${data.lists.map(l => `<option value="${esc(l.id)}"${same(a.listId, l.id) ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}<option value="__new">＋ Crear una lista nueva para este hobby</option></select></label>
        ${objPicker(a)}
      </div>
      <div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="cancel-edit">Cancelar</button></div></form>`;
}
function hobbyBlock(cat, edit) {
  const acts = data.activities.filter(a => a.stack === cat && (hobbyVisible(a) || (edit && same(edit.id, a.id))));
  if (hobbyFiltering() && !acts.length) return '';
  const cards = acts.map(a => {
    const wk = weekCount(a.id), g = goalOf(a), tn = logsOf(a.id).filter(l => l.date === today()).length;
    if (edit && same(edit.id, a.id)) return `<article class="stack-card editing">${activityEditForm(a)}</article>`;
    const ll = a.listId && byId(data.lists, a.listId), llOpen = ll && same(ui.hobbyList, a.id);
    return `<article class="stack-card hb-card"><div class="hb-main"><h3>${esc(a.name)}</h3>
      <p>${esc(a.minutes)} min · Energía ${esc(a.energy.toLowerCase())}${g ? ` · objetivo ${g}/semana` : ''}</p>
      <p class="trk-line">Esta semana: ${wk}${g ? '/' + g : ''} · última vez: ${ago(lastDone(a.id))}${tn ? ` · hoy ✓${tn > 1 ? ' ×' + tn : ''}` : ''}</p></div>
      <div class="hb-side">${ll ? `<button type="button" class="chip list-chip" data-act="hobby-list" data-id="${esc(a.id)}" aria-expanded="${!!llOpen}" aria-label="Ver lista">☰ ${ll.items.filter(i => !i.done).length}</button>` : ''}<button class="primary small" data-act="log-hobby" data-id="${esc(a.id)}">✓ Hecho hoy</button><button class="icon-btn more-btn" data-act="hobby-menu" data-id="${esc(a.id)}" aria-label="Más acciones" aria-expanded="${same(ui.hobbyMenu, a.id)}">⋯</button></div>
      ${llOpen ? `<p class="ml-title">☰ ${esc(ll.name)}</p>${miniList(ll)}` : ''}
      ${same(ui.hobbyMenu, a.id) ? `<div class="task-menu"><button class="text-button" data-act="hobby-plan" data-id="${esc(a.id)}">▦ Agenda</button><button class="text-button" data-act="edit-activity" data-id="${esc(a.id)}">✎ Editar</button><button class="text-button danger" data-act="del-activity" data-id="${esc(a.id)}">× Eliminar</button></div>` : ''}${same(ui.hobbyPlan, a.id) ? hobbyPlanForm(a) : ''}
    </article>`; }).join('');
  const empty = cat === REST_CAT ? '<p class="empty small">Aquí va lo que te hace descansar. Cuenta para tus estrellas.</p><button class="primary small" data-act="rest-starters">Añadir ideas de descanso</button>' : '';
  const col = catColor(cat);
  return `<div class="hobby-group${cat === REST_CAT ? ' rest-group' : ''}" data-ro-item="${esc(cat)}" style="--cc:${col}"><div class="stack-head">${cat === REST_CAT ? '<span class="grip off" aria-hidden="true"></span>' : '<span class="grip" data-ro-grip title="Arrastra para ordenar" aria-label="Arrastrar para ordenar">⋮⋮</span>' + moveBtns()}<h3>${esc(cat)}</h3>${cat === REST_CAT ? '' : `<button class="icon-btn" data-act="rename-stack" data-id="${esc(cat)}" aria-label="Renombrar la categoría ${esc(cat)}" title="Renombrar">✎</button>`}<label class="cat-color" title="Color de la categoría"><input type="color" data-pal="pastel" data-catcolor="${esc(cat)}" value="${col}" aria-label="Color de ${esc(cat)}"><span style="background:${col}"></span></label><button class="icon-btn" data-act="add-to-cat" data-id="${esc(cat)}" aria-label="Añadir un hobby a ${esc(cat)}" title="Añadir un hobby">＋</button></div>
    <div class="stack-col">${cards || empty}</div></div>`;
}
function renderBrain() {
  const edit = byId(data.activities, ui.editActivity);
  const stacks = orderedCats();
  const v = { name: '', stack: ui.newStack || '', minutes: 20, energy: 'Baja', tags: '', goal: 0 };
  const sortNote = data.settings.catCustom ? '<button class="text-button" data-act="cat-az">Volver al orden A–Z</button>' : '';
  const shelf = hobbyView() === 'shelf';
  const groups = shelf ? '' : stacks.map(c => hobbyBlock(c, edit)).join('');
  $('#app').innerHTML = head('Mis hobbies') + viewToggle() + filterBar('hobby', 'Buscar hobby…', ui.hq, ui.hf, HOBBY_FILTERS) + `
    ${sortNote && !shelf ? `<p class="muted tiny sort-note">${sortNote}</p>` : ''}
    ${shelf ? shelfHtml() : groups ? `<div class="hobby-groups" data-ro="cats">${groups}</div>` : '<section class="panel"><p class="empty">No hay hobbies que coincidan.</p></section>'}
    <section class="panel" id="activity-form-panel">
      <form id="activity-form" class="form-row mini hobby-add" autocomplete="off">
        <div class="add-line"><input class="field" name="name" placeholder="Nuevo hobby… (Ej. Hacer un puzzle)" value="${esc(v.name)}" required aria-label="Nuevo hobby"><button class="primary" aria-label="Añadir hobby">+</button></div>
        <div class="mini-row"><input class="field cat-in" name="stack" list="stack-list" placeholder="Categoría" value="${esc(v.stack)}" required aria-label="Categoría">
          <datalist id="stack-list">${stacks.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
          <input class="field num" name="minutes" type="number" min="5" max="300" step="5" value="${esc(v.minutes)}" aria-label="Minutos por sesión" title="Minutos por sesión">
          <select name="energy" aria-label="Energía">${ENERGY.map(x => `<option value="${esc(x)}"${x === v.energy ? ' selected' : ''}>Energía ${esc(x.toLowerCase())}</option>`).join('')}</select>
          <input class="field num" name="goal" type="number" min="0" max="14" placeholder="Veces/sem." value="${goalOf(v) || ''}" aria-label="Veces por semana (opcional)" title="Veces por semana (opcional)"></div>
        <p class="hint" id="hobby-hint" aria-live="polite"></p>
      </form>
    </section>`;
}
function autoSlot(len) { // primer rato de hoy, desde ahora, donde cabe sin pisar nada
  const n = new Date(); let c = Math.ceil(Math.max(n.getHours() * 60 + n.getMinutes(), toMin(data.settings.dayStart)) / 5) * 5; const end = toMin(data.settings.dayEnd);
  for (let i = 0; i < 60 && c + len <= end; i++) { const hit = dayInfo(today()).blocks.find(b => c < b.e && c + len > b.s); if (!hit) return c; c = Math.ceil(hit.e / 5) * 5; }
  return null;
}
function addActivityToday(a) {
  const len = +a.minutes || 30, st = autoSlot(len); if (st == null) return null;
  data.plan.push({ id: uid(), date: today(), start: fmtMin(st), end: fmtMin(st + len), kind: a.stack === REST_CAT ? 'rest' : 'hobby', refId: a.id, text: a.name, done: false });
  return st;
}
