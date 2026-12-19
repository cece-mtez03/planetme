'use strict';
/* ---------- Inicio guiado (solo la primera vez) ---------- */
const needsOnboarding = () => !data.settings.onboarded && (!(data.meta && data.meta.updatedAt) || !!ui.onb);
function finishOnboarding() { data.settings.onboarded = true; data.settings.lang = LANG; data.settings.firstSeen = data.settings.firstSeen || today(); ui.onb = null; save(); page('today'); }
const ONB_LAST = 5;
const langChosen = () => { try { return localStorage.getItem('planetme-lang') !== null; } catch { return true; } }; // ya elegido (o no se puede guardar): no se pregunta
const browserLang = () => /^en/i.test((navigator.language || '')) ? 'en' : 'es';
const ONB_PROFILES = [['trabajo', 'Trabajo', 'Tengo un horario de trabajo'], ['estudio', 'Estudio', 'Voy a clase o estudio'], ['ambos', 'Trabajo y estudio', 'Hago las dos cosas'], ['otra', 'Otra cosa', 'Sin horario fijo']];
const HOBBY_CATALOG = [
  ['Descanso', REST_STARTERS.map(r => r[0])],
  ['Sofá', ['Ver una serie', 'Ver una película', 'Hacer pasatiempos', 'Jugar a videojuegos']],
  ['Desconexión', ['Leer un capítulo', 'Escuchar un podcast']],
  ['Creatividad', ['Dibujar o colorear', 'Escribir un diario', 'Tejer o bordar', 'Hacer manualidades']],
  ['Música', ['Tocar la guitarra']],
  ['Movimiento', ['Salir a correr', 'Bailar']],
  ['Bienestar', ['Hacer yoga', 'Meditar']],
  ['Naturaleza', ['Cuidar las plantas', 'Senderismo']],
  ['Cocina', ['Cocinar algo rico']],
  ['Aprender', ['Aprender un idioma']],
  ['Social', ['Quedar con amigos']]
];
const SPACE_PRESETS = ['Casa', 'Trabajo', 'Estudios', 'Compras', 'Salud', 'Familia', 'Dinero'];
const onbPrev = () => { if (!ui.onb) return; ui.onb.step = ui.onb.step === 2 && ui.onb.profile === 'otra' ? 0 : Math.max(0, ui.onb.step - 1); };
function renderLangStep() { // primera pantalla: idioma (aún sin traducir a propósito: se ve en los dos)
  const pre = browserLang();
  $('#app').innerHTML = `<section class="welcome compact"><div><h1>Planet Me</h1><p class="muted">Tu vida. Tu universo. · Your life. Your universe.</p></div></section>
    <section class="panel onb"><h2>Elige tu idioma · Choose your language</h2><p class="muted">Podrás cambiarlo después en Ajustes. · You can change it later in Settings.</p>
      <div class="theme-grid lang-grid">${[['es', 'Español'], ['en', 'English']].map(([id, n]) => `<button type="button" class="theme-card${id === pre ? ' on' : ''}" data-act="onb-lang" data-id="${id}"><b>${n}</b></button>`).join('')}</div></section>`;
}
function renderWelcome() {
  if (ui.onb && ui.onb.step < 0) return renderLangStep();
  const o = ui.onb, st = o.step, S = window.LifeSync && window.LifeSync.state, prof = o.profile || 'trabajo';
  const dots = Array.from({ length: ONB_LAST + 1 }, (_, i) => `<i class="${i === st ? 'on' : i < st ? 'done' : ''}"></i>`).join('');
  const canSignIn = !!(S && S.configured && S.ready && !S.user);
  const eb = `<p class="eyebrow">PASO ${st + 1} DE ${ONB_LAST + 1}</p>`, back = '<button type="button" class="text-button" data-act="onb-back">‹ Atrás</button>';
  const rowHtml = (i, name, start, end, days) => `<div class="onb-row"><label class="fld span2"><span>Nombre</span><input class="field" name="name${i}" value="${esc(name)}" required></label>
      <label class="fld"><span>Desde</span><input class="field" name="start${i}" type="time" value="${start}" required></label>
      <label class="fld"><span>Hasta</span><input class="field" name="end${i}" type="time" value="${end}" required></label>
      <div class="fld span2"><span>Días</span><div class="days">${WEEK_ORDER.map(d => `<label><input type="checkbox" name="day${i}" value="${d}"${days.includes(d) ? ' checked' : ''}><span>${DAY_SHORT[d]}</span></label>`).join('')}</div></div></div>`;
  let body = '';
  if (st === 0) body = `${eb}<h2>¿A qué dedicas tus días?</h2><p class="muted">Así podremos preparar un horario inicial. Después podrás cambiarlo cuando quieras.</p>
    <form data-form="onb-form" class="form-grid"><div class="fld span2 onb-profiles" role="radiogroup">${ONB_PROFILES.map(([k, n, d]) => `<label class="profile"><input type="radio" name="profile" value="${k}"${k === prof ? ' checked' : ''}><span><b>${n}</b><small>${d}</small></span></label>`).join('')}</div>
      <div class="form-actions span2"><button class="primary">Siguiente</button></div></form>
    ${canSignIn ? '<p class="muted">¿Ya usas Planet Me en otro dispositivo? <button type="button" class="text-button" data-act="sync-signin">Entrar con Google</button> <button type="button" class="text-button" data-act="onb-email">Entrar con correo</button></p>' : ''}`;
  else if (st === 1) body = `${eb}<h2>Tu horario fijo</h2><p class="muted">Tu horario habitual. Añade lo que se repite cada semana para que podamos mostrarte tus huecos libres.</p>
    <form data-form="onb-form" class="form-grid">
      ${prof === 'estudio' ? rowHtml(0, 'Clases', '09:00', '15:00', [1, 2, 3, 4, 5]) : rowHtml(0, 'Trabajo', '09:00', '17:00', [1, 2, 3, 4, 5]) + (prof === 'ambos' ? rowHtml(1, 'Clases', '18:00', '20:00', [2, 4]) : '')}
      <div class="form-actions span2"><button class="primary">Siguiente</button>${back}</div></form>`;
  else if (st === 2) { const w = windDown(); body = `${eb}<h2>Tu día</h2><p class="muted">¿A qué hora empieza y termina tu día? ¿Cuándo quieres que te recordemos que toca descansar?</p>
    <form data-form="onb-form" class="form-grid">
      <label class="fld"><span>Empiezo a las</span><input class="field" name="dayStart" type="time" value="${esc(data.settings.dayStart)}" required></label>
      <label class="fld"><span>Termino a las</span><input class="field" name="dayEnd" type="time" value="${esc(data.settings.dayEnd)}" required></label>
      <label class="check span2"><input type="checkbox" name="meal" checked> Tengo un rato fijo para comer</label>
      <label class="fld"><span>Comida desde</span><input class="field" name="mealStart" type="time" value="14:00"></label>
      <label class="fld"><span>Comida hasta</span><input class="field" name="mealEnd" type="time" value="15:00"></label>
      <label class="check span2"><input type="checkbox" name="wd"${w.on ? ' checked' : ''}> Avisarme para desconectar</label>
      <label class="fld"><span>A las</span><input class="field" name="wdTime" type="time" value="${w.time}"></label>
      <div class="form-actions span2"><button class="primary">Siguiente</button>${back}</div></form>`; }
  else if (st === 3) body = `${eb}<h2>¿Qué te gusta hacer?</h2><p class="muted">Elige las actividades que te apetezcan. Siempre podrás añadir o quitar opciones más adelante.</p>
    <form data-form="onb-form" class="form-grid">
      <div class="fld span2 onb-cats">${HOBBY_CATALOG.map(([cat, items]) => `<div class="onb-cat"><b>${esc(cat)}</b><div class="onb-chips">${items.map(n => `<label class="chip-check"><input type="checkbox" name="hobby" value="${esc(cat + '|' + n)}"${cat === 'Descanso' ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div></div>`).join('')}</div>
      <label class="fld span2"><span>Añade otros</span><input class="field" name="extra" placeholder="Ej. hacer puzzles, patinar, fotografía"></label>
      <div class="form-actions span2"><button class="primary">Siguiente</button>${back}</div></form>`;
  else if (st === 4) { const pre = new Set(['Casa', ...(prof === 'estudio' ? ['Estudios'] : prof === 'ambos' ? ['Trabajo', 'Estudios'] : prof === 'trabajo' ? ['Trabajo'] : [])]);
    body = `${eb}<h2>¿Dónde organizas tus tareas?</h2><p class="muted">Crea tus espacios y asigna cada tarea al que corresponda. Si no eliges ninguno, quedan en «${esc(generalName())}».</p>
    <form data-form="onb-form" class="form-grid"><div class="fld span2 onb-chips">${SPACE_PRESETS.map(n => `<label class="chip-check"><input type="checkbox" name="space" value="${esc(n)}"${pre.has(n) || data.spaces.some(x => norm(x.name) === norm(n)) ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div>
      <label class="fld span2"><span>Añade otros, separados por comas</span><input class="field" name="extra" placeholder="Ej. Mudanza, Tesis"></label>
      <div class="form-actions span2"><button class="primary">Siguiente</button>${back}</div></form>`; }
  else body = `${eb}<h2>Tus datos, a salvo</h2>
    <p class="muted">Tus datos se guardan en este dispositivo. Si inicias sesión, podrás sincronizarlos entre tu móvil y tu ordenador y acceder a ellos desde ambos. Puedes hacerlo con Google o con tu correo.</p>
    ${S && S.user ? (S.user.verified === false ? verifyHtml() : `<p class="note">✓ Sesión iniciada como ${esc(S.user.email || S.user.name)}.</p>`) : ''}
    ${canSignIn ? `<div class="signin-choices"><button class="primary" data-act="sync-signin">Entrar con Google</button>${emailAuthHtml()}</div>` : ''}
    <div class="form-actions"><button class="${canSignIn ? 'text-button' : 'primary'}" data-act="onb-finish">${canSignIn ? 'Ahora no, empezar' : 'Empezar'}</button>${back}</div>`;
  $('#app').innerHTML = `<section class="welcome compact"><div><h1>${o.rerun ? 'Vamos a repasarlo.' : '¡Qué alegría tenerte por aquí!'}</h1><p class="muted">Tu vida, tu universo. Responde a unas preguntas y empezaremos a organizarlo todo a tu medida.</p></div></section>
    <section class="panel onb"><div class="onb-dots" aria-hidden="true">${dots}</div>${body}
      <p class="tiny"><button type="button" class="text-button" data-act="onb-finish">Saltar la introducción</button></p></section>`;
}
const windDown = () => { const w = data.settings.windDown || {}; return { on: w.on !== false, time: w.time || '20:00' }; };
function backupCard() { // aviso suave: sin cuenta, los datos solo viven en este dispositivo
  const S = window.LifeSync && window.LifeSync.state, st = data.settings;
  if (!st.onboarded || (S && S.user) || (st.backupSnooze && st.backupSnooze > today())) return '';
  if (data.tasks.length + data.lists.length + data.dump.length < 3) return '';
  const days = ds => Math.floor((parseYmd(today()) - parseYmd(ds)) / 864e5);
  const since = st.lastExport || st.firstSeen || today(), n = days(since);
  if (n < (st.lastExport ? 21 : 7)) return '';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
  return `<section class="panel backup-card"><p class="muted"><b>Tus datos solo están en este dispositivo.</b> ${st.lastExport ? `Tu última copia es de hace ${n} días.` : 'Todavía no has hecho ninguna copia.'}${ios ? ' Añade Planet Me a tu pantalla de inicio: así Safari no la borra si pasan semanas sin abrirla.' : ''}</p>
    <div class="form-actions"><button class="primary small" data-act="export">Guardar una copia</button><button class="text-button" data-act="backup-settings" data-email="1">Entrar con tu cuenta</button><button class="text-button" data-act="backup-later">Más tarde</button></div></section>`;
}
function windDownCard(nowMin, ts) {
  const w = windDown();
  if (!w.on || nowMin < toMin(w.time) || data.settings.windDownSeen === ts) return '';
  const n = data.tasks.filter(t => !t.done && t.date === ts).length;
  const msg = n ? `Te ${n === 1 ? 'queda 1 tarea' : 'quedan ' + n + ' tareas'}, pero lo importante ya está. Lo demás puede esperar a mañana.` : 'Has terminado por hoy. Es un buen momento para dejar las pantallas y disfrutar de un rato para ti.';
  return `<section class="panel windown"><p class="eyebrow">DESCONECTAR</p><h2>Ya toca bajar el ritmo ☾</h2><p class="muted">${msg}</p>
    ${ui.wdPick ? restPicker() : `<div class="form-actions"><button class="primary" data-act="wd-pick">Descansar ahora</button>${n ? '<button class="text-button" data-act="wd-tomorrow">Pasar lo pendiente a mañana</button>' : ''}<button class="text-button" data-act="wd-dismiss">Ahora no</button></div>`}</section>`;
}
function restPicker() { // elegir con qué actividad de «Descanso» quieres descansar
  const list = data.activities.filter(a => a.stack === REST_CAT);
  return `<p class="muted tiny">¿Con qué quieres descansar?</p><div class="rest-grid">${list.map(a => `<button type="button" class="rest-card" style="--cc:${catColor(REST_CAT)}" data-act="wd-rest" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><small>${+a.minutes || 20} min</small></button>`).join('')}<button type="button" class="rest-card plain" data-act="wd-rest" data-id=""><b>Un rato sin más</b><small>30 min</small></button></div><div class="form-actions"><button type="button" class="text-button" data-act="wd-pick-cancel">Atrás</button></div>`;
}
function nowStrip(info, nowMin) {
  const cur = info.slots.find(x => x.s <= nowMin && nowMin < x.e);
  const nxt = info.slots.find(x => x.s > nowMin && x.kind !== 'free');
  if (!cur && !nxt) return '';
  const a = cur ? (cur.kind === 'free' ? 'Hueco libre' : esc(cur.name)) : '';
  const b = nxt ? `${esc(nxt.name)} · ${fmtMin(nxt.s)}` : '';
  return `<section class="now-strip" aria-label="Ahora y siguiente">${cur ? `<span><small>AHORA</small><b>${a}</b></span>` : ''}${nxt ? `<span><small>SIGUIENTE</small><b>${b}</b></span>` : ''}</section>`;
}
function renderHome() {
  if (!ui.onb && needsOnboarding()) ui.onb = { step: langChosen() ? 0 : -1 };
  if (ui.onb) return renderWelcome();
  const d = new Date(), ts = today(), nowMin = d.getHours() * 60 + d.getMinutes();
  const greeting = { manana: 'Buenos días.', tarde: 'Buenas tardes.', noche: 'Buenas noches.' }[phaseOf(d, themeNow().season)];
  const info = dayInfo(ts);
  const planned = new Set(data.plan.filter(p => p.date === ts && p.kind === 'task').map(p => String(p.refId)));
  const todays = data.tasks.filter(t => !planned.has(String(t.id)) && (t.date === ts || (!t.date && !t.done)))
    .sort((a, b) => (a.done - b.done) || ((b.date === ts) - (a.date === ts)) || PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]);
  const pendingAll = data.tasks.filter(t => !t.done).length;
  const looseToday = todays.filter(t => !t.done && !t.date).length;
  const pendingToday = todays.filter(t => !t.done && !!t.date).length + data.plan.filter(p => p.date === ts && p.kind === 'task' && !p.done).length;
  const doneToday = data.tasks.filter(t => t.done && t.doneAt === ts).length + data.plan.filter(p => p.date === ts && p.done && p.kind !== 'task').length;
  const work = workMinutes(ts), heavy = work >= workLimitMin();
  const gaps = suggestionsForToday(info, nowMin), first = gaps[0], rest = gaps.slice(1);
  const slots = info.slots.filter(x => x.kind !== 'free' || x.e > nowMin);
  const total = skyList().length;
  $('#app').innerHTML = `
    <section class="welcome compact"><span class="planet-mask hero-planet" aria-hidden="true"></span><div class="diary-date" aria-hidden="true"><b>${d.getDate()}</b></div><div><p class="eyebrow">${esc(d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase())}</p><h1>${greeting}</h1><p class="muted">${esc(themeLine())}</p><p class="day-line">${esc(dayLine(pendingToday, doneToday, work, heavy, first, nowMin, phaseOf(d, themeNow().season) === 'noche', looseToday))}</p></div>
      <div class="welcome-act"><button type="button" class="primary small apuntar" data-act="capture-open">＋ Apuntar</button><span class="star-chip" role="img" aria-label="${total} estrellas">✦ <b>${total}</b></span></div></section>
    ${windDownCard(nowMin, ts)}${habReviewNudge()}${backupCard()}
    ${nowStrip(info, nowMin)}
    <section class="panel">
      <div class="section-head"><div><p class="eyebrow">AGENDA</p><h2>Tu día</h2></div><button class="text-button" data-act="go" data-id="calendar">Ver semana →</button></div>
      ${info.allDay.map(ev => `<div class="slot allday"><b>Todo el día</b><span>${esc(ev.name)}</span></div>`).join('')}
      ${slots.length ? `<ol class="timeline">${slots.map(x => tlRow(x, nowMin)).join('')}</ol>` : '<div class="empty">Agenda libre. <button class="text-button" data-act="capture-open">¿Hay algo que quieras apuntar?</button></div>'}
    </section>
    <section class="panel">
      <div class="section-head"><div><h2>Tareas de hoy</h2></div><button class="text-button" data-act="go" data-id="tasks">${pendingAll} pendientes en total →</button></div>
      ${todays.some(t => !t.done) ? `<div class="cat-grid">${todayTaskCards(todays)}</div>` : '<div class="empty">No tienes nada para hoy. <button class="text-button" data-act="capture-open">¿Te apetece añadir algún plan?</button></div>'}
      ${todays.some(t => t.done) ? `<details class="sugg-more done-fold"><summary>Hechas hoy (${todays.filter(t => t.done).length})</summary>${todays.filter(t => t.done).map(t => taskRow(t)).join('')}</details>` : ''}
    </section>
    <section class="panel now-panel">
      <h2>${first ? 'Un rato para ti' : 'Sin huecos por hoy'}</h2>
      ${first ? gapHtml(first) + (rest.length ? `<details class="sugg-more other-gaps"><summary>Otros huecos de hoy (${rest.length})</summary>${rest.map(gapHtml).join('')}</details>` : '') : '<div class="empty">No quedan huecos libres hoy. Disfruta lo que ya tienes en la agenda.</div>'}
    </section>
    ${recapCard()}
    ${showSignin() ? `<section class="panel suggestion signin-card">
      <div><p class="eyebrow">TUS DATOS, EN TODAS PARTES</p><h2>Entra para no perder nada</h2>
        <p class="muted">Con tu cuenta (Google o correo), tus tareas y planes se guardan y se sincronizan entre tu móvil y tu ordenador.</p></div>
      <div class="signin-actions"><button class="primary" data-act="sync-signin">Entrar con Google</button><button class="text-button" data-act="backup-settings" data-email="1">Entrar con correo</button><button class="text-button" data-act="signin-dismiss">Ahora no</button></div>
    </section>` : ''}
    ${skyCard()}`;
}
