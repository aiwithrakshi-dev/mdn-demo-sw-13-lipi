import React, { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { MOTION } from "./tokens";

gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollToPlugin);

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (!ref.current) return;
        gsap.fromTo(
          ref.current,
          { opacity: 0, y: MOTION.distance },
          {
            opacity: 1,
            y: 0,
            duration: MOTION.dur.md,
            delay,
            ease: MOTION.ease.enter,
            clearProps: "transform",
          }
        );
      });
    },
    { scope: ref }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function Stagger({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (!ref.current) return;
        const items = Array.from(ref.current.children).slice(0, MOTION.maxStaggerItems);
        if (items.length === 0) return;
        gsap.fromTo(
          items,
          { opacity: 0, y: MOTION.distance },
          {
            opacity: 1,
            y: 0,
            duration: MOTION.dur.sm,
            stagger: MOTION.stagger,
            ease: MOTION.ease.enter,
            clearProps: "transform",
          }
        );
      });
    },
    { scope: ref }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function DrawLine({
  trigger,
  className,
}: {
  trigger: boolean;
  className?: string;
}) {
  const pathRef = useRef<SVGPathElement>(null);

  useGSAP(
    () => {
      if (!trigger || !pathRef.current) return;
      const len = pathRef.current.getTotalLength();
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          pathRef.current,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            duration: MOTION.dur.lg,
            ease: MOTION.ease.emphasis,
          }
        );
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(pathRef.current, { strokeDasharray: len, strokeDashoffset: 0 });
      });
    },
    { dependencies: [trigger] }
  );

  return (
    <svg
      viewBox="0 0 220 36"
      width="220"
      height="36"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <path
        ref={pathRef}
        d="M8 26 C 36 8, 54 30, 82 18 C 110 6, 128 28, 158 17 C 178 10, 196 20, 212 16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function scrollToEvidence(container: HTMLElement | null, segmentId: string) {
  if (!container) return;
  const target = container.querySelector<HTMLElement>(`[data-segment-id="${segmentId}"]`);
  if (!target) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const top = target.offsetTop - container.clientHeight * 0.25;
  if (reduced) {
    container.scrollTop = Math.max(0, top);
    return;
  }
  gsap.to(container, {
    scrollTo: { y: Math.max(0, top) },
    duration: 0.4,
    ease: MOTION.ease.enter,
  });
}

export function pulseNotHeardElements(container: HTMLElement | null) {
  if (!container) return;
  const nodes = container.querySelectorAll<HTMLElement>("[data-not-heard='true']");
  if (nodes.length === 0) return;
  nodes[0].scrollIntoView({ behavior: "smooth", block: "center" });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;
  gsap.fromTo(
    nodes,
    { scale: 1 },
    {
      scale: 1.015,
      duration: MOTION.dur.sm,
      yoyo: true,
      repeat: 1,
      ease: MOTION.ease.enter,
      clearProps: "transform",
    }
  );
}
