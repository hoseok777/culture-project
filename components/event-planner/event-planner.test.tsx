import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { EventPlanner } from "@/components/event-planner/event-planner";
import type { CulturalEvent } from "@/lib/events/event";
import type { NowShowing, NowShowingMovie } from "@/lib/movies/movie";

const exhibition: CulturalEvent = {
  id: "160273",
  title: "국제교류전 《사운드는 언제나 살아있다》",
  genre: "전시",
  startDate: "2026-12-10",
  endDate: "2027-03-21",
  place: "서울시립 북서울미술관",
  district: "노원구",
  isFree: true,
  time: "화-목 10:00~20:00",
  imageUrl: "https://culture.seoul.go.kr/img/a.jpg",
  bookingUrl: "https://sema.seoul.go.kr/kr/whatson/exhibition/detail?exNo=1597141",
};

const play: CulturalEvent = {
  id: "160483",
  title: "제18기 시민연극교실",
  genre: "연극",
  startDate: "2026-12-10",
  endDate: "2026-12-20",
  place: "세종S씨어터",
  district: "종로구",
  fee: "전석 15,000원",
  isFree: false,
  time: "15:00",
  bookingUrl: "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=160483",
};

const sparse: CulturalEvent = {
  id: "999",
  title: "정보가 거의 없는 축제",
  genre: "축제",
  startDate: "2026-12-10",
  endDate: "2026-12-10",
  isFree: false,
};

const film: CulturalEvent = {
  id: "777",
  title: "특별 상영회",
  genre: "기타",
  startDate: "2026-12-11",
  endDate: "2026-12-11",
  place: "서울역사박물관",
  district: "종로구",
  isFree: true,
  bookingUrl: "https://example.com/film",
};

const snow: NowShowingMovie = {
  id: "20247221",
  rank: 1,
  title: "폭설",
  openDate: "2026-11-18",
  audienceTotal: 270861,
  genres: ["미스터리", "드라마"],
  runtimeMinutes: 88,
  watchGrade: "15세이상관람가",
  directors: ["박선우", "홍의정"],
};

const seeAll: NowShowingMovie = {
  id: "20268451",
  rank: 2,
  title: "유 캔 씨 에브리씽",
  genres: [],
  directors: [],
};

const boxOffice: NowShowing = { baseDate: "2026-12-09", movies: [snow, seeAll] };

type Responder = (date: string) => Response | Promise<Response>;
type MoviesResponder = () => Response | Promise<Response>;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

function respondWith(
  responder: Responder,
  movies: MoviesResponder = () => json({ baseDate: "2026-12-09", movies: [] })
) {
  fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input), "http://localhost");
    if (url.pathname === "/api/movies") return movies();
    return responder(url.searchParams.get("date") ?? "");
  });
  vi.stubGlobal("fetch", fetchMock);
}

function eventsByDate(map: Record<string, CulturalEvent[]>): Responder {
  return (date) => json({ events: map[date] ?? [] });
}

function requestedUrls() {
  return fetchMock.mock.calls.map((call) => new URL(String(call[0]), "http://localhost"));
}

function requestedDates() {
  return requestedUrls()
    .filter((url) => url.pathname === "/api/events")
    .map((url) => url.searchParams.get("date"));
}

function movieRequests() {
  return requestedUrls().filter((url) => url.pathname === "/api/movies").length;
}

function genreSection(genre: string) {
  return screen.getByRole("region", { name: new RegExp(`^${genre}`) });
}

function dayButton(day: number) {
  return screen.getByRole("button", { name: new RegExp(`12월 ${day}일`) });
}

function isDaySelected(day: number) {
  return dayButton(day).closest('[role="gridcell"]')?.getAttribute("aria-selected") === "true";
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-10T10:00:00+09:00") });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("날짜 고르기", () => {
  test("처음 들어오면 오늘 날짜의 행사를 장르별 묶음으로 보여 준다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [exhibition, play, sparse] }));
    render(<EventPlanner today="2026-12-10" />);

    expect(await screen.findByText(exhibition.title)).toBeInTheDocument();
    expect(requestedDates()).toEqual(["2026-12-10"]);
    expect(isDaySelected(10)).toBe(true);
  });

  test("지난 날짜는 고를 수 없다", async () => {
    respondWith(eventsByDate({}));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(/열리는 행사가 없습니다/);

    expect(dayButton(9)).toBeDisabled();
    expect(dayButton(10)).toBeEnabled();
    expect(dayButton(11)).toBeEnabled();
  });

  test("다른 날짜를 고르면 그 날짜의 행사로 목록이 바뀐다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [play], "2026-12-11": [film] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);

    fireEvent.click(dayButton(11));

    expect(await screen.findByText(film.title)).toBeInTheDocument();
    expect(screen.queryByText(play.title)).not.toBeInTheDocument();
    expect(requestedDates()).toEqual(["2026-12-10", "2026-12-11"]);
  });
});

describe("그날 행사 목록", () => {
  test("묶음은 영화, 뮤지컬, 연극, 전시, 콘서트, 축제, 기타 순서이고 건수가 보이는 행사 수와 같다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [exhibition, play, sparse] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(exhibition.title);

    const headings = screen
      .getAllByRole("region")
      .map((region) => region.getAttribute("aria-label"));
    expect(headings).toEqual(["영화", "뮤지컬", "연극", "전시", "콘서트", "축제", "기타"]);

    expect(within(genreSection("연극")).getByText("1건")).toBeInTheDocument();
    expect(within(genreSection("연극")).getAllByRole("article")).toHaveLength(1);
    expect(within(genreSection("전시")).getByText("1건")).toBeInTheDocument();
    expect(within(genreSection("축제")).getAllByRole("article")).toHaveLength(1);
  });

  test("행사가 없는 장르 묶음은 없음으로 보인다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [play] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);

    expect(within(genreSection("기타")).getByText("없음")).toBeInTheDocument();
    expect(within(genreSection("기타")).queryAllByRole("article")).toHaveLength(0);
    expect(within(genreSection("연극")).queryByText("없음")).not.toBeInTheDocument();
  });

  test("그날 행사가 전혀 없으면 행사 없음 상태가 보이고 영화 묶음은 남는다", async () => {
    respondWith(eventsByDate({}));
    render(<EventPlanner today="2026-12-10" />);

    expect(await screen.findByText(/열리는 행사가 없습니다/)).toBeInTheDocument();
    expect(screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"))).toEqual([
      "영화",
    ]);
  });

  test("불러오는 동안 불러오는 중 상태가 보인다", async () => {
    let resolve!: (r: Response) => void;
    respondWith(() => new Promise<Response>((r) => (resolve = r)));
    render(<EventPlanner today="2026-12-10" />);

    expect(screen.getByRole("status", { name: "행사를 불러오는 중" })).toBeInTheDocument();

    await act(async () => resolve(json({ events: [play] })));
    expect(await screen.findByText(play.title)).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "행사를 불러오는 중" })).not.toBeInTheDocument();
  });

  test("불러오기에 실패하면 실패 상태가 보이고 다시 시도해서 성공하면 목록이 보인다", async () => {
    let fail = true;
    respondWith(() => (fail ? json({ error: "upstream" }, 502) : json({ events: [play] })));
    render(<EventPlanner today="2026-12-10" />);

    expect(await screen.findByText(/행사를 불러오지 못했습니다/)).toBeInTheDocument();

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));

    expect(await screen.findByText(play.title)).toBeInTheDocument();
    expect(screen.queryByText(/행사를 불러오지 못했습니다/)).not.toBeInTheDocument();
  });
});

describe("미리보기", () => {
  test("대표 이미지, 제목, 장르, 기간, 장소와 자치구, 요금, 운영 시간이 보인다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [exhibition, play] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(exhibition.title);

    const card = within(genreSection("전시")).getByRole("article");
    expect(within(card).getByRole("img", { name: exhibition.title })).toHaveAttribute(
      "src",
      exhibition.imageUrl
    );
    expect(within(card).getByText("전시")).toBeInTheDocument();
    expect(within(card).getByText("2026-12-10 ~ 2027-03-21")).toBeInTheDocument();
    expect(within(card).getByText("서울시립 북서울미술관 · 노원구")).toBeInTheDocument();
    expect(within(card).getByText("무료")).toBeInTheDocument();
    expect(within(card).getByText("화-목 10:00~20:00")).toBeInTheDocument();

    const playCard = within(genreSection("연극")).getByRole("article");
    expect(within(playCard).getByText("전석 15,000원")).toBeInTheDocument();
  });

  test("값이 없는 항목은 정보 없음으로 보인다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [sparse] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(sparse.title);

    const card = within(genreSection("축제")).getByRole("article");
    expect(within(card).getAllByText("정보 없음").length).toBeGreaterThanOrEqual(3);
    expect(within(card).queryByRole("img", { name: sparse.title })).not.toBeInTheDocument();
  });
});

function cart() {
  return screen.getByRole("complementary", { name: "행사 장바구니" });
}

function movieCart() {
  return screen.getByRole("complementary", { name: "영화 장바구니" });
}

async function renderWithCartItems(events: CulturalEvent[]) {
  respondWith(eventsByDate({ "2026-12-10": events, "2026-12-11": [film] }));
  render(<EventPlanner today="2026-12-10" />);
  await screen.findByText(events[0].title);
  for (const e of events) {
    fireEvent.click(screen.getByRole("button", { name: `${e.title} 담기` }));
  }
}

describe("장바구니", () => {
  test("비어 있으면 빈 상태가 보인다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [play] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);

    expect(within(cart()).getByText(/아직 담은 행사가 없습니다/)).toBeInTheDocument();
  });

  test("담으면 장바구니와 목록에 바로 반영되고 빼면 사라진다", async () => {
    await renderWithCartItems([play]);

    expect(within(cart()).getByText(play.title)).toBeInTheDocument();
    expect(within(cart()).getByText("전석 15,000원")).toBeInTheDocument();
    const listToggle = within(genreSection("연극")).getByRole("button", {
      name: `${play.title} 빼기`,
    });
    expect(listToggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(listToggle);

    expect(within(cart()).queryByText(play.title)).not.toBeInTheDocument();
    expect(
      within(genreSection("연극")).getByRole("button", { name: `${play.title} 담기` })
    ).toHaveAttribute("aria-pressed", "false");
  });

  test("담기를 연달아 두 번 눌러도 같은 행사가 두 번 담기지 않는다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [play] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);
    const button = screen.getByRole("button", { name: `${play.title} 담기` });

    act(() => {
      button.click();
      button.click();
    });

    expect(within(cart()).queryAllByText(play.title).length).toBeLessThanOrEqual(1);
  });

  test("장바구니에서 직접 뺄 수 있다", async () => {
    await renderWithCartItems([play]);

    fireEvent.click(within(cart()).getByRole("button", { name: `${play.title} 빼기` }));

    expect(within(cart()).queryByText(play.title)).not.toBeInTheDocument();
  });

  test("장바구니가 있을 때 날짜를 바꾸려 하면 먼저 알리고, 취소하면 아무것도 바뀌지 않는다", async () => {
    await renderWithCartItems([play]);

    fireEvent.click(dayButton(11));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(/장바구니가 비워집니다/);

    fireEvent.click(within(dialog).getByRole("button", { name: "취소" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(isDaySelected(10)).toBe(true);
    expect(within(cart()).getByText(play.title)).toBeInTheDocument();
    expect(requestedDates()).toEqual(["2026-12-10"]);
  });

  test("동의하면 장바구니를 비우고 날짜를 바꾼다", async () => {
    await renderWithCartItems([play]);

    fireEvent.click(dayButton(11));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /비우고 날짜 바꾸기/ }));

    expect(await screen.findByText(film.title)).toBeInTheDocument();
    expect(isDaySelected(11)).toBe(true);
    expect(within(cart()).getByText(/아직 담은 행사가 없습니다/)).toBeInTheDocument();
  });

  test("장바구니가 비어 있으면 묻지 않고 날짜를 바꾼다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [play], "2026-12-11": [film] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);

    fireEvent.click(dayButton(11));

    expect(await screen.findByText(film.title)).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});

describe("최종 선택과 예약 링크", () => {
  test("하나를 최종 선택하면 새 탭으로 열리는 예약 링크가 보인다", async () => {
    await renderWithCartItems([exhibition, play]);
    expect(within(cart()).queryByRole("link", { name: /예약하러 가기/ })).not.toBeInTheDocument();

    fireEvent.click(
      within(cart()).getByRole("button", { name: `${exhibition.title} 최종 선택` })
    );

    const link = within(cart()).getByRole("link", { name: /예약하러 가기/ });
    expect(link).toHaveAttribute("href", exhibition.bookingUrl);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  test("다른 행사를 최종 선택하면 그 행사의 링크로 바뀐다", async () => {
    await renderWithCartItems([exhibition, play]);

    fireEvent.click(
      within(cart()).getByRole("button", { name: `${exhibition.title} 최종 선택` })
    );
    fireEvent.click(within(cart()).getByRole("button", { name: `${play.title} 최종 선택` }));

    const links = within(cart()).getAllByRole("link", { name: /예약하러 가기/ });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", play.bookingUrl);
  });

  test("최종 선택한 행사를 빼면 예약 링크도 사라진다", async () => {
    await renderWithCartItems([exhibition]);
    fireEvent.click(
      within(cart()).getByRole("button", { name: `${exhibition.title} 최종 선택` })
    );

    fireEvent.click(within(cart()).getByRole("button", { name: `${exhibition.title} 빼기` }));

    expect(within(cart()).queryByRole("link", { name: /예약하러 가기/ })).not.toBeInTheDocument();
  });
});

describe("기타 묶음", () => {
  test("문화행사 API의 영화 행사는 기타 묶음에 보이고 담으면 행사 장바구니로 간다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [{ ...film, startDate: "2026-12-10" }] }), () =>
      json(boxOffice)
    );
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(film.title);

    expect(within(genreSection("기타")).getByText("1건")).toBeInTheDocument();
    expect(within(genreSection("영화")).queryByText(film.title)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: `${film.title} 담기` }));

    expect(within(cart()).getByText(film.title)).toBeInTheDocument();
    expect(within(movieCart()).queryByText(film.title)).not.toBeInTheDocument();
  });
});

async function renderWithMovies(today = "2026-12-10") {
  respondWith(eventsByDate({ [today]: [play], "2026-12-11": [film] }), () => json(boxOffice));
  render(<EventPlanner today={today} />);
  await within(await screen.findByRole("region", { name: "영화" })).findByText(snow.title);
}

describe("현재 상영작", () => {
  test("오늘을 고르면 서울 박스오피스 영화가 순위 순서로 기준일과 편수와 함께 보인다", async () => {
    await renderWithMovies();

    const section = genreSection("영화");
    const titles = within(section)
      .getAllByRole("article")
      .map((a) => within(a).getByRole("heading").textContent);
    expect(titles).toEqual([snow.title, seeAll.title]);
    expect(within(section).getByText("2편")).toBeInTheDocument();
    expect(within(section).getByText("12월 9일 기준 서울 박스오피스")).toBeInTheDocument();
  });

  test("오늘 + 6일을 골라도 같은 목록과 기준일이 보인다", async () => {
    await renderWithMovies();

    fireEvent.click(dayButton(16));

    await waitFor(() => expect(requestedDates()).toContain("2026-12-16"));
    const section = genreSection("영화");
    expect(within(section).getByText(snow.title)).toBeInTheDocument();
    expect(within(section).getByText("12월 9일 기준 서울 박스오피스")).toBeInTheDocument();
    expect(movieRequests()).toBe(1);
  });

  test("오늘 + 7일 이후를 고르면 현재 상영작 대신 7일 안에서만 볼 수 있다는 안내가 보인다", async () => {
    await renderWithMovies();

    fireEvent.click(dayButton(17));

    const section = await screen.findByRole("region", { name: "영화" });
    await waitFor(() =>
      expect(within(section).queryByText(snow.title)).not.toBeInTheDocument()
    );
    expect(within(section).getByText(/오늘부터 7일 안의 날짜에서만/)).toBeInTheDocument();
    expect(within(section).queryAllByRole("article")).toHaveLength(0);
  });

  test("순위, 제목, 개봉일, 누적 관객 수, 장르, 상영 시간, 관람 등급, 감독이 보인다", async () => {
    await renderWithMovies();

    const card = within(genreSection("영화")).getAllByRole("article")[0];
    expect(within(card).getByText("1위")).toBeInTheDocument();
    expect(within(card).getByText(snow.title)).toBeInTheDocument();
    expect(within(card).getByText("2026-11-18")).toBeInTheDocument();
    expect(within(card).getByText("270,861명")).toBeInTheDocument();
    expect(within(card).getByText("미스터리, 드라마")).toBeInTheDocument();
    expect(within(card).getByText("88분")).toBeInTheDocument();
    expect(within(card).getByText("15세이상관람가")).toBeInTheDocument();
    expect(within(card).getByText("박선우, 홍의정")).toBeInTheDocument();
  });

  test("값이 없는 항목은 정보 없음으로 보인다", async () => {
    await renderWithMovies();

    const card = within(genreSection("영화")).getAllByRole("article")[1];
    expect(within(card).getAllByText("정보 없음").length).toBeGreaterThanOrEqual(6);
  });

  test("박스오피스 결과가 비어 있으면 영화 묶음이 없음으로 보인다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [play] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);

    expect(await within(genreSection("영화")).findByText("없음")).toBeInTheDocument();
  });

  test("불러오는 동안 영화 묶음에 불러오는 중 상태가 보인다", async () => {
    let resolve!: (r: Response) => void;
    respondWith(eventsByDate({ "2026-12-10": [play] }), () => new Promise((r) => (resolve = r)));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);

    expect(screen.getByRole("status", { name: "현재 상영작을 불러오는 중" })).toBeInTheDocument();

    await act(async () => resolve(json(boxOffice)));
    expect(await screen.findByText(snow.title)).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "현재 상영작을 불러오는 중" })).not.toBeInTheDocument();
  });

  test("박스오피스 요청이 실패하면 영화 묶음에만 실패 상태가 보이고 다시 시도해서 성공하면 영화가 보인다", async () => {
    let fail = true;
    respondWith(eventsByDate({ "2026-12-10": [play] }), () =>
      fail ? json({ error: "upstream" }, 502) : json(boxOffice)
    );
    render(<EventPlanner today="2026-12-10" />);

    const section = await screen.findByRole("region", { name: "영화" });
    expect(await within(section).findByText(/현재 상영작을 불러오지 못했습니다/)).toBeInTheDocument();
    expect(await screen.findByText(play.title)).toBeInTheDocument();

    fail = false;
    fireEvent.click(within(section).getByRole("button", { name: "다시 시도" }));

    expect(await within(section).findByText(snow.title)).toBeInTheDocument();
    expect(within(section).queryByText(/불러오지 못했습니다/)).not.toBeInTheDocument();
  });

  test("행사 데이터 요청이 실패해도 현재 상영작은 보인다", async () => {
    respondWith(() => json({ error: "upstream" }, 502), () => json(boxOffice));
    render(<EventPlanner today="2026-12-10" />);

    expect(await screen.findByText(/행사를 불러오지 못했습니다/)).toBeInTheDocument();
    expect(await within(genreSection("영화")).findByText(snow.title)).toBeInTheDocument();
  });
});

describe("영화 장바구니", () => {
  test("비어 있으면 빈 상태가 보인다", async () => {
    await renderWithMovies();

    expect(within(movieCart()).getByText(/아직 담은 영화가 없습니다/)).toBeInTheDocument();
  });

  test("여러 편을 담고 빼면 영화 장바구니에 바로 반영되고 행사 장바구니에는 들어가지 않는다", async () => {
    await renderWithMovies();

    fireEvent.click(screen.getByRole("button", { name: `${snow.title} 담기` }));
    fireEvent.click(screen.getByRole("button", { name: `${seeAll.title} 담기` }));

    expect(within(movieCart()).getByText(snow.title)).toBeInTheDocument();
    expect(within(movieCart()).getByText(seeAll.title)).toBeInTheDocument();
    expect(within(movieCart()).getByText("270,861명")).toBeInTheDocument();
    expect(within(cart()).queryByText(snow.title)).not.toBeInTheDocument();
    const listToggle = within(genreSection("영화")).getByRole("button", {
      name: `${snow.title} 빼기`,
    });
    expect(listToggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(listToggle);

    expect(within(movieCart()).queryByText(snow.title)).not.toBeInTheDocument();
    expect(within(movieCart()).getByText(seeAll.title)).toBeInTheDocument();
  });

  test("담기를 연달아 두 번 눌러도 같은 영화가 두 번 담기지 않는다", async () => {
    await renderWithMovies();
    const button = screen.getByRole("button", { name: `${snow.title} 담기` });

    act(() => {
      button.click();
      button.click();
    });

    expect(within(movieCart()).queryAllByText(snow.title).length).toBeLessThanOrEqual(1);
  });

  test("한 편을 최종 선택하면 새 탭으로 열리는 체인 예매 링크 세 개가 보인다", async () => {
    await renderWithMovies();
    fireEvent.click(screen.getByRole("button", { name: `${snow.title} 담기` }));
    fireEvent.click(screen.getByRole("button", { name: `${seeAll.title} 담기` }));
    expect(within(movieCart()).queryAllByRole("link")).toHaveLength(0);

    fireEvent.click(within(movieCart()).getByRole("button", { name: `${snow.title} 최종 선택` }));

    const links = within(movieCart()).getAllByRole("link");
    expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      [expect.stringContaining("CGV"), "https://cgv.co.kr/cnm/movieBook"],
      [expect.stringContaining("롯데시네마"), "https://www.lottecinema.co.kr/NLCHS/Ticketing"],
      [expect.stringContaining("메가박스"), "https://www.megabox.co.kr/booking"],
    ]);
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    }
  });

  test("다른 영화를 최종 선택하면 선택이 그 영화로 바뀐다", async () => {
    await renderWithMovies();
    fireEvent.click(screen.getByRole("button", { name: `${snow.title} 담기` }));
    fireEvent.click(screen.getByRole("button", { name: `${seeAll.title} 담기` }));

    fireEvent.click(within(movieCart()).getByRole("button", { name: `${snow.title} 최종 선택` }));
    fireEvent.click(within(movieCart()).getByRole("button", { name: `${seeAll.title} 최종 선택` }));

    expect(within(movieCart()).getAllByRole("link")).toHaveLength(3);
    expect(
      within(movieCart()).getByRole("button", { name: `${seeAll.title} 최종 선택` })
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(movieCart()).getByRole("button", { name: `${snow.title} 최종 선택` })
    ).toHaveAttribute("aria-pressed", "false");
  });

  test("영화 최종 선택과 행사 최종 선택은 서로 바꾸지 않는다", async () => {
    await renderWithMovies();
    fireEvent.click(screen.getByRole("button", { name: `${play.title} 담기` }));
    fireEvent.click(screen.getByRole("button", { name: `${snow.title} 담기` }));

    fireEvent.click(within(cart()).getByRole("button", { name: `${play.title} 최종 선택` }));
    fireEvent.click(within(movieCart()).getByRole("button", { name: `${snow.title} 최종 선택` }));

    expect(within(cart()).getByRole("link", { name: /예약하러 가기/ })).toHaveAttribute(
      "href",
      play.bookingUrl
    );
    expect(within(movieCart()).getAllByRole("link")).toHaveLength(3);
  });

  test("영화만 담겨 있어도 날짜를 바꾸려 하면 먼저 알리고, 취소하면 그대로다", async () => {
    await renderWithMovies();
    fireEvent.click(screen.getByRole("button", { name: `${snow.title} 담기` }));

    fireEvent.click(dayButton(11));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(/장바구니가 비워집니다/);
    fireEvent.click(within(dialog).getByRole("button", { name: "취소" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(isDaySelected(10)).toBe(true);
    expect(within(movieCart()).getByText(snow.title)).toBeInTheDocument();
  });

  test("동의하면 두 장바구니를 모두 비우고 날짜를 바꾼다", async () => {
    await renderWithMovies();
    fireEvent.click(screen.getByRole("button", { name: `${play.title} 담기` }));
    fireEvent.click(screen.getByRole("button", { name: `${snow.title} 담기` }));

    fireEvent.click(dayButton(11));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /비우고 날짜 바꾸기/ }));

    expect(await screen.findByText(film.title)).toBeInTheDocument();
    expect(isDaySelected(11)).toBe(true);
    expect(within(cart()).getByText(/아직 담은 행사가 없습니다/)).toBeInTheDocument();
    expect(within(movieCart()).getByText(/아직 담은 영화가 없습니다/)).toBeInTheDocument();
  });
});

describe("묶음 접기", () => {
  test("처음에는 모든 묶음이 펼쳐져 있고, 접으면 제목과 건수만 남고 다시 펼칠 수 있다", async () => {
    await renderWithMovies();
    await screen.findByText(play.title);

    const fold = within(genreSection("연극")).getByRole("button", { name: "연극 접기" });
    expect(fold).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(play.title)).toBeVisible();

    fireEvent.click(fold);

    expect(screen.getByText(play.title)).not.toBeVisible();
    expect(within(genreSection("연극")).getByText("1건")).toBeVisible();
    expect(screen.getByText(snow.title)).toBeVisible();

    const unfold = within(genreSection("연극")).getByRole("button", { name: "연극 펼치기" });
    expect(unfold).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(unfold);

    expect(screen.getByText(play.title)).toBeVisible();
  });

  test("영화 묶음도 접을 수 있다", async () => {
    await renderWithMovies();

    fireEvent.click(screen.getByRole("button", { name: "영화 접기" }));

    expect(screen.getByText(snow.title)).not.toBeVisible();
    expect(within(genreSection("영화")).getByText("2편")).toBeVisible();
  });

  test("행사가 없는 묶음에는 접기 버튼이 없다", async () => {
    await renderWithMovies();
    await screen.findByText(play.title);

    expect(within(genreSection("기타")).queryByRole("button", { name: /접기/ })).toBeNull();
  });

  test("접은 묶음은 날짜를 바꿔도 접힌 채로 남는다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [play], "2026-12-11": [{ ...play, id: "p2" }] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);

    fireEvent.click(screen.getByRole("button", { name: "연극 접기" }));
    fireEvent.click(dayButton(11));

    await waitFor(() => expect(requestedDates()).toEqual(["2026-12-10", "2026-12-11"]));
    expect(
      await within(genreSection("연극")).findByRole("button", { name: "연극 펼치기" })
    ).toBeInTheDocument();
    expect(screen.getByText(play.title)).not.toBeVisible();
  });

  test("장르 바로가기를 누르면 접혀 있던 묶음이 펼쳐진다", async () => {
    await renderWithMovies();
    await screen.findByText(play.title);
    fireEvent.click(screen.getByRole("button", { name: "연극 접기" }));

    const nav = screen.getByRole("navigation", { name: "장르 바로가기" });
    fireEvent.click(within(nav).getByRole("link", { name: /^연극/ }));

    expect(screen.getByText(play.title)).toBeVisible();
  });
});
