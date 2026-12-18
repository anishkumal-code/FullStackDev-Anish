(function () {
  'use strict';

  var STORAGE_KEY = 'ak-v2-campusdesk-db';
  var THEME_KEY = 'ak-v2-theme';

  var SEED_TICKETS = [
    { id: 101, title: 'Lab 3 projector HDMI no signal', category: 'Hardware', priority: 'High', reporter: 'Suman K.', status: 'Open', createdAt: '2026-12-16' },
    { id: 102, title: 'Campus Wi-Fi drops in Library', category: 'Network', priority: 'Medium', reporter: 'Priya T.', status: 'In Progress', createdAt: '2026-12-16' },
    { id: 103, title: 'Install VS Code Git extension', category: 'Software', priority: 'Low', reporter: 'Anish K.', status: 'Resolved', createdAt: '2026-12-15' }
  ];

  /* Theme Sync */
  var themeBtn = document.getElementById('demoThemeBtn');
  function syncTheme(mode) {
    var dark = mode === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (themeBtn) themeBtn.textContent = dark ? 'Light Mode' : 'Dark Mode';
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) {}
  }
  syncTheme(document.documentElement.getAttribute('data-theme') || 'light');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      syncTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  }

  /* Simulated Database Layer (localStorage) */
  function readDB() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return SEED_TICKETS.map(function (t) { return Object.assign({}, t); });
  }

  function writeDB(rows) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); } catch (e) {}
  }

  var tickets = readDB();
  var activeFilter = 'All';
  var activeTab = 'req';
  var lastTrace = null;

  var els = {
    form: document.getElementById('ticketForm'),
    title: document.getElementById('tkTitle'),
    category: document.getElementById('tkCategory'),
    priority: document.getElementById('tkPriority'),
    reporter: document.getElementById('tkReporter'),
    failToggle: document.getElementById('simFail'),
    alert: document.getElementById('formAlert'),
    list: document.getElementById('ticketList'),
    count: document.getElementById('ticketCount'),
    dbBody: document.getElementById('dbTableBody'),
    dbCount: document.getElementById('dbCount'),
    httpMethod: document.getElementById('httpMethod'),
    httpStatus: document.getElementById('httpStatus'),
    httpTime: document.getElementById('httpTime'),
    inspCode: document.getElementById('inspCode'),
    resetBtn: document.getElementById('resetDbBtn'),
    tierClient: document.getElementById('tierClient'),
    tierApi: document.getElementById('tierApi'),
    tierDb: document.getElementById('tierDb')
  };

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function showAlert(msg, isError) {
    els.alert.textContent = msg;
    els.alert.className = 'alert ' + (isError ? 'alert-err' : 'alert-ok');
    els.alert.hidden = false;
  }

  function pulseTiers(stages, isErr) {
    [els.tierClient, els.tierApi, els.tierDb].forEach(function (n) {
      n.classList.remove('is-active', 'is-error');
    });
    stages.forEach(function (item) {
      item.node.classList.add(item.err ? 'is-error' : 'is-active');
      var st = item.node.querySelector('.tier-status');
      if (st) st.textContent = item.text;
    });
    if (isErr && stages.length < 3) {
      els.tierDb.querySelector('.tier-status').textContent = 'Skipped (blocked by API)';
    }
  }

  /* Simulated Express REST API Controller */
  function dispatchRequest(method, endpoint, payload) {
    var fail = els.failToggle && els.failToggle.checked && method !== 'GET';
    var latency = 18 + Math.floor(Math.random() * 44);

    if (fail) {
      return {
        ok: false,
        status: '503 Service Unavailable',
        latency: latency,
        req: method + ' ' + endpoint + ' HTTP/1.1\nHost: campusdesk.local\nContent-Type: application/json\n\n' + (payload ? JSON.stringify(payload, null, 2) : '(no body)'),
        res: JSON.stringify({ error: 'Database connection pool busy', retryAfterMs: 1500 }, null, 2),
        express: 'app.use((err, req, res, next) => {\n  console.error(err.message);\n  res.status(503).json({ error: "Database connection pool busy" });\n});',
        sql: '-- No SQL executed because simulated database fault was active.'
      };
    }

    if (method === 'POST' && endpoint === '/api/tickets') {
      if (!payload.title || payload.title.trim().length < 4) {
        return {
          ok: false,
          status: '400 Bad Request',
          latency: latency,
          req: 'POST /api/tickets HTTP/1.1\nContent-Type: application/json\n\n' + JSON.stringify(payload, null, 2),
          res: JSON.stringify({ error: 'Validation failed: title must be at least 4 characters.' }, null, 2),
          express: 'app.post("/api/tickets", (req, res) => {\n  if (!req.body.title || req.body.title.trim().length < 4) {\n    return res.status(400).json({ error: "Validation failed" });\n  }\n});',
          sql: '-- No SQL executed (rejected by server-side validation).'
        };
      }
      var nextId = tickets.reduce(function (m, t) { return Math.max(m, t.id); }, 100) + 1;
      var record = {
        id: nextId,
        title: payload.title.trim(),
        category: payload.category,
        priority: payload.priority,
        reporter: (payload.reporter || 'Student').trim(),
        status: 'Open',
        createdAt: '2026-12-16'
      };
      tickets.unshift(record);
      writeDB(tickets);
      return {
        ok: true,
        status: '201 Created',
        latency: latency,
        req: 'POST /api/tickets HTTP/1.1\nHost: campusdesk.local\nContent-Type: application/json\n\n' + JSON.stringify(payload, null, 2),
        res: JSON.stringify({ message: 'Ticket created', data: record }, null, 2),
        express: 'app.post("/api/tickets", async (req, res) => {\n  const { title, category, priority, reporter } = req.body;\n  const result = await db.query(\n    "INSERT INTO tickets (title, category, priority, reporter, status) VALUES ($1,$2,$3,$4,$5) RETURNING *",\n    [title, category, priority, reporter, "Open"]\n  );\n  res.status(201).json({ data: result.rows[0] });\n});',
        sql: '-- Parameterised INSERT prevents SQL injection\nINSERT INTO tickets (id, title, category, priority, reporter, status)\nVALUES ($1, $2, $3, $4, $5, $6)\nRETURNING *;\n-- Params: [' + nextId + ', ' + JSON.stringify(record.title) + ', ' + JSON.stringify(record.category) + ', ' + JSON.stringify(record.priority) + ', ' + JSON.stringify(record.reporter) + ', "Open"]'
      };
    }

    if (method === 'PATCH') {
      var idMatch = endpoint.match(/\/(\d+)$/);
      var tid = idMatch ? Number(idMatch[1]) : -1;
      var found = tickets.find(function (t) { return t.id === tid; });
      if (!found) {
        return { ok: false, status: '404 Not Found', latency: latency, req: 'PATCH ' + endpoint, res: '{"error":"Ticket not found"}', express: 'return res.status(404).json({ error: "Ticket not found" });', sql: '-- 0 rows matched' };
      }
      var order = ['Open', 'In Progress', 'Resolved'];
      var nextStatus = order[(order.indexOf(found.status) + 1) % order.length];
      found.status = nextStatus;
      writeDB(tickets);
      return {
        ok: true,
        status: '200 OK',
        latency: latency,
        req: 'PATCH ' + endpoint + ' HTTP/1.1\nContent-Type: application/json\n\n' + JSON.stringify({ status: nextStatus }, null, 2),
        res: JSON.stringify({ message: 'Status updated', data: found }, null, 2),
        express: 'app.patch("/api/tickets/:id", async (req, res) => {\n  const { rows } = await db.query(\n    "UPDATE tickets SET status = $1 WHERE id = $2 RETURNING *",\n    [req.body.status, req.params.id]\n  );\n  res.json({ data: rows[0] });\n});',
        sql: 'UPDATE tickets\nSET status = $1\nWHERE id = $2\nRETURNING *;\n-- Params: [' + JSON.stringify(nextStatus) + ', ' + tid + ']'
      };
    }

    if (method === 'DELETE') {
      var delMatch = endpoint.match(/\/(\d+)$/);
      var did = delMatch ? Number(delMatch[1]) : -1;
      tickets = tickets.filter(function (t) { return t.id !== did; });
      writeDB(tickets);
      return {
        ok: true,
        status: '200 OK',
        latency: latency,
        req: 'DELETE ' + endpoint + ' HTTP/1.1\nHost: campusdesk.local',
        res: JSON.stringify({ message: 'Ticket #' + did + ' deleted', remaining: tickets.length }, null, 2),
        express: 'app.delete("/api/tickets/:id", async (req, res) => {\n  await db.query("DELETE FROM tickets WHERE id = $1", [req.params.id]);\n  res.json({ message: "Deleted" });\n});',
        sql: 'DELETE FROM tickets\nWHERE id = $1;\n-- Params: [' + did + ']'
      };
    }

    /* Default GET */
    var filtered = activeFilter === 'All' ? tickets : tickets.filter(function (t) { return t.status === activeFilter; });
    return {
      ok: true,
      status: '200 OK',
      latency: latency,
      req: 'GET ' + endpoint + ' HTTP/1.1\nHost: campusdesk.local\nAccept: application/json',
      res: JSON.stringify({ count: filtered.length, data: filtered }, null, 2),
      express: 'app.get("/api/tickets", async (req, res) => {\n  const status = req.query.status;\n  const rows = status\n    ? await db.query("SELECT * FROM tickets WHERE status = $1 ORDER BY id DESC", [status])\n    : await db.query("SELECT * FROM tickets ORDER BY id DESC");\n  res.json({ count: rows.length, data: rows });\n});',
      sql: activeFilter === 'All'
        ? 'SELECT id, title, category, priority, status\nFROM tickets\nORDER BY id DESC;'
        : 'SELECT id, title, category, priority, status\nFROM tickets\nWHERE status = $1\nORDER BY id DESC;\n-- Params: [' + JSON.stringify(activeFilter) + ']'
    };
  }

  function renderInspector(method, endpoint, trace) {
    lastTrace = trace;
    els.httpMethod.textContent = method + ' ' + endpoint;
    els.httpStatus.textContent = trace.status;
    els.httpStatus.className = trace.ok ? 'http-ok' : 'http-err';
    els.httpTime.textContent = trace.latency + ' ms';
    els.inspCode.textContent = trace[activeTab] || '';
  }

  function renderTickets() {
    var shown = activeFilter === 'All' ? tickets : tickets.filter(function (t) { return t.status === activeFilter; });
    els.count.textContent = shown.length + ' shown';
    if (!shown.length) {
      els.list.innerHTML = '<div class="empty-note">No tickets match "' + esc(activeFilter) + '". Create one above or switch filters.</div>';
    } else {
      els.list.innerHTML = shown.map(function (t) {
        var cls = t.status === 'Open' ? 'st-open' : (t.status === 'In Progress' ? 'st-progress' : 'st-resolved');
        return '<article class="ticket" data-id="' + t.id + '">' +
          '<div class="ticket-top">' +
            '<span class="ticket-id">TK-' + t.id + ' · ' + esc(t.category) + ' · ' + esc(t.priority) + '</span>' +
            '<span class="status-pill ' + cls + '">' + esc(t.status) + '</span>' +
          '</div>' +
          '<h3>' + esc(t.title) + '</h3>' +
          '<div class="ticket-meta">Reported by ' + esc(t.reporter) + ' on ' + esc(t.createdAt) + '</div>' +
          '<div class="ticket-actions">' +
            '<button type="button" class="btn btn-sm" data-action="cycle" data-id="' + t.id + '">Advance Status (PATCH)</button>' +
            '<button type="button" class="btn btn-sm btn-danger" data-action="delete" data-id="' + t.id + '">Delete</button>' +
          '</div>' +
        '</article>';
      }).join('');
    }

    els.dbCount.textContent = tickets.length + ' rows';
    els.dbBody.innerHTML = tickets.map(function (t) {
      return '<tr><td>' + t.id + '</td><td>' + esc(t.title) + '</td><td>' + esc(t.priority) + '</td><td>' + esc(t.status) + '</td></tr>';
    }).join('') || '<tr><td colspan="4">Table empty</td></tr>';
  }

  function runCall(method, endpoint, payload, okMsg) {
    var trace = dispatchRequest(method, endpoint, payload);
    renderInspector(method, endpoint, trace);
    renderTickets();
    if (trace.ok) {
      pulseTiers([
        { node: els.tierClient, text: 'Sent ' + method + ' JSON' },
        { node: els.tierApi, text: 'Returned ' + trace.status },
        { node: els.tierDb, text: tickets.length + ' rows persisted' }
      ], false);
      if (okMsg) showAlert(okMsg, false);
    } else {
      pulseTiers([
        { node: els.tierClient, text: 'Sent ' + method + ' JSON' },
        { node: els.tierApi, text: trace.status, err: true }
      ], true);
      showAlert(trace.status + ' — inspect the HTTP Response tab for details.', true);
    }
  }

  /* Event Bindings */
  els.form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    runCall('POST', '/api/tickets', {
      title: els.title.value,
      category: els.category.value,
      priority: els.priority.value,
      reporter: els.reporter.value || 'Anish K.'
    }, '201 Created — new ticket saved across all 3 simulated tiers.');
    if (lastTrace && lastTrace.ok) {
      els.title.value = '';
    }
  });

  els.list.addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-action]');
    if (!btn) return;
    var id = btn.getAttribute('data-id');
    var act = btn.getAttribute('data-action');
    if (act === 'cycle') {
      runCall('PATCH', '/api/tickets/' + id, {}, '200 OK — updated status for TK-' + id + '.');
    } else if (act === 'delete') {
      runCall('DELETE', '/api/tickets/' + id, null, '200 OK — deleted TK-' + id + ' from table.');
    }
  });

  document.querySelectorAll('[data-filter]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      activeFilter = chip.getAttribute('data-filter');
      document.querySelectorAll('[data-filter]').forEach(function (c) {
        c.classList.toggle('is-active', c === chip);
      });
      var ep = activeFilter === 'All' ? '/api/tickets' : '/api/tickets?status=' + encodeURIComponent(activeFilter);
      runCall('GET', ep, null, null);
    });
  });

  document.querySelectorAll('[data-insp]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      activeTab = tab.getAttribute('data-insp');
      document.querySelectorAll('[data-insp]').forEach(function (t) {
        t.classList.toggle('is-active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      if (lastTrace) els.inspCode.textContent = lastTrace[activeTab] || '';
    });
  });

  els.resetBtn.addEventListener('click', function () {
    tickets = SEED_TICKETS.map(function (t) { return Object.assign({}, t); });
    writeDB(tickets);
    activeFilter = 'All';
    document.querySelectorAll('[data-filter]').forEach(function (c) {
      c.classList.toggle('is-active', c.getAttribute('data-filter') === 'All');
    });
    runCall('GET', '/api/tickets', null, 'Sample database restored (3 seed rows).');
  });

  /* Initial GET */
  runCall('GET', '/api/tickets', null, null);
})();
