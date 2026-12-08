# Test Credentials

Passwords are never stored in the repo. The tests read them from the environment:
`CLARA_TEST_ADMIN_PASSWORD` (System Administrator) and `CLARA_TEST_PRESENTER_PASSWORD`
(eddy.thijs@grk.fm). Keep them in a local, untracked env file.

## System Administrator
- Email: admkoodh@koodh.com
- Password: ***
- 2FA (TOTP) is MANDATORY. Generate the current code with: `python3 /app/backend/scripts/totp_code.py admkoodh@koodh.com`
  (script reads `totp_secret` from MongoDB `users` and prints `pyotp.TOTP(secret).now()`; recreate if /tmp was wiped:
  load MONGO_URL/DB_NAME from /app/backend/.env, find user by email, print pyotp.TOTP(user['totp_secret']).now()).
- Each TOTP code can be used only ONCE (replay protection) — wait for the next 30s window for a second login.

## Network Admin (Test Account)
- Email: yannick.gijbels@koodh.com
- Password: UNKNOWN — 'test' no longer works (verified iteration 189/190). Use the System Administrator account for tests.
- 2FA enabled — generate code the same way: `python3 /tmp/totp.py yannick.gijbels@koodh.com`

## Geo allow-list (default: Belgium only)
- Preview tests run from the US. Both accounts above have a temporary geo exception (country US, 7 days — if expired, extend `ends_at` in db.geo_exceptions,
  collection `geo_exceptions`, reason "Geautomatiseerde tests (preview-omgeving)"). Without it, login returns 403 GEO_BLOCKED.
