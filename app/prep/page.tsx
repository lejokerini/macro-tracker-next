import type { Metadata, Viewport } from "next";
import PrepApp from "@/components/prep/PrepApp";

export const metadata: Metadata = {
  title: "Prep Semaine · Macrolens",
  description: "Meal prep sans four : recettes qui tiennent au frigo, planning en deux sessions de cuisine et liste de courses par rayon.",
};

export const viewport: Viewport = {
  themeColor: "#2D6A4D",
};

export default function PrepPage() {
  return <PrepApp />;
}
