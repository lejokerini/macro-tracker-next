import type { Metadata, Viewport } from "next";
import MuscuApp from "@/components/muscu/MuscuApp";

export const metadata: Metadata = {
  title: "Musculation · Macrolens",
  description: "Note tes séances de musculation : séries, charges, minuteur de repos, records et séries par muscle.",
};

export const viewport: Viewport = {
  themeColor: "#2F57A8",
};

export default function MuscuPage() {
  return <MuscuApp />;
}
