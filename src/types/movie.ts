export interface Movie {
  id: string;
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
}

export interface ServerIds {
  imdbId: string;
  tmdbId?: number;
}

export interface Server {
  name: string;
  note?: string;
  buildUrl: (ids: ServerIds) => string | null;
}
