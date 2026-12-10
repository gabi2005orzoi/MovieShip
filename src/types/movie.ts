export type MediaType = "movie" | "series";

export interface Episode {
  id: string;
  season: number;
  episode: number;
  title: string;
  overview?: string;
  thumbnail?: string;
  released?: string;
  rating?: string;
}

export interface Movie {
  id: string;
  type: MediaType;
  name: string;
  poster?: string;
  background?: string;
  releaseInfo?: string;
  runtime?: string;
  imdbRating?: string;
  genres?: string[];
  director?: string[];
  cast?: string[];
  moviedb_id?: number;
  description?: string;
  episodes?: Episode[];
}

export type MediaItem = Movie;

export interface ServerIds {
  type: MediaType;
  imdbId: string;
  tmdbId?: number;
  season?: number;
  episode?: number;
}

export interface Server {
  name: string;
  note?: string;
  buildUrl: (ids: ServerIds) => string | null;
}
