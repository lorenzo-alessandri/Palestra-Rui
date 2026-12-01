import { BookOpen, CalendarCheck, Gauge, Library, PencilLine, RotateCcw, Timer } from "lucide-react";

export type Tab = "oggi" | "studio" | "simulazione" | "intelligence" | "errori" | "database" | "metodo" | "account" | "statistiche";
export const TABS: { k: Tab; l: string; short?: string; I: typeof Timer }[] = [
  { k: "oggi", l: "Oggi", I: CalendarCheck },
  { k: "studio", l: "Studio", I: PencilLine },
  { k: "simulazione", l: "Simulazione", I: Timer },
  { k: "intelligence", l: "Exam Intelligence", short: "Intelligence", I: Gauge },
  { k: "errori", l: "Errori", I: RotateCcw },
  { k: "database", l: "Database", I: Library },
  { k: "metodo", l: "Metodo", I: BookOpen },
];
/* «account» e «statistiche» non sono nella navigazione: ci si arriva dal riquadro dell'account */
export const isTab = (s: string): s is Tab => s === "account" || s === "statistiche" || TABS.some((t) => t.k === s);
