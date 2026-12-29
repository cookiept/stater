// NPS por mês a partir da exportação do dashboard (o NPS de cada mês já calculado, sem as notas de 0 a 10).
// Junta-se ao Excel normal da tab NPS: escolhe-se um período e compara-se com o anterior e com o do ano anterior.
import { fmt, LIMITES, CORES } from '../stats.js?v=20261229-090044';
import { junta, desenhar, grad, EIXO_CAT, EIXO_VAL, ROTULO, ETIQ_META } from '../charts.js?v=20261229-090044';
import { info, esc } from '../ui.js?v=20261229-090044';
import { hex } from '../export.js?v=20261229-090044';
import { kpi, kpis, cartao } from './comum.js?v=20261229-090044';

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

// Uma linha por ano, de janeiro a dezembro. Meses com muito poucas respostas ficam de fora, para não esconder a evolução dos outros.
const MIN_ANOS = 10;
const poucas = x => x.n != null && x.n < MIN_ANOS;
function porAno(valores) {
  const anos = [...new Set(valores.map(x => x.m.slice(0, 4)))].sort();
  return anos.map(ano => ({ ano, meses: MES.map((_, i) => valores.find(x => x.m === `${ano}-${String(i + 1).padStart(2, '0')}` && !poucas(x)) || null) })).filter(a => a.meses.some(Boolean));
}

// Aplica a escolha guardada (data.sel = "série|de|ate|anos"; "anos" compara os anos no gráfico). Por omissão: o último mês completo.
export function prepararMeses(d) {
  const { series, exportado } = d.dash;
  let [s, de, ate, vista] = (d.sel || '').split('|');
  const serie = series[+s] ? +s : 0;
  const valores = series[serie].valores.map(x => ({ ...x, parcial: x.m === exportado.slice(0, 7) && exportado < fimMes(x.m) }));
  const ms = valores.map(x => x.m);
  const ultimo = (valores.filter(x => !x.parcial).pop() || valores[valores.length - 1]).m;
  if (!ms.includes(ate)) ate = ultimo;
  if (!ms.includes(de)) de = ate;
  if (de > ate) [de, ate] = [ate, de];
  const anos = porAno(valores);
  const n = nMeses(de, ate);
  const comp = (rot, a, b) => ({ rot, periodo: rotPeriodo(a, b), v: juntar(valores, a, b) });
  return { series: series.map(x => x.nome), serie, valores, de, ate, anos, vista: vista === 'anos' && anos.length > 1 ? 'anos' : '', rot: rotPeriodo(de, ate), v: juntar(valores, de, ate),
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
    ${M.series.length > 1 ? `<span class="vistas-rot">NPS de</span>${sel('m-serie', 'NPS de', M.series.map((nome, i) => op(`${i}|${M.de}|${M.ate}|${M.vista}`, nome, i === M.serie)).join(''))}` : ''}
    <span class="vistas-rot">Período</span>
    ${sel('m-de', 'Desde', M.valores.map(x => op(`${M.serie}|${x.m}|${M.ate < x.m ? x.m : M.ate}|${M.vista}`, nomeMes(x.m), x.m === M.de)).join(''))}
    <span class="muted">até</span>
    ${sel('m-ate', 'Até', M.valores.map(x => op(`${M.serie}|${M.de > x.m ? x.m : M.de}|${x.m}|${M.vista}`, nomeMes(x.m) + (x.parcial ? ' (incompleto)' : ''), x.m === M.ate)).join(''))}
    ${M.anos.length > 1 ? `<span class="vistas-rot">Gráfico</span>${sel('m-vista', 'Gráfico', [['', 'Todos os meses'], ['anos', 'Comparar anos']].map(([v, t]) => op(`${M.serie}|${M.de}|${M.ate}|${v}`, t, v === M.vista)).join(''))}` : ''}
  </div>`;
}

function cartaoAnos(M, meta) {
  const fora = M.valores.filter(poucas);
  return cartao('mes', 'Evolução do NPS entre anos', `NPS de cada mês, com uma linha por ano, para comparar o mesmo mês em anos diferentes.${meta == null ? '' : ` A linha amarela horizontal é o objetivo (${meta}).`} Clica num ano na legenda para o esconder ou mostrar. Os meses com menos de ${MIN_ANOS} respostas não entram neste gráfico. Passa o rato por um mês para ver os valores de todos os anos.`,
    { nota: `${meta == null ? '' : `Linha amarela: objetivo (${meta}).`}${M.valores.some(x => x.parcial) ? ' * mês incompleto.' : ''}${fora.length ? ` Sem ${fora.map(x => nomeMes(x.m)).join(', ')} (menos de ${MIN_ANOS} respostas).` : ''}` });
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
    ${M.vista ? cartaoAnos(M, meta) : cartao('mes', 'NPS por mês', `NPS de cada mês, tal como vem do dashboard do Qualtrics. A faixa azul é o período escolhido (${M.rot}).${meta == null ? '' : ` A linha amarela é o objetivo (${meta}).`} Os meses marcados com * estão incompletos. Passa o rato por um ponto para ver as respostas desse mês.`,
      { nota: `${meta == null ? '' : `Linha amarela: objetivo (${meta}).`}${M.valores.some(x => x.parcial) ? ' * mês incompleto.' : ''}` })}`;
}

// O ano mais recente a verde e mais grosso; os anteriores com cores que não se confundem com o objetivo
const COR_ANO = ['#14789c', '#8a5cc2', '#9a9a9a', '#c2703d', '#5b6b7b'];
const corAno = (M, i) => (i === M.anos.length - 1 ? CORES.pro : COR_ANO[(M.anos.length - 2 - i) % COR_ANO.length]);
function eixoAnos(M, meta) {
  const ys = [...M.anos.flatMap(a => a.meses.filter(Boolean).map(x => x.nps)), ...(meta == null ? [] : [meta])];
  return { min: Math.max(-100, Math.floor((Math.min(...ys) - 4) / 10) * 10), max: Math.min(100, Math.ceil((Math.max(...ys) + 4) / 10) * 10) };
}

function mountAnos(M, b, meta) {
  const ult = M.anos.length - 1;
  desenhar(document.getElementById('ch-mes'), junta(b, {
    grid: { left: 4, right: 16, top: 48, bottom: 4, containLabel: true },
    legend: { show: true, top: 0, left: 0, icon: 'roundRect', itemWidth: 14, itemHeight: 5, itemGap: 18, textStyle: { fontSize: 13, color: '#494949' }, data: M.anos.map(a => a.ano).reverse() },
    tooltip: { trigger: 'axis', formatter: ps => {
      const i = ps[0].dataIndex;
      const linhas = ps.map(p => ({ p, x: M.anos.find(a => a.ano === p.seriesName)?.meses[i] })).filter(l => l.x).reverse();
      return `<b>${MES[i]}</b>${linhas.map(({ p, x }) => `<br>${p.marker}${p.seriesName}${x.parcial ? ' (incompleto)' : ''}: <b>${fmt(x.nps)}</b>${x.n == null ? '' : ` · ${fmt(x.n)} respostas`}`).join('')}`;
    } },
    xAxis: { type: 'category', boundaryGap: true, data: MES.map((m, i) => m + (M.anos.some(a => a.meses[i]?.parcial) ? '*' : '')), ...EIXO_CAT, axisLine: { show: true, lineStyle: { color: '#e6e6e6' } } },
    yAxis: { type: 'value', ...eixoAnos(M, meta), interval: 10, ...EIXO_VAL },
    series: [...M.anos.map((a, i) => ({
      name: a.ano, type: 'line', smooth: 0.3, symbol: 'circle', symbolSize: i === ult ? 9 : 6, z: i === ult ? 5 : 3,
      data: a.meses.map(x => x?.nps ?? null), color: corAno(M, i),
      lineStyle: { width: i === ult ? 3.5 : 2, color: corAno(M, i) }, itemStyle: { color: corAno(M, i) },
      label: { show: i === ult, position: 'top', distance: 6, ...ROTULO },
    })),
    // o objetivo é uma série à parte, para continuar visível quando se escondem anos
    ...(meta == null ? [] : [{ name: 'Objetivo', type: 'line', data: [], markLine: { symbol: 'none', silent: true, lineStyle: { color: CORES.ama, type: [5, 4], width: 2 },
      label: { formatter: `Objetivo ${meta}`, position: 'insideEndTop', ...ETIQ_META }, data: [{ yAxis: meta }] } }])],
  }), 360);
}

export function mountMeses(M, b, meta) {
  if (M.vista) return mountAnos(M, b, meta);
  const v = M.valores, muitos = v.length > 24;
  const ys = v.map(x => x.nps);
  desenhar(document.getElementById('ch-mes'), junta(b, {
    grid: { left: 4, right: 16, top: 34, bottom: 4, containLabel: true },
    tooltip: { trigger: 'axis', formatter: p => { const x = v[p[0].dataIndex]; return `<b>${nomeMes(x.m)}</b>${x.parcial ? ' (incompleto)' : ''}<br>NPS ${fmt(x.nps)}${x.n == null ? '' : ` · ${fmt(x.n)} respostas`}`; } },
    xAxis: { type: 'category', boundaryGap: true, data: v.map((x, i) => `${curtoMes(x.m)}${x.parcial ? '*' : ''}${x.m.slice(5) === '01' || !i ? `\n${x.m.slice(0, 4)}` : ''}`), ...EIXO_CAT, axisLine: { show: true, lineStyle: { color: '#e6e6e6' } },
      axisLabel: { ...EIXO_CAT.axisLabel, ...(muitos ? { fontSize: 11, interval: i => v[i].m.slice(5) === '01' || !i || (+v[i].m.slice(5) - 1) % 3 === 0 } : {}) } },
    yAxis: { type: 'value', min: Math.min(0, Math.floor((Math.min(...ys) - 10) / 20) * 20), max: 100, interval: 20, ...EIXO_VAL },
    series: [{
      type: 'line', smooth: 0.3, symbol: 'circle', symbolSize: muitos ? 6 : 9,
      // os meses escolhidos ficam com o ponto cheio e maior
      data: v.map(x => x.m >= M.de && x.m <= M.ate ? { value: x.nps, symbolSize: 11, itemStyle: { color: CORES.pro } } : x.nps),
      lineStyle: { width: 3, color: CORES.pro },
      itemStyle: { color: '#fff', borderColor: CORES.pro, borderWidth: 2 },
      areaStyle: { color: grad('rgba(34,160,59,.20)', 'rgba(34,160,59,0)') },
      label: { show: true, position: 'top', distance: 6, ...ROTULO, ...(muitos ? { fontSize: 11 } : {}) },
      labelLayout: { hideOverlap: true },
      markArea: { silent: true, itemStyle: { color: 'rgba(20,120,156,.10)' }, label: { show: false },
        data: M.de === M.ate ? [] : [[{ xAxis: v.findIndex(x => x.m === M.de) }, { xAxis: v.findIndex(x => x.m === M.ate) }]] },
      markLine: { symbol: 'none', silent: true, lineStyle: { color: CORES.ama, type: [5, 4], width: 1.5 },
        label: { formatter: `Objetivo ${meta}`, position: 'insideEndTop', ...ETIQ_META }, data: meta == null ? [] : [{ yAxis: meta }] },
    }],
  }), 300);
}

export const kpisMeses = M => [
  { rot: 'NPS', val: M.v ? fmt(M.v.nps) : 'n/a', det: M.rot },
  ...M.comps.map(c => ({ rot: `Face ao ${c.rot}`, val: c.v && M.v ? `${M.v.nps > c.v.nps ? '+' : ''}${fmt(M.v.nps - c.v.nps)}` : 'n/a', det: c.v ? `NPS ${fmt(c.v.nps)} em ${c.periodo}` : 'sem dados' })),
  { rot: 'Respostas', val: M.v?.n != null ? fmt(M.v.n) : 'n/a', det: M.rot },
];

const graficoAnos = (M, b, meta) => ({ id: 'mes', titulo: `Evolução do NPS entre anos${M.series.length > 1 ? ` · ${M.series[M.serie]}` : ''}`, desenhar: (s, p) => {
  const { min, max } = eixoAnos(M, meta);
  s.addChart(p.ChartType.line, [
    ...M.anos.map(a => ({ name: a.ano, labels: MES.map((m, i) => m + (M.anos.some(y => y.meses[i]?.parcial) ? '*' : '')), values: a.meses.map(x => x?.nps ?? null) })),
    ...(meta == null ? [] : [{ name: `Objetivo ${meta}`, labels: MES, values: MES.map(() => meta) }]),
  ], { ...b, chartColors: [...M.anos.map((_, i) => hex(corAno(M, i))), hex(CORES.ama)], lineSize: 2, lineDataSymbol: 'circle', lineDataSymbolSize: 5, showValue: false, showLegend: true, legendPos: 'b', valAxisMinVal: min, valAxisMaxVal: max, valAxisMajorUnit: 10 });
} });

export const graficoMeses = (M, b, meta) => M.vista ? graficoAnos(M, b, meta) : ({ id: 'mes', titulo: `NPS por mês${M.series.length > 1 ? ` · ${M.series[M.serie]}` : ''}`, desenhar: (s, p) => {
  const labels = M.valores.map(x => nomeMes(x.m) + (x.parcial ? '*' : ''));
  s.addChart(p.ChartType.line, [
    { name: 'NPS', labels, values: M.valores.map(x => x.nps) },
    ...(meta == null ? [] : [{ name: `Objetivo ${meta}`, labels, values: labels.map(() => meta) }]),
  ], { ...b, chartColors: [hex(CORES.pro), hex(CORES.ama)], lineSize: 2, lineDataSymbol: 'circle', lineDataSymbolSize: 5, showValue: M.valores.length <= 24, dataLabelPosition: 't', showLegend: true, legendPos: 'b', valAxisMinVal: Math.min(0, Math.floor(Math.min(...M.valores.map(x => x.nps)) / 20) * 20), valAxisMaxVal: 100 });
} });
