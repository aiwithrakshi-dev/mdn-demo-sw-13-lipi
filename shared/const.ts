export const APP_NAME = "Lipi";
export const APP_NAME_KANNADA = "ಲಿಪಿ";
export const APP_NAME_HINDI = "लिपि";
export const SESSION_COOKIE_NAME = "lp_session";
export const COOKIE_NAME = SESSION_COOKIE_NAME;
export const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;
export const SESSION_IDLE_MS = 1000 * 60 * 60 * 12; // 12 hours
export const SESSION_MAX_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
export const RELOCK_IDLE_MS = 1000 * 60 * 10; // 10 minutes
export const AXIOS_TIMEOUT_MS = 30_000;
export const UNAUTHED_ERR_MSG = "Please sign in to continue.";
export const NOT_ADMIN_ERR_MSG = "You do not have permission for this action.";
export const OAUTH_STATE_COOKIE = "__Host-oauth_state";
export type OAuthState = { redirectUri: string; nonce?: string };
export const encodeOAuthState = (state: OAuthState): string => btoa(JSON.stringify(state));
export const decodeOAuthState = (state: string): OAuthState => {
  try {
    const parsed = JSON.parse(atob(state));
    if (parsed && typeof parsed.redirectUri === "string") return parsed;
  } catch {
    return { redirectUri: "" };
  }
  return { redirectUri: "" };
};

export const SUPPORTED_LANGUAGES = [
  { code: "en", bcp47: "en-IN", label: "English", nativeLabel: "English" },
  { code: "kn", bcp47: "kn-IN", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  { code: "hi", bcp47: "hi-IN", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "ta", bcp47: "ta-IN", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "te", bcp47: "te-IN", label: "Telugu", nativeLabel: "తెలుగు" },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"];

export const SPECIALTIES = [
  { value: "dental", label: "Dental" },
  { value: "dermatology", label: "Dermatology" },
  { value: "physiotherapy", label: "Physiotherapy" },
  { value: "general_opd", label: "General OPD" },
] as const;

export type Specialty = (typeof SPECIALTIES)[number]["value"];

export const CONSULT_STATUSES = [
  "waiting",
  "in_consult",
  "drafting",
  "needs_review",
  "signed",
  "amended",
] as const;

export type ConsultStatus = (typeof CONSULT_STATUSES)[number];

export const ROLES = [
  "owner",
  "prescriber",
  "therapist",
  "front_desk",
] as const;

export type OrgRole = (typeof ROLES)[number];

export const DEMO_ACCOUNTS = [
  { label: "Dr. Meera Kulkarni", email: "owner@smilestudio.demo", password: "Demo@12345", clinic: "Smile Studio Dental", role: "Owner · Dentist" },
  { label: "Dr. Karthik Shetty", email: "dentist@smilestudio.demo", password: "Demo@12345", clinic: "Smile Studio Dental", role: "Dentist" },
  { label: "Rekha Nair", email: "frontdesk@smilestudio.demo", password: "Demo@12345", clinic: "Smile Studio Dental", role: "Front desk" },
  { label: "Dr. Priya Iyer", email: "owner@twacha.demo", password: "Demo@12345", clinic: "Twacha Skin", role: "Owner · Dermatologist" },
  { label: "Dr. Arjun Reddy", email: "owner@chalana.demo", password: "Demo@12345", clinic: "Chalana Physio", role: "Owner · Physio" },
  { label: "Kavya Rao", email: "therapist@chalana.demo", password: "Demo@12345", clinic: "Chalana Physio", role: "Physiotherapist" },
  { label: "Platform Admin", email: "admin@lipi.demo", password: "Demo@12345", clinic: "Lipi Platform", role: "Admin (Zero PHI)" },
] as const;
