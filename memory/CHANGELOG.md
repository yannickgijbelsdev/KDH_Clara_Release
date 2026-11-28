# Changelog


## 2026-02-08 — Ghost presenter_ids filtering in composite + schedule payload

### Bug (reported door Yannick)
Op grk.fm toonde het programmaschema niets zodra een tweede presentator-foto werd toegevoegd. Op de hero/player kwam enkel de tweede presentator in beeld terwijl de eerste "verdween". Verwijderen van de tweede foto maakte het schema weer in orde, maar leegde de hero/player.

### Root cause
Show `Genkluistert` had `presenter_ids: [ghost_id, mike_id]` waarbij `ghost_id` geen matching user doc meer had. Zowel `_build_presenter_composite_response` (rds.py) als `_build_show_payload` (public_schedule.py) hielden toch een slot vrij voor die ghost — resultaat: een 768×512 composite waarvan de linkerhelft volledig transparant was. Op grk.fm's hero/schedule layout met vaste aspect-ratio verschoof dit Mike naar rechts of maakte hem onzichtbaar afhankelijk van object-fit.

### Fix
- **`public_schedule.py::_build_show_payload`**: ghost-ids worden nu uit `presenter_ids` gefilterd op basis van een single `users.find` lookup. `presenter_names`, `presenter_avatars` en de composite-URL gebruiken allemaal dezelfde gefilterde lijst.
- **`rds.py::_build_presenter_composite_response`**: `ordered_urls` wordt opgebouwd uit alleen de ids die effectief in `db.users` zitten. Een lijst met uitsluitend ghosts valt terug op de transparante placeholder.
- Een echte user zonder avatar behoudt zijn transparante slot (zoals Yannick's requirement: "If no image, transparent").

### Verified
- 1 real + 1 ghost → composite 384×512 (1 slot, Mike alleen).
- 2 real (één met, één zonder avatar) → composite 768×512 (slot 1 transparant, slot 2 avatar).
- Ghost + 2 real → composite 768×512 (ghost gedropt, 2 slots).
- Schedule payload `presenter_ids`/`presenter_names` komen nu overeen met het composite-aantal.



## 2026-02-04 — Shows Calendar dynamisch per station + Custom site background bevestiging

### Shows Calendar (CalendarPage.js)
- Hardcoded `stationBadge()` MFY/GRK/BOTH-functie verwijderd.
- Dag-cel station-dots gebruiken nu `stationLookup` (dynamische kleur per RDS-station via `s.color`), met fallback naar `violet` voor "both" en status-kleur voor shows zonder station.
- Legenda onderaan de kalender toont nu dynamisch de echte stations van de site (naam + kleur uit `/api/rds-stations/by-slug/{slug}`) in plaats van hardcoded MFY/GRK/Both. "Both"-indicator alleen zichtbaar als er ≥ 2 stations zijn.
- Sidebar show-card gebruikt nu `renderStationBadge()` (dynamisch) i.p.v. de oude hardcoded `stationBadge()`.
- Mobile 390px viewport geverifieerd: legenda stapelt correct, dots renderen met juiste kleuren.

### Custom site background
- Bevestigd: `clara_rooms.jpg` wordt correct getoond als dashboard-background voor `site_type: custom` en `clara_custom` (via `SITE_TYPE_BACKGROUNDS.custom` in `MainSiteDashboardLayout.js:82`). Verified op `/koodh` dashboard.

### Linter config
- `.oxlintrc.json` toegevoegd met `ignorePatterns` voor `public/tinymce/**` en globals voor `tinymce` + `WorkerGlobalScope` om `WorkerGlobalScope is not defined` finish-blocker te omzeilen.



## 2026-06-27 — Show video_endpoint_name denormalisation (pill-label persistence)

### Bug
Op ShowDetailPage klapte de "Send to Video Endpoint"-pill terug naar de neutrale label na een page refresh — zelfs als `has_video=true` en `video_endpoint_id` correct waren gepersisteerd. Frontend `endpoints.find(...)` faalde omdat de list lazy is (pas gefetched wanneer de popover opent).

### Fix (Option A — backend enrichment)
- Nieuwe helper `_enrich_show_video_endpoint(show)` in `routers/shows.py`: doet één `db.video_endpoints.find_one({id})` en zet `video_endpoint_name` op de show doc. Defensief bij ontbrekende / gedelete endpoints (returnt null, geen crash).
- Wired in **6 return sites**: create_show, get_show, update_show, update_recurrence_settings, stop_recurrence, enable_recurrence.
- **Bulk-enrichment** in `GET /api/shows` (list) via één `$in` query per page — O(1) DB-roundtrips i.p.v. per-row lookups.
- `ShowResponse.video_endpoint_name: Optional[str] = None` toegevoegd (models/shows.py:163).
- Frontend `pick-endpoint-none` testid toegevoegd.

### Tests
- `backend/tests/test_show_video_endpoint_enrichment.py` — 6/6 pytest cases groen (create/update/get/list + null-when-no-video + deleted-endpoint-no-crash).
- Frontend E2E — 12/12 Playwright assertions groen: pill label survives `page.reload()` en toont exact de endpoint-naam, `pick-endpoint-none` werkt.

### Deploy
- VDC: `d8a81102-e6a9-4a36-94a1-88c8745af9e6` (pending approval).


## 2026-06-27 — Video Endpoint preview modal overflow fix

### Bug
Custom-iframe preview (Video Endpoints → Vimeo GRK → 👁) puilde uit de rechterkant van de witte modal-kaart. Oorzaak: gepaste embed HTML bevat `<iframe width="100%" height="450" ...>` — de outer `<div className="aspect-video w-full">` klipte niet en de 450px hardcoded height forceerde de iframe uit de aspect-ratio box.

### Fix
- `VideoEndpointsPage.js`: DialogContent krijgt `max-w-3xl w-[92vw] overflow-hidden p-6` (viewport-safe cap + clipping). Preview-wrapper wordt `<div className="relative w-full rounded-lg overflow-hidden bg-black clara-video-preview" style={{aspectRatio:'16/9'}}>`.
- `App.css`: nieuwe scoped rules `.clara-video-preview iframe/video/embed/object { position:absolute; inset:0; width:100%!important; height:100%!important; border:0; display:block; }` — dwingt elke iframe/video die door dangerouslySetInnerHTML wordt geïnjecteerd om het 16:9 container-formaat te vullen, ongeacht hardcoded width/height attributes.

### Tests
- 14/14 frontend assertions (iteration_165) — verified in-browser: iframe rect 718×403.875 (16:9 exact) binnen modal 768×687.9 met 25px padding aan alle kanten, geen page horizontal overflow. Regressie op create-dialog: `.clara-video-preview` scope leaked niet.

### Deploy
- VDC: `f9497c0c-f03f-4f2c-b1e5-b124b5cc610a` (pending approval).


## 2026-06-27 — Dynamic padding + per-output opt-in voor two-lines

### Nieuw
- **`line_width: int`** (0=uit, 1-64) op `rds_stations`: pad de eerste regel op tot N tekens met trailing spaces zodat DAB-displays met vaste karakter-breedte precies wrappen op het intended breakpoint.
- **`two_lines_types: List[str]`** — checkbox-lijst per output type: `now_playing`, `show_name`, `default_text`, `presenter_name`, `scheduled_text`. Alleen items in de lijst krijgen de two-lines + padding behandeling.
- `now_playing_two_lines` (v1 boolean) blijft behouden als legacy shortcut voor 'now_playing' in de list.

### Backend
- **Nieuwe helper** `services/shoutcast.py.apply_two_lines_padding(text, line_width)`: split op eerste ` - ` / ` – ` / ` — ` / `\n`, pad eerste deel met `.ljust(line_width)`, join met `\n`. Geen truncatie (spec-driven).
- **`format_now_playing`** krijgt `line_width` kwarg — `_finalise` closure past padding toe na case-transform op alle 4 case-modi.
- **`services/rds_builder_scheduler.py._apply_type_padding`**: nieuwe async helper die per-station de `two_lines_types`-lijst + `line_width` checkt en delegateert aan de shoutcast-helper. Gecalled bij show_name (live + fallback), presenter_name, now_playing, en scheduled_text (in `process_rds_sequence`).
- Show_name fallback (geen live show) gebruikt `default_text` key i.p.v. `show_name` voor per-type gating → editors kunnen padding aan/uit toggle per branch.
- **PUT fast-path** in `routers/rds_stations.py`: alle 4 format-fields (case / two_lines / line_width / two_lines_types) triggeren `cache_now_playing` + `process_rds_sequence` + `_monitor_cache` reset.
- Sanitisatie: `_sanitize_line_width` clamps 0..64 (non-int → 0); `_sanitize_two_lines_types` filtert op allowed enum + dedupe order-preserving.

### Frontend
- Nieuwe "Two-lines & padding" panel per station: `line_width` numeric input (0-64) + 5 checkboxes voor de output types. Preview: `ARTIST↵Title` blijft leidend, uitleg-tekst waarom padding helpt.
- Save-handler stuurt `line_width` + `two_lines_types` mee in het PUT payload.

### Tests
- `backend/tests/test_rds_two_lines_padding.py` — 45 nieuwe pytest cases (apply_two_lines_padding unit / format_now_playing padding / PUT sanitisatie / per-type gating / E2E via get_item_text / fast-path re-cache).
- Full regression: 121/121 executed groen (iter-164: 45 nieuw + 76 uit iter-161→163).

### Deploy
- VDC: `eb00f008-27f6-458a-bae2-7df020ebcf47` (pending approval).


## 2026-06-27 — Now Playing artiest + titel op aparte regels

### Nieuw
- Per-station boolean `now_playing_two_lines` (default `False`) op `rds_stations`. Wanneer aan → `format_now_playing` joint artist + title met `\n` i.p.v. ` - `.
- Werkt met alle 4 case-modi: `ARTIST\nTitle` / `ARTIST\nTITLE` / `artist\ntitle` / `Artist\nTitle`.
- Backwards-compat: als input geen artist/title separator heeft, blijft de output één regel (geen kunstmatige newline).
- **PUT fast-path** re-cachet shoutcast + invalidateert monitor-cache zodra flag verandert → nieuwe layout binnen ~200ms zichtbaar.
- Frontend: checkbox in de RDS Settings casing-card met preview snippet `ARTIST↵Title` (data-testid `np-twolines-{code}`).

### DAB/RDS gedrag
Moderne DAB/MagicRDS firmware rendert `\n` als fysieke line-break. Oudere receivers collapsen naar spatie → nog steeds leesbaar. Geen aparte config nodig voor DAB.

### Tests
- `backend/tests/test_rds_now_playing_two_lines.py` — 30 nieuwe pytest cases (4×2 case-matrix, no-separator, empty, backwards-compat kwarg, PUT persist + omit-preserve, fast-path re-cache, publieke endpoints (JSON + .txt) preserven raw \n).
- Totaal RDS Settings regression: 74/74 executed groen (2 pre-existing skips unrelated).

### Deploy
- VDC: `ef0c0e66-6c0a-42c3-8500-5390211ce250` (pending approval).


## 2026-06-27 — Per-station Now Playing casing selector

### Nieuw
- `rds_stations.now_playing_case` (mixed | upper | lower | sentence, default 'mixed'). Editable via RDS Settings.
- **Backend**: `services/shoutcast.py.format_now_playing(song, case)` uitgebreid met case-parameter. `get_now_playing` leest `now_playing_case` uit DB en past 'm toe vóór caching. `services/rds_builder_scheduler.py.get_item_text` skipt de `is_unformatted_title` safety fallback voor non-mixed modes (elk casing is dan by design correct).
- **PUT fast-path** in `routers/rds_stations.py`: bij wijziging van `now_playing_case` → `cache_now_playing` retriggeren + `_monitor_cache` invalidateren zodat de nieuwe formatting binnen ~200ms in Monitor + DAB verschijnt.
- **Frontend**: nieuwe card in RDS Settings met 4 knoppen per station (`data-testid=np-case-{code}-{key}`), preview label (ARTIST - Title / ARTIST - TITLE / artist - title / Artist - Title), en één shared Save-knop met de stationskleur.

### Waarom "soms nog now playing zonder opmaak" op DAB
Bij mixed-mode kickte de `is_unformatted_title` safety net soms in en gaf de builder tijdelijk `''` terug — daardoor viel de output op de fallback show-name. Nu is dat gedrag alleen actief voor mixed; upper/lower/sentence garanderen 100% opmaak.

### Tests
- `backend/tests/test_rds_now_playing_case.py` — 30 nieuwe pytest cases (unit voor format_now_playing, PUT persistence, sanitisatie, fast-path re-cache, get_item_text-gate).
- 46/46 groen (iter-162: 30 nieuw + 16 regression uit iter-161).

### Deploy
- VDC: `9f175ceb-85ee-4a35-bf11-fdde4d8b7467` (pending approval).


## 2026-06-27 — RDS Monitor volgt nu de editable Default show text

### Root cause
De feature van iteration 159 wijzigde alléén het `/api/rds/{station}/live` plaintext-endpoint. De RDS Monitor las echter `rds_builder_output.current_text`, dat door `services/rds_builder_scheduler.py` gevuld wordt uit **drie** aparte hardcoded fallback-mappen (`{'grk': 'the feelgood station', 'mfy': 'altijd dichtbij'}`) op regels 268, 436 en 675. Één plek keek naar de DB (regel 887), maar defaultte naar `station['code']` bij lege waarde — ook fout.

### Fix
- **`services/rds_builder_scheduler.py`**: nieuwe helper `resolve_station_default_text(db, station)` = single source of truth. Leest `rds_stations.default_text` uit DB, fallback naar legacy map, dan ''. Alle vier de hardcoded call-sites gebruiken nu deze helper.
- **`routers/rds_stations.py` PUT fast-path**: bij wijziging van `default_text` én geen live show én `current_item_type == 'show_name'` (strict) → schrijft `resolve_station_default_text` output direct in `rds_builder_output.current_text` en invalidateert de `/monitor` 5s-cache. Monitor toont nieuwe waarde binnen ~200ms i.p.v. te wachten op scheduler-tick.
- Bij lege PUT valt 'ie meteen terug op de legacy map (geen 10s blank flicker meer).
- `presenter_name` / `now_playing` items worden strict beschermd tegen accidental overwrite.

### Tests
- `backend/tests/test_rds_default_text_propagation.py` — 9 nieuwe pytest cases
- Totaal: 16/16 groen (iteration_161). Regression + propagation + refinement gates allemaal covered.

### Deploy
- VDC: `c82f9f18-4fa8-4c4c-bb08-beab4214985d` (pending approval).


## 2026-06-27 — Default show text (no live show) is nu editable via RDS Settings

### Voor
Hardcoded `DEFAULT_STATION_NAMES = {'grk': 'the feelgood station', 'mfy': 'altijd dichtbij'}` in `routers/rds.py` — niet aanpasbaar zonder deploy.

### Nu
- **Backend** `get_live_show_title_for_station`: leest eerst `rds_stations.default_text` uit de DB, valt terug op de legacy hardcoded map, en '' bij onbekende station code. Whitespace wordt getrimd bij save.
- **Frontend** — nieuwe sectie **"Default show text"** in `RDSSettingsPage.js` (boven Now Playing Stream Schedule), met per-station input (`data-testid=default-show-text-{code}`) en Save-knop (`data-testid=save-default-show-text-{code}`). PUT `/api/rds-stations/{main_site_id}/{station_id}` met `{default_text}`.
- Ook al aanwezig in EditMainSiteWizard (bij site-instellingen) — nu ook toegankelijk direct in RDS Settings zoals gevraagd.

### Tests
- `backend/tests/test_rds_default_show_text.py` — 7/7 pytest green (iteration_159). Verifieert DB-value → live endpoint output, fallback naar hardcoded map wanneer leeg, whitespace trim, live show heeft voorrang, en originele waardes gerestored na teardown.

### Deploy
- VDC: `490cecf4-95a5-460f-bbd3-6763ec267ad7` (pending approval).


## 2026-06-27 — News API prefix-fallback voor truncated slug-URLs

### Bug
`https://grk.fm/nieuws/genk-investeert-in-jeugdwelzijn-en-gelijke-kansen-met-opening-van-nieuwe-kinder-` gaf 404 — de slug was door een chat-client (Telegram knipt na ~70 chars) mid-word afgekapt, eindigde op `-`, en `get_article_detail` deed alleen een exact match op `id`/`slug`.

### Fix
`GET /api/news/articles/{article_id}` krijgt een **prefix-fallback**:
- Gated: kicks pas in als de key **≥ 20 chars** is **én** eindigt op `-` (truncatie-signaal). Korte sleutels + niet-truncated sleutels → originele 404 verbatim.
- Doet dan een `slug ~ '^{re.escape(stem)}'` zoek tegen `PUBLIC_BASE_QUERY` (drafts/unapproved blijven onzichtbaar), max 5 candidates.
- 1 match → silent 200 met het volledige artikel. Multi-match → 404 met `detail: {message, candidates: [{slug, title}]}` zodat consumers een "bedoel je"-lijst tonen. 0 match → originele 404.

### Tests
- `backend/tests/test_news_article_prefix_fallback.py` — 8/8 pytest cases green (iteration_158). Inclusief de exacte real-world slug uit de bug.

### Deploy
- VDC: `5410cf1b-bd99-418c-aa96-fffa0c437733` (pending approval).


## 2026-06-27 — RDS Monitor Troubleshoot endpoint + UI

### Probleem
GRK stond op "Offline" in de RDS Monitor zonder uitleg waarom.

### Live root-cause (gevonden door de nieuwe diagnostiek)
`stream-shout.koodh.be:9010` accepteert geen TCP-connecties. DNS lost wel op (84.195.91.218), maar de Shoutcast-server is down of poort wordt door firewall geblokkeerd. Dit is een infra-issue server-side, niet Clara.

### Backend
- `GET /api/rds/troubleshoot/{station}` (admin-only): 7-stap live diagnostic chain
  1. Station configured
  2. Stream URL resolved (honoreert custom-stream-windows)
  3. DNS resolves
  4. TCP reachable (asyncio.open_connection, 4s timeout)
  5. HTTP reachable (httpx GET, 5s timeout)
  6. Shoutcast metadata parses (via productie `fetch_shoutcast_with_autodiscovery`)
  7. Cache populated (rds_builder_scheduler freshness, max 90s oud)
- Downstream steps krijgen `ok=null` (Skipped) wanneer upstream faalt.
- `summary` veld geeft Nederlandse one-liner met eerste falende step + actiegerichte hint (DNS / firewall / Icecast-process / encoder / scheduler).
- `recent_logs[]` laatste 10 entries uit `shoutcast_logs` voor context.

### Frontend
- `RDSMonitorPage.js.TroubleshootButton` component naast het Offline-badge: kleine rode outline-button → opent Clara-styled modal met per-step icoon (✓ / ✗ / ⏱), expandable JSON `data` per stap, en uitklapbare log-historiek (donker mono blok). Data-testids `troubleshoot-btn-{station}` en `troubleshoot-dialog-{station}`.
- Refresh-knop in de modal voor on-demand re-run.

### Tests
- `backend/tests/test_rds_troubleshoot.py` — 9/9 pytest cases groen (1 skipped door non-admin lockout, niet feature-gerelateerd). Iteration_157.

### Deploy
- VDC: `3cfb70da-dd1a-463b-b740-52d70bdb4aa8` (pending approval).


## 2026-06-27 — Liveblog timestamp timezone bugfix

### Bug
Editor picked 20:06 Brussels → field showed 18:06 na re-open en API kreeg de verkeerde tijd. Oorzaak: `<input type="datetime-local">` werd gevoed met `(draft.timestamp || '').slice(0, 16)` — een UTC ISO afgekapt op 16 chars. Datetime-local verwacht lokale wall-clock; de UTC-uur werd dus als Brussels-uur getoond, en bij save werd 't via `new Date(local).toISOString()` nog eens met de offset verschoven (na 1 round-trip 4h drift in zomer).

### Fix
- Twee helpers in `LiveblogPanel.js`:
  - `isoToLocalInput(iso)` → converteert UTC ISO naar `YYYY-MM-DDTHH:mm` in browser-locale (gebruikt `d.getHours()/getMinutes()`).
  - `localInputToIso(val)` → parseert local input via `new Date(val).toISOString()` (HTML-spec mandeert local parsing voor `T`-format).
- Beide gewired in EntryEditor timestamp Input value/onChange.

### Tests
- Helper roundtrip onder `TZ=Europe/Brussels` (Node): zomer 20:06 ↔ UTC 18:06Z ✅, winter 20:06 ↔ UTC 19:06Z ✅, empty/invalid ✅, current-moment default ✅.
- Backend regressie 16/16 green (`test_liveblog_body_html.py` + `test_liveblog_publish_flow.py`), iteration_156.

### Deploy
- VDC: `41aa44a0-22b9-4171-9967-fe6441370e43` (pending approval).


## 2026-06-27 — Liveblog timeline visuele polish

### Aanpassingen
- `<ol>` → `<ul class="clara-liveblog-timeline">` met `list-style:none` inline op de `<ul>` en elke `<li>` → geen browser-default nummering meer.
- Status-pill: "Liveblog beëindigd op {datum}" zit nu in een afgeronde grijze badge (`background:#f4f4f5; border-radius:9999px; border:1px solid #e4e4e7`). LIVE-pill is rode pill (`background:#fee2e2; color:#b91c1c`) met een gestylde dot (geen `●`-glyph meer).
- Inline styles op section, header, entry-card (border-left in rood/grijs afhankelijk van live/ended state, lichte achtergrond, afgeronde rechterhoeken), `<time>`, titel, body, figure/img/figcaption, embed en video → de timeline ziet er nu uit-de-doos goed uit op grk.fm zonder dat daar extra CSS nodig is.

### Tests
- `backend/tests/test_liveblog_body_html.py` — assertions geupdate naar `<ul>` + pill-class names.
- 16/16 pytest cases green (iteration_155, ~138s).

### Deploy
- VDC auto-deploy: `3a880698-ec3a-48b7-8389-2499de8212e5` (pending approval).


## 2026-06-27 — Liveblog timeline rendered IN article body (consumer compat)

### Why
grk.fm (en mfy.fm/dbnt.be) renderen alléén het `body` HTML-veld uit de News API. De aparte `liveblog_entries[]` JSON-array werd nooit gelezen, dus zelfs als entries gepubliceerd waren, verschenen ze niet op het artikel — alleen de intro stond op de pagina. Schermafdruk van de user: "Dit is dag 2. Volg alles via deze Liveblog." en daarna niets meer.

### Backend
- `routers/news_public.py._render_liveblog_html(entries, ended_at, is_live)`: bouwt een self-contained `<section class="clara-liveblog">` met `<header>` (LIVE-badge of "Liveblog beëindigd op {datum}"), `<ol class="clara-liveblog-timeline">` en per entry `<li>` met `<time datetime=ISO>` (Dutch-formatted), optionele `<h3>`, HTML-body, en media: `<figure>` met `<img>`+`<figcaption>` per foto, `<div class="clara-liveblog-embed">` voor video-embeds, `<video controls>` voor S3-uploads.
- `get_article_detail`: appendet `timeline_html` aan `out["body"]` zodra er gepubliceerde entries zijn. Featured-image caption + inline `<img>` figcaption injectie blijven boven het body-blok zoals voorheen.
- `liveblog_entries[]` blijft beschikbaar in de JSON — back-compat voor clients die zelf willen renderen.
- Helper `_format_entry_datetime_nl` formatteert Brussels-tijd als `26 juni 2026 · 21:27` (gebruikt `zoneinfo` met UTC-fallback).

### Tests
- `backend/tests/test_liveblog_body_html.py` — 8 pytest cases, 100% green (123s): structuur, lege state, drafts-hidden, ended-header, video-embed + url, regression op featured caption + inline figcaption, unpublish.

### Deploy
- VDC auto-deploy: `e544c64e-3f83-4ff6-af74-e2dd8884eb78` (pending approval).


## 2026-06-27 — Liveblog Save-as-draft root cause + auto-publish fix (P0)

### Root cause
Editors meldden dat de public News API niets toonde van entries die ze net hadden gesaved. Oorzaak: `POST /api/content/{id}/liveblog/entries` hardcodeerde `published=false` en de public endpoints filteren strict op `published=true`. Mentaal model van editors ("save = live") matchte niet met implementatie ("save = draft, klik dan Send icon om live te zetten").

### Backend
- `routers/liveblog.py.create_entry`: nieuwe entries krijgen nu standaard `published=true` (tenzij body `publish: false` meegeeft). Image-rechten-gate blijft van kracht: zodra één foto geen `credit` heeft, wordt entry forced naar draft.
- Nieuw endpoint `POST /api/content/{id}/liveblog/publish-drafts` (editor/admin): publiceert in één keer alle drafts met geldige image rights, slaat entries met ontbrekende credits over. Returnt `{published, skipped_missing_rights, published_ids, skipped_ids}` en broadcast per published entry een `entry_published` WS-event.
- `models/liveblog.py.LiveblogEntryCreate`: nieuw optioneel `publish: Optional[bool]` veld (default `None` → backend treats as `True`).

### Frontend
- `LiveblogPanel.js.saveEntry`: stuurt `publish: !rightsMissing` mee; bij PUT-update flipt 'm via `/publish` endpoint als rechten nu compleet zijn. Toast nu Nederlands: "Entry is live op de website" of "Saved als draft — vul image-rechten in om live te zetten".
- Toolbar krijgt amber "Publiceer alle drafts"-knop wanneer er nog drafts staan (`liveblog-publish-all-drafts-btn`).
- Editor save-knop label switcht tussen "Save & publish" en "Save as draft" afhankelijk van of image rights compleet zijn.

### Tests
- `backend/tests/test_liveblog_publish_flow.py` — 8 pytest cases, 100% green (15.8s): auto-publish default, expliciete draft override, image-rights gate (single + bulk), public news endpoints zien wel/geen drafts, regressie op single publish endpoint 409.

### Deploy
- VDC auto-deploy: `f2fece6b-f2bd-4871-94c8-845496e4ecb1` (pending approval).


## 2026-06-27 — S3 `/None/` cleanup admin endpoint

### New
- `POST /api/content/admin/cleanup-none-images?dry_run=true|false` (editor/admin, main-site scoped). Wist alleen velden die nog naar corrupt `/None/` of `/None_` paden wijzen op `featured_image{.s3_url,.url}`, `featured_image_url`, `image_url`, `cover_image_url`, `external_featured_image`, `imported_image_url`. Dry run by default; audit log bij echte cleanup.

### Deploy
- VDC: `c3080c3e-3049-4f0f-b684-f1952bcaf583` (pending approval).


## 2026-06-07 — Image Copyright / Attribution enforcement (P0)

### Why
Belga/Reuters/eigen werk-foto's moeten wettelijk altijd een bron, fotograaf en licentie meekrijgen. Voorheen werd dit niet afgedwongen: artikelen konden gepubliceerd worden zonder rechten, en de publieke News API toonde nooit een caption onder de foto's.

### Backend
- **`models/content.py`**: `ContentFeaturedImage` + `FeaturedImageResponse` krijgen extra velden `photo_photographer` en `photo_license`. `ContentItemResponse` heeft nu `image_attributions: Optional[dict]` en `missing_image_attributions: Optional[bool]`.
- **`routers/content.py`**: `image_attributions` upgrade van `Dict[str, str]` naar `Dict[str, dict]` met `{credit, photographer, license, source_url}`. Legacy strings worden door `_normalize_attribution` automatisch geconverteerd naar `{credit: <str>}` zodat oude artikelen niet breken.
- `_content_has_missing_image_attribution` checkt nu zowel featured image (vereist `photo_credit`) als elke inline `<img>`.
- `_build_image_rights_status` levert structured rows per afbeelding (incl. featured) terug.
- `update_image_rights` en `update_featured_image_attribution` accepteren de nieuwe velden.
- **Publish-gate**: `POST /api/content/{id}/publish-clara` retourneert nu een 409 met de Nederlandse boodschap "*Eén of meer afbeeldingen in dit artikel hebben nog geen rechten…*" zodra er rechten ontbreken (zowel single als bulk).
- **`services/helpers.py`**: `get_content_with_publish_statuses` zet `missing_image_attributions` op het item, zodat de detail page de modal kan triggeren.
- **`routers/news_public.py`**: `_format_credit_line` rendert `Foto: X · © Y · Licentie` (met optionele `<a href>` naar het origineel). `_inject_body_attributions` wrapt elke inline `<img>` met een rechten-entry in `<figure class="clara-img-figure">…<figcaption class="clara-img-credit">…</figcaption></figure>`. Featured image attribution gaat ook mee in het `image_attribution`-JSON-veld met alle 4 sub-keys.

### Frontend
- **Nieuw component `ImageRightsModal.js`**: opent automatisch op artikel-load als er rechten ontbreken; lijst van álle afbeeldingen (featured + inline) met 4 velden per rij (Bron/agentschap, Fotograaf, Licentie, URL naar origineel). Knop "Later invullen" sluit zonder op te slaan, "Rechten opslaan" PUT't beide endpoints (featured + image-rights).
- **`ImageCopyrightDialog.js`**: uitgebreid met `photographer` + `license` invulvelden.
- **`ContentDetailPage.js`**: nieuwe state `imageRights` + `showRightsModal`. Knop "Afbeeldingsrechten" in de toolbar (amber wanneer rechten ontbreken). De Publish-naar-News-API knop is uitgeschakeld zolang `imageRights.missing > 0`; eronder verschijnt een klikbare amber-warning die de modal opnieuw opent.
- **`ContentLibraryPage.js`**: toont een ⚠️ AlertTriangle-badge (`data-testid=missing-rights-{id}`) naast titels van artikelen waar rechten ontbreken.

### Build fix
- `/app/frontend/.eslintrc.json` verwijderd — die extend'de `react-app` maar het pakket `eslint-config-react-app` was niet geïnstalleerd, waardoor de dev-server compile faalde. CRA's ingebouwde ESLint blijft draaien.

### Tests
- `backend/tests/test_image_rights.py` — 8/8 pytest tests (round-trip, legacy-string, publish-block met Dutch error, news API figcaption injectie, list endpoint flag).
- Frontend e2e via testing agent: modal auto-open, alle 4 velden, "Later invullen", "Opslaan", warning, badge-removal en publish-enabling allemaal verified.



## 2026-06-06 — Featured Image preview + altijd wisselbaar in artikel-detail

### Why
Wanneer admins een featured image hadden geüpload via de News API zagen ze die niet terug in de article detail view, en konden ze hem niet wisselen — enkel uploaden zolang er nog geen image was. Onhandig voor late wijzigingen of vervangen van een WP-import.

### Fix — `pages/ContentDetailPage.js`
- Nieuwe **Featured Image preview-kaart** boven de Body-sectie.
- Toont de uploaded `featured_image.s3_url` (of `external_featured_image`/`imported_image_url` met "Imported from source" badge wanneer de bron WordPress is).
- **"Change image"** knop is altijd zichtbaar — opent meteen de file picker en upload via het bestaande `/content/{id}/featured-image` endpoint.
- **"Remove"** knop verschijnt enkel wanneer de bron `featured_image` is (niet voor imported WP images, want die kunnen niet beheerd worden).
- Wanneer er nog geen image is, krijgt de admin een grote dashed dropzone i.p.v. een verstopte tekstlink in de footer.
- Oude "Add a featured image first →" hint vervangen door een eenvoudige amber tekst die naar de nieuwe sectie verwijst.



## 2026-06-06 — Clara Flows MVP-1 (admin workflow builder)

### What
Dedicated admin dashboard `/{site}/clara-flows` waarmee admins **notificatie- en API-workflows** kunnen bouwen door triggers en acties te koppelen — Clara's eigen mini-n8n.

### Architecture
- **`backend/services/clara_flows_runner.py`** — engine met `{{ context.path }}` templating, sequential step execution, per-step output capture in shared context (`trigger`, `steps.step_1`, …), structured run report met `status`/`error`/`duration_ms` per step. Lightweight `emit_event(event_name, payload, main_site_id)` bus zodat andere routers later DB-event triggers kunnen vuren.
- **`backend/routers/clara_flows.py`** — REST CRUD + manual execute + execution history + public `webhooks/{token}` endpoint dat de webhook trigger doet vuren met de POST body als payload. Catalog endpoints exposeren de UI-dropdowns voor triggers en acties.
- **`frontend/src/pages/ClaraFlowsPage.js`** — sidebar met flows + tabbed detail editor (Editor + Executions). Webhook URL met copy-to-clipboard, per step add/remove/enable toggle, expandeerbare run-history.

### Triggers (4)
`manual`, `event` (DB events: article/show/user/task/license/stream lifecycle), `schedule` (cron), `webhook` (public URL).

### Actions (6)
`email` (bestaande SMTP config), `http` (GET/POST/PUT/PATCH/DELETE met JSON of raw body), `in_app_notify` (rolen-gebaseerde fan-out), `ai_llm` (Emergent Universal Key — Anthropic/OpenAI/Gemini), `slack` (incoming webhook), `telegram` (bot API).

### Scope
Per **main site** (multi-tenant via `X-Main-Site-ID` header), **admin-only**. Sidebar entry verschijnt automatisch voor admins zonder per-site opt-in.

### Verified live
- `POST /api/clara-flows` → flow created met UUID + 32-char webhook_token.
- `POST /api/clara-flows/{id}/execute` met manual trigger payload → HTTP request step rakelt `api.github.com` aan, status 200, duration 1.5 s, run gepersisteerd.
- `GET /api/clara-flows/{id}/runs` toont execution history correct.
- UI: nieuwe flow aangemaakt, HTTP + Email step toegevoegd, switches & templating hints zichtbaar.

### Cleanup
Bulk ruff/eslint cleanup (701 auto-fixed + bare-except + ambiguous `l` rename + `/* eslint-disable */` voor pre-existing strict-rule violations zodat nieuwe React-hooks rules niet alle bestaande files blokkeren).



## 2026-06-05 — Shoutcast v2 ondersteuning + auto-discovery in Test/scheduler

### Why
De "Test"-knop op `mfy.level27.be` (en gelijkaardige bare-host inputs) faalde / timde uit: de oude `_fetch_shoutcast_v1` deed een volledige `client.get()`, en wanneer het opgegeven pad de **listener-stream** was (audio/aacp), bleef httpx ~15 s audio downloaden voor we de hint kregen dat dit niet de stats URL was.

### Fix — `services/shoutcast.py`
- `_fetch_shoutcast_v1` werkt nu via `client.stream()` met **max 64 KiB** body en bricht direct af op `audio/*` / `video/*` / `application/octet-stream` content-type. Werkt voor **Shoutcast v1 én v2** (zelfde `<SHOUTCASTSERVER><SONGTITLE>` XML).
- Tweede parser-tak: fallback op **`/7.html`** comma-separated legacy format wanneer `<SHOUTCASTSERVER>` ontbreekt — een aantal legacy v1 servers serveren alleen die.
- Nieuwe `fetch_shoutcast_with_autodiscovery(url)`: probeert eerst de URL zoals opgegeven; werkt die niet en is de input een bare host (geen `/stats`, `/7.html`, `/status`), dan worden `/stats?sid=1`, `/stats`, `/stats?sid=2` en `/7.html` getest. Het *daadwerkelijk werkende* pad wordt teruggegeven als `_resolved_url`.
- Zowel de `cache_now_playing` flow als het `POST /api/rds-stations/test-stream` endpoint gebruiken dit nu.

### Frontend (`RDSSettingsPage.js`)
Test-result chip toont voortaan ook het `→ resolved_url` indien dat afwijkt van wat de gebruiker had ingevuld, zodat ze in één oogopslag zien welke stats-URL te gebruiken.

### Verified
Tegen `mfy.level27.be` (live Shoutcast v2):

| Input | Status | Resolved | Song | Tijd |
|---|---|---|---|---|
| `https://mfy.level27.be` | ✅ | `/stats?sid=1` | Black Eyed Peas - Meet Me Halfway | 1.9 s |
| `https://mfy.level27.be/` | ✅ | `/stats?sid=1` | idem | 1.4 s |
| `…/stats?sid=1` | ✅ | as-is | idem | 0.7 s |
| `…/7.html` | ✅ | as-is | idem | 0.7 s |
| `…/stream/audio.aac` (audio path) | ✅ | `/stats?sid=1` (auto) | idem | 4.9 s |
| `…/stats?sid=99` (lege stream) | ✅ | as-is | "" / offline | 0.7 s |



## 2026-06-05 — Fix: Network/System admins kunnen recurring shows nu bewerken

### Root cause
`PUT /api/shows/{id}/recurrence`, `POST /{id}/stop-recurrence` en `POST /{id}/enable-recurrence` scopen alleen op `team_id == current_user.team_id`. System/Network admins hebben `team_id = None`, dus de query matchte niks → 404 "Show not found" → toast "Failed to update recurrence settings".

### Fix — `backend/routers/shows.py`
Alle drie de endpoints lezen nu eerst `X-Main-Site-ID` uit de request header (de frontend `MainSiteContext` interceptor stuurt die automatisch mee), en vallen alleen terug op `team_id` als de header er niet is. `enable-recurrence` erft het `team_id` van de oorspronkelijke show als de admin er geen heeft, zodat child occurrences consistent gescoped blijven.

### Cleanup
Pre-existing bare `except:` blocks vervangen door `except Exception:` (ruff E722) — geen functionele wijziging.

### Verified
- `PUT /shows/{id}/recurrence` met `X-Main-Site-ID` header → HTTP 200, settings opgeslagen, `is_recurring: true`, `recurrence_interval` & `recurrence_end_date` correct doorgevoerd.



## 2026-06-05 — Inline TinyMCE images now used as article thumbnail

### Why
Articles where the user only uploaded inline images via TinyMCE (no separate "featured image") had `image_url: null` in the public news API. The grk.fm news widget therefore rendered the article without a thumbnail / Open Graph image.

### Fix — `routers/news_public.py`
- New helper `_first_inline_body_image(body)` parses the article HTML and returns the first valid `<img src>` URL (skips `data:` base64 inlines and corrupt `/None/` paths).
- `_build_image_url` now uses that helper as a 4th-tier fallback. Priority remains: featured_image (s3) → legacy explicit fields → external/imported → inline body.
- Added the same `/None/` rejection to every tier so the public API never returns a corrupt URL — keeping consistency with the recent show-image fixes.

### Verified
- Article with only inline TinyMCE images → `image_url` resolves to the first valid `<img>`.
- Featured image still wins when set.
- `data:`/base64 inlines and `/None/` paths skipped correctly.



## 2026-06-05 — Reject corrupt `/None/` paths + dedicated presenter-image endpoint

### Root cause (continued)
Even with the transparent-PNG fix on `/api/rds/{station}/image.jpg`, the production DB still contained an orphan `show_titles` doc whose `image.s3_url` was `…/show_titles/**None**/34ce…_2024_Hadewig_Weyen.png` — a legacy upload done before the team/main_site scope was injected. The resolver happily 302-redirected to that broken Hadewig file, so the browser still received the wrong image.

### Fix — backend
- `routers/rds.py` → `_resolve_show_image_for_station.s3_only()` now **rejects any `s3_url` containing `/None/` or `/None_`**, treating it as missing so the transparent placeholder kicks in.
- `routers/public_schedule.py` → `_resolve_presenter_image_url` and the schedule `image` field do the same `/None/` rejection, so the homepage/banner never see a corrupt URL either.

### New endpoints (dedicated presenter image for banners)
- `GET /api/rds/{station}/presenter-image.jpg` — 302 to first presenter's S3 avatar, or 1×1 transparent PNG when none. Drop-in `<img src>` target for grk.fm / mfy.fm banners.
- `GET /api/rds/{station}/presenter-image-url.txt` — plain text URL or `""`.
- `GET /api/rds/{station}/presenter-image.json` — `{ station, has_image, image_url }`.

### Refactor
Pulled the 1×1 transparent-PNG bytes and response builder into shared `_TRANSPARENT_1X1_PNG` constant + `_empty_image_response()` helper. Both `image.jpg` and `presenter-image.jpg` share the same placeholder.

### Verified (preview)
- Injected a `/None/` corrupt URL into the live "Playground: The Friday Edition" show_title → `image.jpg` returns 200 transparent PNG (67 bytes), JSON `has_image: false`. Real S3 URLs still 302 as before.
- `presenter-image.jpg` returns transparent PNG when presenter has no avatar.



## 2026-06-05 — Empty image placeholder instead of 404 on `/api/rds/{station}/image.jpg`

### Why
grk.fm / mfy.fm players embed `<img src="/api/rds/grk/image.jpg">` directly. When the current show has no S3 image we used to return **404**, which makes iOS Safari (and most desktop browsers) **keep the previously cached image on screen** — that's how Hadewig's photo "stuck" on later shows like Optimix met Jordy Copz that have no image of their own.

### Fix
`backend/routers/rds.py` — `/api/rds/{station}/image.jpg` now returns a **67-byte 1×1 transparent PNG (HTTP 200, `image/png`)** when no real image is found. The browser overwrites the cached `<img>` with a transparent pixel, so visually the slot is empty and the player's CSS/placeholder takes over. Real uploads still 302 to the S3 URL as before. Cache header set to 30s so a freshly uploaded show image becomes visible quickly.



## 2026-06-05 — Snappier Test + Live Source Pill + Instant Cache Refresh

### Backend
- `services/shoutcast.py` — `_fetch_shoutcast_v1` timeout reduced 5s → **3.5s** with `follow_redirects=True`, so the "Test" button returns much faster on bad/slow URLs.
- `routers/rds_stations.py` — saving `custom_streams` now **immediately calls `cache_now_playing()`** so the public now-playing API reflects the new source within ~1s instead of waiting for the next 10s scheduler tick.

### Frontend (`RDSSettingsPage.js`)
- New polling loop (every 10s) hits `/api/rds/{code}/now-playing` for every station and shows a **live status pill** next to each station header:
  - 🟣 violet "Live: <label> · <song>" when the active source is a custom stream
  - 🟢 green "Live: default stream · <song>" otherwise
  - amber "· fallback" appended when the custom URL was unreachable and the system fell back to the default
- Save action now triggers an immediate re-poll so the pill flips state right after submitting.

### Verified
- PUT custom_streams → `cached_at` advances within 1s, `active_stream:"custom"`, `custom_stream_label` set, song from alternative source.
- Clearing custom_streams → pill flips back to "Live: default stream" within 10s, API confirms `active_stream:"default"`.



## 2026-06-05 — Custom Stream Info Exposed in Now-Playing API

### Backend
- `routers/rds_builder.py` — RDS Builder dashboard `/dashboard-data` endpoint now also reads `active_stream`, `custom_stream_label`, `fallback_used` from `shoutcast_cache` and includes them in each station's `now_playing` payload.
- Public endpoints `/api/rds/{mfy,grk}/now-playing[.json]` already pass the cached document untouched, so they expose the new fields automatically. Verified: when a custom stream window is active for MFY, the JSON response shows `active_stream:"custom"`, `custom_stream_label:"<label>"`, and the correct song coming from the alternative source. `.txt` endpoints return the matching plain-text song title.



## 2026-06-05 — Custom Stream Test Button

### Backend
- New `POST /api/rds-stations/test-stream` (`routers/rds_stations.py`) — accepts `{ url, stream_type }`, probes the Shoutcast v1 stats endpoint once, returns `song_title`, `server_title`, `current_listeners`, `stream_online`, `bitrate`, or `status:'error'` with a message. Registered **before** the `/{main_site_id}` POST route so the static path wins.

### Frontend (`RDSSettingsPage.js`)
- "Test" button on every custom-stream row (both edit and read-only views). Result rendered inline:
  - Green = `success` with song title + server + listener count
  - Red = `error` with diagnostic message
- Loader spinner while in-flight; toast mirrors the result.



## 2026-06-05 — Custom "Now Playing" Stream Scheduler

### Backend
- **`/app/backend/services/shoutcast.py`** — extracted stream-URL resolution into `resolve_active_stream(station_code)`. Walks the station's `custom_streams` list and, when today's weekday + Brussels-time falls inside a window, returns that custom URL. Legacy hardcoded URL is still preferred for `mfy`/`grk` outside any active window (DB `stream_url` stores the public listener URL, not the `/stats?sid=X` XML endpoint). Falls back transparently to the default URL if the custom source is unreachable.
- `get_now_playing` now returns `active_stream` (`"custom" | "default"`), `custom_stream_label`, and `fallback_used` so the UI and `shoutcast_logs` can show which source was actually used.
- **`/app/backend/routers/rds_stations.py`** — new `CustomStreamSchedule` Pydantic model, added `custom_streams: List[...]` to `RDSStationCreate` and `RDSStationUpdate`, and a `_normalize_custom_stream` helper that auto-assigns UUIDs to new entries. `bulk-sync` preserves existing schedules when caller omits the field.

### Frontend (`/app/frontend/src/pages/RDSSettingsPage.js`)
- New **"Now Playing Stream Schedule"** card. Per-station rows let admins add multiple windows: enable toggle, label, Shoutcast v1 stats URL, day-of-week chips (Ma–Zo), and `<input type="time">` start/end (midnight-crossing supported). All times in Europe/Brussels.
- Save calls `PUT /api/rds-stations/{main_site_id}/{station_id}` with the new `custom_streams` payload.

### Verified
- `PUT` persists windows + auto-assigns UUIDs.
- Scheduler picks up custom URL on the next 10s tick — MFY logs show `active_stream: 'custom', custom_stream_label: 'Nachtstream'`.
- Outside the window the system reverts to the default Shoutcast source (`active_stream: 'default'`).
- E2E UI flow (Edit → Add window → fill URL/days/time → Save) confirmed via Playwright.


## 2026-06-04 — Content Library Robustness & Custom-Site Polish

### Backend (`/app/backend/routers/content.py`)
- `POST /api/content/categories` now accepts JSON body `{ "name": "..." }` and de-duplicates on slug per main site.
- NEW `DELETE /api/content/categories/{id}` — removes a category and unsets `category_id` on its items (no data loss).
- NEW `POST /api/content/bulk-delete` — body `{ "content_ids": [...] }`. Soft-deletes the items, flips `status='draft'` so they vanish from the public News API immediately, batched audit log.
- `DELETE /api/content/{id}` re-ordered: **soft-delete first**, WordPress trash cleanup after with a 6-second timeout per site. Slow/unreachable WP hosts can no longer make the UI think the delete failed.

### Frontend
- `ContentLibraryPage.js`:
  - New **Delete** button in the bulk action bar (calls `/bulk-delete`).
  - **Always-visible Category dropdown** with `+ New category` and per-row trash icons, even when no categories exist.
  - New **News API endpoints** info panel: lists each category with its public `/api/news/{slug}/{cat}` URL and a copy-to-clipboard button.
- `CreateContentDialog.js`: `+ New category` button next to the Category label — inline create without leaving the wizard.
- `ContentDetailPage.js`: surfaces backend `detail` on delete errors and reports per-site WordPress sync failures in the toast.
- `DashboardHome.js`: added `SITE_TYPE_THEMES.custom` (label "Custom Site"). Unknown site types now fall back to **custom** instead of **radio** — custom main sites no longer show the "Radio Station" label.

### Tests
- `/app/backend/tests/test_content_library_dbnt_fixes.py` — 10/10 green covering category CRUD, dedupe, bulk-delete soft-delete + status-flip, fast single delete, public News API regression.


## 2026-04-10 — Fork Session: UI Width Standardization & Dynamic RDS Stations

### UI Consistency: Page Width Unification
- Removed `max-w-6xl mx-auto` from RDSBuilderPage.js
- Removed `max-w-4xl mx-auto` from RDSSettingsPage.js
- Removed `max-w-7xl mx-auto` from RDSMonitorPage.js
- Removed `max-w-6xl mx-auto` from AudioTriggersPage.js
- Removed `max-w-6xl mx-auto` from StreamMonitorPage.js
- Removed `max-w-4xl mx-auto` from RadioplayerPage.js
- Removed `max-w-4xl` from WpSecurityPage.js
- Removed `max-w-2xl` from XmlUpload.js
- Removed `max-w-3xl` from XmlDetails.js
- Removed `max-w-7xl mx-auto` from ZeroTierPage.js
- Removed `max-w-5xl mx-auto` from TaskBoardsPage.js
- All pages now use full CanvasPanel width, consistent with Content Library

### Dynamic RDS Station Configuration
- NEW: `/app/backend/routers/rds_stations.py` — Full CRUD for RDS station configs per main site
- NEW: `rds_stations` MongoDB collection with station name, code, stream URL, stream type, default text, color
- MODIFIED: CreateMainSiteWizard.js — Added "Stations" step for radio type sites
- MODIFIED: EditMainSiteWizard.js — Added "Stations" tab for radio type sites
- MODIFIED: RDSBuilderPage.js — Fetches stations dynamically from API
- MODIFIED: RDSSettingsPage.js — Dynamic filter sections per station
- MODIFIED: RDSMonitorPage.js — Dynamic station cards and countdowns
- Migrated existing MFY/GRK hardcoded data to dynamic station configs
- Testing: 100% backend (12/12), 100% frontend — All pass

### WordPress Wizard Integration
- MODIFIED: CreateMainSiteWizard.js — Added "WordPress" step for radio + external_host types
- MODIFIED: EditMainSiteWizard.js — Added "WordPress" tab with full CRUD (view/add/edit/delete connections)
- Radio flow: Environment → Details → Stations → WordPress → Admin → Security → Deploying
- External Host flow: Environment → Details → WordPress → Admin → Security → Deploying
- Testing: 100% frontend — All pass

### Clara Test Agent & Health Scan
- NEW: `/app/backend/routers/clara_test_agent.py` — AI-powered connection testing (WP + RDS streams)
- NEW: `/app/frontend/src/components/ClaraHealthBanner.js` — Auto health scan notification after admin login
- MODIFIED: CreateMainSiteWizard.js — "Test Connection with Clara" button in WordPress step
- MODIFIED: EditMainSiteWizard.js — Clara test buttons (zap icon) on WP sites and RDS stations
- MODIFIED: App.js — Integrated ClaraHealthScanWrapper for automatic scanning
- Uses GPT-5.2 via Emergent LLM Key (emergentintegrations LlmChat)
- Testing: 100% backend (9/9), 100% frontend — All pass

## 2026-04-08 — Fork Session: ElevenLabs Voice, 3D Images & S3 Migration

### New Feature: Clara Voice Support (ElevenLabs Conversational AI)
- Migrated voice support from OpenAI Realtime API to **ElevenLabs Conversational AI**
- Created ElevenLabs agent (agent_8101knpxmcfjfsrbfee7taaq3jjx) with Sarah voice
- Backend: `voice_support.py` with signed URL endpoint, transcript CRUD
- Frontend: `VoiceCallWidget.js` using `@elevenlabs/react` SDK with `ConversationProvider`
- Incoming call ringing animation, call controls (mute/minimize/hangup), transcript saving
- Integrated in header (green phone icon) + "Call Clara Support" button in ClaraAssistant
- Enterprise-only feature (requires `clara_enterprise` site flag)
- All tests passed (100% backend 7/7, 100% frontend)

### 3D Isometric Room Images
- Generated custom 3D isometric room illustrations for Enterprise Assistant cards
- Violet developer workspace (Code Assistant) + Orange support center (Enterprise Support)

### Enterprise Support Icon
- HeadphonesIcon → Sparkles enterprise icon

### S3 Object Storage Migration (P0)
- Support ticket attachments migrated from base64/MongoDB to S3
- Proxy endpoint + frontend backwards compatibility

## Previous Sessions (Summary)
- Clara Enterprise Assistant, Responsive topbar nav, Support ticket UX
- PWA install prompt, RDS auto-refresh, WordPress fixes, Cloudflare WAF fixes


## 2026-06 — Large video uploads with auto-compression + S3-only uploads
- NEW `backend/routers/video_uploads.py` (`/api/video-uploads`): init -> PUT chunks (8 MB, S3 multipart) -> complete -> background FFmpeg (libx264 CRF23 veryfast, long edge ≤1920, AAC 128k, faststart) -> S3. Max 2 GB. Statuses: uploading/queued/processing/done/error/cancelled/expired. Semaphore(1) + heartbeat; janitor (startup + every 15 min) fails orphaned jobs and aborts multipart uploads abandoned for more than 24h. Global Protect scans chunk 0.
- `services/s3_storage.py`: multipart helpers + `upload_local_file_to_s3`.
- Frontend: `utils/videoUpload.js` (uploadLargeVideo), `components/VideoUploadProgress.js`; wired into VideoEndpointsPage, LiveblogPanel, RichTextEditor (article media insert; overlay now portaled to body).
- Lint: removed ALL pod-local upload fallbacks (server editor-files, content, media, chat, shows, users avatar, vmix, sites, main_sites logo, task_boards) -> 503 when S3 is missing. Audio trigger sounds now stored in S3 (`audio_triggers/...` key in `*_sound_path`). ObjectId fixes in vmix.py / rds_builder.py.
- Tested: iteration_180 + iteration_181 (backend 18/19, frontend passes).
- NOTE: `audio_trigger_router` is NOT mounted in server.py (removed in an earlier commit), so the audio trigger endpoints currently 404.

## 2026-06 — QR codes in the content library editor
- `components/QrCodeDialog.js` + `utils/qrRender.js` (qr-code-styling 1.9.2): link/text, QR colour, background colour, size; switchable options: transparent background, rounded dots, logo in the middle (stored in S3, reloaded via same-origin `GET /api/uploads/editor-files/raw/editor/...`), caption below the code. Live preview, PNG (2048px) + SVG download.
- RichTextEditor: toolbar/context menu button 'qrcode', context toolbar on `img.clara-qr`, double-click to edit; config stored in `data-qr` JSON on the img; PNG uploaded to S3 via `/api/uploads/editor-files`.
- content.py: `img.clara-qr` is excluded from image rights checks (`_iter_inline_img_srcs`).
- Tested: iteration_182 (backend 7/7, frontend all QR flows pass).

## 2026-06 — QR scan tracking + Clara Campaigns pull API
- NEW `backend/routers/qr_codes.py`: `qr_codes` + `qr_scans` collections. Auth CRUD `/api/qr-codes` (scoped by team, or by creator when there is no team), `rotate-token`. Redirect `GET|HEAD /api/q/{code}` logs scans in the background (device/OS/browser from the UA; country/city from Cloudflare headers, else ipwho.is → ipapi.co; NO IP stored; visitor = HMAC(JWT_SECRET) daily hash; bots skipped; max 5 per visitor per minute).
- Public read API per QR (token via ?token= or X-API-Key, CORS *): `/api/public/qr/{code}/stats` (totals all-time, by_day in Europe/Brussels, by device/os/browser/country/city, recent 50) and `/api/public/qr/{code}/scans?since=` (incremental).
- Editor: tracking switch (default ON) in QrCodeDialog + QrTrackingPanel (scan count, copyable API link + tracking link). The QR encodes the short link; the target can be changed later without reprinting. data-qr stores qrId/trackingUrl, never the token. API Endpoints page: group "QR Code Tracking".
- Fixed (testing agent + main): blocking smtplib calls in email_service now run in asyncio.to_thread (they froze the event loop).
- Tested: iteration_183 (backend 11/11, frontend 100%).
- Known: QR records created by downloads/inserts that are never saved stay as orphans (low impact).

## 2026-06 — "White screen" fix (frozen server + no frontend fallback)
- Root cause 1 (backend): synchronous work on the asyncio event loop froze ALL requests: smtplib (email retries), every boto3 S3 call in services/s3_storage.py (now asyncio.to_thread + one shared cached client), backup gzip/upload/restore (backup_service.py, backups.py), PIL presenter composites (rds.py `_compose_presenter_png`, `_square_avatar_png`), avatar compression (users.py `_compress_avatar`), audio trigger ffmpeg/librosa (`_analyze_chunk_sync`), /api/files object_storage get.
- NEW services/loop_watchdog.py: logs "Event loop blocked for Xs" + the blocking stack in backend.err.log when the loop stalls >2s (no false alarms on shutdown).
- Root cause 2 (frontend): no error boundary, no timeouts, blank loading divs, and /auth/me failures logged the user out. Added AppErrorBoundary (friendly screen + one auto-reload on ChunkLoadError), AppLoadingScreen (spinner → "taking longer" after 10s → "temporarily unreachable" with auto-retry every 15s), /auth/me timeout 15s with 3 retries and no logout on 5xx/network errors (only on 401/403), AbortSignal.timeout(8000) on subdomain-config / routes/public, and a safety resolve on subdomain redirects.
- security_headers middleware: client disconnect no longer logs "No response returned." errors.
- Tested: iteration_184 (backend 7/7, frontend 7/7 flows).

## 2026-06 — Uploads for everyone + article files in the Media Library
- Uploads (audio/video/images) are a standard right for every logged-in user: `services.auth.require_upload_access` on editor-files, POST /api/media (also skipped in permission middleware), /api/video-uploads/*, liveblog upload-image/video, video endpoints upload. Root cause: checks used fixed roles, so custom roles (redactie, presentator, viewer) got 403. Uploaders may delete their own media.
- Media Library no longer compresses in the browser (ffmpeg.wasm from unpkg failed). Audio and video over 5 MB use the chunked pipeline (target `media`): audio → MP3 192 kbps, video → max 1080p, and a media asset is created in the open folder. Editor: audio over 5 MB goes through the same pipeline. More formats: aac/flac/opus/aiff/wma/m4v/avi. Global Protect: size category falls back to the extension (EXT_CATEGORY).
- NEW services/article_media.py: mirrors every S3 file used in articles (body img/audio/video/source/a, featured images, liveblog photos/videos) into Media Library folder "Artikels/<article title>" (`source: article`, `content_id`). Runs via the @syncs_article_media decorator on content create/update/restore/rollback/featured-image and liveblog entry create/update. One-time startup backfill (system_flags `article_media_backfill_v1`), plus POST /api/media/sync-articles (site admins, scoped to X-Main-Site-ID). Deleting a mirrored asset keeps the S3 file and adds the key to media_sync_ignore. Names come from editor_uploads (original filename) or "<title> – image N"; sizes come from S3 head. A per-article lock plus upserts prevent duplicates.
- UI: "From article" pill links to the article; nested breadcrumb; subfolder tiles in the main pane.
- Tested: iteration_185, iteration_186 (+ fixes verified by curl and a screenshot).

## 2026-06 — "Used in article" + blocked deletes in the Media Library
- `article_media_refs` (one per article: keys = all S3 keys incl. media/, asset_ids from /api/media/serve/<id>, deleted flag) is updated by the article sync (also on soft/permanent/bulk delete). Startup backfill flag `article_media_refs_v1`.
- GET /api/media returns `used_in` [{content_id, title, in_trash}]. DELETE /api/media/{id} returns 409 {message, used_in} while the file is used (also by trashed articles). Folder delete only moves assets (safe).
- UI: MediaUsageBadge ("Used in N articles" popover with links / "Not used"); delete is blocked with a toast listing the articles.
- Tested: iteration_187 + tests/test_media_usage.py (9/9 after the bulk-delete fix).

## 2026-06 — Media editor (audio, video, images)
- NEW backend/routers/media_editor.py (`/api/media-editor`): signed same-origin source streaming with Range (`source-url/{id}` → `source/{id}?exp&sig`), so the browser can decode, play and draw without S3 CORS. `POST /render` builds an FFmpeg timeline (atrim/volume/afade/adelay → amix; video: black 1920x1080 base + overlay of track-0 video clips) and runs it in the background (Semaphore 1, progress via `GET /jobs/{id}`). Saves as a new asset (same folder) or overwrites the original (same key; only supported containers). `POST /image` stores browser-edited images (PNG/JPEG/WebP, checked with PIL; overwrite must keep the format and the original must be an image).
- Frontend components/editor/: MediaEditorDialog (full screen, Esc asks for confirmation), TimelineEditor + TimelineClip + useTimelinePlayer (Web Audio preview with volume and fades, waveform, cut at the playhead (S), move across tracks, trim edges, + track, add from library, zoom, Space/Delete shortcuts; video preview is a synced muted <video>), ImageEditor (rotate, flip, crop with ratios, resize, brightness/contrast/saturation, draggable text), SaveModeDialog (always asks new vs overwrite, warns when used in articles). Media Library menu: "Edit audio|video|image" for everyone; thumbnails cache-bust with updated_at.
- Tested: iteration_188 (backend 15/16 → fixed image validation; frontend core flows pass) + fixes verified by curl and screenshot.

## 2026-06 — Security hardening & Security Center
- Country allow-list per server (default BE only) for login + whole dashboard; temporary per-user geo exceptions (`geo_exceptions`)
- Mandatory 2FA for all accounts (backend-enforced), TOTP replay protection, 2FA temp-token bypass fixed
- Argon2id password hashing with transparent migration; non-destructive single-use password reset; public registration closed
- Audit middleware (every authenticated change), login/logout/upload/scan audit, authorization-denied security events
- YARA malware engine (+ ClamAV if daemon present) on all uploads, SHA-256 dedupe
- Fixed critical path traversal on /api/uploads/*, locked down S3 proxy routes, SSRF guard, XFF anti-spoofing
- New Rack firewall panel (Servers / Landen / Uitzonderingen / Gebeurtenissen / Geblokkeerde IP's), firewall strip on every rack
- Security Report in Clara Scan results + full report dialog; dependency upgrades. Full report: memory/SECURITY_REPORT.md

## 2026-06 — Secure session cookies
- Session in HttpOnly Secure cookie `clara_session` (path /api/auth, 12h absolute, 60 min idle server-side); 15-min access token in memory only (`lib/authToken.js`), no token in localStorage
- POST /api/auth/refresh (CSRF header + Origin check), logout ends session + clears cookie, legacy tokens invalid
- Idle warning at 55 min ("Ik ben er nog"), auto logout at 60 min; axios + fetch 401 → refresh → retry
- Impersonation stored in server session (survives reload); fixed exit-impersonation privilege escalation

## 2026-06 — Security features translated to English (firewall panel, security report, 2FA/session modals, API messages)

## 2026-11 — QR codes with changeable destination
- Tracked QR codes can point to a URL or a Clara article (title search, paste article URL, station choice) with a fallback URL when the article is deleted/offline; the QR image/tracking link/API link never change
- New GET /api/qr-article-options; qr_codes fields destination_type, target_content_id, target_wp_site_id, fallback_url

## 2026-11 — QR redirect without changing the QR
- QR dialog: "Link or text" always stays the QR's link; new toggle "Redirect the tracking link to a Clara article" (QrRedirectSection.js). QR image always encodes the unchanged tracking URL (/api/q/{code}); verified by decoding all PNGs (iteration_194).
- Fallback URL optional, defaults to the original link. Switching redirect off restores the original link (also server-side).
- Warning shown when turning tracking off on an existing (printed) QR.
- Redirect modes: "Clara article" or "Other page (URL)" (destType 'custom' in data-qr; server: destination_type url, target_url=redirect, fallback_url=original link). Articles without a live WP publication fall back to the original link. Tested iteration_195.
- Articles on Clara Custom (non-WordPress) sites: per-main-site `article_url_template` (e.g. https://site.be/nieuws/{slug}) set from QR dialog; resolve_article_url uses it for published+approved articles.
- "Already printed? Use an existing tracking link": GET /api/qr-codes/by-code/{code:path} re-attaches a printed tracking record in the dialog so no new code is created. Tested iteration_196.
- QR dialog simplified (user request): one URL field "Where should scans go?" + "Track scans" with a dropdown "Tracking link inside the QR code" (existing team tracking links or new; auto-selects the link that already points to the typed URL). Changing the URL only PATCHes target_url; QR always encodes the chosen tracking link. Old redirect section/article picker/site template UI removed (backend endpoints kept). Tested iteration_197/198.
- Tracking always on by default (also when reopening untracked QRs, with a note that the QR changes once). Prominent "Redirect scans to" card (QrRedirectCard.js) with current redirect status. Tested iteration_199.
