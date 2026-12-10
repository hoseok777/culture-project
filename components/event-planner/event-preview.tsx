import Image from "next/image";
import { ImageIcon } from "@phosphor-icons/react";

import { Badge } from "@/components/ui/badge";
import type { CulturalEvent } from "@/lib/events/event";

const MISSING = "정보 없음";

function feeLabel(event: CulturalEvent) {
  if (event.isFree) return "무료";
  return event.fee ?? MISSING;
}

function placeLabel(event: CulturalEvent) {
  const parts = [event.place, event.district].filter(Boolean);
  return parts.length ? parts.join(" · ") : MISSING;
}

/** Preview fields shared by the event list and the cart. */
export function EventPreview({ event }: { event: CulturalEvent }) {
  return (
    <div className="flex min-w-0 gap-3">
      <div className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-md bg-muted">
        {event.imageUrl ? (
          <Image
            src={event.imageUrl}
            alt={event.title}
            fill
            sizes="80px"
            unoptimized
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageIcon className="size-6" aria-hidden />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start gap-2">
          <Badge variant="secondary" className="shrink-0">
            {event.genre}
          </Badge>
        </div>
        <h3 className="font-heading text-sm leading-snug font-semibold break-keep">
          {event.title}
        </h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <dt>기간</dt>
          <dd className="text-foreground">
            {event.startDate} ~ {event.endDate}
          </dd>
          <dt>장소</dt>
          <dd className="break-keep text-foreground">{placeLabel(event)}</dd>
          <dt>요금</dt>
          <dd className="line-clamp-2 text-foreground">{feeLabel(event)}</dd>
          <dt>운영</dt>
          <dd className="line-clamp-2 text-foreground">{event.time ?? MISSING}</dd>
        </dl>
      </div>
    </div>
  );
}
