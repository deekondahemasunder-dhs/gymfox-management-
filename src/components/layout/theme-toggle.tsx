"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const subscribeTheme = (cb: () => void) => {
  window.addEventListener("gymfox-theme", cb);
  return () => window.removeEventListener("gymfox-theme", cb);
};

/** Accessible Light/Dark theme toggle persisted in localStorage. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(
    subscribeTheme,
    () => window.localStorage.getItem("gymfox-theme") === "dark",
    () => false,
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const toggle = () => {
    const next = !dark;
    window.localStorage.setItem("gymfox-theme", next ? "dark" : "light");
    window.dispatchEvent(new Event("gymfox-theme"));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
