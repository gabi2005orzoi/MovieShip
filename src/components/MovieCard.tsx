import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { Movie } from "../types/movie";

interface MovieCardProps {
  movie: Movie;
}

export function MovieCard({ movie }: MovieCardProps) {
  const location = useLocation();
  const [failedPosterUrl, setFailedPosterUrl] = useState<string | null>(null);
  const showPoster = Boolean(movie.poster && failedPosterUrl !== movie.poster);
  const from = `${location.pathname}${location.search}`;

  return (
    <Link
      to={`/movie/${encodeURIComponent(movie.id)}`}
      state={{ movie, from }}
      className="group flex flex-col gap-2 text-left focus:outline-none"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-sm border border-neutral-800 bg-neutral-950 transition-colors group-hover:border-yellow-400 group-focus-visible:border-yellow-400">
        {showPoster ? (
          <img
            src={movie.poster}
            alt={movie.name}
            loading="lazy"
            decoding="async"
            onError={() => setFailedPosterUrl(movie.poster ?? null)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-neutral-600">
            No poster
          </div>
        )}

        {movie.imdbRating && (
          <span className="absolute right-1.5 top-1.5 rounded-sm bg-black/85 px-1.5 py-0.5 text-[11px] font-semibold text-yellow-400">
            ★ {movie.imdbRating}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-0.5">
        <div className="line-clamp-1 text-sm font-medium text-neutral-100 transition-colors group-hover:text-yellow-400">
          {movie.name}
        </div>
        {movie.releaseInfo && (
          <div className="text-xs text-neutral-500">{movie.releaseInfo}</div>
        )}
      </div>
    </Link>
  );
}
