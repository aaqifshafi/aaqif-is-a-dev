/**
 * A light haptic tick for toggles on a phone, paired with their click sound.
 *
 * - Android: the Vibration API, one short pulse.
 * - iOS 18+: Safari has no Vibration API, but toggling a native switch
 *   (`<input type="checkbox" switch>`) plays the system haptic, so a hidden
 *   one is clicked through its label and removed again.
 *
 * Touch screens only (`pointer: coarse`): a mouse or trackpad click never
 * buzzes. Call it synchronously inside the user's gesture (before any
 * `await`), or the browser ignores it.
 */
const PULSE_MS = 8;

export function haptic() {
  if (typeof window === "undefined" || !window.matchMedia("(pointer: coarse)").matches) return;

  if (typeof navigator.vibrate === "function") {
    navigator.vibrate(PULSE_MS);
    return;
  }

  const label = document.createElement("label");
  label.hidden = true;
  label.ariaHidden = "true";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.tabIndex = -1;
  label.append(input);
  document.head.append(label);
  label.click();
  label.remove();
}
