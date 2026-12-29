// NPS por mês a partir da exportação do dashboard (o NPS de cada mês já calculado, sem as notas de 0 a 10).
// Junta-se ao Excel normal da tab NPS: escolhe-se um período e compara-se com o anterior e com o do ano anterior.
import { fmt, LIMITES, CORES } from '../stats.js?v=20261229-090713';
import { junta, desenhar, EIXO_CAT, EIXO_VAL, ROTULO, ETIQ_META } from '../charts.js?v=20261229-090713';
import { info, esc } from '../ui.js?v=20261229-090713';
import { hex } from '../export.js?v=20261229-090713';
import { kpi, kpis, cartao } from './comum.js?v=20261229-090713';

const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const nomeMes = m => `${MES[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
export const curtoMes = m => MES[+m.slice(5, 7) - 1];
export const somaMes = (m, n) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
export const fimMes = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10);
export const rotPeriodo = (de, ate) => (de === ate ? nomeMes(de) : `${nomeMes(de).replace(de.slice(0, 4) === ate.slice(0, 4) ? ` ${de.slice(0, 4)}` : '', '')} – ${nomeMes(ate)}`);
const nMeses = (de, ate) => (+ate.slice(0, 4) - +de.slice(0, 4)) * 12 + (+ate.slice(5, 7) - +de.slice(5, 7)) + 1;

// Dia em que o dashboard foi exportado: vem no nome do ficheiro; sem isso, é o dia em que foi carregado
export const diaExportacao = nome => nome?.match(/\d{4}-\d{2}-\d{2}/)?.[0] || new Date().toISOString().slice(0, 10);

// NPS de vários meses juntos: cada mês pesa pelo número de respostas. Só existe se o período estiver completo no ficheiro.
function juntar(valores, de, ate) {
  const ms = valores.filter(x => x.m >= de && x.m <= ate);
  if (ms.length !== nMeses(de, ate)) return null;
  const n = ms.every(x => x.n != null) ? ms.reduce((a, x) => a + x.n, 0) : null;
  if (ms.length === 1) return { nps: Math.round(ms[0].nps), n };
  return n ? { nps: Math.round(ms.reduce((a, x) => a + x.nps * x.n, 0) / n), n } : null;
}

// Cor de cada ano: o mais recente a verde; os anteriores com cores que não se confundem com o objetivo
const COR_ANO = ['#14789c', '#8a5cc2', '#9a9a9a', '#c2703d', '#5b6b7b'];
const corAno = (i, n) => (i === n - 1 ? CORES.pro : COR_ANO[(n - 2 - i) % COR_ANO.length]);

// Uma linha por ano, de janeiro a dezembro. Meses com muito poucas respostas ficam de fora, para não esconder a evolução dos outros.
const MIN_ANOS = 10;
const poucas = x => x.n != null && x.n < MIN_ANOS;
function porAno(valores) {
  const anos = [...new Set(valores.map(x => x.m.slice(0, 4)))].sort();
  const muitoPoucas = valores.every(poucas);
  return anos.map(ano => ({ ano, meses: MES.map((_, i) => valores.find(x => x.m === `${ano}-${String(i + 1).padStart(2, '0')}` && (muitoPoucas || !poucas(x))) || null) })).filter(a => a.meses.some(Boolean));
}

// Aplica a escolha guardada (data.sel = "série|de|ate|anos", com os anos do gráfico separados por vírgulas).
// Por omissão: o último mês completo e todos os anos.
export function prepararMeses(d) {
  const { series, exportado } = d.dash;
  let [s, de, ate, escolhidos = ''] = (d.sel || '').split('|');
  const serie = series[+s] ? +s : 0;
  const valores = series[serie].valores.map(x => ({ ...x, parcial: x.m === exportado.slice(0, 7) && exportado < fimMes(x.m) }));
  const ms = valores.map(x => x.m);
  const ultimo = (valores.filter(x => !x.parcial).pop() || valores[valores.length - 1]).m;
  if (!ms.includes(ate)) ate = ultimo;
  if (!ms.includes(de)) de = ate;
  if (de > ate) [de, ate] = [ate, de];
  const todosAnos = porAno(valores).map((a, i, l) => ({ ...a, cor: corAno(i, l.length) }));
  const pedidos = escolhidos.split(',');
  const anos = todosAnos.some(a => pedidos.includes(a.ano)) ? todosAnos.filter(a => pedidos.includes(a.ano)) : todosAnos;
  const n = nMeses(de, ate);
  const comp = (rot, a, b) => ({ rot, periodo: rotPeriodo(a, b), v: juntar(valores, a, b) });
  return { series: series.map(x => x.nome), serie, valores, de, ate, todosAnos, anos, selAnos: anos.length === todosAnos.length ? '' : anos.map(a => a.ano).join(','), rot: rotPeriodo(de, ate), v: juntar(valores, de, ate),
    parcial: valores.some(x => x.parcial && x.m >= de && x.m <= ate),
    comps: [comp(n === 1 ? 'mês anterior' : 'período anterior', somaMes(de, -n), somaMes(de, -1)), comp('mesmo período do ano anterior', somaMes(de, -12), somaMes(ate, -12))] };
}

export const periodoMeses = (M, exportado) => ({ inicio: `${M.de}-01`, fim: exportado < fimMes(M.ate) ? exportado : fimMes(M.ate) });

const pontos = d => `${fmt(Math.abs(d))} ${Math.abs(d) === 1 ? 'ponto' : 'pontos'}`;
export function fraseMeses(M) {
  if (!M.v) return '';
  const partes = M.comps.filter(c => c.v).map(c => { const d = M.v.nps - c.v.nps; return `${d > 0 ? `mais <strong>${pontos(d)}</strong> do que` : d < 0 ? `menos <strong>${pontos(d)}</strong> do que` : 'igual ao que teve'} em ${esc(c.periodo)}`; });
  return `Em <strong>${esc(M.rot)}</strong>${M.parcial ? ' (incompleto)' : ''}, o NPS foi <strong>${fmt(M.v.nps)}</strong>${partes.length ? `, ${partes.join(' e ')}` : ''}.`;
}

function seletor(M) {
  const op = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`;
  const sel = (id, rot, ops) => `<label class="sr-only" for="${id}">${rot}</label><select id="${id}" class="vista-sel" data-act="vista">${ops}</select>`;
  return `<div class="vistas periodo-sel" role="group" aria-label="Meses a comparar">
    ${M.series.length > 1 ? `<span class="vistas-rot">NPS de</span>${sel('m-serie', 'NPS de', M.series.map((nome, i) => op(`${i}|${M.de}|${M.ate}|${M.selAnos}`, nome, i === M.serie)).join(''))}` : ''}
    <span class="vistas-rot">Período</span>
    ${sel('m-de', 'Desde', M.valores.map(x => op(`${M.serie}|${x.m}|${M.ate < x.m ? x.m : M.ate}|${M.selAnos}`, nomeMes(x.m), x.m === M.de)).join(''))}
    <span class="muted">até</span>
    ${sel('m-ate', 'Até', M.valores.map(x => op(`${M.serie}|${M.de > x.m ? x.m : M.de}|${x.m}|${M.selAnos}`, nomeMes(x.m) + (x.parcial ? ' (incompleto)' : ''), x.m === M.ate)).join(''))}
  </div>`;
}

// Escolha dos anos do gráfico: um menu com uma caixa por ano (fica sempre pelo menos um)
function escolhaAnos(M) {
  const ligado = a => M.anos.includes(a);
  return `<div class="vistas anos-linha"><span class="vistas-rot">Anos</span>
    <details class="menu-exp anos-sel"><summary class="esc-btn" aria-label="Escolher os anos a comparar"><span class="esc-txt">${M.selAnos ? M.anos.map(a => a.ano).reverse().join(', ') : 'Todos'}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></summary>
      <div class="menu-lista" role="group" aria-label="Anos a comparar">${[...M.todosAnos].reverse().map(a => `<label><input type="checkbox" data-ano="${a.ano}"${ligado(a) ? ' checked' : ''}${ligado(a) && M.anos.length === 1 ? ' disabled' : ''}><i style="background:${a.cor}"></i>${a.ano}</label>`).join('')}</div>
    </details></div>`;
}

// Nova escolha guardada depois de ligar ou desligar anos
export const selComAnos = (sel, anos) => { const p = (sel || '').split('|'); return [p[0] || '0', p[1] || '', p[2] || '', anos.join(',')].join('|'); };

function cartaoAnos(M, meta) {
  const vistos = M.valores.filter(x => M.anos.some(a => a.ano === x.m.slice(0, 4)));
  const fora = vistos.filter(x => !M.anos.some(a => a.meses.some(y => y?.m === x.m)));
  return cartao('mes', 'Evolução do NPS entre anos', `NPS de cada mês, com uma linha por ano, para comparar o mesmo mês em anos diferentes. Em Anos escolhes quais e quantos queres comparar.${meta == null ? '' : ` A linha amarela horizontal é o objetivo (${meta}).`} Os meses com menos de ${MIN_ANOS} respostas não entram neste gráfico. Passa o rato por um mês para ver os valores de cada ano.`,
    { nota: `${meta == null ? '' : `Linha amarela: objetivo (${meta}).`}${vistos.some(x => x.parcial) ? ' * mês incompleto.' : ''}${fora.length ? ` Sem ${fora.map(x => nomeMes(x.m)).join(', ')} (menos de ${MIN_ANOS} respostas).` : ''}`,
      corpo: `${M.todosAnos.length > 1 ? escolhaAnos(M) : ''}<div id="ch-mes" class="chart" role="img" aria-label="Evolução do NPS entre anos"></div>` });
}

export function htmlMeses(M, meta) {
  const varios = M.de !== M.ate;
  const kComp = c => {
    const d = c.v && M.v ? M.v.nps - c.v.nps : null;
    return kpi(`Face ao ${c.rot}`, d == null ? 'n/a' : `<span class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${fmt(d)}</span>`,
      c.v ? `NPS ${fmt(c.v.nps)} em ${esc(c.periodo)}` : `sem dados de ${esc(c.periodo)}`,
      c.v ? `NPS de ${M.rot} menos o NPS de ${c.periodo}: ${fmt(M.v?.nps ?? 0)} − ${fmt(c.v.nps)}.` : `O ficheiro do dashboard não tem ${c.periodo} completo.`);
  };
  return `
    <h3 class="sec-title">Comparação dos meses ${info('Comparação dos meses', 'Valores do dashboard do Qualtrics, com o NPS de cada mês já calculado. Escolhe o período e o Stater compara-o com o período anterior e com o mesmo período do ano anterior.')}</h3>
    ${seletor(M)}
    ${kpis([
      kpi('NPS', M.v ? fmt(M.v.nps) : 'n/a', `${esc(M.rot)}${M.parcial ? ' (incompleto)' : ''}`, varios ? 'Média do NPS dos meses escolhidos, em que cada mês pesa pelo número de respostas. Como o dashboard arredonda o NPS de cada mês, pode variar 1 ponto face ao Qualtrics.' : 'NPS do mês, tal como vem do dashboard.', true),
      ...M.comps.map(kComp),
      kpi('Respostas', M.v?.n != null ? fmt(M.v.n) : 'n/a', M.v?.n != null && M.v.n < LIMITES.poucasRespostas ? 'poucas respostas' : esc(M.rot), 'Número de respostas do período, segundo o dashboard.'),
    ])}
    ${cartaoAnos(M, meta)}`;
}

function eixoAnos(M, meta) {
  const ys = [...M.anos.flatMap(a => a.meses.filter(Boolean).map(x => x.nps)), ...(meta == null ? [] : [meta])];
  return { min: Math.max(-100, Math.floor((Math.min(...ys) - 4) / 10) * 10), max: Math.min(100, Math.ceil((Math.max(...ys) + 4) / 10) * 10) };
}

export function mountMeses(M, b, meta) {
  const ult = M.anos.length - 1;
  desenhar(document.getElementById('ch-mes'), junta(b, {
    grid: { left: 4, right: 16, top: 48, bottom: 4, containLabel: true },
    legend: { show: true, selectedMode: false, top: 0, left: 0, icon: 'roundRect', itemWidth: 14, itemHeight: 5, itemGap: 18, textStyle: { fontSize: 13, color: '#494949' }, data: M.anos.map(a => a.ano).reverse() },
    tooltip: { trigger: 'axis', formatter: ps => {
      const i = ps[0].dataIndex;
      const linhas = ps.map(p => ({ p, x: M.anos.find(a => a.ano === p.seriesName)?.meses[i] })).filter(l => l.x).reverse();
      return `<b>${MES[i]}</b>${linhas.map(({ p, x }) => `<br>${p.marker}${p.seriesName}${x.parcial ? ' (incompleto)' : ''}: <b>${fmt(x.nps)}</b>${x.n == null ? '' : ` · ${fmt(x.n)} respostas`}`).join('')}`;
    } },
    xAxis: { type: 'category', boundaryGap: true, data: MES.map((m, i) => m + (M.anos.some(a => a.meses[i]?.parcial) ? '*' : '')), ...EIXO_CAT, axisLine: { show: true, lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', ...eixoAnos(M, meta), interval: 10, ...EIXO_VAL },
    series: [...M.anos.map((a, i) => ({
      name: a.ano, type: 'line', smooth: 0.3, symbol: 'circle', symbolSize: i === ult ? 9 : 6, z: i === ult ? 5 : 3,
      data: a.meses.map((x, k) => { const outro = M.anos.length === 2 ? M.anos[1 - i].meses[k] : null; return x == null ? null : outro && (x.nps < outro.nps || (x.nps === outro.nps && i !== ult)) ? { value: x.nps, label: { position: 'bottom' } } : x.nps; }), color: a.cor,
      lineStyle: { width: i === ult ? 3.5 : 2, color: a.cor }, itemStyle: { color: a.cor },
      // com 2 anos cabem os números dos dois: o maior por cima e o menor por baixo
      label: { show: i === ult || M.anos.length === 2, position: 'top', distance: 6, ...ROTULO },
    })),
    ...(meta == null ? [] : [{ name: 'Objetivo', type: 'line', data: [], markLine: { symbol: 'none', silent: true, lineStyle: { color: CORES.ama, type: [5, 4], width: 2 },
      label: { formatter: `Objetivo ${meta}`, position: 'insideEndTop', ...ETIQ_META }, data: [{ yAxis: meta }] } }])],
  }), 360);
}

export const kpisMeses = M => [
  { rot: 'NPS', val: M.v ? fmt(M.v.nps) : 'n/a', det: M.rot },
  ...M.comps.map(c => ({ rot: `Face ao ${c.rot}`, val: c.v && M.v ? `${M.v.nps > c.v.nps ? '+' : ''}${fmt(M.v.nps - c.v.nps)}` : 'n/a', det: c.v ? `NPS ${fmt(c.v.nps)} em ${c.periodo}` : 'sem dados' })),
  { rot: 'Respostas', val: M.v?.n != null ? fmt(M.v.n) : 'n/a', det: M.rot },
];

export const graficoMeses = (M, b, meta) => ({ id: 'mes', titulo: `Evolução do NPS entre anos${M.series.length > 1 ? ` · ${M.series[M.serie]}` : ''}`, desenhar: (s, p) => {
  const { min, max } = eixoAnos(M, meta);
  s.addChart(p.ChartType.line, [
    ...M.anos.map(a => ({ name: a.ano, labels: MES.map((m, i) => m + (M.anos.some(y => y.meses[i]?.parcial) ? '*' : '')), values: a.meses.map(x => x?.nps ?? null) })),
    ...(meta == null ? [] : [{ name: `Objetivo ${meta}`, labels: MES, values: MES.map(() => meta) }]),
  ], { ...b, chartColors: [...M.anos.map(a => hex(a.cor)), hex(CORES.ama)], lineSize: 2, lineDataSymbol: 'circle', lineDataSymbolSize: 5, showValue: false, showLegend: true, legendPos: 'b', valAxisMinVal: min, valAxisMaxVal: max, valAxisMajorUnit: 10 });
} });
