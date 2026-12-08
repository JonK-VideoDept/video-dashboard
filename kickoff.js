// The kickoff page: Jon's template as boxes that save themselves while they type.

// What has been typed but not yet saved stays on the device until the script has it.
window.VDSaver = function (store, id, send, later, cancel) {
  var key = 'vd.kickoff.' + id, timer = 0, busy = null, watcher = function () {};
  function read() {
    var held = null;
    try { held = JSON.parse(store.getItem(key)); } catch (e) {}
    return held || { answers: {}, project: {} };
  }
  function keep(held) {
    try {
      if (Object.keys(held.answers).length || Object.keys(held.project).length) store.setItem(key, JSON.stringify(held));
      else store.removeItem(key);
    } catch (e) {}
  }
  var held = read();
  function waiting() { return Object.keys(held.answers).length + Object.keys(held.project).length > 0; }
  function soon(ms) {
    cancel(timer);
    timer = later(function () { return flush(); }, ms);
  }
  // Resolves to true when everything typed is saved.
  function flush() {
    cancel(timer);
    if (busy) return busy.then(flush);
    if (!waiting()) return Promise.resolve(true);
    var going = JSON.parse(JSON.stringify(held));
    watcher('Saving');
    busy = send({ projectId: id, answers: going.answers, project: going.project }).then(function () {
      busy = null;
      // Anything typed again while this was on its way is still waiting.
      ['answers', 'project'].forEach(function (group) {
        Object.keys(going[group]).forEach(function (field) {
          if (held[group][field] === going[group][field]) delete held[group][field];
        });
      });
      keep(held);
      if (waiting()) return flush();
      watcher('Saved');
      return true;
    }, function () {
      busy = null;
      watcher('Not saved yet. Trying again.');
      soon(8000);
      return false;
    });
    return busy;
  }
  return {
    put: function (group, field, value) {
      held[group][field] = value;
      keep(held);
      watcher('Typing');
      soon(1200);
    },
    pending: function () { return held; },
    flush: flush,
    watch: function (fn) { watcher = fn; }
  };
};

window.VDKickoff = function (kit) {
  var el = kit.el, api = kit.api, say = kit.say;
  // [key, question, hint]. The order is the template's.
  var QUESTIONS = [
    ['introductions', 'Introductions'],
    ['length', 'Length of the video', '15 sec, 30 sec, 60 sec, 1 min, 3 min or more'],
    ['scriptWriter', 'Who is writing the script?'],
    ['location', 'Where are we filming?'],
    ['talent', 'Who are we filming?'],
    ['releases', 'Talent releases for staff?'],
    ['mainContact', 'Who is our main contact?', 'Media approval, on-location coordination, media asset gathering'],
    ['cantShow', 'What can we not say or show?'],
    ['coreMessage', 'What is the core message?'],
    ['audience', 'Who is our target audience?', 'Age, gender, location, job'],
    ['callToAction', 'What is the main call to action?', 'Branding, calls, website visits, form completions'],
    ['style', 'What is the style and feel?'],
    ['assets', 'What branded assets do we need?', 'Logos, fonts, colors, brand guide'],
    ['notes', 'Additional notes']
  ];
  var store = kit.mock ? window.sessionStorage : window.localStorage;
  var savers = {};

  function saverFor(id) {
    if (!savers[id]) {
      savers[id] = window.VDSaver(store, id, function (payload) { return api('saveKickoff', payload); },
        function (fn, ms) { return window.setTimeout(fn, ms); }, function (timer) { window.clearTimeout(timer); });
    }
    return savers[id];
  }

  function held() {
    return Object.keys(store).filter(function (k) { return k.indexOf('vd.kickoff.') === 0; });
  }

  // Sends anything still waiting, on this page or left from an earlier visit.
  function flushAll() {
    held().forEach(function (k) { saverFor(k.slice('vd.kickoff.'.length)).flush(); });
  }

  function show(id) {
    var p = kit.find(id);
    if (!p) return kit.page('Not found', '', el('p', {}, el('a', { href: '#projects', text: 'Back to projects' })));
    var saver = saverFor(id), boxes = [];
    Object.assign(p, saver.pending().project);
    var status = el('p', { class: 'kick-status', role: 'status', text: 'Loading' });
    saver.watch(function (text) { status.textContent = text; });

    function box(group, field, node) {
      node.disabled = true; // until the saved answers arrive, so they cannot be typed over
      node.addEventListener('input', function () {
        saver.put(group, field, node.value);
        // The project page must hold the same value, or saving there would put the old one back.
        if (group === 'project') kit.find(id)[field] = node.value;
      });
      boxes.push({ group: group, field: field, node: node });
      return node;
    }
    function card(field, label, type) {
      return el('label', {}, label, box('project', field, el('input', { type: type || 'text', autocomplete: 'off' })));
    }

    var questions = QUESTIONS.map(function (q) {
      var answer = box('answers', q[0], el('textarea', { rows: 2, maxlength: 10000, 'aria-label': q[1],
        placeholder: q[0] === 'mainContact' ? 'Phone, role, anything else' : '' }));
      return el('section', { class: 'kick-q' },
        el('h2', { text: q[1] }),
        q[2] ? el('p', { class: 'hint', text: q[2] }) : null,
        q[0] === 'mainContact' ? el('div', { class: 'kick-pair' }, card('contactName', 'Name'), card('emails', 'Email', 'email')) : null,
        answer,
        // A shoot date saved from a bar shows in the Dates box too.
        q[0] === 'length' ? kit.deliverables(p, function (now) {
          boxes.forEach(function (b) { if (b.field === 'shootOn') b.node.value = now.shootOn || ''; });
        }) : null);
    });
    questions.splice(questions.length - 1, 0, el('section', { class: 'kick-q' },
      el('h2', { text: 'Dates' }),
      el('div', { class: 'kick-pair' }, card('shootOn', 'Shoot date', 'date'), card('deadline', 'Deadline', 'date'))));

    var link = el('a', { class: 'button', target: '_blank', rel: 'noopener noreferrer', text: 'Open Google Doc', hidden: true });
    var shared = el('p', { class: 'kick-shared', role: 'status' });
    function docAt(url) {
      link.hidden = !url;
      if (url) link.href = url;
      make.textContent = url ? 'Make a new Google Doc' : 'Make Google Doc';
    }
    var make = el('button', { type: 'button', class: 'primary', text: 'Make Google Doc', disabled: true, onclick: function () {
      make.disabled = true;
      shared.textContent = '';
      say('Making the Google Doc');
      saver.flush().then(function (saved) {
        if (!saved) throw new Error('The latest answers are not saved yet. Check the connection and try again.');
        return api('makeKickoffDoc', { projectId: id });
      }).then(function (made) {
        docAt(made.url);
        shared.textContent = ['Saved in your videodept.com Drive, in Video Kickoffs.',
          made.shared.length ? 'Shared with ' + made.shared.join(' and ') + '.' : '',
          made.notShared.length ? 'Could not share with ' + made.notShared.join(' and ') + '. Share it from the document.' : ''
        ].filter(Boolean).join(' ');
        say('Google Doc made');
      }).catch(function (error) { say(error.message, true); }).then(function () { make.disabled = false; });
    } });

    kit.page(kit.nameOf(p), p.client === kit.nameOf(p) ? 'Kickoff' : p.client + ', kickoff', el('div', { class: 'kickoff' },
      status, questions,
      el('div', { class: 'kick-done' }, make, link, el('a', { class: 'button', href: '#p/' + id, text: 'Back to project' })),
      shared), null, el('a', { class: 'button back', href: '#p/' + id, text: '‹ Back to project' }));

    function fill(saved) {
      var pending = saver.pending();
      boxes.forEach(function (b) {
        var from = b.group === 'answers' ? saved.answers : kit.find(id);
        b.node.value = b.field in pending[b.group] ? pending[b.group][b.field] : from[b.field] || '';
        b.node.disabled = false;
      });
    }
    (function load() {
      api('getKickoff', { projectId: id }).then(function (saved) {
        if (!status.isConnected) return;
        fill(saved);
        docAt(saved.docUrl);
        make.disabled = false;
        status.textContent = 'Saves as you type';
        saver.flush();
      }).catch(function (error) {
        if (!status.isConnected) return;
        status.replaceChildren(error.message + ' ', el('button', { type: 'button', text: 'Try again', onclick: load }));
      });
    })();
  }

  return {
    show: show, flushAll: flushAll,
    waiting: function () { return held().length > 0; },
    forget: function () { held().forEach(function (k) { store.removeItem(k); }); savers = {}; },
    keys: QUESTIONS.map(function (q) { return q[0]; })
  };
};
