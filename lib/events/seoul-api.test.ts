import { describe, expect, test, vi } from "vitest";

import { fetchAllEventRows } from "@/lib/events/seoul-api";

function response(body: unknown) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
  });
}

function page(total: number, count: number) {
  return response({
    culturalEventInfo: {
      list_total_count: total,
      RESULT: { CODE: "INFO-000", MESSAGE: "정상 처리되었습니다" },
      row: Array.from({ length: count }, (_, i) => ({ TITLE: `행사 ${i}` })),
    },
  });
}

describe("서울시 문화행사 API에서 전체 행사 받아오기", () => {
  test("전체 건수만큼 1000건씩 나눠 모두 받아온다", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/1/1000/")) return page(2500, 1000);
      if (url.endsWith("/1001/2000/")) return page(2500, 1000);
      if (url.endsWith("/2001/3000/")) return page(2500, 500);
      throw new Error(`unexpected ${url}`);
    });

    const rows = await fetchAllEventRows("KEY", fetchImpl);

    expect(rows).toHaveLength(2500);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(String(fetchImpl.mock.calls[0][0])).toBe(
      "http://openapi.seoul.go.kr:8088/KEY/json/culturalEventInfo/1/1000/"
    );
  });

  test("데이터가 없다는 응답은 빈 목록이다", async () => {
    const fetchImpl = vi.fn(async () =>
      response({ RESULT: { CODE: "INFO-200", MESSAGE: "해당하는 데이터가 없습니다." } })
    );

    await expect(fetchAllEventRows("KEY", fetchImpl)).resolves.toEqual([]);
  });

  test("인증키 오류 같은 실패 응답이면 예외를 던진다", async () => {
    const fetchImpl = vi.fn(async () =>
      response({ RESULT: { CODE: "INFO-100", MESSAGE: "인증키가 유효하지 않습니다." } })
    );

    await expect(fetchAllEventRows("KEY", fetchImpl)).rejects.toThrow("INFO-100");
  });

  test("HTTP 오류면 예외를 던진다", async () => {
    const fetchImpl = vi.fn(async () => new Response("down", { status: 500 }));

    await expect(fetchAllEventRows("KEY", fetchImpl)).rejects.toThrow("500");
  });
});
