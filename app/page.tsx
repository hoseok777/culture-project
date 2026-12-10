import { connection } from "next/server";

import { EventPlanner } from "@/components/event-planner/event-planner";
import { todayInSeoul } from "@/lib/events/date";

export default async function Home() {
  // Render per request so "today" is not frozen at build time.
  await connection();
  return <EventPlanner today={todayInSeoul()} />;
}
