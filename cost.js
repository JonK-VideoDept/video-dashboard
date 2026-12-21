// The cost calculator. Lines and prices come from Jon's costing template each time; none are kept here.
window.VDCost = function (kit) {
  var el = kit.el, api = kit.api, say = kit.say, data = kit.data;
  var template = null, quote = null; // kept while moving around the dashboard, so nothing typed is lost

  function money(n) { return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function number(value) { var n = Number(value); return isFinite(n) && n > 0 ? n : 0; }

  function fresh() {
    quote = { client: '', url: '', extras: [], lines: template.lines.map(function (l) {
      return { row: l.row, name: l.name, on: l.on, hours: l.hours };
    }) };
  }

  function totals() {
    var hours = quote.lines.reduce(function (sum, l) { return sum + (l.on ? number(l.hours) : 0); }, 0);
    var passed = quote.extras.reduce(function (sum, x) { return sum + number(x.cost); }, 0);
    var total = hours * template.rate + passed;
    return { hours: Math.round(hours * 100) / 100, work: hours * template.rate, passed: passed, total: total, taxed: total * template.tax };
  }

  function draw(box) {
    var sum = el('div', { class: 'quote-sum', 'aria-live': 'polite' });
    function add() {
      var t = totals();
      var line = function (name, value, big) {
        return el('p', { class: big ? 'big' : '' }, el('span', { text: name }), el('b', { text: value }));
      };
      sum.replaceChildren(
        line(t.hours + ' hours at ' + money(template.rate), money(t.work)),
        line('Pass through costs', money(t.passed)),
        line('Total', money(t.total), true),
        line('Total with tax', money(t.taxed), true));
    }
    // A sheet already made no longer matches once something changes.
    function changed() { quote.url = ''; made(); add(); }

    var client = el('input', { value: quote.client, maxlength: 80, list: 'cost-clients', placeholder: 'Client name',
      oninput: function () { quote.client = this.value; changed(); } });
    var names = data().projects.concat(data().prospects).map(function (p) { return p.client; })
      .filter(function (c, i, all) { return c && all.indexOf(c) === i; }).sort();

    var lines = el('ul', { class: 'quote-lines' }, quote.lines.map(function (l) {
      var hours = el('input', { type: 'number', min: 0, max: 1000, step: 0.25, value: l.hours || '', placeholder: '0',
        'aria-label': 'Hours for ' + l.name, oninput: function () {
          l.hours = this.value;
          if (number(this.value) && !l.on) { l.on = tick.checked = true; row.classList.remove('off'); }
          changed();
        } });
      var tick = el('input', { type: 'checkbox', checked: l.on, onchange: function () {
        l.on = this.checked;
        row.classList.toggle('off', !l.on);
        changed();
      } });
      var row = el('li', { class: (/^-/.test(l.name) ? 'sub' : '') + (l.on ? '' : ' off') },
        el('label', {}, tick, el('span', { text: l.name.replace(/^-\s*/, '') })), hours);
      return row;
    }));

    var extras = el('div', {});
    var more = el('button', { type: 'button', text: 'Add a pass through cost', onclick: function () {
      quote.extras.push({ name: '', cost: '' });
      drawExtras();
      extras.lastChild.querySelector('input').focus();
      changed();
    } });
    function drawExtras() {
      extras.replaceChildren.apply(extras, quote.extras.map(function (x, i) {
        return el('div', { class: 'quote-extra' },
          el('input', { value: x.name, maxlength: 120, placeholder: 'What it is, such as drone operator', 'aria-label': 'Cost description',
            oninput: function () { x.name = this.value; changed(); } }),
          el('input', { type: 'number', min: 0, step: 0.01, value: x.cost, placeholder: '$', 'aria-label': 'Cost in dollars',
            oninput: function () { x.cost = this.value; changed(); } }),
          el('button', { type: 'button', class: 'quiet', text: '×', 'aria-label': 'Remove this cost', onclick: function () {
            quote.extras.splice(i, 1);
            drawExtras();
            changed();
          } }));
      }));
      more.hidden = quote.extras.length >= template.extras;
    }

    var out = el('div', { class: 'quote-out' });
    function made() {
      var make = el('button', { type: 'button', class: 'primary', text: 'Make the sheet', onclick: function () {
        if (!quote.client.trim()) { client.focus(); return say('Type the client name first.', true); }
        make.disabled = true;
        api('makeCosting', { client: quote.client,
          lines: quote.lines.filter(function (l) { return l.on; }).map(function (l) { return { row: l.row, hours: number(l.hours) }; }),
          extras: quote.extras.filter(function (x) { return x.name.trim() || number(x.cost); })
            .map(function (x) { return { name: x.name.trim() || 'Pass through cost', cost: number(x.cost) }; })
        }).then(function (result) {
          quote.url = result.url;
          made();
          say('Sheet ready');
        }).catch(function (error) { make.disabled = false; say(error.message, true); });
      } });
      out.replaceChildren(
        quote.url ? el('a', { class: 'button primary', href: /^https:\/\//.test(quote.url) ? quote.url : '#', target: '_blank', rel: 'noopener noreferrer', text: 'Open the sheet' }) : make,
        el('button', { type: 'button', text: 'Start over', onclick: function () {
          if (!window.confirm('Clear this costing and start over?')) return;
          fresh();
          draw(box);
        } }));
    }

    drawExtras();
    made();
    add();
    box.replaceChildren(
      el('div', { class: 'quote' },
        el('section', { class: 'panel' },
          el('label', { class: 'quote-client' }, 'Client', client),
          el('datalist', { id: 'cost-clients' }, names.map(function (n) { return el('option', { value: n }); })),
          el('div', { class: 'quote-head' }, el('span', { text: 'What is included' }), el('span', { text: 'Hours' })),
          lines,
          el('h2', { text: 'Pass through costs' }), extras, more),
        el('aside', { class: 'panel' }, sum, out)));
  }

  function show() {
    var box = el('div', {});
    kit.page('Cost a deliverable', 'Video Dept. rates, from your costing template', box);
    if (template) return draw(box);
    box.replaceChildren(el('p', { class: 'empty', text: 'Reading your costing template' }));
    api('getCosting').then(function (found) {
      template = found;
      fresh();
      draw(box);
    }).catch(function (error) {
      box.replaceChildren(el('p', { class: 'problem', text: error.message }), el('button', { type: 'button', class: 'primary', text: 'Try again', onclick: show }));
    });
  }

  return { show: show };
};
