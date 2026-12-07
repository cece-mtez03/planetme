'use strict';
/* ---------- Mi espacio ---------- */
function dumpRow(d) {
  return `<div class="item dump-item"><div class="task-main"><span>${esc(d.text)}</span><div class="meta"><span class="meta-t">${fmtDate(d.created.slice(0, 10))}</span></div></div>
    <div class="dump-actions"><select aria-label="Espacio de la tarea"><option value="">${esc(generalName())}</option>${data.spaces.map(sp => `<option value="${esc(sp.id)}">${esc(sp.name)}</option>`).join('')}</select>
      <button class="text-button" data-act="dump-to-task" data-id="${esc(d.id)}">→ Tarea</button>
      <button class="icon-btn" data-act="del-dump" data-id="${esc(d.id)}" aria-label="Borrar idea">×</button></div></div>`;
}
function accountInner() {
  const S = window.LifeSync && window.LifeSync.state;
  const top = '<p class="eyebrow">CUENTA</p><h2>Tu cuenta y sincronización</h2>';
  if (S && S.loading) return top + '<p class="muted">Comprobando tu cuenta…</p>';
  if (!S || !S.configured) return top + '<p class="muted">La sincronización entre dispositivos todavía no está activada: tus datos se guardan solo en este dispositivo.</p>';
  if (!S.ready) return top + `<p class="muted">${esc(S.error || 'No se ha podido conectar con el servicio de Google.')} Tus datos siguen guardados en este dispositivo.</p>`;
  const err = (S.error ? `<p class="note warn">${esc(S.error)}</p>` : '') + (S.info ? `<p class="note">${esc(S.info)}</p>` : '');
  if (!S.user) return top + `<p class="muted">Entra con Google para tener tus tareas, hobbies y calendario en todos tus dispositivos.</p>
    <button class="primary" data-act="sync-signin">Entrar con Google</button>${err}`;
  const stat = S.status === 'syncing' ? 'Sincronizando…' : S.status === 'offline' ? 'Sin conexión: los cambios se subirán al volver.'
    : S.status === 'error' ? 'No se ha podido sincronizar.' : S.lastSync ? `Sincronizado a las ${hm(new Date(S.lastSync))}` : 'Conectado';
  const conflict = S.conflict ? `<div class="note"><b>Hay datos distintos en la nube y en este dispositivo.</b> ¿Qué quieres hacer? (Se guarda antes una copia de seguridad de lo de este dispositivo.)</div>
    <div class="conflict-actions"><button class="primary" data-act="sync-resolve" data-id="merge">Combinar ambos</button>
    <button class="text-button" data-act="sync-resolve" data-id="cloud">Usar los de la nube</button>
    <button class="text-button" data-act="sync-resolve" data-id="local">Usar los de este dispositivo</button></div>` : '';
  return top + `<div class="account-user">${S.user.photo ? `<img src="${esc(S.user.photo)}" alt="" referrerpolicy="no-referrer">` : ''}
      <div><b>${esc(S.user.name || 'Tu cuenta')}</b><small>${esc(S.user.email)}</small></div></div>
    <p class="muted">${stat}</p>${conflict}${err}
    <div class="card-actions"><button class="text-button" data-act="sync-signout">Cerrar sesión</button>
      <button class="text-button danger" data-act="sync-delete">Borrar mis datos de la nube</button></div>`;
}
window.addEventListener('lifesync', () => {
  const el = $('#account-panel'); if (el) el.innerHTML = accountInner();
  renderTopAccount();
  if (ui.view === 'today') renderHome();
});
/* Memoria de cada lista: lo que has apuntado antes en ESA lista (sin plantillas ni mezclar listas) */
const liKey = t => String(t).trim().toLowerCase();
function listMemory(l) { // [{t, n}] de más a menos repetido; incluye lo borrado y lo ya hecho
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
function listCard(l) {
  const ideas = ui.listIdeas && ui.listIdeas[l.id] ? listIdeas(l) : null;
  const ideasHtml = ideas ? `<div class="list-ideas">${ideas.length ? ideas.map(t => `<button type="button" class="chip" data-act="list-idea" data-id="${esc(l.id)}" data-text="${esc(t)}">＋ ${esc(t)}</button>`).join('') : '<p class="tiny">Todavía no hay nada que repetir. Según apuntes cosas aquí, las recordaré.</p>'}</div>` : '';
  const open = l.items.filter(i => !i.done).length;
  return `<article class="stack-card list-card"><div class="space-top"><h3>${esc(l.name)}</h3><span class="tiny">${open}/${l.items.length}</span>
    <button class="text-button" data-act="list-rename" data-id="${esc(l.id)}">Renombrar</button><button class="icon-btn" data-act="list-del" data-id="${esc(l.id)}" aria-label="Eliminar lista">×</button></div>
    ${l.items.map(i => `<div class="list-item${i.done ? ' done' : ''}"><input type="checkbox" data-listitem="${esc(l.id)}|${esc(i.id)}"${i.done ? ' checked' : ''} aria-label="${esc(i.text)}"><span>${esc(i.text)}</span><button class="icon-btn" data-act="list-item-del" data-id="${esc(l.id)}|${esc(i.id)}" aria-label="Quitar">×</button></div>`).join('')}
    <form data-form="list-item-form" data-id="${esc(l.id)}" class="form-row"><input class="field" name="text" placeholder="Añadir…" required autocomplete="off" list="dl-${esc(l.id)}" aria-label="Añadir a ${esc(l.name)}"><datalist id="dl-${esc(l.id)}">${listHistory(l).map(t => `<option value="${esc(t)}">`).join('')}</datalist><button class="primary small">＋</button></form>
    <button type="button" class="text-button" data-act="list-ideas" data-id="${esc(l.id)}">${ideas ? '▾ Ocultar' : '↺ Lo de siempre'}</button>${l.items.length ? `<button type="button" class="text-button" data-act="list-tpl-save" data-id="${esc(l.id)}">▤ Guardar como plantilla</button>` : ''}${ideasHtml}</article>`;
}
function renderExpenses() { $('#app').innerHTML = head('Mis gastos', 'Lo que gastas, sin complicarte.') + expensesPanel(); }
function renderSpace() {
  const items = [...data.dump].sort((a, b) => b.created.localeCompare(a.created));
  const note = ui.dumpNote; ui.dumpNote = '';
  $('#app').innerHTML = head('Mi espacio', 'Lo que aún no es una tarea: apúntalo y decide después.') + `
    <section class="panel"><p class="eyebrow">VOLCADO MENTAL</p><h2>Vuelca tu cabeza ${ask('Escribe sin ordenar lo que te ronde: pendientes, ideas, preocupaciones. Una por línea. Luego decides qué pasa a tus tareas.')}</h2>
      <form id="dump-form" class="dump-form"><textarea class="field" name="text" rows="4" placeholder="Ej.&#10;Llamar al fontanero&#10;Mirar vuelos para el viaje&#10;Preparar el índice del TFM" required></textarea>
        <button class="primary">Guardar</button></form>
      ${note ? `<p class="note">${esc(note)}</p>` : ''}
      ${items.length ? `<div class="dump-list">${items.map(dumpRow).join('')}</div>` : '<p class="empty">Nada por aquí. Cuando se te ocurra algo, apúntalo.</p>'}
    </section>
    <section class="panel"><p class="eyebrow">LISTAS</p><h2>Mis listas ${ask('Para lo que no es una tarea: películas por ver, ideas de regalo, sitios que visitar…')}</h2>
      <form id="list-form" class="form-row"><input class="field" name="name" placeholder="Nombre de la lista (Ej. Películas por ver)" required><button class="primary">Crear lista</button></form>
      ${userListTpls().length ? `<div class="chips list-starters"><span class="tiny">O empieza desde una plantilla tuya:</span>${userListTpls().map(t => `<span class="tpl-chip"><button type="button" class="chip" data-act="list-tpl-use" data-id="${esc(t.id)}">${esc(t.name)} · ${t.items.length}</button><button type="button" class="icon-btn" data-act="ltpl-del" data-id="${esc(t.id)}" aria-label="Borrar plantilla ${esc(t.name)}">×</button></span>`).join('')}</div>` : ''}
      ${data.lists.length ? `<div class="stack-grid lists-grid">${data.lists.map(listCard).join('')}</div>` : '<p class="empty">Aún no tienes listas. Crea la primera: películas por ver, regalos, sitios que visitar…</p>'}
    </section>`;
}
function renderSettings() {
  $('#app').innerHTML = `<button class="text-button back-btn" data-act="settings-back">‹ Volver</button>` + head('Ajustes', 'Tu cuenta, el aspecto de la app y tus datos.') + `
    <section class="panel" id="account-panel">${accountInner()}</section>
    <section class="panel"><p class="eyebrow">APARIENCIA</p><h2>Tu ambiente ${ask('Los colores cambian solos con la estación y el momento del día. Si prefieres, fija uno. El interruptor de arriba cambia entre claro y oscuro.')}</h2>
      <form id="theme-form" class="form-row">
        <select name="season" aria-label="Estación"><option value="auto">Estación: automática</option>${Object.keys(SEASONS).map(k => `<option value="${k}"${data.settings.season === k ? ' selected' : ''}>${SEASONS[k].name}</option>`).join('')}</select>
        <select name="phase" aria-label="Momento del día"><option value="auto">Momento: automático</option>${[['manana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']].map(([k, n]) => `<option value="${k}"${data.settings.phase === k ? ' selected' : ''}>${n}</option>`).join('')}</select>
      </form></section>
    <section class="panel"><p class="eyebrow">DESCONECTAR</p><h2>Aviso para descansar ${ask('A la hora que elijas, Mi día te invita a bajar el ritmo.')}</h2>
      <form id="wd-form" class="form-row"><label class="check"><input type="checkbox" name="on"${windDown().on ? ' checked' : ''}> Avisarme</label><input class="field" name="time" type="time" value="${windDown().time}" aria-label="Hora del aviso"><button class="primary small">Guardar</button></form></section>
    <section class="panel"><p class="eyebrow">TAREAS</p><h2>Tareas completadas ${ask('Se ocultan en «Completadas» y puedes verlas. Si quieres, se borran solas pasado un tiempo; tus estrellas y tu Tracker no pierden nada.')}</h2>
      <form id="purge-form" class="form-row"><select name="days" aria-label="Borrar completadas">${[[0, 'No borrar nunca'], [15, 'Borrar a los 15 días'], [30, 'Borrar a los 30 días'], [60, 'Borrar a los 60 días'], [90, 'Borrar a los 90 días']].map(([v, n]) => `<option value="${v}"${(+data.settings.purgeDays || 0) === v ? ' selected' : ''}>${n}</option>`).join('')}</select><button class="primary small">Guardar</button></form></section>
    <section class="panel"><p class="eyebrow">INTRODUCCIÓN</p><h2>Repasar la configuración inicial ${ask('Vuelves a ver las preguntas de bienvenida. No se borra nada de lo que ya tienes.')}</h2>
      <div class="form-actions"><button class="primary small" data-act="onb-restart">Repasar ahora</button></div></section>
    <section class="panel"><p class="eyebrow">DATOS</p><h2>Copia de seguridad ${ask('Tus datos se guardan en este dispositivo y, si entras con Google, también en tu cuenta. Aquí puedes llevarte una copia o recuperarla.')}</h2>
      <div class="card-actions"><button class="primary" data-act="export">Exportar mis datos</button>
      <label class="primary file-btn">Importar copia<input type="file" id="import" accept="application/json" hidden></label></div></section>
    <section class="panel"><h2>Gastos ${ask('Los precios de tus planes siempre se ven en Mis gastos. Aquí eliges si también salen en Mi día y en la lista de Mis planes.')}</h2>
      <form id="exp-settings-form" class="form-row"><label class="check"><input type="checkbox" name="prices"${showPrice() ? ' checked' : ''}> Mostrar el precio de los planes en Mi día y en Mis planes</label><button class="primary small">Guardar</button></form></section>
    <section class="panel danger-zone"><h2>Borrar mis datos ${ask('Elimina todo lo que Planet Me guarda de ti: en este dispositivo y, si has entrado con Google, también en la nube. No se puede deshacer, así que exporta antes una copia si quieres conservarla.')}</h2>
      <p class="muted">${window.LifeSync && window.LifeSync.state.user ? 'Se borrará todo de este dispositivo y de tu cuenta en la nube.' : 'Se borrará todo de este dispositivo.'} No se puede deshacer.</p>
      <div class="card-actions"><button class="text-button danger" data-act="wipe-all">Borrar mis datos…</button></div></section>
    <section class="panel"><p class="eyebrow">AYUDA</p><h2>Cómo funciona Planet Me</h2>
      <details class="sugg-more"><summary>Ver la guía rápida</summary>
        <ul class="help-list">
          <li><b>Apuntar algo rápido:</b> el botón ＋ (en el móvil, abajo a la derecha). Una cosa por línea, como idea o como tarea.</li>
          <li><b>Colocar una tarea en tu día:</b> en Mi día, pulsa «＋» en la tarea y elige la hora. Si te pasas, mueve el plan a mañana con «→ mañana».</li>
          <li><b>Fijar tu horario:</b> en Mi calendario, «⚙ Mi horario». Abre «Trabajo», «Comida»… y elige las horas de cada día con los desplegables.</li>
          <li><b>Marcar un festivo:</b> en Mi calendario, marca un día como libre. Ese día no cuenta tu trabajo.</li>
          <li><b>Tareas:</b> por espacio o por día. Las completadas se ocultan y las ves en «Completadas». Pueden repetirse.</li>
          <li><b>Hobbies y descanso:</b> por categorías. «Descanso» es tu categoría para parar sin culpa. Dentro están el Tracker y Mi cielo.</li>
          <li><b>Mi cielo:</b> ganas estrellas con tareas, hobbies y descansos. Nunca se pierden.</li>
          <li><b>Mi espacio:</b> tu volcado mental, tus listas libres.</li>
          <li><b>Quitar algo habitual solo un día:</b> toca el bloque en el calendario (o «No hoy» en Mi día). El resto de la semana sigue igual.</li>
          <li><b>Gastos:</b> ponle categoría y precio a un plan al editarlo, o apunta uno suelto con ＋ Apuntar → Gasto («café 2,50»). Los verás por mes en Mis gastos.</li>
          <li><b>Desconectar:</b> a la hora que elijas, Mi día te invita a descansar.</li>
          <li><b>Deshacer:</b> si borras algo sin querer, pulsa «Deshacer» en el aviso.</li>
        </ul></details></section>
    <section class="panel"><p class="eyebrow">PRIVACIDAD</p><h2>Tus datos son tuyos</h2>
      <p class="muted">Sin cuenta, todo se queda en este dispositivo. Con Google, se guarda en tu espacio privado y solo tú puedes verlo. <a href="privacidad.html" target="_blank" rel="noopener">Leer la política de privacidad</a></p></section>`;
}
