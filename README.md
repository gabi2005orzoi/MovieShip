# MovieShip

Minimalist movie catalog and multi-server iframe player built with React 19, TypeScript, Vite, and Tailwind CSS, powered by Stremio's Cinemeta metadata API.

## Features

- **Popular catalog & search** via Cinemeta (`v3-cinemeta.strem.io`) with URL query sync (`?q=`), request timeouts, deduplication, and 5-minute in-memory caching.
- **Multi-server playback** with automatic TMDB/IMDb ID selection, persistent server preference (`localStorage`), load timeout hint, and one-click **Next server** switching.
- **Pop-up Shield (`sandbox`)** enabled by default per server (`allow-scripts allow-same-origin allow-forms allow-presentation`) to block pop-ups and top-level redirects.

## Configured Embed Servers

1. `EmbedWave` (`embedwave.cc`) — Built-in ad shield (TMDB)
2. `VidZee` (`player.vidzee.wtf`) — Clean player (TMDB)

> **Note:** Upstream third-party video hosts can still inject ads inside their own media layer. If a server refuses to play with Pop-up Shield enabled, pairing MovieShip with a browser content blocker such as **uBlock Origin** or **Brave Shields** gives the best protection.

## Scripts

```bash
npm run dev      # Start Vite dev server
npm run lint     # Run ESLint
npm run build    # Type-check (tsc -b) and build production bundle
npm run preview  # Preview production build locally
```
