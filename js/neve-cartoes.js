// Neve em cima dos cartões grandes: uma manta que já lá está quando a página abre e que os flocos vão
// repondo. As bolas (neve-bolas.js) raspam-na e voltam a juntá-la em montes; o vento leva o pó dos picos.
const ALVOS = '.brand-head, .ov-hero2, .ov-card, .panel, .card, .kpis';
export const COL = 4;     // largura de cada coluna de neve acumulada (px)
const MAX = 14;           // altura da manta de neve (px); os montes feitos com bolas podem passar
const MONTE = 78;         // altura máxima de um monte (px)
const PAREDE = 9;         // degrau máximo entre colunas: a neve compacta aguenta paredes inclinadas

let pedacos = [], montes = new WeakMap(), ativos = new Set();

// Ondas suaves com um ponto de partida diferente em cada cartão (0 a 1)
const onda = (x, f) => 0.5 + 0.25 * Math.sin(x * 0.021 + f) + 0.17 * Math.sin(x * 0.047 + f * 2.3) + 0.08 * Math.sin(x * 0.13 + f * 4.1);

// Superfícies onde a neve assenta: topo dos cartões grandes visíveis
export function superficies() {
  const lista = [];
  for (const el of document.querySelectorAll(ALVOS)) {
    const r = el.getBoundingClientRect();
    if (r.width < 160 || r.bottom < 0 || r.top > innerHeight + 40) continue;
    let m = montes.get(el);
    const n = Math.ceil(r.width / COL), novo = !m || m.h.length !== n;
    if (novo) {
      m?.cv?.remove(); if (m) ativos.delete(m);
      m = { h: new Float32Array(n), fase: Math.random() * 50, cantos: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 };
      montes.set(el, m);
    }
    const px = r.left + scrollX, py = r.top + scrollY;
    m.abanao = m.px === undefined ? 0 : Math.hypot(px - m.px, py - m.py);
    m.px = px; m.py = py;
    const s = { el, x: r.left, y: r.top, w: r.width, m, cantos: m.cantos };
    if (novo) for (let i = 0; i < n; i++) m.h[i] = manta(s, i) * (0.5 + 0.5 * onda(i * COL, m.fase));
    lista.push(s);
  }
  return lista;
}

// Altura do topo do cartão em cada ponto: nos cantos arredondados a borda desce
const curva = (s, x) => {
  const r = s.cantos, dx = Math.max(0, Math.min(x, s.w - x));
  if (!r || dx >= r) return 0;
  return r - Math.sqrt(Math.max(0, r * r - (r - dx) ** 2));
};
// Perfil da neve com altura "alt": arredonda nas pontas e agarra-se aos cantos do cartão
function perfil(s, i, alt) {
  const x = i * COL + COL / 2, d = Math.min(x, s.w - x), R = s.cantos + 6 + alt * 0.8, u = Math.min(1, Math.max(0, d / R));
  const desce = s.cantos * 0.55;
  return Math.max(0, curva(s, x) - desce + (desce + alt) * Math.sqrt(1 - (1 - u) ** 2));
}
const manta = (s, i) => perfil(s, i, MAX);
const teto = (s, i) => perfil(s, i, MONTE);
const colDe = (s, x) => Math.max(0, Math.min(s.m.h.length - 1, Math.floor((x - s.x) / COL)));

export function altura(s, x) {
  const h = s.m.h, f = (x - s.x) / COL - 0.5, i = Math.max(0, Math.min(h.length - 2, Math.floor(f))), k = Math.max(0, Math.min(1, f - i));
  return h[i] * (1 - k) + h[i + 1] * k;
}
export const topo = (s, x) => s.y + curva(s, x - s.x) - altura(s, x);

// Junta neve (area em px²) num monte redondo à volta de x
export function juntarMonte(s, x, area, meia) {
  const i0 = colDe(s, x - meia), i1 = colDe(s, x + meia), pesos = [];
  let soma = 0;
  for (let i = i0; i <= i1; i++) { const d = (s.x + i * COL + COL / 2 - x) / meia, p = Math.abs(d) < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0; pesos.push(p); soma += p; }
  if (soma) for (let i = i0; i <= i1; i++) s.m.h[i] = Math.min(teto(s, i), s.m.h[i] + area / COL * pesos[i - i0] / soma);
}

// Tira a neve por onde a bola passa e devolve quanta tirou (px²). Ficam uns restos agarrados ao cartão.
export function raspar(s, x, meia, dist, parte) {
  const h = s.m.h;
  let area = 0;
  for (let i = colDe(s, x - meia), i1 = colDe(s, x + meia); i <= i1; i++) {
    const resto = 0.9 + Math.max(0, onda(i * COL * 2.6, s.m.fase) - 0.72) * 12;
    const q = Math.min(Math.max(0, h[i] - resto), Math.max(0.8, h[i] * 0.13) * dist) * parte;
    h[i] -= q; area += q * COL;
  }
  return area;
}

// Um floco que atravessa o topo de um cartão fica nele
export function flocoNosCartoes(sup, f, yAntes) {
  for (const s of sup) {
    if (f.x < s.x || f.x > s.x + s.w) continue;
    const y = topo(s, f.x);
    if (yAntes > y || f.y < y) continue;
    const h = s.m.h, i = colDe(s, f.x);
    for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < h.length && h[j] < manta(s, j)) h[j] = Math.min(manta(s, j), h[j] + f.r * 0.75 * (1 - Math.abs(k) / 4)); }
    return true;
  }
  return false;
}

// Paredes demasiado inclinadas desabam até ao ângulo que a neve aguenta
function assentar(s) {
  const h = s.m.h;
  for (let i = 0; i < h.length - 1; i++) {
    const dif = h[i] - h[i + 1], a = Math.abs(dif);
    if (a > PAREDE) { const q = Math.sign(dif) * (a - PAREDE) * 0.25; h[i] -= q; h[i + 1] += q; }
  }
}

// Cartão a mexer: a neve solta-se e cai em pedaços
function abanar(s) {
  const m = s.m, h = m.h, arrastado = s.el.classList.contains('a-mover');
  if (m.abanao < 1.5 && !arrastado) return;
  const parte = arrastado ? 0.35 : Math.min(1, m.abanao / 25);
  let solto = 0;
  for (let i = 0; i < h.length; i++) {
    const q = h[i] < 1.5 ? h[i] : h[i] * parte;
    h[i] -= q; solto += q * COL;
    if (solto > 60 && i % 6 === 5) { pedaco(s.x + i * COL, s.y - 4, (Math.random() - 0.5) * 60, -20, Math.min(7, Math.sqrt(solto / Math.PI)), s.el); solto = 0; }
  }
}

// ---------- Pedaços soltos: torrões, pó levado pelo vento e a cenoura do boneco ----------
function pedaco(x, y, vx, vy, r, de = null, tipo = 'neve') {
  if (pedacos.length > 220) return;
  pedacos.push({ x, y, vx, vy, r, de, tipo, vida: tipo === 'po' ? 0.7 + Math.random() * 0.8 : 9, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9, forma: Array.from({ length: 7 }, () => 0.7 + Math.random() * 0.45) });
}
// Torrões que saltam para os dois lados quando algo se desfaz
export function salpicar(x, y, larg, n, forca = 1) {
  for (let k = 0; k < n; k++) {
    const lado = k % 2 ? 1 : -1;
    pedaco(x + lado * larg * (0.6 + Math.random() * 0.5), y + (Math.random() - 0.5) * larg, lado * (30 + Math.random() * 170) * forca, (-190 * Math.random() - 10) * forca, 0.9 + Math.random() ** 2 * 3.2);
  }
}
export const cenoura = (x, y, r) => pedaco(x, y, 60, -60, r, null, 'cenoura');

// O vento sopra por rajadas e leva pó do topo dos montes altos
function vento(s, t) {
  const h = s.m.h, rajada = Math.sin(t * 0.55 + s.m.fase) + Math.sin(t * 1.7) * 0.4;
  if (rajada < 0.35) return;
  for (let i = 3; i < h.length - 4; i++) {
    if (h[i] < MAX + 7 || h[i] < h[i - 1] || h[i] < h[i + 1] || Math.random() > 0.3 * rajada) continue;
    h[i] -= 0.12;
    pedaco(s.x + i * COL + Math.random() * 6, s.y - h[i] + Math.random() * 5, 35 + Math.random() * 70 * rajada, -14 + Math.random() * 26, 0.6 + Math.random() * 0.8, null, 'po');
  }
}

function moverPedacos(sup, dt) {
  pedacos = pedacos.filter(p => {
    const yAntes = p.y;
    p.vida -= dt; p.rot += p.vr * dt;
    if (p.tipo === 'po') p.vy += 22 * dt; else { p.vy = Math.min(p.vy + 900 * dt, 900); p.vx *= 1 - 0.6 * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.vida <= 0 || p.y > innerHeight + 20) return false;
    for (const s of sup) {
      if (s.el === p.de || p.x < s.x || p.x > s.x + s.w) continue;
      const y = topo(s, p.x);
      if (p.vy > 0 && yAntes <= y && p.y >= y) { if (p.tipo === 'neve') juntarMonte(s, p.x, Math.PI * p.r * p.r, Math.max(8, p.r * 2.4)); return false; }
    }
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

// Um canvas por cartão, colado à página (acompanha o scroll sem atraso)
const PX = 12, PY = MONTE + 14;
function desenharMonte(s) {
  const m = s.m;
  if (!m.cv) {
    m.cv = document.createElement('canvas');
    m.cv.className = 'neve-monte';
    m.cv.setAttribute('aria-hidden', 'true');
    // Cartões sem corte (overflow visível): a neve vive dentro do cartão e anda com ele
    // (scroll, arrastar, animações). Os que cortam o conteúdo ficam com a neve na página.
    const est = getComputedStyle(s.el);
    m.dentro = est.overflow === 'visible';
    if (m.dentro) {
      if (est.position === 'static') s.el.style.position = 'relative';
      m.cv.classList.add('dentro');
      s.el.appendChild(m.cv);
    } else document.body.appendChild(m.cv);
    m.ctx = m.cv.getContext('2d');
    m.el = s.el;
    ativos.add(m);
  }
  const dpr = devicePixelRatio || 1, W = Math.round(s.el.offsetWidth + PX * 2), H = PY + Math.ceil(s.cantos) + 12;
  if (m.W !== W || m.dpr !== dpr) { m.cv.width = W * dpr; m.cv.height = H * dpr; m.cv.style.width = `${W}px`; m.cv.style.height = `${H}px`; m.W = W; m.dpr = dpr; m.sujo = true; }
  if (m.dentro) {
    const l = -PX - s.el.clientLeft, t = -PY - s.el.clientTop;
    if (m.left !== l || m.top !== t) { m.cv.style.left = `${l}px`; m.cv.style.top = `${t}px`; m.left = l; m.top = t; }
  } else {
    const left = Math.round(s.x + scrollX - PX), top = Math.round(s.y + scrollY - PY);
    if (m.left !== left || m.top !== top) { m.cv.style.transform = `translate(${left}px, ${top}px)`; m.left = left; m.top = top; }
  }
  if (!m.sujo) return;
  m.sujo = false;
  const g = m.ctx, h = m.h, MIN = 0.7;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const xs = i => PX + i * COL + COL / 2, borda = i => PY + curva(s, i * COL + COL / 2);
  const cima = i => borda(i) - h[i];
  // por baixo a neve pende um pouco sobre o cartão, mais onde é mais alta
  const baixo = i => borda(i) + 1 + Math.min(5, h[i] * 0.28) * onda(i * COL * 1.4, m.fase + 9);
  const linha = (de, ate, y) => { const p = Math.sign(ate - de) || 1; for (let i = de; i !== ate; i += p) g.quadraticCurveTo(xs(i), y(i), (xs(i) + xs(i + p)) / 2, (y(i) + y(i + p)) / 2); g.lineTo(xs(ate), y(ate)); };
  for (let a = 0; a < h.length; a++) {
    if (h[a] < MIN) continue;
    let b = a; while (b + 1 < h.length && h[b + 1] >= MIN) b++;
    const x0 = PX + a * COL, x1 = Math.min(PX + s.w, PX + (b + 1) * COL);
    const contorno = () => { g.moveTo(x0, baixo(a)); g.quadraticCurveTo(x0, cima(a), xs(a), cima(a)); linha(a, b, cima); g.quadraticCurveTo(x1, cima(b), x1, baixo(b)); };
    g.beginPath(); contorno(); linha(b, a, baixo); g.closePath();
    g.fillStyle = '#ffffff';
    g.shadowColor = 'rgba(40,70,110,.28)'; g.shadowBlur = 6; g.shadowOffsetY = 1;
    g.fill();
    g.shadowColor = 'transparent'; g.shadowOffsetY = 0;
    g.fillStyle = grao(g); g.fill();
    g.beginPath(); contorno();
    g.strokeStyle = 'rgba(140,175,210,.75)'; g.lineWidth = 1; g.stroke();
    a = b;
  }
}
// Tira os montes de cartões que já não existem (mudança de página)
function limparMontes() {
  for (const m of ativos) if (!m.el.isConnected) { m.cv.remove(); ativos.delete(m); }
}

// Um passo da neve dos cartões
export function passoCartoes(sup, dt, t) {
  for (const s of sup) {
    abanar(s); assentar(s); vento(s, t);
    let soma = 0; for (let i = 0; i < s.m.h.length; i++) soma += s.m.h[i] * (1 + (i % 7) * 0.13);
    if (Math.abs(soma - (s.m.soma || 0)) > 0.02) { s.m.soma = soma; s.m.sujo = true; }
    desenharMonte(s);
  }
  moverPedacos(sup, dt);
  limparMontes();
}

export function apagarCartoes() {
  for (const m of ativos) m.cv.remove();
  ativos.clear(); montes = new WeakMap(); pedacos = [];
}
