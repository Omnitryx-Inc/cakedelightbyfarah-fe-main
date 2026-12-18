/* Guided cake inquiry: one question per step, a live starting price, and a tidy summary for Farah. */
(function () {
  'use strict';

  var form = document.querySelector('.wizard');
  if (!form) return;

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var money = function (n) { return '$' + Math.round(n).toLocaleString('en-CA'); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var DRAFT_KEY = 'cdf-inquiry-draft';
  var demo = form.dataset.demo === 'true';
  var steps = $$('fieldset[data-step]', form);
  var bar = $('.wizard-progress span', form);
  var counter = $('.wizard-count', form);
  var back = $('[data-back]', form);
  var next = $('[data-next]', form);
  var send = $('[data-send]', form);
  var error = $('.wizard-error', form);
  var sent = $('.sent');
  var demoPanel = $('.demo');
  var at = 0;

  /* Reading values */
  function val(name) {
    var el = form.elements[name];
    if (!el) return '';
    if (el instanceof RadioNodeList) return el.value;
    if (el.type === 'checkbox') return el.checked ? el.value : '';
    return el.value.trim();
  }

  function checked(name) {
    return $$('input[name="' + name + '"]:checked', form);
  }

  function servings() {
    return parseInt(val('servings'), 10) || 0;
  }

  function estimate() {
    return Math.max(250, servings() * 10);
  }

  function daysAway() {
    var d = val('event_date');
    if (!d) return null;
    return Math.round((new Date(d + 'T00:00:00') - new Date().setHours(0, 0, 0, 0)) / 86400000);
  }

  function budgetMax() {
    var b = $('input[name="budget"]:checked', form);
    return b ? parseInt(b.dataset.max, 10) : null;
  }

  function prettyDate() {
    if (val('date_tbd')) return 'Date not set yet';
    var d = val('event_date');
    if (!d) return '';
    return new Date(d + 'T00:00:00').toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }

  /* Things that react as the client types or taps */
  function refresh() {
    $$('[data-show-for]', form).forEach(function (el) {
      var pair = el.dataset.showFor.split('=');
      el.hidden = val(pair[0]) !== pair[1];
    });

    var tbd = !!val('date_tbd');
    var date = form.elements.event_date;
    date.disabled = tbd;
    date.required = !tbd;
    var days = daysAway();
    $('[data-date-note]', form).hidden = tbd || days === null || days >= 28;

    $('[data-est-servings]', form).textContent = servings() || 'your';
    $('[data-est-value]', form).textContent = servings() ? 'from ' + money(estimate()) : 'from $250';
    var max = budgetMax();
    $('[data-budget-note]', form).hidden = !(max && servings() && max < estimate());

    var venue = form.elements.venue;
    venue.required = val('delivery') === 'Delivery and setup';
  }

  /* Steps */
  function show(n, focus) {
    steps[at].hidden = true;
    at = Math.max(0, Math.min(steps.length - 1, n));
    steps[at].hidden = false;
    error.hidden = true;

    var last = at === steps.length - 1;
    back.hidden = at === 0;
    next.hidden = last;
    send.hidden = !last;
    bar.style.width = ((at + 1) / steps.length * 100) + '%';
    counter.textContent = last ? 'Final step' : 'Step ' + (at + 1) + ' of ' + (steps.length - 1);

    if (steps[at].dataset.step === 'review') renderReview();

    if (focus) {
      var top = form.getBoundingClientRect().top;
      if (top < 80 || top > window.innerHeight * 0.4) {
        if (window.siteLenis) window.siteLenis.scrollTo(form, { offset: -110 });
        else form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      $('legend', steps[at]).focus({ preventScroll: true });
    }
    save();
  }

  function valid() {
    var step = steps[at];
    if (step.dataset.step === 'occasion' && val('occasion') === 'Birthday cake') {
      fail('Regular birthday cakes are outside what we offer. Please choose another occasion.');
      return false;
    }
    var bad = $$('input, select, textarea', step).filter(function (el) {
      return !el.disabled && !el.closest('[hidden]') && !el.checkValidity();
    });
    if (bad.length) {
      var el = bad[0];
      var msg = el.type === 'radio' ? 'Please choose one option.'
        : el.type === 'checkbox' ? 'Please confirm you have read the policies.'
        : el.type === 'email' && el.value ? 'Please check your email address.'
        : 'Please fill in the highlighted field.';
      fail(msg);
      if (el.type !== 'radio') el.focus();
      return false;
    }
    return true;
  }

  function fail(msg) {
    error.textContent = msg;
    error.hidden = false;
  }

  next.addEventListener('click', function () {
    if (valid()) show(at + 1, true);
  });

  back.addEventListener('click', function () { show(at - 1, true); });

  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'submit') {
      e.preventDefault();
      if (!next.hidden) next.click();
    }
  });

  form.addEventListener('input', function (e) {
    if (e.target.name === 'guests') {
      var s = form.elements.servings;
      if (!s.dataset.touched) s.value = e.target.value;
    }
    if (e.target.name === 'servings') e.target.dataset.touched = '1';
    refresh();
    save();
  });

  form.addEventListener('change', function () {
    refresh();
    save();
  });

  /* Design tabs */
  $$('.design-tab', form).forEach(function (tab) {
    tab.addEventListener('click', function () {
      $$('.design-tab', form).forEach(function (t) { t.classList.toggle('is-active', t === tab); });
      $$('.design', form).forEach(function (d) { d.hidden = d.dataset.collection !== tab.dataset.tab; });
    });
  });

  /* Review */
  function rows() {
    var designs = checked('designs');
    var flavours = checked('flavours').map(function (el) { return el.value; });
    return [
      ['occasion', 'Occasion', val('occasion')],
      ['date', 'Event date', prettyDate()],
      ['guests', 'Guests', val('guests') ? val('guests') + ' guests, ' + val('servings') + ' servings' : ''],
      ['designs', 'Designs they love', designs.length ? designs.length + ' selected' : 'None selected'],
      ['designs', 'Colours and theme', val('theme')],
      ['designs', 'Inspiration links', val('inspiration_links')],
      ['budget', 'Budget', val('budget')],
      ['details', 'Flavours', flavours.join(', ')],
      ['details', 'Tasting cups', val('tasting') ? 'Yes, interested' : ''],
      ['details', 'Delivery', val('delivery') + (val('venue') ? ', ' + val('venue') : '')],
      ['contact', 'Name', val('name')],
      ['contact', 'Email', val('email')],
      ['contact', 'Phone', val('phone')],
      ['contact', 'Found us through', val('source')],
      ['contact', 'Notes', val('notes')]
    ].filter(function (r) { return r[2]; });
  }

  function renderReview() {
    var dl = $('[data-review]', form);
    dl.innerHTML = rows().map(function (r) {
      return '<div><dt>' + esc(r[1]) + '</dt><dd>' + esc(r[2]) + '</dd><button type="button" class="text-btn" data-edit="' + r[0] + '">Edit</button></div>';
    }).join('');
  }

  form.addEventListener('click', function (e) {
    var edit = e.target.closest('[data-edit]');
    if (!edit) return;
    var i = steps.findIndex(function (s) { return s.dataset.step === edit.dataset.edit; });
    if (i > -1) show(i, true);
  });

  /* Draft saved in this browser so a refresh never loses answers */
  function save() {
    try {
      var data = { step: at, fields: {} };
      $$('input, select, textarea', form).forEach(function (el) {
        if (!el.name || el.name === 'website') return;
        if (el.type === 'radio' || el.type === 'checkbox') {
          if (el.checked) (data.fields[el.name] = data.fields[el.name] || []).push(el.value);
        } else if (el.value) {
          data.fields[el.name] = el.value;
        }
      });
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch (err) { /* storage unavailable */ }
  }

  function restore() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch (err) { data = null; }
    if (!data || !data.fields) return 0;
    Object.keys(data.fields).forEach(function (name) {
      var value = data.fields[name];
      $$('[name="' + name + '"]', form).forEach(function (el) {
        if (el.type === 'radio' || el.type === 'checkbox') el.checked = value.indexOf(el.value) > -1;
        else el.value = value;
      });
    });
    if (data.fields.servings) form.elements.servings.dataset.touched = '1';
    return Math.min(data.step || 0, steps.length - 1);
  }

  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (err) { /* storage unavailable */ }
  }

  /* Links from the gallery and flavours page arrive with a choice already made */
  function prefill() {
    var params = new URLSearchParams(location.search);
    var design = params.get('design');
    if (design) {
      var box = $('input[name="designs"][value="' + design.replace(/[^a-z0-9-]/g, '') + '"]', form);
      if (box) {
        box.checked = true;
        var tab = $('.design-tab[data-tab="' + box.closest('.design').dataset.collection + '"]', form);
        if (tab) tab.click();
      }
    }
    if (params.get('tasting')) form.elements.tasting.checked = true;
  }

  /* The two emails */
  function flags() {
    var f = [];
    var days = daysAway();
    var max = budgetMax();
    if (val('date_tbd')) f.push(['Date not set', 'warn']);
    else if (days !== null && days < 28) f.push(['Under 4 weeks notice', 'warn']);
    else f.push(['Date confirmed', 'ok']);
    if (max === 0) f.push(['Budget not set', 'warn']);
    else if (max && max < estimate()) f.push(['Budget below starting price', 'warn']);
    else f.push(['Budget fits', 'ok']);
    if (checked('designs').length) f.push(['Designs chosen', 'ok']);
    if (val('tasting')) f.push(['Wants tasting', 'ok']);
    return f;
  }

  function farahEmail() {
    var assets = form.dataset.assets;
    var thumbs = checked('designs').map(function (el) {
      return '<img src="' + esc(assets + el.value + '-600.webp') + '" alt="' + esc(el.dataset.label) + '">';
    }).join('');
    var subject = 'New inquiry: ' + val('occasion') + ', ' + (val('date_tbd') ? 'date TBD' : prettyDate()) + ', ' + val('servings') + ' servings';
    var table = rows().filter(function (r) { return r[1] !== 'Designs they love'; }).map(function (r) {
      return '<tr><th>' + esc(r[1]) + '</th><td>' + esc(r[2]) + '</td></tr>';
    }).join('');
    return '' +
      '<div class="mail-meta"><p><span>From</span> Cake Delight inquiries</p><p><span>Reply to</span> ' + esc(val('email')) + '</p><p><span>Subject</span> ' + esc(subject) + '</p></div>' +
      '<div class="mail-body">' +
        '<div class="flags">' + flags().map(function (f) { return '<span class="flag flag-' + f[1] + '">' + esc(f[0]) + '</span>'; }).join('') + '</div>' +
        '<p class="mail-estimate">Starting price for ' + servings() + ' servings: <strong>' + money(estimate()) + '</strong></p>' +
        (thumbs ? '<p class="mail-sub">Designs they love</p><div class="mail-thumbs">' + thumbs + '</div>' : '') +
        '<table>' + table + '</table>' +
        '<p class="mail-foot">Hit reply to answer ' + esc(val('name').split(' ')[0] || 'them') + ' directly.</p>' +
      '</div>';
  }

  function clientEmail() {
    return '' +
      '<div class="mail-meta"><p><span>From</span> Cake Delight by Farah</p><p><span>To</span> ' + esc(val('email')) + '</p><p><span>Subject</span> We received your cake inquiry</p></div>' +
      '<div class="mail-body">' +
        '<p>Hi ' + esc(val('name').split(' ')[0]) + ',</p>' +
        '<p>Thank you for your inquiry. Farah personally reviews every request and will reply within 24-48 hours. Please add us to your contacts and check your junk mail so you don\'t miss her reply.</p>' +
        '<p class="mail-sub">What happens next</p>' +
        '<ol><li>Farah sends a rough size, design concept and price.</li><li>A $100 deposit secures your date.</li><li>She sketches your custom design and refines it with you.</li><li>The balance is due seven days before your event.</li><li>Farah personally delivers and sets up your cake.</li></ol>' +
        '<p>While you wait, explore our <a href="#">flavours</a> or read the <a href="#">FAQ</a>.</p>' +
        '<p>Warmly,<br>Cake Delight by Farah</p>' +
      '</div>';
  }

  /* Sending */
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!valid()) return;
    if (val('website')) return;
    send.disabled = true;

    try {
      if (!demo) {
        var payload = { client: form.dataset.client, form_type: 'inquiry' };
        rows().forEach(function (r) { payload[r[1].toLowerCase().replace(/\s+/g, '_')] = r[2]; });
        payload.name = val('name');
        payload.email = val('email');
        payload.designs = checked('designs').map(function (el) { return el.value; }).join(', ');
        var response = await fetch(form.dataset.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        var result = await response.json();
        if (!result.success) throw new Error(result.error);
      }

      if (demo) {
        $('[data-mail-farah]').innerHTML = farahEmail();
        $('[data-mail-client]').innerHTML = clientEmail();
        demoPanel.hidden = false;
      }
      form.hidden = true;
      sent.hidden = false;
      sent.focus({ preventScroll: true });
      if (window.siteLenis) window.siteLenis.scrollTo(sent, { offset: -110 });
      else sent.scrollIntoView({ behavior: 'smooth', block: 'start' });
      clearDraft();
    } catch (err) {
      fail('Your inquiry could not be sent. Please try again, or email ' + form.dataset.email + '. Your answers are saved.');
    } finally {
      send.disabled = false;
    }
  });

  $('[data-restart]') && $('[data-restart]').addEventListener('click', function () {
    form.reset();
    delete form.elements.servings.dataset.touched;
    clearDraft();
    demoPanel.hidden = true;
    sent.hidden = true;
    form.hidden = false;
    refresh();
    show(0, true);
  });

  /* Start */
  var startAt = restore();
  prefill();
  refresh();
  steps.forEach(function (s) { s.hidden = true; });
  steps[0].hidden = false;
  at = 0;
  show(startAt, false);
})();
