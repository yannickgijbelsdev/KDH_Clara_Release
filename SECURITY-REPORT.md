# Securityrapport – pentest 19-12-2026 03:38 (Europe/Brussels)
**Type run:** volledig (nachtelijke run)
**Repository:** `yannickgijbelsdev/KDH_Clara_Release` (publiek) – gescand op commit `cc453dcbd38497bf6cb79c0cf122e77f39daba5d`
**Branch met fixes:** `security/pentest-2026-12-19-0338`
**Bijgewerkt:** 21-12-2026 03:38 (volledige run) – `main` ongewijzigd sinds 28-11; één nieuwe bevinding (#25), opgelost. Deze run gebruikte geen gitleaks of semgrep: de download werd door de beveiliging van de sessie geblokkeerd. In de plaats kwam een eigen patroonzoektocht over de volledige git-historie. Die leverde geen nieuwe geheimen op ten opzichte van de vorige run.

**Bijgewerkt:** 23-12-2026 03:38 (volledige run) – `main` ongewijzigd sinds 28-11 (commit `cc453dc`). Deze keer opnieuw met gitleaks (werkboom en volledige historie): geen nieuwe geheimen ten opzichte van de bekende bevindingen (de treffers in `backend/tests/` zijn het bekende wachtwoord van bevinding 1, al vervangen in deze branch). pip-audit: 203 meldingen (was 202). Nieuw: bevinding 26 (Info), 27 (Info) en 28 (Laag). Geen nieuwe code-fixes. De samenvattingstabel hieronder telt de bevindingen van vóór deze update.

**Bijgewerkt:** 29-12-2026 03:38 (volledige run) – `main` ongewijzigd sinds de vorige run (commit `cc453dc`). Opnieuw gescand met gitleaks (werkboom en volledige historie van alle branches: geen nieuwe geheimen, alleen de bekende treffers) en pip-audit (geen nieuwe adviezen ten opzichte van de vorige run). Nieuw: **bevinding 29 (Info, aanbeveling)**. Geen nieuwe code-fixes, dus geen nieuwe build nodig. De samenvattingstabel hieronder telt de bevindingen van vóór deze update.

**Bijgewerkt:** 30-12-2026 03:38 (volledige run) – `main` ongewijzigd sinds de vorige run (commit `cc453dc`), en geen nieuwe commits op welke branch ook. Gitleaks is daarom niet opnieuw gedraaid: de volledige historie is in de vorige run gescand en sindsdien niet veranderd. Opnieuw gescand met pip-audit (zelfde 203 adviezen in 19 pakketten als de vorige run) en de frontend-audit: `npm audit` op een tijdelijk gegenereerde lockfile (de repo heeft er geen) toont vijf nieuwe adviezen van vandaag voor `html-minifier-terser` 6.1.0. Nieuw: **bevinding 30 (Info, aanbeveling)**. Geen nieuwe code-fixes, dus geen nieuwe build nodig. De samenvattingstabel hieronder telt de bevindingen van vóór deze update.

**Bijgewerkt:** 31-12-2026 03:38 (volledige run) – `main` ongewijzigd sinds de vorige run (commit `cc453dcb`), en geen nieuwe commits op welke branch ook. Gitleaks is daarom niet opnieuw gedraaid: de volledige historie is eerder gescand en sindsdien niet veranderd. Semgrep kon zijn regelset niet downloaden (netwerk afgeschermd); de code is sinds de vorige review niet gewijzigd. pip-audit: zelfde 203 adviezen in 19 pakketten als de vorige run. De frontend-audit (`npm audit` op een tijdelijk gegenereerde lockfile, de repo heeft er geen) toont drie extra adviezen voor `html-minifier-terser` 6.1.0 die in de vorige run nog niet vermeld waren. Nieuw: **bevinding 31 (Info, aanbeveling)**. De nieuwe `ws`-adviezen van 30 en 31-12-2026 raken deze repo niet: zonder lockfile haalt een verse install `ws` 7.5.16 en 8.23.4 binnen, waarin ze opgelost zijn. Geen nieuwe code-fixes, dus geen nieuwe build nodig. De samenvattingstabel hieronder telt de bevindingen van vóór deze update.

## Samenvatting

| Ernst | Aantal | Opgelost in deze branch |
|---|---|---|
| Kritiek | 6 | 5 in de code (4 geheimen-bevindingen vragen nog rotatie) |
| Hoog | 1 | 1 |
| Middel | 7 | 2 |
| Laag | 7 | 0 |
| Info | 4 | – |

De grootste risico's:
1. Het wachtwoord van de systeembeheerder stond leesbaar in meer dan 260 bestanden van deze **publieke** repo. Hetzelfde wachtwoord wordt ook gebruikt voor een Radioplayer-account.
2. In de git-geschiedenis staan nog S3-sleutels, een SMTP-wachtwoord en de JWT-secret. Ze komen uit `backend/.env`.
3. Een beheerder van één radiosite kon via "switch user" inloggen als systeembeheerder.
4. Elke ingelogde gebruiker kon via de header `X-Main-Site-ID` data van andere klanten lezen en wijzigen.

De gevonden geheimen zijn uit de huidige code gehaald. In de geschiedenis staan ze nog: ze moeten **geroteerd** worden.

Gitleaks gaf 206 treffers. Na het groeperen van dubbele waarden blijven er 10 unieke waarden over:
- 6 echte geheimen of wachtwoorden (bevindingen 1 t/m 4);
- 2 wachtwoorden van testaccounts (bevinding 1b);
- 2 verlopen JWT's (Info).

Geheimen worden in dit rapport altijd gemaskeerd (eerste 4 + laatste 4 tekens).

## Bevindingen

### 1. [Kritiek] Wachtwoord systeembeheerder hardcoded in code, tests, docs en testrapporten – OPGELOST (code) + ACTIE NODIG (rotatie)
- **Bestand:**
  - `backend/server.py` regel 1475 (seed van `radioplayer_config`, daar ook als Radioplayer-wachtwoord gebruikt);
  - `memory/test_credentials.md` regel 5 en `memory/PRD.md` regel 41 (samen met het e-mailadres van de systeembeheerder);
  - ±120 testbestanden onder `backend/tests/`, waaronder `backend/tests/test_permissions_enforcement.py` regel 18;
  - 141 bestanden `test_reports/iteration_*.json`.
  - Waarde: `KYLo…monx`. Eerste keer gecommit in `7b2dae79` (15-02-2026), laatst in `a2b096b3` (28-11-2026). Gitleaks telt 189 treffers voor deze ene waarde.
- **1b – twee extra testaccount-wachtwoorden:**
  - `8aP7…w-SM` in `backend/tests/test_site_specific_role_approval.py` (commit `72cbb269`);
  - `cWqa…Aw3-` in `backend/tests/test_permissions_enforcement.py` regel 20 (commit `791d5df0`).
- **Wat is het risico?**
  - De repo is publiek. Iedereen kent dus het e-mailadres en het wachtwoord van het hoogste account op het platform.
  - Verplichte 2FA en de geo-blokkering (enkel België) remmen een aanvaller af. Ze zijn de enige barrière die nog overblijft.
  - Het Radioplayer-account van de zender gebruikt hetzelfde wachtwoord, en daar is mogelijk geen 2FA.
  - Volgens `memory/PRD.md` staat "rotate admin password" nog in de backlog. Het wachtwoord is dus waarschijnlijk nog geldig.
- **Hoe zou een aanvaller dit gebruiken (concept):**
  - Wachtwoord uit GitHub halen en inloggen op Radioplayer.
  - Op Clara zelf: wachten op een moment waarop 2FA omzeild kan worden, bijvoorbeeld een 2FA-reset, een phishing van de TOTP-code of een tijdelijke geo-uitzondering.
- **Fix:**
  - `server.py` leest de Radioplayer-gegevens nu uit `RADIOPLAYER_USERNAME` en `RADIOPLAYER_PASSWORD`. Ze worden alleen gebruikt als er nog geen config in de database staat.
  - Alle tests lezen nu `CLARA_TEST_ADMIN_PASSWORD`, `CLARA_TEST_USER_PASSWORD` of `CLARA_TEST_PRESENTER_PASSWORD` via `os.environ.get(...)`.
  - De docs en testrapporten zijn gemaskeerd met `<REDACTED:…>`.
  - **ROTEREN:** het wachtwoord van de systeembeheerder, het Radioplayer-wachtwoord en beide testaccount-wachtwoorden.

### 2. [Kritiek] `backend/.env` met S3-sleutels, SMTP-wachtwoord en JWT-secret in de git-geschiedenis – ACTIE NODIG (rotatie)
- **Bestand:** `backend/.env`, regels 5 en 8–15. Toegevoegd in commit `659c9ef0` op 16-02-2026 en verwijderd in `dbebeb18`. Het staat niet meer in de huidige code.
  - `S3_ACCESS_KEY=DRC1…BJMZ` en `S3_SECRET_KEY=98FA…avCc` (bucket `kood…lara`);
  - `SMTP_PASSWORD` (`X$0…6an`, door gitleaks gemist);
  - `JWT_SECRET` (`radi…cure`, door gitleaks gemist);
  - `CORS_ORIGINS="*"`.
- **Wat is het risico?**
  - Met de S3-sleutels kan iemand alle media, uploads en **back-ups** (complete database-export per site, `backups/<site>/…json.gz`) lezen, overschrijven of verwijderen.
  - Met het SMTP-wachtwoord kan iemand mails sturen namens het platform, bijvoorbeeld phishing met "tijdelijk wachtwoord"-mails.
  - Als de JWT-secret nog dezelfde is, kan iemand tokens vervalsen. Normale API-calls controleren ook de sessie in de database. Websockets, de print-weergaven, `media_editor` (HMAC) en de versleuteling van opgeslagen geheimen (`SECURITY_ENCRYPTION_KEY` valt terug op `JWT_SECRET`) steunen wel direct op die secret.
- **Hoe zou een aanvaller dit gebruiken (concept):** de oude commit op GitHub openen, de sleutels kopiëren en met een S3-client de back-up-bucket leegtrekken.
- **Fix:** **ROTEREN:**
  - de S3 access/secret key;
  - het SMTP-wachtwoord;
  - `JWT_SECRET`, en een aparte `SECURITY_ENCRYPTION_KEY` instellen als die nog terugvalt op `JWT_SECRET`. Opgeslagen geheimen moeten daarna opnieuw versleuteld worden.

  Daarna de geschiedenis herschrijven (zie onderaan). `backend/.env` staat al in `.gitignore`. Er is nu een `backend/.env.example` met placeholders.

### 3. [Kritiek] VDC API-sleutels hardcoded (deploy-router en tunnelscript) – OPGELOST (code) + ACTIE NODIG (rotatie)
- **Bestand:**
  - `backend/routers/vdc_deploy.py` regel 24: `clar…f69w`, sinds commit `5d7547fa` (17-04-2026);
  - `scripts/vdc_tunnel.sh` regel 5: `clar…llFM`, sinds commit `b8fcad42` (23-05-2026).
- **Wat is het risico?**
  - Met deze sleutels kan iemand de VDC-API van Koodh aanspreken: deploys registreren en het tunnel-setup-script ophalen.
  - Dat script wordt met `curl … | bash` uitgevoerd. Het kan dus informatie geven over de deploy-infrastructuur, zoals poorten, hosts en SSH-gegevens.
- **Hoe zou een aanvaller dit gebruiken (concept):** de sleutel uit GitHub halen en zelf `ssh-init` / `tunnel-setup-script` aanroepen om deploys te verstoren of infrastructuurdetails te verzamelen.
- **Fix:**
  - `vdc_deploy.py` leest nu `VDC_API_KEY` uit de environment. Die naam gebruikt `vdc_quick_deploy.py` al.
  - `vdc_tunnel.sh` leest `VDC_TUNNEL_API_KEY` (met terugval op `VDC_API_KEY`) uit de environment of uit `/app/backend/.env`. Als geen van beide gezet is, stopt het script met een foutmelding.
  - ⚠️ **Zet `VDC_TUNNEL_API_KEY` in `backend/.env` vóór de volgende deploy.** Anders start de tunnel niet.
  - **ROTEREN:** beide VDC-sleutels.

### 4. [Kritiek] Clara-integratietoken in publieke doc + integratie overneembaar via publiek `/register` – OPGELOST (code) + ACTIE NODIG (rotatie)
- **Bestand:** `memory/RESTORE_KOODH_MEDIA_INTEGRATION.md` regels 16 en 42: `b905…d961`, commit `13bbece1` (30-05-2026). Het endpoint staat in `backend/routers/clara_integrations.py` regel 354 (`POST /api/clara-custom/integrations/register`, zonder login).
- **Wat is het risico?**
  - Met alleen dit token kon iemand de integratie opnieuw registreren met een eigen `base_url` en een eigen `shared_secret`.
  - De status bleef daarbij `connected`. Clara pushte daarna artikelen naar de server van de aanvaller en deed health-checks naar een URL naar keuze.
- **Hoe zou een aanvaller dit gebruiken (concept):** met het token uit de doc `/register` aanroepen met een eigen URL. Vanaf dan komen nieuwe artikelen en updates bij de aanvaller binnen.
- **Fix:**
  - Het token is uit de doc verwijderd (placeholder).
  - Een `connected` integratie die zich opnieuw registreert met een **andere** `base_url`, krijgt nu weer de status `pending_approval`. Dan moet een admin opnieuw goedkeuren. Herregistratie met dezelfde URL blijft werken zoals vroeger.
  - **ROTEREN:** een nieuw integratietoken genereren voor de "Koodh Media Group"-integratie.

### 5. [Kritiek] Privilege-escalatie via "switch user": sitebeheerder kan systeembeheerder worden – OPGELOST
- **Bestand:** `backend/server.py` regel 444 e.v. (`POST /api/admin/switch-user/{user_id}`).
- **Wat is het risico?**
  - De enige controle was `require_admin`: de globale rol `admin`. Elke beheerder van een klant-site heeft die rol.
  - Daarna werd alleen gekeken of de *doelgebruiker* lid was van de site uit de header `X-Main-Site-ID`. Die header kiest de aanroeper zelf.
  - Er werd niet gecontroleerd of de aanroeper beheerder van die site was, en ook niet of het doel een netwerk- of systeembeheerder was.
  - Zo kon een klantbeheerder een impersonatie-token krijgen voor een systeembeheerder of een gebruiker van een andere klant. Een impersonatie-token slaat bovendien de 2FA-eis over.
- **Hoe zou een aanvaller dit gebruiken (concept):**
  1. Als sitebeheerder de gebruikerslijst van de eigen site opvragen.
  2. Het id van een systeembeheerder zoeken die ook lid is van die site.
  3. `switch-user` aanroepen. De aanvaller heeft nu volledige platformrechten.
- **Fix:**
  - Een aanroeper die geen netwerk- of systeembeheerder is, moet rol `admin` hebben in `main_site_users` voor de site in de header.
  - Zo'n aanroeper mag nooit overschakelen naar een netwerk-, systeem- of primaire admin.
  - Alleen systeembeheerders mogen overschakelen naar een systeembeheerder.
  - Lokaal getest met een nep-database: 8 scenario's, allemaal zoals verwacht.

### 6. [Kritiek] Multi-tenant isolatie (IDOR): `X-Main-Site-ID` werd niet gecontroleerd – OPGELOST
- **Bestand:**
  - `backend/middleware/permission_middleware.py` (oud: regel ~150, `if not site_access: return await call_next(request)`);
  - `backend/services/main_site_context.py` (`get_data_isolation_filter`, `get_main_site_id_from_header`);
  - routes zoals `backend/routers/content.py` regel 237 (`GET /api/content`) en regel 418 (`PUT /api/content/{id}`), `backend/server.py` regel 355 (`GET /api/search`), `/api/menu/counts`, `POST /api/users/invite` en ±30 routers.
- **Wat is het risico?**
  - Veel routes filteren alleen op de header `X-Main-Site-ID`. De middleware liet het verzoek gewoon door als de gebruiker géén lid van die site was.
  - Elke ingelogde gebruiker van klant A kon zo artikelen, shows, media, chats, enzovoort van klant B lezen.
  - Met een globale editor- of admin-rol kon die gebruiker ook data van klant B wijzigen, of gebruikers uitnodigen in klant B.
  - Het id van een site is publiek te achterhalen via `GET /api/sites/public/{main_site_slug}/{site_slug}` (veld `main_site_id`).
- **Hoe zou een aanvaller dit gebruiken (concept):** met een gewoon account van één zender de header vervangen door het site-id van een andere zender, en zo de volledige contentbibliotheek van die zender ophalen of aanpassen.
- **Fix:**
  - Centrale controle in `PermissionMiddleware`: bij elk `/api`-verzoek met een geldig token en een `X-Main-Site-ID` moet de gebruiker lid zijn van die site (`main_site_users`), of netwerk- of systeembeheerder zijn. Anders volgt 403, en de weigering wordt gelogd.
  - Uitgezonderd zijn login/sessie (`/api/auth`), de siteswitcher (`/api/main-sites`) en publieke paden.
  - De frontend zet de header alleen na een geslaagde `by-slug`-controle. Normale gebruikers merken dus niets.
  - Lokaal getest: 10 scenario's.
  - **Restrisico (aanbeveling):** sommige routes vallen terug op `{}` (géén filter) als er geen header én geen `team_id` is, bijvoorbeeld `GET /api/content` (`query = {}`). Een gebruiker zonder `team_id` kan dan nog data van alle sites zien. Die terugval kan beter vervangen worden door een 400 of een lege lijst.

### 7. [Hoog] Onbeveiligd deploy-endpoint `POST /api/vdc/deploy` – OPGELOST
- **Bestand:** `backend/routers/vdc_quick_deploy.py` regel 14.
- **Wat is het risico?** Iedereen op internet kon zonder login een VDC-deploy (`ssh-init`) laten registreren met de VDC-sleutel van de server. Foutmeldingen van VDC werden bovendien letterlijk teruggestuurd.
- **Hoe zou een aanvaller dit gebruiken (concept):** het endpoint herhaaldelijk aanroepen om ongewenste deploys en verstoringen te veroorzaken, of om interne VDC-foutinformatie te verzamelen.
- **Fix:** het endpoint werkt nu alleen nog vanaf loopback (127.0.0.1/::1) en zonder proxy-headers (`X-Forwarded-For`, `X-Real-IP`, `Forwarded`). `scripts/vdc_push.sh` (curl naar `localhost:8001`) blijft dus werken. Verkeer via de ingress krijgt 403.

### 8. [Middel] 2FA-tussentoken (en refresh-token) geaccepteerd buiten `get_current_user` – OPGELOST
- **Bestand:**
  - websockets in `backend/server.py` (`/ws/rundown`, `/ws/show`, `/ws/liveblog`, `/ws/call`);
  - `backend/routers/occurrences.py` regel 379 en `backend/routers/shows.py` regel 1940 (print-weergaven);
  - `backend/routers/support_tickets.py` regel 378 (`/support-tickets/files`).
- **Wat is het risico?**
  - Na een juist wachtwoord, maar nog vóór de 2FA-code, geeft `/login` een `temp_token` (purpose `2fa`).
  - Deze endpoints deden een rauwe `jwt.decode` en accepteerden dat token.
  - Met alleen het wachtwoord kon iemand dus rundowns, liveblog-updates en support-bijlagen bekijken. Bij de liveblog-websocket was er ook geen tenantcontrole.
- **Hoe zou een aanvaller dit gebruiken (concept):** met een gelekt wachtwoord (zie bevinding 1) het tussentoken ophalen en de print-URL of de websocket openen zonder 2FA.
- **Fix:** een nieuwe helper `decode_access_token_raw()` in `services/auth.py` weigert purpose- en refresh-tokens. Die helper wordt nu op al deze plaatsen gebruikt. Support-bestanden controleren hetzelfde.

### 9. [Middel] Stored XSS: HTML uit content/liveblog/embeds wordt ongefilterd gerenderd – AANBEVELING
- **Bestand:**
  - `frontend/src/pages/ContentDetailPage.js` regel 1477 (`content.body`);
  - `frontend/src/components/LiveblogPanel.js` regels 369 en 391;
  - `frontend/src/pages/VideoEndpointsPage.js` regel 549.
  - De CSP in `backend/middleware/security_headers.py` staat `script-src 'unsafe-inline' 'unsafe-eval'` toe.
- **Wat is het risico?** Een presentator of editor, of geïmporteerde WordPress- of integratie-content, kan HTML met scripts opslaan. Opent een beheerder of netwerkbeheerder dat artikel, dan draait die code met diens rechten.
- **Hoe zou een aanvaller dit gebruiken (concept):** een artikel met een kwaadaardige `<img onerror=…>` opslaan en wachten tot een admin het opent. Het script roept dan namens de admin API's aan.
- **Fix (aanbeveling):** HTML server-side saneren bij het opslaan (bv. `nh3`/`bleach`), of client-side met DOMPurify vóór `dangerouslySetInnerHTML`. Daarnaast de CSP aanscherpen (geen `unsafe-inline` of `unsafe-eval` voor scripts).

### 10. [Middel] Met een wachtwoord beveiligde sites: bescherming zit alleen in de browser – AANBEVELING
- **Bestand:** `backend/routers/sites.py` regels 645–656 en 771–792 (publieke GET geeft de volledige site terug), 21–28 (SHA-256 zonder salt), 659 en 795 (`verify-password` zonder rate limit).
- **Wat is het risico?**
  - `GET /api/sites/public/...` geeft alle inhoud terug, ook als `password_protected` aan staat. De frontend verbergt die inhoud alleen.
  - Wachtwoorden worden opgeslagen als SHA-256 zonder salt, en er is geen beperking op het aantal raadpogingen.
- **Hoe zou een aanvaller dit gebruiken (concept):** de API-URL rechtstreeks openen en de "beveiligde" inhoud lezen.
- **Fix (aanbeveling):**
  - De inhoud pas teruggeven na verificatie, bv. met een kortlevend token van `verify-password`.
  - Argon2 gebruiken, zoals bij gebruikers (`services/auth.hash_password`).
  - Een rate limit zetten op `verify-password`.

### 11. [Middel] RDS-builder: onbeveiligde "force refresh" en debug-endpoints – AANBEVELING
- **Bestand:** `backend/routers/rds_builder.py` regel 324 (`POST /api/rds-builder/monitor/force-refresh`), regel 182 (`/debug/{station}`), regels 449 en 693 (`/monitor`, `/monitor/history`).
- **Wat is het risico?** Iedereen kan zonder login alle RDS-caches van alle zenders resetten (dat is mogelijke verstoring van de RDS-tekst op de radio), en interne monitordata lezen.
- **Hoe zou een aanvaller dit gebruiken (concept):** het endpoint in een lus aanroepen.
- **Fix (aanbeveling):** niet automatisch aangepast. De standalone pagina `/rds-monitor` roept dit endpoint ook zonder login aan (auto-sync), dus authenticatie toevoegen zou die pagina breken. Voorstel: een login of een apart monitor-token vereisen, plus een rate limit (bv. maximaal 1 per minuut).

### 12. [Middel] Kwetsbare Python-dependencies – AANBEVELING
- **Bestand:** `backend/requirements.txt`.
- **Wat is het risico?** pip-audit vond 202 meldingen in 19 pakketten. De relevantste:
  - `starlette 0.37.2`: meerdere CVE's (o.a. DoS via multipart/Range), fix in 0.40–1.3. Vraagt een FastAPI-upgrade.
  - `pyjwt 2.12.1`: fix in 2.14/2.15.
  - `aiohttp 3.13.4`: fix in 3.14.4.
  - `pymongo 4.5.0`: fix in 4.6.3/4.18.x. Te testen samen met motor.
  - `pillow 12.3.0` (fix 13.0.0, major), `cryptography 46.0.7` (fix 48–50, major), `weasyprint 68.1` (fix 70), `python-jose 3.5.0` en `ecdsa` (geen fix).
- **Fix (aanbeveling):**
  - Minor-updates voor pyjwt, aiohttp, msgpack, dnspython, httplib2, pygments, pytest en fsspec in één PR, met een testrun op preview.
  - FastAPI/Starlette, Pillow en cryptography (major) apart plannen.
  - `python-jose` verwijderen als het niet gebruikt wordt; `pyjwt` volstaat.
  - Niet automatisch aangepast: een volledige test van de backend was hier niet mogelijk, omdat `litellm` en `emergentintegrations` van een privé-bron komen.

### 13. [Middel] Restrisico isolatie: lege filter zonder header/`team_id` – AANBEVELING
- Zie de toelichting bij bevinding 6. Dit is apart vermeld omdat het niet in deze branch is opgelost.
- **Bestand:** o.a. `backend/routers/content.py` regels 259–260 (`query = {}`).

### 14. [Laag] CORS valt terug op `*` met credentials – AANBEVELING
- **Bestand:** `backend/server.py` regel 1190 (`allow_origins=_cors_origins or ["*"]`, `allow_credentials=True`). De oude `.env` had `CORS_ORIGINS="*"`.
- **Wat is het risico?** Als `CORS_ORIGINS` leeg is, mag elke website credentialed requests doen. De impact is nu beperkt:
  - de sessie-cookie is `SameSite=Strict` en heeft path `/api/auth`;
  - `/refresh` controleert `X-Requested-With` en `Origin`;
  - access-tokens staan in het geheugen.
- **Fix (aanbeveling):** zonder geconfigureerde origins geen wildcard gebruiken (lege lijst), en in productie expliciet `CORS_ORIGINS` / `CORS_ORIGIN_REGEX` zetten.

### 15. [Laag] SSRF-bescherming niet overal toegepast – AANBEVELING
- **Bestand:**
  - `backend/routers/clara_custom.py` regel 89 (health checks);
  - `backend/routers/clara_test_agent.py` regels 56 en 102;
  - `backend/routers/clara_integrations.py` regels 717, 1042 en 1293;
  - `backend/routers/wordpress.py` (WordPress-URL);
  - `backend/routers/vmix.py` regel 626.
- **Wat is het risico?** De server haalt URL's op die beheerders instellen, zonder de bestaande `services/security/ssrf.py` (`ssrf_request_hook`). Een sitebeheerder kan zo interne adressen laten opvragen. De gevolgen zijn grotendeels "blind", want enkel de status wordt teruggegeven.
- **Fix (aanbeveling):** `event_hooks={"request": [ssrf_request_hook]}` toevoegen aan deze `httpx.AsyncClient`-aanroepen, zoals in `services/url_mirror.py`.

### 16. [Laag] Publieke formulier-upload zonder rate limit en met vrije extensie – AANBEVELING
- **Bestand:** `backend/routers/sites.py` regels 706 en 856.
- **Wat is het risico?** Iedereen kan bij formulieren met upload bestanden tot 50 MB opladen. Het content-type wordt door de client gekozen en de extensie komt uit de bestandsnaam. Er is geen rate limit. Gevolg: misbruik van opslag en kosten.
- **Fix (aanbeveling):** een rate limit per IP (`enforce_rate_limit`), de extensie afleiden uit een whitelist, en de bestaande malware-scan (`services/security/malware_engines`) gebruiken.

### 17. [Laag] Exchange-token niet atomair als "gebruikt" gemarkeerd – AANBEVELING
- **Bestand:** `backend/routers/auth.py` regels 554–585.
- **Wat is het risico?** Eerst `find_one`, daarna pas `update_one`. Twee gelijktijdige requests kunnen hetzelfde token dus allebei inwisselen. Er is ook geen geo-controle, in tegenstelling tot `/login` en `/refresh`.
- **Fix (aanbeveling):** `find_one_and_update({"token": …, "used": False}, {"$set": {"used": True}})` gebruiken en `check_geo_access` toevoegen.

### 18. [Laag] VDC SSH-deploy: root-SSH, geen host key-controle, `curl | bash` – AANBEVELING
- **Bestand:** `backend/routers/vdc_deploy.py` regels 176–230; `scripts/vdc_tunnel.sh`.
- **Wat is het risico?**
  - De router zet een vaste publieke sleutel in `/root/.ssh/authorized_keys`, start `sshd` en opent een reverse tunnel met `StrictHostKeyChecking=no`.
  - Het tunnelscript voert ongezien code uit die van VDC gedownload wordt.
  - Wie de VDC-kant of de DNS overneemt, krijgt root op de pod.
- **Fix (aanbeveling):** de host key pinnen (`known_hosts`), het gedownloade script verifiëren (checksum of signature) vóór uitvoering, en de router verwijderen als hij niet meer gebruikt wordt (commit `b4c961c5` spreekt van "drop VDC deploy").

### 19. [Laag] Frontend: geen lockfile en kwetsbare build-tooling – AANBEVELING
- **Bestand:** `frontend/package.json` (geen `yarn.lock` of `package-lock.json` in de repo).
- **Wat is het risico?** Builds zijn niet reproduceerbaar. `npm audit` op een tijdelijk gegenereerde lockfile geeft 57 meldingen: 1 kritiek, 17 hoog, 35 matig en 4 laag. Bijna alles zit in de build-tooling van `react-scripts`: webpack-dev-server, svgo, serialize-javascript, websocket-driver. Wat in de bundle terechtkomt (`zod` < 4.6.6, `underscore`) gaat enkel over DoS aan de clientkant.
- **Fix (aanbeveling):** een lockfile committen. Op termijn migreren van CRA/`react-scripts` naar Vite (major). `zod` updaten.

### 20. [Laag] Rate limiting alleen in het geheugen – AANBEVELING
- **Bestand:** `backend/services/security/rate_limit.py` (gebruikt in `auth.py` voor login, register en forgot-password).
- **Wat is het risico?** De limieten gelden per proces. Met meerdere workers of pods worden ze vermenigvuldigd. De lockout per identiteit (`brute_force.py`, opgeslagen in de database) en het IP-blok compenseren dit grotendeels.
- **Fix (aanbeveling):** Redis gebruiken voor rate limits (`services/redis_cache.py` bestaat al).

### 21. [Info] Verlopen JWT's in de geschiedenis
- `backend_test_results.json` (commit `dbe96052`) en `test_reports/pytest/multisite_navigation_results.xml` (commit `4ae5759e`): `eyJh…ENgI` en `eyJh…I3Rg`.
- Ze zijn verlopen in januari en februari 2026. Zonder geldige sessie zijn ze onbruikbaar.
- Ze zijn alleen gevaarlijk als de JWT-secret uit bevinding 2 nog actief is. Die moet sowieso geroteerd worden.

### 22. [Info] `AGENTS.md` bevat een "AUTO-DEPLOY"-regel voor AI-agents
- AI-agents worden gevraagd na elke wijziging `scripts/vdc_push.sh` uit te voeren.
- Tijdens deze pentest is dat bewust **niet** gedaan.
- Overweeg of deze instructie in een publieke repo moet staan.

### 23. [Info] Positieve punten
- Argon2id voor wachtwoorden, met migratie vanaf bcrypt.
- Timing-gelijke afhandeling van onbekende accounts.
- Verplichte 2FA met replay-bescherming.
- Lockout per identiteit.
- Sessies aan de serverkant: HttpOnly-, Secure- en SameSite=Strict-cookie, plus een CSRF-check.
- `X-Forwarded-For` wordt alleen vertrouwd van eigen proxies.
- `safe_path` tegen path traversal.
- HSTS/CSP/`nosniff`/`X-Frame-Options`.
- Registratie is uitgeschakeld na de eerste gebruiker.

### 24. [Info] Semgrep (lokale regels): geen extra ernstige bevindingen
- Semgrep gaf 137 resultaten, bijna allemaal stijl of ruis (o.a. `missing-template-string-indicator`, `logging-error-without-handling`, en dev-plugins onder `frontend/plugins/visual-edits/`).
- Relevant, maar laag risico:
  - `xml.etree` in `backend/routers/xml_imports.py` regel 57, `services/radioplayer.py` en `services/shoutcast.py`. Overweeg `defusedxml`; Python's ElementTree laadt standaard geen externe entities.
  - `postMessage`-handler zonder origin-controle in `frontend/src/pages/CanvaDirectorPage.js` regel 143. Die handler ververst alleen de status.
  - `chmod` in `vdc_deploy.py` (zie bevinding 18).

### 25. [Middel] Geüpload SVG-bestand kan script uitvoeren op het domein van Clara – OPGELOST (run 21-12-2026)
- **Bestand:** `backend/middleware/security_headers.py` (CSP voor alle antwoorden), `backend/server.py` functie `get_editor_file_raw` (`/api/uploads/editor-files/raw/…`) en de andere `/api/uploads/…`-routes die lokaal opgeslagen bestanden serveren, `backend/services/global_protect.py` (`SUSPICIOUS_PATTERNS`) en `backend/services/security/malware_engines.py` (`SVG_Active_Content`)
- **Wat is het risico?** Elke gebruiker met uploadrecht mag SVG's opladen. De uploadscan zoekt daarin naar een vaste lijst van gevaarlijke woorden (`<script`, `onload`, `onclick`, …). Andere eventhandlers staan niet op die lijst en komen erdoor. De `raw`-route serveert het bestand vanaf het domein van Clara zelf, met een CSP die inline scripts toelaat. Wie zo'n bestand als pagina opent, voert het script uit binnen Clara, met de eigen sessie.
- **Hoe zou een aanvaller dit gebruiken (concept):** een gewone gebruiker laadt een aangepaste SVG op en stuurt de link naar een beheerder. Opent de beheerder die link, dan kan het script namens hem API-calls doen.
- **Fix:** elk SVG-antwoord krijgt nu een eigen CSP met `sandbox` en zonder scripts. Hetzelfde geldt voor HTML en XML uit de uploadmappen. Afbeeldingen via `<img>` blijven gewoon werken. Bestanden die via een S3-link geopend worden, staan op een ander domein en vielen al buiten dit risico.
- **Getest:** in een lokale Chromium met een proefbestand: met de oude header draait het script, met de nieuwe niet, en de afbeelding wordt nog getoond. De middleware is lokaal getest op zes soorten antwoorden (SVG, HTML uit uploads, PNG, gewone HTML): alleen de uploaddocumenten krijgen de sandbox.

### 26. [Info] Nieuwe domutils-adviezen in de build-tooling (react-scripts) – AANBEVELING (run 23-12-2026)
- **Bestand:** `frontend/package.json` (`react-scripts 5.0.1`); er staat geen lockfile in de repo, dus afgeleid uit de afhankelijkheden van `react-scripts 5.0.1`. Dat is dezelfde keten als in GRK, Noxdock en KDH_Clara_NEW, waar `yarn audit` het bevestigt. De bestaande `resolutions` (o.a. `**/postcss-svgo/svgo: 2.8.4`) brengen `domutils` niet boven 2.x.
- **Wat is het risico?** Op 22-12-2026, na de vorige run, verschenen vijf nieuwe adviezen voor `domutils` tot en met 4.0.2: GHSA-42h4-gpjh-8xhf en GHSA-67qx-9g9r-35qr (hoog) en GHSA-pvqx-4ghw-x6gp, GHSA-5pwf-qwq7-cwxj en GHSA-f3vc-4w2g-4762 (middel). Het gaat telkens om veel CPU-gebruik of een stack overflow bij het verwerken van extreem diep geneste of brede HTML/XML. `domutils` komt hier alleen binnen via de build-keten van `react-scripts` (`svgo` → `css-select` en `html-webpack-plugin` → `pretty-error` → `renderkid` → `css-select`). Die code draait alleen tijdens `yarn build`/`yarn start` op de eigen SVG-, CSS- en HTML-bestanden van het project en zit niet in de bundle die bezoekers krijgen.
- **Hoe zou een aanvaller dit gebruiken (concept):** alleen door een kwaadaardig, extreem genest SVG- of HTML-bestand in het project of in een dependency te krijgen, zodat de build vastloopt of crasht. Geen risico voor bezoekers of voor de draaiende app.
- **Fix (aanbeveling):** de fix zit pas in `domutils` 4.1.0, een major-sprong ten opzichte van de 1.x/2.x die `css-select` hier verwacht. Een geforceerde `resolutions`-regel kan de build breken, dus niet toegepast. Neem dit mee in de geplande overstap van CRA/`react-scripts` naar Vite (zie bevinding 19).

### 27. [Info] Nieuw Pillow-advies zonder fix (CVE-2026-137940 / GHSA-rr9w-vmjp-9cg9) – GEEN ACTIE NU (run 23-12-2026)
- **Bestand:** `backend/requirements.txt` regel 91 (`pillow==12.3.0`).
- **Wat is het risico?** pip-audit telt nu 203 meldingen in 19 pakketten (vorige run 202). De extra melding is een nieuw Pillow-advies: in `ImageMath` kan een deling of modulo van de kleinste 32-bit-waarde door -1 het proces laten crashen, via een speciaal gemaakte TIFF. Het advies geldt ook voor Pillow 13.0.0, dus de aanbevolen upgrade uit bevinding 12 lost dit niet op. Clara gebruikt Pillow in `routers/users.py`, `routers/media_editor.py` en `routers/rds.py`, maar nergens `ImageMath` (gecontroleerd met grep in de hele repo).
- **Hoe zou een aanvaller dit gebruiken (concept):** een gemanipuleerde TIFF uploaden naar code die `ImageMath` gebruikt. Die code bestaat hier niet.
- **Fix:** er is nog geen Pillow-versie met een fix. Neem de eerstvolgende Pillow-release mee in de dependency-update van bevinding 12.

### 28. [Laag] `litellm 1.80.0` heeft bekende kwetsbaarheden – AANBEVELING (run 23-12-2026)
- **Bestand:** `backend/requirements.txt` regel 71 (`litellm @ https://customer-assets.emergentagent.com/…/litellm-1.80.0-…whl`).
- **Wat is het risico?** Deze wheel komt van een privé-bron van Emergent en werd in eerdere runs daarom overgeslagen door pip-audit. Een aparte controle van versie 1.80.0 geeft 34 adviezen (o.a. SSRF, SSTI, path traversal, rol-escalatie en auth-bypass), opgelost in 1.82–1.96. Bijna allemaal gaan ze over de **LiteLLM-proxyserver** (zijn eigen HTTP-endpoints zoals `/config/update`, `/user/update`, `/mcp-rest/…`). Clara gebruikt LiteLLM alleen als bibliotheek via `emergentintegrations.llm.chat` (`routers/clara_assistant.py`, `clara_custom.py`, `clara_test_agent.py`, `enterprise_assistant.py`, `services/clara_flows_runner.py`) en start nergens de proxyserver. De concrete blootstelling is daarom klein.
- **Hoe zou een aanvaller dit gebruiken (concept):** vandaag niet rechtstreeks, want de kwetsbare proxy-endpoints draaien niet. Het wordt relevant als iemand ooit de LiteLLM-proxy activeert.
- **Fix (aanbeveling):** bij Emergent een recentere `litellm`-wheel vragen (≥ 1.96) of LiteLLM rechtstreeks van PyPI installeren, en meenemen in de dependency-update van bevinding 12. Niet aangepast: de wheel komt van een privé-bron en de AI-functies zijn hier niet te testen.

### 29. [Info] Nieuw advies voor webpack-dev-middleware in de dev-server (react-scripts) – AANBEVELING (run 29-12-2026)
- **Bestand:** `frontend/package.json` (`react-scripts 5.0.1` → `webpack-dev-server 4` → `webpack-dev-middleware 5.3.4`); vastgesteld met `npm audit` op een tijdelijk gegenereerde lockfile (de repo heeft er geen).
- **Wat is het risico?** GHSA-g84c-rxfj-3j2c (hoog volgens de advisory): path traversal in webpack-dev-middleware vóór 7.4.6 als `publicPath` niet op een `/` eindigt. Dit pakket draait alleen tijdens `yarn start` (de lokale dev-server) en zit niet in de productiebuild die bezoekers krijgen. CRA zet `publicPath` standaard op `/`, dus de kwetsbare situatie doet zich hier normaal niet voor.
- **Hoe zou een aanvaller dit gebruiken (concept):** iemand die de dev-server van een ontwikkelaar kan bereiken (bv. op hetzelfde netwerk) vraagt met een gemanipuleerd pad bestanden buiten de buildmap op. Niet van toepassing op productie.
- **Fix (aanbeveling):** de fix zit pas in de 7.x-reeks, die niet samengaat met `webpack-dev-server 4` uit `react-scripts`. Een geforceerde `resolutions`-regel breekt de dev-server, dus niet toegepast. Meenemen in de overstap van CRA naar Vite; tot dan de dev-server niet op een publiek of gedeeld netwerk draaien.

### 30. [Info] Vijf nieuwe adviezen voor html-minifier-terser in de build-keten (react-scripts), nog zonder fix – AANBEVELING (run 30-12-2026)
- **Bestand:** `frontend/package.json` (`react-scripts 5.0.1` → `html-webpack-plugin 5` → `html-minifier-terser 6.1.0`); vastgesteld met `npm audit` op een tijdelijk gegenereerde lockfile (de repo heeft er geen). Wordt alleen tijdens `yarn build` toegepast op `frontend/public/index.html`.
- **Wat is het risico?** Op 30-12-2026 gepubliceerd voor alle versies t/m 8.0.0, nog zonder gepatchte versie: GHSA-8hjf-fpv2-qp3w / CVE-2026-162110 (hoog volgens de advisory: trage reguliere expressies, een klein gemaakt HTML-document blokkeert de minifier seconden tot minuten) en vier adviezen (middel) waarbij onschuldig ogende invoer na het minifyen HTML wordt die scripts uitvoert: GHSA-rhj3-8v7v-9x9v (`noscript`/`noframes`/`noembed`), GHSA-8qm5-hj8f-2jcg (misvormde markup), GHSA-64vc-xmc6-68xc (`minifyURLs` maakt van een same-origin-URL een `javascript:`-link) en GHSA-w94h-pxwq-2r67 (`processScripts`). CRA minifiet enkel het eigen `public/index.html` (met o.a. `minifyCSS`, `minifyJS` en `minifyURLs` aan). Dat is vaste, zelfgeschreven HTML uit de repo, zonder invoer van bezoekers of derden. De minifier draait niet in productie en zit niet in de bundel.
- **Hoe zou een aanvaller dit gebruiken (concept):** alleen wie `public/index.html` zelf kan aanpassen (en dus al schrijfrechten op de repo heeft) kan HTML aanleveren die na het minifyen anders uitvalt dan bedoeld, of de build laten vastlopen. Voor bezoekers van de site is er vandaag geen aanvalspad.
- **Fix (aanbeveling):** er bestaat nog geen versie met een fix, dus een `resolutions`-regel helpt niet; niets aangepast. Meenemen in de overstap van CRA naar Vite (Vite gebruikt html-minifier-terser standaard niet), of zodra er een gepatchte release is die versie via `resolutions` vastzetten. Tot dan in `public/index.html` geen ge-escapete `</script>`- of `</noscript>`-varianten en geen `javascript:`-achtige URL's toevoegen.

### 31. [Info] Drie extra adviezen voor html-minifier-terser, aanvulling op bevinding 30 – AANBEVELING (run 31-12-2026)
- **Bestand:** `frontend/package.json` (`react-scripts 5.0.1` → `html-webpack-plugin 5` → `html-minifier-terser 6.1.0`)
- **Wat is het risico?** Naast de vijf adviezen uit bevinding 30 staan er nu nog drie open voor alle versies t/m 8.0.0, alle drie zonder gepatchte versie: GHSA-fqqw-8w82-9whr (hoog volgens de advisory: template-injectie via ge-escapete template-delimiters), GHSA-xj2w-hgmw-33h3 (middel: XSS via CSS- en JavaScript-escapes in attributen) en GHSA-xwg2-h89f-j6f4 (middel: de standaard `ignoreCustomFragments` kunnen tekst binnen scripts verkeerd behandelen). Ze zijn kort na de vijf eerste gepubliceerd en stonden nog niet in het rapport van de vorige run. Net als bij bevinding 30 minifiet de build alleen het eigen `public/index.html`, zonder invoer van bezoekers of derden. De minifier draait niet in productie.
- **Hoe zou een aanvaller dit gebruiken (concept):** alleen wie `public/index.html` zelf kan aanpassen (en dus al schrijfrechten op de repo heeft). Voor bezoekers is er geen aanvalspad.
- **Fix (aanbeveling):** zelfde als bevinding 30: niets aan te passen zolang er geen gepatchte release is; meenemen in de overstap van CRA naar Vite.

## Build- en testresultaten (na de fix)
- **Run 21-12-2026:** `py_compile` op `security_headers.py`: OK. De volledige app is deze run niet opnieuw gestart, alleen de gewijzigde middleware. `pip-audit`: dezelfde pakketten als in bevinding 12, plus `soupsieve 2.8.4` en `oauthlib 3.3.1` (aanbeveling: meenemen in dezelfde update).
- `python -m py_compile` op alle 131 gewijzigde Python-bestanden: OK.
- Importcheck `import server` (in een venv met `requirements.txt`, zonder de privé-pakketten `litellm` en `emergentintegrations`; die laatste is lokaal gestubd): OK op `main` en op de branch, telkens 790 routes.
- `ruff check backend/`: 2926 meldingen op `main` en 2926 op de branch. Er komen geen nieuwe meldingen bij.
- Lokale unit-checks (nep-database, geen netwerk):
  - middleware tenant-check: 10/10 scenario's OK;
  - `switch-user`: 8/8 OK;
  - `decode_access_token_raw`: 2/2 OK.
- `bash -n scripts/vdc_tunnel.sh`: OK.
- De bestaande pytest-suite (`backend/tests`) is **niet** uitgevoerd. Bijna alle tests praten met een live preview of productieserver, en dat is binnen deze pentest niet toegestaan. `test_zero_trust.py` heeft een MongoDB nodig.
- Frontend: niet gebouwd. Er zijn geen frontend-wijzigingen en er is geen lockfile. `npm audit` is gedaan op een tijdelijk gegenereerde lockfile buiten de repo.

## Wat nog bij jou ligt
1. **ROTEREN (verplicht, publieke repo):**
   - het wachtwoord van de systeembeheerder (`KYLo…monx`) en het Radioplayer-wachtwoord (hetzelfde wachtwoord);
   - de testaccount-wachtwoorden `8aP7…w-SM` en `cWqa…Aw3-`;
   - de S3 access/secret key (`DRC1…BJMZ` / `98FA…avCc`);
   - het SMTP-wachtwoord;
   - `JWT_SECRET`, plus een aparte `SECURITY_ENCRYPTION_KEY`, waarna opgeslagen geheimen opnieuw versleuteld worden;
   - beide VDC API-sleutels (`clar…f69w`, `clar…llFM`);
   - het Clara-integratietoken (`b905…d961`).
2. **Vóór je deze branch deployt:** in `backend/.env` het volgende zetten:
   - `VDC_TUNNEL_API_KEY` (nieuwe tunnelsleutel), anders start `vdc_tunnel.sh` niet;
   - `VDC_API_KEY` (wordt nu ook door `vdc_deploy.py` gebruikt);
   - optioneel `RADIOPLAYER_USERNAME` / `RADIOPLAYER_PASSWORD` (alleen nodig voor een lege database).

   Voor tests: `CLARA_TEST_ADMIN_PASSWORD`, `CLARA_TEST_USER_PASSWORD` en `CLARA_TEST_PRESENTER_PASSWORD`.
3. **Git-geschiedenis herschrijven** met `git filter-repo` of BFG, om de waarden en `backend/.env` uit alle commits te halen. Daarna force-pushen en GitHub Support vragen om cached views te verwijderen. Rotatie blijft nodig: forks en clones bestaan mogelijk al.
4. **Controleren in de logs:**
   - `audit_logs` / `permission_audit_logs` op `switch-user`-acties door sitebeheerders naar admins;
   - verzoeken met een `X-Main-Site-ID` van een site waar de gebruiker geen lid van is;
   - S3-toegang met de oude sleutel.
5. **Aanbevelingen:**
   - 9 (XSS-sanering + CSP);
   - 10 (beveiligde sites);
   - 11 (RDS force-refresh);
   - 12 (dependency-updates);
   - 13 (lege filter);
   - 14–20.
6. Overweeg om `memory/`, `test_reports/`, `test_result.md` en `backend_test_results.json` niet in een publieke repo te bewaren.
7. Aanbeveling: nieuwe `domutils`-adviezen (bevinding 26) meenemen in de overstap naar Vite.
8. Aanbeveling: `litellm` naar ≥ 1.96 brengen (bevinding 28); de eerstvolgende Pillow-release meenemen (bevinding 27).
- Aanbeveling (run 29-12-2026): het nieuwe webpack-dev-middleware-advies (GHSA-g84c-rxfj-3j2c) meenemen in de overstap van CRA/`react-scripts` naar Vite.
- Aanbeveling (run 30-12-2026): de nieuwe html-minifier-terser-adviezen (bevinding 30, nog zonder fix) meenemen in de overstap van CRA/`react-scripts` naar Vite.
- Aanbeveling (run 31-12-2026): de drie extra html-minifier-terser-adviezen (bevinding 31, nog zonder fix) meenemen in de overstap van CRA/`react-scripts` naar Vite.

---
⚠️ Niet mergen of deployen zonder akkoord van Yannick.
