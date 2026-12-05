/* The home hero's example area map (December 5, 2026): your business in the middle, a 10-mile ring and 20 host
   pins inside it. The map, the pins and the five host cards are ordinary HTML and SVG; without this script the
   map shows the Regular dentist card. With it, each of the five labeled host pins is a toggle button: choosing
   one shows that host's card and leaves the others unpressed, so exactly one host is selected at a time. The
   card region is a polite live region, so a screen reader hears the new card after a choice. */
(function () {
  'use strict';
  var hood = document.querySelector('.hood');
  if (!hood) return;
  var pins = Array.prototype.slice.call(hood.querySelectorAll('.hood-pin'));
  var cards = Array.prototype.slice.call(hood.querySelectorAll('.hood-card-item'));
  if (!pins.length || !cards.length) return;

  function select(key) {
    pins.forEach(function (pin) { pin.setAttribute('aria-pressed', String(pin.getAttribute('data-host') === key)); });
    cards.forEach(function (card) { card.hidden = card.getAttribute('data-host') !== key; });
  }

  pins.forEach(function (pin, i) {
    pin.addEventListener('click', function () { select(pin.getAttribute('data-host')); });
    /* Arrow keys move between hosts as well as Tab, the way a set of choices usually works. */
    pin.addEventListener('keydown', function (e) {
      var step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      var next = pins[(i + step + pins.length) % pins.length];
      next.focus();
      select(next.getAttribute('data-host'));
    });
  });

  var first = pins.filter(function (pin) { return pin.getAttribute('aria-pressed') === 'true'; })[0] || pins[0];
  select(first.getAttribute('data-host'));
  hood.classList.add('hood-live');
})();
