// PandaDoc on the dashboard: where each proposal stands, and a signed agreement starting the job.
// It only reads. Nothing is sent to PandaDoc, and nothing moves until Jon presses the button.
window.VDPandaDoc = function (kit) {
  var el = kit.el, data = kit.data;
  var SHAPES = { wide: '16:9', tall: '9:16', square: '1:1', photo: '' };
  var KINDS = [['wide', 'Horizontal 16:9'], ['tall', 'Vertical 9:16'], ['square', 'Square 1:1'], ['photo', 'Photo']];

  function day(date) {
    return date ? new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  }
  function ago(date) { return Math.round((Date.parse(data().today + 'T00:00:00Z') - Date.parse(date + 'T00:00:00Z')) / 86400000); }

  function rowFor(jobId) { return (data().pandadocs || []).filter(function (r) { return r.projectId === jobId; })[0] || null; }

  // The line on a prospect: what happened last, with the date, and how long it has gone unsigned.
  function status(job) {
    var r = rowFor(job.id);
    if (!r) return null;
    var text = r.status === 'signed' ? (r.handled ? 'Signed ' + day(r.completedOn) + '. Client set up.' : 'Signed ' + day(r.completedOn))
      : r.status === 'viewed' ? 'Proposal viewed ' + day(r.modifiedOn) : r.status === 'declined' ? 'Proposal declined ' + day(r.modifiedOn)
        : 'Proposal sent ' + day(r.sentOn);
    var late = (r.status === 'sent' || r.status === 'viewed') && r.sentOn && ago(r.sentOn) >= 7;
    return el('p', { class: 'panda-line ' + r.status }, el('i', { 'aria-hidden': 'true' }), text,
      late ? el('b', { class: 'late', text: ago(r.sentOn) + ' days, not signed' }) : null,
      r.link ? el('a', { href: r.link, target: '_blank', rel: 'noopener noreferrer', text: 'Open in PandaDoc' }) : null);
  }

  // A signing stays on the page until it is closed. Older ones stop showing after 45 days.
  function waiting() {
    return (data().pandadocs || []).filter(function (r) {
      return r.status === 'signed' && !r.dismissed && r.client && r.completedOn && ago(r.completedOn) <= 45;
    }).sort(function (a, b) { return a.completedOn < b.completedOn ? 1 : -1; });
  }

  // Set up when the client is already a running client, or a signing already moved the prospect over.
  function setUp(r) { return !isProspect(r) || r.handled === true; }
  function isProspect(r) { return (data().prospects || []).some(function (p) { return p.id === r.projectId; }); }
  function money(n) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }

  // The agreed total, or when the agreement has no pricing table the fee typed into it ("$850.00/month").
  function amountText(r) {
    if (r.total !== '' && r.total !== undefined && Number(r.total) > 0) return money(r.total);
    var terms = r.terms || [];
    var hit = terms.filter(function (t) { return /\$\s?\d/.test(t.value) && /total|fee|price|amount|cost|rate|retainer|monthly/i.test(t.name); })[0] ||
      terms.filter(function (t) { return /^\s*\$\s?\d/.test(t.value); })[0];
    return hit ? hit.value : '';
  }

  function close(r) {
    return kit.api('pandadocDone', { docId: r.docId, what: 'dismissed' }).then(function () { return kit.refresh(); })
      .then(function () { kit.redraw(); }).catch(function (error) { kit.say(error.message, true); });
  }

  function banner() {
    var mine = waiting();
    if (!mine.length) return null;
    return el('section', { class: 'rec-nudge panda-signed', role: 'status' }, mine.map(function (r) {
      var steps = [isProspect(r) && !r.handled ? 'Client not set up' : 'Client set up', r.billed ? 'Billing emailed' : 'Billing not emailed'];
      return el('div', {}, el('span', { class: 'panda-ico' }, kit.icon('cost')), el('p', {}, el('b', { text: r.client + ' signed ' }), (r.completedOn ? day(r.completedOn) : '') + (amountText(r) ? '. ' + amountText(r) : '') + '.',
          el('small', { class: 'steps', text: steps.join('. ') + '.' })),
        el('button', { type: 'button', class: 'primary', text: 'Review', 'aria-label': 'Review ' + r.client + ' signing', onclick: function () { signedWindow(r); } }),
        el('button', { type: 'button', text: 'Close', 'aria-label': 'Close the ' + r.client + ' notice', onclick: function () { close(r); } }));
    }));
  }

  // Counts of the proposals out, and any PandaDoc document that matched no client.
  var lost = [];
  function strip() {
    var open = {};
    (data().prospects || []).forEach(function (p) { open[p.id] = true; });
    var rows = (data().pandadocs || []).filter(function (r) { return open[r.projectId]; });
    var count = function (s) { return rows.filter(function (r) { return r.status === s; }).length; };
    if (!rows.length && !lost.length) return null;
    return el('div', { class: 'panda-strip' },
      rows.length ? el('p', { class: 'panda-counts' }, [['sent', 'Sent'], ['viewed', 'Viewed'], ['signed', 'Signed'], ['declined', 'Declined']].map(function (s) {
        return el('span', { class: 'pc ' + s[0] }, el('b', { text: String(count(s[0])) }), s[1]);
      })) : null,
      lost.length ? el('details', { class: 'panda-lost' }, el('summary', { text: 'Not matched to a client (' + lost.length + ')' }),
        lost.map(function (u) {
          return el('a', { href: u.link, target: '_blank', rel: 'noopener noreferrer' }, el('b', { text: u.name }), el('em', { text: u.status }));
        }), el('p', { class: 'note', text: 'No client or project name was found in the document name. Rename the document in PandaDoc or the project here.' })) : null);
  }

  // Reads PandaDoc quietly when the page opens and when it is opened again later. It only reads.
  var last = 0, busy = false;
  function sync(force) {
    if (busy || !data() || (!force && Date.now() - last < 30 * 60000)) return Promise.resolve();
    busy = true;
    return kit.api('syncPandadoc', {}).then(function (found) {
      last = Date.now();
      lost = found.unmatched || [];
      return (found.changed ? kit.refresh() : Promise.resolve()).then(function () {
        // Redrawing would wipe something being typed. It shows at the next redraw instead.
        if (!document.querySelector('.editor, input:focus, textarea:focus, select:focus')) kit.redraw();
      });
    }).catch(function () { /* no key yet, or PandaDoc is not answering: the page works without it */ }).then(function () { busy = false; });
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

  // Everything about one signing, with the two things to do: start the project, and email billing.
  function signedWindow(r) {
    var started = !(isProspect(r) && !r.handled);
    var lines = (r.items || []).map(function (i) {
      return el('li', {}, i.quantity + ' x ' + i.name + (i.total !== undefined && i.total !== '' ? ': ' + money(i.total) : ''));
    });
    kit.window(r.client + ' signed', 'Close notice', [el('div', { class: 'wide-field' },
      el('dl', { class: 'panda-facts' },
        el('dt', { text: 'Signed on' }), el('dd', { text: r.completedOn ? day(r.completedOn) : 'Not known' }),
        r.signer ? [el('dt', { text: 'Signed by' }), el('dd', { text: (r.signer.name ? r.signer.name + ', ' : '') + r.signer.email })] : null,
        el('dt', { text: Number(r.total) > 0 ? 'Total' : 'Amount' }), el('dd', { text: amountText(r) || 'Not found in the agreement' }),
        el('dt', { text: 'Agreement' }), el('dd', {}, el('a', { href: r.link, target: '_blank', rel: 'noopener noreferrer', text: r.name || 'Open in PandaDoc' }))),
      lines.length ? [el('p', { class: 'label', text: 'Work and prices' }), el('ul', { class: 'panda-lines' }, lines)] : null,
      (r.terms || []).length ? [el('p', { class: 'label', text: 'Payment details from the agreement' }),
        el('ul', { class: 'panda-lines' }, r.terms.map(function (t) { return el('li', {}, el('b', { text: t.name + ': ' }), t.value); }))] : null,
      el('div', { class: 'panda-steps' },
        el('p', { class: 'label', text: '1. Client dashboard' }),
        started ? el('p', { class: 'note', text: 'The client is set up on the dashboard.' })
          : el('button', { type: 'button', class: 'primary', text: 'Set up client', onclick: function () { startWindow(r); } }),
        el('p', { class: 'label', text: '2. Billing' }),
        r.billed ? el('p', { class: 'note', text: 'Billing was emailed.' }) : null,
        el('button', { type: 'button', class: r.billed ? '' : 'primary', text: r.billed ? 'Open the billing email again' : 'Email billing', onclick: function () { billWindow(r); } })),
      el('p', { class: 'note', text: 'Close notice takes this off the page. Nothing is sent from here.' }))], function () {
      return close(r).then(function () { kit.closeWindow(); });
    });
  }

  // The signed agreement, saved in Drive by the script. The link goes in the email.
  function pdfPart(r, saved) {
    var holder = el('span', { class: 'pdf-part' });
    function ready(link) { holder.replaceChildren(el('a', { class: 'button', href: link, target: '_blank', rel: 'noopener noreferrer', text: 'Signed PDF in Drive' })); }
    if (saved) ready(saved);
    else {
      var button = el('button', { type: 'button', text: 'Save signed PDF to Drive', onclick: function () {
        button.disabled = true;
        button.textContent = 'Saving the PDF';
        kit.api('pandadocFile', { docId: r.docId }).then(function (file) { r.fileLink = file.fileLink; ready(file.fileLink); kit.refresh(); })
          .catch(function (error) { button.disabled = false; button.textContent = 'Save signed PDF to Drive'; kit.say(error.message, true); });
      } });
      holder.appendChild(button);
    }
    return holder;
  }

  // The email to billing@videodept.com. It opens in Gmail for Jon to send. Nothing goes out from here.
  function billWindow(r) {
    var body = el('div', { class: 'wide-field' }, el('p', { class: 'note', role: 'status', text: 'Getting the email' }));
    var win = kit.window(r.client + ': email billing', 'I sent it', [body], function () {
      return kit.api('pandadocDone', { docId: r.docId, what: 'billed' }).then(function () { return kit.refresh(); })
        .then(function () { kit.closeWindow(); kit.redraw(); kit.say('Billing marked as emailed'); });
    });
    win.save.disabled = true;
    var sure = el('input', { type: 'checkbox', onchange: function () { win.save.disabled = !this.checked; } });
    kit.api('pandadocBillMail', { docId: r.docId }).then(function (mail) {
      body.replaceChildren(
        el('p', { class: 'note', text: 'Nothing is sent from here. The email links to the signed agreement saved in Drive. Send it from Gmail, then come back and tick the box.' }),
        el('p', { class: 'note', text: 'From ' + mail.from + ' to ' + mail.to }),
        el('div', { class: 'preview', text: 'Subject: ' + mail.subject + '\n\n' + mail.body }),
        el('div', { class: 'actions' }, pdfPart(r, mail.fileLink), el('a', { class: 'button primary', href: mail.url, target: '_blank', rel: 'noopener noreferrer', text: 'Open email to billing',
          onclick: mail.copyBody ? function () { kit.copy(mail.body, 'Message copied. Paste it into the email.'); } : null })),
        el('label', { class: 'tick' }, sure, 'I sent it. Billing has the details.'));
    }).catch(function (error) {
      body.replaceChildren(el('p', { class: 'problem', text: error.message }));
    });
  }

  function startWindow(r) {
    var lines = (r.items || []).map(itemLine);
    var win = kit.window(r.client + ' signed', 'Move to Kickoff', [el('div', { class: 'wide-field' },
      el('dl', { class: 'panda-facts' },
        el('dt', { text: 'Becomes' }), el('dd', { text: 'Video Dept. client at Kickoff' }),
        el('dt', { text: 'Signed on' }), el('dd', { text: r.completedOn ? day(r.completedOn) + ' (from PandaDoc)' : 'today' }),
        el('dt', { text: 'Agreement' }), el('dd', {}, el('a', { href: r.link, target: '_blank', rel: 'noopener noreferrer', text: r.name || 'Open in PandaDoc' }))),
      el('p', { class: 'label', text: 'Deliverables from the agreement' }),
      lines.length ? lines.map(function (l) { return l.node; }) : el('p', { class: 'note', text: 'No line items were found in the agreement. Add the deliverables on the client.' }),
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
        el('p', { class: 'note', text: 'Matched by the client or project name in the document name. Only ticked ones are saved.' }))], function () {
        var chosen = picks.filter(function (p) { return p.on.checked; }).map(function (p) { return p.row; });
        return kit.api('savePandadocs', { rows: chosen }).then(function () {
          return kit.refresh().then(function () { kit.closeWindow(); kit.redraw(); kit.say('Saved'); });
        });
      });
    }).catch(function (error) { kit.say(error.message, true); });
  }

  // An agreement signed outside PandaDoc, monthly or one time, typed in by hand. 'monthly' holds the amount either way.
  function contractWindow(old) {
    var c = old || {};
    var box = function (label, type, value) {
      var input = el('input', { type: type, value: value || '', 'aria-label': label });
      return { input: input, node: el('label', { class: 'wide-field' }, label, input) };
    };
    var name = box('Who it is with and what for', 'text', c.name), monthly = box('Amount', 'text', c.monthly ? String(c.monthly) : '');
    var often = el('select', { 'aria-label': 'How often' }, el('option', { value: 'month', text: 'Every month' }), el('option', { value: 'once', text: 'One time', selected: c.once ? true : null }));
    var starts = box('Starts', 'date', c.starts), ends = box('Ends', 'date', c.ends), signed = box('Signed', 'date', c.signedOn);
    var link = box('Link to the agreement', 'url', c.link);
    var done = function () { return kit.refresh().then(function () { kit.closeWindow(); kit.redraw(); kit.say('Saved'); }); };
    var remove = old ? el('button', { type: 'button', text: 'Remove contract', onclick: function () {
      if (window.confirm('Remove ' + c.name + ' from Contracts?')) kit.api('saveContract', { id: c.id, remove: true }).then(done).catch(function (error) { kit.say(error.message, true); });
    } }) : null;
    kit.window(old ? 'Contract' : 'Add a contract', 'Save', [name.node, monthly.node, el('label', { class: 'wide-field' }, 'How often', often), starts.node, ends.node, signed.node, link.node, remove].filter(Boolean), function () {
      return kit.api('saveContract', { id: c.id, name: name.input.value, monthly: monthly.input.value, once: often.value === 'once', starts: starts.input.value, ends: ends.input.value,
        signedOn: signed.input.value, link: link.input.value }).then(done);
    });
  }

  function monthlyRow(c) {
    var span = [c.starts ? day(c.starts) : '', c.ends ? day(c.ends) : ''];
    var year = function (date) { return date ? ', ' + date.slice(0, 4) : ''; };
    return el('div', { class: 'contract' },
      el('div', { class: 'who' }, el('b', { text: c.name }), el('small', { text: c.once ? 'One-time contract' : 'Monthly contract' })),
      el('div', { class: 'meta' }, el('span', { class: 'tag ok', text: '$' + Number(c.monthly).toLocaleString('en-US') + (c.once ? ' one time' : ' a month') }),
        span[0] || span[1] ? el('span', { text: (span[0] ? span[0] + year(c.starts) : '') + ' to ' + (span[1] ? span[1] + year(c.ends) : 'no end date') }) : null,
        c.signedOn ? el('span', { text: 'Signed ' + day(c.signedOn) }) : null),
      el('div', { class: 'links' }, c.link ? el('a', { class: 'button', href: c.link, target: '_blank', rel: 'noopener noreferrer', text: 'Open agreement' }) : null,
        el('button', { type: 'button', text: 'Edit', 'aria-label': 'Edit ' + c.name, onclick: function () { contractWindow(c); } })));
  }

  // The Contracts page: monthly contracts, then every signed agreement with its PDF saved in Drive.
  function contracts() {
    var rows = (data().pandadocs || []).filter(function (r) { return r.status === 'signed'; })
      .sort(function (a, b) { return String(b.completedOn || '').localeCompare(String(a.completedOn || '')); });
    var monthly = data().contracts || [];
    var signedRows = rows.length ? el('div', { class: 'contracts' }, rows.map(function (r) {
      var amount = amountText(r);
      return el('div', { class: 'contract' },
        el('div', { class: 'who' }, el('b', { text: r.client || r.name }), el('small', { text: r.name })),
        el('div', { class: 'meta' }, el('span', { text: r.completedOn ? 'Signed ' + day(r.completedOn) : 'Signed' }), amount ? el('span', { text: amount }) : null,
          el('span', { class: 'tag' + (r.billed ? ' ok' : '') , text: r.billed ? 'Billing emailed' : 'Billing not emailed' }),
          el('span', { class: 'tag' + (setUp(r) ? ' ok' : ''), text: setUp(r) ? 'Client set up' : 'Client not set up' })),
        el('div', { class: 'links' }, pdfPart(r, r.fileLink),
          el('a', { class: 'button', href: r.link, target: '_blank', rel: 'noopener noreferrer', text: 'Open in PandaDoc' }),
          r.projectId ? el('a', { class: 'button', href: '#p/' + r.projectId, text: 'Open client' }) : null,
          !r.billed ? el('button', { type: 'button', text: 'Email billing', onclick: function () { billWindow(r); } }) : null));
    })) : el('p', { class: 'empty', text: 'No signed agreements yet. They appear here when a client signs in PandaDoc, with the PDF saved in the Signed Contracts folder in Drive.' });
    var body = el('div', { class: 'contracts' },
      el('div', {}, el('button', { type: 'button', class: 'primary', text: '+ Add a contract', onclick: function () { contractWindow(); } })),
      monthly.map(monthlyRow), signedRows);
    kit.page('Contracts', 'Contracts added by hand and signed PandaDoc agreements', body);
  }

  return { status: status, banner: banner, check: check, waiting: waiting, strip: strip, sync: sync, contracts: contracts };
};
