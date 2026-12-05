import React from 'react';

export function PeerlessLogo({ height = 38 }) {
  return (
    <svg
      height={height}
      viewBox="0 0 245 46"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Roy Hospital"
    >
      {/* Roy red wordmark */}
      <text
        x="4"
        y="33"
        fill="#e32227"
        fontFamily="Open Sans, Arial, sans-serif"
        fontWeight="700"
        fontSize="31"
        fontStyle="italic"
        letterSpacing="-0.6"
      >
        Roy
      </text>
      <text
        x="61"
        y="16"
        fill="#e32227"
        fontFamily="Open Sans, Arial, sans-serif"
        fontWeight="700"
        fontSize="9"
      >
        ®
      </text>

      {/* Thin vertical separator */}
      <line x1="74" y1="7" x2="74" y2="39" stroke="#cbd5e8" strokeWidth="1.5" />

      {/* Emblem box */}
      <rect x="84" y="9" width="26" height="26" rx="2" fill="#193d81" />
      <path d="M84 9 H99 L84 24 Z" fill="#e32227" />
      {/* White medical cross inside emblem */}
      <rect x="94.5" y="13.5" width="5" height="17" fill="#ffffff" />
      <rect x="88.5" y="19.5" width="17" height="5" fill="#ffffff" />

      {/* Hospital navy text */}
      <text
        x="118"
        y="33"
        fill="#222a68"
        fontFamily="Open Sans, Arial, sans-serif"
        fontWeight="700"
        fontSize="27"
        letterSpacing="-0.4"
      >
        Hospital
      </text>
    </svg>
  );
}

export function EyebrowLineDot() {
  return (
    <svg width="46" height="10" viewBox="0 0 46 10" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <line x1="0" y1="5" x2="39" y2="5" stroke="#b90808" strokeWidth="1.4" />
      <circle cx="41" cy="5" r="3.8" fill="#b90808" />
    </svg>
  );
}

export function PeerlessOneLogo() {
  return (
    <svg width="215" height="58" viewBox="0 0 215 58" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Three stylized running family figures in white */}
      <g stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="24" cy="18" r="3.2" fill="#ffffff" stroke="none" />
        <path d="M16 34 L22 25 L29 29 L33 23" />
        <path d="M22 25 L19 39" />
        <circle cx="38" cy="17" r="3.2" fill="#ffffff" stroke="none" />
        <path d="M30 33 L36 24 L43 28 L47 22" />
        <path d="M36 24 L33 38" />
        <circle cx="52" cy="16" r="3.4" fill="#ffffff" stroke="none" />
        <path d="M44 33 L50 23 L57 27 L62 21" />
        <path d="M50 23 L47 39" />
      </g>
      <text
        x="74"
        y="37"
        fill="#ffffff"
        fontFamily="Open Sans, Arial, sans-serif"
        fontWeight="700"
        fontSize="30"
        fontStyle="italic"
      >
        Roy
      </text>
      <text
        x="128"
        y="20"
        fill="#ffffff"
        fontFamily="Open Sans, Arial, sans-serif"
        fontWeight="600"
        fontSize="7"
      >
        TM
      </text>
      <text
        x="140"
        y="38"
        fill="#ffffff"
        fontFamily="Georgia, serif"
        fontWeight="700"
        fontSize="30"
        fontStyle="italic"
      >
        one
      </text>
    </svg>
  );
}

export function PixiHealthBadge({ size = 46 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="32" r="28" fill="#ffffff" />
      <path d="M12 22 C18 10, 34 8, 44 15 L18 44 C10 38, 9 28, 12 22 Z" fill="#82c91e" />
      <path d="M48 18 C56 26, 56 42, 44 50 C34 56, 22 54, 18 48 L48 18 Z" fill="#0d6efd" />
      <text
        x="15"
        y="40"
        transform="rotate(-32 32 32)"
        fill="#ffffff"
        fontFamily="Poppins, sans-serif"
        fontWeight="800"
        fontSize="20"
      >
        RH
      </text>
    </svg>
  );
}
