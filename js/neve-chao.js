// Neve no fundo do ecrã: uma manta que já lá está quando a página abre e que os flocos vão repondo.
// As bolas (neve-bolas.js) raspam-na e voltam a juntá-la em montes; o vento leva o pó dos picos.
export const COL = 4;     // largura de cada coluna de neve acumulada (px)
const MAX = 22;           // altura da manta de neve (px); os montes feitos com bolas podem passar
const MONTE = 78;         // altura máxima de um monte (px)
const PAREDE = 9;         // degrau máximo entre colunas: a neve compacta aguenta paredes inclinadas

let pedacos = [], chao = null; // chao: { el, cv, ctx, h: altura por coluna, fase, x, y, w }

// Ondas suaves com um ponto de partida diferente de cada vez (0 a 1)
const onda = (x, f) => 0.5 + 0.25 * Math.sin(x * 0.021 + f) + 0.17 * Math.sin(x * 0.047 + f * 2.3) + 0.08 * Math.sin(x * 0.13 + f * 4.1);

// O chão vai da barra lateral à ponta direita do ecrã; se a largura mudar, a neve é reposta
export function prepararChao(esq) {
  const x = esq, w = innerWidth - esq, n = Math.ceil(w / COL);
  if (!chao) {
    const el = document.createElement('canvas');
    el.className = 'neve-chao'; el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    chao = { cv: el, ctx: el.getContext('2d'), h: new Float32Array(0), fase: Math.random() * 50 };
  }
  if (chao.h.length !== n) chao.h = Float32Array.from({ length: n }, (_, i) => MAX * (0.5 + 0.5 * onda(i * COL, chao.fase)));
  chao.x = x; chao.y = innerHeight; chao.w = w;
  return chao;
}

const colDe = (s, x) => Math.max(0, Math.min(s.h.length - 1, Math.floor((x - s.x) / COL)));

export function altura(s, x) {
  const h = s.h, f = (x - s.x) / COL - 0.5, i = Math.max(0, Math.min(h.length - 2, Math.floor(f))), k = Math.max(0, Math.min(1, f - i));
  return h[i] * (1 - k) + h[i + 1] * k;
}
export const topo = (s, x) => s.y - altura(s, x);

// Junta neve (area em px²) num monte redondo à volta de x
export function juntarMonte(s, x, area, meia) {
  const i0 = colDe(s, x - meia), i1 = colDe(s, x + meia), pesos = [];
  let soma = 0;
  for (let i = i0; i <= i1; i++) { const d = (s.x + i * COL + COL / 2 - x) / meia, p = Math.abs(d) < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0; pesos.push(p); soma += p; }
  if (soma) for (let i = i0; i <= i1; i++) s.h[i] = Math.min(MONTE, s.h[i] + area / COL * pesos[i - i0] / soma);
}

// Tira a neve por onde a bola passa e devolve quanta tirou (px²). Ficam uns restos agarrados ao chão.
export function raspar(s, x, meia, dist, parte) {
  const h = s.h;
  let area = 0;
  for (let i = colDe(s, x - meia), i1 = colDe(s, x + meia); i <= i1; i++) {
    const resto = 0.9 + Math.max(0, onda(i * COL * 2.6, s.fase) - 0.72) * 12;
    const q = Math.min(Math.max(0, h[i] - resto), Math.max(0.8, h[i] * 0.13) * dist) * parte;
    h[i] -= q; area += q * COL;
  }
  return area;
}

// Um floco que chega à neve fica nela
export function flocoNoChao(s, f, yAntes) {
  if (f.x < s.x || f.x > s.x + s.w) return false;
  const y = topo(s, f.x);
  if (yAntes > y || f.y < y) return false;
  const h = s.h, i = colDe(s, f.x);
  for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < h.length && h[j] < MAX) h[j] = Math.min(MAX, h[j] + f.r * 0.75 * (1 - Math.abs(k) / 4)); }
  return true;
}

// Paredes demasiado inclinadas desabam até ao ângulo que a neve aguenta
function assentar(s) {
  const h = s.h;
  for (let i = 0; i < h.length - 1; i++) {
    const dif = h[i] - h[i + 1], a = Math.abs(dif);
    if (a > PAREDE) { const q = Math.sign(dif) * (a - PAREDE) * 0.25; h[i] -= q; h[i + 1] += q; }
  }
}

// ---------- Pedaços soltos: torrões, pó levado pelo vento e a cenoura do boneco ----------
function pedaco(x, y, vx, vy, r, tipo = 'neve') {
  if (pedacos.length > 220) return;
  pedacos.push({ x, y, vx, vy, r, tipo, vida: tipo === 'po' ? 0.7 + Math.random() * 0.8 : 9, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9, forma: Array.from({ length: 7 }, () => 0.7 + Math.random() * 0.45) });
}
// Torrões que saltam para os dois lados quando algo se desfaz
export function salpicar(x, y, larg, n, forca = 1) {
  for (let k = 0; k < n; k++) {
    const lado = k % 2 ? 1 : -1;
    pedaco(x + lado * larg * (0.6 + Math.random() * 0.5), y + (Math.random() - 0.5) * larg, lado * (30 + Math.random() * 170) * forca, (-190 * Math.random() - 10) * forca, 0.9 + Math.random() ** 2 * 3.2);
  }
}
export const cenoura = (x, y, r) => pedaco(x, y, 60, -60, r, 'cenoura');

// O vento sopra por rajadas e leva pó do topo dos montes altos
function vento(s, t) {
  const h = s.h, rajada = Math.sin(t * 0.55 + s.fase) + Math.sin(t * 1.7) * 0.4;
  if (rajada < 0.35) return;
  for (let i = 3; i < h.length - 4; i++) {
    if (h[i] < MAX + 7 || h[i] < h[i - 1] || h[i] < h[i + 1] || Math.random() > 0.3 * rajada) continue;
    h[i] -= 0.12;
    pedaco(s.x + i * COL + Math.random() * 6, s.y - h[i] + Math.random() * 5, 35 + Math.random() * 70 * rajada, -14 + Math.random() * 26, 0.6 + Math.random() * 0.8, 'po');
  }
}

function moverPedacos(s, dt) {
  pedacos = pedacos.filter(p => {
    const yAntes = p.y;
    p.vida -= dt; p.rot += p.vr * dt;
    if (p.tipo === 'po') p.vy += 22 * dt; else { p.vy = Math.min(p.vy + 900 * dt, 900); p.vx *= 1 - 0.6 * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.vida <= 0 || p.y > innerHeight + 20) return false;
    const y = topo(s, p.x);
    if (p.x >= s.x && p.vy > 0 && yAntes <= y && p.y >= y) { if (p.tipo === 'neve') juntarMonte(s, p.x, Math.PI * p.r * p.r, Math.max(8, p.r * 2.4)); return false; }
    return true;
  });
}

export function desenharPedacos(c) {
  for (const p of pedacos) {
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
    if (p.tipo === 'cenoura') { c.fillStyle = '#ec7a3c'; c.beginPath(); c.moveTo(-p.r * 0.5, -p.r * 0.28); c.lineTo(p.r, 0); c.lineTo(-p.r * 0.5, p.r * 0.28); c.closePath(); c.fill(); c.restore(); continue; }
    c.globalAlpha = p.tipo === 'po' ? Math.min(1, p.vida * 1.6) : 1;
    c.beginPath();
    p.forma.forEach((f, j) => { const a = j / p.forma.length * Math.PI * 2; c.lineTo(Math.cos(a) * p.r * f, Math.sin(a) * p.r * f * 0.8); });
    c.closePath();
    c.fillStyle = '#ffffff'; c.fill();
    c.strokeStyle = 'rgba(125,160,196,.8)'; c.lineWidth = 0.7; c.stroke();
    c.restore();
  }
}

// ---------- Desenho da neve ----------
// Grão muito leve, para a neve não parecer uma mancha lisa
let graoCv = null;
export function grao(g) {
  if (!graoCv) {
    graoCv = document.createElement('canvas'); graoCv.width = graoCv.height = 160;
    const k = graoCv.getContext('2d');
    k.fillStyle = 'rgba(105,140,178,.2)';
    for (let n = 0; n < 1500; n++) { const x = Math.random() * 160, y = Math.random() * 160; if (Math.random() < 0.5 + 0.5 * Math.sin(x / 160 * 6.28 + Math.sin(y / 160 * 6.28))) k.fillRect(x, y, 0.8, 0.8); }
  }
  return g.createPattern(graoCv, 'repeat');
}

const PY = MONTE + 14; // altura do canvas do chão
function desenharChao(s) {
  const dpr = devicePixelRatio || 1, W = Math.ceil(s.w), H = PY;
  if (s.W !== W || s.dpr !== dpr) { s.cv.width = W * dpr; s.cv.height = H * dpr; s.cv.style.width = `${W}px`; s.cv.style.height = `${H}px`; s.W = W; s.dpr = dpr; s.sujo = true; }
  if (s.esq !== s.x) { s.cv.style.left = `${s.x}px`; s.esq = s.x; }
  if (!s.sujo) return;
  s.sujo = false;
  const g = s.ctx, h = s.h, n = h.length;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const xs = i => i * COL + COL / 2, cima = i => PY - h[i];
  const contorno = () => { g.moveTo(-4, cima(0)); for (let i = 0; i < n - 1; i++) g.quadraticCurveTo(xs(i), cima(i), (xs(i) + xs(i + 1)) / 2, (cima(i) + cima(i + 1)) / 2); g.lineTo(W + 4, cima(n - 1)); };
  g.beginPath(); contorno(); g.lineTo(W + 4, H + 4); g.lineTo(-4, H + 4); g.closePath();
  g.fillStyle = '#ffffff';
  g.shadowColor = 'rgba(40,70,110,.28)'; g.shadowBlur = 6; g.shadowOffsetY = 1;
  g.fill();
  g.shadowColor = 'transparent'; g.shadowOffsetY = 0;
  g.fillStyle = grao(g); g.fill();
  g.beginPath(); contorno();
  g.strokeStyle = 'rgba(140,175,210,.75)'; g.lineWidth = 1; g.stroke();
}

// Um passo da neve do chão
export function passoChao(s, dt, t) {
  assentar(s); vento(s, t);
  let soma = 0; for (let i = 0; i < s.h.length; i++) soma += s.h[i] * (1 + (i % 7) * 0.13);
  if (Math.abs(soma - (s.soma || 0)) > 0.02) { s.soma = soma; s.sujo = true; }
  desenharChao(s);
  moverPedacos(s, dt);
}

export function apagarChao() { chao?.cv.remove(); chao = null; pedacos = []; }
