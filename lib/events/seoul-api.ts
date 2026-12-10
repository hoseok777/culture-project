import type { CulturalEventRow } from "@/lib/events/event";

const BASE_URL = "http://openapi.seoul.go.kr:8088";
// The API returns at most 1000 rows per request (ERROR-336).
const PAGE_SIZE = 1000;
const CONCURRENCY = 5;

type ApiResult = { CODE: string; MESSAGE: string };
type ApiBody = {
  RESULT?: ApiResult;
  culturalEventInfo?: {
    list_total_count: number;
    RESULT: ApiResult;
    row?: CulturalEventRow[];
  };
};

async function fetchPage(
  key: string,
  start: number,
  fetchImpl: typeof fetch
): Promise<{ total: number; rows: CulturalEventRow[] }> {
  const end = start + PAGE_SIZE - 1;
  const url = `${BASE_URL}/${encodeURIComponent(key)}/json/culturalEventInfo/${start}/${end}/`;
  const res = await fetchImpl(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`culturalEventInfo HTTP ${res.status}`);

  const body = (await res.json()) as ApiBody;
  const result = body.culturalEventInfo?.RESULT ?? body.RESULT;
  if (result?.CODE === "INFO-200") return { total: 0, rows: [] };
  if (result?.CODE !== "INFO-000" || !body.culturalEventInfo) {
    throw new Error(`culturalEventInfo ${result?.CODE ?? "unknown"}`);
  }
  return {
    total: body.culturalEventInfo.list_total_count,
    rows: body.culturalEventInfo.row ?? [],
  };
}

/**
 * The API's DATE parameter only matches events starting or ending on that day,
 * so period overlap has to be computed from the full list.
 */
export async function fetchAllEventRows(
  key: string,
  fetchImpl: typeof fetch = fetch
): Promise<CulturalEventRow[]> {
  const first = await fetchPage(key, 1, fetchImpl);
  const starts: number[] = [];
  for (let start = 1 + PAGE_SIZE; start <= first.total; start += PAGE_SIZE) {
    starts.push(start);
  }

  const rest: CulturalEventRow[][] = [];
  for (let i = 0; i < starts.length; i += CONCURRENCY) {
    const batch = await Promise.all(
      starts
        .slice(i, i + CONCURRENCY)
        .map((start) => fetchPage(key, start, fetchImpl).then((p) => p.rows))
    );
    rest.push(...batch);
  }

  return [first.rows, ...rest].flat();
}
