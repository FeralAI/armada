import { useLayoutEffect, useRef } from "react";
import type { NavigationHandle } from "../components/SteamNavigation";

// Waits out the QAM's own focus handling after a remount.
const CLAIM_DELAY_MS = 60;

// A screen that replaces the one holding focus takes it, or Steam leaves focus
// on nothing and B closes the QAM. target picks an element to focus instead of
// the first one; returning null skips the claim.
export function useClaimFocus(target?: (root: HTMLElement) => HTMLElement | null | undefined | false) {
  const nav = useRef<NavigationHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const timer = window.setTimeout(() => {
      if (!root.current || nav.current?.BFocusWithin()) return;
      if (!target) {
        nav.current?.TakeFocus();
        return;
      }
      const element = target(root.current);
      if (element) element.focus();
    }, CLAIM_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return { nav, root };
}
