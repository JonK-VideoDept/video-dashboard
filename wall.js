// The poster wall: banner, one card per project, deliverables and project photos.
// app.js passes in its helpers. All text is put on screen with textContent, never as HTML.
window.VDWall = function (kit) {
  var el = kit.el, say = kit.say, api = kit.api, data = kit.data;
  var STAGE_NAMES = ['Kickoff', 'Script Writing', 'Scheduling Shoot', 'Shoot Booked', 'File Org', 'Edit', 'External Review', 'Meta Campaign'];
  var STOCK = 'https://videodept.com/wp-content/uploads/2025/08/VideoDept-BTS-1.jpg';
  var ICONS = {
    client: 'M4 21V5l8-2v18M12 8h8v13H4M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2',
    camera: 'M3 7h12v10H3zM15 11l6-4v10l-6-4',
    mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
    wait: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9',
    due: 'M5 21V4h12l-2 4 2 4H5',
    wide: 'M2 6h20v12H2zM10 9.5l5 2.5-5 2.5z',
    tall: 'M7 2h10v20H7zM10.5 9.5l4 2.5-4 2.5z',
    square: 'M4 4h16v16H4zM10 9l5 3-5 3z',
    photo: 'M3 7h4l2-3h6l2 3h4v13H3zM12 9a4 4 0 1 0 0 8a4 4 0 1 0 0-8'
  };

  function icon(name) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'i');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', ICONS[name] || ICONS.wide);
    svg.appendChild(path);
    return svg;
  }

  // ---------- Photos: drawn after the cards, kept on this device until they change ----------

  var held = {}, asked = {};

  function stored(id) {
    if (kit.mock) return held[id];
    if (held[id]) return held[id];
    try { return (held[id] = JSON.parse(localStorage.getItem('vd.photo.' + id)) || undefined); } catch (e) { return undefined; }
  }

  function keep(id, photo) {
    held[id] = photo;
    // A full device store only means the photo is fetched again next time.
    if (!kit.mock) try { localStorage.setItem('vd.photo.' + id, JSON.stringify(photo)); } catch (e) { /* full */ }
  }

  function current(id) {
    var photo = stored(id);
    return photo && photo.version === data().photos[id] ? photo.image : '';
  }

  // Only data:image addresses from the script are ever used as a background.
  function paint(node, image) {
    if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/]+=*$/.test(image)) node.style.setProperty('--photo', 'url("' + image + '")');
  }

  function showPhoto(node, id) {
    node.setAttribute('data-photo', id);
    paint(node, current(id));
  }

  function fetchPhotos() {
    var versions = data().photos || {};
    var need = Object.keys(versions).filter(function (id) { return !current(id) && asked[id] !== versions[id]; });
    if (!need.length) return;
    need.forEach(function (id) { asked[id] = versions[id]; });
    api('getPhotos', { ids: need }).then(function (found) {
      Object.keys(found).forEach(function (id) {
        keep(id, found[id]);
        Array.prototype.forEach.call(document.querySelectorAll('[data-photo="' + CSS.escape(id) + '"]'), function (node) { paint(node, found[id].image); });
      });
    }).catch(function () { need.forEach(function (id) { delete asked[id]; }); });
  }

  function photoButton(p, after) {
    var has = !!data().photos[p.id];
    var picker = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: function () {
      var file = this.files[0];
      if (!file) return;
      kit.shrinkPhoto(file, function (image) {
        say('Saving photo');
        api('savePhoto', { projectId: p.id, image: image }).then(function () { return kit.refresh(); })
          .then(function () { say('Photo saved'); after(); })
          .catch(function (error) { say(error.message, true); });
      });
    } });
    return el('span', { class: 'swap' },
      el('button', { type: 'button', 'aria-label': (has ? 'Change' : 'Add') + ' photo for ' + kit.nameOf(p), onclick: function () { picker.click(); } },
        icon('photo'), has ? 'Photo' : 'Add photo'),
      picker);
  }

  // ---------- Deliverables ----------

  function label(d) {
    if (d.kind === 'photo') return d.quantity + ' ' + d.name.toLowerCase();
    return [d.name + (d.quantity > 1 ? ' (x' + d.quantity + ')' : ''), d.length, d.shape].filter(Boolean).join(', ');
  }

  // A tick saves on its own, so the page does not reload under Jon's finger.
  function deliverables(p, removable) {
    var box = el('div', { class: 'deliver' });
    function draw() {
      var list = data().deliverables.filter(function (d) { return d.projectId === p.id; });
      var done = list.filter(function (d) { return d.done; }).length;
      var head = el('div', { class: 'dhead' },
        el('span', { text: 'Deliverables' + (list.length ? ' ' + done + ' of ' + list.length : '') }),
        el('button', { type: 'button', text: 'Add deliverable', onclick: function () { kit.addDeliverable(p, draw); } }));
      var rows = list.map(function (d) {
        var tick = el('input', { type: 'checkbox', checked: d.done, onchange: function () {
          var now = this.checked;
          d.done = now;
          draw();
          api('setDeliverable', { id: d.id, done: now }).catch(function (error) { d.done = !now; draw(); say(error.message, true); });
        } });
        return el('li', {}, el('label', {}, tick, icon(d.kind), el('span', { text: label(d) })),
          removable ? el('button', { type: 'button', class: 'quiet', 'aria-label': 'Remove ' + label(d), text: 'Remove', onclick: function () {
            if (!window.confirm('Remove "' + label(d) + '"?')) return;
            api('removeDeliverable', { id: d.id }).then(function () { return kit.refresh(); }).then(draw)
              .catch(function (error) { say(error.message, true); });
          } }) : null);
      });
      box.replaceChildren(head, rows.length ? el('ul', {}, rows) : el('p', { class: 'empty', text: 'No deliverables yet.' }));
    }
    draw();
    return box;
  }

  // ---------- One card ----------

  function badge(company) {
    if (company === 'VD') return el('span', { class: 'co vd' }, el('span', { class: 'dot' }), 'Video Dept.');
    if (company === 'C119') return el('span', { class: 'co c119' }, el('b', { text: '119' }), 'Company 119');
    return el('span', { class: 'co none', text: 'No company set' });
  }

  function mark(p) {
    var image = data().logos && data().logos[String(p.client).trim().toLowerCase()];
    var initials = String(p.client).split(/\s+/).filter(function (w) { return /^[A-Za-z0-9]/.test(w); })
      .slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
    return el('button', { type: 'button', class: 'mark', 'aria-label': (image ? 'Change' : 'Add') + ' logo for ' + p.client,
      onclick: function () { kit.logoWindow(p, image); } },
      image ? el('img', { src: image, alt: '' }) : el('b', { text: initials }));
  }

  function chip(name, text, kind) { return el('span', { class: 'chip ' + (kind || '') }, icon(name), text); }

  function chips(p, editShoot) {
    var today = data().today, shootDays = p.shootOn ? kit.dayCount(today, p.shootOn) : null;
    var age = p.lastContact ? Math.max(0, kit.dayCount(p.lastContact, today)) : null;
    var waited = p.waitingSince ? kit.dayCount(p.waitingSince, today) : 0;
    return el('div', { class: 'chips' },
      el('button', { type: 'button', class: 'chip' + (shootDays !== null && shootDays >= 0 && shootDays <= 7 ? ' hot' : ''), onclick: editShoot,
        'aria-label': 'Shoot date: ' + (p.shootOn || 'not set') + '. Change it' },
        icon('camera'), p.shootOn ? (shootDays < 0 ? 'Shot ' : 'Shoot ') + kit.shortDate(p.shootOn) : 'Set shoot date'),
      chip('mail', kit.contactAge(p), age > 30 ? 'hot' : age > 20 ? 'warm' : ''),
      p.deadline ? chip('due', 'Due ' + kit.shortDate(p.deadline), p.deadline < today ? 'hot' : '') : null,
      p.waiting ? chip('wait', 'Waiting on client' + (waited > 0 ? ' ' + waited + (waited === 1 ? ' day' : ' days') : ''), 'warm') : null,
      p.lead ? chip('client', p.lead) : null);
  }

  function stripes(p) {
    var at = STAGE_NAMES.indexOf(p.stage);
    return el('div', {},
      el('div', { class: 'stripes', role: 'img', 'aria-label': 'Stage: ' + (p.stage || 'not set') },
        STAGE_NAMES.map(function (_, i) { return el('i', { class: i <= at ? 'on p' + (i < 3 ? 0 : i === 3 ? 1 : i < 7 ? 2 : 3) : '' }); })),
      el('div', { class: 'stage' }, el('b', { text: p.stage === 'Hold' ? 'On hold' : p.stage || 'No stage set' }),
        el('span', { text: p.statusNote })));
  }

  function card(p) {
    var body = el('div', { class: 'info' });
    function editShoot() {
      if (body.querySelector('.editor')) return;
      var input = el('input', { type: 'date', value: p.shootOn, 'aria-label': 'Shoot date' });
      var box = el('div', { class: 'editor' }, el('span', { text: 'Shoot date' }), input,
        el('button', { type: 'button', class: 'primary', text: 'Save date', onclick: function () {
          kit.change('saveProject', { id: p.id, shootOn: input.value }, 'Shoot date saved');
        } }),
        el('button', { type: 'button', class: 'quiet', text: 'Cancel', onclick: function () { box.remove(); } }));
      body.insertBefore(box, body.querySelector('.deliver'));
      input.focus();
    }
    var email = data().emails[p.id];
    var name = kit.nameOf(p);
    [
      el('div', {},
        p.client && p.client !== name ? el('p', { class: 'client' }, icon('client'), p.client) : null,
        el('h3', {}, el('a', { href: '#p/' + p.id, text: name }))),
      stripes(p),
      chips(p, editShoot),
      kit.foundBox(p),
      deliverables(p),
      el('div', { class: 'actions' },
        el('button', { type: 'button', text: 'Check for updates', onclick: function () { kit.check(p); } }),
        el('a', { class: 'button', href: '#p/' + p.id, text: 'Open project' }),
        email && email.url ? kit.emailLink(email) : el('a', { class: 'button primary', href: '#p/' + p.id, text: 'Pick account' }))
    ].forEach(function (node) { if (node) body.appendChild(node); });

    var still = el('div', { class: 'still' });
    showPhoto(still, p.id);
    still.append(badge(p.company), photoButton(p, kit.redraw), mark(p));
    return el('article', { class: 'card', id: 'card-' + p.id }, still, body);
  }

  // ---------- Banner ----------

  function hero(list, actions) {
    var today = data().today;
    var next = list.filter(function (p) { return p.shootOn >= today; }).sort(function (a, b) { return a.shootOn < b.shootOn ? -1 : 1; })[0];
    var long = function (date, options) { return new Date(date + 'T12:00:00').toLocaleDateString('en-US', options); };
    var words;
    if (next) {
      var days = kit.dayCount(today, next.shootOn);
      words = [
        el('p', { class: 'when', text: 'Up next. Shoot ' + (days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days') + ', ' + long(next.shootOn, { weekday: 'short', month: 'short', day: 'numeric' }) }),
        el('h1', {}, el('a', { href: '#p/' + next.id, text: kit.nameOf(next) })),
        next.client !== kit.nameOf(next) ? el('p', { class: 'who', text: next.client }) : null
      ];
    } else {
      words = [el('p', { class: 'when', text: long(today, { weekday: 'long', month: 'long', day: 'numeric' }) }), el('h1', { text: 'Projects' })];
    }
    var box = el('div', { class: 'hero' }, el('div', {}, words), el('div', { class: 'band-actions' }, actions));
    paint(box, '');
    box.style.setProperty('--stock', 'url("' + STOCK + '")');
    if (next) showPhoto(box, next.id);
    return box;
  }

  function iconKey() {
    return el('div', { class: 'key' }, [['wide', 'Widescreen'], ['tall', 'Vertical'], ['square', 'Square'], ['photo', 'Photos'],
      ['camera', 'Shoot'], ['mail', 'Last contact'], ['wait', 'Waiting on client'], ['due', 'Deadline']].map(function (k) {
      return el('span', {}, icon(k[0]), k[1]);
    }));
  }

  return { card: card, hero: hero, iconKey: iconKey, icon: icon, label: label, deliverables: deliverables,
    photoButton: photoButton, showPhoto: showPhoto, fetchPhotos: fetchPhotos };
};
