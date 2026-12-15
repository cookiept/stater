// Modo neve: flocos a cair por cima da página, que se acumulam em cima dos cartões grandes
// (com limite) e que o rato empurra. Tudo num canvas por cima de tudo, sem apanhar cliques.
import { pref } from './store.js?v=20261215-1041';

const ALVOS = '.brand-head, .ov-hero2, .ov-card, .panel, .card, .kpi';
const COL = 4;            // largura de cada coluna de neve acumulada (px)
const MAX = 16;           // altura máxima da neve em cima de um cartão (px)
const QTD = { pouca: 70, media: 150, muita: 280 };
const RAIO_RATO = 90;     // alcance do "sopro" do rato

let cv, c, flocos = [], montes = new WeakMap(), ligado = false, raf = 0, ultimo = 0, t = 0;
const rato = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };

const novoFloco = (topo = false) => {
  const r = 1.6 + Math.random() ** 2 * 3;
  return { x: Math.random() * innerWidth, y: topo ? -10 - Math.random() * 40 : Math.random() * innerHeight, vx: 0, vy: 20 + r * 12, r, ph: Math.random() * 6.28, grao: false };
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
    lista.push({ el, x: r.left, y: r.top, w: r.width, m, cantos: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 });
  }
  return lista;
}

const limite = (s, i) => {
  const x = i * COL, borda = Math.min(x, s.w - x);
  return MAX * Math.min(1, Math.max(0.15, borda / Math.max(10, s.cantos)));
};

// Junta um floco ao monte; se essa coluna estiver cheia, rola para a vizinha mais baixa
function assentar(s, i, qtd) {
  const h = s.m.h;
  for (let passo = 0; passo < 6; passo++) {
    if (h[i] + qtd <= limite(s, i)) { h[i] += qtd; return true; }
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
  }
}

// O rato empurra a neve acumulada: tira-a do monte e atira-a como grãos
function soprarMonte(s) {
  if (rato.x < s.x - 10 || rato.x > s.x + s.w + 10) return;
  const h = s.m.h, forca = Math.hypot(rato.vx, rato.vy);
  for (let i = 0; i < h.length; i++) {
    if (h[i] < 0.5) continue;
    const cx = s.x + i * COL + COL / 2, cy = s.y - h[i];
    const d = Math.hypot(cx - rato.x, cy - rato.y);
    if (d > 26 + forca * 0.02) continue;
    const tirar = Math.min(h[i], 1.2 + forca * 0.004);
    h[i] -= tirar;
    // nem todo o pó vira grão visível (senão parece uma nuvem)
    const n = Math.random() < 0.35 ? 1 : 0;
    for (let k = 0; k < n; k++) {
      const ang = Math.atan2(cy - rato.y, cx - rato.x);
      flocos.push({ x: cx, y: cy - 1, vx: rato.vx * 0.35 + Math.cos(ang) * 60 + (Math.random() - 0.5) * 40, vy: Math.min(rato.vy * 0.35, 0) - 40 - Math.random() * 60, r: 1 + Math.random() * 1.4, ph: Math.random() * 6.28, grao: true });
    }
  }
}

function passo(agora) {
  raf = requestAnimationFrame(passo);
  const dt = Math.min(0.05, (agora - (ultimo || agora)) / 1000);
  ultimo = agora; t += dt;
  rato.vx *= 0.85; rato.vy *= 0.85;
  const acumula = pref('neveAcumula');
  const sup = acumula ? superficies() : [];
  const vento = Math.sin(t * 0.13) * 14 + Math.sin(t * 0.41) * 6;
  // repõe flocos até ao número escolhido
  const falta = alvo() - flocos.filter(f => !f.grao).length;
  for (let k = 0; k < Math.min(falta, 3); k++) flocos.push(novoFloco(true));

  const vivos = [];
  for (const f of flocos) {
    const yAntes = f.y;
    if (f.grao) {
      f.vy += 520 * dt;                         // gravidade nos grãos atirados
      f.vx *= 1 - 1.5 * dt; f.vy *= 1 - 0.6 * dt; // resistência do ar
      if (f.vy > 60) f.grao = false;            // a cair devagar: volta a ser floco
    } else {
      const terminal = 18 + f.r * 13;
      f.vy += (terminal - f.vy) * 2 * dt;
      const alvoVx = vento + Math.sin(t * 1.3 + f.ph) * 10 * (3 / (f.r + 1));
      f.vx += (alvoVx - f.vx) * 1.5 * dt;
    }
    // empurrão do rato: afasta os flocos e arrasta-os com o movimento
    const dx = f.x - rato.x, dy = f.y - rato.y, d = Math.hypot(dx, dy);
    if (d < RAIO_RATO && d > 0.1) {
      const k = (1 - d / RAIO_RATO) ** 2;
      f.vx += (dx / d) * 900 * k * dt + rato.vx * 3 * k * dt;
      f.vy += (dy / d) * 900 * k * dt + rato.vy * 3 * k * dt;
    }
    f.x += f.vx * dt; f.y += f.vy * dt;
    // assentar em cima de um cartão
    let ficou = false;
    if (f.vy > 0) for (const s of sup) {
      if (f.x < s.x || f.x > s.x + s.w) continue;
      const i = Math.min(s.m.h.length - 1, Math.max(0, Math.floor((f.x - s.x) / COL)));
      const topo = s.y - s.m.h[i];
      if (yAntes <= topo && f.y >= topo) { ficou = assentar(s, i, f.r * 3); if (ficou) break; }
    }
    if (ficou) continue;
    if (f.y > innerHeight + 10 || f.x < -30 || f.x > innerWidth + 30) { if (!f.grao) vivos.push(novoFloco(true)); continue; }
    vivos.push(f);
  }
  flocos = vivos;
  for (const s of sup) { assentarMontes(s); soprarMonte(s); }
  desenhar(sup);
}

function desenhar(sup) {
  c.clearRect(0, 0, innerWidth, innerHeight);
  // neve acumulada
  for (const s of sup) {
    const h = s.m.h;
    if (!h.some(v => v > 0.3)) continue;
    c.beginPath();
    c.moveTo(s.x, s.y + 1);
    for (let i = 0; i < h.length; i++) c.lineTo(s.x + i * COL + COL / 2, s.y - h[i] + 1);
    c.lineTo(s.x + s.w, s.y + 1);
    c.closePath();
    c.shadowColor = 'rgba(40,70,110,.28)'; c.shadowBlur = 8; c.shadowOffsetY = 2;
    c.fillStyle = '#ffffff'; c.fill();
    c.shadowColor = 'transparent'; c.shadowOffsetY = 0;
    c.strokeStyle = 'rgba(140,175,210,.8)'; c.lineWidth = 1.2; c.stroke();
  }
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
  }
}
