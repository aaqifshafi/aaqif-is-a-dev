import Link from "next/link";

import { AvatarImage } from "@/components/avatar-image";
import { ControlDock } from "@/components/control-dock";
import { GridColumn } from "@/components/grid-frame";
import { SkyScene } from "@/components/sky-scene";
import { profile } from "@/lib/portfolio-data";
import { sound } from "@/lib/sound";

export type SiteHeaderProps = {
  /** On the home page the profile owns the photo; inner pages get it as a link home. */
  home?: boolean;
};

/**
 * Top of every page. There is no bar: the sky opens the page, the profile
 * photo overlaps its bottom edge, and the control dock floats on the right of
 * that same row.
 *
 * The dock lives in a zero-height sticky rail placed right under the sky. At
 * rest it sits on the profile row; once the page scrolls that far, the rail
 * holds it at the top of the column, so search, sound and theme stay in reach
 * without a header bar. Siblings, not a wrapper, so the rail sticks against
 * the whole page.
 */
export function SiteHeader({ home = false }: SiteHeaderProps) {
  return (
    <>
      <SkyScene />
      <div className="pointer-events-none sticky top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 h-0">
        <GridColumn className="relative">
          <div className="pointer-events-auto absolute -top-1 right-5 sm:right-6 md:pointer-fine:top-0">
            <ControlDock />
          </div>
        </GridColumn>
      </div>
      {!home && (
        <GridColumn>
          <Link
            href="/"
            aria-label="Home"
            {...sound("tap")}
            className="relative -mt-[1.375rem] inline-flex rounded-xl ring-4 ring-background transition-[scale] duration-150 ease-snappy focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring active:scale-[0.96]"
          >
            <AvatarImage photo={profile.photo} photoLight={profile.photoLight} name={profile.name} size="sm" />
          </Link>
        </GridColumn>
      )}
    </>
  );
}
