import type { Metadata, Viewport } from "next";
import CliniqueApp from "@/components/clinique/CliniqueApp";

export const metadata: Metadata = {
  title: "Coach Clinique · Macrolens",
  description: "Séance circuit, chrono, exercices sourcés, test SPPB et consignes de sécurité pour l'activité physique en clinique.",
  // Outil de terrain du coach : pas d'indexation par les moteurs de recherche.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#00a86b",
};

export default function CliniquePage() {
  return <CliniqueApp />;
}
