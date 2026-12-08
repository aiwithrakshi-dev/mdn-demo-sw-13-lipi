import crypto from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import { generateOrgDek, hashToken, randomToken, wrapDek } from "../lib/crypto";
import {
  apiError,
  clearSessionCookie,
  getClientIp,
  logAudit,
  rateLimit,
  requireAuth,
  setSessionCookie,
} from "./middleware";
import { SESSION_MAX_MS } from "../../shared/const";

const COMMON_PASSWORDS = new Set([
  "password123",
  "1234567890",
  "qwerty1234",
  "admin12345",
  "welcome123",
]);

const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters.")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password must contain at least one letter and one number.")
  .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), "Please choose a less common password.");

export function createAuthRouter() {
  const router = Router();
  const isDemoMode = process.env.DEMO_MODE !== "false";

  // GET /api/v1/auth/me
  router.get("/me", (req, res) => {
    if (!req.auth) {
      return res.json({ user: null, demoMode: isDemoMode });
    }
    return res.json({
      user: req.auth.user,
      org: req.auth.org,
      role: req.auth.role,
      clinician: req.auth.clinician,
      memberships: req.auth.memberships,
      demoMode: isDemoMode,
    });
  });

  // POST /api/v1/auth/login
  router.post("/login", rateLimit(40, 15 * 60_000), async (req, res) => {
    const parsed = z
      .object({
        email: z.string().email(),
        password: z.string().min(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "INVALID_INPUT", "Please enter a valid email and password.");
    }

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");

    const email = parsed.data.email.trim().toLowerCase();
    const [user] = await db.select().from(s.users).where(eq(s.users.email, email)).limit(1);
    const ip = getClientIp(req);

    if (!user) {
      await logAudit(null, null, "login_failed", "user", null, { reason: "not_found" }, ip);
      return apiError(res, 401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      const minsLeft = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60_000);
      return apiError(
        res,
        423,
        "ACCOUNT_LOCKED",
        `Account is temporarily locked after repeated failed attempts. Try again in ${minsLeft} minute(s).`
      );
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      const nextFails = user.failedLogins + 1;
      const shouldLock = nextFails >= 5;
      await db
        .update(s.users)
        .set({
          failedLogins: nextFails,
          lockedUntil: shouldLock ? new Date(Date.now() + 15 * 60_000) : null,
        })
        .where(eq(s.users.id, user.id));
      await logAudit(null, user.id, "login_failed", "user", user.id, { failedLogins: nextFails, locked: shouldLock }, ip);
      if (shouldLock) {
        return apiError(
          res,
          423,
          "ACCOUNT_LOCKED",
          "Account locked for 15 minutes after 5 failed sign-in attempts."
        );
      }
      return apiError(res, 401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    // Reset lockout & create session
    await db
      .update(s.users)
      .set({ failedLogins: 0, lockedUntil: null, lastSignedIn: new Date() })
      .where(eq(s.users.id, user.id));

    const mems = await db
      .select()
      .from(s.memberships)
      .where(and(eq(s.memberships.userId, user.id), eq(s.memberships.status, "active")));

    const rawToken = randomToken(32);
    const sessId = crypto.randomUUID();
    await db.insert(s.sessions).values({
      id: sessId,
      userId: user.id,
      activeOrgId: mems[0]?.orgId || null,
      tokenHash: hashToken(rawToken),
      ip,
      userAgent: String(req.headers["user-agent"] || "").slice(0, 250),
      expiresAt: new Date(Date.now() + SESSION_MAX_MS),
    });

    setSessionCookie(res, req, rawToken);
    await logAudit(mems[0]?.orgId || null, user.id, "login_succeeded", "session", sessId, {}, ip);

    return res.json({
      ok: true,
      redirectTo: user.platformRole === "platform_admin" ? "/admin" : "/app",
    });
  });

  // POST /api/v1/auth/signup
  router.post("/signup", rateLimit(15, 15 * 60_000), async (req, res) => {
    const parsed = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        password: passwordSchema,
        clinicName: z.string().min(2),
        specialty: z.enum(["dental", "dermatology", "physiotherapy", "general_opd"]).default("dental"),
        profession: z.enum(["doctor", "dentist", "physiotherapist"]).default("dentist"),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        fields[issue.path.join(".")] = issue.message;
      }
      return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid signup details.", fields);
    }

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.select().from(s.users).where(eq(s.users.email, email)).limit(1);
    if (existing.length > 0) {
      return apiError(res, 409, "EMAIL_EXISTS", "An account with this email already exists.");
    }

    const userId = crypto.randomUUID();
    const orgId = crypto.randomUUID();
    const clinId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const dek = generateOrgDek();

    await db.insert(s.users).values({
      id: userId,
      email,
      name: parsed.data.name.trim(),
      passwordHash,
      platformRole: "user",
      locale: "en",
      theme: "light",
    });

    await db.insert(s.organizations).values({
      id: orgId,
      name: parsed.data.clinicName.trim(),
      specialty: parsed.data.specialty,
      address: "Clinic address (complete in onboarding)",
      pinCode: "560001",
      phone: "+91 90000 00000",
      languagesJson: JSON.stringify(["en", "kn", "hi"]),
      audioRetentionDays: 7,
      isDemo: false,
      onboardingCompleted: false,
      wrappedDek: wrapDek(dek),
      keyVersion: 1,
    });

    await db.insert(s.memberships).values({
      id: crypto.randomUUID(),
      orgId,
      userId,
      role: "owner",
      status: "active",
    });

    await db.insert(s.clinicians).values({
      id: clinId,
      orgId,
      userId,
      displayName: parsed.data.name.trim(),
      profession: parsed.data.profession,
      qualifications: parsed.data.profession === "dentist" ? "BDS" : parsed.data.profession === "doctor" ? "MBBS" : "BPT",
      council: "State Council (update in onboarding)",
      registrationNo: "PENDING-REG",
      canPrescribe: parsed.data.profession !== "physiotherapist",
    });

    const rawToken = randomToken(32);
    await db.insert(s.sessions).values({
      id: crypto.randomUUID(),
      userId,
      activeOrgId: orgId,
      tokenHash: hashToken(rawToken),
      ip: getClientIp(req),
      userAgent: String(req.headers["user-agent"] || "").slice(0, 250),
      expiresAt: new Date(Date.now() + SESSION_MAX_MS),
    });

    setSessionCookie(res, req, rawToken);
    await logAudit(orgId, userId, "clinic_signup", "organization", orgId, { specialty: parsed.data.specialty }, getClientIp(req));

    return res.status(201).json({ ok: true, redirectTo: "/app/onboarding" });
  });

  // POST /api/v1/auth/logout
  router.post("/logout", async (req, res) => {
    const db = await getDb();
    if (db && req.auth?.sessionId) {
      await db.delete(s.sessions).where(eq(s.sessions.id, req.auth.sessionId));
    }
    clearSessionCookie(res, req);
    return res.json({ ok: true });
  });

  // POST /api/v1/auth/switch-org
  router.post("/switch-org", requireAuth, async (req, res) => {
    const { orgId } = z.object({ orgId: z.string().min(1) }).parse(req.body);
    if (!req.auth!.memberships.some((m) => m.orgId === orgId)) {
      return apiError(res, 404, "ORG_NOT_FOUND", "Clinic not found.");
    }
    const db = await getDb();
    if (db) {
      await db.update(s.sessions).set({ activeOrgId: orgId }).where(eq(s.sessions.id, req.auth!.sessionId));
    }
    return res.json({ ok: true });
  });

  // POST /api/v1/auth/forgot-password
  router.post("/forgot-password", rateLimit(10, 15 * 60_000), async (req, res) => {
    const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
    if (!parsed.success) return apiError(res, 400, "INVALID_EMAIL", "Enter a valid email address.");

    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");

    const email = parsed.data.email.trim().toLowerCase();
    const [user] = await db.select().from(s.users).where(eq(s.users.email, email)).limit(1);
    let demoLink: string | undefined;

    if (user) {
      const token = randomToken(24);
      await db.insert(s.passwordResets).values({
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 60_000),
      });
      const linkUrl = `/reset-password/${token}`;
      await db.insert(s.outbox).values({
        id: crypto.randomUUID(),
        orgId: null,
        channel: "email",
        recipientMasked: email,
        subject: "Reset your Lipi password",
        bodyPreview: "Use this single-use link within 30 minutes to set a new password.",
        linkUrl,
        status: "simulated_sent",
      });
      if (isDemoMode) demoLink = linkUrl;
    }

    return res.json({
      ok: true,
      message: "If an account exists for that email, a reset link has been sent.",
      ...(demoLink ? { demoResetLink: demoLink, demoNotice: "Demo mode: this link would be emailed." } : {}),
    });
  });

  // POST /api/v1/auth/reset-password
  router.post("/reset-password", rateLimit(10, 15 * 60_000), async (req, res) => {
    const parsed = z.object({ token: z.string().min(8), password: passwordSchema }).safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid password.");
    }
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");

    const [reset] = await db
      .select()
      .from(s.passwordResets)
      .where(
        and(
          eq(s.passwordResets.tokenHash, hashToken(parsed.data.token)),
          isNull(s.passwordResets.usedAt),
          gt(s.passwordResets.expiresAt, new Date())
        )
      )
      .limit(1);

    if (!reset) {
      return apiError(res, 400, "INVALID_TOKEN", "This password reset link is invalid or has expired.");
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    await db
      .update(s.users)
      .set({ passwordHash, failedLogins: 0, lockedUntil: null })
      .where(eq(s.users.id, reset.userId));
    await db.update(s.passwordResets).set({ usedAt: new Date() }).where(eq(s.passwordResets.id, reset.id));
    await db.delete(s.sessions).where(eq(s.sessions.userId, reset.userId));

    return res.json({ ok: true });
  });

  // GET /api/v1/auth/invite/:token
  router.get("/invite/:token", async (req, res) => {
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const [inv] = await db
      .select({
        id: s.invites.id,
        email: s.invites.email,
        role: s.invites.role,
        orgName: s.organizations.name,
      })
      .from(s.invites)
      .innerJoin(s.organizations, eq(s.invites.orgId, s.organizations.id))
      .where(
        and(
          eq(s.invites.tokenHash, hashToken(req.params.token)),
          isNull(s.invites.usedAt),
          gt(s.invites.expiresAt, new Date())
        )
      )
      .limit(1);
    if (!inv) return apiError(res, 404, "INVITE_INVALID", "This invite link is invalid or expired.");
    return res.json({ invite: inv });
  });

  // POST /api/v1/auth/invite/:token/accept
  router.post("/invite/:token/accept", async (req, res) => {
    const parsed = z.object({ name: z.string().min(2), password: passwordSchema }).safeParse(req.body);
    if (!parsed.success) {
      return apiError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid details.");
    }
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");

    const [inv] = await db
      .select()
      .from(s.invites)
      .where(
        and(
          eq(s.invites.tokenHash, hashToken(req.params.token)),
          isNull(s.invites.usedAt),
          gt(s.invites.expiresAt, new Date())
        )
      )
      .limit(1);
    if (!inv) return apiError(res, 404, "INVITE_INVALID", "This invite link is invalid or expired.");

    let [user] = await db.select().from(s.users).where(eq(s.users.email, inv.email)).limit(1);
    if (!user) {
      const uid = crypto.randomUUID();
      await db.insert(s.users).values({
        id: uid,
        email: inv.email,
        name: parsed.data.name.trim(),
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
        platformRole: "user",
      });
      [user] = await db.select().from(s.users).where(eq(s.users.id, uid)).limit(1);
    }

    await db.insert(s.memberships).values({
      id: crypto.randomUUID(),
      orgId: inv.orgId,
      userId: user.id,
      role: inv.role,
      status: "active",
    });

    if (inv.role === "prescriber" || inv.role === "therapist") {
      await db.insert(s.clinicians).values({
        id: crypto.randomUUID(),
        orgId: inv.orgId,
        userId: user.id,
        displayName: parsed.data.name.trim(),
        profession: inv.role === "therapist" ? "physiotherapist" : "doctor",
        qualifications: inv.role === "therapist" ? "BPT" : "MBBS",
        council: "State Council",
        registrationNo: "DEMO-REG-NEW",
        canPrescribe: inv.role === "prescriber",
      });
    }

    await db.update(s.invites).set({ usedAt: new Date() }).where(eq(s.invites.id, inv.id));

    const rawToken = randomToken(32);
    await db.insert(s.sessions).values({
      id: crypto.randomUUID(),
      userId: user.id,
      activeOrgId: inv.orgId,
      tokenHash: hashToken(rawToken),
      ip: getClientIp(req),
      expiresAt: new Date(Date.now() + SESSION_MAX_MS),
    });
    setSessionCookie(res, req, rawToken);
    return res.json({ ok: true, redirectTo: "/app" });
  });

  // POST /api/v1/auth/relock-verify
  router.post("/relock-verify", requireAuth, async (req, res) => {
    const { password } = z.object({ password: z.string().min(1) }).parse(req.body);
    const db = await getDb();
    if (!db) return apiError(res, 503, "DB_UNAVAILABLE", "Database unavailable.");
    const [u] = await db.select().from(s.users).where(eq(s.users.id, req.auth!.user.id)).limit(1);
    if (!u || !(await bcrypt.compare(password, u.passwordHash))) {
      return apiError(res, 401, "INVALID_PASSWORD", "Incorrect password.");
    }
    return res.json({ ok: true });
  });

  return router;
}
