import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const KEY = "test-secret-key";

function apiRow(overrides: Record<string, string>) {
  return {
    CODENAME: "연극",
    GUNAME: "종로구",
    TITLE: "행사",
    PLACE: "극장",
    USE_FEE: "",
    IS_FREE: "무료",
    PRO_TIME: "",
    MAIN_IMG: "",
    ORG_LINK: "",
    HMPG_ADDR: "https://culture.seoul.go.kr/view.do?cultcode=1",
    STRTDATE: "2026-12-10 00:00:00.0",
    END_DATE: "2026-12-10 00:00:00.0",
    ...overrides,
  };
}

const rows = [
  apiRow({ TITLE: "기간 안 연극", HMPG_ADDR: "x?cultcode=1", STRTDATE: "2026-12-01 00:00:00.0", END_DATE: "2026-12-31 00:00:00.0" }),
  apiRow({ TITLE: "끝난 연극", HMPG_ADDR: "x?cultcode=2", STRTDATE: "2026-12-01 00:00:00.0", END_DATE: "2026-12-09 00:00:00.0" }),
  apiRow({ TITLE: "숨기는 무용", CODENAME: "무용", HMPG_ADDR: "x?cultcode=3" }),
  apiRow({ TITLE: "오늘 시작 축제", CODENAME: "축제-시민화합", HMPG_ADDR: "x?cultcode=4" }),
];

async function callRoute(query: string) {
  const { GET } = await import("@/app/api/events/route");
  return GET(new Request(`http://localhost/api/events${query}`));
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("SEOUL_OPENAPI_KEY", KEY);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function stubApi(body: unknown) {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } })
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("GET /api/events", () => {
  test("고른 날짜가 기간 안에 있고 보여 줄 장르인 행사만 돌려준다", async () => {
    stubApi({
      culturalEventInfo: {
        list_total_count: rows.length,
        RESULT: { CODE: "INFO-000", MESSAGE: "정상" },
        row: rows,
      },
    });

    const res = await callRoute("?date=2026-12-10");
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.events.map((e: { title: string }) => e.title).sort()).toEqual(
      ["기간 안 연극", "오늘 시작 축제"].sort()
    );
  });

  test("응답에 API 인증키가 들어 있지 않다", async () => {
    stubApi({
      culturalEventInfo: {
        list_total_count: rows.length,
        RESULT: { CODE: "INFO-000", MESSAGE: "정상" },
        row: rows,
      },
    });

    const res = await callRoute("?date=2026-12-10");

    expect(await res.text()).not.toContain(KEY);
  });

  test("날짜 형식이 잘못되면 400이다", async () => {
    stubApi({});
    expect((await callRoute("?date=2026-13-40")).status).toBe(400);
    expect((await callRoute("")).status).toBe(400);
  });

  test("API가 실패하면 502이고 인증키나 원래 오류를 노출하지 않는다", async () => {
    stubApi({ RESULT: { CODE: "INFO-100", MESSAGE: "인증키가 유효하지 않습니다." } });

    const res = await callRoute("?date=2026-12-10");
    const text = await res.text();

    expect(res.status).toBe(502);
    expect(text).not.toContain(KEY);
    expect(text).not.toContain("INFO-100");
  });
});
