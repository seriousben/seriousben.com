/* Learning artifacts: select text, keep a note, copy all notes as an LLM prompt. */
(function () {
  var article = document.querySelector('.article-content') || document.body;
  var selBtn = document.getElementById('sel-btn');
  var annotator = document.getElementById('annotator');
  var notesList = document.getElementById('notes-list');
  if (!selBtn || !annotator || !notesList) return;

  var quoteEl = document.getElementById('annotator-quote');
  var noteInput = document.getElementById('annotator-note');
  var blogwide = document.getElementById('annotator-blogwide');
  var copyStatus = document.getElementById('copy-status');
  var AKEY = 'seriousben-annotations:' + location.pathname;
  var annotations = [];
  try { annotations = JSON.parse(localStorage.getItem(AKEY) || '[]') || []; } catch (e) { annotations = []; }
  function asave() { try { localStorage.setItem(AKEY, JSON.stringify(annotations)); } catch (e) {} }

  var lastSelection = '';
  var lastAnchor = '';

  function inArticle(node) {
    var el = node && node.nodeType === 3 ? node.parentNode : node;
    return el && article.contains(el);
  }

  function headingFor(node) {
    var el = node && node.nodeType === 3 ? node.parentNode : node;
    if (!el) return '';
    var hs = article.querySelectorAll('h2[id], h3[id], h4[id]');
    var found = '';
    for (var i = 0; i < hs.length; i++) {
      if (hs[i] === el || hs[i].contains(el)) return hs[i].id;
      if (hs[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) found = hs[i].id;
      else break;
    }
    return found;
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
    lastAnchor = headingFor(range.startContainer);
    selBtn.hidden = false;
  });

  function openAnnotator() {
    if (!annotator.hidden) return;
    var sel = window.getSelection();
    var t = '';
    try {
      if (sel && !sel.isCollapsed) {
        t = sel.toString().trim();
        if (sel.rangeCount) lastAnchor = headingFor(sel.getRangeAt(0).startContainer);
      }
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

  if (window.PointerEvent) {
    selBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); openAnnotator(); });
  } else {
    selBtn.addEventListener('touchstart', function (e) { e.preventDefault(); openAnnotator(); }, { passive: false });
    selBtn.addEventListener('mousedown', function (e) { e.preventDefault(); openAnnotator(); });
  }
  selBtn.addEventListener('click', function () {
    if (annotator.hidden) openAnnotator();
  });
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
    annotations.push({ quote: quote, note: noteInput.value.trim(), blogwide: blogwide.checked, anchor: lastAnchor });
    asave();
    renderNotes();
    annotator.hidden = true;
  });

  function renderNotes() {
    notesList.innerHTML = '';
    annotations.forEach(function (a, index) {
      var li = document.createElement('li');

      var bq = document.createElement('blockquote');
      bq.textContent = a.quote;
      li.appendChild(bq);

      if (a.note) {
        var p = document.createElement('p');
        p.className = 'note-text';
        p.textContent = a.note;
        li.appendChild(p);
      }
      if (a.blogwide) {
        var f = document.createElement('span');
        f.className = 'note-flag';
        f.textContent = "could apply to the whole blog's style";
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

  function lines(text) {
    return String(text).split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
  }

  function pageTitle() {
    var h1 = document.querySelector('.content h1') || document.querySelector('h1');
    return (h1 && h1.textContent || document.title).trim();
  }

  function pageUrl(a) {
    return location.href.split('#')[0] + (a && a.anchor ? '#' + a.anchor : '');
  }

  function buildPrompt() {
    var out = [];
    out.push('I am reading "' + pageTitle() + '" at ' + location.href.split('#')[0]);
    out.push('');
    out.push('Below are parts of the page I quoted, with my notes or questions. For each one: go deeper, check my understanding, and tell me what the page could explain more clearly.');
    out.push('');
    var n = 0;
    annotations.forEach(function (a) {
      if (a.blogwide) return;
      n += 1;
      out.push(n + '.');
      lines(a.quote).forEach(function (l) { out.push('> ' + l); });
      out.push('Link: ' + pageUrl(a));
      out.push('My note: ' + (a.note || '(no note, just a quote I want explained)'));
      out.push('');
    });
    var wide = annotations.filter(function (a) { return a.blogwide; });
    if (wide.length) {
      out.push("Comments about the blog's style or design as a whole, not just this page:");
      wide.forEach(function (a) {
        lines(a.quote).forEach(function (l) { out.push('> ' + l); });
        out.push('Link: ' + pageUrl(a));
        out.push('My note: ' + (a.note || '(no note)'));
        out.push('');
      });
      out.push("Say what you would change in the blog's style or layout as a whole, and why.");
      out.push('');
    }
    out.push("Also mention anything in my notes that is about the blog's style or design as a whole, not only this page.");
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
