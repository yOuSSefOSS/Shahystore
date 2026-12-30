import type { Metadata } from "next";
import { TrackOrderClient } from "@/components/TrackOrderClient";

export const metadata: Metadata = {
  title: "Track Your Order | Shahy Bags Store",
};

export default function TrackOrderPage() {
  return <TrackOrderClient />;
}
