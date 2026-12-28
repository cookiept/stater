// Tipo "CSAT por níveis": um Excel do Relate de "(Group) NPS" com um CSAT respondido por palavras
// (ex.: Insatisfeito, Neutro, Satisfeito). Sem notas de 0 a 10, por isso mostra percentagens e não médias.
import { CORES, fmt, LIMITES } from '../stats.js?v=20261228-125445';
import { base, junta, desenhar, comBrilho, EIXO_CAT, EIXO_VAL } from '../charts.js?v=20261228-125445';
import { esc } from '../ui.js?v=20261228-125445';
import { baseGrafico, hex, textoDe } from '../export.js?v=20261228-125445';
import { kpi, kpis, cartao, tabelaHtml, ligarTabela, pptTabela, comoNaTabela } from './comum.js?v=20261228-125445';

const GR = [['d', 'Detratores'], ['n', 'Neutros'], ['p', 'Promotores']];
const COR = { mau: CORES.det, meio: CORES.neu, bom: CORES.pro };
const lado = nome => (/insatisfeito/i.test(nome) ? 'mau' : /satisfeito/i.test(nome) ? 'bom' : 'meio');
const pct = (n, total) => (total ? (n / total) * 100 : null);
const pctTxt = (v, casas = 0) => (v == null ? '–' : `${fmt(v, casas)}%`);

function contas(rec) {
  const niveis = rec.data.niveis.map((x, i) => ({ ...x, i, total: x.d + x.n + x.p, lado: lado(x.nome) }));
  const total = niveis.reduce((a, x) => a + x.total, 0);
  const grupos = GR.map(([k, nome]) => ({ k, nome, total: niveis.reduce((a, x) => a + x[k], 0) }));
  const soma = (l, k = 'total') => niveis.reduce((a, x) => a + (x.lado === l ? x[k] : 0), 0);
  for (const g of grupos) { g.pct = niveis.map(x => pct(x[g.k], g.total)); g.bom = pct(soma('bom', g.k), g.total); }
  for (const x of niveis) { x.pct = pct(x.total, total); grupos.forEach(g => { x[`p${g.k}`] = pct(x[g.k], g.total); }); }
  return { niveis, total, grupos, nome: rec.data.atributo, n: { bom: soma('bom'), meio: soma('meio'), mau: soma('mau') } };
}

export function chips(rec) { return { respostas: contas(rec).total }; }

export function resumo(rec) {
  const c = contas(rec), [d, , p] = c.grupos;
  const bom = pct(c.n.bom, c.total), mau = pct(c.n.mau, c.total);
  return {
    tom: bom >= 80 ? 'good' : 'bad',
    texto: `Em <strong>${fmt(c.total)}</strong> respostas, <strong>${pctTxt(bom)}</strong> dos clientes estão satisfeitos e <strong>${pctTxt(mau)}</strong> insatisfeitos.${d.total && p.total ? ` Entre os promotores, ${pctTxt(p.bom)} estão satisfeitos; entre os detratores, ${pctTxt(d.bom)}.` : ''}`,
    factos: [
      { valor: pctTxt(mau), rot: 'do total de respostas são de insatisfeitos', tip: `${fmt(c.n.mau)}/${fmt(c.total)} respostas: ${pctTxt(mau, 1)}.` },
      ...(d.total ? [{ valor: pctTxt(d.bom), rot: 'dos detratores estão satisfeitos', tip: `Percentagem dos ${fmt(d.total)} detratores que se disseram satisfeitos: ${pctTxt(d.bom, 1)}.` }] : []),
    ],
  };
}

const legenda = c => c.niveis.map(x => `<span><i style="background:${COR[x.lado]}"></i>${esc(x.nome)}</span>`).join('');

export function html(rec) {
  const c = contas(rec);
  const cartaoKpi = (rot, n, extra, hero) => kpi(rot, pctTxt(pct(n, c.total)), `do total de respostas (${fmt(n)}/${fmt(c.total)})`, `${fmt(n)}/${fmt(c.total)} respostas: ${pctTxt(pct(n, c.total), 1)}.${extra}`, hero);
  return `
    ${kpis([
      cartaoKpi('Satisfeitos', c.n.bom, '', true),
      kpi('Respostas', fmt(c.total), c.total < LIMITES.poucasRespostas ? 'poucas respostas' : `CSAT ${esc(c.nome)}`, 'Pessoas que responderam ao CSAT e ao NPS.'),
      cartaoKpi('Neutros', c.n.meio, ' São os neutros do CSAT, não os do NPS.'),
      cartaoKpi('Insatisfeitos', c.n.mau, ''),
    ])}
    ${cartao('dist', `CSAT ${c.nome}`, `Percentagem de cada resposta em relação às ${fmt(c.total)} respostas.`, { legenda: legenda(c) })}
    ${cartao('grp', 'CSAT por grupo de NPS', 'Cada barra é 100% de um grupo de NPS: detratores (0 a 6), neutros (7 e 8) e promotores (9 e 10). As cores mostram o que cada grupo respondeu no CSAT.', { legenda: legenda(c) })}
    ${tabelaHtml('tab', 'Tabela', 'Uma linha por resposta do CSAT. Detratores, Neutros, Promotores: % de cada grupo de NPS que deu essa resposta (entre parênteses, quantas pessoas).',
      [{ k: 'i', rot: 'Resposta' }, { k: 'total', rot: 'Respostas', r: true }, { k: 'pct', rot: '% do total', r: true }, ...GR.map(([k, r]) => ({ k: `p${k}`, rot: r, r: true }))], 'Procurar resposta')}`;
}

export function mount(rec, brand) {
  const c = contas(rec);
  const eixoPct = { type: 'value', max: 100, ...EIXO_VAL, axisLabel: { ...EIXO_VAL.axisLabel, formatter: v => `${v}%` } };
  desenhar(document.getElementById('ch-dist'), junta(base(brand), {
    grid: { left: 8, right: 8, top: 30, bottom: 4, containLabel: true },
    tooltip: { trigger: 'item', formatter: p => { const x = c.niveis[p.dataIndex]; return `<b>${esc(x.nome)}</b><br>${fmt(x.total)} respostas (${pctTxt(x.pct, 1)})`; } },
    xAxis: { type: 'category', data: c.niveis.map(x => x.nome), ...EIXO_CAT },
    yAxis: eixoPct,
    series: [{ type: 'bar', barMaxWidth: 110, barWidth: '46%', showBackground: true, backgroundStyle: { color: '#f6f6f6', borderRadius: [10, 10, 4, 4] },
      data: c.niveis.map(x => ({ value: x.pct, itemStyle: { color: comBrilho(COR[x.lado]), borderRadius: [10, 10, 4, 4] } })),
      label: { show: true, position: 'top', color: '#3a3a3a', fontSize: 12, fontWeight: 600, formatter: p => pctTxt(p.value) } }],
  }), 300);
  desenhar(document.getElementById('ch-grp'), junta(base(brand), {
    grid: { left: 8, right: 16, top: 6, bottom: 4, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(0,0,0,.04)' } },
      formatter: p => { const g = c.grupos[p[0].dataIndex]; return `<b>${g.nome}</b> (${fmt(g.total)})<br>` + c.niveis.map((x, i) => `${esc(x.nome)}: ${fmt(x[g.k])} (${pctTxt(g.pct[i], 1)})`).join('<br>'); } },
    xAxis: eixoPct,
    yAxis: { type: 'category', inverse: true, data: c.grupos.map(g => `{n|${g.nome}}\n{m|${fmt(g.total)} pessoas}`), ...EIXO_CAT,
      axisLabel: { margin: 12, align: 'right', rich: { n: { fontSize: 12, color: '#1a1a1a', lineHeight: 16 }, m: { fontSize: 12, color: '#6b6b6b', lineHeight: 15 } } } },
    series: c.niveis.map((x, i) => ({
      name: x.nome, type: 'bar', stack: 't', barWidth: '58%', data: c.grupos.map(g => g.pct[i]),
      itemStyle: { color: comBrilho(COR[x.lado], true), borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      label: { show: true, color: x.lado === 'meio' ? '#1a1a1a' : '#fff', fontSize: 12, fontWeight: 600, formatter: p => (p.value >= 6 ? pctTxt(p.value) : '') },
    })),
  }), 222);
  ligarTabela('tab', c.niveis, x => `
    <tr><td><span class="name">${esc(x.nome)}</span></td><td class="r num">${fmt(x.total)}</td><td class="r"><b class="num">${pctTxt(x.pct)}</b></td>
      ${GR.map(([k]) => `<td class="r num">${pctTxt(x[`p${k}`])} <span class="muted">(${fmt(x[k])})</span></td>`).join('')}</tr>`, { chave: 'i', dir: 1, ncol: 6 });
}

export function exportar(rec, brand) {
  const c = contas(rec), b = baseGrafico(brand);
  const cores = c.niveis.map(x => hex(COR[x.lado]));
  const det = n => `${fmt(n)}/${fmt(c.total)} respostas`;
  return {
    kpis: [
      { rot: 'Satisfeitos', val: pctTxt(pct(c.n.bom, c.total)), det: det(c.n.bom) },
      { rot: 'Respostas', val: fmt(c.total), det: `CSAT ${c.nome}` },
      { rot: 'Neutros', val: pctTxt(pct(c.n.meio, c.total)), det: det(c.n.meio) },
      { rot: 'Insatisfeitos', val: pctTxt(pct(c.n.mau, c.total)), det: det(c.n.mau) },
    ],
    resumo: [textoDe(resumo(rec).texto)],
    filtros: rec.data.filtros,
    graficos: [
      { id: 'dist', titulo: `CSAT ${c.nome}`, desenhar: (s, p) => s.addChart(p.ChartType.bar, [{ name: '% das respostas', labels: c.niveis.map(x => x.nome), values: c.niveis.map(x => x.pct / 100) }],
        { ...b, showLegend: false, barDir: 'col', barGapWidthPct: 80, chartColors: cores, showValue: true, dataLabelFormatCode: '0%', valAxisMinVal: 0, valAxisMaxVal: 1, valAxisLabelFormatCode: '0%' }) },
      { id: 'grp', titulo: 'CSAT por grupo de NPS', desenhar: (s, p) => s.addChart(p.ChartType.bar, c.niveis.map(x => ({ name: x.nome, labels: c.grupos.map(g => g.nome), values: c.grupos.map(g => x[g.k]) })),
        { ...b, barDir: 'bar', barGrouping: 'percentStacked', barGapWidthPct: 45, catAxisOrientation: 'maxMin', chartColors: cores, showValue: false, valAxisLabelFormatCode: '0%' }) },
      { id: 'tab', titulo: 'Tabela', desenhar: pptTabela(b, ['Resposta', 'Respostas', '% do total', 'Detratores', 'Neutros', 'Promotores'],
        comoNaTabela('tab', c.niveis).map(x => [x.nome, fmt(x.total), pctTxt(x.pct), ...GR.map(([k]) => `${pctTxt(x[`p${k}`])} (${fmt(x[k])})`)]), { dir: [1, 2, 3, 4, 5] }) },
    ],
  };
}
