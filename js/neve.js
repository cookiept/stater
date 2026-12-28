// Modo neve: flocos a cair por cima da página, que se acumulam no fundo do ecrã. Arrastar a neve
// do chão faz uma bola que cresce enquanto rola; pôr bolas umas em cima das outras faz um boneco
// de neve. Tudo num canvas por cima da página, que não apanha cliques fora da neve.
import { pref } from './store.js?v=20261228-100140';

const COL = 4;            // largura de cada coluna de neve no chão (px)
const MAX = 34;           // altura máxima da neve no chão (px)
const INICIO = 16;        // neve que já está no chão quando a página abre
const QTD = 45;           // flocos a cair ao mesmo tempo
const RAIO_RATO = 90;     // alcance do "sopro" do rato nos flocos
const R_MIN = 7, R_MAX = 62, MAX_BOLAS = 9;

let cv, c, flocos = [], chao = new Float32Array(0), bolas = [], ligado = false, raf = 0, ultimo = 0, t = 0;
const rato = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };
let arrasto = null, engolir = false; // arrasto: { modo: 'rolar' | 'levar', bola, dx, dy }

// A neve só cai na área de conteúdo, nunca na barra lateral
let esq = 0;
const margemEsq = () => { const sb = document.getElementById('sidebar'); const r = sb?.getBoundingClientRect(); return r && r.width && r.height > innerHeight / 2 ? Math.max(0, r.right) : 0; };

const novoFloco = (topo = false) => {
  const r = 1.6 + Math.random() ** 2 * 3;
  return { x: esq + Math.random() * (innerWidth - esq), y: topo ? -10 - Math.random() * 40 : Math.random() * innerHeight, vx: 0, vy: 20 + r * 12, r, ph: Math.random() * 6.28 };
};

function tamanho() {
  const dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // o chão cobre a largura toda do ecrã; mantém a neve que já havia
  const n = Math.ceil(innerWidth / COL) + 1;
  if (chao.length !== n) {
    const novo = new Float32Array(n);
    for (let i = 0; i < n; i++) novo[i] = i < chao.length ? chao[i] : INICIO * (0.75 + Math.random() * 0.5);
    chao = novo;
  }
}

const alvo = () => Math.round(QTD * Math.min(1.6, innerWidth / 1400));

// ---------- Chão ----------
const coluna = x => Math.max(0, Math.min(chao.length - 1, Math.floor(x / COL)));
const limite = i => (i * COL < esq + 6 ? 0 : MAX);
function alturaChao(x) {
  const f = x / COL - 0.5, i = Math.max(0, Math.min(chao.length - 2, Math.floor(f))), k = Math.max(0, Math.min(1, f - i));
  return chao[i] * (1 - k) + chao[i + 1] * k;
}
const topoChao = x => innerHeight - alturaChao(x);

function juntarChao(i, qtd) {
  for (let passo = 0; passo < 8; passo++) {
    const lim = limite(i);
    if (chao[i] + qtd <= lim) { chao[i] += qtd; return; }
    if (lim > 0 && chao[i] < lim) { qtd -= lim - chao[i]; chao[i] = lim; }
    const e = i > 0 ? chao[i - 1] : Infinity, d = i < chao.length - 1 ? chao[i + 1] : Infinity;
    if (Math.min(e, d) >= chao[i]) return;
    i = e < d ? i - 1 : i + 1;
  }
}
// a neve escorrega quando há degraus grandes
function assentarChao() {
  for (let i = 0; i < chao.length - 1; i++) {
    const dif = chao[i] - chao[i + 1];
    if (Math.abs(dif) > 1.4) { const q = dif * 0.22; chao[i] -= q; chao[i + 1] += q; }
  }
  for (let i = 0; i < chao.length; i++) chao[i] = Math.min(chao[i], limite(i));
}

// ---------- Bolas e bonecos ----------
const novaBola = (x, r) => ({ x, y: topoChao(x) - r, r, vy: 0, rot: 0, base: null, ox: 0, pintas: Array.from({ length: 7 }, () => [Math.random() * 6.28, 0.35 + Math.random() * 0.5, 0.5 + Math.random()]) });
const acima = b => bolas.find(o => o.base === b);
const fundoDe = b => { while (b.base) b = b.base; return b; };
const daqui = b => { const l = [b]; let o; while ((o = acima(l[l.length - 1]))) l.push(o); return l; }; // b e as de cima
const pilha = b => daqui(fundoDe(b));
const encosta = (cima, baixo) => baixo.y - baixo.r - cima.r * 0.78;

function bolaEm(x, y) {
  for (let k = bolas.length - 1; k >= 0; k--) { const b = bolas[k]; if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b; }
  return null;
}
const emCimaDaNeve = (x, y) => x > esq && alturaChao(x) > 3 && y >= topoChao(x) - 6;

function moverBolas(dt) {
  const levadas = arrasto?.modo === 'levar' ? new Set(daqui(arrasto.bola)) : new Set();
  for (const f of bolas.filter(b => !b.base)) {
    for (const b of daqui(f)) {
      if (levadas.has(b)) continue;
      if (b.base) { b.x = b.base.x + b.ox; b.y = encosta(b, b.base); b.vy = 0; continue; }
      if (arrasto?.bola === b) continue; // a rolar
      const chaoY = topoChao(b.x) - b.r * 0.92; // fica um pouco enterrada na neve
      if (b.y < chaoY) { b.vy = Math.min(b.vy + 1400 * dt, 900); b.y = Math.min(chaoY, b.y + b.vy * dt); } else { b.y = chaoY; b.vy = 0; }
    }
  }
  // a bola levada segue o rato; as de cima vão com ela
  if (levadas.size) for (const b of daqui(arrasto.bola)) {
    if (b === arrasto.bola) { b.x = rato.x - arrasto.dx; b.y = rato.y - arrasto.dy; } else { b.x = b.base.x + b.ox; b.y = encosta(b, b.base); }
  }
}

// rolar: a bola segue o rato pelo chão e apanha a neve por onde passa
function rolar() {
  const b = arrasto.bola, x = Math.max(esq + b.r, Math.min(innerWidth - b.r, rato.x));
  const dx = x - b.x;
  if (Math.abs(dx) >= 0.1) {
    const passos = Math.ceil(Math.abs(dx) / 2);
    for (let p = 0; p < passos; p++) {
      b.x += dx / passos; b.rot += dx / passos / b.r;
      let area = Math.PI * b.r * b.r;
      for (let i = coluna(b.x - b.r * 0.6), i1 = coluna(b.x + b.r * 0.6); i <= i1; i++) { const q = Math.min(chao[i], 0.16); chao[i] -= q; area += q * COL * 4.5; }
      b.r = Math.min(R_MAX, Math.sqrt(area / Math.PI));
    }
  }
  b.y = topoChao(b.x) - b.r * 0.92;
}

// ---------- Rato ----------
function baixar(e) {
  if (e.button !== 0 || !ligado) return;
  const x = e.clientX, y = e.clientY, b = bolaEm(x, y);
  if (b) {
    // a bola de baixo leva o boneco todo; uma de cima sai do boneco (com as que tem por cima)
    b.base = null;
    arrasto = { modo: 'levar', bola: b, dx: x - b.x, dy: y - b.y };
  } else if (emCimaDaNeve(x, y) && bolas.length < MAX_BOLAS) {
    const nb = novaBola(x, R_MIN);
    for (let i = coluna(x - 8); i <= coluna(x + 8); i++) chao[i] = Math.max(0, chao[i] - 1.5);
    bolas.push(nb);
    arrasto = { modo: 'rolar', bola: nb };
  } else return;
  e.preventDefault(); e.stopPropagation();
  document.documentElement.classList.add('neve-agarrar');
  addEventListener('pointerup', largar, true);
  addEventListener('pointercancel', largar, true);
}

function largar() {
  removeEventListener('pointerup', largar, true);
  removeEventListener('pointercancel', largar, true);
  document.documentElement.classList.remove('neve-agarrar');
  if (!arrasto) return;
  const b = arrasto.bola;
  if (arrasto.modo === 'levar') {
    // largada por cima de outra bola: fica em cima dela e o boneco cresce
    const minhas = new Set(daqui(b));
    const base = bolas.filter(o => !minhas.has(o) && !acima(o) && Math.abs(o.x - b.x) < o.r * 0.8 + 6 && b.y < o.y + o.r * 0.3).sort((p, q) => q.r - p.r)[0];
    if (base) { b.base = base; b.ox = Math.max(-base.r * 0.25, Math.min(base.r * 0.25, b.x - base.x)); b.vy = 0; }
  }
  arrasto = null;
  // o clique que vem a seguir ao largar não chega à página
  engolir = true; setTimeout(() => { engolir = false; }, 0);
}
const engolirClique = e => { if (engolir) { e.preventDefault(); e.stopPropagation(); engolir = false; } };

const mexer = e => {
  const agora = performance.now(), dt = Math.max(8, agora - rato.t) / 1000;
  if (rato.x > -900) { rato.vx = (e.clientX - rato.x) / dt; rato.vy = (e.clientY - rato.y) / dt; }
  rato.x = e.clientX; rato.y = e.clientY; rato.t = agora;
  if (!arrasto) document.documentElement.classList.toggle('neve-mao', !!bolaEm(rato.x, rato.y) || emCimaDaNeve(rato.x, rato.y));
};
const sair = () => { if (!arrasto) { rato.x = rato.y = -999; rato.vx = rato.vy = 0; } };

// ---------- Ciclo ----------
function passo(agora) {
  raf = requestAnimationFrame(passo);
  const dt = Math.min(0.05, (agora - (ultimo || agora)) / 1000);
  ultimo = agora; t += dt;
  esq = margemEsq();
  rato.vx *= 0.85; rato.vy *= 0.85;
  const vento = Math.sin(t * 0.13) * 14 + Math.sin(t * 0.41) * 6;
  const falta = alvo() - flocos.length;
  for (let k = 0; k < Math.min(falta, 3); k++) flocos.push(novoFloco(true));

  const vivos = [];
  for (const f of flocos) {
    const terminal = 18 + f.r * 13;
    f.vy += (terminal - f.vy) * 2 * dt;
    const alvoVx = vento + Math.sin(t * 1.3 + f.ph) * 10 * (3 / (f.r + 1));
    f.vx += (alvoVx - f.vx) * 1.5 * dt;
    const dx = f.x - rato.x, dy = f.y - rato.y, d = Math.hypot(dx, dy);
    if (d < RAIO_RATO && d > 0.1) {
      const k = (1 - d / RAIO_RATO) ** 2;
      f.vx += ((dx / d) * 120 * k + (rato.vx - f.vx) * 4 * k) * dt;
      f.vy += ((dy / d) * 120 * k + (rato.vy - f.vy) * 4 * k) * dt;
    }
    const v = Math.hypot(f.vx, f.vy);
    if (v > 260) { f.vx *= 260 / v; f.vy *= 260 / v; }
    f.x += f.vx * dt; f.y += f.vy * dt;
    if (f.x < esq - 30 || f.x > innerWidth + 30 || bolas.some(b => Math.hypot(f.x - b.x, f.y - b.y) < b.r)) { vivos.push(novoFloco(true)); continue; }
    if (f.y >= topoChao(f.x)) { if (f.x > esq) juntarChao(coluna(f.x), f.r * 0.9); vivos.push(novoFloco(true)); continue; }
    vivos.push(f);
  }
  flocos = vivos;
  if (arrasto?.modo === 'rolar') rolar();
  assentarChao();
  moverBolas(dt);
  desenhar();
}

// ---------- Desenho ----------
const SOMBRA = 'rgba(40,70,110,.25)', TRACO = 'rgba(140,175,210,.75)';
function desenharChao() {
  const n = chao.length, y = i => innerHeight - chao[i];
  c.beginPath();
  c.moveTo(0, innerHeight + 2); c.lineTo(0, y(0));
  for (let i = 0; i < n - 1; i++) { const x0 = i * COL + COL / 2; c.quadraticCurveTo(x0, y(i), x0 + COL / 2, (y(i) + y(i + 1)) / 2); }
  c.lineTo(innerWidth, y(n - 1)); c.lineTo(innerWidth, innerHeight + 2); c.closePath();
  c.fillStyle = '#ffffff';
  c.shadowColor = SOMBRA; c.shadowBlur = 8; c.shadowOffsetY = -1;
  c.fill();
  c.shadowColor = 'transparent'; c.shadowOffsetY = 0;
  c.strokeStyle = TRACO; c.lineWidth = 1.1; c.stroke();
}

function desenharBola(b) {
  c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  const g = c.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#f4f8fc'); g.addColorStop(1, '#dce8f3');
  c.fillStyle = g;
  c.shadowColor = SOMBRA; c.shadowBlur = 8; c.shadowOffsetY = 2;
  c.fill();
  c.shadowColor = 'transparent'; c.shadowOffsetY = 0;
  c.strokeStyle = TRACO; c.lineWidth = 1.1; c.stroke();
  // pintas suaves que rodam quando a bola rola
  c.fillStyle = 'rgba(150,180,210,.28)';
  for (const [a, d, s] of b.pintas) { const ang = a + b.rot; c.beginPath(); c.arc(b.x + Math.cos(ang) * b.r * d, b.y + Math.sin(ang) * b.r * d, Math.max(0.8, b.r * 0.045 * s), 0, Math.PI * 2); c.fill(); }
}

// boneco: cara na bola de cima; com 3 bolas ganha botões, braços, cachecol e chapéu
function desenharBoneco(l) {
  const topo = l[l.length - 1], r = topo.r;
  const carvao = (x, y, s) => { c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fillStyle = '#2b2f36'; c.fill(); };
  if (l.length >= 3) {
    const m = l[l.length - 2];
    c.strokeStyle = '#7a5230'; c.lineWidth = Math.max(1.6, m.r * 0.07); c.lineCap = 'round';
    for (const s of [-1, 1]) {
      const x0 = m.x + s * m.r * 0.85, y0 = m.y - m.r * 0.15, x1 = x0 + s * m.r * 0.9, y1 = y0 - m.r * 0.55;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
      c.moveTo(x0 + s * m.r * 0.55, y0 - m.r * 0.33); c.lineTo(x0 + s * m.r * 0.6, y0 - m.r * 0.6); c.stroke();
    }
    for (const k of [-0.35, 0.05, 0.45]) carvao(m.x + m.r * 0.04, m.y + m.r * k, Math.max(1.4, m.r * 0.08));
    c.fillStyle = '#e2473a';
    c.beginPath(); c.ellipse(topo.x, topo.y + r * 0.86, r * 0.82, r * 0.2, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.roundRect(topo.x + r * 0.25, topo.y + r * 0.9, r * 0.24, r * 0.75, r * 0.08); c.fill();
  }
  carvao(topo.x - r * 0.3, topo.y - r * 0.22, Math.max(1.4, r * 0.1));
  carvao(topo.x + r * 0.3, topo.y - r * 0.22, Math.max(1.4, r * 0.1));
  c.fillStyle = '#f08a24';
  c.beginPath(); c.moveTo(topo.x - r * 0.02, topo.y - r * 0.08); c.lineTo(topo.x + r * 0.6, topo.y + r * 0.05); c.lineTo(topo.x - r * 0.02, topo.y + r * 0.12); c.closePath(); c.fill();
  for (let k = 0; k < 5; k++) { const a = Math.PI * (0.25 + k * 0.125); carvao(topo.x + Math.cos(a) * r * 0.5, topo.y + r * 0.05 + Math.sin(a) * r * 0.42, Math.max(1, r * 0.055)); }
  if (l.length >= 3) {
    c.fillStyle = '#2b2f36';
    c.fillRect(topo.x - r * 0.75, topo.y - r * 0.85, r * 1.5, r * 0.14);
    c.fillRect(topo.x - r * 0.48, topo.y - r * 1.55, r * 0.96, r * 0.72);
    c.fillStyle = '#e2473a'; c.fillRect(topo.x - r * 0.48, topo.y - r * 1.0, r * 0.96, r * 0.13);
  }
}

function desenhar() {
  c.clearRect(0, 0, innerWidth, innerHeight);
  c.save();
  c.beginPath(); c.rect(esq, 0, innerWidth - esq, innerHeight); c.clip();
  for (const f of flocos) {
    c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.shadowColor = 'rgba(60,95,135,.55)'; c.shadowBlur = 3;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(120,155,190,.55)'; c.lineWidth = 0.8; c.stroke();
  }
  c.shadowColor = 'transparent';
  desenharChao();
  for (const f of bolas.filter(b => !b.base)) {
    const l = daqui(f);
    for (const b of l) desenharBola(b);
    if (l.length >= 2) desenharBoneco(l);
  }
  c.restore();
}

const visivel = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (ligado && !raf) { ultimo = 0; raf = requestAnimationFrame(passo); } };
const fimArrasto = () => { if (arrasto) largar(); };

export function ligarNeve() {
  const quer = pref('neve') && !pref('menosAnimacao');
  if (quer === ligado) return;
  ligado = quer;
  if (ligado) {
    cv = document.createElement('canvas');
    cv.className = 'neve';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    c = cv.getContext('2d');
    esq = margemEsq();
    tamanho();
    flocos = Array.from({ length: alvo() }, () => novoFloco());
    addEventListener('resize', tamanho);
    addEventListener('pointermove', mexer, { passive: true });
    addEventListener('pointerdown', baixar, true);
    addEventListener('click', engolirClique, true);
    addEventListener('blur', fimArrasto);
    document.addEventListener('pointerleave', sair);
    document.addEventListener('visibilitychange', visivel);
    raf = requestAnimationFrame(passo);
  } else {
    cancelAnimationFrame(raf); raf = 0;
    removeEventListener('resize', tamanho);
    removeEventListener('pointermove', mexer);
    removeEventListener('pointerdown', baixar, true);
    removeEventListener('click', engolirClique, true);
    removeEventListener('blur', fimArrasto);
    document.removeEventListener('pointerleave', sair);
    document.removeEventListener('visibilitychange', visivel);
    document.documentElement.classList.remove('neve-mao', 'neve-agarrar');
    cv?.remove(); cv = null; flocos = []; bolas = []; chao = new Float32Array(0); arrasto = null;
  }
}
