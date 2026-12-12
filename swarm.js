// Agent Swarm plaque: a swarm of agents converges on a ticket, opens a PR, gets it reviewed and merged, then moves on.
// Static frame under prefers-reduced-motion; pauses when the plaque is off screen.
(function () {
  const canvas = document.querySelector('[data-swarm]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const status = document.querySelector('[data-swarm-status]');
  const steps = [...document.querySelectorAll('[data-swarm-step]')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const AZURE = '61, 139, 255';
  const N = 110;
  let W = 0, H = 0, dpr = 1;
  let agents = [];
  let target = { x: 0, y: 0 };
  let phase = 0;            // 0 pick, 1 build, 2 review, 3 merged
  let phaseT = 0;
  let pr = null;            // { x, y, a }
  let running = false, last = 0;
  const labels = ['picking a ticket', 'agents building', 'CI + AI review', 'merged'];
  const durations = [1.6, 3.2, 1.8, 1.6];

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function newTarget() {
    const m = 54;
    let x, y;
    do { x = m + Math.random() * (W - 2 * m); y = m + Math.random() * (H - 2 * m - 20); }
    while (Math.hypot(x - target.x, y - target.y) < Math.min(W, H) * 0.35);
    target = { x, y };
  }
  function init() {
    resize();
    target = { x: W * 0.62, y: H * 0.45 };
    agents = Array.from({ length: N }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - .5) * 40, vy: (Math.random() - .5) * 40,
      r: 1.3 + Math.random() * 1.4, ph: Math.random() * 6.28
    }));
  }
  function setPhase(p) {
    phase = p; phaseT = 0;
    if (status) status.textContent = labels[p];
    steps.forEach((s, i) => s.classList.toggle('is-on', i <= p));
    if (p === 0) { newTarget(); pr = null; }
    if (p === 2) pr = { x: target.x, y: target.y - 34, a: 0 };
  }

  function step(dt) {
    phaseT += dt;
    if (phaseT > durations[phase]) setPhase((phase + 1) % 4);
    const pull = phase === 1 ? 2.6 : phase === 0 ? 1.1 : 1.7;
    const orbit = phase === 1 ? 40 : 58;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const dx = target.x - a.x, dy = target.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      // pull toward the ticket, swirl around it
      const want = d > orbit ? pull : -0.6;
      a.vx += (dx / d) * want * 60 * dt + (-dy / d) * 34 * dt;
      a.vy += (dy / d) * want * 60 * dt + (dx / d) * 34 * dt;
      // light separation from a few neighbours
      for (let k = 1; k <= 3; k++) {
        const b = agents[(i + k * 17) % agents.length];
        const sx = a.x - b.x, sy = a.y - b.y, sd = sx * sx + sy * sy;
        if (sd < 120 && sd > 0.01) { a.vx += sx / sd * 40 * dt * 10; a.vy += sy / sd * 40 * dt * 10; }
      }
      a.ph += dt * 3;
      a.vx += Math.cos(a.ph) * 12 * dt; a.vy += Math.sin(a.ph * 1.3) * 12 * dt;
      const sp = Math.hypot(a.vx, a.vy), max = phase === 1 ? 150 : 120;
      if (sp > max) { a.vx *= max / sp; a.vy *= max / sp; }
      a.vx *= 0.985; a.vy *= 0.985;
      a.x += a.vx * dt; a.y += a.vy * dt;
    }
    if (pr) pr.a = Math.min(1, pr.a + dt * 3);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    // links between nearby agents
    ctx.lineWidth = 1;
    for (let i = 0; i < agents.length; i += 2) {
      const a = agents[i], b = agents[(i + 7) % agents.length];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 46) { ctx.strokeStyle = `rgba(${AZURE}, ${0.22 * (1 - d / 46)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    // agents
    for (const a of agents) {
      ctx.fillStyle = `rgba(${AZURE}, .18)`; ctx.beginPath(); ctx.arc(a.x, a.y, a.r * 3.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#d6e6ff'; ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.283); ctx.fill();
    }
    // ticket
    const tw = 62, th = 30;
    const tColor = phase === 3 ? '120, 255, 214' : AZURE;
    ctx.fillStyle = `rgba(${tColor}, .12)`; ctx.strokeStyle = `rgba(${tColor}, .9)`;
    roundRect(target.x - tw / 2, target.y - th / 2, tw, th, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = `rgb(${tColor})`; ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(phase === 3 ? 'merged' : 'ticket', target.x, target.y + 1);
    // PR badge
    if (pr) {
      ctx.globalAlpha = pr.a;
      ctx.fillStyle = '#3d8bff'; roundRect(pr.x - 30, pr.y - 30 - 11 * (1 - pr.a), 60, 22, 11); ctx.fill();
      ctx.fillStyle = '#051024'; ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText(phase === 3 ? 'PR ✓' : 'PR', pr.x, pr.y - 19 - 11 * (1 - pr.a));
      ctx.globalAlpha = 1;
    }
  }
  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    step(dt); draw();
    requestAnimationFrame(frame);
  }

  init();
  if (reduce) {
    // static frame: agents gathered around a merged ticket
    agents.forEach((a, i) => { const ang = i * 2.39996, rad = 18 + (i % 23) * 2.6; a.x = target.x + Math.cos(ang) * rad * 1.6; a.y = target.y + Math.sin(ang) * rad; });
    phase = 3; pr = { x: target.x, y: target.y - 34, a: 1 };
    if (status) status.textContent = labels[3];
    steps.forEach(s => s.classList.add('is-on'));
    draw();
    window.addEventListener('resize', () => { resize(); draw(); });
    return;
  }
  setPhase(0);
  window.addEventListener('resize', () => { resize(); draw(); });
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    else if (!e.isIntersecting) running = false;
  });
  io.observe(canvas);
})();
