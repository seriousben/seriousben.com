(function () {
  // ---- theme toggle (same behaviour as the blog) ----
  var html = document.documentElement;
  var toggle = document.getElementById('theme-toggle');
  var systemQuery = window.matchMedia('(prefers-color-scheme: dark)');
  function effectiveTheme(mode) { return mode === 'auto' ? (systemQuery.matches ? 'dark' : 'light') : mode; }
  function applyTheme(mode) {
    html.setAttribute('data-theme', effectiveTheme(mode));
    html.setAttribute('data-theme-mode', mode);
  }
  var mode = localStorage.getItem('theme') || 'auto';
  if (toggle) toggle.addEventListener('click', function () {
    var modes = ['auto', 'light', 'dark'];
    mode = modes[(modes.indexOf(mode) + 1) % modes.length];
    localStorage.setItem('theme', mode);
    applyTheme(mode);
  });
  systemQuery.addEventListener('change', function () { if (mode === 'auto') applyTheme('auto'); });

  // ---- the exchange demo ----
  var MODES = {
    imp: {
      req: 'POST /token\ngrant_type=urn:ietf:params:oauth:grant-type:token-exchange\nsubject_token=<alice token>\nsubject_token_type=urn:ietf:params:oauth:token-type:access_token\nresource=https://api.example.com/orders',
      iss: '{\n  "sub": "alice",\n  "aud": "https://api.example.com/orders",\n  "client_id": "orders-dashboard",\n  "scope": "orders.read"\n}',
      note: 'Only a subject token: impersonation. There is no act claim, so the token does not say that a client acted for Alice.'
    },
    del: {
      req: 'POST /token\ngrant_type=urn:ietf:params:oauth:grant-type:token-exchange\nsubject_token=<alice token>\nsubject_token_type=urn:ietf:params:oauth:token-type:access_token\nactor_token=<token for agent-7>\nactor_token_type=urn:ietf:params:oauth:token-type:jwt\nresource=https://api.example.com/orders',
      iss: '{\n  "sub": "alice",\n  "act": { "sub": "agent-7" },\n  "aud": "https://api.example.com/orders",\n  "client_id": "orders-dashboard",\n  "scope": "orders.read"\n}',
      note: 'Both tokens: delegation. The token is composite: alice is the subject, agent-7 is the actor, and the requesting client is still client_id.'
    }
  };
  var reqEl = document.getElementById('req');
  var issEl = document.getElementById('iss');
  var noteEl = document.getElementById('mode-note');
  function setMode(m) {
    reqEl.textContent = MODES[m].req;
    issEl.textContent = MODES[m].iss;
    noteEl.textContent = MODES[m].note;
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('active', b.dataset.mode === m); });
  }
  document.querySelectorAll('.tab').forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.dataset.mode); });
  });
  setMode('imp');

  // ---- quiz ----
  var QUIZ = [
    { id: 'q1', prompt: 'The client sends only a subject_token. What does the issued token contain?',
      options: ['sub = alice, act = the client', 'sub = alice, no act claim', 'sub = the client, act = alice'], answer: 1,
      why: 'Only a subject token is impersonation: the token has the subject and no act claim.' },
    { id: 'q2', prompt: 'When both tokens are sent, what does the act claim name?',
      options: ['The client that requested the exchange', 'The party acting for the subject', 'The user who signed in'], answer: 1,
      why: 'act names the acting party. The requesting client is client_id, a separate claim.' },
    { id: 'q3', prompt: 'What is client_id in the issued token?',
      options: ['The OAuth client that requested the token', 'The actor', 'The subject user id'], answer: 0,
      why: 'client_id is the client that requested the token; it is not the actor.' },
    { id: 'q4', prompt: 'What is the may_act claim for?',
      options: ['It lists claims the actor must carry', 'It says which party may become the actor for this subject', 'It marks the token as self-acting'], answer: 1,
      why: 'may_act says one party is authorized to become the actor and act on behalf of the subject.' },
    { id: 'q5', prompt: 'A token has act { sub: service-a, act: { sub: service-b } }. Which actor counts for access control?',
      options: ['service-b, the first actor', 'Both actors', 'service-a, the outermost act'], answer: 2,
      why: 'The outermost act is the current actor; nested acts are history only.' }
  ];
  var QKEY = 'te-quiz-token-exchange';
  var qstate = {};
  try { qstate = JSON.parse(localStorage.getItem(QKEY) || '{}') || {}; } catch (e) { qstate = {}; }
  function qsave() { try { localStorage.setItem(QKEY, JSON.stringify(qstate)); } catch (e) {} }

  var quizEl = document.getElementById('quiz');
  var progEl = document.getElementById('progress');
  function countDone() { return QUIZ.filter(function (q) { return qstate[q.id] === 1; }).length; }
  function renderProgress() {
    var n = countDone();
    progEl.textContent = n + ' of ' + QUIZ.length + ' answered right' + (n === QUIZ.length ? ' — absorbed.' : '');
  }
  QUIZ.forEach(function (q, qi) {
    var box = document.createElement('div');
    box.className = 'q';
    box.id = 'box-' + q.id;

    var num = document.createElement('div');
    num.className = 'q-num';
    num.textContent = 'Question ' + (qi + 1) + ' of ' + QUIZ.length;
    box.appendChild(num);

    var p = document.createElement('div');
    p.className = 'q-prompt';
    p.textContent = q.prompt;
    box.appendChild(p);

    var expl = document.createElement('div');
    expl.className = 'q-expl';
    expl.textContent = q.why;
    box.appendChild(expl);

    var sel = qstate[q.id + '_sel'];
    if (typeof sel !== 'number' || sel < 0 || sel >= q.options.length) sel = undefined;
    var buttons = [];

    function paint() {
      buttons.forEach(function (b, i) {
        var chosen = sel === i;
        b.classList.toggle('correct', chosen && i === q.answer);
        b.classList.toggle('wrong', chosen && i !== q.answer);
        b.setAttribute('aria-pressed', chosen ? 'true' : 'false');
      });
      box.classList.toggle('correct', sel === q.answer);
      box.classList.toggle('wrong', sel !== undefined && sel !== q.answer);
      box.classList.toggle('done', sel !== undefined);
      if (sel === q.answer) { qstate[q.id] = 1; }
      else if (sel === undefined) { delete qstate[q.id]; }
      else { qstate[q.id] = 0; }
      qstate[q.id + '_sel'] = sel;
      qsave();
      renderProgress();
    }

    q.options.forEach(function (text, i) {
      var b = document.createElement('button');
      b.className = 'q-opt';
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', function () {
        sel = (sel === i) ? undefined : i;
        paint();
      });
      buttons.push(b);
      box.appendChild(b);
    });

    paint();
    quizEl.appendChild(box);
  });
  renderProgress();

  // ---- annotations ----
  var AKEY = 'te-annotations-token-exchange';
  var annotations = [];
  try { annotations = JSON.parse(localStorage.getItem(AKEY) || '[]') || []; } catch (e) { annotations = []; }
  function asave() { try { localStorage.setItem(AKEY, JSON.stringify(annotations)); } catch (e) {} }

  var article = document.getElementById('article');
  var selBtn = document.getElementById('sel-btn');
  var annotator = document.getElementById('annotator');
  var quoteEl = document.getElementById('annotator-quote');
  var noteInput = document.getElementById('annotator-note');
  var blogwide = document.getElementById('annotator-blogwide');
  var notesList = document.getElementById('notes-list');
  var copyStatus = document.getElementById('copy-status');
  var lastSelection = '';

  function inArticle(node) {
    var el = node && node.nodeType === 3 ? node.parentNode : node;
    return el && article.contains(el);
  }

  document.addEventListener('selectionchange', function () {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      setTimeout(function () { if (annotator.hidden) selBtn.hidden = true; }, 150);
      return;
    }
    var range = sel.getRangeAt(0);
    if (!inArticle(range.commonAncestorContainer)) { selBtn.hidden = true; return; }
    var text = sel.toString().trim();
    if (text.length < 2) { selBtn.hidden = true; return; }
    lastSelection = text;
    selBtn.hidden = false;
  });

  function openAnnotator() {
    if (!annotator.hidden) return;
    var sel = window.getSelection();
    var t = '';
    try {
      if (sel && !sel.isCollapsed) t = sel.toString().trim();
    } catch (e) {}
    if (t) lastSelection = t;
    if (!lastSelection) return;
    selBtn.hidden = true;
    quoteEl.textContent = lastSelection;
    noteInput.value = '';
    blogwide.checked = false;
    annotator.hidden = false;
    noteInput.focus();
  }

  // pointerdown fires before a touch tap collapses the selection; preventDefault keeps the text selected
  if (window.PointerEvent) {
    selBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); openAnnotator(); });
  } else {
    selBtn.addEventListener('touchstart', function (e) { e.preventDefault(); openAnnotator(); }, { passive: false });
    selBtn.addEventListener('mousedown', function (e) { e.preventDefault(); openAnnotator(); });
  }
  selBtn.addEventListener('click', function (e) {
    // keyboard activation or a browser that sends click without pointer events
    if (annotator.hidden) openAnnotator();
  });
  // keep the last text even if a tap collapses the selection before pointerdown
  selBtn.addEventListener('touchstart', function () {
    var sel = window.getSelection();
    try { if (sel && !sel.isCollapsed) { var t = sel.toString().trim(); if (t) lastSelection = t; } } catch (err) {}
  }, { passive: true });

  document.getElementById('annotator-cancel').addEventListener('click', function () {
    annotator.hidden = true;
  });
  document.getElementById('annotator-save').addEventListener('click', function () {
    var quote = quoteEl.textContent.trim();
    if (!quote) { annotator.hidden = true; return; }
    annotations.push({ quote: quote, note: noteInput.value.trim(), blogwide: blogwide.checked });
    asave();
    renderNotes();
    annotator.hidden = true;
  });

  function quoteBlock(text) {
    var bq = document.createElement('blockquote');
    bq.textContent = text;
    return bq;
  }

  function renderNotes() {
    notesList.innerHTML = '';
    annotations.forEach(function (a, index) {
      var li = document.createElement('li');
      li.appendChild(quoteBlock(a.quote));
      if (a.note) {
        var p = document.createElement('p');
        p.className = 'note-text';
        p.textContent = a.note;
        li.appendChild(p);
      }
      if (a.blogwide) {
        var f = document.createElement('span');
        f.className = 'note-flag';
        f.textContent = 'could apply to the whole blog';
        li.appendChild(f);
      }
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'note-remove';
      rm.textContent = 'remove';
      rm.addEventListener('click', function () {
        annotations.splice(index, 1);
        asave();
        renderNotes();
      });
      li.appendChild(rm);
      notesList.appendChild(li);
    });
    if (!annotations.length) {
      var empty = document.createElement('li');
      empty.className = 'note';
      empty.textContent = 'No notes yet.';
      notesList.appendChild(empty);
    }
  }

  function lines(text) { return String(text).split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean); }

  function buildPrompt() {
    var out = [];
    out.push('I am reading "Token Exchange" at https://seriousben.com/learning/token-exchange/');
    out.push('');
    out.push('Below are parts of the page I quoted, with my notes or questions. For each one: go deeper, check my understanding, and tell me what the page could explain more clearly.');
    out.push('');
    var n = 0;
    annotations.forEach(function (a) {
      if (a.blogwide) return;
      n += 1;
      out.push(n + '.');
      lines(a.quote).forEach(function (l) { out.push('> ' + l); });
      out.push('My note: ' + (a.note || '(no note, just a quote I want explained)'));
      out.push('');
    });
    var wide = annotations.filter(function (a) { return a.blogwide; });
    if (wide.length) {
      out.push('Comments that could apply to the whole blog, not just this page:');
      wide.forEach(function (a) {
        lines(a.quote).forEach(function (l) { out.push('> ' + l); });
        out.push('My note: ' + (a.note || '(no note)'));
        out.push('');
      });
      out.push('Say what you would change across the blog as a whole, and why.');
      out.push('');
    }
    out.push('Also mention anything in my notes that could apply to the whole blog, not only this page.');
    return out.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return false; });
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Promise.resolve(ok);
    } catch (e) { return Promise.resolve(false); }
  }

  document.getElementById('copy-prompt').addEventListener('click', function () {
    if (!annotations.length) { copyStatus.textContent = 'Nothing to copy yet. Select text and press Annotate first.'; return; }
    copyText(buildPrompt()).then(function (ok) {
      copyStatus.textContent = ok ? 'Copied. Paste it into your LLM.' : 'Copy failed; select the text below and copy it.';
      if (!ok) {
        var ta = document.createElement('textarea');
        ta.value = buildPrompt();
        ta.rows = 10;
        ta.style.width = '100%';
        copyStatus.parentNode.insertBefore(ta, copyStatus.nextSibling);
        ta.focus(); ta.select();
      }
    });
  });
  document.getElementById('clear-notes').addEventListener('click', function () {
    if (!annotations.length) return;
    annotations = [];
    asave();
    renderNotes();
    copyStatus.textContent = 'Notes cleared.';
  });

  renderNotes();
})();
