import { Router } from "express";
import { z } from "zod";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import { decryptJson, decryptString, hashToken, unwrapDek } from "../lib/crypto";
import { apiError, getClientIp, logAccess, rateLimit, requirePlatformAdmin } from "./middleware";
import { renderDocumentPdf } from "./pdf";
import {
  runAudioRetentionJob,
  runFollowUpRemindersJob,
  runLinkExpiryJob,
  runUnsignedDraftNudgesJob,
} from "./jobs";
import type {
  AllergyEntry,
  ExercisePlanItem,
  InstructionBlocks,
  PrescriptionItem,
} from "../../shared/schemas";

export function createPublicRouter() {
  const router = Router();

  // ==========================================================================
  // PUBLIC CONSENT PAGE (/api/v1/public/consent/:token)
  // ==========================================================================
  router.get("/consent/:token", rateLimit(60, 15 * 60_000), async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");

    const [consent] = await db
      .select()
      .from(s.consents)
      .where(eq(s.consents.tokenHash, hashToken(req.params.token)))
      .limit(1);
    if (!consent) return apiError(res, 404, "NOT_FOUND", "Consent link not found or expired.");

    const [org] = await db.select().from(s.organizations).where(eq(s.organizations.id, consent.orgId)).limit(1);
    if (!org) return apiError(res, 404, "NOT_FOUND", "Clinic not found.");

    const texts = org.consentTextsJson ? JSON.parse(org.consentTextsJson) : {};
    return res.json({
      consent: {
        id: consent.id,
        type: consent.type,
        language: consent.language,
        given: consent.given,
        givenAt: consent.givenAt,
      },
      clinic: {
        name: org.name,
        address: org.address,
        phone: org.phone,
        audioRetentionDays: org.audioRetentionDays,
      },
      texts,
    });
  });

  router.post("/consent/:token", rateLimit(30, 15 * 60_000), async (req, res) => {
    const { given, language } = z
      .object({ given: z.boolean(), language: z.enum(["en", "kn", "hi", "ta", "te"]).optional() })
      .parse(req.body);
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");

    const [consent] = await db
      .select()
      .from(s.consents)
      .where(eq(s.consents.tokenHash, hashToken(req.params.token)))
      .limit(1);
    if (!consent) return apiError(res, 404, "NOT_FOUND", "Consent link not found.");

    await db
      .update(s.consents)
      .set({
        given,
        language: language || consent.language,
        givenAt: given ? new Date() : null,
        withdrawnAt: given ? null : new Date(),
      })
      .where(eq(s.consents.id, consent.id));

    return res.json({ ok: true, given });
  });

  // ==========================================================================
  // PUBLIC PATIENT COPY (/api/v1/public/p/:token) — SIGNED DOCS ONLY
  // ==========================================================================
  async function resolvePatientLink(token: string) {
    const db = await getDb();
    if (!db) return null;
    const [link] = await db
      .select()
      .from(s.patientLinks)
      .where(
        and(
          eq(s.patientLinks.tokenHash, hashToken(token)),
          isNull(s.patientLinks.revokedAt),
          gt(s.patientLinks.expiresAt, new Date())
        )
      )
      .limit(1);
    if (!link) return null;

    const [org] = await db.select().from(s.organizations).where(eq(s.organizations.id, link.orgId)).limit(1);
    const [pat] = await db.select().from(s.patients).where(eq(s.patients.id, link.patientId)).limit(1);
    const [consult] = await db.select().from(s.consults).where(eq(s.consults.id, link.consultId)).limit(1);
    if (!org || !pat || !consult) return null;
    // HARD CLINICAL SAFETY RULE: Never expose unsigned consults via patient copy!
    if (consult.status !== "signed" && consult.status !== "amended") return null;

    return { db, link, org, pat, consult, dek: unwrapDek(org.wrappedDek) };
  }

  router.get("/p/:token", rateLimit(60, 15 * 60_000), async (req, res) => {
    const resolved = await resolvePatientLink(req.params.token);
    if (!resolved) return apiError(res, 404, "NOT_FOUND", "This patient copy link is invalid, revoked, or expired.");
    return res.json({
      clinicName: resolved.org.name,
      clinicPhone: resolved.org.phone,
      preferredLanguage: resolved.pat.preferredLanguage,
      requiresPhoneLast4: true,
    });
  });

  router.post("/p/:token/verify", rateLimit(20, 15 * 60_000), async (req, res) => {
    const { last4 } = z.object({ last4: z.string().regex(/^\d{4}$/, "Enter the last 4 digits of your phone number.") }).parse(req.body);
    const resolved = await resolvePatientLink(req.params.token);
    if (!resolved) return apiError(res, 404, "NOT_FOUND", "Link not found or expired.");

    if (resolved.pat.phoneLast4 !== last4) {
      return apiError(res, 403, "PHONE_MISMATCH", "Those last 4 digits do not match our clinic record.");
    }

    const { db, link, org, pat, consult, dek } = resolved;
    await db.update(s.patientLinks).set({ views: link.views + 1 }).where(eq(s.patientLinks.id, link.id));
    await logAccess(org.id, null, pat.id, "patient_link_open", getClientIp(req));

    const [clin] = await db.select().from(s.clinicians).where(eq(s.clinicians.id, consult.clinicianId)).limit(1);

    // Strictly SIGNED documents only
    const [rxRow] = await db
      .select()
      .from(s.prescriptions)
      .where(and(eq(s.prescriptions.consultId, consult.id), eq(s.prescriptions.status, "signed")))
      .orderBy(desc(s.prescriptions.version))
      .limit(1);

    const [exRow] = await db
      .select()
      .from(s.exercisePlans)
      .where(and(eq(s.exercisePlans.consultId, consult.id), eq(s.exercisePlans.status, "signed")))
      .orderBy(desc(s.exercisePlans.version))
      .limit(1);

    const [instRow] = await db
      .select()
      .from(s.instructions)
      .where(and(eq(s.instructions.consultId, consult.id), eq(s.instructions.status, "signed")))
      .orderBy(desc(s.instructions.version))
      .limit(1);

    const [fuRow] = await db
      .select()
      .from(s.followUps)
      .where(and(eq(s.followUps.consultId, consult.id), eq(s.followUps.orgId, org.id)))
      .limit(1);

    return res.json({
      isAmended: consult.status === "amended",
      visitDate: new Date(consult.checkedInAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      clinic: {
        name: org.name,
        address: org.address,
        pinCode: org.pinCode,
        phone: org.phone,
        letterhead: org.letterheadJson ? JSON.parse(org.letterheadJson) : {},
      },
      clinician: clin
        ? {
            displayName: clin.displayName,
            profession: clin.profession,
            qualifications: clin.qualifications,
            council: clin.council,
            registrationNo: clin.registrationNo,
            emergencyPhone: clin.emergencyPhone,
          }
        : null,
      patient: {
        name: decryptString(pat.nameEnc, dek),
        age: decryptString(pat.ageEnc, dek),
        sex: pat.sex,
        preferredLanguage: pat.preferredLanguage,
        allergies: decryptJson<AllergyEntry[]>(pat.allergiesEnc, dek, []),
      },
      prescription: rxRow
        ? {
            version: rxRow.version,
            amendReason: rxRow.amendReason,
            signedAt: rxRow.signedAt,
            items: decryptJson<PrescriptionItem[]>(rxRow.itemsEnc, dek, []),
            advice: decryptString(rxRow.adviceEnc, dek),
          }
        : null,
      exercisePlan: exRow
        ? {
            version: exRow.version,
            items: decryptJson<ExercisePlanItem[]>(exRow.itemsEnc, dek, []),
            advice: decryptString(exRow.adviceEnc, dek),
          }
        : null,
      instructions: instRow
        ? {
            version: instRow.version,
            language: instRow.language,
            blocks: decryptJson<InstructionBlocks>(instRow.blocksEnc, dek, {
              language: "en",
              medicineSchedule: [],
              advice: [],
              warningSigns: [],
              freeText: "",
              followUpText: "",
            }),
          }
        : null,
      followUp: fuRow ? { dueOn: fuRow.dueOn, reason: fuRow.reason } : null,
    });
  });

  router.get("/p/:token/pdf/:kind", rateLimit(20, 15 * 60_000), async (req, res) => {
    const last4 = String(req.query.last4 || "");
    const resolved = await resolvePatientLink(req.params.token);
    if (!resolved || resolved.pat.phoneLast4 !== last4) {
      return apiError(res, 403, "FORBIDDEN", "Phone verification required.");
    }
    const kind = req.params.kind as "prescription" | "exercise_plan" | "instructions";
    const { db, org, pat, consult, dek } = resolved;
    const [clin] = await db.select().from(s.clinicians).where(eq(s.clinicians.id, consult.clinicianId)).limit(1);
    const [rxRow] = await db.select().from(s.prescriptions).where(and(eq(s.prescriptions.consultId, consult.id), eq(s.prescriptions.status, "signed"))).orderBy(desc(s.prescriptions.version)).limit(1);
    const [exRow] = await db.select().from(s.exercisePlans).where(and(eq(s.exercisePlans.consultId, consult.id), eq(s.exercisePlans.status, "signed"))).orderBy(desc(s.exercisePlans.version)).limit(1);
    const [instRow] = await db.select().from(s.instructions).where(and(eq(s.instructions.consultId, consult.id), eq(s.instructions.status, "signed"))).orderBy(desc(s.instructions.version)).limit(1);

    const pdf = await renderDocumentPdf({
      kind,
      format: req.query.format === "A5" ? "A5" : "A4",
      isDraft: false,
      version: rxRow?.version || instRow?.version || 1,
      signedAt: consult.signedAt ? new Date(consult.signedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null,
      org: { name: org.name, specialty: org.specialty, address: org.address, pinCode: org.pinCode, phone: org.phone },
      clinician: clin,
      patient: {
        name: decryptString(pat.nameEnc, dek),
        age: decryptString(pat.ageEnc, dek),
        sex: pat.sex,
        patientCode: pat.patientCode,
        allergies: decryptJson<AllergyEntry[]>(pat.allergiesEnc, dek, []),
      },
      visitDate: new Date(consult.checkedInAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      rxItems: rxRow ? decryptJson<PrescriptionItem[]>(rxRow.itemsEnc, dek, []) : [],
      rxAdvice: rxRow ? decryptString(rxRow.adviceEnc, dek) : "",
      exerciseItems: exRow ? decryptJson<ExercisePlanItem[]>(exRow.itemsEnc, dek, []) : [],
      instructions: instRow ? decryptJson<InstructionBlocks>(instRow.blocksEnc, dek, {
        language: "en",
        medicineSchedule: [],
        advice: [],
        warningSigns: [],
        freeText: "",
        followUpText: "",
      }) : undefined,
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Cache-Control", "no-store");
    return res.send(pdf);
  });

  return router;
}

// ============================================================================
// PLATFORM ADMIN (/api/v1/admin/*) — STRICTLY ZERO CLINICAL / PATIENT DATA
// ============================================================================
export function createAdminRouter() {
  const router = Router();
  router.use(requirePlatformAdmin);

  router.get("/overview", async (_req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgs = await db.select({ id: s.organizations.id, name: s.organizations.name, specialty: s.organizations.specialty, isDemo: s.organizations.isDemo, createdAt: s.organizations.createdAt }).from(s.organizations);
    const userRows = await db.select({ id: s.users.id, email: s.users.email, name: s.users.name, platformRole: s.users.platformRole, lastSignedIn: s.users.lastSignedIn }).from(s.users);
    const jobs = await db.select().from(s.jobRuns).orderBy(desc(s.jobRuns.startedAt)).limit(20);
    const outboxRows = await db.select({ id: s.outbox.id, channel: s.outbox.channel, subject: s.outbox.subject, status: s.outbox.status, createdAt: s.outbox.createdAt }).from(s.outbox).orderBy(desc(s.outbox.createdAt)).limit(30);

    return res.json({
      counts: {
        organizations: orgs.length,
        users: userRows.length,
        jobRuns: jobs.length,
        simulatedMessages: outboxRows.length,
      },
      organizations: orgs,
      users: userRows,
      jobRuns: jobs,
      outbox: outboxRows,
      systemHealth: {
        status: "healthy",
        database: "connected",
        pdfRenderer: "chromium-headless",
        encryption: "AES-256-GCM (per-org DEK)",
        uptimeSeconds: Math.round(process.uptime()),
      },
    });
  });

  router.post("/jobs/:name/run", async (req, res) => {
    const name = req.params.name;
    let result: unknown;
    if (name === "follow_up_reminders") result = await runFollowUpRemindersJob();
    else if (name === "unsigned_draft_nudges") result = await runUnsignedDraftNudgesJob();
    else if (name === "audio_retention_cleanup") result = await runAudioRetentionJob();
    else if (name === "link_expiry_cleanup") result = await runLinkExpiryJob();
    else return apiError(res, 404, "UNKNOWN_JOB", "Unknown scheduled job name.");
    return res.json({ ok: true, jobName: name, result });
  });

  return router;
}
