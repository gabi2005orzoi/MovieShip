import type { Movie } from "../types/movie";

interface RawCinemetaMovie {
  id?: unknown;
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
const CINEMETA_CATALOG_URL = `${CINEMETA_BASE}/catalog/movie/top`;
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
    typeof value === "number"
      ? String(value)
      : toNonEmptyString(value);
  if (!raw || !/^\d+(\.\d+)?$/.test(raw)) {
    return undefined;
  }
  return Number(raw) > 0 ? raw : undefined;
}

function normalizeTmdbId(value: unknown): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") {
    return undefined;
  }
  const coerced = Number(value);
  return Number.isInteger(coerced) && coerced > 0 ? coerced : undefined;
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

function normalizeMovie(raw: RawCinemetaMovie | undefined): Movie | null {
  if (!raw) {
    return null;
  }

  const id = toNonEmptyString(raw.id);
  const name = toNonEmptyString(raw.name);
  if (!id || !name) {
    return null;
  }

  const genres = toStringArray(raw.genres) ?? toStringArray(raw.genre);

  return {
    id,
    name,
    poster: toNonEmptyString(raw.poster),
    background: toNonEmptyString(raw.background),
    releaseInfo: normalizeReleaseInfo(raw.releaseInfo, raw.year),
    runtime: toNonEmptyString(raw.runtime),
    imdbRating: normalizeRating(raw.imdbRating),
    genres,
    director: toStringArray(raw.director),
    cast: toStringArray(raw.cast),
    moviedb_id: normalizeTmdbId(raw.moviedb_id),
    description: toNonEmptyString(raw.description),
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
    throw new Error("Failed to load movies. Please try again.");
  }

  const data: CinemetaCatalogResponse = await response.json();
  const seenIds = new Set<string>();
  const movies: Movie[] = [];

  for (const item of data.metas ?? []) {
    const normalized = normalizeMovie(item);
    if (normalized && !seenIds.has(normalized.id)) {
      seenIds.add(normalized.id);
      movies.push(normalized);
    }
  }

  catalogCache.set(url, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data: movies,
  });

  return movies;
}

/** Fetches the top popular movies from Cinemeta. */
export async function getTopMovies(
  signal?: AbortSignal,
  bypassCache = false,
): Promise<Movie[]> {
  return fetchCatalog(`${CINEMETA_CATALOG_URL}.json`, signal, bypassCache);
}

/** Searches movies by title using the Cinemeta catalog endpoint. */
export async function searchMovie(
  query: string,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<Movie[]> {
  const sanitized = query.trim().replace(/\//g, " ").trim();
  if (!sanitized) {
    return [];
  }

  const url = `${CINEMETA_CATALOG_URL}/search=${encodeURIComponent(sanitized)}.json`;
  return fetchCatalog(url, signal, bypassCache);
}

/** Fetches detailed movie metadata (including TMDB moviedb_id) by IMDb ID. */
export async function getMovieMeta(
  id: string,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<Movie | null> {
  const trimmed = id.trim();
  if (!trimmed) {
    return null;
  }

  const url = `${CINEMETA_BASE}/meta/movie/${encodeURIComponent(trimmed)}.json`;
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
    throw new Error("Failed to load movie details. Please try again.");
  }

  const data: CinemetaMetaResponse = await response.json();
  const normalized = normalizeMovie(data.meta);

  metaCache.set(url, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data: normalized,
  });

  return normalized;
}
