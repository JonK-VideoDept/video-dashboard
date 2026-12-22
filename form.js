// The new project window, also used to add deliverables to a project already on the board.
window.VDForm = function (kit) {
  var el = kit.el, api = kit.api, say = kit.say, data = kit.data, icon = kit.icon;
  var QUICK = [['wide', 'Widescreen video', '16:9'], ['tall', 'Vertical video', '9:16'], ['square', 'Square video', '1:1'], ['photo', 'Photos', ''],
    ['library', 'Clip library', ''], ['shoot', 'Shoot', '']];
  var KIND_OF = { '16:9': 'wide', '9:16': 'tall', '4:5': 'tall', '1:1': 'square' };

  function close() {
    Array.prototype.forEach.call(document.querySelectorAll('dialog.sheet-window'), function (box) { box.remove(); });
  }

  // Rows of deliverables, with one button per kind to add the next one.
  function deliverableRows() {
    var rows = el('div', {});
    function add(q) {
      var isPhoto = q[0] === 'photo';
      // Photos and clip libraries have no one length or shape.
      var plain = isPhoto || q[0] === 'library' || q[0] === 'shoot';
      var row = el('div', { class: 'drow' });
      var kind = q[0], mark = el('span', { class: 'kind' }, icon(kind));
      var name = el('input', { value: q[1], required: true, maxlength: 120 });
      var count = el('input', { type: 'number', min: 1, max: 999, step: 1, required: true, value: isPhoto ? 10 : 1 });
      var length = plain ? null : el('input', { list: 'lengths', placeholder: '60 sec', maxlength: 40 });
      var shape = plain ? null : el('select', { onchange: function () { kind = KIND_OF[this.value]; mark.replaceChildren(icon(kind)); } },
        Object.keys(KIND_OF).map(function (s) { return el('option', { value: s, text: s }); }));
      if (shape) shape.value = q[2];
      row.append(mark, el('label', { class: 'n' }, 'Name', name), el('label', {}, 'How many', count));
      if (!plain) row.append(el('label', {}, 'Length', length), el('label', {}, 'Shape', shape));
      var link = el('input', { maxlength: 1000, inputmode: 'url', placeholder: 'https://' });
      row.append(el('label', { class: 'link' }, 'Link (optional)', link));
      row.append(el('button', { type: 'button', class: 'quiet x', 'aria-label': 'Remove this deliverable', text: '×', onclick: function () { row.remove(); } }));
      row.read = function () {
        return { kind: kind, name: name.value.trim(), quantity: Number(count.value), length: length ? length.value.trim() : '', shape: shape ? shape.value : '', link: link.value.trim() };
      };
      rows.appendChild(row);
    }
    return {
      node: el('div', { class: 'wide-field' },
        el('p', { class: 'label', text: 'Deliverables. Tap one to add it.' }),
        el('div', { class: 'quick' }, QUICK.map(function (q) {
          return el('button', { type: 'button', onclick: function () { add(q); } }, icon(q[0]), q[1]);
        })),
        rows,
        el('datalist', { id: 'lengths' }, ['15 sec', '30 sec', '60 sec', '90 sec', '2 min', '3 min', '5 min'].map(function (v) { return el('option', { value: v }); }))),
      read: function () { return Array.prototype.map.call(rows.children, function (row) { return row.read(); }); }
    };
  }

  // A picture box that takes a tap, a drag or a paste. Holds the shrunk picture until saving.
  function drop(title, hint, iconName, shrink) {
    var preview = el('img', { alt: '', hidden: true });
    var words = el('span', { class: 'words' }, icon(iconName), el('b', { text: title }), el('span', { text: hint }));
    var box = { image: '' };
    box.show = function (image) { preview.src = image || ''; preview.hidden = !image; words.hidden = !!image; };
    function refuse() {
      box.image = '';
      box.show('');
      words.lastChild.textContent = 'That file could not be used. Try a JPG or PNG.';
    }
    box.use = function (file) {
      if (!file) return;
      if (file.type.indexOf('image/') !== 0) return refuse();
      shrink(file, function (image) { box.image = image; box.show(image); }, refuse);
    };
    var picker = el('input', { type: 'file', accept: 'image/*', 'aria-label': title, onchange: function () { box.use(this.files[0]); } });
    box.node = el('label', {
      class: 'drop',
      ondragover: function (event) { event.preventDefault(); },
      ondrop: function (event) { event.preventDefault(); box.use(event.dataTransfer.files[0]); }
    }, picker, preview, words);
    return box;
  }

  function windowFor(title, saveText, children, submit, onPaste) {
    close();
    var problem = el('p', { class: 'problem wide-field', role: 'alert', hidden: true });
    var save = el('button', { type: 'submit', class: 'primary', text: saveText });
    var node = el('form', {
      class: 'sheet-form',
      onsubmit: function (event) {
        event.preventDefault();
        if (save.disabled) return;
        save.disabled = true;
        save.textContent = 'Saving';
        problem.hidden = true;
        submit().catch(function (error) {
          problem.textContent = error.message;
          problem.hidden = false;
          save.disabled = false;
          save.textContent = saveText;
        });
      }
    }, children, problem,
      el('div', { class: 'foot wide-field' }, el('button', { type: 'button', text: 'Cancel', onclick: close }), save));
    var box = el('dialog', { class: 'sheet-window', 'aria-label': title, onclose: close, onpaste: onPaste }, el('h2', { text: title }), node);
    document.body.appendChild(box);
    box.showModal();
    return { form: node, save: save, problem: problem };
  }

  // "Fix spelling" beside the send button. It only changes the words in the box, and Undo puts them back.
  function fixSpelling(win, boxNow, names) {
    var before = null;
    var button = el('button', { type: 'button', class: 'tidy', text: 'Fix spelling', onclick: function () {
      var box = boxNow();
      if (!box) return;
      if (before !== null) { box.value = before; return reset(); }
      var sent = box.value, wasOff = win.save.disabled;
      if (!sent.trim()) return;
      button.disabled = win.save.disabled = true;
      button.textContent = 'Fixing';
      win.problem.hidden = true;
      var finish = function () { button.disabled = false; win.save.disabled = wasOff; };
      // The demo checks with a stand-in, so nothing leaves it.
      var send = kit.mock ? window.mockSpell : function (url, options) { return window.fetch(url, options); };
      window.VDSpell.fix(sent, names, send).then(function (fixed) {
        finish();
        // Typed on while it was being checked: keep what is there now.
        if (box.value !== sent) return reset();
        if (fixed === sent) { button.textContent = 'Looks good'; return; }
        before = sent;
        box.value = fixed;
        button.textContent = 'Undo fix';
      }).catch(function (error) {
        finish();
        reset();
        win.problem.textContent = error.message;
        win.problem.hidden = false;
      });
    } });
    function reset() { before = null; button.textContent = 'Fix spelling'; }
    win.form.addEventListener('input', function (event) { if (event.target === boxNow()) reset(); });
    win.save.parentNode.insertBefore(button, win.save);
    return button;
  }

  // What you set once for a client. It applies to every job of theirs.
  // single: they have one job, so its cost and comments are edited here too.
  function editClient(p, single) {
    var inputs = {};
    var put = function (key, words, input, wide) {
      input.value = p[key] || '';
      inputs[key] = input;
      return el('label', { class: wide ? 'wide-field' : '' }, words, input);
    };
    var line = function (max) { return el('input', { maxlength: max, autocomplete: 'off' }); };
    var choice = function (options) {
      return el('select', {}, options.map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
    };
    var logo = drop('Client logo', 'Tap, drag or paste', 'client', kit.shrinkLogo);
    logo.show((data().logos || {})[String(p.client).trim().toLowerCase()] || '');
    var cover = drop('Background photo', 'New photo for all their cards', 'photo', kit.shrinkPhoto);

    function store() {
      var out = { projectId: p.id };
      Object.keys(inputs).forEach(function (key) { out[key] = inputs[key].value.trim(); });
      if (!out.client) return Promise.reject(new Error('Add the client name.'));
      return api('saveClient', out).then(function () {
        // The details are saved. A picture that fails is reported on its own.
        var failed = '';
        var photo = cover.image ? api('savePhoto', { projectId: p.id, image: cover.image, wholeClient: true }) : Promise.resolve();
        return photo.catch(function (error) { failed = error.message; })
          .then(function () { return logo.image ? api('saveLogo', { client: out.client, image: logo.image }) : null; })
          .catch(function (error) { failed = error.message; })
          .then(function () { return kit.refresh(); })
          .then(function () { return failed; });
      });
    }
    function done(failed) {
      close();
      if (location.hash === '#p/' + p.id) kit.redraw(); else location.hash = '#p/' + p.id;
      say(failed ? 'Saved, but a picture did not. ' + failed : 'Saved', !!failed);
    }

    var website = put('website', 'Client website', line(500), true);
    var fromSite = el('button', { type: 'button', text: 'Pick a photo from their website', onclick: function () {
      var button = this;
      button.disabled = true;
      store().then(function () { close(); kit.findPhoto(kit.find(p.id), kit.redraw); })
        .catch(function (error) { button.disabled = false; say(error.message, true); });
    } });
    var fields = [
      put('client', 'Client name', line(120)),
      put('company', 'Whose client', choice([['', 'Not set'], ['VD', 'Video Dept.'], ['C119', 'Company 119']])),
      logo.node, cover.node,
      website,
      el('div', { class: 'edit-extra wide-field' }, fromSite),
      put('contactName', 'Contact name', line(120)),
      put('emails', 'Contact email', line(500)),
      put('fromOverride', 'Send email from', choice([['', 'Follow whose client it is'], ['jon@videodept.com', 'jon@videodept.com'], ['jon@company119.com', 'jon@company119.com']]), true),
      single ? put('cost', 'Cost', line(120), true) : null,
      single ? put('comments', 'Internal comments', el('textarea', {}), true) : null
    ];
    windowFor('Edit ' + p.client, 'Save', fields, function () { return store().then(done); }, function (event) {
      var file = event.clipboardData.files[0];
      if (!file) return;
      event.preventDefault();
      logo.use(file);
    });
  }

  function addDeliverable(p, after) {
    var rows = deliverableRows();
    // Video Dept. work can be given a payment plan as it is added.
    var plan = p.company === 'VD' && kit.billing ? kit.billing.picker({ none: true }) : null;
    var parts = [rows.node, plan ? el('div', { class: 'wide-field' }, el('p', { class: 'label', text: 'Payments (optional)' }), plan.node) : null];
    windowFor('Add to ' + kit.nameOf(p), 'Add to checklist', parts.filter(Boolean), function () {
      var items = rows.read();
      if (!items.length) return Promise.reject(new Error('Tap a kind of deliverable first.'));
      var request = { projectId: p.id, items: items };
      if (plan) {
        var asked;
        try { asked = plan.read(); } catch (error) { return Promise.reject(error); }
        if (!asked.none && items.some(function (x) { return x.kind !== 'shoot'; })) request.billing = asked;
      }
      return api('addDeliverables', request).then(function () { return kit.refresh(); })
        .then(function () { close(); after(); say('Added'); });
    });
  }

  // From the deliverables page, where no project is open: say whose it is first, then the usual window.
  function addAnywhere(after) {
    var open = kit.data().projects.slice().sort(function (a, b) {
      return (a.client + ' ' + kit.nameOf(a)).toLowerCase() < (b.client + ' ' + kit.nameOf(b)).toLowerCase() ? -1 : 1;
    });
    var list = el('select', { 'aria-label': 'Client and project' }, [el('option', { value: '', text: 'Choose a client and project' })].concat(open.map(function (p) {
      var name = kit.nameOf(p);
      return el('option', { value: p.id, text: name === p.client ? p.client : p.client + ': ' + name });
    })));
    windowFor('Add a deliverable', 'Next', [el('label', { class: 'wide-field' }, 'Client and project', list),
      el('p', { class: 'note wide-field' }, 'Not listed? ', el('a', { href: '#new', text: 'Add a new client', onclick: function () { close(); } }))], function () {
      var p = open.filter(function (x) { return x.id === list.value; })[0];
      if (!p) return Promise.reject(new Error('Choose a client and project first.'));
      addDeliverable(p, after);
      return Promise.resolve();
    });
  }

  function tickRow(t) {
    var d = t.item;
    var details = [d.quantity > 1 ? 'x' + d.quantity : '', d.length, d.shape].filter(Boolean).join(', ');
    return el('li', {}, el('label', {}, t.box, icon(d.kind),
      el('span', {}, el('b', { text: d.name + (details ? ' (' + details + ')' : '') }), el('span', { text: 'ClickUp: ' + t.from }))));
  }

  // Video tasks assigned to Jon that are not on the dashboard yet, across every project.
  function newFromClickup() {
    var body = el('div', { class: 'wide-field from-clickup' });
    var groups = [];
    var forget = el('input', { type: 'checkbox' });
    windowFor('New from ClickUp', 'Add to dashboard', [body], function () {
      var send = [], skip = [];
      groups.forEach(function (g) {
        var picked = g.ticks.filter(function (t) { return t.box.checked; });
        g.ticks.forEach(function (t) { if (!t.box.checked && forget.checked) skip.push(t.taskId); });
        if (!picked.length) return;
        send.push({ key: g.key, projectId: g.where.value, client: g.client, title: g.title, company: g.company,
          items: picked.map(function (t) { return Object.assign({ taskId: t.taskId }, t.item); }) });
      });
      if (!send.length && !skip.length) return Promise.reject(new Error('Tick at least one.'));
      return api('clickupImport', { groups: send, skip: skip }).then(function (done) {
        return kit.refresh().then(function () {
          close();
          kit.redraw();
          var projects = done.projects ? ' and ' + done.projects + (done.projects === 1 ? ' new project' : ' new projects') : '';
          say(done.added ? 'Added ' + done.added + (done.added === 1 ? ' deliverable' : ' deliverables') + projects : 'Saved');
        });
      });
    });
    var add = document.querySelector('dialog.sheet-window button[type=submit]');
    add.disabled = true;

    function line(text, kind) { return el('p', { class: kind || 'note', role: 'status', text: text }); }
    function listed(projectId) {
      return data().deliverables.filter(function (d) { return d.projectId === projectId; }).map(function (d) { return d.name; });
    }

    function section(g) {
      var mine = data().projects.filter(function (p) { return !p.archivedOn; });
      g.where = el('select', { 'aria-label': 'Where ' + g.name + ' goes' },
        el('option', { value: '', text: 'New project: ' + (g.title === g.client ? g.client : g.client + ', ' + g.title) }),
        mine.map(function (p) {
          var name = kit.nameOf(p);
          return el('option', { value: p.id, text: 'Add to: ' + (name === p.client ? name : p.client + ', ' + name) });
        }));
      g.where.value = g.projectId;
      var has = el('p', { class: 'note' });
      g.ticks = g.items.map(function (d) {
        var item = { kind: d.kind, name: d.name, quantity: d.quantity, length: d.length, shape: d.shape, link: '' };
        return { item: item, from: d.from, taskId: d.taskId, box: el('input', { type: 'checkbox' }) };
      });
      // A project that already lists work may have these under other names, so Jon ticks those himself.
      function suggest() {
        var names = g.where.value ? listed(g.where.value) : [];
        has.textContent = names.length ? 'Already on it: ' + names.join(', ') : '';
        has.hidden = !names.length;
        g.ticks.forEach(function (t) {
          t.box.checked = !names.length && !(g.ticks.length > 1 && /^video creation$/i.test(t.from));
        });
      }
      g.where.addEventListener('change', suggest);
      suggest();
      return el('section', {}, el('h3', { text: g.name }), g.where, has, el('ul', {}, g.ticks.map(tickRow)));
    }

    function look() {
      body.replaceChildren(line('Checking ClickUp'));
      api('clickupNewTasks').then(function (found) {
        groups = found.groups;
        if (!groups.length) {
          body.replaceChildren(line('Nothing new assigned to you in ClickUp.'));
          return;
        }
        body.replaceChildren.apply(body, [line('Tick what you want on the dashboard.')].concat(groups.map(section),
          el('label', { class: 'forget' }, forget, 'Don\u2019t show me the unticked ones again')));
        add.disabled = false;
      }).catch(function (error) {
        body.replaceChildren(line(error.message, 'problem'), el('button', { type: 'button', text: 'Try again', onclick: look }));
      });
    }
    look();
  }

  // A list of ClickUp tasks, with everything about the chosen one so Jon can be sure of it.
  function taskPicker(p, found, onchange) {
    var picker = el('select', {}, el('option', { value: '', text: 'Pick the ClickUp task' }),
      found.tasks.map(function (t) { return el('option', { value: t.id, text: t.name + (t.parent ? ' (under ' + t.parent + ')' : '') }); }));
    var facts = el('div', { class: 'cu-facts' });
    function show() {
      var task = found.tasks.filter(function (t) { return t.id === picker.value; })[0];
      if (!task) { facts.replaceChildren(); return; }
      var row = function (name, value) { return value ? [el('dt', { text: name }), el('dd', { text: value })] : null; };
      facts.replaceChildren(
        el('dl', {},
          row('ClickUp location', [task.folder, task.list].filter(Boolean).join(' / ')),
          row('Under task', task.parent),
          row('Status', task.status),
          row('Due', task.due ? new Date(task.due).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' }) : 'No due date'),
          row('Assigned to', (task.people || []).join(', ') || 'Nobody')),
        el('a', { href: 'https://app.clickup.com/t/' + encodeURIComponent(task.id), target: '_blank', rel: 'noopener noreferrer',
          text: 'Open this task in ClickUp' }));
    }
    picker.value = found.taskId;
    picker.onchange = function () { show(); if (onchange) onchange(); };
    show();
    var who = el('p', { class: 'cu-who' }, 'Client: ', el('strong', { text: p.client || kit.nameOf(p) }), p.title && p.title !== p.client ? ' | ' + p.title : null);
    return { picker: picker, nodes: [who, el('label', {}, 'ClickUp task', picker), facts] };
  }

  // Shows what ClickUp would be told about one deliverable. Nothing is sent until Jon presses the button.
  // review: 'sent' when Jon chose "Sent for review".
  function updateClickup(p, d, after, review) {
    var body = el('div', { class: 'wide-field cu-form' });
    var draft, picker, words, over;
    function done(message) {
      return kit.refresh().then(function () { close(); after(); kit.placeWaiting(); say(message); });
    }
    function chosen() { return draft.tasks.filter(function (t) { return t.id === picker.value; })[0]; }
    var win = windowFor((review ? 'Send for review: ' : 'Update ClickUp: ') + d.name, review ? 'Send for review' : 'Update ClickUp', [body], function () {
      var task = chosen();
      if (!task) return Promise.reject(new Error('Pick the ClickUp task first.'));
      var sent = { deliverableId: d.id, taskId: task.id, from: task.status, phase: draft.phase, comment: words.value };
      if (review) sent.review = review;
      if (over && over.who.value) sent.handoff = { to: over.who.value, link: over.link.value.trim(), was: task.people || [] };
      return api('clickupSend', sent)
        .then(function () {
          if (sent.handoff) kit.sendingOff(d.id);
          kit.commentsChanged(task.id);
          return done(sent.handoff ? 'ClickUp updated and handed over' : 'ClickUp updated');
        });
    });
    var send = win.save;
    send.disabled = true;
    var tidy = fixSpelling(win, function () { return words; }, [p.client, p.title, kit.nameOf(p)]);
    // Only shown once there is a comment box to fix.
    tidy.hidden = true;

    function line(text, kind) { return el('p', { class: kind || 'note', role: 'status', text: text }); }
    var skip = el('button', { type: 'button', class: 'quiet', text: 'No update needed', onclick: function () {
      api('clickupSkip', { deliverableId: d.id }).then(function () { return done('Skipped'); })
        .catch(function (error) { say(error.message, true); });
    } });

    function look() {
      body.replaceChildren(line('Checking ClickUp'));
      tidy.hidden = true;
      api('clickupDraft', review ? { deliverableId: d.id, review: review } : { deliverableId: d.id }).then(function (found) {
        draft = found;
        if (!draft.tasks.length) {
          body.replaceChildren(line('I found no ClickUp tasks for ' + p.client + '. Connect it to one first.'),
            el('button', { type: 'button', class: 'primary', text: 'Connect a task', onclick: function () { connectClickup(p, d, after); } }), review ? '' : skip);
          return;
        }
        var status = line('');
        over = draft.handoff ? handover(draft.handoff) : null;
        var show = function () {
          var task = chosen();
          if (over) over.say(task);
          status.textContent = !task ? 'Status will be "' + draft.to + '".'
            : task.status.toLowerCase() === draft.to.toLowerCase() ? 'Status stays "' + task.status + '".'
            : 'Status changes from "' + task.status + '" to "' + draft.to + '".';
        };
        var pick = taskPicker(p, draft, show);
        picker = pick.picker;
        words = el('textarea', { rows: 5, maxlength: 5000 });
        words.value = draft.comment;
        show();
        body.replaceChildren.apply(body, pick.nodes.concat([status, el('label', {}, 'Comment, posted under your name', words)],
          over ? over.nodes : [], review ? [] : [skip]));
        send.disabled = false;
        tidy.hidden = false;
      }).catch(function (error) {
        body.replaceChildren(line(error.message, 'problem'), el('button', { type: 'button', text: 'Try again', onclick: look }));
      });
    }
    // Company 119 internal review: tag the client lead with the link, give them the task, add the review tag.
    function handover(offer) {
      var who = el('select', {}, [el('option', { value: '', text: 'No one, leave it as it is' })].concat(offer.people.map(function (x) {
        return el('option', { value: x.id, text: x.name });
      })));
      who.value = offer.to;
      var link = el('input', { inputmode: 'url', maxlength: 1000, placeholder: 'https://' });
      link.value = offer.link;
      var linkLabel = el('label', {}, 'Link for them to review', link);
      var will = line(''), task = null;
      function describe() {
        var name = who.value ? who.options[who.selectedIndex].text : '';
        linkLabel.hidden = !name;
        if (!name) return void (will.textContent = offer.to ? 'The task stays with whoever has it.' : 'No client lead set. Pick who should review it.');
        var off = ((task && task.people) || []).filter(function (x) { return x !== name; });
        will.textContent = 'The comment tags ' + name + (link.value.trim() ? ' with the link' : '') + '. The task moves to them' +
          (off.length ? ' (off ' + off.join(', ') + ')' : '') + ' and gets the "' + offer.tag + '" tag.';
      }
      who.onchange = describe;
      link.oninput = describe;
      return { who: who, link: link, nodes: [el('label', {}, 'Hand it to', who), linkLabel, will],
        say: function (next) { task = next; describe(); } };
    }
    look();
  }

  // Video Dept. client review: the email is written for Jon to send himself. The job only waits on the client after he says it went.
  // d is null for a job with no deliverables listed.
  function sendToClient(p, d, after) {
    var body = el('div', { class: 'wide-field' }, el('p', { class: 'note', role: 'status', text: 'Getting the email' }));
    var again = Number((d || p).externalRounds) > 0;
    var win = windowFor((again ? 'Email revised cut: ' : 'Email for first review: ') + (d ? d.name : kit.nameOf(p)), 'It is with the client', [body], function () {
      return api('setReview', d ? { deliverableId: d.id, status: 'sent' } : { projectId: p.id, status: 'sent' })
        .then(function () { return kit.refresh(); })
        .then(function () { close(); after(); kit.placeWaiting(); say('Marked as with the client'); });
    });
    win.save.disabled = true;
    var sure = el('input', { type: 'checkbox', onchange: function () { win.save.disabled = !this.checked; } });
    api('getDraft', Object.assign({ projectId: p.id, templateId: again ? 'revised_cut' : 'deliver_edit' }, d ? { deliverableId: d.id } : {})).then(function (draft) {
      body.replaceChildren(
        el('p', { class: 'note', text: 'Nothing is sent from here. Open the email, send it from Gmail, then come back and confirm. It only moves to waiting on the client when you do.' }),
        el('p', { class: 'note', text: draft.from ? 'From ' + draft.from + (draft.to ? ' to ' + draft.to : '. No contact email saved yet.') : 'Set "Whose client" on the client and save to pick the account.' }),
        draft.noLink ? el('p', { class: 'problem', text: 'This video has no review link yet. Add it on the video first, or paste it into the email.' }) : null,
        el('div', { class: 'preview', text: 'Subject: ' + draft.subject + '\n\n' + draft.body }),
        el('div', { class: 'actions' }, draft.url ? kit.emailLink(draft) : null),
        el('label', { class: 'tick' }, sure, 'I sent it. It is with the client.'));
    }).catch(function (error) {
      body.replaceChildren(el('p', { class: 'problem', text: error.message }),
        el('label', { class: 'tick' }, sure, 'I sent it. It is with the client.'));
    });
  }

  // Internal review asked for changes: check the link, see the comment, send it back to the account lead.
  function sendNewCut(p, d, after) {
    var body = el('div', { class: 'wide-field cu-form' });
    var draft, picker, words, who, link, checked;
    function chosen() { return draft.tasks.filter(function (t) { return t.id === picker.value; })[0]; }
    function name() { return who.value ? who.options[who.selectedIndex].text : ''; }
    var win = windowFor('Send new cut: ' + d.name, 'Send new cut', [body], function () {
      var task = chosen(), to = name();
      if (!task) return Promise.reject(new Error('Pick the ClickUp task first.'));
      if (!checked.checked) return Promise.reject(new Error('Open the link and tick the box first.'));
      return api('clickupSend', { deliverableId: d.id, taskId: task.id, from: task.status, phase: draft.phase, comment: words.value,
        newCut: true, handoff: { to: who.value, link: link.value.trim(), was: task.people || [] } })
        .then(function () { kit.sendingOff(d.id); kit.commentsChanged(task.id); return kit.refresh(); })
        .then(function () { close(); after(); kit.placeWaiting(); say('New cut sent to ' + to); });
    });
    var send = win.save;
    send.disabled = true;
    var tidy = fixSpelling(win, function () { return words; }, [p.client, p.title, kit.nameOf(p)]);
    tidy.hidden = true;
    function line(text, kind) { return el('p', { class: kind || 'note', role: 'status', text: text }); }

    function look() {
      body.replaceChildren(line('Checking ClickUp'));
      tidy.hidden = true;
      api('clickupDraft', { deliverableId: d.id, newCut: true }).then(function (found) {
        draft = found;
        if (!draft.tasks.length) {
          body.replaceChildren(line('I found no ClickUp tasks for ' + p.client + '. Connect it to one first.'),
            el('button', { type: 'button', class: 'primary', text: 'Connect a task', onclick: function () { connectClickup(p, d, after); } }));
          return;
        }
        var offer = draft.handoff;
        link = el('input', { inputmode: 'url', maxlength: 1000, placeholder: 'https://' });
        link.value = offer.link;
        var open = el('a', { target: '_blank', rel: 'noopener noreferrer', text: 'Open the link to check it' });
        checked = el('input', { type: 'checkbox' });
        who = el('select', {}, [el('option', { value: '', text: 'Pick who should review it' })].concat(offer.people.map(function (x) {
          return el('option', { value: x.id, text: x.name });
        })));
        who.value = offer.to;
        words = el('textarea', { rows: 4, maxlength: 5000, 'aria-label': 'Your comment' });
        words.value = draft.comment;
        var heading = line(''), at = el('b', { class: 'cu-at' }), under = line('', 'cu-under'), will = line('');
        var show = function () {
          var url = link.value.trim(), to = name(), task = picker && chosen();
          open.hidden = !/^https?:\/\//.test(url);
          if (!open.hidden) open.href = url;
          heading.textContent = 'Your comment, as ' + (to || 'they') + ' will see it (you can edit it)';
          at.textContent = to ? '@' + to : '';
          under.textContent = url ? 'Review it here: ' + url : '';
          var off = ((task && task.people) || []).filter(function (x) { return x !== to; });
          will.textContent = 'Posts to the ClickUp task, moves it to ' + (to || 'them') + (off.length ? ' (off ' + off.join(', ') + ')' : '') +
            ', takes off the "edits" tag, adds "' + offer.tag + '" and marks the new cut sent.';
          send.disabled = !(checked.checked && to && url && task);
        };
        var pick = taskPicker(p, draft, function () { show(); });
        picker = pick.picker;
        // A different link has not been checked yet.
        link.oninput = function () { checked.checked = false; show(); };
        who.onchange = checked.onchange = show;
        body.replaceChildren.apply(body, pick.nodes.concat([
          el('label', {}, 'Link to the new cut', link), open,
          el('label', { class: 'tick' }, checked, 'I checked it. This link opens the new cut.'),
          el('label', {}, 'Send it to', who),
          el('div', { class: 'cu-preview' }, heading, at, words, under),
          will
        ]));
        show();
        tidy.hidden = false;
      }).catch(function (error) {
        body.replaceChildren(line(error.message, 'problem'), el('button', { type: 'button', text: 'Try again', onclick: look }));
      });
    }
    look();
  }

  // Says which ClickUp task it thinks this is, and links them once Jon agrees. ClickUp is not changed.
  function connectClickup(p, d, after) {
    var body = el('div', { class: 'wide-field cu-form' });
    var picker, pasted;
    windowFor('Connect to ClickUp: ' + d.name, 'Yes, connect', [body], function () {
      var link = pasted.value.trim(), found = link.match(/clickup\.com\/t\/(?:\d+\/)?([A-Za-z0-9]+)\/?(?:\?.*)?$/);
      if (link && !found) return Promise.reject(new Error('That is not a ClickUp task link.'));
      var taskId = found ? found[1] : picker.value;
      if (!taskId) return Promise.reject(new Error('Pick the ClickUp task, or paste its link.'));
      return api('clickupConnect', { deliverableId: d.id, taskId: taskId })
        .then(function () { return kit.refresh(); })
        .then(function () { close(); after(); say('Connected to ClickUp'); });
    });
    var yes = document.querySelector('dialog.sheet-window button[type=submit]');
    yes.disabled = true;
    function line(text, kind) { return el('p', { class: kind || 'note', role: 'status', text: text }); }

    function look() {
      body.replaceChildren(line('Looking in ClickUp'));
      api('clickupDraft', { deliverableId: d.id }).then(function (found) {
        var pick = taskPicker(p, found);
        picker = pick.picker;
        pasted = el('input', { inputmode: 'url', maxlength: 300, placeholder: 'https://app.clickup.com/t/...' });
        var none = el('button', { type: 'button', class: 'quiet', text: 'No ClickUp task needed', onclick: function () {
          api('setDeliverable', { id: d.id, clickupOff: true }).then(function () { return kit.refresh(); })
            .then(function () { close(); after(); say('ClickUp hidden for this one'); })
            .catch(function (error) { say(error.message, true); });
        } });
        body.replaceChildren.apply(body, [
          line(!found.tasks.length ? 'I found no ClickUp tasks for ' + p.client + '. Paste the task\'s link below.'
            : found.taskId ? 'I think it is this one. If not, pick another.' : 'I could not tell which task this is. Pick it below.')
        ].concat(found.tasks.length ? pick.nodes : [], [
          el('label', {}, found.tasks.length ? 'Not listed? Paste the task link' : 'Task link', pasted),
          line('Connecting only links them. Nothing changes in ClickUp.'),
          none
        ]));
        yes.disabled = false;
      }).catch(function (error) {
        body.replaceChildren(line(error.message, 'problem'), el('button', { type: 'button', text: 'Try again', onclick: look }));
      });
    }
    look();
  }

  // Everything about one deliverable. how: { removable, connect, remove }.
  function editDeliverable(p, d, how, after) {
    var shoot = d.kind === 'shoot', company = p.company === 'C119' && !shoot;
    var field = function (label, input, wide) { return el('label', { class: wide ? 'wide-field' : '' }, label, input); };
    var text = function (value, max) { var input = el('input', { maxlength: max }); input.value = value; return input; };
    var type = el('select', {}, [['video', 'Video'], ['photo', 'Photos'], ['library', 'Clip library']].map(function (t) {
      return el('option', { value: t[0], text: t[1] });
    }));
    type.value = d.kind === 'photo' || d.kind === 'library' ? d.kind : 'video';
    var name = text(d.name, 120);
    name.required = true;
    var count = el('input', { type: 'number', min: 1, max: 999, step: 1, required: true, value: d.quantity });
    var length = text(d.length || '', 40);
    var shape = el('select', {}, Object.keys(KIND_OF).map(function (s) { return el('option', { value: s, text: s }); }));
    shape.value = KIND_OF[d.shape] ? d.shape : '16:9';
    var due = el('input', { type: 'date', value: d.dueOn || '' });
    var hours = el('input', { type: 'number', min: 0, max: 500, step: 0.5, value: d.hours || '', placeholder: 'Usual' });
    var link = el('input', { value: d.link || '', maxlength: 1000, inputmode: 'url', placeholder: 'https://' });
    var tick = function (words, on) {
      var box = el('input', { type: 'checkbox', checked: on });
      return { box: box, node: el('label', { class: 'tick wide-field' }, box, words) };
    };
    var own = tick('Different schedule from the rest', d.own), ad = tick('Will be broadcast', d.ad);
    var off = tick('No ClickUp task needed', d.clickupOff);
    var shapeField = field('Shape', shape), lengthField = field('Length', length);
    var cover = drop('Its own photo', 'Only if this one needs a different look', 'photo', kit.shrinkPhoto);
    cover.node.className += ' wide-field';
    var hasOwn = !!(data().photos || {})[d.id];
    var plain = tick('Go back to the client photo', false);
    type.onchange = function () { shapeField.hidden = lengthField.hidden = type.value !== 'video'; };
    shapeField.hidden = !shoot && type.value !== 'video';
    lengthField.hidden = !shoot && type.value !== 'video';

    var fields = shoot ? [field('Name', name, true), field('Length', length), field('Link', link, true)]
      : [field('Name', name, true), field('Type', type), field('How many', count), lengthField, shapeField,
        field('Due date', due), field('Hours of work', hours), field('Link', link, true), own.node, ad.node,
        company ? off.node : null, cover.node, hasOwn ? plain.node : null];
    var extra = el('div', { class: 'edit-extra wide-field' },
      company && !d.clickupOff ? el('button', { type: 'button', text: d.clickupTaskId ? 'Change ClickUp task' : 'Connect to ClickUp',
        onclick: function () { close(); how.connect(); } }) : null,
      how.removable ? el('button', { type: 'button', class: 'quiet remove', text: 'Remove this deliverable', onclick: function () {
        if (!window.confirm('Remove "' + d.name + '"?')) return;
        close();
        how.remove();
      } }) : null);

    windowFor('Edit ' + (shoot ? 'shoot' : 'deliverable'), 'Save', fields.concat([extra]), function () {
      var changes = {};
      var put = function (key, value, was) { if (value !== was) changes[key] = value; };
      put('name', name.value.trim(), d.name);
      put('link', link.value.trim(), d.link || '');
      if (shoot) put('length', length.value.trim(), d.length || '');
      else {
        var video = type.value === 'video';
        put('quantity', Number(count.value), Number(d.quantity));
        put('length', video ? length.value.trim() : '', d.length || '');
        put('shape', video ? shape.value : '', d.shape || '');
        put('kind', video ? KIND_OF[shape.value] : type.value, d.kind);
        put('dueOn', due.value, d.dueOn || '');
        put('hours', hours.value === '' ? '' : Number(hours.value), d.hours || '');
        put('own', own.box.checked, !!d.own);
        put('ad', ad.box.checked, !!d.ad);
        if (company) put('clickupOff', off.box.checked, !!d.clickupOff);
      }
      var picture = cover.image || (plain.box.checked ? '' : null);
      if (!Object.keys(changes).length && picture === null) { close(); return Promise.resolve(); }
      // Only the name and due date have a place on the ClickUp task.
      var tell = company && d.clickupTaskId && !off.box.checked && ('name' in changes || 'dueOn' in changes);
      var saved = Object.keys(changes).length ? api('setDeliverable', Object.assign({ id: d.id }, changes)) : Promise.resolve();
      return saved.then(function () { return picture === null ? null : api('savePhoto', { deliverableId: d.id, image: picture }); })
        .then(function () { return kit.refresh(); })
        .then(function () {
          close();
          after();
          say('Saved');
          if (tell) askClickup(d, changes);
        });
    });
  }

  // Saved here. Should ClickUp get it too? Nothing is sent without a yes.
  function askClickup(d, changes) {
    var body = el('div', { class: 'wide-field cu-form' });
    var seen, name, due;
    var day = function (date) {
      return date ? new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'No due date';
    };
    windowFor('Update ClickUp too?', 'Yes, update ClickUp', [body], function () {
      var sent = { deliverableId: d.id, was: { name: seen.name, dueOn: seen.dueOn } };
      if (name && name.box.checked) sent.name = name.input.value.trim();
      if (due && due.box.checked) sent.dueOn = changes.dueOn;
      if (!('name' in sent) && !('dueOn' in sent)) return Promise.reject(new Error('Tick what to update, or press No.'));
      return api('clickupEdit', sent).then(function () { close(); say('ClickUp updated'); })
        .catch(function (error) { look(); throw error; });
    });
    var yes = document.querySelector('dialog.sheet-window button[type=submit]');
    document.querySelector('dialog.sheet-window .foot button[type=button]').textContent = 'No, just here';
    function line(words, kind) { return el('p', { class: kind || 'note', role: 'status', text: words }); }
    function part(title, now, next) {
      var box = el('input', { type: 'checkbox', checked: true });
      return { box: box, node: el('div', { class: 'cu-change' }, el('label', { class: 'tick' }, box, title),
        line('In ClickUp now: ' + now), next) };
    }
    function look() {
      yes.disabled = true;
      body.replaceChildren(line('Checking ClickUp'));
      api('clickupTask', { deliverableId: d.id }).then(function (found) {
        seen = found;
        var parts = [];
        name = due = null;
        if ('name' in changes) {
          var input = el('input', { maxlength: 250, 'aria-label': 'New task name' });
          input.value = changes.name;
          name = part('Rename the task', found.name, input);
          name.input = input;
          parts.push(name.node);
        }
        if ('dueOn' in changes) {
          due = part('Change the due date', day(found.dueOn), line('Will be: ' + day(changes.dueOn)));
          parts.push(due.node);
        }
        body.replaceChildren.apply(body, parts.concat([line('Only the ticked items change in ClickUp.')]));
        yes.disabled = false;
      }).catch(function (error) {
        body.replaceChildren(line(error.message, 'problem'), el('button', { type: 'button', text: 'Try again', onclick: look }));
      });
    }
    look();
  }

  // Reads the project's ClickUp tasks and adds the ones Jon leaves ticked. ClickUp is not changed.
  function fromClickup(p, after) {
    var body = el('div', { class: 'wide-field from-clickup' });
    var ticks = [];
    windowFor('From ClickUp: ' + kit.nameOf(p), 'Add to checklist', [body], function () {
      var items = ticks.filter(function (t) { return t.box.checked; }).map(function (t) { return Object.assign({ taskId: t.taskId }, t.item); });
      if (!items.length) return Promise.reject(new Error('Tick at least one.'));
      var tasks = ticks.filter(function (t) { return t.box.checked; }).map(function (t) { return t.taskId; });
      return api('addDeliverables', { projectId: p.id, items: items, clickupTasks: tasks }).then(function () { return kit.refresh(); })
        .then(function () { close(); after(); say('Added'); });
    });
    var add = document.querySelector('dialog.sheet-window button[type=submit]');
    add.disabled = true;

    function line(text, kind) { return el('p', { class: kind || 'note', role: 'status', text: text }); }
    function fail(error, retry) {
      body.replaceChildren(line(error.message, 'problem'), el('button', { type: 'button', text: 'Try again', onclick: retry }));
    }

    function look() {
      body.replaceChildren(line('Checking ClickUp'));
      api('clickupDeliverables', { projectId: p.id }).then(function (found) {
        if (!found.linked) return choose();
        var already = found.already ? found.already + ' already here.' : '';
        if (!found.items.length) {
          body.replaceChildren(line(('Nothing new in ClickUp. ' + already).trim()));
          return;
        }
        ticks = found.items.map(function (d) {
          var item = { kind: d.kind, name: d.name, quantity: d.quantity, length: d.length, shape: d.shape, link: '' };
          // The standard "Video Creation" task says nothing more once the videos have tasks of their own.
          var spare = (found.items.length > 1 || found.already > 0) && /^video creation$/i.test(d.from);
          return { item: item, from: d.from, taskId: d.taskId, box: el('input', { type: 'checkbox', checked: !spare }) };
        });
        body.replaceChildren(line(('Untick anything you do not want. ' + already).trim()),
          el('ul', {}, ticks.map(tickRow)));
        add.disabled = false;
      }).catch(function (error) { fail(error, look); });
    }

    // Not linked yet: pick the ClickUp project once, then look.
    function choose() {
      body.replaceChildren(line('Looking through ClickUp'));
      api('clickupMatches', { projectId: p.id }).then(function (found) {
        var picker = el('select', { 'aria-label': 'ClickUp item' },
          el('option', { value: '', text: 'Pick the ClickUp item' }),
          found.targets.map(function (t) { return el('option', { value: t.key, text: t.name }); }));
        if (found.targets[0] && found.targets[0].match) picker.value = found.targets[0].key;
        body.replaceChildren(line('Which ClickUp item is this?'), picker,
          el('button', { type: 'button', class: 'primary', text: 'Check it', onclick: function () {
            if (!picker.value) return;
            var target = picker.value;
            body.replaceChildren(line('Linking'));
            api('linkClickup', { projectId: p.id, target: target, taskId: '' }).then(function (made) {
              p.clickupListId = made.clickupListId;
              p.clickupTaskId = made.clickupTaskId;
              return kit.refresh();
            }).then(look).catch(function (error) { fail(error, choose); });
          } }));
      }).catch(function (error) { fail(error, choose); });
    }
    look();
  }

  // The website on this client's other projects, so it is typed once.
  function siteFor(client) {
    var key = String(client || '').trim().toLowerCase();
    var found = data().projects.concat(data().prospects).filter(function (p) {
      return p.website && String(p.client || '').trim().toLowerCase() === key;
    })[0];
    return found ? found.website : '';
  }

  // Pictures from the client's site. A tap saves one as the project photo.
  function findPhoto(p, after, siteInput) {
    close();
    var site = el('input', { value: (siteInput && siteInput.value) || p.website || siteFor(p.client), placeholder: 'example.com', maxlength: 300 });
    var note = el('p', { class: 'note wide-field', role: 'status' });
    var grid = el('div', { class: 'picks wide-field' });
    var latest = 0, saving = false;

    // While one photo loads it stands out, and the others cannot be picked.
    var tiles = [];
    function holding(chosen) {
      grid.classList[chosen ? 'add' : 'remove']('picking');
      tiles.forEach(function (tile) {
        tile.classList[tile === chosen ? 'add' : 'remove']('chosen');
        tile.disabled = !!chosen;
      });
    }

    function pick(url, chosen) {
      if (saving) return;
      saving = true;
      holding(chosen);
      note.textContent = 'Saving that photo';
      function fail(error) { saving = false; holding(null); note.textContent = (error && error.message) || 'That picture could not be used. Pick another.'; }
      api('websitePhoto', { url: url })
        .then(function (found) { return fetch(found.image); })
        .then(function (response) { return response.blob(); })
        .then(function (blob) {
          kit.shrinkPhoto(blob, function (image) {
            api('savePhoto', { projectId: p.id, image: image, wholeClient: true }).then(function () { return kit.refresh(); })
              .then(function () { close(); after(); say('Photo saved'); }).catch(fail);
          }, function () { fail(); });
        }).catch(fail);
    }

    // Small pictures, logos and thin banners are left out once their real size is known.
    function show(urls) {
      var waiting = urls.length, shown = 0;
      function settled() {
        waiting -= 1;
        if (!waiting) note.textContent = shown ? 'Tap the one to use.' : 'No usable photos on that page. Try another page, such as their About page.';
      }
      if (!urls.length) { waiting = 1; settled(); return; }
      urls.forEach(function (url) {
        var picture = el('img', { alt: 'Picture from their website', referrerpolicy: 'no-referrer' });
        var tile = el('button', { type: 'button', hidden: true, onclick: function () { pick(url, tile); } }, picture);
        tiles.push(tile);
        picture.onload = function () {
          var wide = picture.naturalWidth, tall = picture.naturalHeight;
          if (wide >= 400 && tall >= 250 && wide / tall <= 2.4 && shown < 8) { shown += 1; tile.hidden = false; }
          else tile.remove();
          settled();
        };
        picture.onerror = function () { tile.remove(); settled(); };
        picture.src = url;
        grid.appendChild(tile);
      });
    }

    function search() {
      var address = site.value.trim(), mine = ++latest;
      grid.replaceChildren();
      grid.classList.remove('picking');
      tiles = [];
      note.textContent = 'Looking at their website';
      api('websitePhotos', { website: address }).then(function (found) {
        if (mine !== latest) return;
        show(found.pictures);
        if (siteInput) siteInput.value = address;
        if (address === p.website) return;
        // Remember the address for next time. Only the website is saved.
        return api('saveProject', { id: p.id, website: address }).then(function () { p.website = address; return kit.refresh(); });
      }).catch(function (error) { if (mine === latest) note.textContent = error.message; });
    }

    var form = el('form', { class: 'sheet-form', onsubmit: function (event) { event.preventDefault(); search(); } },
      el('label', { class: 'wide-field' }, 'Client website', site),
      el('div', { class: 'wide-field actions' }, el('button', { type: 'submit', class: 'primary', text: 'Find photos' })),
      note, grid,
      el('div', { class: 'foot wide-field' }, el('button', { type: 'button', text: 'Cancel', onclick: close })));
    var box = el('dialog', { class: 'sheet-window', 'aria-label': 'Photos from their website', onclose: close },
      el('h2', { text: 'Photos from their website' }), form);
    document.body.appendChild(box);
    box.showModal();
    if (site.value) search();
  }

  // New project asks which kind of start this is.
  function chooseNew() {
    close();
    var pick = function (name, words, go) {
      return el('button', { type: 'button', onclick: go }, el('b', { text: name }), el('span', { text: words }));
    };
    var box = el('dialog', { class: 'sheet-window choose', 'aria-label': 'New client', onclose: close },
      el('h2', { text: 'New client' }),
      el('div', { class: 'choices' },
        pick('Quick add', 'Add them to the board now.', newProject),
        pick('Kickoff', 'Fill in the kickoff during the meeting.', startKickoff)),
      el('div', { class: 'foot' }, el('button', { type: 'button', text: 'Cancel', onclick: close })));
    document.body.appendChild(box);
    box.showModal();
  }

  // Just enough to put the project on the board; the kickoff page asks the rest.
  function startKickoff() {
    var client = el('input', { required: true, list: 'clients', autocomplete: 'off', maxlength: 120 });
    var title = el('input', { autocomplete: 'off', maxlength: 160, placeholder: 'Such as Recruiting' });
    var company = ['VD', 'C119'].map(function (value) {
      return el('input', { type: 'radio', name: 'company', value: value, checked: value === 'VD' });
    });
    var lead = kit.leadPicker('');
    var known = data().projects.concat(data().prospects).map(function (p) { return p.client; })
      .filter(function (c, i, all) { return c && all.indexOf(c) === i; }).sort();
    windowFor('Kickoff', 'Start kickoff', [
      el('label', {}, 'Client name', client),
      el('label', {}, 'Project name (optional)', title),
      el('div', { class: 'who-pick wide-field', role: 'radiogroup', 'aria-label': 'Whose client' },
        el('label', {}, company[0], 'Video Dept.'), el('label', {}, company[1], 'Company 119')),
      lead.node,
      el('datalist', { id: 'clients' }, known.map(function (c) { return el('option', { value: c }); }))
    ], function () {
      var out = { kind: 'project', client: client.value.trim(), title: title.value.trim(), company: company[0].checked ? 'VD' : 'C119',
        lead: lead.value, stage: 'Kickoff', kickoffOn: data().today };
      if (!out.client) return Promise.reject(new Error('Add a client name.'));
      return api('saveProject', out).then(function (made) {
        return kit.refresh().then(function () { close(); location.hash = '#k/' + made.id; });
      });
    });
  }

  function newProject() {
    var inputs = {};
    function field(key, text, props, options) {
      var input = options ? el('select', {}, options.map(function (o) { return el('option', { value: o[0], text: o[1] }); }))
        : el(props && props.area ? 'textarea' : 'input', props && !props.area ? props : { placeholder: props && props.placeholder });
      inputs[key] = input;
      return el('label', { class: props && props.wide ? 'wide-field' : '' }, text, input);
    }
    var everyone = data().projects.concat(data().prospects);
    var clients = everyone.map(function (p) { return p.client; }).filter(function (c, i, all) { return c && all.indexOf(c) === i; }).sort();
    var company = ['VD', 'C119'].map(function (value) {
      return el('input', { type: 'radio', name: 'company', value: value, checked: value === 'VD' });
    });
    var cover = drop('Background photo', 'Tap, drag or paste', 'photo', kit.shrinkPhoto);
    var logo = drop('Client logo', 'Reused for this client', 'client', kit.shrinkLogo);
    var rows = deliverableRows();

    var lead = inputs.lead = kit.leadPicker('');
    var client = field('client', 'Client name', { required: true, list: 'clients', autocomplete: 'off', maxlength: 120 });
    var fields = [
      client,
      field('title', 'Project name (optional)', { autocomplete: 'off', maxlength: 160, placeholder: 'Such as Recruiting' }),
      el('div', { class: 'who-pick wide-field', role: 'radiogroup', 'aria-label': 'Whose client' },
        el('label', {}, company[0], 'Video Dept.'), el('label', {}, company[1], 'Company 119')),
      lead.node,
      cover.node, logo.node,
      field('website', 'Client website', { wide: true, autocomplete: 'off', placeholder: 'Lets you pick a photo from their site' }),
      field('stage', 'Stage', null, kit.stages.map(function (s) { return [s, s]; })),
      field('shootOn', 'Shoot date', { type: 'date' }),
      field('contactName', 'Contact name', { autocomplete: 'off' }),
      field('emails', 'Contact email', { wide: true, autocomplete: 'off', placeholder: 'Fills the Email Client button' }),
      field('statusNote', 'Where it stands', { area: true, wide: true, placeholder: 'One line shown on the card' }),
      el('details', { class: 'wide-field' }, el('summary', { text: 'More details' }), el('div', { class: 'more' },
        field('section', 'Group', null, [['1X', '1X'], ['REC', 'REC'], ['', 'Not set']]),
        field('signedOn', 'Signed or first payment', { type: 'date' }),
        field('kickoffOn', 'Kickoff', { type: 'date' }),
        field('cost', 'Cost', {}),
        field('link', 'Link', { placeholder: 'Drive folder, script or review link' }),
        field('comments', 'Internal comments', { area: true, wide: true }))),
      rows.node,
      el('datalist', { id: 'clients' }, clients.map(function (c) { return el('option', { value: c }); }))
    ];

    // A client already on the board brings their logo along.
    var filled = '';
    inputs.client.addEventListener('input', function () {
      if (inputs.website.value === filled) inputs.website.value = filled = siteFor(inputs.client.value);
      if (logo.image) return;
      logo.show((data().logos || {})[inputs.client.value.trim().toLowerCase()] || '');
    });

    windowFor('New client', 'Add client', fields, function () {
      var out = { kind: 'project', deliverables: rows.read() };
      Object.keys(inputs).forEach(function (key) { out[key] = inputs[key].value.trim(); });
      out.company = company[0].checked ? 'VD' : 'C119';
      if (!out.client) return Promise.reject(new Error('Add a client name.'));
      return api('saveProject', out).then(function (made) {
        // The job is saved. A picture that fails is reported, never saved as a second one.
        var failed = '';
        var photo = cover.image ? api('savePhoto', { projectId: made.id, image: cover.image }) : Promise.resolve();
        return photo.catch(function (error) { failed = error.message; })
          .then(function () { return logo.image ? api('saveLogo', { client: out.client, image: logo.image }) : null; })
          .catch(function (error) { failed = error.message; })
          .then(function () { close(); return kit.refresh(); })
          .then(function () {
            kit.show(made.id);
            say(failed ? 'Added, but a picture did not save. ' + failed : 'Added', !!failed);
          });
      });
    }, function (event) {
      var file = event.clipboardData.files[0];
      if (!file) return;
      event.preventDefault();
      (cover.image ? logo : cover).use(file);
    });
  }

  // Start script: check the details, have ChatGPT write it beside the dashboard, paste it back, make the doc.
  // after(url) runs once the document is made.
  function startScript(p, d, after) {
    var body = el('div', { class: 'wide-field script-form' }, el('p', { class: 'note', role: 'status', text: 'Getting the details' }));
    var brief, script = null, answer;
    function make(written) {
      var request = { deliverableId: d.id };
      if (written) request.script = written;
      if (d.scriptUrl) request.replace = true;
      return api('makeScript', request).then(function (result) {
        d.scriptUrl = result.url;
        return kit.refresh().then(function () { close(); after(result.url); say('Script ready. Tap Open script.'); });
      });
    }
    var win = windowFor('Start script: ' + d.name, 'Make the doc', [body], function () { return make(script); });
    win.save.hidden = win.save.disabled = true;
    // The whole screen, so there is room to think.
    var box = win.form.parentNode, keep = function () { if (slides) slides.keep(); };
    box.classList.add('full');
    box.addEventListener('cancel', keep);
    win.form.querySelector('.foot button[type="button"]').addEventListener('click', keep, true);
    // The ChatGPT window takes the right side of the screen, so the dashboard stays in view.
    function beside() {
      var wide = Math.max(420, Math.round(window.screen.availWidth * 0.42));
      window.open('https://chatgpt.com/', 'vdChatGPT', 'popup=yes,width=' + wide + ',height=' + window.screen.availHeight
        + ',left=' + (window.screen.availWidth - wide) + ',top=0');
    }
    function field(label, value, holder) {
      var input = el('input', { value: value || '', maxlength: 500, placeholder: holder || '' });
      return { input: input, node: el('label', {}, label, input) };
    }
    function tick(label, on) {
      var box = el('input', { type: 'checkbox' });
      box.checked = on;
      return { input: box, node: el('label', { class: 'check' }, box, label) };
    }
    function preview(found) {
      if (!found) return [];
      if (found.scenes) {
        var seen = found.scenes.concat(found.closing || []).some(function (s) { return s.visual; });
        if (!seen) {
          return [el('div', { class: 'script-read' }, found.scenes.map(function (s) { return el('p', { text: s.speaker + ': ' + s.audio }); }),
            found.closing ? el('p', { text: 'Closing: ' + found.closing.audio }) : null)];
        }
        var rows = found.scenes.map(function (s) { return [s.speaker + ': ' + s.audio, s.visual]; });
        if (found.closing) rows.push(['Closing: ' + found.closing.audio, found.closing.visual]);
        return [el('div', { class: 'script-table' }, el('b', { text: 'Script / audio' }), el('b', { text: 'Visual / action' }),
          rows.map(function (r) { return [el('p', { text: r[0] }), el('p', { text: r[1] })]; }))];
      }
      return [el('div', { class: 'script-read' }, el('p', { text: found.script }),
        found.questions.map(function (q) { return el('p', { text: q }); }))];
    }
    // One question to a slide. The answers stay put going back and forth.
    var slides, at = 0;
    function build() {
      // Last time's answers for this video come first, then what is on file.
      var last = brief.answers || {};
      var length = field('How long should it be?', last.length || brief.length, '60 seconds');
      var website = field('What is the client website?', last.website || brief.website, 'https://');
      var message = field('What is the main message?', last.message || brief.message, 'What should they remember?');
      var theme = field('What is the theme?', last.theme, 'A first visit, a day on the job');
      var tones = window.VDScript.TONES.map(function (t) { var one = tick(t, (last.tones || []).indexOf(t) >= 0); one.input.value = t; return one; });
      var own = field('Your own tone', last.own, 'Dry wit, like a neighbor talking');
      var ideas = el('textarea', { rows: 5, maxlength: 2000, placeholder: 'A surprising opening, a shot you have in mind, a line you love' });
      ideas.value = last.ideas || '';
      var notes = tick('Include the kickoff notes', brief.notes.length > 0 && last.notes !== false);
      var talk = tick('Include the latest meeting transcript', last.transcript === true);
      function choice(label, on) {
        var input = el('input', { type: 'radio', name: 'script-visuals' });
        input.checked = on;
        return { input: input, node: el('label', { class: 'check' }, input, label) };
      }
      // The spoken words alone unless visuals were asked for. Company 119 scripts are voiceover already.
      var spoken = choice('Voiceover only', last.visuals !== true), seeing = choice('Voiceover and visuals', last.visuals === true);
      slides = (brief.company === 'C119' ? [] : [{ node: el('fieldset', { class: 'tones which' },
        el('legend', { text: 'Voiceover only, or visuals too?' }), el('div', {}, spoken.node, seeing.node)) }]).concat([
        { node: length.node }, { node: website.node }, { node: message.node }, { node: theme.node },
        { node: el('fieldset', { class: 'tones' }, el('legend', { text: 'What tone? Tick any that fit.' }),
          el('div', {}, tones.map(function (t) { return t.node; })), own.node) },
        { node: el('label', {}, 'Any ideas to make it stand out?', ideas) }]);
      if (brief.notes.length || brief.transcript) {
        slides.push({ node: el('fieldset', {}, el('legend', { text: 'What else should the writer see?' }),
          brief.notes.length ? notes.node : null, brief.transcript ? talk.node : null) });
      }
      var entered = function () {
        return { length: length.input.value.trim(), website: website.input.value.trim(), message: message.input.value.trim(),
          theme: theme.input.value.trim(), own: own.input.value.trim(), ideas: ideas.value.trim(),
          tones: tones.filter(function (t) { return t.input.checked; }).map(function (t) { return t.input.value; }),
          notes: notes.input.checked, transcript: talk.input.checked,
          visuals: seeing.input.checked };
      };
      // Kept at every step, so closing part way loses nothing. A failure must not get in the way of the script.
      var saved = '';
      slides.keep = function () {
        var answers = entered(), now = JSON.stringify(answers);
        if (now === saved) return;
        saved = now;
        api('saveScriptAnswers', { deliverableId: d.id, answers: answers }).catch(function (error) {
          saved = '';
          say('Your answers were not saved: ' + error.message, true);
        });
      };
      slides.send = function () {
        var answers = entered();
        ask(window.VDScript.prompt(brief, Object.assign({ tone: window.VDScript.tone(answers.tones, answers.own) }, answers)));
        slides.keep();
      };
    }
    function details() {
      var last = at === slides.length - 1;
      var move = function (by) { slides.keep(); at += by; details(); };
      var next = el('button', { type: 'button', class: 'primary', text: last ? 'Copy and open ChatGPT' : 'Next',
        onclick: function () { if (last) slides.send(); else move(1); } });
      var back = at ? el('button', { type: 'button', text: 'Back', onclick: function () { move(-1); } })
        : el('button', { type: 'button', class: 'quiet', text: 'Make a blank doc instead', onclick: function () {
          this.disabled = true;
          make(null).catch(function (error) { say(error.message, true); });
        } });
      var slide = slides[at].node;
      // Enter goes to the next question.
      slide.onkeydown = function (event) {
        if (event.key === 'Enter' && event.target.tagName === 'INPUT') { event.preventDefault(); next.click(); }
      };
      body.replaceChildren(el('p', { class: 'note', text: 'Question ' + (at + 1) + ' of ' + slides.length }), slide,
        el('div', { class: 'script-go' }, back, next));
      win.save.hidden = win.save.disabled = true;
      var first = slide.querySelector('input, textarea');
      if (first) first.focus();
    }
    function ask(request) {
      var said = el('p', { class: 'note', role: 'status', text: 'Copied. In the ChatGPT window press Ctrl+V, then Enter. Copy its answer and paste it here.' });
      var text = el('textarea', { rows: 6, readonly: true, 'aria-label': 'The request for ChatGPT' });
      text.value = request;
      function copy() {
        var failed = function () {
          var full = text.closest('details');
          if (full) full.open = true;
          said.textContent = 'This browser would not copy it. Open "The request", copy it, and paste it into ChatGPT.';
        };
        if (!navigator.clipboard) return failed();
        navigator.clipboard.writeText(request).catch(failed);
      }
      answer = el('textarea', { rows: 8, placeholder: 'Paste the script here', 'aria-label': 'Paste the script here' });
      var shown = el('div', {});
      answer.oninput = function () {
        script = window.VDScript.parse(brief.company, answer.value);
        win.save.hidden = win.save.disabled = !script;
        shown.replaceChildren.apply(shown, script ? preview(script) : answer.value.trim()
          ? [el('p', { class: 'problem', text: 'I cannot read that as a script. Copy the whole answer from ChatGPT.' })] : []);
      };
      // Copied first: once the other window opens, this one may no longer be allowed to.
      copy();
      beside();
      body.replaceChildren(said, answer, shown, el('details', {}, el('summary', { text: 'The request' }), text),
        el('div', { class: 'script-go' },
          el('button', { type: 'button', text: 'Copy again and reopen ChatGPT', onclick: function () { copy(); beside(); } }),
          el('button', { type: 'button', class: 'quiet', text: 'Change the details', onclick: details })));
    }
    api('scriptBrief', { deliverableId: d.id }).then(function (found) { brief = found; build(); details(); })
      .catch(function (error) { body.replaceChildren(el('p', { class: 'problem', role: 'alert', text: error.message })); });
  }

  return { startScript: startScript, chooseNew: chooseNew, newProject: newProject, addDeliverable: addDeliverable, addAnywhere: addAnywhere, fromClickup: fromClickup, updateClickup: updateClickup, sendNewCut: sendNewCut, sendToClient: sendToClient, fixSpelling: fixSpelling, window: windowFor, connectClickup: connectClickup, editDeliverable: editDeliverable, newFromClickup: newFromClickup, findPhoto: findPhoto, editClient: editClient, close: close };
};
