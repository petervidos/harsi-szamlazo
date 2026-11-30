# Harsi Szülinapi Számlázója

Bill splitter for Harsi's birthday dinner at Pingrumba (2026-11-30). Everyone picks their name, ticks what they ate and drank, and sees what they owe. That includes the 13% service fee, a 1/12 share of Harsi's food and drinks, the water and cake-serving charge, and the 20 000 Ft cake + flowers gift that Petra bought. Then they mark the transfer as done.

## How it's built

- `public/`: static site (`index.html`, `app.js`). `data.js` holds the receipt, people and payment details. `calc.js` does the arithmetic and is shared by browser and server.
- `netlify/functions/api.mjs`: the API (`/api/state`, `/api/person`, `/api/admin`). Data is stored in Netlify Blobs (store `harsi-szamla`), with one record per person plus an `admin` record.
- Vidi's admin view is at `/#admin-<key>`. The default key is in `api.mjs`. To change it, set the `ADMIN_KEY` environment variable on Netlify and redeploy.

## Deploy

Import the repo on Netlify. No build command is needed: `netlify.toml` sets the publish and functions folders, and Netlify installs `@netlify/blobs` from `package.json`.

## The numbers

Receipt items come to 89 750 Ft, plus a 13% service fee (11 668 Ft), for 101 418 Ft. Adding the 20 000 Ft gift, everyone's totals together come to 121 417.50 Ft before rounding to whole forints.
