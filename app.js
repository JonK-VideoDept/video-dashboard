// The dashboard. Holds no data of its own: everything comes from Jon's script after he signs in.
// All text is put on screen with textContent, never as HTML.
(function () {
  var STAGE_LINE = ['Kickoff', 'Script Writing', 'Scheduling Shoot', 'Shoot Booked', 'File Org', 'Edit',
    'Internal Review', 'External Review', 'Broadcast', 'Delivered'];
  var ALL_STAGES = STAGE_LINE.slice(0, -1).concat('Hold', 'Delivered');
  var COMPANY = { VD: 'Video Dept.', C119: 'Company 119' };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var ERRORS = {
    TEMPLATE_CHANGED: 'The kickoff template could not be filled. Check its table still starts with Discussion Outline.',
    TOO_LONG: 'That answer is too long.',
    BAD_TRANSCRIPT: 'Paste the transcript text, or a full link that starts with https://',
    TRANSCRIPT_TOO_LONG: 'That is too long to paste. Put it in a Google Doc and paste the link.',
    NOT_ALLOWED: 'That Google account cannot open this dashboard. Use one of your two work accounts.',
    SIGN_IN_FAILED: 'Google could not confirm the sign-in. Try again.',
    SIGN_IN_AGAIN: 'Please sign in again.',
    GOOGLE_NOT_SET: 'Google sign-in is not switched on in your script yet.',
    NOT_FOUND: 'That item is no longer there. Reload the page.',
    BAD_RECURRING: 'Check the type, shape, month and length. A motion graphic or ad needs a length in seconds.',
    BAD_CAMPAIGN: 'Each row needs a month, a platform and at least one number. Numbers cannot be negative.',
    VD_ONLY: 'Only Video Dept. clients can be recurring.',
    BAD_HOLD: 'Enter a whole number of days, weeks or months.',
    PANDADOC_NO_KEY: 'PandaDoc is not connected yet. Add PANDADOC_KEY to the script settings.',
    PANDADOC_BAD_KEY: 'PandaDoc did not accept the key. Check PANDADOC_KEY in the script settings.',
    PANDADOC_ERROR: 'PandaDoc did not answer. Try again in a minute.',
    UNKNOWN_CLIENT: 'That client is not on the dashboard yet.',
    BAD_PANDADOC: 'Those PandaDoc results could not be saved.',
    FRESHBOOKS_NOT_SET: 'Add the two FreshBooks keys in the script settings first.',
    FRESHBOOKS_REFUSED: 'FreshBooks did not accept the sign-in. Press Connect again.',
    FRESHBOOKS_NOT_CONNECTED: 'FreshBooks is not connected yet.',
    FRESHBOOKS_ERROR: 'FreshBooks did not answer as expected. Try again later.',
    BAD_TERMS: 'Give each payment its own name and an amount.',
    BILL_STARTED: 'A payment already marked invoiced or paid cannot be changed. Undo its mark first.',
    BAD_MONEY: 'Enter amounts as numbers that are not negative.',
    BAD_CONTRACT: 'Give the contract a name and an amount. A link must start with https://.',
    PANDADOC_TOO_BIG: 'That agreement is too large to download here. Open it in PandaDoc instead.',
    ALREADY_STARTED: 'That client was already set up.',
    NOT_SIGNED: 'That agreement is not signed yet.',
    ALREADY_RECURRING: 'That client is already on the Recurring page.',
    CLIENT_REQUIRED: 'Add a client name first.',
    BAD_ORDER: 'The list changed. Refresh and move it again.',
    BAD_LOGO: 'That picture could not be used as a logo.',
    BAD_PHOTO: 'That picture could not be used as a photo.',
    BAD_WEBSITE: 'Type their website address, such as example.com.',
    SITE_UNREACHABLE: 'That website did not let the dashboard read it. Add a photo by hand instead.',
    PHOTO_TOO_BIG: 'That picture is too large. Pick another.',
    BAD_STAGE: 'That phase is not available for this one.',
    BAD_ROUNDS: 'Rounds must be a whole number from 0 to 99.',
    BAD_DELIVERABLE: 'Each deliverable needs a name and a count from 1 to 999.',
    BAD_LINK: 'That is not a web address. Paste the full link, such as https://example.com/folder',
    CLICKUP_NO_TOKEN: 'ClickUp is not connected yet. Add your ClickUp token to the script settings.',
    CLICKUP_BAD_TOKEN: 'ClickUp refused the token. Paste a fresh one into the script settings.',
    CLICKUP_ERROR: 'ClickUp did not answer. Nothing was changed.',
    CLICKUP_CHANGED: 'Something changed since you looked, so nothing was sent. Check what it says now, below.',
    CLICKUP_BAD_LINK: 'That ClickUp link could not be saved.',
    CLICKUP_NO_STATUS: 'That ClickUp list does not have this status. Nothing was changed.',
    CLICKUP_NO_COMMENT: 'The status changed, but the comment did not post. Close this and try again.',
    CLICKUP_NO_PERSON: 'That person was not found in ClickUp. Pick someone else.',
    CLICKUP_NO_HANDOFF: 'The comment posted, but the task was not fully handed over. Check the assignee and tags in ClickUp.',
    CLICKUP_NO_LINK: 'Add the link to the new cut first.',
    NEEDS_COMMENT: 'Write a comment first.',
    SCRIPT_EXISTS: 'This video already has a script. Clear its link first, then start a new one.',
    BAD_SCRIPT: 'That script is empty or too long. Paste it again.',
    CLAUDE_NO_KEY: 'Fix spelling needs your Claude key. Add ANTHROPIC_API_KEY to the script settings.',
    CLAUDE_BAD_KEY: 'Claude refused the key. Paste a fresh one into the script settings.',
    CLAUDE_NO_CREDIT: 'Your Claude account is out of credit. Add credit, then try again.',
    CLAUDE_BUSY: 'Claude is busy. Try again in a minute.',
    CLAUDE_TOO_LONG: 'That is too long to check. Keep it under 5,000 characters.',
    CLAUDE_ERROR: 'Claude could not check that. Your comment is unchanged.',
    BAD_TEMPLATE: 'Your costing template has changed shape. It needs Hourly Rate, PASS THROUGH COSTS and Total w/ Tax rows.',
    NEEDS_CLIENT: 'Type the client name first.',
    NOTHING_TICKED: 'Tick at least one line first.',
    BAD_COSTING: 'Check the hours and costs. If the template changed, refresh and try again.',
    BAD_LENGTH: 'Pick 2 hours, half day or full day.',
    BAD_HOURS: 'Type the hours as a number, such as 3 or 1.5.',
    NO_CALENDAR: 'Your calendars could not be read, so there is no forecast right now.',
    UNKNOWN_ACTION: 'Your Google script is an older version. It needs the update before this works.'
  };

  var mock = /[?&]mock=1/.test(location.search), CONFIG = window.VD_CONFIG;
  var data = null, filter = { company: '', delivered: false, archived: false }, findings = {};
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
  function everyone() { return data.projects.concat(data.prospects, data.archived); }
  function find(id) { return everyone().filter(function (p) { return p.id === id; })[0]; }
  function nameOf(p) { return p.title || p.client; }
  function contactAge(p) {
    if (!p.lastContact) return 'No contact date';
    var days = dayCount(p.lastContact, data.today);
    return days <= 0 ? 'Contacted today' : 'Contact ' + days + (days === 1 ? ' day ago' : ' days ago');
  }

  // ---------- Talking to the script ----------

  // Photos arrive quietly behind the page. Everything else shows the loading icon if it drags.
  var QUIET = ['getPhotos', 'saveKickoff', 'bookings', 'listMeetings', 'findTranscripts', 'clickupComments', 'clickupThread', 'clickupComment', 'clickupPeople', 'saveScriptAnswers', 'syncPandadoc', 'pandadocDone', 'pandadocFile', 'pullShoots']; // each shows its own waiting line, or none
  var READS = ['getAll', 'listMeetings', 'getDraft', 'checkUpdates', 'websitePhotos', 'websitePhoto', 'clickupMatches', 'clickupView', 'clickupDeliverables', 'clickupNewTasks', 'clickupDraft', 'clickupTask', 'clickupPeople', 'getKickoff', 'getCosting', 'getWorkload', 'scriptBrief', 'saveScriptAnswers'];

  function api(action, payload) {
    var answer = ask(action, payload);
    // After a save, the client page brings its list and history up to date.
    if (READS.indexOf(action) < 0) answer.then(function () { if (clients) clients.saved(); }, function () {});
    // The first load already has the icon in the middle of the page.
    if (QUIET.indexOf(action) >= 0 || app.querySelector('.loader')) return answer;
    return track(answer, READS.indexOf(action) >= 0 ? 'Loading' : 'Saving');
  }

  function ask(action, payload) {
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

  function complete(result) {
    result.deliverables = result.deliverables || [];
    result.priority = result.priority || [];
    result.archived = result.archived || [];
    result.photos = result.photos || {};
    result.emails = result.emails || {};
    result.bookings = result.bookings || [];
    result.transcripts = result.transcripts || [];
    result.meetings = result.meetings || [];
    return result;
  }

  // The demo keeps nothing on the device.
  var logos = window.VDLogos(mock ? { getItem: function () { return null; }, setItem: function () {} } : localStorage);

  // The demo keeps the last list only until its tab closes.
  var last = window.VDLast(mock ? sessionStorage : localStorage, Date.now);
  // stale: the screen is from an earlier visit. failed: the new list did not arrive.
  var stale = false, failed = false, sent = 0, applied = 0;

  // Takes in a new list. Resolves to true when it differs from the one held.
  function fetchAll(send) {
    var mine = ++sent;
    return send('getAll', logos.ask()).then(function (result) {
      if (mine < applied) return false; // one asked for later is already in
      applied = mine;
      data = complete(logos.fill(result));
      stale = failed = false;
      lookForTranscripts();
      pullShoots();
      return last.keep(data);
    });
  }

  // Once a visit: if a booked meeting is over with no transcript, ask the script to go and look.
  var looked = false;
  function lacking(b) {
    return b.type !== 'shoot' && Date.parse(b.end) < Date.now() && !data.transcripts.some(function (t) { return t.bookingId === b.id; });
  }
  function lookForTranscripts() {
    // A connected meeting counts too: one coming up may have moved.
    var unheard = data.meetings.some(function (m) { return !data.transcripts.some(function (t) { return t.bookingId === 'M:' + m.eventId; }); });
    if (looked || !(unheard || data.bookings.some(lacking))) return;
    looked = true;
    api('findTranscripts').then(function (result) {
      // Found ones show on the next redraw, without wiping anything being typed.
      if (result.found) return refresh().then(function () { say('Meeting transcript added'); if (redrawTranscripts) redrawTranscripts(); });
    }).catch(function () {});
  }

  // Once a visit: shoots booked through Calendly go onto their cards, without waiting for the timer.
  var pulled = false;
  function pullShoots() {
    if (pulled || mock) return;
    pulled = true;
    api('pullShoots').then(function (result) {
      if (!result.filed.length && result.asks === (data.shootAsks || []).length) return;
      var added = result.filed.map(function (b) { return b.client + ' shoot added for ' + shortDate(b.date); }).join(', ');
      return refresh().then(function () {
        if (!typed && !document.querySelector('dialog[open]')) render();
        say(added || 'A shoot booking needs a client. See the home page.');
      });
    }).catch(function () {});
  }

  function notLoaded(error) {
    if (/^(SIGN_IN|NOT_ALLOWED)/.test(error.code || '')) { forget(); data = null; }
    if (!data) connect(error.message);
    else say(error.message, true);
  }

  function load() {
    return fetchAll(api).then(function () {
      if (!data) return;
      nav.hidden = false;
      render();
    }).catch(notLoaded);
  }

  // Opening: the last list at once, then the new one behind it.
  function start() {
    var held = last.read();
    if (!held) return load();
    data = complete(logos.fill(held));
    stale = true;
    nav.hidden = false;
    render();
    var note = loader.cloneNode(true);
    note.className = 'loader corner';
    note.querySelector('p').textContent = 'Updating';
    document.body.appendChild(note);
    fetchAll(ask).then(function (changed) {
      note.remove();
      if (!data) return;
      // Redrawing would wipe a date being typed, so that waits for the next redraw.
      kickoffs.flushAll();
      var typing = app.querySelector('.editor, .sorting') || app.querySelector('input:focus, textarea:focus, select:focus');
      if (app.querySelector('.loader') || (changed && !typing)) render();
    }).catch(function (error) {
      note.remove();
      failed = true;
      notLoaded(error);
      if (data && /^#[pk]\//.test(location.hash)) render();
    });
  }

  function change(action, payload, done, then) {
    say('Saving');
    return api(action, payload).then(function (result) {
      return load().then(function () { say(typeof done === 'function' ? done(result) : done); if (then) then(result); });
    }).catch(function (error) { say(error.message, true); });
  }

  // ---------- Sign in ----------

  // Unsent kickoff notes survive a sign-in that ran out. Only Sign out removes them.
  function forget(everything) {
    if (everything) kickoffs.forget();
    Object.keys(localStorage).forEach(function (key) {
      if (key === 'vd.session' || key === 'vd.logos' || key === 'vd.last' || key.indexOf('vd.photo.') === 0) localStorage.removeItem(key);
    });
    logos.drop();
    last.drop();
    applied = ++sent; // an answer still on its way is ignored
  }

  var loader = app.querySelector('.loader');
  var floating = loader.cloneNode(true);
  floating.className = 'loader busy';
  var track = window.VDBusy(floating, function () { return document.querySelector('dialog[open]') || document.body; },
    { set: function (run, ms) { return setTimeout(run, ms); }, clear: function (timer) { clearTimeout(timer); } });
  function waiting() {
    loader.querySelector('p').textContent = 'Signing in';
    app.replaceChildren(loader);
  }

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

  // The list a project was opened from, and how far down it was scrolled.
  var from = null;
  var LISTS = { '': 'home', '#home': 'home', '#workload': 'workload calendar', '#priority': 'priority', '#clients': 'clients', '#completed': 'completed', '#recurring': 'recurring', '#contracts': 'invoices', '#projects': 'projects', '#types': 'deliverable types' };

  function backTo(kind) {
    var hash = from ? from.hash : '#clients';
    return el('a', { class: 'button back', href: hash, text: '‹ Back to ' + LISTS[hash] });
  }

  function page(title, sub, body, extra, back) {
    var actions = extra ? el('div', { class: 'band-actions' }, extra) : null;
    app.replaceChildren(
      el('div', { class: 'band' + (actions ? ' with-action' : '') }, back || null, typeof title === 'string' ? el('h1', { text: title }) : title,
        sub ? el('p', { class: 'sub', text: sub }) : null, actions),
      el('img', { class: 'clapper', src: 'https://eadn-wc01-16226300.nxedge.io/wp-content/uploads/2022/10/ColorClapperDivider-2048x145.png.webp', alt: '' }),
      el('main', {}, body));
  }

  function emailLink(draft) {
    return el('a', {
      class: 'button primary', href: draft.url, target: '_blank', rel: 'noopener noreferrer', text: 'Email Client',
      onclick: draft.copyBody ? function () { copy(draft.body, 'Message copied. Paste it into the email.'); } : null
    });
  }

  // ---------- Priority and Projects ----------

  // Phone photos and big artwork are shrunk until they fit in a sheet cell.
  function shrink(file, done, fail) {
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
    image.onerror = function () { URL.revokeObjectURL(url); (fail || say)(ERRORS.BAD_LOGO, true); };
    image.src = url;
  }

  // Card photos are wider than logos and saved as JPEG, stepped down until they fit in a sheet cell.
  function shrinkPhoto(file, done, fail) {
    var url = URL.createObjectURL(file), image = new Image();
    image.onload = function () {
      var out = '';
      [800, 720, 640, 560, 480, 400, 320].some(function (size) {
        var scale = Math.min(1, size / Math.max(image.width, image.height));
        var canvas = el('canvas', {});
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        var pen = canvas.getContext('2d');
        pen.fillStyle = '#fff';
        pen.fillRect(0, 0, canvas.width, canvas.height);
        pen.drawImage(image, 0, 0, canvas.width, canvas.height);
        return [0.82, 0.68].some(function (quality) {
          out = canvas.toDataURL('image/jpeg', quality);
          return out.length <= 45000;
        });
      });
      URL.revokeObjectURL(url);
      done(out);
    };
    image.onerror = function () { URL.revokeObjectURL(url); (fail || say)(ERRORS.BAD_PHOTO, true); };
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
      found.none ? null : el('button', { type: 'button', class: 'primary', text: 'Update', onclick: function () {
        var out = { id: p.id, shootOn: found.shootOn };
        if (found.stage) out.stage = found.stage;
        delete findings[p.id];
        change('saveProject', out, savedText('Updated'));
      } }),
      el('button', { type: 'button', class: 'quiet', text: 'Dismiss', onclick: function () { delete findings[p.id]; render(); } }));
  }

  // A save that touched the calendar says what it did there.
  function savedText(otherwise) {
    return function (result) { return result.calendar ? wall.calendarText(result.calendar) : otherwise; };
  }

  // Archiving hides a project without deleting anything, so it needs no "are you sure".
  function archive(p, away) {
    change('saveProject', { id: p.id, archivedOn: away ? data.today : '' },
      away ? 'Archived. Find it under Past in Clients.' : 'Restored');
  }

  function redraw() { motion.run(function () { priority(); footer(); }); }

  var ordering = Promise.resolve();
  function saveOrder(ids) {
    // The list held here is put in the new order, so a redraw shows it before the sheet answers.
    var byId = {}, next = 0;
    data.projects.forEach(function (p) { byId[p.id] = p; });
    data.projects = data.projects.map(function (p) { return ids.indexOf(p.id) < 0 ? p : byId[ids[next++]]; });
    applied = ++sent; // a list asked for before this has the old order
    ordering = ordering.then(function () { return api('reorder', { ids: ids }); })
      .then(function () { say('Priority saved'); return fetchAll(ask); })
      .catch(function (error) { say(error.message, true); return load(); });
  }

  // The numbers on screen move among themselves; whatever a company filter hides keeps its place.
  function savePriority(shownKeys) {
    var full = wall.priorityList(data.projects, data.priority).map(function (x) { return x.key; });
    var keys = wall.mergeOrder(full, shownKeys);
    data.priority = wall.mergeOrder(data.priority, keys);
    wall.renumber(document.querySelector('.priority-lists'));
    applied = ++sent;
    ordering = ordering.then(function () { return api('prioritize', { keys: keys }); })
      .then(function () { say('Priority saved'); return fetchAll(ask); })
      .catch(function (error) { say(error.message, true); return load(); });
  }

  // One numbered line of deliverables, whatever project each belongs to.
  function priorityGroup(shown, compact) {
    var seen = {};
    // Anything with the client moves to a thin striped strip, so the first real task is on screen.
    var aside = wall.splitSnoozed(wall.priorityList(shown, data.priority), data.today);
    var parts = wall.splitClientHold(aside.rest);
    var snoozedBox = aside.held.length ? el('section', { class: 'client-hold snoozed' },
      el('p', { class: 'client-hold-head' }, el('span', { text: 'On hold (' + aside.held.length + ')' }), el('span', { text: 'back soonest first' })),
      aside.held.map(wall.snoozeRow)) : null;
    var held = parts.hold.length ? el('section', { class: 'client-hold' },
      el('p', { class: 'client-hold-head' }, el('span', { text: 'Waiting on client (' + parts.hold.length + ')' }), el('span', { text: 'longest wait first' })),
      parts.hold.map(wall.holdRow)) : null;
    var cards = parts.rest.map(function (x, i) {
      // Anything found for a project is offered once, on its highest card.
      var first = !seen[x.p.id];
      seen[x.p.id] = true;
      return wall.ranked(x, i + 1, first);
    });
    if (!cards.length && !held && !snoozedBox) return null;
    var kind = compact ? 'group priority compact' : 'group priority';
    var mine = el('div', { class: kind + ' mine' }, cards);
    // The cards for jobs with Company 119 wait in a hidden list. What shows is a thin blue line each.
    var theirs = el('div', { class: kind + ' theirs' });
    // The numbered cards come first. The thin lists sit under them: with the client, on hold, then with Company 119.
    var box = el('div', { class: 'priority-lists' }, mine, held, snoozedBox,
      el('section', { class: 'priority-theirs' },
        el('p', { class: 'client-hold-head theirs-head' }, el('span', { text: 'Waiting on Company 119' }), el('span', { text: 'assigned to someone else in ClickUp' })),
        el('div', { class: 'theirs-rows' }), theirs));
    placeWaiting(box);
    return box;
  }

  // The card just sent slides out, and this line slides in where it was.
  var sendOff = window.VDSendOff({
    wait: function (fn, ms) { setTimeout(fn, ms); }, now: Date.now,
    reduced: function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  });
  var sentKey = '';
  function sentLine(card) {
    var note = card.querySelector('.cu-waiting');
    var who = wall.waitingNames(note ? note.getAttribute('title') : '').join(', ');
    var found = wall.priorityList(data.projects, data.priority).filter(function (x) { return 'card-' + x.key === card.id; })[0];
    sentKey = found ? found.key : '';
    var name = found ? found.p.client || nameOf(found.p) : '';
    return el('div', { class: 'sent-line', role: 'status' },
      el('div', {}, el('b', { text: 'Waiting on Company 119' }), el('span', { text: [name, who ? 'with ' + who : ''].filter(Boolean).join(', ') })));
  }
  // The same job's line in the list at the top slides in too.
  function arrive() {
    var row = sentKey && document.querySelector('.theirs-row[data-key="' + sentKey + '"]');
    if (row) row.classList.add('arrived');
  }

  // ClickUp answers after the page is drawn, so cards move when it does.
  function placeWaiting(box) { motion.run(function () { placeNow(box); }); }
  function placeNow(box) {
    box = box || document.querySelector('.priority-lists');
    if (!box) return;
    // Not while a card is being dragged.
    if (box.querySelector('.sorting')) { setTimeout(placeWaiting, 500); return; }
    if (sendOff.hold(box, sentLine, function () { placeWaiting(); arrive(); })) return;
    var cards = wall.priorityList(data.projects, data.priority).map(function (x) {
      return box.querySelector('[id="card-' + x.key + '"]');
    }).filter(Boolean);
    var theirs = box.querySelector('.group.theirs');
    wall.splitWaiting(box.querySelector('.group.mine'), theirs, cards);
    // One blue line for each card that moved, in the same order.
    var items = wall.priorityList(data.projects, data.priority);
    var rows = items.map(function (x) {
      var card = box.querySelector('[id="card-' + x.key + '"]');
      if (!card || card.parentNode !== theirs) return null;
      var note = card.querySelector('.cu-waiting');
      var row = wall.theirsRow(x, wall.waitingNames(note ? note.getAttribute('title') : ''));
      row.setAttribute('data-key', x.key);
      return row;
    }).filter(Boolean);
    box.querySelector('.theirs-rows').replaceChildren.apply(box.querySelector('.theirs-rows'), rows);
    var head = box.querySelector('.theirs-head span');
    if (head) head.textContent = 'Waiting on Company 119 (' + rows.length + ')';
    box.querySelector('.priority-theirs').hidden = !rows.length;
    wall.renumber(box);
  }

  // Every open deliverable in one ranked list, as cards or slim rows.
  function priority() {
    var shape = view.get();
    var shown = data.projects.filter(function (p) {
      return (!filter.company || p.company === filter.company) && p.stage !== 'Delivered' && p.stage !== 'Hold';
    });
    var choose = function (company, label) {
      return el('button', { type: 'button', 'aria-pressed': String(filter.company === company), text: label,
        onclick: function () { filter.company = company; redraw(); } });
    };
    app.replaceChildren(wall.hero(shown, [
      el('button', { type: 'button', class: 'primary', text: '+ Add a deliverable', onclick: function () { sheets.addAnywhere(redraw); } }),
      el('button', { type: 'button', text: 'Check ClickUp for new videos', onclick: function () { sheets.newFromClickup(); } })
    ], 'Priority'), el('main', { class: 'wall' },
      el('div', { class: 'filters' }, choose('', 'All'), choose('VD', 'Video Dept.'), choose('C119', 'Company 119'),
        wall.viewSwitch(shape, function (next) { view.set(next); redraw(); })),
      data.schedulerTrouble ? el('p', { class: 'trouble', role: 'alert', text: data.schedulerTrouble }) : null,
      recurring.banner(),
      kit.panda.banner(),
      shown.length ? null : el('p', { class: 'empty', text: 'Nothing on the list.' }),
      priorityGroup(shown, shape === 'list')));
    wall.fetchPhotos();
  }

  // ---------- One project ----------

  // onClient: this form sits on the client's page, where the gear holds what is true of the client.
  // single: the client has only this job, so the gear holds its cost and comments too.
  function form(p, isNew, onClient, single) {
    var inputs = {};
    var inGear = onClient ? ['client', 'company', 'contactName', 'emails', 'website', 'fromOverride'].concat(single ? ['cost', 'comments'] : []) : [];
    // Due dates are on each deliverable now. An old deadline stays editable until it is cleared.
    if (onClient && !p.deadline) inGear.push('deadline');
    function field(key, label, kind, options, wide) {
      if (inGear.indexOf(key) >= 0) return null;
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
        if (!isNew && out.stage !== p.stage && !wall.confirmMove(p, out.stage)) return;
        change('saveProject', out, savedText(isNew ? 'Added' : 'Saved'), isNew ? function (made) { location.hash = '#p/' + made.id; } : null);
      }
    },
      el('h2', { text: 'Details' }),
      el('div', { class: 'fields' },
        field('client', 'Client'), field('title', onClient ? 'Label' : 'Project name'),
        field('kind', 'Type', 'select', [['project', 'Signed work'], ['prospect', 'Prospect']]),
        field('company', 'Whose client', 'select', [['', 'Not set'], ['VD', 'Video Dept.'], ['C119', 'Company 119']]),
        field('stage', 'Stage', 'select', [['', 'Not set']].concat(ALL_STAGES.map(function (s) { return [s, s]; }))),
        field('section', 'Group', 'select', [['', 'Not set'], ['1X', '1X'], ['REC', 'REC']]),
        (inputs.lead = wall.leadPicker(p.lead)).node,
        field('statusNote', 'Where it stands', 'area', null, true),
        field('contactName', 'Contact name'), field('emails', 'Contact email'),
        field('lastContact', 'Last contact', 'date'), field('signedOn', 'Signed or first payment', 'date'),
        field('kickoffOn', 'Kickoff', 'date'), field('shootOn', 'Shoot', 'date'),
        field('deliveredOn', 'Delivered', 'date'), field('deadline', 'Deadline', 'date'),
        field('proposalOn', 'Proposal sent', 'date'), field('cost', 'Cost'),
        field('shootTime', 'Shoot time'), field('shootPlace', 'Shoot address'),
        field('website', 'Client website', 'text', null, true),
        field('link', 'Link', 'text', null, true),
        field('fromOverride', 'Send email from', 'select',
          [['', 'Follow whose client it is'], ['jon@videodept.com', 'jon@videodept.com'], ['jon@company119.com', 'jon@company119.com']], true),
        field('comments', 'Internal comments', 'area', null, true)),
      el('div', { class: 'savebar' }, el('button', { class: 'primary', type: 'submit', text: isNew ? 'Add' : 'Save changes' })));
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
        var picker = el('select', { 'aria-label': 'ClickUp list' },
          el('option', { value: '', text: 'Pick the ClickUp list' }),
          found.targets.map(function (t) { return el('option', { value: t.key, text: t.name }); }));
        if (found.targets[0] && found.targets[0].match) picker.value = found.targets[0].key;
        box.replaceChildren(picker, el('div', { class: 'actions' },
          button('Link it', function () { if (picker.value) link(picker.value, ''); }, 'primary')));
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
        p.clickupTaskId = view.taskId;
        linked();
        var parts = [typeof warning === 'string' ? say_(warning, 'problem') : null, picker], actions = [button('Unlink', function () { link('', ''); }, 'quiet')];
        if (task && !view.appStatus) {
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

  // The shoot booking on the videodept.com calendar already knows who, when and where.
  function bookingBox(p) {
    var box = el('div', { class: 'booking' });
    function line(text, kind) { return el('p', { class: kind || 'note', text: text }); }

    function use(booking, guest, everyone) {
      if (typed && !window.confirm('Fill from the booking and lose what you have not saved?')) return;
      var others = everyone ? booking.guests.filter(function (g) { return g !== guest; }) : [];
      var out = {
        id: p.id, contactName: guest.name, shootOn: booking.date, shootTime: booking.time,
        emails: [guest].concat(others).map(function (g) { return g.email; }).join(', ')
      };
      if (booking.place) out.shootPlace = booking.place;
      change('saveProject', out, 'Filled from your calendar');
    }

    function one(booking) {
      var all = el('input', { type: 'checkbox' });
      var when = [shortDate(booking.date), booking.time ? booking.time + ' to ' + booking.endTime : '', booking.place];
      return el('div', { class: 'found-booking' },
        el('strong', { text: booking.title }),
        el('span', { text: when.filter(Boolean).join(', ') }),
        el('div', { class: 'actions' }, booking.guests.map(function (guest) {
          return el('button', { type: 'button', title: guest.email, text: guest.name,
            onclick: function () { use(booking, guest, all.checked); } });
        })),
        booking.guests.length > 1 ? el('label', { class: 'tick' }, all, 'Copy the others on the booking') : null);
    }

    function look() {
      box.replaceChildren(line('Checking your calendar'));
      api('bookings', { projectId: p.id }).then(function (found) {
        if (!found.length) return box.replaceChildren(line('No booking for this client on your videodept.com calendar.'));
        box.replaceChildren.apply(box, [line('On your calendar. Tap who the email goes to.')].concat(found.map(one)));
      }).catch(function (error) {
        box.replaceChildren(line(error.message, 'problem'), el('button', { type: 'button', text: 'Try again', onclick: look }));
      });
    }

    // Looked up on its own only when something the email needs is missing.
    if (!p.emails || (p.shootOn && !p.shootTime)) look();
    else box.replaceChildren(el('button', { type: 'button', class: 'quiet', text: 'Fill from calendar', onclick: look }));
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
      meetingsPanel(p),
      transcriptsPanel(p),
      el('section', { class: 'panel' }, el('h2', { text: 'Email the client' }), bookingBox(p), picker, preview),
      // Company 119 only. Its deliverables connect on their own, so this shows where a job was already linked.
      p.company === 'C119' && p.clickupListId ? el('section', { class: 'panel' }, el('h2', { text: 'ClickUp' }), clickupPanel(p, drawOpen), note) : null,
      history.length ? el('section', { class: 'panel' }, el('h2', { text: 'History' }),
        el('ul', { class: 'history' }, history.map(function (h) {
          return el('li', {}, el('time', { text: h.date }), el('span', { text: h.what }));
        }))) : null);
  }

  // Meetings clients booked on the booking page.
  function meetingsPanel(p) {
    var list = data.bookings.filter(function (b) { return b.projectId === p.id; })
      .sort(function (a, b) { return a.start < b.start ? 1 : -1; });
    if (!list.length) return null;
    return el('section', { class: 'panel' }, el('h2', { text: 'Booked meetings' }), list.map(function (b) {
      return el('div', { class: 'meeting' },
        el('strong', { text: (b.type === 'kickoff' ? 'Kickoff' : b.type === 'shoot' ? 'Shoot' : 'Intro call') + ', ' + shortDate(b.date) + ' at ' + b.time }),
        el('span', { text: b.name + ', ' + b.company + ', ' + b.email }),
        b.note ? el('span', { class: 'said', text: b.note }) : null,
        /^https:\/\/meet\.google\.com\//.test(b.meet)
          ? el('a', { href: b.meet, target: '_blank', rel: 'noopener noreferrer', text: 'Join Google Meet' }) : null);
    }));
  }

  var TRANSCRIPT_SOURCES = { google: 'Google Meet transcript', fireflies: 'Fireflies transcript', link: 'Linked transcript', pasted: 'Pasted transcript' };
  var redrawTranscripts = null; // redraws only this panel, so the form beside it keeps what was typed

  function transcriptsPanel(p) {
    var list = el('div', {});
    var box = el('textarea', { rows: '6', 'aria-label': 'Transcript text or link', placeholder: 'Paste the transcript, or a link to it' });
    var add = el('button', { type: 'button', text: 'Add transcript', onclick: function () {
      send('addTranscript', { projectId: p.id, text: box.value }, 'Transcript added', function () { box.value = ''; byHand.open = false; });
    } });
    var byHand = el('details', { class: 'by-hand' }, el('summary', { text: 'Add one by hand' }), box, el('div', { class: 'actions' }, add));

    // Meetings on the calendar that can be connected here. Ones with a guest whose address is saved on this client come first.
    var suggested = el('div', { class: 'meet-suggest' });
    var meetBox = el('div', { class: 'actions' }, el('button', { type: 'button', text: 'Connect a meeting', onclick: function () { kit.meetings.open(p); } }));
    function meetRow(m, match) {
      var go = el('button', { type: 'button', class: match ? 'primary' : '', text: m.ready || m.transcript ? 'Connect + pull transcript' : 'Connect', onclick: function () {
        go.disabled = true;
        send('connectMeeting', { eventId: m.eventId, projectId: p.id }, 'Meeting connected');
      } });
      return el('div', { class: 'meeting' },
        el('strong', { text: m.title + ', ' + shortDate(m.date) + ' at ' + m.time }),
        el('span', { text: m.guests.map(function (g) { return g.name; }).concat(m.platform).join(', ') }),
        el('span', { class: 'said', text: 'A guest has an address saved on this client' }),
        m.ready ? el('span', { class: 'said', text: 'Transcript ready' }) : null, go);
    }
    function meetings(then) {
      return api('listMeetings', {}).then(function (found) {
        var saved = String(p.emails || '').toLowerCase().split(/[\s,;<>]+/).filter(Boolean);
        var all = found.past.concat(found.upcoming).filter(function (m) { return !m.projectId; });
        then(all.filter(function (m) { return m.guests.some(function (g) { return saved.indexOf(String(g.email).toLowerCase()) >= 0; }) || (m.suggest && m.suggest.projectId === p.id && m.suggest.exact); }));
      });
    }
    function drawMeetings(first) {
      suggested.replaceChildren.apply(suggested, first.length ? [el('h3', { text: 'Meetings to connect' })].concat(first.map(function (m) { return meetRow(m, true); })) : []);
    }
    setTimeout(function () { meetings(drawMeetings).catch(function () {}); }, 0);
    function send(action, payload, done, then) {
      say('Saving');
      api(action, payload).then(refresh).then(function () {
        if (then) then();
        draw();
        say(done);
      }).catch(function (error) { say(error.message, true); });
    }
    function draw() {
      var rows = data.transcripts.filter(function (t) { return t.projectId === p.id; })
        .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      var missing = data.bookings.filter(function (b) { return b.projectId === p.id && lacking(b); });
      list.replaceChildren.apply(list, rows.map(function (t) {
        return el('div', { class: 'transcript' },
          el('a', { href: /^https:\/\//.test(t.url) ? t.url : '#', target: '_blank', rel: 'noopener noreferrer',
            text: (TRANSCRIPT_SOURCES[t.source] || 'Transcript') + ', ' + shortDate(t.date) }),
          el('button', { type: 'button', class: 'quiet', text: 'Remove', onclick: function () {
            if (window.confirm('Take this transcript off? The document itself is not deleted.')) send('removeTranscript', { id: t.id }, 'Removed');
          } }));
      }).concat(missing.map(function (b) {
        return el('p', { class: 'note', text: 'No transcript yet for the ' + (b.type === 'kickoff' ? 'kickoff' : 'intro call') + ' on ' + shortDate(b.date) + '.' });
      }), rows.length || missing.length ? [] : [el('p', { class: 'note', text: 'None yet.' })]));
    }
    redrawTranscripts = draw;
    draw();
    return el('section', { class: 'panel' }, el('h2', { text: 'Transcripts' }), list, suggested, meetBox, byHand);
  }

  function newProspect() {
    var p = { kind: 'prospect', stage: '', company: '', section: '' };
    page('New prospect', '', el('div', { class: 'narrow' }, form(p, true)), null, backTo());
  }

  // Everything about one job, for the bottom of the client's page.
  // moved: call it when a deliverable changed the job, so the form does not save the old stage back.
  function jobBlock(p, single) {
    var details = form(p, false, true, single);

    // With deliverables, the four project steps. Without, the full bar: a click only fills in the form,
    // so unsaved typing is not lost.
    function drawTrack() {
      var stage = details.inputs.stage.value;
      var now = find(p.id) || p;
      var marked = { id: p.id, stage: stage, shootOn: details.inputs.shootOn.value,
        revising: stage === now.stage && now.revising, internalRounds: now.internalRounds, externalRounds: now.externalRounds };
      var many = data.deliverables.some(function (d) { return d.projectId === p.id; });
      var set = function (value) { details.inputs.stage.value = value; typed = true; drawTrack(); say('Press Save changes to keep the new stage'); };
      // Only for the saved phase: a phase picked but not saved has no review to mark yet.
      var reviewing = !many && stage === now.stage;
      var menu = reviewing ? wall.reviewMenu(Object.assign({ review: now.review }, marked), stage, { mark: mark, waiting: now.waiting === true, wait: function (on) {
        api('saveProject', { id: p.id, waiting: on }).then(refresh).then(function () { say(on ? 'Waiting on client' : 'No longer waiting'); if (!typed) return render(); drawTrack(); }).catch(function (error) { say(error.message, true); });
      }, rounds: { projectId: p.id, set: function (count) {
        api('setRounds', { projectId: p.id, phase: stage, count: count }).then(refresh).then(function () { say('Rounds saved'); if (!typed) return render(); drawTrack(); }).catch(function (error) { say(error.message, true); });
      } }, mail: function () {
        sheets.sendToClient(p, null, function () { menuOpen = false; if (!typed) return render(); drawTrack(); });
      } }) : null;
      if (menu) menu.hidden = !menuOpen;
      var toggle = function () { menuOpen = !menuOpen; drawTrack(); };
      progress.replaceChildren(many ? wall.projectSteps(marked) : wall.projectPhases(marked, false, set, toggle),
        el('div', { class: 'stage' },
          el('b', { text: wall.stageName(marked) }),
          reviewing ? wall.reviewChip(Object.assign({ review: now.review, waiting: now.waiting }, marked), stage, toggle) : null,
          el('button', { type: 'button', 'aria-pressed': String(stage === 'Hold'), text: 'Hold', onclick: function () { set('Hold'); } })),
        menu || '');
    }
    var progress = el('div', { class: 'panel progress' });
    var menuOpen = false;
    function mark(status) {
      menuOpen = false;
      api('setReview', { projectId: p.id, status: status }).then(refresh).then(function () {
        say('Status saved');
        // A full redraw would wipe unsaved typing, so then only the bar and the waiting box follow.
        if (!typed) return render();
        drawTrack();
      }).catch(function (error) { say(error.message, true); });
    }
    details.inputs.stage.addEventListener('change', drawTrack);
    drawTrack();
    var shootWas = p.shootOn || '';

    var link = /^https?:\/\//.test(p.link || '')
      ? el('p', {}, el('a', { class: 'button', href: p.link, target: '_blank', rel: 'noopener noreferrer', text: 'Open link' })) : null;
    var shelf = el('p', { class: 'shelf' }, el('button', { type: 'button', text: p.archivedOn ? 'Restore from archive' : 'Archive',
      onclick: function () { archive(p, !p.archivedOn); } }));
    return {
      nodes: [progress, link, el('div', { class: 'project' }, details, sendPanels(p)), shelf],
      moved: function (now) {
        // The form must hold the new stage, or Save changes would put the old one back.
        details.inputs.stage.value = now.stage;
        details.inputs.deliveredOn.value = now.deliveredOn;
        // Only a date saved from a bar replaces what is in the box.
        if ((now.shootOn || '') !== shootWas) details.inputs.shootOn.value = shootWas = now.shootOn || '';
        drawTrack();
      }
    };
  }

  // ---------- Routing ----------

  var shownView = null, settle = 0;
  function render() { motion.run(renderNow); }
  function renderNow() {
    typed = false;
    var parts = location.hash.replace('#', '').split('/'), view = parts[0] || 'home';
    // Cards slide in on the first drawing and when the page changes, not on every refresh.
    if (view !== shownView) {
      shownView = view;
      document.body.classList.add('entering');
      clearTimeout(settle);
      settle = setTimeout(function () { document.body.classList.remove('entering'); }, 900);
    }
    // Projects and Prospects are now Clients; old links land there.
    if (view === 'board' || view === 'prospects') {
      history.replaceState(null, '', '#clients');
      seen = location.hash;
      view = 'clients';
      parts = [view];
    }
    // The Today page is gone; an old link to it lands on Priority.
    if (view === 'today') {
      history.replaceState(null, '', '#priority');
      seen = location.hash;
      view = 'priority';
    }
    var tab = view === 'c' || view === 'p' || view === 'k' ? 'clients' : view === 'clients' && parts[1] === '1x' ? 'clients1x' : view;
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
      if (a.dataset.view === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    // New project opens as a window over the wall. New prospect keeps the full page.
    var adding = view === 'new' && parts[1] !== 'prospect';
    if (adding) {
      history.replaceState(null, '', '#clients');
      seen = location.hash;
      view = 'clients';
    }
    if (view === 'home') home.show(app);
    else if (view === 'cost') costing.show();
    else if (view === 'workload') workload.show();
    else if (view === 'completed') completed.show();
    else if (view === 'recurring') recurring.show();
    else if (view === 'contracts') moneyPage.show();
    else if (view === 'types') types.show();
    else if (view === 'projects') clients.projects();
    // The job form saves every field, so it is never filled from an old list.
    else if ((view === 'c' || view === 'p') && stale) return holding();
    else if (view === 'c') clients.show(decodeURIComponent(parts[1] || ''), parts[2]);
    // A link to one job opens its client with that job picked.
    else if (view === 'p') clients.show('', parts[1]);
    else if (view === 'clients') { clients.scope(parts[1] === '1x' ? '1x' : ''); clients.show(''); }
    else if (view === 'k' && stale) return holding();
    else if (view === 'k') kickoffs.show(parts[1]);
    else if (view === 'new') newProspect();
    else priority();
    footer();
    if (adding) sheets.chooseNew();
  }

  function holding() {
    if (failed) return page('Not up to date', '', el('p', { text: 'This page needs the latest list. Check the connection, then reload.' }));
    loader.querySelector('p').textContent = 'Updating';
    app.replaceChildren(loader);
  }

  function footer() {
    if (mock) return;
    app.appendChild(el('footer', {}, el('button', {
      type: 'button', class: 'quiet', text: 'Sign out',
      onclick: function () {
        if (kickoffs.waiting() && !window.confirm('Sign out and lose kickoff notes that are not saved yet?')) return;
        var done = function () { forget(true); data = null; connect(); };
        if (localStorage.getItem('vd.session')) api('signOut', {}).then(done, done); else done();
      }
    })));
  }

  // ---------- Poster wall and project window ----------

  // Fresh data without redrawing, so nothing half-typed on the page is lost.
  function refresh() { return fetchAll(api); }

  var kit = {
    el: el, say: say, api: api, copy: copy, change: change, archive: archive, refresh: refresh, mock: mock, data: function () { return data; },
    nameOf: nameOf, dayCount: dayCount, shortDate: shortDate, contactAge: contactAge, emailLink: emailLink,
    check: check, foundBox: foundBox, logoWindow: logoWindow, stages: ALL_STAGES,
    shrinkLogo: shrink, shrinkPhoto: shrinkPhoto,
    redraw: function () { render(); },
    addDeliverable: function (p, after) { sheets.addDeliverable(p, after); },
    fromClickup: function (p, after) { sheets.fromClickup(p, after); },
    updateClickup: function (p, d, after, review) { sheets.updateClickup(p, d, after, review); },
    sendNewCut: function (p, d, after) { sheets.sendNewCut(p, d, after); },
    sendToClient: function (p, d, after) { sheets.sendToClient(p, d, after); },
    sendingOff: function (key) { sendOff.expect(key); },
    startScript: function (p, d, after) { sheets.startScript(p, d, after); },
    placeWaiting: function () { placeWaiting(); },
    connectClickup: function (p, d, after) { sheets.connectClickup(p, d, after); },
    editDeliverable: function (p, d, how, after) { sheets.editDeliverable(p, d, how, after); },
    commentPill: function (d) { return talk.pill(d); },
    waitingOn: function (d) { return talk.waiting(d); },
    commentsChanged: function (taskId) { talk.changed(taskId); },
    findPhoto: function (p, after, siteInput) { sheets.findPhoto(p, after, siteInput); },
    editClient: function (p, single) { sheets.editClient(p, single); },
    newFromClickup: function () { sheets.newFromClickup(); },
    jobBlock: function (p, single) { return jobBlock(p, single); },
    show: function (id) {
      filter.company = '';
      if (location.hash !== '#priority') location.hash = '#p/' + id;
      render();
      var card = document.getElementById('card-' + id) || document.querySelector('[data-project="' + id + '"]');
      if (card) card.scrollIntoView({ block: 'center' });
    }
  };
  var motion = window.VDMotion();
  kit.motion = motion;
  var wall = window.VDWall(kit);
  kit.kind = wall.kind;
  var talk = window.VDComments({ el: el, api: api, icon: wall.icon, mock: mock, waitingChanged: function () { placeWaiting(); },
    fixSpelling: function () { return sheets.fixSpelling.apply(null, arguments); } });
  var view = wall.viewChoice(sessionStorage);
  kit.icon = wall.icon;
  kit.billing = window.VDBilling(kit);
  kit.sortable = window.VDSort(saveOrder);
  kit.sortPriority = window.VDSort(savePriority);
  kit.leadPicker = wall.leadPicker;
  var sheets = window.VDForm(kit);
  kit.find = find;
  kit.page = page;
  kit.deliverables = function (p, onMoved) { return wall.deliverables(p, true, onMoved); };
  var kickoffs = window.VDKickoff(kit);
  var completed = window.VDCompleted(kit, wall);
  var types = window.VDTypes(kit, wall);
  kit.window = sheets.window;
  kit.closeWindow = sheets.close;
  var recurring = window.VDRecurring(kit);
  kit.panda = window.VDPandaDoc(kit);
  kit.meetings = window.VDMeetings(kit);
  var moneyPage = window.VDMoneyPage(kit);
  kit.showPriority = function () { filter.company = ''; view.set('priority'); };
  var home = window.VDHome(kit, wall, sheets);
  kit.shootLink = function (p) { home.shootWindow(p); };
  kit.kickoffLink = function (p) { home.kickoffWindow(p); };
  kit.introLink = function (p) { home.introWindow(p); };
  var clients = window.VDClients(kit, wall);
  kit.clientHash = clients.hashOf;
  var costing = window.VDCost(kit);
  var workload = window.VDWork(kit);
  kit.calendarColor = workload.control;
  window.addEventListener('online', function () { kickoffs.flushAll(); });

  // The icon at the top right brings in new data and any new version of the page.
  var typed = false; // something in a form that has not been saved
  app.addEventListener('input', function (event) { if (event.target.closest('form')) typed = true; });
  document.getElementById('refresh').addEventListener('click', function () {
    if (typed && !window.confirm('Refresh and lose what you have not saved?')) return;
    say('Refreshing');
    location.reload();
  });

  var seen = location.hash;
  window.addEventListener('hashchange', function () {
    if (location.hash === seen) return;
    var left = seen;
    if (left in LISTS) from = { hash: left || '#home', y: window.scrollY };
    seen = location.hash;
    sheets.close();
    if (!data) return;
    render();
    // Going back to the list lands where it was left.
    var returning = from && (seen || '#home') === from.hash && /^#[pkc]\//.test(left);
    window.scrollTo(0, returning ? from.y : 0);
  });
  // Coming back from Gmail or ClickUp: pick up anything that changed.
  document.addEventListener('visibilitychange', function () {
    if (data) kickoffs.flushAll(); // leaving or coming back, send anything still waiting
    if (!document.hidden && data && !/^#(c\/|p\/|k\/|new|cost)/.test(location.hash)) load().then(function () { kit.panda.sync(); });
  });

  // Earlier builds kept an app link and a PIN on the device.
  localStorage.removeItem('vd.url');
  localStorage.removeItem('vd.pin');
  if (mock || localStorage.getItem('vd.session')) { moneyPage.returned(); start(); setTimeout(function () { kit.panda.sync(true); }, 5000); }
  else connect();
})();
