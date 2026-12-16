// The Completed page: everything delivered, grouped by the month it went out. It only reads, apart from
// the paid bar, which works here as it does elsewhere. All text goes on screen with textContent.

// One row for each delivered item. A job delivered with nothing listed under it stands in for itself.
window.VDCompletedList = function (data) {
  var bills = {};
  (data.billing || []).forEach(function (b) { bills[b.id] = b; });
  var rows = [];
  data.projects.concat(data.prospects, data.archived).forEach(function (p) {
    var listed = data.deliverables.filter(function (d) { return d.projectId === p.id && d.kind !== 'shoot'; });
    listed.forEach(function (d) {
      if (d.at !== 'Delivered') return;
      var bill = p.company === 'VD' && d.billId ? bills[d.billId] : null;
      var owing = !!bill && bill.phases.some(function (x) { return x.state !== 'paid'; });
      rows.push({ project: p, deliverable: d, date: d.deliveredOn || '', owing: owing });
    });
    if (!listed.length && p.stage === 'Delivered') rows.push({ project: p, deliverable: null, date: p.deliveredOn || '', owing: false });
  });
  // Newest first. No recorded date goes last.
  return rows.map(function (r, i) { return { r: r, i: i }; })
    .sort(function (a, b) { return b.r.date.localeCompare(a.r.date) || a.i - b.i; })
    .map(function (a) { return a.r; });
};

// filter: { show: '' | 'VD' | 'C119' | 'owing', words }. Every word typed has to be in the client, job or item name.
window.VDCompletedFilter = function (rows, filter) {
  var words = String(filter.words || '').toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(function (r) {
    if (filter.show === 'owing' ? !r.owing : filter.show && r.project.company !== filter.show) return false;
    var said = [r.project.client, r.project.title, r.deliverable && r.deliverable.name].join(' ').toLowerCase();
    return words.every(function (w) { return said.indexOf(w) >= 0; });
  });
};

window.VDCompleted = function (kit, wall) {
  var el = kit.el, data = kit.data;
  var filter = { show: '', words: '' };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function month(date) { return date ? MONTHS[+date.slice(5, 7) - 1] + ' ' + date.slice(0, 4) : 'No delivery date recorded'; }

  function row(r) {
    var p = r.project, d = r.deliverable;
    // A job with nothing listed is named once, not twice.
    var who = p.client || kit.nameOf(p), what = d ? wall.label(d) : kit.nameOf(p);
    var company = p.company === 'C119' ? ['c119', '119', 'Company 119'] : p.company === 'VD' ? ['vd', 'VD', 'Video Dept.'] : ['', '', 'No company'];
    return el('div', { class: r.owing ? 'done-row owing' : 'done-row' },
      el('i', { class: company[0], title: company[2], text: company[1] }),
      el('div', { class: 'what' }, el('b', { text: who }), !d && what === who ? null : el('em', { text: what })),
      el('time', { text: kit.shortDate(r.date) }),
      el('div', { class: 'money' }, d && kit.billing ? kit.billing.bar(d, p, kit.redraw, true) : null),
      el('a', { class: 'button', href: '#p/' + p.id, text: 'Open', 'aria-label': 'Open ' + kit.nameOf(p) }));
  }

  function list(rows) {
    var shown = window.VDCompletedFilter(rows, filter), groups = [];
    shown.forEach(function (r) {
      var name = month(r.date);
      if (!groups.length || groups[groups.length - 1].name !== name) groups.push({ name: name, rows: [] });
      groups[groups.length - 1].rows.push(r);
    });
    if (!shown.length) return [el('p', { class: 'empty', text: rows.length ? 'Nothing matches.' : 'Nothing delivered yet.' })];
    return groups.map(function (g) {
      return el('section', { class: 'done-month' },
        el('h2', {}, el('span', { text: g.name }), el('small', { text: g.rows.length + ' delivered' })),
        g.rows.map(row));
    });
  }

  function show() {
    var rows = window.VDCompletedList(data());
    var owing = rows.filter(function (r) { return r.owing; }).length;
    var box = el('div', { class: 'done-list' });
    var draw = function () { box.replaceChildren.apply(box, list(rows)); };
    var choose = function (value, text) {
      return el('button', { type: 'button', 'aria-pressed': String(filter.show === value), text: text,
        onclick: function () { filter.show = value; kit.redraw(); } });
    };
    var search = el('input', { type: 'search', value: filter.words, placeholder: 'Search client or video', 'aria-label': 'Search client or video',
      oninput: function () { filter.words = this.value; draw(); } });
    draw();
    kit.page('Completed', '', el('div', { class: 'completed' },
      el('div', { class: 'filters' }, choose('', 'All'), choose('VD', 'Video Dept.'), choose('C119', 'Company 119'),
        choose('owing', 'Not paid yet (' + owing + ')'), search),
      box));
  }

  return { show: show };
};
