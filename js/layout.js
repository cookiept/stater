// Menu lateral e barra de topo
import { BRANDS, GROUP } from './brands.js?v=20261215-1109';
import { icon } from './icons.js?v=20261215-1109';
import { logo } from './logos.js?v=20261215-1109';
import { esc } from './ui.js?v=20261215-1109';
import { formatarData } from './excel.js?v=20261215-1109';
import { store, abertas } from './store.js?v=20261215-1109';

export function tileVars(b) {
  return `--tile-bg:${b.colors.main};--tile-on:${b.colors.on};--tile-soft:${b.colors.lightest};--tile-ink:${b.colors.darkest}`;
}

export function sidebar({ brand, tab, def }) {
  const itens = BRANDS.map(b => {
    const atual = brand?.id === b.id;
    const aberta = abertas.has(b.id);
    const sub = aberta ? `<div class="sb-sub-nav" id="tabs-${b.id}">${b.tabs.map(t => t.off ? `
        <span class="sb-tab is-off" aria-disabled="true" tabindex="0" data-tip-title="Tab desativada" data-tip="${esc(t.off)}">${icon(t.icon)}<span class="lbl">${esc(t.name)}</span></span>` : `
        <a class="sb-tab" href="#/${b.id}/${t.id}" ${atual && tab?.id === t.id ? 'aria-current="page"' : ''}>${icon(t.icon)}<span class="lbl" title="${esc(t.name)}">${esc(t.name)}</span>${store.get(b.id, t.id) ? '<span class="dot" title="Com dados"></span>' : ''}</a>`).join('')}</div>` : '';
    return `<div class="sb-row" style="${tileVars(b)}">
        <a class="sb-item${atual ? ' is-open' : ''}" href="#/${b.id}/${b.tabs[0].id}">
        <span class="sb-bg" aria-hidden="true">${logo(b.icon)}</span><span class="tile mark">${logo(b.icon)}</span><span class="nm" title="${esc(b.name)}">${esc(b.name)}</span><span class="count" title="${b.tabs.length} tabs">${b.tabs.length}</span></a>
        <button class="sb-toggle" data-toggle="${b.id}" aria-expanded="${aberta}" aria-controls="tabs-${b.id}" aria-label="${aberta ? 'Fechar' : 'Abrir'} tabs de ${esc(b.name)}">${icon('chevron')}</button>
      </div>${sub}`;
  }).join('');
  return `
    <div class="sb-head"><span class="sb-logo-box"><img class="sb-logo-nome" src="assets/stater-logo.svg?v=2" alt="Stater" width="148" height="30"><img class="gorro" src="assets/gorro.svg" alt="" width="40" height="34"></span></div>
    <div>
      <div class="sb-label">Marcas</div>
      <nav class="sb-nav" aria-label="Marcas">
        <a class="sb-item sb-ov${!brand && !def ? ' is-open' : ''}" href="#/" style="${tileVars(GROUP)}" ${!brand && !def ? 'aria-current="page"' : ''}><span class="sb-bg" aria-hidden="true">${logo('grupo')}</span><span class="tile mark">${logo('grupo')}</span><span>Overview</span></a>
        ${itens}
      </nav>
    </div>
    <div class="sb-foot">
      <a class="sb-item sb-def${def ? ' is-open' : ''}" href="#/definicoes" style="${tileVars(GROUP)}" ${def ? 'aria-current="page"' : ''}>${icon('gear')}<span>Definições</span></a>
    </div>`;
}

export function topbar({ brand, tab, def }) {
  const rec = brand && tab ? store.get(brand.id, tab.id) : null;
  const crumbs = brand
    ? `<span>Stater</span>${icon('chevron')}<span>${esc(brand.name)}</span>${icon('chevron')}<b>${esc(tab.name)}</b>`
    : `<span>Stater</span>${icon('chevron')}<b>${def ? 'Definições' : 'Overview'}</b>`;
  return `
    <nav class="crumbs" aria-label="Onde estás">${crumbs}</nav>
    <div class="spacer"></div>
    ${rec ? `<span class="updated">Atualizado a ${formatarData(rec.savedAt)}</span>` : ''}
`;
}
