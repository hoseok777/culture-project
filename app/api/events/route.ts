import { isDateKey } from "@/lib/events/date";
import { eventsOnDate } from "@/lib/events/events-on-date";

export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date") ?? "";
  if (!isDateKey(date)) {
    return Response.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });
  }

  try {
    return Response.json({ events: await eventsOnDate(date) });
  } catch (error) {
    console.error("[api/events] failed to load events", error);
    return Response.json({ error: "failed to load events" }, { status: 502 });
  }
}
