import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { EventPlanner } from "@/components/event-planner/event-planner";
import type { CulturalEvent } from "@/lib/events/event";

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
  genre: "영화",
  startDate: "2026-12-11",
  endDate: "2026-12-11",
  place: "서울역사박물관",
  district: "종로구",
  isFree: true,
  bookingUrl: "https://example.com/film",
};

type Responder = (date: string) => Response | Promise<Response>;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

function respondWith(responder: Responder) {
  fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input), "http://localhost");
    return responder(url.searchParams.get("date") ?? "");
  });
  vi.stubGlobal("fetch", fetchMock);
}

function eventsByDate(map: Record<string, CulturalEvent[]>): Responder {
  return (date) => json({ events: map[date] ?? [] });
}

function requestedDates() {
  return fetchMock.mock.calls.map((call) =>
    new URL(String(call[0]), "http://localhost").searchParams.get("date")
  );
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
  test("묶음은 영화, 뮤지컬, 연극, 전시, 콘서트, 축제 순서이고 건수가 보이는 행사 수와 같다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [exhibition, play, sparse] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(exhibition.title);

    const headings = screen
      .getAllByRole("region")
      .map((region) => region.getAttribute("aria-label"));
    expect(headings).toEqual(["영화", "뮤지컬", "연극", "전시", "콘서트", "축제"]);

    expect(within(genreSection("연극")).getByText("1건")).toBeInTheDocument();
    expect(within(genreSection("연극")).getAllByRole("article")).toHaveLength(1);
    expect(within(genreSection("전시")).getByText("1건")).toBeInTheDocument();
    expect(within(genreSection("축제")).getAllByRole("article")).toHaveLength(1);
  });

  test("행사가 없는 장르 묶음은 없음으로 보인다", async () => {
    respondWith(eventsByDate({ "2026-12-10": [play] }));
    render(<EventPlanner today="2026-12-10" />);
    await screen.findByText(play.title);

    expect(within(genreSection("영화")).getByText("없음")).toBeInTheDocument();
    expect(within(genreSection("영화")).queryAllByRole("article")).toHaveLength(0);
    expect(within(genreSection("연극")).queryByText("없음")).not.toBeInTheDocument();
  });

  test("그날 행사가 전혀 없으면 행사 없음 상태가 보인다", async () => {
    respondWith(eventsByDate({}));
    render(<EventPlanner today="2026-12-10" />);

    expect(await screen.findByText(/열리는 행사가 없습니다/)).toBeInTheDocument();
    expect(screen.queryAllByRole("region")).toHaveLength(0);
  });

  test("불러오는 동안 불러오는 중 상태가 보인다", async () => {
    let resolve!: (r: Response) => void;
    respondWith(() => new Promise<Response>((r) => (resolve = r)));
    render(<EventPlanner today="2026-12-10" />);

    expect(screen.getByRole("status", { name: /불러오는 중/ })).toBeInTheDocument();

    await act(async () => resolve(json({ events: [play] })));
    expect(await screen.findByText(play.title)).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: /불러오는 중/ })).not.toBeInTheDocument();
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
  return screen.getByRole("complementary", { name: /장바구니/ });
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
