(function () {
  'use strict';

  const DB_KEY = 'ak-v2-studysprint-db';
  const THEME_KEY = 'ak-v2-theme';

  const SEED = [
    { id: 1, title: 'Review HTML5 semantic landmarks', topic: 'HTML', mins: 30, done: true },
    { id: 2, title: 'Practice CSS Grid auto-fit cards', topic: 'CSS', mins: 45, done: false },
    { id: 3, title: 'Build async/await error demo', topic: 'JavaScript', mins: 50, done: false }
  ];

  const MOCK_TIPS = [
    'Use const by default and let only when a variable must be reassigned — avoid var to prevent hoisting bugs.',
    'Event delegation attaches one listener to a parent container, keeping memory usage low for dynamic lists.',
    'Always wrap await calls in try/catch/finally so rejected Promises update the UI gracefully.',
    'Prefer pure array methods (.map, .filter, .reduce) over mutating loops for predictable state updates.'
  ];

  /* Theme Sync */
  const themeBtn = document.getElementById('jsThemeBtn');
  function applyTheme(m) {
    const dark = m === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (themeBtn) themeBtn.textContent = dark ? 'Light Mode' : 'Dark Mode';
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) {}
  }
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
  themeBtn.addEventListener('click', function () {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  /* State */
  function loadState() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch (e) {}
    return SEED.map(function (s) { return Object.assign({}, s); });
  }
  function saveState(items) {
    try { localStorage.setItem(DB_KEY, JSON.stringify(items)); } catch (e) {}
  }

  let sessions = loadState();
  let tipIndex = 0;

  const els = {
    form: document.getElementById('sessionForm'),
    title: document.getElementById('sTitle'),
    topic: document.getElementById('sTopic'),
    mins: document.getElementById('sMins'),
    err: document.getElementById('formErr'),
    search: document.getElementById('searchInput'),
    filter: document.getElementById('topicFilter'),
    list: document.getElementById('sessionList'),
    kpiTotal: document.getElementById('kpiTotal'),
    kpiDone: document.getElementById('kpiDone'),
    kpiMins: document.getElementById('kpiMins'),
    kpiPct: document.getElementById('kpiPct'),
    timerText: document.getElementById('timerText'),
    ringFg: document.getElementById('ringFg'),
    startBtn: document.getElementById('timerStart'),
    resetBtn: document.getElementById('timerReset'),
    tipBox: document.getElementById('tipBox'),
    tipBtn: document.getElementById('loadTipBtn'),
    failTip: document.getElementById('failTipToggle'),
    logList: document.getElementById('eventLog')
  };

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function logEvent(msg) {
    const now = new Date();
    const ts = now.toTimeString().slice(0, 8);
    const li = document.createElement('li');
    li.textContent = '[' + ts + '] ' + msg;
    els.logList.insertBefore(li, els.logList.firstChild);
    while (els.logList.children.length > 10) {
      els.logList.removeChild(els.logList.lastChild);
    }
  }

  /* Render Sessions + Array-method KPIs */
  function render() {
    const q = els.search.value.trim().toLowerCase();
    const cat = els.filter.value;

    const visible = sessions.filter(function (s) {
      const matchCat = cat === 'All' || s.topic === cat;
      const matchQ = !q || s.title.toLowerCase().indexOf(q) !== -1 || s.topic.toLowerCase().indexOf(q) !== -1;
      return matchCat && matchQ;
    });

    if (!visible.length) {
      els.list.innerHTML = '<div class="empty">No matching study sessions. Add one above or clear filters.</div>';
    } else {
      els.list.innerHTML = visible.map(function (s) {
        return '<div class="session-row' + (s.done ? ' is-done' : '') + '" data-id="' + s.id + '">' +
          '<div class="s-left">' +
            '<input type="checkbox" data-action="toggle" data-id="' + s.id + '" ' + (s.done ? 'checked' : '') + ' aria-label="Mark ' + esc(s.title) + ' complete">' +
            '<div>' +
              '<div class="s-title">' + esc(s.title) + '</div>' +
              '<div class="s-meta">' + s.mins + ' min planned</div>' +
            '</div>' +
          '</div>' +
          '<div class="s-right">' +
            '<span class="cat-pill">' + esc(s.topic) + '</span>' +
            '<button type="button" class="btn btn-sm btn-danger" data-action="delete" data-id="' + s.id + '">Remove</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    const total = sessions.length;
    const done = sessions.filter(function (s) { return s.done; }).length;
    const totalMins = sessions.reduce(function (sum, s) { return sum + Number(s.mins || 0); }, 0);
    const pct = total ? Math.round((done / total) * 100) : 0;

    els.kpiTotal.textContent = String(total);
    els.kpiDone.textContent = String(done);
    els.kpiMins.textContent = totalMins + 'm';
    els.kpiPct.textContent = pct + '%';
  }

  /* Add Session with Validation */
  els.form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    const title = els.title.value.trim();
    const mins = Number(els.mins.value);
    if (title.length < 3) {
      els.err.textContent = 'Enter a study task title of at least 3 characters.';
      els.title.focus();
      return;
    }
    if (!Number.isFinite(mins) || mins < 5 || mins > 240) {
      els.err.textContent = 'Duration must be between 5 and 240 minutes.';
      els.mins.focus();
      return;
    }
    els.err.textContent = '';
    const nextId = sessions.reduce(function (m, s) { return Math.max(m, s.id); }, 0) + 1;
    sessions.unshift({ id: nextId, title: title, topic: els.topic.value, mins: mins, done: false });
    saveState(sessions);
    els.title.value = '';
    render();
    logEvent('Added "' + title + '" (' + mins + 'm)');
  });

  /* Event Delegation for Toggle & Delete */
  els.list.addEventListener('click', function (ev) {
    const target = ev.target.closest('[data-action]');
    if (!target) return;
    const id = Number(target.getAttribute('data-id'));
    const action = target.getAttribute('data-action');
    if (action === 'toggle') {
      sessions = sessions.map(function (s) {
        return s.id === id ? Object.assign({}, s, { done: !s.done }) : s;
      });
      saveState(sessions);
      render();
      logEvent('Toggled completion for #' + id);
    } else if (action === 'delete') {
      sessions = sessions.filter(function (s) { return s.id !== id; });
      saveState(sessions);
      render();
      logEvent('Deleted session #' + id);
    }
  });

  els.search.addEventListener('input', render);
  els.filter.addEventListener('change', render);

  /* Keyboard shortcut: '/' focuses search, Escape clears */
  document.addEventListener('keydown', function (ev) {
    if (ev.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      ev.preventDefault();
      els.search.focus();
    } else if (ev.key === 'Escape' && document.activeElement === els.search) {
      els.search.value = '';
      render();
      logEvent('Cleared search via Escape');
    }
  });

  /* Focus Timer with SVG Progress Ring */
  const TOTAL_SECS = 25 * 60;
  let remaining = TOTAL_SECS;
  let timerId = null;
  const CIRC = 2 * Math.PI * 62;
  els.ringFg.style.strokeDasharray = String(CIRC);

  function renderTimer() {
    const m = String(Math.floor(remaining / 60)).padStart(2, '0');
    const s = String(remaining % 60).padStart(2, '0');
    els.timerText.textContent = m + ':' + s;
    const progress = (TOTAL_SECS - remaining) / TOTAL_SECS;
    els.ringFg.style.strokeDashoffset = String(CIRC * (1 - progress));
  }
  renderTimer();

  els.startBtn.addEventListener('click', function () {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
      els.startBtn.textContent = 'Resume';
      logEvent('Timer paused at ' + els.timerText.textContent);
      return;
    }
    els.startBtn.textContent = 'Pause';
    logEvent('Timer started (25m sprint)');
    timerId = setInterval(function () {
      if (remaining > 0) {
        remaining -= 1;
        renderTimer();
      } else {
        clearInterval(timerId);
        timerId = null;
        els.startBtn.textContent = 'Start';
        logEvent('Sprint completed!');
      }
    }, 1000);
  });

  els.resetBtn.addEventListener('click', function () {
    if (timerId !== null) { clearInterval(timerId); timerId = null; }
    remaining = TOTAL_SECS;
    els.startBtn.textContent = 'Start';
    renderTimer();
    logEvent('Timer reset to 25:00');
  });

  /* Simulated Async/Await Fetch with Promise + try/catch/finally */
  function mockFetchTip(shouldFail) {
    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        if (shouldFail) {
          reject(new Error('Simulated network timeout (504).'));
        } else {
          const tip = MOCK_TIPS[tipIndex % MOCK_TIPS.length];
          tipIndex += 1;
          resolve({ status: 200, tip: tip });
        }
      }, 420);
    });
  }

  async function handleLoadTip() {
    els.tipBtn.disabled = true;
    els.tipBox.classList.remove('is-err');
    els.tipBox.textContent = 'Awaiting Promise resolution...';
    logEvent('async fetchTip() dispatched');
    try {
      const res = await mockFetchTip(els.failTip.checked);
      els.tipBox.textContent = res.tip;
      logEvent('Promise resolved (HTTP ' + res.status + ')');
    } catch (err) {
      els.tipBox.classList.add('is-err');
      els.tipBox.textContent = 'Caught error: ' + err.message;
      logEvent('Promise rejected: ' + err.message);
    } finally {
      els.tipBtn.disabled = false;
    }
  }

  els.tipBtn.addEventListener('click', handleLoadTip);

  render();
  logEvent('StudySprint initialized (' + sessions.length + ' items)');
})();
