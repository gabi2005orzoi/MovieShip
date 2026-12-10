import type { Episode, MediaType, Movie } from "../types/movie";

interface RawCinemetaVideo {
  id?: unknown;
  name?: unknown;
  title?: unknown;
  season?: unknown;
  episode?: unknown;
  number?: unknown;
  overview?: unknown;
  description?: unknown;
  thumbnail?: unknown;
  released?: unknown;
  firstAired?: unknown;
  rating?: unknown;
}

interface RawCinemetaMovie {
  id?: unknown;
  type?: unknown;
  name?: unknown;
  poster?: unknown;
  background?: unknown;
  releaseInfo?: unknown;
  year?: unknown;
  runtime?: unknown;
  imdbRating?: unknown;
  genres?: unknown;
  genre?: unknown;
  director?: unknown;
  cast?: unknown;
  moviedb_id?: unknown;
  description?: unknown;
  videos?: unknown;
}

interface CinemetaCatalogResponse {
  metas?: RawCinemetaMovie[];
}

interface CinemetaMetaResponse {
  meta?: RawCinemetaMovie;
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const CINEMETA_BASE = "https://v3-cinemeta.strem.io";
const REQUEST_TIMEOUT_MS = 12000;
const CACHE_TTL_MS = 5 * 60 * 1000;

const catalogCache = new Map<string, CacheEntry<Movie[]>>();
const metaCache = new Map<string, CacheEntry<Movie | null>>();

function toNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function toStringArray(value: unknown): string[] | undefined {
  if (Array.isArray(value)) {
    const items = value
      .map((item) => toNonEmptyString(item))
      .filter((item): item is string => Boolean(item));
    return items.length > 0 ? items : undefined;
  }
  const single = toNonEmptyString(value);
  return single ? [single] : undefined;
}

function normalizeRating(value: unknown): string | undefined {
  const raw =
    typeof value === "number" ? String(value) : toNonEmptyString(value);
  if (!raw || !/^\d+(\.\d+)?$/.test(raw)) {
    return undefined;
  }
  return Number(raw) > 0 ? raw : undefined;
}

function toPositiveInt(value: unknown): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") {
    return undefined;
  }
  if (typeof value === "string" && !value.trim()) {
    return undefined;
  }
  const coerced = Number(value);
  return Number.isInteger(coerced) && coerced > 0 ? coerced : undefined;
}

function toNonNegInt(value: unknown): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") {
    return undefined;
  }
  if (typeof value === "string" && !value.trim()) {
    return undefined;
  }
  const coerced = Number(value);
  return Number.isInteger(coerced) && coerced >= 0 ? coerced : undefined;
}

function normalizeReleaseInfo(
  releaseInfo: unknown,
  year: unknown,
): string | undefined {
  const direct = toNonEmptyString(releaseInfo);
  if (direct) {
    return direct;
  }
  if (typeof year === "number" && Number.isFinite(year) && year > 0) {
    return String(year);
  }
  return toNonEmptyString(year);
}

function normalizeEpisodes(rawVideos: unknown): Episode[] | undefined {
  if (!Array.isArray(rawVideos)) {
    return undefined;
  }

  const seen = new Set<string>();
  const parsed: Episode[] = [];

  for (const entry of rawVideos) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const v = entry as RawCinemetaVideo;
    const season = toNonNegInt(v.season);
    const episode = toPositiveInt(v.episode ?? v.number);
    if (season === undefined || episode === undefined) {
      continue;
    }

    const key = `${season}:${episode}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    parsed.push({
      id: toNonEmptyString(v.id) ?? key,
      season,
      episode,
      title:
        toNonEmptyString(v.name) ??
        toNonEmptyString(v.title) ??
        `Episode ${episode}`,
      overview: toNonEmptyString(v.overview) ?? toNonEmptyString(v.description),
      thumbnail: toNonEmptyString(v.thumbnail),
      released: toNonEmptyString(v.released) ?? toNonEmptyString(v.firstAired),
      rating: normalizeRating(v.rating),
    });
  }

  if (parsed.length === 0) {
    return undefined;
  }

  const hasRegularSeasons = parsed.some((ep) => ep.season >= 1);
  const filtered = hasRegularSeasons
    ? parsed.filter((ep) => ep.season >= 1)
    : parsed;

  filtered.sort((a, b) =>
    a.season !== b.season ? a.season - b.season : a.episode - b.episode,
  );

  return filtered;
}

function normalizeMovie(
  raw: RawCinemetaMovie | undefined,
  fallbackType: MediaType,
): Movie | null {
  if (!raw) {
    return null;
  }

  const id = toNonEmptyString(raw.id);
  const name = toNonEmptyString(raw.name);
  if (!id || !name) {
    return null;
  }

  const type: MediaType =
    raw.type === "series" || raw.type === "movie" ? raw.type : fallbackType;
  const genres = toStringArray(raw.genres) ?? toStringArray(raw.genre);

  return {
    id,
    type,
    name,
    poster: toNonEmptyString(raw.poster),
    background: toNonEmptyString(raw.background),
    releaseInfo: normalizeReleaseInfo(raw.releaseInfo, raw.year),
    runtime: toNonEmptyString(raw.runtime),
    imdbRating: normalizeRating(raw.imdbRating),
    genres,
    director: toStringArray(raw.director),
    cast: toStringArray(raw.cast),
    moviedb_id: toPositiveInt(raw.moviedb_id),
    description: toNonEmptyString(raw.description),
    episodes: type === "series" ? normalizeEpisodes(raw.videos) : undefined,
  };
}

async function fetchWithTimeout(
  url: string,
  signal?: AbortSignal,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const controller = new AbortController();
  let didTimeout = false;

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener("abort", onExternalAbort, { once: true });

  const timeoutId = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { signal: controller.signal });
  } catch (err) {
    if (didTimeout) {
      throw new Error("Request timed out. Please try again.", { cause: err });
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

async function fetchCatalog(
  url: string,
  type: MediaType,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<Movie[]> {
  if (!bypassCache) {
    const cached = catalogCache.get(url);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const response = await fetchWithTimeout(url, signal);
  if (!response.ok) {
    throw new Error(
      type === "series"
        ? "Failed to load series. Please try again."
        : "Failed to load movies. Please try again.",
    );
  }

  const data: CinemetaCatalogResponse = await response.json();
  const seenIds = new Set<string>();
  const items: Movie[] = [];

  for (const item of data.metas ?? []) {
    const normalized = normalizeMovie(item, type);
    if (normalized && !seenIds.has(normalized.id)) {
      seenIds.add(normalized.id);
      items.push(normalized);
    }
  }

  catalogCache.set(url, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data: items,
  });

  return items;
}

/** Fetches the top popular movies or series from Cinemeta. */
export async function getTopCatalog(
  type: MediaType,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<Movie[]> {
  return fetchCatalog(
    `${CINEMETA_BASE}/catalog/${type}/top.json`,
    type,
    signal,
    bypassCache,
  );
}

/** Searches movies or series by title using the Cinemeta catalog endpoint. */
export async function searchCatalog(
  query: string,
  type: MediaType,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<Movie[]> {
  const sanitized = query.trim().replace(/\//g, " ").trim();
  if (!sanitized) {
    return [];
  }

  const url = `${CINEMETA_BASE}/catalog/${type}/top/search=${encodeURIComponent(sanitized)}.json`;
  return fetchCatalog(url, type, signal, bypassCache);
}

/** Searches both movies and series in parallel. */
export async function searchAll(
  query: string,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<{ movies: Movie[]; series: Movie[] }> {
  const [moviesResult, seriesResult] = await Promise.allSettled([
    searchCatalog(query, "movie", signal, bypassCache),
    searchCatalog(query, "series", signal, bypassCache),
  ]);

  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  if (
    moviesResult.status === "rejected" &&
    seriesResult.status === "rejected"
  ) {
    throw moviesResult.reason;
  }

  return {
    movies: moviesResult.status === "fulfilled" ? moviesResult.value : [],
    series: seriesResult.status === "fulfilled" ? seriesResult.value : [],
  };
}

/** Fetches detailed movie or series metadata (including TMDB moviedb_id and episodes) by IMDb ID. */
export async function getMediaMeta(
  id: string,
  type: MediaType,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<Movie | null> {
  const trimmed = id.trim();
  if (!trimmed) {
    return null;
  }

  const url = `${CINEMETA_BASE}/meta/${type}/${encodeURIComponent(trimmed)}.json`;
  if (!bypassCache) {
    const cached = metaCache.get(url);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const response = await fetchWithTimeout(url, signal);
  if (response.status === 404) {
    metaCache.set(url, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: null,
    });
    return null;
  }

  if (!response.ok) {
    throw new Error(
      type === "series"
        ? "Failed to load series details. Please try again."
        : "Failed to load movie details. Please try again.",
    );
  }

  const data: CinemetaMetaResponse = await response.json();
  const normalized = normalizeMovie(data.meta, type);

  metaCache.set(url, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data: normalized,
  });

  return normalized;
}
