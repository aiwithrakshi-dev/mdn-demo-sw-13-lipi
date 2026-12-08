import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { RELOCK_IDLE_MS } from "@shared/const";

export interface AuthMeResponse {
  user: {
    id: string;
    email: string;
    name: string;
    platformRole: string;
    locale: string;
    theme: string;
  } | null;
  org?: {
    id: string;
    name: string;
    specialty: string;
    address: string;
    pinCode: string;
    phone: string;
    logoUrl: string | null;
    letterhead: Record<string, string>;
    hfrId: string | null;
    languages: string[];
    audioRetentionDays: number;
    isDemo: boolean;
    onboardingCompleted: boolean;
  } | null;
  role?: string | null;
  clinician?: {
    id: string;
    displayName: string;
    profession: string;
    qualifications: string;
    council: string;
    registrationNo: string;
    emergencyPhone: string | null;
    canPrescribe: boolean;
  } | null;
  memberships?: Array<{ orgId: string; orgName: string; specialty: string; role: string }>;
  demoMode: boolean;
}

interface AuthContextValue {
  data: AuthMeResponse | null;
  loading: boolean;
  locked: boolean;
  unlock: () => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  switchOrg: (orgId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AuthMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<AuthMeResponse>("/auth/me");
      setData(res);
    } catch {
      setData({ user: null, demoMode: true });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Quick re-lock after 10 minutes idle on shared clinic computers
  useEffect(() => {
    if (!data?.user) {
      setLocked(false);
      return;
    }
    let timer = window.setTimeout(() => setLocked(true), RELOCK_IDLE_MS);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setLocked(true), RELOCK_IDLE_MS);
    };
    window.addEventListener("pointerdown", reset, { passive: true });
    window.addEventListener("keydown", reset, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [data?.user]);

  const logout = useCallback(async () => {
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
    setLocked(false);
    await refresh();
  }, [refresh]);

  const switchOrg = useCallback(
    async (orgId: string) => {
      await apiFetch("/auth/switch-org", { method: "POST", json: { orgId } });
      await refresh();
    },
    [refresh]
  );

  return (
    <AuthContext.Provider
      value={{
        data,
        loading,
        locked,
        unlock: () => setLocked(false),
        refresh,
        logout,
        switchOrg,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useLipiAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useLipiAuth must be used inside AuthProvider");
  return ctx;
}
