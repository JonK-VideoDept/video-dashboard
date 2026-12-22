// The workload view: a week of planned work around the real calendar, and when each project
// should be done. The planned blocks live only here.
window.VDWork = function (kit) {
  var el = kit.el, api = kit.api, say = kit.say;
  var plan = null, week = 0, asked = 0;
  var TONES = ['gold', 'blue', 'green', 'slate', 'plum', 'teal'];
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

  // The same project keeps its color down the whole screen.
  function tone(projectId) {
    var i = plan.projects.map(function (p) { return p.projectId; }).indexOf(projectId);
    return TONES[(i < 0 ? 0 : i) % TONES.length];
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
      blocks.push(el('a', { class: 'wk-link', href: '#p/' + w.projectId }, block('plan ' + tone(w.projectId), w.hours, w.name, w.client + ', ' + hours(w.hours))));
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
      el('p', { class: 'wk-key' }, el('span', { class: 'k plan', text: 'Planned work, dashboard only' }),
        el('span', { class: 'k busy', text: 'Your real calendar' }), el('span', { class: 'k shoot', text: 'Shoot' })));
  }

  function projects() {
    var line = function (p) {
      var note = NOTES[p.note] || '';
      return el('li', { class: tone(p.projectId) + (p.late ? ' late' : '') },
        el('a', { href: '#p/' + p.projectId }, el('strong', { text: p.title || p.client }), p.title ? el('em', { text: p.client }) : null),
        el('span', { 'data-label': 'Work left', text: p.hours ? hours(p.hours) : '' }),
        el('span', { 'data-label': 'First cut ready', text: p.ready ? when(p.ready) : note }),
        el('b', { 'data-label': 'Likely delivered', text: p.delivered ? when(p.delivered) + (p.late ? ', past deadline ' + kit.shortDate(p.deadline) : '') : '' }));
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

  return { show: show, fillWeek: fillWeek };
};
