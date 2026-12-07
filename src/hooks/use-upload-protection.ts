import { useEffect, useRef } from "react";
import { useBlocker } from "@tanstack/react-router";

export function useUploadProtection(active: boolean) {
  const locked = useRef(active);
  locked.current = active;
  useBlocker({ shouldBlockFn: () => locked.current, enableBeforeUnload: () => locked.current });
  useEffect(() => {
    if (!active) return;
    let disposed = false;
    let remove: (() => Promise<void>) | undefined;
    void (async () => {
      const { Capacitor } = await import("@capacitor/core");
      if (disposed || !Capacitor.isNativePlatform()) return;
      const { App } = await import("@capacitor/app");
      const listener = await App.addListener("backButton", () => { /* Keep active upload mounted. */ });
      if (disposed) await listener.remove();
      else remove = () => listener.remove();
    })().catch(() => { /* Router and beforeunload protection remain available. */ });
    return () => { disposed = true; void remove?.(); };
  }, [active]);
  // Only successful internal navigation may explicitly release the lock.
  return () => { locked.current = false; };
}