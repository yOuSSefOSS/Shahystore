"use client";

import React from "react";

interface ShahyLogoProps {
  variant?: "navbar" | "full" | "mark";
  dark?: boolean;
  className?: string;
}

export function ShahyLogo({
  variant = "navbar",
  dark = false,
  className = "",
}: ShahyLogoProps) {
  const handleColor = dark ? "#FFFDFC" : "#1D191A";
  const haloColor = dark ? "#1A1617" : "#FFFDFC";
  const textColor = dark ? "text-[#FFFDFC]" : "text-[#1A1617]";
  const subTextColor = dark ? "text-[#F6E2E1]/80" : "text-[#4A3F42]";

  const BagMark = ({ size = 34 }: { size?: number }) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id={`shahyGrad-${variant}-${dark ? "d" : "l"}`}
          x1="36"
          y1="82"
          x2="202"
          y2="210"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F81977" />
          <stop offset="55%" stopColor="#EC0D68" />
          <stop offset="100%" stopColor="#C40754" />
        </linearGradient>
      </defs>
      {/* Back Handle */}
      <path
        d="M84 114 V66 C84 32 156 32 156 66 V114"
        stroke={handleColor}
        strokeWidth="7"
        strokeLinecap="round"
        opacity="0.55"
      />
      {/* Signature Sweeping Bag Body */}
      <path
        d="M58 84 H182 L198 156 C146 148 92 169 36 220 L58 84 Z"
        fill={`url(#shahyGrad-${variant}-${dark ? "d" : "l"})`}
      />
      {/* Eyelets */}
      <circle cx="75" cy="120" r="11.5" fill={haloColor} />
      <circle cx="75" cy="120" r="7" fill={handleColor} />
      <circle cx="165" cy="120" r="11.5" fill={haloColor} />
      <circle cx="165" cy="120" r="7" fill={handleColor} />
      {/* Front Handle */}
      <path
        d="M75 120 V64 C75 20 165 20 165 64 V120"
        stroke={haloColor}
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path
        d="M75 120 V64 C75 20 165 20 165 64 V120"
        stroke={handleColor}
        strokeWidth="8"
        strokeLinecap="round"
      />
    </svg>
  );

  if (variant === "mark") {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <BagMark size={38} />
      </span>
    );
  }

  if (variant === "full") {
    return (
      <div
        dir="ltr"
        className={`inline-flex items-end gap-2 select-none ${className}`}
      >
        <BagMark size={56} />
        <div className="flex flex-col leading-none pb-0.5">
          <span
            className={`font-serif-display text-4xl sm:text-[42px] font-bold tracking-tight leading-[0.88] ${textColor}`}
          >
            shahy
          </span>
          <span
            className={`mt-1.5 font-sans-en text-[9px] sm:text-[10px] font-medium tracking-[0.34em] uppercase ${subTextColor}`}
          >
            BAGS STORE
          </span>
        </div>
      </div>
    );
  }

  // Thin, minimal navbar lockup
  return (
    <div
      dir="ltr"
      className={`inline-flex items-center gap-2 select-none ${className}`}
    >
      <BagMark size={30} />
      <div className="flex flex-col leading-none">
        <span
          className={`font-serif-display text-[25px] font-bold tracking-tight leading-[0.9] ${textColor}`}
        >
          shahy
        </span>
        <span
          className={`font-sans-en text-[7.5px] font-semibold tracking-[0.32em] uppercase ${subTextColor} mt-0.5`}
        >
          BAGS STORE
        </span>
      </div>
    </div>
  );
}
