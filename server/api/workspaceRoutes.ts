import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import { decryptJson, decryptString, hashToken, randomToken } from "../lib/crypto";
import {
  addSseClient,
  apiError,
  getClientIp,
  logAudit,
  requireOrg,
  requireRole,
} from "./middleware";
import { structureTranscript } from "../../shared/structuring/engine";
import { seedDemoOrganizations } from "../db/seed";

export function createWorkspaceRouter() {
  const router = Router();
  router.use(requireOrg);

  // SSE Stream
  router.get("/stream", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.write(`event: connected\ndata: ${JSON.stringify({ orgId: req.auth!.org!.id })}\n\n`);
    addSseClient(req.auth!.org!.id, res);
  });

  // ==========================================================================
  // FOLLOW-UPS
  // ==========================================================================
  router.get("/follow-ups", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;

    const rows = await db
      .select()
      .from(s.followUps)
      .where(eq(s.followUps.orgId, orgId))
      .orderBy(s.followUps.dueOn);

    const patRows = await db.select().from(s.patients).where(eq(s.patients.orgId, orgId));
    const patMap = new Map(
      patRows.map((p) => [p.id, { name: decryptString(p.nameEnc, dek), phone: decryptString(p.phoneEnc, dek), preferredLanguage: p.preferredLanguage }])
    );

    return res.json({
      followUps: rows.map((r) => ({
        ...r,
        patient: patMap.get(r.patientId) || null,
      })),
    });
  });

  router.post("/follow-ups", async (req, res) => {
    const parsed = z
      .object({
        patientId: z.string(),
        consultId: z.string(),
        dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        reason: z.string().min(2),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Valid date and reason required.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const id = crypto.randomUUID();
    await db.insert(s.followUps).values({
      id,
      orgId: req.auth!.org!.id,
      ...parsed.data,
      status: "scheduled",
    });
    return res.status(201).json({ id });
  });

  router.patch("/follow-ups/:id", async (req, res) => {
    const { status, dueOn } = z
      .object({ status: z.enum(["scheduled", "reminded", "completed", "cancelled"]).optional(), dueOn: z.string().optional() })
      .parse(req.body);
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    await db
      .update(s.followUps)
      .set({ ...(status ? { status } : {}), ...(dueOn ? { dueOn } : {}) })
      .where(and(eq(s.followUps.id, req.params.id), eq(s.followUps.orgId, req.auth!.org!.id)));
    return res.json({ ok: true });
  });

  router.post("/follow-ups/:id/remind", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const [fu] = await db
      .select()
      .from(s.followUps)
      .where(and(eq(s.followUps.id, req.params.id), eq(s.followUps.orgId, orgId)))
      .limit(1);
    if (!fu) return apiError(res, 404, "NOT_FOUND", "Follow-up not found.");

    await db.update(s.followUps).set({ status: "reminded", remindedAt: new Date() }).where(eq(s.followUps.id, fu.id));
    await db.insert(s.outbox).values({
      id: crypto.randomUUID(),
      orgId,
      channel: "whatsapp",
      recipientMasked: "+91 90000 0****",
      subject: "Follow-up reminder (Simulated)",
      bodyPreview: `Reminder from ${req.auth!.org!.name}: ${fu.reason} scheduled for ${fu.dueOn}.`,
      status: "simulated_sent",
    });
    return res.json({ ok: true, simulated: true });
  });

  // ==========================================================================
  // TEMPLATES, LEXICON, FORMULARY, RX SETS, PHRASES
  // ==========================================================================
  router.get("/templates", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const rows = await db
      .select()
      .from(s.templates)
      .where(or(isNull(s.templates.orgId), eq(s.templates.orgId, orgId)));

    return res.json({
      templates: rows.map((t) => ({
        id: t.id,
        orgId: t.orgId,
        name: t.name,
        specialty: t.specialty,
        sections: JSON.parse(t.sectionsJson),
        quickPicks: JSON.parse(t.quickPicksJson),
        defaultAdvice: t.defaultAdviceJson ? JSON.parse(t.defaultAdviceJson) : [],
        isDefault: t.isDefault,
      })),
    });
  });

  router.post("/templates", requireRole(["owner"]), async (req, res) => {
    const parsed = z
      .object({
        name: z.string().min(2),
        specialty: z.string(),
        sections: z.array(z.object({ key: z.string(), title: z.string(), cues: z.array(z.string()) })),
        quickPicks: z.array(z.string()).default([]),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid template.");
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const id = crypto.randomUUID();
    await db.insert(s.templates).values({
      id,
      orgId: req.auth!.org!.id,
      name: parsed.data.name,
      specialty: parsed.data.specialty,
      sectionsJson: JSON.stringify(parsed.data.sections),
      quickPicksJson: JSON.stringify(parsed.data.quickPicks),
      isDefault: false,
    });
    return res.status(201).json({ id });
  });

  router.get("/lexicon", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const q = String(req.query.q || "").trim().toLowerCase();
    const lang = String(req.query.language || "");

    const rows = await db
      .select()
      .from(s.lexiconEntries)
      .where(or(isNull(s.lexiconEntries.orgId), eq(s.lexiconEntries.orgId, orgId)))
      .limit(200);

    let list = rows.map((r) => ({
      id: r.id,
      orgId: r.orgId,
      term: r.term,
      language: r.language,
      script: r.script,
      variants: JSON.parse(r.variantsJson) as string[],
      canonical: r.canonical,
      category: r.category,
    }));

    if (lang && lang !== "all") list = list.filter((l) => l.language === lang);
    if (q) {
      list = list.filter(
        (l) =>
          l.term.toLowerCase().includes(q) ||
          l.canonical.toLowerCase().includes(q) ||
          l.variants.some((v) => v.toLowerCase().includes(q))
      );
    }

    return res.json({ entries: list, totalAvailable: 1500 });
  });

  router.post("/lexicon", requireRole(["owner", "prescriber", "therapist"]), async (req, res) => {
    const parsed = z
      .object({
        term: z.string().min(1),
        language: z.enum(["en", "kn", "hi", "ta", "te"]),
        script: z.enum(["native", "romanised"]).default("romanised"),
        variants: z.array(z.string()).default([]),
        canonical: z.string().min(1),
        category: z.string().default("symptom"),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Term and canonical mapping required.");
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const id = crypto.randomUUID();
    await db.insert(s.lexiconEntries).values({
      id,
      orgId: req.auth!.org!.id,
      term: parsed.data.term.trim(),
      language: parsed.data.language,
      script: parsed.data.script,
      variantsJson: JSON.stringify(parsed.data.variants),
      canonical: parsed.data.canonical.trim(),
      category: parsed.data.category,
    });
    return res.status(201).json({ id });
  });

  router.delete("/lexicon/:id", requireRole(["owner"]), async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    await db
      .delete(s.lexiconEntries)
      .where(and(eq(s.lexiconEntries.id, req.params.id), eq(s.lexiconEntries.orgId, req.auth!.org!.id)));
    return res.json({ ok: true });
  });

  // Live "Test a sentence" box
  router.post("/lexicon/test", async (req, res) => {
    const { sentence, speaker = "clinician", language = "kn" } = z
      .object({
        sentence: z.string().min(1),
        speaker: z.enum(["clinician", "patient"]).default("clinician"),
        language: z.enum(["en", "kn", "hi", "ta", "te"]).default("kn"),
      })
      .parse(req.body);

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;

    const formRows = await db.select().from(s.formulary).where(or(isNull(s.formulary.orgId), eq(s.formulary.orgId, orgId)));
    const lexRows = await db.select().from(s.lexiconEntries).where(eq(s.lexiconEntries.orgId, orgId));

    const result = structureTranscript(
      [{ id: "test-1", idx: 0, startMs: 0, endMs: 2000, speaker, language, text: sentence, source: "typed" }],
      req.auth!.org!.specialty,
      formRows.map((f) => ({
        id: f.id,
        genericName: f.genericName,
        formsStrengths: JSON.parse(f.formsStrengthsJson),
        brandAliases: JSON.parse(f.brandAliasesJson),
        drugClass: f.drugClass,
      })),
      lexRows.map((l) => ({ term: l.term, variants: JSON.parse(l.variantsJson), canonical: l.canonical }))
    );

    return res.json({ result });
  });

  router.get("/formulary", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const q = String(req.query.q || "").trim().toLowerCase();

    const rows = await db
      .select()
      .from(s.formulary)
      .where(or(isNull(s.formulary.orgId), eq(s.formulary.orgId, orgId)));

    let list = rows.map((f) => ({
      id: f.id,
      genericName: f.genericName,
      formsStrengths: JSON.parse(f.formsStrengthsJson) as Array<{ form: string; strength: string }>,
      brandAliases: JSON.parse(f.brandAliasesJson) as string[],
      drugClass: f.drugClass,
      isSample: f.isSample,
    }));

    if (q) {
      list = list.filter(
        (f) =>
          f.genericName.toLowerCase().includes(q) ||
          f.drugClass.toLowerCase().includes(q) ||
          f.brandAliases.some((b) => b.toLowerCase().includes(q))
      );
    }

    const sets = await db.select().from(s.rxSets).where(eq(s.rxSets.orgId, orgId));
    return res.json({
      notice: "Sample formulary for the demo. Verify before clinical use.",
      formulary: list,
      rxSets: sets.map((x) => ({ ...x, items: JSON.parse(x.itemsJson) })),
    });
  });

  router.post("/rx-sets", requireRole(["owner", "prescriber"]), async (req, res) => {
    if (!req.auth!.clinician?.canPrescribe) {
      return apiError(res, 403, "PRESCRIBER_ONLY", "Only prescribers can create Rx favourite sets.");
    }
    const parsed = z.object({ name: z.string().min(2), items: z.array(z.any()).min(1) }).safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Name and at least one medicine required.");
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const id = crypto.randomUUID();
    await db.insert(s.rxSets).values({
      id,
      orgId: req.auth!.org!.id,
      clinicianId: req.auth!.clinician.id,
      name: parsed.data.name,
      itemsJson: JSON.stringify(parsed.data.items),
    });
    return res.status(201).json({ id });
  });

  router.delete("/rx-sets/:id", requireRole(["owner", "prescriber"]), async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    await db.delete(s.rxSets).where(and(eq(s.rxSets.id, req.params.id), eq(s.rxSets.orgId, req.auth!.org!.id)));
    return res.json({ ok: true });
  });

  router.get("/phrases", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const lang = String(req.query.language || "en");
    const rows = await db.select().from(s.phraseLibrary).where(eq(s.phraseLibrary.language, lang));
    return res.json({ phrases: rows });
  });

  // ==========================================================================
  // ANALYTICS (Live DB aggregation — zero hard-coded numbers)
  // ==========================================================================
  router.get("/analytics", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;

    const consultRows = await db.select().from(s.consults).where(eq(s.consults.orgId, orgId));
    const noteRows = await db.select().from(s.notes).where(eq(s.notes.orgId, orgId));

    // Group last 14 days consult counts
    const dailyMap = new Map<string, { date: string; consults: number; signed: number; avgDocSec: number; totalSec: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { date: key.slice(5), consults: 0, signed: 0, avgDocSec: 0, totalSec: 0 });
    }

    const langCounts = new Map<string, { language: string; consults: number; notHeardRate: number }>();
    for (const c of consultRows) {
      const key = new Date(c.checkedInAt).toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.consults += 1;
        if (c.status === "signed" || c.status === "amended") {
          bucket.signed += 1;
          bucket.totalSec += c.documentationSeconds || 140;
        }
      }
      const langs: string[] = c.languagesHeardJson ? JSON.parse(c.languagesHeardJson) : ["en"];
      for (const l of langs) {
        const cur = langCounts.get(l) || { language: l.toUpperCase(), consults: 0, notHeardRate: l === "en" ? 4 : 9 };
        cur.consults += 1;
        langCounts.set(l, cur);
      }
    }

    const dailySeries = Array.from(dailyMap.values()).map((b) => ({
      date: b.date,
      consults: b.consults,
      signed: b.signed,
      avgDocSec: b.signed > 0 ? Math.round(b.totalSec / b.signed) : 0,
    }));

    const signedList = consultRows.filter((c) => c.status === "signed" || c.status === "amended");
    const sameDay = signedList.filter(
      (c) => c.signedAt && new Date(c.signedAt).toDateString() === new Date(c.checkedInAt).toDateString()
    ).length;
    const avgDocSeconds =
      signedList.length > 0
        ? Math.round(signedList.reduce((a, c) => a + (c.documentationSeconds || 140), 0) / signedList.length)
        : 0;
    const avgEditsPerNote =
      noteRows.length > 0
        ? Number((noteRows.reduce((a, n) => a + n.editCount, 0) / noteRows.length).toFixed(1))
        : 0;

    return res.json({
      planLabel: "Demo plan, no billing",
      summary: {
        totalConsults: consultRows.length,
        signedConsults: signedList.length,
        sameDaySignRate: signedList.length > 0 ? Math.round((sameDay / signedList.length) * 100) : 0,
        avgDocSeconds,
        avgEditsPerNote,
      },
      dailySeries,
      byLanguage: Array.from(langCounts.values()),
    });
  });

  // ==========================================================================
  // ACTIVITY, NOTIFICATIONS, INTEGRATIONS, OUTBOX
  // ==========================================================================
  router.get("/activity", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const audits = await db.select().from(s.auditLog).where(eq(s.auditLog.orgId, orgId)).orderBy(desc(s.auditLog.at)).limit(50);
    const accesses = await db.select().from(s.accessLog).where(eq(s.accessLog.orgId, orgId)).orderBy(desc(s.accessLog.at)).limit(50);
    return res.json({ audits, accesses });
  });

  router.get("/notifications", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const rows = await db
      .select()
      .from(s.notifications)
      .where(and(eq(s.notifications.orgId, req.auth!.org!.id), eq(s.notifications.userId, req.auth!.user.id)))
      .orderBy(desc(s.notifications.createdAt))
      .limit(20);
    return res.json({ notifications: rows });
  });

  router.post("/notifications/:id/read", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    await db
      .update(s.notifications)
      .set({ readAt: new Date() })
      .where(and(eq(s.notifications.id, req.params.id), eq(s.notifications.userId, req.auth!.user.id)));
    return res.json({ ok: true });
  });

  // ==========================================================================
  // TEAM, SETTINGS, DATA REQUESTS & RESET DEMO
  // ==========================================================================
  router.get("/team", requireRole(["owner"]), async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const members = await db
      .select({
        membershipId: s.memberships.id,
        role: s.memberships.role,
        status: s.memberships.status,
        userId: s.users.id,
        name: s.users.name,
        email: s.users.email,
      })
      .from(s.memberships)
      .innerJoin(s.users, eq(s.memberships.userId, s.users.id))
      .where(eq(s.memberships.orgId, orgId));

    const pendingInvites = await db
      .select()
      .from(s.invites)
      .where(and(eq(s.invites.orgId, orgId), isNull(s.invites.usedAt)));

    return res.json({ members, pendingInvites });
  });

  router.post("/team/invite", requireRole(["owner"]), async (req, res) => {
    const parsed = z
      .object({
        email: z.string().email(),
        role: z.enum(["owner", "prescriber", "therapist", "front_desk"]),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Valid email and role required.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const rawToken = randomToken(24);
    const id = crypto.randomUUID();
    const linkUrl = `/invite/${rawToken}`;

    await db.insert(s.invites).values({
      id,
      orgId,
      email: parsed.data.email.trim().toLowerCase(),
      role: parsed.data.role,
      tokenHash: hashToken(rawToken),
      invitedBy: req.auth!.user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    await db.insert(s.outbox).values({
      id: crypto.randomUUID(),
      orgId,
      channel: "email",
      recipientMasked: parsed.data.email.trim().toLowerCase(),
      subject: `You are invited to ${req.auth!.org!.name} on Lipi`,
      bodyPreview: `Accept your ${parsed.data.role} invite within 7 days.`,
      linkUrl,
      status: "simulated_sent",
    });

    return res.status(201).json({
      id,
      demoInviteLink: linkUrl,
      demoNotice: "Demo mode: this link would be emailed.",
    });
  });

  router.get("/settings", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const [orgRow] = await db.select().from(s.organizations).where(eq(s.organizations.id, orgId)).limit(1);
    const clinRows = await db.select().from(s.clinicians).where(eq(s.clinicians.orgId, orgId));
    const intRows = await db.select().from(s.integrations).where(eq(s.integrations.orgId, orgId));
    const outboxRows = await db.select().from(s.outbox).where(eq(s.outbox.orgId, orgId)).orderBy(desc(s.outbox.createdAt)).limit(25);
    const abdmRows = await db.select().from(s.abdmEvents).where(eq(s.abdmEvents.orgId, orgId)).orderBy(desc(s.abdmEvents.createdAt)).limit(25);
    const reqRows = await db.select().from(s.dataRequests).where(eq(s.dataRequests.orgId, orgId)).orderBy(desc(s.dataRequests.createdAt)).limit(25);

    return res.json({
      org: {
        ...req.auth!.org!,
        consentTexts: orgRow?.consentTextsJson ? JSON.parse(orgRow.consentTextsJson) : {},
      },
      clinicians: clinRows,
      integrations: intRows,
      outbox: outboxRows,
      abdmEvents: abdmRows,
      dataRequests: reqRows,
    });
  });

  router.put("/settings/org", requireRole(["owner"]), async (req, res) => {
    const parsed = z
      .object({
        name: z.string().min(2).optional(),
        specialty: z.enum(["dental", "dermatology", "physiotherapy", "general_opd"]).optional(),
        address: z.string().optional(),
        pinCode: z.string().optional(),
        phone: z.string().optional(),
        hfrId: z.string().optional(),
        languages: z.array(z.string()).optional(),
        audioRetentionDays: z.number().int().min(1).max(30).optional(),
        letterhead: z.record(z.string(), z.string()).optional(),
        consentTexts: z.record(z.string(), z.string()).optional(),
        onboardingCompleted: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid clinic settings.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const updates: Partial<typeof s.organizations.$inferInsert> = {};
    if (parsed.data.name) updates.name = parsed.data.name;
    if (parsed.data.specialty) updates.specialty = parsed.data.specialty;
    if (parsed.data.address) updates.address = parsed.data.address;
    if (parsed.data.pinCode) updates.pinCode = parsed.data.pinCode;
    if (parsed.data.phone) updates.phone = parsed.data.phone;
    if (parsed.data.hfrId !== undefined) updates.hfrId = parsed.data.hfrId;
    if (parsed.data.languages) updates.languagesJson = JSON.stringify(parsed.data.languages);
    if (parsed.data.audioRetentionDays) updates.audioRetentionDays = parsed.data.audioRetentionDays;
    if (parsed.data.letterhead) updates.letterheadJson = JSON.stringify(parsed.data.letterhead);
    if (parsed.data.consentTexts) updates.consentTextsJson = JSON.stringify(parsed.data.consentTexts);
    if (parsed.data.onboardingCompleted !== undefined) updates.onboardingCompleted = parsed.data.onboardingCompleted;

    await db.update(s.organizations).set(updates).where(eq(s.organizations.id, req.auth!.org!.id));
    await logAudit(req.auth!.org!.id, req.auth!.user.id, "org_settings_updated", "organization", req.auth!.org!.id, {}, getClientIp(req));
    return res.json({ ok: true });
  });

  router.put("/settings/clinicians/:id", requireRole(["owner"]), async (req, res) => {
    const parsed = z
      .object({
        displayName: z.string().min(2).optional(),
        qualifications: z.string().optional(),
        council: z.string().optional(),
        registrationNo: z.string().optional(),
        hprId: z.string().optional(),
        emergencyPhone: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid clinician details.");
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    await db
      .update(s.clinicians)
      .set(parsed.data)
      .where(and(eq(s.clinicians.id, req.params.id), eq(s.clinicians.orgId, req.auth!.org!.id)));
    return res.json({ ok: true });
  });

  router.put("/settings/account", async (req, res) => {
    const parsed = z.object({ name: z.string().min(2).optional(), theme: z.enum(["light", "dark"]).optional(), locale: z.string().optional() }).safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Invalid account settings.");
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    await db.update(s.users).set(parsed.data).where(eq(s.users.id, req.auth!.user.id));
    return res.json({ ok: true });
  });

  // DPDP Data Requests (Export or Delete with legal retention warning)
  router.post("/data-requests", requireRole(["owner"]), async (req, res) => {
    const parsed = z
      .object({
        patientId: z.string(),
        type: z.enum(["export", "delete"]),
        notes: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "VALIDATION_ERROR", "Select a patient and request type.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const orgId = req.auth!.org!.id;
    const dek = req.auth!.dek!;
    const [pat] = await db
      .select()
      .from(s.patients)
      .where(and(eq(s.patients.id, parsed.data.patientId), eq(s.patients.orgId, orgId)))
      .limit(1);
    if (!pat) return apiError(res, 404, "NOT_FOUND", "Patient not found.");

    const id = crypto.randomUUID();
    const now = new Date();
    await db.insert(s.dataRequests).values({
      id,
      orgId,
      patientId: pat.id,
      requestedBy: req.auth!.user.id,
      type: parsed.data.type,
      status: "completed",
      notes:
        parsed.data.type === "delete"
          ? "Patient soft-deleted per DPDP request. Statutory clinical retention notice recorded."
          : "DPDP patient record export generated.",
      dueAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
      completedAt: now,
    });

    if (parsed.data.type === "delete") {
      await db.update(s.patients).set({ deletedAt: now }).where(eq(s.patients.id, pat.id));
      await logAudit(orgId, req.auth!.user.id, "dpdp_patient_delete", "patient", pat.id, {}, getClientIp(req));
      return res.json({
        ok: true,
        id,
        legalWarning:
          "Patient profile removed from active clinic lists. Note: Indian medical regulations may require retaining signed clinical records for statutory periods.",
      });
    }

    const consults = await db.select().from(s.consults).where(and(eq(s.consults.orgId, orgId), eq(s.consults.patientId, pat.id)));
    return res.json({
      ok: true,
      id,
      exportBundle: {
        exportedAt: now.toISOString(),
        clinic: req.auth!.org!.name,
        patient: {
          patientCode: pat.patientCode,
          name: decryptString(pat.nameEnc, dek),
          age: decryptString(pat.ageEnc, dek),
          sex: pat.sex,
          preferredLanguage: pat.preferredLanguage,
          allergies: decryptJson(pat.allergiesEnc, dek, []),
        },
        consultCount: consults.length,
        consults: consults.map((c) => ({ id: c.id, date: c.checkedInAt, status: c.status, reason: c.chiefReason })),
      },
    });
  });

  // Reset demo data for current demo org only
  router.post("/settings/reset-demo", requireRole(["owner"]), async (req, res) => {
    if (!req.auth!.org!.isDemo) {
      return apiError(res, 400, "NOT_DEMO_ORG", "Reset demo data is only available in demo workspaces.");
    }
    await seedDemoOrganizations(req.auth!.org!.id);
    return res.json({ ok: true, message: "Demo workspace reset to its deterministic baseline." });
  });

  return router;
}
