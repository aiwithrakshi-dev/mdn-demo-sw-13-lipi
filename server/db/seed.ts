import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { faker } from "@faker-js/faker";
import { eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../../drizzle/schema";
import {
  encryptJson,
  encryptString,
  extractPhoneLast4,
  generateOrgDek,
  hashPhone,
  hashToken,
  wrapDek,
} from "../lib/crypto";
import { putEncryptedFile } from "../lib/storage";
import {
  buildMultilingualLexicon,
  buildPhraseLibrary,
  buildSampleFormulary,
  DEFAULT_TEMPLATES,
} from "../../shared/knowledge/seedData";
import { structureTranscript } from "../../shared/structuring/engine";
import type {
  AllergyEntry,
  ExercisePlanItem,
  InstructionBlocks,
  NoteSection,
  PrescriptionItem,
  TranscriptSegmentDTO,
} from "../../shared/schemas";

const DEMO_ORG_IDS = {
  dental: "org-demo-smile-studio-001",
  dermatology: "org-demo-twacha-skin-002",
  physiotherapy: "org-demo-chalana-physio-003",
};

const DEMO_USERS = [
  {
    id: "usr-demo-smile-owner",
    email: "owner@smilestudio.demo",
    name: "Dr. Ananya Rao",
    platformRole: "user",
    orgKey: "dental" as const,
    role: "owner",
    clinician: {
      id: "clin-demo-ananya",
      profession: "dentist",
      qualifications: "BDS, MDS (Conservative Dentistry)",
      council: "Karnataka State Dental Council",
      registrationNo: "DEMO-KSDC-14208",
      hprId: "DEMO-HPR-91-0014-2081",
      emergencyPhone: "+91 90000 09901",
      canPrescribe: true,
    },
  },
  {
    id: "usr-demo-smile-dentist",
    email: "dentist@smilestudio.demo",
    name: "Dr. Karthik Gowda",
    platformRole: "user",
    orgKey: "dental" as const,
    role: "prescriber",
    clinician: {
      id: "clin-demo-karthik",
      profession: "dentist",
      qualifications: "BDS",
      council: "Karnataka State Dental Council",
      registrationNo: "DEMO-KSDC-18842",
      hprId: "DEMO-HPR-91-0018-8422",
      emergencyPhone: "+91 90000 09902",
      canPrescribe: true,
    },
  },
  {
    id: "usr-demo-smile-desk",
    email: "frontdesk@smilestudio.demo",
    name: "Meghana Shetty",
    platformRole: "user",
    orgKey: "dental" as const,
    role: "front_desk",
    clinician: null,
  },
  {
    id: "usr-demo-twacha-owner",
    email: "owner@twacha.demo",
    name: "Dr. Priya Nair",
    platformRole: "user",
    orgKey: "dermatology" as const,
    role: "owner",
    clinician: {
      id: "clin-demo-priya",
      profession: "doctor",
      qualifications: "MBBS, MD (Dermatology)",
      council: "Karnataka Medical Council",
      registrationNo: "DEMO-KMC-91204",
      hprId: "DEMO-HPR-91-0091-2041",
      emergencyPhone: "+91 90000 09903",
      canPrescribe: true,
    },
  },
  {
    id: "usr-demo-chalana-owner",
    email: "owner@chalana.demo",
    name: "Raghavendra Kulkarni",
    platformRole: "user",
    orgKey: "physiotherapy" as const,
    role: "owner",
    clinician: {
      id: "clin-demo-raghav",
      profession: "physiotherapist",
      qualifications: "BPT, MPT (Musculoskeletal)",
      council: "Karnataka Physiotherapy Council (Demo)",
      registrationNo: "DEMO-KPC-4412",
      hprId: "DEMO-HPR-91-0044-1201",
      emergencyPhone: "+91 90000 09904",
      canPrescribe: false,
    },
  },
  {
    id: "usr-demo-chalana-therapist",
    email: "therapist@chalana.demo",
    name: "Divya Subramanian",
    platformRole: "user",
    orgKey: "physiotherapy" as const,
    role: "therapist",
    clinician: {
      id: "clin-demo-divya",
      profession: "physiotherapist",
      qualifications: "BPT",
      council: "Karnataka Physiotherapy Council (Demo)",
      registrationNo: "DEMO-KPC-5190",
      hprId: "DEMO-HPR-91-0051-9002",
      emergencyPhone: "+91 90000 09905",
      canPrescribe: false,
    },
  },
  {
    id: "usr-demo-platform-admin",
    email: "admin@lipi.demo",
    name: "Lipi Platform Admin",
    platformRole: "platform_admin",
    orgKey: null,
    role: null,
    clinician: null,
  },
];

const FICTIONAL_NAMES = [
  "Ramesh Kumar", "Lakshmi Devi", "Suresh Babu", "Kavitha Murthy", "Prakash Hegde",
  "Deepa Venkatesh", "Mahesh Naik", "Shobha Ramesh", "Arun Prakash", "Nandini Rao",
  "Harish Gowda", "Padma Krishnan", "Vinay Kulkarni", "Sunita Deshpande", "Manjunath Bhat",
  "Geetha Sharma", "Rajeshwari Iyer", "Santosh Patil", "Asha Kamath", "Nagaraj Shetty",
  "Rekha Verma", "Girish Joshi", "Bharathi Menon", "Pradeep Nair", "Sowmya Reddy",
  "Naveen Chandra", "Usha Rani", "Kiran Kumar", "Revathi Sundaram", "Ashok Tiwari",
];

function makeDemoSwatchSvg(label: string, accent: string): Buffer {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
  <rect width="640" height="480" fill="#F3EEE7"/>
  <circle cx="320" cy="210" r="96" fill="${accent}" opacity="0.25"/>
  <circle cx="320" cy="210" r="54" fill="${accent}" opacity="0.45"/>
  <rect x="24" y="24" width="144" height="32" rx="6" fill="#1E1B18"/>
  <text x="96" y="45" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="600">Demo image</text>
  <text x="320" y="388" text-anchor="middle" fill="#1E1B18" font-family="sans-serif" font-size="18" font-weight="600">${label}</text>
  <text x="320" y="416" text-anchor="middle" fill="#625A52" font-family="sans-serif" font-size="13">Abstract fictional swatch — no real clinical photo</text>
</svg>`;
  return Buffer.from(svg, "utf8");
}

function daysAgo(days: number, hour = 10, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function formatYmd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function wipeOrgData(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, orgIds: string[]) {
  if (orgIds.length === 0) return;
  const tables = [
    s.abdmEvents, s.accessLog, s.auditLog, s.consents, s.dataRequests, s.dentalCharts,
    s.documentsRendered, s.exercisePlans, s.followUps, s.instructions, s.integrations,
    s.invites, s.notes, s.notifications, s.outbox, s.patientLinks, s.photos,
    s.prescriptions, s.recordings, s.rxSets, s.transcriptSegments, s.usageEvents,
    s.consults, s.patients, s.clinicians, s.memberships,
  ];
  for (const tbl of tables) {
    await db.delete(tbl).where(inArray(tbl.orgId, orgIds));
  }
  await db.delete(s.organizations).where(inArray(s.organizations.id, orgIds));
}

export async function seedKnowledgeIfMissing(db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  const existingTemplates = await db.select().from(s.templates).where(isNull(s.templates.orgId));
  if (existingTemplates.length === 0) {
    for (const tpl of DEFAULT_TEMPLATES) {
      await db.insert(s.templates).values({
        id: `tpl-global-${tpl.specialty}`,
        orgId: null,
        name: tpl.name,
        specialty: tpl.specialty,
        sectionsJson: JSON.stringify(tpl.sections),
        quickPicksJson: JSON.stringify(tpl.quickPicks),
        defaultAdviceJson: JSON.stringify(tpl.defaultAdvice),
        isDefault: true,
      });
    }
  }

  const existingForm = await db.select().from(s.formulary).where(isNull(s.formulary.orgId)).limit(1);
  if (existingForm.length === 0) {
    const items = buildSampleFormulary();
    const batch = items.map((item, i) => ({
      id: `form-sample-${String(i + 1).padStart(3, "0")}`,
      orgId: null,
      genericName: item.genericName,
      formsStrengthsJson: JSON.stringify(item.formsStrengths),
      brandAliasesJson: JSON.stringify(item.brandAliases),
      drugClass: item.drugClass,
      isSample: true,
    }));
    for (let i = 0; i < batch.length; i += 50) {
      await db.insert(s.formulary).values(batch.slice(i, i + 50));
    }
  }

  const existingLex = await db.select().from(s.lexiconEntries).where(isNull(s.lexiconEntries.orgId)).limit(1);
  if (existingLex.length === 0) {
    const lex = buildMultilingualLexicon();
    const rows = lex.map((l, i) => ({
      id: `lex-global-${String(i + 1).padStart(4, "0")}`,
      orgId: null,
      term: l.term,
      language: l.language,
      script: l.script,
      variantsJson: JSON.stringify(l.variants),
      canonical: l.canonical,
      category: l.category,
    }));
    for (let i = 0; i < rows.length; i += 100) {
      await db.insert(s.lexiconEntries).values(rows.slice(i, i + 100));
    }
  }

  const existingPhrases = await db.select().from(s.phraseLibrary).where(isNull(s.phraseLibrary.orgId)).limit(1);
  if (existingPhrases.length === 0) {
    const phrases = buildPhraseLibrary();
    const rows = phrases.map((p, i) => ({
      id: `phr-global-${String(i + 1).padStart(3, "0")}`,
      orgId: null,
      phraseKey: p.phraseKey,
      category: p.category,
      language: p.language,
      text: p.text,
      englishRef: p.englishRef,
      reviewed: p.reviewed,
    }));
    for (let i = 0; i < rows.length; i += 60) {
      await db.insert(s.phraseLibrary).values(rows.slice(i, i + 60));
    }
  }
}

export async function seedDemoOrganizations(onlyOrgId?: string) {
  faker.seed(8);
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await seedKnowledgeIfMissing(db);

  const targetOrgIds = onlyOrgId
    ? [onlyOrgId]
    : [DEMO_ORG_IDS.dental, DEMO_ORG_IDS.dermatology, DEMO_ORG_IDS.physiotherapy];

  await wipeOrgData(db, targetOrgIds);

  // Upsert demo users (password Demo@12345, bcrypt cost 12)
  const passwordHash = await bcrypt.hash("Demo@12345", 12);
  for (const u of DEMO_USERS) {
    const existing = await db.select().from(s.users).where(eq(s.users.id, u.id)).limit(1);
    if (existing.length === 0) {
      await db.insert(s.users).values({
        id: u.id,
        email: u.email,
        name: u.name,
        passwordHash,
        platformRole: u.platformRole,
        locale: "en",
        theme: "light",
        failedLogins: 0,
      });
    } else {
      await db
        .update(s.users)
        .set({ passwordHash, failedLogins: 0, lockedUntil: null })
        .where(eq(s.users.id, u.id));
    }
  }

  const formularyRows = await db.select().from(s.formulary).where(isNull(s.formulary.orgId));
  const formularyDTO = formularyRows.map((f) => ({
    id: f.id,
    genericName: f.genericName,
    formsStrengths: JSON.parse(f.formsStrengthsJson),
    brandAliases: JSON.parse(f.brandAliasesJson),
    drugClass: f.drugClass,
  }));

  const clinicConfigs = [
    {
      key: "dental" as const,
      id: DEMO_ORG_IDS.dental,
      name: "Smile Studio Dental",
      specialty: "dental",
      address: "14 BM Road, Near Hemavathi Statue, Hassan, Karnataka",
      pinCode: "573201",
      phone: "+91 8172 260 101",
      hfrId: "DEMO-IN2910004210",
      languages: ["kn", "en", "hi"],
      totalConsults: 140,
      primaryClinicianId: "clin-demo-ananya",
      secondaryClinicianId: "clin-demo-karthik",
    },
    {
      key: "dermatology" as const,
      id: DEMO_ORG_IDS.dermatology,
      name: "Twacha Skin Clinic",
      specialty: "dermatology",
      address: "88 12th Main, Indiranagar, Bengaluru, Karnataka",
      pinCode: "560038",
      phone: "+91 80 4120 3302",
      hfrId: "DEMO-IN2910008821",
      languages: ["en", "kn", "hi", "ta"],
      totalConsults: 120,
      primaryClinicianId: "clin-demo-priya",
      secondaryClinicianId: "clin-demo-priya",
    },
    {
      key: "physiotherapy" as const,
      id: DEMO_ORG_IDS.physiotherapy,
      name: "Chalana Physio Centre",
      specialty: "physiotherapy",
      address: "22 Kalidasa Road, VV Mohalla, Mysuru, Karnataka",
      pinCode: "570002",
      phone: "+91 821 251 4409",
      hfrId: "DEMO-IN2910006304",
      languages: ["kn", "en", "ta", "te"],
      totalConsults: 90,
      primaryClinicianId: "clin-demo-raghav",
      secondaryClinicianId: "clin-demo-divya",
    },
  ].filter((c) => targetOrgIds.includes(c.id));

  for (const cfg of clinicConfigs) {
    const dek = generateOrgDek();
    const wrappedDek = wrapDek(dek);

    await db.insert(s.organizations).values({
      id: cfg.id,
      name: cfg.name,
      specialty: cfg.specialty,
      address: cfg.address,
      pinCode: cfg.pinCode,
      phone: cfg.phone,
      letterheadJson: JSON.stringify({
        tagline: `${cfg.specialty === "dental" ? "Dental & Implant Care" : cfg.specialty === "dermatology" ? "Clinical Dermatology" : "Musculoskeletal Rehabilitation"} (Demo Clinic)`,
        timings: "Mon–Sat, 9:30 am – 7:00 pm",
        footerNote: "Prepared with Lipi and reviewed and signed by the treating clinician.",
      }),
      hfrId: cfg.hfrId,
      languagesJson: JSON.stringify(cfg.languages),
      consentTextsJson: JSON.stringify({
        en: `I agree that ${cfg.name} may record audio of this consultation to help my clinician prepare clinical notes. Recording is optional and deleted automatically after 7 days.`,
        kn: `ನನ್ನ ವೈದ್ಯರು ಕ್ಲಿನಿಕಲ್ ಟಿಪ್ಪಣಿಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಲು ಸಹಾಯ ಮಾಡಲು ${cfg.name} ಈ ಸಮಾಲೋಚನೆಯ ಆಡಿಯೋವನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಲು ನಾನು ಒಪ್ಪುತ್ತೇನೆ. 7 ದಿನಗಳ ನಂತರ ಆಡಿಯೋ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಅಳಿಸಲ್ಪಡುತ್ತದೆ.`,
        hi: `मैं सहमत हूँ कि ${cfg.name} मेरे चिकित्सक को क्लिनिकल नोट्स तैयार करने में सहायता के लिए इस परामर्श का ऑडियो रिकॉर्ड कर सकता है। 7 दिनों के बाद ऑडियो स्वतः हटा दिया जाएगा।`,
        ta: `எனது மருத்துவர் குறிப்புகளைத் தயாரிக்க உதவ ${cfg.name} இந்த ஆலோசனையின் ஆடியோவைப் பதிவு செய்ய நான் சம்மதிக்கிறேன். 7 நாட்களுக்குப் பிறகு ஆடியோ தானாகவே நீக்கப்படும்.`,
        te: `నా వైద్యుడు క్లినికల్ నోట్స్ సిద్ధం చేయడానికి ${cfg.name} ఈ సంప్రదింపు ఆడియోను రికార్డ్ చేయడానికి నేను అంగీకరిస్తున్నాను. 7 రోజుల తర్వాత ఆడియో స్వయంచాలకంగా తొలగించబడుతుంది.`,
      }),
      audioRetentionDays: 7,
      isDemo: true,
      onboardingCompleted: true,
      wrappedDek,
      keyVersion: 1,
    });

    // Memberships & clinicians
    for (const u of DEMO_USERS.filter((x) => x.orgKey === cfg.key)) {
      await db.insert(s.memberships).values({
        id: `mem-${cfg.key}-${u.id.slice(-6)}`,
        orgId: cfg.id,
        userId: u.id,
        role: u.role!,
        status: "active",
      });
      if (u.clinician) {
        await db.insert(s.clinicians).values({
          id: u.clinician.id,
          orgId: cfg.id,
          userId: u.id,
          displayName: u.name,
          profession: u.clinician.profession,
          qualifications: u.clinician.qualifications,
          council: u.clinician.council,
          registrationNo: u.clinician.registrationNo,
          hprId: u.clinician.hprId,
          emergencyPhone: u.clinician.emergencyPhone,
          canPrescribe: u.clinician.canPrescribe,
        });
      }
    }

    // Integrations (Simulated ABDM, WhatsApp, SMS)
    for (const provider of ["abdm", "whatsapp", "sms"]) {
      await db.insert(s.integrations).values({
        id: `int-${cfg.key}-${provider}`,
        orgId: cfg.id,
        provider,
        mode: "simulated",
        enabled: true,
        configJson: JSON.stringify({ badge: "Simulated" }),
      });
    }

    // Rx sets for dental & dermatology
    if (cfg.specialty === "dental") {
      await db.insert(s.rxSets).values([
        {
          id: `rxset-${cfg.key}-postext`,
          orgId: cfg.id,
          clinicianId: cfg.primaryClinicianId,
          name: "Post-extraction",
          itemsJson: JSON.stringify([
            { genericName: "AMOXICILLIN", strength: "500 mg", form: "capsule", route: "oral", dosePattern: "1-0-1", timing: "after food", duration: "5 days", quantity: "10 capsules", drugClass: "Penicillin" },
            { genericName: "PARACETAMOL", strength: "650 mg", form: "tablet", route: "oral", dosePattern: "1-0-1", timing: "after food", duration: "3 days", quantity: "6 tablets", drugClass: "Analgesic" },
            { genericName: "CHLORHEXIDINE GLUCONATE", strength: "0.2%", form: "mouthwash", route: "oral", dosePattern: "1-0-1", timing: "after food", duration: "7 days", quantity: "1 bottle", drugClass: "Antiseptic" },
          ]),
        },
        {
          id: `rxset-${cfg.key}-rct1`,
          orgId: cfg.id,
          clinicianId: cfg.primaryClinicianId,
          name: "RCT visit 1",
          itemsJson: JSON.stringify([
            { genericName: "ACECLOFENAC + PARACETAMOL", strength: "100 mg / 325 mg", form: "tablet", route: "oral", dosePattern: "1-0-1", timing: "after food", duration: "3 days", quantity: "6 tablets", drugClass: "NSAID" },
            { genericName: "PANTOPRAZOLE", strength: "40 mg", form: "tablet", route: "oral", dosePattern: "1-0-0", timing: "before food", duration: "5 days", quantity: "5 tablets", drugClass: "PPI" },
          ]),
        },
      ]);
    } else if (cfg.specialty === "dermatology") {
      await db.insert(s.rxSets).values([
        {
          id: `rxset-${cfg.key}-acne`,
          orgId: cfg.id,
          clinicianId: cfg.primaryClinicianId,
          name: "Mild acne regimen",
          itemsJson: JSON.stringify([
            { genericName: "ADAPALENE", strength: "0.1%", form: "gel", route: "topical", dosePattern: "Apply thin layer", timing: "at bedtime", duration: "4 weeks", quantity: "1 tube", drugClass: "Retinoid" },
            { genericName: "SUNSCREEN SPF 50", strength: "50 g", form: "gel", route: "topical", dosePattern: "Apply morning", timing: "before sun exposure", duration: "4 weeks", quantity: "1 tube", drugClass: "Photoprotectant" },
          ]),
        },
      ]);
    }

    // Create 20 fictional patients per clinic
    const patientIds: string[] = [];
    const patientMeta: Array<{ id: string; name: string; phone: string; lang: "en" | "kn" | "hi" | "ta" | "te"; allergies: AllergyEntry[] }> = [];
    for (let p = 0; p < 20; p++) {
      const pid = `pat-${cfg.key}-${String(p + 1).padStart(3, "0")}`;
      const name = FICTIONAL_NAMES[(p + (cfg.key === "dental" ? 0 : cfg.key === "dermatology" ? 7 : 13)) % FICTIONAL_NAMES.length];
      const phoneNum = `+91 90000 0${cfg.key === "dental" ? "1" : cfg.key === "dermatology" ? "2" : "3"}${String(p + 1).padStart(2, "0")}`;
      const age = String(22 + ((p * 7) % 48));
      const sex = p % 2 === 0 ? "F" : "M";
      const lang = cfg.languages[p % cfg.languages.length] as "en" | "kn" | "hi" | "ta" | "te";
      const allergies: AllergyEntry[] =
        p === 1
          ? [{ id: "alg-pen-1", substance: "Penicillin", drugClass: "Penicillin", reaction: "Hives and lip swelling", severity: "severe", recordedAt: formatYmd(daysAgo(40)) }]
          : p === 4
            ? [{ id: "alg-nsaid-1", substance: "Ibuprofen", drugClass: "NSAID", reaction: "Gastric irritation and rash", severity: "moderate", recordedAt: formatYmd(daysAgo(25)) }]
            : [];

      await db.insert(s.patients).values({
        id: pid,
        orgId: cfg.id,
        patientCode: `${cfg.key.slice(0, 3).toUpperCase()}-${String(1001 + p)}`,
        nameEnc: encryptString(name, dek),
        phoneEnc: encryptString(phoneNum, dek),
        phoneHash: hashPhone(phoneNum, dek),
        phoneLast4: extractPhoneLast4(phoneNum),
        ageEnc: encryptString(age, dek),
        sex,
        preferredLanguage: lang,
        addressEnc: encryptString(`Demo Ward ${p + 1}, ${cfg.key === "dental" ? "Hassan" : cfg.key === "dermatology" ? "Bengaluru" : "Mysuru"}`, dek),
        abhaNumberEnc: p < 8 ? encryptString(`DEMO-91-${1000 + p}-${2000 + p}-${3000 + p}`, dek) : null,
        allergiesEnc: encryptJson(allergies, dek),
        conditionsNotedEnc: encryptJson(p % 5 === 0 ? ["Hypertension (controlled)"] : [], dek),
      });

      patientIds.push(pid);
      patientMeta.push({ id: pid, name, phone: phoneNum, lang, allergies });
    }

    // ------------------------------------------------------------------
    // Flagship featured consults for today (Waiting, Needs review with Allergy + Not heard, Declined consent, Signed with patient link, Amended)
    // ------------------------------------------------------------------
    const featuredConsults: Array<{
      id: string;
      patientIdx: number;
      status: string;
      mode: string;
      reason: string;
      segments: TranscriptSegmentDTO[];
      declinedConsent?: boolean;
      amended?: boolean;
      createPatientLinkToken?: string;
    }> = [
      // 0: Signed flagship consult with patient link
      {
        id: `con-${cfg.key}-signed-01`,
        patientIdx: 0,
        status: "signed",
        mode: "ambient",
        reason:
          cfg.specialty === "dental"
            ? "Tooth pain lower left six — RCT visit 1"
            : cfg.specialty === "dermatology"
              ? "Itchy red rash on forearms"
              : "Low back pain — session 1",
        createPatientLinkToken: `demo-${cfg.key}-copy-01`,
        segments:
          cfg.specialty === "dental"
            ? [
                { id: "seg-1", idx: 0, startMs: 0, endMs: 4200, speaker: "patient", language: "kn", text: "ಡಾಕ್ಟರ್, ಮೂರು ದಿನಗಳಿಂದ ಕೆಳಗಿನ ಎಡ ಹಲ್ಲಿನಲ್ಲಿ ತುಂಬಾ ಹಲ್ಲು ನೋವು ಇದೆ, ತಣ್ಣನೆ ನೀರು ಕುಡಿದರೆ ನೋವು ಜಾಸ್ತಿ.", source: "simulated" },
                { id: "seg-2", idx: 1, startMs: 4500, endMs: 9200, speaker: "clinician", language: "en", text: "On examination of lower left six, deep occlusal caries noted, tender on percussion.", source: "simulated" },
                { id: "seg-3", idx: 2, startMs: 9500, endMs: 13800, speaker: "clinician", language: "en", text: "Diagnosis is irreversible pulpitis tooth 36. Procedure: access opening and pulpectomy done under local anaesthesia.", source: "simulated" },
                { id: "seg-4", idx: 3, startMs: 14100, endMs: 19500, speaker: "clinician", language: "kn", text: "Amoxicillin 500 mg capsule beligge mattu ratri oota aada mele aidu dina, mattu Paracetamol 650 mg tablet 1-0-1 after food 3 days.", source: "simulated" },
                { id: "seg-5", idx: 4, startMs: 19800, endMs: 24000, speaker: "clinician", language: "en", text: "Advised soft diet and warm saline rinse from tomorrow. Review after 5 days.", source: "simulated" },
              ]
            : cfg.specialty === "dermatology"
              ? [
                  { id: "seg-1", idx: 0, startMs: 0, endMs: 4500, speaker: "patient", language: "hi", text: "Doctor, do hafte se left forearm aur right forearm par laal daane aur bahut khujli ho rahi hai.", source: "simulated" },
                  { id: "seg-2", idx: 1, startMs: 4800, endMs: 9600, speaker: "clinician", language: "en", text: "On examination: erythematous scaly annular plaques on bilateral forearms.", source: "simulated" },
                  { id: "seg-3", idx: 2, startMs: 9900, endMs: 14200, speaker: "clinician", language: "en", text: "Diagnosis: tinea corporis. Start Terbinafine 1% cream apply thinly 1-0-1 for 14 days and Cetirizine 10 mg tablet 0-0-1 after food 5 days.", source: "simulated" },
                  { id: "seg-4", idx: 3, startMs: 14500, endMs: 18500, speaker: "clinician", language: "en", text: "Wear loose cotton clothes and avoid over-the-counter steroid creams. Review in 2 weeks.", source: "simulated" },
                ]
              : [
                  { id: "seg-1", idx: 0, startMs: 0, endMs: 4400, speaker: "patient", language: "kn", text: "ಹತ್ತು ದಿನಗಳಿಂದ ಬೆನ್ನು ನೋವು ಇದೆ, ಕುಳಿತುಕೊಂಡು ಕೆಲಸ ಮಾಡಿದರೆ ಜಾಸ್ತಿ ಆಗುತ್ತೆ.", source: "simulated" },
                  { id: "seg-2", idx: 1, startMs: 4700, endMs: 9500, speaker: "clinician", language: "en", text: "Pain score VAS 6/10. On examination: lumbar spine flexion limited to 45 degrees with mild paraspinal spasm.", source: "simulated" },
                  { id: "seg-3", idx: 2, startMs: 9800, endMs: 14800, speaker: "clinician", language: "en", text: "Assessment: mechanical low back strain. Plan: Cat-camel stretch 3 sets 10 reps twice daily and Glute bridge 3 sets 10 reps hold 5 sec twice daily.", source: "simulated" },
                  { id: "seg-4", idx: 3, startMs: 15100, endMs: 19200, speaker: "clinician", language: "en", text: "Apply ice pack for 15 minutes after exercises if sore. Review in 7 days.", source: "simulated" },
                ],
      },
      // 1: Needs review with Allergy conflict (patientIdx 1 has Penicillin allergy!) + Not heard item
      {
        id: `con-${cfg.key}-review-01`,
        patientIdx: 1,
        status: "needs_review",
        mode: "ambient",
        reason:
          cfg.specialty === "dental"
            ? "Post-extraction review (Allergy & Not heard items)"
            : cfg.specialty === "dermatology"
              ? "Infected eczema flare (Allergy & Not heard items)"
              : "Right knee osteoarthritis rehab (Not heard items)",
        segments:
          cfg.specialty === "physiotherapy"
            ? [
                { id: "seg-r1", idx: 0, startMs: 0, endMs: 4000, speaker: "patient", language: "ta", text: "Moonu vaaram right knee mutti vali, steps erum podhu romba pain.", source: "simulated" },
                { id: "seg-r2", idx: 1, startMs: 4300, endMs: 8900, speaker: "clinician", language: "en", text: "On examination: right knee flexion 110 degrees, mild crepitus, unclear patellar grind.", source: "simulated" },
                { id: "seg-r3", idx: 2, startMs: 9200, endMs: 13800, speaker: "clinician", language: "en", text: "Start Quadriceps isometric exercises and Straight leg raise twice daily.", source: "simulated" },
              ]
            : [
                { id: "seg-r1", idx: 0, startMs: 0, endMs: 4100, speaker: "patient", language: "hi", text: "Teen din se sujan aur dard hai, raat ko neend nahi aati.", source: "simulated" },
                { id: "seg-r2", idx: 1, startMs: 4400, endMs: 9000, speaker: "clinician", language: "en", text: "On examination: mild local swelling, unclear exudate noted on margin.", source: "simulated" },
                { id: "seg-r3", idx: 2, startMs: 9400, endMs: 14200, speaker: "clinician", language: "en", text: "Start Amoxicillin 500 mg capsule after food and Paracetamol tablet.", source: "simulated" },
              ],
      },
      // 2: Declined recording consent -> Typed consult
      {
        id: `con-${cfg.key}-typed-01`,
        patientIdx: 2,
        status: "needs_review",
        mode: "typed",
        declinedConsent: true,
        reason: "Recording declined — typed clinical note",
        segments: [
          { id: "seg-t1", idx: 0, startMs: 0, endMs: 0, speaker: "clinician", language: "en", text: "Patient declined audio recording. Typed summary: routine follow-up, symptoms improving.", source: "typed" },
          { id: "seg-t2", idx: 1, startMs: 0, endMs: 0, speaker: "clinician", language: "en", text: "Advised to continue current care and review in 14 days.", source: "typed" },
        ],
      },
      // 3: Amended consult (2 versions)
      {
        id: `con-${cfg.key}-amended-01`,
        patientIdx: 3,
        status: "amended",
        mode: "dictation",
        amended: true,
        reason: "Follow-up visit (Amended v2)",
        segments: [
          { id: "seg-a1", idx: 0, startMs: 0, endMs: 5000, speaker: "clinician", language: "en", text: "Follow-up visit. Patient reports 70% reduction in symptoms after 5 days.", source: "dictation" },
          { id: "seg-a2", idx: 1, startMs: 5200, endMs: 10000, speaker: "clinician", language: "en", text: "Advised continued home care and review after 2 weeks.", source: "dictation" },
        ],
      },
    ];

    for (const fc of featuredConsults) {
      const pMeta = patientMeta[fc.patientIdx];
      const structured = structureTranscript(fc.segments, cfg.specialty, formularyDTO);

      await db.insert(s.consults).values({
        id: fc.id,
        orgId: cfg.id,
        patientId: pMeta.id,
        clinicianId: cfg.primaryClinicianId,
        templateId: `tpl-global-${cfg.specialty}`,
        status: fc.status,
        mode: fc.mode,
        chiefReason: fc.reason,
        queueOrder: 0,
        languagesHeardJson: JSON.stringify(structured.languagesHeard),
        checkedInAt: daysAgo(0, 9, 15),
        startedAt: daysAgo(0, 9, 25),
        endedAt: daysAgo(0, 9, 38),
        signedAt: fc.status === "signed" || fc.status === "amended" ? daysAgo(0, 9, 41) : null,
        documentationSeconds: fc.status === "signed" || fc.status === "amended" ? 165 : null,
      });

      // Consent record
      await db.insert(s.consents).values({
        id: `cns-${fc.id}`,
        orgId: cfg.id,
        patientId: pMeta.id,
        consultId: fc.id,
        type: "recording",
        language: pMeta.lang,
        textVersion: "v1.0",
        method: "tap_on_own_phone",
        given: fc.declinedConsent ? false : true,
        givenAt: fc.declinedConsent ? null : daysAgo(0, 9, 20),
        witnessedBy: cfg.primaryClinicianId,
      });

      // Transcript segments
      for (const seg of fc.segments) {
        await db.insert(s.transcriptSegments).values({
          id: `${fc.id}-${seg.id}`,
          orgId: cfg.id,
          consultId: fc.id,
          idx: seg.idx,
          startMs: seg.startMs,
          endMs: seg.endMs,
          speaker: seg.speaker,
          language: seg.language,
          textEnc: encryptString(seg.text, dek),
          source: seg.source,
        });
      }

      // Note (v1, and v2 if amended)
      const isSigned = fc.status === "signed" || fc.status === "amended";
      await db.insert(s.notes).values({
        id: `note-${fc.id}-v1`,
        orgId: cfg.id,
        consultId: fc.id,
        version: 1,
        status: isSigned ? "signed" : "draft",
        sectionsEnc: encryptJson<NoteSection[]>(structured.sections, dek),
        editCount: isSigned ? 2 : 0,
        signedBy: isSigned ? cfg.primaryClinicianId : null,
        signedAt: isSigned ? daysAgo(0, 9, 41) : null,
      });

      if (fc.amended) {
        await db.insert(s.notes).values({
          id: `note-${fc.id}-v2`,
          orgId: cfg.id,
          consultId: fc.id,
          version: 2,
          status: "signed",
          sectionsEnc: encryptJson<NoteSection[]>(structured.sections, dek),
          editCount: 3,
          signedBy: cfg.primaryClinicianId,
          signedAt: daysAgo(0, 10, 5),
          amendReason: "Added follow-up duration clarification requested by patient.",
        });
      }

      // Prescription (only for prescriber clinics) or Exercise Plan (physio)
      if (cfg.specialty !== "physiotherapy" && structured.prescriptions.length > 0) {
        await db.insert(s.prescriptions).values({
          id: `rx-${fc.id}-v1`,
          orgId: cfg.id,
          consultId: fc.id,
          version: 1,
          status: isSigned ? "signed" : "draft",
          itemsEnc: encryptJson<PrescriptionItem[]>(structured.prescriptions, dek),
          adviceEnc: encryptString("Take medicines after food unless noted. Review if symptoms worsen.", dek),
          allergyOverridesEnc: encryptJson([], dek),
          signedBy: isSigned ? cfg.primaryClinicianId : null,
          signedAt: isSigned ? daysAgo(0, 9, 41) : null,
        });
      } else if (cfg.specialty === "physiotherapy" && structured.exercisePlan.length > 0) {
        await db.insert(s.exercisePlans).values({
          id: `ex-${fc.id}-v1`,
          orgId: cfg.id,
          consultId: fc.id,
          version: 1,
          status: isSigned ? "signed" : "draft",
          itemsEnc: encryptJson<ExercisePlanItem[]>(structured.exercisePlan, dek),
          adviceEnc: encryptString("Stop any exercise that triggers sharp or radiating pain.", dek),
          signedBy: isSigned ? cfg.primaryClinicianId : null,
          signedAt: isSigned ? daysAgo(0, 9, 41) : null,
        });
      }

      // Instructions in patient's language
      const instBlocks: InstructionBlocks = {
        language: pMeta.lang,
        medicineSchedule: structured.prescriptions.map((rx) => ({
          medicine: `${rx.genericName} ${rx.strength} ${rx.form}`.trim(),
          morning: rx.dosePattern.startsWith("1") ? "1" : "0",
          afternoon: rx.dosePattern.split("-")[1] === "1" ? "1" : "0",
          night: rx.dosePattern.endsWith("1") ? "1" : "0",
          timingText: pMeta.lang === "kn" ? "ಊಟದ ನಂತರ" : pMeta.lang === "hi" ? "खाने के बाद" : rx.timing || "After food",
          durationText: rx.duration || "5 days",
          englishRef: `${rx.genericName} ${rx.strength} — ${rx.dosePattern} ${rx.timing} × ${rx.duration}`,
        })),
        advice: [
          {
            text:
              pMeta.lang === "kn"
                ? "24 ಗಂಟೆಗಳ ಕಾಲ ಮೃದುವಾದ ಆಹಾರ ಸೇವಿಸಿ ಮತ್ತು ನಾಳೆಯಿಂದ ಉಗುರುಬೆಚ್ಚಗಿನ ಉಪ್ಪು ನೀರಿನಿಂದ ಬಾಯಿ ಮುಕ್ಕಳಿಸಿ."
                : pMeta.lang === "hi"
                  ? "हल्का भोजन करें और समय पर दवाइयाँ लें।"
                  : "Follow clinic care instructions and rest adequately.",
            englishRef: "Follow clinic care instructions and rest adequately.",
            reviewed: pMeta.lang === "en",
          },
        ],
        warningSigns: [
          {
            text:
              pMeta.lang === "kn"
                ? "ಊತ ಹೆಚ್ಚಾದರೆ ಅಥವಾ ಜ್ವರ ಬಂದರೆ ತಕ್ಷಣ ಕ್ಲಿನಿಕ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ."
                : pMeta.lang === "hi"
                  ? "सूजन बढ़ने या बुखार आने पर तुरंत क्लिनिक से संपर्क करें।"
                  : "Contact the clinic immediately if swelling increases or fever develops.",
            englishRef: "Contact the clinic immediately if swelling increases or fever develops.",
            reviewed: pMeta.lang === "en",
          },
        ],
        freeText: "",
        followUpText: `Review on ${formatYmd(daysAgo(-5))}`,
      };

      await db.insert(s.instructions).values({
        id: `inst-${fc.id}-v1`,
        orgId: cfg.id,
        consultId: fc.id,
        version: 1,
        status: isSigned ? "signed" : "draft",
        language: pMeta.lang,
        blocksEnc: encryptJson(instBlocks, dek),
        signedBy: isSigned ? cfg.primaryClinicianId : null,
        signedAt: isSigned ? daysAgo(0, 9, 41) : null,
      });

      // Dental chart for dental flagship consult
      if (cfg.specialty === "dental" && fc.id.includes("signed")) {
        await db.insert(s.dentalCharts).values({
          id: `dc-${fc.id}`,
          orgId: cfg.id,
          patientId: pMeta.id,
          consultId: fc.id,
          teethEnc: encryptJson(
            {
              "36": { status: "rct", note: "Access opening & pulpectomy done" },
              "46": { status: "filled", note: "Old composite intact" },
            },
            dek
          ),
        });
      }

      // Demo clinical photo swatch for dermatology flagship consult
      if (cfg.specialty === "dermatology" && fc.id.includes("signed")) {
        const swatch = makeDemoSwatchSvg("Bilateral forearms — erythematous plaque (Demo)", "#9C3F24");
        const key = await putEncryptedFile(`private/${cfg.id}/photos/${fc.id}-swatch.svg`, swatch, dek);
        await db.insert(s.photos).values({
          id: `pho-${fc.id}-1`,
          orgId: cfg.id,
          patientId: pMeta.id,
          consultId: fc.id,
          bodySite: "left forearm",
          captionEnc: encryptString("Demo image — annular scaly plaque on flexor forearm", dek),
          filePath: key,
          mimeType: "image/svg+xml",
          consentId: `cns-${fc.id}`,
        });
      }

      // Patient link for signed flagship consult
      if (fc.createPatientLinkToken) {
        await db.insert(s.patientLinks).values({
          id: `plink-${fc.id}`,
          orgId: cfg.id,
          patientId: pMeta.id,
          consultId: fc.id,
          tokenHash: hashToken(fc.createPatientLinkToken),
          demoPlainToken: fc.createPatientLinkToken,
          expiresAt: daysAgo(-30),
          views: 2,
        });
      }

      // Follow-up
      await db.insert(s.followUps).values({
        id: `fu-${fc.id}`,
        orgId: cfg.id,
        patientId: pMeta.id,
        consultId: fc.id,
        dueOn: fc.id.includes("amended") ? formatYmd(daysAgo(2)) : fc.id.includes("signed") ? formatYmd(daysAgo(0)) : formatYmd(daysAgo(-4)),
        reason: fc.id.includes("signed") ? "Post-procedure check" : "Symptom review",
        status: "scheduled",
      });
    }

    // ------------------------------------------------------------------
    // Waiting queue for Today (3 per clinic -> 9 waiting across clinics, ready for simulated consults!)
    // ------------------------------------------------------------------
    const waitingReasons =
      cfg.specialty === "dental"
        ? ["Lower molar pain for 3 days (Kannada-English)", "Scaling and gum bleeding check (Hindi-English)", "Broken upper filling (English)"]
        : cfg.specialty === "dermatology"
          ? ["Acne flare on cheeks (English-Kannada)", "Scalp itching & hair fall (Hindi-English)", "Dry itchy patches on hands (Tamil-English)"]
          : ["Neck stiffness after desk work (Kannada-English)", "Right shoulder pain lifting arm (English)", "Ankle sprain rehab session 2 (Telugu-English)"];

    for (let w = 0; w < 3; w++) {
      const pMeta = patientMeta[5 + w];
      await db.insert(s.consults).values({
        id: `con-${cfg.key}-wait-${w + 1}`,
        orgId: cfg.id,
        patientId: pMeta.id,
        clinicianId: w % 2 === 0 ? cfg.primaryClinicianId : cfg.secondaryClinicianId,
        templateId: `tpl-global-${cfg.specialty}`,
        status: "waiting",
        mode: "ambient",
        chiefReason: waitingReasons[w],
        queueOrder: w + 1,
        languagesHeardJson: JSON.stringify([pMeta.lang]),
        checkedInAt: new Date(Date.now() - (35 - w * 10) * 60_000),
      });
    }

    // ------------------------------------------------------------------
    // 8 weeks of historical signed consults + usage analytics
    // ------------------------------------------------------------------
    const histCount = Math.max(0, cfg.totalConsults - featuredConsults.length - 3);
    const histConsultRows = [];
    const histUsageRows = [];
    for (let h = 0; h < histCount; h++) {
      const daysBack = 1 + (h % 55);
      const cid = `con-${cfg.key}-hist-${String(h + 1).padStart(3, "0")}`;
      const pMeta = patientMeta[h % patientMeta.length];
      const docSec = 95 + ((h * 19) % 190);
      const visitDate = daysAgo(daysBack, 10 + (h % 7), (h * 11) % 55);
      const signedDate = new Date(visitDate.getTime() + (docSec + 600) * 1000);

      histConsultRows.push({
        id: cid,
        orgId: cfg.id,
        patientId: pMeta.id,
        clinicianId: h % 3 === 0 ? cfg.secondaryClinicianId : cfg.primaryClinicianId,
        templateId: `tpl-global-${cfg.specialty}`,
        status: "signed",
        mode: h % 4 === 0 ? "dictation" : "ambient",
        chiefReason:
          cfg.specialty === "dental"
            ? ["Routine scaling", "Composite filling", "Extraction review", "RCT obturation"][h % 4]
            : cfg.specialty === "dermatology"
              ? ["Acne follow-up", "Eczema review", "Tinea follow-up", "Hair fall consult"][h % 4]
              : ["Back pain rehab", "Knee strengthening", "Shoulder ROM session", "Neck mobility"][h % 4],
        queueOrder: 0,
        languagesHeardJson: JSON.stringify([pMeta.lang, "en"]),
        checkedInAt: visitDate,
        startedAt: visitDate,
        endedAt: new Date(visitDate.getTime() + 600_000),
        signedAt: signedDate,
        documentationSeconds: docSec,
      });

      histUsageRows.push({
        id: `use-${cid}`,
        orgId: cfg.id,
        kind: "consult_signed",
        language: pMeta.lang,
        metricValue: docSec,
        occurredAt: signedDate,
      });
    }

    for (let i = 0; i < histConsultRows.length; i += 40) {
      await db.insert(s.consults).values(histConsultRows.slice(i, i + 40));
    }
    for (let i = 0; i < histUsageRows.length; i += 40) {
      await db.insert(s.usageEvents).values(histUsageRows.slice(i, i + 40));
    }

    // Seed simulated ABDM events & outbox messages
    await db.insert(s.abdmEvents).values([
      {
        id: `abdm-${cfg.key}-1`,
        orgId: cfg.id,
        patientId: patientIds[0],
        consultId: `con-${cfg.key}-signed-01`,
        kind: "scan_share",
        payloadJson: JSON.stringify({ token: `DEMO-SS-${cfg.key.toUpperCase()}-101`, status: "checked_in" }),
        status: "simulated_ok",
      },
      {
        id: `abdm-${cfg.key}-2`,
        orgId: cfg.id,
        patientId: patientIds[0],
        consultId: `con-${cfg.key}-signed-01`,
        kind: "fhir_push",
        payloadJson: JSON.stringify({ resourceType: "Bundle", type: "document", profile: "ABDM-OPConsultRecord-Demo" }),
        status: "simulated_ok",
      },
    ]);

    await db.insert(s.outbox).values([
      {
        id: `out-${cfg.key}-1`,
        orgId: cfg.id,
        channel: "whatsapp",
        recipientMasked: "+91 90000 0***1",
        subject: "Signed patient copy",
        bodyPreview: `Your signed visit summary and instructions from ${cfg.name} are ready.`,
        linkUrl: `/p/demo-${cfg.key}-copy-01`,
        status: "simulated_sent",
      },
    ]);

    // Seed notification for clinic owner
    const ownerUser = DEMO_USERS.find((u) => u.orgKey === cfg.key && u.role === "owner");
    if (ownerUser) {
      await db.insert(s.notifications).values({
        id: `notif-${cfg.key}-1`,
        orgId: cfg.id,
        userId: ownerUser.id,
        title: "Draft awaiting review",
        body: "1 consult has Not heard items or an allergy alert to review before signing.",
        href: `/app/consults/con-${cfg.key}-review-01`,
      });
    }
  }

  // Record a seed job run
  await db.insert(s.jobRuns).values({
    id: `job-seed-${crypto.randomUUID().slice(0, 8)}`,
    jobName: "demo_seed",
    status: "succeeded",
    processedCount: clinicConfigs.length,
    summary: `Seeded ${clinicConfigs.length} demo clinic(s) deterministically.`,
    finishedAt: new Date(),
  });
}

// Run when invoked directly via `npm run seed`
const isDirect = process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js");
if (isDirect) {
  seedDemoOrganizations()
    .then(() => {
      console.log("Lipi seed completed successfully.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Lipi seed failed:", err);
      process.exit(1);
    });
}
