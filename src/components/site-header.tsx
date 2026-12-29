import Link from "next/link";

import { AvatarImage } from "@/components/avatar-image";
import { ControlDock } from "@/components/control-dock";
import { GridColumn } from "@/components/grid-frame";
import { profile } from "@/lib/portfolio-data";
import { sound } from "@/lib/sound";

export type SiteHeaderProps = {
  /** On the home page the profile owns the photo; inner pages get it as a link home. */
  home?: boolean;
};

/**
 * Top of every page, over the foot of the eclipse (in the layout). There is no
 * bar: the profile photo rises into the melting glass, and the control dock
 * floats on the right of that same row, catching its light.
 *
 * The dock lives in a zero-height sticky rail at the top of the content. At
 * rest it sits on the profile row; once the page scrolls that far, the rail
 * holds it at the top of the column, so search, sound and theme stay in reach
 * without a header bar. Siblings, not a wrapper, so the rail sticks against
 * the whole page.
 */
export function SiteHeader({ home = false }: SiteHeaderProps) {
  return (
    <>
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
            className="relative -mt-[1.375rem] inline-flex rounded-xl transition-[scale] duration-150 ease-snappy focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring active:scale-[0.96]"
          >
            <AvatarImage photo={profile.photo} photoLight={profile.photoLight} name={profile.name} size="sm" />
          </Link>
        </GridColumn>
      )}
    </>
  );
}
