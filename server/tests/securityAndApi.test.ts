import { describe, expect, it } from "vitest";
import request from "supertest";
import { createLipiApp } from "../_core/index";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import { decryptString, encryptString, generateOrgDek, unwrapDek, wrapDek } from "../lib/crypto";

describe("Lipi Encryption, Multi-Tenant Isolation, RBAC & Clinical Safety API", () => {
  const app = createLipiApp();

  async function loginAs(email: string, password = "Demo@12345") {
    const agent = request.agent(app);
    const res = await agent
      .post("/api/v1/auth/login")
      .set("X-Requested-With", "LipiWeb")
      .send({ email, password });
    expect(res.status).toBe(200);
    return agent;
  }

  it("encrypts and decrypts PHI cleanly with per-org AES-256-GCM DEK and stores ciphertext in DB", async () => {
    const dek = generateOrgDek();
    const wrapped = wrapDek(dek);
    const unwrapped = unwrapDek(wrapped);
    expect(unwrapped.equals(dek)).toBe(true);

    const cipher = encryptString("Lakshmi Devi", unwrapped);
    expect(cipher).not.toContain("Lakshmi");
    expect(decryptString(cipher, unwrapped)).toBe("Lakshmi Devi");

    // Verify raw DB rows in patients table do not contain plaintext names or 10-digit phones
    const db = await getDb();
    if (db) {
      const rows = await db.select().from(s.patients).limit(5);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.nameEnc).toMatch(/^v1:/);
        expect(row.phoneEnc).toMatch(/^v1:/);
      }
    }
  });

  it("enforces strict cross-organization tenant isolation (Namma Dental vs Kaveri Skin)", async () => {
    const dentalAgent = await loginAs("owner@smilestudio.demo");
    const skinAgent = await loginAs("owner@twacha.demo");

    const skinPatients = await skinAgent.get("/api/v1/patients");
    expect(skinPatients.status).toBe(200);
    expect(skinPatients.body.patients.length).toBeGreaterThan(0);

    const foreignPatientId = skinPatients.body.patients[0].id;
    const crossRead = await dentalAgent.get(`/api/v1/patients/${foreignPatientId}`);
    expect(crossRead.status).toBe(404);
  }, 15000);

  it("enforces RBAC: front desk cannot sign, physiotherapist cannot prescribe, admin sees zero PHI", async () => {
    // 1. Front desk cannot sign a consult
    const deskAgent = await loginAs("frontdesk@smilestudio.demo");
    const consultsRes = await deskAgent.get("/api/v1/consults");
    expect(consultsRes.status).toBe(200);
    const draft = consultsRes.body.consults.find((c: any) => c.status !== "signed");
    if (draft) {
      const signAttempt = await deskAgent
        .post(`/api/v1/consults/${draft.id}/sign`)
        .set("X-Requested-With", "LipiWeb");
      expect(signAttempt.status).toBe(403);
    }

    // 2. Physiotherapist (canPrescribe=false) cannot create prescription
    const physioAgent = await loginAs("therapist@chalana.demo");
    const physioConsults = await physioAgent.get("/api/v1/consults");
    const physioDraft = physioConsults.body.consults.find((c: any) => c.status !== "signed");
    if (physioDraft) {
      const rxAttempt = await physioAgent
        .put(`/api/v1/consults/${physioDraft.id}/prescription`)
        .set("X-Requested-With", "LipiWeb")
        .send({ items: [], advice: "test" });
      expect(rxAttempt.status).toBe(403);
    }

    // 3. Platform Admin gets zero-PHI overview and is blocked from /api/v1/patients
    const adminAgent = await loginAs("admin@lipi.demo");
    const adminOverview = await adminAgent.get("/api/v1/admin/overview");
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.counts.organizations).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(adminOverview.body)).not.toContain("allergies");

    const adminPatients = await adminAgent.get("/api/v1/patients");
    expect(adminPatients.status).toBe(403);
  }, 15000);

  it("blocks sharing unsigned drafts and verifies last-4 phone digits on signed patient copy links", async () => {
    const dentalAgent = await loginAs("owner@smilestudio.demo");
    const consultsRes = await dentalAgent.get("/api/v1/consults");

    const draft = consultsRes.body.consults.find((c: any) => c.status === "waiting" || c.status === "needs_review");
    if (draft) {
      const shareDraft = await dentalAgent
        .post(`/api/v1/consults/${draft.id}/share`)
        .set("X-Requested-With", "LipiWeb")
        .send({ channel: "link" });
      expect(shareDraft.status).toBe(400);
    }

    const signed = consultsRes.body.consults.find((c: any) => c.status === "signed");
    expect(signed).toBeDefined();
    const detail = await dentalAgent.get(`/api/v1/consults/${signed.id}`);
    const last4 = detail.body.patient.phoneLast4;

    const shareSigned = await dentalAgent
      .post(`/api/v1/consults/${signed.id}/share`)
      .set("X-Requested-With", "LipiWeb")
      .send({ channel: "link" });
    expect(shareSigned.status).toBe(200);
    const token = shareSigned.body.token;

    // Wrong last 4 digits -> 403
    const wrongVerify = await request(app)
      .post(`/api/v1/public/p/${token}/verify`)
      .send({ last4: last4 === "9999" ? "0000" : "9999" });
    expect(wrongVerify.status).toBe(403);

    // Correct last 4 digits -> 200 with signed document
    const okVerify = await request(app)
      .post(`/api/v1/public/p/${token}/verify`)
      .send({ last4 });
    expect(okVerify.status).toBe(200);
    expect(okVerify.body.patient.name).toBeDefined();
  }, 15000);
});
