"use client";

import { useEffect, useRef } from "react";
import { GymFoxLogo } from "./gymfox-logo";

export function BrandIntro({ active }: { active: boolean }) {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active || !element.current || !window.matchMedia("(width < 1024px) and (prefers-reduced-motion: no-preference)").matches) return;
    try {
      if (sessionStorage.getItem("gymfox-intro-seen")) return;
      sessionStorage.setItem("gymfox-intro-seen", "yes");
      element.current.dataset.playing = "true";
    } catch { /* Storage may be unavailable in a private browsing context. */ }
  }, [active]);

  return <div ref={element} className="gf-intro" aria-hidden="true">
    <div className="gf-intro-art" />
    <div className="gf-intro-content">
      <GymFoxLogo compact variant="dark" className="gf-intro-mark [&>svg]:size-24" />
      <div className="gf-intro-word">GYM<span className="text-primary">FOX</span></div>
      <div className="gf-intro-copy">
        <p className="mt-3 text-2xl font-bold tracking-tight">Welcome to GYMFOX</p>
        <p className="mt-1.5 text-sm text-slate-100">Power Your Fitness Business</p>
      </div>
      <div className="gf-intro-progress" />
    </div>
  </div>;
}
