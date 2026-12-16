# SSK BusLive — feature audit

Reference: maps.reclaim.city/tgsrtc (explored live 2026-12-16). Ours is an
original SSK implementation; no code, design or copy taken. Status key:
✅ working · ◐ partial (reason stated, never faked) · ➕ ours beyond reference.

## Every reference feature → ours

| Reference feature | Ours | Status |
|---|---|---|
| Full-screen live map, every TGSRTC bus, service colours + direction | Canvas bus layer (~9,000 reporting), service colour + letter (zoom ≥16) + direction chevron (zoom ≥15), small dots, aggressive clustering with count badges below zoom 13, off-duty grey hidden below zoom 14 unless explicitly toggled in Filters | ✅ |
| Stop dots, terminus pins, road/place labels | Stop dots at zoom ≥14 (tap → stop), A/B terminus pins, calm CARTO Voyager streets/labels over OSM (dark = CARTO dark, satellite = Esri imagery + labels), tile-loading pill + OSM fallback on tile errors | ✅ |
| LIVE count pill updating | Live pill (GPS <5 min), number pop-in, tap → dashboard | ✅ |
| Road advisories pill/dialog + traffic layer + advisories in panels | Advisory pill, advisories view, traffic layer toggle, advisory cards in route/bus/journey | ✅ |
| One-box search: route/stop/place/bus/journey, grouped results | Grouped ROUTES/STOPS/PLACES/LIVE BUSES + journey hit, best-match first, "No matches" state | ✅ |
| Route row: badge, origin→destination, service, stops, live count | Badge, origin→destination, directions/variants, stops, first/last, live count | ✅ |
| Stop row: name + route chips | Stop row + trips/day; routes with frequency in stop panel | ✅ |
| Place row: name, area, "From here" | Place row with From here | ✅ |
| Live bus row: registration + route + status | Registration, service, status, GPS age, speed | ✅ (route shown when feed matches it) |
| Route panel: badge, headsign, share, suggest-correction, service/depot/stops/live | All present; depot labelled "not published in open feed" | ◐ depot not in feed |
| Route LIVE BUSES list w/ status + GPS age | Present, ticking ages; honest empty state when no GPS-route match | ◐ feed matching sparse |
| Stop-sequence timeline, tappable stops | Timeline with minutes-from-start, tap → stop departures | ✅ (actual/predicted per-stop times need trip match the feed rarely gives) |
| Bus panel: badge/headsign, share, correction, plate, speed + derived note, GPS freshness | All present, key facts first | ✅ |
| Traffic-alerts toggle, Report | Both present | ✅ |
| Draggable/rotatable bus visual (theirs 3D) | Original stylised SVG bus, drag-to-turn, service colours, plate + route board | ✅ equivalent |
| Fact chips Service/Depot/Make/AC/Electric | Service/AC/Electric/Accessible/Position; Depot·Make labelled not published | ◐ not in feed |
| Crowding-now estimated + hourly chart, HOU credit | Hourly typical-pattern chart + peak guidance, credited, labelled estimated; **no invented seat count** | ◐ live occupancy not published |
| Follow this bus | Follow/Following text swap, map pans with bus, ring highlight | ✅ |
| ALSO ON THIS ROUTE chips | Present when route known | ✅ |
| Bus stop timeline (passed/upcoming) | Stops-near-bus + route timeline; per-bus passed times need trip match | ◐ feed limit |
| Stop panel: name, coords, routes chips w/ live ETA, From here, deep link | All + departures board + action row | ✅ |
| Journey: A/B, Leave now/at, Arrive by, date/time, Find, nearby walk stops, suggestions | All present | ✅ |
| Journey cards: routes, boarding, leave-in countdown, duration, alighting, walks, fare, live count, service, next ETA, advisory | Ticket cards with countdown, legs timeline, get-off highlight, advisory; **fare not published → stated, not invented** | ◐ fare/live-count not in plan API |
| Journey map: dashed walks, solid route, A/B pins | Present (straight-line leg guide between resolved stops) | ✅ |
| All/City/District toggle with counts + fly-to | Present | ✅ |
| Service filters with counts/colours (11+) + Accessible + Off duty | 19 service groups w/ live counts, accessible, off-duty, sticky Apply/Reset | ✅ |
| Layers: routes/traffic/route numbers/stops/termini/live buses/dark + Dashboard + Refresh timetables | All present | ✅ |
| Accessibility dialog saved on device (text, CB colours, contrast, motion, zoom, theme) | All present | ✅ |
| English / తెలుగు / اردو RTL | UI translated, Urdu full RTL mirror | ✅ (stop names stay as printed) |
| My location, pan/zoom, attribution, Sources & credits | All present, location denial feedback | ✅ |
| Dashboard: KPIs, reporting, by service/depot, GPS freshness | KPIs, by service, freshness, status, network; depot chart labelled not published | ◐ depot not in feed |
| Loading state, "How to track your bus" help | Boot loader with progress + slow message, help dialog | ✅ |
| Deep links ?route ?bus ?stop ?plan | All restore on reload, shareable | ✅ |

## Drawbacks corrected

1. Hidden 40px search icon → persistent large search in thumb-zone bottom sheet.
2. Overloaded 28px bottom bar/tiny chips → labelled bottom nav + sheets, ≥48px targets, sticky filter Apply/Reset.
3. Key facts buried → GPS freshness/speed/Follow first in bus sheet; live count/first-last first in route sheet.
4. Close far from thumb, no swipe → drag-handle sheet peek/half/full, swipe down, close in sheet head.
5. Marker overlap, 12px dots, no clustering → clustering count badges, larger hit areas (≥22px), labels only at high zoom.
6. No favourites/recents/saved/shareable journey → all added (localStorage + ?plan= link + Web Share/copy).
7. Fragile journey flow → simple From→To, swap, one labelled suggestion list.
8. Hidden legend → persistent Legend button, name + letter + colour + live count.
9. Blind language cycling → labelled language menu showing current.
10. Silent failures → location feedback, skeleton/progress loading, stale banner + retry, freshness colours, offline banner.
11. Top clutter → one calm enamel top bar; advisory as one pill.
12. Hidden dashboard/credits → visible More menu entries + live pill tap.
13. Small/truncating text → readable sizes, wrapping fact chips.
14. Icon-only actions → labelled buttons everywhere.
15. Search ambiguity → grouped, labelled, variants grouped.

## Added beyond reference ➕

- Favourites / recents / saved journeys; Home · Work · College saved places;
  My stops / My routes collections.
- Nearby buses + stops with walking distance; Departures-near-me board.
- Departures board at stop (live vs scheduled labelled); route first/last,
  frequency, trips-by-hour; direction swap; "buses towards me" sorting.
- Alert me (bus within X min of my stop) + trip-companion get-off alert —
  honest "while page open" limit.
- Trip companion: step-by-step itinerary, leave countdown, share ETA.
- Share live trip / share ETA; shareable links for everything.
- PWA: manifest, installable, offline app shell (live data marked stale).
- Data-health strip: live/reporting counts, updated time, feed age.
- Ctrl+K / "/" focuses search, Esc closes; Telugu quick chips for popular places.
- Map styles Standard / Satellite / Dark; compass (north reset) control.

## Inspiration patterns integrated (original implementation)

- **Apple Maps-class:** detent bottom sheet (peek/half/full, drag handle,
  spring), search card with favourites/recents/places shortcuts, place card
  with actions-first row, compact labelled control cluster (compass, my
  location, map style Standard/Satellite/Dark), saved places + collections.
- **Google Maps / Citymapper-class:** vertical itinerary timeline with
  walk/board/get-off steps, line badges, leave-in countdown, trip companion.
- **Transit-app-class:** departures board as first-class view, nearby
  departures, live-vs-scheduled labelling.
- **MapLibre decision:** kept Leaflet + custom canvas bus layer. Reasons:
  vendored/offline-capable, proven smooth with ~9,000 buses in mobile tests,
  no WebGL/vector-tile dependency; pitch/tilt adds little for bus tracking.
  Revisit if vector labels/rotation become a user need.

## Verification (2026-12-16, headless Chromium, live data)

- Main suite **27/27**: live count (6,653 live / ~9,019 reporting at test),
  mobile+desktop zero horizontal overflow, search 219, route panel,
  favourite, direction swap, real bus panel + follow, Charminar stop +
  departures, journey Koti→Hitech City, City/District, service filter,
  saved, dashboard, Telugu, Urdu RTL, accessibility toggles, 4 deep links,
  nearby-denial feedback, desktop home/route/bus.
- New-pattern suite **8/8**: place chips, satellite style, compass, college
  place save, departures near me, trip companion + next step, legend.
- Screenshots in `screenshots/` (mobile 390×844 + desktop 1440).

## Anti-slop review

Designer: enamel-sign identity (bus green/marigold/warm paper, painted
bus-board badges, ticket-stub cards) — not generic dark-glass/gradient.
Animator: one moving moment (live buses + route-line draw), micro-transitions
as seasoning (number pop-in, text state swap, skeleton+reveal, toast,
success check). Reviewer fixes from screenshots: top-bar overlap, advisory
banner covering scope toggle, watermarked/blocked tile sources replaced,
cluster/dot sizes, sheet-full control clutter, journey suggestion overlay,
route-head wrapping. **Score: 21/24** (deductions: control cluster density
on small screens, route live-match sparsity is data-side, font depends on
Google Fonts CDN with system fallback).

## Ranked inspiration patterns integrated (2026-12-16, Apple/Google/Citymapper research)

1. Live departure board as stop-card hero: badge, direction, big LIVE "x min"
   countdown, clock secondary, live vs scheduled labelled.
2. Journey timeline: vertical spine, walk "about X min, Y m", board badge+
   direction+stop, expandable ride stop list (one-stop-before highlighted),
   alight get-off step, "Service run by TGSRTC" foot. Fare stated not
   published (never invented).
3. Itinerary summary header (static, never overlaps the first ticket): duration, depart–arrive, badge sequence, first
   boarding, walk, frequency; Save / Share trip / Calendar hold.
4. Alternatives selectable cards + filter chips (Best / Fewer transfers /
   Less walking / Fastest), route-badge pills on the map leg line.
5. GO trip companion with persistent next-action bar and get-off alert.
6. Stop card: full-width primary Plan journey, circular labelled actions
   (To here/Departures/Notify/Share), departures before details, routes
   grouped by direction with live ETAs + filter — no chip wall, no
   ratings/photos/reviews.
7. Search category chips (Near me/Bus stops/Routes/Stations), inline
   "Next buses" pill, recents grouped Today with Clear, route search equal
   to place search.
8. Sheet states peek/half/full across search/place/journey/details/trip.
9. Controls: compass reset-north, my location, map-style popover
   (Standard/Satellite/Dark) + traffic layer, focus-mode Done pill on route view.
10. Consistent route badges, declutter clustering, selected-route stops
    highlighted, live-bus direction chevrons.
11. Home/Work/College one-tap, favourite-stop next-bus widget and
    favourite-route live status on home — local, no sign-in.
12. Share trip plain-language text + link, share live trip/ETA, calendar hold (.ics).
13. Chevron-expand legs, ETA ticking pulse, skeletons in sheet, pull-down
    dismiss, auto-refresh toggle.
14. Operator credit on every itinerary; fare per leg not in open data (stated).
15. Guardrails: km/metres only, badges exactly as published, bilingual
    quick chips where names are known, no car modes/POI clutter/sign-in.
    Apple web had no Hyderabad transit tab — bus-first validated data is our edge.


## Fix pass 2026-12-16 (screenshot defects)
- Map reads as a map first: clustering below z13, dots 4.2px at z13 → 8px at
  z16+, chevrons only z15+, letters only z16+, stale/off-duty faded, off-duty
  hidden at low zoom unless explicitly toggled.
- Right control stack compacted to 52×48px icon+tiny-label buttons; map
  controls, advisory and stale banners fade out when the sheet is half/full
  so they never overlay sheet text; scope hides at full sheet.
- Bus plate one line (nowrap, shrink-to-fit); Save/Share moved below the head.
- Search placeholder shortened to "Route, stop, place or bus no." (journey
  hint stays in subtext).
- Advisory pill compact ("⚠ N road advisories"), dismissible for the session,
  full text in the advisories view.
- Tiles: CARTO Voyager/dark (z20) with loading pill and OSM fallback; route/
  journey fit and bus/stop fly-to keep the subject in the visible map area
  above the sheet; cluster badges shrunk (12–19px).
- Journey summary no longer sticky/auto-scrolled over the first ticket.
- Home sheet peek raised so the Near me/Bus stops/Routes chips show in full.
- Softer borders/shadows throughout; SSK green/marigold identity and ≥48px
  targets kept.

## Corner audit additions (2026-12-16, second exploration)

Tiles note: CARTO basemaps (voyager and light_all) now return an
"API KEY REQUIRED" watermark — verified live. Standard map is Esri
World Street Map, dark is Esri World Dark Gray + reference labels,
satellite is Esri World Imagery + labels, OSM tiles are the automatic
fallback after repeated tile errors. "Loading map…" state shows while
tiles load; the map is never blank beige without explanation.

Dashboard (archive): public reclaim.city dashboard JSON
(`tgsrtc/db/data.json`, `ledger.json`, `buses.json`, credited in-app)
powers: updated/archive-hours, route+plate search with Live-map links,
KPIs (vehicle list, reporting last hour, moving now, busiest hour,
buses seen, depots, GPS fixes, feed age), buses-in-service stacked by
service group with Reporting/Moving toggle + table view + missing-hours
note, right-now by type, every-service table, depot top-30 + every-depot
table + CSV, speed median-now/slowest/fastest hour + median-by-hour
chart + live speed histogram + peak note, congestion/cameras/advisories
map buttons, most-skipped stretches + route-dodging tables + CSV +
how-counted note, archive by-hour table (columns labelled as published),
day-by-day buses/km toggle + table + CSV, on-time by type + driver
hours by depot, Find a bus (plate/type/depot/make over the 10k fleet
ledger), never-ran/missing/new + CSV, what-changed + CSV, Fleet
Register reconciliation + CSV, every-route table (7,156) + CSV.
CSV export on routes/depots/never/missing/changes/sheet-diff/dodge/
stretches/daily tables.
Data-not-published (labelled in-app, never faked): per-bus bunching
events by route/place/latest and dodging-by-hour share series are not
in the public files; closest equivalents shown are the archive by-hour
table, most-skipped stretches and dodging route tables.

Edit/correction + Report: bus edit (service combobox, depot, usual
route, AC/Electric/Low-floor, reviewer note, Send for review), route
edit (number, starts/ends, depot, stops move up/down/add/remove,
correction pin on map, timetable every-X fill + paste times), Report
(wrong location / not running / crowding / cleanliness / other). All
produce a prepared summary with Copy/Share/mailto and save on device;
honest note: no backend, does not submit to TGSRTC/reclaim. Drawing
toolbar (pen/eraser) simplified to stop-list editing + correction pin.

Traffic notify: per-route/stop/bus Notify toggle + advisory bell,
permission-explanation dialog, waiting state, in-app toast +
Notification API when granted (while page open; no server push).

Advisories: detail view (type/place/description/agency/status),
affected route chips, Show on map draws ring/segment and fits visible
area, Share WhatsApp/X/Telegram/Facebook/Copy, Notify bell, source
expand; closing clears the drawing (their leftover-ring bug fixed).

Filters: BRTS corridor row (0 now, explained), Not tracked row derived
from vehicle-list minus live feed (explained), Accessible-only cuts
the live count + ♿ badge on Filters button, hide/show wording flips,
full kind list incl Deluxe/Rajadhani AC/Lahari sleeper variants/
e-Garuda/Garuda/Pushpak Airport AC/electric sub-types.

Layers: traffic legend (Last hour/Typical toggle, hour slider, speed
scale <8/12/16/22, median, congested + camera counts, updated time),
congested/camera markers, routes-off keeps labels/buses/stops,
route-numbers/stops/termini toggles, live-buses-off hides LIVE pill,
dark map, refresh timetables in place with toast (map context kept).

Accessibility: Default/Larger/Largest, colour-blind palette, contrast
System/High (dims basemap), reduce motion, zoom buttons + pinch/
double-tap/+− keys note, theme System/Light/Dark, persisted, applied
without reload or closing the panel.

Journey: My-location start, Choose-destination-on-map, swap recomputes,
Leave now/at + Arrive by, today-only note, Best/Direct/Arrives first/
1 change/Less walking/Fastest, Wait/Ride/Total, crowding word
(Sitting likely / Likely packed, estimated), "This bus has left"
warning, no-fare honesty, no-buses + invalid-place messages that clear
stale drawing.

Stop: direction "Twd …", N routes, traffic Notify, LIVE ARRIVALS,
Routes passing here chips, departures with advisory/LIVE tags and
tap-to-bus, twin/opposite-direction stops labelled.

Route: workings list selecting changes heading/stops/line/URL `&w=`,
stops·workings·trips/day, Notify, nearest-stop-to-me box, LIVE plate
cards (direction arrow + GPS age), depot/Via/buses-per-day from fleet
archive, Show route timings (first/last/frequency/trips + radial
departures-by-hour chart with sunrise/sunset wedges + GTFS credit),
Going/Coming back stop lists.

Bus: back/share/edit/close, tracked vs untracked-trip honest variant,
badges only when true (Service/Depot/Make from fleet ledger, AC/
Electric/Low-floor), Follow, crowding estimated + Observatory credit,
also-on-route chips with direction arrow + age, trip timeline when a
route is matched (passed = timetable-based, labelled), advisory banner.

Search: empty hint, journey text, partial plate → LIVE BUSES then
NOT ON THE ROAD NOW (type/depot/last seen from fleet ledger),
misspelling fuzzy via API, PLACES offers planner + stop-panel action.

Other: Esc closes panel, +/− zoom keys (not while typing), tap road →
"routes run here" picker, share link + toast, deep links
?bus ?route&w ?stop ?plan, assistive live-count description, help in
search + More, labelled language menu, Urdu RTL, numbers/plates LTR.
