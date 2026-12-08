import React, { Suspense, lazy, useEffect, useState } from "react";

const LipiSceneCanvas = lazy(() => import("./LipiSceneCanvas"));

function shouldUseFallback(): boolean {
  if (typeof window === "undefined") return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return true;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4) return true;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return true;
  } catch {
    return true;
  }
  return false;
}

function StaticNotebookPoster() {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center rounded-lg border border-line bg-surface p-6"
      role="img"
      aria-label="Many languages settling into one clear clinic page"
    >
      <svg viewBox="0 0 420 280" className="h-full max-h-[260px] w-full" fill="none">
        {/* Four muted multilingual ribbons */}
        <path d="M12 68 C 80 56, 125 96, 198 88" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
        <path d="M12 118 C 88 134, 130 110, 198 122" stroke="var(--signed)" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
        <path d="M12 168 C 82 152, 128 176, 198 158" stroke="var(--confirm)" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
        <path d="M12 214 C 86 220, 134 190, 198 194" stroke="var(--draft)" strokeWidth="4" strokeLinecap="round" opacity="0.85" />

        {/* Clean notebook page */}
        <rect x="206" y="24" width="184" height="232" rx="10" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
        <rect x="234" y="24" width="2.5" height="232" fill="var(--primary)" />
        <line x1="252" y1="68" x2="366" y2="68" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        <line x1="252" y1="100" x2="352" y2="100" stroke="var(--ink-2)" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
        <line x1="252" y1="130" x2="362" y2="130" stroke="var(--ink-2)" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
        <line x1="252" y1="160" x2="334" y2="160" stroke="var(--ink-2)" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
        <line x1="252" y1="192" x2="356" y2="192" stroke="var(--ink-2)" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
        <path d="M252 228 C 270 218, 286 234, 306 224 C 318 218, 330 228, 342 222" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function LipiScene({
  mode = "hero",
  progress = 0.65,
  className = "h-[320px] w-full",
}: {
  mode?: "hero" | "auth" | "onboarding";
  progress?: number;
  className?: string;
}) {
  const [fallback, setFallback] = useState(true);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setFallback(shouldUseFallback());
    const updateTheme = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    updateTheme();
    const obs = new MutationObserver(updateTheme);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  return (
    <div className={className}>
      {fallback ? (
        <StaticNotebookPoster />
      ) : (
        <Suspense fallback={<StaticNotebookPoster />}>
          <LipiSceneCanvas mode={mode} isDark={isDark} progress={progress} />
        </Suspense>
      )}
    </div>
  );
}
