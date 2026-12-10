"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ko } from "react-day-picker/locale";
import {
  ArrowSquareOutIcon,
  CheckIcon,
  PlusIcon,
  ShoppingCartIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";

import { CollapseToggle } from "@/components/event-planner/collapse-toggle";
import { EventPreview } from "@/components/event-planner/event-preview";
import {
  MovieCartPanel,
  MovieSection,
  useNowShowing,
  type NowShowingState,
} from "@/components/event-planner/now-showing";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { parseDateKey, toDateKey } from "@/lib/events/date";
import { groupByGenre, type CulturalEvent } from "@/lib/events/event";
import { showsNowShowing, type NowShowingMovie } from "@/lib/movies/movie";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; events: CulturalEvent[] };

function formatDateTitle(key: string) {
  return parseDateKey(key).toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

function useEventsOnDate(date: string) {
  const [attempt, setAttempt] = useState(0);
  // Each result remembers which request produced it; anything else is still loading.
  const requestKey = `${date}#${attempt}`;
  const [result, setResult] = useState<{ key: string; state: LoadState } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/events?date=${date}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { events: CulturalEvent[] };
        setResult({ key: requestKey, state: { status: "ready", events: body.events } });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, state: { status: "error" } });
        }
      });
    return () => controller.abort();
  }, [date, requestKey]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const state: LoadState =
    result?.key === requestKey ? result.state : { status: "loading" };
  return { state, retry };
}

export function EventPlanner({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [cart, setCart] = useState<CulturalEvent[]>([]);
  const [finalId, setFinalId] = useState<string | null>(null);
  const [movieCart, setMovieCart] = useState<NowShowingMovie[]>([]);
  const [finalMovieId, setFinalMovieId] = useState<string | null>(null);
  // Genres the user folded away; kept across date changes since interests don't change.
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const { state, retry } = useEventsOnDate(date);
  const movies = useNowShowing(showsNowShowing(date, today));

  const cartIds = useMemo(() => new Set(cart.map((e) => e.id)), [cart]);
  const movieCartIds = useMemo(() => new Set(movieCart.map((m) => m.id)), [movieCart]);
  const cartCount = cart.length + movieCart.length;

  function changeDate(next: string) {
    setCart([]);
    setFinalId(null);
    setMovieCart([]);
    setFinalMovieId(null);
    setDate(next);
  }

  function requestDate(selected: Date | undefined) {
    if (!selected) return;
    const next = toDateKey(selected);
    if (next === date) return;
    if (cartCount > 0) setPendingDate(next);
    else changeDate(next);
  }

  function toggleCart(event: CulturalEvent) {
    setCart((items) =>
      items.some((e) => e.id === event.id)
        ? items.filter((e) => e.id !== event.id)
        : [...items, event]
    );
    setFinalId((id) => (id === event.id ? null : id));
  }

  function toggleMovieCart(movie: NowShowingMovie) {
    setMovieCart((items) =>
      items.some((m) => m.id === movie.id)
        ? items.filter((m) => m.id !== movie.id)
        : [...items, movie]
    );
    setFinalMovieId((id) => (id === movie.id ? null : id));
  }

  function toggleCollapsed(genre: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(genre)) next.delete(genre);
      else next.add(genre);
      return next;
    });
  }

  function expand(genre: string) {
    setCollapsed((current) => {
      if (!current.has(genre)) return current;
      const next = new Set(current);
      next.delete(genre);
      return next;
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-10">
      <header className="flex flex-col gap-2">
        <h1>
          <Image
            src="/title.svg"
            alt="서울에서 놀면 뭐하니?!"
            width={889}
            height={157}
            priority
            className="h-auto w-full max-w-md"
          />
        </h1>
        <p className="text-sm text-muted-foreground">
          날짜를 고르면 그날 서울에서 열리는 문화 행사를 장르별로 한눈에 보여 드려요.
        </p>
      </header>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[20rem_1fr] lg:items-start">
        <div className="grid gap-6 lg:sticky lg:top-6 lg:max-h-[calc(100svh-3rem)] lg:overflow-y-auto">
          <Card size="sm">
            <CardHeader>
              <CardTitle>날짜 고르기</CardTitle>
            </CardHeader>
            <CardContent className="flex justify-center">
              <Calendar
                mode="single"
                locale={ko}
                required
                selected={parseDateKey(date)}
                onSelect={requestDate}
                defaultMonth={parseDateKey(date)}
                disabled={{ before: parseDateKey(today) }}
                startMonth={parseDateKey(today)}
                className="[--cell-size:--spacing(9)]"
              />
            </CardContent>
          </Card>

          <MovieCartPanel
            cart={movieCart}
            finalId={finalMovieId}
            onRemove={toggleMovieCart}
            onChooseFinal={setFinalMovieId}
          />

          <CartPanel
            cart={cart}
            finalId={finalId}
            onRemove={toggleCart}
            onChooseFinal={setFinalId}
          />
        </div>

        <main className="flex min-w-0 flex-col gap-4">
          <h2 className="font-heading text-lg font-semibold">
            {formatDateTitle(date)} 서울 문화 행사
            {state.status === "ready" && state.events.length > 0 && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {state.events.length}건
              </span>
            )}
          </h2>
          {state.status === "ready" && state.events.length > 0 && (
            <GenreNav events={state.events} movies={movies.state} onOpen={expand} />
          )}
          <MovieSection
            state={movies.state}
            retry={movies.retry}
            cartIds={movieCartIds}
            onToggle={toggleMovieCart}
            collapsed={collapsed.has("영화")}
            onToggleCollapsed={() => toggleCollapsed("영화")}
          />
          <EventList
            state={state}
            retry={retry}
            cartIds={cartIds}
            onToggle={toggleCart}
            collapsed={collapsed}
            onToggleCollapsed={toggleCollapsed}
          />
        </main>
      </div>

      {cartCount > 0 && (
        <a
          href="#movie-cart"
          className={buttonVariants({
            size: "lg",
            className: "sticky bottom-4 self-center shadow-lg lg:hidden",
          })}
        >
          <ShoppingCartIcon data-icon="inline-start" />
          장바구니 {cartCount}개 보기
        </a>
      )}

      <AlertDialog
        open={pendingDate !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDate(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>날짜를 바꾸면 장바구니가 비워집니다</AlertDialogTitle>
            <AlertDialogDescription>
              장바구니에는 고른 날짜의 행사와 영화만 담을 수 있어요. 담아 둔{" "}
              {cartLossLabel(cart.length, movieCart.length)} 사라집니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDate) changeDate(pendingDate);
                setPendingDate(null);
              }}
            >
              비우고 날짜 바꾸기
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EventList({
  state,
  retry,
  cartIds,
  onToggle,
  collapsed,
  onToggleCollapsed,
}: {
  state: LoadState;
  retry: () => void;
  cartIds: Set<string>;
  onToggle: (event: CulturalEvent) => void;
  collapsed: ReadonlySet<string>;
  onToggleCollapsed: (genre: string) => void;
}) {
  if (state.status === "loading") {
    return (
      <div role="status" aria-label="행사를 불러오는 중" className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <Alert variant="destructive">
        <WarningCircleIcon />
        <AlertTitle>행사를 불러오지 못했습니다</AlertTitle>
        <AlertDescription>잠시 후 다시 시도해 주세요.</AlertDescription>
        <AlertAction>
          <Button size="sm" variant="outline" onClick={retry}>
            다시 시도
          </Button>
        </AlertAction>
      </Alert>
    );
  }

  if (state.events.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <WarningCircleIcon />
          </EmptyMedia>
          <EmptyTitle>이 날은 열리는 행사가 없습니다</EmptyTitle>
          <EmptyDescription>다른 날짜를 골라 보세요.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const groups = groupByGenre(state.events);

  return (
    <div className="flex flex-col gap-6">
      {groups.map(({ genre, events }) => {
        const isCollapsed = collapsed.has(genre);
        const bodyId = `genre-${genre}-body`;
        return (
          <section
            key={genre}
            id={`genre-${genre}`}
            aria-label={genre}
            className="flex scroll-mt-6 flex-col gap-3"
          >
            <div className="flex items-center gap-2 border-b pb-2">
              <h3 className="font-heading text-base font-semibold">{genre}</h3>
              <Badge variant="outline">{events.length > 0 ? `${events.length}건` : "없음"}</Badge>
              {events.length > 0 && (
                <CollapseToggle
                  genre={genre}
                  collapsed={isCollapsed}
                  controls={bodyId}
                  onToggle={() => onToggleCollapsed(genre)}
                />
              )}
            </div>
            {events.length > 0 && (
              <div id={bodyId} hidden={isCollapsed} className="grid gap-3 md:grid-cols-2">
                {events.map((event) => {
                  const inCart = cartIds.has(event.id);
                  return (
                    <Card key={event.id} size="sm" role="article">
                      <CardContent className="flex flex-col gap-3">
                        <EventPreview event={event} />
                        <Button
                          size="sm"
                          variant={inCart ? "secondary" : "outline"}
                          aria-pressed={inCart}
                          aria-label={`${event.title} ${inCart ? "빼기" : "담기"}`}
                          onClick={() => onToggle(event)}
                          className="self-end"
                        >
                          {inCart ? (
                            <>
                              <CheckIcon data-icon="inline-start" />
                              담김 · 빼기
                            </>
                          ) : (
                            <>
                              <PlusIcon data-icon="inline-start" />
                              장바구니에 담기
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function cartLossLabel(events: number, movies: number) {
  const parts = [events > 0 && `행사 ${events}개`, movies > 0 && `영화 ${movies}편`].filter(
    Boolean
  );
  // 편 ends in a consonant (이), 개 in a vowel (가).
  return `${parts.join("와 ")}${movies > 0 ? "이" : "가"}`;
}

function GenreNav({
  events,
  movies,
  onOpen,
}: {
  events: CulturalEvent[];
  movies: NowShowingState;
  onOpen: (genre: string) => void;
}) {
  const links = [
    {
      genre: "영화",
      count: movies.status === "ready" ? movies.data.movies.length : undefined,
    },
    ...groupByGenre(events).map(({ genre, events }) => ({ genre, count: events.length })),
  ];
  return (
    <nav aria-label="장르 바로가기" className="flex flex-wrap gap-2">
      {links.map(({ genre, count }) => (
        <a
          key={genre}
          href={`#genre-${genre}`}
          onClick={() => onOpen(genre)}
          className={buttonVariants({ size: "sm", variant: "outline" })}
        >
          {genre}
          {count !== undefined && <span className="text-muted-foreground">{count}</span>}
        </a>
      ))}
    </nav>
  );
}

function CartPanel({
  cart,
  finalId,
  onRemove,
  onChooseFinal,
}: {
  cart: CulturalEvent[];
  finalId: string | null;
  onRemove: (event: CulturalEvent) => void;
  onChooseFinal: (id: string) => void;
}) {
  return (
    <aside id="cart" aria-label="행사 장바구니" className="scroll-mt-6">
      <Card size="sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCartIcon className="size-4" aria-hidden />
            행사 장바구니
            <Badge variant="secondary">{cart.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {cart.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              아직 담은 행사가 없습니다. 목록에서 관심 있는 행사를 담아 비교해 보세요.
            </p>
          ) : (
            cart.map((event) => {
              const isFinal = event.id === finalId;
              return (
                <div
                  key={event.id}
                  data-final={isFinal}
                  className="flex flex-col gap-3 rounded-lg border p-3 data-[final=true]:border-primary data-[final=true]:ring-1 data-[final=true]:ring-primary"
                >
                  <EventPreview event={event} />
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`${event.title} 빼기`}
                      onClick={() => onRemove(event)}
                    >
                      빼기
                    </Button>
                    <Button
                      size="sm"
                      variant={isFinal ? "default" : "outline"}
                      aria-pressed={isFinal}
                      aria-label={`${event.title} 최종 선택`}
                      onClick={() => onChooseFinal(event.id)}
                    >
                      {isFinal && <CheckIcon data-icon="inline-start" />}
                      {isFinal ? "최종 선택됨" : "이걸로 결정"}
                    </Button>
                  </div>
                  {isFinal &&
                    (event.bookingUrl ? (
                      <a
                        href={event.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ className: "w-full" })}
                      >
                        예약하러 가기
                        <ArrowSquareOutIcon data-icon="inline-end" />
                      </a>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        이 행사에는 예약 링크 정보가 없습니다.
                      </p>
                    ))}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </aside>
  );
}
