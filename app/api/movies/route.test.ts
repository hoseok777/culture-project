import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const KEY = "test-kobis-key";

type Handlers = {
  boxOffice: (targetDt: string) => unknown;
  movieInfo?: (movieCd: string) => unknown;
};

function stubKobis({ boxOffice, movieInfo }: Handlers) {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input));
    const body = url.pathname.endsWith("searchDailyBoxOfficeList.json")
      ? boxOffice(url.searchParams.get("targetDt") ?? "")
      : (movieInfo ?? (() => ({ movieInfoResult: { movieInfo: {} } })))(
          url.searchParams.get("movieCd") ?? ""
        );
    if (body instanceof Response) return body;
    return new Response(JSON.stringify(body), {
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function boxOffice(rows: { movieCd: string; movieNm: string; rank: string }[]) {
  return { boxOfficeResult: { dailyBoxOfficeList: rows } };
}

const rows = [
  { rank: "1", movieCd: "A", movieNm: "폭설", openDt: "2026-11-18", audiAcc: "270861" },
  { rank: "2", movieCd: "B", movieNm: "유 캔 씨 에브리씽", openDt: "2026-12-09", audiAcc: "5269" },
];

async function callRoute() {
  const { GET } = await import("@/app/api/movies/route");
  return GET();
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("KOBIS_API_KEY", KEY);
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-10T10:00:00+09:00") });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /api/movies", () => {
  test("서울 시간으로 어제 기준 박스오피스를 순위 순서로 상세정보와 함께 돌려준다", async () => {
    stubKobis({
      boxOffice: (dt) => boxOffice(dt === "20261209" ? rows : []),
      movieInfo: (cd) => ({
        movieInfoResult: {
          movieInfo: { movieCd: cd, showTm: cd === "A" ? "88" : "101", genres: [{ genreNm: "드라마" }] },
        },
      }),
    });

    const res = await callRoute();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.baseDate).toBe("2026-12-09");
    expect(body.movies.map((m: { title: string }) => m.title)).toEqual([
      "폭설",
      "유 캔 씨 에브리씽",
    ]);
    expect(body.movies[0]).toMatchObject({ rank: 1, runtimeMinutes: 88, genres: ["드라마"] });
  });

  test("서울 시간 자정 직후에도 서울 날짜로 어제를 센다", async () => {
    vi.setSystemTime(new Date("2026-12-10T00:30:00+09:00"));
    const fetchMock = stubKobis({ boxOffice: () => boxOffice(rows) });

    const body = await (await callRoute()).json();

    expect(body.baseDate).toBe("2026-12-09");
    const first = new URL(String(fetchMock.mock.calls[0][0]));
    expect(first.searchParams.get("targetDt")).toBe("20261209");
  });

  test("어제 집계가 아직 비어 있으면 그 전날 집계를 쓰고 기준일도 그 날짜다", async () => {
    stubKobis({ boxOffice: (dt) => boxOffice(dt === "20261208" ? rows : []) });

    const body = await (await callRoute()).json();

    expect(body.baseDate).toBe("2026-12-08");
    expect(body.movies).toHaveLength(2);
  });

  test("이틀 모두 비어 있으면 어제 기준 빈 목록이다", async () => {
    stubKobis({ boxOffice: () => boxOffice([]) });

    const body = await (await callRoute()).json();

    expect(body).toEqual({ baseDate: "2026-12-09", movies: [] });
  });

  test("상세정보를 못 가져온 영화도 박스오피스 정보만으로 보인다", async () => {
    stubKobis({
      boxOffice: () => boxOffice(rows),
      movieInfo: (cd) =>
        cd === "A"
          ? new Response("down", { status: 500 })
          : { movieInfoResult: { movieInfo: { movieCd: cd, showTm: "101" } } },
    });

    const body = await (await callRoute()).json();

    expect(body.movies).toHaveLength(2);
    expect(body.movies[0]).toMatchObject({ title: "폭설", genres: [] });
    expect(body.movies[0].runtimeMinutes).toBeUndefined();
    expect(body.movies[1].runtimeMinutes).toBe(101);
  });

  test("응답에 KOBIS 인증키가 들어 있지 않다", async () => {
    stubKobis({ boxOffice: () => boxOffice(rows) });

    expect(await (await callRoute()).text()).not.toContain(KEY);
  });

  test("박스오피스 요청이 실패하면 502이고 인증키나 원래 오류를 노출하지 않는다", async () => {
    stubKobis({
      boxOffice: () => ({ faultInfo: { message: "유효하지않은 키값입니다.", errorCode: "320010" } }),
    });

    const res = await callRoute();
    const text = await res.text();

    expect(res.status).toBe(502);
    expect(text).not.toContain(KEY);
    expect(text).not.toContain("320010");
  });
});
