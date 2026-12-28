// Definições numa janela por cima da página: aparência, neve e dados guardados neste browser.
import { pref, guardarPref, aplicarAparencia } from './store.js?v=20261228-113037';
import { icon } from './icons.js?v=20261228-113037';
import { toast, confirmar } from './ui.js?v=20261228-113037';
import { ligarNeve } from './neve.js?v=20261228-113037';
import { BRANDS } from './brands.js?v=20261228-113037';

const interruptor = (k, titulo, texto) => `
  <label class="def-linha">
    <span class="def-txt"><b>${titulo}</b><span>${texto}</span></span>
    <input type="checkbox" class="sw" data-pref="${k}" ${pref(k) ? 'checked' : ''}>
  </label>`;

const opcoes = (k, titulo, texto, ops) => `
  <div class="def-linha">
    <span class="def-txt"><b>${titulo}</b><span>${texto}</span></span>
    <div class="def-seg" role="radiogroup" aria-label="${titulo}">${ops.map(([v, r]) => `<button type="button" role="radio" data-pref-v="${k}" value="${v}" aria-checked="${pref(k) === v}">${r}</button>`).join('')}</div>
  </div>`;

// Chaves do Stater neste browser (dados das tabs, objetivos, ordem, definições)
const chaves = () => Object.keys(localStorage).filter(k => k.startsWith('stater:v1:'));
const tabsComDados = () => BRANDS.reduce((n, b) => n + b.tabs.filter(t => localStorage.getItem(`stater:v1:${b.id}:${t.id}`)).length, 0);
const tamanho = () => {
  const bytes = chaves().reduce((a, k) => a + (k.length + (localStorage.getItem(k) || '').length) * 2, 0);
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;
};

// Secções da janela de Definições (menu à esquerda, conteúdo à direita), no estilo do Notion/Figma
const SECCOES = [
  { id: 'aparencia', nome: 'Aparência', ico: 'palette' },
  { id: 'neve', nome: 'Neve', ico: 'snow' },
  { id: 'dados', nome: 'Dados', ico: 'database' },
  { id: 'apagar', nome: 'Apagar tudo', ico: 'trash', perigo: true },
];

function conteudo(id) {
  if (id === 'aparencia') return `
      <p class="def-intro">Como o Stater fica neste browser.</p>
      ${opcoes('tema', 'Tema', 'Claro ou escuro.', [['claro', `${icon('sol')} Claro`], ['escuro', `${icon('lua')} Escuro`]])}
      ${interruptor('compacto', 'Modo compacto', 'Menos espaço entre cartões e linhas de tabela mais baixas, para ver mais de uma vez.')}
      ${interruptor('menosAnimacao', 'Reduzir animações', 'Desliga a neve e outros movimentos. Útil em computadores mais lentos.')}`;
  if (id === 'neve') return `
      <p class="def-intro">Neve a cair por cima da plataforma.</p>
      ${interruptor('neve', 'Modo neve', 'Liga ou desliga a neve. Arrasta a neve do fundo do ecrã para fazer uma bola e põe outra em cima para fazer um boneco de neve.')}
      ${interruptor('neveAcumula', 'Neve acumula no fundo do ecrã', 'A camada de neve no fundo da página. É com ela que se fazem as bolas.')}`;
  if (id === 'dados') return `
      <p class="def-intro">Os Excels, objetivos e definições ficam guardados só neste browser.</p>
      <div class="def-linha"><span class="def-txt"><b>Guardado</b><span>${tabsComDados()} tabs com dados · ${tamanho()}.</span></span></div>
      <div class="def-linha">
        <span class="def-txt"><b>Cópia de segurança</b><span>Guarda tudo num ficheiro para passar para outro computador ou browser.</span></span>
        <div class="def-btns"><button type="button" class="btn btn-secondary btn-sm" data-def="importar">${icon('upload')} Restaurar cópia</button><button type="button" class="btn btn-primary btn-sm" data-def="exportar">${icon('download')} Guardar cópia</button></div>
      </div>
      <input type="file" id="def-ficheiro" accept=".json,application/json" hidden>`;
  return `
      <p class="def-intro">Apaga os Excels de todas as tabs, os objetivos e as definições deste browser.</p>
      <div class="def-perigo">
        <span class="def-txt"><b>Apagar todos os dados</b><span>Esta ação é permanente. Guarda uma cópia antes, em Dados.</span></span>
        <button type="button" class="btn btn-danger btn-sm" data-def="apagar">${icon('trash')} Apagar tudo</button>
      </div>`;
}

// Abre a janela de Definições por cima da página atual
export function abrirDefinicoes(redesenhar, inicial = 'aparencia') {
  document.querySelector('dialog.dlg-def')?.close();
  const d = document.createElement('dialog');
  d.className = 'dlg-def';
  d.setAttribute('aria-label', 'Definições');
  let atual = inicial;
  const pintar = () => {
    const s = SECCOES.find(x => x.id === atual);
    d.innerHTML = `
      <nav class="def-nav" aria-label="Secções das definições">
        <span class="def-nav-tit">Definições</span>
        ${SECCOES.map(x => `<button type="button" class="def-nav-it${x.perigo ? ' perigo' : ''}${x.id === atual ? ' is-on' : ''}" data-sec="${x.id}" ${x.id === atual ? 'aria-current="page"' : ''}>${icon(x.ico)}<span>${x.nome}</span></button>`).join('')}
      </nav>
      <div class="def-corpo">
        <div class="def-topo"><h2>${s.nome}</h2><button type="button" class="def-fechar" aria-label="Fechar" data-fechar>${icon('x')}</button></div>
        ${conteudo(atual)}
      </div>`;
    d.querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => { atual = b.dataset.sec; pintar(); d.querySelector(`[data-sec="${atual}"]`)?.focus(); }));
    d.querySelector('[data-fechar]').addEventListener('click', () => d.close());
    ligar(d, () => { redesenhar(); pintar(); });
  };
  pintar();
  d.addEventListener('click', e => { if (e.target === d) d.close(); }); // clicar fora fecha
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  d.showModal();
}

// Apagar tudo só avança depois de escrever APAGAR (em maiúsculas)
function confirmarEscrito() {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.className = 'dlg-perigo';
    d.innerHTML = `<h3>Apagar todos os dados</h3>
      <div class="aviso-perigo">${icon('alert')}<span>Esta ação é permanente e não pode ser desfeita.</span></div>
      <label class="def-conf"><span>Para confirmar, escreve <b>APAGAR</b> abaixo</span><input type="text" autocomplete="off" spellcheck="false" aria-label="Escreve APAGAR para confirmar"></label>
      <div class="row"><button class="btn btn-secondary" value="no">Cancelar</button><button class="btn btn-danger" value="yes" disabled>Apagar todos os dados</button></div>`;
    document.body.appendChild(d);
    const campo = d.querySelector('input'), ok = d.querySelector('[value="yes"]');
    campo.addEventListener('input', () => { ok.disabled = campo.value.trim() !== 'APAGAR'; });
    campo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!ok.disabled) d.close('yes'); } });
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) d.close(b.value); });
    d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); d.remove(); });
    d.showModal();
    campo.focus();
  });
}

// Troca de tema com animação: a nova cor abre-se num círculo a partir do botão clicado
function mudarTema(e, b, redesenhar) {
  const trocar = () => { aplicarAparencia(); redesenhar(); }; // os gráficos da página mudam de cores
  const calmo = pref('menosAnimacao') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calmo || !document.startViewTransition) {
    document.documentElement.classList.add('tema-a-mudar');
    trocar();
    setTimeout(() => document.documentElement.classList.remove('tema-a-mudar'), 450);
    return;
  }
  const r = b.getBoundingClientRect();
  const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const vt = document.startViewTransition(trocar);
  vt.ready.then(() => document.documentElement.animate(
    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
    { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }));
}

function ligar(raiz, redesenhar) {
  raiz.querySelectorAll('[data-pref]').forEach(i => i.addEventListener('change', () => {
    guardarPref(i.dataset.pref, i.checked);
    aplicarAparencia();
    ligarNeve();
  }));
  raiz.querySelectorAll('[data-pref-v]').forEach(b => b.addEventListener('click', e => {
    if (b.getAttribute('aria-checked') === 'true') return;
    guardarPref(b.dataset.prefV, b.value);
    raiz.querySelectorAll(`[data-pref-v="${b.dataset.prefV}"]`).forEach(x => x.setAttribute('aria-checked', String(x === b)));
    if (b.dataset.prefV === 'tema') { mudarTema(e, b, redesenhar); return; }
    aplicarAparencia();
  }));
  raiz.querySelector('[data-def="exportar"]')?.addEventListener('click', () => {
    const tudo = Object.fromEntries(chaves().map(k => [k, localStorage.getItem(k)]));
    const blob = new Blob([JSON.stringify({ stater: 1, data: new Date().toISOString(), chaves: tudo })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Stater copia ${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Cópia guardada.', 'ok');
  });
  const ficheiro = raiz.querySelector('#def-ficheiro');
  raiz.querySelector('[data-def="importar"]')?.addEventListener('click', () => ficheiro.click());
  ficheiro?.addEventListener('change', async () => {
    const f = ficheiro.files[0];
    ficheiro.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.stater !== 1 || !j.chaves) throw new Error();
      if (!await confirmar('Restaurar esta cópia?', 'Os dados atuais deste browser são substituídos pelos da cópia.', 'Restaurar')) return;
      chaves().forEach(k => localStorage.removeItem(k));
      for (const [k, v] of Object.entries(j.chaves)) if (k.startsWith('stater:v1:')) localStorage.setItem(k, v);
      ligarNeve();
      toast('Cópia restaurada.', 'ok');
      redesenhar();
    } catch {
      toast('Este ficheiro não é uma cópia do Stater.', 'erro');
    }
  });
  raiz.querySelector('[data-def="apagar"]')?.addEventListener('click', async () => {
    if (!await confirmarEscrito()) return;
    chaves().forEach(k => localStorage.removeItem(k));
    ligarNeve();
    toast('Dados apagados.');
    redesenhar();
  });
}
