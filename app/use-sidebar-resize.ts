import { useEffect, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

export const SIDEBAR_MIN_WIDTH = 196;
export const SIDEBAR_MAX_WIDTH = 360;

const SIDEBAR_DEFAULT_WIDTH = 232;
const SIDEBAR_COLLAPSE_THRESHOLD = 156;
const SIDEBAR_STEP = 16;
const SIDEBAR_STORAGE_KEY = "citizenz.sidebar-layout";
const DESKTOP_RESIZE_QUERY = "(min-width: 1181px)";

type StoredSidebarLayout = {
  width: number;
  collapsed: boolean;
};

function clampWidth(width: number) {
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width));
}

function canResizeSidebar() {
  return window.matchMedia(DESKTOP_RESIZE_QUERY).matches;
}

export function useSidebarResize() {
  const [width, setWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
  const [collapsed, setCollapsed] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);

  useEffect(() => {
    const loadPreference = window.setTimeout(() => {
      try {
        const storedValue = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
        if (storedValue) {
          const storedLayout = JSON.parse(storedValue) as Partial<StoredSidebarLayout>;
          if (typeof storedLayout.width === "number" && Number.isFinite(storedLayout.width)) {
            setWidth(clampWidth(storedLayout.width));
          }
          if (typeof storedLayout.collapsed === "boolean") {
            setCollapsed(storedLayout.collapsed);
          }
        }
      } catch {
        // A blocked or malformed local preference should not prevent the dashboard from loading.
      }
      setPreferenceLoaded(true);
    }, 0);

    return () => window.clearTimeout(loadPreference);
  }, []);

  useEffect(() => {
    if (!preferenceLoaded) return;
    try {
      window.localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        JSON.stringify({ width, collapsed } satisfies StoredSidebarLayout),
      );
    } catch {
      // The layout still works when browser storage is unavailable.
    }
  }, [collapsed, preferenceLoaded, width]);

  function expand() {
    setCollapsed(false);
  }

  function collapse() {
    setCollapsed(true);
  }

  function resizeFromPointer(clientX: number) {
    if (clientX < SIDEBAR_COLLAPSE_THRESHOLD) {
      setCollapsed(false);
      setWidth(SIDEBAR_MIN_WIDTH);
      return;
    }

    setCollapsed(false);
    setWidth(clampWidth(clientX));
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !canResizeSidebar()) return;
    event.preventDefault();
    setIsResizing(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    resizeFromPointer(event.clientX);
  }

  function releasePointerCapture(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    setIsResizing(false);
    releasePointerCapture(event);
    if (event.clientX < SIDEBAR_COLLAPSE_THRESHOLD) {
      collapse();
    }
  }

  function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
    setIsResizing(false);
    releasePointerCapture(event);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!canResizeSidebar()) return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (collapsed || width <= SIDEBAR_MIN_WIDTH) {
        collapse();
      } else {
        setWidth(clampWidth(width - SIDEBAR_STEP));
      }
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      if (collapsed) expand();
      else setWidth(clampWidth(width + SIDEBAR_STEP));
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      collapse();
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      setCollapsed(false);
      setWidth(SIDEBAR_MAX_WIDTH);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setCollapsed((current) => !current);
    }
  }

  return {
    width,
    collapsed,
    isResizing,
    expand,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleKeyDown,
  };
}
