import type { BoxOfficeRow, MovieInfo } from "@/lib/movies/movie";

const BASE_URL = "https://www.kobis.or.kr/kobisopenapi/webservice/rest";
// 공통코드 0105000000(지역)에서 서울시 코드
const SEOUL_WIDE_AREA_CD = "0105001";

type Fault = { faultInfo?: { message?: string; errorCode?: string } };

async function getJson<T>(url: URL, fetchImpl: typeof fetch): Promise<T> {
  const res = await fetchImpl(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`KOBIS HTTP ${res.status}`);
  const body = (await res.json()) as T & Fault;
  if (body.faultInfo) throw new Error(`KOBIS ${body.faultInfo.errorCode ?? "fault"}`);
  return body;
}

/** Seoul daily box office (at most 10 rows) for a past YYYY-MM-DD. */
export async function fetchDailyBoxOffice(
  key: string,
  date: string,
  fetchImpl: typeof fetch = fetch
): Promise<BoxOfficeRow[]> {
  const url = new URL(`${BASE_URL}/boxoffice/searchDailyBoxOfficeList.json`);
  url.searchParams.set("key", key);
  url.searchParams.set("targetDt", date.replaceAll("-", ""));
  url.searchParams.set("wideAreaCd", SEOUL_WIDE_AREA_CD);
  const body = await getJson<{ boxOfficeResult?: { dailyBoxOfficeList?: BoxOfficeRow[] } }>(
    url,
    fetchImpl
  );
  return body.boxOfficeResult?.dailyBoxOfficeList ?? [];
}

export async function fetchMovieInfo(
  key: string,
  movieCd: string,
  fetchImpl: typeof fetch = fetch
): Promise<MovieInfo> {
  const url = new URL(`${BASE_URL}/movie/searchMovieInfo.json`);
  url.searchParams.set("key", key);
  url.searchParams.set("movieCd", movieCd);
  const body = await getJson<{ movieInfoResult?: { movieInfo?: MovieInfo } }>(url, fetchImpl);
  return body.movieInfoResult?.movieInfo ?? {};
}
