"use client";

import { CaretDownIcon, CaretUpIcon } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";

/** Header button that folds a genre group away, leaving only its title row. */
export function CollapseToggle({
  genre,
  collapsed,
  controls,
  onToggle,
}: {
  genre: string;
  collapsed: boolean;
  controls: string;
  onToggle: () => void;
}) {
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-expanded={!collapsed}
      aria-controls={controls}
      aria-label={`${genre} ${collapsed ? "펼치기" : "접기"}`}
      onClick={onToggle}
      className="ml-auto text-muted-foreground"
    >
      {collapsed ? (
        <CaretDownIcon data-icon="inline-start" />
      ) : (
        <CaretUpIcon data-icon="inline-start" />
      )}
      {collapsed ? "펼치기" : "접기"}
    </Button>
  );
}
