// The comment pill on a connected deliverable: who commented last and how many there are.
// A click shows them all, oldest first, with a box to add a comment of your own.
window.VDComments = function (kit) {
  var el = kit.el;
  var known = {}, wanted = {}, timer = null;
  var FRESH = 5 * 60 * 1000;
  var memory = {};
  // Which comments have been opened is remembered on this device. The demo forgets.
  var store = kit.mock
    ? { getItem: function (k) { return memory[k] || null; }, setItem: function (k, v) { memory[k] = v; } }
    : window.localStorage;

  function unread(id, latest) {
    return !latest.mine && latest.at > Number(store.getItem('vd.seen.' + id) || 0);
  }

  function when(at) {
    var mins = Math.round((Date.now() - at) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + ' min ago';
    if (mins < 24 * 60) return Math.round(mins / 60) + (mins < 90 ? ' hour ago' : ' hours ago');
    return new Date(at).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });
  }

  // A comment's words, with each web address made into a link that opens in a new tab.
  // Built from text and link nodes, never from markup, so nothing typed can run.
  function linked(text) {
    var out = [], last = 0, found;
    var web = /https?:\/\/[^\s<>"']+/gi;
    while ((found = web.exec(text))) {
      var url = found[0].replace(/[.,;:!?)\]]+$/, '');
      if (found.index > last) out.push(text.slice(last, found.index));
      out.push(el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', text: url }));
      last = found.index + url.length;
      web.lastIndex = last;
    }
    if (last < text.length || !out.length) out.push(text.slice(last));
    return out;
  }

  // Their ClickUp picture, or their initials when there is none.
  function face(c) {
    var circle = el('span', { class: 'cu-face', 'aria-hidden': 'true' },
      c.initials || c.who.split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase());
    if (/^#[0-9a-f]{3,8}$/i.test(c.color)) circle.style.background = c.color;
    if (c.photo) {
      var picture = el('img', { src: c.photo, alt: '', referrerpolicy: 'no-referrer' });
      picture.onerror = function () { picture.remove(); };
      circle.appendChild(picture);
    }
    return circle;
  }

  // Said in words: the task is with someone at Company 119, not with Jon.
  function paintWaiting(holder, found) {
    var names = (found && found.waitingOn) || [];
    if (!names.length) return holder.replaceChildren();
    holder.replaceChildren(el('em', { class: 'cu-waiting', title: 'Assigned to ' + names.join(', ') + ' in ClickUp',
      text: 'Waiting on Company 119 (' + names.join(', ') + ')' }));
  }

  function paint(holder) {
    var id = holder.getAttribute('data-task'), found = known[id] && known[id].data;
    if (holder.getAttribute('data-waiting')) return paintWaiting(holder, found);
    if (!found || !found.count) { holder.replaceChildren(); return; }
    var latest = found.latest, fresh = unread(id, latest);
    var said = found.count + (found.count === 1 ? ' comment' : ' comments') + ', latest from ' + latest.who + (fresh ? ', new' : '');
    holder.replaceChildren(el('button', {
      type: 'button', class: 'cu-pill' + (fresh ? ' new' : ''), 'aria-label': said, title: said,
      onclick: function (event) { event.stopPropagation(); open(id, holder.getAttribute('data-name')); }
    }, face(latest), kit.icon('comment'), el('span', { text: String(found.count) })));
  }

  function paintAll(id) {
    Array.prototype.forEach.call(document.querySelectorAll('.cu-talk[data-task="' + id + '"], .cu-wait[data-task="' + id + '"]'), paint);
  }

  // Every card on the page asks at once, so they go to ClickUp as one request.
  function load() {
    timer = null;
    var ids = Object.keys(wanted);
    wanted = {};
    if (!ids.length) return;
    ids.forEach(function (id) { known[id] = { data: known[id] && known[id].data, at: Date.now() }; });
    kit.api('clickupComments', { taskIds: ids }).then(function (result) {
      ids.forEach(function (id) {
        known[id] = { data: result[id], at: Date.now() };
        paintAll(id);
      });
      if (kit.waitingChanged) kit.waitingChanged();
    }).catch(function () {
      // Try again the next time the page is drawn.
      ids.forEach(function (id) { if (known[id]) known[id].at = 0; });
    });
  }

  function want(id) {
    if (known[id] && Date.now() - known[id].at < FRESH) return;
    wanted[id] = true;
    if (!timer) timer = setTimeout(load, 50);
  }

  function pill(d) {
    var holder = el('span', { class: 'cu-talk', 'data-task': d.clickupTaskId, 'data-name': d.name });
    paint(holder);
    want(d.clickupTaskId);
    return holder;
  }

  function waiting(d) {
    var holder = el('span', { class: 'cu-wait', 'data-task': d.clickupTaskId, 'data-waiting': 'yes' });
    paint(holder);
    want(d.clickupTaskId);
    return holder;
  }

  // The box under the thread. What is typed goes to ClickUp as one comment, with one person tagged if asked.
  var everyone = null;
  function composer(id, name, posted) {
    var words = el('textarea', { 'aria-label': 'Your comment', placeholder: 'Add a comment' });
    var who = el('select', { 'aria-label': 'Tag someone' }, el('option', { value: '', text: 'No one' }));
    var chip = el('span', { class: 'cu-at', hidden: true });
    var note = el('span', { class: 'cu-hint', hidden: true, text: 'will be notified' });
    var problem = el('p', { class: 'problem', role: 'alert', hidden: true });
    var send = el('button', { type: 'button', class: 'primary', text: 'Send to ClickUp' });
    var node = el('div', { class: 'cu-compose' }, words,
      el('div', { class: 'cu-row' }, el('label', {}, 'Tag ', who), chip, note), problem,
      el('div', { class: 'cu-row' }, el('span', { class: 'cu-grow' }), el('span', { class: 'cu-hint', text: 'Ctrl+Enter sends' }), send));
    // Their names come from ClickUp. Without them the box still works, untagged.
    if (!everyone) everyone = kit.api('clickupPeople').catch(function () { everyone = null; return []; });
    everyone.then(function (people) {
      people.forEach(function (p) { who.appendChild(el('option', { value: p.id, text: p.name })); });
    });
    who.onchange = function () {
      var picked = who.value ? who.options[who.selectedIndex].text : '';
      chip.textContent = picked ? '@' + picked : '';
      chip.hidden = note.hidden = !picked;
    };
    function submit() {
      var text = words.value.trim();
      problem.hidden = true;
      if (!text) { problem.textContent = 'Write a comment first.'; problem.hidden = false; return; }
      send.disabled = true;
      send.textContent = 'Sending';
      kit.api('clickupComment', { taskId: id, comment: text, tagId: who.value }).then(function () {
        words.value = '';
        words.dispatchEvent(new Event('input', { bubbles: true }));
        posted();
      }).catch(function (error) {
        problem.textContent = error.message;
        problem.hidden = false;
      }).then(function () { send.disabled = false; send.textContent = 'Send to ClickUp'; });
    }
    send.onclick = submit;
    words.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); submit(); }
    });
    if (kit.fixSpelling) kit.fixSpelling({ form: node, save: send, problem: problem }, function () { return words; }, [name]);
    return node;
  }

  function open(id, name) {
    var body = el('div', { class: 'cu-thread' }, el('p', { class: 'note', role: 'status', text: 'Loading comments' }));
    var shut = function () { box.remove(); };
    var write = composer(id, name, function () { look(); changed(id); });
    var box = el('dialog', { class: 'sheet-window', 'aria-label': 'Comments on ' + name, onclose: shut },
      el('h2', { text: 'Comments: ' + name }), body, write,
      el('div', { class: 'cu-thread-foot' },
        el('a', { href: 'https://app.clickup.com/t/' + encodeURIComponent(id), target: '_blank', rel: 'noopener noreferrer', text: 'Open in ClickUp' }),
        el('button', { type: 'button', text: 'Close', onclick: shut })));
    document.body.appendChild(box);
    box.showModal();

    function look() {
      kit.api('clickupThread', { taskId: id }).then(function (result) {
        var list = result.comments; // newest first
        // Shown oldest first, like a conversation, with the newest at the bottom in view.
        body.replaceChildren.apply(body, list.length ? list.slice().reverse().map(function (c) {
          return el('div', { class: 'cu-remark' + (c.reply ? ' reply' : '') }, face(c),
            el('div', {},
              el('p', { class: 'cu-by' }, el('strong', { text: c.who }), ' ' + when(c.at) + (c.reply ? ', reply' : '')),
              el('p', { class: 'cu-words' }, c.text ? linked(c.text) : '(no text, open it in ClickUp)')));
        }) : [el('p', { class: 'note', text: 'No comments yet.' })]);
        body.scrollTop = body.scrollHeight;
        var before = known[id] && known[id].data;
        known[id] = { data: { count: list.length, latest: list[0] || null, waitingOn: before && before.waitingOn }, at: Date.now() };
        if (list.length) store.setItem('vd.seen.' + id, String(list[0].at));
        paintAll(id);
      }).catch(function (error) {
        body.replaceChildren(el('p', { class: 'problem', text: error.message }),
          el('button', { type: 'button', text: 'Try again', onclick: look }));
      });
    }
    look();
  }

  // After the dashboard posts a comment, the count is read again.
  function changed(id) {
    if (known[id]) known[id].at = 0;
    want(id);
  }

  return { pill: pill, waiting: waiting, changed: changed, linked: linked };
};
