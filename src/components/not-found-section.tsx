import { IconChevronLeft } from "@tabler/icons-react";
import Link from "next/link";

import { SectionShell } from "@/components/sections/section-shell";

export type NotFoundSectionProps = Record<string, never>;

/** The 404 page's body: one titled section, a line of explanation, and the way home. */
export function NotFoundSection() {
  return (
    // The top space clears the dock, which floats on the photo's row.
    <main className="flex w-full grow flex-col pt-8 sm:pt-10">
      <SectionShell id="not-found" kicker="404" title="Page not found" titleAs="h1">
        <p className="max-w-[65ch] font-technical text-[13px] leading-[1.8] text-on-surface-variant sm:text-sm">
          There&apos;s nothing at this address. It may have moved, or the link has a typo.
        </p>
        <Link
          href="/"
          className="relative inline-flex w-fit tap-target items-center gap-1.5 font-technical text-[11px] text-outline transition-colors hover:text-primary"
        >
          <IconChevronLeft aria-hidden className="size-3.5" />
          Home
        </Link>
      </SectionShell>
    </main>
  );
}
