'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const KEY = 'lifeos-v1'; // nombre interno antiguo: no cambiar, o se perderían los datos ya guardados
const DAY_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const ENERGY = ['Baja', 'Media', 'Alta'];
const COLORS = ['#d9e8d3', '#f3e2c7', '#e1dcef', '#f2d9d6', '#d3e6ea', '#eadfc9'];
const MIN_GAP = 30; // minutos mínimos para contar como hueco libre

const initial = {
  tasks: [],
  dump: [],
  spaces: [],
  routines: [],
  lists: [],
  events: [],
  plan: [],
  log: [],
  sky: { best: {}, seen: 0 },
  taskArchive: {},
  expenses: [],
  settings: { dayStart: '08:00', dayEnd: '22:00', season: 'auto', phase: 'auto', workLimit: 6 },
  activities: []
};

/* ---------- Datos ---------- */
function normalize(raw) {
  const d = Object.assign(structuredClone(initial), raw && typeof raw === 'object' ? raw : {});
  ['tasks', 'activities', 'events', 'spaces', 'routines', 'dump', 'plan', 'log', 'lists', 'expenses'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
  d.routines.forEach(r => { if (r.off) { r.off = false; r.work = false; } delete r.off; if (!r.over || typeof r.over !== 'object') r.over = {}; }); // las «franjas que no existen» pasan a ser rutinas normales
  if (!d.taskArchive || typeof d.taskArchive !== 'object') d.taskArchive = {};
  d.lists.forEach(l => { if (!Array.isArray(l.items)) l.items = []; });
  d.events = d.events.filter(e => { // un solo concepto: lo que escribías a mano en el calendario ahora es un plan
    if (!e || e.src === 'ics' || e.allDay) return true;
    const st = e.time || '09:00', en = e.end && e.end > st ? e.end : fmtMin(Math.min(toMin(st) + 60, 1439));
    if (!d.plan.some(p => String(p.id) === String(e.id))) d.plan.push({ id: e.id, date: e.date, start: st, end: en, kind: 'custom', refId: '', text: e.name || 'Plan', done: false });
    return false;
  });
  d.sky = Object.assign({ best: {}, seen: 0 }, d.sky && typeof d.sky === 'object' ? d.sky : {});
  if (!d.sky.best || typeof d.sky.best !== 'object') d.sky.best = {};
  d.settings = Object.assign({ dayStart: '08:00', dayEnd: '22:00', season: 'auto', phase: 'auto', workLimit: 6, mode: 'auto', hideCats: [], catCustom: false, catOrder: [], catColors: {}, spaceCustom: false, spaceOrder: [], expenseCats: ['Comida', 'Ocio', 'Transporte', 'Salud', 'Compras', 'Casa', 'Otros'], expenseColors: {}, showPrices: false }, d.settings);
  return d;
}
let data;
try { data = normalize(JSON.parse(localStorage.getItem(KEY))); } catch { data = normalize(null); }
function save() {
  const before = skyList().length; updateSky(); const after = skyList().length;
  if (after > before) celebrate(before, after);
  data.meta = { updatedAt: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
  if (window.LifeSync) window.LifeSync.push();
}
/* Puente con sync.js (inicio de sesión y sincronización) */
window.LifeApp = {
  get: () => data,
  pristine: () => !(data.meta && data.meta.updatedAt),
  apply(raw) { // sustituye los datos locales sin volver a subirlos
    data = normalize(raw); ui.onb = null;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
    applyTheme();
    const a = document.activeElement;
    if (!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && $('#app').contains(a))) render();
  },
  reset() { data = normalize(null); ui.onb = null; try { localStorage.removeItem(KEY); } catch {} applyTheme(); render(); }
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const same = (a, b) => String(a) === String(b);
const byId = (arr, id) => arr.find(x => same(x.id, id));

/* ---------- Utilidades de fecha ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmtMin = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const dur = m => { const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ' ' + r + ' min' : ''}` : `${m} min`; };
const today = () => ymd(new Date());
const fmtDate = s => s ? parseYmd(s).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '';
function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
/* ---------- Trabajo, tracker y variedad ---------- */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const WORK_RE = /trabaj|work|curro|oficina|empresa/i;
const isWorkSpace = sp => !!sp && (sp.work !== undefined ? !!sp.work : WORK_RE.test(sp.name || ''));
const isWorkRoutine = r => (r.work !== undefined ? !!r.work : WORK_RE.test(r.name || ''));
function workMinutes(ds) {
  const dow = parseYmd(ds).getDay();
  return data.routines.filter(r => r.days.includes(dow) && isWorkRoutine(r)).reduce((t, r) => { const w = routineOn(r, ds); return w ? t + Math.max(0, toMin(w.end) - toMin(w.start)) : t; }, 0);
}
const ROUTINE_COLORS = ['#7fb6e6', '#8fb996', '#e8b64a', '#d98a8a', '#c58ad8', '#e6a06a', '#6fb7b0', '#b3a58f'];
const routineColor = r => /^#[0-9a-f]{6}$/i.test(r.color || '') ? r.color : (isWorkRoutine(r) ? '#7fb6e6' : '#b3a58f');
const isDayOff = ds => (data.settings.daysOff || []).includes(ds);
function routineOn(r, ds) { // ¿cuenta esta rutina ese día? (con sus cambios solo para ese día)
  if (!r.days.includes(parseYmd(ds).getDay())) return null;
  if (isWorkRoutine(r) && isDayOff(ds)) return null; // día libre: no hay trabajo
  const o = (r.over || {})[ds];
  if (o && o.skip) return null;
  return { start: o && o.start ? o.start : r.start, end: o && o.end ? o.end : r.end, moved: !!o };
}
const ask = text => `<button type="button" class="qmark" data-act="help" aria-expanded="false" aria-label="Más información">?</button><span class="help-tip" hidden>${text}</span>`;
const workLimitMin = () => Math.max(1, +data.settings.workLimit || 6) * 60;
const goalOf = a => Math.max(0, Math.min(14, Math.round(+a.goal || 0)));
const weekStartYmd = () => ymd(mondayOf(new Date()));
const daysBetween = ds => Math.round((parseYmd(today()) - parseYmd(ds)) / 864e5);
const ago = ds => { if (!ds) return 'aún no'; const n = daysBetween(ds); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`; };
const logsOf = id => data.log.filter(l => same(l.activityId, id));
const lastDone = id => logsOf(id).reduce((m, l) => l.date > m ? l.date : m, '');
const weekCount = id => logsOf(id).filter(l => l.date >= weekStartYmd()).length;
function neglect(a) { // cuanto mayor, más ganas de proponerlo: hace tiempo que no lo haces o va por debajo de su objetivo
  const last = lastDone(a.id), since = last ? Math.min(daysBetween(last), 30) : 30;
  const g = goalOf(a), wk = weekCount(a.id);
  return since + (g ? (wk < g ? 10 + (g - wk) * 3 : -15) : 0);
}
function seeded(str) { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; }
function rankActs(list, seed) { // seed fijo: orden estable durante el día; sin seed: distinto cada vez
  return list.map(a => ({ a, v: neglect(a) + (seed ? seeded(seed + a.id) : Math.random()) * 4 })).sort((x, y) => y.v - x.v).map(x => x.a);
}
function pickAlternatives(list, seed, n = 2) { // n opciones, de categorías distintas si es posible
  const r = rankActs(list, seed), out = [];
  for (const a of r) if (out.length < n && !out.some(o => o.stack === a.stack)) out.push(a);
  for (const a of r) if (out.length < n && !out.includes(a)) out.push(a);
  return out;
}
function pickMix(list, budget, seed) { // combinación que cabe en el tiempo: primero 1 por categoría, luego hasta 2
  const ranked = rankActs(list, seed), chosen = [];
  let left = budget;
  for (const pass of [1, 2]) {
    for (const a of ranked) {
      if (chosen.includes(a) || a.minutes > left) continue;
      if (chosen.filter(c => c.stack === a.stack).length >= pass) continue;
      chosen.push(a); left -= a.minutes;
      if (left < 10) return chosen;
    }
  }
  return chosen;
}
function streak() {
  const days = new Set(data.log.map(l => l.date));
  const d = new Date(); if (!days.has(ymd(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (days.has(ymd(d)) && n < 3650) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const opts = (list, sel) => list.map(o => `<option${o === sel ? ' selected' : ''}>${esc(o)}</option>`).join('');

/* ---------- Tema: estación y momento del día ---------- */
const SEASONS = {
  primavera: { name: 'Primavera', h: 152, bg: 352, ah: 40, glyph: '🌸', day: ['Un paso cada vez. Hoy huele a flores nuevas.', 'Abre la ventana: todo parece empezar de nuevo.', 'Lo que hoy plantas, mañana florece.', 'Más luz, días más largos y nuevas posibilidades.', 'También hay belleza en las pequeñas cosas.'], night: ['Ventana entreabierta y luz suave. Ya toca descansar.', 'Huele a primavera. Deja que el día termine despacio.', 'Lo de mañana puede esperar.', 'Baja el ritmo: hoy ya toca descansar.', 'Una noche tranquila también es un buen plan.'] },
  verano: { name: 'Verano', h: 194, bg: 48, ah: 12, glyph: '☀️', day: ['Hoy toca luz, sombra y algo fresquito.', 'Días largos: tiempo para lo importante y para no hacer nada.', 'Que el calor no marque tu ritmo.', 'Agua fresca, planes sencillos y muchas horas de luz.', 'Guarda un ratito para disfrutar del sol.'], night: ['Noche templada. Buen momento para desconectar.', 'Ya refresca un poco. Respira y disfruta.', 'Ventanas abiertas y preocupaciones fuera.', 'El día fue largo. Ahora toca disfrutar de la noche.', 'Cena ligera, luz tenue y tiempo para ti.'] },
  otono: { name: 'Otoño', h: 332, bg: 27, ah: 40, glyph: '🍂', day: ['Un paso cada vez, con algo calentito en las manos.', 'Caen las hojas. Buen momento para soltar lo que sobra.', 'Hoy cuenta más la constancia que la velocidad.', 'Un café, una idea y un nuevo día por delante.', 'Luz dorada y una lista con lo verdaderamente importante.'], night: ['Manta, luz cálida y una noche para ti.', 'Anochece pronto. No pasa nada por parar antes.', 'Una bebida calentita y el día en pausa.', 'Lo de hoy ya está hecho. Ahora, tranquilidad.', 'Fuera llueve, dentro se está bien.'] },
  invierno: { name: 'Invierno', h: 230, bg: 224, ah: 350, glyph: '❄️', day: ['Abrígate y disfruta del camino, incluso en los días fríos.', 'Hace frío fuera. Vamos poco a poco.', 'Días cortos, pequeños planes y lo importante primero.', 'Hasta el paso más pequeño te acerca a donde quieres llegar.', 'Hoy deja espacio para lo necesario y para algo que te guste.'], night: ['Fuera hace frío; dentro, un poquito de calma.', 'Noche larga: no hace falta llenarla.', 'Manta, luz tenue y un rato sin pantallas.', 'Has llegado hasta aquí. Date un respiro.', 'Descansa. Mañana tendrás otra oportunidad.'] }
};
const PHASES = ['manana', 'tarde', 'noche'];
const NIGHT_START = { invierno: 18.5 * 60, otono: 19.5 * 60, primavera: 20.5 * 60, verano: 21.5 * 60 };
function seasonOf(d) {
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  return md >= 1221 || md < 320 ? 'invierno' : md < 621 ? 'primavera' : md < 923 ? 'verano' : 'otono';
}
function phaseOf(d, season) {
  const m = d.getHours() * 60 + d.getMinutes();
  return m >= NIGHT_START[season] || m < 7 * 60 ? 'noche' : m < 13 * 60 ? 'manana' : 'tarde';
}
function themeNow() {
  const d = new Date(), t = data.settings;
  const season = SEASONS[t.season] ? t.season : seasonOf(d);
  let phase = PHASES.includes(t.phase) ? t.phase : phaseOf(d, season);
  if (t.mode === 'dark') phase = 'noche';
  else if (t.mode === 'light' && phase === 'noche') phase = 'manana';
  return { season, phase };
}
const dayOfYear = d => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
const themeLine = () => { // la frase sigue la hora real, aunque fuerces el modo oscuro
  const d = new Date(), t = themeNow(), night = phaseOf(d, t.season) === 'noche', bank = SEASONS[t.season][night ? 'night' : 'day'];
  return bank[dayOfYear(d) % bank.length];
};
function dayLine(pendingN, doneN, work, heavy, gap, nowMin, night) {
  const cosas = n => n === 1 ? '1 cosa' : n + ' cosas';
  if (isDayOff(today()) && !night) return 'Día libre: hoy toca reponer fuerzas.';
  if (night) return doneN ? `Hoy has hecho ${cosas(doneN)}. ¡Buen trabajo!` : 'Hoy has tenido un día más tranquilo. También está bien.';
  if (heavy) return `Día largo: ${dur(work)} de trabajo. Recuerda dejar tiempo para ti.`;
  if (!pendingN) return doneN ? 'Todo hecho por hoy. El resto del día es tuyo.' : 'Hoy no tienes tareas. Disfruta de un día para ti.';
  return `Hoy tienes ${pendingN} ${pendingN === 1 ? 'tarea' : 'tareas'}${gap ? ` y un hueco libre a las ${fmtMin(Math.ceil(Math.max(gap.s, nowMin) / 5) * 5)}.` : '.'}`;
}
/* Paleta de marca fija (Planet Planners & Merch): Midnight Lavender, Dusty Lavender, Warm Ivory y Soft Peach. La estación solo cambia los textos, no los colores. */
const BRAND = {
  claro: {
    '--forest': '#343044', '--forest2': '#4a4562', '--head': '#343044', '--head2': '#5b5578',
    '--cream': '#f7f3ef', '--paper': '#fffcf9', '--field': '#ffffff',
    '--ink': '#343044', '--muted': '#5d5775', '--faint': '#625c79',
    '--line': '#e8e0e0', '--line2': '#cfc8dc', '--sage': '#ece8f3', '--soft': '#f2eef5', '--soft2': '#e9e4f0',
    '--accent': '#9289b5', '--accent-ink': '#5f5688', '--free': '#5f5688', '--ontop': '#f7f3ef', '--topline': '#9289b5', '--topsoft': '#cbc5df',
    '--glow': 'rgba(232, 201, 187, .45)', '--glow2': 'rgba(146, 137, 181, .22)', '--shadow': 'rgba(52, 48, 68, .30)',
    '--routine-bg': '#e8e4f1', '--routine-fg': '#3d3858', '--event-bg': '#f6e6dd', '--event-fg': '#5e3f31',
    '--allday-bg': '#e1dcef', '--allday-fg': '#41366a', '--alta-bg': '#f4dcd6', '--alta-fg': '#7a3a30',
    '--baja-bg': '#e9e5f1', '--baja-fg': '#4a4268', '--danger': '#b4584a',
    '--butter': '#e8c9bb', '--tape-a': 'rgba(232, 201, 187, .9)', '--tape-b': 'rgba(203, 197, 223, .85)', '--stitch': 'rgba(146, 137, 181, .6)',
    '--btn': '#9289b5', '--btn-ink': '#1f1c2c'
  },
  noche: {
    '--forest': '#4a4565', '--forest2': '#5a5478', '--head': '#e9e4f2', '--head2': '#cfc8e0',
    '--cream': '#2b2839', '--paper': '#343044', '--field': '#3e3a52',
    '--ink': '#f7f3ef', '--muted': '#c8c2da', '--faint': '#aea8c6',
    '--line': '#47425c', '--line2': '#585270', '--sage': '#3f3b54', '--soft': '#393550', '--soft2': '#443f5b',
    '--accent': '#b5acd8', '--accent-ink': '#c5bde6', '--free': '#c5bde6', '--ontop': '#f7f3ef', '--topline': '#7f78a0', '--topsoft': '#c5bfdc',
    '--glow': 'rgba(146, 137, 181, .22)', '--glow2': 'rgba(232, 201, 187, .10)', '--shadow': 'rgba(0, 0, 0, .5)',
    '--routine-bg': '#403b58', '--routine-fg': '#dcd7ec', '--event-bg': '#4d3f46', '--event-fg': '#f0d9cc',
    '--allday-bg': '#443f66', '--allday-fg': '#e1dcf5', '--alta-bg': '#523b42', '--alta-fg': '#f3cfc8',
    '--baja-bg': '#3f3b54', '--baja-fg': '#d3cde8', '--danger': '#e08b7c',
    '--butter': '#e8c9bb', '--tape-a': 'rgba(232, 201, 187, .6)', '--tape-b': 'rgba(146, 137, 181, .6)', '--stitch': 'rgba(181, 172, 216, .5)',
    '--btn': '#9289b5', '--btn-ink': '#1f1c2c'
  }
};
function applyTheme() {
  const { season, phase } = themeNow();
  const v = phase === 'noche' ? BRAND.noche : BRAND.claro;
  const root = document.documentElement;
  if (!root) return;
  for (const k in v) root.style.setProperty(k, v[k]);
  root.dataset.season = season; root.dataset.phase = phase;
  const mt = $('#mode-toggle');
  if (mt) { const dk = phase === 'noche'; mt.setAttribute('aria-checked', dk ? 'true' : 'false'); mt.title = dk ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'; }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', v['--forest']);
  try { localStorage.setItem('planetme-theme', JSON.stringify({ v, season, phase })); } catch {}
}

/* ---------- Estado de interfaz ---------- */
const ui = { editRoutine: null, view: 'today', dumpNote: '', editTask: null, editActivity: null, weekOffset: 0, shuffle: {}, taskView: 'spaces', onb: null, taskPlan: null, hobbyPlan: null, catMenu: null, hours: false, rtOpen: null, recapOff: 0, calTab: 'semana', expMonth: 0, editExp: null, calRoutine: null, calDay: null, routineDay: null, prev: null, moreOpen: null, catOpen: false, editPlan: null, newStack: null, slot: null, calEdit: null, taskWork: null, askTime: null };

function page(view) {
  ui.view = view; ui.newStack = null; ui.hobbyPlan = null;
  render();
  window.scrollTo({ top: 0 });
}
const HOBBY_VIEWS = ['brain', 'tracker', 'sky'];
function hobbySeg() {
  const t = [['brain', 'Hobbies'], ['tracker', 'Tracker'], ['sky', 'Mi cielo']];
  return `<div class="seg hseg" role="tablist" aria-label="Mis hobbies">${t.map(([v, n]) => `<button type="button" role="tab" class="${ui.view === v ? 'on' : ''}" data-act="go" data-id="${v}">${n}</button>`).join('')}</div>`;
}
function render() {
  if (ui.purged !== today()) { ui.purged = today(); if (purgeDone()) save(); }
  $$('.nav').forEach(b => b.classList.toggle('active', b.dataset.view === ui.view || (b.dataset.view === 'brain' && HOBBY_VIEWS.includes(ui.view))));
  ({ today: renderHome, tasks: renderTasks, calendar: renderCalendar, brain: renderBrain, tracker: renderTracker, sky: renderSky, space: renderSpace, expenses: renderExpenses, settings: renderSettings }[ui.view] || renderHome)();
  if (HOBBY_VIEWS.includes(ui.view)) $('#app').insertAdjacentHTML('afterbegin', hobbySeg());
}
const head = (t, help) => `<h1 class="view-title">${t}${help ? ask(help) : ''}</h1>`;

/* ---------- Calendario: cálculo de bloques y huecos ---------- */
function dayInfo(ds) {
  const dow = parseYmd(ds).getDay();
  const blocks = [], allDay = [];
  data.routines.forEach(r => {
    const w = routineOn(r, ds);
    if (w) blocks.push({ s: toMin(w.start), e: toMin(w.end), name: r.name, kind: 'routine', id: r.id, color: routineColor(r), moved: w.moved });
  });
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
  const st = `top:${top}px;height:${h}px;left:calc(${x.lane * w}% + 1px);width:calc(${w}% - 2px)${x.kind === 'routine' ? ';--rc:' + x.color : ''}${pp && pp.cat ? ';--pc:' + expColor(pp.cat) : ''}`;
  const act = x.kind === 'plan' ? ` data-act="cal-edit" data-id="${esc(x.id)}" role="button" tabindex="0"` : x.kind === 'routine' ? ` data-act="cal-routine" data-id="${esc(x.id)}" data-ds="${ds}" role="button" tabindex="0"` : '';
  const del = x.kind === 'event' ? `<button class="icon-btn" data-act="del-event" data-id="${esc(x.id)}" aria-label="Eliminar plan">×</button>` : '';
  return `<div class="slot gb ${x.kind}${x.done ? ' done-slot' : ''}${act ? ' tap' : ''}" style="${st}"${act} title="${esc(x.name)} · ${fmtMin(x.s)}–${fmtMin(x.e)}"><span>${x.done ? '✓ ' : ''}${esc(x.name)}</span>${act && h >= 34 ? '<i class="gb-pen" aria-hidden="true">✎</i>' : ''}${h >= 34 ? `<small>${fmtMin(x.s)}–${fmtMin(x.e)}</small>` : ''}${del}</div>`;
}

/* ---------- Mi día ---------- */
const PRIOS = ['Alta', 'Media', 'Baja'];
const PRIO_RANK = { Alta: 0, Media: 1, Baja: 2 };
const TASK_MINUTES = [0, 15, 30, 45, 60, 90, 120, 180, 240];
const prioOf = t => PRIOS.includes(t.priority) ? t.priority : 'Media';
const minOf = t => +t.minutes > 0 ? +t.minutes : 0;
const minutesSelect = (sel, name = 'minutes') => `<select name="${name}" aria-label="Duración estimada">${TASK_MINUTES.map(m => `<option value="${m}"${m === sel ? ' selected' : ''}>${m ? '⏱ ' + dur(m) : '⏱ Sin estimar'}</option>`).join('')}</select>`;
const prioritySelect = (sel, name = 'priority') => `<select name="${name}" aria-label="Prioridad">${PRIOS.map(p => `<option value="${p}"${p === sel ? ' selected' : ''}>Prioridad ${p.toLowerCase()}</option>`).join('')}</select>`;

function taskEditForm(t) {
  return `<div class="item editing"><form class="task-edit" data-form="task-edit-form" data-id="${esc(t.id)}">
    <input class="field" name="name" value="${esc(t.name)}" required aria-label="Nombre de la tarea">
    <div class="edit-row">
      <select name="space" aria-label="Espacio"><option value="">${esc(generalName())}</option>${data.spaces.map(s => `<option value="${esc(s.id)}"${same(s.id, t.spaceId) ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <input class="field date" name="date" type="date" value="${esc(t.date || '')}" aria-label="Fecha" oninput="this.form.nodate.checked=!this.value">
      <label class="check"><input type="checkbox" name="nodate"${t.date ? '' : ' checked'} onchange="if(this.checked)this.form.date.value=''"> Sin fecha</label>
      ${minutesSelect(minOf(t))}${prioritySelect(prioOf(t))}${repeatSelect(t.repeat)}
    </div>
    <div class="card-actions"><button class="primary">Guardar</button><button type="button" class="text-button" data-act="cancel-task-edit">Cancelar</button></div>
  </form></div>`;
}
function hobbyPlanForm(a) {
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), len = +a.minutes || 30;
  const gap = dayInfo(today()).slots.find(x => x.kind === 'free' && x.e - Math.max(x.s, nowMin) >= Math.min(len, MIN_GAP));
  const st = gap ? Math.ceil(Math.max(gap.s, nowMin) / 5) * 5 : 17 * 60, en = Math.min(gap ? gap.e : 1439, st + len);
  return `<form data-form="hobby-plan-form" data-id="${esc(a.id)}" class="plan-form tp-form">
    <label class="fld"><span>Día</span><input class="field" name="date" type="date" value="${today()}" required></label>
    <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${fmtMin(st)}" required></label>
    <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${fmtMin(Math.max(en, st + 5))}" required></label>
    <div class="form-actions"><button class="primary small">Ponerlo en mi agenda</button><button type="button" class="text-button" data-act="hobby-plan-close">Cancelar</button></div>
    <small class="muted">«${esc(a.name)}»: aparecerá en tu agenda y en tu calendario a esa hora.</small></form>`;
}
function taskPlanForm(t) {
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), len = minOf(t) || (taskHistory(t.name, t.id) || {}).med || 45;
  const gap = dayInfo(today()).slots.find(x => x.kind === 'free' && x.e - Math.max(x.s, nowMin) >= Math.min(len, MIN_GAP));
  const st = gap ? Math.ceil(Math.max(gap.s, nowMin) / 5) * 5 : 17 * 60, en = Math.min(gap ? gap.e : 1439, st + len);
  return `<div class="item tp-form"><form data-form="task-plan-form" data-id="${esc(t.id)}" class="plan-form">
    <label class="fld"><span>Día</span><input class="field" name="date" type="date" value="${today()}" required></label>
    <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${fmtMin(st)}" required></label>
    <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${fmtMin(Math.max(en, st + 5))}" required></label>
    <div class="form-actions"><button class="primary small">Ponerla en mi agenda</button><button type="button" class="text-button" data-act="task-plan-close">Cancelar</button></div>
    <small class="muted">«${esc(t.name)}»: aparecerá en tu agenda y en tu calendario a esa hora.</small></form></div>`;
}
/* ---------- Tiempo real de las tareas: sesiones («avancé hoy») y cuánto sueles tardar ---------- */
const sessMin = t => (t.sessions || []).reduce((a, x) => a + (+x.min || 0), 0);
const normWords = name => String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !/^\d+$/.test(w)).map(w => w.replace(/(es|s)$/, ''));
function similarName(a, b) {
  const A = new Set(normWords(a)), B = new Set(normWords(b));
  if (!A.size || !B.size) return false;
  let c = 0; A.forEach(w => { if (B.has(w)) c++; });
  return c / Math.min(A.size, B.size) >= .67 && c / Math.max(A.size, B.size) >= .5;
}
function taskHistory(name, selfId) { // lo que sueles tardar en tareas parecidas ya terminadas
  const v = data.tasks.filter(t => t.done && +t.actual > 0 && !same(t.id, selfId) && similarName(t.name, name)).map(t => +t.actual).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2);
  return { n: v.length, med: Math.round(mid / 5) * 5 || mid, min: v[0], max: v[v.length - 1] };
}
const histText = h => `Sueles tardar ${h.n > 1 ? 'unas ' : ''}${dur(h.med)}${h.n > 1 ? ` (${h.n} veces${h.min !== h.max ? `, entre ${dur(h.min)} y ${dur(h.max)}` : ''})` : ' (la última vez)'}`;
const WORK_CHIPS = [15, 30, 60, 120];
function taskWorkForm(t) {
  return `<div class="item tp-form work-form"><p class="muted tiny">¿Cuánto has avanzado en «${esc(t.name)}»? Seguirá pendiente.</p>
    <div class="chips">${WORK_CHIPS.map(m => `<button type="button" class="chip" data-act="work-add" data-id="${esc(t.id)}" data-min="${m}">${dur(m)}</button>`).join('')}
    <form data-form="work-form" data-id="${esc(t.id)}" class="inline-min"><input class="field" name="min" type="number" min="1" max="1440" inputmode="numeric" placeholder="otro, en min" aria-label="Minutos"><button class="text-button">Añadir</button></form>
    <button type="button" class="text-button" data-act="work-close">Cerrar</button></div></div>`;
}
function askTimeForm(t) {
  return `<div class="item tp-form work-form"><p class="muted tiny">¿Cuánto has tardado en «${esc(t.name)}»? Así te diré cuánto sueles tardar.</p>
    <div class="chips">${WORK_CHIPS.concat([180]).map(m => `<button type="button" class="chip" data-act="actual-set" data-id="${esc(t.id)}" data-min="${m}">${dur(m)}</button>`).join('')}
    <form data-form="actual-form" data-id="${esc(t.id)}" class="inline-min"><input class="field" name="min" type="number" min="1" max="1440" inputmode="numeric" placeholder="otro, en min" aria-label="Minutos"><button class="text-button">Guardar</button></form>
    <button type="button" class="text-button" data-act="actual-skip">Omitir</button></div></div>`;
}
function taskRow(t, showSpace = true) {
  if (ui.view === 'tasks' && same(ui.editTask, t.id)) return taskEditForm(t);
  const sp = byId(data.spaces, t.spaceId);
  const meta = `<span class="chip-p p-${prioOf(t).toLowerCase()}">${prioOf(t)}</span>`
    + (minOf(t) ? `<span class="meta-t">⏱ ${dur(minOf(t))}</span>` : (!t.done && taskHistory(t.name, t.id) ? `<span class="meta-t est" title="${esc(histText(taskHistory(t.name, t.id)))}">≈ ${dur(taskHistory(t.name, t.id).med)}</span>` : ''))
    + ((t.sessions || []).length && !t.done ? `<span class="meta-t work">✎ ${t.sessions.length === 1 ? 'Trabajada 1 vez' : 'Trabajada ' + t.sessions.length + ' veces'} · ${dur(sessMin(t))}</span>` : '')
    + (t.done && +t.actual > 0 ? `<span class="meta-t work">Tardaste ${dur(t.actual)}</span>` : '')
    + (sp && showSpace ? `<span class="pill" style="background:${sp.color}">${esc(sp.name)}</span>` : '')
    + (t.date ? `<span class="meta-t">${fmtDate(t.date)}</span>` : '')
    + (t.repeat ? `<span class="meta-t" title="Se repite">↻ ${(REPEATS.find(r => r[0] === t.repeat) || [0, ''])[1].toLowerCase()}</span>` : '');
  return `<div class="item task-item"><input type="checkbox" data-task="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Hecha">
    <div class="task-main"><span class="${t.done ? (ui.view === 'today' ? 'done-soft' : 'done') : ''}">${esc(t.name)}</span><div class="meta">${meta}</div></div>
    ${!t.done && (ui.view === 'today' || ui.view === 'tasks') ? `<button class="text-button tp-btn" data-act="task-plan" data-id="${esc(t.id)}" aria-label="Ponerla en mi agenda" title="Ponerla en mi agenda">▦ Agenda</button>` : ''}
    ${!t.done && (ui.view === 'today' || ui.view === 'tasks') ? `<button class="text-button tp-btn" data-act="task-work" data-id="${esc(t.id)}" aria-label="He avanzado en ella, sin terminar" title="He avanzado, pero no la he terminado">＋ Avancé</button>` : ''}
    ${ui.view === 'tasks' ? `<button class="icon-btn" data-act="edit-task" data-id="${esc(t.id)}" aria-label="Editar tarea">✎</button>` : ''}
    <button class="icon-btn" data-act="del-task" data-id="${esc(t.id)}" aria-label="Eliminar tarea">×</button></div>${same(ui.taskPlan, t.id) ? taskPlanForm(t) : ''}${same(ui.taskWork, t.id) && !t.done ? taskWorkForm(t) : ''}${same(ui.askTime, t.id) && t.done ? askTimeForm(t) : ''}`;
}
const REPEATS = [['', 'No se repite'], ['daily', 'Cada día'], ['weekly', 'Cada semana'], ['monthly', 'Cada mes']];
const repeatSelect = v => `<select name="repeat" aria-label="Repetir">${REPEATS.map(([k, n]) => `<option value="${k}"${(v || '') === k ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
function nextRepeatDate(ds, rep) {
  const d = parseYmd(ds);
  if (rep === 'daily') d.setDate(d.getDate() + 1);
  else if (rep === 'weekly') d.setDate(d.getDate() + 7);
  else { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
  return ymd(d);
}
function spawnRepeat(t) { // al completar una tarea que se repite, aparece la siguiente
  if (!t.repeat || t.nextId) return;
  let nd = nextRepeatDate(t.date || today(), t.repeat), guard = 0;
  while (nd <= today() && guard++ < 400) nd = nextRepeatDate(nd, t.repeat);
  const n = { ...t, id: uid(), date: nd, done: false, doneAt: '' }; delete n.nextId; delete n.sessions; delete n.actual;
  t.nextId = n.id; data.tasks.push(n);
}
function unspawnRepeat(t) {
  if (!t.nextId) return;
  const n = byId(data.tasks, t.nextId);
  if (n && !n.done) data.tasks = data.tasks.filter(x => !same(x.id, t.nextId));
  delete t.nextId;
}
const REST_STARTERS = [['Dar un paseo', 30], ['Escuchar música', 20], ['Ver una serie sin pensar', 45], ['Tomar un té con calma', 15], ['Siesta corta', 20]];
const reorderApply = {
  cats: ids => { data.settings.catOrder = ids; data.settings.catCustom = true; },
  spaces: ids => { data.settings.spaceOrder = ids; data.settings.spaceCustom = true; }
};
const moveBtns = () => '<span class="ro-btns"><button type="button" class="ro-btn" data-act="ro-move" data-dir="-1" aria-label="Subir">▲</button><button type="button" class="ro-btn" data-act="ro-move" data-dir="1" aria-label="Bajar">▼</button></span>';
const MAX_CARDS = 6; // tarjetas a la vista por hueco (descanso incluido)
const REST_CAT = 'Descanso'; // categoría predeterminada: lo que metas aquí cuenta como descanso
const byAZ = (a, b) => String(a).localeCompare(String(b), 'es', { sensitivity: 'base' });
function orderedCats() { // alfabético por defecto; si las has ordenado tú, tu orden
  const names = [...new Set(data.activities.map(a => a.stack).filter(x => x && x !== REST_CAT))].sort(byAZ);
  if (data.settings.catCustom) {
    const ord = data.settings.catOrder || [], ix = n => { const i = ord.indexOf(n); return i < 0 ? 1e6 : i; };
    names.sort((a, b) => ix(a) - ix(b) || byAZ(a, b));
  }
  return [...names, REST_CAT]; // Descanso siempre es el último bloque
}
const CAT_COLORS = ['#e8b64a', '#d98a8a', '#8fb996', '#7fb6e6', '#c58ad8', '#e6a06a', '#6fb7b0', '#b3a58f'];
function catColor(cat) {
  const c = (data.settings.catColors || {})[cat];
  if (/^#[0-9a-f]{6}$/i.test(c || '')) return c;
  if (cat === REST_CAT) return '#7fb6e6';
  const i = orderedCats().filter(x => x !== REST_CAT).indexOf(cat);
  return CAT_COLORS[(i < 0 ? 0 : i) % CAT_COLORS.length];
}
function orderedSpaces() {
  const l = [...data.spaces].sort((a, b) => byAZ(a.name, b.name));
  if (!data.settings.spaceCustom) return l;
  const ord = (data.settings.spaceOrder || []).map(String), ix = x => { const i = ord.indexOf(String(x.id)); return i < 0 ? 1e6 : i; };
  return l.sort((a, b) => ix(a) - ix(b) || byAZ(a.name, b.name));
}
/* Sugerencias para los huecos libres de hoy */
function suggestionsForToday(info, nowMin) {
  const ts = today();
  const d3 = new Date(); d3.setDate(d3.getDate() + 3);
  const soon = ymd(d3);
  const urgency = t => !t.date ? 2 : t.date <= ts ? 0 : t.date <= soon ? 1 : 2;
  const score = t => PRIO_RANK[prioOf(t)] + urgency(t);
  const heavy = workMinutes(ts) >= workLimitMin(); // día de mucho trabajo: solo tareas de trabajo prioritarias
  const planned = kind => new Set(data.plan.filter(p => p.date === ts && p.kind === kind).map(p => String(p.refId)));
  const plannedTasks = planned('task'), plannedActs = new Set([...planned('hobby'), ...planned('rest')].filter(x => x !== ''));
  const pending = data.tasks
    .filter(t => !t.done && !plannedTasks.has(String(t.id)) && !(heavy && isWorkSpace(byId(data.spaces, t.spaceId)) && prioOf(t) !== 'Alta'))
    .sort((a, b) => score(a) - score(b) || (a.date || '9999').localeCompare(b.date || '9999') || minOf(b) - minOf(a));
  const usedTasks = new Set(), usedActs = new Set(plannedActs);
  const planUsed = { tasks: new Set(), acts: new Set(plannedActs) };
  const out = [];
  for (const f of info.slots.filter(x => x.kind === 'free')) {
    const start = Math.ceil(Math.max(f.s, nowMin) / 5) * 5;
    const len = f.e - start;
    if (len < MIN_GAP) continue;
    const options = [];
    const evening0 = start >= 20 * 60;
    const hidden = data.settings.hideCats || [];
    const fitC = data.activities.filter(a => a.minutes <= len); // todos caben si hay tiempo, aunque ya estén hechos o planeados hoy
    const rankedC = rankActs(fitC, ts + '|' + f.s).map((a, i) => ({ a, i, p: (evening0 && a.energy !== 'Baja' ? 1 : 0) + (plannedActs.has(String(a.id)) ? 1 : 0) })).sort((x, y) => x.p - y.p || x.i - y.i).map(x => x.a);
    const genericRest = { kind: 'rest', ref: '', cat: REST_CAT, title: len >= 90 ? 'Descansar o pasear' : 'Descansar un rato', min: Math.min(30, len), sub: `${Math.min(30, len)} min` };
    const catCards = orderedCats().filter(c => !hidden.includes(c)).map(cat => {
      const list = rankedC.filter(a => a.stack === cat);
      if (!list.length) return cat === REST_CAT ? genericRest : null;
      const key = f.s + '|' + cat, a = list[(ui.shuffle[key] || 0) % list.length];
      const g = goalOf(a), wk = weekCount(a.id);
      return { kind: cat === REST_CAT ? 'rest' : 'hobby', ref: a.id, cat, key, more: list.length > 1, all: list.map(x => ({ ref: x.id, title: x.name, min: x.minutes })), title: a.name, min: a.minutes, sub: `${a.minutes} min${g && wk < g ? ' · ' + wk + '/' + g + ' esta semana' : ''}` };
    }).filter(Boolean);
    const task = pending.find(t => !usedTasks.has(String(t.id)) && (!minOf(t) || minOf(t) <= len));
    if (task) {
      usedTasks.add(String(task.id));
      const sp = byId(data.spaces, task.spaceId);
      const late = task.date && task.date < ts ? ' (atrasada)' : task.date === ts ? ' (para hoy)' : '';
      options.push({ icon: '☷', kind: 'task', ref: task.id, min: Math.min(minOf(task) || 45, len),
        text: `Avanzar con «${esc(task.name)}»${sp ? ' · ' + esc(sp.name) : ''}${minOf(task) ? ' · ⏱ ' + dur(minOf(task)) : ''}${prioOf(task) === 'Alta' ? ' · prioridad alta' : ''}${late}` });
    }
    const evening = start >= 20 * 60;
    const fit = data.activities.filter(a => a.minutes <= len && !usedActs.has(String(a.id)) && (!evening || a.energy === 'Baja'));
    for (const a of pickAlternatives(fit, ts + '|' + f.s, 2)) {
      usedActs.add(String(a.id));
      const g = goalOf(a), wk = weekCount(a.id);
      options.push({ icon: '✧', kind: 'hobby', ref: a.id, min: a.minutes,
        text: `${esc(a.name)} <small>(${a.minutes} min · ${esc(a.stack)}${g && wk < g ? ` · ${wk}/${g} esta semana` : ''})</small>` });
    }
    options.push({ icon: '☾', kind: 'rest', ref: '', min: Math.min(30, len), text: len >= 90 ? 'Descansar un rato, un paseo o no hacer nada' : 'Descansar un rato' });
    const restC = catCards.filter(c => c.cat === REST_CAT), othersC = catCards.filter(c => c.cat !== REST_CAT);
    const cards = { main: [...othersC.slice(0, MAX_CARDS - restC.length), ...restC], more: [] }; // Descanso siempre entra y va la última
    out.push({ s: start, fs: f.s, e: f.e, len, options, cards, plan: [] });
  }
  return out;
}
/* Plan completo para un hueco: una tarea (si hay), una mezcla de hobbies de distintas categorías y un descanso */
const HIDE_SIGNIN_KEY = 'planetme-hide-signin';
function showSignin() {
  const S = window.LifeSync && window.LifeSync.state;
  if (!S || !S.configured || !S.ready || S.user) return false;
  try { return !localStorage.getItem(HIDE_SIGNIN_KEY); } catch { return true; }
}
/* Botón de cuenta en la cabecera: siempre visible */
function renderTopAccount() {
  const el = $('#top-account'); if (!el) return;
  const S = window.LifeSync && window.LifeSync.state;
  if (!S || S.loading || !S.configured || !S.ready) { el.hidden = true; return; }
  el.hidden = false;
  if (!S.user) { el.className = 'top-account'; el.title = 'Entrar con Google'; el.innerHTML = '<span>Entrar con Google</span>'; return; }
  const name = (S.user.name || S.user.email || '').split(' ')[0];
  const stat = S.status === 'syncing' ? 'Sincronizando…' : S.status === 'offline' ? 'Sin conexión' : S.status === 'error' ? 'Error al sincronizar' : 'Sincronizado';
  el.className = 'top-account signed' + (S.status === 'error' || S.status === 'offline' ? ' warn' : '');
  el.title = `${S.user.email} · ${stat}`;
  el.innerHTML = (S.user.photo ? `<img src="${esc(S.user.photo)}" alt="" referrerpolicy="no-referrer">` : `<i>${esc((name[0] || '?').toUpperCase())}</i>`) + `<span>${esc(name)}</span>`;
}
function trackerCard() {
  const wk = weekStartYmd(), e = new Date(parseYmd(wk)); e.setDate(e.getDate() + 6);
  const logs = data.log.filter(l => l.date >= wk && l.date <= ymd(e)), mins = logs.reduce((t, l) => t + (+l.minutes || 0), 0), sk = streak();
  return `<button type="button" class="sky-card tracker-card" data-act="go" data-id="tracker" aria-label="Abrir el Tracker">
    <span class="sc-icon" aria-hidden="true">◔</span>
    <span class="sc-main"><small>TRACKER · ESTA SEMANA</small><b>${logs.length ? `${logs.length} ${logs.length === 1 ? 'sesión' : 'sesiones'} · ${dur(mins)}` : 'Aún sin sesiones'}</b>
      <small>${sk > 1 ? `Racha: ${sk} días seguidos` : 'Cada rato para ti cuenta'}</small></span>
    <span class="sc-go" aria-hidden="true">→</span></button>`;
}
function skyCard() {
  const total = skyList().length, level = levelOf(total), into = total % STARS_PER_LEVEL;
  const cur = weekStats()[weekStartYmd()] || { tp: 0, h: 0, r: 0 };
  const next = PLANETS[level - 1];
  return `<button type="button" class="sky-card" data-act="go" data-id="sky" aria-label="Abrir Mi cielo">
    <span class="sc-icon" aria-hidden="true">✦</span>
    <span class="sc-main"><small>MI CIELO · NIVEL ${level}</small><b>${esc(LEVELS[Math.min(level - 1, LEVELS.length - 1)])}</b>
      <span class="bar"><i style="width:${Math.round(into / STARS_PER_LEVEL * 100)}%"></i></span>
      <small>${total} ${total === 1 ? 'estrella' : 'estrellas'} · faltan ${STARS_PER_LEVEL - into} para el nivel ${level + 1}${next ? ' (' + next[0] + ')' : ''}</small></span>
    <span class="sc-go" aria-hidden="true">→</span></button>`;
}

/* ---------- Gastos ---------- */
const EXP_COLORS = ['#e8b64a', '#c98bb9', '#7fb6e6', '#e58f8f', '#9bc59b', '#f0a56b', '#a99be0', '#6fc3b3'];
const expColor = c => (data.settings.expenseColors || {})[c] || EXP_COLORS[Math.max(0, expCats().indexOf(c)) % EXP_COLORS.length];
const showPrice = () => data.settings.showPrices === true;
const expCats = () => Array.isArray(data.settings.expenseCats) && data.settings.expenseCats.length ? data.settings.expenseCats : ['Otros'];
const eur = n => (+n || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const parseAmount = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; };
const catSelect = (cur, blank) => { const l = expCats(), all = cur && !l.includes(cur) ? [...l, cur] : l; return `<select name="cat" aria-label="Categoría del gasto">${blank ? `<option value="">${blank}</option>` : ''}${all.map(c => `<option${c === cur ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`; };
const costFields = pl => `<label class="fld"><span>Categoría del gasto</span>${catSelect(pl.cat, 'Sin gasto')}</label>
  <label class="fld"><span>Cuánto cuesta (€)</span><input class="field" name="cost" type="text" inputmode="decimal" placeholder="0,00" value="${pl.cost ? String(pl.cost).replace('.', ',') : ''}"></label>`;
function applyCost(pl, f) {
  if (!f.cost) return;
  const c = parseAmount(f.cost.value);
  if (c) { pl.cost = c; pl.cat = f.cat.value || expCats()[expCats().length - 1]; } else { delete pl.cost; if (f.cat.value) pl.cat = f.cat.value; else delete pl.cat; }
}
const isSpent = r => r.src === 'manual' ? r.date <= today() : (r.done || r.date < today());
function expRows(ym) {
  const rows = [];
  data.plan.forEach(p => { if (p.cost > 0 && String(p.date).startsWith(ym)) rows.push({ src: 'plan', id: p.id, date: p.date, amount: p.cost, cat: p.cat || 'Otros', note: p.text, done: !!p.done }); });
  data.expenses.forEach(x => { if (String(x.date).startsWith(ym)) rows.push({ src: 'manual', id: x.id, date: x.date, amount: x.amount, cat: x.cat || 'Otros', note: x.note || '' }); });
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}
function expRow(r) {
  if (same(ui.editExp, r.id)) return `<form class="exp-edit" data-form="exp-edit-form" data-id="${esc(r.id)}" data-src="${r.src}">
    ${r.src === 'manual' ? `<input class="field" name="note" value="${esc(r.note)}" placeholder="En qué" aria-label="Concepto"><input class="field" name="date" type="date" value="${esc(r.date)}" required aria-label="Día">` : `<b class="exp-note">${esc(r.note)}</b>`}
    ${catSelect(r.cat)}<input class="field exp-amt" name="amount" type="text" inputmode="decimal" value="${String(r.amount).replace('.', ',')}" required aria-label="Importe en euros">
    <button class="primary small">Guardar</button><button type="button" class="text-button" data-act="exp-cancel">Cancelar</button></form>`;
  const sp = isSpent(r);
  return `<div class="exp-row${sp ? '' : ' planned'}"><time>${esc(fmtDate(r.date))}</time><span class="exp-note">${esc(r.note || r.cat)}${r.src === 'plan' ? ' <small class="muted">· de tu agenda</small>' : ''}${sp ? '' : ' <small class="muted">· previsto</small>'}</span><span class="chip exp-cat" style="--bc:${expColor(r.cat)}">${esc(r.cat)}</span><b class="exp-amt">${eur(r.amount)}</b>
    <button class="icon-btn" data-act="edit-exp" data-id="${esc(r.id)}" aria-label="Editar gasto">✎</button><button class="icon-btn" data-act="${r.src === 'manual' ? 'del-exp' : 'exp-clear-plan'}" data-id="${esc(r.id)}" aria-label="${r.src === 'manual' ? 'Borrar gasto' : 'Quitar el gasto de este plan'}">×</button></div>`;
}
function expensesPanel() {
  const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() + Math.min(0, ui.expMonth || 0));
  const ym = ymd(m).slice(0, 7), rows = expRows(ym);
  const spent = rows.filter(isSpent).reduce((a, r) => a + r.amount, 0), planned = rows.filter(r => !isSpent(r)).reduce((a, r) => a + r.amount, 0);
  const by = {}; rows.forEach(r => { by[r.cat] = (by[r.cat] || 0) + r.amount; });
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]), mx = cats.length ? cats[0][1] : 1;
  const title = m.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return `<section class="panel exp-panel" id="exp-panel"><div class="section-head"><div><h2>Gastos</h2><p class="muted tiny">${esc(title)}</p></div>
      <div class="week-nav"><button class="icon-btn" data-act="exp-prev" aria-label="Mes anterior">‹</button><button class="text-button" data-act="exp-now">Este mes</button><button class="icon-btn" data-act="exp-next" aria-label="Mes siguiente"${(ui.expMonth || 0) >= 0 ? ' disabled' : ''}>›</button></div></div>
    <div class="recap-grid exp-totals"><div class="stat"><b>${eur(spent)}</b><span>gastado</span></div>${planned ? `<div class="stat"><b>${eur(planned)}</b><span>previsto</span></div>` : ''}</div>
    ${cats.length ? `<div class="exp-bars">${cats.map(([c, v]) => `<div class="exp-bar"><span>${esc(c)}</span><i style="--w:${Math.max(4, Math.round(v / mx * 100))}%;--bc:${expColor(c)}"></i><b>${eur(v)}</b></div>`).join('')}</div>` : ''}
    <form id="exp-form" class="exp-form"><input class="field" name="note" placeholder="En qué (café, taxi…)" aria-label="Concepto"><input class="field exp-amt" name="amount" type="text" inputmode="decimal" placeholder="0,00 €" required aria-label="Importe en euros">${catSelect('')}<input class="field" name="date" type="date" value="${today()}" required aria-label="Día"><button class="primary small">＋ Apuntar gasto</button></form>
    <div class="exp-list">${rows.map(expRow).join('') || '<p class="empty">Todavía no has apuntado nada este mes. Apunta un gasto aquí, con ＋, o añade un precio a un plan de tu agenda.</p>'}</div>
    <details class="sugg-more"><summary>Mis categorías</summary>
      <div class="exp-cats">${expCats().map(c => `<span class="chip exp-catchip"><label class="cat-color" title="Color de ${esc(c)}"><input type="color" data-expcolor="${esc(c)}" value="${expColor(c)}" aria-label="Color de ${esc(c)}"><span style="background:${expColor(c)}"></span></label>${esc(c)}${expCats().length > 1 ? `<button class="icon-btn" data-act="exp-cat-del" data-id="${esc(c)}" aria-label="Quitar la categoría ${esc(c)}">×</button>` : ''}</span>`).join('')}</div>
      <form id="exp-cat-form" class="form-row"><input class="field" name="name" placeholder="Nueva categoría" required aria-label="Nueva categoría"><button class="primary small">Añadir</button></form></details></section>`;
}
const PLAN_ICON = { task: '☷', hobby: '✧', rest: '☾' };
function tlRow(x, nowMin) {
  const cls = `tl k-${x.kind}${x.done ? ' done-slot' : ''}${x.e <= nowMin ? ' past' : ''}${x.s <= nowMin && nowMin < x.e ? ' now' : ''}`;
  const time = `<time><b>${fmtMin(x.s)}</b><small>${fmtMin(x.e)}</small></time>`;
  const now = x.s <= nowMin && nowMin < x.e ? '<em class="now-tag">ahora</em>' : '';
  const attrs = `data-s="${x.s}" data-e="${x.e}" data-k="${x.kind}"`;
  if (x.kind === 'free') return `<li class="${cls}" ${attrs}>${time}<div class="tl-body"><span class="tl-free">Libre · ${dur(x.e - x.s)}</span>${now}${x.e > nowMin && x.e - Math.max(x.s, nowMin) >= MIN_GAP ? `<button class="icon-btn tl-plus" data-act="sugg-go" data-id="${x.s}" aria-label="Ver ideas para este hueco" title="Ver ideas para este hueco">＋</button>` : ''}</div></li>`;
  if (x.kind === 'plan') {
    const pl = byId(data.plan, x.id), real = pl && pl.cost > 0 && showPrice() ? ` <small class="tl-real">${eur(pl.cost)}</small>` : '';
    const row = `<li class="${cls}${same(ui.editPlan, x.id) ? ' editing' : ''}" ${attrs} data-id="${esc(x.id)}"${pl && pl.cat ? ` style="--pc:${expColor(pl.cat)}"` : ''}>${time}<div class="tl-body"><span class="tl-grip" title="Arrastra para recolocar" aria-label="Arrastrar para recolocar">⋮⋮</span><input type="checkbox" data-plan="${esc(x.id)}" ${x.done ? 'checked' : ''} aria-label="Hecho"><span class="tl-name">${PLAN_ICON[x.pkind] ? PLAN_ICON[x.pkind] + ' ' : ''}${esc(x.name)}</span>${real}${now}${!x.done && x.e > nowMin ? `<button class="icon-btn tl-edit" data-act="plan-tomorrow" data-id="${esc(x.id)}" aria-label="Pasar a mañana" title="Pasar a mañana">→<span class="tl-tm"> mañana</span></button>` : ''}<button class="icon-btn tl-edit" data-act="edit-plan" data-id="${esc(x.id)}" aria-label="Editar plan" title="Editar plan">✎</button><button class="icon-btn" data-act="del-plan" data-id="${esc(x.id)}" aria-label="Quitar de mi día">×</button></div></li>`;
    return row + (same(ui.editPlan, x.id) ? planEditHtml(pl, x) : '');
  }
  const del = x.kind === 'event' ? `<button class="icon-btn" data-act="del-event" data-id="${esc(x.id)}" aria-label="Eliminar plan">×</button>` : '';
  const rc = x.kind === 'routine' ? ` style="--rc:${x.color}"` : '';
  const edit = x.kind === 'routine' ? `<button class="icon-btn" data-act="edit-routine" data-id="${esc(x.id)}" data-ds="${today()}" aria-label="Cambiar este horario" title="Cambiar este horario">✎</button>` : '';
  return `<li class="${cls}" ${attrs}${rc}>${time}<div class="tl-body"><span class="tl-name">${x.kind === 'routine' ? '◷' : '▦'} ${esc(x.name)}${x.moved ? ' <small class="tl-real">solo hoy</small>' : ''}</span>${now}${edit}${del}</div></li>`;
}
function planEditHtml(pl, x) {
  if (!pl) return '';
  return `<li class="tl-editor"><form data-form="plan-form" data-id="${esc(pl.id)}" class="plan-form">
    ${pl.kind === 'custom' ? `<label class="fld span2"><span>Nombre</span><input class="field" name="name" value="${esc(pl.text)}" required></label>` : ''}
    <label class="fld"><span>Empecé / empiezo a las</span><input class="field" name="start" type="time" value="${fmtMin(x.s)}" required></label>
    <label class="fld"><span>Terminé / termino a las</span><input class="field" name="end" type="time" value="${fmtMin(x.e)}" required></label>
    ${costFields(pl)}
    <div class="form-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="close-plan-edit">Cerrar</button></div>
    <small class="muted">Ocupa justo ese rato. Cuenta en tu Tracker y lo que viene después se desplaza para no pisarse.</small></form></li>`;
}
/* Primera hora en que cabe algo de `len` minutos desde `from` sin pisar trabajo, franjas ni eventos */
function nextFree(ds, from, len) {
  const fixed = dayInfo(ds).blocks.filter(b => b.kind !== 'plan');
  let c = from;
  for (let i = 0; i < 40; i++) { const hit = fixed.find(b => c < b.e && c + len > b.s); if (!hit) return c; c = hit.e; }
  return c;
}
/* Calcula cómo se mueven los demás planes del día si `pl` ocupa [st, end). Devuelve { moves } o { error } */
function cascadePlans(pl, st, end) {
  const others = data.plan.filter(p => p.date === pl.date && !same(p.id, pl.id) && toMin(p.start) >= st).sort((a, b) => toMin(a.start) - toMin(b.start));
  let cursor = end; const moves = [];
  for (const p of others) {
    const ps = toMin(p.start), pe = toMin(p.end), len = pe - ps;
    if (p.done || ps >= cursor) { cursor = Math.max(cursor, pe); continue; }
    const ns = Math.ceil(nextFree(pl.date, cursor, len) / 5) * 5;
    if (ns + len > 1439) return { error: `No cabe «${p.text}» después: se saldría del día.` };
    moves.push({ p, s: ns, e: ns + len }); cursor = ns + len;
  }
  return { moves };
}
/* ¿Cabe un plan de s a e sin pisar nada más (trabajo, franjas, eventos u otros planes)? */
function planConflict(ds, id, s, e) {
  if (s < 0 || e > 1439 || e <= s) return 'Esa hora se sale del día.';
  const hit = dayInfo(ds).blocks.find(b => !(b.kind === 'plan' && same(b.id, id)) && s < b.e && e > b.s);
  return hit ? `Se solapa con «${hit.name}» (${fmtMin(hit.s)}–${fmtMin(hit.e)}).` : '';
}
function syncPlanLog(pl) {
  if (!(pl.kind === 'hobby' || (pl.kind === 'rest' && pl.refId))) return;
  data.log = data.log.filter(l => !same(l.planId, pl.id));
  const a = byId(data.activities, pl.refId);
  if (pl.done && a) data.log.push({ id: uid(), date: pl.date, activityId: a.id, minutes: pl.realMin || Math.max(5, toMin(pl.end) - toMin(pl.start)), planId: pl.id });
}
function catCard(c, g) {
  const lab = c.kind === 'hobby' ? esc(c.cat).toUpperCase() : c.kind === 'task' ? 'TAREA' : 'DESCANSO';
  const open = c.more && ui.catMenu === c.key;
  const swap = c.more ? `<button type="button" class="cc-swap" data-act="cat-menu" data-id="${esc(c.key)}" aria-expanded="${open}" aria-label="Ver todas las opciones de ${esc(c.cat)}" title="Ver todas las opciones">${open ? '▴' : '↻'}</button>` : '';
  const menu = open ? `<div class="cc-menu" role="menu"><button type="button" class="cc-opt cc-other" data-act="cat-swap" data-id="${esc(c.key)}">↻ Otra distinta</button>${c.all.map((o, i) => `<button type="button" class="cc-opt${o.ref === c.ref ? ' on' : ''}" role="menuitem" data-act="cat-sel" data-id="${esc(c.key)}" data-i="${i}"><span>${esc(o.title)}</span><small>${o.min} min</small></button>`).join('')}</div>` : '';
  return `<div class="cat-card k-${c.kind}" style="--cc:${catColor(c.cat)}"><button type="button" class="sugg-opt cc-main" data-act="plan-add" data-kind="${c.kind}" data-ref="${esc(c.ref)}" data-start="${g.s}" data-min="${c.min}"><small>${lab}</small><b>${esc(c.title)}</b><span>${esc(c.sub)}</span><em>＋</em></button>${swap}${menu}</div>`;
}
function catPicker() {
  const cats = orderedCats();
  if (cats.length < 2) return '';
  const hid = data.settings.hideCats || [];
  return `<div class="cat-pick"><button type="button" class="text-button" data-act="cat-pick">${ui.catOpen ? '▾' : '▸'} Elegir categorías${hid.length ? ` (${hid.length} oculta${hid.length > 1 ? 's' : ''})` : ''}</button>
    ${ui.catOpen ? `<p class="tiny">Salen como mucho ${MAX_CARDS} tarjetas, en el orden de tus categorías (lo cambias en Mis hobbies). Marca las que quieres ver.</p><div class="chips">${cats.map(c => `<label class="chip${hid.includes(c) ? '' : ' active'}"><input type="checkbox" data-cat="${esc(c)}" ${hid.includes(c) ? '' : 'checked'} hidden>${esc(c)}</label>`).join('')}</div>` : ''}</div>`;
}
function gapHtml(g) {
  return `<div class="sugg" data-fs="${g.fs}"><div class="sugg-head"><b>${fmtMin(g.s)}–${fmtMin(g.e)}</b><span>${dur(g.len)} libres. Una idea por categoría: toca y se añade a tu día.</span></div>
    <div class="cat-grid">${g.cards.main.map(c => catCard(c, g)).join('')}</div>
    </div>`;
}
/* ---------- Inicio guiado (solo la primera vez) ---------- */
const needsOnboarding = () => !data.settings.onboarded && (!(data.meta && data.meta.updatedAt) || !!ui.onb);
function finishOnboarding() { data.settings.onboarded = true; data.settings.firstSeen = data.settings.firstSeen || today(); ui.onb = null; save(); page('today'); }
const ONB_LAST = 5;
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
function renderWelcome() {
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
    ${canSignIn ? '<p class="muted">¿Ya usas Planet Me en otro dispositivo? <button type="button" class="text-button" data-act="sync-signin">Entrar con Google</button></p>' : ''}`;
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
    <p class="muted">Tus datos se guardan en este dispositivo. Si inicias sesión con Google, podrás sincronizarlos entre tu móvil y tu ordenador y acceder a ellos desde ambos.</p>
    ${S && S.user ? `<p class="note">✓ Sesión iniciada como ${esc(S.user.email || S.user.name)}.</p>` : ''}
    <div class="form-actions">${canSignIn ? '<button class="primary" data-act="sync-signin">Entrar con Google</button>' : ''}<button class="${canSignIn ? 'text-button' : 'primary'}" data-act="onb-finish">${canSignIn ? 'Ahora no, empezar' : 'Empezar'}</button>${back}</div>`;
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
    <div class="form-actions"><button class="primary small" data-act="export">Guardar una copia</button><button class="text-button" data-act="backup-settings">Entrar con Google</button><button class="text-button" data-act="backup-later">Más tarde</button></div></section>`;
}
function windDownCard(nowMin, ts) {
  const w = windDown();
  if (!w.on || nowMin < toMin(w.time) || data.settings.windDownSeen === ts) return '';
  const n = data.tasks.filter(t => !t.done && t.date === ts).length;
  const msg = n ? `Te ${n === 1 ? 'queda 1 tarea' : 'quedan ' + n + ' tareas'}, pero lo importante ya está. Lo demás puede esperar a mañana.` : 'Has terminado por hoy. Es un buen momento para dejar las pantallas y disfrutar de un rato para ti.';
  return `<section class="panel windown"><p class="eyebrow">DESCONECTAR</p><h2>Ya toca bajar el ritmo ☾</h2><p class="muted">${msg}</p>
    <div class="form-actions"><button class="primary" data-act="wd-rest">Descansar ahora</button>${n ? '<button class="text-button" data-act="wd-tomorrow">Pasar lo pendiente a mañana</button>' : ''}<button class="text-button" data-act="wd-dismiss">Ahora no</button></div></section>`;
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
  if (!ui.onb && needsOnboarding()) ui.onb = { step: 0 };
  if (ui.onb) return renderWelcome();
  const d = new Date(), ts = today(), nowMin = d.getHours() * 60 + d.getMinutes();
  const greeting = { manana: 'Buenos días.', tarde: 'Buenas tardes.', noche: 'Buenas noches.' }[phaseOf(d, themeNow().season)];
  const info = dayInfo(ts);
  const planned = new Set(data.plan.filter(p => p.date === ts && p.kind === 'task').map(p => String(p.refId)));
  const todays = data.tasks.filter(t => !planned.has(String(t.id)) && (t.date === ts || (!t.date && !t.done)))
    .sort((a, b) => (a.done - b.done) || ((b.date === ts) - (a.date === ts)) || PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]);
  const pendingAll = data.tasks.filter(t => !t.done).length;
  const pendingToday = todays.filter(t => !t.done).length + data.plan.filter(p => p.date === ts && p.kind === 'task' && !p.done).length;
  const doneToday = data.tasks.filter(t => t.done && t.doneAt === ts).length + data.plan.filter(p => p.date === ts && p.done && p.kind !== 'task').length;
  const work = workMinutes(ts), heavy = work >= workLimitMin();
  const gaps = suggestionsForToday(info, nowMin), first = gaps[0], rest = gaps.slice(1);
  const slots = info.slots.filter(x => x.kind !== 'free' || x.e > nowMin);
  const total = skyList().length;
  const nowTitle = first && first.s <= nowMin + 5 ? 'Ahora te cabe…' : 'Tu próximo hueco';
  $('#app').innerHTML = `
    <section class="welcome compact"><span class="planet-mask hero-planet" aria-hidden="true"></span><div><p class="eyebrow">${esc(d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase())}</p><h1>${greeting}</h1><p class="muted">${esc(themeLine())}</p><p class="day-line">${esc(dayLine(pendingToday, doneToday, work, heavy, first, nowMin, phaseOf(d, themeNow().season) === 'noche'))}</p></div>
      <div class="welcome-act"><button type="button" class="primary small apuntar" data-act="capture-open">＋ Apuntar</button><span class="star-chip" role="img" aria-label="${total} estrellas">✦ <b>${total}</b></span></div></section>
    ${windDownCard(nowMin, ts)}${backupCard()}
    ${nowStrip(info, nowMin)}
    <section class="panel">
      <div class="section-head"><div><p class="eyebrow">AGENDA</p><h2>Tu día</h2></div><button class="text-button" data-act="go" data-id="calendar">Ver semana →</button></div>
      ${info.allDay.map(ev => `<div class="slot allday"><b>Todo el día</b><span>${esc(ev.name)}</span></div>`).join('')}
      ${slots.length ? `<ol class="timeline">${slots.map(x => tlRow(x, nowMin)).join('')}</ol>` : '<div class="empty">Agenda libre. <button class="text-button" data-act="capture-open">¿Hay algo que quieras apuntar?</button></div>'}
    </section>
    <section class="panel">
      <div class="section-head"><div><p class="eyebrow">HOY</p><h2>Tareas de hoy</h2></div><button class="text-button" data-act="go" data-id="tasks">${pendingAll} pendientes en total →</button></div>
      ${todays.length ? todays.map(t => taskRow(t)).join('') : '<div class="empty">No tienes nada para hoy. <button class="text-button" data-act="capture-open">¿Te apetece añadir algún plan?</button></div>'}
    </section>
    <section class="panel now-panel">
      <p class="eyebrow">${first ? 'TU PRÓXIMO PLAN' : 'HOY'}</p><h2>${first ? nowTitle : 'Sin huecos por hoy'}</h2>
      ${heavy ? `<p class="note">Día largo: ${dur(work)} de trabajo. Solo verás tareas de trabajo de prioridad alta.</p>` : ''}
      ${first ? catPicker() + gapHtml(first) + (rest.length ? `<details class="sugg-more other-gaps"><summary>Otros huecos de hoy (${rest.length})</summary>${rest.map(gapHtml).join('')}</details>` : '') : '<div class="empty">No quedan huecos libres hoy. Disfruta lo que ya tienes en la agenda.</div>'}
    </section>
    ${recapCard()}
    ${showSignin() ? `<section class="panel suggestion signin-card">
      <div><p class="eyebrow">TUS DATOS, EN TODAS PARTES</p><h2>Entra para no perder nada</h2>
        <p class="muted">Con tu cuenta de Google, tus tareas y planes se guardan y se sincronizan entre tu móvil y tu ordenador.</p></div>
      <div class="signin-actions"><button class="primary" data-act="sync-signin">Entrar con Google</button><button class="text-button" data-act="signin-dismiss">Ahora no</button></div>
    </section>` : ''}
    ${skyCard()}
    ${trackerCard()}`;
}

/* ---------- Tareas con espacios ---------- */
const generalName = () => (data.settings.generalName || '').trim() || 'General';
function spaceCard(sp) {
  const id = sp ? sp.id : '';
  const list = data.tasks
    .filter(t => sp ? same(t.spaceId, sp.id) : !t.spaceId || !byId(data.spaces, t.spaceId))
    .sort((a, b) => (a.done - b.done) || (PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]) || (a.date || '9999').localeCompare(b.date || '9999'));
  const pend = list.filter(t => !t.done).length;
  const name = sp ? sp.name : generalName();
  const color = sp ? sp.color : '#e6eee6';
  return `<article class="stack-card space-card"${sp ? ` data-ro-item="${esc(sp.id)}"` : ''}>
    <div class="space-top">${sp ? '<span class="grip" data-ro-grip title="Arrastra para ordenar" aria-label="Arrastrar para ordenar">⋮⋮</span>' + moveBtns() : ''}<span class="pill" style="background:${color}">${esc(name)}</span><small>${pend} pendiente${pend === 1 ? '' : 's'}</small></div>
    <h3>${esc(name)}</h3>
    <div class="space-tasks">${list.filter(t => !t.done).map(t => taskRow(t, false)).join('') || '<p class="empty small">Sin tareas pendientes</p>'}</div>
    ${list.some(t => t.done) ? `<details class="sugg-more done-fold"><summary>Completadas (${list.filter(t => t.done).length})</summary>${list.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).map(t => taskRow(t, false)).join('')}</details>` : ''}
    <form class="form-row mini" data-form="task-form">
      <input type="hidden" name="space" value="${esc(id)}">
      <input class="field" name="name" placeholder="Nueva tarea…" required aria-label="Nueva tarea">
      <div class="mini-row">
        <input class="field date" name="date" type="date" value="" aria-label="Fecha (opcional)">
        ${minutesSelect(0)}${prioritySelect('Media')}
        <button class="primary" aria-label="Añadir tarea">+</button>
      </div>
    </form>
    ${!sp ? '<div class="card-actions"><button class="text-button" data-act="rename-general">Renombrar</button></div>' : ''}
    ${sp ? `<div class="card-actions"><button class="text-button" data-act="toggle-work" data-id="${esc(sp.id)}">${isWorkSpace(sp) ? 'Espacio de trabajo ✓' : 'Marcar como trabajo'}</button><button class="text-button" data-act="rename-space" data-id="${esc(sp.id)}">Renombrar</button><button class="text-button danger" data-act="del-space" data-id="${esc(sp.id)}">Eliminar</button></div>` : ''}
  </article>`;
}
const addDaysYmd = n => { const x = new Date(); x.setDate(x.getDate() + n); return ymd(x); };
function renderTaskDays() {
  const ts = today(), tom = addDaysYmd(1), wk = addDaysYmd(7);
  const pend = data.tasks.filter(t => !t.done).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || PRIO_RANK[prioOf(a)] - PRIO_RANK[prioOf(b)]);
  const groups = [['Atrasadas', t => t.date && t.date < ts, 'late'], ['Hoy', t => t.date === ts], ['Mañana', t => t.date === tom], ['Esta semana', t => t.date > tom && t.date <= wk], ['Más adelante', t => t.date > wk], ['Sin fecha', t => !t.date]];
  const done = data.tasks.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const html = groups.map(([name, fn, cls]) => { const l = pend.filter(fn); return l.length ? `<section class="panel day-group ${cls || ''}"><div class="section-head"><div><h2>${name}</h2></div><small class="muted">${l.length}</small></div>${l.map(t => taskRow(t)).join('')}</section>` : ''; }).join('');
  return `<section class="panel"><h2>Nueva tarea</h2>
      <form class="form-row mini" data-form="task-form">
        <input class="field" name="name" placeholder="Nueva tarea…" required aria-label="Nueva tarea">
        <div class="mini-row"><select name="space" aria-label="Espacio"><option value="">${esc(generalName())}</option>${data.spaces.map(sp => `<option value="${esc(sp.id)}">${esc(sp.name)}</option>`).join('')}</select>
          <input class="field date" name="date" type="date" value="" aria-label="Fecha (opcional)">${minutesSelect(0)}${prioritySelect('Media')}${repeatSelect('')}<button class="primary" aria-label="Añadir tarea">+</button></div>
      </form></section>
    ${html || '<section class="panel"><p class="empty">Sin tareas pendientes. ¡Disfruta del día! ✦ <button class="text-button" data-act="capture-open">¿Apuntas algo?</button></p></section>'}
    ${done.length ? `<section class="panel"><details class="sugg-more"><summary>Completadas (${done.length})</summary>${done.map(t => taskRow(t)).join('')}</details></section>` : ''}`;
}
function renderTasks() {
  const seg = `<div class="seg" role="tablist" aria-label="Cómo ver tus tareas"><button type="button" role="tab" class="${ui.taskView === 'spaces' ? 'on' : ''}" data-act="task-view" data-id="spaces">Por espacio</button><button type="button" role="tab" class="${ui.taskView === 'days' ? 'on' : ''}" data-act="task-view" data-id="days">Por día</button></div>`;
  if (ui.taskView === 'days') { $('#app').innerHTML = head('Mis tareas', 'Saca las ideas de tu cabeza y dales un lugar.') + seg + renderTaskDays(); return; }
  const loose = data.tasks.some(t => !t.spaceId || !byId(data.spaces, t.spaceId));
  $('#app').innerHTML = head('Mis tareas', 'Saca las ideas de tu cabeza y dales un lugar.') + seg + `
    <section class="panel">
      <h2>Crea un espacio</h2>
      <form id="space-form" class="form-row"><input class="field" name="name" placeholder="Ej. Trabajo, Máster, Boda…" required maxlength="40"><button class="primary">Guardar</button>
        <label class="check span-all"><input type="checkbox" name="work"> Es un espacio de trabajo ${ask('Los días largos no verás sus tareas como sugerencia, salvo las prioritarias.')}</label></form>
    </section>
    <div class="section-head"><div><h2>Tus espacios</h2></div></div>
    ${data.spaces.length > 1 ? `<p class="muted tiny sort-note">${data.settings.spaceCustom ? 'Los has ordenado a tu gusto. <button class="text-button" data-act="space-az">Volver al orden A–Z</button>' : 'Van por orden alfabético. Arrastra ⋮⋮ para ordenarlos a tu gusto.'}</p>` : ''}
    <div class="stack-grid" data-ro="spaces">${orderedSpaces().map(spaceCard).join('')}${loose || !data.spaces.length ? spaceCard(null) : ''}</div>`;
}

/* ---------- Calendario ---------- */
function gcalLink(ev) {
  const base = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(ev.name);
  const d = ev.date.replace(/-/g, '');
  if (ev.allDay) { const n = parseYmd(ev.date); n.setDate(n.getDate() + 1); return `${base}&dates=${d}/${ymd(n).replace(/-/g, '')}`; }
  const e = ev.end && toMin(ev.end) > toMin(ev.time) ? ev.end : fmtMin(Math.min(toMin(ev.time) + 60, 1439));
  return `${base}&dates=${d}T${ev.time.replace(':', '')}00/${d}T${e.replace(':', '')}00`;
}
const TR_TIMES = (() => { const a = []; for (let m = 0; m <= 1410; m += 30) a.push(fmtMin(m)); a.push('23:59'); return a; })();
const typeRoutines = k => data.routines.filter(r => norm(r.name) === k);
function typeList() { // un «tipo» por cada nombre de rutina (Trabajo, Comida…)
  const m = new Map();
  data.routines.forEach(r => { const k = norm(r.name); if (!m.has(k)) m.set(k, { k, id: r.id, name: r.name, color: routineColor(r), work: isWorkRoutine(r) }); });
  return [...m.values()];
}
function typeMap(k) { // {día: [{start,end}]} ordenado
  const m = {}; WEEK_ORDER.forEach(d => { m[d] = []; });
  typeRoutines(k).forEach(r => r.days.forEach(d => m[d].push({ start: r.start, end: r.end })));
  WEEK_ORDER.forEach(d => m[d].sort((a, b) => toMin(a.start) - toMin(b.start)));
  return m;
}
function typeSave(k, map, meta) { // reconstruye las rutinas del tipo a partir del mapa por días
  const old = typeRoutines(k), over = {};
  old.forEach(r => { over[r.start + '|' + r.end] = { ...(over[r.start + '|' + r.end] || {}), ...(r.over || {}) }; });
  const g = new Map();
  WEEK_ORDER.forEach(d => map[d].forEach(x => { const key = x.start + '|' + x.end; if (!g.has(key)) g.set(key, { start: x.start, end: x.end, days: [] }); g.get(key).days.push(d); }));
  const pos = data.routines.findIndex(r => norm(r.name) === k);
  data.routines = data.routines.filter(r => norm(r.name) !== k);
  const nr = [...g.values()].map(x => ({ id: uid(), name: meta.name, color: meta.color, work: !!meta.work, days: x.days, start: x.start, end: x.end, over: over[x.start + '|' + x.end] || {} }));
  data.routines.splice(pos < 0 ? data.routines.length : pos, 0, ...nr);
}
const typeMeta = k => { const r = typeRoutines(k)[0]; return r ? { name: r.name, color: routineColor(r), work: isWorkRoutine(r) } : null; };
function typeCard(t) {
  const map = typeMap(t.k), open = ui.rtOpen === t.k, tot = WEEK_ORDER.filter(d => map[d].length).length;
  const sel = (cur, f, d, i) => `<select class="rt-sel" data-tr="${f}" data-k="${esc(t.k)}" data-dow="${d}" data-i="${i}" aria-label="${f === 'start' ? 'Desde' : 'Hasta'}">${(TR_TIMES.includes(cur) ? TR_TIMES : [...TR_TIMES, cur].sort()).map(x => `<option${x === cur ? ' selected' : ''}>${x}</option>`).join('')}</select>`;
  const body = open ? `<div class="rt-body">
      <div class="rt-meta"><input class="field" data-tr="name" data-k="${esc(t.k)}" value="${esc(t.name)}" aria-label="Nombre"><input class="color-in" type="color" data-tr="color" data-k="${esc(t.k)}" value="${esc(t.color)}" aria-label="Color"><label class="check"><input type="checkbox" data-tr="work" data-k="${esc(t.k)}"${t.work ? ' checked' : ''}> Es trabajo ${ask('Si lo marcas, estas horas suman a tu jornada de trabajo y los días libres las quitan.')}</label></div>
      ${WEEK_ORDER.map(d => `<div class="rt-day"><b>${DAY_SHORT[d]}</b><div class="rt-ranges">${map[d].map((x, i) => `<span class="rt-range">${sel(x.start, 'start', d, i)}<span>–</span>${sel(x.end, 'end', d, i)}<button type="button" class="icon-btn" data-act="tr-del" data-k="${esc(t.k)}" data-dow="${d}" data-i="${i}" aria-label="Quitar este tramo">×</button></span>`).join('') || '<span class="muted tiny">Libre</span>'}<button type="button" class="text-button tp-btn" data-act="tr-add" data-k="${esc(t.k)}" data-dow="${d}">＋ ${map[d].length ? 'otro tramo' : 'poner horas'}</button>${map[d].length ? `<button type="button" class="text-button tp-btn" data-act="tr-copy" data-k="${esc(t.k)}" data-dow="${d}" title="Copiar este horario de lunes a viernes">⧉ L–V</button>` : ''}</div></div>`).join('')}
      <div class="card-actions"><button type="button" class="text-button danger" data-act="del-brush" data-id="${esc(t.id)}">Quitar «${esc(t.name)}» de toda la semana</button></div></div>` : '';
  return `<div class="rtype${open ? ' open' : ''}" style="--rc:${t.color}"><button type="button" class="rt-head" data-act="rt-toggle" data-k="${esc(t.k)}" aria-expanded="${open}"><i class="rdot"></i><b>${esc(t.name)}</b><small class="muted">${tot ? tot + (tot === 1 ? ' día' : ' días') : ''}</small><span class="grow"></span><span>${open ? '▴' : '▾'}</span></button>${body}</div>`;
}
function dayOffRanges() {
  const ds = [...(data.settings.daysOff || [])].filter(d => d >= today()).sort(), out = [];
  ds.forEach(d => { const l = out[out.length - 1]; if (l && addToYmd(l.to, 1) === d) l.to = d; else out.push({ from: d, to: d }); });
  return out;
}
const addToYmd = (ds, n) => { const x = parseYmd(ds); x.setDate(x.getDate() + n); return ymd(x); };

/* ---------- Plantillas de semana ---------- */
const TPL_BUILTIN = [
  { id: 'b-oficina', name: 'Oficina', desc: 'Trabajo de lunes a viernes (9–14 y 15–18) y comida de 14 a 15', routines: [
    { name: 'Trabajo', work: true, color: '#7fb6e6', days: [1, 2, 3, 4, 5], start: '09:00', end: '14:00' },
    { name: 'Trabajo', work: true, color: '#7fb6e6', days: [1, 2, 3, 4, 5], start: '15:00', end: '18:00' },
    { name: 'Comida', work: false, color: '#e8b64a', days: [1, 2, 3, 4, 5], start: '14:00', end: '15:00' }] },
  { id: 'b-media', name: 'Media jornada', desc: 'Trabajo de lunes a viernes de 9 a 14 y comida de 14 a 15', routines: [
    { name: 'Trabajo', work: true, color: '#7fb6e6', days: [1, 2, 3, 4, 5], start: '09:00', end: '14:00' },
    { name: 'Comida', work: false, color: '#e8b64a', days: [1, 2, 3, 4, 5], start: '14:00', end: '15:00' }] },
  { id: 'b-clases', name: 'Clases por la mañana', desc: 'Clases de lunes a viernes de 8:30 a 14:30 y comida de 14:30 a 15:30', routines: [
    { name: 'Clases', work: true, color: '#9bc59b', days: [1, 2, 3, 4, 5], start: '08:30', end: '14:30' },
    { name: 'Comida', work: false, color: '#e8b64a', days: [1, 2, 3, 4, 5], start: '14:30', end: '15:30' }] },
  { id: 'b-tarde', name: 'Turno de tarde', desc: 'Trabajo de lunes a viernes de 15 a 22 y comida de 13:30 a 14:30', routines: [
    { name: 'Trabajo', work: true, color: '#7fb6e6', days: [1, 2, 3, 4, 5], start: '15:00', end: '22:00' },
    { name: 'Comida', work: false, color: '#e8b64a', days: [1, 2, 3, 4, 5], start: '13:30', end: '14:30' }] }
];
const userTpls = () => Array.isArray(data.settings.weekTemplates) ? data.settings.weekTemplates : [];
const allTpls = () => [...TPL_BUILTIN.map(t => ({ ...t, builtin: true })), ...userTpls()];
function tplPanel() {
  const row = t => `<div class="tpl-row"><div><b>${esc(t.name)}</b><small class="muted">${esc(t.desc || ((t.routines || []).length + ' bloques de tu semana'))}</small></div><span class="grow"></span><button type="button" class="text-button" data-act="tpl-apply" data-id="${esc(t.id)}">Usar</button>${t.builtin ? '' : `<button type="button" class="icon-btn" data-act="tpl-del" data-id="${esc(t.id)}" aria-label="Borrar la plantilla ${esc(t.name)}">×</button>`}</div>`;
  return `<h3 class="sub-title">Plantillas de semana ${ask('Guarda tu semana tal como está para recuperarla cuando quieras (vacaciones, semana de exámenes…). Al usar una plantilla se sustituye tu horario actual; puedes deshacerlo.')}</h3>
    <div class="tpl-list">${allTpls().map(row).join('')}</div>
    <form id="tpl-form" class="form-row"><input class="field" name="name" placeholder="Nombre: Semana de exámenes…" required aria-label="Nombre de la plantilla"${data.routines.length ? '' : ' disabled'}><button class="primary small"${data.routines.length ? '' : ' disabled'}>Guardar mi semana actual</button></form>`;
}

/* ---------- Ideas con enlace (afiliados, opcionales) ---------- */
const affList = () => (Array.isArray(window.AFILIADOS) ? window.AFILIADOS : []).filter(x => x && /^https:\/\//.test(x.url || '') && x.title);
const affAvailable = () => affList().length > 0;
const affOn = () => affAvailable() && data.settings.affiliates === true;
function affFor(a) {
  const hay = norm([a.name, a.stack, a.tags].join(' '));
  const hit = affList().filter(x => (x.match || []).some(k => hay.includes(norm(k))));
  return hit.find(x => x.own) || hit[0] || null;
}
function affHtml(a) {
  if (!affOn()) return '';
  const x = affFor(a); if (!x) return '';
  return `<p class="aff"><span aria-hidden="true">🛍</span> <a href="${esc(x.url)}" target="_blank" rel="${x.own ? 'noopener' : 'sponsored noopener'}">${esc(x.title)}</a> <small>${x.own ? 'de Planet Planners &amp; Merch' : 'enlace afiliado' + (x.shop ? ' · ' + esc(x.shop) : '')}</small></p>`;
}
function hoursPanel() {
  const er = byId(data.routines, ui.editRoutine);
  const rv = er || { name: '', start: '09:00', end: '17:00', days: [1, 2, 3, 4, 5], work: false, color: ROUTINE_COLORS[data.routines.length % ROUTINE_COLORS.length] };
  const rd = er && ui.routineDay && routineOn(er, ui.routineDay) !== null ? ui.routineDay : null, on = rd ? routineOn(er, rd) : null;
  const importedCount = data.events.filter(e => e.src === 'ics').length;
  const fmtR = r => r.from === r.to ? fmtDate(r.from) : `${fmtDate(r.from)} – ${fmtDate(r.to)}`;
  return `<section class="panel hours-panel" id="hours-panel">
    <div class="section-head"><div><p class="eyebrow">AJUSTES DEL CALENDARIO</p><h2>Mi horario ${ask('Pon tu trabajo, tus comidas, el gimnasio… con sus horas de cada día. Se repite cada semana y no cuenta como tiempo libre.')}</h2></div><button class="text-button" data-act="hours-close">Cerrar ✕</button></div>
    <h3 class="sub-title">Tu semana ${ask('Abre un tipo (Trabajo, Comida…) y elige las horas de cada día con los desplegables. Con × quitas un tramo y con ＋ añades otro. Lo que pongas se repite cada semana y no cuenta como tiempo libre.')}</h3>
    <div class="rtypes">${typeList().map(typeCard).join('') || '<small class="muted">Aún no tienes nada en tu semana. Crea el primero aquí abajo.</small>'}</div>
    <form id="brush-form" class="form-row brush-form"><input class="field" name="name" placeholder="Nuevo: Trabajo, Comida, Gimnasio…" required aria-label="Nombre">
      <div class="swatches"><input class="color-in" type="color" name="color" value="${ROUTINE_COLORS[typeList().length % ROUTINE_COLORS.length]}" aria-label="Color">${ROUTINE_COLORS.map(c => `<button type="button" class="sw" data-act="pick-color" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
      <label class="check"><input type="checkbox" name="work"> Es trabajo</label><button class="primary small">Crear</button></form>
    ${tplPanel()}
    <h3 class="sub-title">Días libres ${ask('Festivos o vacaciones: esos días no cuenta tu trabajo. También puedes marcar un día con «Libre» en su cabecera.')}</h3>
    <form data-form="dayoff-form" class="form-row"><input class="field" name="from" type="date" required aria-label="Desde"><input class="field" name="to" type="date" aria-label="Hasta (opcional)"><button class="primary small">Marcar libres</button></form>
    <div class="chips">${dayOffRanges().map(r => `<span class="chip on">${esc(fmtR(r))}<button type="button" class="icon-btn" data-act="dayoff-del" data-from="${r.from}" data-to="${r.to}" aria-label="Quitar">×</button></span>`).join('') || '<small class="muted">Ningún día libre próximo.</small>'}</div>
    <h3 class="sub-title">Tu jornada</h3>
    <form id="settings-form" class="form-grid">
      <label class="fld"><span>Empiezo a las</span><input class="field" name="dayStart" type="time" value="${esc(data.settings.dayStart)}" required></label>
      <label class="fld"><span>Termino a las</span><input class="field" name="dayEnd" type="time" value="${esc(data.settings.dayEnd)}" required></label>
      <label class="fld span2"><span>Límite de trabajo al día (horas) ${ask('Los días que pasas de este límite no verás más tareas de trabajo como sugerencia, salvo las prioritarias.')}</span><input class="field" name="workLimit" type="number" min="1" max="16" step="0.5" value="${esc(data.settings.workLimit || 6)}"></label>
      <div class="form-actions span2"><button class="primary small">Guardar jornada</button></div>
    </form>
    <details class="sugg-more" id="routine-form-wrap"${er ? ' open' : ''}><summary>Poner horas exactas</summary>
    <h3 class="sub-title">${er ? 'Editar «' + esc(er.name) + '»' : 'Añadir una rutina'}</h3>
    <form id="routine-form" class="form-grid">
      <label class="fld span2"><span>Nombre</span><input class="field" name="name" placeholder="Ej. Trabajo, Comida, Gimnasio" value="${esc(rv.name)}" required></label>
      <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${esc(rv.start)}" required></label>
      <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${esc(rv.end)}" required></label>
      <div class="fld span2"><span>Días</span><div class="days">${WEEK_ORDER.map(d => `<label><input type="checkbox" name="day" value="${d}"${rv.days.includes(d) ? ' checked' : ''}><span>${DAY_SHORT[d]}</span></label>`).join('')}</div></div>
      <div class="fld span2"><span>Color</span><div class="swatches"><input class="color-in" type="color" name="color" value="${esc(routineColor(rv))}" aria-label="Color de la rutina">${ROUTINE_COLORS.map(c => `<button type="button" class="sw" data-act="pick-color" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div></div>
      <label class="check span2"><input type="checkbox" name="work"${isWorkRoutine(rv) ? ' checked' : ''}> Cuenta como trabajo ${ask('Si lo marcas, estas horas suman a tu jornada de trabajo.')}</label>
      <div class="form-actions span2"><button class="primary">${er ? 'Guardar cambios' : 'Añadir rutina'}</button>${er ? '<button type="button" class="text-button" data-act="cancel-routine-edit">Cancelar</button>' : ''}</div>
    </form>
    ${rd ? `<div class="over-box"><h3 class="sub-title">Solo el ${esc(parseYmd(rd).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }))} ${ask('Cambia esta rutina solo ese día. El resto de la semana sigue igual.')}</h3>
      <form data-form="routine-over-form" data-id="${esc(er.id)}" data-ds="${rd}" class="form-row">
        <input class="field" name="start" type="time" value="${esc(on.start)}" required aria-label="Desde"><input class="field" name="end" type="time" value="${esc(on.end)}" required aria-label="Hasta"><button class="primary small">Mover solo este día</button></form>
      <div class="card-actions"><button class="text-button" data-act="routine-skip" data-id="${esc(er.id)}" data-ds="${rd}">No la hago este día</button>${on.moved ? `<button class="text-button" data-act="routine-unover" data-id="${esc(er.id)}" data-ds="${rd}">Volver al horario normal</button>` : ''}</div></div>` : ''}
    </details>
    <details class="sugg-more"><summary>Importar desde Google Calendar</summary>
      <p class="tiny">En calendar.google.com → Configuración → Importar y exportar → Exportar. Descomprime el .zip y sube aquí el .ics. Entran los eventos desde hace 60 días; los que se repiten, solo con su primera fecha.</p>
      <label class="primary file-btn">Importar archivo .ics<input type="file" id="import-ics" accept=".ics,text/calendar" hidden></label>
      ${importedCount ? `<button class="text-button danger" data-act="clear-ics">Quitar los ${importedCount} eventos importados</button>` : ''}</details>
  </section>`;
}
/* Panel de edición rápida del calendario: añadir en un hueco o editar un plan */
function calPanel() {
  if (ui.slot) {
    const { ds, s: ss, e: ee } = ui.slot, dow = parseYmd(ds).getDay(), end = Math.min(ee, ss + 60);
    return `<section class="panel cal-panel" id="cal-panel"><p class="eyebrow">AÑADIR EN ${esc(parseYmd(ds).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase())}</p>
      <h2>Hueco libre ${fmtMin(ss)}–${fmtMin(ee)}</h2>
      <form data-form="slot-form" class="form-grid">
        <label class="fld span2"><span>¿Qué quieres poner?</span><input class="field" name="name" placeholder="Ej. Dentista, comer con mamá…" required></label>
        <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${fmtMin(ss)}" required></label>
        <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${fmtMin(end)}" required></label>
        <label class="fld span2"><span>Tipo</span><select name="kind"><option value="plan">Plan solo este día</option><option value="routine">Rutina que se repite (comida, gimnasio…)</option><option value="work">Trabajo que se repite</option></select></label>
        <div class="fld span2"><span>Si se repite, estos días</span><div class="days">${WEEK_ORDER.map(d => `<label><input type="checkbox" name="day" value="${d}"${d === dow ? ' checked' : ''}><span>${DAY_SHORT[d]}</span></label>`).join('')}</div></div>
        ${costFields({})}
        <div class="form-actions span2"><button class="primary">Añadir</button><button type="button" class="text-button" data-act="cal-close">Cancelar</button></div>
      </form></section>`;
  }
  if (ui.calRoutine) {
    const { id, ds } = ui.calRoutine, r = byId(data.routines, id), on = r && routineOn(r, ds);
    if (r && on) {
      const dl = parseYmd(ds).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
      return `<section class="panel cal-panel" id="cal-panel"><p class="eyebrow">${esc(dl)}</p><h2>${esc(r.name)} · ${esc(on.start)}–${esc(on.end)}${on.moved ? ' <small class="tl-real">movida solo hoy</small>' : ''}</h2>
        <div class="card-actions"><button class="primary small" data-act="routine-skip" data-id="${esc(r.id)}" data-ds="${ds}">Quitar solo este día</button>${on.moved ? `<button class="text-button" data-act="routine-unover" data-id="${esc(r.id)}" data-ds="${ds}">Volver al horario normal</button>` : ''}<button class="text-button" data-act="edit-routine" data-id="${esc(r.id)}" data-ds="${ds}">Cambiar la rutina…</button><button class="text-button" data-act="cal-close">Cerrar</button></div>
        <form data-form="routine-over-form" data-id="${esc(r.id)}" data-ds="${ds}" class="form-row"><span class="muted tiny">Moverla solo este día:</span><input class="field" name="start" type="time" value="${esc(on.start)}" required aria-label="Desde"><input class="field" name="end" type="time" value="${esc(on.end)}" required aria-label="Hasta"><button class="primary small">Mover</button></form>
        <p class="tiny muted">El resto de la semana sigue igual.</p></section>`;
    }
  }
  const pl = ui.calEdit && byId(data.plan, ui.calEdit);
  if (pl) {
    const linked = pl.kind !== 'custom';
    return `<section class="panel cal-panel" id="cal-panel"><p class="eyebrow">Editar plan</p><h2>${esc(pl.text)}</h2>
      <form data-form="cal-plan-form" data-id="${esc(pl.id)}" class="form-grid">
        <label class="fld span2"><span>Nombre${linked ? ' (viene de tus ' + (pl.kind === 'task' ? 'tareas' : 'hobbies') + ')' : ''}</span><input class="field" name="name" value="${esc(pl.text)}" ${linked ? 'readonly' : 'required'}></label>
        <label class="fld"><span>Día</span><input class="field" name="date" type="date" value="${esc(pl.date)}" required></label>
        <span></span>
        <label class="fld"><span>Desde</span><input class="field" name="start" type="time" value="${esc(pl.start)}" required></label>
        <label class="fld"><span>Hasta</span><input class="field" name="end" type="time" value="${esc(pl.end)}" required></label>
        ${costFields(pl)}
        <div class="form-actions span2"><button class="primary">Guardar</button><button type="button" class="text-button" data-act="cal-close">Cancelar</button><button type="button" class="text-button danger" data-act="del-plan" data-id="${esc(pl.id)}">Eliminar</button></div>
      </form></section>`;
  }
  return '';
}
function renderCalendar() {
  const ts = today();
  const monday = mondayOf(new Date()); monday.setDate(monday.getDate() + ui.weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(monday); x.setDate(x.getDate() + i); return x; });
  const ds0 = ymd, infos = days.map(d => dayInfo(ymd(d))), nowD = new Date(), nowMin = nowD.getHours() * 60 + nowD.getMinutes();
  const allB = infos.flatMap(i => i.blocks), anyAll = infos.some(i => i.allDay.length);
  const lo = Math.max(0, Math.min(Math.floor(toMin(data.settings.dayStart) / 60), ...allB.map(b => Math.floor(b.s / 60)))), hi = Math.min(24, Math.max(Math.ceil(toMin(data.settings.dayEnd) / 60), ...allB.map(b => Math.ceil(b.e / 60))));
  const todayIdx = days.findIndex(d => ymd(d) === ts), sel = ui.calDay != null ? ui.calDay : (todayIdx >= 0 ? todayIdx : 0);
  const range = `${days[0].toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`;
  const upcoming = [...data.events.filter(e => e.date >= ts), ...data.plan.filter(p => p.kind === 'custom' && p.date >= ts).map(p => ({ id: p.id, name: p.text, date: p.date, time: p.start, end: p.end, isPlan: true, cat: p.cat, cost: p.cost }))].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 12);
  const weekHtml = `
    <section class="panel">
      <div class="section-head"><div><p class="eyebrow">SEMANA</p><h2>${esc(range)}</h2></div>
        <div class="week-nav"><button class="text-button${ui.hours ? ' on' : ''}" data-act="hours-toggle" aria-expanded="${ui.hours}">⚙ Mi horario</button><button class="icon-btn" data-act="week-prev" aria-label="Semana anterior">‹</button><button class="text-button" data-act="week-today">Hoy</button><button class="icon-btn" data-act="week-next" aria-label="Semana siguiente">›</button></div></div>
      <div class="gtabs" role="tablist" aria-label="Día de la semana">${days.map((d, i) => `<button type="button" role="tab" class="${i === sel ? 'on' : ''}${ds0(d) === ts ? ' is-today' : ''}" data-act="cal-day" data-id="${i}">${esc(d.toLocaleDateString('es-ES', { weekday: 'narrow' }))}<small>${d.getDate()}</small></button>`).join('')}</div>
      <div class="gridwrap">
        <div class="gaxis" aria-hidden="true"><div class="ghead"></div>${anyAll ? '<div class="gallday"></div>' : ''}<div class="gbody" style="height:${(hi - lo) * 48}px">${Array.from({ length: hi - lo }, (_, k) => `<span style="top:${k * 48}px">${lo + k}:00</span>`).join('')}</div></div>
        <div class="week gweek" data-lo="${lo}" data-hi="${hi}">${days.map((d, i) => {
          const ds = ymd(d), info = infos[i], off = isDayOff(ds);
          const bl = laneLayout(info.blocks.filter(x => x.kind !== 'off'));
          const nowLine = ds === ts && nowMin >= lo * 60 && nowMin <= hi * 60 ? `<i class="gnow" style="top:${(nowMin - lo * 60) * GRID_PX}px"></i>` : '';
          return `<article class="day ${ds === ts ? 'today' : ''}${off ? ' off' : ''}${i === sel ? ' sel' : ''}" data-dow="${d.getDay()}">
            <header class="ghead"><div><strong>${esc(d.toLocaleDateString('es-ES', { weekday: 'short' }))}</strong><span>${d.getDate()}</span></div><button type="button" class="dayoff-btn${off ? ' on' : ''}" data-act="day-off" data-ds="${ds}" aria-pressed="${off}" title="${off ? 'Quitar día libre' : 'Marcar como día libre (sin trabajo)'}">${off ? 'Libre ✓' : 'Libre'}</button><small class="free-total">Libre: ${dur(info.freeTotal)}</small></header>
            ${anyAll ? `<div class="gallday">${info.allDay.map(ev => `<span class="slot allday"><span>${esc(ev.name)}</span><button class="icon-btn" data-act="del-event" data-id="${esc(ev.id)}" aria-label="Eliminar plan">×</button></span>`).join('')}</div>` : ''}
            <div class="gcol" data-ds="${ds}" style="height:${(hi - lo) * 48}px">${bl.map(x => gridBlock(x, ds, lo)).join('')}${nowLine}</div>
          </article>`;
        }).join('')}</div>
      </div>
    </section>`;
  const plansHtml = `
    <section class="panel">
      <h2>Añadir un plan ${ask('Un plan es cualquier cosa que quieras colocar en tu día. Aparece en tu semana y en Mi día.')}</h2>
      <form id="event-form" class="form-row">
        <input class="field" name="name" placeholder="Nombre del plan" required>
        <input class="field" name="date" type="date" value="${ts}" required>
        <input class="field" name="time" type="time" value="17:00" required aria-label="Desde">
        <input class="field" name="end" type="time" value="18:00" required aria-label="Hasta">
        <button class="primary">Añadir</button>
      </form>
      <div class="calendar-list">${upcoming.map(e => `<div class="calendar-event"${e.cat ? ` style="--pc:${expColor(e.cat)}"` : ''}><b>${fmtDate(e.date)} · ${e.allDay ? 'Todo el día' : esc(e.time) + (e.end ? '–' + esc(e.end) : '')}</b>${e.cat ? `<span class="chip exp-cat" style="--bc:${expColor(e.cat)}">${esc(e.cat)}</span> ` : ''}${e.cost > 0 && showPrice() ? `<small class="tl-real">${eur(e.cost)}</small> ` : ''}${esc(e.name)}
        <a class="text-button" href="${esc(gcalLink(e))}" target="_blank" rel="noopener">+ Google</a>
        ${e.isPlan ? `<button class="icon-btn" data-act="cal-edit" data-id="${esc(e.id)}" aria-label="Editar plan">✎</button>` : ''}<button class="icon-btn" data-act="${e.isPlan ? 'del-plan' : 'del-event'}" data-id="${esc(e.id)}" aria-label="Eliminar plan">×</button></div>`).join('') || '<p class="empty">No tienes planes próximos. Pulsa en un hueco libre para añadir uno.</p>'}</div>
    </section>`;
  const tab = ui.calTab === 'planes' ? 'planes' : 'semana';
  const seg = `<div class="seg hseg" role="tablist" aria-label="Calendario">${[['semana', 'Calendario'], ['planes', 'Mis planes']].map(([v, n]) => `<button type="button" role="tab" class="${tab === v ? 'on' : ''}" data-act="cal-tab" data-id="${v}">${n}</button>`).join('')}</div>`;
  $('#app').innerHTML = head('Mi calendario', tab === 'planes' ? 'Tus planes de los próximos días: añádelos, edítalos o bórralos.' : 'Toca un hueco para añadir algo, o un bloque para editarlo.') + seg + (tab === 'planes' ? calPanel() + plansHtml : (ui.hours ? hoursPanel() : '') + calPanel() + weekHtml);
}

/* ---------- Importar .ics ---------- */
function parseICS(text) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const out = []; let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') { if (cur && cur.DTSTART) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const key = line.slice(0, i).split(';')[0].toUpperCase();
    if (['SUMMARY', 'DTSTART', 'DTEND', 'UID', 'STATUS'].includes(key)) cur[key] = line.slice(i + 1);
  }
  return out;
}
function parseDT(v) {
  const m = String(v).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2] - 1, +m[3]];
  if (m[4] === undefined) return { date: new Date(y, mo, d), allDay: true };
  return { date: m[7] ? new Date(Date.UTC(y, mo, d, +m[4], +m[5])) : new Date(y, mo, d, +m[4], +m[5]), allDay: false };
}
function importICS(text) {
  const limit = new Date(); limit.setDate(limit.getDate() - 60);
  const minDate = ymd(limit);
  let added = 0;
  const push = ev => { if (ev.date >= minDate && !data.events.some(x => x.uid === ev.uid)) { data.events.push({ id: uid(), src: 'ics', ...ev }); added++; } };
  for (const ev of parseICS(text)) {
    if (ev.STATUS === 'CANCELLED') continue;
    const s = parseDT(ev.DTSTART); if (!s) continue;
    const e = ev.DTEND ? parseDT(ev.DTEND) : null;
    const name = (ev.SUMMARY || 'Sin título').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
    const base = (ev.UID || name) + '|' + ev.DTSTART;
    if (s.allDay) {
      const end = e ? e.date : new Date(s.date.getTime() + 864e5);
      const d = new Date(s.date);
      for (let n = 0; d < end && n < 31; n++, d.setDate(d.getDate() + 1)) push({ name, date: ymd(d), time: '00:00', end: '', allDay: true, uid: base + '|' + ymd(d) });
    } else {
      const ds = ymd(s.date);
      push({ name, date: ds, time: hm(s.date), end: e ? (ymd(e.date) === ds ? hm(e.date) : '23:59') : '', allDay: false, uid: base });
    }
  }
  return added;
}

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
  if (s.tags && !f.dataset.ttags) f.tags.value = s.tags;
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
  $('#app').innerHTML = head('Tracker', 'Lo que haces, cuánto y cuándo. Para disfrutarlo, no para exigirte.') + `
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

function hobbyBlock(cat, edit) {
  const acts = data.activities.filter(a => a.stack === cat);
  const cards = acts.map(a => {
    const wk = weekCount(a.id), g = goalOf(a), tn = logsOf(a.id).filter(l => l.date === today()).length;
    if (edit && same(edit.id, a.id)) return `<article class="stack-card editing"><form class="task-edit" data-form="activity-edit-form" data-id="${esc(a.id)}" autocomplete="off">
      <input class="field" name="name" value="${esc(a.name)}" required aria-label="Nombre del hobby">
      <div class="edit-grid">
        <label class="fld"><span>Categoría</span><input class="field" name="stack" list="stack-list-edit" value="${esc(a.stack)}" required></label><datalist id="stack-list-edit">${orderedCats().map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <label class="fld"><span>Minutos</span><input class="field" name="minutes" type="number" min="5" max="480" step="5" value="${esc(a.minutes)}"></label>
        <label class="fld"><span>Energía</span><select name="energy">${opts(ENERGY, a.energy)}</select></label>
        <label class="fld"><span>Veces/semana</span><input class="field" name="goal" type="number" min="0" max="14" placeholder="Opcional" value="${goalOf(a) || ''}"></label>
      </div>
      <input class="field" name="tags" placeholder="Etiquetas" value="${esc(a.tags || '')}" aria-label="Etiquetas">
      <div class="card-actions"><button class="primary small">Guardar</button><button type="button" class="text-button" data-act="cancel-edit">Cancelar</button></div></form></article>`;
    return `<article class="stack-card"><h3>${esc(a.name)}</h3>
      <p>${esc(a.minutes)} min · Energía ${esc(a.energy.toLowerCase())}${g ? ` · objetivo ${g}/semana` : ''}</p><span class="tiny">${esc(a.tags || '')}</span>
      <p class="trk-line">Esta semana: ${wk}${g ? '/' + g : ''} · última vez: ${ago(lastDone(a.id))}${tn ? ` · hoy ✓${tn > 1 ? ' ×' + tn : ''}` : ''}</p>
      ${affHtml(a)}
      <div class="card-actions hb-actions"><button class="primary small" data-act="log-hobby" data-id="${esc(a.id)}">✓ Hecho hoy</button><span class="grow"></span><button class="text-button tp-btn" data-act="hobby-plan" data-id="${esc(a.id)}" aria-label="Ponerlo en mi agenda" title="Ponerlo en mi agenda">▦ Agenda</button><button class="icon-btn" data-act="edit-activity" data-id="${esc(a.id)}" aria-label="Editar hobby">✎</button><button class="icon-btn" data-act="del-activity" data-id="${esc(a.id)}" aria-label="Eliminar hobby">×</button></div>${same(ui.hobbyPlan, a.id) ? hobbyPlanForm(a) : ''}
    </article>`; }).join('');
  const empty = cat === REST_CAT ? '<p class="empty small">Aquí va lo que te hace descansar. Cuenta para tus estrellas.</p><button class="primary small" data-act="rest-starters">Añadir ideas de descanso</button>' : '';
  const col = catColor(cat);
  return `<div class="hobby-group${cat === REST_CAT ? ' rest-group' : ''}" data-ro-item="${esc(cat)}" style="--cc:${col}"><div class="stack-head">${cat === REST_CAT ? '<span class="grip off" aria-hidden="true"></span>' : '<span class="grip" data-ro-grip title="Arrastra para ordenar" aria-label="Arrastrar para ordenar">⋮⋮</span>' + moveBtns()}<h3>${esc(cat)}</h3><label class="cat-color" title="Color de la categoría"><input type="color" data-catcolor="${esc(cat)}" value="${col}" aria-label="Color de ${esc(cat)}"><span style="background:${col}"></span></label>${cat === REST_CAT ? '' : `<button class="icon-btn" data-act="rename-stack" data-id="${esc(cat)}" aria-label="Renombrar la categoría ${esc(cat)}" title="Renombrar">✎</button>`}<button class="icon-btn" data-act="add-to-cat" data-id="${esc(cat)}" aria-label="Añadir un hobby a ${esc(cat)}" title="Añadir un hobby">＋</button></div>
    <div class="stack-col">${cards || empty}</div></div>`;
}
function renderBrain() {
  const edit = byId(data.activities, ui.editActivity);
  const stacks = orderedCats();
  const v = { name: '', stack: ui.newStack || '', minutes: 20, energy: 'Baja', tags: '', goal: 0 };
  const sortNote = (data.settings.catCustom ? 'Las has ordenado a tu gusto. <button class="text-button" data-act="cat-az">Volver al orden A–Z</button>' : 'Van por orden alfabético. Arrastra ⋮⋮ para ordenarlas a tu gusto.') + ' Descanso va siempre la última. Toca el círculo de color para cambiar el de cada categoría.';
  $('#app').innerHTML = head('Mis hobbies', 'Tus hobbies por categorías, para elegir qué hacer más fácil.') + `
    <div class="section-head"><div><p class="eyebrow">TUS ACTIVIDADES</p><h2>Por categorías</h2></div></div>
    <p class="muted tiny sort-note">${sortNote}</p>
    <div class="hobby-groups" data-ro="cats">${stacks.map(c => hobbyBlock(c, edit)).join('')}</div>
    <section class="panel" id="activity-form-panel">
      <h2>Añade un hobby</h2>
      <form id="activity-form" class="form-grid" autocomplete="off">
        <label class="fld span2"><span>Hobby</span><input class="field" name="name" placeholder="Ej. Hacer un puzzle" value="${esc(v.name)}" required></label>
        <p class="hint span2" id="hobby-hint" aria-live="polite"></p>
        <label class="fld"><span>Categoría</span><input class="field" name="stack" list="stack-list" placeholder="Sofá, Creatividad, Descanso…" value="${esc(v.stack)}" required></label>
        <datalist id="stack-list">${stacks.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
        <label class="fld"><span>Minutos por sesión</span><input class="field" name="minutes" type="number" min="5" max="300" step="5" value="${esc(v.minutes)}"></label>
        <label class="fld"><span>Energía</span><select name="energy">${opts(ENERGY, v.energy)}</select></label>
        <label class="fld"><span>Veces por semana (opcional)</span><input class="field" name="goal" type="number" min="0" max="14" placeholder="Ej. 3" value="${goalOf(v) || ''}"></label>
        <label class="fld span2"><span>Etiquetas</span><input class="field" name="tags" placeholder="Ej. sin preparar, sofá" value="${esc(v.tags)}"></label>
        <div class="form-actions span2"><button class="primary">Guardar</button></div>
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
function cheer(kind, rect, newStar) {
  burst(rect);
  if (!newStar) {
    const sk = streak(), l = sk >= 3 && Math.random() < .3 ? STREAK_CHEERS(sk) : (CHEERS[kind] || CHEERS.task);
    toast(l[Math.floor(Math.random() * l.length)]);
  }
}

/* ---------- Mi cielo: estrellas, niveles y planetas ---------- */
const STARS_PER_LEVEL = 15;
const LEVELS = ['Soñadora', 'Exploradora', 'Navegante', 'Astrónoma', 'Cartógrafa del cielo', 'Guardiana de estrellas', 'Viajera cósmica', 'Maestra de constelaciones', 'Leyenda del cielo'];
const PLANETS = [['Luna', '#f1eee4', '#b4ad9b'], ['Mercurio', '#d8cdbd', '#8c7e6c'], ['Venus', '#f8dcae', '#cf9455'], ['Marte', '#eba384', '#a84b33'], ['Júpiter', '#efcfa6', '#b0764a'], ['Saturno', '#f4e0a4', '#c49a45'], ['Urano', '#c0e8ea', '#68acb5'], ['Neptuno', '#a2bff5', '#4561c2']];
const STAR_KINDS = { t: { name: 'tarea', color: '#e8b64a' }, h: { name: 'hobby', color: '#c58ad8' }, r: { name: 'descanso', color: '#7fb6e6' }, b: { name: 'equilibrio', color: '#fff3c4' } };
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
function updateSky() { // las estrellas ganadas no se pierden aunque luego desmarques algo
  const st = weekStats(), best = data.sky.best;
  for (const k in st) {
    const c = starsOfWeek(st[k]);
    if (!best[k] && !(c.t || c.h || c.r || c.b)) continue;
    const b = best[k] || (best[k] = { t: 0, h: 0, r: 0, b: 0 });
    for (const x in c) b[x] = Math.max(+b[x] || 0, c[x]);
  }
}
function skyList() {
  const out = [];
  Object.keys(data.sky.best).sort().forEach(k => { const b = data.sky.best[k]; for (const x of ['t', 'h', 'r', 'b']) for (let i = 0; i < (+b[x] || 0); i++) out.push({ k, x }); });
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
  const b = data.sky.best[wk] || {}, stars = ['t', 'h', 'r', 'b'].reduce((t, x) => t + (+b[x] || 0), 0);
  return { wk, tasks, sessions: logs.length, mins, rests, top, topN: top ? cnt[topId] : 0, b, stars, any: tasks || logs.length || rests };
}
function recapMsg(r) {
  if (!r.any) return 'Semana tranquila. A veces el cielo también descansa; cuando quieras, aquí seguimos.';
  if (r.b.b) return 'Semana equilibrada: trabajaste, disfrutaste y descansaste. Eso es vivir bien.';
  if (r.stars) return '¡Qué semana! Tu cielo tiene luz nueva.';
  return 'Buen avance. Un poco más y aparece tu próxima estrella.';
}
function recapBody(r) {
  const starRow = ['t', 'h', 'r', 'b'].map(x => +r.b[x] ? `<i style="color:${STAR_KINDS[x].color}">${'★'.repeat(+r.b[x])}</i>` : '').join('');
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
function recapCard() { // domingo: tu semana; lunes: la semana pasada
  const dow = new Date().getDay();
  if (dow !== 0 && dow !== 1) return '';
  const wk = dow === 0 ? weekStartYmd() : (() => { const x = mondayOf(new Date()); x.setDate(x.getDate() - 7); return ymd(x); })();
  const r = weekRecap(wk);
  return `<section class="panel recap-card">${recapHtml(r, dow === 0 ? 'Tu semana, de un vistazo' : 'Tu semana pasada')}</section>`;
}
function renderSky() {
  const list = skyList(), total = list.length, level = levelOf(total), seen = data.sky.seen || 0;
  const into = total % STARS_PER_LEVEL, pct = Math.round(into / STARS_PER_LEVEL * 100);
  const cur = weekStats()[weekStartYmd()] || { tp: 0, h: 0, r: 0 };
  const done = Math.floor(total / STARS_PER_LEVEL);
  const chunk = list.slice(done * STARS_PER_LEVEL);
  const minis = Array.from({ length: done }, (_, i) => `<div class="mini-wrap">${skySvg(list.slice(i * STARS_PER_LEVEL, (i + 1) * STARS_PER_LEVEL), i * STARS_PER_LEVEL, seen, true)}<small>Constelación ${i + 1}</small></div>`).join('');
  const planets = PLANETS.slice(0, Math.max(0, level - 1)), next = PLANETS[level - 1];
  const weeks = Object.keys(data.sky.best).sort().reverse().slice(0, 6).map(k => {
    const b = data.sky.best[k], n = ['t', 'h', 'r', 'b'].reduce((t, x) => t + (+b[x] || 0), 0);
    return `<div class="wk"><span>Semana del ${fmtDate(k)}</span><span class="wk-stars">${['t', 'h', 'r', 'b'].map(x => `<i style="color:${STAR_KINDS[x].color}">${'★'.repeat(+b[x] || 0)}</i>`).join('')}</span><small>${n}</small></div>`;
  }).join('');
  const nextTxt = (v, n, noun) => `${v % n} de ${n} ${noun}`;
  const bal = [['tarea', cur.tp >= 1], ['hobby', cur.h >= 1], ['descanso', cur.r >= 1]];
  $('#app').innerHTML = head('Mi cielo', 'Cada cosa que haces suma, también descansar.') + `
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
      <div class="trk-row"><div class="trk-top"><b><i style="color:${STAR_KINDS.b.color}">★</i> Equilibrio</b><small>${bal.map(([n, ok]) => (ok ? '✓ ' : '○ ') + n).join(' · ')}</small></div></div>
      <p><button class="text-button" data-act="go" data-id="tracker">Ver mis estadísticas de hobbies →</button></p>
      <details class="sugg-more"><summary>¿Cómo se ganan las estrellas?</summary>
        <p class="muted">★ Una por cada 3 puntos de tareas (1 punto por tarea, 2 si es de prioridad alta).<br>★ Una por cada 5 sesiones de hobby.<br>★ Una por cada 3 descansos que añadas a tu día y marques como hechos.<br>★ Una extra si en la misma semana haces una tarea, un hobby y un descanso.<br>Las semanas empiezan el lunes. Las estrellas ganadas nunca se pierden.</p></details>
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
  if (data.sky.seen !== total) { data.sky.seen = total; save(); }
}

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
    ${affAvailable() ? `<section class="panel"><h2>Ideas con enlace ${ask('En tus hobbies puede salir una idea (un material, un libro…) con un enlace a una tienda. Algunos son enlaces afiliados: si compras, Planet Planners & Merch recibe una pequeña comisión sin coste para ti. Siempre se indica y puedes apagarlo.')}</h2>
      <form id="aff-form" class="form-row"><label class="check"><input type="checkbox" name="on"${data.settings.affiliates === true ? ' checked' : ''}> Mostrar ideas con enlace en mis hobbies</label><button class="primary small">Guardar</button></form></section>` : ''}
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

/* ---------- Acciones (clics) ---------- */
function addSession(id, min) {
  const t = byId(data.tasks, id); if (!t || !(min > 0)) return;
  (t.sessions = t.sessions || []).push({ date: today(), min: Math.round(min) }); ui.taskWork = null; save(); render(); toast(`Apuntado: ${dur(Math.round(min))} en «${t.name}». Sigue pendiente.`);
}
function setActual(id, min) {
  const t = byId(data.tasks, id); if (!t || !(min > 0)) return;
  t.actual = Math.round(min); ui.askTime = null; save(); render();
  const h = taskHistory(t.name, t.id); toast(h ? `Apuntado. ${histText(h)}.` : 'Apuntado. La próxima vez te diré cuánto sueles tardar.');
}
const actions = {
  go: id => page(id),
  'settings-back': () => page(ui.prev && ui.prev !== 'settings' ? ui.prev : 'today'),
  'onb-back': () => { onbPrev(); render(); window.scrollTo({ top: 0 }); },
  'onb-restart': () => { ui.onb = { step: 0, rerun: true }; page('today'); window.scrollTo({ top: 0 }); },
  'onb-finish': () => finishOnboarding(),
  'task-view': id => { ui.taskView = id === 'days' ? 'days' : 'spaces'; render(); },
  'capture-open': () => openCapture(),
  'cal-day': id => { ui.calDay = +id; render(); },
  'day-off': (id, b) => { const l = data.settings.daysOff || (data.settings.daysOff = []), d = b.dataset.ds, i = l.indexOf(d); if (i >= 0) l.splice(i, 1); else l.push(d); save(); render(); toast(i >= 0 ? 'Día normal otra vez' : 'Día libre: ese día no cuenta tu trabajo ✓'); },
  'dayoff-del': (id, b) => { const f = b.dataset.from, t = b.dataset.to; data.settings.daysOff = (data.settings.daysOff || []).filter(d => d < f || d > t); save(); render(); },
  'del-brush': id => { const r = byId(data.routines, id); if (!r) return; const k = norm(r.name); data.routines = data.routines.filter(x => norm(x.name) !== k); ui.editRoutine = null; ui.rtOpen = null; save(); render(); },
  'rt-toggle': (id, b) => { ui.rtOpen = ui.rtOpen === b.dataset.k ? null : b.dataset.k; render(); },
  'tr-add': (id, b) => {
    const k = b.dataset.k, d = +b.dataset.dow, meta = typeMeta(k), map = typeMap(k); if (!meta) return;
    const last = map[d][map[d].length - 1], s0 = last ? Math.min(toMin(last.end), 1320) : 540;
    map[d].push({ start: fmtMin(s0), end: fmtMin(Math.min(s0 + (last ? 60 : 480), 1439)) });
    typeSave(k, map, meta); save(); render();
  },
  'tr-del': (id, b) => { const k = b.dataset.k, map = typeMap(k), meta = typeMeta(k); if (!meta) return; map[+b.dataset.dow].splice(+b.dataset.i, 1); typeSave(k, map, meta); if (!typeRoutines(k).length) ui.rtOpen = null; save(); render(); },
  'tr-copy': (id, b) => { const k = b.dataset.k, d = +b.dataset.dow, map = typeMap(k), meta = typeMeta(k); if (!meta) return; [1, 2, 3, 4, 5].forEach(x => { map[x] = map[d].map(r => ({ ...r })); }); typeSave(k, map, meta); save(); render(); toast('Copiado de lunes a viernes ✓'); },
  'exp-prev': () => { ui.expMonth = Math.min(0, ui.expMonth || 0) - 1; render(); },
  'exp-next': () => { ui.expMonth = Math.min(0, (ui.expMonth || 0) + 1); render(); },
  'exp-now': () => { ui.expMonth = 0; render(); },
  'edit-exp': id => { ui.editExp = same(ui.editExp, id) ? null : id; render(); },
  'exp-cancel': () => { ui.editExp = null; render(); },
  'del-exp': id => { data.expenses = data.expenses.filter(x => !same(x.id, id)); ui.editExp = null; save(); render(); },
  'exp-clear-plan': id => { const p = byId(data.plan, id); if (p) { delete p.cost; delete p.cat; } ui.editExp = null; save(); render(); },
  'exp-cat-del': id => { if (expCats().length < 2) return; data.settings.expenseCats = expCats().filter(c => c !== id); save(); render(); },
  'recap-prev': () => { ui.recapOff = Math.min(0, ui.recapOff || 0) - 1; render(); },
  'recap-next': () => { ui.recapOff = Math.min(0, (ui.recapOff || 0) + 1); render(); },
  'recap-now': () => { ui.recapOff = 0; render(); },
  'tpl-apply': id => {
    const t = allTpls().find(x => String(x.id) === String(id)); if (!t) return;
    const snap = JSON.stringify(data);
    data.routines = t.routines.map(r => ({ id: uid(), name: r.name, color: r.color, work: !!r.work, days: [...r.days], start: r.start, end: r.end, over: {} }));
    ui.rtOpen = null; ui.editRoutine = null; save(); render();
    toast(`Horario «${t.name}» puesto ✓`, () => { data = normalize(JSON.parse(snap)); save(); render(); });
  },
  'tpl-del': id => { data.settings.weekTemplates = userTpls().filter(t => String(t.id) !== String(id)); save(); render(); },
  'wipe-all': async () => {
    const L = window.LifeSync, signed = !!(L && L.state.user);
    const t = prompt(`Vas a borrar TODOS tus datos de ${signed ? 'este dispositivo y de la nube' : 'este dispositivo'}. No se puede deshacer.\n\nSi quieres conservar una copia, cancela y usa «Exportar mis datos» antes.\n\nPara confirmar, escribe BORRAR:`);
    if (!t || t.trim().toUpperCase() !== 'BORRAR') return;
    if (signed) {
      L.state.error = ''; await L.deleteCloud();
      if (L.state.error) { alert('No se han podido borrar los datos de la nube: ' + L.state.error + '\nNo se ha borrado nada de este dispositivo. Inténtalo de nuevo con conexión.'); return; }
    }
    try { ['lifeos-sync-uid', 'lifeos-backup-before-sync', HIDE_SIGNIN_KEY].forEach(k => localStorage.removeItem(k)); } catch {}
    window.LifeApp.reset(); toast('Todos tus datos se han borrado.');
  },
  'wd-dismiss': () => { data.settings.windDownSeen = today(); save(); render(); },
  'wd-tomorrow': () => { const tm = addDaysYmd(1); data.tasks.forEach(t => { if (!t.done && t.date === today()) t.date = tm; }); data.settings.windDownSeen = today(); save(); render(); toast('Lo pendiente pasa a mañana. Hasta ahí llegaba hoy ☾'); },
  'wd-rest': () => {
    const n = new Date(), now = Math.ceil((n.getHours() * 60 + n.getMinutes()) / 5) * 5, st = Math.ceil(nextFree(today(), now, 30) / 5) * 5;
    if (!planConflict(today(), '', st, st + 30)) data.plan.push({ id: uid(), date: today(), start: fmtMin(st), end: fmtMin(st + 30), kind: 'rest', refId: '', text: 'Descansar un rato', done: false });
    data.settings.windDownSeen = today(); save(); render(); toast('Descanso en tu agenda. Sin pantallas, si puedes ☾');
  },
  'plan-tomorrow': id => {
    const pl = byId(data.plan, id); if (!pl) return;
    const len = toMin(pl.end) - toMin(pl.start), d = parseYmd(pl.date); d.setDate(d.getDate() + 1);
    const nd = ymd(d); let st = toMin(pl.start);
    if (planConflict(nd, pl.id, st, st + len)) st = Math.ceil(nextFree(nd, st, len) / 5) * 5;
    const bad = planConflict(nd, pl.id, st, st + len);
    if (bad) { toast('Mañana no cabe: ' + bad); return; }
    pl.date = nd; pl.start = fmtMin(st); pl.end = fmtMin(st + len); pl.done = false;
    save(); render(); toast(`Pasado a mañana a las ${pl.start}`);
  },
  'rest-starters': () => {
    REST_STARTERS.forEach(([name, minutes]) => { if (!data.activities.some(a => a.name.toLowerCase() === name.toLowerCase())) data.activities.push({ id: uid(), name, stack: REST_CAT, minutes, energy: 'Baja', tags: '', goal: 0 }); });
    save(); render();
  },
  'ro-move': (id, b) => {
    const it = b.closest('[data-ro-item]'), box = it && it.closest('[data-ro]'); if (!box) return;
    const ids = [...box.querySelectorAll('[data-ro-item]')].map(n => n.dataset.roItem), k = ids.indexOf(it.dataset.roItem), j = k + (+b.dataset.dir);
    const fixed = ids.filter(x => x === REST_CAT).length; // Descanso siempre va la última
    if (k < 0 || j < 0 || j >= ids.length - fixed) return;
    [ids[k], ids[j]] = [ids[j], ids[k]];
    (reorderApply[box.dataset.ro] || (() => {}))(ids); save(); render();
    const nb = $(`[data-ro="${box.dataset.ro}"] [data-ro-item="${CSS.escape(it.dataset.roItem)}"] [data-dir="${b.dataset.dir}"]`); if (nb) nb.focus();
  },
  'del-task': id => { data.tasks = data.tasks.filter(t => !same(t.id, id)); save(); render(); },
  'rename-general': () => {
    const n = prompt('Nuevo nombre para este espacio', generalName());
    if (n && n.trim()) { data.settings.generalName = n.trim(); save(); render(); }
  },
  'rename-space': id => {
    const s = byId(data.spaces, id); if (!s) return;
    const n = prompt('Nuevo nombre del espacio', s.name);
    if (n && n.trim()) { s.name = n.trim(); save(); render(); }
  },
  'del-space': id => {
    const s = byId(data.spaces, id); if (!s) return;
    if (!confirm(`¿Eliminar el espacio «${s.name}»? Sus tareas se mantienen, pero sin espacio.`)) return;
    data.tasks.forEach(t => { if (same(t.spaceId, s.id)) t.spaceId = ''; });
    data.spaces = data.spaces.filter(x => !same(x.id, s.id));
    save(); render();
  },
  'edit-activity': id => { ui.editActivity = id; render(); }, // se edita en su sitio, sin saltar de pantalla
  'cancel-edit': () => { ui.editActivity = null; ui.newStack = null; render(); },
  'sync-signin': () => window.LifeSync && window.LifeSync.signIn(),
  'signin-dismiss': () => { try { localStorage.setItem(HIDE_SIGNIN_KEY, '1'); } catch {} render(); },
  'sync-signout': () => {
    if (!window.LifeSync) return;
    const clear = confirm('¿Quieres borrar también los datos de este dispositivo? Seguirán guardados en tu cuenta.\n\nAceptar: borrarlos de aquí.\nCancelar: conservarlos en este dispositivo.');
    window.LifeSync.signOut(clear);
  },
  'sync-resolve': id => window.LifeSync && window.LifeSync.resolve(id),
  'sync-delete': () => {
    if (window.LifeSync && confirm('¿Borrar tus datos de la nube y cerrar sesión? Los datos de este dispositivo no se tocan.')) window.LifeSync.deleteCloud();
  },
  'list-rename': id => { const l = byId(data.lists, id); if (!l) return; const n = prompt('Nuevo nombre de la lista', l.name); if (n && n.trim()) { l.name = n.trim(); save(); render(); } },
  'list-ideas': id => { ui.listIdeas = ui.listIdeas || {}; ui.listIdeas[id] = !ui.listIdeas[id]; render(); },
  'list-idea': (id, b) => { const l = byId(data.lists, id); if (!l) return; l.items.push({ id: uid(), text: b.dataset.text, done: false }); listRemember(l, b.dataset.text); save(); render(); },
  'list-tpl-save': id => {
    const l = byId(data.lists, id); if (!l || !l.items.length) return;
    const nm = l.name.trim(), items = [...new Map(l.items.map(i => i.text.trim()).filter(Boolean).map(t => [t.toLowerCase(), t])).values()];
    data.settings.listTemplates = [...userListTpls().filter(t => t.name.trim().toLowerCase() !== nm.toLowerCase()), { id: uid(), name: nm, items }];
    save(); render(); toast(`Plantilla «${nm}» guardada con ${items.length} cosas. La verás al crear una lista.`);
  },
  'list-tpl-use': id => {
    const t = userListTpls().find(x => same(x.id, id)); if (!t) return;
    let nm = t.name, n = 2; while (data.lists.some(l => l.name.trim().toLowerCase() === nm.toLowerCase())) nm = `${t.name} (${n++})`;
    data.lists.push({ id: uid(), name: nm, items: t.items.map(x => ({ id: uid(), text: x, done: false })) }); save(); render();
  },
  'ltpl-del': id => { data.settings.listTemplates = userListTpls().filter(t => !same(t.id, id)); save(); render(); },
  'list-del': id => { data.lists = data.lists.filter(l => !same(l.id, id)); save(); render(); },
  'list-item-del': id => { const [lid, iid] = String(id).split('|'), l = byId(data.lists, lid); if (!l) return; l.items = l.items.filter(i => !same(i.id, iid)); save(); render(); },
  'del-dump': id => { data.dump = data.dump.filter(d => !same(d.id, id)); save(); render(); },
  'dump-to-task': (id, btn) => {
    const d = byId(data.dump, id); if (!d) return;
    const sel = btn.parentElement.querySelector('select');
    data.tasks.push({ id: uid(), name: d.text, date: '', spaceId: sel ? sel.value : '', minutes: 0, priority: 'Media', done: false });
    data.dump = data.dump.filter(x => !same(x.id, id));
    ui.dumpNote = `«${d.text}» ya está en Mis tareas. Allí puedes ponerle duración y prioridad.`;
    save(); render();
  },
  'edit-task': id => { ui.editTask = id; render(); },
  'cancel-task-edit': () => { ui.editTask = null; render(); },
  'del-activity': id => {
    const a = byId(data.activities, id);
    if (!a || !confirm(`¿Eliminar «${a.name}»?`)) return;
    data.activities = data.activities.filter(x => !same(x.id, id));
    data.log = data.log.filter(l => !same(l.activityId, id));
    if (same(ui.editActivity, id)) ui.editActivity = null;
    save(); render();
  },
  'rename-stack': name => {
    const n = prompt('Nuevo nombre de la categoría', name);
    if (n && n.trim()) {
      const nn = n.trim(), st = data.settings, sw = l => (l || []).map(x => x === name ? nn : x);
      data.activities.forEach(a => { if (a.stack === name) a.stack = nn; });
      st.catOrder = sw(st.catOrder); st.hideCats = sw(st.hideCats);
      if (st.catColors && st.catColors[name]) { st.catColors[nn] = st.catColors[name]; delete st.catColors[name]; }
      save(); render();
    }
  },
  'add-to-cat': name => { ui.newStack = name; ui.editActivity = null; render(); const p = $('#activity-form-panel'); if (p) { p.scrollIntoView({ behavior: 'smooth', block: 'start' }); const i = p.querySelector('[name=name]'); if (i) i.focus({ preventScroll: true }); } },
  'cat-az': () => { data.settings.catCustom = false; data.settings.catOrder = []; save(); render(); },
  'space-az': () => { data.settings.spaceCustom = false; data.settings.spaceOrder = []; save(); render(); },
  'slot-add': (id, b) => { ui.slot = { ds: b.dataset.ds, s: +b.dataset.s, e: +b.dataset.e }; ui.calEdit = null; ui.editRoutine = null; render(); const p = $('#cal-panel'); if (p) { p.scrollIntoView({ behavior: 'smooth', block: 'start' }); const i = p.querySelector('[name=name]'); if (i) i.focus({ preventScroll: true }); } },
  'cal-routine': (id, b) => { ui.calRoutine = { id, ds: b.dataset.ds }; ui.calEdit = null; ui.slot = null; ui.editRoutine = null; render(); const p = $('#cal-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'cal-edit': id => { ui.calEdit = id; ui.calRoutine = null; ui.slot = null; ui.editRoutine = null; render(); const p = $('#cal-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'cal-tab': id => { ui.calTab = id === 'planes' ? 'planes' : 'semana'; ui.slot = null; ui.calEdit = null; ui.calRoutine = null; render(); },
  'cal-close': () => { ui.slot = null; ui.calEdit = null; ui.calRoutine = null; ui.editRoutine = null; render(); },
  'week-prev': () => { ui.weekOffset--; ui.calDay = null; render(); },
  'week-next': () => { ui.weekOffset++; ui.calDay = null; render(); },
  'week-today': () => { ui.weekOffset = 0; ui.calDay = null; render(); },
  'del-event': id => { data.events = data.events.filter(e => !same(e.id, id)); save(); render(); },
  'del-routine': id => { data.routines = data.routines.filter(r => !same(r.id, id)); if (same(ui.editRoutine, id)) ui.editRoutine = null; save(); render(); },
  'edit-routine': (id, b) => {
    ui.editRoutine = id; ui.routineDay = (b && b.dataset.ds) || null; ui.hours = true; ui.slot = null; ui.calEdit = null; ui.calRoutine = null;
    if (ui.view !== 'calendar') page('calendar'); else render();
    const p = $('#hours-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  'cancel-routine-edit': () => { ui.editRoutine = null; ui.routineDay = null; render(); },
  'hours-toggle': () => { ui.hours = !ui.hours; if (!ui.hours) { ui.editRoutine = null; ui.routineDay = null; } render(); if (ui.hours) { const p = $('#hours-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
  'hours-close': () => { ui.hours = false; ui.editRoutine = null; ui.routineDay = null; render(); },
  'routine-skip': (id, b) => { ui.calRoutine = null; const r = byId(data.routines, id); if (!r) return; r.over = { ...(r.over || {}), [b.dataset.ds]: { skip: true } }; ui.calRoutine = null; ui.editRoutine = null; ui.routineDay = null; ui.hours = false; save(); render(); },
  'routine-unover': (id, b) => { ui.calRoutine = null; const r = byId(data.routines, id); if (!r) return; delete (r.over || {})[b.dataset.ds]; ui.editRoutine = null; ui.routineDay = null; ui.hours = false; save(); render(); },
  'pick-color': (id, b) => { const f = b.closest('form'); if (f && f.color) f.color.value = b.dataset.color; },
  help: (id, b) => { const tip = b.nextElementSibling; if (!tip) return; tip.hidden = !tip.hidden; b.setAttribute('aria-expanded', String(!tip.hidden)); },
  'toggle-work': id => { const sp = byId(data.spaces, id); if (!sp) return; sp.work = !isWorkSpace(sp); save(); render(); },
  'log-hobby': id => {
    const a = byId(data.activities, id); if (!a) return;
    data.log.push({ id: uid(), date: today(), activityId: a.id, minutes: +a.minutes || 0 });
    save(); render();
  },
  'task-plan': id => { ui.taskPlan = same(ui.taskPlan, id) ? null : id; render(); },
  'hobby-plan': id => { ui.hobbyPlan = same(ui.hobbyPlan, id) ? null : id; render(); },
  'hobby-plan-close': () => { ui.hobbyPlan = null; render(); },
  'task-plan-close': () => { ui.taskPlan = null; render(); },
  'task-work': id => { ui.taskWork = same(ui.taskWork, id) ? null : id; ui.taskPlan = null; render(); },
  'use-est': (id, b) => { const f = b.closest('form'); if (f && f.elements.minutes) f.elements.minutes.value = b.dataset.min; b.closest('.est-hint').remove(); },
  'work-close': () => { ui.taskWork = null; render(); },
  'work-add': (id, b) => addSession(id, +b.dataset.min),
  'actual-set': (id, b) => setActual(id, +b.dataset.min),
  'actual-skip': () => { ui.askTime = null; render(); },
  'cat-pick': () => { ui.catOpen = !ui.catOpen; render(); },
  'sugg-go': id => {
    const el = $(`.sugg[data-fs="${id}"]`) || $('.now-panel'); if (!el) return;
    const d = el.closest('details'); if (d) d.open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  'edit-plan': id => { ui.editPlan = same(ui.editPlan, id) ? null : id; render(); },
  'close-plan-edit': () => { ui.editPlan = null; render(); },
  'plan-hobby-auto': (id, b) => {
    const a = byId(data.activities, id); if (!a) return;
    const st = addActivityToday(a); if (st == null) { toast('Hoy ya no queda un hueco para eso. Prueba mañana.'); return; }
    save(); if (b) { b.textContent = '✓ En tu agenda'; b.disabled = true; } toast(`«${a.name}» está en tu agenda a las ${fmtMin(st)}`);
  },
  'plan-all-auto': (id, b) => {
    const ids = String(b.dataset.ids || '').split(','), done = [];
    ids.forEach(i => { const a = byId(data.activities, i); if (a && addActivityToday(a) != null) done.push(a); });
    if (!done.length) { toast('Hoy ya no queda un hueco para eso. Prueba mañana.'); return; }
    save(); $$('[data-act=plan-hobby-auto]').forEach(x => { x.textContent = '✓ En tu agenda'; x.disabled = true; }); b.disabled = true;
    toast(done.length === ids.length ? 'Todo el plan está en tu agenda' : `${done.length} de ${ids.length} caben hoy; el resto, otro día`);
  },
  'cat-menu': id => { ui.catMenu = ui.catMenu === id ? null : id; render(); },
  'cat-sel': (id, b) => { ui.catMenu = null; ui.shuffle[id] = +b.dataset.i || 0; render(); },
  'cat-swap': (id, b) => { ui.catMenu = null; ui.shuffle[id] = (ui.shuffle[id] || 0) + 1; ui.moreOpen = b && b.closest('details') ? +String(id).split('|')[0] : null; render(); },
  'del-log': id => { data.log = data.log.filter(l => !same(l.id, id)); save(); render(); },
  'plan-add': (id, b) => {
    ui.catMenu = null;
    const d = b.dataset, st = +d.start, m = Math.max(5, Math.min(+d.min || 30, 1439 - st));
    let text = 'Descansar un rato';
    if (d.kind === 'task') { const t = byId(data.tasks, d.ref); if (!t) return; text = t.name; }
    else if (d.kind === 'hobby' || (d.kind === 'rest' && d.ref)) { const a = byId(data.activities, d.ref); if (!a) return; text = a.name; }
    data.plan.push({ id: uid(), date: today(), start: fmtMin(st), end: fmtMin(st + m), kind: d.kind, refId: d.ref || '', text, done: false });
    save(); render();
  },
  'del-plan': id => {
    if (same(ui.calEdit, id)) ui.calEdit = null;
    data.plan = data.plan.filter(p => !same(p.id, id));
    data.log = data.log.filter(l => !same(l.planId, id));
    if (same(ui.editPlan, id)) ui.editPlan = null;
    save(); render();
  },
  'clear-ics': () => {
    if (!confirm('¿Quitar todos los eventos importados desde .ics?')) return;
    data.events = data.events.filter(e => e.src !== 'ics'); save(); render();
  },
  export: () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'planet-me-backup.json'; a.click();
    URL.revokeObjectURL(a.href);
    data.settings.lastExport = today(); save(); if (ui.view === 'today') render();
  },
  'backup-later': () => { const d = new Date(); d.setDate(d.getDate() + 7); data.settings.backupSnooze = ymd(d); save(); render(); },
  'backup-settings': () => { page('settings'); const p = $('#account-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
};

/* ---------- Formularios ---------- */
const forms = {
  'work-form': f => addSession(f.dataset.id, +new FormData(f).get('min')),
  'actual-form': f => setActual(f.dataset.id, +new FormData(f).get('min')),
  'onb-form': f => {
    const o = ui.onb; if (!o) return;
    const addRoutine = (name, days, start, end, work) => {
      const ex = data.routines.find(r => norm(r.name) === norm(name));
      if (ex) Object.assign(ex, { days, start, end, work });
      else data.routines.push({ id: uid(), name, days, start, end, work, color: ROUTINE_COLORS[data.routines.length % ROUTINE_COLORS.length], over: {} });
    };
    if (o.step === 0) { o.profile = f.profile.value; }
    else if (o.step === 1) {
      const rows = f.querySelectorAll('.onb-row'), out = [];
      for (let i = 0; i < rows.length; i++) {
        const days = [...f.querySelectorAll(`input[name=day${i}]:checked`)].map(c => +c.value), start = f[`start${i}`].value, end = f[`end${i}`].value;
        if (!days.length) { alert('Elige al menos un día.'); return; }
        if (toMin(end) <= toMin(start)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
        out.push([f[`name${i}`].value.trim() || 'Trabajo', days, start, end, i === 0 && o.profile !== 'estudio']);
      }
      out.forEach(r => addRoutine(...r));
    } else if (o.step === 2) {
      if (toMin(f.dayEnd.value) <= toMin(f.dayStart.value)) { alert('Tu día debe terminar después de empezar.'); return; }
      data.settings.dayStart = f.dayStart.value; data.settings.dayEnd = f.dayEnd.value;
      if (f.meal.checked && toMin(f.mealEnd.value) > toMin(f.mealStart.value)) addRoutine('Comida', [0, 1, 2, 3, 4, 5, 6], f.mealStart.value, f.mealEnd.value, false);
      data.settings.windDown = { on: !!f.wd.checked, time: f.wdTime.value || '20:00' };
    } else if (o.step === 3) {
      const has = n => data.activities.some(a => norm(a.name) === norm(n));
      [...f.querySelectorAll('input[name=hobby]:checked')].forEach(c => {
        const [cat, name] = c.value.split('|'); if (has(name)) return;
        if (cat === REST_CAT) { const r = REST_STARTERS.find(x => x[0] === name); data.activities.push({ id: uid(), name, stack: REST_CAT, minutes: r ? r[1] : 20, energy: 'Baja', tags: '', goal: 0 }); return; }
        const h = suggestHobby(name); data.activities.push({ id: uid(), name, stack: h.known ? h.stack : cat, minutes: h.minutes, energy: h.energy, tags: h.tags, goal: h.goal });
      });
      f.extra.value.split(',').map(x => x.trim()).filter(x => x.length >= 2 && !has(x)).forEach(name => {
        const h = suggestHobby(name), known = data.activities.map(a => a.stack).find(c => norm(c) === norm(h.stack));
        data.activities.push({ id: uid(), name: name[0].toUpperCase() + name.slice(1), stack: known || h.stack || 'Otros', minutes: h.minutes, energy: h.energy, tags: h.tags, goal: h.goal });
      });
    } else if (o.step === 4) {
      const names = [...f.querySelectorAll('input[name=space]:checked')].map(c => c.value).concat(f.extra.value.split(',').map(x => x.trim()).filter(x => x.length >= 2));
      names.forEach(name => { if (data.spaces.some(x => norm(x.name) === norm(name))) return; data.spaces.push({ id: uid(), name: name[0].toUpperCase() + name.slice(1), color: COLORS[data.spaces.length % COLORS.length], work: WORK_RE.test(name) }); });
    }
    o.step = o.step === 0 && o.profile === 'otra' ? 2 : Math.min(ONB_LAST, o.step + 1);
    save(); render(); window.scrollTo({ top: 0 });
  },
  'task-form': f => {
    data.tasks.push({ id: uid(), name: f.name.value.trim(), date: f.date.value, spaceId: f.space.value, minutes: +f.minutes.value || 0, priority: f.priority.value, done: false, repeat: f.repeat ? f.repeat.value : '' });
    save(); render();
  },
  'purge-form': f => { data.settings.purgeDays = +f.days.value || 0; ui.purged = ''; save(); render(); toast(data.settings.purgeDays ? 'Las completadas antiguas se borrarán solas ✓' : 'No se borrará nada ✓'); },
  'dayoff-form': f => {
    const from = f.from.value, to = f.to.value || from; if (!from || to < from) { alert('Revisa las fechas.'); return; }
    const l = data.settings.daysOff || (data.settings.daysOff = []); let d = from, n = 0;
    while (d <= to && n++ < 120) { if (!l.includes(d)) l.push(d); d = addToYmd(d, 1); }
    save(); render(); toast('Días libres marcados ✓');
  },
  'brush-form': f => {
    const name = f.name.value.trim(), k = norm(name); if (!k) return;
    if (!typeRoutines(k).length) data.routines.push({ id: uid(), name, color: f.color.value, work: !!f.work.checked, days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', over: {} });
    ui.rtOpen = k; save(); render();
  },
  'exp-form': f => {
    const amount = parseAmount(f.amount.value); if (!amount) { alert('Escribe un importe mayor que 0, por ejemplo 2,50.'); return; }
    data.expenses.push({ id: uid(), date: f.date.value || today(), amount, cat: f.cat.value, note: f.note.value.trim() });
    save(); render(); toast(`Apuntado: ${eur(amount)} ✓`);
  },
  'exp-edit-form': f => {
    const amount = parseAmount(f.amount.value); if (!amount) { alert('Escribe un importe mayor que 0, por ejemplo 2,50.'); return; }
    if (f.dataset.src === 'plan') { const p = byId(data.plan, f.dataset.id); if (p) { p.cost = amount; p.cat = f.cat.value; } }
    else { const x = byId(data.expenses, f.dataset.id); if (x) Object.assign(x, { amount, cat: f.cat.value, note: f.note.value.trim(), date: f.date.value || x.date }); }
    ui.editExp = null; save(); render();
  },
  'exp-cat-form': f => {
    const n = f.name.value.trim(); if (!n || expCats().some(c => norm(c) === norm(n))) { render(); return; }
    data.settings.expenseCats = [...expCats(), n]; save(); render();
  },
  'exp-settings-form': f => { data.settings.showPrices = !!f.prices.checked; save(); render(); toast('Guardado ✓'); },
  'tpl-form': f => {
    const name = f.name.value.trim(); if (!name || !data.routines.length) return;
    const routines = data.routines.map(r => ({ name: r.name, color: routineColor(r), work: isWorkRoutine(r), days: [...r.days], start: r.start, end: r.end }));
    data.settings.weekTemplates = [...userTpls().filter(t => norm(t.name) !== norm(name)), { id: uid(), name, routines }];
    save(); render(); toast(`Plantilla «${name}» guardada ✓`);
  },
  'aff-form': f => { data.settings.affiliates = !!f.on.checked; save(); render(); toast(f.on.checked ? 'Ideas con enlace activadas' : 'Ideas con enlace apagadas'); },
  'wd-form': f => { data.settings.windDown = { on: f.on.checked, time: f.time.value || '20:00' }; data.settings.windDownSeen = ''; save(); toast('Guardado ✓'); },
  'dump-form': f => {
    const n = new Date(), created = `${ymd(n)}T${hm(n)}`;
    f.text.value.split(/\r?\n/).map(l => l.replace(/^[\s\-•*]+/, '').trim()).filter(Boolean)
      .forEach(text => data.dump.push({ id: uid(), text, created }));
    save(); render();
  },
  'list-form': f => { data.lists.push({ id: uid(), name: f.name.value.trim(), items: [] }); save(); render(); },
  'list-item-form': f => { const l = byId(data.lists, f.dataset.id); if (!l) return; l.items.push({ id: uid(), text: f.text.value.trim(), done: false }); listRemember(l, f.text.value); save(); render(); const i = $(`[data-form=list-item-form][data-id="${f.dataset.id}"] input`); if (i) i.focus(); },
  'task-edit-form': f => {
    const t = byId(data.tasks, f.dataset.id); if (!t) return;
    Object.assign(t, { name: f.name.value.trim(), date: f.nodate.checked ? '' : f.date.value, spaceId: f.space.value, minutes: +f.minutes.value || 0, priority: f.priority.value, repeat: f.repeat ? f.repeat.value : '' });
    ui.editTask = null; save(); render();
  },
  'space-form': f => {
    const name = f.name.value.trim(); if (!name) return;
    const sp = { id: uid(), name, color: COLORS[data.spaces.length % COLORS.length], work: !!(f.work && f.work.checked) || WORK_RE.test(name) };
    data.spaces.push(sp); save(); render();
  },
  'log-form': f => {
    const a = byId(data.activities, f.hobby.value), date = f.date.value;
    if (!a || !date) return;
    if (date > today()) { alert('Esa fecha todavía no ha llegado.'); return; }
    data.log.push({ id: uid(), date, activityId: a.id, minutes: +a.minutes || 0 });
    save(); render();
  },
  'activity-form': f => {
    const stk = f.stack.value.trim(), known = data.activities.map(a => a.stack).find(c => norm(c) === norm(stk));
    const item = { name: f.name.value.trim(), stack: known || stk, minutes: +f.minutes.value || 20, energy: f.energy.value, tags: f.tags.value.trim(), goal: Math.max(0, Math.min(14, Math.round(+f.goal.value || 0))) };
    data.activities.push({ id: uid(), ...item });
    ui.newStack = null; save(); render();
  },
  'activity-edit-form': f => {
    const a = byId(data.activities, f.dataset.id); if (!a) return;
    const stk = f.stack.value.trim(), known = data.activities.map(x => x.stack).find(c => norm(c) === norm(stk));
    Object.assign(a, { name: f.name.value.trim(), stack: known || stk, minutes: +f.minutes.value || 20, energy: f.energy.value, tags: f.tags.value.trim(), goal: Math.max(0, Math.min(14, Math.round(+f.goal.value || 0))) });
    ui.editActivity = null; save(); render();
  },
  'event-form': f => {
    if (toMin(f.end.value) <= toMin(f.time.value)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    data.plan.push({ id: uid(), date: f.date.value, start: f.time.value, end: f.end.value, kind: 'custom', refId: '', text: f.name.value.trim(), done: false });
    save(); render();
  },
  'routine-form': f => {
    const days = [...f.querySelectorAll('input[name=day]:checked')].map(c => +c.value);
    if (!days.length) { alert('Elige al menos un día.'); return; }
    if (toMin(f.end.value) <= toMin(f.start.value)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const r = { name: f.name.value.trim(), days, start: f.start.value, end: f.end.value, work: !!f.work.checked, color: f.color.value };
    const edit = byId(data.routines, ui.editRoutine);
    if (edit) Object.assign(edit, r); else data.routines.push({ id: uid(), over: {}, ...r });
    ui.editRoutine = null; ui.routineDay = null; save(); render();
  },
  'hobby-plan-form': f => {
    const a = byId(data.activities, f.dataset.id); if (!a) return;
    const st = toMin(f.start.value), en = toMin(f.end.value);
    if (en <= st) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const bad = planConflict(f.date.value, '', st, en);
    if (bad) { alert(bad); return; }
    data.plan.push({ id: uid(), date: f.date.value, start: f.start.value, end: f.end.value, kind: 'hobby', refId: a.id, text: a.name, done: false });
    ui.hobbyPlan = null; save(); render();
    toast(`«${a.name}» está en tu agenda de ${f.date.value === today() ? 'hoy' : fmtDate(f.date.value)} de ${f.start.value} a ${f.end.value}.`);
  },
  'task-plan-form': f => {
    const t = byId(data.tasks, f.dataset.id); if (!t) return;
    const st = toMin(f.start.value), en = toMin(f.end.value);
    if (en <= st) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const bad = planConflict(f.date.value, '', st, en);
    if (bad) { alert(bad); return; }
    data.plan.push({ id: uid(), date: f.date.value, start: f.start.value, end: f.end.value, kind: 'task', refId: t.id, text: t.name, done: false });
    ui.taskPlan = null; save(); render();
    toast(`«${t.name}» está en tu agenda de ${f.date.value === today() ? 'hoy' : fmtDate(f.date.value)} de ${f.start.value} a ${f.end.value}.`);
  },
  'plan-form': f => {
    const pl = byId(data.plan, f.dataset.id); if (!pl) return;
    const st = toMin(f.start.value), end = toMin(f.end.value);
    if (!(end > st)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    if (end > 1439) { alert('Esa hora se sale del día.'); return; }
    const fixed = dayInfo(pl.date).blocks.find(b => b.kind !== 'plan' && st < b.e && end > b.s);
    if (fixed) { alert(`Se solapa con «${fixed.name}» (${fmtMin(fixed.s)}–${fmtMin(fixed.e)}).`); return; }
    const before = data.plan.find(p => p.date === pl.date && !same(p.id, pl.id) && toMin(p.start) < st && toMin(p.end) > st);
    if (before) { alert(`Se solapa con «${before.text}» (${before.start}–${before.end}).`); return; }
    const c = cascadePlans(pl, st, end);
    if (c.error) { alert(c.error); return; }
    pl.start = fmtMin(st); pl.end = fmtMin(end); delete pl.realMin; delete pl.planMin;
    if (pl.kind === 'custom' && f.name && f.name.value.trim()) pl.text = f.name.value.trim();
    applyCost(pl, f);
    c.moves.forEach(x => { x.p.start = fmtMin(x.s); x.p.end = fmtMin(x.e); });
    if (c.moves.length) toast(`Se han movido ${c.moves.length} plan${c.moves.length > 1 ? 'es' : ''} más abajo para que no se pisen.`);
    syncPlanLog(pl); ui.editPlan = null; save(); render();
  },
  'slot-form': f => {
    if (!ui.slot) return;
    const st = toMin(f.start.value), en = toMin(f.end.value), name = f.name.value.trim(), kind = f.kind.value;
    if (en <= st) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    if (kind === 'plan') {
      const bad = planConflict(ui.slot.ds, '', st, en);
      if (bad) { alert(bad); return; }
      const np = { id: uid(), date: ui.slot.ds, start: f.start.value, end: f.end.value, kind: 'custom', refId: '', text: name, done: false };
      applyCost(np, f); data.plan.push(np);
    } else {
      const days = [...f.querySelectorAll('input[name=day]:checked')].map(c => +c.value);
      if (!days.length) { alert('Elige al menos un día.'); return; }
      data.routines.push({ id: uid(), name, days, start: f.start.value, end: f.end.value, work: kind === 'work', color: ROUTINE_COLORS[data.routines.length % ROUTINE_COLORS.length], over: {} });
    }
    ui.slot = null; save(); render();
  },
  'cal-plan-form': f => {
    const pl = byId(data.plan, f.dataset.id); if (!pl) return;
    const st = toMin(f.start.value), en = toMin(f.end.value);
    if (en <= st) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    const bad = planConflict(f.date.value, pl.id, st, en);
    if (bad) { alert(bad); return; }
    if (pl.kind === 'custom') pl.text = f.name.value.trim() || pl.text;
    pl.date = f.date.value; pl.start = f.start.value; pl.end = f.end.value; applyCost(pl, f);
    delete pl.realMin; delete pl.planMin;
    syncPlanLog(pl); ui.calEdit = null; save(); render();
  },
  'routine-over-form': f => {
    const r = byId(data.routines, f.dataset.id); if (!r) return;
    if (toMin(f.end.value) <= toMin(f.start.value)) { alert('La hora de fin debe ser posterior a la de inicio.'); return; }
    r.over = { ...(r.over || {}), [f.dataset.ds]: { start: f.start.value, end: f.end.value } };
    ui.calRoutine = null; ui.editRoutine = null; ui.routineDay = null; ui.hours = false; save(); render();
  },
  'settings-form': f => {
    if (toMin(f.dayEnd.value) <= toMin(f.dayStart.value)) { alert('El final de la jornada debe ser posterior al inicio.'); return; }
    Object.assign(data.settings, { dayStart: f.dayStart.value, dayEnd: f.dayEnd.value, workLimit: Math.max(1, Math.min(16, +f.workLimit.value || 6)) });
    save(); render();
  }
};

const app = $('#app');
app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && actions[b.dataset.act]) actions[b.dataset.act](b.dataset.id, b);
});
app.addEventListener('submit', e => {
  e.preventDefault();
  const fn = forms[e.target.dataset.form || e.target.id];
  if (fn) fn(e.target);
});
app.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.tr) { trChange(t); return; }
  if (t.dataset.task !== undefined) {
    const task = byId(data.tasks, t.dataset.task);
    if (task) { const r = t.getBoundingClientRect(), n0 = skyList().length; task.done = t.checked; task.doneAt = t.checked ? today() : ''; if (t.checked) { const sm = sessMin(task); if (sm > 0) { task.actual = sm; ui.askTime = null; } else if (!(+task.actual > 0)) ui.askTime = task.id; spawnRepeat(task); } else { unspawnRepeat(task); if ((task.sessions || []).length) task.actual = 0; else delete task.actual; if (same(ui.askTime, task.id)) ui.askTime = null; } save(); render(); if (t.checked) cheer('task', r, skyList().length > n0); }
  } else if (t.dataset.plan !== undefined) {
    const pl = byId(data.plan, t.dataset.plan);
    if (pl) {
      const r = t.getBoundingClientRect(), n0 = skyList().length;
      pl.done = t.checked;
      if (pl.kind === 'task') { const tk = byId(data.tasks, pl.refId); if (tk) { tk.done = t.checked; tk.doneAt = t.checked ? pl.date : ''; if (t.checked) spawnRepeat(tk); else unspawnRepeat(tk); } }
      syncPlanLog(pl); // hacerlo en tu día cuenta como sesión en el tracker (con el tiempo real si lo indicas)
      if (t.checked && pl.kind !== 'custom' && pl.date === today()) ui.editPlan = pl.id; // para ajustar cuánto tiempo le has dedicado
      else if (!t.checked && same(ui.editPlan, pl.id)) ui.editPlan = null;
      save(); render();
      if (t.checked && pl.kind !== 'custom') cheer(pl.kind, r, skyList().length > n0);
    }
  } else if (t.dataset.listitem !== undefined) {
    const [lid, iid] = t.dataset.listitem.split('|'), l = byId(data.lists, lid), i = l && l.items.find(x => same(x.id, iid));
    if (i) { i.done = t.checked; save(); render(); }
  } else if (t.dataset.expcolor !== undefined) {
    data.settings.expenseColors = { ...(data.settings.expenseColors || {}), [t.dataset.expcolor]: t.value };
    save(); render(); return;
  } else if (t.dataset.catcolor !== undefined) {
    data.settings.catColors = { ...(data.settings.catColors || {}), [t.dataset.catcolor]: t.value };
    save(); render();
  } else if (t.dataset.cat !== undefined) {
    const h = new Set(data.settings.hideCats || []);
    t.checked ? h.delete(t.dataset.cat) : h.add(t.dataset.cat);
    data.settings.hideCats = [...h]; save(); render();
  } else if (t.dataset.logdate !== undefined) {
    const l = byId(data.log, t.dataset.logdate);
    if (l && t.value && t.value <= today()) { l.date = t.value; save(); }
    render();
  } else if (t.closest && t.closest('#theme-form')) {
    data.settings.season = t.form.season.value; data.settings.phase = t.form.phase.value;
    save(); applyTheme(); render();
  } else if (t.id === 'import-ics' && t.files[0]) {
    try {
      const n = importICS(await t.files[0].text());
      save(); render(); alert(n ? `Se han importado ${n} eventos.` : 'No se ha encontrado ningún evento nuevo.');
    } catch { alert('No se ha podido leer ese archivo.'); }
  } else if (t.id === 'import' && t.files[0]) {
    try { data = normalize(JSON.parse(await t.files[0].text())); save(); render(); alert('Copia importada.'); }
    catch { alert('No se ha podido leer ese archivo.'); }
  }
});

app.addEventListener('input', e => { // al escribir una tarea: «sueles tardar…»
  const t = e.target, f = t.form;
  if (f && t.name === 'name' && f.elements.minutes && f.id !== 'activity-form' && !f.querySelector('[name=kind]')) {
    const own = f.dataset.id || ui.editTask, h = t.value.trim().length > 2 ? taskHistory(t.value, own) : null;
    let el = f.querySelector('.est-hint');
    if (!h) { if (el) el.remove(); }
    else {
      if (!el) { el = document.createElement('p'); el.className = 'est-hint span-all'; f.appendChild(el); }
      const opt = [...f.elements.minutes.options].map(o => +o.value).filter(Boolean).reduce((a, b) => Math.abs(b - h.med) < Math.abs(a - h.med) ? b : a, 15);
      el.innerHTML = `${esc(histText(h))}. <button type="button" class="text-button" data-act="use-est" data-min="${opt}">Usar ${dur(opt)}</button>`;
    }
  }
  if (!f || f.id !== 'activity-form') return;
  if (t.name === 'name' && !ui.editActivity) applyHobbyHint(f);
  else if (['minutes', 'energy', 'stack', 'tags', 'goal'].includes(t.name)) f.dataset['t' + t.name] = '1';
});

$$('.nav').forEach(b => b.onclick = () => {
  page(b.dataset.view);
});
const moreSheet = $('#more-sheet');
if (moreSheet) moreSheet.addEventListener('click', e => { if (e.target === moreSheet) moreSheet.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && moreSheet) moreSheet.hidden = true; });
$('#mode-toggle').addEventListener('click', () => {
  data.settings.mode = themeNow().phase === 'noche' ? 'light' : 'dark';
  save(); applyTheme(); render();
});
function openCapture() {
  closeCapture();
  const el = document.createElement('div'); el.id = 'capture'; el.className = 'capture';
  el.innerHTML = `<div class="capture-card" role="dialog" aria-modal="true" aria-label="Apuntar"><form id="capture-form">
    <h2>Apuntar</h2>
    <textarea class="field" name="text" rows="4" placeholder="Una cosa por línea" required aria-label="Qué quieres apuntar"></textarea>
    <div class="cap-kind" role="radiogroup" aria-label="Qué es"><label class="chip active"><input type="radio" name="kind" value="dump" checked> Idea</label><label class="chip"><input type="radio" name="kind" value="task"> Tarea</label><label class="chip"><input type="radio" name="kind" value="exp"> Gasto</label></div>
    <div class="cap-cat" hidden><label class="fld"><span>Categoría</span>${catSelect('')}</label><small class="muted">Una línea por gasto, con el importe al final: «café 2,50».</small></div>
    <div class="form-actions"><button class="primary">Guardar</button><button type="button" class="text-button" data-cap-close>Cancelar</button></div></form></div>`;
  document.body.appendChild(el);
  el.addEventListener('click', e => { if (e.target === el || e.target.matches('[data-cap-close]')) closeCapture(); });
  const syncKind = () => { el.querySelectorAll('.cap-kind .chip').forEach(c => c.classList.toggle('active', c.querySelector('input').checked)); const g = el.querySelector('[name=kind]:checked').value === 'exp'; el.querySelector('.cap-cat').hidden = !g; el.querySelector('textarea').placeholder = g ? 'Ej. café 2,50' : 'Una cosa por línea'; };
  el.querySelectorAll('[name=kind]').forEach(r => r.addEventListener('change', syncKind));
  el.querySelector('#capture-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, lines = f.text.value.split(/\r?\n/).map(l => l.replace(/^[\s\-•*]+/, '').trim()).filter(Boolean);
    if (!lines.length) return;
    if (f.kind.value === 'exp') {
      const ok = [], bad = [];
      lines.forEach(l => { const m = l.match(/^(.*?)[\s:]*(\d+(?:[.,]\d{1,2})?)\s*(?:€|eur|euros?)?$/i), a = m ? parseAmount(m[2]) : 0; if (a) ok.push({ id: uid(), date: today(), amount: a, cat: f.cat.value, note: m[1].trim() }); else bad.push(l); });
      if (!ok.length) { alert('Escribe el importe al final de cada línea, por ejemplo: café 2,50'); return; }
      data.expenses.push(...ok); save(); closeCapture(); ui.expMonth = 0; page('expenses');
      toast(`${ok.length === 1 ? 'Gasto apuntado' : ok.length + ' gastos apuntados'} (${eur(ok.reduce((t, x) => t + x.amount, 0))}) ✓${bad.length ? ' · sin importe: ' + bad.length : ''}`); return;
    }
    const n = new Date(), created = `${ymd(n)}T${hm(n)}`, task = f.kind.value === 'task';
    lines.forEach(text => task ? data.tasks.push({ id: uid(), name: text, date: '', spaceId: '', minutes: 0, priority: 'Media', done: false }) : data.dump.push({ id: uid(), text, created }));
    save(); closeCapture(); render();
    toast(`${lines.length === 1 ? 'Apuntado' : lines.length + ' apuntadas'} en ${task ? 'Mis tareas' : 'Volcado mental'} ✓`);
  });
  setTimeout(() => { const t = el.querySelector('textarea'); if (t) t.focus(); }, 30);
}
function closeCapture() { const el = $('#capture'); if (el) el.remove(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCapture(); });
const fab = $('#fab'); if (fab) fab.addEventListener('click', () => openCapture());
function trChange(t) { // cambio en los desplegables de «Tu semana»
  const k = t.dataset.k, meta = typeMeta(k); if (!meta) return;
  const map = typeMap(k), f = t.dataset.tr, snap = JSON.stringify(data);
  let nk = k;
  if (f === 'start' || f === 'end') {
    const x = map[+t.dataset.dow][+t.dataset.i]; if (!x) return;
    x[f] = t.value;
    if (toMin(x.end) <= toMin(x.start)) { if (f === 'start') x.end = fmtMin(Math.min(toMin(x.start) + 60, 1439)); else x.start = fmtMin(Math.max(toMin(x.end) - 60, 0)); }
  } else if (f === 'name') { const n = t.value.trim(); if (!n) { render(); return; } meta.name = n; nk = norm(n); }
  else if (f === 'color') meta.color = t.value;
  else if (f === 'work') meta.work = t.checked;
  typeSave(k, map, meta);
  if (ui.rtOpen === k) ui.rtOpen = nk;
  save(); render();
}
(function calGrid() {
  const minAt = (col, y) => { const lo = +col.closest('.gweek').dataset.lo, hi = +col.closest('.gweek').dataset.hi; return Math.max(lo * 60, Math.min(hi * 60, lo * 60 + (y - col.getBoundingClientRect().top) / GRID_PX)); };
  app.addEventListener('click', e => { // tocar un hueco vacío para añadir algo
    const col = e.target.closest('.gweek .gcol'); if (!col || e.target.closest('.slot')) return;
    const m = minAt(col, e.clientY), s = Math.floor(m / PAINT_STEP) * PAINT_STEP, ds = col.dataset.ds, lo = +col.closest('.gweek').dataset.lo, hi = +col.closest('.gweek').dataset.hi;
    const next = dayInfo(ds).blocks.filter(b => b.s >= s).map(b => b.s).sort((a, b) => a - b)[0];
    if (dayInfo(ds).blocks.some(b => b.s <= s && b.e > s)) return;
    actions['slot-add'](null, { dataset: { ds, s: String(s), e: String(Math.min(s + 60, next ?? hi * 60, hi * 60)) } });
  });
  let tx = null;
  app.addEventListener('touchstart', e => { tx = e.target.closest('.gweek') ? e.touches[0].clientX : null; }, { passive: true });
  app.addEventListener('touchend', e => {
    if (tx == null || !window.matchMedia('(max-width:760px)').matches) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) < 70) return;
    const cur = ui.calDay != null ? ui.calDay : Math.max(0, $$('.gweek .day').findIndex(d => d.classList.contains('sel')));
    let n = cur + (dx < 0 ? 1 : -1);
    if (n > 6) { ui.weekOffset++; n = 0; } else if (n < 0) { ui.weekOffset--; n = 6; }
    ui.calDay = n; render();
  }, { passive: true });
})();
function openSettings() { if (ui.view !== 'settings') ui.prev = ui.view; page('settings'); }
$('#settings-btn').addEventListener('click', () => openSettings());
/* Todo lo que se elimina se puede deshacer unos segundos */
['del-task', 'del-plan', 'del-event', 'del-routine', 'del-dump', 'del-activity', 'del-space', 'plan-tomorrow', 'plan-hobby-auto', 'plan-all-auto', 'wd-tomorrow', 'del-brush', 'tr-del', 'day-off', 'list-del', 'ltpl-del', 'list-item-del', 'routine-skip', 'del-exp', 'exp-clear-plan'].forEach(k => {
  const fn = actions[k]; if (!fn) return;
  actions[k] = (id, b) => {
    const snap = JSON.stringify(data); fn(id, b);
    if (JSON.stringify(data) !== snap) toast(k === 'routine-skip' ? 'Rutina quitada solo ese día' : 'Eliminado', () => { data = normalize(JSON.parse(snap)); save(); render(); });
  };
});
$('.brand').addEventListener('click', e => { e.preventDefault(); page('today'); });
$('#top-account').addEventListener('click', () => {
  const S = window.LifeSync && window.LifeSync.state;
  if (!S) return;
  if (!S.user) { window.LifeSync.signIn(); return; }
  openSettings();
  const p = $('#account-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
if (data.settings.onboarded && !data.settings.firstSeen) { data.settings.firstSeen = today(); save(); } // solo usuarios ya existentes: no marcar como «usada» la app de quien llega por primera vez
applyTheme();
render();
document.documentElement.classList.remove('boot');
setInterval(applyTheme, 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) applyTheme(); });

if ('serviceWorker' in navigator) { window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {})); }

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
