/* Idioma: la app está escrita en español; en inglés se traduce lo que se pinta con un diccionario (js/lang-en.js).
   Frases con datos: «Hoy tienes {0} tareas» → «You have {0} tasks today». */
const LANG = (() => { try { return localStorage.getItem('planetme-lang') === 'en' ? 'en' : 'es'; } catch { return 'es'; } })();
const setLang = l => { try { localStorage.setItem('planetme-lang', l === 'en' ? 'en' : 'es'); } catch {} };
const LOCALE_EN = 'en-GB';
if (LANG === 'en') {
  document.documentElement.lang = 'en';
  ['toLocaleDateString', 'toLocaleString', 'toLocaleTimeString'].forEach(m => { const o = Date.prototype[m]; Date.prototype[m] = function (l, op) { return o.call(this, l === 'es-ES' ? LOCALE_EN : l, op); }; });
  const ns = Number.prototype.toLocaleString; Number.prototype.toLocaleString = function (l, op) { return ns.call(this, l === 'es-ES' ? LOCALE_EN : l, op); };
}
const I18N = { exact: {}, pats: [], frags: [], ready: false };
function i18nFrag(map) { for (const k in map) I18N.frags.push([k, map[k]]); I18N.frags.sort((a, b) => b[0].length - a[0].length); } // trozos que se cambian dentro de frases más largas (último recurso)
const WEEK_EN = { lunes: 'Monday', martes: 'Tuesday', 'miércoles': 'Wednesday', jueves: 'Thursday', viernes: 'Friday', 'sábado': 'Saturday', domingo: 'Sunday' };
const MONTH_EN = { enero: 'January', febrero: 'February', marzo: 'March', abril: 'April', mayo: 'May', junio: 'June', julio: 'July', agosto: 'August', septiembre: 'September', octubre: 'October', noviembre: 'November', diciembre: 'December' };
function i18nAdd(map) { // las claves con {0},{1}… son plantillas
  for (const k in map) {
    if (/\{\d\}/.test(k)) {
      const parts = k.split(/\{\d\}/), esc = s => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
      const re = new RegExp('^' + parts.map(esc).join('(.+?)').replace(/^\(\.\+\?\)/, '(\\d+(?:[.,]\\d+)?)') + '$', 's'); // un {0} al principio es siempre un número
      I18N.pats.push([re, map[k]]);
    } else I18N.exact[k] = map[k];
  }
  I18N.pats.sort((a, b) => b[0].source.length - a[0].source.length);
}
function T(s) {
  if (LANG !== 'en' || typeof s !== 'string' || !s) return s;
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2];
  if (!core) return s;
  let out = I18N.exact[core];
  if (out === undefined) {
    for (const [re, to] of I18N.pats) { const r = core.match(re); if (r) { out = to.replace(/\{(\d)\}/g, (_, i) => T(r[+i + 1])); break; } }
  }
  if (out === undefined) { // fechas: «viernes, 27 de noviembre» → «Friday, 27 November»
    const d = core.replace(/\b(lunes|martes|miércoles|jueves|viernes|sábado|domingo)\b/gi, w => WEEK_EN[w.toLowerCase()]).replace(/(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/gi, (_, n, mo) => n + ' ' + MONTH_EN[mo.toLowerCase()]);
    if (d !== core) out = d;
  }
  if (out === undefined && I18N.frags.length) { // último recurso: trozos sueltos
    let r = core; for (const [es, en] of I18N.frags) if (r.includes(es)) r = r.split(es).join(en);
    if (r !== core) out = r;
  }
  return out === undefined ? s : m[1] + out + m[3];
}
const T_ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
function i18nNode(root) {
  if (LANG !== 'en' || !root) return;
  if (root.nodeType === 3) { const p = root.parentNode; if (p && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) { const n = T(root.nodeValue); if (n !== root.nodeValue) root.nodeValue = n; } return; }
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let n = root.nodeType === 1 ? root : w.nextNode();
  const doEl = el => { if (/^(SCRIPT|STYLE)$/.test(el.nodeName)) return; if (el.nodeName === 'A' && el.getAttribute('href') === 'privacidad.html') el.setAttribute('href', 'privacy-en.html'); T_ATTRS.forEach(a => { const v = el.getAttribute && el.getAttribute(a); if (v) { const t = T(v); if (t !== v) el.setAttribute(a, t); } }); };
  doEl(root);
  while ((n = w.nextNode())) { if (n.nodeType === 3) i18nNode(n); else doEl(n); }
}
if (LANG === 'en') {
  const _al = window.alert, _cf = window.confirm, _pr = window.prompt;
  window.alert = m => _al.call(window, T(String(m))); window.confirm = m => _cf.call(window, T(String(m))); window.prompt = (m, d) => _pr.call(window, T(String(m)), d);
  let queued = new Set(), raf = 0;
  const flush = () => { raf = 0; const q = queued; queued = new Set(); q.forEach(i18nNode); };
  new MutationObserver(ms => {
    ms.forEach(m => { if (m.type === 'childList') m.addedNodes.forEach(n => queued.add(n)); else if (m.type === 'characterData') queued.add(m.target); else queued.add(m.target); });
    if (!raf) raf = requestAnimationFrame(flush);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: T_ATTRS });
  document.addEventListener('DOMContentLoaded', () => i18nNode(document.body));
}
