import crypto from "node:crypto";
import cron from "node-cron";
import { and, eq, isNull, lte } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import { deleteEncryptedFile } from "../lib/storage";
import { logger } from "../lib/logger";

const locks = new Set<string>();

async function runLockedJob(jobName: string, fn: () => Promise<{ count: number; summary: string }>) {
  if (locks.has(jobName)) return { skipped: true };
  locks.add(jobName);
  const db = await getDb();
  const runId = crypto.randomUUID();
  try {
    if (db) {
      await db.insert(s.jobRuns).values({
        id: runId,
        jobName,
        status: "running",
        processedCount: 0,
      });
    }
    const result = await fn();
    if (db) {
      await db
        .update(s.jobRuns)
        .set({
          status: "succeeded",
          processedCount: result.count,
          summary: result.summary,
          finishedAt: new Date(),
        })
        .where(eq(s.jobRuns.id, runId));
    }
    return result;
  } catch (err) {
    logger.error({ jobName, err: String(err) }, "Scheduled job failed");
    if (db) {
      await db
        .update(s.jobRuns)
        .set({
          status: "failed",
          summary: String(err).slice(0, 300),
          finishedAt: new Date(),
        })
        .where(eq(s.jobRuns.id, runId));
    }
    return { count: 0, summary: "Failed" };
  } finally {
    locks.delete(jobName);
  }
}

export async function runFollowUpRemindersJob() {
  return runLockedJob("follow_up_reminders", async () => {
    const db = await getDb();
    if (!db) return { count: 0, summary: "No database" };
    const today = new Date().toISOString().slice(0, 10);
    const due = await db
      .select()
      .from(s.followUps)
      .where(and(eq(s.followUps.status, "scheduled"), lte(s.followUps.dueOn, today)));

    let count = 0;
    for (const fu of due) {
      await db
        .update(s.followUps)
        .set({ status: "reminded", remindedAt: new Date() })
        .where(eq(s.followUps.id, fu.id));

      await db.insert(s.outbox).values({
        id: crypto.randomUUID(),
        orgId: fu.orgId,
        channel: "whatsapp",
        recipientMasked: "+91 90000 0****",
        subject: "Follow-up reminder (Simulated)",
        bodyPreview: `Reminder for your scheduled clinic follow-up (${fu.reason}) due on ${fu.dueOn}.`,
        status: "simulated_sent",
      });
      count++;
    }
    return { count, summary: `Sent ${count} simulated follow-up reminder(s).` };
  });
}

export async function runUnsignedDraftNudgesJob() {
  return runLockedJob("unsigned_draft_nudges", async () => {
    const db = await getDb();
    if (!db) return { count: 0, summary: "No database" };
    const pending = await db
      .select()
      .from(s.consults)
      .where(eq(s.consults.status, "needs_review"));

    let count = 0;
    for (const c of pending) {
      const [clin] = await db.select().from(s.clinicians).where(eq(s.clinicians.id, c.clinicianId)).limit(1);
      if (!clin) continue;
      await db.insert(s.notifications).values({
        id: crypto.randomUUID(),
        orgId: c.orgId,
        userId: clin.userId,
        title: "Unsigned draft reminder",
        body: `Consult "${c.chiefReason || "Visit"}" is still awaiting your review and signature.`,
        href: `/app/consults/${c.id}`,
      });
      count++;
    }
    return { count, summary: `Created ${count} unsigned-draft nudge(s).` };
  });
}

export async function runAudioRetentionJob() {
  return runLockedJob("audio_retention_cleanup", async () => {
    const db = await getDb();
    if (!db) return { count: 0, summary: "No database" };

    const orgs = await db.select().from(s.organizations);
    let deleted = 0;

    for (const org of orgs) {
      const cutoff = new Date(Date.now() - org.audioRetentionDays * 24 * 60 * 60 * 1000);
      const recs = await db
        .select()
        .from(s.recordings)
        .where(and(eq(s.recordings.orgId, org.id), isNull(s.recordings.deletedAt), lte(s.recordings.createdAt, cutoff)));

      for (const r of recs) {
        if (r.audioPath) await deleteEncryptedFile(r.audioPath);
        await db
          .update(s.recordings)
          .set({ deletedAt: new Date(), audioPath: null })
          .where(eq(s.recordings.id, r.id));
        deleted++;
      }
    }
    return { count: deleted, summary: `Purged ${deleted} expired audio recording(s).` };
  });
}

export async function runLinkExpiryJob() {
  return runLockedJob("link_expiry_cleanup", async () => {
    const db = await getDb();
    if (!db) return { count: 0, summary: "No database" };
    const now = new Date();
    const expired = await db
      .select()
      .from(s.patientLinks)
      .where(and(isNull(s.patientLinks.revokedAt), lte(s.patientLinks.expiresAt, now)));

    for (const l of expired) {
      await db.update(s.patientLinks).set({ revokedAt: now }).where(eq(s.patientLinks.id, l.id));
    }
    return { count: expired.length, summary: `Revoked ${expired.length} expired patient link(s).` };
  });
}

export function startScheduledJobs() {
  // Hourly 9am-7pm: follow-up reminders & unsigned draft nudges
  cron.schedule("0 9-19 * * *", () => {
    runFollowUpRemindersJob().catch(() => {});
    runUnsignedDraftNudgesJob().catch(() => {});
  });
  // Nightly at 2am: audio retention & link expiry
  cron.schedule("0 2 * * *", () => {
    runAudioRetentionJob().catch(() => {});
    runLinkExpiryJob().catch(() => {});
  });
}
