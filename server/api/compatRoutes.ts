import { Router } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import { decryptJson, decryptString, encryptJson, encryptString, hashToken } from "../lib/crypto";
import { apiError, getClientIp, logAudit, requireOrg, requireRole } from "./middleware";
import type { AllergyEntry } from "../../shared/schemas";

export function createCompatRouter() {
  const router = Router();
  router.use(requireOrg);

  // GET /api/v1/consults — list recent consults for the org
  router.get("/consults", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const rows = await db
      .select()
      .from(s.consults)
      .where(eq(s.consults.orgId, orgId))
      .orderBy(desc(s.consults.checkedInAt))
      .limit(100);

    const patRows = await db.select().from(s.patients).where(eq(s.patients.orgId, orgId));
    const clinRows = await db.select().from(s.clinicians).where(eq(s.clinicians.orgId, orgId));
    const patMap = new Map(patRows.map((p) => [p.id, p]));
    const clinMap = new Map(clinRows.map((c) => [c.id, c]));

    const consults = rows.map((c) => {
      const p = patMap.get(c.patientId);
      const cl = clinMap.get(c.clinicianId);
      const langs: string[] = c.languagesHeardJson ? JSON.parse(c.languagesHeardJson) : [];
      return {
        id: c.id,
        patientId: c.patientId,
        patientName: p ? decryptString(p.nameEnc, dek) : "Unknown",
        patientCode: p?.patientCode || "",
        phoneLast4: p?.phoneLast4 || "",
        allergies: p ? decryptJson<AllergyEntry[]>(p.allergiesEnc, dek, []) : [],
        clinicianId: c.clinicianId,
        clinicianName: cl?.displayName || "Clinician",
        status: c.status,
        language: langs[0] || p?.preferredLanguage || "en",
        checkedInAt: c.checkedInAt,
        signedAt: c.signedAt,
      };
    });

    return res.json({ consults });
  });

  // POST /api/v1/consults — create & check in a new consult
  router.post("/consults", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const body = z
      .object({
        patientId: z.string().min(1),
        clinicianId: z.string().optional(),
        language: z.enum(["en", "kn", "hi", "ta", "te"]).default("en"),
        recordingConsentGiven: z.boolean().default(true),
      })
      .parse(req.body);

    const [pat] = await db
      .select()
      .from(s.patients)
      .where(and(eq(s.patients.id, body.patientId), eq(s.patients.orgId, orgId)))
      .limit(1);
    if (!pat) return apiError(res, 404, "NOT_FOUND", "Patient not found in this clinic.");

    let clinId = body.clinicianId || req.auth!.clinician?.id;
    if (!clinId) {
      const [firstClin] = await db.select().from(s.clinicians).where(eq(s.clinicians.orgId, orgId)).limit(1);
      clinId = firstClin?.id || "";
    }

    const id = crypto.randomUUID();
    await db.insert(s.consults).values({
      id,
      orgId,
      patientId: pat.id,
      clinicianId: clinId,
      status: "waiting",
      mode: body.recordingConsentGiven ? "record" : "typed",
      languagesHeardJson: JSON.stringify([body.language]),
      checkedInAt: new Date(),
    });

    await logAudit(orgId, req.auth!.user.id, "consult.create", "consult", id, { patientId: pat.id }, getClientIp(req));
    return res.status(201).json({ id });
  });

  // POST /api/v1/consults/:id/segments — append a transcript turn
  router.post("/consults/:id/segments", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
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
    if (consult.status === "signed" || consult.status === "amended") {
      return apiError(res, 400, "IMMUTABLE", "Signed consults cannot be edited.");
    }

    const body = z
      .object({
        speaker: z.enum(["patient", "clinician"]).default("patient"),
        text: z.string().min(1),
        language: z.enum(["en", "kn", "hi", "ta", "te"]).default("en"),
        startMs: z.number().int().nonnegative().default(0),
        endMs: z.number().int().nonnegative().default(4000),
      })
      .parse(req.body);

    const existing = await db
      .select({ id: s.transcriptSegments.id })
      .from(s.transcriptSegments)
      .where(and(eq(s.transcriptSegments.consultId, consult.id), eq(s.transcriptSegments.orgId, orgId)));

    const segId = crypto.randomUUID();
    await db.insert(s.transcriptSegments).values({
      id: segId,
      orgId,
      consultId: consult.id,
      idx: existing.length,
      startMs: body.startMs,
      endMs: body.endMs,
      speaker: body.speaker,
      language: body.language,
      textEnc: encryptString(body.text, dek),
      source: "simulated",
    });

    if (consult.status === "waiting") {
      await db.update(s.consults).set({ status: "in_consult", startedAt: new Date() }).where(eq(s.consults.id, consult.id));
    }

    return res.status(201).json({
      segment: {
        id: segId,
        idx: existing.length,
        speaker: body.speaker,
        text: body.text,
        language: body.language,
        startMs: body.startMs,
        endMs: body.endMs,
      },
    });
  });

  // POST /api/v1/consults/:id/share — signed-only patient copy link + simulated WhatsApp/SMS
  router.post("/consults/:id/share", async (req, res) => {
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
      return apiError(res, 400, "DRAFT_CANNOT_SHARE", "Sign the consult before sharing with the patient.");
    }

    const { channel } = z.object({ channel: z.enum(["link", "whatsapp", "sms"]).default("link") }).parse(req.body || {});
    const rawToken = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await db.insert(s.patientLinks).values({
      id: crypto.randomUUID(),
      orgId,
      consultId: consult.id,
      patientId: consult.patientId,
      tokenHash: hashToken(rawToken),
      expiresAt,
      views: 0,
    });

    if (channel === "whatsapp" || channel === "sms") {
      await db.insert(s.outbox).values({
        id: crypto.randomUUID(),
        orgId,
        channel,
        recipientMasked: "******XXXX",
        subject: `Signed clinic copy from ${req.auth!.org!.name}`,
        bodyPreview: `View your signed clinic copy at /p/${rawToken.slice(0, 8)}...`,
        linkUrl: `/p/${rawToken}`,
        status: "simulated",
      });
    }

    await logAudit(orgId, req.auth!.user.id, `consult.share.${channel}`, "consult", consult.id, {}, getClientIp(req));
    return res.json({ token: rawToken, url: `/p/${rawToken}`, channel, expiresAt });
  });

  // GET /api/v1/data-requests — list DPDP data principal requests
  router.get("/data-requests", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const requests = await db
      .select()
      .from(s.dataRequests)
      .where(eq(s.dataRequests.orgId, req.auth!.org!.id))
      .orderBy(desc(s.dataRequests.createdAt))
      .limit(50);
    return res.json({ requests });
  });

  // PUT /api/v1/patients/:id/dental-chart — save patient dental chart
  router.put("/patients/:id/dental-chart", requireRole(["owner", "prescriber"]), async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const { teeth } = z.object({ teeth: z.record(z.string(), z.any()) }).parse(req.body);

    const [existing] = await db
      .select()
      .from(s.dentalCharts)
      .where(and(eq(s.dentalCharts.patientId, req.params.id), eq(s.dentalCharts.orgId, orgId)))
      .limit(1);

    if (existing) {
      await db.update(s.dentalCharts).set({ teethEnc: encryptJson(teeth, dek), updatedAt: new Date() }).where(eq(s.dentalCharts.id, existing.id));
    } else {
      const [latestConsult] = await db
        .select({ id: s.consults.id })
        .from(s.consults)
        .where(and(eq(s.consults.patientId, req.params.id), eq(s.consults.orgId, orgId)))
        .orderBy(desc(s.consults.checkedInAt))
        .limit(1);
      await db.insert(s.dentalCharts).values({
        id: crypto.randomUUID(),
        orgId,
        patientId: req.params.id,
        consultId: latestConsult?.id || "standalone",
        teethEnc: encryptJson(teeth, dek),
      });
    }
    return res.json({ ok: true });
  });

  // POST /api/v1/patients/:id/consents — generate patient consent link
  router.post("/patients/:id/consents", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const { type, language } = z
      .object({ type: z.enum(["recording", "photo", "abdm"]).default("recording"), language: z.enum(["en", "kn", "hi", "ta", "te"]).default("en") })
      .parse(req.body || {});
    const rawToken = crypto.randomBytes(20).toString("hex");
    await db.insert(s.consents).values({
      id: crypto.randomUUID(),
      orgId,
      patientId: req.params.id,
      type,
      method: "link",
      language,
      given: false,
      tokenHash: hashToken(rawToken),
    });
    return res.status(201).json({ token: rawToken, url: `/consent/${rawToken}` });
  });

  return router;
}
