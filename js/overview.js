// Overview do grupo: cartões por marca, gráfico NPS vs objetivo e edição dos objetivos
import { BRANDS, GROUP } from './brands.js?v=20261228-144424';
import { icon } from './icons.js?v=20261228-144424';
import { logo } from './logos.js?v=20261228-144424';
import { esc, info, def, toast } from './ui.js?v=20261228-144424';
import { formatarPeriodo, formatarData } from './excel.js?v=20261228-144424';
import { resumoNps, fmt, sinal, LIMITES, CORES, corMeta } from './stats.js?v=20261228-144424';
import { base, junta, desenhar, comBrilho, EIXO_CAT, EIXO_VAL } from './charts.js?v=20261228-144424';
import { store, meta, dataMetas, guardarMetas, pref } from './store.js?v=20261228-144424';
import { ativa } from './analises.js?v=20261228-144424';
import { tileVars } from './layout.js?v=20261228-144424';
import { menuExportar } from './painel.js?v=20261228-144424';

// Janela "Objetivos de NPS". depois() corre quando se guarda.
export function editarMetas(depois) {
  const d = document.createElement('dialog');
  d.className = 'dlg-metas';
  d.innerHTML = `<form method="dialog">
    <h3>Objetivos de NPS</h3>
    <p>NPS que cada marca quer atingir, de −100 a 100. É usado na Overview e em todas as tabs da marca. Se a marca não tiver objetivo, deixa o campo vazio: o Stater deixa de mostrar a variação face ao objetivo.</p>
    <div class="metas-lista">${BRANDS.map(b => `
      <label class="meta-linha"><span class="tile mark">${logo(b.icon)}</span><span>${esc(b.name)}</span>
        <input name="${b.id}" type="number" min="-100" max="100" step="1" placeholder="n/a" value="${meta(b.id) ?? ''}"></label>`).join('')}
    </div>
    <div class="row"><button class="btn btn-secondary" value="no" formnovalidate>Cancelar</button><button class="btn btn-primary" value="yes">Guardar objetivos</button></div>
  </form>`;
  document.body.appendChild(d);
  // Enter num campo guarda (sem isto, o Enter carregava no primeiro botão, que é Cancelar)
  d.querySelector('form').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    if (d.querySelector('form').reportValidity()) d.close('yes');
  });
  d.addEventListener('close', () => {
    if (d.returnValue === 'yes') {
      guardarMetas(Object.fromEntries(new FormData(d.querySelector('form'))));
      toast('Objetivos atualizados com sucesso.', 'ok');
      depois?.();
    }
    d.remove();
  });
  d.showModal();
}

// NPS de cada marca (da tab NPS) e o seu objetivo. Também alimenta o PowerPoint da Overview.
export function dadosOverview() {
  return BRANDS.map(b => {
    const rec = ativa(b, b.tabs[0]) ? store.get(b.id, 'nps') : null;
    const vivas = b.tabs.filter(t => ativa(b, t)).length;
    return { b, rec, r: rec?.data.contagens ? resumoNps(rec.data.contagens) : null, m: meta(b.id), vivas };
  });
}

export function overview() {
  const dados = dadosOverview();
  const comDados = dados.filter(d => d.r);
  const totalResp = comDados.reduce((a, d) => a + d.r.total, 0);
  return `
    <section class="ov-hero2">
      <div class="ov-txt">
        <h1>Overview do Grupo Brisa</h1>
        <p>O NPS de cada marca face ao seu objetivo. Os números vêm da tab NPS de cada marca; os objetivos definem-se aqui.</p>
      </div>
      <div class="ov-nuvem" aria-hidden="true">
        ${BRANDS.filter(b => logo(b.icon) !== logo('grupo')).map((b, i) => `<span class="ov-lg p${i + 1}">${logo(b.icon)}</span>`).join('')}
        <span class="ov-lg p0">${logo('grupo')}</span>
      </div>
    </section>
    <div class="ov-bar">
      <h2>Marcas</h2>
      <span class="muted">${comDados.length}/${BRANDS.length} com dados${totalResp ? ` · ${fmt(totalResp)} respostas` : ''}</span>
      <span class="sep"></span>
      ${dataMetas() ? `<span class="muted">Objetivos atualizados a ${formatarData(dataMetas())}</span>` : ''}
      <button class="btn btn-secondary btn-sm" data-act="metas">${icon('pencil')} Editar objetivos</button>
      ${menuExportar()}
    </div>
    ${pref('notaDatasFechada2') ? '' : `
    <aside class="nota" aria-labelledby="nota-t">
      <div class="nota-txt">
        <h3 id="nota-t">Nota: Datas no Qualtrics</h3>
        <p>Para apanhar os dias completos, usa <b>12:00 AM</b> (meia-noite) no início e <b>11:59 PM</b> (23h59) no fim. Atenção: <b>12:00 PM</b> é meio-dia.</p>
        <p class="nota-ex">Exemplo: 1 de janeiro, 12:00 AM → 30 de junho, 11:59 PM.</p>
      </div>
      <div class="nota-dia num" aria-hidden="true">
        <span><i>Início</i><b>12:00 AM</b>meia-noite</span>
        <span><i></i><b>12:00 PM</b>meio-dia</span>
        <span><i>Fim</i><b>11:59 PM</b>23h59</span>
      </div>
      <button type="button" class="nota-x" data-act="fechar-nota" aria-label="Fechar nota" title="Fechar">${icon('x')}</button>
    </aside>`}
    <div class="ov-grid">${dados.map(({ b, rec, r, m, vivas }) => `
      <div class="ov-card" style="${tileVars(b)};--font-b:${b.font}, 'Noto Sans', sans-serif">
        <div class="top"><span class="tile mark">${logo(b.icon)}</span><b>${esc(b.name)}</b>
          ${!r ? '<span class="badge">Sem dados</span>' : m == null ? '<span class="badge" title="Esta marca não tem objetivo definido (Editar objetivos)">Objetivo n/a</span>' : `<span class="badge seta ${r.nps >= m ? 'good' : 'bad'}" title="NPS ${fmt(r.nps)} menos o objetivo ${m} = ${sinal(r.nps - m)}">${icon(r.nps >= m ? 'arrowUp' : 'arrowDown')}${sinal(r.nps - m)} vs objetivo</span>`}</div>
        ${r ? `<div class="val"><b class="num">${fmt(r.nps)}</b><span class="muted">NPS · ${fmt(r.total)} respostas</span>${info(`NPS da ${b.name}`, `NPS = ${fmt(r.pctP, 1)}% promotores − ${fmt(r.pctD, 1)}% detratores = ${fmt(r.nps)}. Das ${fmt(r.total)} respostas: ${fmt(r.d)} detratores (0 a 6), ${fmt(r.n)} neutros (7 e 8) e ${fmt(r.p)} promotores (9 e 10). Nota média ${fmt(r.media, 1)} em 10. ${m == null ? 'Objetivo n/a.' : `Objetivo ${m}: ${r.nps >= m ? `${fmt(r.nps - m)} pontos acima` : `${fmt(m - r.nps)} pontos abaixo`}.`} Período do Excel: ${formatarPeriodo(rec.data.periodo)}. Vem da tab NPS da marca.`)}</div>
          <div class="compo" style="height:10px" aria-hidden="true"><div class="d" style="flex:${r.pctD}"></div><div class="n" style="flex:${r.pctN}"></div><div class="p" style="flex:${r.pctP}"></div></div>
          <div class="ov-dnp num"><span><i class="d"></i>Detratores ${fmt(r.pctD)}%</span><span><i class="n"></i>Neutros ${fmt(r.pctN)}%</span><span><i class="p"></i>Promotores ${fmt(r.pctP)}%</span></div>
          <div class="ov-info">
            <span>${icon('calendar')}<b>${esc(formatarPeriodo(rec.data.periodo))}</b></span>
            <span>${icon('star')}Nota média NPS <b class="num">${fmt(r.media, 1)}</b> / 10</span>
          </div>
          ${r.total < LIMITES.poucasRespostas ? `<div class="badge mid">Poucas respostas ${def('amostra')}</div>` : ''}
          ${rec.exemplo ? '<div class="muted">Dados de exemplo</div>' : ''}`
        : `<div class="wait">${vivas ? 'A aguardar dados da tab NPS' : 'NPS ainda sem acesso'}</div>`}
      </div>`).join('')}
    </div>
    <section class="card" aria-labelledby="h-ov">
      <div class="card-head"><h3 id="h-ov">NPS vs objetivo por marca ${info('NPS vs objetivo por marca', `Duas barras por marca. A da esquerda é o NPS da tab NPS da marca: verde se está no objetivo ou acima, vermelha se está abaixo. A da direita, cinzenta, é o objetivo definido em Editar objetivos. O eixo vai de −100 a 100, com a linha do 0 a cheio. ${dados.filter(d => !d.r).length ? `Sem Excel de NPS, só aparece o objetivo: ${dados.filter(d => !d.r).map(d => d.b.name).join(', ')}.` : ''} Passa o rato por uma marca para ver os dois valores.`)}</h3>
        <div class="legend" style="margin:0 0 0 auto"><span><i style="background:${CORES.pro}"></i>NPS no objetivo ou acima</span><span><i style="background:${CORES.det}"></i>NPS abaixo do objetivo</span><span><i style="background:${CORES.meta}"></i>Objetivo</span>${dados.some(d => d.m == null) ? `<span><i style="background:${CORES.sem}"></i>Objetivo n/a</span>` : ''}</div></div>
      <div id="ch-ov" class="chart"></div>
      <div class="ov-eixo" id="ov-eixo" aria-hidden="true">${BRANDS.map(b => `<span>${esc(b.name)}</span>`).join('')}</div>
    </section>`;
}

// Logótipo de cada marca dentro da barra do NPS (círculo branco), e a linha de nomes alinhada com as barras
const OV_GRID = { left: 52, right: 16, top: 30, bottom: 8 };
function logosNasBarras(g, dados) {
  if (g.isDisposed()) return;
  const el = g.getDom();
  if (!el || !el.isConnected) return;
  const e = document.getElementById('ov-eixo');
  if (e) { e.style.marginLeft = `${OV_GRID.left}px`; e.style.width = `${el.clientWidth - OV_GRID.left - OV_GRID.right}px`; }
  el.querySelectorAll('.ov-bar-logo').forEach(n => n.remove());
  // Posição real de cada barra de NPS (centro e largura), para o logo ficar mesmo ao meio
  const dadosNps = g.getModel?.().getSeriesByIndex(0)?.getData();
  dados.forEach((d, i) => {
    if (!d.r) return;
    const [x, yTopo] = g.convertToPixel({ gridIndex: 0 }, [i, d.r.nps]);
    const [, yZero] = g.convertToPixel({ gridIndex: 0 }, [i, 0]);
    const alt = Math.abs(yZero - yTopo);
    const lay = dadosNps?.getItemLayout(i);
    const larg = lay ? Math.abs(lay.width) : 40;
    const centro = lay ? lay.x + lay.width / 2 : x;
    const neg = d.r.nps < 0;
    // Dentro da barra quando cabe; com NPS negativo fica junto à linha do zero, por baixo
    let tam = Math.round(Math.min(larg - 10, 56, alt - 12)), topo;
    if (tam >= 18) topo = neg ? yZero + 8 : yZero - tam - 8;
    else {
      // Barra pequena: o logo fica fora, do lado vazio (por baixo do zero, ou por baixo da ponta da barra negativa)
      tam = Math.round(Math.min(larg - 10, 40));
      if (tam < 18) return;
      topo = (neg ? yTopo : yZero) + 8;
    }
    const s = document.createElement('span');
    s.className = 'ov-bar-logo';
    s.innerHTML = logo(d.b.icon);
    Object.assign(s.style, { width: `${tam}px`, height: `${tam}px`, padding: `${Math.round(tam * 0.18)}px`, left: `${Math.round(centro - tam / 2)}px`, top: `${Math.round(topo)}px` });
    el.appendChild(s);
  });
}

export function montarOverview() {
  const dados = BRANDS.map(b => { const rec = store.get(b.id, 'nps'); return { b, r: rec?.data.contagens ? resumoNps(rec.data.contagens) : null, m: meta(b.id) }; });
  // Duas barras por marca: NPS (verde no objetivo ou acima, vermelho abaixo) e objetivo (cinzento claro), lado a lado
  const g = desenhar(document.getElementById('ch-ov'), junta(base(GROUP), {
    grid: { ...OV_GRID },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(0,0,0,.035)' } }, formatter: p => { const d = dados[p[0].dataIndex];
      const linha = (cor, rot, v) => `<div class="ov-tt-l"><i style="background:${cor}"></i>${rot}<b>${v == null ? 'sem dados' : fmt(v)}</b></div>`;
      return `<div class="ov-tt"><div class="ov-tt-t">${esc(d.b.name)}</div>${linha(d.r ? corMeta(d.r.nps, d.m) : CORES.meta, 'NPS', d.r ? d.r.nps : null)}${d.m == null ? '<div class="ov-tt-l"><i style="background:#fff;border:1px solid #ccc"></i>Objetivo<b>objetivo n/a</b></div>' : linha(CORES.meta, 'Objetivo', d.m)}</div>`; } },
    // Os nomes saem do eixo e vão para a linha HTML #ov-eixo
    xAxis: { type: 'category', data: dados.map(d => d.b.name), ...EIXO_CAT, axisLabel: { show: false } },
    yAxis: { type: 'value', min: -100, max: 100, interval: 20, ...EIXO_VAL },
    series: [
      { name: 'NPS', type: 'bar', barGap: '8%', barWidth: '31%',
        data: dados.map(d => ({ value: d.r ? d.r.nps : null, itemStyle: { color: comBrilho(d.r ? corMeta(d.r.nps, d.m) : CORES.meta), borderRadius: [10, 10, 4, 4] } })),
        label: { show: true, position: 'top', distance: 6, color: '#1a1a1a', fontSize: 12, fontWeight: 700, formatter: p => (p.value == null ? '' : fmt(p.value)) },
        markLine: { symbol: 'none', silent: true, label: { show: false }, lineStyle: { color: '#9a9a9a', type: 'solid', width: 1 }, data: [{ yAxis: 0 }] } },
      { name: 'Objetivo', type: 'bar', barWidth: '31%',
        data: dados.map(d => ({ value: d.m, itemStyle: { color: comBrilho(CORES.meta), borderRadius: [10, 10, 4, 4] } })),
        label: { show: true, position: 'top', distance: 6, color: '#5f5f5f', fontSize: 12, fontWeight: 700, formatter: p => (p.value == null ? '' : fmt(p.value)) } },
    ],
  }), 400);
  if (!g) return;
  const pos = () => logosNasBarras(g, dados);
  g.on('finished', pos);
  g.on('rendered', () => requestAnimationFrame(pos));
}
