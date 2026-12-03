import type { Metadata, Viewport } from "next";
import CorpsApp from "@/components/corps/CorpsApp";

export const metadata: Metadata = {
  title: "Corps & poids · Macrolens",
  description: "Composition corporelle et contrôle du poids : IMC, tour de taille, rapport taille/hanches, poids cible, rythme de perte, fiches pour le coach et quiz.",
};

export const viewport: Viewport = {
  themeColor: "#2B5F86",
};

export default function CorpsPage() {
  return <CorpsApp />;
}
