// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Ref } from "react";
import { ShareModal } from "./ShareModal";

const api = vi.hoisted(() => ({ upload: vi.fn(), story: vi.fn() }));
vi.mock("@/hooks/use-upload-protection", () => ({ useUploadProtection: () => () => {} }));
vi.mock("@/components/ShareStoryCard", () => ({ ShareStoryCard: ({ ref }: { ref?: Ref<HTMLDivElement> }) => <div ref={ref}>Imagem</div> }));
vi.mock("@/lib/shareService", () => ({
  nodeToPngBlob: async () => new Blob(["image"], { type: "image/png" }),
  downloadBlob: vi.fn(), shareNode: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: async () => ({ data: { user: { id: "athlete-a" } } }) } } }));
vi.mock("@/lib/stories", () => ({ uploadShareImage: api.upload, createStory: api.story, createImagePost: vi.fn() }));
afterEach(cleanup);

describe("Share modal upload protection", () => {
  it("ignores overlay dismissal and disables close until upload finishes", async () => {
    let finish: ((url: string) => void) | undefined;
    api.upload.mockReturnValueOnce(new Promise<string>((resolve) => { finish = resolve; }));
    const close = vi.fn();
    const parentClose = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <div onClick={parentClose}>
          <ShareModal payload={{ kind: "achievement", title: "Constância" }} onClose={close} />
        </div>
      </QueryClientProvider>,
    );
    await waitFor(() => expect((screen.getByRole("button", { name: "Postar no Story" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Postar no Story" }));
    await waitFor(() => expect(api.upload).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("dialog", { name: "Compartilhar" }));
    expect((screen.getByRole("button", { name: "Fechar" }) as HTMLButtonElement).disabled).toBe(true);
    expect(close).not.toHaveBeenCalled();
    expect(parentClose).not.toHaveBeenCalled();
    await act(async () => { finish?.("https://example.test/photo.jpg"); });
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(api.story).toHaveBeenCalledOnce();
  });
});