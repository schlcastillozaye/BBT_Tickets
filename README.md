# Sweet Treats, Saving Paws — Cake Raffle Ticket Generator

A print-ready raffle ticket generator for **BulSU Bound-Tails**' fundraiser
*Sweet Treats, Saving Paws: A Cake Raffle for a Cause*, held **November 23–26, 2026**.

Everything runs in the browser. No installation, server, account, or internet
connection is required.

---

## Quick start

1. Open `index.html` in a modern browser (Chrome, Edge, or Firefox).
2. Enter the **number of tickets** and the **starting ticket number**.
3. Pick how many tickets should fit on each A4 page — **3, 4, 6, 8, or 10** —
   or type a **custom count from 1 to 24** in the Custom box.
4. Click **Generate Tickets** to see the live batch preview.
5. Click **Download PDF** for the print-ready file, or **Print Tickets** to send
   the A4 layout straight to your printer.

Leading zeros are preserved, so starting at `001` produces `001, 002, 003 …`.
Every number in a batch is unique and sequential.

---

## Features

- Live ticket preview that updates as you type.
- Any batch from 1 to 2,000 tickets, numbered sequentially up to 999,999.
- A choice of **3, 4, 6, 8, or 10 tickets per A4 page**, plus a **custom count
  from 1 to 24**. The PDF and print layout automatically recalculate ticket size,
  spacing, grid arrangement, and page count.
- Paged on-screen preview with 12 tickets per page.
- A4 PDF export with dashed cut guides, page headers and footers, and crisp
  vector ticket numbers.
- Each ticket has a detachable left-side stub with write-in spaces for the
  holder's name, contact number, student ID, and address, followed by the main
  ticket number. The right ticket area includes a smaller matching organizer
  counter.
- Matching browser print layout — one click, no extra setup.
- Replacement confirmation before overwriting an existing batch, plus a reset
  button that clears everything.
- Fully offline: fonts, logos, and libraries are bundled locally.
- Careful about the official logo: it is used as supplied, never recreated,
  recoloured, or distorted.

---

## Printing tips

For the best result:

- Choose **A4** paper.
- Set margins to **None** (or **Default** if your printer requires a margin).
- Turn on **Background graphics** / **Print backgrounds** so the pastel gingham
  and ticket colours appear.
- Print at **100% scale** — do not use “Fit to page”.
- Use 160–200 gsm cardstock for sturdier tickets, then cut along the dashed
  guides.

The PDF is the most reliable option and already includes the full-colour
artwork, cut lines, and exact page layout. The 3-per-page layout prints each
ticket at 180 × 80 mm; other layouts scale the same artwork proportionally so
nothing is cut off or distorted.

| Tickets per page | Grid | Approx. ticket size |
| --- | --- | --- |
| 3 | 1 × 3 | 180 × 80 mm |
| 4 | 1 × 4 | 131.6 × 58.5 mm |
| 6 | 1 × 6 | 83.3 × 37 mm |
| 8 | 2 × 4 | 87 × 38.7 mm |
| 10 | 2 × 5 | 87 × 38.7 mm |
| Custom 1–24 | Best-fit grid | Scaled to fit |

Custom counts use the grid that gives the largest readable ticket while fitting
inside the A4 margins. If the count does not fill the last row exactly, the
remaining tickets stay left-aligned on that row.

Changing the selector or custom count after generating updates the page count
and print layout immediately; the ticket numbers stay the same.

---

## Customising the event

All event details live in **`js/config.js`**:

```js
window.RAFFLE_CONFIG = Object.freeze({
  org: 'BulSU Bound-Tails',
  event: 'Sweet Treats, Saving Paws',
  tagline: 'A Cake Raffle for a Cause',
  period: 'November 23–26, 2026',
  maxTickets: 2000,
  maxTicketNumber: 999999
});
```

| Field | What it controls |
| --- | --- |
| `org` | Organisation name in the header, footer, tickets, print footers, and PDF metadata |
| `event` | Event title in the header, footer, tickets, print footers, PDF metadata, and PDF filename |
| `tagline` | “A Cake Raffle for a Cause” line in the notice bar, tickets, and footer |
| `period` | Raffle dates in the header card, footer, and tickets |
| `maxTickets` | Largest batch allowed per generation |
| `maxTicketNumber` | Highest ticket number allowed |

Edit the values, save, and reload the page. No build step is needed.

To update the page `<title>` and meta description, edit them directly in
`index.html`.

---

## File structure

```
BBT/
├── index.html              Page structure and icons
├── css/
│   ├── styles.css          Site, ticket, print, and responsive styles
│   └── fonts.css           Embedded @font-face declarations
├── js/
│   ├── config.js           Event details (edit this first)
│   ├── assets.js           Embedded logo and number font
│   ├── tickets.js          Ticket markup and artwork
│   ├── pdf.js              A4 PDF export
│   └── app.js              Form, preview, paging, print, and UI logic
├── assets/
│   ├── logo-bbt-small.jpg  Logo fallback
│   └── fonts/              Baloo 2, Quicksand, Sniglet source files
├── vendor/
│   ├── jspdf.umd.min.js
│   ├── html-to-image.js
│   └── html2canvas.min.js
└── README.md
```

`BBT LOGO + BSU LOGO.png` is the original supplied artwork and is kept for
reference. The site uses the prepared logo in `js/assets.js` (with
`assets/logo-bbt-small.jpg` as a fallback).

---

## How the PDF is made

The ticket artwork is rendered once at high resolution with
[html-to-image](https://github.com/bubkoo/html-to-image), then reused on every
ticket so the file stays small. Ticket numbers are drawn as **vector text** in
the embedded Sniglet typeface, which keeps them sharp at any zoom level.
[jsPDF](https://github.com/parallax/jsPDF) handles the A4 page layout, metadata,
and dashed cut guides. The grid, ticket sizes, spacing, and number of pages are
recalculated from the selected tickets-per-page count.
[html2canvas](https://html2canvas.hertzen.com/) is kept as a fallback if
html-to-image is unavailable.

---

## Notes

- Everything is client-side; no ticket data leaves the device.
- A batch can be regenerated at any time. Existing tickets are replaced only
  after you confirm.
- The official logo is embedded as supplied. No BSU seal is included because no
  official seal file was provided; please add it only from an official source.
- Tested in current Chrome and Edge. Other modern browsers should work, but
  `file://` PDF export is most reliable in Chromium-based browsers.

---

## Credits

- **Baloo 2** — Ek Type, SIL Open Font License 1.1
- **Quicksand** — Andrew Paglinawan, SIL Open Font License 1.1
- **Sniglet** — Haley Fiege, SIL Open Font License 1.1
- **jsPDF** — MIT License
- **html-to-image** — MIT License
- **html2canvas** — MIT License

Made with love (and a little frosting) for our furry friends. 🐾
