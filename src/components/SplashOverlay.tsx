"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

interface SplashOverlayProps {
  oncePerSession: boolean;
  storageKey: string;
}

export function SplashOverlay({
  oncePerSession,
  storageKey,
}: SplashOverlayProps) {
  const [dismissed, setDismissed] = useState(false);
  const dismissedRef = useRef(false);
  const skippingRef = useRef(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const grainRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  const unmount = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    document.documentElement.setAttribute("data-splash", "hidden");
    setDismissed(true);
  }, []);

  /**
   * Tap-to-skip freezes the exact in-flight computed blur/alpha/opacity values
   * before dropping the keyframe animation, then transitions smoothly to 0
   * over ~0.3s so skipping never pops or cuts abruptly.
   */
  const startSkip = useCallback(() => {
    if (dismissedRef.current || skippingRef.current) return;
    skippingRef.current = true;

    const root = rootRef.current;
    const base = baseRef.current;
    const center = centerRef.current;
    const glow = glowRef.current;
    const grain = grainRef.current;
    const text = textRef.current;

    if (!root || !base || !center || !glow || !grain || !text) {
      unmount();
      return;
    }

    const baseStyle = getComputedStyle(base);
    const centerStyle = getComputedStyle(center);
    const glowStyle = getComputedStyle(glow);
    const grainStyle = getComputedStyle(grain);
    const textStyle = getComputedStyle(text);

    const baseBlur = baseStyle.getPropertyValue("--splash-blur-base").trim() || "0px";
    const baseAlpha = baseStyle.getPropertyValue("--splash-alpha").trim() || "0";
    const baseOpacity = baseStyle.opacity;
    const centerBlur =
      centerStyle.getPropertyValue("--splash-blur-center").trim() || "0px";
    const centerAlpha = centerStyle.getPropertyValue("--splash-alpha").trim() || "0";
    const centerOpacity = centerStyle.opacity;
    const glowOpacity = glowStyle.opacity;
    const grainOpacity = grainStyle.opacity;
    const textOpacity = textStyle.opacity;

    const supportsBackdrop =
      typeof CSS !== "undefined" &&
      (CSS.supports("backdrop-filter", "blur(1px)") ||
        CSS.supports("-webkit-backdrop-filter", "blur(1px)"));

    // Pin the current midpoint values before disabling the keyframe animations.
    base.style.setProperty("--splash-blur-base", baseBlur);
    base.style.setProperty("--splash-alpha", baseAlpha);
    center.style.setProperty("--splash-blur-center", centerBlur);
    center.style.setProperty("--splash-alpha", centerAlpha);
    glow.style.opacity = glowOpacity;
    grain.style.opacity = grainOpacity;
    text.style.opacity = textOpacity;

    if (!supportsBackdrop) {
      base.style.opacity = baseOpacity;
      center.style.opacity = centerOpacity;
    }

    root.setAttribute("data-skipping", "true");

    // Force a style flush so transitions always start from the pinned values.
    void center.offsetWidth;

    const isAlreadyClear = supportsBackdrop
      ? Number.parseFloat(centerBlur) <= 0.1 && Number.parseFloat(centerAlpha) <= 0.01
      : Number.parseFloat(baseOpacity) <= 0.01;

    if (isAlreadyClear) {
      unmount();
      return;
    }

    base.style.setProperty("--splash-blur-base", "0px");
    base.style.setProperty("--splash-alpha", "0");
    center.style.setProperty("--splash-blur-center", "0px");
    center.style.setProperty("--splash-alpha", "0");
    glow.style.opacity = "0";
    grain.style.opacity = "0";
    text.style.opacity = "0";

    if (!supportsBackdrop) {
      base.style.opacity = "0";
      center.style.opacity = "0";
    }
  }, [unmount]);

  useLayoutEffect(() => {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      unmount();
      return;
    }

    // Only run when the inline pre-paint script activated the splash on a
    // real full page load — never on soft in-app navigation back to "/".
    if (document.documentElement.getAttribute("data-splash") !== "active") {
      unmount();
      return;
    }

    if (oncePerSession) {
      try {
        sessionStorage.setItem(storageKey, "1");
      } catch {
        // If sessionStorage is blocked, still play the splash for this load.
      }
    }
  }, [oncePerSession, storageKey, unmount]);

  if (dismissed) {
    return null;
  }

  return (
    <div
      ref={rootRef}
      id="shudhai-splash"
      role="dialog"
      aria-label="Enigma QnA"
      tabIndex={-1}
      onClick={startSkip}
      onKeyDown={(event) => {
        if (
          event.key === "Escape" ||
          event.key === "Enter" ||
          event.key === " "
        ) {
          event.preventDefault();
          startSkip();
        }
      }}
      className="fixed inset-0 z-50 flex cursor-pointer select-none flex-col items-center justify-center px-6 text-center"
    >
      <div
        ref={glowRef}
        className="shudhai-splash-glow pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        ref={baseRef}
        className="shudhai-splash-base pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        ref={centerRef}
        onAnimationEnd={(event) => {
          if (
            event.target === event.currentTarget &&
            (event.animationName === "shudhai-splash-center-anim" ||
              event.animationName === "shudhai-splash-glow-anim")
          ) {
            unmount();
          }
        }}
        onTransitionEnd={(event) => {
          if (
            skippingRef.current &&
            event.target === event.currentTarget &&
            (event.propertyName === "--splash-blur-center" ||
              event.propertyName === "--splash-alpha" ||
              event.propertyName === "opacity")
          ) {
            unmount();
          }
        }}
        className="shudhai-splash-center pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        ref={grainRef}
        className="shudhai-splash-grain pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <div ref={textRef} className="shudhai-splash-text relative z-10 max-w-xl">
        <p className="text-[11px] font-normal uppercase tracking-[0.32em] text-[var(--text-muted)]">
          Enigma QnA
        </p>
        <p className="mt-3.5 text-2xl font-light leading-[1.3] tracking-[-0.015em] text-[var(--text)] sm:text-4xl">
          Ask or answer any question
        </p>
      </div>
    </div>
  );
}
