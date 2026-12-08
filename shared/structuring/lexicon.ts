export interface LexiconRule {
  term: string;
  language: string;
  script: "native" | "romanised";
  variants: string[];
  canonical: string;
  category: string;
}

// Number words across English, Kannada, Hindi, Tamil, Telugu (native + romanised)
export const NUMBER_WORD_MAP: Array<[RegExp, string]> = [
  [/\b(ondu|ಒಂದು|ek|एक|onru|ஒன்று|okati|ఒకటి|one)\b/gi, "1"],
  [/\b(eradu|ಎರಡು|do|दो|irandu|rendu|இரண்டு|rendu|రెండు|two)\b/gi, "2"],
  [/\b(mooru|moonu|ಮೂರು|teen|तीन|moondru|மூன்று|moodu|మూడు|three)\b/gi, "3"],
  [/\b(naalku|nalku|ನಾಲ್ಕು|chaar|char|चार|naangu|naalu|நான்கு|naalugu|నాలుగు|four)\b/gi, "4"],
  [/\b(aidu|ಐದು|paanch|panch|पांच|पाँच|aindhu|anju|ஐந்து|aidu|ఐదు|five)\b/gi, "5"],
  [/\b(aaru|ಆರು|chhe|che|छह|ஆறு|aaru|ఆరు|six)\b/gi, "6"],
  [/\b(elu|yelu|ಏಳು|saat|सात|ezhu|ஏழு|edu|ఏడు|seven)\b/gi, "7"],
  [/\b(entu|ಎಂಟು|aath|आठ|ettu|எட்டு|enimidi|ఎనిమిది|eight)\b/gi, "8"],
  [/\b(hattu|ಹತ್ತು|das|दस|paththu|pathu|பத்து|padi|పది|ten)\b/gi, "10"],
  [/\b(hadinaidu|ಹದಿನೈದು|pandrah|पंद्रह|padhinaindhu|fifteen)\b/gi, "15"],
];

// Core clinical phrasing normalisation (Indic native + romanised -> English canonical)
export const CORE_PHRASE_MAP: Array<[RegExp, string]> = [
  // Durations
  [/(?:dina|dinagalu|dinagalinda|ದಿನ|ದಿನಗಳಿಂದ|din se|din|दिन से|दिन|naal|naatkal|நாள்|நாட்களாக|rojulu|రోజులు|రోజులుగా)/gi, "days"],
  [/(?:vaara|ವಾರ|hafte|हफ्ते|vaaram|வாரம்|vaaramu|వారం)/gi, "weeks"],
  [/(?:tingalu|ತಿಂಗಳು|mahine|महीने|maadham|மாதம்|nelalu|నెలలు)/gi, "months"],

  // Timing
  [/(?:oota aada mele|ootada nantara|ಊಟ ಆದ ಮೇಲೆ|ಊಟದ ನಂತರ|khane ke baad|खाने के बाद|saapitta piragu|சாப்பிட்ட பிறகு|bhojanam taruvatha|భోజనం తరువాత)/gi, "after food"],
  [/(?:oota munche|ಊಟದ ಮುಂಚೆ|khane se pehle|खाने से पहले|saapidum munbu|சாப்பிடும் முன்பு|bhojanam mundu|భోజనం ముందు)/gi, "before food"],
  [/(?:beligge mattu ratri|ಬೆಳಿಗ್ಗೆ ಮತ್ತು ರಾತ್ರಿ|subah shaam|सुबह शाम|kaalai maalai|காலை மாலை|udayam saayantram|ఉదయం సాయంత్రం)/gi, "1-0-1"],
  [/(?:beligge madhyana ratri|ಬೆಳಿಗ್ಗೆ ಮಧ್ಯಾಹ್ನ ರಾತ್ರಿ|subah dopahar raat|सुबह दोपहर रात|moonu velai|மூன்று வேளை)/gi, "1-1-1"],
  [/(?:ratri malaguva munche|ರಾತ್ರಿ ಮಲಗುವ ಮುಂಚೆ|raat ko sone se pehle|रात को सोने से पहले|iravu thoongum munbu|இரவு தூங்கும் முன்பு)/gi, "0-0-1 at bedtime"],
  [/(?:dinakke eradu baari|ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ|din mein do baar|दिन में दो बार)/gi, "1-0-1"],
  [/(?:dinakke mooru baari|ದಿನಕ್ಕೆ ಮೂರು ಬಾರಿ|din mein teen baar|दिन में तीन बार)/gi, "1-1-1"],
  [/(?:dinakke ondu baari|ದಿನಕ್ಕೆ ಒಂದು ಬಾರಿ|din mein ek baar|दिन में एक बार)/gi, "1-0-0"],

  // Dental symptoms
  [/(?:hallu novu|ಹಲ್ಲು ನೋವು|daant mein dard|दांत में दर्द|pal vali|பல் வலி|panti noppi|పంటి నొప్పి)/gi, "tooth pain"],
  [/(?:vasadu oota|ವಸಡು ಊತ|masoodon mein sujan|मसूड़ों में सूजन|eera veekkam|ஈறு வீக்கம்)/gi, "gum swelling"],
  [/(?:tannane neeru|ತಣ್ಣನೆ ನೀರು|thanda paani|ठंडा पानी|kulirndha thanneer)/gi, "cold sensitivity"],

  // Dermatology symptoms
  [/(?:turike|ತುರಿಕೆ|khujli|खुजली|arippu|அரிப்பு|durada|దురద)/gi, "itching"],
  [/(?:kempu macche|ಕೆಂಪು ಮಚ್ಚೆ|laal daane|लाल दाने|sivappu thaduppu|சிவப்பு தடுப்பு)/gi, "red rash"],
  [/(?:koodalu uduruvudu|ಕೂದಲು ಉದುರುವುದು|baal jhadna|बाल झड़ना|mudi udhirvu|முடி உதிர்வு)/gi, "hair fall"],
  [/(?:mogada modave|ಮೊಡವೆ|muhase|मुंहासे|mugapparu|முகப்பரு)/gi, "acne"],

  // Physiotherapy symptoms
  [/(?:bennu novu|ಬೆನ್ನು ನೋವು|kamar dard|कमर दर्द|mudhugu vali|முதுகு வலி|vennu noppi|వెన్ను నొప్పి)/gi, "low back pain"],
  [/(?:mandi novu|ಮಂಡಿ ನೋವು|ghutne mein dard|घुटने में दर्द|mutti vali|முட்டி வலி|mokaali noppi|మోకాలి నొప్పి)/gi, "knee pain"],
  [/(?:bhujada novu|ಭುಜದ ನೋವು|kandhe mein dard|कंधे में दर्द|thol vali|தோள் வலி)/gi, "shoulder pain"],
  [/(?:kuttige novu|ಕುತ್ತಿಗೆ ನೋವು|gardan dard|गर्दन दर्द|kazhuththu vali|கழுத்து வலி)/gi, "neck pain"],
];

// Verbal dental tooth descriptions -> FDI number
export const FDI_VERBAL_MAP: Array<[RegExp, string]> = [
  [/\b(?:upper right|UR)\s*(?:eight|8|wisdom)\b/gi, "18"],
  [/\b(?:upper right|UR)\s*(?:seven|7)\b/gi, "17"],
  [/\b(?:upper right|UR)\s*(?:six|6|first molar)\b/gi, "16"],
  [/\b(?:upper right|UR)\s*(?:five|5)\b/gi, "15"],
  [/\b(?:upper right|UR)\s*(?:four|4)\b/gi, "14"],
  [/\b(?:upper right|UR)\s*(?:three|3|canine)\b/gi, "13"],
  [/\b(?:upper right|UR)\s*(?:two|2)\b/gi, "12"],
  [/\b(?:upper right|UR)\s*(?:one|1|central)\b/gi, "11"],
  [/\b(?:upper left|UL)\s*(?:one|1|central)\b/gi, "21"],
  [/\b(?:upper left|UL)\s*(?:two|2)\b/gi, "22"],
  [/\b(?:upper left|UL)\s*(?:three|3|canine)\b/gi, "23"],
  [/\b(?:upper left|UL)\s*(?:four|4)\b/gi, "24"],
  [/\b(?:upper left|UL)\s*(?:five|5)\b/gi, "25"],
  [/\b(?:upper left|UL)\s*(?:six|6|first molar)\b/gi, "26"],
  [/\b(?:upper left|UL)\s*(?:seven|7)\b/gi, "27"],
  [/\b(?:upper left|UL)\s*(?:eight|8|wisdom)\b/gi, "28"],
  [/\b(?:lower left|LL)\s*(?:one|1)\b/gi, "31"],
  [/\b(?:lower left|LL)\s*(?:two|2)\b/gi, "32"],
  [/\b(?:lower left|LL)\s*(?:three|3)\b/gi, "33"],
  [/\b(?:lower left|LL)\s*(?:four|4)\b/gi, "34"],
  [/\b(?:lower left|LL)\s*(?:five|5)\b/gi, "35"],
  [/\b(?:lower left|LL)\s*(?:six|6|first molar)\b/gi, "36"],
  [/\b(?:lower left|LL)\s*(?:seven|7)\b/gi, "37"],
  [/\b(?:lower left|LL)\s*(?:eight|8|wisdom)\b/gi, "38"],
  [/\b(?:lower right|LR)\s*(?:one|1)\b/gi, "41"],
  [/\b(?:lower right|LR)\s*(?:two|2)\b/gi, "42"],
  [/\b(?:lower right|LR)\s*(?:three|3)\b/gi, "43"],
  [/\b(?:lower right|LR)\s*(?:four|4)\b/gi, "44"],
  [/\b(?:lower right|LR)\s*(?:five|5)\b/gi, "45"],
  [/\b(?:lower right|LR)\s*(?:six|6|first molar)\b/gi, "46"],
  [/\b(?:lower right|LR)\s*(?:seven|7)\b/gi, "47"],
  [/\b(?:lower right|LR)\s*(?:eight|8|wisdom)\b/gi, "48"],
];

export const BODY_SITES = [
  "forehead",
  "cheeks",
  "chin",
  "scalp",
  "neck",
  "left forearm",
  "right forearm",
  "bilateral forearms",
  "dorsum of hands",
  "trunk",
  "upper back",
  "lower back",
  "lumbar spine",
  "cervical spine",
  "right shoulder",
  "left shoulder",
  "right knee",
  "left knee",
  "bilateral knees",
  "right ankle",
  "left ankle",
  "shin",
  "groin",
  "axilla",
  "palms",
  "soles",
];

export const LESION_DESCRIPTORS = [
  "erythematous",
  "scaly",
  "plaque",
  "papule",
  "pustule",
  "comedone",
  "vesicle",
  "macule",
  "hyperpigmented",
  "hypopigmented",
  "annular",
  "pruritic",
  "dry",
  "excoriated",
  "lichenified",
];

export function normaliseClinicalText(
  input: string,
  customLexicon: Array<{ term: string; variants: string[]; canonical: string }> = []
): string {
  let text = input;

  // Apply custom clinic vocabulary first
  for (const entry of customLexicon) {
    const terms = [entry.term, ...entry.variants].filter(Boolean);
    for (const t of terms) {
      const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      text = text.replace(new RegExp(escaped, "gi"), entry.canonical);
    }
  }

  for (const [re, replacement] of CORE_PHRASE_MAP) {
    text = text.replace(re, replacement);
  }

  for (const [re, digit] of NUMBER_WORD_MAP) {
    text = text.replace(re, digit);
  }

  for (const [re, fdi] of FDI_VERBAL_MAP) {
    text = text.replace(re, `tooth ${fdi}`);
  }

  // Normalise dose shorthand
  text = text
    .replace(/\b(?:BD|twice daily|twice a day|2 times a day)\b/gi, "1-0-1")
    .replace(/\b(?:TDS|thrice daily|three times a day|3 times a day)\b/gi, "1-1-1")
    .replace(/\b(?:OD|once daily|once a day)\b/gi, "1-0-0")
    .replace(/\b(?:HS|at night|at bedtime)\b/gi, "0-0-1");

  return text.replace(/\s+/g, " ").trim();
}
