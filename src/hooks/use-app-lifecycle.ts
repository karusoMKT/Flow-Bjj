import { useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createAppStateHandler } from "@/lib/app-lifecycle";

export function useAppLifecycle() {
  useEffect(() => {
    let disposed = false;
    let removeNative: (() => Promise<void>) | undefined;
    const onState = createAppStateHandler({
      auth: supabase.auth,
      pauseVideos: () => document.querySelectorAll("video").forEach((video) => video.pause()),
      sessionError: () => {
        if (!disposed) toast.error("Não foi possível verificar sua sessão. Confira sua conexão e tente novamente.", { id: "flow-resume-session" });
      },
    });
    const onVisibility = () => { void onState(document.visibilityState === "visible"); };
    const onPageHide = () => { void onState(false); };
    const onPageShow = () => { void onState(document.visibilityState === "visible"); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);

    void (async () => {
      const { Capacitor } = await import("@capacitor/core");
      if (disposed || !Capacitor.isNativePlatform()) return;
      const { App } = await import("@capacitor/app");
      const listener = await App.addListener("appStateChange", ({ isActive }) => {
        if (!disposed) void onState(isActive);
      });
      if (disposed) await listener.remove();
      else removeNative = () => listener.remove();
    })().catch(() => { /* Browser visibility fallback stays active. */ });

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      void removeNative?.();
    };
  }, []);
}