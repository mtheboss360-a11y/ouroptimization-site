/* The network is drawn in the page. Enhance the three photo links with a larger preview. */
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
