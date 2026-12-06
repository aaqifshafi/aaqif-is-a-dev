"use client";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";

const sizes = {
  /** The home link on inner pages. */
  sm: { px: 44, box: "size-11 rounded-xl", mark: "text-base" },
  /** The profile photo, overlapping the sky. */
  lg: { px: 76, box: "size-16 rounded-2xl sm:size-[4.75rem]", mark: "text-2xl" },
} as const;

export type AvatarImageProps = {
  /** The portrait, and the one shown in the dark theme when there's a daylight version. */
  photo: string;
  /** The same portrait by daylight, shown in the light theme. */
  photoLight?: string | null;
  name: string;
  size?: keyof typeof sizes;
  className?: string;
};

/**
 * The profile photo. With a daylight version it follows the theme: the switch
 * is pure CSS on the `dark` class, so the right one is there from the first
 * paint and changes inside the theme's circular reveal. Both are preloaded,
 * so flipping the theme never waits on a download. If a photo fails to load,
 * the initials stand in.
 */
export function AvatarImage({ photo, photoLight, name, size = "lg", className }: AvatarImageProps) {
  const [failed, setFailed] = useState(false);
  const { px, box, mark } = sizes[size];

  if (failed) {
    return (
      <div className={cn("flex shrink-0 items-center justify-center border border-border bg-surface", box, className)}>
        <span className={cn("font-pixel text-on-surface-variant", mark)}>AQ</span>
      </div>
    );
  }

  const portrait = (src: string, theme?: string) => (
    <Image
      src={src}
      alt={`${name}'s avatar`}
      width={px}
      height={px}
      priority
      className={cn("shrink-0 border border-border object-cover", box, theme, className)}
      onError={() => setFailed(true)}
    />
  );

  if (!photoLight) return portrait(photo);
  return (
    <>
      {portrait(photoLight, "dark:hidden")}
      {portrait(photo, "hidden dark:block")}
    </>
  );
}
