"use client";

import { useEffect, useRef } from "react";

const BASE_POLL_INTERVAL_MS = 10_000;
const BACKOFF_INTERVALS_MS = [10_000, 20_000, 40_000, 60_000] as const;

/**
 * Polls `pollFn` every 10s while the page is visible.
 * - Pauses when `document.visibilityState === "hidden"` and runs one immediate
 *   check when the tab becomes visible again.
 * - Backs off on failures (10s -> 20s -> 40s -> 60s) and resets on success.
 * - Aborts in-flight fetches and clears timers on unmount or disable.
 */
export function usePolling(
  pollFn: (signal: AbortSignal) => Promise<boolean>,
  enabled: boolean
): void {
  const pollFnRef = useRef(pollFn);

  useEffect(() => {
    pollFnRef.current = pollFn;
  }, [pollFn]);

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    let timerId: number | null = null;
    let controller: AbortController | null = null;
    let failureCount = 0;

    const clearPendingTimer = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const abortInFlight = () => {
      if (controller) {
        controller.abort();
        controller = null;
      }
    };

    const scheduleNext = (delayMs: number) => {
      clearPendingTimer();
      if (disposed || document.visibilityState === "hidden") return;
      timerId = window.setTimeout(() => {
        void runPoll();
      }, delayMs);
    };

    const runPoll = async () => {
      clearPendingTimer();
      if (disposed || document.visibilityState === "hidden") return;

      abortInFlight();
      const currentController = new AbortController();
      controller = currentController;

      let succeeded = false;
      try {
        succeeded = await pollFnRef.current(currentController.signal);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        succeeded = false;
      }

      if (disposed || currentController.signal.aborted) return;

      if (succeeded) {
        failureCount = 0;
        scheduleNext(BASE_POLL_INTERVAL_MS);
      } else {
        failureCount += 1;
        const idx = Math.min(failureCount - 1, BACKOFF_INTERVALS_MS.length - 1);
        scheduleNext(BACKOFF_INTERVALS_MS[idx]);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearPendingTimer();
        abortInFlight();
      } else {
        void runPoll();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (document.visibilityState !== "hidden") {
      scheduleNext(BASE_POLL_INTERVAL_MS);
    }

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearPendingTimer();
      abortInFlight();
    };
  }, [enabled]);
}
