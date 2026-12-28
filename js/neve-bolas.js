// Bolas e bonecos de neve. Agarrar a neve do chão e arrastar faz uma bola que cresce enquanto rola;
// levantar a mão leva a bola pelo ar; largada em cima de outra faz um boneco, largada de alto desfaz-se
// num monte. Puxar um boneco deita-o abaixo.
import { topo, altura, raspar, juntarMonte, salpicar, cenoura, grao } from './neve-chao.js?v=20261228-112003';

const R_INI = 5, R_MIN = 8, R_MAX = 28, MAX_BOLAS = 9; // raio ao agarrar, mínimo para ficar bola, máximo
const GRAV = 1550, V_MAX = 1500;       // queda (px/s², px/s)
const V_DESFAZ = 430;                  // a partir desta velocidade, ao bater na neve a bola desfaz-se
const MOLA = 330, TRAVAO = 21;         // a bola segue a mão como presa por um elástico

let bolas = [], quedas = [], mao = null; // mao: { modo: 'bola' | 'boneco' | 'nada', bola, x, y, x0, y0, mexeu }

// pousada: está no chão; toca: está a rolar na neve; solta: a cair; base: bola de baixo
const novaBola = (x, y, r) => ({ x, y, r, vx: 0, vy: 0, rot: 0, pousada: false, toca: false, solta: false, base: null, ox: 0, folga: 0, achat: 0, vAchat: 0, cara: -1, forma: Array.from({ length: 11 }, () => 0.95 + Math.random() * 0.09) });
const acima = b => bolas.find(o => o.base === b);
const pilha = b => { while (b.base) b = b.base; const l = [b]; let o; while ((o = acima(l[l.length - 1]))) l.push(o); return l; };
const meiaAlt = b => b.r * (1 - b.achat), meiaLarg = b => b.r * (1 + b.achat * 0.7);
const encosta = (cima, baixo) => baixo.y - meiaAlt(baixo) * 0.9 - meiaAlt(cima) * 0.8;
const limita = (s, b, x) => Math.max(s.x + b.r, Math.min(s.x + s.w - b.r, x)); // não sai do chão
const area = b => Math.PI * b.r * b.r;
const tirar = lista => { bolas = bolas.filter(o => !lista.includes(o)); };

export function bolaEm(x, y) {
  for (let k = bolas.length - 1; k >= 0; k--) { const b = bolas[k]; if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b; }
  return null;
}
export const naNeve = (s, x, y) => x >= s.x && altura(s, x) > 2.5 && y >= topo(s, x) - 5;
export const aArrastar = () => !!mao;

export function agarrar(s, x, y) {
  let b = bolaEm(x, y);
  if (b) {
    const um = pilha(b).length === 1;
    mao = { modo: um ? 'bola' : 'boneco', bola: b, x, y, x0: x, y0: y };
    if (um) { b.solta = b.pousada = false; b.vx = b.vy = 0; }
    return true;
  }
  if (!naNeve(s, x, y)) return false;
  if (bolas.length >= MAX_BOLAS) {
    const velha = bolas.find(o => o.pousada && pilha(o).length === 1);
    if (!velha) return false;
    desfazer(velha);
  }
  b = novaBola(x, Math.min(y, topo(s, x)), R_INI);
  raspar(s, x, 7, 4, 1);
  bolas.push(b);
  mao = { modo: 'bola', bola: b, x, y, x0: x, y0: y };
  return true;
}

export function mover(x, y) {
  if (!mao) return;
  mao.x = x; mao.y = y;
  if (Math.hypot(x - mao.x0, y - mao.y0) > 4) mao.mexeu = true;
}

const pousar = b => { b.pousada = true; b.vx = b.vy = 0; b.solta = b.toca = false; };

// Larga a bola; devolve se a mão chegou a mexer (senão foi só um clique)
export function largar(s) {
  if (!mao) return false;
  const { modo, bola: b, mexeu } = mao;
  mao = null;
  if (modo === 'bola') {
    const noChao = b.toca || (!mexeu && Math.abs(topo(s, b.x) - b.y) < b.r * 2);
    if (noChao && b.r < R_MIN) { juntarMonte(s, b.x, area(b), 12); tirar([b]); }
    else if (noChao) pousar(b);
    else { b.solta = true; b.vx = Math.max(-500, Math.min(500, b.vx * 0.6)); b.vy = Math.max(-400, Math.min(300, b.vy * 0.4)); }
  }
  return !!mexeu;
}

export function apagarBolas() { bolas = []; quedas = []; mao = null; }

// A bola (ou o boneco inteiro) abate-se num monte, com torrões a saltar
function desfazer(b) {
  const l = pilha(b), cima = l[l.length - 1];
  const total = l.reduce((a, o) => a + area(o), 0);
  quedas.push({ x: l[0].x, area: total, falta: total, meia: Math.sqrt(total / Math.PI) * 2.5, bolas: l, t: 0, dur: l.length > 1 ? 0.24 : 0.13 });
  if (l.length > 1) { salpicar(l[0].x, l[0].y - l[0].r * 0.4, l[0].r, 30); cenoura(cima.x + 3, cima.y + 2, cima.r * 0.45); }
  else salpicar(b.x, b.y + b.r * 0.4, b.r, 6, 0.6);
  tirar(l);
}

function seguirMao(s, b, dt) {
  // passos curtos, para a mola não disparar quando a página está lenta
  const n = Math.ceil(dt / 0.008), h = dt / n;
  for (let k = 0; k < n; k++) {
    const xA = b.x;
    b.vx += ((mao.x - b.x) * MOLA - b.vx * TRAVAO) * h; b.vy += ((mao.y - b.y) * MOLA - b.vy * TRAVAO) * h;
    b.x = limita(s, b, b.x + b.vx * h); b.y += b.vy * h;
    const chao = topo(s, b.x) - b.r * 0.92;
    if (b.y < chao - 1) { b.toca = false; b.rot += b.vx * h * 0.004; continue; }
    b.toca = true; b.vy = Math.min(0, b.vy);
    b.y += (chao - b.y) * (1 - Math.exp(-45 * h));
    const anda = b.x - xA;
    b.rot += anda / b.r;
    const folga = Math.max(0, Math.min(1, (1 - b.r / R_MAX) * 3)); // perto do limite já quase não apanha neve
    if (Math.abs(anda) < 0.02 || folga < 0.02) continue;
    b.r = Math.min(R_MAX, Math.sqrt((area(b) + raspar(s, b.x + Math.sign(anda) * b.r * 0.3, b.r * 0.75 + 3, Math.abs(anda), folga) * 0.6) / Math.PI));
  }
}

function cair(s, b, dt) {
  const yA = b.y;
  b.vy = Math.min(b.vy + GRAV * dt, V_MAX);
  b.x = limita(s, b, b.x + b.vx * dt); b.y += b.vy * dt; b.rot += b.vx * dt / b.r;
  // em cima de outra bola pousada: fica nela
  const base = bolas.find(o => o !== b && (o.pousada || o.base) && !acima(o) && pilha(o).length < 3 && Math.abs(o.x - b.x) < o.r * 0.95 && yA < o.y - o.r * 0.3 && b.y >= encosta(b, o));
  if (base) {
    b.base = base; b.ox = b.x - base.x; b.folga = Math.min(yA, b.y) - encosta(b, base);
    b.vAchat += Math.min(4, b.vy / 180); base.vAchat += Math.min(2.5, b.vy / 300);
    b.solta = false; b.vx = b.vy = 0;
    return;
  }
  const chao = topo(s, b.x) - b.r * 0.92;
  if (b.y < chao) return;
  const v = b.vy;
  b.y = chao; pousar(b);
  if (v > V_DESFAZ || b.r < R_MIN) desfazer(b); else b.vAchat += v / 160;
}

export function passoBolas(s, dt) {
  const suave = k => 1 - Math.exp(-k * dt);
  if (mao?.modo === 'boneco' && Math.hypot(mao.x - mao.x0, mao.y - mao.y0) > 14) { desfazer(mao.bola); mao.modo = 'nada'; }
  if (mao && !bolas.includes(mao.bola)) mao.modo = 'nada';
  if (mao?.modo === 'bola') seguirMao(s, mao.bola, dt);

  for (const b of [...bolas]) {
    b.vAchat += (-380 * b.achat - 20 * b.vAchat) * dt;
    b.achat = Math.max(-0.15, Math.min(0.35, b.achat + b.vAchat * dt));
    if (b.solta) { cair(s, b, dt); continue; }
    if (!b.pousada || !bolas.includes(b)) continue;
    b.x = limita(s, b, b.x);
    b.y += (topo(s, b.x) - meiaAlt(b) * 0.92 - b.y) * suave(25);
  }
  // bolas no chão não ficam umas dentro das outras: a que está a rolar empurra as outras
  const chao = bolas.filter(b => !b.base && (b.pousada || b.toca));
  for (const a of chao) for (const b of chao) {
    if (a === b || a.x > b.x) continue;
    const dentro = (a.r + b.r) * 0.96 - Math.hypot(b.x - a.x, b.y - a.y);
    if (dentro <= 0) continue;
    const d = dentro * suave(18);
    if (a.pousada) { a.x -= d; a.rot -= d / a.r; }
    if (b.pousada) { b.x += d; b.rot += d / b.r; }
  }
  // as de cima acompanham a de baixo e escorregam devagar para o centro
  for (const f of bolas.filter(b => !b.base)) {
    const l = pilha(f);
    l.forEach((b, i) => {
      if (i) { b.ox -= b.ox * 0.85 * suave(7); b.folga -= b.folga * suave(22); b.x = b.base.x + b.ox; b.y = encosta(b, b.base) + b.folga; }
      b.cara = i && i === l.length - 1 ? Math.min(1, b.cara + dt * 4) : -1; // a cara aparece um instante depois de pousar
    });
  }
  for (const q of quedas) {
    q.t += dt;
    const parte = q.t >= q.dur ? q.falta : Math.min(q.falta, q.area * dt / q.dur);
    q.falta -= parte;
    juntarMonte(s, q.x, parte, q.meia);
  }
  quedas = quedas.filter(q => q.t < q.dur);
}

// ---------- Desenho ----------
function corpo(c, b, y = b.y, larg = meiaLarg(b), alt = meiaAlt(b)) {
  const x = b.x, n = b.forma.length;
  const pt = j => { const a = b.rot + (j % n) / n * Math.PI * 2, f = b.forma[j % n]; return [x + Math.cos(a) * larg * f, y + Math.sin(a) * alt * f]; };
  let [ax, ay] = pt(0), [bx, by] = pt(1);
  c.beginPath(); c.moveTo((ax + bx) / 2, (ay + by) / 2);
  for (let j = 1; j <= n; j++) { [ax, ay] = pt(j); [bx, by] = pt(j + 1); c.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); }
  c.closePath();
  const g = c.createRadialGradient(x - larg * 0.35, y - alt * 0.4, b.r * 0.2, x, y, b.r * 1.1);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#f8fafd'); g.addColorStop(1, '#dfe8f1');
  c.fillStyle = g;
  c.shadowColor = 'rgba(40,70,110,.28)'; c.shadowBlur = 6; c.shadowOffsetY = 1; c.fill();
  c.shadowColor = 'transparent'; c.shadowOffsetY = 0;
  c.strokeStyle = 'rgba(140,175,210,.75)'; c.lineWidth = 1; c.stroke();
  c.save(); c.clip(); c.translate(x, y); c.rotate(b.rot); c.fillStyle = grao(c); c.fillRect(-b.r * 2, -b.r * 2, b.r * 4, b.r * 4); c.restore();
}

function bracos(c, b, k) {
  c.strokeStyle = '#6b4a30'; c.lineWidth = Math.max(1.3, b.r * 0.07); c.lineCap = 'round';
  for (const l of [-1, 1]) {
    const x0 = b.x + l * b.r * 0.85, y0 = b.y - b.r * 0.2, w = l * b.r * 0.6 * k, h = -b.r * 0.42 * k;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + w, y0 + h);
    c.moveTo(x0 + w * 0.6, y0 + h * 0.6); c.lineTo(x0 + w * 0.65, y0 + h * 1.15); c.stroke();
  }
}

function cara(c, b, k) {
  const r = b.r;
  c.fillStyle = '#23262b';
  for (const l of [-1, 1]) { c.beginPath(); c.arc(b.x + l * r * 0.32, b.y - r * 0.18, Math.max(1.2, r * 0.11) * k, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#ec7a3c';
  c.beginPath(); c.moveTo(b.x - r * 0.08, b.y - r * 0.04); c.lineTo(b.x + r * 0.42 * k, b.y + r * 0.2); c.lineTo(b.x - r * 0.02, b.y + r * 0.2); c.closePath(); c.fill();
}

export function desenharBolas(c) {
  // bolas a abater-se: descem e alargam enquanto o monte cresce por baixo
  for (const q of quedas) {
    const p = Math.min(1, q.t / q.dur);
    c.globalAlpha = 1 - p * p;
    for (const o of q.bolas) corpo(c, o, o.y + (innerHeight - o.r * 0.45 - o.y) * p * p, o.r * (1 + p * 0.3), o.r * (1 - p * 0.55));
    c.globalAlpha = 1;
  }
  for (const b of bolas) {
    if (b.base) continue;
    const l = pilha(b), cima = l[l.length - 1], k = Math.max(0, cima.cara);
    if (k) bracos(c, l[l.length - 2], k);
    for (const o of l) corpo(c, o);
    if (k) cara(c, cima, k);
  }
}
