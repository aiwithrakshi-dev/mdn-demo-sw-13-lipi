import { z } from "zod";

export const EvidenceStateSchema = z.enum(["heard", "not_heard", "confirmed", "typed"]);
export type EvidenceState = z.infer<typeof EvidenceStateSchema>;

export const NoteItemSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  evidenceSegmentIds: z.array(z.string()),
  state: EvidenceStateSchema,
  reason: z.string().optional(),
  asStated: z.boolean().optional(),
});
export type NoteItem = z.infer<typeof NoteItemSchema>;

export const NoteSectionSchema = z.object({
  key: z.string(),
  title: z.string(),
  items: z.array(NoteItemSchema),
});
export type NoteSection = z.infer<typeof NoteSectionSchema>;

export const PrescriptionItemSchema = z.object({
  id: z.string(),
  genericName: z.string().min(1),
  brandName: z.string().optional(),
  strength: z.string().default(""),
  form: z.string().default("tablet"),
  route: z.string().default("oral"),
  dosePattern: z.string().default(""),
  timing: z.string().default(""),
  duration: z.string().default(""),
  quantity: z.string().default(""),
  drugClass: z.string().default("General"),
  evidenceSegmentIds: z.array(z.string()).default([]),
  state: EvidenceStateSchema.default("typed"),
  notHeardReason: z.string().optional(),
});
export type PrescriptionItem = z.infer<typeof PrescriptionItemSchema>;

export const ExercisePlanItemSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  sets: z.string().default("3"),
  reps: z.string().default("10"),
  hold: z.string().default("5 sec"),
  frequency: z.string().default("Twice daily"),
  notes: z.string().optional(),
  evidenceSegmentIds: z.array(z.string()).default([]),
  state: EvidenceStateSchema.default("typed"),
});
export type ExercisePlanItem = z.infer<typeof ExercisePlanItemSchema>;

export const AllergyEntrySchema = z.object({
  id: z.string(),
  substance: z.string().min(1),
  drugClass: z.string().optional(),
  reaction: z.string().default("Rash / intolerance"),
  severity: z.enum(["mild", "moderate", "severe"]).default("moderate"),
  recordedAt: z.string(),
});
export type AllergyEntry = z.infer<typeof AllergyEntrySchema>;

export const AllergyOverrideSchema = z.object({
  itemId: z.string(),
  allergySubstance: z.string(),
  reason: z.string().min(4),
  acknowledgedAt: z.string(),
});
export type AllergyOverride = z.infer<typeof AllergyOverrideSchema>;

export const InstructionScheduleRowSchema = z.object({
  medicine: z.string(),
  morning: z.string(),
  afternoon: z.string(),
  night: z.string(),
  timingText: z.string(),
  durationText: z.string(),
  englishRef: z.string(),
});

export const InstructionBlocksSchema = z.object({
  language: z.enum(["en", "kn", "hi", "ta", "te"]).default("en"),
  medicineSchedule: z.array(InstructionScheduleRowSchema).default([]),
  advice: z.array(z.object({ text: z.string(), englishRef: z.string(), reviewed: z.boolean().default(false) })).default([]),
  warningSigns: z.array(z.object({ text: z.string(), englishRef: z.string(), reviewed: z.boolean().default(false) })).default([]),
  freeText: z.string().default(""),
  followUpText: z.string().default(""),
});
export type InstructionBlocks = z.infer<typeof InstructionBlocksSchema>;

export const TranscriptSegmentInputSchema = z.object({
  id: z.string(),
  idx: z.number(),
  startMs: z.number().default(0),
  endMs: z.number().default(0),
  speaker: z.enum(["clinician", "patient"]),
  language: z.enum(["en", "kn", "hi", "ta", "te"]).default("en"),
  text: z.string(),
  source: z.enum(["speech", "dictation", "typed", "simulated", "edited"]).default("speech"),
});
export type TranscriptSegmentDTO = z.infer<typeof TranscriptSegmentInputSchema>;

export interface AllergyConflict {
  itemId: string;
  genericName: string;
  allergySubstance: string;
  matchedBy: "name" | "drug_class";
  severity: "mild" | "moderate" | "severe";
  reaction: string;
}

export interface SignBlocker {
  code: string;
  message: string;
  targetTab: "note" | "prescription" | "instructions" | "sign";
  itemId?: string;
}
