import { IconClock, IconMapPin } from "@tabler/icons-react";
import { AvailabilityBadge } from "@/components/availability-badge";
import { AvatarImage } from "@/components/avatar-image";
import { CopyEmail } from "@/components/copy-email";
import { CurrentlyBuilding } from "@/components/currently-building";
import { FloatingHint } from "@/components/floating-hint";
import { GridColumn } from "@/components/grid-frame";
import { LiveClock } from "@/components/live-clock";
import { PixelResident } from "@/components/pixel-resident";
import { Reveal } from "@/components/reveal";
import { ScanlineName } from "@/components/scanline-name";
import { SocialChip } from "@/components/social-chip";
import { TimeGap } from "@/components/time-gap";
import { bootDelay } from "@/lib/motion";
import type { ArrowSpec } from "@/lib/pixel-arrow";
import { profile, socialLinks } from "@/lib/portfolio-data";

/** The strings' hint: from the note, a pixel arrow curling down into the hatched margin below. */
const STRINGS_ARROW = { from: [0, 0], via: [10, 0], to: [10, 15] } as const satisfies ArrowSpec;

/** Intro block: monogram + name, live status line, bio, and contact row. */
export function ProfileHeader() {
  return (
    <header className="relative">
      {/* The photo overlaps the sky's bottom edge; the dock floats on its right. */}
      <GridColumn className="flex flex-col gap-6 pb-14 sm:pb-20">
        <Reveal immediate delay={bootDelay.profile} className="flex flex-col gap-4">
          <AvatarImage
            photo={profile.photo}
            photoLight={profile.photoLight}
            name={profile.name}
            className="-mt-8 ring-4 ring-background sm:-mt-[2.375rem]"
          />
          <div className="flex flex-col gap-0.5">
            <ScanlineName name={profile.name} />
            <span className="font-technical text-xs text-on-surface-variant">
              {"// "}
              {profile.title}
            </span>
          </div>
        </Reveal>

        <Reveal
          immediate
          delay={bootDelay.manifest}
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-technical text-[11px]"
        >
          <AvailabilityBadge
            available={profile.available}
            className="text-[11px]"
          />
          {/* Separators only where the row fits on one line; on a phone it wraps
              and a trailing dot would dangle at the end of the first line. */}
          <span aria-hidden className="hidden text-outline sm:inline">·</span>
          <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <IconMapPin className="size-3 shrink-0" aria-hidden />
            {profile.location}
          </span>
          <span aria-hidden className="hidden text-outline sm:inline">·</span>
          <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <IconClock className="size-3 shrink-0" aria-hidden />
            <LiveClock timeZone={profile.timezone} />
            <TimeGap timeZone={profile.timezone} />
          </span>
        </Reveal>

        <Reveal immediate delay={bootDelay.heroTagline} className="flex flex-col gap-3">
          <p className="text-[13px] leading-[1.8] text-pretty text-on-surface-variant sm:text-sm">
            {profile.tagline}
          </p>
          <CurrentlyBuilding />
        </Reveal>

        <Reveal
          immediate
          delay={bootDelay.social}
          className="flex flex-wrap items-center gap-2"
        >
          {socialLinks.map((link) => (
            <SocialChip
              key={link.label}
              label={link.label}
              href={link.href}
              booking={link.booking}
            />
          ))}
          <CopyEmail email={profile.email} />
        </Reveal>
      </GridColumn>
      <PixelResident />
      {/* The next band's hatched margins are santoor strings. Its top rule is
          this header's bottom edge, so the hint hangs off it: the note in the
          left margin above the rule, the arrow curling down onto the strings.
          Wide screens only, where the margins are wide enough to write in. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
        <div className="relative mx-auto w-full max-w-2xl">
          <FloatingHint
            delay={3400}
            arrow={STRINGS_ARROW}
            label={
              <>
                drag across
                <br />
                {"// the strings"}
              </>
            }
            noteClassName="leading-[1.4]"
            className="-top-10 right-[calc(100%_+_3rem)] hidden flex-col items-end gap-1 lg:flex"
          />
        </div>
      </div>
    </header>
  );
}
