// The public booking page. It only ever asks for open times and books one.
// Everything shown is put on screen with textContent, never as HTML.
(function () {
  var mock = /[?&]mock=1/.test(location.search);
  var SAY = {
    TIME_TAKEN: 'That time was just taken. Pick another.',
    ALREADY_BOOKED: 'You already have a meeting booked. Reply to your calendar invite to change it.',
    TRY_TOMORROW: 'Online booking is full for today. Try again tomorrow, or email jon@videodept.com.',
    BAD_BOOKING: 'Check your name, email and company, then try again.',
    UNAVAILABLE: 'Online booking is not available right now. Email jon@videodept.com.'
  };
  var $ = function (id) { return document.getElementById(id); };
  var form = $('details'), kind = '', times = [], day = '', time = '', asked = 0;

  function call(action, payload) {
    if (mock) return window.mockCall(action, payload);
    // text/plain keeps the browser from asking permission first, which Apps Script cannot answer.
    return fetch(window.VD_CONFIG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload }) })
      .then(function (r) { return r.json(); })
      .then(function (reply) { if (reply.ok) return reply.data; throw new Error(reply.error); });
  }

  function notice(text) { $('notice').textContent = text; $('notice').hidden = !text; }
  function explain(error) { notice(SAY[error.message] || SAY.UNAVAILABLE); }

  // Shown in the visitor's own time zone, and labeled.
  function show(iso, options) { return new Date(iso).toLocaleString('en-US', options); }
  function dayOf(iso) { return show(iso, { weekday: 'short', month: 'short', day: 'numeric' }); }
  function clock(iso) { return show(iso, { hour: 'numeric', minute: '2-digit' }); }
  function zoneName(iso) {
    return new Date(iso).toLocaleDateString('en-US', { day: '2-digit', timeZoneName: 'long' }).replace(/^\d+,?\s*/, '');
  }

  function choice(text, on, pick) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('aria-pressed', String(on));
    button.addEventListener('click', pick);
    return button;
  }

  function draw() {
    var days = times.map(dayOf).filter(function (d, i, all) { return all.indexOf(d) === i; });
    if (days.indexOf(day) < 0) day = days[0] || '';
    $('days').replaceChildren.apply($('days'), days.map(function (d) {
      return choice(d, d === day, function () { day = d; time = ''; draw(); });
    }));
    $('times').replaceChildren.apply($('times'), times.filter(function (t) { return dayOf(t) === day; }).map(function (t) {
      return choice(clock(t), t === time, function () { time = t; notice(''); draw(); form.elements.name.focus(); });
    }));
    $('zone').textContent = times.length ? 'Times are shown in ' + zoneName(times[0]) + '.' : '';
    $('when').hidden = !times.length;
    form.hidden = !time;
    $('go').textContent = time ? 'Book ' + dayOf(time) + ' at ' + clock(time) : '';
  }

  function load() {
    var mine = ++asked;
    times = [];
    time = '';
    draw();
    notice('Finding open times');
    return call('openTimes', { type: kind }).then(function (found) {
      if (mine !== asked) return;
      times = found.times;
      notice(times.length ? '' : 'No open times in the next three weeks. Email jon@videodept.com.');
      draw();
    }).catch(function (error) { if (mine === asked) explain(error); });
  }

  function pickKind(type) {
    kind = type;
    $('done').hidden = true;
    Array.prototype.forEach.call(document.querySelectorAll('#kinds button'), function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.type === type));
    });
    load();
  }

  function finished(booked) {
    var line = function (text, className) {
      var p = document.createElement('p');
      p.textContent = text;
      if (className) p.className = className;
      return p;
    };
    var parts = [line('You are booked, ' + booked.name + '.', 'big'),
      line(dayOf(booked.start) + ' at ' + clock(booked.start) + ' (' + zoneName(booked.start) + '), ' + booked.minutes + ' minutes.'),
      line('A calendar invite is on its way to ' + form.elements.email.value.trim() + '. Reply to it to change the time.')];
    if (/^https:\/\/meet\.google\.com\//.test(booked.meet)) {
      var link = document.createElement('a');
      link.href = booked.meet;
      link.textContent = 'Google Meet link';
      parts.push(link);
    }
    $('done').replaceChildren.apply($('done'), parts);
    $('done').hidden = false;
    $('kinds').hidden = $('when').hidden = form.hidden = true;
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var fields = form.elements, go = $('go'), wanted = time;
    go.disabled = true;
    go.textContent = 'Booking';
    notice('');
    call('book', { type: kind, start: wanted, name: fields.name.value, email: fields.email.value,
      company: fields.company.value, note: fields.note.value, website: fields.website.value })
      .then(finished)
      .catch(function (error) {
        if (error.message === 'TIME_TAKEN') return load().then(function () { explain(error); });
        explain(error);
        draw();
      })
      .then(function () { go.disabled = false; });
  });

  Array.prototype.forEach.call(document.querySelectorAll('#kinds button'), function (button) {
    button.addEventListener('click', function () { pickKind(button.dataset.type); });
  });
  // A link can go straight to one kind: book.html?type=kickoff
  var asking = new URLSearchParams(location.search).get('type');
  if (asking === 'intro' || asking === 'kickoff') pickKind(asking);
})();
