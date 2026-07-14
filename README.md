# Stub — a custom URL shortener

A small, self-contained URL shortener you own end-to-end: your own short domain,
your own database, custom aliases, and click tracking. No third-party service
in the middle.

## How it works

- **`server.js`** — an Express app with three jobs:
  1. `POST /api/shorten` — takes a long URL (+ optional custom code), stores
     the mapping, returns a short URL.
  2. `GET /:code` — looks up the code and 302-redirects to the original URL,
     incrementing a click counter.
  3. `GET /api/links` / `DELETE /api/links/:code` — power the dashboard.
- **`public/index.html`** — a single-page dashboard for creating and managing
  links, no build step required.
- **`db.json`** — created automatically on first run. It's your "database":
  a flat file mapping `code -> { url, createdAt, clicks }`.

## Run it locally

```bash
npm install
npm start
```

Then open **http://localhost:3000**. Try shortening a link, then visiting
the short link to see the redirect and click count update.

## Put it on a real short domain

This is the part that makes it "yours" rather than someone else's bit.ly.

1. **Buy a short domain** (optional but the whole point of a *custom*
   shortener) — something like `rnd1.link` or `mysite.io` from any registrar.
2. **Deploy the app.** Any Node host works — pick whichever fits your stack:
   - [Render](https://render.com) — connect the repo, it detects `npm start`.
   - [Railway](https://railway.app) — same, zero-config for a basic Express app.
   - [Fly.io](https://fly.io) — `fly launch` in this folder.
   - A plain VPS (DigitalOcean, EC2, etc.) with `pm2` keeping `node server.js` alive.
3. **Point your domain's DNS** at the host (usually a CNAME or A record — the
   platform's dashboard will give you the exact record).
4. **Set the `BASE_URL` environment variable** on the host to your real
   domain, e.g. `BASE_URL=https://rnd1.link`. This is what gets used when
   building the `shortUrl` returned by the API — without it, links will be
   generated with `localhost` in them.

## Extending it

The current version is intentionally minimal so it's easy to adapt. Common
next steps, roughly in order of how often people need them:

- **Swap the JSON file for a real database.** Fine for personal or
  low-volume use, but a flat file will not hold up under concurrent writes
  at scale. Swap `loadDB`/`saveDB` in `server.js` for Postgres, SQLite, or
  Redis — the rest of the app doesn't need to change.
- **Expiring links.** Add an `expiresAt` field when creating a link, and
  check it in the `GET /:code` handler before redirecting.
- **Password-protected or one-time links.** Store a hash on the link and
  prompt for it (or invalidate after first use) before redirecting.
- **QR codes.** Generate one client-side from the short URL using a library
  like `qrcode` — handy for print/offline use of a link.
- **Auth on the dashboard.** Right now anyone who can reach `/` can create
  and delete links. Put it behind basic auth or your existing login system
  if it'll be internet-facing.
- **Rate limiting.** Add `express-rate-limit` on `POST /api/shorten` to stop
  abuse if the dashboard is public.

## API reference

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/api/shorten` | `{ "url": "...", "customCode": "optional" }` | `{ code, shortUrl }` |
| GET | `/api/links` | — | array of link objects |
| DELETE | `/api/links/:code` | — | 204 on success |
| GET | `/:code` | — | 302 redirect to the original URL |
