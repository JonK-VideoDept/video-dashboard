// Drag a project card to set priority: by its grip, by dragging it with a mouse, or by pressing and
// holding it with a finger. While one is held, the cards in its group shrink to their names, so the
// whole list fits on the screen and moves easily.
// save gets the group's project ids in their new order.
window.VDSort = function (save) {
  var held = null;

  function cards(group) { return Array.prototype.slice.call(group.querySelectorAll('.card')); }
  function ids(group) { return cards(group).map(function (card) { return card.id.slice(5); }); }
  function isCard(node) { return !!node && node.classList.contains('card'); }
  function middle(node) { var box = node.getBoundingClientRect(); return box.top + box.height / 2; }

  // Every card in the group glides from where it was to where the change puts it. The held card stays under the finger.
  function glide(group, change, except) {
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var list = cards(group), tops = list.map(function (card) { return card.getBoundingClientRect().top; });
    change();
    if (calm) return;
    list.forEach(function (card, i) {
      if (card === except || !card.animate) return;
      var gap = tops[i] - card.getBoundingClientRect().top;
      if (Math.abs(gap) > 1) card.animate([{ transform: 'translateY(' + gap + 'px)' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    });
  }

  // The neighbours step around the held card, so the node under the finger never leaves the page.
  function place() {
    var card = held.card, group = held.group;
    var up = isCard(card.previousElementSibling) && held.y < middle(card.previousElementSibling);
    var down = isCard(card.nextElementSibling) && held.y > middle(card.nextElementSibling);
    if (!up && !down) return;
    glide(group, function () {
      while (isCard(card.previousElementSibling) && held.y < middle(card.previousElementSibling)) {
        group.insertBefore(card.previousElementSibling, card.nextElementSibling);
      }
      while (isCard(card.nextElementSibling) && held.y > middle(card.nextElementSibling)) {
        group.insertBefore(card.nextElementSibling, card);
      }
    }, card);
  }

  function move(event) { held.y = event.clientY; place(); }

  // Near the top or bottom of the screen the page scrolls along.
  function edge() {
    var step = held.y < 70 ? -12 : held.y > window.innerHeight - 70 ? 12 : 0;
    if (step) { window.scrollBy(0, step); place(); }
  }

  function drop() {
    var was = held;
    held = null;
    clearInterval(was.timer);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', drop);
    window.removeEventListener('pointercancel', drop);
    glide(was.group, function () {
      was.group.classList.remove('sorting');
      was.group.style.minHeight = '';
      was.card.classList.remove('dragging');
    });
    was.card.scrollIntoView({ block: 'nearest' });
    swallowClick();
    var after = ids(was.group);
    if (after.join() !== was.before) save(after);
  }

  function lift(event, card) {
    if (held || event.button || event.isPrimary === false) return;
    event.preventDefault();
    var group = card.parentNode;
    held = { card: card, group: group, before: ids(group).join(), y: event.clientY };
    // The group keeps its height, so the page can always scroll the held card back under the finger.
    group.style.minHeight = group.offsetHeight + 'px';
    glide(group, function () {
      group.classList.add('sorting');
      card.classList.add('dragging');
    });
    window.scrollBy({ top: middle(card) - event.clientY, behavior: 'instant' });
    held.timer = setInterval(edge, 30);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  }

  // Letting go of a card is not a click on it.
  function swallowClick() {
    var stop = function (event) { event.preventDefault(); event.stopPropagation(); };
    window.addEventListener('click', stop, true);
    setTimeout(function () { window.removeEventListener('click', stop, true); }, 50);
  }

  // The card itself, apart from its buttons and boxes. The project's name counts as the card.
  var CONTROLS = 'button, input, select, textarea, label, summary, .editor, a:not(h3 a)';

  // A finger that stays still picks the card up; one that moves is scrolling. A mouse picks it up
  // by moving, so a slow click is still a click.
  function holdToDrag(card) {
    var pending = null;
    function stop() {
      if (!pending) return;
      clearTimeout(pending.timer);
      pending = null;
      card.classList.remove('holding');
      window.removeEventListener('pointermove', watch);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    }
    function pick(y) {
      stop();
      lift({ clientY: y, button: 0, preventDefault: function () {} }, card);
    }
    function watch(event) {
      var far = Math.abs(event.clientX - pending.x) + Math.abs(event.clientY - pending.y);
      if (pending.finger) { if (far > 10) stop(); return; }
      if (far > 6) { pick(event.clientY); move(event); }
    }
    card.addEventListener('pointerdown', function (event) {
      stop();
      if (held || event.button || event.isPrimary === false || event.target.closest(CONTROLS)) return;
      var y = event.clientY;
      pending = { x: event.clientX, y: y, finger: event.pointerType === 'touch' };
      if (pending.finger) {
        card.classList.add('holding');
        pending.timer = setTimeout(function () { pick(y); }, 400);
      }
      window.addEventListener('pointermove', watch);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
    });
    card.addEventListener('touchmove', function (event) { if (held) event.preventDefault(); }, { passive: false });
    card.addEventListener('contextmenu', function (event) { if (held || (pending && pending.finger)) event.preventDefault(); });
    // The browser would otherwise drag the link or picture itself.
    card.addEventListener('dragstart', function (event) { event.preventDefault(); });
  }

  // The arrow keys do the same for a keyboard.
  function nudge(event, card) {
    var up = event.key === 'ArrowUp';
    if (!up && event.key !== 'ArrowDown') return;
    event.preventDefault();
    var other = up ? card.previousElementSibling : card.nextElementSibling;
    if (!isCard(other)) return;
    glide(card.parentNode, function () { card.parentNode.insertBefore(other, up ? card.nextElementSibling : card); });
    card.scrollIntoView({ block: 'nearest' });
    save(ids(card.parentNode));
  }

  return function (grip, card) {
    grip.addEventListener('pointerdown', function (event) { lift(event, card); });
    grip.addEventListener('keydown', function (event) { nudge(event, card); });
    holdToDrag(card);
  };
};
