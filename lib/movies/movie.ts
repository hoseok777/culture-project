import { shiftDateKey } from "@/lib/events/date";

/** A row of KOBIS searchDailyBoxOfficeList, limited to the fields we use. */
export type BoxOfficeRow = {
  rank?: string;
  movieCd?: string;
  movieNm?: string;
  openDt?: string;
  audiAcc?: string;
};

/** KOBIS searchMovieInfo `movieInfo`, limited to the fields we use. */
export type MovieInfo = {
  movieCd?: string;
  showTm?: string;
  genres?: { genreNm?: string }[];
  directors?: { peopleNm?: string }[];
  audits?: { watchGradeNm?: string }[];
};

export type NowShowingMovie = {
  id: string;
  rank: number;
  title: string;
  /** YYYY-MM-DD */
  openDate?: string;
  audienceTotal?: number;
  genres: string[];
  runtimeMinutes?: number;
  watchGrade?: string;
  directors: string[];
};

export type NowShowing = {
  /** YYYY-MM-DD the box office was counted for */
  baseDate: string;
  movies: NowShowingMovie[];
};

// The box office only covers past days; a far date could list movies that already closed.
const NOW_SHOWING_DAYS = 7;

export const CHAINS = [
  { name: "CGV", url: "https://cgv.co.kr/cnm/movieBook" },
  { name: "롯데시네마", url: "https://www.lottecinema.co.kr/NLCHS/Ticketing" },
  { name: "메가박스", url: "https://www.megabox.co.kr/booking" },
];

function text(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function count(value: string | undefined): number | undefined {
  const n = Number(text(value));
  return Number.isFinite(n) && text(value) ? n : undefined;
}

function names<T>(items: T[] | undefined, pick: (item: T) => string | undefined): string[] {
  return (items ?? []).map((item) => text(pick(item))).filter((v): v is string => !!v);
}

export function toNowShowingMovie(row: BoxOfficeRow, info?: MovieInfo): NowShowingMovie | null {
  const id = text(row.movieCd);
  const title = text(row.movieNm);
  if (!id || !title) return null;

  return {
    id,
    rank: Number(row.rank),
    title,
    openDate: text(row.openDt),
    audienceTotal: count(row.audiAcc),
    genres: names(info?.genres, (g) => g.genreNm),
    runtimeMinutes: count(info?.showTm),
    watchGrade: names(info?.audits, (a) => a.watchGradeNm)[0],
    directors: names(info?.directors, (d) => d.peopleNm),
  };
}

/** Now-showing movies are shown from today through today + 6 days. */
export function showsNowShowing(date: string, today: string): boolean {
  return today <= date && date <= shiftDateKey(today, NOW_SHOWING_DAYS - 1);
}
