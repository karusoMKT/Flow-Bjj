import { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY_TRAINING_DRAFT, readTrainingDraft, saveTrainingDraft, trainingDraftKey, type TrainingDraft } from "@/lib/training-draft";

export function useTrainingDraft(userId: string) {
  const [draft, setDraft] = useState<TrainingDraft>({ ...EMPTY_TRAINING_DRAFT });
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const latest = useRef(draft);
  const published = useRef(false);
  latest.current = draft;

  useEffect(() => {
    published.current = false;
    try { setDraft(readTrainingDraft(localStorage, userId)); }
    catch { setDraft({ ...EMPTY_TRAINING_DRAFT }); }
    setLoadedFor(userId);
  }, [userId]);

  useEffect(() => {
    if (loadedFor !== userId) return;
    const save = () => {
      if (published.current) return;
      try { saveTrainingDraft(localStorage, userId, latest.current); } catch { /* blocked storage */ }
    };
    save();
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      save();
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
  }, [draft, loadedFor, userId]);

  const clearDraft = useCallback(() => {
    published.current = true;
    try { localStorage.removeItem(trainingDraftKey(userId)); } catch { /* blocked storage */ }
  }, [userId]);

  return { draft, setDraft, ready: loadedFor === userId, clearDraft };
}