/* Home hero (December 5, 2026 redesign): the green dotted half orb from commit 1e85179, with "Your business"
   at its centre. Lines build outward to a few kinds of nearby businesses that could host your sign, the
   neighbours link up into one network, and three branches run straight from your business to the three
   services below. The names come from the page (.orb-hub-label and .orb-hosts), so the canvas only draws them.
   The orb is small: about a quarter of the figure's width each side of centre, so the branches to the
   outer photos reach past its left and right edges. The whole build, turn included, ends in under five
   seconds and then rests on a still frame; a click or tap on the orb plays it again.
   Reduced motion: the finished network, still. Once built, it stays built for the rest of the visit. */
(() => {
  const figure = document.querySelector('.service-orb');
  const canvas = figure && figure.querySelector('.orb-canvas');
  const stage = figure && figure.querySelector('.orb-network');
  if (!canvas || !stage || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hubLabel = (stage.querySelector('.orb-hub-label')?.textContent || 'Your business').trim();
  // Home spots on the rim of the dome, left to right (degrees from the centre of the base; 270 is straight up).
  // Each name sits just outside the dome, so the dotted silhouette stays clear and the names stay full size.
  // A few hosts read better than many: four spots, none straight up, so your business has the middle to itself.
  const items = [...stage.querySelectorAll('.orb-hosts li')];
  const SPOTS = items.length <= 4
    ? [{ a: 200, r: .9 }, { a: 243, r: .92 }, { a: 297, r: .92 }, { a: 340, r: .9 }]
    : [{ a: 194, r: .9 }, { a: 222, r: .9 }, { a: 249, r: .92 }, { a: 291, r: .92 }, { a: 318, r: .9 }, { a: 346, r: .9 }];
  const hosts = items.slice(0, SPOTS.length).map((li, i) => ({ label: li.textContent.trim(), ...SPOTS[i] }));
  // Neighbours: each host links to the next around the dome.
  const LINKS = (hosts.length <= 4 ? [[0, 1], [1, 2], [2, 3]] : [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 2], [3, 5]])
    .filter(([a, b]) => hosts[a] && hosts[b]);

  let W = 0, H = 0, dpr = 1, R = 0, cx = 0, base = 0, fs = 13, hubFs = 14, family = 'sans-serif';
  let hub = { x: 0, y: 0 }, anchors = [], colors = {};
  const readColors = () => {
    const s = getComputedStyle(figure), v = (n, f) => s.getPropertyValue(n).trim() || f;
    colors = { dot: v('--orb-dot', '#123F31'), line: v('--orb-line', '#1F6A52'), gold: v('--orb-gold', '#B8903F'),
      ink: v('--orb-ink', '#1C3A2C'), chip: v('--orb-chip', '#fff'), rule: v('--orb-rule', '#D5E0D5') };
    family = s.fontFamily || family;
  };

  // Fibonacci sphere: evenly spread points, fixed; only rotation moves them. Fewer points on a smaller orb.
  let pts = [];
  const sphere = (n) => {
    pts = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), t = i * 2.399963229728653;
      pts.push([Math.cos(t) * r, y, Math.sin(t) * r, 0.6 + 0.4 * Math.sin(i * 12.9898)]);
    }
  };

  // Labels: white pills with the business type; your business is a dark pill with a gold dot, the hub itself.
  const DOT = 4.5;
  const pillSize = (text, strong) => {
    ctx.font = `${strong ? 700 : 600} ${strong ? hubFs : fs}px ${family}`;
    const pad = fs > 12 ? 22 : W < 290 ? 14 : 17;
    return [Math.ceil(ctx.measureText(text).width) + pad + (strong ? DOT * 2 + 7 : 0), strong ? hubFs + 15 : fs + 12];
  };
  const nodeR = () => (R < 170 ? 5.5 : 6.5);
  // where: 'above' or 'below' the marker (centred on it), to its 'left' or 'right' (level with it), or 'center'
  function pillAt(x, y, text, strong, where) {
    const [w, h] = pillSize(text, strong), gap = nodeR() + 5;
    if (where === 'center') return [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    if (where === 'left' || where === 'right') {
      const left = where === 'left' ? x - gap - w : x + gap;
      return [left, y - h / 2, left + w, y + h / 2];
    }
    const left = Math.max(3, Math.min(W - w - 3, x - w / 2));
    const top = where === 'below' ? y + gap : y - gap - h;
    return [left, top, left + w, top + h];
  }
  const ring = (x, y, r) => [x - r, y - r, x + r, y + r];
  const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const area = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

  // Your business sits at the centre of the dome as a dark pill; every line leaves from behind it. Every host
  // gets a spot near its home on the rim where its marker and its pill clear your business, the other hosts
  // and the edges of the drawing. Names point away from the centre: above the marker near the top of the dome,
  // beside it lower down.
  function layout() {
    let clear = true;
    const tall = pillSize(hubLabel, true)[1];
    hub = { x: cx, y: base - Math.max(R * .4, tall / 2 + 10) };
    hub.pill = pillAt(hub.x, hub.y, hubLabel, true, 'center');
    const taken = [[hub.pill[0] - 4, hub.pill[1] - 4, hub.pill[2] + 4, hub.pill[3] + 4]];
    const inside = (b) => b[0] >= 2 && b[2] <= W - 2 && b[1] >= 2 && b[3] <= base - 4;
    const order = hosts.length <= 4 ? [0, 3, 1, 2] : [1, 4, 0, 5, 2, 3];
    for (const i of order.filter((i) => hosts[i])) {
      const h = hosts[i];
      let pick = null, fallback = null, worst = Infinity;
      const out = h.a < 270 ? 'left' : 'right';
      const order = Math.abs(h.a - 270) < 30 ? ['above', out, 'below'] : [out, 'above', 'below'];
      search: for (const where of order) {
        for (const dr of [0, -.04, .04, -.08, -.12, -.18, -.26, -.34]) {
          for (const da of [0, 4, -4, 8, -8, 12, -12, 16, -16, 20, -20, 26, -26]) {
            const r = h.r + dr, a = (h.a + da) * Math.PI / 180;
            if (r < .3 || r > .97) continue;
            const x = cx + Math.cos(a) * R * r, y = base + Math.sin(a) * R * r;
            if (y > base - nodeR() - 8) continue;
            const pill = pillAt(x, y, h.label, false, where), dot = ring(x, y, nodeR() + 3);
            if (inside(pill) && inside(dot) && !taken.some((t) => hit(pill, t) || hit(dot, t))) { pick = { x, y, pill }; break search; }
            const cost = taken.reduce((c, t) => c + area(pill, t) + area(dot, t), 0) + (inside(pill) ? 0 : 1e5);
            if (cost < worst) { worst = cost; fallback = { x, y, pill }; }
          }
        }
      }
      if (!pick) clear = false;
      Object.assign(h, pick || fallback);
      taken.push(h.pill, ring(h.x, h.y, nodeR() + 3));
    }
    return clear;
  }

  function measure() {
    const box = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect();
    if (!box.width || !s.width) return false;
    W = box.width; H = box.height;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = s.left - box.left + s.width / 2;
    base = s.bottom - box.top - 2;
    // a small orb: narrower than the photo row, so the outer branches leave it on both sides
    R = Math.max(78, Math.min(s.height - 8, s.width * .27, 150));
    fs = s.width >= 400 ? 13 : 12;
    hubFs = s.width >= 300 ? fs + 1 : s.width >= 290 ? fs : fs - 1;   // a touch smaller on the very narrowest screens
    anchors = [...figure.querySelectorAll('.orb-service picture')].map((p) => {
      const r = p.getBoundingClientRect();
      return { x: r.left - box.left + r.width / 2, y: r.top - box.top };
    });
    readColors();
    // If a name has no clear spot, try the 12px names. A smaller orb would only crowd names that keep their size,
    // so below that the least-overlap spot stands.
    if (!layout() && fs > 12) { fs = 12; hubFs = 13; layout(); }
    const n = Math.round(Math.max(560, Math.min(2000, R * R * .04)));
    if (n !== pts.length) sphere(n);
    return true;
  }

  const ease = (v) => v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;          // in-out, for the lines
  const back = (v) => 1 + 2.2 * Math.pow(v - 1, 3) + 1.2 * Math.pow(v - 1, 2);            // a soft overshoot, for the pops
  const clamp = (v) => Math.max(0, Math.min(1, v));

  // The build, in seconds: your business, then each host on a steady beat sweeping left to right, then the
  // neighbour links, then the three branches straight down to the services. Then the last ripples fade, the
  // orb's slow turn eases to a stop and a gold ring settles round your business: from then on nothing moves.
  const DELAY = .2, LEAD = .4, BEAT = .4, DRAW = .38, POP = .32, LINK = .36, STEP = .06, BRANCH = .5;
  const landed = (i) => LEAD + i * BEAT + DRAW;
  const linksFrom = () => landed(Math.max(0, hosts.length - 1));
  const branchFrom = () => linksFrom() + LINKS.length * STEP + LINK * .6;
  const doneAt = () => Math.max(landed(hosts.length - 1) + POP, branchFrom() + BRANCH);
  const restAt = () => doneAt() + .75;                        // the last ripple has faded and the ring has settled
  const TURN = .45;                                            // how far the dots turn during one build
  const spin = (t) => TURN * (1 - Math.cos(Math.PI * clamp((t + DELAY) / (restAt() + DELAY)))) / 2;
  let rotFrom = .6;                                            // where the dots start
  const turned = (t) => rotFrom + spin(t);

  const capsule = (x0, y0, x1, y1) => {
    const h = y1 - y0;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, y0, x1 - x0, h, h / 2);
    else { const r = h / 2; ctx.moveTo(x0 + r, y0); ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r); ctx.arcTo(x0, y1, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r); ctx.closePath(); }
  };
  function pill(b, text, strong, alpha) {
    if (alpha <= 0) return;
    const [x0, y0, x1, y1] = b, h = y1 - y0;
    ctx.globalAlpha = alpha;
    capsule(x0, y0, x1, y1);
    ctx.fillStyle = strong ? colors.ink : colors.chip; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = strong ? colors.ink : colors.rule; ctx.stroke();
    let tx = (x0 + x1) / 2;
    if (strong) {
      // the gold dot that marks your business, at the start of its name
      const dx = x0 + h / 2 + 1, dy = y0 + h / 2;
      const lit = ctx.createRadialGradient(dx - DOT * .35, dy - DOT * .4, DOT * .1, dx, dy, DOT);
      lit.addColorStop(0, '#E9CD8A'); lit.addColorStop(.6, colors.gold); lit.addColorStop(1, '#8F6C2C');
      ctx.fillStyle = lit; ctx.beginPath(); ctx.arc(dx, dy, DOT, 0, 6.283); ctx.fill();
      tx += DOT + 3.5;
    }
    ctx.font = `${strong ? 700 : 600} ${strong ? hubFs : fs}px ${family}`;
    ctx.fillStyle = strong ? '#fff' : colors.ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText(text, tx, y0 + h / 2 + .5);
  }
  const ripple = (t, x, y, start, from, to, alpha, color) => {
    const k = clamp((t - start) / .75); if (k <= 0 || k >= 1) return;
    ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.globalAlpha = alpha * (1 - k);
    ctx.beginPath(); ctx.arc(x, y, from + (to - from) * ease(k), 0, 6.283); ctx.stroke();
  };
  const line = (x0, y0, x1, y1, k) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); ctx.stroke(); };

  function draw(t, rot) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // A soft shadow where the orb meets the ground, so it sits on the page rather than floating on it.
    ctx.save(); ctx.translate(cx, base + 1); ctx.scale(1, .085);
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.05);
    shade.addColorStop(0, 'rgba(18,63,49,.16)'); shade.addColorStop(1, 'rgba(18,63,49,0)');
    ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(0, 0, R * 1.05, 0, 6.283); ctx.fill();
    ctx.restore();

    // Dots: strongest at the orb's rim, fading toward its centre so the network inside stays clean. Depth
    // gives it volume: dots on the near side are larger and darker, dots on the far side small and faint.
    // The orb sits on its base, so nothing below the base is drawn.
    const cr = Math.cos(rot), sr = Math.sin(rot), tilt = -0.32, ct = Math.cos(tilt), st = Math.sin(tilt);
    ctx.fillStyle = colors.dot;
    for (const [x0, y0, z0, k] of pts) {
      const x1 = x0 * cr + z0 * sr, z1 = -x0 * sr + z0 * cr;
      const y2 = y0 * ct - z1 * st, z2 = y0 * st + z1 * ct;
      const px = cx + x1 * R, py = base + y2 * R;
      if (py > base - 1 || px < -2 || px > W + 2 || py < -2) continue;
      const e = clamp((Math.hypot(x1, y2) - 0.3) / 0.65), edge = e * e * (3 - 2 * e), near = (z2 + 1) / 2;
      ctx.globalAlpha = (0.06 + 0.94 * edge) * (0.3 + 0.7 * near) * (0.55 + 0.45 * k);
      ctx.beginPath(); ctx.arc(px, py, 0.6 + 0.9 * near, 0, 6.283); ctx.fill();
    }
    if (t < 0) { ctx.globalAlpha = 1; return; }

    ctx.lineCap = 'round';
    const done = doneAt();
    // the neighbour links, lighter than the lines from your business
    ctx.strokeStyle = colors.line; ctx.lineWidth = 1.1;
    LINKS.forEach(([a, b], j) => {
      const k = ease(clamp((t - linksFrom() - j * STEP) / LINK));
      if (k > 0) { ctx.globalAlpha = .32; line(hosts[a].x, hosts[a].y, hosts[b].x, hosts[b].y, k); }
    });
    // the lines from your business out to each host, with a bright tip while they travel
    hosts.forEach((h, i) => {
      const k = ease(clamp((t - LEAD - i * BEAT) / DRAW));
      if (k <= 0) return;
      ctx.strokeStyle = colors.line; ctx.lineWidth = 1.4; ctx.globalAlpha = .6;
      line(hub.x, hub.y, h.x, h.y, k);
      if (k < 1) { ctx.fillStyle = colors.line; ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(hub.x + (h.x - hub.x) * k, hub.y + (h.y - hub.y) * k, 3.2, 0, 6.283); ctx.fill(); }
    });
    // three branches, each straight from your business to one service
    const k = ease(clamp((t - branchFrom()) / BRANCH));
    if (k > 0) {
      for (const a of anchors) {
        ctx.strokeStyle = colors.line; ctx.lineWidth = 1.5; ctx.globalAlpha = .7;
        line(hub.x, hub.y, a.x, a.y, k);
        if (k < 1) { ctx.fillStyle = colors.line; ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(hub.x + (a.x - hub.x) * k, hub.y + (a.y - hub.y) * k, 3.2, 0, 6.283); ctx.fill(); }
        ripple(t, a.x, a.y, branchFrom() + BRANCH, 6, 22, .5, colors.gold);
      }
    }
    // the hosts pop in where their line lands, with a small ripple
    hosts.forEach((h, i) => {
      const at = landed(i), pop = clamp((t - at) / POP);
      if (t < at) return;
      ripple(t, h.x, h.y, at, nodeR() + 4, nodeR() + 20, .45, colors.line);
      const s = Math.max(.01, back(pop));
      ctx.globalAlpha = Math.min(1, pop * 2.2);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = colors.line; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(h.x, h.y, nodeR() * s, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = colors.line; ctx.beginPath(); ctx.arc(h.x, h.y, 2.3 * s, 0, 6.283); ctx.fill();
    });
    // the names, last, so no line ever runs over them
    hosts.forEach((h, i) => {
      const k = ease(clamp((t - landed(i) - .16) / .34));
      if (k > 0) { const dy = (1 - k) * 6; pill([h.pill[0], h.pill[1] + dy, h.pill[2], h.pill[3] + dy], h.label, false, k); }
    });
    // your business: first on the orb, a ripple as it arrives and a soft one as each host connects; once the
    // build is done a thin gold ring settles round it
    const [px0, py0, px1, py1] = hub.pill, pr = (py1 - py0) / 2;
    const glow = (start, grow, alpha) => {
      const g = clamp((t - start) / .75); if (g <= 0 || g >= 1) return;
      const d = grow * ease(g); ctx.strokeStyle = colors.gold; ctx.lineWidth = 1.5; ctx.globalAlpha = alpha * (1 - g);
      capsule(px0 - d, py0 - d, px1 + d, py1 + d); ctx.stroke();
    };
    glow(0, 26, .6);
    hosts.forEach((h, i) => glow(landed(i), 12, .3));
    const hk = ease(clamp(t / .45));
    if (hk > 0) { const s = .85 + .15 * back(clamp(t / .55)), w = (px1 - px0) * s / 2, hh = pr * s;
      pill([hub.x - w, hub.y - hh, hub.x + w, hub.y + hh], hubLabel, true, hk); }
    if (t > done) {
      ctx.strokeStyle = colors.gold; ctx.lineWidth = 1.6;
      ctx.globalAlpha = .55 * ease(clamp((t - done) / .6));
      capsule(px0 - 4, py0 - 4, px1 + 4, py1 + 4); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // State: how far into the build we are, in seconds (null until it starts; the clock only runs while the orb is
  // drawn, so a visitor who scrolls away or switches tabs still sees the build), and whether the hero is on
  // screen. The turn follows the clock, so every frame after the build is the same still picture.
  const KEY = 'own-network-built';
  let clock = null, last = performance.now(), onScreen = true, ready = false, frameQueued = false;
  try { if (sessionStorage.getItem(KEY) === '1') clock = 1e6; } catch (e) {}
  if (reduce) clock = 1e6;
  const elapsed = () => (clock === null ? -1 : clock);
  const markBuilt = () => {
    const built = elapsed() >= doneAt(), state = built ? 'built' : 'building';
    if (figure.dataset.network !== state) figure.dataset.network = state;
    if (built) { try { sessionStorage.setItem(KEY, '1'); } catch (e) {} }
  };
  const paint = () => { draw(elapsed(), turned(elapsed())); markBuilt(); };
  const moving = () => clock !== null && clock < restAt();

  function frame(now) {
    frameQueued = false;
    if (!ready) return;
    const dt = Math.min(250, now - last); last = now;   // follow the clock even on a slow device, so the build still ends in time
    if (!onScreen || !moving()) return;          // the observer queues the next frame when it is back
    clock = Math.min(restAt(), clock + dt / 1000);
    paint();
    queue();
  }
  const queue = () => { if (!reduce && !frameQueued && moving()) { frameQueued = true; requestAnimationFrame(frame); } };
  // after a re-measure, draw at once so the cleared canvas is never shown blank
  const refresh = () => { ready = measure(); if (ready) paint(); queue(); };

  new ResizeObserver(refresh).observe(figure);
  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;   // the latest record wins
    if (!onScreen) return;
    last = performance.now();
    // the build starts a moment after the orb is first on screen
    if (clock === null) clock = -DELAY;
    queue();
  }).observe(canvas);
  document.fonts && document.fonts.ready.then(refresh);
  // browser zoom or a move to a sharper screen changes the pixel ratio without resizing the figure
  const watchRatio = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { refresh(); watchRatio(); }, { once: true });
  watchRatio();
  // a click or tap on the orb plays the build again
  if (!reduce) stage.addEventListener('click', () => {
    rotFrom = turned(elapsed()) - spin(0);     // carry on turning from where the dots are now
    clock = 0; last = performance.now();
    if (ready) paint();
    queue();
  });
  // for checks: where everything was drawn
  canvas.orbLayout = () => ({ R, fs, cx, base, rest: restAt() + DELAY, hub: { x: hub.x, y: hub.y, pill: hub.pill, label: hubLabel },
    hosts: hosts.map(({ label, x, y, pill }) => ({ label, x, y, pill })), anchors, links: LINKS });
})();

