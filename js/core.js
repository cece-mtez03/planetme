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
  notes: [],
  events: [],
  plan: [],
  log: [],
  sky: { best: {}, seen: 0 },
  taskArchive: {},
  expenses: [],
  settings: { dayStart: '08:00', dayEnd: '22:00', season: 'auto', phase: 'auto', theme: 'galaxia', workLimit: 6 },
  activities: [],
  habits: []
};

/* ---------- Datos ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function normalize(raw) {
  const d = Object.assign(structuredClone(initial), raw && typeof raw === 'object' ? raw : {});
  ['tasks', 'activities', 'events', 'spaces', 'routines', 'dump', 'plan', 'log', 'lists', 'notes', 'expenses', 'habits'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
  if (d.dump.length) { d.dump.forEach(x => { if (x && x.text) d.tasks.push({ id: uid(), name: String(x.text), date: '', spaceId: '', minutes: 0, priority: 'Media', done: false }); }); d.dump = []; } // el antiguo «volcado mental» pasa a ser tareas
  d.habits = d.habits.filter(h => h && h.id != null).map(h => ({ id: h.id, name: String(h.name || 'Hábito'), emoji: h.emoji || '🌿', color: h.color || '#A8C8B4', mode: h.mode === 'manual' ? 'manual' : 'auto', days: Array.isArray(h.days) ? h.days : [1, 3, 5], start: h.start || '', end: h.end || '', target: Math.min(7, Math.max(1, +h.target || 3)), created: h.created || ymd(new Date()), skips: h.skips && typeof h.skips === 'object' ? h.skips : {}, ticks: h.ticks && typeof h.ticks === 'object' ? h.ticks : {}, reviewed: h.reviewed || '', moves: h.moves && typeof h.moves === 'object' ? h.moves : {} }));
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
  d.settings = Object.assign({ dayStart: '08:00', dayEnd: '22:00', season: 'auto', phase: 'auto', workLimit: 6, mode: 'auto', hideCats: [], catCustom: false, catOrder: [], catColors: {}, spaceCustom: false, spaceOrder: [], expenseCats: [], expenseColors: {}, showPrices: false }, d.settings);
  // v54: una sola lista de categorías generales (data.spaces). Las que solo existían en planes/gastos pasan a ser categorías.
  if (!d.settings.catsUnified) {
    const has = n => d.spaces.some(s => norm(s.name) === norm(n)), add = n => { n = String(n || '').trim(); if (n && norm(n) !== 'otros' && !has(n)) d.spaces.push({ id: uid(), name: n, color: (d.settings.expenseColors || {})[n], work: false }); };
    d.plan.forEach(p => add(p.cat)); d.expenses.forEach(x => add(x.cat));
    d.settings.catsUnified = true;
  }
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
/* Copias automáticas locales: una al día y otra antes de cada fusión con la nube */
const SNAP_KEY = 'planetme-snaps';
const snapList = () => { try { return JSON.parse(localStorage.getItem(SNAP_KEY)) || []; } catch { return []; } };
function takeSnap(why) {
  const json = JSON.stringify(data); if (json.length > 300000 || !(data.meta && data.meta.updatedAt)) return;
  const day = ymd(new Date()); let l = snapList();
  if (why === 'Copia diaria') l = l.filter(x => !(x.why === why && x.day === day));
  l.push({ t: Date.now(), day, why, json });
  const dia = l.filter(x => x.why === 'Copia diaria').slice(-7), oth = l.filter(x => x.why !== 'Copia diaria').slice(-5);
  l = [...dia, ...oth].sort((a, b) => a.t - b.t);
  try { localStorage.setItem(SNAP_KEY, JSON.stringify(l)); } catch { try { localStorage.setItem(SNAP_KEY, JSON.stringify(l.slice(-3))); } catch { /* sin espacio */ } }
}
/* Puente con sync.js (inicio de sesión y sincronización) */
window.LifeApp = {
  get: () => data,
  snap: why => takeSnap(why),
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
const WORK_RE = /trabaj|work|curro|oficina|empresa/i;
const isWorkSpace = sp => !!sp && (sp.work !== undefined ? !!sp.work : WORK_RE.test(sp.name || ''));
const SPACE_COLORS = ['#e0527e', '#f2b01e', '#2fa87a', '#f2762e', '#7b5cd6', '#1fa6b8', '#e5484d', '#c24fb0'], WORK_COLOR = '#3b82d6';
const OLD_SPACE_COLORS = ['#c98bb9', '#e8b64a', '#8fb996', '#e6a06a', '#a99be0', '#6fc3b3', '#e58f8f', '#b3a58f', '#7fb6e6'];
const spaceColor = sp => { if (!sp) return /^#[0-9a-f]{6}$/i.test(data.settings.generalColor || '') ? data.settings.generalColor : '#a9a3c4'; if (/^#[0-9a-f]{6}$/i.test(sp.color || '') && !COLORS.includes(sp.color) && !OLD_SPACE_COLORS.includes(sp.color.toLowerCase())) return sp.color; if (isWorkSpace(sp)) return WORK_COLOR; const l = data.spaces.filter(x => !isWorkSpace(x)), i = l.indexOf(sp); return SPACE_COLORS[(i < 0 ? 0 : i) % SPACE_COLORS.length]; };
const taskCatHidden = id => { if (!id || !byId(data.spaces, id)) id = 'general'; return (data.settings.hideTaskCats || []).some(x => same(x, id)); };
const isWorkRoutine = r => (r.work !== undefined ? !!r.work : WORK_RE.test(r.name || ''));
const catOfSpace = n => data.spaces.find(x => norm(x.name) === norm(n));
function workMinutes(ds) {
  const dow = parseYmd(ds).getDay();
  return data.routines.filter(r => r.days.includes(dow) && isWorkRoutine(r)).reduce((t, r) => { const w = routineOn(r, ds); return w ? t + Math.max(0, toMin(w.end) - toMin(w.start)) : t; }, 0);
}
const ROUTINE_COLORS = ['#7fb6e6', '#8fb996', '#e8b64a', '#d98a8a', '#c58ad8', '#e6a06a', '#6fb7b0', '#b3a58f'];
const routineColor = r => { const sp = r.cat && data.spaces.find(x => norm(x.name) === norm(r.cat)); if (sp) return spaceColor(sp); return routineColorRaw(r); };
const routineColorRaw = r => /^#[0-9a-f]{6}$/i.test(r.color || '') ? r.color : (isWorkRoutine(r) ? '#7fb6e6' : '#b3a58f');
const isDayOff = ds => (data.settings.daysOff || []).includes(ds);
function routineOn(r, ds) { // ¿cuenta esta rutina ese día? (con sus cambios solo para ese día)
  if (!r.days.includes(parseYmd(ds).getDay())) return null;
  if (isWorkRoutine(r) && isDayOff(ds)) return null; // día libre: no hay trabajo
  const o = (r.over || {})[ds];
  if (o && o.skip) return null;
  return { start: o && o.start ? o.start : r.start, end: o && o.end ? o.end : r.end, moved: !!o };
}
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
  const season = SEASONS[t.season] ? t.season : (SEASONS[t.theme] ? t.theme : t.theme === 'auto' ? seasonOf(d) : seasonOf(d));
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
function dayLine(pendingN, doneN, work, heavy, gap, nowMin, night, loose) {
  const cosas = n => n === 1 ? '1 cosa' : n + ' cosas';
  if (isDayOff(today()) && !night) return 'Día libre: hoy toca reponer fuerzas.';
  if (night) return doneN ? (pendingN ? 'Hoy has avanzado en lo importante. Lo que queda puede esperar a mañana: ahora descansa.' : 'Hoy has logrado cumplir tus objetivos. Ahora descansa.') : 'Hoy has tenido un día más tranquilo. También está bien.';
  if (heavy) return `Día largo: ${dur(work)} de trabajo. Recuerda dejar tiempo para ti.`;
  const slot = gap ? fmtMin(Math.ceil(Math.max(gap.s, nowMin) / 5) * 5) : '';
  if (!pendingN && loose === 1) return gap ? `No tienes nada programado hoy. Hay 1 tarea sin fecha por si te apetece, y un hueco libre a las ${slot}.` : 'No tienes nada programado hoy. Hay 1 tarea sin fecha por si te apetece.';
  if (!pendingN && loose) return gap ? `No tienes nada programado hoy. Hay ${loose} tareas sin fecha por si te apetece, y un hueco libre a las ${slot}.` : `No tienes nada programado hoy. Hay ${loose} tareas sin fecha por si te apetece.`;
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
/* Temas: «Galaxia» es la paleta de marca; los demás giran sus tonos (lavanda → principal, melocotón → secundario). */
Object.assign(BRAND.claro, { '--g1': '#2b2447', '--g2': '#3d2f5c', '--g3': '#5a3d62', '--tb1': '#2a2640', '--tb2': '#343044', '--tb3': '#4a4272', '--tn0': '#1b1829', '--tn1': '#171525', '--tn2': '#1f1b33', '--tn3': '#2f2850', '--star-a': 'rgba(146,137,181,.55)', '--star-b': 'rgba(214,166,146,.65)', '--neb-a': 'rgba(146,137,181,.20)', '--neb-b': 'rgba(232,201,187,.45)', '--neb-c': 'rgba(146,137,181,.12)' });
Object.assign(BRAND.noche, { '--g1': '#2b2447', '--g2': '#3d2f5c', '--g3': '#5a3d62', '--tb1': '#2a2640', '--tb2': '#343044', '--tb3': '#4a4272', '--tn0': '#1b1829', '--tn1': '#171525', '--tn2': '#1f1b33', '--tn3': '#2f2850', '--star-a': 'rgba(247,243,239,.75)', '--star-b': 'rgba(232,201,187,.7)', '--neb-a': 'rgba(120,104,190,.30)', '--neb-b': 'rgba(232,150,150,.12)', '--neb-c': 'rgba(146,137,181,.18)' });
const THEMES = {
  galaxia: { name: 'Galaxia', note: 'La paleta de Planet Me' },
  primavera: { name: 'Primavera', note: 'Verdes y rosas suaves', h: 148, h2: 350, s: 1.25 },
  verano: { name: 'Verano', note: 'Turquesa y sol', h: 190, h2: 42, s: 1.35 },
  otono: { name: 'Otoño', note: 'Terracota y ocre', h: 22, h2: 38, s: 1.25 },
  invierno: { name: 'Invierno', note: 'Azul hielo', h: 212, h2: 195, s: 1.1 }
};
const THEME_KEEP = ['--danger', '--alta-bg', '--alta-fg'];
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function hsl2rgb(h, s, l) { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0), f(8), f(4)].map(x => Math.round(x * 255)); }
function shiftColor(r, g, b, th) {
  const [h, s, l] = rgb2hsl(r, g, b); if (s < .04) return [r, g, b];
  let nh;
  if (h >= 225 && h <= 300) nh = th.h + (h - 253) * .6; else if (s > .18 && (h <= 45 || h > 300)) nh = th.h2 + ((h > 300 ? h - 360 : h) - 20) * .5; else return [r, g, b];
  return hsl2rgb(nh, Math.min(1, s * th.s), l);
}
const themeCache = {};
function themeTokens(id, night) {
  const base = night ? BRAND.noche : BRAND.claro, th = THEMES[id];
  if (!th || !th.h) return base;
  const key = id + (night ? 'n' : 'd'); if (themeCache[key]) return themeCache[key];
  const out = {};
  for (const k in base) {
    out[k] = THEME_KEEP.includes(k) ? base[k] : base[k]
      .replace(/#([0-9a-f]{6})/gi, (m, x) => { const [r, g, b] = shiftColor(parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16), th); return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join(''); })
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([.\d]+)\)/g, (m, r, g, b, a) => { const [R, G, B] = shiftColor(+r, +g, +b, th); return `rgba(${R}, ${G}, ${B}, ${a})`; });
  }
  return (themeCache[key] = out);
}
const themeId = () => { const t = data.settings.theme || 'galaxia'; return t === 'auto' ? seasonOf(new Date()) : (THEMES[t] ? t : 'galaxia'); };
function applyTheme() {
  const { season, phase } = themeNow();
  const v = themeTokens(themeId(), phase === 'noche');
  const root = document.documentElement;
  if (!root) return;
  for (const k in v) root.style.setProperty(k, v[k]);
  root.dataset.season = season; root.dataset.phase = phase; root.dataset.font = (data.settings && data.settings.font) || 'patrick';
  const mt = $('#mode-toggle');
  if (mt) { const dk = phase === 'noche'; mt.setAttribute('aria-checked', dk ? 'true' : 'false'); mt.title = dk ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'; }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', v['--forest']);
  try { localStorage.setItem('planetme-theme', JSON.stringify({ v, season, phase })); } catch {}
}

/* ---------- Estado de interfaz ---------- */
const ui = { editRoutine: null, view: 'today', dumpNote: '', editTask: null, editActivity: null, weekOffset: 0, shuffle: {}, taskView: (() => { try { return localStorage.getItem('planetme-tview') === 'days' ? 'days' : 'spaces'; } catch (e) { return 'spaces'; } })(), onb: null, taskPlan: null, hobbyPlan: null, catMenu: null, hours: false, rtOpen: null, recapOff: 0, calTab: 'semana', expMonth: 0, editExp: null, calRoutine: null, calDay: null, routineDay: null, prev: null, moreOpen: null, catOpen: false, editPlan: null, newStack: null, slot: null, calEdit: null, taskWork: null, askTime: null, taskMenu: null, hobbyMenu: null, newSpace: false };

function page(view) {
  ui.view = view; ui.newStack = null; ui.hobbyPlan = null;
  render();
  window.scrollTo({ top: 0 });
}
const NAV_GROUPS = { // vista → pestaña de la barra principal a la que pertenece
  space: 'space', lists: 'space', sky: 'tracker' };
const SEGS = {
  space: { label: 'Mis notas', tabs: [['space', 'Post-its'], ['lists', 'Listas']] } };
function groupSeg() {
  const g = SEGS[NAV_GROUPS[ui.view]]; if (!g) return '';
  return `<div class="seg hseg" role="tablist" aria-label="${g.label}">${g.tabs.map(([v, n]) => `<button type="button" role="tab" class="${ui.view === v ? 'on' : ''}" data-act="go" data-id="${v}">${n}</button>`).join('')}</div>`;
}
function render() {
  if (ui.purged !== today()) { ui.purged = today(); if (purgeDone()) save(); }
  if (autoDonePlans()) save();
  $$('.nav').forEach(b => b.classList.toggle('active', !!(b.dataset.view === ui.view || (NAV_GROUPS[ui.view] && b.dataset.view === NAV_GROUPS[ui.view]))));
  const fb = $('#fab'); if (fb) fb.hidden = ui.view !== 'today';
  ({ today: renderHome, tasks: renderTasks, calendar: renderCalendar, brain: renderBrain, lists: renderLists, tracker: renderProgress, sky: renderProgress, space: renderSpace, expenses: renderExpenses, settings: renderSettings }[ui.view] || renderHome)();
  if (NAV_GROUPS[ui.view]) { const h = $('#app > .view-title'); h ? h.insertAdjacentHTML('afterend', groupSeg()) : $('#app').insertAdjacentHTML('afterbegin', groupSeg()); }
}
const head = t => `<h1 class="view-title">${t}</h1>`;
/* cabecera común: título, ＋ para añadir (abre el formulario justo debajo) y ⚙ con los ajustes de la pestaña */
const headBar = (t, add, label, sec, extra) => `<div class="title-row"><h1 class="view-title">${t}</h1><div class="page-bar">${extra || ''}${add ? `<button type="button" class="primary small add-top" data-act="add-open" data-id="${add}">＋ ${label}</button>` : ''}${sec ? `<button type="button" class="icon-btn gear" data-act="tab-settings" data-id="${sec}" aria-label="Ajustes de esta pestaña" title="Ajustes de esta pestaña">⚙</button>` : ''}</div></div>`;
const addPanel = (id, inner) => ui.addOpen === id ? `<section class="panel add-panel" id="add-panel">${inner}<div class="form-actions"><button type="button" class="text-button" data-act="add-close">Cancelar</button></div></section>` : '';
