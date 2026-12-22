// Deliverable types: which kinds of work get asked for most. All text goes on screen with textContent.

// Shoots and quotes to prospects are left out: neither is a thing delivered.
window.VDTypeTally = function (data, company) {
  var projects = {};
  data.projects.concat(data.archived || []).forEach(function (p) { if (!company || p.company === company) projects[p.id] = true; });
  var found = {}, total = 0;
  data.deliverables.forEach(function (d) {
    if (d.kind === 'shoot' || !projects[d.projectId]) return;
    var t = found[d.kind] || (found[d.kind] = { kind: d.kind, count: 0, pieces: 0, lengths: {} });
    t.count += 1;
    t.pieces += Number(d.quantity) || 1;
    if (d.length) t.lengths[d.length] = (t.lengths[d.length] || 0) + 1;
    total += 1;
  });
  return Object.keys(found).map(function (k) {
    var t = found[k];
    t.share = Math.round(t.count * 100 / total);
    t.lengths = Object.keys(t.lengths).map(function (l) { return [l, t.lengths[l]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3);
    return t;
  }).sort(function (a, b) { return b.count - a.count || b.pieces - a.pieces; });
};

window.VDTypes = function (kit, wall) {
  var el = kit.el, company = '';
  var NAMES = { wide: 'Widescreen video', tall: 'Vertical video', square: 'Square video', photo: 'Photos', library: 'Clip library' };

  function show() {
    var list = window.VDTypeTally(kit.data(), company);
    var most = list.length ? list[0].count : 1;
    var choose = function (value, label) {
      return el('button', { type: 'button', 'aria-pressed': String(company === value), text: label, onclick: function () { company = value; show(); } });
    };
    var rows = list.map(function (t) {
      var bar = el('i', { class: 'type-bar' });
      bar.style.width = Math.max(2, t.count * 100 / most) + '%';
      var notes = [t.pieces !== t.count ? t.pieces + ' pieces' : '', t.lengths.map(function (l) { return l[0] + ' (' + l[1] + ')'; }).join(', ')].filter(Boolean);
      return el('li', {},
        el('div', { class: 'type-name' }, wall.icon(t.kind), el('b', { text: NAMES[t.kind] || t.kind })),
        el('div', { class: 'type-track' }, bar),
        el('div', { class: 'type-count' }, el('b', { text: String(t.count) }), el('span', { text: t.share + '%' })),
        notes.length ? el('p', { class: 'type-note', text: notes.join(' · ') }) : null);
    });
    kit.page('Deliverable types', 'Every deliverable on the dashboard, delivered ones too. Shoots are not counted.', el('div', { class: 'types' },
      el('div', { class: 'filters' }, choose('', 'All'), choose('VD', 'Video Dept.'), choose('C119', 'Company 119')),
      rows.length ? el('ol', { class: 'type-list' }, rows) : el('p', { class: 'empty', text: 'No deliverables yet.' })));
  }

  return { show: show };
};
