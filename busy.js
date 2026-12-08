// The record-button loading icon, for any answer that takes a while.
// It floats over the page without blocking it, so a tap still lands.
window.VDBusy = function (icon, host, clock) {
  var pending = 0, shown = false, showing = null, hiding = null;

  function done() {
    pending -= 1;
    if (pending) return;
    clock.clear(showing);
    // Saving is followed at once by reloading; waiting a moment keeps the icon steady between them.
    hiding = clock.set(function () {
      if (shown) icon.remove();
      shown = false;
    }, 150);
  }

  return function (promise, words) {
    pending += 1;
    clock.clear(hiding);
    icon.querySelector('p').textContent = words;
    if (pending === 1 && !shown) {
      clock.clear(showing);
      showing = clock.set(function () {
        host().appendChild(icon);
        shown = true;
      }, 500);
    }
    return promise.then(function (value) { done(); return value; }, function (error) { done(); throw error; });
  };
};
