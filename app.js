// The dashboard. Holds no data of its own: everything comes from Jon's script after he signs in.
// All text is put on screen with textContent, never as HTML.
(function () {
  var STAGE_LINE = ['Kickoff', 'Script Writing', 'Scheduling Shoot', 'Shoot Booked', 'File Org', 'Edit',
    'External Review', 'Meta Campaign', 'Delivered'];
  var ALL_STAGES = STAGE_LINE.slice(0, 8).concat('Hold', 'Delivered');
  var COMPANY = { VD: 'Video Dept.', C119: 'Company 119' };
  var SHORT_STAGES = ['Kickoff', 'Script', 'Schedule', 'Shoot', 'Files', 'Edit', 'Review', 'Campaign'];
  var PHASES = ['Pre-production', 'Shoot', 'Post-production', 'Market'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var ERRORS = {
    NOT_ALLOWED: 'That Google account cannot open this dashboard. Use one of your two work accounts.',
    SIGN_IN_FAILED: 'Google could not confirm the sign-in. Try again.',
    SIGN_IN_AGAIN: 'Please sign in again.',
    GOOGLE_NOT_SET: 'Google sign-in is not switched on in your script yet.',
    NOT_FOUND: 'That item is no longer there. Reload the page.',
    CLIENT_REQUIRED: 'Add a client name first.',
    BAD_LOGO: 'That picture could not be used as a logo.',
    CLICKUP_NO_TOKEN: 'ClickUp is not connected yet. Add your ClickUp token to the script settings.',
    CLICKUP_BAD_TOKEN: 'ClickUp refused the token. Paste a fresh one into the script settings.',
    CLICKUP_ERROR: 'ClickUp did not answer. Nothing was changed.',
    CLICKUP_CHANGED: 'Something changed since you looked, so nothing was sent. Check the new status below.',
    CLICKUP_BAD_LINK: 'That ClickUp link could not be saved.',
    UNKNOWN_ACTION: 'Your Google script is an older version. It needs the update before this works.'
  };

  var mock = /[?&]mock=1/.test(location.search), CONFIG = window.VD_CONFIG;
  var data = null, filter = { company: '', delivered: false }, findings = {};
  var app = document.getElementById('app'), nav = document.getElementById('nav');

  // ---------- Small helpers ----------

  function el(tag, props) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      var value = props[key];
      if (value === undefined || value === null || value === false) return;
      if (key === 'text') node.textContent = value;
      else if (key.slice(0, 2) === 'on') node.addEventListener(key.slice(2), value);
      else if (key === 'value' || key === 'checked' || key === 'disabled') node[key] = value;
      else node.setAttribute(key, value === true ? '' : value);
    });
    // Children may be nested lists, such as a heading with its cards.
    (function add(child) {
      if (Array.isArray(child)) child.forEach(add);
      else if (child !== null && child !== undefined && child !== false) {
        node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      }
    })(Array.prototype.slice.call(arguments, 2));
    return node;
  }

  function say(message, bad) {
    var toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(say.timer);
    say.timer = setTimeout(function () { toast.className = ''; }, bad ? 6000 : 2500);
  }

  function copy(text, done) {
    var fallback = function () { window.prompt('Copy this text', text); };
    if (!navigator.clipboard) return fallback();
    navigator.clipboard.writeText(text).then(function () { say(done); }, fallback);
  }

  function dayCount(from, to) { return Math.round((Date.parse(to) - Date.parse(from)) / 86400000); }
  function shortDate(date) { return date ? MONTHS[+date.slice(5, 7) - 1] + ' ' + +date.slice(8) : ''; }
  function everyone() { return data.projects.concat(data.prospects); }
  function find(id) { return everyone().filter(function (p) { return p.id === id; })[0]; }
  function nameOf(p) { return p.title || p.client; }
  function contactAge(p) {
    if (!p.lastContact) return 'No contact date';
    var days = dayCount(p.lastContact, data.today);
    return days <= 0 ? 'Contacted today' : 'Contact ' + days + (days === 1 ? ' day ago' : ' days ago');
  }

  // ---------- Talking to the script ----------

  function api(action, payload) {
    if (mock) {
      return window.mockCall(action, payload).catch(function (error) { throw new Error(ERRORS[error.message] || error.message); });
    }
    var session = localStorage.getItem('vd.session');
    return fetch(CONFIG.api, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload, session: session || undefined })
    }).then(function (response) { return response.json(); }, function () {
      throw new Error('Could not reach your script. Check the internet connection.');
    }).then(function (reply) {
      if (reply.ok) return reply.data;
      var error = new Error(ERRORS[reply.error] || reply.error);
      error.code = reply.error;
      throw error;
    });
  }

  function load() {
    return api('getAll', {}).then(function (result) {
      data = result;
      nav.hidden = false;
      render();
    }).catch(function (error) {
      if (/^(SIGN_IN|NOT_ALLOWED)/.test(error.code || '')) { forget(); data = null; }
      if (!data) connect(error.message);
      else say(error.message, true);
    });
  }

  function change(action, payload, done, then) {
    say('Saving');
    return api(action, payload).then(function (result) {
      return load().then(function () { say(done); if (then) then(result); });
    }).catch(function (error) { say(error.message, true); });
  }

  // ---------- Sign in ----------

  function forget() {
    localStorage.removeItem('vd.session');
  }

  function waiting() { app.replaceChildren(el('p', { class: 'loading', text: 'Signing in' })); }

  // Google draws its own button once its script has arrived.
  function googleButton(slot) {
    function draw() {
      window.google.accounts.id.initialize({
        client_id: CONFIG.googleClientId,
        callback: function (answer) {
          waiting();
          api('signIn', { idToken: answer.credential }).then(function (made) {
            forget();
            localStorage.setItem('vd.session', made.session);
            load();
          }).catch(function (error) { connect(error.message); });
        }
      });
      window.google.accounts.id.renderButton(slot, { theme: 'filled_black', size: 'large', text: 'signin_with' });
    }
    if (window.google && window.google.accounts) return draw();
    document.head.appendChild(el('script', {
      src: 'https://accounts.google.com/gsi/client', onload: draw,
      onerror: function () { slot.textContent = 'Google sign-in could not load. Check the connection and reload.'; }
    }));
  }

  function connect(problem) {
    nav.hidden = true;
    var slot = el('div', { class: 'google' });
    app.replaceChildren(el('main', {}, el('section', { class: 'panel connect' },
      el('h2', { text: 'Sign in' }),
      problem ? el('p', { class: 'problem', text: problem }) : null,
      slot)));
    googleButton(slot);
  }

  // ---------- Shared pieces ----------

  function page(title, sub, body, extra) {
    // Reloading brings in new data and any new version. Not offered over a half-filled form.
    var actions = /^#(p|new)/.test(location.hash) ? null : el('div', { class: 'band-actions' }, extra || null,
      el('button', { type: 'button', text: 'Refresh', onclick: function () { say('Refreshing'); location.reload(); } }));
    app.replaceChildren(
      el('div', { class: 'band' + (actions ? ' with-action' : '') }, typeof title === 'string' ? el('h1', { text: title }) : title,
        sub ? el('p', { class: 'sub', text: sub }) : null, actions),
      el('img', { class: 'clapper', src: 'https://eadn-wc01-16226300.nxedge.io/wp-content/uploads/2022/10/ColorClapperDivider-2048x145.png.webp', alt: '' }),
      el('main', {}, body));
  }

  function miniTrack(p) {
    var at = STAGE_LINE.indexOf(p.stage);
    return el('div', { class: 'track mini', role: 'img', 'aria-label': 'Stage: ' + (p.stage || 'not set') },
      STAGE_LINE.map(function (_, i) { return el('i', { class: i === at ? 'now' : i < at ? 'past' : '' }); }));
  }

  function emailLink(draft) {
    return el('a', {
      class: 'button primary', href: draft.url, target: '_blank', rel: 'noopener noreferrer', text: 'Email Client',
      onclick: draft.copyBody ? function () { copy(draft.body, 'Message copied. Paste it into the email.'); } : null
    });
  }

  // ---------- Today ----------

  function alertRow(alert) {
    var p = find(alert.projectId);
    if (!p) return null;
    var late = dayCount(alert.due, data.today);
    var draft = data.drafts[alert.id];
    var snooze = el('select', {
      class: 'small', 'aria-label': 'Snooze this notification',
      onchange: function () {
        var until = new Date(Date.parse(data.today) + Number(this.value) * 86400000).toISOString().slice(0, 10);
        change('setAlert', { id: alert.id, state: 'snoozed', snoozeUntil: until }, 'Snoozed until ' + shortDate(until));
      }
    }, el('option', { value: '', text: 'Snooze', disabled: true }), el('option', { value: '1', text: '1 day' }),
      el('option', { value: '3', text: '3 days' }), el('option', { value: '7', text: '1 week' }));
    snooze.value = '';
    return el('li', { class: 'call' + (late > 0 ? ' late' : '') },
      el('div', { class: 'when' },
        el('span', { text: shortDate(alert.due).split(' ')[0] }),
        el('b', { text: shortDate(alert.due).split(' ')[1] }),
        late > 0 ? el('span', { text: late + (late === 1 ? ' day late' : ' days late') }) : late === 0 ? el('span', { text: 'Today' }) : null),
      el('div', { class: 'what' }, el('strong', { text: alert.label }),
        el('a', { href: '#p/' + p.id, text: nameOf(p) }), miniTrack(p)),
      el('div', { class: 'actions' },
        alert.type !== 'email' ? el('a', { class: 'button', href: '#p/' + p.id, text: 'Open project' })
          : draft && draft.url ? emailLink(draft)
            : el('a', { class: 'button primary', href: '#p/' + p.id, text: 'Pick account' }),
        el('button', { type: 'button', text: 'Done', onclick: function () { change('setAlert', { id: alert.id, state: 'done' }, 'Done'); } }),
        snooze,
        el('button', { type: 'button', class: 'quiet', text: 'Dismiss', onclick: function () { change('setAlert', { id: alert.id, state: 'dismissed' }, 'Dismissed'); } })));
  }

  function today() {
    var open = data.alerts.filter(function (a) { return a.state === 'open' && find(a.projectId); })
      .sort(function (a, b) { return a.due < b.due ? -1 : 1; });
    var due = open.filter(function (a) { return a.due <= data.today; });
    var soon = open.filter(function (a) { return a.due > data.today && dayCount(data.today, a.due) <= 14; });
    var shoots = data.projects.filter(function (p) {
      return p.shootOn >= data.today && dayCount(data.today, p.shootOn) <= 21 && p.stage !== 'Delivered';
    }).sort(function (a, b) { return a.shootOn < b.shootOn ? -1 : 1; });
    var waiting = data.projects.filter(function (p) { return p.waiting && p.stage !== 'Delivered'; }).length;
    var review = data.review.filter(function (r) { return find(r.projectId); });

    var when = new Date(data.today + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    page('Today', when + ': ' + due.length + ' due, ' + shoots.length + (shoots.length === 1 ? ' shoot' : ' shoots') + ' ahead, ' + waiting + ' waiting on clients',
      el('div', { class: 'narrow' },
        el('h2', { text: 'Due now' }),
        due.length ? el('ul', { class: 'sheet' }, due.map(alertRow)) : el('p', { class: 'empty', text: 'Nothing is due.' }),
        soon.length ? [el('h2', { text: 'Next two weeks' }), el('ul', { class: 'sheet' }, soon.map(alertRow))] : null,
        shoots.length ? [el('h2', { text: 'Upcoming shoots' }), el('ul', { class: 'rows' }, shoots.map(function (p) {
          return el('li', {}, el('a', { href: '#p/' + p.id }, el('strong', { text: nameOf(p) }),
            el('span', { text: p.statusNote }), el('span', { text: shortDate(p.shootOn) })));
        }))] : null,
        review.length ? [el('h2', { text: 'Needs your review (' + review.length + ')' }), el('ul', { class: 'rows' }, review.map(function (r) {
          return el('li', {}, el('a', { href: '#p/' + r.projectId }, el('strong', { text: r.client }),
            el('span', { text: r.reason }), el('span', { text: 'Fix' })));
        }))] : null));
  }

  // ---------- Projects (home) ----------

  function phaseOf(i) { return i < 3 ? 0 : i === 3 ? 1 : i < 7 ? 2 : 3; }

  // The Shoot and Market phases are one step wide, so they take the short name.
  function phaseRow(current) {
    return el('div', { class: 'phases' }, PHASES.map(function (phase, i) {
      return el('span', { class: 'p' + i + (i === current ? ' on' : ''), text: phase });
    }));
  }

  function monthDay(date) { return +date.slice(5, 7) + '/' + +date.slice(8); }

  function ageLine(p) {
    var days = p.lastContact ? Math.max(0, dayCount(p.lastContact, data.today)) : null;
    return el('span', { class: 'age' + (days > 30 ? ' old' : days > 20 ? ' warm' : ''), text: contactAge(p) });
  }

  // Phone photos and big artwork are shrunk until they fit in a sheet cell.
  function shrink(file, done) {
    var url = URL.createObjectURL(file), image = new Image();
    image.onload = function () {
      var data = '';
      [240, 180, 128, 96].some(function (size) {
        var scale = Math.min(1, size / Math.max(image.width, image.height));
        var canvas = el('canvas', {});
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        data = canvas.toDataURL('image/png');
        return data.length <= 45000;
      });
      URL.revokeObjectURL(url);
      done(data);
    };
    image.onerror = function () { URL.revokeObjectURL(url); say(ERRORS.BAD_LOGO, true); };
    image.src = url;
  }

  // Google does not let a page show its image results inside itself, so the search opens beside
  // the dashboard and the picked picture comes back by paste, drop or upload.
  function logoWindow(p, image) {
    var box;
    function close() { box.remove(); }
    function use(file) {
      if (!file) return;
      shrink(file, function (small) { close(); change('saveLogo', { client: p.client, image: small }, 'Logo saved'); });
    }
    function pictureIn(list) {
      return Array.prototype.filter.call(list || [], function (f) { return f.type.indexOf('image/') === 0; })[0];
    }
    function pasteButton() {
      var none = function () { say('No picture is copied yet. Copy one, or upload a file.', true); };
      if (!navigator.clipboard || !navigator.clipboard.read) return say('Press Ctrl+V to paste here.');
      navigator.clipboard.read().then(function (items) {
        var found = items.map(function (item) {
          return { item: item, type: item.types.filter(function (t) { return t.indexOf('image/') === 0; })[0] };
        }).filter(function (x) { return x.type; })[0];
        if (!found) return none();
        found.item.getType(found.type).then(use, none);
      }, none);
    }
    var picker = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: function () { use(this.files[0]); } });
    box = el('dialog', {
      class: 'logo-window', 'aria-label': 'Logo for ' + p.client,
      onclose: close,
      onpaste: function (event) { var f = pictureIn(event.clipboardData.files); if (f) { event.preventDefault(); use(f); } },
      ondragover: function (event) { event.preventDefault(); },
      ondrop: function (event) { event.preventDefault(); use(pictureIn(event.dataTransfer.files)); }
    },
      el('h2', { text: 'Logo for ' + p.client }),
      el('p', { class: 'note', text: 'Find it on Google, copy the picture, then come back and paste. Or upload a file.' }),
      el('a', { class: 'button', target: '_blank', rel: 'noopener noreferrer', text: '1. Search Google Images',
        href: 'https://www.google.com/search?udm=2&q=' + encodeURIComponent(p.client + ' logo') }),
      el('button', { type: 'button', class: 'primary', text: '2. Paste copied picture', onclick: pasteButton }),
      el('button', { type: 'button', text: 'Upload a file', onclick: function () { picker.click(); } }),
      image ? el('button', { type: 'button', class: 'quiet', text: 'Remove logo',
        onclick: function () { close(); change('saveLogo', { client: p.client, image: '' }, 'Logo removed'); } }) : null,
      el('button', { type: 'button', class: 'quiet', text: 'Cancel', onclick: close }),
      picker);
    document.body.appendChild(box);
    box.showModal();
  }

  function logoTile(p) {
    var image = data.logos && data.logos[String(p.client).trim().toLowerCase()];
    var initials = String(p.client).split(/\s+/).filter(function (w) { return /^[A-Za-z0-9]/.test(w); })
      .slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
    return el('div', { class: 'logo' },
      el('button', { type: 'button', 'aria-label': (image ? 'Change' : 'Add') + ' logo for ' + p.client,
        onclick: function () { logoWindow(p, image); } },
        image ? el('img', { src: image, alt: '' }) : [el('b', { text: initials }), el('span', { text: 'Add logo' })]));
  }

  function check(p) {
    say('Checking your calendar');
    return api('checkUpdates', p ? { projectId: p.id } : {}).then(function (result) {
      var missing = result.missing.length ? ' Your ' + result.missing.join(', ') + ' calendar is not connected yet.' : '';
      if (p) delete findings[p.id]; else findings = {};
      result.findings.forEach(function (f) { findings[f.projectId] = f; });
      if (p && !findings[p.id]) findings[p.id] = { none: true, text: 'Checked your calendar: nothing new.' + missing };
      var n = result.findings.length;
      render();
      say((n ? n + (n === 1 ? ' update' : ' updates') + ' to confirm.' : 'Nothing new on the calendar.') + missing);
    }).catch(function (error) { say(error.message, true); });
  }

  function foundBox(p) {
    var found = findings[p.id];
    if (!found) return null;
    return el('div', { class: 'found' },
      el('span', { text: found.text + (found.stage ? ' Stage would become ' + found.stage + '.' : '') }),
      found.none ? null : el('button', { type: 'button', class: 'primary', text: 'Update project', onclick: function () {
        var out = { id: p.id, shootOn: found.shootOn };
        if (found.stage) out.stage = found.stage;
        delete findings[p.id];
        change('saveProject', out, 'Updated');
      } }),
      el('button', { type: 'button', class: 'quiet', text: 'Dismiss', onclick: function () { delete findings[p.id]; render(); } }));
  }

  function job(p) {
    var at = STAGE_LINE.indexOf(p.stage);
    if (at > 7) at = -1;
    var body = el('div', { class: 'body' });
    function editShoot() {
      if (body.querySelector('.editor')) return;
      var input = el('input', { type: 'date', value: p.shootOn, 'aria-label': 'Shoot date' });
      var box = el('div', { class: 'editor' }, el('span', { text: 'Shoot date' }), input,
        el('button', { type: 'button', class: 'primary', text: 'Save date', onclick: function () {
          change('saveProject', { id: p.id, shootOn: input.value }, 'Shoot date saved');
        } }),
        el('button', { type: 'button', class: 'quiet', text: 'Cancel', onclick: function () { box.remove(); } }));
      body.appendChild(box);
      input.focus();
    }
    var shootText = p.shootOn ? (p.shootOn < data.today ? 'Shot ' : 'Shoot ') + monthDay(p.shootOn) : 'Set date';
    var steps = SHORT_STAGES.map(function (name, i) {
      var cls = i === at ? 'now p' + phaseOf(i) : i < at ? 'past' : '';
      if (i !== 3) return el('span', { class: cls, text: name });
      return el('button', { type: 'button', class: cls, text: shootText, 'aria-label': 'Shoot date: ' + (p.shootOn || 'not set') + '. Change it', onclick: editShoot });
    });

    [
      el('a', { class: 'name', href: '#p/' + p.id, text: nameOf(p) }),
      p.company ? el('span', { class: 'tag ' + p.company, text: COMPANY[p.company] }) : null,
      p.lead ? el('span', { class: 'tag lead', text: p.lead }) : null,
      el('div', { class: 'line', text: p.statusNote }),
      phaseRow(at < 0 ? -1 : phaseOf(at)),
      el('div', { class: 'stages', role: 'group', 'aria-label': 'Stage: ' + (p.stage || 'not set') }, steps),
      el('button', { type: 'button', class: 'phone-shoot', text: p.shootOn ? 'Shoot date ' + monthDay(p.shootOn) : 'Set shoot date', onclick: editShoot }),
      foundBox(p)
    ].forEach(function (node) { if (node) body.appendChild(node); });

    var alert = data.alerts.filter(function (a) {
      return a.projectId === p.id && a.state === 'open' && a.type === 'email' && a.due <= data.today;
    })[0];
    var draft = alert && data.drafts[alert.id];
    return el('article', { class: 'job' }, logoTile(p), body,
      el('div', { class: 'side' },
        ageLine(p),
        p.waiting ? el('span', { class: 'wait', text: 'Waiting on client' }) : null,
        !p.stage ? el('span', { class: 'wait', text: 'No stage set' }) : null,
        !alert ? null : draft && draft.url ? emailLink(draft) : el('a', { class: 'button primary', href: '#p/' + p.id, text: 'Pick account' }),
        el('button', { type: 'button', text: 'Check for updates', onclick: function () { check(p); } })));
  }

  function redraw() { projects(); footer(); }

  function projects() {
    var mine = data.projects.filter(function (p) { return !filter.company || p.company === filter.company; });
    var shown = mine.filter(function (p) { return p.stage !== 'Delivered' && p.stage !== 'Hold'; });
    var held = mine.filter(function (p) { return p.stage === 'Hold'; });
    var delivered = mine.filter(function (p) { return p.stage === 'Delivered'; });

    var choose = function (company, label) {
      return el('button', { type: 'button', 'aria-pressed': String(filter.company === company), text: label,
        onclick: function () { filter.company = company; redraw(); } });
    };
    var group = function (title, list) {
      return list.length ? [el('h2', { text: title }), list.map(job)] : null;
    };
    var section = function (name) { return shown.filter(function (p) { return (p.section || '') === name; }); };
    var grouped = section('1X').length + section('REC').length;
    var when = new Date(data.today + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

    page(el('h1', { 'aria-label': 'Projects' }, 'Pr', el('span', { class: 'rec', 'aria-hidden': 'true' }), 'jects'), when, [
      el('div', { class: 'filters' }, choose('', 'All'), choose('VD', 'Video Dept.'), choose('C119', 'Company 119')),
      shown.length ? null : el('p', { class: 'empty', text: 'No projects here.' }),
      group('1X projects', section('1X')),
      group('REC projects', section('REC')),
      group(grouped ? 'Other projects' : 'Active projects', section('')),
      group('On hold', held),
      delivered.length ? [
        el('h2', {}, el('button', { type: 'button', 'aria-expanded': String(filter.delivered), text: (filter.delivered ? 'Hide' : 'Show') + ' delivered (' + delivered.length + ')',
          onclick: function () { filter.delivered = !filter.delivered; redraw(); } })),
        filter.delivered ? el('ul', { class: 'rows' }, delivered.map(function (p) {
          return el('li', {}, el('a', { href: '#p/' + p.id }, el('strong', { text: nameOf(p) }),
            el('span', { text: p.statusNote }), el('span', { text: p.deliveredOn ? shortDate(p.deliveredOn) : '' })));
        })) : null
      ] : null
    ], el('button', { type: 'button', text: 'Check all for updates', onclick: function () { check(); } }));
  }

  // ---------- Prospects ----------

  function prospects() {
    var list = data.prospects.slice().sort(function (a, b) { return a.lastContact < b.lastContact ? 1 : -1; });
    page('Prospects', list.length + ' possible ' + (list.length === 1 ? 'job' : 'jobs'),
      el('div', { class: 'narrow' },
        el('p', {}, el('a', { class: 'button', href: '#new/prospect', text: 'New prospect' })),
        list.length ? el('ul', { class: 'rows' }, list.map(function (p) {
          return el('li', {}, el('a', { href: '#p/' + p.id }, el('strong', { text: nameOf(p) }),
            el('span', { text: p.stage === 'Hold' ? 'On hold. ' + p.statusNote : p.statusNote }),
            el('span', { text: contactAge(p) })));
        })) : el('p', { class: 'empty', text: 'No prospects yet.' })));
  }

  // ---------- One project ----------

  function form(p, isNew) {
    var inputs = {};
    function field(key, label, kind, options, wide) {
      var input;
      if (kind === 'select') {
        input = el('select', {}, options.map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
      } else if (kind === 'area') input = el('textarea', {});
      else input = el('input', { type: kind || 'text' });
      if (kind === 'checkbox') input.checked = !!p[key]; else input.value = p[key] || '';
      inputs[key] = input;
      if (kind === 'checkbox') return el('label', { class: 'check' + (wide ? ' wide' : '') }, input, label);
      return el('label', { class: wide ? 'wide' : '' }, label, input);
    }
    var node = el('form', {
      class: 'panel',
      onsubmit: function (event) {
        event.preventDefault();
        var out = isNew ? {} : { id: p.id };
        Object.keys(inputs).forEach(function (key) {
          out[key] = inputs[key].type === 'checkbox' ? inputs[key].checked : inputs[key].value;
        });
        change('saveProject', out, isNew ? 'Added' : 'Saved', isNew ? function (made) { location.hash = '#p/' + made.id; } : null);
      }
    },
      el('h2', { text: 'Details' }),
      el('div', { class: 'fields' },
        field('client', 'Client'), field('title', 'Project name'),
        field('kind', 'Type', 'select', [['project', 'Project'], ['prospect', 'Prospect']]),
        field('company', 'Whose client', 'select', [['', 'Not set'], ['VD', 'Video Dept.'], ['C119', 'Company 119']]),
        field('stage', 'Stage', 'select', [['', 'Not set']].concat(ALL_STAGES.map(function (s) { return [s, s]; }))),
        field('lead', 'Account lead'),
        field('section', 'Group', 'select', [['', 'Not set'], ['1X', '1X'], ['REC', 'REC']]),
        field('waiting', 'Waiting on the client', 'checkbox', null, true),
        field('statusNote', 'Where it stands', 'area', null, true),
        field('contactName', 'Contact name'), field('emails', 'Contact email'),
        field('lastContact', 'Last contact', 'date'), field('signedOn', 'Signed or first payment', 'date'),
        field('kickoffOn', 'Kickoff', 'date'), field('shootOn', 'Shoot', 'date'),
        field('deliveredOn', 'Delivered', 'date'), field('deadline', 'Deadline', 'date'),
        field('proposalOn', 'Proposal sent', 'date'), field('cost', 'Cost'),
        field('link', 'Link', 'text', null, true),
        field('fromOverride', 'Send email from', 'select',
          [['', 'Follow whose client it is'], ['jon@videodept.com', 'jon@videodept.com'], ['jon@company119.com', 'jon@company119.com']], true),
        field('comments', 'Internal comments', 'area', null, true)),
      el('div', { class: 'savebar' }, el('button', { class: 'primary', type: 'submit', text: isNew ? 'Add project' : 'Save changes' })));
    node.inputs = inputs;
    return node;
  }

  // Reading ClickUp is automatic. Changing a status takes the Approve button.
  function clickupPanel(p, linked) {
    var box = el('div', { class: 'clickup' });
    function say_(text, kind) { return el('p', { class: kind || 'note', text: text }); }
    function button(text, onclick, kind) { return el('button', { type: 'button', class: kind, text: text, onclick: onclick }); }
    function fail(error, retry) {
      box.replaceChildren(say_(error.message, 'problem'), el('div', { class: 'actions' }, button('Try again', retry || show)));
    }
    function link(target, taskId) {
      box.replaceChildren(say_('Saving'));
      api('linkClickup', { projectId: p.id, target: target, taskId: taskId }).then(function (made) {
        p.clickupListId = made.clickupListId;
        p.clickupTaskId = made.clickupTaskId;
        linked();
        show();
      }).catch(function (error) { fail(error); });
    }
    function choose() {
      box.replaceChildren(say_('Looking through ClickUp'));
      api('clickupMatches', { projectId: p.id }).then(function (found) {
        var picker = el('select', { 'aria-label': 'ClickUp project' },
          el('option', { value: '', text: 'Pick the ClickUp project' }),
          found.targets.map(function (t) { return el('option', { value: t.key, text: t.name }); }));
        if (found.targets[0] && found.targets[0].match) picker.value = found.targets[0].key;
        box.replaceChildren(picker, el('div', { class: 'actions' },
          button('Link this project', function () { if (picker.value) link(picker.value, ''); }, 'primary')));
      }).catch(function (error) { fail(error, choose); });
    }
    function show(warning) {
      if (!p.clickupListId) {
        box.replaceChildren(say_('Not linked to ClickUp yet.'), el('div', { class: 'actions' }, button('Link to ClickUp', choose)));
        return;
      }
      box.replaceChildren(say_('Checking ClickUp'));
      api('clickupView', { projectId: p.id }).then(function (view) {
        var task = view.tasks.filter(function (t) { return t.id === view.taskId; })[0];
        var picker = el('select', { 'aria-label': 'ClickUp task', onchange: function () { if (this.value) link(p.clickupListId, this.value); } },
          el('option', { value: '', text: view.tasks.length ? 'Pick the task' : 'No open tasks there' }),
          view.tasks.map(function (t) { return el('option', { value: t.id, text: t.name + (t.list ? ' (' + t.list + ')' : '') }); }));
        picker.value = task ? task.id : '';
        var parts = [typeof warning === 'string' ? say_(warning, 'problem') : null, picker], actions = [button('Unlink', function () { link('', ''); }, 'quiet')];
        if (task && !view.saved) {
          parts.push(say_('Suggested task. ClickUp says "' + task.status + '".'));
          actions.push(button('Use this task', function () { link(p.clickupListId, task.id); }, 'primary'));
        } else if (task && !view.appStatus) {
          parts.push(say_('ClickUp says "' + task.status + '". Set a stage and save to compare.'));
        } else if (task && task.status.toLowerCase() === view.appStatus.toLowerCase()) {
          parts.push(say_('ClickUp and the app agree: "' + task.status + '".'));
        } else if (task) {
          parts.push(say_('ClickUp says "' + task.status + '". The app says "' + view.appStatus + '".'));
          actions.push(button('Change ClickUp to "' + view.appStatus + '"', function () {
            box.replaceChildren(say_('Sending to ClickUp'));
            api('applyStatus', { projectId: p.id, taskId: task.id, from: task.status, to: view.appStatus }).then(function () {
              say('ClickUp updated');
              show();
            }).catch(function (error) { show(error.message); });
          }, 'primary'));
        }
        box.replaceChildren.apply(box, parts.filter(Boolean).concat(el('div', { class: 'actions' }, actions)));
      }).catch(function (error) { fail(error); });
    }
    show();
    return box;
  }

  function sendPanels(p) {
    var openSlot = el('span', {}), noteText = '';
    // ClickUp takes no draft from outside, so one click copies the note and opens the task for pasting.
    function drawOpen() {
      var label = 'Copy note and open task';
      openSlot.replaceChildren(p.clickupTaskId
        ? el('a', { class: 'button primary', href: 'https://app.clickup.com/t/' + encodeURIComponent(p.clickupTaskId), target: '_blank', rel: 'noopener noreferrer', text: label,
          onclick: function () { copy(noteText, 'Note copied. Paste it into the comment box.'); } })
        : el('button', { type: 'button', disabled: true, title: 'Pick a ClickUp task first', text: label }));
    }
    drawOpen();
    var preview = el('div', {}, el('p', { class: 'note', text: 'Writing the draft' }));
    var note = el('div', {}, el('p', { class: 'note', text: 'Writing the note' }));
    var picker = el('select', { 'aria-label': 'Which email', onchange: function () { fetchDraft(this.value); } },
      data.templates.map(function (t) { return el('option', { value: t.id, text: t.label }); }));
    var open = data.alerts.filter(function (a) { return a.projectId === p.id && a.state === 'open' && a.type === 'email'; })[0];
    var first = open ? open.ruleId : 'general';
    picker.value = first;
    var latest = 0;

    function fetchDraft(templateId) {
      var mine = ++latest;
      api('getDraft', { projectId: p.id, templateId: templateId }).then(function (draft) {
        if (mine !== latest) return;
        preview.replaceChildren(
          el('p', { class: 'note', text: draft.from ? 'From ' + draft.from + (draft.to ? ' to ' + draft.to : '. No contact email saved yet.') : 'Set "Whose client" below and save to pick the account.' }),
          el('div', { class: 'preview', text: 'Subject: ' + draft.subject + '\n\n' + draft.body }),
          el('div', { class: 'actions' },
            el('button', { type: 'button', text: 'Copy text', onclick: function () { copy(draft.body, 'Message copied'); } }),
            draft.url ? emailLink(draft) : null));
        noteText = draft.clickupNote;
        note.replaceChildren(
          el('div', { class: 'preview', text: draft.clickupNote }),
          el('div', { class: 'actions' },
            el('button', { type: 'button', text: 'Copy note', onclick: function () { copy(draft.clickupNote, 'ClickUp note copied'); } }),
            openSlot));
      }).catch(function (error) { preview.replaceChildren(el('p', { class: 'problem', text: error.message })); });
    }
    fetchDraft(first);

    var history = data.history.filter(function (h) { return h.projectId === p.id; }).reverse();
    return el('div', {},
      el('section', { class: 'panel' }, el('h2', { text: 'Email the client' }), picker, preview),
      el('section', { class: 'panel' }, el('h2', { text: 'ClickUp' }), clickupPanel(p, drawOpen), note),
      history.length ? el('section', { class: 'panel' }, el('h2', { text: 'History' }),
        el('ul', { class: 'history' }, history.map(function (h) {
          return el('li', {}, el('time', { text: h.date }), el('span', { text: h.what }));
        }))) : null);
  }

  function project(id, kind) {
    var isNew = !id;
    var p = isNew ? { kind: kind || 'project', stage: kind === 'prospect' ? '' : 'Kickoff', company: '', section: kind === 'prospect' ? '' : '1X' } : find(id);
    if (!p) return page('Not found', '', el('p', {}, el('a', { href: '#projects', text: 'Back to projects' })));
    var details = form(p, isNew);

    function drawTrack() {
      var stage = details.inputs.stage.value, at = STAGE_LINE.indexOf(stage);
      var set = function (value) { details.inputs.stage.value = value; drawTrack(); say('Press Save changes to keep the new stage'); };
      track.replaceChildren.apply(track, STAGE_LINE.map(function (name, i) {
        return el('button', { type: 'button', class: i === at ? 'now' : i < at ? 'past' : '', 'aria-pressed': String(i === at), text: name, onclick: function () { set(name); } });
      }).concat(el('button', { type: 'button', class: stage === 'Hold' ? 'now' : '', 'aria-pressed': String(stage === 'Hold'), text: 'Hold', onclick: function () { set('Hold'); } })));
    }
    var track = el('div', { class: 'track' });
    details.inputs.stage.addEventListener('change', drawTrack);
    drawTrack();

    var link = /^https?:\/\//.test(p.link || '')
      ? el('p', {}, el('a', { class: 'button', href: p.link, target: '_blank', rel: 'noopener noreferrer', text: 'Open project link' })) : null;
    var sub = isNew ? '' : (COMPANY[p.company] || 'No company set') + ', ' + (p.stage || 'no stage') + (p.waiting ? ', waiting on client' : '');
    page(isNew ? (p.kind === 'prospect' ? 'New prospect' : 'New project') : nameOf(p), sub, [
      el('div', { class: 'timeline' }, track), link,
      el('div', { class: 'project' }, details, isNew ? el('div', {}) : sendPanels(p))
    ]);
    // On a phone the timeline scrolls: start it at the current stage.
    var current = track.querySelector('.now');
    if (current) track.parentNode.scrollLeft = current.offsetLeft - 60;
  }

  // ---------- Routing ----------

  function render() {
    var parts = location.hash.replace('#', '').split('/'), view = parts[0] || 'projects';
    if (view === 'board') view = 'projects';
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
      if (a.dataset.view === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (view === 'today') today();
    else if (view === 'prospects') prospects();
    else if (view === 'p') project(parts[1]);
    else if (view === 'new') project('', parts[1]);
    else projects();
    footer();
  }

  function footer() {
    if (mock) return;
    app.appendChild(el('footer', {}, el('button', {
      type: 'button', class: 'quiet', text: 'Sign out',
      onclick: function () {
        var done = function () { forget(); data = null; connect(); };
        if (localStorage.getItem('vd.session')) api('signOut', {}).then(done, done); else done();
      }
    })));
  }

  var seen = location.hash;
  window.addEventListener('hashchange', function () {
    if (location.hash === seen) return;
    seen = location.hash;
    if (data) { render(); window.scrollTo(0, 0); }
  });
  // Coming back from Gmail or ClickUp: pick up anything that changed.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && data && !/^#(p|new)/.test(location.hash)) load();
  });

  // Earlier builds kept an app link and a PIN on the device.
  localStorage.removeItem('vd.url');
  localStorage.removeItem('vd.pin');
  if (mock || localStorage.getItem('vd.session')) load();
  else connect();
})();
