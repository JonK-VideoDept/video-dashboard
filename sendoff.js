// After a send that hands a task to someone at Company 119: its card slides out, a
// Waiting on Company 119 line slides in where it was, then the card moves to that list.
window.VDSendOff = function (env) {
  var OUT = 450, SHOWN = 2000, CLOSE = 300, STALE = 60000;
  var key = '', at = 0, busy = false;

  function expect(sent) { key = sent; at = env.now(); }

  // True while the cards on the page should stay where they are.
  // line(card) makes the line to show; again() moves the cards once it has been seen.
  function hold(box, line, again) {
    if (busy) return true;
    if (!key) return false;
    if (env.now() - at > STALE) { key = ''; return false; }
    var card = box.querySelector('.group.mine [id="card-' + key + '"]');
    // ClickUp has not yet said it is with someone else.
    if (!card || !card.querySelector('.cu-waiting')) return false;
    key = '';
    // A page only just being drawn puts the card in its place with no show.
    if (!box.isConnected || env.reduced()) return false;
    busy = true;
    var home = card.parentNode;
    home.classList.add('sending');
    card.classList.add('sending-out');
    env.wait(function () {
      var shown = line(card);
      home.insertBefore(shown, card);
      card.style.display = 'none';
      env.wait(function () {
        shown.classList.add('gone');
        env.wait(function () {
          shown.remove();
          home.classList.remove('sending');
          card.classList.remove('sending-out');
          card.style.display = '';
          busy = false;
          again();
        }, CLOSE);
      }, SHOWN);
    }, OUT);
    return true;
  }

  return { expect: expect, hold: hold };
};
