import { z } from "zod";
import { PLACEMENTS } from "./competition";

const schema = z.object({
  mode: z.enum(["treino", "competicao"]).default("treino"),
  text: z.string().default(""),
  type: z.string().default("Kimono"),
  duration: z.string().default("90"),
  intensity: z.string().default("Moderado"),
  trainLocation: z.string().default(""),
  locationTouched: z.boolean().default(false),
  event: z.string().default(""),
  placement: z.string().default(PLACEMENTS[0]?.value ?? "Participação"),
  compLocation: z.string().default(""),
  compSummary: z.string().default(""),
});

export type TrainingDraft = z.infer<typeof schema>;
export const EMPTY_TRAINING_DRAFT: TrainingDraft = schema.parse({});
export const trainingDraftKey = (userId: string) => `flow:training-draft:v1:${userId}`;

export function readTrainingDraft(storage: Pick<Storage, "getItem">, userId: string): TrainingDraft {
  try {
    const raw = storage.getItem(trainingDraftKey(userId));
    if (!raw) return { ...EMPTY_TRAINING_DRAFT };
    const result = schema.safeParse(JSON.parse(raw));
    return result.success ? result.data : { ...EMPTY_TRAINING_DRAFT };
  } catch {
    return { ...EMPTY_TRAINING_DRAFT };
  }
}

export function saveTrainingDraft(storage: Pick<Storage, "setItem">, userId: string, draft: TrainingDraft): boolean {
  try {
    storage.setItem(trainingDraftKey(userId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}