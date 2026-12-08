import type { Server } from "../types/movie";

function validTmdbId(id?: number): number | null {
  return typeof id === "number" && Number.isInteger(id) && id > 0 ? id : null;
}

export const SERVERS: Server[] = [
  {
    name: "EmbedWave",
    note: "Built-in ad shield",
    buildUrl: ({ tmdbId }) => {
      const tmdb = validTmdbId(tmdbId);
      return tmdb ? `https://embedwave.cc/embed/movie/${tmdb}` : null;
    },
  },
  {
    name: "VidZee",
    note: "Clean player",
    buildUrl: ({ tmdbId }) => {
      const tmdb = validTmdbId(tmdbId);
      return tmdb ? `https://player.vidzee.wtf/embed/movie/${tmdb}` : null;
    },
  },
];
