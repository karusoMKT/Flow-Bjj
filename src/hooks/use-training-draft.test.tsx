// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useTrainingDraft } from "./use-training-draft";
import { EMPTY_TRAINING_DRAFT, trainingDraftKey } from "@/lib/training-draft";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("Training form draft lifecycle", () => {
  it("autosaves edits and restores them on remount", async () => {
    const first = renderHook(() => useTrainingDraft("athlete-a"));
    await waitFor(() => expect(first.result.current.ready).toBe(true));
    act(() => first.result.current.setDraft((draft) => ({ ...draft, text: "Rolas de guarda", trainLocation: "Alliance", locationTouched: true, duration: "75" })));
    act(() => window.dispatchEvent(new Event("pagehide")));
    first.unmount();
    const second = renderHook(() => useTrainingDraft("athlete-a"));
    await waitFor(() => expect(second.result.current.ready).toBe(true));
    expect(second.result.current.draft.text).toBe("Rolas de guarda");
    expect(second.result.current.draft.trainLocation).toBe("Alliance");
    expect(second.result.current.draft.duration).toBe("75");
  });
  it("never overwrites a stored draft with empty initial render values", async () => {
    localStorage.setItem(trainingDraftKey("athlete-a"), JSON.stringify({ ...EMPTY_TRAINING_DRAFT, text: "Rascunho anterior" }));
    const form = renderHook(() => useTrainingDraft("athlete-a"));
    await waitFor(() => expect(form.result.current.ready).toBe(true));
    expect(form.result.current.draft.text).toBe("Rascunho anterior");
    expect(JSON.parse(localStorage.getItem(trainingDraftKey("athlete-a")) ?? "{}").text).toBe("Rascunho anterior");
  });
  it("clears successful publications without resaving them during unmount", async () => {
    const form = renderHook(() => useTrainingDraft("athlete-a"));
    await waitFor(() => expect(form.result.current.ready).toBe(true));
    act(() => form.result.current.setDraft((draft) => ({ ...draft, text: "Publicado" })));
    act(() => form.result.current.clearDraft());
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    form.unmount();
    expect(localStorage.getItem(trainingDraftKey("athlete-a"))).toBeNull();
  });
});