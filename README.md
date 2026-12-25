# Greenthumb Abbey (`greenthumbabbey.com`)

Single source of truth for the live static website at `https://greenthumbabbey.com/`, served via GitHub Pages from the `main` branch (`burntthumbworks-dev/greenthumbabbey.com`).

This is the public portfolio, mods, and odd-projects lane of Burnt Thumb Works. Paid and client work lives at `https://burntthumbworks.com/`.

**Creator Attribution:** His Grace The Duke of Errol, The Dude of Greenthumb Abbey

## Pages

- `index.html` — Home / front page
- `projects.html` — Projects catalog
- `mods.html` — Mods hub (`ck2-mods.html`, `rimworld-mods.html`, `zomboid-mods.html`)
- `home-lab.html` — Home Lab projects
- `abbey-commons/` — The Abbey Commons pixel courtyard, resident shelves, Abbey Wall & Guestbook (synced from `burntthumbworks-dev/abbey-commons`)
- `open-library/` — Abbey Reading Room / Open Library static app
- `404.html`, `robots.txt`, `sitemap.xml`, `llms.txt`, `_headers`, `CNAME`

## Local preview

No build step or dependencies required. From this folder:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080/`.

## Workflow & publishing

- Pushing or merging to `main` deploys directly to `https://greenthumbabbey.com/` via GitHub Pages.
- Stage changes on a branch first and get Director review before merging to `main`.
- Keep this repo public-safe only: no `.env` files, secrets, internal ops scripts, or real personal names.
