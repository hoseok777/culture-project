import { describe, expect, test } from "vitest";

import {
  GENRES,
  genreOf,
  groupByGenre,
  isOnDate,
  toCulturalEvent,
  type CulturalEvent,
  type CulturalEventRow,
} from "@/lib/events/event";

function row(overrides: Partial<CulturalEventRow> = {}): CulturalEventRow {
  return {
    CODENAME: "연극",
    GUNAME: "종로구",
    TITLE: "[세종문화회관] 제18기 시민연극교실",
    DATE: "2026-12-19~2026-12-20",
    PLACE: "세종S씨어터",
    USE_FEE: "전석 15,000원",
    IS_FREE: "유료",
    PRO_TIME: "15:00",
    MAIN_IMG:
      "https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=abc&thumb=Y",
    ORG_LINK: "https://www.sejongpac.or.kr/portal/performance/37912",
    HMPG_ADDR:
      "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=160483&menuNo=200008",
    STRTDATE: "2026-12-19 00:00:00.0",
    END_DATE: "2026-12-20 00:00:00.0",
    ...overrides,
  };
}

function event(overrides: Partial<CulturalEvent> = {}): CulturalEvent {
  return {
    id: "1",
    title: "행사",
    genre: "연극",
    startDate: "2026-12-10",
    endDate: "2026-12-12",
    bookingUrl: "https://example.com",
    isFree: false,
    ...overrides,
  };
}

describe("장르 매핑", () => {
  test.each([
    ["영화", "기타"],
    ["뮤지컬/오페라", "뮤지컬"],
    ["연극", "연극"],
    ["전시/미술", "전시"],
    ["콘서트", "콘서트"],
    ["클래식", "콘서트"],
    ["국악", "콘서트"],
    ["독주/독창회", "콘서트"],
    ["축제-문화/예술", "축제"],
    ["축제-전통/역사", "축제"],
    ["축제-자연/경관", "축제"],
    ["축제-시민화합", "축제"],
    ["축제-기타", "축제"],
  ])("API 분류 %s는 %s 장르로 보인다", (codename, genre) => {
    expect(genreOf(codename)).toBe(genre);
  });

  test.each(["무용", "교육/체험", "기타", "아동/가족", "", "축제"])(
    "API 분류 '%s'는 어떤 장르에도 속하지 않아 숨겨진다",
    (codename) => {
      expect(genreOf(codename)).toBeNull();
    }
  );

  test("장르 순서는 영화, 뮤지컬, 연극, 전시, 콘서트, 축제, 기타다", () => {
    expect(GENRES).toEqual(["영화", "뮤지컬", "연극", "전시", "콘서트", "축제", "기타"]);
  });

  test("문화행사 API의 영화 행사는 영화 장르가 아니라 기타 묶음으로 간다", () => {
    expect(toCulturalEvent(row({ CODENAME: "영화" }))?.genre).toBe("기타");
  });
});

describe("API 행을 행사로 바꾸기", () => {
  test("미리보기에 필요한 항목을 옮긴다", () => {
    expect(toCulturalEvent(row())).toEqual({
      id: "160483",
      title: "[세종문화회관] 제18기 시민연극교실",
      genre: "연극",
      startDate: "2026-12-19",
      endDate: "2026-12-20",
      place: "세종S씨어터",
      district: "종로구",
      fee: "전석 15,000원",
      isFree: false,
      time: "15:00",
      imageUrl:
        "https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=abc&thumb=Y",
      bookingUrl: "https://www.sejongpac.or.kr/portal/performance/37912",
    });
  });

  test("숨기는 분류의 행은 행사가 되지 않는다", () => {
    expect(toCulturalEvent(row({ CODENAME: "무용" }))).toBeNull();
  });

  test("주최 측 링크가 없으면 서울문화포털 안내 페이지로 예약하러 간다", () => {
    const result = toCulturalEvent(row({ ORG_LINK: " " }));
    expect(result?.bookingUrl).toBe(
      "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=160483&menuNo=200008"
    );
  });

  test("비어 있는 값은 항목에서 빠진다", () => {
    const result = toCulturalEvent(
      row({ USE_FEE: "", PRO_TIME: " ", PLACE: "", GUNAME: "", MAIN_IMG: "" })
    );
    expect(result).not.toBeNull();
    expect(result?.fee).toBeUndefined();
    expect(result?.time).toBeUndefined();
    expect(result?.place).toBeUndefined();
    expect(result?.district).toBeUndefined();
    expect(result?.imageUrl).toBeUndefined();
  });

  test("무료 행사는 무료로 표시된다", () => {
    expect(toCulturalEvent(row({ IS_FREE: "무료" }))?.isFree).toBe(true);
  });
});

describe("고른 날짜의 행사", () => {
  const e = event({ startDate: "2026-12-10", endDate: "2026-12-12" });

  test.each([
    ["2026-12-09", false],
    ["2026-12-10", true],
    ["2026-12-11", true],
    ["2026-12-12", true],
    ["2026-12-13", false],
  ])("기간 2026-12-10~12에 대해 %s는 %s", (date, expected) => {
    expect(isOnDate(e, date)).toBe(expected);
  });
});

describe("장르별 묶음", () => {
  test("영화를 뺀 행사 묶음 여섯 개가 순서대로 나오고 행사가 없는 묶음도 빈 묶음으로 남는다", () => {
    const groups = groupByGenre([
      event({ id: "a", genre: "축제" }),
      event({ id: "b", genre: "기타" }),
      event({ id: "c", genre: "축제" }),
    ]);

    expect(groups.map((g) => [g.genre, g.events.map((e) => e.id)])).toEqual([
      ["뮤지컬", []],
      ["연극", []],
      ["전시", []],
      ["콘서트", []],
      ["축제", ["a", "c"]],
      ["기타", ["b"]],
    ]);
  });
});
