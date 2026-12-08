import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import {
  decryptJson,
  decryptString,
  encryptJson,
  encryptString,
  extractPhoneLast4,
  hashPhone,
  hashToken,
  randomToken,
} from "../lib/crypto";
import { getEncryptedFile, putEncryptedFile } from "../lib/storage";
import {
  apiError,
  broadcastOrgEvent,
  getClientIp,
  logAccess,
  logAudit,
  requireOrg,
  requireRole,
} from "./middleware";
import {
  checkAllergyConflicts,
  structureTranscript,
  validateSignReadiness,
} from "../../shared/structuring/engine";
import {
  AllergyEntrySchema,
  AllergyOverrideSchema,
  ExercisePlanItemSchema,
  InstructionBlocksSchema,
  NoteSectionSchema,
  PrescriptionItemSchema,
  type AllergyEntry,
  type AllergyOverride,
  type ExercisePlanItem,
  type InstructionBlocks,
  type NoteSection,
  type PrescriptionItem,
  type TranscriptSegmentDTO,
} from "../../shared/schemas";
import { buildDocumentHtml, renderDocumentPdf, type PrintableDocContext } from "./pdf";

function decryptPatient(row: typeof s.patients.$inferSelect, dek: Buffer) {
  return {
    id: row.id,
    patientCode: row.patientCode,
    name: decryptString(row.nameEnc, dek),
    phone: decryptString(row.phoneEnc, dek),
    phoneLast4: row.phoneLast4,
    age: decryptString(row.ageEnc, dek),
    sex: row.sex,
    preferredLanguage: row.preferredLanguage,
    address: decryptString(row.addressEnc, dek),
    abhaNumber: decryptString(row.abhaNumberEnc, dek),
    allergies: decryptJson<AllergyEntry[]>(row.allergiesEnc, dek, []),
    conditionsNoted: decryptJson<string[]>(row.conditionsNotedEnc, dek, []),
    deletedAt: row.deletedAt,
    createdAt: row.createdAt,
  };
}

function formatDateDisplay(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function createClinicalRouter() {
  const router = Router();
  router.use(requireOrg);

  // ==========================================================================
  // PATIENTS
  // ==========================================================================
  router.get("/patients", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const q = String(req.query.q || "").trim().toLowerCase();

    const rows = await db
      .select()
      .from(s.patients)
      .where(and(eq(s.patients.orgId, orgId), isNull(s.patients.deletedAt)))
      .orderBy(desc(s.patients.createdAt))
      .limit(200);

    let list = rows.map((r) => decryptPatient(r, dek));
    if (q) {
      const digits = q.replace(/\D/g, "");
      const phoneDigest = digits.length >= 10 ? hashPhone(digits, dek) : null;
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.patientCode.toLowerCase().includes(q) ||
          p.phone.replace(/\s+/g, "").includes(q.replace(/\s+/g, "")) ||
          (phoneDigest && rows.find((r) => r.id === p.id)?.phoneHash === phoneDigest)
      );
    }

    return res.json({ patients: list });
  });

  router.post("/patients", async (req, res) => {
    const parsed = z
      .object({
        name: z.string().min(2),
        phone: z.string().min(8),
        age: z.union([z.string(), z.number()]).transform(String),
        sex: z.enum(["F", "M", "Other"]),
        preferredLanguage: z.enum(["en", "kn", "hi", "ta", "te"]).default("en"),
        address: z.string().optional(),
        abhaNumber: z.string().optional(),
        allergies: z.array(AllergyEntrySchema).default([]),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid patient details.");
    }

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const id = crypto.randomUUID();
    const code = `PT-${Math.floor(1000 + Math.random() * 9000)}`;

    await db.insert(s.patients).values({
      id,
      orgId,
      patientCode: code,
      nameEnc: encryptString(parsed.data.name.trim(), dek),
      phoneEnc: encryptString(parsed.data.phone.trim(), dek),
      phoneHash: hashPhone(parsed.data.phone, dek),
      phoneLast4: extractPhoneLast4(parsed.data.phone),
      ageEnc: encryptString(parsed.data.age, dek),
      sex: parsed.data.sex,
      preferredLanguage: parsed.data.preferredLanguage,
      addressEnc: parsed.data.address ? encryptString(parsed.data.address, dek) : null,
      abhaNumberEnc: parsed.data.abhaNumber ? encryptString(parsed.data.abhaNumber, dek) : null,
      allergiesEnc: encryptJson(parsed.data.allergies, dek),
      conditionsNotedEnc: encryptJson([], dek),
    });

    await logAudit(orgId, req.auth!.user.id, "patient_created", "patient", id, {}, getClientIp(req));
    const [row] = await db.select().from(s.patients).where(eq(s.patients.id, id)).limit(1);
    return res.status(201).json({ patient: decryptPatient(row, dek) });
  });

  router.get("/patients/:id", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [row] = await db
      .select()
      .from(s.patients)
      .where(and(eq(s.patients.id, req.params.id), eq(s.patients.orgId, orgId)))
      .limit(1);
    if (!row) return apiError(res, 404, "NOT_FOUND", "Patient not found.");

    await logAccess(orgId, req.auth!.user.id, row.id, "view_patient", getClientIp(req));

    const consultRows = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.orgId, orgId), eq(s.consults.patientId, row.id)))
      .orderBy(desc(s.consults.checkedInAt));

    const followUpRows = await db
      .select()
      .from(s.followUps)
      .where(and(eq(s.followUps.orgId, orgId), eq(s.followUps.patientId, row.id)))
      .orderBy(desc(s.followUps.dueOn));

    const photoRows = await db
      .select()
      .from(s.photos)
      .where(and(eq(s.photos.orgId, orgId), eq(s.photos.patientId, row.id)))
      .orderBy(desc(s.photos.createdAt));

    const chartRows = await db
      .select()
      .from(s.dentalCharts)
      .where(and(eq(s.dentalCharts.orgId, orgId), eq(s.dentalCharts.patientId, row.id)))
      .orderBy(desc(s.dentalCharts.createdAt));

    const reqRows = await db
      .select()
      .from(s.dataRequests)
      .where(and(eq(s.dataRequests.orgId, orgId), eq(s.dataRequests.patientId, row.id)))
      .orderBy(desc(s.dataRequests.createdAt));

    return res.json({
      patient: decryptPatient(row, dek),
      consults: consultRows,
      followUps: followUpRows,
      photos: photoRows.map((p) => ({
        id: p.id,
        consultId: p.consultId,
        bodySite: p.bodySite,
        caption: decryptString(p.captionEnc, dek),
        consentId: p.consentId,
        createdAt: p.createdAt,
      })),
      dentalCharts: chartRows.map((c) => ({
        id: c.id,
        consultId: c.consultId,
        teeth: decryptJson<Record<string, { status: string; note: string }>>(c.teethEnc, dek, {}),
        createdAt: c.createdAt,
      })),
      dataRequests: reqRows,
    });
  });

  router.patch("/patients/:id", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const [row] = await db
      .select()
      .from(s.patients)
      .where(and(eq(s.patients.id, req.params.id), eq(s.patients.orgId, orgId)))
      .limit(1);
    if (!row) return apiError(res, 404, "NOT_FOUND", "Patient not found.");

    const body = req.body as Record<string, unknown>;
    const updates: Partial<typeof s.patients.$inferInsert> = {};
    if (typeof body.name === "string" && body.name.trim()) updates.nameEnc = encryptString(body.name.trim(), dek);
    if (typeof body.phone === "string" && body.phone.trim()) {
      updates.phoneEnc = encryptString(body.phone.trim(), dek);
      updates.phoneHash = hashPhone(body.phone, dek);
      updates.phoneLast4 = extractPhoneLast4(body.phone);
    }
    if (typeof body.age === "string" || typeof body.age === "number") updates.ageEnc = encryptString(String(body.age), dek);
    if (typeof body.sex === "string") updates.sex = body.sex;
    if (typeof body.preferredLanguage === "string") updates.preferredLanguage = body.preferredLanguage;
    if (Array.isArray(body.allergies)) updates.allergiesEnc = encryptJson(body.allergies, dek);
    if (Array.isArray(body.conditionsNoted)) updates.conditionsNotedEnc = encryptJson(body.conditionsNoted, dek);

    await db.update(s.patients).set(updates).where(eq(s.patients.id, row.id));
    await logAudit(orgId, req.auth!.user.id, "patient_updated", "patient", row.id, {}, getClientIp(req));
    const [fresh] = await db.select().from(s.patients).where(eq(s.patients.id, row.id)).limit(1);
    return res.json({ patient: decryptPatient(fresh, dek) });
  });

  // ==========================================================================
  // TODAY'S QUEUE & CHECK-IN
  // ==========================================================================
  router.get("/queue", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const allConsults = await db
      .select()
      .from(s.consults)
      .where(eq(s.consults.orgId, orgId))
      .orderBy(s.consults.queueOrder, desc(s.consults.checkedInAt))
      .limit(120);

    const todayQueue = allConsults.filter(
      (c) =>
        c.status === "waiting" ||
        c.status === "in_consult" ||
        c.status === "drafting" ||
        c.status === "needs_review" ||
        new Date(c.checkedInAt) >= todayStart
    );

    const patRows = await db.select().from(s.patients).where(eq(s.patients.orgId, orgId));
    const patMap = new Map(patRows.map((p) => [p.id, decryptPatient(p, dek)]));
    const clinRows = await db.select().from(s.clinicians).where(eq(s.clinicians.orgId, orgId));
    const clinMap = new Map(clinRows.map((c) => [c.id, c]));

    const items = todayQueue.map((c) => {
      const p = patMap.get(c.patientId);
      const cl = clinMap.get(c.clinicianId);
      return {
        id: c.id,
        status: c.status,
        mode: c.mode,
        chiefReason: c.chiefReason,
        queueOrder: c.queueOrder,
        checkedInAt: c.checkedInAt,
        startedAt: c.startedAt,
        signedAt: c.signedAt,
        documentationSeconds: c.documentationSeconds,
        patient: p
          ? { id: p.id, name: p.name, age: p.age, sex: p.sex, preferredLanguage: p.preferredLanguage, patientCode: p.patientCode, allergiesCount: p.allergies.length }
          : null,
        clinician: cl ? { id: cl.id, displayName: cl.displayName, profession: cl.profession } : null,
      };
    });

    const signedToday = items.filter((i) => i.status === "signed" || i.status === "amended").length;
    const draftsToSign = items.filter((i) => i.status === "needs_review" || i.status === "drafting").length;
    const totalSignedAll = allConsults.filter((c) => c.status === "signed" || c.status === "amended");
    const avgDocSec =
      totalSignedAll.length > 0
        ? Math.round(
            totalSignedAll.reduce((acc, c) => acc + (c.documentationSeconds || 150), 0) / totalSignedAll.length
          )
        : 0;
    const sameDayCount = totalSignedAll.filter(
      (c) => c.signedAt && new Date(c.signedAt).toDateString() === new Date(c.checkedInAt).toDateString()
    ).length;
    const sameDayRate = totalSignedAll.length > 0 ? Math.round((sameDayCount / totalSignedAll.length) * 100) : 100;

    return res.json({
      queue: items,
      clinicians: clinRows,
      kpis: {
        seenToday: items.length,
        signedToday,
        draftsToSign,
        sameDaySignRate: sameDayRate,
        avgDocSeconds: avgDocSec,
      },
    });
  });

  router.post("/queue/checkin", async (req, res) => {
    const parsed = z
      .object({
        patientId: z.string().min(1),
        clinicianId: z.string().optional(),
        chiefReason: z.string().min(1).max(240),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Select a patient and enter a reason for visit.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;

    const [pat] = await db
      .select()
      .from(s.patients)
      .where(and(eq(s.patients.id, parsed.data.patientId), eq(s.patients.orgId, orgId)))
      .limit(1);
    if (!pat) return apiError(res, 404, "NOT_FOUND", "Patient not found.");

    let clinId = parsed.data.clinicianId || req.auth!.clinician?.id;
    if (!clinId) {
      const [firstClin] = await db.select().from(s.clinicians).where(eq(s.clinicians.orgId, orgId)).limit(1);
      clinId = firstClin?.id;
    }
    if (!clinId) return apiError(res, 400, "NO_CLINICIAN", "No clinician configured in this clinic.");

    const id = crypto.randomUUID();
    await db.insert(s.consults).values({
      id,
      orgId,
      patientId: pat.id,
      clinicianId: clinId,
      templateId: `tpl-global-${req.auth!.org!.specialty}`,
      status: "waiting",
      mode: "ambient",
      chiefReason: parsed.data.chiefReason.trim(),
      queueOrder: 10,
      languagesHeardJson: JSON.stringify([pat.preferredLanguage]),
    });

    broadcastOrgEvent(orgId, "queue_updated", { consultId: id, action: "checkin" });
    await logAudit(orgId, req.auth!.user.id, "consult_checked_in", "consult", id, {}, getClientIp(req));
    return res.status(201).json({ consultId: id });
  });

  // Simulated ABDM Scan and Share check-in
  router.post("/queue/abdm-scan-share", async (req, res) => {
    const parsed = z
      .object({
        token: z.string().min(3),
        patientName: z.string().min(2).default("Asha Devi (ABDM Demo)"),
        phone: z.string().default("+91 90000 09876"),
        age: z.string().default("38"),
        sex: z.enum(["F", "M", "Other"]).default("F"),
        preferredLanguage: z.enum(["en", "kn", "hi", "ta", "te"]).default("kn"),
        chiefReason: z.string().default("OPD visit via ABDM Scan & Share (Simulated)"),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Enter a Scan & Share token.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const patId = crypto.randomUUID();
    await db.insert(s.patients).values({
      id: patId,
      orgId,
      patientCode: `ABDM-${parsed.data.token.slice(-4).toUpperCase()}`,
      nameEnc: encryptString(parsed.data.patientName, dek),
      phoneEnc: encryptString(parsed.data.phone, dek),
      phoneHash: hashPhone(parsed.data.phone, dek),
      phoneLast4: extractPhoneLast4(parsed.data.phone),
      ageEnc: encryptString(parsed.data.age, dek),
      sex: parsed.data.sex,
      preferredLanguage: parsed.data.preferredLanguage,
      abhaNumberEnc: encryptString(`DEMO-ABHA-${parsed.data.token}`, dek),
      allergiesEnc: encryptJson([], dek),
      conditionsNotedEnc: encryptJson([], dek),
    });

    const [clin] = await db.select().from(s.clinicians).where(eq(s.clinicians.orgId, orgId)).limit(1);
    const consultId = crypto.randomUUID();
    await db.insert(s.consults).values({
      id: consultId,
      orgId,
      patientId: patId,
      clinicianId: req.auth!.clinician?.id || clin.id,
      templateId: `tpl-global-${req.auth!.org!.specialty}`,
      status: "waiting",
      mode: "ambient",
      chiefReason: parsed.data.chiefReason,
      queueOrder: 1,
      languagesHeardJson: JSON.stringify([parsed.data.preferredLanguage]),
    });

    await db.insert(s.abdmEvents).values({
      id: crypto.randomUUID(),
      orgId,
      patientId: patId,
      consultId,
      kind: "scan_share",
      payloadJson: JSON.stringify({ token: parsed.data.token, simulated: true }),
      status: "simulated_ok",
    });

    broadcastOrgEvent(orgId, "queue_updated", { consultId, action: "abdm_checkin" });
    return res.status(201).json({ consultId, patientId: patId, simulated: true });
  });

  router.patch("/queue/reorder", async (req, res) => {
    const { orderedIds } = z.object({ orderedIds: z.array(z.string()) }).parse(req.body);
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(s.consults)
        .set({ queueOrder: i })
        .where(and(eq(s.consults.id, orderedIds[i]), eq(s.consults.orgId, orgId)));
    }
    broadcastOrgEvent(orgId, "queue_updated", { action: "reorder" });
    return res.json({ ok: true });
  });

  // ==========================================================================
  // CONSENTS
  // ==========================================================================
  router.post("/consents", async (req, res) => {
    const parsed = z
      .object({
        patientId: z.string(),
        consultId: z.string().optional(),
        type: z.enum(["recording", "photos", "sharing", "abdm"]).default("recording"),
        language: z.enum(["en", "kn", "hi", "ta", "te"]).default("en"),
        method: z.enum(["tap_on_own_phone", "verbal_witnessed_by_clinician"]).default("verbal_witnessed_by_clinician"),
        given: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid consent payload.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const id = crypto.randomUUID();
    const rawToken = parsed.data.method === "tap_on_own_phone" ? randomToken(20) : null;

    await db.insert(s.consents).values({
      id,
      orgId,
      patientId: parsed.data.patientId,
      consultId: parsed.data.consultId || null,
      type: parsed.data.type,
      language: parsed.data.language,
      method: parsed.data.method,
      tokenHash: rawToken ? hashToken(rawToken) : null,
      given: parsed.data.given ?? null,
      givenAt: parsed.data.given === true ? new Date() : null,
      witnessedBy: req.auth!.clinician?.id || req.auth!.user.id,
    });

    if (rawToken) {
      await db.insert(s.outbox).values({
        id: crypto.randomUUID(),
        orgId,
        channel: "sms",
        recipientMasked: "+91 90000 0****",
        subject: "Consent link (Simulated)",
        bodyPreview: `Tap to review and confirm ${parsed.data.type} consent in ${parsed.data.language.toUpperCase()}.`,
        linkUrl: `/consent/${rawToken}`,
        status: "simulated_sent",
      });
    }

    return res.status(201).json({
      consentId: id,
      ...(rawToken ? { consentLink: `/consent/${rawToken}` } : {}),
    });
  });

  // ==========================================================================
  // CONSULT WORKSPACE & RECORDER
  // ==========================================================================
  router.get("/consults/:id", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const role = req.auth!.role!;

    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");

    // Section 3.2: Front desk cannot view clinical notes (only print signed docs)
    if (role === "front_desk" && consult.status !== "signed" && consult.status !== "amended") {
      return apiError(res, 403, "FORBIDDEN", "Front desk can only access signed documents for printing.");
    }

    const [patRow] = await db.select().from(s.patients).where(eq(s.patients.id, consult.patientId)).limit(1);
    if (!patRow) return apiError(res, 404, "NOT_FOUND", "Patient not found.");
    const patient = decryptPatient(patRow, dek);

    await logAccess(orgId, req.auth!.user.id, patient.id, "view_consult", getClientIp(req));

    const [clinician] = await db.select().from(s.clinicians).where(eq(s.clinicians.id, consult.clinicianId)).limit(1);
    const consentRows = await db
      .select()
      .from(s.consents)
      .where(and(eq(s.consents.orgId, orgId), eq(s.consents.consultId, consult.id)))
      .orderBy(desc(s.consents.createdAt));

    const segRows =
      role === "front_desk"
        ? []
        : await db
            .select()
            .from(s.transcriptSegments)
            .where(and(eq(s.transcriptSegments.orgId, orgId), eq(s.transcriptSegments.consultId, consult.id)))
            .orderBy(s.transcriptSegments.idx);

    const segments: TranscriptSegmentDTO[] = segRows.map((r) => ({
      id: r.id,
      idx: r.idx,
      startMs: r.startMs,
      endMs: r.endMs,
      speaker: r.speaker as "clinician" | "patient",
      language: r.language as "en" | "kn" | "hi" | "ta" | "te",
      text: decryptString(r.textEnc, dek),
      source: r.source as TranscriptSegmentDTO["source"],
    }));

    const noteRows =
      role === "front_desk"
        ? []
        : await db
            .select()
            .from(s.notes)
            .where(and(eq(s.notes.orgId, orgId), eq(s.notes.consultId, consult.id)))
            .orderBy(desc(s.notes.version));

    const rxRows = await db
      .select()
      .from(s.prescriptions)
      .where(and(eq(s.prescriptions.orgId, orgId), eq(s.prescriptions.consultId, consult.id)))
      .orderBy(desc(s.prescriptions.version));

    const exRows = await db
      .select()
      .from(s.exercisePlans)
      .where(and(eq(s.exercisePlans.orgId, orgId), eq(s.exercisePlans.consultId, consult.id)))
      .orderBy(desc(s.exercisePlans.version));

    const instRows = await db
      .select()
      .from(s.instructions)
      .where(and(eq(s.instructions.orgId, orgId), eq(s.instructions.consultId, consult.id)))
      .orderBy(desc(s.instructions.version));

    const [dentalRow] = await db
      .select()
      .from(s.dentalCharts)
      .where(and(eq(s.dentalCharts.orgId, orgId), eq(s.dentalCharts.consultId, consult.id)))
      .limit(1);

    const photoRows = await db
      .select()
      .from(s.photos)
      .where(and(eq(s.photos.orgId, orgId), eq(s.photos.consultId, consult.id)))
      .orderBy(desc(s.photos.createdAt));

    const [linkRow] = await db
      .select()
      .from(s.patientLinks)
      .where(and(eq(s.patientLinks.orgId, orgId), eq(s.patientLinks.consultId, consult.id), isNull(s.patientLinks.revokedAt)))
      .orderBy(desc(s.patientLinks.createdAt))
      .limit(1);

    const [followUpRow] = await db
      .select()
      .from(s.followUps)
      .where(and(eq(s.followUps.orgId, orgId), eq(s.followUps.consultId, consult.id)))
      .limit(1);

    const latestNote = noteRows[0]
      ? {
          ...noteRows[0],
          sections: decryptJson<NoteSection[]>(noteRows[0].sectionsEnc, dek, []),
        }
      : null;

    const latestRx = rxRows[0]
      ? {
          ...rxRows[0],
          items: decryptJson<PrescriptionItem[]>(rxRows[0].itemsEnc, dek, []),
          advice: decryptString(rxRows[0].adviceEnc, dek),
          allergyOverrides: decryptJson<AllergyOverride[]>(rxRows[0].allergyOverridesEnc, dek, []),
        }
      : null;

    const latestEx = exRows[0]
      ? {
          ...exRows[0],
          items: decryptJson<ExercisePlanItem[]>(exRows[0].itemsEnc, dek, []),
          advice: decryptString(exRows[0].adviceEnc, dek),
        }
      : null;

    const latestInst = instRows[0]
      ? {
          ...instRows[0],
          blocks: decryptJson<InstructionBlocks>(instRows[0].blocksEnc, dek, {
            language: patient.preferredLanguage as "en",
            medicineSchedule: [],
            advice: [],
            warningSigns: [],
            freeText: "",
            followUpText: "",
          }),
        }
      : null;

    const allergyConflicts = latestRx ? checkAllergyConflicts(latestRx.items, patient.allergies) : [];
    const signBlockers =
      clinician && role !== "front_desk"
        ? validateSignReadiness({
            sections: latestNote?.sections || [],
            rxItems: latestRx?.items || [],
            exerciseItems: latestEx?.items || [],
            allergies: patient.allergies,
            allergyOverrides: latestRx?.allergyOverrides || [],
            clinician,
            org: req.auth!.org!,
          })
        : [];

    // Previous signed consult summary for continuity
    const prevConsults = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.orgId, orgId), eq(s.consults.patientId, patient.id), eq(s.consults.status, "signed")))
      .orderBy(desc(s.consults.signedAt))
      .limit(3);
    const previousVisit = prevConsults.find((c) => c.id !== consult.id) || null;

    return res.json({
      consult,
      patient,
      clinician,
      consents: consentRows,
      segments,
      note: latestNote,
      noteVersions: noteRows.map((n) => ({ id: n.id, version: n.version, status: n.status, signedAt: n.signedAt, amendReason: n.amendReason })),
      prescription: latestRx,
      exercisePlan: latestEx,
      instructions: latestInst,
      dentalChart: dentalRow ? decryptJson<Record<string, { status: string; note: string }>>(dentalRow.teethEnc, dek, {}) : {},
      photos: photoRows.map((p) => ({
        id: p.id,
        bodySite: p.bodySite,
        caption: decryptString(p.captionEnc, dek),
        consentId: p.consentId,
        createdAt: p.createdAt,
      })),
      followUp: followUpRow || null,
      patientLink: linkRow
        ? {
            id: linkRow.id,
            url: linkRow.demoPlainToken ? `/p/${linkRow.demoPlainToken}` : null,
            expiresAt: linkRow.expiresAt,
            views: linkRow.views,
          }
        : null,
      allergyConflicts,
      signBlockers,
      previousVisit,
    });
  });

  // Start consult (recorder entry)
  router.post("/consults/:id/start", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const { mode } = z
      .object({ mode: z.enum(["ambient", "dictation", "typed", "simulated"]).default("ambient") })
      .parse(req.body || {});
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;

    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");

    // Section 9.1: Ambient recording requires recorded consent
    if (mode === "ambient") {
      const [consent] = await db
        .select()
        .from(s.consents)
        .where(
          and(
            eq(s.consents.orgId, orgId),
            eq(s.consents.consultId, consult.id),
            eq(s.consents.type, "recording"),
            eq(s.consents.given, true)
          )
        )
        .limit(1);
      if (!consent) {
        return apiError(res, 400, "CONSENT_REQUIRED", "Patient recording consent is required before starting ambient recording.");
      }
    }

    await db
      .update(s.consults)
      .set({ status: "in_consult", mode, startedAt: consult.startedAt || new Date() })
      .where(eq(s.consults.id, consult.id));

    broadcastOrgEvent(orgId, "consult_started", { consultId: consult.id, mode });
    return res.json({ ok: true, mode });
  });

  // Encrypted audio chunk upload (resumable every 5 seconds)
  router.post("/consults/:id/recording/chunk", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const parsed = z
      .object({
        chunkIndex: z.number().int().min(0),
        seconds: z.number().min(0).default(5),
        dataBase64: z.string().min(4),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "INVALID_CHUNK", "Invalid audio chunk payload.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");

    const buf = Buffer.from(parsed.data.dataBase64, "base64");
    const key = await putEncryptedFile(
      `private/${orgId}/audio/${consult.id}/chunk-${String(parsed.data.chunkIndex).padStart(4, "0")}.enc`,
      buf,
      dek
    );

    const [existing] = await db
      .select()
      .from(s.recordings)
      .where(and(eq(s.recordings.orgId, orgId), eq(s.recordings.consultId, consult.id)))
      .limit(1);

    if (!existing) {
      await db.insert(s.recordings).values({
        id: crypto.randomUUID(),
        orgId,
        consultId: consult.id,
        audioPath: key,
        chunkCount: 1,
        seconds: Math.round(parsed.data.seconds),
      });
    } else {
      await db
        .update(s.recordings)
        .set({
          chunkCount: existing.chunkCount + 1,
          seconds: existing.seconds + Math.round(parsed.data.seconds),
          audioPath: key,
        })
        .where(eq(s.recordings.id, existing.id));
    }

    return res.json({ ok: true, chunkIndex: parsed.data.chunkIndex });
  });

  // Add transcript segment
  router.post("/consults/:id/transcript", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const parsed = z
      .object({
        speaker: z.enum(["clinician", "patient"]),
        language: z.enum(["en", "kn", "hi", "ta", "te"]).default("en"),
        text: z.string().min(1),
        source: z.enum(["speech", "dictation", "typed", "simulated"]).default("speech"),
        startMs: z.number().default(0),
        endMs: z.number().default(0),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Segment text is required.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");

    const existing = await db
      .select()
      .from(s.transcriptSegments)
      .where(and(eq(s.transcriptSegments.orgId, orgId), eq(s.transcriptSegments.consultId, consult.id)));

    const id = crypto.randomUUID();
    await db.insert(s.transcriptSegments).values({
      id,
      orgId,
      consultId: consult.id,
      idx: existing.length,
      startMs: parsed.data.startMs,
      endMs: parsed.data.endMs,
      speaker: parsed.data.speaker,
      language: parsed.data.language,
      textEnc: encryptString(parsed.data.text.trim(), dek),
      source: parsed.data.source,
    });

    return res.status(201).json({
      segment: {
        id,
        idx: existing.length,
        ...parsed.data,
      },
    });
  });

  // Correct transcript segment (versioned, audit-logged)
  router.patch("/consults/:id/transcript/:segId", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const { text, speaker, language } = z
      .object({
        text: z.string().min(1),
        speaker: z.enum(["clinician", "patient"]).optional(),
        language: z.enum(["en", "kn", "hi", "ta", "te"]).optional(),
      })
      .parse(req.body);

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [seg] = await db
      .select()
      .from(s.transcriptSegments)
      .where(
        and(
          eq(s.transcriptSegments.id, req.params.segId),
          eq(s.transcriptSegments.consultId, req.params.id),
          eq(s.transcriptSegments.orgId, orgId)
        )
      )
      .limit(1);
    if (!seg) return apiError(res, 404, "NOT_FOUND", "Segment not found.");

    await db
      .update(s.transcriptSegments)
      .set({
        textEnc: encryptString(text.trim(), dek),
        speaker: speaker || seg.speaker,
        language: language || seg.language,
        source: "edited",
        revision: seg.revision + 1,
      })
      .where(eq(s.transcriptSegments.id, seg.id));

    await logAudit(orgId, req.auth!.user.id, "transcript_edited", "transcript_segment", seg.id, { revision: seg.revision + 1 }, getClientIp(req));
    return res.json({ ok: true });
  });

  // End consult & run deterministic structuring engine
  async function runStructuringForConsult(consultId: string, orgId: string, specialty: string, dek: Buffer, canPrescribe: boolean) {
    const db = await getDb();
    if (!db) throw new Error("Database unavailable");

    const segRows = await db
      .select()
      .from(s.transcriptSegments)
      .where(and(eq(s.transcriptSegments.orgId, orgId), eq(s.transcriptSegments.consultId, consultId)))
      .orderBy(s.transcriptSegments.idx);

    const segments: TranscriptSegmentDTO[] = segRows.map((r) => ({
      id: r.id,
      idx: r.idx,
      startMs: r.startMs,
      endMs: r.endMs,
      speaker: r.speaker as "clinician" | "patient",
      language: r.language as "en" | "kn" | "hi" | "ta" | "te",
      text: decryptString(r.textEnc, dek),
      source: r.source as TranscriptSegmentDTO["source"],
    }));

    const formRows = await db
      .select()
      .from(s.formulary)
      .where(or(isNull(s.formulary.orgId), eq(s.formulary.orgId, orgId)));
    const formularyDTO = formRows.map((f) => ({
      id: f.id,
      genericName: f.genericName,
      formsStrengths: JSON.parse(f.formsStrengthsJson),
      brandAliases: JSON.parse(f.brandAliasesJson),
      drugClass: f.drugClass,
    }));

    const lexRows = await db
      .select()
      .from(s.lexiconEntries)
      .where(eq(s.lexiconEntries.orgId, orgId));
    const customLex = lexRows.map((l) => ({
      term: l.term,
      variants: JSON.parse(l.variantsJson) as string[],
      canonical: l.canonical,
    }));

    const result = structureTranscript(segments, specialty, formularyDTO, customLex);

    // Upsert draft note (never touch signed notes!)
    const [existingNote] = await db
      .select()
      .from(s.notes)
      .where(and(eq(s.notes.orgId, orgId), eq(s.notes.consultId, consultId), eq(s.notes.status, "draft")))
      .limit(1);

    if (existingNote) {
      await db
        .update(s.notes)
        .set({ sectionsEnc: encryptJson(result.sections, dek) })
        .where(eq(s.notes.id, existingNote.id));
    } else {
      await db.insert(s.notes).values({
        id: crypto.randomUUID(),
        orgId,
        consultId,
        version: 1,
        status: "draft",
        sectionsEnc: encryptJson(result.sections, dek),
      });
    }

    // Upsert draft prescription (ONLY if prescriber)
    if (canPrescribe && result.prescriptions.length > 0) {
      const [existingRx] = await db
        .select()
        .from(s.prescriptions)
        .where(and(eq(s.prescriptions.orgId, orgId), eq(s.prescriptions.consultId, consultId), eq(s.prescriptions.status, "draft")))
        .limit(1);
      if (existingRx) {
        await db
          .update(s.prescriptions)
          .set({ itemsEnc: encryptJson(result.prescriptions, dek) })
          .where(eq(s.prescriptions.id, existingRx.id));
      } else {
        await db.insert(s.prescriptions).values({
          id: crypto.randomUUID(),
          orgId,
          consultId,
          version: 1,
          status: "draft",
          itemsEnc: encryptJson(result.prescriptions, dek),
          adviceEnc: encryptString("Take medicines as directed. Contact clinic if symptoms worsen.", dek),
          allergyOverridesEnc: encryptJson([], dek),
        });
      }
    }

    // Upsert draft exercise plan (physio)
    if (specialty === "physiotherapy" && result.exercisePlan.length > 0) {
      const [existingEx] = await db
        .select()
        .from(s.exercisePlans)
        .where(and(eq(s.exercisePlans.orgId, orgId), eq(s.exercisePlans.consultId, consultId), eq(s.exercisePlans.status, "draft")))
        .limit(1);
      if (existingEx) {
        await db
          .update(s.exercisePlans)
          .set({ itemsEnc: encryptJson(result.exercisePlan, dek) })
          .where(eq(s.exercisePlans.id, existingEx.id));
      } else {
        await db.insert(s.exercisePlans).values({
          id: crypto.randomUUID(),
          orgId,
          consultId,
          version: 1,
          status: "draft",
          itemsEnc: encryptJson(result.exercisePlan, dek),
          adviceEnc: encryptString("Stop any exercise that causes sharp or radiating pain.", dek),
        });
      }
    }

    // Auto-create draft patient instructions in patient's preferred language
    const [consult] = await db.select().from(s.consults).where(eq(s.consults.id, consultId)).limit(1);
    const [pat] = consult ? await db.select().from(s.patients).where(eq(s.patients.id, consult.patientId)).limit(1) : [];
    const patLang = (pat?.preferredLanguage || "en") as "en" | "kn" | "hi" | "ta" | "te";

    const [existingInst] = await db
      .select()
      .from(s.instructions)
      .where(and(eq(s.instructions.orgId, orgId), eq(s.instructions.consultId, consultId), eq(s.instructions.status, "draft")))
      .limit(1);

    const blocks: InstructionBlocks = {
      language: patLang,
      medicineSchedule: result.prescriptions.map((rx) => ({
        medicine: `${rx.genericName} ${rx.strength} ${rx.form}`.trim(),
        morning: rx.dosePattern.startsWith("1") ? "1" : "0",
        afternoon: rx.dosePattern.split("-")[1] === "1" ? "1" : "0",
        night: rx.dosePattern.endsWith("1") ? "1" : "0",
        timingText: rx.timing || "After food",
        durationText: rx.duration || "As advised",
        englishRef: `${rx.genericName} ${rx.strength} ${rx.dosePattern} ${rx.timing} × ${rx.duration}`.trim(),
      })),
      advice: [
        {
          text:
            patLang === "kn"
              ? "ಸೂಚಿಸಿದಂತೆ ಆರೈಕೆ ಕ್ರಮಗಳನ್ನು ಪಾಲಿಸಿ ಮತ್ತು ಅಗತ್ಯವಿದ್ದರೆ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ."
              : patLang === "hi"
                ? "बताए अनुसार देखभाल करें और समय पर दवाइयाँ लें।"
                : "Follow the clinic advice and complete your prescribed course.",
          englishRef: "Follow the clinic advice and complete your prescribed course.",
          reviewed: patLang === "en",
        },
      ],
      warningSigns: [
        {
          text:
            patLang === "kn"
              ? "ನೋವು, ಊತ ಅಥವಾ ಜ್ವರ ಹೆಚ್ಚಾದರೆ ತಕ್ಷಣ ಕ್ಲಿನಿಕ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ."
              : patLang === "hi"
                ? "दर्द, सूजन या बुखार बढ़ने पर तुरंत क्लिनिक से संपर्क करें।"
                : "Contact the clinic immediately if pain, swelling, or fever increases.",
          englishRef: "Contact the clinic immediately if pain, swelling, or fever increases.",
          reviewed: patLang === "en",
        },
      ],
      freeText: "",
      followUpText: "Follow up as scheduled with your clinician.",
    };

    if (!existingInst) {
      await db.insert(s.instructions).values({
        id: crypto.randomUUID(),
        orgId,
        consultId,
        version: 1,
        status: "draft",
        language: patLang,
        blocksEnc: encryptJson(blocks, dek),
      });
    }

    await db
      .update(s.consults)
      .set({
        status: "needs_review",
        endedAt: new Date(),
        languagesHeardJson: JSON.stringify(result.languagesHeard),
      })
      .where(eq(s.consults.id, consultId));

    broadcastOrgEvent(orgId, "consult_structured", { consultId, notHeardCount: result.stats.notHeardCount });
    return result;
  }

  router.post("/consults/:id/end", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");

    const canPrescribe = Boolean(req.auth!.clinician?.canPrescribe);
    const result = await runStructuringForConsult(consult.id, orgId, req.auth!.org!.specialty, req.auth!.dek!, canPrescribe);
    return res.json({ ok: true, result });
  });

  router.post("/consults/:id/structure", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");
    if (consult.status === "signed" || consult.status === "amended") {
      return apiError(res, 409, "IMMUTABLE_SIGNED", "Signed documents cannot be overwritten; create an amendment instead.");
    }
    const result = await runStructuringForConsult(
      consult.id,
      orgId,
      req.auth!.org!.specialty,
      req.auth!.dek!,
      Boolean(req.auth!.clinician?.canPrescribe)
    );
    return res.json({ ok: true, result });
  });

  // Update Draft Note
  router.put("/consults/:id/note", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const parsed = z.object({ sections: z.array(NoteSectionSchema) }).safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid note sections.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [note] = await db
      .select()
      .from(s.notes)
      .where(and(eq(s.notes.orgId, orgId), eq(s.notes.consultId, req.params.id)))
      .orderBy(desc(s.notes.version))
      .limit(1);

    if (note && note.status === "signed") {
      return apiError(res, 409, "IMMUTABLE_SIGNED", "Signed notes are immutable. Use Amend to create a new version.");
    }

    if (note) {
      await db
        .update(s.notes)
        .set({ sectionsEnc: encryptJson(parsed.data.sections, dek), editCount: note.editCount + 1 })
        .where(eq(s.notes.id, note.id));
    } else {
      await db.insert(s.notes).values({
        id: crypto.randomUUID(),
        orgId,
        consultId: req.params.id,
        version: 1,
        status: "draft",
        sectionsEnc: encryptJson(parsed.data.sections, dek),
        editCount: 1,
      });
    }
    return res.json({ ok: true });
  });

  // Update Draft Prescription (HARD INVARIANT: only clinicians with canPrescribe === true)
  router.put("/consults/:id/prescription", requireRole(["owner", "prescriber"]), async (req, res) => {
    if (!req.auth!.clinician?.canPrescribe) {
      return apiError(res, 403, "PRESCRIBER_ONLY", "Only registered doctors and dentists with prescribing authority can save prescriptions.");
    }

    const parsed = z
      .object({
        items: z.array(PrescriptionItemSchema),
        advice: z.string().default(""),
        allergyOverrides: z.array(AllergyOverrideSchema).default([]),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid prescription items.");

    // Uppercase generic names automatically per Section 6.3
    const normalisedItems = parsed.data.items.map((it) => ({
      ...it,
      genericName: it.genericName.toUpperCase(),
    }));

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [rx] = await db
      .select()
      .from(s.prescriptions)
      .where(and(eq(s.prescriptions.orgId, orgId), eq(s.prescriptions.consultId, req.params.id)))
      .orderBy(desc(s.prescriptions.version))
      .limit(1);

    if (rx && rx.status === "signed") {
      return apiError(res, 409, "IMMUTABLE_SIGNED", "Signed prescriptions are immutable. Create an amendment instead.");
    }

    if (rx) {
      await db
        .update(s.prescriptions)
        .set({
          itemsEnc: encryptJson(normalisedItems, dek),
          adviceEnc: encryptString(parsed.data.advice, dek),
          allergyOverridesEnc: encryptJson(parsed.data.allergyOverrides, dek),
        })
        .where(eq(s.prescriptions.id, rx.id));
    } else {
      await db.insert(s.prescriptions).values({
        id: crypto.randomUUID(),
        orgId,
        consultId: req.params.id,
        version: 1,
        status: "draft",
        itemsEnc: encryptJson(normalisedItems, dek),
        adviceEnc: encryptString(parsed.data.advice, dek),
        allergyOverridesEnc: encryptJson(parsed.data.allergyOverrides, dek),
      });
    }
    return res.json({ ok: true });
  });

  // Update Draft Exercise Plan
  router.put("/consults/:id/exercise-plan", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const parsed = z
      .object({ items: z.array(ExercisePlanItemSchema), advice: z.string().default("") })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid exercise plan.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [ex] = await db
      .select()
      .from(s.exercisePlans)
      .where(and(eq(s.exercisePlans.orgId, orgId), eq(s.exercisePlans.consultId, req.params.id)))
      .orderBy(desc(s.exercisePlans.version))
      .limit(1);

    if (ex && ex.status === "signed") {
      return apiError(res, 409, "IMMUTABLE_SIGNED", "Signed exercise plans are immutable.");
    }

    if (ex) {
      await db
        .update(s.exercisePlans)
        .set({ itemsEnc: encryptJson(parsed.data.items, dek), adviceEnc: encryptString(parsed.data.advice, dek) })
        .where(eq(s.exercisePlans.id, ex.id));
    } else {
      await db.insert(s.exercisePlans).values({
        id: crypto.randomUUID(),
        orgId,
        consultId: req.params.id,
        version: 1,
        status: "draft",
        itemsEnc: encryptJson(parsed.data.items, dek),
        adviceEnc: encryptString(parsed.data.advice, dek),
      });
    }
    return res.json({ ok: true });
  });

  // Update Draft Patient Instructions
  router.put("/consults/:id/instructions", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const parsed = InstructionBlocksSchema.safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid instructions payload.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [inst] = await db
      .select()
      .from(s.instructions)
      .where(and(eq(s.instructions.orgId, orgId), eq(s.instructions.consultId, req.params.id)))
      .orderBy(desc(s.instructions.version))
      .limit(1);

    if (inst && inst.status === "signed") {
      return apiError(res, 409, "IMMUTABLE_SIGNED", "Signed instructions are immutable.");
    }

    if (inst) {
      await db
        .update(s.instructions)
        .set({ language: parsed.data.language, blocksEnc: encryptJson(parsed.data, dek) })
        .where(eq(s.instructions.id, inst.id));
    } else {
      await db.insert(s.instructions).values({
        id: crypto.randomUUID(),
        orgId,
        consultId: req.params.id,
        version: 1,
        status: "draft",
        language: parsed.data.language,
        blocksEnc: encryptJson(parsed.data, dek),
      });
    }
    return res.json({ ok: true });
  });

  // Update Dental Chart
  router.put("/consults/:id/dental-chart", requireRole(["owner", "prescriber"]), async (req, res) => {
    const { teeth } = z
      .object({ teeth: z.record(z.string(), z.object({ status: z.string(), note: z.string() })) })
      .parse(req.body);

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");

    const [existing] = await db
      .select()
      .from(s.dentalCharts)
      .where(and(eq(s.dentalCharts.orgId, orgId), eq(s.dentalCharts.consultId, consult.id)))
      .limit(1);

    if (existing) {
      await db.update(s.dentalCharts).set({ teethEnc: encryptJson(teeth, dek) }).where(eq(s.dentalCharts.id, existing.id));
    } else {
      await db.insert(s.dentalCharts).values({
        id: crypto.randomUUID(),
        orgId,
        patientId: consult.patientId,
        consultId: consult.id,
        teethEnc: encryptJson(teeth, dek),
      });
    }
    return res.json({ ok: true });
  });

  // Upload Clinical Photo (requires photo consent, encrypted in storage)
  router.post("/consults/:id/photos", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const parsed = z
      .object({
        bodySite: z.string().min(1),
        caption: z.string().default("Demo clinical image"),
        mimeType: z.enum(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]).default("image/png"),
        dataBase64: z.string().min(10),
        consentGiven: z.boolean().default(true),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid photo upload.");
    if (!parsed.data.consentGiven) return apiError(res, 400, "CONSENT_REQUIRED", "Photo consent is required.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");

    const consentId = crypto.randomUUID();
    await db.insert(s.consents).values({
      id: consentId,
      orgId,
      patientId: consult.patientId,
      consultId: consult.id,
      type: "photos",
      language: "en",
      method: "verbal_witnessed_by_clinician",
      given: true,
      givenAt: new Date(),
      witnessedBy: req.auth!.clinician?.id || req.auth!.user.id,
    });

    const photoId = crypto.randomUUID();
    const buf = Buffer.from(parsed.data.dataBase64, "base64");
    const filePath = await putEncryptedFile(`private/${orgId}/photos/${photoId}.enc`, buf, dek);

    await db.insert(s.photos).values({
      id: photoId,
      orgId,
      patientId: consult.patientId,
      consultId: consult.id,
      bodySite: parsed.data.bodySite,
      captionEnc: encryptString(parsed.data.caption, dek),
      filePath,
      mimeType: parsed.data.mimeType,
      consentId,
    });

    return res.status(201).json({ photoId });
  });

  router.get("/photos/:id/file", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const [photo] = await db
      .select()
      .from(s.photos)
      .where(and(eq(s.photos.id, req.params.id), eq(s.photos.orgId, orgId)))
      .limit(1);
    if (!photo) return apiError(res, 404, "NOT_FOUND", "Photo not found.");
    const data = await getEncryptedFile(photo.filePath, dek);
    if (!data) return apiError(res, 404, "FILE_MISSING", "Photo file unavailable.");
    res.setHeader("Content-Type", photo.mimeType);
    res.setHeader("Cache-Control", "no-store");
    return res.send(data);
  });

  // ==========================================================================
  // SIGN & AMEND (HARD CLINICAL SAFETY ENFORCEMENT)
  // ==========================================================================
  router.post("/consults/:id/sign", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const { shareChannel = "whatsapp", followUpDate, followUpReason } = z
      .object({
        shareChannel: z.enum(["whatsapp", "sms", "none"]).default("whatsapp"),
        followUpDate: z.string().optional(),
        followUpReason: z.string().optional(),
      })
      .parse(req.body || {});

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const clinician = req.auth!.clinician;
    if (!clinician) return apiError(res, 403, "CLINICIAN_ONLY", "Only a registered clinician can sign clinical documents.");

    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");

    // Section 3.2: Only the treating clinician signs
    if (consult.clinicianId !== clinician.id && req.auth!.role !== "owner") {
      return apiError(res, 403, "TREATING_CLINICIAN_ONLY", "Only the treating clinician may sign this consult.");
    }

    const [patRow] = await db.select().from(s.patients).where(eq(s.patients.id, consult.patientId)).limit(1);
    const patient = decryptPatient(patRow, dek);

    const [latestNote] = await db
      .select()
      .from(s.notes)
      .where(and(eq(s.notes.orgId, orgId), eq(s.notes.consultId, consult.id)))
      .orderBy(desc(s.notes.version))
      .limit(1);
    const [latestRx] = await db
      .select()
      .from(s.prescriptions)
      .where(and(eq(s.prescriptions.orgId, orgId), eq(s.prescriptions.consultId, consult.id)))
      .orderBy(desc(s.prescriptions.version))
      .limit(1);
    const [latestEx] = await db
      .select()
      .from(s.exercisePlans)
      .where(and(eq(s.exercisePlans.orgId, orgId), eq(s.exercisePlans.consultId, consult.id)))
      .orderBy(desc(s.exercisePlans.version))
      .limit(1);
    const [latestInst] = await db
      .select()
      .from(s.instructions)
      .where(and(eq(s.instructions.orgId, orgId), eq(s.instructions.consultId, consult.id)))
      .orderBy(desc(s.instructions.version))
      .limit(1);

    const blockers = validateSignReadiness({
      sections: latestNote ? decryptJson<NoteSection[]>(latestNote.sectionsEnc, dek, []) : [],
      rxItems: latestRx ? decryptJson<PrescriptionItem[]>(latestRx.itemsEnc, dek, []) : [],
      exerciseItems: latestEx ? decryptJson<ExercisePlanItem[]>(latestEx.itemsEnc, dek, []) : [],
      allergies: patient.allergies,
      allergyOverrides: latestRx ? decryptJson<AllergyOverride[]>(latestRx.allergyOverridesEnc, dek, []) : [],
      clinician,
      org: req.auth!.org!,
    });

    if (blockers.length > 0) {
      return res.status(422).json({
        error: { code: "SIGN_BLOCKED", message: "Resolve all clinical safety blockers before signing." },
        blockers,
      });
    }

    const now = new Date();
    const docSec = consult.endedAt
      ? Math.max(15, Math.round((now.getTime() - new Date(consult.endedAt).getTime()) / 1000))
      : 120;

    if (latestNote && latestNote.status === "draft") {
      await db.update(s.notes).set({ status: "signed", signedBy: clinician.id, signedAt: now }).where(eq(s.notes.id, latestNote.id));
    }
    if (latestRx && latestRx.status === "draft") {
      await db.update(s.prescriptions).set({ status: "signed", signedBy: clinician.id, signedAt: now }).where(eq(s.prescriptions.id, latestRx.id));
    }
    if (latestEx && latestEx.status === "draft") {
      await db.update(s.exercisePlans).set({ status: "signed", signedBy: clinician.id, signedAt: now }).where(eq(s.exercisePlans.id, latestEx.id));
    }
    if (latestInst && latestInst.status === "draft") {
      await db.update(s.instructions).set({ status: "signed", signedBy: clinician.id, signedAt: now }).where(eq(s.instructions.id, latestInst.id));
    }

    await db
      .update(s.consults)
      .set({ status: "signed", signedAt: now, documentationSeconds: docSec })
      .where(eq(s.consults.id, consult.id));

    // Create optional follow-up
    if (followUpDate) {
      await db.insert(s.followUps).values({
        id: crypto.randomUUID(),
        orgId,
        patientId: patient.id,
        consultId: consult.id,
        dueOn: followUpDate,
        reason: followUpReason || "Scheduled clinical follow-up",
        status: "scheduled",
      });
    }

    // Create private patient copy link (32-byte random token, hashed)
    const rawToken = randomToken(24);
    await db.insert(s.patientLinks).values({
      id: crypto.randomUUID(),
      orgId,
      patientId: patient.id,
      consultId: consult.id,
      tokenHash: hashToken(rawToken),
      demoPlainToken: rawToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    if (shareChannel !== "none") {
      await db.insert(s.outbox).values({
        id: crypto.randomUUID(),
        orgId,
        channel: shareChannel,
        recipientMasked: `+91 ***** *${patient.phoneLast4}`,
        subject: "Signed patient copy (Simulated)",
        bodyPreview: `Your signed visit summary and instructions from ${req.auth!.org!.name} are ready.`,
        linkUrl: `/p/${rawToken}`,
        status: "simulated_sent",
      });
    }

    await db.insert(s.usageEvents).values({
      id: crypto.randomUUID(),
      orgId,
      kind: "consult_signed",
      language: patient.preferredLanguage,
      metricValue: docSec,
    });

    await logAudit(orgId, req.auth!.user.id, "consult_signed", "consult", consult.id, { docSec }, getClientIp(req));
    broadcastOrgEvent(orgId, "consult_signed", { consultId: consult.id });

    return res.json({
      ok: true,
      signedAt: now,
      patientCopyUrl: `/p/${rawToken}`,
      phoneLast4: patient.phoneLast4,
    });
  });

  // Amend signed consult (creates immutable version N+1)
  router.post("/consults/:id/amend", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const parsed = z
      .object({
        reason: z.string().min(5, "Provide a clear reason for amending this signed record."),
        sections: z.array(NoteSectionSchema).optional(),
        rxItems: z.array(PrescriptionItemSchema).optional(),
        rxAdvice: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Amendment reason required.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const clinician = req.auth!.clinician;
    if (!clinician) return apiError(res, 403, "CLINICIAN_ONLY", "Only clinicians can amend signed consults.");

    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");
    if (consult.status !== "signed" && consult.status !== "amended") {
      return apiError(res, 400, "NOT_SIGNED", "Only signed consults can be amended.");
    }

    const now = new Date();

    if (parsed.data.sections) {
      const [prevNote] = await db
        .select()
        .from(s.notes)
        .where(and(eq(s.notes.orgId, orgId), eq(s.notes.consultId, consult.id)))
        .orderBy(desc(s.notes.version))
        .limit(1);
      await db.insert(s.notes).values({
        id: crypto.randomUUID(),
        orgId,
        consultId: consult.id,
        version: (prevNote?.version || 1) + 1,
        status: "signed",
        sectionsEnc: encryptJson(parsed.data.sections, dek),
        signedBy: clinician.id,
        signedAt: now,
        amendReason: parsed.data.reason,
      });
    }

    if (parsed.data.rxItems && clinician.canPrescribe) {
      const [prevRx] = await db
        .select()
        .from(s.prescriptions)
        .where(and(eq(s.prescriptions.orgId, orgId), eq(s.prescriptions.consultId, consult.id)))
        .orderBy(desc(s.prescriptions.version))
        .limit(1);
      await db.insert(s.prescriptions).values({
        id: crypto.randomUUID(),
        orgId,
        consultId: consult.id,
        version: (prevRx?.version || 1) + 1,
        status: "signed",
        itemsEnc: encryptJson(
          parsed.data.rxItems.map((i) => ({ ...i, genericName: i.genericName.toUpperCase() })),
          dek
        ),
        adviceEnc: encryptString(parsed.data.rxAdvice || "", dek),
        allergyOverridesEnc: prevRx?.allergyOverridesEnc || encryptJson([], dek),
        signedBy: clinician.id,
        signedAt: now,
        amendReason: parsed.data.reason,
      });
    }

    await db.update(s.consults).set({ status: "amended" }).where(eq(s.consults.id, consult.id));
    await logAudit(orgId, req.auth!.user.id, "consult_amended", "consult", consult.id, { reason: parsed.data.reason }, getClientIp(req));
    return res.json({ ok: true });
  });

  // ==========================================================================
  // PRINT HTML & HEADLESS CHROMIUM PDF RENDERING (A4 / A5)
  // ==========================================================================
  async function loadPrintContext(
    consultId: string,
    kind: "note" | "prescription" | "exercise_plan" | "instructions",
    format: "A4" | "A5",
    org: NonNullable<Express.Request["auth"]>["org"],
    dek: Buffer
  ): Promise<PrintableDocContext | null> {
    const db = await getDb();
    if (!db || !org) return null;

    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, consultId), eq(s.consults.orgId, org.id)))
      .limit(1);
    if (!consult) return null;

    const [patRow] = await db.select().from(s.patients).where(eq(s.patients.id, consult.patientId)).limit(1);
    const [clin] = await db.select().from(s.clinicians).where(eq(s.clinicians.id, consult.clinicianId)).limit(1);
    if (!patRow || !clin) return null;

    const patient = decryptPatient(patRow, dek);
    const [noteRow] = await db.select().from(s.notes).where(eq(s.notes.consultId, consult.id)).orderBy(desc(s.notes.version)).limit(1);
    const [rxRow] = await db.select().from(s.prescriptions).where(eq(s.prescriptions.consultId, consult.id)).orderBy(desc(s.prescriptions.version)).limit(1);
    const [exRow] = await db.select().from(s.exercisePlans).where(eq(s.exercisePlans.consultId, consult.id)).orderBy(desc(s.exercisePlans.version)).limit(1);
    const [instRow] = await db.select().from(s.instructions).where(eq(s.instructions.consultId, consult.id)).orderBy(desc(s.instructions.version)).limit(1);

    const activeRow =
      kind === "note" ? noteRow : kind === "prescription" ? rxRow : kind === "exercise_plan" ? exRow : instRow;

    const isDraft = !activeRow || activeRow.status !== "signed";

    return {
      kind,
      format,
      isDraft,
      version: activeRow?.version || 1,
      amendReason: activeRow?.amendReason,
      signedAt: activeRow?.signedAt ? formatDateDisplay(new Date(activeRow.signedAt)) : null,
      org: {
        name: org.name,
        specialty: org.specialty,
        address: org.address,
        pinCode: org.pinCode,
        phone: org.phone,
        tagline: org.letterhead.tagline,
        timings: org.letterhead.timings,
      },
      clinician: clin,
      patient: {
        name: patient.name,
        age: patient.age,
        sex: patient.sex,
        patientCode: patient.patientCode,
        allergies: patient.allergies,
      },
      visitDate: formatDateDisplay(new Date(consult.checkedInAt)),
      sections: noteRow ? decryptJson<NoteSection[]>(noteRow.sectionsEnc, dek, []) : [],
      rxItems: rxRow ? decryptJson<PrescriptionItem[]>(rxRow.itemsEnc, dek, []) : [],
      rxAdvice: rxRow ? decryptString(rxRow.adviceEnc, dek) : "",
      exerciseItems: exRow ? decryptJson<ExercisePlanItem[]>(exRow.itemsEnc, dek, []) : [],
      exerciseAdvice: exRow ? decryptString(exRow.adviceEnc, dek) : "",
      instructions: instRow ? decryptJson<InstructionBlocks>(instRow.blocksEnc, dek, {
        language: "en",
        medicineSchedule: [],
        advice: [],
        warningSigns: [],
        freeText: "",
        followUpText: "",
      }) : undefined,
    };
  }

  router.get("/consults/:id/document/:kind/html", async (req, res) => {
    const kind = req.params.kind as "note" | "prescription" | "exercise_plan" | "instructions";
    const format = req.query.format === "A5" ? "A5" : "A4";
    const ctx = await loadPrintContext(req.params.id, kind, format, req.auth!.org!, req.auth!.dek!);
    if (!ctx) return apiError(res, 404, "NOT_FOUND", "Document not found.");
    if (req.auth!.role === "front_desk" && ctx.isDraft) {
      return apiError(res, 403, "FORBIDDEN", "Draft documents cannot be printed by front desk.");
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(buildDocumentHtml(ctx));
  });

  router.get("/consults/:id/document/:kind/pdf", async (req, res) => {
    const kind = req.params.kind as "note" | "prescription" | "exercise_plan" | "instructions";
    const format = req.query.format === "A5" ? "A5" : "A4";
    const ctx = await loadPrintContext(req.params.id, kind, format, req.auth!.org!, req.auth!.dek!);
    if (!ctx) return apiError(res, 404, "NOT_FOUND", "Document not found.");
    if (req.auth!.role === "front_desk" && ctx.isDraft) {
      return apiError(res, 403, "FORBIDDEN", "Draft documents cannot be printed by front desk.");
    }

    const pdfBuf = await renderDocumentPdf(ctx);
    const db = await getDb();
    if (db && !ctx.isDraft) {
      const filePath = await putEncryptedFile(
        `private/${req.auth!.org!.id}/pdfs/${req.params.id}-${kind}-${format}-v${ctx.version}.pdf`,
        pdfBuf,
        req.auth!.dek!
      );
      await db.insert(s.documentsRendered).values({
        id: crypto.randomUUID(),
        orgId: req.auth!.org!.id,
        consultId: req.params.id,
        kind,
        format,
        version: ctx.version,
        isDraft: false,
        pdfPath: filePath,
      });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Disposition", `inline; filename="lipi-${kind}-${format}.pdf"`);
    return res.send(pdfBuf);
  });

  // Simulated ABDM Share to ABHA (HARD RULE: signed consults only)
  router.post("/consults/:id/abdm-share", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const [consult] = await db
      .select()
      .from(s.consults)
      .where(and(eq(s.consults.id, req.params.id), eq(s.consults.orgId, orgId)))
      .limit(1);
    if (!consult) return apiError(res, 404, "NOT_FOUND", "Consult not found.");
    if (consult.status !== "signed" && consult.status !== "amended") {
      return apiError(res, 400, "MUST_BE_SIGNED", "Only signed clinical records can be shared to ABHA.");
    }

    const fhirBundle = {
      resourceType: "Bundle",
      id: `abdm-bundle-${consult.id}`,
      meta: { profile: ["https://nrces.in/ndhm/fhir/r4/StructureDefinition/DocumentBundle"] },
      type: "document",
      timestamp: new Date().toISOString(),
      entry: [
        {
          resource: {
            resourceType: "Composition",
            status: "final",
            type: { text: "OP Consultation Record (Simulated ABDM)" },
            date: consult.signedAt || new Date().toISOString(),
            title: `${req.auth!.org!.name} — Signed Clinical Record`,
          },
        },
      ],
    };

    await db.insert(s.abdmEvents).values({
      id: crypto.randomUUID(),
      orgId,
      patientId: consult.patientId,
      consultId: consult.id,
      kind: "fhir_push",
      payloadJson: JSON.stringify(fhirBundle),
      status: "simulated_ok",
    });

    return res.json({ ok: true, simulated: true, fhirBundle });
  });

  return router;
}
