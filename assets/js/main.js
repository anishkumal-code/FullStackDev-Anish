(function () {
  'use strict';

  var THEME_KEY = 'ak-v2-theme';
  var root = document.documentElement;

  /* ---------- Theme Toggle ---------- */
  var themeBtn = document.getElementById('theme-toggle');
  function applyTheme(theme) {
    var isDark = theme === 'dark';
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(isDark));
      themeBtn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
      var label = themeBtn.querySelector('.theme-label');
      if (label) label.textContent = isDark ? 'Light' : 'Dark';
      var icon = themeBtn.querySelector('.theme-icon');
      if (icon) {
        icon.innerHTML = isDark
          ? '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>'
          : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
      }
    }
    try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (e) {}
  }

  var initial = root.getAttribute('data-theme') || 'light';
  try {
    var saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') initial = saved;
  } catch (e) {}
  applyTheme(initial);

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }

  /* ---------- Mobile Menu Toggle ---------- */
  var menuBtn = document.getElementById('menu-toggle');
  var nav = document.getElementById('primary-nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.focus();
      }
    });
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        nav.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- Reading Progress Bar ---------- */
  var fill = document.getElementById('reading-progress');
  if (fill) {
    var updateProgress = function () {
      var doc = document.documentElement;
      var scrollable = doc.scrollHeight - doc.clientHeight;
      var pct = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
      fill.style.width = pct.toFixed(1) + '%';
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  }

  /* ---------- Copy Code Buttons ---------- */
  function copyText(text, btn) {
    var orig = btn.textContent;
    var done = function () {
      btn.textContent = 'Copied!';
      setTimeout(function () { btn.textContent = orig; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    if (cb) cb();
  }

  document.querySelectorAll('.copy-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var block = btn.closest('.code-block');
      var codeEl = block ? block.querySelector('pre code') : null;
      if (codeEl) copyText(codeEl.textContent, btn);
    });
  });

  document.querySelectorAll('[data-copy-value]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      copyText(btn.getAttribute('data-copy-value') || '', btn);
    });
  });

  /* ---------- Inline Live Demo Preview Drawer ---------- */
  document.querySelectorAll('[data-preview-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-preview-toggle');
      var drawer = document.getElementById(id);
      if (!drawer) return;
      var willOpen = drawer.hasAttribute('hidden');
      if (willOpen) {
        drawer.removeAttribute('hidden');
        var frame = drawer.querySelector('iframe[data-src]');
        if (frame && !frame.getAttribute('src')) {
          frame.setAttribute('src', frame.getAttribute('data-src'));
        }
      } else {
        drawer.setAttribute('hidden', '');
      }
      btn.setAttribute('aria-expanded', String(willOpen));
      var span = btn.querySelector('span');
      if (span) span.textContent = willOpen ? 'Hide Live Preview' : 'Preview Inline';
    });
  });

  document.querySelectorAll('[data-preview-size]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var size = btn.getAttribute('data-preview-size');
      var drawer = btn.closest('.preview-drawer');
      if (!drawer) return;
      var frame = drawer.querySelector('.preview-frame');
      if (!frame) return;
      frame.classList.toggle('is-mobile', size === 'mobile');
      drawer.querySelectorAll('[data-preview-size]').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
  });

  /* ---------- Accessible Tabs (Home Code Preview) ---------- */
  document.querySelectorAll('[data-tabs]').forEach(function (wrap) {
    var btns = Array.prototype.slice.call(wrap.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(wrap.querySelectorAll('[role="tabpanel"]'));
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('aria-controls');
        btns.forEach(function (b) {
          b.setAttribute('aria-selected', String(b === btn));
        });
        panels.forEach(function (p) {
          if (p.id === target) p.removeAttribute('hidden');
          else p.setAttribute('hidden', '');
        });
      });
    });
  });
  /* ---------- Contact Form (Offline-Safe Mailto Helper) ---------- */
  var contactForm = document.getElementById('contact-form');
  var contactStatus = document.getElementById('contact-status');
  if (contactForm && contactStatus) {
    contactForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var nameEl = document.getElementById('contactName');
      var emailEl = document.getElementById('contactEmail');
      var msgEl = document.getElementById('contactMessage');
      var name = nameEl ? nameEl.value.trim() : '';
      var email = emailEl ? emailEl.value.trim() : '';
      var msg = msgEl ? msgEl.value.trim() : '';

      contactStatus.hidden = false;
      contactStatus.textContent = '';

      if (!name || !email || !msg || (emailEl && !emailEl.checkValidity())) {
        contactStatus.classList.add('is-error');
        contactStatus.textContent = 'Please enter your name, a valid email address, and a message before sending.';
        return;
      }

      contactStatus.classList.remove('is-error');
      var subject = 'CET138 ePortfolio message from ' + name;
      var body = 'Name: ' + name + '\nEmail: ' + email + '\n\n' + msg;
      var mailto = 'mailto:anishkumal1000@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

      var note = document.createElement('div');
      note.textContent = 'Thanks, ' + name + '! Because this is an offline-ready static portfolio with no backend mail server, click below to send your prepared message using your email app (or copy anishkumal1000@gmail.com).';
      var link = document.createElement('a');
      link.setAttribute('href', mailto);
      link.textContent = 'Open prepared email to Anish Kumal \u2192';
      contactStatus.appendChild(note);
      contactStatus.appendChild(link);
    });
  }
})();
