(function () {
  var html = document.documentElement;
  var toggle = document.getElementById('theme-toggle');
  var q = window.matchMedia('(prefers-color-scheme: dark)');
  function resolve(m) { return m === 'auto' ? (q.matches ? 'dark' : 'light') : m; }
  function apply(m) { html.setAttribute('data-theme', resolve(m)); html.setAttribute('data-theme-mode', m); }
  var mode = localStorage.getItem('theme') || 'auto';
  if (toggle) toggle.addEventListener('click', function () {
    var modes = ['auto', 'light', 'dark'];
    mode = modes[(modes.indexOf(mode) + 1) % 3];
    localStorage.setItem('theme', mode); apply(mode);
  });
  q.addEventListener('change', function () { if (mode === 'auto') html.setAttribute('data-theme', q.matches ? 'dark' : 'light'); });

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
  var reqEl = document.getElementById('req'), issEl = document.getElementById('iss'), noteEl = document.getElementById('mode-note');
  function setMode(m) {
    reqEl.textContent = MODES[m].req; issEl.textContent = MODES[m].iss; noteEl.textContent = MODES[m].note;
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('active', b.dataset.mode === m); });
  }
  document.querySelectorAll('.tab').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.mode); }); });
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
    { id: 'q4', prompt: 'The subject token carries may_act. What is it for?',
      options: ['It lists claims the actor must carry', 'It says which party may become the actor for this subject', 'It marks the token as self-acting'], answer: 1,
      why: 'may_act says one party is authorized to become the actor and act on behalf of the subject.' },
    { id: 'q5', prompt: 'A token has act { sub: service-a, act: { sub: service-b } }. Which actor counts for access control?',
      options: ['service-b, the first actor', 'Both actors', 'service-a, the outermost act'], answer: 2,
      why: 'The outermost act is the current actor; nested acts are history only.' }
  ];
  var KEY = 'te-quiz-token-exchange';
  var state = {};
  try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { state = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  var quizEl = document.getElementById('quiz'), progEl = document.getElementById('progress');
  function countDone() { return QUIZ.filter(function (q) { return state[q.id] === 1; }).length; }
  function renderProgress() {
    var n = countDone();
    progEl.textContent = n + ' of ' + QUIZ.length + ' answered right' + (n === QUIZ.length ? ' — absorbed. Ask for the next artifact when you are ready.' : '');
  }
  QUIZ.forEach(function (q) {
    var box = document.createElement('div'); box.className = 'q'; box.id = 'box-' + q.id;
    var p = document.createElement('div'); p.className = 'q-prompt'; p.textContent = q.prompt; box.appendChild(p);
    var expl = document.createElement('div'); expl.className = 'q-expl'; expl.textContent = q.why;
    q.options.forEach(function (text, i) {
      var b = document.createElement('button'); b.className = 'q-opt'; b.type = 'button'; b.textContent = text;
      b.dataset.i = i;
      b.addEventListener('click', function () {
        if (box.classList.contains('done')) return;
        if (i === q.answer) {
          b.classList.add('correct');
          box.classList.add('done', 'correct');
          state[q.id] = 1; save(); renderProgress();
        } else {
          b.classList.add('wrong');
          box.classList.add('wrong');
          expl.style.display = 'block';
        }
      });
      box.appendChild(b);
    });
    box.appendChild(expl);
    if (state[q.id] === 1) {
      box.classList.add('done', 'correct');
      box.querySelectorAll('.q-opt')[q.answer].classList.add('correct');
    }
    quizEl.appendChild(box);
  });
  renderProgress();
})();
