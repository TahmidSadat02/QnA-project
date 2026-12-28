"use client";

import { useEffect } from "react";

const STORAGE_KEY = "color-scheme";

function getSystemScheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function setMetaScheme(value: "light dark" | "light" | "dark"): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", value);
  }
}

export function ThemeToggle() {
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      if (event.newValue === "light" || event.newValue === "dark") {
        setMetaScheme(event.newValue);
      } else {
        setMetaScheme("light dark");
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const handleToggle = () => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const currentMeta = meta?.getAttribute("content");
    const systemScheme = getSystemScheme();
    const currentlyRendered =
      currentMeta === "light" || currentMeta === "dark"
        ? currentMeta
        : systemScheme;

    const target = currentlyRendered === "dark" ? "light" : "dark";

    if (target === systemScheme) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Storage unavailable; still update the current page meta.
      }
      setMetaScheme("light dark");
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // Storage unavailable; still update the current page meta.
      }
      setMetaScheme(target);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="inline-flex min-h-9 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
    >
      <span className="theme-label-to-dark">
        <span className="visually-hidden">Switch to </span>Dark
      </span>
      <span className="theme-label-to-light">
        <span className="visually-hidden">Switch to </span>Light
      </span>
    </button>
  );
}
