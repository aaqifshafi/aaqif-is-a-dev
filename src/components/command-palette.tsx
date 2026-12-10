// No "use client": this renders only inside CommandMenu's client tree.

import { getCalApi } from "@calcom/embed-react";
import {
  IconArrowUpRight,
  IconBook,
  IconBrandGithub,
  IconCalendarEvent,
  IconCpu,
  IconFileText,
  IconHome,
  IconHourglassLow,
  IconMail,
  IconMoon,
  IconRosetteDiscountCheck,
  IconScan,
  IconStack2,
  IconSun,
  IconTimeline,
} from "@tabler/icons-react";
import { usePathname, useRouter } from "next/navigation";
import { type ComponentType, type ReactNode, useEffect, useState } from "react";

import { MorphIcon } from "@/components/morph-icon";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { WorkLogoTile } from "@/components/work-logo-tile";
import { useCopy } from "@/hooks/use-copy";
import { useMediaQuery } from "@/hooks/use-media-query";
import { centreOf, useToggleTheme } from "@/hooks/use-toggle-theme";
import { toggleInspect, toggleSlowMotion } from "@/lib/craft-modes";
import { certifications, profile, socialLinks, work } from "@/lib/portfolio-data";
import { play, sound } from "@/lib/sound";
import { cn } from "@/lib/utils";

/** How the palette was last driven. Keyboard use opens and closes it instantly. */
export type PaletteInput = "keyboard" | "pointer";

type IconType = ComponentType<{ className?: string }>;

/** One row: what it shows, what search matches, and what choosing it does. */
type Row = {
  /** cmdk's value: unique, and the first thing search matches. */
  value: string;
  keywords?: string[];
  label: string;
  /** A quiet detail after the label: a role, a host, an issuer. */
  meta?: string;
  /** The leading tile. */
  icon: ReactNode;
  /** What Enter does, named in the footer. */
  action: string;
  /** Opens in a new tab, which a trailing arrow says. */
  external?: boolean;
  /** Trailing content (a keycap, the address) in place of the arrow. */
  trailing?: ReactNode;
  /** Plays its own sound (copy and theme have outcomes of their own). */
  silent?: boolean;
  run: () => void;
};

type Group = { heading: string; rows: Row[] };

type Section = { id: string; label: string; icon: IconType; keywords?: string[] };

/** Homepage sections, in page order. `id` matches each SectionShell's id. */
const sections: Section[] = [
  { id: "stack", label: "Tech Stack", icon: IconCpu, keywords: ["tools", "skills"] },
  { id: "contributions", label: "Contributions", icon: IconTimeline, keywords: ["github", "activity", "commits"] },
  { id: "work", label: "Work", icon: IconStack2, keywords: ["experience", "projects", "jobs"] },
  { id: "certifications", label: "Certifications", icon: IconRosetteDiscountCheck, keywords: ["credentials", "courses"] },
  { id: "contact", label: "Contact", icon: IconMail, keywords: ["get in touch", "message", "hire"] },
];

const projects = work.filter((project) => !project.hidden);

/** How long "Copied" shows before the palette goes (ms). */
const COPIED_MS = 900;

/**
 * Touch has no selection to show until there's a query: browsing, the first
 * row stays plain, and a row darkens only while it's pressed. With a query,
 * the top hit is marked, since the keyboard's Go key opens it.
 */
const row =
  "pointer-coarse:group-data-browsing/palette:data-selected:text-on-surface pointer-coarse:group-data-browsing/palette:data-selected:not-active:bg-transparent";

/** Lowercase words, split at anything that isn't a letter or a digit. */
const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Spotlight-style search: every word typed has to start a word of the row's
 * name or keywords. (cmdk's default fuzzy match had "cer" find Work, through
 * the c, e and r in "experience, projects".) A name match ranks above a
 * keyword match, a name that starts with the query ranks first, and letters
 * inside the name ("folio") find it last, from four on ("git" isn't Digital).
 */
function match(value: string, search: string, keywords: string[] = []) {
  const query = search.trim().toLowerCase();
  const name = value.toLowerCase();
  const terms = wordsOf(query);
  // Only symbols typed ("@", "."): look for them as written.
  if (terms.length === 0) {
    return [name, ...keywords.map((k) => k.toLowerCase())].some((text) => text.includes(query))
      ? 0.5
      : 0;
  }
  const nameWords = wordsOf(value);
  const keywordWords = keywords.flatMap(wordsOf);
  let score = 0;
  for (const term of terms) {
    if (nameWords.some((word) => word.startsWith(term))) score += 1;
    else if (keywordWords.some((word) => word.startsWith(term))) score += 0.5;
    else if (term.length >= 4 && name.includes(term)) score += 0.25;
    else return 0;
  }
  return (score / terms.length) * 0.9 + (name.startsWith(query) ? 0.1 : 0);
}

/** Group labels hold to the top of the list while their rows scroll under. */
const group =
  "**:[[cmdk-group-heading]]:sticky **:[[cmdk-group-heading]]:top-0 **:[[cmdk-group-heading]]:z-10 **:[[cmdk-group-heading]]:bg-popover";

/** A small neutral tile for a row's icon, the same size as a project's logo tile. */
function Tile({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-on-surface-variant group-data-selected/command-item:text-primary [&_svg]:size-3.5"
    >
      {children}
    </span>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd
      data-slot="kbd"
      className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-primary/8 px-1 font-technical text-[10px] leading-none text-on-surface-variant"
    >
      {children}
    </kbd>
  );
}

function PaletteRow({ row: entry }: { row: Row }) {
  return (
    <CommandItem
      value={entry.value}
      keywords={entry.keywords}
      onSelect={() => {
        if (!entry.silent) play("tap");
        entry.run();
      }}
      className={row}
    >
      {entry.icon}
      {/* One line for the label and its detail. A detail that doesn't fit in
          full wraps onto a second line, which is clipped, rather than taking
          room from the label or showing as a sliver. */}
      <span className="flex h-[1lh] min-w-0 flex-1 flex-wrap items-baseline gap-x-3 overflow-hidden">
        <span className="max-w-full truncate">{entry.label}</span>
        {entry.meta && (
          <span className="text-[11px] whitespace-nowrap text-outline">{entry.meta}</span>
        )}
      </span>
      {entry.trailing ??
        (entry.external && (
          <CommandShortcut>
            <IconArrowUpRight aria-hidden className="size-3.5" />
            <span className="sr-only">, opens in a new tab</span>
          </CommandShortcut>
        ))}
    </CommandItem>
  );
}

export type CommandPaletteProps = {
  /** A Spotlight-style panel on wide screens, a bottom sheet on phones. */
  variant: "dialog" | "sheet";
  /**
   * Close the palette, then run `then` once the page can move: at once beside
   * the dialog, a couple of frames later under the sheet (which pins the page
   * while it's up on iOS and hands it back as it closes).
   */
  close: (then?: () => void) => void;
  /** Where focus goes once the palette has closed, instead of the trigger. */
  focusOnClose: (element: HTMLElement) => void;
  /** Reports each keyboard or pointer action, which decides the close motion. */
  onInput: (input: PaletteInput) => void;
};

/**
 * Everything on the site in one searchable list: sections, projects, case
 * studies, actions, pages and certificates. A project's logo blooms into its
 * brand color while its row is selected; on wide screens the list's height
 * follows the results as you type, and the footer names what Enter will do.
 * Rows never stagger in: the panel arrives with them already in place.
 */
export function CommandPalette({ variant, close, focusOnClose, onInput }: CommandPaletteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isDark, toggle } = useToggleTheme();
  const touch = useMediaQuery("(pointer: coarse)");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const { copied, copy } = useCopy(profile.email, COPIED_MS);
  /** Set once the email is copied: the palette stays up a beat, then goes. */
  const [leaving, setLeaving] = useState(false);
  const sheet = variant === "sheet";

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => close(), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [leaving, close]);

  const scrollBehavior = (): ScrollBehavior =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

  /**
   * Jump to a homepage section, and move focus into it so keyboard and
   * screen-reader users land there too. From another page, go home with the hash.
   */
  const goToSection = (id: string) => {
    if (pathname !== "/") {
      close(() => router.push(id === "top" ? "/" : `/#${id}`));
      return;
    }
    close(() => {
      if (id === "top") {
        window.scrollTo({ top: 0, behavior: scrollBehavior() });
        history.replaceState(null, "", "/");
        return;
      }
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ block: "start", behavior: scrollBehavior() });
      history.replaceState(null, "", `#${id}`);
      focusOnClose(target);
    });
  };

  // Popups must open inside the select event, or browsers block them.
  const goExternal = (href: string) => {
    window.open(href, "_blank", "noopener,noreferrer");
    close();
  };

  const goInternal = (href: string) => close(() => router.push(href));

  const copyEmail = async () => {
    if (!(await copy())) {
      // Clipboard blocked: hand over to the mail client instead.
      window.location.assign(`mailto:${profile.email}`);
      close();
      return;
    }
    // Stay up a beat so the check is seen (and announced), then go.
    setLeaving(true);
  };

  const bookCall = () =>
    close(async () => {
      const cal = await getCalApi({ namespace: "book-call" });
      cal("modal", { calLink: profile.calLink, config: { layout: "month_view" } });
    });

  const nextTheme = isDark ? "light" : "dark";
  const themeValue = `Switch to ${nextTheme} theme`;

  // Like the dock's toggle and the moon: the new theme grows out of the row
  // (found by the value cmdk writes on it, so a tap, a click and Enter agree).
  const switchTheme = () => {
    const rowEl = document.querySelector(`[cmdk-item][data-value="${CSS.escape(themeValue)}"]`);
    close();
    toggle(rowEl ? centreOf(rowEl) : undefined);
  };

  const groups: Group[] = [
    {
      heading: "Sections",
      rows: [
        {
          value: "Home",
          keywords: ["top", "start", "about"],
          label: "Home",
          icon: (
            <Tile>
              <IconHome />
            </Tile>
          ),
          action: "Jump to section",
          run: () => goToSection("top"),
        },
        ...sections.map((section) => ({
          value: section.label,
          keywords: section.keywords,
          label: section.label,
          icon: (
            <Tile>
              <section.icon />
            </Tile>
          ),
          action: "Jump to section",
          run: () => goToSection(section.id),
        })),
      ],
    },
    {
      heading: "Projects",
      rows: projects.map((project) => ({
        value: project.company,
        keywords: [project.role, project.liveLabel ?? "", ...project.tags],
        label: project.company,
        meta: project.liveLabel ?? project.role,
        icon: <WorkLogoTile icon={project.icon} bloomOn="selected" className="size-6 rounded-md" />,
        action: project.liveUrl ? "Open site" : "Open",
        external: Boolean(project.liveUrl),
        run: () =>
          project.liveUrl ? goExternal(project.liveUrl) : goInternal(`/work/${project.slug}`),
      })),
    },
    {
      heading: "Case studies",
      rows: projects.map((project) => ({
        value: `${project.company} case study`,
        keywords: ["case study", project.role, ...project.tags],
        label: project.company,
        meta: "Case study",
        icon: <WorkLogoTile icon={project.icon} bloomOn="selected" className="size-6 rounded-md" />,
        action: "Read case study",
        run: () => goInternal(`/work/${project.slug}`),
      })),
    },
    {
      heading: "Actions",
      rows: [
        {
          value: "Copy email",
          keywords: [profile.email, "mail", "contact"],
          label: copied ? "Copied" : "Copy email",
          icon: (
            <Tile>
              <MorphIcon name={copied ? "check" : "copy"} />
            </Tile>
          ),
          action: copied ? "Copied" : "Copy email",
          trailing: <CommandShortcut className="min-w-0 truncate">{profile.email}</CommandShortcut>,
          silent: true,
          run: copyEmail,
        },
        {
          value: "Book a call",
          keywords: ["schedule", "meeting", "cal", "chat"],
          label: "Book a call",
          icon: (
            <Tile>
              <IconCalendarEvent />
            </Tile>
          ),
          action: "Book a call",
          run: bookCall,
        },
        {
          value: themeValue,
          keywords: ["theme", "dark", "light", "mode", "appearance"],
          label: themeValue,
          icon: <Tile>{nextTheme === "light" ? <IconSun /> : <IconMoon />}</Tile>,
          action: "Switch theme",
          trailing: (
            <CommandShortcut aria-hidden className="pointer-coarse:hidden">
              <Key>T</Key>
            </CommandShortcut>
          ),
          silent: true,
          run: switchTheme,
        },
        {
          value: "Inspect the build",
          keywords: ["inspect", "grid", "tokens", "devtools", "design", "spacing"],
          label: "Inspect the build",
          meta: "grid & tokens",
          icon: (
            <Tile>
              <IconScan />
            </Tile>
          ),
          action: "Toggle inspect",
          trailing: (
            <CommandShortcut aria-hidden className="pointer-coarse:hidden">
              <Key>I</Key>
            </CommandShortcut>
          ),
          run: () => close(toggleInspect),
        },
        {
          value: "Slow motion",
          keywords: ["slow", "motion", "animation", "easing", "shift"],
          label: "Slow motion",
          meta: "every animation at 0.1×",
          icon: (
            <Tile>
              <IconHourglassLow />
            </Tile>
          ),
          action: "Toggle slow motion",
          trailing: (
            <CommandShortcut aria-hidden className="pointer-coarse:hidden">
              <Key>⇧</Key>
            </CommandShortcut>
          ),
          run: () => close(toggleSlowMotion),
        },
      ],
    },
    {
      heading: "Pages & links",
      rows: [
        {
          value: "Blog",
          keywords: ["writing", "posts", "articles"],
          label: "Blog",
          icon: (
            <Tile>
              <IconBook />
            </Tile>
          ),
          action: "Open",
          run: () => goInternal("/blog"),
        },
        ...socialLinks
          .filter((link) => !link.booking)
          .map((link) => ({
            value: `${link.label} profile`,
            keywords: ["social", link.label],
            label: link.label,
            icon: <Tile>{link.label === "GitHub" ? <IconBrandGithub /> : <IconArrowUpRight />}</Tile>,
            action: "Open profile",
            external: true,
            run: () => goExternal(link.href),
          })),
        {
          value: "llms.txt",
          keywords: ["ai", "llm", "summary"],
          label: "llms.txt",
          icon: (
            <Tile>
              <IconFileText />
            </Tile>
          ),
          action: "Open",
          external: true,
          run: () => goExternal("/llms.txt"),
        },
      ],
    },
    {
      heading: "Certifications",
      rows: certifications.map((cert) => ({
        value: cert.title,
        keywords: [cert.issuer, cert.year, "certificate", "certification"],
        label: cert.title,
        meta: cert.issuer,
        icon: (
          <Tile>
            <IconRosetteDiscountCheck />
          </Tile>
        ),
        action: cert.href ? "View certificate" : "Jump to section",
        external: Boolean(cert.href),
        run: () => (cert.href ? goExternal(cert.href) : goToSection("certifications")),
      })),
    },
  ];

  // cmdk ranks the rows inside each group but never reorders the groups (its
  // 1.1 sort looks a group up by an id it doesn't write), so with a query the
  // group holding the best match leads, and its top row is what Enter opens.
  const best = (g: Group) => Math.max(0, ...g.rows.map((r) => match(r.value, query, r.keywords)));
  const ranked = query.trim() ? [...groups].sort((a, b) => best(b) - best(a)) : groups;

  const actions = new Map(groups.flatMap((g) => g.rows.map((r) => [r.value.toLowerCase(), r.action])));
  const action = actions.get(selected.toLowerCase());

  return (
    <Command
      value={selected}
      onValueChange={setSelected}
      filter={match}
      loop
      disablePointerSelection={touch}
      data-browsing={query ? undefined : ""}
      onKeyDown={(e) => {
        if (e.key === "Enter") onInput("keyboard");
      }}
      onPointerDown={() => onInput("pointer")}
      className={cn("group/palette", sheet && "min-h-0 flex-1")}
    >
      {sheet ? (
        <div className="flex shrink-0 items-center gap-1 px-4 pt-3 pb-2">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search"
            aria-label="Search"
            enterKeyHint="go"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            wrapperClassName="h-10 rounded-xl bg-primary/6 px-3"
          />
          <button
            type="button"
            onClick={() => close()}
            {...sound("tap")}
            className="h-10 shrink-0 rounded-lg px-2.5 text-sm text-primary transition-opacity duration-150 ease-snappy active:opacity-50"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search projects, sections, links…"
            aria-label="Search"
            enterKeyHint="go"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <button
            type="button"
            aria-label="Close"
            onClick={() => close()}
            {...sound("tap")}
            className="hidden shrink-0 rounded-sm transition-opacity duration-150 ease-snappy hover:opacity-70 active:scale-[0.97] pointer-fine:inline-flex"
          >
            <Key>esc</Key>
          </button>
        </div>
      )}

      {/* No top padding: rows would show through it above a held group label.
          The scroll padding is that label's height, so a row the arrow keys
          bring into view lands below it, not under it. */}
      <CommandList
        className={cn(
          "scroll-pt-9 pb-2",
          sheet
            ? "min-h-0 flex-1"
            : "h-(--cmdk-list-height) max-h-[min(25rem,56vh)] transition-[height] duration-150 ease-snappy",
        )}
      >
        <CommandEmpty>
          <p className="break-words text-primary">No results for “{query}”</p>
          <p className="mt-1.5 text-[11px] text-outline">Try a project, a section or a certificate.</p>
        </CommandEmpty>
        {ranked.map((g) => (
          <CommandGroup key={g.heading} heading={g.heading} className={group}>
            {g.rows.map((entry) => (
              <PaletteRow key={entry.value} row={entry} />
            ))}
          </CommandGroup>
        ))}
      </CommandList>

      {!sheet && (
        <div
          aria-hidden
          className="hidden h-10 shrink-0 items-center justify-between gap-4 border-t border-border px-4 text-[11px] text-outline pointer-fine:flex"
        >
          <span className="flex items-center gap-1">
            <Key>↑</Key>
            <Key>↓</Key>
            <span className="ml-1">Move</span>
          </span>
          {action && (
            <span className="flex items-center gap-2 text-on-surface-variant">
              {action}
              <Key>↵</Key>
            </span>
          )}
        </div>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {copied ? `Email address ${profile.email} copied` : ""}
      </p>
    </Command>
  );
}
