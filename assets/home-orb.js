/* The service links and connectors are part of the page. Canvas supplies the dotted half orb. */
(() => {
  const canvas = document.getElementById('orb');
  if (!canvas) return;

  const thumbnails = document.querySelectorAll('.orb-thumb');
  if (Element.prototype.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const hub = document.querySelector('.orb-hub-dot').getBoundingClientRect();
    const centerX = hub.left + hub.width / 2;
    const centerY = hub.top + hub.height / 2;
    thumbnails.forEach((thumbnail, i) => {
      const frame = thumbnail.querySelector('picture');
      const rect = frame.getBoundingClientRect();
      const fromX = centerX - rect.left - rect.width / 2;
      const fromY = centerY - rect.top - rect.height / 2;
      frame.animate([
        {transform: 'translate(' + fromX + 'px, ' + fromY + 'px) scale(.08)', opacity: .2},
        {transform: 'none', opacity: 1}
      ], {duration: 520, delay: i * 45, easing: 'cubic-bezier(.19,.65,.28,1)', fill: 'backwards'});
    });
  }

  const dialog = document.querySelector('.orb-preview');
  if (dialog && typeof dialog.showModal === 'function') {
    const heading = dialog.querySelector('h2');
    const imageArea = dialog.querySelector('.orb-preview-image');
    const serviceLink = dialog.querySelector('.orb-preview-service');
    let opener;

    for (const thumbnail of thumbnails) {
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
  }

  const context = canvas.getContext('2d');
  if (!context) return;
  // Evenly spaced points on the upper half of a Fibonacci sphere.
  const points = [];
  const count = 1300;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = (i + .5) / count;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * goldenAngle + .35;
    points.push([Math.cos(angle) * ring, y, Math.sin(angle) * ring]);
  }

  function draw() {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);

    const radius = Math.min(width * .405, height * .51);
    const centerX = width * .5;
    const baseY = height * .84;
    const dot = Math.max(.8, radius / 180);
    context.fillStyle = '#285a43';
    for (const [x, y, z] of points) {
      // A slight downward view gives the base a shallow ellipse.
      context.globalAlpha = z > 0 ? .27 + .37 * z : .14;
      context.beginPath();
      context.arc(centerX + x * radius, baseY - (y - .10 * z) * radius, dot, 0, Math.PI * 2);
      context.fill();
    }
  }

  draw();
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(canvas);
  else window.addEventListener('resize', draw);
})();
