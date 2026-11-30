/* ==========================================================================
   app.js — interface logic for the raffle ticket generator
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RAFFLE_CONFIG || {};
  var MAX_TICKETS = CFG.maxTickets || 2000;
  var MAX_NUMBER = CFG.maxTicketNumber || 999999;
  var ORG = CFG.org || 'BulSU Bound-Tails';
  var EVENT = CFG.event || 'Sweet Treats, Saving Paws';
  var TAGLINE = CFG.tagline || 'A Cake Raffle for a Cause';
  var PERIOD = CFG.period || 'December 1–\u20604 & 7–\u206010, 2026';
  var PREVIEW_PER_PAGE = 12;
  var CUSTOM_PER_PAGE_MAX = 24;
  var DEFAULT_PAPER = 'a4';
  var lastPreset = 3;

  var state = {
    batch: null,
    previewPage: 0,
    generating: false
  };

  var pendingForm = null;
  var lastFocused = null;

  /* ---------- Element shortcuts ---------- */
  function $(id) { return document.getElementById(id); }

  var qtyEl = $('qty');
  var startEl = $('start');
  var formEl = $('genForm');
  var perPageInputs = formEl.querySelectorAll('input[name="perPage"]');
  var paperInputs = formEl.querySelectorAll('input[name="paper"]');
  var perPageCustom = $('perPageCustom');
  var pageCustomWrap = perPageCustom ? perPageCustom.closest('.page-custom') : null;
  var perPageTrust = $('perPageTrust');
  var errorEl = $('formError');
  var livePreview = $('livePreview');
  var liveNote = $('liveNote');
  var liveBatch = $('liveBatch');
  var outputEl = $('output');
  var outputSummary = $('outputSummary');
  var ticketGrid = $('ticketGrid');
  var previewRange = $('previewRange');
  var pagerLabel = $('pagerLabel');
  var prevPageBtn = $('prevPage');
  var nextPageBtn = $('nextPage');
  var statTotal = $('statTotal');
  var statRange = $('statRange');
  var statPages = $('statPages');
  var statPagesLabel = $('statPagesLabel');
  var statPerPage = $('statPerPage');
  var pdfBtn = $('pdfBtn');
  var printBtn = $('printBtn');
  var generateBtn = $('generateBtn');
  var resetBtn = $('resetBtn');
  var resetBtn2 = $('resetBtn2');
  var modalEl = $('confirmModal');
  var confirmTitle = $('confirmTitle');
  var confirmBody = $('confirmBody');
  var confirmOk = $('confirmOk');
  var busyEl = $('busy');
  var busyTitle = $('busyTitle');
  var busyNote = $('busyNote');
  var busyBar = $('busyBar');
  var toastStack = $('toastStack');
  var printRoot = $('printRoot');

  /* ---------- Helpers ---------- */
  function pad(n, width) {
    var value = String(n);
    while (value.length < width) value = '0' + value;
    return value;
  }

  function plural(n, one, many) {
    return n === 1 ? one : many;
  }

  function formatCount(n) {
    return Number(n).toLocaleString('en-US');
  }

  function pageCountFor(total, perPage) {
    return Math.ceil(total / (perPage || 3));
  }

  function selectedPerPage() {
    var customRaw = perPageCustom ? perPageCustom.value.trim() : '';
    var customValue = customRaw === '' ? null : parseInt(customRaw, 10);

    if (customValue !== null && customValue >= 1 && customValue <= CUSTOM_PER_PAGE_MAX) {
      return customValue;
    }

    var checked = formEl.querySelector('input[name="perPage"]:checked');
    var value = checked ? parseInt(checked.value, 10) :
      (state.batch && state.batch.perPage ? state.batch.perPage : lastPreset);
    return isFinite(value) && value > 0 ? value : 3;
  }

  function selectedPaper() {
    var checked = formEl.querySelector('input[name="paper"]:checked');
    var value = checked ? checked.value :
      (state.batch && state.batch.paper ? state.batch.paper : DEFAULT_PAPER);
    return window.RafflePDF.getPaper(value).id;
  }

  function paperLabel(id) {
    return window.RafflePDF.getPaper(id).label;
  }

  function paperShort(id) {
    return window.RafflePDF.getPaper(id).short;
  }

  function currentLayout() {
    return window.RafflePDF.getLayout(selectedPerPage(), selectedPaper());
  }

  function perPageLabel(n, paperId) {
    return n + ' ' + plural(n, 'ticket', 'tickets') + ' per ' +
      paperLabel(paperId || selectedPaper()) + ' page';
  }

  function stripDigits(value) {
    return String(value).replace(/[^\d]/g, '');
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function () { resolve(); });
    });
  }

  function setNumberFontSize(span, value) {
    var len = String(value).length;
    if (len > 3) span.setAttribute('data-len', String(Math.min(len, 6)));
    else span.removeAttribute('data-len');
  }

  /* ---------- Live preview ---------- */
  function buildLivePreview() {
    var startRaw = stripDigits(startEl.value) || '001';
    var start = parseInt(startRaw, 10) || 1;
    var digits = Math.max(3, startRaw.length);
    var first = pad(start, digits);

    window.Ticket.unobserve(livePreview);
    livePreview.innerHTML = window.Ticket.render(first);
    var ticket = livePreview.querySelector('.ticket');
    if (ticket) {
      window.Ticket.observe(livePreview);
      window.Ticket.fit(livePreview);
    }
    updateLivePreview();
  }

  function updateLivePreview() {
    var ticket = livePreview.querySelector('.ticket');
    if (!ticket) return;

    var startRaw = stripDigits(startEl.value) || '001';
    var start = parseInt(startRaw, 10) || 1;
    var qty = parseInt(qtyEl.value, 10);
    var validQty = Number.isFinite(qty) && qty > 0 ? Math.min(qty, 100000) : 0;

    var endGuess = validQty ? start + validQty - 1 : start;
    var digits = Math.max(3, startRaw.length, String(endGuess).length);
    var first = pad(start, digits);
    var perPage = selectedPerPage();
    var paper = selectedPaper();

    var numberEls = ticket.querySelectorAll('.ticket__number, .ticket__stub-number');
    for (var n = 0; n < numberEls.length; n++) {
      numberEls[n].textContent = first;
      setNumberFontSize(numberEls[n], first);
    }

    liveNote.textContent = 'Ticket No. ' + first;

    if (validQty) {
      var last = pad(endGuess, digits);
      var pages = pageCountFor(validQty, perPage);
      liveBatch.textContent = formatCount(validQty) + ' tickets · ' + first + ' → ' + last +
        ' · ' + pages + ' ' + paperShort(paper) + ' ' + plural(pages, 'page', 'pages') +
        ' · ' + perPage + ' per page';
    } else {
      liveBatch.textContent = 'Enter a quantity to preview your batch.';
    }
  }

  /* ---------- Validation ---------- */
  function validateForm() {
    var qtyRaw = qtyEl.value.trim();
    var startRaw = stripDigits(startEl.value);
    var customRaw = perPageCustom ? perPageCustom.value.trim() : '';

    if (customRaw !== '') {
      var customPerPage = parseInt(customRaw, 10);
      if (!/^\d+$/.test(customRaw) || !Number.isInteger(customPerPage) ||
          customPerPage < 1 || customPerPage > CUSTOM_PER_PAGE_MAX) {
        return {
          ok: false,
          error: 'Enter a custom tickets-per-page number from 1 to ' +
            CUSTOM_PER_PAGE_MAX + ', or clear the custom box to use a preset.'
        };
      }
    }

    if (qtyRaw === '') {
      return { ok: false, error: 'Please enter how many tickets you would like to make.' };
    }

    var qty = Number(qtyRaw);

    if (!Number.isInteger(qty) || qty < 1) {
      return { ok: false, error: 'Enter a whole number of tickets — 1 or more.' };
    }

    if (qty > MAX_TICKETS) {
      return { ok: false, error: 'Let’s keep each batch to ' + formatCount(MAX_TICKETS) + ' tickets or fewer.' };
    }

    if (startEl.value.trim() === '') {
      return { ok: false, error: 'Add a starting ticket number — for example, 001.' };
    }

    if (startEl.value.trim() !== startRaw) {
      return { ok: false, error: 'Use digits only for the starting ticket number.' };
    }

    if (startRaw.length > String(MAX_NUMBER).length) {
      return { ok: false, error: 'Starting numbers can have up to ' + String(MAX_NUMBER).length + ' digits.' };
    }

    var start = parseInt(startRaw, 10);

    if (!start || start < 1) {
      return { ok: false, error: 'Start at 1 or higher — like 001, 002, 003…' };
    }

    var end = start + qty - 1;

    if (end > MAX_NUMBER) {
      return {
        ok: false,
        error: 'That batch would end at ' + formatCount(end) + ', past ' + formatCount(MAX_NUMBER) + '. Lower the quantity or the starting number.'
      };
    }

    return {
      ok: true,
      count: qty,
      start: start,
      end: end,
      startRaw: startRaw,
      digits: Math.max(3, startRaw.length, String(end).length)
    };
  }

  function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    formEl.classList.remove('shake');
    /* restart the animation */
    void formEl.offsetWidth;
    formEl.classList.add('shake');
    qtyEl.setAttribute('aria-invalid', 'true');
    startEl.setAttribute('aria-invalid', 'true');
  }

  function clearError() {
    errorEl.hidden = true;
    errorEl.textContent = '';
    qtyEl.removeAttribute('aria-invalid');
    startEl.removeAttribute('aria-invalid');
    formEl.classList.remove('shake');
  }

  /* ---------- Batch creation ---------- */
  function createBatch(formData) {
    var tickets = [];
    for (var i = 0; i < formData.count; i++) {
      tickets.push(pad(formData.start + i, formData.digits));
    }

    var layout = currentLayout();
    var paper = selectedPaper();

    state.batch = {
      tickets: tickets,
      count: tickets.length,
      start: formData.start,
      end: formData.end,
      first: tickets[0],
      last: tickets[tickets.length - 1],
      pages: pageCountFor(tickets.length, layout.perPage),
      perPage: layout.perPage,
      paper: paper,
      layout: layout,
      createdAt: new Date()
    };

    state.previewPage = 0;
    printRoot.innerHTML = '';
    renderOutput();
    updateLivePreview();
  }

  function batchSummary(batch) {
    return formatCount(batch.count) + ' ' +
      plural(batch.count, 'ticket', 'tickets') + ' · No. ' + batch.first + '–' + batch.last +
      ' · ' + batch.pages + ' ' + paperShort(batch.paper) + ' ' +
      plural(batch.pages, 'page', 'pages') +
      ' · ' + batch.perPage + ' per page';
  }

  function renderOutput() {
    var batch = state.batch;
    if (!batch) return;

    outputEl.hidden = false;

    outputSummary.textContent = batchSummary(batch);

    statTotal.textContent = formatCount(batch.count);
    statRange.textContent = batch.first + '–' + batch.last;
    statPages.textContent = batch.pages;
    if (statPagesLabel) statPagesLabel.textContent = paperLabel(batch.paper) + ' pages';
    statPerPage.textContent = batch.perPage;

    renderPreviewPage(0);

    requestAnimationFrame(function () {
      outputEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function renderPreviewPage(page) {
    var batch = state.batch;
    if (!batch) return;

    var pages = Math.max(1, Math.ceil(batch.count / PREVIEW_PER_PAGE));
    page = Math.max(0, Math.min(page, pages - 1));
    state.previewPage = page;

    var from = page * PREVIEW_PER_PAGE;
    var to = Math.min(from + PREVIEW_PER_PAGE, batch.count);
    var slice = batch.tickets.slice(from, to);

    window.Ticket.unobserve(ticketGrid);
    ticketGrid.innerHTML = slice.map(function (number) {
      return window.Ticket.render(number);
    }).join('');

    window.Ticket.observe(ticketGrid);
    requestAnimationFrame(function () {
      window.Ticket.fit(ticketGrid);
    });

    previewRange.textContent = 'Showing ' + (from + 1) + '–' + to + ' of ' + formatCount(batch.count);
    pagerLabel.textContent = (page + 1) + ' / ' + pages;
    prevPageBtn.disabled = page === 0;
    nextPageBtn.disabled = page >= pages - 1;
  }

  /* ---------- Generate / replace ---------- */
  function handleSubmit(event) {
    event.preventDefault();
    var result = validateForm();

    if (!result.ok) {
      showError(result.error);
      return;
    }

    clearError();

    if (state.batch) {
      pendingForm = result;
      openConfirm(result);
      return;
    }

    createBatch(result);
    showToast('Fresh batch created — ' + formatCount(result.count) + ' ' +
      plural(result.count, 'ticket', 'tickets') + ' numbered and ready.');
  }

  /* ---------- Confirmation modal ---------- */
  function openConfirm(result) {
    var batch = state.batch;
    lastFocused = document.activeElement;

    confirmTitle.textContent = 'Replace this batch?';
    confirmBody.textContent = 'You already have ' + formatCount(batch.count) + ' ' +
      plural(batch.count, 'ticket', 'tickets') + ' (No. ' + batch.first + '–' + batch.last +
      '). Generating again will replace them with ' + formatCount(result.count) + ' new ' +
      plural(result.count, 'ticket', 'tickets') + ' starting at ' + pad(result.start, result.digits) + '.';
    confirmOk.textContent = 'Replace batch';

    modalEl.hidden = false;
    document.body.classList.add('no-scroll');
    setTimeout(function () { confirmOk.focus(); }, 30);
  }

  function closeConfirm() {
    modalEl.hidden = true;
    pendingForm = null;
    if (!busyEl.hidden) return;
    document.body.classList.remove('no-scroll');
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  function confirmReplacement() {
    var result = pendingForm;
    closeConfirm();
    if (!result) return;

    createBatch(result);
    showToast('Batch replaced — ' + formatCount(result.count) + ' new ' +
      plural(result.count, 'ticket', 'tickets') + ' generated.');
  }

  /* ---------- Page layout ---------- */
  function updatePrintPageSize(paperId) {
    var paper = window.RafflePDF.getPaper(paperId);
    var style = $('printPageSize');
    if (!style) {
      style = document.createElement('style');
      style.id = 'printPageSize';
      document.head.appendChild(style);
    }
    style.textContent = '@media print { @page { size: ' +
      paper.w + 'mm ' + paper.h + 'mm; margin: 0; } }';
  }

  function syncPerPageLabel() {
    if (perPageTrust) perPageTrust.textContent = perPageLabel(selectedPerPage());
  }

  function setCustomActive(active) {
    if (pageCustomWrap) pageCustomWrap.classList.toggle('is-active', Boolean(active));
  }

  function handlePresetChange(input) {
    lastPreset = parseInt(input.value, 10) || 3;

    if (perPageCustom) {
      perPageCustom.value = '';
      perPageCustom.removeAttribute('aria-invalid');
    }

    setCustomActive(false);
    clearError();
    handlePerPageChange(false);
  }

  function handleCustomInput() {
    if (!perPageCustom) return;

    var cleaned = stripDigits(perPageCustom.value).slice(0, 2);
    if (perPageCustom.value !== cleaned) perPageCustom.value = cleaned;

    var hasValue = cleaned !== '';
    var value = hasValue ? parseInt(cleaned, 10) : null;
    var valid = value !== null && value >= 1 && value <= CUSTOM_PER_PAGE_MAX;

    setCustomActive(valid);

    if (hasValue && !valid) {
      perPageCustom.setAttribute('aria-invalid', 'true');
      clearError();
      return;
    }

    perPageCustom.removeAttribute('aria-invalid');

    if (valid) {
      for (var i = 0; i < perPageInputs.length; i++) perPageInputs[i].checked = false;
    } else {
      /* Empty box: go back to the last preset the user picked. */
      for (var j = 0; j < perPageInputs.length; j++) {
        perPageInputs[j].checked = parseInt(perPageInputs[j].value, 10) === lastPreset;
      }
    }

    clearError();
    handlePerPageChange(true);
  }

  function handlePaperChange() {
    var paper = selectedPaper();
    updatePrintPageSize(paper);
    syncPerPageLabel();
    if (statPagesLabel) statPagesLabel.textContent = paperLabel(paper) + ' pages';

    if (state.batch) {
      var layout = currentLayout();
      state.batch.paper = paper;
      state.batch.layout = layout;
      state.batch.pages = pageCountFor(state.batch.count, layout.perPage);
      printRoot.innerHTML = '';

      outputSummary.textContent = batchSummary(state.batch);
      statPages.textContent = state.batch.pages;

      showToast('Paper set to ' + paperLabel(paper) + '.');
    }

    updateLivePreview();
  }

  function handlePerPageChange(quiet) {
    var layout = currentLayout();
    syncPerPageLabel();

    if (state.batch) {
      state.batch.perPage = layout.perPage;
      state.batch.paper = layout.paper;
      state.batch.layout = layout;
      state.batch.pages = pageCountFor(state.batch.count, layout.perPage);
      printRoot.innerHTML = '';

      outputSummary.textContent = batchSummary(state.batch);
      statPages.textContent = state.batch.pages;
      if (statPagesLabel) statPagesLabel.textContent = paperLabel(layout.paper) + ' pages';
      statPerPage.textContent = state.batch.perPage;

      if (!quiet) showToast('Layout updated — ' + perPageLabel(layout.perPage) + '.');
    }

    updateLivePreview();
  }

  /* ---------- Reset ---------- */
  function resetEverything() {
    state.batch = null;
    state.previewPage = 0;

    outputEl.hidden = true;
    ticketGrid.innerHTML = '';
    printRoot.innerHTML = '';
    outputSummary.textContent = '';
    statTotal.textContent = '0';
    statRange.textContent = '—';
    statPages.textContent = '0';
    statPerPage.textContent = '3';
    previewRange.textContent = '';
    pagerLabel.textContent = '';
    clearError();

    qtyEl.value = '100';
    startEl.value = '001';
    lastPreset = 3;

    if (perPageCustom) {
      perPageCustom.value = '';
      perPageCustom.removeAttribute('aria-invalid');
    }
    setCustomActive(false);

    for (var i = 0; i < perPageInputs.length; i++) {
      perPageInputs[i].checked = perPageInputs[i].value === '3';
    }
    for (var p = 0; p < paperInputs.length; p++) {
      paperInputs[p].checked = paperInputs[p].value === DEFAULT_PAPER;
    }
    updatePrintPageSize(DEFAULT_PAPER);
    if (statPagesLabel) statPagesLabel.textContent = paperLabel(DEFAULT_PAPER) + ' pages';
    syncPerPageLabel();

    updateLivePreview();
    showToast('All clear — ready for a fresh batch.');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- Busy overlay ---------- */
  function showBusy(title, note, percent) {
    busyTitle.textContent = title;
    busyNote.textContent = note || '';
    busyBar.style.width = Math.max(2, percent || 4) + '%';
    busyEl.hidden = false;
    document.body.classList.add('no-scroll');
  }

  function updateBusy(percent, note) {
    busyBar.style.width = Math.max(2, Math.min(100, percent)) + '%';
    if (note) busyNote.textContent = note;
  }

  function hideBusy() {
    busyEl.hidden = true;
    if (modalEl.hidden) document.body.classList.remove('no-scroll');
  }

  function setWorking(isWorking) {
    state.generating = isWorking;
    pdfBtn.disabled = isWorking;
    printBtn.disabled = isWorking;
    generateBtn.disabled = isWorking;
    resetBtn.disabled = isWorking;
    resetBtn2.disabled = isWorking;
  }

  /* ---------- PDF ---------- */
  async function downloadPdf() {
    if (!state.batch || state.generating) return;

    setWorking(true);
    showBusy('Baking your PDF…', 'Warming up the oven.', 4);
    await nextFrame();

    try {
      var batch = state.batch;
      var result = await window.RafflePDF.exportBatch(batch, {
        onProgress: function (progress, message) {
          updateBusy(progress * 100, message);
        }
      });

      hideBusy();
      showToast('PDF ready! ' + formatCount(batch.count) + ' ' +
        plural(batch.count, 'ticket', 'tickets') + ' across ' + result.pages + ' ' +
        paperShort(batch.paper) + ' ' + plural(result.pages, 'page', 'pages') + '.');
    } catch (error) {
      console.error(error);
      hideBusy();
      showToast('Sorry, the PDF could not be created. Please try again — your tickets are safe.', 'error');
    } finally {
      setWorking(false);
    }
  }

  /* ---------- Print ---------- */
  function buildPrintPages() {
    var batch = state.batch;
    if (!batch) return;

    var layout = window.RafflePDF.getLayout(batch.perPage, batch.paper);
    var perPage = layout.perPage;
    var pages = [];
    for (var i = 0; i < batch.tickets.length; i += perPage) {
      pages.push(batch.tickets.slice(i, i + perPage));
    }

    updatePrintPageSize(batch.paper);

    var printTop = layout.top - layout.cutPad;
    var printGap = layout.gap - layout.cutPad * 2;
    var printScale = layout.ticketW * (96 / 25.4) / 900;
    var pageStyle = '--print-page-w:' + layout.pageW + 'mm;' +
      '--print-page-h:' + layout.pageH + 'mm;' +
      '--print-top:' + printTop + 'mm;' +
      '--print-gap:' + printGap + 'mm;' +
      '--print-cols:' + layout.cols + ';' +
      '--ticket-w:' + layout.ticketW + 'mm;' +
      '--ticket-h:' + layout.ticketH + 'mm;' +
      '--ticket-scale:' + printScale + ';';

    printRoot.innerHTML = pages.map(function (pageTickets, index) {
      var cuts = pageTickets.map(function (number) {
        return '<div class="print-cut">' + window.Ticket.render(number) + '</div>';
      }).join('');

      return '<section class="print-page" style="' + pageStyle + '">' + cuts +
        '<div class="print-page__foot">Page ' + (index + 1) + ' of ' + pages.length +
        '<span>•</span>' + EVENT + '<span>•</span>' + ORG + '</div>' +
        '</section>';
    }).join('');

    var tickets = printRoot.querySelectorAll('.ticket');
    for (var t = 0; t < tickets.length; t++) {
      tickets[t].setAttribute('data-print', '');
    }
  }

  async function printTickets() {
    if (!state.batch || state.generating) return;

    var batch = state.batch;
    setWorking(true);
    showBusy('Preparing the printer…', 'Laying out ' + batch.pages + ' ' +
      paperShort(batch.paper) + ' ' + plural(batch.pages, 'page', 'pages') + '.', 15);
    await nextFrame();

    try {
      buildPrintPages();
      updateBusy(75, 'Checking every ticket number…');
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch (err) { /* ignore */ }
      }
      await nextFrame();
      await new Promise(function (resolve) { setTimeout(resolve, 150); });
      hideBusy();
      showToast('Print tip: choose ' + paperLabel(batch.paper) + ' paper and turn on “Background graphics” for full colour.');
      window.print();
    } catch (error) {
      console.error(error);
      hideBusy();
      showToast('The print view could not be prepared. Try downloading the PDF instead.', 'error');
    } finally {
      setWorking(false);
    }
  }

  /* ---------- Toasts ---------- */
  function showToast(message, variant) {
    var el = document.createElement('div');
    el.className = 'toast' + (variant === 'error' ? ' toast--error' : '');

    var icon = document.createElement('span');
    icon.className = 'toast__icon';
    icon.innerHTML = variant === 'error'
      ? '<svg class="icon" aria-hidden="true"><use href="#i-close"></use></svg>'
      : '<svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg>';

    var text = document.createElement('span');
    text.textContent = message;

    el.appendChild(icon);
    el.appendChild(text);
    toastStack.appendChild(el);

    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); }, 300);
    }, 5200);
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    formEl.addEventListener('submit', handleSubmit);

    qtyEl.addEventListener('input', function () {
      clearError();
      updateLivePreview();
    });

    startEl.addEventListener('input', function () {
      var cleaned = stripDigits(startEl.value).slice(0, String(MAX_NUMBER).length);
      if (startEl.value !== cleaned) startEl.value = cleaned;
      clearError();
      updateLivePreview();
    });

    for (var p = 0; p < perPageInputs.length; p++) {
      perPageInputs[p].addEventListener('change', function () {
        handlePresetChange(this);
      });
    }

    for (var q = 0; q < paperInputs.length; q++) {
      paperInputs[q].addEventListener('change', handlePaperChange);
    }

    if (perPageCustom) {
      perPageCustom.addEventListener('input', handleCustomInput);
    }

    prevPageBtn.addEventListener('click', function () {
      renderPreviewPage(state.previewPage - 1);
    });

    nextPageBtn.addEventListener('click', function () {
      renderPreviewPage(state.previewPage + 1);
    });

    resetBtn.addEventListener('click', resetEverything);
    resetBtn2.addEventListener('click', resetEverything);
    pdfBtn.addEventListener('click', downloadPdf);
    printBtn.addEventListener('click', printTickets);

    confirmOk.addEventListener('click', confirmReplacement);

    /* Ctrl/Cmd + P works too: make sure the print pages exist. */
    window.addEventListener('beforeprint', function () {
      if (state.batch && !printRoot.children.length) buildPrintPages();
    });

    modalEl.addEventListener('click', function (event) {
      if (event.target.closest('[data-close]')) closeConfirm();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !modalEl.hidden) closeConfirm();
    });

    /* Keep a simple focus loop inside the confirm dialog. */
    modalEl.addEventListener('keydown', function (event) {
      if (event.key !== 'Tab') return;
      var focusables = modalEl.querySelectorAll('button:not([disabled])');
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  /* ---------- Init ---------- */
  function applyConfig() {
    var values = { org: ORG, event: EVENT, tagline: TAGLINE, period: PERIOD };

    Object.keys(values).forEach(function (key) {
      document.querySelectorAll('[data-raffle-' + key + ']').forEach(function (el) {
        el.textContent = values[key];
      });
    });

    qtyEl.max = String(MAX_TICKETS);
    startEl.maxLength = String(MAX_NUMBER).length;
    $('qtyHint').textContent = 'Up to ' + formatCount(MAX_TICKETS) + ' tickets at a time.';
  }

  function init() {
    applyConfig();

    var initialPreset = formEl.querySelector('input[name="perPage"]:checked');
    lastPreset = initialPreset ? parseInt(initialPreset.value, 10) || 3 : 3;

    updatePrintPageSize(selectedPaper());
    if (statPagesLabel) statPagesLabel.textContent = paperLabel(selectedPaper()) + ' pages';

    document.querySelectorAll('[data-logo]').forEach(function (img) {
      if (window.BBT_LOGO) img.src = window.BBT_LOGO;
    });

    buildLivePreview();
    bindEvents();
    syncPerPageLabel();
    updateLivePreview();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        window.Ticket.fit(livePreview);
      });
    }
  }

  init();
})();
