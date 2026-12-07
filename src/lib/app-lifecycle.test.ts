import { describe, expect, it, vi } from "vitest";
import { createAppStateHandler } from "./app-lifecycle";

function dependencies(expires_at = Math.floor(Date.now() / 1000) + 3600) {
  return {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: { expires_at } }, error: null })),
      refreshSession: vi.fn(async () => ({ data: { session: { expires_at: Math.floor(Date.now() / 1000) + 3600 } }, error: null })),
      startAutoRefresh: vi.fn(),
      stopAutoRefresh: vi.fn(),
    },
    pauseVideos: vi.fn(),
    sessionError: vi.fn(),
  };
}

describe("Mobile app lifecycle", () => {
  it("pauses playback and token refresh when isActive is false", async () => {
    const deps = dependencies();
    await createAppStateHandler(deps)(false);
    expect(deps.pauseVideos).toHaveBeenCalledOnce();
    expect(deps.auth.stopAutoRefresh).toHaveBeenCalledOnce();
    expect(deps.auth.getSession).not.toHaveBeenCalled();
  });
  it("checks Supabase session each time isActive becomes true", async () => {
    const deps = dependencies();
    const onState = createAppStateHandler(deps);
    await onState(true);
    await onState(false);
    await onState(true);
    expect(deps.auth.getSession).toHaveBeenCalledTimes(2);
    expect(deps.auth.refreshSession).not.toHaveBeenCalled();
  });
  it("refreshes expired sessions on resume", async () => {
    const deps = dependencies(Math.floor(Date.now() / 1000) - 30);
    await createAppStateHandler(deps)(true);
    expect(deps.auth.refreshSession).toHaveBeenCalledOnce();
  });
  it("coalesces simultaneous native and browser resume checks", async () => {
    const deps = dependencies();
    const onState = createAppStateHandler(deps);
    await Promise.all([onState(true), onState(true)]);
    expect(deps.auth.getSession).toHaveBeenCalledOnce();
  });
  it("keeps signed-out screens public instead of refreshing nonexistent sessions", async () => {
    const deps = dependencies();
    const getSession = vi.fn(async () => ({ data: { session: null }, error: null }));
    await createAppStateHandler({ ...deps, auth: { ...deps.auth, getSession } })(true);
    expect(deps.auth.refreshSession).not.toHaveBeenCalled();
    expect(deps.sessionError).not.toHaveBeenCalled();
  });
  it("reports connection errors without signing out or destroying drafts", async () => {
    const deps = dependencies();
    deps.auth.getSession.mockRejectedValueOnce(new Error("offline"));
    await createAppStateHandler(deps)(true);
    expect(deps.sessionError).toHaveBeenCalledOnce();
    expect(deps.auth.refreshSession).not.toHaveBeenCalled();
  });
});