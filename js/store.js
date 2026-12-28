// Tudo o que o Stater guarda no browser (localStorage). Nada sai do computador.
import { brandById } from './brands.js?v=20261228-112003';

const chave = (b, t) => `stater:v1:${b}:${t}`;

// Dados de cada tab: { fileName, savedAt, data, exemplo? }
export const store = {
  get(b, t) { try { return JSON.parse(localStorage.getItem(chave(b, t))); } catch { return null; } },
  set(b, t, v) { localStorage.setItem(chave(b, t), JSON.stringify(v)); },
  del(b, t) { localStorage.removeItem(chave(b, t)); },
};

// Tabs com touchpoints: o escolhido vale para todas as tabs da marca. A tab passa a ter um id próprio por
// touchpoint, por isso cada um guarda os seus ficheiros.
const chaveTp = b => `stater:v1:ui:touchpoint:${b}`;
export const guardarTouchpoint = (b, id) => { try { localStorage.setItem(chaveTp(b), id); } catch { /* sem espaço */ } };
export function comTouchpoint(b, tab) {
  if (!tab?.touchpoints) return tab;
  // "Todos" só existe quando 2 ou mais touchpoints têm esta pergunta
  const com = tab.touchpoints.filter(x => !x.sem);
  const todos = { id: 'todos', nome: 'Todos', junta: true, excels: com.reduce((a, x) => a + (x.excels || 1), 0) };
  const opcoesTp = com.length > 1 ? [todos, ...tab.touchpoints] : tab.touchpoints;
  const tp = opcoesTp.find(x => x.id === localStorage.getItem(chaveTp(b))) || tab.touchpoints[0];
  return { ...tab, base: tab.id, id: `${tab.id}.${tp.id}`, tp, opcoesTp, excels: tp.excels ?? tab.excels };
}
// Dados da tab aberta. "Todos" não guarda ficheiros: junta os de cada touchpoint
const chaveVista = (b, t) => `stater:v1:ui:vista:${b}:${t}`;
export const guardarVistaTodos = (b, tab, sel) => { try { localStorage.setItem(chaveVista(b, tab.id), sel); } catch { /* sem espaço */ } };
export function dadosTab(b, tab) {
  if (!tab.tp?.junta) return store.get(b, tab.id);
  const touchpoints = tab.touchpoints.map(x => ({ nome: x.nome, rec: store.get(b, `${tab.base}.${x.id}`) })).filter(x => x.rec);
  if (!touchpoints.length) return null;
  return {
    savedAt: touchpoints.map(x => x.rec.savedAt).sort().pop(), exemplo: touchpoints.some(x => x.rec.exemplo),
    data: { touchpoints, faltam: tab.touchpoints.filter(x => !x.sem && !touchpoints.some(y => y.nome === x.nome)).map(x => x.nome), sel: localStorage.getItem(chaveVista(b, tab.id)) },
  };
}
export const nomeCompleto = tab => (tab.tp ? `${tab.name} - ${tab.tp.nome}` : tab.name);
export const temDados = (b, t) => (t.touchpoints ? t.touchpoints.some(x => store.get(b, `${t.id}.${x.id}`)) : !!store.get(b, t.id));

// Objetivo de NPS de cada marca (definido na Overview)
export const meta = id => {
  const g = localStorage.getItem(`stater:v1:meta:${id}`);
  if (g === 'nenhum') return null; // marca sem objetivo definido
  const v = parseInt(g, 10);
  return Number.isFinite(v) ? v : (brandById(id)?.target ?? 60);
};
export const dataMetas = () => localStorage.getItem('stater:v1:meta-data');
export function guardarMetas(valores) {
  for (const [id, v] of Object.entries(valores)) {
    // Campo vazio = sem objetivo definido
    if (String(v).trim() === '') { localStorage.setItem(`stater:v1:meta:${id}`, 'nenhum'); continue; }
    const n = Math.max(-100, Math.min(100, parseInt(v, 10)));
    if (Number.isFinite(n)) localStorage.setItem(`stater:v1:meta:${id}`, String(n));
  }
  localStorage.setItem('stater:v1:meta-data', new Date().toISOString());
}

// Marcas com a lista de tabs aberta no menu lateral
const CHAVE_ABERTAS = 'stater:v1:ui:abertas';
export const abertas = new Set((() => { try { return JSON.parse(localStorage.getItem(CHAVE_ABERTAS)) || []; } catch { return []; } })());
export const guardarAbertas = () => { try { localStorage.setItem(CHAVE_ABERTAS, JSON.stringify([...abertas])); } catch { /* browser sem espaço ou bloqueado */ } };

// Ordem dos gráficos e tabelas de cada tab (escolhida ao arrastar). Lista de ids dos cartões.
const chaveOrdem = (b, t) => `stater:v1:ui:ordem:${b}:${t}`;
export const ordem = (b, t) => { try { return JSON.parse(localStorage.getItem(chaveOrdem(b, t))) || []; } catch { return []; } };
export const guardarOrdem = (b, t, lista) => { try { if (lista) localStorage.setItem(chaveOrdem(b, t), JSON.stringify(lista)); else localStorage.removeItem(chaveOrdem(b, t)); } catch { /* sem espaço */ } };

// Definições (página Definições). Valores guardados como JSON.
const PREF_PADRAO = { neve: true, neveAcumula: true, menosAnimacao: false, tema: 'claro', compacto: false };
export const pref = k => { try { const v = localStorage.getItem(`stater:v1:pref:${k}`); return v == null ? PREF_PADRAO[k] : JSON.parse(v); } catch { return PREF_PADRAO[k]; } };
export const guardarPref = (k, v) => { try { localStorage.setItem(`stater:v1:pref:${k}`, JSON.stringify(v)); } catch { /* sem espaço */ } };

// Tema (claro / escuro) e modo compacto: atributos no <html> que o CSS usa
export function aplicarAparencia() {
  // quem tinha "Sistema" fica com o tema que o computador tem agora
  if (pref('tema') === 'sistema') guardarPref('tema', matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
  const escuro = pref('tema') === 'escuro';
  document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
  document.documentElement.toggleAttribute('data-compacto', !!pref('compacto'));
  return escuro;
}
