// Demo mode (?mock=1, local preview only). Runs the real src/ files against a pretend
// spreadsheet in memory, with invented clients. Does nothing without ?mock=1.
(function () {
  if (!/[?&]mock=1/.test(location.search)) return;

  function sheet() {
    var rows = [];
    var s = {
      getLastRow: function () { return rows.length; },
      clearContents: function () { rows.length = 0; },
      appendRow: function (line) { rows.push(line.map(String)); },
      getDataRange: function () { return s.getRange(1, 1, Math.max(rows.length, 1), rows[0] ? rows[0].length : 1); },
      getRange: function (r, c, nr, nc) {
        nr = nr || 1;
        nc = nc || 1;
        var range = {
          getDisplayValues: function () {
            return Array.from({ length: nr }, function (_, i) {
              return Array.from({ length: nc }, function (_, j) { return String((rows[r - 1 + i] || [])[c - 1 + j] || ''); });
            });
          },
          setNumberFormat: function () { return range; },
          setValues: function (values) {
            values.forEach(function (line, i) {
              var row = rows[r - 1 + i] = rows[r - 1 + i] || [];
              line.forEach(function (v, j) { row[c - 1 + j] = v; });
            });
            return range;
          }
        };
        return range;
      }
    };
    return s;
  }

  var tabs = {}, props = {}, cache = {}, session = '';
  var now = new Date();
  var day = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  // A pretend free/busy and event store for the booking page.
  var booked = {};
  window.Calendar = {
    Freebusy: { query: function (request) {
      var calendars = {};
      var at = function (n, hour) { return window.addDays(day, n) + 'T' + hour + ':00:00Z'; };
      request.items.forEach(function (item) {
        calendars[item.id] = { busy: [2, 3, 6, 9].map(function (n) { return { start: at(n, 15), end: at(n, 18) }; }) };
      });
      return { calendars: calendars };
    } },
    Events: {
      insert: function (event) {
        var id = 'demo' + Object.keys(booked).length;
        booked[id] = Object.assign({ status: 'confirmed' }, event);
        return { id: id, hangoutLink: 'https://meet.google.com/demo-meet-link' };
      },
      list: function () { return { items: pretendMeetings() }; },
      get: function (calendarId, id) { return booked[id] || pretendMeetings().filter(function (e) { return e.id === id; })[0]; },
      patch: function (change, calendarId, id) { Object.assign(booked[id] || {}, change); return { id: id }; },
      remove: function (calendarId, id) { delete booked[id]; }
    }
  };
  // Made-up video calls for the Meetings window. One past call has a transcript.
  function pretendMeetings() {
    var call = function (id, title, days, hour, who, address, extra) {
      var date = window.addDays(day, days);
      return Object.assign({ id: id, summary: title, status: 'confirmed', hangoutLink: 'https://meet.google.com/demo-meet-link',
        start: { dateTime: date + 'T' + hour + ':00:00-05:00' }, end: { dateTime: date + 'T' + (hour + 1) + ':00:00-05:00' },
        attendees: [{ email: 'jon@videodept.com', self: true }, { email: address, displayName: who }] }, extra);
    };
    return [
      call('m1', 'Edit review', -2, 10, 'Morgan Bell', 'dana@example.com', { attachments: [{ title: 'Edit review - Transcript', fileUrl: 'https://docs.google.com/', mimeType: 'application/vnd.google-apps.document' }] }),
      call('m2', 'Intro call', -4, 13, 'Chris Vale', 'chris@elsewhere.example'),
      call('m3', 'Spring campaign kickoff', 0, 14, 'Priya Shah', 'priya@example.com'),
      call('m4', '30 minute meeting', 4, 11, 'Lee Park', 'lee@unknown.example', { hangoutLink: '', location: 'https://us02web.zoom.us/j/84112223333' })
    ];
  }
  window.SpreadsheetApp = { flush: function () {}, getActiveSpreadsheet: function () {
    return { getSheetByName: function (n) { return tabs[n] || null; }, insertSheet: function (n) { return (tabs[n] = sheet()); } };
  } };
  window.PropertiesService = { getScriptProperties: function () {
    return { getProperty: function (k) { return props[k] || null; }, setProperty: function (k, v) { props[k] = v; } };
  } };
  window.CacheService = { getScriptCache: function () {
    return { get: function (k) { return cache[k] || null; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; } };
  } };
  // A pretend inbox with one new results email, for the Recurring page.
  window.GmailApp = { search: function () {
    var message = { isDraft: function () { return false; }, getId: function () { return 'demo3'; }, getFrom: function () { return 'Meta <noreply@facebookmail.com>'; },
      getSubject: function () { return 'Your Pfabes campaign results'; }, getDate: function () { return { toISOString: function () { return day + 'T14:00:00.000Z'; } }; },
      getPlainBody: function () { return 'Campaign results\nAmount spent: $1,350.40\nImpressions: 190,200\nReach: 63,000\nLink clicks: 2,260\n'; } };
    return [{ getId: function () { return 'demoT'; }, getMessages: function () { return [message]; } }];
  } };
  window.Utilities = {
    DigestAlgorithm: { SHA_256: 1 },
    computeDigest: function (_, text) { return Array.from(text).map(function (c) { return c.charCodeAt(0) % 127; }); },
    newBlob: function (bytes, type, name) { return { bytes: bytes, type: type, name: name }; },
    getUuid: function () { return Math.random().toString(16).slice(2, 10) + Math.random().toString(16).slice(2, 10); },
    formatDate: function (date, zone, pattern) { return (pattern === 'h:mm a' && date && date.time) || ((date && date.iso) || day) + (pattern === 'yyyy-MM-dd HH:mm' ? ' 14:05' : ''); }
  };
  window.LockService = { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; } };
  window.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: function (text) {
    return { text: text, setMimeType: function () { return this; } };
  } };

  function call(action, payload) {
    var reply = JSON.parse(window.doPost({ postData: { contents: JSON.stringify({ action: action, payload: payload, session: session }) } }).text);
    return reply.ok ? Promise.resolve(reply.data) : Promise.reject(new Error(reply.error));
  }

  // A pretend booking, so the demo can show the calendar filling in a client.
  var pretendBooking = function () {
    var guest = function (email) { return { getEmail: function () { return email; }, getName: function () { return ''; } }; };
    var at = function (time) { return function () { return { iso: window.addDays(day, 2), time: time }; }; };
    return {
      getTitle: function () { return 'Maple Ridge Bakery Video Shoot'; }, getLocation: function () { return '12 Orchard Lane'; },
      isAllDayEvent: function () { return false; }, getStartTime: at('9:00 AM'), getEndTime: at('3:00 PM'),
      getGuestList: function () { return [guest('dana.fox@example.com'), guest('lee.ortiz@example.com')]; },
      getMyStatus: function () { return 'YES'; }
    };
  };
  // A second one with no guests, so "Check for updates" has something to find.
  var pretendCall = {
    getTitle: function () { return 'Summit HVAC and Jon Klein'; }, getLocation: function () { return ''; },
    isAllDayEvent: function () { return false; }, getStartTime: function () { return { iso: window.addDays(day, 9) }; },
    getEndTime: function () { return { iso: window.addDays(day, 9) }; },
    getGuestList: function () { return []; }, getMyStatus: function () { return 'YES'; }
  };
  window.CalendarApp = {
    getCalendarById: function () { return null; },
    getDefaultCalendar: function () { return { getEvents: function () { return [pretendBooking(), pretendCall]; },
      getEventsForDay: function () { return []; } }; }
  };
  // A pretend Drive, enough for Start script: the "document" is only a link.
  var made = 0;
  var blank = { getParent: function () { return { getNumChildren: function () { return 0; } }; }, findText: function () { return null; }, getTables: function () { return []; }, replaceText: function () {} };
  window.DriveApp = {
    Access: { DOMAIN_WITH_LINK: 1 }, Permission: { VIEW: 1 },
    getFoldersByName: function () { return { hasNext: function () { return true; }, next: function () { return {
      createFile: function (blob) { var id = 'demo-contract-' + (made += 1); return { setSharing: function () {}, getUrl: function () { return 'https://drive.google.com/file/d/' + id + '/view'; } }; } }; } }; },
    getFileById: function () { return { makeCopy: function () { var id = 'demo-script-' + (made += 1); return { getId: function () { return id; } }; } }; }
  };
  window.DocumentApp = { openById: function (id) {
    return { getBody: function () { return blank; }, saveAndClose: function () {}, getUrl: function () { return 'https://docs.google.com/document/d/' + id + '/edit'; } };
  } };
  window.Drive = { Permissions: { create: function () {} } };

  function seed() {
    window.setup();
    // A pretend Google answer, so the demo signs itself in.
    window.UrlFetchApp = { fetch: function () {
      var info = { aud: window.GOOGLE_CLIENT_ID, iss: 'accounts.google.com', email: 'jon@videodept.com',
        email_verified: 'true', exp: Date.now() / 1000 + 3600 };
      return { getResponseCode: function () { return 200; }, getContentText: function () { return JSON.stringify(info); } };
    } };
    session = window.signIn_({ idToken: 'demo' }).session;
    // A pretend ClickUp, held in memory. Nothing leaves the preview.
    props.CLICKUP_TOKEN = 'demo';
    var demoTasks = { t1: ['Video Creation', 'ready'], t2: ['File Organization', 'ready'], t3: ['Video Shoot', 'woc'],
      t4: ['Four recap social videos, up to 30 seconds', 'ready'], t5: ['Overview video, up to 2 minutes', 'ready'], t6: ['Editing of 3 Vertical Social Media Videos', 'ready'] };
    var asTask = function (id) { return { id: id, name: demoTasks[id][0], status: { status: demoTasks[id][1] }, list: { name: 'Recruiting Video' },
      folder: { name: 'Northfield Machine' }, parent: id === 't5' ? 't1' : null, due_date: String(Date.now() + 9 * 864e5),
      // One task is with someone else, to show the waiting label.
      assignees: [id === 't6' ? { id: 7, username: 'Emily Bowman' } : { id: 1, username: 'Jon Klein' }] }; };
    // A pretend client website, built from the stock pictures.
    var shots = ['2025/08/VideoDept-BTS-1.jpg', '2025/08/VideoDept-BTS-2.jpg', '2025/08/VideoDept-BTS-3.jpg', '2022/10/VidDept-2.jpg'];
    var pretendSite = shots.map(function (s) { return '<img src="https://videodept.com/wp-content/uploads/' + s + '">'; }).join('');
    window.Utilities.base64Encode = function (bytes) { return btoa(String.fromCharCode.apply(null, bytes)); };
    // A pretend spelling service that knows a few common slips.
    window.mockSpell = function (url, options) {
      var typed = options.body.get('text'), matches = [];
      [['teh', 'the'], ['redy', 'ready']].forEach(function (slip) {
        var at = typed.indexOf(slip[0]);
        if (at >= 0) matches.push({ offset: at, length: slip[0].length, replacements: [{ value: slip[1] }], rule: { issueType: 'misspelling' } });
      });
      return Promise.resolve({ ok: true, json: function () { return Promise.resolve({ matches: matches }); } });
    };
    window.UrlFetchApp = { fetch: function (url, options) {
      if (url.indexOf('api.pandadoc.com') >= 0 && /\/download$/.test(url)) {
        return { getResponseCode: function () { return 200; }, getContent: function () { return [37, 80, 68, 70, 45, 49, 46, 52, 10, 37, 37, 69, 79, 70]; }, getContentText: function () { return ''; } };
      }
      if (url.indexOf('api.pandadoc.com') >= 0) {
        var stamp = function (n) { return window.addDays(day, -n) + 'T15:00:00Z'; };
        var body = /\/details$/.test(url) ? { grand_total: { amount: '5400.00', currency: 'USD' }, recipients: [{ first_name: 'Dana', last_name: 'Reyes', email: 'dana@lakeview.example' }],
          tokens: [{ name: 'Payment.Terms', value: '50% at signing, 50% at delivery' }],
          pricing: { tables: [{ items: [{ name: 'Welcome video, 60 sec, horizontal', qty: '1', price: '3000' }, { name: 'Vertical cutdowns, 15 sec', qty: '3', price: '500' }, { name: 'Square social cut, 30 sec', qty: '2', price: '450' }, { name: 'Travel', qty: '0' }] }] } }
          : { results: [
            { id: 'demoLakeview1', name: 'Lakeview Dental Welcome Video Agreement', status: 'document.completed', date_sent: stamp(9), date_completed: stamp(1), date_modified: stamp(1) },
            { id: 'demoOrchard22', name: 'Orchard Homes Tour proposal', status: 'document.viewed', date_sent: stamp(8), date_completed: null, date_modified: stamp(2) },
            { id: 'demoGranite33', name: 'Granite Gym Ads proposal', status: 'document.sent', date_sent: stamp(9), date_completed: null, date_modified: stamp(9) },
            { id: 'demoStray44', name: 'Riverbend Studio proposal', status: 'document.sent', date_sent: stamp(3), date_completed: null, date_modified: stamp(3) }] };
        return { getResponseCode: function () { return 200; }, getContentText: function () { return JSON.stringify(body); } };
      }
      if (url.indexOf('api.clickup.com') < 0) {
        var picture = document.createElement('canvas');
        picture.width = 600; picture.height = 400;
        picture.getContext('2d').fillStyle = '#0C4C87';
        picture.getContext('2d').fillRect(0, 0, 600, 400);
        var bytes = Array.from(atob(picture.toDataURL('image/jpeg', 0.6).split(',')[1]), function (c) { return c.charCodeAt(0); });
        return { getResponseCode: function () { return 200; }, getContentText: function () { return pretendSite; },
          getContent: function () { return bytes; }, getHeaders: function () { return { 'Content-Type': 'image/jpeg' }; } };
      }
      var path = url.split('/api/v2')[1], body = {};
      if (/\/folder\?/.test(path)) body = { folders: [] };
      else if (/\/list\?/.test(path)) body = { lists: /90060220838/.test(path) ? [{ id: '1', name: 'Northfield Machine - Recruiting' }, { id: '2', name: 'Summit HVAC - Training' }] : [] };
      else if (path === '/user') body = { user: { id: 1 } };
      else if (path === '/team') body = { teams: [{ id: '2216065', members: [
        ['1', 'Jon Klein', 'jon@company119.com'], ['7', 'Emily Bowman', 'ebowman@company119.com'], ['8', 'Alex Rivera', 'alex@example.com'],
        ['9', 'Sam Moore', 'sam@example.com'], ['10', 'Jordan Lee', 'jordan@example.com']
      ].map(function (m) { return { user: { id: Number(m[0]), username: m[1], email: m[2], role: 3 } }; }) }] };
      else if (/assignees/.test(path)) {
        var work = function (id, name, list, listName, space) {
          return { id: id, name: name, status: { status: 'ready' }, space: { id: space }, list: { id: list, name: listName }, folder: { hidden: true } };
        };
        body = { last_page: true, tasks: [
          work('n1', 'Four recap social videos, up to 30 seconds', '1', 'Northfield Machine - Recruiting', '90060220838'),
          work('n2', 'Welcome video, up to 2 minutes', '3', 'Harbor Dental - Welcome Video', '90080069654'),
          work('n3', 'Adoption day overview video, up to 90 seconds', '4', 'Meadow Animal Shelter - Adoption Day - 2026-12', '90080069654'),
          work('n4', 'Editing of 3 Vertical Social Media Videos', '4', 'Meadow Animal Shelter - Adoption Day - 2026-12', '90080069654')
        ] };
      }
      else if (/\/team\//.test(path)) body = { tasks: Object.keys(demoTasks).map(asTask), last_page: true };
      else if (/\/comment/.test(path) && options.method === 'get') {
        var note = function (n, hours, userId, name, color, text) {
          return { id: 'c' + n, date: String(Date.now() - hours * 36e5), comment_text: text, user: { id: userId, username: name, color: color } };
        };
        body = { comments: /\/task\/t6\//.test(path) ? [
          note(3, 2, 7, 'Alex Rivera', '#534AB7', 'Client loved the first cut. They want the logo to hold a beat longer at the end.'),
          note(2, 26, 1, 'Jon Klein', '#0F6E56', 'This deliverable is now in the editing phase. We are selecting, refining and polishing the content.'),
          note(1, 120, 8, 'Sam Moore', '#993C1D', 'Shot list and interview questions are in the project folder.')
        ] : [] };
      }
      else {
        var id = path.split('/')[2];
        if (options.method === 'put') {
          var sent = JSON.parse(options.payload);
          if (sent.status) demoTasks[id][1] = sent.status;
          if (sent.name) demoTasks[id][0] = sent.name;
        }
        body = asTask(id);
      }
      return { getResponseCode: function () { return 200; }, getContentText: function () { return JSON.stringify(body); } };
    } };
    var ago = function (n) { return window.addDays(day, -n); };
    var ahead = function (n) { return window.addDays(day, n); };
    var add = function (p) {
      if (p.kind !== 'prospect') p.section = p.client === 'Bluebird Schools' ? 'REC' : '1X';
      return call('saveProject', p);
    };
    add({ client: 'Maple Ridge Bakery', title: 'Brand Story', company: 'VD', stage: 'Shoot Booked', shootOn: ahead(2), contactName: 'Dana Fox', emails: 'dana@example.com', statusNote: 'Script approved. Shoot is on the calendar.', lastContact: ago(1), lead: 'JEK' });
    add({ client: 'Northfield Machine', title: 'Recruiting Video', company: 'C119', stage: 'Edit', shootOn: ago(16), contactName: 'Ray Ortiz', emails: 'ray@example.com', statusNote: 'First cut is on the timeline.', lastContact: ago(5), lead: 'EB' });
    add({ client: 'Cedar Valley Fair', title: 'Cedar Valley Fair Spots (3)', company: 'VD', stage: 'External Review', waiting: true, waitingSince: ago(9), lastContact: ago(9), contactName: 'Lee Park', emails: 'lee@example.com', statusNote: 'Sent version two of spot one.' });
    add({ client: 'Harbor Dental', title: 'Harbor Dental Welcome Video', company: 'VD', stage: 'Kickoff', signedOn: ago(1), contactName: 'Priya Shah', emails: 'priya@example.com', statusNote: 'First payment received.' });
    add({ client: 'Summit HVAC', title: 'Training Series', company: 'C119', stage: 'Script Writing', kickoffOn: ago(3), contactName: 'Chris Bell', emails: 'chris@example.com', statusNote: 'Outline drafted.', lastContact: ago(3), deadline: ahead(30) });
    add({ client: 'Willow Arts Center', title: 'Willow Gala Recap', stage: 'Scheduling Shoot', statusNote: 'Waiting on a date.', lastContact: ago(12) });
    add({ client: 'Ironwood Supply', title: 'Ironwood Product Demos', company: 'VD', stage: 'Delivered', deliveredOn: ago(31), contactName: 'Sam Lee', emails: 'sam@example.com' });
    add({ client: 'Bluebird Schools', title: 'Giving Day Donation Videos', company: 'VD', stage: 'File Org', shootOn: ago(4), statusNote: 'Footage backed up.', lastContact: ago(4) });
    add({ client: 'Orchard Homes', title: 'Orchard Homes Tour', kind: 'prospect', company: 'VD', proposalOn: ago(8), lastContact: ago(8), contactName: 'Mia Chen', emails: 'mia@example.com', statusNote: 'Proposal sent.' });
    add({ client: 'Granite Gym', title: 'Granite Gym Ads', kind: 'prospect', stage: 'Hold', lastContact: ago(40), statusNote: 'Revisit in spring.' });
    add({ client: 'Lakeview Dental', title: 'Lakeview Dental Welcome Video', kind: 'prospect', company: 'VD', proposalOn: ago(9), contactName: 'Priya Shah', emails: 'priya@example.com' });
    window.PropertiesService.getScriptProperties().setProperty('PANDADOC_KEY', 'demo');
    var mark = document.createElement('canvas');
    mark.width = 120; mark.height = 120;
    var pen = mark.getContext('2d');
    pen.fillStyle = '#52793F'; pen.beginPath(); pen.moveTo(60, 14); pen.lineTo(108, 102); pen.lineTo(12, 102); pen.fill();
    call('saveLogo', { client: 'Northfield Machine', image: mark.toDataURL('image/png') });
    var idOf = function (client) { return window.readTab_('Projects').filter(function (p) { return p.client === client; })[0].id; };
    var item = function (kind, name, quantity, length, shape) { return { kind: kind, name: name, quantity: quantity, length: length, shape: shape }; };
    call('addDeliverables', { projectId: idOf('Maple Ridge Bakery'), items: [item('wide', 'Overview video', 1, '3 min', '16:9'), item('tall', 'Vertical cut', 1, '60 sec', '9:16'), item('photo', 'Edited photos', 25, '', '')] });
    call('addDeliverables', { projectId: idOf('Bluebird Schools'), items: [item('wide', 'Donation video', 1, '3 min', '16:9'), item('tall', 'Vertical donation cut', 1, '60 sec', '9:16'), item('square', 'Square teaser', 1, '15 sec', '1:1')] });
    var rows = function (client) { return window.deliverableRows_().filter(function (d) { return d.projectId === idOf(client); }); };
    call('addDeliverables', { projectId: idOf('Northfield Machine'), items: [item('wide', 'Recruiting video', 1, '2 min', '16:9'), Object.assign(item('tall', 'Social cuts', 3, '30 sec', '9:16'), { taskId: 't6' }), item('photo', 'Edited photos', 20, '', '')] });
    call('linkClickup', { projectId: idOf('Northfield Machine'), target: 'list:1' });
    var north = rows('Northfield Machine');
    call('setDeliverable', { id: north[0].id, stage: 'External Review' });
    call('setDeliverable', { id: north[1].id, ad: true });
    call('setDeliverable', { id: north[2].id, stage: 'Delivered' });
    call('setRevisions', { deliverableId: north[0].id, on: true });
    var square = rows('Bluebird Schools')[2];
    call('setDeliverable', { id: square.id, own: true });
    call('setDeliverable', { id: square.id, stage: 'Shoot Booked', shootOn: ahead(5) });
    var still = document.createElement('canvas');
    still.width = 480; still.height = 320;
    var brush = still.getContext('2d'), sky = brush.createLinearGradient(0, 0, 480, 320);
    sky.addColorStop(0, '#0C4C87'); sky.addColorStop(1, '#FDBF4F');
    brush.fillStyle = sky; brush.fillRect(0, 0, 480, 320);
    call('savePhoto', { projectId: idOf('Maple Ridge Bakery'), image: still.toDataURL('image/jpeg', 0.7) });
    // Made-up email and meetings, as the inbox check would have left them.
    var said = function (days, kind, who, box) { return { at: ago(days) + 'T15:00:00.000Z', kind: kind, who: who, box: box || '' }; };
    var contacts = [
      ['maple ridge bakery', [said(1, 'in', 'Dana Fox', 'jon@videodept.com'), said(6, 'met', 'Script review'), said(8, 'out', 'You', 'jon@company119.com')]],
      ['northfield machine', [said(9, 'out', 'You', 'jon@videodept.com'), said(14, 'in', 'Ray Ortiz', 'jon@videodept.com')]],
      ['summit hvac', [said(1, 'out', 'You', 'jon@company119.com')]],
      ['cedar valley fair', [said(9, 'out', 'You', 'jon@videodept.com'), said(12, 'met', 'Cut review')]]
    ];
    window.writeTab_('Contact', contacts.map(function (c) { return window.contactRecord_(c[0], c[1]); }));
    window.PropertiesService.getScriptProperties().setProperty('CONTACT_CHECKED', new Date().toISOString());
    var willow = window.readTab_('Projects').filter(function (p) { return p.client === 'Willow Arts Center'; })[0];
    booked.past = { status: 'confirmed', attachments: [{ title: 'Kickoff - Transcript', fileUrl: 'https://docs.google.com/', mimeType: 'application/vnd.google-apps.document' }] };
    window.writeTab_('Bookings', [{ id: 'Bdemo', projectId: idOf('Harbor Dental'), type: 'kickoff', start: ago(1) + 'T15:00:00.000Z', end: ago(1) + 'T15:45:00.000Z',
      date: ago(1), time: '10:00 AM', name: 'Priya Shah', email: 'priya@example.com', company: 'Harbor Dental', eventId: 'past', meet: 'https://meet.google.com/demo-meet-link', madeOn: ago(6) }]);
    call('addShootCards');
    // A shoot link for the booking page demo: book.html?shoot=demo&mock=1
    window.writeTab_('ShootLinks', [{ token: 'demo', projectId: idOf('Harbor Dental'), hours: 4, madeOn: day, bookedOn: '' }]);
    // Pfabes broadcasts every month. Invented numbers, and a pretend confirmation email waiting in the inbox.
    var thisMonth = day.slice(0, 7), lastMonth = window.addDays(thisMonth + '-01', -1).slice(0, 7), monthBefore = window.addDays(lastMonth + '-01', -1).slice(0, 7);
    call('saveRecurring', { client: 'Pfabes', what: 'Broadcasting', platforms: ['Meta'],
      plan: [{ type: 'motion', shape: '9:16', length: '10 sec', count: 1 }, { type: 'still', shape: '1:1', count: 1 }] });
    var recId = window.readTab_('Recurring')[0].id;
    var plans = [{ type: 'motion', shape: '9:16', length: '10' }, { type: 'still', shape: '1:1' }];
    call('makeRecurringWork', { id: recId, month: monthBefore, items: plans });
    call('makeRecurringWork', { id: recId, month: lastMonth, items: plans });
    window.readTab_('RecurringWork').forEach(function (w, i) { call('setDeliverable', { id: w.deliverableId, stage: i === 2 ? 'Edit' : 'Delivered' }); });
    call('saveCampaigns', { recurringId: recId, rows: [
      { month: monthBefore, platform: 'Meta', spend: 1000, impressions: 120500, reach: 42100, clicks: 1310, emailId: 'demo1', emailLink: 'https://mail.google.com/mail/u/0/#all/demo1', emailOn: window.addDays(thisMonth + '-01', -32) },
      { month: lastMonth, platform: 'Meta', spend: 1200, impressions: 161800, reach: 55400, clicks: 1870, emailId: 'demo2', emailLink: 'https://mail.google.com/mail/u/0/#all/demo2', emailOn: window.addDays(thisMonth + '-01', -2) }] });
    window.writeTab_('Review', [{ row: 8, projectId: willow.id, client: willow.client, reason: 'No company (Video Dept. or Company 119)' }]);
  }

  var ready = ['Dates', 'Model', 'Import', 'Rules', 'Drafts', 'Updates', 'Auth', 'Api', 'ClickUp', 'Assets', 'Billing', 'Website', 'Kickoff', 'Calendar', 'Scheduler', 'Transcripts', 'Meetings', 'Shoots', 'Scripts', 'Costing', 'ShootBooking', 'DaysOff', 'ShootItems', 'Workload', 'ClickUpUpdate', 'ClickUpComments', 'MailScan', 'Contact', 'Tidy', 'Recurring', 'PandaDoc'].reduce(function (chain, name) {
    return chain.then(function () {
      return fetch('../src/' + name + '.gs').then(function (r) {
        if (!r.ok) throw new Error('Demo mode only works in the local preview.');
        return r.text();
      }).then(function (code) {
        var tag = document.createElement('script');
        tag.textContent = code;
        document.body.appendChild(tag);
      });
    });
  }, Promise.resolve()).then(seed);

  window.mockCall = function (action, payload) {
    // The demo has no Google Drive, so it only pretends to make the document.
    if (action === 'makeKickoffDoc') return Promise.resolve({ url: 'https://docs.google.com/', shared: [], notShared: [] });
    return ready.then(function () {
      window.transcriptDoc_ = function () { return 'https://docs.google.com/'; };
      // Invented lines and prices: the real ones are only in Jon's sheet.
      var lines = [['Kickoff meeting', 1], ['- Prep time', 0], ['- Drive time', 0.5], ['Script', 2], ['Filming', 4], ['Editing', 6], ['File organization', 0.5]]
        .map(function (l, i) { return { row: i + 3, name: l[0], on: true, hours: l[1] }; });
      window.getCosting_ = function () { return { lines: lines, rate: 100, tax: 1.25, extras: 5 }; };
      window.makeCosting_ = function () { return { url: 'https://docs.google.com/' }; };
      return call(action, payload);
    });
  };
})();
