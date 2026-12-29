// Ecrã de carregamento: o logo do grupo numa rotunda, com "carros" nas 4 cores sempre a circular
// (no sentido contrário aos ponteiros, como em Portugal). Os carros são divs com animação CSS de
// rotação, que continua a andar mesmo quando o browser está ocupado a ler um Excel grande.
import { logo } from './logos.js?v=20261229-090044';

const CORES = ['#f49a1e', '#00853f', '#00b2dc', '#b2bb1e'];
const CARROS = [
  { cor: 0, t: 4.2, a: 0 }, { cor: 1, t: 4.2, a: 120 }, { cor: 2, t: 4.2, a: 240 },
  { cor: 3, t: 5.6, a: 60 }, { cor: 0, t: 5.6, a: 200 }, { cor: 2, t: 3.4, a: 300 },
];

let el = null, desde = 0, pedidos = 0;

export function mostrarCarregamento(texto = 'A carregar…') {
  pedidos++;
  if (!el) {
    el = document.createElement('div');
    el.className = 'carregamento';
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <div class="cg-caixa">
        <div class="cg-rotunda" aria-hidden="true">
          <span class="cg-anel"></span>
          <span class="cg-logo">${logo('grupo')}</span>
          ${CARROS.map(c => `<span class="cg-orbita" style="--t:${c.t}s;--a:${c.a}deg"><i style="background:${CORES[c.cor]}"></i></span>`).join('')}
        </div>
        <span class="cg-txt"></span>
      </div>`;
    document.body.appendChild(el);
    desde = performance.now();
    requestAnimationFrame(() => el?.classList.add('is-in'));
  }
  el.querySelector('.cg-txt').textContent = texto;
  // dá ao browser tempo para pintar o ecrã antes do trabalho pesado começar
  return new Promise(r => setTimeout(r, 60));
}

// Fecha (fica pelo menos meio segundo, para não piscar)
export async function esconderCarregamento() {
  pedidos = Math.max(0, pedidos - 1);
  if (pedidos || !el) return;
  const falta = 500 - (performance.now() - desde);
  if (falta > 0) await new Promise(r => setTimeout(r, falta));
  if (pedidos || !el) return;
  const e = el; el = null;
  e.classList.remove('is-in');
  setTimeout(() => e.remove(), 200);
}
