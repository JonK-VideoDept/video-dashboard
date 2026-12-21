// Cards that move, arrive or leave glide instead of jumping. Anything with data-flip is followed across a redraw:
// the same key in a new place slides there, a new key fades in, a key that is gone fades out where it stood.
(function () {
  'use strict';

  window.VDMotion = function () {
    var running = false, EASE = 'cubic-bezier(.2, .8, .2, 1)';

    function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

    // Only the outermost keyed element: a card inside a keyed card moves with it.
    function keyed() {
      return Array.prototype.filter.call(document.querySelectorAll('[data-flip]'), function (n) { return !n.parentElement.closest('[data-flip]'); });
    }

    function measure() {
      var out = {};
      keyed().forEach(function (n) {
        var rect = n.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) out[n.getAttribute('data-flip')] = { node: n, rect: rect, parent: n.parentElement };
      });
      return out;
    }

    function near(rect) { return rect.bottom > -300 && rect.top < window.innerHeight + 300; }

    function ghostOf(old, where) {
      var ghost = old.node.cloneNode(true);
      ghost.removeAttribute('id');
      ghost.removeAttribute('data-flip');
      Array.prototype.forEach.call(ghost.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
      var s = ghost.style;
      s.position = 'fixed'; s.margin = '0'; s.left = old.rect.left + 'px'; s.top = old.rect.top + 'px';
      s.width = old.rect.width + 'px'; s.height = old.rect.height + 'px'; s.pointerEvents = 'none'; s.zIndex = '4'; s.overflow = 'hidden';
      ghost.setAttribute('aria-hidden', 'true');
      where.appendChild(ghost);
      return ghost;
    }

    // run(draw): draw changes the page. Rendering stays exactly as it was; this only adds the glide.
    function run(draw) {
      var skip = running || reduced() || !document.body.animate || document.body.classList.contains('entering') || document.querySelector('.sorting');
      if (skip) return draw();
      running = true;
      var before = measure();
      try { draw(); } finally { running = false; }
      if (!Object.keys(before).length) return;
      var after = measure(), anchor = null;
      Object.keys(after).forEach(function (k) { anchor = anchor || after[k].parent; });
      Object.keys(after).forEach(function (k) {
        var now = after[k], was = before[k], node = now.node;
        if (was) {
          var dx = was.rect.left - now.rect.left, dy = was.rect.top - now.rect.top;
          if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && (near(was.rect) || near(now.rect))) {
            node.animate([{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'none' }], { duration: 280, easing: EASE });
          }
        } else if (near(now.rect)) {
          node.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
        }
      });
      Object.keys(before).forEach(function (k) {
        if (after[k] || !near(before[k].rect)) return;
        var where = before[k].parent && before[k].parent.isConnected ? before[k].parent : anchor;
        if (!where) return;
        var ghost = ghostOf(before[k], where);
        var done = function () { if (ghost.parentNode) ghost.remove(); };
        var a = ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-28px) scale(.98)' }], { duration: 240, easing: 'ease-in' });
        a.onfinish = done;
        a.oncancel = done;
        setTimeout(done, 700);
      });
    }

    return { run: run };
  };
}());
