import {
  boolean,
  index,
  int,
  longtext,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

// ============================================================================
// 1. IDENTITY & TENANCY
// ============================================================================

export const users = mysqlTable(
  "users",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    email: varchar("email", { length: 320 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    platformRole: varchar("platform_role", { length: 32 }).default("user").notNull(), // 'user' | 'platform_admin'
    locale: varchar("locale", { length: 10 }).default("en").notNull(),
    theme: varchar("theme", { length: 16 }).default("light").notNull(),
    failedLogins: int("failed_logins").default(0).notNull(),
    lockedUntil: timestamp("locked_until"),
    lastSignedIn: timestamp("last_signed_in"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email)]
);

export const sessions = mysqlTable(
  "sessions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    activeOrgId: varchar("active_org_id", { length: 36 }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    ip: varchar("ip", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    lastActiveAt: timestamp("last_active_at").defaultNow().notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_uq").on(t.tokenHash),
    index("sessions_user_idx").on(t.userId),
  ]
);

export const organizations = mysqlTable("organizations", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  specialty: varchar("specialty", { length: 32 }).notNull(), // dental | dermatology | physiotherapy | general_opd
  address: text("address").notNull(),
  pinCode: varchar("pin_code", { length: 16 }).notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  logoUrl: text("logo_url"),
  letterheadJson: text("letterhead_json"),
  hfrId: varchar("hfr_id", { length: 64 }),
  languagesJson: text("languages_json").notNull(), // JSON array of LanguageCode
  consentTextsJson: longtext("consent_texts_json"),
  audioRetentionDays: int("audio_retention_days").default(7).notNull(),
  isDemo: boolean("is_demo").default(false).notNull(),
  onboardingCompleted: boolean("onboarding_completed").default(true).notNull(),
  wrappedDek: text("wrapped_dek").notNull(), // AES-256-GCM wrapped per-org DEK
  keyVersion: int("key_version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const memberships = mysqlTable(
  "memberships",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    role: varchar("role", { length: 32 }).notNull(), // owner | prescriber | therapist | front_desk
    status: varchar("status", { length: 24 }).default("active").notNull(), // active | suspended
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    uniqueIndex("memberships_org_user_uq").on(t.orgId, t.userId),
    index("memberships_org_idx").on(t.orgId),
    index("memberships_user_idx").on(t.userId),
  ]
);

export const clinicians = mysqlTable(
  "clinicians",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    displayName: varchar("display_name", { length: 160 }).notNull(),
    profession: varchar("profession", { length: 32 }).notNull(), // doctor | dentist | physiotherapist
    qualifications: varchar("qualifications", { length: 160 }).notNull(),
    council: varchar("council", { length: 160 }).notNull(),
    registrationNo: varchar("registration_no", { length: 80 }).notNull(),
    hprId: varchar("hpr_id", { length: 64 }),
    emergencyPhone: varchar("emergency_phone", { length: 32 }),
    signatureSvg: text("signature_svg"),
    canPrescribe: boolean("can_prescribe").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("clinicians_org_idx").on(t.orgId),
    index("clinicians_user_idx").on(t.userId),
  ]
);

export const invites = mysqlTable(
  "invites",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    email: varchar("email", { length: 320 }).notNull(),
    role: varchar("role", { length: 32 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    invitedBy: varchar("invited_by", { length: 36 }).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("invites_token_uq").on(t.tokenHash),
    index("invites_org_idx").on(t.orgId),
  ]
);

export const passwordResets = mysqlTable(
  "password_resets",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("password_resets_token_uq").on(t.tokenHash)]
);

// ============================================================================
// 2. PATIENTS & CONSENTS
// ============================================================================

export const patients = mysqlTable(
  "patients",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientCode: varchar("patient_code", { length: 32 }).notNull(),
    nameEnc: text("name_enc").notNull(),
    phoneEnc: text("phone_enc").notNull(),
    phoneHash: varchar("phone_hash", { length: 64 }).notNull(),
    phoneLast4: varchar("phone_last4", { length: 4 }).notNull(),
    ageEnc: text("age_enc").notNull(),
    sex: varchar("sex", { length: 16 }).notNull(), // F | M | Other
    preferredLanguage: varchar("preferred_language", { length: 10 }).default("en").notNull(),
    addressEnc: text("address_enc"),
    abhaNumberEnc: text("abha_number_enc"),
    allergiesEnc: longtext("allergies_enc"), // encrypted JSON array of { substance, reaction, severity, recordedAt }
    conditionsNotedEnc: longtext("conditions_noted_enc"), // encrypted JSON array of strings
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("patients_org_idx").on(t.orgId),
    index("patients_org_phone_hash_idx").on(t.orgId, t.phoneHash),
  ]
);

export const consents = mysqlTable(
  "consents",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientId: varchar("patient_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }),
    type: varchar("type", { length: 24 }).notNull(), // recording | photos | sharing | abdm
    language: varchar("language", { length: 10 }).notNull(),
    textVersion: varchar("text_version", { length: 32 }).default("v1.0").notNull(),
    method: varchar("method", { length: 40 }).notNull(), // tap_on_own_phone | verbal_witnessed_by_clinician
    tokenHash: varchar("token_hash", { length: 64 }),
    given: boolean("given"),
    givenAt: timestamp("given_at"),
    withdrawnAt: timestamp("withdrawn_at"),
    witnessedBy: varchar("witnessed_by", { length: 36 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("consents_org_idx").on(t.orgId),
    index("consents_consult_idx").on(t.consultId),
    index("consents_token_idx").on(t.tokenHash),
  ]
);

// ============================================================================
// 3. CONSULTS, RECORDINGS & TRANSCRIPTS
// ============================================================================

export const consults = mysqlTable(
  "consults",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientId: varchar("patient_id", { length: 36 }).notNull(),
    clinicianId: varchar("clinician_id", { length: 36 }).notNull(),
    templateId: varchar("template_id", { length: 36 }),
    status: varchar("status", { length: 24 }).default("waiting").notNull(), // waiting | in_consult | drafting | needs_review | signed | amended
    mode: varchar("mode", { length: 24 }).default("ambient").notNull(), // ambient | dictation | typed | simulated
    chiefReason: varchar("chief_reason", { length: 240 }),
    queueOrder: int("queue_order").default(0).notNull(),
    languagesHeardJson: text("languages_heard_json"),
    checkedInAt: timestamp("checked_in_at").defaultNow().notNull(),
    startedAt: timestamp("started_at"),
    endedAt: timestamp("ended_at"),
    signedAt: timestamp("signed_at"),
    documentationSeconds: int("documentation_seconds"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("consults_org_idx").on(t.orgId),
    index("consults_org_status_idx").on(t.orgId, t.status),
    index("consults_patient_idx").on(t.patientId),
  ]
);

export const recordings = mysqlTable(
  "recordings",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    audioPath: text("audio_path"),
    chunkCount: int("chunk_count").default(0).notNull(),
    seconds: int("seconds").default(0).notNull(),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("recordings_org_idx").on(t.orgId),
    index("recordings_consult_idx").on(t.consultId),
  ]
);

export const transcriptSegments = mysqlTable(
  "transcript_segments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    idx: int("idx").notNull(),
    startMs: int("start_ms").default(0).notNull(),
    endMs: int("end_ms").default(0).notNull(),
    speaker: varchar("speaker", { length: 24 }).notNull(), // clinician | patient
    language: varchar("language", { length: 10 }).default("en").notNull(),
    textEnc: text("text_enc").notNull(),
    source: varchar("source", { length: 24 }).default("speech").notNull(), // speech | dictation | typed | simulated | edited
    revision: int("revision").default(1).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    index("transcript_org_consult_idx").on(t.orgId, t.consultId),
  ]
);

// ============================================================================
// 4. VERSIONED CLINICAL DOCUMENTS
// ============================================================================

export const notes = mysqlTable(
  "notes",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    version: int("version").default(1).notNull(),
    status: varchar("status", { length: 16 }).default("draft").notNull(), // draft | signed
    sectionsEnc: longtext("sections_enc").notNull(),
    editCount: int("edit_count").default(0).notNull(),
    signedBy: varchar("signed_by", { length: 36 }),
    signedAt: timestamp("signed_at"),
    amendReason: text("amend_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("notes_org_consult_idx").on(t.orgId, t.consultId)]
);

export const prescriptions = mysqlTable(
  "prescriptions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    version: int("version").default(1).notNull(),
    status: varchar("status", { length: 16 }).default("draft").notNull(), // draft | signed
    itemsEnc: longtext("items_enc").notNull(),
    adviceEnc: text("advice_enc"),
    allergyOverridesEnc: text("allergy_overrides_enc"),
    signedBy: varchar("signed_by", { length: 36 }),
    signedAt: timestamp("signed_at"),
    amendReason: text("amend_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("rx_org_consult_idx").on(t.orgId, t.consultId)]
);

export const exercisePlans = mysqlTable(
  "exercise_plans",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    version: int("version").default(1).notNull(),
    status: varchar("status", { length: 16 }).default("draft").notNull(),
    itemsEnc: longtext("items_enc").notNull(),
    adviceEnc: text("advice_enc"),
    signedBy: varchar("signed_by", { length: 36 }),
    signedAt: timestamp("signed_at"),
    amendReason: text("amend_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("ex_org_consult_idx").on(t.orgId, t.consultId)]
);

export const instructions = mysqlTable(
  "instructions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    version: int("version").default(1).notNull(),
    status: varchar("status", { length: 16 }).default("draft").notNull(),
    language: varchar("language", { length: 10 }).default("en").notNull(),
    blocksEnc: longtext("blocks_enc").notNull(),
    signedBy: varchar("signed_by", { length: 36 }),
    signedAt: timestamp("signed_at"),
    amendReason: text("amend_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("inst_org_consult_idx").on(t.orgId, t.consultId)]
);

export const documentsRendered = mysqlTable(
  "documents_rendered",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    kind: varchar("kind", { length: 32 }).notNull(), // note | prescription | exercise_plan | instructions
    format: varchar("format", { length: 8 }).notNull(), // A4 | A5
    version: int("version").default(1).notNull(),
    isDraft: boolean("is_draft").default(false).notNull(),
    pdfPath: text("pdf_path").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("docs_org_consult_idx").on(t.orgId, t.consultId)]
);

export const dentalCharts = mysqlTable(
  "dental_charts",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientId: varchar("patient_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    teethEnc: longtext("teeth_enc").notNull(), // JSON map of FDI tooth -> { status, note }
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("dental_org_consult_idx").on(t.orgId, t.consultId)]
);

export const photos = mysqlTable(
  "photos",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientId: varchar("patient_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    bodySite: varchar("body_site", { length: 80 }).notNull(),
    captionEnc: text("caption_enc"),
    filePath: text("file_path").notNull(),
    mimeType: varchar("mime_type", { length: 64 }).default("image/svg+xml").notNull(),
    consentId: varchar("consent_id", { length: 36 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("photos_org_consult_idx").on(t.orgId, t.consultId)]
);

export const followUps = mysqlTable(
  "follow_ups",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientId: varchar("patient_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    dueOn: varchar("due_on", { length: 16 }).notNull(), // YYYY-MM-DD
    reason: varchar("reason", { length: 240 }).notNull(),
    status: varchar("status", { length: 24 }).default("scheduled").notNull(), // scheduled | reminded | completed | cancelled
    remindedAt: timestamp("reminded_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("followups_org_due_idx").on(t.orgId, t.dueOn)]
);

export const patientLinks = mysqlTable(
  "patient_links",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientId: varchar("patient_id", { length: 36 }).notNull(),
    consultId: varchar("consult_id", { length: 36 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    demoPlainToken: varchar("demo_plain_token", { length: 96 }), // stored only for seeded demo links so clinicians can open them
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    views: int("views").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [
    uniqueIndex("patient_links_token_uq").on(t.tokenHash),
    index("patient_links_org_idx").on(t.orgId),
  ]
);

// ============================================================================
// 5. KNOWLEDGE (TEMPLATES, LEXICON, FORMULARY, RX SETS, PHRASES)
// ============================================================================

export const templates = mysqlTable(
  "templates",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }), // null = global default
    name: varchar("name", { length: 160 }).notNull(),
    specialty: varchar("specialty", { length: 32 }).notNull(),
    sectionsJson: longtext("sections_json").notNull(),
    quickPicksJson: longtext("quick_picks_json").notNull(),
    defaultAdviceJson: text("default_advice_json"),
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("templates_org_spec_idx").on(t.orgId, t.specialty)]
);

export const lexiconEntries = mysqlTable(
  "lexicon_entries",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }), // null = global
    term: varchar("term", { length: 160 }).notNull(),
    language: varchar("language", { length: 10 }).notNull(),
    script: varchar("script", { length: 24 }).default("native").notNull(), // native | romanised
    variantsJson: text("variants_json").notNull(),
    canonical: varchar("canonical", { length: 160 }).notNull(),
    category: varchar("category", { length: 40 }).notNull(), // duration | symptom | timing | anatomy | tooth | medicine | advice | number
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("lexicon_org_lang_idx").on(t.orgId, t.language)]
);

export const formulary = mysqlTable(
  "formulary",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }), // null = global sample
    genericName: varchar("generic_name", { length: 160 }).notNull(),
    formsStrengthsJson: text("forms_strengths_json").notNull(),
    brandAliasesJson: text("brand_aliases_json").notNull(),
    drugClass: varchar("drug_class", { length: 80 }).notNull(),
    isSample: boolean("is_sample").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("formulary_org_idx").on(t.orgId)]
);

export const rxSets = mysqlTable(
  "rx_sets",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    clinicianId: varchar("clinician_id", { length: 36 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    itemsJson: longtext("items_json").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("rx_sets_org_clin_idx").on(t.orgId, t.clinicianId)]
);

export const phraseLibrary = mysqlTable(
  "phrase_library",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }),
    phraseKey: varchar("phrase_key", { length: 80 }).notNull(),
    category: varchar("category", { length: 32 }).default("advice").notNull(), // timing | advice | warning | dental | dermatology | physiotherapy
    language: varchar("language", { length: 10 }).notNull(),
    text: text("text").notNull(),
    englishRef: text("english_ref").notNull(),
    reviewed: boolean("reviewed").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("phrases_key_lang_idx").on(t.phraseKey, t.language)]
);

// ============================================================================
// 6. SYSTEM, INTEGRATIONS, AUDIT & JOBS
// ============================================================================

export const integrations = mysqlTable(
  "integrations",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    provider: varchar("provider", { length: 32 }).notNull(), // abdm | whatsapp | sms
    mode: varchar("mode", { length: 24 }).default("simulated").notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    configJson: text("config_json"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("integrations_org_idx").on(t.orgId)]
);

export const abdmEvents = mysqlTable(
  "abdm_events",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientId: varchar("patient_id", { length: 36 }),
    consultId: varchar("consult_id", { length: 36 }),
    kind: varchar("kind", { length: 40 }).notNull(), // scan_share | abha_link | care_context | fhir_push
    payloadJson: longtext("payload_json").notNull(),
    status: varchar("status", { length: 24 }).default("simulated_ok").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("abdm_org_idx").on(t.orgId)]
);

export const outbox = mysqlTable(
  "outbox",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }),
    channel: varchar("channel", { length: 24 }).notNull(), // whatsapp | sms | email
    recipientMasked: varchar("recipient_masked", { length: 120 }).notNull(),
    subject: varchar("subject", { length: 200 }),
    bodyPreview: text("body_preview").notNull(),
    linkUrl: text("link_url"),
    status: varchar("status", { length: 24 }).default("simulated_sent").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("outbox_org_idx").on(t.orgId)]
);

export const dataRequests = mysqlTable(
  "data_requests",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    patientId: varchar("patient_id", { length: 36 }).notNull(),
    requestedBy: varchar("requested_by", { length: 36 }).notNull(),
    type: varchar("type", { length: 24 }).notNull(), // export | delete
    status: varchar("status", { length: 24 }).default("completed").notNull(), // pending | completed
    notes: text("notes"),
    dueAt: timestamp("due_at").notNull(),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [index("data_req_org_idx").on(t.orgId)]
);

export const usageEvents = mysqlTable(
  "usage_events",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    kind: varchar("kind", { length: 40 }).notNull(), // consult_signed | note_drafted | pdf_rendered
    language: varchar("language", { length: 10 }),
    metricValue: int("metric_value").default(1).notNull(),
    occurredAt: timestamp("occurred_at").defaultNow().notNull(),
  },
  (t) => [index("usage_org_idx").on(t.orgId)]
);

export const notifications = mysqlTable(
  "notifications",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    body: text("body").notNull(),
    href: varchar("href", { length: 240 }),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("notif_org_user_idx").on(t.orgId, t.userId)]
);

export const accessLog = mysqlTable(
  "access_log",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).notNull(),
    userId: varchar("user_id", { length: 36 }),
    patientId: varchar("patient_id", { length: 36 }).notNull(),
    action: varchar("action", { length: 64 }).notNull(), // view_patient | view_consult | download_pdf | patient_link_open
    ip: varchar("ip", { length: 64 }),
    at: timestamp("at").defaultNow().notNull(),
  },
  (t) => [index("access_org_idx").on(t.orgId)]
);

export const auditLog = mysqlTable(
  "audit_log",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }),
    userId: varchar("user_id", { length: 36 }),
    action: varchar("action", { length: 64 }).notNull(),
    entityType: varchar("entity_type", { length: 48 }).notNull(),
    entityId: varchar("entity_id", { length: 36 }),
    metaJson: text("meta_json"), // strictly non-PHI metadata
    ip: varchar("ip", { length: 64 }),
    at: timestamp("at").defaultNow().notNull(),
  },
  (t) => [index("audit_org_idx").on(t.orgId)]
);

export const jobRuns = mysqlTable("job_runs", {
  id: varchar("id", { length: 36 }).primaryKey(),
  jobName: varchar("job_name", { length: 64 }).notNull(),
  status: varchar("status", { length: 24 }).notNull(), // running | succeeded | failed
  processedCount: int("processed_count").default(0).notNull(),
  summary: text("summary"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
});
