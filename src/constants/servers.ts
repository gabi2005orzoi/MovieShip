import type { Server } from "../types/movie";

function validPositiveInt(value?: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

export const SERVERS: Server[] = [
  {
    name: "EmbedWave",
    note: "Built-in ad shield",
    buildUrl: ({ type, tmdbId, season, episode }) => {
      const tmdb = validPositiveInt(tmdbId);
      if (!tmdb) {
        return null;
      }
      if (type === "series") {
        const s = validPositiveInt(season);
        const e = validPositiveInt(episode);
        return s && e
          ? `https://embedwave.cc/embed/tv/${tmdb}/${s}/${e}`
          : null;
      }
      return `https://embedwave.cc/embed/movie/${tmdb}`;
    },
  },
  {
    name: "VidZee",
    note: "Clean player",
    buildUrl: ({ type, tmdbId, season, episode }) => {
      const tmdb = validPositiveInt(tmdbId);
      if (!tmdb) {
        return null;
      }
      if (type === "series") {
        const s = validPositiveInt(season);
        const e = validPositiveInt(episode);
        return s && e
          ? `https://player.vidzee.wtf/embed/tv/${tmdb}/${s}/${e}`
          : null;
      }
      return `https://player.vidzee.wtf/embed/movie/${tmdb}`;
    },
  },
];
