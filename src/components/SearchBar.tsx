import { useState, type FormEvent } from "react";

interface SearchBarProps {
  initialQuery: string;
  loading: boolean;
  onSearch: (query: string) => void;
  onClear?: () => void;
}

export function SearchBar({
  initialQuery,
  loading,
  onSearch,
  onClear,
}: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      onSearch(trimmed);
    } else if (initialQuery) {
      onClear?.();
    }
  }

  function handleClear() {
    setQuery("");
    onClear?.();
  }

  const canSubmit = Boolean(query.trim()) || Boolean(initialQuery);

  return (
    <form onSubmit={handleSubmit} aria-busy={loading} className="flex w-full gap-2">
      <div className="relative flex-1">
        <input
          type="text"
          placeholder="Search movies & series..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search movies and series"
          className="w-full rounded-sm border border-neutral-800 bg-neutral-950 px-3 py-2 pr-8 text-sm text-neutral-100 placeholder-neutral-500 transition-colors focus:border-yellow-400 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer px-1 text-xs text-neutral-500 hover:text-yellow-400"
          >
            ✕
          </button>
        )}
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="cursor-pointer rounded-sm bg-yellow-400 px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Search
      </button>
    </form>
  );
}
