// docs/decisions/genre-mapping.md: 영화 shows now-showing movies, not culture events.
export const GENRES = ["영화", "뮤지컬", "연극", "전시", "콘서트", "축제", "기타"] as const;

export type Genre = (typeof GENRES)[number];

export type EventGenre = Exclude<Genre, "영화">;

export const EVENT_GENRES = GENRES.filter((genre): genre is EventGenre => genre !== "영화");

/** A row of the Seoul culturalEventInfo OpenAPI, limited to the fields we use. */
export type CulturalEventRow = {
  CODENAME?: string;
  GUNAME?: string;
  TITLE?: string;
  DATE?: string;
  PLACE?: string;
  USE_FEE?: string;
  IS_FREE?: string;
  PRO_TIME?: string;
  MAIN_IMG?: string;
  ORG_LINK?: string;
  HMPG_ADDR?: string;
  STRTDATE?: string;
  END_DATE?: string;
};

export type CulturalEvent = {
  id: string;
  title: string;
  genre: EventGenre;
  /** YYYY-MM-DD, inclusive */
  startDate: string;
  /** YYYY-MM-DD, inclusive */
  endDate: string;
  place?: string;
  district?: string;
  fee?: string;
  isFree: boolean;
  time?: string;
  imageUrl?: string;
  bookingUrl?: string;
};

// docs/decisions/genre-mapping.md
const GENRE_BY_CODENAME: Record<string, EventGenre> = {
  영화: "기타",
  "뮤지컬/오페라": "뮤지컬",
  연극: "연극",
  "전시/미술": "전시",
  콘서트: "콘서트",
  클래식: "콘서트",
  국악: "콘서트",
  "독주/독창회": "콘서트",
};

export function genreOf(codename: string): EventGenre | null {
  if (codename.startsWith("축제-")) return "축제";
  return GENRE_BY_CODENAME[codename] ?? null;
}

function text(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function toCulturalEvent(row: CulturalEventRow): CulturalEvent | null {
  const genre = genreOf(text(row.CODENAME) ?? "");
  const title = text(row.TITLE);
  const startDate = text(row.STRTDATE)?.slice(0, 10);
  const endDate = text(row.END_DATE)?.slice(0, 10);
  if (!genre || !title || !startDate || !endDate) return null;

  const portalUrl = text(row.HMPG_ADDR);
  const id =
    portalUrl?.match(/cultcode=(\d+)/)?.[1] ?? `${title}|${startDate}|${endDate}`;

  return {
    id,
    title,
    genre,
    startDate,
    endDate,
    place: text(row.PLACE),
    district: text(row.GUNAME),
    fee: text(row.USE_FEE),
    isFree: text(row.IS_FREE) === "무료",
    time: text(row.PRO_TIME),
    imageUrl: text(row.MAIN_IMG),
    bookingUrl: text(row.ORG_LINK) ?? portalUrl,
  };
}

export function isOnDate(event: CulturalEvent, date: string): boolean {
  return event.startDate <= date && date <= event.endDate;
}

export function groupByGenre(events: CulturalEvent[]) {
  return EVENT_GENRES.map((genre) => ({
    genre,
    events: events.filter((event) => event.genre === genre),
  }));
}
