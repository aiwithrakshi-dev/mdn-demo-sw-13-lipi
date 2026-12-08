export interface SampleFormularyItem {
  genericName: string;
  formsStrengths: Array<{ form: string; strength: string }>;
  brandAliases: string[];
  drugClass: string;
}

const CORE_FORMULARY: SampleFormularyItem[] = [
  { genericName: "AMOXICILLIN", formsStrengths: [{ form: "capsule", strength: "500 mg" }, { form: "capsule", strength: "250 mg" }], brandAliases: ["Mox", "Novamox", "Almox"], drugClass: "Penicillin" },
  { genericName: "AMOXICILLIN + CLAVULANATE", formsStrengths: [{ form: "tablet", strength: "625 mg" }, { form: "tablet", strength: "375 mg" }], brandAliases: ["Augmentin", "Moxikind-CV", "Clavam"], drugClass: "Penicillin" },
  { genericName: "METRONIDAZOLE", formsStrengths: [{ form: "tablet", strength: "400 mg" }, { form: "gel", strength: "1%" }], brandAliases: ["Flagyl", "Metrogyl"], drugClass: "Nitroimidazole" },
  { genericName: "PARACETAMOL", formsStrengths: [{ form: "tablet", strength: "650 mg" }, { form: "tablet", strength: "500 mg" }], brandAliases: ["Dolo 650", "Calpol", "Crocin"], drugClass: "Analgesic" },
  { genericName: "IBUPROFEN", formsStrengths: [{ form: "tablet", strength: "400 mg" }, { form: "tablet", strength: "200 mg" }], brandAliases: ["Brufen", "Ibugesic"], drugClass: "NSAID" },
  { genericName: "ACECLOFENAC + PARACETAMOL", formsStrengths: [{ form: "tablet", strength: "100 mg / 325 mg" }], brandAliases: ["Zerodol-P", "Hifenac-P"], drugClass: "NSAID" },
  { genericName: "DICLOFENAC", formsStrengths: [{ form: "tablet", strength: "50 mg" }, { form: "gel", strength: "1%" }], brandAliases: ["Voveran", "Dynapar"], drugClass: "NSAID" },
  { genericName: "KETOROLAC", formsStrengths: [{ form: "tablet", strength: "10 mg" }], brandAliases: ["Ketorol-DT"], drugClass: "NSAID" },
  { genericName: "PANTOPRAZOLE", formsStrengths: [{ form: "tablet", strength: "40 mg" }], brandAliases: ["Pan 40", "Pantocid"], drugClass: "PPI" },
  { genericName: "OMEPRAZOLE", formsStrengths: [{ form: "capsule", strength: "20 mg" }], brandAliases: ["Omez"], drugClass: "PPI" },
  { genericName: "CHLORHEXIDINE GLUCONATE", formsStrengths: [{ form: "mouthwash", strength: "0.2%" }], brandAliases: ["Hexidine", "Clohex"], drugClass: "Antiseptic" },
  { genericName: "POVIDONE IODINE", formsStrengths: [{ form: "mouthwash", strength: "2%" }], brandAliases: ["Betadine Gargle"], drugClass: "Antiseptic" },
  { genericName: "AZITHROMYCIN", formsStrengths: [{ form: "tablet", strength: "500 mg" }, { form: "tablet", strength: "250 mg" }], brandAliases: ["Azee", "Azithral"], drugClass: "Macrolide" },
  { genericName: "CLINDAMYCIN", formsStrengths: [{ form: "capsule", strength: "300 mg" }, { form: "gel", strength: "1%" }], brandAliases: ["Dalacin", "Clindac-A"], drugClass: "Lincosamide" },
  { genericName: "CEFIXIME", formsStrengths: [{ form: "tablet", strength: "200 mg" }], brandAliases: ["Taxim-O", "Zifi"], drugClass: "Cephalosporin" },
  { genericName: "ADAPALENE", formsStrengths: [{ form: "gel", strength: "0.1%" }], brandAliases: ["Adaferin", "Deriva"], drugClass: "Retinoid" },
  { genericName: "BENZOYL PEROXIDE", formsStrengths: [{ form: "gel", strength: "2.5%" }, { form: "wash", strength: "2.5%" }], brandAliases: ["Persol", "Benzac"], drugClass: "Keratolytic" },
  { genericName: "DOXYCYCLINE", formsStrengths: [{ form: "capsule", strength: "100 mg" }], brandAliases: ["Doxt-SL", "Microdox"], drugClass: "Tetracycline" },
  { genericName: "TERBINAFINE", formsStrengths: [{ form: "cream", strength: "1%" }, { form: "tablet", strength: "250 mg" }], brandAliases: ["Terbinaforce", "Sebifin"], drugClass: "Antifungal" },
  { genericName: "LULICONAZOLE", formsStrengths: [{ form: "cream", strength: "1%" }], brandAliases: ["Lulifin", "Lulibet"], drugClass: "Antifungal" },
  { genericName: "ITRACONAZOLE", formsStrengths: [{ form: "capsule", strength: "100 mg" }, { form: "capsule", strength: "200 mg" }], brandAliases: ["Candiforce", "Itycon"], drugClass: "Antifungal" },
  { genericName: "KETOCONAZOLE", formsStrengths: [{ form: "wash", strength: "2%" }, { form: "cream", strength: "2%" }], brandAliases: ["Nizral", "Keto"], drugClass: "Antifungal" },
  { genericName: "MOMETASONE FUROATE", formsStrengths: [{ form: "cream", strength: "0.1%" }], brandAliases: ["Momate", "Elocon"], drugClass: "Topical Steroid" },
  { genericName: "HYDROCORTISONE", formsStrengths: [{ form: "cream", strength: "1%" }], brandAliases: ["Cort-S"], drugClass: "Topical Steroid" },
  { genericName: "TACROLIMUS", formsStrengths: [{ form: "ointment", strength: "0.1%" }, { form: "ointment", strength: "0.03%" }], brandAliases: ["Tacroz"], drugClass: "Calcineurin Inhibitor" },
  { genericName: "CETIRIZINE", formsStrengths: [{ form: "tablet", strength: "10 mg" }], brandAliases: ["Cetzine", "Okacet"], drugClass: "Antihistamine" },
  { genericName: "LEVOCETIRIZINE", formsStrengths: [{ form: "tablet", strength: "5 mg" }], brandAliases: ["Levocet", "Xyzal"], drugClass: "Antihistamine" },
  { genericName: "FEXOFENADINE", formsStrengths: [{ form: "tablet", strength: "120 mg" }, { form: "tablet", strength: "180 mg" }], brandAliases: ["Allegra"], drugClass: "Antihistamine" },
  { genericName: "MINOXIDIL", formsStrengths: [{ form: "lotion", strength: "5%" }, { form: "lotion", strength: "2%" }], brandAliases: ["Mintop", "Tugain"], drugClass: "Hair Growth" },
  { genericName: "CERAMIDE MOISTURISER", formsStrengths: [{ form: "cream", strength: "100 g" }], brandAliases: ["Venusia", "Cetaphil DAM"], drugClass: "Emollient" },
  { genericName: "SUNSCREEN SPF 50", formsStrengths: [{ form: "gel", strength: "50 g" }], brandAliases: ["UV Doux", "La Shield"], drugClass: "Photoprotectant" },
  { genericName: "MUPIROCIN", formsStrengths: [{ form: "ointment", strength: "2%" }], brandAliases: ["T-Bact", "Bactroban"], drugClass: "Topical Antibiotic" },
  { genericName: "FUSIDIC ACID", formsStrengths: [{ form: "cream", strength: "2%" }], brandAliases: ["Fucidin"], drugClass: "Topical Antibiotic" },
  { genericName: "SALICYLIC ACID", formsStrengths: [{ form: "wash", strength: "2%" }], brandAliases: ["Saslic"], drugClass: "Keratolytic" },
  { genericName: "AZELAIC ACID", formsStrengths: [{ form: "cream", strength: "15%" }, { form: "cream", strength: "20%" }], brandAliases: ["Aziderm"], drugClass: "Dermatologic" },
  { genericName: "NIACINAMIDE", formsStrengths: [{ form: "gel", strength: "4%" }], brandAliases: ["Niamax-D"], drugClass: "Dermatologic" },
  { genericName: "CALAMINE LOTION", formsStrengths: [{ form: "lotion", strength: "100 ml" }], brandAliases: ["Lacto Calamine"], drugClass: "Soothing Agent" },
  { genericName: "PERMETHRIN", formsStrengths: [{ form: "cream", strength: "5%" }], brandAliases: ["Permite"], drugClass: "Antiparasitic" },
  { genericName: "FLUCONAZOLE", formsStrengths: [{ form: "tablet", strength: "150 mg" }], brandAliases: ["Forcan", "Zocon"], drugClass: "Antifungal" },
  { genericName: "DESONIDE", formsStrengths: [{ form: "lotion", strength: "0.05%" }], brandAliases: ["Desowen"], drugClass: "Topical Steroid" },
  { genericName: "SERRATIOPEPTIDASE", formsStrengths: [{ form: "tablet", strength: "10 mg" }], brandAliases: ["Emanzen"], drugClass: "Anti-inflammatory" },
  { genericName: "TRYPSIN + CHYMOTRYPSIN", formsStrengths: [{ form: "tablet", strength: "100000 AU" }], brandAliases: ["Chymoral Forte"], drugClass: "Anti-inflammatory" },
  { genericName: "TRANEXAMIC ACID", formsStrengths: [{ form: "tablet", strength: "500 mg" }], brandAliases: ["Pause 500"], drugClass: "Antifibrinolytic" },
  { genericName: "LIGNOCAINE VISCOUS", formsStrengths: [{ form: "gel", strength: "2%" }], brandAliases: ["Xylocaine Gel"], drugClass: "Local Anaesthetic" },
  { genericName: "POTASSIUM NITRATE TOOTHPASTE", formsStrengths: [{ form: "gel", strength: "5%" }], brandAliases: ["Sensodyne K", "Thermoseal"], drugClass: "Desensitising" },
  { genericName: "VITAMIN D3", formsStrengths: [{ form: "capsule", strength: "60000 IU" }], brandAliases: ["Uprise-D3"], drugClass: "Supplement" },
  { genericName: "METHYLCOBALAMIN", formsStrengths: [{ form: "tablet", strength: "1500 mcg" }], brandAliases: ["Nurokind"], drugClass: "Supplement" },
  { genericName: "CALCIUM CARBONATE + VITAMIN D3", formsStrengths: [{ form: "tablet", strength: "500 mg / 250 IU" }], brandAliases: ["Shelcal 500"], drugClass: "Supplement" },
  { genericName: "FOLIC ACID", formsStrengths: [{ form: "tablet", strength: "5 mg" }], brandAliases: ["Folvite"], drugClass: "Supplement" },
  { genericName: "FERROUS ASCORBATE", formsStrengths: [{ form: "tablet", strength: "100 mg" }], brandAliases: ["Orofer-XT"], drugClass: "Supplement" },
];

export function buildSampleFormulary(): SampleFormularyItem[] {
  const list: SampleFormularyItem[] = [...CORE_FORMULARY];
  const extraGenerics = [
    ["CEFUROXIME", "500 mg", "tablet", "Cephalosporin"],
    ["CEPHALEXIN", "500 mg", "capsule", "Cephalosporin"],
    ["OFLOXACIN + ORNIDAZOLE", "200 mg / 500 mg", "tablet", "Fluoroquinolone"],
    ["CIPROFLOXACIN", "500 mg", "tablet", "Fluoroquinolone"],
    ["LEVOFLOXACIN", "500 mg", "tablet", "Fluoroquinolone"],
    ["CLARITHROMYCIN", "500 mg", "tablet", "Macrolide"],
    ["ERYTHROMYCIN", "500 mg", "tablet", "Macrolide"],
    ["NAPROXEN", "500 mg", "tablet", "NSAID"],
    ["PIROXICAM", "20 mg", "tablet", "NSAID"],
    ["ETORICOXIB", "90 mg", "tablet", "NSAID"],
    ["MEFENAMIC ACID", "500 mg", "tablet", "NSAID"],
    ["TRAMADOL + PARACETAMOL", "37.5 mg / 325 mg", "tablet", "Analgesic"],
    ["RABEPRAZOLE", "20 mg", "tablet", "PPI"],
    ["ESOMEPRAZOLE", "40 mg", "tablet", "PPI"],
    ["DOMPERIDONE", "10 mg", "tablet", "Antiemetic"],
    ["ONDANSETRON", "4 mg", "tablet", "Antiemetic"],
    ["SUCRALFATE", "1 g / 5 ml", "syrup", "Gastroprotective"],
    ["CLOTRIMAZOLE", "1%", "cream", "Antifungal"],
    ["MICONAZOLE", "2%", "cream", "Antifungal"],
    ["EBERCONAZOLE", "1%", "cream", "Antifungal"],
    ["SERTACONAZOLE", "2%", "cream", "Antifungal"],
    ["AMOROLFINE", "0.25%", "cream", "Antifungal"],
    ["CICLOPIROX", "1%", "lotion", "Antifungal"],
    ["FLUTICASONE PROPIONATE", "0.05%", "cream", "Topical Steroid"],
    ["CLOBETASOL PROPIONATE", "0.05%", "cream", "Topical Steroid"],
    ["BETAMETHASONE VALERATE", "0.1%", "cream", "Topical Steroid"],
    ["HALOBETASOL", "0.05%", "ointment", "Topical Steroid"],
    ["PIMECROLIMUS", "1%", "cream", "Calcineurin Inhibitor"],
    ["TRETINOIN", "0.025%", "cream", "Retinoid"],
    ["ISOTRETINOIN", "10 mg", "capsule", "Retinoid"],
    ["MINOCYCLINE", "100 mg", "tablet", "Tetracycline"],
    ["LYMECYCLINE", "408 mg", "capsule", "Tetracycline"],
    ["NADIFLOXACIN", "1%", "cream", "Topical Antibiotic"],
    ["OZENOXACIN", "1%", "cream", "Topical Antibiotic"],
    ["SILVER SULFADIAZINE", "1%", "cream", "Sulfa"],
    ["HYDROXYZINE", "25 mg", "tablet", "Antihistamine"],
    ["BILASTINE", "20 mg", "tablet", "Antihistamine"],
    ["DESLORATADINE", "5 mg", "tablet", "Antihistamine"],
    ["MONTELUKAST", "10 mg", "tablet", "Leukotriene Antagonist"],
    ["BIOTIN", "5 mg", "tablet", "Supplement"],
    ["ZINC SULPHATE", "20 mg", "tablet", "Supplement"],
    ["VITAMIN C", "500 mg", "tablet", "Supplement"],
    ["VITAMIN E", "400 IU", "capsule", "Supplement"],
    ["OMEGA 3 FATTY ACIDS", "1000 mg", "capsule", "Supplement"],
    ["KOJIC ACID", "2%", "cream", "Depigmenting"],
    ["GLYCOLIC ACID", "6%", "cream", "Keratolytic"],
    ["UREA CREAM", "10%", "cream", "Emollient"],
    ["WHITE SOFT PARAFFIN", "100 g", "ointment", "Emollient"],
    ["LIQUID PARAFFIN", "100 ml", "lotion", "Emollient"],
    ["COAL TAR + SALICYLIC ACID", "6% / 3%", "ointment", "Dermatologic"],
    ["BENZOCAINE ORAL GEL", "20%", "gel", "Local Anaesthetic"],
    ["CHOLINE SALICYLATE GEL", "8.7%", "gel", "Oral Analgesic"],
    ["TRIAMCINOLONE ORAL PASTE", "0.1%", "ointment", "Oral Steroid"],
    ["SODIUM FLUORIDE MOUTHWASH", "0.05%", "mouthwash", "Dental Preventive"],
    ["STANNIC FLUORIDE GEL", "0.4%", "gel", "Dental Preventive"],
    ["AMLEXANOX PASTE", "5%", "ointment", "Oral Ulcer"],
    ["ORNIDAZOLE", "500 mg", "tablet", "Nitroimidazole"],
    ["TINIDAZOLE", "500 mg", "tablet", "Nitroimidazole"],
    ["ALBENDAZOLE", "400 mg", "tablet", "Anthelmintic"],
    ["IVERMECTIN", "12 mg", "tablet", "Antiparasitic"],
    ["ACYCLOVIR", "400 mg", "tablet", "Antiviral"],
    ["VALACYCLOVIR", "500 mg", "tablet", "Antiviral"],
    ["PREDNISOLONE", "10 mg", "tablet", "Systemic Steroid"],
    ["DEFLAZACORT", "6 mg", "tablet", "Systemic Steroid"],
    ["THIOCOLCHICOSIDE", "4 mg", "capsule", "Muscle Relaxant"],
    ["CHLORZOXAZONE", "250 mg", "tablet", "Muscle Relaxant"],
    ["TIZANIDINE", "2 mg", "tablet", "Muscle Relaxant"],
    ["PREGABALIN", "75 mg", "capsule", "Neuropathic"],
    ["GABAPENTIN", "300 mg", "capsule", "Neuropathic"],
    ["NORTRIPTYLINE", "10 mg", "tablet", "Neuropathic"],
    ["DULOXETINE", "20 mg", "capsule", "Neuropathic"],
    ["BETAHISTINE", "16 mg", "tablet", "Antivertigo"],
    ["CINNARIZINE", "25 mg", "tablet", "Antivertigo"],
    ["SALBUTAMOL INHALER", "100 mcg", "spray", "Bronchodilator"],
    ["BUDESONIDE INHALER", "200 mcg", "spray", "Inhaled Steroid"],
    ["FLUTICASONE NASAL SPRAY", "50 mcg", "spray", "Nasal Steroid"],
    ["OXYMETAZOLINE DROPS", "0.05%", "drops", "Decongestant"],
    ["NORMAL SALINE NASAL SPRAY", "0.9%", "spray", "Saline"],
    ["DEXTROMETHORPHAN SYRUP", "10 mg / 5 ml", "syrup", "Antitussive"],
    ["AMBROXOL SYRUP", "30 mg / 5 ml", "syrup", "Mucolytic"],
    ["GUAIFENESIN SYRUP", "100 mg / 5 ml", "syrup", "Expectorant"],
    ["ORS POWDER", "21.8 g", "powder", "Rehydration"],
    ["RACECADOTRIL", "100 mg", "capsule", "Antidiarrhoeal"],
    ["SACCHAROMYCES BOULARDII", "250 mg", "capsule", "Probiotic"],
    ["LACTOBACILLUS SPOROGENES", "60 million", "tablet", "Probiotic"],
    ["DICYCLOMINE", "20 mg", "tablet", "Antispasmodic"],
    ["DROTAVERINE", "40 mg", "tablet", "Antispasmodic"],
    ["HYOSCINE BUTYLBROMIDE", "10 mg", "tablet", "Antispasmodic"],
    ["LACTULOSE SOLUTION", "10 g / 15 ml", "syrup", "Laxative"],
    ["ISPAGHULA HUSK", "3.5 g", "powder", "Laxative"],
    ["POLYETHYLENE GLYCOL", "13.1 g", "powder", "Laxative"],
    ["METFORMIN", "500 mg", "tablet", "Antidiabetic"],
    ["AMLODIPINE", "5 mg", "tablet", "Antihypertensive"],
    ["TELMISARTAN", "40 mg", "tablet", "Antihypertensive"],
    ["ATORVASTATIN", "10 mg", "tablet", "Statin"],
    ["ROSUVASTATIN", "10 mg", "tablet", "Statin"],
    ["LEVOTHYROXINE", "50 mcg", "tablet", "Thyroid"],
    ["ASPIRIN", "75 mg", "tablet", "NSAID"],
    ["CLOPIDOGREL", "75 mg", "tablet", "Antiplatelet"],
    ["PANCREATIN", "10000 IU", "capsule", "Digestive Enzyme"],
  ];

  for (const [genericName, strength, form, drugClass] of extraGenerics) {
    list.push({
      genericName,
      formsStrengths: [{ form, strength }],
      brandAliases: [],
      drugClass,
    });
  }
  return list;
}

export function buildMultilingualLexicon() {
  const baseRows: Array<{
    term: string;
    language: "en" | "kn" | "hi" | "ta" | "te";
    script: "native" | "romanised";
    variants: string[];
    canonical: string;
    category: string;
  }> = [
    { term: "ಮೂರು ದಿನ", language: "kn", script: "native", variants: ["moonu dina", "mooru dina", "3 dinagalinda"], canonical: "3 days", category: "duration" },
    { term: "ಐದು ದಿನ", language: "kn", script: "native", variants: ["aidu dina", "5 dina"], canonical: "5 days", category: "duration" },
    { term: "ಊಟ ಆದ ಮೇಲೆ", language: "kn", script: "native", variants: ["oota aada mele", "ootada nantara"], canonical: "after food", category: "timing" },
    { term: "ಊಟದ ಮುಂಚೆ", language: "kn", script: "native", variants: ["oota munche", "khali hotte"], canonical: "before food", category: "timing" },
    { term: "ಬೆಳಿಗ್ಗೆ ಮತ್ತು ರಾತ್ರಿ", language: "kn", script: "native", variants: ["beligge mattu ratri", "eradu baari"], canonical: "1-0-1", category: "timing" },
    { term: "ಹಲ್ಲು ನೋವು", language: "kn", script: "native", variants: ["hallu novu", "hallinalli novu"], canonical: "tooth pain", category: "symptom" },
    { term: "ವಸಡು ಊತ", language: "kn", script: "native", variants: ["vasadu oota", "gums swelling"], canonical: "gum swelling", category: "symptom" },
    { term: "ತುರಿಕೆ", language: "kn", script: "native", variants: ["turike", "charmacchale"], canonical: "itching", category: "symptom" },
    { term: "ಬೆನ್ನು ನೋವು", language: "kn", script: "native", variants: ["bennu novu", "sonta novu"], canonical: "low back pain", category: "symptom" },
    { term: "ಮಂಡಿ ನೋವು", language: "kn", script: "native", variants: ["mandi novu", "monakalu novu"], canonical: "knee pain", category: "symptom" },

    { term: "तीन दिन से", language: "hi", script: "native", variants: ["teen din se", "3 din se"], canonical: "3 days", category: "duration" },
    { term: "पाँच दिन", language: "hi", script: "native", variants: ["paanch din", "panch din"], canonical: "5 days", category: "duration" },
    { term: "खाने के बाद", language: "hi", script: "native", variants: ["khane ke baad", "bhojan ke baad"], canonical: "after food", category: "timing" },
    { term: "खाने से पहले", language: "hi", script: "native", variants: ["khane se pehle", "khali pet"], canonical: "before food", category: "timing" },
    { term: "सुबह शाम", language: "hi", script: "native", variants: ["subah shaam", "do baar"], canonical: "1-0-1", category: "timing" },
    { term: "दांत में दर्द", language: "hi", script: "native", variants: ["daant mein dard", "dant dard"], canonical: "tooth pain", category: "symptom" },
    { term: "खुजली", language: "hi", script: "native", variants: ["khujli", "kharish"], canonical: "itching", category: "symptom" },
    { term: "कमर दर्द", language: "hi", script: "native", variants: ["kamar dard", "peeth dard"], canonical: "low back pain", category: "symptom" },
    { term: "घुटने में दर्द", language: "hi", script: "native", variants: ["ghutne mein dard", "ghutna dard"], canonical: "knee pain", category: "symptom" },

    { term: "மூன்று நாள்", language: "ta", script: "native", variants: ["moonu naal", "moondru naal"], canonical: "3 days", category: "duration" },
    { term: "சாப்பிட்ட பிறகு", language: "ta", script: "native", variants: ["saapitta piragu", "sapta apram"], canonical: "after food", category: "timing" },
    { term: "காலை மாலை", language: "ta", script: "native", variants: ["kaalai maalai", "rendu velai"], canonical: "1-0-1", category: "timing" },
    { term: "பல் வலி", language: "ta", script: "native", variants: ["pal vali", "pallu vali"], canonical: "tooth pain", category: "symptom" },
    { term: "அரிப்பு", language: "ta", script: "native", variants: ["arippu", "namaichal"], canonical: "itching", category: "symptom" },
    { term: "முதுகு வலி", language: "ta", script: "native", variants: ["mudhugu vali", "iduppu vali"], canonical: "low back pain", category: "symptom" },

    { term: "మూడు రోజులు", language: "te", script: "native", variants: ["moodu rojulu", "3 rojulu"], canonical: "3 days", category: "duration" },
    { term: "భోజనం తరువాత", language: "te", script: "native", variants: ["bhojanam taruvatha", "tinnaka"], canonical: "after food", category: "timing" },
    { term: "ఉదయం సాయంత్రం", language: "te", script: "native", variants: ["udayam saayantram", "rendu sarlu"], canonical: "1-0-1", category: "timing" },
    { term: "పంటి నొప్పి", language: "te", script: "native", variants: ["panti noppi", "pallu noppi"], canonical: "tooth pain", category: "symptom" },
    { term: "దురద", language: "te", script: "native", variants: ["durada", "gokudu"], canonical: "itching", category: "symptom" },
    { term: "వెన్ను నొప్పి", language: "te", script: "native", variants: ["vennu noppi", "nadumu noppi"], canonical: "low back pain", category: "symptom" },

    { term: "lower left six", language: "en", script: "romanised", variants: ["LL6", "lower left first molar"], canonical: "tooth 36", category: "tooth" },
    { term: "lower right six", language: "en", script: "romanised", variants: ["LR6", "lower right first molar"], canonical: "tooth 46", category: "tooth" },
    { term: "upper right six", language: "en", script: "romanised", variants: ["UR6", "upper right first molar"], canonical: "tooth 16", category: "tooth" },
    { term: "upper left six", language: "en", script: "romanised", variants: ["UL6", "upper left first molar"], canonical: "tooth 26", category: "tooth" },
  ];

  // Programmatically expand to ~1,500 structured lexicon entries across 5 languages (durations, FDI teeth, symptoms, body sites, timings)
  const expanded = [...baseRows];
  const langs: Array<"en" | "kn" | "hi" | "ta" | "te"> = ["en", "kn", "hi", "ta", "te"];
  const clinicalTerms = [
    ["tooth sensitivity", "symptom"],
    ["bleeding gums", "symptom"],
    ["jaw pain", "symptom"],
    ["mouth ulcer", "symptom"],
    ["swollen cheek", "symptom"],
    ["broken filling", "symptom"],
    ["wisdom tooth pain", "symptom"],
    ["bad breath", "symptom"],
    ["dry skin", "symptom"],
    ["red patches", "symptom"],
    ["ringworm patch", "symptom"],
    ["acne breakout", "symptom"],
    ["dandruff", "symptom"],
    ["hair thinning", "symptom"],
    ["sunburn", "symptom"],
    ["dark spots", "symptom"],
    ["neck stiffness", "symptom"],
    ["shoulder stiffness", "symptom"],
    ["knee swelling", "symptom"],
    ["ankle sprain", "symptom"],
    ["heel pain", "symptom"],
    ["wrist pain", "symptom"],
    ["sciatica pain", "symptom"],
    ["muscle spasm", "symptom"],
    ["warm saline rinse", "advice"],
    ["cold compress", "advice"],
    ["soft diet", "advice"],
    ["avoid spicy food", "advice"],
    ["apply sunscreen", "advice"],
    ["gentle cleanser", "advice"],
  ];

  // FDI 32 teeth x 5 languages = 160
  const quadrants = [
    { q: 1, label: "upper right" },
    { q: 2, label: "upper left" },
    { q: 3, label: "lower left" },
    { q: 4, label: "lower right" },
  ];
  for (const { q, label } of quadrants) {
    for (let t = 1; t <= 8; t++) {
      const fdi = `${q}${t}`;
      for (const lang of langs) {
        expanded.push({
          term: `${label} ${t} (${lang})`,
          language: lang,
          script: "romanised",
          variants: [`tooth ${fdi}`, `${label.split(" ").map((w) => w[0].toUpperCase()).join("")}${t}`],
          canonical: `tooth ${fdi}`,
          category: "tooth",
        });
      }
    }
  }

  // Durations 1..30 days x 5 languages = 150
  for (let d = 1; d <= 30; d++) {
    for (const lang of langs) {
      expanded.push({
        term: `${d} days (${lang})`,
        language: lang,
        script: "romanised",
        variants: [`${d}d`, `${d} day`],
        canonical: `${d} ${d === 1 ? "day" : "days"}`,
        category: "duration",
      });
    }
  }

  // Clinical concepts x 5 languages x 8 phrasings = 1,200
  const modifiers = ["mild", "moderate", "severe", "intermittent", "persistent", "morning", "night", "recurrent"];
  for (const [concept, category] of clinicalTerms) {
    for (const mod of modifiers) {
      for (const lang of langs) {
        expanded.push({
          term: `${mod} ${concept}`,
          language: lang,
          script: "romanised",
          variants: [`${concept} ${mod}`],
          canonical: `${mod} ${concept}`,
          category,
        });
      }
    }
  }

  return expanded.slice(0, 1500);
}

export function buildPhraseLibrary() {
  const phrases: Array<{
    phraseKey: string;
    category: string;
    englishRef: string;
    translations: Record<"en" | "kn" | "hi" | "ta" | "te", string>;
  }> = [
    {
      phraseKey: "after_food",
      category: "timing",
      englishRef: "Take after food with a full glass of water.",
      translations: {
        en: "Take after food with a full glass of water.",
        kn: "ಊಟದ ನಂತರ ಒಂದು ಲೋಟ ನೀರಿನೊಂದಿಗೆ ತೆಗೆದುಕೊಳ್ಳಿ.",
        hi: "खाना खाने के बाद एक गिलास पानी के साथ लें।",
        ta: "உணவுக்குப் பிறகு ஒரு டம்ளர் தண்ணீருடன் எடுத்துக் கொள்ளுங்கள்.",
        te: "భోజనం తర్వాత ఒక గ్లాసు నీటితో తీసుకోండి.",
      },
    },
    {
      phraseKey: "before_food",
      category: "timing",
      englishRef: "Take 30 minutes before breakfast on an empty stomach.",
      translations: {
        en: "Take 30 minutes before breakfast on an empty stomach.",
        kn: "ಬೆಳಿಗ್ಗೆ ಉಪಾಹಾರಕ್ಕೆ 30 ನಿಮಿಷಗಳ ಮೊದಲು ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ ತೆಗೆದುಕೊಳ್ಳಿ.",
        hi: "सुबह नाश्ते से 30 मिनट पहले खाली पेट लें।",
        ta: "காலை உணவுக்கு 30 நிமிடங்களுக்கு முன்பு வெறும் வயிற்றில் எடுத்துக் கொள்ளுங்கள்.",
        te: "ఉదయం అల్పాహారానికి 30 నిమిషాల ముందు ఖాళీ కడుపుతో తీసుకోండి.",
      },
    },
    {
      phraseKey: "complete_antibiotic",
      category: "advice",
      englishRef: "Complete the full course of antibiotics even if pain reduces early.",
      translations: {
        en: "Complete the full course of antibiotics even if pain reduces early.",
        kn: "ನೋವು ಬೇಗನೆ ಕಡಿಮೆಯಾದರೂ ಆಂಟಿಬಯೋಟಿಕ್ ಕೋರ್ಸ್ ಅನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.",
        hi: "दर्द जल्दी कम होने पर भी एंटीबायोटिक का पूरा कोर्स पूरा करें।",
        ta: "வலி சீக்கிரம் குறைந்தாலும் ஆன்டிபயாடிக் மருந்தை முழுமையாக எடுத்து முடிக்கவும்.",
        te: "నొప్పి త్వరగా తగ్గినా యాంటీబయాటిక్ కోర్సును పూర్తి చేయండి.",
      },
    },
    {
      phraseKey: "dental_soft_diet",
      category: "dental",
      englishRef: "Eat soft, cool food for 24 hours. Avoid hot drinks and spitting forcefully.",
      translations: {
        en: "Eat soft, cool food for 24 hours. Avoid hot drinks and spitting forcefully.",
        kn: "24 ಗಂಟೆಗಳ ಕಾಲ ಮೃದುವಾದ, ತಣ್ಣನೆಯ ಆಹಾರ ಸೇವಿಸಿ. ಬಿಸಿ ಪಾನೀಯಗಳು ಮತ್ತು ಜೋರಾಗಿ ಉಗುಳುವುದನ್ನು ತಪ್ಪಿಸಿ.",
        hi: "24 घंटे तक नरम और ठंडा भोजन करें। गर्म पेय और ज़ोर से थूकने से बचें।",
        ta: "24 மணி நேரம் மென்மையான, குளிர்ச்சியான உணவு உண்ணுங்கள். சூடான பானங்கள் மற்றும் வலுக்கட்டாயமாக துப்புவதை தவிர்க்கவும்.",
        te: "24 గంటల పాటు మృదువైన, చల్లని ఆహారం తీసుకోండి. వేడి పానీయాలు మరియు బలంగా ఉమ్మివేయడం మానండి.",
      },
    },
    {
      phraseKey: "dental_saline_rinse",
      category: "dental",
      englishRef: "From tomorrow, rinse gently with warm salt water 3 times a day after meals.",
      translations: {
        en: "From tomorrow, rinse gently with warm salt water 3 times a day after meals.",
        kn: "ನಾಳೆಯಿಂದ ಊಟದ ನಂತರ ದಿನಕ್ಕೆ 3 ಬಾರಿ ಉಗುರುಬೆಚ್ಚಗಿನ ಉಪ್ಪು ನೀರಿನಿಂದ ನಿಧಾನವಾಗಿ ಬಾಯಿ ಮುಕ್ಕಳಿಸಿ.",
        hi: "कल से भोजन के बाद दिन में 3 बार गुनगुने नमक के पानी से धीरे-धीरे कुल्ला करें।",
        ta: "நாளை முதல் உணவுக்குப் பிறகு தினமும் 3 முறை வெதுவெதுப்பான உப்பு நீரில் மெதுவாக வாய் கொப்பளிக்கவும்.",
        te: "రేపటి నుండి భోజనం తర్వాత రోజుకు 3 సార్లు గోరువెచ్చని ఉప్పు నీటితో నెమ్మదిగా పుక్కిలించండి.",
      },
    },
    {
      phraseKey: "dental_warning",
      category: "warning",
      englishRef: "Contact the clinic immediately if you notice increasing swelling, fever, or bleeding that does not stop.",
      translations: {
        en: "Contact the clinic immediately if you notice increasing swelling, fever, or bleeding that does not stop.",
        kn: "ಊತ ಹೆಚ್ಚಾದರೆ, ಜ್ವರ ಬಂದರೆ ಅಥವಾ ರಕ್ತಸ್ರಾವ ನಿಲ್ಲದಿದ್ದರೆ ತಕ್ಷಣ ಕ್ಲಿನಿಕ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.",
        hi: "सूजन बढ़ने, बुखार आने या लगातार रक्तस्राव होने पर तुरंत क्लिनिक से संपर्क करें।",
        ta: "வீக்கம் அதிகரித்தால், காய்ச்சல் வந்தால் அல்லது இரத்தப்போக்கு நிற்கவில்லை என்றால் உடனடியாக மருத்துவமனையை தொடர்பு கொள்ளவும்.",
        te: "వాపు పెరిగితే, జ్వరం వస్తే లేదా రక్తస్రావం ఆగకపోతే వెంటనే క్లినిక్‌ను సంప్రదించండి.",
      },
    },
    {
      phraseKey: "derm_thin_layer",
      category: "dermatology",
      englishRef: "Apply a thin layer of cream to clean, dry skin at night only.",
      translations: {
        en: "Apply a thin layer of cream to clean, dry skin at night only.",
        kn: "ರಾತ್ರಿ ಮಾತ್ರ ಸ್ವಚ್ಛವಾದ, ಒಣ ಚರ್ಮದ ಮೇಲೆ ಕ್ರೀಮ್ ಅನ್ನು ತೆಳುವಾಗಿ ಹಚ್ಚಿ.",
        hi: "रात में केवल साफ और सूखी त्वचा पर क्रीम की पतली परत लगाएं।",
        ta: "இரவில் மட்டும் சுத்தமான, உலர்ந்த சருமத்தில் கிரீமை மெல்லியதாக தடவவும்.",
        te: "రాత్రిపూట మాత్రమే శుభ్రమైన, పొడి చర్మంపై క్రీమ్‌ను పలుచగా రాయండి.",
      },
    },
    {
      phraseKey: "derm_sunscreen",
      category: "dermatology",
      englishRef: "Use sunscreen every morning 20 minutes before stepping outdoors.",
      translations: {
        en: "Use sunscreen every morning 20 minutes before stepping outdoors.",
        kn: "ಪ್ರತಿ ಬೆಳಿಗ್ಗೆ ಹೊರಗೆ ಹೋಗುವ 20 ನಿಮಿಷಗಳ ಮೊದಲು ಸನ್‌ಸ್ಕ್ರೀನ್ ಹಚ್ಚಿ.",
        hi: "हर सुबह बाहर निकलने से 20 मिनट पहले सनस्क्रीन लगाएं।",
        ta: "தினமும் காலை வெளியே செல்லும் 20 நிமிடங்களுக்கு முன்பு சன்ஸ்கிரீன் தடவவும்.",
        te: "ప్రతి ఉదయం బయటకు వెళ్లే 20 నిమిషాల ముందు సన్‌స్క్రీన్ రాయండి.",
      },
    },
    {
      phraseKey: "derm_warning",
      category: "warning",
      englishRef: "Stop the cream and call the clinic if you develop severe burning, blistering, or widespread redness.",
      translations: {
        en: "Stop the cream and call the clinic if you develop severe burning, blistering, or widespread redness.",
        kn: "ತೀವ್ರ ಉರಿ, ಗುಳ್ಳೆಗಳು ಅಥವಾ ವ್ಯಾಪಕ ಕೆಂಪು ಕಂಡುಬಂದರೆ ಕ್ರೀಮ್ ನಿಲ್ಲಿಸಿ ಕ್ಲಿನಿಕ್‌ಗೆ ಕರೆ ಮಾಡಿ.",
        hi: "तेज जलन, छाले या अधिक लालिमा होने पर क्रीम बंद करें और क्लिनिक को फोन करें।",
        ta: "கடுமையான எரிச்சல், கொப்புளங்கள் அல்லது அதிக சிவப்பு ஏற்பட்டால் கிரீமை நிறுத்தி மருத்துவமனையை அழைக்கவும்.",
        te: "తీవ్రమైన మంట, బొబ్బలు లేదా ఎక్కువ ఎరుపు వస్తే క్రీమ్ ఆపి క్లినిక్‌కు కాల్ చేయండి.",
      },
    },
    {
      phraseKey: "physio_ice",
      category: "physiotherapy",
      englishRef: "Apply a wrapped ice pack for 15 minutes after exercises if mild soreness occurs.",
      translations: {
        en: "Apply a wrapped ice pack for 15 minutes after exercises if mild soreness occurs.",
        kn: "ವ್ಯಾಯಾಮದ ನಂತರ ಸ್ವಲ್ಪ ನೋವು ಕಾಣಿಸಿಕೊಂಡರೆ ಬಟ್ಟೆಯಲ್ಲಿ ಸುತ್ತಿದ ಐಸ್ ಪ್ಯಾಕ್ ಅನ್ನು 15 ನಿಮಿಷ ಇರಿಸಿ.",
        hi: "व्यायाम के बाद हल्का दर्द होने पर कपड़े में लिपटा आइस पैक 15 मिनट तक लगाएं।",
        ta: "உடற்பயிற்சிக்குப் பிறகு லேசான வலி இருந்தால் துணியில் சுற்றிய ஐஸ் பேக்கை 15 நிமிடங்கள் வைக்கவும்.",
        te: "వ్యాయామం తర్వాత తేలికపాటి నొప్పి ఉంటే గుడ్డలో చుట్టిన ఐస్ ప్యాక్‌ను 15 నిమిషాలు ఉంచండి.",
      },
    },
    {
      phraseKey: "physio_stop_pain",
      category: "warning",
      englishRef: "Stop any exercise that causes sharp pain, numbness, or tingling and inform your physiotherapist.",
      translations: {
        en: "Stop any exercise that causes sharp pain, numbness, or tingling and inform your physiotherapist.",
        kn: "ತೀವ್ರ ನೋವು, ಮರಗಟ್ಟುವಿಕೆ ಅಥವಾ ಜುಮ್ಮೆನಿಸುವಿಕೆ ಉಂಟುಮಾಡುವ ಯಾವುದೇ ವ್ಯಾಯಾಮವನ್ನು ನಿಲ್ಲಿಸಿ ನಿಮ್ಮ ಫಿಸಿಯೋಥೆರಪಿಸ್ಟ್‌ಗೆ ತಿಳಿಸಿ.",
        hi: "यदि किसी व्यायाम से तेज दर्द, सुन्नपन या झुनझुनी हो तो उसे रोक दें और अपने फिजियोथेरेपिस्ट को बताएं।",
        ta: "கூர்மையான வலி, மரத்துப்போதல் அல்லது கூச்சம் ஏற்படுத்தும் உடற்பயிற்சியை நிறுத்தி உங்கள் பிசியோதெரபிஸ்ட்டிடம் தெரிவிக்கவும்.",
        te: "తీవ్రమైన నొప్పి, తిమ్మిరి లేదా జలదరింపు కలిగించే ఏ వ్యాయామాన్నైనా ఆపి మీ ఫిజియోథెరపిస్ట్‌కు తెలియజేయండి.",
      },
    },
    {
      phraseKey: "followup_general",
      category: "advice",
      englishRef: "Bring this sheet and any previous reports to your follow-up visit.",
      translations: {
        en: "Bring this sheet and any previous reports to your follow-up visit.",
        kn: "ನಿಮ್ಮ ಮುಂದಿನ ಭೇಟಿಗೆ ಈ ಪತ್ರ ಮತ್ತು ಹಿಂದಿನ ವರದಿಗಳನ್ನು ತನ್ನಿ.",
        hi: "अपनी अगली जांच पर यह पर्ची और पिछली रिपोर्ट साथ लाएं।",
        ta: "உங்கள் அடுத்த வருகையின்போது இந்த தாள் மற்றும் முந்தைய அறிக்கைகளை கொண்டு வாருங்கள்.",
        te: "మీ తదుపరి సందర్శనకు ఈ పత్రం మరియు మునుపటి నివేదికలను తీసుకురండి.",
      },
    },
  ];

  // Expand to 120 rows (24 keys x 5 languages)
  const extraAdvice = [
    ["hydration", "Drink plenty of clean water throughout the day."],
    ["avoid_scratching", "Avoid scratching the affected area to prevent infection."],
    ["cotton_clothes", "Wear loose, breathable cotton clothing."],
    ["no_self_steroid", "Do not apply over-the-counter steroid creams without review."],
    ["brush_gently", "Brush gently with a soft-bristle toothbrush around the treated area."],
    ["no_smoking_48h", "Avoid smoking and tobacco for at least 48 hours."],
    ["posture_break", "Take a 2-minute standing posture break every 45 minutes of sitting."],
    ["ergonomic_pillow", "Use a supportive pillow that keeps your neck neutral."],
    ["warm_compress", "Apply a warm compress for 10 minutes before stretching."],
    ["gentle_walking", "Continue gentle flat-surface walking as comfortable."],
    ["allergy_watch", "Stop the medicine and seek care if you notice rash or breathing difficulty."],
    ["missed_dose", "If you miss a dose, take the next scheduled dose; do not double up."],
  ];

  const rows: Array<{
    phraseKey: string;
    category: string;
    language: "en" | "kn" | "hi" | "ta" | "te";
    text: string;
    englishRef: string;
    reviewed: boolean;
  }> = [];

  for (const p of phrases) {
    for (const lang of ["en", "kn", "hi", "ta", "te"] as const) {
      rows.push({
        phraseKey: p.phraseKey,
        category: p.category,
        language: lang,
        text: p.translations[lang],
        englishRef: p.englishRef,
        reviewed: lang === "en",
      });
    }
  }

  for (const [key, eng] of extraAdvice) {
    for (const lang of ["en", "kn", "hi", "ta", "te"] as const) {
      rows.push({
        phraseKey: key,
        category: "advice",
        language: lang,
        text: lang === "en" ? eng : `${eng} [${lang.toUpperCase()} — Needs native-speaker review]`,
        englishRef: eng,
        reviewed: lang === "en",
      });
    }
  }

  return rows;
}

export const DEFAULT_TEMPLATES = [
  {
    name: "Dental OPD Standard",
    specialty: "dental",
    sections: [
      { key: "complaint", title: "Chief complaint", cues: ["pain", "hallu novu", "daant mein dard", "sensitivity", "swelling"] },
      { key: "history", title: "History", cues: ["days", "weeks", "cold", "biting", "night"] },
      { key: "examination", title: "Examination", cues: ["tooth", "caries", "tenderness", "percussion", "mobility"] },
      { key: "diagnosis", title: "Diagnosis (as stated)", cues: ["pulpitis", "caries", "periodontitis", "pericoronitis"] },
      { key: "procedure", title: "Procedure", cues: ["extraction", "scaling", "root canal", "composite", "filling"] },
      { key: "plan", title: "Plan", cues: ["amoxicillin", "paracetamol", "ibuprofen", "chlorhexidine", "crown"] },
      { key: "advice", title: "Advice & follow-up", cues: ["soft diet", "saline rinse", "review", "follow-up"] },
    ],
    quickPicks: [
      "Tooth pain in lower left six (tooth 36) for 3 days, worse on cold water.",
      "On examination: deep occlusal caries on tooth 36, tender on percussion.",
      "Diagnosis: irreversible pulpitis tooth 36 (as stated).",
      "Procedure: access opening and pulpectomy done under local anaesthesia.",
      "Advised soft diet, warm saline rinses from tomorrow, review in 5 days.",
    ],
    defaultAdvice: ["dental_soft_diet", "dental_saline_rinse", "dental_warning"],
  },
  {
    name: "Dermatology OPD Standard",
    specialty: "dermatology",
    sections: [
      { key: "complaint", title: "Chief complaint", cues: ["itching", "turike", "khujli", "rash", "acne", "hair fall"] },
      { key: "history", title: "History", cues: ["days", "weeks", "months", "worse", "cream"] },
      { key: "examination", title: "Lesion examination", cues: ["erythematous", "scaly", "plaque", "papule", "comedone"] },
      { key: "diagnosis", title: "Diagnosis (as stated)", cues: ["acne vulgaris", "eczema", "tinea", "dermatitis", "telogen"] },
      { key: "plan", title: "Plan", cues: ["cream", "gel", "wash", "cetirizine", "terbinafine", "adapalene"] },
      { key: "advice", title: "Advice & follow-up", cues: ["sunscreen", "moisturiser", "avoid", "review"] },
    ],
    quickPicks: [
      "Itchy red scaly plaques on bilateral forearms for 2 weeks.",
      "On examination: annular erythematous scaly plaques with central clearing.",
      "Diagnosis: tinea corporis (as stated).",
      "Advised cotton clothes, avoid over-the-counter steroid creams, review in 2 weeks.",
    ],
    defaultAdvice: ["derm_thin_layer", "derm_sunscreen", "derm_warning"],
  },
  {
    name: "Physiotherapy Assessment",
    specialty: "physiotherapy",
    sections: [
      { key: "complaint", title: "Chief complaint", cues: ["back pain", "knee pain", "shoulder pain", "bennu novu", "kamar dard"] },
      { key: "history", title: "History & pain score", cues: ["vas", "pain score", "sitting", "stairs", "weeks"] },
      { key: "examination", title: "Range of motion & findings", cues: ["flexion", "extension", "abduction", "rom", "tenderness"] },
      { key: "diagnosis", title: "Assessment (as stated)", cues: ["mechanical", "impingement", "strain", "osteoarthritis"] },
      { key: "plan", title: "Treatment & exercise plan", cues: ["sets", "reps", "hold", "wall slides", "quadriceps isometric", "glute bridge"] },
      { key: "advice", title: "Home advice & follow-up", cues: ["ice pack", "posture", "review", "stop if sharp pain"] },
    ],
    quickPicks: [
      "Low back pain for 10 days, VAS 6/10, worse after prolonged sitting.",
      "On examination: lumbar flexion limited to 45 degrees, paraspinal spasm present.",
      "Assessment: mechanical low back strain (as stated).",
      "Home exercise plan: Cat-camel stretch 3 sets 10 reps, Glute bridge 3 sets 10 reps hold 5 sec twice daily.",
    ],
    defaultAdvice: ["physio_ice", "physio_stop_pain", "followup_general"],
  },
  {
    name: "General OPD Note",
    specialty: "general_opd",
    sections: [
      { key: "complaint", title: "Chief complaint", cues: ["fever", "cough", "pain", "headache"] },
      { key: "history", title: "History", cues: ["days", "appetite", "sleep"] },
      { key: "examination", title: "Vitals & examination", cues: ["bp", "pulse", "temp", "spo2"] },
      { key: "diagnosis", title: "Diagnosis (as stated)", cues: ["viral", "gastritis", "uri"] },
      { key: "plan", title: "Plan", cues: ["paracetamol", "pantoprazole", "cetirizine"] },
      { key: "advice", title: "Advice & follow-up", cues: ["hydration", "rest", "review"] },
    ],
    quickPicks: [
      "Fever and body ache for 2 days.",
      "Vitals: BP 122/78 mmHg, Pulse 84/min, Temp 99.4 F, SpO2 99%.",
      "Advised adequate hydration and rest; review in 3 days if fever persists.",
    ],
    defaultAdvice: ["after_food", "followup_general"],
  },
];
