import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  ChevronDown,
  FileText,
  Lock,
  LogOut,
  Mic,
  Moon,
  Palette,
  Pill,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  X,
} from "lucide-react";
import { APP_NAME, APP_NAME_KANNADA } from "@shared/const";
import { useLipiAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { apiFetch } from "@/lib/api";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data, locked, unlock, logout, switchOrg } = useLipiAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [demoDismissed, setDemoDismissed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdPatients, setCmdPatients] = useState<Array<{ id: string; name: string; phone: string; patientCode: string }>>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<Array<{ id: string; title: string; body: string; href?: string; readAt?: string }>>([]);
  const [relockPass, setRelockPass] = useState("");
  const [relockErr, setRelockErr] = useState("");

  const isAdmin = data?.user?.platformRole === "platform_admin";
  const role = data?.role || "owner";

  // Ctrl/Cmd + K global command menu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!cmdOpen || isAdmin) return;
    apiFetch<{ patients: Array<{ id: string; name: string; phone: string; patientCode: string }> }>(
      `/patients?q=${encodeURIComponent(cmdQuery)}`
    )
      .then((res) => setCmdPatients(res.patients.slice(0, 8)))
      .catch(() => {});
  }, [cmdOpen, cmdQuery, isAdmin]);

  useEffect(() => {
    if (!data?.org || isAdmin) return;
    apiFetch<{ notifications: typeof notifs }>("/notifications")
      .then((res) => setNotifs(res.notifications))
      .catch(() => {});
  }, [data?.org, isAdmin, location.pathname]);

  const navItems = isAdmin
    ? [
        { to: "/admin", label: "Overview", icon: Shield },
        { to: "/admin/organizations", label: "Organizations", icon: Users },
        { to: "/admin/users", label: "Users", icon: Users },
        { to: "/admin/system", label: "System health", icon: Activity },
      ]
    : [
        { to: "/app", label: "Today", icon: CalendarClock },
        { to: "/app/patients", label: "Patients", icon: Users },
        { to: "/app/follow-ups", label: "Follow-ups", icon: CalendarClock },
        { to: "/app/analytics", label: "Analytics", icon: BarChart3 },
        { to: "/app/templates", label: "Templates", icon: FileText },
        { to: "/app/vocabulary", label: "Vocabulary", icon: BookOpen },
        { to: "/app/formulary", label: "Formulary", icon: Pill },
        { to: "/app/activity", label: "Activity", icon: Activity },
        { to: "/app/settings", label: "Settings", icon: Settings },
        { to: "/app/design-system", label: "Design system", icon: Palette },
      ];

  const handleRelockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRelockErr("");
    try {
      await apiFetch("/auth/relock-verify", { method: "POST", json: { password: relockPass } });
      setRelockPass("");
      unlock();
    } catch {
      setRelockErr("Incorrect password. Try again.");
    }
  };

  const unreadCount = notifs.filter((n) => !n.readAt).length;

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-line bg-surface z-20">
        <div className="flex h-16 items-center justify-between border-b border-line px-4">
          <Link to={isAdmin ? "/admin" : "/app"} className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-paper">
              <span className="h-5 w-[2px] bg-primary" />
            </span>
            <span className="text-[18px] font-bold tracking-tight text-ink">
              {APP_NAME} <span className="text-[13px] font-normal text-ink-2">{APP_NAME_KANNADA}</span>
            </span>
          </Link>
        </div>

        {/* Clinic Switcher */}
        {!isAdmin && data?.org && (
          <div className="border-b border-line p-3">
            <label htmlFor="clinic-switcher" className="sr-only">
              Active clinic
            </label>
            <div className="relative">
              <select
                id="clinic-switcher"
                value={data.org.id}
                onChange={(e) => switchOrg(e.target.value)}
                className="h-10 w-full appearance-none rounded-[var(--radius-sm)] border border-line bg-surface-2 pl-3 pr-8 text-[13px] font-semibold text-ink"
              >
                {(data.memberships || []).map((m) => (
                  <option key={m.orgId} value={m.orgId}>
                    {m.orgName}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-ink-2" />
            </div>
            <p className="mt-1 px-1 text-[12px] capitalize text-ink-2">
              {data.org.specialty.replace("_", " ")} · {role.replace("_", " ")}
            </p>
          </div>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main navigation">
          {navItems.map((item) => {
            const active =
              item.to === "/app" || item.to === "/admin"
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex h-10 items-center gap-2.5 rounded-[var(--radius-md)] px-3 text-[14px] font-medium transition-colors ${
                  active
                    ? "bg-[var(--primary-tint)] text-primary"
                    : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line p-3 space-y-2">
          <div className="flex items-center justify-between px-2">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-ink">{data?.user?.name}</p>
              <p className="truncate text-[12px] text-ink-2">{data?.user?.email}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col md:pl-60">
        {/* Top Bar */}
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link to={isAdmin ? "/admin" : "/app"} className="flex items-center gap-1.5 font-bold text-ink md:hidden">
              <span className="h-4 w-[2px] bg-primary" />
              <span>{APP_NAME}</span>
            </Link>
            {!isAdmin && (
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="flex h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-surface-2 px-3 text-[13px] text-ink-2 hover:text-ink"
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Search patients or phone...</span>
                <kbd className="hidden rounded border border-line bg-surface px-1.5 text-[11px] font-mono sm:inline">
                  Ctrl K
                </kbd>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {!isAdmin && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((p) => !p)}
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-[var(--radius-md)] border border-line bg-surface p-3 shadow-[var(--shadow-2)] z-30">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-ink">Notifications</span>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-ink-2 hover:text-ink">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {notifs.length === 0 ? (
                      <p className="py-4 text-center text-[13px] text-ink-2">No notifications yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {notifs.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              apiFetch(`/notifications/${n.id}/read`, { method: "POST" }).catch(() => {});
                              setNotifOpen(false);
                              if (n.href) navigate(n.href);
                            }}
                            className="w-full rounded-[var(--radius-sm)] border border-line bg-paper p-2.5 text-left hover:bg-surface-2"
                          >
                            <p className="text-[13px] font-semibold text-ink">{n.title}</p>
                            <p className="text-[12px] text-ink-2">{n.body}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Demo Workspace Banner */}
        {!isAdmin && data?.org?.isDemo && !demoDismissed && (
          <div className="flex items-center justify-between gap-3 border-b border-line bg-[var(--draft-tint)] px-4 py-2 text-[13px] text-ink md:px-6">
            <span>
              Demo workspace with fictional patients. Reset it any time in{" "}
              <Link to="/app/settings" className="font-semibold text-primary underline">
                Settings → Data
              </Link>
              .
            </span>
            <button
              type="button"
              onClick={() => setDemoDismissed(true)}
              aria-label="Dismiss demo notice"
              className="text-ink-2 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Main Page Container */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 pb-24 md:p-6 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      {!isAdmin && (
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-20 flex h-16 items-center justify-around border-t border-line bg-surface px-2 md:hidden"
        >
          <Link to="/app" className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-ink-2">
            <CalendarClock className="h-5 w-5" />
            <span>Today</span>
          </Link>
          <Link to="/app/patients" className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-ink-2">
            <Users className="h-5 w-5" />
            <span>Patients</span>
          </Link>
          <Link
            to="/app"
            aria-label="Start consult"
            className="flex h-12 w-12 -translate-y-2 items-center justify-center rounded-full bg-primary text-on-primary shadow-[var(--shadow-2)]"
          >
            <Mic className="h-5 w-5" />
          </Link>
          <Link to="/app/follow-ups" className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-ink-2">
            <CalendarClock className="h-5 w-5" />
            <span>Follow-ups</span>
          </Link>
          <Link to="/app/settings" className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-ink-2">
            <Settings className="h-5 w-5" />
            <span>Settings</span>
          </Link>
        </nav>
      )}

      {/* Command Menu (Ctrl/Cmd + K) */}
      {cmdOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-20">
          <div className="w-full max-w-lg rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-[var(--shadow-2)]">
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <Search className="h-4 w-4 text-ink-2" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search patients by name, code, or phone..."
                className="flex-1 bg-transparent text-[15px] text-ink outline-none"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="text-ink-2 hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
              {cmdPatients.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-ink-2">No matching patients found.</p>
              ) : (
                cmdPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      navigate(`/app/patients/${p.id}`);
                    }}
                    className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-3 py-2 text-left hover:bg-surface-2"
                  >
                    <div>
                      <p className="text-[14px] font-medium text-ink">{p.name}</p>
                      <p className="font-mono text-[12px] text-ink-2">{p.patientCode}</p>
                    </div>
                    <span className="font-mono text-[12px] text-ink-2">{p.phone}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Re-Lock Screen (10 minutes idle on shared clinic computer) */}
      {locked && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-paper/95 p-4">
          <form
            onSubmit={handleRelockSubmit}
            className="w-full max-w-sm rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-[var(--shadow-2)]"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--primary-tint)] text-primary">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[17px] font-semibold text-ink">Screen locked for privacy</h2>
                <p className="text-[13px] text-ink-2">{data?.user?.email}</p>
              </div>
            </div>
            <label className="block text-[13px] font-medium text-ink">Enter password to resume</label>
            <input
              type="password"
              required
              value={relockPass}
              onChange={(e) => setRelockPass(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-surface-2 px-3 text-[14px] text-ink"
            />
            {relockErr && <p className="mt-2 text-[13px] text-alert">{relockErr}</p>}
            <button
              type="submit"
              className="mt-4 h-10 w-full rounded-[var(--radius-md)] bg-primary text-[14px] font-medium text-on-primary"
            >
              Unlock workspace
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
