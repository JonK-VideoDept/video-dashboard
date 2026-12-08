// The last list is kept on this device, so opening the dashboard shows it at once while a new one loads.
window.VDLast = function (store, now) {
  var KEY = 'vd.last', GOOD_FOR = 7 * 864e5;
  var shown = ''; // the list as last read or kept
  return {
    read: function () {
      try {
        var held = JSON.parse(store.getItem(KEY));
        if (!held || now() - held.at > GOOD_FOR) return null;
        shown = JSON.stringify(held.data);
        return held.data;
      } catch (e) { return null; }
    },
    // True when this answer differs from the one before it.
    keep: function (result) {
      var copy = Object.assign({}, result);
      delete copy.logos; // kept by logos.js
      delete copy.took;
      var next = JSON.stringify(copy), changed = next !== shown;
      shown = next;
      // A full device store only means the next visit waits for the script.
      try { store.setItem(KEY, '{"at":' + now() + ',"data":' + next + '}'); } catch (e) { /* full */ }
      return changed;
    },
    drop: function () { shown = ''; }
  };
};
