/* ==========================================================================
   tickets.js — builds the raffle ticket markup (preview + PDF capture + print)
   The ticket is drawn on a fixed 900 × 400 canvas and scaled down to fit.
   ========================================================================== */
(function () {
  'use strict';

  var WIDTH = 900;

  var CFG = window.RAFFLE_CONFIG || {};
  var ORG = CFG.org || 'BulSU Bound-Tails';
  var EVENT = CFG.event || 'Sweet Treats, Saving Paws';
  var TAGLINE = CFG.tagline || 'A Cake Raffle for a Cause';
  var PERIOD = CFG.period || 'December 1–\u20604 & 7–\u206010, 2026';

  /* "Sweet Treats, Saving Paws" prints on two lines, like the poster. */
  function eventTitleHtml() {
    var parts = EVENT.split(',');
    if (parts.length > 1) {
      return '<span>' + parts[0].trim() + ',</span><span>' +
        parts.slice(1).join(',').trim() + '</span>';
    }
    return '<span>' + EVENT + '</span>';
  }

  /* Official logo, embedded so PDF capture works offline and without CORS. */
  var LOGO = window.BBT_LOGO || 'assets/logo-bbt-small.jpg';

  function pawSvg(className) {
    return '' +
      '<svg class="' + className + '" viewBox="0 0 24 24" aria-hidden="true">' +
        '<g fill="currentColor">' +
          '<ellipse cx="6.3" cy="10" rx="2" ry="2.6" transform="rotate(-20 6.3 10)"/>' +
          '<ellipse cx="10" cy="6.7" rx="2" ry="2.7"/>' +
          '<ellipse cx="14" cy="6.7" rx="2" ry="2.7"/>' +
          '<ellipse cx="17.7" cy="10" rx="2" ry="2.6" transform="rotate(20 17.7 10)"/>' +
          '<path d="M12 11.3c3 0 5.5 2.2 5.5 4.5 0 1.8-1.5 2.9-3.3 2.4-1.5-.4-2.9-.4-4.4 0-1.8.5-3.3-.6-3.3-2.4 0-2.3 2.5-4.5 5.5-4.5z"/>' +
        '</g>' +
      '</svg>';
  }

  function heartSvg(className) {
    return '<svg class="' + className + '" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path fill="currentColor" d="M12 20.4S4.5 15.8 4.5 10.5A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.9c0 5.3-7.5 9.9-7.5 9.9z"/>' +
      '</svg>';
  }

  function sparkleSvg(className) {
    return '<svg class="' + className + '" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path fill="currentColor" d="M12 1.8c.72 5.4 4.2 8.88 9.6 9.6-5.4.72-8.88 4.2-9.6 9.6-.72-5.4-4.2-8.88-9.6-9.6 5.4-.72 8.88-4.2 9.6-9.6z"/>' +
      '</svg>';
  }

  function calendarSvg() {
    return '' +
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
        '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
          '<rect x="3.4" y="5.4" width="17.2" height="15.2" rx="3"/>' +
          '<path d="M3.4 10.6h17.2M8.2 3.4v4M15.8 3.4v4"/>' +
        '</g>' +
        '<circle cx="8.4" cy="14.8" r="1.05" fill="currentColor"/>' +
        '<circle cx="12" cy="14.8" r="1.05" fill="currentColor"/>' +
        '<circle cx="15.6" cy="14.8" r="1.05" fill="currentColor"/>' +
      '</svg>';
  }

  function cakeSvg() {
    return '' +
      '<svg class="ticket__cake" viewBox="0 0 130 130" aria-hidden="true">' +
        '<ellipse cx="65" cy="116" rx="45" ry="7" fill="#e7f5fe"/>' +
        '<g fill="none" stroke="#5f9ec8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M24 110h82"/>' +
          '<path d="M31 88h68v19a3 3 0 0 1-3 3H34a3 3 0 0 1-3-3z" fill="#fff8e7"/>' +
          '<path d="M31 88c5 0 5-7 10-7s5 7 10 7 5-7 10-7 5 7 10 7 5-7 10-7 5 7 10 7 5-7 10-7" fill="#ffffff"/>' +
          '<path d="M42 101c3.5-3.5 7-3.5 10.5 0s7 3.5 10.5 0 7-3.5 10.5 0 7 3.5 10.5 0" stroke="#8ab9d7" stroke-width="2.2"/>' +
          '<path d="M41 88V66a3 3 0 0 1 3-3h42a3 3 0 0 1 3 3v22" fill="#fff8e7"/>' +
          '<path d="M41 70c5 0 5-7 10-7s5 7 10 7 5-7 10-7 5 7 10 7 5-7 10-7" fill="#ffffff"/>' +
          '<path d="M65 63V51"/>' +
          '<circle cx="65" cy="46" r="7" fill="#ffd66f"/>' +
          '<path d="M65 39q5-6 11-3" stroke-width="2.4"/>' +
          '<circle cx="52" cy="79" r="2.6" fill="#8ab9d7" stroke="none"/>' +
          '<circle cx="78" cy="79" r="2.6" fill="#8ab9d7" stroke="none"/>' +
          '<circle cx="65" cy="99" r="2.6" fill="#8ab9d7" stroke="none"/>' +
          '<path d="M48 57l1.8 1.8M81 57l-1.8 1.8" stroke="#f0c659" stroke-width="2.2"/>' +
        '</g>' +
      '</svg>';
  }

  /**
   * Render one ticket.
   * @param {string} number  Formatted ticket number, e.g. "007"
   * @param {{capture?: boolean}} [opts]
   */
  function render(number, opts) {
    opts = opts || {};
    var safeNumber = String(number).replace(/[^\d]/g, '');
    var digits = safeNumber.length;
    var lenAttr = digits > 3 ? ' data-len="' + Math.min(digits, 6) + '"' : '';

    return '' +
      '<article class="ticket' + (opts.capture ? ' is-capture' : '') + '" data-number="' + safeNumber + '">' +
        '<div class="ticket__inner">' +
          '<div class="ticket__gingham" aria-hidden="true"></div>' +

          '<div class="ticket__frame">' +
            '<aside class="ticket__stub">' +
              '<span class="ticket__pawmark" aria-hidden="true">' + pawSvg('ticket__pawmark-svg') + '</span>' +
              '<div class="ticket__stub-head">' +
                '<span class="ticket__stub-orn" aria-hidden="true">' + sparkleSvg('') + sparkleSvg('') + sparkleSvg('') + '</span>' +
                '<span class="ticket__stub-label">Raffle Ticket</span>' +
              '</div>' +
              '<div class="ticket__fields">' +
                '<div class="ticket__field">' +
                  '<span class="ticket__field-label">Name</span>' +
                  '<span class="ticket__field-line" aria-hidden="true"></span>' +
                '</div>' +
                '<div class="ticket__field">' +
                  '<span class="ticket__field-label">Contact Number</span>' +
                  '<span class="ticket__field-line" aria-hidden="true"></span>' +
                '</div>' +
                '<div class="ticket__field">' +
                  '<span class="ticket__field-label">Student ID No. (if applicable)</span>' +
                  '<span class="ticket__field-line" aria-hidden="true"></span>' +
                '</div>' +
                '<div class="ticket__field ticket__field--address">' +
                  '<span class="ticket__field-label">Facebook Name</span>' +
                  '<span class="ticket__field-lines" aria-hidden="true">' +
                    '<span></span><span></span>' +
                  '</span>' +
                '</div>' +
              '</div>' +
              '<div class="ticket__number-block">' +
                '<span class="ticket__no-word">Ticket No.</span>' +
                '<span class="ticket__number-box">' +
                  '<span class="ticket__number"' + lenAttr + '>' + safeNumber + '</span>' +
                '</span>' +
              '</div>' +
            '</aside>' +

            '<div class="ticket__main">' +
              '<div class="ticket__brand">' +
                '<span class="ticket__logo">' +
                  '<img src="' + LOGO + '" alt="BulSU Bound-Tails logo">' +
                '</span>' +
                '<span class="ticket__org">' +
                  '<span class="ticket__org-name">' + ORG + '</span>' +
                  '<span class="ticket__org-tag">Bulacan State University &middot; Student Organization</span>' +
                '</span>' +
                cakeSvg() +
              '</div>' +

              '<h3 class="ticket__title">' + eventTitleHtml() + '</h3>' +

              '<p class="ticket__tagline">' +
                sparkleSvg('ticket__tagline-star') +
                '<span>' + TAGLINE + '</span>' +
                '<span class="ticket__tagline-line" aria-hidden="true"></span>' +
                heartSvg('ticket__tagline-heart') +
              '</p>' +

              '<div class="ticket__main-bottom">' +
                '<div class="ticket__meta">' +
                  '<span class="ticket__date">' + calendarSvg() + PERIOD + '</span>' +
                  '<span class="ticket__thanks">Thank you for supporting our furry friends!</span>' +
                '</div>' +
                '<div class="ticket__duplicate">' +
                  '<span class="ticket__duplicate-label">Organizer</span>' +
                  '<span class="ticket__stub-number-box">' +
                    '<span class="ticket__stub-number"' + lenAttr + '>' + safeNumber + '</span>' +
                  '</span>' +
                  '<span class="ticket__duplicate-note">Drawn ticket</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  /** Scale every ticket inside a container so it fits its slot. */
  function fit(container) {
    var tickets = (container || document).querySelectorAll('.ticket:not([data-print])');
    for (var i = 0; i < tickets.length; i++) {
      var el = tickets[i];
      var width = el.clientWidth;
      if (width > 0) {
        el.style.setProperty('--scale', String(width / WIDTH));
      }
    }
  }

  var observer = null;
  function observe(container) {
    var tickets = (container || document).querySelectorAll('.ticket:not([data-print])');

    if (!('ResizeObserver' in window)) {
      fit(container);
      window.addEventListener('resize', function () { fit(container); });
      return;
    }

    if (!observer) {
      observer = new ResizeObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var el = entries[i].target;
          if (el.hasAttribute('data-print')) continue;
          var w = entries[i].contentRect.width;
          if (w > 0) el.style.setProperty('--scale', String(w / WIDTH));
        }
      });
    }

    for (var i = 0; i < tickets.length; i++) {
      observer.observe(tickets[i]);
    }
  }

  /** Stop watching tickets that are about to be replaced. */
  function unobserve(container) {
    if (!observer) return;
    var tickets = (container || document).querySelectorAll('.ticket');
    for (var i = 0; i < tickets.length; i++) {
      observer.unobserve(tickets[i]);
    }
  }

  window.Ticket = {
    WIDTH: WIDTH,
    HEIGHT: 400,
    render: render,
    fit: fit,
    observe: observe,
    unobserve: unobserve
  };
})();
