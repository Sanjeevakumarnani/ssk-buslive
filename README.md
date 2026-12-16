# SSK BusLive — Telangana Live Buses

<img src="logo.svg" alt="SSK BusLive logo — marigold bus with SSK destination board" width="120">

**Live: https://ssk-buslive.vercel.app** · Built by SANJEEVA (SSK) · 78/78 verification checks passed

Every TGSRTC bus in Telangana on one live map — find your bus by route, stop,
place, bus number or journey. Free, no app, no login, mobile-first.

Built by **SANJEEVA (SSK)** as an original SSK-style product, inspired by the
feature set of [maps.reclaim.city/tgsrtc](https://maps.reclaim.city/tgsrtc/)
with its drawbacks corrected and more features added. Original code, design
and text — nothing copied.


## What it does

- **Live map** of every reporting TGSRTC bus (~9,000 reporting; live count =
  GPS fix under 5 min, off-duty grey), coloured by service with direction,
  clustering at low zoom, stop dots when zoomed in, terminus pins.
- **One-box search** — route (219 / 8A / 10H), stop (Charminar / Koti), place,
  bus registration (TS08Z0291), or journey text ("Koti to Hitech City"),
  grouped ROUTES / STOPS / PLACES / LIVE BUSES.
- **Route panel** — painted-board badge, live buses, first/last bus, trips/day,
  buses-by-hour, stop timeline, direction swap, all variants grouped, advisories.
- **Bus panel** — key facts first (GPS freshness, speed), Follow, Alert me,
  service/AC/electric/accessible facts, stops near the bus, also-on-route,
  crowding guidance, drag-to-turn bus visual, share/report/correction.
- **Stop panel** — departures board (live predictions first, scheduled labelled),
  routes serving the stop with frequency, From here / To here.
- **Journey planner** — simple From → To with swap, Leave now / Leave at /
  Arrive by, ticket-stub result cards with live "leave in mm:ss" countdown,
  walk + bus legs, map A/B pins with walk/route lines, save + share journey.
- **All / City / District**, service filters with live counts, layers
  (routes/traffic/route numbers/stops/termini/live buses/dark map),
  road advisories (Hyderabad Traffic Police), legend with name + letter.
- **More than the reference:** favourites, recents, saved journeys, nearby
  buses + stops with walking distance, in-browser bus alerts, shareable deep
  links for route/bus/stop/journey, PWA install + offline shell, data-health
  strip, Ctrl+K / "/" search, Telugu quick chips, fleet dashboard.
- **Languages:** English / తెలుగు / اردو (full RTL). **Accessibility:** text
  size, colour-blind-safe colours, stronger contrast, reduce motion, zoom
  buttons, map theme Auto/Light/Dark — saved on device.

## Data & credits (open, free, no key)

- Live GPS, bus details, feed health and transit API:
  [reclaim.city](https://maps.reclaim.city/tgsrtc/) — credited in-app as requested.
- Timetable: TGSRTC GTFS (Sep 2026) — 7,881 routes · 14,811 stops · 56,977 trips.
- Basemap: Esri World Street Map / World Imagery / World Dark Gray (Esri, HERE, Garmin, FAO, NOAA, USGS) with © OpenStreetMap contributors fallback. Road advisories: Hyderabad /
  Cyberabad / Malkajgiri Traffic Police via the reclaim.city traffic feed.
- Crowding research reference: Hyderabad Urban Observatory (IIIT-H).

## Honest limits

- Many buses report GPS **without a matched route** in the open feed, so a
  route's "live buses" can be 0 while buses are visibly moving on the map.
  BusLive says so instead of inventing a match.
- **Depot, make, fare and live occupancy are not published** in the open feed.
  They are labelled "not published" — never faked. Crowding shows typical
  day-pattern guidance, clearly marked estimated.
- Scheduled vs live ETA, derived speed, and stale/offline data are labelled.
- Alerts work while the page stays open (stated in the alert dialog).

## Run locally

```bash
cd ~/workspace/ssk-buslive
python3 -m http.server 8765
# open http://localhost:8765/
```

Static site: `index.html` + `styles.css` + `app.js`, Leaflet vendored in
`vendor/` (BSD-2), PWA `manifest.webmanifest` + `sw.js`, `vercel.json` with
security headers, deployed on Vercel. No build step, no keys,
no paid services.

## Design

Telangana bus-stop enamel sign meets a modern transit app: deep bus green +
marigold on warm paper, painted bus-board route badges, ticket-stub journey
cards. One moving moment: live buses moving/pulsing on the map + the route
line drawing when a route opens. Mobile: bottom sheet (peek/half/full,
swipe) + bottom nav, thumb-zone search, ≥48px targets, key facts first.
Desktop: left panel + map, same features.
