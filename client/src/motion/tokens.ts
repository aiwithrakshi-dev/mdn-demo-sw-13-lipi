export const MOTION = {
  dur: {
    xs: 0.12,
    sm: 0.2,
    md: 0.32,
    lg: 0.5,
    hero: 1.0,
  },
  ease: {
    enter: "power2.out",
    exit: "power2.in",
    emphasis: "expo.out",
  },
  stagger: 0.04,
  maxStaggerItems: 12,
  distance: 8,
} as const;
