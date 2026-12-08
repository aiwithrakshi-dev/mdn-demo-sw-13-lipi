# Lipi Test Report

- **Date:** 2026-12-03
- **Command:** `pnpm check && pnpm test && pnpm run lint:design`
- **TypeScript (`tsc --noEmit`):** PASS (0 errors)
- **Design Lint (`npm run lint:design`):** PASS (zero colour literals outside `tokens.css` and `sceneColors.ts`)
- **Automated Test Suite (`vitest` + `supertest`):** **8/8 tests passed (2/2 files)**

## Test Coverage Summary

1. **`server/tests/structuring.test.ts` (4 tests — PASS)**
   - Deterministic 5-language structuring engine across **210 multilingual clinical sentences** (Kannada, Hindi, Tamil, Telugu, English & code-mixed) verifying evidence segment linking (`evidenceSegmentIds.length > 0` for all `heard` items).
   - Cross-reactive allergy detection (`Penicillin` allergy flagging `Amoxicillin` prescription) blocking signing until explicitly overridden with a clinical reason.
   - `Not heard` sign-readiness blocker preventing sign-off when any item remains unresolved.
   - LLM polish guard (`verifyLlmPolishGuard`) rejecting fabricated numbers or altered doses.

2. **`server/tests/securityAndApi.test.ts` (4 tests — PASS)**
   - Per-organization AES-256-GCM DEK wrapping/unwrapping and raw database row inspection confirming `patients.name_enc` and `patients.phone_enc` store `v1:` ciphertext rather than plaintext PHI.
   - Strict multi-tenant isolation: Smile Studio Dental (`owner@smilestudio.demo`) receives HTTP `404` when attempting to read a Twacha Skin (`owner@twacha.demo`) patient record.
   - Role-based access control (RBAC):
     - Front desk (`frontdesk@smilestudio.demo`) receives `403` when attempting to sign a consult.
     - Physiotherapist (`therapist@chalana.demo`, `canPrescribe=false`) receives `403` when attempting to create/edit a prescription.
     - Platform Admin (`admin@lipi.demo`) receives `200` on zero-PHI `/api/v1/admin/overview` and `403` on `/api/v1/patients`.
   - Clinical safety on sharing & patient copy:
     - Unsigned draft consults return `400 DRAFT_CANNOT_SHARE` on `POST /api/v1/consults/:id/share`.
     - Signed consults generate a phone-verified `/p/:token` link returning `403` on mismatched last-4 phone digits and `200` with signed documents on matching digits.
