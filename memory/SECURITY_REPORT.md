# Clara — Security Audit & Hardening Report (juni 2026)

Scope: FastAPI backend, React frontend, MongoDB, S3 object storage, preview ingress (Cloudflare → Google LB).
Validation: testing agent iterations 189 + 190 (backend 34/34 pytest, frontend flows 100%), plus manual curl/DAST probes.

## 1. Kwetsbaarheden gevonden & opgelost

| # | Sev | Kwetsbaarheid | Bestand(en) | Fix | Status |
|---|-----|---------------|-------------|-----|--------|
| 1 | CRITICAL | Path traversal: `GET /api/uploads/media/..%2F..%2F..%2Fetc%2Fpasswd` gaf bestanden van de server (incl. `.env`) zonder login | server.py upload-routes | `services/security/safe_paths.py` (resolve + parent check) op alle 10 lokale file-routes | Fixed & verified |
| 2 | CRITICAL | 2FA-bypass: `temp_token` (na wachtwoord, vóór 2FA) was een volwaardige sessie-JWT | routers/auth.py, services/auth.py | `purpose="2fa"` claim, geweigerd door get_current_user + middlewares | Fixed & verified |
| 3 | CRITICAL | Account met `totp_enabled=true` maar zonder secret kon inloggen zonder 2FA | routers/auth.py | 2FA telt enkel als secret bestaat; anders verplichte setup | Fixed & verified |
| 4 | CRITICAL | Publieke registratie: iedereen kon een account + team aanmaken | routers/auth.py `/auth/register` | Enkel bootstrap (0 gebruikers) + rate limit | Fixed & verified |
| 5 | HIGH | Onbeveiligde S3-proxies: `/api/files/{path}`, `/api/branding/file/{key}`, `/api/task-boards/attachments/download/{key}`, `/api/uploads/editor-files/s3/{key}` gaven elk bucket-object | server.py, branding.py, task_boards.py | Token vereist (`/files`) + prefix-whitelist per route | Fixed & verified |
| 6 | HIGH | IP-spoofing via `X-Forwarded-For` (eerste hop vertrouwd) → omzeilen brute-force/geo | services/audit.py `get_client_ip` | Rechtse niet-proxy hop (Cloudflare/Google-LB ranges vertrouwd) | Fixed & verified |
| 7 | HIGH | Wachtwoord-reset overschreef direct het wachtwoord → iedereen kon iemand buitensluiten | routers/auth.py forgot-password | Aparte single-use tijdelijke credential (30 min), oud wachtwoord blijft werken, rate limits | Fixed & verified |
| 8 | HIGH | Hardcoded admin-wachtwoord in broncode (bootstrap) | server.py | Verplaatst naar env `BOOTSTRAP_ADMIN_EMAIL/PASSWORD` | Fixed — **wachtwoord staat nog in git-historie: roteren!** |
| 9 | HIGH | SSRF in Clara Flows HTTP-stap en URL-mirror (interne adressen/metadata bereikbaar) | services/clara_flows_runner.py, services/url_mirror.py | `services/security/ssrf.py` httpx request-hook (ook redirects) | Fixed & verified (unit) |
| 10 | HIGH | Per-rack firewall/geo-regels werden opgeslagen maar nooit afgedwongen; "Manage Firewall" kreeg `undefined` rack-id | firewall.py, ServerRackView.js | Echte per-server allow-list in middleware + login, nieuw paneel | Fixed & verified |
| 11 | MEDIUM | TOTP-replay (zelfde code meermaals bruikbaar) | routers/auth.py | Atomaire `totp_last_step` (enkel nieuwere stap) | Fixed & verified |
| 12 | MEDIUM | Logout beëindigde server-sessie niet (frontend riep `/auth/logout` nooit aan); backend sloot álle sessies | AuthContext.js, auth.py | Logout sluit enkel huidige sessie + audit | Fixed & verified |
| 13 | MEDIUM | Bcrypt → Argon2id gewenst | services/auth.py | Argon2id (unieke salt), transparante rehash bij login, bcrypt-verify legacy | Fixed & verified |
| 14 | MEDIUM | Account-enumeratie via timing (geen hash bij onbekend e-mailadres) | routers/auth.py | Dummy Argon2-verify | Fixed |
| 15 | MEDIUM | NoSQL operator-injectie in admin user-update (`email` als object) | routers/users.py | Type-check strings | Fixed |
| 16 | MEDIUM | Geheimen in `current_user` (password_hash, totp_secret) | services/auth.py | Gevoelige velden gestript | Fixed |
| 17 | MEDIUM | Admin-reset wachtwoord: min 6 tekens, sessies bleven actief | routers/users.py | Min 8 + alle sessies ingetrokken | Fixed & verified |
| 18 | MEDIUM | Geo-lookup failure werd 1u gecachet (fail-open) | services/firewall_service.py | 2e provider (ipwho.is), failure-cache 60s, login fail-closed bij onbekende publieke locatie | Fixed |
| 19 | MEDIUM | `X-Main-Site-ID` header kon geo-beleid omzeilen | geo_policy.py | Header enkel voor sites waarvan je lid bent | Fixed & verified |
| 20 | LOW | Dubbele malwarescan/audit per upload | global_protect.py | SHA-256 dedupe | Fixed & verified |
| 21 | INFO | Login case-sensitive e-mail | auth.py | Case-insensitive | Fixed |
| 22 | HIGH | Sessietoken (4u geldig) in `localStorage` → steelbaar via XSS | AuthContext.js + 17 bestanden | HttpOnly Secure cookie `clara_session` (12u absoluut, 60 min idle, server-side afgedwongen) + access token van 15 min enkel in geheugen; `/auth/refresh` met CSRF-header + Origin-check | Fixed & verified (iter 191) |
| 23 | CRITICAL | `POST /api/admin/exit-impersonation` gaf elke ingelogde gebruiker een netwerk-admin token | server.py | Enkel met impersonation-token, terug naar de admin die het startte | Fixed & verified |
| 24 | MEDIUM | Legacy tokens zonder sessie bleven geldig | services/auth.py | Alleen `type=access` + actieve, niet-verlopen sessie | Fixed & verified |

## 2. Nieuwe beveiligingsfuncties
- Landen-allowlist per server (standaard **alleen BE**) voor login én volledig dashboard; tijdelijke uitzonderingen per gebruiker (max 90 dagen).
- Verplichte 2FA voor iedereen (backend-enforced: `2FA_SETUP_REQUIRED`), niet overslaan/uitschakelen.
- Audit: login, logout, mislukte/geweigerde logins (land), elke wijziging (POST/PUT/PATCH/DELETE), uploads + scanresultaat, autorisatie-weigeringen (401/403 → security_logs).
- Malwarescan: Clara-signaturen + 9 YARA-regels (EICAR, webshells, PE, PowerShell, macro's, PDF-JS, SVG-script, reverse shells, HTA) + hash-blocklist (`malware_hashes`) + ClamAV automatisch indien daemon aanwezig.
- Security Report in Clara Scan + volledig rapport (hardening checks, firewall per server, audit browser, uploads, 2FA).
- Rate limits: login 30/5min/IP, forgot-password 5/15min/IP + 3/u/e-mail, register 5/u.

## 3. Dependency scan (pip-audit / yarn audit)
Geüpgraded: PyJWT 2.12.1, python-multipart 0.0.31, Pillow 12.3.0, cryptography 46.0.7, urllib3 2.8.0, requests 2.33.0, aiohttp 3.13.4, idna, certifi, python-dotenv, pyasn1, ecdsa, soupsieve, multidict, brotli, anyio; axios ^1.20.0, jspdf ^4.2.1.
**Openstaand:** starlette 0.37 / fastapi 0.110 (vereist framework-upgrade), pymongo 4.5 (motor-compatibiliteit), litellm (via emergentintegrations), weasyprint, python-jose (geen fix), filelock/fsspec. Frontend: meeste high/critical zitten in `react-scripts` build-tooling (niet in productie-bundle).

## 4. Scorecard
- **Fixed & verified:** 1,2,3,4,5,6,7,9,10,11,12,13,17,19,20 + geo/2FA/audit/malware features.
- **Fixed, niet volledig geverifieerd:** 8 (rotatie nodig), 14, 15, 16, 18, 21.
- **Geïdentificeerd, niet opgelost:**
  - CSP bevat `unsafe-inline`/`unsafe-eval` (vereist door CRA/TinyMCE).
  - Preview-ingress herschrijft de cookie naar `SameSite=None; Partitioned` (backend stuurt Strict) — CSRF-header + Origin-check blijven de verdediging.
  - `Access-Control-Allow-Origin: *` wordt door de preview-ingress toegevoegd (backend zelf staat alleen whitelist toe).
  - Rate limiter & geo-caches zijn per proces (multi-pod → per pod).
  - Task-attachments: ongeauthenticeerde presigned redirect (enkel onraadbare key + prefix).
  - SSRF DNS-rebinding TOCTOU (laag risico).
  - ClamAV-daemon niet geïnstalleerd in container (YARA actief).
  - Geen sessie-rotatie bij eigen wachtwoordwijziging.
  - Testbestanden in `backend/tests` bevatten testwachtwoorden.
- **Not applicable:** SQL-injectie (MongoDB, geen SQL), insecure deserialization (geen pickle/yaml.load op user input), Docker-privileges (platform-managed).

## 5. Aanbevolen infrastructuur
1. Roteer admin-wachtwoord en `JWT_SECRET` in productie (staan in git-historie / preview).
2. Productie: verschillende secrets dan preview; MongoDB met TLS + least-privilege user.
3. ClamAV-daemon als sidecar (`CLAMD_SOCKET` env) voor signature-updates.
4. Cloudflare WAF + geo-regel als extra laag vóór de app.
5. FastAPI/Starlette-upgrade plannen.
