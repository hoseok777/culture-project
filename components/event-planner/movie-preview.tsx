import { FilmSlateIcon } from "@phosphor-icons/react";

import { Badge } from "@/components/ui/badge";
import type { NowShowingMovie } from "@/lib/movies/movie";

const MISSING = "정보 없음";

function list(values: string[]) {
  return values.length ? values.join(", ") : MISSING;
}

/** Preview fields shared by the now-showing list and the movie cart. */
export function MoviePreview({ movie }: { movie: NowShowingMovie }) {
  return (
    <div className="flex min-w-0 gap-3">
      {/* KOBIS has no posters. */}
      <div className="flex aspect-[3/4] w-20 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <FilmSlateIcon className="size-6" aria-hidden />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start gap-2">
          <Badge variant="secondary" className="shrink-0">
            {movie.rank}위
          </Badge>
        </div>
        <h3 className="font-heading text-sm leading-snug font-semibold break-keep">
          {movie.title}
        </h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <dt>개봉</dt>
          <dd className="text-foreground">{movie.openDate ?? MISSING}</dd>
          <dt>누적 관객</dt>
          <dd className="text-foreground">
            {movie.audienceTotal !== undefined
              ? `${movie.audienceTotal.toLocaleString("ko-KR")}명`
              : MISSING}
          </dd>
          <dt>장르</dt>
          <dd className="break-keep text-foreground">{list(movie.genres)}</dd>
          <dt>상영 시간</dt>
          <dd className="text-foreground">
            {movie.runtimeMinutes !== undefined ? `${movie.runtimeMinutes}분` : MISSING}
          </dd>
          <dt>관람 등급</dt>
          <dd className="text-foreground">{movie.watchGrade ?? MISSING}</dd>
          <dt>감독</dt>
          <dd className="break-keep text-foreground">{list(movie.directors)}</dd>
        </dl>
      </div>
    </div>
  );
}
