import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { and, eq, gt } from "drizzle-orm";
import { parse as parseCookieHeader } from "cookie";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import { hashToken, unwrapDek } from "../lib/crypto";
import { SESSION_COOKIE_NAME, SESSION_IDLE_MS, SESSION_MAX_MS } from "../../shared/const";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  platformRole: string;
  locale: string;
  theme: string;
}

export interface AuthOrg {
  id: string;
  name: string;
  specialty: string;
  address: string;
  pinCode: string;
  phone: string;
  logoUrl: string | null;
  letterhead: Record<string, string>;
  hfrId: string | null;
  languages: string[];
  audioRetentionDays: number;
  isDemo: boolean;
  onboardingCompleted: boolean;
}

export interface AuthContext {
  user: AuthUser;
  sessionId: string;
  org: AuthOrg | null;
  dek: Buffer | null;
  role: string | null;
  clinician: typeof s.clinicians.$inferSelect | null;
  memberships: Array<{ orgId: string; orgName: string; specialty: string; role: string }>;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
      reqId?: string;
    }
  }
}

export function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers["x-forwarded-proto"];
  if (typeof proto === "string" && proto.split(",")[0].trim().toLowerCase() === "https") {
    return true;
  }
  const host = req.headers.host || "";
  return !host.startsWith("localhost") && !host.startsWith("127.0.0.1");
}

export function setSessionCookie(res: Response, req: Request, rawToken: string) {
  const https = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: https,
    sameSite: https ? "none" : "lax",
    path: "/",
    maxAge: SESSION_MAX_MS,
  });
}

export function clearSessionCookie(res: Response, req: Request) {
  const https = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: https,
    sameSite: https ? "none" : "lax",
    path: "/",
  });
}

export function apiError(res: Response, status: number, code: string, message: string, fields?: Record<string, string>) {
  return res.status(status).json({ error: { code, message, ...(fields ? { fields } : {}) } });
}

export function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string") return fwd.split(",")[0].trim().slice(0, 60);
  return (req.socket?.remoteAddress || "unknown").slice(0, 60);
}

// Simple in-memory sliding window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(max: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.path}:${getClientIp(req)}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    bucket.count += 1;
    if (bucket.count > max) {
      return apiError(res, 429, "RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
    }
    return next();
  };
}

export async function loadAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const cookies = req.headers.cookie ? parseCookieHeader(req.headers.cookie) : {};
    const rawToken = cookies[SESSION_COOKIE_NAME] || (req.headers["x-lipi-session"] as string | undefined);
    if (!rawToken) return next();

    const db = await getDb();
    if (!db) return next();

    const tokenHash = hashToken(rawToken);
    const now = new Date();
    const [sess] = await db
      .select()
      .from(s.sessions)
      .where(and(eq(s.sessions.tokenHash, tokenHash), gt(s.sessions.expiresAt, now)))
      .limit(1);

    if (!sess) return next();
    if (now.getTime() - new Date(sess.lastActiveAt).getTime() > SESSION_IDLE_MS) {
      await db.delete(s.sessions).where(eq(s.sessions.id, sess.id));
      return next();
    }

    const [user] = await db.select().from(s.users).where(eq(s.users.id, sess.userId)).limit(1);
    if (!user) return next();

    // Update idle timestamp asynchronously
    db.update(s.sessions).set({ lastActiveAt: now }).where(eq(s.sessions.id, sess.id)).catch(() => {});

    // Load user's active memberships
    const memRows = await db
      .select({
        orgId: s.memberships.orgId,
        role: s.memberships.role,
        orgName: s.organizations.name,
        specialty: s.organizations.specialty,
      })
      .from(s.memberships)
      .innerJoin(s.organizations, eq(s.memberships.orgId, s.organizations.id))
      .where(and(eq(s.memberships.userId, user.id), eq(s.memberships.status, "active")));

    const targetOrgId =
      (req.headers["x-org-id"] as string | undefined) ||
      sess.activeOrgId ||
      memRows[0]?.orgId ||
      null;

    let activeOrg: AuthOrg | null = null;
    let dek: Buffer | null = null;
    let activeRole: string | null = null;
    let clinician: typeof s.clinicians.$inferSelect | null = null;

    if (targetOrgId && memRows.some((m) => m.orgId === targetOrgId)) {
      const [orgRow] = await db.select().from(s.organizations).where(eq(s.organizations.id, targetOrgId)).limit(1);
      if (orgRow) {
        activeOrg = {
          id: orgRow.id,
          name: orgRow.name,
          specialty: orgRow.specialty,
          address: orgRow.address,
          pinCode: orgRow.pinCode,
          phone: orgRow.phone,
          logoUrl: orgRow.logoUrl,
          letterhead: orgRow.letterheadJson ? JSON.parse(orgRow.letterheadJson) : {},
          hfrId: orgRow.hfrId,
          languages: orgRow.languagesJson ? JSON.parse(orgRow.languagesJson) : ["en"],
          audioRetentionDays: orgRow.audioRetentionDays,
          isDemo: orgRow.isDemo,
          onboardingCompleted: orgRow.onboardingCompleted,
        };
        dek = unwrapDek(orgRow.wrappedDek);
        activeRole = memRows.find((m) => m.orgId === orgRow.id)?.role || null;
        const [clin] = await db
          .select()
          .from(s.clinicians)
          .where(and(eq(s.clinicians.orgId, orgRow.id), eq(s.clinicians.userId, user.id)))
          .limit(1);
        clinician = clin || null;
      }
    }

    req.auth = {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        platformRole: user.platformRole,
        locale: user.locale,
        theme: user.theme,
      },
      sessionId: sess.id,
      org: activeOrg,
      dek,
      role: activeRole,
      clinician,
      memberships: memRows,
    };

    return next();
  } catch {
    return next();
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) return apiError(res, 401, "UNAUTHORIZED", "Please sign in to continue.");
  return next();
}

export function requireOrg(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) return apiError(res, 401, "UNAUTHORIZED", "Please sign in to continue.");
  if (req.auth.user.platformRole === "platform_admin" && !req.auth.org) {
    return apiError(res, 403, "ADMIN_NO_CLINICAL_DATA", "Platform administrators do not access clinic clinical records.");
  }
  if (!req.auth.org || !req.auth.dek || !req.auth.role) {
    return apiError(res, 403, "NO_ACTIVE_ORG", "No active clinic workspace found.");
  }
  return next();
}

export function requireRole(allowed: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth?.role) return apiError(res, 403, "FORBIDDEN", "Insufficient permissions.");
    if (!allowed.includes(req.auth.role)) {
      return apiError(res, 403, "FORBIDDEN", `This action requires one of these roles: ${allowed.join(", ")}.`);
    }
    return next();
  };
}

export function requirePlatformAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) return apiError(res, 401, "UNAUTHORIZED", "Please sign in.");
  if (req.auth.user.platformRole !== "platform_admin") {
    return apiError(res, 403, "FORBIDDEN", "Platform admin access required.");
  }
  return next();
}

export async function logAccess(
  orgId: string,
  userId: string | null,
  patientId: string,
  action: string,
  ip: string
) {
  const db = await getDb();
  if (!db) return;
  await db
    .insert(s.accessLog)
    .values({
      id: crypto.randomUUID(),
      orgId,
      userId,
      patientId,
      action,
      ip,
    })
    .catch(() => {});
}

export async function logAudit(
  orgId: string | null,
  userId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  meta: Record<string, unknown>,
  ip: string
) {
  const db = await getDb();
  if (!db) return;
  await db
    .insert(s.auditLog)
    .values({
      id: crypto.randomUUID(),
      orgId,
      userId,
      action,
      entityType,
      entityId,
      metaJson: JSON.stringify(meta),
      ip,
    })
    .catch(() => {});
}

// ============================================================================
// Server-Sent Events (SSE) broadcaster per organisation
// ============================================================================
const sseClients = new Map<string, Set<Response>>();

export function addSseClient(orgId: string, res: Response) {
  if (!sseClients.has(orgId)) sseClients.set(orgId, new Set());
  sseClients.get(orgId)!.add(res);
  res.on("close", () => {
    sseClients.get(orgId)?.delete(res);
  });
}

export function broadcastOrgEvent(orgId: string, event: string, payload: Record<string, unknown>) {
  const clients = sseClients.get(orgId);
  if (!clients) return;
  const line = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  clients.forEach((client) => {
    try {
      client.write(line);
    } catch {
      clients.delete(client);
    }
  });
}
