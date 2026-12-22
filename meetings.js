// Jon's virtual meetings, connected to clients by hand. The calendar is only read.
// All text goes on screen with textContent.
window.VDMeetings = function (kit) {
  var el = kit.el, data = kit.data;
  var SOURCES = { google: 'Google Meet', fireflies: 'Fireflies', link: 'link', pasted: 'pasted' };
  var listed = null; // the last answer from the calendar, kept for this visit

  function load(fresh) {
    // A client's window reads further back, and is not kept for the tile's count.
    if (focus) return kit.api('listMeetings', { back: 120 });
    if (fresh || !listed) {
      listed = kit.api('listMeetings', {});
      listed.catch(function () { listed = null; });
    }
    return listed;
  }

  // How many upcoming and past meetings are not on a client yet.
  function pending() {
    return load().then(function (found) {
      return found.upcoming.concat(found.past).filter(function (m) { return !m.projectId; }).length;
    });
  }

  function day(date) {
    return new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
  }
  function safe(url) { return /^https:\/\//.test(url) ? url : '#'; }
  function link(url, text) { return el('a', { href: safe(url), target: '_blank', rel: 'noopener noreferrer', text: text }); }
  function chip(text, good) { return el('span', { class: good ? 'meet-chip ready' : 'meet-chip' }, el('i', { 'aria-hidden': 'true' }), text); }

  function kickoffLink(id) { return el('a', { class: 'button', href: '#k/' + id, text: 'Kickoff notes' }); }

  // One choice per client. A meeting already on one of their other jobs keeps that job.
  var focus = ''; // the job the window was opened from, so its client is already picked
  function choices(m) {
    var wanted = m.projectId || focus || (m.suggest && m.suggest.projectId) || '';
    var clients = window.VDClientList(data()).slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    // The new ones sit on top, so a long list does not hide them.
    return [el('option', { value: '', text: 'Choose a client' }), el('option', { value: 'new-client', text: '+ New client' }),
      el('option', { value: 'new', text: '+ New prospect' })].concat(clients.map(function (c) {
      var mine = c.jobs.filter(function (j) { return j.id === wanted; })[0];
      return el('option', { value: (mine || c.jobs[0]).id, text: c.name, selected: !!mine });
    }));
  }

  function meetingRow(m, past, reload) {
    var pick = el('select', { 'aria-label': 'Client for ' + m.title }, choices(m));
    var mark = kit.kind('client', '');
    var tint = function () {
      var all = window.VDClientList(data()), job = all.reduce(function (found, c) { return found || c.jobs.filter(function (j) { return j.id === pick.value; })[0]; }, null);
      mark.className = 'kind of-client ' + (job ? (job.company === 'VD' ? 'vd' : job.company === 'C119' ? 'c119' : 'none') : 'none');
    };
    pick.addEventListener('change', tint);
    tint();
    var name = el('input', { value: (m.guests[0] || {}).name || '', maxlength: 120, 'aria-label': 'New name', placeholder: 'Company or person', hidden: true });
    var why = m.suggest && m.suggest.why === 'the title' ? 'Suggested from the title' : m.suggest ? 'Suggested from ' + m.suggest.why : '';
    var note = m.transcript ? chip('Transcript on the client page', true)
      : past ? chip(m.ready ? 'Transcript ready (' + SOURCES[m.ready] + ')' : 'No transcript found', !!m.ready) : null;
    var send = function (action, payload, said) {
      go.disabled = true;
      kit.say('Saving');
      kit.api(action, payload).then(function (result) {
        return kit.refresh().then(function () {
          kit.redraw();
          kit.say(said || (result.transcript ? 'Connected. Transcript added' : 'Connected'));
          return reload();
        });
      }).catch(function (error) { go.disabled = false; kit.say(error.message, true); });
    };
    var go = el('button', { type: 'button', class: 'primary', text: m.projectId ? 'Move' : m.ready ? 'Connect + pull' : 'Connect', onclick: function () {
      if (pick.value === 'new' || pick.value === 'new-client') {
        if (!name.value.trim()) { name.focus(); return; }
        send('connectMeeting', { eventId: m.eventId, newClient: name.value.trim(), signed: pick.value === 'new-client' });
      } else if (pick.value) send('connectMeeting', { eventId: m.eventId, projectId: pick.value });
      else pick.focus();
    } });
    // A connected meeting only offers to move once another client is picked.
    go.hidden = !!m.projectId;
    var was = pick.value;
    pick.addEventListener('change', function () {
      name.hidden = pick.value.indexOf('new') !== 0;
      if (m.projectId) go.hidden = pick.value === was || !pick.value;
    });
    var off = !m.projectId ? null : el('button', { type: 'button', class: 'quiet', text: 'Disconnect', onclick: function () {
      if (window.confirm('Take this meeting off the client? Its transcript link comes off too. The document is not deleted.')) {
        send('disconnectMeeting', { eventId: m.eventId }, 'Disconnected');
      }
    } });
    // A connected call that is still coming can start its kickoff notes; the document is made from that page.
    var kickoff = m.projectId && !past ? kickoffLink(m.projectId) : null;
    return el('div', { class: 'meet-row' },
      el('div', { class: 'meet-time', text: m.time }),
      el('div', { class: 'meet-what' }, el('b', { text: m.title }),
        el('span', { text: m.guests.map(function (g) { return g.name; }).concat(m.platform).join(', ') }), note),
      el('div', { class: 'meet-pick' }, el('label', { class: 'with-kind' }, mark, pick), name, why ? el('span', { class: 'hint', text: why }) : null),
      el('div', { class: 'meet-do' }, m.projectId ? el('span', { class: 'meet-done', text: '✓ Connected' }) : null, kickoff, go, off));
  }

  // Meetings not yet connected whose guests are on this client's saved emails, or that the dashboard matched to them.
  function suggestedFor(job, found) {
    var key = String(job.client || '').trim().toLowerCase(), ids = [job.id], saved = [];
    (data().projects || []).concat(data().prospects || []).concat([job]).forEach(function (p) {
      if (String(p.client || '').trim().toLowerCase() !== key) return;
      if (ids.indexOf(p.id) < 0) ids.push(p.id);
      String(p.emails || '').toLowerCase().split(/[\s,;<>]+/).filter(Boolean).forEach(function (a) { if (saved.indexOf(a) < 0) saved.push(a); });
    });
    return found.past.concat(found.upcoming).filter(function (m) {
      if (m.projectId) return false;
      return (m.guests || []).some(function (g) { return saved.indexOf(String(g.email || '').toLowerCase()) >= 0; })
        || (m.suggest && ids.indexOf(m.suggest.projectId) >= 0);
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }

  function open(job) {
    focus = job && job.id ? job.id : '';
    var tab = focus ? 'suggested' : 'upcoming', found = null;
    var body = el('div', { class: 'wide-field' }, el('p', { class: 'note', text: 'Reading your calendar' }));
    var tabs = (focus ? [['suggested', 'Suggested']] : []).concat([['upcoming', 'Upcoming'], ['past', focus ? 'Past 4 months' : 'Past 30 days']]).map(function (t) {
      return el('button', { type: 'button', 'aria-pressed': String(t[0] === tab), text: t[1], onclick: function () {
        tab = t[0];
        tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b === this)); }, this);
        draw();
      } });
    });
    function draw() {
      if (!found) return;
      var list = tab === 'suggested' ? suggestedFor(job, found) : found[tab], last = '';
      var nodes = [];
      list.forEach(function (m) {
        if (m.date !== last) nodes.push(el('h3', { class: 'meet-day', text: m.date === data().today ? 'Today, ' + day(m.date) : day(m.date) }));
        last = m.date;
        nodes.push(meetingRow(m, tab === 'past', reload));
      });
      body.replaceChildren.apply(body, nodes.length ? nodes
        : [el('p', { class: 'note', text: tab === 'suggested' ? 'No meetings with this client\'s email addresses. Look in Past 30 days or Upcoming.'
          : tab === 'past' ? (focus ? 'No virtual meetings in the past 4 months.' : 'No virtual meetings in the past 30 days.') : 'No virtual meetings coming up.' })]);
    }
    function reload(fresh) {
      return load(fresh !== false).then(function (answer) { found = answer; draw(); }, function (error) {
        body.replaceChildren(el('p', { class: 'trouble', role: 'alert', text: error.message }));
      });
    }
    kit.closeWindow();
    var box = el('dialog', { class: 'sheet-window meet-window', 'aria-label': 'Virtual meetings', onclose: kit.closeWindow },
      el('h2', { text: 'Virtual meetings' }),
      el('div', { class: 'sheet-form' }, el('div', { class: 'meet-tabs wide-field' }, tabs),
        focus ? el('p', { class: 'note wide-field', text: 'Pick the meeting that belongs to ' + (job.client || kit.nameOf(job)) + ' and press Connect. Past ones pull their transcript.' }) : null, body,
        el('div', { class: 'foot wide-field' }, el('button', { type: 'button', text: 'Close', onclick: kit.closeWindow }))));
    document.body.appendChild(box);
    box.showModal();
    // Opening the window always reads the calendar again.
    reload(true);
  }

  // The client page: their connected meetings, the next one first, then the past ones newest first.
  function section(jobs) {
    var ids = jobs.map(function (j) { return j.id; });
    var mine = (data().meetings || []).filter(function (m) { return ids.indexOf(m.projectId) >= 0; });
    if (!mine.length) return null;
    var now = Date.now(), over = function (m) { return Date.parse(m.end) < now; };
    mine.sort(function (a, b) {
      if (over(a) !== over(b)) return over(a) ? 1 : -1;
      return (Date.parse(a.start) - Date.parse(b.start)) * (over(a) ? -1 : 1);
    });
    return el('section', { class: 'client-meetings' }, el('h3', { text: 'Meetings' }), mine.map(function (m) {
      var kept = data().transcripts.filter(function (t) { return t.bookingId === 'M:' + m.eventId && t.url; })[0];
      return el('div', { class: 'meet-line' },
        el('time', { text: day(m.date) + ', ' + m.time }), el('span', { text: m.title }),
        over(m) ? null : kickoffLink(m.projectId),
        !over(m) ? link(m.join, 'Join') : kept ? link(kept.url, 'Open transcript') : el('em', { text: 'No transcript yet' }));
    }));
  }

  return { open: function (job) { return open(job && job.id ? job : null); }, pending: pending, section: section };
};
