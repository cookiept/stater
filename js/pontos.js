// Cabeçalho de cada marca: nuvem de pontos nas cores da marca.

const aleatorio = semente => {
  let s = 0;
  for (const ch of semente) s = (s * 31 + ch.charCodeAt(0)) % 2147483647;
  s = s || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export function desenharPontos(canvas, { id, cores }) {
  const caixa = canvas.parentElement.getBoundingClientRect();
  const w = Math.round(caixa.width), h = Math.round(caixa.height);
  if (!w || !h) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr; canvas.height = h * dpr;
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const rnd = aleatorio(id);
  const paleta = cores;
  const passo = 12, inicio = w * 0.38, cheio = w * 0.7;
  for (let x = inicio; x < w; x += passo) {
    const f = Math.min(1, (x - inicio) / (cheio - inicio));
    for (let y = passo / 2; y < h; y += passo) {
      if (rnd() > f * 0.95) continue;
      c.globalAlpha = 0.25 + 0.75 * f * rnd();
      c.fillStyle = paleta[Math.floor(rnd() * paleta.length)];
      c.beginPath();
      c.arc(x + passo / 2, y, 2 + rnd() * 2.2 * f, 0, Math.PI * 2);
      c.fill();
    }
  }
}
