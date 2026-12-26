function moreMenu(key, items) {
  const open = same(ui.menu, key);
  return `<span class="more"><button type="button" class="icon-btn" data-act="menu-toggle" data-id="${esc(key)}" aria-haspopup="menu" aria-expanded="${open}" aria-label="Más acciones" title="Más acciones">⋯</button>${open ? `<div class="more-menu" role="menu">${items.map(([act, id, label, danger]) => `<button type="button" role="menuitem" class="${danger ? 'danger' : ''}" data-act="${act}" data-id="${esc(id)}">${label}</button>`).join('')}</div>` : ''}</span>`;
}
document.addEventListener('click', e => {
  if (!ui.menu) return;
  const inMenu = e.target.closest && e.target.closest('.more-menu'), tog = e.target.closest && e.target.closest('[data-act=menu-toggle]');
  if (inMenu) ui.menu = null; else if (!tog) { ui.menu = null; render(); }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.menu) { ui.menu = null; render(); } });
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][data-act]') && !e.target.matches('button')) { e.preventDefault(); e.target.click(); }
});
