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
  }

  function addDeliverable(p, after) {
    var rows = deliverableRows();
    windowFor('Add to ' + kit.nameOf(p), 'Add to checklist', [rows.node], function () {
      var items = rows.read();
      if (!items.length) return Promise.reject(new Error('Tap a kind of deliverable first.'));
      return api('addDeliverables', { projectId: p.id, items: items }).then(function () { return kit.refresh(); })
        .then(function () { close(); after(); say('Added'); });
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
  function updateClickup(p, d, after) {
    var body = el('div', { class: 'wide-field cu-form' });
    var draft, picker, words;
    function done(message) {
      return kit.refresh().then(function () { close(); after(); say(message); });
    }
    function chosen() { return draft.tasks.filter(function (t) { return t.id === picker.value; })[0]; }
    windowFor('Update ClickUp: ' + d.name, 'Update ClickUp', [body], function () {
      var task = chosen();
      if (!task) return Promise.reject(new Error('Pick the ClickUp task first.'));
      return api('clickupSend', { deliverableId: d.id, taskId: task.id, from: task.status, phase: draft.phase, comment: words.value })
        .then(function () { kit.commentsChanged(task.id); return done('ClickUp updated'); });
    });
    var send = document.querySelector('dialog.sheet-window button[type=submit]');
    send.disabled = true;

    function line(text, kind) { return el('p', { class: kind || 'note', role: 'status', text: text }); }
    var skip = el('button', { type: 'button', class: 'quiet', text: 'No update needed', onclick: function () {
      api('clickupSkip', { deliverableId: d.id }).then(function () { return done('Skipped'); })
        .catch(function (error) { say(error.message, true); });
    } });

    function look() {
      body.replaceChildren(line('Checking ClickUp'));
      api('clickupDraft', { deliverableId: d.id }).then(function (found) {
        draft = found;
        if (!draft.linked) {
          body.replaceChildren(line(kit.nameOf(p) + ' is not linked to ClickUp yet. Link it in the ClickUp box on its project page.'),
            el('a', { class: 'button', href: '#p/' + p.id, text: 'Open the project', onclick: close }), skip);
          return;
        }
        var status = line('');
        var show = function () {
          var task = chosen();
          status.textContent = !task ? 'Status will be "' + draft.to + '".'
            : task.status.toLowerCase() === draft.to.toLowerCase() ? 'Status stays "' + task.status + '".'
            : 'Status changes from "' + task.status + '" to "' + draft.to + '".';
        };
        var pick = taskPicker(p, draft, show);
        picker = pick.picker;
        words = el('textarea', { rows: 5, maxlength: 5000 });
        words.value = draft.comment;
        show();
        body.replaceChildren.apply(body, pick.nodes.concat([status, el('label', {}, 'Comment, posted under your name', words), skip]));
        send.disabled = false;
      }).catch(function (error) {
        body.replaceChildren(line(error.message, 'problem'), el('button', { type: 'button', text: 'Try again', onclick: look }));
      });
    }
    look();
  }

  // Says which ClickUp task it thinks this is, and links them once Jon agrees. ClickUp is not changed.
  function connectClickup(p, d, after) {
    var body = el('div', { class: 'wide-field cu-form' });
    var picker;
    windowFor('Connect to ClickUp: ' + d.name, 'Yes, connect', [body], function () {
      if (!picker.value) return Promise.reject(new Error('Pick the ClickUp task first.'));
      return api('clickupConnect', { deliverableId: d.id, taskId: picker.value })
        .then(function () { return kit.refresh(); })
        .then(function () { close(); after(); say('Connected to ClickUp'); });
    });
    var yes = document.querySelector('dialog.sheet-window button[type=submit]');
    yes.disabled = true;
    function line(text, kind) { return el('p', { class: kind || 'note', role: 'status', text: text }); }

    function look() {
      body.replaceChildren(line('Looking in ClickUp'));
      api('clickupDraft', { deliverableId: d.id }).then(function (found) {
        if (!found.linked) {
          body.replaceChildren(line(kit.nameOf(p) + ' is not linked to ClickUp yet. Link it in the ClickUp box on its project page.'),
            el('a', { class: 'button', href: '#p/' + p.id, text: 'Open the project', onclick: close }));
          return;
        }
        var pick = taskPicker(p, found);
        picker = pick.picker;
        body.replaceChildren.apply(body, [
          line(!found.tasks.length ? 'I found no open tasks in this ClickUp project.'
            : found.taskId ? 'I think it is this one. If not, pick another.' : 'I could not tell which task this is. Pick it below.')
        ].concat(pick.nodes, [
          line('Only tasks from the ClickUp project linked to this client are listed.'),
          el('a', { href: '#p/' + p.id, text: 'Wrong ClickUp project? Change it', onclick: close }),
          line('Connecting only links them. Nothing changes in ClickUp.')
        ]));
        yes.disabled = !found.tasks.length;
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
        var already = found.already ? found.already + ' already on this project.' : '';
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
        var picker = el('select', { 'aria-label': 'ClickUp project' },
          el('option', { value: '', text: 'Pick the ClickUp project' }),
          found.targets.map(function (t) { return el('option', { value: t.key, text: t.name }); }));
        if (found.targets[0] && found.targets[0].match) picker.value = found.targets[0].key;
        body.replaceChildren(line('Which ClickUp project is this?'), picker,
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
            api('savePhoto', { projectId: p.id, image: image }).then(function () { return kit.refresh(); })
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
    var box = el('dialog', { class: 'sheet-window choose', 'aria-label': 'New project', onclose: close },
      el('h2', { text: 'New project' }),
      el('div', { class: 'choices' },
        pick('Quick project', 'Add it to the board now.', newProject),
        pick('Kickoff', 'Fill in the kickoff during the meeting.', startKickoff)),
      el('div', { class: 'foot' }, el('button', { type: 'button', text: 'Cancel', onclick: close })));
    document.body.appendChild(box);
    box.showModal();
  }

  // Just enough to put the project on the board; the kickoff page asks the rest.
  function startKickoff() {
    var client = el('input', { required: true, list: 'clients', autocomplete: 'off', maxlength: 120 });
    var title = el('input', { required: true, autocomplete: 'off', maxlength: 160 });
    var company = ['VD', 'C119'].map(function (value) {
      return el('input', { type: 'radio', name: 'company', value: value, checked: value === 'VD' });
    });
    var lead = kit.leadPicker('');
    var known = data().projects.concat(data().prospects).map(function (p) { return p.client; })
      .filter(function (c, i, all) { return c && all.indexOf(c) === i; }).sort();
    windowFor('Kickoff', 'Start kickoff', [
      el('label', {}, 'Client name', client),
      el('label', {}, 'Project name', title),
      el('div', { class: 'who-pick wide-field', role: 'radiogroup', 'aria-label': 'Whose client' },
        el('label', {}, company[0], 'Video Dept.'), el('label', {}, company[1], 'Company 119')),
      lead.node,
      el('datalist', { id: 'clients' }, known.map(function (c) { return el('option', { value: c }); }))
    ], function () {
      var out = { kind: 'project', client: client.value.trim(), title: title.value.trim(), company: company[0].checked ? 'VD' : 'C119',
        lead: lead.value, stage: 'Kickoff', kickoffOn: data().today };
      if (!out.client || !out.title) return Promise.reject(new Error('Add a client name and a project name.'));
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
    var cover = drop('Project photo', 'Tap, drag or paste', 'photo', kit.shrinkPhoto);
    var logo = drop('Client logo', 'Reused for this client', 'client', kit.shrinkLogo);
    var rows = deliverableRows();

    var lead = inputs.lead = kit.leadPicker('');
    var client = field('client', 'Client name', { required: true, list: 'clients', autocomplete: 'off', maxlength: 120 });
    var fields = [
      client,
      field('title', 'Project name', { required: true, autocomplete: 'off', maxlength: 160 }),
      el('div', { class: 'who-pick wide-field', role: 'radiogroup', 'aria-label': 'Whose client' },
        el('label', {}, company[0], 'Video Dept.'), el('label', {}, company[1], 'Company 119')),
      lead.node,
      cover.node, logo.node,
      field('website', 'Client website', { wide: true, autocomplete: 'off', placeholder: 'Lets you pick a photo from their site' }),
      field('stage', 'Stage', null, kit.stages.map(function (s) { return [s, s]; })),
      field('shootOn', 'Shoot date', { type: 'date' }),
      field('deadline', 'Deadline', { type: 'date' }),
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

    windowFor('New project', 'Add project', fields, function () {
      var out = { kind: 'project', deliverables: rows.read() };
      Object.keys(inputs).forEach(function (key) { out[key] = inputs[key].value.trim(); });
      out.company = company[0].checked ? 'VD' : 'C119';
      if (!out.client || !out.title) return Promise.reject(new Error('Add a client name and a project name.'));
      return api('saveProject', out).then(function (made) {
        // The project is saved. A picture that fails is reported, never saved as a second project.
        var failed = '';
        var photo = cover.image ? api('savePhoto', { projectId: made.id, image: cover.image }) : Promise.resolve();
        return photo.catch(function (error) { failed = error.message; })
          .then(function () { return logo.image ? api('saveLogo', { client: out.client, image: logo.image }) : null; })
          .catch(function (error) { failed = error.message; })
          .then(function () { close(); return kit.refresh(); })
          .then(function () {
            kit.show(made.id);
            say(failed ? 'Project added, but a picture did not save. ' + failed : 'Added', !!failed);
          });
      });
    }, function (event) {
      var file = event.clipboardData.files[0];
      if (!file) return;
      event.preventDefault();
      (cover.image ? logo : cover).use(file);
    });
  }

  return { chooseNew: chooseNew, newProject: newProject, addDeliverable: addDeliverable, fromClickup: fromClickup, updateClickup: updateClickup, connectClickup: connectClickup, newFromClickup: newFromClickup, findPhoto: findPhoto, close: close };
};
