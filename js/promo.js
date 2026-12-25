/* Tienda propia, apoyo voluntario (Ko-fi) y sugerencias de afiliados en Hobbies.
   RELLENA AQUÍ tus enlaces reales. Mientras estén vacíos, nada de esto aparece en la app.
   - shop.url: tu tienda (p. ej. https://tumarca.com/tienda)
   - kofi: tu página de Ko-fi (https://ko-fi.com/tuusuario)
   - affiliates: { match:[palabras que identifican el hobby], title, store, url }  (url = tu enlace de afiliado) */
window.PROMO = window.PROMO || {
  shop: { url: '', name: 'Planet Planners & Merch', blurb: '' },
  kofi: '',
  designs: [
    // ejemplo: { title: Nombre del diseño, store: La Tostadora, url: https://…, campaign: diseno1 },
  ],
  affiliates: [
    // ejemplo: { match: [lectura, libros], title: Nombre del producto, store: Amazon, url: https://… },
  ],
};
const utm = (url, campaign) => { try { const u = new URL(url); u.searchParams.set('utm_source', 'web'); u.searchParams.set('utm_medium', 'catalogo'); u.searchParams.set('utm_campaign', String(campaign || 'tienda').toLowerCase().replace(/[^a-z0-9]+/g, '-')); return u.href; } catch { return url; } };
const promoDesigns = () => (PROMO.designs || []).filter(d => d.url);
const promoShop = () => PROMO.shop && PROMO.shop.url ? PROMO.shop : null;
const promoAny = () => !!(promoShop() || PROMO.kofi || promoDesigns().length || (PROMO.affiliates || []).some(a => a.url));
const promoLink = (url, cls, label, sponsored) => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener ${sponsored ? 'sponsored ' : ''}noreferrer">${label}</a>`;
function hobbyPromos() { // sugerencias que encajan con los hobbies de la persona (máx. 3)
  if (data.settings.promo === false) return [];
  const mine = norm(data.activities.map(a => (a.stack || '') + ' ' + (a.name || '')).join(' '));
  return (PROMO.affiliates || []).filter(p => p.url && (p.match || []).some(w => mine.includes(norm(w)))).slice(0, 3);
}
const designsHtml = ds => `<h2>Mis diseños</h2><div class="promo-list">${ds.map((d, i) => promoLink(utm(d.url, d.campaign || 'diseno' + (i + 1)), 'promo-item', `<b>${esc(d.title)}</b><small>${esc(d.store || '')}</small>`, false)).join('')}</div>`;
function promoCard() { // al final de Mis hobbies: tienda propia + sugerencias marcadas como afiliado
  const items = hobbyPromos(), shop = promoShop(), ds = promoDesigns(); if (!items.length && !shop && !ds.length) return '';
  return `<section class="panel promo-card" id="promo-card">${items.length ? `<h2>Para tus hobbies</h2><p class="muted tiny">Enlaces de afiliado: si compras con ellos, Planet Planners &amp; Merch recibe una pequeña comisión, sin coste extra para ti. Puedes ocultarlos en Ajustes.</p><div class="promo-list">${items.map(p => promoLink(p.url, 'promo-item', `<b>${esc(p.title)}</b><small>${esc(p.store || '')}</small><em class="promo-tag">Enlace de afiliado</em>`, true)).join('')}</div>` : ''}${ds.length ? designsHtml(ds) : ''}${shop ? `<div class="promo-shop"><span><b>${esc(shop.name)}</b><small>${esc(shop.blurb || '')}</small></span>${promoLink(utm(shop.url, 'tienda'), 'primary small', 'Ver tienda', false)}</div>` : ''}</section>`;
}
function shopSettings() {
  const shop = promoShop(), hasAff = (PROMO.affiliates || []).some(a => a.url);
  const ds = promoDesigns();
  return `${ds.length ? `<section class="panel">${designsHtml(ds)}</section>` : ''}${shop ? `<section class="panel"><h2>${esc(shop.name)}</h2><p class="muted tiny">${esc(shop.blurb || '')}</p><div class="card-actions">${promoLink(utm(shop.url, 'tienda-ajustes'), 'primary small', 'Ver la tienda', false)}</div></section>` : ''}
    ${PROMO.kofi ? `<section class="panel"><h2>Apoya Planet Me</h2><p class="muted tiny">Planet Me es gratis. Si te ayuda y quieres, puedes invitarme a un café: sirve para mantenerla y seguir mejorándola.</p><div class="card-actions">${promoLink(PROMO.kofi, 'primary small', '☕ Invítame a un café', false)}</div></section>` : ''}
    ${hasAff ? `<section class="panel"><h2>Sugerencias en Mis hobbies</h2><p class="muted tiny">Enlaces de afiliado marcados como tales. Puedes quitarlos cuando quieras.</p><label class="check"><input type="checkbox" ${data.settings.promo !== false ? 'checked' : ''} data-act="promo-toggle"> Mostrar sugerencias en Mis hobbies</label></section>` : ''}`;
}
actions['promo-toggle'] = () => { data.settings.promo = data.settings.promo === false; save(); render(); };
