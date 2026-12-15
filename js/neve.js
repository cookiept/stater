// Modo neve: flocos a cair por cima da página, que se acumulam em cima dos cartões grandes
// (com limite) e que o rato empurra. Tudo num canvas por cima de tudo, sem apanhar cliques.
import { pref } from './store.js?v=20261215-164806';

const ALVOS = '.brand-head, .ov-hero2, .ov-card, .panel, .card, .kpi';
const COL = 4;            // largura de cada coluna de neve acumulada (px)
const MAX = 16;           // altura máxima da neve em cima de um cartão (px)
const QTD = { pouca: 70, media: 150, muita: 280 };
const RAIO_RATO = 90;     // alcance do "sopro" do rato

let cv, c, flocos = [], montes = new WeakMap(), ativos = new Set(), ligado = false, raf = 0, ultimo = 0, t = 0;
const rato = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };

// A neve só cai na área de conteúdo, nunca na barra lateral
let esq = 0;
const margemEsq = () => { const sb = document.getElementById('sidebar'); const r = sb?.getBoundingClientRect(); return r && r.width && r.height > innerHeight / 2 ? Math.max(0, r.right) : 0; };

const novoFloco = (topo = false) => {
  const r = 1.6 + Math.random() ** 2 * 3;
  return { x: esq + Math.random() * (innerWidth - esq), y: topo ? -10 - Math.random() * 40 : Math.random() * innerHeight, vx: 0, vy: 20 + r * 12, r, ph: Math.random() * 6.28, grao: false };
};

function tamanho() {
  const dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function alvo() { return Math.round(QTD[pref('neveQtd')] || QTD.media) * Math.min(1.6, innerWidth / 1400); }

// Superfícies onde a neve assenta: topo dos cartões grandes visíveis
function superficies() {
  const lista = [];
  for (const el of document.querySelectorAll(ALVOS)) {
    const r = el.getBoundingClientRect();
    if (r.width < 160 || r.bottom < 0 || r.top > innerHeight) continue;
    let m = montes.get(el);
    const n = Math.ceil(r.width / COL);
    if (!m || m.h.length !== n) { m = { h: new Float32Array(n) }; montes.set(el, m); }
    // raio dos cantos: a neve fica mais baixa nas pontas
    // Cartão mexido (arrastado ou empurrado por outro): a neve cai, como se o abanássemos
    const px = r.left + scrollX, py = r.top + scrollY;
    if (m.px !== undefined) m.abanao = Math.hypot(px - m.px, py - m.py);
    m.px = px; m.py = py;
    lista.push({ el, x: r.left, y: r.top, w: r.width, m, cantos: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 });
  }
  return lista;
}

// Altura do topo do cartão em cada ponto: nos cantos arredondados a borda desce
const curva = (s, x) => {
  const r = s.cantos, dx = Math.min(x, s.w - x);
  if (!r || dx >= r) return 0;
  return r - Math.sqrt(Math.max(0, r * r - (r - dx) ** 2));
};
// Neve máxima por coluna: nada nos cantos, cresce até MAX depois deles
const limite = (s, i) => {
  const x = i * COL + COL / 2, borda = Math.min(x, s.w - x) - s.cantos * 0.7;
  return borda <= 0 ? 0 : MAX * Math.min(1, borda / Math.max(12, s.cantos));
};

// Junta um floco ao monte; se essa coluna estiver cheia, rola para a vizinha mais baixa
function assentar(s, i, qtd) {
  const h = s.m.h;
  for (let passo = 0; passo < 6; passo++) {
    const lim = limite(s, i);
    if (h[i] + qtd <= lim) { h[i] += qtd; return true; }
    if (lim > 0 && h[i] < lim) { h[i] = lim; return true; }
    const e = i > 0 ? h[i - 1] : Infinity, d = i < h.length - 1 ? h[i + 1] : Infinity;
    if (Math.min(e, d) >= h[i]) return false; // cheio: o floco cai pela borda
    i = e < d ? i - 1 : i + 1;
  }
  return false;
}

// A neve escorrega quando há degraus grandes (avalanche)
function assentarMontes(s) {
  const h = s.m.h;
  for (let i = 0; i < h.length - 1; i++) {
    const dif = h[i] - h[i + 1];
    if (Math.abs(dif) > 1.6) { const q = dif * 0.25; h[i] -= q; h[i + 1] += q; }
    h[i] = Math.min(h[i], limite(s, i)); h[i + 1] = Math.min(h[i + 1], limite(s, i + 1));
  }
  // restos muito finos derretem (senão ficava uma linha lisa e pouco natural)
  for (let i = 0; i < h.length; i++) if (h[i] > 0 && h[i] < 0.9) h[i] = Math.max(0, h[i] - 0.004);
}

// Cartão a mexer: a neve solta-se e cai em grãos; nunca fica uma camada fina e lisa
function abanar(s) {
  const m = s.m, h = m.h, mov = m.abanao || 0;
  const arrastado = s.el.classList.contains('a-mover');
  if (mov < 1.5 && !arrastado) return;
  const parte = arrastado ? 0.35 : Math.min(1, mov / 25);
  for (let i = 0; i < h.length; i++) {
    if (h[i] <= 0) continue;
    const tirar = h[i] < 1.5 ? h[i] : h[i] * parte;
    h[i] -= tirar;
    if (Math.random() < tirar * 0.06) {
      const x = s.x + i * COL + COL / 2, y = s.y + curva(s, i * COL + COL / 2) - h[i] - 1;
      flocos.push({ x, y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40, r: 1 + Math.random() * 1.6, ph: Math.random() * 6.28, grao: true });
    }
  }
}

// O rato empurra a neve acumulada como uma pá: a neve desliza para o lado para onde o rato vai,
// amontoa-se à frente dele e, se passar da borda do cartão, cai. Só um pouco salta em grãos.
function soprarMonte(s) {
  if (rato.x < s.x - 10 || rato.x > s.x + s.w + 10) return;
  const h = s.m.h, n = h.length, forca = Math.hypot(rato.vx, rato.vy);
  if (forca < 30) return; // rato parado não mexe na neve
  const dir = Math.abs(rato.vx) > 20 ? Math.sign(rato.vx) : 0;
  const iRato = Math.floor((rato.x - s.x) / COL);
  const raio = 4; // colunas tocadas pelo rato
  for (let i = Math.max(0, iRato - raio); i <= Math.min(n - 1, iRato + raio); i++) {
    if (h[i] < 0.3) continue;
    const cx = s.x + i * COL + COL / 2, topo = s.y + curva(s, i * COL + COL / 2) - h[i];
    // só toca na neve se o rato passar mesmo por ela (até 8px acima do monte)
    if (rato.y < topo - 8 || rato.y > s.y + 6) continue;
    const tirar = h[i] * Math.min(0.8, 0.25 + forca / 2500);
    h[i] -= tirar;
    if (h[i] < 0.6) h[i] = 0;
    if (dir) {
      // empurra para a frente do rato (mais longe quanto mais rápido)
      let j = i + dir * (raio + 1 + Math.round(Math.min(4, forca / 600)));
      if (j < 0 || j >= n) { cair(s, i, tirar, dir); continue; }
      let resto = tirar;
      for (let k = 0; k < 4 && resto > 0; k++, j += dir) {
        if (j < 0 || j >= n) { cair(s, i, resto, dir); resto = 0; break; }
        const cabe = Math.max(0, limite(s, j) - h[j]), q = Math.min(cabe, resto);
        h[j] += q; resto -= q;
      }
      if (resto > 0) cair(s, i, resto, dir);
    } else cair(s, i, tirar, 0);
    // um pouco de pó levanta-se (poucos grãos, para não parecer fumo)
    if (forca > 400 && Math.random() < 0.12) grao(cx, topo - 1, rato.vx * 0.25 + (Math.random() - 0.5) * 30, -30 - Math.random() * 50);
  }
}
// Neve que sai do cartão: cai em grãos pela borda
function cair(s, i, qtd, dir) {
  const borda = dir > 0 ? s.x + s.w : dir < 0 ? s.x : s.x + i * COL;
  const y = s.y + curva(s, i * COL) - 2;
  const nGraos = Math.min(3, Math.ceil(qtd / 3));
  for (let k = 0; k < nGraos; k++) grao(borda + dir * 2, y, dir * (20 + Math.random() * 40) + rato.vx * 0.15, -10 - Math.random() * 30);
}
const grao = (x, y, vx, vy) => { if (flocos.length < 700) flocos.push({ x, y, vx, vy, r: 0.9 + Math.random() * 1.3, ph: 0, grao: true }); };

function passo(agora) {
  raf = requestAnimationFrame(passo);
  const dt = Math.min(0.05, (agora - (ultimo || agora)) / 1000);
  ultimo = agora; t += dt;
  esq = margemEsq();
  rato.vx *= 0.85; rato.vy *= 0.85;
  const acumula = pref('neveAcumula');
  const sup = acumula ? superficies() : [];
  if (!acumula && ativos.size) { for (const m of ativos) m.cv.remove(); ativos.clear(); montes = new WeakMap(); }
  const vento = Math.sin(t * 0.13) * 14 + Math.sin(t * 0.41) * 6;
  // repõe flocos até ao número escolhido
  const falta = alvo() - flocos.filter(f => !f.grao).length;
  for (let k = 0; k < Math.min(falta, 3); k++) flocos.push(novoFloco(true));

  const vivos = [];
  for (const f of flocos) {
    const yAntes = f.y;
    if (f.grao) {
      // grão de neve compacta: cai com gravidade até à velocidade terminal (não volta a flutuar)
      f.vy = Math.min(f.vy + 600 * dt, 260);
      f.vx *= 1 - 2 * dt;
    } else {
      const terminal = 18 + f.r * 13;
      f.vy += (terminal - f.vy) * 2 * dt;
      const alvoVx = vento + Math.sin(t * 1.3 + f.ph) * 10 * (3 / (f.r + 1));
      f.vx += (alvoVx - f.vx) * 1.5 * dt;
    }
    // empurrão do rato: afasta os flocos e arrasta-os com o movimento
    const dx = f.x - rato.x, dy = f.y - rato.y, d = Math.hypot(dx, dy);
    if (d < RAIO_RATO && d > 0.1) {
      // o ar arrastado pelo rato leva os flocos; quase nada de "repulsão" com o rato parado
      const k = (1 - d / RAIO_RATO) ** 2, ar = f.grao ? 0.3 : 1;
      f.vx += ((dx / d) * 120 * k + (rato.vx - f.vx) * 4 * k) * dt * ar;
      f.vy += ((dy / d) * 120 * k + (rato.vy - f.vy) * 4 * k) * dt * ar;
    }
    const v = Math.hypot(f.vx, f.vy), vMax = f.grao ? 400 : 260;
    if (v > vMax) { f.vx *= vMax / v; f.vy *= vMax / v; }
    f.x += f.vx * dt; f.y += f.vy * dt;
    // assentar em cima de um cartão
    let ficou = false;
    if (f.vy > 0) for (const s of sup) {
      if (f.x < s.x || f.x > s.x + s.w) continue;
      const i = Math.min(s.m.h.length - 1, Math.max(0, Math.floor((f.x - s.x) / COL)));
      const topo = s.y + curva(s, f.x - s.x) - s.m.h[i];
      if (yAntes <= topo && f.y >= topo) { ficou = assentar(s, i, f.r * 3); if (ficou) break; }
    }
    if (ficou) continue;
    if (f.y > innerHeight + 10 || f.x < esq - 30 || f.x > innerWidth + 30) { if (!f.grao) vivos.push(novoFloco(true)); continue; }
    vivos.push(f);
  }
  flocos = vivos;
  for (const s of sup) {
    abanar(s); assentarMontes(s); soprarMonte(s);
    let soma = 0; for (const v of s.m.h) soma += v;
    if (Math.abs(soma - (s.m.soma || 0)) > 0.01) { s.m.soma = soma; s.m.sujo = true; }
    desenharMonte(s);
  }
  limparMontes();
  desenhar(sup);
}

// Neve acumulada: um canvas pequeno por cartão, colado à página (acompanha o scroll sem atraso)
const PX = 12, PY = MAX + 10;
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
  const dpr = devicePixelRatio || 1, W = Math.round(s.el.offsetWidth + PX * 2), H = PY + 4;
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
  const g = m.ctx, h = m.h;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const base = i => PY + curva(s, i * COL + COL / 2) + 1;
  const MIN = 1;
  g.fillStyle = '#ffffff';
  // cada troço contínuo de neve é um monte à parte, com as pontas arredondadas
  for (let a = 0; a < h.length; a++) {
    if (h[a] < MIN) continue;
    let b = a; while (b + 1 < h.length && h[b + 1] >= MIN) b++;
    const xs = i => PX + i * COL + COL / 2;
    const ys = i => base(i) - h[i];
    const x0 = PX + a * COL, x1 = PX + (b + 1) * COL;
    g.beginPath();
    g.moveTo(x0, base(a));
    g.quadraticCurveTo(x0, ys(a), xs(a), ys(a));
    for (let i = a; i < b; i++) { const mx = (xs(i) + xs(i + 1)) / 2, my = (ys(i) + ys(i + 1)) / 2; g.quadraticCurveTo(xs(i), ys(i), mx, my); }
    g.quadraticCurveTo(xs(b), ys(b), xs(b), ys(b));
    g.quadraticCurveTo(x1, ys(b), x1, base(b));
    for (let i = b; i >= a; i--) g.lineTo(xs(i), base(i));
    g.closePath();
    g.shadowColor = 'rgba(40,70,110,.25)'; g.shadowBlur = 6; g.shadowOffsetY = -1;
    g.fill();
    g.shadowColor = 'transparent'; g.shadowOffsetY = 0;
    // traço só no contorno de cima (o de baixo fazia uma linha ao longo do cartão)
    g.beginPath();
    g.moveTo(x0, base(a));
    g.quadraticCurveTo(x0, ys(a), xs(a), ys(a));
    for (let i = a; i < b; i++) { const mx = (xs(i) + xs(i + 1)) / 2, my = (ys(i) + ys(i + 1)) / 2; g.quadraticCurveTo(xs(i), ys(i), mx, my); }
    g.quadraticCurveTo(xs(b), ys(b), xs(b), ys(b));
    g.quadraticCurveTo(x1, ys(b), x1, base(b));
    g.strokeStyle = 'rgba(140,175,210,.75)'; g.lineWidth = 1.1; g.stroke();
    a = b;
  }
}
// Tira os montes de cartões que já não existem (mudança de página)
function limparMontes() {
  for (const m of ativos) if (!m.el.isConnected) { m.cv.remove(); ativos.delete(m); }
}

function desenhar(sup) {
  c.clearRect(0, 0, innerWidth, innerHeight);
  c.save();
  c.beginPath(); c.rect(esq, 0, innerWidth - esq, innerHeight); c.clip();
  // flocos
  for (const f of flocos) {
    c.beginPath();
    c.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.shadowColor = 'rgba(60,95,135,.55)'; c.shadowBlur = 3;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(120,155,190,.55)'; c.lineWidth = 0.8; c.stroke();
  }
  c.shadowColor = 'transparent';
  c.restore();
}

const mexer = e => {
  const agora = performance.now(), dt = Math.max(8, agora - rato.t) / 1000;
  if (rato.x > -900) { rato.vx = (e.clientX - rato.x) / dt; rato.vy = (e.clientY - rato.y) / dt; }
  rato.x = e.clientX; rato.y = e.clientY; rato.t = agora;
};
const sair = () => { rato.x = rato.y = -999; rato.vx = rato.vy = 0; };
const visivel = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (ligado && !raf) { ultimo = 0; raf = requestAnimationFrame(passo); } };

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
    tamanho();
    esq = margemEsq();
    flocos = Array.from({ length: alvo() }, () => novoFloco());
    addEventListener('resize', tamanho);
    addEventListener('pointermove', mexer, { passive: true });
    document.addEventListener('pointerleave', sair);
    document.addEventListener('visibilitychange', visivel);
    raf = requestAnimationFrame(passo);
  } else {
    cancelAnimationFrame(raf); raf = 0;
    removeEventListener('resize', tamanho);
    removeEventListener('pointermove', mexer);
    document.removeEventListener('pointerleave', sair);
    document.removeEventListener('visibilitychange', visivel);
    cv?.remove(); cv = null; flocos = []; montes = new WeakMap();
    for (const m of ativos) m.cv.remove();
    ativos.clear();
  }
}
