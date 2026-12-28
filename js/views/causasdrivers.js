// Tipo "Causa Raiz por driver": um Relate de Group NPS com a causa raiz de cada driver (ex.: RC_Marcação,
// RC_Check-in…), um Excel por driver, carregados de uma vez. Mostra "Todos" (as causas de todos os drivers
// juntas, cada uma com o seu driver) ou um driver de cada vez. O resto da página é a vista "Causa Raiz" (causas.js).
import { esc } from '../ui.js?v=20261228-112003';
import { icon } from '../icons.js?v=20261228-112003';
import { formatarPeriodo } from '../excel.js?v=20261228-112003';
import * as C from './causas.js?v=20261228-112003';

const TODOS = '*', JUNTO = '*junto'; // todos separados por driver, ou todas as causas numa só lista
export const multi = true;

const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
// Nomes curtos das variáveis do Stats iQ (ex.: "CR2 Store_ZRef Esplanada") passam ao nome do driver
const APELIDOS = {
  'chegada e': 'Chegada e estacionamento', 'inst sanitarias': 'Instalações sanitárias',
  'prod. alimentação e bebidas': 'Alimentação e bebidas', 'prod. produtos não alimentares': 'Produtos não alimentares',
  'espinf zinfantil': 'Zona de diversão infantil', 'zref esplanada': 'Esplanada', 'zref interior': 'Zona interior/Balcão Express',
  'máquinas de vending': 'Máquinas de vending', 'serviço pega e leva': 'Serviço Pega e Leva',
};
const nomeDriver = (novo, fileName) => {
  const n = (novo.titulo || '').replace(/(\.\.\.|…)$/, '').replace(/^(RC|CR)2?[_\s-]*/i, '').replace(/^(Store|LA|Cabine\w*)[_\s-]+/i, '').trim();
  return APELIDOS[n.toLowerCase()] || maiuscula(n) || fileName.replace(/\.[^.]+$/, '');
};

// Junta um Excel novo aos que já existem; o mesmo driver é substituído
export function juntar(rec, novo, fileName) {
  const ficheiros = [...(rec?.data.ficheiros || [])];
  const f = { ...novo, driver: nomeDriver(novo, fileName), fileName };
  const i = ficheiros.findIndex(x => x.driver === f.driver);
  if (i >= 0) ficheiros[i] = f; else ficheiros.push(f);
  return { ficheiros, sel: ficheiros.length > 1 ? TODOS : f.driver, periodo: ficheiros[0].periodo, filtros: ficheiros[0].filtros };
}

// Dados antigos (um só Excel, antes desta vista) passam a ser a lista com um ficheiro
const ficheirosDe = rec => rec.data.ficheiros || [{ ...rec.data, driver: nomeDriver(rec.data, rec.fileName), fileName: rec.fileName }];

const pessoas = a => a.d + a.n + a.p;
// A amostra é a de quem respondeu ao NPS: igual em todos os Excels com os mesmos filtros; fica a maior
const maiorAmostra = fs => fs.map(f => f.amostraGrupo).filter(Boolean).sort((a, b) => pessoas(b) - pessoas(a))[0] || null;
const causasDe = f => [...f.causas, ...(f.semRespostas || []).map(n => ({ nome: n, d: 0, n: 0, p: 0, total: 0 }))];

// "Todos" os touchpoints: as causas de todos os inquéritos, separadas por touchpoint ou numa só lista.
// São pessoas diferentes em cada inquérito, por isso as amostras somam-se.
function prepararTouchpoints(rec) {
  const junto = rec.data.sel === JUNTO;
  const tps = rec.data.touchpoints.map(t => ({ nome: t.nome, fs: ficheirosDe(t.rec) }));
  const nomes = tps.map(t => t.nome), fs = tps.flatMap(t => t.fs.map(f => ({ ...f, rotulo: t.fs.length > 1 ? `${t.nome} · ${f.driver}` : t.nome })));
  const amostras = tps.map(t => maiorAmostra(t.fs)).filter(Boolean);
  const ps = fs.map(f => f.periodo), iguais = new Set(ps.map(formatarPeriodo)).size === 1;
  const periodo = iguais ? ps[0] : ps.every(x => x?.inicio && x?.fim) ? { inicio: ps.map(x => x.inicio).sort((a, b) => new Date(a) - new Date(b))[0], fim: ps.map(x => x.fim).sort((a, b) => new Date(b) - new Date(a))[0] } : null;
  return { ...rec, fileName: `${fs.length} Excels`, data: {
    causas: tps.flatMap(t => t.fs.flatMap(f => causasDe(f).map(c => {
      const causa = t.fs.length > 1 ? `${c.nome} · ${f.driver}` : c.nome; // a mesma causa pode existir em vários drivers
      return { ...c, nome: `${causa} · ${t.nome}`, causa, driver: t.nome, junto, so: c.nome, origem: t.fs.length > 1 ? f.driver : '' };
    }))),
    semRespostas: [], junto, termo: 'touchpoint', drivers: nomes, todosDrivers: nomes, periodosDiferentes: !iguais, faltam: rec.data.faltam,
    amostraGrupo: amostras.length === tps.length ? amostras.reduce((a, b) => ({ d: a.d + b.d, n: a.n + b.n, p: a.p + b.p })) : null,
    multi: true, periodo, pergunta: fs[0].pergunta, touchpoints: rec.data.touchpoints,
    filtros: [{ campo: 'Touchpoints', valor: nomes.join(', ') }], ficheiros: fs, sel: junto ? JUNTO : TODOS,
  } };
}

// O registo que a vista de causas desenha: um driver, ou todos juntos (cada causa com o nome do driver)
export function preparar(rec) {
  if (rec.data.touchpoints) return prepararTouchpoints(rec);
  const fs = ficheirosDe(rec);
  const nomes = fs.map(f => f.driver);
  const sel = fs.length > 1 && !nomes.includes(rec.data.sel) ? (rec.data.sel === JUNTO ? JUNTO : TODOS) : (nomes.includes(rec.data.sel) ? rec.data.sel : nomes[0]);
  const junto = sel === JUNTO;
  const um = sel === TODOS || junto ? null : fs[nomes.indexOf(sel)];
  // Um driver escolhido (de vários): as causas guardam o driver, para a tabela e o gráfico mostrarem o separador
  const comDriver = f => causasDe(f).map(c => ({ ...c, causa: c.nome, driver: f.driver }));
  const data = um ? (fs.length > 1 ? { ...um, causas: comDriver(um), semRespostas: [], drivers: [um.driver], todosDrivers: nomes } : { ...um }) : {
    // Cada causa guarda o seu driver (causa = nome sem o driver, para a tabela); as de 0 menções também
    causas: fs.flatMap(f => causasDe(f).map(c => ({ ...c, nome: `${c.nome} · ${f.driver}`, causa: c.nome, driver: f.driver, junto }))),
    semRespostas: [], junto, drivers: nomes, todosDrivers: nomes,
    amostraGrupo: maiorAmostra(fs), multi: true, periodo: fs[0].periodo, pergunta: fs[0].pergunta,
    filtros: [...fs[0].filtros, { campo: 'Drivers', valor: `todos (${fs.length})` }],
  };
  return { ...rec, fileName: um ? um.fileName : `${fs.length} Excels`, data: { ...data, ficheiros: fs, sel } };
}

// Filtros por baixo dos indicadores (valem para o resumo, os gráficos e a tabela): o driver e, com todos
// os drivers, como agrupar as causas
function seletor(rec) {
  const fs = rec.data.ficheiros, sel = rec.data.sel;
  const tps = rec.data.touchpoints;
  if ((tps || fs).length < 2) return '';
  const filtro = (id, nome, ops) => `<span class="vistas-rot">${nome}</span><label class="sr-only" for="${id}">${nome}</label><select id="${id}" class="vista-sel" data-act="vista">${ops.map(([v, t]) => `<option value="${esc(v)}"${sel === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const todos = sel === TODOS || sel === JUNTO;
  return `<div class="vistas" role="group" aria-label="Filtros">
    ${tps ? '' : filtro('sel-driver', 'Driver', [[todos ? sel : TODOS, `Todos os drivers (${fs.length})`], ...fs.map(f => [f.driver, f.driver])])}
    ${todos ? filtro('sel-agrupar', 'Agrupar causas', [[TODOS, tps ? 'Por touchpoint' : 'Por driver'], [JUNTO, 'Tudo junto']]) : ''}
  </div>`;
}

export const chips = rec => C.chips(rec);

export function resumo(rec, meta) {
  const r = C.resumo(rec, meta);
  if (rec.data.touchpoints) {
    if (rec.data.faltam.length) r.texto += ` Falta submeter os dados de <strong>${esc(rec.data.faltam.join(' e '))}</strong>.`;
    if (rec.data.periodosDiferentes) r.texto += ' Os ficheiros têm períodos diferentes.';
    return r;
  }
  if (rec.data.ficheiros.length > 1 && ![TODOS, JUNTO].includes(rec.data.sel)) r.texto += ` Estás a ver só o driver <strong>${esc(rec.data.sel)}</strong>, de ${rec.data.ficheiros.length} carregados.`;
  return r;
}

export const html = (rec, meta) => C.html(rec, meta, seletor(rec));
export const mount = (rec, brand, meta) => C.mount(rec, brand, meta);
export const exportar = (rec, brand, meta) => C.exportar(rec, brand, meta);
export const nomeFicheiro = f => f.driver;

// Excel com todas as causas raiz (mesmo com um só driver escolhido no ecrã): uma folha com tudo junto,
// outra separada por driver e uma com a origem dos dados
export function exportarExcel(rec, brand, meta) {
  const fs = rec.data.ficheiros, tps = rec.data.touchpoints;
  const { data } = preparar({ ...rec, data: { ...rec.data, sel: TODOS } });
  const g = C.npsGlobal(data);
  const cs = C.todasCausas(data).map(c => ({ ...c, causa: c.so ?? c.causa ?? c.nome, driver: c.driver ?? fs[0].driver })).sort((a, b) => b.total - a.total);
  const nums = [
    { t: 'NPS', larg: 9, f: 'int', v: c => c.nps }, { t: 'Menções', larg: 11, f: 'int', v: c => c.total },
    { t: 'Detratores', larg: 12, f: 'int', v: c => c.d }, { t: 'Neutros', larg: 11, f: 'int', v: c => c.n }, { t: 'Promotores', larg: 12, f: 'int', v: c => c.p },
    { t: '% Detratores', larg: 14, f: 'dec1', v: c => (c.zero ? null : c.pctD) }, { t: '% Neutros', larg: 12, f: 'dec1', v: c => (c.zero ? null : c.pctN) }, { t: '% Promotores', larg: 14, f: 'dec1', v: c => (c.zero ? null : c.pctP) },
    { t: '% das respostas', larg: 17, f: 'dec1', v: c => c.quota }, { t: 'Impacto no NPS', larg: 16, f: 'sinal1', v: c => c.impNps },
  ];
  const causa = { t: 'Causa raiz', larg: 48, v: c => c.causa }, driver = { t: 'Driver', larg: 30, v: c => (tps ? c.origem : c.driver) }, tp = { t: 'Touchpoint', larg: 20, v: c => c.driver };
  const linha = cols => c => cols.map(k => k.v(c));
  const juntas = [causa, driver, ...(tps ? [tp] : []), ...nums], separadas = [causa, ...(tps ? [driver] : []), ...nums];
  const grupos = tps ? data.drivers : fs.map(f => f.driver);
  return [
    { nome: 'Todas as causas', colunas: juntas, linhas: cs.map(linha(juntas)), filtro: true },
    { nome: tps ? 'Por touchpoint' : 'Por driver', colunas: separadas, linhas: grupos.flatMap(d => [{ grupo: d }, ...cs.filter(c => c.driver === d).map(linha(separadas))]) },
    { nome: 'Sobre', colunas: [{ larg: 26, f: 'negrito' }, { larg: 70 }, { larg: 26 }], linhas: [
      ['Marca', brand.name, null], ['Período', formatarPeriodo(data.periodo), null],
      ...(g ? [['Pessoas que responderam', g.total, null], ['NPS', g.nps, null]] : []),
      ...(meta == null ? [] : [['Objetivo', meta, null]]),
      ...fs.map(f => [f.rotulo || f.driver, f.fileName, formatarPeriodo(f.periodo)]),
    ] },
  ];
}

// Lista de Excels carregados (menu Ficheiro)
export function lado(rec) {
  if (rec.data.touchpoints) return `<div class="side-block">
    <h3 class="sec-title">Ficheiros carregados</h3>
    <ul class="drv-lista">${rec.data.ficheiros.map(f => `<li><div><b>${esc(f.rotulo)}</b><span>${esc(f.fileName)} · ${esc(formatarPeriodo(f.periodo))}</span></div></li>`).join('')}</ul>
    <p class="muted" style="font-size:12px;margin:8px 0 0">Para submeter ou tirar ficheiros, escolhe um touchpoint no filtro.</p>
  </div>`;
  return `<div class="side-block">
    <h3 class="sec-title">Drivers carregados</h3>
    <ul class="drv-lista">${rec.data.ficheiros.map((f, i) => `
      <li><div><b>${esc(f.driver)}</b><span>${esc(f.fileName)} · ${esc(formatarPeriodo(f.periodo))}</span></div>
        <button type="button" class="btn btn-ghost btn-xs" data-act="rm-ficheiro" data-i="${i}" aria-label="Tirar ${esc(f.driver)}" title="Tirar este driver">${icon('x')}</button></li>`).join('')}
    </ul>
    <div class="file-actions">
      <button class="btn btn-secondary btn-sm" data-act="upload">${icon('upload')} Adicionar driver</button>
      <button class="btn btn-danger-ghost btn-sm" data-act="clear" title="Apaga todos os ficheiros desta tab">${icon('trash')} Apagar tudo</button>
    </div>
  </div>`;
}
