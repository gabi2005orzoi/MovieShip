import { useState } from "react";
import type { Episode } from "../types/movie";

interface EpisodeListProps {
  seasons: number[];
  activeSeason: number;
  activeEpisode: number;
  activeEpisodeObj: Episode | null;
  seasonEpisodes: Episode[];
  episodesBySeason: Map<number, Episode[]>;
  prevEpisode: Episode | null;
  nextEpisode: Episode | null;
  loading: boolean;
  onSelectSeason: (season: number) => void;
  onSelectEpisode: (season: number, episode: number) => void;
}

const AIR_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function formatAirDate(released?: string): string | null {
  if (!released) {
    return null;
  }
  const match = released.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return null;
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return Number.isNaN(date.getTime()) ? null : AIR_DATE_FORMATTER.format(date);
}

interface EpisodeRowProps {
  episode: Episode;
  isActive: boolean;
  onSelect: () => void;
}

function EpisodeRow({ episode, isActive, onSelect }: EpisodeRowProps) {
  const [failedThumbUrl, setFailedThumbUrl] = useState<string | null>(null);
  const showThumb = Boolean(
    episode.thumbnail && failedThumbUrl !== episode.thumbnail,
  );
  const airDate = formatAirDate(episode.released);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={isActive ? "true" : undefined}
      className={
        isActive
          ? "group flex w-full cursor-pointer items-start gap-3 border-l-2 border-l-yellow-400 bg-yellow-400/[0.07] p-3 text-left transition-colors sm:gap-4"
          : "group flex w-full cursor-pointer items-start gap-3 border-l-2 border-l-transparent p-3 text-left transition-colors hover:bg-neutral-900/70 sm:gap-4"
      }
    >
      <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-sm border border-neutral-800 bg-neutral-900 sm:w-44">
        {showThumb ? (
          <img
            src={episode.thumbnail}
            alt={episode.title}
            loading="lazy"
            decoding="async"
            onError={() => setFailedThumbUrl(episode.thumbnail ?? null)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-neutral-900 via-neutral-950 to-black text-neutral-500">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="h-4 w-4 text-neutral-600"
            >
              <path d="M8 5.14v14l11-7-11-7z" />
            </svg>
            <span className="text-[10px] font-semibold tracking-wide">
              S{episode.season} · E{episode.episode}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

        {isActive && (
          <span className="absolute left-1.5 top-1.5 rounded-sm bg-yellow-400 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-black">
            Playing
          </span>
        )}

        <div
          className={
            isActive
              ? "pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity"
              : "pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100"
          }
        >
          <span
            className={
              isActive
                ? "flex h-8 w-8 items-center justify-center rounded-full bg-yellow-400 text-black shadow-md"
                : "flex h-8 w-8 items-center justify-center rounded-full bg-black/80 text-white ring-1 ring-white/30"
            }
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="ml-0.5 h-3.5 w-3.5"
            >
              <path d="M8 5.14v14l11-7-11-7z" />
            </svg>
          </span>
        </div>

        <span className="absolute bottom-1.5 left-1.5 rounded-sm bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-200">
          E{episode.episode}
        </span>

        {isActive && (
          <span className="absolute inset-x-0 bottom-0 h-0.5 bg-yellow-400" />
        )}
      </div>

      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3
            className={
              isActive
                ? "line-clamp-1 text-sm font-medium text-yellow-300"
                : "line-clamp-1 text-sm font-medium text-neutral-100 transition-colors group-hover:text-white"
            }
          >
            {episode.episode}. {episode.title}
          </h3>

          {(episode.rating || airDate) && (
            <div className="flex shrink-0 items-center gap-2.5 text-[11px]">
              {episode.rating && (
                <span className="font-semibold text-yellow-400">
                  ★ {episode.rating}
                </span>
              )}
              {airDate && <span className="text-neutral-500">{airDate}</span>}
            </div>
          )}
        </div>

        {episode.overview ? (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-neutral-400">
            {episode.overview}
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-neutral-600">
            No synopsis available for this episode.
          </p>
        )}
      </div>
    </button>
  );
}

export function EpisodeList({
  seasons,
  activeSeason,
  activeEpisode,
  activeEpisodeObj,
  seasonEpisodes,
  episodesBySeason,
  prevEpisode,
  nextEpisode,
  loading,
  onSelectSeason,
  onSelectEpisode,
}: EpisodeListProps) {
  const activeAirDate = formatAirDate(activeEpisodeObj?.released);

  return (
    <section
      aria-label="Episodes"
      className="mt-5 overflow-hidden rounded-sm border border-neutral-800 bg-neutral-950"
    >
      <div className="border-b border-neutral-900 bg-black/40 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="rounded-sm bg-yellow-400 px-2 py-0.5 text-[11px] font-bold tracking-wide text-black">
              S{activeSeason} · E{activeEpisode}
            </span>
            {activeEpisodeObj?.title && (
              <span className="truncate text-sm font-semibold text-white">
                {activeEpisodeObj.title}
              </span>
            )}
            {activeEpisodeObj?.rating && (
              <span className="text-xs font-semibold text-yellow-400">
                ★ {activeEpisodeObj.rating}
              </span>
            )}
            {activeAirDate && (
              <span className="text-xs text-neutral-500">{activeAirDate}</span>
            )}
          </div>

          {(prevEpisode || nextEpisode) && (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={!prevEpisode}
                onClick={() =>
                  prevEpisode &&
                  onSelectEpisode(prevEpisode.season, prevEpisode.episode)
                }
                className="cursor-pointer rounded-sm border border-neutral-800 bg-black px-2.5 py-1 text-xs font-medium text-neutral-300 transition-colors hover:border-neutral-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Prev
              </button>
              <button
                type="button"
                disabled={!nextEpisode}
                onClick={() =>
                  nextEpisode &&
                  onSelectEpisode(nextEpisode.season, nextEpisode.episode)
                }
                className="cursor-pointer rounded-sm border border-yellow-400/50 bg-black px-2.5 py-1 text-xs font-medium text-yellow-300 transition-colors hover:border-yellow-400 hover:bg-yellow-400/10 disabled:cursor-not-allowed disabled:border-neutral-800 disabled:text-neutral-500 disabled:opacity-40"
              >
                Next Episode →
              </button>
            </div>
          )}
        </div>

        {activeEpisodeObj?.overview && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-neutral-400">
            {activeEpisodeObj.overview}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-900 px-4 py-2.5">
        <div className="flex items-baseline gap-2">
          <h2 className="text-sm font-semibold text-white">Episodes</h2>
          {!loading && seasonEpisodes.length > 0 && (
            <span className="text-xs text-neutral-500">
              {seasonEpisodes.length}{" "}
              {seasonEpisodes.length === 1 ? "episode" : "episodes"}
            </span>
          )}
        </div>

        {seasons.length > 0 && (
          <div className="relative">
            <select
              aria-label="Select season"
              value={activeSeason}
              onChange={(e) => onSelectSeason(Number(e.target.value))}
              className="cursor-pointer appearance-none rounded-sm border border-neutral-800 bg-black py-1.5 pl-3 pr-8 text-xs font-medium text-neutral-100 transition-colors hover:border-neutral-700 focus:border-yellow-400 focus:outline-none"
            >
              {seasons.map((seasonNum) => {
                const count = episodesBySeason.get(seasonNum)?.length ?? 0;
                const label =
                  seasonNum === 0 ? "Specials" : `Season ${seasonNum}`;
                return (
                  <option key={seasonNum} value={seasonNum}>
                    {label} ({count} ep)
                  </option>
                );
              })}
            </select>
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            >
              <path
                fillRule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        )}
      </div>

      {loading && seasonEpisodes.length === 0 ? (
        <div className="divide-y divide-neutral-900">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex items-start gap-3 p-3 sm:gap-4">
              <div className="aspect-video w-28 shrink-0 animate-pulse rounded-sm bg-neutral-900 sm:w-44" />
              <div className="flex flex-1 flex-col gap-2 py-1">
                <div className="h-4 w-1/3 animate-pulse rounded-sm bg-neutral-900" />
                <div className="h-3 w-full animate-pulse rounded-sm bg-neutral-900" />
                <div className="h-3 w-2/3 animate-pulse rounded-sm bg-neutral-900" />
              </div>
            </div>
          ))}
        </div>
      ) : seasonEpisodes.length > 0 ? (
        <div className="episode-scroll max-h-[34rem] divide-y divide-neutral-900 overflow-y-auto">
          {seasonEpisodes.map((ep) => (
            <EpisodeRow
              key={ep.id}
              episode={ep}
              isActive={
                ep.season === activeSeason && ep.episode === activeEpisode
              }
              onSelect={() => onSelectEpisode(ep.season, ep.episode)}
            />
          ))}
        </div>
      ) : (
        <p className="px-4 py-6 text-xs text-neutral-500">
          No episodes available for this series.
        </p>
      )}
    </section>
  );
}
