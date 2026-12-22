// The Clients page. A client is every job that carries the same client name; the jobs are still
// stored one by one, so booking links and history keep working. All text goes on screen with textContent.

// The list on the left, worked out from the data.
window.VDClientList = function (data) {
  var found = {}, order = [];
  data.projects.concat(data.prospects, data.archived).forEach(function (job) {
    var name = String(job.client || job.title || '').trim(), key = name.toLowerCase();
    if (!found[key]) { found[key] = { key: key, name: name, jobs: [] }; order.push(key); }
    found[key].jobs.push(job);
  });
  var day = function (date) { return new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }); };
  // Work they were added to: a whole project, or some of its deliverables. It stays billed to its main client.
  var has = function (row, key) { return String(row.alsoClients || '').split('\n').some(function (n) { return n.trim().toLowerCase() === key; }); };
  var every = data.projects.concat(data.prospects);
  return order.map(function (key) {
    var client = found[key];
    client.shared = [];
    every.forEach(function (job) {
      if (has(job, key)) { client.shared.push({ id: job.id, job: job, only: null }); return; }
      var only = data.deliverables.filter(function (d) { return d.projectId === job.id && has(d, key); }).map(function (d) { return d.id; });
      if (only.length) client.shared.push({ id: job.id, job: job, only: only });
    });
    var here = client.jobs.filter(function (j) { return !j.archivedOn; });
    var running = here.filter(function (j) { return j.kind !== 'prospect' && j.stage !== 'Delivered'; });
    var maybe = here.filter(function (j) { return j.kind === 'prospect'; });
    client.state = running.length ? 'active' : maybe.length ? 'prospect' : 'past';
    if (client.shared.some(function (s) { return s.job.stage !== 'Delivered' && s.job.kind !== 'prospect'; })) client.state = 'active';
    client.alert = false;
    // The job to show first: one being worked on, else a possible one, else the newest.
    var first = running[0] || maybe[0] || here[0] || client.jobs[0];
    client.jobs = [first].concat(client.jobs.filter(function (j) { return j !== first; }));
    if (client.state === 'prospect') client.line = 'Prospect';
    else if (client.state === 'past') client.line = here.length ? 'Delivered' : 'Archived';
    else if (!running.length) client.line = 'Shared work with ' + client.shared[0].job.client;
    else {
      var waiting = running.filter(function (j) { return j.waiting; })[0];
      var ids = running.map(function (j) { return j.id; });
      var open = data.deliverables.filter(function (d) { return ids.indexOf(d.projectId) >= 0 && d.kind !== 'shoot' && d.at !== 'Delivered'; });
      var due = open.map(function (d) { return d.dueOn; }).filter(Boolean).sort()[0];
      if (waiting) {
        var days = waiting.waitingSince ? Math.round((Date.parse(data.today) - Date.parse(waiting.waitingSince)) / 864e5) : 0;
        client.line = 'Waiting on them' + (days > 0 ? ' ' + days + (days === 1 ? ' day' : ' days') : '');
        client.alert = true;
      } else {
        client.line = open.length ? open.length + (open.length === 1 ? ' deliverable' : ' deliverables') : 'No deliverables yet';
        if (due) client.line += ', next due ' + day(due);
        client.alert = !!(due && due < data.today);
      }
    }
    return client;
  }).sort(function (a, b) {
    var rank = { active: 0, prospect: 1, past: 2 };
    return rank[a.state] - rank[b.state] || a.name.localeCompare(b.name);
  });
};

window.VDClients = function (kit, wall) {
  var el = kit.el, data = kit.data;
  var FILTERS = [['', 'All'], ['active', 'Active'], ['prospect', 'Prospects'], ['past', 'Past']];
  var filter = 'active'; // the list opens on active clients; All is one click away

  function all() { return window.VDClientList(data()); }

  function hashOf(job) {
    return '#c/' + encodeURIComponent(String(job.client || job.title || '').trim().toLowerCase());
  }

  var query = '';
  var scopeOf = ''; // '1x' shows only clients that are not recurring
  function recurringNames() {
    var r = data().recurring; var names = {};
    (r ? r.clients : []).forEach(function (x) { names[String(x.client || '').trim().toLowerCase()] = true; });
    return names;
  }

  // The Clients page opens on a searchable list. Opening a client shows only that client, with a way back to the list.
  function card(client) {
    return el('a', { class: 'client-card ' + client.state + (client.alert ? ' alert' : ''), href: '#c/' + encodeURIComponent(client.key), 'data-name': client.name.toLowerCase() },
      el('strong', { text: client.name }), el('span', { class: 'line', text: client.line }));
  }

  function listPage(list) {
    var grid = el('div', { class: 'client-grid' });
    var skip = recurringNames();
    var count = el('p', { class: 'client-count', role: 'status' });
    function paint() {
      var q = query.trim().toLowerCase();
      var shown = list.filter(function (c) { return (!filter || c.state === filter) && (!q || c.name.toLowerCase().indexOf(q) >= 0) && !(scopeOf === '1x' && skip[c.key]); });
      grid.replaceChildren.apply(grid, shown.map(card));
      if (!shown.length) grid.append(el('p', { class: 'empty', text: q ? 'No client matches "' + query.trim() + '".' : 'Nobody here.' }));
      count.textContent = shown.length + (shown.length === 1 ? ' client' : ' clients');
    }
    var search = el('input', { type: 'search', class: 'client-search', placeholder: 'Search clients', 'aria-label': 'Search clients', value: query, autocomplete: 'off',
      oninput: function () { query = search.value; paint(); },
      onkeydown: function (event) {
        if (event.key === 'Enter') { var first = grid.querySelector('a.client-card'); if (first) location.hash = first.getAttribute('href'); }
        if (event.key === 'Escape') { search.value = ''; query = ''; paint(); }
      } });
    var filters = el('div', { class: 'filters' }, FILTERS.map(function (f) {
      return el('button', { type: 'button', 'aria-pressed': String(filter === f[0]), text: f[1], onclick: function () { filter = f[0]; kit.redraw(); } });
    }));
    paint();
    setTimeout(function () { if (search.isConnected && !('ontouchstart' in window)) search.focus(); }, 0);
    return el('div', { class: 'client-list' },
      kit.panda ? kit.panda.banner() : null,
      kit.panda ? kit.panda.strip() : null,
      el('div', { class: 'client-tools' }, search, filters, count),
      grid,
      el('div', { class: 'under' },
        el('a', { class: 'button primary', href: '#new', text: 'New client' }),
        el('a', { class: 'button', href: '#new/prospect', text: 'New prospect' }),
        kit.panda ? el('button', { type: 'button', text: 'Check PandaDoc', onclick: function () { kit.panda.check(); } }) : null,
        el('button', { type: 'button', text: 'Check ClickUp for new videos', onclick: kit.newFromClickup })));
  }

  // Every project: the groups that deliverables are connected to from the dropdown on each deliverable.
  var projectQuery = '';
  function projectsPage() {
    var d = data();
    var list = (d.projects || []).map(function (p) {
      var mine = (d.deliverables || []).filter(function (x) { return x.projectId === p.id; });
      var open = mine.filter(function (x) { return x.at !== 'Delivered'; }).length;
      return { p: p, name: kit.nameOf(p), line: p.client + (mine.length ? ' · ' + (open ? open + ' open of ' : '') + mine.length + (mine.length === 1 ? ' deliverable' : ' deliverables') : ' · no deliverables') + (p.archivedOn ? ' · archived' : '') };
    }).sort(function (a, b) { return (a.p.archivedOn ? 1 : 0) - (b.p.archivedOn ? 1 : 0) || a.name.localeCompare(b.name); });
    var grid = el('div', { class: 'client-grid' }), count = el('p', { class: 'client-count', role: 'status' });
    function paint() {
      var q = projectQuery.trim().toLowerCase();
      var shown = list.filter(function (x) { return !q || x.name.toLowerCase().indexOf(q) >= 0 || String(x.p.client).toLowerCase().indexOf(q) >= 0; });
      grid.replaceChildren.apply(grid, shown.map(function (x) {
        return el('a', { class: 'client-card ' + (x.p.archivedOn ? 'past' : 'active'), href: '#p/' + x.p.id }, el('strong', { text: x.name }), el('span', { class: 'line', text: x.line }));
      }));
      if (!shown.length) grid.append(el('p', { class: 'empty', text: q ? 'No project matches "' + projectQuery.trim() + '".' : 'No projects yet.' }));
      count.textContent = shown.length + (shown.length === 1 ? ' project' : ' projects');
    }
    var search = el('input', { type: 'search', class: 'client-search', placeholder: 'Search projects', 'aria-label': 'Search projects', value: projectQuery, autocomplete: 'off',
      oninput: function () { projectQuery = search.value; paint(); },
      onkeydown: function (event) {
        if (event.key === 'Enter') { var first = grid.querySelector('a.client-card'); if (first) location.hash = first.getAttribute('href'); }
        if (event.key === 'Escape') { search.value = ''; projectQuery = ''; paint(); }
      } });
    paint();
    setTimeout(function () { if (search.isConnected && !('ontouchstart' in window)) search.focus(); }, 0);
    kit.page('Projects', 'Deliverables are connected to a project from the dropdown on each deliverable', el('div', { class: 'client-list' }, el('div', { class: 'client-tools' }, search, count), grid));
  }

  // Who needs to move next, and the last few times there was contact.
  function contactBox(client, job) {
    var found = wall.clientContact(job);
    if (!found) return null;
    // A date typed on any of their jobs counts.
    var typed = client.jobs.filter(wall.showsContact).map(function (j) { return j.lastContact || ''; }).sort().pop();
    var tag = wall.contactTag(Object.assign({}, job, { lastContact: typed }));
    var line = function (e) {
      var what = e.kind === 'met' ? 'Meeting, ' + e.who
        : e.kind === 'in' ? e.who + ' emailed ' + e.box : (e.who === 'You' ? 'You' : e.who) + ' emailed them from ' + e.box;
      return el('li', { text: kit.shortDate(wall.dayOf(e.at)) + ': ' + what });
    };
    var domains = found.domains || [];
    return el('div', { class: 'contact-box' },
      el('div', { class: 'now' }, wall.contactChip(Object.assign({}, job, { lastContact: typed })),
        tag.owe ? el('button', { type: 'button', class: 'quiet', text: 'No reply needed', onclick: function () {
          kit.change('noReply', { client: job.client }, 'Cleared');
        } }) : null),
      found.recent.length ? el('ul', {}, found.recent.slice(0, 4).map(line)) : null,
      domains.length ? el('p', { class: 'matching', text: 'Also matching: anyone at ' + domains.join(', ') }) : null);
  }

  // The client's saved addresses, each one listed, with room to add more. A ticked address is kept; untick one to remove it.
  // Meetings with these people connect to the client by themselves.
  // Addresses the dashboard has seen for this client in your email and meetings that are not saved yet.
  // Every address saved on any of this client's cards, once each.
  function savedEmails(job) {
    var key = String(job.client || '').trim().toLowerCase(), out = [];
    (data().projects || []).concat(data().prospects || []).filter(function (p) { return String(p.client || '').trim().toLowerCase() === key; })
      .concat([job]).forEach(function (p) {
        String(p.emails || '').split(/[\s,;]+/).filter(Boolean).forEach(function (a) {
          if (out.map(function (x) { return x.toLowerCase(); }).indexOf(a.toLowerCase()) < 0) out.push(a);
        });
      });
    return out;
  }

  function foundEmails(job) {
    var seen = (wall.clientContact(job) || {}).people || [];
    var saved = savedEmails(job).map(function (a) { return a.toLowerCase(); });
    return seen.filter(function (a) { return saved.indexOf(a.toLowerCase()) < 0; });
  }

  function saveEmails(job, list) {
    return kit.api('saveProject', { id: job.id, emails: list.join(', ') }).then(function () {
      return kit.refresh().then(function () { kit.closeWindow(); kit.redraw(); kit.say('Emails saved'); });
    });
  }

  function addEmails(job) {
    var have = savedEmails(job);
    var found = foundEmails(job);
    var input = el('input', { type: 'text', autocomplete: 'off', placeholder: 'name@company.com, other@company.com', 'aria-label': 'Add email addresses' });
    var boxes = have.concat(found).map(function (email, i) {
      var box = el('input', { type: 'checkbox', checked: true, 'aria-label': 'Keep ' + email });
      return { email: email, box: box, node: el('label', { class: 'email-keep' }, box, el('span', { text: email }),
        i >= have.length ? el('small', { text: 'found in your email and meetings' }) : null) };
    });
    kit.window('Emails for ' + (job.client || kit.nameOf(job)), 'Save', [el('div', { class: 'wide-field' },
      el('p', { class: 'label', text: have.length || found.length ? 'Emails for this client' : 'No emails yet' }),
      boxes.length ? el('div', { class: 'email-list' }, boxes.map(function (b) { return b.node; })) : null,
      el('label', {}, 'Add more', input),
      el('p', {}, el('button', { type: 'button', class: 'quiet', text: 'Look through my email and meetings now', onclick: function () {
        kit.say('Looking. This can take a minute.');
        kit.api('checkContactsNow', {}).then(function () { return kit.refresh(); }).then(function () {
          kit.closeWindow(); kit.redraw(); addEmails(job); kit.say('Done');
        }).catch(function (error) { kit.say(error.message, true); });
      } })),
      el('p', { class: 'note', text: 'Separate several with commas. Untick an address to remove it. Meetings with these people connect to this client by themselves.' }))], function () {
      var add = input.value.split(/[\s,;]+/).map(function (e) { return e.trim(); }).filter(Boolean);
      var bad = add.filter(function (e) { return !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); });
      if (bad.length) { kit.say('Not an email address: ' + bad[0]); return Promise.reject(new Error('bad')); }
      var kept = boxes.filter(function (b) { return b.box.checked; }).map(function (b) { return b.email; });
      var seen = {};
      var next = kept.concat(add).filter(function (e) { var k = e.toLowerCase(); if (seen[k]) return false; seen[k] = true; return true; });
      if (next.join(', ') === have.join(', ')) { kit.closeWindow(); kit.say('No change'); return Promise.resolve(); }
      // An address taken off stays off, even when it turns up in your email again.
      var off = boxes.filter(function (b) { return !b.box.checked; }).map(function (b) { return b.email; });
      return kit.api('skipEmails', { client: job.client, emails: off, back: next }).then(function () { return saveEmails(job, next); });
    });
    setTimeout(function () { input.focus(); }, 50);
  }

  function head(client, job) {
    var email = (data().emails || {})[job.id];
    var press = function (text, run, kind) { return el('button', { type: 'button', class: kind || '', text: text, onclick: run }); };
    var site = /^https?:\/\//.test(job.website || '') ? job.website : job.website ? 'https://' + job.website : '';
    var mine = client.jobs.filter(wall.showsContact)[0];
    var contact = [job.contactName, savedEmails(job).join(', '), data().contact || !mine ? '' : wall.contactNote(mine)].filter(Boolean).join(', ');
    var prospect = client.state === 'prospect';
    return el('div', { class: 'client-head' },
      el('div', { class: 'title' }, wall.mark(job), wall.kind('client', job.company), el('h2', { text: client.name }), wall.badge(job.company),
        kit.calendarColor ? kit.calendarColor(client.name) : null,
        el('button', { type: 'button', class: 'gear', 'aria-label': 'Edit ' + client.name, title: 'Edit client', onclick: function () {
          kit.editClient(job, client.jobs.length === 1);
        } }, wall.icon('gear'))),
      el('p', { class: 'contact', text: contact }),
      foundEmails(job).length ? el('p', { class: 'contact found-emails' }, 'Seen in your email and meetings, not saved: ' + foundEmails(job).join(', ') + ' ',
        el('button', { type: 'button', class: 'quiet', text: 'Save them now', onclick: function () {
          saveEmails(job, savedEmails(job).concat(foundEmails(job)));
        } })) : null,
      kit.panda ? kit.panda.status(job) : null,
      mine ? contactBox(client, mine) : null,
      site ? el('p', { class: 'contact' }, el('a', { href: site, target: '_blank', rel: 'noopener noreferrer', text: job.website })) : null,
      el('div', { class: 'actions' },
        prospect ? press('Send intro call link', function () { kit.introLink(job); }, 'primary')
          : press('Add deliverable', function () { kit.addDeliverable(job, kit.redraw); }, 'primary'),
        prospect ? press('Add deliverable', function () { kit.addDeliverable(job, kit.redraw); }) : press('Schedule a shoot', function () { kit.shootLink(job); }),
        prospect ? null : press('Kickoff link', function () { kit.kickoffLink(job); }),
        el('a', { class: 'button', href: '#k/' + job.id, text: 'Kickoff notes' }),
        press('Emails', function () { addEmails(job); }),
        email ? kit.emailLink(email) : null));
  }

  // Every deliverable they have had, delivered ones too, with what happened to each.
  function history(jobs) {
    var ids = jobs.map(function (j) { return j.id; });
    var items = data().deliverables.filter(function (d) { return ids.indexOf(d.projectId) >= 0; }).map(function (d) {
      return { d: d, lines: data().history.filter(function (h) { return h.deliverableId === d.id; }).reverse() };
    });
    if (!items.length) return null;
    // The one that changed most recently comes first.
    items.sort(function (a, b) { return ((b.lines[0] || {}).date || '').localeCompare((a.lines[0] || {}).date || ''); });
    return el('section', { class: 'delivery-history' }, el('h3', { text: 'Deliverable history' }), items.map(function (x) {
      var done = x.d.at === 'Delivered';
      var when = done && x.lines.filter(function (h) { return h.what === 'Delivered'; })[0];
      var now = done ? 'Delivered' + (when ? ' ' + kit.shortDate(when.date) : '') : x.d.at || 'Not started';
      return el('details', { 'data-id': x.d.id }, el('summary', {}, el('strong', { text: wall.label(x.d) }), el('span', { class: done ? 'now done' : 'now', text: now })),
        x.lines.length ? el('ul', { class: 'history' }, x.lines.map(function (h) {
          return el('li', {}, el('time', { text: kit.shortDate(h.date) }), el('span', { text: h.what }));
        })) : el('p', { class: 'note', text: 'Nothing recorded yet. Changes show here from now on.' }));
    }));
  }

  var onScreen = null, timer = null;

  // Only the list and the history are redrawn, so nothing half typed in the form is lost.
  function update() {
    if (!onScreen || !onScreen.main.isConnected) return;
    var list = all();
    var client = list.filter(function (c) { return c.jobs.some(function (j) { return j.id === onScreen.job; }); })[0];
    if (!client) return;
    var old = onScreen.main.querySelector('.delivery-history'), next = history(client.jobs);
    if (!old || !next) return;
    Array.prototype.forEach.call(old.querySelectorAll('details[open]'), function (d) {
      var same = next.querySelector('details[data-id="' + d.getAttribute('data-id') + '"]');
      if (same) same.open = true;
    });
    old.replaceWith(next);
  }

  function saved() {
    if (!onScreen || !onScreen.main.isConnected) return;
    clearTimeout(timer);
    // A failed read only means the list catches up on the next visit.
    timer = setTimeout(function () { kit.refresh().then(update).catch(function () {}); }, 400);
  }

  // key: the client in the address. jobId: which of their jobs the details below are for.
  function show(key, jobId) {
    var list = all();
    var client = list.filter(function (c) { return c.key === key || c.jobs.some(function (j) { return j.id === jobId; }); })[0];
    if (!client) { kit.page(scopeOf === '1x' ? '1X clients' : 'Clients', '', listPage(list)); return; }
    var main = el('section', { class: 'client' });
    var layout = el('div', { class: 'clients picked solo' }, main);
    kit.page('Clients', '', layout);

    var job = client.jobs.filter(function (j) { return j.id === jobId; })[0] || client.jobs[0];
    onScreen = { layout: layout, main: main, job: job.id };
    var many = client.jobs.length > 1;
    var block = kit.jobBlock(job, !many);
    var work = client.jobs.filter(function (j) { return !j.archivedOn || j.id === job.id; });

    main.append(el('a', { class: 'button back', href: '#clients', text: '‹ All clients' }), head(client, job),
      el('h3', { text: 'Deliverables' }));
    work.forEach(function (j) {
      if (many) main.append(el('h4', { text: kit.nameOf(j) }));
      main.append(wall.deliverables(j, true, j.id === job.id ? block.moved : null, true));
    });
    if (client.shared.length) {
      main.append(el('h3', { text: 'Shared with other clients' }));
      client.shared.forEach(function (s) {
        main.append(el('h4', {}, el('a', { href: '#p/' + s.id, text: kit.nameOf(s.job) }), ' · billed to ' + s.job.client));
        if (s.only) s.only.forEach(function (id) { main.append(wall.deliverables(s.job, false, null, true, id)); });
        else main.append(wall.deliverables(s.job, false, null, true));
      });
    }
    main.append(el('h3', { text: 'Clients on ' + kit.nameOf(job) }), wall.projectClients(job));
    var meetings = kit.meetings.section(client.jobs);
    if (meetings) main.append(meetings);
    var past = history(client.jobs);
    if (past) main.append(past);
    if (many) {
      main.append(el('h3', { text: 'Details for' }), el('div', { class: 'jobs' }, client.jobs.map(function (j) {
        return el('a', { class: 'button', href: '#c/' + encodeURIComponent(client.key) + '/' + j.id,
          'aria-current': j.id === job.id ? 'true' : false }, wall.kind('project'), kit.nameOf(j) + (j.archivedOn ? ' (archived)' : ''));
      })));
    } else main.append(el('h3', { text: 'Status and details' }));
    block.nodes.forEach(function (node) { if (node) main.append(node); });
    wall.fetchPhotos();
  }

  return { show: show, scope: function (s) { scopeOf = s; }, projects: projectsPage, hashOf: hashOf, saved: saved };
};
