// Client logos are kept on this device, so the script sends them again only when one changes.
window.VDLogos = function (store) {
  var held;
  try { held = JSON.parse(store.getItem('vd.logos')); } catch (e) { /* none yet */ }
  return {
    // What to send with getAll.
    ask: function () { return { logos: held ? held.stamp : '' }; },
    // Puts the logos back into an answer that left them out.
    fill: function (result) {
      if (result.logos && result.logosStamp) {
        held = { stamp: result.logosStamp, logos: result.logos };
        // A full device store only means they are sent again next visit.
        try { store.setItem('vd.logos', JSON.stringify(held)); } catch (e) { /* full */ }
      } else if (!result.logos && held && held.stamp === result.logosStamp) {
        result.logos = held.logos;
      }
      return result;
    },
    drop: function () { held = null; }
  };
};
