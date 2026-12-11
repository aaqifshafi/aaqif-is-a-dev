import { useTheme } from "next-themes";
import { useCallback } from "react";

import { useMounted } from "@/hooks/use-mounted";
import { haptic } from "@/lib/haptics";
import { play } from "@/lib/sound";
import { setThemeWithTransition, type RevealOrigin } from "@/lib/theme";

/**
 * Flip between light and dark with the site's sound and circular reveal.
 * Shared by the dock's toggle, the `T` shortcut and the moon in the header
 * scene; a click passes its control's centre so the new theme grows from
 * there. `isDark` assumes dark until mounted, matching the server render.
 */
export function useToggleTheme() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const isDark = !mounted || resolvedTheme === "dark";

  const toggle = useCallback(
    (origin?: RevealOrigin) => {
      // Mid-reveal this turns the reveal around, so sound where it's heading.
      const heading = setThemeWithTransition(setTheme, isDark ? "light" : "dark", origin);
      // Lights on rises, lights off falls; a phone also feels it.
      play(heading === "light" ? "toggle-on" : "toggle-off");
      haptic();
    },
    [isDark, setTheme],
  );

  return { isDark, toggle };
}

/** The centre of an element in viewport px: where a clicked control's reveal starts. */
export function centreOf(element: Element): RevealOrigin {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}
