// Aspeto novo (página de teste novo.html). Usa os mesmos dados e o mesmo código da versão atual:
// só acrescenta peças depois de cada página ser desenhada (contadores no menu, faixa de números com
// evolução, painel Tarefas, separadores rápidos por cima das tabelas, legendas com caixas e
// caixa do rato com valores alinhados). O aspeto vem de css/novo.css, ligado pela classe "novo" no body.
import { BRANDS } from './brands.js?v=20261216-150856';
import { icon } from './icons.js?v=20261216-150856';
import { logo } from './logos.js?v=20261216-150856';
import { esc, info } from './ui.js?v=20261216-150856';
import { formatarPeriodo, formatarData } from './excel.js?v=20261216-150856';
import { resumoNps, fmt, LIMITES } from './stats.js?v=20261216-150856';
import { GANCHOS } from './charts.js?v=20261216-150856';
import { store, meta } from './store.js?v=20261216-150856';
import { analiseDe, ativa, vistaDe } from './analises.js?v=20261216-150856';
import { tileVars } from './layout.js?v=20261216-150856';
import { FILTRO_RAPIDO, TABELAS } from './views/comum.js?v=20261216-150856';

const DIAS_ANTIGO = 30;
const $ = s => document.querySelector(s);
const escuro = () => document.documentElement.dataset.tema === 'escuro';

// ---------- Sem o ponto "·" como separador ----------
const tirarPonto = s => s.replace(/\s*·\s*/g, ', ');
function limparTexto(raiz) {
  if (!raiz || raiz.nodeType !== 1 && raiz.nodeType !== 3) return;
  if (raiz.nodeType === 3) { if (raiz.data.includes('·') && !raiz.parentElement?.closest('svg')) raiz.data = tirarPonto(raiz.data); return; }
  if (raiz.closest('svg')) return;
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data.includes('·') && !n.parentElement?.closest('svg')) n.data = tirarPonto(n.data);
  for (const el of [raiz, ...raiz.querySelectorAll('[data-tip],[title],[aria-label]')]) {
    for (const a of ['data-tip', 'title', 'aria-label']) { const v = el.getAttribute?.(a); if (v && v.includes('·')) el.setAttribute(a, tirarPonto(v)); }
  }
}
new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(limparTexto); })
  .observe(document.body, { childList: true, subtree: true });

// ---------- Estado de cada tab (para contadores, Tarefas e a lista da Overview) ----------
function estadoTab(b, t) {
  if (t.off || !ativa(b, t)) return null;
  const A = analiseDe(t);
  const fixos = A.view.multi && t.excels ? t.excels : null;
  const rec = store.get(b.id, t.id);
  if (!rec) return { k: 'vazia', falta: fixos || 1, n: 0, total: fixos || (A.view.multi ? null : 1) };
  const n = !A.view.multi || rec.data?.pivot ? 1 : rec.data?.ficheiros?.length || 1;
  const total = !A.view.multi || rec.data?.pivot ? 1 : fixos;
  const falta = total ? Math.max(0, total - n) : 0;
  const antigo = (Date.now() - new Date(rec.savedAt).getTime()) / 864e5 > DIAS_ANTIGO;
  let nps = null, m = meta(b.id);
  if (t.id === 'nps' && rec.data?.contagens) nps = resumoNps(vistaDe(A, rec).data.contagens).nps;
  const abaixo = nps != null && m != null && nps < m;
  const k = rec.exemplo ? 'exemplo' : falta ? 'incompleta' : abaixo ? 'abaixo' : 'ok';
  return { k, falta, n, total, rec, antigo, nps, abaixo };
}
const porTratar = e => e && (e.k === 'vazia' || e.k === 'incompleta');

// ---------- Menu: contadores pequenos onde há coisas por tratar ----------
function decorarMenu() {
  const sb = $('#sidebar');
  if (!sb) return;
  for (const b of BRANDS) {
    const est = b.tabs.map(t => [t, estadoTab(b, t)]);
    const pend = est.filter(([, e]) => porTratar(e)).length;
    const cnt = sb.querySelector(`.sb-toggle[data-toggle="${b.id}"]`)?.closest('.sb-row')?.querySelector('.count');
    if (cnt) {
      if (pend) {
        cnt.textContent = pend;
        cnt.classList.add('nv-pend');
        cnt.title = `${pend} ${pend === 1 ? 'tab por tratar' : 'tabs por tratar'}: sem dados ou com Excels em falta`;
      } else cnt.remove();
    }
    for (const [t, e] of est) {
      const a = sb.querySelector(`.sb-tab[href="#/${b.id}/${t.id}"]`);
      if (!a || !e) continue;
      a.querySelector('.dot')?.remove();
      if (porTratar(e)) a.insertAdjacentHTML('beforeend', `<span class="nv-cnt" title="${e.k === 'vazia' ? 'Sem dados' : 'Com Excels em falta'}: ${e.falta === 1 ? 'falta 1 Excel' : `faltam ${e.falta} Excels`}">${e.falta}</span>`);
    }
  }
}
// O menu também se redesenha ao abrir ou fechar uma marca
new MutationObserver(decorarMenu).observe($('#sidebar'), { childList: true });

// ---------- Faixa de números: mini linha dos últimos 12 meses ----------
function numeroDe(txt) {
  const m = txt.replace(/[\s\u00a0\u202f]/g, '').replace('−', '-').match(/-?\d+(,\d+)?/);
  return m ? parseFloat(m[0].replace(',', '.')) : null;
}
// Sem meses no Excel: linha ilustrativa à volta do valor atual (sempre a mesma para o mesmo valor)
function ilustrativa(v, semente) {
  let s = Math.abs(Math.round(v * 100)) + semente * 7919 + 13;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const amp = Math.max(Math.abs(v) * 0.06, 1.5);
  const out = [];
  let x = v - amp * (rnd() - 0.3);
  for (let i = 0; i < 11; i++) { out.push(x); x += (rnd() - 0.5) * amp; }
  out.push(v);
  return out;
}
function linhaSvg(vals, real) {
  if (!vals || vals.length < 2) return '';
  const min = Math.min(...vals), max = Math.max(...vals), amp = max - min || 1;
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * 100, 25 - ((v - min) / amp) * 21]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return `<span class="nv-spark${real ? '' : ' is-ilustr'}" aria-hidden="true"><svg viewBox="0 0 100 28" preserveAspectRatio="none"><path d="${d}" vector-effect="non-scaling-stroke"/></svg><i style="left:${lx}%;top:${(ly / 28) * 100}%"></i></span>`;
}
// Meses reais: NPS de cada mês a partir das respostas com data (Excel de respostas)
const CAMPO = { nps: 'nps', 'nps do grupo': 'nps', respostas: 'total', promotores: 'pctP', neutros: 'pctN', detratores: 'pctD', média: 'media', 'nota média': 'media' };
function mesesDe(recs) {
  const mm = {};
  for (const rec of recs) for (const [d, cs] of Object.entries(rec?.data?.dias || {})) { const k = d.slice(0, 7); mm[k] ||= Array(11).fill(0); cs.forEach((n, i) => { mm[k][i] += n; }); }
  const ks = Object.keys(mm).sort().slice(-12);
  return ks.length >= 2 ? ks.map(k => resumoNps(mm[k])) : null;
}
function faixaNumeros(raiz, meses) {
  raiz.querySelectorAll('.kpis').forEach(k => {
    k.classList.add('nv-kpis');
    k.querySelectorAll('.kpi').forEach((el, i) => {
      if (el.querySelector('.nv-spark, .nv-12m')) return;
      const rot = (el.querySelector('.kl')?.textContent || '').trim().toLowerCase();
      const v = numeroDe(el.querySelector('.kv')?.textContent || '');
      const campo = CAMPO[rot];
      const real = meses && campo ? meses.map(q => q[campo]) : null;
      const vals = real || (v == null ? null : ilustrativa(v, i + rot.length));
      if (!vals) return;
      el.insertAdjacentHTML('beforeend', `${linhaSvg(vals, !!real)}<span class="nv-12m"${real ? '' : ' title="Este Excel não traz o mês de cada resposta: a linha é ilustrativa. Com a exportação das respostas (Start Date e nota) passa a ser a evolução real."'}>12 meses${real ? '' : ' (ilustrativo)'}</span>`);
    });
  });
}

// ---------- Cartões: frase curta por baixo do título, legendas por baixo do gráfico ----------
function primeiraFrase(t) {
  const f = (t.match(/^[\s\S]*?[.!?](?=\s|$)/) || [t])[0].trim();
  return f.length <= 150 ? f : `${f.slice(0, f.lastIndexOf(' ', 140))}…`;
}
function arrumarCartoes(raiz) {
  raiz.querySelectorAll('.card').forEach(card => {
    const head = card.querySelector(':scope > .card-head');
    if (!head || card.querySelector(':scope > .nv-sub')) return;
    const tip = head.querySelector('h3 .info')?.dataset.tip;
    const nota = head.querySelector(':scope > .note');
    const txt = [tip ? primeiraFrase(tip) : '', nota?.textContent.trim() || ''].filter(Boolean).join(' ');
    nota?.remove();
    if (txt) head.insertAdjacentHTML('afterend', `<p class="nv-sub">${esc(txt)}</p>`);
    // Legendas de cores: por baixo do gráfico
    head.querySelectorAll('.legend').forEach(lg => {
      lg.style.margin = '';
      const graf = card.querySelector(':scope > .chart, :scope > .gauge-wrap, :scope > .chart-ficticio');
      const eixo = card.querySelector(':scope > .ov-eixo');
      (eixo || graf) ? (eixo || graf).after(lg) : card.append(lg);
      lg.classList.add('nv-leg-cores');
    });
  });
}

// ---------- Gráficos: caixa do rato clara, com valores à direita, e legenda com caixas ----------
const NUM = '[−+\\-]?\\d[\\d\\s\\u00a0\\u202f.,]*%?';
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
function emLinhas(h) {
  if (h.includes('ov-tt') || h.includes('nv-tt-in')) return h;
  let cab = '';
  const linhas = [];
  h.split(/<br\s*\/?>/i).forEach((p, i) => {
    let s = p.trim();
    const m = i === 0 && s.match(/^<b>([\s\S]*?)<\/b>\s*([\s\S]*)$/);
    if (m) { cab = m[1]; s = m[2].trim(); }
    s.split(/\s*·\s*/).forEach(x => x && linhas.push(x));
  });
  const linha = x => {
    const t = x.replace(/<[^>]+>/g, '').trim();
    let m = t.match(new RegExp(`^(.*?\\S)[\\s:]+(${NUM})$`));
    if (m && !/^\d/.test(m[1])) return `<div class="nv-tt-l"><span>${esc(capital(m[1]))}</span><b>${esc(m[2].trim())}</b></div>`;
    if (new RegExp(`^${NUM}$`).test(t)) return `<div class="nv-tt-l"><span>${t.endsWith('%') ? '% do total' : 'Valor'}</span><b>${esc(t)}</b></div>`;
    m = t.match(new RegExp(`^(${NUM})\\s+(\\D.*)$`));
    if (m) return `<div class="nv-tt-l"><span>${esc(capital(m[2]))}</span><b>${esc(m[1].trim())}</b></div>`;
    return `<div class="nv-tt-x">${x}</div>`;
  };
  return `<div class="nv-tt-in">${cab ? `<div class="nv-tt-t">${cab}</div>` : ''}${linhas.map(linha).join('')}</div>`;
}
const lista = s => (Array.isArray(s) ? s : s ? [s] : []);
const comNome = o => lista(o.series).filter(s => s && s.name && !['gauge', 'pie'].includes(s.type));
function semPonto(o, vistos = new WeakSet()) {
  if (!o || typeof o !== 'object' || vistos.has(o) || o.colorStops) return;
  vistos.add(o);
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'string' && v.includes('·')) o[k] = tirarPonto(v);
    else if (typeof v === 'function' && k === 'formatter') o[k] = (...a) => { const r = v(...a); return typeof r === 'string' ? tirarPonto(r) : r; };
    else if (v && typeof v === 'object') semPonto(v, vistos);
  }
}
GANCHOS.antes.push(o => {
  const tt = o.tooltip;
  if (tt && tt.show !== false) {
    Object.assign(tt, {
      backgroundColor: escuro() ? '#1b1d21' : '#fff', borderColor: escuro() ? '#33363c' : '#e4e4e4', borderWidth: 1, padding: [10, 12],
      textStyle: { color: escuro() ? '#ececec' : '#1a1a1a', fontSize: 13 }, className: 'nv-tt',
      extraCssText: 'border-radius:10px;box-shadow:0 10px 28px -14px rgba(16,24,40,.35);min-width:190px;',
    });
    const f = tt.formatter;
    if (typeof f === 'function') tt.formatter = (...a) => { const r = f(...a); return typeof r === 'string' ? emLinhas(r) : r; };
  }
  if (comNome(o).length >= 2 && !o.legend) o.legend = { show: false };
  else if (comNome(o).length >= 2 && o.legend) o.legend = { ...o.legend, show: false };
  semPonto(o);
  return o;
});
function corDe(s, g, i) {
  const c = s.itemStyle?.color || s.lineStyle?.color || s.color;
  if (typeof c === 'string') return c;
  // Cor em cada barra: usa-a se for a mesma em todas; senão, cinzento neutro
  const cs = (s.data || []).map(d => d?.itemStyle?.color).filter(Boolean).map(x => (x.colorStops ? x.colorStops[x.colorStops.length - 1].color : x));
  if (cs.length) return cs.every(x => x === cs[0]) ? cs[0] : '#5f5f5f';
  if (c?.colorStops) return c.colorStops[c.colorStops.length - 1].color;
  return g.getOption().color?.[i] || '#9a9a9a';
}
// Cor clara (ex.: cinzento do objetivo): o certo da caixa fica escuro para se ver
function claro(c) {
  const m = /^#([0-9a-f]{6})$/i.exec(c || '');
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
}
GANCHOS.depois.push((g, el, o) => {
  const ss = comNome(o);
  if (ss.length < 2 || !el.id) return;
  document.querySelector(`.nv-leg[data-para="${el.id}"]`)?.remove();
  const leg = document.createElement('div');
  leg.className = 'nv-leg';
  leg.dataset.para = el.id;
  leg.setAttribute('role', 'group');
  leg.setAttribute('aria-label', 'Mostrar ou esconder linhas do gráfico');
  leg.innerHTML = ss.map((s, i) => `<label><input type="checkbox" checked data-serie="${esc(s.name)}"><span class="nv-cx" style="--cx:${corDe(s, g, i)};--cx-on:${claro(corDe(s, g, i)) ? '#1a1a1a' : '#fff'}">${icon('tick')}</span>${esc(tirarPonto(s.name))}</label>`).join('');
  leg.addEventListener('change', e => { const n = e.target.dataset.serie; if (n) g.dispatchAction({ type: 'legendToggleSelect', name: n }); });
  const card = el.closest('.card');
  const depois = card?.querySelector(':scope > .ov-eixo') || el;
  depois.after(leg);
  if (el.dataset.modo) { leg.dataset.modo = el.dataset.modo; leg.hidden = el.hidden; }
});

// ---------- Tabelas: separadores rápidos com contagem e ordenação em filtro ----------
function separadoresTabela(brand) {
  const m = meta(brand.id);
  const FILTROS = [
    ['todos', 'Todos', () => true, ''],
    ['criticos', 'Críticos', c => !c.zero && !c.amostraPequena && (c.dif != null ? c.dif < 0 : c.nps != null && (m != null ? c.nps < m : c.nps < 0)), m != null ? `Abaixo do objetivo (${m}) ou da média, com ${LIMITES.amostraPequena} ou mais menções` : `Abaixo da média ou com NPS negativo, com ${LIMITES.amostraPequena} ou mais menções`],
    ['poucas', 'Poucas menções', c => !c.zero && c.amostraPequena, `Menos de ${LIMITES.amostraPequena} menções: os números servem só como indicação`],
    ['zero', 'Sem menções', c => c.zero, 'Opções que ninguém escolheu'],
  ];
  for (const [id, { itens, pintar }] of TABELAS) {
    const tbl = document.getElementById(`tbl-${id}`);
    const wrap = tbl?.closest('.tbl-wrap');
    if (!wrap || wrap.previousElementSibling?.classList.contains('nv-qtabs')) continue;
    const contas = FILTROS.map(([k, rot, f, tip]) => ({ k, rot, f, tip, n: itens.filter(f).length }));
    const vis = contas.filter(c => c.k === 'todos' || c.n);
    if (vis.length > 1) {
      const bar = document.createElement('div');
      bar.className = 'nv-qtabs';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Filtros rápidos da tabela');
      bar.innerHTML = vis.map(c => `<button type="button" data-k="${c.k}" aria-pressed="${c.k === 'todos'}"${c.tip ? ` title="${esc(c.tip)}"` : ''}>${esc(c.rot)}<span class="nv-qn num">${fmt(c.n)}</span></button>`).join('');
      bar.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        bar.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        const c = contas.find(x => x.k === b.dataset.k);
        if (c.k === 'todos') FILTRO_RAPIDO.delete(id); else FILTRO_RAPIDO.set(id, c.f);
        pintar();
      });
      if (wrap.dataset.modo) { bar.dataset.modo = wrap.dataset.modo; bar.hidden = wrap.hidden; }
      wrap.before(bar);
    }
    ordenarComoFiltro(tbl);
  }
}
function ordenarComoFiltro(tbl) {
  const card = tbl.closest('.card');
  const tools = card?.querySelector('.tbl-tools');
  const bts = [...tbl.querySelectorAll('th [data-sort]')];
  if (!tools || bts.length < 2 || tools.querySelector('.nv-ordem')) return;
  const nome = b => b.textContent.trim();
  const atual = () => tbl.querySelector('th[aria-sort] [data-sort]')?.dataset.sort;
  const caixa = document.createElement('label');
  caixa.className = 'nv-ordem';
  const procura = tools.querySelector('.search');
  if (procura?.dataset.modo) { caixa.dataset.modo = procura.dataset.modo; caixa.hidden = procura.hidden; }
  caixa.innerHTML = `${icon('sort')}<span class="nv-ordem-rot">Ordenar</span><select aria-label="Ordenar a tabela">${bts.map(b => `<option value="${esc(b.dataset.sort)}"${b.dataset.sort === atual() ? ' selected' : ''}>${esc(nome(b))}</option>`).join('')}</select>
    <button type="button" class="nv-dir" aria-label="Trocar a ordem (crescente ou decrescente)" title="Trocar a ordem">${icon('arrowDown')}</button>`;
  const sel = caixa.querySelector('select'), dir = caixa.querySelector('.nv-dir');
  const sinc = () => { sel.value = atual() || sel.value; dir.classList.toggle('is-asc', tbl.querySelector('th[aria-sort]')?.getAttribute('aria-sort') === 'ascending'); };
  sel.addEventListener('change', () => { tbl.querySelector(`th [data-sort="${CSS.escape(sel.value)}"]`)?.click(); sinc(); });
  dir.addEventListener('click', () => { tbl.querySelector(`th [data-sort="${CSS.escape(sel.value)}"]`)?.click(); sinc(); });
  tbl.querySelector('thead').addEventListener('click', () => setTimeout(sinc));
  if (procura) procura.after(caixa); else tools.prepend(caixa);
  sinc();
}

// ---------- Overview: faixa de números do grupo, Tarefas e lista de todas as tabs ----------
let filtroLista = 'todas', ordemLista = 'marca', procuraLista = '';
const ESTADOS = {
  ok: ['good', 'tick', 'Com dados'],
  abaixo: ['bad', 'arrowDown', 'Abaixo do objetivo'],
  incompleta: ['mid', 'alert', 'Excels em falta'],
  vazia: ['', 'upload', 'Por carregar'],
  exemplo: ['example', 'sparkle', 'Dados de exemplo'],
};
const ORDEM_ESTADO = ['abaixo', 'incompleta', 'vazia', 'exemplo', 'ok'];
const FILTROS_LISTA = [
  ['todas', 'Todas', () => true],
  ['tratar', 'Por tratar', e => porTratar(e)],
  ['abaixo', 'Abaixo do objetivo', e => e.abaixo],
  ['dados', 'Com dados', e => !!e.rec],
  ['exemplo', 'Dados de exemplo', e => e.k === 'exemplo'],
  ['antigos', `Mais de ${DIAS_ANTIGO} dias`, e => e.antigo],
];
function linhasLista() {
  const out = [];
  BRANDS.forEach((b, ib) => b.tabs.forEach((t, it) => { const e = estadoTab(b, t); if (e) out.push({ b, t, e, ib, it }); }));
  return out;
}

function faixaGrupo() {
  const recs = BRANDS.map(b => { const t = b.tabs[0]; const rec = ativa(b, t) ? store.get(b.id, 'nps') : null; return rec ? vistaDe(analiseDe(t), rec) : null; }).filter(Boolean);
  const soma = Array(11).fill(0);
  recs.forEach(r => r.data.contagens.forEach((n, i) => { soma[i] += n; }));
  const r = recs.length ? resumoNps(soma) : null;
  const k = (rot, val, det, tip) => `<div class="kpi"><span class="kl">${rot} ${info(rot, tip)}</span><span class="kv num">${val}</span><span class="kd">${det}</span></div>`;
  const d = v => (r ? v() : '–');
  return `<div class="kpis nv-kpis nv-kpis-grupo" style="grid-template-columns:repeat(5,minmax(0,1fr))">
    ${k('NPS do grupo', d(() => fmt(r.nps)), `${recs.length}/${BRANDS.length} marcas com dados`, 'NPS calculado juntando as respostas de todas as marcas com Excel de NPS: cada resposta conta uma vez, por isso as marcas com mais respostas pesam mais.')}
    ${k('Respostas', d(() => fmt(r.total)), 'notas de 0 a 10', 'Soma das respostas da tab NPS de cada marca, no período de cada Excel.')}
    ${k('Promotores', d(() => `${fmt(r.pctP, 1)}%`), 'deram 9 ou 10', 'Percentagem de respostas com nota 9 ou 10, juntando todas as marcas.')}
    ${k('Detratores', d(() => `${fmt(r.pctD, 1)}%`), 'deram 0 a 6', 'Percentagem de respostas com nota de 0 a 6, juntando todas as marcas.')}
    ${k('Nota média', d(() => fmt(r.media, 1)), 'de 0 a 10', 'Média de todas as notas de 0 a 10, juntando todas as marcas.')}
  </div>`;
}

function tarefas() {
  const ls = linhasLista();
  const semObj = BRANDS.filter(b => meta(b.id) == null).length;
  const conta = f => ls.filter(l => f(l.e)).length;
  const itens = [
    { ico: 'upload', t: 'Carregar Excels', d: 'Tabs sem dados ou com Excels em falta', n: conta(porTratar), f: 'tratar' },
    { ico: 'arrowDown', t: 'Rever NPS abaixo do objetivo', d: 'Marcas cujo NPS ficou abaixo do objetivo', n: conta(e => e.abaixo), f: 'abaixo' },
    { ico: 'sparkle', t: 'Trocar dados de exemplo', d: 'Tabs que ainda mostram dados de exemplo', n: conta(e => e.k === 'exemplo'), f: 'exemplo' },
    { ico: 'calendar', t: 'Atualizar dados antigos', d: `Excels carregados há mais de ${DIAS_ANTIGO} dias`, n: conta(e => e.antigo), f: 'antigos' },
    { ico: 'target', t: 'Definir objetivos', d: 'Marcas sem objetivo de NPS', n: semObj, act: 'metas' },
  ].filter(x => x.n);
  return `<section class="card nv-tarefas" aria-labelledby="h-tarefas">
    <div class="card-head"><h3 id="h-tarefas">Tarefas</h3></div>
    <p class="nv-sub">O que está à espera de ação. Clica para ver a lista.</p>
    ${itens.length ? `<ul class="nv-tf-lista">${itens.map(x => `<li><button type="button" class="nv-tf" ${x.act ? `data-act="${x.act}"` : `data-nv-filtro="${x.f}"`}>
      <span class="nv-tf-ico">${icon(x.ico)}</span><span class="nv-tf-txt"><b>${esc(x.t)}</b><span>${esc(x.d)}</span></span><span class="nv-tf-n num">${fmt(x.n)}</span></button></li>`).join('')}</ul>`
    : `<div class="nv-tf-vazio">${icon('tick')} Nada por tratar.</div>`}
  </section>`;
}

function listaHtml() {
  return `<section class="card nv-lista" id="nv-lista" aria-labelledby="h-lista">
    <div class="card-head"><h3 id="h-lista">Todas as tabs</h3>
      <div class="tbl-tools" style="margin-left:auto">
        <label class="search">${icon('search')}<span class="sr-only">Procurar tab</span><input id="nv-q" type="search" placeholder="Procurar tab ou marca" value="${esc(procuraLista)}"></label>
        <label class="nv-ordem">${icon('sort')}<span class="nv-ordem-rot">Ordenar</span><select id="nv-ordem" aria-label="Ordenar a lista">
          <option value="marca">Marca</option><option value="estado">Estado</option><option value="recente">Mais recentes</option></select></label>
      </div>
    </div>
    <p class="nv-sub">Estado de cada tab, de todas as marcas.</p>
    <div class="nv-qtabs" id="nv-qtabs" role="group" aria-label="Filtros rápidos da lista"></div>
    <div class="tbl-wrap"><table class="tbl nv-tbl-lista"><thead><tr>
      <th scope="col">Marca</th><th scope="col">Tab</th><th scope="col">Estado</th><th scope="col" class="r">Excels</th><th scope="col">Período</th><th scope="col">Carregado</th>
    </tr></thead><tbody id="nv-tbody"></tbody></table></div>
  </section>`;
}

function pintarLista() {
  const tb = $('#nv-tbody');
  if (!tb) return;
  const ls = linhasLista();
  const qt = $('#nv-qtabs');
  const vis = FILTROS_LISTA.map(([k, rot, f]) => ({ k, rot, f, n: ls.filter(l => f(l.e)).length })).filter(c => c.k === 'todas' || c.n || c.k === filtroLista);
  qt.innerHTML = vis.map(c => `<button type="button" data-k="${c.k}" aria-pressed="${c.k === filtroLista}">${esc(c.rot)}<span class="nv-qn num">${fmt(c.n)}</span></button>`).join('');
  const f = FILTROS_LISTA.find(x => x[0] === filtroLista)[2];
  const q = procuraLista.toLowerCase();
  const rows = ls.filter(l => f(l.e) && (`${l.b.name} ${l.t.name}`.toLowerCase().includes(q)))
    .sort((a, b) => ordemLista === 'estado' ? ORDEM_ESTADO.indexOf(a.e.k) - ORDEM_ESTADO.indexOf(b.e.k) || a.ib - b.ib || a.it - b.it
      : ordemLista === 'recente' ? (b.e.rec?.savedAt || '').localeCompare(a.e.rec?.savedAt || '') || a.ib - b.ib || a.it - b.it
      : a.ib - b.ib || a.it - b.it);
  tb.innerHTML = rows.map(({ b, t, e }) => {
    const [tom, ico, rot] = ESTADOS[e.k];
    const exc = e.total ? `${e.n}/${e.total}` : String(e.n);
    return `<tr data-href="#/${b.id}/${t.id}">
      <td><span class="nv-marca" style="${tileVars(b)}"><span class="tile mark">${logo(b.icon)}</span>${esc(b.name)}</span></td>
      <td><a class="name" href="#/${b.id}/${t.id}">${esc(t.name)}</a></td>
      <td><span class="nv-tag ${tom}">${icon(ico)}${esc(rot)}</span>${e.antigo ? ` <span class="nv-tag" title="Carregado há mais de ${DIAS_ANTIGO} dias">${icon('calendar')}Antigo</span>` : ''}</td>
      <td class="r num${e.falta ? ' nv-falta' : ''}">${exc}</td>
      <td class="muted">${e.rec ? esc(formatarPeriodo(e.rec.data.periodo)) : '–'}</td>
      <td class="muted">${e.rec ? esc(formatarData(e.rec.savedAt)) : '–'}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="6" class="muted">Nenhuma tab neste filtro.</td></tr>';
}

function montarOverviewNova() {
  const c = $('#content');
  const hero = c.querySelector('.ov-hero2'), bar = c.querySelector('.ov-bar'), grid = c.querySelector('.ov-grid'), graf = c.querySelector('#ch-ov')?.closest('.card');
  if (!hero || !graf) return;
  hero.insertAdjacentHTML('afterend', `${faixaGrupo()}<div class="nv-duo"></div>`);
  const duo = c.querySelector('.nv-duo');
  duo.append(graf);
  duo.insertAdjacentHTML('beforeend', tarefas());
  duo.after(bar, grid);
  grid.insertAdjacentHTML('afterend', listaHtml());
  $('#nv-ordem').value = ordemLista;
  pintarLista();
  $('#nv-qtabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { filtroLista = b.dataset.k; pintarLista(); } });
  $('#nv-ordem').addEventListener('change', e => { ordemLista = e.target.value; pintarLista(); });
  $('#nv-q').addEventListener('input', e => { procuraLista = e.target.value.trim(); pintarLista(); });
  $('#nv-tbody').addEventListener('click', e => { const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a')) location.hash = tr.dataset.href; });
  c.querySelector('.nv-tarefas').addEventListener('click', e => {
    const b = e.target.closest('[data-nv-filtro]');
    if (!b) return;
    filtroLista = b.dataset.nvFiltro;
    pintarLista();
    $('#nv-lista').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
}

// ---------- Ligações ----------
document.addEventListener('stater:html', e => {
  FILTRO_RAPIDO.clear();
  TABELAS.clear();
  if (!e.detail.brand) montarOverviewNova();
});
document.addEventListener('stater:render', e => {
  const r = e.detail;
  const c = $('#content');
  document.title = tirarPonto(document.title).replace(/, (?=Stater$)/, ' | ');
  const ver = $('#nv-ver-atual');
  if (ver) ver.href = `index.html${location.hash}`;
  decorarMenu();
  arrumarCartoes(c);
  if (!r.brand) {
    const recs = BRANDS.map(b => store.get(b.id, 'nps')).filter(Boolean);
    faixaNumeros(c, mesesDe(recs));
  } else {
    const A = analiseDe(r.tab);
    const rec = A && ativa(r.brand, r.tab) ? vistaDe(A, store.get(r.brand.id, r.tab.id)) : null;
    const M = rec?.data?.mensal;
    faixaNumeros(c, M ? M.meses.slice(-12).map(x => resumoNps(x.c)) : null);
    separadoresTabela(r.brand);
  }
  limparTexto(document.body);
});
