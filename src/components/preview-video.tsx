"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

import type { WorkVideo } from "@/types/portfolio";

export type PreviewVideoProps = {
  video: WorkVideo;
  /** Plays while true; pauses (keeping its place) otherwise. */
  active: boolean;
};

/**
 * A product clip for the hover preview window. It loads nothing but its
 * poster until it's first shown, plays only while it's the preview on show,
 * and under reduced motion stays on the poster.
 */
export function PreviewVideo({ video, active }: PreviewVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (active && !reduce) el.play().catch(() => {});
    else el.pause();
  }, [active, reduce]);

  return (
    <video
      ref={ref}
      poster={video.poster}
      width={video.width}
      height={video.height}
      muted
      loop
      playsInline
      disablePictureInPicture
      preload="none"
      tabIndex={-1}
      className="absolute inset-0 size-full object-cover"
    >
      {video.sources.map((source) => (
        <source key={source.src} src={source.src} type={source.type} />
      ))}
    </video>
  );
}
