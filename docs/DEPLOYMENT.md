# Deploying NQT PrepVerse

The app has three parts:
- a static React build,
- a Node/Express API,
- a MySQL 8 database.

The simplest setup is **one Node process** that serves both the API and the built client from the same origin. The client always calls a relative `/api`, so it needs no extra configuration.

## 1. Database
Use any managed MySQL 8 service, or your own server.
1. Create a database and a user that only has rights on that database:
   ```sql
   CREATE DATABASE nqt_prepverse CHARACTER SET utf8mb4;
   CREATE USER 'nqt_app'@'%' IDENTIFIED BY '<strong password>';
   GRANT ALL ON nqt_prepverse.* TO 'nqt_app'@'%';
   ```
2. Turn on TLS: set `DB_SSL=true`. The server certificate is then verified against Node's trusted CAs. If your provider uses its own CA, also set `DB_SSL_CA=/path/to/ca.pem`.

## 2. Build
```bash
cd client && npm ci && npm run build      # → client/dist
cd ../server && npm ci && npm run build   # → server/dist
```

## 3. Configure `server/.env`
| Variable | Production value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | The port your host expects |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Your database |
| `DB_SSL` | `true` for any database reached over a network |
| `JWT_SECRET` | A long random string, at least 32 characters. The server refuses to start without one. |
| `CLIENT_DIST` | `../client/dist` to serve the client from this server |
| `CLIENT_ORIGIN` | Only needed if the client is hosted on a different origin (CORS) |
| `TRUST_PROXY` | `1` behind one reverse proxy or load balancer, so rate limiting sees real client IPs |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin account, created by the seed |
| `JUDGE0_URL`, `JUDGE0_KEY` | Optional: a Judge0 sandbox for running Java and C/C++. Never point this at anything you don't isolate. |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 4. Migrate, seed, start
```bash
cd server
npm run migrate     # applies db/migrations/*.sql once each
npm run seed        # loads /content and creates the admin; safe to re-run
npm start           # node dist/index.js
```
Check that it's up: `GET /api/health` should return `{ "ok": true }`.

Re-running the seed after a deploy updates the original content. It **never overwrites anything an admin created or edited** in the CMS (rows with `source = 'admin'`).

## What the server sets up for you
- **Security headers** from helmet, including a Content Security Policy:
  - Scripts may load only from the site itself and `cdn.jsdelivr.net`, which hosts Pyodide, the in-browser Python runtime.
  - WebAssembly is allowed only for Pyodide.
- **Caching:**
  - Hashed files under `/assets` are cached for a year.
  - `index.html` is always revalidated, so a new deploy shows up immediately.
- **SPA routing:** any non-API GET request returns `index.html`, so deep links like `/learn/dsa/stacks` work.

## Hosting the client separately (optional)
To put `client/dist` on a static host or CDN:
1. Proxy `/api/*` from the static host to the API, so requests stay same-origin.
2. Rewrite every other path to `index.html`.
3. Leave `CLIENT_DIST` unset on the API.

## Checklist
- [ ] `JWT_SECRET` is long and random, and differs from development.
- [ ] Database traffic uses TLS (`DB_SSL=true`), and the app user is limited to one database.
- [ ] HTTPS is enforced at the proxy or host.
- [ ] `TRUST_PROXY` matches your proxy setup.
- [ ] The admin password is strong. Change it after the first login if it was shared.
- [ ] Backups are enabled on the database.
