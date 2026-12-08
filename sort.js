// Drag a project card by its grip to set priority. While one is held, the cards in its group
// shrink to their names, so the whole list fits on the screen and moves easily.
// save gets the group's project ids in their new order.
window.VDSort = function (save) {
  var held = null;

  function cards(group) { return Array.prototype.slice.call(group.querySelectorAll('.card')); }
  function ids(group) { return cards(group).map(function (card) { return card.id.slice(5); }); }
  function isCard(node) { return !!node && node.classList.contains('card'); }
  function middle(node) { var box = node.getBoundingClientRect(); return box.top + box.height / 2; }

  // The neighbours step around the held card, so the node under the finger never leaves the page.
  function place() {
    var card = held.card, group = held.group;
    while (isCard(card.previousElementSibling) && held.y < middle(card.previousElementSibling)) {
      group.insertBefore(card.previousElementSibling, card.nextElementSibling);
    }
    while (isCard(card.nextElementSibling) && held.y > middle(card.nextElementSibling)) {
      group.insertBefore(card.nextElementSibling, card);
    }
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
    was.group.classList.remove('sorting');
    was.group.style.minHeight = '';
    was.card.classList.remove('dragging');
    was.card.scrollIntoView({ block: 'nearest' });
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
    group.classList.add('sorting');
    card.classList.add('dragging');
    window.scrollBy({ top: middle(card) - event.clientY, behavior: 'instant' });
    held.timer = setInterval(edge, 30);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  }

  // The arrow keys do the same for a keyboard.
  function nudge(event, card) {
    var up = event.key === 'ArrowUp';
    if (!up && event.key !== 'ArrowDown') return;
    event.preventDefault();
    var other = up ? card.previousElementSibling : card.nextElementSibling;
    if (!isCard(other)) return;
    card.parentNode.insertBefore(other, up ? card.nextElementSibling : card);
    card.scrollIntoView({ block: 'nearest' });
    save(ids(card.parentNode));
  }

  return function (grip, card) {
    grip.addEventListener('pointerdown', function (event) { lift(event, card); });
    grip.addEventListener('keydown', function (event) { nudge(event, card); });
  };
};
