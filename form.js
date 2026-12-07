// The new project window, also used to add deliverables to a project already on the board.
window.VDForm = function (kit) {
  var el = kit.el, api = kit.api, say = kit.say, data = kit.data, icon = kit.icon;
  var QUICK = [['wide', 'Widescreen video', '16:9'], ['tall', 'Vertical video', '9:16'], ['square', 'Square video', '1:1'], ['photo', 'Photos', '']];
  var KIND_OF = { '16:9': 'wide', '9:16': 'tall', '4:5': 'tall', '1:1': 'square' };

  function close() {
    Array.prototype.forEach.call(document.querySelectorAll('dialog.sheet-window'), function (box) { box.remove(); });
  }

  // Rows of deliverables, with one button per kind to add the next one.
  function deliverableRows() {
    var rows = el('div', {});
    function add(q) {
      var isPhoto = q[0] === 'photo';
      var row = el('div', { class: 'drow' });
      var kind = q[0], mark = el('span', { class: 'kind' }, icon(kind));
      var name = el('input', { value: q[1], required: true, maxlength: 120 });
      var count = el('input', { type: 'number', min: 1, max: 999, step: 1, required: true, value: isPhoto ? 10 : 1 });
      var length = isPhoto ? null : el('input', { list: 'lengths', placeholder: '60 sec', maxlength: 40 });
      var shape = isPhoto ? null : el('select', { onchange: function () { kind = KIND_OF[this.value]; mark.replaceChildren(icon(kind)); } },
        Object.keys(KIND_OF).map(function (s) { return el('option', { value: s, text: s }); }));
      if (shape) shape.value = q[2];
      row.append(mark, el('label', { class: 'n' }, 'Name', name), el('label', {}, 'How many', count));
      if (!isPhoto) row.append(el('label', {}, 'Length', length), el('label', {}, 'Shape', shape));
      row.append(el('button', { type: 'button', class: 'quiet x', 'aria-label': 'Remove this deliverable', text: '×', onclick: function () { row.remove(); } }));
      row.read = function () {
        return { kind: kind, name: name.value.trim(), quantity: Number(count.value), length: length ? length.value.trim() : '', shape: shape ? shape.value : '' };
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

    var client = field('client', 'Client name', { required: true, list: 'clients', autocomplete: 'off', maxlength: 120 });
    var fields = [
      client,
      field('title', 'Project name', { required: true, autocomplete: 'off', maxlength: 160 }),
      el('div', { class: 'who-pick wide-field', role: 'radiogroup', 'aria-label': 'Whose client' },
        el('label', {}, company[0], 'Video Dept.'), el('label', {}, company[1], 'Company 119')),
      cover.node, logo.node,
      field('stage', 'Stage', null, kit.stages.map(function (s) { return [s, s]; })),
      field('shootOn', 'Shoot date', { type: 'date' }),
      field('deadline', 'Deadline', { type: 'date' }),
      field('contactName', 'Contact name', { autocomplete: 'off' }),
      field('emails', 'Contact email', { wide: true, autocomplete: 'off', placeholder: 'Fills the Email Client button' }),
      field('statusNote', 'Where it stands', { area: true, wide: true, placeholder: 'One line shown on the card' }),
      el('details', { class: 'wide-field' }, el('summary', { text: 'More details' }), el('div', { class: 'more' },
        field('lead', 'Account lead', {}),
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
    inputs.client.addEventListener('input', function () {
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

  return { newProject: newProject, addDeliverable: addDeliverable, close: close };
};
