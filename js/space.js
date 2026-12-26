'use strict';
function emailAuthHtml() {
  const S = window.LifeSync && window.LifeSync.state, up = ui.authMode === 'up';
  if (!ui.emailForm) return '<button type="button" class="text-button email-open" data-act="auth-email-open">✉ Entrar con correo y contraseña</button>';
  return `<form data-form="email-auth-form" class="email-auth" novalidate>
    <p class="eyebrow">${up ? 'CREAR CUENTA CON CORREO' : 'ENTRAR CON CORREO'}</p>
    <label class="fld"><span>Correo</span><input class="field" name="email" type="email" required autocomplete="email" inputmode="email" value="${esc(ui.authEmail || '')}"></label>
    <label class="fld"><span>Contraseña (mínimo 6 caracteres)</span><input class="field" name="pw" type="password" required minlength="6" autocomplete="${up ? 'new-password' : 'current-password'}"></label>
    ${S && S.error ? `<p class="note warn">${esc(S.error)}</p>` : ''}${S && S.info ? `<p class="note">${esc(S.info)}</p>` : ''}
    <div class="form-actions"><button class="primary">${up ? 'Crear cuenta' : 'Entrar'}</button><button type="button" class="text-button" data-act="auth-mode">${up ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'}</button></div>
    ${up ? '' : '<button type="button" class="text-button tiny" data-act="auth-reset">He olvidado mi contraseña</button>'}</form>`;
}
function verifyHtml() {
  const S = window.LifeSync.state;
  return `<div class="note verify-note"><b>Verifica tu correo</b><br>Te hemos enviado un enlace a <b>${esc(S.user.email)}</b>. Ábrelo y vuelve aquí. Hasta entonces, tus datos solo se guardan en este dispositivo.</div>
    ${S.error ? `<p class="note warn">${esc(S.error)}</p>` : ''}${S.info ? `<p class="note">${esc(S.info)}</p>` : ''}
    <div class="form-actions"><button class="primary" data-act="auth-verified">Ya lo he verificado</button><button class="text-button" data-act="auth-resend">Reenviar correo</button><button class="text-button" data-act="sync-signout">Cerrar sesión</button></div>`;
}
function accountInner() {
  const S = window.LifeSync && window.LifeSync.state;
  const top = '<p class="eyebrow">CUENTA</p><h2>Tu cuenta y sincronización</h2>';
  if (S && S.loading) return top + '<p class="muted">Comprobando tu cuenta…</p>';
  if (!S || !S.configured) return top + '<p class="muted">La sincronización entre dispositivos todavía no está activada: tus datos se guardan solo en este dispositivo.</p>';
  if (!S.ready) return top + `<p class="muted">${esc(S.error || 'No se ha podido conectar con el servicio de Google.')} Tus datos siguen guardados en este dispositivo.</p>`;
  const err = (S.error ? `<p class="note warn">${esc(S.error)}</p>` : '') + (S.info ? `<p class="note">${esc(S.info)}</p>` : '');
  if (!S.user) return top + `<p class="muted">Entra con tu cuenta para tener tus tareas, hobbies y calendario en todos tus dispositivos.</p>
    <div class="signin-choices"><button class="primary" data-act="sync-signin">Entrar con Google</button>${emailAuthHtml()}</div>${ui.emailForm ? '' : err}`;
  if (S.user.verified === false) return top + verifyHtml();
  const g = S.guard, guard = g ? `<div class="note warn"><b>Sincronización en pausa para proteger tus datos.</b> ${g.dir === 'up' ? `<span>Este dispositivo tiene</span> <b>${g.local}</b> <span>elementos y en la nube hay</span> <b>${g.cloud}</b>. <span>Si lo subes, desaparecerá mucho de lo que hay en la nube.</span>` : `<span>La nube tiene</span> <b>${g.cloud}</b> <span>elementos y este dispositivo</span> <b>${g.local}</b>. <span>Si lo aceptas, este dispositivo perderá mucho de lo que tiene.</span>`} <span>Se guarda antes una copia.</span></div>
    <div class="conflict-actions">${g.dir === 'up' ? `<button class="primary" data-act="sync-guard" data-id="keep">Mantener lo de la nube</button><button class="text-button" data-act="sync-guard" data-id="accept">Subir igualmente</button>` : `<button class="primary" data-act="sync-guard" data-id="keep">Mantener lo de este dispositivo</button><button class="text-button" data-act="sync-guard" data-id="accept">Aceptar lo de la nube</button>`}</div>` : '';
  const bk = S.backups === null && ui.bkOpen ? '<p class="muted tiny">Buscando copias…</p>' : S.backups ? (S.backups.length ? `<ul class="snap-list">${S.backups.map(x => `<li><div><b>${esc(new Date(x.updatedAt || 0).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</b><small>${x.id.includes('-previo') ? 'Antes de un cambio grande' : 'Copia diaria'}</small></div><button type="button" class="text-button" data-act="sync-restore" data-id="${esc(x.id)}">Restaurar</button></li>`).join('')}</ul>` : `<p class="muted tiny">${S.backupsOk ? 'Aún no hay copias en la nube.' : 'Las copias en la nube no están activadas: pega las reglas nuevas de Firestore (ver README).'}</p>`) : '';
  const stat = S.status === 'guard' ? 'En pausa: revisa el aviso.' : S.status === 'syncing' ? 'Sincronizando…' : S.status === 'offline' ? 'Sin conexión: los cambios se subirán al volver.'
    : S.status === 'error' ? 'No se ha podido sincronizar.' : S.lastSync ? `Sincronizado a las ${hm(new Date(S.lastSync))}` : 'Conectado';
  const conflict = S.conflict ? `<div class="note"><b>Hay datos distintos en la nube y en este dispositivo.</b> ¿Qué quieres hacer? (Se guarda antes una copia de seguridad de lo de este dispositivo.)</div>
    <div class="conflict-actions"><button class="primary" data-act="sync-resolve" data-id="merge">Combinar ambos</button>
    <button class="text-button" data-act="sync-resolve" data-id="cloud">Usar los de la nube</button>
    <button class="text-button" data-act="sync-resolve" data-id="local">Usar los de este dispositivo</button></div>` : '';
  return top + `<div class="account-user">${S.user.photo ? `<img src="${esc(S.user.photo)}" alt="" referrerpolicy="no-referrer">` : ''}
      <div><b>${esc(S.user.name || (S.user.email ? 'Cuenta con correo' : 'Tu cuenta'))}</b><small>${esc(S.user.email)}</small></div></div>
    <p class="muted">${stat}</p>${conflict}${guard}${err}
    <div class="cloud-copies"><button class="text-button" data-act="sync-backups">Ver copias en la nube</button>${bk}</div>
    <div class="card-actions"><button class="text-button" data-act="sync-signout">Cerrar sesión</button>
      <button class="text-button danger" data-act="sync-delete">Borrar mis datos de la nube</button></div>`;
}
window.addEventListener('lifesync', () => {
  const gs = window.LifeSync && window.LifeSync.state; if (gs && gs.guard && !ui.guardSeen) { ui.guardSeen = true; toast('La sincronización está en pausa: revisa Ajustes → Cuenta'); } if (gs && !gs.guard) ui.guardSeen = false;
  const el = $('#account-panel'); if (el) el.innerHTML = accountInner();
  renderTopAccount();
  if (ui.view === 'today') renderHome();
  if (ui.view === 'settings' && !ui.settingsSec) renderSettings();
});
const liKey = t => String(t).trim().toLowerCase();
function listMemory(l) {
  const m = new Map();
  Object.entries(l.hist || {}).forEach(([k, v]) => m.set(k, { t: v.t, n: v.n, last: v.last || 0 }));
  l.items.forEach(i => { const k = liKey(i.text); if (!m.has(k)) m.set(k, { t: i.text.trim(), n: 1, last: 0 }); });
  const open = new Set(l.items.filter(i => !i.done).map(i => liKey(i.text)));
  return [...m.entries()].filter(([k]) => !open.has(k)).map(([, v]) => v).sort((x, y) => y.n - x.n || y.last - x.last || x.t.localeCompare(y.t));
}
function listRemember(l, text) {
  const k = liKey(text), h = (l.hist = l.hist || {}), e = h[k] || { t: text.trim(), n: 0, last: 0 };
  e.n++; e.last = Date.now(); h[k] = e;
  const ks = Object.keys(h); if (ks.length > 150) ks.sort((x, y) => (h[x].last || 0) - (h[y].last || 0)).slice(0, ks.length - 150).forEach(x => delete h[x]);
}
const listIdeas = l => listMemory(l).slice(0, 10).map(x => x.t);
const listHistory = l => listMemory(l).map(x => x.t);
const userListTpls = () => Array.isArray(data.settings.listTemplates) ? data.settings.listTemplates : [];
function miniList(l) {
  const pend = l.items.filter(i => !i.done);
  return `<div class="mini-list">${pend.map(i => `<div class="list-item"><input type="checkbox" data-listitem="${esc(l.id)}|${esc(i.id)}" aria-label="${esc(i.text)}"><span>${esc(i.text)}</span></div>`).join('') || '<p class="empty small">Nada pendiente en esta lista.</p>'}
    <form data-form="list-item-form" data-id="${esc(l.id)}" class="form-row"><input class="field" name="text" placeholder="Añadir…" required autocomplete="off" list="dl-${esc(l.id)}" aria-label="Añadir a ${esc(l.name)}"><datalist id="dl-${esc(l.id)}">${listHistory(l).map(t => `<option value="${esc(t)}">`).join('')}</datalist><button class="primary small" aria-label="Añadir">+</button></form>
    <button type="button" class="text-button tiny" data-act="go-lists">Abrir en Mis listas</button></div>`;
}
const LIST_COLORS = () => OBJ_COLORS.map(c => c[0]);
const listColor = l => /^#[0-9a-f]{6}$/i.test(l.color || '') ? l.color : LIST_COLORS()[Math.max(0, data.lists.indexOf(l)) % LIST_COLORS().length];
const listCatOf = l => String(l.cat || '').trim();
function listEditForm(l) {
  const cur = listColor(l).toLowerCase();
  return `<form data-form="list-edit-form" data-id="${esc(l.id)}" class="list-edit">
    <label class="fld"><span>Nombre</span><input class="field" name="name" value="${esc(l.name)}" required></label>
    <label class="fld"><span>Categoría</span><input class="field" name="cat" list="list-cats" value="${esc(listCatOf(l))}" placeholder="Opcional (Ej. Ocio)"></label>
    <div class="fld"><span>Color</span><div class="col-pick">${OBJ_COLORS.map(([c, n]) => `<label class="cp"><input type="radio" name="lcolor" value="${c}"${c.toLowerCase() === cur ? ' checked' : ''} aria-label="${n}"><i style="background:${c}"></i></label>`).join('')}</div></div>
    <div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="list-edit-cancel">Cancelar</button></div></form>`;
}
function listCard(l) {
  const ideas = ui.listIdeas && ui.listIdeas[l.id] ? listIdeas(l) : null;
  const ideasHtml = ideas ? `<div class="list-ideas">${ideas.length ? ideas.map(t => `<button type="button" class="chip" data-act="list-idea" data-id="${esc(l.id)}" data-text="${esc(t)}">＋ ${esc(t)}</button>`).join('') : '<p class="tiny">Todavía no hay nada que repetir. Según apuntes cosas aquí, las recordaré.</p>'}</div>` : '';
  const open = l.items.filter(i => !i.done).length, total = l.items.length, id = esc(l.id);
  const hob = data.activities.find(a => same(a.listId, l.id)), menu = same(ui.listMenu, l.id), editing = same(ui.editList, l.id);
  return `<article class="stack-card list-card" style="--lc:${listColor(l)}">${editing ? listEditForm(l) : `<div class="space-top"><h3>${esc(l.name)}</h3><span class="tiny">${open}/${total}</span>
    <button type="button" class="icon-btn more-btn" data-act="list-menu" data-id="${id}" aria-label="Más acciones" aria-expanded="${menu}">⋯</button></div>
    ${total ? `<div class="lbar" aria-hidden="true"><i style="width:${Math.round((total - open) / total * 100)}%"></i></div>` : ''}
    ${hob ? `<p class="tiny list-hob">🔗 ${esc(hob.name)}</p>` : ''}
    ${menu ? `<div class="task-menu list-menu"><button type="button" class="text-button" data-act="list-edit" data-id="${id}">✎ Editar</button><button type="button" class="text-button" data-act="list-ideas" data-id="${id}">${ideas ? '▾ Ocultar' : '↺ Lo de siempre'}</button>${total ? `<button type="button" class="text-button" data-act="list-tpl-save" data-id="${id}">▤ Guardar como plantilla</button>` : ''}
      <label class="list-link tiny">Hobby vinculado <select data-listlink="${id}" aria-label="Hobby vinculado"><option value="">Ninguno</option>${data.activities.map(a => `<option value="${esc(a.id)}"${same(a.listId, l.id) ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
      <button type="button" class="text-button danger" data-act="list-del" data-id="${id}">× Eliminar</button></div>` : ''}`}
    ${l.items.map(i => `<div class="list-item${i.done ? ' done' : ''}"><input type="checkbox" data-listitem="${id}|${esc(i.id)}"${i.done ? ' checked' : ''} aria-label="${esc(i.text)}"><span>${esc(i.text)}</span><button class="icon-btn" data-act="list-item-del" data-id="${id}|${esc(i.id)}" aria-label="Quitar">×</button></div>`).join('')}
    <form data-form="list-item-form" data-id="${id}" class="form-row"><input class="field" name="text" placeholder="Añadir…" required autocomplete="off" list="dl-${id}" aria-label="Añadir a ${esc(l.name)}"><datalist id="dl-${id}">${listHistory(l).map(t => `<option value="${esc(t)}">`).join('')}</datalist><button class="primary small">＋</button></form>${ideasHtml}</article>`;
}
function renderExpenses() { applyFixed(); $('#app').innerHTML = headBar('Mis cuentas', 'expenses', 'Nuevo gasto', '', '<button type="button" class="small add-top" data-act="add-open" data-id="income">＋ Nuevo ingreso</button>') + addPanel('expenses', expFormHtml(editing() && !editing().inc ? editing() : null)) + addPanel('income', incFormHtml(editing() && editing().inc ? editing() : null)) + addPanel('fixed', fixFormHtml(fixEditing())) + expensesPanel() + fixedCard(); }
function renderLists() {
  const cats = [...new Set(data.lists.map(listCatOf))].sort((a, b) => (!a - !b) || a.localeCompare(b));
  const named = cats.filter(Boolean);
  const group = c => { const ls = data.lists.filter(l => listCatOf(l) === c); return `<section class="lcat" style="--cc:${listColor(ls[0])}">${named.length ? `<h3 class="bc-title"><i></i>${esc(c || 'Sin categoría')}</h3>` : ''}<div class="stack-grid lists-grid">${ls.map(listCard).join('')}</div></section>`; };
  $('#app').innerHTML = head('Mis listas') + `
    <section class="panel">
      <form id="list-form" class="form-row list-add"><input class="field" name="name" placeholder="Nombre de la lista (Ej. Películas por ver)" required aria-label="Nombre de la lista"><input class="field" name="cat" list="list-cats" placeholder="Categoría (opcional)" aria-label="Categoría"><datalist id="list-cats">${named.map(c => `<option value="${esc(c)}">`).join('')}</datalist><button class="primary">Crear lista</button></form>
      ${userListTpls().length ? `<div class="chips list-starters"><span class="tiny">O empieza desde una plantilla tuya:</span>${userListTpls().map(t => `<span class="tpl-chip"><button type="button" class="chip" data-act="list-tpl-use" data-id="${esc(t.id)}">${esc(t.name)} · ${t.items.length}</button><button type="button" class="icon-btn" data-act="ltpl-del" data-id="${esc(t.id)}" aria-label="Borrar plantilla ${esc(t.name)}">×</button></span>`).join('')}</div>` : ''}
    </section>
    ${data.lists.length ? cats.map(group).join('') : '<section class="panel"><p class="empty">Aún no tienes listas. Crea la primera: películas por ver, regalos, sitios que visitar…</p></section>'}`;
}
const NOTE_COLORS = ['peach', 'lav', 'ivory', 'sage', 'sky', 'butter', 'rose', 'coral', 'mint', 'lilac', 'stone', 'sun'],
  NOTE_NAMES = { peach: 'Melocotón', lav: 'Lavanda', ivory: 'Marfil', sage: 'Salvia', sky: 'Cielo', butter: 'Mantequilla', rose: 'Rosa', coral: 'Coral', mint: 'Menta', lilac: 'Lila', stone: 'Piedra', sun: 'Sol' };
const noteCats = () => [...new Set(data.notes.map(n => (n.cat || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
const noteCatField = (v, id) => `<input class="field note-cat" name="cat" list="note-cats${id || ''}" value="${esc(v || '')}" placeholder="Categoría (opcional)" aria-label="Categoría de la nota" maxlength="30" autocomplete="off"><datalist id="note-cats${id || ''}">${noteCats().map(c => `<option value="${esc(c)}">`).join('')}</datalist>`;
const NOTE_MAX = 1000;
const noteBox = (name, text, rows) => `<div class="ta-wrap"><textarea name="${name}" rows="${rows}" maxlength="${NOTE_MAX}" data-max="${NOTE_MAX}" required aria-label="Nota">${esc(text)}</textarea><small class="chars" aria-live="polite">${NOTE_MAX - text.length}</small></div>`;
function noteHtml(n) {
  if (same(ui.editNote, n.id)) return `<form data-form="note-edit-form" data-id="${esc(n.id)}" class="postit c-${esc(n.color)} editing">${noteBox('text', n.text, 6)}${noteCatField(n.cat, 'e')}<div class="pn-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="note-cancel">Cancelar</button></div></form>`;
  const rot = ((hash32(n.id) % 5) - 2) * 0.5;
  return `<article class="postit c-${esc(n.color)}${n.pinned ? ' pinned' : ''}" style="--rot:${rot}deg">${n.cat ? `<small class="pn-cat">${esc(n.cat)}</small>` : ''}<p>${esc(n.text)}</p><div class="pn-actions"><button type="button" data-act="note-pin" data-id="${esc(n.id)}" aria-label="${n.pinned ? 'Desfijar nota' : 'Fijar nota'}" aria-pressed="${!!n.pinned}">${n.pinned ? '★' : '☆'}</button><button type="button" data-act="note-color" data-id="${esc(n.id)}" aria-label="Cambiar color">◐</button><button type="button" data-act="note-edit" data-id="${esc(n.id)}" aria-label="Editar nota">✎</button><button type="button" data-act="note-del" data-id="${esc(n.id)}" aria-label="Borrar nota">×</button></div></article>`;
}
function renderSpace() {
  const col = ui.noteColor || 'peach';
  const cats = noteCats(); if (ui.noteCat && !cats.includes(ui.noteCat)) ui.noteCat = '';
  const list = data.notes.filter(n => !ui.noteCat || (n.cat || '') === ui.noteCat).sort((a, b) => (!!b.pinned - !!a.pinned) || (b.created || 0) - (a.created || 0));
  $('#app').innerHTML = head('Mis post-its') + `
    <section class="panel">
      <form data-form="note-form" class="note-add">${noteBox('text', '', 3).replace('aria-label="Nota"', 'placeholder="Escribe una nota…" aria-label="Nueva nota"')}
        ${noteCatField('', '')}<div class="note-row"><div class="note-colors" role="radiogroup" aria-label="Color">${NOTE_COLORS.map(c => `<label class="nc c-${c}"><input type="radio" name="color" value="${c}"${c === col ? ' checked' : ''} aria-label="${NOTE_NAMES[c]}"></label>`).join('')}</div><button class="primary">Pegar nota</button></div></form>
      ${cats.length ? `<div class="chips note-filter"><button type="button" class="chip${!ui.noteCat ? ' active' : ''}" data-act="note-cat" data-id="">Todas</button>${cats.map(c => `<button type="button" class="chip${ui.noteCat === c ? ' active' : ''}" data-act="note-cat" data-id="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
      ${list.length ? `<div class="postit-wall">${list.map(noteHtml).join('')}</div>` : '<p class="empty">Aún no tienes notas. Escribe la primera arriba.</p>'}
    </section>`;
}
const HELP = [
  ['Para empezar', ['El botón ＋ (abajo a la derecha en el móvil) apunta algo rápido: una cosa por línea, como tarea o gasto.', 'Si te equivocas al borrar algo, pulsa «Deshacer» en el aviso.', 'Tus datos se guardan en este dispositivo; si entras con Google, también en tu cuenta.']],
  ['Mi día', ['«Tareas de hoy»: una tarjeta por categoría, con su tarea más importante. Toca la tarjeta para ponerla en tu agenda, marca la casilla cuando la hagas y usa ↻ para ver otra de esa categoría.', '«Tu próximo plan»: una idea por categoría de hobbies para tu próximo hueco libre. ＋ la añade a tu agenda, ↻ te enseña otra y la flecha te deja elegir. Elegir no añade nada.', '«Tu semana»: un vistazo a cómo va la semana, con enlace al tracker.', 'De qué categorías salen las ideas se cambia en Ajustes → Categorías.']],
  ['Mi agenda', ['Toca un hueco libre para añadir un plan, o un bloque para editarlo. El panel de edición sale debajo.', 'A un plan le puedes poner categoría: sale del color de esa categoría. Los planes de una tarea toman el color de su categoría.', '«⚙ Mi horario»: abre un tipo (Trabajo, Comida…) y elige las horas de cada día. «Cuenta como trabajo» suma a tu jornada.', 'Una rutina se puede cambiar o quitar solo un día. En festivos o vacaciones marca el día como libre y no cuenta tu trabajo.']],
  ['Mis tareas', ['«Ver por categoría» o «Ver por día». Escribe una categoría nueva al añadir una tarea y se crea sola.', 'En cada categoría: ✎ para cambiar nombre, color o si cuenta como trabajo (también para eliminarla), y ＋ para añadir una tarea en ella.', '«＋ Avancé» apunta el tiempo que has dedicado sin terminarla. Al acabarla, Planet Me aprende cuánto sueles tardar y te lo dice la próxima vez.', 'Las tareas pueden repetirse. Las completadas se guardan en «Completadas». Las de trabajo no se sugieren en días largos, salvo las prioritarias.']],
  ['Mis hobbies, tracker y cielo', ['Añade un hobby con su categoría, minutos por sesión y energía. Pon veces por semana si quieres un objetivo.', '«Hecho hoy» suma una estrella y entra en el tracker. «Descanso» es tu categoría para parar sin culpa y también cuenta.', 'En Mi cielo ganas estrellas con tareas, hobbies y descansos. Nunca se pierden.']],
  ['Mis gastos', ['Apunta lo que gastas, o ponle precio a un plan al editarlo. Los verás por mes.', 'Los gastos usan las mismas categorías que tus tareas y planes, más «Otros».', 'En Ajustes → Preferencias eliges si los precios salen también en Mi día.']],
  ['Mis listas', ['Las listas están en Mis notas → Listas y son para lo que no es una tarea: películas, regalos, sitios… Cada lista recuerda lo que apuntas y puedes guardarla como plantilla.', 'Vincula una lista a un hobby (✎ Editar en el hobby, o el desplegable de la lista): «Tu próximo plan» te propondrá algo al azar de esa lista, por ejemplo «Ver una película: Matilda», y al terminar el plan se tacha.']], ['Mi espacio', ['Tus notas, como post-its: apunta lo que no quieras olvidar, ponle color y fija con ☆ las importantes.']],
  ['Ajustes y datos', ['Categorías: edítalas, únelas, elimínalas y elige su color en Ajustes → Categorías. Son las mismas en toda la app.', 'Exporta o importa una copia cuando quieras. «Borrar mis datos» elimina todo, también de la nube.', 'A la hora que elijas, Mi día te invita a descansar (Ajustes → Preferencias).']]
];
const helpPanel = () => `<section class="panel"><h2>Cómo funciona Planet Me</h2><p class="muted tiny">Toca un apartado para ver lo esencial.</p><div class="help-list">${HELP.map(([t, l], i) => `<details${i === 0 ? ' open' : ''}><summary>${t}</summary><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></details>`).join('')}</div></section>`;
const SET_BLOCKS = [['account', 'Cuenta y datos', 'Cuenta, sincronización y privacidad'], ['look', 'Apariencia', 'Tema y preferencias visuales'], ['prefs', 'Preferencias', 'Descanso, tareas y gastos'], ['tasks', 'Mis tareas', 'Cómo verlas y en qué orden'], ['hobbies', 'Mis hobbies', 'Cómo verlos y sus categorías'], ['progress', 'Mi progreso', 'Qué secciones ves arriba'], ['calendar', 'Calendario y avisos', 'Llévate tus planes al Calendario de Apple'], ['cats', 'Categorías', 'Tareas, planes, gastos y hobbies'], ['guide', 'Guía y ayuda', 'Descubre cómo funciona Planet Me'], ['countdown', 'Cuenta atrás', 'Fechas importantes en Mi día'], ['shop', 'Tienda y apoyo', 'Planners, merch y apoyo voluntario'], ['intro', 'Configuración inicial', 'Revisa tus preferencias iniciales']];
function dayCatsPanel() {
  const cats = orderedCats(), hid = data.settings.hideCats || [];
  if (cats.length < 2) return '';
  return `<section class="panel"><h2>Categorías de «Mi día»</h2><p class="muted tiny">Elige de qué categorías de hobbies te propongo ideas en tus huecos libres. Máximo ${MAX_CARDS} a la vez.</p>
    <div class="chips">${cats.map(c => `<label class="chip${hid.includes(c) ? '' : ' active'}"><input type="checkbox" data-cat="${esc(c)}" ${hid.includes(c) ? '' : 'checked'} hidden>${esc(c)}</label>`).join('')}</div></section>`;
}
const colorField = (name, val, pal = '') => `<label class="cat-color" title="Cambiar el color"><input type="color" name="${name}" value="${val}" aria-label="Color"${pal ? ` data-pal="${pal}"` : ''}><span style="background:${val}"></span></label>`;
function catsPanel() {
  const gen = [...data.spaces].sort((a, b) => a.name.localeCompare(b.name, 'es')), hob = [...orderedCats()].sort((a, b) => a.localeCompare(b, 'es'));
  const useG = sp => { const t = data.tasks.filter(x => same(x.spaceId, sp.id)).length, p = data.plan.filter(x => x.cat && norm(x.cat) === norm(sp.name)).length; return [t && `${t} tarea${t === 1 ? '' : 's'}`, p && `${p} plan${p === 1 ? '' : 'es'}`].filter(Boolean).join(' · ') || 'Sin uso todavía'; };
  const mergeSel = (list, cur) => `<div class="edit-line"><select id="cat-merge-to" aria-label="Unir con"><option value="">Unir con…</option>${list.filter(x => x[0] !== cur).map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select><button type="button" class="text-button" data-act="@A@" data-id="${esc(cur)}">Unir</button></div>`;
  const genRow = sp => `<div class="cat-row" style="--cc:${spaceColor(sp)}"><i class="cat-dot"></i><div class="cat-name"><b>${esc(sp.name)}</b><small>${esc(useG(sp))}${isWorkSpace(sp) ? ' · cuenta como trabajo' : ''}${taskCatHidden(sp.id) ? ' · oculta en Mis tareas' : ''}</small></div><button class="text-button tiny" data-act="cat-vis" data-id="${esc(sp.id)}">${taskCatHidden(sp.id) ? 'Mostrar en tareas' : 'Ocultar en tareas'}</button><button class="icon-btn" data-act="cat-edit" data-id="${esc(sp.id)}" aria-label="Editar ${esc(sp.name)}">✎</button></div>
    ${same(ui.catEdit, sp.id) ? `<form class="space-edit" data-form="cat-edit-form" data-id="${esc(sp.id)}"><input class="field" name="name" value="${esc(sp.name)}" required maxlength="40" aria-label="Nombre">
      <div class="edit-line">${colorField('color', spaceColor(sp))}<label class="check"><input type="checkbox" name="work"${isWorkSpace(sp) ? ' checked' : ''}> Cuenta como trabajo</label></div>
      ${gen.length > 1 ? mergeSel(gen.map(x => [x.id, x.name]), sp.id).replace('@A@', 'cat-merge') : ''}
      <div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="cat-edit" data-id="${esc(sp.id)}">Cancelar</button><span class="grow"></span><button type="button" class="text-button danger" data-act="del-space" data-id="${esc(sp.id)}">Eliminar</button></div></form>` : ''}`;
  const hobRow = c => `<div class="cat-row" style="--cc:${catColor(c)}"><i class="cat-dot"></i><div class="cat-name"><b>${esc(c)}</b><small>${(n => n + (n === 1 ? ' hobby' : ' hobbies'))(data.activities.filter(a => a.stack === c).length)}</small></div><button class="icon-btn" data-act="cat-edit" data-id="h:${esc(c)}" aria-label="Editar ${esc(c)}">✎</button></div>
    ${same(ui.catEdit, 'h:' + c) ? `<form class="space-edit" data-form="hcat-edit-form" data-id="${esc(c)}">${c === REST_CAT ? `<p class="muted tiny">«${REST_CAT}» es especial: solo puedes cambiarle el color.</p><input type="hidden" name="name" value="${esc(c)}">` : `<input class="field" name="name" value="${esc(c)}" required maxlength="40" aria-label="Nombre">`}
      <div class="edit-line">${colorField('color', catColor(c), 'pastel')}</div>
      ${c !== REST_CAT && hob.length > 2 ? mergeSel(hob.filter(x => x !== REST_CAT).map(x => [x, x]), c).replace('@A@', 'hcat-merge').replace(/data-id="[^"]*"/, `data-id="${esc(c)}"`) : ''}
      <div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="cat-edit" data-id="h:${esc(c)}">Cancelar</button><span class="grow"></span>${c !== REST_CAT ? `<button type="button" class="text-button danger" data-act="hcat-del" data-id="${esc(c)}">Eliminar</button>` : ''}</div></form>` : ''}`;
  const genBase = `<div class="cat-row" style="--cc:${spaceColor(null)}"><i class="cat-dot"></i><div class="cat-name"><b>${esc(generalName())}</b><small>Tareas sin categoría${taskCatHidden('') ? ' · oculta en Mis tareas' : ''}</small></div><button class="text-button tiny" data-act="cat-vis" data-id="general">${taskCatHidden('') ? 'Mostrar en tareas' : 'Ocultar en tareas'}</button><button class="icon-btn" data-act="cat-edit" data-id="general" aria-label="Editar ${esc(generalName())}">✎</button></div>
    ${same(ui.catEdit, 'general') ? `<form class="space-edit" data-form="cat-edit-form" data-id="general"><input class="field" name="name" value="${esc(generalName())}" required maxlength="40" aria-label="Nombre"><div class="edit-line">${colorField('color', spaceColor(null))}</div><div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="cat-edit" data-id="general">Cancelar</button></div></form>` : ''}`;
  return dayCatsPanel() + `<section class="panel"><h2>Categorías generales</h2><p class="muted tiny">Son las mismas en toda la app: tus tareas, los planes del calendario y los gastos.</p>
    <div class="cat-list">${[...gen.map(sp => [sp.name, genRow(sp)]), [generalName(), genBase]].sort((x, y) => x[0].localeCompare(y[0], 'es')).map(x => x[1]).join('') || '<p class="empty small">Todavía no tienes ninguna.</p>'}</div>
    <form class="form-row cat-new" data-form="cat-new-form"><input class="field" name="name" placeholder="Nueva categoría (Ej. Belleza)" required maxlength="40" aria-label="Nueva categoría">${colorField('color', SPACE_COLORS[gen.length % SPACE_COLORS.length])}<label class="check"><input type="checkbox" name="work"> Trabajo</label><button class="primary small">Añadir</button></form></section>
    <section class="panel"><h2>Categorías de hobbies</h2><p class="muted tiny">Agrupan tus hobbies. Si le pones a una el nombre de otra, se unen.</p><div class="cat-list">${hob.map(hobRow).join('')}</div></section>`;
}
function settingsSection(k) {
  if (k === 'account') return `<section class="panel" id="account-panel">${accountInner()}</section>
    <section class="panel"><h2>Copia de seguridad</h2>
      <div class="card-actions"><button class="primary" data-act="export">Exportar mis datos</button>
      <label class="primary file-btn">Importar copia<input type="file" id="import" accept="application/json" hidden></label></div></section>
    <section class="panel"><h2>Copias automáticas</h2><div class="card-actions"><button type="button" class="primary small" data-act="snap-now">Hacer copia ahora</button></div><p class="muted tiny">Este dispositivo guarda una copia al día y otra antes de cada fusión con la nube. Si algo desaparece, restaura una.</p>
      ${snapList().length ? `<ul class="snap-list">${[...snapList()].reverse().map(x => { let n = 0; try { const o = JSON.parse(x.json); n = (o.tasks || []).length; } catch { } return `<li><div><b>${new Date(x.t).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b><small><span>${esc(x.why)}</span> · <span>${n} tareas</span></small></div><button type="button" class="text-button" data-act="snap-restore" data-id="${x.t}">Restaurar</button></li>`; }).join('')}</ul>` : '<p class="empty">Aún no hay copias.</p>'}</section>
    <section class="panel"><h2>Tus datos son tuyos</h2>
      <p class="muted">Sin cuenta, todo se queda en este dispositivo. Con Google, se guarda en tu espacio privado y solo tú puedes verlo. <a href="privacidad.html" target="_blank" rel="noopener">Leer la política de privacidad</a></p></section>`;
  if (k === 'look') return `<section class="panel"><h2>${LANG === 'en' ? 'Language' : 'Idioma'} · ${LANG === 'en' ? 'Idioma' : 'Language'}</h2>
      <div class="theme-grid lang-grid">${[['es', 'Español'], ['en', 'English']].map(([id, n]) => `<button type="button" class="theme-card${LANG === id ? ' on' : ''}" data-act="set-lang" data-id="${id}" aria-pressed="${LANG === id}"><b>${n}</b></button>`).join('')}</div></section>
    <section class="panel"><h2>Tema</h2>
      <div class="theme-grid">${[...Object.keys(THEMES), 'auto'].map(id => { const cur = (data.settings.theme || 'galaxia') === id, tk = themeTokens(id === 'auto' ? seasonOf(new Date()) : id, false), th = THEMES[id] || { name: 'Según la estación', note: 'Cambia sola con el año' }; return `<button type="button" class="theme-card${cur ? ' on' : ''}" data-act="set-theme" data-id="${id}" aria-pressed="${cur}"><span class="theme-sw"><i style="background:${tk['--g1']}"></i><i style="background:${tk['--g3']}"></i><i style="background:${tk['--accent']}"></i><i style="background:${tk['--butter']}"></i></span><b>${th.name}</b><small>${th.note}</small></button>`; }).join('')}</div></section>
    <section class="panel"><h2>Tipografía</h2>
      <div class="theme-grid lang-grid">${[['patrick', 'Patrick Hand', "'PatrickHand'"], ['nunito', 'Nunito', "'Nunito'"], ['lora', 'Lora', "'Lora'"], ['caveat', 'Caveat', "'Caveat'"]].map(([id, n, ff]) => `<button type="button" class="theme-card font-card${(data.settings.font || 'patrick') === id ? ' on' : ''}" style="--fc:${ff}" data-act="set-font" data-id="${id}" aria-pressed="${(data.settings.font || 'patrick') === id}"><b>${n}</b><small>Tu vida. Tu universo.</small></button>`).join('')}</div></section>
    <section class="panel"><h2>Aspecto</h2>
      <form id="theme-form" class="form-row"><select name="mode" aria-label="Aspecto">${[['auto', 'Automático (según la hora)'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k2, n]) => `<option value="${k2}"${(data.settings.mode || 'auto') === k2 ? ' selected' : ''}>${n}</option>`).join('')}</select></form></section>`;
  if (k === 'prefs') return `<section class="panel"><h2>Aviso para descansar</h2>
      <form id="wd-form" class="form-row"><label class="check"><input type="checkbox" name="on"${windDown().on ? ' checked' : ''}> Avisarme</label><input class="field" name="time" type="time" value="${windDown().time}" aria-label="Hora del aviso"><button class="primary small">Guardar</button></form></section>
    <section class="panel"><h2>Tareas completadas</h2>
      <form id="purge-form" class="form-row"><select name="days" aria-label="Borrar completadas">${[[0, 'No borrar nunca'], [15, 'Borrar a los 15 días'], [30, 'Borrar a los 30 días'], [60, 'Borrar a los 60 días'], [90, 'Borrar a los 90 días']].map(([v, n]) => `<option value="${v}"${(+data.settings.purgeDays || 0) === v ? ' selected' : ''}>${n}</option>`).join('')}</select><button class="primary small">Guardar</button></form></section>
    <section class="panel"><h2>Tickets</h2><p class="muted tiny">Por defecto, las fotos y los PDF de tus tickets se quedan solo en este dispositivo. Si lo activas, también se guardan en tu espacio privado de la nube para verlos en otros dispositivos.</p>
      <label class="check"><input type="checkbox" ${data.settings.tkCloud ? 'checked' : ''} data-act="tk-cloud-toggle"> Guardar mis tickets también en la nube</label></section>
    <section class="panel"><h2>Precios</h2>
      <form id="exp-settings-form" class="form-row"><label class="check"><input type="checkbox" name="prices"${showPrice() ? ' checked' : ''}> Mostrar el precio de los planes en Mi día y en Mis planes</label><button class="primary small">Guardar</button></form></section>`;
  if (k === 'tasks') return `<section class="panel"><h2>Cómo ver mis tareas</h2>
      <div class="theme-grid lang-grid">${[['spaces', 'Por categoría'], ['days', 'Por día']].map(([id, n]) => `<button type="button" class="theme-card${ui.taskView === id ? ' on' : ''}" data-act="task-view" data-id="${id}" aria-pressed="${ui.taskView === id}"><b>${n}</b></button>`).join('')}</div></section>
    <section class="panel"><h2>Orden de las categorías</h2><p class="muted tiny">Arrastra ⋮⋮ para elegir en qué orden aparecen en Mis tareas. Para ocultar o cambiar colores, ve a <button type="button" class="text-button" data-act="open-cats">Categorías</button>.</p>
      <div class="ord-list" data-ro="spaces">${orderedSpaces().map(sp => `<div class="ord-row" data-ro-item="${esc(sp.id)}" style="--cc:${spaceColor(sp)}"><span class="grip" data-ro-grip aria-label="Arrastrar">⋮⋮</span><i class="cat-dot"></i><b>${esc(sp.name)}</b>${moveBtns()}</div>`).join('')}</div>
      <div class="card-actions"><button type="button" class="text-button" data-act="space-az">Orden A–Z</button></div></section>`;
  if (k === 'hobbies') return `<section class="panel"><h2>Cómo ver mis hobbies</h2>
      <div class="theme-grid lang-grid">${[['shelf', 'Estantería'], ['list', 'Lista']].map(([id, n]) => `<button type="button" class="theme-card${hobbyView() === id ? ' on' : ''}" data-act="hview" data-id="${id}" aria-pressed="${hobbyView() === id}"><b>${n}</b></button>`).join('')}</div></section>
    <section class="panel"><h2>Categorías de hobbies</h2><p class="muted tiny">Orden, colores y categorías visibles.</p><div class="card-actions"><button type="button" class="primary small" data-act="open-cats">Gestionar categorías</button></div></section>`;
  if (k === 'progress') return `<section class="panel"><h2>Qué ves arriba en Mi progreso</h2><p class="muted tiny">Lo que desmarques pasa a «Más estadísticas».</p>
      <div class="theme-grid lang-grid">${PROG_SECS.map(([id, n]) => `<button type="button" class="theme-card${progTop(id) ? ' on' : ''}" data-act="prog-top" data-id="${id}" aria-pressed="${progTop(id)}"><b>${n}</b></button>`).join('')}</div></section>`;
  if (k === 'calendar') return `<section class="panel"><h2>Mi calendario</h2><p class="muted tiny">El botón «Añadir al calendario» de tus planes y tareas usará el que elijas. Con Apple se descarga un archivo con el aviso incluido. Con Google se abre Google Calendar, donde el aviso lo eliges tú.</p>
      <div class="theme-grid lang-grid">${[['apple', 'Calendario de Apple'], ['google', 'Google Calendar']].map(([id, n]) => `<button type="button" class="theme-card${calApp() === id ? ' on' : ''}" data-act="set-calapp" data-id="${id}" aria-pressed="${calApp() === id}"><b>${n}</b></button>`).join('')}</div></section>
    <section class="panel"><h2>Avisos</h2><p class="muted tiny">Cuando añades un plan a tu Calendario, este es el aviso que lleva. Lo hace sonar el propio iPhone o Mac, aunque Planet Me esté cerrada.</p>
      <div class="theme-grid lang-grid">${[['', 'Sin aviso'], ['0', 'A la hora'], ['10', '10 minutos antes'], ['30', '30 minutos antes'], ['60', '1 hora antes'], ['1440', '1 día antes']].map(([id, n]) => `<button type="button" class="theme-card${icsAlarm() === id ? ' on' : ''}" data-act="set-alarm" data-id="${id}" aria-pressed="${icsAlarm() === id}"><b>${n}</b></button>`).join('')}</div></section>
    <section class="panel"><h2>Llevar todo al Calendario</h2><p class="muted tiny">Descarga un archivo con todos tus planes futuros. Ábrelo y pulsa «Añadir todos»: si lo repites más adelante, se actualizan en vez de duplicarse. Es una copia en un sentido: lo que cambies después en el Calendario no vuelve a Planet Me.</p>
      <label class="check"><input type="checkbox" ${data.settings.icsTasks !== false ? 'checked' : ''} data-act="ics-tasks-toggle"> Incluir también mis tareas con fecha</label>
      <div class="card-actions"><button type="button" class="primary small" data-act="ics-all">Descargar mis planes (.ics)</button></div></section>`;
  if (k === 'countdown') return cdSettings();
  if (k === 'shop') return shopSettings();
  if (k === 'cats') return catsPanel();
  if (k === 'guide') return helpPanel();
  if (k === 'intro') return `<section class="panel"><h2>Repasar la configuración inicial</h2><p class="muted">Vuelve a elegir tu perfil, tu horario y tus categorías. No borra nada.</p>
      <div class="form-actions"><button class="primary small" data-act="onb-restart">Repasar ahora</button></div></section>`;
  return '';
}
function renderSettings() {
  const sec = SET_BLOCKS.find(b => b[0] === ui.settingsSec), S = window.LifeSync && window.LifeSync.state, signed = !!(S && S.user);
  if (sec) { $('#app').innerHTML = `<button class="text-button back-btn" data-act="settings-sec" data-id="">‹ Ajustes</button>` + head(sec[1]) + settingsSection(sec[0]); return; }
  $('#app').innerHTML = `<button class="text-button back-btn" data-act="settings-back">‹ Volver</button>` + head('Ajustes') + `
    <p class="eyebrow set-sub">PERSONALIZA TU ESPACIO</p>
    <div class="set-blocks">${SET_BLOCKS.filter(b => b[0] !== 'shop' || promoAny()).map(([k, t, d]) => `<button type="button" class="set-block" data-act="settings-sec" data-id="${k}"><span><b>${t}</b><small>${d}</small></span><i aria-hidden="true">›</i></button>`).join('')}</div>
    <div class="zona-cuenta"><p class="eyebrow set-sub">ZONA DE CUENTA</p>
    <div class="set-blocks danger-zone">${signed ? '<button type="button" class="set-block" data-act="sync-signout"><span><b>Cerrar sesión</b></span><i aria-hidden="true">›</i></button>' : ''}<button type="button" class="set-block danger" data-act="wipe-all"><span><b>Borrar mis datos</b><small>${signed ? 'De este dispositivo y de tu cuenta en la nube' : 'De este dispositivo'}. No se puede deshacer.</small></span><i aria-hidden="true">›</i></button></div></div>`;
}
