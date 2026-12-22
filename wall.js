// The poster wall: banner, one card per project, deliverables and project photos.
// app.js passes in its helpers. All text is put on screen with textContent, never as HTML.
// What a click on one step of a color bar would do, for the bubble over it.
window.VDBarTip = function (step) {
  if (step.open) return 'Close this box';
  if (step.opens === 'date') return 'Set the shoot date';
  if (step.opens === 'script') return 'Open the script box';
  if (step.here) return step.menu ? 'Change the status' : 'You are here';
  if (step.name === 'Delivered') return 'Mark delivered';
  return (step.all ? 'Move the whole project to ' : 'Move to ') + step.name + ' stage';
};

window.VDWall = function (kit) {
  var el = kit.el, say = kit.say, api = kit.api, data = kit.data;
  // Stage, the word under its icon, the icon. The first SHARED happen once for the whole project.
  var PHASES = [['Kickoff', 'Kickoff', 'kickoff'], ['Script Writing', 'Script', 'script'], ['Scheduling Shoot', 'Schedule', 'schedule'],
    ['Shoot Booked', 'Shoot', 'camera'], ['File Org', 'File Org', 'files'], ['Edit', 'Edit', 'edit'],
    ['Internal Review', 'Internal', 'team'], ['External Review', 'External', 'review'],
    ['Broadcast', 'Broadcast', 'broadcast'], ['Delivered', 'Delivered', 'delivered']];
  var SHARED = 5;
  var BAR_COLORS = ['gold', 'gold', 'gold', 'blue', 'green', 'green', 'green', 'green', 'red', 'red'];
  var STOCK = 'https://videodept.com/wp-content/uploads/2025/08/VideoDept-BTS-1.jpg';
  // Crew, studio and gear shots from the website, for projects with no photo of their own.
  var STOCK_STILLS = ['2022/10/VidDept-3-1024x758.jpg', '2023/04/VideoDept-StudioFilming-Apr23-1024x683.webp',
    '2022/11/VideoDept-VideoProduction-Nov22-1-1024x683.jpg', '2025/11/VideoDept-FilmingUnboxingVideo-Nov25-1024x768.jpg',
    '2022/11/VideoDept-HeroBG1-683x1024.jpg', '2023/04/VidDept-ClevelandVideoProductionSet-Apr23-1024x758.webp',
    '2022/10/VidDept-2-1024x758.jpg', '2023/04/VideoDept-BehindTheCamera-Apr23-768x1024.webp',
    '2022/11/VideoDept-CameraLense-Nov22-1024x576.webp', '2022/11/VideoDept-VideoProduction-Nov22-2-1024x683.webp'];
  var ICONS = {
    clickup: 'M4 16l3.500-2.700c1.200 1.600 2.700 2.400 4.500 2.400s3.300-.8 4.500-2.400L20 16c-2 2.700-4.700 4-8 4s-6-1.3-8-4M5 10.500L12 4.500l7 6',
    sync: 'M20 12a8 8 0 1 1-2.600-5.900M20 3v5h-5',
    comment: 'M4 5h16v11H11l-5 4v-4H4z',
    gear: 'M10.3 4.3c.4-1.7 2.9-1.7 3.4 0a1.7 1.7 0 0 0 2.5 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 0 0 1.1 2.5c1.7.4 1.7 2.9 0 3.4a1.7 1.7 0 0 0-1.1 2.5c.9 1.5-.8 3.3-2.4 2.4a1.7 1.7 0 0 0-2.5 1.1c-.4 1.7-2.9 1.7-3.4 0a1.7 1.7 0 0 0-2.5-1.1c-1.5.9-3.3-.8-2.4-2.4a1.7 1.7 0 0 0-1.1-2.5c-1.7-.4-1.7-2.9 0-3.4a1.7 1.7 0 0 0 1.1-2.5c-.9-1.5.8-3.3 2.4-2.4 1 .6 2.3.1 2.5-1.1zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    client: 'M4 21V5l8-2v18M12 8h8v13H4M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2',
    camera: 'M3 7h12v10H3zM15 11l6-4v10l-6-4',
    pause: 'M9 5v14M15 5v14',
    pencil: 'M4 20l4-1L19 8l-3-3L5 16l-1 4zM14 7l3 3',
    mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
    wait: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9',
    due: 'M5 21V4h12l-2 4 2 4H5',
    kickoff: 'M4 4h16v12H10l-6 5z',
    script: 'M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4',
    'script-none': 'M6 3h9l4 4v14H6zM12.5 10v7M9 13.5h7',
    'script-ready': 'M6 3h9l4 4v14H6zM9 14l2.500 2.500 4.500-5',
    schedule: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
    files: 'M3 5h6l2 3h10v12H3z',
    edit: 'M6 4a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M6 15a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M8 8l12 9M8 16l12-9',
    review: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
    team: 'M9 5a3 3 0 1 0 0 6a3 3 0 1 0 0-6M3 20c0-8 12-8 12 0M16 5.5a3 3 0 0 1 0 5.5M18 14.5c2 1 3 2.8 3 5.5',
    broadcast: 'M3 8h18v12H3zM8 3l4 5 4-5',
    delivered: 'M4 12l5 5L20 6',
    grip: 'M5 8h14M5 12h14M5 16h14',
    up: 'M3 11h4v9H3zM7 11l4-8c2 0 3 1.2 2.6 3.2L13 9h6.2c1.2 0 2 1.1 1.7 2.3l-1.8 7c-.2 1-1 1.7-2.1 1.7H7',
    rows: 'M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11',
    wide: 'M2 6h20v12H2zM10 9.5l5 2.5-5 2.5z',
    tall: 'M7 2h10v20H7zM10.5 9.5l4 2.5-4 2.5z',
    square: 'M4 4h16v16H4zM10 9l5 3-5 3z',
    photo: 'M3 7h4l2-3h6l2 3h4v13H3zM12 9a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
    project: 'M3 10h18v10H3zM3 10l17-5.500M7.500 8.800l2-3.400M12.500 7.300l2-3.400',
    deliverable: 'M3 5h18v14H3zM7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4',
    library: 'M3 8h14v12H3zM7 8V4h14v12h-4M8.5 11.5l4.5 2.5-4.5 2.5z',
    shoot: 'M3 7h12v10H3zM15 11l6-4v10l-6-4',
    cost: 'M12 3v18M16.5 7.5C15.5 6 14 5.5 12 5.5c-2.5 0-4.3 1.2-4.3 3.2 0 4.6 8.8 2.2 8.8 6.8 0 2-2 3.2-4.5 3.2-2.2 0-3.8-.7-4.8-2.2'
  };

  function icon(name) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'i');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', ICONS[name] || ICONS.wide);
    svg.appendChild(path);
    return svg;
  }

  // ---------- Photos: drawn after the cards, kept on this device until they change ----------

  var held = {}, asked = {};

  function stored(id) {
    if (kit.mock) return held[id];
    if (held[id]) return held[id];
    try { return (held[id] = JSON.parse(localStorage.getItem('vd.photo.' + id)) || undefined); } catch (e) { return undefined; }
  }

  function keep(id, photo) {
    held[id] = photo;
    // A full device store only means the photo is fetched again next time.
    if (!kit.mock) try { localStorage.setItem('vd.photo.' + id, JSON.stringify(photo)); } catch (e) { /* full */ }
  }

  function current(id) {
    var photo = stored(id);
    return photo && photo.version === data().photos[id] ? photo.image : '';
  }

  // Only data:image addresses from the script are ever used as a background.
  function paint(node, image) {
    if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/]+=*$/.test(image)) {
      node.style.setProperty('--photo', 'url("' + image + '")');
      node.classList.add('photo-in');
    }
  }

  // The same project always gets the same picture.
  function stockStill(id) {
    var sum = String(id).split('').reduce(function (total, letter) { return (total * 31 + letter.charCodeAt(0)) >>> 0; }, 0);
    return 'https://videodept.com/wp-content/uploads/' + STOCK_STILLS[sum % STOCK_STILLS.length];
  }

  // A job with no photo of its own borrows one from another job of the same client.
  function photoKey(id) {
    var photos = data().photos || {};
    if (photos[id]) return id;
    var jobs = (data().projects || []).concat(data().prospects || []);
    var job = jobs.filter(function (p) { return p.id === id; })[0];
    if (!job) return id;
    var name = String(job.client).trim().toLowerCase();
    var other = name && jobs.filter(function (p) { return photos[p.id] && String(p.client).trim().toLowerCase() === name; })[0];
    return other ? other.id : id;
  }

  function showPhoto(node, id) {
    id = photoKey(id);
    node.setAttribute('data-photo', id);
    if (!(data().photos || {})[id]) node.style.setProperty('--fallback', 'url("' + stockStill(id) + '")');
    paint(node, current(id));
  }

  function fetchPhotos() {
    var versions = data().photos || {};
    var need = Object.keys(versions).filter(function (id) { return !current(id) && asked[id] !== versions[id]; });
    if (!need.length) return;
    need.forEach(function (id) { asked[id] = versions[id]; });
    api('getPhotos', { ids: need }).then(function (found) {
      Object.keys(found).forEach(function (id) {
        keep(id, found[id]);
        Array.prototype.forEach.call(document.querySelectorAll('[data-photo="' + CSS.escape(id) + '"]'), function (node) { paint(node, found[id].image); });
      });
    }).catch(function () { need.forEach(function (id) { delete asked[id]; }); });
  }

  // The window behind the photo icon.
  function photoChoice(p, after, siteInput) {
    var box;
    function close() { box.remove(); }
    var picker = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: function () {
      var file = this.files[0];
      if (!file) return;
      close();
      kit.shrinkPhoto(file, function (image) {
        say('Saving photo');
        api('savePhoto', { projectId: p.id, image: image, wholeClient: true }).then(function () { return kit.refresh(); })
          .then(function () { say('Photo saved'); after(); })
          .catch(function (error) { say(error.message, true); });
      });
    } });
    box = el('dialog', { class: 'logo-window', 'aria-label': 'Photo for ' + p.client, onclose: close },
      el('h2', { text: 'Background photo' }),
      el('p', { class: 'note', text: 'Used on every card for ' + p.client + '.' }),
      el('button', { type: 'button', class: 'primary', text: 'Upload a photo', onclick: function () { picker.click(); } }),
      el('button', { type: 'button', text: 'Select from client website', onclick: function () { close(); kit.findPhoto(p, after, siteInput); } }),
      el('button', { type: 'button', class: 'quiet', text: 'Cancel', onclick: close }),
      picker);
    document.body.appendChild(box);
    box.showModal();
  }

  function photoButton(p, after, siteInput) {
    var label = (data().photos[p.id] ? 'Change' : 'Add') + ' photo for ' + kit.nameOf(p);
    return el('span', { class: 'swap' },
      el('button', { type: 'button', 'aria-label': label, title: label, onclick: function () { photoChoice(p, after, siteInput); } },
        icon('photo')));
  }

  // ---------- The rules of the board ----------

  var STAGE_ORDER = PHASES.map(function (x) { return x[0]; });
  function stageIndex(stage) { return STAGE_ORDER.indexOf(stage); }

  // The project as a whole shows four steps. It is in Production once its booked shoot day arrives.
  function projectStep(p, items) {
    var airs = p.stage === 'Broadcast' || items.some(function (d) { return d.ad || d.at === 'Broadcast'; });
    var i = stageIndex(p.stage), at = -1;
    if (i >= stageIndex('Broadcast')) at = 3;
    else if (i >= stageIndex('File Org')) at = 2;
    else if (p.stage === 'Shoot Booked' && p.shootOn && p.shootOn <= data().today) at = 1;
    else if (i >= 0) at = 0;
    return { names: ['Preproduction', 'Production', 'Post-Production', airs ? 'Broadcast' : 'Delivered'], at: at };
  }

  function stageOf(p, d) { return d.at || (d.own ? '' : p.stage); }

  // The steps before Edit happen once for the whole project, unless this one has its own schedule.
  function stepSave(p, d, stage) {
    // A delivered one that goes back before Edit moves on its own. Moving the project would skip it, since it is delivered.
    if (!d.own && stageIndex(stage) < stageIndex('Edit') && stageOf(p, d) === 'Delivered' && d.kind !== 'shoot') {
      return { action: 'setDeliverable', payload: { id: d.id, own: true, stage: stage } };
    }
    return !d.own && stageIndex(stage) < stageIndex('Edit')
      ? { action: 'saveProject', payload: { id: p.id, stage: stage } }
      : { action: 'setDeliverable', payload: { id: d.id, stage: stage } };
  }

  // A new date moves the work up to Shoot, never back, and never lifts a hold.
  function shootSave(p, d, date) {
    var payload = { id: d.own ? d.id : p.id, shootOn: date };
    if (date && p.stage !== 'Hold' && stageIndex(stageOf(p, d)) < stageIndex('Shoot Booked')) payload.stage = 'Shoot Booked';
    return { action: d.own ? 'setDeliverable' : 'saveProject', payload: payload };
  }

  var CALENDAR_SAID = {
    added: 'Shoot date saved and added to your Video Dept. calendar',
    moved: 'Shoot date saved and moved on your calendar',
    removed: 'Shoot date cleared and removed from your calendar',
    there: 'Shoot date saved. Your calendar already has it.',
    failed: 'Date saved, but the calendar could not be updated'
  };
  function calendarText(what) { return CALENDAR_SAID[what] || 'Shoot date saved'; }

  var SCRIPT_KINDS = ['wide', 'tall', 'square'];
  function hasScript(d) { return SCRIPT_KINDS.indexOf(d.kind) >= 0; }

  var SHOOT_STAGES = ['Scheduling Shoot', 'Shoot Booked', 'File Org'];
  // A shoot's own four steps: stage, word, icon, color.
  var SHOOT_STEPS = [['Scheduling Shoot', 'Schedule', 'schedule', 'gold'], ['Shoot Booked', 'Booked', 'delivered', 'blue'],
    ['File Org', 'Filmed', 'camera', 'green'], ['Delivered', 'Files organized', 'files', 'green']];

  function shootBar(d, pick, open) {
    var here = SHOOT_STEPS.map(function (x) { return x[0]; }).indexOf(d.at);
    return el('div', { class: 'bars', role: 'group', 'aria-label': label(d) + ': ' + (here >= 0 ? SHOOT_STEPS[here][1] : 'not started') },
      SHOOT_STEPS.map(function (step, i) {
        var state = 'seg ' + step[3] + (i <= here ? ' on' : '') + (i === here ? ' now' : '');
        return el('button', { type: 'button', class: state, 'data-tip': window.VDBarTip({ name: step[1], here: i === here,
          opens: step[0] === 'Shoot Booked' ? 'date' : '', open: open === step[0] }), 'aria-pressed': String(i === here),
          'aria-expanded': open === step[0] ? 'true' : undefined, 'aria-label': label(d) + ': ' + step[1],
          onclick: function () { pick(step[0]); } },
          el('i', { class: 'bar' }), el('span', { class: 'dot' }, icon(step[2])), el('span', { class: 'name', text: step[1] }));
      }));
  }

  // When, where and how long, and how much is waiting on it.
  function shootFacts(p, d) {
    var when = d.shootOn ? [kit.shortDate(d.shootOn), d.shootTime].filter(Boolean).join(' at ') : 'No date yet';
    var fed = mine(p).filter(function (x) { return x.kind !== 'shoot' && !x.own && x.at !== 'Delivered'; }).length;
    return [when, d.shootPlace, d.at === 'Delivered' || !fed ? '' : fed + (fed === 1 ? ' item' : ' items') + ' waiting on it']
      .filter(Boolean).join('  |  ');
  }

  // The deliverable's angled color bar. open: the step whose box is showing.
  function deliverableBar(p, d, pick, open) {
    var at = stageOf(p, d), here = stageIndex(at), shoot = d.own ? d.shootOn : p.shootOn;
    var carried = !d.own && mine(p).some(function (x) { return x.kind === 'shoot'; });
    var phases = PHASES.filter(function (x) {
      if (carried && SHOOT_STAGES.indexOf(x[0]) >= 0) return false;
      return x[0] !== 'Broadcast' || d.ad || at === 'Broadcast';
    });
    return el('div', { class: 'bars', role: 'group', 'aria-label': label(d) + ': ' + (at || 'not started') },
      phases.map(function (phase) {
        var i = stageIndex(phase[0]), dated = phase[0] === 'Shoot Booked' && shoot;
        var text = dated ? 'Shoot ' + kit.shortDate(shoot) : phase[1];
        var state = 'seg ' + BAR_COLORS[i] + (here >= 0 && i <= here ? ' on' : '') +
          (i === here ? ' now' + (d.revising && inReview(at) ? ' revising' : '') + (hasMenu(at) ? ' menu' : '') : '') + (dated ? ' dated' : '');
        var opens = phase[0] === 'Shoot Booked' ? 'date' : phase[0] === 'Script Writing' && hasScript(d) ? 'script' : '';
        var tip = window.VDBarTip({ name: phase[0], here: i === here, menu: hasMenu(phase[0]), opens: opens, open: open === phase[0],
          all: !d.own && i < stageIndex('Edit') && at !== 'Delivered' && mine(p).length > 1 });
        return el('button', { type: 'button', class: state, 'data-tip': tip, 'aria-pressed': String(i === here),
          'aria-expanded': open === phase[0] ? 'true' : undefined, 'aria-label': label(d) + ': ' + (dated ? text : phase[0]),
          onclick: function () { pick(phase[0]); } },
          el('i', { class: 'bar' }), el('span', { class: 'dot' }, icon(phase[2])), el('span', { class: 'name', text: text }));
      }));
  }

  // The four steps, as round icons. They follow the work, so there is nothing to tap.
  function projectSteps(p) {
    var step = projectStep(p, mine(p));
    var icons = ['script', 'camera', 'edit', step.names[3] === 'Broadcast' ? 'broadcast' : 'delivered'];
    return el('div', { class: 'phases four', role: 'img', 'aria-label': 'Stage: ' + (p.stage === 'Hold' ? 'on hold' : step.names[step.at] || 'not started') },
      step.names.map(function (name, i) {
        var state = i === step.at ? 'now' : i < step.at ? 'done' : '';
        return el('span', { class: 'ph ' + state }, el('span', { class: 'dot' }, icon(icons[i])), el('span', { class: 'name', text: name }));
      }));
  }

  // Shoots come first: the rest waits on them.
  function mine(p) {
    return data().deliverables.filter(function (d) { return d.projectId === p.id; })
      .sort(function (a, b) { return (b.kind === 'shoot') - (a.kind === 'shoot'); });
  }

  // The project's own progress: angled color bars, a small icon under each, the current one lit.
  // Delivered gets a bar only when there are no deliverables to mark it from.
  function projectPhases(p, readonly, pick, current) {
    var list = mine(p).length ? PHASES.slice(0, -1) : PHASES;
    var here = PHASES.map(function (x) { return x[0]; }).indexOf(p.stage);
    return el('div', { class: 'bars', role: readonly ? 'img' : 'group', 'aria-label': 'Stage: ' + (p.stage || 'not started') },
      list.map(function (phase, i) {
        var state = 'seg ' + BAR_COLORS[i] + (i <= here ? ' on' : '') + (i === here ? ' now' + (p.revising && inReview(p.stage) ? ' revising' : '') + (current && hasMenu(p.stage) ? ' menu' : '') : '');
        var inside = [el('i', { class: 'bar' }), el('span', { class: 'dot' }, icon(phase[2])), el('span', { class: 'name', text: phase[1] })];
        if (readonly) return el('span', { class: state, title: phase[0] }, inside);
        return el('button', { type: 'button', class: state, 'data-tip': window.VDBarTip({ name: phase[0], here: i === here, menu: !!current && hasMenu(phase[0]) }),
          'aria-pressed': String(i === here), 'aria-label': 'Stage: ' + phase[0], onclick: function () {
            if (i === here) { if (current && hasMenu(p.stage)) current(); return; }
            if (pick) pick(phase[0]); else moveProject(p, phase[0]);
          } }, inside);
      }));
  }

  // True unless Jon backs out. Asks only when something set by hand would be undone or leave the wall.
  function confirmMove(p, stage) {
    var set = mine(p).filter(function (d) { return !d.own && d.stage && d.stage !== 'Delivered'; });
    if (stage !== 'Hold' && p.stage !== 'Hold' && set.length) {
      return window.confirm('Move everything here to ' + stage + '? Deliverables not yet delivered move with it.');
    }
    return stage !== 'Delivered' || window.confirm('Mark everything here Delivered?');
  }

  function moveProject(p, stage) {
    if (confirmMove(p, stage)) kit.change('saveProject', { id: p.id, stage: stage }, 'Moved to ' + stage);
  }

  // ---------- Revisions ----------

  function inReview(stage) { return stage === 'Internal Review' || stage === 'External Review'; }

  // What each phase besides review can be marked as. The first is the usual one. The server keeps the same list.
  var PHASE_STATUS = {
    'Kickoff': [['usual', 'In progress']],
    'Script Writing': [['usual', 'Drafting'], ['scriptSent', 'Sent to client for approval'], ['scriptEdits', 'Revisions requested'], ['approved', 'Approved']],
    'Scheduling Shoot': [['usual', 'Scheduling'], ['datesProposed', 'Dates proposed']],
    'Shoot Booked': [['usual', 'Booked'], ['confirmed', 'Confirmed with client'], ['reschedule', 'Needs reschedule']],
    'File Org': [['usual', 'In progress'], ['waitAssets', 'Waiting on footage or assets from client'], ['waitMusic', 'Waiting on music or VO']],
    'Edit': [['usual', 'In progress'], ['waitAssets', 'Waiting on footage or assets from client'], ['waitMusic', 'Waiting on music or VO']],
    'Broadcast': [['usual', 'Not scheduled yet'], ['scheduled', 'Scheduled'], ['live', 'Live']]
  };
  var HOLD_STATUS = ['scriptSent', 'datesProposed', 'waitAssets'];
  function hasMenu(stage) { return inReview(stage) || Object.prototype.hasOwnProperty.call(PHASE_STATUS, stage || ''); }
  function phaseLabel(stage, key) {
    if (key === 'waitCo') return 'Waiting on Company 119';
    if (key === 'approved' && inReview(stage)) return 'Approved by client';
    var found = (PHASE_STATUS[stage] || []).filter(function (s) { return s[0] === (key || 'usual'); })[0];
    return found ? found[1] : '';
  }

  // "revisions, round 2", for a project or a deliverable at that phase.
  function revisionText(item, stage) {
    var round = Number(stage === 'Internal Review' ? item.internalRounds : item.externalRounds);
    return 'revisions' + (inReview(stage) && round ? ', round ' + round : '');
  }

  // The statuses of a review. Tap the current phase, or the status itself, to change it.
  var REVIEW_NAMES = [['ready', 'Ready for review'], ['send', 'Send for review'], ['sent', 'Sent for review'], ['edits', 'Needs edits / revisions'],
    ['again', 'Edits are in, ready for another review']];

  function reviewStatus(item) { return item.revising ? 'edits' : item.review || 'ready'; }

  function reviewChip(item, stage, toggle, lead) {
    if (!hasMenu(stage)) return null;
    if (!inReview(stage)) {
      var key = item.review || '', held = item.clientWait === true || (item.waiting === true && !key);
      return el('div', { class: 'review-now' }, el('button', { type: 'button', class: 'rstatus ' + (held ? 'wait' : key || 'usual'),
        text: held ? 'Waiting on client' : phaseLabel(stage, key) || phaseLabel(stage, ''), title: 'Change the status', onclick: toggle }));
    }
    var now = reviewStatus(item), round = Number(stage === 'Internal Review' ? item.internalRounds : item.externalRounds);
    var text = item.clientWait === true ? 'Waiting on client' : now === 'approved' ? 'Approved by client' : now === 'waitCo' ? 'Waiting on Company 119' : now === 'edits' ? 'Needs edits' + (round ? ', round ' + round : '')
      : now === 'sent' ? (lead ? 'Sent to client lead' + (PEOPLE[lead] ? ', ' + PEOPLE[lead].name : '') : 'Sent for review')
      : now === 'clientSent' ? 'Sent for review'
      : now === 'again' ? (stage === 'External Review' ? 'Ready to send again' : 'Ready for another review')
      : stage === 'External Review' ? 'Ready to send to client' : 'Ready for review';
    return el('div', { class: 'review-now' }, el('button', { type: 'button', class: 'rstatus ' + (item.clientWait === true ? 'wait' : now), text: text,
      title: 'Change the review status', onclick: toggle }));
  }

  // The steps of one review with their dates and times, oldest first. A project's own steps carry no deliverable.
  function roundLog(how, stage) {
    var ids = how.rounds || {};
    return (data().rounds || []).filter(function (r) {
      return r.phase === stage && r.projectId === ids.projectId && (r.deliverableId || '') === (ids.deliverableId || '');
    });
  }

  function atText(at) {
    var m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(at || '');
    if (!m) return at || '';
    var d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + ', ' +
      d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/[\s\u202f]*(AM|PM)/, function (m, x) { return ' ' + x.toLowerCase(); });
  }

  // The round counter at the top right of the menu. It opens the steps with their times, and a way to fix the count.
  function roundBox(item, stage, how) {
    var count = Number(stage === 'Internal Review' ? item.internalRounds : item.externalRounds) || 0;
    var log = roundLog(how, stage);
    var chip = el('button', { type: 'button', class: 'round-chip', 'aria-expanded': 'false', title: 'Rounds of edits' },
      el('span', { text: count ? 'Round ' + count : 'No rounds' }));
    var field = el('input', { type: 'number', min: '0', max: '99', step: '1', value: String(count), 'aria-label': 'Rounds of edits' });
    var editor = el('div', { class: 'round-edit', hidden: true }, el('span', { text: 'Rounds' }), field,
      el('button', { type: 'button', class: 'primary', text: 'Save', onclick: function () {
        var n = Number(field.value);
        if (!(n >= 0 && n <= 99) || n !== Math.floor(n)) return field.focus();
        editor.hidden = true;
        how.rounds.set(n);
      } }),
      el('button', { type: 'button', class: 'quiet', text: 'Cancel', onclick: function () { field.value = String(count); editor.hidden = true; } }));
    var box = el('div', { class: 'rounds-box', hidden: true }, el('b', { text: 'Rounds of edits' }),
      log.length ? el('ol', {}, log.map(function (r) {
        return el('li', {}, el('b', { text: r.what + (r.round ? ', round ' + r.round : '') }), el('small', { text: atText(r.at) }));
      })) : el('p', { class: 'none', text: count ? 'No dates were kept for ' + (count === 1 ? 'this round.' : 'these rounds.') : 'No rounds yet.' }),
      el('button', { type: 'button', class: 'quiet change', text: 'Change the count manually', onclick: function () { editor.hidden = !editor.hidden; if (!editor.hidden) field.focus(); } }),
      editor);
    chip.onclick = function () { box.hidden = !box.hidden; chip.setAttribute('aria-expanded', String(!box.hidden)); };
    return { chip: chip, box: box };
  }

  // The menu for a phase that is not a review: its own statuses, then Waiting on Company 119 and Waiting on client.
  function phaseMenu(item, stage, how) {
    var now = item.review || 'usual', held = how.waiting === true;
    var names = PHASE_STATUS[stage].concat([['waitCo', 'Waiting on Company 119']]);
    var says = { waitCo: 'Handed to someone at Company 119. Marks it only.', waiting: held ? 'On. Press to take it off the waiting list.' : 'Puts it on the waiting list. It stays in this phase.' };
    if (how.wait) names.push(['waiting', 'Waiting on client']);
    return el('div', { class: 'review-menu', role: 'group', 'aria-label': stage + ' status' },
      names.map(function (name, i) {
        var key = name[0];
        return el('button', { type: 'button', 'aria-pressed': String(key === 'waiting' ? held : key === now),
          onclick: function () { if (key === 'waiting') return how.wait(!held); if (key !== now) how.mark(key); } },
          el('i', { text: String(i + 1) }), el('span', {}, el('b', { text: name[1] }),
            says[key] ? el('small', { text: says[key] }) : HOLD_STATUS.indexOf(key) >= 0 ? el('small', { text: 'Puts it on the waiting list.' }) : null));
      }));
  }

  // how: { clickup, send, newCut, mark(status), mail, wait, rounds }. clickup: sending also goes to the client lead there.
  // rounds: { projectId, deliverableId, set(count) } turns on the round counter.
  function reviewMenu(item, stage, how) {
    if (!hasMenu(stage)) return null;
    if (!inReview(stage)) return phaseMenu(item, stage, how);
    var now = reviewStatus(item), external = stage === 'External Review';
    var lead = !!how.clickup;
    var says = {
      ready: 'The cut is finished. Nothing is sent.',
      send: 'Opens a preview, then sends it to the client lead in ClickUp. It moves to Sent by itself.',
      sent: lead ? 'Already sent to the client lead. Marks it only, nothing is sent.' : 'Already sent. Marks it only, nothing is sent.',
      clientSent: 'Already sent to the client. Marks it only, nothing is sent.',
      email: (Number(item.externalRounds) ? 'Opens a draft of the revised cut with the review link.' : 'Opens a draft with the review link.') + ' It waits on the client only after you confirm it was sent.',
      edits: 'Back with you. Counts a revision round.',
      again: 'Marks it only. Nothing is sent.',
      sendAgain: 'Opens a preview, then sends the new cut to the client lead.'
    };
    var needsEdits = now === 'edits' || now === 'again';
    function choose(key) {
      if (key === 'waiting') return how.wait(!how.waiting);
      // Sending again is allowed where there is something to send.
      if (key === 'email') return how.mail();
      if (key === 'send') return item.revising ? how.newCut() : how.send();
      if (key === 'sendAgain') return how.newCut();
      if (key === now) return;
      how.mark(key);
    }
    // The same names on both companies. Where ClickUp sends to the client lead, those steps come after.
    var names = [['ready', 'Ready for review']];
    if (how.mail && external) names.push(['email', Number(item.externalRounds) ? 'Email client the revised cut' : 'Email client for first review']);
    if (lead && !external) names.push(['send', 'Send to client lead'], ['sent', 'Sent to client lead'], ['edits', 'Needs edits / revisions'], ['sendAgain', 'Edits are in, send new cut to client lead']);
    else {
      names.push([lead ? 'clientSent' : 'sent', 'Sent for review'], ['edits', 'Needs edits / revisions'], ['again', 'Edits are in, ready for another review']);
      if (lead) names.push(['send', 'Send to client lead'], ['sent', 'Sent to client lead'], ['sendAgain', 'Edits are in, send new cut to client lead']);
    }
    names.push(['approved', 'Approved by client'], ['waitCo', 'Waiting on Company 119']);
    says.approved = 'The client signed off. Marks it only.';
    says.waitCo = 'Handed to someone at Company 119. Marks it only.';
    if (how.wait) {
      names.push(['waiting', 'Waiting on client']);
      says.waiting = how.waiting ? 'On. Press to take it off the waiting list.' : 'Puts it on the waiting list. It stays in this phase.';
    }
    var rounds = how.rounds ? roundBox(item, stage, how) : null;
    return el('div', { class: 'review-menu', role: 'group', 'aria-label': stage + ' status' },
      rounds ? el('div', { class: 'rm-top' }, el('span', { text: stage }), rounds.chip) : null, rounds ? rounds.box : null,
      names.map(function (name, i) {
        var key = name[0];
        return el('button', { type: 'button', 'aria-pressed': String(key === 'waiting' ? !!how.waiting : key === 'sendAgain' ? false : key === now),
          disabled: (key === 'again' || key === 'sendAgain') && !needsEdits ? true : undefined,
          onclick: function () { choose(key); } },
          el('i', { text: String(i + 1) }), el('span', {}, el('b', { text: name[1] }),
            el('small', { text: (key === 'again' || key === 'sendAgain') && !needsEdits ? 'Use after "Needs edits".' : says[key] })));
      }));
  }

  // The mark by the project's name, which the list view shows too.
  function revisionTag(p) {
    var tag = el('span', { class: 'rev', text: p.revising ? revisionText(p, p.stage) : '' });
    tag.hidden = !p.revising;
    return tag;
  }

  function stageName(p) {
    if (p.stage === 'Hold') return 'On hold';
    return (p.stage || 'No stage set') + (p.revising ? ': ' + revisionText(p, p.stage) : '');
  }

  // With deliverables, each has its own bar below, so the project shows only its four steps.
  function stageBlock(p) {
    var many = mine(p).length > 0;
    var menu = many ? null : reviewMenu(p, p.stage, { mark: function (status) {
      kit.change('setReview', { projectId: p.id, status: status }, 'Status saved');
    }, waiting: !!p.waiting, rounds: { projectId: p.id, set: function (count) { kit.change('setRounds', { projectId: p.id, phase: p.stage, count: count }, 'Rounds saved'); } }, wait: function (on) { kit.change('saveProject', { id: p.id, waiting: on }, on ? 'Waiting on client' : 'No longer waiting'); }, mail: function () { kit.sendToClient(p, null, function () { kit.redraw(); }); } });
    if (menu) menu.hidden = true;
    var toggle = function () {
      if (menu.hidden) { menu.hidden = false; return; }
      menu.classList.add('leaving');
      setTimeout(function () { menu.hidden = true; menu.classList.remove('leaving'); }, 260);
    };
    return el('div', { class: 'progress' }, many ? projectSteps(p) : projectPhases(p, false, null, toggle),
      el('div', { class: 'stage' }, el('b', { text: stageName(p) }),
        many ? null : reviewChip(p, p.stage, toggle),
        el('span', { text: p.statusNote })), menu);
  }

  // ---------- Deliverables ----------

  function label(d) {
    if (d.kind === 'shoot') return [d.name, d.length].filter(Boolean).join(', ');
    if (d.kind === 'photo') return d.quantity + ' ' + d.name.toLowerCase();
    return [d.name + (d.quantity > 1 ? ' (x' + d.quantity + ')' : ''), d.length, d.shape].filter(Boolean).join(', ');
  }

  var popped = {}, shownDone = {}, sent = {};

  // Company 119's work lives in ClickUp: is this one tied to a task, and has ClickUp heard the latest?
  function clickupState(d, company) {
    if (company !== 'C119' || d.kind === 'shoot' || d.clickupOff) return [];
    var task = d.clickupTaskId || '';
    var out = [{ text: task ? 'Connected' : 'Not connected', icon: 'clickup', tone: task ? 'on' : 'off', task: task, connect: !task }];
    if (d.clickupDue) out.push({ text: 'Needs update', icon: 'sync', tone: 'due', task: '' });
    else if (task) out.push({ text: 'Up to date', icon: 'delivered', tone: 'ok', task: '' });
    return out;
  }

  // A tap saves on its own, so the page does not reload under Jon's finger.
  // onMoved runs when the project itself may have changed. board: photo cards instead of a list.
  // only: one card of the board on its own, a deliverable id, or '' for a project standing in for itself.
  function deliverables(p, removable, onMoved, board, only) {
    var box = el('div', { class: board ? 'dcards' : 'deliver' });

    function live() {
      return data().projects.concat(data().prospects).filter(function (x) { return x.id === p.id; })[0] || p;
    }

    function failed(error) {
      say(error.message, true);
      return kit.refresh().then(draw);
    }

    function save(d, changes, after, action, payload) {
      var turn = sent[p.id] = (sent[p.id] || 0) + 1;
      return api(action || 'setDeliverable', payload || Object.assign({ id: d.id }, changes)).then(function (result) {
        if (turn !== sent[p.id]) return;
        var project = Object.assign(live(), result.project);
        data().deliverables = data().deliverables.filter(function (x) { return x.projectId !== p.id; }).concat(result.deliverables);
        draw();
        if (after) after(project, result);
        else if (onMoved) onMoved(project);
        // A delivered card leaves the list and takes its button with it, so ask right away.
        if (changes && changes.stage === 'Delivered') {
          var now = result.deliverables.filter(function (x) { return x.id === d.id; })[0];
          if (now && now.clickupDue) tellClickup(now);
        }
      }).catch(failed);
    }

    function tellClickup(d) { kit.updateClickup(live(), d, draw); }
    function connect(d) { kit.connectClickup(live(), d, draw); }

    // For what changes the project itself, everything is read again.
    function whole(action, payload, message) {
      return api(action, payload).then(function (result) {
        return kit.refresh().then(function () {
          draw();
          if (onMoved) onMoved(live());
          if (message) say(message(result));
        });
      }).catch(failed);
    }

    function move(d, stage) {
      var project = live(), step = stepSave(project, d, stage);
      if (step.action === 'saveProject') {
        var name = stage === 'Shoot Booked' ? 'Shoot' : stage;
        if (project.stage === 'Hold' ? !window.confirm('Take this off hold and move it to ' + name + '?')
          : stageIndex(project.stage) >= stageIndex('Edit') ? !window.confirm('Move everything here back to ' + name + '?')
          : !confirmMove(project, stage)) return;
        return whole(step.action, step.payload, function () { return 'Moved to ' + name; });
      }
      if (step.payload.own) {
        if (!window.confirm('Move ' + label(d) + ' back to ' + (stage === 'Shoot Booked' ? 'Shoot' : stage) + '? It will run on its own schedule.')) return;
        return whole(step.action, step.payload, function () { return 'Moved to ' + (stage === 'Shoot Booked' ? 'Shoot' : stage); });
      }
      var rest = mine(p).filter(function (x) { return x.id !== d.id; });
      if (stage === 'Delivered' && project.stage !== 'Hold' && rest.every(function (x) { return x.at === 'Delivered'; })
        && !window.confirm('That is the last one. Mark everything here Delivered?')) return;
      d.at = d.stage = stage;
      draw();
      save(d, { stage: stage });
    }

    // The wall is redrawn so the waiting chip follows.
    function setStatus(d, status) {
      popped[d.id] = '';
      save(d, null, function (project) {
        if (removable || board) { if (onMoved) onMoved(project); } else kit.redraw();
      }, 'setReview', { deliverableId: d.id, status: status });
    }

    function reviewBox(d) {
      var done = function () { popped[d.id] = ''; draw(); };
      return reviewMenu(d, stageOf(live(), d), {
        clickup: live().company === 'C119' && !d.clickupOff,
        send: function () { kit.updateClickup(live(), d, done, 'sent'); },
        mail: function () { kit.sendToClient(live(), d, done); },
        newCut: function () { kit.sendNewCut(live(), d, done); },
        waiting: d.clientWait === true,
        wait: function (on) { save(d, null, function () { popped[d.id] = ''; kit.redraw(); }, 'setDeliverable', { id: d.id, clientWait: on }); },
        mark: function (status) { setStatus(d, status); },
        rounds: { projectId: live().id, deliverableId: d.id, set: function (count) {
          save(d, null, function () { popped[d.id] = ''; kit.redraw(); }, 'setRounds', { deliverableId: d.id, phase: stageOf(live(), d), count: count });
        } }
      });
    }

    // Opening draws the card again and the new part grows in. Closing lets the old part shrink first.
    function pop(d, which) {
      var closing = popped[d.id] === which, from = window.event && window.event.target;
      var card = from && from.closest ? from.closest('article, li') : null;
      var open = closing && card ? card.querySelector('.review-menu:not([hidden]), .pop') : null;
      var finish = function () { popped[d.id] = closing ? '' : which; draw(); };
      if (!open || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return finish();
      open.classList.add('leaving');
      setTimeout(finish, 240);
    }

    function tap(d, stage) {
      if (stage === 'Shoot Booked' || (stage === 'Script Writing' && hasScript(d))) return pop(d, stage);
      if (stage !== stageOf(live(), d)) move(d, stage);
      else if (inReview(stage)) pop(d, stage);
      else if (hasMenu(stage)) pop(d, 'status');
    }

    function popButtons(d, stage, first) {
      return [first,
        stageOf(live(), d) === stage ? null : el('button', { type: 'button', text: 'Move here', onclick: function () { popped[d.id] = ''; move(d, stage); } }),
        el('button', { type: 'button', class: 'quiet', text: 'Close', onclick: function () { pop(d, popped[d.id]); } })];
    }

    function shootBox(d) {
      var project = live();
      var input = el('input', { type: 'date', value: (d.own ? d.shootOn : project.shootOn) || '', 'aria-label': 'Shoot date for ' + label(d) });
      var saveDate = el('button', { type: 'button', class: 'primary', text: 'Save date', onclick: function () {
        var step = shootSave(live(), d, input.value);
        popped[d.id] = '';
        whole(step.action, step.payload, function (result) { return calendarText(result.calendar); });
      } });
      return el('div', { class: 'editor pop' }, el('span', { text: d.own ? 'Shoot date' : 'Shoot date for all of them' }), input,
        popButtons(d, 'Shoot Booked', saveDate));
    }

    function startScript(d) {
      kit.startScript(live(), d, function (url) {
        mine(p).filter(function (x) { return x.id === d.id; })[0].scriptUrl = url;
        popped[d.id] = '';
        draw();
      });
    }

    function scriptBox(d) {
      var paste = el('input', { value: d.scriptUrl || '', maxlength: 1000, inputmode: 'url', placeholder: 'Or paste a script link',
        'aria-label': 'Script link for ' + label(d), onchange: function () { save(d, { scriptUrl: this.value }, function () {}); } });
      var start = el('button', { type: 'button', class: 'primary', text: 'Start script', onclick: function () { startScript(d); } });
      return el('div', { class: 'editor pop' },
        popButtons(d, 'Script Writing', scriptLink(d, 'button primary') || start), paste);
    }

    function edit(d) {
      kit.editDeliverable(live(), d, {
        removable: removable || board,
        connect: function () { connect(d); },
        remove: function () { whole('removeDeliverable', { id: d.id }); }
      }, function () { draw(); if (onMoved) onMoved(live()); });
    }

    // How long to put it aside for: a number, then days, weeks or months.
    function afterHold(project) { if (removable || board) { if (onMoved) onMoved(project); } else kit.redraw(); }

    function holdBox(d) {
      var held = d.holdUntil && d.holdUntil > data().today;
      var amount = el('input', { type: 'number', min: 1, step: 1, value: '1', inputmode: 'numeric', 'aria-label': 'How long to hold ' + label(d) });
      var unit = el('select', { 'aria-label': 'Days, weeks or months' },
        ['days', 'weeks', 'months'].map(function (u) { return el('option', { value: u, text: u.charAt(0).toUpperCase() + u.slice(1) }); }));
      var put = el('button', { type: 'button', class: 'primary', text: 'Put on hold', onclick: function () {
        var n = Number(amount.value);
        if (!(n >= 1) || Math.floor(n) !== n) { say('Enter a whole number, 1 or more.', true); return; }
        popped[d.id] = '';
        save(d, null, afterHold, 'setDeliverable', { id: d.id, hold: { amount: n, unit: unit.value } });
      } });
      return el('div', { class: 'editor pop' },
        el('span', { text: held ? 'On hold until ' + shortDay(d.holdUntil) + '. Change it' : 'Hold for' }), amount, unit, put,
        held ? el('button', { type: 'button', text: 'Back to work now', onclick: function () {
          popped[d.id] = '';
          save(d, null, afterHold, 'setDeliverable', { id: d.id, hold: null });
        } }) : null,
        el('button', { type: 'button', class: 'quiet', text: 'Close', onclick: function () { pop(d, 'hold'); } }));
    }

    // The date this one is promised for, red once it has passed.
    function dueTag(d) {
      if (!d.dueOn || d.at === 'Delivered') return null;
      var day = new Date(d.dueOn + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return el('em', { class: d.dueOn < data().today ? 'due late' : 'due', text: 'Due ' + day });
    }

    // "Connected" opens the task. "Not connected" offers to connect it.
    function clickupMarks(d) {
      return clickupState(d, live().company).map(function (b) {
        var inside = [icon(b.icon), b.text];
        if (b.connect) {
          return el('button', { type: 'button', class: 'cu-mark ' + b.tone, title: 'Connect it to its ClickUp task',
            onclick: function () { connect(d); } }, inside);
        }
        return b.task ? el('a', { class: 'cu-mark ' + b.tone, href: 'https://app.clickup.com/t/' + encodeURIComponent(b.task),
          target: '_blank', rel: 'noopener noreferrer', title: 'Open the task in ClickUp' }, inside)
          : el('span', { class: 'cu-mark ' + b.tone }, inside);
      });
    }

    function onHold(d) { return !!(d.holdUntil && d.holdUntil > data().today && d.at !== 'Delivered'); }

    // The card's top: what it is, then the two things you can do to it. Only a held one says so.
    function heading(d) {
      var held = onHold(d);
      return [
        held ? el('div', { class: 'held-bar' }, icon('pause'), el('span', { text: 'On hold until ' + shortDay(d.holdUntil) }),
          el('button', { type: 'button', text: 'Resume', onclick: function () {
            popped[d.id] = '';
            save(d, null, afterHold, 'setDeliverable', { id: d.id, hold: null });
          } })) : null,
        el('div', { class: 'what' }, icon(d.kind), el('span', { text: label(d) }),
          d.own && d.kind !== 'shoot' ? el('em', { text: 'Own schedule' }) : null,
          dueTag(d),
          d.at !== 'Delivered' && d.kind !== 'shoot' ? el('button', { type: 'button', class: 'snooze-btn',
            'aria-label': (held ? 'Change the hold on ' : 'Put on hold, ') + label(d), title: held ? 'Change the hold' : 'Put on hold',
            onclick: function () { pop(d, 'hold'); } }, icon('pause')) : null,
          el('button', { type: 'button', class: 'gear', 'aria-label': 'Edit ' + label(d), title: 'Edit', onclick: function () { edit(d); } },
            icon('gear')))
      ];
    }

    // The bottom of the card, to the right of the status: ClickUp, comments, script.
    function tags(d) {
      var inside = [
        kit.waitingOn && d.clickupTaskId && !d.clickupOff && d.kind !== 'shoot' && d.at !== 'Delivered' && live().company === 'C119' ? kit.waitingOn(d) : null,
        clickupMarks(d),
        kit.commentPill && d.clickupTaskId && !d.clickupOff && d.kind !== 'shoot' && live().company === 'C119' ? kit.commentPill(d) : null,
        board ? null : scriptLink(d, 'open-link'),
        board ? null : openLink(d),
        d.clickupDue && d.kind !== 'shoot' && live().company === 'C119' ? el('div', { class: 'cu-due' },
          el('button', { type: 'button', text: 'Update ClickUp', onclick: function () { tellClickup(d); } })) : null
      ];
      return el('div', { class: 'what tags' }, inside);
    }

    function moveShoot(d, stage) {
      popped[d.id] = '';
      d.at = d.stage = stage;
      draw();
      save(d, { stage: stage });
    }

    // The one thing to do next with this shoot.
    function shootNext(d) {
      var press = function (text, kind, run) { return el('button', { type: 'button', class: kind, text: text, onclick: run }); };
      if (d.at === 'Shoot Booked') return press('Mark filmed', 'primary', function () { moveShoot(d, 'File Org'); });
      if (d.at === 'File Org') return press('Files organized', 'primary', function () { moveShoot(d, 'Delivered'); });
      if (d.at === 'Delivered') return null;
      return el('div', { class: 'shoot-next' },
        press('Send shoot link', 'primary', function () { kit.shootLink(live()); }),
        press('Set the date', '', function () { pop(d, 'Shoot Booked'); }));
    }

    function shootWork(d) {
      var which = popped[d.id];
      return [
        el('p', { class: 'shoot-facts', text: shootFacts(live(), d) }),
        shootBar(d, function (stage) {
          if (stage === 'Shoot Booked') return pop(d, stage);
          if (stage !== d.at) moveShoot(d, stage);
        }, which),
        which === 'Shoot Booked' ? shootBox(d) : el('div', {}, shootNext(d))
      ];
    }

    // Bar, then whatever is open under it.
    function work(d) {
      if (d.kind === 'shoot') return shootWork(d).concat(el('div', { class: 'foot' }, tags(d)));
      var which = popped[d.id];
      var waiting = !d.own && !d.at && mine(p).some(function (x) { return x.kind === 'shoot' && x.at !== 'Delivered'; });
      return [
        waiting ? el('p', { class: 'shoot-wait', text: 'Waiting on the shoot' }) : null,
        deliverableBar(live(), d, function (stage) { tap(d, stage); }, which),
        which === 'hold' ? holdBox(d) : null,
        which === 'Shoot Booked' ? shootBox(d) : which === 'Script Writing' ? scriptBox(d) : null,
        el('div', { class: 'foot' },
          which && ((which === stageOf(live(), d) && inReview(which)) || which === 'status') ? reviewBox(d)
            : reviewChip(d, stageOf(live(), d), function () { pop(d, inReview(stageOf(live(), d)) ? stageOf(live(), d) : 'status'); },
              live().company === 'C119' && !d.clickupOff ? live().lead : ''),
          tags(d))
      ];
    }

    // The paid bar, for Video Dept. deliverables. On the Priority page it is one short line.
    function payBar(d) {
      return kit.billing ? kit.billing.bar(d, live(), draw, only !== undefined) : null;
    }

    function row(d) {
      return el('li', {}, heading(d), work(d), payBar(d));
    }

    function stillColumn(d) {
      var project = live(), still = el('div', { class: 'still' });
      showPhoto(still, d && (data().photos || {})[d.id] ? d.id : p.id);
      still.append(badge(project.company), photoButton(project, kit.redraw), mark(project));
      return still;
    }

    function tile(d) {
      var tools = el('div', { class: 'tools' },
        scriptButton(d),
        openLink(d, 'button'));
      return el('article', { class: d.kind === 'shoot' ? 'dcard shoot' : 'dcard', 'data-flip': 'd:' + d.id }, stillColumn(d),
        // In the priority list the client and project lead, with the deliverable under them.
        el('div', { class: 'body' }, place(d), heading(d), work(d), payBar(d),
          el('div', { class: 'tail' }, chips(live()), tools), popped[d.id] === 'scripts' ? scriptMenu(d) : null));
    }

    // Green with a check once there is a script, dashed with a plus until then.
    function scriptButton(d) {
      if (!hasScript(d)) return null;
      var has = /^https?:\/\//i.test(d.scriptUrl || '');
      return el('button', { type: 'button', class: has ? 'script-btn ready' : 'script-btn', title: has ? 'Script ready' : 'No script yet',
        'aria-expanded': String(popped[d.id] === 'scripts'), 'aria-label': (has ? 'Script ready for ' : 'No script yet for ') + label(d),
        onclick: function () { pop(d, 'scripts'); } }, icon(has ? 'script-ready' : 'script-none'), 'Script');
    }

    // Open it, write a new one, or point the card at another document.
    function scriptMenu(d) {
      var row = function (tag, mark, title, words, props) {
        return el(tag, props, icon(mark), el('span', {}, el('b', { text: title }), el('small', { text: words })));
      };
      var has = /^https?:\/\//i.test(d.scriptUrl || '');
      var paste = el('input', { maxlength: 1000, inputmode: 'url', placeholder: 'Paste the script link', 'aria-label': 'Script link for ' + label(d) });
      var join = el('button', { type: 'button', class: 'primary', text: 'Connect', onclick: function () {
        var link = paste.value.trim();
        if (!link) return paste.focus();
        this.disabled = true;
        popped[d.id] = '';
        save(d, { scriptUrl: link }, function () { say('Script connected'); });
      } });
      var box = el('div', { class: 'connect', hidden: true }, paste, join);
      paste.onkeydown = function (event) { if (event.key === 'Enter') { event.preventDefault(); join.click(); } };
      return el('div', { class: 'review-menu script-menu', role: 'group', 'aria-label': 'Script for ' + label(d) },
        has ? row('a', 'script', 'Open script', 'Opens the document.', { href: d.scriptUrl, target: '_blank', rel: 'noopener noreferrer' })
          : row('button', 'script', 'Open script', 'No script yet.', { type: 'button', disabled: true }),
        row('button', 'sync', 'Generate new script', has ? 'Makes a new document. The old one stays in Drive.' : 'Add the details and ChatGPT writes it.',
          { type: 'button', onclick: function () { popped[d.id] = ''; draw(); startScript(d); } }),
        row('button', 'files', 'Connect to different script', 'Paste a link to another document.',
          { type: 'button', onclick: function () { box.hidden = !box.hidden; if (!box.hidden) paste.focus(); } }),
        box);
    }

    function add() {
      return el('button', { type: 'button', class: board ? 'add' : '', text: 'Add deliverable', onclick: function () {
        kit.addDeliverable(live(), function () { draw(); if (onMoved) onMoved(live()); });
      } });
    }

    // Only Company 119's work connects to ClickUp.
    function fromClickup() {
      if (live().company !== 'C119') return null;
      return el('button', { type: 'button', class: board ? 'add' : '', text: 'Check ClickUp for deliverables', onclick: function () {
        kit.fromClickup(live(), function () { draw(); if (onMoved) onMoved(live()); });
      } });
    }

    // A project with no deliverables has no card gear of its own, so the project's gear offers Archive.
    var projectMenu = false;
    function projectGear() {
      return el('button', { type: 'button', class: 'gear', 'aria-label': 'Options for ' + kit.nameOf(live()), 'aria-expanded': String(projectMenu),
        title: 'Options', onclick: function () { projectMenu = !projectMenu; draw(); } }, icon('gear'));
    }
    function projectBox() {
      if (!projectMenu) return null;
      return el('div', { class: 'editor pop project-menu' },
        el('span', { text: 'Archive ' + kit.nameOf(live()) + '? It moves to Past in Clients, and you can restore it there.' }),
        el('button', { type: 'button', class: 'primary', text: 'Archive', onclick: function () { projectMenu = false; kit.archive(live(), true); } }),
        el('button', { type: 'button', class: 'quiet', text: 'Close', onclick: function () { projectMenu = false; draw(); } }));
    }

    // The client and project this deliverable belongs to. The names open their pages. The pencil
    // turns them into lists, to move it, and the client narrows the projects.
    var moving = {}; // by deliverable and which name: that one is showing as a list
    function place(d) {
      var project = live();
      var same = (data().projects || []).filter(function (x) { return x.company === project.company; });
      var option = function (value, text, on) { return el('option', { value: value, text: text, selected: on ? true : null }); };
      var open = function (which) { return !!moving[d.id + which]; };
      var pencil = function (which, what) {
        return el('button', { type: 'button', class: 'place-edit', 'aria-pressed': String(open(which)),
          'aria-label': (open(which) ? 'Stop changing the ' : 'Change the ') + what + ' for ' + label(d), title: open(which) ? 'Done' : 'Change the ' + what,
          onclick: function () { moving[d.id + which] = !open(which); draw(); } }, icon('pencil'));
      };
      var move = function (to, list) {
        moving = {};
        list.disabled = true;
        var there = same.filter(function (x) { return x.id === to; })[0];
        whole('moveDeliverable', { id: d.id, projectId: to }, function () { return 'Moved to ' + (there ? kit.nameOf(there) : 'the project'); });
      };
      var projectsOf = function (client) { return same.filter(function (x) { return x.client === client; }); };

      var who = el('a', { class: 'place-name', href: kit.clientHash(project), text: project.client });
      var extras = otherClients(project, d, open('client'));
      if (open('client')) {
        var clients = [];
        same.forEach(function (x) { if (clients.indexOf(x.client) < 0) clients.push(x.client); });
        clients.sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
        who = el('select', { class: 'place-pick', 'aria-label': 'Client for ' + label(d) },
          clients.map(function (c) { return option(c, c, c === project.client); }));
        // A client with one project takes it straight away. With more, the project list asks which.
        who.onchange = function () {
          if (who.value === project.client) return;
          var theirs = projectsOf(who.value);
          if (theirs.length === 1) return move(theirs[0].id, who);
          moving[d.id + 'project'] = who.value;
          draw();
        };
      }

      var which = el('a', { class: 'place-name', href: '#p/' + p.id, text: kit.nameOf(project) });
      if (open('project')) {
        var client = typeof moving[d.id + 'project'] === 'string' ? moving[d.id + 'project'] : project.client;
        var here = client === project.client;
        which = el('select', { class: 'place-pick', 'aria-label': 'Project for ' + label(d) },
          (here ? [] : [option('', 'Choose a ' + client + ' project', true)]).concat(projectsOf(client).map(function (x) {
            return option(x.id, kit.nameOf(x), here && x.id === project.id);
          })));
        which.onchange = function () { if (which.value && which.value !== project.id) move(which.value, which); };
      }

      return el('div', { class: 'where place' },
        el('span', { class: 'with-kind' }, kind('client', project.company), who, extras, pencil('client', 'client')),
        el('span', { class: 'with-kind' }, el('a', { class: 'kind-link', href: '#projects', title: 'See all projects', 'aria-label': 'See all projects' }, kind('project')),
          which, pencil('project', 'project')));
    }

    // The clients added to this card: the project's, then this deliverable's own. With the pencil, add or take off.
    function otherClients(project, d, editing) {
      var fromProject = namesOf(project), own = namesOf(d).filter(function (n) { return fromProject.indexOf(n) < 0; });
      var set = function (names) { return whole('setAlsoClients', { id: d.id, clients: names }, function () { return 'Saved'; }); };
      var out = fromProject.concat(own).map(function (name) {
        var mine = own.indexOf(name) >= 0;
        return el('span', { class: 'also' }, el('span', { text: '&' }),
          el('a', { class: 'place-name', href: kit.clientHash({ client: name }), text: name }),
          editing && mine ? el('button', { type: 'button', class: 'place-edit', text: '×', title: 'Take ' + name + ' off', 'aria-label': 'Take ' + name + ' off ' + label(d),
            onclick: function () { set(own.filter(function (n) { return n !== name; })); } }) : null);
      });
      if (editing) out.push(addClient([project.client].concat(fromProject, own), 'Add a client to ' + label(d), function (name) { set(own.concat(name)); }));
      return el('span', { class: 'also-list' }, out);
    }

    function where(withGear) {
      var project = live(), name = kit.nameOf(project);
      return el('div', { class: 'where' }, el('b', { text: project.client }),
        name === project.client ? el('a', { href: '#p/' + p.id, text: 'Open client' }) : el('a', { href: '#p/' + p.id, text: name }),
        withGear ? projectGear() : null);
    }

    function drawOne() {
      var one = mine(p).filter(function (d) { return d.id === only; })[0];
      var card = only ? one && tile(one) : el('article', { class: 'dcard', 'data-flip': 'p:' + live().id }, stillColumn(),
        el('div', { class: 'body' }, where(!mine(p).length), projectBox(), stageBlock(live()), el('div', { class: 'tail' }, chips(live()), el('div', { class: 'tools' }, fromClickup(), add()))));
      kit.motion.run(function () { box.replaceChildren.apply(box, card ? [card] : []); });
      fetchPhotos();
    }

    function drawBoard() {
      var items = boardItems(p), none = !items.open.length && !items.done.length;
      // A project with nothing listed stands in as its own card.
      var alone = none ? el('article', { class: 'dcard', 'data-flip': 'p:' + live().id }, stillColumn(),
        el('div', { class: 'body' }, el('div', { class: 'where project-gear' }, projectGear()), projectBox(), stageBlock(live()), el('div', { class: 'tail' }, chips(live())))) : null;
      var done = items.done.length ? el('button', { type: 'button', class: 'add', 'aria-expanded': String(!!shownDone[p.id]),
        text: (shownDone[p.id] ? 'Hide ' : 'Show ') + items.done.length + ' delivered',
        onclick: function () { shownDone[p.id] = !shownDone[p.id]; draw(); } }) : null;
      var parts = [alone].concat(items.open.map(tile), shownDone[p.id] ? items.done.map(tile) : [], [el('div', { class: 'under' }, add(), fromClickup(), done)]);
      kit.motion.run(function () { box.replaceChildren.apply(box, parts.filter(Boolean)); });
      fetchPhotos();
    }

    function draw() {
      if (only !== undefined) return drawOne();
      if (board) return drawBoard();
      var list = mine(p);
      var done = list.filter(function (d) { return d.at === 'Delivered'; }).length;
      var head = el('div', { class: 'dhead' },
        el('span', { class: 'with-kind' }, kind('deliverable'), 'Deliverables' + (list.length ? ' ' + done + ' of ' + list.length + ' delivered' : '')),
        el('span', { class: 'adds' }, fromClickup(), add()));
      box.replaceChildren(head, list.length ? el('ul', {}, list.map(row)) : el('p', { class: 'empty', text: 'No deliverables yet.' }));
    }
    draw();
    return box;
  }

  // Every shoot ahead of these projects, including a deliverable's own.
  function shoots(list) {
    var out = [];
    list.forEach(function (p) {
      if (p.shootOn) out.push({ p: p, date: p.shootOn, name: kit.nameOf(p) });
      mine(p).forEach(function (d) {
        // A shoot card with the project's own date is already listed.
        if (d.own && d.shootOn && d.at !== 'Delivered' && !(d.kind === 'shoot' && d.shootOn === p.shootOn)) out.push({ p: p, date: d.shootOn, name: kit.nameOf(p) + ': ' + d.name });
      });
    });
    var today = data().today;
    return out.filter(function (x) { return x.date >= today; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }

  // ---------- One card ----------

  // A small colored tile that names a thing: client (red for Video Dept., blue for Company 119, gray with no
  // company), project (gold) or deliverable (charcoal).
  function kind(what, company) {
    var own = what === 'client' ? ' ' + (company === 'VD' ? 'vd' : company === 'C119' ? 'c119' : 'none') : '';
    return el('span', { class: 'kind of-' + what + own, title: what.charAt(0).toUpperCase() + what.slice(1) }, icon(what));
  }

  function badge(company) {
    if (company === 'VD') return el('span', { class: 'co vd' }, el('span', { class: 'dot' }), 'Video Dept.');
    if (company === 'C119') return el('span', { class: 'co c119' }, el('b', { text: '119' }), 'Company 119');
    return el('span', { class: 'co none', text: 'No company set' });
  }

  function mark(p) {
    var image = data().logos && data().logos[String(p.client).trim().toLowerCase()];
    var initials = String(p.client).split(/\s+/).filter(function (w) { return /^[A-Za-z0-9]/.test(w); })
      .slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
    return el('button', { type: 'button', class: 'mark', 'aria-label': (image ? 'Change' : 'Add') + ' logo for ' + p.client,
      onclick: function () { kit.logoWindow(p, image); } },
      image ? el('img', { src: image, alt: '' }) : el('b', { text: initials }));
  }

  function chip(name, text, kind, press) {
    return press ? el('button', { type: 'button', class: 'chip ' + (kind || ''), title: 'Not waiting on the client any more', onclick: press }, icon(name), text)
      : el('span', { class: 'chip ' + (kind || '') }, icon(name), text);
  }

  // Main contacts, with the headshot each company already shows on its website.
  // across and down are where the face sits in the picture; zoom is how close to crop to it.
  var CO119 = 'https://www.company119.com/wp-content/uploads/';
  var PEOPLE = {
    JEK: { name: 'Jonathan Klein', across: .507, down: .35, zoom: 1.9,
      photo: 'https://eadn-wc01-16226300.nxedge.io/wp-content/uploads/2022/11/VideoDept-JonKlein2-Nov22.png' },
    TA: { name: 'Taylor Alvord', across: .5, down: .41, zoom: 1.8, photo: CO119 + '2023/09/TaylorAlvord.jpg' },
    AA: { name: 'Allison Allen', across: .51, down: .41, zoom: 1.9, photo: CO119 + '2023/09/AllisonAllen.jpg' },
    EB: { name: 'Emily Bowman', across: .48, down: .39, zoom: 1.9, photo: CO119 + '2025/10/EmilyBowman2-1-e1761075338654.jpg' },
    ST: { name: 'Scott Taylor', across: .5, down: .31, zoom: 2, photo: CO119 + '2023/09/ScottTaylor-1-e1761138679732.jpg' },
    NW: { name: 'Nate Winne', across: .49, down: .41, zoom: 1.8, photo: CO119 + '2023/09/NathanWinne-COO.jpg' }
  };

  // The initials sit under the picture, so they show if a website ever moves it.
  function headshot(initials, attrs) {
    var person = PEOPLE[initials], picture = el('i', {});
    // Percentages that put the face in the middle of the circle once zoomed.
    var at = function (point) { return ((.5 - point * person.zoom) / (1 - person.zoom) * 100).toFixed(1) + '%'; };
    picture.style.setProperty('background-image', 'url("' + person.photo + '")');
    picture.style.setProperty('background-size', person.zoom * 100 + '%');
    picture.style.setProperty('background-position', at(person.across) + ' ' + at(person.down));
    return el('span', attrs, initials, picture);
  }

  // The account lead: their picture, or initials, with their name and role beside it.
  function leadChip(lead) {
    var typed = String(lead || '').trim();
    if (!typed) return null;
    var initials = typed.toUpperCase(), person = PEOPLE[initials], name = person ? person.name : typed;
    var words = typed.split(/\s+/);
    var short = (words.length > 1 ? words[0].charAt(0) + words[words.length - 1].charAt(0) : typed.slice(0, 2)).toUpperCase();
    var face = { class: 'face', 'aria-hidden': 'true' };
    return el('span', { class: 'lead-pill' },
      person ? headshot(initials, face) : el('span', face, short),
      el('span', { class: 'who' }, el('b', { text: name }), el('small', { text: 'Account Lead' })));
  }

  // Asked for once a visit. Without ClickUp, only the headshots are offered.
  var everyone = null;
  function everyoneInClickup() {
    if (!everyone) everyone = api('clickupPeople').catch(function () { everyone = null; return []; });
    return everyone;
  }

  // Choosing the lead: a headshot and a name for each person. It reads like any other form box.
  var pickers = 0;
  function leadPicker(lead) {
    var typed = String(lead || '').trim(), initials = typed.toUpperCase();
    var chosen = PEOPLE[initials] ? initials : typed;
    var choices = [''].concat(Object.keys(PEOPLE));
    if (choices.indexOf(chosen) < 0) choices.push(chosen); // someone without a headshot is not lost
    var name = 'lead-' + (pickers += 1), radios = [];
    var node = el('fieldset', { class: 'leads' }, el('legend', { text: 'Client lead' }), choices.map(function (value) {
      var radio = el('input', { type: 'radio', name: name, value: value, checked: value === chosen,
        onchange: function () { if (more) more.value = ''; } });
      radios.push(radio);
      return el('label', {}, radio,
        PEOPLE[value] ? headshot(value, { class: 'face', 'aria-hidden': 'true' }) : null,
        el('span', { text: PEOPLE[value] ? PEOPLE[value].name : value || 'No one' }));
    }));
    var more = el('select', { class: 'more-leads', 'aria-label': 'Someone else in ClickUp', onchange: function () {
      var picked = this.value;
      radios.forEach(function (radio) { radio.checked = !picked && radio.value === chosen; });
    } }, el('option', { value: '', text: 'Someone else in ClickUp' }));
    if (api) everyoneInClickup().then(function (people) {
      people.filter(function (p) { return !PEOPLE[p.initials] && p.name !== chosen; })
        .forEach(function (p) { more.appendChild(el('option', { value: p.name, text: p.name })); });
      if (more.children.length > 1) node.appendChild(more);
    });
    return { node: node, get value() {
      if (more.value) return more.value;
      var on = radios.filter(function (radio) { return radio.checked; })[0];
      return on ? on.value : '';
    } };
  }

  // Last contact is Jon's to watch on the projects Jon leads, or that nobody does.
  // Someone else's client talks to someone else, so Jon's inboxes would not know.
  function showsContact(p) {
    var lead = String(p.lead || '').trim().toUpperCase();
    return !lead || lead === 'JEK' || lead === PEOPLE.JEK.name.toUpperCase();
  }
  function contactNote(p) { return showsContact(p) ? kit.contactAge(p) : ''; }

  var WAITING_DAYS = 7;
  function dayOf(at) { return at ? new Date(at).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }) : ''; }
  function clientContact(p) {
    var all = data().contact;
    return all ? all.clients[String(p.client || '').trim().toLowerCase()] || { recent: [] } : null;
  }

  // Who needs to move next with this client. Until the first inbox check has run, the old note stands in.
  function contactTag(p) {
    if (!showsContact(p)) return null;
    var today = data().today, r = clientContact(p);
    var since = function (date) { return Math.max(0, kit.dayCount(date, today)); };
    var tag = function (text, tone, drawing, owe) { return { text: text, tone: tone || '', icon: drawing || 'mail', owe: !!owe }; };
    if (!r) {
      var old = p.lastContact ? since(p.lastContact) : 0;
      return tag(kit.contactAge(p), old > 30 ? 'hot' : old > 20 ? 'warm' : '');
    }
    var ago = function (n) { return n === 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago'; };
    var count = function (n) { return n + (n === 1 ? ' day' : ' days'); };
    var typed = p.lastContact || '';
    var unanswered = r.inAt && [r.outAt, r.metAt, r.clearedAt].every(function (at) { return !at || at < r.inAt; });
    if (unanswered && typed <= dayOf(r.inAt)) {
      var waited = since(dayOf(r.inAt));
      return tag('You owe a reply' + (waited ? ', ' + count(waited) : ''), 'hot', 'mail', true);
    }
    var latest = [['out', r.outAt], ['met', r.metAt], ['in', r.inAt]].filter(function (x) { return x[1]; })
      .sort(function (a, b) { return a[1] < b[1] ? 1 : -1; })[0];
    if (typed && (!latest || typed > dayOf(latest[1]))) return tag('Contacted ' + ago(since(typed)));
    if (!latest) return tag(r.canMatch ? 'No recent email' : 'Add client email');
    var days = since(dayOf(latest[1]));
    if (latest[0] === 'met') return tag('Met ' + ago(days));
    if (latest[0] === 'in') return tag('Heard from them ' + ago(days));
    if (days > WAITING_DAYS) return tag('Waiting on them, ' + count(days), 'warm', 'wait');
    var mine = (r.recent || []).some(function (e) { return e.kind === 'out' && e.at === r.outAt && e.who === 'You'; });
    return tag((mine ? 'You' : 'We') + ' emailed ' + ago(days));
  }

  function contactChip(p) {
    var tag = contactTag(p);
    return tag ? chip(tag.icon, tag.text, tag.tone) : null;
  }

  function chips(p, editShoot) {
    var today = data().today, shootDays = p.shootOn ? kit.dayCount(today, p.shootOn) : null;
    var waited = p.waitingSince ? kit.dayCount(p.waitingSince, today) : 0;
    return el('div', { class: 'chips' },
      !editShoot ? null : el('button', { type: 'button', class: 'chip' + (shootDays !== null && shootDays >= 0 && shootDays <= 7 ? ' hot' : ''), onclick: editShoot,
        'aria-label': 'Shoot date: ' + (p.shootOn || 'not set') + '. Change it' },
        icon('camera'), p.shootOn ? (shootDays < 0 ? 'Shot ' : 'Shoot ') + kit.shortDate(p.shootOn) : 'Set shoot date'),
      contactChip(p),
      p.deadline ? chip('due', 'Due ' + kit.shortDate(p.deadline), p.deadline < today ? 'hot' : '') : null,
      p.waiting ? chip('wait', 'Waiting on client' + (waited > 0 ? ' ' + waited + (waited === 1 ? ' day' : ' days') : ''), 'warm', function () {
        kit.change('saveProject', { id: p.id, waiting: false }, 'No longer waiting');
      }) : null,
      leadChip(p.lead));
  }

  // The priority page opens as cards. List view stays only for this visit.
  function viewChoice(storage) {
    var now = 'priority';
    var known = function (view) { return view === 'list' ? view : 'priority'; };
    try { now = known(storage.getItem('vd.view')); } catch (e) { /* no store */ }
    return {
      get: function () { return now; },
      set: function (view) {
        now = known(view);
        try { storage.setItem('vd.view', now); } catch (e) { /* no store */ }
      }
    };
  }

  function viewSwitch(now, pick) {
    var one = function (view, text, drawing) {
      return el('button', { type: 'button', 'aria-pressed': String(now === view), onclick: function () { if (now !== view) pick(view); } },
        icon(drawing), text);
    };
    return el('div', { class: 'views', role: 'group', 'aria-label': 'View' }, one('priority', 'Card view', 'wide'), one('list', 'List view', 'rows'));
  }

  function boardItems(p) {
    var all = mine(p);
    return {
      open: all.filter(function (d) { return d.at !== 'Delivered'; }),
      done: all.filter(function (d) { return d.at === 'Delivered'; })
    };
  }

  // Every unfinished deliverable of the running projects, in Jon's order. A project with nothing
  // left to list stands in for itself, so none goes missing. New ones join at the bottom.
  function priorityList(projects, order) {
    var out = [];
    projects.forEach(function (p) {
      if (p.stage === 'Delivered' || p.stage === 'Hold') return;
      var open = boardItems(p).open;
      if (!open.length) return out.push({ key: 'p:' + p.id, p: p, d: null });
      open.forEach(function (d) { out.push({ key: d.id, p: p, d: d }); });
    });
    var place = function (x) { var i = order.indexOf(x.key); return i < 0 ? order.length : i; };
    return out.map(function (x, i) { return { x: x, i: i }; })
      .sort(function (a, b) { return place(a.x) - place(b.x) || a.i - b.i; })
      .map(function (a) { return a.x; });
  }

  // The keys that moved trade places among themselves; the rest stay put. The sheet does the same.
  function mergeOrder(order, keys) {
    var all = order.concat(keys.filter(function (key) { return order.indexOf(key) < 0; })), next = 0;
    return all.map(function (key) { return keys.indexOf(key) < 0 ? key : keys[next++]; });
  }

  function priorityName(x) { return x.d ? label(x.d) + ', ' + x.p.client : kit.nameOf(x.p); }

  // One numbered card. The number is what you drag; so is the rest of the card.
  function ranked(x, number, found) {
    var handle = el('button', { type: 'button', class: 'number', title: 'Drag to change priority', text: String(number),
      'data-name': priorityName(x), 'aria-label': rankLabel(number, priorityName(x)) });
    var section = el('section', { class: 'card pri', id: 'card-' + x.key, 'data-project': x.p.id, 'data-flip': 'c:' + x.key },
      el('div', { class: 'rank' }, handle),
      el('div', {}, found ? kit.foundBox(x.p) : null,
        deliverables(x.p, false, function () { kit.redraw(); }, true, x.d ? x.d.id : '')));
    kit.sortPriority(handle, section);
    return section;
  }

  function rankLabel(number, name) { return 'Priority ' + number + ', ' + name + '. Drag, or use the up and down arrow keys.'; }

  // After a move, without drawing everything again, so the keyboard stays where it was.
  function renumber(group) {
    // The hidden cards of jobs with Company 119 are not numbered.
    var shown = Array.prototype.filter.call(group.querySelectorAll('.number'), function (handle) { return !handle.closest('.group.theirs'); });
    shown.forEach(function (handle, i) {
      handle.textContent = String(i + 1);
      handle.setAttribute('aria-label', rankLabel(i + 1, handle.getAttribute('data-name')));
    });
  }

  // Cards whose ClickUp task is with someone else go in the second list. cards come in priority order,
  // so one that comes back lands where it was.
  function splitWaiting(mine, theirs, cards) {
    var home = function (card) { return card.querySelector('.cu-waiting') ? theirs : mine; };
    if (!cards.some(function (card) { return card.parentNode !== home(card); })) return false;
    cards.forEach(function (card) { home(card).appendChild(card); });
    return true;
  }

  // With the client: sent for their review, so there is nothing for Jon to do until they answer.
  function onClientHold(x) {
    // Client review alone does not hold anything. A cut is held once it is marked sent, and anything can be marked waiting by hand.
    if (x.d) return x.d.clientWait === true || (x.d.at === 'External Review' && (x.d.review === 'clientSent' || (x.d.review === 'sent' && x.p.company !== 'C119'))) || HOLD_STATUS.indexOf(x.d.review) >= 0;
    return !!x.p.waiting;
  }

  // Held items, longest wait first (no date goes last), and the rest in their own order.
  function splitClientHold(list) {
    var hold = [], rest = [];
    list.forEach(function (x) { (onClientHold(x) ? hold : rest).push(x); });
    var since = function (x) { return (x.d && x.d.clientWait && x.d.clientSince) || x.p.waitingSince || '9999-99-99'; };
    hold = hold.map(function (x, i) { return { x: x, i: i }; })
      .sort(function (a, b) { return since(a.x) < since(b.x) ? -1 : since(a.x) > since(b.x) ? 1 : a.i - b.i; })
      .map(function (a) { return a.x; });
    return { hold: hold, rest: rest };
  }

  // Put aside until a later day. On the day itself it is back.
  function snoozed(x, today) { return !!(x.d && x.d.holdUntil && x.d.holdUntil > today); }

  // Held items, soonest back first, and the rest in their own order.
  function splitSnoozed(list, today) {
    var held = [], rest = [];
    list.forEach(function (x) { (snoozed(x, today) ? held : rest).push(x); });
    held = held.map(function (x, i) { return { x: x, i: i }; })
      .sort(function (a, b) { return a.x.d.holdUntil < b.x.d.holdUntil ? -1 : a.x.d.holdUntil > b.x.d.holdUntil ? 1 : a.i - b.i; })
      .map(function (a) { return a.x; });
    return { held: held, rest: rest };
  }

  function shortDay(date) {
    return new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  // A thin line for one put aside. It opens the project, where it can be brought back.
  function snoozeRow(x) {
    var name = priorityName(x);
    return el('a', { class: 'hold-row snooze', href: '#p/' + x.p.id, 'data-flip': 'c:' + x.key, title: name + '. On hold. Open it.' },
      el('i', { 'aria-hidden': 'true' }),
      el('b', { text: x.p.client || kit.nameOf(x.p) }, el('em', { text: label(x.d) })),
      el('span', { class: 'chip', text: 'Back ' + shortDay(x.d.holdUntil) }));
  }

  // The names in a card's "Assigned to A, B in ClickUp" note.
  function waitingNames(note) {
    var found = /^Assigned to (.+) in ClickUp$/.exec(note || '');
    return found ? found[1].split(', ') : [];
  }

  // One thin blue line for a job that is with someone else at Company 119. It opens the project.
  function theirsRow(x, names) {
    var what = x.d ? label(x.d) : '';
    var who = names.join(', ');
    return el('a', { class: 'theirs-row', href: '#p/' + x.p.id, 'data-flip': 'c:' + x.key, title: priorityName(x) + '. With ' + (who || 'someone at Company 119') + '. Open it.' },
      badge(x.p.company),
      el('b', { class: 't', text: x.d ? x.p.client || kit.nameOf(x.p) : kit.nameOf(x.p) }, what ? el('em', { text: what }) : null),
      el('span', { class: 'chip', text: who || 'Company 119' }));
  }

  // One thin card-style line for a job with the client. It opens the project, where the deliverable's buttons are.
  function holdRow(x) {
    var name = priorityName(x), from = (x.d && x.d.clientWait && x.d.clientSince) || x.p.waitingSince, waited = from ? kit.dayCount(from, data().today) : 0;
    var days = waited > 0 ? waited + (waited === 1 ? ' day' : ' days') : 'Waiting';
    var what = x.d ? label(x.d) : '';
    var paid = kit.billing && x.d && x.p.company === 'VD' ? kit.billing.note(x.d) : '';
    return el('a', { class: 'hold-row', href: '#p/' + x.p.id, 'data-flip': 'c:' + x.key, title: name + '. Waiting on the client. Open it.' },
      el('i', { 'aria-hidden': 'true' }),
      el('b', { text: x.d ? x.p.client || kit.nameOf(x.p) : kit.nameOf(x.p) }, what ? el('em', { text: what }) : null),
      paid ? el('small', { class: 'hold-paid', text: paid }) : null,
      el('button', { type: 'button', class: 'chip warm clear-wait', text: days, title: 'Not waiting on the client any more', onclick: function (event) {
        event.preventDefault(); event.stopPropagation();
        var d = x.d;
        if (d && d.clientWait) kit.change('setDeliverable', { id: d.id, clientWait: false }, 'No longer waiting');
        else if (d && HOLD_STATUS.concat(['sent', 'clientSent']).indexOf(d.review) >= 0) kit.change('setReview', { deliverableId: d.id, status: d.review === 'sent' || d.review === 'clientSent' ? 'ready' : 'usual' }, 'No longer waiting');
        else kit.change('saveProject', { id: x.p.id, waiting: false }, 'No longer waiting');
      } }));
  }

  function outside(url, text, kind, name) {
    if (!/^https?:\/\//i.test(url || '')) return null;
    return el('a', { class: kind || 'open-link', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': text + ' for ' + name, text: text });
  }
  function openLink(d, kind) { return outside(d.link, 'Open link', kind, label(d)); }
  function scriptLink(d, kind) { return hasScript(d) ? outside(d.scriptUrl, 'Open script', kind, label(d)) : null; }

  // A row in the list opens on a tap. A large card has its own buttons, so it does not.
  function tapToOpen(node, compact, open) {
    node.addEventListener('click', function (event) {
      if (compact() && !event.target.closest('a, button, input, select, textarea, label, summary, .editor')) open();
    });
  }

  function card(p) {
    var body = el('div', { class: 'info' });
    function editShoot() {
      if (body.querySelector('.editor')) return;
      var input = el('input', { type: 'date', value: p.shootOn, 'aria-label': 'Shoot date' });
      var box = el('div', { class: 'editor' }, el('span', { text: 'Shoot date' }), input,
        el('button', { type: 'button', class: 'primary', text: 'Save date', onclick: function () {
          kit.change('saveProject', { id: p.id, shootOn: input.value }, function (result) { return calendarText(result.calendar); });
        } }),
        el('button', { type: 'button', class: 'quiet', text: 'Cancel', onclick: function () { box.remove(); } }));
      body.insertBefore(box, body.querySelector('.deliver'));
      input.focus();
    }
    var name = kit.nameOf(p);
    [
      el('div', {},
        p.client && p.client !== name ? el('p', { class: 'client' }, icon('client'), p.client) : null,
        el('h3', {}, el('a', { href: '#p/' + p.id, text: name })),
        revisionTag(p)),
      stageBlock(p),
      chips(p, editShoot),
      kit.foundBox(p),
      deliverables(p, false, function (now) {
        var shown = document.getElementById('card-' + now.id);
        // Delivered or held projects move to another part of the wall.
        if (now.stage === 'Delivered' || now.stage === 'Hold') kit.redraw();
        else if (shown) {
          shown.querySelector('.progress').replaceWith(stageBlock(now));
          shown.querySelector('.rev').replaceWith(revisionTag(now));
        }
      }),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'quiet', text: 'Archive', 'aria-label': 'Archive ' + kit.nameOf(p), onclick: function () { kit.archive(p, true); } }),
        el('button', { type: 'button', text: 'Check for updates', onclick: function () { kit.check(p); } }),
        el('a', { class: 'button', href: '#p/' + p.id, text: 'Open client' }),
        emailButton(p))
    ].forEach(function (node) { if (node) body.appendChild(node); });

    var still = el('div', { class: 'still' });
    showPhoto(still, p.id);
    still.append(badge(p.company), photoButton(p, kit.redraw), mark(p));
    var whole = el('article', { class: 'card', id: 'card-' + p.id }, still, body);
    var open = function () { location.hash = '#p/' + p.id; };
    tapToOpen(whole, function () { return !!whole.closest('.wall.list') && !whole.querySelector('.found'); }, open);
    var grip = gripFor(name);
    body.appendChild(grip);
    kit.sortable(grip, whole);
    return whole;
  }

  // Without a recipient the email would arrive blank, so the project page comes first.
  function emailButton(p) {
    var email = data().emails[p.id];
    if (!email || !email.url) return el('a', { class: 'button primary', href: '#p/' + p.id, text: 'Pick account' });
    return p.emails ? kit.emailLink(email) : el('a', { class: 'button primary', href: '#p/' + p.id, text: 'Add client email' });
  }

  function gripFor(name) {
    return el('button', { type: 'button', class: 'grip', title: 'Drag to change priority',
      'aria-label': 'Move ' + name + '. Drag, or use the up and down arrow keys.' }, icon('grip'));
  }

  // The board: a header for each project, then a card for each deliverable.
  function board(p) {
    var name = kit.nameOf(p), grip = gripFor(name);
    var items = boardItems(p), total = items.open.length + items.done.length;
    var sub = [p.client !== name ? p.client : '', total ? items.done.length + ' of ' + total + ' delivered' : '', p.statusNote]
      .filter(Boolean).join('  |  ');
    var head = el('header', {}, grip,
      el('div', { class: 'title' }, el('h3', {}, el('a', { href: '#p/' + p.id, text: name })), el('span', { text: sub })),
      total ? projectSteps(p) : null,
      el('div', { class: 'do' }, el('button', { type: 'button', text: 'Check for updates', onclick: function () { kit.check(p); } }), emailButton(p)));
    var section = el('section', { class: 'card board', id: 'card-' + p.id }, head, kit.foundBox(p),
      deliverables(p, false, function () { kit.redraw(); }, true));
    kit.sortable(grip, section);
    return section;
  }

  // ---------- Banner ----------

  function hero(list, actions, heading) {
    var today = data().today;
    var first = shoots(list)[0], next = first && first.p;
    var long = function (date, options) { return new Date(date + 'T12:00:00').toLocaleDateString('en-US', options); };
    var words;
    if (next) {
      var days = kit.dayCount(today, first.date);
      words = [
        el('p', { class: 'when', text: 'Up next. Shoot ' + (days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days') + ', ' + long(first.date, { weekday: 'short', month: 'short', day: 'numeric' }) }),
        el('h1', {}, el('a', { href: '#p/' + next.id, text: first.name })),
        next.client !== kit.nameOf(next) ? el('p', { class: 'who', text: next.client }) : null
      ];
    } else {
      words = [el('p', { class: 'when', text: long(today, { weekday: 'long', month: 'long', day: 'numeric' }) }), el('h1', { text: heading || 'Deliverables' })];
    }
    var box = el('div', { class: 'hero' }, el('div', {}, words), actions ? el('div', { class: 'band-actions' }, actions) : null);
    paint(box, '');
    box.style.setProperty('--stock', 'url("' + STOCK + '")');
    if (next) showPhoto(box, next.id);
    return box;
  }

  function namesOf(x) { return String((x && x.alsoClients) || '').split('\n').filter(Boolean); }

  // A list of the clients not on it yet. Picking one adds it.
  function addClient(taken, name, onPick) {
    var have = taken.map(function (n) { return String(n).trim().toLowerCase(); }), found = [];
    data().projects.concat(data().prospects).forEach(function (x) {
      var key = String(x.client || '').trim().toLowerCase();
      if (key && have.indexOf(key) < 0) { have.push(key); found.push(x.client); }
    });
    found.sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
    var list = el('select', { class: 'place-pick add-client', 'aria-label': name },
      [el('option', { value: '', text: 'Add a client' })].concat(found.map(function (c) { return el('option', { value: c, text: c }); })));
    list.onchange = function () { if (list.value) { list.disabled = true; onPick(list.value); } };
    return list;
  }

  // The other clients on a whole project, on the client and project pages.
  function projectClients(job) {
    var names = namesOf(job);
    var set = function (next) { kit.change('setAlsoClients', { projectId: job.id, clients: next }, 'Saved', kit.redraw); };
    return el('div', { class: 'project-clients' },
      names.map(function (name) {
        return el('span', { class: 'also' }, el('a', { class: 'place-name', href: kit.clientHash({ client: name }), text: name }),
          el('button', { type: 'button', class: 'take-off', text: '×', title: 'Take ' + name + ' off', 'aria-label': 'Take ' + name + ' off this project',
            onclick: function () { set(names.filter(function (n) { return n !== name; })); } }));
      }),
      addClient([job.client].concat(names), 'Add a client to this project', function (name) { set(names.concat(name)); }),
      el('p', { class: 'note', text: 'They see this project on their page. It stays billed to ' + job.client + '.' }));
  }

  return { projectClients: projectClients, card: card, hero: hero, mark: mark, kind: kind, badge: badge, icon: icon, label: label, deliverables: deliverables, clickupState: clickupState,
    board: board, boardItems: boardItems, priorityList: priorityList, mergeOrder: mergeOrder, ranked: ranked, renumber: renumber, splitWaiting: splitWaiting, onClientHold: onClientHold, splitClientHold: splitClientHold, snoozed: snoozed, splitSnoozed: splitSnoozed, snoozeRow: snoozeRow, holdRow: holdRow, theirsRow: theirsRow, waitingNames: waitingNames, contactNote: contactNote, showsContact: showsContact, contactTag: contactTag, contactChip: contactChip, clientContact: clientContact, dayOf: dayOf, projectStep: projectStep, projectSteps: projectSteps, stepSave: stepSave,
    shootSave: shootSave, calendarText: calendarText, deliverableBar: deliverableBar, reviewChip: reviewChip, reviewMenu: reviewMenu, moveProject: moveProject,
    tapToOpen: tapToOpen, viewChoice: viewChoice, viewSwitch: viewSwitch, leadChip: leadChip, leadPicker: leadPicker, photoButton: photoButton, showPhoto: showPhoto, fetchPhotos: fetchPhotos,
    projectPhases: projectPhases, stageName: stageName, confirmMove: confirmMove, shoots: shoots };
};
