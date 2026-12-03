"use client";

import { useCallback, useEffect, useState } from "react";

/** Steps inside one page that the phone's back button walks through, instead of leaving for WhatsApp. */
export function useHistoryStep<T extends string>(initial: T) {
  const [step, setStep] = useState<T>(initial);

  useEffect(() => {
    const onPop = (event: PopStateEvent) => setStep((event.state as { paraStep?: T } | null)?.paraStep ?? initial);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [initial]);

  const go = useCallback((next: T) => {
    window.history.pushState({ ...window.history.state, paraStep: next }, "");
    setStep(next);
    window.scrollTo({ top: 0 });
  }, []);

  const back = useCallback(() => window.history.back(), []);

  return { step, go, back };
}
