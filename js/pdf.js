/* ==========================================================================
   pdf.js — PDF export for the raffle tickets
   --------------------------------------------------------------------------
   • One crisp, high-resolution render of the ticket artwork is reused on
     every ticket (keeps the PDF small and fast).
   • Ticket numbers are drawn as vector text with the same rounded typeface,
     so every number is sharp and unique.
   • Pages are calculated from the real printable area of the chosen paper
     stock, with dashed cut guides around every ticket.
   ========================================================================== */
(function () {
  'use strict';

  var TICKET_W = 180;
  var TICKET_H = 80;
  var GAP = 6;
  var CUT_PAD = 2;

  /* Supported paper stocks, in millimetres. */
  var PAPERS = {
    a4:    { id: 'a4',    label: 'A4',         short: 'A4',         w: 210,   h: 297 },
    short: { id: 'short', label: 'Short bond', short: 'short bond', w: 215.9, h: 279.4 },
    long:  { id: 'long',  label: 'Long bond',  short: 'long bond',  w: 215.9, h: 330.2 }
  };
  var DEFAULT_PAPER = 'a4';
  var PAGE_SIDE_MARGIN = 6;
  var PAGE_MARGIN = 10;

  function paperFor(id) {
    return PAPERS[id] || PAPERS[DEFAULT_PAPER];
  }

  var CFG = window.RAFFLE_CONFIG || {};
  var ORG = CFG.org || 'BulSU Bound-Tails';
  var EVENT = CFG.event || 'Sweet Treats, Saving Paws';
  var TAGLINE = CFG.tagline || 'A Cake Raffle for a Cause';
  var PERIOD = CFG.period || 'December 1–\u20604 & 7–\u206010, 2026';

  var SUPPORTED_PER_PAGE = [3, 4, 6, 8, 10];

  var NUMBER_PX = { 1: 76, 2: 76, 3: 76, 4: 68, 5: 56, 6: 48 };
  var STUB_NUMBER_PX = { 1: 32, 2: 32, 3: 32, 4: 28, 5: 23, 6: 18 };

  /* These grids fill the page most evenly while keeping tickets readable. */
  var PREFERRED_COLUMNS = { 3: 1, 4: 1, 6: 1, 8: 2, 10: 2 };

  /**
   * Work out the grid for a requested number of tickets per page.
   * Preferred grids keep preset sheets balanced; custom counts may leave a
   * partially filled final row. The ticket keeps its 900:400 aspect ratio and
   * is sized to fit inside the chosen paper's printable area.
   */
  function layoutFor(perPage, paperId) {
    perPage = parseInt(perPage, 10);
    if (!isFinite(perPage) || perPage < 1) perPage = 3;

    var paper = paperFor(paperId);
    var contentH = paper.h - PAGE_MARGIN * 2;
    var preferredCols = PREFERRED_COLUMNS[perPage] || 0;
    var best = null;

    for (var cols = 1; cols <= perPage; cols++) {
      if (preferredCols && cols !== preferredCols) continue;

      var rows = Math.ceil(perPage / cols);
      var widthLimit = Math.min(TICKET_W,
        (paper.w - PAGE_SIDE_MARGIN * 2 - (cols - 1) * GAP) / cols);
      var heightLimit = (contentH - (rows - 1) * GAP) / rows;
      var ticketW = Math.min(widthLimit, heightLimit * (TICKET_W / TICKET_H));

      if (ticketW <= 0) continue;

      if (!best || ticketW > best.ticketW + 0.001) {
        var ticketH = ticketW * (TICKET_H / TICKET_W);
        var gridW = cols * ticketW + (cols - 1) * GAP;
        var gridH = rows * ticketH + (rows - 1) * GAP;

        best = {
          perPage: perPage,
          paper: paper.id,
          pageW: paper.w,
          pageH: paper.h,
          cols: cols,
          rows: rows,
          ticketW: ticketW,
          ticketH: ticketH,
          gap: GAP,
          cutPad: CUT_PAD,
          left: (paper.w - gridW) / 2,
          top: PAGE_MARGIN + (contentH - gridH) / 2
        };
      }
    }

    return best;
  }

  var DEFAULT_LAYOUT = layoutFor(3);

  function nextFrame() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function () { resolve(); });
    });
  }

  async function loadFonts() {
    if (!document.fonts) return;
    try {
      await Promise.all([
        document.fonts.load('800 94px Sniglet'),
        document.fonts.load('800 61px "Baloo 2"'),
        document.fonts.load('700 16px "Baloo 2"'),
        document.fonts.load('600 13px Quicksand')
      ]);
      await document.fonts.ready;
    } catch (err) {
      /* Font loading errors are non-fatal — fallback fonts still render. */
      console.warn('Font preload warning:', err);
    }
  }

  function waitForImages(root) {
    var images = Array.prototype.slice.call(root.querySelectorAll('img'));
    return Promise.all(images.map(function (img) {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise(function (resolve) {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
        /* Safety net in case the events already fired. */
        setTimeout(resolve, 1500);
      });
    }));
  }

  /* Render the artwork once, without the numbers, and measure both slots. */
  async function captureTicket() {
    await loadFonts();

    var stage = document.createElement('div');
    stage.setAttribute('aria-hidden', 'true');
    stage.style.cssText = 'position:fixed;left:-12000px;top:0;width:900px;height:400px;' +
      'overflow:hidden;pointer-events:none;z-index:-1;background:#fffdf6;';

    stage.innerHTML = window.Ticket.render('000', { capture: true });
    document.body.appendChild(stage);

    var ticket = stage.querySelector('.ticket');
    ticket.style.setProperty('--scale', '1');

    var inner = stage.querySelector('.ticket__inner');
    inner.style.boxShadow = 'none';

    var numBox = stage.querySelector('.ticket__number-box');
    var stubNumBox = stage.querySelector('.ticket__stub-number-box');

    function slotFor(boxRect, innerRect) {
      return {
        x: ((boxRect.left - innerRect.left) / innerRect.width) * TICKET_W,
        y: ((boxRect.top - innerRect.top) / innerRect.width) * TICKET_W,
        w: (boxRect.width / innerRect.width) * TICKET_W,
        h: (boxRect.height / innerRect.width) * TICKET_W
      };
    }

    try {
      await waitForImages(stage);
      await nextFrame();
      await nextFrame();
      await loadFonts();

      var innerRect = inner.getBoundingClientRect();
      var slot = slotFor(numBox.getBoundingClientRect(), innerRect);
      var stubSlot = slotFor(stubNumBox.getBoundingClientRect(), innerRect);

      if (!window.html2canvas && !window.htmlToImage) {
        throw new Error('The ticket renderer did not load.');
      }

      /* Prefer html-to-image: it renders the ticket through the browser's own
         layout engine, so gradients, fonts and SVG decorations stay exact.
         html2canvas remains as a fallback. */
      var canvas;
      if (window.htmlToImage) {
        canvas = await window.htmlToImage.toCanvas(inner, {
          width: 900,
          height: 400,
          pixelRatio: 2.8,
          backgroundColor: '#fffdf6',
          cacheBust: false,
          style: { transform: 'none', boxShadow: 'none' },
          filter: function (node) {
            return !(node.classList && (
              node.classList.contains('ticket__number') ||
              node.classList.contains('ticket__stub-number')
            ));
          }
        });
      } else {
        canvas = await window.html2canvas(inner, {
          scale: 2.8,
          backgroundColor: '#fffdf6',
          useCORS: true,
          allowTaint: false,
          logging: false,
          imageTimeout: 15000,
          width: 900,
          height: 400,
          windowWidth: 1440
        });
      }

      return {
        image: canvas.toDataURL('image/jpeg', 0.95),
        slot: slot,
        stubSlot: stubSlot
      };
    } finally {
      stage.remove();
    }
  }

  function slug(value) {
    return String(value).replace(/[^\dA-Za-z_-]/g, '');
  }

  /**
   * Build and download the PDF.
   * @param {{tickets: string[], first: string, last: string, count: number, pages: number}} batch
   * @param {{onProgress?: function(number, string): void}} [hooks]
   */
  async function exportBatch(batch, hooks) {
    hooks = hooks || {};
    var total = batch.tickets.length;
    var layout = layoutFor(batch.perPage, batch.paper);
    var paper = paperFor(batch.paper);
    var sideMargin = PAGE_SIDE_MARGIN;
    var totalPages = Math.ceil(total / layout.perPage);

    if (hooks.onProgress) hooks.onProgress(0.04, 'Measuring the ticket…');

    var capture = await captureTicket();

    if (hooks.onProgress) hooks.onProgress(0.16, 'Setting the table…');

    var jsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!jsPDF) throw new Error('jsPDF did not load.');

    var doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [paper.w, paper.h],
      compress: true
    });

    doc.setProperties({
      title: EVENT + ' — Raffle Tickets ' + batch.first + '–' + batch.last,
      subject: TAGLINE + ' — ' + ORG,
      author: ORG,
      creator: EVENT + ' Ticket Generator',
      keywords: 'raffle, tickets, fundraiser, ' + ORG + ', cake raffle'
    });

    /* Embed the rounded number font as vector text. */
    var numberFont = 'Sniglet';
    try {
      if (window.BBT_FONT_SNIGLET) {
        doc.addFileToVFS('Sniglet-ExtraBold.ttf', window.BBT_FONT_SNIGLET);
        doc.addFont('Sniglet-ExtraBold.ttf', numberFont, 'normal');
      } else {
        numberFont = 'helvetica';
      }
    } catch (fontErr) {
      console.warn('Could not embed ticket number font:', fontErr);
      numberFont = 'helvetica';
    }

    function drawPageChrome(pageNumber) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(132, 160, 178);
      doc.text(EVENT + '  •  ' + ORG, sideMargin, 6);
      doc.text('Raffle period: ' + PERIOD, paper.w - sideMargin, 6, { align: 'right' });

      doc.setDrawColor(216, 233, 245);
      doc.setLineWidth(0.25);
      doc.setLineDashPattern([0.8, 1.2], 0);
      doc.line(sideMargin, 10, paper.w - sideMargin, 10);
      doc.setLineDashPattern([], 0);

      doc.setFontSize(7.5);
      doc.setTextColor(150, 174, 190);
      doc.text('Page ' + pageNumber + ' of ' + totalPages +
        '   •   Batch ' + batch.first + '–' + batch.last +
        '   •   ' + total + ' tickets', paper.w / 2, paper.h - 5, { align: 'center' });
    }

    drawPageChrome(1);

    for (var i = 0; i < total; i++) {
      var onPage = i % layout.perPage;

      if (i > 0 && onPage === 0) {
        doc.addPage();
        drawPageChrome(Math.floor(i / layout.perPage) + 1);
      }

      var col = onPage % layout.cols;
      var row = Math.floor(onPage / layout.cols);
      var x = layout.left + col * (layout.ticketW + layout.gap);
      var y = layout.top + row * (layout.ticketH + layout.gap);

      /* The same artwork image is referenced on every page (small file size). */
      doc.addImage(capture.image, 'JPEG', x, y, layout.ticketW, layout.ticketH, 'ticketArtwork', 'FAST');

      /* Dashed cut guide around each ticket. */
      doc.setDrawColor(186, 205, 220);
      doc.setLineWidth(0.2);
      doc.setLineDashPattern([1.4, 1.4], 0);
      doc.rect(x - CUT_PAD, y - CUT_PAD, layout.ticketW + CUT_PAD * 2, layout.ticketH + CUT_PAD * 2);
      doc.setLineDashPattern([], 0);

      /* Crisp vector ticket number, scaled with the ticket artwork. */
      var number = batch.tickets[i];
      var scale = layout.ticketW / TICKET_W;
      var fontPx = (NUMBER_PX[number.length] || 94) * scale;
      var slotX = capture.slot.x * scale;
      var slotY = capture.slot.y * scale;
      var slotW = capture.slot.w * scale;
      var slotH = capture.slot.h * scale;

      doc.setFont(numberFont, 'normal');
      doc.setFontSize(fontPx * (TICKET_W / 900) * 2.834645669);
      doc.setTextColor(47, 118, 166);
      doc.text(number, x + slotX + slotW / 2,
        y + slotY + slotH / 2, { align: 'center', baseline: 'middle' });

      /* Matching number on the detachable organizer stub. */
      var stubFontPx = (STUB_NUMBER_PX[number.length] || 38) * scale;
      var stubSlot = capture.stubSlot;
      doc.setFontSize(stubFontPx * (TICKET_W / 900) * 2.834645669);
      doc.text(number,
        x + stubSlot.x * scale + (stubSlot.w * scale) / 2,
        y + stubSlot.y * scale + (stubSlot.h * scale) / 2,
        { align: 'center', baseline: 'middle' });

      if (hooks.onProgress && (i % 12 === 0 || i === total - 1)) {
        var pct = 0.18 + ((i + 1) / total) * 0.8;
        hooks.onProgress(pct, 'Placing ticket ' + (i + 1) + ' of ' + total + '…');
        await nextFrame();
      }
    }

    if (hooks.onProgress) hooks.onProgress(0.99, 'Tying the ribbon…');
    await nextFrame();

    var filename = slug(EVENT) + '_Tickets_' +
      slug(batch.first) + '-' + slug(batch.last) + '.pdf';

    doc.save(filename);

    if (hooks.onProgress) hooks.onProgress(1, 'All done!');
    return { filename: filename, pages: totalPages };
  }

  window.RafflePDF = {
    PAPERS: PAPERS,
    DEFAULT_PAPER: DEFAULT_PAPER,
    getPaper: paperFor,
    PAGE_W: PAPERS.a4.w,
    PAGE_H: PAPERS.a4.h,
    TICKET_W: TICKET_W,
    TICKET_H: TICKET_H,
    ROWS: DEFAULT_LAYOUT.rows,
    TOP: DEFAULT_LAYOUT.top,
    GAP: GAP,
    CUT_PAD: CUT_PAD,
    SUPPORTED_PER_PAGE: SUPPORTED_PER_PAGE,
    getLayout: layoutFor,
    exportBatch: exportBatch
  };
})();
