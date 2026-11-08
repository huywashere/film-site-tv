import { findNextFocus, type FocusDirection } from "@netphim/focus-navigation";
import { useEffect } from "react";

const FOCUSABLE_SELECTOR = "[data-tv-focusable='true']:not([disabled])";
const FOCUS_MEMORY_KEY = "netphim-tv:last-focus";
const focusRoot = () => { const scopes = document.querySelectorAll('[data-tv-focus-scope]'); return scopes[scopes.length - 1] || document; };

const isVisible = (element: HTMLElement) => {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && element.offsetParent !== null && !element.closest('[inert]') && !element.closest('.tv-player__osd:not(.tv-player__osd--visible)');
};

const getFocusableElements = () =>
  Array.from(focusRoot().querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    isVisible,
  );

const getFocusRow = (element: HTMLElement) => {
  const row = Number(element.dataset.focusRow);
  return Number.isFinite(row) ? row : undefined;
};

const toDirection = (key: string): FocusDirection | undefined => {
  switch (key) {
    case "ArrowLeft":
      return "left";
    case "ArrowRight":
      return "right";
    case "ArrowUp":
      return "up";
    case "ArrowDown":
      return "down";
    default:
      return undefined;
  }
};

export function useRemoteNavigation(ready: boolean, scope = 'home') {
  useEffect(() => {
    if (!ready) return;

    const focusInitialElement = () => {
      const rememberedId = scope === 'home' ? sessionStorage.getItem(FOCUS_MEMORY_KEY) : null;
      const remembered = rememberedId
        ? document.querySelector<HTMLElement>(
            `[data-focus-id="${CSS.escape(rememberedId)}"]`,
          )
        : null;
      const preferred = focusRoot().querySelector<HTMLElement>(
        "[data-tv-focus-default='true']",
      );
      (remembered && isVisible(remembered) ? remembered : preferred || getFocusableElements()[0])?.focus();
    };

    const initialFocusId = window.setTimeout(focusInitialElement, 0);

    const handleFocus = (event: FocusEvent) => {
      const element = event.target as HTMLElement | null;
      const id = element?.dataset.focusId;
      if (!id) return;
      if (scope === 'home') sessionStorage.setItem(FOCUS_MEMORY_KEY, id);
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      element.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const direction = toDirection(event.key);
      if (event.defaultPrevented) return;
      if ((event.target as HTMLElement)?.tagName === 'INPUT' && ['ArrowLeft', 'ArrowRight', 'Backspace'].includes(event.key)) return;

      // Hỗ trợ phím OK / D-pad Center trên các remote TV đặc thù (Fire TV, Android Box, Tizen)
      if (event.key === "Select" || event.keyCode === 23) {
        const current = document.activeElement as HTMLElement | null;
        if (current && current.dataset.tvFocusable === "true" && current.tagName !== "INPUT") {
          event.preventDefault();
          current.click();
          return;
        }
      }
      if (direction) {
        event.preventDefault();
        const elements = getFocusableElements();
        const current = document.activeElement as HTMLElement | null;

        if (!current || !elements.includes(current)) {
          elements[0]?.focus();
          return;
        }

        const currentRect = current.getBoundingClientRect();
        const next = findNextFocus(
          {
            id: current.dataset.focusId ?? "current",
            row: getFocusRow(current),
            left: currentRect.left,
            top: currentRect.top,
            width: currentRect.width,
            height: currentRect.height,
          },
          elements.map((element, index) => {
            const rect = element.getBoundingClientRect();
            return {
              id: element.dataset.focusId ?? `focus-${index}`,
              row: getFocusRow(element),
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            };
          }),
          direction,
        );

        if (next) {
          elements.find((element) => element.dataset.focusId === next.id)?.focus();
        }
        return;
      }

      if (
        event.key === "Escape" ||
        event.key === "Backspace" ||
        event.key === "BrowserBack"
      ) {
        event.preventDefault();
        if (scope === 'home') document.querySelector<HTMLElement>('[data-tv-focus-default]')?.focus();
      }
    };

    document.addEventListener("focusin", handleFocus);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(initialFocusId);
      document.removeEventListener("focusin", handleFocus);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [ready, scope]);
}
