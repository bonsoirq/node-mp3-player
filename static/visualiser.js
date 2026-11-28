export const initVisualiser = (audio, canvas) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const g = canvas.getContext('2d');
  const BARS = 32;
  let ctx, analyser, bins, frame;

  const clear = () => {
    cancelAnimationFrame(frame);
    g.clearRect(0, 0, canvas.width, canvas.height);
  };

  const draw = () => {
    const w = Math.round(canvas.clientWidth * devicePixelRatio);
    const h = Math.round(canvas.clientHeight * devicePixelRatio);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    analyser.getByteFrequencyData(bins);
    g.clearRect(0, 0, w, h);
    g.fillStyle = getComputedStyle(canvas).color;
    const step = w / BARS;
    const barW = step * 0.6;
    g.beginPath();
    for (let i = 0; i < BARS; i++) {
      // log-spaced bin ranges, ~40 Hz to ~7 kHz at 44.1 kHz
      const [lo, hi] = [i, i + 1].map((n) => Math.round(2 * (bins.length / 3) ** (n / BARS)));
      const v = Math.max(...bins.subarray(lo, Math.max(hi, lo + 1)));
      const barH = Math.max((v / 255) * h, barW);
      g.roundRect(i * step + (step - barW) / 2, h - barH, barW, barH, [barW / 2, barW / 2, 0, 0]);
    }
    g.fill();
    frame = requestAnimationFrame(draw);
  };

  audio.addEventListener('play', () => {
    if (!ctx) {
      ctx = new AudioContext();
      analyser = Object.assign(ctx.createAnalyser(), { fftSize: 2048 });
      ctx.createMediaElementSource(audio).connect(analyser).connect(ctx.destination);
      bins = new Uint8Array(analyser.frequencyBinCount);
    }
    ctx.resume();
    cancelAnimationFrame(frame);
    draw();
  });
  audio.addEventListener('pause', clear);
  audio.addEventListener('emptied', clear);
};
