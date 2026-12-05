/* Home hero (December 5, 2026, the owner's pick again): the green dotted half orb from commit 1e85179.
   Your business sits at its gold centre. Lines build outward to the kinds of nearby businesses that could
   host your stand, the neighbours link up into one network, and the same lines run on to the three service
   photos. The names come from the page (.orb-hub-label and .orb-hosts), so the canvas only draws them.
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
  const SPOTS = [{ a: 194, r: .9 }, { a: 222, r: .9 }, { a: 249, r: .92 }, { a: 291, r: .92 }, { a: 318, r: .9 }, { a: 346, r: .9 }];
  const hosts = [...stage.querySelectorAll('.orb-hosts li')].slice(0, SPOTS.length)
    .map((li, i) => ({ label: li.textContent.trim(), ...SPOTS[i] }));
  // Neighbours: each host links to the next around the dome, and the outer ring closes over each side.
  const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 2], [3, 5]].filter(([a, b]) => hosts[a] && hosts[b]);

  let W = 0, H = 0, dpr = 1, R = 0, cx = 0, base = 0, split = 0, fs = 13, hubFs = 14, family = 'sans-serif';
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

  // Labels: white pills with the business type, a dark pill for your business (as in 1e85179).
  const pillSize = (text, strong) => {
    ctx.font = `${strong ? 700 : 600} ${strong ? hubFs : fs}px ${family}`;
    return [Math.ceil(ctx.measureText(text).width) + (fs > 12 ? 22 : W < 290 ? 14 : 17), strong ? hubFs + 15 : fs + 12];
  };
  const nodeR = () => (R < 170 ? 5.5 : 6.5), hubR = () => (R < 170 ? 9 : 10.5);
  // where: 'above' or 'below' the marker (centred on it), or to its 'left' or 'right' (level with it)
  function pillAt(x, y, text, strong, where) {
    const [w, h] = pillSize(text, strong), gap = (strong ? hubR() : nodeR()) + 5;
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

  // Your business sits at the centre of the dome with its name just under the gold dot, so every line leaves
  // the dot in plain view (the stem to the photos runs down behind the name). Every host gets a spot near its
  // home on the rim where its marker and its pill clear your business, the other hosts and the edges of the
  // drawing. Names point away from the centre: above the marker at the top of the dome, beside it lower down.
  function layout() {
    let clear = true;
    const tall = pillSize(hubLabel, true)[1];
    hub = { x: cx, y: base - Math.max(R * .3, hubR() + 5 + tall + 8) };
    hub.pill = pillAt(hub.x, hub.y, hubLabel, true, 'below');
    const taken = [hub.pill, ring(hub.x, hub.y, hubR() + 4)];
    const inside = (b) => b[0] >= 2 && b[2] <= W - 2 && b[1] >= 2 && b[3] <= base - 4;
    for (const i of [1, 4, 0, 5, 2, 3].filter((i) => hosts[i])) {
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
    const key = figure.querySelector('.orb-service-key');
    split = key ? key.getBoundingClientRect().bottom - box.top + 2 : base + 14;
    anchors = [...figure.querySelectorAll('.orb-thumb picture')].map((p) => {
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
  // neighbour links, then the branches out to the service photos. Then the last ripples fade, the orb's slow
  // turn eases to a stop and the gold ring settles round your business: from then on nothing moves.
  const DELAY = .2, LEAD = .4, BEAT = .34, DRAW = .36, POP = .32, LINK = .36, STEP = .05, STEM = .25, BRANCH = .4;
  const landed = (i) => LEAD + i * BEAT + DRAW;
  const linksFrom = () => landed(Math.max(0, hosts.length - 1));
  const branchFrom = () => linksFrom() + LINKS.length * STEP + LINK * .6;
  const doneAt = () => Math.max(landed(hosts.length - 1) + POP, branchFrom() + STEM + BRANCH);
  const restAt = () => doneAt() + .75;                        // the last ripple has faded and the ring has settled
  const TURN = .45;                                            // how far the dots turn during one build
  const spin = (t) => TURN * (1 - Math.cos(Math.PI * clamp((t + DELAY) / (restAt() + DELAY)))) / 2;
  let rotFrom = .6;                                            // where the dots start
  const turned = (t) => rotFrom + spin(t);

  function pill(b, text, strong, alpha) {
    if (alpha <= 0) return;
    const [x0, y0, x1, y1] = b, h = y1 - y0;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, y0, x1 - x0, h, h / 2);
    else { const r = h / 2; ctx.moveTo(x0 + r, y0); ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r); ctx.arcTo(x0, y1, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r); ctx.closePath(); }
    ctx.fillStyle = strong ? colors.ink : colors.chip; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = strong ? colors.ink : colors.rule; ctx.stroke();
    ctx.font = `${strong ? 700 : 600} ${strong ? hubFs : fs}px ${family}`;
    ctx.fillStyle = strong ? '#fff' : colors.ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText(text, (x0 + x1) / 2, y0 + h / 2 + .5);
  }
  const ripple = (t, x, y, start, from, to, alpha, color) => {
    const k = clamp((t - start) / .75); if (k <= 0 || k >= 1) return;
    ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.globalAlpha = alpha * (1 - k);
    ctx.beginPath(); ctx.arc(x, y, from + (to - from) * ease(k), 0, 6.283); ctx.stroke();
  };
  const line = (x0, y0, x1, y1, k) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); ctx.stroke(); };
  // a branch: down from the split under your business, then curving out to the top of one photo
  const branchPoint = (a, k) => {
    const y0 = split, y3 = a.y, u = 1 - k;
    return [u * u * u * cx + 3 * u * u * k * cx + 3 * u * k * k * a.x + k * k * k * a.x,
      u * u * u * y0 + 3 * u * u * k * (y0 + (y3 - y0) * .7) + 3 * u * k * k * (y0 + (y3 - y0) * .3) + k * k * k * y3];
  };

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
    // the same network carries on below the orb: one stem down from your business, branching to each photo
    const stem = ease(clamp((t - branchFrom()) / STEM));
    if (stem > 0 && anchors.length) {
      ctx.strokeStyle = colors.line; ctx.lineWidth = 1.4; ctx.globalAlpha = .6;
      line(hub.x, hub.y, cx, split, stem);
      const k = ease(clamp((t - branchFrom() - STEM) / BRANCH));
      if (k > 0) {
        for (const a of anchors) {
          ctx.globalAlpha = .6; ctx.beginPath(); ctx.moveTo(cx, split);
          for (let s = 1; s <= 24; s++) { const [x, y] = branchPoint(a, k * s / 24); ctx.lineTo(x, y); }
          ctx.stroke();
          if (k < 1) { const [x, y] = branchPoint(a, k); ctx.fillStyle = colors.line; ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.283); ctx.fill(); }
          ripple(t, a.x, a.y, branchFrom() + STEM + BRANCH, 6, 22, .5, colors.gold);
        }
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
    // your business: first on the orb, a ripple as it arrives and a soft one as each host connects
    ripple(t, hub.x, hub.y, 0, 11, 52, .7, colors.gold);
    hosts.forEach((h, i) => ripple(t, hub.x, hub.y, landed(i), 12, 30, .35, colors.gold));
    const hr = hubR() * Math.max(.01, back(clamp(t / .55)));
    const lit = ctx.createRadialGradient(hub.x - hr * .35, hub.y - hr * .4, hr * .1, hub.x, hub.y, hr);
    lit.addColorStop(0, '#E9CD8A'); lit.addColorStop(.55, colors.gold); lit.addColorStop(1, '#8F6C2C');
    ctx.globalAlpha = 1; ctx.fillStyle = lit;
    ctx.beginPath(); ctx.arc(hub.x, hub.y, hr, 0, 6.283); ctx.fill();
    if (t > done) {
      ctx.strokeStyle = colors.gold; ctx.lineWidth = 2;
      ctx.globalAlpha = .45 * ease(clamp((t - done) / .6));
      ctx.beginPath(); ctx.arc(hub.x, hub.y, hubR() + 7, 0, 6.283); ctx.stroke();
    }
    // the names, last, so no line ever runs over them
    hosts.forEach((h, i) => {
      const k = ease(clamp((t - landed(i) - .16) / .34));
      if (k > 0) { const dy = (1 - k) * 6; pill([h.pill[0], h.pill[1] + dy, h.pill[2], h.pill[3] + dy], h.label, false, k); }
    });
    const k = ease(clamp((t - .3) / .4));
    if (k > 0) { const dy = (1 - k) * 6; pill([hub.pill[0], hub.pill[1] + dy, hub.pill[2], hub.pill[3] + dy], hubLabel, true, k); }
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
  canvas.orbLayout = () => ({ R, fs, cx, base, split, rest: restAt() + DELAY, hub: { x: hub.x, y: hub.y, pill: hub.pill, label: hubLabel },
    hosts: hosts.map(({ label, x, y, pill }) => ({ label, x, y, pill })), anchors, links: LINKS });
})();

/* The three service photos open a larger preview. */
(() => {
  const dialog = document.querySelector('.orb-preview');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const heading = dialog.querySelector('h2');
  const imageArea = dialog.querySelector('.orb-preview-image');
  const serviceLink = dialog.querySelector('.orb-preview-service');
  let opener;

  for (const thumbnail of document.querySelectorAll('.orb-thumb')) {
    thumbnail.setAttribute('aria-haspopup', 'dialog');
    thumbnail.addEventListener('click', (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = thumbnail;
      const service = thumbnail.closest('.orb-node').querySelector('.orb-service-link');
      const photo = new Image();
      photo.alt = thumbnail.querySelector('img').alt;
      photo.src = thumbnail.href;
      imageArea.replaceChildren(photo);
      heading.textContent = service.textContent;
      serviceLink.href = service.href;
      dialog.showModal();
    });
  }

  dialog.querySelector('.orb-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  serviceLink.addEventListener('click', (event) => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) dialog.close();
  });
  dialog.addEventListener('close', () => opener?.focus({preventScroll: true}));
})();
