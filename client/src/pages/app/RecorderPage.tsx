import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Mic, MicOff, Play, Send, Sparkles, Square } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useLipiAuth } from "@/contexts/AuthContext";
import { ClinicalButton, PageHeader, SafetyBanner, StatusPill } from "@/components/lipi/Primitives";

const SIMULATED_SCRIPTS: Record<string, Array<{ speaker: "patient" | "clinician"; text: string; language: string }>> = {
  dental: [
    { speaker: "patient", text: "ಕೆಳಗಿನ ಎಡ ಹಲ್ಲಿನಲ್ಲಿ ಮೂರು ದಿನಗಳಿಂದ ನೋವು ಇದೆ, ಬಿಸಿ ನೀರು ಕುಡಿದರೆ ಜಾಸ್ತಿ ಆಗುತ್ತೆ.", language: "kn" },
    { speaker: "clinician", text: "On examination, tooth 36 shows deep occlusal caries, tender on percussion. BP 124/80 mmHg.", language: "en" },
    { speaker: "clinician", text: "Assessment: reversible pulpitis tooth 36. Plan: Tab Amoxicillin 500mg TDS for 5 days after food, Tab Paracetamol 500mg SOS for pain, warm saline rinse twice daily, review in 5 days for restoration.", language: "en" },
  ],
  dermatology: [
    { speaker: "patient", text: "கன்னத்தில் இரண்டு வாரமாக அரிப்பு மற்றும் சிவப்பு தடிப்பு உள்ளது.", language: "ta" },
    { speaker: "clinician", text: "On examination, mild erythematous papules over cheeks and forehead. No secondary infection.", language: "en" },
    { speaker: "clinician", text: "Plan: Cetaphil gentle cleanser twice daily, Adapalene 0.1% gel at night pea-sized, sunscreen SPF 50 every morning. Review after 3 weeks.", language: "en" },
  ],
  physiotherapy: [
    { speaker: "patient", text: "కుడి భుజం ఎత్తడానికి నొప్పిగా ఉంది, రెండు వారాలుగా ఉంది.", language: "te" },
    { speaker: "clinician", text: "Right shoulder abduction ROM 110 degrees, pain score 6/10 on overhead reach.", language: "en" },
    { speaker: "clinician", text: "Home exercise plan: Pendulum swings 15 reps 2 sets twice daily, wall crawl stretch 10 reps twice daily. Stop if sharp pain radiates down the arm. Review in 1 week.", language: "en" },
  ],
  general_opd: [
    { speaker: "patient", text: "तीन दिन से हल्का बुखार और गले में खराश है।", language: "hi" },
    { speaker: "clinician", text: "Vitals: Temp 100.2 F, BP 118/76 mmHg, SpO2 99%, Pulse 82 bpm. Throat mildly congested.", language: "en" },
    { speaker: "clinician", text: "Plan: Tab Paracetamol 650mg BD for 3 days after food, warm salt water gargles, plenty of fluids. Review in 3 days if fever persists.", language: "en" },
  ],
};

export function RecorderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: auth } = useLipiAuth();

  const [detail, setDetail] = useState<any>(null);
  const [segments, setSegments] = useState<any[]>([]);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [lang, setLang] = useState("kn");
  const [speaker, setSpeaker] = useState<"patient" | "clinician">("patient");
  const [manualText, setManualText] = useState("");
  const [structuring, setStructuring] = useState(false);
  const [err, setErr] = useState("");

  const recogRef = useRef<any>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!id) return;
    apiFetch<any>(`/consults/${id}`)
      .then((res) => {
        setDetail(res);
        setSegments(res.segments || []);
        setLang(res.consult.language || "kn");
      })
      .catch((e) => setErr(e instanceof ApiError ? e.message : "Unable to load consult."));
  }, [id]);

  const appendSegment = async (seg: { speaker: "patient" | "clinician"; text: string; language: string }) => {
    const startMs = segments.length * 8000;
    const res = await apiFetch<{ segment: any }>(`/consults/${id}/segments`, {
      method: "POST",
      json: { ...seg, startMs, endMs: startMs + 6500 },
    });
    setSegments((prev) => [...prev, res.segment]);
  };

  const toggleRecording = () => {
    if (recording) {
      recogRef.current?.stop();
      if (timerRef.current) window.clearInterval(timerRef.current);
      setRecording(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErr("Browser SpeechRecognition is unavailable here. Use 'Run simulated consult' or type turns below.");
      return;
    }
    setErr("");
    const rec = new SpeechRec();
    const bcpMap: Record<string, string> = { kn: "kn-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN", en: "en-IN" };
    rec.lang = bcpMap[lang] || "en-IN";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev: any) => {
      const last = ev.results[ev.results.length - 1];
      if (last?.isFinal) {
        const text = last[0]?.transcript?.trim();
        if (text) appendSegment({ speaker, text, language: lang });
      }
    };
    rec.onerror = () => setRecording(false);
    rec.start();
    recogRef.current = rec;
    setRecording(true);
    timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
  };

  const runSimulated = async () => {
    const sp = auth?.org?.specialty || "dental";
    const script = SIMULATED_SCRIPTS[sp] || SIMULATED_SCRIPTS.dental;
    for (const turn of script) {
      await appendSegment(turn);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;
    await appendSegment({ speaker, text: manualText.trim(), language: lang });
    setManualText("");
  };

  const finishAndStructure = async () => {
    setStructuring(true);
    setErr("");
    try {
      await apiFetch(`/consults/${id}/structure`, { method: "POST" });
      navigate(`/app/consults/${id}`);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Could not structure note.");
    } finally {
      setStructuring(false);
    }
  };

  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/app" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 hover:text-ink">
          <ArrowLeft className="h-4 w-4" />
          Back to Today’s queue
        </Link>
        {detail && <StatusPill status={detail.consult.status} size="md" />}
      </div>

      <PageHeader
        title={`Consult Recorder${detail ? ` · ${detail.patient.name}` : ""}`}
        subtitle="Speak naturally in Kannada, Hindi, Tamil, Telugu, or English — or run an offline simulated consult."
        actions={
          <ClinicalButton onClick={finishAndStructure} disabled={structuring || segments.length === 0}>
            <Sparkles className="h-4 w-4" />
            {structuring ? "Structuring..." : "Finish & structure note"}
          </ClinicalButton>
        }
      />

      <SafetyBanner />
      {err && <p className="rounded-[var(--radius-sm)] bg-[var(--alert-tint)] p-3 text-[13px] text-alert">{err}</p>}

      {/* Recorder Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-line bg-surface p-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleRecording}
            className={`flex h-14 w-14 items-center justify-center rounded-full text-on-primary transition-colors ${
              recording ? "bg-alert" : "bg-primary"
            }`}
            aria-label={recording ? "Stop recording" : "Start recording"}
          >
            {recording ? <Square className="h-5 w-5" /> : <Mic className="h-6 w-6" />}
          </button>
          <div>
            <p className="text-[16px] font-semibold text-ink">
              {recording ? "Listening live..." : "Ready to record"}
            </p>
            <p className="font-mono text-[13px] text-ink-2">
              {mins}:{secs} · {segments.length} transcript turn(s)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Spoken language"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[13px]"
          >
            <option value="kn">Kannada (kn-IN)</option>
            <option value="hi">Hindi (hi-IN)</option>
            <option value="ta">Tamil (ta-IN)</option>
            <option value="te">Telugu (te-IN)</option>
            <option value="en">English (en-IN)</option>
          </select>

          <ClinicalButton variant="secondary" onClick={runSimulated}>
            <Play className="h-4 w-4" />
            Run simulated consult
          </ClinicalButton>
        </div>
      </div>

      {/* Live Transcript Feed */}
      <div className="rounded-[var(--radius-md)] border border-line bg-surface p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-ink">Transcript turns</h2>
          <span className="text-[12px] text-ink-2">Encrypted at rest · Evidence-linked</span>
        </div>

        {segments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center text-ink-2">
            <MicOff className="mb-2 h-6 w-6" />
            <p className="text-[14px]">No transcript turns yet. Start the mic, type below, or click “Run simulated consult”.</p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {segments.map((seg, i) => (
              <div key={seg.id || i} className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-[14px]">
                <div className="mb-1 flex items-center gap-2 text-[12px] text-ink-2">
                  <span className={`font-semibold capitalize ${seg.speaker === "clinician" ? "text-primary" : "text-ink"}`}>
                    {seg.speaker}
                  </span>
                  <span className="uppercase">{seg.language}</span>
                </div>
                <p className="leading-6 text-ink">{seg.text}</p>
              </div>
            ))}
          </div>
        )}

        {/* Quick Manual Turn Entry */}
        <form onSubmit={handleManualAdd} className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
          <select
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value as any)}
            className="h-10 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[13px]"
          >
            <option value="patient">Patient</option>
            <option value="clinician">Clinician</option>
          </select>
          <input
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Type or paste a spoken line in Kannada, Hindi, Tamil, Telugu, or English..."
            className="h-10 flex-1 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
          />
          <ClinicalButton type="submit" variant="secondary">
            <Send className="h-4 w-4" />
            Add turn
          </ClinicalButton>
        </form>
      </div>
    </div>
  );
}
