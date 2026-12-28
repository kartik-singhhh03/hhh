import { useCallback, useEffect, useState } from "react";
import { loadPath, readCached } from "./propertiesApi";

const dropPrices = (data) => ({
  ...data,
  stale: true,
  ...(data.properties && { properties: data.properties.map((p) => ({ ...p, startingPrice: null })) }),
  ...(data.property && { property: { ...data.property, startingPrice: null } }),
});

/**
 * Loads one property address and keeps it current while the page stays open.
 * When a refresh fails, the facts stay but their prices are removed.
 *
 * @param {string | null} path Null loads nothing.
 * @returns {{ status: "loading" | "ready" | "error", data: object | null, error: Error | null, reload: () => void }}
 */
export function usePropertyResource(path) {
  const [state, setState] = useState(() => ({ path, data: path ? readCached(path)?.data ?? null : null, error: null }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    let active = true;
    let timer;
    let request;

    const load = () => {
      request = loadPath(path);
      request.promise.then(
        ({ data, expiresAt }) => {
          if (!active) return;
          setState({ path, data, error: null });
          timer = setTimeout(refresh, Math.max(1000, expiresAt - Date.now()));
        },
        (error) => {
          if (!active) return;
          setState((previous) =>
            previous.path === path && previous.data && !error.notFound
              ? { path, data: dropPrices(previous.data), error: null }
              : { path, data: null, error },
          );
          if (!error.notFound) timer = setTimeout(refresh, 60_000);
        },
      );
    };
    // A hidden tab waits, and refreshes as soon as the visitor returns.
    const refresh = () => {
      if (document.visibilityState === "hidden") {
        document.addEventListener("visibilitychange", refresh, { once: true });
      } else {
        load();
      }
    };

    load();
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      request.cancel();
    };
  }, [path, attempt]);

  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, error: null }));
    setAttempt((n) => n + 1);
  }, []);

  // Never hand over the previous address's data while a new one is loading.
  const current = state.path === path ? state : { data: path ? readCached(path)?.data ?? null : null, error: null };
  return {
    status: current.data ? "ready" : current.error ? "error" : "loading",
    data: current.data,
    error: current.error,
    reload,
  };
}
