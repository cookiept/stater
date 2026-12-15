// Página Definições: aparência (modo neve), exportação e dados guardados neste browser.
import { pref, guardarPref } from './store.js?v=20261215-1105';
import { icon } from './icons.js?v=20261215-1105';
import { toast, confirmar } from './ui.js?v=20261215-1105';
import { ligarNeve } from './neve.js?v=20261215-1105';
import { BRANDS } from './brands.js?v=20261215-1105';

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

export function definicoes() {
  return `
    <header class="def-head"><span class="def-ico">${icon('gear')}</span><div><h1>Definições</h1><p>Ficam guardadas só neste browser.</p></div></header>
    <section class="card def-card">
      <h2>${icon('snow')} Aparência</h2>
      ${interruptor('neve', 'Modo neve', 'Neve a cair por cima da plataforma. Passa o rato para a empurrar.')}
      ${opcoes('neveQtd', 'Quantidade de neve', 'Quantos flocos caem ao mesmo tempo.', [['pouca', 'Pouca'], ['media', 'Média'], ['muita', 'Muita']])}
      ${interruptor('neveAcumula', 'Neve acumula nos cartões', 'A neve vai ficando em cima dos cartões grandes, até um limite.')}
      ${interruptor('menosAnimacao', 'Reduzir animações', 'Desliga a neve e outros movimentos. Útil em computadores mais lentos.')}
    </section>
    <section class="card def-card">
      <h2>${icon('slides')} PowerPoint</h2>
      ${interruptor('pptCapa', 'Capa', 'Primeiro slide com o título da tab e o período.')}
      ${interruptor('pptFim', 'Slide final', 'Último slide com o logótipo e "Relatório gerado no Stater".')}
    </section>
    <section class="card def-card">
      <h2>${icon('files')} Dados neste browser</h2>
      <div class="def-linha"><span class="def-txt"><b>Guardado</b><span>${tabsComDados()} tabs com dados · ${tamanho()}. Os dados não saem deste computador.</span></span></div>
      <div class="def-linha">
        <span class="def-txt"><b>Cópia de segurança</b><span>Guarda tudo num ficheiro para passar para outro computador ou browser.</span></span>
        <div class="def-btns"><button type="button" class="btn btn-secondary btn-sm" data-def="exportar">${icon('download')} Guardar cópia</button><button type="button" class="btn btn-secondary btn-sm" data-def="importar">${icon('upload')} Restaurar cópia</button></div>
      </div>
      <div class="def-linha">
        <span class="def-txt"><b>Apagar tudo</b><span>Apaga os Excels de todas as tabs, os objetivos e as definições deste browser.</span></span>
        <button type="button" class="btn btn-danger btn-sm" data-def="apagar">${icon('trash')} Apagar tudo</button>
      </div>
      <input type="file" id="def-ficheiro" accept=".json,application/json" hidden>
    </section>`;
}

// Apagar tudo só avança depois de escrever APAGAR (em maiúsculas)
function confirmarEscrito() {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.innerHTML = `<h3>Apagar tudo?</h3>
      <p>Saem os Excels de todas as tabs, os objetivos e as definições deste browser. Não dá para desfazer.</p>
      <label class="def-conf">Para confirmar, escreve <b>APAGAR</b> em maiúsculas:<input type="text" autocomplete="off" spellcheck="false" aria-label="Escreve APAGAR para confirmar"></label>
      <div class="row"><button class="btn btn-secondary" value="no">Cancelar</button><button class="btn btn-danger" value="yes" disabled>Apagar tudo</button></div>`;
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

export function ligarDefinicoes(redesenhar) {
  const raiz = document.getElementById('content');
  raiz.querySelectorAll('[data-pref]').forEach(i => i.addEventListener('change', () => {
    guardarPref(i.dataset.pref, i.checked);
    ligarNeve();
    toast('Definição guardada.', 'ok');
  }));
  raiz.querySelectorAll('[data-pref-v]').forEach(b => b.addEventListener('click', () => {
    guardarPref(b.dataset.prefV, b.value);
    raiz.querySelectorAll(`[data-pref-v="${b.dataset.prefV}"]`).forEach(x => x.setAttribute('aria-checked', String(x === b)));
    toast('Definição guardada.', 'ok');
  }));
  raiz.querySelector('[data-def="exportar"]').addEventListener('click', () => {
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
  raiz.querySelector('[data-def="importar"]').addEventListener('click', () => ficheiro.click());
  ficheiro.addEventListener('change', async () => {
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
  raiz.querySelector('[data-def="apagar"]').addEventListener('click', async () => {
    if (!await confirmarEscrito()) return;
    chaves().forEach(k => localStorage.removeItem(k));
    ligarNeve();
    toast('Dados apagados.');
    redesenhar();
  });
}
