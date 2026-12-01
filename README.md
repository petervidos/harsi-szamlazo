# Harsi Szülinapi Számlaszétosztója

Bill splitter for Harsi's birthday dinner at Pingrumba (2026-11-30). Everyone picks their name, taps what they ate and drank, and sees what to transfer to Vidi. Then they tap "Elutaltam".

Each person pays:
- their own items, plus the 13% service fee
- a 1/11 share of the common part (11 people): Harsi's dinner (1 sweet potato) and the cake-serving charge (both with the service fee), plus the 20 000 Ft cake + flowers gift (no service fee)

Petra bought the gift, so Vidi pays her the difference. Vidi covers the bottle of water himself.

## How it's built

- `public/`: static site. `data.js` holds the receipt, people, Harsi's items and payment details. `calc.js` does the arithmetic and is shared by browser and server.
- `netlify/functions/api.mjs`: the API (`/api/state`, `/api/person`, `/api/admin`). Data is stored in Netlify Blobs (store `harsi-szamla`), one record per person. The store is shared by Deploy Previews and production.
- Vidi's admin view is at `/#admin-<key>`. The default key is in `api.mjs`; set `ADMIN_KEY` on Netlify to change it.

## Deploy

Import the repo on Netlify. No build command is needed; `netlify.toml` sets everything up.

## The numbers

Receipt items come to 89 750 Ft, plus a 13% service fee (11 668 Ft), for 101 418 Ft. Adding the 20 000 Ft gift, everyone's totals together come to 121 417.50 Ft before rounding to whole forints.
