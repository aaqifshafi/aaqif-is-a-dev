export type ActiveBadgeProps = Record<string, never>;

export function ActiveBadge() {
  return (
    <span className="flex shrink-0 items-center gap-1 font-technical text-[11px] text-emerald-700 dark:text-emerald-500">
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full motion-safe:animate-ping rounded-full bg-emerald-500 opacity-75" />
        <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
      </span>
      now
    </span>
  );
}
