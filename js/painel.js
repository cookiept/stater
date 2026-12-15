// Painel de uma tab de marca: cabeçalho com chips, upload vazio, "em breve", Resumo e a vista da análise
import { icon } from './icons.js?v=20261215-172406';
import { esc, info } from './ui.js?v=20261215-172406';
import { formatarPeriodo, formatarData } from './excel.js?v=20261215-172406';
import { fmt } from './stats.js?v=20261215-172406';
import { store, meta, ordem } from './store.js?v=20261215-172406';
import { analiseDe, ativa, vistaDe } from './analises.js?v=20261215-172406';
import { tileVars } from './layout.js?v=20261215-172406';

// Como importar: o texto da tab (brands.js → importar) ou o do tipo de análise
const importarDe = (A, tab) => tab?.importar || A.view.importar;

// Quantos ficheiros entram na tab, para o "Como importar"
function quantos(A, tab) {
  if (!A.view.multi || tab?.tipo === 'breakdown') return '1';
  if (tab?.excels) return String(tab.excels);
  if (tab?.tipo === 'causasdrivers') return 'um por driver';
  return 'vários';
}
const quantosHtml = (A, tab) => { const q = quantos(A, tab); return `<p class="howto-n">${icon('file')} ${q === '1' ? 'Ficheiro' : 'Ficheiros'} a submeter: <b>${esc(q)}</b></p>`; };

// Aviso de ficheiro errado: o que é o ficheiro, o que falta e em que tab entra
function avisoErro(erro, extra = '') {
  if (!erro) return '';
  const lista = erro.faltas?.length ? `<p class="ae-t">O que falta no ficheiro:</p><ul>${erro.faltas.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : '';
  const ir = erro.sugestoes?.length ? `<div class="ae-ir">${erro.sugestoes.map(t => `<a class="btn btn-secondary btn-sm" href="#/${t.b}/${t.id}">Ir para ${esc(t.nome)} ${icon('chevron')}</a>`).join('')}</div>` : '';
  return `<div class="alert error aviso-erro" role="alert">${icon('alert')}<div><b>${esc(erro.ficheiro ? `"${erro.ficheiro}" não serve para esta tab` : 'Este ficheiro não serve para esta tab')}</b><p>${esc(erro.msg)}${extra}</p>${lista}${ir}</div></div>`;
}

// Passos do "Como importar": cada frase do texto é um passo, e o último é sempre carregar aqui
export function passosDe(texto, multi) {
  const frases = texto.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú"])/).map(f => f.replace(/^(em seguida|depois|por fim),\s*/i, '').trim()).filter(Boolean)
    .map(f => f[0].toUpperCase() + f.slice(1));
  return [...frases, multi ? 'Arraste os Excels para aqui (pode ser vários de uma vez) ou escolha-os no computador.' : 'Arraste o Excel para aqui ou escolha-o no computador.'];
}

function painelVazio(A, erro, tab) {
  const multi = A.view.multi;
  const imp = importarDe(A, tab);
  const passos = passosDe(imp.texto, multi);
  return `
    ${avisoErro(erro)}
    <div class="empty">
      <div class="empty-card">
        <div class="drop" id="drop">
          <div class="big">${icon('upload')}</div>
          <h3>${multi ? 'Carrega os Excel desta tab' : 'Carrega o Excel desta tab'}</h3>
          <p>${multi ? `${tab?.excels ? `Esta tab leva ${tab.excels} Excels. ` : ''}${esc(A.view.multiTexto || 'Um Excel por driver.')} ` : ''}Aceita .xlsx, .xls e .csv.</p>
          <div class="row"><button class="btn btn-primary" data-act="upload">${icon('upload')} Escolher ficheiro</button></div>
        </div>
        <div class="howto">
          <h3>${esc(imp.titulo)}</h3>
          ${quantosHtml(A, tab)}
          <ol class="passos">${passos.map((p, i) => `<li><span class="passo-n">${i + 1}</span><span>${esc(p)}</span></li>`).join('')}</ol>
        </div>
      </div>
    </div>`;
}

function painelEmBreve(brand, tab) {
  return `<div class="soon-panel">
    <div class="big">${icon(tab.icon)}</div>
    <h3>Disponível na versão final</h3>
    <p>Esta tab mantém o nome e as regras do Stater atual e vai ganhar o mesmo aspeto das outras.</p>
    ${ativa(brand, brand.tabs[0]) ? `<a class="btn btn-secondary" href="#/${brand.id}/${brand.tabs[0].id}">${icon('bars')} Ver ${esc(brand.name)} › NPS</a>` : ''}
  </div>`;
}

// Menu "Exportar": PDF ou PowerPoint (com capa). Também usado na Overview.
export function menuExportar() {
  return `<details class="menu-exp">
    <summary class="btn btn-secondary btn-sm" role="button" aria-haspopup="menu" data-tip-title="Exportar" data-tip="Descarrega esta tab em PDF ou em PowerPoint (com capa e gráficos editáveis).">${icon('download')} Exportar</summary>
    <div class="menu-lista" role="menu">
      <button type="button" role="menuitem" data-act="exp-pdf" title="Abre a janela de impressão: escolhe Guardar como PDF">${icon('print')}<b>PDF</b></button>
      <button type="button" role="menuitem" data-act="exp-tab" title="Com capa e gráficos editáveis">${icon('slides')}<b>PowerPoint</b></button>
    </div>
  </details>`;
}

// Tabs com vários Excels: no botão Ficheiro, quantos estão carregados face aos que a tab leva (ex.: 6/8).
// Tabs de um só Excel e Pivot Tables: 1/1. Sem número fixo (um Excel por área), mostra só quantos há.
function contagem(rec, A, tab) {
  if (!rec?.data) return { html: '', tip: '' };
  if (!A.view.multi) return { html: ` <b class="fich-n">1/1</b>`, tip: 'Esta tab leva 1 Excel: está carregado.' };
  const n = rec.data.pivot ? 1 : rec.data.ficheiros?.length || 1;
  const total = rec.data.pivot ? 1 : tab.excels;
  const txt = total ? `${n}/${total}` : String(n);
  const tip = total ? `${n}/${total} Excels carregados${n < total ? `: faltam ${total - n}` : ': estão todos'}.` : `${n} ${n === 1 ? 'Excel carregado' : 'Excels carregados'}.`;
  return { html: ` <b class="fich-n${total && n < total ? ' falta' : ''}">${txt}</b>`, tip };
}

// Menu "Ficheiro": o Excel desta tab, Substituir/Apagar e como importar
function menuFicheiro(rec, A, m, tab, brand) {
  const imp = importarDe(A, tab), n = contagem(rec, A, tab);
  return `<details class="menu-exp menu-fich">
    <summary class="btn btn-secondary btn-sm" role="button" aria-haspopup="true" data-tip-title="Ficheiro" data-tip="${esc(`${n.tip} Clica para ver o Excel, substituí-lo, apagá-lo ou ver como se exporta do Qualtrics.`.trim())}">${icon('file')} Ficheiro${n.html}</summary>
    <div class="menu-lista menu-painel">
      ${A.view.lado ? A.view.lado(rec, m, tab) : `
        <div class="filecard">${icon('file')}<div><div class="fn">${esc(rec.fileName)}</div><div class="fm">Carregado a ${formatarData(rec.savedAt)} · ${esc(formatarPeriodo(rec.data.periodo))}</div></div></div>
        <div class="file-actions">
          <button class="btn btn-secondary btn-sm" data-act="upload">${icon('upload')} Substituir</button>
          <button class="btn btn-danger-ghost btn-sm" data-act="clear" title="Apaga só o ficheiro desta tab">${icon('trash')} Apagar</button>
        </div>`}
      ${brand && ordem(brand.id, tab.id).length ? `<button type="button" class="btn btn-ghost btn-sm repor" data-act="repor-ordem">${icon('grip')} Repor a ordem dos gráficos</button>` : ''}
      <details class="fold">
        <summary>${icon('chevron')} ${esc(imp.titulo)}</summary>
        <div class="fold-body">${quantosHtml(A, tab)}<p class="import-txt">${esc(imp.texto)}</p></div>
      </details>
    </div>
  </details>`;
}

// Faixa do Resumo: texto (um ou mais blocos) e cartões com os números-chave
function resumoHtml(r) {
  const blocos = r.blocos || [{ texto: r.texto, tom: r.tom }];
  return `<div class="resumo">
    <h3 class="sec-title">Resumo</h3>
    ${blocos.map(b => `<div class="rs-bloco ${b.tom || ''}">${b.titulo ? `<b class="rs-t">${b.titulo}</b>` : ''}<p>${b.texto}</p></div>`).join('')}
    ${r.factos?.length ? `<div class="rs-factos">${r.factos.map(f => `<div class="rs-f ${f.tom || ''}">${f.tip ? `<span class="rs-i">${info(f.rot, f.tip)}</span>` : ''}<b class="num">${f.valor}</b><span>${f.rot}</span></div>`).join('')}</div>` : ''}
  </div>`;
}

export function painel(brand, tab, erro) {
  const A = analiseDe(tab);
  const rec = vistaDe(A, store.get(brand.id, tab.id));
  const head = (chipsHtml = '') => `
    <div class="panel-head">
      <span class="tile" style="${tileVars(brand)}">${icon(tab.icon)}</span>
      <h2>${esc(tab.name)}</h2>
      <div class="chips">${chipsHtml}</div>
    </div>`;
  if (tab.off) return `<section class="panel">${head()}<div class="soon-panel"><div class="big">${icon(tab.icon)}</div><h3>Tab desativada</h3><p>${esc(tab.off)}</p></div></section>`;
  if (!ativa(brand, tab)) return `<section class="panel">${head()}${painelEmBreve(brand, tab)}</section>`;
  if (!rec) return `<section class="panel">${head()}${painelVazio(A, erro, tab)}</section>`;

  const m = meta(brand.id);
  const ch = A.view.chips(rec, tab);
  const chipsHtml = `
    ${rec.exemplo ? `<span class="chip" style="background:#ece7fb;color:#4b2a9c">${icon('sparkle')} Dados de exemplo</span>` : ''}
    <div class="barra-seg barra-info" role="group" aria-label="Dados desta tab">
      <span class="bs-it" tabindex="0" data-tip-title="Período em análise" data-tip="${esc(`De ${formatarPeriodo(rec.data.periodo).replace(' – ', ' a ')}. São as datas do filtro usado no Qualtrics ao exportar o Excel "${rec.fileName}", não a data em que o ficheiro foi carregado (${formatarData(rec.savedAt)}).`)}"><span class="bs-rot">Período</span> <b>${esc(formatarPeriodo(rec.data.periodo))}</b></span>
      <span class="bs-it" tabindex="0" data-tip-title="${ch.rotulo || 'Respostas'}" data-tip="${ch.rotulo === 'Menções' ? 'Total de vezes que as causas foram escolhidas, somando todos os Excels desta tab.' : ch.rotulo === 'Pessoas' ? 'Número de pessoas que responderam, no período em análise.' : 'Número de respostas no período em análise, segundo o Excel.'}"><span class="bs-rot">${ch.rotulo || 'Respostas'}</span> <b class="num">${fmt(ch.respostas)}</b></span>
    </div>
    <div class="barra-seg barra-acoes" role="group" aria-label="Ações">
      ${menuFicheiro(rec, A, m, tab, brand)}
      ${menuExportar()}
    </div>`;
  return `<section class="panel">
    ${head(chipsHtml)}
    ${avisoErro(erro, ' Os dados anteriores continuam.')}
    <div class="panel-body so-main">
      <div class="panel-main">
        ${resumoHtml(A.view.resumo(rec, m, tab))}
        ${A.view.html(rec, m, tab)}
      </div>
    </div>
  </section>`;
}
