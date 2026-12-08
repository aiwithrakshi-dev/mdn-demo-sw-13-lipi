# Lipi

**MDN-DEMO-SW-13** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-13 |
| Live demo | https://lipi-mgnfysqc.manus.space/ |
| Prompt | https://drive.google.com/file/d/18i0c84Be3AqeGa9RXjuM-_5UaVNt5gIq/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/1ouJIFmLB1vuM6fpvYbqdLloNwOT8tzJN/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

# Lipi (ಲಿಪಿ / लिपि)

**Local-language clinical scribe for Indian specialty clinics** (Dental, Dermatology, Physiotherapy, General OPD) supporting **Kannada, Hindi, Tamil, Telugu, and English**.

## Demo Accounts (Password: `Demo@12345`)

| Account | Email | Clinic | Role |
|---|---|---|---|
| Dr. Meera Kulkarni | `owner@smilestudio.demo` | Smile Studio Dental | Owner · Dentist (Prescriber) |
| Dr. Karthik Shetty | `dentist@smilestudio.demo` | Smile Studio Dental | Dentist (Prescriber) |
| Rekha Nair | `frontdesk@smilestudio.demo` | Smile Studio Dental | Front desk (Cannot sign) |
| Dr. Priya Iyer | `owner@twacha.demo` | Twacha Skin | Owner · Dermatologist |
| Dr. Arjun Reddy | `owner@chalana.demo` | Chalana Physio | Owner · Physiotherapist |
| Kavya Rao | `therapist@chalana.demo` | Chalana Physio | Physiotherapist (Non-prescriber) |
| Platform Admin | `admin@lipi.demo` | Lipi Platform | Platform Admin (Zero PHI) |

## Commands

```bash
pnpm dev             # Start development server on port 3000
pnpm build           # Build production client & server bundles
pnpm db:push         # Push Drizzle schema to MySQL
pnpm seed            # Seed 3 demo clinics, 7 accounts, 60 encrypted patients, 350 consults
pnpm check           # TypeScript type check
pnpm run lint:design # Verify Clean Notebook design token discipline
pnpm test            # Run Vitest + Supertest suite (210+ multilingual sentences, RBAC, encryption)
npx tsx scripts/ui-audit.ts     # Run 18-screen Playwright UI audit
npx tsx scripts/click-audit.ts  # Run 9-step Playwright E2E feature execution audit
```

## Documentation & Audit Reports

- [Design System](DESIGN.md)
- [Test Report](docs/TEST_REPORT.md)
- [UI Audit Report](docs/UI_AUDIT_REPORT.md)
- [Feature Audit Report](docs/FEATURE_AUDIT_REPORT.md)
- [Acceptance Checklist](docs/ACCEPTANCE.md)
