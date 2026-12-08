# Lipi (ಲಿಪಿ / लिपि) — Acceptance Checklist

All core clinical safety, security, design system, and functional requirements from the Master Specification have been verified:

- [x] **No external DB / no billing:** Uses Manus-managed MySQL exclusively (`drizzle/schema.ts`, 35 tables); zero payment/subscription code; usage labelled "Demo plan, no billing".
- [x] **Offline & keyless operation:** Works out-of-the-box with browser `SpeechRecognition`, built-in simulated multilingual consults, deterministic 5-language structuring engine (`kn`, `hi`, `ta`, `te`, `en`), and simulated ABDM/WhatsApp/SMS outbox.
- [x] **Hard clinical safety boundaries:** Never diagnoses, suggests treatment, or chooses doses; every structured item links to spoken evidence or was typed; `Not heard` and unacknowledged allergy conflicts block signing; only the treating clinician signs; only prescribers (`canPrescribe`) create prescriptions; signed documents are immutable with versioned amendments; drafts carry "DRAFT, NOT VALID" banner and cannot be shared.
- [x] **Encryption & multi-tenant privacy:** Per-clinic AES-256-GCM DEK encryption for patient identifiers, notes, transcripts, photos, and audio; strict `org_id` isolation verified by Supertest; Platform Admin console exposes zero PHI; `/p/:token` requires last 4 phone digits and exposes signed documents only.
- [x] **Clean Notebook design system:** Zero colour literals outside `tokens.css` and `sceneColors.ts` (`pnpm run lint:design` PASS), Light & Dark themes, margin-rule motif on clinical documents only, R3F 3D scene on landing/auth/onboarding with fallback, GSAP motion with `prefers-reduced-motion`.
- [x] **Automated QA:** `pnpm check` (0 errors), `pnpm test` (8/8 PASS including 210+ multilingual sentences), `scripts/ui-audit.ts` (18/18 PASS), `scripts/click-audit.ts` (9/9 PASS).
