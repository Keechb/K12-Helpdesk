"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";

const STORAGE_KEY = "campusdesk-theme";
type ThemePreference = "system" | "light" | "dark";

const OPTIONS: {
  value: ThemePreference;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  { value: "system", label: "System", description: "Follow your device appearance", icon: <Monitor size={15} /> },
  { value: "light", label: "Light", description: "Always use the light theme", icon: <Sun size={15} /> },
  { value: "dark", label: "Dark", description: "Always use the dark theme", icon: <Moon size={15} /> },
];

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    // localStorage may be unavailable; fall back to system.
  }
  return "system";
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [systemDark, setSystemDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPreference(readPreference());
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(media.matches);
    const onChange = () => setSystemDark(media.matches);
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setPreference(readPreference());
    };
    media.addEventListener("change", onChange);
    window.addEventListener("storage", onStorage);
    setMounted(true);
    return () => {
      media.removeEventListener("change", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const dark = preference === "dark" || (preference === "system" && systemDark);
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.themePreference = preference;
    root.style.colorScheme = dark ? "dark" : "light";
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Ignore storage failures.
    }
  }, [preference, systemDark, mounted]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const resolvedDark = preference === "dark" || (preference === "system" && systemDark);
  const CurrentIcon = !mounted ? Monitor : preference === "system" ? Monitor : resolvedDark ? Moon : Sun;
  const currentLabel = !mounted
    ? "System"
    : preference === "system"
      ? `System · ${systemDark ? "dark" : "light"}`
      : OPTIONS.find((option) => option.value === preference)?.label ?? "System";

  return (
    <div className={`dropdown ${className}`} ref={ref}>
      <button
        type="button"
        className="icon-btn theme-toggle-btn"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Appearance: ${currentLabel}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`Appearance: ${currentLabel}`}
      >
        <CurrentIcon size={17} />
      </button>
      {open ? (
        <div className="dropdown-panel theme-panel" role="menu">
          <div className="panel-head">
            <div>
              <div className="panel-title">Appearance</div>
              <div className="panel-sub">Choose how CampusDesk looks</div>
            </div>
            <Sun size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div style={{ padding: 6 }}>
            {OPTIONS.map((option) => {
              const active = preference === option.value;
              const description =
                option.value === "system"
                  ? `Follow your device · currently ${systemDark ? "dark" : "light"}`
                  : option.description;
              return (
                <button
                  key={option.value}
                  type="button"
                  className={`theme-option ${active ? "active" : ""}`}
                  onClick={() => {
                    setPreference(option.value);
                    setOpen(false);
                  }}
                  role="menuitemradio"
                  aria-checked={active}
                >
                  <span className="theme-option-icon">{option.icon}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="theme-option-title">{option.label}</span>
                    <span className="theme-option-sub">{description}</span>
                  </span>
                  {active ? <Check size={15} className="theme-option-check" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
