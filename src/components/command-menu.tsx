// No "use client": ControlDock, the client boundary, is its one importer.

import { IconSearch } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { CommandPalette, type PaletteInput } from "@/components/command-palette";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useMediaQuery } from "@/hooks/use-media-query";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";

// The platform never changes after load, so there's nothing to subscribe to.
const noopSubscribe = () => () => {};
/** ⌘ on Apple devices, Ctrl elsewhere. Server render assumes ⌘ (the common case here). */
function useIsMac() {
  return useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => true,
  );
}

const TITLE = "Search";
const DESCRIPTION =
  "Search sections, projects, case studies, certificates and links. Use the arrow keys to move and Enter to select.";

/**
 * The panel near the top of the screen, like Spotlight: anchored by its top
 * edge, so the list can grow and shrink with the results without the field
 * moving under the cursor.
 */
const panel =
  "top-[max(4.5rem,14vh)] flex max-h-[calc(100dvh-6rem)] translate-y-0 flex-col gap-0 overflow-hidden rounded-xl border border-border p-0 ring-0 sm:max-w-xl";

export type CommandMenuProps = {
  className?: string;
  /** Told whenever the palette opens or closes (the dock quiets its tooltip meanwhile). */
  onOpenChange?: (open: boolean) => void;
};

/**
 * The dock's Search button and the ⌘K / Ctrl+K palette it opens.
 *
 * Wide screens get a panel near the top, like Spotlight; phones get a bottom
 * sheet that follows the finger and slides away on the iOS drawer curve
 * (Vaul). Opened with a click, the panel settles in from its trigger's side
 * of the page with its scrim (200ms); opened with the keyboard it appears at
 * once, and keyboard closes are instant too: a keyboard tool shouldn't make
 * its user wait.
 */
export function CommandMenu({ className, onOpenChange }: CommandMenuProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState<PaletteInput>("pointer");
  const isMac = useIsMac();
  const wide = useMediaQuery("(min-width: 48rem)");
  /** A section a jump landed on: focus goes there on close. */
  const focusTarget = useRef<HTMLElement | null>(null);
  /** What had focus before the palette opened: it gets focus back otherwise. */
  const restoreTo = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const notify = useEffectEvent((next: boolean) => onOpenChange?.(next));
  useEffect(() => notify(open), [open]);

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    setInput("keyboard");
    if (!open) {
      const active = document.activeElement;
      restoreTo.current = active instanceof HTMLElement && active !== document.body ? active : null;
    }
    setOpen(!open);
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => onShortcut(event);
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const close = useCallback(
    (then?: () => void) => {
      setOpen(false);
      if (!then) return;
      if (wide) then();
      // Vaul gives the page back on the frame after it closes (it pins the
      // body on iOS and restores the scroll position), so wait past that.
      else requestAnimationFrame(() => requestAnimationFrame(then));
    },
    [wide],
  );

  const focusOnClose = useCallback((element: HTMLElement) => {
    focusTarget.current = element;
  }, []);

  /**
   * On close, focus goes to the section a jump landed on, else back to what
   * had it before. Left to Radix it would go to a `DialogTrigger`, which this
   * palette doesn't have, and fall to the page.
   */
  const returnFocus = (event: Event) => {
    event.preventDefault();
    const target = focusTarget.current ?? restoreTo.current;
    focusTarget.current = null;
    restoreTo.current = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
  };

  const keyboard = input === "keyboard";
  const palette = (
    <CommandPalette
      variant={wide ? "dialog" : "sheet"}
      close={close}
      focusOnClose={focusOnClose}
      onInput={setInput}
    />
  );

  return (
    <>
      {/* The dock's lead button. The shortcut hint only shows where there's a keyboard. */}
      <button
        type="button"
        onClick={(e) => {
          // A click from Enter or Space has no pointer detail: that's the keyboard.
          setInput(e.detail === 0 ? "keyboard" : "pointer");
          // Safari doesn't focus a tapped button, so name it as where focus returns.
          restoreTo.current = e.currentTarget;
          setOpen(true);
        }}
        aria-label="Search the site"
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        {...sound("tap")}
        className={cn(
          "relative flex h-9 tap-target-y cursor-pointer items-center gap-2 rounded-full pr-3.5 pl-3 text-primary transition-[color,background-color,scale] duration-150 ease-snappy hover:bg-(--glass-fill-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] md:pointer-fine:h-8 md:pointer-fine:pr-1.5 md:pointer-fine:pl-2.5 md:pointer-fine:text-on-surface-variant md:pointer-fine:hover:text-primary",
          className,
        )}
      >
        <IconSearch aria-hidden className="size-4" />
        <span aria-hidden className="font-technical text-xs md:pointer-fine:text-[11px]">
          Search
        </span>
        <span aria-hidden className="ml-2 hidden items-center gap-0.5 md:pointer-fine:flex">
          <kbd className="rounded-sm bg-primary/6 px-1.5 py-0.5 font-technical text-[10px] leading-none text-on-surface-variant">
            {isMac ? "⌘" : "Ctrl"}
          </kbd>
          <kbd className="rounded-sm bg-primary/6 px-1.5 py-0.5 font-technical text-[10px] leading-none text-on-surface-variant">
            K
          </kbd>
        </span>
      </button>

      {wide ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            showCloseButton={false}
            onEscapeKeyDown={() => setInput("keyboard")}
            onPointerDownOutside={() => setInput("pointer")}
            onCloseAutoFocus={returnFocus}
            className={cn(
              panel,
              keyboard
                ? "transition-none data-closed:animate-none"
                : "origin-top duration-200 starting:-translate-y-1 starting:scale-[0.97] data-closed:scale-[0.98] data-closed:duration-150 data-closed:animate-[presence-hold_150ms]",
            )}
            overlayClassName={
              keyboard
                ? "transition-none data-closed:animate-none"
                : "duration-200 data-closed:duration-150 data-closed:animate-[presence-hold_150ms]"
            }
          >
            <DialogTitle className="sr-only">{TITLE}</DialogTitle>
            <DialogDescription className="sr-only">{DESCRIPTION}</DialogDescription>
            {palette}
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent
            ref={sheetRef}
            // Browsing comes first on a phone: the field waits for a tap, so
            // the keyboard doesn't cover half the list the moment it opens.
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              sheetRef.current?.focus({ preventScroll: true });
            }}
            onCloseAutoFocus={returnFocus}
            className="h-[85dvh]"
          >
            <DrawerTitle className="sr-only">{TITLE}</DrawerTitle>
            <DrawerDescription className="sr-only">{DESCRIPTION}</DrawerDescription>
            {palette}
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
}
