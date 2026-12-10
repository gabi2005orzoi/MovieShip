# MovieShip

Minimalist movie and TV series catalog and multi-server iframe player built with React 19, TypeScript, Vite, and Tailwind CSS, powered by Stremio's Cinemeta metadata API.

## Features

- **Movies & TV Series catalog** via Cinemeta (`v3-cinemeta.strem.io`) with `Movies` / `Series` browsing tabs, unified search (`All` / `Movies` / `Series` filters) synced with URL query params, request timeouts, deduplication, and 5-minute in-memory caching.
- **Season & Episode picker** for TV series (`/series/:id?s=&e=`) with `← Prev` / `Next episode →` navigation across seasons and automatic progress persistence (`localStorage`).
- **Multi-server playback** for both movies (`/embed/movie/{tmdb}`) and episodes (`/embed/tv/{tmdb}/{s}/{e}`) with persistent server preference (`localStorage`), load timeout hint, and one-click **Next server** switching.
- **Pop-up Shield (`sandbox`)** enabled by default per server (`allow-scripts allow-same-origin allow-forms allow-presentation`) to block pop-ups and top-level redirects.

## Configured Embed Servers

1. `EmbedWave` (`embedwave.cc`) — Built-in ad shield (TMDB Movies & TV)
2. `VidZee` (`player.vidzee.wtf`) — Clean player (TMDB Movies & TV)

> **Note:** Upstream third-party video hosts can still inject ads inside their own media layer. If a server refuses to play with Pop-up Shield enabled, pairing MovieShip with a browser content blocker such as **uBlock Origin** or **Brave Shields** gives the best protection.

## Scripts

```bash
npm run dev      # Start Vite dev server
npm run lint     # Run ESLint
npm run build    # Type-check (tsc -b) and build production bundle
npm run preview  # Preview production build locally
```
