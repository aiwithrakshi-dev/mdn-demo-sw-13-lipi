import "dotenv/config";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { organizations } from "../../drizzle/schema";
import { rewrapDek } from "../lib/crypto";

async function rotateMasterKey() {
  const oldRaw = process.env.OLD_MASTER_KEY;
  const newRaw = process.env.NEW_MASTER_KEY;
  if (!oldRaw || !newRaw) {
    console.error("Provide OLD_MASTER_KEY and NEW_MASTER_KEY environment variables.");
    process.exit(1);
  }
  const oldMaster = crypto.createHash("sha256").update(oldRaw).digest();
  const newMaster = crypto.createHash("sha256").update(newRaw).digest();

  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const orgs = await db.select().from(organizations);
  let rotated = 0;
  for (const org of orgs) {
    const newWrapped = rewrapDek(org.wrappedDek, oldMaster, newMaster);
    await db
      .update(organizations)
      .set({ wrappedDek: newWrapped, keyVersion: org.keyVersion + 1 })
      .where(eq(organizations.id, org.id));
    rotated++;
  }
  console.log(`Rotated wrapped DEKs for ${rotated} organization(s).`);
  process.exit(0);
}

rotateMasterKey().catch((err) => {
  console.error("Key rotation failed:", err);
  process.exit(1);
});
