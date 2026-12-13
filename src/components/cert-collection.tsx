"use client";

import { IconArrowUpRight } from "@tabler/icons-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Image from "next/image";

import { HoverPreview, type PreviewItem } from "@/components/hover-preview";
import { Reveal } from "@/components/reveal";
import { useViewMode } from "@/components/view-mode";
import { useHeightMorph } from "@/hooks/use-height-morph";
import { dateTones, type DateTone } from "@/lib/date-tone";
import { morph } from "@/lib/motion";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { Certification } from "@/types/portfolio";

/** Set through Motion so it's corrected for the item's scale mid-morph (the `rounded-xl` token, 14px). */
const ITEM_RADIUS = 14;

/**
 * A row and a document tile share almost nothing in their arrangement, so
 * each item's box morphs while its contents crossfade: the old face leaves at
 * once, the new one fades in as the box settles.
 */
const face = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { ...morph, duration: 0.32, delay: 0.08 } },
  exit: { opacity: 0, transition: { ...morph, duration: 0.12 } },
};

export type CertCollectionProps = {
  certs: Certification[];
};

/**
 * Certifications as a list of rows or a grid of the certificates themselves
 * (the real scans, each with its title and issuer underneath), morphing
 * between the two like the Work section. Hovering a row opens the preview
 * window with that certificate.
 */
export function CertCollection({ certs }: CertCollectionProps) {
  const { mode } = useViewMode();
  const grid = mode === "grid";
  const frame = useHeightMorph<HTMLDivElement>(mode);
  const tones = dateTones(certs.map((cert) => Number(cert.year)));

  const previews: PreviewItem[] = certs.map((cert) => ({
    id: cert.index,
    label: cert.issuer,
    render: () => <Image src={cert.image} alt="" fill sizes="320px" className="object-cover" />,
  }));

  return (
    <Reveal>
      <MotionConfig transition={morph} reducedMotion="user">
        <div ref={frame} className="[overflow-anchor:none]">
          <HoverPreview items={previews} enabled={!grid} frameClassName="aspect-[297/210]">
            <ul
              className={cn(
                "group/list",
                grid ? "grid grid-cols-2 gap-3 sm:grid-cols-3" : "flex flex-col gap-1",
              )}
            >
              {certs.map((cert, index) => (
                <CertItem key={cert.index} cert={cert} grid={grid} yearTone={tones[index]} />
              ))}
            </ul>
          </HoverPreview>
        </div>
      </MotionConfig>
    </Reveal>
  );
}

type CertItemProps = {
  cert: Certification;
  grid: boolean;
  /** The year's colour: the more recent, the brighter. */
  yearTone: DateTone;
};

function CertItem({ cert, grid, yearTone }: CertItemProps) {
  // A linked certificate is read once, through its link's name; the faces
  // repeat it visually and are hidden from assistive tech.
  const linked = cert.href ? true : undefined;
  return (
    <motion.li
      layout
      data-preview-id={cert.index}
      style={{ borderRadius: ITEM_RADIUS }}
      className={cn(
        "group relative overflow-hidden border",
        "transition-[background-color,border-color,opacity] duration-200 ease-snappy",
        "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ring",
        grid
          ? "border-border bg-surface hover:border-border-strong hover:bg-surface-container-low"
          : "border-transparent hover:bg-surface group-has-[li:hover]/list:opacity-50 hover:opacity-100",
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {grid ? (
          <motion.div key="tile" layout {...face} aria-hidden={linked} className="flex h-full flex-col">
            <div className="relative aspect-[297/210] overflow-hidden border-b border-border bg-background">
              <Image
                src={cert.image}
                alt=""
                fill
                sizes="(min-width: 640px) 208px, 45vw"
                className="object-cover"
              />
            </div>
            <div className="flex min-w-0 grow flex-col justify-between gap-1 px-3 py-2.5">
              <p className="line-clamp-2 font-technical text-xs leading-snug text-primary">{cert.title}</p>
              <p className="flex items-baseline justify-between gap-2 font-technical text-[11px] text-outline">
                <span className="truncate">{cert.issuer}</span>
                <span className={cn("shrink-0 tabular-nums", yearTone)}>{cert.year}</span>
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="row"
            layout
            {...face}
            aria-hidden={linked}
            className="flex items-center justify-between gap-4 px-3 py-3"
          >
            <div className="flex min-w-0 items-baseline gap-3">
              <span aria-hidden className="shrink-0 font-technical text-[11px] text-outline">
                {cert.index}
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="truncate font-technical text-xs text-primary">{cert.title}</p>
                <p className="truncate font-technical text-[11px] text-outline">{cert.issuer}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className={cn("font-technical text-[11px]", yearTone)}>{cert.year}</span>
              {cert.href && (
                <IconArrowUpRight
                  aria-hidden
                  className="size-3.5 text-outline transition-[translate,color] duration-200 ease-snappy group-hover:text-primary [@media(hover:hover)]:group-hover:-translate-y-0.5 [@media(hover:hover)]:group-hover:translate-x-0.5"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {cert.href && (
        <a
          href={cert.href}
          target="_blank"
          rel="noopener noreferrer"
          {...sound("tap")}
          className="absolute inset-0 z-10 outline-none"
        >
          <span className="sr-only">{`${cert.title}, ${cert.issuer}, ${cert.year}, opens in a new tab`}</span>
        </a>
      )}
    </motion.li>
  );
}
