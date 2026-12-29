/* Token Exchange artifact: the exchange demo and the quiz. */
(function () {
  // ---- the exchange demo ----
  var MODES = {
    imp: {
      req: 'POST /token HTTP/1.1\nHost: as.example.com\nAuthorization: Basic <orders-dashboard credentials>\nContent-Type: application/x-www-form-urlencoded\n\ngrant_type=urn:ietf:params:oauth:grant-type:token-exchange\n&subject_token=<alice\'s access token>\n&subject_token_type=urn:ietf:params:oauth:token-type:access_token\n&resource=https://api.example.com/orders',
      iss: '{\n  "sub": "alice",\n  "aud": "https://api.example.com/orders",\n  "client_id": "orders-dashboard",\n  "scope": "orders.read"\n}',
      note: 'Only a subject token: impersonation. There is no act claim, so the token does not say that a client acted for Alice.'
    },
    del: {
      req: 'POST /token HTTP/1.1\nHost: as.example.com\nAuthorization: Basic <orders-dashboard credentials>\nContent-Type: application/x-www-form-urlencoded\n\ngrant_type=urn:ietf:params:oauth:grant-type:token-exchange\n&subject_token=<alice\'s access token>\n&subject_token_type=urn:ietf:params:oauth:token-type:access_token\n&actor_token=<agent-7\'s token>\n&actor_token_type=urn:ietf:params:oauth:token-type:jwt\n&resource=https://api.example.com/orders',
      iss: '{\n  "sub": "alice",\n  "act": { "sub": "agent-7" },\n  "aud": "https://api.example.com/orders",\n  "client_id": "orders-dashboard",\n  "scope": "orders.read"\n}',
      note: 'Both tokens: delegation. The token is composite: alice is the subject, agent-7 is the actor, and the requesting client is still client_id.'
    }
  };
  var reqEl = document.getElementById('req');
  var issEl = document.getElementById('iss');
  var noteEl = document.getElementById('mode-note');
  if (reqEl && issEl && noteEl) {
    var setMode = function (m) {
      reqEl.textContent = MODES[m].req;
      issEl.textContent = MODES[m].iss;
      noteEl.textContent = MODES[m].note;
      document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('active', b.dataset.mode === m); });
    };
    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.dataset.mode); });
    });
    setMode('imp');
  }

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
  if (!quizEl || !progEl) return;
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
})();
