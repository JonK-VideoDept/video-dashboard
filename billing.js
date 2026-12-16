// Payments on Video Dept. deliverables: the paid bar on a card, the plan picker, and the windows behind them.
// It only tracks. Nothing is invoiced or emailed from here. The email to the bookkeeper opens ready to send.
window.VDBilling = function (kit) {
  var el = kit.el;
  var PLANS = {
    half: { text: '50% at signing, 50% at delivery', pcts: [50, 50] },
    thirds: { text: '33% at signing, 33% at shoot, 34% at delivery', pcts: [33, 33, 34] }
  };
  var WHEN = [['signing', 'When signed'], ['shoot', 'When the shoot is filmed'], ['delivery', 'When delivered'], ['manual', 'When I mark it']];
  var WHEN_SAID = { signing: 'when the client signs', shoot: 'on the shoot day', delivery: 'when everything is delivered', manual: 'when you mark it due' };

  function money(n) {
    if (n === '' || n === null || n === undefined) return '';
    var text = (Math.round(Number(n) * 100) / 100).toFixed(2).replace(/\.00$/, '');
    return '$' + text.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // The same split the sheet makes: every phase but the last is rounded, the last takes what is left.
  function split(total, pcts) {
    var number = Number(String(total === undefined ? '' : total).replace(/[$,\s]/g, ''));
    if (!(number > 0)) return pcts.map(function () { return ''; });
    var left = number;
    return pcts.map(function (pct, i) {
      var amount = i === pcts.length - 1 ? Math.round(left * 100) / 100 : Math.round(number * pct) / 100;
      left -= amount;
      return amount;
    });
  }

  // Dollar phases are fixed. Percent phases share what is left, the last one taking the odd cents.
  function shares(total, phases) {
    var number = Number(String(total === undefined ? '' : total).replace(/[$,\s]/g, ''));
    var fixed = phases.reduce(function (n, p) { return n + (p.fixed || 0); }, 0);
    if (!(number > 0)) return phases.map(function (p) { return p.fixed || ''; });
    var rest = number - fixed, last = -1;
    phases.forEach(function (p, i) { if (!p.fixed) last = i; });
    var left = rest;
    return phases.map(function (p, i) {
      if (p.fixed) return p.fixed;
      var amount = i === last ? Math.round(left * 100) / 100 : Math.round(rest * (Number(p.pct) || 0)) / 100;
      left -= amount;
      return amount;
    });
  }

  function label(phase) {
    return (phase.fixed ? money(phase.fixed) : phase.pct + '%') + ' ' + phase.name;
  }

  function day(date) {
    return date ? new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  }

  function caption(phase) {
    if (phase.state === 'paid') return 'Paid' + (phase.paidOn ? ' ' + day(phase.paidOn) : '');
    if (phase.state === 'invoiced') return 'Invoiced' + (phase.invoicedOn ? ' ' + day(phase.invoicedOn) : '');
    return phase.state === 'due' ? 'Due now' : 'Later';
  }

  function summary(bill) {
    var all = bill.phases.every(function (p) { return p.state === 'paid'; });
    if (all) return 'Paid in full' + (bill.total === '' ? '' : ', ' + money(bill.total));
    var paid = bill.phases.filter(function (p) { return p.state === 'paid'; }).length;
    if (bill.total === '') return paid + ' of ' + bill.phases.length + ' paid';
    if (!bill.paid && bill.invoiced) return money(bill.invoiced) + ' invoiced';
    return money(bill.paid) + ' of ' + money(bill.total) + ' paid';
  }

  function started(bill) {
    return bill.phases.some(function (p) { return p.state === 'invoiced' || p.state === 'paid'; });
  }

  function billOf(d) {
    var list = (kit.data() && kit.data().billing) || [];
    return d.billId ? list.filter(function (b) { return b.id === d.billId; })[0] || null : null;
  }

  // ---------- Windows ----------

  function modal(title, body, foot) {
    var shut = function () { box.remove(); };
    var problem = el('p', { class: 'problem', role: 'alert', hidden: true });
    var box = el('dialog', { class: 'sheet-window bill-window', 'aria-label': title, onclose: shut },
      el('h2', { text: title }), el('div', { class: 'bill-body' }, body, problem),
      el('div', { class: 'foot bill-foot' }, foot, el('button', { type: 'button', text: 'Close', onclick: shut })));
    document.body.appendChild(box);
    box.showModal();
    return { box: box, close: shut, fail: function (error) { problem.textContent = error.message; problem.hidden = false; } };
  }

  // Everything is read again after a change, so every card agrees.
  function change(win, action, payload, after, said) {
    return kit.api(action, payload).then(function () { return kit.refresh(); }).then(function () {
      win.close();
      if (after) after();
      if (said) kit.say(said);
    }).catch(win.fail);
  }

  // Total price and the choice of plan. start: { total, plan, phases }. none: offer "No billing here".
  function picker(start) {
    start = start || {};
    var choice = start.plan || (start.none ? 'none' : 'half');
    var total = el('input', { value: start.total ? String(start.total) : '', inputmode: 'decimal', placeholder: '$0', 'aria-label': 'Total price' });
    var custom = (start.phases && start.plan === 'custom' ? start.phases : [{ name: 'Signing', pct: 50, when: 'signing' }, { name: 'Delivery', pct: 50, when: 'delivery' }])
      .map(function (p) { return { name: p.name, pct: p.fixed ? 0 : p.pct, fixed: p.fixed || 0, usd: !!p.fixed, when: p.when }; });
    var cards = {}, hints = {}, editor = el('div', { class: 'bill-custom' });

    function sum() { return custom.reduce(function (n, p) { return n + (p.usd ? 0 : Number(p.pct) || 0); }, 0); }
    function dollars() { return custom.reduce(function (n, p) { return n + (p.usd ? Number(p.fixed) || 0 : 0); }, 0); }
    function asPhases() { return custom.map(function (p) { return p.usd ? { name: p.name, fixed: Number(p.fixed) || 0 } : { name: p.name, pct: Number(p.pct) || 0 }; }); }

    // What is wrong with the custom phases, or '' when they are fine.
    function problem() {
      var number = Number(String(total.value).replace(/[$,\s]/g, '')), fixed = dollars();
      var anyShare = custom.some(function (p) { return !p.usd; }), anyDollar = custom.some(function (p) { return p.usd; });
      if (custom.some(function (p) { return p.usd && !(Number(p.fixed) > 0); })) return 'Give every dollar phase an amount.';
      if (anyShare && sum() !== 100) return anyDollar ? 'The percent phases share what the dollars leave. They must add up to 100%, not ' + sum() + '%.' : 'The phases must add up to 100%. They add up to ' + sum() + '%.';
      if (anyDollar && !anyShare && number > 0 && Math.abs(number - fixed) > 0.004) return 'The dollar phases add up to ' + money(fixed) + ', not ' + money(number) + '. Clear the total or change a phase.';
      if (anyDollar && anyShare && number > 0 && fixed >= number) return 'The dollar phases are ' + money(fixed) + ', which is all of the total.';
      if (anyDollar && anyShare && !(number > 0)) return 'Enter a total so the percent phases know what they share.';
      return '';
    }

    function hint() {
      Object.keys(PLANS).forEach(function (key) {
        var amounts = split(total.value, PLANS[key].pcts);
        hints[key].textContent = amounts[0] === '' ? '' : amounts.map(money).join(' + ');
      });
      var amounts = shares(total.value, asPhases().map(function (p) { return p.fixed ? { fixed: p.fixed } : { pct: p.pct }; }));
      if (hints.custom) hints.custom.textContent = choice === 'custom' ? '' : 'Set your own phases';
      var readout = editor.querySelector('.bill-sum');
      if (readout) {
        var wrong = problem(), anyShare = custom.some(function (p) { return !p.usd; });
        var shown = amounts.every(function (a) { return a !== ''; });
        readout.textContent = wrong || ((anyShare ? 'Total 100%' : 'Total ' + money(dollars())) + (shown ? ', ' + amounts.map(money).join(' + ') : ''));
        readout.className = 'bill-sum' + (wrong ? ' bad' : ' ok');
      }
    }

    function drawEditor() {
      editor.replaceChildren.apply(editor, custom.map(function (p, i) {
        return el('div', { class: 'bill-row' },
          el('input', { value: p.name, maxlength: 40, 'aria-label': 'Phase name', oninput: function () { p.name = this.value; } }),
          el('span', { class: 'bill-amt' },
            el('input', { value: String(p.usd ? p.fixed || '' : p.pct), inputmode: 'decimal', 'aria-label': p.usd ? 'Dollar amount' : 'Percent',
              oninput: function () { var n = Number(String(this.value).replace(/[$,\s]/g, '')) || 0; if (p.usd) p.fixed = n; else p.pct = n; hint(); } }),
            el('select', { 'aria-label': 'Percent or dollars', onchange: function () { p.usd = this.value === 'usd'; if (p.usd && !p.fixed) p.fixed = 0; drawEditor(); } },
              el('option', { value: 'pct', text: '%', selected: !p.usd }), el('option', { value: 'usd', text: '$', selected: !!p.usd }))),
          el('select', { 'aria-label': 'When it comes due', onchange: function () { p.when = this.value; } },
            WHEN.map(function (w) { return el('option', { value: w[0], text: w[1], selected: w[0] === p.when }); })),
          el('button', { type: 'button', class: 'quiet x', 'aria-label': 'Remove this phase', text: '×', disabled: custom.length < 2,
            onclick: function () { custom.splice(i, 1); drawEditor(); } }));
      }).concat([
        el('button', { type: 'button', class: 'bill-add', text: '+ Add a phase', disabled: custom.length >= 8,
          onclick: function () { custom.push({ name: 'Phase ' + (custom.length + 1), pct: 0, fixed: 0, usd: false, when: 'manual' }); drawEditor(); } }),
        el('span', { class: 'bill-sum' })]));
      hint();
    }

    function choose(key) {
      choice = key;
      Object.keys(cards).forEach(function (k) { cards[k].className = 'bill-plan' + (k === key ? ' on' : ''); });
      editor.hidden = key !== 'custom';
      hint();
    }

    function option(key, title, note) {
      var radio = el('input', { type: 'radio', name: 'bill-plan', value: key, checked: choice === key, onchange: function () { choose(key); } });
      hints[key] = el('small', { text: note || '' });
      cards[key] = el('label', { class: 'bill-plan' }, radio, el('span', {}, el('strong', { text: title }), hints[key],
        key === 'custom' ? editor : null));
      return cards[key];
    }

    var node = el('div', { class: 'bill-picker' },
      el('label', { class: 'bill-total' }, el('span', { text: 'Total price' }), total),
      el('p', { class: 'bill-label', text: 'Payment plan' }),
      el('div', { class: 'bill-plans' },
        option('half', PLANS.half.text), option('thirds', PLANS.thirds.text), option('custom', 'Custom', 'Set your own phases'),
        start.none ? option('none', 'No billing here', 'Billed with another deliverable, or not billed') : null));
    total.addEventListener('input', hint);
    drawEditor();
    choose(choice);

    // What was chosen, or an Error saying what to fix.
    function read() {
      if (choice === 'none') return { none: true };
      if (choice === 'custom') {
        if (custom.some(function (p) { return !String(p.name).trim(); })) throw new Error('Give every phase a name.');
        var wrong = problem();
        if (wrong) throw new Error(wrong);
        return { total: total.value.trim(), plan: 'custom', phases: custom.map(function (p) {
          var out = { name: String(p.name).trim(), when: p.when };
          if (p.usd) out.fixed = Number(p.fixed); else out.pct = Number(p.pct);
          return out;
        }) };
      }
      return { total: total.value.trim(), plan: choice };
    }
    return { node: node, read: read };
  }

  // A deliverable with no payments yet.
  function setup(d, after) {
    var plan = picker({});
    var save = el('button', { type: 'button', class: 'primary', text: 'Save payments' });
    var win = modal('Payments: ' + d.name, plan.node, save);
    save.onclick = function () {
      var asked;
      try { asked = plan.read(); } catch (error) { return win.fail(error); }
      save.disabled = true;
      asked.deliverableIds = [d.id];
      change(win, 'saveBilling', asked, after, 'Payments added').then(function () { save.disabled = false; });
    };
  }

  function key(name) { return String(name || '').trim().toLowerCase(); }

  // Plan, total, and which deliverables share this bar.
  function settings(bill, d, p, after) {
    var locked = started(bill);
    var plan = picker({ total: bill.total, plan: bill.plan, phases: bill.phases });
    var others = (kit.data().deliverables || []).filter(function (x) {
      var proj = kit.data().projects.concat(kit.data().prospects).filter(function (q) { return q.id === x.projectId; })[0];
      return x.id !== d.id && x.kind !== 'shoot' && proj && proj.company === 'VD' && key(proj.client) === key(p.client);
    });
    var boxes = others.map(function (x) {
      var own = x.billId && x.billId !== bill.id;
      var box = el('input', { type: 'checkbox', checked: x.billId === bill.id, disabled: !!own, 'aria-label': 'Bill together with ' + x.name });
      return { id: x.id, box: box, row: el('label', { class: 'bill-link' }, box, el('span', { text: x.name + (x.quantity > 1 ? ' (x' + x.quantity + ')' : '') }),
        el('small', { text: own ? 'has its own payments' : x.at === 'Delivered' ? 'delivered' : 'same client' })) };
    });
    var lockedNote = el('p', { class: 'bill-note', text: 'The plan is fixed once an invoice is out. The total can still change.' });
    var totalOnly = el('label', { class: 'bill-total' }, el('span', { text: 'Total price' }),
      el('input', { value: bill.total === '' ? '' : String(bill.total), inputmode: 'decimal', 'aria-label': 'Total price' }));
    var save = el('button', { type: 'button', class: 'primary', text: 'Save' });
    var remove = el('button', { type: 'button', class: 'quiet', text: 'Take payments off this one' });
    var body = [locked ? el('div', {}, el('p', { class: 'bill-plan-now', text: bill.phases.map(label).join(', ') }), totalOnly, lockedNote) : plan.node,
      boxes.length ? el('div', {}, el('p', { class: 'bill-label', text: 'Bill together with' }), boxes.map(function (b) { return b.row; }),
        el('p', { class: 'bill-note', text: 'Deliverables that share a bar are marked invoiced and paid together. Delivery comes due when every one of them is delivered.' })) : null];
    var win = modal('Payments: ' + d.name, body, [remove, save]);
    function ids() {
      return [d.id].concat(boxes.filter(function (b) { return b.box.checked; }).map(function (b) { return b.id; }));
    }
    save.onclick = function () {
      var asked = { billId: bill.id, deliverableIds: ids() };
      try {
        if (locked) asked.total = totalOnly.querySelector('input').value.trim();
        else { var got = plan.read(); asked.total = got.total; asked.plan = got.plan; asked.phases = got.phases; }
      } catch (error) { return win.fail(error); }
      change(win, 'saveBilling', asked, after, 'Payments saved');
    };
    remove.onclick = function () {
      if (!window.confirm('Take payments off ' + d.name + '? ' + (bill.deliverableIds.length < 2 ? 'This removes the whole payment record.' : 'The rest keep sharing the bar.'))) return;
      change(win, 'saveBilling', { billId: bill.id, deliverableIds: bill.deliverableIds.filter(function (id) { return id !== d.id; }) }, after, 'Payments removed');
    };
  }

  // One phase: what it is, and the one thing to do next.
  function phaseWindow(billId, index, d, after) {
    var bill = ((kit.data().billing) || []).filter(function (b) { return b.id === billId; })[0];
    var phase = bill && bill.phases[index];
    if (!phase) return;
    var title = label(phase) + (phase.amount === '' ? '' : ', ' + money(phase.amount));
    var date = el('input', { type: 'date', value: kit.data().today, 'aria-label': 'Date' });
    var act = function (state, text, kind, withDate) {
      return el('button', { type: 'button', class: kind || '', text: text, onclick: function () {
        var payload = { billId: billId, index: index, state: state };
        if (withDate && date.value) payload.on = date.value;
        change(win, 'setPhase', payload, after);
      } });
    };
    var words, buttons, extra = null;
    if (phase.state === 'later') {
      words = 'Comes due ' + WHEN_SAID[phase.when] + '. If the money is already in, mark it paid.';
      buttons = [act('paid', 'Mark paid', 'primary', true), act('due', 'Mark due now')];
    } else if (phase.state === 'due') {
      words = 'Due now. Ask your bookkeeper to invoice it, then mark it invoiced.';
      var mail = phase.mail ? el('a', { class: 'button primary', href: phase.mail, target: '_blank', rel: 'noopener noreferrer', text: 'Email bookkeeper' }) : null;
      buttons = [mail, act('invoiced', 'Mark invoiced', '', true), act('paid', 'Mark paid', '', true)];
      if (phase.when === 'manual') buttons.push(act('', 'Back to later', 'quiet'));
      extra = bookkeeper(function () { win.close(); phaseWindow(billId, index, d, after); });
    } else if (phase.state === 'invoiced') {
      words = 'Invoiced' + (phase.invoicedOn ? ' ' + day(phase.invoicedOn) : '') + '. Mark it paid when the money arrives.';
      buttons = [act('paid', 'Mark paid', 'primary', true), act('', 'Undo invoice', 'quiet')];
    } else {
      words = 'Paid' + (phase.paidOn ? ' ' + day(phase.paidOn) : '') + '.';
      // One that was never invoiced goes back to coming due by itself.
      buttons = [act(phase.invoicedOn ? 'invoiced' : '', 'Undo paid', 'quiet')];
    }
    var win = modal(title, [el('p', { class: 'bill-words', text: words }),
      phase.state === 'paid' ? null : el('label', { class: 'bill-date' }, el('span', { text: 'Date' }), date), extra], buttons);
  }

  // Where the invoice request goes. Saved once; it stays on the sheet, never on the page.
  function bookkeeper(done) {
    var input = el('input', { type: 'email', value: (kit.data().settings || {}).bookkeeperEmail || '', placeholder: 'Bookkeeper email', 'aria-label': 'Bookkeeper email' });
    var save = el('button', { type: 'button', class: 'quiet', text: 'Save', onclick: function () {
      kit.api('setBookkeeper', { email: input.value.trim() }).then(function () { return kit.refresh(); }).then(done)
        .catch(function (error) { kit.say(error.message, true); });
    } });
    return el('div', { class: 'bill-keeper' }, el('span', { text: 'Bookkeeper' }), input, save);
  }

  // ---------- On the card ----------

  function gear(bill, d, p, after) {
    return el('button', { type: 'button', class: 'gear', 'aria-label': 'Payment settings', title: 'Payment settings',
      onclick: function () { settings(bill, d, p, after); } }, kit.icon('gear'));
  }

  // How much is in, in a few words, for a thin row. '' where there are no payments.
  function note(d) {
    var bill = billOf(d);
    return bill ? summary(bill) : '';
  }

  // Null where it does not apply: Company 119 work and shoots are not billed here.
  // small: on the Priority page, where it takes one short line.
  function bar(d, p, after, small) {
    if (p.company !== 'VD' || d.kind === 'shoot') return null;
    var bill = billOf(d);
    if (!bill) {
      return el('div', { class: 'bill-none' },
        el('button', { type: 'button', class: 'bill-start', text: 'Add payments', onclick: function () { setup(d, after); } }));
    }
    var names = (kit.data().deliverables || []).filter(function (x) { return x.billId === bill.id && x.id !== d.id; })
      .map(function (x) { return x.name; });
    return el('div', { class: small ? 'bill mini' : 'bill' },
      el('div', { class: 'bill-head' }, el('span', { text: 'Payments' }), el('small', { text: summary(bill) }), el('span', { class: 'grow' }), gear(bill, d, p, after)),
      el('div', { class: 'bill-bars', role: 'group', 'aria-label': 'Payments: ' + summary(bill) }, bill.phases.map(function (phase, i) {
        var text = label(phase);
        return el('button', { type: 'button', class: 'ph ' + phase.state, title: text + (phase.amount === '' ? '' : ', ' + money(phase.amount)) + ', ' + caption(phase),
          onclick: function () { phaseWindow(bill.id, i, d, after); } },
          el('i', {}), el('b', { text: text }), el('em', { text: caption(phase) }));
      })),
      names.length ? el('p', { class: 'bill-shared', text: 'Billed together with ' + names.join(', ') }) : null);
  }

  return { bar: bar, note: note, picker: picker, money: money, split: split, shares: shares, label: label, summary: summary, caption: caption };
};
