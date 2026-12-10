import { useCallback, useEffect, useState } from "react";
import { DEFAULT_EVENT_WINDOW, EVENT_WINDOWS, type EventWindow } from "@ariadne/shared";

const PARAM = "window";

export function parseEventWindow(search: string): EventWindow {
  const value = new URLSearchParams(search).get(PARAM);
  return EVENT_WINDOWS.find((window) => window === value) ?? DEFAULT_EVENT_WINDOW;
}

function readEventWindow(): EventWindow {
  return typeof window === "undefined"
    ? DEFAULT_EVENT_WINDOW
    : parseEventWindow(window.location.search);
}

export function useEventWindow(): [EventWindow, (next: EventWindow) => void] {
  const [current, setCurrent] = useState(readEventWindow);

  useEffect(() => {
    const onPopState = () => {
      setCurrent(readEventWindow());
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const change = useCallback((next: EventWindow) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_EVENT_WINDOW) {
      url.searchParams.delete(PARAM);
    } else {
      url.searchParams.set(PARAM, next);
    }
    window.history.replaceState(window.history.state, "", url);
    setCurrent(next);
  }, []);

  return [current, change];
}
