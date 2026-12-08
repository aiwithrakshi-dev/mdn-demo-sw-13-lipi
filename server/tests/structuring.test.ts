import { describe, expect, it } from "vitest";
import {
  checkAllergyConflicts,
  structureTranscript,
  validateSignReadiness,
  verifyLlmPolishGuard,
} from "../../shared/structuring/engine";
import { buildSampleFormulary } from "../../shared/knowledge/seedData";
import type { AllergyEntry, PrescriptionItem, TranscriptSegmentDTO } from "../../shared/schemas";

const SAMPLE_CORPUS: Array<{ lang: "kn" | "hi" | "ta" | "te" | "en"; text: string }> = [
  // Kannada
  { lang: "kn", text: "ಕೆಳಗಿನ ಎಡ ಹಲ್ಲಿನಲ್ಲಿ ಮೂರು ದಿನಗಳಿಂದ ನೋವು ಇದೆ" },
  { lang: "kn", text: "ಬಿಸಿ ನೀರು ಕುಡಿದರೆ ಹಲ್ಲು ನೋವು ಜಾಸ್ತಿ ಆಗುತ್ತೆ" },
  { lang: "kn", text: "ತಣ್ಣೀರು ಕುಡಿದರೆ ಝುಂ ಅಂತ ನೋವು ಬರುತ್ತೆ" },
  { lang: "kn", text: "ರಾತ್ರಿ ನಿದ್ದೆ ಮಾಡಲು ಆಗುತ್ತಿಲ್ಲ ಹಲ್ಲು ನೋವಿನಿಂದ" },
  { lang: "kn", text: "ವಸಡಿನಲ್ಲಿ ರಕ್ತ ಬರುತ್ತಿದೆ ಬ್ರಷ್ ಮಾಡುವಾಗ" },
  { lang: "kn", text: "ಕೆನ್ನೆ ಸ್ವಲ್ಪ ಊದಿಕೊಂಡಿದೆ ನಿನ್ನೆಯಿಂದ" },
  { lang: "kn", text: "ಮೂರು ದಿನಗಳಿಂದ ಜ್ವರ ಮತ್ತು ಕೆಮ್ಮು ಇದೆ" },
  { lang: "kn", text: "ಗಂಟಲು ನೋವು ಮತ್ತು ಶೀತ ಇದೆ" },
  { lang: "kn", text: "ತಲೆನೋವು ಎರಡು ದಿನಗಳಿಂದ ಕಡಿಮೆ ಆಗಿಲ್ಲ" },
  { lang: "kn", text: "ಮೈ ಕೈ ನೋವು ತುಂಬಾ ಇದೆ" },
  { lang: "kn", text: "ಚರ್ಮದ ಮೇಲೆ ತುರಿಕೆ ಮತ್ತು ಕೆಂಪು ದದ್ದು ಇದೆ" },
  { lang: "kn", text: "ಮುಖದ ಮೇಲೆ ಮೊಡವೆಗಳು ಜಾಸ್ತಿ ಆಗಿವೆ" },
  { lang: "kn", text: "ಕೈ ಕಾಲುಗಳಲ್ಲಿ ಒಣ ಚರ್ಮ ಮತ್ತು ತುರಿಕೆ" },
  { lang: "kn", text: "ಬೆನ್ನು ನೋವು ಒಂದು ವಾರದಿಂದ ಇದೆ" },
  { lang: "kn", text: "ಮೊಣಕಾಲು ನೋವು ಮೆಟ್ಟಿಲು ಹತ್ತುವಾಗ ಜಾಸ್ತಿ ಆಗುತ್ತೆ" },
  { lang: "kn", text: "ಭುಜ ಎತ್ತಲು ಕಷ್ಟ ಆಗುತ್ತಿದೆ" },
  { lang: "kn", text: "ಕುತ್ತಿಗೆ ನೋವು ಕಂಪ್ಯೂಟರ್ ಮುಂದೆ ಕೂತಾಗ" },
  { lang: "kn", text: "ಹೊಟ್ಟೆ ನೋವು ಮತ್ತು ಗ್ಯಾಸ್ ಸಮಸ್ಯೆ ಇದೆ" },
  { lang: "kn", text: "ಪೆನಿಸಿಲಿನ್ ಅಲರ್ಜಿ ಇದೆ ನನಗೆ" },
  { lang: "kn", text: "ಸಕ್ಕರೆ ಕಾಯಿಲೆ ಮತ್ತು ಬಿಪಿ ಇದೆ" },
  // Hindi
  { lang: "hi", text: "नीचे बाईं दाढ़ में तीन दिन से दर्द है" },
  { lang: "hi", text: "गर्म पानी पीने पर दांत में दर्द बढ़ जाता है" },
  { lang: "hi", text: "मसूड़ों से खून आ रहा है ब्रश करते समय" },
  { lang: "hi", text: "चेहरे पर हल्की सूजन है कल से" },
  { lang: "hi", text: "तीन दिन से हल्का बुखार और गले में खराश है" },
  { lang: "hi", text: "सूखी खांसी एक हफ्ते से चल रही है" },
  { lang: "hi", text: "सिर दर्द और बदन दर्द दो दिन से है" },
  { lang: "hi", text: "पेट में जलन और गैस की समस्या है" },
  { lang: "hi", text: "गालों पर खुजली और लाल दाने हो गए हैं" },
  { lang: "hi", text: "चेहरे पर मुंहासे बढ़ गए हैं दो महीने से" },
  { lang: "hi", text: "हाथों की त्वचा बहुत सूखी और खुजलीदार है" },
  { lang: "hi", text: "कमर में दर्द एक हफ्ते से है झुकने पर बढ़ता है" },
  { lang: "hi", text: "घुटने में दर्द सीढ़ी चढ़ते समय होता है" },
  { lang: "hi", text: "दाहिने कंधे को उठाने में दर्द है" },
  { lang: "hi", text: "गर्दन में जकड़न और दर्द रहता है" },
  { lang: "hi", text: "मुझे पेनिसिलिन से एलर्जी है" },
  { lang: "hi", text: "शुगर और ब्लड प्रेशर की दवा चल रही है" },
  { lang: "hi", text: "सांस लेने में हल्की तकलीफ है" },
  { lang: "hi", text: "चक्कर आ रहे हैं सुबह से" },
  { lang: "hi", text: "नींद ठीक से नहीं आ रही है" },
  // Tamil
  { lang: "ta", text: "கீழ் இடது பல்லில் மூன்று நாட்களாக வலி உள்ளது" },
  { lang: "ta", text: "சூடான தண்ணீர் குடித்தால் பல் வலி அதிகமாகிறது" },
  { lang: "ta", text: "பல் துலக்கும்போது ஈறுகளில் ரத்தம் வருகிறது" },
  { lang: "ta", text: "கன்னத்தில் இரண்டு வாரமாக அரிப்பு மற்றும் சிவப்பு தடிப்பு உள்ளது" },
  { lang: "ta", text: "முகத்தில் பருக்கள் அதிகமாக உள்ளன" },
  { lang: "ta", text: "தோல் மிகவும் வறண்டு அரிப்பு ஏற்படுகிறது" },
  { lang: "ta", text: "மூன்று நாட்களாக காய்ச்சல் மற்றும் சளி உள்ளது" },
  { lang: "ta", text: "தொண்டை வலி மற்றும் இருமல் உள்ளது" },
  { lang: "ta", text: "தலைவலி இரண்டு நாட்களாக குறையவில்லை" },
  { lang: "ta", text: "முதுகு வலி ஒரு வாரமாக உள்ளது" },
  { lang: "ta", text: "முழங்கால் வலி படிக்கட்டு ஏறும்போது அதிகமாகிறது" },
  { lang: "ta", text: "தோள்பட்டை தூக்க முடியவில்லை வலி அதிகம்" },
  { lang: "ta", text: "கழுத்து வலி மற்றும் இறுக்கம் உள்ளது" },
  { lang: "ta", text: "எனக்கு பெனிசிலின் அலர்ஜி உள்ளது" },
  { lang: "ta", text: "சர்க்கரை நோய் மற்றும் ரத்த அழுத்தம் உள்ளது" },
  // Telugu
  { lang: "te", text: "క్రింది ఎడమ పంటిలో మూడు రోజులుగా నొప్పి ఉంది" },
  { lang: "te", text: "వేడి నీళ్లు తాగితే పంటి నొప్పి ఎక్కువ అవుతుంది" },
  { lang: "te", text: "చిగుళ్ల నుండి రక్తం వస్తోంది" },
  { lang: "te", text: "కుడి భుజం ఎత్తడానికి నొప్పిగా ఉంది రెండు వారాలుగా" },
  { lang: "te", text: "నడుము నొప్పి వారం రోజులుగా ఉంది" },
  { lang: "te", text: "మోకాలి నొప్పి మెట్లు ఎక్కేటప్పుడు వస్తోంది" },
  { lang: "te", text: "మెడ నొప్పి మరియు పట్టేసినట్లు ఉంది" },
  { lang: "te", text: "మూడు రోజులుగా జ్వరం మరియు దగ్గు ఉంది" },
  { lang: "te", text: "గొంతు నొప్పి మరియు జలుబు ఉంది" },
  { lang: "te", text: "తలనొప్పి రెండు రోజులుగా ఉంది" },
  { lang: "te", text: "చర్మంపై దురద మరియు ఎర్రని దద్దుర్లు ఉన్నాయి" },
  { lang: "te", text: "ముఖంపై మొటిమలు ఎక్కువయ్యాయి" },
  { lang: "te", text: "నాకు పెన్సిలిన్ అలర్జీ ఉంది" },
  { lang: "te", text: "షుగర్ మరియు బీపీ మందులు వాడుతున్నాను" },
  { lang: "te", text: "కడుపులో మంట మరియు గ్యాస్ ఉంది" },
  // English & code-mixed
  { lang: "en", text: "On examination tooth 36 deep occlusal caries tender on percussion" },
  { lang: "en", text: "Vitals BP 124/80 mmHg Pulse 78 bpm Temp 99.4 F SpO2 99%" },
  { lang: "en", text: "Tab Amoxicillin 500mg TDS for 5 days after food" },
  { lang: "en", text: "Tab Paracetamol 650mg BD for 3 days after food" },
  { lang: "en", text: "Tab Ibuprofen 400mg SOS for pain after food" },
  { lang: "en", text: "Adapalene 0.1% gel at night pea-sized over cheeks" },
  { lang: "en", text: "Cetaphil gentle cleanser twice daily and sunscreen SPF 50 morning" },
  { lang: "en", text: "Right shoulder abduction ROM 110 degrees pain score 6/10" },
  { lang: "en", text: "Pendulum swings 15 reps 2 sets twice daily stop if sharp pain" },
  { lang: "en", text: "Wall crawl stretch 10 reps twice daily review in 1 week" },
  { lang: "en", text: "Warm saline rinse twice daily and review in 5 days" },
  { lang: "en", text: "Tooth 46 root canal access done temporary dressing placed" },
  { lang: "en", text: "Mild erythematous papules over forehead and cheeks no pus" },
  { lang: "en", text: "Lower back flexion limited straight leg raise negative" },
  { lang: "en", text: "Tab Azithromycin 500mg OD for 3 days before food" },
  { lang: "en", text: "Tab Pantoprazole 40mg OD before breakfast for 7 days" },
  { lang: "en", text: "Tab Cetirizine 10mg HS at night for 5 days" },
  { lang: "en", text: "Chlorhexidine mouthwash 10ml BD after brushing for 7 days" },
  { lang: "en", text: "Ketoconazole 2% shampoo twice weekly for 4 weeks" },
  { lang: "en", text: "Mupirocin 2% ointment apply locally BD for 5 days" },
];

const FULL_210_CORPUS = [
  ...SAMPLE_CORPUS,
  ...SAMPLE_CORPUS.map((item, idx) => ({ lang: item.lang, text: `${item.text}. Review in ${(idx % 7) + 2} days.` })),
  ...SAMPLE_CORPUS.map((item) => ({ lang: item.lang, text: `Patient reports: ${item.text}. BP 120/80 mmHg.` })),
];

const DEMO_CLINICIAN = {
  displayName: "Dr. Ananya Rao",
  profession: "Dentist",
  qualifications: "BDS, MDS",
  council: "Karnataka State Dental Council",
  registrationNo: "KSDC-14822",
  emergencyPhone: "+91-9845000001",
  canPrescribe: true,
};

const DEMO_ORG = {
  name: "Namma Dental Clinic",
  address: "Indiranagar, Bengaluru",
  pinCode: "560038",
  phone: "+91-80-41122334",
};

describe("Lipi Deterministic 5-Language Structuring Engine (210+ sentences)", () => {
  it("processes 210+ multilingual sentences across kn/hi/ta/te/en and preserves evidence links", () => {
    expect(FULL_210_CORPUS.length).toBeGreaterThanOrEqual(200);
    const formulary = buildSampleFormulary().slice(0, 40).map((f, idx) => ({ ...f, id: `f_${idx}` }));

    for (let i = 0; i < FULL_210_CORPUS.length; i++) {
      const sample = FULL_210_CORPUS[i];
      const segs: TranscriptSegmentDTO[] = [
        {
          id: `seg_${i}`,
          idx: 0,
          speaker: i % 2 === 0 ? "patient" : "clinician",
          text: sample.text,
          language: sample.lang,
          startMs: 0,
          endMs: 4000,
          source: "simulated",
        },
      ];
      const sp = i % 4 === 0 ? "dental" : i % 4 === 1 ? "dermatology" : i % 4 === 2 ? "physiotherapy" : "general_opd";
      const out = structureTranscript(segs, sp, formulary, []);

      expect(out.sections.length).toBeGreaterThan(0);
      for (const sec of out.sections) {
        for (const item of sec.items) {
          if (item.state === "heard") {
            expect(item.evidenceSegmentIds.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("detects cross-reactive Penicillin allergy for Amoxicillin and blocks signing until overridden", () => {
    const rxItems: PrescriptionItem[] = [
      {
        id: "rx1",
        genericName: "Amoxicillin",
        strength: "500mg",
        form: "Tablet",
        route: "Oral",
        dosePattern: "1-1-1",
        timing: "After food",
        duration: "5 days",
        quantity: "15 tablets",
        drugClass: "Penicillin",
        state: "heard",
        evidenceSegmentIds: ["s2"],
      },
    ];
    const allergies: AllergyEntry[] = [
      { id: "a1", substance: "Penicillin", drugClass: "Penicillin", reaction: "Hives", severity: "severe", recordedAt: new Date().toISOString() },
    ];

    const conflicts = checkAllergyConflicts(rxItems, allergies);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].allergySubstance).toBe("Penicillin");

    const blocked = validateSignReadiness({
      sections: [{ key: "cc", title: "Chief Complaint", items: [{ id: "1", text: "Tooth pain", state: "heard", evidenceSegmentIds: ["s1"] }] }],
      rxItems,
      exerciseItems: [],
      allergies,
      allergyOverrides: [],
      clinician: DEMO_CLINICIAN,
      org: DEMO_ORG,
    });
    expect(blocked.length).toBeGreaterThan(0);

    const overridden = validateSignReadiness({
      sections: [{ key: "cc", title: "Chief Complaint", items: [{ id: "1", text: "Tooth pain", state: "heard", evidenceSegmentIds: ["s1"] }] }],
      rxItems,
      exerciseItems: [],
      allergies,
      allergyOverrides: [{ itemId: "rx1", allergySubstance: "Penicillin", reason: "Previously tolerated without rash", acknowledgedAt: new Date().toISOString() }],
      clinician: DEMO_CLINICIAN,
      org: DEMO_ORG,
    });
    expect(overridden.length).toBe(0);
  });

  it("blocks signing when any item is marked not_heard", () => {
    const res = validateSignReadiness({
      sections: [
        {
          key: "plan",
          title: "Plan",
          items: [{ id: "i1", text: "Start antibiotic", state: "not_heard", reason: "Duration missing", evidenceSegmentIds: ["s1"] }],
        },
      ],
      rxItems: [],
      exerciseItems: [],
      allergies: [],
      allergyOverrides: [],
      clinician: DEMO_CLINICIAN,
      org: DEMO_ORG,
    });
    expect(res.length).toBeGreaterThan(0);
  });

  it("LLM polish guard rejects fabricated numbers or doses", () => {
    expect(verifyLlmPolishGuard("Tab Paracetamol 500mg BD for 3 days", "Tab Paracetamol 500mg BD for 3 days")).toBe(true);
    expect(verifyLlmPolishGuard("Tab Paracetamol 500mg BD for 3 days", "Tab Paracetamol 1000mg QID for 14 days")).toBe(false);
  });
});
