"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowSquareOutIcon,
  CheckIcon,
  FilmSlateIcon,
  PlusIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";

import { CollapseToggle } from "@/components/event-planner/collapse-toggle";
import { MoviePreview } from "@/components/event-planner/movie-preview";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { parseDateKey } from "@/lib/events/date";
import { CHAINS, type NowShowing, type NowShowingMovie } from "@/lib/movies/movie";

export type NowShowingState =
  | { status: "off" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: NowShowing };

type Loaded = Exclude<NowShowingState, { status: "off" | "loading" }>;

/**
 * The box office is the same for every date in the window, so it is fetched once
 * and only when a date inside the window is selected.
 */
export function useNowShowing(enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; state: Loaded } | null>(null);
  const loaded = result?.attempt === attempt;

  useEffect(() => {
    if (!enabled || loaded) return;
    const controller = new AbortController();
    fetch("/api/movies", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as NowShowing;
        setResult({ attempt, state: { status: "ready", data } });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ attempt, state: { status: "error" } });
      });
    return () => controller.abort();
  }, [enabled, loaded, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const state: NowShowingState = !enabled
    ? { status: "off" }
    : loaded
      ? result.state
      : { status: "loading" };
  return { state, retry };
}

function baseDateLabel(baseDate: string) {
  const date = parseDateKey(baseDate).toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
  });
  return `${date} 기준 서울 박스오피스`;
}

export function MovieSection({
  state,
  retry,
  cartIds,
  onToggle,
  collapsed,
  onToggleCollapsed,
}: {
  state: NowShowingState;
  retry: () => void;
  cartIds: Set<string>;
  onToggle: (movie: NowShowingMovie) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const movies = state.status === "ready" ? state.data.movies : [];

  return (
    <section id="genre-영화" aria-label="영화" className="flex scroll-mt-6 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 border-b pb-2">
        <h3 className="font-heading text-base font-semibold">영화</h3>
        {state.status === "ready" && (
          <>
            <Badge variant="outline">{movies.length > 0 ? `${movies.length}편` : "없음"}</Badge>
            <span className="text-xs text-muted-foreground">
              {baseDateLabel(state.data.baseDate)}
            </span>
          </>
        )}
        <CollapseToggle
          genre="영화"
          collapsed={collapsed}
          controls="genre-영화-body"
          onToggle={onToggleCollapsed}
        />
      </div>

      <div id="genre-영화-body" hidden={collapsed} className="flex flex-col gap-3">
        {state.status === "off" && (
          <p className="text-sm text-muted-foreground">
            현재 상영작은 오늘부터 7일 안의 날짜에서만 볼 수 있어요. 가까운 날짜를 고르면 서울
            박스오피스 상위 영화가 보입니다.
          </p>
        )}

        {state.status === "loading" && (
          <div
            role="status"
            aria-label="현재 상영작을 불러오는 중"
            className="grid gap-3 md:grid-cols-2"
          >
            {Array.from({ length: 2 }, (_, i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        )}

        {state.status === "error" && (
          <Alert variant="destructive">
            <WarningCircleIcon />
            <AlertTitle>현재 상영작을 불러오지 못했습니다</AlertTitle>
            <AlertDescription>잠시 후 다시 시도해 주세요.</AlertDescription>
            <AlertAction>
              <Button size="sm" variant="outline" onClick={retry}>
                다시 시도
              </Button>
            </AlertAction>
          </Alert>
        )}

        {movies.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {movies.map((movie) => {
              const inCart = cartIds.has(movie.id);
              return (
                <Card key={movie.id} size="sm" role="article">
                  <CardContent className="flex flex-col gap-3">
                    <MoviePreview movie={movie} />
                    <Button
                      size="sm"
                      variant={inCart ? "secondary" : "outline"}
                      aria-pressed={inCart}
                      aria-label={`${movie.title} ${inCart ? "빼기" : "담기"}`}
                      onClick={() => onToggle(movie)}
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
                          영화 장바구니에 담기
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function MovieCartPanel({
  cart,
  finalId,
  onRemove,
  onChooseFinal,
}: {
  cart: NowShowingMovie[];
  finalId: string | null;
  onRemove: (movie: NowShowingMovie) => void;
  onChooseFinal: (id: string) => void;
}) {
  return (
    <aside id="movie-cart" aria-label="영화 장바구니" className="scroll-mt-6">
      <Card size="sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FilmSlateIcon className="size-4" aria-hidden />
            영화 장바구니
            <Badge variant="secondary">{cart.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {cart.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              아직 담은 영화가 없습니다. 현재 상영작을 담아 비교해 보세요.
            </p>
          ) : (
            cart.map((movie) => {
              const isFinal = movie.id === finalId;
              return (
                <div
                  key={movie.id}
                  data-final={isFinal}
                  className="flex flex-col gap-3 rounded-lg border p-3 data-[final=true]:border-primary data-[final=true]:ring-1 data-[final=true]:ring-primary"
                >
                  <MoviePreview movie={movie} />
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`${movie.title} 빼기`}
                      onClick={() => onRemove(movie)}
                    >
                      빼기
                    </Button>
                    <Button
                      size="sm"
                      variant={isFinal ? "default" : "outline"}
                      aria-pressed={isFinal}
                      aria-label={`${movie.title} 최종 선택`}
                      onClick={() => onChooseFinal(movie.id)}
                    >
                      {isFinal && <CheckIcon data-icon="inline-start" />}
                      {isFinal ? "최종 선택됨" : "이 영화로 결정"}
                    </Button>
                  </div>
                  {isFinal && (
                    <div className="flex flex-col gap-2">
                      <p className="text-xs text-muted-foreground">
                        예매할 곳을 고르세요. 상영 여부와 지점은 예매 페이지에서 확인할 수
                        있어요.
                      </p>
                      {CHAINS.map((chain) => (
                        <a
                          key={chain.name}
                          href={chain.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonVariants({ variant: "outline", className: "w-full" })}
                        >
                          {chain.name}에서 예매하기
                          <ArrowSquareOutIcon data-icon="inline-end" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </aside>
  );
}
