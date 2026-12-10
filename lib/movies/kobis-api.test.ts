import { describe, expect, test, vi } from "vitest";

import { fetchDailyBoxOffice, fetchMovieInfo } from "@/lib/movies/kobis-api";

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("KOBIS 서울 일별 박스오피스", () => {
  test("고른 날짜의 서울 지역 박스오피스를 받아온다", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      response({
        boxOfficeResult: {
          showRange: "20261209~20261209",
          dailyBoxOfficeList: [{ rank: "1", movieCd: "1", movieNm: "폭설" }],
        },
      })
    );

    const rows = await fetchDailyBoxOffice("KEY", "2026-12-09", fetchImpl);

    expect(rows).toEqual([{ rank: "1", movieCd: "1", movieNm: "폭설" }]);
    const url = new URL(String(fetchImpl.mock.calls[0][0]));
    expect(url.origin + url.pathname).toBe(
      "https://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json"
    );
    expect(url.searchParams.get("key")).toBe("KEY");
    expect(url.searchParams.get("targetDt")).toBe("20261209");
    // 공통코드 0105000000에서 서울시는 0105001 (2026-12-10 확인)
    expect(url.searchParams.get("wideAreaCd")).toBe("0105001");
  });

  test("집계가 아직 없으면 빈 목록이다", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      response({ boxOfficeResult: { dailyBoxOfficeList: [] } })
    );
    await expect(fetchDailyBoxOffice("KEY", "2026-12-10", fetchImpl)).resolves.toEqual([]);
  });

  test("키 오류 같은 실패 응답이면 예외를 던진다", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      response({ faultInfo: { message: "유효하지않은 키값입니다.", errorCode: "320010" } })
    );
    await expect(fetchDailyBoxOffice("KEY", "2026-12-09", fetchImpl)).rejects.toThrow(
      "320010"
    );
  });

  test("HTTP 오류면 예외를 던진다", async () => {
    const fetchImpl = vi.fn(async () => new Response("down", { status: 500 }));
    await expect(fetchDailyBoxOffice("KEY", "2026-12-09", fetchImpl)).rejects.toThrow("500");
  });
});

describe("KOBIS 영화 상세정보", () => {
  test("영화 코드로 상세정보를 받아온다", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      response({ movieInfoResult: { movieInfo: { movieCd: "1", showTm: "88" } } })
    );

    await expect(fetchMovieInfo("KEY", "1", fetchImpl)).resolves.toEqual({
      movieCd: "1",
      showTm: "88",
    });
    const url = new URL(String(fetchImpl.mock.calls[0][0]));
    expect(url.pathname).toBe("/kobisopenapi/webservice/rest/movie/searchMovieInfo.json");
    expect(url.searchParams.get("movieCd")).toBe("1");
  });

  test("실패 응답이면 예외를 던진다", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      response({ faultInfo: { message: "x", errorCode: "320011" } })
    );
    await expect(fetchMovieInfo("KEY", "1", fetchImpl)).rejects.toThrow("320011");
  });
});
