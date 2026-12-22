// The workload view: a week of planned work around the real calendar, and when each project
// should be done. The planned blocks live only here.
window.VDWork = function (kit) {
  var el = kit.el, api = kit.api, say = kit.say;
  var plan = null, week = 0, asked = 0;
  var SPARE = ['#e0a526', '#2b5c8a', '#2e7d4f', '#56646e', '#7a3e6b', '#1f6f73'];
  var NAMES = ['day', 'sec15', 'sec30', 'min1', 'overview', 'library', 'photo', 'revision', 'review'];
  var RULES = { day: 'Your work day', sec15: '15 second video', sec30: '30 second video', min1: '1 minute video',
    overview: 'Overview video', photo: 'Photo set', library: 'Clip library', revision: 'Revision round', review: 'Client review, work days' };
  var NOTES = { shoot: 'Book the shoot', items: 'Add deliverables', later: 'More than 12 weeks out', review: 'Out for review' };
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function weekday(date) { return DAYS[new Date(date + 'T12:00:00Z').getUTCDay()]; }
  function when(date) { return weekday(date) + ', ' + kit.shortDate(date); }
  function hours(n) { return Math.round(n * 100) / 100 + 'h'; }
  function monday(date) {
    var at = new Date(date + 'T12:00:00Z');
    at.setUTCDate(at.getUTCDate() - (at.getUTCDay() + 6) % 7);
    return at.toISOString().slice(0, 10);
  }

  function weeks() {
    var out = [];
    plan.days.forEach(function (d) {
      var start = monday(d.date), last = out[out.length - 1];
      if (!last || last.start !== start) out.push(last = { start: start, days: [] });
      last.days.push(d);
    });
    return out;
  }

  // Monday to Friday, always. The plan starts tomorrow, so the days before it are filled in.
  function fillWeek(start, days, today) {
    var out = [];
    for (var i = 0; i < 5; i++) {
      var at = new Date(start + 'T12:00:00Z');
      at.setUTCDate(at.getUTCDate() + i);
      var date = at.toISOString().slice(0, 10);
      var planned = days.filter(function (d) { return d.date === date; })[0];
      if (planned) out.push(planned);
      else if (date <= today) out.push({ date: date, gone: date === today ? 'Today' : 'Past' });
    }
    return out;
  }

  // ---------- Colors: one for each client, a grade of it for each deliverable ----------

  function parts(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }); }
  function hexOf(rgb) { return '#' + rgb.map(function (n) { return (256 + Math.round(n)).toString(16).slice(1); }).join(''); }

  function toHsl(hex) {
    var c = parts(hex).map(function (n) { return n / 255; });
    var most = Math.max.apply(null, c), least = Math.min.apply(null, c), l = (most + least) / 2, d = most - least;
    if (!d) return [0, 0, l];
    var h = most === c[0] ? (c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0) : most === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
    return [h / 6, d / (1 - Math.abs(2 * l - 1)), l];
  }

  function fromHsl(h, s, l) {
    var chroma = (1 - Math.abs(2 * l - 1)) * s;
    return hexOf([0, 8, 4].map(function (n) {
      var k = (n + h * 12) % 12;
      return 255 * (l - chroma / 2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    }));
  }

  // Darkest first. The spread stays clear of black and white, so every grade shows.
  function shades(base, count) {
    if (count < 2) return [base];
    var hsl = toHsl(base), low = Math.max(0.22, Math.min(hsl[2] - 0.18, 0.46)), high = Math.min(0.82, Math.max(hsl[2] + 0.24, low + 0.36));
    var out = [];
    for (var i = 0; i < count; i++) out.push(fromHsl(hsl[0], hsl[1], low + (high - low) * i / (count - 1)));
    return out;
  }

  // White or ink, whichever reads better on it.
  function textOn(hex) {
    var c = parts(hex).map(function (n) { n /= 255; return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.22 ? '#1a2125' : '#ffffff';
  }

  // The most common strong color among a picture's pixels, or '' when it has none.
  function logoColor(pixels) {
    var groups = {}, best = null;
    for (var i = 0; i < pixels.length; i += 4) {
      var r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      var most = Math.max(r, g, b), least = Math.min(r, g, b);
      if (pixels[i + 3] < 128 || most - least < 50 || most < 60) continue;
      var key = (r >> 5) + '.' + (g >> 5) + '.' + (b >> 5);
      var group = groups[key] || (groups[key] = [0, 0, 0, 0]);
      group[0]++; group[1] += r; group[2] += g; group[3] += b;
      if (!best || group[0] > best[0]) best = group;
    }
    return best ? hexOf([1, 2, 3].map(function (n) { return best[n] / best[0]; })) : '';
  }

  var fromLogo = {}, reading = {}; // by the logo's picture: its color, and who is waiting for it

  function logoOf(client) { return ((kit.data && kit.data().logos) || {})[keyOf(client)] || ''; }

  // Calls done if the client's logo turns out to have a color we did not know yet.
  function readLogo(client, done) {
    var src = logoOf(client);
    if (!src || fromLogo[src] !== undefined) return;
    if (reading[src]) { reading[src].push(done); return; }
    reading[src] = [done];
    var image = new Image();
    image.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      var context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, 48, 48);
      try { fromLogo[src] = logoColor(context.getImageData(0, 0, 48, 48).data); } catch (e) { fromLogo[src] = ''; }
      if (fromLogo[src]) reading[src].forEach(function (waiting) { waiting(); });
      delete reading[src];
    };
    image.src = src;
  }

  function keyOf(client) { return String(client || '').trim().toLowerCase(); }
  function picked(client) { return (plan.colors || {})[keyOf(client)] || ''; }
  function ownColor(client) { return picked(client) || fromLogo[logoOf(client)] || ''; }

  // A client with no color yet borrows one of ours until Jon picks.
  function baseColor(client) {
    var names = [];
    plan.items.forEach(function (i) { if (names.indexOf(keyOf(i.client)) < 0) names.push(keyOf(i.client)); });
    return ownColor(client) || SPARE[Math.max(0, names.indexOf(keyOf(client))) % SPARE.length];
  }

  // The client's deliverables take their grades in the order the work comes up.
  function paint(node, client, id) {
    var theirs = plan.items.filter(function (i) { return i.id && keyOf(i.client) === keyOf(client); }).map(function (i) { return i.id; });
    var at = Math.max(0, theirs.indexOf(id));
    var color = shades(baseColor(client), Math.max(1, theirs.length))[at];
    node.style.setProperty('--tone', color);
    node.style.setProperty('--on-tone', textOn(color));
    return node;
  }

  var DROPPER = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M2 22l1-4 10-10 3 3L6 21l-4 1zM12 6l2-2 6 6-2 2M15 5l2.5-2.5a2.1 2.1 0 0 1 3 3L18 8"/></svg>';

  // The circle on a client's page that shows their calendar color and picks it.
  function control(client) {
    var data = kit.data();
    var input = el('input', { type: 'color', 'aria-label': 'Color for ' + client, onchange: function () { save(this.value); } });
    var badge = el('span', { class: 'dropper' });
    badge.innerHTML = DROPPER;
    var dot = el('label', { class: 'client-color', title: 'Pick a color for ' + client }, input, badge);
    var fill = function () {
      var own = (data.colors || {})[keyOf(client)] || fromLogo[logoOf(client)] || '';
      input.value = own || SPARE[3];
      dot.classList.toggle('none', !own);
      dot.style.setProperty('--dot', own || 'transparent');
    };
    var save = function (color) {
      api('setClientColor', { client: client, color: color }).then(function () {
        [data, kit.data(), plan].forEach(function (held) {
          if (!held) return;
          held.colors = held.colors || {};
          held.colors[keyOf(client)] = color;
        });
        say('Saved');
        fill();
      }).catch(function (error) { say(error.message, true); });
    };
    fill();
    readLogo(client, fill);
    return dot;
  }

  function block(kind, size, title, words) {
    var node = el('div', { class: 'wk-block ' + kind }, el('b', { text: title }), el('span', { text: words }));
    node.style.setProperty('--h', Math.max(size, 1));
    return node;
  }

  function dayColumn(d) {
    if (d.gone) {
      return el('div', { class: 'wk-day gone' }, el('h3', { text: weekday(d.date) + ' ' + kit.shortDate(d.date) }),
        block('closed', plan.rules.day, d.gone, d.gone === 'Today' ? 'planning starts tomorrow' : ''));
    }
    var blocks = [];
    if (d.off) blocks.push(block('closed', 4, 'Off', 'holiday or out'));
    d.shoots.forEach(function (s) { blocks.push(block('shoot', s.hours, 'Shoot: ' + s.client, hours(s.hours))); });
    if (d.busy) blocks.push(block('busy', d.busy, 'Meetings', hours(d.busy)));
    d.work.forEach(function (w) {
      blocks.push(el('a', { class: 'wk-link', href: '#p/' + w.projectId }, paint(block('plan', w.hours, w.name, w.client + ', ' + hours(w.hours)), w.client, w.id)));
    });
    if (!d.off && d.free) blocks.push(block('open', d.free, hours(d.free) + ' free', ''));
    var column = el('div', { class: 'wk-day' }, el('h3', { text: weekday(d.date) + ' ' + kit.shortDate(d.date) }), blocks);
    return column;
  }

  function calendar(box) {
    var all = weeks();
    week = Math.max(0, Math.min(week, all.length - 1));
    var shown = all[week];
    var sum = function (key) { return shown.days.reduce(function (n, d) { return n + key(d); }, 0); };
    var planned = sum(function (d) { return d.work.reduce(function (n, w) { return n + w.hours; }, 0); });
    var open = plan.days.filter(function (d) { return !d.off && d.free >= 4; })[0];
    var step = function (text, label, by) {
      return el('button', { type: 'button', text: text, 'aria-label': label,
        disabled: week + by < 0 || week + by >= all.length, onclick: function () { week += by; draw(box); } });
    };
    return el('section', { class: 'wk-week' },
      el('div', { class: 'wk-head' }, step('‹', 'Week before', -1),
        el('h2', { text: 'Week of ' + kit.shortDate(shown.start) }), step('›', 'Week after', 1),
        el('p', { text: hours(planned) + ' planned, ' + hours(sum(function (d) { return d.free; })) + ' free this week.' +
          (open ? ' Next open half day: ' + when(open.date) + '.' : '') })),
      el('div', { class: 'wk-grid' }, fillWeek(shown.start, shown.days, plan.today).map(dayColumn)),
      el('p', { class: 'wk-key' }, el('span', { class: 'k plan', text: 'Planned work, dashboard only. Colors are set on each client\u2019s page' }),
        el('span', { class: 'k busy', text: 'Your real calendar' }), el('span', { class: 'k shoot', text: 'Shoot' })));
  }

  function projects() {
    var line = function (p) {
      var note = NOTES[p.note] || '';
      return paint(el('li', { class: p.late ? 'late' : '' },
        el('a', { href: '#p/' + p.projectId }, el('strong', { text: p.title || p.client }), p.title ? el('em', { text: p.client }) : null),
        el('span', { 'data-label': 'Work left', text: p.hours ? hours(p.hours) : '' }),
        el('span', { 'data-label': 'First cut ready', text: p.ready ? when(p.ready) : note }),
        el('b', { 'data-label': 'Likely delivered', text: p.delivered ? when(p.delivered) + (p.late ? ', past deadline ' + kit.shortDate(p.deadline) : '') : '' })), p.client, p.id);
    };
    return el('section', { class: 'wk-projects' }, el('h2', { text: 'When each one will be done' }),
      (plan.items || []).length ? [
        el('div', { class: 'wk-titles', 'aria-hidden': 'true' }, el('span', { text: 'Deliverable' }), el('span', { text: 'Work left' }),
          el('span', { text: 'First cut ready' }), el('span', { text: 'Likely delivered' })),
        el('ul', {}, plan.items.map(line))
      ] : el('p', { text: 'Nothing running right now.' }));
  }

  function rules(box) {
    return el('section', { class: 'wk-rules' }, el('h2', { text: 'How long things take' }),
      el('p', { text: 'Hours for each. To change just one item, open its Options in your list.' }),
      el('div', {}, NAMES.map(function (key) {
        return el('label', {}, el('span', { text: RULES[key] }),
          el('input', { type: 'number', min: key === 'day' ? 1 : 0, step: key === 'review' ? 1 : 0.5, value: plan.rules[key],
            onchange: function () {
              api('setWorkRule', { key: key, value: this.value }).then(function () { say('Saved'); load(box); })
                .catch(function (error) { say(error.message, true); });
            } }));
      })));
  }

  function draw(box) {
    box.replaceChildren(calendar(box), projects(), rules(box));
    plan.items.forEach(function (i) { readLogo(i.client, function () { draw(box); }); });
  }

  function load(box) {
    var mine = ++asked;
    return api('getWorkload').then(function (result) {
      if (mine !== asked) return;
      plan = result;
      draw(box);
    }).catch(function (error) {
      if (mine !== asked) return;
      if (plan) return say(error.message, true);
      box.replaceChildren(el('p', { class: 'trouble', role: 'alert', text: error.message }));
    });
  }

  // The last plan shows at once while a new one is worked out.
  function show() {
    var box = el('div', { class: 'wk' });
    if (plan) draw(box);
    else box.appendChild(el('p', { class: 'wk-wait', text: 'Reading your calendars…' }));
    kit.page('Workload Calendar', 'When your list will get done', box);
    load(box);
  }

  return { show: show, control: control, fillWeek: fillWeek, shades: shades, textOn: textOn, logoColor: logoColor };
};
