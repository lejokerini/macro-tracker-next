import { Apple, CalendarDays, ChartNoAxesColumn, ChefHat, CircleUserRound, Cloud, Dumbbell, Handshake, HeartPulse, House, NotebookPen, Package, Salad, Scale, ShoppingCart, Timer, type LucideIcon } from "lucide-react";

// Une seule description de la navigation, utilisée par le menu latéral (ordinateur)
// et par la feuille « Menu » (téléphone).
export type Tab = "dashboard" | "profil" | "journal" | "catalogue" | "recettes" | "programme" | "courses" | "placard" | "poids" | "effort" | "progres" | "sauvegarde";
type NavItem = { icon: LucideIcon; label: string } & ({ tab: Tab; href?: undefined } | { href: string; tab?: undefined });
export type NavGroup = { title: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  { title: "menu.groupTracking", items: [
    { tab: "dashboard", icon: House, label: "tab.dashboard" },
    { tab: "journal", icon: NotebookPen, label: "tab.journal" },
    { tab: "progres", icon: ChartNoAxesColumn, label: "tab.progres" },
    { tab: "poids", icon: Scale, label: "tab.poids" },
    { tab: "effort", icon: Timer, label: "tab.effort" },
  ] },
  { title: "menu.groupKitchen", items: [
    { tab: "catalogue", icon: Apple, label: "tab.catalogue" },
    { tab: "recettes", icon: ChefHat, label: "tab.recettes" },
    { tab: "programme", icon: CalendarDays, label: "tab.programme" },
    { tab: "courses", icon: ShoppingCart, label: "tab.courses" },
    { tab: "placard", icon: Package, label: "tab.placard" },
    { href: "/prep", icon: Salad, label: "tab.prep" },
  ] },
  { title: "menu.groupSport", items: [
    { href: "/muscu", icon: Dumbbell, label: "tab.muscu" },
    { href: "/coach", icon: Handshake, label: "tab.coach" },
    { href: "/clinique", icon: HeartPulse, label: "tab.clinique" },
  ] },
  { title: "menu.groupAccount", items: [
    { tab: "profil", icon: CircleUserRound, label: "tab.profil" },
    { tab: "sauvegarde", icon: Cloud, label: "tab.sauvegarde" },
  ] },
];
