import { describe, expect, test } from "vitest";

import { shiftDateKey } from "@/lib/events/date";
import {
  CHAINS,
  showsNowShowing,
  toNowShowingMovie,
  type BoxOfficeRow,
  type MovieInfo,
} from "@/lib/movies/movie";

// Shapes taken from a real KOBIS response on 2026-12-10.
const boxOfficeRow: BoxOfficeRow = {
  rank: "1",
  movieCd: "20247221",
  movieNm: "폭설",
  openDt: "2026-11-18",
  audiAcc: "270861",
};

const movieInfo: MovieInfo = {
  movieCd: "20247221",
  showTm: "88",
  genres: [{ genreNm: "미스터리" }, { genreNm: "드라마" }],
  directors: [{ peopleNm: "박선우" }, { peopleNm: "홍의정" }],
  audits: [{ watchGradeNm: "15세이상관람가" }],
};

describe("박스오피스 행을 현재 상영작으로 바꾸기", () => {
  test("박스오피스와 상세정보의 미리보기 항목을 옮긴다", () => {
    expect(toNowShowingMovie(boxOfficeRow, movieInfo)).toEqual({
      id: "20247221",
      rank: 1,
      title: "폭설",
      openDate: "2026-11-18",
      audienceTotal: 270861,
      genres: ["미스터리", "드라마"],
      runtimeMinutes: 88,
      watchGrade: "15세이상관람가",
      directors: ["박선우", "홍의정"],
    });
  });

  test("상세정보가 없어도 박스오피스 정보만으로 현재 상영작이 된다", () => {
    expect(toNowShowingMovie(boxOfficeRow)).toEqual({
      id: "20247221",
      rank: 1,
      title: "폭설",
      openDate: "2026-11-18",
      audienceTotal: 270861,
      genres: [],
      directors: [],
    });
  });

  test("비어 있는 값은 항목에서 빠진다", () => {
    const movie = toNowShowingMovie(
      { ...boxOfficeRow, openDt: " ", audiAcc: "" },
      { movieCd: "20247221", showTm: "", genres: [], directors: [], audits: [] }
    );
    expect(movie?.openDate).toBeUndefined();
    expect(movie?.audienceTotal).toBeUndefined();
    expect(movie?.runtimeMinutes).toBeUndefined();
    expect(movie?.watchGrade).toBeUndefined();
  });

  test("영화 코드나 제목이 없으면 현재 상영작이 되지 않는다", () => {
    expect(toNowShowingMovie({ ...boxOfficeRow, movieCd: "" })).toBeNull();
    expect(toNowShowingMovie({ ...boxOfficeRow, movieNm: " " })).toBeNull();
  });
});

describe("현재 상영작을 보여 주는 날짜", () => {
  const today = "2026-12-10";

  test.each([
    ["2026-12-10", true],
    ["2026-12-13", true],
    ["2026-12-16", true],
    ["2026-12-17", false],
    ["2027-02-01", false],
  ])("오늘이 2026-12-10이면 %s에는 %s", (date, expected) => {
    expect(showsNowShowing(date, today)).toBe(expected);
  });

  test("달이 바뀌어도 오늘부터 7일 안을 센다", () => {
    expect(showsNowShowing("2027-01-02", "2026-12-28")).toBe(true);
    expect(showsNowShowing("2027-01-04", "2026-12-28")).toBe(false);
  });
});

describe("날짜 옮기기", () => {
  test.each([
    ["2026-12-10", -1, "2026-12-09"],
    ["2026-03-01", -1, "2026-02-28"],
    ["2026-12-28", 6, "2027-01-03"],
  ])("%s에서 %i일이면 %s", (key, days, expected) => {
    expect(shiftDateKey(key, days)).toBe(expected);
  });
});

describe("체인 예매 링크", () => {
  test("CGV, 롯데시네마, 메가박스 예매 페이지로 간다", () => {
    expect(CHAINS).toEqual([
      { name: "CGV", url: "https://cgv.co.kr/cnm/movieBook" },
      { name: "롯데시네마", url: "https://www.lottecinema.co.kr/NLCHS/Ticketing" },
      { name: "메가박스", url: "https://www.megabox.co.kr/booking" },
    ]);
  });
});
