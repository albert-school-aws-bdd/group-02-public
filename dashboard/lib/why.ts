// "Why this number?": every chart element that can be clicked also explains itself in a hover card.
// The card asks the element what its click would do (a dry run of the click), so it always shows
// exactly the papers the click would list: same filters, same count.

import type { Filters } from "./explore";

export type Patch = Partial<Omit<Filters, "x">> & { x?: Record<string, string> };

/** Chart elements that explain themselves: clickable, with a data-tip sentence, not a link or a control. */
export const WHY_SEL = 'button[data-tip]:not(.info):not(.save-btn), [role="button"][data-tip], [data-why]';

/** Set while the card asks an element what its click would do: `pick` then records the patch and does not navigate. */
export const whyDry: { on: boolean; patch: Patch | null } = { on: false, patch: null };

export function patchOf(el: Element): Patch | null {
  const attr = el.getAttribute("data-why");
  if (attr) {
    try {
      return JSON.parse(attr) as Patch;
    } catch {
      return null;
    }
  }
  if (el.tagName === "A" || el.hasAttribute("disabled") || el.closest("[data-nodl]")) return null;
  whyDry.on = true;
  whyDry.patch = null;
  try {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  } finally {
    whyDry.on = false;
  }
  const p = whyDry.patch;
  whyDry.patch = null;
  return p;
}
