// The Invoices page: every contract and its invoices, the cash ahead, and one month at a time.
// VDMoneyModel only works things out from the data; VDMoneyPage draws it. All text goes on screen with textContent.
(function () {
  // Months before this were never tracked here, so nothing in them is reported as missed.
  var SINCE = '2026-12', LATE_DAYS = 30, AHEAD = 6;

  function addMonths(key, n) {
    var y = Number(key.slice(0, 4)), m = Number(key.slice(5, 7)) - 1 + n;
    return (y + Math.floor(m / 12)) + '-' + ('0' + (((m % 12) + 12) % 12 + 1)).slice(-2);
  }
  function days(from, to) { return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000); }
  function total(list) { return Math.round(list.reduce(function (n, i) { return n + i.amount; }, 0) * 100) / 100; }

  function state(raw, date, on, today) {
    if (raw === 'paid') return 'paid';
    if (raw === 'invoiced') return on && days(on, today) > LATE_DAYS ? 'over' : 'sent';
    if (raw === 'due') return 'miss';
    if (!date) return 'undated';
    return date <= today ? 'miss' : 'sched';
  }

  function monthlyInvoices(c, lines, today) {
    var from = String(c.starts || c.signedOn || SINCE).slice(0, 7), to = addMonths(today.slice(0, 7), AHEAD - 1);
    if (from < SINCE) from = SINCE;
    if (c.ends && c.ends.slice(0, 7) < to) to = c.ends.slice(0, 7);
    var marked = {}, keys = [];
    lines.forEach(function (l) { marked[l.name] = l; });
    for (var key = from; key <= to; key = addMonths(key, 1)) keys.push(key);
    Object.keys(marked).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    var day = ('0' + Math.min(Number(String(c.starts || '').slice(8, 10)) || 1, 28)).slice(-2);
    return keys.sort().map(function (k) {
      var l = marked[k] || {}, date = k + '-' + day;
      return { key: k, name: k, amount: l.amount || c.monthly, date: date, on: l.on || '', state: state(l.state, date, l.on, today), by: 'contract' };
    });
  }

  function lineInvoices(lines, today) {
    return lines.map(function (l) {
      return { key: l.name, name: l.name, amount: l.amount, date: l.date || '', on: l.on || '', state: state(l.state, l.date, l.on, today), by: 'contract' };
    });
  }

  function billInvoices(bill, today) {
    return bill.phases.map(function (p, i) {
      var on = p.paidOn || p.invoicedOn || '';
      var at = state(p.state === 'later' ? '' : p.state, '', on, today);
      return { key: p.name, name: p.name, amount: Number(p.amount) || 0, on: on, state: at, date: on || (at === 'miss' ? today : ''), by: 'phase', billId: bill.id, index: i };
    });
  }

  // ---------- FreshBooks invoices matched to payment lines. Worked out on the page; nothing is changed in either place. ----------

  // An unmarked line only takes an invoice made near or after the signing, or recently when there is no contract.
  var BEFORE_SIGNING = 30, NO_CONTRACT = 120, MARKED = 400;

  function words(name) {
    return String(name || '').toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/^the /, '').replace(/( (llc|inc|co|ltd))+$/, '');
  }
  // The same name, or one is the start of the other: at least two words, so "Geauga" alone matches nobody.
  function sameClient(a, b) {
    a = words(a); b = words(b);
    var short = a.length < b.length ? a : b, long = a.length < b.length ? b : a;
    return !!short && (short === long || (short.indexOf(' ') > 0 && long.indexOf(short + ' ') === 0));
  }

  // Lines marked paid choose first, then lines marked invoiced, then the rest by date. Each takes the oldest that fits.
  function match(targets, books, unlinked, today) {
    var left = books.slice().sort(function (a, b) { return String(a.created).localeCompare(String(b.created)); });
    var rank = function (t) { return t.raw === 'paid' ? 0 : t.raw === 'invoiced' ? 1 : 2; };
    targets.slice().sort(function (a, b) { return rank(a) - rank(b) || String(a.invoice.date || '9').localeCompare(String(b.invoice.date || '9')); }).forEach(function (t) {
      var i = t.invoice, month = /^\d{4}-\d{2}$/.test(i.key) ? i.key : '';
      var fits = left.filter(function (f) {
        if (Math.abs(f.amount - i.amount) > 0.005 || !sameClient(f.client, t.client)) return false;
        if (unlinked.indexOf(t.ref + '|' + f.number) >= 0) return false;
        if (month) return f.created.slice(0, 7) === month;
        var from = t.raw ? MARKED : t.signed ? days(t.signed, today) + BEFORE_SIGNING : NO_CONTRACT;
        return days(f.created, today) <= from;
      });
      var real = fits.filter(function (f) { return t.raw === 'paid' ? f.state === 'paid' : f.state !== 'draft'; })[0];
      var draft = fits.filter(function (f) { return f.state === 'draft'; })[0];
      if (!real) {
        if (draft && !t.raw) { i.draft = draft.number; left.splice(left.indexOf(draft), 1); }
        return;
      }
      left.splice(left.indexOf(real), 1);
      i.fb = real.number;
      i.ref = t.ref;
      i.state = real.state === 'paid' ? 'paid' : real.state === 'over' ? 'over' : 'sent';
      i.on = real.state === 'paid' ? real.paidOn || real.created : real.created;
      i.date = i.date || i.on;
    });
    return left;
  }

  function summed(card) {
    var list = card.invoices;
    card.paid = total(list.filter(function (i) { return i.state === 'paid'; }));
    card.waiting = total(list.filter(function (i) { return i.state === 'sent' || i.state === 'over'; }));
    card.value = card.value || total(list);
    card.toBill = Math.max(0, Math.round((card.value - card.paid - card.waiting) * 100) / 100);
    card.problem = ['over', 'miss'].filter(function (s) { return list.some(function (i) { return i.state === s; }); })[0] || '';
    return card;
  }

  window.VDMoneyModel = function (data) {
    var today = data.today, terms = data.contractTerms || {}, settings = data.settings || {};
    var people = {}, work = {};
    (data.projects || []).concat(data.prospects || [], data.archived || []).forEach(function (p) { people[p.id] = p; });
    (data.deliverables || []).forEach(function (d) { work[d.id] = d; });
    var bills = (data.billing || []).map(function (b) {
      var projects = b.deliverableIds.map(function (id) { return work[id] && work[id].projectId; }).filter(Boolean);
      return { bill: b, projects: projects };
    });
    var used = [];

    var hand = (data.contracts || []).map(function (c) {
      var lines = terms[c.id] || [];
      return ({ id: c.id, kind: 'hand', row: c, name: c.name, sub: c.once ? 'One-time contract' : 'Monthly contract',
        monthly: c.once ? 0 : c.monthly, value: c.once ? c.monthly : 0, link: c.link || '', needsTerms: c.once && !lines.length,
        invoices: c.once ? lineInvoices(lines, today) : monthlyInvoices(c, lines, today) });
    });

    var signed = (data.pandadocs || []).filter(function (r) { return r.status === 'signed'; })
      .sort(function (a, b) { return String(b.completedOn || '').localeCompare(String(a.completedOn || '')); })
      .map(function (r) {
        var lines = terms[r.docId] || [];
        var mine = bills.filter(function (b) { return r.projectId && b.projects.indexOf(r.projectId) >= 0 && used.indexOf(b) < 0; });
        // A contract with its own terms is the whole story: the phases on its deliverables are the same money.
        used = used.concat(mine);
        var invoices = lines.length ? lineInvoices(lines, today)
          : mine.reduce(function (all, b) { return all.concat(billInvoices(b.bill, today)); }, []);
        return ({ id: r.docId, kind: 'panda', row: r, name: r.client || r.name, sub: r.name, monthly: 0, value: Number(r.total) || 0,
          link: r.link, needsTerms: !lines.length && !mine.length, usesPhases: !lines.length && !!mine.length, invoices: invoices });
      });

    var extra = bills.filter(function (b) { return used.indexOf(b) < 0 && b.projects.length; }).map(function (b) {
      var client = (people[b.projects[0]] || {}).client || '';
      return { id: b.bill.id, client: client, invoices: billInvoices(b.bill, today) };
    });

    var cards = hand.concat(signed), rows = [];
    var books = (data.freshbooks || {}).invoices || [], unlinked = [];
    try { unlinked = JSON.parse(settings.moneyUnlinked || '[]'); } catch (error) { unlinked = []; }
    var rawOf = function (owner, i) {
      if (i.by === 'phase') {
        var phase = (data.billing || []).filter(function (b) { return b.id === i.billId; })[0].phases[i.index];
        return phase.state === 'paid' || phase.state === 'invoiced' ? phase.state : '';
      }
      var line = (terms[owner] || []).filter(function (l) { return l.name === i.key; })[0];
      return line && line.state || '';
    };
    var targets = [];
    var aim = function (owner, client, signedOn, i) {
      targets.push({ invoice: i, client: client, signed: signedOn, raw: rawOf(owner, i), ref: (i.by === 'phase' ? i.billId : owner) + ':' + i.key });
    };
    cards.forEach(function (c) { c.invoices.forEach(function (i) { aim(c.id, c.name, c.row.completedOn || c.row.signedOn || '', i); }); });
    extra.forEach(function (b) { b.invoices.forEach(function (i) { aim(b.id, b.client, '', i); }); });
    var unmatched = match(targets, books, unlinked, today);
    cards.forEach(summed);
    cards.forEach(function (c) { c.invoices.forEach(function (i) { rows.push({ card: c, client: c.name, invoice: i }); }); });
    extra.forEach(function (b) { b.invoices.forEach(function (i) { rows.push({ card: null, client: b.client, invoice: i }); }); });
    // Still owed in FreshBooks but on no payment line: it is money expected all the same.
    unmatched.forEach(function (f) {
      if (f.state !== 'open' && f.state !== 'over') return;
      rows.push({ card: null, client: f.client, invoice: { key: 'fb' + f.number, name: f.client, amount: f.owed, date: f.due || f.created, on: f.created,
        state: f.state === 'over' ? 'over' : 'sent', by: 'freshbooks', fb: f.number } });
    });

    var costs = { payroll: Number(settings.moneyPayroll) || 0, overhead: Number(settings.moneyOverhead) || 0, work: Number(settings.moneyWork) || 0, bank: Number(settings.moneyBank) || 0 };
    var spend = costs.payroll + costs.overhead + costs.work, now = today.slice(0, 7);
    var maybe = (data.pandadocs || []).filter(function (r) { return r.status === 'sent' || r.status === 'viewed'; })
      .reduce(function (n, r) { return n + (Number(r.total) || 0); }, 0);
    var run = costs.bank, months = [];
    for (var m = 0; m < AHEAD; m++) {
      var key = addMonths(now, m);
      // A paid invoice is dated by the day it was paid. Anything late still has to arrive, so it sits in this month.
      var here = rows.filter(function (r) {
        var i = r.invoice, when = (i.state === 'paid' ? i.on || i.date : i.date).slice(0, 7);
        return when === key || (m === 0 && when && when < now && i.state !== 'paid');
      });
      var moneyIn = total(here.map(function (r) { return r.invoice; }));
      run += total(here.map(function (r) { return r.invoice; }).filter(function (i) { return i.state !== 'paid'; })) - (m ? spend : 0);
      months.push({ key: key, rows: here, moneyIn: moneyIn, left: moneyIn - spend, cash: run, cashMaybe: run + (m ? maybe : 0) });
    }
    return { contracts: cards, extra: extra, months: months, costs: costs, maybe: maybe };
  };
})();

window.VDMoneyPage = function (kit) {
  var el = kit.el, at = 0, open = '', withMaybe = false;
  var SAID = { paid: 'Paid', sent: 'Invoiced', over: 'Overdue', miss: 'Not invoiced', sched: 'Scheduled', undated: 'No date yet' };
  var data = function () { return kit.data(); };
  function money(n) {
    var size = Math.abs(n);
    return (n < 0 ? '−$' : '$') + size.toLocaleString('en-US', { minimumFractionDigits: size % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  function day(date) { return date ? new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; }
  function monthName(key, long) { return new Date(key + '-15T12:00:00').toLocaleDateString('en-US', long ? { month: 'long', year: 'numeric' } : { month: 'short' }); }
  function mark(state) { return el('span', { class: 'inv inv-' + state, text: SAID[state] }); }
  function link(href, text) { return el('a', { class: 'button', href: href, target: '_blank', rel: 'noopener noreferrer', text: text }); }
  function button(text, act, primary) { return el('button', { type: 'button', class: primary ? 'primary' : '', text: text, onclick: act }); }

  function after(said) {
    return function () { return kit.refresh().then(function () { kit.redraw(); kit.say(said); }); };
  }

  // A payment on deliverables is marked where it lives; a contract's own invoices are marked here.
  function set(card, i, state) {
    var call = i.by === 'phase' ? kit.api('setPhase', { billId: i.billId, index: i.index, state: state })
      : kit.api('markInvoice', { id: card.id, key: i.key, state: state });
    call.then(after('Saved')).catch(function (error) { kit.say(error.message, true); });
  }

  // A matched payment follows FreshBooks, so the only thing to do here is to say the match is wrong.
  function actions(card, i) {
    if (i.by === 'freshbooks') return [];
    if (i.fb) return [button('Not this invoice', function () {
      kit.api('saveMoney', { unlink: i.ref + '|' + i.fb }).then(after('Unlinked')).catch(function (error) { kit.say(error.message, true); });
    })];
    if (i.state === 'paid') return [button('Undo', function () { set(card, i, 'invoiced'); })];
    if (i.state === 'sent' || i.state === 'over') return [button('Mark paid', function () { set(card, i, 'paid'); }, true), button('Undo', function () { set(card, i, ''); })];
    return [button('Mark invoiced', function () { set(card, i, 'invoiced'); })];
  }

  function invoiceRow(card, i, who) {
    var when = i.state === 'paid' && i.on ? 'Paid ' + day(i.on) : i.state === 'sent' || i.state === 'over' ? 'Invoiced ' + day(i.on) : day(i.date);
    if (i.fb) when += (when ? ', ' : '') + 'FreshBooks No. ' + i.fb;
    if (i.draft) when += (when ? ', ' : '') + 'draft in FreshBooks, No. ' + i.draft;
    return el('div', { class: 'invoice' }, mark(i.state),
      el('span', { class: 'what' }, el('b', { text: who || (i.key.length === 7 && i.key.charAt(4) === '-' ? monthName(i.key, true) : i.name) }), el('small', { text: when })),
      el('b', { class: 'amount', text: i.amount ? money(i.amount) : 'Amount not set' }),
      el('span', { class: 'links' }, actions(card, i)));
  }

  // The payments agreed for a contract billed in one go or in parts.
  function termsWindow(card) {
    var was = card.usesPhases ? [] : card.invoices;
    var count = Math.max(6, was.length), value = card.value || 0;
    var rows = [];
    for (var n = 0; n < count; n++) {
      var i = was[n] || {};
      var name = el('input', { value: i.name || '', maxlength: 40, placeholder: 'Payment', 'aria-label': 'Payment ' + (n + 1) + ' name' });
      var amount = el('input', { value: i.amount ? String(i.amount) : '', inputmode: 'decimal', placeholder: 'Amount', 'aria-label': 'Payment ' + (n + 1) + ' amount' });
      var date = el('input', { type: 'date', value: i.date || '', 'aria-label': 'Payment ' + (n + 1) + ' date' });
      rows.push({ name: name, amount: amount, date: date, node: el('div', { class: 'term-row' }, name, amount, date) });
    }
    var fill = function (parts) {
      var left = value;
      rows.forEach(function (r, n) {
        var part = parts[n];
        var share = !part || !value ? '' : n === parts.length - 1 ? Math.round(left * 100) / 100 : Math.round(value * part[1]) / 100;
        left -= share || 0;
        r.name.value = part ? part[0] : '';
        r.amount.value = share === '' ? '' : String(share);
        if (!part) r.date.value = '';
      });
    };
    kit.window(card.name + ': billing terms', 'Save', [el('div', { class: 'wide-field' },
      el('p', { class: 'note', text: (value ? 'The agreement is for ' + money(value) + '. ' : '') + 'One line for each invoice. Leave the date empty if it is not known yet.' }),
      el('div', { class: 'actions' }, button('All at once', function () { fill([['Full amount', 100]]); }),
        button('Half and half', function () { fill([['Signing', 50], ['Delivery', 50]]); }),
        button('In thirds', function () { fill([['Signing', 33], ['Shoot', 33], ['Delivery', 34]]); })),
      rows.map(function (r) { return r.node; }))], function () {
      var lines = rows.filter(function (r) { return r.name.value.trim() || r.amount.value.trim(); })
        .map(function (r) { return { name: r.name.value, amount: r.amount.value, date: r.date.value }; });
      return kit.api('saveTerms', { id: card.id, lines: lines }).then(function () {
        return kit.refresh().then(function () { kit.closeWindow(); kit.redraw(); kit.say('Saved'); });
      });
    });
  }

  function contractCard(card) {
    var r = card.row, shown = open === card.id;
    var price = card.monthly ? money(card.monthly) + ' a month' : card.value ? money(card.value) + (card.kind === 'hand' ? ' one time' : '') : 'Amount not found';
    var meta = el('div', { class: 'meta' }, el('span', { class: 'tag ok', text: price }),
      r.signedOn || r.completedOn ? el('span', { text: 'Signed ' + day(r.signedOn || r.completedOn) }) : null,
      r.starts ? el('span', { text: day(r.starts) + ' to ' + (r.ends ? day(r.ends) : 'no end date') }) : null,
      el('span', { text: 'Paid ' + money(card.paid) }), el('span', { text: 'Unpaid ' + money(card.waiting) }), el('span', { text: 'To bill ' + money(card.toBill) }),
      card.problem ? mark(card.problem) : null,
      card.needsTerms ? el('span', { class: 'inv inv-miss', text: 'Billing terms not set' }) : null,
      card.kind === 'panda' ? el('span', { class: 'tag' + (r.billed ? ' ok' : ''), text: r.billed ? 'Billing emailed' : 'Billing not emailed' }) : null,
      card.kind === 'panda' ? el('span', { class: 'tag' + (kit.panda.setUp(r) ? ' ok' : ''), text: kit.panda.setUp(r) ? 'Client set up' : 'Client not set up' }) : null);
    var links = el('div', { class: 'links' },
      card.kind === 'panda' ? [kit.panda.pdfPart(r, r.fileLink), link(r.link, 'Open in PandaDoc'),
        r.projectId ? el('a', { class: 'button', href: '#p/' + r.projectId, text: 'Open client' }) : null,
        !r.billed ? button('Email billing', function () { kit.panda.billWindow(r); }) : null]
        : [card.link ? link(card.link, 'Open agreement') : null, button('Edit', function () { kit.panda.contractWindow(r); })],
      card.monthly ? null : button('Billing terms', function () { termsWindow(card); }, card.needsTerms),
      card.invoices.length ? el('button', { type: 'button', 'aria-expanded': String(shown), text: shown ? 'Hide invoices' : 'Invoices', onclick: function () { open = shown ? '' : card.id; kit.redraw(); } }) : null);
    return el('div', { class: 'contract money' },
      el('div', { class: 'who' }, el('b', { text: card.name }), el('small', { text: card.sub + (card.usesPhases ? ', billed by the payment phases on its deliverables' : '') })),
      meta, links,
      shown ? el('div', { class: 'invoices' }, card.invoices.map(function (i) { return invoiceRow(card, i); })) : null);
  }

  function costForm(costs) {
    var fields = [['bank', 'In the bank today'], ['payroll', 'Payroll each month'], ['work', 'Cost of the work each month'], ['overhead', 'Overhead each month']].map(function (f) {
      var input = el('input', { type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: costs[f[0]] ? String(costs[f[0]]) : '' });
      return { key: f[0], input: input, node: el('label', {}, f[1], input) };
    });
    return el('form', { class: 'money-card costs', onsubmit: function (event) {
      event.preventDefault();
      var sent = {};
      fields.forEach(function (f) { sent[f.key] = f.input.value; });
      kit.api('saveMoney', sent).then(after('Saved')).catch(function (error) { kit.say(error.message, true); });
    } }, fields.map(function (f) { return f.node; }), el('button', { type: 'submit', text: 'Save' }));
  }

  function chart(model, pick) {
    var NS = 'http://www.w3.org/2000/svg';
    var mk = function (tag, attrs, text) {
      var node = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
      if (text) node.textContent = text;
      return node;
    };
    var line = model.months.map(function (m) { return withMaybe ? m.cashMaybe : m.cash; });
    var floor = model.costs.payroll + model.costs.overhead;
    var max = Math.max.apply(null, line.concat(floor, 1)) * 1.15, min = Math.min.apply(null, line.concat(0));
    var x = function (m) { return 75 + m * 150; }, y = function (v) { return 270 - (v - min) / (max - min) * 235; };
    var svg = mk('svg', { viewBox: '0 0 900 310', class: 'cash', role: 'img', 'aria-label': 'Cash expected at the end of each month' });
    svg.appendChild(mk('rect', { x: x(at) - 60, y: 10, width: 120, height: 296, class: 'picked' }));
    svg.appendChild(mk('line', { x1: 30, x2: 870, y1: y(0), y2: y(0), class: 'axis' }));
    if (floor) {
      svg.appendChild(mk('line', { x1: 30, x2: 870, y1: y(floor), y2: y(floor), class: 'floor' }));
      svg.appendChild(mk('text', { x: 870, y: y(floor) - 6, 'text-anchor': 'end', class: 'faint' }, 'One month of payroll and overhead'));
    }
    svg.appendChild(mk('path', { d: line.map(function (v, m) { return (m ? 'L' : 'M') + x(m) + ' ' + y(v); }).join(' '), class: 'run' }));
    line.forEach(function (v, m) {
      svg.appendChild(mk('circle', { cx: x(m), cy: y(v), r: 6, class: v < floor ? 'dot low' : 'dot' }));
      svg.appendChild(mk('text', { x: x(m), y: y(v) - 14, 'text-anchor': 'middle', class: 'value' }, money(v)));
      svg.appendChild(mk('text', { x: x(m), y: 298, 'text-anchor': 'middle', class: 'faint' }, monthName(model.months[m].key)));
      var hit = mk('rect', { x: x(m) - 60, y: 0, width: 120, height: 310, class: 'hit' });
      hit.appendChild(mk('title', {}, 'Show ' + monthName(model.months[m].key, true)));
      hit.addEventListener('click', function () { pick(m); });
      svg.appendChild(hit);
    });
    return svg;
  }

  function cashPart(model) {
    var floor = model.costs.payroll + model.costs.overhead;
    var line = model.months.map(function (m) { return withMaybe ? m.cashMaybe : m.cash; });
    var low = line.findIndex(function (v) { return v < floor; });
    var last = model.months[model.months.length - 1];
    var maybe = el('input', { type: 'checkbox', checked: withMaybe ? true : null, onchange: function () { withMaybe = this.checked; kit.redraw(); } });
    return [costForm(model.costs),
      model.maybe ? el('label', { class: 'tick maybe' }, maybe, 'Count ' + money(model.maybe) + ' in proposals not signed yet, from next month') : null,
      el('div', { class: 'money-card verdict' }, el('span', { text: 'Expected in the bank at the end of ' + monthName(last.key, true) }),
        el('b', { class: line[line.length - 1] < floor ? 'short' : '', text: money(line[line.length - 1]) }),
        el('span', { text: !floor ? 'Type your costs above to make this a real forecast.'
          : low < 0 ? 'Stays above one month of payroll and overhead.' : 'Drops below one month of payroll and overhead in ' + monthName(model.months[low].key, true) + '.' }),
        el('small', { text: 'Counts what is not paid yet, less costs from next month. This month’s costs are taken as already out of the balance.' })),
      el('div', { class: 'money-card scroll' }, chart(model, function (m) { at = m; kit.redraw(); }))];
  }

  function monthPart(model) {
    var m = model.months[at], costs = model.costs;
    var parts = [['Money in', m.moneyIn, 'in'], ['Cost of the work', costs.work], ['Payroll', costs.payroll], ['Overhead', costs.overhead]];
    var widest = Math.max.apply(null, parts.map(function (p) { return p[1]; }).concat(1));
    var back = button('Earlier', function () { at -= 1; kit.redraw(); }), on = button('Later', function () { at += 1; kit.redraw(); });
    back.disabled = at === 0;
    on.disabled = at === model.months.length - 1;
    return [el('div', { class: 'pager' }, back, el('h2', { text: monthName(m.key, true) }), on),
      el('div', { class: 'money-card verdict' }, el('span', { text: m.left < 0 ? 'Short this month' : 'What’s left this month' }),
        el('b', { class: m.left < 0 ? 'short' : '', text: money(m.left) }),
        parts.map(function (p) {
          var bar = el('i', { class: p[2] || '' });
          bar.style.width = Math.round(p[1] * 100 / widest) + '%';
          return el('div', { class: 'money-bar' }, el('span', { text: p[0] }), el('span', {}, bar), el('span', { text: money(p[1]) }));
        })),
      m.rows.length ? el('div', { class: 'money-card' }, m.rows.map(function (r) { return invoiceRow(r.card, r.invoice, r.client); }))
        : el('p', { class: 'empty', text: 'No invoices fall in this month.' })];
  }

  // ---------- FreshBooks: connected once, then its invoices are read. ----------

  var FB_SAID = { paid: ['inv-paid', 'Paid'], open: ['inv-sent', 'Invoiced'], over: ['inv-over', 'Overdue'], draft: ['', 'Draft'] };
  var withPaid = false;
  var fail = function (error) { kit.say(error.message, true); };

  function connect(url) {
    localStorage.setItem('vd.freshbooks', String(Date.now()));
    location.href = url;
  }

  // FreshBooks sends the browser back with a code. It is used only if Connect was pressed here just before.
  function returned() {
    var code = new URLSearchParams(location.search).get('code'), asked = Number(localStorage.getItem('vd.freshbooks'));
    if (!code || Date.now() - asked > 900000) return false;
    localStorage.removeItem('vd.freshbooks');
    history.replaceState(null, '', location.pathname + '#contracts');
    kit.say('Connecting FreshBooks');
    kit.api('freshbooksConnect', { code: code }).then(after('FreshBooks is connected')).catch(fail);
    return true;
  }

  function freshbooksPart() {
    var fb = data().freshbooks;
    if (!fb) return null;
    if (!fb.ready) return el('div', { class: 'money-card' }, el('b', { text: 'Not set up yet' }),
      el('p', { text: 'Add FRESHBOOKS_CLIENT_ID and FRESHBOOKS_CLIENT_SECRET in the script settings, then refresh.' }));
    if (!fb.connected) return el('div', { class: 'money-card' }, el('p', { text: 'Read your FreshBooks invoices here. Nothing is changed or sent in FreshBooks.' }),
      button('Connect FreshBooks', function () { connect(fb.signInUrl); }, true));
    var shown = fb.invoices.filter(function (i) { return withPaid || i.state !== 'paid'; })
      .sort(function (a, b) { return String(a.due).localeCompare(String(b.due)); });
    var paid = fb.invoices.filter(function (i) { return i.state === 'paid'; }).length;
    var owed = fb.invoices.reduce(function (sum, i) { return sum + (i.state === 'open' || i.state === 'over' ? i.owed : 0); }, 0);
    return el('div', { class: 'money-card' },
      el('p', {}, el('b', { text: money(owed) + ' owed to ' + (fb.business || 'you') }), el('small', { text: ' Last checked ' + fb.checkedAt })),
      el('div', { class: 'actions' },
        button('Check FreshBooks', function () { kit.say('Checking FreshBooks'); kit.api('freshbooksCheck', {}).then(after('Up to date')).catch(fail); }, true),
        button('Connect again', function () { connect(fb.signInUrl); }),
        button('Disconnect', function () { if (window.confirm('Disconnect FreshBooks?')) kit.api('freshbooksDisconnect', {}).then(after('Disconnected')).catch(fail); }),
        paid ? button(withPaid ? 'Hide paid' : 'Show ' + paid + ' paid', function () { withPaid = !withPaid; kit.redraw(); }) : null),
      shown.length ? shown.map(function (i) {
        var said = FB_SAID[i.state];
        return el('div', { class: 'invoice' }, el('span', { class: 'inv ' + said[0], text: said[1] }),
          el('span', { class: 'what' }, el('b', { text: i.client }),
            el('small', { text: 'No. ' + i.number + (i.state === 'paid' && i.paidOn ? ', paid ' + day(i.paidOn) : i.due ? ', due ' + day(i.due) : '') })),
          el('b', { class: 'amount', text: money(i.state === 'open' || i.state === 'over' ? i.owed : i.amount) }));
      }) : el('p', { text: fb.invoices.length ? 'Nothing is unpaid.' : 'No invoices in FreshBooks yet.' }));
  }

  function show() {
    var model = window.VDMoneyModel(data());
    at = Math.min(at, model.months.length - 1);
    var body = el('div', { class: 'money-page' },
      el('h2', { text: 'Contracts' }),
      el('div', {}, button('+ Add a contract', function () { kit.panda.contractWindow(); }, true)),
      model.contracts.length ? el('div', { class: 'contracts' }, model.contracts.map(contractCard))
        : el('p', { class: 'empty', text: 'No contracts yet. They appear here when a client signs in PandaDoc, or when you add one.' }),
      model.extra.length ? [el('h2', { text: 'Payments on deliverables with no contract' }), el('div', { class: 'money-card' }, model.extra.map(function (b) {
        return b.invoices.map(function (i) { return invoiceRow(null, i, b.client + ', ' + i.name); });
      }))] : null,
      data().freshbooks ? [el('h2', { text: 'FreshBooks' }), freshbooksPart()] : null,
      el('h2', { text: 'Cash ahead' }), cashPart(model),
      monthPart(model));
    kit.page('Invoices', 'What is owed, what has not been billed, and what is coming', body);
  }

  return { show: show, returned: returned };
};
