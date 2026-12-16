// Start script: the request Jon pastes into ChatGPT, and reading the answer he pastes back.
window.VDScript = (function () {
  var ASK = 'Reply with one code block and nothing else, in exactly this shape.';
  var END = 'End with this section:', CLOSING = 'CLOSING TEXT: the closing line or call to action';
  var SHAPE = {
    VD: [ASK, 'One section for each scene, with a line of three dashes between sections:',
      'SPEAKER: who is heard (Voiceover, or a name)', 'the spoken lines', 'VISUAL: what we see', '---',
      END, CLOSING, 'VISUAL: the closing card'],
    VD_SPOKEN: ['Write only the words that are spoken. No visuals, shot descriptions or stage directions.', ASK,
      'One section for each part, with a line of three dashes between sections:',
      'SPEAKER: who is heard (Voiceover, or a name)', 'the spoken lines', '---', END, CLOSING],
    C119: ['Reply with one code block and nothing else, in exactly this shape.',
      'SCRIPT', 'the voiceover lines', '[Name, on camera]: short highlights of interview clips',
      '[Closing card, text on screen: logo and call to action]', 'INTERVIEW QUESTIONS',
      'five questions to send the people on camera, one per line']
  };

  var TONES = ['Warm', 'Confident', 'Energetic', 'Plain', 'Friendly', 'Inspiring', 'Heartfelt', 'Playful', 'Bold',
    'Professional', 'Calm', 'Cinematic', 'Documentary', 'Conversational', 'Proud', 'Hopeful', 'Funny', 'Urgent'];

  // The ticked tones, then anything typed in.
  function tone(picked, custom) {
    return picked.concat(String(custom || '').trim() || []).join(', ');
  }

  function prompt(brief, form) {
    var out = ['Write a video script.', '',
      'Client: ' + brief.client, 'Project: ' + brief.project,
      'Video: ' + brief.name + (brief.shape ? ', ' + brief.shape : '')];
    [['Length', form.length], ['Client website', form.website], ['Main message', form.message],
      ['Theme', form.theme], ['Tone', form.tone]].forEach(function (pair) {
      if (pair[1]) out.push(pair[0] + ': ' + pair[1]);
    });
    if (form.notes && brief.notes.length) {
      out.push('', 'Kickoff meeting notes:');
      brief.notes.forEach(function (note) { out.push('- ' + note[0] + ': ' + note[1]); });
    }
    if (form.ideas) out.push('', 'Ideas to make it stand out. Work these in:', form.ideas);
    if (form.transcript && brief.transcript) out.push('', 'Meeting transcript:', brief.transcript);
    out.push('', 'How it should sound:', brief.voice, '',
      'Keep it to the length above, at about 130 spoken words a minute.',
      'Use only the facts given here. Mark anything missing as [to confirm]. Do not use em dashes.', '');
    return out.concat(SHAPE[brief.company === 'C119' ? 'C119' : form.visuals ? 'VD' : 'VD_SPOKEN']).join('\n');
  }

  // The code block if there is one, without the bold and heading marks ChatGPT likes.
  function cleaned(answer) {
    var text = String(answer || '').replace(/\r/g, '');
    var block = /```[a-z]*\n([\s\S]*?)```/i.exec(text);
    return (block ? block[1] : text).replace(/\*\*/g, '').replace(/^#+\s*/gm, '');
  }

  function joined(lines) { return lines.join('\n').trim(); }

  function scenes(text) {
    var out = [], closing = null, now = null, into = 'audio';
    text.split('\n').forEach(function (line) {
      var found;
      if ((found = /^\s*SPEAKER\s*:\s*(.*)$/i.exec(line))) {
        now = { speaker: found[1].trim(), audio: [], visual: [] };
        out.push(now);
        into = 'audio';
      } else if ((found = /^\s*CLOSING(?: TEXT)?\s*:\s*(.*)$/i.exec(line))) {
        now = closing = { audio: [found[1]], visual: [] };
        into = 'audio';
      } else if (now && (found = /^\s*VISUAL(?: ?\/ ?ACTION)?\s*:\s*(.*)$/i.exec(line))) {
        into = 'visual';
        now.visual.push(found[1]);
      } else if (now && !/^\s*-{3,}\s*$/.test(line)) {
        now[into].push(line.replace(/^\s*AUDIO\s*:\s*/i, ''));
      }
    });
    var done = out.map(function (s) { return { speaker: s.speaker || 'Speaker', audio: joined(s.audio), visual: joined(s.visual) }; })
      .filter(function (s) { return s.audio || s.visual; });
    if (!done.length) return null;
    return { scenes: done, closing: closing ? { audio: joined(closing.audio), visual: joined(closing.visual) } : null };
  }

  function voiceover(text) {
    var found = /(?:^|\n)\s*SCRIPT\s*:?\s*\n([\s\S]*)$/i.exec(text);
    if (!found) return null;
    var parts = found[1].split(/\n\s*INTERVIEW QUESTIONS\s*:?\s*(?:\n|$)/i);
    var questions = String(parts[1] || '').split('\n')
      .map(function (q) { return q.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim(); }).filter(Boolean);
    return parts[0].trim() ? { script: parts[0].trim(), questions: questions } : null;
  }

  // null when the answer is not a script in the asked shape.
  function parse(company, answer) {
    return (company === 'C119' ? voiceover : scenes)(cleaned(answer));
  }

  return { TONES: TONES, tone: tone, prompt: prompt, parse: parse };
})();
