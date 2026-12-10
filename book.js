// The public booking page. It only ever asks for open times and books one.
// Everything shown is put on screen with textContent, never as HTML.
(function () {
  var mock = /[?&]mock=1/.test(location.search);
  var SAY = {
    TIME_TAKEN: 'That time was just taken. Pick another.',
    ALREADY_BOOKED: 'You already have a meeting booked. Reply to your calendar invite to change it.',
    TRY_TOMORROW: 'Online booking is full for today. Try again tomorrow, or email jon@videodept.com.',
    BAD_BOOKING: 'Check your name, email and company, then try again.',
    LINK_GONE: 'This link no longer works. Email jon@videodept.com for a new one.',
    UNAVAILABLE: 'Online booking is not available right now. Email jon@videodept.com.'
  };
  var $ = function (id) { return document.getElementById(id); };
  var form = $('details'), kind = '', times = [], day = '', time = '', month = '', asked = 0;
  var calendar = window.VDMonth;
  var query = new URLSearchParams(location.search);
  // A shoot link from Jon: book.html?shoot=... It sets the length, and books once.
  var shoot = query.get('shoot');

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
  function length(minutes) { return minutes === 240 ? 'half day' : minutes === 480 ? 'full day' : minutes / 60 + ' hours'; }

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

  // An open day is a button. Any other day is just its number.
  function square(cell) {
    if (!cell) return document.createElement('span');
    var box;
    if (cell.open) {
      box = choice(String(cell.day), cell.key === day, function () {
        day = cell.key;
        time = '';
        draw();
        $('days').querySelector('[aria-pressed="true"]').focus();
      });
      box.setAttribute('aria-label', calendar.say(cell.key, { weekday: 'long', month: 'long', day: 'numeric' }));
    } else {
      box = document.createElement('span');
      box.textContent = cell.day;
      box.className = 'shut';
    }
    if (cell.today) box.classList.add('today');
    return box;
  }

  function turn(step) {
    var open = times.map(calendar.key), all = calendar.months(open);
    month = all[all.indexOf(month) + step] || month;
    // Jump to the first open day of the month now showing, if it has one.
    var first = open.filter(function (k) { return k.indexOf(month) === 0; })[0];
    if (first) { day = first; time = ''; }
    draw();
  }

  function draw() {
    var open = times.map(calendar.key), all = calendar.months(open);
    if (open.indexOf(day) < 0) { day = open[0] || ''; month = day.slice(0, 7); }
    if (all.indexOf(month) < 0) month = day.slice(0, 7);
    if (day) {
      $('month').textContent = calendar.say(month, { month: 'long', year: 'numeric' });
      $('days').replaceChildren.apply($('days'), calendar.cells(month, open, calendar.key(new Date())).map(square));
      $('picked').textContent = calendar.say(day, { weekday: 'long', month: 'short', day: 'numeric' });
    }
    $('prev').disabled = all.indexOf(month) <= 0;
    $('next').disabled = all.indexOf(month) >= all.length - 1;
    $('times').replaceChildren.apply($('times'), times.filter(function (t) { return calendar.key(t) === day; }).map(function (t) {
      return choice(clock(t), t === time, function () { time = t; notice(''); draw(); form.elements.name.focus(); });
    }));
    $('zone').textContent = times.length ? 'Outlined days are open. Times are shown in ' + zoneName(times[0]) + '.' : '';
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
    return call('openTimes', shoot ? { shoot: shoot } : { type: kind }).then(function (found) {
      if (mine !== asked) return;
      times = found.times;
      if (shoot) $('about').textContent = found.client + ', ' + length(found.minutes) + ' shoot.';
      notice(times.length ? '' : 'No open times in the next ' + (shoot ? 'eight' : 'three') + ' weeks. Email jon@videodept.com.');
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
      line(dayOf(booked.start) + ' at ' + clock(booked.start) + ' (' + zoneName(booked.start) + '), ' + (shoot ? length(booked.minutes) : booked.minutes + ' minutes') + '.'),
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
    var sent = { start: wanted, name: fields.name.value, email: fields.email.value, note: fields.note.value, website: fields.website.value };
    if (shoot) { sent.shoot = shoot; sent.place = fields.place.value; }
    else { sent.type = kind; sent.company = fields.company.value; }
    call('book', sent)
      .then(finished)
      .catch(function (error) {
        if (error.message === 'TIME_TAKEN') return load().then(function () { explain(error); });
        explain(error);
        draw();
      })
      .then(function () { go.disabled = false; });
  });

  $('prev').addEventListener('click', function () { turn(-1); });
  $('next').addEventListener('click', function () { turn(1); });
  Array.prototype.forEach.call(document.querySelectorAll('#kinds button'), function (button) {
    button.addEventListener('click', function () { pickKind(button.dataset.type); });
  });
  // A link can go straight to one kind: book.html?type=kickoff
  var asking = query.get('type');
  if (shoot !== null) {
    document.title = 'Book your shoot | Video Dept.';
    document.querySelector('h1').textContent = 'Book your shoot';
    SAY.ALREADY_BOOKED = 'This shoot is already booked. Reply to your calendar invite to change it.';
    SAY.BAD_BOOKING = 'Check your name, email and shoot address, then try again.';
    $('kinds').hidden = true;
    $('company-field').hidden = true;
    fields('company').required = false;
    $('place-field').hidden = false;
    fields('place').required = true;
    load();
  } else if (asking === 'intro' || asking === 'kickoff') pickKind(asking);
  function fields(name) { return form.elements[name]; }
})();
