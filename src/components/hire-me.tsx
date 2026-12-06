import { HireActions } from "@/components/hire-actions";
import { Reveal } from "@/components/reveal";
import { hire } from "@/lib/portfolio-data";

/**
 * The Hire Me section: a one-line lead, what working together looks like as a
 * numbered list in the site's `01` index style, then the card with the two ways
 * to start. No message form: email and a booked call are what people use.
 */
export function HireMe() {
  return (
    <Reveal className="flex flex-col gap-6">
      <p className="font-technical text-[13px] leading-[1.8] text-pretty text-on-surface-variant sm:text-sm">
        <span className="text-primary">{hire.heading}</span> {hire.intro}
      </p>

      <ol className="flex flex-col divide-y divide-border border-y border-border">
        {hire.offer.map((item, i) => (
          <li key={item} className="flex items-baseline gap-4 py-3">
            <span aria-hidden className="shrink-0 font-technical text-[11px] text-outline tabular-nums">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="font-technical text-xs leading-relaxed text-pretty text-on-surface-variant">{item}</span>
          </li>
        ))}
      </ol>

      <HireActions />
    </Reveal>
  );
}
