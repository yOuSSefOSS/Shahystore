import React from "react";
import { Star } from "lucide-react";

export function Stars({
  rating,
  label,
  className = "w-4 h-4",
}: {
  rating: number;
  label: string;
  className?: string;
}) {
  return (
    <span role="img" aria-label={label} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={`${className} ${
            n <= Math.round(rating)
              ? "fill-[#EC0D68] text-[#EC0D68]"
              : "fill-[#F6E2E1] text-[#F6E2E1]"
          }`}
        />
      ))}
    </span>
  );
}
