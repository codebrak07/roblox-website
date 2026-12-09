import {
useCallback,
useEffect,
useMemo,
useRef,
useState,
type CSSProperties,
type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { api } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
PRESETS,
SURPRISE_PREMISES,
SCRIPT_SYSTEM,
SCENE_SYSTEM,
buildAntigravityPrompt,
buildScriptText,
buildStoryJson,
chat,
countWords,
estSeconds,
loadDraft,
loadSettings,
parseScenes,
parseScript,
saveDraft,
saveSettings,
testConnection,
type Draft,
type SceneRow,
type Settings,
} from "./studio";
import brakCutout from "./assets/brak-cutout.png";
import posterGrid1 from "./assets/poster-grid-1.jpg";
import posterGrid2 from "./assets/poster-grid-2.jpg";
import posterGrid3 from "./assets/poster-grid-3.jpg";
import posterGrid4 from "./assets/poster-grid-4.jpg";
import posterGrid5 from "./assets/poster-grid-5.jpg";
import posterDuo1 from "./assets/poster-duo-1.jpg";
import posterDuo2 from "./assets/poster-duo-2.jpg";
import posterPark from "./assets/poster-park.jpg";

const FIELDS = actionFields<typeof Actions>();

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [isIn, setIsIn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsIn(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`reveal ${isIn ? "is-in" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function SectionHead({
  index,
  label,
  children,
}: {
  index: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <Reveal>
      <div data-depth="0.25">
      <p className="mono-label text-[var(--accent)]">
        {index} <span className="text-[var(--muted)]">/ {label}</span>
      </p>
      <h2
        className="serif-display mt-5 text-[var(--text)]"
        style={{ fontSize: "clamp(2.6rem, 7vw, 5.5rem)" }}
      >
        {children}
      </h2>
      </div>
    </Reveal>
  );
}

/* Printed amber tape, confined to its own open band between content
   blocks so it can never cross a heading, card, or stat. The band sits
   at z-0; all section text renders in a relative z-10 layer above it.
   The S-curves swing deep vertically and the band is tall, so scrolling
   down visibly pulls the tape downward through the section. */
function TapeBand({ id, flip = false }: { id: string; flip?: boolean }) {
  const d = flip
    ? "M-80 335 C 260 35, 520 395, 800 210 C 1080 25, 1340 385, 1680 85"
    : "M-80 85 C 260 385, 520 25, 800 210 C 1080 395, 1340 35, 1680 335";
  return (
    <div
      aria-hidden="true"
      className="tape-band relative z-0 overflow-hidden -mx-[5vw] h-[clamp(250px,27vw,370px)] sm:-mx-[8vw]"
    >
      <svg
        className="tape-band-svg pointer-events-none absolute inset-0 h-full w-full will-change-transform"
        viewBox="0 0 1600 420"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id={`tape-amber-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="hsl(42, 100%, 62%)" />
            <stop offset="45%" stopColor="hsl(40, 95%, 52%)" />
            <stop offset="100%" stopColor="hsl(32, 92%, 44%)" />
          </linearGradient>
          <path id={`tape-path-${id}`} d={d} />
          <mask
            id={`tape-mask-${id}`}
            maskUnits="userSpaceOnUse"
            x="-180"
            y="-160"
            width="1960"
            height="740"
          >
            <path
              className="tape-mask-path"
              d={d}
              stroke="white"
              strokeWidth="104"
              strokeLinecap="round"
              fill="none"
            />
          </mask>
        </defs>
        <g mask={`url(#tape-mask-${id})`}>
          <use
            href={`#tape-path-${id}`}
            stroke="hsl(30, 85%, 28%)"
            strokeWidth="74"
            opacity="0.55"
          />
          <use
            href={`#tape-path-${id}`}
            stroke={`url(#tape-amber-${id})`}
            strokeWidth="72"
            style={{ filter: "drop-shadow(0 0 34px hsla(40, 95%, 55%, 0.55)) drop-shadow(0 18px 28px rgba(0,0,0,0.45))" }}
          />
          <text
            className="tape-text"
            fontSize="30"
            fill="hsl(28, 62%, 13%)"
            dominantBaseline="central"
          >
            <textPath href={`#tape-path-${id}`}>
              {"IN THIS TOWN \u2022 BRAKCREATES \u2022 ".repeat(4)}
            </textPath>
          </text>
          <use
            href={`#tape-path-${id}`}
            className="tape-flow"
            stroke="hsla(46, 100%, 80%, 0.8)"
            strokeWidth="9"
            fill="none"
            strokeDasharray="120 560"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}


/* Volumetric clouds — ONE seam only, by the user's direction: the bank
   lives solely between the giant "stories become shorts." beat and
   "Stand out from the noise."; every other section transition is clean.
   Here the clouds are THICK and SHADOWED: a dense, heavy bank filling
   the seam edge to edge in three parallax layers (far blurred/slow,
   mid clearer, near large/fast), each bank one element painted with
   ~24 clustered radial-gradient puffs — bright ivory body, amber rim
   catching the streetlight, deep charcoal shadowed undersides with a
   near-black core row — plus a soft cast shadow the whole bank throws
   onto the section below and the beam glowing up through the middle.
   A grain overlay (theme.css .cloud-bank::after) keeps banks from
   reading as flat gradient blobs; banks billow gently on top of the
   layer drift and scroll parallax. HARD RULE: the seam sits at z-[15],
   in front of section backgrounds but strictly behind every text and
   interactive layer (neighbouring content wrappers are relative z-20),
   and the near layer is clipped/faded so it can never reach a headline
   zone at any scroll or drift phase. */
type CloudDepth = "far" | "mid" | "near";
type CloudTone = {
  body: [number, number, number, number];
  rim: [number, number, number, number];
  shade: [number, number, number, number];
  deep: [number, number, number, number];
  warm: [number, number, number, number];
};

/* Thick, high-contrast tones: opaque lit tops against near-black
   undersides so the bank reads heavy, not wispy. */
const CLOUD_TONES: Record<CloudDepth, CloudTone> = {
  far: { body: [42, 22, 84, 0.36], rim: [40, 88, 62, 0.17], shade: [220, 36, 15, 0.55], deep: [224, 40, 7, 0.6], warm: [40, 92, 58, 0.18] },
  mid: { body: [42, 24, 86, 0.52], rim: [40, 90, 63, 0.25], shade: [221, 38, 10, 0.72], deep: [224, 42, 5, 0.8], warm: [40, 92, 58, 0.27] },
  near: { body: [42, 26, 88, 0.64], rim: [42, 92, 65, 0.33], shade: [222, 40, 8, 0.86], deep: [225, 45, 3, 0.92], warm: [40, 92, 58, 0.32] },
};

/* Puff clusters: [x%, y%, radiusX%, radiusY%, opacity multiplier].
   Deliberately irregular and densely overlapping — varied scale/aspect
   is what makes a bank read as volume instead of one ellipse. */
const BODY_PUFFS: Array<[number, number, number, number, number]> = [
  [10, 62, 22, 36, 0.85], [18, 58, 24, 38, 0.9], [26, 46, 25, 46, 0.95],
  [34, 42, 27, 48, 1], [44, 36, 26, 50, 1], [52, 34, 26, 52, 1],
  [60, 40, 25, 47, 0.98], [68, 44, 25, 44, 0.95], [76, 52, 23, 40, 0.9],
  [84, 60, 21, 34, 0.85], [92, 66, 18, 30, 0.75], [44, 56, 28, 42, 0.92],
  [62, 60, 26, 38, 0.88], [27, 68, 22, 30, 0.75], [76, 70, 20, 28, 0.7],
  [50, 66, 27, 34, 0.85],
];
const SHADE_PUFFS: Array<[number, number, number, number, number]> = [
  [16, 80, 26, 30, 0.9], [30, 78, 30, 32, 1], [46, 84, 32, 34, 1],
  [62, 82, 30, 32, 1], [78, 76, 26, 28, 0.9], [90, 82, 20, 24, 0.75],
  [46, 68, 24, 24, 0.6], [64, 66, 22, 22, 0.55],
];
/* Near-black core row along the very bottom of each bank — the deep
   shadow that gives the cloud its weight. */
const DEEP_PUFFS: Array<[number, number, number, number, number]> = [
  [24, 92, 30, 24, 1], [50, 96, 36, 26, 1], [76, 90, 28, 22, 0.95],
  [38, 88, 24, 20, 0.8], [64, 88, 24, 20, 0.8],
];
const RIM_PUFFS: Array<[number, number, number, number, number]> = [
  [32, 26, 18, 24, 0.9], [40, 22, 20, 26, 1], [50, 18, 18, 24, 1],
  [58, 16, 17, 22, 0.95], [26, 34, 14, 18, 0.75], [72, 30, 15, 20, 0.8],
  [66, 24, 14, 18, 0.85],
];
const WARM_PUFFS: Array<[number, number, number, number, number]> = [
  [50, 48, 22, 34, 1], [38, 58, 16, 24, 0.75], [62, 56, 15, 22, 0.7],
];

function cloudPuffs(
  puffs: Array<[number, number, number, number, number]>,
  color: [number, number, number, number],
): string[] {
  return puffs.map(
    ([x, y, rx, ry, m]) =>
      `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, hsla(${color[0]}, ${color[1]}%, ${color[2]}%, ${Math.min(1, color[3] * m)}) 0%, transparent 70%)`,
  );
}

function CloudBank({
  depth,
  warmCore = false,
  flip = false,
  rotate = 0,
  seed = 0,
  style,
}: {
  depth: CloudDepth;
  warmCore?: boolean;
  flip?: boolean;
  rotate?: number;
  seed?: number;
  style: CSSProperties;
}) {
  const t = CLOUD_TONES[depth];
  const backgroundImage = [
    ...cloudPuffs(RIM_PUFFS, t.rim),
    ...(warmCore ? cloudPuffs(WARM_PUFFS, t.warm) : []),
    ...cloudPuffs(DEEP_PUFFS, t.deep),
    ...cloudPuffs(SHADE_PUFFS, t.shade),
    ...cloudPuffs(BODY_PUFFS, t.body),
  ].join(", ");
  return (
    <div
      aria-hidden="true"
      className="absolute"
      style={{
        aspectRatio: "2.1 / 1",
        transform: `${flip ? "scaleX(-1) " : ""}rotate(${rotate}deg)`,
        /* each bank throws its own soft shadow downward */
        filter:
          depth === "near"
            ? "drop-shadow(0 30px 26px rgba(0,0,0,0.65))"
            : depth === "mid"
              ? "drop-shadow(0 22px 20px rgba(0,0,0,0.55))"
              : "drop-shadow(0 14px 16px rgba(0,0,0,0.45))",
        ...style,
      }}
    >
      <div
        className="cloud-bank cloud-billow absolute inset-0"
        style={{
          backgroundImage,
          animationDuration: `${7.5 + (seed % 5) * 1.3}s`,
          animationDelay: `${-(seed % 7) * 1.1}s`,
        }}
      />
    </div>
  );
}

/* Bank layouts per layer: [left%, top%, widthVw, flip, warmCore].
   Dense and oversized — banks enter from both edges as well as the
   centre and overlap heavily, so the seam is filled edge to edge with
   no gaps. Tops are % of the 260%-tall layer; the section boundary
   sits at 30.8%. */
const SEAM_BANKS: Record<CloudDepth, Array<[number, number, number, boolean, boolean]>> = {
  far: [
    [-10, 29.5, 34, false, false], [8, 26.5, 28, true, false],
    [28, 25.8, 30, false, true], [48, 26.6, 28, true, true],
    [66, 27.8, 28, false, false], [84, 30.5, 34, true, false],
    [-4, 40.5, 26, true, false], [22, 42.2, 24, false, true],
    [48, 41.4, 26, true, true], [72, 41.8, 28, false, false],
  ],
  mid: [
    [-14, 37.5, 44, false, false], [6, 34.6, 36, true, false],
    [28, 40.4, 42, false, true], [52, 35.4, 38, true, true],
    [74, 36.8, 44, true, false], [-6, 46.8, 36, true, false],
    [20, 48.4, 34, false, true], [48, 47.6, 36, true, true],
    [74, 48.2, 38, false, false],
  ],
  near: [
    [-20, 31.2, 54, false, false], [12, 28.4, 46, true, true],
    [46, 29.6, 48, false, true], [78, 33.2, 52, true, false],
    [-16, 43.8, 60, true, false], [34, 45.2, 52, false, true],
    [72, 45.8, 62, false, false],
  ],
};

/* The one cloud seam: thick, shadowed bank between "stories become
   shorts." and "Stand out from the noise." — nowhere else. */
function CloudSeam() {
  const drift = (px: string, duration: string): CSSProperties =>
    ({ "--drift": px, animationDuration: duration }) as CSSProperties;
  const banks = (depth: CloudDepth) =>
    SEAM_BANKS[depth].map(([left, top, w, flip, warm], i) => (
      <CloudBank
        key={`${depth}-${i}`}
        depth={depth}
        flip={flip}
        warmCore={warm}
        rotate={((i % 3) - 1) * 1.6}
        seed={i * 3 + (depth === "near" ? 2 : depth === "mid" ? 1 : 0)}
        style={{ left: `${left + w * 0.06}%`, top: `${top}%`, width: `${w * 0.88}vw` }}
      />
    ));
  return (
    <div
      aria-hidden="true"
      className="cloud-seam pointer-events-none relative z-[15] -my-[clamp(115px,17vw,200px)] h-[clamp(230px,34vw,400px)]"
    >
      {/* melt the giant beat's background into the crowd's black */}
      <div
        className="absolute left-0 right-0 -top-[80%] h-[260%]"
        style={{
          background:
            "linear-gradient(to bottom, transparent 31%, rgba(0,0,0,0.92) 49%, rgba(0,0,0,0.5) 62%, transparent 72%)",
        }}
      />
      {/* cast shadow: the heavy bank throws a soft, deep shadow onto
          the section below, fading out above the headline zone */}
      <div
        className="absolute -left-[6%] -right-[6%] top-[52%] h-[62%] blur-2xl"
        style={{
          background:
            "radial-gradient(ellipse 46% 62% at 22% 30%, rgba(0,0,0,0.88) 0%, transparent 70%), radial-gradient(ellipse 52% 68% at 52% 34%, rgba(0,0,0,0.95) 0%, transparent 72%), radial-gradient(ellipse 46% 62% at 82% 30%, rgba(0,0,0,0.88) 0%, transparent 70%), linear-gradient(to bottom, rgba(0,0,0,0.55), transparent 82%)",
        }}
      />
      {/* the streetlight beam shining up through the clouds */}
      <div data-seam-depth="0.5" className="seam-fade absolute left-0 right-0 -top-[80%] h-[260%]">
        <div
          className="absolute left-1/2 top-[31.5%] h-[72%] w-[min(74vw,780px)] -translate-x-1/2"
          style={{
            background:
              "radial-gradient(ellipse at 50% 62%, hsla(40,95%,58%,0.34) 0%, hsla(40,95%,55%,0.17) 42%, transparent 72%)",
          }}
        />
        <div
          className="beam-cone absolute left-1/2 top-[33.8%] h-[68%] w-[min(52vw,560px)] -translate-x-1/2"
          style={{
            background:
              "linear-gradient(to top, transparent 0%, hsla(40,95%,60%,0.22) 20%, hsla(40,95%,55%,0.07) 62%, transparent 94%)",
          }}
        />
      </div>
      {/* far layer: dense backdrop banks, blurred, slowest parallax */}
      <div data-seam-depth="0.35" className="seam-fade absolute left-0 right-0 -top-[80%] h-[260%] blur-[10px]">
        <div className="cloud-drift-x absolute inset-0" style={drift("16px", "27s")}>
          {banks("far")}
        </div>
      </div>
      {/* mid layer: clearer banks, medium speed, warm where light passes */}
      <div data-seam-depth="0.75" className="seam-fade absolute left-0 right-0 -top-[80%] h-[260%] blur-[5px]">
        <div className="cloud-drift-x absolute inset-0" style={drift("24px", "20s")}>
          {banks("mid")}
        </div>
      </div>
      {/* near layer: large, slight camera blur, fastest. CAPPED: the clip
          wrapper (not parallaxed) ends ~0.35 seam-heights below the
          section boundary and its seam-fade mask is fully transparent by
          ~0.33 seam-heights below it — at or above the next section's top
          padding — so near banks can never reach a headline zone no
          matter the scroll or drift phase. The inner layer keeps its
          260% geometry (157.6% of the wrapper) so bank positions, drift
          and parallax are unchanged. */}
      <div className="seam-fade absolute left-0 right-0 -top-[80%] h-[165%] overflow-hidden">
        <div data-seam-depth="1.25" className="absolute left-0 right-0 top-0 h-[157.6%] blur-[3px]">
          <div className="cloud-drift-x absolute inset-0" style={drift("34px", "15s")}>
            {banks("near")}
          </div>
        </div>
      </div>
    </div>
  );
}

function WordRise({ text, startDelay = 0 }: { text: string; startDelay?: number }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((word, i) => (
        <span key={i} className="word-mask">
          <span
            className="word-rise"
            style={{ animationDelay: `${startDelay + i * 110}ms` }}
          >
            {word}
            {i < words.length - 1 ? "\u00A0" : ""}
          </span>
        </span>
      ))}
    </>
  );
}

const MARQUEE_ITEMS = [
  "IN THIS TOWN…",
  "ANY SOUND AFTER SUNSET SUMMONS IT",
  "POPULATION: ALWAYS 86",
  "THE STREETLIGHTS KNOW WHEN YOU LIE",
  "A MAN IN EVERY PHOTO",
  "THE PLANTS ARE WATCHING",
];

function Marquee({ small = false }: { small?: boolean }) {
  const row = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
  return (
    <div
      aria-hidden="true"
      className="ivory-section relative z-20 overflow-hidden border-y border-[var(--border)] py-4" style={{ background: "hsl(42, 58%, 89%)" }}
    >
      <div className="marquee-track">
        {[0, 1].map((half) => (
          <div key={half} className="flex shrink-0 items-center">
            {row.map((item, i) => (
              <span
                key={`${half}-${i}`}
                className={`flex items-center whitespace-nowrap font-extrabold tracking-tight text-[var(--muted)] ${
                  small ? "text-lg" : "text-2xl sm:text-3xl"
                }`}
              >
                <span className="px-5">{item}</span>
                <span className="inline-block h-2 w-2 rotate-45 bg-[var(--accent)]" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}


/* ------------------------------------------------------------------ */
/* The immortal character + the streetlight motif, reused everywhere  */
/* ------------------------------------------------------------------ */

function BrakFigure({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 152" className={className} aria-hidden="true">
      <g className="bob">
        <rect x="38" y="104" width="19" height="36" fill="#3f9e4d" />
        <rect x="63" y="104" width="19" height="36" fill="#358544" />
        <rect x="34" y="140" width="24" height="10" fill="#e8e2d2" />
        <rect x="62" y="140" width="24" height="10" fill="#e8e2d2" />
        <rect x="33" y="62" width="54" height="46" fill="#2b6cb0" />
        <rect x="14" y="64" width="17" height="44" fill="#f2c230" transform="rotate(9 22 64)" />
        <rect x="89" y="64" width="17" height="44" fill="#f2c230" transform="rotate(-9 97 64)" />
        <rect x="38" y="16" width="44" height="48" rx="5" fill="#f2c230" />
        <rect x="35" y="9" width="50" height="14" rx="4" fill="#23262e" />
        <circle cx="52" cy="40" r="3.6" fill="#14161d" />
        <circle cx="69" cy="40" r="3.6" fill="#14161d" />
        <rect x="52" y="52" width="17" height="4" rx="2" fill="#14161d" />
      </g>
    </svg>
  );
}

function Streetlight({ className = "", lit = true }: { className?: string; lit?: boolean }) {
  return (
    <svg viewBox="0 0 130 310" className={`lamp-sway ${className}`} aria-hidden="true">
      <rect x="60" y="52" width="7" height="258" fill="#262b3a" />
      <rect x="46" y="300" width="36" height="10" fill="#262b3a" />
      <path d="M63 54 Q63 26 96 24" stroke="#262b3a" strokeWidth="7" fill="none" />
      <rect x="86" y="16" width="30" height="10" rx="4" fill="#262b3a" />
      {lit && <circle cx="101" cy="38" r="26" fill="#f5b63f" opacity="0.18" className="lamp" />}
      <circle cx="101" cy="36" r="10" fill={lit ? "#ffc95e" : "#3a3f4d"} className={lit ? "lamp" : ""} />
    </svg>
  );
}

const TOWN_RULES = [
  { n: "01", rule: "ANY SOUND AFTER SUNSET", punch: "summons it.", note: "Socks over shoes by 5:59. It copies the last sound it hears." },
  { n: "02", rule: "POPULATION: ALWAYS 86", punch: "count again.", note: "Nobody leaves. Nobody arrives. The number never moves." },
  { n: "03", rule: "THE STREETLIGHTS KNOW", punch: "when you lie.", note: "They read whether you believe what you say. Click — dark." },
  { n: "04", rule: "A MAN IN EVERY PHOTO", punch: "thirty years in the back.", note: "Every family photo. Every year. Closer to the front." },
];

/* ------------------------------------------------------------------ */
/* The signature moment: a Short that plays itself                     */
/* ------------------------------------------------------------------ */


/* The user's real Shorts thumbnails ride ONE wavy curve line across the
   hero, left edge to right edge, rising and falling as it passes behind
   BRAK — the Wikala flow. Cards are spaced by u along that single wave
   and flow along it; scale/blur variation gives the line depth. Box
   geometry matches the reference: rounded rectangles, near-square to
   4:3 aspects, corner radius ~10% of each card's own width. */
const HERO_CARDS = [
  { src: posterGrid1, u: 0, alt: "Thumbnail from In This Town, You Have To Pay For Gravity", width: "w-[30vw] sm:w-[20vw] lg:w-[10.5vw]", aspect: "1 / 1", radius: "10% / 10%", scale: 0.9, opacity: 0.92, blur: 0.6 },
  { src: posterGrid2, u: 0.125, alt: "Thumbnail from In This Town, Any SOUND After Sunset Summons It", width: "w-[32vw] sm:w-[21vw] lg:w-[11.5vw]", aspect: "1 / 1", radius: "10% / 10%", scale: 1.06, opacity: 1, blur: 0 },
  { src: posterDuo1, u: 0.25, alt: "Thumbnail from In This Town, 00:00 FREEZES You", width: "w-[34vw] sm:w-[22vw] lg:w-[12vw]", aspect: "4 / 3", radius: "10% / 13.33%", scale: 0.96, opacity: 0.97, blur: 0 },
  { src: posterGrid3, u: 0.375, alt: "Thumbnail from In This Town, There's a MAN in Every Photo", width: "w-[31vw] sm:w-[20vw] lg:w-[11vw]", aspect: "5 / 4", radius: "10% / 12.5%", scale: 1.12, opacity: 1, blur: 0 },
  { src: posterGrid5, u: 0.5, alt: "Thumbnail from In This Town When Your Time Runs Out", width: "w-[33vw] sm:w-[21vw] lg:w-[11.5vw]", aspect: "4 / 3", radius: "10% / 13.33%", scale: 0.92, opacity: 0.94, blur: 0.6 },
  { src: posterDuo2, u: 0.625, alt: "Thumbnail from In This Town, MrBeast Isn't #1", width: "w-[32vw] sm:w-[21vw] lg:w-[11.5vw]", aspect: "1 / 1", radius: "10% / 10%", scale: 1.08, opacity: 1, blur: 0 },
  { src: posterPark, u: 0.75, alt: "Park thumbnail from a BRAKCREATES short", width: "w-[31vw] sm:w-[20vw] lg:w-[11vw]", aspect: "5 / 4", radius: "10% / 12.5%", scale: 0.97, opacity: 0.97, blur: 0 },
  { src: posterGrid4, u: 0.875, alt: "Thumbnail from In This Town Nobody Survives 3:03 AM", width: "w-[33vw] sm:w-[21vw] lg:w-[11.5vw]", aspect: "6 / 5", radius: "10% / 12%", scale: 1.03, opacity: 1, blur: 0 },
];

const PHONE_LINES = [
  "In this town, any sound after sunset summons it.",
  "At 5:59, socks go over our shoes.",
  "It doesn't hunt by sight. It hunts by sound.",
  "And it copies the last sound it hears.",
];

function PhoneMock() {
  const [lineIdx, setLineIdx] = useState(0);
  const [wordIdx, setWordIdx] = useState(0);
  const [views, setViews] = useState(1733);
  const words = useMemo(
    () => (PHONE_LINES[lineIdx] ?? "").split(" "),
    [lineIdx],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setWordIdx((w) => {
        if (w + 1 >= words.length) {
          setLineIdx((l) => (l + 1) % PHONE_LINES.length);
          return 0;
        }
        return w + 1;
      });
    }, 340);
    return () => window.clearInterval(id);
  }, [words.length]);

  useEffect(() => {
    const id = window.setInterval(
      () => setViews((v) => v + Math.floor(Math.random() * 4)),
      1600,
    );
    return () => window.clearInterval(id);
  }, []);

  const totalWords = PHONE_LINES.reduce((n, l) => n + l.split(" ").length, 0);
  const doneWords =
    PHONE_LINES.slice(0, lineIdx).reduce((n, l) => n + l.split(" ").length, 0) +
    wordIdx;
  const progress = Math.round((doneWords / totalWords) * 100);

  return (
    <div className="idle-float relative mx-auto w-[min(78vw,320px)]">
      <div className="overflow-hidden rounded-[2.2rem] border border-[var(--border-strong)] bg-black shadow-[0_40px_90px_rgba(0,0,0,0.65)]">
        <div className="relative aspect-[9/16]">
          {/* Blocky town at dusk, drawn in SVG */}
          <svg
            viewBox="0 0 270 480"
            className="absolute inset-0 h-full w-full"
            role="img"
            aria-label="A blocky town street at dusk: houses, amber streetlights, BRAK walking home while a tall shadow stands behind him"
          >
            <rect width="270" height="480" fill="#10131c" />
            <rect width="270" height="300" fill="#161b2a" />
            <circle cx="222" cy="52" r="17" fill="#e8e2d2" />
            <circle cx="215" cy="47" r="15" fill="#161b2a" />
            {/* far houses */}
            <g fill="#1d2334">
              <rect x="6" y="196" width="52" height="74" />
              <polygon points="2,196 32,168 62,196" />
              <rect x="196" y="186" width="58" height="84" />
              <polygon points="192,186 225,156 258,186" />
              <rect x="86" y="208" width="44" height="62" />
              <polygon points="82,208 108,186 134,208" />
            </g>
            <g fill="#f5b63f" className="window-glow">
              <rect x="18" y="216" width="10" height="13" />
              <rect x="38" y="238" width="10" height="13" opacity="0.7" />
              <rect x="210" y="208" width="11" height="14" />
              <rect x="232" y="234" width="11" height="14" opacity="0.6" />
              <rect x="100" y="226" width="9" height="12" opacity="0.85" />
            </g>
            {/* street */}
            <polygon points="0,480 96,270 174,270 270,480" fill="#14161d" />
            <polygon points="131,480 134,300 137,300 142,480" fill="#3a3f4d" />
            {/* streetlights */}
            {[0, 1, 2].map((i) => {
              const y = 292 + i * 62;
              const spread = 46 + i * 34;
              const r = 4 + i * 2.4;
              return (
                <g key={i}>
                  <rect x={135 - spread - 2} y={y - 34 - i * 12} width="4" height={36 + i * 14} fill="#262b3a" />
                  <rect x={135 + spread - 2} y={y - 34 - i * 12} width="4" height={36 + i * 14} fill="#262b3a" />
                  <circle cx={135 - spread} cy={y - 38 - i * 12} r={r + 7} fill="#f5b63f" opacity="0.16" className="lamp" />
                  <circle cx={135 + spread} cy={y - 38 - i * 12} r={r + 7} fill="#f5b63f" opacity="0.16" className="lamp" />
                  <circle cx={135 - spread} cy={y - 38 - i * 12} r={r} fill="#ffc95e" className="lamp" />
                  <circle cx={135 + spread} cy={y - 38 - i * 12} r={r} fill="#ffc95e" className="lamp" />
                </g>
              );
            })}
            {/* the shadow */}
            <g className="shadow-figure" fill="#05060a">
              <rect x="196" y="252" width="17" height="118" rx="7" />
              <rect x="193" y="228" width="23" height="30" rx="8" />
              <rect x="176" y="262" width="9" height="96" rx="4" transform="rotate(7 180 262)" />
              <rect x="222" y="262" width="9" height="96" rx="4" transform="rotate(-7 226 262)" />
            </g>
            <circle cx="200" cy="241" r="2.4" fill="#f5b63f" />
            <circle cx="209" cy="241" r="2.4" fill="#f5b63f" />
            {/* BRAK, blocky */}
            <g className="bob">
              <rect x="104" y="330" width="15" height="34" fill="#3f9e4d" />
              <rect x="124" y="330" width="15" height="34" fill="#358544" />
              <rect x="100" y="364" width="19" height="9" fill="#e8e2d2" />
              <rect x="124" y="364" width="19" height="9" fill="#e8e2d2" />
              <rect x="100" y="288" width="43" height="44" fill="#2b6cb0" />
              <rect x="84" y="290" width="14" height="40" fill="#f2c230" transform="rotate(9 91 290)" />
              <rect x="145" y="290" width="14" height="40" fill="#f2c230" transform="rotate(-9 152 290)" />
              <rect x="104" y="244" width="35" height="42" rx="4" fill="#f2c230" />
              <rect x="102" y="238" width="39" height="12" rx="3" fill="#23262e" />
              <circle cx="115" cy="264" r="3" fill="#14161d" />
              <circle cx="129" cy="264" r="3" fill="#14161d" />
              <rect x="115" y="274" width="14" height="3.5" rx="1.75" fill="#14161d" />
            </g>
          </svg>

          {/* top chrome */}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-4">
            <span className="mono-label text-[var(--text)]/90">Shorts</span>
            <span className="mono-label rounded-full bg-black/55 px-2.5 py-1 text-[var(--accent)]">
              {views.toLocaleString()} views
            </span>
          </div>

          {/* captions */}
          <div className="absolute inset-x-0 bottom-0 px-5 pb-7">
            <p className="mono-label mb-2 text-[var(--text)]/70">
              @BRAKCREATES
            </p>
            <p className="text-[1.35rem] font-extrabold leading-snug tracking-tight text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.8)]">
              {words.map((word, i) => (
                <span
                  key={i}
                  className={
                    i === wordIdx
                      ? "text-[var(--accent)]"
                      : i < wordIdx
                        ? "text-white"
                        : "text-white/55"
                  }
                >
                  {word}{" "}
                </span>
              ))}
            </p>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
            <div
              className="h-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
      <p className="mono-label mt-4 text-center text-[var(--muted)]">
        Preview — the sound rule
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

type Busy = "test" | "script" | "scenes" | null;

export function App() {
  const queryClient = useQueryClient();

  /* Loader: fill, then circular reveal */
  const [loader, setLoader] = useState<"fill" | "exit" | "done">("fill");
  const [loadPct, setLoadPct] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const tick = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - started) / 850);
      setLoadPct(Math.round(100 * (1 - Math.pow(1 - t, 3))));
      if (t >= 1) window.clearInterval(tick);
    }, 24);
    const t1 = window.setTimeout(() => setLoader("exit"), 950);
    const t2 = window.setTimeout(() => setLoader("done"), 1700);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  /* BYOK settings + draft, both browser-only */
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [draft, setDraft] = useState<Draft>(() => loadDraft());
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [connectFlash, setConnectFlash] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const connectRef = useRef<HTMLElement>(null);
  const studioRef = useRef<HTMLElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const processRef = useRef<HTMLElement>(null);
  const proofRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);


  /* Hero boxes flow along ONE wavy curve line, left edge to right edge,
     rising and falling (up and down) as it crosses behind BRAK. Every
     card rides the same sine wave, spaced by its u offset, tilted along
     the curve's tangent, scaled/blurred for depth; the ends fade so the
     wrap back to the left edge is invisible. Pointer position parallaxes
     the hero layers at different rates for real depth. */
  useEffect(() => {
    const scene = document.querySelector<HTMLElement>(".hero-scene");
    const cards = Array.from(
      document.querySelectorAll<HTMLElement>(".hero-card"),
    );
    if (!scene || cards.length === 0) return;
    cards.forEach((el) => {
      el.style.left = "0";
      el.style.top = "0";
      el.style.right = "auto";
      el.style.bottom = "auto";
    });
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const place = (elapsedMs: number) => {
      const W = scene.clientWidth;
      const H = scene.clientHeight;
      const wide = W >= 1024;
      /* The wave sits lower and flatter under the headline on the left,
         then swings bigger behind BRAK — headline always stays clean */
      const waveY = (u: number) => {
        const cy = H * (wide ? 0.66 - 0.1 * u : 0.66);
        const amp = H * (wide ? 0.06 + 0.13 * u : 0.1);
        return cy - amp * Math.sin(3 * Math.PI * u);
      };
      const travel = reduced ? 0 : elapsedMs / 34000; // full crossing in 34s
      cards.forEach((el) => {
        const u = (Number(el.dataset.u ?? "0") + travel) % 1;
        const x = -0.06 * W + u * 1.12 * W;
        const y = waveY(u);
        const slope =
          (waveY(Math.min(1, u + 0.002)) - waveY(Math.max(0, u - 0.002))) /
          (0.004 * 1.12 * W);
        const tangent = (Math.atan(slope) * 180) / Math.PI;
        const tilt = Math.max(-16, Math.min(16, tangent * 0.55));
        const fade = Math.min(1, Math.min(u, 1 - u) / 0.055);
        const scale = Number(el.dataset.scale ?? "1");
        el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${tilt}deg) scale(${scale})`;
        el.style.opacity = String(
          Math.max(0, fade * Number(el.dataset.opacity ?? "1")),
        );
        el.style.zIndex = String(Math.round(scale * 10));
      });
    };
    const fine = window.matchMedia("(pointer: fine)").matches;
    const onMove = (e: PointerEvent) => {
      const r = scene.getBoundingClientRect();
      scene.style.setProperty(
        "--mx",
        String((e.clientX - r.left) / r.width - 0.5),
      );
      scene.style.setProperty(
        "--my",
        String((e.clientY - r.top) / r.height - 0.5),
      );
    };
    const onLeave = () => {
      scene.style.setProperty("--mx", "0");
      scene.style.setProperty("--my", "0");
    };
    if (!reduced && fine) {
      scene.addEventListener("pointermove", onMove);
      scene.addEventListener("pointerleave", onLeave);
    }
    if (reduced) {
      place(0);
      const onResize = () => place(0);
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }
    let raf = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const rect = scene.getBoundingClientRect();
      if (rect.bottom > -80 && rect.top < window.innerHeight + 80) {
        place(now - started);
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      scene.removeEventListener("pointermove", onMove);
      scene.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  /* Award motion pass: Lenis inertia + GSAP ScrollTrigger choreography.
     Every initial state is set by GSAP, so no-JS / reduced-motion readers
     still get the full, readable page. */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    /* The shell scrolls [data-generated-space-root] (fixed, overflow:auto),
       not the window — Lenis and ScrollTrigger must bind to that scroller. */
    const scroller = document.querySelector<HTMLElement>("[data-generated-space-root]");
    if (!scroller) return;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.defaults({ scroller });
    const lenis = new Lenis({
      wrapper: scroller,
      content: (scroller.firstElementChild as HTMLElement | null) ?? undefined,
      lerp: 0.09,
      smoothWheel: true,
      eventsTarget: window,
      autoRaf: true,
    });
    lenisRef.current = lenis;
    lenis.on("scroll", ScrollTrigger.update);

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      /* Pinned hero (desktop): copy lifts away, the phone docks down-left,
         the streetlight beam swings — shared-element continuity. */
      mm.add("(min-width: 1024px)", () => {
        gsap
          .timeline({
            scrollTrigger: {
              trigger: ".hero-scene",
              start: "top top",
              end: "+=70%",
              pin: true,
              scrub: 0.8,
              anticipatePin: 1,
            },
          })
          .to(".hero-ring", { scale: 1.14, y: -36, opacity: 0.3, ease: "none" }, 0)
          .to(".hero-copy", { xPercent: -10, opacity: 0.16, ease: "none" }, 0)
          .to(".hero-brak", { scale: 0.92, y: 80, x: -30, ease: "none" }, 0)
          .to(".hero-cards", { opacity: 0.25, ease: "none" }, 0)
          .to(".hero-counters", { opacity: 0, y: 24, ease: "none" }, 0);
      });
      mm.add("(max-width: 1023px)", () => {
        const st = { trigger: ".hero-scene", start: "top top", end: "bottom top", scrub: 0.8 } as const;
        gsap.to(".hero-brak", { y: 44, ease: "none", scrollTrigger: st });
        gsap.to(".hero-ring", { y: -24, ease: "none", scrollTrigger: st });
      });

      /* Giant serif beat: the FULL line rests readable in view and
         drifts gently sideways on scroll — never cropped mid-word */
      const giant = document.querySelector<HTMLElement>(".giant-track");
      if (giant) {
        gsap.fromTo(
          giant,
          { x: () => scroller.clientWidth * 0.022 },
          {
            x: () => -scroller.clientWidth * 0.022,
            ease: "none",
            scrollTrigger: {
              trigger: ".giant-scene",
              start: "top bottom",
              end: "bottom top",
              scrub: 0.8,
              invalidateOnRefresh: true,
            },
          },
        );
      }

      /* Depth everywhere: [data-depth] layers parallax at their own rate */
      gsap.utils.toArray<HTMLElement>("[data-depth]").forEach((el) => {
        const depth = Number(el.dataset.depth ?? "0.3");
        gsap.fromTo(
          el,
          { y: depth * 56 },
          {
            y: -depth * 56,
            ease: "none",
            scrollTrigger: {
              trigger: el.closest("section, footer") ?? el,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.8,
            },
          },
        );
      });

      /* Seam clouds: far/mid/near layers parallax at different rates
         across the boundary, so scrolling through it feels 3D */
      gsap.utils.toArray<HTMLElement>("[data-seam-depth]").forEach((el) => {
        const depth = Number(el.dataset.seamDepth ?? "0.5");
        gsap.fromTo(
          el,
          { y: depth * 68 },
          {
            y: -depth * 68,
            ease: "none",
            scrollTrigger: {
              trigger: el.closest(".cloud-seam") ?? el,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.8,
            },
          },
        );
      });

      /* Crowd: grey figures fade/scale in, crowned BRAK pops at centre */
      gsap.fromTo(
        ".crowd-figure",
        { opacity: 0, y: 46, scale: 0.94 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          ease: "power2.out",
          stagger: { each: 0.045, from: "edges" },
          scrollTrigger: {
            trigger: ".crowd-scene",
            start: "top 72%",
            end: "top 18%",
            scrub: 0.8,
          },
        },
      );
      gsap.fromTo(
        ".crowd-hero",
        { opacity: 0, scale: 0.82, y: 60 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          ease: "back.out(1.6)",
          scrollTrigger: {
            trigger: ".crowd-scene",
            start: "top 58%",
            end: "top 22%",
            scrub: 0.8,
          },
        },
      );

      /* Pinned horizontal town-rules track */
      const track = document.querySelector<HTMLElement>(".h-track");
      if (track) {
        const amount = () => Math.max(0, track.scrollWidth - scroller.clientWidth);
        gsap.to(track, {
          x: () => -amount(),
          ease: "none",
          scrollTrigger: {
            trigger: ".h-scene",
            start: "top top",
            end: () => `+=${amount()}`,
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });
        gsap.utils.toArray<HTMLElement>(".h-panel-inner").forEach((el) => {
          gsap.fromTo(el, { y: 24 }, {
            y: -24,
            ease: "none",
            scrollTrigger: {
              trigger: ".h-scene",
              start: "top top",
              end: () => `+=${amount()}`,
              scrub: 0.8,
            },
          });
        });
      }


      /* Connect + Studio panels breathe in on scroll — no dead sections */
      gsap.fromTo(".connect-panel",
        { y: 56, opacity: 0.55, scale: 0.985 },
        {
          y: 0, opacity: 1, scale: 1, ease: "none",
          scrollTrigger: { trigger: ".connect-panel", start: "top 96%", end: "top 55%", scrub: 0.8 },
        });
      gsap.fromTo(".studio-panel",
        { y: 56, opacity: 0.55, scale: 0.985 },
        {
          y: 0, opacity: 1, scale: 1, ease: "none",
          scrollTrigger: { trigger: ".studio-panel", start: "top 96%", end: "top 55%", scrub: 0.8 },
        });

      /* The phone docks into the Studio as it arrives */
      gsap.fromTo(".studio-phone",
        { y: 90, rotation: 6, opacity: 0.35 },
        {
          y: 0, rotation: 0, opacity: 1, ease: "none",
          scrollTrigger: { trigger: ".studio-scene", start: "top 92%", end: "top 38%", scrub: 0.8 },
        });

      /* The beam thread: scroll progress as a lit line down the town */
      gsap.to(".scroll-beam", {
        scaleY: 1,
        ease: "none",
        scrollTrigger: { start: 0, end: "max", scrub: 0.3 },
      });

      /* Connect: the beam pours over the key card as the ivory beat arrives */
      gsap.fromTo(".connect-beam",
        { opacity: 0.2, scaleY: 0.8 },
        {
          opacity: 1, scaleY: 1, transformOrigin: "50% 0%", ease: "none",
          scrollTrigger: { trigger: ".ivory-section", start: "top 88%", end: "top 28%", scrub: 0.8 },
        });

      /* How it works: each printed tape band unrolls in its own open
         gap between content blocks — never across text. The draw is
         tied to a long vertical scroll (band entering at the bottom of
         the viewport to leaving at the top) and the whole band drifts
         downward as you scroll, so the tape visibly travels vertically
         through the section instead of snapping in sideways. */
      gsap.utils.toArray<SVGPathElement>(".tape-mask-path").forEach((tapeMask) => {
        const len = tapeMask.getTotalLength();
        const band = tapeMask.closest(".tape-band");
        const svg = tapeMask.closest("svg");
        gsap.set(tapeMask, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(tapeMask, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: band ?? ".process-scene",
            start: "top bottom",
            end: "bottom top",
            scrub: 0.8,
          },
        });
        if (svg) {
          gsap.fromTo(
            svg,
            { y: -44 },
            {
              y: 44,
              ease: "none",
              scrollTrigger: {
                trigger: band ?? ".process-scene",
                start: "top bottom",
                end: "bottom top",
                scrub: 0.8,
              },
            },
          );
        }
      });
      gsap.utils.toArray<HTMLElement>(".process-step").forEach((el) => {
        const node = el.querySelector(".process-node") ?? el;
        ScrollTrigger.create({
          trigger: el,
          start: "top 70%",
          end: "bottom 28%",
          toggleClass: { targets: node, className: "is-active" },
        });
      });

      /* Footer: the last streetlight settles — motif loop closed */
      gsap.fromTo(".footer-lamp",
        { y: 48, opacity: 0.2 },
        {
          y: 0, opacity: 1, ease: "none",
          scrollTrigger: { trigger: "footer", start: "top 94%", end: "top 48%", scrub: 0.8 },
        });

      /* Stats count up when reached */
      gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
        const target = Number(el.dataset.count ?? "0");
        const decimals = Number(el.dataset.decimals ?? "0");
        const suffix = el.dataset.suffix ?? "";
        const prefix = el.dataset.prefix ?? "";
        const divisor = Number(el.dataset.divisor ?? "1");
        const finalText = el.dataset.final ?? "";
        const delay = Number(el.dataset.delay ?? "0");
        ScrollTrigger.create({
          trigger: el,
          start: "top 90%",
          once: true,
          onEnter: () => {
            window.setTimeout(() => {
            const started = performance.now();
            const timer = window.setInterval(() => {
              const t = Math.min(1, (performance.now() - started) / 1300);
              const eased = 1 - Math.pow(1 - t, 3);
              el.textContent =
                t >= 1 && finalText
                  ? finalText
                  : `${prefix}${((target * eased) / divisor).toLocaleString(undefined, {
                      minimumFractionDigits: decimals,
                      maximumFractionDigits: decimals,
                    })}${suffix}`;
              if (t >= 1) window.clearInterval(timer);
            }, 32);
            }, delay);
          },
        });
      });
    });

    const refresh = window.setTimeout(() => ScrollTrigger.refresh(), 1900);
    return () => {
      window.clearTimeout(refresh);
      ctx.revert();
      ScrollTrigger.defaults({ scroller: undefined });
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveDraft(draft), [draft]);

  const preset = PRESETS.find((p) => p.id === settings.presetId) ?? PRESETS[0];
  const hasKey = settings.apiKey.trim().length > 0;
  const words = useMemo(() => countWords(draft.lines), [draft.lines]);

  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.listProjects({ limit: 50 }),
  });

  const saveProject = useMutation({
    mutationFn: (d: Draft) =>
      api.saveProject({
        id: d.projectId,
        title: d.title.trim() || "In This Town, …",
        premise: d.premise,
        lines: d.lines,
        scenes: d.scenes,
      }),
    onSuccess: (res) => {
      setDraft((d) => ({ ...d, projectId: res.id }));
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (err) =>
      setError(
        `Script is safe in this browser, but saving to your library failed: ${err instanceof Error ? err.message : String(err)}`,
      ),
  });

  const deleteProject = useMutation({
    mutationFn: (id: number) => api.deleteProject({ id }),
    onSuccess: (_res, id) => {
      setDraft((d) => (d.projectId === id ? { ...d, projectId: null } : d));
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (err) =>
      setError(err instanceof Error ? err.message : String(err)),
  });

  const scrollTo = useCallback((ref: React.RefObject<HTMLElement | null>) => {
    const el = ref.current;
    if (!el) return;
    const scroller = document.querySelector<HTMLElement>("[data-generated-space-root]");
    if (scroller) {
      const top =
        el.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        10;
      if (lenisRef.current) lenisRef.current.scrollTo(top, { duration: 1.25 });
      else scroller.scrollTo({ top, behavior: "smooth" });
    } else {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const demandKey = useCallback(() => {
    scrollTo(connectRef);
    setConnectFlash(true);
    window.setTimeout(() => setConnectFlash(false), 1600);
    setError("Connect your key first — the studio runs on your own AI account.");
  }, [scrollTo]);

  async function runTest() {
    setError(null);
    setNotice(null);
    setBusy("test");
    const result = await testConnection(settings);
    setBusy(null);
    if (result.ok) {
      setNotice(
        result.modelCount > 0
          ? `Connected. ${preset?.name ?? "Provider"} answered with ${result.modelCount} models. You're in.`
          : `Connected. ${preset?.name ?? "Provider"} accepted your key.`,
      );
    } else {
      setError(result.error);
    }
  }

  async function runScript() {
    if (!hasKey) return demandKey();
    if (!draft.premise.trim()) {
      setError("Give the town a rule first — or hit Surprise me.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusy("script");
    try {
      const raw = await chat(
        settings,
        SCRIPT_SYSTEM,
        `Town rule / premise: ${draft.premise.trim()}\n\nWrite the script.`,
      );
      const { title, lines } = parseScript(raw);
      if (lines.length === 0)
        throw new Error("The model replied, but no numbered lines came back. Try again.");
      const next: Draft = {
        ...draft,
        projectId: null,
        title: title || draft.title,
        lines,
        scenes: [],
      };
      setDraft(next);
      saveProject.mutate(next);
      setNotice(
        `${lines.length} lines, ${countWords(lines)} words — about ${estSeconds(countWords(lines))} seconds of narration. Edit any line, then build the scene table.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  async function runScenes() {
    if (!hasKey) return demandKey();
    if (draft.lines.length === 0) {
      setError("Write the script first — the scene table is built from it.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusy("scenes");
    try {
      const raw = await chat(
        settings,
        SCENE_SYSTEM,
        `Title: ${draft.title}\nPremise: ${draft.premise}\n\nScript:\n${draft.lines
          .map((l, i) => `${i + 1}. ${l}`)
          .join("\n")}`,
      );
      const scenes = parseScenes(raw);
      if (scenes.length === 0)
        throw new Error("The model replied, but the scene table didn't parse. Try again.");
      const next = { ...draft, scenes };
      setDraft(next);
      saveProject.mutate(next);
      setNotice(
        `${scenes.length} scenes planned. This is your approval table — check it before anything renders.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  function surprise() {
    const pool = SURPRISE_PREMISES.filter((p) => p !== draft.premise);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? SURPRISE_PREMISES[0];
    if (pick) setDraft((d) => ({ ...d, premise: pick }));
  }

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("Copy was blocked by the browser. Select the text manually instead.");
    }
  }

  function downloadStoryJson() {
    const blob = new Blob([buildStoryJson(draft)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "story.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function updateLine(index: number, value: string) {
    setDraft((d) => ({
      ...d,
      lines: d.lines.map((l, i) => (i === index ? value : l)),
    }));
  }

  const inputCls =
    "w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] outline-none transition-[border-color,box-shadow] duration-300 focus:border-[var(--accent)] focus:shadow-[0_0_0_4px_hsla(40,95%,52%,0.18)]";
  const btnAccent =
    "btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] shadow-[0_14px_30px_hsla(40,95%,45%,0.35)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_hsla(40,95%,45%,0.45)] active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:hover:translate-y-0";
  const btnGhost =
    "btn-shine inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] px-6 py-3 font-semibold text-[var(--text)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:text-[var(--accent)] hover:shadow-[0_16px_34px_rgba(0,0,0,0.28)] active:translate-y-0 active:scale-[0.98] disabled:opacity-50";

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      {/* Loader */}
      {loader !== "done" && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg)] ${
            loader === "exit" ? "loader-exit" : ""
          }`}
        >
          {/* Thick amber tape-ribbon curls sweeping from opposite corners */}
          {[
            "left-0 top-0",
            "bottom-0 right-0 rotate-180",
          ].map((pos, ci) => (
            <div
              key={pos}
              aria-hidden="true"
              className={`pointer-events-none absolute ${pos} h-[46vmin] w-[46vmin]`}
            >
              <svg
                viewBox="0 0 420 420"
                className="loader-curl h-full w-full"
                fill="none"
              >
                <defs>
                  <linearGradient id={`curl-amber-${ci}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="hsl(42, 100%, 64%)" />
                    <stop offset="55%" stopColor="hsl(40, 95%, 52%)" />
                    <stop offset="100%" stopColor="hsl(32, 92%, 42%)" />
                  </linearGradient>
                </defs>
                {[
                  { w: 42, stroke: "hsl(30, 85%, 30%)", opacity: 0.55 },
                  { w: 36, stroke: `url(#curl-amber-${ci})`, opacity: 1 },
                  { w: 11, stroke: "hsl(46, 100%, 80%)", opacity: 0.4 },
                ].map((layer) => (
                  <path
                    key={layer.w}
                    d="M-40 74 C 90 -26, 300 6, 332 118 C 360 216, 268 302, 182 272 C 104 245, 98 142, 168 114 C 228 90, 276 142, 248 196 C 228 234, 178 236, 164 204"
                    pathLength={100}
                    stroke={layer.stroke}
                    strokeWidth={layer.w}
                    strokeLinecap="round"
                    opacity={layer.opacity}
                  />
                ))}
              </svg>
            </div>
          ))}
          <div className="relative">
            <span
              className="display block whitespace-nowrap text-[var(--ghost)]"
              style={{ fontSize: "clamp(2.4rem, 8vw, 5rem)" }}
            >
              BRAKCREATES<sup className="text-[0.35em]">®</sup>
            </span>
            <span
              className="display loader-fill absolute inset-0 block whitespace-nowrap text-[var(--accent)]"
              style={{ fontSize: "clamp(2.4rem, 8vw, 5rem)" }}
            >
              BRAKCREATES<sup className="text-[0.35em]">®</sup>
            </span>
          </div>
          <p className="mono-label mt-5 text-[var(--muted)]">
            Roblox Shorts Online
          </p>
          <p className="mono-label absolute bottom-8 right-8 text-[var(--accent)]">
            {loadPct}%
          </p>
        </div>
      )}

      <div aria-hidden="true" className="scroll-beam fixed right-3 top-0 z-40 h-full w-[3px] rounded-full sm:right-5" />
      <main className={loader === "fill" ? "" : "hero-live"}>
        {/* ---------------- 01 HERO — Wikala composition, BRAK brand ---------------- */}
        <section
          className="hero-scene ivory-section relative min-h-[100svh] overflow-hidden px-[5vw] pb-16 pt-6 sm:px-[4vw]"
          style={{ background: "hsl(40, 20%, 97%)" }}
        >
          {/* Depth backdrop: warm glow, rings behind the bust, soft orbs */}
          <div aria-hidden="true" className="depth-bg pointer-events-none absolute inset-0 z-0">
            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(60% 50% at 72% 38%, hsla(40,95%,55%,0.16), transparent 70%), radial-gradient(45% 40% at 12% 85%, hsla(40,95%,55%,0.10), transparent 70%), linear-gradient(to bottom, transparent 62%, hsla(36,60%,45%,0.10))",
              }}
            />
            <div className="hero-ring absolute right-[5%] top-[11%] hidden aspect-square w-[38vw] rounded-full border border-[hsla(36,80%,40%,0.20)] lg:block" />
            <div className="absolute right-[10.5%] top-[19%] hidden aspect-square w-[27vw] rounded-full border border-[hsla(36,80%,40%,0.14)] lg:block" />
            <div className="pulse-orb absolute left-[5%] top-[16%] h-40 w-40 rounded-full bg-[hsla(40,95%,55%,0.14)] blur-3xl" />
            <div
              className="pulse-orb absolute bottom-[8%] right-[24%] h-56 w-56 rounded-full bg-[hsla(40,95%,55%,0.12)] blur-3xl"
              style={{ animationDelay: "1.4s" }}
            />
          </div>

          {/* Nav */}
          <nav className="depth-nav relative z-40 flex items-center justify-between gap-4" aria-label="Main">
            <p className="serif-display flex shrink-0 items-center gap-2 text-base sm:text-2xl">
              <span aria-hidden="true" className="hidden text-[var(--accent)] sm:inline">✳</span>
              BRAKCREATES<sup className="text-sm">®</sup>
            </p>
            <div className="hidden items-center gap-9 lg:flex">
              {[
                { label: "Studio", ref: studioRef },
                { label: "Process", ref: processRef },
                { label: "Proof", ref: proofRef },
                { label: "About", ref: footerRef },
              ].map((item, i) => (
                <button
                  key={item.label}
                  type="button"
                  className="nav-link text-base font-medium text-[var(--dim)] transition-colors hover:text-[var(--text)]"
                  onClick={() => scrollTo(item.ref as React.RefObject<HTMLElement | null>)}
                >
                  {i === 0 && (
                    <span aria-hidden="true" className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)] align-middle" />
                  )}
                  {item.label}
                </button>
              ))}
            </div>
            <button type="button" className="btn-shine inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] shadow-[0_14px_30px_hsla(40,95%,45%,0.35)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_hsla(40,95%,45%,0.45)] active:scale-[0.98] sm:px-6 sm:py-3 sm:text-base" onClick={() => scrollTo(connectRef)}>
              Connect your key
            </button>
          </nav>

          {/* Rotating badge, like the reference */}
          <div aria-hidden="true" className="depth-badge absolute right-[4.5%] top-[12.5%] z-30 hidden lg:block">
            <svg viewBox="0 0 100 100" className="spin-slow h-20 w-20 text-[var(--dim)]">
              <defs>
                <path id="badge-circle" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
              </defs>
              <text fontSize="10.5" letterSpacing="2.5" fill="currentColor" fontFamily="var(--font-mono)">
                <textPath href="#badge-circle">BRAKCREATES • IN THIS TOWN • </textPath>
              </text>
              <text x="50" y="56" textAnchor="middle" fontSize="17" fill="currentColor">✳</text>
            </svg>
          </div>

          {/* The boxes: his real Shorts thumbnails flowing left to right
              along ONE invisible wavy curve — up and down behind BRAK,
              no drawn line (the Wikala cards just float along it) */}
          <div aria-hidden="true" className="hero-cards depth-cards pointer-events-none absolute inset-0 z-10">
            {HERO_CARDS.map((card) => (
              <div
                key={card.alt}
                className={`hero-card absolute ${card.width}`}
                data-u={card.u}
                data-scale={card.scale}
                data-opacity={card.opacity}
              >
                <div
                  className="overflow-hidden shadow-[0_36px_64px_rgba(60,40,0,0.38),0_10px_22px_rgba(60,40,0,0.22)] ring-1 ring-black/10"
                  style={{
                    aspectRatio: card.aspect,
                    borderRadius: card.radius,
                    filter: card.blur ? `blur(${card.blur}px)` : undefined,
                  }}
                >
                  <img
                    src={card.src}
                    alt=""
                    draggable={false}
                    className="h-full w-full select-none object-cover object-center"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* BRAK himself — background-removed cutout as the bust: huge at
              centre, rising from and cropped by the hero's bottom edge */}
          <div
            aria-hidden="true"
            className="hero-brak pointer-events-none absolute bottom-[-11svh] left-1/2 z-20 w-[78vw] max-w-[430px] -translate-x-1/2 sm:bottom-[-15svh] sm:w-[58vw] lg:bottom-[-13svh] lg:left-[62%] lg:w-[38vw] lg:max-w-[560px]"
          >
            <div className="absolute bottom-[13%] left-1/2 h-20 w-[78%] -translate-x-1/2 rounded-full bg-[rgba(60,40,0,0.28)] blur-2xl" />
            <img
              src={brakCutout}
              alt=""
              draggable={false}
              className="depth-brak-img relative w-full select-none"
              style={{ filter: "drop-shadow(0 24px 30px rgba(60,40,0,0.26))" }}
            />
          </div>

          {/* Headline column — Wikala-clean: serif headline, nothing else */}
          <div className="hero-copy relative z-30 mt-[7svh] max-w-[600px] pb-[38svh] sm:pb-[34svh] lg:mt-[11svh] lg:max-w-[40vw] lg:pb-0">
            <div className="depth-copy">
              <h1
                className="serif-display"
                style={{ fontSize: "clamp(2.8rem, 6.1vw, 6.1rem)", lineHeight: 0.98, letterSpacing: "-0.022em" }}
              >
                <span className="block whitespace-nowrap">
                  <WordRise text="In this town," startDelay={80} />
                </span>
                <span className="block whitespace-nowrap">
                  <WordRise text="stories become" startDelay={300} />
                </span>
                <span className="serif-italic block whitespace-nowrap text-[var(--accent)]">
                  <WordRise text="shorts." startDelay={520} />
                </span>
              </h1>
            </div>
          </div>

          {/* Hero bottom counters — small and clean along the bottom edge,
              framing the bust; count up as the loader reveal lands */}
          <div className="hero-counters pointer-events-none absolute inset-x-[5vw] bottom-5 z-30 flex items-end justify-between sm:inset-x-[4vw] sm:bottom-7">
            {[
              { value: "1M+", count: 1000000, decimals: 1, suffix: "M+", divisor: 1000000, final: "1M+", label: "Views" },
              { value: "10K+", count: 10000, decimals: 0, suffix: "K+", divisor: 1000, final: "10K+", label: "Subs" },
            ].map((stat) => (
              <p
                key={stat.label}
                className="rise-late flex items-baseline gap-2 rounded-full bg-[hsla(42,70%,96%,0.72)] px-4 py-2 shadow-[0_14px_34px_rgba(60,40,0,0.16)] ring-1 ring-black/5 backdrop-blur-md"
                style={{ animationDelay: "350ms" }}
              >
                <span
                  className="display stat-glow text-[var(--accent)]"
                  style={{ fontSize: "clamp(1.35rem, 2.6vw, 2.1rem)" }}
                  data-count={stat.count}
                  data-decimals={stat.decimals}
                  data-prefix=""
                  data-suffix={stat.suffix}
                  data-divisor={stat.divisor}
                  data-final={stat.final}
                  data-delay="1500"
                >
                  {stat.value}
                </span>
                <span className="mono-label text-[var(--dim)]">{stat.label}</span>
              </p>
            ))}
          </div>
        </section>

        {/* Giant serif beat: the full line rests readable in view and
            drifts on scroll, thumbnail cards floating as depth layers */}
        <section
          aria-label="Stories become shorts"
          className="giant-scene relative flex min-h-[68svh] flex-col items-center justify-center overflow-hidden border-t border-[var(--border)] px-[4vw] py-24"
        >
          <p className="mono-label absolute left-[5vw] top-10 z-20 text-[var(--muted)] sm:left-[8vw]">
            <span aria-hidden="true" className="pulse-dot mr-3 inline-block h-2 w-2 rounded-full bg-[var(--accent)] align-middle" />
            The studio <span className="text-[var(--accent)]">/ keep scrolling</span>
          </p>
          <div aria-hidden="true" data-depth="0.5" className="pointer-events-none absolute left-1/2 top-1/2 z-0 -ml-[30vw] -mt-[16vw]">
            <div className="pulse-orb h-[32vw] w-[60vw] rounded-full bg-[hsla(40,95%,55%,0.10)] blur-3xl" />
          </div>
          <div aria-hidden="true" data-depth="-0.45" className="pointer-events-none absolute left-[4vw] top-[15%] z-0 w-[30vw] opacity-60 blur-[1px] sm:w-[18vw] lg:w-[13vw]">
            <div className="idle-float" style={{ animationDelay: "0.8s" }}>
              <div
                className="overflow-hidden shadow-[0_30px_56px_rgba(0,0,0,0.55)] ring-1 ring-white/10"
                style={{ transform: "rotate(5deg)", aspectRatio: "1 / 1", borderRadius: "10% / 10%" }}
              >
                <img src={posterDuo2} alt="" draggable={false} className="h-full w-full select-none object-cover object-center" />
              </div>
            </div>
          </div>
          <div aria-hidden="true" data-depth="0.55" className="pointer-events-none absolute bottom-[7%] right-[4vw] z-0 w-[38vw] sm:w-[24vw] lg:w-[16vw]">
            <div className="idle-float">
              <div
                className="overflow-hidden shadow-[0_36px_70px_rgba(0,0,0,0.6)] ring-1 ring-white/10"
                style={{ transform: "rotate(-6deg)", aspectRatio: "4 / 3", borderRadius: "10% / 13.33%" }}
              >
                <img src={posterGrid3} alt="" draggable={false} className="h-full w-full select-none object-cover object-center" />
              </div>
            </div>
          </div>
          <div className="giant-track relative z-20 w-full text-center will-change-transform">
            <p
              className="serif-display whitespace-nowrap"
              style={{ fontSize: "clamp(2.35rem, 8.3vw, 9rem)", lineHeight: 1.02 }}
            >
              stories become{" "}
              <span className="serif-italic text-[var(--accent)]">shorts.</span>
            </p>
          </div>
        </section>

        {/* The ONLY clouds on the page: thick, shadowed bank between
            "stories become shorts." and "Stand out from the noise." */}
        <CloudSeam />

        {/* Dark crowd: a town of grey BRAKs, one in colour wearing the crown */}
        <section className="crowd-scene relative overflow-hidden bg-black px-[5vw] pt-[clamp(4.5rem,10vw,8rem)] sm:px-[8vw]">
          <div aria-hidden="true" className="beam-cone absolute left-1/2 top-0 h-[560px] w-[720px] max-w-none -translate-x-1/2" />
          {/* All crowd content (label, headline, subline, figures) sits in
              one explicit layer above the cloud seam (z-[15]): clouds cross
              the section background but stay strictly behind every line of
              text and figure at every scroll/drift position. */}
          <div className="relative z-20">
          <div data-depth="0.3" className="relative z-20 text-center">
            <Reveal>
              <p className="mono-label text-[var(--accent)]">
                The town <span className="text-[var(--muted)]">/ population: always 86</span>
              </p>
              <h2
                className="serif-display mt-5 text-[var(--text)]"
                style={{ fontSize: "clamp(2.6rem, 7vw, 5.5rem)" }}
              >
                Stand out from{" "}
                <span className="serif-italic text-[var(--accent)]">the noise.</span>
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-lg text-[var(--dim)]">
                Eighty-six identical neighbours. One strange rule. One BRAK
                who breaks it — that is every short this studio writes.
              </p>
            </Reveal>
          </div>

          <div
            aria-hidden="true"
            className="crowd-fade relative z-20 mx-auto mt-6 h-[470px] max-w-[1180px] sm:h-[600px]"
          >
            {[
              { left: "1%", w: "15%", bottom: "34%", o: 0.32 },
              { left: "13%", w: "16%", bottom: "36%", o: 0.38 },
              { left: "26%", w: "15%", bottom: "33%", o: 0.3 },
              { left: "38%", w: "16%", bottom: "37%", o: 0.4 },
              { left: "51%", w: "15%", bottom: "34%", o: 0.32 },
              { left: "63%", w: "16%", bottom: "36%", o: 0.38 },
              { left: "76%", w: "15%", bottom: "33%", o: 0.3 },
              { left: "87%", w: "15%", bottom: "35%", o: 0.36 },
              { left: "-3%", w: "20%", bottom: "16%", o: 0.45 },
              { left: "12%", w: "21%", bottom: "18%", o: 0.52 },
              { left: "27%", w: "20%", bottom: "15%", o: 0.44 },
              { left: "58%", w: "20%", bottom: "16%", o: 0.46 },
              { left: "72%", w: "21%", bottom: "18%", o: 0.52 },
              { left: "86%", w: "20%", bottom: "15%", o: 0.44 },
              { left: "3%", w: "25%", bottom: "-4%", o: 0.58 },
              { left: "22%", w: "26%", bottom: "-6%", o: 0.64 },
              { left: "56%", w: "26%", bottom: "-6%", o: 0.64 },
              { left: "76%", w: "25%", bottom: "-4%", o: 0.58 },
            ].map((fig, i) => (
              <div
                key={i}
                className="crowd-figure absolute"
                style={{ left: fig.left, width: fig.w, bottom: fig.bottom }}
              >
                <img
                  src={brakCutout}
                  alt=""
                  draggable={false}
                  className="crowd-sway w-full select-none"
                  style={{
                    opacity: fig.o,
                    filter: "grayscale(1) brightness(0.62) contrast(0.92)",
                    scale: i % 2 === 0 ? "-1 1" : undefined,
                    animationDelay: `${(i % 6) * 0.45}s`,
                  }}
                />
              </div>
            ))}

            {/* The one in colour, crowned, at centre. The crown is seated
                on the cutout's actual head (measured: head centre at 40.8%
                of the image width, head ~36% wide, hair top at 3% of the
                height) and shares BRAK's sway wrapper, so it moves with
                him as if attached — never floating on its own. */}
            <div className="crowd-hero absolute bottom-[-3%] left-1/2 z-20 ml-[-26%] w-[52%] max-w-[330px] sm:ml-[-15%] sm:w-[30%]">
              <div className="beam-pool absolute bottom-[4%] left-1/2 h-24 w-[130%] -translate-x-1/2 rounded-full" />
              <div className="crowd-sway relative">
              <svg
                viewBox="0 0 120 84"
                aria-hidden="true"
                className="absolute left-[40.8%] top-[-6.8%] z-10 w-[37%] drop-shadow-[0_10px_18px_rgba(245,182,63,0.45)]"
                style={{ transform: "translateX(-50%) rotate(-5deg)", transformOrigin: "50% 88%" }}
              >
                <path
                  d="M8 72 L16 26 L42 52 L60 14 L78 52 L104 26 L112 72 Z"
                  fill="hsl(42, 96%, 54%)"
                  stroke="hsl(32, 92%, 38%)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <rect x="8" y="70" width="104" height="10" rx="3" fill="hsl(38, 95%, 46%)" />
                <circle cx="16" cy="22" r="6" fill="hsl(46, 100%, 68%)" />
                <circle cx="60" cy="10" r="7" fill="hsl(46, 100%, 68%)" />
                <circle cx="104" cy="22" r="6" fill="hsl(46, 100%, 68%)" />
              </svg>
              <img
                src={brakCutout}
                alt=""
                draggable={false}
                className="relative w-full select-none"
                style={{ filter: "drop-shadow(0 26px 34px rgba(0,0,0,0.8))" }}
              />
              </div>
            </div>
          </div>
          </div>
        </section>

        <Marquee />

        {/* Pinned horizontal track: the town rules, one panel per short */}
        <section className="h-scene ivory-section relative flex min-h-[100svh] flex-col justify-center overflow-hidden py-16" style={{ background: "hsl(42, 58%, 89%)" }}>
          <div className="h-track-wrap relative z-20">
            <div className="h-track flex w-max items-stretch gap-5 px-[5vw] will-change-transform sm:px-[8vw]">
              <div className="flex w-[84vw] shrink-0 flex-col justify-between py-4 sm:w-[52vw] lg:w-[38vw]">
                <p className="mono-label text-[var(--accent)]">
                  The town rules <span className="text-[var(--muted)]">/ keep scrolling</span>
                </p>
                <div>
                  <p className="serif-display text-5xl sm:text-6xl">
                    Every short starts
                    <br />
                    <span className="serif-italic text-[var(--accent)]">with one rule.</span>
                  </p>
                  <p className="mt-6 max-w-md text-lg text-[var(--dim)]">
                    Four rules that already held a town. Yours is next —
                    the studio below writes it into a script.
                  </p>
                </div>
                <p className="mono-label text-[var(--muted)]">Scroll →</p>
              </div>
              {TOWN_RULES.map((item, i) => (
                <article
                  key={item.n}
                  className="relative flex min-h-[54svh] w-[84vw] shrink-0 flex-col justify-between overflow-hidden rounded-[calc(var(--radius)*1.5)] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[0_24px_50px_rgba(0,0,0,0.35)] transition-[border-color,box-shadow] duration-500 hover:border-[var(--accent)] hover:shadow-[0_36px_72px_rgba(0,0,0,0.5)] sm:w-[58vw] sm:p-10 lg:w-[44vw]"
                >
                  <div aria-hidden="true" className="beam-cone absolute right-10 top-0 h-[70%] w-[220px]" />
                  <div className="h-panel-inner relative flex h-full flex-col justify-between gap-10">
                    <div className="flex items-start justify-between">
                      <p className="mono-label text-[var(--muted)]">
                        Rule {item.n} / 04
                      </p>
                      <Streetlight lit={i !== 2} className="h-28 w-auto shrink-0" />
                    </div>
                    <div>
                      <h3 className="display text-4xl sm:text-6xl">{item.rule}</h3>
                      <p className="serif-italic mt-3 text-3xl text-[var(--accent)] sm:text-4xl">
                        {item.punch}
                      </p>
                      <p className="mt-5 max-w-md text-[var(--dim)]">{item.note}</p>
                    </div>
                    {i === 0 && (
                      <BrakFigure className="absolute -bottom-2 right-0 h-32 w-auto opacity-95" />
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Error / notice bar */}
        {(error || notice) && (
          <div className="ivory-section relative z-20 px-[5vw] pb-2 pt-8 sm:px-[8vw]" style={{ background: "hsl(42, 52%, 90%)" }} role="status">
            <div
              className={`error-in rounded-[var(--radius)] border px-5 py-4 text-base shadow-[0_20px_44px_rgba(0,0,0,0.35)] ${
                error
                  ? "border-[var(--accent)] bg-[var(--surface)] text-[var(--text)]"
                  : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--dim)]"
              }`}
            >
              <span className="mono-label mr-3 text-[var(--accent)]">
                {error ? "Hold on" : "Done"}
              </span>
              {error ?? notice}
            </div>
          </div>
        )}

        {/* ---------------- 02 CONNECT ---------------- */}
        <section
          ref={connectRef}
          className="ivory-section relative scroll-mt-6 overflow-hidden px-[5vw] py-[clamp(4.5rem,10vw,9rem)] sm:px-[8vw]"
        >
          <div aria-hidden="true" className="connect-beam beam-cone absolute right-[10%] top-0 h-[480px] w-[440px]" />
          <div className="relative z-20 grid items-end gap-10 lg:grid-cols-[1fr_auto]">
            <div>
              <SectionHead index="02" label="Connect — bring your own key">
                Your key.
                <br />
                <span className="serif-italic text-[var(--accent)]">Your models.</span>
              </SectionHead>
              <Reveal delay={120}>
                <p className="mt-6 max-w-2xl text-lg text-[var(--dim)]">
                  Pick a provider, paste your key, done. Your key never leaves
                  your browser except to call your provider. Nothing is uploaded
                  to us — there is no us in the middle.
                </p>
              </Reveal>
            </div>
            <div aria-hidden="true" data-depth="0.4" className="relative hidden h-[330px] w-[250px] shrink-0 lg:block">
              <Streetlight className="absolute left-0 top-0 h-[310px] w-auto" />
              <div className="beam-pool absolute bottom-0 left-1/2 h-16 w-56 -translate-x-1/3 rounded-full" />
              <BrakFigure className="absolute bottom-1 left-[104px] h-44 w-auto" />
            </div>
          </div>

          <div className="relative z-20">
            <div
              className={`connect-panel relative mt-12 rounded-[calc(var(--radius)*1.5)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_30px_70px_rgba(60,40,0,0.14)] transition-shadow duration-500 sm:p-8 ${
                connectFlash ? "shake connect-flash" : ""
              }`}
            >
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="AI provider"
              >
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={settings.presetId === p.id}
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        presetId: p.id,
                        baseUrl: p.id === "custom" ? s.baseUrl : p.baseUrl,
                        model: "",
                      }))
                    }
                    className={`rounded-full px-5 py-2.5 font-semibold transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(60,40,0,0.22)] active:scale-[0.98] ${
                      settings.presetId === p.id
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "border border-[var(--border-strong)] text-[var(--dim)] hover:text-[var(--text)]"
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="api-key" className="mono-label text-[var(--dim)]">
                    API key
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="api-key"
                      type={showKey ? "text" : "password"}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={preset?.keyHint ?? "your API key"}
                      value={settings.apiKey}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, apiKey: e.target.value }))
                      }
                      className={inputCls}
                    />
                    <button
                      type="button"
                      className={btnGhost}
                      aria-label={showKey ? "Hide API key" : "Show API key"}
                      onClick={() => setShowKey((v) => !v)}
                    >
                      {showKey ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="model" className="mono-label text-[var(--dim)]">
                    Model
                  </label>
                  <input
                    id="model"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={preset?.modelPlaceholder ?? "model-name"}
                    value={settings.model}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, model: e.target.value }))
                    }
                    className={`${inputCls} mt-2`}
                  />
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    Leave blank to use {preset?.modelPlaceholder}.
                  </p>
                </div>
                <div>
                  <label htmlFor="base-url" className="mono-label text-[var(--dim)]">
                    Base URL
                  </label>
                  <input
                    id="base-url"
                    type="url"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="https://api.example.com/v1"
                    value={settings.baseUrl}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, baseUrl: e.target.value }))
                    }
                    className={`${inputCls} mt-2`}
                  />
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    Any OpenAI-compatible endpoint works.
                  </p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  className={btnAccent}
                  disabled={busy !== null}
                  onClick={() => void runTest()}
                >
                  {busy === "test" ? "Calling your provider…" : "Test connection"}
                </button>
                <p className="mono-label text-[var(--muted)]">
                  {hasKey
                    ? `Key saved in this browser · ${preset?.name ?? ""}`
                    : "No key yet — nothing leaves this page"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- 03 STUDIO ---------------- */}
        <section
          ref={studioRef}
          className="studio-scene ivory-section relative scroll-mt-6 overflow-hidden border-t border-[var(--border)] px-[5vw] py-[clamp(4.5rem,10vw,9rem)] sm:px-[8vw]"
          style={{ background: "hsl(40, 20%, 97%)" }}
        >
          <div aria-hidden="true" className="studio-phone pointer-events-none absolute right-[6vw] top-24 z-0 hidden origin-top-right scale-[0.62] xl:block">
            <PhoneMock />
          </div>
          <SectionHead index="03" label="The studio">
            Rule in.
            <br />
            <span className="serif-italic text-[var(--accent)]">Short out.</span>
          </SectionHead>

          <div>
            <div className="studio-panel relative z-10 mt-12 xl:pr-[330px]">
              <label htmlFor="premise" className="mono-label text-[var(--dim)]">
                The town rule
              </label>
              <textarea
                id="premise"
                rows={3}
                {...FIELDS.saveProject.premise}
                placeholder="In this town, every time you say thank you, a door somewhere unlocks…"
                value={draft.premise}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, premise: e.target.value }))
                }
                className={`${inputCls} mt-2 resize-y text-lg`}
              />
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  className={btnAccent}
                  disabled={busy !== null}
                  onClick={() => void runScript()}
                >
                  {busy === "script" ? (
                    <>
                      Writing<span className="busy-dot">.</span>
                      <span className="busy-dot" style={{ animationDelay: "0.2s" }}>.</span>
                      <span className="busy-dot" style={{ animationDelay: "0.4s" }}>.</span>
                    </>
                  ) : draft.lines.length > 0 ? (
                    "Rewrite the script"
                  ) : (
                    "Write the script"
                  )}
                </button>
                <button type="button" className={btnGhost} onClick={surprise}>
                  Surprise me
                </button>
              </div>
              <p className="mt-3 text-sm text-[var(--muted)]">
                24–28 lines. Every line a hook. Rule working by line 3. No
                "hi, my name is BRAK" — ever.
              </p>
            </div>
          </div>

          {draft.lines.length > 0 && (
            <div>
              <div className="mt-14">
                <label htmlFor="title" className="mono-label text-[var(--dim)]">
                  Title
                </label>
                <input
                  id="title"
                  type="text"
                  {...FIELDS.saveProject.title}
                  value={draft.title}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, title: e.target.value }))
                  }
                  className="display mt-2 w-full border-b border-[var(--border-strong)] bg-transparent pb-3 text-3xl text-[var(--text)] outline-none transition-colors focus:border-[var(--accent)] sm:text-4xl"
                />
                <p className="mono-label mt-4 text-[var(--muted)]">
                  {draft.lines.length} lines · {words} words · ~{estSeconds(words)}s
                  narration
                </p>

                <ol className="mt-6 divide-y divide-[var(--border)]">
                  {draft.lines.map((line, i) => (
                    <li key={i} className="flex items-start gap-3 py-2">
                      <span className="mono-label w-8 shrink-0 pt-3 text-right text-[var(--accent)]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <input
                        type="text"
                        aria-label={`Script line ${i + 1}`}
                        value={line}
                        onChange={(e) => updateLine(i, e.target.value)}
                        className="w-full rounded-lg bg-transparent px-2 py-2 text-lg text-[var(--text)] outline-none transition-colors focus:bg-[var(--surface)]"
                      />
                      <button
                        type="button"
                        aria-label={`Delete line ${i + 1}`}
                        className="shrink-0 rounded-full px-3 py-2 text-[var(--muted)] transition-all duration-300 hover:scale-125 hover:text-[var(--accent)]"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            lines: d.lines.filter((_, j) => j !== i),
                          }))
                        }
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  className="mono-label mt-3 py-2 text-[var(--dim)] transition-all duration-300 hover:translate-x-1 hover:text-[var(--accent)]"
                  onClick={() =>
                    setDraft((d) => ({ ...d, lines: [...d.lines, ""] }))
                  }
                >
                  + Add a line
                </button>

                <div className="mt-8 flex flex-wrap gap-3">
                  <button
                    type="button"
                    className={btnAccent}
                    disabled={busy !== null}
                    onClick={() => void runScenes()}
                  >
                    {busy === "scenes"
                      ? "Planning scenes…"
                      : draft.scenes.length > 0
                        ? "Rebuild scene table"
                        : "Build scene table"}
                  </button>
                  <button
                    type="button"
                    className={btnGhost}
                    disabled={saveProject.isPending}
                    onClick={() => {
                      saveProject.mutate(draft, {
                        onSuccess: () => setNotice("Saved to your library below."),
                      });
                    }}
                  >
                    {saveProject.isPending ? "Saving…" : "Save project"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {draft.scenes.length > 0 && (
            <Reveal>
              <div className="mt-16">
                <p className="mono-label text-[var(--accent)]">
                  Scene table <span className="text-[var(--muted)]">— approve this before anything renders</span>
                </p>
                <div className="mt-6 overflow-hidden rounded-[calc(var(--radius)*1.5)] border border-[var(--border)]">
                  {draft.scenes.map((s: SceneRow, i: number) => (
                    <div
                      key={i}
                      className={`grid gap-2 p-5 transition-transform duration-300 hover:translate-x-1 sm:grid-cols-[3.5rem_5rem_1fr_1.6fr] sm:gap-5 ${
                        i % 2 === 0 ? "bg-[var(--surface)]" : "bg-[var(--bg)]"
                      }`}
                    >
                      <span className="display text-3xl text-[var(--accent)]">
                        {s.scene}
                      </span>
                      <span className="mono-label pt-2 text-[var(--dim)]">
                        Lines {s.lines}
                      </span>
                      <div>
                        <p className="font-bold">{s.place}</p>
                        <p className="text-sm text-[var(--dim)]">{s.characters}</p>
                        {s.prop && (
                          <p className="mono-label mt-1 text-[var(--muted)]">
                            Prop: {s.prop}
                          </p>
                        )}
                      </div>
                      <p className="text-[var(--dim)]">{s.action}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          )}

          {draft.lines.length > 0 && (
            <div>
              <div className="mt-14 flex flex-wrap gap-3">
                <button type="button" className={btnAccent} onClick={downloadStoryJson}>
                  Download story.json
                </button>
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => void copyText("prompt", buildAntigravityPrompt(draft))}
                >
                  {copied === "prompt" ? "Copied — go build it" : "Copy Antigravity prompt"}
                </button>
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => void copyText("script", buildScriptText(draft))}
                >
                  {copied === "script" ? "Copied" : "Copy script"}
                </button>
              </div>
              <div className="mt-10 rounded-[calc(var(--radius)*1.5)] border border-[var(--border)] bg-[var(--surface)] p-6">
                <p className="text-lg text-[var(--dim)]">
                  Rendering happens in the engine on your Mac — this studio
                  writes and plans; the engine at{" "}
                  <span className="font-mono text-[var(--text)]">~/roblox-shorts</span>{" "}
                  renders.
                </p>
                <pre className="mt-4 overflow-x-auto font-mono text-sm leading-7 text-[var(--accent)]">
                  {"node render.mjs stills --stale-ok\nnode render.mjs video --stale-ok"}
                </pre>
              </div>
            </div>
          )}

          {/* Library */}
          <div>
            <div className="mt-20">
              <p className="mono-label text-[var(--accent)]">
                Your library{" "}
                <span className="text-[var(--muted)]">— saved scripts live here</span>
              </p>
              {projects.isPending ? (
                <p className="mt-5 text-[var(--muted)]">Loading your town…</p>
              ) : projects.isError ? (
                <p className="mt-5 text-[var(--dim)]">
                  Library couldn't load. Your current draft is still safe in
                  this browser.
                </p>
              ) : (projects.data?.projects.length ?? 0) === 0 ? (
                <p className="mt-5 max-w-xl text-lg text-[var(--dim)]">
                  Nothing saved yet. Write your first rule above — the town
                  is empty and the streetlights are waiting.
                </p>
              ) : (
                <ul className="mt-6 divide-y divide-[var(--border)]">
                  {projects.data?.projects.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center gap-x-5 gap-y-2 py-5 transition-transform duration-300 hover:translate-x-1"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xl font-bold">{p.title}</p>
                        <p className="mono-label mt-1 text-[var(--muted)]">
                          {p.lines.length} lines · {p.scenes.length} scenes ·{" "}
                          {new Date(p.updated_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                      <button
                        type="button"
                        className={btnGhost}
                        aria-label={`Open project ${p.title}`}
                        onClick={() => {
                          setDraft({
                            projectId: p.id,
                            title: p.title,
                            premise: p.premise,
                            lines: p.lines,
                            scenes: p.scenes,
                          });
                          setError(null);
                          setNotice(`Opened "${p.title}".`);
                          scrollTo(studioRef);
                        }}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete project ${p.title}`}
                        className="rounded-full px-4 py-3 font-semibold text-[var(--muted)] transition-colors hover:text-[var(--accent)]"
                        onClick={() => deleteProject.mutate(p.id)}
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* ---------------- 04 HOW IT WORKS ---------------- */}
        <section ref={processRef} className="process-scene ivory-section relative scroll-mt-6 overflow-hidden border-t border-[var(--border)] px-[5vw] py-[clamp(4.5rem,10vw,9rem)] sm:px-[8vw]" style={{ background: "hsl(42, 52%, 90%)" }}>
          <div className="relative z-20">
          <div className="relative z-10">
            <SectionHead index="04" label="How it works">
              Three steps.
              <br />
              <span className="serif-italic text-[var(--accent)]">Then the Mac renders.</span>
            </SectionHead>
          </div>

          <TapeBand id="top" />

          <div className="relative z-10 mt-2 grid gap-10 sm:grid-cols-3">
            {[
              {
                n: "01",
                title: "Connect your key",
                body: "Groq, NVIDIA, OpenRouter, Apinex, or any OpenAI-compatible endpoint. The key stays in your browser; calls go straight to your provider.",
              },
              {
                n: "02",
                title: "Write the story",
                body: "One town rule becomes a 24–28 line BRAK script — hook every line, clue planted, twist that reframes, ending that lands.",
              },
              {
                n: "03",
                title: "Plan the scenes",
                body: "The Dravo table: scene, lines, place, characters, action, prop. Approve the plan before a single frame renders.",
              },
            ].map((step, i) => (
              <Reveal key={step.n} delay={i * 130} className="process-step rounded-[calc(var(--radius)*1.25)] bg-[var(--surface)] p-6 shadow-[0_24px_50px_rgba(60,40,0,0.14)] ring-1 ring-[var(--border)]">
                <p className="process-node display text-6xl text-[var(--muted)]">{step.n}</p>
                <h3 className="mt-4 text-2xl font-bold">{step.title}</h3>
                <p className="mt-3 text-[var(--dim)]">{step.body}</p>
              </Reveal>
            ))}
          </div>

          <TapeBand id="bottom" flip />
          </div>

          <Reveal className="relative z-20">
            <div ref={proofRef} className="mt-2 grid scroll-mt-10 grid-cols-3 gap-x-4 gap-y-10 border-t border-[var(--border)] pt-12 sm:gap-x-6">
              {[
                { value: "1M", count: 1000000, decimals: 1, prefix: "", suffix: "M", divisor: 1000000, final: "1M", label: "Views" },
                { value: "+10K", count: 10000, decimals: 0, prefix: "+", suffix: "K", divisor: 1000, final: "+10K", label: "Subscribers" },
                { value: "87.4%", count: 87.4, decimals: 1, prefix: "", suffix: "%", divisor: 1, final: "", label: "Average watched — they stay" },
              ].map((stat) => (
                <div key={stat.label} className="stat-block">
                  <p
                    className="display stat-glow text-[var(--accent)]"
                    style={{ fontSize: "clamp(2.3rem, 4vw, 3.6rem)" }}
                    data-count={stat.count}
                    data-decimals={stat.decimals}
                    data-prefix={stat.prefix}
                    data-suffix={stat.suffix}
                    data-divisor={stat.divisor}
                    data-final={stat.final}
                  >
                    {stat.value}
                  </p>
                  <p className="mono-label mt-2 text-[var(--dim)]">{stat.label}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        {/* ---------------- 05 FOOTER — warm ivory closing section ---------------- */}
        <footer
          ref={footerRef}
          className="ivory-section relative scroll-mt-6 overflow-hidden border-t border-[var(--border)]"
          style={{
            background:
              "linear-gradient(180deg, hsl(40, 20%, 97%) 0%, hsl(42, 55%, 90%) 52%, hsl(40, 78%, 80%) 100%)",
          }}
        >
          {/* Amber tape strip — the reference's tape-reveal closing beat */}
          <div aria-hidden="true" className="relative z-20 -mx-4 mt-10 -rotate-1 overflow-hidden bg-[linear-gradient(100deg,hsl(42,100%,62%),hsl(40,95%,52%)_55%,hsl(32,92%,44%))] py-2.5 shadow-[0_18px_40px_rgba(60,40,0,0.28)]">
            <div className="marquee-track">
              {[0, 1].map((half) => (
                <div key={half} className="flex shrink-0 items-center">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <span key={i} className="tape-text whitespace-nowrap px-5 text-sm text-[hsl(32,60%,14%)]">
                      IN THIS TOWN • BRAKCREATES •
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="relative overflow-hidden px-[5vw] pb-14 pt-12 sm:px-[8vw]">
            <div aria-hidden="true" className="pulse-orb pointer-events-none absolute right-[8%] top-6 h-56 w-56 rounded-full bg-[hsla(40,95%,55%,0.22)] blur-3xl" />
            <div className="relative z-20 flex flex-col items-start gap-8 sm:flex-row sm:items-end">
              <div aria-hidden="true" className="footer-lamp relative h-[240px] w-[190px] shrink-0">
                <div className="beam-cone absolute left-[38px] top-[26px] h-[190px] w-[170px]" />
                <Streetlight className="absolute left-0 top-0 h-[230px] w-auto" />
                <div className="beam-pool absolute bottom-0 left-1/2 h-12 w-44 -translate-x-1/3 rounded-full" />
                <BrakFigure className="absolute bottom-0 left-[82px] h-28 w-auto" />
              </div>
              <p
                data-depth="0.35"
                className="display select-none text-[var(--text)]"
                style={{ fontSize: "clamp(2.6rem, 9.5vw, 9rem)" }}
                aria-hidden="true"
              >
                BRAK<span className="text-[var(--accent)]">CREATES</span>
                <sup className="text-[0.32em] text-[var(--accent)]">®</sup>
              </p>
            </div>
            <nav aria-label="Footer" className="relative z-20 mt-10 flex flex-wrap gap-x-9 gap-y-3">
              {[
                { label: "Studio", ref: studioRef },
                { label: "Process", ref: processRef },
                { label: "Proof", ref: proofRef },
                { label: "Connect your key", ref: connectRef },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="nav-link mono-label font-bold text-[var(--dim)] transition-colors hover:text-[var(--accent)]"
                  onClick={() => scrollTo(item.ref as React.RefObject<HTMLElement | null>)}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="relative z-20 mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6">
              <p className="mono-label text-[var(--dim)]">
                Roblox Shorts Online — in this town, stories become shorts
              </p>
              <p className="mono-label text-[var(--dim)]">
                Built with the Creative OS design system
              </p>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
