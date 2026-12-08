import { chromium } from "playwright";
import type {
  AllergyEntry,
  ExercisePlanItem,
  InstructionBlocks,
  NoteSection,
  PrescriptionItem,
} from "../../shared/schemas";

export interface PrintableDocContext {
  kind: "note" | "prescription" | "exercise_plan" | "instructions";
  format: "A4" | "A5";
  isDraft: boolean;
  version: number;
  amendReason?: string | null;
  signedAt?: string | null;
  org: {
    name: string;
    specialty: string;
    address: string;
    pinCode: string;
    phone: string;
    tagline?: string;
    timings?: string;
  };
  clinician: {
    displayName: string;
    profession: string;
    qualifications: string;
    council: string;
    registrationNo: string;
    emergencyPhone?: string | null;
  };
  patient: {
    name: string;
    age: string;
    sex: string;
    patientCode: string;
    allergies: AllergyEntry[];
  };
  visitDate: string;
  sections?: NoteSection[];
  rxItems?: PrescriptionItem[];
  rxAdvice?: string;
  exerciseItems?: ExercisePlanItem[];
  exerciseAdvice?: string;
  instructions?: InstructionBlocks;
}

function esc(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildDocumentHtml(ctx: PrintableDocContext): string {
  const allergyText =
    ctx.patient.allergies.length > 0
      ? ctx.patient.allergies.map((a) => `${a.substance} (${a.severity})`).join(", ")
      : "None reported";

  let bodyHtml = "";

  if (ctx.kind === "note" && ctx.sections) {
    bodyHtml = ctx.sections
      .filter((sec) => sec.items.length > 0)
      .map(
        (sec) => `
        <section class="sec">
          <h3>${esc(sec.title)}</h3>
          <ul>
            ${sec.items.map((it) => `<li>${esc(it.text)}</li>`).join("")}
          </ul>
        </section>`
      )
      .join("");
  } else if (ctx.kind === "prescription" && ctx.rxItems) {
    bodyHtml = `
      <div class="rx-symbol">Rx</div>
      <table class="rx-table">
        <thead>
          <tr>
            <th>Medicine (Generic)</th>
            <th>Dose</th>
            <th>Timing</th>
            <th>Duration</th>
            <th>Qty</th>
          </tr>
        </thead>
        <tbody>
          ${ctx.rxItems
            .map(
              (rx) => `
            <tr class="rx-row">
              <td>
                <strong>${esc(rx.genericName.toUpperCase())}</strong> ${esc(rx.strength)} ${esc(rx.form)}
                ${rx.brandName ? `<div class="muted">(${esc(rx.brandName)})</div>` : ""}
              </td>
              <td>${esc(rx.dosePattern)}</td>
              <td>${esc(rx.timing)}</td>
              <td>${esc(rx.duration)}</td>
              <td>${esc(rx.quantity)}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
      ${ctx.rxAdvice ? `<div class="sec"><h3>Advice</h3><p>${esc(ctx.rxAdvice)}</p></div>` : ""}
    `;
  } else if (ctx.kind === "exercise_plan" && ctx.exerciseItems) {
    bodyHtml = `
      <h2 class="doc-heading">Home Exercise Plan</h2>
      <table class="rx-table">
        <thead>
          <tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Hold</th><th>Frequency</th></tr>
        </thead>
        <tbody>
          ${ctx.exerciseItems
            .map(
              (ex) => `
            <tr class="rx-row">
              <td><strong>${esc(ex.name)}</strong>${ex.notes ? `<div class="muted">${esc(ex.notes)}</div>` : ""}</td>
              <td>${esc(ex.sets)}</td>
              <td>${esc(ex.reps)}</td>
              <td>${esc(ex.hold)}</td>
              <td>${esc(ex.frequency)}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
      ${ctx.exerciseAdvice ? `<div class="sec"><h3>Precautions</h3><p>${esc(ctx.exerciseAdvice)}</p></div>` : ""}
    `;
  } else if (ctx.kind === "instructions" && ctx.instructions) {
    const inst = ctx.instructions;
    bodyHtml = `
      <h2 class="doc-heading">Patient Instructions (${esc(inst.language.toUpperCase())})</h2>
      ${
        inst.medicineSchedule.length > 0
          ? `<table class="rx-table">
              <thead><tr><th>Medicine</th><th>Morning</th><th>Afternoon</th><th>Night</th><th>Instructions</th></tr></thead>
              <tbody>
                ${inst.medicineSchedule
                  .map(
                    (row) => `
                  <tr class="rx-row">
                    <td><strong>${esc(row.medicine)}</strong></td>
                    <td>${esc(row.morning)}</td>
                    <td>${esc(row.afternoon)}</td>
                    <td>${esc(row.night)}</td>
                    <td class="indic">${esc(row.timingText)} · ${esc(row.durationText)}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          : ""
      }
      ${
        inst.advice.length > 0
          ? `<div class="sec"><h3>Care advice</h3><ul>${inst.advice.map((a) => `<li class="indic">${esc(a.text)}</li>`).join("")}</ul></div>`
          : ""
      }
      ${
        inst.warningSigns.length > 0
          ? `<div class="sec warn"><h3>When to contact the clinic</h3><ul>${inst.warningSigns.map((w) => `<li class="indic">${esc(w.text)}</li>`).join("")}</ul></div>`
          : ""
      }
      ${inst.freeText ? `<div class="sec"><p class="indic">${esc(inst.freeText)}</p></div>` : ""}
      ${inst.followUpText ? `<div class="sec"><h3>Next visit</h3><p>${esc(inst.followUpText)}</p></div>` : ""}
    `;
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600&family=Noto+Sans+Kannada:wght@400;600&family=Noto+Sans+Tamil:wght@400;600&family=Noto+Sans+Telugu:wght@400;600&family=Source+Code+Pro:wght@400;500&family=Source+Sans+3:wght@400;600;700&family=Source+Serif+4:wght@400;600&display=swap" rel="stylesheet" />
<style>
  @page { size: ${ctx.format}; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Source Serif 4", "Noto Sans Kannada", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", serif;
    font-size: ${ctx.format === "A5" ? "11px" : "13px"};
    line-height: 1.55;
    color: #1E1B18;
    background: #FFFFFF;
  }
  .page {
    position: relative;
    padding-left: 24px;
    min-height: 100%;
  }
  .page::before {
    content: "";
    position: absolute;
    left: 6px;
    top: 0;
    bottom: 0;
    width: 2px;
    background: #9C3F24;
  }
  .watermark {
    position: fixed;
    top: 42%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(-26deg);
    font-family: "Source Sans 3", sans-serif;
    font-size: 32px;
    font-weight: 700;
    color: #8A5A00;
    opacity: 0.16;
    letter-spacing: 0.14em;
    white-space: nowrap;
    pointer-events: none;
  }
  header {
    display: flex;
    justify-content: space-between;
    border-bottom: 1px solid #E6DFD5;
    padding-bottom: 10px;
    margin-bottom: 12px;
    font-family: "Source Sans 3", sans-serif;
  }
  .clinic-name { font-size: 16px; font-weight: 700; color: #9C3F24; margin: 0; }
  .clinic-meta { font-size: 10px; color: #625A52; margin-top: 2px; }
  .clinician-box { text-align: right; font-size: 10px; color: #1E1B18; }
  .clinician-box strong { font-size: 12px; display: block; }
  .mono { font-family: "Source Code Pro", monospace; font-size: 10px; color: #625A52; }
  .patient-bar {
    display: flex;
    justify-content: space-between;
    background: #FBF8F4;
    border: 1px solid #E6DFD5;
    border-radius: 6px;
    padding: 8px 10px;
    margin-bottom: 12px;
    font-family: "Source Sans 3", sans-serif;
    font-size: 11px;
  }
  .allergy-line { color: #A61B1B; font-weight: 600; margin-top: 3px; }
  .rx-symbol { font-size: 20px; font-weight: 700; color: #9C3F24; margin-bottom: 6px; font-family: "Source Serif 4", serif; }
  .doc-heading { font-family: "Source Sans 3", sans-serif; font-size: 14px; margin: 0 0 8px 0; }
  .rx-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-family: "Source Sans 3", sans-serif; }
  .rx-table th { text-align: left; font-size: 10px; color: #625A52; border-bottom: 1px solid #E6DFD5; padding: 6px 6px; }
  .rx-table td { padding: 7px 6px; border-bottom: 1px solid #F3EEE7; vertical-align: top; }
  .rx-row { break-inside: avoid; page-break-inside: avoid; }
  .muted { color: #625A52; font-size: 10px; }
  .sec { margin-bottom: 10px; }
  .sec h3 { font-family: "Source Sans 3", sans-serif; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #625A52; margin: 0 0 4px 0; }
  .sec ul { margin: 0; padding-left: 16px; }
  .sec li { margin-bottom: 3px; }
  .indic { line-height: 1.75; }
  .warn { border-left: 3px solid #A61B1B; padding-left: 10px; }
  .sig-block {
    margin-top: 22px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    font-family: "Source Sans 3", sans-serif;
    font-size: 10px;
    border-top: 1px solid #E6DFD5;
    padding-top: 10px;
  }
  .footer-note { margin-top: 10px; font-size: 9px; color: #625A52; font-family: "Source Sans 3", sans-serif; }
</style>
</head>
<body>
  ${ctx.isDraft ? `<div class="watermark">DRAFT — NOT VALID</div>` : ""}
  <div class="page">
    <header>
      <div>
        <p class="clinic-name">${esc(ctx.org.name)}</p>
        ${ctx.org.tagline ? `<div class="clinic-meta">${esc(ctx.org.tagline)}</div>` : ""}
        <div class="clinic-meta">${esc(ctx.org.address)} — ${esc(ctx.org.pinCode)}</div>
        <div class="clinic-meta">Phone: ${esc(ctx.org.phone)}</div>
      </div>
      <div class="clinician-box">
        <strong>${esc(ctx.clinician.displayName)}</strong>
        <div>${esc(ctx.clinician.qualifications)}</div>
        <div>${esc(ctx.clinician.council)}</div>
        <div class="mono">Reg: ${esc(ctx.clinician.registrationNo)}</div>
        ${ctx.clinician.profession === "dentist" && ctx.clinician.emergencyPhone ? `<div>Emergency: ${esc(ctx.clinician.emergencyPhone)}</div>` : ""}
      </div>
    </header>

    <div class="patient-bar">
      <div>
        <strong>${esc(ctx.patient.name)}</strong> · ${esc(ctx.patient.age)} y / ${esc(ctx.patient.sex)} · <span class="mono">${esc(ctx.patient.patientCode)}</span>
        <div class="${ctx.patient.allergies.length > 0 ? "allergy-line" : "muted"}">Allergies: ${esc(allergyText)}</div>
      </div>
      <div style="text-align:right">
        <div>Date: ${esc(ctx.visitDate)}</div>
        <div class="muted">${ctx.version > 1 ? `Amended v${ctx.version}` : `Version ${ctx.version}`}</div>
      </div>
    </div>

    ${ctx.amendReason ? `<div class="sec"><p class="muted"><strong>Amendment reason:</strong> ${esc(ctx.amendReason)}</p></div>` : ""}

    ${bodyHtml}

    <div class="sig-block">
      <div>
        ${ctx.clinician.profession === "dentist" ? `<div class="muted">Clinic stamp</div><div style="height:24px;width:120px;border-bottom:1px dashed #E6DFD5;"></div>` : ""}
      </div>
      <div style="text-align:right">
        <div style="font-style:italic;color:#9C3F24;font-size:13px;margin-bottom:2px;">${ctx.isDraft ? "(Unsigned draft)" : esc(ctx.clinician.displayName)}</div>
        <div><strong>${esc(ctx.clinician.displayName)}</strong></div>
        <div class="mono">${esc(ctx.clinician.registrationNo)}</div>
        ${ctx.signedAt ? `<div class="muted">Signed: ${esc(ctx.signedAt)}</div>` : ""}
      </div>
    </div>

    <div class="footer-note">
      Prepared with Lipi and reviewed and signed by ${esc(ctx.clinician.displayName)}. Lipi is a clinical documentation tool, not a medical device.
    </div>
  </div>
</body>
</html>`;
}

export async function renderDocumentPdf(ctx: PrintableDocContext): Promise<Buffer> {
  const html = buildDocumentHtml(ctx);
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    const pdf = await page.pdf({
      format: ctx.format,
      printBackground: true,
      margin: { top: "12mm", right: "12mm", bottom: "12mm", left: "12mm" },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
