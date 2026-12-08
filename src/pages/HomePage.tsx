import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Movie } from "../types/movie";
import { getTopMovies, searchMovie } from "../services/cinemeta";
import { Navbar } from "../components/Navbar";
import { SearchBar } from "../components/SearchBar";
import { MovieCard } from "../components/MovieCard";

interface CatalogState {
  forQuery: string | null;
  forRetry: number;
  movies: Movie[];
  error: string;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSearch = searchParams.get("q")?.trim() ?? "";
  const [retryCount, setRetryCount] = useState(0);

  const [catalog, setCatalog] = useState<CatalogState>({
    forQuery: null,
    forRetry: 0,
    movies: [],
    error: "",
  });

  useEffect(() => {
    document.title = activeSearch ? `“${activeSearch}” — MovieShip` : "MovieShip";
  }, [activeSearch]);

  useEffect(() => {
    const controller = new AbortController();
    const bypassCache = retryCount > 0;
    const request = activeSearch
      ? searchMovie(activeSearch, controller.signal, bypassCache)
      : getTopMovies(controller.signal, bypassCache);

    request
      .then((results) => {
        setCatalog({
          forQuery: activeSearch,
          forRetry: retryCount,
          movies: results,
          error: "",
        });
      })
      .catch((err) => {
        if (!isAbortError(err)) {
          setCatalog({
            forQuery: activeSearch,
            forRetry: retryCount,
            movies: [],
            error: err instanceof Error ? err.message : "An error occurred",
          });
        }
      });

    return () => controller.abort();
  }, [activeSearch, retryCount]);

  const loading =
    catalog.forQuery !== activeSearch || catalog.forRetry !== retryCount;
  const movies = catalog.movies;
  const error = loading ? "" : catalog.error;

  function handleSearch(query: string) {
    setSearchParams({ q: query });
  }

  function handleClear() {
    if (activeSearch) {
      setSearchParams({});
    }
  }

  return (
    <div className="min-h-screen bg-black text-neutral-100">
      <Navbar
        rightSlot={
          <div className="w-full sm:w-80">
            <SearchBar
              key={activeSearch}
              initialQuery={activeSearch}
              loading={loading}
              onSearch={handleSearch}
              onClear={handleClear}
            />
          </div>
        }
      />

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-5 flex items-baseline justify-between border-b border-neutral-900 pb-3">
          <h1 className="text-base font-semibold text-white">
            {activeSearch ? (
              <>
                Results for{" "}
                <span className="text-yellow-400">“{activeSearch}”</span>
              </>
            ) : (
              "Popular Movies"
            )}
          </h1>
          {!loading && movies.length > 0 && (
            <span className="text-xs text-neutral-500">
              {movies.length} {movies.length === 1 ? "title" : "titles"}
            </span>
          )}
        </div>

        {error && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-yellow-400/40 bg-neutral-950 px-4 py-3 text-sm text-yellow-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="cursor-pointer rounded-sm bg-yellow-400 px-3 py-1 text-xs font-semibold text-black transition-colors hover:bg-yellow-300"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="flex flex-col gap-2">
                <div className="aspect-[2/3] w-full animate-pulse rounded-sm bg-neutral-900" />
                <div className="h-3.5 w-3/4 animate-pulse rounded-sm bg-neutral-900" />
                <div className="h-3 w-1/4 animate-pulse rounded-sm bg-neutral-900" />
              </div>
            ))}
          </div>
        ) : movies.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {movies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </div>
        ) : !error ? (
          <div className="py-20 text-center text-sm text-neutral-500">
            {activeSearch
              ? `No titles matched “${activeSearch}”.`
              : "No movies available."}
          </div>
        ) : null}
      </main>
    </div>
  );
}
