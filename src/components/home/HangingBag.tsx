import React from "react";
import { CategoryId } from "@/lib/types";

const GOLD = "#D8B062";
const INK = "#1A1617";

function Hook() {
  return (
    <path
      d="M91 9 C89 -7 109 -8 109 6 V17 C109 32 91 33 91 21"
      stroke="#8E8589"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
    />
  );
}

/** Dashed seam that reads on both light and dark leather. */
function Stitch({ d }: { d: string }) {
  return (
    <path
      d={d}
      stroke="#fff"
      strokeOpacity="0.45"
      strokeWidth="1.5"
      strokeDasharray="5 4"
      fill="none"
    />
  );
}

function Shade({ d, opacity = 0.14 }: { d: string; opacity?: number }) {
  return <path d={d} fill="#000" fillOpacity={opacity} />;
}

const drawings: Record<CategoryId, (color: string) => React.ReactNode> = {
  tote: (c) => (
    <>
      <path d="M72 156 V84 C72 9 128 9 128 84 V156" stroke={c} strokeWidth="7" opacity="0.6" fill="none" />
      <path d="M28 142 H172 L186 298 Q187 312 173 312 H27 Q13 312 14 298 Z" fill={c} />
      <Shade d="M28 142 H172 L173.500 158 H26.500 Z" opacity={0.28} />
      <Shade d="M150 142 H172 L186 298 Q187 312 173 312 H158 Z" />
      <path d="M58 188 V80 C58 9 142 9 142 80 V188" stroke={c} strokeWidth="9" fill="none" />
      <path d="M53 158 h10 v34 h-10z M137 158 h10 v34 h-10z" fill={c} stroke="#fff" strokeOpacity="0.35" />
      <circle cx="58" cy="184" r="3" fill={GOLD} />
      <circle cx="142" cy="184" r="3" fill={GOLD} />
      <Stitch d="M24 300 H176" />
    </>
  ),
  crossbody: (c) => (
    <>
      <path d="M36 222 C38 130 78 50 100 27 C122 50 162 130 164 222" stroke={c} strokeWidth="5" fill="none" />
      <rect x="22" y="206" width="156" height="106" rx="20" fill={c} />
      <Shade d="M22 262 H178 V292 Q178 312 158 312 H42 Q22 312 22 292 Z" />
      <path d="M22 226 Q22 206 42 206 H158 Q178 206 178 226 V246 Q178 274 146 274 H54 Q22 274 22 246 Z" fill={c} />
      <Stitch d="M29 226 Q29 213 44 213 H156 Q171 213 171 226 V245 Q171 267 145 267 H55 Q29 267 29 245 Z" />
      <circle cx="36" cy="214" r="5.500" fill={GOLD} />
      <circle cx="164" cy="214" r="5.500" fill={GOLD} />
      <circle cx="100" cy="272" r="10" fill={GOLD} />
      <circle cx="100" cy="272" r="4.500" fill={c} />
    </>
  ),
  shoulder: (c) => (
    <>
      <path d="M30 206 C34 110 72 28 100 28 C128 28 166 110 170 206" stroke={c} strokeWidth="11" fill="none" />
      <path d="M16 198 Q100 226 184 198 C202 268 160 312 100 312 C40 312 -2 268 16 198 Z" fill={c} />
      <Shade d="M190 232 C188 284 150 312 100 312 C50 312 12 284 10 232 C30 280 68 292 100 292 C132 292 170 280 190 232 Z" />
      <path d="M20 205 Q100 233 180 205" stroke={GOLD} strokeWidth="3" fill="none" />
      <path d="M150 215 l7 22 l-8 3 l-6 -23z" fill={GOLD} />
      <circle cx="30" cy="200" r="7" fill="none" stroke={GOLD} strokeWidth="4" />
      <circle cx="170" cy="200" r="7" fill="none" stroke={GOLD} strokeWidth="4" />
    </>
  ),
  clutch: (c) => (
    <>
      <path
        d="M100 27 C62 84 44 160 34 212 M100 27 C138 84 156 160 166 212"
        stroke={GOLD}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray="0.1 7.500"
        fill="none"
      />
      <rect x="8" y="210" width="184" height="102" rx="9" fill={c} />
      <Shade d="M8 219 Q8 210 17 210 H183 Q192 210 192 219 L104 280 Q100 283 96 280 Z" opacity={0.3} />
      <path d="M8 217 Q8 208 17 208 H183 Q192 208 192 217 L105 274 Q100 277 95 274 Z" fill={c} />
      <Stitch d="M16 215 H184 L103 268 Q100 270 97 268 Z" />
      <path d="M100 262 l9 9 l-9 9 l-9 -9z" fill={GOLD} />
    </>
  ),
  mini: (c) => (
    <>
      <path d="M62 206 V122 C62 -3 138 -3 138 122 V206" stroke={c} strokeWidth="11" fill="none" />
      <path d="M36 196 H164 L180 298 Q182 312 168 312 H32 Q18 312 20 298 Z" fill={c} />
      <Shade d="M36 196 L20 298 Q18 312 32 312 H46 L52 196 Z" />
      <Shade d="M164 196 L180 298 Q182 312 168 312 H154 L148 196 Z" />
      <path d="M58 190 H142 V236 Q142 246 132 246 H68 Q58 246 58 236 Z" fill={c} stroke="#000" strokeOpacity="0.22" strokeWidth="2" />
      <Stitch d="M64 190 V235 Q64 240 69 240 H131 Q136 240 136 235 V190" />
      <rect x="84" y="214" width="32" height="20" rx="3" fill={GOLD} />
      <rect x="96" y="209" width="8" height="30" rx="4" fill="#B78D3F" />
      <circle cx="62" cy="200" r="6" fill={GOLD} />
      <circle cx="138" cy="200" r="6" fill={GOLD} />
    </>
  ),
  wallet: (c) => (
    <>
      <path
        d="M100 27 C80 80 62 150 54 212 M100 27 C120 80 138 150 146 212"
        stroke={GOLD}
        strokeWidth="3.500"
        strokeLinecap="round"
        strokeDasharray="7 4"
        fill="none"
      />
      <path d="M46 220 C6 250 14 312 60 312 H140 C186 312 194 250 154 220 Z" fill={c} />
      <Shade d="M168 236 C186 262 176 312 140 312 H112 C150 304 168 276 168 236 Z" />
      <path d="M70 232 Q62 262 66 290 M100 232 V294 M130 232 Q138 262 134 290" stroke="#000" strokeOpacity="0.16" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M44 224 Q46 208 60 208 H140 Q154 208 156 224" stroke={GOLD} strokeWidth="8" strokeLinecap="round" fill="none" />
      <circle cx="93" cy="200" r="7" fill={GOLD} />
      <circle cx="107" cy="197" r="7" fill="#C79C4B" />
    </>
  ),
  charms: (c) => (
    <>
      <circle cx="100" cy="48" r="20" stroke={GOLD} strokeWidth="5" fill="none" />
      <path d="M88 66 L58 176 M100 69 V226 M112 66 L142 160" stroke={GOLD} strokeWidth="3.500" strokeDasharray="7 4" fill="none" />
      <path d="M100 312 C50 276 56 230 82 230 C93 230 99 238 100 246 C101 238 107 230 118 230 C144 230 150 276 100 312 Z" fill={c} />
      <path d="M72 252 Q74 243 82 242" stroke="#fff" strokeOpacity="0.6" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M50 176 h16 v12 h-16z" fill={GOLD} />
      <path d="M48 188 H68 L74 252 H42 Z" fill={INK} />
      <path d="M53 192 L50 250 M58 192 V250 M63 192 L66 250" stroke="#fff" strokeOpacity="0.25" fill="none" />
      <circle cx="143" cy="172" r="13" fill="#6D1B30" />
      <circle cx="146" cy="196" r="11" fill="#FFFDFC" />
      <circle cx="148" cy="216" r="9" fill={c} />
    </>
  ),
};

/** A bag drawn hanging from the point (100, 0) of its 200 × 316 box. */
export function HangingBag({
  category,
  color,
  className = "",
}: {
  category: CategoryId;
  color: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 200 316" fill="none" aria-hidden="true" overflow="visible" className={className}>
      {drawings[category](color)}
      <Hook />
    </svg>
  );
}
