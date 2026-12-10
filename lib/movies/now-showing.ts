import { shiftDateKey, todayInSeoul } from "@/lib/events/date";
import { fetchDailyBoxOffice, fetchMovieInfo } from "@/lib/movies/kobis-api";
import { toNowShowingMovie, type NowShowing, type NowShowingMovie } from "@/lib/movies/movie";

// KOBIS counts once a day; refetch hourly so a late count still shows up.
const TTL_MS = 60 * 60 * 1000;

let cache: { yesterday: string; loadedAt: number; value: NowShowing } | null = null;
let inflight: { yesterday: string; promise: Promise<NowShowing> } | null = null;

async function load(key: string, yesterday: string): Promise<NowShowing> {
  // Yesterday's count can still be empty early in the morning.
  let baseDate = yesterday;
  let rows = await fetchDailyBoxOffice(key, baseDate);
  if (rows.length === 0) {
    const dayBefore = shiftDateKey(yesterday, -1);
    const earlier = await fetchDailyBoxOffice(key, dayBefore);
    if (earlier.length > 0) [baseDate, rows] = [dayBefore, earlier];
  }

  const movies = await Promise.all(
    rows.map(async (row) => {
      const info = row.movieCd
        ? await fetchMovieInfo(key, row.movieCd).catch(() => undefined)
        : undefined;
      return toNowShowingMovie(row, info);
    })
  );
  return {
    baseDate,
    movies: movies
      .filter((m): m is NowShowingMovie => m !== null)
      .sort((a, b) => a.rank - b.rank),
  };
}

/** Server only: reads the KOBIS key from the environment. */
export async function nowShowing(): Promise<NowShowing> {
  const key = process.env.KOBIS_API_KEY;
  if (!key) throw new Error("KOBIS_API_KEY is not set");

  const yesterday = shiftDateKey(todayInSeoul(), -1);
  if (cache?.yesterday === yesterday && Date.now() - cache.loadedAt < TTL_MS) {
    return cache.value;
  }
  if (inflight?.yesterday !== yesterday) {
    const promise = load(key, yesterday)
      .then((value) => {
        cache = { yesterday, loadedAt: Date.now(), value };
        return value;
      })
      .finally(() => {
        if (inflight?.promise === promise) inflight = null;
      });
    inflight = { yesterday, promise };
  }
  return inflight.promise;
}
