type Session = { expires_at?: number };
type AuthResult = { data: { session: Session | null }; error: unknown };
type LifecycleDependencies = {
  auth: {
    getSession: () => Promise<AuthResult>;
    refreshSession: () => Promise<AuthResult>;
    startAutoRefresh: () => void;
    stopAutoRefresh: () => void;
  };
  pauseVideos: () => void;
  sessionError: () => void;
};

export function createAppStateHandler(deps: LifecycleDependencies) {
  let checking: Promise<void> | null = null;
  let active = true;
  return (isActive: boolean): Promise<void> => {
    active = isActive;
    if (!isActive) {
      deps.auth.stopAutoRefresh();
      deps.pauseVideos();
      return Promise.resolve();
    }
    deps.auth.startAutoRefresh();
    if (checking) return checking;
    checking = (async () => {
      try {
        const result = await deps.auth.getSession();
        if (result.error) { deps.sessionError(); return; }
        const session = result.data.session;
        // Signed-out public screens must remain public.
        if (!session) return;
        if (!session.expires_at || session.expires_at * 1000 - Date.now() < 60_000) {
          const refreshed = await deps.auth.refreshSession();
          if (refreshed.error || !refreshed.data.session) deps.sessionError();
        }
      } catch { deps.sessionError(); }
      finally {
        if (!active) deps.auth.stopAutoRefresh();
        checking = null;
      }
    })();
    return checking;
  };
}