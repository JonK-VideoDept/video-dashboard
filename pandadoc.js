// PandaDoc on the dashboard: where each proposal stands, and a signed agreement starting the job.
// It only reads. Nothing is sent to PandaDoc, and nothing moves until Jon presses the button.
window.VDPandaDoc = function (kit) {
  var el = kit.el, data = kit.data;
  var SNOOZE = 'vd.panda.snooze';
  var SHAPES = { wide: '16:9', tall: '9:16', square: '1:1', photo: '' };
  var KINDS = [['wide', 'Horizontal 16:9'], ['tall', 'Vertical 9:16'], ['square', 'Square 1:1'], ['photo', 'Photo']];

  function day(date) {
    return date ? new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  }
  function ago(date) { return Math.round((Date.parse(data().today + 'T00:00:00Z') - Date.parse(date + 'T00:00:00Z')) / 86400000); }
  function snoozed() { try { return JSON.parse(localStorage.getItem(SNOOZE) || '{}'); } catch (error) { return {}; } }

  function rowFor(jobId) { return (data().pandadocs || []).filter(function (r) { return r.projectId === jobId; })[0] || null; }

  // The line on a prospect: what happened last, with the date, and how long it has gone unsigned.
  function status(job) {
    var r = rowFor(job.id);
    if (!r) return null;
    var text = r.status === 'signed' ? (r.handled ? 'Signed ' + day(r.completedOn) + '. Project started.' : 'Signed ' + day(r.completedOn))
      : r.status === 'viewed' ? 'Proposal viewed ' + day(r.modifiedOn) : r.status === 'declined' ? 'Proposal declined ' + day(r.modifiedOn)
        : 'Proposal sent ' + day(r.sentOn);
    var late = (r.status === 'sent' || r.status === 'viewed') && r.sentOn && ago(r.sentOn) >= 7;
    return el('p', { class: 'panda-line ' + r.status }, el('i', { 'aria-hidden': 'true' }), text,
      late ? el('b', { class: 'late', text: ago(r.sentOn) + ' days, not signed' }) : null,
      r.link ? el('a', { href: r.link, target: '_blank', rel: 'noopener noreferrer', text: 'Open in PandaDoc' }) : null);
  }

  function waiting() {
    var open = {};
    (data().prospects || []).forEach(function (p) { open[p.id] = true; });
    return (data().pandadocs || []).filter(function (r) {
      return r.status === 'signed' && !r.handled && open[r.projectId] && snoozed()[r.docId] !== data().today;
    });
  }

  function banner() {
    var mine = waiting();
    if (!mine.length) return null;
    return el('section', { class: 'rec-nudge panda-signed', role: 'status' }, mine.map(function (r) {
      return el('div', {}, el('p', {}, el('b', { text: r.client + ' signed ' }), 'the agreement' + (r.completedOn ? ' on ' + day(r.completedOn) : '') + '. Move them to a Video Dept. project?'),
        el('button', { type: 'button', class: 'primary', text: 'Review', 'aria-label': 'Review ' + r.client + ' signing', onclick: function () { startWindow(r); } }),
        el('button', { type: 'button', text: 'Not now', 'aria-label': 'Ask again tomorrow about ' + r.client, onclick: function () {
          var all = snoozed();
          all[r.docId] = data().today;
          try { localStorage.setItem(SNOOZE, JSON.stringify(all)); } catch (error) { /* it asks again next time */ }
          kit.redraw();
        } }));
    }));
  }

  // One line of the agreement, with the guesses open to correction.
  function itemLine(item) {
    var on = el('input', { type: 'checkbox', checked: true, 'aria-label': 'Make ' + item.name });
    var name = el('input', { value: item.name, maxlength: 120, 'aria-label': 'Name' });
    var qty = el('input', { type: 'number', min: 1, step: 1, value: String(item.quantity), 'aria-label': 'How many' });
    var kind = el('select', { 'aria-label': 'Shape' }, KINDS.map(function (k) { return el('option', { value: k[0], text: k[1], selected: k[0] === item.kind }); }));
    var length = el('input', { value: item.length || '', maxlength: 20, placeholder: 'Length', 'aria-label': 'Length' });
    return { node: el('div', { class: 'panda-item' }, on, name, qty, kind, length),
      read: function () { return on.checked ? { name: name.value.trim(), quantity: Number(qty.value), kind: kind.value, shape: SHAPES[kind.value], length: length.value.trim() } : null; } };
  }

  function startWindow(r) {
    var lines = (r.items || []).map(itemLine);
    var win = kit.window(r.client + ' signed', 'Move to Kickoff', [el('div', { class: 'wide-field' },
      el('dl', { class: 'panda-facts' },
        el('dt', { text: 'Becomes' }), el('dd', { text: 'Video Dept. project at Kickoff' }),
        el('dt', { text: 'Signed on' }), el('dd', { text: r.completedOn ? day(r.completedOn) + ' (from PandaDoc)' : 'today' }),
        el('dt', { text: 'Agreement' }), el('dd', {}, el('a', { href: r.link, target: '_blank', rel: 'noopener noreferrer', text: r.name || 'Open in PandaDoc' }))),
      el('p', { class: 'label', text: 'Deliverables from the agreement' }),
      lines.length ? lines.map(function (l) { return l.node; }) : el('p', { class: 'note', text: 'No line items were found in the agreement. Add the deliverables on the project.' }),
      lines.length ? el('p', { class: 'note', text: 'The type and length are guessed from each name. Correct them here. Untick a line to skip it.' }) : null,
      el('p', { class: 'note', text: 'What is already listed on the prospect stays.' }))], function () {
      var items = lines.map(function (l) { return l.read(); }).filter(Boolean);
      return kit.api('startFromPandadoc', { docId: r.docId, items: items }).then(function () {
        return kit.refresh().then(function () { kit.closeWindow(); kit.redraw(); kit.say('Moved to Kickoff'); });
      });
    });
    return win;
  }

  // Reads PandaDoc, then shows what it found. Nothing is saved until Save.
  function check() {
    kit.say('Checking PandaDoc');
    return kit.api('checkPandadoc', {}).then(function (found) {
      var rows = found.rows || [];
      if (!rows.length) { kit.say('No PandaDoc proposals match your prospects'); return; }
      kit.say('');
      var known = {};
      (data().pandadocs || []).forEach(function (r) { known[r.docId] = r; });
      var picks = rows.map(function (r) {
        var old = known[r.docId], changed = !old || old.status !== r.status;
        var on = el('input', { type: 'checkbox', checked: changed, 'aria-label': 'Save ' + r.client });
        var said = { sent: 'Sent ' + day(r.sentOn), viewed: 'Viewed ' + day(r.modifiedOn), signed: 'Signed ' + day(r.completedOn), declined: 'Declined ' + day(r.modifiedOn) }[r.status];
        return { row: r, on: on, node: el('label', { class: 'panda-found' }, on, el('b', { text: r.client }), el('span', { text: r.name }), el('em', { text: said + (changed ? '' : ', no change') })) };
      });
      kit.window('PandaDoc found ' + rows.length, 'Save', [el('div', { class: 'wide-field' }, picks.map(function (p) { return p.node; }),
        el('p', { class: 'note', text: 'Matched by the client name in the document name. Only ticked ones are saved.' }))], function () {
        var chosen = picks.filter(function (p) { return p.on.checked; }).map(function (p) { return p.row; });
        return kit.api('savePandadocs', { rows: chosen }).then(function () {
          return kit.refresh().then(function () { kit.closeWindow(); kit.redraw(); kit.say('Saved'); });
        });
      });
    }).catch(function (error) { kit.say(error.message, true); });
  }

  return { status: status, banner: banner, check: check, waiting: waiting };
};
