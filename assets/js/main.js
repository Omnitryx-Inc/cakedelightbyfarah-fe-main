(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v) { return Math.min(1, Math.max(0, v)); };

  /* Smooth scrolling for mouse and trackpad. Touch keeps native momentum, and reduced motion keeps normal scrolling. */
  var lenis = null;
  if (window.Lenis && !reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
    var raf = function (time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);

    /* Same page anchors glide too, landing below the fixed header */
    document.addEventListener('click', function (e) {
      var link = e.target.closest('a[href*="#"]');
      if (!link || link.pathname !== location.pathname || link.host !== location.host) return;
      var target = link.hash.length > 1 && document.getElementById(decodeURIComponent(link.hash.slice(1)));
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -100 });
      history.pushState(null, '', link.hash);
    });

    if (location.hash) {
      var start = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (start) window.addEventListener('load', function () { lenis.scrollTo(start, { offset: -100, immediate: true }); });
    }
  }

  function holdScroll(hold) {
    if (lenis) hold ? lenis.stop() : lenis.start();
  }

  /* Header and menu */
  var header = $('.site-header');
  var toggle = $('.menu-toggle');

  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    holdScroll(open);
  }

  toggle.addEventListener('click', function () {
    setMenu(!document.body.classList.contains('menu-open'));
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) {
      setMenu(false);
      toggle.focus();
    }
  });

  $$('.site-nav a').forEach(function (a) {
    a.addEventListener('click', function () { setMenu(false); });
  });

  window.addEventListener('resize', function () {
    if (window.innerWidth > 960 && document.body.classList.contains('menu-open')) setMenu(false);
  });

  /* Fade in on scroll */
  if ('IntersectionObserver' in window) {
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          revealer.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    $$('[data-reveal]').forEach(function (el) { revealer.observe(el); });
  } else {
    $$('[data-reveal]').forEach(function (el) { el.classList.add('is-in'); });
  }

  /* Everything tied to scroll position runs from one frame */
  var hero = $('[data-stage]');
  var draft = $('[data-draft]');
  var drifters = reduced ? [] : $$('[data-drift]');
  var steps = $$('[data-step]');
  var partsSvg = $$('[data-part]');
  var flavours = $$('.flavour');
  var slice = $('.slice');
  var queued = false;

  function nearest(list, line) {
    var best = 0;
    var bestDistance = Infinity;
    list.forEach(function (el, i) {
      var r = el.getBoundingClientRect();
      var d = Math.abs(r.top + r.height / 2 - line);
      if (d < bestDistance) { bestDistance = d; best = i; }
    });
    return best;
  }

  function onFrame() {
    queued = false;
    var vh = window.innerHeight;
    header.classList.toggle('is-scrolled', window.scrollY > 40);

    if (hero && !reduced) hero.style.setProperty('--scroll', clamp(window.scrollY / vh).toFixed(4));

    if (draft) {
      var dr = draft.getBoundingClientRect();
      var t = clamp(-dr.top / (dr.height - vh));
      draft.style.setProperty('--p', clamp((t - 0.1) / 0.72).toFixed(4));
    }

    drifters.forEach(function (el) {
      var r = el.parentNode.getBoundingClientRect();
      var offset = (r.top + r.height / 2 - vh / 2) / vh;
      el.style.transform = 'translate3d(0,' + (offset * parseFloat(el.dataset.drift)).toFixed(1) + 'px,0)';
    });

    if (steps.length) {
      var s = nearest(steps, vh * 0.5);
      steps.forEach(function (el, i) { el.classList.toggle('is-current', i === s); });
      partsSvg.forEach(function (el) { el.classList.toggle('is-on', Number(el.dataset.part) <= s + 1); });
    }

    if (flavours.length && slice) {
      var line = window.innerWidth <= 760 ? vh * 0.6 : vh * 0.5;
      var f = nearest(flavours, line);
      flavours.forEach(function (el, i) { el.classList.toggle('is-current', i === f); });
      ['s1', 's2', 'f1', 'f2'].forEach(function (k) {
        slice.style.setProperty('--' + k, flavours[f].dataset[k]);
      });
    }
  }

  function queue() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(onFrame);
    }
  }

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  window.addEventListener('load', queue);
  queue();

  /* Hero: the key light and the cake follow the cursor, sugar dust drifts in the beam */
  if (hero && !reduced) {
    var target = { x: 0, y: 0 };
    var now = { x: 0, y: 0 };
    var visible = true;
    var running = false;
    var canvas = $('.hero-dust');
    var ctx = canvas.getContext('2d');
    var specks = [];

    var resize = function () {
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    for (var i = 0; i < 64; i++) {
      specks.push({
        x: Math.random(), y: Math.random(),
        r: 0.4 + Math.random() * 1.3,
        v: 0.00012 + Math.random() * 0.00034,
        p: Math.random() * 6.28
      });
    }

    var draw = function (time) {
      if (!visible) { running = false; return; }
      now.x += (target.x - now.x) * 0.05;
      now.y += (target.y - now.y) * 0.05;
      hero.style.setProperty('--mx', now.x.toFixed(4));
      hero.style.setProperty('--my', now.y.toFixed(4));

      var w = canvas.offsetWidth;
      var h = canvas.offsetHeight;
      var beam = (window.innerWidth <= 860 ? 0.5 : 0.72) + now.x * 0.06;
      ctx.clearRect(0, 0, w, h);
      specks.forEach(function (s) {
        s.y += s.v;
        if (s.y > 1.02) { s.y = -0.02; s.x = Math.random(); }
        var x = s.x + Math.sin(time * 0.0003 + s.p) * 0.012;
        var glow = Math.max(0, 1 - Math.abs(x - beam) * 2.4) * (1 - s.y * 0.75);
        ctx.globalAlpha = Math.max(0, glow * 0.7);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x * w, s.y * h, s.r, 0, 6.2832);
        ctx.fill();
      });
      requestAnimationFrame(draw);
    };

    var start = function () {
      if (!running) { running = true; requestAnimationFrame(draw); }
    };

    if (window.matchMedia('(hover: hover)').matches) {
      hero.addEventListener('pointermove', function (e) {
        target.x = (e.clientX / window.innerWidth - 0.5) * 2;
        target.y = (e.clientY / window.innerHeight - 0.5) * 2;
      });
      hero.addEventListener('pointerleave', function () { target.x = 0; target.y = 0; });
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (visible) start();
      }).observe(hero);
    }

    window.addEventListener('resize', resize);
    resize();
    start();
  }

  /* Gallery lightbox, scoped to the collection that was opened */
  var box = $('.lightbox');
  if (box && box.showModal) {
    var boxImg = $('img', box);
    var count = $('.lightbox-count', box);
    var set = [];
    var at = 0;
    var opener = null;

    var load = function (n) {
      at = (n + set.length) % set.length;
      boxImg.src = set[at].dataset.full;
      boxImg.alt = set[at].dataset.alt;
      count.textContent = (at + 1) + ' / ' + set.length;
    };

    $$('.piece').forEach(function (piece) {
      piece.addEventListener('click', function () {
        opener = piece;
        set = $$('.piece[data-collection="' + piece.dataset.collection + '"]');
        load(set.indexOf(piece));
        box.showModal();
        document.body.style.overflow = 'hidden';
        holdScroll(true);
      });
    });

    box.addEventListener('close', function () {
      document.body.style.overflow = '';
      holdScroll(false);
      if (opener) opener.focus({ preventScroll: true });
    });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') load(at - 1);
      if (e.key === 'ArrowRight') load(at + 1);
    });
    $('[data-prev]', box).addEventListener('click', function () { load(at - 1); });
    $('[data-next]', box).addEventListener('click', function () { load(at + 1); });
    $('[data-close]', box).addEventListener('click', function () { box.close(); });

    var startX = null;
    boxImg.addEventListener('touchstart', function (e) { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    boxImg.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 45) load(at + (dx < 0 ? 1 : -1));
      startX = null;
    });
  }

  /* Contact form */
  var form = $('.contact-form');
  if (form) {
    var date = $('#f-date', form);
    var note = $('#date-note', form);
    var error = $('.form-error', form);
    var button = $('button[type="submit"]', form);
    var success = $('.form-success');

    date.addEventListener('change', function () {
      var days = (new Date(date.value + 'T00:00:00') - new Date()) / 86400000;
      note.textContent = date.value && days < 28 ? 'A minimum of four-week notice is required for all cake orders.' : '';
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      error.hidden = true;
      button.disabled = true;

      /* The forms service takes name, email and message, so the event details travel inside the message */
      var details = $$('[data-label]', form)
        .filter(function (el) { return el.value.trim(); })
        .map(function (el) { return el.dataset.label + ': ' + el.value.trim(); });
      var message = details.concat(details.length ? [''] : [], [form.elements.message.value.trim()]).join('\n');

      try {
        var response = await fetch(form.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client: form.elements.client.value,
            form_type: form.elements.form_type.value,
            name: form.elements.name.value.trim(),
            email: form.elements.email.value.trim(),
            message: message
          })
        });
        var result = await response.json();
        if (!result.success) throw new Error(result.error);
        form.hidden = true;
        success.hidden = false;
        success.focus();
      } catch (err) {
        var subject = encodeURIComponent('Cake inquiry');
        var mail = document.createElement('a');
        mail.className = 'inline-link';
        mail.href = 'mailto:' + form.dataset.email + '?subject=' + subject + '&body=' + encodeURIComponent(message);
        mail.textContent = 'send it by email instead';
        error.textContent = 'Your message could not be sent. Please try again, or ';
        error.appendChild(mail);
        error.appendChild(document.createTextNode('. Everything you typed is kept.'));
        error.hidden = false;
      } finally {
        button.disabled = false;
      }
    });
  }
})();
