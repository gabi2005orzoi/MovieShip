import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { Movie } from "../types/movie";
import { SERVERS } from "../constants/servers";
import { getMovieMeta } from "../services/cinemeta";
import { Navbar } from "../components/Navbar";

interface MovieLocationState {
  movie?: Movie;
  from?: string;
}

interface MetaState {
  forId: string | null;
  forRetry: number;
  movie: Movie | null;
  error: string;
}

const PREFERRED_SERVER_KEY = "movieship:preferred-server";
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

export function MoviePage() {
  const { id = "" } = useParams<{ id: string }>();
  const location = useLocation();
  const locationState = location.state as MovieLocationState | null;
  const backTarget = locationState?.from ?? "/";

  const [retryCount, setRetryCount] = useState(0);
  const [metaState, setMetaState] = useState<MetaState>({
    forId: null,
    forRetry: 0,
    movie: null,
    error: "",
  });
  const [selectedServer, setSelectedServer] = useState<{
    forId: string;
    name: string;
  } | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [timedOutKey, setTimedOutKey] = useState<string | null>(null);
  const [sandboxDisabledFor, setSandboxDisabledFor] = useState<string | null>(
    null,
  );
  const [failedPosterUrl, setFailedPosterUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      return;
    }

    const controller = new AbortController();
    const bypassCache = retryCount > 0;

    getMovieMeta(id, controller.signal, bypassCache)
      .then((meta) => {
        setMetaState({
          forId: id,
          forRetry: retryCount,
          movie: meta,
          error: meta ? "" : "Movie not found.",
        });
      })
      .catch((err) => {
        if (!isAbortError(err)) {
          setMetaState({
            forId: id,
            forRetry: retryCount,
            movie: null,
            error:
              err instanceof Error ? err.message : "Failed to load movie.",
          });
        }
      });

    return () => controller.abort();
  }, [id, retryCount]);

  const metaLoading =
    Boolean(id) &&
    (metaState.forId !== id || metaState.forRetry !== retryCount);
  const resolvedMeta = metaState.forId === id ? metaState.movie : null;
  const movie = resolvedMeta ?? locationState?.movie ?? null;
  const metaError = metaLoading ? "" : metaState.error;
  const sourcesLoading = metaLoading && !movie?.moviedb_id;

  useEffect(() => {
    document.title = movie?.name ? `${movie.name} — MovieShip` : "MovieShip";
  }, [movie?.name]);

  const availableServers = SERVERS.map((server) => ({
    name: server.name,
    note: server.note,
    url: server.buildUrl({
      imdbId: id,
      tmdbId: movie?.moviedb_id,
    }),
  })).filter(
    (item): item is { name: string; note: string | undefined; url: string } =>
      Boolean(item.url),
  );

  const selectedServerName =
    selectedServer?.forId === id ? selectedServer.name : readPreferredServer();
  const activeServer =
    availableServers.find((s) => s.name === selectedServerName) ??
    availableServers[0];
  const embedUrl = activeServer?.url ?? "";

  const sandboxScopeKey = activeServer ? `${id}:${activeServer.name}` : "";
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
    setSelectedServer({ forId: id, name });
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

  const showPoster = Boolean(movie?.poster && failedPosterUrl !== movie.poster);
  const metaParts = [
    movie?.releaseInfo,
    movie?.runtime,
    movie?.genres?.slice(0, 3).join(" / "),
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-black text-neutral-100">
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
              {metaError || "Movie not found."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {metaError && metaError !== "Movie not found." && (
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
                Browse movies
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

              <div className="relative aspect-video w-full overflow-hidden border border-neutral-800 bg-neutral-950">
                {showSpinner && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/60">
                    <span className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 border-t-yellow-400" />
                  </div>
                )}

                {!sourcesLoading && availableServers.length === 0 ? (
                  <div className="flex h-full w-full items-center justify-center px-4 text-center text-sm text-neutral-400">
                    No streaming sources available for this title.
                  </div>
                ) : (
                  !sourcesLoading &&
                  embedUrl && (
                    <iframe
                      key={playerKey}
                      src={embedUrl}
                      title={movie?.name ?? id}
                      onLoad={() => setLoadedKey(playerKey)}
                      className="h-full w-full border-0"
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

            <section
              aria-label="Movie details"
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
                          Director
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
