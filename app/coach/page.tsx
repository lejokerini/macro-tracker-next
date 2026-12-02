import type { Metadata, Viewport } from "next";
import CoachApp from "@/components/coach/CoachApp";

export const metadata: Metadata = {
  title: "Espace coach · Macrolens",
  description: "Suis les séances, les muscles travaillés et la nutrition de tes clients, et envoie-leur des séances.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#2F57A8",
};

export default function CoachPage() {
  return <CoachApp />;
}
