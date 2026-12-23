// The home screen and the things it starts. All text is put on screen with textContent.
window.VDHome = function (kit, wall, sheets) {
  var el = kit.el, api = kit.api, say = kit.say, data = kit.data, icon = kit.icon;
  var HOURS = [[2, '2 hours'], [4, 'Half day'], [8, 'Full day']];

  function failed(error) { say(error.message, true); }

  function bookingPage(query) {
    var url = new URL('book.html', location.href);
    url.search = query + (kit.mock ? '&mock=1' : '');
    return url.href;
  }

  // Opens a filled-in email for Jon to read and send. Nothing is sent from here.
  function compose(p, subject, lines) {
    var from = p && p.company === 'C119' ? 'jon@company119.com' : 'jon@videodept.com';
    var to = p ? String(p.emails || '') : '';
    var first = p && p.contactName ? String(p.contactName).split(' ')[0] : 'there';
    return 'https://mail.google.com/mail/?authuser=' + encodeURIComponent(from) + '&view=cm&fs=1&to=' + encodeURIComponent(to) +
      '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(['Hey ' + first + ','].concat(lines, '- Jon').join('\n\n'));
  }

  function openProjects() {
    return data().projects.filter(function (p) { return p.stage !== 'Delivered'; })
      .sort(function (a, b) { return kit.nameOf(a).localeCompare(kit.nameOf(b)); });
  }

  function projectPicker(blank, from) {
    var list = from || openProjects();
    var pick = el('select', {}, blank ? el('option', { value: '', text: blank }) : null, list.map(function (p) {
      var name = kit.nameOf(p);
      return el('option', { value: p.id, text: p.client && name.indexOf(p.client) < 0 ? p.client + ': ' + name : name });
    }));
    pick.chosen = function () { return list.filter(function (p) { return p.id === pick.value; })[0]; };
    return pick;
  }

  function win(title, children, buttons) {
    sheets.close();
    var box = el('dialog', { class: 'sheet-window', 'aria-label': title, onclose: sheets.close },
      el('h2', { text: title }),
      el('div', { class: 'sheet-form' }, children,
        el('div', { class: 'foot wide-field' }, el('button', { type: 'button', text: 'Close', onclick: sheets.close }), buttons || null)));
    document.body.appendChild(box);
    box.showModal();
  }

  // The link, with a button to copy it and one to put it in an email.
  function linkBox(url, mail) {
    var shown = el('input', { value: url, readonly: 'readonly', 'aria-label': 'Booking link', onclick: function () { this.select(); } });
    return el('div', { class: 'linkbox wide-field' }, shown,
      el('div', { class: 'link-actions' },
        el('button', { type: 'button', class: 'primary', text: 'Copy link', onclick: function () {
          var by = function () { shown.select(); say('Press Ctrl+C to copy'); };
          if (!navigator.clipboard) return by();
          navigator.clipboard.writeText(url).then(function () { say('Link copied'); }, by);
        } }),
        el('a', { class: 'button', href: mail, target: '_blank', rel: 'noopener noreferrer', text: 'Email it' })));
  }

  function shootWindow(chosen) {
    if (!openProjects().length) return win('Schedule a shoot', el('p', { class: 'wide-field', text: 'Add a client first.' }));
    var pick = projectPicker(), hours = 4, out = el('div', { class: 'wide-field' });
    if (chosen) pick.value = chosen.id;
    var lengths = el('div', { class: 'lengths wide-field', role: 'group', 'aria-label': 'Shoot length' }, HOURS.map(function (h) {
      return el('button', { type: 'button', 'aria-pressed': String(h[0] === hours), text: h[1], onclick: function () {
        hours = h[0];
        Array.prototype.forEach.call(lengths.children, function (b) { b.setAttribute('aria-pressed', String(b === this)); }, this);
        out.replaceChildren();
      } });
    }));
    pick.addEventListener('change', function () { out.replaceChildren(); });
    var make = el('button', { type: 'button', class: 'primary', text: 'Make link', onclick: function () {
      var p = pick.chosen();
      make.disabled = true;
      api('shootLink', { projectId: p.id, hours: hours }).then(function (result) {
        var url = bookingPage('shoot=' + result.token);
        out.replaceChildren(linkBox(url, compose(p, 'Pick your shoot day',
          ['Pick the day and time that works for your shoot here:', url, 'It goes straight on both our calendars.'])));
        // Making a link can add a shoot card to the project.
        kit.refresh().then(kit.redraw);
      }).catch(failed).then(function () { make.disabled = false; });
    } });
    win('Schedule a shoot', [
      el('label', { class: 'wide-field' }, 'Client', pick), lengths,
      el('p', { class: 'note wide-field', text: 'They pick a weekday at least a week out, when both your calendars are free. The link books one shoot.' }),
      out
    ], make);
  }

  // For someone who has not signed yet. The link only books an intro call.
  function introWindow(chosen) {
    var url = bookingPage('type=intro'), pick = projectPicker('Someone new', data().prospects), out = el('div', { class: 'wide-field' });
    if (chosen) pick.value = chosen.id;
    var draw = function () {
      out.replaceChildren(linkBox(url, compose(pick.chosen(), 'Let us talk about your project',
        ['Pick a time to tell us about your project here:', url, 'It is 20 minutes.'])));
    };
    pick.addEventListener('change', draw);
    draw();
    win('New client call', [el('label', { class: 'wide-field' }, 'Who is the email for?', pick), out]);
  }

  function kickoffWindow(chosen) {
    var url = bookingPage('type=kickoff'), pick = projectPicker('Nobody yet'), out = el('div', { class: 'wide-field' });
    if (chosen) pick.value = chosen.id;
    var draw = function () {
      out.replaceChildren(linkBox(url, compose(pick.chosen(), 'Schedule our kickoff meeting',
        ['Pick a time for our kickoff here:', url, 'It is 45 minutes.'])));
    };
    pick.addEventListener('change', draw);
    draw();
    win('Schedule a kickoff', [el('label', { class: 'wide-field' }, 'Who is the email for?', pick), out]);
  }

  var SCRIPT_KINDS = ['wide', 'tall', 'square'];

  // Videos in priority order, so the next one that needs a script is on top.
  function scriptWindow() {
    var videos = wall.priorityList(data().projects, data().priority)
      .filter(function (x) { return x.d && SCRIPT_KINDS.indexOf(x.d.kind) >= 0; });
    var open = function (url) {
      return el('a', { class: 'button', href: /^https:\/\//.test(url) ? url : '#', target: '_blank', rel: 'noopener noreferrer', text: 'Open script' });
    };
    var row = function (x) {
      var slot = el('span', {});
      if (x.d.scriptUrl) slot.appendChild(open(x.d.scriptUrl));
      else {
        slot.appendChild(el('button', { type: 'button', class: 'primary', text: 'Start script', onclick: function () {
          kit.startScript(x.p, x.d, function (url) {
            x.d.scriptUrl = url;
            slot.replaceChildren(open(url));
          });
        } }));
      }
      return el('li', {}, el('span', {}, el('b', { text: wall.label(x.d) }), el('span', { text: x.p.client })), slot);
    };
    var waiting = videos.filter(function (x) { return !x.d.scriptUrl; });
    var done = videos.filter(function (x) { return x.d.scriptUrl; });
    win('Start a script', videos.length
      ? el('ul', { class: 'script-list wide-field' }, waiting.concat(done).map(row))
      : el('p', { class: 'wide-field', text: 'No videos on the list yet. Add a video to a client first.' }));
  }

  function openList() {
    kit.showPriority();
    location.hash = '#priority';
  }

  function tile(name, words, drawing, go, big) {
    return el('button', { type: 'button', class: big ? 'tile big' : 'tile', onclick: go },
      icon(drawing), el('span', {}, el('b', { text: name }), el('span', { text: words })));
  }

  // The count comes from the calendar, so it arrives a moment after the page.
  function meetingsTile() {
    var button = tile('Meetings', 'Connect calls to clients', 'schedule', kit.meetings.open);
    kit.meetings.pending().then(function (n) {
      if (n) button.querySelector('span span').textContent = n + ' to connect';
    }).catch(function () {});
    return button;
  }

  // Calendly shoots that could not be matched to a client. Jon points each at a project.
  function shootAsks() {
    var asks = data().shootAsks || [];
    if (!asks.length) return null;
    var row = function (ask) {
      var pick = projectPicker('Pick the client');
      var send = function (projectId, done) {
        kit.change('assignShoot', { eventId: ask.eventId, projectId: projectId }, done, kit.redraw);
      };
      return el('li', {},
        el('div', {}, el('b', { text: ask.guest + ', ' + kit.shortDate(ask.date) + ' at ' + ask.time }),
          el('span', { text: ask.email }), ask.note ? el('span', { text: 'They wrote: ' + ask.note }) : null),
        el('div', { class: 'actions' }, pick,
          el('button', { type: 'button', class: 'primary', text: 'Add shoot', onclick: function () {
            if (!pick.value) return say('Pick the client first', true);
            send(pick.value, 'Shoot added');
          } }),
          el('button', { type: 'button', class: 'quiet', text: 'Not a shoot', onclick: function () { send('', 'Left off'); } })));
    };
    return el('section', { class: 'shoot-asks' }, el('h2', { text: 'Who booked this shoot?' }), el('ul', {}, asks.map(row)));
  }

  function show(app) {
    var running = data().projects.filter(function (p) { return p.stage !== 'Delivered' && p.stage !== 'Hold'; });
    var list = wall.priorityList(running, data().priority);
    var count = list.filter(function (x) { return x.d && x.d.kind !== 'shoot'; }).length;
    app.replaceChildren(wall.hero(running, null, 'Video Dept.'), el('main', { class: 'wall home' },
      data().schedulerTrouble ? el('p', { class: 'trouble', role: 'alert', text: data().schedulerTrouble }) : null,
      shootAsks(),
      el('div', { class: 'tiles' },
        tile('Priority', count ? count + ' to deliver, in priority order' : 'Your priority list', 'rows', openList, true),
        tile('Clients', 'Search every client', 'client', function () { location.hash = '#clients'; }),
        tile('Deliverables', 'Every deliverable, by priority', 'deliverable', function () { location.hash = '#priority'; }),
        tile('Projects', 'Groups of deliverables', 'project', function () { location.hash = '#projects'; }),
        tile('New client call', 'Link for someone new, 20 minutes', 'client', function () { introWindow(); }),
        tile('Schedule a kickoff', 'Link for signed clients, 45 minutes', 'kickoff', function () { kickoffWindow(); }),
        tile('Schedule a shoot', 'The client picks the time', 'camera', function () { shootWindow(); }),
        tile('Cost a deliverable', 'Build it, then export the sheet', 'cost', function () { location.hash = '#cost'; }),
        tile('Start a script', 'Pick a video', 'script', scriptWindow),
        tile('Workload Calendar', 'When your list will get done', 'schedule', function () { location.hash = '#workload'; }),
        tile('Deliverable types', 'What gets asked for most', 'deliverable', function () { location.hash = '#types'; }),
        meetingsTile()),
      list.length ? el('section', { class: 'next-up' }, el('h2', { text: 'Top of your list' }),
        el('ol', { class: 'rows' }, list.slice(0, 3).map(function (x, i) {
          return el('li', {}, el('a', { href: '#p/' + x.p.id }, el('i', { text: String(i + 1) }),
            el('strong', { text: x.d ? wall.label(x.d) : kit.nameOf(x.p) }), el('span', { text: x.p.client })));
        }))) : null));
    wall.fetchPhotos();
  }

  return { show: show, shootWindow: shootWindow, kickoffWindow: kickoffWindow, introWindow: introWindow };
};
