// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { useUploadProtection } from "./use-upload-protection";

afterEach(cleanup);

describe("Active upload navigation protection", () => {
  it("blocks navigation until an internal successful action releases the lock", async () => {
    let release: (() => void) | undefined;
    const root = createRootRoute({ component: () => <Outlet /> });
    const index = createRoute({ getParentRoute: () => root, path: "/", component: () => {
      release = useUploadProtection(true);
      return <div>Upload ativo</div>;
    } });
    const other = createRoute({ getParentRoute: () => root, path: "/home", component: () => <div>Concluído</div> });
    const router = createRouter({ routeTree: root.addChildren([index, other]), history: createMemoryHistory({ initialEntries: ["/"] }) });
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(release).toBeTypeOf("function"));
    await act(async () => {
      void router.navigate({ to: "/home" });
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(router.state.location.pathname).toBe("/");
    await act(async () => { release?.(); await router.navigate({ to: "/home" }); });
    await waitFor(() => expect(router.state.location.pathname).toBe("/home"));
  });
});