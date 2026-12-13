import { GridColumn, GridDivider } from "@/components/grid-frame";
import { Signature } from "@/components/ui/signature";
import { ScrambleLink } from "@/components/scramble-link";
import { VisitorCount } from "@/components/visitor-count";
import { footer } from "@/lib/portfolio-data";

const inspirations = [
  { label: "ui.shadcn.com", href: "https://ui.shadcn.com" },
  { label: "chanhdai.com", href: "https://chanhdai.com" },
  { label: "vercel.com", href: "https://vercel.com" },
  { label: "ui.aceternity.com", href: "https://ui.aceternity.com" },
  { label: "linear.app", href: "https://linear.app" },
  { label: "resend.com", href: "https://resend.com" },
  { label: "emilkowal.ski", href: "https://emilkowal.ski" },
];

const underline =
  "relative transition-colors hover:text-primary after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 after:ease-snappy hover:after:scale-x-100";

export function SiteFooter() {
  return (
    <footer className="w-full">
      <GridDivider />

      {/* Inspired by */}
      <GridColumn className="overflow-hidden pt-8 pb-2">
        <div className="flex flex-wrap items-baseline gap-x-0 gap-y-0.5 font-technical text-[11px] leading-relaxed text-outline">
          <span className="mr-1">Inspired by</span>
          {inspirations.map((item, i) => (
            // The slash rides with the link before it, so a wrapped line never starts with one.
            <span key={item.href} className="inline-flex items-baseline">
              <ScrambleLink
                href={item.href}
                external
                className={`text-outline ${underline}`}
              >
                {item.label}
              </ScrambleLink>
              {i < inspirations.length - 1 && (
                <span aria-hidden className="mx-1.5 select-none text-outline-variant">/</span>
              )}
            </span>
          ))}
        </div>
      </GridColumn>

      {/* Signature */}
      <GridColumn className="flex justify-center pb-6 pt-6">
        <Signature
          text="Aaqif Shafi"
          fontSize={11}
          inView
          className="my-3 cursor-default text-outline/60 transition-colors duration-500 hover:text-outline"
        />
      </GridColumn>

      {/* Bottom bar */}
      <GridColumn className="flex flex-col items-center justify-between gap-4 border-t border-t-border/40 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] font-technical text-[11px] text-outline sm:flex-row sm:items-center">
        <div className="flex flex-wrap justify-center gap-4">
          {footer.links.map((link) => (
            <ScrambleLink key={link.label} href={link.href} external className={`${underline} tap-target`}>
              {link.label}
            </ScrambleLink>
          ))}
          <ScrambleLink href="/llms.txt" external className={`${underline} tap-target`}>
            llms.txt
          </ScrambleLink>
        </div>
        <div className="flex items-center gap-3">
          <VisitorCount separator="trailing" />
          <span>{footer.version}</span>
        </div>
      </GridColumn>
    </footer>
  );
}
