// Modo neve: flocos a cair por cima da página, que se acumulam nos cartões (neve-cartoes.js). Agarrar essa
// neve faz bolas e bonecos (neve-bolas.js). Aqui ficam os flocos, o rato e o ciclo de desenho.
import { pref } from './store.js?v=20261228-104400';
import { superficies, flocoNosCartoes, passoCartoes, apagarCartoes, desenharPedacos } from './neve-cartoes.js?v=20261228-104400';
import { agarrar, mover, largar, bolaEm, neveEm, aArrastar, passoBolas, desenharBolas, apagarBolas } from './neve-bolas.js?v=20261228-104400';

const QTD = 45;           // flocos a cair ao mesmo tempo
const RAIO_RATO = 90;     // alcance do "sopro" do rato nos flocos

let cv, c, flocos = [], sup = [], ligado = false, raf = 0, ultimo = 0, t = 0, engolir = false;
const rato = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };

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
}

const alvo = () => Math.round(QTD * Math.min(1.6, innerWidth / 1400));

// ---------- Rato ----------
// Botões e campos que estejam por baixo da neve de um cartão continuam a funcionar
function podeAgarrar(e) {
  if (document.querySelector('dialog[open]')) return false;
  if (bolaEm(e.clientX, e.clientY)) return true;
  const s = neveEm(sup, e.clientX, e.clientY), util = e.target.closest?.('button, a, input, select, textarea, summary, label, [role="menu"], [role="button"]');
  return !!s && !(util && (s.el.contains(util) ? util !== s.el : !util.contains(s.el)));
}

function baixar(e) {
  if (e.button !== 0 || !ligado || !podeAgarrar(e) || !agarrar(sup, e.clientX, e.clientY)) return;
  e.preventDefault(); e.stopPropagation();
  document.documentElement.classList.add('neve-agarrar');
  addEventListener('pointerup', soltar, true);
  addEventListener('pointercancel', soltar, true);
}
function soltar() {
  removeEventListener('pointerup', soltar, true);
  removeEventListener('pointercancel', soltar, true);
  document.documentElement.classList.remove('neve-agarrar');
  // depois de arrastar, o clique que vem a seguir não chega à página
  if (largar(sup)) { engolir = true; setTimeout(() => { engolir = false; }, 0); }
}
const engolirClique = e => { if (engolir) { e.preventDefault(); e.stopPropagation(); engolir = false; } };
const semArrastarLigacoes = e => { if (aArrastar()) e.preventDefault(); };

function mexer(e) {
  const agora = performance.now(), dt = Math.max(8, agora - rato.t) / 1000;
  if (rato.x > -900) { rato.vx = (e.clientX - rato.x) / dt; rato.vy = (e.clientY - rato.y) / dt; }
  rato.x = e.clientX; rato.y = e.clientY; rato.t = agora;
  if (aArrastar()) mover(e.clientX, e.clientY);
  else document.documentElement.classList.toggle('neve-mao', podeAgarrar(e));
}
const sair = () => { if (!aArrastar()) { rato.x = rato.y = -999; rato.vx = rato.vy = 0; } };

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

  if (pref('neveAcumula')) sup = superficies(); else if (sup.length) { sup = []; apagarCartoes(); apagarBolas(); }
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
    const yAntes = f.y;
    f.x += f.vx * dt; f.y += f.vy * dt;
    if (f.x < esq - 30 || f.x > innerWidth + 30 || f.y > innerHeight + 10) { vivos.push(novoFloco(true)); continue; }
    if (f.vy > 0 && flocoNosCartoes(sup, f, yAntes)) continue;
    vivos.push(f);
  }
  flocos = vivos;
  passoBolas(sup, dt);
  passoCartoes(sup, dt, t);
  desenhar();
}

// ---------- Desenho ----------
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
  desenharPedacos(c);
  desenharBolas(c, sup);
  c.restore();
}

const visivel = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (ligado && !raf) { ultimo = 0; raf = requestAnimationFrame(passo); } };
const fimArrasto = () => { if (aArrastar()) soltar(); };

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
    addEventListener('dragstart', semArrastarLigacoes, true);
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
    removeEventListener('dragstart', semArrastarLigacoes, true);
    removeEventListener('blur', fimArrasto);
    document.removeEventListener('pointerleave', sair);
    document.removeEventListener('visibilitychange', visivel);
    document.documentElement.classList.remove('neve-mao', 'neve-agarrar');
    fimArrasto(); apagarCartoes(); apagarBolas(); cv?.remove(); cv = null; flocos = []; sup = [];
  }
}
