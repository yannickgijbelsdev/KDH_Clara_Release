# Radio Show Planning & Management Platform — PRD

## Original Problem Statement
Multi-environment SaaS platform for radio station management built with React frontend, FastAPI backend, and MongoDB.

## Core Features
- Network-level management dashboard with **rack carousel** (3 visible, scrollable)
- **Clara Voice Support** — Real-time AI voice calls using ElevenLabs Conversational AI
- Clara Enterprise Code Assistant (Claude) with 3D isometric room cards
- Support Ticket System with S3 file attachments
- WordPress content publishing and security
- PWA installation support, RDS metadata auto-refresh
- **Clara System Scan Widget** — Non-blocking floating scan on login
- **Clara Flows** — Admin-only visual workflow builder for notifications & API flows (triggers: manual/event/schedule/webhook; actions: email/HTTP/in-app/AI/Slack/Telegram; `{{ trigger.x }}` templating; per main site)
- **Image Copyright Enforcement** — every featured/inline image must carry bron, fotograaf, licentie en URL naar origineel; publish-naar-News-API geblokkeerd zonder rechten; `<figcaption>` auto-injected in News API HTML body; "!" badge in Content Library.

## Architecture
```
/app
├── backend/routers/
│   ├── clara_test_agent.py       # Health scan + rack scan (optimized)
│   ├── voice_support.py          # ElevenLabs signed URL + transcript CRUD
│   ├── enterprise_assistant.py   # Claude code generation
│   ├── support_tickets.py        # S3 file storage
│   └── ...
├── backend/services/
│   └── redis_cache.py            # Redis + in-memory fallback (0.3s timeout)
├── frontend/src/
│   ├── components/
│   │   ├── ClaraScanWidget.js         # Unified scan widget (popup/minimized/expanded)
│   │   ├── VoiceCallWidget.js         # @11labs/client direct WebRTC
│   │   ├── workspace/ServerRackView.js # Rack carousel
│   │   └── MainSiteDashboardLayout.js
│   └── pages/
│       ├── EnterpriseAssistantPage.js
│       └── Network/NetworkDashboard.js
└── memory/
```

## Credentials
- System Admin: admkoodh@koodh.com / <REDACTED:CLARA_TEST_ADMIN_PASSWORD>
- Network Admin: yannick.gijbels@koodh.com / test

## RDS Custom Stream Scheduler (Jun 2026)
- Each `rds_stations` doc may carry a `custom_streams` array. Each entry: `{ id, enabled, label, url, stream_type, days[0..6], start_time HH:MM, end_time HH:MM }`.
- `resolve_active_stream(station_code)` (in `services/shoutcast.py`) picks the first active window using Brussels-TZ weekday + `is_time_between` (midnight-crossing supported). Legacy hardcoded `SHOUTCAST_SERVERS` is preferred when no custom window is active.
- On HTTP failure of the custom source, transparently retries the default `stream_url` so MagicRDS never blanks out.
- UI: `RDSSettingsPage.js` → "Now Playing Stream Schedule" card, per station (`PUT /api/rds-stations/{main_site_id}/{station_id}`).

## Performance Optimization (Apr 2026)
- **Health Scan**: Rewritten from sequential blocking calls (60s+ timeout) to 2-phase non-blocking:
  - Phase 1: Instant DB config checks (~0.1s from cache)
  - Phase 2: External WP/RDS connectivity tested in background `asyncio.create_task`
  - LLM diagnosis removed from scan (was adding 5-10s per call)
  - Cache: 60s TTL via in-memory/Redis
- **Rack Scan**: N+1 queries eliminated — 7 batch `asyncio.gather` queries replace 40+ individual queries
  - From ~5-10s → 0.09s
  - Cache: 60s TTL
- **Main Sites**: Already had batch aggregation + caching; MongoDB indexes added for `id`, `slug`, `environment_id`, `main_site_id`
- **Redis Cache**: Socket timeout reduced from 1s → 0.3s to minimize cold-start latency
- **MongoDB Indexes**: Created on startup for: `main_sites.id`, `main_sites.slug`, `main_site_users`, `sites.main_site_id`, `wordpress_sites.main_site_id`, `rds_stations.main_site_id`, `firewall_settings.main_site_id`, `users.id`, `users.email`
- **Health scan site_type filter**: Removed — now checks ALL sites with WP/RDS configs regardless of `site_type` field presence

## Unified Scan Widget (Apr 2026)
- Replaced separate `ClaraHealthBanner` + `ClaraRackScan` modals with unified `ClaraScanWidget.js`
- **3-phase UX**: Popup (5 sec centered) → Minimized (floating bottom-right pill) → Expanded (side panel)
- Non-blocking: user can continue working while scans run in background
- Visual progress: circular progress ring, per-item checkmarks/crosses, severity badges
- Runs both Health Scan and System Scan simultaneously
- **Fix Guide Mode**: Click "Fix" on any issue to get a step-by-step guided fix flow
- Component: `frontend/src/components/ClaraScanWidget.js`

## Branding Update (Apr 2026)
- Replaced default "Clara" text logo with custom Koodh Clara image logo (pink/red "koodh" + purple "clara")
- Logo stored at: `/api/uploads/branding/koodh_clara_logo_cropped.png`
- Updated: LoginPage.js (h-7 — matching header size), BrandLogo.js (h-9 default), NetworkHeader.js (uses BrandingContext)
- Auto-cropped from 4269x2400 original to 3365x715 (logo text only, no black padding)
- **Brand Colors (Apr 2026)**: Replaced all orange (#f97316) with `#dd0c51` (pink/magenta) for buttons & accents, and amber (#f59e0b) with `#7c1ac8` (purple) for gradients & secondary accents.
  - Tailwind `orange` palette overridden in `tailwind.config.js`
  - Tailwind `amber` palette overridden in `tailwind.config.js`
  - CSS variables `--primary`, `--accent`, `--ring` updated to HSL 338 90% 46%
  - All hard-coded hex values (`#f97316`, `#ea580c`, `#f59e0b`, etc.) and `rgba(249,115,22,...)` replaced globally

## Clara Scan Widget Improvements (Apr 2026)
- 2FA auto-fix moved from AUTO_FIXABLE to CONFIRM_FIXABLE — shows confirmation dialog with Skip/Enable 2FA buttons
- Re-run scans button added to expanded view header (⟳) and footer ("Re-run") — resets all state and re-runs health + system scan
- Component: `frontend/src/components/ClaraScanWidget.js`

## VDC Deployment Module (Apr 2026)
- Encrypted deployment of source code + MongoDB database to Clara Host VDC (https://vdc.koodh.com)
- Encryption: RSA-4096 (key exchange) + AES-256-GCM (data encryption, 12-byte nonce)
- Chunked upload: 4MB per chunk, background async processing
- Backend: `backend/routers/vdc_deploy.py` — `/api/vdc-deploy/start`, `/api/vdc-deploy/status`
- Frontend: `frontend/src/pages/Network/VDCDeployPanel.js` — accessible via More → Deploy to VDC
- 6-step flow: Handshake → Public Key → Prepare Data → Init Session → Upload Chunks → Finalize
- Real-time progress polling with phase indicators
- Only accessible by system admins

## Backlog
### P0
- Dynamic Step-by-Step RDS Builder Wizard (4 steps)
### P1
- Calendar Integration (Google Calendar / Outlook) for Clara Tasks
- WordPress Plugin Integration (clara-radio-schedule)
- Radio Automation Phase 2 (Audio Engine + Cloud Playback)
### P2
- Payment Gateway (Stripe/Mollie), Stream Monitor VU Meters
- React Hook warnings (45+ files), MainSiteDashboardLayout refactoring
- Split massive ContentDetailPage.js (>1600 lines)
- Wrap Radix DialogContent with VisuallyHidden DialogTitle (a11y warning, low priority)
- Align `/api/notifications/broadcast` field names between preview (`subject`/`message`) and send (`title`/`body`)

## 2026-05-29 — Feature Integration "Show prompt" + Restore Guide
- **New endpoint** `GET /api/clara-custom/integrations/{id}/prompt` — regenerates the markdown prompt for an EXISTING integration using its existing `integration_token`. Idempotent: external project re-registers without re-approval and stays `connected`.
- **UI**: "Prompt" button on every integration row (connected / pending / disconnected) in `IntegrationsTab.js`. Reuses the same dialog (with a "♻️ Re-using existing token" banner instead of the one-time warning).
- **Hand-off file**: `/app/memory/RESTORE_KOODH_MEDIA_INTEGRATION.md` — ready-to-paste prompt for the user's media-group-web project (token `b9059dc8…` already filled in, callback URL set to current Clara preview).
- **Why**: media-group-web's backend lost the `/api/clara-feature/*` routes (all return 404 while root is 200). The restore prompt + Show-prompt button lets the user fix the external project at any time without needing the main agent.
- **Smoke tested**: 200 with auth, 403 without, 404 for unknown id, token preserved across calls.

## 2026-05-23 — Clara Custom Auto-Discovery
- **Discovery tokens** per environment: nieuwe `clara_discovery_tokens` collectie. Admins genereren een token via `/discovery-tokens` (system-admin only). Token wordt eenmalig getoond met copy-actie en de juiste `.env` snippet voor het externe project.
- **Self-registration endpoint** `POST /api/clara-custom/discover` (publiek, auth via token in body). Idempotent op `discovered_url_hash` (sha256 van site_url). Bij eerste call: maakt pending main_site aan met `pending_setup: true`, `pending_setup_steps: ["name","verify_endpoints"]`, slug auto-genereerd, environment = token's environment. Bij vervolgcalls: update bestaande entry (geen duplicates).
- **Auto-import OpenAPI**: discover body bevat `openapi_url` → background task haalt spec op en importeert alle endpoints in `clara_custom_apis` met `Authorization: Bearer {shared_secret}` voorgevuld.
- **Auto-health-check**: 2s na discovery worden alle geregistreerde endpoints geverifieerd.
- **Pending badge (!)** op auto-discovered sites in `ServerRackView.js` (beide render-paths). Klikbaar → opent Clara Custom dashboard.
- **PendingSetupBanner** (`components/ClaraCustom/PendingSetupBanner.js`) op Clara Custom dashboard: 3-stappen checklist (naam, environment, verify endpoints) + Save/Finalize knoppen.
- **Environment-move**: `PUT /api/main-sites/{id}` accepteert nu `environment_id` (network admins only) zodat sites tussen racks verplaatst kunnen worden — gebruikt door de PendingSetupBanner en algemeen voor reorganisatie.
- **Discovery Tokens UI**: nieuwe pagina `/discovery-tokens` (system admin only) — list met masked tokens, copy/revoke, "How it works" uitleg.
- **NetworkHeader**: extra link in LINK_ITEMS naar Discovery Tokens (Key icoon, system admin only).
- **Prompt update**: `/app/memory/CLARA_CUSTOM_SITE_PROMPT.md` bevat nu een `Auto-discovery (zelf-registratie bij Clara)` sectie met FastAPI startup-event code en env vars (`CLARA_DISCOVERY_URL`, `CLARA_DISCOVERY_TOKEN`).
- **Smoke tested**: token genereren ✅ → discover (registered) ✅ → discover opnieuw zelfde URL (updated, idempotent) ✅ → pending_setup correct gezet ✅ → masked token in list ✅ → revoke ✅.

## 2026-04-22 — Content History Rollback + Login BG Fix
- **Rollback feature** (P0): Added `POST /api/content/{content_id}/rollback/{log_id}` in `backend/routers/content.py`. Restores field values from a specific audit log entry's `old_value` (full values now stored; not truncated) and records a traceable rollback audit entry.
- **UI**: In `ContentDetailPage.js`, each updated history row shows a "Rollback" button; clicking opens an AlertDialog confirmation. Frontend truncates long HTML previews to 180 chars for display only.
- **Login page**: Switched `ROOMS_IMG` to `clara_rooms.png` (transparent PNG) and removed `mixBlendMode: 'multiply'` to eliminate the visible white box behind the isometric rooms. Cleaned up leftover duplicate JSX at end of file.
- Tested: backend curl (edit → rollback → verify title reverted), frontend Playwright (history dialog opens, Rollback btn triggers AlertDialog, confirm executes rollback successfully).

## 2026-05 — Code Studio → Clara Custom Pivot + Notification Broadcast
- **Code Studio REMOVED entirely**: Dropped MongoDB collections `code_studio_sites`, `code_studio_pages`, `code_studio_files`. Deleted `backend/routers/code_studio.py` and `frontend/src/pages/CodeStudioPage.js`.
- **Clara Custom (NEW)**: New `main_site` type for monitoring 3rd-party API health.
  - Backend: `backend/routers/clara_custom.py` — `POST /api/clara-custom/check-all?main_site_id=...`, `POST /api/clara-custom/apis/{api_id}/check` async pings external endpoints with timeout and returns status/latency.
  - Model: `backend/models/main_sites.py` adds `custom_apis: List[Dict]` field with `{name, url, headers}`.
  - Wizard: `CreateMainSiteWizard.js` step "Clara Custom APIs" (`StepClaraCustom`) for adding/editing endpoint rows during site creation.
  - Dashboard: `frontend/src/pages/ClaraCustomPage.js` — lists APIs with live connectivity badges (green/red/yellow).
- **Notification Broadcast System**: `/preview` page (`Network/NotificationBroadcast.js`) for composing network-wide alerts with severity styling and a live maintenance banner / email layout preview. Endpoints: `POST /api/notifications/broadcast`, preview helpers in `routers/notifications.py`. `MaintenanceBanner.js` component renders site-wide banners.
- **Login Page redesign**: 4 HD fullscreen Nano Banana-generated animated scenes, centered logo, exact background colors. White background, no black edges, no "VDC Deploy" text.
- **Status icon styling**: White/outlined status icons in `ContentDetailPage.js` & content library replaced legacy color badges.

## 2026-05-14 — Wizard Runtime Error Fix
- **Bug**: `ReferenceError: setLinkedMainSiteId is not defined` thrown by `handleClose` and `StepEnvironment.onSelect` in `CreateMainSiteWizard.js` — orphaned references to deleted Code Studio state.
- **Fix**: Removed `setLinkedMainSiteId('')` and `setClMode('none')` from both call sites (lines 1394 & 1486); replaced with `setCustomApis([])` reset for Clara Custom flow.
- **Tested** (`testing_agent_v3_fork` iteration_150): Backend 10/10 (Clara Custom, notifications broadcast, content rollback). Frontend smoke 100% — login → LoginWizard → Enter Clara → "New Server" wizard opens without `ReferenceError`. Regression suite saved to `/app/backend/tests/test_clara_custom_and_recent_fixes.py`.


## 2026-06-03 — ProRadio Cleanup + Zero Trust Enterprise Security
### ProRadio fully removed
- Deleted: `backend/routers/proradio.py`, `backend/services/proradio_service.py`, `frontend/public/images/api_proradio.jpg`.
- Stripped: ProRadio sync calls + imports from `routers/shows.py` (create/update/delete handlers), `server.py`, `routers/main_sites.py` (API explorer mapping), and `pages/Network/ApiExplorerPage.js`.
- DB migration `scripts/cleanup_proradio_data.py` — drops `proradio_sync` / `proradio_credentials` / `proradio_logs` collections, strips legacy ProRadio fields from shows, removes `"proradio"` from `enabled_integrations`. Idempotent.
- Verified: `GET /api/proradio/*` → 404; no ProRadio collections remain.

### Zero Trust security layer (assume-breach posture)
New components:
- **Field-level encryption** (`services/security/encryption.py`) — Fernet/AES-128-CBC + HMAC-SHA256, prefix `enc:v1:`, idempotent, keyed by `SECURITY_ENCRYPTION_KEY`.
- **Brute-force identity lockout** (`services/security/brute_force.py`) — ladder: 5 failed attempts → 60s lock, then 5m → 15m → 60m. Stored in `db.brute_force_locks`. Per-email scoping (complementary to existing IP-level firewall).
- **Device-trust tracking** (`services/security/device_trust.py`) — SHA-256 fingerprint of UA + accept-language + IP /24, new-device → audit event → notification.
- **Anomaly scheduler** (`services/security/anomaly.py`) — 5min loop detecting credential stuffing, off-hours admin writes, permission bursts.
- **Security headers middleware** (`middleware/security_headers.py`) — HSTS, CSP, X-Frame-Options=SAMEORIGIN, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, COOP/CORP.
- **Strict CORS** — exact origin allow-list + regex `^https://([a-zA-Z0-9-]+\.)?koodh\.com$|^https://[a-zA-Z0-9-]+\.preview\.emergentagent\.com$`; methods + headers narrowed to what's actually used.
- **Admin telemetry router** (`routers/security.py`): `/api/security/overview|anomalies|lockouts|devices` + acknowledge / clear / revoke actions.
- **Frontend Zero Trust panel** (`components/ZeroTrustPanel.js`) embedded in Network Dashboard → Security section. Shows encryption status, open anomalies (with severity tiles), active lockouts (with one-click release), and known devices.

Encryption applied to existing data:
- `wordpress_sites.app_password` and `clara_integrations.shared_secret` migrated to `enc:v1:…` via `scripts/encrypt_existing_secrets.py` (4 documents). Runtime decrypt happens at the auth-string build sites (`routers/wordpress.py`, `routers/clara_integrations.py`).

Audit wiring:
- Login now feeds *both* the existing IP-level firewall **and** the new identity-level lockout; failed 2FA also records identity failures.
- Successful login emits a New-Device audit log via the existing audit→notification bridge when the fingerprint is unknown.

Tests:
- `backend/tests/test_zero_trust.py` — 4 tests, all green: encryption round-trip, brute-force ladder, fingerprint stability across /24, security headers presence.

### Status
- Backend health: ✅ running
- Encryption available: ✅ (verified via `/api/security/overview`)
- ProRadio: removed
- Auto-deploy push to VDC: queued (deployment_id `7a7e6f09-…`)


## 2026-07-07 — Room Bookings System
### What shipped
- **Backend** (`routers/bookings.py`, `models/bookings.py`): CRUD for room bookings + admin-only Rooms management on top of the existing `studios` collection. Every booking may declare `blocks_room=True/False`; conflict detection compares against overlapping shows AND bookings sharing the same room where both sides block. Half-open interval semantics let back-to-back slots coexist.
- **Extended booking fields**: `contact_person`, `contact_email`, `attendees`, plus a `recurrence_type` (`none`/`daily`/`weekly`/`monthly`) + `recurrence_end_date`. Creation expands the series into sibling documents linked by `parent_booking_id`; a pre-scan aborts the whole POST if any future occurrence would conflict (no half-populated series).
- **Series-aware update/delete**: `PUT /api/bookings/{id}?…` accepts `update_series=true` in the body to propagate metadata to every sibling while leaving each start/end intact; `DELETE /api/bookings/{id}?delete_series=true` wipes the parent + siblings.
- **Shows integration**: `POST /api/shows` now runs the same `find_room_conflict` before insert (previously only `PUT`). `ShowCreate`/`ShowUpdate` carry `blocks_room` (default True); legacy shows without the field default to blocking via `$ne: False` so migrations don't leak room slots.
- **Frontend** (`RoomBookingsPage.js`): Two-tab surface (Boekingen / Ruimtes). Booking dialog exposes ruimte, titel, start/eind, contactpersoon, contact e-mail, aantal personen, herhaling + einddatum, beschrijving, en "Blokkeer de ruimte" toggle. Series badges + "geen block" chips on the list. Delete/edit surface a confirm prompt for series propagation. Rooms tab hides admin-only actions for non-admins.
- **CreateShowDialog** + **ShowDetailPage**: added Studio selector + "Blokkeer de ruimte" checkbox in both create + edit modes; 409 payloads surface as friendly toasts.
- **Nav**: new "Room Bookings" entry under Shows group, auto-enabled when `shows` or `calendar` features are on.

### Bug fixed by testing agent
- `bookings.py` recurrence loop reused the same `_id` (motor mutates the source dict on insert) → every 2nd sibling raised DuplicateKeyError. Fixed with `base_doc.pop('_id', None)` before the loop. Regression covered by `/app/backend/tests/test_room_bookings.py` (19 pytest scenarios, 100% green).

### Status
- Backend: ✅ 19/19 room-booking pytests green.
- Frontend: ✅ admin room-bookings smoke green (page renders, tabs work, dialog contains every new field).
- Not yet manually verified: non-admin UI restriction on the Rooms tab + ShowDetailPage save flow (API-level 403s + conflict responses are covered by pytest).
- Next: VDC push once user greenlights.


## 2026-10-03 — Clara Campaigns Layout + Koodh Avatar
### What shipped
- **Header lockup**: chevron.png + 1px slate divider + "Clara" wordmark on both MainSiteDashboardLayout and NetworkHeader; header canvas is `bg-[#F5F6F8]` (no border/blur) so it blends with the workspace background.
- **Compact user menu**: hidden name/role; the trigger is now avatar + chevron, preceded by a round Help icon and a vertical divider. Dropdown panels dropped backdrop-blur in favour of solid white + slate border + shadow-lg.
- **Login redesign**: full-bleed KOODH cosmic bear background; a single centred white rounded card with the chevron+divider+Clara lockup, "Welcome back" heading and periwinkle Sign in button. Removed the floating feature-bubbles column.
- **TopLoader**: progress bar is now `bg-blue-500` (was orange).
- **Universal Koodh avatar fallback** (`utils/avatar.js`): `getAvatarUrl` always returns a URL — real avatar if present, otherwise `/koodh-avatar.png`. Every initials fallback across the app is now the Koodh bear mascot (no "Y" / "A" circles any more).
- **Universal periwinkle buttons**: Shadcn `Button` component variants (default, destructive, outline, secondary, ghost) all render `bg-[#7380b6] hover:bg-[#5f6ca3] text-white`. All raw `<button>` and `<Button>` instances across `pages/` + `components/` that used `bg-rose-600`, `bg-zinc-900`, `bg-slate-900` or the orange-era legacy palette as filled CTAs were swept to the same hex. Login submit, LoginWizard "Enter Clara", New Server, New Show, New Room, Save/Done flows, Content Deploy — one tone across the app, white text.

### Not shipped (intentional)
- Status badges, delete-icon tints, dark pill-nav active state and secondary outline buttons kept their current palette to preserve meaning (the user asked only for CTA buttons to turn blue + white).

### Status
- Frontend: ✅ compiles clean (only pre-existing React Hook warnings remain).
- Verified by screenshot: login page, dashboard header + "New Server" CTA, loader bar.
- Testing agent run queued (iteration_173).



## 2026-10-05 — Transparent placeholders · Rundown Export redesign · Team Chat unread notifications

### What shipped
- **Transparent fallback images**: Content Library rows now render the universally-transparent `/show-placeholder.png` (RGBA 0,0,0,0) in place of the old grey `TypeIcon` box. Shows, calendar sidebars and show-management titles were already routed through `<PresenterComposite>` which also falls back to the same transparent asset.
- **Rundown Export URL migrated** from `clara.koodh.com` → `clr.koodh.com` for both the HTML export and the new PDF action (`ShowDetailPage.js :: handlePrintView / handleExportPDF`).
- **Rundown Export redesign** (`backend/routers/shows.py :: generate_print_html`):
  - Clara wordmark + Koodh×Clara logo top-left, "Generated …" timestamp top-right.
  - Hero block: eyebrow pill → Show title → Date / Airtime / Status meta grid → Presenter chips (avatar + name, falls back to initial on blue-gradient).
  - Rundown items table with cumulative Start-time column (computed from `show.start_time` + each item's duration), Clara-blue column headers, zebra rows, pill-shaped type badges, media attachment line in blue.
  - Full `Outfit` typography, Clara-blue (`#7380b6`) palette, periwinkle pill action buttons ("Close" / "Print / Save PDF"), rounded 20px card on neutral background.
  - `?pdf=1` query auto-triggers `window.print()` on load so the PDF button lands users directly on the Save-as-PDF dialog.
  - Footer "Clara · clr.koodh.com".
- **ShowDetailPage header**: new `PDF` pill next to `Export` (`data-testid="export-pdf-rundown-btn"`).
- **Team Chat unread notifications** (the P0 missed from the previous session):
  - `MainSiteDashboardLayout.js` polls `GET /api/chat/unread-count` every 20 s + on window focus and dispatches `clara:chat-unread` CustomEvent with `{total, threads}`.
  - Profile avatar in top-right now carries a periwinkle unread badge (`data-testid="avatar-chat-unread-badge"`) with the unread count (`9+` when >9), ring-white, shadow.
  - `DashboardHome.js` listens for the same event and primes once on mount; when `total > 0` it shows a dismissable notice above the welcome panel (`data-testid="dashboard-chat-unread-notice"`) with a "Open chat" CTA that routes to `/{mainSite}/chat`.

### Verification
- Rundown HTML endpoint tested via localhost → 11.9 KB response, 28 Clara-blue/presenter-chip style hits; visually confirmed via Playwright screenshot (logo, hero, presenters, items table, footer all rendering correctly).
- Dashboard: created a temporary `group`-type thread with admkoodh as `member_ids` and 2 messages from another user → verified avatar badge "2" + notice "You have 2 unread messages" visible on dashboard; cleaned up after.
- Mobile 390x844 verified for dashboard layout; existing nav overflow unchanged (pre-existing).

### Files touched
- `/app/backend/routers/shows.py` — rewrote `generate_print_html` + `get_show_rundown_print_view` (presenters, cumulative start-times, `pdf` param)
- `/app/frontend/src/pages/ShowDetailPage.js` — URL swap + new PDF button
- `/app/frontend/src/pages/ContentLibraryPage.js` — transparent fallback image
- `/app/frontend/src/components/MainSiteDashboardLayout.js` — chat unread polling + avatar badge
- `/app/frontend/src/pages/DashboardHome.js` — dashboard unread notice component

### Status
- Backend: ✅ reloads clean, endpoint returns 200 with new HTML template.
- Frontend: ✅ renders without new console errors (pre-existing DialogContent warning unchanged).
- Testing: manual Playwright smoke + rendered HTML preview.


## 2026-10-06 — PresenterComposite priority fix (Team Settings avatars win)

### Problem
Previous version of `PresenterComposite.jsx` short-circuited to the legacy manually-uploaded title image whenever `fallbackSrc` was passed, so shows kept rendering old uploaded images instead of the presenters' avatars from Team Settings. User flagged: *"Het principe met de presenter image werkt nog niet, dat je kijkt wie de presenters zijn en dan de avatar/images van die personen in team settings neemt."*

### Fix
Flipped the resolution order inside `/app/frontend/src/components/PresenterComposite.jsx`:
1. **Presenters first** — if `presenters[]` is non-empty, render the overlapping-avatar composite using `getAvatarUrl(p)` (which falls back to Koodh bear for presenters without an uploaded photo).
2. **Legacy title image** — only when there are zero presenters AND a `fallbackSrc` is set.
3. **Transparent placeholder** — otherwise.

Also fixed two mis-aligned keyword arguments in `backend/routers/shows.py` (`create_show`): `get_presenters_info(..., team_id)` was being treated as `main_site_id`. Now both branches (recurring + single) call with explicit `main_site_id=` and `team_id=` keywords.

### Verified
- `Social Club` (Yannick Gijbels, has avatar) → header shows real avatar `/api/uploads/avatars/6102f41f...png` on both desktop (1920) and mobile (390).
- `Genkluistert` (Mike Cnudde, no avatar) → header falls back to Koodh bear (correct behaviour until admin uploads Mike's avatar in Team Settings).
- Show Management list, Calendar sidebar and Show Detail header all use the same component path.

## 2026-10-06 — Public Rundown Share Link

### What shipped
Guests can now open a rundown without a Clara account via a secret share token.

**Backend** (`/app/backend/routers/shows.py` + `/app/backend/routers/public_schedule.py`):
- Refactored HTML builder into `_build_rundown_html(show, pdf, is_public)` so the authenticated print view and the public view share one source of truth.
- `POST /api/shows/{show_id}/rundown-share` — editor/admin only, idempotent, returns `{share_token, public_url}`. Token is 64-char hex, stored on `shows.rundown_share_token` with a `rundown_share_created_at` timestamp.
- `GET /api/shows/{show_id}/rundown-share` — reads current token (null if none).
- `DELETE /api/shows/{show_id}/rundown-share` — revokes.
- `GET /api/public/rundown/{share_token}` — public, no auth. Renders the same Clara-blue HTML but with eyebrow "Shared rundown" and footer "Shared via Clara · clr.koodh.com". Supports `?pdf=1` auto-print. 404s if token is revoked or wrong.
- Paths deliberately use `rundown-share` (not `rundown/share`) to avoid being shadowed by `/{show_id}/rundown/{item_id}`.

**Frontend** (`/app/frontend/src/pages/ShowDetailPage.js`):
- New **Share** pill in the show header (next to Export / PDF) with `data-testid="share-rundown-btn"`.
- Dropdown menu offers "Copy public link" (`share-copy-link-item`) and "Revoke public link" (`share-revoke-item`, red).
- "Copy" calls `POST /rundown-share`, writes the public URL to clipboard, and shows a toast with the URL. If the Clipboard API is blocked, a `window.prompt` lets the user copy it manually.

### Verified
- Full e2e via localhost: POST → token created, idempotent re-POST returns same token, GET reads it, public endpoint returns 11.9 KB HTML with "Shared rundown" eyebrow, DELETE → 204, subsequent public GET → 404.
- UI: Share dropdown renders correctly with both menu items, next to Export / PDF.



## 2026-10-07 — RDS presenter-composite: multi-presenter + transparent slots

### Problem
`GET /api/rds/{station}/presenter-composite.png` previously skipped any presenter without an avatar in Team Settings. A show with 2 presenters where only 1 had a photo rendered as a single-circle PNG — not reflecting the actual line-up — and the "nobody has an avatar" case fell straight through to the plain placeholder without slot layout.

### Fix (`/app/backend/routers/rds.py :: get_station_presenter_composite`)
- Build a `url_by_id` dict keyed by `presenter_ids` so **every presenter keeps a slot** in the composite, even when they have no avatar.
- Order the slots by the show's `presenter_ids` order (preserves "lead presenter first").
- Slots without an avatar are left fully transparent (we simply don't `paste()` onto the RGBA(0,0,0,0) canvas) — matches the frontend `PresenterComposite.jsx` behaviour.
- When every presenter is avatarless, return the packaged transparent placeholder as before.

### Verified
- 2 presenters (1 with avatar, 1 without) → 634×512 RGBA PNG, Yannick's photo on the left, right slot fully transparent.
- 3 presenters (1 with avatar, 2 without) → 884×512 RGBA PNG with 2 transparent slots after Yannick's photo.
- 0 presenters-with-avatar → 1366×808 transparent placeholder (unchanged behaviour).
- Test data seeded + cleaned via Mongo.


## 2026-10-07 — Avatar upload: no size cap + server-side compression

### Problem
Users got **"File too large. Max 10MB"** when uploading phone photos as their avatar. Even after removing the hard limit, the downstream Clara Global Protect scanner enforced its own 15 MB image ceiling → still blocked.

### Fix (`/app/backend/routers/users.py :: upload_avatar`)
- Removed the `MAX_AVATAR_SIZE` 10 MB guard entirely.
- Added server-side PIL compression (max 512×512, Lanczos resize). Transparent inputs → PNG optimize, opaque → JPEG q=85 progressive.
- Opt-in HEIC/HEIF support via `pillow_heif` if the package is installed.
- Reordered: **compress first, scan after** — so the Global Protect size check runs against the small compressed output, not the raw upload. A 20 MB phone photo now sails through.
- Storage key uses the compressed extension (`.jpg` / `.png`) so served MIME type matches the actual bytes.

### Verified
- 20.3 MB JPEG upload → stored as 154 KB JPEG (`/avatars/shared/..._xxxx.jpg`), S3 upload successful.
- Transparent 3000×3000 PNG → stored as 2 KB PNG, alpha channel preserved (`.png`, `image/png`).
- Previous 10 MB error path is gone.
- Testdata (Mike's test avatar) opgeruimd via DELETE endpoint.


## 2026-10-07 — Public schedule: presenter avatars actually visible on grk.fm

### Problems found
1. **Local avatars never surfaced** — 3 presenters (Yannick, Hadewig, Chiel) had their avatars uploaded before S3 was configured, so `avatar.s3_url = None` and `_resolve_presenter_image_url` (S3-only policy) returned empty for every show they presented. `grk.fm/programmering` therefore rendered a placeholder in those rows.
2. **Priority inverted vs. Clara dashboard** — the public schedule still preferred the legacy show-title image over the presenter avatar. `PresenterComposite.jsx` had already been flipped (presenters win) but the public API hadn't.
3. **No way to render multi-presenter composites** — the payload only exposed a single `presenter_image_url`.

### Fix
1. One-shot migration: uploaded all 3 remaining local-only avatars to S3 and updated their `avatar.s3_url` + `avatar.file_key`. Local files removed afterwards.
2. `/app/backend/routers/public_schedule.py :: _resolve_presenter_image_url` — flipped priority so the **presenter avatar wins** over the show-title image.
3. New helper `_resolve_presenter_avatars(presenter_ids)` returns `[{id, name, avatar_url}]` with an empty string per presenter without a photo. `_build_show_payload` now surfaces this as `presenter_avatars[]` on every schedule response so grk.fm (and any other consumer) can render overlapping circles — matching `PresenterComposite.jsx`.

### Verified
- `GET /api/public/schedule/radiogroep/grk/week` now returns `presenter_image_url = <Hadewig/Johan avatar S3 URL>` for their shows (previously fell back to title image).
- `presenter_avatars[]` present on every show payload: shows with avatarless presenters list them with `avatar_url: ""`.
- `GET /api/rds/grk/presenter-composite.png`: 634×512 PNG with 2 real avatars when both presenters have photos, half-transparent when only one does. End-to-end tested with Yannick+Mike and Hadewig+Johan combos.


## 2026-10-07 — grk.fm homepage: reject stale `/avatars/shared/` leftovers

### Problem
grk.fm homepage still rendered Bart Valee's old avatar in the "ZONET GEDRAAID" chip, even though Team Settings showed no avatar for him. Root cause: Bart's user doc on prod carries an `avatar.s3_url` pointing at `/avatars/shared/a419357e..._5283389a.png` — a leftover from before team-scoping existed. Current uploads land on `/avatars/{team_id}/...`, so a shared-scope URL on a user who now has a `team_id` is by definition stale.

### Fix
Added a `_not_stale(user, url)` guard in three places:
- `/app/backend/routers/rds.py :: _resolve_presenter_image_for_station` (feeds `/api/rds/{station}/presenter-image.jpg|url.txt|json`)
- `/app/backend/routers/rds.py :: get_station_presenter_composite` (feeds `/api/rds/{station}/presenter-composite.png`)
- `/app/backend/routers/public_schedule.py` — both `_resolve_presenter_image_url` and `_resolve_presenter_avatars`

Rule: if `avatar.s3_url` contains `/avatars/shared/` **and** the user has a `team_id` or `main_site_id`, ignore it → return empty, which cascades to a transparent placeholder (matches `PresenterComposite.jsx` behaviour).

### Verified
- Seeded Bart (team_id'd) with a `/avatars/shared/...` URL and made him go live:
  - `presenter-image.jpg` → 67-byte transparent 1×1 PNG (no redirect) ✓
  - `presenter-image-url.txt` → empty ✓
  - `presenter-composite.png` → 1366×808 transparent placeholder ✓
- Replaced Bart's URL with a `/avatars/{team_id}/...` one (= what Team Settings now uploads):
  - All three endpoints correctly return the new team-scoped URL ✓
  - Public schedule week endpoint lists it in `presenter_image_url` and `presenter_avatars[]` ✓
- Testdata opgeruimd.


## 2026-10-07 — Multi-presenter composite PNG endpoint + auto-use in public schedule

### Problem
`presenter_image_url` in `/api/public/schedule/.../week` only ever returned a single flat URL — one presenter's avatar or the show-title image. For a show like "Class-x met Bart Valee & Mike Cnudde", grk.fm had no way to render both faces without doing its own loop over `presenter_avatars[]`. Programma's page therefore still showed a single face.

### Fix
1. **Extracted** the composite PNG rendering out of `/api/rds/{station}/presenter-composite.png` into a shared `_build_presenter_composite_response(presenter_ids)` helper.
2. **New endpoint** `GET /api/rds/show/{show_id}/presenter-composite.png` — renders the same overlapping-circles PNG for *any* show by id (not just the live one). Falls back to show-title defaults if the specific episode has no `presenter_ids`.
3. **Public schedule auto-upgrade**: `_build_show_payload` now checks if a show has 2+ presenters AND at least one of them has a real avatar — when so, it swaps `presenter_image_url` from the single-presenter S3 URL to the new composite URL `{SHARE_BASE_URL}/api/rds/show/{show_id}/presenter-composite.png`. Single-presenter shows keep the direct CDN URL (faster, cacheable at the edge).

### Verified
- Seeded a Class-x episode this week with 2 presenters (Hadewig + Johan, both with avatars).
- Week endpoint now returns `presenter_image_url = https://clara.koodh.com/api/rds/show/{id}/presenter-composite.png` for that row.
- Direct GET of the composite PNG → 634×512 RGBA PNG with both presenters side-by-side, transparent background. Screenshot preview confirmed.
- Reverted test data.


## 2026-10-07 — grk.fm fixes: composite URL + presenter-first hero

### Problems found on prod
1. **grk.fm/programmering showed no multi-presenter faces** — my previous `presenter_image_url` auto-upgrade used `SHARE_BASE_URL=https://clara.koodh.com`, but prod serves the API on `clr.koodh.com`. Fetching `clara.koodh.com/api/rds/show/.../presenter-composite.png` returned 404 → broken image tags.
2. **grk.fm homepage hero was dark/empty** — `/api/rds/grk/image.jpg` redirected to a stale `/show_titles/shared/...` S3 URL that returns 403 Forbidden (orphaned legacy upload). weserv.nl proxy then 404'd.

### Fixes

**A. Request-aware composite URL** (`/app/backend/routers/public_schedule.py`):
- New `_public_base_url(request)` helper reads `X-Forwarded-Host` + `X-Forwarded-Proto` first, falling back to the `Host` header, so URLs are emitted with the hostname that **grk.fm actually hit** (`clr.koodh.com`) — not the upstream pod hostname nor the stale `SHARE_BASE_URL` env.
- Threaded a `request_base` param through `_build_show_payload`, `get_shows_in_range`, `get_shows_for_week`, `get_shows_for_today`.
- All 7 public endpoints (`/day/{day}`, `/today`, `/week`, `/date/{iso}`, `/range`, plus the 3 legacy header-scoped variants) now pass the real public origin.

**B. Hero image.jpg — presenters-first priority** (`/app/backend/routers/rds.py :: get_station_show_image_redirect`):
- Flipped order: **composite PNG wins** when the live show has any presenter with a non-stale avatar. Only when no presenters are compositable does it fall back to the legacy title image. Matches Clara's "Team-Settings avatars always win" product rule and avoids 403s from orphaned `/show_titles/shared/...` keys.
- `_station_has_presenters` now also rejects stale `/avatars/shared/` URLs on team-scoped users (same guard as the other three composite paths).

### Verified (preview)
- Seeded Class-x this week with 2 avatar-ed presenters → `/api/public/schedule/radiogroep/grk/week` now returns `presenter_image_url = https://api-turbo.preview.emergentagent.com/api/rds/show/{id}/presenter-composite.png` (public hostname, not upstream pod).
- `GET /api/rds/grk/image.jpg` with a live 2-presenter show → 302 → `/api/rds/grk/presenter-composite.png` (260 KB, 634×512 RGBA with both faces) — no more S3 403.
- Testdata opgeruimd.

## 2026-10-07 — Presenter composite PNG: squares, not circles

### Change
User flagged the circular avatar mask in the composite PNG — the API image shouldn't be rounded, consumers can apply `border-radius` in CSS themselves.

### Fix (`/app/backend/routers/rds.py :: _build_presenter_composite_response`)
- Dropped the `ImageDraw.ellipse()` mask → avatars render as full squares.
- Removed the 35% overlap (made no visual sense without circles). Avatars sit side-by-side with no gap.
- Canvas width = `avatar_size * len(presenters)` → 768×512 for 2 presenters, 1152×512 for 3, etc.
- `canvas.paste(avatar, (x, y), avatar if avatar.mode == "RGBA" else None)` keeps the avatar's own alpha channel intact.

### Verified
- 2 avatar-ed presenters → 768×512 RGBA PNG with both faces side-by-side, square, transparent background. Visual preview confirmed.
- Mixed (1 avatar + 1 empty) → avatar on the left, empty slot right stays fully transparent (unchanged behaviour).


## 2026-10-08 — Mixed-content fix: force HTTPS on public composite URLs

### Problem (observed live on grk.fm/programmering)
Browser console on grk.fm (HTTPS) kept warning:
```
Mixed Content: ... requested an insecure element
'http://clr.koodh.com/api/rds/show/.../presenter-composite.png'
```
Chrome then silently blocked those `<img>` requests → the Programma's page showed no multi-presenter faces (and worse, looked "kapot" to the user).

### Root cause
`_public_base_url(request)` was propagating `x-forwarded-proto` as-is. On the prod ingress chain that value arrives as `http` (TLS termination happens upstream and the forwarded proto header is dropped/overwritten), so we emitted `http://clr.koodh.com/...` for every composite URL. The embedding site is HTTPS → browser blocks mixed-content.

### Fix (`/app/backend/routers/public_schedule.py`)
`_public_base_url(request)` now **forces `proto = "https"` for any non-local host**. Only genuine `localhost`/`127.0.0.1`/`.local` hostnames keep `http://`. The X-Forwarded-* fallback stays for picking the public hostname — only the proto gets upgraded.

### Verified (preview)
- `GET /api/public/schedule/radiogroep/grk/week` with seeded 2-presenter show →
  `presenter_image_url = https://api-turbo.preview.emergentagent.com/api/rds/show/.../presenter-composite.png` ✓
- No more `http://` leaks for any public-host request.
- Testdata reverted.

### Unrelated findings worth capturing
- **Bart Valee still has no avatar on prod** (only a stale `/avatars/shared/` that we correctly reject). Composite is 768×512 with Mike on the right and a transparent left slot. **User needs to upload Bart's photo in Team Settings** — no code change will populate it.
- **Prod has a second "Mike Cnudde" user doc** (`d6db19ec-...`) whose avatar is also in `/avatars/shared/` but passes our stale filter because that doc has no `team_id`. Not blocking anything — Mike is visible — but worth a DB cleanup eventually.
- **"Class-x draait nog altijd om 2u"**: that is the actual GRK schedule (00:01–08:00). Not a bug — the rotation engine is doing exactly what the schedule says.



## Status update 2026-06
- DONE: Large video uploads (2 GB, auto-compressed to 1080p MP4) for Video Endpoints, Liveblog, Articles. See CHANGELOG.
- DONE: 21 blocking lint errors (pod-local storage, ObjectId) resolved.
- DONE: QR code generator in the content editor (colours, background, transparent, logo, caption, rounded dots, PNG/SVG download, editable afterwards).
- DONE: QR scan tracking with a per-QR API link for Clara Campaigns (pull only, no IP stored).
- DONE: QR redirect to a Clara article without changing the QR (the tracking link stays the same, the fallback defaults to the original link).

- DONE: White screen fix (no more blocking calls on the event loop + error/loading screens with retry). Watch backend.err.log for "Event loop blocked" to find any new blockers.
- DONE: Uploads for every user (audio/video/images) + article S3 files mirrored into the Media Library (Artikels/<article>).
- DONE: Media Library shows in which articles each file is used; deleting is blocked while in use.
- DONE: Media editor: audio/video multitrack (cut, move, volume, fades) and image editor (crop, rotate, flip, resize, colours, text); always asks new vs overwrite.
- Backlog: P1 Radio Automation Phase 2, P1 Calendar integration (Google/Outlook), P2 Payments for License Manager, P2 Stream Monitor VU meters, P2 split large components, re-mount audio_trigger_router (decision needed), VDC auto-deploy upstream 404 (blocked).

## Security (2026-06)
- Requirements: per-rack visible firewall; default all countries blocked except Belgium (login + dashboard), configurable per server; temporary per-user exceptions; mandatory 2FA; local malware scan with audit; full audit log; security report in Clara Scan results; OWASP ASVS L2 hardening.
- Implemented: see CHANGELOG 2026-06 and SECURITY_REPORT.md. Tested iterations 189-190.
- Done: HttpOnly session cookies (12h / 60 min idle).
- Backlog (security): FastAPI/Starlette upgrade, ClamAV sidecar, rotate admin password/JWT secret, distributed rate limiting, session rotation on own password change, auth on task attachments.

## UI language rule
- All app UI text and API error messages must be in ENGLISH (user communicates in Dutch, but the product UI is English).
