# DESIGN.md — Lipi ("Clean notebook") Design System

This document is the single source of truth for every colour, font, spacing value, shadow, component, motion timing, and 3D scene in **Lipi (ಲಿಪಿ / लिपि)**.

## 1. Aesthetic & Philosophy: "Clean notebook"

A calm, warm clinic desk: soft paper, dark ink, one clay colour for action, and the margin rule of an Indian school notebook down every clinical document. Everything important is large, high-contrast, and one tap away — careful and humane.

- **No** gradients on surfaces, glassmorphism, neon, purple, emoji icons, stock photos of doctors or patients, medical imagery in marketing, or decorative `01/02/03` markers.
- **Signature motif:** A `2px` `--primary` vertical rule `24px` in from the left edge of every clinical document (note, prescription, instructions, patient copy, print). Nowhere else receives decorative shapes.

## 2. Colour Tokens & WCAG 2.2 AA Contrast Ratios

| Token | Light | Dark | Use | Light Contrast (vs `--surface`) | Dark Contrast (vs `--surface`) |
|---|---|---|---|---|---|
| `--paper` | `#FBF8F4` | `#121010` | App background | — | — |
| `--surface` | `#FFFFFF` | `#1A1716` | Cards, documents, panels | — | — |
| `--surface-2` | `#F3EEE7` | `#231F1D` | Hover, headers, inputs at rest | — | — |
| `--line` | `#E6DFD5` | `#332D2A` | Hairlines | — | — |
| `--ink` | `#1E1B18` | `#EFEBE6` | Primary text | **17.1:1** (AAA) | **15.0:1** (AAA) |
| `--ink-2` | `#625A52` | `#ADA49B` | Secondary text, labels | **6.8:1** (AA+) | **7.1:1** (AA+) |
| `--primary` | `#9C3F24` | `#F0A083` | Primary buttons, links, focus ring, margin rule | **6.6:1** (AA+) | **8.4:1** (AAA) |
| `--on-primary` | `#FFFFFF` | `#2A0E05` | Text on primary | **6.6:1** (on `#9C3F24`) | **8.4:1** (on `#F0A083`) |
| `--signed` | `#2F6B3F` | `#7BCB8E` | Signed, sent, done | **6.3:1** (AA+) | **9.4:1** (AAA) |
| `--draft` | `#8A5A00` | `#E8B25A` | Draft, needs review | **5.9:1** (AA+) | **9.5:1** (AAA) |
| `--confirm` | `#2C5C8A` | `#8DB8E6` | Not heard items needing confirmation | **6.9:1** (AA+) | **8.6:1** (AAA) |
| `--alert` | `#A61B1B` | `#FF8A80` | Recording dot, allergy alerts, errors, destructive | **7.3:1** (AAA) | **7.6:1** (AAA) |
| `--evidence` | `#FFF1C2` | `#3A3115` | Transcript highlight for selected evidence | **15.1:1** (ink on highlight) | **11.4:1** (ink on highlight) |

### Colour Rules
- Every status indicator displays both its word and icon — never colour alone.
- `--alert` is strictly reserved for recording indicators, allergy alerts, validation/system errors, and destructive actions.
- Chart series order: `--primary`, `--signed`, `--confirm`, `--ink-2`.

## 3. Typography

- **UI Sans:** `Source Sans 3` (400, 500, 600, 700)
- **Clinical Document Serif:** `Source Serif 4` (400, 600)
- **Monospace (IDs, registration numbers):** `Source Code Pro` (400, 500)
- **Indic Scripts:** `Noto Sans Kannada`, `Noto Serif Kannada`, `Noto Sans Devanagari`, `Noto Serif Devanagari`, `Noto Sans Tamil`, `Noto Serif Tamil`, `Noto Sans Telugu`, `Noto Serif Telugu`.

| Token | Size / Line Height | Weight | Use |
|---|---|---|---|
| `display` | `clamp(40px, 5vw, 56px)` / `1.07` | 700 | Landing hero only |
| `h1` | `28px` / `34px` | 700 | Page titles |
| `h2` | `21px` / `28px` | 600 | Section titles, note section headings |
| `h3` | `17px` / `24px` | 600 | Card titles |
| `body` | `15px` / `24px` | 400 | Default text |
| `doc` | `16px` / `26px` (serif) | 400 | Clinical documents on screen |
| `transcript` | `16px` / `26px` (Indic: `17px` / `30px`) | 400 | Transcripts |
| `body-sm` | `13px` / `20px` | 400 | Tables, metadata |
| `label` | `12px` / `16px` | 500 | Labels, pills (sentence case) |
| `timer` | `32px` / `36px` (tabular-nums) | 600 | Recording timer |
| `mono` | `13px` / `20px` | 400 | IDs, registration numbers |

### Clinical Text Formatting
- Generic drug names in ALL CAPS on prescriptions: `AMOXICILLIN 500 mg capsule`
- Dose patterns: `1-0-1 after food × 5 days` (written in words on patient instructions)
- Ages: `34 y`; Dates: `3 Dec 2026`; Sentence case elsewhere.

## 4. Spacing, Layout, Shape & Depth

- **Spacing tokens (4 px base):** `4, 8, 12, 16, 20, 24, 32, 40, 56, 80` px.
- **Page padding:** `24px` desktop, `16px` phone; `24px` header-to-content; `32px` between sections; `16px` inside cards; `8px` between icon and label.
- **Grid:** 12-column grid, `24px` gutters (`16px` phones), `1280px` max width. Consult workspace is two-pane (transcript left, document right) on desktop and tabbed on phones. Clinical documents max width `72ch`.
- **Control heights:** `32px` (sm), `40px` (md/default), `48px` (lg); recorder primary button `72px`; phone touch targets >= `44 × 44px`.
- **Radii:** `6px` (`--radius-sm` inputs/pills), `10px` (`--radius-md` buttons/cards), `16px` (`--radius-lg` dialogs/sheets/recorder).
- **Shadows (from `beautiful-shadows`):** `--shadow-1` (popovers), `--shadow-2` (dialogs), `--shadow-lift` (elevated/moved items).

## 5. Motion System (GSAP 3 + `@gsap/react`)

Tokens in `client/src/motion/tokens.ts`:
- `dur.xs = 0.12`, `dur.sm = 0.2`, `dur.md = 0.32`, `dur.lg = 0.5`, `dur.hero = 1.0` (landing only)
- `ease.enter = "power2.out"`, `ease.exit = "power2.in"`, `ease.emphasis = "expo.out"`
- `stagger = 0.04` (max 12 items), `distance = 8` px.
- Signature moments: (1) Flip sorting on consult end, (2) ScrollTo + evidence highlight sweep, (3) DrawSVG signature stroke & watermark fade on sign, (4) Blocked sign pulse & scroll to first Not heard item.
- `prefers-reduced-motion: reduce` disables transitions via `gsap.matchMedia()`.

## 6. 3D System (React Three Fiber)

Allowed **only** on: (1) Landing page hero, (2) Sign-in / Sign-up side panel, (3) Onboarding completion screen. Never inside clinical screens.
- Scene: **"Many languages, one clear page"** — four muted procedural ribbons weaving into one crisp paper sheet with a `--primary` clay margin rule.
- Lazy-loaded, `<Canvas dpr={[1, 1.5]} frameloop="demand">`, automatic static fallback when WebGL is unavailable, `prefers-reduced-motion: reduce`, Save-Data, or `deviceMemory <= 4`.
