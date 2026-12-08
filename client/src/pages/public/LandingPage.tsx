import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Lenis from "lenis";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Languages,
  Lock,
  Mic,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { APP_NAME, APP_NAME_HINDI, APP_NAME_KANNADA } from "@shared/const";
import { LipiScene } from "@/components/scene/LipiScene";
import { EvidenceChip, StatusPill } from "@/components/lipi/Primitives";
import { Reveal } from "@/motion/primitives";

const DEMO_LANGS: Record<
  string,
  { label: string; script: string; quote: string; instruction: string; warning: string }
> = {
  kn: {
    label: "Kannada",
    script: "ಕನ್ನಡ",
    quote: "“ಕೆಳಗಿನ ಎಡ ಹಲ್ಲಿನಲ್ಲಿ ಮೂರು ದಿನಗಳಿಂದ ನೋವು ಇದೆ, ಬಿಸಿ ನೀರು ಕುಡಿದರೆ ಜಾಸ್ತಿ ಆಗುತ್ತೆ.”",
    instruction: "ಊಟದ ನಂತರ ಬೆಳಿಗ್ಗೆ ಮತ್ತು ರಾತ್ರಿ ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳಿ. ಉಗುರುಬೆಚ್ಚಗಿನ ಉಪ್ಪು ನೀರಿನಿಂದ ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ ಬಾಯಿ ಮುಕ್ಕಳಿಸಿ.",
    warning: "ಮುಖ ಊದಿಕೊಂಡರೆ ಅಥವಾ ಜ್ವರ ಬಂದರೆ ತಕ್ಷಣ ಕ್ಲಿನಿಕ್‌ಗೆ ಕರೆ ಮಾಡಿ.",
  },
  hi: {
    label: "Hindi",
    script: "हिन्दी",
    quote: "“नीचे बाईं दाढ़ में तीन दिन से दर्द है, गर्म पानी पीने पर बढ़ जाता है।”",
    instruction: "सुबह और रात भोजन के बाद दवा लें। गुनगुने नमक के पानी से दिन में दो बार कुल्ला करें।",
    warning: "चेहरे पर सूजन या तेज़ बुखार होने पर तुरंत क्लिनिक को कॉल करें।",
  },
  ta: {
    label: "Tamil",
    script: "தமிழ்",
    quote: "“கீழ் இடது பல்லில் மூன்று நாட்களாக வலி உள்ளது, சூடான தண்ணீர் குடித்தால் அதிகமாகிறது.”",
    instruction: "காலை மற்றும் இரவு உணவுக்குப் பிறகு மாத்திரை எடுத்துக் கொள்ளவும். வெதுவெதுப்பான உப்பு நீரில் வாய் கொப்பளிக்கவும்.",
    warning: "முக வீக்கம் அல்லது காய்ச்சல் ஏற்பட்டால் உடனடியாக கிளினிக்கை அழைக்கவும்.",
  },
  te: {
    label: "Telugu",
    script: "తెలుగు",
    quote: "“క్రింది ఎడమ పంటిలో మూడు రోజులుగా నొప్పి ఉంది, వేడి నీళ్లు తాగితే ఎక్కువ అవుతుంది.”",
    instruction: "ఉదయం మరియు రాత్రి భోజనం తర్వాత మందు వేసుకోండి. గోరువెచ్చని ఉప్పు నీటితో పుక్కిలించండి.",
    warning: "ముఖం వాపు లేదా జ్వరం వస్తే వెంటనే క్లినిక్‌కు కాల్ చేయండి.",
  },
  en: {
    label: "English",
    script: "English",
    quote: "“Lower left molar pain for 3 days, worsens with hot water.”",
    instruction: "Take prescribed tablet morning and night after food. Rinse gently with warm salt water twice daily.",
    warning: "Call the clinic immediately if you notice facial swelling or fever.",
  },
};

export function LandingPage() {
  const [lang, setLang] = useState<string>("kn");
  const [highlightEvidence, setHighlightEvidence] = useState(false);

  // Smooth scroll via Lenis on the landing page only, respecting reduced-motion
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  const sample = DEMO_LANGS[lang];

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-paper">
              <span className="h-5 w-[2px] bg-primary" />
            </span>
            <span className="text-[19px] font-bold tracking-tight text-ink">
              {APP_NAME} <span className="text-[14px] font-normal text-ink-2">{APP_NAME_KANNADA} · {APP_NAME_HINDI}</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-6 text-[14px] font-medium text-ink-2 md:flex">
            <a href="#workflow" className="hover:text-ink">How it works</a>
            <a href="#specialties" className="hover:text-ink">Specialties</a>
            <a href="#safety" className="hover:text-ink">Clinical safety</a>
            <Link to="/privacy" className="hover:text-ink">Privacy</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="inline-flex h-10 items-center rounded-[var(--radius-md)] border border-line bg-surface px-4 text-[14px] font-medium text-ink hover:bg-surface-2"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] bg-primary px-4 text-[14px] font-medium text-on-primary hover:opacity-95"
            >
              Create clinic
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-ink-2">
              <Languages className="h-4 w-4 text-primary" />
              <span>Kannada · Hindi · Tamil · Telugu · English</span>
            </div>
            <h1 className="text-[36px] font-bold leading-[44px] tracking-tight text-ink sm:text-[44px] sm:leading-[52px]">
              Listen in your patient’s language. Sign a clean clinical note in seconds.
            </h1>
            <p className="max-w-xl text-[17px] leading-[28px] text-ink-2">
              {APP_NAME} is a calm, local-language clinical scribe for Indian dental, dermatology, physiotherapy, and
              general OPD clinics. Every line links back to spoken evidence, every allergy conflict is surfaced before
              signing, and every patient leaves with clear instructions in their own script.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login"
                className="inline-flex h-12 items-center gap-2 rounded-[var(--radius-md)] bg-primary px-6 text-[15px] font-semibold text-on-primary hover:opacity-95"
              >
                Open demo clinic
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/signup"
                className="inline-flex h-12 items-center rounded-[var(--radius-md)] border border-line bg-surface px-6 text-[15px] font-medium text-ink hover:bg-surface-2"
              >
                Create new clinic account
              </Link>
            </div>
            <p className="text-[13px] text-ink-2">
              Demo plan, no billing. Works with browser speech recognition or offline simulated consults — no external API keys required.
            </p>
          </div>

          <div className="lg:col-span-5">
            <LipiScene mode="hero" className="h-[340px]" />
          </div>
        </div>
      </section>

      {/* 30-Second Autoplaying Product Walkthrough Video (Right After Hero) */}
      <Reveal className="mx-auto max-w-[1200px] px-4 pb-10 sm:px-6">
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 sm:p-8 space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-primary">
                30-second live walkthrough
              </p>
              <h2 className="mt-1 text-[22px] font-semibold text-ink">
                See how {APP_NAME} works from check-in to signed Kannada handout
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-paper px-3 py-1 text-[12px] font-medium text-ink-2">
              Auto-playing · 0:30
            </span>
          </div>

          <div className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-paper">
            <video
              src="/lipi-how-it-works.mp4"
              poster="/lipi-how-it-works-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              controls
              preload="metadata"
              aria-label="30-second walkthrough of Lipi clinical scribe from OPD queue check-in to Kannada patient copy"
              className="aspect-video w-full block bg-paper"
            />
          </div>

          <div className="grid gap-3 pt-1 text-[13px] text-ink-2 sm:grid-cols-4">
            <div className="rounded-[var(--radius-sm)] border border-line bg-paper px-3 py-2">
              <strong className="text-ink">Check in:</strong> Start from Today’s OPD Queue with verbal consent.
            </div>
            <div className="rounded-[var(--radius-sm)] border border-line bg-paper px-3 py-2">
              <strong className="text-ink">Listen:</strong> Capture Kannada, Hindi, Tamil, Telugu, or English turns.
            </div>
            <div className="rounded-[var(--radius-sm)] border border-line bg-paper px-3 py-2">
              <strong className="text-ink">Structure:</strong> Review evidence-linked SOAP notes &amp; prescriptions.
            </div>
            <div className="rounded-[var(--radius-sm)] border border-line bg-paper px-3 py-2">
              <strong className="text-ink">Hand over:</strong> Share a phone-verified local-script patient copy.
            </div>
          </div>
        </div>
      </Reveal>

      {/* Interactive Notebook Preview */}
      <Reveal className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[22px] font-semibold text-ink">Try the evidence-linked clinical notebook</h2>
              <p className="text-[14px] text-ink-2">
                Switch languages to see how spoken Indian-language consults structure into English SOAP notes and
                local-script patient instructions.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(DEMO_LANGS).map(([code, item]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`h-9 rounded-[var(--radius-sm)] border px-3 text-[13px] font-medium ${
                    lang === code
                      ? "border-primary bg-primary text-on-primary"
                      : "border-line bg-paper text-ink hover:bg-surface-2"
                  }`}
                >
                  {item.script}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Transcript Evidence Panel */}
            <div className="rounded-[var(--radius-md)] border border-line bg-paper p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-ink">Spoken transcript ({sample.label})</span>
                <StatusPill status="heard" />
              </div>
              <div
                className={`rounded-[var(--radius-sm)] border p-3.5 text-[15px] leading-7 transition-colors ${
                  highlightEvidence
                    ? "border-primary bg-[var(--evidence)] text-ink"
                    : "border-line bg-surface text-ink"
                }`}
              >
                <span className="mr-2 font-mono text-[12px] text-ink-2">00:08</span>
                <span className="font-semibold text-primary">Patient:</span> {sample.quote}
              </div>
              <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-3.5 text-[14px] leading-6 text-ink-2">
                <span className="mr-2 font-mono text-[12px]">00:24</span>
                <span className="font-semibold text-ink">Clinician:</span> Deep occlusal caries on tooth 36, tender on
                percussion. Advise warm saline rinse and review in 5 days.
              </div>
            </div>

            {/* Structured Clinical Document with Clean Notebook Margin Rule */}
            <div className="lipi-doc-page rounded-[var(--radius-md)] border border-line bg-surface p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <p className="text-[14px] font-bold text-ink">Structured SOAP & Patient Handout</p>
                  <p className="text-[12px] text-ink-2">Draft preview · Tooth 36 · Dental OPD</p>
                </div>
                <EvidenceChip
                  count={1}
                  active={highlightEvidence}
                  onClick={() => setHighlightEvidence((p) => !p)}
                />
              </div>
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-2">Chief complaint</p>
                <p className="mt-1 text-[15px] text-ink">
                  Lower left molar pain for 3 days, aggravated by hot liquids.
                </p>
              </div>
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-2">
                  Patient instructions ({sample.label})
                </p>
                <p className="mt-1 text-[15px] leading-7 text-ink">{sample.instruction}</p>
                <p className="mt-2 rounded-[var(--radius-sm)] bg-[var(--alert-tint)] px-3 py-2 text-[13px] text-alert">
                  {sample.warning}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Workflow Section */}
      <div id="workflow">
      <Reveal className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-[28px] font-bold tracking-tight text-ink">Built for the real pace of an Indian OPD</h2>
          <p className="mt-2 text-[16px] text-ink-2">
            Three calm steps from check-in to a signed A4/A5 prescription or phone copy.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Mic,
              title: "Listen in mixed speech",
              body: "Capture Kannada-English, Hindi-English, Tamil-English, or Telugu-English naturally. Pause, resume, or type quick notes anytime.",
            },
            {
              icon: Sparkles,
              title: "Review with evidence",
              body: "Every clinical field links to the exact spoken turn. Any missing detail is clearly marked Not heard and blocks signing until confirmed.",
            },
            {
              icon: FileText,
              title: "Sign & hand over cleanly",
              body: "Print crisp A4/A5 PDFs with proper Indic font shaping, or share a phone-verified patient link with read-aloud support.",
            },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="rounded-[var(--radius-md)] border border-line bg-surface p-6">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--primary-tint)] text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-[17px] font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-[14px] leading-6 text-ink-2">{step.body}</p>
              </div>
            );
          })}
        </div>
      </Reveal>
      </div>

      {/* Specialty Strips */}
      <div id="specialties">
      <Reveal className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-[22px] font-semibold text-ink">Tailored to specialty clinics</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: "Dental clinics", detail: "Interactive 32-tooth FDI chart, procedure plans, post-extraction care." },
              { name: "Dermatology", detail: "Body site map, before/after clinical photos with privacy blur, regimen schedules." },
              { name: "Physiotherapy", detail: "ROM & pain scores, structured home exercise plans (no prescription block for non-prescribers)." },
              { name: "General OPD", detail: "Vitals, 150-medicine Indian formulary, ABDM-ready FHIR bundles, follow-up reminders." },
            ].map((sp) => (
              <div key={sp.name} className="rounded-[var(--radius-md)] border border-line bg-paper p-4">
                <div className="flex items-center gap-2 font-semibold text-ink">
                  <Stethoscope className="h-4 w-4 text-primary" />
                  <span>{sp.name}</span>
                </div>
                <p className="mt-2 text-[13px] leading-5 text-ink-2">{sp.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </Reveal>
      </div>

      {/* Hard Clinical Safety & Privacy Section */}
      <div id="safety">
      <Reveal className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[var(--radius-md)] border border-line bg-surface p-6 space-y-3">
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="text-[18px] font-semibold text-ink">Strict clinical safety boundaries</h3>
            </div>
            <ul className="space-y-2 text-[14px] text-ink-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signed" />
                <span>Never diagnoses, suggests treatments, or chooses medicine doses.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signed" />
                <span>Unresolved Not heard items and unacknowledged allergy conflicts block signing.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signed" />
                <span>Signed notes are immutable; amendments create versioned records with reasons.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-[var(--radius-md)] border border-line bg-surface p-6 space-y-3">
            <div className="flex items-center gap-2 text-primary">
              <Lock className="h-5 w-5" />
              <h3 className="text-[18px] font-semibold text-ink">Encrypted & DPDP-ready by design</h3>
            </div>
            <ul className="space-y-2 text-[14px] text-ink-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signed" />
                <span>Per-clinic AES-256-GCM encryption for patient identifiers, clinical notes, photos, and audio.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signed" />
                <span>Strict multi-tenant isolation and zero-PHI Platform Admin console.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signed" />
                <span>Patient copy links require last 4 digits of phone and expose signed documents only.</span>
              </li>
            </ul>
          </div>
        </div>
      </Reveal>
      </div>

      {/* Footer */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-8 text-[13px] text-ink-2 sm:flex-row sm:px-6">
          <p>{APP_NAME} ({APP_NAME_KANNADA} / {APP_NAME_HINDI}) · Local-language clinical scribe · Demo plan, no billing</p>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-ink">Privacy</Link>
            <Link to="/terms" className="hover:text-ink">Terms</Link>
            <Link to="/login" className="hover:text-ink">Sign in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
