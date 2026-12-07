import { describe, expect, it } from "vitest";
import { EMPTY_TRAINING_DRAFT, readTrainingDraft, saveTrainingDraft, trainingDraftKey } from "./training-draft";

function storage() {
  const rows = new Map<string, string>();
  return { getItem: (key: string) => rows.get(key) ?? null, setItem: (key: string, value: string) => { rows.set(key, value); } };
}

describe("Training draft persistence", () => {
  it("restores typed and selected training fields after reload", () => {
    const store = storage();
    const draft = { ...EMPTY_TRAINING_DRAFT, text: "Treino de guarda", trainLocation: "Alliance", locationTouched: true, type: "No-Gi", duration: "75", intensity: "Guerra" };
    expect(saveTrainingDraft(store, "athlete-a", draft)).toBe(true);
    expect(readTrainingDraft(store, "athlete-a")).toEqual(draft);
  });
  it("does not restore another athlete's data", () => {
    const store = storage();
    saveTrainingDraft(store, "athlete-a", { ...EMPTY_TRAINING_DRAFT, text: "Privado" });
    expect(readTrainingDraft(store, "athlete-b").text).toBe("");
  });
  it("recovers from malformed local storage without crashing the form", () => {
    const store = storage();
    store.setItem(trainingDraftKey("athlete-a"), "{invalid");
    expect(readTrainingDraft(store, "athlete-a")).toEqual(EMPTY_TRAINING_DRAFT);
  });
  it("handles unavailable storage without throwing", () => {
    const store = { setItem: () => { throw new Error("QuotaExceededError"); } };
    expect(saveTrainingDraft(store, "athlete-a", EMPTY_TRAINING_DRAFT)).toBe(false);
  });
});