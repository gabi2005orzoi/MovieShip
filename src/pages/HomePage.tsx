import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { MediaType, Movie } from "../types/movie";
import { getTopCatalog, searchAll } from "../services/cinemeta";
import { Navbar } from "../components/Navbar";
import { SearchBar } from "../components/SearchBar";
import { MovieCard } from "../components/MovieCard";

type SearchFilter = "all" | MediaType;

interface CatalogState {
  forKey: string | null;
  forRetry: number;
  movies: Movie[];
  series: Movie[];
  error: string;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

function interleaveResults(movies: Movie[], series: Movie[]): Movie[] {
  const mixed: Movie[] = [];
  const maxLen = Math.max(movies.length, series.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (i < movies.length) {
      mixed.push(movies[i]);
    }
    if (i < series.length) {
      mixed.push(series[i]);
    }
  }
  return mixed;
}

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSearch = searchParams.get("q")?.trim() ?? "";
  const rawType = searchParams.get("type");

  const browseType: MediaType = rawType === "series" ? "series" : "movie";
  const searchFilter: SearchFilter =
    rawType === "movie" || rawType === "series" ? rawType : "all";

  const [retryCount, setRetryCount] = useState(0);
  const [catalog, setCatalog] = useState<CatalogState>({
    forKey: null,
    forRetry: 0,
    movies: [],
    series: [],
    error: "",
  });

  const fetchKey = activeSearch ? `search:${activeSearch}` : `top:${browseType}`;

  useEffect(() => {
    if (activeSearch) {
      document.title = `“${activeSearch}” — MovieShip`;
    } else if (browseType === "series") {
      document.title = "Series — MovieShip";
    } else {
      document.title = "MovieShip";
    }
  }, [activeSearch, browseType]);

  useEffect(() => {
    const controller = new AbortController();
    const bypassCache = retryCount > 0;

    if (activeSearch) {
      searchAll(activeSearch, controller.signal, bypassCache)
        .then(({ movies, series }) => {
          setCatalog({
            forKey: fetchKey,
            forRetry: retryCount,
            movies,
            series,
            error: "",
          });
        })
        .catch((err) => {
          if (!isAbortError(err)) {
            setCatalog({
              forKey: fetchKey,
              forRetry: retryCount,
              movies: [],
              series: [],
              error: err instanceof Error ? err.message : "An error occurred",
            });
          }
        });
    } else {
      getTopCatalog(browseType, controller.signal, bypassCache)
        .then((results) => {
          setCatalog({
            forKey: fetchKey,
            forRetry: retryCount,
            movies: browseType === "movie" ? results : [],
            series: browseType === "series" ? results : [],
            error: "",
          });
        })
        .catch((err) => {
          if (!isAbortError(err)) {
            setCatalog({
              forKey: fetchKey,
              forRetry: retryCount,
              movies: [],
              series: [],
              error: err instanceof Error ? err.message : "An error occurred",
            });
          }
        });
    }

    return () => controller.abort();
  }, [fetchKey, activeSearch, browseType, retryCount]);

  const loading =
    catalog.forKey !== fetchKey || catalog.forRetry !== retryCount;
  const error = loading ? "" : catalog.error;

  const displayedItems = activeSearch
    ? searchFilter === "movie"
      ? catalog.movies
      : searchFilter === "series"
        ? catalog.series
        : interleaveResults(catalog.movies, catalog.series)
    : browseType === "series"
      ? catalog.series
      : catalog.movies;

  const totalSearchCount = catalog.movies.length + catalog.series.length;

  function handleSearch(query: string) {
    setSearchParams({ q: query });
  }

  function handleClear() {
    if (activeSearch) {
      setSearchParams(rawType === "series" ? { type: "series" } : {});
    }
  }

  function handleBrowseTypeChange(type: MediaType) {
    setSearchParams(type === "series" ? { type: "series" } : {});
  }

  function handleSearchFilterChange(filter: SearchFilter) {
    if (filter === "all") {
      setSearchParams({ q: activeSearch });
    } else {
      setSearchParams({ q: activeSearch, type: filter });
    }
  }

  const emptyMessage = activeSearch
    ? searchFilter === "movie"
      ? `No movies matched “${activeSearch}”.`
      : searchFilter === "series"
        ? `No series matched “${activeSearch}”.`
        : `No movies or series matched “${activeSearch}”.`
    : browseType === "series"
      ? "No series available."
      : "No movies available.";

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
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-900 pb-3">
          <div className="flex items-baseline gap-3">
            <h1 className="text-base font-semibold text-white">
              {activeSearch ? (
                <>
                  Results for{" "}
                  <span className="text-yellow-400">“{activeSearch}”</span>
                </>
              ) : browseType === "series" ? (
                "Popular Series"
              ) : (
                "Popular Movies"
              )}
            </h1>
            {!loading && displayedItems.length > 0 && (
              <span className="text-xs text-neutral-500">
                {displayedItems.length}{" "}
                {displayedItems.length === 1 ? "title" : "titles"}
              </span>
            )}
          </div>

          {activeSearch ? (
            <div
              role="tablist"
              aria-label="Filter search results"
              className="inline-flex items-center gap-1 rounded-sm border border-neutral-800 bg-neutral-950 p-0.5"
            >
              {(
                [
                  {
                    key: "all",
                    label: loading ? "All" : `All (${totalSearchCount})`,
                  },
                  {
                    key: "movie",
                    label: loading
                      ? "Movies"
                      : `Movies (${catalog.movies.length})`,
                  },
                  {
                    key: "series",
                    label: loading
                      ? "Series"
                      : `Series (${catalog.series.length})`,
                  },
                ] as const
              ).map((tab) => {
                const isActive = searchFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSearchFilterChange(tab.key)}
                    className={
                      isActive
                        ? "cursor-pointer rounded-sm bg-yellow-400 px-2.5 py-1 text-xs font-semibold text-black"
                        : "cursor-pointer rounded-sm px-2.5 py-1 text-xs font-medium text-neutral-400 transition-colors hover:text-white"
                    }
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              role="tablist"
              aria-label="Catalog type"
              className="inline-flex items-center gap-1 rounded-sm border border-neutral-800 bg-neutral-950 p-0.5"
            >
              {(
                [
                  { key: "movie", label: "Movies" },
                  { key: "series", label: "Series" },
                ] as const
              ).map((tab) => {
                const isActive = browseType === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleBrowseTypeChange(tab.key)}
                    className={
                      isActive
                        ? "cursor-pointer rounded-sm bg-yellow-400 px-3 py-1 text-xs font-semibold text-black"
                        : "cursor-pointer rounded-sm px-3 py-1 text-xs font-medium text-neutral-400 transition-colors hover:text-white"
                    }
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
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
        ) : displayedItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {displayedItems.map((item) => (
              <MovieCard
                key={`${item.type}:${item.id}`}
                movie={item}
                showTypeBadge={Boolean(activeSearch) && searchFilter === "all"}
              />
            ))}
          </div>
        ) : !error ? (
          <div className="py-20 text-center text-sm text-neutral-500">
            {emptyMessage}
          </div>
        ) : null}
      </main>
    </div>
  );
}
