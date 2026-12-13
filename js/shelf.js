'use strict';
/* ---------- Estantería de hobbies ----------
   Cada hobby es un objeto dibujado (SVG) sobre un estante; al pulsarlo se abre su tarjeta. */
// clases de color: a = principal, b = claro, c = oscuro, k = tinta, w = marfil, g = verde fijo, s = contorno
const OBJ = {
  books: ['Libros', '<rect class="a s" x="9" y="22" width="12" height="35" rx="2"/><rect class="b s" x="22" y="12" width="13" height="45" rx="2"/><rect class="c s" x="36" y="24" width="11" height="33" rx="2"/><g transform="rotate(14 54 57)"><rect class="a s" x="49" y="20" width="9" height="37" rx="2"/></g><path class="s" fill="none" d="M12 31h6M25 22h7M39 33h5"/>'],
  easel: ['Caballete', '<path class="s" fill="none" d="M20 58l9-20M44 58l-9-20M32 42v16"/><rect class="w s" x="12" y="8" width="40" height="32" rx="2"/><circle class="a" cx="25" cy="19" r="4"/><path class="c" d="M15 38l11-13 8 9 6-6 9 10z"/>'],
  pad: ['Videojuegos', '<rect class="a s" x="5" y="20" width="54" height="28" rx="14"/><path class="w" d="M16 30h4v-4h4v4h4v4h-4v4h-4v-4h-4z"/><circle class="b s" cx="43" cy="30" r="3.4"/><circle class="b s" cx="50" cy="37" r="3.4"/>'],
  guitar: ['Guitarra', '<g transform="rotate(38 32 32)"><rect class="c s" x="29" y="1" width="6" height="28" rx="1.5"/><rect class="k" x="27.500" y="-1" width="9" height="8" rx="2"/><path class="a s" d="M32 22c-8 0-10 5-9 9-5 3-8 8-6 13 2 6 9 8 15 8s13-2 15-8c2-5-1-10-6-13 1-4-1-9-9-9z"/><circle class="k" cx="32" cy="40" r="4.500"/></g>'],
  note: ['Música', '<path class="s" fill="none" d="M24 46V14l26-6v32"/><ellipse class="a s" cx="17" cy="47" rx="8" ry="6"/><ellipse class="a s" cx="43" cy="41" rx="8" ry="6"/>'],
  phones: ['Podcast', '<path class="s" fill="none" d="M12 42v-8a20 20 0 0 1 40 0v8"/><rect class="a s" x="7" y="38" width="13" height="19" rx="5"/><rect class="a s" x="44" y="38" width="13" height="19" rx="5"/>'],
  plant: ['Planta', '<path class="a s" d="M20 40h24l-3 18H23z"/><path class="g s" d="M32 40C32 28 22 22 14 22c0 10 8 18 18 18z"/><path class="g s" d="M32 40c0-14 8-24 18-26 0 12-8 24-18 26z"/><path class="s" fill="none" d="M32 40v-12"/>'],
  yarn: ['Ovillo', '<circle class="a s" cx="30" cy="36" r="20"/><path class="s" fill="none" d="M14 28c10 4 24 4 34-2M12 38c12 4 26 4 38-2M18 50c8 2 18 0 26-6"/><path class="s" fill="none" d="M46 54c8 0 12-6 10-12"/>'],
  puzzle: ['Puzle', '<path class="a s" d="M12 20h14a6 6 0 1 1 12 0h14v14a6 6 0 1 1 0 12v12H38a6 6 0 1 1-12 0H12V46a6 6 0 1 0 0-12z"/>'],
  camera: ['Cámara', '<rect class="a s" x="6" y="20" width="52" height="34" rx="6"/><path class="a s" d="M22 20l4-7h12l4 7"/><circle class="w s" cx="32" cy="37" r="11"/><circle class="c" cx="32" cy="37" r="6"/><circle class="b" cx="50" cy="27" r="2.500"/>'],
  weight: ['Pesas', '<rect class="a s" x="6" y="21" width="10" height="22" rx="3"/><rect class="a s" x="48" y="21" width="10" height="22" rx="3"/><rect class="b s" x="16" y="26" width="5" height="12" rx="1.500"/><rect class="b s" x="43" y="26" width="5" height="12" rx="1.500"/><rect class="c s" x="21" y="29.500" width="22" height="5" rx="2"/>'],
  shoe: ['Zapatilla', '<path class="a s" d="M6 44V22l9 7 8-8 9 8c8 3 18 5 26 12v3z"/><rect class="w s" x="4" y="44" width="56" height="9" rx="4.500"/><path class="s" fill="none" d="M20 26l3 5M27 27l3 5"/>'],
  mug: ['Taza', '<path class="a s" d="M12 24h32v20a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12z"/><path class="s" fill="none" d="M44 30h5a7 7 0 0 1 0 14h-6M22 8c-3 4 3 6 0 10M32 8c-3 4 3 6 0 10"/>'],
  clap: ['Cine', '<rect class="a s" x="8" y="28" width="48" height="28" rx="3"/><g transform="rotate(-9 8 26)"><rect class="k" x="8" y="14" width="48" height="11" rx="2"/><path class="sw" d="M19 14l-4 11M31 14l-4 11M43 14l-4 11"/></g><path class="w" d="M27 36l12 7-12 7z"/>'],
  tv: ['Tele', '<rect class="a s" x="6" y="12" width="52" height="34" rx="5"/><rect class="w" x="12" y="18" width="40" height="22" rx="2"/><path class="b" d="M12 18h40v8H12z"/><path class="s" fill="none" d="M24 56h16M32 46v10"/>'],
  book: ['Cuaderno', '<rect class="a s" x="12" y="8" width="36" height="48" rx="4"/><path class="s" fill="none" d="M20 8v48"/><path class="w" d="M26 19h16v3H26zM26 27h16v3H26zM26 35h10v3H26z"/><g transform="rotate(32 50 40)"><rect class="b s" x="47" y="20" width="7" height="30" rx="1"/><path class="k" d="M47 50h7l-3.500 7z"/></g>'],
  lotus: ['Loto', '<path class="a s" d="M32 12c9 7 10 18 0 30-10-12-9-23 0-30z"/><path class="b s" d="M30 42C22 40 14 32 12 22c10 0 18 6 18 20z"/><path class="b s" d="M34 42c8-2 16-10 18-20-10 0-18 6-18 20z"/><ellipse class="c s" cx="32" cy="52" rx="20" ry="5"/>'],
  chef: ['Cocina', '<path class="w s" d="M16 30a10 10 0 0 1 4-19 12 12 0 0 1 24 0 10 10 0 0 1 4 19v16H16z"/><rect class="a s" x="16" y="44" width="32" height="11" rx="2"/>'],
  globe: ['Idiomas', '<circle class="a s" cx="32" cy="29" r="20"/><path class="s" fill="none" d="M12 29h40M32 9c-10 12-10 28 0 40M32 9c10 12 10 28 0 40"/><path class="c s" d="M22 53h20l3 6H19z"/>'],
  bike: ['Bici', '<circle class="w s" cx="14" cy="42" r="11"/><circle class="w s" cx="50" cy="42" r="11"/><path class="s" fill="none" d="M14 42l11-19h16l9 19M25 23l9 19H14M22 17h9M41 23l-3-7h7"/><circle class="a" cx="34" cy="42" r="3.500"/>'],
  dice: ['Dados', '<rect class="w s" x="8" y="12" width="36" height="36" rx="7"/><circle class="a" cx="19" cy="23" r="3.200"/><circle class="a" cx="26" cy="30" r="3.200"/><circle class="a" cx="33" cy="37" r="3.200"/><g transform="rotate(14 47 46)"><rect class="a s" x="36" y="34" width="22" height="22" rx="5"/><circle class="w" cx="43" cy="41" r="2.400"/><circle class="w" cx="51" cy="49" r="2.400"/></g>'],
  hills: ['Montaña', '<circle class="b" cx="48" cy="15" r="6"/><path class="a s" d="M3 54L23 18l13 21 8-12 17 27z"/><path class="w" d="M23 18l-6 11 6-3 5 4z"/>'],
  moon: ['Luna', '<path class="a s" d="M42 8a24 24 0 1 0 14 40A20 20 0 0 1 42 8z"/><path class="b" d="M16 12l2 4 4 1-4 1-2 4-2-4-4-1 4-1zM50 46l1.500 3 3 1-3 1-1.500 3-1.500-3-3-1 3-1z"/>'],
  star: ['Estrella', '<path class="a s" d="M32 5l8 16.500 18 2.500-13 12.500 3 18L32 46l-16 8.500 3-18L6 24l18-2.500z"/>']
};
const OBJ_RULES = [ // palabras clave → objeto
  [/leer|libro|lectura|novela|comic|manga|murdle/, 'books'], [/colorear|dibujar|dibujo|pintar|pintura|acuarela|lettering|caligrafia|manualidad|collage|scrapbook/, 'easel'],
  [/videojuego|consola|switch|playstation|ps5|xbox|gaming|partida/, 'pad'], [/guitarra|ukelele|violin|bateria/, 'guitar'], [/piano|cantar|instrumento|musica|karaoke/, 'note'],
  [/podcast|audiolibro|escuchar/, 'phones'], [/jardin|plantas|huerto|regar/, 'plant'], [/tejer|ganchillo|crochet|bordar|coser|costura|macrame|punto de cruz|calceta/, 'yarn'],
  [/puzzle|rompecabezas|crucigrama|sudoku|murdoku|pasatiempo|sopa de letras/, 'puzzle'], [/fotografia|fotos|\bfoto\b/, 'camera'], [/gimnasio|\bgym\b|pesas|crossfit|entrenar/, 'weight'],
  [/correr|running|trotar|padel|tenis|futbol|baloncesto|escalada|nadar|natacion/, 'shoe'], [/ciclismo|bici/, 'bike'], [/\bcafe\b|amigos|quedar|llamar|te\b|infusion/, 'mug'],
  [/pelicula|\bpeli\b|cine|documental|serie|netflix|anime/, 'clap'], [/\btele\b|television|\btv\b|youtube|tiktok|redes sociales/, 'tv'], [/escribir|diario|journaling|poesia|relato|bullet/, 'book'],
  [/yoga|pilates|estiramiento|meditar|meditacion|mindfulness|respiracion|spa\b|masaje|skincare|mascarilla|autocuidado|bailar|baile|zumba/, 'lotus'], [/cocinar|cocina|reposteria|hornear|receta|tarta/, 'chef'],
  [/idioma|ingles|frances|aleman|italiano|duolingo|curso|aprender|estudiar/, 'globe'], [/juegos? de mesa|parchis|ajedrez|cartas|domino|dados/, 'dice'],
  [/senderismo|excursion|montana|\bruta\b|trekking|pasear|paseo|caminar|\bandar\b/, 'hills'], [/siesta|descansar|dormir/, 'moon']
];
const OBJ_COLORS = [['#E8C9BB', 'Melocotón'], ['#9289B5', 'Lavanda'], ['#A8C8B4', 'Salvia'], ['#9BB8D6', 'Cielo'], ['#EBD9A0', 'Mantequilla'], ['#D9A0B4', 'Rosa'], ['#F0A98C', 'Coral'], ['#7FA8A0', 'Menta']];
function objOf(a) {
  if (a.obj && OBJ[a.obj]) return a.obj;
  const n = norm(a.name || '');
  for (const [re, id] of OBJ_RULES) if (re.test(n)) return id;
  return a.stack === REST_CAT ? 'moon' : 'star';
}
function shadeHex(hex, amt) { // amt > 0 aclara hacia blanco, amt < 0 oscurece
  const n = parseInt(hex.slice(1), 16), t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  const ch = s => Math.round(((n >> s) & 255) + (t - ((n >> s) & 255)) * p);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
}
function objColor(a) { return /^#[0-9a-f]{6}$/i.test(a.ocolor || '') ? a.ocolor : catColor(a.stack); }
function objStyle(a) { const c = objColor(a); return `--oc:${c};--oc2:${shadeHex(c, .5)};--oc3:${shadeHex(c, -.28)}`; }
const objSvg = (id, cls = '') => `<svg class="ob ${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${(OBJ[id] || OBJ.star)[1]}</svg>`;
const hobbyView = () => { try { return localStorage.getItem('planetme-hview') === 'list' ? 'list' : 'shelf'; } catch (e) { return 'shelf'; } };

function objBtn(a) {
  const done = logsOf(a.id).some(l => l.date === today()), sel = same(ui.shelfSel, a.id);
  return `<button type="button" class="obj${sel ? ' sel' : ''}" style="${objStyle(a)}" data-act="shelf-pick" data-id="${esc(a.id)}" aria-pressed="${sel}" aria-label="${esc(a.name)}">${objSvg(objOf(a))}${done ? '<i class="obj-ok" aria-hidden="true">✓</i>' : ''}<span class="obj-lab">${esc(a.name)}</span></button>`;
}
function shelfSheet(a) {
  const wk = weekCount(a.id), g = goalOf(a), id = esc(a.id), ll = a.listId && byId(data.lists, a.listId);
  const it = pickItem(a, 'shelf'), editing = same(ui.editActivity, a.id), tn = logsOf(a.id).filter(l => l.date === today()).length;
  return `<div class="shelf-sheet" role="dialog" aria-label="${esc(a.name)}" style="${objStyle(a)}">
    <button type="button" class="sheet-x" data-act="shelf-close" aria-label="Cerrar">×</button>
    ${editing ? activityEditForm(a) : `
    <div class="sheet-head">${objSvg(objOf(a), 'big')}<div><h3>${esc(a.name)}</h3>
      <p>${esc(a.minutes)} min · Energía ${esc(a.energy.toLowerCase())}${g ? ` · objetivo ${g}/semana` : ''}</p>
      <p class="trk-line">Esta semana: ${wk}${g ? '/' + g : ''} · última vez: ${ago(lastDone(a.id))}${tn ? ` · hoy ✓${tn > 1 ? ' ×' + tn : ''}` : ''}</p></div></div>
    ${ll ? `<p class="sheet-item">${it ? `☰ <b>${esc(it.i.text)}</b> <button type="button" class="text-button" data-act="item-swap" data-id="i|shelf">🎲 Otra</button>` : `<span class="muted">☰ ${esc(ll.name)}: nada pendiente</span>`}
      <button type="button" class="chip list-chip" data-act="hobby-list" data-id="${id}" aria-expanded="${same(ui.hobbyList, a.id)}">Ver «${esc(ll.name)}» ${same(ui.hobbyList, a.id) ? '▴' : '▾'}</button></p>${same(ui.hobbyList, a.id) ? miniList(ll) : ''}` : ''}
    <div class="sheet-actions"><button type="button" class="primary small" data-act="plan-hobby-auto" data-id="${id}"${it ? ` data-item="${esc(it.l.id + '|' + it.i.id)}"` : ''}>▶ Hacer ahora</button><button type="button" class="primary small ghost" data-act="hobby-plan" data-id="${id}">▦ Agendar</button><button type="button" class="primary small ghost" data-act="log-hobby" data-id="${id}">✓ Hecho hoy</button></div>
    ${same(ui.hobbyPlan, a.id) ? hobbyPlanForm(a) : ''}
    <div class="sheet-more"><button type="button" class="text-button" data-act="edit-activity" data-id="${id}">✎ Editar</button><button type="button" class="text-button danger" data-act="del-activity" data-id="${id}">× Eliminar</button></div>`}
  </div>`;
}
function shelfHtml() {
  const per = window.innerWidth >= 760 ? 6 : 4;
  const out = orderedCats().map(cat => {
    const acts = data.activities.filter(a => a.stack === cat && hobbyVisible(a));
    if (!acts.length) return '';
    const rows = []; for (let i = 0; i < acts.length; i += per) rows.push(acts.slice(i, i + per));
    return `<section class="bc-sec" style="--cc:${catColor(cat)}"><h3 class="bc-title"><i></i>${esc(cat)}</h3><div class="bookcase">${rows.map(r => `<div class="shelf" style="--n:${per}">${r.map(objBtn).join('')}</div>`).join('')}</div></section>`;
  }).join('');
  const sel = byId(data.activities, ui.shelfSel);
  return `<div class="shelves">${out || (data.activities.length ? '<section class="panel"><p class="empty">No hay hobbies que coincidan.</p></section>' : '<section class="panel"><p class="empty">Tu estantería está vacía. Añade tu primer hobby aquí abajo y aparecerá como un objeto.</p></section>')}</div>${sel ? shelfSheet(sel) : ''}`;
}
function viewToggle() {
  const v = hobbyView();
  return `<div class="seg hseg view-toggle" role="group" aria-label="Vista">${[['shelf', 'Estantería'], ['list', 'Lista']].map(([k, n]) => `<button type="button" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}" data-act="hview" data-id="${k}">${n}</button>`).join('')}</div>`;
}
function objPicker(a) {
  const cur = objOf(a), col = /^#[0-9a-f]{6}$/i.test(a.ocolor || '') ? a.ocolor : '';
  return `<div class="fld span2"><span>Objeto en la estantería</span><div class="obj-pick">${Object.keys(OBJ).map(k => `<label class="op" style="--oc:#9289B5;--oc2:#c9c4dc;--oc3:#6a6290"><input type="radio" name="obj" value="${k}"${k === cur ? ' checked' : ''} aria-label="${esc(OBJ[k][0])}">${objSvg(k)}</label>`).join('')}</div></div>
    <div class="fld span2"><span>Color del objeto</span><div class="col-pick"><label class="cp auto"><input type="radio" name="ocolor" value=""${col ? '' : ' checked'} aria-label="Color de la categoría"><i style="background:${catColor(a.stack)}"></i><small>Como la categoría</small></label>${OBJ_COLORS.map(([c, n]) => `<label class="cp"><input type="radio" name="ocolor" value="${c}"${col.toLowerCase() === c.toLowerCase() ? ' checked' : ''} aria-label="${n}"><i style="background:${c}"></i></label>`).join('')}</div></div>`;
}
