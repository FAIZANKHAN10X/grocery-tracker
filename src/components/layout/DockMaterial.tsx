"use client";

import { useEffect, useState } from "react";

const lensMap = "/images/dock-lens-map.png";

// The approved map leaves the center clear and displaces the backdrop at the
// rim. Clamp only the extreme backdrop tones so the tint still supports text
// contrast even over black in light mode or white in dark mode.
function toneTable(clamp: (sample: number) => number) {
  return Array.from({ length: 17 }, (_, index) => clamp(index / 16)).join(" ");
}

const lightTones = toneTable(sample => Math.max(sample, 9 / 16));
const darkTones = toneTable(sample => Math.min(sample, 5 / 16));

function supportsDockRefraction() {
  const { userAgent, maxTouchPoints } = navigator;
  // Accepting the CSS syntax does not prove the engine renders displacement.
  // Enable the optical path only on known Chromium profiles, excluding iPad
  // desktop mode as well as the mobile iOS user agents.
  const chromium = /\b(?:Chrome|Chromium|HeadlessChrome)\/\d+/.test(userAgent);
  const ios = /\b(?:iPhone|iPad|iPod)\b/.test(userAgent)
    || (/\bMacintosh\b/.test(userAgent) && maxTouchPoints > 1);
  return chromium && !ios
    && CSS.supports("backdrop-filter", "blur(1px)")
    && CSS.supports("backdrop-filter", "url(#dock-refraction-light)");
}

function BackdropLens({ id, tones }: { id: string; tones: string }) {
  return (
    <filter id={id} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feImage href={lensMap} width="100%" height="100%" preserveAspectRatio="none" result="lens" />
      <feDisplacementMap in="SourceGraphic" in2="lens" scale="19" xChannelSelector="R" yChannelSelector="G" />
      <feComponentTransfer>
        <feFuncR type="table" tableValues={tones} />
        <feFuncG type="table" tableValues={tones} />
        <feFuncB type="table" tableValues={tones} />
      </feComponentTransfer>
    </filter>
  );
}

export function DockMaterial() {
  const [refractionReady, setRefractionReady] = useState(false);

  useEffect(() => {
    if (!supportsDockRefraction()) return;
    let active = true;
    const image = new Image();
    image.src = lensMap;
    void image.decode().then(
      () => {
        if (active) setRefractionReady(true);
      },
      () => {
        // The CSS frost layer stays in place if the map cannot be decoded.
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <div
        aria-hidden
        className="dock-material absolute inset-0 rounded-full"
        data-refraction={refractionReady || undefined}
      />
      {refractionReady ? (
        <svg aria-hidden focusable="false" width="0" height="0" className="pointer-events-none absolute">
          <defs>
            <BackdropLens id="dock-refraction-light" tones={lightTones} />
            <BackdropLens id="dock-refraction-dark" tones={darkTones} />
          </defs>
        </svg>
      ) : null}
    </>
  );
}
