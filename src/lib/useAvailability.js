import { useCallback, useEffect, useState } from "react";
import { indexDays } from "../../lib/shared/stayRules.mjs";
import { requestCalendar } from "./quoteApi";

/**
 * Loads one property's calendar and keeps it fresh while the page is open. An
 * answer that arrives after the property changed is ignored. If a refresh fails,
 * the old calendar goes too: it could offer dates that are already taken.
 *
 * @returns {{ status: "loading" | "ready" | "error", calendar: object | null, dayByDate: Map | null, reload: () => void }}
 */
export function useAvailability(propertyId) {
  const [state, setState] = useState({ propertyId: null, calendar: null, dayByDate: null, failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const load = async () => {
      try {
        const calendar = await requestCalendar(propertyId, controller.signal);
        if (controller.signal.aborted) return;
        setState({ propertyId, calendar, dayByDate: indexDays(calendar.days), failed: false });
        const left = Date.parse(calendar.expiresAt) - Date.now();
        // At least 30 seconds, in case the visitor's clock is wrong.
        timer = setTimeout(refresh, Math.min(60_000, Math.max(30_000, left || 0)));
      } catch {
        if (!controller.signal.aborted) setState({ propertyId, calendar: null, dayByDate: null, failed: true });
      }
    };
    // A hidden tab waits, and refreshes as soon as the visitor returns.
    const refresh = () => {
      if (document.visibilityState === "hidden") document.addEventListener("visibilitychange", refresh, { once: true });
      else load();
    };
    load();
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [propertyId, attempt]);

  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, calendar: null, dayByDate: null, failed: false }));
    setAttempt((n) => n + 1);
  }, []);

  const current = state.propertyId === propertyId;
  const calendar = current ? state.calendar : null;
  return {
    status: calendar ? "ready" : current && state.failed ? "error" : "loading",
    calendar,
    dayByDate: current ? state.dayByDate : null,
    reload,
  };
}
