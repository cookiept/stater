// Cabeçalho de cada marca: logo + nome à esquerda e uma nuvem de pontos, nas cores da marca, a sair do lado direito.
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
  const cx = w + 30, cy = h / 2, passo = 13, raioLogo = 40, alcance = Math.max(260, w * 0.55);
  for (let x = 0; x < w; x += passo) {
    for (let y = passo / 2; y < h; y += passo) {
      const px = x + passo / 2, dist = Math.hypot(px - cx, y - cy);
      if (dist < raioLogo) continue;
      // longe da borda arredondada do cartão
      if (px < 14 || px > w - 14 || y < 10 || y > h - 10) continue;
      // mais pontos e maiores junto à direita; vão rareando para a esquerda (o nome fica limpo)
      if (dist > raioLogo + alcance) continue;
      const t = Math.min(1, (dist - raioLogo) / alcance);
      const forca = Math.pow(1 - t, 1.25);
      if (rnd() > forca * 0.8) continue;
      c.globalAlpha = 0.25 + 0.75 * forca * (0.5 + rnd() / 2);
      c.fillStyle = cores[Math.floor(rnd() * cores.length)];
      c.beginPath();
      c.arc(px, y, 1.2 + forca * (1.5 + rnd() * 3.2), 0, Math.PI * 2);
      c.fill();
    }
  }
}
