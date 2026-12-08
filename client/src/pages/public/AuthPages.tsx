import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, KeyRound, Mail, UserPlus } from "lucide-react";
import { APP_NAME, APP_NAME_KANNADA, DEMO_ACCOUNTS } from "@shared/const";
import { apiFetch, ApiError } from "@/lib/api";
import { useLipiAuth } from "@/contexts/AuthContext";
import { LipiScene } from "@/components/scene/LipiScene";

export function LoginPage() {
  const { refresh } = useLipiAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submitLogin = async (loginEmail: string, loginPassword: string) => {
    setErr("");
    setBusy(true);
    try {
      await apiFetch("/auth/login", {
        method: "POST",
        json: { email: loginEmail, password: loginPassword },
      });
      await refresh();
      const me = await apiFetch<{ user: { platformRole: string } | null }>("/auth/me");
      navigate(me.user?.platformRole === "platform_admin" ? "/admin" : "/app");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink grid lg:grid-cols-12">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:col-span-6">
        <div className="mx-auto w-full max-w-md space-y-6">
          <Link to="/" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 hover:text-ink">
            <ArrowLeft className="h-4 w-4" />
            Back to {APP_NAME}
          </Link>

          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink">Sign in to {APP_NAME}</h1>
            <p className="mt-1 text-[14px] text-ink-2">
              {APP_NAME_KANNADA} · Clinical documentation workspace
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitLogin(email, password);
            }}
            className="space-y-4 rounded-[var(--radius-lg)] border border-line bg-surface p-6"
          >
            <div>
              <label htmlFor="login-email" className="block text-[13px] font-medium text-ink">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px] text-ink"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-[13px] font-medium text-ink">
                  Password
                </label>
                <Link to="/forgot-password" className="text-[12px] font-medium text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px] text-ink"
              />
            </div>

            {err && (
              <p role="alert" className="rounded-[var(--radius-sm)] bg-[var(--alert-tint)] px-3 py-2 text-[13px] text-alert">
                {err}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-[var(--radius-md)] bg-primary text-[14px] font-semibold text-on-primary hover:opacity-95 disabled:opacity-50"
            >
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>

          {/* Demo Accounts Quick-Fill Chips */}
          <div className="rounded-[var(--radius-md)] border border-line bg-surface p-4 space-y-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-2">
              Demo clinic accounts (password: Demo@12345)
            </p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.password);
                  }}
                  className="rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 py-2 text-left hover:bg-surface-2"
                >
                  <p className="truncate text-[13px] font-semibold text-ink">{acc.label}</p>
                  <p className="truncate text-[11px] text-ink-2">{acc.clinic} · {acc.role}</p>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-[13px] text-ink-2">
            New clinic?{" "}
            <Link to="/signup" className="font-semibold text-primary hover:underline">
              Create clinic account
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden lg:flex lg:col-span-6 flex-col justify-center bg-surface border-l border-line p-12">
        <div className="mx-auto w-full max-w-md space-y-6">
          <LipiScene mode="auth" className="h-[320px]" />
          <div className="space-y-2">
            <h2 className="text-[20px] font-semibold text-ink">Calm clinical notes, verified by you</h2>
            <p className="text-[14px] leading-6 text-ink-2">
              Sign in as a dentist, dermatologist, physiotherapist, receptionist, or clinic admin to explore full
              role-based workflows across three seeded Indian clinics.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SignupPage() {
  const { refresh } = useLipiAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    clinicName: "",
    specialty: "dental",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await apiFetch("/auth/signup", { method: "POST", json: form });
      await refresh();
      navigate("/app/onboarding");
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Could not create account.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink grid lg:grid-cols-12">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:col-span-6">
        <div className="mx-auto w-full max-w-md space-y-6">
          <Link to="/" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 hover:text-ink">
            <ArrowLeft className="h-4 w-4" />
            Back to {APP_NAME}
          </Link>
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink">Create your clinic workspace</h1>
            <p className="mt-1 text-[14px] text-ink-2">Set up your clinic in under 2 minutes. Demo plan, no billing.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 rounded-[var(--radius-lg)] border border-line bg-surface p-6">
            <div>
              <label className="block text-[13px] font-medium text-ink">Your full name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Dr. Meera Kulkarni"
                className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink">Clinic name</label>
              <input
                required
                value={form.clinicName}
                onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                placeholder="Indiranagar Dental Care"
                className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink">Primary specialty</label>
              <select
                value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
              >
                <option value="dental">Dental clinic</option>
                <option value="dermatology">Dermatology clinic</option>
                <option value="physiotherapy">Physiotherapy clinic</option>
                <option value="general_opd">General OPD</option>
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink">Work email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink">Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
              />
            </div>
            {err && <p className="rounded-[var(--radius-sm)] bg-[var(--alert-tint)] px-3 py-2 text-[13px] text-alert">{err}</p>}
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-[var(--radius-md)] bg-primary text-[14px] font-semibold text-on-primary disabled:opacity-50"
            >
              {busy ? "Creating clinic..." : "Create clinic & continue"}
            </button>
          </form>

          <p className="text-center text-[13px] text-ink-2">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
      <div className="hidden lg:flex lg:col-span-6 items-center justify-center bg-surface border-l border-line p-12">
        <div className="w-full max-w-md">
          <LipiScene mode="auth" className="h-[320px]" />
        </div>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<{ message: string; demoResetLink?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ message: string; demoResetLink?: string }>("/auth/forgot-password", {
      method: "POST",
      json: { email },
    });
    setResult(res);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-4">
        <div className="flex items-center gap-2 text-primary">
          <Mail className="h-5 w-5" />
          <h1 className="text-[22px] font-bold text-ink">Reset your password</h1>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-ink">Account email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
            />
          </div>
          <button type="submit" className="h-10 w-full rounded-[var(--radius-md)] bg-primary text-[14px] font-semibold text-on-primary">
            Send reset link
          </button>
        </form>
        {result && (
          <div className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-[13px] space-y-2">
            <p className="text-ink">{result.message}</p>
            {result.demoResetLink && (
              <Link to={result.demoResetLink} className="block font-semibold text-primary underline">
                Open demo reset link →
              </Link>
            )}
          </div>
        )}
        <Link to="/login" className="block text-center text-[13px] text-ink-2 hover:text-ink">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await apiFetch("/auth/reset-password", { method: "POST", json: { token, password } });
      setDone(true);
      setTimeout(() => navigate("/login"), 1200);
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Reset failed.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-4">
        <div className="flex items-center gap-2 text-primary">
          <KeyRound className="h-5 w-5" />
          <h1 className="text-[22px] font-bold text-ink">Choose a new password</h1>
        </div>
        {done ? (
          <p className="rounded-[var(--radius-sm)] bg-[var(--signed-tint)] p-3 text-[14px] text-signed">
            Password updated. Redirecting to sign in...
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password (min 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
            />
            {err && <p className="text-[13px] text-alert">{err}</p>}
            <button type="submit" className="h-10 w-full rounded-[var(--radius-md)] bg-primary text-[14px] font-semibold text-on-primary">
              Update password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function InviteAcceptPage() {
  const { token } = useParams();
  const { refresh } = useLipiAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await apiFetch(`/auth/invite/${token}/accept`, { method: "POST", json: { name, password } });
      await refresh();
      navigate("/app");
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Could not accept invite.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-6 space-y-4">
        <div className="flex items-center gap-2 text-primary">
          <UserPlus className="h-5 w-5" />
          <h1 className="text-[22px] font-bold text-ink">Accept clinic invitation</h1>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-ink">Your full name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink">Choose password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-[14px]"
            />
          </div>
          {err && <p className="text-[13px] text-alert">{err}</p>}
          <button type="submit" className="h-10 w-full rounded-[var(--radius-md)] bg-primary text-[14px] font-semibold text-on-primary">
            Join clinic
          </button>
        </form>
      </div>
    </div>
  );
}
