// Original, self-made artwork for the home page (no external images, so nothing to license or download).
import type { ReactNode } from "react";

/** Shown in place of the teacher's photo until VITE_PHOTO_URL is set. */
export function HeroArt() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" role="img" aria-label="كتب وقبعة تخرج">
      <circle cx="200" cy="205" r="178" className="fill-indigo-100" />
      <circle cx="200" cy="205" r="128" className="fill-white/60" />
      {/* books */}
      <rect x="92" y="296" width="216" height="36" rx="9" className="fill-indigo-600" />
      <rect x="108" y="262" width="184" height="34" rx="9" className="fill-pencil" />
      <rect x="86" y="228" width="200" height="34" rx="9" className="fill-indigo-300" />
      <rect x="112" y="308" width="70" height="5" rx="2.5" className="fill-white/70" />
      <rect x="128" y="274" width="54" height="5" rx="2.5" className="fill-white/70" />
      <rect x="104" y="240" width="62" height="5" rx="2.5" className="fill-white/70" />
      {/* graduation cap */}
      <path d="M150 168v34c0 14 22 26 50 26s50-12 50-26v-34l-50 22z" className="fill-slate-800" />
      <polygon points="200,112 306,154 200,196 94,154" className="fill-slate-900" />
      <path d="M306 154v46" className="stroke-pencil" strokeWidth="5" strokeLinecap="round" />
      <circle cx="306" cy="206" r="8" className="fill-pencil" />
      {/* sparkles */}
      <path d="M318 96v22M307 107h22" className="stroke-indigo-400" strokeWidth="4" strokeLinecap="round" />
      <path d="M74 120v14M67 127h14" className="stroke-pencil" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="330" cy="268" r="6" className="fill-indigo-300" />
      <circle cx="70" cy="214" r="5" className="fill-indigo-400" />
    </svg>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden {...stroke}>
      {children}
    </svg>
  );
}

export const icons = {
  live: (
    <Icon>
      <rect x="3" y="6" width="13" height="12" rx="2.5" />
      <path d="M16 10.5l5-3v9l-5-3z" />
    </Icon>
  ),
  assignment: (
    <Icon>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4M10 12h5M10 16h5" />
    </Icon>
  ),
  quiz: (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 12.5l2.2 2.2L15.5 10" />
    </Icon>
  ),
  course: (
    <Icon>
      <path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5z" />
      <path d="M12 6.5V19.5" />
    </Icon>
  ),
  parent: (
    <Icon>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19c.5-3 2.7-5 5.5-5s5 2 5.5 5" />
      <circle cx="17" cy="9.5" r="2.2" />
      <path d="M16.5 14.2c2.3.2 3.7 1.9 4 4.3" />
    </Icon>
  ),
  wallet: (
    <Icon>
      <rect x="3" y="6.5" width="18" height="12" rx="2.5" />
      <path d="M3 10h18M16.5 14.5h.01" />
    </Icon>
  ),
};
