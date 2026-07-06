// Plain Node http server that stands in for the MRT partner API during e2e.
//
// Why this exists instead of `page.route`: every MRT call in this app happens
// server-side inside Next.js Server Components (app/page.tsx, app/d/[iata]/page.tsx
// call getBulkLowest/getCalendarWindow/... directly during render). Playwright's
// `page.route` only intercepts requests made by the *browser* page — it never sees
// requests the Next.js server process makes on its own. So instead we run this tiny
// mock server and point the app's MRT_API_BASE at it (see playwright.config.ts).
import { createServer } from 'node:http';

const PORT = process.env.MOCK_PORT ? Number(process.env.MOCK_PORT) : 4100;

const bulk = [
  { fromCity: 'ICN', toCity: 'NRT', departureDate: '2026-08-28', returnDate: '2026-09-01', totalPrice: 266500, averagePrice: null, airline: 'LJ', transfer: 0, period: 5 },
  { fromCity: 'ICN', toCity: 'BKK', departureDate: '2026-09-06', returnDate: '2026-09-10', totalPrice: 326300, averagePrice: null, airline: '7C', transfer: 0, period: 5 },
];
const windowData = bulk.filter(d => d.toCity === 'NRT');

function envelope(data) {
  return JSON.stringify({ data, result: { status: 200 } });
}

const server = createServer((req, res) => {
  // Drain the request body (we don't need it) before responding.
  req.resume();
  req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    const url = req.url ?? '';
    if (url.includes('bulk-lowest')) return res.end(envelope(bulk));
    if (url.includes('calendar/window')) return res.end(envelope(windowData));
    if (url.includes('fare-query-landing-url')) return res.end(envelope('https://flights.myrealtrip.com/x'));
    if (url.includes('/v1/mylink')) return res.end(envelope({ mylink: 'https://myrealt.rip/abc', mylinkId: 1 }));
    // Catch-all: accommodation/tna search etc. — empty result list is enough for the smoke flow.
    return res.end(envelope({ items: [], totalCount: 0, page: 1, size: 6 }));
  });
});

server.listen(PORT, () => {
  console.log(`[mrt-mock-server] listening on :${PORT}`);
});
