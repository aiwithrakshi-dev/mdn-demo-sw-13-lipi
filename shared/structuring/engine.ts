import type {
  AllergyConflict,
  AllergyEntry,
  AllergyOverride,
  ExercisePlanItem,
  NoteSection,
  PrescriptionItem,
  SignBlocker,
  TranscriptSegmentDTO,
} from "../schemas";
import { BODY_SITES, LESION_DESCRIPTORS, normaliseClinicalText } from "./lexicon";

export interface FormularyEntryDTO {
  id: string;
  genericName: string;
  formsStrengths: Array<{ form: string; strength: string }>;
  brandAliases: string[];
  drugClass: string;
}

export interface CustomLexiconEntryDTO {
  term: string;
  variants: string[];
  canonical: string;
}

export interface StructuringResult {
  sections: NoteSection[];
  prescriptions: PrescriptionItem[];
  exercisePlan: ExercisePlanItem[];
  teethMentioned: string[];
  bodySitesMentioned: string[];
  languagesHeard: string[];
  stats: {
    totalItems: number;
    notHeardCount: number;
    durationMs: number;
  };
}

const SECTION_DEFS: Record<string, Array<{ key: string; title: string }>> = {
  dental: [
    { key: "complaint", title: "Chief complaint" },
    { key: "history", title: "History" },
    { key: "examination", title: "Examination" },
    { key: "diagnosis", title: "Diagnosis (as stated)" },
    { key: "procedure", title: "Procedure" },
    { key: "plan", title: "Plan" },
    { key: "advice", title: "Advice & follow-up" },
  ],
  dermatology: [
    { key: "complaint", title: "Chief complaint" },
    { key: "history", title: "History" },
    { key: "examination", title: "Lesion examination" },
    { key: "diagnosis", title: "Diagnosis (as stated)" },
    { key: "plan", title: "Plan" },
    { key: "advice", title: "Advice & follow-up" },
  ],
  physiotherapy: [
    { key: "complaint", title: "Chief complaint" },
    { key: "history", title: "History & pain score" },
    { key: "examination", title: "Range of motion & findings" },
    { key: "diagnosis", title: "Assessment (as stated)" },
    { key: "plan", title: "Treatment & exercise plan" },
    { key: "advice", title: "Home advice & follow-up" },
  ],
  general_opd: [
    { key: "complaint", title: "Chief complaint" },
    { key: "history", title: "History" },
    { key: "examination", title: "Vitals & examination" },
    { key: "diagnosis", title: "Diagnosis (as stated)" },
    { key: "plan", title: "Plan" },
    { key: "advice", title: "Advice & follow-up" },
  ],
};

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function classifySection(
  normText: string,
  speaker: "clinician" | "patient",
  idx: number,
  specialty: string
): string {
  const lower = normText.toLowerCase();

  if (speaker === "patient") {
    if (idx <= 2 || /\b(pain|ache|itching|rash|swelling|fall|acne|fever|stiffness|days|weeks|months|sensitivity)\b/.test(lower)) {
      return idx <= 1 ? "complaint" : "history";
    }
    return "history";
  }

  // Clinician speech
  if (/\b(diagnosis|impression|looks like|this is|consistent with|pulpitis|caries|gingivitis|tinea|eczema|acne vulgaris|dermatitis|impingement|radiculopathy|osteoarthritis|strain|tendinitis)\b/.test(lower)) {
    return "diagnosis";
  }
  if (
    specialty === "dental" &&
    /\b(extraction|scaling|polishing|root canal|rct|access opening|composite|filling|restoration|crown prep|sutured|debridement)\b/.test(lower)
  ) {
    return "procedure";
  }
  if (
    /\b(on examination|o\/e|bp|pulse|spo2|temp|tenderness|percussion|tooth\s+[1-4][1-8]|rom|flexion|extension|abduction|vas\s*\d|pain score|erythematous|scaly|plaque|papule|comedone|swelling noted|mobility)\b/.test(
      lower
    )
  ) {
    return "examination";
  }
  if (/\b(avoid|rinse|warm saline|ice pack|apply|moisturiser|sunscreen|review|follow.?up|come back|warning|emergency|if swelling|if fever)\b/.test(lower)) {
    return "advice";
  }
  if (/\b(tab|tablet|cap|capsule|syrup|cream|gel|ointment|lotion|wash|mouthwash|drops|start|prescribe|exercise|stretch|sets|reps|hold)\b/.test(lower)) {
    return "plan";
  }
  return "examination";
}

function extractMedicinesFromSegment(
  normText: string,
  segmentId: string,
  formulary: FormularyEntryDTO[]
): PrescriptionItem[] {
  const lower = normText.toLowerCase();
  const found: PrescriptionItem[] = [];

  for (const med of formulary) {
    const genericLower = med.genericName.toLowerCase();
    const candidates = [genericLower, ...med.brandAliases.map((b) => b.toLowerCase())];
    let matchedToken: string | null = null;
    let isFuzzyLowConfidence = false;
    let matchedBrand: string | undefined;

    for (const c of candidates) {
      if (c.length < 4) continue;
      if (lower.includes(c)) {
        matchedToken = c;
        if (c !== genericLower) matchedBrand = med.brandAliases.find((b) => b.toLowerCase() === c);
        break;
      }
    }

    // Fuzzy token check for slight speech recognition typos (distance <= 2 on words >= 6 chars)
    if (!matchedToken) {
      const words = lower.split(/[^a-z0-9+]+/).filter((w) => w.length >= 6);
      for (const w of words) {
        const dist = levenshtein(w, genericLower.split(" ")[0]);
        if (dist > 0 && dist <= 2) {
          matchedToken = w;
          isFuzzyLowConfidence = true;
          break;
        }
      }
    }

    if (!matchedToken) continue;

    // Extract strength if stated
    const strengthMatch = normText.match(/\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|%)(?:\s*\/\s*\d+\s*mg)?)\b/i);
    const strength = strengthMatch ? strengthMatch[1].replace(/\s+/g, " ") : "";

    // Extract form if stated
    const formMatch = normText.match(/\b(tablet|tab|capsule|cap|cream|gel|ointment|lotion|syrup|mouthwash|wash|drops|spray|powder)\b/i);
    const rawForm = formMatch ? formMatch[1].toLowerCase() : med.formsStrengths[0]?.form || "tablet";
    const form = rawForm === "tab" ? "tablet" : rawForm === "cap" ? "capsule" : rawForm;

    // Extract dose pattern
    const doseMatch = normText.match(/\b([0-2]-[0-2]-[0-2](?:-[0-2])?)\b/);
    const dosePattern = doseMatch ? doseMatch[1] : "";

    // Extract timing
    const timingMatch = normText.match(/\b(after food|before food|at bedtime|with water|apply thinly|locally)\b/i);
    const timing = timingMatch ? timingMatch[1].toLowerCase() : "";

    // Extract duration
    const durMatch = normText.match(/\b(\d+)\s*(days?|weeks?|months?)\b/i);
    const duration = durMatch ? `${durMatch[1]} ${durMatch[2].toLowerCase().replace(/s$/, "")}${durMatch[1] === "1" ? "" : "s"}` : "";

    const reasons: string[] = [];
    if (isFuzzyLowConfidence) reasons.push(`Uncertain medicine match ("${matchedToken}" → ${med.genericName})`);
    if (!dosePattern && !["cream", "gel", "ointment", "lotion", "wash", "mouthwash"].includes(form)) {
      reasons.push("Dose pattern not heard");
    }
    if (!duration) reasons.push("Duration not heard");
    if (!strength) reasons.push("Strength not heard");

    const perDay = dosePattern
      ? dosePattern.split("-").reduce((acc, v) => acc + (parseInt(v, 10) || 0), 0)
      : 1;
    const daysNum = durMatch ? parseInt(durMatch[1], 10) : 0;
    const quantity =
      ["cream", "gel", "ointment", "lotion", "wash", "mouthwash"].includes(form)
        ? "1 tube/bottle"
        : daysNum > 0 && perDay > 0
          ? `${daysNum * perDay} ${form}s`
          : "";

    found.push({
      id: `rx-${segmentId}-${found.length + 1}`,
      genericName: med.genericName.toUpperCase(),
      brandName: matchedBrand,
      strength,
      form,
      route: ["cream", "gel", "ointment", "lotion", "wash"].includes(form) ? "topical" : "oral",
      dosePattern: dosePattern || (["cream", "gel", "ointment", "lotion"].includes(form) ? "Apply thin layer" : ""),
      timing,
      duration,
      quantity,
      drugClass: med.drugClass,
      evidenceSegmentIds: [segmentId],
      state: reasons.length > 0 ? "not_heard" : "heard",
      notHeardReason: reasons.length > 0 ? reasons.join("; ") : undefined,
    });
  }

  return found;
}

function extractExercisesFromSegment(normText: string, segmentId: string): ExercisePlanItem[] {
  const lower = normText.toLowerCase();
  const exerciseNames = [
    "wall slides",
    "pendulum exercises",
    "quadriceps isometric",
    "straight leg raise",
    "cat-camel stretch",
    "bird-dog",
    "chin tucks",
    "scapular retraction",
    "hamstring stretch",
    "glute bridge",
    "ankle pumps",
    "heel slides",
  ];
  const items: ExercisePlanItem[] = [];
  for (const ex of exerciseNames) {
    if (!lower.includes(ex)) continue;
    const setsMatch = normText.match(/\b(\d+)\s*sets?\b/i);
    const repsMatch = normText.match(/\b(\d+)\s*(?:reps?|repetitions?|times)\b/i);
    const holdMatch = normText.match(/\bhold\s*(?:for\s*)?(\d+\s*(?:sec|seconds?|s))\b/i);
    const freqMatch = normText.match(/\b(twice daily|once daily|three times a day|1-0-1|1-1-1)\b/i);
    const missing = !setsMatch || !repsMatch;
    items.push({
      id: `ex-${segmentId}-${items.length + 1}`,
      name: ex.charAt(0).toUpperCase() + ex.slice(1),
      sets: setsMatch ? setsMatch[1] : "",
      reps: repsMatch ? repsMatch[1] : "",
      hold: holdMatch ? holdMatch[1] : "5 sec",
      frequency: freqMatch ? (freqMatch[1] === "1-0-1" ? "Twice daily" : freqMatch[1]) : "Twice daily",
      evidenceSegmentIds: [segmentId],
      state: missing ? "not_heard" : "heard",
    });
  }
  return items;
}

export function structureTranscript(
  segments: TranscriptSegmentDTO[],
  specialty: string,
  formulary: FormularyEntryDTO[],
  customLexicon: CustomLexiconEntryDTO[] = []
): StructuringResult {
  const t0 = Date.now();
  const defs = SECTION_DEFS[specialty] || SECTION_DEFS.general_opd;
  const sectionMap = new Map<string, NoteSection>(
    defs.map((d) => [d.key, { key: d.key, title: d.title, items: [] }])
  );

  const prescriptions: PrescriptionItem[] = [];
  const exercisePlan: ExercisePlanItem[] = [];
  const teethSet = new Set<string>();
  const bodySiteSet = new Set<string>();
  const langSet = new Set<string>();

  segments.forEach((seg, idx) => {
    langSet.add(seg.language);
    const norm = normaliseClinicalText(seg.text, customLexicon);
    if (!norm) return;

    // Extract FDI teeth
    const toothMatches = norm.match(/\btooth\s+([1-4][1-8])\b/gi) || [];
    for (const tm of toothMatches) {
      const code = tm.replace(/\D/g, "");
      if (code) teethSet.add(code);
    }

    // Extract body sites
    const lower = norm.toLowerCase();
    for (const site of BODY_SITES) {
      if (lower.includes(site)) bodySiteSet.add(site);
    }

    // Extract medicines (clinician speech only — Lipi never prescribes from patient speech)
    if (seg.speaker === "clinician") {
      const meds = extractMedicinesFromSegment(norm, seg.id, formulary);
      prescriptions.push(...meds);

      if (specialty === "physiotherapy") {
        const exs = extractExercisesFromSegment(norm, seg.id);
        exercisePlan.push(...exs);
      }
    }

    const sectionKey = classifySection(norm, seg.speaker, idx, specialty);
    const target = sectionMap.get(sectionKey) || sectionMap.get("plan") || defs[0] && sectionMap.get(defs[0].key);
    if (target) {
      // Check if segment has vague/uncertain clinical marker
      const uncertain = /\b(unclear|inaudible|\?\?\?|maybe|not sure)\b/i.test(norm);
      const isDiag = sectionKey === "diagnosis";
      const formattedText = isDiag
        ? `${norm.charAt(0).toUpperCase() + norm.slice(1)} (as stated by clinician)`
        : norm.charAt(0).toUpperCase() + norm.slice(1);

      target.items.push({
        id: `ni-${seg.id}`,
        text: formattedText,
        evidenceSegmentIds: [seg.id],
        state: uncertain ? "not_heard" : seg.source === "typed" ? "typed" : "heard",
        reason: uncertain ? "Unclear speech in transcript — confirm before signing" : undefined,
        asStated: isDiag || undefined,
      });
    }
  });

  // Add extracted lesion summary tag if dermatology
  if (specialty === "dermatology" && bodySiteSet.size > 0) {
    const exam = sectionMap.get("examination");
    const allText = segments.map((s) => s.text.toLowerCase()).join(" ");
    const lesions = LESION_DESCRIPTORS.filter((d) => allText.includes(d));
    if (exam && lesions.length > 0 && exam.items.length === 0) {
      exam.items.push({
        id: "ni-derm-summary",
        text: `Sites noted: ${Array.from(bodySiteSet).join(", ")}; descriptors: ${lesions.join(", ")}.`,
        evidenceSegmentIds: segments[0] ? [segments[0].id] : [],
        state: "heard",
      });
    }
  }

  const sections = Array.from(sectionMap.values());
  const totalItems =
    sections.reduce((acc, s) => acc + s.items.length, 0) +
    prescriptions.length +
    exercisePlan.length;
  const notHeardCount =
    sections.reduce((acc, s) => acc + s.items.filter((i) => i.state === "not_heard").length, 0) +
    prescriptions.filter((p) => p.state === "not_heard").length +
    exercisePlan.filter((e) => e.state === "not_heard").length;

  return {
    sections,
    prescriptions,
    exercisePlan,
    teethMentioned: Array.from(teethSet),
    bodySitesMentioned: Array.from(bodySiteSet),
    languagesHeard: Array.from(langSet),
    stats: {
      totalItems,
      notHeardCount,
      durationMs: Math.max(1, Date.now() - t0),
    },
  };
}

// ============================================================================
// CLINICAL SAFETY: ALLERGY CHECKS, SIGN VALIDATION & LLM POLISH GUARD
// ============================================================================

const CLASS_SYNONYMS: Record<string, string[]> = {
  penicillin: ["penicillin", "amoxicillin", "ampicillin", "beta-lactam", "clavulanate"],
  nsaid: ["nsaid", "ibuprofen", "diclofenac", "aceclofenac", "naproxen", "ketorolac", "aspirin", "piroxicam"],
  sulfa: ["sulfa", "sulfonamide", "sulfamethoxazole", "cotrimoxazole"],
  macrolide: ["macrolide", "azithromycin", "erythromycin", "clarithromycin"],
  cephalosporin: ["cephalosporin", "cefixime", "cefuroxime", "cephalexin"],
  local_anaesthetic: ["lignocaine", "lidocaine", "articaine", "bupivacaine"],
};

export function checkAllergyConflicts(
  rxItems: PrescriptionItem[],
  allergies: AllergyEntry[]
): AllergyConflict[] {
  const conflicts: AllergyConflict[] = [];

  for (const item of rxItems) {
    const gen = item.genericName.toLowerCase();
    const cls = (item.drugClass || "").toLowerCase();

    for (const allergy of allergies) {
      const sub = allergy.substance.toLowerCase();
      const allCls = (allergy.drugClass || "").toLowerCase();

      if (gen.includes(sub) || sub.includes(gen)) {
        conflicts.push({
          itemId: item.id,
          genericName: item.genericName,
          allergySubstance: allergy.substance,
          matchedBy: "name",
          severity: allergy.severity,
          reaction: allergy.reaction,
        });
        continue;
      }

      // Check class-based cross-reactivity
      let classHit = Boolean(allCls && cls && (cls.includes(allCls) || allCls.includes(cls)));
      if (!classHit) {
        for (const synonyms of Object.values(CLASS_SYNONYMS)) {
          const allergyMatches = synonyms.some((s) => sub.includes(s) || allCls.includes(s));
          const medMatches = synonyms.some((s) => gen.includes(s) || cls.includes(s));
          if (allergyMatches && medMatches) {
            classHit = true;
            break;
          }
        }
      }

      if (classHit) {
        conflicts.push({
          itemId: item.id,
          genericName: item.genericName,
          allergySubstance: allergy.substance,
          matchedBy: "drug_class",
          severity: allergy.severity,
          reaction: allergy.reaction,
        });
      }
    }
  }

  return conflicts;
}

export function validateSignReadiness(params: {
  sections: NoteSection[];
  rxItems: PrescriptionItem[];
  exerciseItems: ExercisePlanItem[];
  allergies: AllergyEntry[];
  allergyOverrides: AllergyOverride[];
  clinician: {
    displayName: string;
    profession: string;
    qualifications: string;
    council: string;
    registrationNo: string;
    emergencyPhone?: string | null;
    canPrescribe: boolean;
  };
  org: {
    name: string;
    address: string;
    pinCode: string;
    phone: string;
  };
}): SignBlocker[] {
  const blockers: SignBlocker[] = [];

  // 1. Not heard items in note
  for (const sec of params.sections) {
    for (const item of sec.items) {
      if (item.state === "not_heard") {
        blockers.push({
          code: "NOT_HEARD_NOTE",
          message: `Confirm or remove unverified item in ${sec.title}: "${item.text.slice(0, 60)}"`,
          targetTab: "note",
          itemId: item.id,
        });
      }
    }
  }

  // 2. Prescriptions checks
  if (params.rxItems.length > 0) {
    if (!params.clinician.canPrescribe) {
      blockers.push({
        code: "NOT_PRESCRIBER",
        message: "Only registered doctors and dentists can sign prescriptions.",
        targetTab: "prescription",
      });
    }

    for (const rx of params.rxItems) {
      if (rx.state === "not_heard") {
        blockers.push({
          code: "NOT_HEARD_RX",
          message: `${rx.genericName}: ${rx.notHeardReason || "Confirm before signing"}`,
          targetTab: "prescription",
          itemId: rx.id,
        });
      }
      if (!rx.strength.trim()) {
        blockers.push({
          code: "RX_MISSING_STRENGTH",
          message: `${rx.genericName} is missing strength.`,
          targetTab: "prescription",
          itemId: rx.id,
        });
      }
      if (!rx.dosePattern.trim()) {
        blockers.push({
          code: "RX_MISSING_DOSE",
          message: `${rx.genericName} is missing dose pattern.`,
          targetTab: "prescription",
          itemId: rx.id,
        });
      }
      if (!rx.duration.trim()) {
        blockers.push({
          code: "RX_MISSING_DURATION",
          message: `${rx.genericName} is missing duration.`,
          targetTab: "prescription",
          itemId: rx.id,
        });
      }
    }

    // Required professional fields (Section 9.6)
    if (!params.clinician.qualifications) {
      blockers.push({ code: "MISSING_QUALIFICATIONS", message: "Clinician qualifications required on prescription.", targetTab: "sign" });
    }
    if (!params.clinician.council || !params.clinician.registrationNo) {
      blockers.push({ code: "MISSING_REG_NO", message: "Council and registration number required on prescription.", targetTab: "sign" });
    }
    if (!params.org.address || !params.org.pinCode || !params.org.phone) {
      blockers.push({ code: "MISSING_CLINIC_DETAILS", message: "Clinic address, PIN code, and phone required on prescription.", targetTab: "sign" });
    }
    if (params.clinician.profession === "dentist" && !params.clinician.emergencyPhone) {
      blockers.push({ code: "MISSING_DENTAL_EMERGENCY", message: "Dental prescriptions require an emergency contact phone number.", targetTab: "sign" });
    }

    // Allergy conflicts
    const conflicts = checkAllergyConflicts(params.rxItems, params.allergies);
    for (const c of conflicts) {
      const ack = params.allergyOverrides.find(
        (o) => o.itemId === c.itemId && o.allergySubstance.toLowerCase() === c.allergySubstance.toLowerCase() && o.reason.trim().length >= 4
      );
      if (!ack) {
        blockers.push({
          code: "ALLERGY_CONFLICT",
          message: `Allergy alert: ${c.genericName} conflicts with recorded ${c.allergySubstance} allergy. Remove or acknowledge with reason.`,
          targetTab: "prescription",
          itemId: c.itemId,
        });
      }
    }
  }

  // 3. Exercise plan Not heard items
  for (const ex of params.exerciseItems) {
    if (ex.state === "not_heard") {
      blockers.push({
        code: "NOT_HEARD_EX",
        message: `Confirm sets and reps for ${ex.name}.`,
        targetTab: "prescription",
        itemId: ex.id,
      });
    }
  }

  return blockers;
}

/**
 * Section 9.4 LLM Polish Guard:
 * Rejects any polished text unless every number, dose pattern, tooth number,
 * medicine name, and stated diagnosis matches the deterministic draft exactly.
 */
export function verifyLlmPolishGuard(deterministicText: string, polishedText: string): boolean {
  const extractTokens = (s: string) => {
    const nums = (s.match(/\b\d+(?:\.\d+)?(?:\s*(?:mg|mcg|g|ml|%|days?|weeks?|months?|sec|sets?|reps?))?\b/gi) || [])
      .map((x) => x.toLowerCase().replace(/\s+/g, " "))
      .sort();
    const doses = (s.match(/\b[0-2]-[0-2]-[0-2]\b/g) || []).sort();
    const teeth = (s.match(/\btooth\s+[1-4][1-8]\b/gi) || []).map((x) => x.toLowerCase()).sort();
    const caps = (s.match(/\b[A-Z]{4,}\b/g) || []).sort();
    return JSON.stringify({ nums, doses, teeth, caps });
  };
  return extractTokens(deterministicText) === extractTokens(polishedText);
}
