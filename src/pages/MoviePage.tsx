import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import type { Episode, MediaType, Movie } from "../types/movie";
import { SERVERS } from "../constants/servers";
import { getMediaMeta } from "../services/cinemeta";
import { Navbar } from "../components/Navbar";
import { EpisodeList } from "../components/EpisodeList";

interface MoviePageProps {
  mediaType: MediaType;
}

interface MovieLocationState {
  movie?: Movie;
  from?: string;
}

interface MetaState {
  forId: string | null;
  forType: MediaType | null;
  forRetry: number;
  movie: Movie | null;
  error: string;
}

interface SeriesProgress {
  season: number;
  episode: number;
}

const PREFERRED_SERVER_KEY = "movieship:preferred-server";
const SERIES_PROGRESS_PREFIX = "movieship:progress:";
const PLAYER_TIMEOUT_MS = 10000;

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

function readPreferredServer(): string | null {
  try {
    return window.localStorage.getItem(PREFERRED_SERVER_KEY);
  } catch {
    return null;
  }
}

function savePreferredServer(name: string): void {
  try {
    window.localStorage.setItem(PREFERRED_SERVER_KEY, name);
  } catch {
    // Ignore storage errors (e.g., private mode or restricted environments).
  }
}

function readSeriesProgress(id: string): SeriesProgress | null {
  try {
    const raw = window.localStorage.getItem(`${SERIES_PROGRESS_PREFIX}${id}`);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    const { season, episode } = parsed as Partial<SeriesProgress>;
    if (
      typeof season === "number" &&
      Number.isInteger(season) &&
      season > 0 &&
      typeof episode === "number" &&
      Number.isInteger(episode) &&
      episode > 0
    ) {
      return { season, episode };
    }
    return null;
  } catch {
    return null;
  }
}

function saveSeriesProgress(id: string, season: number, episode: number): void {
  try {
    window.localStorage.setItem(
      `${SERIES_PROGRESS_PREFIX}${id}`,
      JSON.stringify({ season, episode }),
    );
  } catch {
    // Ignore storage errors.
  }
}

function parsePositiveIntParam(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value.trim())) {
    return undefined;
  }
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function MoviePage({ mediaType }: MoviePageProps) {
  const { id = "" } = useParams<{ id: string }>();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const locationState = location.state as MovieLocationState | null;
  const backTarget = locationState?.from ?? "/";

  const [retryCount, setRetryCount] = useState(0);
  const [metaState, setMetaState] = useState<MetaState>({
    forId: null,
    forType: null,
    forRetry: 0,
    movie: null,
    error: "",
  });
  const [selectedServer, setSelectedServer] = useState<{
    forKey: string;
    name: string;
  } | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [timedOutKey, setTimedOutKey] = useState<string | null>(null);
  const [sandboxDisabledFor, setSandboxDisabledFor] = useState<string | null>(
    null,
  );
  const [failedPosterUrl, setFailedPosterUrl] = useState<string | null>(null);

  const notFoundMessage =
    mediaType === "series" ? "Series not found." : "Movie not found.";

  useEffect(() => {
    if (!id) {
      return;
    }

    const controller = new AbortController();
    const bypassCache = retryCount > 0;

    getMediaMeta(id, mediaType, controller.signal, bypassCache)
      .then((meta) => {
        setMetaState({
          forId: id,
          forType: mediaType,
          forRetry: retryCount,
          movie: meta,
          error: meta ? "" : notFoundMessage,
        });
      })
      .catch((err) => {
        if (!isAbortError(err)) {
          setMetaState({
            forId: id,
            forType: mediaType,
            forRetry: retryCount,
            movie: null,
            error:
              err instanceof Error
                ? err.message
                : mediaType === "series"
                  ? "Failed to load series."
                  : "Failed to load movie.",
          });
        }
      });

    return () => controller.abort();
  }, [id, mediaType, retryCount, notFoundMessage]);

  const metaLoading =
    Boolean(id) &&
    (metaState.forId !== id ||
      metaState.forType !== mediaType ||
      metaState.forRetry !== retryCount);
  const resolvedMeta =
    metaState.forId === id && metaState.forType === mediaType
      ? metaState.movie
      : null;
  const previewMovie =
    locationState?.movie &&
    locationState.movie.id === id &&
    locationState.movie.type === mediaType
      ? locationState.movie
      : null;
  const movie = resolvedMeta ?? previewMovie;
  const metaError = metaLoading ? "" : metaState.error;
  const sourcesLoading = metaLoading && !movie?.moviedb_id;

  const episodes = movie?.episodes ?? [];
  const episodesBySeason = new Map<number, Episode[]>();
  const seasons: number[] = [];

  if (mediaType === "series") {
    for (const ep of episodes) {
      let list = episodesBySeason.get(ep.season);
      if (!list) {
        list = [];
        episodesBySeason.set(ep.season, list);
        seasons.push(ep.season);
      }
      list.push(ep);
    }
  }

  const urlSeason = parsePositiveIntParam(searchParams.get("s"));
  const urlEpisode = parsePositiveIntParam(searchParams.get("e"));
  const savedProgress =
    mediaType === "series" && id ? readSeriesProgress(id) : null;

  const requestedSeason =
    urlSeason ?? savedProgress?.season ?? seasons[0] ?? 1;
  const activeSeason =
    seasons.length > 0
      ? seasons.includes(requestedSeason)
        ? requestedSeason
        : seasons[0]
      : requestedSeason;

  const seasonEpisodes = episodesBySeason.get(activeSeason) ?? [];
  const requestedEpisode =
    urlEpisode ??
    (savedProgress && savedProgress.season === activeSeason
      ? savedProgress.episode
      : undefined) ??
    seasonEpisodes[0]?.episode ??
    1;
  const activeEpisodeObj =
    seasonEpisodes.find((ep) => ep.episode === requestedEpisode) ??
    seasonEpisodes[0] ??
    null;
  const activeEpisode = activeEpisodeObj?.episode ?? requestedEpisode;

  const currentEpisodeIndex =
    mediaType === "series"
      ? episodes.findIndex(
          (ep) => ep.season === activeSeason && ep.episode === activeEpisode,
        )
      : -1;
  const prevEpisode =
    currentEpisodeIndex > 0 ? episodes[currentEpisodeIndex - 1] : null;
  const nextEpisode =
    currentEpisodeIndex >= 0 && currentEpisodeIndex < episodes.length - 1
      ? episodes[currentEpisodeIndex + 1]
      : null;

  useEffect(() => {
    if (!movie?.name) {
      document.title = "MovieShip";
    } else if (mediaType === "series") {
      document.title = `${movie.name} S${activeSeason}E${activeEpisode} — MovieShip`;
    } else {
      document.title = `${movie.name} — MovieShip`;
    }
  }, [movie?.name, mediaType, activeSeason, activeEpisode]);

  const availableServers = SERVERS.map((server) => ({
    name: server.name,
    note: server.note,
    url: server.buildUrl({
      type: mediaType,
      imdbId: id,
      tmdbId: movie?.moviedb_id,
      season: mediaType === "series" ? activeSeason : undefined,
      episode: mediaType === "series" ? activeEpisode : undefined,
    }),
  })).filter(
    (item): item is { name: string; note: string | undefined; url: string } =>
      Boolean(item.url),
  );

  const serverScopeKey = `${mediaType}:${id}`;
  const selectedServerName =
    selectedServer?.forKey === serverScopeKey
      ? selectedServer.name
      : readPreferredServer();
  const activeServer =
    availableServers.find((s) => s.name === selectedServerName) ??
    availableServers[0];
  const embedUrl = activeServer?.url ?? "";

  const sandboxScopeKey = activeServer
    ? `${mediaType}:${id}:${activeServer.name}`
    : "";
  const sandboxEnabled = sandboxDisabledFor !== sandboxScopeKey;

  const playerKey = embedUrl
    ? `${embedUrl}-${sandboxEnabled ? "sb" : "nosb"}`
    : "";
  const isPlayerLoading = Boolean(playerKey) && loadedKey !== playerKey;
  const isPlayerTimedOut =
    Boolean(playerKey) &&
    timedOutKey === playerKey &&
    loadedKey !== playerKey;
  const showSpinner = sourcesLoading || (isPlayerLoading && !isPlayerTimedOut);

  useEffect(() => {
    if (sourcesLoading || !playerKey || loadedKey === playerKey) {
      return;
    }

    const timeoutId = setTimeout(() => {
      setTimedOutKey(playerKey);
    }, PLAYER_TIMEOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [playerKey, loadedKey, sourcesLoading]);

  function handleSelectServer(name: string) {
    setSelectedServer({ forKey: serverScopeKey, name });
    savePreferredServer(name);
  }

  function handleNextServer() {
    if (availableServers.length < 2) {
      return;
    }
    const currentIndex = availableServers.findIndex(
      (s) => s.name === activeServer?.name,
    );
    const nextIndex =
      currentIndex >= 0 ? (currentIndex + 1) % availableServers.length : 0;
    handleSelectServer(availableServers[nextIndex].name);
  }

  function selectEpisode(season: number, episode: number) {
    if (id) {
      saveSeriesProgress(id, season, episode);
    }
    setSearchParams(
      { s: String(season), e: String(episode) },
      { replace: true, state: location.state },
    );
  }

  function handleSelectSeason(seasonNum: number) {
    const firstEp = episodesBySeason.get(seasonNum)?.[0]?.episode ?? 1;
    selectEpisode(seasonNum, firstEp);
  }

  const showPoster = Boolean(movie?.poster && failedPosterUrl !== movie.poster);
  const seasonCountLabel =
    mediaType === "series" && seasons.length > 0
      ? `${seasons.length} ${seasons.length === 1 ? "Season" : "Seasons"}`
      : undefined;
  const metaParts = [
    movie?.releaseInfo,
    seasonCountLabel,
    movie?.runtime,
    movie?.genres?.slice(0, 3).join(" / "),
  ].filter(Boolean);

  return (
    <div className="min-h-screen overflow-x-hidden bg-black text-neutral-100">
      <Navbar
        rightSlot={
          <Link
            to={backTarget}
            className="text-sm font-medium text-neutral-400 transition-colors hover:text-yellow-400"
          >
            ← Back
          </Link>
        }
      />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
        {!movie && !metaLoading ? (
          <div className="rounded-sm border border-neutral-800 bg-neutral-950 px-6 py-12 text-center">
            <p className="mb-4 text-sm text-neutral-300">
              {metaError || notFoundMessage}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {metaError && metaError !== notFoundMessage && (
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="cursor-pointer rounded-sm border border-neutral-700 bg-black px-4 py-2 text-xs font-semibold text-neutral-200 transition-colors hover:border-yellow-400 hover:text-yellow-400"
                >
                  Retry
                </button>
              )}
              <Link
                to="/"
                className="inline-block rounded-sm bg-yellow-400 px-4 py-2 text-xs font-semibold text-black hover:bg-yellow-300"
              >
                Browse catalog
              </Link>
            </div>
          </div>
        ) : (
          <>
            {movie && metaError && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-yellow-400/40 bg-neutral-950 px-4 py-2.5 text-xs text-yellow-300">
                <span>{metaError} Showing cached preview details.</span>
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="cursor-pointer rounded-sm bg-yellow-400 px-2.5 py-1 text-xs font-semibold text-black transition-colors hover:bg-yellow-300"
                >
                  Retry
                </button>
              </div>
            )}

            <section aria-label="Video player">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-sm border border-b-0 border-neutral-800 bg-neutral-950 px-3 py-2">
                <div className="flex flex-wrap items-center gap-1">
                  {sourcesLoading ? (
                    <span className="px-2 py-1 text-xs text-neutral-500">
                      Loading sources…
                    </span>
                  ) : availableServers.length > 0 ? (
                    availableServers.map((server) => {
                      const isActive = server.name === activeServer?.name;
                      return (
                        <button
                          key={server.name}
                          type="button"
                          onClick={() => handleSelectServer(server.name)}
                          className={
                            isActive
                              ? "cursor-pointer rounded-sm bg-yellow-400 px-2.5 py-1 text-xs font-semibold text-black"
                              : "cursor-pointer rounded-sm px-2.5 py-1 text-xs font-medium text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-white"
                          }
                        >
                          {server.name}
                        </button>
                      );
                    })
                  ) : (
                    <span className="px-2 py-1 text-xs text-neutral-500">
                      No sources
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSandboxDisabledFor(
                      sandboxEnabled ? sandboxScopeKey : null,
                    )
                  }
                  aria-pressed={sandboxEnabled}
                  disabled={!activeServer}
                  title="Blocks pop-up windows and tab redirects from the embedded player. Turn off only if a server refuses to play."
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-neutral-800 bg-black px-2.5 py-1 text-[11px] font-medium text-neutral-300 transition-colors hover:border-neutral-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span
                    className={
                      sandboxEnabled
                        ? "h-1.5 w-1.5 rounded-full bg-yellow-400"
                        : "h-1.5 w-1.5 rounded-full bg-neutral-600"
                    }
                  />
                  Pop-up Shield {sandboxEnabled ? "On" : "Off"}
                </button>
              </div>

              {!sourcesLoading && activeServer && !sandboxEnabled && (
                <div className="border-x border-neutral-800 bg-yellow-400/10 px-3 py-1.5 text-[11px] text-yellow-300">
                  Pop-up Shield is off for {activeServer.name}. Upstream players
                  may open pop-up tabs unless blocked by your browser or ad
                  blocker.
                </div>
              )}

              <div
                className={
                  !sourcesLoading && activeServer
                    ? "relative w-full overflow-hidden border border-neutral-800 bg-neutral-950 pt-[56.25%]"
                    : "relative w-full overflow-hidden rounded-b-sm border border-neutral-800 bg-neutral-950 pt-[56.25%]"
                }
              >
                {showSpinner && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/60">
                    <span className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 border-t-yellow-400" />
                  </div>
                )}

                {!sourcesLoading && availableServers.length === 0 ? (
                  <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-neutral-400">
                    No streaming sources available for this title.
                  </div>
                ) : (
                  !sourcesLoading &&
                  embedUrl && (
                    <iframe
                      key={playerKey}
                      src={embedUrl}
                      title={
                        mediaType === "series"
                          ? `${movie?.name ?? id} S${activeSeason}E${activeEpisode}`
                          : (movie?.name ?? id)
                      }
                      width="100%"
                      height="100%"
                      onLoad={() => setLoadedKey(playerKey)}
                      className="absolute inset-0 block h-full w-full max-h-full max-w-full border-0"
                      allowFullScreen
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture; accelerometer; gyroscope"
                      referrerPolicy="no-referrer"
                      sandbox={
                        sandboxEnabled
                          ? "allow-scripts allow-same-origin allow-forms allow-presentation"
                          : undefined
                      }
                    />
                  )
                )}
              </div>

              {!sourcesLoading && activeServer && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-sm border border-t-0 border-neutral-800 bg-neutral-950 px-3 py-2 text-xs">
                  {isPlayerTimedOut ? (
                    <span className="text-yellow-300">
                      Taking longer than usual? Try another server or toggle
                      Pop-up Shield.
                    </span>
                  ) : (
                    <span className="text-neutral-400">
                      <span className="font-medium text-neutral-200">
                        {activeServer.name}
                      </span>
                      {activeServer.note ? ` · ${activeServer.note}` : ""}
                      {mediaType === "series"
                        ? ` · S${activeSeason}E${activeEpisode}`
                        : ""}
                    </span>
                  )}

                  {availableServers.length > 1 && (
                    <button
                      type="button"
                      onClick={handleNextServer}
                      className="cursor-pointer font-medium text-neutral-300 transition-colors hover:text-yellow-400"
                    >
                      Next server →
                    </button>
                  )}
                </div>
              )}
            </section>

            {mediaType === "series" && (
              <EpisodeList
                seasons={seasons}
                activeSeason={activeSeason}
                activeEpisode={activeEpisode}
                activeEpisodeObj={activeEpisodeObj}
                seasonEpisodes={seasonEpisodes}
                episodesBySeason={episodesBySeason}
                prevEpisode={prevEpisode}
                nextEpisode={nextEpisode}
                loading={metaLoading}
                onSelectSeason={handleSelectSeason}
                onSelectEpisode={selectEpisode}
              />
            )}

            <section
              aria-label={
                mediaType === "series" ? "Series details" : "Movie details"
              }
              className="mt-8 grid items-start gap-6 sm:grid-cols-[150px_1fr]"
            >
              {showPoster && (
                <img
                  src={movie?.poster}
                  alt={movie?.name ?? ""}
                  decoding="async"
                  onError={() => setFailedPosterUrl(movie?.poster ?? null)}
                  className="hidden aspect-[2/3] w-full rounded-sm border border-neutral-800 bg-neutral-950 object-cover sm:block"
                />
              )}

              <div className={!showPoster ? "sm:col-span-2" : undefined}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {movie?.name ?? ""}
                  </h1>
                  {movie?.imdbRating && (
                    <span className="text-sm font-semibold text-yellow-400">
                      ★ {movie.imdbRating}
                    </span>
                  )}
                </div>

                {metaParts.length > 0 && (
                  <p className="mt-1.5 text-sm text-neutral-400">
                    {metaParts.join(" · ")}
                  </p>
                )}

                {movie?.description && (
                  <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-300">
                    {movie.description}
                  </p>
                )}

                {Boolean(movie?.director?.length || movie?.cast?.length) && (
                  <dl className="mt-5 grid gap-2 border-t border-neutral-900 pt-4 text-xs">
                    {Boolean(movie?.director?.length) && (
                      <div className="flex gap-3">
                        <dt className="w-16 shrink-0 text-neutral-500">
                          {mediaType === "series" ? "Creator" : "Director"}
                        </dt>
                        <dd className="text-neutral-200">
                          {movie?.director?.join(", ")}
                        </dd>
                      </div>
                    )}
                    {Boolean(movie?.cast?.length) && (
                      <div className="flex gap-3">
                        <dt className="w-16 shrink-0 text-neutral-500">Cast</dt>
                        <dd className="text-neutral-200">
                          {movie?.cast?.slice(0, 5).join(", ")}
                        </dd>
                      </div>
                    )}
                  </dl>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
