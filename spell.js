// Fix spelling, using LanguageTool's free service. Only the words in the box are sent to it.
window.VDSpell = (function () {
  var URL_CHECK = 'https://api.languagetool.org/v2/check';
  var BUSY = 'The spelling service is busy. Try again in a minute.';
  var FAILED = 'The spelling service did not answer. Your comment is unchanged.';

  // @mentions, tags, email addresses and web links are not spelling.
  function isAddress(text, at) {
    var start = text.slice(0, at).search(/\S*$/);
    var chunk = text.slice(start).split(/\s/)[0];
    return /^[@#]|@|:\/\/|^www\.|\w\.(com|org|net|co|io)\b/i.test(chunk);
  }

  function startsSentence(text, at) {
    var before = text.slice(0, at);
    return !before.trim() || /[.!?]\s+$|\n\s*$/.test(before);
  }

  // protect: names it must not "correct", such as the client's.
  function apply(text, matches, protect) {
    var known = (protect || []).join(' ').toLowerCase().split(/[^a-z0-9']+/);
    var out = text, done = text.length;
    // From the end, so a change never moves the places still to be changed.
    matches.slice().sort(function (a, b) { return b.offset - a.offset; }).forEach(function (m) {
      var end = m.offset + m.length, kind = m.rule && m.rule.issueType;
      if (!m.replacements.length || kind === 'style' || end > done || isAddress(text, m.offset)) return;
      var wrong = text.slice(m.offset, end);
      if (kind === 'misspelling') {
        if (known.indexOf(wrong.toLowerCase()) >= 0) return;
        // A capital in the middle of a sentence is most likely a name.
        if (/^[A-Z]/.test(wrong) && !startsSentence(text, m.offset)) return;
      }
      out = out.slice(0, m.offset) + m.replacements[0].value + out.slice(end);
      done = m.offset;
    });
    return out;
  }

  function fix(text, protect, fetch) {
    return fetch(URL_CHECK, { method: 'POST', body: new URLSearchParams({ text: text, language: 'en-US' }) })
      .then(function (response) {
        if (!response.ok) throw new Error(response.status === 429 ? BUSY : FAILED);
        return response.json();
      })
      .then(function (found) { return apply(text, found.matches || [], protect); })
      .catch(function (error) { throw new Error(error.message === BUSY ? BUSY : FAILED); });
  }

  return { apply: apply, fix: fix };
})();
