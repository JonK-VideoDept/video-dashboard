// The Recurring page: clients whose work repeats every month. Each has a standing plan, the platforms it runs on,
// deliverables made from the plan, and campaign numbers read from confirmation emails (checked, then saved).
// All text goes on screen with textContent. Nothing here sends mail.

var VDRecurringPlan = window.VDRecurringPlan = (function () {
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var SHAPE_WORD = { '9:16': 'vertical 9:16', '1:1': 'square 1:1', '16:9': 'horizontal 16:9' };
  var TYPE_NAME = { still: 'Still graphic', motion: 'Motion graphic', ad: 'Ad' };
  var ORDER = ['Script Writing', 'Scheduling Shoot', 'Shoot Booked', 'File Org', 'Edit', 'Internal Review', 'External Review', 'Broadcast', 'Delivered'];

  function monthLabel(month) { return MONTHS[+month.slice(5, 7) - 1] + ' ' + month.slice(0, 4); }

  // This month and the next, as yyyy-mm.
  function monthChoices(today) {
    var year = +today.slice(0, 4), month = +today.slice(5, 7);
    var next = month === 12 ? [year + 1, 1] : [year, month + 1];
    var text = function (y, m) { return y + '-' + (m < 10 ? '0' : '') + m; };
    return [text(year, month), text(next[0], next[1])];
  }

  function itemLabel(item) {
    var name = [TYPE_NAME[item.type], item.length, SHAPE_WORD[item.shape] || item.shape].filter(Boolean).join(', ');
    return (item.count > 1 ? item.count + ' x ' : '') + name;
  }

  function summary(client, month, item) {
    var word = item.type === 'ad' ? 'ad' : TYPE_NAME[item.type].toLowerCase();
    return 'Creates ' + client + ', ' + monthLabel(month) + ' ' + [word, item.length, item.shape].filter(Boolean).join(', ') + '. It starts at Script.';
  }

  function keyOf(item) { return [item.type, item.shape, item.length].join('|'); }

  function itemFromKey(key, count) {
    var parts = key.split('|');
    return { type: parts[0], shape: parts[1], length: parts[2] || '', count: count || 1 };
  }

  // What was made for one month, then what the plan still needs. A row has its item, and its deliverable once made.
  function monthRows(rec, month, data) {
    var byId = {};
    data.deliverables.forEach(function (d) { byId[d.id] = d; });
    var made = (data.recurring.work || []).filter(function (w) {
      return w.recurringId === rec.id && w.month === month && byId[w.deliverableId];
    });
    var rows = made.map(function (w) {
      var d = byId[w.deliverableId];
      return { item: itemFromKey(w.key, Number(d.quantity) || 1), deliverable: d, platforms: w.platforms ? w.platforms.split(',') : [] };
    });
    var had = {};
    made.forEach(function (w) { had[w.key] = true; });
    (rec.plan || []).forEach(function (item) {
      if (!had[keyOf(item)]) rows.push({ item: item, deliverable: null, platforms: rec.platforms || [] });
    });
    return rows;
  }

  // Months with work, plus the one picked, newest first.
  function monthGroups(rec, picked, data) {
    var months = {};
    months[picked] = true;
    (data.recurring.work || []).forEach(function (w) { if (w.recurringId === rec.id) months[w.month] = true; });
    return Object.keys(months).sort().reverse().map(function (m) { return { month: m, rows: monthRows(rec, m, data) }; });
  }

  // The items of the latest month before this one that has anything made.
  function lastItems(rec, month, data) {
    var before = Object.keys((data.recurring.work || []).filter(function (w) { return w.recurringId === rec.id && w.month < month; })
      .reduce(function (set, w) { set[w.month] = true; return set; }, {})).sort().reverse();
    for (var i = 0; i < before.length; i++) {
      var items = monthRows(rec, before[i], data).filter(function (r) { return r.deliverable; }).map(function (r) { return r.item; });
      if (items.length) return items;
    }
    return [];
  }

  function standing(d) {
    if (!d) return 'Not created';
    if (d.at === 'Delivered') return d.deliveredOn ? 'Delivered ' + SHORT[+d.deliveredOn.slice(5, 7) - 1] + ' ' + +d.deliveredOn.slice(8) : 'Delivered';
    return d.at || 'Not started';
  }

  // How far along: lit segments up to the phase it is at.
  function progress(d) {
    if (!d) return 0;
    var at = ORDER.indexOf(d.at);
    return at < 0 ? 0 : at + 1;
  }

  function group(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function money(n) {
    if (n === '' || n === undefined || n === null) return '';
    var fixed = Number(n).toFixed(2), whole = fixed.split('.')[0], cents = fixed.split('.')[1];
    return '$' + group(whole) + (cents === '00' ? '' : '.' + cents);
  }
  function count(n) { return n === '' || n === undefined || n === null ? '' : group(n); }

  // Percent of the biggest month, for the bar beside each impressions figure.
  function bars(rows) {
    var most = Math.max.apply(null, rows.map(function (r) { return Number(r.impressions) || 0; }).concat(0));
    return rows.map(function (r) { return most ? Math.round(100 * (Number(r.impressions) || 0) / most) : 0; });
  }

  // From the 24th: each client whose plan is not all made for next month, with what is missing.
  function nudges(data, today) {
    if (!data.recurring || +today.slice(8, 10) < 24) return [];
    var next = monthChoices(today)[1];
    return data.recurring.clients.filter(function (r) { return (r.plan || []).length; }).map(function (r) {
      var items = monthRows(r, next, data).filter(function (row) { return !row.deliverable; }).map(function (row) { return row.item; });
      return { rec: r, month: next, items: items };
    }).filter(function (n) { return n.items.length; });
  }

  return { nudges: nudges, monthLabel: monthLabel, monthChoices: monthChoices, itemLabel: itemLabel, summary: summary, keyOf: keyOf, monthRows: monthRows,
    monthGroups: monthGroups, lastItems: lastItems, standing: standing, progress: progress, money: money, count: count, bars: bars };
})();

window.VDRecurring = function (kit) {
  var el = kit.el, data = kit.data, plan = window.VDRecurringPlan;
  var COMMON = ['Meta', 'YouTube', 'LinkedIn', 'CTV', 'Roku'];
  var TYPES = [['still', '', 'Still graphic'], ['motion', '', 'Motion graphic'], ['ad', '5 sec', '5 sec ad'], ['ad', '10 sec', '10 sec ad'],
    ['ad', '15 sec', '15 sec ad'], ['ad', '30 sec', '30 sec ad']];
  var SHAPES = [['9:16', 'v', 'Vertical 9:16'], ['1:1', 's', 'Square 1:1'], ['16:9', 'h', 'Horizontal 16:9']];
  var MOTION_LENGTHS = ['5 sec', '10 sec', '15 sec', '30 sec'];
  // What is picked, kept while the page redraws.
  var ui = { picked: '', type: 'motion', adLength: '', shape: '9:16', length: '10 sec', month: '', another: false, platforms: null, other: false, found: {} };

  function shapeBox(shape) { return el('i', { class: 'shape ' + (SHAPES.filter(function (s) { return s[0] === shape; })[0] || SHAPES[0])[1] }); }

  function current() {
    var list = data().recurring ? data().recurring.clients : [];
    return list.filter(function (r) { return r.id === ui.picked; })[0] || list[0] || null;
  }

  function item() {
    var type = ui.type === 'ad' ? 'ad' : ui.type;
    var length = type === 'still' ? '' : type === 'ad' ? ui.adLength : ui.length;
    return { type: type, shape: ui.shape, length: length, count: 1 };
  }

  function saveClient(rec, change, done) { return kit.change('saveRecurring', Object.assign({ id: rec.id }, change), done || 'Saved'); }

  // ---------- Where it runs ----------

  function platformsPanel(rec) {
    var names = COMMON.concat(rec.platforms.filter(function (n) { return COMMON.indexOf(n) < 0; }));
    var toggle = function (name) {
      var on = rec.platforms.indexOf(name) >= 0;
      saveClient(rec, { platforms: on ? rec.platforms.filter(function (n) { return n !== name; }) : rec.platforms.concat(name) });
    };
    var typed = el('input', { maxlength: 30, placeholder: 'Platform name', 'aria-label': 'Platform name' });
    var add = function () {
      var name = typed.value.trim();
      if (!name) return;
      ui.other = false;
      if (rec.platforms.indexOf(name) >= 0) return kit.redraw();
      saveClient(rec, { platforms: rec.platforms.concat(name) });
    };
    return el('section', { class: 'panel rec-panel' },
      el('h2', {}, 'Where it runs', el('small', { text: 'Pick every platform this client broadcasts on' })),
      el('div', { class: 'rec-chips' }, names.map(function (name) {
        return el('button', { type: 'button', class: 'rec-chip', 'aria-pressed': String(rec.platforms.indexOf(name) >= 0), text: name, onclick: function () { toggle(name); } });
      }), ui.other ? el('span', { class: 'rec-other' }, typed, el('button', { type: 'button', class: 'primary', text: 'Add', onclick: add }),
        el('button', { type: 'button', text: 'Cancel', onclick: function () { ui.other = false; kit.redraw(); } }))
        : el('button', { type: 'button', class: 'rec-chip dash', text: '+ Other', onclick: function () { ui.other = true; kit.redraw(); } })));
  }

  // ---------- Monthly plan ----------

  function planPanel(rec) {
    var remove = function (at) { saveClient(rec, { plan: rec.plan.filter(function (x, i) { return i !== at; }) }, 'Removed from the plan'); };
    return el('section', { class: 'panel rec-panel' },
      el('h2', {}, 'Monthly plan', el('small', { text: 'What we make for them every month' })),
      rec.plan.length ? el('div', { class: 'rec-plan' }, rec.plan.map(function (x, i) {
        return el('div', {}, shapeBox(x.shape), el('span', {}, el('b', { text: String(x.count) }), ' ' + plan.itemLabel(Object.assign({}, x, { count: 1 }))),
          el('button', { type: 'button', class: 'quiet x', 'aria-label': 'Remove ' + plan.itemLabel(x) + ' from the plan', text: '×', onclick: function () { remove(i); } }));
      })) : el('p', { class: 'empty', text: 'No plan yet. Pick what they get each month below, then press "Add to monthly plan".' }));
  }

  // ---------- Make something new ----------

  function option(on, text, press, shape) {
    return el('button', { type: 'button', class: 'rec-opt', 'aria-pressed': String(on), onclick: press }, shape ? shapeBox(shape) : null, text);
  }

  function makePanel(rec) {
    var months = plan.monthChoices(data().today);
    if (!ui.month) ui.month = months[1];
    var chosen = ui.platforms || rec.platforms;
    var now = item();
    var made = function (r) { return r.made ? 'Made ' + r.made + (r.made === 1 ? ' deliverable' : ' deliverables') + (r.skipped ? '. ' + r.skipped + ' already made this month, left alone.' : '.') : 'Nothing new. That is already made for ' + plan.monthLabel(ui.month) + '.'; };
    var create = function (items) { kit.change('makeRecurringWork', { id: rec.id, month: ui.month, items: items, platforms: chosen }, made); };
    var last = plan.lastItems(rec, ui.month, data());
    var month = el('input', { type: 'month', value: ui.month, min: '2020-01', max: '2099-12', 'aria-label': 'Month', onchange: function () { if (/^20\d\d-\d\d$/.test(this.value)) { ui.month = this.value; kit.redraw(); } } });
    return el('section', { class: 'panel rec-panel' },
      el('h2', {}, 'Make something new', el('small', { text: 'Creates a deliverable on ' + rec.client + ', ready to work' })),
      el('div', { class: 'rec-quick' },
        el('button', { type: 'button', disabled: !rec.plan.length, text: '+ ' + plan.monthLabel(ui.month) + ' plan (' + rec.plan.length + (rec.plan.length === 1 ? ' item)' : ' items)'), onclick: function () { create(rec.plan); } }),
        el('button', { type: 'button', disabled: !last.length, text: '+ Same as last month', onclick: function () { create(last); } })),
      el('div', { class: 'rec-make' },
        el('div', { class: 'rec-row' }, el('span', { text: 'Type' }), el('div', { class: 'rec-opts' }, TYPES.map(function (t) {
          return option(ui.type === t[0] && ui.adLength === t[1], t[2], function () { ui.type = t[0]; ui.adLength = t[1]; kit.redraw(); });
        }))),
        el('div', { class: 'rec-row' }, el('span', { text: 'Shape' }), el('div', { class: 'rec-opts' }, SHAPES.map(function (s) {
          return option(ui.shape === s[0], s[2], function () { ui.shape = s[0]; kit.redraw(); }, s[0]);
        }))),
        ui.type === 'motion' ? el('div', { class: 'rec-row' }, el('span', { text: 'Length' }), el('div', { class: 'rec-opts' }, MOTION_LENGTHS.map(function (l) {
          return option(ui.length === l, l, function () { ui.length = l; kit.redraw(); });
        }), el('input', { class: 'rec-sec', type: 'number', min: 1, max: 600, step: 1, placeholder: 'Other, in seconds', 'aria-label': 'Length in seconds',
          onchange: function () { if (this.value) { ui.length = Number(this.value) + ' sec'; kit.redraw(); } } }))) : null,
        el('div', { class: 'rec-row' }, el('span', { text: 'For' }), el('div', { class: 'rec-opts' },
          months.map(function (m) { return option(ui.month === m && !ui.another, plan.monthLabel(m), function () { ui.month = m; ui.another = false; kit.redraw(); }); }),
          ui.another ? month : option(false, 'Another month', function () { ui.another = true; kit.redraw(); }))),
        el('div', { class: 'rec-row' }, el('span', { text: 'Runs on' }), el('div', { class: 'rec-opts' }, COMMON.concat(rec.platforms.filter(function (n) { return COMMON.indexOf(n) < 0; })).map(function (name) {
          return option(chosen.indexOf(name) >= 0, name, function () { ui.platforms = chosen.indexOf(name) >= 0 ? chosen.filter(function (n) { return n !== name; }) : chosen.concat(name); kit.redraw(); });
        }))),
        el('div', { class: 'rec-go' }, el('span', { text: plan.summary(rec.client, ui.month, now) }),
          el('span', { class: 'rec-buttons' },
            el('button', { type: 'button', text: 'Add to monthly plan', onclick: function () {
              if (rec.plan.some(function (x) { return plan.keyOf(x) === plan.keyOf(now); })) return kit.say('That is already in the plan.', true);
              saveClient(rec, { plan: rec.plan.concat(now) }, 'Added to the monthly plan');
            } }),
            el('button', { type: 'button', class: 'primary', text: 'Create deliverable', onclick: function () { create([now]); } })))));
  }

  // ---------- Work by month ----------

  function workPanel(rec) {
    var groups = plan.monthGroups(rec, ui.month || plan.monthChoices(data().today)[1], data());
    var thisMonth = data().today.slice(0, 7);
    var body = groups.map(function (g) {
      var made = g.rows.filter(function (r) { return r.deliverable; }).length;
      return el('div', { class: 'rec-month' },
        el('h3', {}, plan.monthLabel(g.month), el('small', { text: made ? made + ' made' : 'not started' })),
        g.rows.map(function (r) {
          var d = r.deliverable, fill = plan.progress(d), delivered = d && d.at === 'Delivered';
          var bars = el('span', { class: 'rec-bars', 'aria-hidden': 'true' }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) {
            return el('s', { class: i < fill ? (delivered ? 'd' : i === fill - 1 ? 'n' : 'd') : '' });
          }));
          var open = d ? el('a', { class: 'button', href: '#p/' + rec.projectId, text: 'Open', 'aria-label': 'Open ' + rec.client }) :
            g.month >= thisMonth ? el('button', { type: 'button', text: 'Create', 'aria-label': 'Create ' + plan.itemLabel(r.item) + ' for ' + plan.monthLabel(g.month), onclick: function () {
              kit.change('makeRecurringWork', { id: rec.id, month: g.month, items: [r.item], platforms: r.platforms }, 'Created');
            } }) : el('span');
          return el('div', { class: 'rec-card' + (d ? '' : ' none') }, shapeBox(r.item.shape),
            el('div', { class: 'rec-what' }, el('b', { text: plan.itemLabel(r.item) }), el('em', { text: [r.item.shape].concat(r.platforms).join(' · ') })),
            bars, el('span', { class: 'rec-tag' + (delivered ? ' d' : d ? ' w' : ''), text: plan.standing(d) }), open);
        }));
    });
    return el('section', { class: 'panel rec-panel' },
      el('h2', {}, 'Work by month', el('small', { text: 'Each one is a normal deliverable and also shows on Priority' })), body);
  }

  // ---------- Campaign results ----------

  function numberBox(value, label) {
    return el('input', { inputmode: 'decimal', value: value === '' || value === undefined ? '' : String(value), 'aria-label': label, class: 'rec-num' });
  }

  // One window for results found in email, results typed in, and one row changed.
  function resultsWindow(rec, title, rows, saveText) {
    var list = el('div', { class: 'rec-review' }), lines = [];
    rows.forEach(function (r) {
      var include = el('input', { type: 'checkbox', checked: true, 'aria-label': 'Save this row' });
      var month = el('input', { type: 'month', value: r.month || '', 'aria-label': 'Month' });
      var platform = el('input', { list: 'rec-platforms', value: r.platform || '', maxlength: 30, 'aria-label': 'Platform' });
      var boxes = { spend: numberBox(r.spend, 'Spend'), impressions: numberBox(r.impressions, 'Impressions'), reach: numberBox(r.reach, 'Reach'), clicks: numberBox(r.clicks, 'Clicks') };
      var from = r.from ? el('p', { class: 'note', text: 'From ' + r.from + (r.emailOn ? ', ' + kit.shortDate(r.emailOn) : '') + '. Month taken from ' + r.monthFrom + '.' }) : null;
      list.appendChild(el('div', { class: 'rec-line' }, rows.length > 1 ? include : null,
        el('label', {}, 'Month', month), el('label', {}, 'Platform', platform),
        el('label', {}, 'Spend', boxes.spend), el('label', {}, 'Impressions', boxes.impressions), el('label', {}, 'Reach', boxes.reach), el('label', {}, 'Clicks', boxes.clicks), from));
      lines.push(function () {
        if (!include.checked) return null;
        return { id: r.id, month: month.value, platform: platform.value.trim(), spend: boxes.spend.value, impressions: boxes.impressions.value,
          reach: boxes.reach.value, clicks: boxes.clicks.value, emailId: r.emailId, emailLink: r.emailLink, emailOn: r.emailOn };
      });
    });
    var win = kit.window(title, saveText, [el('div', { class: 'wide-field' },
      el('p', { class: 'note', text: 'Check each number against the email. Blank means the email did not say. Nothing is saved until you press ' + saveText + '.' }), list,
      el('datalist', { id: 'rec-platforms' }, COMMON.map(function (n) { return el('option', { value: n }); })))], function () {
      var chosen = lines.map(function (read) { return read(); }).filter(Boolean);
      if (!chosen.length) return Promise.reject(new Error('Tick at least one row.'));
      return kit.api('saveCampaigns', { recurringId: rec.id, rows: chosen }).then(function (result) {
        return kit.refresh().then(function () {
          delete ui.found[rec.id];
          kit.closeWindow();
          kit.redraw();
          kit.say(result.saved ? 'Saved ' + result.saved + (result.saved === 1 ? ' row' : ' rows') + (result.kept ? '. ' + result.kept + ' kept as you set it.' : '') : result.kept ? 'Kept as you set it.' : 'Nothing saved.');
        });
      });
    });
    return win;
  }

  function checkMail(rec) {
    kit.say('Checking your email');
    kit.api('checkCampaignMail', { id: rec.id }).then(function (found) {
      if (!found.rows.length) { kit.say('No new results emails found for ' + rec.client + '.'); return; }
      ui.found[rec.id] = found.rows;
      kit.redraw();
      kit.say(found.rows.length + (found.rows.length === 1 ? ' results email found.' : ' results emails found.'));
    }).catch(function (error) { kit.say(error.message, true); });
  }

  function resultsPanel(rec) {
    var rows = data().recurring.campaigns.filter(function (c) { return c.recurringId === rec.id; })
      .sort(function (a, b) { return b.month.localeCompare(a.month) || a.platform.localeCompare(b.platform); });
    var widths = plan.bars(rows), found = ui.found[rec.id] || [];
    var heads = [['Month'], ['Platform'], ['Spend', 'n'], ['Impressions', 'n'], ['Reach', 'n'], ['Clicks', 'n'], ['Source'], ['']];
    var source = function (c) {
      if (c.source === 'email' && c.emailLink) return el('a', { href: c.emailLink, target: '_blank', rel: 'noopener noreferrer', text: 'Email' + (c.emailOn ? ' ' + kit.shortDate(c.emailOn) : '') + (c.edited ? ', edited' : '') });
      return el('span', { text: (c.source === 'email' ? 'Email' : 'By hand') + (c.edited ? ', edited' : '') });
    };
    var table = rows.length ? el('table', { class: 'rec-table' }, el('thead', {}, el('tr', {}, heads.map(function (h) { return el('th', { class: h[1] || '', text: h[0] }); }))),
      el('tbody', {}, rows.map(function (c, i) {
        return el('tr', {}, el('td', { text: plan.monthLabel(c.month) }), el('td', { text: c.platform }), el('td', { class: 'n', text: plan.money(c.spend) }),
          el('td', { class: 'n' }, plan.count(c.impressions), widths[i] ? el('i', { class: 'bar', style: 'width:' + Math.round(widths[i] * .8) + 'px' }) : null),
          el('td', { class: 'n', text: plan.count(c.reach) }), el('td', { class: 'n', text: plan.count(c.clicks) }), el('td', { class: 'src' }, source(c)),
          el('td', { class: 'acts' },
            el('button', { type: 'button', class: 'quiet', text: 'Edit', 'aria-label': 'Edit ' + plan.monthLabel(c.month) + ' ' + c.platform, onclick: function () { resultsWindow(rec, 'Edit results', [c], 'Save'); } }),
            el('button', { type: 'button', class: 'quiet', text: 'Remove', 'aria-label': 'Remove ' + plan.monthLabel(c.month) + ' ' + c.platform, onclick: function () {
              if (window.confirm('Remove the ' + plan.monthLabel(c.month) + ' ' + c.platform + ' results? This cannot be undone.')) kit.change('removeCampaign', { id: c.id }, 'Removed');
            } })));
      }))) : el('p', { class: 'empty', text: 'No results saved yet. Check your email, or add a month by hand.' });
    return el('section', { class: 'panel rec-panel' },
      el('h2', {}, 'Campaign results', el('small', { text: 'From the confirmation emails in your inbox' })),
      el('div', { class: 'rec-found' + (found.length ? '' : ' quiet') },
        el('p', {}, found.length ? el('b', { text: found.length + (found.length === 1 ? ' new results email found' : ' new results emails found') }) : 'Reads only emails that mention ' + rec.client + '. You review the numbers before anything is saved.',
          found.length ? ' about ' + rec.client + '. Review the numbers before they are saved.' : ''),
        found.length ? el('button', { type: 'button', class: 'primary', text: 'Review', onclick: function () { resultsWindow(rec, 'Results found for ' + rec.client, found, 'Save results'); } }) : null,
        el('button', { type: 'button', text: 'Check email', onclick: function () { checkMail(rec); } }),
        el('button', { type: 'button', text: 'Add by hand', onclick: function () {
          resultsWindow(rec, 'Add results', [{ month: plan.monthChoices(data().today)[0], platform: rec.platforms[0] || '', spend: '', impressions: '', reach: '', clicks: '' }], 'Save');
        } })),
      el('div', { class: 'rec-scroll' }, table),
      el('p', { class: 'src', text: 'Each row links back to its email. Numbers you correct by hand stay as you set them.' }));
  }

  // ---------- Adding a client ----------

  function addWindow() {
    var d = data(), rec = d.recurring.clients;
    var taken = {};
    rec.forEach(function (r) { taken[r.projectId] = true; });
    var jobs = d.projects.concat(d.prospects).filter(function (p) { return p.company === 'VD' && !taken[p.id]; });
    var seen = {}, choices = jobs.filter(function (p) { return seen[p.client] ? false : (seen[p.client] = true); });
    var pick = el('select', { 'aria-label': 'Client' }, el('option', { value: '', text: 'New client' }), choices.map(function (p) { return el('option', { value: p.id, text: p.client }); }));
    var name = el('input', { maxlength: 80, placeholder: 'Client name', 'aria-label': 'New client name' });
    var what = el('input', { maxlength: 60, value: 'Broadcasting', 'aria-label': 'What we do for them' });
    var boxes = COMMON.map(function (n) { return [n, el('input', { type: 'checkbox', checked: n === 'Meta' })]; });
    pick.addEventListener('change', function () { name.hidden = !!pick.value; });
    var win = kit.window('Add recurring client', 'Add client', [el('div', { class: 'wide-field rec-add' },
      el('label', {}, 'Client', pick), el('label', {}, 'Name', name), el('label', {}, 'What we do for them', what),
      el('p', { class: 'label', text: 'Runs on' }), el('div', { class: 'rec-chips' }, boxes.map(function (b) { return el('label', { class: 'tick' }, b[1], b[0]); })),
      el('p', { class: 'note', text: 'Only Video Dept. clients can be recurring. A new name starts a Video Dept. project for them.' }))], function () {
      var request = { what: what.value.trim(), platforms: boxes.filter(function (b) { return b[1].checked; }).map(function (b) { return b[0]; }) };
      if (pick.value) request.projectId = pick.value; else request.client = name.value.trim();
      return kit.api('saveRecurring', request).then(function (made) {
        return kit.refresh().then(function () { ui.picked = made.id; kit.closeWindow(); kit.redraw(); kit.say('Added'); });
      });
    });
    return win;
  }

  // ---------- The end-of-month question, shown on Priority and on this page ----------

  var SNOOZE = 'vd.rec.snooze';
  function snoozed() { try { return JSON.parse(localStorage.getItem(SNOOZE) || '{}'); } catch (error) { return {}; } }

  function banner() {
    var d = data();
    var mine = plan.nudges(d, d.today).filter(function (n) { return snoozed()[n.rec.id + n.month] !== d.today; });
    if (!mine.length) return null;
    return el('section', { class: 'rec-nudge', role: 'status' }, mine.map(function (n) {
      var name = plan.monthLabel(n.month), what = n.items.length + (n.items.length === 1 ? ' item' : ' items');
      return el('div', {}, el('p', {}, el('b', { text: n.rec.client + ': ' }), 'Create ' + name + '? ' + what + ' from the monthly plan.'),
        el('button', { type: 'button', class: 'primary', text: 'Create ' + name, 'aria-label': 'Create ' + name + ' for ' + n.rec.client, onclick: function () {
          kit.change('makeRecurringWork', { id: n.rec.id, month: n.month, items: n.items, platforms: n.rec.platforms }, 'Made ' + what + ' for ' + name);
        } }),
        el('button', { type: 'button', text: 'Not now', 'aria-label': 'Ask again tomorrow about ' + n.rec.client, onclick: function () {
          var all = snoozed();
          all[n.rec.id + n.month] = d.today;
          try { localStorage.setItem(SNOOZE, JSON.stringify(all)); } catch (error) { /* it asks again next time */ }
          kit.redraw();
        } }));
    }));
  }

  // ---------- The page ----------

  function show() {
    var d = data();
    if (!d.recurring) return kit.page('Recurring', '', el('p', { class: 'empty', text: 'This page needs the latest version of the script. Deploy it, then reload.' }));
    var list = d.recurring.clients, rec = current();
    if (rec) ui.picked = rec.id;
    var side = el('div', { class: 'rec-side' }, list.map(function (r) {
      var summary = [r.what].concat(r.platforms.join(', ') || []).concat(r.plan.length ? r.plan.reduce(function (n, x) { return n + x.count; }, 0) + ' a month' : []).filter(Boolean).join(' · ');
      return el('button', { type: 'button', class: 'who', 'aria-pressed': String(rec && r.id === rec.id), onclick: function () { ui.picked = r.id; ui.platforms = null; kit.redraw(); } },
        el('b', { text: r.client }), el('small', { text: summary }));
    }), el('button', { type: 'button', class: 'primary', text: 'Add recurring client', onclick: addWindow }));
    var main = rec ? el('div', { class: 'rec-main' }, banner(),
      el('div', { class: 'rec-head' }, el('h2', { text: rec.client }), el('i', { class: 'vd', text: 'Video Dept.' }), el('a', { class: 'button', href: '#p/' + rec.projectId, text: 'Open project' })),
      platformsPanel(rec), planPanel(rec), makePanel(rec), workPanel(rec), resultsPanel(rec))
      : el('div', { class: 'rec-main' }, el('p', { class: 'empty', text: 'No recurring clients yet. Add one, such as a client you broadcast for every month.' }));
    kit.page('Recurring', 'Clients whose work repeats every month', el('div', { class: 'rec-grid' }, side, main));
  }

  return { show: show, banner: banner };
};
