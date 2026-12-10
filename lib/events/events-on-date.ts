import { isOnDate, toCulturalEvent, type CulturalEvent } from "@/lib/events/event";
import { fetchAllEventRows } from "@/lib/events/seoul-api";

// The dataset is refreshed once a day; re-download the full list hourly.
const TTL_MS = 60 * 60 * 1000;

let cache: { loadedAt: number; events: CulturalEvent[] } | null = null;
let inflight: Promise<CulturalEvent[]> | null = null;

async function loadAllEvents(): Promise<CulturalEvent[]> {
  const key = process.env.SEOUL_OPENAPI_KEY;
  if (!key) throw new Error("SEOUL_OPENAPI_KEY is not set");

  const rows = await fetchAllEventRows(key);
  const byId = new Map<string, CulturalEvent>();
  for (const row of rows) {
    const event = toCulturalEvent(row);
    if (event && !byId.has(event.id)) byId.set(event.id, event);
  }
  return [...byId.values()];
}

async function allEvents(): Promise<CulturalEvent[]> {
  if (cache && Date.now() - cache.loadedAt < TTL_MS) return cache.events;
  inflight ??= loadAllEvents()
    .then((events) => {
      cache = { loadedAt: Date.now(), events };
      return events;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Server only: reads the API key from the environment. */
export async function eventsOnDate(date: string): Promise<CulturalEvent[]> {
  return (await allEvents()).filter((event) => isOnDate(event, date));
}
