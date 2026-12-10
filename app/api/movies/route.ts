import { nowShowing } from "@/lib/movies/now-showing";

export async function GET() {
  try {
    return Response.json(await nowShowing());
  } catch (error) {
    console.error("[api/movies] failed to load now-showing movies", error);
    return Response.json({ error: "failed to load movies" }, { status: 502 });
  }
}
